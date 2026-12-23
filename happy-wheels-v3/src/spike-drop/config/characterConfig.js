/**
 * キャラクターの設定。クラス（動きの個性）は characters/、絵は graphics/characterArt.js。
 *
 * density   体の密度 / vehicle.density 乗り物の密度（重いほど、当たったときに体が振られる）
 * lean      上体の前傾(rad)
 * colors    shorts: 短パン / sleeve: 'long' なら長袖 / belly: 腹の出方(px)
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
        lean: 0.42,
        colors: { skin: '#f3c79c', shirt: '#dfe3e6', pants: '#a08653', shorts: true, belly: 3, shoes: '#3a3a40', hair: '#5b4636', vehicle: '#2f9463' },
        vehicle: {
            density: 0.0008,
            hip: [-20, -41],
            hands: [[21, -46], [23, -46]],
            feet: [[-9, 7], [-1, -5]],
            mount: 'seat',
            hull: [[-30, 0], [-26, -36], [22, -46], [34, -4], [0, 8]],
            wheels: { wheelB: { x: -33, y: 0, r: 20, z: 2.5 }, wheelF: { x: 33, y: 0, r: 20, z: 2.5 } },
        },
    },
    wheelchair: {
        name: '車椅子のおじさん',
        density: 0.0011,
        lean: -0.08,
        colors: { skin: '#eab48c', shirt: '#b03a3c', sleeve: 'long', pants: '#5c6a7c', belly: 2, shoes: '#6b4a35', hair: '#c4bfb4', brow: '#8e877a', hat: '#4d7350', vehicle: '#34456b' },
        vehicle: {
            density: 0.0012,
            hip: [-5, -18],
            hands: [[11, -29], [14, -29]],
            feet: [[25, 12], [28, 12]],
            mount: 'seat',
            hull: [[-22, -48], [-12, -48], [34, -10], [36, 18], [-16, 12]],
            wheels: { wheelB: { x: -3, y: 0, r: 25, z: 5.5 }, wheelF: { x: 29, y: 16, r: 9, z: 2.5 } },
        },
    },
    segway: {
        name: 'セグウェイの人',
        density: 0.0009,
        lean: 0.08,
        colors: { skin: '#f7cfae', shirt: '#2fa394', sleeve: 'long', pants: '#3d4460', shoes: '#cf5a78', hair: '#7a4426', hat: '#e9ebe6', vehicle: '#cfd4d8' },
        vehicle: {
            density: 0.0013,
            hip: [-4, -70],
            hands: [[22, -80], [22, -80]],
            feet: [[-9, -20], [3, -20]],
            mount: 'feet',
            hull: [[-20, -4], [-20, -13], [19, -80], [26, -78], [22, -4]],
            wheels: { wheelB: { x: 0, y: 0, r: 17, z: 5.5 } },
        },
    },
    skateboard: {
        name: 'スケボーの人',
        density: 0.0008,
        lean: 0.12,
        colors: { skin: '#b9805a', shirt: '#e08a2c', pants: '#47699c', shorts: true, shoes: '#b8393a', hair: '#2a211e', hat: '#5a6069', vehicle: '#c69a56' },
        pose: { armL: [1.5, 1.1], armR: [-1.3, -1.8] },
        vehicle: {
            density: 0.0009,
            hip: [-2, -60],
            hands: null,
            feet: [[-17, -13], [13, -13]],
            mount: 'feet',
            hull: [[-40, -7], [40, -7], [32, 4], [-32, 4]],
            wheels: { wheelB: { x: -23, y: 8, r: 7, z: 2.5 }, wheelF: { x: 23, y: 8, r: 7, z: 2.5 } },
        },
    },
};
