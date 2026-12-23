import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeConfig } from '../src/MarbleOripa/config/gameConfig.js';
import GameFlow from '../src/MarbleOripa/GameFlow.js';

const flow = new GameFlow(mergeConfig(), 1);
const { track } = flow;
const TAU = Math.PI * 2;

test('コースは 1 本の滑らかな螺旋で、中心へ単調に近づき、幅が一定', () => {
    let last = null;
    for (let t = 0; t <= track.end; t += 0.01) {
        const r = track.centerRadius(t);
        const dir = track.tangent(t);
        if (last) {
            assert.ok(r < last.r);
            assert.ok(Math.acos(Math.min(1, dir.x * last.dir.x + dir.y * last.dir.y)) < 0.012, '急な方向転換');
        }
        last = { r, dir };
        if (t + TAU <= track.wallEnd) assert.ok(Math.abs(track.wallRadius(t) - track.wallRadius(t + TAU) - track.pitch) < 1e-9);
    }
    assert.ok(Math.abs(track.wallRadius(track.wallEnd) - track.goalRadius) < 1e-9, '壁がゴールまで届いていない');
});

test('当たり判定の壁は、描画する曲線と一致し、すき間がない', () => {
    const planks = flow.walls.walls.slice(0, -1); // 最後はスタートの突き当たり
    let t = 0;
    for (const { position, vertices } of planks) {
        t += track.locate(position.x, position.y, t).t - t;
        // 板の両面が、曲線から厚みの半分の位置にある
        for (const v of vertices) {
            const at = track.locate(v.x, v.y, t).t;
            assert.ok(Math.abs(Math.abs(Math.hypot(v.x, v.y) - track.wallRadius(at)) - track.wall / 2) < 0.25);
        }
    }
    for (let i = 1; i < planks.length; i++) {
        const a = planks[i - 1];
        const b = planks[i];
        const reach = (p) => Math.hypot(p.vertices[0].x - p.vertices[1].x, p.vertices[0].y - p.vertices[1].y);
        const long = (p) => Math.max(reach(p), Math.hypot(p.vertices[1].x - p.vertices[2].x, p.vertices[1].y - p.vertices[2].y));
        assert.ok(Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y) < (long(a) + long(b)) / 2 + 0.01, `${i} 番目にすき間`);
    }
});

test('道のりと角度を相互に変換できる', () => {
    for (const at of [0, 0.1, 0.5, 0.93, 1]) assert.ok(Math.abs(track.progressAt(track.angleAt(at)) - at) < 1e-6);
});
