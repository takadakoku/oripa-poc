import './demo/demo.css';
import SpikeDropGame from './spike-drop/SpikeDropGame.js';
import { RARITY_ORDER } from './spike-drop/config/rarityConfig.js';
import { CHARACTERS } from './spike-drop/config/characterConfig.js';
import { SAMPLE_CARDS } from './demo/sampleCards.js';

// 確認用ページ。URL パラメータ: ?rarity=UR&character=bicycle&autoplay=1
const query = new URLSearchParams(location.search);
const pick = (value, list, fallback) => (list.includes(value) ? value : fallback);
let rarity = pick(query.get('rarity')?.toUpperCase(), RARITY_ORDER, 'SSR');
let character = pick(query.get('character'), Object.keys(CHARACTERS), 'random');

const options = () => ({ rarity, card: SAMPLE_CARDS[rarity], character });

const game = new SpikeDropGame(document.getElementById('game'), {
    ...options(),
    soundEnabled: true,
    onFinish: (result) => console.info('[SpikeDrop] finish', result),
});
if (query.has('autoplay')) game.start();

const buttons = RARITY_ORDER.map((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = r;
    b.addEventListener('click', () => {
        rarity = r;
        game.reset(options());
        render();
    });
    return b;
});
document.getElementById('rarities').append(...buttons);

const select = document.getElementById('character');
select.append(new Option('ランダム', 'random'), ...Object.entries(CHARACTERS).map(([id, { name }]) => new Option(name, id)));
select.value = character;
select.addEventListener('change', () => {
    character = select.value;
    game.reset(options());
});

function render() {
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === rarity)));
}
render();

if (import.meta.env.DEV) window.__spike = game;
