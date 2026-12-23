import { MOTION, PHYSICS } from '../config/gameConfig.js';
import { charKey, woundKey } from '../graphics/characterArt.js';

/** 衝突の分類。キャラクターのパーツどうしは同じ負の group なので当たらない */
export const CATEGORY = { wall: 0x0002, spike: 0x0004, body: 0x0008 };
const SOLID = CATEGORY.wall | CATEGORY.spike;

/** キャラクターのパーツ 1 個。剛体と、それに付いて動く絵 */
export default class BodyPart {
    /**
     * @param {object} spec
     * @param {string} spec.name パーツ名（armUpperL など） / spec.art 絵の名前（armUpper など）
     * @param {string} spec.unit 分離するときの単位（armL / head / wheelF / vehicle など。胴体は torso）
     * @param {number[]} [spec.r] 円の半径。なければ size [幅, 高さ] か hull（凸多角形）
     * @param {number[]} spec.box 絵の [幅, 高さ, 原点x, 原点y]
     */
    constructor(scene, id, spec, { x, y, angle }, density) {
        const { matter } = scene;
        const opts = {
            density,
            friction: PHYSICS.friction,
            frictionAir: PHYSICS.frictionAir,
            restitution: PHYSICS.restitution,
            collisionFilter: { group: -1, category: CATEGORY.body, mask: SOLID },
        };
        // 多角形の剛体は重心が基準になるため、原点との差を覚えておく
        this.center = { x: 0, y: 0 };
        if (spec.r) this.body = matter.add.circle(x, y, spec.r, opts);
        else if (spec.size) this.body = matter.add.rectangle(x, y, spec.size[0], spec.size[1], { ...opts, chamfer: { radius: Math.min(...spec.size) * 0.45 } });
        else {
            const verts = spec.hull.map(([vx, vy]) => ({ x: vx, y: vy }));
            this.center = matter.verts.centre(verts);
            this.body = matter.add.fromVertices(x + this.center.x, y + this.center.y, [verts], opts);
        }
        if (angle) matter.body.setAngle(this.body, angle);
        this.body.plugin.part = this;

        this.name = spec.name;
        this.unit = spec.unit;
        this.key = (state) => charKey(id, spec.art, state);
        this.wounds = [];
        this.scene = scene;
        this.cooldown = 0;
        this.pop = 0; // 当たった・外れた直後に 1 になり、0 に戻るまで絵が膨らむ
        const [w, h, ox, oy] = spec.box;
        this.view = scene.add.image(x, y, this.key(spec.art === 'head' ? 'calm' : 'ok'))
            .setOrigin((ox + this.center.x) / w, (oy + this.center.y) / h)
            .setDisplaySize(w, h)
            .setDepth(30 + spec.z * 0.1);
        this.scale = { x: this.view.scaleX, y: this.view.scaleY };
        if (spec.shade) this.view.setTint(spec.shade);
        this.prev = { x: this.body.position.x, y: this.body.position.y, angle };
    }

    setState(state) {
        this.view.setTexture(this.key(state));
    }

    remember() {
        this.prev.x = this.body.position.x;
        this.prev.y = this.body.position.y;
        this.prev.angle = this.body.angle;
    }

    /** 物理 step の間を補間して表示する */
    render(alpha) {
        const { prev, body, view } = this;
        view.x = prev.x + (body.position.x - prev.x) * alpha;
        view.y = prev.y + (body.position.y - prev.y) * alpha;
        view.rotation = prev.angle + (body.angle - prev.angle) * alpha;
    }

    /** いまの見た目を anchor からの相対で覚える */
    holdPose(anchor) {
        const { view } = this;
        this.pose = { x: view.x - anchor.view.x, y: view.y - anchor.view.y, rotation: view.rotation };
        if (!MOTION.pop) return;
        const k = 1 + this.pop * MOTION.pop;
        view.setScale(this.scale.x * k, this.scale.y * k);
    }

    /** 関節 (x, y) の切り口を重ねる。向きはパーツの中心から外側へ */
    addWound([x, y], bone) {
        const wound = { x: x - this.center.x, y: y - this.center.y };
        wound.angle = Math.atan2(wound.y, wound.x) - Math.PI / 2;
        wound.view = this.scene.add.image(0, 0, woundKey(bone)).setDisplaySize(12, 12).setOrigin(0.5, 5 / 12).setDepth(this.view.depth + 0.005);
        this.wounds.push(wound);
        this.placeWounds();
        return wound;
    }

    /** 絵の上での、パーツの基準点から見た (x, y) の位置 */
    toView({ x, y }) {
        const { view } = this;
        const [c, s] = [Math.cos(view.rotation), Math.sin(view.rotation)];
        return { x: view.x + x * c - y * s, y: view.y + x * s + y * c };
    }

    placeWounds() {
        for (const w of this.wounds) {
            const { x, y } = this.toView(w);
            w.view.setPosition(x, y).setRotation(this.view.rotation + w.angle);
        }
    }

    /** 覚えた形のまま、anchor に付いて動かす */
    applyPose(anchor) {
        const { view, pose } = this;
        view.setPosition(anchor.view.x + pose.x, anchor.view.y + pose.y).setRotation(pose.rotation);
    }

    collide(on) {
        this.body.collisionFilter.mask = on ? SOLID : CATEGORY.wall;
    }

    destroy(world) {
        world.remove(this.body);
        this.view.destroy();
        this.wounds.forEach((w) => w.view.destroy());
        this.destroyed = true;
    }
}
