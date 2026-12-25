import * as THREE from 'three';

/** 滑らかにつながる形（手、靴、木の葉）を作る。距離の式から表面を取り出す（surface nets） */
export function polygonize(sdf, min, max, cell) {
    const n = min.map((v, i) => Math.ceil((max[i] - v) / cell) + 1);
    const at = (i, j, k) => i + n[0] * (j + n[1] * k);
    const values = new Float32Array(n[0] * n[1] * n[2]);
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) values[at(i, j, k)] = sdf(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);

    const ids = new Int32Array(values.length).fill(-1);
    const position = [];
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
        const sum = [0, 0, 0];
        let count = 0;
        for (let c = 0; c < 8; c++) for (let axis = 0; axis < 3; axis++) {
            if (c & (1 << axis)) continue;
            const d = c | (1 << axis);
            const p = [c & 1, (c >> 1) & 1, (c >> 2) & 1];
            const q = [d & 1, (d >> 1) & 1, (d >> 2) & 1];
            const a = values[at(i + p[0], j + p[1], k + p[2])];
            const b = values[at(i + q[0], j + q[1], k + q[2])];
            if (a < 0 === b < 0) continue;
            const t = a / (a - b);
            for (let m = 0; m < 3; m++) sum[m] += p[m] + (q[m] - p[m]) * t;
            count++;
        }
        if (!count) continue;
        ids[at(i, j, k)] = position.length / 3;
        position.push(min[0] + (i + sum[0] / count) * cell, min[1] + (j + sum[1] / count) * cell, min[2] + (k + sum[2] / count) * cell);
    }

    const index = [];
    const step = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) for (let axis = 0; axis < 3; axis++) {
        const a = values[at(i, j, k)];
        const b = values[at(i + step[axis][0], j + step[axis][1], k + step[axis][2])];
        if (a < 0 === b < 0) continue;
        const u = step[(axis + 1) % 3];
        const v = step[(axis + 2) % 3];
        const id = (s, t) => ids[at(i - u[0] * s - v[0] * t, j - u[1] * s - v[1] * t, k - u[2] * s - v[2] * t)];
        const q = [id(0, 0), id(1, 0), id(1, 1), id(0, 1)];
        if (a >= 0) q.reverse();
        index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }

    const g = new THREE.BufferGeometry();
    const e = cell * 0.5;
    const normal = [];
    for (let i = 0; i < position.length; i += 3) {
        const [x, y, z] = position.slice(i, i + 3);
        const v = new THREE.Vector3(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize();
        normal.push(v.x, v.y, v.z);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(position.length / 3 * 2), 2));
    g.setIndex(index);
    return g;
}

export const smin = (a, b, k) => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
};

/** 太さの変わる棒。a, b は [x, y, z] */
export function capsule(x, y, z, a, b, r1, r2) {
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const p = [x - a[0], y - a[1], z - a[2]];
    const t = Math.max(0, Math.min(1, (p[0] * ab[0] + p[1] * ab[1] + p[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
    return Math.hypot(p[0] - ab[0] * t, p[1] - ab[1] * t, p[2] - ab[2] * t) - (r1 + (r2 - r1) * t);
}

export function ellipsoid(x, y, z, c, r) {
    const p = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]];
    const k = Math.hypot(...p);
    const g = Math.hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2]);
    return g < 1e-9 ? -Math.min(...r) : (k * (k - 1)) / g;
}
