import { SPIKES, SPIKE_HIT } from '../config/gameConfig.js';
import { SPIKE_PAD, spikeKey } from '../graphics/stageArt.js';
import { CATEGORY } from './BodyPart.js';

/** 針状のトゲ 1 本。(x, y) は根元の中央、side は -1 = 左の壁、1 = 右の壁、angle は水平からの傾き */
export default class Spike {
    constructor(scene, { type, scale, side, x, y, angle }, breakable) {
        this.scene = scene;
        this.side = side;
        this.y = y;
        this.type = type;
        const { base, len: baseLen } = SPIKES[type];
        const len = baseLen * scale;
        this.dir = { x: -side * Math.cos(angle), y: -side * Math.sin(angle) }; // 根元から先端への向き
        this.tip = { x: x + this.dir.x * len, y: y + this.dir.y * len };

        // 先がわずかに細い棒。見た目と同じ根元・向き・長さから作る。壊せるときは押し返さない（sensor）
        const { verts: Verts } = scene.matter;
        const h = (base / 2 + SPIKE_HIT.base) * scale;
        const reach = -side * len * SPIKE_HIT.reach;
        const verts = [{ x: 0, y: -h }, { x: reach, y: -SPIKE_HIT.tip }, { x: reach, y: SPIKE_HIT.tip }, { x: 0, y: h }];
        const center = Math.abs(Verts.centre(verts).x);
        this.body = scene.matter.add.fromVertices(x + this.dir.x * center, y + this.dir.y * center, [verts], {
            isStatic: true,
            isSensor: breakable,
            friction: 0.05,
            collisionFilter: { category: CATEGORY.spike, mask: CATEGORY.body },
        });
        scene.matter.body.setAngle(this.body, angle);
        this.body.plugin.spike = this;

        const w = baseLen + SPIKE_PAD * 2;
        this.view = scene.add.image(x, y, spikeKey(type))
            .setDepth(10)
            .setDisplaySize(w * scale, (base + SPIKE_PAD * 2) * scale)
            .setFlipX(side > 0)
            .setOrigin(side > 0 ? 1 - SPIKE_PAD / w : SPIKE_PAD / w, 0.5)
            .setRotation(angle);
    }

    /** 血の付いた絵に替える。state: blood = 刺さった棒 / spot = その隣 */
    stain(state = 'blood') {
        if (this.stained === 'blood') return;
        this.stained = state;
        const { displayWidth, displayHeight } = this.view;
        this.view.setTexture(spikeKey(this.type, state)).setDisplaySize(displayWidth, displayHeight);
    }

    /** 胴体より手前に出して、突き抜けて見せる */
    pierce() {
        this.view.setDepth(30.45);
    }

    destroy() {
        this.scene.matter.world.remove(this.body);
        this.view.destroy();
    }
}
