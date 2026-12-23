import Matter from 'matter-js';

const { Bodies } = Matter;
export const BONUS_RADIUS = 12.5;

/** 増殖ボーナスの置き場所と取得の検知。玉を止めないセンサーなので、動きには影響しない */
export default class BonusPoints {
    constructor(physics, specs, track) {
        this.physics = physics;
        this.points = specs.map(({ at, value }) => {
            const { x, y } = track.point(track.angleAt(at));
            const point = { value, x, y, taken: false };
            point.body = Bodies.circle(x, y, BONUS_RADIUS, { isStatic: true, isSensor: true, label: 'bonus' });
            point.body.plugin.bonus = point; // 生成時に渡すと複製されてしまう
            return point;
        });
        physics.add(this.points.map((p) => p.body));
    }

    take(point) {
        point.taken = true;
        this.physics.remove(point.body);
    }
}
