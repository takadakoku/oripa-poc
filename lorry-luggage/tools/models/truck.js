import * as THREE from 'three';
import { box, cyl, Part, plate, profile, rounded, tube } from './kit.js';
import { TRUCK } from '../../src/layout.js';

const PI = Math.PI;

function wheel(name, x, z, double) {
    const w = new Part(name);
    const side = Math.sign(x);
    const tire = (cx) => {
        const lathe = new THREE.LatheGeometry([[0.25, -0.12], [0.36, -0.13], [0.415, -0.115], [0.435, -0.08], [0.44, 0], [0.435, 0.08], [0.415, 0.115], [0.36, 0.13], [0.25, 0.12]].map((p) => new THREE.Vector2(...p)), 28);
        w.put('rubber', lathe, [cx, 0, 0], [0, 0, PI / 2]);
        for (const s of [-0.05, 0.05]) w.put('black', new THREE.TorusGeometry(0.437, 0.008, 4, 28), [cx + s, 0, 0], [0, PI / 2, 0]);
        w.put('steel', cyl(0.265, 0.265, 0.2, 24, true), [cx, 0, 0], [0, 0, PI / 2]);
        w.put('steel', new THREE.TorusGeometry(0.258, 0.016, 6, 24), [cx + side * 0.115, 0, 0], [0, PI / 2, 0]);
    };
    tire(0);
    if (double) tire(-side * 0.29);
    // ホイールの皿、軸、ナット、軽め穴
    const dish = double ? 0.02 : 0.085;
    w.put('steel', cyl(0.13, 0.25, 0.06, 20), [side * dish, 0, 0], [0, 0, -side * PI / 2]);
    w.put('steelDark', cyl(0.075, 0.09, 0.09, 12), [side * (dish + 0.06), 0, 0], [0, 0, -side * PI / 2]);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2;
        w.put('black', cyl(0.027, 0.027, 0.012, 8), [side * (dish + 0.012), Math.cos(a) * 0.195, Math.sin(a) * 0.195], [0, 0, PI / 2]);
        w.put('steelDark', cyl(0.013, 0.013, 0.03, 6), [side * (dish + 0.038), Math.cos(a + 0.39) * 0.115, Math.sin(a + 0.39) * 0.115], [0, 0, PI / 2]);
    }
    w.position.set(x, 0.44, z);
    return w;
}

/** 原点は前端の中央の路面。前が +z */
export function truck() {
    const t = new Part('truck');
    const W = 2.16;

    // キャブ。横から見た形に、前輪のアーチをくり抜く
    const arch = Array.from({ length: 13 }, (_, i) => [-1.02 - Math.cos((i / 12) * PI) * 0.53 * -1, 0.5 + Math.sin((i / 12) * PI) * 0.53]).reverse();
    const body = [[-1.82, 0.72], ...arch.reverse(), [-0.04, 0.62], [0, 0.95], [0, 1.42], [-0.05, 1.56], [-0.36, 2.36], [-0.47, 2.52], [-0.66, 2.6], [-1.82, 2.64]];
    t.put('paint', profile(body, W, 0.05, 3));
    // 屋根の風よけ
    t.put('paint', profile(rounded([[-0.62, 2.58], [-0.95, 2.86], [-1.3, 2.98], [-1.8, 3.0], [-1.8, 2.58]], 0.08), W - 0.22, 0.07, 3));

    // フロントガラス。傾いた面に貼る
    const slope = Math.atan2(0.31, 0.8);
    const front = (y, out = 0) => [-0.05 - ((y - 1.56) / 0.8) * 0.31 + out * Math.cos(slope), y + out * Math.sin(slope)];
    const glass = (w, top, h, r) => rounded([[-w, 0], [w, 0], [top, h], [-top, h]], r);
    const face = (material, g, y, out) => {
        const [z, yy] = front(y, out);
        t.put(material, g, [0, yy, z], [-slope, 0, 0]);
    };
    face('black', plate(glass(0.99, 0.93, 0.8, 0.1), 0.012), 1.6, 0.002);
    face('glass', plate(glass(0.94, 0.88, 0.7, 0.08), 0.012), 1.65, 0.008);
    for (const x of [-0.45, 0.3]) face('black', tube([[x - 0.32, 0.03, 0], [x, 0.09, 0.012], [x + 0.36, 0.13, 0.008]], 0.01, 6, 4), 1.64, 0.03);
    // 車内（ガラス越しに見えるハンドルと座席の影は、ガラスの柄で表す）

    // 横の窓、ドアの線、取っ手、鏡
    for (const s of [-1, 1]) {
        const x = s * (W / 2 + 0.001);
        const side = (material, points, d) => {
            const g = plate(points, d);
            g.rotateY(-PI / 2); // 形の横軸が z に向く
            t.put(material, g, [s > 0 ? x + d : x, 0, 0]);
        };
        side('black', rounded([[-1.36, 1.55], [-0.2, 1.55], [-0.47, 2.32], [-1.36, 2.32]], 0.08), 0.008);
        side('glass', rounded([[-1.31, 1.6], [-0.29, 1.6], [-0.5, 2.27], [-1.31, 2.27]], 0.06), 0.014);
        t.put('black', box(0.02, 0.7, 0.025, 0), [x, 1.93, -0.66]);
        t.put('line', tube([[x, 2.38, -0.42], [x, 2.4, -1.42], [x, 1.12, -1.44], [x, 1.08, -1.4], [x, 1.08, -0.3], [x, 1.5, -0.14], [x, 2.38, -0.42]], 0.007, 48, 4));
        t.put('line', box(0.008, 0.012, 1.2, 0), [x, 1.36, -0.8]);
        t.put('black', box(0.05, 0.055, 0.2, 0.015), [x + s * 0.02, 1.43, -1.24]);
        t.put('black', box(0.16, 0.05, 0.46, 0.015), [s * 0.99, 0.5, -0.36]); // 乗り降りの段
        // フェンダー
        const fender = new THREE.TorusGeometry(0.545, 0.035, 6, 20, PI);
        t.put('black', fender, [s * (W / 2 - 0.005), 0.5, -1.02], [0, PI / 2, 0]);
        // 鏡
        t.put('black', tube([[x - s * 0.04, 2.36, -0.4], [x + s * 0.14, 2.38, -0.22], [x + s * 0.17, 2.2, -0.2]], 0.014, 10, 5));
        t.put('black', tube([[x - s * 0.02, 1.6, -0.24], [x + s * 0.14, 1.62, -0.18], [x + s * 0.17, 1.8, -0.2]], 0.014, 10, 5));
        t.put('black', box(0.2, 0.44, 0.09, 0.035, 2), [x + s * 0.17, 2.0, -0.2]);
        t.put('glass', box(0.15, 0.37, 0.01, 0.004), [x + s * 0.17, 2.0, -0.248]);
        // 前照灯と方向指示器
        t.put('black', box(0.44, 0.25, 0.06, 0.03, 2), [s * 0.79, 0.98, 0.012]);
        t.put('headlight', box(0.24, 0.18, 0.05, 0.03, 2), [s * 0.73, 0.98, 0.03]);
        t.put('chrome', new THREE.TorusGeometry(0.068, 0.012, 6, 18), [s * 0.73, 0.98, 0.057]);
        t.put('amber', box(0.12, 0.18, 0.09, 0.025, 2), [s * 0.95, 0.98, 0.01]);
        t.put('amber', box(0.02, 0.07, 0.13, 0.008), [x, 1.2, -0.42]);
        // 霧灯
        t.put('black', box(0.26, 0.12, 0.04, 0.02), [s * 0.78, 0.6, 0.075]);
        t.put('headlight', cyl(0.045, 0.045, 0.03, 14), [s * 0.78, 0.6, 0.09], [PI / 2, 0, 0]);
    }

    // グリル
    t.put('black', box(1.06, 0.34, 0.03, 0.03, 2), [0, 1.0, 0.008]);
    for (let i = 0; i < 4; i++) t.put('chrome', box(1.0, 0.026, 0.035, 0.01), [0, 0.89 + i * 0.075, 0.022]);
    t.put('line', box(1.96, 0.012, 0.01, 0), [0, 1.28, 0.002]);
    t.put('chrome', cyl(0.07, 0.07, 0.02, 20), [0, 1.36, 0.01], [PI / 2, 0, 0]);
    t.put('paint', new THREE.TorusGeometry(0.04, 0.008, 6, 18), [0, 1.36, 0.022]);
    // バンパー
    t.put('paint', box(2.2, 0.36, 0.2, 0.06, 3), [0, 0.64, -0.02]);
    t.put('black', box(1.0, 0.12, 0.04, 0.02), [0, 0.55, 0.075]);
    t.put('plate', box(0.4, 0.2, 0.012, 0.006), [0, 0.68, 0.09]);
    t.put('black', box(2.0, 0.14, 0.12, 0.03), [0, 0.42, -0.06]);

    // 車台
    for (const s of [-1, 1]) t.put('frame', box(0.09, 0.24, 7.0, 0.01), [s * 0.4, 0.78, -4.1]);
    for (let i = 0; i < 6; i++) t.put('frame', box(0.8, 0.12, 0.08, 0.01), [0, 0.78, -2.2 - i]);
    t.put('frame', cyl(0.05, 0.05, 1.8, 8), [0, 0.44, -1.02], [0, 0, PI / 2]);
    t.put('frame', cyl(0.07, 0.07, 1.7, 8), [0, 0.44, -5.95], [0, 0, PI / 2]);
    t.put('frame', new THREE.SphereGeometry(0.2, 12, 8), [0, 0.46, -5.95]);
    t.put('frame', cyl(0.045, 0.045, 3.6, 8), [0, 0.55, -4], [PI / 2, 0, 0]);
    // 燃料タンク、バッテリー、巻き込み防止の柵
    t.put('steel', cyl(0.27, 0.27, 0.95, 20), [0.82, 0.66, -2.85], [PI / 2, 0, 0]);
    for (const z of [-2.55, -3.15]) t.put('black', new THREE.TorusGeometry(0.276, 0.014, 5, 20), [0.82, 0.66, z]);
    t.put('black', box(0.42, 0.42, 0.62, 0.03), [-0.84, 0.68, -2.75]);
    for (const s of [-1, 1]) {
        for (const y of [0.52, 0.78]) t.put('steel', box(0.03, 0.08, 1.55, 0.012), [s * 1.08, y, -4.25]);
        for (const z of [-3.6, -4.25, -4.9]) t.put('steelDark', box(0.03, 0.5, 0.05, 0.008), [s * 1.06, 0.78, z]);
        t.put('black', box(0.5, 0.5, 0.015, 0.005), [s * 0.86, 0.52, -6.52]); // 泥よけ
        const guard = new THREE.CylinderGeometry(0.52, 0.52, 0.56, 14, 1, true, PI * 0.18, PI * 0.64);
        t.put('black', guard, [s * 0.86, 0.46, -5.95], [PI / 2, 0, PI / 2]);
        t.put('red', box(0.34, 0.12, 0.05, 0.02), [s * 0.84, 0.82, -7.62]);
        t.put('amber', box(0.12, 0.12, 0.052, 0.02), [s * 0.6, 0.82, -7.62]);
    }
    t.put('steel', box(2.1, 0.1, 0.08, 0.02), [0, 0.52, -7.55]);

    // 荷台。前の板、床、低いあおり
    const { floor, bedFrom, bedTo, bulkhead } = TRUCK;
    const mid = (bedFrom + bedTo) / 2;
    const len = bedFrom - bedTo;
    const h = bulkhead - floor + 0.1;
    t.put('panel', box(2.28, h, 0.05, 0.01), [0, floor + h / 2 - 0.1, bedFrom + 0.08]);
    for (let i = 0; i < 9; i++) t.put('panel', box(0.05, h - 0.1, 0.05, 0.012), [-1 + i * 0.25, floor + h / 2 - 0.1, bedFrom + 0.12]);
    for (const s of [-1, 1]) t.put('steel', box(0.07, h + 0.04, 0.12, 0.015), [s * 1.13, floor + h / 2 - 0.1, bedFrom + 0.09]);
    t.put('steel', box(2.33, 0.07, 0.13, 0.015), [0, bulkhead + 0.02, bedFrom + 0.09]);
    t.put('wood', box(2.2, 0.05, len, 0.005), [0, floor - 0.025, mid]);
    for (let i = 0; i < 12; i++) t.put('frame', box(2.2, 0.09, 0.05, 0), [0, floor - 0.1, bedFrom - 0.2 - (i / 11) * (len - 0.4)]);
    for (const s of [-1, 1]) {
        t.put('steel', box(0.06, 0.17, len + 0.05, 0.012), [s * 1.13, floor - 0.06, mid]);
        t.put('panel', box(0.04, 0.3, len / 2 - 0.05, 0.01), [s * 1.13, floor + 0.17, mid + len / 4]);
        t.put('panel', box(0.04, 0.3, len / 2 - 0.05, 0.01), [s * 1.13, floor + 0.17, mid - len / 4]);
        for (const y of [0.07, 0.17, 0.27]) t.put('steel', box(0.05, 0.016, len - 0.1, 0.004), [s * 1.13, floor + y, mid]);
        for (const z of [mid, bedTo + 0.02]) t.put('steelDark', box(0.075, 0.42, 0.07, 0.01), [s * 1.13, floor + 0.12, z]);
        for (let i = 0; i < 4; i++) t.put('amber', box(0.02, 0.045, 0.09, 0.008), [s * 1.165, floor - 0.06, bedFrom - 0.4 - i * 1.5]);
    }
    t.put('steel', box(2.3, 0.17, 0.06, 0.012), [0, floor - 0.06, bedTo - 0.02]);
    t.put('panel', box(2.24, 0.3, 0.04, 0.01), [0, floor + 0.17, bedTo - 0.02]);

    for (const [i, [x, z]] of [[0.94, -1.02], [-0.94, -1.02]].entries()) t.add(wheel(`wheel${i}`, x, z, false));
    for (const [i, [x, z]] of [[0.98, -5.95], [-0.98, -5.95]].entries()) t.add(wheel(`wheel${i + 2}`, x, z, true));

    // UR だけで見せる飾り（電飾とメッキ）
    const d = new Part('decor');
    d.put('chrome', profile(rounded([[-0.3, 2.5], [0.12, 2.34], [0.16, 2.4], [-0.3, 2.68]], 0.03), 2.2, 0.01));
    d.put('chrome', box(2.3, 0.1, 0.16, 0.03, 2), [0, 0.4, 0.06]);
    for (const s of [-1, 1]) d.put('chrome', cyl(0.06, 0.06, 1.5, 14), [s * 0.98, 2.35, -1.95]).put('chrome', cyl(0.08, 0.06, 0.12, 14), [s * 0.98, 3.12, -1.95]);
    for (let i = 0; i < 9; i++) d.put('neon', new THREE.SphereGeometry(0.045, 10, 8), [-0.96 + i * 0.24, 2.52, 0.04 - 0.1]);
    d.put('neon', box(1.5, 0.3, 0.12, 0.05, 2), [0, 3.12, -1.35]);
    for (const s of [-1, 1]) {
        d.put('neon', box(0.03, 0.05, len, 0.012), [s * 1.18, floor + 0.36, mid]);
        d.put('neon', box(0.03, 0.05, 1.5, 0.012), [s * 1.11, 0.36, -4.25]);
        for (let i = 0; i < 12; i++) d.put('neon', new THREE.SphereGeometry(0.045, 8, 6), [s * 1.18, floor - 0.06, bedFrom - 0.2 - i * 0.45]);
    }
    t.add(d);
    return t.finish();
}

/** 行き交う乗用車。原点は中央の路面、前が +z */
export function car() {
    const c = new Part('car');
    const arches = (z) => Array.from({ length: 9 }, (_, i) => [z - Math.cos((i / 8) * PI) * 0.38, 0.32 + Math.sin((i / 8) * PI) * 0.36]);
    c.put('carPaint', profile([[-2.1, 0.32], ...arches(-1.32), ...arches(1.32), [2.08, 0.32], [2.14, 0.55], [2.02, 0.78], [1.05, 0.96], [-1.6, 1.0], [-2.08, 0.9], [-2.16, 0.6]], 1.72, 0.07, 3));
    c.put('glass', profile([[1.1, 0.92], [0.3, 1.38], [-0.9, 1.42], [-1.72, 0.96]], 1.5, 0.06, 2));
    c.put('carPaint', profile(rounded([[0.36, 1.36], [0.2, 1.44], [-0.8, 1.48], [-1.02, 1.4]], 0.04), 1.42, 0.03, 2));
    for (const s of [-1, 1]) {
        for (const [z, r] of [[0.68, 0.92], [-0.3, 0.05], [-1.3, -0.85]]) c.put('carPaint', box(0.04, 0.5, 0.06, 0.01), [s * 0.73, 1.15, z], [r * -1, 0, s * 0.08]);
        c.put('headlight', box(0.38, 0.12, 0.1, 0.03), [s * 0.6, 0.68, 2.06]);
        c.put('red', box(0.36, 0.14, 0.08, 0.03), [s * 0.62, 0.76, -2.1]);
        c.put('carPaint', box(0.16, 0.11, 0.08, 0.03), [s * 0.93, 1.0, 0.72]);
        for (const z of [-1.32, 1.32]) {
            c.put('rubber', cyl(0.32, 0.32, 0.2, 20), [s * 0.74, 0.32, z], [0, 0, PI / 2]);
            c.put('steel', cyl(0.19, 0.19, 0.21, 12), [s * 0.745, 0.32, z], [0, 0, PI / 2]);
        }
    }
    c.put('black', box(1.2, 0.16, 0.06, 0.02), [0, 0.45, 2.09]);
    c.put('plate', box(0.33, 0.16, 0.02, 0.005), [0, 0.6, 2.13]).put('plate', box(0.33, 0.16, 0.02, 0.005), [0, 0.6, -2.15]);
    return c.finish();
}
