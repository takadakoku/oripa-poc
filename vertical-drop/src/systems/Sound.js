/** 効果音。ファイルを使わず、その場で合成する */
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

    play(name, power = 1) {
        const { context, locked, mute } = this.manager;
        if (!context || locked || mute || context.state !== 'running') return;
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

    jump() { this.tone('square', 190, 520, 0.16, 0.16); this.hiss(500, 1500, 0.12, 0.25); }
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

    /** level 0〜1。深いほど高い音 */
    coin(level) {
        const f = 880 * 2 ** level;
        this.tone('square', f, f, 0.06, 0.07);
        this.tone('square', f * 1.335, f * 1.33, 0.22, 0.07, 0.06);
    }
    up(rank) { this.notes([440 + rank * 90, 660 + rank * 135], 0.08, 0.13); }
    goal() { this.notes([523, 523, 523, 698, 880, 1047], 0.13, 0.16, 0.45); }
    card(rank) {
        this.hiss(400, 3200, 0.3, 0.35);
        this.notes(rank < 2 ? [392, 523] : rank < 4 ? [523, 659, 784, 1047] : [523, 659, 784, 1047, 1319, 1568], 0.09, 0.15, 0.3);
    }

    land() { this.tone('sine', 110, 32, 0.4, 0.7); this.hiss(700, 120, 0.35, 0.55); this.hiss(1800, 300, 0.2, 0.3, 0.05); }
}
