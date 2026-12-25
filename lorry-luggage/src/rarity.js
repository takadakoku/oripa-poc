/**
 * レアリティ別の演出。シーンは共通で、ここの値だけで差をつける。
 * 新しいレアリティを足すときは、base との違いだけを書く。
 */
const base = {
    color: '#ffffff', // 光とカード枠の色
    accent: '#8d97a5',
    slow: 0.3, // 衝突時の時間の進む速さ（小さいほどゆっくり）
    burst: 1, // 段ボールを弾き飛ばす強さ
    layers: 7, // 段ボールを積む段数（多いほど崩れる数が増える）
    dust: 1, // 土ぼこりの量
    debris: 26, // 橋のかけらの数
    sparks: 0, // 火花の数
    shake: 1, // カメラの揺れ
    shockwave: 0, // 衝撃波の輪の数
    flash: 0, // 衝突時の画面の光
    boxGlow: 0, // 箱そのものの発光
    light: 0.5, // 箱から漏れる光の強さ
    rays: 0, // 光の筋の数
    glitter: 14, // 箱から舞い上がる光の粒
    rainbow: false, // 光を虹色にする
    truck: 'normal', // normal / special（電飾トラック）
    cardTurns: 1.5, // カードが回る回数（表で止まるよう .5 刻み）
    fanfare: 0, // 効果音の豪華さ 0〜4
};

export const RARITIES = {
    N: { ...base },
    R: { ...base, color: '#6fc3ff', accent: '#2f8be0', dust: 1.3, debris: 36, sparks: 26, shake: 1.2, burst: 1.15, light: 0.65, glitter: 22, fanfare: 1 },
    SR: { ...base, color: '#c48bff', accent: '#8a44e6', layers: 8, burst: 1.35, dust: 1.5, debris: 44, sparks: 40, shake: 1.3, light: 1, rays: 7, glitter: 40, fanfare: 2 },
    SSR: { ...base, color: '#ffd35a', accent: '#e79a00', slow: 0.22, layers: 8, burst: 1.6, dust: 1.7, debris: 52, sparks: 70, shake: 1.6, shockwave: 2, flash: 0.55, boxGlow: 1, light: 1.3, rays: 10, glitter: 70, cardTurns: 2.5, fanfare: 3 },
    UR: { ...base, color: '#fff0c8', accent: '#ff4fa0', slow: 0.16, layers: 8, burst: 1.9, dust: 1.7, debris: 60, sparks: 110, shake: 1.8, shockwave: 3, flash: 0.85, boxGlow: 1.2, light: 1.6, rays: 14, glitter: 110, rainbow: true, truck: 'special', cardTurns: 3.5, fanfare: 4 },
};
export const RARITY_IDS = Object.keys(RARITIES);
