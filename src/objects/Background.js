import Phaser from 'phaser';
import {
    BASE_WIDTH, VIEW, PERSPECTIVE, LAYER, WORLD,
    project, fogAlpha, depthFromZ,
} from '../config/gameConfig.js';

/** 道路脇に流れていく小物の配置 */
const PROP_TYPES = [
    { key: 'ruinA', height: 520, x: [1.75, 2.6] },
    { key: 'ruinB', height: 380, x: [1.6, 2.3] },
    { key: 'ruinC', height: 620, x: [2.0, 2.9] },
    { key: 'lamp', height: 230, x: [1.0, 1.05] },
    { key: 'tree', height: 260, x: [1.25, 1.7] },
    { key: 'wreck', height: 80, x: [0.98, 1.3] },
    { key: 'barrier', height: 46, x: [0.9, 0.95] },
];

/**
 * 奥行きのあるステージ。
 * 空と地面は静止画、センターラインや草の縞・道路脇の小物は奥から手前へ流れる。
 */
export default class Background {
    constructor(scene) {
        this.scene = scene;
        this.speed = 0;
        this.offset = 0;

        const { horizonY } = PERSPECTIVE;

        this.sky = scene.add.image(0, 0, 'sky').setOrigin(0, 0).setDepth(LAYER.sky);
        this.sky.setDisplaySize(BASE_WIDTH, horizonY + 4);

        this.ground = scene.add.image(0, horizonY, 'ground').setOrigin(0, 0).setDepth(LAYER.ground);
        this.ground.setDisplaySize(BASE_WIDTH, VIEW.height - horizonY);

        this.stripes = scene.add.graphics().setDepth(LAYER.groundFx);

        // 小物：左右交互に配置
        this.props = [];
        const span = PERSPECTIVE.farZ - 1;
        const count = 26;
        for (let i = 0; i < count; i++) {
            const type = PROP_TYPES[i % PROP_TYPES.length];
            const img = scene.add.image(0, 0, type.key).setOrigin(0.5, 1);
            const side = i % 2 === 0 ? -1 : 1;
            const prop = {
                img,
                type,
                X: side * Phaser.Math.FloatBetween(type.x[0], type.x[1]),
                z: 1 + (i / count) * span + Math.random() * 0.6,
            };
            img.setFlipX(side > 0);
            this.props.push(prop);
        }

        this.layers = [this.ground, this.stripes, ...this.props.map((p) => p.img)];
        this.update(0);
    }

    /** 地面側（空以外）の表示・非表示 */
    setGroundVisible(visible) {
        this.layers.forEach((o) => o.setVisible(visible));
        this.groundVisible = visible;
    }

    /** 地面がせり上がって現れる */
    reveal(duration = 900, instant = false) {
        this.setGroundVisible(true);
        this.setSpeed(WORLD.scrollSpeed, instant ? 0 : duration);
        if (instant) {
            this.reveal_t = 1;
            return;
        }
        this.reveal_t = 0;
        this.scene.tweens.add({
            targets: this,
            reveal_t: 1,
            duration,
            ease: 'Cubic.easeOut',
        });
    }

    setSpeed(speed, duration = 600) {
        this.scene.tweens.killTweensOf(this, ['speed']);
        if (duration <= 0) {
            this.speed = speed;
            return;
        }
        this.scene.tweens.add({ targets: this, speed, duration, ease: 'Sine.easeInOut' });
    }

    update(dt) {
        const t = this.reveal_t ?? 1;
        const lift = (1 - t) * 120;
        const alpha = t;

        this.offset += this.speed * dt;
        this.ground.setY(PERSPECTIVE.horizonY + lift).setAlpha(alpha);

        // 流れる縞模様とセンターライン
        const g = this.stripes;
        g.clear();
        g.setY(lift).setAlpha(alpha);
        const band = 1.6;
        const phase = this.offset % (band * 2);
        for (let z0 = 1 - phase; z0 < PERSPECTIVE.farZ; z0 += band * 2) {
            const za = Math.max(0.9, z0);
            const zb = z0 + band;
            if (zb <= 0.9) continue;
            const a = project(0, za);
            const b = project(0, zb);
            const fa = fogAlpha(za) * 0.14;
            // 草地の暗い縞
            g.fillStyle(0x000000, fa);
            g.fillPoints([
                { x: 0, y: a.y }, { x: project(-PERSPECTIVE.roadHalf * 1.12, za).x, y: a.y },
                { x: project(-PERSPECTIVE.roadHalf * 1.12, zb).x, y: b.y }, { x: 0, y: b.y },
            ], true);
            g.fillPoints([
                { x: BASE_WIDTH, y: a.y }, { x: project(PERSPECTIVE.roadHalf * 1.12, za).x, y: a.y },
                { x: project(PERSPECTIVE.roadHalf * 1.12, zb).x, y: b.y }, { x: BASE_WIDTH, y: b.y },
            ], true);
            // 道路の縞（ごく薄く）
            g.fillStyle(0xffffff, fa * 0.18);
            g.fillPoints([
                project(-PERSPECTIVE.roadHalf, za), project(PERSPECTIVE.roadHalf, za),
                project(PERSPECTIVE.roadHalf, zb), project(-PERSPECTIVE.roadHalf, zb),
            ], true);
        }
        // センターライン（破線）
        const dashGap = 1.4;
        const dashLen = 0.7;
        const dphase = this.offset % dashGap;
        for (let z0 = 0.9 - dphase; z0 < 22; z0 += dashGap) {
            const za = Math.max(0.85, z0);
            const zb = z0 + dashLen;
            if (zb <= za) continue;
            g.fillStyle(0xf0e2b0, 0.75 * fogAlpha(za));
            g.fillPoints([project(-0.02, za), project(0.02, za), project(0.02, zb), project(-0.02, zb)], true);
        }

        // 小物
        const span = PERSPECTIVE.farZ - 1;
        this.props.forEach((p) => {
            p.z -= this.speed * dt;
            if (p.z < 0.7) {
                p.z += span;
                const side = Math.sign(p.X);
                p.X = side * Phaser.Math.FloatBetween(p.type.x[0], p.type.x[1]);
            }
            const pos = project(p.X, p.z);
            const h = p.type.height * pos.s;
            p.img.setPosition(pos.x, pos.y + lift);
            p.img.setScale(h / p.img.frame.height);
            p.img.setAlpha(fogAlpha(p.z) * alpha);
            p.img.setDepth(depthFromZ(p.z) - 2000); // キャラクターより常に後ろ
        });
    }
}
