import { CHARACTERS } from '../config/characterConfig.js';
import { LOOSE, MOTION, PHYSICS, TIMING } from '../config/gameConfig.js';
import { artBox } from '../graphics/characterArt.js';
import BodyPart from '../objects/BodyPart.js';

const FAR = 0xc2bcc4; // 奥側の手足を暗くする色
const ARM = { upper: 19, lower: 18, w: 7 };
const LEG = { upper: 27, lower: 26, w: 9.5 };
// weight は、剛体の大きさを変えても重さが変わらないようにする補正
const HEAD = { r: 9.5, weight: (16 / 9.5) ** 2 };
const CHEST = { w: 14, h: 26 };
const PELVIS = { w: 13, h: 13 };
const TRUNK_WEIGHT = (22 * 38) / (CHEST.w * CHEST.h + PELVIS.w * PELVIS.h);
const NECK = [0, -14];
const HEAD_NECK = [0, 11];
const SHOULDER = [-0.5, -9];
const WAIST = [0, 11]; // 胸から見た位置
const PELVIS_WAIST = [0, -5]; // 骨盤から見た位置
const HIP = [0, 4];
/** 胸の中心から股関節まで */
const TRUNK = [WAIST[0] - PELVIS_WAIST[0] + HIP[0], WAIST[1] - PELVIS_WAIST[1] + HIP[1]];

/** 関節の可動域(度)。親に対する角度で、マイナスが前（右）に曲がる向き。肘・膝は逆に曲がらない */
const RANGE = {
    neck: [-20, 20],
    waist: [-5, 5],
    shoulder: [-180, 60],
    elbow: [-160, 0],
    hip: [-150, 10],
    knee: [0, 150],
};
const rad = (deg) => (deg * Math.PI) / 180;

const LOWER_BODY = ['vehicle', 'legL', 'legR']; // 骨盤（部位名は torso）も、腰からちぎれるときは一緒に離れる

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rotate = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** 角度 a の手足（0 = 真下）の、付け根から先端へのベクトル */
const along = (a, len) => [-Math.sin(a) * len, Math.cos(a) * len];

/** 付け根 from から to に届くように、ひじ・ひざを曲げた 2 本の角度を求める */
function reach(from, to, l1, l2, bend) {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1, l1 + l2 - 0.5);
    const upper = Math.atan2(-dx, dy) + bend * Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
    const [ex, ey] = along(upper, l1);
    return [upper, Math.atan2(-(dx - ex), dy - ey)];
}

/**
 * 乗り物に乗ったラグドール。体のパーツは胴体を根とした関節の木、乗り物は車体を根とした木で、
 * 2 つを「留め具」（座席・足・手）でつなぐ。種類ごとの違いは characterConfig.js とサブクラスの animate() にある。
 */
export default class CharacterBase {
    /** (x, footY) は一番低い部分の中央。rng は 0〜1 を返す乱数 */
    constructor(scene, id, { x, footY, rng }) {
        this.scene = scene;
        this.id = id;
        this.config = CHARACTERS[id];
        this.rng = rng;
        this.Body = scene.matter.body;
        this.limp = 0;
        this.ghostTime = 0;
        this.time = 0;
        this.detached = 0; // 体から外れた回数
        this.loose = []; // 分離したパーツのまとまり

        const pose = this.solvePose();
        const oy = footY - pose.bottom;
        this.parts = {};
        for (const spec of this.specs(pose)) {
            const p = pose.at[spec.name];
            this.parts[spec.name] = new BodyPart(scene, id, spec, { x: x + p.x, y: oy + p.y, angle: p.angle }, spec.density);
        }
        this.list = Object.values(this.parts); // つながっているパーツ
        this.torso = this.parts.torso;
        this.joints = this.jointSpecs(pose).map((j) => this.connect(j));
        this.mounts = this.mountSpecs().map((m) => this.connect(m));
        // 上体と車体の向きを保つ力。関節そのものは留め具が担う
        const torso = this.torso.body;
        const frame = this.parts.frame.body;
        this.balance = { a: torso, b: frame, rest: -this.config.lean, range: [-0.35, 0.35] };
        this.weigh();
        // 開始前は胴体を 2 点で支えて立たせておく。頭と手足は物理のまま揺れる
        this.pins = [-10, 10].map((dy) => {
            const [px, py] = rotate([0, dy], this.config.lean);
            return scene.matter.add.worldConstraint(torso, 0, 0.6, {
                pointA: { x: torso.position.x + px, y: torso.position.y + py }, pointB: { x: px, y: py },
            });
        });
    }

    // --- 組み立て -------------------------------------------------------------

    /** 乗り物の座標（腰・手・足の位置）から、全パーツの位置と角度を求める。原点は乗り物の原点 */
    solvePose() {
        const { lean, vehicle, pose = {} } = this.config;
        const at = { frame: { x: 0, y: 0, angle: 0 } };
        const put = (name, from, angle, len) => {
            const [dx, dy] = along(angle, len);
            at[name] = { x: from[0] + dx / 2, y: from[1] + dy / 2, angle };
            return [from[0] + dx, from[1] + dy];
        };
        const hip = rotate(TRUNK, lean);
        const torso = [vehicle.hip[0] - hip[0], vehicle.hip[1] - hip[1]];
        at.torso = { x: torso[0], y: torso[1], angle: lean };
        const onTorso = (p) => {
            const [dx, dy] = rotate(p, lean);
            return [torso[0] + dx, torso[1] + dy];
        };
        const waist = onTorso(WAIST);
        const down = rotate(PELVIS_WAIST, lean);
        at.pelvis = { x: waist[0] - down[0], y: waist[1] - down[1], angle: lean };
        const neck = onTorso(NECK);
        at.head = { x: neck[0] - HEAD_NECK[0], y: neck[1] - HEAD_NECK[1], angle: 0 };
        ['L', 'R'].forEach((side, i) => {
            const shoulder = onTorso(SHOULDER);
            const arm = vehicle.hands ? reach(shoulder, vehicle.hands[i], ARM.upper, ARM.lower, 1) : pose[`arm${side}`];
            put(`armLower${side}`, put(`armUpper${side}`, shoulder, arm[0], ARM.upper), arm[1], ARM.lower);
            const leg = reach(vehicle.hip, vehicle.feet[i], LEG.upper, LEG.lower, -1);
            put(`legLower${side}`, put(`legUpper${side}`, vehicle.hip, leg[0], LEG.upper), leg[1], LEG.lower);
        });
        let bottom = 0;
        for (const [name, w] of Object.entries(vehicle.wheels)) {
            at[name] = { x: w.x, y: w.y, angle: 0 };
            bottom = Math.max(bottom, w.y + w.r);
        }
        return { at, bottom };
    }

    specs() {
        const { density, vehicle } = this.config;
        const part = (name, art, unit, z, shape, extra) => ({ name, art, unit, z, density, box: artBox(art), ...shape, ...extra });
        const limb = (len, w) => ({ size: [w, len + w * 0.7] });
        const list = [
            // 頭は胸より奥に置き、えりで首を隠す
            part('torso', 'torso', 'torso', 4, { size: [CHEST.w, CHEST.h] }, { density: density * TRUNK_WEIGHT }),
            part('pelvis', 'pelvis', 'torso', 3.9, { size: [PELVIS.w, PELVIS.h] }, { density: density * TRUNK_WEIGHT }),
            part('head', 'head', 'head', 3.8, { r: HEAD.r }, { density: density * HEAD.weight }),
        ];
        for (const [side, arm, leg, shade] of [['L', 1, 2, FAR], ['R', 7, 5, null]]) {
            list.push(
                part(`armUpper${side}`, 'armUpper', `arm${side}`, arm, limb(ARM.upper, ARM.w), { shade }),
                part(`armLower${side}`, 'armLower', `arm${side}`, arm + 0.2, limb(ARM.lower, ARM.w), { shade }),
                part(`legUpper${side}`, 'legUpper', `leg${side}`, leg, limb(LEG.upper, LEG.w), { shade }),
                part(`legLower${side}`, 'legLower', `leg${side}`, leg - 0.2, limb(LEG.lower, LEG.w), { shade }),
            );
        }
        list.push(part('frame', 'frame', 'vehicle', 3, { hull: vehicle.hull, density: vehicle.density }));
        for (const [name, w] of Object.entries(vehicle.wheels)) {
            list.push({ name, art: name, unit: name, z: w.z, r: w.r, density: vehicle.density, box: artBox(name, w.r) });
        }
        return list;
    }

    /** a / b は親・子それぞれの基準点から見た関節の位置、rest は自然な角度、range は可動域 */
    jointSpecs({ at }) {
        const rest = (parent, child) => wrap(at[child].angle - at[parent].angle);
        // 可動域は、自然な角度からの差に直しておく。元の姿勢が範囲の外なら、その角度までは許す
        const joint = (parent, child, a, b, limit) => {
            const r = rest(parent, child);
            return { parent, child, a, b, rest: r, range: [Math.min(0, rad(RANGE[limit][0]) - r), Math.max(0, rad(RANGE[limit][1]) - r)] };
        };
        const list = [
            joint('torso', 'head', NECK, HEAD_NECK, 'neck'),
            joint('torso', 'pelvis', WAIST, PELVIS_WAIST, 'waist'),
        ];
        for (const s of ['L', 'R']) {
            list.push(
                joint('torso', `armUpper${s}`, SHOULDER, [0, -ARM.upper / 2], 'shoulder'),
                joint(`armUpper${s}`, `armLower${s}`, [0, ARM.upper / 2], [0, -ARM.lower / 2], 'elbow'),
                joint('pelvis', `legUpper${s}`, HIP, [0, -LEG.upper / 2], 'hip'),
                joint(`legUpper${s}`, `legLower${s}`, [0, LEG.upper / 2], [0, -LEG.lower / 2], 'knee'),
            );
        }
        for (const [name, w] of Object.entries(this.config.vehicle.wheels)) {
            list.push({ parent: 'frame', child: name, a: [w.x, w.y], b: [0, 0] }); // range なし = 自由に回る
        }
        return list;
    }

    /** 体と乗り物の留め具。hold のものがすべて外れると、乗り物も離れる */
    mountSpecs() {
        const { hip, hands, feet, mount } = this.config.vehicle;
        const list = [];
        if (mount === 'seat') list.push({ parent: 'frame', child: 'pelvis', a: hip, b: HIP, hold: true });
        ['L', 'R'].forEach((s, i) => {
            list.push({ parent: 'frame', child: `legLower${s}`, a: feet[i], b: [0, LEG.lower / 2], hold: mount === 'feet' });
            if (hands) list.push({ parent: 'frame', child: `armLower${s}`, a: hands[i], b: [0, ARM.lower / 2], hold: false });
        });
        return list;
    }

    connect(j) {
        const pa = this.parts[j.parent];
        const pb = this.parts[j.child];
        // Matter の接続点は「剛体が今の角度のときの、重心からのずれ」で渡す
        const at = (p, [x, y]) => {
            const [rx, ry] = rotate([x - p.center.x, y - p.center.y], p.body.angle);
            return { x: rx, y: ry };
        };
        const link = this.scene.matter.add.constraint(pa.body, pb.body, 0, PHYSICS.jointStiffness, {
            pointA: at(pa, j.a), pointB: at(pb, j.b), damping: 0.1,
        });
        return { ...j, a: pa.body, b: pb.body, at: [j.a, j.b], link };
    }

    weigh() {
        this.mass = this.list.reduce((m, p) => m + p.body.mass, 0);
    }

    // --- 状態 -----------------------------------------------------------------

    get x() { return this.torso.body.position.x; }
    get y() { return this.torso.body.position.y; }

    get velocity() {
        let x = 0;
        let y = 0;
        for (const { body } of this.list) {
            x += body.velocity.x * body.mass;
            y += body.velocity.y * body.mass;
        }
        return { x: x / this.mass, y: y / this.mass };
    }

    /** つながっているパーツ全体の範囲 */
    get bounds() {
        const b = { left: Infinity, right: -Infinity, bottom: -Infinity };
        for (const { body: { bounds } } of this.list) {
            b.left = Math.min(b.left, bounds.min.x);
            b.right = Math.max(b.right, bounds.max.x);
            b.bottom = Math.max(b.bottom, bounds.max.y);
        }
        return b;
    }

    all() {
        return this.loose.length ? [...this.list, ...this.loose.flatMap((l) => l.parts)] : this.list;
    }

    isAttached(unit) {
        return this.list.some((p) => p.unit === unit);
    }

    // --- 動き -----------------------------------------------------------------

    /** 今の動きを保ったまま、全身を同じだけ加速する */
    push(dx, dy) {
        for (const { body } of this.list) this.Body.setVelocity(body, { x: body.velocity.x + dx, y: body.velocity.y + dy });
    }

    setVelocity(x, y) {
        const v = this.velocity;
        this.push(x - v.x, y - v.y);
    }

    /** 胴体を中心に、全身を一体として回す */
    spin(w) {
        const { x, y } = this;
        for (const { body } of this.list) {
            const { position: p, velocity: v } = body;
            this.Body.setVelocity(body, { x: v.x - w * (p.y - y), y: v.y + w * (p.x - x) });
            this.Body.setAngularVelocity(body, body.angularVelocity + w);
        }
    }

    /** 姿勢を起こす。amount は 0〜1、lean は目標の傾き */
    upright(amount, lean = 0) {
        if (!amount) return;
        const angle = wrap(this.torso.body.angle - this.config.lean - lean);
        this.spin(-(angle * 0.014 + this.torso.body.angularVelocity * 0.14) * amount);
    }

    beforeStep() {
        this.time += PHYSICS.step;
        this.limp = Math.max(0, this.limp - PHYSICS.step / PHYSICS.limpTime);
        for (const p of this.all()) {
            p.remember();
            p.cooldown = Math.max(0, p.cooldown - PHYSICS.step);
            p.pop = Math.max(0, p.pop - PHYSICS.step / MOTION.popTime);
        }
        if (this.ghostTime > 0) {
            this.ghostTime -= PHYSICS.step;
            if (this.ghostTime <= 0) this.list.forEach((p) => p.collide(true));
        }
        const { tone } = PHYSICS.muscle;
        for (const j of this.joints) if (j.range) this.flex(j, tone);
        if (this.balance) this.flex(this.balance, tone * 1.5);
        this.animate(this.time / 1000);
    }

    /** 関節の力。自然な角度へ弱く戻し、可動域を超えたら強く戻す。脱力中は大きく曲がる */
    flex({ a, b, rest, range }, tone) {
        const { limit, damping, limpRange } = PHYSICS.muscle;
        const firm = 1 - this.limp;
        const rel = wrap(b.angle - a.angle - rest);
        const extra = this.limp * limpRange;
        const over = rel - clamp(rel, range[0] - extra, range[1] + extra);
        const torque = -rel * tone * firm - over * limit - (b.angularVelocity - a.angularVelocity) * damping * (0.3 + 0.7 * firm);
        const share = a.inertia / (a.inertia + b.inertia);
        this.Body.setAngularVelocity(b, b.angularVelocity + torque * share);
        this.Body.setAngularVelocity(a, a.angularVelocity - torque * (1 - share));
    }

    /** 支えを外して落とす。サブクラスで落ち始めの動きを足す */
    startFall() {
        this.pins.forEach((pin) => this.scene.matter.world.removeConstraint(pin));
        this.pins = [];
    }

    /** キャラクターごとの小さな動き。サブクラスで上書きする */
    animate() {}

    /** パーツを少しだけ回す（animate 用）。つながっていないときは何もしない */
    twitch(name, w) {
        const part = this.parts[name];
        if (this.list.includes(part)) this.Body.setAngularVelocity(part.body, part.body.angularVelocity + w);
    }

    /** 全身と、体に対する手足の速度を抑える */
    limitSpeed(maxFall) {
        const v = this.velocity;
        const vx = clamp(v.x, -PHYSICS.maxSideSpeed, PHYSICS.maxSideSpeed);
        const vy = clamp(v.y, -PHYSICS.maxSideSpeed, maxFall);
        for (const { body, unit } of this.list) {
            const rx = body.velocity.x - v.x;
            const ry = body.velocity.y - v.y;
            const k = Math.min(1, PHYSICS.maxLimbSpeed / (Math.hypot(rx, ry) || 1));
            if (k < 1 || vx !== v.x || vy !== v.y) this.Body.setVelocity(body, { x: vx + rx * k, y: vy + ry * k });
            const max = unit.startsWith('wheel') ? 1.2 : PHYSICS.maxSpin;
            if (Math.abs(body.angularVelocity) > max) this.Body.setAngularVelocity(body, Math.sign(body.angularVelocity) * max);
        }
    }

    /** 引っかかりを外すため、しばらくトゲをすり抜けさせる */
    ghost() {
        this.ghostTime = TIMING.ghost;
        this.list.forEach((p) => p.collide(false));
    }

    /**
     * 胴体を点 (x, y) に引っかける。最初は今の距離のまま、hook.length を縮めると引き寄せられる。
     * 体はこの 1 点だけで支えられ、重力でぶら下がる。トゲとは以後当たらない（刺さって重なるため）。
     */
    hookTo(x, y, anchor) {
        this.ghostTime = 0;
        this.list.forEach((p) => p.collide(false));
        const { body } = this.torso;
        const [ax, ay] = rotate(anchor, body.angle);
        const distance = Math.hypot(body.position.x + ax - x, body.position.y + ay - y);
        this.hook = this.scene.matter.add.worldConstraint(body, distance, 0.5, { pointA: { x, y }, pointB: { x: ax, y: ay }, damping: 0.08 });
        return distance;
    }

    /** ひじ・ひざから先のパーツ。手足以外の部位や、すでに外れていれば undefined */
    lowerOf(unit) {
        return this.list.find((p) => p.unit === unit && p.name.includes('Lower'));
    }

    hasLower(unit) {
        return !!this.lowerOf(unit);
    }

    /** 先まで揃っている手足の数 */
    get wholeLimbs() {
        return ['armL', 'armR', 'legL', 'legR'].filter((u) => this.hasLower(u)).length;
    }

    /** 腰から下（脚・乗り物）が残っているか */
    get hasLowerBody() {
        return LOWER_BODY.some((u) => this.isAttached(u));
    }

    // --- 被弾と分離 -------------------------------------------------------------

    /** 当たったパーツを強く揺らし、全身を脱力させる */
    shake(part, nx, power) {
        this.limp = Math.max(this.limp, 0.4 + power * 0.6);
        part.pop = 1;
        this.parts.head.pop = Math.max(this.parts.head.pop, 0.6);
        const { velocity } = part.body;
        this.Body.setVelocity(part.body, { x: velocity.x + nx * (2 + power * 4), y: velocity.y - power * 2 });
        for (const p of this.list) this.Body.setAngularVelocity(p.body, p.body.angularVelocity + (this.rng() * 2 - 1) * 0.25 * (0.3 + power));
        // ひじ・ひざを、左右ばらばらの向きに大きく折る
        for (const p of this.list) if (p.name.includes('Lower')) this.Body.setAngularVelocity(p.body, p.body.angularVelocity + (this.rng() < 0.5 ? -1 : 1) * (0.15 + power * 0.25));
    }

    setFace(face) {
        this.parts.head.view.active && this.parts.head.setState(face);
    }

    /** 見た目を破損状態にする */
    markHurt(unit) {
        if (unit === 'head') return; // 表情で見せる
        for (const p of this.list) if (p.unit === unit) p.setState('hurt');
    }

    /** (x, y) にいちばん近い、条件に合うパーツ */
    nearestPart(x, y, test) {
        let best = null;
        let min = Infinity;
        for (const part of this.list) {
            const { x: px, y: py } = part.body.position;
            const d = Math.hypot(px - x, py - y);
            if (d < min && test(part)) [best, min] = [part, d];
        }
        return best;
    }

    /**
     * 部位を体から切り離し、独立した物体として飛ばす。外れた位置を返す（すでに外れていれば null）。
     * 手足は、まず先（ひじ・ひざから先）だけが外れ、次に付け根から外れる。
     * vehicle は残っている車輪ごと、torso は腰から下（脚と乗り物）がまとめて離れる。
     */
    detach(unit, nx, burst) {
        if (unit === 'torso') return this.tearWaist(nx, burst);
        const lower = this.lowerOf(unit);
        const parts = lower
            ? [lower]
            : this.list.filter((p) => p.unit === unit || (unit === 'vehicle' && p.unit.startsWith('wheel')));
        if (!parts.length) return null;
        const at = this.release(parts, nx, burst);
        this.detached++;
        this.dropVehicle(nx, burst);
        return at;
    }

    /** 腰からちぎれる。骨盤・脚・乗り物が、ひとまとまりで離れていく */
    tearWaist(nx, burst) {
        if (!this.hasLowerBody) return null;
        const at = this.release(this.list.filter((p) => p.name === 'pelvis' || LOWER_BODY.includes(p.unit) || p.unit.startsWith('wheel')), nx, burst);
        this.detached++;
        return at;
    }

    /** 体を支える留め具がすべて外れていたら、乗り物も離す */
    dropVehicle(nx, burst) {
        if (!this.isAttached('vehicle') || this.mounts.some((m) => m.hold && this.joined(m))) return;
        this.release(this.list.filter((p) => p.unit === 'vehicle' || p.unit.startsWith('wheel')), -nx * 0.4, burst * 0.6);
    }

    joined(j) {
        return [j.parent, j.child].every((n) => this.list.includes(this.parts[n]));
    }

    /** パーツのまとまりを体から外して飛ばす */
    release(parts, nx, burst) {
        const { world } = this.scene.matter;
        const inside = (j) => [j.parent, j.child].filter((n) => parts.includes(this.parts[n])).length;
        // 片側だけがこのまとまりに入っている接続（＝体とのつなぎ目）を切る
        const cut = (list) => list.filter((j) => {
            if (inside(j) !== 1) return true;
            world.removeConstraint(j.link);
            torn.push(j);
            return false;
        });
        const torn = [];
        this.joints = cut(this.joints);
        const wounds = torn.filter((j) => j.range).map((j) => this.openWound(j, parts));
        this.mounts = cut(this.mounts);

        this.list = this.list.filter((p) => !parts.includes(p));
        this.weigh();
        if (parts.includes(this.parts.frame)) this.balance = null;
        const [lo, hi] = LOOSE.speedCap;
        const links = [...this.joints, ...this.mounts].filter((j) => inside(j) === 2);
        this.loose.push({ parts, links, cap: lo + (hi - lo) * this.rng(), offscreen: 0 });

        const from = parts[0].body.position;
        const at = { x: from.x, y: from.y };
        const dx = at.x - this.x;
        const dy = at.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = LOOSE.speed * burst * (0.75 + this.rng() * 0.5);
        const vx = (nx * 0.8 + (dx / d) * 0.5) * speed;
        const vy = ((dy / d) * 0.4 - 0.6) * speed;
        const spin = (this.rng() * 2 - 1) * LOOSE.spin;
        for (const p of parts) {
            p.pop = 1;
            p.collide(true); // すり抜け中に外れても、単体ではトゲに当たるようにする
            this.Body.setVelocity(p.body, { x: vx, y: p.body.velocity.y * 0.7 + vy });
            this.Body.setAngularVelocity(p.body, spin);
        }
        if (wounds.length) this.onWound?.(wounds, at);
        return at;
    }

    /** 切れた関節の両側に傷口を付ける。body は体に残った側、lost は離れた側 */
    openWound({ parent, child, at: [a, b] }, lost) {
        const bone = child !== 'pelvis';
        const [pa, pb] = [this.parts[parent], this.parts[child]];
        const ends = [[pa, pa.addWound(a, bone)], [pb, pb.addWound(b, bone)]];
        const [inner, outer] = lost.includes(pb) ? ends : ends.reverse();
        return { body: inner, lost: outer, head: child === 'head' };
    }

    /** 分離したパーツの速度を抑え、画面外に出てしばらくしたら消す */
    updateLoose(maxFall, view) {
        for (const l of this.loose) {
            const { y } = l.parts[0].body.position;
            const visible = y > view.top - 60 && y < view.bottom + 60; // 座標が NaN のものも画面外とみなす
            l.offscreen = visible ? 0 : l.offscreen + PHYSICS.step;
            l.gone = l.offscreen > LOOSE.offscreenLife;
            if (l.gone) this.removeLoose(l);
            else for (const { body } of l.parts) {
                const { x: vx, y: vy } = body.velocity;
                const cy = clamp(vy, -12, maxFall * l.cap);
                const cx = clamp(vx, -12, 12);
                if (cx !== vx || cy !== vy) this.Body.setVelocity(body, { x: cx, y: cy });
            }
        }
        this.loose = this.loose.filter((l) => !l.gone);
    }

    removeLoose({ parts, links }) {
        const { world } = this.scene.matter;
        links.forEach((j) => world.removeConstraint(j.link));
        this.joints = this.joints.filter((j) => !links.includes(j));
        this.mounts = this.mounts.filter((j) => !links.includes(j));
        parts.forEach((p) => p.destroy(world));
    }

    /** 位置は滑らかに、体の形は MOTION.pose ごとにだけ更新して、昔のアニメのようにカクカク見せる */
    render(alpha) {
        const all = this.all();
        for (const p of all) p.render(alpha);
        const frame = `${Math.floor(this.time / MOTION.pose)}/${this.list.length}/${all.length}`;
        const fresh = frame !== this.frame;
        this.frame = frame;
        for (const parts of [this.list, ...this.loose.map((l) => l.parts)]) {
            const [anchor] = parts;
            // 先に全員の位置を読む必要があるため、基準のパーツは最後に動かす
            for (const p of [...parts.slice(1), anchor]) {
                if (fresh || !p.pose) p.holdPose(anchor);
                else p.applyPose(anchor);
                p.placeWounds();
            }
        }
    }

    /** keepViews: 物理だけ片付けて、絵はその場に残す */
    destroy({ keepViews = false } = {}) {
        const { world } = this.scene.matter;
        for (const link of [...this.joints, ...this.mounts].map((j) => j.link).concat(this.pins, this.hook ?? [])) world.removeConstraint(link);
        for (const p of this.all()) keepViews ? world.remove(p.body) : p.destroy(world);
    }
}
