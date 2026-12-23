import Phaser from 'phaser';
import { CHARACTERS } from './characters.js';
import { canEquip, canPremium, EQUIPMENT, pickCast, PREMIUM } from './equipment.js';
import GameScene from './scenes/GameScene.js';
import UIScene from './scenes/UIScene.js';
import { ZONES } from './zones.js';

/**
 * オリパ開封演出。渡した要素の大きさに合わせて表示する（要素には高さが必要）。
 *
 *   const drop = new VerticalDrop(element, { card: { name: 'カード名', image: '/card.png' } });
 *
 * card       { name, image, ... }（必須。image を省略するか読み込めなければ、仮のカードを描く）
 * zone       どの色まで落ちて終わるか。white / blue / yellow / green / red / gold（card.zone でも指定できる。省略するとランダム）
 * seed       ステージの種（省略するとランダム）
 * equipment  none / bicycle / wheelchair / full_armor / underwear / stilts / parachute（card.equipment でも指定できる。省略するとランダム）
 * premium    true でレインボー発光の演出（card.premium でも指定できる。省略すると緑より深いときにたまに出る）
 * onReveal({ card, zone, equipment, premium })  カードが出た瞬間 / onFinish(同じ)  公開演出の終わり
 */
export default class VerticalDrop {
    constructor(element, options) {
        this.setOptions(options);
        this.element = element;
        this.game = new Phaser.Game({
            type: Phaser.AUTO,
            parent: element,
            backgroundColor: '#bfd3dc',
            // 画面の解像度（最大 2 倍）で描き、CSS の大きさに縮めて見せる
            scale: { mode: Phaser.Scale.NONE, ...this.measure() },
            banner: false,
        });
        this.game.events.once('ready', () => {
            // 後に足したものほど手前に出る
            this.game.scene.add('GameScene', GameScene);
            this.game.scene.add('UIScene', UIScene);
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

    /** 最初から演出する。options を渡すと、次のカードなどに差し替える。省略すると同じ結果をもう一度見せる */
    play(options) {
        if (options) this.setOptions(options);
        if (!this.ready) return;
        this.game.scene.stop('UIScene');
        this.game.scene.start('GameScene', { host: this, run: this.newRun() });
    }

    newRun() {
        const { card, character, seed } = this.options;
        const { zone, equipment, premium, end: k } = this.cast;
        const n = seed ?? Math.floor(Math.random() * 2 ** 31);
        const [from, to] = ZONES[zone].end;
        const low = premium ? Math.min(to, Math.max(from, PREMIUM.minEnd)) : from;
        const end = low + (to - low) * k;
        const config = { ...ZONES[zone], end, touch: end - ZONES[zone].lead };
        return { card, seed: n, character: character ?? CHARACTERS[n % CHARACTERS.length], config, zone, equipment, premium };
    }

    /** 落下を省略して、すぐにカードを公開する。公開した後は何もしない */
    skip() {
        const scene = this.ready && this.game.scene.getScene('GameScene');
        if (scene?.hero && this.game.scene.isActive('UIScene')) scene.skip();
    }

    /** 間違った指定に気づけるよう、不正な値はエラーにする */
    setOptions(options) {
        const next = { ...this.options, ...options };
        const { card, character } = next;
        if (!card) throw new Error('card を指定してください');
        if (character && !CHARACTERS.includes(character)) throw new Error(`未定義のキャラクターです: ${character}`);
        const zone = next.zone ?? card.zone;
        const equipment = next.equipment ?? card.equipment;
        const premium = next.premium ?? card.premium;
        if (zone && !Object.hasOwn(ZONES, zone)) throw new Error(`未定義の色です: ${zone}`);
        if (equipment && !Object.hasOwn(EQUIPMENT, equipment)) throw new Error(`未定義の装備です: ${equipment}`);
        if (zone && equipment && !canEquip(equipment, zone)) throw new Error(`${zone} では使えない装備です: ${equipment}`);
        if (zone && premium && !canPremium(zone)) throw new Error(`${zone} ではプレミアム演出を使えません`);
        this.options = next;
        // ここで一度だけ決めて、もう一度見せるときも同じものを使う
        this.cast = pickCast({ zone, equipment, premium }, next.seed ?? Math.floor(Math.random() * 2 ** 31));
    }

    destroy() {
        this.observer?.disconnect();
        this.game.destroy(true);
    }
}
