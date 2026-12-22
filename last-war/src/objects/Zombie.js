import Phaser from 'phaser';
import { ACTORS, project, fogAlpha, depthFromZ } from '../config/gameConfig.js';

const CFG = ACTORS.zombie;

/**
 * 雑魚ゾンビ。奥から手前へ歩いてくる。
 */
export default class Zombie {
    constructor(scene, { X, z }) {
        this.scene = scene;
        this.X = X;
        this.z = z;
        this.alive = true;
        this.hp = Phaser.Math.Between(CFG.hp[0], CFG.hp[1]);
        this.speed = Phaser.Math.FloatBetween(CFG.speed[0], CFG.speed[1]);
        this.minZ = CFG.minZ + Math.random() * 0.6;
        this.flashTime = 0;
        this.fadeIn = 0;
        this.seed = Math.random() * 10;
        this.heightMul = Phaser.Math.FloatBetween(0.92, 1.08);

        const key = Phaser.Utils.Array.GetRandom(CFG.textures);
        this.sprite = scene.add.sprite(0, 0, key).setOrigin(0.5, 1);
        this.sprite.play({ key: `${key}-walk`, startFrame: Phaser.Math.Between(0, 3) });
        this.sprite.anims.timeScale = Phaser.Math.FloatBetween(0.8, 1.2);
        this.update(0, 0);
    }

    get scale() {
        return 1 / this.z;
    }

    aimPoint() {
        const s = this.sprite;
        return { x: s.x, y: s.y - s.displayHeight * CFG.hitV, s: this.scale, footY: s.y };
    }

    /** 被弾。lethal が false の間は倒れない */
    hit(damage, lethal) {
        if (!this.alive) return false;
        this.flashTime = 0.07;
        this.sprite.setTintFill(0xffffff);
        this.z = Math.min(this.z + 0.012, 30);
        this.hp -= damage;
        if (lethal && this.hp <= 0) {
            this.die();
            return true;
        }
        return false;
    }

    /** @param {false|true|'medium'|'big'} big 爆発させるか（文字列なら爆発の規模） */
    die(big = false) {
        if (!this.alive) return;
        this.alive = false;
        const p = this.aimPoint();
        if (big) {
            this.scene.fx.explosion.explode(p.x, p.y, p.s, typeof big === 'string' ? big : 'medium');
        } else {
            this.scene.fx.explosion.splat(p.x, p.y, p.s);
        }
        this.scene.onEnemyKilled?.(this);

        this.sprite.anims.stop();
        this.sprite.clearTint();
        this.sprite.setTint(big ? 0x3a1a10 : 0x8a3030);
        this.scene.tweens.add({
            targets: this.sprite,
            scaleY: this.sprite.scaleY * 0.15,
            scaleX: this.sprite.scaleX * 1.3,
            alpha: 0,
            duration: big ? 200 : 320,
            ease: 'Quad.easeIn',
            onComplete: () => this.destroy(),
        });
    }

    destroy() {
        this.dead = true;
        this.sprite.destroy();
    }

    update(dt, time) {
        if (!this.alive) return;
        if (this.z > this.minZ) this.z = Math.max(this.minZ, this.z - this.speed * dt);
        this.fadeIn = Math.min(1, this.fadeIn + dt * 2.5);

        const sway = Math.sin(time * 0.003 + this.seed) * 0.05;
        const p = project(this.X + sway, this.z);
        const h = CFG.height * this.heightMul * p.s;
        this.sprite.setPosition(p.x, p.y);
        this.sprite.setScale(h / this.sprite.frame.height);
        this.sprite.setDepth(depthFromZ(this.z));
        this.sprite.setAlpha(fogAlpha(this.z) * this.fadeIn);

        if (this.flashTime > 0) {
            this.flashTime -= dt;
            if (this.flashTime <= 0) this.sprite.clearTint();
        }
    }
}
