import Phaser from 'phaser';
import { LAYER } from '../config/gameConfig.js';

/**
 * 放物線（2次ベジェ）で飛ぶ投射物。特殊攻撃のミサイル・空爆、グレネードに使う。
 *
 * @param {object} o
 * @param {'missile'|'grenade'} o.texture
 * @param {{x,y}} o.from       発射位置
 * @param {{x,y}} o.control    制御点（弧の頂点側）
 * @param {() => {x,y}} o.to   着弾位置（動く対象を追えるよう関数で渡す）
 * @param {number} o.duration  飛行時間(ms)
 * @param {number} o.size      表示の長さ(px)。着弾に向かって endScale 倍になる
 * @param {Function} o.onArrive
 */
export default class Missile {
    constructor(scene, o) {
        this.scene = scene;
        this.o = { size: 26, endScale: 0.6, spin: 0, trail: true, ...o };
        this.t = 0;
        this.done = false;
        this.sprite = scene.add.image(o.from.x, o.from.y, o.texture).setDepth(LAYER.bullets - 1);
        this.trailTimer = 0;
    }

    point(k) {
        const { from, control } = this.o;
        const to = this.o.to();
        const u = 1 - k;
        return {
            x: u * u * from.x + 2 * u * k * control.x + k * k * to.x,
            y: u * u * from.y + 2 * u * k * control.y + k * k * to.y,
        };
    }

    update(dt) {
        if (this.done) return;
        this.t += dt * 1000;
        const k = Math.min(1, this.t / this.o.duration);
        const p = this.point(k);
        const ahead = this.point(Math.min(1, k + 0.02));
        const s = this.sprite;
        const len = this.o.size * Phaser.Math.Linear(1, this.o.endScale, k);
        s.setPosition(p.x, p.y);
        s.setScale(len / s.frame.height);
        if (this.o.spin) s.rotation += this.o.spin * dt;
        else s.setRotation(Math.atan2(ahead.y - p.y, ahead.x - p.x) + Math.PI / 2);

        // 煙の尾
        if (this.o.trail) {
            this.trailTimer -= dt;
            if (this.trailTimer <= 0) {
                this.trailTimer = 0.025;
                this.scene.fx.particles.burst('smoke', p.x, p.y, 1, 0.35);
                this.scene.fx.particles.burst('spark', p.x, p.y, 1, 0.35);
            }
        }

        if (k >= 1) {
            this.done = true;
            s.destroy();
            this.o.onArrive?.(p);
        }
    }
}
