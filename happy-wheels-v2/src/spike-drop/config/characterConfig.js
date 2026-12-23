/**
 * キャラクターの設定。クラス（動きの個性）は characters/、絵は graphics/characterArt.js。
 *
 * density   体の密度 / vehicle.density 乗り物の密度（重いほど、当たったときに体が振られる）
 * lean      上体の前傾(rad)
 * vehicle   座標は乗り物の原点（車輪の中心の高さ）から見た位置
 *   hip     腰の位置 / hands, feet: つかむ・踏む位置 [奥側, 手前側]。null なら離している（pose の角度を使う）
 *   mount   seat = 腰が座席に固定される / feet = 足だけで乗っている
 *   hull    当たり判定（凸多角形）
 *   wheels  車輪 { x, y, r, z(重なり順) }
 */
export const CHARACTERS = {
    bicycle: {
        name: '自転車のおじさん',
        density: 0.001,
        lean: 0.3,
        colors: { skin: '#ecbd96', shirt: '#e6e8ea', pants: '#8c7350', shorts: true, belly: 4, shoes: '#2f2f33', hair: '#4b4039', vehicle: '#2f8a5f' },
        vehicle: {
            density: 0.0008,
            hip: [-14, -32],
            hands: [[17, -44], [20, -44]],
            feet: [[-8, 5], [0, -9]],
            mount: 'seat',
            hull: [[-30, 0], [-20, -32], [22, -44], [34, -4], [0, 8]],
            wheels: { wheelB: { x: -32, y: 0, r: 19, z: 2.5 }, wheelF: { x: 32, y: 0, r: 19, z: 2.5 } },
        },
    },
    wheelchair: {
        name: '車椅子のおじさん',
        density: 0.0011,
        lean: -0.08,
        colors: { skin: '#e2ab84', shirt: '#b8323a', pants: '#4d5b70', belly: 2, shoes: '#6b4a35', hair: '#c9c7c2', brow: '#8e8b86', hat: '#3f6b4a', vehicle: '#2f3b52' },
        vehicle: {
            density: 0.0012,
            hip: [-4, -15],
            hands: [[14, -27], [14, -27]],
            feet: [[21, 10], [24, 10]],
            mount: 'seat',
            hull: [[-22, -48], [-12, -48], [34, -10], [36, 18], [-16, 12]],
            wheels: { wheelB: { x: 0, y: 0, r: 25, z: 5.5 }, wheelF: { x: 30, y: 16, r: 9, z: 2.5 } },
        },
    },
    segway: {
        name: 'セグウェイの人',
        density: 0.0009,
        lean: 0.08,
        colors: { skin: '#f2c9a8', shirt: '#22a08c', pants: '#33384f', shoes: '#d2567a', hair: '#6e3b22', hat: '#f0f0ec', vehicle: '#dcdfe2' },
        vehicle: {
            density: 0.0013,
            hip: [-4, -64],
            hands: [[20, -69], [20, -69]],
            feet: [[-9, -20], [3, -20]],
            mount: 'feet',
            hull: [[-20, -4], [-20, -11], [18, -70], [26, -68], [22, -4]],
            wheels: { wheelB: { x: 0, y: 0, r: 17, z: 5.5 } },
        },
    },
    skateboard: {
        name: 'スケボーの人',
        density: 0.0008,
        lean: 0.12,
        colors: { skin: '#b87a50', shirt: '#ee8a22', pants: '#2f66b0', shorts: true, shoes: '#c5302c', hair: '#1f1a18', hat: '#3d4046', vehicle: '#d0a050' },
        pose: { armL: [1.7, 1.35], armR: [-1.6, -1.9] },
        vehicle: {
            density: 0.0009,
            hip: [-2, -55],
            hands: null,
            feet: [[-17, -13], [13, -13]],
            mount: 'feet',
            hull: [[-40, -7], [40, -7], [32, 4], [-32, 4]],
            wheels: { wheelB: { x: -23, y: 8, r: 7, z: 2.5 }, wheelF: { x: 23, y: 8, r: 7, z: 2.5 } },
        },
    },
};
