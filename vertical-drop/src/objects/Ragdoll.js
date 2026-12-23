import { ART_RES } from '../characters.js';
import { AIR_DRAG, BREAK, CROUCH_DEPTH, FLOOR_Y, PHYSICS, WIND } from '../config.js';

export const HERO = 0x0002;
export const WALL = 0x0004;
export const TRAP = 0x0008; // トゲと台。引っかかりを外すときだけ、すり抜けさせる

const SIZE = 1.4; // 下の寸法と絵に掛ける倍率
const FAR = 0xc2bcc4; // 奥の手足を少し暗くする
export const FEET = 79 * SIZE; // 胴体の中心から靴の底まで

/** 絵の中での、剛体の中心の位置（0〜1） */
const ORIGIN = {
    head: [18 / 36, 16 / 40],
    torso: [16 / 34, 20 / 40],
    pelvis: [13 / 28, 12 / 26],
    armUpper: [10 / 20, 16 / 34],
    armLower: [9 / 20, 15 / 36],
    legUpper: [13 / 26, 22 / 46],
    legLower: [12 / 36, 18 / 48],
};

/** [名前, 絵, x, y, 幅, 高さ]。奥から順。立ち姿での位置で、原点は胸の中心。頭だけは幅を半径として使う */
const PARTS = [
    ['foreArmL', 'armLower', -0.5, 19, 7, 23],
    ['upperArmL', 'armUpper', -0.5, 0.5, 7, 24],
    ['shinL', 'legLower', 0, 60, 9, 32],
    ['thighL', 'legUpper', 0, 33.5, 9, 33],
    ['head', 'head', 0, -25, 10.5, 0],
    ['pelvis', 'pelvis', 0, 16, 13, 13],
    ['torso', 'torso', 0, 0, 14, 27],
    ['shinR', 'legLower', 0, 60, 9, 32],
    ['thighR', 'legUpper', 0, 33.5, 9, 33],
    ['upperArmR', 'armUpper', -0.5, 0.5, 7, 24],
    ['foreArmR', 'armLower', -0.5, 19, 7, 23],
];

/** [親, 子, 関節の x, y, 最小角度, 最大角度]（ラジアン。マイナスが前 = 右に曲がる向き） */
const JOINTS = [
    ['torso', 'head', 0, -14, -0.4, 0.4],
    ['torso', 'pelvis', 0, 11, -0.12, 0.12],
    ['torso', 'upperArmL', -0.5, -9, -3.6, 1.1],
    ['torso', 'upperArmR', -0.5, -9, -3.6, 1.1],
    ['upperArmL', 'foreArmL', -0.5, 10, -2.6, 0],
    ['upperArmR', 'foreArmR', -0.5, 10, -2.6, 0],
    ['pelvis', 'thighL', 0, 20, -2.4, 0.3],
    ['pelvis', 'thighR', 0, 20, -2.4, 0.3],
    ['thighL', 'shinL', 0, 47, 0, 2.5],
    ['thighR', 'shinR', 0, 47, 0, 2.5],
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** 落ちる人。頭・胸・骨盤・手足（各 2 節）が別々の剛体で、角度制限つきの関節でつながっている */
export default class Ragdoll {
    constructor(scene, x, y, rnd, look) {
        this.look = look;
        this.scene = scene;
        this.rnd = rnd;
        this.Body = scene.matter.body;
        this.time = 0;
        this.limp = 0;
        this.slip = 0;
        this.faceTime = 0;
        this.falling = false;
        const { add } = scene.matter;
        this.parts = {};
        for (const [i, [name, art, ...box]] of PARTS.entries()) {
            const [dx, dy, w, h] = box.map((v) => v * SIZE);
            const opts = {
                density: /torso|pelvis/.test(name) ? 0.003 : 0.0018,
                friction: 0.04,
                frictionAir: AIR_DRAG,
                restitution: 0.25,
                collisionFilter: { group: -1, category: HERO, mask: WALL | TRAP },
            };
            const body = h ? add.rectangle(x + dx, y + dy, w, h, { ...opts, chamfer: { radius: w * 0.45 } }) : add.circle(x + dx, y + dy, w, opts);
            body.label = 'hero';
            const view = scene.add.image(x + dx, y + dy, `${look}/${art === 'head' ? 'head_calm' : art}`)
                .setOrigin(...ORIGIN[art]).setScale(SIZE / ART_RES).setDepth(50 + i);
            if (name.endsWith('L')) view.setTint(FAR);
            this.parts[name] = { name, body, view, from: { x: body.position.x, y: body.position.y, angle: 0 }, cooldown: 0 };
            body.plugin.part = this.parts[name];
        }
        this.list = Object.values(this.parts); // 体につながっているパーツ
        this.loose = []; // 外れたパーツ
        this.joints = JOINTS.map(([parent, child, ox, oy, min, max]) => {
            const [jx, jy] = [ox * SIZE, oy * SIZE];
            const a = this.parts[parent].body;
            const b = this.parts[child].body;
            const at = (body) => ({ x: x + jx - body.position.x, y: y + jy - body.position.y });
            const link = add.constraint(a, b, 0, 0.9, { pointA: at(a), pointB: at(b), damping: 0.1 });
            return { parent: this.parts[parent], child: this.parts[child], a, b, min, max, link, damage: 0, ends: [at(a), at(b)] };
        });
        // 開始前に立たせておく支え
        this.pins = [['torso', 0, -15], ['torso', 0, 15]].map(([n, px, py]) => {
            const { body } = this.parts[n];
            return add.worldConstraint(body, 0, 0.8, { pointA: { x: body.position.x + px, y: body.position.y + py }, pointB: { x: px, y: py } });
        });
        this.pinY = this.pins.map((p) => p.pointA.y);
    }

    get x() { return this.parts.torso.body.position.x; }
    get y() { return this.parts.torso.body.position.y; }

    /** 各パーツを、決めた角度（画面に対する向き）へ近づける */
    pose(angles, strength = 0.25) {
        for (const [name, angle] of Object.entries(angles)) {
            const { body, loose } = this.parts[name];
            if (!loose) this.Body.setAngularVelocity(body, (angle - body.angle) * strength);
        }
    }

    /** 跳ぶ前に、足を板に着けたまま腰を落とし、腕を後ろへ引く。k は 0〜1 */
    crouch(k) {
        this.pins.forEach((p, i) => (p.pointA.y = this.pinY[i] + k * CROUCH_DEPTH));
        if (k) this.pose({ thighL: -0.72 * k, thighR: -0.66 * k, shinL: 0.7 * k, shinR: 0.64 * k, upperArmL: 0.9 * k, upperArmR: 0.8 * k, foreArmL: 0.5 * k, foreArmR: 0.4 * k });
    }

    jump(vx, vy) {
        this.pins.forEach((p) => this.scene.matter.world.removeConstraint(p));
        this.pins = [];
        for (const { body } of this.list) this.Body.setVelocity(body, { x: vx, y: vy });
    }

    /** 跳んでいる間の姿勢。はじめは体を伸ばし、その後は脚を前後に開く。腕は振り上げたまま */
    leap(step) {
        const legs = step < 9 ? { thighL: 0.1, thighR: 0.05, shinL: 0.25, shinR: 0.15 } : { thighL: 0.35, thighR: -0.95, shinL: 0.95, shinR: -0.1 };
        this.pose({ torso: 0.08, upperArmL: -2.3, upperArmR: -2.6, foreArmL: -2.7, foreArmR: -2.9, ...legs }, 0.2);
    }

    /** 落ち始めた。ここから手足をばたつかせる */
    panic() {
        this.falling = true;
        this.setFace('scream');
    }

    /** calm / scream / dead */
    setFace(face, ms = 0) {
        this.parts.head.view.setTexture(`${this.look}/head_${face}`);
        this.faceTime = ms;
    }

    beforeStep(resting) {
        const dt = PHYSICS.step;
        this.time += dt;
        this.limp = Math.max(0, this.limp - dt);
        for (const p of this.all()) {
            p.from = { x: p.body.position.x, y: p.body.position.y, angle: p.body.angle };
            p.cooldown -= dt;
        }
        if (this.hook) this.hook.length = this.length *= 0.8;
        if (this.slip > 0 && (this.slip -= dt) <= 0) this.setMask(WALL | TRAP);
        if (this.faceTime > 0 && (this.faceTime -= dt) <= 0) this.setFace(resting ? 'dead' : 'scream');
        this.joints.forEach((j) => this.limit(j));
        if (this.falling && !resting && !this.limp) this.flail();
        if (this.falling && !this.hook) this.blow();
    }

    /** 可動域を超えた関節を押し戻す */
    limit({ a, b, min, max }) {
        const angle = b.angle - a.angle;
        const over = angle - clamp(angle, min, max);
        const spin = b.angularVelocity - a.angularVelocity;
        const fix = -over * 0.3 - spin * (over ? 0.3 : 0.03);
        const share = a.inertia / (a.inertia + b.inertia);
        this.Body.setAngularVelocity(b, b.angularVelocity + fix * share);
        this.Body.setAngularVelocity(a, a.angularVelocity - fix * (1 - share));
    }

    /** 落ちながら手足をばたつかせ、少しずつ頭を上に戻す */
    flail() {
        const t = this.time / 1000;
        ['upperArmL', 'upperArmR', 'thighL', 'thighR'].forEach((n, i) => (i > 1 || this.hook) && this.twist(n, Math.sin(t * (i < 2 ? 17 : 11) + i * 2.1) * (i < 2 ? 0.085 : 0.05)));
        const { body } = this.parts.torso;
        const lean = Math.atan2(Math.sin(body.angle), Math.cos(body.angle));
        this.twist('torso', -lean * 0.006 - body.angularVelocity * 0.04);
    }

    /** 下からの風で腕を持ち上げ、先のほうほど細かくばたつかせる。力が抜けていても風は受ける */
    blow() {
        const { body: torso } = this.parts.torso;
        const rate = clamp(torso.velocity.y / PHYSICS.maxFall, 0, 1);
        const lift = WIND.lift * rate * (this.limp ? WIND.limp : 1);
        const turns = Math.round(torso.angle / (Math.PI * 2)) * Math.PI * 2; // 体が何回転していても、上は画面の上
        const t = this.time / 1000;
        Object.entries(WIND.arms).forEach(([name, angle], i) => {
            const joint = this.joints.find((j) => j.child === this.parts[name]);
            if (!joint) return;
            const { a, b, min, max } = joint;
            const gap = clamp(turns + angle, a.angle + min, a.angle + max) - b.angle;
            const shake = (Math.sin(t * 31 + i * 1.9) + Math.sin(t * 47 + i * 4.3) * 0.6) * (name.startsWith('fore') ? 1 : 0.45);
            this.twist(name, clamp(gap, -1.5, 1.5) * lift - b.angularVelocity * 0.12 * rate + shake * WIND.flutter * rate);
        });
    }

    twist(name, w) {
        const { body, loose } = this.parts[name];
        if (loose) return;
        this.Body.setAngularVelocity(body, body.angularVelocity + w);
    }

    push(vx, vy) {
        for (const { body } of this.list) this.Body.setVelocity(body, { x: body.velocity.x + vx, y: body.velocity.y + vy });
    }

    /** トゲに当たった。当たったパーツを強く弾き、全身の力を抜く */
    hit(part, nx, power) {
        this.limp = PHYSICS.limpTime;
        this.setFace('dead', 600);
        const v = part.body.velocity;
        this.Body.setVelocity(part.body, { x: v.x + nx * power * 5, y: v.y - power * 3 });
        this.push(nx * PHYSICS.kick * power, -power * 2.4);
        for (const p of this.list) this.twist(p.name, this.rnd.between(-0.2, 0.2) * power);
        this.twist('torso', nx * this.rnd.between(0.05, 0.16) * power);
    }

    /** 遠く離れた、外れたパーツを片付ける。床に落ちているものは残す */
    discard(top, bottom) {
        const far = this.loose.filter(({ body: { position: { y } } }) => y < top || (y > bottom && y < FLOOR_Y - 100));
        if (!far.length) return;
        const { world } = this.scene.matter;
        this.joints = this.joints.filter((j) => {
            const cut = far.includes(j.parent) || far.includes(j.child);
            if (cut) world.removeConstraint(j.link);
            return !cut;
        });
        for (const p of far) {
            world.remove(p.body);
            p.view.setVisible(false);
            p.gone = true;
        }
        this.loose = this.loose.filter((p) => !p.gone);
    }

    all() {
        return this.loose.length ? [...this.list, ...this.loose] : this.list;
    }

    /**
     * 当たったパーツの関節を傷める。限界を超えていて allowed なら外し、外れた関節を返す。
     * 手足は、先（ひじ・ひざ）→ 付け根の順に外れる。
     */
    wear(part, power, allowed) {
        const { y } = this;
        const joint = this.weakest(part);
        if (!joint) return null;
        joint.damage += power;
        const kind = this.kindOf(joint);
        const [need, from] = { limb: [BREAK.limb, 0], head: [BREAK.head, BREAK.headFrom], waist: [BREAK.limb, BREAK.waistFrom] }[kind];
        if (!allowed || y < from || joint.damage < need || (kind === 'head' && this.keepHead)) return null;
        this.sever(joint);
        return { joint, kind };
    }

    /** 刺さった瞬間に、決まった場所を外す。もうなければ、残っている手足のどれかにする */
    burst(kind) {
        const limbs = this.joints.filter((j) => this.kindOf(j) === 'limb');
        const joint = (kind === 'waist' && this.joints.find((j) => j.child === this.parts.pelvis)) || limbs[Math.floor(this.rnd.next() * limbs.length)];
        if (!joint) return null;
        this.sever(joint);
        return { joint, kind: this.kindOf(joint) };
    }

    /** 胸を点に引き寄せて留める。以後はこの 1 点だけで支えられ、重力でぶら下がる */
    hang({ x, y }) {
        const { body } = this.parts.torso;
        this.setMask(WALL);
        this.slip = 0;
        this.length = Math.hypot(body.position.x - x, body.position.y - y);
        this.hook = this.scene.matter.add.worldConstraint(body, this.length, 0.6, { pointA: { x, y }, pointB: { x: 0, y: 0 }, damping: 0.1 });
    }

    kindOf({ child }) {
        return { head: 'head', pelvis: 'waist' }[child.name] ?? 'limb';
    }

    weakest(part) {
        const into = (child) => this.joints.find((j) => j.child === child);
        const below = this.joints.find((j) => j.parent === part);
        if (part.name === 'head') return into(part);
        if (/^(torso|pelvis)$/.test(part.name)) {
            // 胴体に当たったときは、深いところなら腰、それ以外は残っている手足のどれか
            const waist = into(this.parts.pelvis);
            if (waist && this.y > BREAK.waistFrom) return waist;
            const limbs = this.joints.filter((j) => this.kindOf(j) === 'limb' && !this.joints.some((k) => k.parent === j.child));
            return limbs[Math.floor(this.rnd.next() * limbs.length)];
        }
        return below ?? into(part);
    }

    /** 関節を外し、その先のパーツをまとめて独立させる */
    sever(joint) {
        this.scene.matter.world.removeConstraint(joint.link);
        this.joints = this.joints.filter((j) => j !== joint);
        const gone = [joint.child];
        for (const p of gone) for (const j of this.joints) if (j.parent === p) gone.push(j.child);
        this.list = this.list.filter((p) => !gone.includes(p));
        this.loose.push(...gone);
        const { x, y } = joint.a.position;
        const out = Math.sign(joint.b.position.x - x) || this.rnd.sign();
        const speed = BREAK.fly * this.rnd.between(0.7, 1.2);
        const spin = this.rnd.between(0.15, 0.4) * this.rnd.sign();
        const fall = PHYSICS.maxFall * this.rnd.between(0.82, 1.08); // 近くを一緒に落ちて見えるようにする
        for (const p of gone) {
            p.loose = true;
            p.fall = fall;
            const v = p.body.velocity;
            this.Body.setVelocity(p.body, { x: v.x + out * speed, y: v.y - (joint.b.position.y < y ? 1 : 0.5) * speed });
            this.Body.setAngularVelocity(p.body, spin);
        }
    }

    /** 引っかかったとき、しばらくすり抜けさせる */
    slipOut(dir) {
        this.slip = PHYSICS.slipTime;
        this.setMask(WALL);
        this.push(dir * 2.5, 1);
    }

    setMask(mask) {
        for (const { body, loose } of this.all()) if (!loose || mask !== WALL) body.collisionFilter.mask = mask;
    }

    /** 速さの上限。関節がちぎれて見えたり、トゲをすり抜けたりするのを防ぐ */
    afterStep() {
        const core = this.parts.torso.body;
        const vy = clamp(core.velocity.y, -12, PHYSICS.maxFall);
        const vx = clamp(core.velocity.x, -8, 8);
        for (const { body } of this.list) {
            const rx = clamp(body.velocity.x - core.velocity.x, -PHYSICS.maxLimb, PHYSICS.maxLimb);
            const ry = clamp(body.velocity.y - core.velocity.y, -PHYSICS.maxLimb, PHYSICS.maxLimb);
            if (body.velocity.x !== vx + rx || body.velocity.y !== vy + ry) this.Body.setVelocity(body, { x: vx + rx, y: vy + ry });
            if (Math.abs(body.angularVelocity) > PHYSICS.maxSpin) this.Body.setAngularVelocity(body, Math.sign(body.angularVelocity) * PHYSICS.maxSpin);
        }
        for (const { body, fall } of this.loose) {
            const { x, y } = body.velocity;
            if (y > fall || Math.abs(x) > 11) this.Body.setVelocity(body, { x: clamp(x, -11, 11), y: Math.min(y, fall) });
        }
    }

    /** 物理 step の間を補間して描く */
    render(t) {
        for (const { body, view, from } of this.all()) {
            view.setPosition(from.x + (body.position.x - from.x) * t, from.y + (body.position.y - from.y) * t);
            view.rotation = from.angle + (body.angle - from.angle) * t;
        }
    }
}
