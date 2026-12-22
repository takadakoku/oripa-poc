import Hammer from './Hammer.js';
import Rotor from './Rotor.js';
import BombTrap from './BombTrap.js';

/**
 * 特殊ギミックの種類。足すときはここに登録し、gameConfig.js の GIMMICKS に大きさ・強さを書いて、
 * rarities.js の gimmicks で深度を指定して配置する。
 *
 * それぞれのクラスが持つもの:
 *   step(hero)        物理 1 step ごとの動き。hero は落下中だけ渡される（触れられないときは null）
 *   strike(contact)   体が触れたときの弾き方 { vx, vy, power }。当たり判定の無いものは不要
 *   update(time)      見た目の更新（省略可）
 */
const TYPES = { hammer: Hammer, rotor: Rotor, bomb: BombTrap };

export const createGimmick = (scene, { type, x, y }) => new TYPES[type](scene, x, y);
