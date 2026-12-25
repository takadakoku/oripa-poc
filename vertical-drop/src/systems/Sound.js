import { COIN_SOUND } from '../config.js';

/** 読み込む音のファイル。[名前, URL]。coin.mp3 を置いていなければ空になり、合成した音を使う */
export const SOUND_FILES = Object.values(import.meta.glob('../assets/sounds/coin.mp3', { eager: true, query: '?url', import: 'default' })).map((url) => ['coin', url]);

/** 効果音。ポイントが増える音だけファイルで、ほかはその場で合成する */
export default class Sound {
    constructor(manager) {
        this.manager = manager; // Phaser の音声管理（ミュートと、最初のタップでの再生許可を任せる）
        this.last = {};
        const { context } = manager;
        if (!context) return;
        this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    /** ブラウザの制限で、画面に触れるまで音を出せない状態か */
    get blocked() {
        const { context, mute } = this.manager;
        return !!context && !mute && context.state !== 'running';
    }

    play(name, power = 1) {
        const { context, mute } = this.manager;
        if (!context || mute || context.state !== 'running') return;
        const now = context.currentTime;
        if (now - (this.last[name] ?? -1) < 0.07) return;
        this.last[name] = now;
        this.t = now;
        this[name](power);
    }

    /** 音程が from → to へ変わる音 */
    tone(type, from, to, time, volume, delay = 0, filter) {
        const { context, destination } = this.manager;
        const o = context.createOscillator();
        o.type = type;
        const t = this.t + delay;
        o.frequency.setValueAtTime(from, t);
        o.frequency.exponentialRampToValueAtTime(to, t + time);
        this.shape(o, t, time, volume, filter, destination);
        return o;
    }

    /** ざらざらした音。from → to はフィルターの高さ */
    hiss(from, to, time, volume, delay = 0, q = 1) {
        const { context, destination } = this.manager;
        const s = context.createBufferSource();
        s.buffer = this.noise;
        const t = this.t + delay;
        const f = context.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = q;
        f.frequency.setValueAtTime(from, t);
        f.frequency.exponentialRampToValueAtTime(to, t + time);
        this.shape(s, t, time, volume, f, destination);
    }

    shape(source, t, time, volume, filter, destination) {
        const gain = this.manager.context.createGain();
        gain.gain.setValueAtTime(volume, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + time);
        (filter ? source.connect(filter) : source).connect(gain);
        gain.connect(destination);
        source.start(t);
        source.stop(t + time);
    }

    voice(from, to, time, volume, delay = 0) {
        const f = this.manager.context.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 950;
        f.Q.value = 1.6;
        const o = this.tone('sawtooth', from, to, time, volume, delay, f);
        // 声の震え
        const { context } = this.manager;
        const lfo = context.createOscillator();
        const depth = context.createGain();
        lfo.frequency.value = 11;
        depth.gain.value = from * 0.06;
        lfo.connect(depth).connect(o.frequency);
        lfo.start(this.t + delay);
        lfo.stop(this.t + delay + time);
    }

    leave() { this.hiss(900, 260, 0.2, 0.3); }
    fall() { this.voice(520, 250, 1.3, 0.55); }
    hit(power) {
        this.tone('sine', 190, 55, 0.13, 0.6 * power);
        this.hiss(2600, 700, 0.08, 0.6 * power);
        if (Math.random() < 0.5) this.voice(330 + Math.random() * 160, 190, 0.22, 0.4, 0.03);
    }
    tear() {
        this.hiss(500, 2600, 0.12, 0.9, 0, 2);
        this.hiss(1500, 260, 0.3, 0.9, 0.08, 1.4);
        this.tone('sine', 150, 42, 0.25, 0.8, 0.04);
        this.voice(620, 330, 0.55, 0.5, 0.06);
    }
    plop() { this.tone('sine', 260, 70, 0.09, 0.4); this.hiss(900, 300, 0.09, 0.4); }
    /** ド・ミ・ソのように、順に鳴らす */
    notes(list, gap, volume, delay = 0) {
        list.forEach((f, i) => {
            const last = i === list.length - 1;
            this.tone('square', f, f * 0.995, last ? 0.5 : 0.16, volume, delay + i * gap);
            this.tone('triangle', f / 2, f / 2, last ? 0.5 : 0.16, volume, delay + i * gap);
        });
    }

    /** ポイントが増えた。level 0〜1 は深さで、ファイルがないときの代わりの音の高さに使う */
    coin(level) {
        const buffer = this.manager.game.cache.audio.get('coin');
        if (buffer) {
            const { context, destination } = this.manager;
            const source = context.createBufferSource();
            const gain = context.createGain();
            source.buffer = buffer;
            gain.gain.value = COIN_SOUND.volume;
            source.connect(gain).connect(destination);
            source.start(this.t, COIN_SOUND.skip);
            return;
        }
        const f = 880 * 2 ** level;
        this.tone('square', f, f, 0.06, 0.07);
        this.tone('square', f * 1.335, f * 1.33, 0.22, 0.07, 0.06);
    }
    /** 倍率アイテム。level は ITEMS.kinds の番号 */
    boost(level) {
        this.hiss(900, 5000, 0.25, 0.25);
        this.notes([[784, 1047, 1319], [784, 988, 1175, 1568, 1976], [784, 988, 1175, 1568, 1976, 2349, 3136]][Math.min(2, level)], 0.055, 0.13);
    }
    /** 金属がぶつかる音。power が大きいほど重い */
    clang(power) {
        for (const f of [523, 1187, 1860, 2730]) this.tone('triangle', f / (0.7 + power * 0.5), f / (0.75 + power * 0.5), 0.16 + power * 0.25, 0.2);
        this.hiss(5200, 1800, 0.1, 0.4 * power);
        if (power > 1) this.tone('sine', 120, 40, 0.35, 0.7);
    }
    crack() { this.hiss(1900, 500, 0.09, 0.7, 0, 3); this.tone('square', 240, 90, 0.07, 0.2); }
    chute() { this.hiss(260, 1500, 0.22, 0.7); this.tone('sine', 150, 60, 0.2, 0.6, 0.18); this.hiss(900, 400, 0.25, 0.4, 0.2); }
    rip() { this.hiss(1200, 4200, 0.25, 0.6, 0, 2); }
    blast() { this.tone('sine', 220, 45, 0.3, 0.8); this.voice(420, 900, 0.7, 0.6); this.tone('triangle', 300, 1500, 0.7, 0.18, 0.05); }
    rainbow() { this.notes([523, 659, 784, 1047, 1319, 1568, 2093], 0.08, 0.13); }
    up(zone) { this.notes([440 + zone * 75, 660 + zone * 112], 0.08, 0.13); }
    card(zone) {
        this.hiss(400, 3200, 0.3, 0.35);
        this.notes(zone < 3 ? [392, 523] : zone < 5 ? [523, 659, 784, 1047] : [523, 659, 784, 1047, 1319, 1568], 0.09, 0.15, 0.3);
    }
}
