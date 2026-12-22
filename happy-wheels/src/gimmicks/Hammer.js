import { GIMMICKS, PHYSICS } from '../config/gameConfig.js';
import { CATEGORY } from '../objects/Ragdoll.js';

const CFG = GIMMICKS.hammer;

/** 巨大ハンマー。ゆっくり上がり、一気に振り下ろす */
export default class Hammer {
    constructor(scene, x, y) {
        this.Body = scene.matter.body;
        this.top = y - CFG.travel / 2;
        this.time = Math.random() * CFG.period;
        this.body = scene.matter.add.rectangle(x, this.top, CFG.w, CFG.h, {
            isStatic: true, label: 'gimmick', friction: 0.02, collisionFilter: { category: CATEGORY.spike },
        });
        this.body.plugin.gimmick = this;
        // 柄と、それを支える奥の梁（当たり判定なし）
        const beamY = this.top - CFG.h / 2 - 26;
        this.beamY = beamY;
        this.rod = scene.add.image(x, beamY, 'hammer_rod').setOrigin(0.5, 0).setDepth(17);
        scene.add.image(x, beamY, 'bracket').setDisplaySize(96, 44).setDepth(18);
        this.view = scene.add.image(x, this.top, 'hammer').setDisplaySize(CFG.w, CFG.h).setDepth(20);
    }

    step() {
        this.time = (this.time + PHYSICS.step) % CFG.period;
        const p = this.time / CFG.period;
        this.slamming = p >= 0.6 && p < 0.72;
        let drop; // 0 = 上端、1 = 下端
        if (p < 0.5) drop = 1 - Math.sin((p / 0.5) * Math.PI / 2);
        else if (p < 0.6) drop = 0;
        else if (this.slamming) drop = ((p - 0.6) / 0.12) ** 2;
        else drop = 1;
        this.Body.setPosition(this.body, { x: this.body.position.x, y: this.top + drop * CFG.travel });
    }

    strike({ x, hero }) {
        const { position } = this.body;
        const dir = Math.sign(hero.x - position.x || x - position.x) || 1;
        const below = hero.y > position.y;
        return { vx: dir * CFG.speed, vy: below ? CFG.speed * 0.6 : -CFG.speed * 0.45, power: this.slamming ? 1 : 0.8 };
    }

    update() {
        const { y } = this.body.position;
        this.view.y = y;
        this.rod.setDisplaySize(18, Math.max(1, y - this.beamY));
    }
}
