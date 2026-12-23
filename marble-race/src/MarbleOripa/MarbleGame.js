import Phaser from 'phaser';
import { mergeConfig } from './config/gameConfig.js';
import MarbleScene from './MarbleScene.js';
import MultiplierManager from './multiplier/MultiplierManager.js';
import { REVEAL_STYLES } from './result/revealStyles.js';

/** オプション機能。有効なものだけが作られ、ゲーム本体は中身を知らない */
const extensions = (config) => [
    config.multiplierConfig?.enabled && MultiplierManager,
].filter(Boolean);

/**
 * オリパ開封演出。渡した要素の大きさに合わせて表示する（要素には高さが必要）。
 *
 *   const game = new MarbleGame(element, { rarity: 'SSR', card: { name: 'カード名', image: '/card.png' } });
 *
 * rarity  N / R / SR / SSR / UR（必須。抽選はしない）
 * card    { name, image, ... }（必須。image を省略するか読み込めなければ、仮のカードを描く）
 * seed    動きの種（省略するとランダム） / config  config/gameConfig.js の一部を上書き
 * onSound(name, detail)      効果音を鳴らすきっかけ: start / spawn / wall / hit / break / crack / bonus / multiplier / goal / reveal
 * onReveal({ rarity, card })  カードが表になった瞬間 / onFinish({ rarity, card })  公開演出の終わり
 */
export default class MarbleGame {
    constructor(element, options) {
        this.setOptions(options);
        this.element = element;
        this.game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: element,
            backgroundColor: '#050505',
            // 画面の解像度（最大 2 倍）で描き、CSS の大きさに縮めて見せる
            scale: { mode: Phaser.Scale.NONE, ...this.measure() },
            audio: { noAudio: true },
            banner: false,
        });
        this.game.events.once('ready', () => {
            this.game.scene.add('MarbleScene', MarbleScene);
            this.ready = true;
            this.observer = new ResizeObserver(() => this.fit());
            this.observer.observe(element);
            this.play();
        });
    }

    measure() {
        const { clientWidth, clientHeight } = this.element;
        const res = Math.min(2, window.devicePixelRatio || 1);
        return { width: Math.max(1, Math.round(clientWidth * res)), height: Math.max(1, Math.round(clientHeight * res)), zoom: 1 / res };
    }

    fit() {
        const { width, height, zoom } = this.measure();
        const { scale } = this.game;
        if (width < 2 || height < 2 || (width === scale.width && height === scale.height && zoom === scale.zoom)) return;
        scale.resize(width, height);
        scale.setZoom(zoom); // 等倍のとき resize だけでは表示サイズが変わらないので、必ず後に呼ぶ
    }

    /** 最初から演出する。options を渡すと次の当選結果などに差し替える */
    play(options) {
        if (options) this.setOptions(options);
        if (this.ready) this.game.scene.start('MarbleScene', { host: this, run: this.newRun() });
    }

    newRun() {
        const { rarity, card, seed } = this.options;
        const repaint = this.repaint; // 設定が変わったら、前の設定で描いた絵を捨てる
        this.repaint = false;
        return { repaint, rarity, card, seed: seed ?? Math.floor(Math.random() * 2 ** 31), config: this.config, extensions: extensions(this.config) };
    }

    /** 間違った内容を当選結果として見せないよう、不正な値はエラーにする */
    setOptions(options) {
        const next = { ...this.options, ...options };
        const { rarity, card } = next;
        if (!Object.hasOwn(REVEAL_STYLES, rarity)) throw new Error(`未定義のレアリティです: ${rarity}`);
        if (!card) throw new Error('card を指定してください');
        if (card.rarity && card.rarity !== rarity) throw new Error(`rarity (${rarity}) と card.rarity (${card.rarity}) が一致していません`);
        this.options = next;
        if (!options.config && this.config) return;
        this.config = mergeConfig(next.config);
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.config.effectConfig.shake = false;
        this.repaint = true;
    }

    notify(name, ...args) {
        this.options[name]?.(...args);
    }

    destroy() {
        this.observer?.disconnect();
        this.game.destroy(true);
    }
}
