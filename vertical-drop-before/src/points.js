import { POINTS } from './config.js';

/** その深さまで落ちたときのポイントの合計。深いほど、1 回の増え方が大きい */
export function pointsAt(y) {
    let total = 0;
    for (let mark = POINTS.from; mark <= y; mark += POINTS.every) {
        total += POINTS.gains.findLast(([top]) => top <= mark)[1];
    }
    return total;
}

export const format = (points) => `${Math.round(points).toLocaleString('en-US')} ${POINTS.unit}`;
