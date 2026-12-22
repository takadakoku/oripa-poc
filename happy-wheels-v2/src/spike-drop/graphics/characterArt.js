import { makeTexture } from './Pen.js';

const INK = '#1c1a18';
const SKIN_HURT = '#d8453a';
const STEEL = '#b9bfc2';
const TIRE = '#2d2b2a';

/**
 * パーツごとの絵。原点は剛体の基準点で、キャラクターは右を向いている。
 * box: [幅, 高さ, 原点x, 原点y]。draw(pen, c, state) の state は次のとおり。
 *   頭: calm（待機） / scream（落下中） / dead（強い被弾）　それ以外: ok / hurt（破損）
 */
const LIMBS = {
    armUpper: { box: [18, 32, 9, 16], draw: (p, c, s) => { p.capsule(0, -8, 8, 9, { fill: c.sleeve }); if (s === 'hurt') scratch(p, 0, 1); } },
    armLower: {
        box: [22, 36, 11, 17],
        draw: (p, c, s) => {
            p.capsule(0, -8, 7, 8, { fill: c.skin });
            p.ellipse(0, 11, 5.4, 5, { fill: c.skin });
            p.line([[-1.5, 13], [-1.5, 15.5]], { width: 1.3 }).line([[1.6, 13], [1.6, 15.5]], { width: 1.3 });
            if (s === 'hurt') bandage(p, 0, -1, 5);
        },
    },
    legUpper: { box: [22, 38, 11, 19], draw: (p, c, s) => { p.capsule(0, -10, 10, 11.5, { fill: c.pants }); if (s === 'hurt') rip(p, 0, 2, c.skin); } },
    legLower: {
        box: [34, 40, 12, 18],
        draw: (p, c, s) => {
            p.capsule(0, -10, 8, 10, { fill: c.pants });
            p.poly([[-5.5, 9], [5, 9], [13, 13], [14, 17], [-6, 17]], { fill: c.shoes });
            if (s === 'hurt') rip(p, 0, -2, c.skin);
        },
    },
};

const TORSO_BOX = [36, 50, 18, 25];
const HEAD_BOX = [64, 64, 32, 38];
const FRAME_BOX = [110, 100, 50, 76];

function torso(p, c, s, id) {
    p.poly([[-9, -17], [8, -17], [12, -8], [12, 14], [8, 19], [-9, 19], [-12, 12], [-11, -8]], { fill: c.shirt });
    if (id === 'bicycle') {
        // ランニングシャツと腹
        p.poly([[-6, -18], [5, -18], [3, -10], [-4, -10]], { fill: c.skin, width: 1.8 });
        p.arc(5, 8, 8, 7, -70, 80, { width: 1.6 });
        p.poly([[-10, 14], [10, 14], [8, 19], [-9, 19]], { fill: c.pants, width: 1.8 });
    } else if (id === 'wheelchair') {
        // 雑なアロハ
        for (const [x, y] of [[-5, -9], [4, -2], [-6, 5], [6, 10], [1, -13]]) {
            p.ellipse(x, y, 2.6, 2.6, { fill: '#f7e7a0', stroke: null }).ellipse(x, y, 0.9, 0.9, { fill: '#e08a2c', stroke: null });
        }
        p.line([[2, -17], [3, 18]], { width: 1.3 });
    } else if (id === 'segway') {
        // ジャージ
        p.line([[3, -17], [4, 18]], { width: 1.4 });
        p.line([[-9, -12], [-9, 14]], { width: 2, stroke: '#f2efe4' });
    } else {
        // パーカーのポケットとひも
        p.poly([[-3, 5], [8, 5], [10, 13], [-5, 13]], { fill: '#d97615', width: 1.6 });
        p.line([[2, -15], [3, -7]], { width: 1.3 }).line([[6, -15], [6, -8]], { width: 1.3 });
    }
    if (s === 'hurt') {
        scratch(p, -2, -4);
        bandage(p, 2, 6, 9);
    }
}

function head(p, c, s, id) {
    // 奥にある髪
    if (id === 'segway') p.poly([[-10, -8], [-24, -12], [-29, 2], [-24, 14], [-20, 4], [-12, 4]], { fill: '#7a3b26' });

    p.poly([[-13, -12], [-4, -18], [8, -17], [15, -9], [16, 2], [13, 12], [4, 17], [-7, 15], [-14, 7], [-16, -3]], { fill: c.skin, step: 7 });
    p.ellipse(-8, 1, 3.4, 4.4, { fill: c.skin, width: 1.8 }); // 耳
    p.poly([[13, -4], [20, 1], [14, 4]], { fill: c.skin, width: 2 }); // 鼻

    if (id === 'bicycle') {
        // バーコード頭
        p.poly([[-15, -8], [-16, 4], [-12, 6], [-11, -4], [-9, -8]], { fill: '#4b4540', width: 1.6 });
        for (const o of [0, 3, 6]) p.arc(-1, -10 + o * 0.4, 12 - o * 0.6, 9 - o * 0.7, 190, 318, { width: 1.3 });
    } else if (id === 'wheelchair') {
        p.poly([[-14, 6], [-10, 5], [0, 8], [12, 5], [14, 12], [7, 23], [-4, 21], [-13, 13]], { fill: '#e6e2d8', width: 2 }); // ひげ
        p.poly([[-17, -7], [-12, -20], [4, -23], [14, -17], [15, -9]], { fill: '#3f6b4a' }); // 帽子
        p.poly([[8, -13], [26, -12], [25, -8], [8, -8]], { fill: '#335a3d', width: 2 });
    } else if (id === 'segway') {
        p.poly([[-16, -1], [-15, -14], [-3, -21], [10, -19], [16, -10], [2, -11], [-8, -6], [-11, 3]], { fill: '#7a3b26' });
        p.poly([[2, -15], [27, -13], [26, -9], [1, -10]], { fill: '#f3a6b8', width: 2 }); // サンバイザー
    } else {
        p.poly([[-17, -5], [-14, -18], [-2, -25], [11, -20], [16, -7]], { fill: '#3aa35a' }); // ニット帽
        p.poly([[-18, -8], [16, -10], [17, -4], [-17, -2]], { fill: '#2d8247', width: 2 });
        p.ellipse(-1, -25, 4, 4, { fill: '#f1e9cf', width: 1.8 });
    }

    // 目と口
    if (s === 'dead') {
        for (const x of [2, 11]) {
            p.line([[x - 2.6, -5.6], [x + 2.6, -0.4]], { width: 2.1, rough: 0.2 });
            p.line([[x + 2.6, -5.6], [x - 2.6, -0.4]], { width: 2.1, rough: 0.2 });
        }
        p.arc(6, 11, 5, 3.4, 190, 350, { width: 2 });
        p.poly([[7, 9], [11, 9], [10.5, 15], [7.5, 15]], { fill: '#ee7f8b', width: 1.4 }); // 舌
        bandage(p, -5, -11, 6);
    } else {
        const open = s === 'scream';
        const r = open ? 4.6 : 3.6;
        for (const x of [2, 11]) p.ellipse(x, -3, r, r + 0.6, { fill: '#fff', width: 1.7 });
        for (const x of [2.8, 11.8]) p.ellipse(x, open ? -1.4 : -2.6, 1.3, 1.5, { fill: INK, stroke: null });
        if (open) p.ellipse(7, 10, 4.6, 5.4, { fill: '#7b1f22', width: 2 });
        else p.line([[1, 9], [4, 7.6], [7, 9.4], [10, 8], [12, 9]], { width: 1.9 });
    }
    // 歯が抜けている
    if (id === 'skateboard' && s === 'scream') p.poly([[5, 5.4], [8, 5.4], [8, 8], [5, 8]], { fill: '#fff', width: 1.1 });
    if (id === 'bicycle') p.poly([[1, 4], [8, 2.6], [16, 5], [12, 7.4], [8, 6], [2, 7.6]], { fill: '#4b4540', width: 1.4 }); // 口ひげ
}

const FRAMES = {
    bicycle(p, c, s) {
        const pipe = (pts) => p.line(pts, { width: 6.4 }).line(pts, { width: 3.2, stroke: '#3f8f6b' });
        pipe([[-32, 0], [-4, -2], [18, -30], [-16, -24], [-32, 0]]);
        pipe([[-16, -28], [-4, -2]]);
        pipe([[32, 0], [18, -34]]);
        p.line([[18, -32], [16, -44], [24, -45]], { width: 4 });
        p.poly([[-25, -31], [-6, -33], [-8, -28], [-22, -27]], { fill: '#5a3a26' }); // サドル
        p.poly([[24, -42], [46, -42], [42, -24], [27, -24]], { fill: '#c9b48a' }); // かご
        p.line([[31, -42], [32, -24]], { width: 1.3 }).line([[38, -42], [37, -24]], { width: 1.3 }).line([[25, -33], [44, -33]], { width: 1.3 });
        p.ellipse(-4, -2, 6, 6, { fill: STEEL, width: 2 });
        if (s === 'hurt') dent(p, 6, -20);
    },
    wheelchair(p, c, s) {
        const pipe = (pts) => p.line(pts, { width: 5.6 }).line(pts, { width: 2.8, stroke: STEEL });
        pipe([[-28, -48], [-19, -46], [-16, 4], [28, 4]]);
        pipe([[30, 16], [28, -8], [-16, -8]]);
        p.poly([[-20, -44], [-13, -44], [-11, -10], [-18, -10]], { fill: '#35506e' });
        p.poly([[-18, -13], [24, -13], [24, -6], [-18, -6]], { fill: '#35506e' });
        p.line([[-14, -26], [18, -26], [18, -12]], { width: 4.4 });
        p.poly([[20, 16], [40, 17], [40, 21], [20, 20]], { fill: '#6b6f72', width: 2 }); // 足置き
        if (s === 'hurt') dent(p, -14, -30);
    },
    segway(p, c, s) {
        p.line([[14, -8], [22, -68]], { width: 7 }).line([[14, -8], [22, -68]], { width: 3.4, stroke: STEEL });
        p.line([[15, -67], [28, -69]], { width: 5 });
        p.poly([[17, -76], [27, -77], [27, -70], [18, -69]], { fill: '#9fd0df', width: 2 });
        p.poly([[-22, -12], [22, -12], [20, -3], [-20, -3]], { fill: '#e7e2d4' });
        p.poly([[-21, -14], [18, -14], [18, -11], [-21, -11]], { fill: '#4b4b4b', width: 1.6 });
        if (s === 'hurt') dent(p, 18, -40);
    },
    skateboard(p, c, s) {
        p.poly([[-44, -11], [-36, -5], [36, -5], [44, -11], [46, -7], [37, 1], [-37, 1], [-46, -7]], { fill: '#d9b36a' });
        p.line([[-36, -5], [36, -5]], { width: 3.2 });
        p.poly([[-28, 1], [-18, 1], [-21, 8], [-25, 8]], { fill: STEEL, width: 1.6 });
        p.poly([[18, 1], [28, 1], [25, 8], [21, 8]], { fill: STEEL, width: 1.6 });
        if (s === 'hurt') dent(p, 4, -3);
    },
};

function wheel(p, r, s, id) {
    if (r < 12) {
        p.ellipse(0, 0, r - 0.5, r - 0.5, { fill: id === 'skateboard' ? '#f1e9cf' : TIRE });
        p.ellipse(0, 0, r * 0.35, r * 0.35, { fill: STEEL, width: 1.2 });
        p.line([[0, 0], [r * 0.7, 0]], { width: 1.2 });
        return;
    }
    const solid = id === 'segway';
    p.ellipse(0, 0, r - 2.5, r - 2.5, { fill: solid ? TIRE : null, width: 5 });
    if (solid) p.ellipse(0, 0, r * 0.55, r * 0.55, { fill: STEEL, width: 2 });
    const n = solid ? 3 : 5;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI;
        const l = solid ? r * 0.5 : r - 5;
        p.line([[-Math.cos(a) * l, -Math.sin(a) * l], [Math.cos(a) * l, Math.sin(a) * l]], { width: 1.3 });
    }
    if (id === 'wheelchair') p.ellipse(0, 0, r - 8, r - 8, { width: 1.6 });
    p.ellipse(0, 0, 3, 3, { fill: STEEL, width: 1.4 });
    if (s === 'hurt') p.poly([[r - 9, -5], [r + 1, -8], [r + 1, 5], [r - 7, 4]], { fill: '#6e6e6e', width: 1.6 });
}

// --- 破損の描き込み ----------------------------------------------------------

function scratch(p, x, y) {
    for (const o of [-3, 0, 3]) p.line([[x - 3 + o, y - 4], [x + o, y + 4]], { width: 1.5, stroke: SKIN_HURT });
}

function bandage(p, x, y, w) {
    p.poly([[x - w, y - 2.6], [x + w, y - 4], [x + w, y + 1.4], [x - w, y + 2.6]], { fill: '#fbf3dc', width: 1.5 });
    p.ellipse(x, y - 0.6, 1.6, 1.4, { fill: SKIN_HURT, stroke: null });
}

function rip(p, x, y, skin) {
    p.poly([[x - 4, y - 5], [x, y - 3], [x + 4, y - 6], [x + 4, y + 4], [x + 1, y + 2], [x - 4, y + 5]], { fill: skin, width: 1.5 });
    p.line([[x - 2, y - 1], [x + 2, y + 1]], { width: 1.4, stroke: SKIN_HURT });
}

function dent(p, x, y) {
    p.line([[x - 6, y - 5], [x - 1, y], [x - 4, y + 3], [x + 4, y + 7]], { width: 2 });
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
    const add = (part, state, box, draw) => makeTexture(scene, charKey(id, part, state), ...box, draw);
    for (const s of ['calm', 'scream', 'dead']) add('head', s, HEAD_BOX, (p) => head(p, c, s, id));
    for (const s of ['ok', 'hurt']) {
        add('torso', s, TORSO_BOX, (p) => torso(p, c, s, id));
        for (const [part, { box, draw }] of Object.entries(LIMBS)) add(part, s, box, (p) => draw(p, c, s));
        add('frame', s, FRAME_BOX, (p) => FRAMES[id](p, c, s));
        for (const [part, w] of Object.entries(config.vehicle.wheels)) add(part, s, artBox(part, w.r), (p) => wheel(p, w.r, s, id));
    }
}
