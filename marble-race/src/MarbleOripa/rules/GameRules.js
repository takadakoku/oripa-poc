/**
 * 破壊と増殖のルール。物理演算が検知した衝突を受け取り、何が起きるかを決める。
 * 結果は emit で知らせるだけで、見た目や音のことは知らない。
 *
 *   ブロックに衝突 → 耐久値が減り（0 で破壊）、ぶつけた玉は消滅
 *   ボーナスを取得 → その時コース上にある玉の総数が value 倍になる。ボーナスは 1 回で消える
 */
export default class GameRules {
    constructor({ marbles, walls, bonuses, emit }) {
        Object.assign(this, { marbles, walls, bonuses, emit });
    }

    process(contacts) {
        for (const { marble, other, x, y } of contacts) {
            if (marble.gone) continue; // 同時に 2 個のブロックへ触れても、壊すのは 1 個だけ
            const { block, bonus } = other.plugin;
            if (block && !block.broken) this.hitBlock(marble, block, x, y);
            else if (bonus && !bonus.taken) this.takeBonus(marble, bonus);
        }
    }

    hitBlock(marble, block, x, y) {
        const broken = this.walls.damage(block);
        this.marbles.remove(marble);
        this.emit({ type: 'crash', broken, block, marble, x, y });
    }

    takeBonus(marble, bonus) {
        this.bonuses.take(bonus);
        const before = this.marbles.count;
        this.marbles.multiply(bonus.value);
        this.emit({ type: 'bonus', bonus, marble, before, after: this.marbles.count });
    }
}
