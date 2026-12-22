/** Canvas で描く仮素材。assets/images/ に同名の画像を置けば使われなくなる */
const TAU = Math.PI * 2;
const INK = '#0c0a0a';

const METAL = {
    steel: { light: '#c9cdd0', mid: '#8d9296', dark: '#4c5054', shine: '#f6f8f8', scratch: '#33363a' },
    hot: { light: '#c9cdd0', mid: '#8d9296', dark: '#4c5054', shine: '#f6f8f8', scratch: '#33363a', heat: true },
    gold: { light: '#f7d766', mid: '#cf9a22', dark: '#7d550c', shine: '#fffbe0', scratch: '#5b3c06' },
};

const DRAW = {
    head: { w: 480, h: 160, frames: 3, draw: drawHeads },
    torso: { w: 96, h: 160, draw: drawTorso },
    arm_upper: { w: 48, h: 104, draw: drawArmUpper },
    arm_lower: { w: 56, h: 112, draw: drawArmLower },
    leg_upper: { w: 48, h: 120, draw: drawLegUpper },
    leg_lower: { w: 96, h: 128, draw: drawLegLower },
    spike_steel: { w: 128, h: 128, draw: (g) => drawSpike(g, METAL.steel) },
    spike_hot: { w: 128, h: 128, draw: (g) => drawSpike(g, METAL.hot) },
    spike_gold: { w: 128, h: 128, draw: (g) => drawSpike(g, METAL.gold) },
    hammer: { w: 256, h: 140, draw: drawHammer },
    hammer_rod: { w: 32, h: 256, draw: drawHammerRod },
    rotor: { w: 320, h: 64, draw: drawRotor },
    bomb: { w: 128, h: 128, draw: drawBomb },
    plank: { w: 256, h: 32, draw: drawPlank },
    bracket: { w: 128, h: 64, draw: drawBracket },
    bg: { w: 16, h: 1024, draw: drawBg },
    wall: { w: 64, h: 256, draw: drawWall },
    goal_back: { w: 512, h: 96, draw: drawGoalBack },
    goal_front: { w: 512, h: 320, draw: drawGoalFront },
    dot: { w: 32, h: 32, draw: (g) => { g.fillStyle = '#fff'; circle(g, 16, 16, 15); } },
    glow: { w: 128, h: 128, draw: (g) => {
        const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, 'rgba(255,255,255,1)');
        r.addColorStop(0.25, 'rgba(255,255,255,.55)');
        r.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = r;
        g.fillRect(0, 0, 128, 128);
    } },
    ring: { w: 256, h: 256, draw: (g) => {
        g.strokeStyle = 'rgba(255,255,255,.35)';
        g.lineWidth = 26;
        g.beginPath(); g.arc(128, 128, 108, 0, TAU); g.stroke();
        g.strokeStyle = '#fff';
        g.lineWidth = 9;
        g.beginPath(); g.arc(128, 128, 114, 0, TAU); g.stroke();
    } },
    spark: { w: 32, h: 32, draw: (g) => {
        g.fillStyle = '#fff';
        g.beginPath();
        for (let i = 0; i < 8; i++) {
            const r = i % 2 ? 4 : 16;
            g.lineTo(16 + Math.cos(i * TAU / 8) * r, 16 + Math.sin(i * TAU / 8) * r);
        }
        g.fill();
    } },
    splat: { w: 64, h: 64, draw: (g) => {
        g.fillStyle = '#9c0a1e';
        circle(g, 32, 32, 15);
        [[13, 26, 6], [48, 20, 7], [44, 47, 8], [21, 48, 5], [33, 12, 5], [56, 35, 3], [8, 40, 3]].forEach((c) => circle(g, ...c));
        g.fillStyle = 'rgba(255,90,100,.5)';
        circle(g, 27, 27, 4);
    } },
};

/** 差し替え対象ではないエフェクト用 */
export const FX_TEXTURES = ['dot', 'glow', 'ring', 'spark', 'splat'];

export function drawTexture(scene, key) {
    const d = DRAW[key];
    const tex = scene.textures.createCanvas(key, d.w, d.h);
    d.draw(tex.getContext());
    if (d.frames) for (let i = 0; i < d.frames; i++) tex.add(i, 0, (d.w / d.frames) * i, 0, d.w / d.frames, d.h);
    tex.refresh();
}

function circle(g, x, y, r) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
}

/** 毎回同じ模様になる乱数 */
function seeded(seed) {
    let n = seed;
    return () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
    };
}

function shape(g, pts, fill, line = 0) {
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (line) stroke(g, line);
}

function stroke(g, width, color = INK) {
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
}

function polyline(g, pts, width, color = INK) {
    g.beginPath();
    pts.forEach(([x, y]) => g.lineTo(x, y));
    stroke(g, width, color);
}

function ellipse(g, x, y, rx, ry, fill, line = 0) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fillStyle = fill;
    g.fill();
    if (line) stroke(g, line);
}

// --- キャラクター（1 単位 = 4px。右斜め前を向いている） ---------------------------

const SKIN = '#e3b48c';
const SKIN_DARK = '#bd8a64';
const SHIRT = '#7f9a4a';
const SHIRT_DARK = '#5f7634';
const PANTS = '#5a5f80';
const PANTS_DARK = '#434763';
const HAIR = '#5b3a20';

/** 太さが変わる棒。右側に影を付ける */
function drawTube(g, cx, top, bottom, wTop, wBottom, fill, shadow) {
    const path = () => {
        g.beginPath();
        g.arc(cx, top, wTop, Math.PI, 0);
        g.lineTo(cx + wBottom, bottom);
        g.arc(cx, bottom, wBottom, 0, Math.PI);
        g.closePath();
    };
    path();
    g.fillStyle = fill;
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = shadow;
    g.fillRect(cx + wTop * 0.3, 0, 60, 200);
    g.restore();
    path();
    stroke(g, 5);
}

function drawTorso(g) {
    // やせた体に大きすぎる T シャツとズボンの腰
    shape(g, [[20, 118], [76, 118], [74, 148], [22, 148]], PANTS, 5);
    const outline = () => {
        g.beginPath();
        g.moveTo(34, 9);
        g.lineTo(62, 9);
        g.quadraticCurveTo(82, 14, 82, 36);
        g.lineTo(80, 122);
        g.lineTo(62, 129);
        g.lineTo(46, 123);
        g.lineTo(17, 129);
        g.lineTo(14, 36);
        g.quadraticCurveTo(14, 14, 34, 9);
        g.closePath();
    };
    outline();
    g.fillStyle = SHIRT;
    g.fill();
    g.save();
    g.clip();
    shape(g, [[62, 0], [96, 0], [96, 140], [58, 140], [66, 70]], SHIRT_DARK);
    g.restore();
    outline();
    stroke(g, 5);
    ellipse(g, 50, 10, 13, 7, SKIN, 4);
    polyline(g, [[26, 104], [40, 110]], 3, SHIRT_DARK);
    // 胸の継ぎ当て
    shape(g, [[28, 52], [48, 49], [50, 68], [30, 71]], '#d8c87a', 3);
}

function drawArmUpper(g) {
    drawTube(g, 24, 20, 84, 10, 9, SKIN, SKIN_DARK);
    drawTube(g, 24, 20, 46, 14, 15, SHIRT, SHIRT_DARK);
}

function drawArmLower(g) {
    drawTube(g, 28, 22, 84, 9, 7.5, SKIN, SKIN_DARK);
    // 指の開いた手
    for (const [x, y] of [[13, 91], [18, 104], [29, 107], [40, 102]]) {
        polyline(g, [[28, 88], [x, y]], 11);
        polyline(g, [[28, 88], [x, y]], 5, SKIN);
    }
    ellipse(g, 28, 89, 10, 9, SKIN);
}

function drawLegUpper(g) {
    drawTube(g, 24, 22, 98, 15, 13, PANTS, PANTS_DARK);
}

function drawLegLower(g) {
    drawTube(g, 48, 24, 98, 9, 8, SKIN, SKIN_DARK);
    drawTube(g, 48, 24, 58, 13, 13, PANTS, PANTS_DARK);
    shape(g, [[38, 84], [58, 84], [58, 100], [38, 100]], '#ddd8cc', 4);
    // 大きめの靴（つま先は右）
    g.beginPath();
    g.moveTo(35, 98);
    g.lineTo(60, 98);
    g.quadraticCurveTo(90, 101, 90, 119);
    g.lineTo(34, 119);
    g.closePath();
    g.fillStyle = '#6b4630';
    g.fill();
    stroke(g, 5);
    polyline(g, [[36, 119], [88, 119]], 5, '#d3cbb8');
    polyline(g, [[33, 123], [91, 123]], 4);
}

function drawHeads(g) {
    for (let f = 0; f < 3; f++) {
        g.save();
        g.translate(f * 160 + 80, 80);
        drawHead(g, f);
        g.restore();
    }
}

function drawHead(g, face) {
    // 縦長でいびつな輪郭
    const outline = () => {
        g.beginPath();
        g.moveTo(-46, -18);
        g.bezierCurveTo(-44, -66, 40, -68, 47, -20);
        g.bezierCurveTo(50, 4, 48, 26, 36, 46);
        g.bezierCurveTo(24, 62, -14, 60, -28, 42);
        g.bezierCurveTo(-42, 26, -48, 6, -46, -18);
        g.closePath();
    };
    outline();
    g.fillStyle = SKIN;
    g.fill();
    g.save();
    g.clip();
    shape(g, [[-60, -70], [-30, -70], [-36, 10], [-14, 70], [-60, 70]], SKIN_DARK);
    g.restore();
    outline();
    stroke(g, 5);
    // 耳
    ellipse(g, -36, 4, 9, 13, SKIN, 4);
    polyline(g, [[-38, -1], [-33, 5], [-38, 10]], 3, SKIN_DARK);
    // 寝ぐせ
    shape(g, [[-48, -8], [-54, -34], [-44, -36], [-50, -58], [-30, -54], [-26, -73], [-8, -60], [8, -75], [16, -59],
        [36, -62], [35, -47], [49, -40], [38, -32], [16, -40], [-10, -34], [-26, -36], [-32, -10]], HAIR, 5);

    const eye = (x, y, r) => ellipse(g, x, y, r, r * 1.15, '#fbfaf2', 4);
    if (face === 0) {
        eye(6, -8, 13);
        eye(34, -9, 11);
        ellipse(g, 9, -4, 4, 5, INK);
        ellipse(g, 35, -5, 4, 5, INK);
        polyline(g, [[-8, -24], [12, -31]], 5, HAIR);
        polyline(g, [[28, -31], [43, -25]], 5, HAIR);
        polyline(g, [[4, 38], [14, 33], [24, 37], [33, 33]], 5);
    } else if (face === 1) {
        // 絶叫：左右で大きさの違う見開いた目
        eye(4, -10, 17);
        eye(35, -11, 13);
        ellipse(g, 6, -9, 3, 3, INK);
        ellipse(g, 35, -10, 3, 3, INK);
        polyline(g, [[-12, -31], [8, -37]], 5, HAIR);
        polyline(g, [[28, -36], [44, -30]], 5, HAIR);
        ellipse(g, 16, 38, 17, 15, '#4a0d12', 4);
        ellipse(g, 17, 46, 9, 5, '#b8474a');
        shape(g, [[5, 27], [28, 27], [26, 32], [7, 32]], '#f3efdc');
    } else {
        for (const [x, r] of [[5, 10], [34, 8]]) {
            polyline(g, [[x - r, -8 - r], [x + r, -8 + r]], 5);
            polyline(g, [[x + r, -8 - r], [x - r, -8 + r]], 5);
        }
        g.beginPath();
        g.moveTo(0, 32);
        g.lineTo(32, 32);
        stroke(g, 5);
        ellipse(g, 23, 39, 7, 9, '#b8474a', 4);
    }
    // 大きな鼻
    g.beginPath();
    g.moveTo(20, -4);
    g.quadraticCurveTo(38, 10, 31, 18);
    g.quadraticCurveTo(24, 24, 14, 17);
    g.fillStyle = '#d99a78';
    g.fill();
    stroke(g, 4);
}

// --- ステージ ---------------------------------------------------------------

/** 角錐の金属トゲ。明るい面・暗い面・縁のハイライトと、こすれ傷で立体感を出す */
function drawSpike(g, m) {
    const tip = [64, 5];
    const body = [tip, [115, 108], [13, 108]];
    shape(g, body, m.mid);
    g.save();
    g.clip();
    shape(g, [tip, [13, 112], [44, 112]], m.light);
    shape(g, [tip, [80, 112], [120, 112]], m.dark);
    // 粗い質感：面に沿った傷とさびの点
    const rnd = seeded(77);
    for (let i = 0; i < 26; i++) {
        const y = 30 + rnd() * 74;
        const x = 64 + (rnd() * 2 - 1) * (y - 5) * 0.47;
        const slope = (x - 64) / (y - 5);
        const len = 5 + rnd() * 13;
        g.globalAlpha = 0.25 + rnd() * 0.4;
        polyline(g, [[x, y], [x + slope * len, y + len]], 1 + rnd() * 2, rnd() < 0.35 ? m.shine : m.scratch);
    }
    for (let i = 0; i < 16; i++) {
        g.globalAlpha = 0.35;
        g.fillStyle = m.scratch;
        circle(g, 20 + rnd() * 88, 60 + rnd() * 46, 1 + rnd() * 2.2);
    }
    g.globalAlpha = 1;
    if (m.heat) {
        // 先端だけ赤熱
        const h = g.createLinearGradient(0, 5, 0, 82);
        h.addColorStop(0, 'rgba(255,226,120,1)');
        h.addColorStop(0.35, 'rgba(255,110,30,.9)');
        h.addColorStop(1, 'rgba(200,30,10,0)');
        g.fillStyle = h;
        g.fillRect(0, 0, 128, 90);
    }
    polyline(g, [[60, 24], [38, 96]], 5, m.shine);
    g.restore();
    g.beginPath();
    body.forEach(([x, y]) => g.lineTo(x, y));
    g.closePath();
    stroke(g, 7);
    // 台座とボルト
    shape(g, [[5, 103], [123, 103], [123, 124], [5, 124]], m.dark, 6);
    polyline(g, [[10, 108], [118, 108]], 3, m.light);
    for (const x of [22, 106]) ellipse(g, x, 115, 5, 5, m.light, 3);
}

/** 鉄の塊。上下の縁に警告の縞 */
function drawHammer(g) {
    const box = [[6, 6], [250, 6], [250, 134], [6, 134]];
    shape(g, box, '#7d8286');
    shape(g, [[6, 6], [250, 6], [226, 30], [30, 30]], '#c3c8cb');
    shape(g, [[250, 6], [250, 134], [226, 110], [226, 30]], '#4c5054');
    g.save();
    g.beginPath();
    g.rect(6, 104, 244, 30);
    g.clip();
    g.fillStyle = '#e8b71e';
    g.fillRect(6, 104, 244, 30);
    for (let x = -20; x < 260; x += 40) shape(g, [[x, 134], [x + 20, 134], [x + 44, 104], [x + 24, 104]], INK);
    g.restore();
    polyline(g, [[6, 104], [250, 104]], 5);
    const rnd = seeded(19);
    for (let i = 0; i < 18; i++) {
        const x = 36 + rnd() * 170;
        const y = 38 + rnd() * 56;
        polyline(g, [[x, y], [x + 6 + rnd() * 16, y + rnd() * 8 - 4]], 2, rnd() < 0.5 ? '#5c6165' : '#a4a9ac');
    }
    for (const x of [22, 234]) ellipse(g, x, 56, 7, 7, '#c3c8cb', 4);
    shape(g, box, 'rgba(0,0,0,0)', 8);
}

function drawHammerRod(g) {
    shape(g, [[4, 0], [28, 0], [28, 256], [4, 256]], '#6b7074', 6);
    polyline(g, [[11, 0], [11, 256]], 4, '#b4b9bc');
}

/** 両端に刃が付いた鉄の棒 */
function drawRotor(g) {
    for (const s of [1, -1]) {
        g.save();
        g.translate(160, 32);
        g.scale(s, s);
        for (const x of [62, 96, 130]) shape(g, [[x - 13, -12], [x + 4, -29], [x + 13, -12]], '#c9cdd0', 5);
        shape(g, [[134, -14], [157, 0], [134, 14]], '#c9cdd0', 5);
        g.restore();
    }
    shape(g, [[20, 18], [300, 18], [300, 46], [20, 46]], '#a5281c', 6);
    polyline(g, [[28, 25], [292, 25]], 4, '#e0604a');
    ellipse(g, 160, 32, 25, 25, '#7d8286', 6);
    ellipse(g, 160, 32, 9, 9, '#c9cdd0', 4);
}

function drawBomb(g) {
    polyline(g, [[82, 34], [94, 18], [108, 16]], 11);
    polyline(g, [[82, 34], [94, 18], [108, 16]], 5, '#c7a26a');
    ellipse(g, 110, 15, 8, 8, '#ffb52e', 3);
    ellipse(g, 60, 72, 46, 46, '#2f3136', 7);
    ellipse(g, 43, 53, 13, 9, '#83888e');
    shape(g, [[66, 26], [88, 38], [80, 50], [60, 38]], '#55595e', 5);
    // 目印のドクロの代わりに「!」
    shape(g, [[53, 60], [67, 60], [64, 86], [56, 86]], '#ff4a2e', 3);
    ellipse(g, 60, 97, 5, 5, '#ff4a2e', 3);
}

function drawPlank(g) {
    shape(g, [[4, 4], [252, 4], [252, 28], [4, 28]], '#8a6238', 6);
    polyline(g, [[10, 10], [246, 10]], 3, '#b48a56');
    polyline(g, [[30, 19], [110, 21]], 2, '#5f4022');
    polyline(g, [[140, 20], [226, 18]], 2, '#5f4022');
    for (const x of [16, 240]) ellipse(g, x, 18, 4, 4, '#a9a9a4', 3);
}

function drawBracket(g) {
    shape(g, [[14, 5], [114, 5], [92, 58], [36, 58]], '#35363a', 6);
    shape(g, [[22, 9], [50, 9], [52, 54], [40, 54]], '#46484d');
    for (const [x, y] of [[50, 44], [78, 44]]) ellipse(g, x, y, 5, 5, '#7b7e82', 3);
}

function drawBg(g) {
    // 上はくすんだ灰緑、下ほど暗い赤茶
    const grad = g.createLinearGradient(0, 0, 0, 1024);
    grad.addColorStop(0, '#6d7a74');
    grad.addColorStop(0.35, '#4a5254');
    grad.addColorStop(0.7, '#36302f');
    grad.addColorStop(1, '#2a1414');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 1024);
}

function drawWall(g) {
    // 打ちっぱなしのコンクリート
    g.fillStyle = '#5c5a55';
    g.fillRect(0, 0, 64, 256);
    const rnd = seeded(31);
    for (let i = 0; i < 46; i++) {
        g.fillStyle = rnd() < 0.5 ? '#514f4a' : '#686660';
        g.fillRect(rnd() * 50, rnd() * 246, 2 + rnd() * 8, 2 + rnd() * 5);
    }
    g.fillStyle = '#3a3835';
    g.fillRect(0, 124, 64, 5);
    g.fillRect(0, 252, 64, 4);
    g.fillStyle = '#77746d';
    g.fillRect(47, 0, 8, 256);
    g.fillStyle = INK;
    g.fillRect(55, 0, 9, 256);
}

function drawGoalBack(g) {
    shape(g, [[4, 48], [34, 12], [478, 12], [508, 48], [508, 96], [4, 96]], '#1c0f0c', 7);
    shape(g, [[60, 96], [90, 40], [422, 40], [452, 96]], '#6e4a12');
    shape(g, [[130, 96], [150, 60], [362, 60], [382, 96]], '#c98f24');
}

function drawGoalFront(g) {
    // 板を打ち付けた大きな木箱
    const rnd = seeded(12);
    g.fillStyle = '#8a6238';
    g.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 4; i++) {
        const y = i * 80;
        g.fillStyle = i % 2 ? '#7d5730' : '#926a3e';
        g.fillRect(0, y, 512, 80);
        for (let k = 0; k < 7; k++) {
            const x = rnd() * 440;
            const gy = y + 12 + rnd() * 58;
            polyline(g, [[x, gy], [x + 30 + rnd() * 70, gy + rnd() * 5]], 2, '#5f4022');
        }
        polyline(g, [[0, y + 80], [512, y + 80]], 6);
        for (const x of [22, 490]) ellipse(g, x, y + 40, 5, 5, '#a9a9a4', 3);
    }
    polyline(g, [[0, 4], [512, 4]], 8);
    // 手書き風の看板
    shape(g, [[134, 26], [384, 18], [378, 116], [140, 122]], '#d8c48e', 7);
    g.font = 'bold 72px Bangers, Impact, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#a81414';
    g.save();
    g.translate(258, 96);
    g.rotate(-0.03);
    g.fillText('GOAL', 0, 0);
    g.restore();
}
