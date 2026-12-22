import Phaser from 'phaser';
import { VIEW, PHYSICS, IMPACT, LIMITS, LOOSE, GIMMICKS, WALL, FOCUS } from '../config/gameConfig.js';
import { RARITIES } from '../config/rarities.js';
import Stage from '../stage/Stage.js';
import Ragdoll, { FOOT_Y } from '../objects/Ragdoll.js';
import Combo from '../objects/Combo.js';
import CameraFx from '../effects/CameraFx.js';
import BloodEffect from '../effects/BloodEffect.js';
import HitEffect from '../effects/HitEffect.js';
import { GOAL_EFFECTS, gameOver } from '../effects/endEffects.js';

const lerp = ([a, b], t) => a + (b - a) * t;
const impactPower = (speed) => Phaser.Math.Clamp((speed - IMPACT.minSpeed) / (IMPACT.maxSpeed - IMPACT.minSpeed), 0, 1);

/**
 * 落下演出の本体。scene.start のたびに物理もキャラクターも作り直すので、リプレイの初期化は不要。
 * data: { rarity, playing, onProgress(深度m), onCombo(連続数), onEnd(reason, 落下時間ms) }
 */
export default class GameScene extends Phaser.Scene {
    constructor() {
        // 物理の時間は update() で自分で進める（端末のリフレッシュレートに左右されないように）
        super({ key: 'GameScene', physics: { default: 'matter', matter: { autoUpdate: false, gravity: { x: 0, y: 1 }, constraintIterations: 6, positionIterations: 8 } } });
    }

    create(data) {
        this.opts = data;
        this.rarity = RARITIES[data.rarity];
        this.state = data.playing ? 'falling' : 'idle';
        this.fallTime = 0;
        this.accumulator = 0;
        this.freeze = 0;
        this.hurry = 0;
        this.severed = 0;
        this.nextTrail = 0;
        this.settling = false; // 終了後も物理を続ける（ゴールに沈む・トゲ床に倒れる）
        this.cameraFx = new CameraFx();
        this.combo = new Combo(data.onCombo);
        this.contacts = new Map(); // この step で触れたギミック → 当たり方
        this.struckAt = new Map();
        this.boost = 0; // 弾き飛ばされた直後、速度の上限を上げておく残り時間(ms)
        this.lastWall = -Infinity;
        this.wallHit = null;
        this.deepest = FOOT_Y;
        this.lastHit = -Infinity;
        this.lastBounce = -Infinity;
        this.lastHitBy = new Map();
        this.bounce = null;
        this.stuck = { x: 0, y: 0, time: 0, count: 0 };

        this.stage = new Stage(this, this.rarity);
        this.hero = new Ragdoll(this, { stand: !data.playing });
        this.stage.addTrapdoor(FOOT_Y, data.playing);
        this.blood = new BloodEffect(this);
        this.hitFx = new HitEffect(this, Phaser.Display.Color.HexStringToColor(this.rarity.color).color);

        const { aura } = this.rarity;
        this.aura = aura && this.add.image(0, 0, 'glow').setDisplaySize(210, 210).setTint(aura.color)
            .setBlendMode('ADD').setAlpha(0).setDepth(29);

        this.look = { x: VIEW.width / 2, y: this.hero.y };
        this.updateCamera(0, true);

        const onHit = (e) => this.handleCollision(e);
        this.matter.world.on('collisionstart', onHit);
        // 動くギミックには、触れ続けている間も判定する
        this.matter.world.on('collisionactive', (e) => this.handleCollision(e, true));
        if (this.state === 'falling') this.hero.launch();
    }

    update(time, delta) {
        this.cameraFx.update(delta);
        const { timeScale } = this.cameraFx;
        this.blood.emitter.timeScale = timeScale;
        this.hitFx.setTimeScale(timeScale);
        if (this.state !== 'ended' || this.settling) {
            const wasFalling = this.state === 'falling';
            this.advance(delta * timeScale);
            this.hero.render(this.accumulator / PHYSICS.step);
            if (wasFalling) this.opts.onProgress?.(this.depth);
        }
        if (this.aura) this.updateAura(time, delta);
        this.updateCamera(delta);
        this.stage.update(this.look.y, time, delta);
    }

    /** 深くまで無事に落ちてきたことを示す光。軌跡に光の粒を残す */
    updateAura(time, delta) {
        const { aura, hero } = this;
        aura.setPosition(hero.viewX, hero.viewY);
        if (this.state !== 'falling' || this.depth < this.rarity.aura.from) return;
        aura.alpha += (0.75 - aura.alpha) * (1 - Math.exp(-delta / 300));
        if (time < this.nextTrail) return;
        this.nextTrail = time + 50;
        this.hitFx.sparks.emitParticleAt(hero.viewX, hero.viewY, 1);
    }

    /** 到達した最大の深度(m)。跳ね返っても戻らず、終了深度を超えない */
    get depth() {
        return Math.min(this.stage.depthAt(this.deepest), this.rarity.end.depth);
    }

    /** 実時間ぶんだけ固定 step で物理を進める */
    advance(delta) {
        if (this.freeze > 0) {
            this.freeze -= delta;
            return;
        }
        this.accumulator = Math.min(this.accumulator + delta, PHYSICS.step * PHYSICS.maxSubSteps);
        while (this.accumulator >= PHYSICS.step && this.freeze <= 0) {
            this.accumulator -= PHYSICS.step;
            this.stepPhysics();
        }
        this.accumulator = Math.min(this.accumulator, PHYSICS.step);
    }

    stepPhysics() {
        const { hero, stage } = this;
        if (this.state !== 'falling') {
            stage.step(null);
            if (this.state === 'idle') hero.sway(this.time.now);
            hero.beforeStep();
            this.matter.world.step(PHYSICS.step);
            if (this.settling) hero.limitSpeed(1);
            hero.updateLoose();
            return;
        }
        const progress = stage.progress(hero.y);
        this.fallTime += PHYSICS.step;
        // 長引いたときは重力を強め、跳ね返りを弱めて自然にゴールへ向かわせる
        this.hurry = Phaser.Math.Clamp((this.fallTime - LIMITS.hurryFrom) / 3000, 0, 1);
        this.matter.world.engine.gravity.y = lerp(PHYSICS.gravity, progress) * (1 + this.hurry);

        hero.beforeStep();
        // 時間切れですり抜けさせている間は、ギミックも素通りさせる
        stage.step(this.fallTime < LIMITS.fallTime ? hero : null);
        this.matter.world.step(PHYSICS.step);
        if (this.contacts.size) this.applyGimmicks();
        if (this.bounce) this.applyBounce();
        if (this.wallHit) this.applyWallBounce();
        this.boost = Math.max(0, this.boost - PHYSICS.step);
        hero.limitSpeed(progress, this.boost ? GIMMICKS.boostSpeed : 0);
        hero.updateLoose();
        this.preventStuck();
        this.checkEnd();
    }

    // --- 衝突 ---------------------------------------------------------------

    /** active: 触れ続けているときの通知（ギミックだけに使う） */
    handleCollision(event, active = false) {
        for (const pair of event.pairs) {
            // chamfer や三角形の剛体でも、部品ではなく本体を見る
            const a = pair.bodyA.parent;
            const b = pair.bodyB.parent;
            const body = a.plugin.part ? a : b;
            const other = body === a ? b : a;
            const { part } = body.plugin;
            if (!part || other.plugin.part) continue;
            if (part.loose) {
                if (!active) this.hitLoose(part, pair.collision);
                continue;
            }
            const { gimmick } = other.plugin;
            if (this.state !== 'falling' || (active && !gimmick)) continue;

            // 衝突方向：障害物からキャラクターへ向かう法線
            const c = pair.collision;
            const p = c.supports[0] ?? body.position;
            let { x: nx, y: ny } = c.normal;
            if ((body.position.x - p.x) * nx + (body.position.y - p.y) * ny < 0) {
                nx = -nx;
                ny = -ny;
            }
            if (gimmick) {
                if (!this.contacts.has(gimmick)) this.contacts.set(gimmick, { part, x: p.x, y: p.y, nx, ny, hero: this.hero });
                continue;
            }
            // 衝突強度：法線方向にぶつかった速さ
            const speed = -(body.velocity.x * nx + body.velocity.y * ny);
            if (speed < IMPACT.minSpeed) continue;

            const spike = other.label === 'spike';
            if (spike) {
                const weight = part.core ? 1 : IMPACT.limbWeight;
                if (!this.bounce || speed * weight > this.bounce.speed * this.bounce.weight) {
                    this.bounce = { part, nx, ny, zone: other.plugin.obstacle.zone, speed, weight };
                }
            }

            const now = this.fallTime;
            if (other.label === 'wall' && this.rarity.wallBounce && speed >= WALL.minSpeed && now - this.lastWall >= WALL.cooldown) {
                this.lastWall = now;
                this.wallHit = { part, x: p.x, y: p.y, nx, speed, wall: other };
                continue;
            }
            if (now - this.lastHit < IMPACT.cooldown) continue;
            if (now - (this.lastHitBy.get(other.id) ?? -Infinity) < IMPACT.sameBodyCooldown) continue;
            this.lastHit = now;
            this.lastHitBy.set(other.id, now);
            this.playHit(p.x, p.y, nx, ny, impactPower(speed));
            if (spike) this.combo.hit(other, now);
        }
    }

    /** 血・光・画面揺れ。power（0〜1）が大きいほど派手にする */
    playHit(x, y, nx, ny, power) {
        const { hit } = this.rarity;
        const strong = power >= IMPACT.strong;
        this.blood.splash(x, y, nx, ny, power);
        this.hitFx.hit(x, y, power, strong, hit);
        if (strong) this.freeze = hit.stop;
        if (power >= FOCUS.power) this.cameraFx.focus(FOCUS);
    }

    /** 分離したパーツがぶつかったときの小さなしぶき */
    hitLoose(part, { supports, normal }) {
        const { x: vx, y: vy } = part.body.velocity;
        const now = this.time.now;
        if (Math.hypot(vx, vy) < LOOSE.hitSpeed || now - (part.lastPuff ?? -Infinity) < LOOSE.hitCooldown) return;
        part.lastPuff = now;
        const { x, y } = supports[0] ?? part.body.position;
        const dir = vx * normal.x + vy * normal.y > 0 ? -1 : 1;
        this.blood.splash(x, y, normal.x * dir, normal.y * dir, 0.1);
    }

    // --- 特殊ギミック ---------------------------------------------------------

    applyGimmicks() {
        for (const [gimmick, contact] of this.contacts) {
            if (this.fallTime - (this.struckAt.get(gimmick) ?? -Infinity) < GIMMICKS.cooldown) continue;
            this.strike(gimmick, contact, gimmick.strike(contact));
        }
        this.contacts.clear();
    }

    /** ギミックに弾き飛ばされる。contact: { part, x, y, nx, ny }、force: { vx, vy, power } */
    strike(source, { part, x, y, nx, ny }, { vx, vy, power }) {
        const now = this.fallTime;
        this.struckAt.set(source, now);
        this.lastHit = now;
        this.lastBounce = now; // 直後のトゲの跳ね返りで打ち消さない
        this.bounce = null;
        this.boost = GIMMICKS.boostTime;
        const calm = 1 - this.hurry * 0.7;
        this.hero.setVelocity(vx * calm, vy < 0 ? vy * calm : vy);
        this.hero.hit(part, nx, ny, power);
        this.playHit(x, y, nx, ny, power);
        if (source.sparks) this.hitFx.sparks.emitParticleAt(x, y, source.sparks);
        this.severOnHit(part, nx, ny, power);
        this.combo.hit(source, now);
    }

    /** 爆発の見た目。吹き飛ばすのは strike */
    explosion(x, y) {
        const { main } = this.cameras;
        this.hitFx.explode(x, y, 300, 22);
        this.hitFx.puff(x, y, 14);
        this.blood.splash(x, y, 0, -1, 0.6, false);
        main.flash(140, 255, 236, 200);
        main.shake(320, 0.02, true);
    }

    /** 壁に強く当たったら、反対側へ弾き返す */
    applyWallBounce() {
        const { part, x, y, nx, speed, wall } = this.wallHit;
        this.wallHit = null;
        const { hero } = this;
        const power = impactPower(speed);
        const dir = Math.sign(nx) || 1;
        hero.setVelocity(dir * lerp(WALL.speed, power), hero.velocity.y);
        hero.hit(part, dir, 0, power);
        this.lastHit = this.fallTime;
        this.playHit(x, y, dir, 0, Math.max(power, 0.35));
        this.hitFx.puff(x, y, 3);
        this.hitFx.sparks.emitParticleAt(x, y, 6);
        this.combo.hit(wall, this.fallTime);
    }

    /** Matter の反発に、エリアごとの最低限の跳ね返りと不規則な横揺れを足し、手足を振り回させる */
    applyBounce() {
        const { part, nx, ny, zone, speed, weight } = this.bounce;
        this.bounce = null;
        // トゲの間で連続して加えると宙に浮き続けるため、間隔を空ける（その間は Matter の反発だけ）
        if (this.fallTime - this.lastBounce < IMPACT.bounceCooldown) return;
        this.lastBounce = this.fallTime;
        const { hero } = this;
        let { x, y } = hero.velocity;
        const out = x * nx + y * ny;
        const calm = 1 - this.hurry * 0.7;
        const want = Math.max(zone.minBounce, speed * 0.6) * calm * weight;
        if (out < want) {
            x += nx * (want - out);
            y += ny * (want - out);
        }
        const side = Math.abs(nx) > 0.15 ? Math.sign(nx) : Math.random() < 0.5 ? -1 : 1;
        const kick = side * Math.random() * zone.kick;
        hero.setVelocity(x + kick, Math.max(y, -zone.maxRise * calm));
        const power = impactPower(speed);
        hero.hit(part, nx, ny, power);
        this.severOnHit(part, nx, ny, power);
    }

    // --- パーツの分離 ---------------------------------------------------------

    /** 当たった腕・脚を優先し、無ければ残りから選ぶ。頭は最後 */
    pickLimb(part) {
        const { hero } = this;
        const limbs = hero.limbs.filter((j) => j.child !== 'head');
        const hit = hero.limbOf(part);
        if (limbs.includes(hit)) return hit;
        return limbs[Math.floor(Math.random() * limbs.length)] ?? hero.limbs[0];
    }

    /** 落下中の分離。強いほど多く、上限は rarities.js の sever.fall */
    severOnHit(part, nx, ny, power) {
        const { sever } = this.rarity;
        if (!sever || power < sever.power) return;
        this.severMany(Math.min(power >= LOOSE.twoAt ? 2 : 1, sever.fall - this.severed), part, nx, ny, power);
    }

    /** count 個を、扇状に違う向きへ飛ばす */
    severMany(count, part, nx, ny, power, burst) {
        for (let i = 0; i < count; i++) {
            const a = (i - (count - 1) / 2) * 0.6;
            const cos = Math.cos(a);
            const sin = Math.sin(a);
            this.sever(this.pickLimb(part), nx * cos - ny * sin, nx * sin + ny * cos, power, burst);
        }
    }

    sever(joint, nx, ny, power, burst) {
        if (!joint) return;
        this.severed++;
        const { x, y } = this.hero.sever(joint, nx, ny, power, burst);
        this.blood.splash(x, y, nx, ny, power, false);
    }

    /** ゲームオーバー時は、衝突の強さに関係なく残りをすべて分離させる */
    severAtEnd(part, power) {
        const { sever } = this.rarity;
        if (!sever) return;
        this.severMany(this.hero.limbs.length, part, 0, -1, power, sever.burst);
    }

    // --- 終了条件 -----------------------------------------------------------

    /** 同じ場所に留まり続けたら、手足の引っかかりを外して中央寄りに弾く。続くようなら全身をすり抜けさせる */
    preventStuck() {
        const { hero, stuck } = this;
        if (Math.hypot(hero.x - stuck.x, hero.y - stuck.y) > LIMITS.stuckDistance) {
            this.stuck = { x: hero.x, y: hero.y, time: this.fallTime, count: 0 };
        } else if (this.fallTime - stuck.time > LIMITS.stuckTime) {
            const dir = Math.sign(VIEW.width / 2 - hero.x) || 1;
            stuck.count++;
            hero.ghost(LIMITS.ghostTime, stuck.count > 1);
            hero.setVelocity(dir * (2 + Math.random() * 2), -2);
            stuck.time = this.fallTime;
        }
    }

    checkEnd() {
        const { hero } = this;
        const { x, y } = hero;
        if (!Number.isFinite(x + y) || x < 0 || x > VIEW.width || y < -400) {
            this.end('out');
            return;
        }
        this.deepest = Math.max(this.deepest, hero.lowest.y);
        if (this.deepest >= this.stage.endY) this.end(this.rarity.end.type);
        else if (this.fallTime >= LIMITS.fallTime + LIMITS.forceTime) this.end('timeout');
        else if (this.fallTime >= LIMITS.fallTime) hero.ghost(LIMITS.ghostTime, true);
    }

    end(reason) {
        if (this.state !== 'falling') return;
        this.state = 'ended';
        let wait = 150;
        if (reason === 'goal') {
            this.settling = true;
            this.hero.showDizzy();
            const gx = VIEW.width / 2;
            const gy = this.stage.goalY + 10;
            wait = GOAL_EFFECTS[this.rarity.end.effect](this, gx, gy);
        } else if (reason === 'gameover') {
            this.settling = true;
            wait = gameOver(this, this.rarity.end.effect);
        }
        this.time.delayedCall(wait, () => this.opts.onEnd?.(reason, this.fallTime));
    }

    // --- カメラ -------------------------------------------------------------

    updateCamera(delta, snap = false) {
        const cam = this.cameras.main;
        const zoom = (this.scale.width / VIEW.width) * VIEW.zoom * this.cameraFx.zoom;
        cam.setZoom(zoom);
        const vw = cam.width / zoom;
        const vh = cam.height / zoom;
        const { hero, look } = this;

        if (this.state !== 'ended' || snap) {
            // 落ちる先が見えるよう、キャラクターを画面のやや上に置く
            const ty = (Number.isFinite(hero.y) ? hero.viewY : look.y) + vh * 0.14;
            const k = snap ? 1 : 1 - Math.exp(-delta / 110);
            look.x += (hero.viewX - look.x) * (snap ? 1 : 1 - Math.exp(-delta / 220));
            look.y += ((this.state === 'idle' ? hero.y + vh * 0.14 : ty) - look.y) * k;
            // どんなに速くても画面の外へは出さない
            const margin = vh * 0.36;
            look.y = Phaser.Math.Clamp(look.y, hero.viewY - margin, hero.viewY + margin);
        }
        look.x = Phaser.Math.Clamp(look.x, vw / 2, VIEW.width - vw / 2);
        look.y = Phaser.Math.Clamp(look.y, vh / 2, this.stage.height - vh / 2);
        cam.centerOn(look.x, look.y);
    }
}
