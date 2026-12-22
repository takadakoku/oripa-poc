import Phaser from 'phaser';
import { SPIKES, STAGE, STAGE_PATTERNS, TRAP } from '../config/gameConfig.js';
import { SPIKE_VARIANTS } from '../graphics/stageArt.js';
import { CATEGORY } from './BodyPart.js';
import Spike from './Spike.js';

const CENTER = STAGE.width / 2;
const INK = 0x1c1a18;
const DIRT = 0x8c5f3a; // 壁の画像の地の色
/** 深くなるほど暗くなる背景。わざと段差をつけて切り替える */
const BANDS = [0xbfe3ec, 0xd9e0b4, 0xe8cf9a, 0xd9a987, 0xa78f9e];
const FLOOR_DEPTH = 700;
const TOP = -900;
const KNOT = 60; // 壁の形を決める点の間隔
const CHUNK = 4; // まとめて実体化する点の数
const EMBED = 5; // トゲの根元を壁に埋める深さ

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * 縦長の落下ステージ。通り道そのものが左右にくねり、出っ張った壁とトゲが落下の進路に入ってくる。
 * 壁の形は KNOT ごとの点で持ち、キャラクターの周りだけを実体化して、剛体と描画の数を抑える。
 */
export default class Stage {
    constructor(scene, { pattern, spikeScale, trapDepth, rng, breakable }) {
        this.scene = scene;
        this.rng = rng;
        this.breakable = breakable;
        this.pattern = STAGE_PATTERNS[pattern];
        this.spikeScale = spikeScale;
        this.floorY = STAGE.startY + STAGE.length;
        this.trapY = trapDepth === null ? null : STAGE.startY + STAGE.length * trapDepth;
        this.hookSpike = null;
        this.brokenCount = 0;
        this.chunks = new Map(); // 番号 → 実体化したもの
        this.nextSpikeY = { [-1]: STAGE.startY + STAGE.spikeFrom, 1: STAGE.startY + STAGE.spikeFrom + 15 };
        this.nextChunk = 0;
        this.edges = this.buildEdges();
        this.createBodies();
        this.createViews();
    }

    range([min, max]) {
        return lerp(min, max, this.rng());
    }

    // --- 壁の形 ----------------------------------------------------------------

    /** 曲がり角をなめらかにつないだ波。next() が次の角の値を返す */
    wave(count, spacing, next) {
        const values = [];
        let y0 = 0;
        let y1 = this.range(spacing);
        let v0 = next();
        let v1 = next();
        for (let i = 0; i < count; i++) {
            const y = i * KNOT;
            while (y > y1) {
                [y0, v0, v1] = [y1, v1, next()];
                y1 += this.range(spacing);
            }
            values.push(lerp(v0, v1, (1 - Math.cos(((y - y0) / (y1 - y0)) * Math.PI)) / 2));
        }
        return values;
    }

    /** 左右の壁の内側の x。両方が同じ向きにずれて通り道がくねり、さらに左右別々の凹凸が付く */
    buildEdges() {
        const { wave, amp, gap, rough } = this.pattern;
        const count = Math.ceil(STAGE.length / KNOT) + 1;
        let sign = this.rng() < 0.5 ? -1 : 1;
        const shift = this.wave(count, wave, () => (sign = -sign) * amp * lerp(0.85, 1, this.rng()));
        const bump = [0, 1].map(() => this.wave(count, [wave[0] * 0.4, wave[1] * 0.5], () => rough * this.rng()));
        const [open, far] = [STAGE.openWall, STAGE.width - STAGE.openWall];
        return shift.map((c, i) => {
            const y = STAGE.startY + i * KNOT;
            // 開始地点・床・引っかかる場所の手前では、広くまっすぐな形に近づける
            let k = Math.min(1, (y - STAGE.startY - 120) / 240, (this.floorY - STAGE.floorClear - y) / 240);
            if (this.trapY !== null) k = Math.min(k, (this.trapY - TRAP.calm - y) / 240);
            k = Math.max(0, k);
            const left = Math.max(STAGE.wall, CENTER + c - gap / 2 - bump[0][i]);
            const right = Math.min(STAGE.width - STAGE.wall, CENTER + c + gap / 2 + bump[1][i]);
            return { y, left: lerp(open, left, k), right: lerp(far, right, k) };
        });
    }

    edgeAt(side, y) {
        const t = Phaser.Math.Clamp((y - STAGE.startY) / KNOT, 0, this.edges.length - 1.001);
        const i = Math.floor(t);
        const key = side < 0 ? 'left' : 'right';
        return lerp(this.edges[i][key], this.edges[i + 1][key], t - i);
    }

    /** その高さでの通り道の中央 */
    centerAt(y) {
        return (this.edgeAt(-1, y) + this.edgeAt(1, y)) / 2;
    }

    /**
     * 非 UR 用。x に落ちてくるキャラクターの真下に、トゲの付いた出っ張りを作る。
     * 近いほうの壁から伸ばし、下側はすぐに引っ込めて、体がぶら下がる場所を空ける。
     */
    placeTrap(x) {
        const side = x < CENTER ? -1 : 1;
        const key = side < 0 ? 'left' : 'right';
        const { len } = SPIKES.big;
        const wallX = x + side * (len * TRAP.scale - 26); // 先端が体の中心を少し越える
        for (const e of this.edges) {
            const t = 1 - Math.abs(e.y - this.trapY) / TRAP.rise;
            if (t > 0) e[key] = lerp(e[key], wallX, t);
        }
        this.trap = { side, y: this.trapY };
    }

    // --- 実体化 ----------------------------------------------------------------

    /** キャラクターの周りの壁とトゲだけを実体化する */
    update(y) {
        const size = KNOT * CHUNK;
        const to = Math.floor((y + STAGE.window[1] - STAGE.startY) / size);
        const last = Math.ceil((this.edges.length - 1) / CHUNK) - 1;
        // トゲの並びは上から順に決まるため、番号も必ず順番に作る
        for (; this.nextChunk <= Math.min(to, last); this.nextChunk++) this.chunks.set(this.nextChunk, this.createChunk(this.nextChunk));
        for (const [i, chunk] of this.chunks) {
            if (STAGE.startY + (i + 1) * size >= y - STAGE.window[0]) continue;
            this.destroyChunk(chunk);
            this.chunks.delete(i);
        }
    }

    createChunk(index) {
        const points = this.edges.slice(index * CHUNK, (index + 1) * CHUNK + 1);
        const chunk = { bodies: [], views: [], spikes: new Set() };
        for (const side of [-1, 1]) {
            const edge = points.map((p) => ({ x: side < 0 ? p.left : p.right, y: p.y }));
            this.createWall(chunk, side, edge);
            this.createSpikes(chunk, side, edge[edge.length - 1].y);
        }
        return chunk;
    }

    createWall(chunk, side, edge) {
        const { matter, add } = this.scene;
        for (let i = 0; i < edge.length - 1; i += 2) {
            const a = edge[i];
            const b = edge[Math.min(i + 2, edge.length - 1)];
            const verts = [a, b, { x: b.x + side * 90, y: b.y }, { x: a.x + side * 90, y: a.y }];
            const c = matter.verts.centre(verts);
            const body = matter.add.fromVertices(c.x, c.y, [verts], {
                isStatic: true, friction: 0.05, collisionFilter: { category: CATEGORY.wall, mask: CATEGORY.body },
            });
            body.plugin.wall = side;
            chunk.bodies.push(body);
        }
        const outer = side < 0 ? -2 : STAGE.width + 2;
        const g = add.graphics().setDepth(20);
        g.fillStyle(DIRT).fillPoints([{ x: outer, y: edge[0].y }, ...edge, { x: outer, y: edge[edge.length - 1].y + 1 }], true);
        g.lineStyle(5, INK).strokePoints(edge);
        chunk.views.push(g);
        for (const { x, y } of edge.slice(0, -1)) {
            const thick = side < 0 ? x : STAGE.width - x;
            if (thick < 56 || Math.random() < 0.35) continue;
            const s = 0.55 + Math.random() * 0.35;
            chunk.views.push(add.image(x + side * (24 + Math.random() * (thick - 46)), y + 20, 'backgrounds/stone').setDisplaySize(60 * s, 48 * s).setDepth(20));
        }
    }

    createSpikes(chunk, side, bottom) {
        const { spacing, tilt, length } = this.pattern;
        const end = Math.min(bottom, this.floorY - STAGE.floorClear);
        const { trap } = this;
        while (this.nextSpikeY[side] < end) {
            const y = this.nextSpikeY[side];
            const type = this.pickType();
            const scale = this.spikeScale * (1 + (this.rng() * 2 - 1) * length);
            const angle = this.slope(side, y) * 0.6 + (this.rng() * 2 - 1) * tilt;
            const variant = Math.floor(this.rng() * SPIKE_VARIANTS);
            this.nextSpikeY[side] += SPIKES[type].base * this.spikeScale * this.range(spacing);
            // 出っ張りには専用のトゲだけを付ける
            if (trap?.side === side && Math.abs(y - trap.y) < TRAP.rise * 0.6) continue;
            this.addSpike(chunk, { type, scale, angle, variant, side, x: this.edgeAt(side, y) + side * EMBED, y });
        }
        if (trap?.side === side && !this.hookSpike && trap.y < bottom) {
            // 少し上を向けて、落ちてきた体を受け止める
            this.hookSpike = this.addSpike(chunk, { type: 'big', scale: TRAP.scale, angle: side * 0.22, variant: 0, side, x: this.edgeAt(side, trap.y) + side * EMBED, y: trap.y });
            for (const dy of [-56, 50]) {
                this.addSpike(chunk, { type: 'small', scale: 1, angle: side * (dy < 0 ? 0.6 : -0.5), variant: 1, side, x: this.edgeAt(side, trap.y + dy) + side * EMBED, y: trap.y + dy });
            }
        }
    }

    addSpike(chunk, plan) {
        const spike = new Spike(this.scene, plan, this.breakable);
        spike.chunk = chunk;
        chunk.spikes.add(spike);
        return spike;
    }

    pickType() {
        const types = Object.entries(SPIKES);
        let r = this.rng() * types.reduce((sum, [, t]) => sum + t.weight, 0);
        return types.find(([, t]) => (r -= t.weight) < 0)?.[0] ?? types[0][0];
    }

    /** 壁の傾き。トゲが壁から垂直に近い向きに生えるようにする */
    slope(side, y) {
        return Math.atan2(this.edgeAt(side, y - 20) - this.edgeAt(side, y + 20), 40);
    }

    destroyChunk({ bodies, views, spikes }) {
        this.scene.matter.world.remove(bodies);
        views.forEach((v) => v.destroy());
        spikes.forEach((s) => s.destroy());
    }

    *spikes() {
        for (const chunk of this.chunks.values()) yield* chunk.spikes;
    }

    nearestSpike(x, y) {
        let best = null;
        let min = Infinity;
        for (const s of this.spikes()) {
            const d = Math.hypot(s.tip.x - x, s.tip.y - y);
            if (d < min) [best, min] = [s, d];
        }
        return best;
    }

    breakSpike(spike) {
        if (!spike.chunk.spikes.delete(spike)) return false;
        this.brokenCount++;
        spike.destroy();
        return true;
    }

    // --- 固定の部分 --------------------------------------------------------------

    createBodies() {
        const { matter } = this.scene;
        const opts = { isStatic: true, friction: 0.05, collisionFilter: { category: CATEGORY.wall, mask: CATEGORY.body } };
        // くねる壁の外側にある、最後の壁
        for (const x of [-110, STAGE.width + 110]) matter.add.rectangle(x, this.floorY / 2, 200, this.floorY + 3000, opts);
        const floor = matter.add.rectangle(CENTER, this.floorY + 100, STAGE.width * 2, 200, { ...opts, friction: 0.6 });
        floor.plugin.floor = true;
        this.plankBody = matter.add.rectangle(CENTER, STAGE.startY + 10, STAGE.width, 20, { ...opts, friction: 0.9 });
    }

    createViews() {
        const { add } = this.scene;
        const { width, openWall, startY } = STAGE;
        const span = (this.floorY - TOP) / BANDS.length;
        const wall = (side, y, height) => add.tileSprite(side < 0 ? 0 : width, y, 1000, height, 'backgrounds/wall').setOrigin(side < 0 ? 1 : 0, 0).setDepth(20);
        BANDS.forEach((color, i) => {
            const y = TOP + span * i;
            add.tileSprite(CENTER, y, width, span + 1, 'backgrounds/shaft').setOrigin(0.5, 0).setTint(color).setDepth(0);
            if (i) add.rectangle(CENTER, y, width, 4, INK, 0.25).setDepth(1);
            for (const side of [-1, 1]) wall(side, y, span + 1);
        });
        for (const side of [-1, 1]) {
            wall(side, this.floorY, FLOOR_DEPTH);
            // 開始地点より上の壁
            const x = side < 0 ? 0 : width;
            add.rectangle(x, TOP, openWall, startY - TOP + 1, DIRT).setOrigin(side < 0 ? 0 : 1, 0).setDepth(20);
            add.rectangle(x - side * openWall, TOP, 5, startY - TOP, INK).setOrigin(0.5, 0).setDepth(20);
        }
        for (const [x, y, s] of [[125, 20, 1], [345, 110, 0.8], [300, -120, 1.1]]) add.image(x, y, 'backgrounds/cloud').setDisplaySize(130 * s, 60 * s).setDepth(2);

        add.tileSprite(CENTER, this.floorY, width, FLOOR_DEPTH, 'backgrounds/wall').setOrigin(0.5, 0).setDepth(20);
        const inner = width - openWall * 2;
        add.rectangle(CENTER, this.floorY, inner, 12, 0x6fae4a).setOrigin(0.5, 0).setDepth(21);
        for (const y of [0, 13]) add.rectangle(CENTER, this.floorY + y, inner, 4, INK).setDepth(22);

        this.planks = [-1, 1].map((side) => add.image(side < 0 ? openWall : width - openWall, startY + 8, 'backgrounds/plank')
            .setOrigin(side < 0 ? 3 / 232 : 1 - 3 / 232, 0.5).setDisplaySize((inner / 2) * (232 / 226), 22).setFlipX(side > 0).setDepth(12));
    }

    /** 足場が左右に開く */
    openPlank() {
        this.scene.matter.world.remove(this.plankBody);
        this.planks.forEach((p, i) => this.scene.tweens.add({ targets: p, angle: i ? -88 : 88, duration: 380, ease: 'Bounce.easeOut' }));
    }

    /** 0 = 開始地点、1 = 床 */
    progress(y) {
        return Phaser.Math.Clamp((y - STAGE.startY) / STAGE.length, 0, 1);
    }
}
