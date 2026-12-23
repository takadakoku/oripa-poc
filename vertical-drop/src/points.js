import { BANDS, POINTS } from './config.js';

/** その深さまで落ちたときのポイントの合計。深い色の帯ほど、1 回の増え方が大きい。ゴールのボーナスは含まない */
export function pointsAt(y) {
    let total = 0;
    for (let mark = POINTS.from; mark <= y; mark += POINTS.every) {
        const band = BANDS.filter(([top]) => top <= mark).length - 1;
        total += POINTS.gains[Math.max(0, band)];
    }
    return total;
}

export const format = (points) => `${Math.round(points).toLocaleString('en-US')} ${POINTS.unit}`;
