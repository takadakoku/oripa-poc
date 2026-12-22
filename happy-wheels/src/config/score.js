import { SCORE_TABLE } from './gameConfig.js';

/** 深度(m) → スコア。表の間は直線で補間する */
export function scoreAt(depth) {
    const next = SCORE_TABLE.findIndex(([d]) => d >= depth);
    if (next < 0) return SCORE_TABLE.at(-1)[1];
    if (next === 0) return SCORE_TABLE[0][1];
    const [d0, s0] = SCORE_TABLE[next - 1];
    const [d1, s1] = SCORE_TABLE[next];
    return Math.floor(s0 + ((s1 - s0) * (depth - d0)) / (d1 - d0));
}
