/**
 * レアリティごとの公開演出。
 *   color   カードの枠と光の色
 *   play    カードが表になった瞬間に追加で行う演出（省略可）
 *           play({ scene, particles, card, depth }) : card は Phaser の Container
 *
 * 今回の POC では全レアリティが通常の公開で、色だけが違う。専用の演出は play に足す。
 */
export const REVEAL_STYLES = {
    N: { color: '#dfe6f2' },
    R: { color: '#4aa8ff' },
    SR: { color: '#b56bff' },
    SSR: { color: '#ffc83a' },
    UR: { color: '#ff7ad9' },
};
