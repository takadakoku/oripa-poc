import { face, line, makeTexture, poly, seeded, tone } from './ink.js';

export const UI = { blue: '#3d7fb8', pink: '#e8677a', grey: '#8a8f99' };

const round = (x, y, w, h, r) => `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} V${y + r} A${r},${r} 0 0 1 ${x + r},${y}Z`;
const W = '#ffffff';

/** 中心が原点、だいたい ±24 の白いアイコン */
const ICONS = {
    play: (c) => face(c, poly(-15, -23, 24, 0, -15, 23), W),
    pause: (c) => face(c, `${poly(-17, -20, -5, -20, -5, 20, -17, 20)}${poly(5, -20, 17, -20, 17, 20, 5, 20)}`, W),
    skip: (c) => face(c, `${poly(-23, -18, -2, 0, -23, 18)}${poly(-3, -18, 17, 0, -3, 18)}${poly(17, -18, 23, -18, 23, 18, 17, 18)}`, W),
    replay: (c) => {
        line(c, 'M14,-13 A19,19 0 1 0 19,5', W, 7);
        face(c, poly(4, -8, 23, -5, 21, -25), W);
    },
    home: (c) => face(c, poly(-25, 1, 0, -23, 25, 1, 17, 1, 17, 21, 6, 21, 6, 7, -6, 7, -6, 21, -17, 21, -17, 1), W),
    soundOn: (c) => {
        face(c, poly(-24, -8, -13, -8, 1, -21, 1, 21, -13, 8, -24, 8), W);
        line(c, 'M8,-9 A12,12 0 0 1 8,9 M14,-17 A22,22 0 0 1 14,17', W, 5);
    },
    soundOff: (c) => {
        face(c, poly(-24, -8, -13, -8, 1, -21, 1, 21, -13, 8, -24, 8), W);
        line(c, 'M8,-8 L23,8 M23,-8 L8,8', W, 5);
    },
};

export function createUiTextures(scene) {
    // 白い太枠の角丸ボタン。中は平らな 2 色
    for (const [name, color] of Object.entries(UI)) {
        for (const [key, w] of [[`ui/btn_${name}`, 84], [`ui/wide_${name}`, 184]]) {
            makeTexture(scene, key, w + 8, 92, 4, 4, (c) => {
                face(c, round(0, 3, w, 84, 17), 'rgba(0, 0, 0, .35)');
                face(c, round(0, 0, w, 84, 17), W);
                face(c, round(6, 6, w - 12, 72, 12), color, [[poly(0, 46, w, 40, w, 84, 0, 84), tone(color, -0.16)]]);
            });
        }
    }
    makeTexture(scene, 'ui/round', 80, 80, 40, 40, (c) => {
        c.lineWidth = 5;
        c.strokeStyle = W;
        c.fillStyle = 'rgba(20, 20, 26, .75)';
        c.beginPath();
        c.arc(0, 0, 36, 0, Math.PI * 2);
        c.fill();
        c.stroke();
    });
    for (const [key, draw] of Object.entries(ICONS)) makeTexture(scene, `ui/${key}`, 56, 56, 28, 28, draw);

    // メニューの背景。暗い紺の雲
    makeTexture(scene, 'ui/menu', 512, 512, 0, 0, (c) => {
        const r = seeded(23);
        c.fillStyle = '#2f2e4a';
        c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 46; i++) {
            const [x, y, s] = [r() * 512, r() * 512, 50 + r() * 100];
            const g = c.createRadialGradient(x, y, 0, x, y, s);
            const color = i % 2 ? '86, 82, 124' : '24, 22, 42';
            g.addColorStop(0, `rgba(${color}, .4)`);
            g.addColorStop(1, `rgba(${color}, 0)`);
            c.fillStyle = g;
            c.fillRect(0, 0, 512, 512);
        }
    }, 1);
    // もがいている間、画面の縁を赤くする
    makeTexture(scene, 'ui/vignette', 256, 256, 0, 0, (c) => {
        const g = c.createRadialGradient(128, 128, 78, 128, 128, 180);
        g.addColorStop(0, 'rgba(190, 0, 0, 0)');
        g.addColorStop(1, 'rgba(190, 0, 0, .95)');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
    }, 1);
}
