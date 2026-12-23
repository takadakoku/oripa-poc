import VerticalDrop from './VerticalDrop.js';
import { CHARACTERS } from './characters.js';
import { canEquip, canPremium, EQUIPMENT, EQUIPMENT_IDS } from './equipment.js';
import { ORDER } from './rarity.js';

// 確認用ページ。URL でも指定できる: ?rarity=UR&seed=123&character=mustache&equipment=full_armor&premium=1
const query = new URLSearchParams(location.search);
const valid = (key, list) => (list.includes(query.get(key)) ? query.get(key) : undefined);
const state = { rarity: valid('rarity', ORDER) ?? 'SSR', equipment: valid('equipment', EQUIPMENT_IDS), premium: { 1: true, 0: false }[query.get('premium')] };

const make = (tag, props, ...children) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
};
const buttons = ORDER.map((rarity) => make('button', { type: 'button', textContent: rarity, onclick: (e) => {
    state.rarity = rarity;
    play();
    e.target.blur();
} }));
const select = make('select', { onchange: () => {
    state.equipment = select.value || undefined;
    play();
    select.blur();
} }, make('option', { value: '', textContent: '装備: おまかせ' }), ...EQUIPMENT_IDS.map((id) => make('option', { value: id, textContent: EQUIPMENT[id].name })));
select.ariaLabel = '装備';
const premium = make('button', { type: 'button', textContent: '虹', title: 'プレミアム演出', onclick: () => {
    state.premium = state.premium ? undefined : true;
    play();
    premium.blur();
} });
const skip = make('button', { type: 'button', textContent: 'スキップ', onclick: () => {
    drop.skip();
    skip.blur();
} });

/** そのレアリティで使えない組み合わせは、おまかせに戻す */
function options() {
    const { rarity } = state;
    if (state.equipment && !canEquip(state.equipment, rarity)) state.equipment = undefined;
    if (state.premium && !canPremium(rarity)) state.premium = undefined;
    [...select.options].forEach((o) => (o.disabled = !!o.value && !canEquip(o.value, rarity)));
    select.value = state.equipment ?? '';
    premium.disabled = !canPremium(rarity);
    premium.setAttribute('aria-pressed', state.premium === true);
    buttons.forEach((b) => b.setAttribute('aria-pressed', b.textContent === rarity));
    return { rarity, card: { id: rarity, rarity, name: `サンプルカード ${rarity}` }, equipment: state.equipment, premium: state.premium };
}
const play = () => drop.play(options());

// 先にボタンを並べて、ゲームに使える高さを確定させる
document.getElementById('bar').append(make('div', {}, select, premium, skip), make('div', {}, ...buttons));
const drop = new VerticalDrop(document.getElementById('game'), {
    ...options(),
    seed: Number(query.get('seed')) || undefined,
    character: valid('character', CHARACTERS),
    onFinish: (result) => console.info('[VerticalDrop] finish', result),
});

if (import.meta.env.DEV) Object.assign(window, { __drop: drop, __game: drop.game });
