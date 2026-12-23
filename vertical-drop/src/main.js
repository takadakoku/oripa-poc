import VerticalDrop from './VerticalDrop.js';
import { CHARACTERS } from './characters.js';
import { canEquip, canPremium, EQUIPMENT, EQUIPMENT_IDS } from './equipment.js';
import { ZONE_IDS, ZONES } from './zones.js';

// 確認用ページ。URL でも指定できる: ?zone=gold&seed=123&equipment=full_armor&premium=1
const query = new URLSearchParams(location.search);
const valid = (key, list) => (list.includes(query.get(key)) ? query.get(key) : undefined);
const state = { zone: valid('zone', ZONE_IDS), equipment: valid('equipment', EQUIPMENT_IDS), premium: { 1: true, 0: false }[query.get('premium')] };

const make = (tag, props, ...children) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
};
const buttons = [undefined, ...ZONE_IDS].map((zone) => make('button', { type: 'button', textContent: zone ? ZONES[zone].name : 'おまかせ', title: '終わる色', onclick: (e) => {
    state.zone = zone;
    play();
    e.target.blur();
} }));
const select = make('select', { onchange: () => {
    state.equipment = select.value || undefined;
    freeZone();
    play();
    select.blur();
} }, make('option', { value: '', textContent: '装備: おまかせ' }), ...EQUIPMENT_IDS.map((id) => make('option', { value: id, textContent: EQUIPMENT[id].name })));
select.ariaLabel = '装備';
const premium = make('button', { type: 'button', textContent: '虹', title: 'プレミアム演出', onclick: () => {
    state.premium = state.premium ? undefined : true;
    freeZone();
    play();
    premium.blur();
} });
const skip = make('button', { type: 'button', textContent: 'スキップ', onclick: () => {
    drop.skip();
    skip.blur();
} });

/** 選んだ装備や虹が今の色で使えないときは、色のほうをおまかせに戻す（後から選んだものを優先する） */
function freeZone() {
    const { zone, equipment, premium } = state;
    if (zone && ((equipment && !canEquip(equipment, zone)) || (premium && !canPremium(zone)))) state.zone = undefined;
}

/** 選んだ色で使えない装備や虹は、おまかせに戻す */
function options() {
    const { zone } = state;
    if (zone && state.equipment && !canEquip(state.equipment, zone)) state.equipment = undefined;
    if (zone && state.premium && !canPremium(zone)) state.premium = undefined;
    select.value = state.equipment ?? '';
    premium.setAttribute('aria-pressed', state.premium === true);
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', ZONE_IDS[i - 1] === zone));
    return { zone, card: { id: 1, name: 'サンプルカード' }, equipment: state.equipment, premium: state.premium };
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
