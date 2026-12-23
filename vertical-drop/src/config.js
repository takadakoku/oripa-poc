/** 長さは px（ステージの横幅 540）、速度は px/step（1 step = 1/60 秒） */
export const WIDTH = 540;
export const MIN_VIEW_HEIGHT = 760; // 縦に最低限見せる範囲

/** まっすぐな縦穴。top から bottom へ、左右の壁の間隔が gap[0] から gap[1] まで一定の割合で狭くなる */
export const SHAFT = { top: 1300, bottom: 8900, gap: [500, 214] };
export const GOAL_GAP = 460;
/** 背景のベタ塗り。[始まる深さ, 色]。次の色との境目は水平線 */
export const BANDS = [
    [1300, 0xe60000], [1800, 0xa6f512], [2700, 0x35e01e], [3500, 0x6a00e6], [4300, 0x14c4f0],
    [5200, 0xffe100], [6100, 0xff48c4], [7000, 0xff8a00], [7700, 0x2f5bff], [8350, 0xf2f2f2],
];
/** 背景に置く文字。[深さ, 文字] */
export const SIGNS = [[620, 'Good luck!'], [2250, 'Ouch!'], [3950, 'Mind the spikes'], [5700, 'Still falling...'], [7350, 'Hello?'], [8620, 'Almost!']];
export const FLOOR_Y = 9700;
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
    maxFall: 12.5,
    maxLimb: 9, // 体の中心に対する手足の速さの上限（関節が伸びて見えるのを防ぐ）
    maxSpin: 0.35,
    kick: 4.2, // トゲに当たったときの弾かれ方
    limpTime: 700, // 当たってから、手足をばたつかせ始めるまで(ms)
    stuckTime: 380, // これだけ止まっていたら、引っかかりを外す(ms)
    slipTime: 420, // 外すとき、トゲをすり抜けさせる時間(ms)
};

/** 刺さって終わるとき */
export const HANG = {
    depth: 0.5, // トゲの根元から見て、体が刺さる位置（0〜1）
    struggle: 1300, // もがく時間(ms)
    reveal: 2300, // 刺さってからカード公開まで(ms)
    goal: 1600, // ゴールに着いてからカード公開まで(ms)
};

/** 体の上・下この範囲だけ、壁とトゲを物理計算する。縦長の画面に見えている範囲より広くすること */
export const ACTIVE = [1000, 1300];

export const HOLD = 1100; // 跳ぶまで(ms)
export const CROUCH = 320; // そのうち、しゃがんで力をためる時間(ms)
export const CROUCH_DEPTH = 19; // しゃがんで腰が下がる量

/** 体の分離。hits: 外れるまでに必要な、その部位への衝突の強さの合計 */
export const BREAK = {
    from: 1300, // この深さから外れ始める。回数の上限は rarity.js の tears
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
