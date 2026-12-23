import Matter from 'matter-js';

const { Bodies, Body } = Matter;
const FIXED = { isStatic: true, friction: 0.01 };

/** 種類ごとの標準の大きさ。設定側の size / length / kick / spin で変えられる */
const DEFAULTS = {
    pin: { size: 4.2, restitution: 0.9 },
    bump: { size: 6, restitution: 0.7 },
    bumper: { size: 5, restitution: 1, kick: 4.6 },
    spinner: { length: 15, width: 3.6, spin: 3, restitution: 0.6 },
};

/** 設定から障害物を作る。items は描画側にも渡す: { spec, x, y, angle, prevAngle, body } */
export default class ObstacleManager {
    constructor(physics, specs, track) {
        this.items = specs.map((given) => {
            const base = DEFAULTS[given.type];
            if (!base) throw new Error(`未定義の障害物です: ${given.type}`);
            const spec = { side: 0, ...base, ...given };
            const t = track.angleAt(spec.at);
            const { x, y } = track.point(t, spec.side * track.halfLane);
            const angle = track.startAngle + t;
            const option = { ...FIXED, restitution: spec.restitution, label: spec.type, plugin: { kick: spec.kick }, angle };
            const body = spec.type === 'spinner'
                ? Bodies.rectangle(x, y, spec.length, spec.width, { ...option, chamfer: { radius: spec.width * 0.45 } })
                : Bodies.polygon(x, y, 20, spec.size, option);
            return { spec, x, y, angle, prevAngle: angle, body };
        });
        this.open = false;
        physics.add(this.items.map((i) => i.body));
    }

    /** jammed の間だけ障害物をすり抜けられるようにして、進行が止まるのを防ぐ */
    step(seconds, jammed) {
        if (jammed !== this.open) {
            this.open = jammed;
            for (const { body } of this.items) body.isSensor = jammed;
        }
        for (const item of this.items) {
            item.prevAngle = item.angle;
            if (item.spec.type !== 'spinner') continue;
            item.angle += item.spec.spin * seconds;
            Body.setAngle(item.body, item.angle, true); // 回転を速度として持たせ、触れた玉を弾けるようにする
        }
    }
}
