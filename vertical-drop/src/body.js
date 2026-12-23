import { SIZE } from './config.js';
import { BIKE, CHAIR } from './gearArt.js';

/** 体と装備の形。ここの長さは SIZE を掛ける前の値で、原点は胸の中心。物理（Ragdoll.js）とカードの絵（figure.js）の両方が使う */
export { SIZE };

/** 絵の中での、剛体の中心の位置（0〜1） */
export const ORIGIN = {
    head: [18 / 36, 16 / 40],
    torso: [16 / 34, 20 / 40],
    pelvis: [13 / 28, 12 / 26],
    armUpper: [10 / 20, 16 / 34],
    armLower: [9 / 20, 15 / 36],
    legUpper: [13 / 26, 22 / 46],
    legLower: [12 / 36, 18 / 48],
};

/** [名前, 絵, x, y, 幅, 高さ]。奥から順。立ち姿での位置。頭だけは幅を半径として使う */
export const PARTS = [
    ['foreArmL', 'armLower', -0.5, 19, 7, 23],
    ['upperArmL', 'armUpper', -0.5, 0.5, 7, 24],
    ['shinL', 'legLower', 0, 60, 9, 32],
    ['thighL', 'legUpper', 0, 33.5, 9, 33],
    ['head', 'head', 0, -25, 10.5, 0],
    ['pelvis', 'pelvis', 0, 16, 13, 13],
    ['torso', 'torso', 0, 0, 14, 27],
    ['shinR', 'legLower', 0, 60, 9, 32],
    ['thighR', 'legUpper', 0, 33.5, 9, 33],
    ['upperArmR', 'armUpper', -0.5, 0.5, 7, 24],
    ['foreArmR', 'armLower', -0.5, 19, 7, 23],
];

/** [親, 子, 関節の x, y, 最小角度, 最大角度]（ラジアン。マイナスが前 = 右に曲がる向き） */
export const JOINTS = [
    ['torso', 'head', 0, -14, -0.4, 0.4],
    ['torso', 'pelvis', 0, 11, -0.12, 0.12],
    ['torso', 'upperArmL', -0.5, -9, -3.6, 1.1],
    ['torso', 'upperArmR', -0.5, -9, -3.6, 1.1],
    ['upperArmL', 'foreArmL', -0.5, 10, -2.6, 0],
    ['upperArmR', 'foreArmR', -0.5, 10, -2.6, 0],
    ['pelvis', 'thighL', 0, 20, -2.4, 0.3],
    ['pelvis', 'thighR', 0, 20, -2.4, 0.3],
    ['thighL', 'shinL', 0, 47, 0, 2.5],
    ['thighR', 'shinR', 0, 47, 0, 2.5],
];

const REST = Object.fromEntries(PARTS.map(([name, , x, y]) => [name, { x, y }]));
const turn = ({ x, y }, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });

/** 関節の角度から、各パーツの位置を求める */
function solve(angles) {
    const at = { torso: { x: 0, y: 0, angle: angles.torso ?? 0 } };
    for (const [parent, child, x, y] of JOINTS) {
        const joint = add(at[parent], turn(sub({ x, y }, REST[parent]), at[parent].angle));
        const angle = angles[child] ?? 0;
        at[child] = { ...add(joint, turn(sub(REST[child], { x, y }), angle)), angle };
    }
    return at;
}

/** 手足の先を target に届かせる 2 本の骨の角度。bend: ひざ -1 / ひじ 1 */
function reach(from, target, l1, l2, bend) {
    const d = Math.min(Math.hypot(target.x - from.x, target.y - from.y), l1 + l2 - 0.5);
    const base = Math.atan2(-(target.x - from.x), target.y - from.y);
    const upper = base + bend * Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
    const mid = add(from, turn({ x: 0, y: l1 }, upper));
    return [upper, Math.atan2(-(target.x - mid.x), target.y - mid.y)];
}

/** 乗り物。位置は車輪の中心の高さを原点にした、縮尺 k を掛ける前の値 */
const VEHICLES = {
    bicycle: {
        k: BIKE, lean: 0.34, hip: [-20, -43], hands: [[24, -48], [25, -47]], feet: [[-10, 7], [0, -6]],
        frame: { art: 'gear/bike_frame', x: 0, y: -22, w: 50, h: 28 }, ground: 20,
        wheels: [{ name: 'wheelB', art: 'gear/bike_wheel', x: -33, y: 0, r: 20 }, { name: 'wheelF', art: 'gear/bike_wheel', x: 33, y: 0, r: 20 }],
    },
    wheelchair: {
        k: CHAIR, lean: -0.05, hip: [-4, -20], hands: [[11, -28], [13, -28]], feet: [[33, 14], [36, 14]],
        frame: { art: 'gear/chair_frame', x: 0, y: -18, w: 36, h: 44 }, ground: 25,
        wheels: [{ name: 'wheelB', art: 'gear/chair_big', x: -3, y: 0, r: 25, front: true }, { name: 'wheelF', art: 'gear/chair_small', x: 29, y: 16, r: 9 }],
    },
};

/** 鎧。[装甲の名前, 着けているパーツ, 絵, 外れたときの幅, 高さ] */
export const PLATES = [
    ['helmet', 'head', 'helmet', 24, 26],
    ['chest_armor', 'torso', 'chest', 20, 28],
    ['chest_armor', 'pelvis', 'faulds', 20, 16],
    ['shoulder_armor_left', 'upperArmL', 'shoulder', 14, 16],
    ['shoulder_armor_right', 'upperArmR', 'shoulder', 14, 16],
    ['arm_armor_left', 'foreArmL', 'arm', 9, 24],
    ['arm_armor_right', 'foreArmR', 'arm', 9, 24],
    ['leg_armor_left', 'thighL', 'thigh', 13, 30],
    ['leg_armor_left', 'shinL', 'greave', 12, 30],
    ['leg_armor_right', 'thighR', 'thigh', 13, 30],
    ['leg_armor_right', 'shinR', 'greave', 12, 30],
];

/** 傘。背中につなぐ場所と、体の上での位置 */
export const CANOPY = { name: 'canopy', art: 'gear/canopy', w: 78, h: 24, back: [-4, -10], y: -92 };

/**
 * 装備を着けた、始まりの姿勢。
 *   at      パーツ名 → { x, y, angle }
 *   parts   装備の剛体 { name, art, x, y, w, h または r, z, need }（z は PARTS の番号と比べた重なり順、need は外れるまでの傷）
 *   joints  { parent, child, x, y, min, max }（x, y は始まりの姿勢での位置）
 *   grips   手足で握っている・踏んでいる点 { part, to, x, y }
 *   foot    胸の中心から地面まで
 */
export function buildBody(equipment) {
    const v = VEHICLES[equipment];
    if (!v) {
        const at = solve({});
        const body = { at, parts: [], joints: [], grips: [], foot: 79 };
        if (equipment === 'stilts') {
            body.foot = 143;
            for (const [side, z] of [['L', 2.5], ['R', 8.5]]) {
                const [upper, lower] = [`stiltTop${side}`, `stiltEnd${side}`];
                body.parts.push({ name: upper, art: 'gear/stilt_upper', x: 4, y: 72, w: 5, h: 57, z, need: 1.5 }, { name: lower, art: 'gear/stilt_lower', x: 4, y: 121, w: 5, h: 42, z, need: 0.6, broken: 'gear/stilt_lower_broken' });
                body.joints.push({ parent: `shin${side}`, child: upper, x: 4, y: 74, min: -0.05, max: 0.05 }, { parent: upper, child: lower, x: 4, y: 100, min: -0.02, max: 0.02 });
            }
        }
        return body;
    }
    const { k, lean, hip, hands, feet, frame, wheels, ground } = v;
    const angles = { torso: lean, head: lean * 0.4, pelvis: lean * 0.7 };
    let at = solve(angles);
    // 腰が座席に載る位置に、乗り物を置く
    const seat = add(at.pelvis, turn({ x: 0, y: 4 }, angles.pelvis));
    const base = { x: seat.x - hip[0] * k, y: seat.y - hip[1] * k };
    const point = ([x, y]) => ({ x: base.x + x * k, y: base.y + y * k });
    const shoulder = turn({ x: -0.5, y: -9 }, lean);
    ['L', 'R'].forEach((s, i) => {
        [angles[`upperArm${s}`], angles[`foreArm${s}`]] = reach(shoulder, point(hands[i]), 19, 19, 1);
        [angles[`thigh${s}`], angles[`shin${s}`]] = reach(seat, point(feet[i]), 27, 30, -1);
    });
    at = solve(angles);
    const parts = [{ name: 'frame', art: frame.art, ...point([frame.x, frame.y]), w: frame.w * k, h: frame.h * k, z: 4.5, need: 1.9, offset: [frame.x * k, frame.y * k] }];
    const joints = [{ parent: 'pelvis', child: 'frame', ...seat, min: -angles.pelvis - 0.08, max: -angles.pelvis + 0.08 }];
    for (const w of wheels) {
        parts.push({ name: w.name, art: w.art, ...point([w.x, w.y]), r: w.r * k, z: w.front ? 8.5 : 4.2, need: 0.8 });
        joints.push({ parent: 'frame', child: w.name, ...point([w.x, w.y]), min: -Infinity, max: Infinity });
    }
    const grips = ['L', 'R'].flatMap((s, i) => [{ part: `foreArm${s}`, to: 'frame', ...point(hands[i]) }, { part: `shin${s}`, to: 'frame', ...point(feet[i]) }]);
    return { at, parts, joints, grips, foot: base.y + ground * k };
}

/** パーツの絵の名前 */
export const artOf = (art, look, equipment, face = 'calm') => (art === 'head' ? `${look}/head_${face}` : equipment === 'underwear' ? `bare/${look}/${art}` : `${look}/${art}`);
