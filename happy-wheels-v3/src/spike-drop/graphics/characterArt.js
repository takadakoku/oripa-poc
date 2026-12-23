import { drawBust, drawHead } from './faceArt.js';
import { dot, face, line, makeTexture, poly, ring, tone } from './ink.js';

/**
 * 体と乗り物の絵。黒い輪郭線を使わず、基本色の面に角ばった影を重ねる（描き方は ink.js、顔は faceArt.js）。
 * 原点は剛体の基準点で、キャラクターは右を向いている。関節の位置は characters/CharacterBase.js の寸法に合わせている。
 * box: [幅, 高さ, 原点x, 原点y]。draw(ctx, c, id)
 */
const RES = 5;
const HEAD_SCALE = 0.196; // faceArt.js の座標 → ゲームの px
const BLOOD = '#c40d12';
const BLOOD_DARK = '#7d090e';
const RUBBER = '#1d1d20';
const STEEL = '#b4bac2';
const SOLE = '#eceae2';

/** 影・濃い影・明部 */
const shades = (hex) => [tone(hex, -0.2), tone(hex, -0.38), tone(hex, 0.25)];

// --- 体 ---------------------------------------------------------------------

const BODY = {
    torso: {
        box: [34, 40, 16, 20],
        draw(ctx, c, id) {
            const b = c.belly ?? 0;
            const [d1, d2, hi] = shades(c.shirt);
            // えり
            if (id !== 'skateboard') face(ctx, poly(-5.4, -15, -4.4, -18, 0, -16.6, 3.4, -17.6, 5, -15, 3, -12, -4, -12), d1);
            face(ctx, `M-5,-15.6 L3.4,-15.6 C6.4,-14.4 8.2,-10.6 8.8,-6 C9.2,-1 ${7.8 + b * 0.6},4 ${7.4 + b},8 L${6.6 + b * 0.8},13.4 L-6.6,13.4 C-6.8,8 -7,4 -8.2,-2 C-9.4,-7 -8.6,-13 -5,-15.6Z`, c.shirt, [
                [poly(-12, -14, -5.6, -13, -4.6, -6, -3.4, 2, -4.4, 14, -12, 14), d1],
                [poly(-12, -4, -7, -2, -5.6, 6, -5.8, 14, -12, 14), d2],
                [`M${8 + b},5 L2,7.4 L-3,6.6 L0,9 L${8 + b},9Z`, d1],
                [poly(3.6, -13.4, 6.8, -10, 7.4, -5, 5.4, -7, 4.4, -10.6), hi],
                [poly(-3, 13.6, 0, 10.4, 4, 11.4, 8 + b, 10.6, 10, 14), d1],
            ]);
            if (id === 'bicycle') line(ctx, `M4.6,-14 L6.6,-6 L${5.4 + b},12`, d1, 0.7);
            if (id === 'wheelchair') {
                line(ctx, `M-9,-6 L9,-7 M-8,0 L9,-1 M-7,7 L${8 + b},6 M-2,-15 L-1,13`, d2, 0.9);
                line(ctx, `M4.8,-15 L7,-6 L${6 + b},13`, tone(c.shirt, -0.55), 0.9);
            }
            if (id === 'segway') line(ctx, 'M-5.6,-14 C-7,-6 -5,2 -4.6,13', '#eef2ef', 1.1);
            if (id === 'skateboard') face(ctx, poly(3, -6, 6.6, -7, 7.4, -2, 5.8, 1, 3.2, 0), '#f4ecd8', [[poly(4, -4.6, 5.4, -5, 5.2, -3, 4, -3), c.shirt]]);
        },
    },
    pelvis: {
        box: [28, 26, 13, 12],
        draw(ctx, c, id) {
            const b = (c.belly ?? 0) * 0.5;
            const [d1, d2] = shades(c.pants);
            face(ctx, `M-6.8,-7 L${7 + b},-7 C${8.4 + b},-2 8,3 6.4,8 C2,11.4 -4,11.2 -7,7.4 C-9.4,3 -8.4,-3 -6.8,-7Z`, c.pants, [
                [poly(-12, -8, -4.4, -8, -4.8, 0, -2, 6, -3, 13, -12, 13), d1],
                [poly(-12, 2, -7, 3, -4, 8, -4, 13, -12, 13), d2],
            ]);
            if (id === 'bicycle' || id === 'skateboard') {
                face(ctx, poly(-7.4, -7.4, 7 + b, -7.4, 7.6 + b, -4.8, -7.8, -4.8), '#2a2320');
                face(ctx, poly(5 + b, -7.2, 7.4 + b, -7.2, 7.6 + b, -4.9, 5.2 + b, -4.9), '#c9b46a');
            }
        },
    },
    armUpper: {
        box: [20, 34, 10, 16],
        draw(ctx, c) {
            const [s1] = shades(c.skin);
            const [d1, d2, hi] = shades(c.shirt);
            const long = c.sleeve === 'long';
            const arm = 'M-3.4,-9 C-3,-13 3,-13 3.6,-9 C4.2,-4 3.2,1 2.9,5 C2.8,8 2.6,10 2.2,11.4 L-2.2,11.4 C-2.6,9 -2.6,7 -2.9,4 C-3.4,0 -3.8,-4 -3.4,-9Z';
            if (!long) face(ctx, arm, c.skin, [[poly(-5, -12, -1.2, -10, -1.6, 2, -0.6, 12, -5, 12), s1]]);
            face(ctx, long
                ? 'M-4.2,-9 C-3.6,-14 3.6,-14 4.4,-9 C4.9,-3 4,3 3.7,7 L3.2,12.4 L-3,12.4 L-3.6,5 C-4.4,0 -4.6,-4 -4.2,-9Z'
                : 'M-4.2,-9 C-3.6,-14 3.6,-14 4.4,-9 C4.9,-5 5,-2 4.8,2.2 L1,1.4 L-4.6,2.8 C-4.8,-2 -4.8,-5 -4.2,-9Z', c.shirt, [
                [poly(-6, -12, -1.6, -11, -1.4, -4, -2, 14, -6, 14), d1],
                [poly(-6, long ? 7 : -1, -1, long ? 9 : 0.6, 5, long ? 7 : -0.6, 5, long ? 9 : 1, -1, long ? 13 : 3, -6, 13), d2],
                [poly(1.4, -11.6, 3.6, -9, 3.6, -4, 2.2, -6.4), hi],
            ]);
        },
    },
    armLower: {
        box: [20, 36, 9, 15],
        draw(ctx, c) {
            const [s1, s2, hi] = shades(c.skin);
            const [d1, d2] = shades(c.shirt);
            face(ctx, 'M-2.5,-9.6 C-2,-12 2.2,-12 2.7,-9.4 C3.6,-6 3,-2 2.3,2 L1.8,6.2 L-1.6,6.2 C-2,2 -3.2,-4 -2.5,-9.6Z', c.skin, [
                [poly(-4, -12, -0.8, -10, -1, -2, -0.2, 8, -4, 8), s1],
            ]);
            if (c.sleeve === 'long') {
                face(ctx, 'M-3,-10 C-2.4,-12.8 2.8,-12.8 3.3,-9.8 C4,-6 3.4,-2 2.9,1.6 L2.7,5.4 L-2.4,5.4 C-2.8,1 -3.8,-4 -3,-10Z', c.shirt, [[poly(-5, -13, -0.8, -11, -1, -2, -0.2, 6, -5, 6), d1], [poly(-5, 3, 4, 2.4, 4, 6, -5, 6), d2]]);
            }
            // 握った手
            face(ctx, 'M-1.8,5.4 L1.9,5.4 L3.6,7.4 L4.1,10 L3.2,12.8 L0.4,13.8 L-1.9,12.4 L-2.6,9Z', c.skin, [
                [poly(-3, 5, -0.6, 6, -0.4, 10, 1, 14, -3, 14), s1],
                [poly(1, 10.4, 4.2, 9.8, 3.8, 10.8, 1.2, 11.2), s2],
                [poly(1, 12, 3.8, 11.8, 3.2, 12.8, 1, 12.6), s2],
            ]);
            face(ctx, poly(1.2, 6.2, 3.8, 7.2, 4.9, 9.4, 3.8, 10.2, 2, 8.6), hi);
        },
    },
    legUpper: {
        box: [26, 46, 13, 22],
        draw(ctx, c) {
            const [s1] = shades(c.skin);
            const [d1, d2, hi] = shades(c.pants);
            const leg = 'M-6,-11 C-5,-17.6 5,-17.6 6.4,-11 C7,-4 5.4,5 4.3,11 C4,16.6 -3,16.6 -3.8,12 C-4.4,6 -7,-3 -6,-11Z';
            if (c.shorts) {
                face(ctx, leg, c.skin, [[poly(-8, -10, -1.6, -8, -1.4, 6, -0.4, 18, -8, 18), s1], [poly(1, 9, 4, 9.6, 3.6, 13, 0.6, 12.6), s1]]);
                face(ctx, 'M-6.6,-11 C-5.6,-18 5.6,-18 7,-11 C7.6,-4 7.2,1 7,5.8 L2,5 L-5.6,7 C-6.6,1 -7.6,-4 -6.6,-11Z', c.pants, [
                    [poly(-10, -16, -2.6, -14, -2.2, -4, -3.4, 9, -10, 9), d1],
                    [poly(-10, 3, -1, 4, 8, 2, 8, 4, 1, 8, -10, 9), d2],
                    [poly(2.4, -14, 5.6, -11, 6, -5, 3.4, -9), hi],
                ]);
            } else {
                face(ctx, leg, c.pants, [
                    [poly(-9, -14, -2, -12, -2, 2, -1, 18, -9, 18), d1],
                    [poly(-9, 0, -4, 2, -3, 18, -9, 18), d2],
                    [poly(5, 7, 0, 9.6, 1, 11, 5, 10), d1],
                    [poly(2.4, -14, 5.4, -10, 5.2, -4, 3.2, -8), hi],
                ]);
            }
        },
    },
    legLower: {
        box: [36, 48, 12, 18],
        draw(ctx, c) {
            const [s1] = shades(c.skin);
            const [d1, d2] = shades(c.pants);
            const [e1, , eHi] = shades(c.shoes);
            if (c.shorts) {
                face(ctx, 'M-3.4,-13 C-2.6,-16 3,-16 3.8,-12.6 C4,-8 3.2,0 2.5,7 L2.4,12 L-2.2,12 C-2.2,8 -5.6,2 -5.4,-4 C-5.2,-8 -4,-10 -3.4,-13Z', c.skin, [
                    [poly(-7, -14, -1, -12, -1.8, -4, -0.6, 13, -7, 13), s1],
                    [poly(0.4, -13, 3.6, -13, 3.4, -10.6, 0.8, -10.4), s1],
                ]);
                face(ctx, poly(-2.8, 6, 2.8, 5.6, 2.8, 13, -2.8, 13), '#e9e9e4', [[poly(-3, 5, -0.6, 6, -0.4, 13, -3, 13), '#c2c2c0'], [poly(-3, 7.2, 3, 6.9, 3, 7.8, -3, 8.1), c.shoes]]);
            } else {
                face(ctx, 'M-3.8,-13 C-3,-16.4 3.4,-16.4 4.2,-12.6 C4.6,-8 4.2,0 4,6 L4.6,13 L-3.8,13 C-3.6,8 -5.8,2 -5.6,-4 C-5.4,-8 -4.4,-10 -3.8,-13Z', c.pants, [
                    [poly(-8, -14, -1, -12, -1.8, -2, -0.6, 14, -8, 14), d1],
                    [poly(-8, 8, 0, 10, 5, 8.6, 5, 10.4, 0, 14, -8, 14), d2],
                ]);
            }
            // 靴
            face(ctx, 'M-4,10.6 L2.8,10.4 L5.4,13 L10.6,14.4 C13,15 13.6,16.6 13.2,18 L-4.6,18 C-5.4,15 -5,12.6 -4,10.6Z', c.shoes, [
                [poly(-6, 10, -1.6, 11, -1, 15, 5, 16.4, 14, 16.4, 14, 19, -6, 19), e1],
                [poly(3.4, 12, 5.4, 13.2, 9.4, 14.6, 6, 14.8, 3.2, 13.6), eHi],
            ]);
            face(ctx, poly(-4.7, 17, 13.3, 17, 12.8, 19, -4.5, 19), SOLE, [[poly(-5, 18.2, 14, 18.2, 14, 19.4, -5, 19.4), '#b9b6ac']]);
        },
    },
};

/** 血だらけの状態。元の絵の、塗られているところだけに血を重ねる */
function smear(ctx, seed, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const at = (x, y, k) => {
        face(ctx, poly(x - 3 * k, y - 1.8 * k, x + 1 * k, y - 2.6 * k, x + 3.4 * k, y - 0.6 * k, x + 2 * k, y + 1.4 * k, x + 1.6 * k, y + 5.4 * k, x + 0.4 * k, y + 1.8 * k, x - 1.2 * k, y + 2.6 * k, x - 1.6 * k, y + 0.8 * k), BLOOD);
        face(ctx, poly(x - 1.4 * k, y - 0.8 * k, x + 1.4 * k, y - 1.2 * k, x + 1.4 * k, y + 0.6 * k, x - 0.6 * k, y + 0.8 * k), BLOOD_DARK);
    };
    for (let i = 0; i < 4; i++) at(((seed * (i + 3) * 7) % 10) / 10 * w - w / 2, ((i + 0.5) / 4) * h - h / 2, 0.75 + ((seed + i) % 3) * 0.2);
    ctx.restore();
}

/** 切れた関節に重ねる傷口。下向きが体の外側 */
function wound(ctx, bone) {
    face(ctx, 'M-4.4,-3.4 L4.2,-3.6 L5,0 L3.6,2 L3.8,5.6 L2.2,2.8 L0.8,3.4 L0,6.4 L-1.2,3 L-2.6,4.8 L-3.4,1.8 L-5,0.4Z', BLOOD, [[poly(-3.4, -2, 3, -2.4, 3.4, 0.6, 0, 2.2, -3, 0.8), BLOOD_DARK]]);
    if (bone) face(ctx, 'M-1.7,-3 L1.7,-3 L1.9,1.6 C2.6,3.4 0.8,4 0,2.8 C-0.8,4.2 -2.6,3.2 -1.9,1.6Z', '#f0e6cf', [[poly(-2, -3, -0.6, -3, -0.7, 4, -3, 4), '#c9b894']]);
}

// --- 乗り物 ------------------------------------------------------------------

/** 金属の管。暗い縁・本体・細い光の 3 段 */
function pipe(ctx, d, color, w) {
    line(ctx, d, tone(color, -0.45), w, 'round');
    ctx.save();
    ctx.translate(-w * 0.1, -w * 0.12);
    line(ctx, d, color, w * 0.7, 'round');
    ctx.translate(-w * 0.1, -w * 0.12);
    line(ctx, d, tone(color, 0.6), w * 0.2, 'round');
    ctx.restore();
}

/** 車体。原点は車輪の中心の高さ。腰・手・足の位置は config/characterConfig.js の vehicle と揃える */
const FRAMES = {
    bicycle(ctx, c) {
        const v = c.vehicle;
        pipe(ctx, 'M-33,0 L-5,1 M-33,0 L-17,-25', v, 1.7); // 後ろ三角
        pipe(ctx, 'M-5,1 L-19,-31 M-5,1 L18,-28 M-17,-26 L17,-32', v, 2.4);
        pipe(ctx, 'M33,0 C27,-6 24,-14 21,-22 L15,-41', v, 2.2);
        pipe(ctx, 'M-19,-31 L-20.6,-35.6', STEEL, 1.7);
        pipe(ctx, 'M15,-41 L14,-44.4 L21,-46', STEEL, 1.7);
        line(ctx, 'M19,-45.8 L25,-45 L25.6,-41', RUBBER, 2.4, 'round'); // 握り
        face(ctx, 'M-30,-38.6 L-23,-38 L-11,-37.2 L-10,-35.6 L-17,-34.6 L-22,-33 L-29,-34.4Z', '#3b2a22', [[poly(-31, -36.6, -9, -36, -9, -32, -31, -32), '#1f1613']]);
        // 前かご
        face(ctx, poly(23, -41, 39, -42, 37, -29, 25, -29), '#c8b27c', [[poly(22, -36, 40, -37, 40, -28, 22, -28), '#a68f5c']]);
        line(ctx, 'M24,-37 L38,-38 M25,-33 L37,-33 M28,-41 L28.6,-29 M32,-41.6 L32,-29 M36,-42 L35,-29', '#6e5c38', 0.7);
        line(ctx, 'M-33,-1.6 L-5,-3.4 M-33,1.6 L-5,5.4', '#4b4d52', 0.8); // チェーン
        dot(ctx, -5, 1, 5, '#63666c');
        dot(ctx, -5, 1, 3.2, '#8f949b');
        dot(ctx, -5, 1, 1.4, '#3c3e42');
        line(ctx, 'M-5,1 L-9,7 M-5,1 L-1,-5', '#3c3e42', 1.5);
    },
    wheelchair(ctx, c) {
        const v = c.vehicle;
        const [d1, d2] = shades(v);
        pipe(ctx, 'M-15,-9 L24,-9 L29,14 L37,17', STEEL, 2);
        pipe(ctx, 'M-15,-9 L-2,2 L29,14', STEEL, 1.7);
        pipe(ctx, 'M-27,-49 L-19,-48 L-15,-9 L-12,6', STEEL, 2.4);
        pipe(ctx, 'M-17,-26 L13,-26 L16,-9', STEEL, 1.8);
        line(ctx, 'M-30,-49 L-24,-48.8', RUBBER, 3, 'round');
        line(ctx, 'M31,18.6 L42,16.6', RUBBER, 1.8); // 足置き
        face(ctx, poly(-21.4, -45, -17.6, -45, -13.6, -10, -17, -10), v, [[poly(-23, -45, -19.8, -45, -15.6, -8, -18, -8), d2]]);
        face(ctx, poly(-17, -13, 23, -12.6, 24, -8, -16, -8), v, [[poly(-18, -10.6, 25, -10.2, 25, -7, -18, -7), d1]]);
        line(ctx, 'M-8,-27 L13,-27', RUBBER, 2.6, 'round');
        face(ctx, poly(-14, -7, -2, -7, -3, 1, -12, 0), '#7c6a4a', [[poly(-15, -3, 0, -3, 0, 2, -15, 2), '#5c4d34']]); // 荷物袋
    },
    segway(ctx, c) {
        const v = c.vehicle;
        const [d1, d2] = shades(v);
        dot(ctx, 7, -1, 14.6, '#141416');
        pipe(ctx, 'M13,-12 L21,-78', STEEL, 2.4);
        line(ctx, 'M15,-80 L26,-80.4', RUBBER, 2.8, 'round');
        face(ctx, poly(18, -86, 25.4, -86, 26.4, -79, 19, -79), '#3f4248', [[poly(19.6, -84.8, 24.4, -84.8, 24.8, -81.6, 20, -81.6), '#9fc6a8']]);
        face(ctx, 'M-24,-15 L22,-15 L25,-12 L22,-8 L14,-4 L-16,-4 L-24,-9Z', v, [
            [poly(-26, -11, 26, -11, 26, -3, -26, -3), d1],
            [poly(-26, -7.4, 26, -7.4, 26, -3, -26, -3), d2],
        ]);
        face(ctx, poly(-21, -16.4, 17, -16.4, 18, -14.4, -22, -14.4), RUBBER);
    },
    skateboard(ctx, c) {
        const [d1] = shades(c.vehicle);
        for (const x of [-23, 23]) face(ctx, poly(x - 5, -3, x + 5, -3, x + 2, 6, x - 2, 6), '#8f949b', [[poly(x - 6, -4, x - 0.6, -4, x, 8, x - 6, 8), '#64686e']]);
        face(ctx, 'M-47,-12.4 L-44,-11.6 L-35,-6.6 L35,-6.6 L44,-11.6 L47,-12.4 L46.4,-9 L37,-2.8 L-37,-2.8 L-46.4,-9Z', c.vehicle, [[poly(-48, -9, -36, -4.6, 36, -4.6, 48, -9, 48, 0, -48, 0), d1]]);
        line(ctx, 'M-46,-12 L-35,-6.4 L35,-6.4 L46,-12', RUBBER, 1.5);
    },
};

function wheel(ctx, r, id) {
    if (r < 12) {
        dot(ctx, 0, 0, r - 0.4, id === 'skateboard' ? '#e4dfcd' : RUBBER);
        dot(ctx, 0, 0, r * 0.55, id === 'skateboard' ? '#b8b19b' : STEEL);
        for (let i = 0; i < 4; i++) line(ctx, `M0,0 L${Math.cos(i * 1.571 + 0.4) * r * 0.55},${Math.sin(i * 1.571 + 0.4) * r * 0.55}`, '#4c4f55', 1.1);
        dot(ctx, 0, 0, r * 0.18, '#2c2e32');
        return;
    }
    const spokes = (n, len, color, width, twist = 0) => {
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const b = a + (i % 2 ? twist : -twist);
            line(ctx, `M${Math.cos(b) * 2},${Math.sin(b) * 2} L${Math.cos(a) * len},${Math.sin(a) * len}`, color, width);
        }
    };
    if (id === 'segway') {
        dot(ctx, 0, 0, r - 0.4, RUBBER);
        ring(ctx, r - 1.6, '#3b3d42', 0.8);
        dot(ctx, 0, 0, r * 0.68, '#9aa0a8');
        ring(ctx, r * 0.68, '#d8dce0', 1.1);
        spokes(6, r * 0.6, '#5c6168', 2.2);
        dot(ctx, 0, 0, r * 0.26, '#d8dce0');
        dot(ctx, 0, 0, r * 0.13, '#3b3d42');
        return;
    }
    if (id === 'wheelchair') {
        spokes(10, r - 3, '#9298a0', 1.1);
        ring(ctx, r - 1.5, '#2a2a2d', 2.6);
        ring(ctx, r - 3.4, STEEL, 1.3);
        ring(ctx, r - 6, '#7d838b', 1.4); // 手で回す輪
        ring(ctx, r - 6.3, '#e3e6ea', 0.6);
        dot(ctx, 0, 0, 3.4, STEEL);
        dot(ctx, 0, 0, 1.6, '#4c4f55');
        return;
    }
    spokes(18, r - 2.4, '#a9afb6', 0.45, 0.9);
    ring(ctx, r - 1, '#202023', 1.6);
    ring(ctx, r - 2.1, '#c79a5b', 0.8); // 飴色のタイヤの横
    ring(ctx, r - 3, '#8d939b', 0.9);
    dot(ctx, 0, 0, 1.7, '#5a5e64');
}

/** 乗り物の壊れた跡。塗られているところだけに、削れとへこみを重ねる */
function dent(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    for (const [x, y, k] of [[-0.3, -0.1, 1], [0.2, 0.15, 1.3], [0.05, -0.3, 0.8]]) {
        const [cx, cy] = [x * w, y * h];
        face(ctx, poly(cx - 5 * k, cy - 3 * k, cx - 1 * k, cy - 1.4 * k, cx + 1 * k, cy - 4 * k, cx + 1.6 * k, cy, cx + 6 * k, cy + 2 * k, cx + 0.6 * k, cy + 2 * k, cx - 1.4 * k, cy + 5 * k, cx - 1.6 * k, cy + 1 * k), 'rgba(24, 20, 22, .55)');
    }
    ctx.restore();
}

// --- 公開関数 ----------------------------------------------------------------

const HEAD_BOX = [36, 40, 18, 16];
const FRAME_BOX = [112, 118, 50, 94];
export const BUST = { w: 300, h: 312, x: 150, y: 72 }; // メニューの胸像。faceArt.js の座標での大きさと原点

/** 剛体の基準点が画像のどこにあるか（CharacterBase が表示位置を合わせるのに使う） */
export function artBox(part, wheelRadius) {
    if (part === 'head') return HEAD_BOX;
    if (part === 'frame') return FRAME_BOX;
    if (wheelRadius) return [wheelRadius * 2 + 4, wheelRadius * 2 + 4, wheelRadius + 2, wheelRadius + 2];
    return BODY[part].box;
}

export const charKey = (id, part, state) => `characters/${id}/${part}_${state}`;
export const woundKey = (bone) => `effects/wound${bone ? '_bone' : ''}`;
export const bustKey = (id) => `ui/bust_${id}`;
export const iconKey = (id, on) => `ui/icon_${id}${on ? '' : '_bw'}`;

/** 差し替え用の画像名の一覧にもなる: assets/characters/<id>/<part>_<state>.png */
export function createCharacterTextures(scene, id, config) {
    const c = config.colors;
    const add = (part, state, box, draw) => makeTexture(scene, charKey(id, part, state), ...box, draw, RES);
    for (const s of ['calm', 'scream', 'dead']) {
        add('head', s, HEAD_BOX, (ctx) => {
            ctx.scale(HEAD_SCALE, HEAD_SCALE);
            drawHead(ctx, id, c, s);
        });
    }
    Object.entries(BODY).forEach(([part, { box, draw }], i) => {
        add(part, 'ok', box, (ctx) => draw(ctx, c, id));
        add(part, 'hurt', box, (ctx) => {
            draw(ctx, c, id);
            smear(ctx, i + 2, box[0] * 0.5, box[1] * 0.7);
        });
    });
    const vehicle = (part, box, draw) => {
        add(part, 'ok', box, draw);
        add(part, 'hurt', box, (ctx) => {
            draw(ctx);
            dent(ctx, box[0], box[1] * (part === 'frame' ? 0.4 : 1));
        });
    };
    vehicle('frame', FRAME_BOX, (ctx) => FRAMES[id](ctx, c));
    for (const [part, w] of Object.entries(config.vehicle.wheels)) vehicle(part, artBox(part, w.r), (ctx) => wheel(ctx, w.r, id));

    makeTexture(scene, bustKey(id), BUST.w, BUST.h, BUST.x, BUST.y, (ctx) => drawBust(ctx, id, c), 2.4);
    for (const on of [true, false]) {
        makeTexture(scene, iconKey(id, on), 120, 120, 56, 66, (ctx) => {
            ctx.beginPath();
            ctx.rect(-56, -66, 120, 120);
            ctx.clip();
            ctx.scale(0.86, 0.86);
            drawBust(ctx, id, on ? c : greyed(c));
        }, 1.6);
    }
}

export function createWoundTextures(scene) {
    for (const bone of [true, false]) makeTexture(scene, woundKey(bone), 12, 12, 6, 5, (ctx) => wound(ctx, bone), RES);
}

/** 未選択の顔に使う、灰色にした配色 */
function greyed(colors) {
    return Object.fromEntries(Object.entries(colors).map(([k, v]) => {
        if (typeof v !== 'string' || v[0] !== '#') return [k, v];
        const n = parseInt(v.slice(1), 16);
        const g = Math.round((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11).toString(16).padStart(2, '0');
        return [k, `#${g}${g}${g}`];
    }));
}
