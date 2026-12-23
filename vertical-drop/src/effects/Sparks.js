const rand = (a, b) => a + Math.random() * (b - a);
const COLORS = { metal: [0xffffff, 0xffe27a, 0xff9d2e], cloth: [0xe2452f, 0xf3f0e6], wood: [0xc9b55a, 0x8a7a34], star: [0xffffff, 0xffe14a] };

/** 火花・布きれ・木くず。血の代わりに、装備へ当たったときに出す。見た目だけ */
export default class Sparks {
    constructor(scene) {
        this.g = scene.add.graphics().setDepth(71);
        this.list = [];
    }

    burst(x, y, count, kind = 'metal', speed = 8, vy = 0) {
        const colors = COLORS[kind];
        for (let i = 0; i < count && this.list.length < 160; i++) {
            const a = rand(0, Math.PI * 2);
            const s = speed * rand(0.3, 1);
            const life = rand(180, 480) * (kind === 'metal' ? 1 : 1.8);
            this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + vy, r: rand(1.5, 3.2) * (kind === 'star' ? 2.6 : 1), life, max: life, kind, color: colors[i % colors.length], angle: a });
        }
    }

    step(ms) {
        this.list = this.list.filter((p) => {
            p.vy += 0.25;
            p.x += p.vx;
            p.y += p.vy;
            p.angle += 0.2;
            return (p.life -= ms) > 0;
        });
    }

    render() {
        const g = this.g.clear();
        for (const p of this.list) {
            if (p.kind === 'metal') g.lineStyle(p.r, p.color, Math.min(1, (p.life / p.max) * 2)).lineBetween(p.x, p.y, p.x - p.vx * 1.8, p.y - p.vy * 1.8);
            else {
                const at = (d, a) => ({ x: p.x + Math.cos(p.angle + a) * d, y: p.y + Math.sin(p.angle + a) * d });
                const n = p.kind === 'star' ? 10 : 4;
                g.fillStyle(p.color).fillPoints(Array.from({ length: n }, (_, i) => at(p.r * (i % 2 ? (n > 4 ? 0.45 : 0.6) : 1.3), (i / n) * Math.PI * 2)), true);
            }
        }
    }
}
