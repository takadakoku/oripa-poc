/**
 * 調整値。長さは、横幅 400 の仮想画面での値で、フィールドの中心が (0, 0)。
 * 速さは 1/60 秒あたりの移動量、時間はミリ秒。
 * コース上の位置 at は、スタート 0 〜 ゴール 1（道のり）。side は -1（内側の壁）〜 1（外側の壁）。
 */
export const DEFAULT_CONFIG = {
    /** 螺旋コース。壁の半径 = startRadius - pitch × 周回数 */
    trackConfig: {
        fieldRadius: 191, // 虹色の円
        startRadius: 185, // 外側の壁が始まる半径
        pitch: 34, // 螺旋の間隔（壁の中心から隣の壁の中心まで）
        wall: 4, // 壁の厚み
        goalRadius: 27,
        startAngle: -Math.PI / 2, // 真上から時計回り
        tile: 17, // 六角形の一辺
    },

    marbleConfig: {
        initialCount: 1, // 最初にスタート地点で待つ数
        maxCount: 100, // 同時に存在できる上限。投入も増殖もここで止まる
        spawnInterval: 800, // 次の玉を投入する間隔
        radius: 7,
        // 玉の色。投入するたびに順番に使い、分裂した玉は元の玉と同じ色になる。1 色だけにすれば全部その色
        colors: ['#e0101c', '#1f7bff', '#ffc21a', '#19b85a', '#9a3dff', '#ff7a14', '#f2f5fa'],
        restitution: 0.8,
        friction: 0.01,
        density: 0.002,
        frictionAir: 0.004,
        maxSpeed: 6.5, // これ以上は出さない（すり抜け防止）
    },

    /** コースに沿った推進力。壁や障害物との衝突は物理演算に任せ、ここでは加速だけを与える */
    driveConfig: {
        speed: 3.3, // 目標の速さ
        slope: 0.22, // 下りで速く、上りで遅くする割合
        response: 0.09, // 目標の速さへ近づく強さ
        sway: 0.17, // 左右へ振る力（毎回違う動きのもと）
        swayMs: [220, 620], // 振る向きを変える間隔
        finalSpeed: 0.72, // ゴール直前の速さの割合
    },

    /**
     * 障害物。at と side で置く場所を決める。
     *   pin     赤いピン
     *   bump    壁から出た突起（side は 1 か -1）
     *   spinner 回る羽根（spin は 1 秒あたりのラジアン）
     *   bumper  当たると強く弾く
     */
    obstacleConfig: [
        { type: 'pin', at: 0.155, side: 0.8 },
        { type: 'bump', at: 0.235, side: -1 },
        { type: 'spinner', at: 0.365, side: 0.75, spin: 3 },
        { type: 'bumper', at: 0.465, side: 0.85 },
        { type: 'pin', at: 0.6, side: -0.8 },
        { type: 'bump', at: 0.88, side: 1 },
    ],

    /**
     * 壊れる壁。道をふさぐ rows 段 × cols 列のブロックで、1 個ごとに hp 回の衝突で壊れる。
     * ぶつかった玉は必ず消えるので、ブロックの数 × hp だけ玉が減る。
     */
    breakableConfig: [
        { at: 0.06 },
        { at: 0.19 },
        { at: 0.275, rows: 2 },
        { at: 0.415, rows: 2, cols: 2 },
        { at: 0.51, rows: 2, cols: 2 },
        { at: 0.65, rows: 4, cols: 3 },
        { at: 0.705, rows: 5, cols: 3 },
        { at: 0.76, rows: 6, cols: 3 },
        { at: 0.93, rows: 2, cols: 3 },
    ],

    /** 増殖ボーナス。取った瞬間にコース上にある玉の総数を value 倍にする */
    bonusConfig: [
        { at: 0.115, value: 2 },
        { at: 0.32, value: 3 },
        { at: 0.56, value: 5 },
        { at: 0.82, value: 10 },
    ],

    flowConfig: {
        introMs: 1800,
        goalMs: 3000, // 最初の玉がゴールしてから、カード公開までの時間。この間も後続の玉がゴールする
    },

    effectConfig: {
        minImpact: 0.9, // これより弱い衝突では光らせない
        maxPerFrame: 5, // 1 コマで光らせる衝突の数
        shake: true,
    },

    /** 倍率ポイント（オプション）。増殖ボーナスとは別物で、玉の数は変えない。enabled: false なら表示も判定も演出も作らない */
    multiplierConfig: {
        enabled: false,
        values: [3, 6, 7, 9, 1000],
        at: [0.09, 0.21, 0.39, 0.62, 0.9], // values と同じ順。省略すると等間隔
    },
};

/** 項目ごとに、指定された値だけを上書きする */
export function mergeConfig(override = {}) {
    const config = {};
    for (const [key, base] of Object.entries(DEFAULT_CONFIG)) {
        const value = override[key];
        config[key] = Array.isArray(base) ? (value ?? base) : { ...base, ...value };
    }
    return config;
}
