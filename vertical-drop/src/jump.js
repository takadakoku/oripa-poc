import { AIR_DRAG, CROUCH_DEPTH, PHYSICS, SHAFT, SPIKE, START_X, START_Y, WIDTH } from './config.js';
import { chuteSpeed } from './equipment.js';

const G = PHYSICS.gravity * 0.001 * PHYSICS.step ** 2; // 1 step ごとに増える落下速度

/** その深さで、体の端がちょうどトゲの先に触れる x */
function touchX(depth, side, width) {
    const { top, narrow: knee, gap: [wide, narrow] } = SHAFT;
    const half = (wide + (narrow - wide) * Math.min(1, (depth - top) / (knee - top))) / 2;
    return WIDTH / 2 + side * Math.max(0, half - SPIKE.length - width[side < 0 ? 0 : 1]);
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
 * height  跳ぶ高さ / side どちらの壁に触れるか（-1 左 / 1 右）
 * slant   縦穴に入ったときの斜め具合。0 = 真下に落ちる / 1 = 跳んだ勢いのまま、触れるまで斜めに進む
 */
/**
 * spec      EQUIPMENT の 1 件。体の幅と、落下速度を使う
 * hold      この step 数までは縦穴の真ん中を落ち、その後でゆっくり壁へ寄る（プレミアム演出）
 */
export function planJump({ height, side, slant }, depth, feet, spec, hold = 0) {
    const lift = liftFor(height + CROUCH_DEPTH);
    // 縦穴の入口に着くまでの step 数
    let [air, y, v] = [0, START_Y - feet + CROUCH_DEPTH, -lift];
    let fell = 0; // 落ち始めてからの step 数
    const { fallSpeedMultiplier: slow, openDelay } = spec;
    const drop = () => {
        const open = slow < 1 ? fell - openDelay / PHYSICS.step : -1;
        y += v = Math.min(v * (1 - AIR_DRAG) + G, PHYSICS.maxFall * (open > 0 ? chuteSpeed(open, slow) : 1));
        if (v > 2) fell++;
    };
    for (; y < SHAFT.top; air++) drop();
    let inside = 0;
    for (; y < depth; inside++) drop();
    const goal = touchX(depth, side, spec.width);
    if (hold || spec.approach) {
        const start = Math.max(air, Math.min(air + inside - 60, Math.max(hold, air + inside - (spec.approach ?? Infinity))));
        const at = (t) => {
            const k = Math.min(1, t / air);
            const m = Math.max(0, Math.min(1, (t - start) / (air + inside - start)));
            return t < air ? START_X + (WIDTH / 2 - START_X) * (2 * k - k * k) : WIDTH / 2 + (goal - WIDTH / 2) * m * m * (3 - 2 * m);
        };
        return { lift, at, side, depth };
    }
    const vx = (slant * (goal - START_X)) / (air + inside); // 縦穴の中での横の速さ
    const enter = goal - vx * inside;
    // 空中では、入口でちょうど vx になるよう、少しずつ横の勢いが落ちる
    const first = (2 * (enter - START_X)) / air - vx;
    const at = (t) => (t < air ? START_X + first * t + ((vx - first) / 2 / air) * t * t : enter + vx * (t - air));
    return { lift, at, side, depth };
}
