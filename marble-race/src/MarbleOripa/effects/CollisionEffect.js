/** 衝突の強さと相手に応じて、光・粒・タイルの点灯・揺れ・音の合図を出す */
export default class CollisionEffect {
    constructor(scene, { particles, debris, field, obstacles, walls, onSound, config }) {
        this.scene = scene;
        this.particles = particles;
        this.debris = debris;
        this.walls = walls;
        this.field = field;
        this.obstacles = obstacles;
        this.onSound = onSound;
        this.config = config.effectConfig;
        this.shakeWait = 0;
    }

    /** 玉が増えても重くならないよう、1 コマで光らせるのは強い順に maxPerFrame 個まで */
    update(contacts, delta, intensity) {
        this.shakeWait -= delta;
        const { minImpact, maxPerFrame } = this.config;
        contacts
            .filter((c) => c.impact >= minImpact && c.kind !== 'block' && c.kind !== 'bonus')
            .sort((a, b) => b.impact - a.impact)
            .slice(0, maxPerFrame)
            .forEach((c) => this.hit(c, intensity));
    }

    /** 玉がブロックに衝突して消えたとき */
    crash({ block, broken, marble, x, y }) {
        this.walls.hit(block, broken);
        this.debris.shatter(block, x, y, broken);
        this.debris.glass(x, y, marble.color);
        this.particles.spark(x, y, 16);
        this.particles.ring(x, y, 34, 260, { key: 'mg-glow', tint: 0xffc070, alpha: 1, from: 0.5 });
        this.particles.ring(x, y, 40, 420, { tint: 0xffe0b0 });
        this.field.lightAt(x, y, 48, 0.85);
        this.onSound(broken ? 'break' : 'crack', { hp: block.hp });
        this.shake(120, 0.003);
    }

    shake(duration, power) {
        if (!this.config.shake || this.shakeWait > 0) return;
        this.scene.cameras.main.shake(duration, power);
        this.shakeWait = 320;
    }

    hit({ x, y, impact, kind, other }, intensity) {
        const gimmick = kind !== 'wall';
        const power = Math.min(1, impact / 5) * (gimmick ? 1 : 0.6) * (1 + intensity * 0.5);
        this.particles.spark(x, y, Math.round(2 + power * 8));
        this.particles.ring(x, y, 8 + power * 12, 220, { key: 'mg-glow', alpha: 0.35 + power * 0.4, from: 0.6 });
        this.field.lightAt(x, y, 22 + power * 18, 0.35 + power * 0.4);
        if (gimmick && kind !== 'marble') {
            this.obstacles.flash(other);
            this.particles.ring(other.position.x, other.position.y, 18, 360, { tint: kind === 'bumper' ? 0xffc23d : 0xffffff, alpha: 0.8 });
        }
        this.onSound(gimmick ? 'hit' : 'wall', { kind, power });
        if (kind === 'bumper') this.shake(110, 0.0022);
    }
}
