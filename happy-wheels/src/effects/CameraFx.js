import { FOCUS } from '../config/gameConfig.js';

const smooth = (t) => t * t * (3 - 2 * t);

/** 重要な衝突でのズームとスローモーション。どちらも滑らかに元へ戻す */
export default class CameraFx {
    constructor() {
        this.shot = null;
        this.wait = 0; // 続けて使わないための残り時間(ms)
        this.amount = 0;
    }

    /** slow: 速さの倍率、zoom: 拡大率、time: 続ける実時間(ms)。始められたら true。force は間隔を無視する */
    focus({ slow = 1, zoom = 1, time }, force = false) {
        if (this.wait > 0 && !force) return false;
        this.shot = { slow, zoom, time, age: 0 };
        this.wait = FOCUS.cooldown;
        return true;
    }

    /** delta は実時間 */
    update(delta) {
        this.wait -= delta;
        if (!this.shot) return;
        const { shot } = this;
        shot.age += delta;
        const { attack, release } = FOCUS;
        if (shot.age < attack) this.amount = shot.age / attack;
        else if (shot.age < shot.time) this.amount = 1;
        else this.amount = smooth(Math.max(0, 1 - (shot.age - shot.time) / release));
        if (shot.age >= shot.time + release) this.shot = null;
    }

    get timeScale() { return this.shot ? 1 + (this.shot.slow - 1) * this.amount : 1; }
    get zoom() { return this.shot ? 1 + (this.shot.zoom - 1) * this.amount : 1; }
}
