/**
 * 仮素材の生成（Canvas 2D）。
 * src/assets/images に同名のファイルが置かれていればそちらが優先され、ここは使われない。
 * すべてオリジナルの図形描画で、既存作品の素材は使っていない。
 */
import { ASSETS, BASE_WIDTH, VIEW, PERSPECTIVE, RENDER_SCALE } from '../config/gameConfig.js';

const R = RENDER_SCALE;

// 再現性のある乱数
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** 単体画像（w,h は論理サイズ。実体は RENDER_SCALE 倍） */
function makeImage(scene, key, w, h, draw) {
    const tex = scene.textures.createCanvas(key, Math.ceil(w * R), Math.ceil(h * R));
    const ctx = tex.getContext();
    ctx.save();
    ctx.scale(R, R);
    draw(ctx, w, h);
    ctx.restore();
    tex.refresh();
    return tex;
}

/** 横一列のスプライトシート。design は描画関数の座標系（例 48×64） */
function makeSheet(scene, key, def, design, draw) {
    const { frameWidth: fw, frameHeight: fh, frames } = def;
    const tex = scene.textures.createCanvas(key, fw * frames, fh);
    const ctx = tex.getContext();
    for (let i = 0; i < frames; i++) {
        ctx.save();
        ctx.translate(i * fw, 0);
        ctx.beginPath();
        ctx.rect(0, 0, fw, fh);
        ctx.clip();
        ctx.scale(fw / design.w, fh / design.h);
        draw(ctx, i);
        ctx.restore();
        tex.add(i, 0, i * fw, 0, fw, fh);
    }
    tex.refresh();
    return tex;
}

function radial(ctx, x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
}

function linear(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    return g;
}

function ellipse(ctx, x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
}

function rrect(ctx, x, y, w, h, r, fill) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
}

function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
}

function limb(ctx, x0, y0, x1, y1, w, color) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineCap = 'round';
    ctx.lineWidth = w;
    ctx.strokeStyle = color;
    ctx.stroke();
}

// ---------------------------------------------------------------------------
// キャラクター
// ---------------------------------------------------------------------------

/** 兵士（背面・やや見下ろし）48×64 */
function drawSoldier(ctx, i) {
    const phase = [0, 1, 0, -1][i];
    const bob = [0, -1, 0, -1][i];
    const cx = 24;

    ellipse(ctx, cx, 61, 14, 3.6, 'rgba(0,0,0,0.38)');

    // 脚
    const legL = Math.max(0, phase) * 3;
    const legR = Math.max(0, -phase) * 3;
    rrect(ctx, 16.5, 43 + bob, 6, 17 - legL, 2, '#353f22');
    rrect(ctx, 25.5, 43 + bob, 6, 17 - legR, 2, '#353f22');
    rrect(ctx, 16, 56 - legL + bob * 0, 7, 4.5, 1.5, '#17180f');
    rrect(ctx, 25, 56 - legR, 7, 4.5, 1.5, '#17180f');

    // 胴体
    ctx.save();
    ctx.translate(0, bob);
    rrect(ctx, 11.5, 23, 25, 24, 6, linear(ctx, 11, 0, 37, 0, [[0, '#3f4a28'], [0.35, '#5d6c3c'], [1, '#343e20']]));
    rrect(ctx, 12, 42, 24, 3.5, 1, '#2a2618');

    // 左腕
    limb(ctx, 13, 27, 9.5, 40, 5.5, '#4a5630');
    ellipse(ctx, 9.5, 41, 2.6, 2.4, '#b98b62');

    // バックパック
    rrect(ctx, 14.5, 25, 19, 17, 4, linear(ctx, 0, 25, 0, 42, [[0, '#5b6538'], [1, '#3a4224']]));
    rrect(ctx, 16.5, 31, 15, 1.6, 0.8, 'rgba(0,0,0,0.25)');
    rrect(ctx, 17, 35, 6, 5, 1.5, '#47512b');
    rrect(ctx, 25, 35, 6, 5, 1.5, '#47512b');
    // 寝袋ロール
    rrect(ctx, 14, 21.5, 20, 5.5, 2.75, linear(ctx, 0, 21, 0, 27, [[0, '#8a7a52'], [1, '#5c5034']]));

    // ライフル（前方＝画面上方向へ構える）
    ctx.save();
    ctx.translate(31.5, 31);
    ctx.rotate(0.13);
    rrect(ctx, -1.8, -24, 3.6, 26, 1.2, '#1b1c1e');
    rrect(ctx, -2.4, -8, 4.8, 8, 1.2, '#2a2b2e');
    rrect(ctx, -0.8, -24, 1, 18, 0.5, 'rgba(255,255,255,0.18)');
    ctx.restore();
    // 右腕
    limb(ctx, 35, 27, 34, 34, 5.5, '#4a5630');
    ellipse(ctx, 33.5, 33.5, 2.6, 2.4, '#b98b62');

    // 首とヘルメット
    rrect(ctx, 21, 17, 6, 6, 2, '#a8784f');
    ellipse(ctx, cx, 16, 9.5, 8.5, linear(ctx, 15, 8, 33, 24, [[0, '#7d8f50'], [0.45, '#55653a'], [1, '#323d20']]));
    ellipse(ctx, cx, 19.5, 10, 3.2, '#3c4727');
    ctx.beginPath();
    ctx.ellipse(cx - 2.5, 12.5, 4.5, 2.6, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    // ヘルメットネット
    ctx.strokeStyle = 'rgba(30,36,18,0.5)';
    ctx.lineWidth = 0.6;
    for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(cx + k * 3.5 - 3, 9);
        ctx.lineTo(cx + k * 3.5 + 3, 19);
        ctx.stroke();
    }

    // 夕日側のリムライト
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = linear(ctx, 0, 0, 48, 0, [[0, 'rgba(255,140,70,0.32)'], [0.3, 'rgba(255,140,70,0)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fillRect(0, 0, 48, 64);
    ctx.restore();
}

/** ゾンビ（正面）48×64 */
function makeZombieDrawer(variant) {
    const pal = variant === 0
        ? { skin: '#86a170', skinD: '#5d7a4e', shirt: '#6e4b3a', shirtD: '#4c3125', pants: '#39405a', hair: '#26271d' }
        : { skin: '#9aa58a', skinD: '#6c7760', shirt: '#4c5d6e', shirtD: '#33404d', pants: '#4b3b2e', hair: '#3a2a1f' };
    return (ctx, i) => {
        const sway = [-1, 0, 1, 0][i];
        const step = [1, 0, -1, 0][i];
        const cx = 24;

        ellipse(ctx, cx, 61, 13, 3.5, 'rgba(0,0,0,0.38)');

        // 脚
        rrect(ctx, 16.5, 42 + Math.max(0, step), 6.2, 17 - Math.max(0, step) * 2, 2, pal.pants);
        rrect(ctx, 25.3, 42 + Math.max(0, -step), 6.2, 17 - Math.max(0, -step) * 2, 2, pal.pants);
        rrect(ctx, 18, 51, 3.5, 4, 1, pal.skinD); // 破れた裾から見える脚
        rrect(ctx, 15.5, 57 - Math.max(0, step) * 2, 7.5, 3.6, 1.5, '#222019');
        rrect(ctx, 25, 57 - Math.max(0, -step) * 2, 7.5, 3.6, 1.5, '#222019');

        ctx.save();
        ctx.translate(cx, 44);
        ctx.rotate(sway * 0.06);
        ctx.translate(-cx, -44);

        // 胴体（破れたシャツ）
        poly(ctx, [[13, 25], [35, 25], [36, 41], [33, 46], [30, 42], [27, 47], [23, 42], [19, 47], [16, 42], [12, 45]], pal.shirt);
        poly(ctx, [[13, 25], [18, 25], [16, 44], [12, 45]], pal.shirtD);
        ellipse(ctx, 29, 33, 4, 3, 'rgba(90,10,14,0.75)');
        ellipse(ctx, 18, 39, 2.5, 2, 'rgba(90,10,14,0.6)');
        poly(ctx, [[22, 26], [26, 26], [24, 33]], pal.skinD); // 襟元

        // 腕（前へ突き出す）
        const a = sway * 1.5;
        limb(ctx, 14, 28, 7, 33 + a, 5.5, pal.shirtD);
        limb(ctx, 7, 33 + a, 5.5, 30 + a, 4.6, pal.skin);
        limb(ctx, 34, 28, 41, 32 - a, 5.5, pal.shirtD);
        limb(ctx, 41, 32 - a, 43, 29 - a, 4.6, pal.skin);
        // 爪
        ctx.strokeStyle = '#d8d2b0';
        ctx.lineWidth = 0.7;
        [[4.2, 28 + a], [5.6, 27.5 + a], [42, 27 - a], [43.6, 27.4 - a]].forEach(([x, y]) => {
            ctx.beginPath();
            ctx.moveTo(x, y + 1);
            ctx.lineTo(x - 0.4, y - 1);
            ctx.stroke();
        });

        // 首・頭
        rrect(ctx, 21, 19, 6, 7, 2, pal.skinD);
        ctx.save();
        ctx.translate(cx, 15);
        ctx.rotate(sway * 0.12 + 0.08);
        ellipse(ctx, 0, 0, 8.2, 9, linear(ctx, -8, -8, 8, 8, [[0, pal.skin], [1, pal.skinD]]));
        // 髪
        poly(ctx, [[-8, -3], [-6, -8], [-1, -9.5], [4, -9], [8, -4], [5, -6], [2, -5], [-2, -7], [-5, -4]], pal.hair);
        // 目
        ellipse(ctx, -3.3, -0.5, 2.6, 2.2, '#1a1410');
        ellipse(ctx, 3.3, -0.5, 2.6, 2.2, '#1a1410');
        ctx.shadowColor = '#ff2a1a';
        ctx.shadowBlur = 4;
        ellipse(ctx, -3.1, -0.4, 1.2, 1.1, '#ff4a2a');
        ellipse(ctx, 3.1, -0.4, 1.2, 1.1, '#ff4a2a');
        ctx.shadowBlur = 0;
        // 口
        poly(ctx, [[-3.5, 4], [3.5, 3.6], [2.5, 7.2], [-2.6, 7.4]], '#2a0a0a');
        ctx.fillStyle = '#e2dcc0';
        for (let k = -2; k <= 2; k++) ctx.fillRect(k * 1.3 - 0.4, 4, 0.8, 1.1);
        // 傷
        ctx.strokeStyle = 'rgba(80,10,10,0.7)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(4, -6);
        ctx.lineTo(6.5, -2);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
    };
}

/** ボスゾンビ（正面・巨体）128×150 */
function drawBoss(ctx, i) {
    const breath = i === 0 ? 0 : 2;
    const cx = 64;
    const skin = '#7d6a8e';
    const skinD = '#4f405e';
    const skinL = '#a592b5';

    ellipse(ctx, cx, 145, 52, 6, 'rgba(0,0,0,0.45)');

    // 脚
    poly(ctx, [[38, 106], [58, 106], [56, 143], [34, 143]], '#3b2f45');
    poly(ctx, [[70, 106], [90, 106], [94, 143], [72, 143]], '#3b2f45');
    rrect(ctx, 30, 136, 28, 9, 3, '#1f1922');
    rrect(ctx, 70, 136, 28, 9, 3, '#1f1922');
    // 鎖の足枷
    ctx.strokeStyle = '#8b8a86';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 126, 20, 5);
    ctx.strokeRect(72, 126, 20, 5);

    ctx.save();
    ctx.translate(0, -breath);

    // 背中の骨トゲ
    const spike = (x, y, dx, dy) => poly(ctx, [[x - 4, y], [x + 4, y], [x + dx, y + dy]], '#e6dcc0');
    spike(30, 40, -10, -24);
    spike(40, 32, -4, -28);
    spike(98, 40, 10, -24);
    spike(88, 32, 4, -28);
    spike(64, 28, 0, -22);

    // 胴体
    ctx.beginPath();
    ctx.moveTo(26, 46);
    ctx.bezierCurveTo(30, 26, 98, 26, 102, 46);
    ctx.bezierCurveTo(108, 70, 96, 98, 92, 110);
    ctx.lineTo(36, 110);
    ctx.bezierCurveTo(30, 96, 20, 70, 26, 46);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 20, 30, 108, 110, [[0, skinL], [0.4, skin], [1, skinD]]);
    ctx.fill();
    // 胸筋・腹
    ctx.strokeStyle = 'rgba(40,25,50,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(64, 46);
    ctx.lineTo(64, 104);
    ctx.moveTo(42, 60);
    ctx.quadraticCurveTo(54, 66, 64, 60);
    ctx.quadraticCurveTo(74, 66, 86, 60);
    ctx.moveTo(50, 78);
    ctx.lineTo(78, 78);
    ctx.moveTo(52, 92);
    ctx.lineTo(76, 92);
    ctx.stroke();
    // 腰布
    poly(ctx, [[34, 102], [94, 102], [96, 116], [84, 112], [76, 120], [64, 112], [52, 121], [44, 112], [32, 117]], '#3a2c22');
    // 鎖
    ctx.strokeStyle = '#9a9890';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 9; k++) {
        ctx.beginPath();
        ctx.ellipse(34 + k * 7, 50 + k * 5.5, 3, 1.8, 0.6, 0, Math.PI * 2);
        ctx.stroke();
    }
    // 光る腫瘍
    const pustule = (x, y, r) => {
        ctx.fillStyle = radial(ctx, x, y, r * 2.2, [[0, 'rgba(255,240,150,1)'], [0.35, 'rgba(255,150,40,0.95)'], [1, 'rgba(255,80,0,0)']]);
        ctx.beginPath();
        ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ellipse(ctx, x, y, r, r, '#ffcf5a');
    };
    pustule(80, 70, 3.2 + breath * 0.3);
    pustule(46, 84, 2.4);
    pustule(86, 92, 2);
    pustule(40, 52, 1.8);

    // 左腕（垂れ下がる）
    limb(ctx, 30, 48, 18, 82, 15, skin);
    limb(ctx, 18, 82, 20, 112, 12, skinD);
    ellipse(ctx, 21, 117, 9, 8, skinD);
    // 右腕（肥大化）
    limb(ctx, 98, 48, 112, 84, 20, skin);
    limb(ctx, 112, 84, 110, 116, 17, skinD);
    ellipse(ctx, 110, 124, 14, 12, linear(ctx, 96, 112, 124, 136, [[0, skin], [1, skinD]]));
    ctx.strokeStyle = '#efe6cc';
    ctx.lineWidth = 2;
    [[100, 132], [106, 135], [113, 135], [119, 132]].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (x - 110) * 0.15, y + 6);
        ctx.stroke();
    });
    pustule(114, 98, 2.6);

    // 肩甲
    ellipse(ctx, 30, 46, 13, 9, '#55505a');
    ellipse(ctx, 98, 46, 13, 9, '#55505a');
    ellipse(ctx, 27, 43, 6, 3, 'rgba(255,255,255,0.18)');

    // 頭（肩にめり込む）
    ctx.save();
    ctx.translate(cx, 34);
    ellipse(ctx, 0, 0, 16, 14, linear(ctx, -16, -14, 16, 14, [[0, skinL], [1, skinD]]));
    // 眉
    poly(ctx, [[-13, -4], [-2, -1], [-2, 2], [-13, -1]], skinD);
    poly(ctx, [[13, -4], [2, -1], [2, 2], [13, -1]], skinD);
    ctx.shadowColor = '#ffdd33';
    ctx.shadowBlur = 8;
    ellipse(ctx, -6.5, 1.5, 3.2, 2.2, '#fff27a');
    ellipse(ctx, 6.5, 1.5, 3.2, 2.2, '#fff27a');
    ctx.shadowBlur = 0;
    // 口
    poly(ctx, [[-10, 6], [10, 6], [7, 14 + breath], [-7, 14 + breath]], '#24070c');
    ctx.fillStyle = '#efe7cf';
    for (let k = -4; k <= 4; k++) {
        poly(ctx, [[k * 2.2 - 1, 6], [k * 2.2 + 1, 6], [k * 2.2, 9]], '#efe7cf');
    }
    ctx.restore();

    // 縁のリムライト
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = linear(ctx, 0, 0, 128, 0, [[0, 'rgba(255,120,60,0.28)'], [0.25, 'rgba(255,120,60,0)'], [0.85, 'rgba(120,80,255,0)'], [1, 'rgba(120,80,255,0.25)']]);
    ctx.fillRect(0, 0, 128, 150);
    ctx.restore();
}

// ---------------------------------------------------------------------------
// 背景
// ---------------------------------------------------------------------------

function drawSky(ctx, w, h) {
    const r = rng(7);
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [
        [0, '#120c1c'], [0.35, '#2c1426'], [0.7, '#7a2a2a'], [0.9, '#d0602e'], [1, '#f0a050'],
    ]);
    ctx.fillRect(0, 0, w, h);

    // 太陽のにじみ
    ctx.fillStyle = radial(ctx, w * 0.62, h * 0.92, 170, [[0, 'rgba(255,220,140,0.9)'], [0.2, 'rgba(255,150,70,0.5)'], [1, 'rgba(255,90,40,0)']]);
    ctx.fillRect(0, 0, w, h);

    // 星
    for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(255,240,220,${0.15 + r() * 0.35})`;
        ctx.fillRect(r() * w, r() * h * 0.35, 1, 1);
    }

    // 黒煙の柱
    const plume = (x, top, width) => {
        for (let i = 0; i < 26; i++) {
            const t = i / 25;
            const y = h - 20 - t * (h - 20 - top);
            const px = x + Math.sin(t * 3 + x) * 14 + t * 40;
            const rr = width * (0.4 + t * 1.2);
            ctx.fillStyle = radial(ctx, px, y, rr, [[0, `rgba(20,12,18,${0.5 - t * 0.3})`], [1, 'rgba(20,12,18,0)']]);
            ctx.beginPath();
            ctx.arc(px, y, rr, 0, Math.PI * 2);
            ctx.fill();
        }
    };
    plume(70, 40, 18);
    plume(300, 70, 14);

    // 山並み
    const ridge = (base, amp, color, seed) => {
        const rr = rng(seed);
        ctx.beginPath();
        ctx.moveTo(0, h);
        let y = base;
        for (let x = 0; x <= w; x += 10) {
            y += (rr() - 0.5) * amp;
            y = Math.max(base - amp * 2, Math.min(base + amp, y));
            ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    };
    ridge(h - 70, 14, '#3a1c2c', 3);
    ridge(h - 48, 10, '#2a1520', 11);

    // 遠景の廃墟シルエット
    let x = -10;
    while (x < w + 10) {
        const bw = 10 + r() * 22;
        const bh = 14 + r() * 46;
        const top = h - 18 - bh;
        ctx.fillStyle = '#1c0f17';
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x, top + r() * 6);
        ctx.lineTo(x + bw * 0.4, top);
        ctx.lineTo(x + bw * 0.6, top + 4 + r() * 8);
        ctx.lineTo(x + bw, top + r() * 10);
        ctx.lineTo(x + bw, h);
        ctx.fill();
        // 窓明かり（炎上）
        for (let k = 0; k < 3; k++) {
            if (r() < 0.45) {
                ctx.fillStyle = `rgba(255,${120 + r() * 80},60,${0.5 + r() * 0.4})`;
                ctx.fillRect(x + 2 + r() * (bw - 4), top + 6 + r() * (bh - 10), 1.5, 1.5);
            }
        }
        x += bw + r() * 4;
    }

    // 地平線のもや
    ctx.fillStyle = linear(ctx, 0, h - 40, 0, h, [[0, 'rgba(230,120,60,0)'], [1, 'rgba(230,120,60,0.75)']]);
    ctx.fillRect(0, h - 40, w, 40);
}

function drawGround(ctx, w, h) {
    const { roadHalf, lateral, depthK, centerX } = PERSPECTIVE;
    const r = rng(21);
    const half = (y) => roadHalf * lateral * (y / depthK);

    // 草地
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, '#5a3d2c'], [0.08, '#3d3a24'], [0.4, '#36401f'], [1, '#2c3618']]);
    ctx.fillRect(0, 0, w, h);

    // 土・焦げ跡
    for (let i = 0; i < 70; i++) {
        const y = Math.pow(r(), 1.6) * h;
        const s = 0.2 + (y / h) * 1.6;
        const side = r() < 0.5 ? -1 : 1;
        const x = centerX + side * (half(y) + 10 + r() * 160 * s);
        ctx.fillStyle = r() < 0.5 ? 'rgba(70,52,34,0.55)' : 'rgba(22,24,12,0.45)';
        ellipse(ctx, x, y, (8 + r() * 26) * s, (2 + r() * 6) * s, ctx.fillStyle);
    }
    // 草むら
    for (let i = 0; i < 160; i++) {
        const y = 4 + Math.pow(r(), 1.3) * h;
        const s = 0.15 + (y / h) * 1.2;
        const side = r() < 0.5 ? -1 : 1;
        const x = centerX + side * (half(y) + 6 + r() * 200 * s);
        ctx.strokeStyle = r() < 0.5 ? 'rgba(110,120,60,0.55)' : 'rgba(60,72,30,0.6)';
        ctx.lineWidth = Math.max(0.4, s);
        for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.moveTo(x + k * 2 * s, y);
            ctx.lineTo(x + (k * 2 + (r() - 0.5) * 4) * s, y - (4 + r() * 6) * s);
            ctx.stroke();
        }
    }

    // 路肩
    const shoulder = 1.12;
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX + half(h) * shoulder, h);
    ctx.lineTo(centerX - half(h) * shoulder, h);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, '#6a4a3a'], [0.2, '#55463a'], [1, '#4a4136']]);
    ctx.fill();

    // 道路
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX + half(h), h);
    ctx.lineTo(centerX - half(h), h);
    ctx.closePath();
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, '#7a5248'], [0.1, '#4c3d3c'], [0.45, '#343131'], [1, '#262526']]);
    ctx.fill();

    // ひび・パッチ
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 40; i++) {
        const y = 10 + Math.pow(r(), 1.2) * h;
        const s = (y / h) * 1.4;
        const x = centerX + (r() - 0.5) * 2 * half(y);
        ctx.strokeStyle = 'rgba(10,10,12,0.5)';
        ctx.lineWidth = Math.max(0.4, s * 0.9);
        ctx.beginPath();
        ctx.moveTo(x, y);
        let px = x, py = y;
        for (let k = 0; k < 4; k++) {
            px += (r() - 0.5) * 30 * s;
            py += (r() - 0.3) * 8 * s;
            ctx.lineTo(px, py);
        }
        ctx.stroke();
        if (r() < 0.3) ellipse(ctx, x, y, 14 * s, 4 * s, 'rgba(60,50,45,0.5)');
    }
    // 左右の白線
    ctx.restore();
    ctx.strokeStyle = 'rgba(220,210,180,0.55)';
    ctx.lineWidth = 2;
    [-0.92, 0.92].forEach((k) => {
        ctx.beginPath();
        ctx.moveTo(centerX, 0);
        ctx.lineTo(centerX + half(h) * k, h);
        ctx.stroke();
    });

    // 奥のもや
    ctx.fillStyle = linear(ctx, 0, 0, 0, 90, [[0, 'rgba(230,120,60,0.85)'], [1, 'rgba(230,120,60,0)']]);
    ctx.fillRect(0, 0, w, 90);
    // 手前の暗がり
    ctx.fillStyle = linear(ctx, 0, h - 160, 0, h, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.45)']]);
    ctx.fillRect(0, h - 160, w, 160);
}

function makeRuin(seed, w, h) {
    return (ctx) => {
        const r = rng(seed);
        const top = 10 + r() * 20;
        const base = r() < 0.5 ? '#4a3a38' : '#3c3a40';
        // 崩れた輪郭
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, top + 20);
        const steps = 8;
        for (let i = 0; i <= steps; i++) {
            const x = (i / steps) * w;
            ctx.lineTo(x, top + r() * 40 * (i % 2 ? 1 : 0.4));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = linear(ctx, 0, 0, w, 0, [[0, '#2a2026'], [0.3, base], [1, '#221a20']]);
        ctx.fill();
        ctx.save();
        ctx.clip();
        // 窓
        const cols = 3 + Math.floor(r() * 2);
        const rows = 7;
        const ww = (w - 20) / cols;
        const wh = (h - 40) / rows;
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const px = 10 + x * ww + ww * 0.2;
                const py = 30 + y * wh + wh * 0.2;
                const lit = r();
                ctx.fillStyle = lit < 0.12 ? `rgba(255,${130 + r() * 60},50,0.95)` : 'rgba(10,8,12,0.85)';
                ctx.fillRect(px, py, ww * 0.6, wh * 0.55);
                if (lit < 0.12) {
                    ctx.fillStyle = radial(ctx, px + ww * 0.3, py + wh * 0.3, ww, [[0, 'rgba(255,120,40,0.35)'], [1, 'rgba(255,120,40,0)']]);
                    ctx.fillRect(px - ww, py - wh, ww * 3, wh * 3);
                }
            }
        }
        // ひび
        ctx.strokeStyle = 'rgba(0,0,0,0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            let x = r() * w, y = r() * h * 0.6;
            ctx.moveTo(x, y);
            for (let k = 0; k < 5; k++) {
                x += (r() - 0.5) * 30;
                y += r() * 30;
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        // 道路側の夕日の照り返し
        ctx.fillStyle = linear(ctx, 0, 0, w, 0, [[0, 'rgba(255,130,60,0)'], [0.8, 'rgba(255,130,60,0)'], [1, 'rgba(255,130,60,0.3)']]);
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        // がれき
        for (let i = 0; i < 6; i++) {
            ellipse(ctx, r() * w, h - 2, 6 + r() * 12, 3 + r() * 3, '#2b2326');
        }
    };
}

function drawLamp(ctx, w, h) {
    rrect(ctx, w / 2 - 2, 10, 4, h - 10, 1.5, '#262427');
    rrect(ctx, w / 2 - 2, 8, 14, 3, 1.5, '#262427');
    ctx.fillStyle = radial(ctx, w / 2 + 10, 14, 10, [[0, 'rgba(255,200,120,0.9)'], [1, 'rgba(255,160,80,0)']]);
    ctx.fillRect(0, 0, w, 30);
}

function drawBarrier(ctx, w, h) {
    poly(ctx, [[2, h], [8, 4], [w - 8, 4], [w - 2, h]], '#8c857a');
    poly(ctx, [[2, h], [8, 4], [14, 4], [10, h]], '#6a645c');
    ctx.fillStyle = '#c03a2a';
    for (let x = 12; x < w - 10; x += 14) {
        poly(ctx, [[x, 8], [x + 6, 8], [x + 2, h - 6], [x - 4, h - 6]], '#b8402e');
    }
}

function drawWreck(ctx, w, h) {
    ellipse(ctx, w / 2, h - 3, w / 2, 5, 'rgba(0,0,0,0.4)');
    rrect(ctx, 4, h * 0.45, w - 8, h * 0.4, 6, '#3d2a24');
    poly(ctx, [[18, h * 0.47], [30, 6], [w - 30, 8], [w - 16, h * 0.47]], '#2e211d');
    poly(ctx, [[34, h * 0.42], [38, 12], [w - 36, 13], [w - 32, h * 0.42]], '#140e10');
    ellipse(ctx, 20, h - 6, 8, 8, '#101010');
    ellipse(ctx, w - 20, h - 6, 8, 8, '#101010');
    ctx.fillStyle = 'rgba(120,60,30,0.6)';
    ctx.fillRect(10, h * 0.55, w - 20, 3);
}

function drawTree(ctx, w, h) {
    ctx.strokeStyle = '#1d1716';
    ctx.lineCap = 'round';
    const branch = (x, y, ang, len, width, depth) => {
        const x2 = x + Math.cos(ang) * len;
        const y2 = y + Math.sin(ang) * len;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        if (depth > 0) {
            branch(x2, y2, ang - 0.5, len * 0.68, width * 0.65, depth - 1);
            branch(x2, y2, ang + 0.45, len * 0.62, width * 0.65, depth - 1);
        }
    };
    branch(w / 2, h, -Math.PI / 2, h * 0.38, 6, 4);
}

// ---------------------------------------------------------------------------
// エフェクト
// ---------------------------------------------------------------------------

function drawBullet(ctx, w, h) {
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,240,170,1)'], [0.55, 'rgba(255,170,60,0.7)'], [1, 'rgba(255,100,20,0)']]);
    ctx.beginPath();
    ctx.roundRect(w / 2 - 1.6, 0, 3.2, h, 1.6);
    ctx.fill();
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, 'rgba(255,200,100,0.5)'], [1, 'rgba(255,120,40,0)']]);
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h * 0.7, w / 2);
    ctx.fill();
}

/** ミサイル（先端が上）10×32 */
function drawMissile(ctx, w, h) {
    const c = w / 2;
    poly(ctx, [[c - 2.6, 9], [c + 2.6, 9], [c + 2.6, 25], [c - 2.6, 25]], linear(ctx, c - 3, 0, c + 3, 0, [[0, '#9aa0a8'], [0.45, '#f2f4f6'], [1, '#6a7078']]));
    poly(ctx, [[c - 2.6, 9], [c, 1], [c + 2.6, 9]], '#d8402a');
    rrect(ctx, c - 2.6, 14, 5.2, 1.6, 0.4, '#d8402a');
    poly(ctx, [[c - 2.6, 20], [0.5, 27], [c - 2.6, 25]], '#5a6068');
    poly(ctx, [[c + 2.6, 20], [w - 0.5, 27], [c + 2.6, 25]], '#5a6068');
    ctx.fillStyle = radial(ctx, c, 28, 5, [[0, 'rgba(255,255,220,1)'], [0.5, 'rgba(255,170,60,0.9)'], [1, 'rgba(255,80,0,0)']]);
    ctx.fillRect(0, 23, w, 9);
}

/** グレネード 12×14 */
function drawGrenade(ctx, w, h) {
    ellipse(ctx, w / 2, h / 2 + 1.5, 5, 5.6, linear(ctx, 0, 0, w, h, [[0, '#6f7d48'], [1, '#2e361c']]));
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 0.6;
    for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 - 5, h / 2 + 1.5 + k * 2.2);
        ctx.lineTo(w / 2 + 5, h / 2 + 1.5 + k * 2.2);
        ctx.stroke();
    }
    rrect(ctx, w / 2 - 2, 0.5, 4, 3, 0.8, '#8a8f96');
    ellipse(ctx, w / 2 - 1.6, h / 2 - 0.5, 1.3, 1.8, 'rgba(255,255,255,0.3)');
}

function drawMuzzle(ctx, w, h) {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,240,150,0.95)'], [0.6, 'rgba(255,150,40,0.5)'], [1, 'rgba(255,90,0,0)']]);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,250,210,0.95)';
    for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(c, c);
        ctx.rotate((i * Math.PI) / 2 + Math.PI / 4 * (i % 2 ? 0.2 : 0));
        poly(ctx, [[-1.6, 0], [1.6, 0], [0, -c * (i === 0 ? 1 : 0.62)]], 'rgba(255,250,210,0.95)');
        ctx.restore();
    }
}

function drawSoft(ctx, w, h, stops) {
    ctx.fillStyle = radial(ctx, w / 2, h / 2, w / 2, stops);
    ctx.fillRect(0, 0, w, h);
}

function drawSmoke(ctx, w, h) {
    const r = rng(5);
    for (let i = 0; i < 9; i++) {
        const x = w / 2 + (r() - 0.5) * w * 0.4;
        const y = h / 2 + (r() - 0.5) * h * 0.4;
        const rr = w * (0.18 + r() * 0.16);
        ctx.fillStyle = radial(ctx, x, y, rr, [[0, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]);
        ctx.beginPath();
        ctx.arc(x, y, rr, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawRing(ctx, w) {
    const c = w / 2;
    ctx.fillStyle = radial(ctx, c, c, c, [[0, 'rgba(255,255,255,0)'], [0.7, 'rgba(255,255,255,0)'], [0.86, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(0, 0, w, w);
}

function drawDebris(ctx, w, h) {
    poly(ctx, [[1, 2], [w - 1, 0], [w, h - 2], [2, h]], '#ffffff');
}

// ---------------------------------------------------------------------------

const BUILDERS = {
    soldier: (s) => makeSheet(s, 'soldier', ASSETS.soldier, { w: 48, h: 64 }, drawSoldier),
    zombie: (s) => makeSheet(s, 'zombie', ASSETS.zombie, { w: 48, h: 64 }, makeZombieDrawer(0)),
    zombieB: (s) => makeSheet(s, 'zombieB', ASSETS.zombieB, { w: 48, h: 64 }, makeZombieDrawer(1)),
    boss: (s) => makeSheet(s, 'boss', ASSETS.boss, { w: 128, h: 150 }, drawBoss),
    sky: (s) => makeImage(s, 'sky', BASE_WIDTH, PERSPECTIVE.horizonY + 4, drawSky),
    ground: (s) => makeImage(s, 'ground', BASE_WIDTH, VIEW.height - PERSPECTIVE.horizonY, drawGround),
    ruinA: (s) => makeImage(s, 'ruinA', 110, 220, makeRuin(101, 110, 220)),
    ruinB: (s) => makeImage(s, 'ruinB', 90, 160, makeRuin(202, 90, 160)),
    ruinC: (s) => makeImage(s, 'ruinC', 130, 260, makeRuin(303, 130, 260)),
    lamp: (s) => makeImage(s, 'lamp', 20, 120, drawLamp),
    barrier: (s) => makeImage(s, 'barrier', 70, 26, drawBarrier),
    wreck: (s) => makeImage(s, 'wreck', 100, 46, drawWreck),
    tree: (s) => makeImage(s, 'tree', 70, 110, drawTree),
    bullet: (s) => makeImage(s, 'bullet', 6, 30, drawBullet),
    muzzle: (s) => makeImage(s, 'muzzle', 32, 32, drawMuzzle),
    missile: (s) => makeImage(s, 'missile', 10, 32, drawMissile),
    grenade: (s) => makeImage(s, 'grenade', 12, 14, drawGrenade),
    spark: (s) => makeImage(s, 'spark', 16, 16, (c, w, h) => drawSoft(c, w, h, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']])),
    glow: (s) => makeImage(s, 'glow', 64, 64, (c, w, h) => drawSoft(c, w, h, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']])),
    fire: (s) => makeImage(s, 'fire', 48, 48, (c, w, h) => drawSoft(c, w, h, [[0, 'rgba(255,255,255,1)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']])),
    smoke: (s) => makeImage(s, 'smoke', 64, 64, drawSmoke),
    ring: (s) => makeImage(s, 'ring', 128, 128, (c, w) => drawRing(c, w)),
    debris: (s) => makeImage(s, 'debris', 6, 6, drawDebris),
};

/** 仮素材として生成したキー（画面サイズ変更時の作り直しに使う） */
const generated = new Set();

/** まだ読み込まれていないテクスチャを生成する */
export function generateMissingTextures(scene) {
    Object.keys(ASSETS).forEach((key) => {
        if (!scene.textures.exists(key) && BUILDERS[key]) {
            BUILDERS[key](scene);
            generated.add(key);
        }
    });
}

/** 画面の高さに依存する仮素材（空・地面）を作り直す。差し替え画像はそのまま使う */
export function regenerateViewTextures(scene) {
    ['sky', 'ground'].forEach((key) => {
        if (!generated.has(key)) return;
        scene.textures.remove(key);
        BUILDERS[key](scene);
    });
}
