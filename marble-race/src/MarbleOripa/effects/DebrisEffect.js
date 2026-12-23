import { paint, place, tintOf } from '../assets/textures.js';

const MAX = 320;
const SCALE = 6;
const TINTS = { normal: [0xffd08a, 0xff8a2b, 0xe0561a, 0xfff0cf], tough: [0xe8eefc, 0x8fa0c4, 0x5d6f98] };
// 破片の形（中心からの点）
const SHAPES = [
    [[-2.6, -1.4], [1, -2.2], [2.8, 0.6], [-0.8, 2]],
    [[-1.8, -1.8], [2.4, -0.6], [0, 2.4]],
    [[-3, -0.6], [-0.4, -1.8], [2.6, -1], [1.6, 1.4], [-1.6, 1.6]],
];

/** 壊れた壁や玉の破片。見た目だけのもので、物理演算には加えない */
export default class DebrisEffect {
    constructor(scene, depth) {
        this.scene = scene;
        this.depth = depth;
        this.active = [];
        this.free = [];
        this.keys = SHAPES.map((points, i) => paint(scene, `mg-shard-${i}`, 8, 8, (ctx) => {
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            points.forEach(([x, y]) => ctx.lineTo(x, y));
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.28)'; // 下半分を暗くして厚みを出す
            ctx.fillRect(-4, 0.4, 8, 4);
        }, SCALE));
    }

    /** ブロックの面全体から、衝突した点の反対側へ飛び散らせる */
    shatter({ x, y, angle, width, depth, maxHp }, hitX, hitY, broken) {
        const n = broken ? Math.round(8 + width * 0.35) : 4;
        const push = Math.atan2(y - hitY, x - hitX);
        for (let i = 0; i < n; i++) {
            const u = (Math.random() - 0.5) * width;
            const v = (Math.random() - 0.5) * depth;
            const px = x + Math.cos(angle) * u - Math.sin(angle) * v;
            const py = y + Math.sin(angle) * u + Math.cos(angle) * v;
            const dir = push + (Math.random() - 0.5) * 3.4;
            this.add(px, py, dir, 45 + Math.random() * 190, 0.7 + Math.random() * 0.9, 480 + Math.random() * 520, TINTS[maxHp > 1 ? 'tough' : 'normal']);
        }
    }

    /** 砕けたビー玉 */
    glass(x, y, color) {
        const tints = [tintOf(color), tintOf(color), 0xffffff];
        for (let i = 0; i < 7; i++) this.add(x, y, Math.random() * Math.PI * 2, 40 + Math.random() * 130, 0.4 + Math.random() * 0.5, 320 + Math.random() * 300, tints);
    }

    add(x, y, dir, speed, size, life, tints) {
        if (this.active.length >= MAX) return;
        const image = (this.free.pop() ?? place(this.scene, 0, 0, this.keys[0], SCALE)).setDepth(this.depth).setVisible(true);
        image.setTexture(this.keys[Math.floor(Math.random() * this.keys.length)]).setPosition(x, y).setTint(tints[Math.floor(Math.random() * tints.length)]);
        this.active.push({ image, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, spin: (Math.random() - 0.5) * 22, size, life, age: 0 });
    }

    update(ms) {
        const s = ms / 1000;
        this.active = this.active.filter((p) => {
            p.age += ms;
            if (p.age >= p.life) {
                this.free.push(p.image.setVisible(false));
                return false;
            }
            const drag = Math.exp(-s * 2.6);
            p.vx *= drag;
            p.vy = p.vy * drag + 90 * s; // 少しだけ落ちる
            const k = p.age / p.life;
            p.image.x += p.vx * s;
            p.image.y += p.vy * s;
            p.image.rotation += p.spin * s;
            // 手前へ飛んでくるように一度大きくなってから消える
            p.image.setScale((p.size * (1 + Math.sin(k * Math.PI) * 0.7)) / SCALE).setAlpha(Math.min(1, (1 - k) * 2.5));
            return true;
        });
    }
}
