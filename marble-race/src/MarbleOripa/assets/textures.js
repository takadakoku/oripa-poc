/** Canvas で描く絵。画像ファイルは使わない。大きさは仮想画面の長さで指定し、SCALE 倍の解像度で描く */
export const SCALE = 3;

/** 原点が中央の Canvas テクスチャを作る。同じ名前があれば作り直さない */
export function paint(scene, key, width, height, draw, scale = SCALE) {
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, Math.ceil(width * scale), Math.ceil(height * scale));
    const ctx = texture.getContext();
    ctx.translate(texture.width / 2, texture.height / 2);
    ctx.scale(scale, scale);
    draw(ctx);
    texture.refresh();
    return key;
}

/** paint() で作った絵を、仮想画面の大きさで置く */
export const place = (scene, x, y, key, scale = SCALE) => scene.add.image(x, y, key).setScale(1 / scale);

/** '#rrggbb' を白（amount > 0）か黒（amount < 0）へ寄せた色 */
function shift(hex, amount, alpha = 1) {
    const to = amount > 0 ? 255 : 0;
    const rgb = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - Math.abs(amount)) + to * Math.abs(amount)));
    return `rgba(${rgb.join(',')},${alpha})`;
}

/** 色ごとの玉の絵の名前 */
export const marbleKeys = (color) => ({ body: `mg-marble-${color}`, gloss: `mg-gloss-${color}` });

/** 破片や光の尾に使う数値の色 */
export const tintOf = (color) => parseInt(color.slice(1), 16);

function paintMarble(scene, r, color) {
    const keys = marbleKeys(color);

    // 玉の本体。中の模様ごと回転する
    paint(scene, keys.body, r * 2 + 2, r * 2 + 2, (ctx) => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = color;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.lineCap = 'round';
        for (const [line, width, bend] of [[shift(color, -0.45), r * 0.62, 0.5], [shift(color, 0.4), r * 0.26, 0.42], [shift(color, 0.8), r * 0.09, 0.36]]) {
            ctx.strokeStyle = line;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(-r * 0.8, r * bend);
            ctx.bezierCurveTo(-r * 0.2, -r * 0.9, r * 0.2, r * 0.9, r * 0.8, -r * bend);
            ctx.stroke();
        }
    }, 8);

    // 光沢と陰。光の向きは変わらないので回転させない
    paint(scene, keys.gloss, r * 2 + 2, r * 2 + 2, (ctx) => {
        const shade = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
        shade.addColorStop(0, shift(color, 0.3, 0.55));
        shade.addColorStop(0.45, shift(color, 0, 0.25));
        shade.addColorStop(0.8, shift(color, -0.5, 0.6));
        shade.addColorStop(1, shift(color, -0.78, 0.92));
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        // 下側の照り返し
        ctx.strokeStyle = shift(color, 0.55, 0.6);
        ctx.lineWidth = r * 0.12;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, Math.PI * 0.18, Math.PI * 0.62);
        ctx.stroke();
        // 映り込み
        const shine = ctx.createRadialGradient(-r * 0.36, -r * 0.42, 0, -r * 0.36, -r * 0.42, r * 0.42);
        shine.addColorStop(0, 'rgba(255,255,255,1)');
        shine.addColorStop(0.4, 'rgba(255,255,255,0.85)');
        shine.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = shine;
        ctx.save();
        ctx.translate(-r * 0.36, -r * 0.42);
        ctx.rotate(-0.7);
        ctx.scale(1, 0.62);
        ctx.translate(r * 0.36, r * 0.42);
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
    }, 8);
}

export function paintCommon(scene, { radius: r, colors }) {
    colors.forEach((color) => paintMarble(scene, r, color));

    const soft = (key, size, stops) => paint(scene, key, size, size, (ctx) => {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size / 2);
        stops.forEach(([at, color]) => g.addColorStop(at, color));
        ctx.fillStyle = g;
        ctx.fillRect(-size / 2, -size / 2, size, size);
    }, 2);
    soft('mg-shadow', r * 3, [[0, 'rgba(0,0,0,0.75)'], [0.55, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
    soft('mg-glow', 64, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
    soft('mg-spark', 12, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]);

    paint(scene, 'mg-shock', 64, 64, (ctx) => {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, 27, 0, Math.PI * 2);
        ctx.stroke();
    });
}
