import Phaser from 'phaser';
import { ACTORS, project, fogAlpha, depthFromZ } from '../config/gameConfig.js';

const CFG = ACTORS.boss;

/**
 * ボスゾンビ。HP は 0〜1 の割合で管理し、演出タイミングに合わせて減らす。
 * variant（gameConfig の ACTORS.boss.variants）で大きさ・色・オーラを切り替える。
 */
export default class BossZombie {
    constructor(scene, variant = 'giant') {
        this.scene = scene;
        this.v = CFG.variants[variant] ?? CFG.variants.giant;
        this.X = 0;
        this.z = CFG.spawnZ;
        this.alive = true;
        this.hp = 1;
        this.flashTime = 0;
        this.shake = 0;
        this.sink = 0;
        this.sprite = scene.add.sprite(0, 0, CFG.texture).setOrigin(0.5, 1).setAlpha(0);
        this.sprite.play(`${CFG.texture}-walk`);
        if (this.v.tint) this.sprite.setTint(this.v.tint);

        // 大型ボスの禍々しいオーラ
        if (this.v.aura) {
            this.aura = scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setTint(this.v.aura).setAlpha(0);
            this.auraPulse = 0;
        }
        this.onHpChange = null;
        this.update(0, 0);
    }

    get scale() {
        return 1 / this.z;
    }

    /** 奥から迫ってきて停止、着地の衝撃 */
    enter(duration = 1000, onArrive) {
        this.scene.tweens.add({
            targets: this,
            z: this.v.stopZ,
            duration,
            ease: 'Sine.easeOut',
            onComplete: () => onArrive?.(),
        });
    }

    aimPoint() {
        const s = this.sprite;
        return { x: s.x, y: s.y - s.displayHeight * CFG.hitV, s: this.scale, footY: s.y, w: s.displayWidth, h: s.displayHeight };
    }

    /** strong: 白く光らせる（大ダメージ用）。通常は赤みを帯びる程度 */
    flash(strong = false) {
        this.flashTime = strong ? 0.07 : 0.04;
        this.sprite.clearTint();
        if (strong) this.sprite.setTintFill(0xffffff);
        else this.sprite.setTint(0xff9a8a);
    }

    restoreTint() {
        this.sprite.clearTint(); // setTintFill の塗りつぶしモードを解除してから色を戻す
        if (!this.alive) this.sprite.setTint(0xff6040);
        else if (this.v.tint) this.sprite.setTint(this.v.tint);
        else this.sprite.clearTint();
    }

    /** 通常弾の被弾（HP は少しだけ減る） */
    hit(damage = 1) {
        if (!this.alive) return false;
        this.flash();
        this.shake = Math.max(this.shake, 1.2);
        if (!this.drain) this.setHp(Math.max(this.v.hpFloor, this.hp - 0.0035 * damage));
        return false;
    }

    /** 特殊攻撃などの大ダメージ（HP を直接減らす） */
    takeDamage(amount, floor = 0.02) {
        if (!this.alive) return;
        this.drain = null;
        this.flash(true);
        this.shake = 7;
        this.setHp(Math.max(floor, this.hp - amount));
    }

    setHp(v) {
        this.hp = v;
        this.onHpChange?.(v);
    }

    /** 指定時間かけて HP を target まで減らす（集中砲火） */
    drainTo(target, duration) {
        this.drain = { from: this.hp, to: target, t: 0, duration: Math.max(1, duration) / 1000 };
    }

    update(dt, time) {
        const p = project(this.X, this.z);
        const h = this.v.height * p.s;
        const jitter = this.shake > 0 ? (Math.random() - 0.5) * this.shake * 2 : 0;
        const breathe = 1 + Math.sin(time * 0.004) * 0.012;
        this.sprite.setPosition(p.x + jitter, p.y + this.sink);
        this.sprite.setScale((h / this.sprite.frame.height) * breathe, h / this.sprite.frame.height);
        this.sprite.setDepth(depthFromZ(this.z));
        if (this.alive) this.sprite.setAlpha(Math.min(1, fogAlpha(this.z) * 1.4));

        if (this.aura) {
            this.auraPulse += dt;
            const size = h * 1.5 * (1 + Math.sin(this.auraPulse * 6) * 0.06);
            this.aura.setPosition(p.x, p.y - h * 0.5 + this.sink);
            this.aura.setScale(size / this.aura.frame.width);
            this.aura.setDepth(this.sprite.depth - 1);
            this.aura.setAlpha(this.alive ? this.sprite.alpha * 0.55 : Math.max(0, this.aura.alpha - dt * 2));
        }

        if (this.drain && this.alive) {
            this.drain.t += dt;
            const k = Math.min(1, this.drain.t / this.drain.duration);
            const eased = 1 - Math.cos((k * Math.PI) / 2); // 序盤はゆっくり、終盤で一気に削る
            this.setHp(this.drain.from + (this.drain.to - this.drain.from) * eased);
            if (k >= 1) this.drain = null;
        }

        this.shake = Math.max(0, this.shake - dt * 8);
        if (this.flashTime > 0) {
            this.flashTime -= dt;
            if (this.flashTime <= 0) this.restoreTint();
        }
    }

    /**
     * 撃破シーケンス（連鎖爆発 → 大爆発）
     * @param {'normal'|'mega'} power mega は爆発数・規模を増やし金色の閃光を足す
     */
    defeat({ power = 'normal', onFinal } = {}) {
        const mega = power === 'mega';
        const explosions = mega ? 14 : 8;
        const interval = mega ? 85 : 95;
        this.alive = false;
        this.drain = null;
        this.setHp(0);
        this.sprite.anims.stop();
        this.sprite.clearTint();
        this.sprite.setTint(0xff6040);
        const fx = this.scene.fx;

        for (let i = 0; i < explosions; i++) {
            this.scene.time.delayedCall(i * interval, () => {
                const a = this.aimPoint();
                const x = a.x + Phaser.Math.FloatBetween(-0.38, 0.38) * a.w;
                const y = a.footY - Phaser.Math.FloatBetween(0.25, 0.95) * a.h;
                fx.explosion.explode(x, y, a.s * 1.6, 'big', mega && i % 3 === 0 ? 0xffe070 : undefined);
                this.shake = 6;
            });
        }
        this.scene.time.delayedCall(explosions * interval + 80, () => {
            const a = this.aimPoint();
            fx.explosion.explode(a.x, a.y, a.s * 2.4, 'huge', mega ? 0xffe070 : undefined);
            if (mega) {
                this.scene.time.delayedCall(160, () => fx.explosion.shockwave(a.x, a.y, 900, 0xffd24a, 900));
                fx.particles.burst('firework', a.x, a.y, 60, 2);
            }
            this.scene.tweens.add({ targets: this.sprite, alpha: 0, duration: 280, ease: 'Quad.easeIn' });
            this.scene.tweens.add({ targets: this, sink: 40, duration: 380, ease: 'Quad.easeIn' });
            onFinal?.();
        });
        return explosions * interval + 80;
    }
}
