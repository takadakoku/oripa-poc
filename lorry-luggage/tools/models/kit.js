import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TEXTURED = ['cardboard', 'glass', 'plate', 'sign']; // 絵を貼る材質だけ UV を残す

/** 法線は 1 バイトずつで足りる */
export function pack(g) {
    const n = g.attributes.normal;
    const data = new Int8Array(n.count * 3);
    for (let i = 0; i < data.length; i++) data[i] = Math.round(n.array[i] * 127);
    g.setAttribute('normal', new THREE.BufferAttribute(data, 3, true));
    return g;
}

/** 部品を材質ごとにまとめて、描画回数の少ないモデルにする。材質は名前だけを持ち、色は src/toon.js で決める */
export class Part extends THREE.Group {
    constructor(name) {
        super();
        this.name = name;
        this.lists = {};
    }

    /** at: 位置、rot: 回転（ラジアン）、scale: 倍率 */
    put(material, geometry, at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
        const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
        for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
        g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...scale)));
        (this.lists[material] ??= []).push(g);
        return this;
    }

    /** 左右対称の部品（x を反転した位置にも置く） */
    pair(material, geometry, at, rot = [0, 0, 0], scale) {
        return this.put(material, geometry, at, rot, scale).put(material, geometry, [-at[0], at[1], at[2]], [rot[0], -rot[1], -rot[2]], scale);
    }

    finish() {
        for (const [name, list] of Object.entries(this.lists)) {
            const g = mergeGeometries(list);
            if (!TEXTURED.includes(name)) g.deleteAttribute('uv');
            const mesh = new THREE.Mesh(pack(mergeVertices(g, 1e-5)), material(name));
            mesh.name = `${this.name}_${name}`;
            this.add(mesh);
        }
        this.children.forEach((c) => c instanceof Part && c.finish());
        this.lists = {};
        return this;
    }
}

const materials = {};
export const material = (name) => (materials[name] ??= Object.assign(new THREE.MeshStandardMaterial(), { name }));

export const box = (x, y, z, r = 0.015, seg = 1) => (r ? new RoundedBoxGeometry(x, y, z, seg, Math.min(r, x / 2.01, y / 2.01, z / 2.01)) : new THREE.BoxGeometry(x, y, z));
export const cyl = (r1, r2, h, n = 16, open = false) => new THREE.CylinderGeometry(r1, r2, h, n, 1, open);
export const tube = (points, r, seg = 12, sides = 6, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.2), seg, r, sides, closed);

export function shape(points, hole) {
    const s = new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
    if (hole) s.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(...p))));
    return s;
}

/** 角の丸い多角形 */
export function rounded(points, r, seg = 4) {
    const out = [];
    points.forEach((p, i) => {
        const a = points[(i + points.length - 1) % points.length];
        const b = points[(i + 1) % points.length];
        const toward = (q) => {
            const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
            const k = Math.min(r, d * 0.45) / d;
            return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
        };
        const [s, e] = [toward(a), toward(b)];
        for (let j = 0; j <= seg; j++) {
            const t = j / seg;
            out.push([0, 1].map((k) => (1 - t) ** 2 * s[k] + 2 * t * (1 - t) * p[k] + t * t * e[k]));
        }
    });
    return out;
}

export const plate = (points, depth, bevel = 0, seg = 2) => new THREE.ExtrudeGeometry(shape(points), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 8 });

/** 横から見た形 [z, y] を、車幅いっぱいに押し出す */
export function profile(points, width, bevel = 0, seg = 2) {
    const g = plate(points, width - bevel * 2, bevel, seg);
    g.translate(0, 0, -(width - bevel * 2) / 2);
    g.rotateY(-Math.PI / 2); // 押し出し方向を x に、形の横軸を z に
    return g;
}

/** 毎回同じモデルになるよう、乱数は種から作る */
export function random(seed) {
    let a = seed;
    return (min = 0, max = 1) => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
    };
}
