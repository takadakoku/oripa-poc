/**
 * レアリティ別の終了地点と演出。ここに 1 件足せばランクを追加できる（終了深度の浅い順に並べる）。
 * 当選結果は外部から渡される値で決まり、物理演算の成り行きでは変わらない。
 *
 * end.depth     終了深度(m)。最下部は gameConfig.js の DEPTH.max
 * end.type      'gameover' = その深度のトゲ床で終わる / 'goal' = ゴールに入る（depth は DEPTH.max にする）
 * end.effect    gameover: 下の項目 / goal: effects/endEffects.js の GOAL_EFFECTS の名前
 *   power       衝突の強さ 0〜1
 *   blood       血しぶきの回数
 *   shake       画面揺れ [時間(ms), 強さ]（null でなし）
 *   dark        画面の暗転 0〜1
 *   flash       赤いフラッシュの時間(ms)
 *   slow        スローモーション { scale: 速さの倍率, time: 実時間(ms) }（null でなし）
 *   wait        激突から結果画面を出すまで(ms)。演出が終わる長さにする
 *
 * sever         体のパーツの分離。ゲームオーバー時は必ず全部（両腕・両脚・頭）外れる（null = 分離しない。ゴールするランク用）
 *   power       落下中、衝突の強さがこれ以上で分離する 0〜1
 *   fall        落下中に分離する数の上限
 *   burst       ゲームオーバー時に飛び散る速さの倍率
 *
 * wallBounce    左右の壁に強く当たったとき、反対側へ弾き返す
 * gimmicks      特殊ギミックの配置 [種類, 深度(m)]。種類は gimmicks/index.js。
 *               互いに 10m 以上、終了深度からも 8m 以上離す
 *
 * aura          キャラクターがまとう光 { color, from: 現れる深度(m) }
 *
 * look          ステージの見た目。前のランクの終了深度から、このランクの終了深度までの区間に使う
 *   spike       トゲの画像
 *   tint        トゲに重ねる色
 *   glow        トゲの発光 { color, alpha, every: 何本に 1 本光らせるか }
 *   embers      トゲから立ちのぼる火の粉の色
 *   shade       背景を暗くする量 0〜1
 *   light       背景に差す光 { color, alpha }
 *
 * hit.glow      衝突時の光の大きさ（0 でなし）
 * hit.sparks    火花の数 [軽い, 強い]
 * hit.shake     強い衝突で画面揺れに上乗せする量（基本の揺れは gameConfig.js の IMPACT.shake）
 * hit.stop      強い衝突で一瞬止める時間(ms)
 * hit.explosion 強い衝突で特殊爆発
 * reveal        結果画面（ui/ResultScreen.js）。スコアとカードは必ず同時に始まる
 *   duration    スコアとカードが止まるまで(秒)
 *   spin        カードが登場中に回る回数（整数）
 *   flash       登場と同時の閃光 0〜1
 *   rays        カードの後ろの光の筋 0〜1
 *   sparks      飛び散る光の粒の数
 */
export const RARITIES = {
    N: {
        color: '#c9d1d9',
        end: { depth: 15, type: 'gameover', effect: { power: 0.3, blood: 1, shake: null, dark: 0, flash: 0, slow: null, wait: 1200 } },
        sever: { power: 1, fall: 0, burst: 0.8 },
        wallBounce: false,
        gimmicks: [],
        look: { spike: 'spike_steel' },
        hit: { glow: 0, sparks: [0, 0], shake: 0, stop: 0, explosion: false },
        reveal: { duration: 0.7, spin: 0, flash: 0, rays: 0, sparks: 0 },
    },
    R: {
        color: '#4db5ff',
        end: { depth: 35, type: 'gameover', effect: { power: 0.65, blood: 2, shake: [300, 0.012], dark: 0, flash: 0, slow: null, wait: 1300 } },
        sever: { power: 0.55, fall: 1, burst: 1 },
        wallBounce: true,
        gimmicks: [],
        look: { spike: 'spike_steel', glow: { color: 0xff2a1a, alpha: 0.6, every: 3 } },
        hit: { glow: 70, sparks: [0, 0], shake: 0, stop: 0, explosion: false },
        reveal: { duration: 0.8, spin: 0, flash: 0, rays: 0.25, sparks: 16 },
    },
    SR: {
        color: '#c77dff',
        end: { depth: 55, type: 'gameover', effect: { power: 0.85, blood: 5, shake: [420, 0.018], dark: 0.6, flash: 0, slow: null, wait: 1500 } },
        sever: { power: 0.5, fall: 2, burst: 1.2 },
        wallBounce: false,
        gimmicks: [['rotor', 14], ['rotor', 30], ['rotor', 45]],
        look: { spike: 'spike_steel', glow: { color: 0xff2a1a, alpha: 0.45, every: 1 }, embers: 0xff4a2a, shade: 0.15 },
        hit: { glow: 90, sparks: [5, 12], shake: 0.006, stop: 30, explosion: false },
        reveal: { duration: 1, spin: 1, flash: 0.35, rays: 0.45, sparks: 28 },
    },
    SSR: {
        color: '#ffb52e',
        end: { depth: 80, type: 'gameover', effect: { power: 1, blood: 10, shake: [700, 0.03], dark: 0.35, flash: 450, slow: { scale: 0.22, time: 1300 }, wait: 2300 } },
        sever: { power: 0.45, fall: 3, burst: 1.6 },
        wallBounce: false,
        gimmicks: [['hammer', 14], ['rotor', 26], ['bomb', 37], ['hammer', 48], ['rotor', 60], ['bomb', 71]],
        look: { spike: 'spike_hot', tint: 0xff7a66, glow: { color: 0xff1a0a, alpha: 0.8, every: 1 }, embers: 0xff4a2a, shade: 0.65 },
        hit: { glow: 140, sparks: [8, 18], shake: 0.011, stop: 50, explosion: false },
        reveal: { duration: 1.4, spin: 2, flash: 0.7, rays: 0.7, sparks: 44 },
    },
    UR: {
        color: '#ffe27a',
        end: { depth: 100, type: 'goal', effect: 'ultimate' },
        sever: null,
        wallBounce: true,
        gimmicks: [['rotor', 12], ['hammer', 24], ['bomb', 35], ['rotor', 46], ['hammer', 58], ['bomb', 69], ['rotor', 80], ['bomb', 91]],
        aura: { color: 0xffd24a, from: 80 },
        look: { spike: 'spike_gold', glow: { color: 0xffc832, alpha: 0.5, every: 1 }, embers: 0xffd860, light: { color: 0xffb428, alpha: 0.55 } },
        hit: { glow: 160, sparks: [8, 18], shake: 0.014, stop: 60, explosion: true },
        reveal: { duration: 1.9, spin: 3, flash: 0.95, rays: 1, sparks: 60 },
    },
};

export const RARITY_ORDER = Object.keys(RARITIES);

/** 仮のカード。本番では start({ rarity, card }) で外部から渡す */
export const SAMPLE_CARDS = {
    N: { name: 'ノーマルカード', image: 'cards/n.svg', result: 'N賞 獲得' },
    R: { name: 'レアカード', image: 'cards/r.svg', result: 'R賞 当選！' },
    SR: { name: 'スーパーレアカード', image: 'cards/sr.svg', result: 'SR賞 当選！' },
    SSR: { name: 'スペシャルカード', image: 'cards/ssr.svg', result: 'SSR賞 大当たり！' },
    UR: { name: 'アルティメットカード', image: 'cards/ur.svg', result: 'UR賞 超大当たり！！' },
};
