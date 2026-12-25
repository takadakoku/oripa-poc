import * as THREE from 'three';
import { box, cyl, Part, random } from './kit.js';
import { polygonize, smin } from './sdf.js';
import { GIRDER, ROAD, WALK } from '../../src/layout.js';

/** 歩道橋、手すり、頭上の橋桁、道路。地面に近い細部ほど丁寧に作る */
export function world() {
    const w = new Part('world');
    const len = WALK.from - WALK.to;
    const mid = (WALK.from + WALK.to) / 2;
    const walkW = WALK.right - WALK.left;
    const walkX = (WALK.right + WALK.left) / 2;

    // 歩道橋の床、縁石、道路側の擁壁
    w.put('deck', box(walkW, 0.3, len, 0), [walkX, WALK.y - 0.15, mid]);
    w.put('curb', box(0.3, 0.42, len, 0.02), [WALK.left + 0.12, WALK.y - 0.14, mid]);
    w.put('curb', box(0.2, 0.36, len, 0.02), [WALK.right - 0.06, WALK.y - 0.1, mid]);
    w.put('concrete', box(0.22, WALK.y - 0.2, len, 0), [WALK.left, (WALK.y - 0.2) / 2, mid]);
    for (let z = WALK.from - 1; z > WALK.to; z -= 4) w.put('concreteDark', box(0.05, WALK.y - 0.3, 0.05, 0), [WALK.left - 0.11, (WALK.y - 0.3) / 2, z]);
    // 縁石の継ぎ目
    for (let z = WALK.from; z > -30; z -= 1.2) w.put('concreteDark', box(0.31, 0.012, 0.012, 0), [WALK.left + 0.12, WALK.y + 0.071, z]);

    // 手すり
    const rail = (x, material, step) => {
        w.put(material, box(0.13, 0.075, len, 0.02, 2), [x, WALK.y + WALK.rail, mid]);
        w.put(material, box(0.075, 0.06, len, 0.012), [x, WALK.y + 0.2, mid]);
        let i = 0;
        for (let z = WALK.from; z > WALK.to; z -= step, i++) {
            const post = i % 7 === 0;
            if (post) {
                w.put(material, box(0.1, WALK.rail, 0.1, 0.012), [x, WALK.y + WALK.rail / 2, z]);
                w.put(material, box(0.17, 0.02, 0.17, 0.005), [x, WALK.y + 0.08, z]);
                if (z > -14) for (const a of [-1, 1]) for (const b of [-1, 1]) w.put('steelDark', cyl(0.012, 0.012, 0.03, 6), [x + a * 0.06, WALK.y + 0.1, z + b * 0.06]);
            } else w.put(material, box(0.042, WALK.rail - 0.2, 0.042, z > -14 ? 0.006 : 0), [x, WALK.y + 0.1 + WALK.rail / 2, z]);
        }
    };
    rail(WALK.railX, 'rail', 0.23);
    rail(WALK.right - 0.1, 'rail', 0.46);

    // 頭上の橋。桁（H 形の鋼材）、床、手すり、橋脚
    const g = GIRDER;
    const gl = g.to - g.from;
    const gx = (g.to + g.from) / 2;
    const depth = g.back - g.front;
    const gz = (g.back + g.front) / 2;
    w.put('girder', box(gl, 0.22, depth, 0.01), [gx, g.top - 0.2, gz]);
    for (const [z, s] of [[g.front, -1], [g.back, 1]]) {
        w.put('girder', box(gl, 0.09, 0.42, 0.01), [gx, g.bottom + 0.045, z - s * 0.12]);
        w.put('girder', box(gl, g.top - g.bottom - 0.2, 0.08, 0), [gx, (g.top + g.bottom) / 2 - 0.1, z - s * 0.12]);
        w.put('girder', box(gl, 0.24, 0.34, 0.015), [gx, g.top - 0.1, z - s * 0.08]);
        for (let x = g.from + 0.8; x < g.to; x += 1.55) w.put('girder', box(0.05, g.top - g.bottom - 0.3, 0.17, 0), [x, (g.top + g.bottom) / 2 - 0.08, z + s * 0.0]);
        for (let x = g.from + 0.8; x < g.to; x += 0.31) w.put('girder', cyl(0.016, 0.02, 0.02, 6), [x, g.bottom + 0.05, z + s * 0.095], [s * Math.PI / 2, 0, 0]);
        w.put('rail', box(gl, 0.07, 0.1, 0.02), [gx, g.top + 1.1, z - s * 0.05]);
        w.put('rail', box(gl, 0.05, 0.06, 0.01), [gx, g.top + 0.25, z - s * 0.05]);
        for (let x = g.from, i = 0; x < g.to; x += 0.3, i++) w.put('rail', box(i % 6 ? 0.04 : 0.09, 1.1, i % 6 ? 0.04 : 0.09, 0), [x, g.top + 0.55, z - s * 0.05]);
    }
    for (let x = g.from + 1.5; x < g.to; x += 3.1) w.put('girder', box(0.1, 0.5, depth - 0.3, 0), [x, g.bottom + 0.75, gz]);
    for (const x of [g.from + 1, 3.3]) {
        w.put('concrete', box(1.1, g.bottom, 1.7, 0.08, 2), [x, g.bottom / 2, gz]);
        w.put('concrete', box(1.5, 0.45, depth, 0.05), [x, g.bottom - 0.22, gz]);
    }
    // 桁下の高さの標識（衝突する相手だと分かるように）
    w.put('steelDark', cyl(0.5, 0.5, 0.05, 32), [ROAD.lanes.near, g.bottom + 0.78, g.back + 0.13], [Math.PI / 2, 0, 0]);
    w.put('sign', new THREE.CircleGeometry(0.48, 32), [ROAD.lanes.near, g.bottom + 0.78, g.back + 0.16]);

    // 道路と白線
    const far = -330;
    const near = 30;
    const strip = (material, x, width, y, from = near, to = far) => w.put(material, new THREE.PlaneGeometry(width, from - to), [x, y, (from + to) / 2], [-Math.PI / 2, 0, 0]);
    strip('asphalt', (ROAD.right + ROAD.left) / 2, ROAD.right - ROAD.left, 0);
    for (const x of [-2.95, -9.75, -10.65, -17.45]) strip('marking', x, 0.15, 0.008);
    for (const x of [-6.42, -14]) for (let z = near; z > -220; z -= 10) strip('marking', x, 0.15, 0.008, z, z - 5);
    w.put('gutter', box(0.5, 0.06, near - far, 0), [ROAD.right - 0.24, 0.02, (near + far) / 2]);
    // 中央と向こう側の防護柵
    for (const x of [-10.2, -18.3]) {
        for (const y of [0.55, 0.72]) w.put('guard', box(0.07, 0.1, 230, 0.02), [x + 0.06, y, -90]);
        for (let z = 20; z > -200; z -= 3) w.put('guard', box(0.09, 0.8, 0.09, 0), [x, 0.4, z]);
    }
    w.put('curb', box(0.8, 0.18, 230, 0.02), [-10.2, 0.06, -90]);
    // 路肩の草地と、歩道の外側の土手
    w.put('grass', new THREE.PlaneGeometry(90, 360), [-63.4, -0.02, -150], [-Math.PI / 2, 0, 0]);
    w.put('grass', new THREE.PlaneGeometry(90, 360), [47.2, 0.9, -150], [-Math.PI / 2, 0, 0]);
    // 道路照明
    for (const z of [-34, -70, -106]) {
        w.put('steel', cyl(0.07, 0.11, 8.5, 8), [-18.9, 4.25, z]);
        w.put('steel', box(2.2, 0.09, 0.1, 0.02), [-17.9, 8.5, z]);
        w.put('panel', box(0.8, 0.1, 0.26, 0.03), [-16.8, 8.45, z]);
    }
    return w.finish();
}

/** 木。葉のかたまりを滑らかにつなげる */
export function tree() {
    const t = new Part('tree');
    const r = random(5);
    const blobs = Array.from({ length: 24 }, (_, i) => {
        const a = i * 2.4;
        const k = Math.sqrt(i / 24);
        return [Math.cos(a) * 1.9 * k, 2.5 + (1 - k) * 2.5 + r(-0.7, 0.6), Math.sin(a) * 1.9 * k, r(0.6, 1.0)];
    });
    const f = (x, y, z) => {
        let d = 9;
        for (const b of blobs) d = smin(d, Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3], 0.1);
        return d + 0.075 * Math.sin(x * 5.3 + y * 2) * Math.sin(y * 5.9) * Math.sin(z * 5.6 + x) + 0.035 * Math.sin(x * 13) * Math.sin(y * 12) * Math.sin(z * 14);
    };
    t.put('leaf', polygonize(f, [-3.4, 0.7, -3.4], [3.4, 6.7, 3.4], 0.3));
    t.put('bark', cyl(0.12, 0.24, 3.2, 8), [0, 1.5, 0]);
    for (const [a, b] of [[0.5, 0.6], [-0.6, 0.4], [0.1, -0.6]]) t.put('bark', cyl(0.05, 0.1, 1.5, 6), [a * 0.7, 2.9, b * 0.7], [b * 0.8, 0, -a * 0.8]);
    return t.finish();
}

/** 落ち葉（カエデ） */
export function leaf() {
    const l = new Part('maple');
    const points = [];
    const tips = [[0.0, 1], [0.95, 0.72], [1.95, 0.55], [2.65, 0.3], [3.63, 0.3], [4.33, 0.55], [5.33, 0.72]];
    tips.forEach(([a, r], i) => {
        const next = tips[(i + 1) % tips.length][0] + (i === tips.length - 1 ? Math.PI * 2 : 0);
        for (const [da, k] of [[-0.27, 0.66], [-0.13, 0.72], [0, 1], [0.13, 0.72], [0.27, 0.66]]) points.push([Math.sin(a + da) * r * k, Math.cos(a + da) * r * k]);
        points.push([Math.sin((a + next) / 2) * 0.4, Math.cos((a + next) / 2) * 0.4]);
    });
    const g = new THREE.ShapeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(p[0] * 0.06, p[1] * 0.06))));
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.006 + (p.getX(i) ** 2 + p.getZ(i) ** 2) * 4);
    l.put('maple', g);
    l.put('maple', box(0.004, 0.004, 0.05, 0), [0, 0.006, 0.04]);
    return l.finish();
}

/** 割れたコンクリートのかけら。表面を不規則に削る */
export function rock() {
    const c = new Part('rock');
    const g = new THREE.IcosahedronGeometry(0.5, 1);
    const p = g.attributes.position;
    const jitter = {};
    const r = random(9);
    for (let i = 0; i < p.count; i++) {
        const key = [0, 1, 2].map((k) => p.getComponent(i, k).toFixed(2)).join();
        const k = (jitter[key] ??= r(0.62, 1.2));
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    c.put('rock', g);
    return c.finish();
}

/** 橋に残る衝突の跡。暗い割れ口と、飛び出した鉄筋 */
export function damage() {
    const d = new Part('damage');
    const r = random(21);
    const ring = (radius, n, rough) => Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const k = radius * r(1 - rough, 1 + rough);
        return [Math.cos(a) * k * 1.55, Math.sin(a) * k * 0.78];
    });
    d.put('hole', new THREE.ShapeGeometry(new THREE.Shape(ring(0.62, 26, 0.32).map((p) => new THREE.Vector2(...p)))), [0, 0, 0.01]);
    for (let i = 0; i < 26; i++) {
        const a = r(0, Math.PI * 2);
        const k = r(0.75, 1.05);
        const s = r(0.12, 0.34);
        const g = new THREE.IcosahedronGeometry(s, 0);
        d.put(i % 3 ? 'rock' : 'rockDark', g, [Math.cos(a) * 0.95 * k, Math.sin(a) * 0.48 * k, r(-0.03, 0.08)], [r(0, 3), r(0, 3), r(0, 3)], [1, r(0.6, 1), 0.7]);
    }
    for (let i = 0; i < 6; i++) d.put('rust', cyl(0.012, 0.012, r(0.3, 0.6), 5), [r(-0.7, 0.7), r(-0.2, 0.2), 0.16], [r(0.7, 1.9), 0, r(-0.6, 0.6)]);
    // ひび
    for (let i = 0; i < 9; i++) {
        let a = r(0, Math.PI * 2);
        let x = Math.cos(a) * 0.85;
        let y = Math.sin(a) * 0.42;
        for (let j = 0; j < 5; j++) {
            a += r(-0.6, 0.6);
            const l = r(0.12, 0.26);
            d.put('hole', new THREE.PlaneGeometry(l, 0.03 * (1 - j / 6)), [x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2, 0.012], [0, 0, a]);
            x += Math.cos(a) * l;
            y += Math.sin(a) * l;
        }
    }
    return d.finish();
}
