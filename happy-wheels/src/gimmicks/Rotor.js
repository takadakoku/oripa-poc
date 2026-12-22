import { GIMMICKS } from '../config/gameConfig.js';
import { CATEGORY } from '../objects/Ragdoll.js';

const CFG = GIMMICKS.rotor;

/** 回転するトゲ付きの棒。先端に近いほど強く弾く */
export default class Rotor {
    constructor(scene, x, y) {
        this.Body = scene.matter.body;
        this.dir = Math.random() < 0.5 ? -1 : 1;
        this.sparks = CFG.sparks;
        this.body = scene.matter.add.rectangle(x, y, CFG.length, CFG.thickness, {
            isStatic: true, label: 'gimmick', friction: 0.02, collisionFilter: { category: CATEGORY.spike },
        });
        this.body.plugin.gimmick = this;
        this.Body.setAngle(this.body, Math.random() * Math.PI);
        scene.add.image(x, y + 8, 'bracket').setDisplaySize(64, 40).setDepth(17);
        this.view = scene.add.image(x, y, 'rotor').setDisplaySize(CFG.length, CFG.length * 0.2).setDepth(20);
    }

    step() {
        this.Body.setAngle(this.body, this.body.angle + this.dir * CFG.spin);
    }

    strike({ x, y, nx, ny }) {
        const rx = x - this.body.position.x;
        const ry = y - this.body.position.y;
        const r = Math.hypot(rx, ry) || 1;
        const reach = Math.min(1, r / (CFG.length / 2));
        // 棒の進む向き（接線）と、棒から離れる向き（法線）の間へ飛ばす
        const tx = (-ry / r) * this.dir + nx * 0.6;
        const ty = (rx / r) * this.dir + ny * 0.6;
        const d = Math.hypot(tx, ty) || 1;
        const speed = CFG.speed * (0.55 + 0.45 * reach);
        return { vx: (tx / d) * speed, vy: (ty / d) * speed, power: 0.5 + 0.5 * reach };
    }

    update() {
        this.view.rotation = this.body.angle;
    }
}
