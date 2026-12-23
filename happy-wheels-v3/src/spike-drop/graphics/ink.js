/**
 * 面で描くための道具。形は SVG のパス文字列で書く。
 * 黒い輪郭線は使わず、「基本色の面」の上に「角ばった影と明部」を重ねて形を見せる。
 */

/** base の面を塗り、その内側だけに layers（[パス, 色] の並び）を順に重ねる */
export function face(ctx, base, color, layers = []) {
    const path = new Path2D(base);
    ctx.fillStyle = color;
    ctx.fill(path);
    if (!layers.length) return;
    ctx.save();
    ctx.clip(path);
    for (const [d, fill] of layers) {
        ctx.fillStyle = fill;
        ctx.fill(new Path2D(d));
    }
    ctx.restore();
}

export function line(ctx, d, color, width, cap = 'butt') {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = cap;
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(d));
}

export function dot(ctx, x, y, rx, color, ry = rx) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
}

export function ring(ctx, r, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
}

/** 点の列を [x, y, x, y, ...] で渡して、多角形のパス文字列にする */
export const poly = (...n) => n.reduce((s, v, i) => s + (i % 2 ? `,${v}` : `${i ? 'L' : 'M'}${v}`), '') + 'Z';

/** 色を暗く（k < 0）・明るく（k > 0）する。明るくするときは白、暗くするときは少し青紫に寄せる */
export function tone(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const to = k < 0 ? [28, 20, 40] : [255, 255, 255];
    const t = Math.abs(k);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (to[i] - v) * t));
    return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** 種つき乱数（0〜1）。同じ種からは同じ絵ができる */
export function seeded(seed) {
    let s = seed % 2147483647 || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/**
 * 絵を描いてテクスチャに登録する。(ox, oy) は原点（剛体の基準点）の、画像の左上からの位置。
 * 同じキーの画像が assets から読み込まれていれば、そちらを優先して何もしない。
 */
export function makeTexture(scene, key, w, h, ox, oy, draw, res = 3) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, Math.ceil(w * res), Math.ceil(h * res));
    const ctx = tex.getContext();
    ctx.scale(res, res);
    ctx.translate(ox, oy);
    draw(ctx);
    tex.refresh();
}
