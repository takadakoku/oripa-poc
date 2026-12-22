import Phaser from 'phaser';
import { LAYER, RENDER_SCALE } from '../config/gameConfig.js';

const P = 1 / RENDER_SCALE; // テクスチャ実寸 → 論理サイズ
const ADD = Phaser.BlendModes.ADD;

/**
 * パーティクルの種類ごとの設定。m はサイズ倍率（奥行き・威力で変わる）
 */
const PRESETS = {
    spark: (m) => ({
        texture: 'spark',
        speed: { min: 60 * m, max: 300 * m },
        scale: { start: 0.55 * P * m + 0.1, end: 0 },
        lifespan: { min: 160, max: 380 },
        gravityY: 520 * m,
        tint: [0xffffff, 0xfff0a0, 0xffc040, 0xff8a20],
        blendMode: ADD,
    }),
    fire: (m) => ({
        texture: 'fire',
        speed: { min: 10 * m, max: 150 * m },
        scale: { start: 1.3 * P * m, end: 0.35 * P * m },
        lifespan: { min: 280, max: 620 },
        color: [0xffffff, 0xffe27a, 0xff9a30, 0xd83a18, 0x401010],
        alpha: { start: 1, end: 0 },
        blendMode: ADD,
    }),
    smoke: (m) => ({
        texture: 'smoke',
        speed: { min: 8 * m, max: 70 * m },
        scale: { start: 0.9 * P * m, end: 2.4 * P * m },
        lifespan: { min: 900, max: 1600 },
        alpha: { start: 0.75, end: 0 },
        tint: [0x2a2226, 0x3a3034, 0x1c1618],
        rotate: { min: 0, max: 360 },
        gravityY: -40 * m,
    }),
    debris: (m) => ({
        texture: 'debris',
        speed: { min: 120 * m, max: 420 * m },
        angle: { min: 200, max: 340 },
        scale: { min: 0.35 * m, max: 0.8 * m },
        lifespan: { min: 600, max: 1000 },
        gravityY: 900 * m,
        rotate: { start: 0, end: 720 },
        tint: [0x1a1412, 0x3a2a20, 0x4a3a30],
    }),
    gore: (m) => ({
        texture: 'spark',
        speed: { min: 40 * m, max: 200 * m },
        angle: { min: 190, max: 350 },
        scale: { start: 0.55 * P * m + 0.08, end: 0.15 * P * m },
        lifespan: { min: 260, max: 520 },
        gravityY: 700 * m,
        tint: [0x5d8a30, 0x3a5a1c, 0x7a1414],
    }),
    embers: (m) => ({
        texture: 'spark',
        speed: { min: 30 * m, max: 160 * m },
        scale: { start: 0.35 * P * m + 0.05, end: 0 },
        lifespan: { min: 700, max: 1500 },
        gravityY: -90 * m,
        tint: [0xffb040, 0xff7020, 0xffe080],
        blendMode: ADD,
    }),
    dust: (m) => ({
        texture: 'smoke',
        speed: { min: 20 * m, max: 120 * m },
        angle: { min: 180, max: 360 },
        scale: { start: 0.5 * P * m, end: 1.6 * P * m },
        lifespan: { min: 500, max: 1000 },
        alpha: { start: 0.55, end: 0 },
        tint: 0x7a6650,
    }),
};

PRESETS.firework = (m) => ({
    texture: 'spark',
    speed: { min: 60 * m, max: 260 * m },
    scale: { start: 0.5 * P * m + 0.1, end: 0 },
    lifespan: { min: 700, max: 1300 },
    gravityY: 120 * m,
    tint: [0xffe070, 0xffffff, 0xff8ae6, 0x8fe8ff, 0xffb040],
    blendMode: ADD,
});

const TIERS = [0.35, 0.6, 1, 1.6, 2.6];

/**
 * Phaser のパーティクルエミッターを種類×サイズ段階でまとめて管理する。
 */
export default class ParticleEffect {
    constructor(scene) {
        this.scene = scene;
        this.emitters = new Map();
    }

    tierOf(size) {
        let best = 0;
        TIERS.forEach((t, i) => {
            if (Math.abs(t - size) < Math.abs(TIERS[best] - size)) best = i;
        });
        return best;
    }

    get(kind, tier) {
        const id = `${kind}:${tier}`;
        if (!this.emitters.has(id)) {
            const { texture, ...config } = PRESETS[kind](TIERS[tier]);
            const emitter = this.scene.add.particles(0, 0, texture, { ...config, emitting: false });
            emitter.setDepth(kind === 'smoke' || kind === 'dust' ? LAYER.particles - 1 : LAYER.particles);
            this.emitters.set(id, emitter);
        }
        return this.emitters.get(id);
    }

    /** size: 1 が標準。奥行きの scale × 威力 を渡す */
    burst(kind, x, y, count, size = 1) {
        const n = Math.max(1, Math.round(count));
        this.get(kind, this.tierOf(size)).explode(n, x, y);
    }
}
