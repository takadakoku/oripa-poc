import { paint, place } from '../assets/textures.js';

const COLORS = ['#4fb4ff', '#45d694', '#ff9a3f', '#ff7ac8', '#ffd84a'];
const RADIUS = 13;

/**
 * 倍率ポイント（オプション）。通った玉に反応して光り、onHit と音の合図を出すだけ。
 * 玉の位置を読むだけで、物理演算にも当選結果にも影響しない。
 *
 * 使うのは MarbleGame.js の extensions だけ。機能ごと消すときは、このファイルと、その 1 行と、設定を消す。
 */
export default class MultiplierManager {
    constructor({ scene, config, flow, particles, onSound, depth }) {
        Object.assign(this, { scene, particles, onSound });
        this.manager = flow.marbles;
        const { values, at = [], onHit = () => {} } = config.multiplierConfig;
        this.onHit = onHit;
        const { track } = flow;
        this.points = values.map((value, i) => {
            const progress = at[i] ?? (i + 1) / (values.length + 1);
            const { x, y } = track.point(track.angleAt(progress));
            const color = COLORS[i % COLORS.length];
            const key = paint(scene, `mg-multi-${value}-${i}`, RADIUS * 2 + 12, RADIUS * 2 + 12, (ctx) => paintBadge(ctx, `×${value}`, color), 5);
            const badge = place(scene, x, y, key, 5).setDepth(depth.under).setAlpha(0);
            scene.tweens.add({ targets: badge, alpha: 1, duration: 500, delay: 700 + i * 110 });
            return { value, progress, x, y, badge, tint: parseInt(color.slice(1), 16), passed: new Set() };
        });
    }

    update() {
        for (const point of this.points) {
            for (const { id, progress } of this.manager.marbles) {
                if (progress < point.progress || point.passed.has(id)) continue;
                point.passed.add(id); // 跳ね返って通り直しても、1 個につき 1 回だけ
                this.hit(point, id);
            }
        }
    }

    hit({ value, x, y, badge, tint }, marbleId) {
        this.scene.tweens.killTweensOf(badge);
        badge.setAlpha(1).setScale(1.7 / 5);
        this.scene.tweens.add({ targets: badge, scale: 1 / 5, duration: 520, ease: 'Back.easeOut' });
        this.particles.spark(x, y, 24);
        this.particles.ring(x, y, 44, 520, { key: 'mg-glow', tint, alpha: 0.9 });
        this.particles.ring(x, y, 34, 520, { tint });
        this.onSound('multiplier', { value });
        this.onHit({ value, marbleId });
    }
}

function paintBadge(ctx, text, color) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#0c0d14';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, RADIUS - 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.font = `900 ${text.length > 4 ? 8.5 : 13}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0.5, RADIUS * 1.75);
}
