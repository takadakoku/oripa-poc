import Random from './random.js';
import { ORDER } from './rarity.js';

/**
 * 装備の性能。当選結果とは無関係で、終わる深さ（rarity.js の end）も変えない。
 *
 * fallSpeedMultiplier  落下速度の倍率
 * maxSpikeHits         耐えられる接触の回数。超えた接触でゲームオーバー。null なら回数の制限なし（通常の判定）
 * armorEnabled         耐えるたびに armorBreaks の順で装甲が外れる
 * width                体の中心から左端・右端までのおよその幅(px)。落ちる軌道の計算に使う
 * ledge, reach         立つ位置から板の端までと、そこから踏み出す（転がり出る）距離。省略すると config.js の STEP_OFF
 * approach             この step 数だけ手前まで、縦穴の真ん中を落ちる（省略すると、はじめから壁に沿う）
 * odds                 装備を指定しないときの出やすさの比。ORDER（N / R / SR / SSR / UR）の順。0 はその組み合わせを使わない
 */
export const EQUIPMENT = {
    none: { name: '装備なし', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [19, 32], odds: [30, 25, 20, 15, 10] },
    bicycle: { name: '自転車', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [36, 74], ledge: 60, reach: 73, odds: [16, 17, 16, 15, 14] },
    wheelchair: { name: '車椅子', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [30, 50], ledge: 46, reach: 58, odds: [16, 17, 16, 15, 14] },
    full_armor: {
        name: 'フルプレートアーマー', fallSpeedMultiplier: 1, maxSpikeHits: 2, armorEnabled: true, width: [22, 34],
        odds: [0, 8, 15, 22, 28], // N は落ちる距離が短く、3 回当たる間がない
        // 1 回目・2 回目の接触で外れる装甲
        armorBreaks: [
            ['shoulder_armor_left', 'shoulder_armor_right', 'arm_armor_right'],
            ['chest_armor', 'arm_armor_left', 'leg_armor_left', 'leg_armor_right'],
        ],
        hitInterval: 470, // 接触から次の接触までの落下距離(px)
    },
    underwear: { name: 'パンツ一丁', fallSpeedMultiplier: 1, maxSpikeHits: 0, armorEnabled: false, width: [19, 32], odds: [18, 14, 12, 10, 8] },
    stilts: { name: '竹馬', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [22, 34], ledge: 14, reach: 14, odds: [15, 14, 13, 13, 12] },
    parachute: {
        name: 'パラシュート', fallSpeedMultiplier: 0.75, maxSpikeHits: null, armorEnabled: false, width: [22, 32], odds: [5, 5, 8, 10, 14],
        openDelay: 500, // 落ち始めてから開くまで(ms)
        canBeDamaged: true,
        approach: 75, // 触れる深さのこの step 数だけ手前まで、傘が壁に当たらないよう真ん中を落ちる
    },
};
export const EQUIPMENT_IDS = Object.keys(EQUIPMENT);

/** プレミアム演出：レインボー発光。時間は落ち始めてからの ms */
export const PREMIUM = {
    enabled: true,
    odds: [0, 0, 0.06, 0.15, 0.4], // 指定しないときに出る確率。0 のレアリティは、演出より先に終わってしまうので使えない
    duration: 5000,
    wallExpansion: {
        enabled: true,
        start: 0.6, // 広がる前の幅（通常の通路幅に対する倍率）。縦長の画面では壁の外側に余白がないので、狭めておいてから広げる
        maxExpansion: 1.5, // いちばん広い幅の倍率。壁が画面の外に出ない幅で止める
        from: 1000, // 広がり始め
        to: 4000, // 最大幅になる
        settle: 1200, // duration の後、通常の形に戻るまで
        ahead: 0.6, // 体より下ほど先に広がる度合い
    },
    effects: { rainbowWallGlow: true, characterAura: true, rainbowParticles: true, fadeOutDuration: 2000 },
};

export const canEquip = (id, rarity) => EQUIPMENT[id].odds[ORDER.indexOf(rarity)] > 0;
export const canPremium = (rarity) => PREMIUM.enabled && PREMIUM.odds[ORDER.indexOf(rarity)] > 0;

/** 指定がないときの、装備とプレミアム演出の有無を決める。確定済みのレアリティを受け取るだけで、変えることはない */
export function pickCast(rarity, seed) {
    const rnd = new Random(seed ^ 0x51ab3c7);
    for (let i = 0; i < 20; i++) rnd.next();
    const n = ORDER.indexOf(rarity);
    let rest = rnd.next() * EQUIPMENT_IDS.reduce((sum, id) => sum + EQUIPMENT[id].odds[n], 0);
    const equipment = EQUIPMENT_IDS.find((id) => (rest -= EQUIPMENT[id].odds[n]) < 0) ?? 'none';
    return { equipment, premium: canPremium(rarity) && rnd.next() < PREMIUM.odds[n] };
}

/** 傘が開いてからの、落下速度の上限の倍率。開いた瞬間に強く減速し、少し戻って落ち着く */
export function chuteSpeed(steps, multiplier) {
    const dip = multiplier * 0.62;
    if (steps < 14) return 1 + (dip - 1) * (steps / 14);
    return dip + (multiplier - dip) * Math.min(1, (steps - 14) / 34);
}
