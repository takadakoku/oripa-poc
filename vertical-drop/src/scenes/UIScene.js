import Phaser from 'phaser';
import { MIN_VIEW_HEIGHT, SHAFT, START_Y, WIDTH } from '../config.js';
import { drawFigure } from '../objects/figure.js';
import { format } from '../points.js';
import { ORDER, RARITIES, rankAt } from '../rarity.js';

const TITLE = '"Comic Sans MS", "Chalkboard SE", "Arial Black", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif';
const INK = '#26211d';
const GOLD = '#ffd83a';
const COUNTER_Y = 39; // 画面の上端から、ポイント表示までの距離
/** 倍率アイテムを拾ったときの演出。ITEMS.kinds の順 */
const BOOSTS = [
    { size: 84, color: GOLD, stroke: INK, ring: 0xffd83a, reach: 4, coins: 12, spread: 100, hold: 550, pop: 1.3 },
    { size: 120, color: '#ff4a4a', stroke: '#ffffff', ring: 0xe8283a, reach: 6, coins: 24, spread: 150, hold: 800, pop: 1.4 },
    { size: 150, color: '#ffe14a', stroke: '#6a14c0', ring: 0x8a2be2, reach: 9, coins: 40, spread: 210, hold: 1100, pop: 1.5 },
];
const CARD = { w: 250, h: 350 };
const int = (css) => Phaser.Display.Color.HexStringToColor(css).color;
const CONFETTI = [0xe8483a, 0xf7e14b, 0x59b75c, 0x4a90d9, 0xffffff];

/** 画面上部の表示と、カード公開。GameScene の手前に重ねる。座標は画面の中央が原点 */
export default class UIScene extends Phaser.Scene {
    constructor() {
        super('UIScene');
    }

    create({ host, run, game }) {
        Object.assign(this, { host, run, stage: game, result: null, rank: null, points: 0, shown: 0, label: null });
        this.coinTexture();
        this.hud = this.buildHud();
        this.layout();
        this.scale.on('resize', this.layout, this);
        this.events.once('shutdown', () => this.scale.off('resize', this.layout, this));
        this.loadCard();
    }

    text(x, y, value, size, color = '#ffffff', stroke = INK) {
        return this.add.text(x, y, value, { fontFamily: TITLE, fontStyle: 'bold', fontSize: `${size}px`, color, stroke, strokeThickness: size * 0.17, padding: { x: 6, y: 8 }, resolution: 3 }).setOrigin(0.5);
    }

    layout() {
        const { width, height } = this.scale;
        this.zoom = Math.min(width / WIDTH, height / MIN_VIEW_HEIGHT);
        this.w = width / this.zoom;
        this.h = height / this.zoom;
        this.cameras.main.setZoom(this.zoom).centerOn(0, 0);
        this.hud.setPosition(0, -this.h / 2);
        if (this.result) {
            this.veil.setSize(this.w + 20, this.h + 20).setOrigin(0.5);
            if (this.rays) this.drawRays();
        }
    }

    // --- 画面上部 ----------------------------------------------------------------

    buildHud() {
        this.badge = this.text(-205, 39, '', 42);
        this.total = this.text(16, 0, format(0), 38, GOLD);
        this.coin = this.add.image(0, 0, 'coin');
        this.counter = this.add.container(0, COUNTER_Y, [this.total, this.coin]);
        this.showPoints(0);
        return this.add.container(0, 0, [this.badge, this.counter]);
    }

    // --- ポイント ----------------------------------------------------------------

    coinTexture() {
        if (this.textures.exists('coin')) return;
        const g = this.make.graphics({ add: false });
        g.fillStyle(0x26211d).fillCircle(18, 18, 18).fillStyle(0xffd83a).fillCircle(18, 18, 15);
        g.fillStyle(0xd9940f).fillCircle(18, 18, 11).fillStyle(0xffe98a).fillCircle(17, 17, 9.5).fillStyle(0xd9940f).fillRect(15, 11, 5, 13);
        g.generateTexture('coin', 36, 36).destroy();
    }

    showPoints(value) {
        this.shown = value;
        this.total.setText(format(value));
        this.total.setScale(Math.min(1, 240 / this.total.width)); // 桁が増えても、左のレアリティに重ねない
        this.coin.x = 16 - this.total.displayWidth / 2 - 14;
    }

    /** 増えた分を体の横に出し、コインを上の合計へ飛ばす */
    gain(amount, rate) {
        const { hero, camY, sfx } = this.stage;
        const x = hero.x - WIDTH / 2;
        const y = hero.parts.torso.view.y - camY;
        sfx.play('coin', rate);

        const side = x > 0 ? -1 : 1; // 体に重ならないよう、空いている側に出す
        const edge = WIDTH / 2 - 85;
        this.label?.destroy(); // 前の表示と重ねない
        const label = this.label = this.text(Phaser.Math.Clamp(x + side * 125, -edge, edge), y - 20, `+${format(amount)}`, 26 + 14 * rate, GOLD).setScale(0.3);
        this.tweens.add({ targets: label, scale: 1, duration: 160, ease: 'Back.easeOut' });
        this.tweens.add({ targets: label, y: label.y - 70, alpha: 0, delay: 260, duration: 380, onComplete: () => label.destroy() });

        this.flyCoins(x, y, 2 + Math.round(rate * 4), 60);
        this.popCounter(1.12 + 0.2 * rate, 240);
    }

    /** 倍率アイテムを拾った */
    boost({ times, level }) {
        const fx = BOOSTS[Math.min(level, BOOSTS.length - 1)];
        const { hero, camY, points } = this.stage;
        this.points = points; // 増えた分は「+」ではなく倍率で見せる
        const x = hero.x - WIDTH / 2;
        const y = hero.parts.torso.view.y - camY;
        const ring = this.add.circle(x, y, 40).setStrokeStyle(9, fx.ring);
        this.tweens.add({ targets: ring, scale: fx.reach, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => ring.destroy() });
        const label = this.text(0, y - 125, `×${times}!`, fx.size, fx.color, fx.stroke).setAngle(-6).setScale(0.2);
        this.tweens.add({ targets: label, scale: 1, duration: 220, ease: 'Back.easeOut' });
        this.tweens.add({ targets: label, y: label.y - 50, alpha: 0, delay: fx.hold, duration: 300, onComplete: () => label.destroy() });
        this.flyCoins(x, y, fx.coins, fx.spread);
        this.popCounter(fx.pop, fx.hold);
    }

    /** 体の下に、短い言葉を出す（上は倍率の表示が使う） */
    shout(value, color = '#ffffff', stroke = '#a3161b', size = 54) {
        const { hero, camY } = this.stage;
        const label = this.text(0, hero.parts.torso.view.y - camY + 185, value, size, color, stroke).setAngle(-5).setScale(0.2);
        this.tweens.add({ targets: label, scale: 1, duration: 180, ease: 'Back.easeOut' });
        this.tweens.add({ targets: label, y: label.y - 40, alpha: 0, delay: 700, duration: 300, onComplete: () => label.destroy() });
    }

    /** 鎧が防いだ */
    guard(count, max) {
        if (count < max) this.shout('ガード!', '#e8f0fa', '#34456b', 50);
        else this.shout('鎧 全損!!', '#ffe14a', '#a3161b', 58);
    }

    flyCoins(x, y, count, spread) {
        for (let i = 0; i < count; i++) {
            const coin = this.add.image(x, y, 'coin').setScale(0.7);
            this.tweens.chain({
                targets: coin,
                tweens: [
                    { x: x + Phaser.Math.Between(-spread, spread), y: y + Phaser.Math.Between(-spread, spread / 2), duration: 170, ease: 'Quad.easeOut' },
                    { x: this.coin.x, y: COUNTER_Y - this.h / 2, scale: 0.5, delay: i * 22, duration: 330, ease: 'Quad.easeIn' },
                ],
                onComplete: () => coin.destroy(),
            });
        }
    }

    popCounter(scale, duration) {
        this.tweens.killTweensOf(this.counter);
        this.counter.setScale(scale);
        this.tweens.add({ targets: this.counter, scale: 1, duration, ease: 'Quad.easeOut' });
    }

    updatePoints(rate, delta) {
        const { points } = this.stage;
        if (points > this.points) {
            this.gain(points - this.points, rate);
            this.points = points;
        }
        if (this.shown === points) return;
        const next = this.shown + (points - this.shown) * (1 - 0.86 ** (delta / 16.7));
        this.showPoints(points - next < 1 ? points : next);
    }

    update(_, delta) {
        this.rays?.setAngle(this.rays.angle + 0.12);
        if (this.result) return;
        const y = this.stage.hero.y;
        const rate = Phaser.Math.Clamp((y - START_Y) / (SHAFT.narrow - START_Y), 0, 1);
        this.updatePoints(rate, delta);
        const rank = this.stage.ended ? this.run.rarity : rankAt(y);
        if (rank !== this.rank) {
            const first = !this.rank;
            this.rank = rank;
            this.badge.setText(rank).setColor(RARITIES[rank].color);
            if (!first) {
                this.stage.sfx.play('up', ORDER.indexOf(rank));
                this.badge.setScale(1.9);
                this.tweens.add({ targets: this.badge, scale: 1, duration: 350, ease: 'Back.easeOut' });
            }
        }
    }

    // --- カード公開 ---------------------------------------------------------------

    /** 落下中に読み込んでおく。失敗したら仮のカードのまま進める */
    loadCard() {
        const { image } = this.run.card;
        if (!image) return;
        const key = `card:${image}`;
        this.cardKey = key;
        if (this.textures.exists(key)) return;
        this.load.setCORS('anonymous');
        this.load.image(key, image);
        this.load.once(`filecomplete-image-${key}`, () => this.result && this.fillCard());
        this.load.start();
    }

    reveal() {
        const { run, stage } = this;
        const { config, card, rarity, equipment, premium } = run;
        this.result = true;
        this.hud.setVisible(false);
        this.veil = this.add.rectangle(0, 0, 10, 10, 0x14100e, 0.72);
        if (config.rays) this.rays = this.add.graphics().setAlpha(0.85);
        else this.rays = null;
        const title = this.text(0, -335, 'GAME OVER', 58, '#ffffff', '#a3161b').setAngle(-3);
        const points = this.text(0, -262, format(stage.points), 36, GOLD);
        this.tweens.addCounter({ from: 0, to: stage.points, delay: 150, duration: 900, ease: 'Quad.easeOut', onUpdate: (t) => points.setText(format(t.getValue())), onComplete: () => points.setText(format(stage.points)) });
        this.card = this.add.container(0, -40);
        this.fillCard();
        const rank = this.text(0, 190, rarity, 72, config.color);
        const name = this.text(0, 254, card.name ?? '', 28);
        name.setScale(Math.min(1, 500 / name.width));
        const retry = this.button(0, 318, 'もう一度', () => this.host.play());
        this.layout();

        stage.sfx.play('card', ORDER.indexOf(rarity));
        const fit = name.scale;
        // 裏返しの状態から、下から飛び出して表になる
        this.card.setPosition(0, 520).setScale(0.12, 1).setAngle(-10);
        this.tweens.add({ targets: this.card, y: -40, angle: 0, duration: 520, ease: 'Back.easeOut' });
        this.tweens.add({ targets: this.card, scaleX: 1, delay: 260, duration: 300, ease: 'Quad.easeOut', onComplete: () => config.confetti && this.confetti() });
        for (const [t, delay, to] of [[title, 0, 1], [points, 100, 1], [rank, 560, 1], [name, 700, fit]]) {
            t.setScale(0);
            this.tweens.add({ targets: t, scale: to, delay, duration: 300, ease: 'Back.easeOut' });
        }
        retry.setAlpha(0);
        this.tweens.add({ targets: retry, alpha: 1, delay: 1100, duration: 200, onComplete: () => this.host.options.onFinish?.({ rarity, card, equipment, premium }) });
        this.host.options.onReveal?.({ rarity, card, equipment, premium });
    }

    /** カードの表。画像があれば縦横比を保って収め、なければ仮の絵を描く */
    fillCard() {
        const { rarity, config } = this.run;
        const { w, h } = CARD;
        this.card.removeAll(true);
        if (this.cardKey && this.textures.exists(this.cardKey)) {
            const image = this.add.image(0, 0, this.cardKey);
            this.card.add(image.setScale(Math.min(w / image.width, h / image.height)));
            return;
        }
        const color = int(config.color);
        const g = this.add.graphics();
        g.fillStyle(0x26211d).fillRoundedRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 14);
        g.fillStyle(color).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
        g.fillStyle(0xf6eed8).fillRect(-w / 2 + 16, -h / 2 + 50, w - 32, h - 110);
        // 装備があれば全身、なければ顔
        const { character, equipment } = this.run;
        const face = equipment === 'none' ? this.add.image(-4, -8, `${character}/head_scream`).setScale(0.95) : this.add.container(0, -5, [drawFigure(this, character, equipment, [w - 48, h - 130])]);
        this.card.add([g, face, this.text(-w / 2 + 48, -h / 2 + 27, rarity, 28), this.text(0, h / 2 - 31, 'SAMPLE CARD', 20)]);
    }

    button(x, y, label, act) {
        const g = this.add.graphics();
        g.fillStyle(0xffffff).fillRoundedRect(-100, -29, 200, 58, 14).fillStyle(0x3d7fb8).fillRoundedRect(-94, -23, 188, 46, 10).fillStyle(0x326a9b).fillRect(-94, 2, 188, 12);
        const box = this.add.container(x, y, [g, this.text(0, 0, label, 24)]).setSize(200, 58).setInteractive({ useHandCursor: true });
        box.on('pointerdown', () => box.setScale(0.94)).on('pointerout', () => box.setScale(1)).on('pointerup', () => {
            if (box.scale < 1) act();
        });
        return box;
    }

    drawRays() {
        const { rays } = this.run.config;
        const g = this.rays.clear().setPosition(0, -40);
        const r = Math.hypot(this.w, this.h);
        for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            g.fillStyle(int(rays[i % 2])).slice(0, 0, r, a, a + Math.PI / 10 + 0.005).fillPath();
        }
    }

    confetti() {
        if (!this.textures.exists('paper')) {
            const g = this.make.graphics({ add: false });
            g.fillStyle(0xffffff).fillRect(0, 0, 12, 8).generateTexture('paper', 12, 8).destroy();
        }
        this.add.particles(0, -this.h / 2 - 20, 'paper', {
            x: { min: -this.w / 2, max: this.w / 2 }, speedY: { min: 130, max: 280 }, speedX: { min: -50, max: 50 },
            rotate: { start: 0, end: 620 }, lifespan: 6000, frequency: 55, tint: CONFETTI, maxAliveParticles: 90,
        });
    }
}
