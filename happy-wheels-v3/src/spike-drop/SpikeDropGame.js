import './spike-drop.css';

import Phaser from 'phaser';
import { VIEW } from './config/gameConfig.js';
import { RARITIES } from './config/rarityConfig.js';
import { damageConfig } from './config/damageConfig.js';
import { CHARACTERS } from './config/characterConfig.js';
import BootScene from './scenes/BootScene.js';
import GameScene from './scenes/GameScene.js';
import ResultScene from './scenes/ResultScene.js';
import UIScene from './scenes/UIScene.js';
import GameState from './systems/GameState.js';
import SoundSystem from './systems/SoundSystem.js';
import { createPlaceholder, loadCardTexture, PLACEHOLDER_KEY } from './systems/cardTexture.js';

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
        this.root.tabIndex = 0;
        this.root.setAttribute('role', 'application');
        this.root.setAttribute('aria-label', 'SPIKE DROP。Enter で決定、Esc でポーズ、S でスキップ、M で音の切り替え');
        container.appendChild(this.root);
        this.root.addEventListener('keydown', (e) => this.onKey(e));
        // ページがスクロールなどで動いていても、押した位置が合うようにする（Phaser より先に受け取る）
        this.root.addEventListener('pointerdown', () => this.alignInput(), true);
        this.root.addEventListener('pointerenter', () => this.alignInput());

        this.state = new GameState((next, prev) => this.onState(next, prev));
        this.root.dataset.state = this.state.value;
        this.paused = false;
        this.boot(this.root);
    }

    boot(parent) {
        const { width, height } = this.measure();
        this.game = new Phaser.Game({
            type: Phaser.AUTO,
            parent,
            width,
            height,
            backgroundColor: '#26262a',
            scale: { mode: Phaser.Scale.NONE },
            render: { antialias: true, powerPreference: 'high-performance' },
            fps: { smoothStep: false },
            input: {
                // ページのスクロールを妨げない
                mouse: { preventDefaultDown: false, preventDefaultUp: false, preventDefaultMove: false, preventDefaultWheel: false },
                touch: { capture: false },
                keyboard: false,
                gamepad: false,
            },
            banner: false,
            scene: [BootScene, GameScene, ResultScene, UIScene],
        });
        this.game.events.once('spike-drop:booted', () => {
            this.booted = true;
            this.sound = new SoundSystem(this.game);
            this.game.sound.mute = !this.options.soundEnabled;
            createPlaceholder(this.game);
            this.loadCard();
            this.prepare();
            this.game.scene.start('UIScene', { host: this });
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
        else if (!this.state.is('FINISHED')) {
            this.setPaused(false);
            this.request('skip');
        }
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
        if (this.booted) this.game.scene.getScene('UIScene').refresh?.();
    }

    /** 落下からゲームオーバーまでの間だけ、演出を止められる */
    setPaused(on) {
        if (on === this.paused || !this.scene || (on && this.state.is('READY', 'CARD_REVEAL', 'FINISHED'))) return;
        this.paused = on;
        this.game.scene[on ? 'pause' : 'resume']('GameScene');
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

    /** 挑戦者を選べるか。組み込み側がキャラクターを指定しているときは選ばせない */
    get canPick() {
        return this.options.character === 'random';
    }

    /** 見た目だけの選択。当選結果には関わらない */
    pickCharacter(character) {
        this.run = { ...this.run, character };
        this.prepare();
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
        this.paused = false;
        this.scene = null;
        this.state.reset();
        if (!this.booted) return;
        this.game.scene.stop('ResultScene');
        this.game.scene.start('GameScene', {
            ...this.run,
            config: { ...damageConfig.gameOver, ...RARITIES[this.options.rarity], ...damageConfig.rarity[this.options.rarity] },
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
            gameover: damageConfig.rarity[rarity].gameOverEnabled,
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

    onKey(e) {
        const { state } = this;
        const act = {
            Enter: () => {
                if (state.is('READY')) this.start();
                else if (state.is('FINISHED')) this.replay();
                else this.setPaused(false);
            },
            Escape: () => this.setPaused(!this.paused),
            s: () => this.skip(),
            m: () => this.setSound(!this.options.soundEnabled),
        }[e.key];
        if (!act || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        act();
    }

    alignInput() {
        const { scale } = this.game;
        scale.updateBounds();
        const { width, height } = scale.canvasBounds;
        if (width && height) scale.displayScale.set(scale.baseSize.width / width, scale.baseSize.height / height);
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
