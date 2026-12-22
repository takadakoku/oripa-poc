import gsap from 'gsap';
import { assetUrl } from '../assets/index.js';

const TEMPLATE = `
<div class="result__shade"></div>
<div class="result__rays"></div>
<div class="result__body">
    <p class="result__title"></p>
    <div class="result__score"><span>最終スコア</span><b></b></div>
    <div class="result__card">
        <div class="result__inner">
            <div class="result__face result__face--front"><span></span><img alt=""></div>
            <div class="result__face result__face--back">?</div>
        </div>
        <div class="result__sparks"></div>
    </div>
    <div class="result__info">
        <div class="result__rarity"></div>
        <div class="result__name"></div>
        <div class="result__prize"></div>
    </div>
    <div class="result__actions">
        <button class="fall__btn" type="button" data-act="replay">もう一度演出を見る</button>
        <button class="fall__btn" type="button" data-act="close">結果画面を閉じる</button>
    </div>
</div>
<div class="result__flash"></div>`;

/** スコアとカードが動き始める時刻(秒)。必ず両方に同じ値を使う */
const START = 0.25;

export const cardImageUrl = (card) => assetUrl(card.image) ?? card.image ?? '';

/** 結果画面。GAME OVER / GOAL・最終スコア・当選カードを 1 本のタイムラインで同時に見せる（HTML + GSAP） */
export default class ResultScreen {
    constructor(root, { onReplay, onClose }) {
        root.innerHTML = TEMPLATE;
        this.root = root;
        this.el = {};
        for (const k of ['shade', 'rays', 'title', 'score', 'card', 'inner', 'sparks', 'info', 'rarity', 'name', 'prize', 'actions', 'flash']) {
            this.el[k] = root.querySelector(`.result__${k}`);
        }
        this.number = root.querySelector('.result__score b');
        this.img = root.querySelector('img');
        this.fallback = root.querySelector('.result__face--front span');
        // 画像が読めないときは、カード名だけの面を見せる
        this.img.addEventListener('error', () => { this.img.hidden = true; });
        root.querySelector('[data-act="replay"]').addEventListener('click', onReplay);
        root.querySelector('[data-act="close"]').addEventListener('click', onClose);
    }

    reset() {
        this.ctx?.revert();
        this.ctx = null;
        this.tl = null;
        this.el.sparks.replaceChildren();
        this.root.classList.remove('is-active');
    }

    /** 残りの演出を飛ばして最終状態にする */
    finish() {
        this.tl?.progress(1);
    }

    play({ rarity, card, score, config }, { onCovered, onDone }) {
        this.reset();
        const { el } = this;
        const { duration, spin, flash, rays, sparks } = config.reveal;
        const goal = config.end.type === 'goal';
        this.root.style.setProperty('--rc', config.color);
        this.root.classList.toggle('is-goal', goal);
        const url = cardImageUrl(card);
        this.img.hidden = !url;
        if (url) this.img.src = url;
        this.fallback.textContent = card.name;
        el.title.textContent = goal ? 'GOAL!' : 'GAME OVER';
        el.rarity.textContent = rarity;
        el.name.textContent = card.name;
        el.prize.textContent = card.result ?? '';
        const count = { value: 0 };
        const showCount = () => { this.number.textContent = Math.round(count.value).toLocaleString('en-US'); };
        showCount();
        this.root.classList.add('is-active');

        this.ctx = gsap.context(() => {
            const end = START + duration;
            const tl = gsap.timeline({ onComplete: onDone });
            this.tl = tl;
            tl.fromTo(el.shade, { autoAlpha: 0 }, { autoAlpha: 1, duration: START, onComplete: onCovered }, 0)
                .fromTo(el.title, { autoAlpha: 0, scale: 2.2 }, { autoAlpha: 1, scale: 1, duration: START, ease: 'power3.in' }, 0);

            // スコアとカードは同時に始まり、同時に止まる
            tl.fromTo(el.score, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, START)
                .fromTo(this.number, { scale: 0.2 }, { scale: 1, duration, ease: 'back.out(1.5)' }, START)
                .to(count, { value: score, duration, ease: 'power2.out', onUpdate: showCount }, START)
                .fromTo(el.card, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, START)
                .fromTo(el.card, { scale: 0.2, y: '30cqw' }, { scale: 1, y: 0, duration, ease: 'back.out(1.5)' }, START)
                .fromTo(el.inner, { rotationY: spin * 360 }, { rotationY: 0, duration, ease: 'power3.out' }, START);

            // レアリティに応じた光
            if (rays) {
                tl.fromTo(el.rays, { autoAlpha: 0, scale: 0.4 }, { autoAlpha: rays, scale: 1, duration, ease: 'power2.out' }, START);
                gsap.to(el.rays, { rotation: 360, duration: 26, repeat: -1, ease: 'none' });
            } else {
                gsap.set(el.rays, { autoAlpha: 0 });
            }
            if (flash) {
                tl.fromTo(el.flash, { autoAlpha: flash }, { autoAlpha: 0, duration: 0.7, ease: 'power2.out' }, START);
            }
            this.burst(tl, end - 0.15, sparks);

            tl.fromTo(el.info, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.3 }, end - 0.1)
                .fromTo(el.actions, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, end + 0.3);
        }, this.root);
    }

    burst(tl, at, count) {
        for (let i = 0; i < count; i++) {
            const p = document.createElement('i');
            this.el.sparks.appendChild(p);
            const a = Math.random() * Math.PI * 2;
            const d = 40 + Math.random() * 55;
            tl.fromTo(p,
                { x: 0, y: 0, autoAlpha: 1, scale: 0.6 + Math.random() * 1.4 },
                { x: `${Math.cos(a) * d}cqw`, y: `${Math.sin(a) * d}cqw`, autoAlpha: 0, duration: 0.7 + Math.random() * 0.5, ease: 'power3.out', immediateRender: false }, at);
        }
    }
}
