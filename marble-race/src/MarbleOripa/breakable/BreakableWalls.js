import Matter from 'matter-js';

const { Bodies } = Matter;
const DEPTH = 8; // ブロック 1 段の、進行方向の厚み

/**
 * コースをふさぐ壊れる壁。rows 段 × cols 列のブロックでできていて、1 個ずつ耐久値 hp を持つ。
 * ここは置く・傷つける・取り除くだけ。玉との関係は GameRules が決める。
 */
export default class BreakableWalls {
    constructor(physics, specs, track) {
        this.physics = physics;
        this.track = track;
        this.blocks = specs.flatMap(({ at, rows = 1, cols = 1, hp = 1 }) => {
            const center = track.angleAt(at);
            const width = (track.halfLane * 2) / cols;
            return Array.from({ length: rows * cols }, (_, i) => {
                const t = center + ((Math.floor(i / cols) - (rows - 1) / 2) * (DEPTH + 0.4)) / track.centerRadius(center);
                const { x, y } = track.point(t, ((i % cols) - (cols - 1) / 2) * width);
                const angle = Math.atan2(y, x);
                const block = { t, x, y, angle, width, depth: DEPTH, hp, maxHp: hp, broken: false };
                block.body = Bodies.rectangle(x, y, width, DEPTH, { isStatic: true, label: 'block', angle, restitution: 0.2 });
                block.body.plugin.block = block; // 生成時に渡すと複製されてしまう
                return block;
            });
        });
        physics.add(this.blocks.map((b) => b.body));
    }

    /** 1 回分の傷を与える。壊れたら true */
    damage(block) {
        block.hp--;
        if (block.hp > 0) return false;
        block.broken = true;
        this.physics.remove(block.body);
        this.blocks.splice(this.blocks.indexOf(block), 1);
        return true;
    }

    /** t より先にある、最初の壊れていないブロックの位置 */
    nextAfter(t) {
        return this.blocks.reduce((min, b) => (b.t > t && b.t < min ? b.t : min), Infinity);
    }
}
