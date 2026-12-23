import { popText } from '../systems/AnimationSystem.js';

const WORDS = ['ガッ！', 'グサッ！', 'イテッ！', 'ゴンッ！', 'ギャー！'];

/** トゲに当たったとき: 血しぶきと擬音。UR がトゲを壊したときの閃光もここ */
export default class DamageEffect {
    constructor(scene, blood) {
        this.scene = scene;
        this.blood = blood;
    }

    hit(x, y, power, velocity, { text = true } = {}) {
        this.blood.burst(x, y, Math.round(14 + power * 20), velocity, 3.5 + power * 2);
        if (text) popText(this.scene, x, y - 30, WORDS[Math.floor(Math.random() * WORDS.length)], { size: 22 + power * 8 });
    }

    /** 小さな破損や、分離したパーツが当たったとき */
    small(x, y, velocity = { x: 0, y: 0 }) {
        this.blood.burst(x, y, 6, velocity, 2.6);
    }

    flash(x, y, size, tint) {
        const f = this.scene.add.image(x, y, 'effects/flash').setDepth(50).setAngle(Math.random() * 360).setTint(tint);
        f.setDisplaySize(120 * size, 120 * size);
        this.scene.tweens.add({ targets: f, scale: f.scale * 1.3, duration: 110, onComplete: () => f.destroy() });
    }
}
