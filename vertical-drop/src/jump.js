import { AIR_DRAG, CROUCH_DEPTH, FLOOR_Y, PHYSICS, SHAFT, SPIKE, START_X, START_Y, WIDTH } from './config.js';

const BODY = { [-1]: 19, 1: 32 }; // 体の中心から、振った手足までのおよその幅。右向きなので、脚の出る右が広い
const G = PHYSICS.gravity * 0.001 * PHYSICS.step ** 2; // 1 step ごとに増える落下速度

/** その深さで、体の端がちょうどトゲの先に触れる x */
function touchX(depth, side) {
    const { top, bottom, gap: [wide, narrow] } = SHAFT;
    const half = (wide + ((narrow - wide) * (depth - top)) / (bottom - top)) / 2;
    return WIDTH / 2 + side * (half - SPIKE.length - BODY[side]);
}

/** 空気抵抗があっても、ちょうどその高さまで届く初速 */
function liftFor(height) {
    for (let lift = 0; ; lift += 0.05) {
        let rise = 0;
        for (let v = lift; v > 0; v = v * (1 - AIR_DRAG) - G) rise += v;
        if (rise >= height) return lift;
    }
}

/**
 * 板から跳んで、トゲに触れるまでの横の動きを決める。
 * height  跳ぶ高さ / side どちらの壁に触れるか（-1 左 / 1 右 / 0 触れずに真ん中）
 * slant   縦穴に入ったときの斜め具合。0 = 真下に落ちる / 1 = 跳んだ勢いのまま、触れるまで斜めに進む
 */
export function planJump({ height, side, slant }, depth, feet) {
    const lift = liftFor(height + CROUCH_DEPTH);
    // 縦穴の入口に着くまでの step 数
    let [air, y, v] = [0, START_Y - feet + CROUCH_DEPTH, -lift];
    for (; y < SHAFT.top; air++) y += v = Math.min(v * (1 - AIR_DRAG) + G, PHYSICS.maxFall);
    const inside = ((side ? depth : FLOOR_Y) - SHAFT.top) / PHYSICS.maxFall;
    const goal = side ? touchX(depth, side) : WIDTH / 2;
    const vx = (slant * (goal - START_X)) / (air + inside); // 縦穴の中での横の速さ
    const enter = goal - vx * inside;
    // 空中では、入口でちょうど vx になるよう、少しずつ横の勢いが落ちる
    const first = (2 * (enter - START_X)) / air - vx;
    const at = (t) => (t < air ? START_X + first * t + ((vx - first) / 2 / air) * t * t : enter + vx * (t - air));
    return { lift, at };
}
