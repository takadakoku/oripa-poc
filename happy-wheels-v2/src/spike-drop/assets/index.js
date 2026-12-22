/**
 * assets/ に置いた素材を集める。ファイルを置くだけで、コードで描いた仮素材・仮の効果音と差し替わる。
 * キーは拡張子を除いたパス（例: characters/bicycle/head_calm、spikes/normal_0、sounds/hit）。
 */
const collect = (files) => Object.fromEntries(
    Object.entries(files).map(([path, url]) => [path.replace(/^\.\//, '').replace(/\.\w+$/, ''), url]),
);

export const IMAGES = collect(import.meta.glob('./{characters,spikes,backgrounds,effects}/**/*.{png,jpg,jpeg,webp,svg}', { eager: true, query: '?url', import: 'default' }));
export const AUDIO = collect(import.meta.glob('./sounds/*.{mp3,ogg,wav,m4a}', { eager: true, query: '?url', import: 'default' }));
