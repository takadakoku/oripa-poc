import gsap from 'gsap';
import { assetUrl } from '../assets/index.js';

/**
 * 景品カードの登場演出とリザルト表示（HTML + GSAP）。
 * ゲーム画面とは別レイヤーに重ね、景品の瞬間に画面がはっきり切り替わるようにしている。
 */
export default class ResultController {
    constructor({ reveal, result }) {
        this.revealRoot = reveal;
        this.resultRoot = result;
        this.r = {};
        reveal.querySelectorAll('[data-r]').forEach((n) => {
            this.r[n.dataset.r] = n;
        });
        this.res = {};
        result.querySelectorAll('[data-res]').forEach((n) => {
            this.res[n.dataset.res] = n;
        });
        this.onReplay = null;
        this.res.replay.addEventListener('click', () => this.onReplay?.());
        this.ctx = gsap.context(() => {}, reveal.parentElement);
    }

    reset() {
        this.ctx.revert();
        this.ctx = gsap.context(() => {}, this.revealRoot.parentElement);
        this.r.particles.replaceChildren();
        this.revealRoot.dataset.rarity = '';
        this.revealRoot.dataset.level = '';
    }

    /**
     * @param {{name:string,image:string}} reward
     * @param {{label:string,level:number,color:string,glow:string,accent:string[]}} rarity
     */
    reveal(reward, rarity) {
        const { r } = this;
        const root = this.revealRoot;
        const level = rarity.level;
        root.dataset.rarity = rarity.label;
        root.dataset.level = String(level);
        root.style.setProperty('--rc', rarity.color);
        root.style.setProperty('--rg', rarity.glow);
        this.resultRoot.style.setProperty('--rc', rarity.color);
        r.img.src = assetUrl(reward.image) ?? '';
        r.rarity.textContent = rarity.label;
        r.name.textContent = reward.name;

        this.ctx.add(() => {
            const tl = gsap.timeline();
            tl.set(root, { autoAlpha: 1 })
                .fromTo(r.backdrop, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' })
                // 裏向きのカードが下から回転しながら飛び込む
                .fromTo(r.wrap,
                    { autoAlpha: 0, yPercent: 160, scale: 0.25, rotation: -30 },
                    { autoAlpha: 1, yPercent: 0, scale: 0.72, rotation: 0, duration: 0.55, ease: 'back.out(1.5)' }, 0.1)
                .fromTo(r.card, { rotationY: -540 }, { rotationY: 0, duration: 0.6, ease: 'power3.out' }, 0.1)
                .fromTo(r.aura, { autoAlpha: 0, scale: 0.6 }, { autoAlpha: level === 0 ? 0.25 : 0.9, scale: 1, duration: 0.4 }, 0.45);

            // 溜め：レアリティが高いほど長く震える
            const charge = 0.15 + level * 0.12;
            if (level > 0) tl.to(r.wrap, { x: '+=3', duration: 0.04, repeat: Math.round(charge / 0.04), yoyo: true, ease: 'none' }, 0.65);
            const flip = 0.7 + charge;

            // 表へ反転＋閃光
            tl.to(r.card, { rotationY: 180, duration: 0.32, ease: 'power2.in' }, flip)
                .fromTo(r.flash, { autoAlpha: 0 }, { autoAlpha: level === 0 ? 0.35 : 1, duration: 0.08 }, flip + 0.26)
                .to(r.flash, { autoAlpha: 0, duration: 0.5 + level * 0.1, ease: 'power2.out' }, flip + 0.34)
                .to(r.wrap, { scale: 1.08, duration: 0.18, ease: 'power2.out' }, flip + 0.3)
                .to(r.wrap, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, flip + 0.48)
                .fromTo(r.rarity, { autoAlpha: 0, scale: level === 0 ? 1.15 : 3.2 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: level === 0 ? 'power2.out' : 'power4.in' }, flip + 0.38)
                .fromTo(r.name, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, flip + 0.6)
                .add(() => this.burst(rarity), flip + 0.3);

            if (level >= 1) {
                tl.fromTo(r.rays, { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 0.3 + level * 0.23, scale: 1, duration: 0.6, ease: 'power2.out' }, flip + 0.3);
                gsap.to(r.rays, { rotation: 360, duration: 14 - level * 2, repeat: -1, ease: 'none' });
            }
            if (level >= 3) {
                tl.fromTo(r.pillar, { autoAlpha: 0, scaleX: 0.2 }, { autoAlpha: 1, scaleX: 1, duration: 0.3, ease: 'power3.out' }, flip + 0.28)
                    .to(r.pillar, { autoAlpha: 0.45, duration: 0.8 }, flip + 0.6);
                tl.fromTo(this.revealRoot.parentElement, { x: 0 }, { x: 6, duration: 0.04, repeat: 9, yoyo: true, ease: 'none', clearProps: 'x' }, flip + 0.3);
            }
            // カードの光沢とオーラの脈動
            gsap.fromTo(r.shine, { xPercent: -160 }, { xPercent: 160, duration: 1.1, repeat: -1, repeatDelay: 1.2 - level * 0.2, ease: 'power2.inOut', delay: flip + 0.6 });
            if (level > 0) gsap.to(r.aura, { scale: 1.08, autoAlpha: 0.6, duration: 0.8, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: flip + 0.8 });
            if (level >= 2) this.ambient(rarity, flip + 0.8);
        });
    }

    /** 反転時に飛び散る光の粒 */
    burst(rarity) {
        const count = [0, 22, 40, 70][rarity.level];
        const box = this.r.particles;
        const u = this.revealRoot.clientWidth / 100;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('i');
            p.className = 'reveal__spark';
            p.style.background = rarity.accent[i % rarity.accent.length];
            box.appendChild(p);
            const a = Math.random() * Math.PI * 2;
            const d = 30 + Math.random() * 60;
            gsap.fromTo(p,
                { x: 0, y: 0, scale: 0.6 + Math.random() * 1.2, autoAlpha: 1 },
                {
                    x: Math.cos(a) * d * u, y: Math.sin(a) * d * u,
                    autoAlpha: 0, scale: 0,
                    duration: 0.7 + Math.random() * 0.8, ease: 'power3.out',
                    onComplete: () => p.remove(),
                });
        }
    }

    /** SR 以上：カードの周りを漂う光 */
    ambient(rarity, delay) {
        const box = this.r.particles;
        const count = rarity.level >= 3 ? 26 : 12;
        const u = this.revealRoot.clientWidth / 100;
        for (let i = 0; i < count; i++) {
            const p = document.createElement('i');
            p.className = 'reveal__spark reveal__spark--float';
            p.style.background = rarity.accent[i % rarity.accent.length];
            box.appendChild(p);
            const x = (Math.random() - 0.5) * 80;
            gsap.fromTo(p,
                { x: x * u, y: 40 * u, autoAlpha: 0, scale: 0.4 + Math.random() },
                {
                    y: (-40 - Math.random() * 30) * u, x: (x + (Math.random() - 0.5) * 20) * u,
                    keyframes: { autoAlpha: [0, 1, 1, 0] },
                    duration: 2 + Math.random() * 2, repeat: -1, delay: delay + Math.random() * 2, ease: 'none',
                });
        }
    }

    showResult({ reward, rarity, kills, time }) {
        const { res } = this;
        const plain = rarity.level === 0;
        this.resultRoot.dataset.level = String(rarity.level);
        res.head.textContent = plain ? 'RESULT' : 'STAGE CLEAR';
        res.get.textContent = plain ? 'GET' : 'GET!';
        res.badge.textContent = rarity.label;
        res.name.textContent = reward.name;
        res.kills.textContent = String(kills ?? 0);
        res.time.textContent = time ? `${(time / 1000).toFixed(1)}s` : '--';
        this.ctx.add(() => {
            // 縦が短い画面ではパネルと重なるので、カード下のランク表記は消す（パネルにも同じ内容が出る）
            const stage = this.revealRoot.parentElement;
            const short = stage.clientHeight / stage.clientWidth < 2.0;
            gsap.to(this.r.wrap, { yPercent: short ? -22 : -16, scale: 0.84, duration: 0.6, ease: 'power3.inOut' });
            if (short) gsap.to(this.r.info, { autoAlpha: 0, duration: 0.3 });
            else gsap.to(this.r.info, { yPercent: -128, duration: 0.6, ease: 'power3.inOut' });
            gsap.set(this.resultRoot, { autoAlpha: 1 });
            gsap.fromTo(res.panel, { yPercent: 120 }, { yPercent: 0, duration: 0.6, ease: 'back.out(1.4)', delay: 0.15 });
            if (plain) gsap.fromTo(res.get, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, delay: 0.3 });
            else gsap.fromTo(res.get, { scale: 2.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'power4.in', delay: 0.45 });
        });
    }
}
