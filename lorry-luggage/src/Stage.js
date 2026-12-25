import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GIRDER, ROAD, WALK } from './layout.js';
import { createRandom } from './random.js';
import * as T from './textures.js';
import Toon, { instanced } from './toon.js';

const FILES = Object.fromEntries(Object.entries(import.meta.glob('./assets/models/*.glb', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.match(/(\w+)\.glb$/)[1], url]));
const matrix = new THREE.Matrix4();
const TURNS = [0, 1, 2, 3].map((i) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * Math.PI) / 2)); // 同じ絵が並ばないよう、箱の向きを変える
const place = (x, y, z, turn = 0, s = 1) => matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

export async function loadModels(onProgress) {
    const loader = new GLTFLoader();
    const names = Object.keys(FILES);
    let done = 0;
    const list = await Promise.all(names.map(async (name) => {
        const gltf = await loader.loadAsync(FILES[name]);
        onProgress?.(++done / names.length);
        return [name, gltf];
    }));
    return Object.fromEntries(list);
}

/** 変わらない舞台（空、街、道路、橋）と、動く役者（トラック、段ボール、車）の見た目 */
export default class Stage {
    constructor(models, quality) {
        this.models = models;
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.Fog('#c4e3f6', 55, 340);
        this.toon = new Toon();
        this.random = createRandom(77);
        this.lights(quality);
        this.background(quality);
        this.near();
        this.actors();
        this.setLines(quality.outline);
    }

    lights(quality) {
        const sun = (this.sun = new THREE.DirectionalLight('#fff1d8', 2.2));
        const at = new THREE.Vector3(-6.5, 0, -8);
        sun.position.copy(at).add(new THREE.Vector3(-13, 34, 21));
        sun.target.position.copy(at);
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(quality.shadow);
        Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 17, bottom: -13, near: 5, far: 75 });
        sun.shadow.bias = -0.0006;
        sun.shadow.normalBias = 0.025;
        sun.shadow.radius = 1.6;
        this.scene.add(sun, sun.target, new THREE.HemisphereLight('#ccd6ff', '#c2b0a6', 2.15));
    }

    background(quality) {
        const { scene, toon, random: r } = this;
        const dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2 + 0.03), new THREE.MeshBasicMaterial({ map: T.sky(), side: THREE.BackSide, fog: false, depthWrite: false }));
        dome.renderOrder = -1;
        dome.position.y = -6;
        dome.rotation.y = 1.1;
        scene.add(dome);

        // 遠くのビル群
        const g = new THREE.BoxGeometry(1, 1, 1);
        g.translate(0, 0.5, 0);
        const wall = new THREE.MeshToonMaterial({ gradientMap: toon.ramp, map: T.building() });
        const count = 46;
        const city = new THREE.InstancedMesh(g, wall, count);
        for (let i = 0; i < count; i++) {
            const right = i % 3 === 0;
            const z = r(-300, -150);
            const x = right ? r(14, 95) : r(-150, -24) ;
            city.setMatrixAt(i, place(x, 0, z, r(-0.2, 0.2), [r(11, 22), r(20, 58) * (i % 6 ? 1 : 1.6), r(11, 20)]));
            city.setColorAt(i, new THREE.Color().setHSL(r(0.55, 0.64), 0.3, r(0.8, 0.97)));
        }
        city.frustumCulled = false;
        scene.add(city);

        const tree = instanced(toon.dress(this.models.tree.scene, { line: 0 }), Math.round(130 * quality.trees));
        const color = new THREE.Color();
        const total = tree.children[0].count;
        for (let i = 0; i < total; i++) {
            const left = i % 5 < 3;
            const k = Math.floor(i / 5) + (i % 5) * 0.31;
            const z = -15 - ((k * 6.9) % 178) + r(-1.5, 1.5);
            tree.place(i, place(left ? r(-24, -21.5) - (i % 2) * 4.5 : r(6.5, 9) + (i % 2) * 5, left ? -0.9 : 0.2, z, r(0, 6), r(0.9, 1.45)));
            color.setHSL(r(0.24, 0.32), r(0.42, 0.55), r(0.72, 0.95));
            tree.children.forEach((m) => m.name.includes('leaf') && m.setColorAt(i, color));
        }
        tree.children.forEach((m) => { m.castShadow = false; m.receiveShadow = false; });
        scene.add(tree);
    }

    near() {
        const { scene, toon, models, random: r } = this;
        scene.add(toon.dress(models.world.scene, { line: 0.8 }));
        const props = Object.fromEntries(models.props.scene.children.map((c) => [c.name, c]));
        const all = models.props.scenes?.flatMap((s) => s.children) ?? [];
        for (const c of all) props[c.name] ??= c;
        toon.dress(models.props.scene, { line: 0 });
        this.props = props;

        const leaves = instanced(props.maple, 34);
        for (let i = 0; i < 34; i++) {
            const near = i < 13;
            const [x, z] = near ? [r(-0.8, 1.3), r(-2.8, 0.2)] : [r(-0.8, 2), r(-14, -3)];
            leaves.place(i, place(x, WALK.y + 0.002, z, r(0, 6.3), r(0.75, 1.25)));
        }
        leaves.children.forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
        scene.add(leaves);

        this.damage = props.damage;
        this.damage.position.set(ROAD.lanes.truck + 0.5, GIRDER.bottom + 0.5, GIRDER.back + 0.03);
        this.damage.visible = false;
        scene.add(this.damage);

        // 足元の靴
        const shoe = toon.dress(models.shoe.scene, { line: 0.7 });
        this.feet = new THREE.Group();
        for (const s of [-1, 1]) {
            const f = shoe.clone();
            f.position.set(s * 0.135, 0, s * 0.02);
            f.rotation.y = -s * 0.12;
            f.scale.x = s;
            this.feet.add(f);
        }
        this.feet.position.set(0.2, WALK.y, 0.27);
        scene.add(this.feet);
    }

    actors() {
        const { scene, toon, models } = this;
        this.truck = toon.dress(models.truck.scene, { line: 1, keep: ['paint', 'panel'] });
        this.truck.position.x = ROAD.lanes.truck;
        const find = (name) => this.truck.getObjectByName(name);
        this.wheels = [0, 1, 2, 3].map((i) => find(`wheel${i}`));
        this.decor = find('decor');
        this.neon = toon.material('neon');
        this.paints = [];
        this.truck.traverse((o) => o.isMesh && ['paint', 'panel'].includes(o.material.name) && this.paints.push(o.material));
        scene.add(this.truck);

        this.cars = instanced(toon.dress(models.car.scene, { line: 0 }), 7);
        const colors = ['#e84a4a', '#f4f6fa', '#3f74c9', '#f2c648', '#e9edf3', '#50586e', '#7cc0b0'];
        this.cars.children.forEach((m) => {
            m.castShadow = true;
            if (m.name.includes('carPaint')) colors.forEach((c, i) => m.setColorAt(i, new THREE.Color(c)));
        });
        scene.add(this.cars);

        toon.dress(models.crate.scene, { line: 0 });
        let crate;
        models.crate.scene.traverse((o) => { if (o.isMesh) crate = o; });
        this.crateSource = crate;
    }

    /** 段ボールの数はレアリティで変わるので、演出のたびに用意する */
    setCrates(boxes) {
        if (this.crates) { this.scene.remove(this.crates); this.crates.dispose(); }
        const m = (this.crates = new THREE.InstancedMesh(this.crateSource.geometry, this.crateSource.material, boxes.length));
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        boxes.forEach((b, i) => m.setColorAt(i, new THREE.Color().setRGB(b.tint, b.tint * 0.985, b.tint * 0.96)));
        this.toon.outline(m, 1).visible = this.lines;
        this.scene.add(m);
    }

    setTruck(special) {
        this.special = special;
        this.decor.visible = special;
        for (const m of this.paints) m.color.set(special ? (m.name === 'paint' ? '#ffcf4d' : '#c8408e') : this.toon.palette[m.name].color);
    }

    setLines(on) {
        this.lines = on;
        this.scene.traverse((o) => { if (o.userData.outline) o.visible = on; });
    }

    update(story, clock) {
        const { truckZ, time } = story;
        const speed = story.speedAt(time);
        this.truck.position.z = truckZ;
        this.truck.position.y = Math.sin(clock * 31) * 0.004 * (speed / 12);
        // 急ブレーキで前のめりになる
        const since = time - story.marks.impact;
        this.truck.rotation.x = since > 0 ? 0.022 * Math.sin(Math.min(1, since / 0.3) * Math.PI * 0.5) * Math.max(0, 1 - Math.max(0, since - 1.1) / 0.35) : 0;
        for (const w of this.wheels) w.rotation.x = truckZ / 0.44;
        if (this.special) this.neon.emissive.setHSL((clock * 0.35) % 1, 1, 0.55), this.neon.color.set('#000000');

        const v = new THREE.Vector3();
        const q = new THREE.Quaternion();
        story.boxes.forEach((b, i) => this.crates.setMatrixAt(i, matrix.compose(b.position, q.multiplyQuaternions(b.quaternion, TURNS[b.turn]), v.set(...(b.turn % 2 ? [b.size[2], b.size[1], b.size[0]] : b.size)))));
        this.crates.instanceMatrix.needsUpdate = true;

        const loop = (offset, rate, from, span) => from + ((((offset + time * rate) % span) + span) % span);
        const [a, b] = ROAD.lanes.far;
        [[a, 40, -17], [b, 95, -20], [a, 128, -17], [b, 178, -20], [a, 205, -17]].forEach(([x, o, s], i) => this.cars.place(i, place(x, 0, loop(o, s, -215, 245), Math.PI)));
        [-24, -44].forEach((z, i) => this.cars.place(5 + i, place(ROAD.lanes.near, 0, z + time * 19)));
        this.cars.commit();
    }

    dispose() {
        this.scene.traverse((o) => {
            o.geometry?.dispose();
            for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
        });
        this.sun.shadow.map?.dispose();
        this.toon.dispose();
    }
}
