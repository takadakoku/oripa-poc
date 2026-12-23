/**
 * レアリティ別の進行。当選結果は外から渡された値だけで決まり、ここの値も物理演算も結果を変えない。
 *
 * touch    トゲに触れ始める深さ。跳んだ後の軌道は、ここに届くように逆算する（jump.js）
 * jumps    跳び方の候補。毎回どれか 1 つを選ぶ。height 跳ぶ高さ(px) / side 触れる壁（-1 左 / 1 右）
 *          slant 0 = 真下に落ちる 〜 1 = 触れるまで斜めに落ちる
 * end      引っかかって終わる深さ。ここを過ぎて最初に当たったトゲに刺さる。どのレアリティも必ずここで終わる
 * tears    落下中に体が外れる回数の上限。深さに応じて少しずつ解放される
 * keepHead 頭だけは外れない
 * finale   刺さった瞬間に外れるもの（limb / waist）
 * rays     カードの後ろの放射（null = なし） / confetti 紙吹雪
 */
export const RARITIES = {
    N: { touch: 1750, jumps: [{ height: 28, side: -1, slant: 0 }, { height: 135, side: 1, slant: 1 }], end: 2000, tears: 2, finale: 'limb', color: '#b9bdc2', rays: null, confetti: false },
    R: { touch: 3200, jumps: [{ height: 50, side: -1, slant: 0 }, { height: 120, side: 1, slant: 1 }], end: 3900, tears: 4, finale: 'limb', color: '#5b9bd8', rays: null, confetti: false },
    SR: { touch: 5000, jumps: [{ height: 70, side: -1, slant: 0 }, { height: 100, side: 1, slant: 1 }], end: 5900, tears: 5, finale: 'waist', color: '#b07be0', rays: ['#6d4a94', '#8a63b5'], confetti: false },
    SSR: { touch: 6900, jumps: [{ height: 95, side: -1, slant: 0 }, { height: 115, side: 1, slant: 0.8 }], end: 8000, tears: 7, finale: 'waist', color: '#f2c230', rays: ['#b8862a', '#dcae48'], confetti: true },
    UR: { touch: 7900, jumps: [{ height: 105, side: -1, slant: 0 }, { height: 135, side: 1, slant: 0.7 }], end: 9200, tears: 6, keepHead: true, finale: 'waist', color: '#f0503c', rays: ['#c2402f', '#e2a93a'], confetti: true },
};
export const ORDER = Object.keys(RARITIES);
/** 終わる深さを過ぎてもトゲに当たらないとき、この距離までに必ず近くのトゲへ刺す */
export const END_WINDOW = 600;

/** 今の深さで確定しているレアリティ。前のレアリティの終わる範囲を抜けると 1 つ上がる */
export const rankAt = (y) => ORDER[ORDER.slice(0, -1).filter((r) => y > RARITIES[r].end + END_WINDOW).length];
