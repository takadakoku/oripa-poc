import { GIMMICKS, PHYSICS } from '../config/gameConfig.js';

const CFG = GIMMICKS.bomb;

/** 近づくと点火し、少し遅れて爆発する。当たり判定は無く、距離だけで判定する */
export default class BombTrap {
    constructor(scene, x, y) {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.fuse = null; // 点火してから爆発するまでの残り(ms)
        this.lamp = scene.add.image(x, y, 'glow').setDisplaySize(110, 110).setTint(0xff3018).setBlendMode('ADD').setAlpha(0.2).setDepth(19);
        this.mount = scene.add.image(x, y + 22, 'bracket').setDisplaySize(50, 28).setDepth(17);
        this.view = scene.add.image(x, y, 'bomb').setDisplaySize(CFG.size, CFG.size).setDepth(20);
    }

    step(hero) {
        if (this.done || !hero) return;
        if (this.fuse === null) {
            if (Math.hypot(hero.x - this.x, hero.y - this.y) < CFG.trigger) this.fuse = CFG.fuse;
            return;
        }
        this.fuse -= PHYSICS.step;
        if (this.fuse <= 0) this.explode(hero);
    }

    explode(hero) {
        this.done = true;
        for (const v of [this.lamp, this.mount, this.view]) v.destroy();
        const dx = hero.x - this.x;
        const dy = hero.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        const hit = d < CFG.radius;
        this.scene.explosion(this.x, this.y);
        if (!hit) return;
        const power = 1 - 0.5 * (d / CFG.radius);
        // 上か横へ飛ばす（下にいるときは横）
        const side = Math.abs(dx) > 8 ? Math.sign(dx) : Math.random() < 0.5 ? -1 : 1;
        const vx = dy < 0 ? (dx / d) * 0.8 + side * 0.25 : side;
        const vy = dy < 0 ? -0.8 : -0.15;
        this.scene.strike(this, { part: hero.torso, x: hero.x, y: hero.y, nx: dx / d, ny: Math.min(dy / d, -0.2) }, {
            vx: vx * CFG.speed * power, vy: vy * CFG.speed * power, power,
        });
    }

    update(time) {
        if (this.done) return;
        const lit = this.fuse !== null;
        this.lamp.setAlpha(lit ? (Math.floor(time / 45) % 2 ? 1 : 0.3) : 0.25 + Math.sin(time / 200) * 0.15);
        const size = CFG.size * (lit ? 1.15 : 1);
        this.view.setDisplaySize(size, size);
    }
}
