import * as THREE from 'three';
import { createRandom } from './random.js';

/** 絵はすべて起動時に canvas へ描く（画像ファイルの読み込みをなくすため） */
function paint(w, h, draw, { repeat = false, color = true } = {}) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    draw(canvas.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(canvas);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
}

/** 端をまたいでも継ぎ目の出ない位置に、同じものを描く */
function wrap(c, w, h, x, y, r, draw) {
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) if (x + dx > -r && x + dx < w + r && y + dy > -r && y + dy < h + r) { c.save(); c.translate(x + dx, y + dy); draw(); c.restore(); }
}

function blotches(c, w, h, r, count, size, colors) {
    for (let i = 0; i < count; i++) {
        const s = r(...size);
        const [x, y, color] = [r(0, w), r(0, h), colors[Math.floor(r(0, colors.length))]];
        wrap(c, w, h, x, y, s, () => {
            const g = c.createRadialGradient(0, 0, 0, 0, 0, s);
            g.addColorStop(0, color);
            g.addColorStop(1, `${color.slice(0, 7)}00`);
            c.fillStyle = g;
            c.fillRect(-s, -s, s * 2, s * 2);
        });
    }
}

function speckle(c, w, h, r, count, size, colors) {
    for (let i = 0; i < count; i++) {
        c.fillStyle = colors[Math.floor(r(0, colors.length))];
        const s = r(...size);
        c.fillRect(r(0, w), r(0, h), s, s * r(0.6, 1.4));
    }
}

function crack(c, r, x, y, length, width, color) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    let a = r(0, 6.28);
    for (let i = 0; i < length; i++) { a += r(-0.7, 0.7); x += Math.cos(a) * 9; y += Math.sin(a) * 9; c.lineTo(x, y); }
    c.stroke();
}

export const asphalt = () => paint(512, 512, (c, w, h) => {
    const r = createRandom(1);
    c.fillStyle = '#7d8190'; c.fillRect(0, 0, w, h);
    blotches(c, w, h, r, 26, [50, 150], ['#6d718255', '#8d91a055', '#75798a55']);
    speckle(c, w, h, r, 5200, [1, 2.4], ['#8f93a2', '#6b6f80', '#9a9eab', '#616577']);
}, { repeat: true });

export const deck = () => paint(1024, 1024, (c, w, h) => {
    const r = createRandom(2);
    c.fillStyle = '#a19b9c'; c.fillRect(0, 0, w, h);
    blotches(c, w, h, r, 40, [60, 230], ['#8d868a66', '#b5aeac66', '#96909866', '#aaa09a55']);
    speckle(c, w, h, r, 22000, [1, 2.6], ['#b9b3b1', '#8a848a', '#c9c3bf', '#7c767e', '#989296']);
    for (let i = 0; i < 6; i++) crack(c, r, r(150, 870), r(150, 870), 13, r(1.2, 2.4), '#6a646ccc');
}, { repeat: true });

export const concrete = () => paint(512, 512, (c, w, h) => {
    const r = createRandom(3);
    c.fillStyle = '#c3c2c6'; c.fillRect(0, 0, w, h);
    blotches(c, w, h, r, 24, [40, 160], ['#adabb566', '#d3d1d266', '#b3b0b655']);
    for (let i = 0; i < 26; i++) { const x = r(0, w); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8f8c9a55'); g.addColorStop(r(0.3, 0.9), '#8f8c9a00'); c.fillStyle = g; c.fillRect(x, 0, r(3, 16), h); }
    speckle(c, w, h, r, 1200, [1, 3], ['#a9a7b0', '#d9d7d8']);
}, { repeat: true });

/** 塗装した鋼材。雨だれと、ところどころの錆 */
export const steel = (base, rust) => paint(512, 512, (c, w, h) => {
    const r = createRandom(rust);
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    blotches(c, w, h, r, 20, [50, 170], ['#ffffff22', '#5a5f7a22', '#46507022']);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(70,76,105,${r(0.04, 0.13)})`; c.fillRect(r(0, w), r(0, h * 0.6), r(2, 9), r(60, 300)); }
    for (let i = 0; i < rust; i++) {
        const [x, y] = [r(0, w), r(0, h)];
        wrap(c, w, h, x, y, 60, () => {
            for (let j = 0; j < 9; j++) { c.fillStyle = ['#9a5a3a', '#7d4630', '#b87650'][j % 3]; c.beginPath(); c.ellipse(Math.sin(j * 9.1 + x) * 9, Math.cos(j * 5.3 + y) * 5, 2 + (j % 4) * 1.6, 1.5 + (j % 3) * 1.4, j, 0, 7); c.fill(); }
            const g = c.createLinearGradient(0, 0, 0, 46); g.addColorStop(0, '#9a5a3a77'); g.addColorStop(1, '#9a5a3a00'); c.fillStyle = g; c.fillRect(-4, 0, 7, 46);
        });
    }
}, { repeat: true });

/** フロントガラスなど。空の映り込みと斜めの光 */
export const glass = () => paint(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5f8fb8'); g.addColorStop(0.45, '#37587c'); g.addColorStop(1, '#1f3350');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#a9d3ee55';
    for (const [x, s] of [[30, 46], [96, 14], [170, 30]]) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + s, h); c.lineTo(x + s + 90, 0); c.lineTo(x + 90, 0); c.fill(); }
}, { repeat: true });

export const plate = () => paint(256, 128, (c) => {
    c.fillStyle = '#f7f7f2'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#1d6b45'; c.textAlign = 'center'; c.font = '700 26px sans-serif'; c.fillText('オリパ 100', 128, 36);
    c.font = '800 62px sans-serif'; c.fillText('77-77', 138, 102);
}, { repeat: true });

export const sign = () => paint(256, 256, (c) => {
    c.fillStyle = '#d2263a'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 100, 0, 7); c.fill();
    c.fillStyle = '#1f3c88'; c.textAlign = 'center'; c.font = '800 74px sans-serif'; c.fillText('4.7m', 128, 154);
    c.beginPath(); c.moveTo(108, 50); c.lineTo(148, 50); c.lineTo(128, 78); c.fill(); c.beginPath(); c.moveTo(108, 206); c.lineTo(148, 206); c.lineTo(128, 178); c.fill();
}, { repeat: true });

/** 段ボールの絵。並びは tools/models/box.js の CELL と同じ */
export const cardboard = (taped) => paint(1536, 1024, (c) => {
    const S = 512;
    const r = createRandom(4);
    const at = (col, row, draw) => { c.save(); c.beginPath(); c.rect(col * S, row * S, S, S); c.clip(); c.translate(col * S, row * S); draw(); c.restore(); };
    const base = (light, dark, line = '#b07a3c') => {
        const g = c.createLinearGradient(0, 0, S * 0.35, S);
        g.addColorStop(0, light); g.addColorStop(1, dark);
        c.fillStyle = g; c.fillRect(0, 0, S, S);
        for (let y = 0; y < S; y += 8) { c.fillStyle = `${line}${y % 16 ? '0c' : '16'}`; c.fillRect(0, y, S, 3); }
        for (let i = 0; i < 260; i++) { c.fillStyle = r() < 0.5 ? '#8a5a2a18' : '#ffe2b01c'; c.fillRect(r(0, S), r(0, S), r(6, 40), r(1, 2)); }
        // 縁の明るい擦れと、内側の影
        c.strokeStyle = '#ffe0a8aa'; c.lineWidth = 7; c.strokeRect(1, 1, S - 2, S - 2);
        c.strokeStyle = '#a56c3033'; c.lineWidth = 9; c.strokeRect(10, 10, S - 20, S - 20);
    };
    const tape = (x, y, w, h) => {
        c.fillStyle = '#b98a5add'; c.fillRect(x, y, w, h);
        c.fillStyle = '#ffffff30'; c.fillRect(x + w * 0.14, y, w * 0.12, h); c.fillRect(x + w * 0.7, y, w * 0.06, h);
        c.fillStyle = '#7d532c88'; c.fillRect(x, y, 2.5, h); c.fillRect(x + w - 2.5, y, 2.5, h);
    };
    const arrows = (x, y, s) => {
        c.strokeStyle = c.fillStyle = '#3b2a1c'; c.lineWidth = s * 0.045; c.strokeRect(x, y, s, s);
        for (const k of [0.3, 0.7]) { c.beginPath(); c.moveTo(x + s * k, y + s * 0.13); c.lineTo(x + s * (k + 0.16), y + s * 0.4); c.lineTo(x + s * (k - 0.16), y + s * 0.4); c.fill(); c.fillRect(x + s * (k - 0.055), y + s * 0.38, s * 0.11, s * 0.34); }
        c.fillRect(x + s * 0.13, y + s * 0.8, s * 0.74, s * 0.07);
    };
    const fragile = (x, y, s) => {
        c.strokeStyle = c.fillStyle = '#3b2a1c'; c.lineWidth = s * 0.045; c.strokeRect(x, y, s, s);
        c.beginPath(); c.moveTo(x + s * 0.28, y + s * 0.14); c.lineTo(x + s * 0.72, y + s * 0.14); c.quadraticCurveTo(x + s * 0.74, y + s * 0.55, x + s * 0.5, y + s * 0.58); c.quadraticCurveTo(x + s * 0.26, y + s * 0.55, x + s * 0.28, y + s * 0.14); c.fill();
        c.fillRect(x + s * 0.47, y + s * 0.55, s * 0.06, s * 0.25); c.fillRect(x + s * 0.32, y + s * 0.8, s * 0.36, s * 0.06);
    };
    const label = (x, y, w, h) => {
        c.fillStyle = '#7d532c44'; c.fillRect(x + 4, y + 5, w, h);
        c.fillStyle = '#fbfaf6'; c.fillRect(x, y, w, h);
        c.fillStyle = '#2c2f3a';
        for (let i = 0, p = x + 10; p < x + w * 0.42; i++) { const b = 1 + ((i * 7) % 4); c.fillRect(p, y + 10, b, h * 0.2); p += b + 1 + ((i * 5) % 3); }
        for (let i = 0, p = x + w * 0.55; p < x + w - 12; i++) { const b = 1.5 + ((i * 3) % 4); c.fillRect(p, y + h * 0.62, b, h * 0.27); p += b + 1.5 + ((i * 7) % 3); }
        c.fillStyle = '#9aa0ad';
        for (let i = 0; i < 4; i++) c.fillRect(x + 10, y + h * (0.42 + i * 0.12), w * (0.4 - (i % 2) * 0.12), 4);
        c.fillRect(x + w * 0.55, y + h * 0.14, w * 0.36, 5); c.fillRect(x + w * 0.55, y + h * 0.25, w * 0.28, 5);
        c.strokeStyle = '#b9bdc7'; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, w - 10, h - 10);
    };
    const T = 78; // テープの幅
    at(0, 0, () => { base('#e8b678', '#dba262'); if (taped) tape((S - T) / 2, 0, T, 150); arrows(364, 330, 108); fragile(46, 330, 108); });
    at(1, 0, () => { base('#e3b072', '#d49b5b'); label(60, 78, 190, 140); arrows(350, 350, 104); });
    at(2, 0, () => { base('#f2c78b', '#e8b574'); c.fillStyle = '#8a5a2a99'; if (taped) tape((S - T) / 2, 0, T, S); label(36, 286, 164, 172); });
    at(0, 1, () => { base('#cf9a5a', '#b98247'); for (let x = 0; x < S; x += 14) { c.fillStyle = '#8a5a2a14'; c.fillRect(x, 0, 6, S); } });
    at(1, 1, () => { base('#c58e4e', '#b57f42'); tape((S - T) / 2, 0, T, S); });
    at(2, 1, () => { c.fillStyle = '#d9a566'; c.fillRect(0, 0, S, S); for (let x = 0; x < S; x += 20) { c.fillStyle = '#9a683477'; c.fillRect(x, 0, 8, S); } });
});

/** ビルの壁。窓の並び */
export const building = () => paint(256, 256, (c) => {
    c.fillStyle = '#e8edf4'; c.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) {
        c.fillStyle = '#cfd8e6'; c.fillRect(0, y * 32, 256, 5);
        for (let x = 0; x < 8; x++) {
            c.fillStyle = (x * 7 + y * 5) % 6 ? '#8fb0d2' : '#b9d6ec'; c.fillRect(x * 32 + 6, y * 32 + 9, 20, 17);
            c.fillStyle = '#ffffff66'; c.fillRect(x * 32 + 6, y * 32 + 9, 20, 4);
        }
    }
}, { repeat: true });

/** 夏のような青空と、下が平らな積雲。横は 360 度、縦は地平線から真上まで */
export const sky = () => paint(4096, 1024, (c, w, h) => {
    const r = createRandom(8);
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, '#d9f0fb'); g.addColorStop(0.1, '#a9dcf8'); g.addColorStop(0.3, '#5cb2ee'); g.addColorStop(0.65, '#2b86dc'); g.addColorStop(1, '#1c68c4');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    const cloud = (x, y, s) => {
        const blobs = Array.from({ length: 70 }, () => { const u = r(-1, 1); const top = (1 - Math.abs(u) ** 1.6) * (0.6 + 0.4 * Math.sin(u * 5 + x)); return [u * s * 1.8, -r(0, 1) * s * top, r(0.08, 0.27) * s * (1.1 - Math.abs(u) * 0.5)]; });
        const layer = Object.assign(document.createElement('canvas'), { width: Math.ceil(s * 5), height: Math.ceil(s * 2.4) });
        const k = layer.getContext('2d');
        k.translate(s * 2.5, s * 1.75);
        const pass = (color, dx, dy, m) => { k.fillStyle = color; for (const b of blobs) { k.beginPath(); k.arc(b[0] + dx * s, b[1] + dy * s, b[2] * m, 0, 7); k.fill(); } };
        pass('#a8cdee', 0, 0.03, 1.04);
        pass('#cfe4f7', -0.015, -0.015, 0.97);
        pass('#eef6fd', -0.03, -0.04, 0.88);
        k.globalCompositeOperation = 'source-atop';
        pass('#ffffff', -0.05, -0.08, 0.7);
        k.globalCompositeOperation = 'source-over';
        // 底をぼかして平らにする
        k.globalCompositeOperation = 'destination-out';
        const f = k.createLinearGradient(0, -s * 0.05, 0, s * 0.3); f.addColorStop(0, '#0000'); f.addColorStop(1, '#000');
        k.fillStyle = f; k.fillRect(-s * 2.5, -s * 0.05, s * 5, s);
        for (const dx of [-w, 0, w]) c.drawImage(layer, x + dx - s * 2.5, y - s * 1.75);
    };
    for (let i = 0; i < 34; i++) cloud(r(0, w), h * r(0.86, 0.96), r(9, 20));
    for (let i = 0; i < 46; i++) cloud(r(0, w), h * r(0.55, 0.88), r(24, 66));
    c.strokeStyle = '#ffffff44'; c.lineCap = 'round';
    for (let i = 0; i < 30; i++) { const [x, y] = [r(0, w), h * r(0.1, 0.6)]; c.lineWidth = r(1, 5); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 70, y - 14, x + r(90, 190), y - r(4, 26)); c.stroke(); }
});

/** 土ぼこり。白で描き、色は使う側でつける */
export const puff = () => paint(256, 256, (c) => {
    const r = createRandom(12);
    const blobs = Array.from({ length: 15 }, () => { const [a, d] = [r(0, 6.28), r(10, 58)]; return [128 + Math.cos(a) * d, 132 + Math.sin(a) * d * 0.85, r(24, 46)]; });
    const pass = (color, dx, dy, m) => blobs.forEach(([x, y, s]) => { const g = c.createRadialGradient(x + dx, y + dy, s * m * 0.72, x + dx, y + dy, s * m); g.addColorStop(0, color); g.addColorStop(1, `${color}00`); c.fillStyle = g; c.beginPath(); c.arc(x + dx, y + dy, s * m, 0, 7); c.fill(); });
    pass('#c4b8ba', 0, 5, 1.08);
    pass('#e6dcd6', -3, -3, 0.95);
    pass('#ffffff', -8, -12, 0.7);
});

export const glow = () => paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, '#ffffffbb'); g.addColorStop(0.5, '#ffffff33'); g.addColorStop(1, '#ffffff00');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
});

/** 十字に光る粒 */
export const star = () => paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 14); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const d = i % 2 ? 4 : 31; c.lineTo(32 + Math.sin(a) * d, 32 - Math.cos(a) * d); }
    c.fill();
});

/** 光の筋。下（箱側）が濃く、上と左右に消える */
export const ray = () => paint(64, 256, (c) => {
    for (let x = 0; x < 64; x++) { const g = c.createLinearGradient(0, 256, 0, 0); const k = Math.sin((x / 63) * Math.PI) ** 2; g.addColorStop(0, `rgba(255,255,255,${0.85 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, 0, 1, 256); }
});

export const ring = () => paint(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 70, 128, 128, 128);
    g.addColorStop(0, '#fff0'); g.addColorStop(0.55, '#ffffff44'); g.addColorStop(0.84, '#ffffff'); g.addColorStop(0.9, '#ffffffcc'); g.addColorStop(1, '#fff0');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
});

export const sheen = () => paint(256, 256, (c) => {
    const g = c.createLinearGradient(0, 0, 256, 256);
    ['#ff7ab800', '#ff7ab8', '#ffe27a', '#7affc0', '#7ac8ff', '#c07aff', '#c07aff00'].forEach((v, i) => g.addColorStop(0.25 + i * 0.08, v));
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
}, { repeat: true });

const CARD = [630, 880];
const path = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

/** カードの表。image があれば枠いっぱいに、なければ仮の絵を描く */
export const cardFront = ({ name, image, rarity, color, accent, rainbow }) => paint(...CARD, (c, w, h) => {
    path(c, 0, 0, w, h, 34); c.clip();
    if (image) {
        const k = Math.max(w / image.width, h / image.height);
        c.drawImage(image, (w - image.width * k) / 2, (h - image.height * k) / 2, image.width * k, image.height * k);
        return;
    }
    const frame = c.createLinearGradient(0, 0, w, h);
    (rainbow ? ['#ff6fae', '#ffd45e', '#74f0b0', '#66bfff', '#b884ff'] : ['#ffffff', color, accent, color, '#ffffff']).forEach((v, i) => frame.addColorStop(i / 4, v));
    c.fillStyle = frame; c.fillRect(0, 0, w, h);
    path(c, 26, 26, w - 52, h - 52, 20); c.save(); c.clip();
    const g = c.createRadialGradient(w / 2, 400, 30, w / 2, 400, 620);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, color); g.addColorStop(0.75, accent); g.addColorStop(1, '#1d1f3a');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff38';
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; c.beginPath(); c.moveTo(w / 2, 410); c.lineTo(w / 2 + Math.cos(a) * 900, 410 + Math.sin(a) * 900); c.lineTo(w / 2 + Math.cos(a + 0.16) * 900, 410 + Math.sin(a + 0.16) * 900); c.fill(); }
    // 光る段ボール箱の紋章
    const quad = (color2, ...p) => { c.fillStyle = color2; c.strokeStyle = '#4a2e18'; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); c.stroke(); };
    quad('#9c662e', [150, 420], [315, 350], [480, 420], [315, 495]);
    c.fillStyle = '#fffbe0'; c.beginPath(); c.moveTo(315, 480); c.lineTo(175, 422); c.lineTo(110, 130); c.lineTo(520, 130); c.lineTo(455, 422); c.globalAlpha = 0.5; c.fill(); c.globalAlpha = 1;
    quad('#e9b06a', [150, 420], [315, 495], [315, 690], [150, 610]);
    quad('#cd8d48', [480, 420], [315, 495], [315, 690], [480, 610]);
    quad('#f3c485', [150, 420], [315, 495], [255, 560], [82, 480]);
    quad('#dba05a', [480, 420], [315, 495], [375, 560], [548, 480]);
    c.fillStyle = '#ffffff'; c.strokeStyle = accent; c.lineWidth = 8;
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; const d = i % 2 ? 40 : 92; c.lineTo(315 + Math.sin(a) * d, 275 - Math.cos(a) * d); } c.closePath(); c.stroke(); c.fill();
    c.restore();
    c.fillStyle = '#1b1d33e6'; path(c, 50, 724, w - 100, 104, 18); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 44px sans-serif'; c.fillText(name, w / 2, 778, w - 140);
    c.font = '900 64px sans-serif'; c.textAlign = 'left'; c.lineWidth = 12; c.strokeStyle = '#1b1d33'; c.lineJoin = 'round'; c.strokeText(rarity, 56, 88); c.fillText(rarity, 56, 88);
});

export const cardBack = () => paint(...CARD, (c, w, h) => {
    path(c, 0, 0, w, h, 34); c.clip();
    c.fillStyle = '#f4ead8'; c.fillRect(0, 0, w, h);
    path(c, 26, 26, w - 52, h - 52, 20); c.clip();
    c.fillStyle = '#24407e'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#4b6cb8'; c.lineWidth = 16;
    for (let i = -h; i < w + h; i += 62) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); }
    c.fillStyle = '#f4ead8'; c.beginPath(); c.arc(w / 2, h / 2, 150, 0, 7); c.fill();
    c.fillStyle = '#d99a52'; c.fillRect(w / 2 - 78, h / 2 - 62, 156, 130); c.fillStyle = '#24407e'; c.fillRect(w / 2 - 14, h / 2 - 62, 28, 130);
});
