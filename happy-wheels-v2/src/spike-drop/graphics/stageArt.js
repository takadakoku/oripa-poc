import { makeTexture } from './Pen.js';
import { SPIKES } from '../config/gameConfig.js';

export const WALL_COLOR = '#26262a';
export const spikeKey = (type, bloody = false) => `spikes/${type}${bloody ? '_blood' : ''}`;
export const SPIKE_PAD = 4; // 絵のまわりの余白

/**
 * ステージ・エフェクト用の絵。輪郭線は使わず、平らな色だけで描く。
 * assets の同名ファイルで差し替えられる（例: assets/spikes/mid.png）
 */
export function createStageTextures(scene) {
    const plain = { stroke: null, rough: 0, step: 99 };

    // 細い金属の針。右向きで、原点は根元の中央。上半分が青、下半分が光の当たった水色で、先は斜めに尖る
    for (const [type, { base, len }] of Object.entries(SPIKES)) {
        const box = [len + SPIKE_PAD * 2, base + SPIKE_PAD * 2, SPIKE_PAD, base / 2 + SPIKE_PAD];
        const h = base / 2;
        const needle = (p) => {
            p.poly([[0, -h], [len, -h], [len - base * 1.6, h], [0, h]], { ...plain, fill: '#b4cfea' });
            p.poly([[0, -h], [len, -h], [len - base * 0.8, 0.2], [0, 0.2]], { ...plain, fill: '#2c5c9c' });
        };
        makeTexture(scene, spikeKey(type), ...box, needle, 3);
        makeTexture(scene, spikeKey(type, true), ...box, (p) => {
            needle(p);
            const from = len * 0.35;
            p.poly([[from, -h * 0.4], [from + 8, -h], [len, -h], [len - base * 1.6, h], [from + 14, h], [from + 10, h * 0.3]], { ...plain, fill: '#a3151b' });
        }, 3);
    }

    // 壁と縦穴の奥（どちらも繰り返し）。完全なベタ塗り。奥の色は Stage.js の BANDS で付ける
    for (const [name, color] of [['wall', WALL_COLOR], ['shaft', '#ffffff']]) {
        makeTexture(scene, `backgrounds/${name}`, 64, 64, 0, 0, (p) => {
            p.ctx.fillStyle = color;
            p.ctx.fillRect(0, 0, 64, 64);
        }, 1);
    }

    makeTexture(scene, 'backgrounds/cloud', 130, 60, 65, 34, ({ ctx }) => {
        ctx.fillStyle = '#ffffff';
        for (const [x, y, rx, ry] of [[-30, 2, 26, 16], [4, -8, 28, 20], [34, 4, 24, 14], [0, 10, 54, 10]]) {
            ctx.beginPath();
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // 開始時の足場（左半分）。茶色い板。原点は壁側のちょうつがい
    makeTexture(scene, 'backgrounds/plank', 232, 22, 3, 11, (p) => {
        p.poly([[0, -7], [226, -7], [226, 7], [0, 7]], { ...plain, fill: '#8a4b14' });
        p.poly([[0, -7], [226, -7], [226, -4], [0, -4]], { ...plain, fill: '#a9622a' });
        for (const x of [75, 150, 225]) p.line([[x, -7], [x, 7]], { ...plain, stroke: '#5f320c', width: 1.4 });
    });

    // --- エフェクト ---
    makeTexture(scene, 'effects/drop', 14, 14, 7, 7, (p) => {
        p.poly([[-4, -3], [3, -4], [4, 2], [1, 4], [-4, 3]], { ...plain, fill: '#b3161b' });
        p.poly([[-3, -2.4], [2.4, -3], [2.6, -1], [-3, -0.4]], { ...plain, fill: '#e2474a' });
    });
    makeTexture(scene, 'effects/smoke', 44, 44, 22, 22, (p) => p.ellipse(0, 0, 17, 17, { ...plain, fill: 'rgba(255, 255, 255, .7)' }));
    makeTexture(scene, 'effects/shard', 26, 22, 13, 11, (p) => {
        p.poly([[-10, 3], [10, -5], [8, 1], [-8, 7]], { ...plain, fill: '#b4cfea' });
        p.poly([[-10, 3], [10, -5], [9, -2], [-9, 5]], { ...plain, fill: '#2c5c9c' });
    });
    makeTexture(scene, 'effects/star', 34, 34, 17, 17, (p) => p.poly(star(5, 14, 6), { ...plain, fill: '#ffffff' }));
    makeTexture(scene, 'effects/flash', 120, 120, 60, 60, (p) => p.poly(star(11, 54, 24), { ...plain, fill: '#ffffff', rough: 7 }));
    makeTexture(scene, 'effects/flame', 30, 38, 15, 21, (p) => p.poly([[0, -18], [7, -5], [9, 4], [6, 12], [0, 15], [-6, 12], [-9, 4], [-6, -4]], { ...plain, fill: '#ffffff' }));
    makeTexture(scene, 'effects/confetti', 14, 10, 7, 5, (p) => p.poly([[-5, -3], [5, -3], [5, 3], [-5, 3]], { ...plain, fill: '#ffffff' }));
    // UR の勢いを示す放射線。体を隠さないよう中央は空ける
    makeTexture(scene, 'effects/aura', 240, 240, 120, 120, (p) => {
        for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            const at = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r];
            p.poly([at(80, 0), at(110 + (i % 3) * 4, 0.035), at(110 + (i % 3) * 4, -0.035)], { ...plain, fill: '#ffffff' });
        }
    }, 1.5);
}

function star(n, outer, inner) {
    return Array.from({ length: n * 2 }, (_, i) => {
        const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? inner : outer;
        return [Math.cos(a) * r, Math.sin(a) * r];
    });
}
