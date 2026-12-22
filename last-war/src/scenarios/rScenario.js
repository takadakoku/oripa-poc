import { APP_TITLE } from '../config/gameConfig.js';

/**
 * R（小当たり）：約11秒
 * ボスは出ないが、グレネードで群れをまとめて吹き飛ばす派手な爆発で締める。
 */
export default {
    id: 'r',
    duration: 11000,
    stage: { no: 'STAGE 01', name: APP_TITLE },
    reward: { rarity: 'R', name: 'RARE REWARD', image: 'cards/r.svg' },

    timeline: [
        { time: 0, action: 'fade_in', params: { duration: 850 } },
        { time: 900, action: 'background_show', params: { duration: 850 } },
        { time: 1700, action: 'soldier_appear', params: { stagger: 42 } },
        { time: 2500, action: 'zombie_appear', params: { count: 18, spread: 2400 } },
        { time: 3300, action: 'shooting_start' },
        { time: 4000, action: 'shooting_hit' },
        { time: 6300, action: 'zombie_explosion', params: { grenade: true, power: 'big', interval: 45, banner: 'WAVE CLEAR' } },
        { time: 8200, action: 'flash_blackout', params: { duration: 650 } },
        { time: 9100, action: 'reward_reveal' },
        { time: 10500, action: 'result_show' },
    ],
};
