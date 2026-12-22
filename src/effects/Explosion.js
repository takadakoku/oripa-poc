import Phaser from 'phaser';
import { LAYER } from '../config/gameConfig.js';

const ADD = Phaser.BlendModes.ADD;

const POWER = {
    small: { size: 0.8, fire: 8, smoke: 4, sparks: 10, debris: 4, ring: false, shake: [80, 0.003], flash: 70 },
    medium: { size: 1.3, fire: 14, smoke: 6, sparks: 16, debris: 8, ring: true, shake: [120, 0.006], flash: 110 },
    big: { size: 2.0, fire: 18, smoke: 7, sparks: 20, debris: 10, ring: true, shake: [160, 0.012], flash: 150 },
    huge: { size: 3.2, fire: 40, smoke: 16, sparks: 50, debris: 30, ring: true, shake: [700, 0.03], flash: 320 },
};

/**
 * 爆発・着弾・撃破のエフェクトを組み立てる。
 * パーティクルは ParticleEffect、閃光や衝撃波は Phaser の tween で動かす。
 */
export default class Explosion {
    constructor(scene, particles, screen) {
        this.scene = scene;
        this.particles = particles;
        this.screen = screen;
        this.damageTexts = [];
    }

    /** 拡大しながら消える光 */
    glow(x, y, size, tint = 0xffd890, duration = 200) {
        const img = this.scene.add.image(x, y, 'glow').setBlendMode(ADD).setDepth(LAYER.particles + 1).setTint(tint);
        const base = size / img.frame.width;
        img.setScale(base * 0.4);
        this.scene.tweens.add({
            targets: img,
            scale: base,
            alpha: 0,
            duration,
            ease: 'Quad.easeOut',
            onComplete: () => img.destroy(),
        });
    }

    shockwave(x, y, size, tint = 0xffe0b0, duration = 420) {
        const img = this.scene.add.image(x, y, 'ring').setBlendMode(ADD).setDepth(LAYER.particles + 1).setTint(tint);
        const base = size / img.frame.width;
        img.setScale(base * 0.1, base * 0.05);
        this.scene.tweens.add({
            targets: img,
            scaleX: base,
            scaleY: base * 0.45,
            alpha: 0,
            duration,
            ease: 'Cubic.easeOut',
            onComplete: () => img.destroy(),
        });
    }

    /** 爆発。s は奥行きスケール（1/z） */
    explode(x, y, s, power = 'medium', tint = 0xffd080) {
        const p = POWER[power];
        const size = Math.min(2.6, Math.max(0.35, s * p.size * 2.2));
        const fx = this.particles;
        this.glow(x, y, 120 * size, tint, p.flash * 1.4);
        fx.burst('fire', x, y, p.fire, size);
        fx.burst('smoke', x, y - 4 * size, p.smoke, size);
        fx.burst('spark', x, y, p.sparks, size);
        fx.burst('debris', x, y, p.debris, size);
        fx.burst('embers', x, y, p.sparks * 0.5, size);
        if (p.ring) this.shockwave(x, y + 10 * size, 360 * size, tint === 0xffd080 ? 0xffe0b0 : tint);
        this.screen.shake(p.shake[0], p.shake[1]);
        if (power === 'huge') {
            this.screen.flash(260, 0xffffff);
            this.shockwave(x, y + 10 * size, 420 * size, 0xffb060, 700);
            fx.burst('dust', x, y + 30 * size, 24, size);
        }
    }

    /** 雑魚ゾンビの撃破（緑の飛沫と煙） */
    splat(x, y, s) {
        const size = Math.max(0.35, s * 2.4);
        this.particles.burst('gore', x, y, 14, size);
        this.particles.burst('smoke', x, y, 3, size * 0.8);
        this.particles.burst('spark', x, y, 6, size);
        this.glow(x, y, 120 * size, 0xb0ff90, 140);
    }

    /** 着弾 */
    impact(x, y, s, heavy = false) {
        const size = Math.max(0.35, s * (heavy ? 3.2 : 2.2));
        this.particles.burst('spark', x, y, heavy ? 7 : 4, size);
        this.particles.burst('gore', x, y, heavy ? 3 : 2, size * 0.8);
        if (heavy) this.glow(x, y, 90 * size, 0xffe0a0, 90);
    }

    /** 外れ弾が地面で跳ねる */
    ricochet(x, y, s) {
        const size = Math.max(0.35, s * 2);
        this.particles.burst('spark', x, y, 3, size);
        this.particles.burst('dust', x, y, 1, size * 0.6);
    }

    /** ダメージ数値（使い回し） */
    damageNumber(x, y, big = false) {
        let t = this.damageTexts.find((o) => !o.visible);
        if (!t) {
            if (this.damageTexts.length >= 24) return;
            t = this.scene.add.text(0, 0, '', {
                fontFamily: '"Black Ops One", Impact, sans-serif',
                fontSize: '20px',
                color: '#ffffff',
                stroke: '#7a1a00',
                strokeThickness: 4,
                resolution: 2,
            }).setOrigin(0.5).setDepth(LAYER.bullets + 5);
            this.damageTexts.push(t);
        }
        const value = Math.round(Phaser.Math.Between(big ? 900 : 240, big ? 2400 : 680));
        t.setText(String(value))
            .setColor(big ? '#ffe14a' : '#ffffff')
            .setPosition(x + Phaser.Math.Between(-24, 24), y + Phaser.Math.Between(-10, 10))
            .setScale(big ? 1.25 : 0.9)
            .setAlpha(1)
            .setVisible(true);
        this.scene.tweens.add({
            targets: t,
            y: t.y - 34,
            alpha: 0,
            scale: t.scale * 0.8,
            duration: 520,
            ease: 'Cubic.easeOut',
            onComplete: () => t.setVisible(false),
        });
    }
}
