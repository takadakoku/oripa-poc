import { ART_RES, SKINS } from './characters.js';

/**
 * 装備と、パンツ一丁の体の絵。人物の絵と同じく輪郭線を使わず、基本色の面に角ばった影を重ねる。
 * box: [幅, 高さ, 原点x, 原点y]。原点は剛体の中心に合わせる。
 */
const STEEL = '#b4bac2';
const RUBBER = '#1d1d20';
const PLATE = '#aeb7c4';
const poly = (...p) => `M${p.reduce((s, v, i) => s + (i % 2 ? `,${v}` : `${i ? ' L' : ''}${v}`), '')}Z`;

/** 色を明るく（k > 0）または暗く（k < 0）する */
function tone(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join(',')})`;
}

/** 面を塗り、その内側だけに影を重ねる */
function face(ctx, d, color, shadows = []) {
    const path = new Path2D(d);
    ctx.fillStyle = color;
    ctx.fill(path);
    ctx.save();
    ctx.clip(path);
    for (const [s, c] of shadows) {
        ctx.fillStyle = c;
        ctx.fill(new Path2D(s));
    }
    ctx.restore();
}

function line(ctx, d, color, w) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(d));
}

function dot(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
}

function ring(ctx, r, color, w) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
}

/** 金属の管 */
function pipe(ctx, d, color, w) {
    line(ctx, d, tone(color, -0.45), w);
    ctx.save();
    ctx.translate(-w * 0.1, -w * 0.12);
    line(ctx, d, color, w * 0.65);
    ctx.restore();
}

function spokes(ctx, n, len, color, w) {
    for (let i = 0; i < n; i++) line(ctx, `M0,0 L${Math.cos((i / n) * 6.283) * len},${Math.sin((i / n) * 6.283) * len}`, color, w);
}

/** 塗られているところだけに、ひびとへこみを重ねる */
function crack(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const [x, y] = [w * 0.1, -h * 0.08];
    ctx.fillStyle = 'rgba(24,20,22,.4)';
    ctx.fill(new Path2D(poly(x - w * 0.3, y, x - w * 0.06, y - h * 0.16, x + w * 0.24, y - h * 0.02, x + w * 0.06, y + h * 0.18)));
    line(ctx, `M${x},${y} L${x - w * 0.2},${y - h * 0.16} L${x - w * 0.24},${y - h * 0.42} M${x},${y} L${x + w * 0.2},${y - h * 0.22} L${x + w * 0.4},${y - h * 0.28} M${x},${y} L${x - w * 0.12},${y + h * 0.2} L${x + w * 0.04},${y + h * 0.46} M${x},${y} L${x + w * 0.3},${y + h * 0.18}`, '#1f1b1e', 1.1);
    ctx.restore();
}

const metal = (ctx, d, w, h, extra = []) => face(ctx, d, PLATE, [
    [poly(-w, -h, -w * 0.12, -h, -w * 0.2, h, -w, h), tone(PLATE, -0.25)],
    [poly(-w, h * 0.2, w, h * 0.28, w, h, -w, h), tone(PLATE, -0.36)],
    [poly(w * 0.1, -h * 0.4, w * 0.26, -h * 0.38, w * 0.2, h * 0.12, w * 0.08, h * 0.1), tone(PLATE, 0.65)],
    ...extra,
]);

export const BIKE = 0.72; // 自転車・車椅子の絵の縮尺。体の大きさに合わせる
export const CHAIR = 0.86;

const GEAR = {
    bike_frame: { box: [84, 60, 42, 47], draw(ctx) {
        ctx.scale(BIKE, BIKE);
        const v = '#2f9463';
        pipe(ctx, 'M-33,0 L-5,1 M-33,0 L-17,-25', v, 2.6);
        pipe(ctx, 'M-5,1 L-19,-31 M-5,1 L18,-28 M-17,-26 L17,-32', v, 3.4);
        pipe(ctx, 'M33,0 C27,-6 24,-14 21,-22 L15,-41', v, 3.2);
        pipe(ctx, 'M15,-41 L14,-46 L22,-49', STEEL, 2.4);
        line(ctx, 'M19,-49 L26,-48 L27,-44', RUBBER, 3.2);
        face(ctx, 'M-32,-39 L-23,-38 L-9,-37 L-9,-34.6 L-17,-33.6 L-22,-32 L-31,-33.4Z', '#3b2a22');
        face(ctx, poly(25, -41, 42, -42, 40, -28, 27, -28), '#c8b27c', [[poly(24, -35, 43, -36, 43, -27, 24, -27), '#a68f5c']]);
        line(ctx, 'M26,-37 L41,-38 M27,-32.6 L40,-32.6 M31,-41 L31.6,-28 M36,-41.6 L36,-28', '#6e5c38', 0.9);
        dot(ctx, -5, 1, 5.4, '#63666c');
        dot(ctx, -5, 1, 2, '#c9ced4');
        line(ctx, 'M-10,8 L0,-6', '#3c3e42', 2);
    } },
    bike_wheel: { box: [34, 34, 17, 17], draw(ctx) {
        ctx.scale(BIKE, BIKE);
        spokes(ctx, 12, 17, '#a9afb6', 0.8);
        ring(ctx, 18.8, '#202023', 3);
        ring(ctx, 16.6, '#c79a5b', 1.2);
        dot(ctx, 0, 0, 2.4, '#5a5e64');
    } },
    chair_frame: { box: [76, 72, 30, 46], draw(ctx) {
        ctx.scale(CHAIR, CHAIR);
        const v = '#34456b';
        pipe(ctx, 'M-15,-9 L24,-9 L29,14 L37,17', STEEL, 2.6);
        pipe(ctx, 'M-15,-9 L-2,2 L29,14', STEEL, 2.2);
        pipe(ctx, 'M-27,-49 L-19,-48 L-15,-9 L-12,6', STEEL, 3);
        pipe(ctx, 'M-17,-26 L13,-26 L16,-9', STEEL, 2.4);
        line(ctx, 'M-30,-49 L-24,-48.8', RUBBER, 3.6);
        line(ctx, 'M31,18.6 L42,16.6', RUBBER, 2.6);
        face(ctx, poly(-22, -46, -17, -46, -13, -10, -17, -10), v, [[poly(-23, -46, -20, -46, -15.6, -8, -18, -8), tone(v, -0.38)]]);
        face(ctx, poly(-17, -13.4, 23, -13, 24, -7.6, -16, -7.6), v, [[poly(-18, -10.4, 25, -10, 25, -7, -18, -7), tone(v, -0.3)]]);
        line(ctx, 'M-8,-27 L13,-27', RUBBER, 3.2);
    } },
    chair_big: { box: [48, 48, 24, 24], draw(ctx) {
        ctx.scale(CHAIR, CHAIR);
        spokes(ctx, 10, 22, '#9298a0', 1.3);
        ring(ctx, 23.4, '#2a2a2d', 3.2);
        ring(ctx, 21, STEEL, 1.4);
        ring(ctx, 17.6, '#e3e6ea', 1.3);
        dot(ctx, 0, 0, 3.6, STEEL);
    } },
    chair_small: { box: [20, 20, 10, 10], draw(ctx) {
        ctx.scale(CHAIR, CHAIR);
        dot(ctx, 0, 0, 8.8, RUBBER);
        dot(ctx, 0, 0, 5, STEEL);
        dot(ctx, 0, 0, 1.8, '#2c2e32');
    } },
    stilt_upper: { box: [22, 62, 8, 31], draw(ctx) {
        bamboo(ctx, -29, 28, [-12, 10]);
        // 足をのせる台と、すねを縛るひも
        face(ctx, poly(-7, 5.4, 12, 5.4, 12, 9.4, -7, 9.4), '#8a5a2c', [[poly(-8, 7.6, 13, 7.6, 13, 10, -8, 10), '#6a4220']]);
        line(ctx, 'M-5,-18 L3,-16 M-5,-15 L3,-13 M-5,-4 L3,-2', '#d9482f', 1.8);
    } },
    stilt_lower: { box: [12, 46, 6, 23], draw(ctx) {
        bamboo(ctx, -21, 19, [0]);
        face(ctx, poly(-3.4, 17, 3.4, 17, 3.8, 22, -3.8, 22), RUBBER);
    } },
    stilt_lower_broken: { box: [12, 46, 6, 23], draw(ctx) {
        bamboo(ctx, -15, 19, [0]);
        face(ctx, poly(-2.5, -13, -1.8, -21, -0.6, -16, 0.6, -22, 1.4, -15, 2.5, -18, 2.5, -13), '#f0dfa0');
        face(ctx, poly(-3.4, 17, 3.4, 17, 3.8, 22, -3.8, 22), RUBBER);
    } },
    pack: { box: [20, 32, 16, 16], draw(ctx) {
        face(ctx, 'M-6,-12 L-11,-11 C-15,-8 -15,8 -12,12 L-5,12Z', '#5d6b3a', [[poly(-16, 1, -4, 3, -4, 13, -16, 13), '#465129'], [poly(-13, -4, -5, -4, -5, -2.6, -13, -2.6), '#c9b46a']]);
        line(ctx, 'M-5,-12 L2,-6 L2,8 L-6,11', '#3b3f2a', 1.8);
    } },
    canopy: { box: [92, 48, 46, 30], draw: (ctx) => canopy(ctx, false) },
    canopy_torn: { box: [92, 48, 46, 30], draw: (ctx) => canopy(ctx, true) },
};

function bamboo(ctx, top, bottom, knots) {
    face(ctx, poly(-2.6, top, 2.6, top, 2.4, bottom, -2.4, bottom), '#c9b55a', [[poly(-3, top, -0.9, top, -0.9, bottom, -3, bottom), '#9c8a3c'], [poly(1.1, top, 1.9, top, 1.8, bottom, 1, bottom), '#ece0a0']]);
    for (const y of [top + 1.4, ...knots]) face(ctx, poly(-3.2, y - 1, 3.2, y - 1, 3.2, y + 1, -3.2, y + 1), '#8a7a34');
}

function canopy(ctx, torn) {
    const n = 6;
    const at = (t) => -43 + 86 * t;
    for (let i = 0; i < n; i++) {
        const [a, b] = [at(i / n), at((i + 1) / n)];
        const c = i % 2 ? '#f3f0e6' : '#e2452f';
        face(ctx, `M${a},8 Q${a * 0.8},-22 0,-28 Q${b * 0.8},-22 ${b},8 Q${(a + b) / 2},2 ${a},8Z`, c, [[`M${a},8 Q${a * 0.94},-6 ${a * 0.8},-14 L${b * 0.8},-14 Q${b * 0.94},-6 ${b},8 Q${(a + b) / 2},2 ${a},8Z`, tone(c, -0.16)]]);
    }
    if (!torn) return;
    ctx.globalCompositeOperation = 'destination-out';
    for (const d of [poly(-30, -8, -20, -20, -16, -8, -8, -12, -14, 2, -24, 8, -22, -2), poly(12, -14, 20, -22, 22, -10, 32, -8, 22, 0, 20, 9, 14, -2)]) ctx.fill(new Path2D(d));
    ctx.globalCompositeOperation = 'source-over';
}

/** 鎧。それぞれ、着けている体のパーツと同じ原点で描く */
const ARMOR = {
    helmet: { box: [40, 44, 20, 22], draw(ctx) {
        metal(ctx, 'M-13,12 C-16,0 -15,-17 0,-18 C10,-18 14,-10 14,-5 L6,-5 L4,3 L5,12 L-4,14Z', 15, 18);
        face(ctx, poly(1, -8, 14, -13, 18, -9, 17, -5, 4, -3), PLATE, [[poly(0, -7, 18, -8, 18, -3, 0, -2), tone(PLATE, -0.38)]]); // 上げた面頬
        line(ctx, 'M7,-8.6 L15,-10', '#26211d', 1.2);
        face(ctx, 'M-2,-17 C-8,-24 -17,-20 -18,-10 C-14,-15 -8,-15 -4,-15Z', '#c9302c'); // 羽根飾り
        dot(ctx, 1, -4, 1.6, tone(PLATE, -0.5));
    } },
    chest: { box: [36, 42, 17, 21], draw(ctx) {
        metal(ctx, 'M-8,-16 L6,-16 C11,-11 13,-4 11,5 L9,14 L-8,14 C-11,4 -12,-8 -8,-16Z', 12, 16);
        line(ctx, 'M2,-15 C6,-6 6,2 4,13 M-10,6 L10,7', tone(PLATE, -0.5), 1);
    } },
    faulds: { box: [32, 28, 15, 12], draw(ctx) {
        metal(ctx, 'M-9,-7 L9,-7 L11,8 L5,11 L0,8 L-5,11 L-11,7Z', 11, 10);
        line(ctx, 'M-9.6,-2 L9.8,-2 M-10,3 L10.4,3', tone(PLATE, -0.5), 1);
    } },
    shoulder: { box: [24, 26, 12, 17], draw(ctx) {
        metal(ctx, 'M-7,-3 C-8,-15 7,-16 8,-4 L6,4 L-6,4Z', 8, 9);
        line(ctx, 'M-7,-2 L7.6,-2.6', tone(PLATE, -0.5), 1);
        dot(ctx, 0, -8, 1.4, '#d8b04a');
    } },
    arm: { box: [22, 38, 10, 16], draw(ctx) {
        metal(ctx, 'M-4.4,-11 L4.6,-11 L4.4,4 L5.6,7 L5.4,13.6 L-3.4,14 L-3.8,5Z', 6, 13);
        line(ctx, 'M-4,4.6 L5,4.6', tone(PLATE, -0.5), 1);
    } },
    thigh: { box: [28, 48, 14, 23], draw(ctx) {
        metal(ctx, 'M-7.4,-12 C-6,-16 6,-16 7.6,-12 L6,8 L7,14 L0,17 L-5.4,14 L-5,7Z', 8, 15);
        dot(ctx, 1, 12, 2, '#d8b04a');
    } },
    greave: { box: [38, 50, 13, 19], draw(ctx) {
        metal(ctx, 'M-5.4,-12 L5,-12 L5.4,9 L13,14 L15,18.6 L-5.4,18.6 L-5,9Z', 9, 17);
        line(ctx, 'M-5,9.4 L6,9.4', tone(PLATE, -0.5), 1);
    } },
};

/** パンツ一丁の体 */
const BARE = {
    torso: { box: [34, 40, 16, 20], draw(ctx, c, look) {
        const d = 'M-5,-17 L3.4,-17 C6.4,-14.4 8.2,-10.6 8.8,-6 C9.2,-1 9,4 8.6,8 L7.6,13.4 L-6.6,13.4 C-6.8,8 -7,4 -8.2,-2 C-9.4,-7 -8.6,-13 -5,-17Z';
        const shade = (v) => [[poly(-12, -17, -5.4, -14, -4.6, -4, -4.4, 14, -12, 14), tone(v, -0.18)], [poly(-3, 14, 0, 10.4, 9, 9, 10, 14), tone(v, -0.12)]];
        face(ctx, d, c, shade(c));
        if (look === 'visor') { // この人だけは、肌着も着ている
            face(ctx, 'M-6.4,-14 L-3,-17 L-2,-10 L3,-10 L3.4,-17 L6,-14 C8.4,-9 9.2,-2 8.6,8 L7.6,13.4 L-6.6,13.4 C-7,6 -8.4,0 -8.4,-4Z', '#eef0ec', shade('#eef0ec'));
        } else {
            line(ctx, 'M1,-5 C4,-3.4 6,-3.6 8,-5', tone(c, -0.3), 0.9);
            dot(ctx, 5.6, 8, 0.9, tone(c, -0.45));
        }
    } },
    pelvis: { box: [28, 26, 13, 12], draw(ctx) {
        const v = '#f4f1ea';
        face(ctx, 'M-6.8,-7 L7.6,-7 C9,-2 8.4,3 7,9 C2,11.6 -4,11.4 -7.4,8 C-9.4,3 -8.4,-3 -6.8,-7Z', v, [[poly(-12, -8, -4.4, -8, -3, 13, -12, 13), tone(v, -0.2)]]);
        face(ctx, poly(-8, -7.4, 8, -7.4, 8.4, -4.6, -8.4, -4.6), '#d9482f');
        for (const [x, y] of [[-3, -1], [4, 0], [0, 5]]) face(ctx, `M${x},${y + 2.2} C${x - 4},${y - 1} ${x - 1.4},${y - 3} ${x},${y - 0.8} C${x + 1.4},${y - 3} ${x + 4},${y - 1} ${x},${y + 2.2}Z`, '#e0523c');
    } },
    armUpper: { box: [20, 34, 10, 16], draw(ctx, c) {
        face(ctx, 'M-3.8,-9 C-3.2,-13.6 3.2,-13.6 4,-9 C4.4,-4 3.4,1 3,5 L2.4,11.8 L-2.4,11.8 C-2.8,8 -3,4 -3.4,1 C-3.8,-3 -4,-6 -3.8,-9Z', c, [[poly(-6, -14, -1.2, -11, -1.6, 2, -0.6, 13, -6, 13), tone(c, -0.2)]]);
    } },
    legUpper: { box: [26, 46, 13, 22], draw(ctx, c) {
        face(ctx, 'M-6,-11 C-5,-17.6 5,-17.6 6.4,-11 C7,-4 5.4,5 4.3,11 C4,16.6 -3,16.6 -3.8,12 C-4.4,6 -7,-3 -6,-11Z', c, [[poly(-8, -14, -1.6, -10, -1.4, 6, -0.4, 18, -8, 18), tone(c, -0.2)]]);
        const v = '#f4f1ea';
        face(ctx, 'M-6.8,-11 C-5.6,-18 5.6,-18 7.2,-11 L7.4,-4.4 L1,-5.4 L-6.6,-4Z', v, [[poly(-9, -18, -2.4, -16, -2.4, -3, -9, -3), tone(v, -0.2)]]);
    } },
    legLower: { box: [36, 48, 12, 18], draw(ctx, c) {
        face(ctx, 'M-3.4,-13 C-2.6,-16 3,-16 3.8,-12.6 C4,-8 3.2,0 2.8,9 L6,13.6 L11,15.4 C12.4,16.4 12,18 11,18 L-4,18 C-5,14 -2.6,11 -2.4,8 C-2.6,5 -5.6,2 -5.4,-4 C-5.2,-8 -4,-10 -3.4,-13Z', c, [[poly(-7, -14, -1, -12, -1.8, -4, -0.6, 13, 3, 16.6, 13, 17, 13, 19, -7, 19), tone(c, -0.2)]]);
    } },
};

/** 長袖の人の腕は、袖のない絵に描き直す */
BARE.armLower = { box: [20, 36, 9, 15], draw(ctx, c) {
    face(ctx, 'M-2.6,-9.6 C-2,-12 2.2,-12 2.8,-9.4 C3.6,-6 3,-2 2.3,2 L1.9,5.6 L3.6,7.4 L4.1,10 L3.2,12.8 L0.4,13.8 L-1.9,12.4 L-2.6,9 L-1.8,5.4 C-2,2 -3.2,-4 -2.6,-9.6Z', c, [[poly(-4, -12, -0.8, -10, -1, 10, 1, 14, -4, 14), tone(c, -0.2)], [poly(1, 10.4, 4.2, 9.8, 3.8, 10.8, 1.2, 11.2), tone(c, -0.36)]]);
} };

function bake(scene, key, [w, h, ox, oy], draw) {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, w * ART_RES, h * ART_RES);
    const ctx = texture.getContext();
    ctx.scale(ART_RES, ART_RES);
    ctx.translate(ox, oy);
    draw(ctx);
    texture.refresh();
}

/** テクスチャ名 → 画像の中での原点（0〜1） */
export const GEAR_ORIGIN = {};
const origin = (key, [w, h, ox, oy]) => (GEAR_ORIGIN[key] = [ox / w, oy / h]);
for (const [k, { box }] of Object.entries(GEAR)) origin(`gear/${k}`, box);
for (const [k, { box }] of Object.entries(ARMOR)) for (const s of ['', '_crack']) origin(`armor/${k}${s}`, box);

/** 今回使う装備の絵だけを用意する */
export function bakeGear(scene, equipment, look) {
    if (equipment === 'none') return;
    if (equipment === 'full_armor') {
        for (const [k, { box, draw }] of Object.entries(ARMOR)) {
            bake(scene, `armor/${k}`, box, draw);
            bake(scene, `armor/${k}_crack`, box, (ctx) => {
                draw(ctx);
                crack(ctx, box[0] * 0.7, box[1] * 0.7);
            });
        }
    } else if (equipment === 'underwear') {
        for (const [k, { box, draw }] of Object.entries(BARE)) bake(scene, `bare/${look}/${k}`, box, (ctx) => draw(ctx, SKINS[look], look));
    } else for (const [k, { box, draw }] of Object.entries(GEAR)) bake(scene, `gear/${k}`, box, draw);
}
