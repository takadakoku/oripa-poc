import Phaser from 'phaser';
import { paint, place } from '../assets/textures.js';
import { makeTiles } from './tiles.js';

const TAU = Math.PI * 2;
const { ADD } = Phaser.BlendModes;
const DRIFT = 0.00005; // 虹色の模様がゆっくり回る速さ（1 ミリ秒あたり）

// 角度に沿って一周する色 [色相, 彩度, 明度]。赤い玉が埋もれないよう、赤と橙は使わない
const WHEEL = [[322, 88, 64], [278, 78, 62], [226, 88, 62], [190, 88, 54], [146, 68, 52], [58, 92, 58]];

/** コースの下に敷く、虹色の円形フィールド */
export default class FieldRenderer {
    constructor(scene, { fieldRadius, tile }) {
        this.radius = fieldRadius;
        this.list = makeTiles(fieldRadius, tile);
        this.lit = new Map(); // 光っているタイル → 明るさ
        const size = fieldRadius * 2 + 4;
        paint(scene, 'mg-tiles', size, size, (ctx) => paintTiles(ctx, this.list, fieldRadius));
        paint(scene, 'mg-aura', 560, 560, paintAura, 1);
        this.aura = place(scene, 0, 0, 'mg-aura', 1).setBlendMode(ADD);
        this.tiles = place(scene, 0, 0, 'mg-tiles');
        this.bloom = place(scene, 0, 0, 'mg-tiles').setBlendMode(ADD);
        this.light = scene.add.graphics().setBlendMode(ADD);
        this.setVisible(0);
    }

    /** 0〜1。フェードイン用 */
    setVisible(v) {
        this.visible = v;
        this.tiles.setAlpha(v);
    }

    /** (x, y) の近くのタイルを光らせる */
    lightAt(x, y, reach, power) {
        const cos = Math.cos(-this.tiles.rotation);
        const sin = Math.sin(-this.tiles.rotation);
        const tx = x * cos - y * sin;
        const ty = x * sin + y * cos;
        for (const tile of this.list) {
            const d = Math.hypot(tile.x - tx, tile.y - ty);
            if (d < reach) this.lit.set(tile, Math.max(this.lit.get(tile) ?? 0, power * (1 - d / reach)));
        }
    }

    /** intensity: 0（スタート）〜1（ゴール直前） */
    update(time, delta, intensity) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.008);
        const v = this.visible;
        for (const o of [this.tiles, this.bloom, this.light]) o.rotation = time * DRIFT;
        this.aura.setRotation(-time * DRIFT * 3).setAlpha(v * (0.22 + intensity * (0.4 + 0.2 * pulse))).setScale(1 + intensity * 0.12);
        this.bloom.setAlpha(v * intensity * (0.12 + 0.14 * pulse));

        this.light.clear();
        const fade = Math.exp(-delta / 260);
        for (const [tile, power] of this.lit) {
            this.light.fillStyle(0xffffff, Math.min(0.7, power) * v);
            // 円からはみ出す頂点は、円周上へ寄せる
            this.light.fillPoints(tile.points.map(([x, y]) => {
                const k = Math.min(1, this.radius / Math.hypot(x, y));
                return { x: x * k, y: y * k };
            }), true);
            if (power * fade < 0.03) this.lit.delete(tile);
            else this.lit.set(tile, power * fade);
        }
    }
}

function wheel(angle) {
    const t = ((((angle / TAU) % 1) + 1) % 1) * WHEEL.length;
    const i = Math.floor(t);
    const a = WHEEL[i];
    const b = WHEEL[(i + 1) % WHEEL.length];
    const k = t - i;
    let hue = b[0] - a[0];
    if (hue < -180) hue += 360; // 色相は近い方を通す
    // 黄 → ピンクだけは、赤・橙を避けて白っぽく飛ばす
    if (i === WHEEL.length - 1) return [k < 0.5 ? a[0] : b[0], 85, 60 + 18 * (1 - Math.abs(k - 0.5) * 2)];
    return [a[0] + hue * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function tracePolygon(ctx, points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
}

function paintTiles(ctx, tiles, R) {
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fillStyle = '#0b0a18';
    ctx.fill();
    ctx.clip();
    for (const { points, x, y, shade } of tiles) {
        const d = Math.min(1, Math.hypot(x, y) / R);
        const [h, s, l] = wheel(Math.atan2(y, x) - 1.9 + d * 1.5 + (shade - 0.5) * 0.5); // 渦を巻くようにずらす
        const light = l + (shade - 0.5) * 18 + 2;
        const g = ctx.createLinearGradient(x - 15, y - 15, x + 15, y + 15);
        g.addColorStop(0, `hsla(${h}, ${s}%, ${light + 11}%, 0.96)`);
        g.addColorStop(1, `hsla(${h + 14}, ${s}%, ${light - 13}%, 0.88)`);
        tracePolygon(ctx, points);
        ctx.fillStyle = g;
        ctx.fill();
    }
    // コースの白い壁と見分けがつくよう、タイルの線は細く薄くする
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    for (const { points } of tiles) {
        tracePolygon(ctx, points);
        ctx.stroke();
    }
}

function paintAura(ctx) {
    const g = ctx.createConicGradient(0, 0, 0);
    for (let i = 0; i <= 24; i++) {
        const [h, s, l] = wheel((i / 24) * TAU);
        g.addColorStop(i / 24, `hsl(${h}, ${s}%, ${l}%)`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(-280, -280, 560, 560);
    const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, 280);
    mask.addColorStop(0, 'rgba(0,0,0,0.5)');
    mask.addColorStop(0.62, 'rgba(0,0,0,0.6)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(-280, -280, 560, 560);
}
