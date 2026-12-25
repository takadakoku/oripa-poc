import * as THREE from 'three';
import { GIRDER, HERO, ROAD, WALK } from './layout.js';

const v = (...a) => new THREE.Vector3(...a);
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (k * 6 - 15) + 10); };
const EYE = v(0.3, WALK.y + 1.62, 0.72);
const BOX = v(HERO.end[0], WALK.y + HERO.size[1] / 2, HERO.end[1]);

/** 一人称のカメラ。決めた時刻の構図のあいだを、なめらかにつなぐ */
export default class CameraRig {
    constructor(calm) {
        this.camera = new THREE.PerspectiveCamera(60, 1, 0.05, 900);
        this.calm = calm; // 端末が「視差効果を減らす」設定なら揺らさない
        this.target = v();
        this.position = v();
        this.look = v();
        this.shake = 0;
    }

    /** [時刻, 立ち位置, 見る点, 画角の倍率] */
    begin(story, fx) {
        const m = story.marks;
        this.fx = fx;
        this.shake = 0;
        this.keys = [
            [0, EYE.clone().add(v(0, 0.02, 0.1)), v(-6.2, 1.9, -20), 0.95],
            [m.impact - 2.2, EYE, v(-5.3, 2.2, -17), 0.9],
            [m.impact - 0.1, EYE, v(ROAD.lanes.truck + 0.25, GIRDER.bottom - 1.55, -9.5), 0.98],
            [m.launch + 0.12, EYE.clone().add(v(0.05, 0.03, 0.06)), v(ROAD.lanes.truck + 0.65, GIRDER.bottom - 1.6, -9), 0.98],
            [m.land + 0.05, EYE.clone().add(v(0.02, -0.02, 0.02)), BOX.clone().add(v(-0.3, 0.42, -0.65)), 1.06],
            [m.approach, EYE.clone().add(v(0, -0.02, 0)), BOX.clone().add(v(-0.22, 0.3, -0.5)), 1.04],
            [m.hands + 0.1, v(0.13, WALK.y + 1.34, 0.02), BOX.clone().add(v(0, 0.13, 0.03)), 0.98],
            [m.open, v(0.1, WALK.y + 1.36, -0.06), BOX.clone().add(v(0, 0.16, 0.02)), 0.96],
            [m.card + 0.35, v(0.1, WALK.y + 1.38, -0.02), BOX.clone().add(v(0, 0.36, -0.06)), 1],
            [m.reveal - 0.3, v(0.1, WALK.y + 1.42, 0.12), BOX.clone().add(v(-0.34, 0.98, -0.9)), 1],
            [m.finish, v(0.1, WALK.y + 1.42, 0.09), BOX.clone().add(v(-0.34, 1.0, -0.9)), 0.985],
        ];
    }

    resize(aspect) {
        this.camera.aspect = aspect;
        // 縦長では縦に広く、横長では左右が広がりすぎない画角にする
        this.fov = aspect < 1 ? THREE.MathUtils.clamp(63 / Math.max(0.8, aspect / 0.5625) ** 0.35, 48, 68) : THREE.MathUtils.clamp(56 - (aspect - 1) * 6, 46, 56);
        this.wide = aspect;
        this.camera.updateProjectionMatrix();
    }

    hit(power) { this.shake = Math.min(1.8, this.shake + power); }

    update(dt, story, clock) {
        const t = story.time;
        let i = this.keys.findIndex((k) => k[0] > t);
        if (i < 0) i = this.keys.length;
        const a = this.keys[Math.max(0, i - 1)];
        const b = this.keys[Math.min(this.keys.length - 1, i)];
        const k = a === b ? 1 : smooth((t - a[0]) / (b[0] - a[0]));
        this.position.lerpVectors(a[1], b[1], k);
        this.target.lerpVectors(a[2], b[2], k);
        // 飛んでくる箱を目で追う
        const { launch, land } = story.marks;
        const follow = Math.sin(Math.PI * THREE.MathUtils.clamp((t - launch) / (land - launch + 0.1), 0, 1)) ** 0.8 * 0.62;
        if (follow > 0) this.target.lerp(story.hero.position, follow);

        const { camera } = this;
        this.shake *= Math.exp(-dt * 3.4);
        const s = this.calm ? 0 : this.shake;
        const breath = this.calm ? 0 : 1;
        const n = (f, p) => Math.sin(clock * f + p) * 0.6 + Math.sin(clock * f * 1.73 + p * 2.1) * 0.4;
        camera.position.copy(this.position);
        camera.position.x += breath * 0.007 * n(0.9, 1) + s * 0.05 * n(41, 3);
        camera.position.y += breath * 0.009 * n(1.25, 4) + s * 0.07 * n(47, 1);
        camera.lookAt(this.target);
        camera.rotateX(breath * 0.0028 * n(1.1, 2) + s * 0.016 * n(39, 5));
        camera.rotateY(breath * 0.003 * n(0.8, 6) + s * 0.013 * n(43, 2));
        camera.rotateZ(breath * 0.002 * n(0.7, 3) + s * 0.014 * n(33, 4));
        camera.fov = this.fov * (a[3] + (b[3] - a[3]) * k);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    }
}
