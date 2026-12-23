const TAU = Math.PI * 2;

/**
 * コースの形。描画（TrackRenderer）も当たり判定（TrackPhysics）も、ここの計算だけを使う。
 *
 * 壁は 1 本のアルキメデスの螺旋  radius = startRadius - spacing * angle。
 * 1 周先の自分自身が内側の壁になるので、コース幅はどこでも pitch - wall で一定になる。
 * angle（以下 t）はスタートからの回転量。t が増えるほど中心に近づく。
 */
export default class SpiralTrack {
    constructor({ startRadius, pitch, wall, goalRadius, startAngle }) {
        Object.assign(this, { startRadius, pitch, wall, goalRadius, startAngle });
        this.spacing = pitch / TAU;
        this.halfLane = (pitch - wall) / 2;
        /** 壁の終わり。ゴールの円にちょうど接する */
        this.wallEnd = (startRadius - goalRadius) / this.spacing;
        /** 道の中央がゴールの円に届くところ */
        this.end = this.wallEnd - Math.PI;

        // 道のりの表。at（0〜1）と t の変換に使う
        const n = 2000;
        this.lengths = [0];
        for (let i = 1; i <= n; i++) {
            const r = this.centerRadius(((i - 0.5) / n) * this.end);
            this.lengths.push(this.lengths[i - 1] + (Math.hypot(r, this.spacing) * this.end) / n);
        }
        this.length = this.lengths[n];
    }

    wallRadius(t) {
        return this.startRadius - this.spacing * t;
    }

    centerRadius(t) {
        return this.wallRadius(t) - this.pitch / 2;
    }

    /** 半径を指定した点 */
    polar(t, radius) {
        const a = this.startAngle + t;
        return { x: Math.cos(a) * radius, y: Math.sin(a) * radius };
    }

    wallPoint(t) {
        return this.polar(t, this.wallRadius(t));
    }

    /** offset: 道の中央からのずれ（外側が正） */
    point(t, offset = 0) {
        return this.polar(t, this.centerRadius(t) + offset);
    }

    /** 進行方向の単位ベクトル */
    tangent(t, radius = this.centerRadius(t)) {
        const a = this.startAngle + t;
        const len = Math.hypot(radius, this.spacing);
        return {
            x: (-Math.sin(a) * radius - Math.cos(a) * this.spacing) / len,
            y: (Math.cos(a) * radius - Math.sin(a) * this.spacing) / len,
        };
    }

    /** 道のり at（0〜1）→ t */
    angleAt(at) {
        const target = Math.min(1, Math.max(0, at)) * this.length;
        let lo = 0;
        let hi = this.lengths.length - 1;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (this.lengths[mid] <= target) lo = mid;
            else hi = mid;
        }
        const k = (target - this.lengths[lo]) / (this.lengths[hi] - this.lengths[lo]);
        return ((lo + k) / (this.lengths.length - 1)) * this.end;
    }

    /** t → 道のり（0〜1） */
    progressAt(t) {
        const i = Math.min(1, Math.max(0, t / this.end)) * (this.lengths.length - 1);
        const lo = Math.min(this.lengths.length - 2, Math.floor(i));
        return (this.lengths[lo] + (this.lengths[lo + 1] - this.lengths[lo]) * (i - lo)) / this.length;
    }

    /** 位置 → コース上の座標。同じ角度に何周分もあるので、直前の t に近い周を選ぶ */
    locate(x, y, lastT) {
        const base = Math.atan2(y, x) - this.startAngle;
        const t = base + Math.round((lastT - base) / TAU) * TAU;
        return { t, offset: Math.hypot(x, y) - this.centerRadius(t) };
    }
}
