import Phaser from 'phaser';
import { ACTORS, BASE_WIDTH, VIEW, WORLD } from '../config/gameConfig.js';
import Background from '../objects/Background.js';
import Soldier from '../objects/Soldier.js';
import Zombie from '../objects/Zombie.js';
import BossZombie from '../objects/BossZombie.js';
import BulletPool from '../objects/Bullet.js';
import Missile from '../objects/Missile.js';
import ParticleEffect from '../effects/ParticleEffect.js';
import Explosion from '../effects/Explosion.js';
import ScreenEffect from '../effects/ScreenEffect.js';
import TimelineController from '../controllers/TimelineController.js';

/** seek 再生時にも状態を作っておく必要があるアクション */
const PERSISTENT_ACTIONS = ['fade_in', 'background_show', 'soldier_appear', 'flash_blackout'];

/**
 * 演出の本体。
 * 起動データ:
 *   { mode: 'idle' }                     … 黒画面で待機
 *   { mode: 'play', scenario, reward, rarity, from, durationScale }
 */
export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    init(data) {
        this.params = data ?? { mode: 'idle' };
        this.world = { timeScale: 1 };
        this.clock = 0;
        this.zombies = [];
        this.boss = null;
        this.kills = 0;
        this.shooting = false;
        this.hitMode = false;
        this.lethal = false;
        this.fireRate = 1;
        this.focus = false;
        this.spawning = null;
        this.rumble = 0;
        this.missiles = [];
    }

    create() {
        const services = this.registry.get('services');
        this.hud = services.hud;
        this.result = services.result;

        this.screen = new ScreenEffect(this);
        const particles = new ParticleEffect(this);
        this.fx = { particles, explosion: new Explosion(this, particles, this.screen) };

        this.bg = new Background(this);
        this.bg.setGroundVisible(false);

        this.soldiers = ACTORS.soldier.formation.map(([X, z]) => new Soldier(this, X, z));
        this.bullets = new BulletPool(this);

        if (this.params.mode !== 'play') return;

        const { scenario, durationScale = 1, from = 0 } = this.params;
        this.timeline = new TimelineController({
            actions: this.createActions(),
            persistentActions: PERSISTENT_ACTIONS,
            onComplete: () => this.game.events.emit('playback-complete'),
        });
        this.timeline.load(scenario, { durationScale });
        this.timeline.start(from);
    }

    // -----------------------------------------------------------------------
    // アクション（シナリオから呼ばれる）
    // -----------------------------------------------------------------------
    createActions() {
        const { scenario, reward, rarity } = this.params;
        const stage = scenario.stage ?? {};

        return {
            fade_in: ({ duration = 900 }, { instant }) => {
                if (instant) this.screen.setBlack(false);
                else this.screen.fadeIn(duration);
                this.hud.showStage(stage, instant);
            },

            background_show: ({ duration = 900 }, { instant }) => {
                this.bg.reveal(duration, instant);
                if (!instant) {
                    this.screen.setZoomInstant(1.25);
                    this.screen.zoom(1, duration + 500, 'Cubic.easeOut');
                }
            },

            soldier_appear: ({ stagger = 45 }, { instant }) => {
                const order = [...this.soldiers].sort((a, b) => a.z - b.z);
                order.forEach((s, i) => s.appear(i * stagger, instant));
                this.hud.showGauge(instant);
                if (!instant) {
                    this.time.delayedCall(300, () => {
                        this.fx.particles.burst('dust', BASE_WIDTH / 2, VIEW.height - 40, 18, 1.6);
                    });
                }
            },

            zombie_appear: ({ count = 22, spread = 3600 }) => {
                this.expectedKills = count;
                const first = Math.min(count, 9);
                for (let i = 0; i < first; i++) {
                    this.spawnZombie(Phaser.Math.FloatBetween(6, 13));
                }
                const rest = count - first;
                if (rest > 0) this.spawning = { remaining: rest, interval: spread / rest / 1000, timer: 0 };
                this.hud.banner('ZOMBIES INCOMING', 'danger');
                this.screen.shake(300, 0.003);
            },

            shooting_start: () => {
                this.shooting = true;
                this.hitMode = false;
                this.hud.banner('OPEN FIRE!', 'info', 0.7);
            },

            shooting_hit: () => {
                this.hitMode = true;
                this.lethal = true;
            },

            /**
             * 残りのゾンビを一掃する
             * power   : 'small'（N：個別に倒れる）/ 'medium' / 'big'（R：派手な連鎖爆発）
             * grenade : true ならグレネードを投げ込み、着弾を合図に爆発させる
             */
            zombie_explosion: ({ interval = 60, power = 'medium', grenade = false, banner = 'WAVE CLEAR' }) => {
                this.spawning = null;
                this.lethal = true;
                const wipe = () => {
                    const targets = this.zombies.filter((z) => z.alive).sort((a, b) => a.z - b.z);
                    targets.forEach((z, i) => {
                        this.time.delayedCall(i * interval, () => z.die(power === 'small' ? false : power));
                    });
                    // 連鎖の長さに関係なく一定時間後に表示（次の演出と重ならないように）
                    this.time.delayedCall(Math.min(targets.length * interval, 500) + 200, () => {
                        this.hud.banner(banner, 'victory', 0.45);
                        this.bg.setSpeed(WORLD.scrollSpeed * 0.6, 800);
                    });
                };
                if (!grenade) {
                    wipe();
                    return;
                }
                this.throwGrenade(wipe);
            },

            boss_warning: () => {
                this.hud.warning();
                this.screen.shake(700, 0.004);
            },

            boss_appear: ({ duration = 1000, variant = 'giant' }) => {
                this.boss = new BossZombie(this, variant);
                this.boss.onHpChange = (v) => this.hud.setBossHp(v);
                this.hud.showBossBar(stage.boss ?? 'BOSS');
                this.bg.setSpeed(0, duration);
                this.boss.enter(duration, () => {
                    const a = this.boss.aimPoint();
                    this.screen.shake(380, 0.02);
                    this.fx.particles.burst('dust', a.x, a.footY, 26, 2.2);
                    this.fx.explosion.shockwave(a.x, a.footY, 520, 0xc8a080, 600);
                });
            },

            focus_fire: ({ duration = 2000, to = 0.04 }) => {
                if (!this.boss) return;
                this.focus = true;
                this.fireRate = 3.4;
                this.rumble = 1;
                this.boss.drainTo(to, duration);
                this.screen.zoom(1.14, 700);
                this.screen.pan(BASE_WIDTH / 2, VIEW.height / 2 + 40, 700);
                this.hud.banner('FULL BURST!!', 'burst', 0.9);
                this.hud.setGauge(1, true);
            },

            /**
             * 特殊攻撃
             * type: 'missile'（兵士の後方から撃ち上げ）/ 'airstrike'（上空から降り注ぐ）
             */
            special_attack: ({ type = 'missile', count = 6, interval = 150, to = 0.05, label }) => {
                if (!this.boss) return;
                const air = type === 'airstrike';
                this.hud.banner(label ?? (air ? 'AIR STRIKE!!' : 'SPECIAL ATTACK!'), 'burst', 0.8);
                this.hud.setGauge(1, true);
                this.fireRate = Math.max(this.fireRate, 1.6);
                this.screen.zoom(air ? 1.08 : 1.1, 600);
                this.screen.pan(BASE_WIDTH / 2, VIEW.height / 2 + 30, 600);
                const per = Math.max(0, this.boss.hp - to) / count;
                for (let i = 0; i < count; i++) {
                    this.time.delayedCall(250 + i * interval, () => this.launchMissile(air, per, to));
                }
            },

            boss_defeat: ({ power = 'normal' }) => {
                if (!this.boss) return;
                const mega = power === 'mega';
                this.rumble = 0;
                this.screen.slowMotion(mega ? 0.1 : 0.15, mega ? 420 : 260, mega ? 500 : 400);
                this.screen.flash(mega ? 260 : 180, mega ? 0xfff0b0 : 0xffffff);
                this.boss.defeat({
                    power,
                    onFinal: () => {
                        this.shooting = false;
                        this.hud.hideBossBar();
                        this.hud.banner(mega ? 'GREAT VICTORY!!' : 'BOSS DEFEATED', 'victory', 0.8);
                        this.screen.zoom(1, 900);
                        this.screen.pan(BASE_WIDTH / 2, VIEW.height / 2, 900);
                    },
                });
            },

            flash_blackout: ({ duration = 700 }, { instant }) => {
                this.hud.hideAll(instant);
                if (instant) {
                    this.shooting = false;
                    this.screen.setBlack(true);
                    return;
                }
                const level = rarity.level;
                if (level === 0) {
                    // N：フラッシュなしで静かに暗転
                    this.screen.fadeToBlack(duration);
                    return;
                }
                this.screen.flash(level >= 2 ? 420 : 300, rarity.flash);
                if (level >= 3) {
                    this.screen.shake(500, 0.02);
                    this.time.delayedCall(220, () => this.screen.flash(380, 0xffffff));
                }
                this.time.delayedCall(250, () => this.screen.fadeToBlack(duration));
            },

            /** SSR：撃破後に空へ花火 */
            victory_fireworks: ({ count = 7, interval = 140 }) => {
                for (let i = 0; i < count; i++) {
                    this.time.delayedCall(i * interval, () => {
                        const x = Phaser.Math.Between(50, BASE_WIDTH - 50);
                        const y = Phaser.Math.Between(90, 300);
                        this.fx.particles.burst('firework', x, y, 40, 1.6);
                        this.fx.explosion.glow(x, y, 160, 0xffe070, 260);
                        this.screen.shake(80, 0.002);
                    });
                }
            },

            reward_reveal: () => {
                this.result.reveal(reward, rarity);
            },

            result_show: () => {
                this.result.showResult({ reward, rarity, kills: this.kills, time: this.timeline.elapsed });
            },
        };
    }

    // -----------------------------------------------------------------------

    /** R：グレネードを群れの中心へ投げ込む */
    throwGrenade(onBlast) {
        const alive = this.zombies.filter((z) => z.alive && z.z < 15);
        const pts = alive.map((z) => z.aimPoint());
        const target = pts.length
            ? { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.footY, 0) / pts.length }
            : { x: BASE_WIDTH / 2, y: 420 };
        const from = this.soldiers[6]?.muzzlePoint() ?? { x: BASE_WIDTH / 2, y: 640 };
        this.hud.banner('GRENADE!', 'burst', 0.4);
        this.missiles.push(new Missile(this, {
            texture: 'grenade',
            from,
            control: { x: (from.x + target.x) / 2, y: Math.min(from.y, target.y) - 260 },
            to: () => target,
            duration: 600,
            size: 16,
            endScale: 0.5,
            spin: 14,
            trail: false,
            onArrive: (p) => {
                this.fx.explosion.explode(p.x, p.y, 0.6, 'huge');
                this.fx.particles.burst('dust', p.x, p.y + 10, 20, 1.6);
                onBlast();
            },
        }));
    }

    /** 特殊攻撃の1発 */
    launchMissile(air, damage, floor) {
        if (!this.boss?.alive) return;
        const a = this.boss.aimPoint();
        const off = { x: Phaser.Math.FloatBetween(-0.3, 0.3) * a.w, y: Phaser.Math.FloatBetween(-0.3, 0.25) * a.h };
        const target = () => {
            const b = this.boss.aimPoint();
            return { x: b.x + off.x, y: b.y + off.y };
        };
        const from = air
            ? { x: Phaser.Math.Between(-40, BASE_WIDTH + 40), y: -60 }
            : { x: Phaser.Math.Between(30, BASE_WIDTH - 30), y: VIEW.height + 30 };
        const control = air
            ? { x: (from.x + a.x) / 2, y: 40 }
            : { x: from.x + (a.x - from.x) * 0.3, y: Phaser.Math.Between(120, 260) };
        this.missiles.push(new Missile(this, {
            texture: 'missile',
            from,
            control,
            to: target,
            duration: air ? 520 : 680,
            size: air ? 34 : 30,
            endScale: 0.55,
            onArrive: (p) => {
                if (!this.boss?.alive) return;
                this.fx.explosion.explode(p.x, p.y, a.s * 1.4, 'medium', air ? 0xffe070 : undefined);
                this.boss.takeDamage(damage, floor);
            },
        }));
    }

    spawnZombie(z = Phaser.Math.FloatBetween(14, 18)) {
        const X = Phaser.Math.FloatBetween(-0.72, 0.72);
        this.zombies.push(new Zombie(this, { X, z }));
    }

    onEnemyKilled() {
        this.kills++;
        this.hud.setKills(this.kills);
        if (!this.focus) this.hud.setGauge(Math.min(0.92, this.kills / (this.expectedKills ?? 26)));
    }

    pickTarget() {
        if (this.boss?.alive) return this.boss;
        const list = this.zombies.filter((z) => z.alive && z.z < 15 && z.fadeIn > 0.4);
        if (!list.length) return null;
        list.sort((a, b) => a.z - b.z);
        return list[Math.floor(Math.random() * Math.min(5, list.length))];
    }

    updateShooting(dt) {
        if (!this.shooting) return;
        const range = ACTORS.soldier.fireInterval;
        this.soldiers.forEach((s) => {
            if (!s.visible) return;
            s.cooldown -= dt * 1000 * this.fireRate;
            if (s.cooldown > 0) return;
            s.cooldown = Phaser.Math.Between(range[0], range[1]);
            const target = this.pickTarget();
            if (!target) return;
            s.fire();
            const isBoss = target === this.boss;
            this.bullets.fire(s.muzzlePoint(), target, {
                hit: this.hitMode || isBoss,
                lethal: this.lethal,
                heavy: this.focus,
                showDamage: isBoss && Math.random() < (this.focus ? 0.45 : 0.25),
            });
        });
    }

    update(_time, delta) {
        if (!this.timeline && this.params.mode === 'play') return;
        // 平滑化前の実経過時間で進め、重い端末でも演出時間が間延びしないようにする
        // （タブ復帰時などの大きな飛びは 250ms で打ち切る）
        const realDt = Math.min(this.game.loop.rawDelta || delta, 250);
        const dt = (realDt / 1000) * this.world.timeScale;
        this.clock += dt * 1000;

        this.timeline?.update(realDt);

        if (this.spawning) {
            this.spawning.timer -= dt;
            if (this.spawning.timer <= 0) {
                this.spawnZombie();
                this.spawning.timer = this.spawning.interval;
                if (--this.spawning.remaining <= 0) this.spawning = null;
            }
        }

        this.updateShooting(dt);

        if (this.rumble > 0 && Math.random() < dt * 8) this.screen.shake(90, 0.004);

        this.bg.update(dt);
        this.soldiers.forEach((s) => s.update(dt, this.clock));
        this.zombies.forEach((z) => z.update(dt, this.clock));
        this.zombies = this.zombies.filter((z) => !z.dead);
        this.boss?.update(dt, this.clock);
        this.bullets.update(dt);
        this.missiles.forEach((m) => m.update(dt));
        this.missiles = this.missiles.filter((m) => !m.done);
    }
}
