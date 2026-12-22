import Phaser from 'phaser';
import { LAYER } from '../config/gameConfig.js';

const TRACER_LENGTH = 26;

/**
 * 弾丸（曳光弾）。オブジェクトプールで使い回す。
 * 目標へホーミングし、到着時に命中 or 地面へ着弾させる。
 */
export default class BulletPool {
    constructor(scene, size = 80) {
        this.scene = scene;
        this.active = [];
        this.free = [];
        for (let i = 0; i < size; i++) {
            const sprite = scene.add.image(0, 0, 'bullet')
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(LAYER.bullets)
                .setVisible(false);
            this.free.push({ sprite });
        }
    }

    /**
     * @param {{x:number,y:number}} from 発射位置
     * @param {object} target aimPoint() / hit() を持つ対象
     * @param {object} opt { hit: 命中させるか, lethal: 倒せるか, damage, heavy }
     */
    fire(from, target, opt = {}) {
        const b = this.free.pop();
        if (!b) return;
        const aim = target.aimPoint();
        const spreadX = (aim.w ?? 22 * aim.s * 4) * 0.3;
        b.from = from;
        b.target = target;
        b.opt = opt;
        b.ox = Phaser.Math.FloatBetween(-spreadX, spreadX);
        b.oy = Phaser.Math.FloatBetween(-8, 8) * aim.s * 3;
        // 外れ弾は対象の足元付近へ
        b.missX = Phaser.Math.FloatBetween(-40, 40) * aim.s * 3;
        b.missY = Phaser.Math.FloatBetween(-10, 6) * aim.s * 3;
        const dist = Phaser.Math.Distance.Between(from.x, from.y, aim.x, aim.y);
        b.duration = (70 + dist * 0.32) / 1000;
        b.t = 0;
        b.last = { x: aim.x, y: aim.y, s: aim.s };
        b.sprite.setVisible(true).setPosition(from.x, from.y).setAlpha(1);
        this.active.push(b);
    }

    update(dt) {
        for (let i = this.active.length - 1; i >= 0; i--) {
            const b = this.active[i];
            b.t += dt;
            const k = Math.min(1, b.t / b.duration);

            if (b.target.alive) {
                const a = b.target.aimPoint();
                b.last = b.opt.hit
                    ? { x: a.x + b.ox, y: a.y + b.oy, s: a.s }
                    : { x: a.x + b.missX, y: a.footY + b.missY, s: a.s };
            }
            const end = b.last;
            const x = Phaser.Math.Linear(b.from.x, end.x, k);
            const y = Phaser.Math.Linear(b.from.y, end.y, k);
            const dx = end.x - b.from.x;
            const dy = end.y - b.from.y;
            const len = TRACER_LENGTH * Phaser.Math.Linear(1, Math.max(0.35, end.s * 2.2), k) * (b.opt.heavy ? 1.5 : 1);
            const sp = b.sprite;
            sp.setPosition(x, y);
            sp.setRotation(Math.atan2(dy, dx) + Math.PI / 2);
            sp.setScale((len / sp.frame.height) * (b.opt.heavy ? 1.8 : 1), len / sp.frame.height);

            if (k >= 1) {
                this.arrive(b);
                sp.setVisible(false);
                this.active.splice(i, 1);
                this.free.push(b);
            }
        }
    }

    arrive(b) {
        const fx = this.scene.fx;
        const p = b.last;
        if (b.opt.hit && b.target.alive) {
            b.target.hit(b.opt.damage ?? 1, b.opt.lethal);
            fx.explosion.impact(p.x, p.y, p.s, b.opt.heavy);
            if (b.opt.showDamage) fx.explosion.damageNumber(p.x, p.y, b.opt.heavy);
        } else {
            fx.explosion.ricochet(p.x, p.y, p.s);
        }
    }

    clear() {
        this.active.forEach((b) => {
            b.sprite.setVisible(false);
            this.free.push(b);
        });
        this.active = [];
    }
}
