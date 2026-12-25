import { SOUND } from './config.js';

/** 効果音。すべてその場で合成する。BGM だけ、config.js に URL を入れると流れる */
export default class Sound {
    constructor(volume = SOUND.volume) {
        this.volume = volume;
        const Context = window.AudioContext ?? window.webkitAudioContext;
        if (!Context) return;
        const c = (this.context = new Context());
        this.master = c.createGain();
        const limiter = c.createDynamicsCompressor(); // 音が重なっても割れないようにする
        this.master.connect(limiter).connect(c.destination);
        this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const data = this.noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.last = {};
        this.setVolume(volume);
    }

    get blocked() { return !!this.context && this.context.state !== 'running'; }

    unlock() { return this.context?.resume(); }

    /** 0〜1 */
    setVolume(volume) {
        this.volume = Math.min(1, Math.max(0, volume));
        if (this.master) this.master.gain.value = this.volume;
        if (this.bgm) this.bgm.volume = this.volume * SOUND.bgm.volume;
    }

    play(name, power = 1) {
        if (!this.context || this.blocked) return;
        const now = this.context.currentTime;
        if (now - (this.last[name] ?? -1) < 0.05) return;
        this.last[name] = now;
        this[name](power);
    }

    tone(type, from, to, time, volume, delay = 0) {
        const o = this.context.createOscillator();
        const t = this.context.currentTime + delay;
        o.type = type;
        o.frequency.setValueAtTime(from, t);
        o.frequency.exponentialRampToValueAtTime(to, t + time);
        this.shape(o, t, time, volume);
    }

    hiss(from, to, time, volume, delay = 0, q = 0.8, type = 'bandpass') {
        const c = this.context;
        const s = c.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const t = c.currentTime + delay;
        const f = c.createBiquadFilter();
        f.type = type;
        f.Q.value = q;
        f.frequency.setValueAtTime(from, t);
        f.frequency.exponentialRampToValueAtTime(to, t + time);
        this.shape(s, t, time, volume, f);
    }

    shape(source, t, time, volume, filter) {
        const g = this.context.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.012, time / 4));
        g.gain.exponentialRampToValueAtTime(0.001, t + time);
        (filter ? source.connect(filter) : source).connect(g);
        g.connect(this.master);
        source.start(t, source.loop ? Math.random() : undefined);
        source.stop(t + time);
    }

    /** エンジン音と走行音。鳴らし続けて、距離と速さで変える */
    startEngine() {
        if (!this.context || this.engine) return;
        const c = this.context;
        const gain = c.createGain();
        gain.gain.value = 0;
        const low = c.createBiquadFilter();
        low.type = 'lowpass';
        low.frequency.value = 420;
        const motors = [46, 69.5, 93].map((f, i) => {
            const o = c.createOscillator();
            o.type = i ? 'sawtooth' : 'square';
            o.frequency.value = f;
            const g = c.createGain();
            g.gain.value = [0.5, 0.4, 0.22][i];
            o.connect(g).connect(low);
            o.start();
            return { o, f };
        });
        const road = c.createBufferSource();
        road.buffer = this.noise;
        road.loop = true;
        const band = c.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.value = 520;
        band.Q.value = 0.5;
        const tires = c.createGain();
        tires.gain.value = 0;
        road.connect(band).connect(tires).connect(this.master);
        road.start();
        low.connect(gain).connect(this.master);
        this.engine = { gain, tires, motors, sources: [road, ...motors.map((m) => m.o)] };
    }

    drive(distance, speed, rate, on) {
        if (!this.engine || this.blocked) return;
        const t = this.context.currentTime;
        const near = on ? 1 / (1 + (distance / 11) ** 2) : 0;
        this.engine.gain.gain.setTargetAtTime(near * (0.16 + speed * 0.022), t, 0.08);
        this.engine.tires.gain.setTargetAtTime(near * speed * 0.05, t, 0.08);
        for (const { o, f } of this.engine.motors) o.frequency.setTargetAtTime(f * (0.62 + speed * 0.045) * (0.55 + rate * 0.45), t, 0.05);
    }

    startBgm() {
        if (!SOUND.bgm.url || this.bgm) return;
        this.bgm = Object.assign(new Audio(SOUND.bgm.url), { loop: true, volume: this.volume * SOUND.bgm.volume });
        this.bgm.play().catch(() => { this.bgm = undefined; });
    }

    crash(power) {
        this.tone('sine', 130, 28, 1.1, 1);
        this.tone('triangle', 210, 48, 0.5, 0.6);
        this.hiss(1800, 160, 0.9, 1 * power, 0, 0.5);
        this.hiss(5200, 900, 0.35, 0.5);
        for (const [i, f] of [311, 523, 742, 1180].entries()) this.tone('triangle', f, f * 0.96, 0.9 - i * 0.13, 0.1, 0.01 * i); // 鋼の橋桁が鳴る
        for (let i = 0; i < 7; i++) this.hiss(700 + Math.random() * 1200, 260, 0.12, 0.45, 0.08 + Math.random() * 0.7, 1.4);
        if (power > 1.4) { this.tone('sine', 74, 24, 1.8, 0.9, 0.04); this.hiss(300, 4200, 0.7, 0.35, 0.05, 1.2); }
    }
    brake() { this.tone('sawtooth', 1320, 980, 0.8, 0.03); this.tone('triangle', 1890, 1450, 0.75, 0.05); this.hiss(2600, 1300, 0.8, 0.22, 0, 2.5); }
    whoosh() { this.hiss(320, 1500, 0.5, 0.3, 0, 1.1); this.hiss(1500, 300, 0.6, 0.35, 0.45, 1.1); }
    thud(power) { this.tone('sine', 150, 62, 0.12, 0.35 * power); this.hiss(850, 260, 0.11, 0.4 * power, 0, 1.2); }
    land(power) {
        this.tone('sine', 165, 46, 0.28, 0.95 * power);
        this.hiss(1100, 210, 0.2, 0.95 * power, 0, 0.9);
        this.hiss(2600, 1200, 0.07, 0.35 * power, 0.01, 1);
    }
    touch() { this.hiss(1500, 700, 0.09, 0.22, 0, 1); this.tone('sine', 190, 120, 0.06, 0.14); }
    tape() {
        this.hiss(1900, 4600, 0.6, 0.5, 0, 2.2);
        for (let i = 0; i < 24; i++) this.hiss(2300 + i * 80, 3400, 0.02, 0.45, i * 0.024, 3);
        this.hiss(4200, 1200, 0.14, 0.5, 0.58, 1.5);
    }
    open(power) {
        for (const d of [0.1, 0.18, 0.4]) { this.hiss(520, 1500, 0.2, 0.55, d, 1.4); this.tone('triangle', 210, 130, 0.1, 0.2, d); }
        this.tone('sine', 262, 784, 1.1, 0.12 * (1 + power), 0.3);
        this.tone('sine', 394, 1175, 1.1, 0.08 * (1 + power), 0.35);
    }
    card(power) {
        this.hiss(700, 5200, 1.7, 0.12, 0, 1.6);
        for (let i = 0; i < 9 + power * 4; i++) this.tone('sine', 1047 * 2 ** ((i * 7) % 24 / 12), 1047 * 2 ** ((i * 7) % 24 / 12), 0.4, 0.05, i * 0.13);
    }
    /** level 0〜4 で音の数と厚みが変わる */
    fanfare(level) {
        const melody = [[523, 784], [523, 659, 784], [523, 659, 784, 1047], [523, 659, 784, 1047, 1319], [523, 659, 784, 1047, 1319, 1568, 2093]][level];
        melody.forEach((f, i) => {
            const end = i === melody.length - 1;
            for (const [type, k, vol] of [['triangle', 1, 0.24], ['square', 1, 0.045], ['sine', 0.5, 0.16]]) this.tone(type, f * k, f * k, end ? 1.5 : 0.24, vol, i * 0.085);
        });
        const at = melody.length * 0.085;
        if (level >= 2) for (const f of [523, 659, 784, 1047]) this.tone('sawtooth', f, f, 1.4, 0.035, at);
        if (level >= 3) { this.tone('sine', 98, 40, 0.9, 0.7); this.hiss(6200, 2400, 1.5, 0.16, at, 0.5); }
        if (level >= 4) for (let i = 0; i < 16; i++) this.tone('sine', 1568 * 2 ** ((i % 8) / 6), 1568 * 2 ** ((i % 8) / 6), 0.3, 0.06, at + 0.15 + i * 0.07);
    }

    dispose() {
        this.engine?.sources.forEach((s) => s.stop());
        this.bgm?.pause();
        this.context?.close();
    }
}
