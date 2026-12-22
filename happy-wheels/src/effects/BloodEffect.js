import { BLOOD } from '../config/gameConfig.js';

const lerp = ([a, b], t) => a + (b - a) * t;

/** 血しぶき。粒子は 1 つの Emitter で使い回し、同時に出る数にも上限を設ける */
export default class BloodEffect {
    constructor(scene) {
        this.scene = scene;
        this.dir = 0;
        this.power = 0; // 衝突の強さ 0〜1
        this.emitter = scene.add.particles(0, 0, 'dot', {
            emitting: false,
            angle: { onEmit: () => this.dir + (Math.random() * 2 - 1) * lerp(BLOOD.spread, this.power) },
            speed: { onEmit: () => lerp(BLOOD.speed, this.power) * (0.3 + Math.random() * 0.8) },
            scale: { onEmit: () => lerp(BLOOD.size, this.power) * (0.4 + Math.random() * 0.8), onUpdate: (p, k, t, v) => v * 0.997 },
            alpha: { start: 1, end: 0, ease: 'Quad.in' },
            lifespan: { min: BLOOD.lifespan[0], max: BLOOD.lifespan[1] },
            gravityY: BLOOD.gravityY,
            tint: BLOOD.colors,
            maxAliveParticles: BLOOD.maxAlive,
        }).setDepth(35);
        this.stains = [];
        this.nextStain = 0;
    }

    /** (nx, ny) は障害物からキャラクターへ向かう向き。衝突した方向の反対側へ飛び散らせる */
    splash(x, y, nx, ny, power, stain = true) {
        this.power = power;
        this.dir = toDeg(Math.atan2(ny, nx));
        this.emitter.emitParticleAt(x, y, Math.round(lerp(BLOOD.count, power) * (0.85 + Math.random() * 0.3)));
        if (stain) this.stain(x - nx * 3, y - ny * 3, power);
    }

    /** 壁やトゲに付く血 */
    stain(x, y, power) {
        let s = this.stains[this.nextStain];
        if (!s) {
            s = this.scene.add.image(0, 0, 'splat').setDepth(22);
            this.stains[this.nextStain] = s;
        }
        this.nextStain = (this.nextStain + 1) % BLOOD.maxStains;
        const size = lerp(BLOOD.stain, power) * (0.8 + Math.random() * 0.4);
        s.setPosition(x, y).setDisplaySize(size, size).setRotation(Math.random() * 6.28).setAlpha(0.9);
    }
}

const toDeg = (rad) => (rad * 180) / Math.PI;
