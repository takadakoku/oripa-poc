import { ITEMS, SHAFT, SPIKE } from '../config.js';
import Random from '../random.js';

const FONT = '"Comic Sans MS", "Chalkboard SE", "Arial Black", sans-serif';
const INK = 0x26211d;

/** 縦穴に浮かぶ、ポイントが倍になるアイテム。近づくと体に吸い寄せられる。落ち方には影響しない */
export default class Items {
    constructor(scene, stage, seed) {
        // 落ち方の乱数とは分ける。置き方には終わる深さを使わない（どこで終わるかが先に分からないように）
        const rnd = new Random(seed ^ 0x2f6e2b1);
        for (let i = 0; i < 20; i++) rnd.next();
        this.time = 0;
        this.list = [];
        for (let depth = ITEMS.from; depth < SHAFT.bottom; depth += ITEMS.every) {
            const y = depth + rnd.between(-ITEMS.jitter, ITEMS.jitter);
            const margin = SPIKE.length + 38;
            const x = rnd.between(stage.edgeAt(-1, y) + margin, stage.edgeAt(1, y) - margin);
            const level = this.pick(rnd.next());
            if (rnd.next() >= ITEMS.chance) continue;
            const kind = ITEMS.kinds[level];
            this.list.push({ x, y, times: kind.times, level, view: this.draw(scene, kind).setPosition(x, y) });
        }
    }

    /** 0〜1 の値から、出やすさの比に合わせて種類の番号を選ぶ */
    pick(value) {
        let rest = value * ITEMS.kinds.reduce((sum, { weight }) => sum + weight, 0);
        const i = ITEMS.kinds.findIndex(({ weight }) => (rest -= weight) < 0);
        return i < 0 ? 0 : i;
    }

    draw(scene, { times, size: r, color, rim }) {
        const star = (g, color, outer, inner) => {
            const n = 12;
            g.fillStyle(color).fillPoints(Array.from({ length: n * 2 }, (_, i) => {
                const a = (i / n) * Math.PI;
                const d = i % 2 ? inner : outer;
                return { x: Math.cos(a) * d, y: Math.sin(a) * d };
            }), true);
        };
        const burst = scene.add.graphics();
        star(burst, INK, r + 13, r + 3);
        star(burst, rim, r + 8, r);
        const disc = scene.add.graphics();
        disc.fillStyle(INK).fillCircle(0, 0, r).fillStyle(color).fillCircle(0, 0, r - 4);
        disc.fillStyle(0xffffff, 0.3).fillEllipse(0, -r * 0.45, r * 1.1, r * 0.55);
        const text = scene.add.text(0, 0, `×${times}`, { fontFamily: FONT, fontStyle: 'bold', fontSize: `${r}px`, color: '#ffffff', stroke: '#26211d', strokeThickness: 6, padding: { x: 6, y: 6 }, resolution: 3 }).setOrigin(0.5);
        const view = scene.add.container(0, 0, [burst, disc, text]).setDepth(45);
        view.burst = burst;
        return view;
    }

    /** 物理 1 step ごとに呼ぶ。拾ったアイテムがあれば返す */
    step(hero) {
        let picked = null;
        for (const item of this.list) {
            const [dx, dy] = [hero.x - item.x, hero.y - item.y];
            const d = Math.hypot(dx, dy);
            if (d < ITEMS.touch) picked = item;
            else if (item.pulled || d < ITEMS.pull) {
                // 近づいたら、逃さず体を追いかける
                item.pulled = true;
                item.x += dx * 0.24;
                item.y += dy * 0.24;
            }
        }
        if (picked) {
            this.list.splice(this.list.indexOf(picked), 1);
            picked.view.destroy();
        }
        return picked;
    }

    render(delta) {
        this.time += delta / 1000;
        for (const { x, y, view } of this.list) {
            view.setPosition(x, y + Math.sin(this.time * 4 + x) * 5).setScale(1 + Math.sin(this.time * 7) * 0.06);
            view.burst.rotation = this.time * 1.3;
        }
    }
}
