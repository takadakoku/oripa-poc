import { paint, place } from '../assets/textures.js';

const TAU = Math.PI * 2;

/** 螺旋コースを描く。形はすべて SpiralTrack から受け取る */
export default class TrackRenderer {
    constructor(scene, track, gateT, fieldRadius) {
        this.scene = scene;
        const size = fieldRadius * 2 + 60;
        paint(scene, 'mg-track', size, size, (ctx) => paintTrack(ctx, track, fieldRadius));
        paint(scene, 'mg-track-glow', size, size, (ctx) => {
            ctx.shadowColor = '#d6e6ff';
            ctx.shadowBlur = 26;
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = track.wall * 0.8;
            traceWall(ctx, track, 0, 0, track.wallEnd);
            ctx.stroke();
        }, 2);
        this.base = place(scene, 0, 0, 'mg-track');
        this.glow = place(scene, 0, 0, 'mg-track-glow', 2).setBlendMode('ADD');

        // 壁と同じく、ゲートも SpiralTrack の座標から引く
        const a = track.polar(gateT, track.wallRadius(gateT) - track.wall / 2);
        const b = track.polar(gateT, track.wallRadius(gateT) - track.pitch + track.wall / 2);
        this.gate = scene.add.graphics().lineStyle(3.4, 0xffd34d, 1).lineBetween(a.x, a.y, b.x, b.y);
        this.setVisible(0);
    }

    setVisible(v) {
        this.visible = v;
        this.base.setAlpha(v);
        if (!this.opened) this.gate.setAlpha(v);
    }

    openGate() {
        this.opened = true;
        this.scene.tweens.add({ targets: this.gate, alpha: 0, duration: 220 });
    }

    update(time, intensity) {
        this.glow.setAlpha(this.visible * (0.14 + intensity * (0.3 + 0.15 * Math.sin(time * 0.008))));
    }
}

/** 壁の曲線をたどる。shift: 半径方向のずれ */
function traceWall(ctx, track, shift, from, to) {
    ctx.beginPath();
    const n = Math.ceil((to - from) / 0.02); // 1 周あたり約 314 分割
    for (let i = 0; i <= n; i++) {
        const t = from + ((to - from) * i) / n;
        const { x, y } = track.polar(t, track.wallRadius(t) + shift);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
    }
}

function paintTrack(ctx, track, fieldRadius) {
    const { pitch, wall, wallEnd, halfLane } = track;
    ctx.lineJoin = 'round';

    // 道の外側（スタート脇の余白）は暗くして、走る道と区別する
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, fieldRadius, 0, TAU);
    ctx.clip();
    ctx.fillStyle = 'rgba(5,5,16,0.62)';
    ctx.beginPath();
    ctx.arc(0, 0, fieldRadius + 1, 0, TAU);
    // 最初の 1 周の壁の内側だけをくり抜く
    for (let i = 0; i <= 320; i++) {
        const t = TAU * (1 - i / 320);
        const { x, y } = track.wallPoint(t);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill('evenodd');
    ctx.restore();

    // 道の奥行き。外側の壁ぎわを濃い影、中央を明るくして、溝に見せる
    const lane = (offset, width, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        traceWall(ctx, track, -pitch / 2 + offset, 0, track.end);
        ctx.stroke();
    };
    // 段差が筋に見えないよう、薄い影を細かく重ねる
    const shade = (side, reach, alpha) => {
        for (let w = 0.5; w <= reach; w += 0.5) lane(side * (halfLane - w / 2), w, `rgba(4,4,20,${alpha})`);
    };
    shade(1, 13, 0.024);
    shade(-1, 7, 0.018);

    // 壁の影 → 側面（灰色）→ 上面（白）→ 光る縁
    const stroke = (shift, width, color, blur = 0, glow = '#000') => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.shadowColor = glow;
        ctx.shadowBlur = blur;
        traceWall(ctx, track, shift, 0, wallEnd);
        // スタートの突き当たり
        const a = track.polar(0, track.wallRadius(0) + shift);
        const b = track.polar(0, track.wallRadius(0) - pitch + shift);
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
    };
    ctx.save();
    ctx.translate(1.4, 3);
    stroke(0, wall + 1, 'rgba(0,0,0,0.5)', 9);
    ctx.restore();
    stroke(0, wall, '#8d97ad', 16, 'rgba(200,220,255,0.9)');
    // 上面は道の外側（中心から遠い側）に寄せ、内外で縁の色を変える
    stroke(-wall * 0.14, wall * 0.72, '#f6f9ff');

    // フィールドの縁
    ctx.strokeStyle = 'rgba(235,240,250,0.85)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#cfe0ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, fieldRadius, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // スタートの文字と、進む向きの矢印
    const mark = (t, draw) => {
        const { x, y } = track.point(t);
        const dir = track.tangent(t);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(dir.y, dir.x));
        draw();
        ctx.restore();
    };
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 10px sans-serif';
    [...'START'].forEach((letter, i) => mark(0.27 + i * 0.047, () => ctx.fillText(letter, 0, 0.5)));
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    const first = track.progressAt(0.62);
    for (let i = 0; i < 26; i++) {
        mark(track.angleAt(first + (i * (0.95 - first)) / 25), () => {
            ctx.beginPath();
            ctx.moveTo(-2, -4);
            ctx.lineTo(2, 0);
            ctx.lineTo(-2, 4);
            ctx.stroke();
        });
    }
}
