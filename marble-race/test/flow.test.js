import assert from 'node:assert/strict';
import { test } from 'node:test';
import { simulate } from './simulate.js';

const open = { obstacleConfig: [], breakableConfig: [], bonusConfig: [] };

test('同じ種なら同じ動き、違う種なら違う動き。倍率ポイントの ON / OFF には左右されない', () => {
    const a = simulate(7);
    assert.deepEqual(simulate(7, { multiplierConfig: { enabled: true } }).path, a.path);
    assert.notDeepEqual(simulate(8).path, a.path);
});

test('5 個のとき ×2 で 10 個、1 個のとき ×5 で 5 個になる', () => {
    const once = (initialCount, value) => simulate(1, { ...open, marbleConfig: { initialCount, spawnInterval: 1e9 }, bonusConfig: [{ at: 0.3, value }] }).bonuses[0];
    assert.equal(once(5, 2).after, 10);
    assert.equal(once(1, 5).after, 5);
});

test('耐久値 3 のブロックは、3 個目の衝突で壊れる', () => {
    const s = simulate(1, { ...open, breakableConfig: [{ at: 0.1, hp: 3 }] });
    assert.equal(s.crashes, 3);
    assert.equal(s.broken, 1);
});

test('上限を変えても超えない', () => {
    for (const maxCount of [1, 20]) assert.ok(simulate(2, { ...open, marbleConfig: { maxCount }, bonusConfig: [{ at: 0.3, value: 10 }] }).peak <= maxCount);
});

test('未定義の障害物はエラーになる', () => {
    assert.throws(() => simulate(3, { obstacleConfig: [{ type: 'unknown', at: 0.5 }] }), /未定義の障害物/);
});

test('玉の色を変えても、動きは変わらない', () => {
    assert.deepEqual(simulate(7, { marbleConfig: { colors: ['#ffffff'] } }).path, simulate(7).path);
});
