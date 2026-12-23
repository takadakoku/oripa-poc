import { SPIKES } from '../config/gameConfig.js';
import { dot, face, line, makeTexture, poly, seeded, tone } from './ink.js';

export const spikeKey = (type, state) => `spikes/${type}${state ? `_${state}` : ''}`;
export const SPIKE_PAD = 4; // 絵のまわりの余白

/** 深さで切り替わる地層。wall: 壁の基本色 / back: 縦穴の奥。体やトゲが埋もれないよう、奥は明るくくすんだ色にする */
export const STRATA = [
    { wall: '#b08a55', back: '#d9c7a0' },
    { wall: '#86634a', back: '#c9b49a' },
    { wall: '#5d6f63', back: '#b3beb0' },
    { wall: '#505a7c', back: '#a9b1c6' },
    { wall: '#6d3f45', back: '#c2a49c' },
];
export const GRASS = '#7d9a45';

/**
 * ステージ・エフェクト用の絵。輪郭線は使わず、平らな色だけで描く。
 * assets の同名ファイルで差し替えられる（例: assets/spikes/mid.png）
 */
export function createStageTextures(scene) {
    // 細い鉄の棒。右向きで、原点は根元の中央。上が光、下が影で、先は斜めに尖る
    for (const [type, { base, len }] of Object.entries(SPIKES)) {
        const box = [len + SPIKE_PAD * 2, base + SPIKE_PAD * 2, SPIKE_PAD, base / 2 + SPIKE_PAD];
        const h = base / 2;
        const rod = poly(0, -h, len - base * 2, -h * 0.9, len, 0, len - base * 2, h * 0.9, 0, h);
        const needle = (ctx) => face(ctx, rod, '#8b929c', [
            [poly(0, h * 0.15, len, 0, len, h, 0, h), '#5a606b'],
            [poly(0, -h, len - base * 2, -h, len, 0, len - base * 2.4, -h * 0.35, 0, -h * 0.35), '#c6ccd4'],
        ]);
        const blood = (from, seed) => (ctx) => {
            needle(ctx);
            const r = seeded(seed);
            const x = len * from;
            face(ctx, rod, 'rgba(0, 0, 0, 0)', [
                [poly(x, -h, x + 5, -h * 0.2, x - 4, h * 0.2, x + 7, h, len, h, len, -h), '#c40d12'],
                [poly(x + 8, h * 0.1, len, 0, len, h, x + 9, h), '#8a0a10'],
            ]);
            // 棒から垂れるしずく
            for (let i = 0; i < 3; i++) {
                const dx = x + 6 + r() * (len - x - base * 2 - 8);
                face(ctx, poly(dx - 1.1, h * 0.5, dx + 1.1, h * 0.5, dx + 0.7, h + 1 + r() * 2.4, dx - 0.5, h + 1), '#c40d12');
            }
        };
        makeTexture(scene, spikeKey(type), ...box, needle, 4);
        makeTexture(scene, spikeKey(type, 'blood'), ...box, blood(0.3, 11), 4);
        makeTexture(scene, spikeKey(type, 'spot'), ...box, blood(0.68, 29), 4); // 隣の棒に飛んだ血
    }

    makeTexture(scene, 'backgrounds/wall', 16, 16, 0, 0, (ctx) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 16, 16);
    }, 1);
    // 空。ここだけは色をなめらかに変える
    makeTexture(scene, 'backgrounds/sky', 8, 256, 0, 0, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        for (const [at, color] of [[0, '#5c93cf'], [0.55, '#a5cbea'], [0.85, '#dcebf2']]) g.addColorStop(at, color);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 8, 256);
    }, 1);
    // ぼけた雲。輪郭のはっきりした手前の絵と差をつけて、遠くに見せる
    [[17, 9], [53, 12]].forEach(([seed, n], i) => makeTexture(scene, `backgrounds/cloud${i}`, 260, 120, 130, 66, (ctx) => {
        const r = seeded(seed);
        const puff = (x, y, s, color) => {
            const g = ctx.createRadialGradient(x, y, 0, x, y, s);
            g.addColorStop(0, `rgba(${color}, .85)`);
            g.addColorStop(0.55, `rgba(${color}, .55)`);
            g.addColorStop(1, `rgba(${color}, 0)`);
            ctx.fillStyle = g;
            ctx.fillRect(x - s, y - s, s * 2, s * 2);
        };
        const at = Array.from({ length: n }, (_, k) => [(k / (n - 1) - 0.5) * 170, -r() * 22 * Math.sin((k / (n - 1)) * Math.PI), 24 + r() * 16]);
        for (const [x, y, s] of at) puff(x, y + 12, s, '150, 166, 188');
        for (const [x, y, s] of at) puff(x - 3, y - 4, s, '248, 250, 252');
    }, 1.2));
    // 遠くの丘
    [['#8fae8c', 41, 34], ['#6f9560', 7, 24]].forEach(([color, seed, rise], i) => makeTexture(scene, `backgrounds/hills${i}`, 1200, 260, 600, 80, (ctx) => {
        const r = seeded(seed);
        const phase = r() * 6;
        const top = (x) => -Math.sin(x / 170 + phase) * rise - Math.sin(x / 67 + phase * 2) * rise * 0.35;
        const ridge = (dy, jag) => {
            const p = [-600, 180];
            for (let x = -600; x <= 600; x += 30) p.push(x, top(x) + dy + (r() - 0.5) * jag);
            return poly(...p, 600, 180);
        };
        face(ctx, ridge(0, 3), color, [[ridge(26, 16), tone(color, -0.08)], [ridge(66, 26), tone(color, -0.17)]]);
        // 木立
        for (let k = 0; k < 26 * (i + 1); k++) {
            const x = -590 + r() * 1180;
            const s = (5 + r() * 8) * (i ? 1.3 : 0.8);
            const y = top(x) + 3;
            face(ctx, poly(x - s, y, x - s * 1.1, y - s * 0.8, x - s * 0.4, y - s * 1.7, x + s * 0.5, y - s * 1.6, x + s * 1.1, y - s * 0.7, x + s, y), tone(color, -0.24), [
                [poly(x - s, y - s, x - s * 0.3, y - s * 1.7, x + s * 0.4, y - s * 1.5, x - s * 0.1, y - s * 0.8), tone(color, -0.1)],
            ]);
        }
    }, 1));
    // 危険の立て札
    makeTexture(scene, 'backgrounds/sign', 40, 64, 20, 62, (ctx) => {
        face(ctx, poly(-2, -34, 2, -34, 2.4, 2, -2, 2), '#7a5532', [[poly(-3, -34, -0.4, -34, -0.2, 2, -3, 2), '#5b3e23']]);
        face(ctx, poly(-17, -31, 0, -60, 17, -30), '#e8c23a', [[poly(-17, -31, 0, -60, -2, -50, -11, -34, 17, -33, 17, -29), '#b8942a']]);
        face(ctx, poly(-9, -34, -6, -43, -3, -36, 0, -49, 3, -36, 6, -43, 9, -34), '#2a2320');
    }, 4);

    // 開始時の足場（左半分）。古い板を横に並べたもの。原点は壁側のちょうつがい
    makeTexture(scene, 'backgrounds/plank', 232, 22, 3, 11, (ctx) => {
        const r = seeded(5);
        const w = 226 / 5;
        for (let i = 0; i < 5; i++) {
            const x = i * w;
            const wood = tone('#9a6b3c', (r() - 0.5) * 0.2);
            const [a, b] = [r() - 0.5, r() - 0.5];
            face(ctx, poly(x, -7 + a, x + w - 0.8, -7 + b, x + w - 0.8, 6.6 + a, x, 7 + b), wood, [
                [poly(x, 1.5, x + w, 2.4, x + w, 8, x, 8), tone(wood, -0.26)],
                [poly(x, -8, x + w, -8, x + w, -4.6, x + w * 0.4, -5.2, x, -4.4), tone(wood, 0.2)],
            ]);
            line(ctx, `M${x + 6},${-1 + a} L${x + w * 0.6},${-0.4 + b} M${x + w * 0.4},4 L${x + w - 5},${4.6 + a}`, tone(wood, -0.34), 0.7);
            for (const nx of [4, w - 5]) dot(ctx, x + nx, -2, 0.9, '#3b2b1c');
        }
    }, 3);

    // --- エフェクト ---
    makeTexture(scene, 'effects/smoke', 44, 44, 22, 22, (ctx) => {
        face(ctx, poly(-15, 3, -14, -8, -5, -16, 7, -14, 16, -5, 15, 8, 5, 16, -8, 14), 'rgba(226, 218, 204, .8)', [
            [poly(-18, 6, -4, 4, 6, 10, 18, 0, 18, 18, -18, 18), 'rgba(170, 160, 146, .7)'],
        ]);
    });
    makeTexture(scene, 'effects/shard', 26, 22, 13, 11, (ctx) => {
        face(ctx, poly(-11, 1, 4, -4, 11, -3, 6, 2, -10, 6), '#8b929c', [[poly(-11, 4, 7, -1, 7, 3, -10, 7), '#5a606b'], [poly(-11, 1, 4, -4, 11, -3, -9, 2.4), '#c6ccd4']]);
    });
    makeTexture(scene, 'effects/star', 34, 34, 17, 17, (ctx) => face(ctx, poly(...star(5, 14, 6)), '#ffffff'));
    makeTexture(scene, 'effects/flash', 120, 120, 60, 60, (ctx) => face(ctx, poly(...star(11, 54, 24, seeded(3))), '#ffffff'));
    makeTexture(scene, 'effects/flame', 30, 38, 15, 21, (ctx) => face(ctx, poly(0, -18, 7, -5, 9, 4, 6, 12, 0, 15, -6, 12, -9, 4, -6, -4), '#ffffff'));
    makeTexture(scene, 'effects/confetti', 14, 10, 7, 5, (ctx) => face(ctx, poly(-5, -3, 5, -3, 5, 3, -5, 3), '#ffffff'));
    // UR の勢いを示す放射線。体を隠さないよう中央は空ける
    makeTexture(scene, 'effects/aura', 240, 240, 120, 120, (ctx) => {
        for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            const at = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r];
            const far = 110 + (i % 3) * 4;
            face(ctx, poly(...at(80, 0), ...at(far, 0.035), ...at(far, -0.035)), '#ffffff');
        }
    }, 1.5);
}

/** rand を渡すと、尖りの長さが不揃いになる */
function star(n, outer, inner, rand) {
    return Array.from({ length: n * 2 }, (_, i) => {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = (i % 2 ? inner : outer) * (rand ? 0.8 + rand() * 0.25 : 1);
        return [Math.cos(a) * r, Math.sin(a) * r];
    }).flat();
}
