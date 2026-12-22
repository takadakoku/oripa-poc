/**
 * 人型キャラクターの体の構成。座標は胴体の中心が原点で、直立したときの位置（CHARACTER.scale を掛ける前）。
 * 腕と脚は、ひじ・ひざが曲がるよう上下 2 つの剛体に分けている。
 *
 * PARTS   w/h/radius … 当たり判定、view … 画像の表示サイズ、z … 重なり順、core … 体幹（手足以外）、shade … 奥側の手足を暗くする色
 * JOINTS  a/b … 親・子それぞれの中心から見た関節の位置、rest … 自然な角度、range … rest からの可動域(rad)
 */
const ARM = { w: 6, upper: 16, lower: 17 };
const LEG = { w: 7, upper: 19, lower: 20 };
const SHOULDER_Y = -11;
const HIP_Y = 14;
const FAR = 0xb4b4bc;

/** 上から順に関節 → 関節の長さ len。両端の丸みで関節に重なるよう、幅のぶん長くする */
const limb = (x, top, len, w, rest) => ({ x, y: top + len / 2, w, h: len + w, ...rest });

export const PARTS = {
    head: { x: 0, y: -29, radius: 14, texture: 'head', view: [40, 40], z: 5, core: true },
    torso: { x: 0, y: 0, w: 18, h: 34, texture: 'torso', view: [24, 40], z: 4, core: true },

    armUpperL: limb(-6, SHOULDER_Y, ARM.upper, ARM.w, { texture: 'arm_upper', view: [12, 26], z: 1, shade: FAR }),
    armLowerL: limb(-6, SHOULDER_Y + ARM.upper, ARM.lower, ARM.w, { texture: 'arm_lower', view: [14, 28], z: 0, shade: FAR }),
    armUpperR: limb(6, SHOULDER_Y, ARM.upper, ARM.w, { texture: 'arm_upper', view: [12, 26], z: 7 }),
    armLowerR: limb(6, SHOULDER_Y + ARM.upper, ARM.lower, ARM.w, { texture: 'arm_lower', view: [14, 28], z: 6 }),

    legUpperL: limb(-4, HIP_Y, LEG.upper, LEG.w, { texture: 'leg_upper', view: [12, 30], z: 1.5, shade: FAR }),
    legLowerL: limb(-4, HIP_Y + LEG.upper, LEG.lower, LEG.w, { texture: 'leg_lower', view: [24, 32], z: 1.2, shade: FAR }),
    legUpperR: limb(4, HIP_Y, LEG.upper, LEG.w, { texture: 'leg_upper', view: [12, 30], z: 3.5 }),
    legLowerR: limb(4, HIP_Y + LEG.upper, LEG.lower, LEG.w, { texture: 'leg_lower', view: [24, 32], z: 3 }),
};

const arm = (side, x, rest) => [
    { parent: 'torso', child: `armUpper${side}`, a: [x, SHOULDER_Y], b: [0, -ARM.upper / 2], rest, range: [-2.4, 2.4] },
    { parent: `armUpper${side}`, child: `armLower${side}`, a: [0, ARM.upper / 2], b: [0, -ARM.lower / 2], rest: -0.35, range: [-2.0, 0.4] },
];
const leg = (side, x, rest) => [
    { parent: 'torso', child: `legUpper${side}`, a: [x, HIP_Y], b: [0, -LEG.upper / 2], rest, range: [-1.7, 1.1] },
    { parent: `legUpper${side}`, child: `legLower${side}`, a: [0, LEG.upper / 2], b: [0, -LEG.lower / 2], rest: 0.15, range: [-0.2, 2.1] },
];

export const JOINTS = [
    { parent: 'torso', child: 'head', a: [0, -16], b: [0, 13], rest: 0, range: [-0.6, 0.6] },
    ...arm('L', -6, 0.55),
    ...arm('R', 6, -0.45),
    ...leg('L', -4, 0.2),
    ...leg('R', 4, -0.2),
];
