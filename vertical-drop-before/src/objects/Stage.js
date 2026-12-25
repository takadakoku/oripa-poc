import { BANDS, SHAFT, SIGNS, SPIKE, START_X, START_Y, WIDTH } from '../config.js';
import { bakeClouds, bakeRods, CLOUDS, drawSpike, rodImage, stainSpike } from '../art.js';
import { HERO, TRAP, WALL } from './Ragdoll.js';

const KNOT = 100; // 壁の形を決める点の間隔
const PLATE = 6; // 1 枚の板の長さの上限（点の数）
const TOP = -900;
const BLOCK = 500; // 物理に出し入れするまとまりの高さ
const OUT = 1600; // 横長の画面のために、壁の外側へ描いておく幅
const CENTER = WIDTH / 2;

const PLATE_COLOR = 0x35302d;
const BLACK = 0x0a0a0a;
const PLAIN = 'Helvetica, Arial, sans-serif';

/** 縦長のステージ。形は最初にすべて決め、物理と描画はキャラクターの近くだけを動かす */
export default class Stage {
    /** ledge: 立つ位置から、板の右端まで */
    constructor(scene, ledge = 24) {
        this.scene = scene;
        this.chunks = [];
        this.rods = [];
        this.blocks = new Map(); // 番号 → 剛体。物理に入っているのは active の番号だけ
        this.active = new Set();
        this.plates = []; // 壁の板の絵
        this.warp = null; // 高さ y → 壁を外へずらす量。プレミアム演出の間だけ使う（絵だけを動かす）
        this.warped = scene.add.graphics().setDepth(12);
        bakeRods(scene);
        bakeClouds(scene);
        this.edges = this.buildEdges();
        this.addBackdrop();
        for (const side of [-1, 1]) this.addWall(side);
        this.addStart(ledge);
    }

    // --- 形 -------------------------------------------------------------------

    buildEdges() {
        const { top, narrow: knee, bottom, gap: [wide, narrow] } = SHAFT;
        const list = [];
        for (let y = 0; y <= bottom; y += KNOT) {
            const t = Math.max(0, Math.min(1, (y - top) / (knee - top)));
            const half = (wide + (narrow - wide) * t) / 2;
            list.push({ y, l: CENTER - half, r: CENTER + half });
        }
        return list;
    }

    edgeAt(side, y) {
        const t = Math.max(0, Math.min(this.edges.length - 1.001, y / KNOT));
        const [a, b] = [this.edges[Math.floor(t)], this.edges[Math.floor(t) + 1]];
        const k = side < 0 ? 'l' : 'r';
        return a[k] + (b[k] - a[k]) * (t % 1);
    }

    /** (x, y) に先端がいちばん近いトゲ。side を渡すと、その側の壁から選ぶ */
    nearestRod(x, y, side) {
        let best = null;
        let min = Infinity;
        for (const rod of this.rods) {
            if (side && Math.sign(rod.a.x - CENTER) !== side) continue;
            const d = Math.hypot(rod.tip.x - x, rod.tip.y - y);
            if (d < min) [best, min] = [rod, d];
        }
        return best;
    }

    /** 体を貫いて、手前に突き出たトゲの先 */
    pierce(rod, from) {
        const root = { x: (rod.a.x + rod.b.x) / 2, y: (rod.a.y + rod.b.y) / 2 };
        const at = (t) => ({ x: root.x + (rod.tip.x - root.x) * t, y: root.y + (rod.tip.y - root.y) * t });
        const { x, y } = at(from);
        const g = this.scene.add.graphics().setDepth(69);
        // 刺さった位置より先だけを、手前に描き直す
        const [dx, dy] = [rod.a.x - root.x, rod.a.y - root.y];
        const cut = { a: { x: x + dx, y: y + dy }, b: { x: x - dx, y: y - dy }, tip: rod.tip };
        drawSpike(g, cut.a, cut.b, cut.tip);
        stainSpike(g, cut);
        return { x, y };
    }

    /** 刺さったトゲに血を付ける */
    stain({ plugin: { rod } }) {
        if (!rod || rod.stained) return;
        rod.stained = true;
        const { displayWidth, displayHeight } = rod.view;
        rod.view.setTexture('rod_blood').setDisplaySize(displayWidth, displayHeight);
    }

    /** 点が壁の中か */
    blocked(x, y) {
        return y > 0 && (x < this.edgeAt(-1, y) || x > this.edgeAt(1, y));
    }

    centerAt(y) {
        return (this.edgeAt(-1, y) + this.edgeAt(1, y)) / 2;
    }

    // --- 壁 -------------------------------------------------------------------

    /** 黒い板を縦に継いでいく。空の見える場所では、板を描かず見えない壁だけにする */
    addWall(side) {
        const { edges } = this;
        const point = (i) => ({ x: side < 0 ? edges[i].l : edges[i].r, y: edges[i].y });
        const [first, knee] = [SHAFT.top / KNOT, SHAFT.narrow / KNOT];
        for (let i = 0; i < edges.length - 1;) {
            const limit = [first, knee].find((k) => k > i) ?? edges.length - 1;
            const j = Math.min(i + PLATE, limit);
            const [a, b] = [point(i), point(j)];
            const open = i < first;
            i = j;
            this.solid([a, b, { x: b.x + side * 140, y: b.y }, { x: a.x + side * 140, y: a.y }], WALL, 'wall');
            if (open) continue;
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
            const aim = { x: -side * uy, y: side * ux }; // 通り道のほう
            const at = (along, out) => ({ x: a.x + ux * along + aim.x * out, y: a.y + uy * along + aim.y * out });
            this.plates.push(this.layer(a.y, b.y, 12));
            this.plates.at(-1).fillStyle(PLATE_COLOR).fillPoints([at(-1, 1), at(len + 1, 1), at(len + 1, -SPIKE.plate), at(-1, -SPIKE.plate)], true);
            const n = Math.round(len / SPIKE.step);
            const step = len / n;
            for (let k = 0; k < n; k++) this.spike(at(k * step, 0), at((k + 1) * step, 0), SPIKE.length, aim);
        }
    }

    // --- 背景 -----------------------------------------------------------------

    addBackdrop() {
        const { add } = this.scene;
        const { top, bottom } = SHAFT;
        this.addSky(TOP, top, [[-60, 60, 1.1], [420, 330, 1.35], [90, 760, 1], [500, 1060, 1.15], [-420, 420, 1.4], [980, 720, 1.5]]);
        BANDS.forEach(([y, color], i) => {
            const end = BANDS[i + 1]?.[0] ?? bottom;
            if (Array.isArray(color)) {
                this.addMetal(y, end, color);
                return;
            }
            this.layer(y, end, 5).fillStyle(color).fillRect(-OUT, y, WIDTH + OUT * 2, end - y);
        });
        // 縦穴の入口にある、黒い地面
        const { l, r } = this.edges[top / KNOT];
        this.mouth = this.layer(top - 4, top + 14, 13);
        this.mouth.fillStyle(BLACK).fillRect(-OUT, top - 4, OUT + l, 18).fillRect(r, top - 4, OUT + WIDTH - r, 18);
        for (const [y, value] of SIGNS) add.text(this.centerAt(y), y, value, { fontFamily: PLAIN, fontSize: '25px', color: '#000000', resolution: 2 }).setOrigin(0.5).setDepth(8);
    }

    /** 金属のような濃淡。色を順に、なめらかにつないで繰り返す */
    addMetal(top, bottom, colors) {
        const size = 130;
        for (let y = top, i = 0; y < bottom; y += size, i++) {
            const [a, b] = [colors[i % colors.length], colors[(i + 1) % colors.length]];
            const h = Math.min(size, bottom - y);
            this.layer(y, y + h, 5).fillGradientStyle(a, a, b, b, 1).fillRect(-OUT, y, WIDTH + OUT * 2, h);
        }
    }

    addSky(top, bottom, clouds) {
        const g = this.layer(top, bottom, 1);
        g.fillGradientStyle(0x3f69ee, 0x3f69ee, 0x9db4f6, 0x9db4f6, 1).fillRect(-OUT, top, WIDTH + OUT * 2, bottom - top);
        clouds.forEach(([x, y, scale], i) => {
            const view = this.scene.add.image(x, y, CLOUDS[i % CLOUDS.length]).setScale(scale).setDepth(2);
            this.chunks.push({ g: view, top: y - 210 * scale, bottom: y + 210 * scale });
        });
    }

    /** a → b を根元に、aim の向きへ生えるトゲ。絵は細い棒だが、当たり判定は三角にして、手足が棒の間に挟まらないようにする */
    spike(a, b, len, aim) {
        const tip = { x: (a.x + b.x) / 2 + aim.x * len, y: (a.y + b.y) / 2 + aim.y * len };
        const body = this.solid([a, b, tip], TRAP, 'spike');
        const rod = { a, b, tip };
        rod.view = rodImage(this.scene, rod).setDepth(11);
        this.chunks.push({ g: rod.view, top: a.y, bottom: b.y });
        body.plugin.rod = rod;
        this.rods.push(rod);
        return body;
    }

    // --- スタート ----------------------------------------------------------------

    /** 画面左の、空中に浮いた黒い板 */
    addStart(ledge) {
        const [l, r] = [START_X - 120, START_X + ledge];
        this.plank = this.scene.matter.add.rectangle((l + r) / 2, START_Y + 8, r - l, 16, { ...this.options(WALL), friction: 0.9 });
        this.layer(START_Y, START_Y + 16, 15).fillStyle(BLACK).fillRect(l, START_Y, r - l, 16);
    }

    /** 跳んだ後に手足が板へ引っかからないよう、当たり判定だけ外す */
    leaveStart() {
        this.scene.matter.world.remove(this.plank);
    }

    // --- 共通 -----------------------------------------------------------------

    options(category) {
        return { isStatic: true, friction: 0.02, restitution: 0.2, collisionFilter: { category, mask: HERO } };
    }

    solid(points, category, label) {
        const { matter } = this.scene;
        const c = matter.verts.centre(matter.verts.clockwiseSort(points.map((p) => ({ ...p }))));
        const body = matter.bodies.fromVertices(c.x, c.y, [points.map((p) => ({ ...p }))], { ...this.options(category), label });
        const n = Math.floor(c.y / BLOCK);
        if (!this.blocks.has(n)) this.blocks.set(n, []);
        this.blocks.get(n).push(body);
        return body;
    }

    layer(top, bottom, depth) {
        const g = this.scene.add.graphics().setDepth(depth);
        this.chunks.push({ g, top, bottom });
        return g;
    }

    /** 高さ from〜to にある壁とトゲだけを物理に入れる */
    activate(from, to) {
        const { world } = this.scene.matter;
        const [a, b] = [Math.floor(from / BLOCK), Math.floor(to / BLOCK)];
        for (const n of this.active) if (n < a || n > b) {
            world.remove(this.blocks.get(n));
            this.active.delete(n);
        }
        for (let n = a; n <= b; n++) if (!this.active.has(n) && this.blocks.has(n)) {
            world.add(this.blocks.get(n));
            this.active.add(n);
        }
    }

    render(top, bottom) {
        for (const c of this.chunks) c.g.setVisible(c.bottom > top - 60 && c.top < bottom + 60);
        if (this.warp) this.renderWarped(top - 60, bottom + 60);
    }

    /** 壁をずらした形で描く。板は見えている範囲を描き直し、トゲは絵を横へ動かす */
    renderWarped(top, bottom) {
        const g = this.warped.clear();
        for (const p of [...this.plates, this.mouth]) p.setVisible(false);
        for (const rod of this.rods) {
            if (rod.b.y < top || rod.a.y > bottom) continue;
            const side = Math.sign(rod.a.x - CENTER);
            const y = (rod.a.y + rod.b.y) / 2;
            rod.view.x = (rod.a.x + rod.b.x) / 2 + side * this.warp(y);
        }
        const from = Math.max(SHAFT.top, top);
        if (bottom <= from) return;
        for (const side of [-1, 1]) {
            const inner = [];
            for (let y = from; y < bottom + 40; y += 40) inner.push({ x: this.edgeAt(side, y) + side * this.warp(y), y });
            g.fillStyle(PLATE_COLOR).fillPoints([...inner, ...inner.map(({ x, y }) => ({ x: x + side * SPIKE.plate, y })).reverse()], true);
            if (top > SHAFT.top + 20) continue;
            const x = this.edgeAt(side, SHAFT.top) + side * this.warp(SHAFT.top);
            g.fillStyle(BLACK).fillRect(side < 0 ? -OUT : x, SHAFT.top - 4, side < 0 ? x + OUT : OUT + WIDTH - x, 18);
        }
    }

    /** 通常の形に戻す */
    unwarp() {
        this.warp = null;
        this.warped.clear();
        for (const rod of this.rods) rod.view.x = (rod.a.x + rod.b.x) / 2;
    }
}
