import { paint, place } from '../assets/textures.js';

/** 障害物を描く。大きさと位置は物理側の値をそのまま使う */
export default class ObstacleRenderer {
    constructor(scene, items) {
        this.scene = scene;
        this.items = items;
        this.views = items.map((item) => {
            const { type, size, length, width } = item.spec;
            const reach = (size ?? length) * 2 + 20;
            const key = paint(scene, `mg-${type}-${size ?? `${length}x${width}`}`, reach, reach, (ctx) => PAINTERS[type](ctx, item.spec), 5);
            // ピンの照りは左上から当てるので、回転させるのは羽根だけ
            return place(scene, item.x, item.y, key, 5);
        });
        this.setVisible(0);
    }

    setVisible(v) {
        this.views.forEach((o) => o.setAlpha(v));
    }

    /** 当たった障害物を一瞬大きくする */
    flash(body) {
        const view = this.views[this.items.findIndex((i) => i.body === body)];
        if (!view) return;
        this.scene.tweens.killTweensOf(view);
        view.setScale(1.45 / 5);
        this.scene.tweens.add({ targets: view, scale: 1 / 5, duration: 260, ease: 'Back.easeOut' });
    }

    update(alpha) {
        this.items.forEach((item, i) => {
            if (item.spec.type === 'spinner') this.views[i].rotation = item.prevAngle + (item.angle - item.prevAngle) * alpha;
        });
    }
}

function ball(ctx, size, [light, main, dark], rim) {
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = rim;
    disc(ctx, size);
    ctx.shadowColor = 'transparent';
    const r = size * 0.8;
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r);
    g.addColorStop(0, light);
    g.addColorStop(0.45, main);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    disc(ctx, r);
}

function disc(ctx, r) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
}

const PAINTERS = {
    pin: (ctx, { size }) => ball(ctx, size, ['#ffc9c0', '#ff2d3c', '#8a0014'], '#ffffff'),
    bump: (ctx, { size }) => ball(ctx, size, ['#ffffff', '#dbe3f2', '#8f9bb4'], '#f6f9ff'),
    bumper(ctx, { size }) {
        ball(ctx, size, ['#fff6cf', '#ffb31f', '#b45a00'], '#fff3c4');
        ctx.fillStyle = '#fff';
        disc(ctx, size * 0.28);
    },
    spinner(ctx, { length, width }) {
        ctx.shadowColor = '#4fe3ff';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#eafcff';
        ctx.beginPath();
        ctx.roundRect(-length / 2, -width / 2, length, width, width / 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#1590b8';
        disc(ctx, width * 0.36);
    },
};
