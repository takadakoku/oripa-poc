import VerticalDrop from './VerticalDrop.js';
import { ORDER } from './rarity.js';

// 確認用ページ。URL でも指定できる: ?rarity=UR&seed=123&character=mustache
const query = new URLSearchParams(location.search);
const card = (rarity) => ({ id: rarity, rarity, name: `サンプルカード ${rarity}` });
const first = ORDER.includes(query.get('rarity')) ? query.get('rarity') : 'SSR';

// 先にボタンを並べて、ゲームに使える高さを確定させる
const buttons = ORDER.map((rarity) => {
    const b = document.createElement('button');
    b.textContent = rarity;
    b.onclick = () => {
        drop.play({ rarity, card: card(rarity) });
        mark(rarity);
        b.blur();
    };
    return b;
});
const mark = (rarity) => buttons.forEach((b) => b.setAttribute('aria-pressed', b.textContent === rarity));
document.getElementById('bar').append(...buttons);
mark(first);

const drop = new VerticalDrop(document.getElementById('game'), {
    rarity: first,
    card: card(first),
    seed: Number(query.get('seed')) || undefined,
    character: query.get('character') ?? undefined,
    onFinish: (result) => console.info('[VerticalDrop] finish', result),
});

if (import.meta.env.DEV) Object.assign(window, { __drop: drop, __game: drop.game });
