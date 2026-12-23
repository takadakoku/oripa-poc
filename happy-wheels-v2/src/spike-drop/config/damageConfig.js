/**
 * 身体の破損とゲームオーバーの設定。
 *
 * characters  キャラクターごとの壊れるパーツ。ここに書いたパーツだけが外れる
 *   parts          パーツ ID → { unit: 物理側の部位名, toughness: 外れるまでのダメージ量（1 回の接触で perHit ずつ溜まる） }
 *   criticalParts  失うとゲームオーバーになるパーツ（gameOverEnabled のレアリティのみ）
 *   damageEnabled  false なら何も壊れない
 *
 * 腕と脚は 2 段階で壊れる。まずひじ・ひざから先が外れ（DAMAGED）、次に付け根から外れる（DETACHED）。
 * body（胴体）が外れるとは、腰から下（脚と乗り物）がちぎれること。
 *
 * rarity
 *   gameOverEnabled 致命的パーツを失うか targetDepth に着くと、トゲに引っかかってゲームオーバーになる。false なら必ず最下部まで落ちる
 *   targetDepth     終わる深さ（ステージ全体に対する割合）。着くまでの時間は rarityConfig.js の targetDuration
 *   criticalFrom    致命的パーツが外れ始める深さ。それより手前では傷が溜まるだけで外れず、
 *                   ここから先で限界を超えていれば、次の接触がとどめになる（早く終わりすぎないように）
 *   perHit          1 回の接触で溜まるダメージ
 *   maxDetach       落下中に外れる回数の上限。深さに応じて少しずつ解放され、最後まで壊れ続ける
 *   keepLimbs       落下中、ひじ・ひざから先まで揃った手足をこの数だけ残す（最後にもがけるように）
 *   burst           飛び散る勢い
 *   struggleDuration / struggleDetach  もがく時間(ms。省略時は gameOver の値) / その間に外れる回数
 */
const LIMBS = {
    leftArm: { unit: 'armL', toughness: 1 },
    rightArm: { unit: 'armR', toughness: 1 },
    leftLeg: { unit: 'legL', toughness: 1 },
    rightLeg: { unit: 'legR', toughness: 1 },
};
const CORE = {
    head: { unit: 'head', toughness: 2 },
    body: { unit: 'torso', toughness: 3 },
};

export const damageConfig = {
    characters: {
        bicycle: {
            parts: {
                ...CORE,
                ...LIMBS,
                bicycle: { unit: 'vehicle', toughness: 2 },
                frontWheel: { unit: 'wheelF', toughness: 1 },
                rearWheel: { unit: 'wheelB', toughness: 1 },
            },
            criticalParts: ['head', 'body'],
            damageEnabled: true,
        },
        wheelchair: {
            parts: {
                ...CORE,
                ...LIMBS,
                wheelchair: { unit: 'vehicle', toughness: 2.5 },
                largeWheel: { unit: 'wheelB', toughness: 1.5 },
                smallWheel: { unit: 'wheelF', toughness: 1 },
            },
            criticalParts: ['head', 'body'],
            damageEnabled: true,
        },
        segway: {
            parts: {
                ...CORE,
                ...LIMBS,
                segway: { unit: 'vehicle', toughness: 2 }, // 車輪は車体と一体
            },
            criticalParts: ['head', 'body'],
            damageEnabled: true,
        },
        skateboard: {
            parts: {
                ...CORE,
                ...LIMBS,
                skateboard: { unit: 'vehicle', toughness: 1.5 },
                frontWheel: { unit: 'wheelF', toughness: 1 },
                rearWheel: { unit: 'wheelB', toughness: 1 },
            },
            criticalParts: ['head', 'body'],
            damageEnabled: true,
        },
    },

    rarity: {
        N: { gameOverEnabled: true, targetDepth: 0.2, criticalFrom: 0.125, perHit: 1, maxDetach: 6, keepLimbs: 2, burst: 1.3, struggleDuration: 7500, struggleDetach: 2 },
        R: { gameOverEnabled: true, targetDepth: 0.35, criticalFrom: 0.275, perHit: 1, maxDetach: 6, keepLimbs: 2, burst: 1.1, struggleDetach: 2 },
        SR: { gameOverEnabled: true, targetDepth: 0.5, criticalFrom: 0.425, perHit: 0.7, maxDetach: 7, keepLimbs: 2, burst: 1, struggleDuration: 7000, struggleDetach: 2 },
        SSR: { gameOverEnabled: true, targetDepth: 0.75, criticalFrom: 0.675, perHit: 0.7, maxDetach: 8, keepLimbs: 2, burst: 1.2, struggleDuration: 8000, struggleDetach: 2 },
        UR: { gameOverEnabled: false, targetDepth: 1, criticalFrom: 0.5, perHit: 0.6, maxDetach: 11, keepLimbs: 1, burst: 1.3 },
    },

    gameOver: {
        struggleDuration: 6000,
        showGameOverText: true,
    },
};
