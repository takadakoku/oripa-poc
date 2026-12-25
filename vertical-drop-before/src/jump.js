import { AIR_DRAG, PHYSICS, SHAFT, SIZE, SPIKE, START_X, START_Y, STEP_OFF, WIDTH } from './config.js';
import { chuteSpeed } from './equipment.js';

const G = PHYSICS.gravity * 0.001 * PHYSICS.step ** 2; // 1 step ごとに増える落下速度

/** その深さで、体の端がちょうどトゲの先に触れる x */
function touchX(depth, side, width) {
    const { top, narrow: knee, gap: [wide, narrow] } = SHAFT;
    const half = (wide + (narrow - wide) * Math.min(1, (depth - top) / (knee - top))) / 2;
    return WIDTH / 2 + side * Math.max(0, half - SPIKE.length - width[side < 0 ? 0 : 1] * SIZE);
}

/**
 * 板の端から落ちて、トゲに触れるまでの横の動きを決める。
 * side   どちらの壁に触れるか（-1 左 / 1 右）
 * slant  縦穴に入ったときの斜め具合。0 = 真下に落ちる / 1 = 飛び出した勢いのまま、触れるまで斜めに進む
 * spec   EQUIPMENT の 1 件。体の幅と、落下速度を使う
 * hold   この step 数までは縦穴の真ん中を落ち、その後でゆっくり壁へ寄る（プレミアム演出）
 * 返す at(t) は、板を離れてから t step 後の x。speed は離れる瞬間の横の速さ
 */
export function planDrop({ side, slant }, depth, feet, spec, hold = 0) {
    const from = START_X + (spec.reach ?? STEP_OFF.reach) * SIZE;
    // 縦穴の入口に着くまでの step 数
    let [air, y, v] = [0, START_Y - feet, 0];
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
    // 左の壁が板より後ろになるときは、逆戻りしないよう右の壁にする
    if (side < 0 && touchX(depth, side, spec.width) < from + 10) side = 1;
    const goal = touchX(depth, side, spec.width);
    const centered = hold || spec.approach;
    const vx = centered ? 0 : (slant * (goal - from)) / (air + inside); // 縦穴の中での横の速さ
    const enter = centered ? WIDTH / 2 : goal - vx * inside;
    const [slowest, fastest] = STEP_OFF.speed;
    const speed = Math.max(slowest, Math.min(fastest, (2 * (enter - from)) / air - vx));
    // 空中では、speed で飛び出し、入口でちょうど enter と vx になるように、なめらかにつなぐ
    const leave = (t) => {
        const k = t / air;
        return (1 - k) ** 2 * ((1 + 2 * k) * from + k * air * speed) + k * k * ((3 - 2 * k) * enter - (1 - k) * air * vx);
    };
    const start = Math.max(air, Math.min(air + inside - 60, Math.max(hold, air + inside - (spec.approach ?? Infinity))));
    const at = (t) => {
        if (t < air) return leave(t);
        if (!centered) return enter + vx * (t - air);
        const m = Math.max(0, Math.min(1, (t - start) / (air + inside - start)));
        return enter + (goal - enter) * m * m * (3 - 2 * m);
    };
    return { at, speed, side, depth };
}
