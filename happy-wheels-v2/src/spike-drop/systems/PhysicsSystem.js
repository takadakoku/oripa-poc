import { PHYSICS } from '../config/gameConfig.js';

/** 物理の時間を進める。端末のリフレッシュレートに関係なく 1/60 秒ずつ進め、停止・スローもここで行う */
export default class PhysicsSystem {
    constructor(scene, gravity) {
        this.world = scene.matter.world;
        this.world.setGravity(0, gravity);
        this.acc = 0;
        this.stopTime = 0;
        this.slowTime = 0;
        this.slowScale = 1;
        this.frozen = false;
        this.elapsed = 0; // 停止・スローも含めた、見ている人にとっての経過時間(ms)
    }

    /** 衝突の瞬間に一瞬だけ止める */
    hitStop(ms) {
        this.elapsed += Math.max(0, ms - Math.max(0, this.stopTime));
        this.stopTime = Math.max(this.stopTime, ms);
    }

    slow(scale, ms) {
        this.slowScale = scale;
        this.slowTime = ms;
    }

    /** delta(ms) だけ進める。beforeStep / afterStep は物理 1 step ごとに呼ばれる。戻り値は描画の補間に使う端数(0〜1) */
    advance(delta, beforeStep, afterStep) {
        if (this.frozen) return null;
        if (this.stopTime > 0) {
            this.stopTime -= delta;
            return this.acc / PHYSICS.step;
        }
        const scale = this.slowTime > 0 ? this.slowScale : 1;
        this.slowTime -= delta;
        this.acc = Math.min(this.acc + delta * scale, PHYSICS.step * PHYSICS.maxSubSteps);
        while (this.acc >= PHYSICS.step && !this.frozen) {
            this.acc -= PHYSICS.step;
            this.elapsed += PHYSICS.step / scale;
            beforeStep();
            this.world.step(PHYSICS.step);
            afterStep();
        }
        return Math.min(1, this.acc / PHYSICS.step);
    }
}
