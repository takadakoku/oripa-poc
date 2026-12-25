import LorryOripa from './LorryOripa.js';
import { SOUND } from './config.js';
import { RARITY_IDS } from './rarity.js';

// 確認用ページ。URL でも指定できる: ?rarity=UR&seed=123&quality=low
const query = new URLSearchParams(location.search);
const SCORES = { N: 100, R: 500, SR: 2000, SSR: 12000, UR: 77777 };
let rarity = RARITY_IDS.includes(query.get('rarity')) ? query.get('rarity') : 'N';
const result = () => ({ rarity, card: { id: 1, name: 'サンプルカード' }, score: SCORES[rarity] });

const bar = document.getElementById('bar');
const button = (textContent, onclick) => Object.assign(document.createElement('button'), { type: 'button', textContent, onclick: (e) => { onclick(); e.currentTarget.blur(); } });
const rarities = RARITY_IDS.map((id) => button(id, () => { rarity = id; mark(); oripa.play(result()); }));
const mark = () => rarities.forEach((b, i) => b.setAttribute('aria-pressed', RARITY_IDS[i] === rarity));
const volume = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 1, step: 0.05, value: SOUND.volume, ariaLabel: '音量', oninput: () => oripa.setVolume(Number(volume.value)) });
const row = (...children) => { const d = document.createElement('div'); d.append(...children); return d; };
const label = Object.assign(document.createElement('label'), { textContent: '音量' });
label.append(volume);
bar.append(row(...rarities), row(button('もう一度', () => oripa.play()), button('スキップ', () => oripa.skip()), label));
mark();

const oripa = new LorryOripa(document.getElementById('stage'), {
    ...result(),
    seed: Number(query.get('seed')) || undefined,
    quality: ['low', 'medium', 'high'].includes(query.get('quality')) ? query.get('quality') : 'auto',
    onFinish: (r) => console.info('[LorryOripa] finish', r),
});
if (import.meta.env.DEV) window.__oripa = oripa;
