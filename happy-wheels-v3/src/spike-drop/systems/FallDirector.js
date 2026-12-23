import { FALL, PHYSICS, STAGE, TIMING, TRAP } from '../config/gameConfig.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * 落下の制御。普段は横の速度を抑えてまっすぐ落とし、トゲに当たった直後だけ抑えるのをやめて反動に任せる。
 * 位置は固定しないので、反動が収まると、弾かれた先からまた垂直に落ちていく。
 */
export default class FallDirector {
    constructor(config, stage) {
        this.config = config;
        this.stage = stage;
        this.targetY = STAGE.startY + STAGE.length * config.targetDepth;
        this.recoil = 0; // 反動の残り時間(ms)
        this.stuck = 0;
        this.time = 0;
    }

    /** 物理 1 step の前に呼ぶ */
    step(hero) {
        this.time += PHYSICS.step;
        const { x: vx, y: vy } = hero.velocity;
        if (this.recoil > 0) {
            this.recoil -= PHYSICS.step;
            hero.push(-vx * FALL.recoilDamping, 0);
        } else {
            const { sideSpeed } = this.config.fall;
            hero.push((clamp(vx, -sideSpeed, sideSpeed) - vx) * FALL.sideDamping, 0);
        }
        hero.upright(this.config.stability);
        this.unstick(hero, vy);

        const { trapY, trap } = this.stage;
        if (trapY !== null && !trap && hero.y > trapY - TRAP.decideAt) this.stage.placeTrap(hero.x);
    }

    /** 衝突した側と反対へ弾く。反動の途中なら何もしない（連続で当たっても飛びすぎないように） */
    bounce(hero, nx, factor) {
        if (this.recoil > this.config.recoil.time * 0.5) return false;
        const { speed, time, keepFall } = this.config.recoil;
        this.recoil = time;
        hero.setVelocity(nx * speed * factor, hero.velocity.y * keepFall);
        return true;
    }

    /** 予定の時間に着くための落下速度の上限。遅れていれば少し速く、早すぎれば少し遅くする */
    speedLimit(hero, elapsed) {
        const { fall, targetDuration } = this.config;
        const steps = Math.max(1, (targetDuration - elapsed) / PHYSICS.step);
        const need = (Math.max(0, this.targetY - hero.y) / steps) * FALL.hitLoss;
        const [lo, hi] = FALL.speedRange;
        return clamp(need, fall.speed * lo, fall.speed * hi);
    }

    /** トゲに乗り上げて落ちなくなったら、通り道の中央へ弾いて抜けさせる */
    unstick(hero, vy) {
        this.stuck = vy < 1.5 && this.time > 600 ? this.stuck + PHYSICS.step : 0;
        if (this.stuck < TIMING.stuck) return;
        this.stuck = 0;
        this.recoil = this.config.recoil.time;
        hero.ghost();
        hero.setVelocity(Math.sign(this.stage.centerAt(hero.y + 60) - hero.x) * 4, 5);
    }
}
