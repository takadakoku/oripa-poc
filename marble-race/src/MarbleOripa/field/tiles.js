/** 位置から決まる 0〜1 の値。隣り合うタイルが同じ頂点を共有できる */
function hash(x, y, k = 0) {
    const s = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(y * 10) * 78.233 + k * 37.719) * 43758.5453;
    return s - Math.floor(s);
}

/** 六角形を土台に、頂点を少しずらし、一部を割ったタイル: { points: [[x, y]…], x, y, shade } */
export function makeTiles(radius, size) {
    const tiles = [];
    const w = Math.sqrt(3) * size;
    const h = size * 1.5;
    const rows = Math.ceil(radius / h) + 1;
    const cols = Math.ceil(radius / w) + 1;
    const shift = (x, y) => [x + (hash(x, y, 1) - 0.5) * size * 0.25, y + (hash(x, y, 2) - 0.5) * size * 0.25];
    const push = (points, shade) => {
        const x = points.reduce((s, p) => s + p[0], 0) / points.length;
        const y = points.reduce((s, p) => s + p[1], 0) / points.length;
        tiles.push({ points, x, y, shade });
    };
    for (let row = -rows; row <= rows; row++) {
        for (let col = -cols; col <= cols; col++) {
            const cx = (col + (row & 1) / 2) * w;
            const cy = row * h;
            if (Math.hypot(cx, cy) > radius + size) continue;
            const p = Array.from({ length: 6 }, (_, i) => {
                const a = (i * Math.PI) / 3 - Math.PI / 2;
                return shift(cx + Math.cos(a) * size, cy + Math.sin(a) * size);
            });
            const kind = hash(cx, cy, 3);
            const shade = hash(cx, cy, 4);
            if (kind < 0.16) {
                // 3 枚のひし形（立方体のように見える）
                const c = shift(cx, cy);
                const s = Math.floor(hash(cx, cy, 5) * 2);
                for (let i = 0; i < 3; i++) push([c, p[(s + i * 2) % 6], p[(s + i * 2 + 1) % 6], p[(s + i * 2 + 2) % 6]], (shade + i * 0.3) % 1);
            } else if (kind < 0.28) {
                // 台形 2 枚
                const s = Math.floor(hash(cx, cy, 5) * 3);
                push([p[s], p[s + 1], p[s + 2], p[s + 3]], shade);
                push([p[s + 3], p[(s + 4) % 6], p[(s + 5) % 6], p[s]], (shade + 0.45) % 1);
            } else {
                push(p, shade);
            }
        }
    }
    return tiles;
}
