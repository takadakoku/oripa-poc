import { makeTexture } from './Pen.js';

const RES = 4; // 顔が小さいので、ほかの絵より細かく描く
const BLOOD = '#b3161b';
const TIRE = '#26272a';
const METAL = '#b9bfc6';
const EDGE = 'rgba(0, 0, 0, .3)';

/**
 * パーツごとの絵。黒い輪郭線を使わず、色の面だけで人の形を描く。頭は小さく、顔は横顔。
 * 原点は剛体の基準点で、キャラクターは右を向いている。関節の位置は characters/CharacterBase.js の寸法に合わせている。
 * box: [幅, 高さ, 原点x, 原点y]。draw(pen, c, state, id) の state は次のとおり。
 *   頭: calm（待機） / scream（落下中） / dead（強い被弾）　それ以外: ok / hurt（破損）
 */

// --- 描き方 ------------------------------------------------------------------

/** 点をなめらかにつないだ閉じた輪郭 */
function trace(ctx, pts) {
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    ctx.beginPath();
    ctx.moveTo(...mid(pts[pts.length - 1], pts[0]));
    pts.forEach((pt, i) => ctx.quadraticCurveTo(...pt, ...mid(pt, pts[(i + 1) % pts.length])));
    ctx.closePath();
}

/** 色の面。shade を渡すと、その x より左（背中側）を少しだけ暗くする */
function shape({ ctx }, pts, fill, { shade = null, edge = true } = {}) {
    ctx.save();
    trace(ctx, pts);
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
        ctx.strokeStyle = EDGE;
        ctx.lineWidth = 0.6;
        ctx.stroke();
    }
    if (shade !== null) {
        ctx.clip();
        ctx.fillStyle = 'rgba(0, 0, 0, .12)';
        ctx.fillRect(shade - 60, -60, 60, 120);
    }
    ctx.restore();
}

/** 角のある面 */
function flat({ ctx }, pts, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
}

function stroke({ ctx }, pts, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
}

function disc({ ctx }, x, y, rx, ry, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
}

/** 血の跡 */
function blood(p, x, y, k = 1) {
    shape(p, [[x - 3 * k, y - 1.6 * k], [x + k, y - 2.2 * k], [x + 3.2 * k, y - 0.4 * k], [x + 1.6 * k, y + 1.4 * k], [x + 0.8 * k, y + 4.4 * k], [x - 0.4 * k, y + 1.6 * k], [x - 2.6 * k, y + 1.4 * k]], BLOOD, { edge: false });
}

// --- 体 ---------------------------------------------------------------------

const LIMBS = {
    armUpper: {
        box: [18, 34, 9, 17],
        draw: (p, c, s) => {
            shape(p, [[-3.4, -11], [0, -13], [3.4, -11], [3.6, -3], [2.8, 8], [2, 11.5], [-2, 11.5], [-2.8, 8], [-3.4, -3]], c.skin, { shade: -0.8 });
            shape(p, [[-4, -10], [-2, -13.6], [2, -13.6], [4.2, -10], [4.4, -2], [4.2, 1.6], [-4.2, 1.6], [-4.4, -2]], c.shirt, { shade: -1 });
            if (s === 'hurt') blood(p, 0, 4, 0.9);
        },
    },
    armLower: {
        box: [18, 38, 9, 16],
        draw: (p, c, s) => {
            shape(p, [[-2.4, -11], [2.4, -11], [3.2, -5], [2.4, 3], [1.9, 8], [-1.9, 8], [-2.2, 3], [-3, -5]], c.skin, { shade: -0.8 });
            // 軽く握った手と親指
            shape(p, [[-2, 6.4], [1.8, 6.4], [3.2, 9], [3, 12.6], [1, 14.4], [-2, 13.8], [-2.8, 10]], c.skin, { shade: -1 });
            shape(p, [[1.6, 7.6], [4, 9], [4.4, 11.4], [3.2, 11.8], [2, 10]], c.skin);
            if (s === 'hurt') blood(p, 0, -2, 0.8);
        },
    },
    legUpper: {
        box: [22, 42, 11, 21],
        draw: (p, c, s) => {
            shape(p, [[-5, -13], [0, -16], [5, -13], [5.6, -4], [4.6, 8], [3.6, 14.6], [-3, 14.6], [-4, 8], [-5.4, -4]], c.shorts ? c.skin : c.pants, { shade: -1.4 });
            if (c.shorts) shape(p, [[-5.4, -13], [0, -16.6], [5.6, -13], [6.4, -4], [6.2, 5], [6, 7.4], [-5.4, 7.4], [-5.6, 5], [-6, -4]], c.pants, { shade: -1.6 });
            if (s === 'hurt') blood(p, 0, c.shorts ? 9 : 0, 1);
        },
    },
    legLower: {
        box: [34, 44, 12, 18],
        draw: (p, c, s) => {
            const leg = [[-3, -14.4], [3, -14.4], [3.8, -9], [3, 0], [2.4, 8], [2.4, 13], [-2.4, 13], [-2.6, 8], [-4.6, -2], [-4.2, -9]];
            shape(p, leg, c.shorts ? c.skin : c.pants, { shade: -1.2 });
            if (c.shorts) shape(p, [[-2.8, 5.6], [2.7, 5.6], [2.7, 13], [-2.8, 13]], '#eeeeea', { edge: false }); // 靴下
            else shape(p, [[-3.6, 6], [3.4, 6], [4, 12.6], [-3.6, 12.6]], c.pants, { shade: -1.2, edge: false }); // すそ
            // スニーカー
            shape(p, [[-4.2, 10.4], [-1, 11], [3, 10], [6, 13], [11, 14], [12.6, 17], [-4.4, 17.4], [-4.8, 13]], c.shoes);
            flat(p, [[-4.4, 16.1], [12.2, 16.1], [12, 17.8], [-4.2, 17.8]], '#f3f3ef');
            stroke(p, [[3.4, 12.4], [5, 11.4]], '#f3f3ef', 0.7);
            stroke(p, [[5, 13.6], [6.6, 12.6]], '#f3f3ef', 0.7);
            if (s === 'hurt') blood(p, 0, -5, 0.9);
        },
    },
};

const TORSO_BOX = [36, 52, 16, 26];
const HEAD_BOX = [52, 48, 26, 26];
const FRAME_BOX = [110, 100, 50, 76];

/** 横から見た胴体。胸は前（右）、腰から下はズボン */
function torso(p, c, s, id) {
    const belly = c.belly ?? 0;
    shape(p, [[-5.4, 6], [6 + belly, 6], [7, 12], [6, 19.4], [0, 21], [-6.6, 19], [-7.6, 12]], c.pants, { shade: -2 });
    shape(p, [[-3.4, -20], [2.6, -20.4], [6, -16], [8.4, -9], [7.4 + belly * 0.7, 0], [7 + belly, 7], [6 + belly * 0.6, 11.4], [-6.4, 11.4], [-6, 4], [-7.4, -6], [-6.6, -15]], c.shirt, { shade: -2.4 });
    if (id === 'wheelchair') {
        stroke(p, [[4.6, -17], [6.8, -8], [6 + belly, 9]], 'rgba(0, 0, 0, .35)', 0.8); // 前合わせ
    } else if (id === 'segway') {
        stroke(p, [[-3.6, -17], [-4.4, -6], [-3.4, 9]], '#e8ecea', 1.4);
    } else {
        flat(p, [[-6.2, 9.8], [6 + belly * 0.8, 9.8], [6 + belly * 0.7, 11.8], [-6.4, 11.8]], '#2b2624'); // ベルト
    }
    if (s === 'hurt') {
        blood(p, 2, -8, 1.4);
        blood(p, -2, 3, 1);
    }
}

/** 横顔。首も頭の絵に含める（分離すると首ごと外れる） */
function head(p, c, s, id) {
    if (id === 'segway') shape(p, [[-7, -6], [-13, -8], [-18, -3], [-17, 5], [-19, 11], [-14, 7], [-13, 0], [-7, 0]], c.hair, { shade: -14 }); // 結んだ髪
    shape(p, [[-5, 2], [3, 5], [3.4, 10], [4, 15.4], [-4, 15.6], [-4.6, 10]], c.skin, { shade: 0.4, edge: false });

    const open = s === 'scream';
    const dead = s === 'dead';
    const jaw = open ? 2.6 : dead ? 1 : 0; // 叫ぶとあごが下がる
    // 額 → 鼻 → 口 → あご → えり足 → 後頭部
    shape(p, [[1, -12.6], [6.6, -11], [8.4, -7], [8, -3.4], [9.4, -1], [11.8, 2], [9.6, 3.4], [9.2, 5], [9.6 - jaw * 0.3, 7 + jaw], [8, 10.6 + jaw], [3.4, 11 + jaw * 0.8], [-1.6, 7.6], [-6, 6.4], [-9, 1], [-9.4, -6], [-5.6, -11.6]], c.skin, { shade: -1.5 });

    // 髪・帽子
    if (id === 'bicycle') {
        shape(p, [[-9.6, -7], [-6, -7.6], [-2.6, -5], [-1.6, -1], [-3.4, 1], [-4.6, 6], [-8, 5], [-10, 0]], c.hair); // 横と後ろだけ残った髪
        stroke(p, [[-5, -11.6], [0, -13], [5, -11.8]], c.hair, 0.6);
    } else if (id === 'wheelchair') {
        shape(p, [[-9.6, -4], [-4, -4.6], [-2, 0], [-4.6, 5], [-8, 5]], c.hair);
        shape(p, [[-10.4, -4.6], [-9.6, -11.6], [-2, -15.4], [6, -13.4], [9.2, -7.4], [8, -5.4]], c.hat, { shade: -2 });
        shape(p, [[5, -8.4], [12, -7.6], [17, -5.6], [15.6, -4.4], [7, -5]], c.hat); // つば
        shape(p, [[-2, 3], [2, 6], [8.6, 5.4], [10.6, 7 + jaw], [9, 13 + jaw], [3, 14 + jaw], [-2.4, 9]], c.hair); // ひげ
    } else if (id === 'segway') {
        shape(p, [[8.6, -7], [7, -12.6], [0, -15], [-7.6, -12.4], [-10.6, -5], [-9, 3], [-5, 4], [-3, -2], [2, -5], [6, -8]], c.hair, { shade: -3 });
        shape(p, [[4, -9.6], [11, -9.4], [16, -7], [14.6, -5.8], [5, -7]], c.hat); // サンバイザー
        stroke(p, [[5.6, -8.4], [-9.6, -6.4]], c.hat, 2);
    } else {
        shape(p, [[-9.4, -4], [-3, -4], [-3, 1], [-5, 5], [-8.6, 4]], c.hair);
        shape(p, [[-10.4, -3.6], [-11, -10], [-6, -15.6], [2, -16.4], [8, -12], [9.4, -5.4], [2, -5.6]], c.hat, { shade: -2 });
        stroke(p, [[-9.4, -5.4], [8.2, -6.8]], 'rgba(0, 0, 0, .25)', 2.4); // 折り返し
    }
    // 耳
    shape(p, [[-3.6, -2.4], [-1, -3], [0.2, -0.6], [-1, 3], [-3, 2.4]], c.skin);
    stroke(p, [[-2.4, -1], [-1.2, 0.6]], EDGE, 0.6);

    // 目とまゆ
    if (dead) {
        stroke(p, [[4.4, -1.6], [6, -0.8], [7.8, -1.6]], '#1f1a18', 0.9);
        stroke(p, [[3.6, -4], [8, -3]], '#1f1a18', 0.9);
    } else {
        const k = open ? 1.45 : 1;
        disc(p, 6, -1.8, 1.9 * k, 1.35 * k, '#ffffff');
        disc(p, open ? 6.8 : 7, -1.8, 0.85, 0.95, '#1f1a18');
        stroke(p, open ? [[3.4, -5], [5.6, -6.2], [8, -5.4]] : [[3.6, -4], [8.2, -4]], c.brow ?? c.hair, 1);
    }
    // 口
    if (open) {
        shape(p, [[4.2, 5.2], [9.4, 4.8], [9.4, 7], [8.4, 10.4], [5.4, 10.2]], '#561416');
        flat(p, [[5.6, 5.4], [8.8, 5.1], [8.7, 6.2], [5.8, 6.5]], '#f5f2ea');
    } else if (dead) {
        shape(p, [[5.4, 6], [9.2, 5.6], [8.8, 8.2], [6, 8.2]], '#561416');
    } else {
        stroke(p, [[6, 6.4], [9, 6.2]], '#6b3530', 0.8);
    }
    if (id === 'bicycle') shape(p, [[5, 3.6], [9.4, 2.8], [11, 5], [8.4, 5.6], [5, 6]], c.hair); // 口ひげ
    if (dead) {
        blood(p, 3, -6, 1);
        blood(p, 8.4, 4, 0.7);
    }
}

// --- 乗り物 ------------------------------------------------------------------

/** 金属の管。暗い縁の上に色を重ね、上側に細い光を入れる */
function pipe(p, pts, color, w = 3) {
    stroke(p, pts, 'rgba(0, 0, 0, .55)', w + 0.8);
    stroke(p, pts, color, w);
    stroke(p, pts.map(([x, y]) => [x - 0.4, y - 0.5]), 'rgba(255, 255, 255, .3)', w * 0.25);
}

/** 車体。原点は車輪の中心の高さ。腰・手・足の位置は config/characterConfig.js の vehicle と揃える */
const FRAMES = {
    bicycle(p, c, s) {
        pipe(p, [[-32, 0], [-4, 0], [-15, -25], [-32, 0]], c.vehicle, 2.2);
        pipe(p, [[-4, 0], [19, -29], [-14, -24]], c.vehicle, 3);
        pipe(p, [[32, 0], [27, -11], [17, -43]], c.vehicle, 2.6);
        pipe(p, [[-15, -25], [-16.4, -29]], METAL, 2);
        stroke(p, [[15, -44], [23, -44.6]], '#26272a', 3); // ハンドル
        shape(p, [[-26, -32], [-18, -31.6], [-7, -30.4], [-7, -28.4], [-16, -27.6], [-25, -28]], '#33251f'); // サドル
        disc(p, -4, 0, 5, 5, '#54585d');
        disc(p, -4, 0, 2, 2, METAL);
        stroke(p, [[-4, 0], [0, 7]], '#54585d', 1.8); // クランク
        if (s === 'hurt') dent(p, 8, -16);
    },
    wheelchair(p, c, s) {
        pipe(p, [[-27, -46], [-19, -45], [-16, -8], [24, -8], [31, 15], [39, 17]], METAL, 2.6);
        pipe(p, [[-16, -8], [0, 0], [30, 14]], METAL, 2.2);
        pipe(p, [[-17, -24], [14, -24], [16, -8]], METAL, 2);
        stroke(p, [[-28, -46], [-23, -45.6]], '#26272a', 3.6); // 押し手
        flat(p, [[-20.4, -42], [-17, -42], [-14, -9], [-17.4, -9]], c.vehicle); // 背もたれ
        flat(p, [[-16, -11], [23, -11], [23, -7], [-16, -7]], c.vehicle); // 座面
        stroke(p, [[-6, -25], [13, -25]], '#26272a', 2.8); // ひじ掛け
        if (s === 'hurt') dent(p, -4, -9);
    },
    segway(p, c, s) {
        disc(p, 7, -1, 15, 15, '#1b1c1e'); // 奥側の車輪。手前側は独立したパーツ
        pipe(p, [[14, -10], [21, -67]], METAL, 3);
        stroke(p, [[15, -69], [27, -69.6]], '#26272a', 3.2); // ハンドル
        shape(p, [[18, -74], [26, -74], [26, -69], [19, -69]], '#3a3d42');
        shape(p, [[-24, -14], [23, -14], [23, -8], [16, -5], [-17, -5], [-24, -8]], c.vehicle, { shade: -10 });
        flat(p, [[-20, -14.4], [18, -14.4], [18, -12.4], [-20, -12.4]], '#26272a'); // 足を置くゴム
        if (s === 'hurt') dent(p, 6, -9);
    },
    skateboard(p, c, s) {
        for (const x of [-23, 23]) flat(p, [[x - 5, -3], [x + 5, -3], [x + 2, 6], [x - 2, 6]], METAL);
        shape(p, [[-47, -11.6], [-44, -11.6], [-35, -6], [35, -6], [44, -11.6], [47, -11.6], [46, -8], [37, -2], [-37, -2], [-46, -8]], c.vehicle);
        stroke(p, [[-44, -10.6], [-35, -5.6], [35, -5.6], [44, -10.6]], '#26272a', 1.6); // デッキテープ
        if (s === 'hurt') dent(p, 4, -4);
    },
};

function wheel(p, r, s, id) {
    if (r < 12) {
        disc(p, 0, 0, r - 0.4, r - 0.4, id === 'skateboard' ? '#ece8dc' : TIRE);
        disc(p, 0, 0, r * 0.45, r * 0.45, METAL);
        disc(p, r * 0.24, 0, 1, 1, '#54585d');
        return;
    }
    if (id === 'segway') {
        disc(p, 0, 0, r - 0.5, r - 0.5, TIRE);
        disc(p, 0, 0, r * 0.62, r * 0.62, METAL);
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            stroke(p, [[0, 0], [Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55]], '#70757b', 2);
        }
        disc(p, 0, 0, 2.6, 2.6, '#54585d');
    } else {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI;
            const [x, y] = [Math.cos(a) * (r - 3), Math.sin(a) * (r - 3)];
            stroke(p, [[-x, -y], [x, y]], '#8d949b', 0.6);
        }
        ring(p, r - 1.6, TIRE, 2.8);
        ring(p, r - 3.6, METAL, 1.2);
        if (id === 'wheelchair') ring(p, r - 6.6, METAL, 1); // 手で回す輪
        disc(p, 0, 0, 2.2, 2.2, '#54585d');
    }
    if (s === 'hurt') dent(p, r * 0.55, 0);
}

function ring({ ctx }, r, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
}

/** 乗り物のひび */
function dent(p, x, y) {
    stroke(p, [[x - 4, y - 4], [x - 0.6, y - 0.6], [x - 2.4, y + 1.6], [x + 3, y + 4.6]], '#1b1c1e', 1.2);
}

// --- 公開関数 ----------------------------------------------------------------

/** 剛体の基準点が画像のどこにあるか（CharacterBase が表示位置を合わせるのに使う） */
export function artBox(part, wheelRadius) {
    if (part === 'torso') return TORSO_BOX;
    if (part === 'head') return HEAD_BOX;
    if (part === 'frame') return FRAME_BOX;
    if (wheelRadius) return [wheelRadius * 2 + 6, wheelRadius * 2 + 6, wheelRadius + 3, wheelRadius + 3];
    return LIMBS[part].box;
}

export const charKey = (id, part, state) => `characters/${id}/${part}_${state}`;

/** 差し替え用の画像名の一覧にもなる: assets/characters/<id>/<part>_<state>.png */
export function createCharacterTextures(scene, id, config) {
    const c = config.colors;
    const add = (part, state, box, draw) => makeTexture(scene, charKey(id, part, state), ...box, draw, RES);
    for (const s of ['calm', 'scream', 'dead']) add('head', s, HEAD_BOX, (p) => head(p, c, s, id));
    for (const s of ['ok', 'hurt']) {
        add('torso', s, TORSO_BOX, (p) => torso(p, c, s, id));
        for (const [part, { box, draw }] of Object.entries(LIMBS)) add(part, s, box, (p) => draw(p, c, s, id));
        add('frame', s, FRAME_BOX, (p) => FRAMES[id](p, c, s));
        for (const [part, w] of Object.entries(config.vehicle.wheels)) add(part, s, artBox(part, w.r), (p) => wheel(p, w.r, s, id));
    }
}
