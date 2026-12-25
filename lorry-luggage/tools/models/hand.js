import * as THREE from 'three';
import { material, pack, Part, plate, rounded, tube } from './kit.js';
import { capsule, ellipsoid, polygonize, smin } from './sdf.js';

/**
 * 左手。手首が原点、指先が -z、手のひらが -y、親指が +x。右手は x を反転して使う。
 * 骨: hand → 指ごとに 3 本。「relax / pinch / grip」の指の形をアニメーションとして持つ
 */
const FINGERS = {
    index: { at: [0.0275, 0.002, -0.094], dir: [0.09, -0.02, -1], len: [0.042, 0.027, 0.022], r: [0.0096, 0.0084, 0.0076, 0.006] },
    middle: { at: [0.0075, 0.004, -0.098], dir: [0.02, -0.02, -1], len: [0.046, 0.03, 0.023], r: [0.0098, 0.0086, 0.0077, 0.0061] },
    ring: { at: [-0.0125, 0.002, -0.094], dir: [-0.07, -0.02, -1], len: [0.043, 0.028, 0.022], r: [0.0092, 0.0081, 0.0073, 0.0058] },
    little: { at: [-0.031, -0.003, -0.085], dir: [-0.19, -0.03, -1], len: [0.034, 0.021, 0.019], r: [0.0082, 0.0071, 0.0064, 0.0051] },
    thumb: { at: [0.026, -0.012, -0.03], dir: [0.74, -0.16, -0.72], len: [0.042, 0.034, 0.027], r: [0.0145, 0.0112, 0.0098, 0.0075] },
};
const BEND = {
    relax: { index: [0.35, 0.45, 0.25], middle: [0.42, 0.5, 0.28], ring: [0.5, 0.55, 0.3], little: [0.55, 0.55, 0.3], thumb: [0.1, 0.18, 0.2] },
    pinch: { index: [0.85, 0.65, 0.3], middle: [0.75, 0.75, 0.35], ring: [0.55, 0.7, 0.4], little: [0.45, 0.6, 0.4], thumb: [0.42, 0.28, 0.2] },
    grip: { index: [0.55, 0.75, 0.45], middle: [0.6, 0.78, 0.45], ring: [0.62, 0.78, 0.45], little: [0.62, 0.72, 0.42], thumb: [0.3, 0.2, 0.15] },
};

export function hand() {
    const joints = [];
    const chain = {};
    for (const [name, f] of Object.entries(FINGERS)) {
        const d = new THREE.Vector3(...f.dir).normalize();
        const p = new THREE.Vector3(...f.at);
        const points = [p.clone(), ...f.len.map((l) => p.addScaledVector(d, l).clone())];
        chain[name] = { points: points.map((v) => v.toArray()), dir: d, r: f.r };
        for (let i = 0; i < 3; i++) joints.push({ finger: name, i, a: points[i].toArray(), b: points[i + 1].toArray(), r1: f.r[i], r2: f.r[i + 1] });
    }

    const finger = (name, x, y, z) => {
        let d = 9;
        for (const j of joints) if (j.finger === name) d = smin(d, capsule(x, y, z, j.a, j.b, j.r1, j.r2), 0.003);
        // 関節のわずかなふくらみ
        const k = chain[name].points[1];
        return smin(d, Math.hypot(x - k[0], y - k[1] - 0.001, z - k[2]) - chain[name].r[1] * 1.04, 0.004);
    };
    const sdf = (x, y, z) => {
        let d = 9;
        // 手の甲
        for (const [name, k] of [['index', 0.0155], ['middle', 0.0158], ['ring', 0.015], ['little', 0.0135]]) {
            const e = FINGERS[name].at;
            d = smin(d, capsule(x, y, z, [e[0] * 0.55, -0.002, -0.012], [e[0], e[1] - 0.003, e[2] + 0.004], 0.0165, k * 0.82), 0.014);
        }
        d = smin(d, ellipsoid(x, y, z, [0.021, -0.013, -0.04], [0.017, 0.013, 0.031]), 0.014); // 親指の付け根
        d = smin(d, ellipsoid(x, y, z, [-0.024, -0.011, -0.036], [0.013, 0.011, 0.03]), 0.012);
        d = smin(d, capsule(x, y / 0.82, z, [0, -0.002, -0.006], [0, 0, 0.1], 0.0245, 0.029), 0.02); // 手首
        const four = Math.min(finger('index', x, y, z), finger('middle', x, y, z), finger('ring', x, y, z), finger('little', x, y, z));
        d = smin(d, four, 0.009);
        return smin(d, finger('thumb', x, y, z), 0.013);
    };
    const g = polygonize(sdf, [-0.075, -0.05, -0.215], [0.125, 0.045, 0.115], 0.0033);

    // 骨
    const bones = [Object.assign(new THREE.Bone(), { name: 'hand' })];
    for (const j of joints) {
        const b = Object.assign(new THREE.Bone(), { name: `${j.finger}${j.i}` });
        const parent = j.i ? bones[bones.length - 1] : bones[0];
        const origin = j.i ? joints[bones.length - 2].a : [0, 0, 0];
        b.position.set(j.a[0] - origin[0], j.a[1] - origin[1], j.a[2] - origin[2]);
        parent.add(b);
        bones.push(b);
    }

    // 頂点ごとに、近い骨ほど強く動かす
    const p = g.attributes.position;
    const skinIndex = [];
    const skinWeight = [];
    for (let v = 0; v < p.count; v++) {
        const at = [p.getX(v), p.getY(v), p.getZ(v)];
        const own = joints.map((j, i) => [i + 1, capsule(...at, j.a, j.b, j.r1, j.r2), j.finger]);
        const best = own.reduce((a, b) => (b[1] < a[1] ? b : a))[2];
        const root = chain[best].points[0];
        const along = new THREE.Vector3(at[0] - root[0], at[1] - root[1], at[2] - root[2]).dot(chain[best].dir);
        const near = own.filter((o) => o[2] === best).map(([i, d]) => [i, Math.exp(-Math.max(0, d) / 0.0022)]);
        const reach = best === 'thumb' ? 0.016 : 0.009;
        const k = THREE.MathUtils.smoothstep(along, -reach, reach); // 付け根より手前は手の甲に従う
        const sum = near.reduce((s, n) => s + n[1], 0) || 1;
        const w = [[0, 1 - k], ...near.map(([i, n]) => [i, (n / sum) * k])];
        skinIndex.push(...w.map((n) => n[0]));
        skinWeight.push(...w.map((n) => n[1]));
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));

    g.deleteAttribute('uv');
    const skin = new THREE.SkinnedMesh(pack(g), material('skin'));
    skin.name = 'skin';
    skin.add(bones[0]);
    skin.updateMatrixWorld(true);
    skin.bind(new THREE.Skeleton(bones));

    // 爪
    for (const [name, c] of Object.entries(chain)) {
        const nail = new Part(`nail_${name}`);
        const size = c.r[3] * (name === 'thumb' ? 1.35 : 1.25);
        const up = name === 'thumb' ? new THREE.Vector3(0.35, 0.93, 0.1) : new THREE.Vector3(0, 1, 0);
        const m = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, c.dir.clone().negate()).normalize(), up.clone(), c.dir.clone().negate());
        nail.put('nail', new THREE.SphereGeometry(1, 14, 8), [0, 0, 0], [0, 0, 0], [size * 0.8, size * 0.3, size * 1.15]);
        nail.finish();
        nail.quaternion.setFromRotationMatrix(m);
        const l = FINGERS[name].len[2];
        nail.position.copy(c.dir).multiplyScalar(l * 0.86).addScaledVector(up, c.r[3] * 0.86);
        bones.find((b) => b.name === `${name}2`).add(nail);
    }

    const root = new THREE.Group();
    root.name = 'handRoot';
    root.add(skin);

    // 袖。布のたるみと、袖口の折り返し
    const sleeve = new Part('sleeve');
    const cloth = new THREE.LatheGeometry([[0.041, 0.058], [0.047, 0.052], [0.052, 0.056], [0.053, 0.082], [0.05, 0.088], [0.056, 0.1], [0.062, 0.14], [0.06, 0.17], [0.068, 0.21], [0.067, 0.25], [0.073, 0.31], [0.076, 0.42], [0.08, 0.55]].map((q) => new THREE.Vector2(...q)), 28);
    const c = cloth.attributes.position;
    for (let i = 0; i < c.count; i++) {
        const [x, y, z] = [c.getX(i), c.getY(i), c.getZ(i)];
        const a = Math.atan2(z, x);
        const k = 1 + (y > 0.09 ? 0.05 * Math.sin(a * 3 + y * 40) + 0.03 * Math.sin(a * 5 - y * 60) : 0);
        c.setXYZ(i, x * k, y, z * k * 0.9);
    }
    cloth.computeVertexNormals();
    sleeve.put('cloth', cloth, [0, 0, 0], [Math.PI / 2, 0, 0]);
    sleeve.put('clothDark', new THREE.TorusGeometry(0.0515, 0.0022, 5, 28), [0, 0, 0.084], [0, 0, 0], [1, 0.9, 1]);
    root.add(sleeve.finish());

    const clips = Object.entries(BEND).map(([name, pose]) => new THREE.AnimationClip(name, 1, Object.entries(pose).flatMap(([f, angles]) => angles.map((a, i) => {
        // 曲げる軸は、指の向きと直角で手の甲に沿う向き
        const axis = f === 'thumb' ? new THREE.Vector3(-0.35, 0.75, 0.3) : new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), chain[f].dir);
        const q = new THREE.Quaternion().setFromAxisAngle(axis.normalize(), f === 'thumb' ? a : a);
        return new THREE.QuaternionKeyframeTrack(`${f}${i}.quaternion`, [0, 1], [...q.toArray(), ...q.toArray()]);
    }))));
    root.animations = clips;
    return root;
}

/** 足元の白いスニーカー（左右共通）。原点は靴底の中央、つま先が -z */
export function shoe() {
    const s = new Part('shoe');
    const outline = rounded([[-0.034, -0.13], [-0.044, -0.05], [-0.05, 0.05], [-0.043, 0.105], [-0.014, 0.142], [0.022, 0.14], [0.046, 0.1], [0.05, 0.04], [0.038, -0.05], [0.034, -0.13]], 0.05, 5);
    const sole = plate(outline, 0.022, 0.007, 3);
    s.put('sole', sole, [0, 0.007, 0], [-Math.PI / 2, 0, 0]);
    const upper = (x, y, z) => {
        let d = ellipsoid(x, y, z, [0.002, 0.026, -0.088], [0.042, 0.036, 0.046]);
        d = smin(d, ellipsoid(x, y, z, [0, 0.03, -0.03], [0.042, 0.048, 0.07]), 0.03);
        d = smin(d, ellipsoid(x, y, z, [0, 0.045, 0.06], [0.036, 0.062, 0.066]), 0.035);
        return Math.max(d, 0.02 - y);
    };
    s.put('shoe', polygonize(upper, [-0.06, 0.01, -0.15], [0.06, 0.13, 0.15], 0.0062));
    s.put('sole', tube([[-0.04, 0.03, -0.075], [-0.025, 0.054, -0.083], [0.002, 0.061, -0.086], [0.028, 0.054, -0.083], [0.043, 0.03, -0.075]], 0.0028, 14, 5));
    // 靴ひも
    for (let i = 0; i < 4; i++) {
        const z = -0.052 + i * 0.019;
        const y = 0.071 + i * 0.0065;
        for (const k of [-1, 1]) s.put('lace', tube([[k * -0.021, y - 0.005, z - 0.004], [0, y + 0.005, z + 0.004], [k * 0.021, y - 0.005, z + 0.012]], 0.0027, 8, 5));
    }
    for (const k of [-1, 1]) s.put('lace', tube([[0, 0.104, 0.022], [k * 0.024, 0.118, 0.012], [k * 0.034, 0.1, 0.0], [k * 0.012, 0.1, 0.014], [0, 0.104, 0.022]], 0.0026, 16, 5));
    // ズボンの裾
    s.put('cloth', new THREE.CylinderGeometry(0.072, 0.062, 0.3, 20, 1, true), [0, 0.235, 0.12], [0.3, 0, 0]);
    return s.finish();
}
