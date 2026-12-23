import Phaser from 'phaser';
import { DAMAGE, FALL, PHYSICS, STAGE, STRUGGLE, TIMING, TRAP } from '../config/gameConfig.js';
import { CHARACTER_CLASSES } from '../characters/index.js';
import Stage from '../objects/Stage.js';
import PhysicsSystem from '../systems/PhysicsSystem.js';
import DamageSystem from '../systems/DamageSystem.js';
import CollisionSystem from '../systems/CollisionSystem.js';
import CameraSystem from '../systems/CameraSystem.js';
import FallDirector from '../systems/FallDirector.js';
import StruggleSystem from '../systems/StruggleSystem.js';
import { popText, slamText } from '../systems/AnimationSystem.js';
import BloodEffect from '../effects/BloodEffect.js';
import DamageEffect from '../effects/DamageEffect.js';
import BreakEffect from '../effects/BreakEffect.js';
import RarityEffect from '../effects/RarityEffect.js';

/** 落下シーン。受け取った設定どおりに演出するだけで、当選結果を決めることも変えることもない */
export default class GameScene extends Phaser.Scene {
    constructor() {
        super({
            key: 'GameScene',
            physics: { default: 'matter', matter: { autoUpdate: false, constraintIterations: 6, positionIterations: 8 } },
        });
    }

    /**
     * @param {object} data
     * @param {object} data.config rarityConfig と damageConfig.rarity の 1 件ずつを合わせたもの / data.character キャラクター ID / data.seed 乱数の種
     * @param {GameState} data.state / data.sound SoundSystem / data.onReady 準備完了 / data.onReveal カード公開へ
     */
    create(data) {
        this.config = data.config;
        this.state = data.state;
        this.sfx = data.sound;
        this.onReveal = data.onReveal;
        this.rng = mulberry32(data.seed); // 物理に関わる乱数。リプレイで同じ種を使う
        this.timers = [];
        this.struggle = null;
        this.grazeWait = 0; // 次に「ギリギリ」を出せるまで(ms)
        this.bigHitWait = 0; // UR: 次に強い衝突の演出を出せるまで(ms)
        this.damagingTime = 0;
        this.steps = 0; // 進めた物理の step 数
        this.landed = false; // 最下部の構図でカードを公開する（UR）

        const { config } = this;
        this.stage = new Stage(this, { ...config.stage, trapDepth: config.gameOverEnabled ? config.targetDepth : null, rng: this.rng, breakable: config.breakSpikes });
        this.clock = new PhysicsSystem(this, config.fall.gravity);
        this.characterClass = CHARACTER_CLASSES[data.character];
        this.hero = new this.characterClass(this, { x: STAGE.width / 2, footY: STAGE.startY, rng: this.rng });
        this.damage = new DamageSystem(this.hero, config);
        this.director = new FallDirector(config, this.stage);
        this.collisions = new CollisionSystem(this, {
            onHit: (hit) => this.onHit(hit),
            onLooseHit: ({ x, y, part }) => this.damageFx.small(x, y, part?.body.velocity),
            onWall: (side) => this.onWall(side),
            onFloor: () => this.land(),
        });
        this.blood = new BloodEffect(this, this.stage);
        this.hero.onWound = (wounds) => this.blood.tear(wounds);
        this.damageFx = new DamageEffect(this, this.blood);
        this.breakFx = new BreakEffect(this);
        this.rarityFx = new RarityEffect(this, config.effects);
        this.cameraSystem = new CameraSystem(this, this.stage.floorY, config.camera);
        this.cameraSystem.snap(this.hero.y);
        this.stage.update(this.hero.y);
        this.scrollStage();

        const onResize = () => {
            this.cameraSystem.resize();
            if (this.landed) this.cameraSystem.snapToFloor();
            else this.cameraSystem.snap(this.hero.torso.view.y);
            this.scrollStage();
        };
        this.scale.on('resize', onResize);
        this.events.once('shutdown', () => {
            this.scale.off('resize', onResize);
            this.collisions.destroy();
        });
        data.onReady(this);
    }

    /** ms 後に実行する（実時間。スローや停止の影響を受けない） */
    after(ms, fn) {
        this.timers.push({ ms, fn });
    }

    // --- 進行 -----------------------------------------------------------------

    begin() {
        if (!this.state.to('START')) return;
        this.after(TIMING.start, () => {
            if (!this.state.to('FALLING')) return;
            this.stage.openPlank();
            this.hero.startFall();
            this.hero.setFace('scream');
            this.clock.elapsed = 0;
            this.sfx.play('fall');
        });
    }

    get falling() {
        return this.state.is('FALLING', 'DAMAGING');
    }

    /** 非 UR が引っかかる出っ張りのところまで来たか */
    get inTrap() {
        return !!this.stage.trap && this.hero.y > this.stage.trapY - TRAP.rise;
    }

    update(_, delta) {
        const dt = Math.min(delta, 100);
        const due = [];
        this.timers = this.timers.filter((t) => (t.ms -= dt) > 0 || !due.push(t));
        due.forEach((t) => t.fn());

        const steps = this.steps;
        const alpha = this.clock.advance(dt, () => this.beforeStep(), () => this.afterStep());
        if (alpha !== null) this.hero.render(alpha);
        this.blood.update((this.steps - steps) * PHYSICS.step);
        if (!this.state.is('CARD_REVEAL', 'FINISHED')) this.cameraSystem.update(this.hero.torso.view.y, dt);
        this.scrollStage();
        this.rarityFx.update(this.hero, dt, this.falling && !this.clock.frozen);
    }

    scrollStage() {
        this.stage.scroll(this.cameraSystem.y, this.cameraSystem.view);
    }

    beforeStep() {
        this.steps++;
        this.hero.beforeStep();
        if (this.falling) {
            this.director.step(this.hero);
            this.stage.update(this.hero.y);
        } else {
            this.struggle?.step();
        }
    }

    afterStep() {
        const { hero, config, clock } = this;
        this.collisions.eager = this.inTrap;
        this.collisions.process(hero);
        const limit = this.falling ? this.director.speedLimit(hero, clock.elapsed) : config.fall.speed;
        hero.limitSpeed(limit);
        hero.updateLoose(this.struggle ? 20 : limit, this.cameraSystem.range);
        if (!this.falling) return;

        this.grazeWait -= PHYSICS.step;
        this.bigHitWait -= PHYSICS.step;
        if (this.state.is('DAMAGING') && (this.damagingTime -= PHYSICS.step) <= 0) this.state.to('FALLING');
        if (config.graze) this.checkGraze();
        // 出っ張りに触れずに通り過ぎても、必ずトゲに引っかける
        if (this.stage.trap && hero.y > this.stage.trapY + TRAP.missed) {
            this.hook(this.stage.nearestSpike(hero.x, hero.y));
            return;
        }
        const late = clock.elapsed / config.targetDuration;
        if (late > FALL.hurryAfter && !config.gameOverEnabled) hero.ghost();
        // 座標が壊れたときなどの最終手段
        if (late > TIMING.overtime) this.reveal(true);
    }

    // --- 衝突 -----------------------------------------------------------------

    onHit({ part, spike, x, y, nx, power }) {
        if (!this.falling) return;
        const { hero, config, cameraSystem } = this;
        if (this.inTrap) {
            // 目標の深さ。致命的パーツが残っていても、ここで必ず引っかかる
            this.applyDamage(part, x, y, nx);
            this.hook(spike);
            return;
        }

        const { breakSpikes } = config;
        if (breakSpikes) {
            if (!this.stage.breakSpike(spike)) return;
            this.breakFx.smash(spike.tip.x, spike.tip.y);
            this.sfx.play('smash', { rate: 0.85 + Math.random() * 0.3 });
        }
        const bounced = this.director.bounce(hero, nx, 0.85 + this.rng() * 0.3);
        if (breakSpikes && !bounced) return; // 弾かれている途中は、触れたトゲを壊すだけ

        const broke = this.applyDamage(part, x, y, nx);
        hero.shake(part, nx, power);
        // 当たった高さに応じた向きに回す
        const arm = Phaser.Math.Clamp((hero.y - y) / 60, -1, 1) || 0.3;
        hero.spin(nx * arm * (0.04 + this.rng() * 0.06));
        this.clock.hitStop(config.camera.hitStop);
        cameraSystem.shake(broke ? 200 : 130, broke ? 0.011 : 0.006);
        cameraSystem.punch();
        this.sfx.play('hit', { rate: 0.85 + Math.random() * 0.35 });

        if (breakSpikes) this.bigHit(x, y);
        else {
            this.stage.stain(spike);
            this.damageFx.hit(x, y, power, hero.velocity, { text: !broke });
        }
        hero.setFace('dead');
        if (config.gameOverEnabled && this.damage.lostCritical) {
            this.hook(spike);
            return;
        }
        if (this.state.is('FALLING')) this.state.to('DAMAGING');
        this.damagingTime = 360;
        this.after(700, () => this.falling && this.hero.setFace('scream'));
    }

    /** UR: トゲを突き破った衝撃。続けて当たるときは間を空ける */
    bigHit(x, y) {
        this.rarityFx.spark(x, y);
        this.damageFx.flash(x, y, 1.1, 0xffc845);
        if (this.bigHitWait > 0) return;
        this.bigHitWait = 1500;
        const { slow, slowTime } = this.config.camera;
        this.clock.slow(slow, slowTime);
        this.breakFx.breakthrough(x, y);
        this.cameraSystem.shake(220, 0.012);
        this.sfx.play('impact');
    }

    /** 壁に直接触れたとき。トゲと同じように反対側へ弾くが、ダメージはない */
    onWall(side) {
        if (this.falling) this.director.bounce(this.hero, -side, 0.8);
    }

    /** 当たったパーツを傷つけ、限界を超えていれば外す。外れたら true */
    applyDamage(part, x, y, nx) {
        const lost = this.damage.hit(part, x, y, this.stage.progress(this.hero.y));
        if (!lost) {
            this.breakFx.scrap(x, y);
            return false;
        }
        this.detach(lost.id, lost.unit, nx, this.config.burst);
        return true;
    }

    detach(id, unit, nx, burst) {
        const at = this.hero.detach(unit, nx, burst);
        if (!at) return;
        this.damage.sync(id);
        this.hero.markHurt('torso');
        this.breakFx.detach(at.x, at.y);
        this.sfx.play('pop', { rate: 0.8 + Math.random() * 0.5 });
    }

    /** トゲの先端のすぐ横を、触れずに通り過ぎたか */
    checkGraze() {
        const { hero, director } = this;
        if (this.grazeWait > 0 || director.recoil > 0) return;
        const { left, right } = hero.bounds;
        for (const { side, tip } of this.stage.spikes()) {
            if (tip.y > hero.y - 20 || tip.y < hero.y - 60) continue; // 通り過ぎたトゲだけ
            const gap = side < 0 ? left - tip.x : tip.x - right;
            if (gap < 0 || gap > 26) continue;
            this.grazeWait = 2600;
            this.rarityFx.graze(tip.x, tip.y, side);
            this.sfx.play('graze');
            this.clock.slow(this.config.camera.slow, this.config.camera.slowTime);
            return;
        }
    }

    // --- 引っかかりとゲームオーバー（非 UR） ---------------------------------------

    /** 致命的な破損か、目標の深さへの到達で確定する。触れたトゲに体が刺さり、ぶら下がってもがき始める */
    hook(contact) {
        if (!this.state.to('STRUGGLING')) return;
        const { hero, stage, config } = this;
        const main = stage.hookSpike;
        const spike = main && Math.hypot(main.tip.x - hero.x, main.tip.y - hero.y) < 150 ? main : contact;
        const { x, y } = spike.tip;
        this.stage.stain(spike);
        spike.pierce();
        this.rarityFx.setLook({ aura: null, trail: null });
        this.damageFx.hit(x, y, 1, { x: 0, y: 2 }, { text: false });
        popText(this, x, y - 90, 'グサッ！！', { size: 46, hold: 600 });
        this.sfx.play('hook');
        this.clock.hitStop(110);
        this.cameraSystem.shake(260, 0.014);
        this.cameraSystem.focus(STRUGGLE.zoom);
        hero.setFace('dead');
        this.after(650, () => this.state.is('STRUGGLING') && hero.setFace('scream'));

        this.struggle = new StruggleSystem(hero, spike, config, this.rng, {
            onKick: () => this.sfx.play('struggle', { rate: 0.8 + Math.random() * 0.5 }),
            onDamage: (unit) => {
                if (unit) hero.markHurt(unit);
                this.damageFx.small(x, y + 10);
            },
            onDetach: (unit) => {
                this.detach(this.damage.idOf(unit), unit, Math.sign(STAGE.width / 2 - x) || 1, 0.55);
                this.cameraSystem.shake(150, 0.007);
            },
            onEnd: () => {
                hero.setFace('dead');
                this.after(TIMING.exhausted, () => this.gameOver());
            },
        });
    }

    gameOver() {
        if (!this.state.to('GAME_OVER')) return;
        this.sfx.play('gameover');
        this.cameraSystem.shake(200, 0.008);
        const { y, view } = this.cameraSystem;
        if (this.config.showGameOverText) slamText(this, STAGE.width / 2, y + view.height * 0.13, 'GAME OVER');
        this.after(TIMING.gameOver, () => this.reveal(false));
    }

    // --- 着地とカード公開 --------------------------------------------------------

    land() {
        if (!this.state.to('LANDING')) return;
        const { hero, config } = this;
        const big = config.breakSpikes;
        this.landed = true;
        this.breakFx.land(hero.x, this.stage.floorY, big);
        this.sfx.play('land');
        this.cameraSystem.shake(big ? 380 : 240, big ? 0.02 : 0.012);
        hero.setFace(hero.detached ? 'dead' : 'calm');
        this.after(TIMING.landing, () => this.reveal(false));
    }

    /** jump: 途中で打ち切る（スキップ用）。UR なら最下部の構図に切り替え、それ以外はその場でカードを公開する */
    reveal(jump) {
        if (!this.state.to('CARD_REVEAL')) return;
        this.timers = [];
        if (jump) {
            this.stopPhysics();
            this.tweens.killAll();
        }
        // カードの後ろに文字が残らないようにする
        for (const t of this.children.list.filter((c) => c.type === 'Text')) {
            this.tweens.killTweensOf(t);
            t.destroy();
        }
        if (!this.config.gameOverEnabled) {
            this.landed = true;
            this.cameraSystem.snapToFloor();
        }
        this.onReveal();
    }

    /** 物理オブジェクトを破棄する。絵は最後の状態のまま残す */
    stopPhysics() {
        this.clock.frozen = true;
        this.collisions.destroy();
        this.hero.destroy({ keepViews: true });
        this.matter.world.remove(this.matter.world.getAllBodies());
    }
}

/** 種つきの乱数（0〜1） */
function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
