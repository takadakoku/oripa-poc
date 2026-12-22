/**
 * ゲーム全体の設定。
 * 見た目・数値・素材の差し替えは基本的にこのファイルだけで完結するようにしている。
 */

// ---------------------------------------------------------------------------
// タイトル（ブラウザタブ・待機画面ロゴ・ステージ名に使う）
// ---------------------------------------------------------------------------
export const APP_TITLE = 'ORIPA SAMPLE';

// ---------------------------------------------------------------------------
// 画面
// ---------------------------------------------------------------------------
export const BASE_WIDTH = 390;
/** PC など横長の画面で使う高さ（スマホ相当の 390×844） */
export const BASE_HEIGHT = 844;

/**
 * 表示中の画面サイズ（論理座標）。
 * 横幅は 390 固定、高さは端末の縦横比に合わせて伸び縮みする（applyViewHeight で更新）。
 */
export const VIEW = { width: BASE_WIDTH, height: BASE_HEIGHT };
/** スマホ縦持ちで許容する高さの範囲。範囲外は上下 or 左右に余白が出る */
export const VIEW_LIMITS = { min: 540, max: 1000 };
/** 内部描画倍率。ワールド座標は 390×844 のまま、2倍解像度で描画して高DPI端末でもぼやけないようにする */
export const RENDER_SCALE = 2;

// ---------------------------------------------------------------------------
// 奥行き（疑似3D）
//   ワールド上の (X, z) を画面座標へ射影する。
//   X: 横位置（0 = 道路中央, ±roadHalf = 道路の端）
//   z: カメラからの距離（大きいほど奥）
// ---------------------------------------------------------------------------
export const PERSPECTIVE = {
    centerX: BASE_WIDTH / 2,
    horizonY: 268,   // 地平線（消失点）の高さ（applyViewHeight で再計算）
    depthK: 560,     // y = horizonY + depthK / z（同上）
    sizeScale: 1,    // 画面の高さに応じたキャラクター等の大きさの倍率（同上）
    lateral: 230,    // x = centerX + X * lateral / z
    roadHalf: 0.78,  // 道路の半幅（X単位）
    farZ: 34,        // これより奥は描画しない
    fogStartZ: 14,   // ここから奥はフェードアウト
};

/**
 * 画面の空き領域（CSS px）から、ゲーム画面の論理的な高さを決める。
 * 縦長（スマホ）なら画面いっぱいになる高さ、横長（PC）ならスマホ相当の 844。
 */
export function computeViewHeight(availW, availH) {
    if (!(availW > 0 && availH > 0) || availW > availH) return BASE_HEIGHT;
    const h = Math.round((BASE_WIDTH * availH) / availW);
    return Math.min(VIEW_LIMITS.max, Math.max(VIEW_LIMITS.min, h));
}

/** 画面の高さを変え、奥行き表現のパラメータを合わせて再計算する */
export function applyViewHeight(h) {
    VIEW.height = h;
    PERSPECTIVE.horizonY = Math.round(h * 0.3175);           // 地平線は上から約 32%
    PERSPECTIVE.depthK = h - 16 - PERSPECTIVE.horizonY;       // z=1 が画面下端の少し上
    PERSPECTIVE.sizeScale = Math.min(1.15, Math.max(0.68, PERSPECTIVE.depthK / 560));
}
applyViewHeight(BASE_HEIGHT);

export function project(X, z) {
    const inv = 1 / z;
    return {
        x: PERSPECTIVE.centerX + X * PERSPECTIVE.lateral * inv,
        y: PERSPECTIVE.horizonY + PERSPECTIVE.depthK * inv,
        s: inv * PERSPECTIVE.sizeScale,
    };
}

/** 奥行きに応じた霧のアルファ */
export function fogAlpha(z) {
    const { fogStartZ, farZ } = PERSPECTIVE;
    if (z <= fogStartZ) return 1;
    return Math.max(0, 1 - (z - fogStartZ) / (farZ - fogStartZ));
}

/** 奥行き → 描画順 */
export function depthFromZ(z) {
    return 10000 - z * 100;
}

export const LAYER = {
    sky: 0,
    ground: 10,
    groundFx: 20,
    particles: 9860,
    bullets: 9990,
    overlay: 20000,
};

// ---------------------------------------------------------------------------
// 素材
//   file は src/assets/ からの相対パス。
//   ファイルが存在すればそれを読み込み、無ければ ProceduralTextures が仮素材を生成する。
//   スプライトシートは横一列・frameWidth×frameHeight 固定。
//   キャラクターは「足元中央」が基準点になる前提で描くこと。
// ---------------------------------------------------------------------------
export const ASSETS = {
    soldier: { file: 'images/soldier.png', frameWidth: 96, frameHeight: 128, frames: 4 },
    zombie: { file: 'images/zombie.png', frameWidth: 96, frameHeight: 128, frames: 4 },
    zombieB: { file: 'images/zombie_b.png', frameWidth: 96, frameHeight: 128, frames: 4 },
    boss: { file: 'images/boss.png', frameWidth: 256, frameHeight: 300, frames: 2 },
    bullet: { file: 'images/bullet.png' },
    missile: { file: 'images/missile.png' },
    grenade: { file: 'images/grenade.png' },
    muzzle: { file: 'images/muzzle.png' },
    sky: { file: 'images/sky.png' },
    ground: { file: 'images/ground.png' },
    ruinA: { file: 'images/ruin_a.png' },
    ruinB: { file: 'images/ruin_b.png' },
    ruinC: { file: 'images/ruin_c.png' },
    lamp: { file: 'images/lamp.png' },
    barrier: { file: 'images/barrier.png' },
    wreck: { file: 'images/wreck.png' },
    tree: { file: 'images/tree.png' },
    // パーティクル
    spark: { file: 'images/fx_spark.png' },
    glow: { file: 'images/fx_glow.png' },
    smoke: { file: 'images/fx_smoke.png' },
    fire: { file: 'images/fx_fire.png' },
    ring: { file: 'images/fx_ring.png' },
    debris: { file: 'images/fx_debris.png' },
};

// ---------------------------------------------------------------------------
// キャラクター
// ---------------------------------------------------------------------------
export const ACTORS = {
    soldier: {
        texture: 'soldier',
        height: 96,              // z=1 のときの表示高さ(px)
        muzzle: { u: 34 / 48, v: 7 / 64 },   // フレーム内の銃口位置（0〜1）
        walkFps: 10,
        fireInterval: [300, 520], // ms
        formation: [
            // [X, z]
            [-0.36, 1.5], [-0.12, 1.5], [0.12, 1.5], [0.36, 1.5],
            [-0.42, 1.32], [-0.21, 1.32], [0, 1.32], [0.21, 1.32], [0.42, 1.32],
            [-0.3, 1.16], [-0.1, 1.16], [0.1, 1.16], [0.3, 1.16],
        ],
    },
    zombie: {
        textures: ['zombie', 'zombieB'],
        height: 118,
        hitV: 0.55,              // 着弾位置（足元からの高さ割合）
        hp: [5, 9],
        speed: [1.2, 1.7],       // z / 秒
        minZ: 2.3,               // これ以上は近づかない
        walkFps: 6,
    },
    boss: {
        texture: 'boss',
        hitV: 0.55,
        spawnZ: 14,
        walkFps: 2.5,
        variants: {
            // SR：中型ボス（緑がかった色）
            medium: { height: 430, stopZ: 3.1, hpFloor: 0.75, tint: 0xa8d890, aura: null },
            // SSR：大型ボス（赤いオーラ付き）
            giant: { height: 660, stopZ: 3.3, hpFloor: 0.72, tint: null, aura: 0xff2a10 },
        },
    },
};

export const WORLD = {
    scrollSpeed: 2.6,   // 道路が流れる速さ（z / 秒）
};

// ---------------------------------------------------------------------------
// レアリティ演出
//   level: 0〜3。値が大きいほど派手になる
// ---------------------------------------------------------------------------
export const RARITIES = {
    N: {
        label: 'N', level: 0,
        color: '#c9d2dc', glow: '#ffffff', flash: 0xffffff,
        accent: ['#ffffff', '#c9d2dc'],
    },
    R: {
        label: 'R', level: 1,
        color: '#4fb4ff', glow: '#8fd3ff', flash: 0x9fd8ff,
        accent: ['#ffffff', '#4fb4ff', '#8fd3ff'],
    },
    SR: {
        label: 'SR', level: 2,
        color: '#c77dff', glow: '#e2b8ff', flash: 0xe0a8ff,
        accent: ['#ffffff', '#c77dff', '#ff8af1', '#8fd3ff'],
    },
    SSR: {
        label: 'SSR', level: 3,
        color: '#ffd24a', glow: '#fff1b0', flash: 0xffe680,
        accent: ['#ffffff', '#ffd24a', '#ff9a3c', '#ff6fd8', '#6fe3ff'],
    },
};

export const RARITY_ORDER = ['N', 'R', 'SR', 'SSR'];

/** レアリティごとの景品（仮）。image は src/assets/ からの相対パス */
export const REWARDS = {
    N: { name: 'NORMAL REWARD', image: 'cards/n.svg' },
    R: { name: 'RARE REWARD', image: 'cards/r.svg' },
    SR: { name: 'SUPER RARE REWARD', image: 'cards/sr.svg' },
    SSR: { name: 'SPECIAL REWARD', image: 'cards/ssr.svg' },
};

// ---------------------------------------------------------------------------
// 再生
// ---------------------------------------------------------------------------
export const PLAYBACK = {
    /** シナリオ全体の時間倍率（1.2 なら 1.2 倍の長さで再生） */
    durationScale: 1,
};
