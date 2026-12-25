import * as THREE from 'three';
import { box, Part } from './kit.js';
import { HERO } from '../../src/layout.js';

// 段ボールの絵は 3 列 × 2 段の 1 枚。上段: 側面(長) / 側面(短) / 上面、下段: 内側 / 底 / 断面
const CELL = { long: [0, 0], short: [1, 0], top: [2, 0], inside: [0, 1], bottom: [1, 1], edge: [2, 1] };

/** 面 (0〜1) を、絵の決まった場所に割り当てる */
export function cell(u, v, name) {
    const [c, r] = CELL[name];
    const pad = 0.004;
    return [(c + pad + u * (1 - pad * 2)) / 3, 1 - (r + 1 - (pad + v * (1 - pad * 2))) / 2];
}

/** 積み荷の段ボール。1 辺 1 の箱を、使うときに伸ばす */
export function crate() {
    const c = new Part('crate');
    const g = box(1, 1, 1, 0.022, 1);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i += 3) {
        const n = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3);
        const axis = n.reduce((m, v, k) => (Math.abs(v) > Math.abs(n[m]) ? k : m), 0);
        for (let j = i; j < i + 3; j++) {
            const [x, y, z] = [p.getX(j) + 0.5, p.getY(j) + 0.5, p.getZ(j) + 0.5];
            const s = Math.sign(n[axis]);
            uv.setXY(j, ...(axis === 1 ? cell(x, 1 - z, s > 0 ? 'top' : 'bottom') : axis === 2 ? cell(s > 0 ? x : 1 - x, y, 'long') : cell(s > 0 ? 1 - z : z, y, 'short')));
        }
    }
    c.put('cardboard', g);
    return c.finish();
}

/** 厚みのある板。外側・内側・切り口に、それぞれの絵を割り当てる */
function panel(w, h, d, faces) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const uv = g.attributes.uv;
    ['px', 'nx', 'py', 'ny', 'pz', 'nz'].forEach((side, f) => {
        const { name = 'edge', u = [0, 1], v = [0, 1] } = faces[side] ?? {};
        for (let i = f * 6; i < f * 6 + 6; i++) uv.setXY(i, ...cell(u[0] + (u[1] - u[0]) * uv.getX(i), v[0] + (v[1] - v[0]) * uv.getY(i), name));
    });
    return g;
}

/** 開封する箱。中が空洞で、4 枚のフタが動く。「open」のアニメーションを持つ。原点は箱の中心 */
export function heroBox() {
    const [w, h, d] = HERO.size;
    const t = 0.012;
    const root = new Part('hero');
    root.put('cardboard', panel(w, h, t, { pz: { name: 'long' }, nz: { name: 'inside' } }), [0, 0, d / 2 - t / 2]);
    root.put('cardboard', panel(w, h, t, { nz: { name: 'long' }, pz: { name: 'inside' } }), [0, 0, -d / 2 + t / 2]);
    root.put('cardboard', panel(t, h, d - t * 2, { px: { name: 'short' }, nx: { name: 'inside' } }), [w / 2 - t / 2, 0, 0]);
    root.put('cardboard', panel(t, h, d - t * 2, { nx: { name: 'short' }, px: { name: 'inside' } }), [-w / 2 + t / 2, 0, 0]);
    root.put('cardboard', panel(w, t, d, { ny: { name: 'bottom' }, py: { name: 'inside' } }), [0, -h / 2 + t / 2, 0]);

    // フタ。軸を箱の縁に置き、板はそこから内側へ伸びる
    const flap = (name, at, size, center, faces) => {
        const f = new Part(name);
        f.put('cardboard', panel(...size, faces), center);
        f.position.set(...at);
        root.add(f);
    };
    const inner = d * 0.42;
    flap('flapFront', [0, h / 2 - t * 1.6, d / 2 - t], [w - t * 2.4, t * 0.8, inner], [0, 0, -inner / 2], { py: { name: 'inside' }, ny: { name: 'inside' } });
    flap('flapBack', [0, h / 2 - t * 1.6, -d / 2 + t], [w - t * 2.4, t * 0.8, inner], [0, 0, inner / 2], { py: { name: 'inside' }, ny: { name: 'inside' } });
    flap('flapLeft', [-w / 2, h / 2, 0], [w / 2 - 0.0015, t, d], [w / 4, 0, 0], { py: { name: 'top', u: [0, 0.5] }, ny: { name: 'inside' } });
    flap('flapRight', [w / 2, h / 2, 0], [w / 2 - 0.0015, t, d], [-w / 4, 0, 0], { py: { name: 'top', u: [0.5, 1] }, ny: { name: 'inside' } });
    root.finish();

    // 開くときは少し行き過ぎてから戻る
    const track = (name, axis, keys, delay) => {
        const q = keys.map(([, a]) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...axis), a));
        return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, keys.map(([time]) => (time ? time + delay : 0)), q.flatMap((v) => v.toArray()));
    };
    const swing = (s, k) => [[0, 0], [0.001, 0], [0.16, 0.35 * s], [0.34, 1.25 * s], [0.52, 2.3 * k * s], [0.64, 2.62 * k * s], [0.78, 2.4 * k * s], [0.92, 2.5 * k * s]];
    const clip = new THREE.AnimationClip('open', 1.3, [
        track('flapLeft', [0, 0, 1], swing(1, 1), 0),
        track('flapRight', [0, 0, 1], swing(-1, 1), 0.05),
        track('flapFront', [1, 0, 0], swing(1, 0.93), 0.26),
        track('flapBack', [1, 0, 0], swing(-1, 0.85), 0.32),
    ]);
    root.animations = [clip];
    return root;
}

