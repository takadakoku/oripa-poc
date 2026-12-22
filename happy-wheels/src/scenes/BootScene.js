import Phaser from 'phaser';
import { ASSETS } from '../config/gameConfig.js';
import { assetUrl } from '../assets/index.js';
import { drawTexture, FX_TEXTURES } from '../graphics/textures.js';

/** 素材の読み込み。ファイルが無い・読めないものは仮素材を描いて補う */
export default class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload() {
        for (const [key, a] of Object.entries(ASSETS)) {
            const url = assetUrl(a.file);
            if (!url) continue;
            if (a.frame) this.load.spritesheet(key, url, { frameWidth: a.frame, frameHeight: a.frame });
            else this.load.image(key, url);
        }
    }

    create() {
        for (const key of [...Object.keys(ASSETS), ...FX_TEXTURES]) {
            if (!this.textures.exists(key)) drawTexture(this, key);
        }
        this.game.events.emit('fall:ready');
    }
}
