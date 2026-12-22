import Phaser from 'phaser';

const toInt = (css) => Phaser.Display.Color.HexStringToColor(css).color;
const CONFETTI = [0xe8483a, 0xf7e14b, 0x59b75c, 0x4a90d9, 0xffffff];

/** カード公開時の、レアリティごとの背景と粒。ResultScene の座標（画面中央が原点）で描く */
export default class RevealEffect {
    constructor(scene, config) {
        this.scene = scene;
        this.config = config;
        this.rays = scene.add.graphics().setDepth(0).setVisible(false);
        this.smoke = scene.add.particles(0, 0, 'effects/smoke', {
            emitting: false, speed: { min: 60, max: 260 }, angle: { min: 180, max: 360 }, scale: { start: 0.5, end: 0.1 }, lifespan: 500,
        }).setDepth(4);
        this.stars = scene.add.particles(0, 0, 'effects/star', {
            emitting: false, speed: { min: 250, max: 720 }, gravityY: 700, rotate: { start: 0, end: 400 },
            scale: { start: 0.85, end: 0.15 }, lifespan: { min: 700, max: 1300 }, tint: toInt(config.color),
        }).setDepth(5);
        this.time = 0;
    }

    /** 放射は平らな色の三角形。回転もコマ送りにする */
    showRays(y, radius) {
        const { rays: colors } = this.config;
        if (!colors) return;
        const g = this.rays.clear().setPosition(0, y).setVisible(true);
        const n = 12 * Math.max(1, Math.round(colors.length / 2));
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const w = (Math.PI / n) * 1.04;
            g.fillStyle(toInt(colors[i % colors.length]), i % 2 && colors.length > 2 ? 0.95 : 0.85);
            g.fillTriangle(0, 0, Math.cos(a - w) * radius, Math.sin(a - w) * radius, Math.cos(a + w) * radius, Math.sin(a + w) * radius);
        }
    }

    burst(x, y, width) {
        const { config, scene } = this;
        this.smoke.explode(10, x, y);
        if (config.burst) this.stars.explode(config.burst, x, y - 120);
        if (config.flash) scene.cameras.main.flash(180, 255, 255, 255);
        if (config.shake) scene.cameras.main.shake(320, config.shake);
        if (config.confetti) this.rain(width);
    }

    rain(width, top = -this.scene.view.height / 2 - 20) {
        this.confetti = this.scene.add.particles(0, top, 'effects/confetti', {
            x: { min: -width / 2, max: width / 2 },
            speedY: { min: 120, max: 260 }, speedX: { min: -50, max: 50 },
            rotate: { start: 0, end: 540 }, lifespan: 5000, frequency: 70, tint: CONFETTI, maxAliveParticles: 70,
        }).setDepth(6);
    }

    update(delta) {
        this.time += delta;
        this.rays.setAngle(Math.floor(this.time / 100) * 1.6);
    }
}
