import gsap from 'gsap';
import { COMBO, DEPTH } from '../config/gameConfig.js';
import { scoreAt } from '../config/score.js';

/** 落下中のスコア・深度・進行ゲージ・コンボ */
export default class Hud {
    constructor(root) {
        root.innerHTML = `
<div class="hud__gauge"><i></i></div>
<div class="hud__panel">
    <span class="hud__label">SCORE</span>
    <b class="hud__score"></b>
    <span class="hud__depth"></span>
</div>
<div class="hud__combo"></div>`;
        this.bar = root.querySelector('i');
        this.score = root.querySelector('.hud__score');
        this.depth = root.querySelector('.hud__depth');
        this.combo = root.querySelector('.hud__combo');
        this.reset();
    }

    reset() {
        this.comboTween?.kill();
        gsap.set(this.combo, { autoAlpha: 0 });
        this.update(0);
    }

    /** 続くほど大きく表示する */
    showCombo(count) {
        const [min, max] = COMBO.size;
        const t = Math.min(1, (count - 2) / (COMBO.maxAt - 2));
        this.combo.textContent = `${count} COMBO`;
        this.combo.style.fontSize = `${min + (max - min) * t}cqw`;
        this.comboTween?.kill();
        this.comboTween = gsap.timeline()
            .fromTo(this.combo, { autoAlpha: 1, scale: 1.7, rotation: -5 }, { scale: 1, duration: 0.18, ease: 'power3.out' })
            .to(this.combo, { autoAlpha: 0, duration: 0.25 }, COMBO.show / 1000);
    }

    update(depth) {
        const progress = (depth / DEPTH.max) * 100;
        this.bar.style.transform = `scaleY(${progress / 100})`;
        this.score.textContent = scoreAt(depth).toLocaleString('en-US');
        this.depth.textContent = `${Math.floor(depth)}m / ${Math.floor(progress)}%`;
    }
}
