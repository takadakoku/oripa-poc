import Phaser from 'phaser';
import { paint, place } from '../assets/textures.js';
import { REVEAL_STYLES } from './revealStyles.js';

const W = 190;
const H = 266;
const SIZE = 1.3; // 公開時の拡大率
const { ADD } = Phaser.BlendModes;

/** 結果公開。物理演算のことは知らず、当選結果だけを受け取る */
export default class ResultManager {
    constructor(scene, { rarity, card }, particles, depth) {
        Object.assign(this, { scene, rarity, card, particles, depth });
        this.style = REVEAL_STYLES[rarity];
        this.loadImage();
    }

    /** 演出が終わるまでに、裏でカード画像を読み込んでおく。失敗したら仮のカードを使う */
    loadImage() {
        const { image } = this.card;
        if (!image) return;
        this.imageKey = `mg-card:${image}`;
        if (this.scene.textures.exists(this.imageKey)) return;
        this.scene.load.setCORS('anonymous');
        this.scene.load.image(this.imageKey, image);
        this.scene.load.start();
    }

    /** onReveal: 表になった瞬間 / onFinish: 演出の終わり */
    play(onReveal, onFinish) {
        const { scene, depth } = this;
        const color = Phaser.Display.Color.HexStringToColor(this.style.color).color;
        const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x050505).setDepth(depth).setAlpha(0);
        scene.tweens.add({ targets: shade, alpha: 0.75, duration: 450 });

        const halo = place(scene, 0, 0, 'mg-glow', 2).setDepth(depth).setBlendMode(ADD).setTint(color).setScale(0);
        scene.tweens.add({ targets: halo, scale: 2.4, duration: 450, ease: 'Cubic.easeIn' });
        scene.time.delayedCall(450, () => {
            this.particles.ring(0, 0, 230, 700, { alpha: 1 });
            this.particles.ring(0, 0, 260, 420, { key: 'mg-glow', alpha: 0.8 });
            this.particles.spark(0, 0, 50);
            this.flip(halo, color, onReveal, onFinish);
        });
    }

    flip(halo, color, onReveal, onFinish) {
        const { scene } = this;
        const back = place(scene, 0, 0, paint(scene, 'mg-card-back', W + 20, H + 20, paintBack));
        const front = this.makeFront().setVisible(false);
        const card = scene.add.container(0, 0, [back, front]).setDepth(this.depth + 2).setScale(0.1);
        scene.tweens.add({ targets: halo, scale: 6.5, alpha: 0.55, duration: 600, ease: 'Cubic.easeOut' });
        scene.tweens.chain({
            targets: card,
            tweens: [
                { scale: SIZE * 0.9, duration: 420, ease: 'Back.easeOut' },
                { scaleX: 0, duration: 190, delay: 260, ease: 'Sine.easeIn', onComplete: () => {
                    back.setVisible(false);
                    front.setVisible(true);
                } },
                { scaleX: SIZE, scaleY: SIZE, duration: 260, ease: 'Back.easeOut', onStart: () => {
                    this.particles.ring(0, 0, 250, 650, { tint: color });
                    this.style.play?.({ scene, particles: this.particles, card, depth: this.depth });
                    onReveal();
                } },
            ],
            onComplete: () => {
                scene.tweens.add({ targets: card, y: -5, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
                onFinish();
            },
        });
    }

    makeFront() {
        const { scene, rarity, card, style } = this;
        if (this.imageKey && scene.textures.exists(this.imageKey)) {
            const image = scene.add.image(0, 0, this.imageKey);
            return image.setScale(Math.min(W / image.width, H / image.height));
        }
        // カードの内容は毎回変わるので描き直す
        if (scene.textures.exists('mg-card-front')) scene.textures.remove('mg-card-front');
        return place(scene, 0, 0, paint(scene, 'mg-card-front', W + 20, H + 20, (ctx) => paintFront(ctx, { rarity, name: card.name, color: style.color })));
    }
}

function frame(ctx, color, fill) {
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-W / 2, -H / 2, W, H, 12);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(-W / 2 + 6, -H / 2 + 6, W - 12, H - 12, 8);
    ctx.fill();
}

function paintBack(ctx) {
    frame(ctx, '#e6ebf5', '#11111d');
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    for (const r of [66, 50, 26]) {
        ctx.lineWidth = r === 66 ? 2.5 : 1;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    marble(ctx, 0, 0, 17);
}

function paintFront(ctx, { rarity, name = '', color }) {
    frame(ctx, color, '#14141f');
    // 絵の部分
    const top = -H / 2 + 44;
    const size = 158;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-W / 2 + 14, top, W - 28, size, 5);
    ctx.clip();
    const g = ctx.createLinearGradient(-80, top, 80, top + size);
    ['#ff6fc4', '#8a5cff', '#3f8dff', '#35d6a4', '#ffe066'].forEach((c, i) => g.addColorStop(i / 4, c));
    ctx.fillStyle = g;
    ctx.fillRect(-W / 2, top, W, size);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    for (let row = 0; row < 8; row++) {
        for (let col = -4; col <= 4; col++) {
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3 + Math.PI / 6;
                ctx.lineTo((col + (row % 2) / 2) * 28 + Math.cos(a) * 16.2, top + row * 24.3 + Math.sin(a) * 16.2);
            }
            ctx.closePath();
            ctx.stroke();
        }
    }
    ctx.restore();
    marble(ctx, 0, top + size / 2, 44);

    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = '700 15px sans-serif';
    ctx.fillText(name, 0, H / 2 - 38, W - 32);
    ctx.fillStyle = color;
    ctx.font = '900 21px sans-serif';
    ctx.fillText(rarity, 0, -H / 2 + 26);
}

function marble(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.18, '#ff8d80');
    g.addColorStop(0.5, '#e01020');
    g.addColorStop(1, '#4a0008');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
}
