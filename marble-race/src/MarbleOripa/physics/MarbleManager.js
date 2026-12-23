import Matter from 'matter-js';
import { STEP } from './PhysicsManager.js';

const { Bodies, Body } = Matter;
const SIDES = 16; // Matter の円は多角形。標準の角数では小さい玉がなめらかに転がらない
const BIRTH = 280; // 分裂した玉が、元の玉の位置から飛び出して見える時間（ミリ秒）

/** ビー玉の生成・消滅・増殖と、数、コース上の位置を管理する。進ませる力は TrackDrive が受け持つ */
export default class MarbleManager {
    /** isFree(x, y, radius): 障害物やブロックに重ならないか / limitAfter(t): t から先、進んでよい限界 */
    constructor(physics, config, track, rnd, { isFree, limitAfter }) {
        Object.assign(this, { physics, track, rnd, isFree, limitAfter });
        this.config = config.marbleConfig;
        this.marbles = [];
        this.pending = []; // 増えたが、置ける場所が空くのを待っている玉の「元の玉」
        this.nextId = 0;
        this.spawnWait = this.config.spawnInterval;
        this.spawned = 0; // スタートから投入した数
        this.rescues = 0; // 壁を抜けた玉をコースへ戻した回数（0 のままが正常）
        for (let i = 0; i < Math.min(this.config.initialCount, this.config.maxCount); i++) this.spawn(i);
    }

    /** コース上の玉の数（場所待ちの分も含む） */
    get count() {
        return this.marbles.length + this.pending.length;
    }

    /** 待機中の玉がちょうど収まるゲートの位置 */
    static gateAngle(track, { initialCount, radius }) {
        return (radius * 3 + (initialCount - 1) * radius * 2.15 + 8) / track.centerRadius(0);
    }

    /** スタート地点に 1 個置く。order は先頭からの順番 */
    spawn(order = 0) {
        const { radius, colors } = this.config;
        const gate = MarbleManager.gateAngle(this.track, this.config);
        this.spawned++;
        return this.create(gate - (radius * 1.5 + order * radius * 2.15 + 2) / this.track.centerRadius(0), this.rnd.between(-4, 4), colors[(this.spawned - 1) % colors.length]);
    }

    create(t, offset, color, origin = null) {
        const { radius, restitution, friction, density, frictionAir } = this.config;
        const { x, y } = this.track.point(t, offset);
        const body = Bodies.polygon(x, y, SIDES, radius, { label: 'marble', restitution, friction, density, frictionAir });
        body.circleRadius = radius;
        const progress = this.track.progressAt(t);
        const marble = {
            id: this.nextId++, color, body, t, offset, progress,
            prevX: x, prevY: y, prevAngle: 0,
            released: false, gone: false,
            origin, age: 0, // origin: 分裂した元の位置 { t, offset }
        };
        body.plugin.marble = marble;
        this.marbles.push(marble);
        this.physics.add([body]);
        return marble;
    }

    remove(marble) {
        marble.gone = true;
        this.marbles.splice(this.marbles.indexOf(marble), 1);
        this.physics.remove(marble.body);
    }

    /** コース上の玉の総数を factor 倍にする（maxCount まで）。どの玉からも同じ数だけ分裂させる */
    multiply(factor) {
        const sources = [...this.marbles];
        const add = Math.min(this.config.maxCount, this.count * factor) - this.count;
        for (let i = 0; i < add; i++) this.pending.push(sources[i % sources.length]);
        this.placePending();
    }

    placePending() {
        const rest = [];
        for (const source of this.pending) {
            const slot = this.findSlot(source);
            if (!slot) {
                rest.push(source);
                continue;
            }
            const marble = this.create(slot.t, slot.offset, source.color, { t: source.t, offset: source.offset });
            this.onSplit(marble);
        }
        this.pending = rest;
    }

    /** 元の玉に近い順に、コース内の空いている場所を探す */
    findSlot(source) {
        const { radius } = this.config;
        const { track } = this;
        const side = track.halfLane - radius - 0.4;
        const row = (radius * 2 + 0.8) / track.centerRadius(source.t);
        const max = Math.min(this.limitAfter(source.t), track.end - 1.2);
        const first = this.rnd.next() < 0.5 ? 1 : -1;
        for (let k = 0; k < 60; k++) {
            for (const dir of k ? [1, -1] : [1]) {
                const t = source.t + dir * k * row;
                if (t > max || t < 0.1) continue;
                for (const s of [first, -first]) {
                    const { x, y } = track.point(t, s * side);
                    if (!this.isFree(x, y, radius)) continue;
                    if (this.marbles.every((m) => Math.hypot(m.body.position.x - x, m.body.position.y - y) > radius * 2 + 0.3)) return { t, offset: s * side };
                }
            }
        }
        return null;
    }

    /** 一定間隔の投入。スタート地点が空いていて、最大数に達していなければ 1 個足す */
    updateSpawn() {
        this.spawnWait -= STEP;
        if (this.spawnWait > 0 || this.count >= this.config.maxCount) return null;
        const start = this.track.point(0.12);
        if (this.marbles.some((m) => Math.hypot(m.body.position.x - start.x, m.body.position.y - start.y) < this.config.radius * 4)) return null;
        this.spawnWait = this.config.spawnInterval;
        return this.spawn();
    }

    /** 描画の補間用に、計算前の位置を控える */
    beforeStep() {
        for (const m of this.marbles) {
            m.prevX = m.body.position.x;
            m.prevY = m.body.position.y;
            m.prevAngle = m.body.angle;
            m.age += STEP;
        }
    }

    afterStep() {
        const { track } = this;
        for (const m of this.marbles) {
            const { body } = m;
            if (Body.getSpeed(body) > this.config.maxSpeed) Body.setSpeed(body, this.config.maxSpeed);
            const { t, offset } = track.locate(body.position.x, body.position.y, m.t);
            if (Math.abs(offset) > track.pitch / 2 && t < track.end - 0.5) {
                // 保険。隣の周へ抜けたら、直前にいた場所の道の中央へ戻す
                Body.setPosition(body, track.point(m.t));
                this.rescues++;
                continue;
            }
            m.t = t;
            m.offset = offset;
            m.progress = track.progressAt(t);
        }
        if (this.pending.length) this.placePending();
    }

    /** ゴールの円に入った玉 */
    arrived() {
        const reach = this.track.goalRadius + this.config.radius * 0.6;
        return this.marbles.filter(({ body }) => Math.hypot(body.position.x, body.position.y) < reach);
    }

    leader() {
        return this.marbles.reduce((a, b) => (!a || b.progress > a.progress ? b : a), null);
    }

    /** 描画する位置。分裂直後は、元の玉からコースに沿って飛び出すように見せる */
    viewOf(m, alpha) {
        const { x, y } = m.body.position;
        const now = { x: m.prevX + (x - m.prevX) * alpha, y: m.prevY + (y - m.prevY) * alpha };
        if (!m.origin || m.age >= BIRTH) return now;
        const k = 1 - (1 - m.age / BIRTH) ** 3;
        return this.track.point(m.origin.t + (m.t - m.origin.t) * k, m.origin.offset + (m.offset - m.origin.offset) * k);
    }
}
