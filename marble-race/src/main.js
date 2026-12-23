import MarbleGame from './MarbleOripa/MarbleGame.js';

// 確認用ページ。URL でも指定できる: ?seed=123&max=50&interval=500&rarity=SSR
const query = new URLSearchParams(location.search);
const rarity = query.get('rarity') ?? 'N';
const max = Number(query.get('max'));
const interval = Number(query.get('interval'));

const game = new MarbleGame(document.getElementById('game'), {
    rarity,
    card: { name: 'サンプルカード', rarity },
    seed: Number(query.get('seed')) || undefined,
    config: {
        marbleConfig: { ...(max > 0 && { maxCount: max }), ...(interval > 0 && { spawnInterval: interval }) },
        multiplierConfig: { enabled: query.get('multiplier') === '1' },
    },
    onFinish: (result) => console.info('[MarbleOripa] finish', result),
});

document.getElementById('replay').onclick = (e) => {
    game.play();
    e.currentTarget.blur();
};

if (import.meta.env.DEV) window.__marble = game;
