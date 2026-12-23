import { DAMAGE, PHYSICS } from '../config/gameConfig.js';

/**
 * Matter の衝突イベントを受け取り、「どのパーツが・どこで・どの強さで当たったか」に整理して渡す。
 * イベント中に剛体を消すと Matter の計算が壊れるため、いったん溜めて step の後に処理する。
 */
export default class CollisionSystem {
    /**
     * handlers.onHit({ part, spike, x, y, nx, power })  つながっているパーツがトゲに当たった
     * handlers.onLooseHit({ part, x, y })               分離したパーツがトゲに当たった
     * handlers.onWall(side)                             つながっているパーツが壁に当たった
     * handlers.onFloor(part, speed)                     床に着いた
     */
    constructor(scene, handlers) {
        this.handlers = handlers;
        this.queue = [];
        this.globalCooldown = 0;
        this.eager = false; // true の間は、クールダウンや弱い接触も見逃さない（引っかかる場所で使う）
        this.world = scene.matter.world;
        this.world.on('collisionstart', this.collect, this);
        // 触れたまま滑っているときも、クールダウン明けにもう一度判定する
        this.world.on('collisionactive', this.collect, this);
    }

    collect({ pairs }) {
        for (const { bodyA, bodyB, collision } of pairs) {
            const a = bodyA.parent.plugin;
            const b = bodyB.parent.plugin;
            const part = a.part ?? b.part;
            const other = a.part ? b : a;
            if (!part || !(other.spike || other.floor || other.wall)) continue;
            const { x, y } = collision.supports[0] ?? part.body.position;
            const { velocity: v } = part.body;
            this.queue.push({ part, spike: other.spike, floor: other.floor, wall: other.wall, x, y, speed: Math.hypot(v.x, v.y) });
        }
    }

    /** 物理 1 step の後に呼ぶ */
    process(hero) {
        this.globalCooldown -= PHYSICS.step;
        const { queue } = this;
        this.queue = [];
        for (const { part, spike, floor, wall, x, y, speed } of queue) {
            const attached = hero.list.includes(part);
            if (floor) {
                if (attached) this.handlers.onFloor(part, speed);
                continue;
            }
            if (wall) {
                if (attached) this.handlers.onWall(wall);
                continue;
            }
            const eager = this.eager && attached;
            if (!eager && (part.cooldown > 0 || speed < DAMAGE.minSpeed)) continue;
            if (!eager && attached && this.globalCooldown > 0 && !spike.body.isSensor) continue;
            part.cooldown = DAMAGE.cooldown;
            if (!attached) {
                this.handlers.onLooseHit({ part, x, y });
                continue;
            }
            this.globalCooldown = DAMAGE.globalCooldown;
            this.handlers.onHit({ part, spike, x, y, nx: -spike.side, power: Math.min(1, speed / 13) });
        }
    }

    destroy() {
        this.world.off('collisionstart', this.collect, this);
        this.world.off('collisionactive', this.collect, this);
    }
}
