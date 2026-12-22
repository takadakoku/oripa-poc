import { RARITY_ORDER } from '../config/gameConfig.js';

/**
 * 開発・検証用の操作パネル。
 * DOM の生成とボタン状態の切り替えだけを担当し、再生処理は PlaybackController に任せる。
 */
export default class ControlPanel {
    /** DOM だけ先に作る（画面サイズの計算にパネルの高さが要るため） */
    constructor(root) {
        this.root = root;
        root.innerHTML = `
            <div class="panel__row">
                <button class="btn btn--primary" data-cmd="start">START</button>
                <button class="btn" data-cmd="pause">PAUSE</button>
                <button class="btn" data-cmd="resume">RESUME</button>
                <button class="btn" data-cmd="replay">REPLAY</button>
                <button class="btn" data-cmd="skip">SKIP</button>
            </div>
            <div class="panel__row panel__row--sub">
                <div class="seg" role="radiogroup" aria-label="演出選択">
                    ${RARITY_ORDER.map((r) => `<button class="seg__btn" role="radio" data-rarity="${r}">${r}</button>`).join('')}
                </div>
                <span class="panel__status" data-status></span>
            </div>`;
    }

    /** 再生制御とつなぐ */
    connect(playback) {
        const root = this.root;
        this.playback = playback;
        this.buttons = {};
        root.querySelectorAll('[data-cmd]').forEach((b) => {
            this.buttons[b.dataset.cmd] = b;
            b.addEventListener('click', () => this.command(b.dataset.cmd));
        });
        root.querySelectorAll('[data-rarity]').forEach((b) => {
            b.addEventListener('click', () => playback.setRarity(b.dataset.rarity));
        });
        this.status = root.querySelector('[data-status]');

        // キーボード（PC での検証用）
        window.addEventListener('keydown', (e) => {
            if (e.target instanceof HTMLInputElement) return;
            const map = { ' ': 'toggle', Enter: 'start', r: 'replay', s: 'skip' };
            const cmd = map[e.key];
            if (!cmd) return;
            e.preventDefault();
            this.command(cmd);
        });

        playback.onChange(() => this.render());
    }

    command(cmd) {
        const p = this.playback;
        ({
            start: () => p.start(),
            pause: () => p.pause(),
            resume: () => p.resume(),
            toggle: () => (p.state === 'idle' || p.state === 'finished' ? p.start() : p.togglePause()),
            replay: () => p.replay(),
            skip: () => p.skip(),
        })[cmd]?.();
    }

    render() {
        const p = this.playback;
        const s = p.state;
        this.buttons.start.disabled = !(s === 'idle' || s === 'finished');
        this.buttons.pause.disabled = s !== 'playing';
        this.buttons.resume.disabled = s !== 'paused';
        this.buttons.replay.disabled = s === 'loading' || s === 'idle';
        this.buttons.skip.disabled = !(s === 'playing' || s === 'paused');

        this.root.querySelectorAll('[data-rarity]').forEach((b) => {
            const on = b.dataset.rarity === p.rarity;
            b.classList.toggle('is-active', on);
            b.setAttribute('aria-checked', String(on));
        });

        const label = { loading: 'LOADING…', idle: 'READY', playing: 'PLAYING', paused: 'PAUSED', finished: 'FINISHED' }[s];
        this.status.textContent = s === 'playing' || s === 'paused' ? `${label} · 選択は次回再生から` : label;
        this.status.dataset.state = s;
    }
}
