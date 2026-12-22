/**
 * レアリティごとの演出設定。ここを書き換えるだけで演出を調整できる。
 * 当選結果はゲームの外で決まり、ここの値も物理演算も結果には影響しない。
 *
 * result   gameover: 途中のトゲに引っかかって終わる / clear: 最下部まで必ず到達する
 * targetDepth    終わる深さ（ステージ全体に対する割合）
 * targetDuration 落下開始からそこに着くまでの時間(ms)。落下速度を少しずつ増減して合わせる
 * struggle duration: もがく時間(ms) / detach: その間に外れるパーツの数
 * fall     speed: 落下速度の上限の基準(px/step) / gravity: 重力 / sideSpeed: 普段の横方向の速度の上限
 * recoil   speed: トゲに当たったときの横への反動 / time: 反動が続く時間(ms) / keepFall: 当たった後に残る落下速度の割合
 * stage    pattern: 壁とトゲの配置（gameConfig.js の STAGE_PATTERNS） / spikeScale: トゲの大きさ
 * stability 姿勢を保つ力（0 = 物理任せで回転する、1 = ほぼ直立）
 * damage   from: 破損が始まる深さ / perHit: 1 回の接触で溜まるダメージ（1 で壊れる） /
 *          detachChance: 壊れたとき分離する確率 / maxDetach: 落下中に分離する数の上限 / burst: 飛び散る勢い
 * breakSpikes  true なら当たったトゲを壊して突破する
 * graze    true なら、トゲのすぐ横を通り過ぎたときに「ギリギリ！」を出す
 * revive   途中で全身が元に戻る演出。at: 深さ / guard: その後の無敵時間(ms)。null なら無し
 * effects  aura: 体の後ろの光 / trail: 軌跡。色か null
 * camera   shake: 揺れの倍率 / punch: 衝突時のズーム / hitStop: 衝突時に止める時間(ms) /
 *          slow, slowTime: 特別な瞬間（UR の衝突・ギリギリ・復活）の再生速度と時間(ms)
 * reveal   カード公開。rays: 後ろの放射の色(null で無し) / burst: 飛び散る星の数 / confetti: 紙吹雪 / flash: 閃光 / shake: 揺れ / special: 特別な効果音
 */
export const RARITIES = {
    N: {
        result: 'gameover',
        targetDepth: 0.2,
        targetDuration: 10000,
        struggle: { duration: 6000, detach: 3 },
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.6, time: 420, keepFall: 0.55 },
        stage: { pattern: 'winding', spikeScale: 1 },
        stability: 0.2,
        damage: { from: 0, perHit: 0.5, detachChance: 0.9, maxDetach: 3, burst: 1.3 },
        breakSpikes: false,
        graze: false,
        revive: null,
        effects: { aura: null, trail: null },
        camera: { shake: 1.1, punch: 1.04, hitStop: 50, slow: 1, slowTime: 0 },
        reveal: { color: '#d8d8d0', rays: null, burst: 0, confetti: false, flash: false, shake: 0, special: false },
    },
    R: {
        result: 'gameover',
        targetDepth: 0.35,
        targetDuration: 17500,
        struggle: { duration: 6000, detach: 3 },
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.6, time: 420, keepFall: 0.55 },
        stage: { pattern: 'winding', spikeScale: 1 },
        stability: 0.25,
        damage: { from: 0.04, perHit: 0.34, detachChance: 0.8, maxDetach: 3, burst: 1 },
        breakSpikes: false,
        graze: false,
        revive: null,
        effects: { aura: null, trail: null },
        camera: { shake: 1, punch: 1.04, hitStop: 45, slow: 1, slowTime: 0 },
        reveal: { color: '#6fb7ff', rays: null, burst: 14, confetti: false, flash: false, shake: 0, special: false },
    },
    SR: {
        result: 'gameover',
        targetDepth: 0.5,
        targetDuration: 25000,
        struggle: { duration: 7000, detach: 3 },
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.2, time: 400, keepFall: 0.6 },
        stage: { pattern: 'gentle', spikeScale: 1 },
        stability: 0.5,
        damage: { from: 0.15, perHit: 0.2, detachChance: 0.6, maxDetach: 2, burst: 1 },
        breakSpikes: false,
        graze: true,
        revive: null,
        effects: { aura: null, trail: '#ffffff' },
        camera: { shake: 0.9, punch: 1.05, hitStop: 40, slow: 0.35, slowTime: 380 },
        reveal: { color: '#c58bff', rays: ['#b58be0', '#d9c2f2'], burst: 22, confetti: false, flash: true, shake: 0.004, special: false },
    },
    SSR: {
        result: 'gameover',
        targetDepth: 0.75,
        targetDuration: 35500,
        struggle: { duration: 8000, detach: 4 },
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.6, time: 420, keepFall: 0.58 },
        stage: { pattern: 'winding', spikeScale: 1 },
        stability: 0.3,
        damage: { from: 0.03, perHit: 0.3, detachChance: 0.9, maxDetach: 5, burst: 1.1 },
        breakSpikes: false,
        graze: false,
        revive: { at: 0.42, guard: 5000, aura: '#ffd21f', trail: '#ffe777' },
        effects: { aura: null, trail: null },
        camera: { shake: 1, punch: 1.05, hitStop: 45, slow: 0.35, slowTime: 300 },
        reveal: { color: '#ffd21f', rays: ['#f2b705', '#ffe777'], burst: 34, confetti: true, flash: true, shake: 0.008, special: true },
    },
    UR: {
        result: 'clear',
        targetDepth: 1,
        targetDuration: 51000,
        struggle: null,
        fall: { speed: 11.5, gravity: 1.1, sideSpeed: 0.25 },
        recoil: { speed: 5.4, time: 430, keepFall: 0.72 },
        stage: { pattern: 'wild', spikeScale: 1 },
        stability: 0.3,
        damage: { from: 0.1, perHit: 0.12, detachChance: 0.7, maxDetach: 3, burst: 1.2 },
        breakSpikes: true,
        graze: false,
        revive: null,
        effects: { aura: '#ff5a1f', trail: '#ff8a1f' },
        camera: { shake: 1.3, punch: 1.07, hitStop: 25, slow: 0.35, slowTime: 170 },
        reveal: { color: '#ff4b3e', rays: ['#e8483a', '#f5a623', '#f7e14b', '#59b75c', '#4a90d9', '#9b59b6'], burst: 50, confetti: true, flash: true, shake: 0.014, special: true },
    },
};

export const RARITY_ORDER = ['N', 'R', 'SR', 'SSR', 'UR'];
