import gsap from 'gsap';

/**
 * ゲーム画面上の HTML UI（ステージ情報・中央テキスト・ゲージ・ボスHP）。
 * アニメーションは GSAP。reset() で全アニメーションを取り消し初期状態へ戻す。
 */
export default class Hud {
    constructor(root) {
        this.root = root;
        this.el = {};
        root.querySelectorAll('[data-hud]').forEach((n) => {
            this.el[n.dataset.hud] = n;
        });
        this.ctx = gsap.context(() => {}, root);
        this.reset();
    }

    add(fn) {
        this.ctx.add(fn);
    }

    reset() {
        this.ctx.revert();
        this.ctx = gsap.context(() => {}, this.root);
        this.el.kills.textContent = '0';
        this.el.gaugePct.textContent = '0%';
        this.gauge = 0;
        this.bossHp = 1;
    }

    showStage(stage, instant = false) {
        this.el.stageNo.textContent = stage.no ?? '';
        this.el.stageName.textContent = stage.name ?? '';
        this.add(() => {
            if (instant) {
                gsap.set(this.el.top, { autoAlpha: 1, y: 0 });
                return;
            }
            gsap.fromTo(this.el.top, { autoAlpha: 0, y: -30 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out', delay: 0.5 });
        });
        if (!instant) this.banner(stage.no ?? '', 'stage', 1.1, stage.name);
    }

    setKills(n) {
        this.el.kills.textContent = String(n);
        this.add(() => {
            gsap.fromTo(this.el.kills, { scale: 1.5, color: '#ffe14a' }, { scale: 1, color: '#ffffff', duration: 0.25, ease: 'power2.out', overwrite: true });
        });
    }

    showGauge(instant = false) {
        this.add(() => {
            gsap.set(this.el.gaugeFill, { scaleX: this.gauge });
            if (instant) gsap.set(this.el.bottom, { autoAlpha: 1, y: 0 });
            else gsap.fromTo(this.el.bottom, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'back.out(1.6)' });
        });
    }

    setGauge(v, burst = false) {
        this.gauge = v;
        this.el.gaugePct.textContent = `${Math.round(v * 100)}%`;
        this.add(() => {
            gsap.to(this.el.gaugeFill, { scaleX: v, duration: 0.3, ease: 'power2.out', overwrite: 'auto' });
            if (burst) {
                this.el.bottom.classList.add('is-burst');
                gsap.fromTo(this.el.bottom, { scale: 1.12 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
                gsap.to(this.el.gaugeFill, { filter: 'brightness(1.8)', duration: 0.12, repeat: -1, yoyo: true });
            }
        });
    }

    /**
     * 中央テキスト
     * @param {'info'|'danger'|'victory'|'burst'|'stage'} variant
     */
    banner(text, variant = 'info', hold = 1, sub = '') {
        const { banner, bannerStripe, bannerText, bannerSub } = this.el;
        this.add(() => {
            gsap.killTweensOf([banner, bannerStripe, bannerText, bannerSub]);
            banner.dataset.variant = variant;
            bannerText.textContent = text;
            // 長い文言は画面幅に収まるよう縮める
            bannerText.style.fontSize = text.length > 11 ? `${Math.max(6.5, 110 / text.length)}cqw` : '';
            bannerSub.textContent = sub;
            const tl = gsap.timeline();
            tl.set(banner, { autoAlpha: 1 })
                .fromTo(bannerStripe, { scaleX: 0, transformOrigin: 'left center' }, { scaleX: 1, duration: 0.22, ease: 'power3.out' })
                .fromTo(bannerText, { xPercent: -130, skewX: -25, autoAlpha: 0 }, { xPercent: 0, skewX: -8, autoAlpha: 1, duration: 0.32, ease: 'back.out(2.2)' }, '-=0.12')
                .fromTo(bannerSub, { autoAlpha: 0, y: 8 }, { autoAlpha: sub ? 1 : 0, y: 0, duration: 0.25 }, '-=0.15')
                .to(bannerText, { xPercent: 6, duration: hold, ease: 'none' })
                .to([bannerText, bannerSub], { xPercent: 140, autoAlpha: 0, duration: 0.22, ease: 'power2.in' })
                .to(bannerStripe, { scaleX: 0, transformOrigin: 'right center', duration: 0.2, ease: 'power2.in' }, '-=0.14')
                .set(banner, { autoAlpha: 0 });
            if (variant === 'burst' || variant === 'victory') {
                tl.fromTo(bannerText, { scale: 1.6 }, { scale: 1, duration: 0.35, ease: 'power4.out', immediateRender: false }, 0.1);
            }
        });
    }

    warning() {
        const { warning, vignette, banner, bannerStripe, bannerText, bannerSub } = this.el;
        this.add(() => {
            gsap.killTweensOf([banner, bannerStripe, bannerText, bannerSub]);
            gsap.set(banner, { autoAlpha: 0 });
            const tl = gsap.timeline();
            tl.set(warning, { autoAlpha: 1 })
                .fromTo(warning, { scaleY: 0 }, { scaleY: 1, duration: 0.18, ease: 'power3.out' })
                .fromTo(warning.querySelector('.hud-warning__text'), { autoAlpha: 0.2 }, { autoAlpha: 1, duration: 0.12, repeat: 5, yoyo: true }, 0)
                .to(warning, { scaleY: 0, autoAlpha: 0, duration: 0.2, ease: 'power2.in' }, '+=0.25');
            gsap.fromTo(vignette, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25, repeat: 5, yoyo: true, ease: 'sine.inOut' });
        });
    }

    showBossBar(name) {
        this.el.bossName.textContent = name;
        this.add(() => {
            gsap.set([this.el.bossFill, this.el.bossLag], { scaleX: 1 });
            gsap.fromTo(this.el.boss, { autoAlpha: 0, y: -20 }, { autoAlpha: 1, y: 0, duration: 0.4, ease: 'power3.out' });
        });
    }

    setBossHp(v) {
        const prev = this.bossHp;
        this.bossHp = v;
        gsap.set(this.el.bossFill, { scaleX: Math.max(0, v) });
        if (prev - v > 0.0005) {
            this.add(() => {
                gsap.to(this.el.bossLag, { scaleX: Math.max(0, v), duration: 0.5, delay: 0.15, ease: 'power2.out', overwrite: true });
            });
        }
    }

    hideBossBar() {
        this.add(() => {
            gsap.to(this.el.boss, { autoAlpha: 0, y: -16, duration: 0.3, delay: 0.3 });
        });
    }

    hideAll(instant = false) {
        const targets = [this.el.top, this.el.bottom, this.el.boss, this.el.banner, this.el.vignette];
        this.add(() => {
            gsap.killTweensOf(targets);
            if (instant) gsap.set(targets, { autoAlpha: 0 });
            else gsap.to(targets, { autoAlpha: 0, duration: 0.3 });
        });
    }
}
