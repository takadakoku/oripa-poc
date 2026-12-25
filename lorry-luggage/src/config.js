/** 演出の時間（秒）。すべて物語の中の時刻で、スローモーション中は実時間がこれより長くなる */
export const TIME = {
    impact: 5.4, // 積み荷が橋に当たる
    flight: 1.3, // 開封する箱が荷台から歩道橋へ飛ぶ時間
    approach: 1.0, // 着地から、箱へ近づき始めるまで
    hands: 1.9, // 着地から、手が出るまで
    tape: 2.75, // 着地から、テープを剥がし始めるまで
    open: 3.75, // 着地から、フタが開き始めるまで
    card: 4.75, // 着地から、カードが浮かび始めるまで
    reveal: 7.0, // 着地から、カードの表が見えて結果が出るまで
    finish: 8.6, // 着地から、演出の終わりまで
};

/** トラックの走り */
export const DRIVE = { speed: 12, brake: 10 };

/** 衝突の瞬間のスローモーション。rate は時間の進む速さ */
export const SLOW = { from: -0.03, to: 0.34, back: 0.75 };

/** 端末の性能に応じた描画品質。auto は medium（スマートフォン）か high から始めて、重ければ下げる */
export const QUALITY = {
    low: { pixelRatio: 1, shadow: 1024, outline: false, particles: 0.45, trees: 0.5 },
    medium: { pixelRatio: 1.5, shadow: 1536, outline: true, particles: 0.75, trees: 0.8 },
    high: { pixelRatio: 2, shadow: 2048, outline: true, particles: 1, trees: 1 },
};
export const MIN_FPS = 40; // これを下回り続けたら解像度を下げる

/** BGM。url を入れると流れる */
export const SOUND = { volume: 0.7, bgm: { url: '', volume: 0.35 } };
