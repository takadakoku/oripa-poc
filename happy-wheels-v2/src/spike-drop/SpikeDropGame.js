import '@fontsource/luckiest-guy/latin-400.css';
import './spike-drop.css';

import Phaser from 'phaser';
import { VIEW } from './config/gameConfig.js';
import { RARITIES } from './config/rarityConfig.js';
import { CHARACTERS } from './config/characterConfig.js';
import BootScene from './scenes/BootScene.js';
import GameScene from './scenes/GameScene.js';
import ResultScene from './scenes/ResultScene.js';
import GameState from './systems/GameState.js';
import SoundSystem from './systems/SoundSystem.js';
import { createPlaceholder, loadCardTexture, PLACEHOLDER_KEY } from './systems/cardTexture.js';

const TEMPLATE = `
<div class="spike-drop__canvas"></div>
<div class="spike-drop__title">
    <p class="spike-drop__logo">SPIKE<br>DROP</p>
    <button class="spike-drop__btn spike-drop__btn--main" type="button" data-act="start">START</button>
</div>
<p class="spike-drop__who"></p>
<button class="spike-drop__btn spike-drop__sound" type="button" data-act="sound"></button>
<button class="spike-drop__btn spike-drop__skip" type="button" data-act="skip">スキップ</button>
<div class="spike-drop__end">
    <button class="spike-drop__btn" type="button" data-act="replay">もう一度見る</button>
    <button class="spike-drop__btn" type="button" data-act="reset">最初に戻る</button>
</div>`;

/**
 * SPIKE DROP オリパ開封演出。渡した要素の中だけで完結し、その大きさに合わせて表示する。
 *
 *   const game = new SpikeDropGame(container, { rarity: 'SSR', card, character: 'random', soundEnabled: true });
 *   game.start();
 *
 * 当選結果（rarity / card）は必ず外から渡す。ゲームはそれを演出するだけで、抽選はしない。
 */
export default class SpikeDropGame {
    /**
     * @param {HTMLElement} container 大きさ（高さ）を持つ要素
     * @param {object} options
     * @param {string} options.rarity N / R / SR / SSR / UR
     * @param {{id:*, name:string, image:string, rarity:string}} options.card
     * @param {string} [options.character] bicycle / wheelchair / segway / skateboard / random
     * @param {boolean} [options.soundEnabled]
     * @param {(state:string, prev:string)=>void} [options.onStateChange]
     * @param {(result:{card:object, rarity:string})=>void} [options.onReveal] カードが出現した瞬間
     * @param {(result:{card:object, rarity:string, character:string, skipped:boolean})=>void} [options.onFinish] 公開演出の終わり
     */
    constructor(container, options) {
        this.options = { character: 'random', soundEnabled: true };
        this.setOptions(options);
        this.pickRun();

        this.root = document.createElement('div');
        this.root.className = 'spike-drop';
        this.root.innerHTML = TEMPLATE;
        container.appendChild(this.root);
        const $ = (s) => this.root.querySelector(s);
        this.who = $('.spike-drop__who');
        this.soundButton = $('.spike-drop__sound');
        this.root.addEventListener('click', (e) => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'sound') this.setSound(!this.options.soundEnabled);
            else if (act) this[act]();
        });

        this.state = new GameState((next, prev) => this.onState(next, prev));
        this.root.dataset.state = this.state.value;
        this.showSound();
        this.boot($('.spike-drop__canvas'));
    }

    async boot(parent) {
        // 擬音に使うフォントを待つ（読めなくても先へ進む）
        await Promise.race([
            document.fonts.load('20px "Luckiest Guy"').catch(() => {}),
            new Promise((r) => setTimeout(r, 1500)),
        ]);
        if (this.destroyed) return;
        const { width, height } = this.measure();
        this.game = new Phaser.Game({
            type: Phaser.AUTO,
            parent,
            width,
            height,
            backgroundColor: '#8c5f3a',
            scale: { mode: Phaser.Scale.NONE },
            render: { antialias: true, powerPreference: 'high-performance' },
            fps: { smoothStep: false },
            input: { mouse: false, touch: false, keyboard: false, gamepad: false },
            banner: false,
            scene: [BootScene, GameScene, ResultScene],
        });
        this.game.events.once('spike-drop:booted', () => {
            this.booted = true;
            this.sound = new SoundSystem(this.game);
            this.game.sound.mute = !this.options.soundEnabled;
            createPlaceholder(this.game);
            this.loadCard();
            this.prepare();
        });
        this.resizeObserver = new ResizeObserver(() => {
            const size = this.measure();
            const { scale } = this.game;
            if (this.booted && (size.width !== scale.width || size.height !== scale.height)) scale.resize(size.width, size.height);
        });
        this.resizeObserver.observe(this.root);
    }

    // --- 公開 API ---------------------------------------------------------------

    /** 演出開始。準備中に呼んでもよい（準備ができしだい始まる） */
    start() {
        if (!this.state.is('READY')) return;
        this.request('start');
    }

    /** 落下を省略してカードを公開する。公開演出の途中なら最後まで飛ばす */
    skip() {
        if (this.state.is('CARD_REVEAL')) this.game.scene.getScene('ResultScene').complete();
        else if (!this.state.is('FINISHED')) this.request('skip');
    }

    /** 同じ結果（カード・レアリティ・キャラクター）でもう一度。抽選も選び直しもしない */
    replay() {
        this.pending = 'start';
        this.prepare();
    }

    /** 初期状態に戻す。options を渡すと、次に見せる当選結果などを差し替える。キャラクターは選び直す */
    reset(options) {
        if (options) {
            const { card } = this.options;
            this.setOptions(options);
            if (this.options.card !== card) this.loadCard();
        }
        this.pickRun();
        this.pending = null;
        this.prepare();
    }

    setSound(enabled) {
        this.options.soundEnabled = !!enabled;
        if (this.booted) this.game.sound.mute = !enabled;
        this.showSound();
    }

    destroy() {
        if (this.destroyed) return;
        this.destroyed = true;
        this.resizeObserver?.disconnect();
        this.game?.destroy(true);
        this.root.remove();
    }

    // --- 内部 -------------------------------------------------------------------

    /** 間違った内容を当選結果として見せないよう、不正な値は必ずエラーにする */
    setOptions(options) {
        const next = { ...this.options, ...options };
        const { rarity, card, character } = next;
        if (!Object.hasOwn(RARITIES, rarity)) throw new Error(`未定義のレアリティです: ${rarity}`);
        if (!card) throw new Error('card を指定してください');
        if (card.rarity && card.rarity !== rarity) throw new Error(`rarity (${rarity}) と card.rarity (${card.rarity}) が一致していません`);
        if (character !== 'random' && !Object.hasOwn(CHARACTERS, character)) throw new Error(`未定義のキャラクターです: ${character}`);
        this.options = next;
    }

    /** 演出の見た目だけに関わるランダム要素。リプレイでは引き直さない */
    pickRun() {
        const ids = Object.keys(CHARACTERS);
        const { character } = this.options;
        this.run = {
            character: character === 'random' ? ids[Math.floor(Math.random() * ids.length)] : character,
            seed: Math.floor(Math.random() * 2 ** 31),
        };
    }

    loadCard() {
        if (!this.booted) return;
        const { game } = this;
        // 前のカードの画像を片付ける
        this.texture?.then((key) => {
            if (key !== PLACEHOLDER_KEY && !this.destroyed) this.stale = [...(this.stale ?? []), key];
        });
        this.texture = loadCardTexture(game, this.options.card.image);
    }

    /** 落下シーンを最初から作り直す。できあがったら、待っていた操作（start / skip）を行う */
    prepare() {
        this.skipped = false;
        this.scene = null;
        this.state.reset();
        this.who.textContent = `挑戦者：${CHARACTERS[this.run.character].name}`;
        if (!this.booted) return;
        this.game.scene.stop('ResultScene');
        this.game.scene.start('GameScene', {
            ...this.run,
            config: RARITIES[this.options.rarity],
            state: this.state,
            sound: this.sound,
            onReady: (scene) => {
                this.scene = scene;
                this.stale?.splice(0).forEach((key) => this.game.textures.remove(key));
                const { pending } = this;
                this.pending = null;
                if (pending) this.request(pending);
            },
            onReveal: () => this.reveal(),
        });
    }

    request(action) {
        if (!this.scene) {
            this.pending = action;
        } else if (action === 'start') {
            this.scene.begin();
        } else {
            this.skipped = true;
            this.scene.reveal(true);
        }
    }

    reveal() {
        const { card, rarity, onReveal } = this.options;
        this.game.scene.start('ResultScene', {
            card,
            rarity,
            config: RARITIES[rarity].reveal,
            gameover: RARITIES[rarity].result === 'gameover',
            texture: this.texture,
            sound: this.sound,
            onDone: () => this.finish(),
        });
        onReveal?.({ card, rarity });
    }

    finish() {
        if (!this.state.to('FINISHED')) return;
        if (!this.skipped) this.scene.stopPhysics();
        const { card, rarity, onFinish } = this.options;
        onFinish?.({ card, rarity, character: this.run.character, skipped: this.skipped });
    }

    onState(next, prev) {
        this.root.dataset.state = next;
        this.options.onStateChange?.(next, prev);
    }

    showSound() {
        const on = this.options.soundEnabled;
        this.soundButton.textContent = on ? '音 ON' : '音 OFF';
        this.soundButton.setAttribute('aria-pressed', String(on));
    }

    /** 描画サイズ(px)。canvas は CSS で要素いっぱいに広げる */
    measure() {
        const { width, height } = this.root.getBoundingClientRect();
        if (!width || !height) return this.size ?? { width: 540, height: 960 };
        const res = Math.min(VIEW.maxResolution, window.devicePixelRatio || 1);
        this.size = { width: Math.round(width * res), height: Math.round(height * res) };
        return this.size;
    }
}
