import * as THREE from 'three';
import CameraRig from './CameraRig.js';
import { MIN_FPS, QUALITY } from './config.js';
import Effects from './Effects.js';
import Overlay from './Overlay.js';
import { RARITIES } from './rarity.js';
import Sound from './Sound.js';
import Stage, { loadModels } from './Stage.js';
import Story from './Story.js';
import { cardFront } from './textures.js';
import Unboxing from './Unboxing.js';

/**
 * オリパ開封演出（トラック衝突編）。渡した要素の大きさに合わせて表示する（要素には高さが必要）。
 *
 *   const oripa = new LorryOripa(element, { rarity: 'SSR', card: { name: 'カード名', image: '/card.png' }, score: 12000 });
 *
 * rarity   N / R / SR / SSR / UR（card.rarity でも指定できる）
 * card     { name, image, ... }（必須。image を省略するか読み込めなければ、仮のカードを描く）
 * score    数値（省略すると表示しない）
 * seed     崩れ方の種（省略するとランダム。当選結果には影響しない）
 * quality  auto / low / medium / high、volume 0〜1
 * onReveal({ card, rarity, score }) カードが表になった瞬間 / onFinish(同じ) 演出の終わり
 */
export default class LorryOripa {
    constructor(element, options) {
        this.setOptions(options);
        this.element = element;
        this.overlay = new Overlay(element);
        this.sound = new Sound(options.volume);
        this.clock = 0;
        this.ready = this.load().catch((e) => {
            if (this.destroyed) return;
            this.overlay.error('演出を表示できませんでした');
            console.error('[LorryOripa]', e);
        });
    }

    /** 間違った指定に気づけるよう、不正な値はエラーにする */
    setOptions(options) {
        const next = { ...this.options, ...options };
        const { card } = next;
        if (!card?.name) throw new Error('card.name を指定してください');
        // 次の結果を渡したときに、前回のレアリティやスコアが残らないようにする
        if (options?.card) for (const key of ['rarity', 'score']) if (!(key in options)) next[key] = card[key];
        const rarity = next.rarity ?? card.rarity;
        if (!Object.hasOwn(RARITIES, rarity ?? '')) throw new Error(`未定義のレアリティです: ${rarity}`);
        if (card.rarity && card.rarity !== rarity) throw new Error(`rarity と card.rarity が違います: ${rarity} / ${card.rarity}`);
        if (next.score !== undefined && !Number.isFinite(next.score)) throw new Error(`score は数値で指定してください: ${next.score}`);
        if (next.quality && next.quality !== 'auto' && !Object.hasOwn(QUALITY, next.quality)) throw new Error(`未定義の品質です: ${next.quality}`);
        this.options = { ...next, rarity };
    }

    async load() {
        const { quality = 'auto' } = this.options;
        const mobile = matchMedia('(pointer: coarse)').matches;
        const level = quality === 'auto' ? (mobile ? 'medium' : 'high') : quality;
        this.auto = quality === 'auto';
        this.quality = QUALITY[level];
        const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas: this.overlay.canvas, antialias: true, powerPreference: 'high-performance' }));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        this.ratio = Math.min(this.quality.pixelRatio, window.devicePixelRatio || 1);

        const [models] = await Promise.all([loadModels((p) => this.overlay.progress(p * 0.8)), Story.ready()]);
        if (this.destroyed) return;
        this.stage = new Stage(models, this.quality);
        this.effects = new Effects(this.stage, this.quality);
        this.unboxing = new Unboxing(this.stage);
        this.stage.setLines(this.quality.outline);
        this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.rig = new CameraRig(this.calm);
        this.overlay.progress(0.9);
        this.fit();
        this.observer = new ResizeObserver(() => this.fit());
        this.observer.observe(this.element);

        await this.prepare();
        if (this.destroyed) return;
        await this.warm();
        if (this.destroyed) return;
        this.overlay.hideCover();
        this.loaded = true;
        this.last = performance.now();
        renderer.setAnimationLoop((now) => this.frame(now));
        if (this.sound.blocked) {
            this.paused = true;
            await this.overlay.waitTap();
            if (this.destroyed) return;
            await Promise.race([this.sound.unlock(), new Promise((r) => { setTimeout(r, 300); })]);
            this.paused = false;
        }
        this.startSound();
    }

    startSound() {
        this.sound.startEngine();
        this.sound.startBgm();
    }

    /** 演出の途中で止まらないよう、隠れている物も含めて一度描いておく */
    async warm() {
        // 物理演算も、空回しして準備を済ませる
        const trial = new Story({ effects: this.fx, seed: 1 });
        while (trial.time < trial.marks.launch) trial.update(1 / 30);
        trial.dispose();
        const hidden = [];
        this.stage.scene.traverse((o) => { if (!o.visible && !(o.userData.outline && !this.quality.outline)) { hidden.push(o); o.visible = true; } });
        await this.renderer.compileAsync(this.stage.scene, this.rig.camera);
        if (this.destroyed) return;
        const culled = [];
        this.stage.scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
        this.renderer.render(this.stage.scene, this.rig.camera);
        culled.forEach((o) => { o.frustumCulled = true; });
        hidden.forEach((o) => { o.visible = false; });
    }

    async prepare() {
        const { card, rarity, seed } = this.options;
        const fx = RARITIES[rarity];
        const turn = (this.turn = (this.turn ?? 0) + 1);
        const image = card.image && (await loadImage(card.image));
        if (turn !== this.turn || this.destroyed) return false; // 読み込み中に次の結果へ変わった
        this.story?.dispose();
        this.story = new Story({ effects: fx, seed: seed ?? Math.floor(Math.random() * 2 ** 31) });
        this.fx = fx;
        this.finished = false;
        this.overlay.clear();
        this.stage.setCrates(this.story.boxes);
        this.stage.setTruck(fx.truck === 'special');
        this.effects.reset(fx);
        this.unboxing.begin(this.story, fx, cardFront({ ...card, image, rarity, ...fx }));
        this.rig.begin(this.story, fx);
        this.tick(0);
        return true;
    }

    /** 最初から演出する。options を渡すと、次のカードなどに差し替える。省略すると同じ結果をもう一度見せる */
    async play(options) {
        if (options) this.setOptions(options);
        await this.ready;
        if (this.loaded && !this.destroyed) await this.prepare();
    }

    /** カードの公開まで飛ばす。公開した後は何もしない */
    skip() {
        const { story } = this;
        if (!this.loaded || this.paused || story.time >= story.marks.reveal - 0.3) return;
        this.muted = true;
        while (story.time < story.marks.reveal - 0.3) this.tick(1 / 30);
        this.muted = false;
    }

    setVolume(volume) { this.sound.setVolume(volume); }

    fit() {
        const { clientWidth: w, clientHeight: h } = this.element;
        if (!w || !h) return;
        this.renderer.setPixelRatio(this.ratio);
        this.renderer.setSize(w, h, false);
        this.rig.resize(w / h);
    }

    frame(now) {
        const delta = Math.min(0.1, (now - this.last) / 1000);
        this.last = now;
        if (!this.paused) {
            this.tick(delta);
            this.watch(delta);
        }
        this.renderer.render(this.stage.scene, this.rig.camera);
    }

    /** 重い端末では、描く細かさを段階的に下げる */
    watch(delta) {
        if (!this.auto || document.hidden) return;
        this.time = (this.time ?? 0) + delta;
        this.frames = (this.frames ?? 0) + 1;
        if (this.time < 1.5) return;
        this.fps = this.frames / this.time;
        this.time = this.frames = 0;
        if (this.fps >= MIN_FPS) return;
        if (this.ratio > 0.75) {
            this.ratio = Math.max(0.75, this.ratio * 0.8);
            this.fit();
        } else if (this.stage.lines) this.stage.setLines(false);
    }

    tick(delta) {
        const { story, stage, effects, unboxing, rig } = this;
        this.clock += delta;
        const before = story.time;
        story.advance(delta);
        const dt = story.time - before || (story.time >= story.marks.finish ? delta : 0); // 演出が終わった後も、光は動かし続ける
        for (const e of story.takeEvents()) this.react(e);
        rig.update(delta, story, this.clock);
        stage.update(story, this.clock);
        unboxing.update(dt, story, rig.camera, this.clock);
        effects.update(dt, story, rig.camera, this.clock, unboxing.card.position);
        if (!this.muted) this.sound.drive(Math.hypot(ROAD_NEAR, story.truckZ - 2), story.speedAt(story.time), story.rate(), story.time < story.marks.approach);
    }

    react({ name, power, at, ground }) {
        const { fx, story, effects, rig, overlay } = this;
        const play = (...a) => this.muted || this.sound.play(...a);
        const result = () => ({ card: this.options.card, rarity: this.options.rarity, score: this.options.score });
        ({
            impact: () => {
                effects.impact();
                rig.hit(fx.shake);
                if (fx.flash && !this.calm && !this.muted) overlay.flash(fx.flash);
                play('crash', fx.shake);
                play('brake');
            },
            launch: () => play('whoosh'),
            thud: () => { play('thud', power); effects.thud({ at, power, ground }); },
            land: () => { effects.land(story.hero.goal); rig.hit(0.34); play('land', 1); },
            bounce: () => { effects.bounce(story.hero.goal, power); play('land', power); },
            hands: () => {},
            tape: () => play('tape'),
            open: () => { effects.open(); play('open', fx.fanfare); },
            card: () => play('card', fx.fanfare),
            reveal: () => {
                effects.reveal(this.unboxing.card.position);
                this.sound.play('fanfare', fx.fanfare);
                overlay.show(result(), fx);
                this.options.onReveal?.(result());
            },
            finish: () => { this.finished = true; this.options.onFinish?.(result()); },
        })[name]?.();
        if (name === 'hands') setTimeout(() => !this.destroyed && play('touch'), 550);
    }

    destroy() {
        this.destroyed = true;
        this.renderer?.setAnimationLoop(null);
        this.observer?.disconnect();
        this.story?.dispose();
        this.unboxing?.dispose();
        this.stage?.dispose();
        this.renderer?.dispose();
        this.sound.dispose();
        this.overlay.destroy();
    }
}

const ROAD_NEAR = 5;

/** 読み込めない画像は、仮のカードで代える */
function loadImage(url) {
    return new Promise((resolve) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => { console.warn('[LorryOripa] カード画像を読み込めません', url); resolve(undefined); };
        image.src = url;
    });
}
