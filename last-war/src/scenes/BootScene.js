import Phaser from 'phaser';
import { ASSETS, ACTORS } from '../config/gameConfig.js';
import { assetUrl } from '../assets/index.js';
import { generateMissingTextures } from '../graphics/ProceduralTextures.js';

/**
 * 素材の読み込み・仮素材の生成・アニメーション定義を行う。
 */
export default class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload() {
        Object.entries(ASSETS).forEach(([key, def]) => {
            const url = assetUrl(def.file);
            if (!url) return;
            if (def.frameWidth) {
                this.load.spritesheet(key, url, { frameWidth: def.frameWidth, frameHeight: def.frameHeight });
            } else {
                this.load.image(key, url);
            }
        });
    }

    create() {
        generateMissingTextures(this);
        this.createAnimations();
        this.scene.start('GameScene', { mode: 'idle' });
        this.game.events.emit('boot-complete');
    }

    createAnimations() {
        const walk = (key, fps, frames) => {
            const count = frames ?? ASSETS[key].frames;
            this.anims.create({
                key: `${key}-walk`,
                frames: Array.from({ length: count }, (_, i) => ({ key, frame: i })),
                frameRate: fps,
                repeat: -1,
            });
        };
        walk('soldier', ACTORS.soldier.walkFps);
        ACTORS.zombie.textures.forEach((k) => walk(k, ACTORS.zombie.walkFps));
        walk('boss', ACTORS.boss.walkFps);
    }
}
