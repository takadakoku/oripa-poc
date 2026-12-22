import { COMBO } from '../config/gameConfig.js';

/** 短時間に続けて別の障害物へ当たった回数。見た目だけで、スコアや当選結果には使わない */
export default class Combo {
    constructor(onChange) {
        this.onChange = onChange;
        this.count = 0;
        this.last = null;
        this.time = -Infinity;
    }

    /** target: 当たった障害物、now: 落下時間(ms) */
    hit(target, now) {
        const inTime = now - this.time <= COMBO.window;
        if (inTime && target === this.last) return;
        this.count = inTime ? this.count + 1 : 1;
        this.last = target;
        this.time = now;
        if (this.count >= 2) this.onChange?.(this.count);
    }
}
