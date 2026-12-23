/**
 * レアリティごとの演出設定。ここを書き換えるだけで演出を調整できる。
 * 当選結果はゲームの外で決まり、ここの値も物理演算も結果には影響しない。
 * 終わる深さ・壊れ方・ゲームオーバーの条件は damageConfig.js。
 *
 * targetDuration 落下開始から、終わる深さ（damageConfig.js の targetDepth）に着くまでの時間(ms)。落下速度を少しずつ増減して合わせる
 * fall     speed: 落下速度の上限の基準(px/step) / gravity: 重力 / sideSpeed: 普段の横方向の速度の上限
 * recoil   speed: トゲに当たったときの横への反動 / time: 反動が続く時間(ms) / keepFall: 当たった後に残る落下速度の割合
 * stage    pattern: 壁とトゲの配置（gameConfig.js の STAGE_PATTERNS） / spikeScale: トゲの大きさ
 * stability 姿勢を保つ力（0 = 物理任せで回転する、1 = ほぼ直立）
 * breakSpikes  true なら当たったトゲを壊して突破する
 * graze    true なら、トゲのすぐ横を通り過ぎたときに「ギリギリ！」を出す
 * effects  aura: 体の後ろの光 / trail: 軌跡。色か null
 * camera   shake: 揺れの倍率 / punch: 衝突時のズーム / hitStop: 衝突時に止める時間(ms) /
 *          slow, slowTime: 特別な瞬間（UR の衝突・ギリギリ）の再生速度と時間(ms)
 * reveal   カード公開。rays: 後ろの放射の色(null で無し) / burst: 飛び散る星の数 / confetti: 紙吹雪 / flash: 閃光 / shake: 揺れ / special: 特別な効果音
 */
export const RARITIES = {
    N: {
        targetDuration: 10000,
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.6, time: 420, keepFall: 0.55 },
        stage: { pattern: 'winding', spikeScale: 1 },
        stability: 0.2,
        breakSpikes: false,
        graze: false,
        effects: { aura: null, trail: null },
        camera: { shake: 1.1, punch: 1.04, hitStop: 50, slow: 1, slowTime: 0 },
        reveal: { color: '#d8d8d0', rays: null, burst: 0, confetti: false, flash: false, shake: 0, special: false },
    },
    R: {
        targetDuration: 17500,
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.6, time: 420, keepFall: 0.55 },
        stage: { pattern: 'winding', spikeScale: 1 },
        stability: 0.25,
        breakSpikes: false,
        graze: false,
        effects: { aura: null, trail: null },
        camera: { shake: 1, punch: 1.04, hitStop: 45, slow: 1, slowTime: 0 },
        reveal: { color: '#6fb7ff', rays: null, burst: 14, confetti: false, flash: false, shake: 0, special: false },
    },
    SR: {
        targetDuration: 25000,
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.2, time: 400, keepFall: 0.6 },
        stage: { pattern: 'gentle', spikeScale: 1 },
        stability: 0.5,
        breakSpikes: false,
        graze: true,
        effects: { aura: null, trail: '#ffffff' },
        camera: { shake: 0.9, punch: 1.05, hitStop: 40, slow: 0.35, slowTime: 380 },
        reveal: { color: '#c58bff', rays: ['#b58be0', '#d9c2f2'], burst: 22, confetti: false, flash: true, shake: 0.004, special: false },
    },
    SSR: {
        targetDuration: 35500,
        fall: { speed: 11, gravity: 1, sideSpeed: 0.25 },
        recoil: { speed: 4.6, time: 420, keepFall: 0.58 },
        stage: { pattern: 'winding', spikeScale: 1 },
        stability: 0.3,
        breakSpikes: false,
        graze: false,
        effects: { aura: null, trail: null },
        camera: { shake: 1, punch: 1.05, hitStop: 45, slow: 0.35, slowTime: 300 },
        reveal: { color: '#ffd21f', rays: ['#dcab3c', '#ecca78'], burst: 34, confetti: true, flash: true, shake: 0.008, special: true },
    },
    UR: {
        targetDuration: 51000,
        fall: { speed: 11.5, gravity: 1.1, sideSpeed: 0.25 },
        recoil: { speed: 5.4, time: 430, keepFall: 0.72 },
        stage: { pattern: 'wild', spikeScale: 1 },
        stability: 0.3,
        breakSpikes: true,
        graze: false,
        effects: { aura: '#ff5a1f', trail: '#ff8a1f' },
        camera: { shake: 1.3, punch: 1.07, hitStop: 25, slow: 0.35, slowTime: 170 },
        reveal: { color: '#ff4b3e', rays: ['#cf4f3e', '#e6b548'], burst: 50, confetti: true, flash: true, shake: 0.014, special: true },
    },
};

export const RARITY_ORDER = ['N', 'R', 'SR', 'SSR', 'UR'];
