/** 効果音の仮素材。8bit 風の短い波形をその場で合成する。t は秒、戻り値は -1〜1 */
const square = (phase) => (phase % 1 < 0.5 ? 1 : -1);
const tri = (phase) => Math.abs((phase % 1) * 4 - 2) - 1;
const noise = () => Math.random() * 2 - 1;
const decay = (t, len) => Math.max(0, 1 - t / len);
/** 周波数が from → to に変わるときの位相 */
const sweep = (t, len, from, to) => from * t + ((to - from) * t * t) / (2 * len);

/** 音を順番に鳴らす。最後の音だけ長く伸ばす */
const melody = (notes, step) => ({
    len: notes.length * step + 0.35,
    fn: (t) => {
        const i = Math.min(notes.length - 1, Math.floor(t / step));
        const local = t - i * step;
        const env = i === notes.length - 1 ? decay(local, step + 0.35) : decay(local, step * 1.3);
        return (square(notes[i] * t) * 0.5 + tri(notes[i] * 2 * t) * 0.3) * env;
    },
});

const VOICES = {
    fall: { len: 0.9, fn: (t) => tri(sweep(t, 0.9, 1150, 240)) * decay(t, 0.95) * 0.8 },
    hit: { len: 0.2, fn: (t) => (square(sweep(t, 0.2, 340, 70)) * 0.6 + noise() * 0.5 * decay(t, 0.06)) * decay(t, 0.2) },
    pop: { len: 0.13, fn: (t) => tri(sweep(t, 0.13, 260, 1300)) * decay(t, 0.13) },
    smash: { len: 0.24, fn: (t) => (noise() * 0.7 + square(sweep(t, 0.24, 200, 60)) * 0.3) * decay(t, 0.24) ** 2 },
    impact: { len: 0.4, fn: (t) => (square(sweep(t, 0.4, 520, 45)) * 0.5 + tri(sweep(t, 0.4, 1500, 300)) * 0.3 + noise() * 0.5 * decay(t, 0.1)) * decay(t, 0.4) },
    hook: { len: 0.35, fn: (t) => (noise() * decay(t, 0.05) + tri(sweep(t, 0.35, 420, 60)) * 0.8) * decay(t, 0.35) },
    struggle: { len: 0.12, fn: (t) => square(sweep(t, 0.12, 240, 420)) * decay(t, 0.12) * 0.6 },
    gameover: melody([392, 370, 349, 330, 196], 0.2),
    graze: { len: 0.3, fn: (t) => (tri(sweep(t, 0.3, 700, 1700)) * 0.6 + noise() * 0.25) * Math.sin((t / 0.3) * Math.PI) },
    revive: melody([392, 523, 659, 784, 1047, 1319], 0.08),
    land: { len: 0.45, fn: (t) => (tri(sweep(t, 0.45, 150, 35)) + noise() * 0.6 * decay(t, 0.12)) * decay(t, 0.45) },
    card: melody([523, 659, 784], 0.1),
    special: melody([523, 523, 523, 698, 880, 784, 880, 1047], 0.11),
};

export function synthesize(context, key) {
    const { len, fn } = VOICES[key];
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(len * rate), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.max(-1, Math.min(1, fn(i / rate))) * 0.6;
    return buffer;
}
