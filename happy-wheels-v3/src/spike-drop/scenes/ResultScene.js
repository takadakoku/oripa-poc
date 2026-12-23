import Phaser from 'phaser';
import { CAMERA } from '../config/gameConfig.js';
import { cardBounce, textStyle, titleStyle } from '../systems/AnimationSystem.js';
import { fitView } from '../systems/CameraSystem.js';
import { PLACEHOLDER_KEY } from '../systems/cardTexture.js';
import RevealEffect from '../effects/RevealEffect.js';

const CARD_RATIO = 63 / 88;

/** カード公開。GameScene の上に重ねて表示する。座標は画面中央が原点 */
export default class ResultScene extends Phaser.Scene {
    constructor() {
        super('ResultScene');
    }

    /**
     * @param {object} data
     * @param {object} data.card 外から渡されたカード情報 / data.rarity / data.config rarityConfig の reveal
     * @param {Promise<string>} data.texture カード画像のテクスチャキー / data.sound / data.onDone 公開演出の終わり
     */
    create(data) {
        this.onDone = data.onDone;
        this.done = false;
        // 途中で終わったときは床がないので、足場を出してその上にカードを立てる
        this.stand = data.gameover ? [
            this.add.rectangle(0, 0, 10, 10, 0x1c1a18, 0.55).setDepth(-1),
            this.add.image(0, 0, 'backgrounds/plank').setDepth(3),
            this.add.image(0, 0, 'backgrounds/plank').setFlipX(true).setDepth(3),
        ] : null;
        this.fx = new RevealEffect(this, data.config);
        this.image = this.add.image(0, 0, PLACEHOLDER_KEY).setOrigin(0.5, 1);
        this.card = this.add.container(0, 0, [this.image]).setDepth(10).setVisible(false);
        this.rarityText = this.add.text(0, 0, data.rarity, titleStyle(76, data.config.color, '#1c1a18')).setOrigin(0.5).setDepth(12).setVisible(false);
        this.nameText = this.add.text(0, 0, data.card.name, textStyle(34)).setOrigin(0.5).setDepth(12).setVisible(false);
        this.layout();

        let alive = true;
        data.texture.then((key) => {
            if (!alive) return;
            this.image.setTexture(key);
            this.fitCard();
        });

        data.sound.play('card');
        if (data.config.special) data.sound.play('special');
        this.anim = cardBounce(this, this.card, {
            floorY: this.floorY,
            jump: Math.min(150, this.view.height * 0.16),
            onLand: () => this.fx.burst(0, this.floorY, this.view.width),
            onDone: () => this.showInfo(),
        });
        this.fx.showRays(this.cardCenter, this.view.width + this.view.height);

        const onResize = () => {
            this.complete();
            this.layout();
        };
        this.scale.on('resize', onResize);
        this.events.once('shutdown', () => {
            alive = false;
            this.scale.off('resize', onResize);
        });
    }

    layout() {
        this.view = fitView(this.scale);
        this.cameras.main.setZoom(this.view.zoom).centerOn(0, 0);
        const { width, height } = this.view;
        this.floorY = height / 2 - CAMERA.floorMargin + 6;
        this.cardHeight = Math.min(480, height - CAMERA.floorMargin - 150);
        this.cardCenter = this.floorY - this.cardHeight / 2;
        this.fitCard();
        this.rarityText.setPosition(0, this.floorY - this.cardHeight - 56);
        this.nameText.setPosition(0, this.floorY + 48).setScale(1);
        this.nameText.setScale(Math.min(1, (Math.min(width, 900) - 30) / this.nameText.width));
        if (this.stand) {
            const [veil, a, b] = this.stand;
            veil.setSize(width + 20, height + 20).setOrigin(0.5);
            a.setDisplaySize(212, 22).setPosition(-104, this.floorY + 6);
            b.setDisplaySize(212, 22).setPosition(104, this.floorY + 6);
        }
        if (this.done) {
            this.card.setPosition(0, this.floorY);
            this.fx.showRays(this.cardCenter, width + height);
        }
    }

    /** 縦横比を保ったまま、カードの枠に収める */
    fitCard() {
        const { realWidth: width, realHeight: height } = this.image.frame;
        this.image.setScale(Math.min((this.cardHeight * CARD_RATIO) / width, this.cardHeight / height));
    }

    showInfo() {
        for (const [t, delay] of [[this.rarityText, 0], [this.nameText, 120]]) {
            const { scale } = t;
            t.setVisible(true).setScale(scale * 2);
            this.tweens.add({ targets: t, scale, delay, duration: 160, ease: 'Quad.easeIn', onComplete: t === this.nameText ? () => this.finish() : undefined });
        }
    }

    /** 公開演出を飛ばして、最後の状態にする */
    complete() {
        if (this.done) return;
        this.anim.stop();
        this.tweens.killAll();
        this.card.setPosition(0, this.floorY).setScale(1).setAngle(0).setVisible(true);
        this.rarityText.setVisible(true).setScale(1);
        this.nameText.setVisible(true);
        this.done = true;
        this.layout();
        this.onDone();
    }

    finish() {
        this.done = true;
        this.onDone();
    }

    update(_, delta) {
        this.fx.update(delta);
    }
}
