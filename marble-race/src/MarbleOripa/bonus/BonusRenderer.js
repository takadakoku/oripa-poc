import { paint, place } from '../assets/textures.js';
import { BONUS_RADIUS } from './BonusPoints.js';

const COLORS = { 2: '#35e08a', 3: '#36b6ff', 5: '#ff4fc3', 10: '#ffc928' };
const colorOf = (value) => COLORS[value] ?? '#ffffff';
const number = (color) => parseInt(color.slice(1), 16);

/** 増殖ボーナスの表示と、取得したときの演出 */
export default class BonusRenderer {
    constructor(scene, points, particles, depth) {
        Object.assign(this, { scene, particles, depth });
        this.views = new Map(points.map((point) => {
            const color = colorOf(point.value);
            const size = BONUS_RADIUS * 2 + 14;
            const glow = place(scene, point.x, point.y, 'mg-glow', 2).setBlendMode('ADD').setTint(number(color)).setDepth(depth.under);
            const badge = place(scene, point.x, point.y, paint(scene, `mg-bonus-${point.value}`, size, size, (ctx) => paintBadge(ctx, `×${point.value}`, color), 5), 5).setDepth(depth.under);
            return [point, { glow, badge }];
        }));
        this.setVisible(0);
    }

    setVisible(v) {
        this.visible = v;
        for (const { badge } of this.views.values()) badge.setAlpha(v);
    }

    update(time) {
        for (const { badge, glow } of this.views.values()) {
            const pulse = 0.5 + 0.5 * Math.sin(time * 0.006 + badge.x);
            badge.setScale((1 + pulse * 0.07) / 5);
            glow.setAlpha(this.visible * (0.45 + pulse * 0.35)).setScale(0.62 + pulse * 0.12);
        }
    }

    take({ bonus, before, after }) {
        const { scene, particles, depth } = this;
        const { x, y, value } = bonus;
        const { badge, glow } = this.views.get(bonus);
        this.views.delete(bonus);
        glow.destroy();
        scene.tweens.add({ targets: badge, scale: 2.6 / 5, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => badge.destroy() });
        const tint = number(colorOf(value));
        particles.spark(x, y, 45);
        particles.ring(x, y, 70, 600, { key: 'mg-glow', tint, alpha: 1 });
        particles.ring(x, y, 60, 650, { tint });
        particles.ring(x, y, 110, 900, { tint, alpha: 0.6 });

        // 増えた数を、画面からはみ出さない位置に一時表示する
        const text = (dy, content, size) => scene.add.text(0, dy, content, { fontFamily: 'sans-serif', fontStyle: '900', fontSize: size, color: '#ffffff', stroke: '#14060a', strokeThickness: size * 0.24 }).setOrigin(0.5).setResolution(5);
        const label = scene.add.container(Math.max(-120, Math.min(120, x)), Math.max(-140, Math.min(150, y)), [
            text(-14, `×${value}`, 40).setTint(tint),
            text(16, `${before} → ${after}個`, 17),
        ]).setDepth(depth.effect + 1).setScale(0.2);
        scene.tweens.chain({
            targets: label,
            tweens: [
                { scale: 1, duration: 260, ease: 'Back.easeOut' },
                { y: label.y - 16, alpha: 0, duration: 420, delay: 750 },
            ],
            onComplete: () => label.destroy(),
        });
    }
}

function paintBadge(ctx, text, color) {
    const R = BONUS_RADIUS;
    const g = ctx.createRadialGradient(-R * 0.3, -R * 0.4, 1, 0, 0, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, color);
    g.addColorStop(1, '#101020');
    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = `900 ${text.length > 2 ? 11.5 : 14}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(10,8,24,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(text, 0, 0.6);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, 0, 0.6);
}
