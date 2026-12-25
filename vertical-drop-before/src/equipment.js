import Random from './random.js';
import { ZONE_IDS, ZONES } from './zones.js';

/**
 * 装備の性能。カードの中身とは無関係で、終わる深さ（zones.js の end）も変えない。
 *
 * fallSpeedMultiplier  落下速度の倍率
 * maxSpikeHits         耐えられる接触の回数。超えた接触でゲームオーバー。null なら回数の制限なし（通常の判定）
 * armorEnabled         耐えるたびに armorBreaks の順で装甲が外れる
 * width                体の中心から左端・右端までのおよその幅（SIZE を掛ける前。ledge と reach も同じ）。落ちる軌道の計算に使う
 * ledge, reach         立つ位置から板の端までと、そこから踏み出す（転がり出る）距離。省略すると config.js の STEP_OFF
 * approach             この step 数だけ手前まで、縦穴の真ん中を落ちる（省略すると、はじめから壁に沿う）
 * odds                 装備を指定しないときの出やすさの比。ZONE_IDS（白・青・黄・緑・赤・金）の順。0 はその組み合わせを使わない
 */
export const EQUIPMENT = {
    none: { name: '装備なし', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [14, 23], odds: [30, 25, 25, 20, 15, 10] },
    bicycle: { name: '自転車', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [26, 53], ledge: 43, reach: 52, odds: [16, 17, 17, 16, 15, 14] },
    wheelchair: { name: '車椅子', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [21, 36], ledge: 33, reach: 41, odds: [16, 17, 17, 16, 15, 14] },
    full_armor: {
        name: 'フルプレートアーマー', fallSpeedMultiplier: 1, maxSpikeHits: 2, armorEnabled: true, width: [16, 24],
        odds: [0, 8, 8, 15, 22, 28], // 白は落ちる距離が短く、3 回当たる間がない
        // 1 回目・2 回目の接触で外れる装甲
        armorBreaks: [
            ['shoulder_armor_left', 'shoulder_armor_right', 'arm_armor_right'],
            ['chest_armor', 'arm_armor_left', 'leg_armor_left', 'leg_armor_right'],
        ],
        hitInterval: 470, // 接触から次の接触までの落下距離(px)
    },
    underwear: { name: 'パンツ一丁', fallSpeedMultiplier: 1, maxSpikeHits: 0, armorEnabled: false, width: [14, 23], odds: [18, 14, 14, 12, 10, 8] },
    stilts: { name: '竹馬', fallSpeedMultiplier: 1, maxSpikeHits: null, armorEnabled: false, width: [16, 24], ledge: 10, reach: 10, odds: [15, 14, 14, 13, 13, 12] },
    parachute: {
        name: 'パラシュート', fallSpeedMultiplier: 0.75, maxSpikeHits: null, armorEnabled: false, width: [16, 23], odds: [5, 5, 5, 8, 10, 14],
        openDelay: 500, // 落ち始めてから開くまで(ms)
        canBeDamaged: true,
        approach: 75, // 触れる深さのこの step 数だけ手前まで、傘が壁に当たらないよう真ん中を落ちる
    },
};
export const EQUIPMENT_IDS = Object.keys(EQUIPMENT);

/** プレミアム演出：レインボー発光。時間は落ち始めてからの ms */
export const PREMIUM = {
    enabled: true,
    odds: [0, 0, 0, 0.06, 0.15, 0.4], // 指定しないときに出る確率。0 の色は、演出より先に終わってしまうので使えない
    minEnd: 5800, // 終わる深さを、最低でもここまで深くする。壁が元に戻る前にトゲへ触れさせないため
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

export const canEquip = (id, zone) => EQUIPMENT[id].odds[ZONE_IDS.indexOf(zone)] > 0;
export const canPremium = (zone) => PREMIUM.enabled && PREMIUM.odds[ZONE_IDS.indexOf(zone)] > 0;

/**
 * 終わる色・装備・プレミアム演出のうち、指定がないものを決める。
 * 先に色を選び、その色で使える装備と演出を選ぶ。装備や演出が指定されていれば、それを使える色から選ぶ
 */
export function pickCast({ zone, equipment, premium }, seed) {
    const rnd = new Random(seed ^ 0x51ab3c7);
    for (let i = 0; i < 20; i++) rnd.next();
    const pick = (ids, weight) => {
        let rest = rnd.next() * ids.reduce((sum, id) => sum + weight(id), 0);
        return ids.find((id) => (rest -= weight(id)) < 0) ?? ids[0];
    };
    zone ??= pick(ZONE_IDS.filter((id) => (!equipment || canEquip(equipment, id)) && (!premium || canPremium(id))), (id) => ZONES[id].weight);
    const n = ZONE_IDS.indexOf(zone);
    equipment ??= pick(EQUIPMENT_IDS, (id) => EQUIPMENT[id].odds[n]);
    premium ??= canPremium(zone) && rnd.next() < PREMIUM.odds[n];
    return { zone, equipment, premium, end: rnd.next() };
}

/** 傘が開いてからの、落下速度の上限の倍率。開いた瞬間に強く減速し、少し戻って落ち着く */
export function chuteSpeed(steps, multiplier) {
    const dip = multiplier * 0.62;
    if (steps < 14) return 1 + (dip - 1) * (steps / 14);
    return dip + (multiplier - dip) * Math.min(1, (steps - 14) / 34);
}
