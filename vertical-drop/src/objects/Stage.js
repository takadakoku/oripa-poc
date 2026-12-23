import { BANDS, FLOOR_Y, GOAL_GAP, SHAFT, SIGNS, SPIKE, START_X, START_Y, WIDTH } from '../config.js';
import { bakeClouds, bakeRods, CLOUDS, drawSpike, INK, rodImage, stainSpike } from '../art.js';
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
    constructor(scene) {
        this.scene = scene;
        this.chunks = [];
        this.rods = [];
        this.blocks = new Map(); // 番号 → 剛体。物理に入っているのは active の番号だけ
        this.active = new Set();
        bakeRods(scene);
        bakeClouds(scene);
        this.edges = this.buildEdges();
        this.addBackdrop();
        for (const side of [-1, 1]) this.addWall(side);
        this.addGoal();
        this.addStart();
    }

    // --- 形 -------------------------------------------------------------------

    buildEdges() {
        const { top, bottom, gap: [wide, narrow] } = SHAFT;
        const list = [];
        for (let y = 0; y <= FLOOR_Y; y += KNOT) {
            const t = Math.max(0, Math.min(1, (y - top) / (bottom - top)));
            const half = (y > bottom ? GOAL_GAP : wide + (narrow - wide) * t) / 2;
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

    /** 点が壁か床の中か */
    blocked(x, y) {
        return y > FLOOR_Y || (y > 0 && (x < this.edgeAt(-1, y) || x > this.edgeAt(1, y)));
    }

    centerAt(y) {
        return (this.edgeAt(-1, y) + this.edgeAt(1, y)) / 2;
    }

    // --- 壁 -------------------------------------------------------------------

    /** 黒い板を縦に継いでいく。空の見える場所では、板を描かず見えない壁だけにする */
    addWall(side) {
        const { edges } = this;
        const point = (i) => ({ x: side < 0 ? edges[i].l : edges[i].r, y: edges[i].y });
        const [first, last] = [SHAFT.top / KNOT, SHAFT.bottom / KNOT];
        for (let i = 0; i < edges.length - 1;) {
            const limit = [first, last, last + 1].find((k) => k > i) ?? edges.length - 1;
            const j = Math.min(i + PLATE, limit);
            const [a, b] = [point(i), point(j)];
            const open = i < first || i >= last;
            i = j;
            this.solid([a, b, { x: b.x + side * 140, y: b.y }, { x: a.x + side * 140, y: a.y }], WALL, 'wall');
            if (open) continue;
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
            const aim = { x: -side * uy, y: side * ux }; // 通り道のほう
            const at = (along, out) => ({ x: a.x + ux * along + aim.x * out, y: a.y + uy * along + aim.y * out });
            this.layer(a.y, b.y, 12).fillStyle(PLATE_COLOR).fillPoints([at(-1, 1), at(len + 1, 1), at(len + 1, -SPIKE.plate), at(-1, -SPIKE.plate)], true);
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
        this.addSky(bottom, FLOOR_Y, [[110, bottom + 190, 1], [480, bottom + 330, 1.2], [-420, bottom + 260, 1.4], [990, bottom + 200, 1.4]]);
        BANDS.forEach(([y, color], i) => {
            const end = BANDS[i + 1]?.[0] ?? bottom;
            this.layer(y, end, 5).fillStyle(color).fillRect(-OUT, y, WIDTH + OUT * 2, end - y);
        });
        // 縦穴の入口と出口にある、黒い地面
        for (const [i, y] of [[top / KNOT, top - 4], [bottom / KNOT, bottom - 14]]) {
            const g = this.layer(y, y + 18, 13).fillStyle(BLACK);
            const { l, r } = this.edges[i];
            g.fillRect(-OUT, y, OUT + l, 18).fillRect(r, y, OUT + WIDTH - r, 18);
        }
        for (const [y, value] of SIGNS) add.text(this.centerAt(y), y, value, { fontFamily: PLAIN, fontSize: '25px', color: '#000000', resolution: 2 }).setOrigin(0.5).setDepth(8);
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

    // --- 上と下 ----------------------------------------------------------------

    addGoal() {
        const { matter, add } = this.scene;
        matter.add.rectangle(CENTER, FLOOR_Y + 100, WIDTH + 400, 200, { ...this.options(WALL), friction: 0.7, label: 'floor' });
        // なだらかな緑の丘と、平らな芝生
        const hills = this.layer(FLOOR_Y - 330, FLOOR_Y, 3);
        for (const [x, w, h, color] of [[-700, 900, 330, 0x5fa83a], [60, 620, 250, 0x6cb844], [560, 760, 330, 0x5fa83a], [1300, 900, 280, 0x6cb844]]) hills.fillStyle(color).fillEllipse(x, FLOOR_Y, w, h * 2, 48);
        const g = this.layer(FLOOR_Y - 330, FLOOR_Y + 900, 14);
        g.fillStyle(0x3f8f22).fillRect(-OUT, FLOOR_Y, WIDTH + OUT * 2, 900);
        g.fillStyle(0x58b52f).fillRect(-OUT, FLOOR_Y, WIDTH + OUT * 2, 14);
        // 市松模様の横断幕
        const [l, r, y] = [this.edgeAt(-1, FLOOR_Y - 250), this.edgeAt(1, FLOOR_Y - 250), FLOOR_Y - 270];
        for (const x of [l - 8, r]) g.fillStyle(PLATE_COLOR).fillRect(x, y - 14, 8, FLOOR_Y - y + 14);
        const n = 18;
        const size = (r - l) / n;
        for (let row = 0; row < 3; row++) for (let i = 0; i < n; i++) {
            const sag = (k) => Math.sin((k / n) * Math.PI) * 22;
            g.fillStyle((i + row) % 2 ? 0xf6f1e4 : INK).fillPoints([[i, row], [i + 1, row], [i + 1, row + 1], [i, row + 1]].map(([a, b]) => ({ x: l + a * size, y: y + b * size + sag(a) })), true);
        }
        add.text(CENTER, y + 128, 'GOAL', { fontFamily: '"Comic Sans MS", "Chalkboard SE", "Arial Black", sans-serif', fontSize: '64px', fontStyle: 'bold', color: '#c93a2e', stroke: '#26211d', strokeThickness: 7, padding: { x: 8, y: 8 }, resolution: 2 }).setOrigin(0.5).setAngle(-3).setDepth(14);
    }

    /** 画面左の、空中に浮いた黒い板 */
    addStart() {
        const [l, r] = [START_X - 120, START_X + 24];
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
    }
}
