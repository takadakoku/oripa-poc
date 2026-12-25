/** 舞台の寸法（m）。モデル制作、物理演算、描画のすべてがここを使う。+z が手前、トラックは +z へ走る */
export const WALK = { y: 2.2, left: -1.05, right: 2.3, from: 9, to: -70, rail: 1.1, railX: -0.88 };
export const GIRDER = { bottom: 4.7, top: 6.25, front: -12.8, back: -9.8, from: -20.5, to: 4.2 }; // front はトラックが来る側の面
export const ROAD = { right: -1.2, left: -18.4, lanes: { truck: -4.75, near: -8.1, far: [-12.3, -15.7] } };
export const TRUCK = { length: 7.75, width: 2.3, floor: 1.1, bedFrom: -2.1, bedTo: -7.45, bulkhead: 3.05 };
export const HERO = { size: [0.64, 0.46, 0.54], end: [-0.02, -1.22], yaw: -0.2 };
