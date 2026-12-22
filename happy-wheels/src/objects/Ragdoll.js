import { CHARACTER, LOOSE, PHYSICS, VIEW } from '../config/gameConfig.js';
import { PARTS, JOINTS } from '../config/ragdoll.js';

const FACE = { normal: 0, hurt: 1, dizzy: 2 };
const S = CHARACTER.scale;

/** 直立時の足の裏の高さ（深度 0m） */
export const FOOT_Y = CHARACTER.startY + 57 * S;

/** 衝突の分類。体のパーツどうしは同じ負の group なので当たらない */
export const CATEGORY = { wall: 0x0002, spike: 0x0004, body: 0x0008 };
const SOLID = CATEGORY.wall | CATEGORY.spike;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const rand = () => Math.random() * 2 - 1;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * 人型キャラクター。パーツごとの剛体を Constraint でつないだラグドール。
 * 見た目は各剛体に 1 枚ずつ付いて動くだけで、ポーズはすべて物理演算で決まる。
 */
export default class Ragdoll {
    constructor(scene, { stand = false } = {}) {
        this.scene = scene;
        this.Body = scene.matter.body;
        const x = VIEW.width / 2 + (stand ? 0 : rand() * CHARACTER.startJitterX);
        const y = CHARACTER.startY;
        this.limpFloor = 0; // ゲームオーバー後は力が戻らない
        this.limp = 0; // 1 = 完全に脱力、0 = 関節に力が入っている
        this.ghostTime = 0;

        this.parts = {};
        for (const [name, p] of Object.entries(PARTS)) this.parts[name] = this.createPart(name, p, x, y);
        this.list = Object.values(this.parts); // 胴体につながっているパーツ
        this.loose = []; // 分離した手足・頭 { parts, joints, age }
        this.torso = this.parts.torso;
        this.mass = this.list.reduce((m, p) => m + p.body.mass, 0);

        this.joints = JOINTS.map((j) => {
            const a = this.parts[j.parent].body;
            const b = this.parts[j.child].body;
            const link = scene.matter.add.constraint(a, b, 0, CHARACTER.jointStiffness, {
                pointA: { x: j.a[0] * S, y: j.a[1] * S },
                pointB: { x: j.b[0] * S, y: j.b[1] * S },
                damping: 0.1,
            });
            return { ...j, a, b, link };
        });
        // 待機中は胴体を 2 点で支えて立たせる。頭と手足は物理のまま揺れる
        if (stand) {
            for (const dy of [-13, 13]) {
                scene.matter.add.worldConstraint(this.torso.body, 0, 0.6, {
                    pointA: { x, y: y + dy * S }, pointB: { x: 0, y: dy * S },
                });
            }
        }

        if (!scene.anims.exists('head-hit')) {
            const { hurt, dizzy, normal } = FACE;
            scene.anims.create({
                key: 'head-hit',
                frames: scene.anims.generateFrameNumbers('head', { frames: [hurt, hurt, hurt, hurt, dizzy, dizzy, dizzy, normal] }),
                frameRate: 9,
            });
        }
    }

    createPart(name, p, x, y) {
        const px = x + p.x * S;
        const py = y + p.y * S;
        const opts = {
            label: 'body',
            restitution: CHARACTER.restitution,
            friction: CHARACTER.friction,
            frictionAir: CHARACTER.frictionAir,
            collisionFilter: { group: -1, category: CATEGORY.body, mask: SOLID },
        };
        const { matter } = this.scene;
        const body = p.radius
            ? matter.add.circle(px, py, p.radius * S, opts)
            : matter.add.rectangle(px, py, p.w * S, p.h * S, { ...opts, chamfer: { radius: (Math.min(p.w, p.h) / 2) * S * 0.95 } });
        const view = this.scene.add.sprite(px, py, p.texture, 0).setDepth(30 + p.z * 0.1);
        view.setDisplaySize(p.view[0] * S, p.view[1] * S);
        if (p.shade) view.setTint(p.shade);
        // 縦長のカプセルとみなした大きさ（最下点の計算用）
        const r = (p.radius ?? p.w / 2) * S;
        const reach = p.radius ? 0 : (p.h / 2) * S - r;
        const part = { name, body, view, r, reach, core: !!p.core, prev: { x: px, y: py, angle: 0 } };
        body.plugin.part = part;
        return part;
    }

    get x() { return this.torso.body.position.x; }
    get y() { return this.torso.body.position.y; }
    get viewX() { return this.torso.view.x; }
    get viewY() { return this.torso.view.y; }

    /** 体のいちばん低い所 { part, y } */
    get lowest() {
        let low = { part: this.torso, y: -Infinity };
        for (const part of this.list) {
            const { position, angle } = part.body;
            const y = position.y + Math.abs(Math.cos(angle)) * part.reach + part.r;
            if (y > low.y) low = { part, y };
        }
        return low;
    }

    /** 全身の重心の速度 */
    get velocity() {
        let x = 0;
        let y = 0;
        for (const { body } of this.list) {
            x += body.velocity.x * body.mass;
            y += body.velocity.y * body.mass;
        }
        return { x: x / this.mass, y: y / this.mass };
    }

    launch() {
        const vx = rand() * CHARACTER.startSpeedX;
        for (const { body } of this.list) {
            this.Body.setVelocity(body, { x: vx, y: 1 });
            this.Body.setAngularVelocity(body, rand() * 0.08);
        }
        this.Body.setAngularVelocity(this.torso.body, rand() * 0.12);
    }

    /** 今の動きを保ったまま、全身を同じだけ加速する */
    push(dx, dy) {
        for (const { body } of this.list) {
            this.Body.setVelocity(body, { x: body.velocity.x + dx, y: body.velocity.y + dy });
        }
    }

    setVelocity(x, y) {
        const v = this.velocity;
        this.push(x - v.x, y - v.y);
    }

    /** 物理 1 step の直前に呼ぶ */
    beforeStep() {
        for (const { body, prev } of this.all()) {
            prev.x = body.position.x;
            prev.y = body.position.y;
            prev.angle = body.angle;
        }
        this.limp = Math.max(this.limpFloor, this.limp - PHYSICS.step / CHARACTER.limpTime);
        if (this.ghostTime > 0) {
            this.ghostTime -= PHYSICS.step;
            if (this.ghostTime <= 0) this.unghost();
        }
        this.applyMuscles();
    }

    /**
     * 関節の力。自然な姿勢へ弱く戻し、可動域を超えたら強く戻す。
     * 被弾直後は脱力して可動域も広がるため、不自然な方向まで曲がってから戻る。
     */
    applyMuscles() {
        const { tone, limit, damping, limpRange } = CHARACTER.muscle;
        const firm = 1 - this.limp;
        for (const { a, b, rest, range } of this.joints) {
            const rel = wrap(b.angle - a.angle - rest);
            const extra = this.limp * limpRange;
            const over = rel - clamp(rel, range[0] - extra, range[1] + extra);
            const spin = b.angularVelocity - a.angularVelocity;
            const torque = -rel * tone * firm - over * limit - spin * damping * (0.3 + 0.7 * firm);
            const share = a.inertia / (a.inertia + b.inertia);
            this.Body.setAngularVelocity(b, b.angularVelocity + torque * share);
            this.Body.setAngularVelocity(a, a.angularVelocity - torque * (1 - share));
        }
    }

    /** 全身の速度と、体に対する手足の速度を抑える（関節が外れて見えるのを防ぐ） */
    limitSpeed(progress, boost = 0) {
        const max = Math.max(boost, PHYSICS.maxSpeed[0] + (PHYSICS.maxSpeed[1] - PHYSICS.maxSpeed[0]) * progress);
        const v = this.velocity;
        const speed = Math.hypot(v.x, v.y);
        const k = speed > max ? max / speed : 1;
        for (const { body } of this.list) {
            const rx = body.velocity.x - v.x;
            const ry = body.velocity.y - v.y;
            const rel = Math.hypot(rx, ry);
            const m = rel > CHARACTER.maxLimbSpeed ? CHARACTER.maxLimbSpeed / rel : 1;
            if (k < 1 || m < 1) this.Body.setVelocity(body, { x: v.x * k + rx * m, y: v.y * k + ry * m });
            if (Math.abs(body.angularVelocity) > CHARACTER.maxSpin) {
                this.Body.setAngularVelocity(body, Math.sign(body.angularVelocity) * CHARACTER.maxSpin);
            }
        }
    }

    /** 被弾。当たったパーツを強く弾き、脱力した手足を振り回させる。power は 0〜1 */
    hit(part, nx, ny, power) {
        this.limp = Math.max(this.limp, 0.35 + power * 0.65);
        const kick = 1 + power * 5;
        const { body } = part;
        this.Body.setVelocity(body, { x: body.velocity.x + nx * kick, y: body.velocity.y + ny * kick });
        for (const p of this.list) {
            const spin = rand() * (p.core ? 0.08 : 0.34) * (0.25 + power);
            this.Body.setAngularVelocity(p.body, p.body.angularVelocity + spin);
        }
        if (power > 0.12 && !this.parts.head.loose) this.parts.head.view.play('head-hit');
    }

    // --- パーツの分離 ---------------------------------------------------------

    /** 体につながっているパーツと、分離したパーツのすべて */
    all() {
        return this.loose.length ? [...this.list, ...this.loose.flatMap((l) => l.parts)] : this.list;
    }

    /** まだ胴体につながっている手足（と頭）の関節 */
    get limbs() {
        return this.joints.filter((j) => j.parent === 'torso' && !j.severed);
    }

    /** part を含む手足の関節。胴体や、分離済みなら undefined */
    limbOf(part) {
        return this.limbs.find((j) => this.chain(j).includes(part));
    }

    /** 関節から先につながるパーツ（上腕 → 前腕 など） */
    chain(joint) {
        const next = this.joints.filter((j) => j.parent === joint.child);
        return [this.parts[joint.child], ...next.flatMap((j) => this.chain(j))];
    }

    /**
     * 胴体との Constraint を解除し、手足を独立した物体として飛ばす。解除した関節の位置を返す。
     * (nx, ny) は衝突で弾かれる向き。
     */
    sever(joint, nx, ny, power, burst = 1) {
        const parts = this.chain(joint);
        const { world } = this.scene.matter;
        const t = this.torso.body;
        const cos = Math.cos(t.angle);
        const sin = Math.sin(t.angle);
        const ox = joint.a[0] * S;
        const oy = joint.a[1] * S;
        const at = { x: t.position.x + ox * cos - oy * sin, y: t.position.y + ox * sin + oy * cos };

        joint.severed = true;
        world.removeConstraint(joint.link);
        this.joints = this.joints.filter((j) => j !== joint);
        this.list = this.list.filter((p) => !parts.includes(p));
        this.mass = this.list.reduce((m, p) => m + p.body.mass, 0);
        this.loose.push({ parts, joints: this.joints.filter((j) => parts.some((p) => p.name === j.parent)), age: 0 });

        // 胴体から離れる向きと、弾かれる向きの間へ飛ばす
        const { position } = parts[0].body;
        const dx = position.x - t.position.x;
        const dy = position.y - t.position.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = (LOOSE.speed[0] + (LOOSE.speed[1] - LOOSE.speed[0]) * power) * burst;
        const vx = (dx / d) * 0.6 + nx * 0.6 + rand() * 0.6;
        const vy = (dy / d) * 0.3 + ny * 0.8 + rand() * 0.25;
        const spin = rand() * 0.3 + Math.sign(vx) * 0.12;
        for (const p of parts) {
            p.loose = true;
            p.body.collisionFilter.mask = SOLID;
            this.Body.setVelocity(p.body, { x: p.body.velocity.x * 0.5 + vx * speed, y: p.body.velocity.y * 0.5 + vy * speed });
            this.Body.setAngularVelocity(p.body, spin);
        }
        return at;
    }

    /** 分離したパーツの速度を抑え、古い・遠いものは物理ボディごと消す */
    updateLoose() {
        for (const limb of this.loose) {
            limb.age += PHYSICS.step;
            for (const { body, view } of limb.parts) {
                const v = Math.hypot(body.velocity.x, body.velocity.y);
                if (v > LOOSE.maxSpeed) {
                    const k = LOOSE.maxSpeed / v;
                    this.Body.setVelocity(body, { x: body.velocity.x * k, y: body.velocity.y * k });
                }
                view.setAlpha(clamp((LOOSE.life - limb.age) / LOOSE.fade, 0, 1));
            }
            // 条件を反転させず、座標が NaN になったものも消す
            const near = Math.abs(limb.parts[0].body.position.y - this.y) < LOOSE.range;
            limb.gone = limb.age >= LOOSE.life || !near;
            if (limb.gone) this.removeLimb(limb);
        }
        this.loose = this.loose.filter((l) => !l.gone);
    }

    removeLimb({ parts, joints }) {
        const { world } = this.scene.matter;
        for (const j of joints) world.removeConstraint(j.link);
        this.joints = this.joints.filter((j) => !joints.includes(j));
        for (const { body, view } of parts) {
            world.remove(body);
            view.destroy();
        }
    }

    /** 力が抜けたまま、全身で回りながら倒れる */
    collapse(spin) {
        this.limpFloor = 0.75;
        this.limp = 1;
        const { x, y } = this;
        for (const { body } of this.list) {
            const { position: p, velocity: v } = body;
            this.Body.setVelocity(body, { x: v.x - spin * (p.y - y), y: v.y + spin * (p.x - x) });
            this.Body.setAngularVelocity(body, body.angularVelocity + spin);
        }
    }

    /** 引っかかりを外すため、しばらくトゲをすり抜けさせる（壁には当たる）。all でなければ手足だけ */
    ghost(ms, all) {
        this.ghostTime = ms;
        for (const p of this.list) if (all || !p.core) p.body.collisionFilter.mask = CATEGORY.wall;
    }

    unghost() {
        this.ghostTime = 0;
        for (const p of this.list) p.body.collisionFilter.mask = SOLID;
    }

    /** 待機中、おびえて頭と腕を揺らす */
    sway(time) {
        const { head, armUpperL, armUpperR } = this.parts;
        const add = ({ body }, w) => this.Body.setAngularVelocity(body, body.angularVelocity + w);
        add(head, Math.sin(time / 420) * 0.004);
        add(armUpperL, Math.sin(time / 300) * 0.006);
        add(armUpperR, Math.sin(time / 260 + 1) * 0.006);
    }

    showDizzy() {
        this.parts.head.view.stop().setFrame(FACE.dizzy);
    }

    /** 120Hz 端末などでも滑らかに見えるよう、step の間を補間して表示する */
    render(alpha) {
        for (const { body, view, prev } of this.all()) {
            view.x = prev.x + (body.position.x - prev.x) * alpha;
            view.y = prev.y + (body.position.y - prev.y) * alpha;
            view.rotation = prev.angle + (body.angle - prev.angle) * alpha;
        }
    }
}
