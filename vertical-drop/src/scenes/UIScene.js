import Phaser from 'phaser';
import { FLOOR_Y, MIN_VIEW_HEIGHT, START_Y, WIDTH } from '../config.js';
import { format } from '../points.js';
import { ORDER, RARITIES, rankAt } from '../rarity.js';

const TITLE = '"Comic Sans MS", "Chalkboard SE", "Arial Black", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif';
const INK = '#26211d';
const GOLD = '#ffd83a';
const COUNTER_Y = 92; // 画面の上端から、ポイント表示までの距離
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
        const g = this.add.graphics();
        g.fillStyle(0x26211d, 0.75).fillRoundedRect(-150, 29, 340, 20, 6);
        this.bar = this.add.graphics();
        // ゴールの旗
        const flag = this.add.graphics({ x: 194, y: 18 });
        flag.fillStyle(0x26211d).fillRect(0, 0, 4, 34);
        for (let i = 0; i < 12; i++) flag.fillStyle((i + Math.floor(i / 4)) % 2 ? 0xffffff : 0x26211d).fillRect(4 + (i % 4) * 7, Math.floor(i / 4) * 7, 7, 7);
        this.badge = this.text(-205, 39, '', 42);
        this.total = this.text(16, 0, format(0), 38, GOLD);
        this.coin = this.add.image(0, 0, 'coin');
        this.counter = this.add.container(0, COUNTER_Y, [this.total, this.coin]);
        this.showPoints(0);
        return this.add.container(0, 0, [g, this.bar, flag, this.badge, this.counter]);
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
        this.coin.x = 16 - this.total.width / 2 - 14;
    }

    /** 増えた分を体の横に出し、コインを上の合計へ飛ばす */
    gain(amount, rate) {
        const { hero, camY, sfx, phase } = this.stage;
        const big = phase === 'landed';
        const x = hero.x - WIDTH / 2;
        const y = hero.parts.torso.view.y - camY;
        sfx.play('coin', rate);

        const side = x > 0 ? -1 : 1; // 体に重ならないよう、空いている側に出す
        const edge = WIDTH / 2 - 85;
        this.label?.destroy(); // 前の表示と重ねない
        const label = this.label = this.text(big ? 0 : Phaser.Math.Clamp(x + side * 125, -edge, edge), big ? y - 270 : y - 20, `+${format(amount)}`, big ? 58 : 26 + 14 * rate, GOLD).setScale(0.3);
        this.tweens.add({ targets: label, scale: 1, duration: 160, ease: 'Back.easeOut' });
        this.tweens.add({ targets: label, y: label.y - 70, alpha: 0, delay: big ? 800 : 260, duration: 380, onComplete: () => label.destroy() });

        const count = big ? 24 : 2 + Math.round(rate * 4);
        for (let i = 0; i < count; i++) {
            const coin = this.add.image(x, y, 'coin').setScale(0.7);
            const spread = big ? 170 : 60;
            this.tweens.chain({
                targets: coin,
                tweens: [
                    { x: x + Phaser.Math.Between(-spread, spread), y: y + Phaser.Math.Between(-spread, spread / 2), duration: 170, ease: 'Quad.easeOut' },
                    { x: this.coin.x, y: COUNTER_Y - this.h / 2, scale: 0.5, delay: i * 22, duration: 330, ease: 'Quad.easeIn' },
                ],
                onComplete: () => coin.destroy(),
            });
        }
        this.tweens.killTweensOf(this.counter);
        this.counter.setScale(big ? 1.6 : 1.12 + 0.2 * rate);
        this.tweens.add({ targets: this.counter, scale: 1, duration: big ? 700 : 240, ease: 'Quad.easeOut' });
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
        const rate = Phaser.Math.Clamp((y - START_Y) / (FLOOR_Y - START_Y - 40), 0, 1);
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
        this.bar.clear().fillStyle(int(RARITIES[rank].color)).fillRect(-146, 33, 332 * rate, 12);
        this.bar.fillStyle(0xffffff).fillCircle(-146 + 332 * rate, 39, 9).fillStyle(0xc93a2e).fillCircle(-146 + 332 * rate, 39, 6);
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
        const { config, card, rarity } = run;
        this.result = true;
        this.hud.setVisible(false);
        this.veil = this.add.rectangle(0, 0, 10, 10, 0x14100e, 0.72);
        if (config.rays) this.rays = this.add.graphics().setAlpha(0.85);
        else this.rays = null;
        const goal = !config.end;
        const title = this.text(0, -335, goal ? 'GOAL!!' : 'GAME OVER', 58, goal ? '#ffe14a' : '#ffffff', goal ? INK : '#a3161b').setAngle(-3);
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
        this.tweens.add({ targets: retry, alpha: 1, delay: 1100, duration: 200, onComplete: () => this.host.options.onFinish?.({ rarity, card }) });
        this.host.options.onReveal?.({ rarity, card });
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
        const face = this.add.image(-4, -8, `${this.run.character}/head_scream`).setScale(0.95);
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
