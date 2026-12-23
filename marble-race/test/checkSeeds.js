import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CONFIG } from '../src/MarbleOripa/config/gameConfig.js';
import { simulate } from './simulate.js';

const blocks = DEFAULT_CONFIG.breakableConfig.reduce((sum, { rows = 1, cols = 1 }) => sum + rows * cols, 0);
const { maxCount } = DEFAULT_CONFIG.marbleConfig;

export const checkSeeds = (from) => test(`種 ${from}〜${from + 9}: 壁を壊し、増えながら、コースを外れずゴールする`, () => {
    for (let seed = from; seed < from + 10; seed++) {
        const s = simulate(seed);
        assert.equal(s.rescues, 0, `seed ${seed}: 壁を抜けた`);
        assert.ok(s.maxOffset < s.limit + 3, `seed ${seed}: 壁へのめり込み ${s.maxOffset - s.limit}`);
        assert.ok(s.rollMs > 15000 && s.rollMs < 35000, `seed ${seed}: ${s.rollMs}ms`);
        assert.ok(s.jammedMs < 1000, `seed ${seed}: 渋滞 ${s.jammedMs}ms`);
        assert.ok(s.spawns > 10, `seed ${seed}: 投入が続いていない`);
        assert.equal(s.crashes, s.broken, 'hp 1 なら、消えた玉と壊れたブロックは同数');
        assert.ok(s.broken > blocks * 0.6, `seed ${seed}: ${s.broken} 個しか壊れていない`);
        assert.deepEqual(s.bonuses.map((b) => b.value), [2, 3, 5, 10]);
        for (const b of s.bonuses) {
            assert.equal(b.after, Math.min(maxCount, b.before * b.value));
            assert.ok(b.after > b.before, `seed ${seed}: ×${b.value} で増えていない`);
        }
        assert.ok(s.goals > 5, `seed ${seed}: ゴール ${s.goals} 個`);
    }
});
