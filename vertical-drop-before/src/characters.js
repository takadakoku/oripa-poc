/** 体の絵。assets/characters/<名前>/<パーツ>.png を集める。右向きで、解像度は 5 倍。
 * 使うのは mustache だけ。ほかの人（beard / visor / beanie）も出すなら、下の mustache を * や {mustache,beard} に変える */
const files = import.meta.glob('./assets/characters/mustache/*.png', { eager: true, query: '?url', import: 'default' });

/** テクスチャ名（例: mustache/head_calm）→ URL */
export const IMAGES = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice('./assets/characters/'.length, -4), url]));
export const CHARACTERS = [...new Set(Object.keys(IMAGES).map((key) => key.split('/')[0]))];
export const ART_RES = 5;
/** 肌の色。パンツ一丁のときの体に使う */
export const SKINS = { mustache: '#f3c79c', beard: '#eab48c', visor: '#f7cfae', beanie: '#b9805a' };
