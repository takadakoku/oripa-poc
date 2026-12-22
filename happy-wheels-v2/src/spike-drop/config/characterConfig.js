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
        colors: { skin: '#f2c199', shirt: '#f4f1e4', sleeve: '#f2c199', pants: '#7a6142', shoes: '#4a3526' },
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
        colors: { skin: '#e8ae84', shirt: '#d8574a', sleeve: '#d8574a', pants: '#5d6f86', shoes: '#e9e4d6' },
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
        colors: { skin: '#f7d0ae', shirt: '#4aa39a', sleeve: '#4aa39a', pants: '#3c3f58', shoes: '#f2efe4' },
        vehicle: {
            density: 0.0013,
            hip: [-4, -59],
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
        colors: { skin: '#c98d62', shirt: '#f08a24', sleeve: '#f08a24', pants: '#4a6fa5', shoes: '#d9402f' },
        pose: { armL: [1.7, 1.35], armR: [-1.6, -1.9] },
        vehicle: {
            density: 0.0009,
            hip: [-2, -47],
            hands: null,
            feet: [[-17, -13], [13, -13]],
            mount: 'feet',
            hull: [[-40, -7], [40, -7], [32, 4], [-32, 4]],
            wheels: { wheelB: { x: -23, y: 8, r: 7, z: 2.5 }, wheelF: { x: 23, y: 8, r: 7, z: 2.5 } },
        },
    },
};
