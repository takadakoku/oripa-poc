import { ART_RES } from '../characters.js';
import { artOf, buildBody, CANOPY, JOINTS, ORIGIN, PARTS, PLATES, SIZE } from '../body.js';
import { AIR_DRAG, BREAK, CROUCH_DEPTH, PHYSICS, WIND } from '../config.js';
import { chuteSpeed, EQUIPMENT } from '../equipment.js';
import { bakeGear, GEAR_ORIGIN } from '../gearArt.js';
import { drawRopes, gearOrigin } from './figure.js';

export const HERO = 0x0002;
export const WALL = 0x0004;
export const TRAP = 0x0008; // トゲと台。引っかかりを外すときだけ、すり抜けさせる

const FAR = 0xc2bcc4; // 奥の手足を少し暗くする
const REST = Object.fromEntries(PARTS.map(([name, , x, y]) => [name, { x, y }]));

const turn = ({ x, y }, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** 落ちる人。頭・胸・骨盤・手足（各 2 節）が別々の剛体で、角度制限つきの関節でつながっている */
export default class Ragdoll {
    constructor(scene, x, y, rnd, look, equipment = 'none') {
        this.look = look;
        this.equipment = equipment;
        this.spec = EQUIPMENT[equipment];
        bakeGear(scene, equipment, look);
        const shape = buildBody(equipment);
        this.scene = scene;
        this.rnd = rnd;
        this.Body = scene.matter.body;
        this.time = 0;
        this.limp = 0;
        this.slip = 0;
        this.faceTime = 0;
        this.falling = false;
        this.fallCap = PHYSICS.maxFall; // 今の落下速度の上限
        this.ghost = false; // 触れてよい深さに来るまで、トゲをすり抜けさせる
        this.overlays = []; // 体のパーツに重ねる絵（鎧、背負い袋）
        const { add } = scene.matter;
        this.parts = {};
        for (const [i, [name, art, ...box]] of PARTS.entries()) {
            const [w, h] = box.slice(2).map((v) => v * SIZE);
            const at = shape.at[name];
            const [dx, dy] = [at.x * SIZE, at.y * SIZE];
            const opts = {
                density: /torso|pelvis/.test(name) ? 0.003 : 0.0018,
                friction: 0.04,
                frictionAir: AIR_DRAG,
                restitution: 0.25,
                collisionFilter: { group: -1, category: HERO, mask: WALL | TRAP },
            };
            const body = h ? add.rectangle(x + dx, y + dy, w, h, { ...opts, chamfer: { radius: w * 0.45 } }) : add.circle(x + dx, y + dy, w, opts);
            body.label = 'hero';
            if (at.angle) this.Body.setAngle(body, at.angle);
            const view = scene.add.image(x + dx, y + dy, artOf(art, look, equipment))
                .setOrigin(...ORIGIN[art]).setScale(SIZE / ART_RES).setDepth(50 + i);
            if (name.endsWith('L')) view.setTint(FAR);
            this.parts[name] = { name, body, view, from: { x: body.position.x, y: body.position.y, angle: at.angle }, cooldown: 0, half: h ? [w / 2, h / 2] : [w, w] };
            body.plugin.part = this.parts[name];
        }
        this.list = Object.values(this.parts); // 体につながっているパーツ
        this.loose = []; // 外れたパーツ
        this.joints = JOINTS.map(([parent, child, ox, oy, min, max]) => {
            const [jx, jy] = [ox * SIZE, oy * SIZE];
            const a = this.parts[parent].body;
            const b = this.parts[child].body;
            const ends = [parent, child].map((n) => ({ x: jx - REST[n].x * SIZE, y: jy - REST[n].y * SIZE })); // 剛体から見た、関節の位置
            const link = add.constraint(a, b, 0, 0.9, { pointA: turn(ends[0], a.angle), pointB: turn(ends[1], b.angle), damping: 0.1 });
            return { parent: this.parts[parent], child: this.parts[child], a, b, min, max, link, damage: 0, ends };
        });
        this.addGear(shape, x, y);
        // 開始前に立たせておく支え
        this.pins = [['torso', 0, -15], ['torso', 0, 15]].map(([n, px, py]) => {
            const { body } = this.parts[n];
            return this.pin(body, turn({ x: px, y: py }, body.angle));
        });
        this.pinY = this.pins.map((p) => p.pointA.y);
    }

    pin(body, at) {
        return this.scene.matter.add.worldConstraint(body, 0, 0.8, { pointA: { x: body.position.x + at.x, y: body.position.y + at.y }, pointB: at });
    }

    // --- 装備 -----------------------------------------------------------------

    /** 乗り物・竹馬を、体と同じように関節でつなぐ。鎧と背負い袋は、体のパーツに絵を重ねる */
    addGear({ parts, joints, grips }, x, y) {
        const { add } = this.scene.matter;
        for (const p of parts) this.addGearPart(p, x + p.x * SIZE, y + p.y * SIZE, p.name.startsWith('stilt') ? 0.0006 : 0.0009);
        for (const j of joints) this.linkGear(this.parts[j.parent], this.parts[j.child], { x: x + j.x * SIZE, y: y + j.y * SIZE }, j.min, j.max);
        // 手はハンドル、足はペダルに
        this.grips = grips.map(({ part, to, x: gx, y: gy }) => {
            const [a, b] = [this.parts[part], this.parts[to]];
            const at = ({ body: { position } }) => ({ x: x + gx * SIZE - position.x, y: y + gy * SIZE - position.y });
            return { part: a, to: b, link: add.constraint(a.body, b.body, 0, 0.4, { pointA: at(a), pointB: at(b), damping: 0.1 }) };
        });
        if (this.spec.armorEnabled) this.plates = PLATES.map(([id, on, art, w, h]) => ({ id, art, size: [w * SIZE, h * SIZE], ...this.overlay(on, `armor/${art}`) }));
        if (this.equipment === 'parachute') this.pack = this.overlay('torso', 'gear/pack', -0.5);
    }

    addGearPart({ name, art, w, h, r, z, need, offset, broken }, x, y, density, sensor = false) {
        const { matter, add } = this.scene;
        const opts = { density, friction: 0.04, frictionAir: AIR_DRAG, restitution: 0.3, isSensor: sensor, collisionFilter: { group: -1, category: HERO, mask: this.mask } };
        const body = r ? matter.add.circle(x, y, r * SIZE, opts) : matter.add.rectangle(x, y, w * SIZE, h * SIZE, opts);
        body.label = 'hero';
        const view = add.image(x, y, art).setOrigin(...gearOrigin(this.scene, { art, offset })).setScale(SIZE / ART_RES).setDepth(50 + z);
        if (name.endsWith('L')) view.setTint(FAR);
        const part = { name, gear: true, need, broken, body, view, from: { x, y, angle: 0 }, cooldown: 0, half: r ? [r * SIZE, r * SIZE] : [(w * SIZE) / 2, (h * SIZE) / 2] };
        body.plugin.part = this.parts[name] = part;
        this.list.push(part);
        return part;
    }

    linkGear(parent, child, at, min, max) {
        const [a, b] = [parent.body, child.body];
        const from = ({ position, angle }) => turn({ x: at.x - position.x, y: at.y - position.y }, -angle);
        const ends = [from(a), from(b)];
        const link = this.scene.matter.add.constraint(a, b, 0, 0.9, { pointA: turn(ends[0], a.angle), pointB: turn(ends[1], b.angle), damping: 0.1 });
        this.joints.push({ parent, child, a, b, min, max, link, damage: 0, ends });
    }

    overlay(on, key, lift = 0.5) {
        const part = this.parts[on];
        const view = this.scene.add.image(0, 0, key).setOrigin(...GEAR_ORIGIN[key]).setScale(SIZE / ART_RES).setDepth(part.view.depth + lift);
        if (on.endsWith('L')) view.setTint(FAR);
        const item = { on: part, view };
        this.overlays.push(item);
        return item;
    }

    /** 乗り物に、手や足を付けたままか */
    held(name) {
        return this.grips.some((g) => g.part.name === name);
    }

    release(test) {
        this.grips = this.grips.filter((g) => {
            if (!test(g)) return true;
            this.scene.matter.world.removeConstraint(g.link);
            return false;
        });
    }

    /** 背中の、ひもの付け根 */
    get back() {
        const { position, angle } = this.parts.torso.body;
        const at = turn({ x: CANOPY.back[0] * SIZE, y: CANOPY.back[1] * SIZE }, angle);
        return { x: position.x + at.x, y: position.y + at.y };
    }

    /** 傘を開く。トゲとの接触は拾うが、体を押し引きはしない（落下速度は fallCap で決める） */
    openChute() {
        const { torso } = this.parts;
        const { x, y } = this.back;
        this.canopy = this.addGearPart({ ...CANOPY, z: -1, need: 1 }, x, y - 20, 0.0002, true);
        this.canopy.sail = true;
        this.joints.push({ parent: torso, child: this.canopy, a: torso.body, b: this.canopy.body, min: -Infinity, max: Infinity, link: null, damage: 0, ends: [{ x: 0, y: 0 }, { x: 0, y: 0 }] });
        this.ropes = this.scene.add.graphics().setDepth(48.5);
        this.chute = 0; // 開いてからの step 数
        this.swing = { angle: 0, speed: 0 };
    }

    /** 傘は体の真上に留まろうとし、体が横へ動くと振り子のように遅れて付いてくる */
    sail() {
        const { canopy, swing } = this;
        if (!canopy || canopy.loose) {
            // 外れたら、通常の速さに戻す
            this.fallCap = Math.min(PHYSICS.maxFall, this.fallCap + 0.2);
            return;
        }
        this.chute++;
        this.fallCap = PHYSICS.maxFall * chuteSpeed(this.chute, this.spec.fallSpeedMultiplier);
        const { velocity } = this.parts.torso.body;
        const lean = clamp(-velocity.x * 0.07, -0.4, 0.4) + Math.sin(this.time / 380) * 0.06;
        swing.speed = swing.speed * 0.9 + (lean - swing.angle) * 0.02;
        swing.angle += swing.speed;
        const length = (CANOPY.back[1] - CANOPY.y) * SIZE * Math.min(1, 0.2 + this.chute / 12);
        const { x, y } = this.back;
        this.Body.setPosition(canopy.body, { x: x + Math.sin(swing.angle) * length, y: y - Math.cos(swing.angle) * length });
        this.Body.setAngle(canopy.body, swing.angle);
        this.Body.setVelocity(canopy.body, velocity);
        this.Body.setAngularVelocity(canopy.body, 0);
    }

    /** 傘にトゲが当たった。1 回目は破れ、傷が need を超えると外れる */
    ripChute(power) {
        const joint = this.joints.find((j) => j.child === this.canopy);
        if (!joint || !this.spec.canBeDamaged) return null;
        joint.damage += Math.max(0.5, power);
        this.canopy.view.setTexture('gear/canopy_torn');
        if (joint.damage < this.canopy.need) return null;
        this.sever(joint);
        Object.assign(this.canopy, { fall: PHYSICS.maxFall * 0.35 }); // 軽いので、上に置いていかれる
        return joint;
    }

    /** n 回目に耐えた。決まった装甲を独立した剛体にして飛ばし、残りにひびを入れる。外れた装甲を返す */
    breakArmor(n, nx) {
        const ids = this.spec.armorBreaks[n - 1] ?? [];
        const off = this.plates.filter((p) => ids.includes(p.id));
        this.plates = this.plates.filter((p) => !off.includes(p));
        off.forEach((p) => this.dropPlate(p, nx));
        for (const p of this.plates) p.view.setTexture(`armor/${p.art}_crack`);
        return off;
    }

    dropPlate({ id, view, on, size: [w, h] }, nx) {
        this.overlays = this.overlays.filter((o) => o.view !== view);
        const { position: { x, y }, angle, velocity } = on.body;
        const body = this.scene.matter.add.rectangle(x, y, w, h, { density: 0.002, friction: 0.05, frictionAir: AIR_DRAG, restitution: 0.45, collisionFilter: { group: -1, category: HERO, mask: WALL | TRAP } });
        this.Body.setAngle(body, angle);
        this.Body.setVelocity(body, { x: velocity.x * 0.4 + nx * this.rnd.between(-2, 7), y: velocity.y - this.rnd.between(3, 9) });
        this.Body.setAngularVelocity(body, this.rnd.between(-0.35, 0.35));
        view.setTexture(`${view.texture.key.replace('_crack', '')}_crack`).setDepth(68);
        body.plugin.part = { name: id, gear: true, loose: true, body, view, from: { x, y, angle }, cooldown: 60, fall: PHYSICS.maxFall * this.rnd.between(0.8, 1.05) };
        this.loose.push(body.plugin.part);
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
        const ride = this.joints.some((j) => j.child.gear); // 乗り物の上では、軽く沈むだけ
        this.pins.forEach((p, i) => (p.pointA.y = this.pinY[i] + k * CROUCH_DEPTH * (ride ? 0.2 : 1)));
        if (k && !ride) this.pose({ thighL: -0.72 * k, thighR: -0.66 * k, shinL: 0.7 * k, shinR: 0.64 * k, upperArmL: 0.9 * k, upperArmR: 0.8 * k, foreArmL: 0.5 * k, foreArmR: 0.4 * k });
    }

    jump(vx, vy) {
        this.pins.forEach((p) => this.scene.matter.world.removeConstraint(p));
        this.pins = [];
        for (const { body } of this.list) this.Body.setVelocity(body, { x: vx, y: vy });
    }

    /** 跳んでいる間の姿勢。はじめは体を伸ばし、その後は脚を前後に開く。腕は振り上げたまま */
    leap(step) {
        const legs = step < 9 ? { thighL: 0.1, thighR: 0.05, shinL: 0.25, shinR: 0.15 } : { thighL: 0.35, thighR: -0.95, shinL: 0.95, shinR: -0.1 };
        if (this.held('foreArmL')) return;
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
        if (this.slip > 0) this.slip -= dt;
        this.setMask(this.mask);
        if (this.falling && this.equipment === 'parachute') this.sail();
        if (this.faceTime > 0 && (this.faceTime -= dt) <= 0) this.setFace(resting ? 'dead' : 'scream');
        for (const j of this.joints) if (j.link) this.limit(j);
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
        ['upperArmL', 'upperArmR', 'thighL', 'thighR'].forEach((n, i) => (i > 1 ? !this.held(n.replace('thigh', 'shin')) : this.hook) && this.twist(n, Math.sin(t * (i < 2 ? 17 : 11) + i * 2.1) * (i < 2 ? 0.085 : 0.05)));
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
            if (!joint || this.held(name.replace('upper', 'fore'))) return;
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
        this.release((g) => g.part.name.startsWith('shin')); // 足がペダルから離れる
        this.limp = PHYSICS.limpTime;
        this.setFace('dead', 600);
        const v = part.body.velocity;
        this.Body.setVelocity(part.body, { x: v.x + nx * power * 5, y: v.y - power * 3 });
        this.push(nx * PHYSICS.kick * power, -power * 2.4);
        for (const p of this.list) this.twist(p.name, this.rnd.between(-0.2, 0.2) * power);
        this.twist('torso', nx * this.rnd.between(0.05, 0.16) * power);
    }

    /** 遠く離れた、外れたパーツを片付ける */
    discard(top, bottom) {
        const far = this.loose.filter(({ body: { position: { y } } }) => y < top || y > bottom);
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
    wear(part, power, allowed, gearAllowed) {
        const { y } = this;
        const joint = this.weakest(part);
        if (!joint) return null;
        joint.damage += power;
        const kind = this.kindOf(joint);
        if (kind === 'gear') {
            if (!gearAllowed || joint.damage < joint.child.need) return null;
            this.sever(joint);
            return { joint, kind };
        }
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
        this.slip = 0;
        this.length = Math.hypot(body.position.x - x, body.position.y - y);
        this.hook = this.scene.matter.add.worldConstraint(body, this.length, 0.6, { pointA: { x, y }, pointB: { x: 0, y: 0 }, damping: 0.1 });
    }

    kindOf({ child }) {
        if (child.gear) return 'gear';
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
        if (joint.link) this.scene.matter.world.removeConstraint(joint.link);
        this.joints = this.joints.filter((j) => j !== joint);
        const gone = [joint.child];
        for (const p of gone) for (const j of this.joints) if (j.parent === p) gone.push(j.child);
        this.list = this.list.filter((p) => !gone.includes(p));
        this.loose.push(...gone);
        this.release(({ part, to }) => gone.includes(part) !== gone.includes(to));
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
            p.body.collisionFilter.mask = WALL | TRAP;
        }
    }

    /** 引っかかったとき、しばらくすり抜けさせる */
    slipOut(dir) {
        this.slip = PHYSICS.slipTime;
        this.push(dir * 2.5, 1);
    }

    /** 体がぶつかる相手。刺さった後と、引っかかりを外す間と、まだ触れてはいけない深さでは、トゲをすり抜ける */
    get mask() {
        return this.hook || this.slip > 0 || this.ghost ? WALL : WALL | TRAP;
    }

    setMask(mask) {
        for (const { body } of this.list) body.collisionFilter.mask = mask;
    }

    /** 速さの上限。関節がちぎれて見えたり、トゲをすり抜けたりするのを防ぐ */
    afterStep() {
        const core = this.parts.torso.body;
        const vy = clamp(core.velocity.y, -12, this.fallCap);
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
        for (const { on, view } of this.overlays) view.setPosition(on.view.x, on.view.y).setRotation(on.view.rotation).setVisible(on.view.visible);
        if (this.ropes) this.renderChute();
    }

    /** 傘が開く動きと、風でふくらんだり縮んだりする揺れ */
    renderChute() {
        const { canopy, ropes } = this;
        ropes.clear();
        if (canopy.gone) return;
        const k = Math.min(1, this.chute / 16);
        const open = k < 1 ? 0.15 + 0.85 * k + Math.sin(k * Math.PI) * 0.22 : 1 + Math.sin(this.time / 95) * 0.03 + Math.sin(this.time / 41) * 0.012;
        const size = SIZE / ART_RES;
        canopy.view.setScale(size * open, size * (k < 1 ? 1.5 - 0.5 * k : 2 - open));
        if (canopy.loose) return;
        const { x, y, rotation } = this.parts.torso.view;
        const back = turn({ x: CANOPY.back[0] * SIZE, y: CANOPY.back[1] * SIZE }, rotation);
        drawRopes(ropes, { x: x + back.x, y: y + back.y }, { x: canopy.view.x, y: canopy.view.y, angle: canopy.view.rotation }, SIZE, open);
    }
}
