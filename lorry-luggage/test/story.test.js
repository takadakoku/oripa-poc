import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { HERO, GIRDER, WALK } from '../src/layout.js';
import { RARITIES, RARITY_IDS } from '../src/rarity.js';
import Story from '../src/Story.js';

before(() => Story.ready());

/** 最後まで動かし、毎コマ check を呼ぶ */
function run(rarity, seed, delta = 1 / 60, check = () => {}) {
    const s = new Story({ effects: RARITIES[rarity], seed });
    const events = [];
    let real = 0;
    while (s.time < s.marks.finish && real < 60) {
        s.advance(delta);
        real += delta;
        events.push(...s.takeEvents());
        check(s);
    }
    return { s, events, real };
}

for (const rarity of RARITY_IDS) test(`${rarity}: 箱が崩れ、1 箱が足元に落ち着く`, () => {
    for (let seed = 1; seed <= 4; seed++) {
        const { s, events, real } = run(rarity, seed, 1 / 60, ({ hero, time, launch, boxes }) => {
            for (const b of boxes) assert.ok(Number.isFinite(b.position.y) && b.position.y > -0.1, '路面を突き抜けた');
            if (time > launch && hero.position.x > WALK.railX - 0.3 && hero.position.x < WALK.railX + 0.3) assert.ok(hero.position.y - hero.size[1] / 2 > WALK.y + WALK.rail - 0.05, '手すりにめり込んだ');
        });
        assert.ok(Math.abs(s.hero.position.x - HERO.end[0]) < 1e-6 && Math.abs(s.hero.position.y - WALK.y - HERO.size[1] / 2) < 1e-3);
        const fallen = s.boxes.filter((b) => b.position.y < 1).length;
        const settled = s.boxes.filter((b) => b.body).length;
        const names = events.map((e) => e.name);
        for (const n of ['impact', 'launch', 'land', 'approach', 'hands', 'tape', 'open', 'card', 'reveal', 'finish']) assert.equal(names.filter((x) => x === n).length, 1, n);
        if (seed === 1) console.log(rarity, `実時間 ${real.toFixed(1)} 秒、崩れた箱 ${settled}、路面まで落ちた箱 ${fallen}、着地音 ${names.filter((n) => n === 'thud').length}`);
        assert.ok(fallen >= 8, `落ちた箱が少ない: ${fallen}`);
        assert.ok(!s.boxes.some((b) => b.position.x > WALK.railX && b.position.y > 0), '歩道橋に別の箱が載った');
        s.dispose();
    }
});

test('橋に当たる前は、箱が荷台に載ったまま。当たる段は橋桁より高い', () => {
    const s = new Story({ effects: RARITIES.N, seed: 3 });
    assert.ok(s.boxes.some((b) => b.slot.y + b.size[1] / 2 > GIRDER.bottom + 0.3));
    assert.ok(s.hero.slot.y + s.hero.size[1] / 2 < GIRDER.bottom);
    s.update(3);
    for (const b of s.boxes) assert.ok(Math.abs(b.position.z - s.truckZ - b.slot.z) < 1e-9 && b.position.y === b.slot.y);
});

test('画面の速さが違っても、結果は同じ', () => {
    const [a, b] = [run('SR', 7, 1 / 60).s, run('SR', 7, 1 / 30).s];
    a.boxes.forEach((box, i) => assert.ok(box.to.distanceTo(b.boxes[i].to) < 1e-6));
});
