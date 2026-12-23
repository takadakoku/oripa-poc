import BicycleCharacter from './BicycleCharacter.js';
import WheelchairCharacter from './WheelchairCharacter.js';
import SegwayCharacter from './SegwayCharacter.js';
import SkateboardCharacter from './SkateboardCharacter.js';

/** 種類を増やすときは、ここ・config/characterConfig.js・graphics/characterArt.js に追加する */
export const CHARACTER_CLASSES = {
    bicycle: BicycleCharacter,
    wheelchair: WheelchairCharacter,
    segway: SegwayCharacter,
    skateboard: SkateboardCharacter,
};
