import Phaser from 'phaser';

const COLORS = [0xffffff, 0xffe27a, 0xff8fd0, 0x9fd4ff, 0xa6ffcf];

/** 粒と輪の表示だけを受け持つ部品。いつ出すかは呼ぶ側が決める */
export default class ParticleEffect {
    constructor(scene, depth) {
        this.scene = scene;
        this.depth = depth;
        this.sparks = scene.add.particles(0, 0, 'mg-spark', {
            emitting: false,
            speed: { min: 40, max: 150 },
            lifespan: { min: 180, max: 480 },
            scale: { start: 0.34, end: 0 },
            tint: COLORS,
            blendMode: 'ADD',
            maxAliveParticles: 260,
        }).setDepth(depth);
        this.rings = [];
    }

    spark(x, y, count) {
        this.sparks.emitParticleAt(x, y, count);
    }

    /** 広がって消える輪（key を変えれば光の玉にもなる） */
    ring(x, y, size, duration, { tint = 0xffffff, alpha = 0.9, key = 'mg-shock', from = 0.2 } = {}) {
        const image = this.rings.find((r) => !r.visible) ?? this.addRing();
        const scale = size / 32 / (key === 'mg-shock' ? 3 : 2);
        image.setTexture(key).setPosition(x, y).setTint(tint).setAlpha(alpha).setScale(scale * from).setVisible(true);
        this.scene.tweens.add({ targets: image, scale, alpha: 0, duration, ease: 'Cubic.easeOut', onComplete: () => image.setVisible(false) });
    }

    addRing() {
        const image = this.scene.add.image(0, 0, 'mg-shock').setBlendMode(Phaser.BlendModes.ADD).setDepth(this.depth).setVisible(false);
        this.rings.push(image);
        return image;
    }
}
