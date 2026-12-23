import Phaser from 'phaser';
import { marbleKeys, paint, place } from '../assets/textures.js';

const { ADD } = Phaser.BlendModes;

/** 中央のゴールの表示と、到達したときの演出。到達の判定は物理側（MarbleManager）が行う */
export default class GoalManager {
    constructor(scene, radius, particles, depth) {
        Object.assign(this, { scene, radius, particles, depth });
        paint(scene, 'mg-goal', radius * 2 + 24, radius * 2 + 24, (ctx) => paintGoal(ctx, radius));
        paint(scene, 'mg-rays', 160, 160, paintRays, 2);
        this.rays = place(scene, 0, 0, 'mg-rays', 2).setBlendMode(ADD).setDepth(depth.under);
        this.halo = place(scene, 0, 0, 'mg-glow', 2).setBlendMode(ADD).setTint(0xffb52e).setDepth(depth.under);
        this.disc = place(scene, 0, 0, 'mg-goal').setDepth(depth.under);
        this.burst = 0; // 到達した瞬間の強い発光（0〜1）
        this.setVisible(0);
    }

    setVisible(v) {
        this.visible = v;
        this.disc.setAlpha(v);
    }

    /** intensity: ゴールまでの近さ。近づくほど明るくなる */
    update(time, intensity) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.005);
        const power = Math.min(1, 0.3 + intensity * 0.5 + pulse * 0.15) + this.burst;
        this.rays.setRotation(time * 0.0004).setAlpha(Math.min(1, this.visible * power * 0.7)).setScale((0.36 + intensity * 0.08 + this.burst * 0.9));
        this.halo.setAlpha(Math.min(1, this.visible * power * 0.75)).setScale((1.05 + pulse * 0.08 + this.burst * 2.4) * (this.radius / 27));
    }

    /** ビー玉を渦を描いて吸い込む。first: 最初の 1 個 */
    absorb({ body, color }, first) {
        const { x, y } = body.position;
        const keys = marbleKeys(color);
        const { scene, particles, depth } = this;
        const parts = [keys.body, keys.gloss].map((key) => place(scene, x, y, key, 8).setDepth(depth.effect));
        const start = Math.atan2(y, x);
        const far = Math.hypot(x, y);
        if (first) scene.tweens.add({ targets: this, burst: 0.4, duration: 600, ease: 'Sine.easeIn' });
        scene.tweens.addCounter({
            from: 0,
            to: 1,
            duration: first ? 800 : 500,
            ease: 'Sine.easeIn',
            onUpdate: (tween) => {
                const k = tween.getValue();
                const a = start + k * Math.PI * 3;
                for (const p of parts) p.setPosition(Math.cos(a) * far * (1 - k), Math.sin(a) * far * (1 - k)).setScale((1 - k * 0.85) / 8);
            },
            onComplete: () => {
                parts.forEach((p) => p.destroy());
                particles.spark(0, 0, first ? 40 : 6);
                particles.ring(0, 0, first ? 80 : 40, 420, { tint: 0xffd766, alpha: first ? 1 : 0.6 });
            },
        });
    }

    /** カード公開の直前に、画面全体を光らせる */
    flash() {
        const { scene, particles, depth } = this;
        this.burst = 1;
        particles.spark(0, 0, 70);
        particles.ring(0, 0, 90, 500, { tint: 0xffd766 });
        particles.ring(0, 0, 210, 800, { alpha: 1 });
        const light = scene.add.rectangle(0, 0, 4000, 4000, 0xfff4d0).setDepth(depth.result).setAlpha(0.85);
        scene.tweens.add({ targets: light, alpha: 0, duration: 650, ease: 'Quad.easeOut', onComplete: () => light.destroy() });
    }
}

function paintGoal(ctx, R) {
    const g = ctx.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.1, 0, 0, R);
    g.addColorStop(0, '#fff8d2');
    g.addColorStop(0.45, '#ffcc3f');
    g.addColorStop(1, '#b86a00');
    ctx.shadowColor = '#ffbf3a';
    ctx.shadowBlur = 24;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    for (const [r, width, color] of [[R - 1.2, 2, '#fff2b8'], [R * 0.8, 1, 'rgba(110,55,0,0.55)']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.fillStyle = '#4a2300';
    ctx.font = `900 ${R * 0.5}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL', 0, 0.5, R * 1.45);
}

function paintRays(ctx) {
    const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 80);
    g.addColorStop(0, 'rgba(255,205,90,0.9)');
    g.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = g;
    for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const w = i % 2 ? 0.07 : 0.13;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 80, a - w, a + w);
        ctx.fill();
    }
}
