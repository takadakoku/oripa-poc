import { APP_TITLE } from '../config/gameConfig.js';

/**
 * SR（中当たり）：約15秒
 * 中型ボスが登場し、ミサイルの特殊攻撃で撃破する。
 */
export default {
    id: 'sr',
    duration: 15000,
    stage: { no: 'STAGE 01', name: APP_TITLE, boss: 'GREEN BRUTE' },
    reward: { rarity: 'SR', name: 'SUPER RARE REWARD', image: 'cards/sr.svg' },

    timeline: [
        { time: 0, action: 'fade_in', params: { duration: 900 } },
        { time: 1000, action: 'background_show', params: { duration: 900 } },
        { time: 2000, action: 'soldier_appear', params: { stagger: 45 } },
        { time: 3000, action: 'zombie_appear', params: { count: 20, spread: 3200 } },
        { time: 4000, action: 'shooting_start' },
        { time: 5000, action: 'shooting_hit' },
        { time: 7000, action: 'zombie_explosion', params: { power: 'medium', interval: 40 } },
        { time: 8200, action: 'boss_warning' },
        { time: 9000, action: 'boss_appear', params: { variant: 'medium', duration: 1000 } },
        { time: 10200, action: 'special_attack', params: { type: 'missile', count: 6, interval: 160, to: 0.05 } },
        { time: 12000, action: 'boss_defeat', params: { power: 'normal' } },
        { time: 13000, action: 'flash_blackout', params: { duration: 700 } },
        { time: 14000, action: 'reward_reveal' },
        { time: 15300, action: 'result_show' },
    ],
};
