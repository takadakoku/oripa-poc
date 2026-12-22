import '@fontsource/bangers';
import './styles/fall-game.css';

import Phaser from 'phaser';
import { VIEW, LIMITS } from './config/gameConfig.js';
import { RARITIES, SAMPLE_CARDS } from './config/rarities.js';
import BootScene from './scenes/BootScene.js';
import GameScene from './scenes/GameScene.js';
import Hud from './ui/Hud.js';
import ResultScreen, { cardImageUrl } from './ui/ResultScreen.js';
import { scoreAt } from './config/score.js';

const TEMPLATE = `
<div class="fall__stage">
    <div class="fall__canvas"></div>
    <div class="fall__hud" aria-hidden="true"></div>
    <button class="fall__skip" type="button">SKIP</button>
    <div class="fall__start">
        <p class="fall__title">トゲトゲ<br>フォール</p>
        <button class="fall__btn" type="button">START</button>
    </div>
    <div class="fall__result"></div>
</div>`;

/**
 * 落下演出コンポーネント。渡した要素の中だけで完結し、親要素の大きさに合わせて表示する。
 *
 *   const game = new FallGame(element, { rarity: 'SSR', card, onComplete });
 *   game.start();
 *
 * 当選結果（rarity / card）は必ず外から渡す。ゲームはそれを演出するだけで、結果を決めない。
 *
 * state: loading → idle → playing → revealing（結果画面の演出中）→ finished
 */
export default class FallGame {
    /**
     * @param {HTMLElement} parent
     * @param {object} config
     * @param {string} config.rarity N / R / SR / SSR / UR
     * @param {{name:string,image:string,result:string}} [config.card] 省略時は仮カード
     * @param {(state:string)=>void} [config.onStateChange]
     * @param {(info:{rarity:string,card:object,reason:string,time:number,depth:number,score:number})=>void} [config.onComplete]
     *        結果画面の演出が終わったとき。reason: gameover / goal / timeout / out / skip / watchdog
     * @param {()=>void} [config.onClose] 「結果画面を閉じる」が押されたとき
     */
    constructor(parent, config) {
        this.setResult(config);
        this.onStateChange = config.onStateChange;
        this.onComplete = config.onComplete;
        this.onClose = config.onClose;
        this.state = 'loading';

        this.root = document.createElement('div');
        this.root.className = 'fall';
        this.root.innerHTML = TEMPLATE;
        parent.appendChild(this.root);
        const $ = (s) => this.root.querySelector(s);
        this.stage = $('.fall__stage');
        this.hud = new Hud($('.fall__hud'));
        this.result = new ResultScreen($('.fall__result'), { onReplay: () => this.replay(), onClose: () => this.close() });
        $('.fall__start .fall__btn').addEventListener('click', () => this.start());
        $('.fall__skip').addEventListener('click', () => this.skip());

        this.setState('loading');
        this.boot($('.fall__canvas'));
    }

    async boot(canvasParent) {
        // 仮素材の文字に使うフォントを待つ（読めなくても先へ進む）
        await Promise.race([
            document.fonts.load('20px Bangers').catch(() => {}),
            new Promise((r) => setTimeout(r, 1500)),
        ]);
        if (this.destroyed) return;

        this.fit();
        this.game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: canvasParent,
            width: this.size.width,
            height: this.size.height,
            backgroundColor: '#4a5254',
            scale: { mode: Phaser.Scale.NONE },
            render: { antialias: true, powerPreference: 'high-performance' },
            fps: { smoothStep: false },
            input: { mouse: false, touch: false, keyboard: false, gamepad: false },
            audio: { noAudio: true },
            banner: false,
            scene: [BootScene, GameScene],
        });
        this.game.events.once('fall:ready', () => {
            this.runScene(false);
            this.setState('idle');
        });
        this.resizeObserver = new ResizeObserver(() => this.fit());
        this.resizeObserver.observe(this.root);
    }

    // --- 操作 ---------------------------------------------------------------

    /** 開始。引数を渡すと当選結果を差し替えてから始める */
    start(result) {
        if (this.state !== 'idle' && this.state !== 'finished') return;
        if (result) this.setResult(result);
        this.result.reset();
        this.hud.reset();
        this.outcome = null;
        this.runScene(true);
        this.setState('playing');
        this.startWatchdog();
    }

    /** 同じ結果でもう一度 */
    replay() {
        this.start();
    }

    /** 結果画面を閉じて開始画面に戻る */
    close() {
        if (this.state !== 'finished') return;
        this.result.reset();
        this.runScene(false);
        this.setState('idle');
        this.onClose?.();
    }

    /** 落下中なら結果画面へ、結果画面の演出中なら最後まで飛ばす */
    skip() {
        if (this.state === 'playing') this.showResult('skip', 0);
        else if (this.state === 'revealing') this.result.finish();
    }

    /** 次の start() で使う当選結果 */
    setResult({ rarity, card }) {
        // 未知のランクを別ランクとして見せると結果の誤表示になるため、必ずエラーにする
        if (!Object.hasOwn(RARITIES, rarity)) throw new Error(`未定義のレアリティです: ${rarity}`);
        this.rarity = rarity;
        this.card = card ?? SAMPLE_CARDS[rarity];
        // 結果画面でカードだけ遅れて出ないよう、先に読み込んでおく
        this.preload = new Image();
        this.preload.src = cardImageUrl(this.card);
        if (this.state === 'idle') this.runScene(false);
    }

    destroy() {
        this.destroyed = true;
        clearInterval(this.watchdog);
        this.resizeObserver?.disconnect();
        this.result.reset();
        this.hud.reset();
        this.game?.destroy(true);
        this.root.remove();
    }

    // --- 内部 ---------------------------------------------------------------

    setState(state) {
        this.state = state;
        this.root.dataset.state = state;
        this.onStateChange?.(state);
    }

    runScene(playing) {
        this.game.scene.start('GameScene', {
            rarity: this.rarity,
            playing,
            onProgress: (depth) => this.hud.update(depth),
            onCombo: (count) => this.hud.showCombo(count),
            onEnd: (reason, time) => this.showResult(reason, time),
        });
    }

    /** 深度とスコアは当選結果で決まる値にする（途中で飛ばしても、到達した場合と同じになる） */
    setOutcome(reason, time) {
        clearInterval(this.watchdog);
        const { depth } = RARITIES[this.rarity].end;
        this.outcome = { reason, time, depth, score: scoreAt(depth) };
    }

    /** スコアと当選カードを同時に見せる。操作は待たない */
    showResult(reason, time) {
        if (this.state !== 'playing') return;
        this.setOutcome(reason, time);
        this.setState('revealing');
        const { rarity, card, outcome } = this;
        this.result.play({ rarity, card, score: outcome.score, config: RARITIES[rarity] }, {
            onCovered: () => this.game.scene.stop('GameScene'), // 隠れたら物理と描画を止める
            onDone: () => {
                this.setState('finished');
                this.onComplete?.({ rarity, card, ...outcome });
            },
        });
    }

    /** ゲーム側が止まっても結果画面までは必ず進める（非表示のタブにいる間は数えない） */
    startWatchdog() {
        clearInterval(this.watchdog);
        let elapsed = 0;
        this.watchdog = setInterval(() => {
            if (!document.hidden) elapsed += 1000;
            if (elapsed >= LIMITS.watchdog) this.showResult('watchdog', elapsed);
        }, 1000);
    }

    /** 親要素に収まる最大の大きさにする。縦長の画面では 9:16 より縦に広げて余白をなくす */
    fit() {
        const { width: w, height: h } = this.root.getBoundingClientRect();
        if (!w || !h) {
            this.size ??= { width: VIEW.width, height: VIEW.minHeight };
            return;
        }
        const vh = Math.min(VIEW.maxHeight, Math.max(VIEW.minHeight, Math.round((VIEW.width * h) / w)));
        const scale = Math.min(w / VIEW.width, h / vh);
        this.stage.style.width = `${VIEW.width * scale}px`;
        this.stage.style.height = `${vh * scale}px`;

        // 高 DPI でもぼやけず、描画負荷が上がりすぎない範囲の解像度
        const res = Math.min(2, Math.max(1, scale * window.devicePixelRatio));
        const size = { width: Math.round(VIEW.width * res), height: Math.round(vh * res) };
        if (size.width === this.size?.width && size.height === this.size?.height) return;
        this.size = size;
        this.game?.scale.resize(size.width, size.height);
    }
}
