import Phaser from 'phaser';
import { LIMITS } from '../config/gameConfig.js';
import { popText } from '../systems/AnimationSystem.js';

const GRAZE_WORDS = ['ギリギリ！', 'セーフ！', 'スレスレ！', 'あぶねっ！'];
const toInt = (css) => Phaser.Display.Color.HexStringToColor(css).color;

/** 落下中の、レアリティごとの特別な見た目: 後光、軌跡、ギリギリ回避、復活 */
export default class RarityEffect {
    constructor(scene, { aura, trail }) {
        this.scene = scene;
        this.aura = scene.add.image(0, 0, 'effects/aura').setDepth(28).setDisplaySize(230, 230).setVisible(false);
        this.auraScale = this.aura.scale;
        this.trail = scene.add.particles(0, 0, 'effects/flame', {
            emitting: false,
            maxAliveParticles: LIMITS.particles,
            speedX: { min: -50, max: 50 },
            speedY: { min: -120, max: 30 },
            scale: { start: 0.62, end: 0.1 },
            rotate: { min: -25, max: 25 },
            lifespan: { min: 280, max: 480 },
        }).setDepth(27);
        this.stars = scene.add.particles(0, 0, 'effects/star', {
            emitting: false,
            maxAliveParticles: LIMITS.particles,
            speed: { min: 120, max: 420 },
            gravityY: 500,
            rotate: { start: 0, end: 360 },
            scale: { start: 0.5, end: 0.1 },
            lifespan: { min: 400, max: 800 },
        }).setDepth(47);
        this.time = 0;
        this.trailTime = 0;
        this.setLook({ aura, trail });
    }

    setLook({ aura, trail }) {
        this.hasTrail = !!trail;
        this.auraColor = aura;
        if (trail) this.trail.setParticleTint(toInt(trail));
        if (aura) this.aura.setTint(toInt(aura));
    }

    /** falling: 落下中だけ表示する */
    update(hero, delta, falling) {
        this.aura.setVisible(falling && !!this.auraColor);
        if (!falling) return;
        this.time += delta;
        const { x, y } = hero.torso.view;
        // わざとコマ数を落として、カクカク回す
        const frame = Math.floor(this.time / 90);
        this.aura.setPosition(x, y).setAngle(frame * 11).setScale(this.auraScale * (frame % 2 ? 1 : 1.08));
        this.trailTime += delta;
        if (this.hasTrail && this.trailTime > 45) {
            this.trailTime = 0;
            this.trail.explode(this.auraColor ? 2 : 1, x + Phaser.Math.Between(-30, 30), y - 30);
        }
    }

    graze(x, y, side) {
        this.stars.setParticleTint(0xfff04a);
        this.stars.explode(8, x, y);
        popText(this.scene, x - side * 110, y - 90, GRAZE_WORDS[Math.floor(Math.random() * GRAZE_WORDS.length)], { size: 36, color: '#8df0ff', hold: 520 });
    }

    /** 無敵中に当たったときの火花 */
    spark(x, y) {
        this.stars.setParticleTint(this.auraColor ? toInt(this.auraColor) : 0xffffff);
        this.stars.explode(8, x, y);
    }

    /** 復活。hero は作り直した全身。バラバラの位置（from）から集まってきて、元の姿に戻る */
    revive(hero, from, color, duration) {
        const { scene } = this;
        const tint = toInt(color);
        for (const part of hero.list) {
            const { view, body } = part;
            const start = from[part.name] ?? { x: hero.x + (Math.random() * 2 - 1) * 260, y: hero.y - 520, rotation: Math.random() * 6 };
            view.setPosition(start.x, start.y).setRotation(start.rotation);
            scene.tweens.add({ targets: view, x: body.position.x, y: body.position.y, rotation: body.angle, duration, ease: 'Back.easeIn' });
        }
        const { x, y } = hero;
        const halo = scene.add.image(x, y, 'effects/aura').setDepth(28).setTint(tint).setScale(0.05);
        scene.tweens.add({ targets: halo, scale: this.auraScale * 2.6, angle: 160, duration: duration + 200, ease: 'Quad.easeOut', onComplete: () => halo.destroy() });
        popText(scene, x, y - 150, '復活！！', { size: 62, color, hold: duration + 250 });
    }

    reviveDone(x, y, color) {
        this.stars.setParticleTint(toInt(color));
        this.stars.explode(26, x, y);
        this.scene.cameras.main.flash(160, 255, 255, 255);
    }
}
