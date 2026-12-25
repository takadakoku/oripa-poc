import * as THREE from 'three';
import * as T from './textures.js';

/** 影・中間・光の 3 段で塗る。境目だけわずかにぼかして、ちらつきを防ぐ */
function ramp() {
    const n = 128;
    const data = new Uint8Array(n);
    const step = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    for (let i = 0; i < n; i++) { const x = i / (n - 1); data[i] = 255 * (0.62 * step(0.5, 0.535, x) + 0.38 * step(0.66, 0.7, x)); }
    const t = new THREE.DataTexture(data, n, 1, THREE.RedFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
}

/** 材質の一覧。モデル（GLB）の材質名と対応する。tile は絵 1 枚の大きさ（m） */
function palette() {
    const steel = T.steel('#b9bccb', 3);
    const rail = T.steel('#c6c7d2', 12);
    return {
        paint: { color: '#fafbff' }, carPaint: { color: '#ffffff' }, glass: { map: T.glass(), color: '#ffffff', emissive: '#16283c' },
        black: { color: '#3a3d4c' }, line: { color: '#9095a8' }, rubber: { color: '#34363f' }, steel: { color: '#c4c9d6' }, steelDark: { color: '#80859a' },
        chrome: { color: '#eef3fb', emissive: '#30394a' }, frame: { color: '#4a4e60' }, panel: { color: '#d3d7e2' }, wood: { color: '#a5825e' },
        headlight: { color: '#fdfdf4', emissive: '#6a6a5c' }, amber: { color: '#ff9b30', emissive: '#6b2c00' }, red: { color: '#e23a42', emissive: '#4a0508' },
        neon: { color: '#ffffff', emissive: '#ffffff' }, plate: { map: T.plate() }, sign: { map: T.sign() },
        deck: { map: T.deck(), tile: 2.6 }, asphalt: { map: T.asphalt(), tile: 4 }, concrete: { map: T.concrete(), tile: 3 }, curb: { map: T.concrete(), tile: 2.2, color: '#d9d4d2' },
        concreteDark: { color: '#8d8c99' }, girder: { map: steel, tile: 3.4 }, rail: { map: rail, tile: 1.7 }, guard: { color: '#e4e8ef' }, marking: { color: '#f5f6fa' }, gutter: { color: '#a3a4ae' },
        grass: { color: '#7fb356' }, leaf: { color: '#5fa545' }, bark: { color: '#7d5f4c' }, maple: { color: '#f5b32e', side: THREE.DoubleSide, emissive: '#4a2c00' },
        rock: { color: '#a5a3ad' }, rockDark: { color: '#6d6b78' }, hole: { color: '#3b3845' }, rust: { color: '#935a40' },
        skin: { color: '#ffd2b0', emissive: '#3a1a10' }, nail: { color: '#ffc4b4', emissive: '#47231c' }, cloth: { color: '#363c5a', side: THREE.DoubleSide }, clothDark: { color: '#272b44' },
        shoe: { color: '#fbfbff' }, sole: { color: '#e9ebf4' }, lace: { color: '#ffffff' }, cardboard: { map: T.cardboard(true) },
    };
}

export default class Toon {
    constructor() {
        this.ramp = ramp();
        this.palette = palette();
        this.materials = {};
        this.lines = {};
    }

    material(name) {
        return (this.materials[name] ??= (() => {
            const { tile, ...props } = this.palette[name] ?? {};
            if (!this.palette[name]) throw new Error(`色の決まっていない材質です: ${name}`);
            const m = new THREE.MeshToonMaterial({ gradientMap: this.ramp, ...props });
            m.name = name;
            return m;
        })());
    }

    /** 読み込んだモデルを、アニメ調の材質に置き換える。line は輪郭線の太さ */
    dress(root, { line = 1, cast = true, receive = true, keep = [] } = {}) {
        const meshes = [];
        root.traverse((o) => o.isMesh && meshes.push(o));
        for (const mesh of meshes) {
            const { name } = mesh.material;
            const { tile } = this.palette[name] ?? {};
            if (tile) project(mesh.geometry, tile);
            mesh.material = keep.includes(name) ? this.material(name).clone() : this.material(name);
            mesh.castShadow = cast && !['asphalt', 'marking', 'grass', 'line', 'neon', 'hole'].includes(name);
            mesh.receiveShadow = receive && name !== 'neon';
            if (line && !['marking', 'asphalt', 'grass', 'line', 'hole', 'nail', 'maple', 'plate', 'neon', 'gutter'].includes(name)) this.outline(mesh, line);
        }
        return root;
    }

    /** 少し膨らませた裏面を濃い色で描いて、輪郭線にする */
    outline(mesh, width = 1) {
        smoothNormals(mesh.geometry);
        const color = { skin: '#8d4a3c', cardboard: '#70451f', leaf: '#39702f', rock: '#4d4b5a', cloth: '#171a2c' }[mesh.material.name] ?? '#434860';
        const material = (this.lines[`${color}${width}`] ??= lineMaterial(color, width));
        let line;
        if (mesh.isInstancedMesh) {
            line = new THREE.InstancedMesh(mesh.geometry, material, mesh.count);
            line.instanceMatrix = mesh.instanceMatrix;
            line.frustumCulled = false;
        } else if (mesh.isSkinnedMesh) {
            line = new THREE.SkinnedMesh(mesh.geometry, material);
            line.bind(mesh.skeleton, mesh.bindMatrix);
            line.frustumCulled = false;
        } else line = new THREE.Mesh(mesh.geometry, material);
        line.name = 'outline';
        line.userData.outline = true;
        if (mesh.isSkinnedMesh) mesh.parent.add(line); else mesh.add(line);
        return line;
    }

    dispose() {
        for (const m of [...Object.values(this.materials), ...Object.values(this.lines)]) { m.map?.dispose(); m.dispose(); }
        this.ramp.dispose();
    }
}

function lineMaterial(color, width) {
    const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    m.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSmooth;').replace('#include <project_vertex>', `
            vec3 lineNormal = aSmooth;
            #ifdef USE_SKINNING
                mat4 lineSkin = skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW;
                lineNormal = (bindMatrixInverse * lineSkin * bindMatrix * vec4(lineNormal, 0.0)).xyz;
            #endif
            #ifdef USE_INSTANCING
                mat3 lineTurn = mat3(instanceMatrix);
                lineNormal = lineTurn * (lineNormal / vec3(dot(lineTurn[0], lineTurn[0]), dot(lineTurn[1], lineTurn[1]), dot(lineTurn[2], lineTurn[2])));
            #endif
            #include <project_vertex>
            // 遠くでは線を細くする
            float lineFar = -mvPosition.z;
            mvPosition.xyz += normalize(normalMatrix * lineNormal) * ${(0.00135 * width).toFixed(6)} * min(lineFar, 9.0 + (lineFar - 9.0) * 0.25);
            gl_Position = projectionMatrix * mvPosition;`);
    };
    m.customProgramCacheKey = () => `line${width}`;
    return m;
}

/** 角でも途切れない輪郭線にするため、同じ位置の頂点の法線を平均する */
function smoothNormals(g) {
    if (g.attributes.aSmooth) return;
    const { position: p, normal: n } = g.attributes;
    const sums = new Map();
    const key = (i) => `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`;
    const keys = [];
    for (let i = 0; i < p.count; i++) {
        const k = key(i);
        keys.push(k);
        const s = sums.get(k) ?? sums.set(k, new THREE.Vector3()).get(k);
        s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i);
    }
    for (const s of sums.values()) s.normalize();
    const out = new Float32Array(p.count * 3);
    keys.forEach((k, i) => sums.get(k).toArray(out, i * 3));
    g.setAttribute('aSmooth', new THREE.BufferAttribute(out, 3));
}

/** 面の向きに合わせて、実寸で絵を貼る */
function project(g, tile) {
    if (g.attributes.uv) return;
    const { position: p, normal: n } = g.attributes;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
        const [u, v] = y >= x && y >= z ? [p.getX(i), p.getZ(i)] : x > z ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
        uv[i * 2] = u / tile;
        uv[i * 2 + 1] = v / tile;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** 1 種類のモデルを、少ない描画回数でたくさん置く */
export function instanced(root, count) {
    const group = new THREE.Group();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
        if (!o.isMesh) return;
        const m = new THREE.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld), o.material, count);
        m.name = o.name;
        m.frustumCulled = false;
        group.add(m);
    });
    group.place = (i, matrix) => group.children.forEach((m) => m.setMatrixAt(i, matrix));
    group.commit = () => group.children.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    return group;
}
