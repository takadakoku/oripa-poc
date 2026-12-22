import { APP_TITLE } from '../config/gameConfig.js';

/**
 * N（ハズレ・最低賞）：約9秒
 * ボスは出さず、ゾンビの群れを倒して静かに終わる。結果表示も控えめ。
 */
export default {
    id: 'n',
    duration: 9000,
    stage: { no: 'STAGE 01', name: APP_TITLE },
    reward: { rarity: 'N', name: 'NORMAL REWARD', image: 'cards/n.svg' },

    timeline: [
        { time: 0, action: 'fade_in', params: { duration: 800 } },
        { time: 800, action: 'background_show', params: { duration: 800 } },
        { time: 1600, action: 'soldier_appear', params: { stagger: 40 } },
        { time: 2300, action: 'zombie_appear', params: { count: 12, spread: 1800 } },
        { time: 3000, action: 'shooting_start' },
        { time: 3600, action: 'shooting_hit' },
        { time: 5800, action: 'zombie_explosion', params: { power: 'small', interval: 70, banner: 'MISSION COMPLETE' } },
        { time: 7000, action: 'flash_blackout', params: { duration: 600 } },
        { time: 7700, action: 'reward_reveal' },
        { time: 8700, action: 'result_show' },
    ],
};
