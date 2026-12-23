const MAX_HEIGHT = 1200; // これより大きい画像は縮小して GPU メモリを抑える
export const PLACEHOLDER_KEY = 'card-placeholder';
let count = 0;

/** 画像を読み込めるまで・読み込めなかったときに出す、無地のカード */
export function createPlaceholder(game) {
    if (game.textures.exists(PLACEHOLDER_KEY)) return;
    const tex = game.textures.createCanvas(PLACEHOLDER_KEY, 630, 880);
    const ctx = tex.getContext();
    ctx.fillStyle = '#1c1a18';
    ctx.fillRect(0, 0, 630, 880);
    ctx.fillStyle = '#efe7d2';
    ctx.fillRect(16, 16, 598, 848);
    ctx.fillStyle = '#cbbf9f';
    ctx.fillRect(56, 56, 518, 768);
    ctx.fillStyle = '#efe7d2';
    ctx.font = '900 300px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 315, 450);
    tex.refresh();
}

/**
 * 外から渡されたカード画像をテクスチャにして、そのキーを返す。失敗しても演出は止めず、無地のカードにする。
 * 別ドメインの画像は、配信側に CORS（Access-Control-Allow-Origin）の許可が必要。
 */
export async function loadCardTexture(game, url) {
    try {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error('読み込めません'));
            img.src = url;
        });
        const w = img.naturalWidth || 630; // 大きさの指定がない SVG は 0 になる
        const h = img.naturalHeight || 880;
        const k = Math.min(1, MAX_HEIGHT / h);
        const key = `card-${++count}`;
        const tex = game.textures.createCanvas(key, Math.round(w * k), Math.round(h * k));
        tex.getContext().drawImage(img, 0, 0, tex.width, tex.height);
        tex.refresh();
        return key;
    } catch (e) {
        console.warn(`[SpikeDrop] カード画像を表示できません: ${url}`, e);
        return PLACEHOLDER_KEY;
    }
}
