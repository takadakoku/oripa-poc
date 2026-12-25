const CSS = `
.lorry{position:relative;width:100%;height:100%;overflow:hidden;background:#a9dcf8;font-family:"Hiragino Sans","Noto Sans JP",sans-serif;color:#fff;-webkit-user-select:none;user-select:none}
.lorry canvas{display:block;position:absolute;inset:0;width:100%;height:100%}
.lorry-flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.lorry-cover{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;background:#1f2b48;border:0;color:#fff;font:700 18px/1.4 inherit;font-family:inherit;transition:opacity .4s;width:100%}
.lorry-cover[data-state=tap]{background:#16203a99;cursor:pointer}
.lorry-cover[hidden]{display:none}
.lorry-cover i{display:block;width:200px;height:8px;border-radius:4px;background:#ffffff2e;overflow:hidden}
.lorry-cover i::after{content:"";display:block;height:100%;width:calc(var(--p,0)*100%);background:#f2b565;transition:width .2s}
.lorry-cover[data-state=tap] i,.lorry-cover[data-state=error] i{display:none}
.lorry-result{position:absolute;left:50%;bottom:max(5%,16px);width:min(86%,400px);transform:translate(-50%,24px);opacity:0;padding:12px 18px 14px;box-sizing:border-box;border-radius:14px;background:#141a30e0;border:2px solid var(--accent);text-align:center;transition:transform .45s cubic-bezier(.2,1.3,.4,1),opacity .25s;pointer-events:none}
.lorry-result.on{transform:translate(-50%,0);opacity:1}
.lorry-result b{display:inline-block;min-width:2.2em;padding:2px 12px;border-radius:99px;background:var(--badge);color:#141a30;font-size:18px;font-weight:900}
.lorry-result h2{margin:6px 0 2px;font-size:clamp(18px,5vw,23px);line-height:1.3;overflow-wrap:anywhere}
.lorry-result p{margin:0;font-size:15px;color:#dfe5f5}
.lorry-result strong{font-size:21px;color:#fff;font-variant-numeric:tabular-nums}
@media (orientation:landscape) and (max-height:560px){.lorry-result{left:auto;right:3%;bottom:auto;top:50%;width:min(30%,300px);transform:translate(24px,-50%)}.lorry-result.on{transform:translate(0,-50%)}}
`;

/** 画面の上に重ねる文字（読み込み、開始の合図、結果） */
export default class Overlay {
    constructor(element) {
        const make = (tag, className, parent) => { const e = document.createElement(tag); e.className = className; parent?.append(e); return e; };
        this.root = make('div', 'lorry', element);
        const style = document.createElement('style');
        style.textContent = CSS;
        this.canvas = make('canvas', '', this.root);
        this.flashing = make('div', 'lorry-flash', this.root);
        this.result = make('div', 'lorry-result', this.root);
        this.result.setAttribute('role', 'status');
        this.cover = make('button', 'lorry-cover', this.root);
        this.cover.type = 'button';
        this.text = document.createElement('span');
        this.cover.append(this.text, document.createElement('i'));
        this.root.append(style);
        this.progress(0);
    }

    progress(p) { this.cover.dataset.state = 'load'; this.text.textContent = '読み込み中'; this.cover.style.setProperty('--p', p); }

    error(message) { this.cover.dataset.state = 'error'; this.text.textContent = message; this.cover.hidden = false; }

    hideCover() { this.cover.hidden = true; }

    /** 音を出すには画面に触れてもらう必要があるときの、開始の合図 */
    waitTap() {
        this.cover.dataset.state = 'tap';
        this.text.textContent = 'タップしてスタート';
        this.cover.hidden = false;
        return new Promise((resolve) => { this.cover.onclick = () => { this.cover.onclick = null; this.hideCover(); resolve(); }; });
    }

    flash(power) { this.flashing.animate([{ opacity: power }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }); }

    clear() { this.result.classList.remove('on'); }

    show({ card, rarity, score }, fx) {
        const line = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
        this.result.style.setProperty('--accent', fx.accent);
        this.result.style.setProperty('--badge', fx.rainbow ? 'linear-gradient(90deg,#ff8dc0,#ffe07a,#8af5bd,#86ceff,#cda3ff)' : fx.color);
        const p = line('p', 'カードを獲得しました');
        this.result.replaceChildren(line('b', rarity), line('h2', card.name), p);
        if (score !== undefined) {
            const s = line('p', 'スコア ');
            const n = line('strong', '0');
            s.append(n);
            this.result.append(s);
            const begin = performance.now();
            const tick = () => {
                const k = Math.min(1, (performance.now() - begin) / 700);
                n.textContent = Math.round(score * (1 - (1 - k) ** 3)).toLocaleString('ja-JP');
                if (k < 1 && n.isConnected) requestAnimationFrame(tick);
            };
            tick();
        }
        this.result.classList.add('on');
    }

    destroy() { this.root.remove(); }
}
