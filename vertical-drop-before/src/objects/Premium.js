import { PHYSICS, SHAFT, SPIKE, WIDTH } from '../config.js';
import { PREMIUM } from '../equipment.js';

const CENTER = WIDTH / 2;
const EDGE = 19; // 壁の板を、画面の端に最低限これだけ見せる
const FALL = PHYSICS.maxFall / PHYSICS.step; // px/ms
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (t) => 1 - (1 - t) ** 3;
const smooth = (t) => t * t * (3 - 2 * t);
const rand = (a, b) => a + Math.random() * (b - a);

/** 虹色。昔の Flash のような、はっきりした色の段にする */
function hue(t) {
    const h = ((((Math.floor(t * 24) / 24) % 1) + 1) % 1) * 6;
    const x = Math.round(255 * (1 - Math.abs((h % 2) - 1)));
    const [r, g, b] = [[255, x, 40], [x, 255, 40], [40, 255, x], [40, x, 255], [x, 40, 255], [255, 40, x]][Math.floor(h)];
    return (r << 16) | (g << 8) | b;
}

/** オーラに使う白い丸。aura0 = ぼんやりした外側 / aura1 = はっきりした縁 */
function bakeDots(scene) {
    if (scene.textures.exists('aura0')) return;
    [[[32, 0.22], [25, 0.3]], [[32, 0.95]]].forEach((rings, i) => {
        const g = scene.make.graphics({ add: false });
        for (const [r, alpha] of rings) g.fillStyle(0xffffff, alpha).fillCircle(32, 32, r);
        g.generateTexture(`aura${i}`, 64, 64).destroy();
    });
}

/** プレミアム演出。落ち始めの間だけ壁を外へ広げ、壁と体を虹色に光らせる。時間はすべて落ち始めてからの ms */
export default class Premium {
    constructor(scene, stage) {
        this.scene = scene;
        this.stage = stage;
        this.time = 0;
        this.heroY = 0;
        this.viewWidth = WIDTH;
        this.sparks = [];
        this.glow = scene.add.graphics().setDepth(14);
        this.aura = scene.add.graphics().setDepth(47);
        this.dots = []; // オーラの丸。図形で描くと重いので、画像を使い回す
        bakeDots(scene);
        if (PREMIUM.wallExpansion.enabled) stage.warp = (y) => this.offset(y);
    }

    /** 壁が通常の形に戻るまでの時間。この間は、トゲに触れさせない */
    static get length() {
        return PREMIUM.duration + (PREMIUM.wallExpansion.enabled ? PREMIUM.wallExpansion.settle : 0);
    }

    get busy() {
        return this.time < Premium.length;
    }

    /** 高さ y の壁を、通常の位置から外へずらす量。体より下ほど先の時間の形にして、落ちていく先が開けて見えるようにする */
    offset(y) {
        const { start, maxExpansion, from, to, settle, ahead } = PREMIUM.wallExpansion;
        const s = this.time + (Math.max(0, y - this.heroY) / FALL) * ahead;
        const gap = this.stage.edgeAt(1, y) - this.stage.edgeAt(-1, y);
        const wide = Math.max(gap, Math.min(gap * maxExpansion, this.viewWidth - EDGE * 2));
        let now;
        if (s < PREMIUM.duration) now = gap * start + (wide - gap * start) * outCubic(clamp01((s - from) / (to - from)));
        else now = wide + (gap - wide) * smooth(clamp01((s - PREMIUM.duration) / settle));
        return (now - gap) / 2;
    }

    step(hero, falling) {
        if (falling) this.time += PHYSICS.step;
        this.heroY = hero.y;
        if (PREMIUM.effects.rainbowParticles && this.power > 0 && falling && this.sparks.length < 70 && Math.random() < 0.7 * this.power) {
            this.sparks.push({ x: hero.x + rand(-34, 34), y: hero.y + rand(-60, 60), vx: rand(-0.8, 0.8), vy: rand(4, 9), r: rand(3, 7), life: 900, tint: Math.random() });
        }
        this.sparks = this.sparks.filter((p) => {
            p.x += p.vx;
            p.y += p.vy;
            return (p.life -= PHYSICS.step) > 0;
        });
        if (this.time > Premium.length && this.stage.warp) this.stage.unwarp();
    }

    /** 光の強さ。はじめの 1 秒で強まり、duration の後は少し残ってから消える */
    get power() {
        const { duration, effects: { fadeOutDuration } } = PREMIUM;
        return this.time < duration ? 0.25 + 0.75 * clamp01(this.time / 1000) : 0.7 * (1 - clamp01((this.time - duration) / fadeOutDuration));
    }

    render(hero, top, bottom, viewWidth) {
        this.viewWidth = viewWidth;
        const { rainbowWallGlow, characterAura } = PREMIUM.effects;
        const { power, stage } = this;
        const glow = this.glow.clear();
        const aura = this.aura.clear();
        const t = this.time / 2400;
        for (const dot of this.dots) dot.setVisible(false);
        if (power <= 0) return;
        if (rainbowWallGlow) {
            const from = Math.max(SHAFT.top, Math.floor(top / 40) * 40);
            for (const side of [-1, 1]) for (let y = from; y < bottom; y += 40) {
                const x = (v) => stage.edgeAt(side, v) + side * (stage.warp?.(v) ?? 0);
                const color = hue(y / 900 - t);
                const [a, b] = [{ x: x(y), y }, { x: x(y + 40), y: y + 40 }];
                // ぼかさず、太さの違う線を重ねて光らせる
                for (const [w, alpha] of [[44, 0.16], [26, 0.28], [9, 0.95]]) glow.lineStyle(w, color, alpha * power).lineBetween(a.x, a.y, b.x, b.y);
                glow.lineStyle(2.5, 0xffffff, 0.8 * power).lineBetween(a.x, a.y, b.x, b.y);
            }
        }
        if (characterAura) this.renderAura(hero, t, power);
        for (const p of this.sparks) {
            const r = p.r * Math.min(1, p.life / 400);
            aura.fillStyle(hue(p.tint + t), 0.95).fillPoints([[0, -r * 1.7], [r * 0.5, -r * 0.5], [r * 1.7, 0], [r * 0.5, r * 0.5], [0, r * 1.7], [-r * 0.5, r * 0.5], [-r * 1.7, 0], [-r * 0.5, -r * 0.5]].map(([x, y]) => ({ x: p.x + x, y: p.y + y })), true);
        }
    }

    /** 体の各パーツに沿って丸を並べる。外側を全部置いてから、縁を重ねる */
    renderAura(hero, t, power) {
        let n = 0;
        [[17, 1], [5, 1]].forEach(([size, alpha], layer) => hero.list.forEach(({ view, half: [w, h] }, i) => {
            const thin = Math.min(w, h);
            const reach = Math.max(w, h) - thin;
            const r = thin + size * (0.9 + 0.1 * Math.sin(this.time / 90 + i));
            const count = Math.ceil(reach / (r * 0.45));
            const angle = view.rotation + (h > w ? Math.PI / 2 : 0);
            for (let k = 0; k <= count; k++) {
                const d = count ? ((k / count) * 2 - 1) * reach : 0;
                const dot = (this.dots[n] ??= this.scene.add.image(0, 0, 'aura0').setDepth(47));
                dot.setTexture(`aura${layer}`).setVisible(true).setPosition(view.x + Math.cos(angle) * d, view.y + Math.sin(angle) * d)
                    .setDisplaySize(r * 2, r * 2).setTint(hue(t * 2.5 + i * 0.07)).setAlpha(alpha * power);
                n++;
            }
        }));
    }
}
