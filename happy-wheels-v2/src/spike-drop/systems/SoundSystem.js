import { SOUNDS } from '../config/soundConfig.js';
import { synthesize } from './soundSynth.js';

/** 効果音。Phaser Sound で鳴らす */
export default class SoundSystem {
    /** ファイルがない効果音を仮の音で埋める（BootScene で 1 回だけ呼ぶ） */
    static prepare(game) {
        const { context } = game.sound;
        if (!context) return; // Web Audio が使えない環境では、置かれたファイルだけ鳴らす
        for (const key of Object.keys(SOUNDS)) {
            if (!game.cache.audio.exists(key)) game.cache.audio.add(key, synthesize(context, key));
        }
    }

    constructor(game) {
        this.game = game;
        this.last = {};
    }

    play(key, { rate = 1 } = {}) {
        const { sound, cache } = this.game;
        // ロック中（まだ画面に触れていない）に鳴らすと、解除時にまとめて鳴ってしまう
        if (sound.mute || sound.locked || !cache.audio.exists(key)) return;
        const { volume, gap } = SOUNDS[key];
        const now = performance.now();
        if (now - (this.last[key] ?? -Infinity) < gap) return;
        this.last[key] = now;
        sound.play(key, { volume, rate });
    }
}
