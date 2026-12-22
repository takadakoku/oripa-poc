import { makeTexture } from './Pen.js';
import { SPIKES } from '../config/gameConfig.js';

const INK = '#1c1a18';

export const SPIKE_VARIANTS = 2;
export const spikeKey = (type, variant) => `spikes/${type}_${variant}`;
export const SPIKE_PAD = 4; // 輪郭線がはみ出すぶんの余白

/** ステージ・エフェクト用の絵。assets の同名ファイルで差し替えられる（例: assets/spikes/normal_0.png） */
export function createStageTextures(scene) {
    // トゲは右向き。原点は根元の中央
    for (const [type, { base, len }] of Object.entries(SPIKES)) {
        for (let v = 0; v < SPIKE_VARIANTS; v++) {
            const bend = v ? 3 : -2;
            const box = [len + SPIKE_PAD * 2, base + SPIKE_PAD * 2, SPIKE_PAD, base / 2 + SPIKE_PAD];
            makeTexture(scene, spikeKey(type, v), ...box, (p) => {
                p.poly([[0, -base / 2], [len, bend], [0, base / 2]], { fill: '#cfd4d3', width: 3, rough: 0.8 });
                p.poly([[1, base * 0.12], [len - 8, bend + 1], [1, base / 2 - 2]], { fill: '#8f9896', stroke: null, rough: 0.4 });
                p.poly([[0, -base / 2], [len, bend], [0, base / 2]], { width: 3, rough: 0.5 });
                p.line([[5, -base * 0.22], [len * 0.45, -base * 0.06]], { stroke: '#ffffff', width: 2.2 });
            });
        }
    }

    // 壁（繰り返し）。土と石
    makeTexture(scene, 'backgrounds/wall', 256, 256, 0, 0, (p) => {
        p.ctx.fillStyle = '#8c5f3a';
        p.ctx.fillRect(0, 0, 256, 256);
        for (const [x, y, r] of [[40, 40, 17], [150, 70, 24], [90, 140, 20], [205, 170, 19], [50, 210, 23], [150, 218, 14]]) {
            p.ellipse(x, y, r * 1.25, r, { fill: '#a87a4e', width: 2.4 });
            p.arc(x, y, r * 0.8, r * 0.6, 20, 100, { width: 2, stroke: '#7b522f' });
        }
        for (const [x, y] of [[100, 30], [220, 100], [20, 120], [130, 175], [225, 230], [95, 245], [215, 30]]) {
            p.line([[x, y], [x + 9, y + 3]], { width: 2.4, stroke: '#6d4729' });
        }
    }, 1);

    // 出っ張った壁に散らす石
    makeTexture(scene, 'backgrounds/stone', 60, 48, 30, 24, (p) => {
        p.ellipse(0, 0, 24, 18, { fill: '#a87a4e', width: 2.4 });
        p.arc(0, 0, 16, 11, 20, 100, { width: 2, stroke: '#7b522f' });
    });

    // 縦穴の奥（繰り返し）。落書きのようなレンガ
    makeTexture(scene, 'backgrounds/shaft', 256, 256, 0, 0, (p) => {
        p.ctx.fillStyle = '#ffffff';
        p.ctx.fillRect(0, 0, 256, 256);
        const o = { width: 2.6, stroke: '#dedede' };
        for (const [x, y] of [[24, 30], [150, 62], [66, 130], [184, 176], [30, 214]]) {
            p.line([[x, y], [x + 48, y + 1], [x + 47, y + 22], [x + 1, y + 21], [x, y]], o);
            p.line([[x + 49, y + 1], [x + 70, y + 2]], o);
        }
    }, 1);

    makeTexture(scene, 'backgrounds/cloud', 130, 60, 65, 34, (p) => {
        p.poly([[-58, 16], [-60, 4], [-44, -4], [-34, -20], [-12, -20], [0, -28], [22, -22], [30, -8], [50, -6], [58, 6], [52, 17]], { fill: '#ffffff', step: 14, rough: 1.4 });
    });

    // 開始時の足場（左半分）。原点は壁側のちょうつがい
    makeTexture(scene, 'backgrounds/plank', 232, 22, 3, 11, (p) => {
        p.poly([[0, -7], [226, -7], [226, 7], [0, 7]], { fill: '#e8b93c', width: 3 });
        for (let x = 16; x < 215; x += 26) p.poly([[x - 7, 6], [x + 3, -6], [x + 11, -6], [x + 1, 6]], { fill: INK, stroke: null });
    });

    // --- エフェクト ---
    makeTexture(scene, 'effects/drop', 14, 14, 7, 7, (p) => p.ellipse(0, 0, 4, 4, { fill: '#e23b32', width: 1.8 }));
    makeTexture(scene, 'effects/smoke', 44, 44, 22, 22, (p) => p.ellipse(0, 0, 17, 16, { fill: '#f4f1e8', width: 2.4, rough: 1.4 }));
    makeTexture(scene, 'effects/shard', 26, 22, 13, 11, (p) => p.poly([[-9, 6], [8, -7], [6, 7]], { fill: '#cfd4d3' }));
    makeTexture(scene, 'effects/star', 34, 34, 17, 17, (p) => p.poly(star(5, 14, 6), { fill: '#ffffff', step: 99, rough: 0.6 }));
    makeTexture(scene, 'effects/flash', 120, 120, 60, 60, (p) => p.poly(star(9, 54, 26), { fill: '#ffffff', step: 99, rough: 3, width: 4 }));
    makeTexture(scene, 'effects/flame', 30, 38, 15, 21, (p) => p.poly([[0, -18], [9, -3], [8, 9], [0, 14], [-9, 8], [-8, -4], [-3, -5]], { fill: '#ffffff', rough: 0.8 }));
    makeTexture(scene, 'effects/confetti', 14, 10, 7, 5, (p) => p.poly([[-5, -3], [5, -3], [5, 3], [-5, 3]], { fill: '#ffffff', width: 1.6 }));
    // 復活・無双中の後光。平らな 2 色で塗る
    makeTexture(scene, 'effects/aura', 240, 240, 120, 120, (p) => {
        p.poly(star(12, 112, 78), { fill: '#ffffff', step: 99, rough: 3, stroke: null });
        p.ctx.globalCompositeOperation = 'destination-out';
        p.poly(star(12, 74, 56), { fill: 'rgba(0,0,0,.45)', step: 99, rough: 2, stroke: null });
        p.ctx.globalCompositeOperation = 'source-over';
    }, 1.5);
}

function star(n, outer, inner) {
    return Array.from({ length: n * 2 }, (_, i) => {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? inner : outer;
        return [Math.cos(a) * r, Math.sin(a) * r];
    });
}
