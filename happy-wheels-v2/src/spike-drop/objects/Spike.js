import { SPIKES } from '../config/gameConfig.js';
import { SPIKE_PAD, spikeKey } from '../graphics/stageArt.js';
import { CATEGORY } from './BodyPart.js';

/** トゲ 1 本。(x, y) は根元の中央、side は -1 = 左の壁、1 = 右の壁、angle は水平からの傾き */
export default class Spike {
    constructor(scene, { type, variant, scale, side, x, y, angle }, breakable) {
        this.scene = scene;
        this.side = side;
        const { base, len: baseLen } = SPIKES[type];
        const len = baseLen * scale;
        this.dir = { x: -side * Math.cos(angle), y: -side * Math.sin(angle) }; // 根元から先端への向き
        this.tip = { x: x + this.dir.x * len, y: y + this.dir.y * len };

        // 見た目より少しだけ小さい三角形。壊せるときは押し返さない（sensor）
        const h = base * scale * 0.45;
        const reach = len * 0.96;
        const verts = [{ x: 0, y: -h }, { x: -side * reach, y: 0 }, { x: 0, y: h }];
        this.body = scene.matter.add.fromVertices(x + (this.dir.x * reach) / 3, y + (this.dir.y * reach) / 3, [verts], {
            isStatic: true,
            isSensor: breakable,
            friction: 0.05,
            collisionFilter: { category: CATEGORY.spike, mask: CATEGORY.body },
        });
        scene.matter.body.setAngle(this.body, angle);
        this.body.plugin.spike = this;

        const w = baseLen + SPIKE_PAD * 2;
        this.view = scene.add.image(x, y, spikeKey(type, variant))
            .setDepth(10)
            .setDisplaySize(w * scale, (base + SPIKE_PAD * 2) * scale)
            .setFlipX(side > 0)
            .setOrigin(side > 0 ? 1 - SPIKE_PAD / w : SPIKE_PAD / w, 0.5)
            .setRotation(angle);
    }

    /** 当たった跡 */
    stain() {
        this.view.setTint(0xff9d94);
    }

    /** 胴体より手前に出して、突き抜けて見せる */
    pierce() {
        this.stain();
        this.view.setDepth(30.45);
    }

    destroy() {
        this.scene.matter.world.remove(this.body);
        this.view.destroy();
    }
}
