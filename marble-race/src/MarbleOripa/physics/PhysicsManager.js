import Matter from 'matter-js';

const { Body, Composite, Engine, Events } = Matter;

/** 1 回の計算で進める時間。端末の描画速度に関係なく固定 */
export const STEP = 1000 / 240;

/** Matter.js の世界。描画のことは何も知らない */
export default class PhysicsManager {
    constructor() {
        this.engine = Engine.create({ positionIterations: 8, velocityIterations: 8 });
        this.engine.gravity.scale = 0; // 真上から見たコースなので重力は使わず、TrackDrive が進ませる
        this.contacts = []; // 前回の takeContacts() 以降に起きた、玉の衝突
        this.kicks = [];
        Events.on(this.engine, 'collisionStart', ({ pairs }) => pairs.forEach((pair) => this.onContact(pair)));
    }

    add(bodies) {
        Composite.add(this.engine.world, bodies);
    }

    remove(bodies) {
        Composite.remove(this.engine.world, bodies);
    }

    step() {
        Engine.update(this.engine, STEP);
        for (const { body, nx, ny, kick } of this.kicks) {
            const v = Body.getVelocity(body);
            const add = kick - (v.x * nx + v.y * ny);
            if (add > 0) Body.setVelocity(body, { x: v.x + nx * add, y: v.y + ny * add });
        }
        this.kicks.length = 0;
    }

    onContact({ collision }) {
        let a = collision.bodyA.parent;
        let b = collision.bodyB.parent;
        let { x: nx, y: ny } = collision.normal; // B から A へ向いている
        if (a.label !== 'marble') {
            [a, b] = [b, a];
            nx = -nx;
            ny = -ny;
        }
        if (a.label !== 'marble') return;
        if (b.isSensor && b.label !== 'bonus') return; // すり抜け中の障害物
        const va = Body.getVelocity(a);
        const vb = Body.getVelocity(b);
        this.contacts.push({
            kind: b.label,
            marble: a.plugin.marble,
            x: a.position.x - nx * a.circleRadius,
            y: a.position.y - ny * a.circleRadius,
            impact: Math.abs((va.x - vb.x) * nx + (va.y - vb.y) * ny),
            other: b,
        });
        if (b.plugin.kick) this.kicks.push({ body: a, nx, ny, kick: b.plugin.kick });
    }

    takeContacts() {
        const list = this.contacts;
        this.contacts = [];
        return list;
    }

    destroy() {
        Events.off(this.engine);
        Composite.clear(this.engine.world, false);
        Engine.clear(this.engine);
    }
}
