import { APP_TITLE } from '../config/gameConfig.js';

/**
 * SSR（大当たり）：約18.5秒
 * 大型ボスに集中砲火と空爆を重ねて撃破し、花火・金色の閃光から豪華なカード演出へ。
 */
export default {
    id: 'ssr',
    duration: 18500,
    stage: { no: 'STAGE 01', name: APP_TITLE, boss: 'ROTTEN TITAN' },
    reward: { rarity: 'SSR', name: 'SPECIAL REWARD', image: 'cards/ssr.svg' },

    timeline: [
        { time: 0, action: 'fade_in', params: { duration: 900 } },
        { time: 1000, action: 'background_show', params: { duration: 900 } },
        { time: 2000, action: 'soldier_appear', params: { stagger: 45 } },
        { time: 3000, action: 'zombie_appear', params: { count: 22, spread: 3600 } },
        { time: 4000, action: 'shooting_start' },
        { time: 5000, action: 'shooting_hit' },
        { time: 7000, action: 'zombie_explosion', params: { power: 'medium', interval: 40 } },
        { time: 8200, action: 'boss_warning' },
        { time: 9000, action: 'boss_appear', params: { variant: 'giant', duration: 1300 } },
        { time: 10500, action: 'focus_fire', params: { duration: 1500, to: 0.5 } },
        { time: 12000, action: 'special_attack', params: { type: 'airstrike', count: 10, interval: 110, to: 0.03 } },
        { time: 14000, action: 'boss_defeat', params: { power: 'mega' } },
        { time: 15300, action: 'victory_fireworks', params: { count: 7, interval: 120 } },
        { time: 16000, action: 'flash_blackout', params: { duration: 700 } },
        { time: 17000, action: 'reward_reveal' },
        { time: 18300, action: 'result_show' },
    ],
};
