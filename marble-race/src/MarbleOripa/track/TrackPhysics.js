import Matter from 'matter-js';

const { Bodies } = Matter;
const FIXED = { isStatic: true, friction: 0.01, restitution: 0.5 };

/** コースの当たり判定。SpiralTrack の壁の曲線に沿って、短い板をすき間なく並べる */
export default class TrackPhysics {
    constructor(physics, track, gateT) {
        this.physics = physics;
        const { wall, wallEnd } = track;
        this.walls = [];
        for (let t = 0; t < wallEnd - 1e-6;) {
            // 中心に近いほど細かく刻み、曲線とのずれを抑える
            const step = Math.min(8 / track.wallRadius(t), 0.12, wallEnd - t);
            this.walls.push(plank(track.wallPoint(t), track.wallPoint(t + step), wall, 'wall'));
            t += step;
        }
        const across = (t, label) => plank(track.polar(t, track.wallRadius(t)), track.polar(t, track.wallRadius(t) - track.pitch), wall, label);
        this.walls.push(across(0, 'wall')); // スタートの突き当たり
        this.gate = across(gateT, 'gate');
        physics.add([...this.walls, this.gate]);
    }

    openGate() {
        this.physics.remove(this.gate);
    }
}

/** 2 点を結ぶ板。継ぎ目に玉が引っかからないよう、わずかに重ねる */
function plank(a, b, thickness, label) {
    const length = Math.hypot(b.x - a.x, b.y - a.y) + 0.4;
    return Bodies.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, length, thickness, { ...FIXED, label, angle: Math.atan2(b.y - a.y, b.x - a.x) });
}
