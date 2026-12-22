/**
 * 効果音。assets/sounds/<キー>.mp3（ogg / wav / m4a も可）を置くと、その音に差し替わる。
 * ファイルがなければ systems/soundSynth.js の仮音を使う。
 * volume: 音量 / gap: 同じ音を続けて鳴らすときの最短間隔(ms)
 */
export const SOUNDS = {
    fall: { volume: 0.35, gap: 0 }, // 落下開始
    hit: { volume: 0.5, gap: 90 }, // トゲ接触
    pop: { volume: 0.6, gap: 60 }, // パーツ分離
    smash: { volume: 0.4, gap: 70 }, // トゲ破壊
    impact: { volume: 0.55, gap: 300 }, // UR の強い衝突
    hook: { volume: 0.65, gap: 0 }, // トゲに刺さる
    struggle: { volume: 0.25, gap: 250 }, // もがく
    gameover: { volume: 0.5, gap: 0 }, // GAME OVER
    graze: { volume: 0.4, gap: 200 }, // ギリギリ回避
    revive: { volume: 0.55, gap: 0 }, // 復活
    land: { volume: 0.7, gap: 0 }, // 最下部到達
    card: { volume: 0.5, gap: 0 }, // カード出現
    special: { volume: 0.5, gap: 0 }, // SSR 以上のカード出現
};
