import { LIMITS } from '../config/gameConfig.js';
import { popText } from '../systems/AnimationSystem.js';

const WORDS = ['ガッ！', 'グサッ！', 'イテッ！', 'ゴンッ！', 'ギャー！'];

/** トゲに当たったとき: 白いフラッシュ、赤い粒、擬音 */
export default class DamageEffect {
    constructor(scene) {
        this.scene = scene;
        this.drops = scene.add.particles(0, 0, 'effects/drop', {
            emitting: false,
            maxAliveParticles: LIMITS.particles,
            speed: { min: 120, max: 380 },
            angle: { min: 200, max: 340 },
            gravityY: 900,
            scale: { start: 0.42, end: 0.12 },
            lifespan: { min: 350, max: 750 },
        }).setDepth(45);
    }

    hit(x, y, power, { text = true } = {}) {
        this.flash(x, y, 0.5 + power * 0.6);
        this.drops.explode(Math.round(5 + power * 9), x, y);
        if (text) popText(this.scene, x, y - 30, WORDS[Math.floor(Math.random() * WORDS.length)], { size: 26 + power * 12 });
    }

    /** 分離したパーツが当たったときの小さな粒 */
    small(x, y) {
        this.drops.explode(3, x, y);
    }

    flash(x, y, size, tint = 0xffffff) {
        const f = this.scene.add.image(x, y, 'effects/flash').setDepth(50).setAngle(Math.random() * 360).setTint(tint);
        f.setDisplaySize(120 * size, 120 * size);
        this.scene.tweens.add({ targets: f, scale: f.scale * 1.3, duration: 110, onComplete: () => f.destroy() });
    }
}
