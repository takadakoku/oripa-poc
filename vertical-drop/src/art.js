import { SPIKE } from './config.js';
import Random from './random.js';

export const INK = 0x26211d;

/** トゲ 1 本。先を斜めに切った細い鉄の棒。上が明るく、下の縁が暗い */
export function drawSpike(g, a, b, tip, width = SPIKE.width) {
    const root = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const [dx, dy] = [tip.x - root.x, tip.y - root.y];
    const len = Math.hypot(dx, dy);
    const [ux, uy] = [dx / len, dy / len];
    const at = (along, side) => ({ x: root.x + ux * along - uy * side, y: root.y + uy * along + ux * side });
    const w = width / 2;
    const neck = len - width * 2.4; // ここから先が細くなる
    // 上を向いた側を明るくする
    const up = ux >= 0 ? -1 : 1;
    const end = at(len, up * w);
    g.fillStyle(0x454952).fillPoints([at(0, -w), at(up < 0 ? len : neck, -w), at(up < 0 ? neck : len, w), at(0, w)], true);
    g.fillStyle(0xaab0ba).fillPoints([at(0, up * w), end, at(neck, -up * w * 0.4), at(0, -up * w * 0.4)], true);
    g.fillStyle(0xeceff4).fillPoints([at(0, up * w), end, at(neck, up * w * 0.3), at(0, up * w * 0.3)], true);
}

/** 刺さったトゲの先に付く血 */
export function stainSpike(g, { a, b, tip }, width = SPIKE.width) {
    const root = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const [dx, dy] = [tip.x - root.x, tip.y - root.y];
    const len = Math.hypot(dx, dy);
    const w = width * 0.62;
    const at = (t, side) => ({ x: root.x + dx * t - (dy / len) * side, y: root.y + dy * t + (dx / len) * side });
    g.fillStyle(0xc40d12).fillPoints([at(0.45, -w), at(0.52, 0), at(0.42, w), at(0.86, w), tip, at(0.86, -w)], true);
    g.fillStyle(0x8a0a10).fillPoints([at(0.5, width * 0.09), at(0.46, w), at(0.86, w), tip], true);
}

/** トゲは数が多いので、画像にしておき 1 本ずつ伸ばして並べる。rod = そのまま / rod_blood = 刺さった後 */
const ROD = { res: 4, len: 50, h: 8 };
export function bakeRods(scene) {
    if (scene.textures.exists('rod')) return;
    const { res, len, h } = ROD;
    const mid = { x: 0, y: (h * res) / 2 };
    const shape = { a: mid, b: mid, tip: { x: len * res, y: mid.y } };
    for (const key of ['rod', 'rod_blood']) {
        const g = scene.make.graphics({ add: false });
        drawSpike(g, shape.a, shape.b, shape.tip, SPIKE.width * res);
        if (key === 'rod_blood') stainSpike(g, shape, SPIKE.width * res);
        g.generateTexture(key, len * res, h * res).destroy();
    }
}

export function rodImage(scene, { a, b, tip }) {
    const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    return scene.add.image(x, y, 'rod').setOrigin(0, 0.5)
        .setDisplaySize(Math.hypot(tip.x - x, tip.y - y), ROD.h)
        .setRotation(Math.atan2(tip.y - y, tip.x - x))
        .setFlipY(tip.x < x); // 明るい面をいつも上にする
}

/** 輪郭のぼけた、灰色の影がある雲。いつも同じ形になる */
export const CLOUDS = ['cloud0', 'cloud1'];
export function bakeClouds(scene) {
    CLOUDS.forEach((key, k) => {
        if (scene.textures.exists(key)) return;
        const [w, h] = [512, 288];
        const rnd = new Random(k * 31 + 5);
        const canvas = scene.textures.createCanvas(key, w, h);
        const c = canvas.getContext();
        const puff = (x, y, r, rgb, alpha) => {
            const fill = c.createRadialGradient(x, y, r * 0.35, x, y, r);
            fill.addColorStop(0, `rgba(${rgb},${alpha})`);
            fill.addColorStop(1, `rgba(${rgb},0)`);
            c.fillStyle = fill;
            c.fillRect(x - r, y - r, r * 2, r * 2);
        };
        // 右上がりに伸びる、もこもこのかたまり
        const puffs = Array.from({ length: 80 }, () => {
            const t = rnd.next();
            const fat = Math.sin(t * Math.PI) ** 0.6;
            return { x: 60 + t * (w - 120), y: h * (0.68 - t * 0.3) + rnd.between(-62, 40) * fat, r: rnd.between(12, 24) + 20 * fat };
        });
        for (const { x, y, r } of puffs) puff(x, y, r, '232,233,238', 0.85);
        for (const { x, y, r } of puffs) puff(x + 3, y + r * 0.3, r * 0.75, '128,134,148', 0.24);
        for (const { x, y, r } of puffs.slice(0, 34)) puff(x - 4, y - r * 0.5, r * 0.5, '250,250,252', 0.4);
        canvas.refresh();
    });
}
