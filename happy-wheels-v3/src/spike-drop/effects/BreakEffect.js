import { LIMITS } from '../config/gameConfig.js';
import { popText } from '../systems/AnimationSystem.js';

/** パーツの分離・トゲの破壊・着地: 煙と破片 */
export default class BreakEffect {
    constructor(scene) {
        this.scene = scene;
        this.smoke = scene.add.particles(0, 0, 'effects/smoke', {
            emitting: false,
            maxAliveParticles: LIMITS.particles,
            speed: { min: 40, max: 170 },
            scale: { start: 0.4, end: 0.08 },
            rotate: { min: 0, max: 360 },
            lifespan: { min: 260, max: 520 },
        }).setDepth(44);
        this.shards = scene.add.particles(0, 0, 'effects/shard', {
            emitting: false,
            maxAliveParticles: LIMITS.particles,
            speed: { min: 180, max: 560 },
            gravityY: 1100,
            rotate: { start: 0, end: 540 },
            scale: { min: 0.3, max: 0.65 },
            lifespan: { min: 450, max: 850 },
        }).setDepth(46);
    }

    detach(x, y) {
        this.smoke.explode(3, x, y);
        popText(this.scene, x, y - 36, 'ポンッ！', { size: 24, color: '#3d7fb8', hold: 300 });
    }

    /** パーツは外れなかったときの、細かい破片 */
    scrap(x, y) {
        this.shards.explode(5, x, y);
    }

    smash(x, y) {
        this.shards.explode(7, x, y);
        this.smoke.explode(2, x, y);
    }

    /** UR がトゲを突破したとき */
    breakthrough(x, y) {
        this.shards.explode(14, x, y);
        this.smoke.explode(5, x, y);
        popText(this.scene, x, y - 60, 'バキィッ！！', { size: 42, color: '#d9680f', hold: 350 });
    }

    land(x, y, big) {
        for (const dx of [-60, -25, 25, 60]) this.smoke.explode(big ? 6 : 4, x + dx, y - 8);
        if (big) this.shards.explode(16, x, y - 10);
        popText(this.scene, x, y - 120, big ? 'ズドーン！！' : 'ドサッ！', { size: big ? 54 : 38, color: '#6a5140' });
    }
}
