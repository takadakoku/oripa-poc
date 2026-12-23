import Phaser from 'phaser';
import { AUDIO, IMAGES } from '../assets/index.js';
import { CHARACTERS } from '../config/characterConfig.js';
import { createCharacterTextures, createWoundTextures } from '../graphics/characterArt.js';
import { createStageTextures } from '../graphics/stageArt.js';
import { createUiTextures } from '../graphics/uiArt.js';
import SoundSystem from '../systems/SoundSystem.js';

/** 素材の準備。assets/ のファイルを読み込み、足りないものはコードで描いた仮素材で埋める */
export default class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload() {
        for (const [key, url] of Object.entries(IMAGES)) this.load.image(key, url);
        for (const [key, url] of Object.entries(AUDIO)) this.load.audio(key, url);
    }

    create() {
        createStageTextures(this);
        createWoundTextures(this);
        createUiTextures(this);
        for (const [id, config] of Object.entries(CHARACTERS)) createCharacterTextures(this, id, config);
        SoundSystem.prepare(this.game);
        this.game.events.emit('spike-drop:booted');
    }
}
