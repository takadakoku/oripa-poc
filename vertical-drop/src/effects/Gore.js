import { FLOOR_Y, GORE } from '../config.js';

const RED = 0xd90f12;
const DARK = 0x9b0a0f;
const GUT = [0xe58a92, 0xb9525f];
const rand = (a, b) => a + Math.random() * (b - a);

/** 飛沫・切り口・はみ出した腸・飛び散る肉片・土煙。見た目だけで、落ち方には影響しない */
export default class Gore {
    constructor(scene, stage) {
        this.stage = stage;
        this.back = scene.add.graphics().setDepth(48);
        this.front = scene.add.graphics().setDepth(70);
        this.drops = [];
        this.bits = [];
        this.stumps = [];
        this.guts = [];
        this.dust = [];
    }

    // --- 発生 -----------------------------------------------------------------

    /** v は元になる体の速度(px/step)。飛沫も同じ向きに流れる */
    splash(x, y, count, v, spread = 5) {
        for (let i = 0; i < count; i++) {
            const a = rand(0, Math.PI * 2);
            const s = spread * Math.sqrt(Math.random());
            const k = rand(0.4, 1.05);
            if (this.drops.length >= GORE.max) this.drops.shift();
            this.drops.push({ x, y, vx: v.x * k + Math.cos(a) * s, vy: v.y * k + Math.sin(a) * s - spread * 0.4, r: rand(1.2, 3.2), life: rand(500, 1200), dark: Math.random() < 0.25 });
        }
    }

    /** 関節が外れた。a は体に残った側、b は離れた側の { part, x, y }（剛体の中心から見た位置） */
    tear(a, b, kind) {
        const at = spot(a);
        const v = a.part.body.velocity;
        this.splash(at.x, at.y, kind === 'limb' ? 45 : 85, v, kind === 'limb' ? 6 : 8);
        for (const [s, flow] of [[a, 2400], [b, 1300]]) this.stumps.push({ ...s, kind, angle: Math.atan2(s.y, s.x), flow, length: flow, wait: 0 });
        if (!GORE.organs) return;
        if (kind === 'waist') {
            this.addGut(a, b, 15, 90);
            this.addGut({ ...a, x: a.x + 4 }, null, 9);
            this.scatter(at, v, ['heart', 'liver', 'rib', 'rib', 'meat', 'meat', 'meat']);
        } else {
            this.scatter(at, v, kind === 'head' ? ['bone', 'bone', 'meat', 'meat', 'eye'] : ['meat', 'meat', 'bone']);
        }
    }

    scatter(at, v, kinds) {
        for (const kind of kinds) this.bits.push({ kind, x: at.x, y: at.y, vx: v.x + rand(-6, 6), vy: v.y * 0.8 - rand(1, 7), angle: rand(0, 6), spin: rand(-0.3, 0.3), size: rand(0.85, 1.2) });
    }

    /** 腸。節をつないだひもで、両端が reach より離れると b の側が切れて垂れ下がる */
    addGut(a, b, count, reach) {
        const p = spot(a);
        this.guts.push({ a, b, reach, nodes: Array.from({ length: count }, () => ({ x: p.x + rand(-3, 3), y: p.y + rand(-3, 3), px: p.x, py: p.y })) });
    }

    puff(x, y, count = 10) {
        for (let i = 0; i < count; i++) this.dust.push({ x: x + rand(-40, 40), y: y - 4, vx: rand(-3, 3), vy: rand(-2.2, -0.3), r: rand(7, 17), life: 600 });
    }

    // --- 更新 -----------------------------------------------------------------

    /** 物理 1 step ごとに呼ぶ */
    step(ms) {
        const { stage } = this;
        this.drops = this.drops.filter((d) => {
            if ((d.life -= ms) < 0) return false;
            if (d.stuck) return true;
            d.vy += 0.3;
            d.x += d.vx;
            d.y += d.vy;
            if (stage.blocked(d.x, d.y)) {
                d.stuck = true;
                d.life = rand(1500, 3500);
                d.r *= 1.3;
            }
            return true;
        });
        for (const s of this.stumps) {
            if (s.flow <= 0 || s.part.gone) continue;
            s.flow -= ms;
            if ((s.wait -= ms) > 0) continue;
            s.wait = 30 + 90 * (1 - s.flow / s.length);
            const p = spot(s);
            const v = s.part.body.velocity;
            const a = s.angle + s.part.body.angle;
            this.splash(p.x, p.y, 1, { x: v.x + Math.cos(a) * 3, y: v.y + Math.sin(a) * 3 }, 1.2);
        }
        this.bits = this.bits.filter((b) => {
            b.vy = Math.min(13, b.vy + 0.28);
            b.x += b.vx;
            b.y += b.vy;
            // 壁にめり込まないよう、縁で跳ね返す
            const [l, r] = [stage.edgeAt(-1, b.y) + 8, stage.edgeAt(1, b.y) - 8];
            if (b.x < l || b.x > r) {
                b.x = Math.max(l, Math.min(r, b.x));
                b.vx *= -0.5;
            }
            b.angle += b.spin;
            if (b.y > FLOOR_Y - 5) {
                b.y = FLOOR_Y - 5;
                b.vy *= -0.35;
                b.vx *= 0.7;
                b.spin *= 0.5;
            }
            return true;
        });
        if (this.bits.length > 60) this.bits.splice(0, this.bits.length - 60);
        for (const g of this.guts) this.stepGut(g);
        this.dust = this.dust.filter((d) => {
            d.x += d.vx;
            d.y += d.vy;
            d.vx *= 0.94;
            return (d.life -= ms) > 0;
        });
    }

    stepGut(g) {
        const { nodes } = g;
        for (const n of nodes) {
            const [vx, vy] = [(n.x - n.px) * 0.97, (n.y - n.py) * 0.97];
            Object.assign(n, { px: n.x, py: n.y, x: n.x + vx, y: Math.min(FLOOR_Y - 4, n.y + vy + 0.3) });
        }
        const start = spot(g.a);
        const end = g.b && spot(g.b);
        if (end && Math.hypot(end.x - start.x, end.y - start.y) > g.reach) {
            const { x, y } = nodes[nodes.length - 1];
            this.splash(x, y, 14, g.b.part.body.velocity, 3);
            g.b = null;
        }
        for (let k = 0; k < 5; k++) {
            Object.assign(nodes[0], start);
            if (g.b) Object.assign(nodes[nodes.length - 1], end);
            for (let i = 1; i < nodes.length; i++) {
                const [p, q] = [nodes[i - 1], nodes[i]];
                const [dx, dy] = [q.x - p.x, q.y - p.y];
                const d = Math.hypot(dx, dy) || 1;
                const fix = ((d - 6) / d) * 0.5;
                p.x += dx * fix; p.y += dy * fix;
                q.x -= dx * fix; q.y -= dy * fix;
            }
        }
    }

    // --- 描画 -----------------------------------------------------------------

    render() {
        const back = this.back.clear();
        const g = this.front.clear();
        for (const { nodes } of this.guts) {
            // 太い線と節で、でこぼこした腸に見せる
            for (const [color, r, off] of [[GUT[1], 4.6, 0], [GUT[0], 3.5, -0.8]]) {
                back.fillStyle(color);
                back.lineStyle(r * 1.7, color).strokePoints(nodes.map((n) => ({ x: n.x, y: n.y + off })));
                nodes.forEach((n, i) => back.fillCircle(n.x, n.y + off, r * (i % 2 ? 1.12 : 0.92)));
            }
        }
        for (const s of this.stumps) if (!s.part.gone) this.drawStump(s.kind === 'waist' ? back : g, s);
        for (const b of this.bits) drawBit(g, b);
        for (const d of this.drops) {
            g.fillStyle(d.dark || d.stuck ? DARK : RED);
            g.fillRect(d.x - d.r, d.y - d.r * 0.6, d.r * 2, d.r * 1.2).fillRect(d.x - d.r * 0.6, d.y - d.r, d.r * 1.2, d.r * 2);
        }
        for (const d of this.dust) g.fillStyle(0xe2d8c4, d.life / 700).fillCircle(d.x, d.y, d.r * (1.4 - d.life / 1500));
    }

    /** 切り口。ぎざぎざの肉と、突き出た骨 */
    drawStump(g, s) {
        const { view } = s.part;
        const c = Math.cos(view.rotation);
        const n = Math.sin(view.rotation);
        const at = place(view.x + s.x * c - s.y * n, view.y + s.x * n + s.y * c, view.rotation + s.angle);
        const k = { limb: 1, head: 1.15, waist: 1.75 }[s.kind];
        const draw = (color, ...p) => g.fillStyle(color).fillPoints(at(p), true);
        draw(RED, [-4, -5 * k], [1, -5.4 * k], [4, -3.6 * k], [2, -1.6 * k], [6, -0.6 * k], [2.4, 1 * k], [5, 3.4 * k], [1, 5.4 * k], [-4, 5 * k]);
        draw(DARK, [-2, -3.6 * k], [1.6, -2.6 * k], [2, 1.6 * k], [0, 3.6 * k], [-2, 3.4 * k]);
        if (!GORE.organs) return;
        draw(0xf1e8d2, [-2, -1.9], [7, -1.8], [9.4, -3], [10.6, -0.6], [9.6, 0.4], [10.4, 2.2], [8, 2.9], [6.6, 1.7], [-2, 1.9]);
        draw(0xcdbf9f, [-2, 0.5], [7, 0.5], [9.8, 1.4], [8, 2.9], [6.6, 1.7], [-2, 1.9]);
    }
}

/** 剛体に付いた点の、今の位置 */
function spot({ part: { body }, x, y }) {
    const c = Math.cos(body.angle);
    const s = Math.sin(body.angle);
    return { x: body.position.x + x * c - y * s, y: body.position.y + x * s + y * c };
}

const place = (x, y, a, k = 1) => (points) => points.map(([px, py]) => ({ x: x + (px * Math.cos(a) - py * Math.sin(a)) * k, y: y + (px * Math.sin(a) + py * Math.cos(a)) * k }));

/** 飛び散るもの。[色, 点の並び] を順に塗る */
const BITS = {
    meat: [[0xb3161d, [-6, -2], [-1, -5], [5, -3], [6, 2], [0, 5], [-5, 3]], [0xdf5a5f, [-3, -2], [1, -3], [3, 0], [-1, 2]]],
    bone: [[0xf1e8d2, [-9, -3.4], [-6, -1.6], [6, -1.6], [9, -3.4], [10, 0], [9, 3.4], [6, 1.6], [-6, 1.6], [-9, 3.4], [-10, 0]], [0xcdbf9f, [-9, 0.6], [9, 0.6], [9, 3.4], [6, 1.6], [-6, 1.6], [-9, 3.4]]],
    rib: [[0xf1e8d2, [-10, 5], [-7, -2], [0, -6], [7, -3], [10, 4], [7, 3], [4, -1], [0, -2.6], [-4, 0], [-7, 6]]],
    heart: [[0xa8121c, [0, 9], [-8, 0], [-7, -6], [-2, -7], [1, -4], [5, -7], [9, -3], [7, 3]], [0xdb3f49, [-5, -4], [-2, -5], [0, -1], [-4, 1]], [0x5e79b8, [1, -4], [0, -10], [3, -10], [4, -5]]],
    liver: [[0x7c1f2a, [-11, 2], [-8, -5], [2, -7], [11, -3], [8, 2], [-1, 6]], [0xa53945, [-7, -2], [1, -5], [6, -3], [-2, 0]]],
    eye: [[0xffffff, [-4, -2], [-2, -4], [2, -4], [4, -2], [4, 2], [2, 4], [-2, 4], [-4, 2]], [0x231a18, [1, -1.6], [3.4, -1.6], [3.4, 1.6], [1, 1.6]], [0xd90f12, [-4, -1], [-9, 1], [-4, 1]]],
};

function drawBit(g, { kind, x, y, angle, size }) {
    const at = place(x, y, angle, size);
    for (const [color, ...points] of BITS[kind]) g.fillStyle(color).fillPoints(at(points), true);
}
