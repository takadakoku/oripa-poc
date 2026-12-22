import './styles/demo.css';
import FallGame from './FallGame.js';
import { RARITY_ORDER } from './config/rarities.js';

// 確認用ページ。URL パラメータ: ?rarity=UR&autoplay=1
const query = new URLSearchParams(location.search);
const requested = query.get('rarity')?.toUpperCase();

// 本番ではサーバーの抽選結果をここに渡す
const gameConfig = {
    rarity: RARITY_ORDER.includes(requested) ? requested : 'SSR',
};

const bar = document.getElementById('bar');
const buttons = RARITY_ORDER.map((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = r;
    b.addEventListener('click', () => {
        game.setResult({ rarity: r });
        if (game.state === 'finished') game.start();
        renderBar();
    });
    bar.appendChild(b);
    return b;
});

let autoplay = query.has('autoplay');
const game = new FallGame(document.getElementById('game'), {
    ...gameConfig,
    onStateChange: (state) => {
        // コンストラクタの中からも呼ばれるため、game の参照は次のタイミングまで待つ
        queueMicrotask(() => {
            renderBar();
            if (state === 'idle' && autoplay) {
                autoplay = false;
                game.start();
            }
        });
    },
    onComplete: (info) => console.info('[FallGame] complete', info),
});

function renderBar() {
    const busy = !['idle', 'finished'].includes(game.state);
    buttons.forEach((b) => {
        b.disabled = busy;
        b.setAttribute('aria-pressed', String(b.textContent === game.rarity));
    });
}

if (import.meta.env.DEV) window.__fall = game;
