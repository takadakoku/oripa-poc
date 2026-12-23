/**
 * 画面・物理・ステージの共通設定。
 * 長さは論理座標（ステージの横幅 480）の px、速度は px/step（1 step = 1/60 秒）。
 * レアリティで変わる値（到達する深さ、時間、壊れやすさなど）は rarityConfig.js、キャラクターごとの値は characterConfig.js。
 */
export const VIEW = {
    minHeight: 640, // 縦に最低限見せる範囲。横長の画面では左右に壁が広がる
    maxResolution: 2, // 高 DPI 端末での描画解像度の上限
};

export const STAGE = {
    width: 480,
    wall: 16, // 壁がいちばん引っ込んだときの、画面端からの厚み
    openWall: 40, // 開始地点・床・引っかかる場所の手前など、広く開けておく場所での厚み
    length: 30000, // 足場から床まで
    startY: 380, // 開始時の足場の高さ
    spikeFrom: 170, // 足場からトゲが始まるまで
    floorClear: 330, // 最後のトゲから床まで
    window: [480, 720], // キャラクターの上・下この範囲だけ、壁とトゲを実体化する
};

/** 針状のトゲの種類。base = 根元の太さ、len = 長さ、weight = 出やすさ（0 は決まった場所だけで使う） */
export const SPIKES = {
    short: { base: 4, len: 40, weight: 2 },
    mid: { base: 4.5, len: 52, weight: 4 },
    long: { base: 5, len: 64, weight: 3 },
    hook: { base: 8, len: 78, weight: 0 }, // 非 UR が引っかかるトゲ
};

/** トゲの当たり判定。細くてもすり抜けないよう、見た目の線より少しだけ太くする */
export const SPIKE_HIT = { base: 2, tip: 2.2, reach: 0.97 }; // 根元の片側に足す幅 / 先端の片側の幅 / 長さの割合

/**
 * 壁とトゲの配置パターン。どれを使うかは rarityConfig.js の stage。
 * wave: 次の曲がり角までの距離 / amp: 通り道が左右にずれる幅 / gap: 壁から壁までの最小の幅 / rough: 左右別々の凹凸 /
 * cluster: 1 列に並ぶトゲの本数 / step: その中での間隔（一定） / space: 次の列までの隙間 / tilt: 列ごとの角度のばらつき(rad) / length: 列ごとの長さのばらつき（±）
 * amp が小さいと、まっすぐ落ちるキャラクターがトゲに当たらなくなる。
 * gap から左右のトゲの長さを引いた幅は、キャラクターが通れるだけ残すこと
 */
export const STAGE_PATTERNS = {
    gentle: { wave: [650, 1050], amp: 94, gap: 286, rough: 26, cluster: [7, 14], step: 19, space: [45, 90], tilt: 0.16, length: 0.1 },
    winding: { wave: [480, 860], amp: 97, gap: 284, rough: 24, cluster: [8, 16], step: 18, space: [40, 80], tilt: 0.18, length: 0.1 },
    wild: { wave: [400, 700], amp: 98, gap: 284, rough: 24, cluster: [9, 18], step: 17, space: [36, 70], tilt: 0.2, length: 0.1 },
};

/** 非 UR が引っかかる場所 */
export const TRAP = {
    calm: 1650, // 手前のこの距離は壁を広く開け、まっすぐ落とす
    decideAt: 1200, // この距離まで来たら、落ちてくる位置に合わせて出っ張りを作る（rise + STAGE.window の下側 + 240 より大きくする）
    rise: 180, // 出っ張りの上側・下側の長さ
    missed: 260, // 万一この距離を過ぎても触れなければ、いちばん近いトゲに引っかける
};

export const PHYSICS = {
    step: 1000 / 60,
    maxSubSteps: 4,
    friction: 0.05,
    frictionAir: 0.01,
    restitution: 0.1,
    jointStiffness: 0.9,
    maxSpin: 0.4,
    maxSideSpeed: 10,
    maxLimbSpeed: 9, // 体に対する手足の速度の上限（関節が外れて見えるのを防ぐ）
    muscle: { tone: 0.02, limit: 0.3, damping: 0.05, limpRange: 0.12 }, // 姿勢を戻す力 / 可動域の硬さ / 減衰 / 脱力で広がる可動域
    limpTime: 900, // 被弾で脱力してから力が戻るまで(ms)
};

/** 落下の制御。普段は横の動きを抑えてまっすぐ落とし、当たった直後だけ抑えるのをやめる */
export const FALL = {
    sideDamping: 0.22, // 普段、上限を超えた横の速度を 1 step で減らす割合
    recoilDamping: 0.05, // 反動の間の、横の速度の減り方
    speedRange: [0.75, 1.35], // 予定の時間に合わせるため、落下速度を増減してよい範囲
    hitLoss: 1.12, // 衝突で遅れるぶんの見込み
    hurryAfter: 1.08, // 予定のこの倍を過ぎたら、トゲをすり抜けさせて急がせる
};

/** 引っかかってからカード公開まで */
export const STRUGGLE = {
    pull: 260, // トゲに深く刺さるまで(ms)
    depth: 20, // トゲの先端から、刺さる位置まで
    anchor: [0, -7], // 胴体のどこに刺さるか（上のほうにすると、体がぶら下がる）
    kick: [90, 230], // 手足をばたつかせる間隔(ms)
    kickPower: 0.34,
    sway: 0.09, // 体を左右に揺らす力
    tired: 0.45, // 最後にはこの割合まで力が弱まる
    damage: [650, 1100], // 小さな破損の間隔(ms)
    zoom: 1.2,
};

/** トゲとの接触の拾い方。壊れ方は damageConfig.js */
export const DAMAGE = {
    cooldown: 380, // 同じパーツが次にダメージを受けるまで(ms)
    globalCooldown: 110, // 体全体で、次の衝突演出まで(ms)
    minSpeed: 1, // これより弱い接触は無視する
};

/** 分離したパーツ */
export const LOOSE = {
    speed: 8, // 飛び出す速さ（damageConfig の burst を掛ける）
    spin: 0.5,
    speedCap: [0.8, 1.08], // 落下速度の上限（本体の落下速度に対する割合）。本体の近くを一緒に落ちて見える
    offscreenLife: 900, // 画面外に出てから消すまで(ms)
};

/** 見た目の動き。昔の Flash と同じ 30 コマ/秒で、伸縮はさせない */
export const MOTION = {
    pose: 1000 / 30, // 体の形を更新する間隔(ms)。落下とカメラの動きは滑らかなまま
    pop: 0, // 当たった・外れたパーツが膨らむ割合
    popTime: 320, // 元の大きさに戻るまで(ms)
};

/** UR が当たったとき、一緒に折れるトゲの範囲 */
export const BREAK_RADIUS = 44;

export const CAMERA = {
    heroAt: 0.36, // キャラクターを画面の上からどの位置に置くか
    follow: 0.16, // 追従の速さ（1 step あたり）
    floorMargin: 170, // 着地後、床の下に見せる高さ（カード名とボタンが入る）
};

export const TIMING = {
    start: 700, // 足場が開くまで(ms)
    landing: 450, // 着地からカード出現まで(ms)
    stuck: 500, // ほとんど落ちていない状態がこれだけ続いたら引っかかりを外す(ms)
    ghost: 350, // 外すとき、トゲをすり抜けさせる時間(ms)
    exhausted: 700, // 力尽きてから GAME OVER まで(ms)
    gameOver: 1700, // GAME OVER を見せる時間(ms)
    overtime: 1.8, // 予定の落下時間のこの倍を超えたら、落下を打ち切って先へ進める
};

/** 血。動きだけの設定で、壊れ方は damageConfig.js */
export const BLOOD = {
    max: 340, // 同時に表示する粒の数
    gravity: 0.32, // px/step²
    life: [500, 1100], // 空中で消えるまで(ms)
    stain: [1500, 3200], // 壁に付いてから消えるまで(ms)
    flow: 2600, // 切り口から流れ続ける時間(ms)
    strand: [26, 58], // 切れた直後につながっている筋が、切れる長さ(px)
};

export const LIMITS = {
    particles: 70, // 種類ごとの同時表示数
};
