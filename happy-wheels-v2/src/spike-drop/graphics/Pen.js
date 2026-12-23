/** 描画する解像度（論理 1px あたり）。拡大されてもぼやけない程度にする */
const RES = 2.5;
const INK = '#1c1a18';

/**
 * マウスで描いたような、歪んで太さの揃わない線のペン。
 * すべての図形を短い線分に分け、頂点と線の太さを少しずつずらして描く。
 */
export default class Pen {
    constructor(ctx, seed = 1) {
        this.ctx = ctx;
        this.seed = seed;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
    }

    /** 毎回同じ絵になるよう、種つきの乱数を使う（-1〜1） */
    rand() {
        this.seed = (this.seed * 16807) % 2147483647;
        return (this.seed / 2147483647) * 2 - 1;
    }

    /** 多角形・折れ線 */
    poly(points, { fill, stroke = INK, width = 1.7, closed = true, rough = 0.7, step = 9 } = {}) {
        const { ctx } = this;
        const path = [points[0]];
        const n = closed ? points.length : points.length - 1;
        for (let i = 0; i < n; i++) {
            const [ax, ay] = points[i];
            const [bx, by] = points[(i + 1) % points.length];
            const k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
            for (let j = 1; j <= k; j++) {
                const t = j / k;
                const r = j === k && i === n - 1 ? 0 : rough;
                path.push([ax + (bx - ax) * t + this.rand() * r, ay + (by - ay) * t + this.rand() * r]);
            }
        }
        if (fill) {
            ctx.beginPath();
            path.forEach(([x, y]) => ctx.lineTo(x, y));
            ctx.closePath();
            ctx.fillStyle = fill;
            ctx.fill();
        }
        if (stroke) {
            ctx.strokeStyle = stroke;
            for (let i = 1; i < path.length; i++) {
                ctx.lineWidth = width * (1 + this.rand() * 0.28);
                ctx.beginPath();
                ctx.moveTo(...path[i - 1]);
                ctx.lineTo(...path[i]);
                ctx.stroke();
            }
        }
        return this;
    }

    line(points, opts = {}) {
        return this.poly(points, { closed: false, ...opts, fill: undefined });
    }

    ellipse(x, y, rx, ry = rx, opts = {}) {
        const n = Math.max(10, Math.round((rx + ry) * 0.9));
        const pts = Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
        });
        return this.poly(pts, { rough: 0.35, step: 99, ...opts });
    }

    /** 弧（口・ひげなど）。角度は度 */
    arc(x, y, rx, ry, from, to, opts = {}) {
        const n = 8;
        const pts = Array.from({ length: n + 1 }, (_, i) => {
            const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
            return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
        });
        return this.poly(pts, { closed: false, rough: 0.2, step: 99, ...opts });
    }

    /** 両端の丸い棒（手足） */
    capsule(x, top, bottom, w, opts) {
        const r = w / 2;
        const pts = [];
        for (let i = 0; i <= 4; i++) pts.push([x - Math.cos((i / 4) * Math.PI) * r, top - Math.sin((i / 4) * Math.PI) * r]);
        for (let i = 0; i <= 4; i++) pts.push([x + Math.cos((i / 4) * Math.PI) * r, bottom + Math.sin((i / 4) * Math.PI) * r]);
        return this.poly(pts, { rough: 0.35, ...opts });
    }
}

/**
 * 絵を描いてテクスチャに登録する。(ox, oy) は原点（剛体の基準点）の、画像の左上からの位置。
 * 同じキーの画像が assets から読み込まれていれば、そちらを優先して何もしない。
 */
export function makeTexture(scene, key, w, h, ox, oy, draw, res = RES) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, Math.ceil(w * res), Math.ceil(h * res));
    const ctx = tex.getContext();
    ctx.scale(res, res);
    ctx.translate(ox, oy);
    let seed = 7;
    for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
    draw(new Pen(ctx, seed || 1));
    tex.refresh();
}
