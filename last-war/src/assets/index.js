/**
 * src/assets/ 以下の素材ファイルを URL に解決する。
 * ここにファイルを置くだけで差し替えできるよう、Vite の import.meta.glob で一括登録している。
 */
const files = import.meta.glob('./**/*.{png,jpg,jpeg,webp,svg,gif,mp3,ogg,wav,m4a}', {
    eager: true,
    query: '?url',
    import: 'default',
});

/** 'images/soldier.png' のような相対パスから URL を返す（存在しなければ null） */
export function assetUrl(path) {
    if (!path) return null;
    if (/^(https?:|data:|blob:)/.test(path)) return path;
    const clean = path.replace(/^\/?(src\/)?assets\//, '').replace(/^\.?\//, '');
    return files[`./${clean}`] ?? null;
}
