const FONT = '"Arial Black", "Hiragino Sans", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif';

const SLAB = '"Rockwell", "Rockwell Nova", "Clarendon", "Roboto Slab", "DejaVu Serif", Georgia, "Noto Serif", "Hiragino Mincho ProN", serif';

/** ロゴ・GAME OVER・レアリティ用の、太いスラブセリフ */
export function titleStyle(size, color, stroke) {
    return { ...textStyle(size, color, stroke, 0.16), fontFamily: SLAB, fontStyle: 'bold' };
}

/** 白い文字を、色の付いた太い縁で囲む */
export function labelStyle(size, stroke) {
    return textStyle(size, '#ffffff', stroke, 0.3);
}

/** 演出で使う文字のスタイル。端末にある太いゴシック体と縁取り */
export function textStyle(size, color = '#ffffff', stroke = '#1c1a18', width = 0.14) {
    return {
        fontFamily: FONT,
        fontStyle: '900',
        fontSize: `${size}px`,
        color,
        stroke,
        strokeThickness: size * width,
        padding: { x: 10, y: size * 0.25 },
        resolution: 2,
    };
}

/** 「ガッ！」などの擬音。color は縁の色。飛び出して、カクカク動いて消える */
export function popText(scene, x, y, text, { size = 34, color = '#c4161c', hold = 420 } = {}) {
    const t = scene.add.text(x, y, text, textStyle(size, '#ffffff', color, 0.22)).setOrigin(0.5).setDepth(60).setAngle(Math.random() * 24 - 12);
    const s = t.scale;
    t.setScale(s * 0.3);
    scene.tweens.add({ targets: t, scale: s, duration: 130, ease: 'Back.easeOut' });
    scene.tweens.add({
        targets: t, y: y - 46, alpha: 0, delay: hold, duration: 260, ease: 'Stepped', easeParams: [4],
        onComplete: () => t.destroy(),
    });
    return t;
}

/** GAME OVER。上から落ちてきて、少し揺れて止まる */
export function slamText(scene, x, y, text) {
    const t = scene.add.text(x, y, text, titleStyle(56, '#ffffff', '#c4161c')).setOrigin(0.5).setDepth(70).setAngle(-4);
    const s = t.scale;
    t.setScale(s * 3);
    scene.tweens.chain({
        targets: t,
        tweens: [
            { scale: s, duration: 180, ease: 'Quad.easeIn' },
            { angle: 3, duration: 70 },
            { angle: -3, duration: 90 },
        ],
    });
    return t;
}

/** 床から飛び出し、少し跳ねて着地する */
export function cardBounce(scene, card, { floorY, jump, onLand, onDone }) {
    const { scaleX: sx, scaleY: sy } = card;
    card.setPosition(card.x, floorY + 40).setScale(sx * 0.3, sy * 0.3).setAngle(-14).setVisible(true);
    return scene.tweens.chain({
        targets: card,
        tweens: [
            { y: floorY - jump, scaleX: sx, scaleY: sy, angle: 6, duration: 330, ease: 'Quad.easeOut' },
            { y: floorY, angle: 0, duration: 240, ease: 'Quad.easeIn', onComplete: onLand },
            { scaleX: sx * 1.12, scaleY: sy * 0.88, duration: 70, yoyo: true },
            { y: floorY - jump * 0.3, angle: -2, duration: 150, ease: 'Quad.easeOut' },
            { y: floorY, angle: 0, duration: 150, ease: 'Quad.easeIn' },
            { scaleX: sx * 1.05, scaleY: sy * 0.95, duration: 60, yoyo: true },
        ],
        onComplete: onDone,
    });
}
