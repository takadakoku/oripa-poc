import { IMPACT } from '../config/gameConfig.js';

const lerp = ([a, b], t) => a + (b - a) * t;

/** 光・火花・爆発。衝突とゴールの両方で使う */
export default class HitEffect {
    constructor(scene, color) {
        this.scene = scene;
        this.color = color;
        this.lastExplosion = -Infinity;
        this.sparks = scene.add.particles(0, 0, 'spark', {
            emitting: false,
            angle: { min: 0, max: 360 },
            speed: { min: 160, max: 460 },
            scale: { start: 0.55, end: 0 },
            lifespan: { min: 220, max: 520 },
            gravityY: 500,
            blendMode: 'ADD',
            tint: [0xffffff, 0xffe08a, 0xff9a2e],
            maxAliveParticles: 90,
        }).setDepth(41);
        this.embers = scene.add.particles(0, 0, 'glow', {
            emitting: false,
            angle: { min: 0, max: 360 },
            speed: { min: 60, max: 330 },
            scale: { start: 0.3, end: 0 },
            lifespan: { min: 350, max: 900 },
            blendMode: 'ADD',
            tint: [0xffd23c, 0xff8a1e, 0xff3d6e, 0xfff3b8],
            maxAliveParticles: 80,
        }).setDepth(40);
        this.smoke = scene.add.particles(0, 0, 'glow', {
            emitting: false,
            angle: { min: 0, max: 360 },
            speed: { min: 30, max: 170 },
            scale: { start: 0.5, end: 1.5 },
            alpha: { start: 0.75, end: 0 },
            lifespan: { min: 600, max: 1300 },
            gravityY: -90,
            tint: [0x2a2624, 0x4a4541, 0x6b645e],
            maxAliveParticles: 40,
        }).setDepth(37);
    }

    /** 爆発の煙 */
    puff(x, y, count) {
        this.smoke.emitParticleAt(x, y, count);
    }

    setTimeScale(v) {
        for (const e of [this.sparks, this.embers, this.smoke]) e.timeScale = v;
    }

    /** 一度きりの画像を出し、広げながら消して破棄する */
    pop(key, x, y, size, tint, duration, alpha = 0.9) {
        const img = this.scene.add.image(x, y, key).setTint(tint).setBlendMode('ADD').setAlpha(alpha).setDepth(39);
        img.setDisplaySize(size * 0.3, size * 0.3);
        const scale = img.scaleX / 0.3;
        this.scene.tweens.add({
            targets: img, scaleX: scale, scaleY: scale, alpha: 0, duration, ease: 'Cubic.out',
            onComplete: () => img.destroy(),
        });
    }

    hit(x, y, power, strong, cfg) {
        this.shake(power, strong ? cfg.shake : 0);
        if (cfg.glow) this.pop('glow', x, y, cfg.glow * (0.8 + power * 0.9), this.color, 260);
        const n = cfg.sparks[strong ? 1 : 0];
        if (n) this.sparks.emitParticleAt(x, y, n);
        if (strong && cfg.explosion && this.scene.time.now - this.lastExplosion > 450) {
            this.lastExplosion = this.scene.time.now;
            this.explode(x, y, 240, 16);
        }
    }

    /** 衝突の強さに応じた画面揺れ。弱い揺れで、続いている強い揺れを上書きしない */
    shake(power, extra) {
        const { from, intensity, duration } = IMPACT.shake;
        if (power < from) return;
        const cam = this.scene.cameras.main;
        const amount = lerp(intensity, power) + extra * power;
        const running = cam.shakeEffect.isRunning ? cam.shakeEffect.intensity.x : 0;
        if (amount >= running) cam.shake(lerp(duration, power), amount, true);
    }

    explode(x, y, size, count) {
        this.pop('glow', x, y, size * 1.4, 0xffc832, 420);
        this.pop('ring', x, y, size, 0xfff0b0, 420);
        this.embers.emitParticleAt(x, y, count);
    }
}
