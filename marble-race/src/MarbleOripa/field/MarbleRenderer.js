import Phaser from 'phaser';
import { marbleKeys, place, tintOf } from '../assets/textures.js';
import { STEP } from '../physics/PhysicsManager.js';

/** ビー玉を描く。物理側の位置を読むだけ。増減に合わせて絵を使い回す */
export default class MarbleRenderer {
    constructor(scene, manager, depth) {
        Object.assign(this, { scene, manager, depth });
        this.views = new Map(); // 玉の id → 絵の組
        this.free = [];
        this.visible = 1;
    }

    setVisible(v) {
        this.visible = v;
    }

    makeView(color) {
        const { scene, depth } = this;
        const add = (key, scale, order) => place(scene, 0, 0, key, scale).setDepth(depth + order * 0.1);
        // 影 → 光の尾 → 玉 → 光沢 の順に重ねる
        return {
            shadow: add('mg-shadow', 2, 0),
            trail: add('mg-glow', 2, 1).setBlendMode(Phaser.BlendModes.ADD),
            body: add(marbleKeys(color).body, 8, 2),
            gloss: add(marbleKeys(color).gloss, 8, 3),
        };
    }

    /** 使い回す絵を、その玉の色に替える */
    paint(view, color) {
        const keys = marbleKeys(color);
        view.body.setTexture(keys.body);
        view.gloss.setTexture(keys.gloss);
        view.trail.setTint(tintOf(color));
    }

    show(view, on) {
        for (const image of Object.values(view)) image.setVisible(on);
    }

    update(alpha, intensity) {
        const alive = new Set();
        for (const m of this.manager.marbles) {
            alive.add(m.id);
            let view = this.views.get(m.id);
            if (!view) {
                view = this.free.pop() ?? this.makeView(m.color);
                this.paint(view, m.color);
                this.show(view, true);
                this.views.set(m.id, view);
            }
            this.draw(m, view, alpha, intensity);
        }
        for (const [id, view] of this.views) {
            if (alive.has(id)) continue;
            this.show(view, false);
            this.views.delete(id);
            this.free.push(view);
        }
    }

    draw(m, { shadow, trail, body, gloss }, alpha, intensity) {
        const { x, y } = this.manager.viewOf(m, alpha);
        const vx = m.body.position.x - m.prevX;
        const vy = m.body.position.y - m.prevY;
        const speed = Math.hypot(vx, vy) * ((1000 / 60) / STEP); // 1/60 秒あたり
        const grow = Math.min(1, 0.4 + m.age / 250) / 8; // 現れるときは小さい状態から
        const stretch = Math.min(1, speed / 5);
        const heading = Math.atan2(vy, vx);
        shadow.setPosition(x + 1.6, y + 3).setAlpha(this.visible);
        body.setPosition(x, y).setScale(grow).setRotation(m.prevAngle + (m.body.angle - m.prevAngle) * alpha).setAlpha(this.visible);
        gloss.setPosition(x, y).setScale(grow).setAlpha(this.visible);
        trail
            .setPosition(x - Math.cos(heading) * stretch * 9, y - Math.sin(heading) * stretch * 9)
            .setRotation(heading)
            .setScale((0.24 + stretch * 0.4) * (1 + intensity * 0.3), 0.2)
            .setAlpha(this.visible * Math.min(0.7, stretch * 0.4 + intensity * 0.2));
    }
}
