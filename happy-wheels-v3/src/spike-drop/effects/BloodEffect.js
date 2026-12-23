import { BLOOD } from '../config/gameConfig.js';

const RED = 0xd90c0c;
const DARK = 0x9c070b;
const rand = (min, max) => min + Math.random() * (max - min);

/**
 * 血。縁も濃淡もない小さな赤い点で、体の速度を引き継いで一緒に落ちる。壁に当たると、しばらくそこに残る。
 * 切れた関節からは流れ続け、切れた直後は赤い筋でつながって見える（見た目だけで、物理には関わらない）。
 */
export default class BloodEffect {
    constructor(scene, stage) {
        this.stage = stage;
        this.front = scene.add.graphics().setDepth(45);
        this.drops = [];
        this.flows = [];
        this.strands = [];
    }

    /** vx, vy は元になる物体の速度(px/step) */
    burst(x, y, count, { x: vx, y: vy }, spread = 5) {
        for (let i = 0; i < count; i++) {
            const a = rand(0, Math.PI * 2);
            const s = spread * Math.sqrt(Math.random());
            const k = rand(0.35, 1.05);
            this.add(x + rand(-3, 3), y + rand(-3, 3), vx * k + Math.cos(a) * s, vy * k + Math.sin(a) * s - spread * 0.35);
        }
    }

    add(x, y, vx, vy) {
        if (this.drops.length >= BLOOD.max) this.drops.shift();
        this.drops.push({ x, y, vx, vy, r: rand(0.8, 1.9), life: rand(...BLOOD.life), stuck: false, color: Math.random() < 0.22 ? DARK : RED });
    }

    /** 関節が切れたとき。wounds は CharacterBase.openWound の戻り値 */
    tear(wounds) {
        for (const { body, lost, head } of wounds) {
            const at = body[0].toView(body[1]);
            this.burst(at.x, at.y, head ? 70 : 42, body[0].body.velocity, head ? 6.5 : 5);
            this.flows.push({ part: body[0], wound: body[1], time: 0, wait: 0, length: BLOOD.flow });
            this.flows.push({ part: lost[0], wound: lost[1], time: 0, wait: 0, length: BLOOD.flow * 0.5 });
            for (const offset of [-2.6, 0, 2.4]) this.strands.push({ body, lost, offset, reach: rand(...BLOOD.strand), bend: rand(-5, 5) });
        }
    }

    /** delta: スロー・停止を反映した、物理の進み(ms) */
    update(delta) {
        const step = delta / (1000 / 60);
        const g = this.front.clear();
        this.flows = this.flows.filter((f) => {
            f.time += delta;
            f.wait -= delta;
            if (f.part.destroyed || f.time > f.length) return false;
            if (f.wait <= 0) {
                f.wait = 1000 / 30 * (1 + 2.5 * (f.time / f.length));
                const { x, y } = f.part.toView(f.wound);
                const a = f.part.view.rotation + f.wound.angle + Math.PI / 2 + rand(-0.35, 0.35);
                const s = rand(1.2, 3.4) * (1 - 0.6 * (f.time / f.length));
                const v = f.part.body.velocity;
                this.add(x, y, v.x + Math.cos(a) * s, v.y + Math.sin(a) * s);
            }
            return true;
        });
        this.strands = this.strands.filter((s) => !s.body[0].destroyed && !s.lost[0].destroyed && this.drawStrand(g, s));

        this.drops = this.drops.filter((d) => {
            if ((d.life -= delta) <= 0) return false;
            if (!d.stuck) {
                d.vy += BLOOD.gravity * step;
                d.x += d.vx * step;
                d.y += d.vy * step;
                const side = this.stage.wallHit(d.x, d.y);
                if (side) {
                    d.stuck = true;
                    d.life = rand(...BLOOD.stain);
                    d.vy = rand(0.02, 0.16);
                    d.x += side * rand(0, 5);
                }
            } else {
                d.y += d.vy * step;
            }
            // 正方形を 2 つ重ねて、角の取れた点にする
            const r = d.stuck ? d.r * 1.25 : d.r;
            g.fillStyle(d.stuck ? DARK : d.color);
            g.fillRect(d.x - r, d.y - r * 0.6, r * 2, r * 1.2);
            g.fillRect(d.x - r * 0.6, d.y - r, r * 1.2, r * 2);
            return true;
        });
    }

    /** 3 つの短い線をつないだ筋。reach より離れたら切れる */
    drawStrand(g, { body, lost, offset, reach, bend }) {
        const a = body[0].toView({ x: body[1].x + offset, y: body[1].y });
        const b = lost[0].toView({ x: lost[1].x + offset, y: lost[1].y });
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const d = Math.hypot(dx, dy) || 1;
        if (d > reach) {
            this.burst(a.x + dx / 2, a.y + dy / 2, 3, body[0].body.velocity, 2);
            return false;
        }
        const sag = bend * (1 - d / reach);
        const mid = (t, k) => ({ x: a.x + dx * t - (dy / d) * sag * k, y: a.y + dy * t + (dx / d) * sag * k });
        g.lineStyle(1.5, RED).strokePoints([a, mid(0.35, 1), mid(0.7, -0.6), b]);
        return true;
    }
}
