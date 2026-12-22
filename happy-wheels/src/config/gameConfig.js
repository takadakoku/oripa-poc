/**
 * 画面・物理・ステージ・素材の設定。
 * 長さは論理座標（横幅 450）の px、速度は px/step（1 step = 1/60 秒）。
 */
export const VIEW = {
    width: 450,
    minHeight: 800, // 9:16
    maxHeight: 975, // 縦長スマホでは余白を出さず、ここまで縦に広げる
    zoom: 1.3, // 寄せて表示し、横方向にもカメラを追従させる
};

/** 人型キャラクター。体の構成（パーツと関節）は ragdoll.js */
export const CHARACTER = {
    scale: 0.92,
    startY: 230,
    startJitterX: 35, // 初期位置のばらつき（±）
    startSpeedX: 2.5, // 初速のばらつき（±）
    restitution: 0.35,
    friction: 0.02,
    frictionAir: 0.004,
    jointStiffness: 0.9,
    maxSpin: 0.45,
    maxLimbSpeed: 9, // 体に対する手足の速度の上限
    limpTime: 900, // 被弾で脱力してから、力が戻るまで(ms)
    muscle: { tone: 0.012, limit: 0.16, damping: 0.04, limpRange: 0.9 }, // 姿勢を戻す力 / 可動域の硬さ / 減衰 / 脱力時に広がる可動域(rad)
};

/** 上部 → 下部で a → b に変化する値 */
export const PHYSICS = {
    step: 1000 / 60,
    maxSubSteps: 5,
    gravity: [0.75, 1.15],
    maxSpeed: [9, 14],
};

/** 衝突の扱い */
export const IMPACT = {
    minSpeed: 1.2, // これ未満は演出なし（接触の継続）
    maxSpeed: 11, // この衝突速度で演出の規模（power）が最大の 1 になる
    strong: 0.42, // power がこれ以上なら「強い衝突」とする
    limbWeight: 0.6, // 手足に当たったときの、全身の跳ね返りの割合
    cooldown: 90, // 全体のクールダウン(ms)
    bounceCooldown: 400, // 跳ね返りの補助を次に加えるまで(ms)
    sameBodyCooldown: 260, // 同じ障害物に続けて当たったとき(ms)
    shake: { from: 0.2, intensity: [0.002, 0.012], duration: [90, 260] }, // power が from 以上で画面を揺らす
};

/** 深度の目盛り。0m = 開始時の足元、max = 最下部のゴール。各レアリティの終了深度は rarities.js の end.depth */
export const DEPTH = { max: 100 };

/** [深度(m), スコア]。間の深度は直線で補間する */
export const SCORE_TABLE = [
    [0, 0],
    [10, 100],
    [20, 300],
    [30, 600],
    [40, 1000],
    [50, 2000],
    [60, 3500],
    [70, 5000],
    [80, 8000],
    [90, 12000],
    [100, 20000],
];

/** 必ず終了地点まで進めるための条件 */
export const LIMITS = {
    hurryFrom: 11000, // これより長引いたら落下を早める(ms)
    fallTime: 20000, // これを超えたらトゲをすり抜けさせ、終了地点まで落とす(ms・ゲーム内時間)
    forceTime: 8000, // すり抜けさせても終わらないときに打ち切るまで(ms)
    stuckTime: 600, // この時間 stuckDistance 以内から動かなければ弾いて動かす(ms)
    stuckDistance: 24,
    ghostTime: 380, // 引っかかったとき、手足をすり抜けさせる時間(ms)
    watchdog: 50000, // 描画やゲームが止まった場合の最終手段(ms・実時間)
};

/**
 * ステージ。spikeSize はエリアごとのトゲの大きさ。
 * minBounce は跳ね返りの最低速度、kick は跳ね返りに足す横方向のばらつき、
 * maxRise は跳ね上がる速度の上限（大きいほど派手だが、落下に時間がかかる）。
 */
export const STAGE = {
    wall: 28,
    spikeScale: 1, // 全エリアのトゲをまとめて拡大縮小
    firstRowY: 430,
    clearance: 58, // トゲどうしの隙間。胴体が十分通れる幅にする
    jitter: 5, // トゲ位置のばらつき（±）
    goalGap: 260, // 最後のトゲからゴールまで
    bed: { spikeSize: 44, gap: 70 }, // ゲームオーバー地点に敷き詰めるトゲ。gap は直前のトゲとの間隔
    zones: [
        { id: 'top', pattern: 'wide', spikeSize: 60, rows: 5, rowGap: 190, minBounce: 7, maxRise: 7, kick: 3.2 },
        { id: 'middle', pattern: 'zigzag', spikeSize: 40, rows: 7, rowGap: 125, minBounce: 5, maxRise: 4, kick: 3.4 },
        { id: 'bottom', pattern: 'dense', spikeSize: 20, rows: 9, rowGap: 82, minBounce: 3, maxRise: 2.5, kick: 1.8 },
    ],
};

/**
 * 特殊ギミック。どの深度に置くかは rarities.js の gimmicks。
 * speed は弾き飛ばす速さ、clear はトゲを取り除く範囲 [横, 縦]（中心からの距離）
 */
export const GIMMICKS = {
    jitterX: 22, // 横位置のばらつき（±）
    cooldown: 450, // 同じギミックに続けて弾かれるまで(ms)
    boostSpeed: 17, // 弾かれた直後の速度の上限
    boostTime: 450, // 上限が元に戻るまで(ms)
    hammer: { w: 122, h: 66, travel: 96, period: 1500, speed: 14, clear: [130, 150] },
    rotor: { length: 158, thickness: 18, spin: 0.06, speed: 11.5, sparks: 16, clear: [140, 125] },
    bomb: { size: 46, trigger: 105, radius: 165, fuse: 170, speed: 14, clear: [75, 70] },
};

/** 左右の壁での反射（rarities.js の wallBounce が true のとき） */
export const WALL = { minSpeed: 2.6, speed: [6, 11], cooldown: 500 };

/** 重要な衝突でのズームとスローモーション */
export const FOCUS = {
    power: 0.85, // 衝突の強さがこれ以上で使う
    slow: 0.3,
    zoom: 1.2,
    time: 260, // 続ける時間(ms・実時間)
    attack: 50, // 始まるまで(ms)
    release: 380, // 元に戻るまで(ms)
    cooldown: 2200, // 次に使えるまで(ms)
};

/** 連続衝突の表示。window(ms) 以内に別の障害物へ当たると続く */
export const COMBO = { window: 600, show: 900, size: [8, 17], maxAt: 10 };

/** 分離した体のパーツ。何個・どの強さで分離するかは rarities.js の sever */
export const LOOSE = {
    speed: [4, 9], // 飛び出す速さ [弱い衝突, 強い衝突]
    maxSpeed: 15,
    life: 6000, // 消えるまで(ms・ゲーム内時間)
    fade: 500, // 消えるときのフェード(ms)
    twoAt: 0.85, // 落下中、衝突の強さがこれ以上なら 2 つ同時に分離する
    hitSpeed: 4, // 分離したパーツがこの速さ以上でぶつかると、小さなしぶきを出す
    hitCooldown: 300,
    range: 900, // 体からこれ以上離れたら消す
};

/** [弱い衝突, 強い衝突] の間を衝突の強さで変化させる */
export const BLOOD = {
    count: [5, 22],
    speed: [110, 430],
    spread: [70, 48],
    size: [0.14, 0.34],
    stain: [14, 38],
    colors: [0xe3122b, 0xb80a20, 0xff3348],
    gravityY: 900,
    lifespan: [450, 900],
    maxAlive: 340,
    maxStains: 50, // 付着した血の上限。超えたら古いものから使い回す
};

/**
 * 素材。src/assets/ に file の画像を置くと、コードを変えずに差し替わる。
 * ファイルが無いものは graphics/textures.js が仮素材を描く。
 */
export const ASSETS = {
    head: { file: 'images/head.png', frame: 160, frames: 3 }, // 160×160 × 3（通常 / 被弾 / 目回し）
    torso: { file: 'images/torso.png' }, // 以下の体のパーツは直立時の向き。大きさは ragdoll.js の view の比率
    arm_upper: { file: 'images/arm_upper.png' },
    arm_lower: { file: 'images/arm_lower.png' },
    leg_upper: { file: 'images/leg_upper.png' },
    leg_lower: { file: 'images/leg_lower.png' },
    spike_steel: { file: 'images/spike_steel.png' }, // 128×128・上向き
    spike_hot: { file: 'images/spike_hot.png' },
    spike_gold: { file: 'images/spike_gold.png' },
    hammer: { file: 'images/hammer.png' }, // 256×140・ハンマーの頭
    hammer_rod: { file: 'images/hammer_rod.png' }, // 32×256・ハンマーの柄
    rotor: { file: 'images/rotor.png' }, // 320×64・回転する棒
    bomb: { file: 'images/bomb.png' }, // 128×128
    plank: { file: 'images/plank.png' }, // 256×32・開始地点の足場と落とし戸
    bracket: { file: 'images/bracket.png' }, // 128×64・トゲを奥の壁に留める金具
    bg: { file: 'images/bg.png' }, // ステージ全体に引き伸ばす縦グラデーション
    wall: { file: 'images/wall.png' }, // 64×256・上下につながる柄
    goal_back: { file: 'images/goal_back.png' }, // 512×96・穴の奥側
    goal_front: { file: 'images/goal_front.png' }, // 512×320・キャラクターより手前
};
