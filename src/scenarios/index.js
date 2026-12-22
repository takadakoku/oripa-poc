import nScenario from './nScenario.js';
import rScenario from './rScenario.js';
import srScenario from './srScenario.js';
import ssrScenario from './ssrScenario.js';

/** ランク → 演出シナリオ */
export const SCENARIOS = {
    N: nScenario,
    R: rScenario,
    SR: srScenario,
    SSR: ssrScenario,
};
