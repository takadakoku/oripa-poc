import Phaser from 'phaser';
import { ACTORS, project, depthFromZ } from '../config/gameConfig.js';

const CFG = ACTORS.soldier;

/**
 * プレイヤー側の兵士。画面下部の定位置で前進モーションを続け、自動で射撃する。
 */
export default class Soldier {
    constructor(scene, X, z) {
        this.scene = scene;
        this.X = X;
        this.homeZ = z;
        this.z = z;
        this.recoil = 0;
        this.flashTime = 0;
        this.cooldown = Phaser.Math.Between(0, 400);
        this.wobbleSeed = Math.random() * Math.PI * 2;

        this.sprite = scene.add.sprite(0, 0, CFG.texture).setOrigin(0.5, 1).setVisible(false);
        this.sprite.play({ key: `${CFG.texture}-walk`, startFrame: Phaser.Math.Between(0, 3) });
        this.muzzle = scene.add.image(0, 0, 'muzzle').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    }

    /** 画面下から駆け込んでくる */
    appear(delay = 0, instant = false) {
        this.sprite.setVisible(true);
        if (instant) {
            this.z = this.homeZ;
            return;
        }
        this.z = 0.62;
        this.scene.tweens.add({
            targets: this,
            z: this.homeZ,
            delay,
            duration: 650,
            ease: 'Back.easeOut',
            easeParams: [1.2],
        });
    }

    get visible() {
        return this.sprite.visible;
    }

    muzzlePoint() {
        const s = this.sprite;
        return {
            x: s.x + (CFG.muzzle.u - 0.5) * s.displayWidth,
            y: s.y - (1 - CFG.muzzle.v) * s.displayHeight,
        };
    }

    fire() {
        this.recoil = 2.4;
        this.flashTime = 0.05;
        this.muzzle.setVisible(true).setRotation(Math.random() * Math.PI).setScale(0.45 + Math.random() * 0.25);
    }

    update(dt, time) {
        const wobble = Math.sin(time * 0.004 + this.wobbleSeed) * 0.012;
        const p = project(this.X + wobble, this.z);
        const h = CFG.height * p.s;
        this.sprite.setPosition(p.x, p.y + this.recoil);
        this.sprite.setScale(h / this.sprite.frame.height);
        this.sprite.setDepth(depthFromZ(this.z));

        this.recoil = Math.max(0, this.recoil - dt * 30);
        if (this.flashTime > 0) {
            this.flashTime -= dt;
            const m = this.muzzlePoint();
            this.muzzle.setPosition(m.x, m.y - 2).setDepth(this.sprite.depth + 1);
            if (this.flashTime <= 0) this.muzzle.setVisible(false);
        }
    }
}
