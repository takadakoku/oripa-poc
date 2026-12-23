/** 確認用の仮カード。本番ではサーバーの抽選結果に含まれるカード情報を渡す */
const images = import.meta.glob('./cards/*.svg', { eager: true, query: '?url', import: 'default' });

export const SAMPLE_CARDS = Object.fromEntries(
    ['N', 'R', 'SR', 'SSR', 'UR'].map((rarity, i) => [
        rarity,
        { id: 1001 + i, name: `サンプルカード ${rarity}`, image: images[`./cards/${rarity.toLowerCase()}.svg`], rarity },
    ]),
);
