import Matter from 'matter-js';
import { STEP } from './PhysicsManager.js';

const { Body } = Matter;
const K = STEP / (1000 / 60); // 1/60 秒あたりの値を、1 回の計算分に直す

/**
 * コースに沿った進行制御。物理演算とは分かれていて、毎回わずかな加速を与えるだけ。
 * 位置は書き換えないので、壁や障害物に当たれば跳ね返り、逆戻りもする。
 */
export default class TrackDrive {
    constructor(config, track, manager, rnd) {
        this.config = config.driveConfig;
        this.track = track;
        this.rnd = rnd;
        this.manager = manager;
    }

    step() {
        const { speed, slope, response, sway, swayMs, finalSpeed } = this.config;
        const { track, rnd } = this;
        for (const marble of this.manager.marbles) {
            if (!marble.released) continue;
            const s = marble.drive;
            const { body, t, offset, progress } = marble;
            const v = Body.getVelocity(body);
            const radius = Math.hypot(body.position.x, body.position.y);
            const dir = track.tangent(t);
            const out = { x: dir.y, y: -dir.x }; // 外向き

            // 左右の揺れ。数百ミリ秒ごとに、今いる側とは反対寄りへ振り直す
            s.wait -= STEP;
            if (s.wait <= 0) {
                s.wait = rnd.between(...swayMs);
                const toward = rnd.next() < 0.75 ? -Math.sign(offset || 1) : Math.sign(offset || 1);
                s.sway = toward * sway * rnd.between(0.5, 1.3);
            }

            // 障害物で足止めされたら、少しずつ強く押す
            if (progress > s.best + 0.003) {
                s.best = progress;
                s.stuck = 0;
            } else s.stuck += STEP;
            const push = 1 + Math.min(2, Math.max(0, s.stuck - 500) / 700);

            const ending = progress > 0.9 ? 1 - ((progress - 0.9) / 0.1) * (1 - finalSpeed) : 1;
            const target = speed * s.pace * (1 + slope * dir.y) * ending * push;
            const along = v.x * dir.x + v.y * dir.y;
            const forward = (target - along) * response * K;
            // 曲がるための向心力を足し、外側の壁に張りつきっぱなしにならないようにする
            let side = s.sway * K - ((along * along) / Math.max(20, radius)) * K;
            if (t > track.end - 0.6) side = -0.12 * K; // 最後はゴールへ寄せる
            Body.setVelocity(body, { x: v.x + dir.x * forward + out.x * side, y: v.y + dir.y * forward + out.y * side });
            Body.setAngularVelocity(body, along / body.circleRadius / 2);
        }
    }

    /** 走り出させる。boost: 初速の倍率 / side: 横向きの初速 */
    release(marble, boost = this.rnd.between(1, 1.35), side = 0) {
        marble.released = true;
        marble.drive = { sway: 0, wait: 0, best: marble.progress, stuck: 0, pace: this.rnd.between(0.93, 1.07) };
        const dir = this.track.tangent(marble.t);
        const v = this.config.speed * boost;
        Body.setVelocity(marble.body, { x: dir.x * v + dir.y * side, y: dir.y * v - dir.x * side });
    }

    /** 長く足止めされている玉があるか。障害物側が道を空ける合図に使う */
    isJammed() {
        return this.manager.marbles.some((m) => m.released && m.drive.stuck > 2600);
    }
}
