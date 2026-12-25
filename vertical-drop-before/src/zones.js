import { BANDS } from './config.js';

/**
 * どの色の帯まで落ちて終わるか。色は config.js の BANDS と同じ順。カードの中身とは関係ない。
 *
 * weight   zone を指定しないときの出やすさの比
 * end      引っかかって終わる深さの範囲。始まる前に 1 つ選び、そこを過ぎて最初に当たったトゲに刺さる。
 *          END_WINDOW を足しても、次の色に入らないようにすること
 * lead     終わる深さの、これだけ手前からトゲに触れ始める。落ちる軌道は、ここに届くように逆算する（jump.js）
 * paths    落ち方の候補。毎回どれか 1 つを選ぶ。side 触れる壁（-1 左 / 1 右）
 *          slant 0 = 真下に落ちる 〜 1 = 触れるまで斜めに落ちる
 * tears    落下中に体が外れる回数の上限。深さに応じて少しずつ解放される
 * keepHead 落下中に、頭だけは外れない
 * finale   刺さった瞬間に外れるもの（limb / waist）
 * color    仮のカードの色 / rays カードの後ろの放射（null = なし） / confetti 紙吹雪
 */
const paths = (slant) => [{ side: -1, slant: 0 }, { side: 1, slant }];
export const ZONES = {
    white: { name: '白', weight: 28, end: [1900, 2000], lead: 250, paths: paths(1), tears: 2, finale: 'limb', color: '#b9bdc2', rays: null, confetti: false },
    blue: { name: '青', weight: 23, end: [2760, 2940], lead: 480, paths: paths(1), tears: 3, finale: 'limb', color: '#3f7fe0', rays: null, confetti: false },
    yellow: { name: '黄', weight: 19, end: [3700, 3900], lead: 700, paths: paths(1), tears: 4, finale: 'limb', color: '#e8c21c', rays: null, confetti: false },
    green: { name: '緑', weight: 15, end: [4700, 5900], lead: 900, paths: paths(1), tears: 5, finale: 'waist', color: '#2fae48', rays: ['#1f7a35', '#339a4b'], confetti: false },
    red: { name: '赤', weight: 10, end: [6700, 7950], lead: 1100, paths: paths(0.8), tears: 7, finale: 'waist', color: '#e8403a', rays: ['#8f2422', '#b53a33'], confetti: true },
    gold: { name: '金', weight: 5, end: [8800, 9300], lead: 1300, paths: paths(0.7), tears: 6, keepHead: true, finale: 'waist', color: '#f2b91c', rays: ['#c2402f', '#e2a93a'], confetti: true },
};
export const ZONE_IDS = Object.keys(ZONES);
/** 終わる深さを過ぎてもトゲに当たらないとき、この距離までに必ず近くのトゲへ刺す */
export const END_WINDOW = 600;

/** その深さの、色の番号 */
export const zoneAt = (y) => Math.max(0, BANDS.filter(([top]) => top <= y).length - 1);
