import { DEPTH, GIMMICKS, STAGE, VIEW } from '../config/gameConfig.js';

/**
 * 障害物の配置だけを計算する（描画・物理には触れない）。
 * どの隙間もキャラクターの胴体より広く取る。
 *
 * 障害物: { type, x, y, size, dir, zone }
 *   dir 'up'    … (x, y) が底辺の中央。上向き
 *   dir 'right' … 左の壁から右向き。(x, y) が底辺の中央
 *   dir 'left'  … 右の壁から左向き
 */
const LEFT = STAGE.wall;
const RIGHT = VIEW.width - STAGE.wall;
const INNER = RIGHT - LEFT;
const CLEARANCE = STAGE.clearance;

const up = (x) => ({ x, dir: 'up' });
const fromLeft = () => ({ x: LEFT, dir: 'right' });
const fromRight = () => ({ x: RIGHT, dir: 'left' });

/** 1 段分の配置パターン。(段番号, トゲの大きさ) => 障害物の配列 */
const PATTERNS = {
    // 上部：広い間隔。2 本 ↔ 中央 1 本 + 両壁
    wide: (row) => (row % 2 === 0
        ? [up(VIEW.width / 2), fromLeft(), fromRight()]
        : [up(LEFT + INNER * 0.29), up(LEFT + INNER * 0.71)]),

    // 中央：左右交互に張り出し、反対側だけが空く → ジグザグに落ちる
    zigzag: (row, size) => {
        const first = size + CLEARANCE + size / 2;
        const offsets = [first, first + size + CLEARANCE];
        return row % 2 === 0
            ? [fromLeft(), ...offsets.map((o) => up(LEFT + o))]
            : [fromRight(), ...offsets.map((o) => up(RIGHT - o))];
    },

    // 下部：小さなトゲを千鳥に並べる
    dense: (row, size) => {
        const pitch = size + CLEARANCE + 4;
        const edge = row % 2 === 0 ? size / 2 + CLEARANCE : size * 1.5 + CLEARANCE;
        const count = Math.floor((INNER - edge * 2) / pitch) + 1;
        const start = VIEW.width / 2 - ((count - 1) * pitch) / 2;
        const row_ = Array.from({ length: count }, (_, i) => up(start + i * pitch));
        return row % 2 === 0 ? row_ : [fromLeft(), ...row_, fromRight()];
    },
};

/**
 * @param {number} topY 深度 0m の高さ
 * @param {{depth:number,type:string}} end 終了地点（rarities.js の end）
 * @param {[string,number][]} gimmicks 特殊ギミック（rarities.js の gimmicks）
 */
export function buildLayout({ topY, end, gimmicks }, random = Math.random) {
    const jitter = () => (random() * 2 - 1) * STAGE.jitter;
    const obstacles = [];
    const mirror = random() < 0.5 ? 1 : 0; // ジグザグの向きを毎回変える
    let y = STAGE.firstRowY;

    for (const zone of STAGE.zones) {
        const size = zone.spikeSize * STAGE.spikeScale;
        for (let row = 0; row < zone.rows; row++) {
            const flip = zone.pattern === 'zigzag' ? mirror : 0;
            for (const o of PATTERNS[zone.pattern](row + flip, size)) {
                obstacles.push({
                    type: 'spike',
                    size,
                    zone,
                    dir: o.dir,
                    x: o.dir === 'up' ? o.x + jitter() : o.x,
                    y: y + jitter(),
                });
            }
            y += zone.rowGap;
        }
    }
    const goalY = y - STAGE.zones.at(-1).rowGap + STAGE.goalGap;
    const yAt = (depth) => topY + (depth / DEPTH.max) * (goalY - topY);
    const endY = yAt(end.depth);
    const placed = gimmicks.map(([type, depth]) => ({
        type, x: VIEW.width / 2 + (random() * 2 - 1) * GIMMICKS.jitterX, y: yAt(depth),
    }));
    const spikes = obstacles.filter((o) => !placed.some((g) => {
        const [w, h] = GIMMICKS[g.type].clear;
        return Math.abs(o.x - g.x) < w && Math.abs(o.y - o.size / 2 - g.y) < h;
    }));
    return {
        obstacles: end.type === 'gameover' ? withBed(spikes, endY) : spikes,
        gimmicks: placed,
        goalY,
        endY,
        height: goalY + 260,
    };
}

/** 終了地点に、先端が endY に揃うトゲを壁から壁まで敷き詰める。重なる・近すぎるトゲは取り除く */
function withBed(obstacles, endY) {
    const { spikeSize, gap } = STAGE.bed;
    const count = Math.round(INNER / spikeSize);
    const size = INNER / count;
    const rest = obstacles.filter((o) => o.y + o.size / 2 < endY - gap || o.y - o.size > endY + size + 10);
    const bed = Array.from({ length: count }, (_, i) => ({
        type: 'spike', size, zone: STAGE.zones.at(-1), dir: 'up', x: LEFT + size * (i + 0.5), y: endY + size, bed: true,
    }));
    return [...rest, ...bed];
}
