import assert from 'node:assert/strict';
import { mergeConfig } from '../src/MarbleOripa/config/gameConfig.js';
import GameFlow from '../src/MarbleOripa/GameFlow.js';
import { STEP } from '../src/MarbleOripa/physics/PhysicsManager.js';

/** 結果公開まで動かし、起きたことを集計する。数のつじつまは 1 回ごとに確かめる */
export function simulate(seed, override) {
    const config = mergeConfig(override);
    const flow = new GameFlow(config, seed);
    const { track, marbles } = flow;
    const s = { hits: {}, rollMs: 0, maxOffset: 0, longestStuck: 0, jammedMs: 0, peak: 0, spawns: 0, crashes: 0, broken: 0, splits: 0, bonuses: [], path: [] };
    for (let time = 0; flow.phase !== 'result'; time += STEP) {
        assert.ok(time < 120000, `seed ${seed}: ゴールまで進まない (${marbles.leader()?.progress})`);
        flow.step();
        for (const e of flow.takeEvents()) {
            if (e.type === 'contact' && e.impact > 0.9) s.hits[e.kind] = (s.hits[e.kind] ?? 0) + 1;
            if (e.type === 'spawn') s.spawns++;
            if (e.type === 'split') s.splits++;
            if (e.type === 'crash') {
                s.crashes++;
                s.broken += e.broken;
                assert.ok(e.marble.gone && !marbles.marbles.includes(e.marble), '衝突した玉が残っている');
            }
            if (e.type === 'bonus') s.bonuses.push({ value: e.bonus.value, before: e.before, after: e.after, at: +(s.rollMs / 1000).toFixed(1) });
        }
        assert.equal(marbles.marbles.length, config.marbleConfig.initialCount + s.spawns + s.splits - s.crashes - flow.goals);
        assert.ok(marbles.count <= config.marbleConfig.maxCount);
        s.peak = Math.max(s.peak, marbles.count);
        if (flow.phase !== 'roll') continue;
        s.rollMs += STEP;
        if (flow.obstacles.open) s.jammedMs += STEP;
        for (const m of marbles.marbles) {
            if (m.t < track.end - Math.PI) s.maxOffset = Math.max(s.maxOffset, Math.abs(m.offset));
            s.longestStuck = Math.max(s.longestStuck, m.drive.stuck);
        }
        s.path.push(marbles.leader()?.t ?? 0);
    }
    s.limit = track.halfLane - config.marbleConfig.radius;
    s.rescues = marbles.rescues;
    s.goals = flow.goals;
    flow.destroy();
    return s;
}
