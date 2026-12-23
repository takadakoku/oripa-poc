import Phaser from 'phaser';
import { BREAK_RADIUS, SPIKES, STAGE, STAGE_PATTERNS, TRAP } from '../config/gameConfig.js';
import { GRASS, STRATA } from '../graphics/stageArt.js';
import { tone } from '../graphics/ink.js';
import { CATEGORY } from './BodyPart.js';
import Spike from './Spike.js';

const CENTER = STAGE.width / 2;
const FLOOR_DEPTH = 700;
const OUTSIDE = 1400; // 横長の画面のために、通り道の外側に描いておく幅
const SHAFT_TOP = 120; // 足場からこの深さまでは、奥に空が見える
const KNOT = 60; // 壁の形を決める点の間隔
const CHUNK = 4; // まとめて実体化する点の数
const EMBED = 9; // トゲの根元を壁に埋める深さ

const STAIN_REACH = 26; // 刺さったトゲの隣に血が飛ぶ範囲

const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (css) => Phaser.Display.Color.HexStringToColor(css).color;
const mix = (a, b, t) => `#${[0, 1, 2].map((i) => {
    const [x, y] = [a, b].map((c) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16));
    return Math.round(lerp(x, y, t)).toString(16).padStart(2, '0');
}).join('')}`;

/** 場所だけで決まる -1〜1 の値。描画のたびに同じ形になり、物理の乱数も消費しない */
const hash = (n) => {
    const v = Math.sin(n * 127.1) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
};
/** 地層の境目。大きな波に、角ばった細かい凹凸を足す */
const contour = (y, seed) => Math.sin(y / 97 + seed * 5) * 0.45 + Math.sin(y / 41 + seed * 3) * 0.2 + hash(Math.round(y / 20) + seed * 31) * 0.35;

/** 壁に重ねる面。depth: 内側の縁からの距離 / wave: 境目の揺れ / shade: 明るさ */
const LAYERS = [
    { depth: 0, wave: 0, shade: 0.26 },
    { depth: 8, wave: 4, shade: 0 },
    { depth: 30, wave: 15, shade: -0.2 },
    { depth: 72, wave: 30, shade: -0.36 },
];
const DEEP = LAYERS[LAYERS.length - 1].shade;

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
        this.clusters = { [-1]: { left: 0 }, 1: { left: 0 } }; // いま生やしているトゲの列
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
        const { len } = SPIKES.hook;
        const wallX = x + side * (len - 26); // 先端が体の中心を少し越える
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
        const chunk = { bodies: [], views: [], spikes: new Set(), mounts: this.scene.add.graphics().setDepth(21) };
        chunk.views.push(chunk.mounts);
        this.drawBack(chunk, index, points[0].y, points[points.length - 1].y);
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
        this.drawWall(chunk, side, edge[0].y, edge[edge.length - 1].y);
    }

    /** その高さの地層の色。境目の前後だけ、少しずつ混ぜる */
    strata(y) {
        const at = this.progress(y) * STRATA.length;
        const i = Math.min(STRATA.length - 1, Math.floor(at));
        const next = STRATA[Math.min(STRATA.length - 1, i + 1)];
        const t = Math.max(0, (at - i - 0.8) / 0.2);
        return { wall: mix(STRATA[i].wall, next.wall, t), back: mix(STRATA[i].back, next.back, t) };
    }

    /** 壁を、縁から奥へ向かって暗くなる平らな面の重なりで描く */
    drawWall(chunk, side, top, bottom) {
        const { wall } = this.strata((top + bottom) / 2);
        const outer = side < 0 ? -OUTSIDE : STAGE.width + OUTSIDE;
        const g = this.scene.add.graphics().setDepth(20);
        LAYERS.forEach(({ depth, wave, shade }, n) => {
            const points = [{ x: outer, y: top }];
            for (let y = top; y <= bottom; y += 20) points.push({ x: this.edgeAt(side, y) + side * (depth + contour(y, n + side) * wave), y });
            points.push({ x: outer, y: bottom + 1 });
            g.fillStyle(rgb(tone(wall, shade))).fillPoints(points, true);
        });
        // 埋まっている石
        for (let k = 0; k < 3; k++) {
            const y = lerp(top, bottom, (k + 0.5) / 3) + hash(top + k) * 26;
            const size = 5 + Math.abs(hash(top * 3 + k + side)) * 9;
            const x = this.edgeAt(side, y) + side * (24 + size + Math.abs(hash(top + k * 7 + side)) * 60);
            const stone = (dx, dy, w, h, color) => g.fillStyle(rgb(color)).fillPoints([[-1, 0.3], [-0.7, -0.7], [0.1, -1], [0.9, -0.5], [1, 0.4], [0.3, 1], [-0.6, 0.9]].map(([a, b]) => ({ x: x + dx + a * w, y: y + dy + b * h })), true);
            stone(0, 0, size, size * 0.7, tone(wall, -0.44));
            stone(-size * 0.1, -size * 0.12, size * 0.8, size * 0.5, tone(wall, -0.1));
        }
        chunk.views.push(g);
    }

    /** 縦穴の奥。大きな岩の面を重ねる */
    drawBack(chunk, index, top, bottom) {
        const { back } = this.strata((top + bottom) / 2);
        const edge = STAGE.startY + SHAFT_TOP;
        if (bottom <= edge) return;
        const g = this.scene.add.graphics().setDepth(1);
        const start = Math.max(top, edge);
        const points = [];
        // 空との境目は、岩の縁のようにぎざぎざにする
        for (let x = 0; x <= STAGE.width; x += 40) points.push({ x, y: start === edge ? edge + contour(x, 4) * 46 : top });
        g.fillStyle(rgb(back)).fillPoints([...points, { x: STAGE.width, y: bottom + 1 }, { x: 0, y: bottom + 1 }], true);
        if (start === edge) {
            const rim = [...points].reverse().map(({ x, y }) => ({ x, y: y + 9 + contour(x, 9) * 5 }));
            g.fillStyle(rgb(tone(back, 0.4))).fillPoints([...points, ...rim], true);
        }
        for (let k = 0; k < 3; k++) {
            const n = index * 7 + k;
            const w = 60 + Math.abs(hash(n)) * 80;
            const x = CENTER + hash(n + 0.3) * 190;
            const y = Phaser.Math.Clamp(lerp(top, bottom, (k + 0.5) / 3) + hash(n + 0.6) * 30, start + 90, bottom + 60);
            const slab = [[-1, -0.1], [-0.55, -0.42], [0.2, -0.5], [0.85, -0.25], [1, 0.12], [0.4, 0.45], [-0.5, 0.36]].map(([a, b], m) => ({ x: x + a * w + hash(n + m) * 9, y: y + b * w + hash(n - m) * 9 }));
            g.fillStyle(rgb(tone(back, k % 2 ? 0.16 : -0.07))).fillPoints(slab, true);
            g.fillStyle(rgb(tone(back, k % 2 ? 0.05 : -0.14))).fillPoints([slab[0], { x: x - w * 0.2, y: y + w * 0.08 }, slab[4], slab[5], slab[6]], true);
        }
        chunk.views.push(g);
    }

    createSpikes(chunk, side, bottom) {
        const { cluster, step, space, tilt, length } = this.pattern;
        const group = this.clusters[side];
        const end = Math.min(bottom, this.floorY - STAGE.floorClear);
        const { trap } = this;
        while (this.nextSpikeY[side] < end) {
            // 同じ長さ・同じ向きの針が等間隔に並ぶ列と、何もない隙間を交互に作る
            if (group.left <= 0) {
                group.left = Math.round(this.range(cluster));
                group.tilt = (this.rng() * 2 - 1) * tilt;
                group.type = this.pickType();
                group.scale = this.spikeScale * (1 + (this.rng() * 2 - 1) * length);
                this.nextSpikeY[side] += this.range(space);
                continue;
            }
            group.left--;
            const y = this.nextSpikeY[side];
            const { type, scale } = group;
            const angle = this.slope(side, y) * 0.75 + group.tilt;
            this.nextSpikeY[side] += step;
            // 出っ張りには専用のトゲだけを付ける
            if (trap?.side === side && Math.abs(y - trap.y) < TRAP.rise * 0.6) continue;
            this.addSpike(chunk, { type, scale, angle, side, x: this.edgeAt(side, y) + side * EMBED, y });
        }
        if (trap?.side === side && !this.hookSpike && trap.y < bottom) {
            // 少し上を向けて、落ちてきた体を受け止める
            this.hookSpike = this.addSpike(chunk, { type: 'hook', scale: 1, angle: side * 0.22, side, x: this.edgeAt(side, trap.y) + side * EMBED, y: trap.y });
            for (const n of [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]) {
                const y = trap.y + n * step;
                this.addSpike(chunk, { type: 'short', scale: 1, angle: this.slope(side, y) * 0.75, side, x: this.edgeAt(side, y) + side * EMBED, y });
            }
        }
    }

    addSpike(chunk, plan) {
        const spike = new Spike(this.scene, plan, this.breakable);
        this.drawMount(chunk.mounts, plan);
        spike.chunk = chunk;
        chunk.spikes.add(spike);
        return spike;
    }

    /** トゲの根元の、暗い鉄の台座。1 本ずつの短い板が、列ではつながって見える */
    drawMount(g, { side, x, y }) {
        const half = this.pattern.step / 2 + 0.5;
        const at = (dy, out) => ({ x: this.edgeAt(side, y + dy) - side * out, y: y + dy });
        g.fillStyle(0x34373f).fillPoints([at(-half, 4.5), at(half, 4.5), at(half, -5), at(-half, -5)], true);
        g.fillStyle(0x6c727d).fillPoints([at(-half, 4.5), at(half, 4.5), at(half, 2.6), at(-half, 2.6)], true);
        g.fillStyle(0x1f2127).fillCircle(x - side * 9, y + half - 1, 1.1);
    }

    /** 刺さったトゲと、その両隣に血を付ける */
    stain(spike) {
        spike.stain();
        for (const s of this.spikes()) if (s !== spike && s.side === spike.side && Math.abs(s.y - spike.y) < STAIN_REACH) s.stain('spot');
    }

    /** 点が壁か床の中なら、その向き(-1 / 1)を返す。血の粒用 */
    wallHit(x, y) {
        if (y < STAGE.startY) return 0;
        if (y > this.floorY) return x < CENTER ? -1 : 1;
        if (x < this.edgeAt(-1, y)) return -1;
        return x > this.edgeAt(1, y) ? 1 : 0;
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
        // 細いトゲは束で折れる
        for (const s of [...this.spikes()]) {
            if (s.side !== spike.side || Math.abs(s.y - spike.y) > BREAK_RADIUS) continue;
            s.chunk.spikes.delete(s);
            s.destroy();
        }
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
        // TileSprite は作るときの大きさぶんの裏画像を確保する。縦に長いとメモリを大量に使うため、小さく作ってから広げる
        const tile = (x, y, w, h, color) => add.tileSprite(x, y, 1, 1, 'backgrounds/wall').setSize(w, h).setTint(rgb(color));

        // 空・雲・丘。カメラに合わせて scroll() で動かし、遠いものほどゆっくり流す
        this.sky = add.image(CENTER, 0, 'backgrounds/sky').setDepth(0);
        this.far = [
            ['cloud0', 70, 60, 260, 120, 0.94], ['cloud1', 400, -40, 330, 150, 0.92], ['cloud1', 180, -230, 300, 130, 0.92], ['cloud0', -260, -60, 330, 150, 0.93], ['cloud0', 760, 40, 330, 150, 0.93],
            ['hills0', CENTER - 90, startY - 66, 1800, 420, 0.8], ['hills1', CENTER + 60, startY - 12, 1800, 420, 0.62],
        ].map(([key, x, y, w, h, stay]) => {
            const view = add.image(x, y, `backgrounds/${key}`).setDisplaySize(w, h).setDepth(0.5);
            if (key.startsWith('hills')) view.setOrigin(0.5, 80 / 260);
            return { view, y, stay };
        });

        // 開始地点の地面。縁に草が生えている
        const ground = add.graphics().setDepth(21);
        for (const side of [-1, 1]) {
            const [inner, outer] = side < 0 ? [openWall, -OUTSIDE] : [width - openWall, width + OUTSIDE];
            const strip = (dy, wave, color) => {
                const low = [];
                for (let d = 0; d <= Math.abs(outer - inner); d += 12) low.push({ x: inner + side * d, y: startY + dy + contour(d * 3, 6 + side) * wave });
                ground.fillStyle(rgb(color)).fillPoints([{ x: outer, y: startY - 1 }, { x: inner, y: startY - 1 }, ...low], true);
            };
            strip(13, 7, tone(GRASS, -0.3));
            strip(8, 5, GRASS);
            strip(2, 1, tone(GRASS, 0.24));
            for (let d = 3; d < 420; d += 7 + Math.abs(hash(d)) * 13) {
                const h = 4 + Math.abs(hash(d * 3)) * 6;
                const x = inner + side * d;
                ground.fillStyle(rgb(tone(GRASS, hash(d * 5) * 0.2))).fillTriangle(x - 2, startY, x + 2, startY, x + hash(d) * 4, startY - h);
            }
        }
        add.image(18, startY + 1, 'backgrounds/sign').setDisplaySize(40, 64).setOrigin(0.5, 62 / 64).setAngle(-5).setDepth(20.5);

        // 最下部
        const { wall } = this.strata(this.floorY);
        tile(CENTER, this.floorY, width + OUTSIDE * 2, FLOOR_DEPTH, tone(wall, DEEP)).setOrigin(0.5, 0).setDepth(20);
        const floor = add.graphics().setDepth(20.5);
        LAYERS.slice(0, -1).reverse().forEach(({ shade }, n, { length }) => {
            const next = LAYERS[length - n];
            const low = [];
            for (let x = width + 60; x >= -60; x -= 20) low.push({ x, y: this.floorY + next.depth + contour(x, n + 12) * next.wave });
            floor.fillStyle(rgb(tone(wall, shade))).fillPoints([{ x: -60, y: this.floorY }, { x: width + 60, y: this.floorY }, ...low], true);
        });

        const inner = width - openWall * 2;
        this.planks = [-1, 1].map((side) => add.image(side < 0 ? openWall : width - openWall, startY + 8, 'backgrounds/plank')
            .setOrigin(side < 0 ? 3 / 232 : 1 - 3 / 232, 0.5).setDisplaySize((inner / 2) * (232 / 226), 22).setFlipX(side > 0).setDepth(12));
    }

    /** 遠景をカメラに合わせて動かす。y はカメラの中心、view は見えている大きさ */
    scroll(y, { width, height }) {
        const visible = y - height / 2 < STAGE.startY + SHAFT_TOP + 200;
        this.sky.setVisible(visible).setPosition(CENTER, y).setDisplaySize(width + 160, height + 160);
        for (const { view, y: base, stay } of this.far) view.setVisible(visible).setY(base + Math.max(0, y - STAGE.startY) * stay);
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
