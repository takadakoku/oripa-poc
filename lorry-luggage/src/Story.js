import RAPIER from '@dimforge/rapier3d-compat';
import { Euler, Quaternion, Vector3 } from 'three';
import { DRIVE, SLOW, TIME } from './config.js';
import { GIRDER, HERO, ROAD, TRUCK, WALK } from './layout.js';
import { createRandom } from './random.js';

const TRUCK_X = ROAD.lanes.truck;
const STEP = 1 / 60;
const G = 9.81;
const LAYERS = [0.6, 0.56, 0.62, 0.56, 0.58, 0.58, 0.6, 0.54]; // 各段の高さ。6 段目の上端が橋桁の少し下になる
const FIXED_LAYERS = 3; // 下の段は荷台に載ったまま動かさない
const HERO_LAYER = 5;
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

/**
 * 物語の進行と物理演算。画面がなくても動く。
 * 段ボールの崩落は Rapier、開封する箱は必ず足元に届くよう軌道を計算して動かす。
 */
export default class Story {
    static ready() { return (Story.loading ??= RAPIER.init()); }

    constructor({ effects, seed = 1 }) {
        this.fx = effects;
        this.random = createRandom(seed);
        this.time = 0;
        this.rest = 0;
        this.events = [];
        this.fired = new Set();
        const hit = GIRDER.front - TRUCK.bedFrom; // 積み荷の先頭が橋桁に触れるときの、トラック前端の位置
        this.hitZ = hit;
        this.stack();
        // 開封する箱が橋桁をくぐり抜けた瞬間に飛び出す
        const moved = GIRDER.back + 0.42 - (hit + this.hero.slot.z);
        this.launch = TIME.impact + (DRIVE.speed - Math.sqrt(DRIVE.speed ** 2 - 2 * DRIVE.brake * moved)) / DRIVE.brake;
        this.land = this.launch + TIME.flight;
        this.marks = { impact: TIME.impact, launch: this.launch, land: this.land };
        for (const key of ['approach', 'hands', 'tape', 'open', 'card', 'reveal', 'finish']) this.marks[key] = this.land + TIME[key];
        this.prepareFlight();
        this.stepped = TIME.impact;
        this.startPhysics(); // 衝突の瞬間に止まらないよう、先に用意しておく
        this.update(0);
    }

    /** トラックの前端の位置 */
    truckAt(t) {
        const after = Math.min(Math.max(0, t - TIME.impact), DRIVE.speed / DRIVE.brake);
        return this.hitZ + DRIVE.speed * Math.min(0, t - TIME.impact) + DRIVE.speed * after - (DRIVE.brake * after ** 2) / 2;
    }

    speedAt(t) { return Math.max(0, DRIVE.speed - DRIVE.brake * Math.max(0, t - TIME.impact)); }

    /** 荷台に段ボールを積む。位置はトラック前端からの相対 */
    stack() {
        const r = this.random;
        this.boxes = [];
        let y = TRUCK.floor;
        LAYERS.slice(0, this.fx.layers).forEach((h, layer) => {
            const cols = layer % 2 ? 3 : layer === 0 || layer === 4 ? 2 : 3;
            for (let c = 0; c < cols; c++) {
                const w = 2.16 / cols;
                let z = TRUCK.bedFrom - r(0.02, 0.06);
                let row = 0;
                while (z > TRUCK.bedTo + 0.5) {
                    const d = Math.min(r(0.62, 1.02), z - TRUCK.bedTo - 0.03);
                    const x = -1.08 + w * (c + 0.5);
                    const top = layer >= 6;
                    const skip = layer === 7 ? r() < 0.4 : layer === 6 && r() < 0.08;
                    if (layer === HERO_LAYER && c === cols - 1 && row === 0) {
                        const [hw, hh, hd] = HERO.size;
                        this.hero = { slot: new Vector3(x, y + hh / 2, z - hd / 2), size: HERO.size };
                        z -= hd + 0.02;
                    } else {
                        if (!skip) this.boxes.push({
                            layer, size: [w - r(0.015, 0.05), h - 0.004 - (top ? r(0, 0.06) : 0), d - 0.015],
                            slot: new Vector3(x + r(-0.01, 0.01), 0, z - d / 2), yaw: top ? r(-0.09, 0.09) : r(-0.012, 0.012), turn: Math.floor(r(0, 4)),
                            tint: r(0.84, 1.06), position: new Vector3(), quaternion: new Quaternion(), from: new Vector3(), turnFrom: new Quaternion(), to: new Vector3(), turnTo: new Quaternion(),
                        });
                        if (!skip) { const b = this.boxes[this.boxes.length - 1]; b.slot.y = y + b.size[1] / 2 + 0.001; }
                        z -= d;
                    }
                    row++;
                }
            }
            y += h;
        });
        for (const b of this.boxes) b.quaternion.setFromEuler(new Euler(0, b.yaw, 0));
        this.fixedTop = TRUCK.floor + LAYERS.slice(0, FIXED_LAYERS).reduce((a, b) => a + b, 0);
    }

    /** 上の段の箱だけを物理演算の対象にする。衝突の瞬間の状態で用意し、衝突後に動かす */
    startPhysics() {
        const world = (this.world = new RAPIER.World({ x: 0, y: -G, z: 0 }));
        world.timestep = STEP;
        const fixed = (half, at, friction = 0.8, restitution = 0.15) => world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...at).setFriction(friction).setRestitution(restitution));
        fixed([30, 0.5, 90], [-10, -0.5, -40], 0.7, 0.25); // 路面
        const mid = (a, b) => (a + b) / 2;
        fixed([mid(GIRDER.to, -GIRDER.from), mid(GIRDER.top, -GIRDER.bottom), mid(GIRDER.back, -GIRDER.front)], [mid(GIRDER.to, GIRDER.from), mid(GIRDER.top, GIRDER.bottom), mid(GIRDER.front, GIRDER.back)], 0.5, 0.2);
        // 歩道橋。開封する箱だけが越えられるよう、ほかの箱は手すりの上で止める
        fixed([1.7, 8, 40], [WALK.railX - 0.2 + 1.7, 8, -31], 0.3, 0.3);
        fixed([0.2, 0.5, 60], [-10.2, 0.3, -40], 0.6, 0.3);

        const z = this.truckAt(TIME.impact);
        this.truck = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(TRUCK_X, 0, z));
        const part = (half, at, friction = 0.95) => world.createCollider(RAPIER.ColliderDesc.cuboid(...half).setTranslation(...at).setFriction(friction), this.truck);
        const { bedFrom, bedTo, bulkhead } = TRUCK;
        part([1.13, mid(this.fixedTop, -0.7), mid(bedFrom, -bedTo)], [0, mid(this.fixedTop, 0.7), mid(bedFrom, bedTo)]);
        part([1.13, bulkhead / 2, 0.06], [0, bulkhead / 2, bedFrom + 0.09]);
        part([1.1, 1.1, 0.75], [0, 1.6, -0.95], 0.5);
        // 飛び出すまでは、開封する箱も積み荷の一部
        const { slot, size } = this.hero;
        this.heroCollider = part(size.map((v) => v / 2), slot.toArray(), 0.3);

        const r = this.random;
        for (const b of this.boxes) {
            if (b.layer < FIXED_LAYERS) continue;
            b.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(TRUCK_X + b.slot.x, b.slot.y, z + b.slot.z).setRotation(b.quaternion).setLinvel(0, 0, DRIVE.speed).setAngularDamping(0.35).setLinearDamping(0.05));
            world.createCollider(RAPIER.ColliderDesc.roundCuboid(...b.size.map((v) => v / 2 - 0.02), 0.02).setFriction(0.62).setRestitution(0.22).setDensity(60), b.body);
            b.from.copy(b.to.copy(b.body.translation()));
            b.turnFrom.copy(b.turnTo.copy(b.quaternion));
            b.kick = b.layer >= 5 ? r(0, 0.12) : Infinity; // 橋に当たる段は、少しずつ時間をずらして弾く
            b.speed = new Vector3(0, 0, DRIVE.speed);
        }
    }

    stepPhysics() {
        const t = this.stepped + STEP - TIME.impact;
        this.truck.setNextKinematicTranslation({ x: TRUCK_X, y: 0, z: this.truckAt(this.stepped + STEP) });
        if (this.heroCollider && this.stepped >= this.launch) {
            this.world.removeCollider(this.heroCollider, true);
            this.heroCollider = undefined;
        }
        const r = this.random;
        for (const b of this.boxes) {
            if (!b.body || t < b.kick) continue;
            b.kick = Infinity;
            const m = b.body.mass() * this.fx.burst;
            const side = b.slot.x > 0.2 ? 1 : b.slot.x < -0.2 ? -1 : r() < 0.5 ? 1 : -1;
            const high = b.layer >= 6;
            b.body.applyImpulse({ x: m * side * r(0.6, high ? 3.4 : 1.6), y: m * r(0.3, high ? 3.6 : 0.8), z: -m * r(high ? 2 : 0, high ? 7 : 2) }, true);
            const i = m * 0.09;
            b.body.applyTorqueImpulse({ x: r(-1, 0.4) * i * 4, y: r(-1, 1) * i * 3, z: -side * r(0, 1) * i * 4 }, true);
        }
        this.world.step();
        this.stepped += STEP;
        let moving = 0;
        for (const b of this.boxes) {
            if (!b.body) continue;
            b.from.copy(b.to);
            b.turnFrom.copy(b.turnTo);
            b.to.copy(b.body.translation());
            b.turnTo.copy(b.body.rotation());
            const v = b.body.linvel();
            const change = Math.hypot(v.x - b.speed.x, v.y - b.speed.y, v.z - b.speed.z);
            b.speed.set(v.x, v.y, v.z);
            if (!b.body.isSleeping()) moving++;
            if (change > 2.6 && t > 0.15) this.emit('thud', { power: Math.min(1, change / 9), at: b.to.clone(), ground: b.to.y < 0.9 });
        }
        if (!moving || this.stepped > this.marks.open) this.freeze = true; // 見えなくなった後まで計算を続けない
    }

    /** 開封する箱の軌道。落ちる位置・向き・時間を先に決めて、逆算した初速で飛ばす */
    prepareFlight() {
        const h = this.hero;
        h.start = new Vector3(TRUCK_X, 0, this.truckAt(this.launch)).add(h.slot);
        h.end = new Quaternion().setFromEuler(new Euler(0, HERO.yaw, 0));
        h.axis = new Vector3(0.82, 0.12, -0.42).normalize();
        h.spin = -Math.PI * 2;
        h.position = new Vector3();
        h.quaternion = new Quaternion();
        h.tilt = 0.5;
        const landY = WALK.y + this.support(this.heroTurn(TIME.flight));
        h.goal = new Vector3(HERO.end[0], landY, HERO.end[1]);
        h.velocity = new Vector3((h.goal.x - h.start.x) / TIME.flight, (h.goal.y - h.start.y) / TIME.flight + (G * TIME.flight) / 2, (h.goal.z - h.start.z) / TIME.flight);
    }

    /** 傾いた箱の、中心から一番低い角までの高さ */
    support(q) {
        const down = new Vector3(0, 1, 0).applyQuaternion(q.clone().invert());
        return (Math.abs(down.x) * HERO.size[0] + Math.abs(down.y) * HERO.size[1] + Math.abs(down.z) * HERO.size[2]) / 2;
    }

    /** 飛び出してから s 秒後の向き。着地後は揺れながら平らに落ち着く */
    heroTurn(s) {
        const h = this.hero;
        const f = TIME.flight;
        let a;
        if (s < f) a = h.spin + (h.spin * -1 - h.tilt) * (s / f);
        else {
            const u = s - f;
            a = u < 0.42 ? -h.tilt + (h.tilt + 0.2) * smooth(0, 0.42, u) : 0.2 * (1 - smooth(0.42, 0.66, u)) - 0.05 * Math.sin(Math.PI * Math.min(1, Math.max(0, (u - 0.62) / 0.16)));
        }
        const q = new Quaternion().setFromAxisAngle(h.axis, a).multiply(h.end);
        return s < f * 0.3 ? new Quaternion().slerp(q, smooth(0, f * 0.3, s)) : q; // 荷台での向きからつなげる
    }

    moveHero(t) {
        const h = this.hero;
        const s = t - this.launch;
        if (s < 0) {
            h.position.set(TRUCK_X, 0, this.truckAt(t)).add(h.slot);
            h.quaternion.identity();
            return;
        }
        h.quaternion.copy(this.heroTurn(s));
        const f = TIME.flight;
        if (s < f) {
            h.position.copy(h.start).addScaledVector(h.velocity, s);
            h.position.y -= (G * s * s) / 2;
            return;
        }
        const u = s - f;
        const hop = (from, to, height) => (u > from && u < to ? height * 4 * ((u - from) / (to - from)) * (1 - (u - from) / (to - from)) : 0);
        h.position.set(h.goal.x, WALK.y + this.support(h.quaternion) + hop(0, 0.42, 0.17) + hop(0.42, 0.62, 0.035), h.goal.z);
    }

    /** 物語の時間の進む速さ */
    rate() {
        const t = this.time - TIME.impact;
        if (t < SLOW.from) return 1;
        if (t < SLOW.to) return this.fx.slow;
        return this.fx.slow + (1 - this.fx.slow) * smooth(SLOW.to, SLOW.back, t);
    }

    emit(name, detail = {}) { this.events.push({ name, ...detail }); }

    /** 実時間を delta 秒進める */
    advance(delta) { this.update(Math.min(delta, 0.1) * this.rate()); }

    update(dt) {
        this.time = Math.min(this.time + dt, this.marks.finish + 0.001);
        const t = this.time;
        for (const [name, at] of Object.entries(this.marks)) if (t >= at && !this.fired.has(name)) { this.fired.add(name); this.emit(name); }
        for (const [i, u] of [0.42, 0.62].entries()) if (t >= this.land + u && !this.fired.has(`hop${i}`)) { this.fired.add(`hop${i}`); this.emit('bounce', { power: 0.45 - i * 0.28 }); }

        this.truckZ = this.truckAt(t);
        const live = t >= TIME.impact; // それまでは荷台に載ったまま
        if (live) while (this.stepped < t && !this.freeze) this.stepPhysics();
        const k = this.freeze ? 1 : 1 - (this.stepped - t) / STEP;
        for (const b of this.boxes) {
            if (b.body && live) {
                b.position.lerpVectors(b.from, b.to, k);
                b.quaternion.slerpQuaternions(b.turnFrom, b.turnTo, k);
            } else b.position.set(TRUCK_X, 0, this.truckZ).add(b.slot);
        }
        this.moveHero(t);
    }

    takeEvents() { return this.events.splice(0); }

    dispose() {
        this.world?.free();
        this.world = undefined;
        this.freeze = true;
    }
}


