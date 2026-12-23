import { PHYSICS, STRUGGLE } from '../config/gameConfig.js';

const LIMBS = ['armUpperL', 'armLowerL', 'armUpperR', 'armLowerR', 'legUpperL', 'legLowerL', 'legUpperR', 'legLowerR', 'head'];

/**
 * トゲに引っかかってから力尽きるまで。体は 1 点だけで吊られていて、ここでは手足や体に力を加えるだけ。
 * ぶら下がり方・揺れ方・外れたパーツの落ち方は物理演算で決まる。
 */
export default class StruggleSystem {
    /** handlers.onDamage(unit) 小さな破損 / onDetach(unit) 分離させる / onKick() 暴れた / onEnd() 力尽きた */
    constructor(hero, spike, { struggleDuration: duration, struggleDetach: detach }, rng, handlers) {
        this.hero = hero;
        this.duration = duration;
        this.rng = rng;
        this.handlers = handlers;
        this.time = 0;
        this.nextKick = 0;
        this.nextDamage = 500;
        // 前半は暴れさせ、全体の 25〜85% の間に順番に外す
        this.detachAt = Array.from({ length: detach }, (_, i) => duration * (0.25 + (0.6 * i) / Math.max(1, detach - 1)));
        const x = spike.tip.x - spike.dir.x * STRUGGLE.depth;
        const y = spike.tip.y - spike.dir.y * STRUGGLE.depth;
        this.distance = hero.hookTo(x, y, STRUGGLE.anchor);
    }

    range([min, max]) {
        return min + (max - min) * this.rng();
    }

    /** 物理 1 step の前に呼ぶ */
    step() {
        const { hero, time, duration } = this;
        this.time += PHYSICS.step;
        hero.hook.length = Math.max(0.01, this.distance * (1 - time / STRUGGLE.pull));
        hero.limp = Math.max(hero.limp, 0.55); // 力の抜けた関節で、重力に従って垂れ下がらせる
        if (time >= duration) {
            hero.limp = 1;
            if (!this.ended) {
                this.ended = true;
                this.handlers.onEnd();
            }
            return;
        }

        const energy = 1 - (1 - STRUGGLE.tired) * (time / duration);
        hero.push(Math.sin(time / 260) * STRUGGLE.sway * energy, 0);
        if (time > this.nextKick) {
            this.nextKick = time + this.range(STRUGGLE.kick) / energy;
            for (let i = 0; i < 3; i++) {
                const name = LIMBS[Math.floor(this.rng() * LIMBS.length)];
                hero.twitch(name, (this.rng() < 0.5 ? -1 : 1) * STRUGGLE.kickPower * energy * (name === 'head' ? 0.4 : 1));
            }
            this.handlers.onKick();
        }
        if (time > this.nextDamage) {
            this.nextDamage = time + this.range(STRUGGLE.damage);
            this.handlers.onDamage(this.pickUnit());
        }
        if (time > this.detachAt[0]) {
            this.detachAt.shift();
            // 乗り物が残っていれば、重みで先に落ちる。手足は、最後までもがけるように 1 本は残す
            if (hero.isAttached('vehicle')) this.handlers.onDetach('vehicle');
            else if (hero.wholeLimbs > 1) this.handlers.onDetach(this.pickUnit());
        }
    }

    /** まだ先まで揃っている手足をどれか 1 つ */
    pickUnit() {
        const units = ['armL', 'armR', 'legL', 'legR'].filter((u) => this.hero.hasLower(u));
        return units[Math.floor(this.rng() * units.length)] ?? null;
    }
}
