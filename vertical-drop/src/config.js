/** 長さは px（ステージの横幅 540）、速度は px/step（1 step = 1/60 秒） */
export const WIDTH = 540;
export const MIN_VIEW_HEIGHT = 760; // 縦に最低限見せる範囲
export const HERO_AT = 0.33; // キャラクターを画面のどの高さに映すか。0 = 上端、0.5 = 中央

/**
 * まっすぐな縦穴。top から narrow へ、左右の壁の間隔が gap[0] から gap[1] まで一定の割合で狭くなり、その先は同じ幅で続く。
 * 必ず途中で終わるので、底はない。bottom は用意しておく長さで、いちばん深い終わり（金）の下が画面に見えない深さにすること
 */
export const SHAFT = { top: 1300, narrow: 8900, bottom: 11300, gap: [500, 214] };
/**
 * 背景の色。[始まる深さ, 色]。パチスロの期待度と同じく、白 → 青 → 黄 → 緑 → 赤 → 金 の順に上がる。色との境目は水平線。
 * どの色で終わるかは zones.js で決める。境目を動かしたら、そちらの end も合わせること。色を 2 つ以上並べると、金属のような濃淡になる
 */
export const BANDS = [
    [1300, 0xf4f4f4], [2600, 0x2470ff], [3550, 0xffe600], [4500, 0x1fc437], [6500, 0xff4038],
    [8600, [0xc98a00, 0xffd21f, 0xfff3a6, 0xffd21f]],
];
/** 背景に置く文字。[深さ, 文字] */
export const SIGNS = [[620, 'Good luck!'], [2250, 'Ouch!'], [3950, 'Mind the spikes'], [5700, 'Still falling...'], [7350, 'Hello?'], [8620, 'No way out']];
/** 落ちるほど増えるポイント。見せるだけの数字で、カードとは関係ない */
export const POINTS = {
    unit: 'pt',
    from: 500, // 増え始める深さ
    every: 500, // この距離を落ちるごとに増える。大きいほどゆっくり
    // 1 回に増える量。[始まる深さ, 量]
    gains: [[0, 100], [1800, 200], [2700, 300], [3500, 500], [4300, 800], [5200, 1000], [6100, 1500], [7000, 2000], [7700, 3000], [8350, 5000]],
};
/** ポイントが増えたときの音（assets/sounds/coin.mp3）。volume 音量（1 = 元のまま） / skip 頭の無音を飛ばす長さ(秒) */
export const COIN_SOUND = { volume: 1, skip: 0.07 };
/** 拾うと、それまでのポイントの合計が倍になるアイテム */
export const ITEMS = {
    from: 1600, // 最初の候補の深さ
    every: 1450, // 次の候補までの距離
    chance: 0.6, // それぞれの候補に、実際に出る割合
    jitter: 130, // 深さのばらつき
    // 倍率の種類。weight は出やすさの比、size は半径。後ろのものほど派手に演出する
    kinds: [
        { times: 2, weight: 60, size: 29, color: 0xf0a010, rim: 0xffffff },
        { times: 5, weight: 30, size: 35, color: 0xe8283a, rim: 0xffd83a },
        { times: 10, weight: 10, size: 42, color: 0x8a2be2, rim: 0xffe14a },
    ],
    pull: 135, // この距離まで近づくと、体に吸い寄せられる
    touch: 48, // この距離で拾う
};
/** 人と装備の大きさ。body.js の寸法、equipment.js の width・ledge・reach、切り口や内臓の絵に掛かる */
export const SIZE = 1.1;
export const START_Y = 330; // 最初に立っている、画面左の板の高さ
export const START_X = 62; // 立つ位置
export const AIR_DRAG = 0.008; // 空気抵抗

/** 板に等間隔で並ぶ、細い鉄の棒のトゲ */
export const SPIKE = {
    width: 3.8, // 見た目の太さ
    step: 15, // 間隔
    length: 46,
    plate: 19, // 板の厚み
};

export const PHYSICS = {
    step: 1000 / 60,
    gravity: 1,
    maxFall: 9, // 下降速度の上限。小さいほど遅い
    maxLimb: 9, // 体の中心に対する手足の速さの上限（関節が伸びて見えるのを防ぐ）
    maxSpin: 0.35,
    kick: 4.2, // トゲに当たったときの弾かれ方
    limpTime: 700, // 当たってから、手足をばたつかせ始めるまで(ms)
    stuckTime: 380, // これだけ止まっていたら、引っかかりを外す(ms)
    slipTime: 420, // 外すとき、トゲをすり抜けさせる時間(ms)
};

/** 落下中、下からの風が腕に与える力。落ちる速さに比例する */
export const WIND = {
    lift: 0.12, // 腕を上へ持ち上げる強さ
    limp: 0.5, // トゲに当たって力が抜けている間の、lift の割合
    flutter: 0.07, // 風でばたつく大きさ
    // 風に流された腕の向き（ラジアン。-π が真上、それより大きいと前、小さいと後ろ）
    arms: { upperArmL: -3.5, foreArmL: -3.7, upperArmR: -2.45, foreArmR: -2.95 },
};

/** 刺さって終わるとき */
export const HANG = {
    depth: 0.5, // トゲの根元から見て、体が刺さる位置（0〜1）
    struggle: 1300, // もがく時間(ms)
    reveal: 2300, // 刺さってからカード公開まで(ms)
};

/** 体の上・下この範囲だけ、壁とトゲを物理計算する。縦長の画面に見えている範囲より広くすること */
export const ACTIVE = [1000, 1300];

/** 板の端から踏み出して、そのまま落ちる。上へは跳ばない */
export const STEP_OFF = {
    hold: 750, // 踏み出し始めるまで(ms)
    time: 330, // 踏み出すのにかける、最短の時間(ms)。乗り物は端まで転がる分だけ長くなる
    speed: [2.6, 5], // 板を離れるときの、横の速さの範囲(px/step)
    ledge: 7, // 立つ位置から板の端まで（SIZE を掛ける前）。乗り物などは equipment.js の ledge
    reach: 10, // 踏み出して、体が前へ出る距離（SIZE を掛ける前）。乗り物などは equipment.js の reach
};

/** 体の分離。hits: 外れるまでに必要な、その部位への衝突の強さの合計 */
export const BREAK = {
    from: 1300, // この深さから外れ始める。回数の上限は zones.js の tears
    wait: 700, // 次に外れるまでの最短(ms)
    limb: 0.9,
    head: 1.6,
    headFrom: 5200, // 頭が外れ始める深さ
    waistFrom: 7700, // 腰からちぎれ始める深さ
    fly: 7, // 飛び出す速さ
};

export const GORE = {
    organs: true, // false にすると、骨と内臓を描かず赤い切り口だけにする
    max: 380, // 同時に表示する飛沫の粒
};
