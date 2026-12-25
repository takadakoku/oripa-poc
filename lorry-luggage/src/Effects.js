import * as THREE from 'three';
import { GIRDER, HERO, ROAD, WALK } from './layout.js';
import { createRandom } from './random.js';
import * as T from './textures.js';
import { instanced } from './toon.js';

/** 常にカメラを向く粒をまとめて描く。古い粒から使い回すので、数は増えない */
class Sprites {
    constructor(max, map, additive) {
        const g = new THREE.InstancedBufferGeometry();
        const quad = new THREE.PlaneGeometry(1, 1);
        g.index = quad.index;
        g.setAttribute('position', quad.attributes.position);
        g.setAttribute('uv', quad.attributes.uv);
        const attribute = (name, size) => {
            const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size).setUsage(THREE.DynamicDrawUsage);
            g.setAttribute(name, a);
            return a;
        };
        this.at = attribute('aAt', 4); // 位置と大きさ
        this.look = attribute('aLook', 4); // 色と濃さ
        this.turn = attribute('aTurn', 1);
        this.list = Array.from({ length: max }, () => ({ life: 0, age: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color() }));
        this.next = 0;
        this.max = max;
        this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
            uniforms: { map: { value: map } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: `attribute vec4 aAt; attribute vec4 aLook; attribute float aTurn; varying vec2 vUv; varying vec4 vLook;
                void main() { vUv = uv; vLook = aLook; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); float c = cos(aTurn), s = sin(aTurn);
                mv.xy += mat2(c, s, -s, c) * position.xy * aAt.w; gl_Position = projectionMatrix * mv; }`,
            fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vLook;
                void main() { vec4 t = texture2D(map, vUv); gl_FragColor = vec4(t.rgb * vLook.rgb, t.a * vLook.a); if (gl_FragColor.a < 0.004) discard;
                #include <colorspace_fragment>
                }`,
        }));
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = additive ? 6 : 4;
    }

    add(p, v, { life, size, grow = 0, color = '#ffffff', alpha = 1, gravity = 0, drag = 0, spin = 0, twinkle = 0, floor }) {
        const s = this.list[this.next];
        this.next = (this.next + 1) % this.max;
        s.p.copy(p); s.v.copy(v); s.c.set(color);
        Object.assign(s, { age: 0, life, size, grow, alpha, gravity, drag, spin, twinkle, floor, a: (p.x * 91 + p.z * 57 + p.y * 33) % 6.28 });
    }

    clear() { for (const s of this.list) s.age = s.life; this.update(0); }

    update(dt) {
        let n = 0;
        for (const s of this.list) {
            if (s.age >= s.life) continue;
            s.age += dt;
            const k = Math.min(1, s.age / s.life);
            s.v.y -= s.gravity * dt;
            s.v.multiplyScalar(Math.exp(-s.drag * dt));
            s.p.addScaledVector(s.v, dt);
            if (s.floor !== undefined && s.p.y < s.floor) { s.p.y = s.floor; s.v.y *= -0.35; }
            s.a += s.spin * dt;
            const fade = Math.min(1, k * 12) * (1 - k) ** 0.8 * (s.twinkle ? 0.55 + 0.45 * Math.sin(s.age * s.twinkle + s.a * 5) : 1);
            this.at.setXYZW(n, s.p.x, s.p.y, s.p.z, s.size + s.grow * (1 - (1 - k) ** 2));
            this.look.setXYZW(n, s.c.r, s.c.g, s.c.b, s.alpha * fade);
            this.turn.setX(n, s.a);
            n++;
        }
        this.mesh.geometry.instanceCount = n;
        this.mesh.visible = n > 0;
        this.at.needsUpdate = this.look.needsUpdate = this.turn.needsUpdate = true;
    }
}

const WHITE = new THREE.Color('#ffffff');
const TOP = WALK.y + HERO.size[1];

/** 土ぼこり、破片、火花、衝撃波、箱から漏れる光 */
export default class Effects {
    constructor(stage, quality) {
        this.scene = stage.scene;
        this.stage = stage;
        this.amount = quality.particles;
        this.random = createRandom(5);
        const n = (v) => Math.round(v * this.amount);
        this.dust = new Sprites(n(170), T.puff(), false);
        this.lights = new Sprites(n(260), T.star(), true);
        this.scene.add(this.dust.mesh, this.lights.mesh);

        this.rocks = instanced(stage.props.rock, 60);
        this.rocks.children.forEach((m) => { m.castShadow = true; });
        this.scene.add(this.rocks);
        this.pieces = Array.from({ length: 60 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 0 }));

        const additive = (map, extra) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, ...extra });
        const ring = T.ring();
        this.rings = Array.from({ length: 3 }, () => {
            const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive(ring));
            m.renderOrder = 7;
            this.scene.add(m);
            return m;
        });

        // 箱の中の光
        this.inside = new THREE.Group();
        this.inside.position.set(HERO.end[0], TOP - 0.06, HERO.end[1]);
        this.inside.rotation.y = HERO.yaw;
        const glow = T.glow();
        this.core = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.8), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, fog: false }));
        this.core.rotation.x = -Math.PI / 2;
        this.core.position.y = -0.16;
        this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false }));
        this.halo.renderOrder = 5;
        this.burst = new THREE.Sprite(this.halo.material.clone()); // カードの後ろから射す光
        this.burst.material.depthTest = true;
        this.burst.renderOrder = 7;
        this.lamp = new THREE.PointLight('#ffffff', 0, 3.2, 1.6);
        this.lamp.position.set(HERO.end[0], TOP + 0.06, HERO.end[1]);
        this.scene.add(this.lamp); // 表示を切り替えると全部の材質が作り直しになるので、消すときは強さを 0 にする
        const ray = T.ray();
        const plane = new THREE.PlaneGeometry(1, 1);
        plane.translate(0, 0.5, 0);
        // 筋は上に向かって広がる
        const p = plane.attributes.position;
        for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getY(i) > 0.5 ? 1 : 0.35));
        this.rays = Array.from({ length: 14 }, (_, i) => {
            const m = new THREE.Mesh(plane, additive(ray));
            m.renderOrder = 5;
            m.userData.k = i * 2.4;
            this.inside.add(m);
            return m;
        });
        this.inside.add(this.core, this.halo);
        this.scene.add(this.inside, this.burst);
        this.v = new THREE.Vector3();
        this.q = new THREE.Vector3();
    }

    reset(fx) {
        this.fx = fx;
        this.dust.clear();
        this.lights.clear();
        this.stage.damage.visible = false;
        this.pieces.forEach((d) => { d.s = 0; });
        this.waves = [];
        this.rings.forEach((m) => { m.visible = false; });
        this.lamp.intensity = 0;
        this.opened = undefined;
        this.revealed = undefined;
        this.trail = 0;
        this.placeRocks();
        this.inside.visible = this.burst.visible = false;
    }

    /** 光の色。UR だけ虹色に移り変わる */
    tint(k, out = new THREE.Color()) { return this.fx.rainbow ? out.setHSL(((k % 1) + 1) % 1, 0.95, 0.62) : out.set(this.fx.color); }

    puffs(count, at, spread, speed, options) {
        const r = this.random;
        for (let i = 0; i < Math.round(count * this.amount); i++) {
            const a = r(0, Math.PI * 2);
            const s = r(0.3, 1);
            this.v.set(at.x + r(-1, 1) * spread[0], at.y + r(-1, 1) * spread[1], at.z + r(-1, 1) * spread[2]);
            this.q.set(Math.cos(a) * speed[0] * s, r(0.1, 1) * speed[1], Math.sin(a) * speed[0] * s);
            this.dust.add(this.v, this.q, { life: r(0.8, 1.7), size: r(0.3, 0.7), grow: r(0.7, 1.7), color: ['#c9b8a6', '#b8aba4', '#d8c9b5'][i % 3], alpha: 0.72, drag: 2.1, spin: r(-0.6, 0.6), ...options });
        }
    }

    impact(speed) {
        const { fx, random: r } = this;
        const at = new THREE.Vector3(ROAD.lanes.truck + 0.4, GIRDER.bottom + 0.35, GIRDER.back + 0.3);
        this.stage.damage.visible = true;
        this.puffs(34 * fx.dust, at, [1.5, 0.4, 0.3], [2.8, 1.4], { size: 0.8, grow: 1.8, life: 1.7, alpha: 0.62 });
        this.puffs(16 * fx.dust, new THREE.Vector3(at.x, 4.9, GIRDER.front - 0.7), [1.6, 0.6, 0.8], [3, 2], { life: 1.6 });
        this.pieces.forEach((d, i) => {
            if (i >= fx.debris) return;
            const big = i % 6 === 0;
            d.s = big ? r(0.25, 0.42) : r(0.05, 0.17);
            d.p.set(at.x + r(-1.4, 1.4), at.y + r(-0.4, 0.4), at.z + r(-0.1, 0.3));
            d.v.set(r(-2.8, big ? 0.8 : 2.6), r(-0.5, 4.2), r(0.8, 5)); // 大きなかけらは車道側へ落とす
            d.w.set(r(-9, 9), r(-9, 9), r(-9, 9));
        });
        for (let i = 0; i < fx.sparks * this.amount; i++) {
            this.v.set(at.x + r(-1.2, 1.2), at.y + r(-0.3, 0.3), at.z);
            this.q.set(r(-5, 5), r(-1, 6), r(1, 7));
            this.lights.add(this.v, this.q, { life: r(0.4, 1.1), size: r(0.1, 0.3), color: fx.rainbow ? this.tint(i * 0.13) : i % 3 ? '#ffc765' : fx.color, gravity: 9, spin: 3, floor: 0.05 });
        }
        for (let i = 0; i < fx.shockwave; i++) this.waves.push({ at: at.clone().add(new THREE.Vector3(0, 0, 0.3 + i * 0.1)), age: -i * 0.09, size: 11 + i * 4, hue: i / 3, ring: this.rings[i] });
    }

    land(at) {
        this.puffs(30, new THREE.Vector3(at.x, WALK.y + 0.06, at.z), [0.36, 0.02, 0.32], [1.15, 0.35], { life: 1.3, size: 0.24, grow: 0.42, drag: 3.2, alpha: 0.62 });
        if (this.fx.boxGlow) this.sparkle(at, 26, 1.6);
    }

    bounce(at, power) { this.puffs(12 * power, new THREE.Vector3(at.x, WALK.y + 0.05, at.z), [0.34, 0.01, 0.3], [0.7, 0.2], { life: 0.8, size: 0.1, grow: 0.22, drag: 3, alpha: 0.7 }); }

    thud({ at, power, ground }) { if (ground && power > 0.4) this.puffs(3 * power, new THREE.Vector3(at.x, 0.15, at.z), [0.4, 0.05, 0.4], [1.2, 0.5], { life: 1 }); }

    sparkle(at, count, speed, size = 1) {
        const r = this.random;
        for (let i = 0; i < count * this.amount; i++) {
            const a = r(0, 6.283);
            this.v.copy(at);
            this.q.set(Math.cos(a) * speed * r(0.2, 1), r(0.3, 1) * speed, Math.sin(a) * speed * r(0.2, 1));
            this.lights.add(this.v, this.q, { life: r(0.6, 1.5), size: r(0.04, 0.12) * size, color: this.tint(i * 0.17), drag: 1.8, gravity: 0.7, spin: 2, twinkle: 14 });
        }
    }

    open() { this.opened = 0; this.inside.visible = true; }

    reveal(at) {
        this.revealed = 0;
        this.burst.visible = true;
        this.sparkle(at, 10 + this.fx.glitter * 0.6, 1.1, 0.5);
    }

    placeRocks() {
        const m = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        this.pieces.forEach((d, i) => this.rocks.place(i, m.compose(d.p, q.setFromEuler(d.r), this.v ? this.v.setScalar(d.s) : new THREE.Vector3())));
        this.rocks.commit();
    }

    update(dt, story, camera, clock, cardAt) {
        const { fx, random: r } = this;
        // トラックが巻き上げるほこりと、急ブレーキの煙
        const speed = story.speedAt(story.time);
        this.trail += dt * (story.time > story.marks.impact ? 26 : 5) * (speed > 0.6 ? 1 : 0) * this.amount;
        while (this.trail > 1) {
            this.trail--;
            const side = r() < 0.5 ? -1 : 1;
            this.v.set(ROAD.lanes.truck + side * 0.95, 0.12, story.truckZ - 6.1);
            this.q.set(side * r(0.2, 0.9), r(0.1, 0.5), speed * 0.25);
            this.dust.add(this.v, this.q, { life: 1.1, size: 0.3, grow: 1.1, color: '#c9c6cc', alpha: 0.4, drag: 1.5 });
        }
        this.dust.update(dt);

        let moving = false;
        for (const d of this.pieces) {
            if (!d.s || d.done) continue;
            moving = true;
            d.v.y -= 9.8 * dt;
            d.p.addScaledVector(d.v, dt);
            d.r.x += d.w.x * dt; d.r.y += d.w.y * dt; d.r.z += d.w.z * dt;
            const floor = (d.p.x > WALK.left ? WALK.y : 0) + d.s * 0.3;
            if (d.p.y < floor && d.v.y < 0) { d.p.y = floor; d.v.multiplyScalar(0.45); d.v.y *= -0.7; d.w.multiplyScalar(0.4); }
        }
        if (moving) this.placeRocks();

        for (const w of this.waves) {
            w.age += dt;
            const k = w.age / 0.55;
            w.ring.visible = k > 0 && k < 1;
            if (!w.ring.visible) continue;
            w.ring.position.copy(w.at);
            w.ring.quaternion.copy(camera.quaternion);
            w.ring.scale.setScalar(w.size * (1 - (1 - k) ** 3));
            w.ring.material.opacity = (1 - k) ** 1.4;
            this.tint(w.hue, w.ring.material.color);
        }

        if (this.opened !== undefined) {
            this.opened += dt;
            const k = THREE.MathUtils.smoothstep(this.opened, 0.12, 1);
            const end = 1 - 0.55 * THREE.MathUtils.smoothstep(story.time, story.marks.reveal - 0.4, story.marks.reveal + 0.6);
            const power = fx.light * k * end * (0.94 + 0.06 * Math.sin(clock * 9));
            this.tint(clock * 0.25, this.lamp.color);
            const color = this.lamp.color.clone();
            this.lamp.color.lerp(WHITE, 0.45); // 段ボールの色が飛ばないよう、照らす光は白に寄せる
            this.lamp.intensity = 0.62 * power;
            this.core.material.color.copy(color).lerp(WHITE, 0.6);
            this.core.material.opacity = Math.min(1, 0.55 + 0.45 * fx.light) * k;
            this.halo.material.color.copy(color);
            this.halo.material.opacity = Math.min(0.85, 0.5 * power);
            this.halo.scale.setScalar(1 + 0.5 * power);
            this.rays.forEach((m, i) => {
                m.visible = i < fx.rays;
                if (!m.visible) return;
                const a = (i / fx.rays) * Math.PI * 2;
                m.position.set(Math.cos(a) * 0.12, -0.1, Math.sin(a) * 0.1);
                m.rotation.set(Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.5 + 0.06 * Math.sin(clock * 0.9 + i * 2), 'XYZ');
                m.scale.set(0.34 + 0.1 * Math.sin(i * 7), (1.15 + 0.35 * Math.sin(i * 3.1)) * k, 1);
                m.material.opacity = 0.34 * power * (0.7 + 0.3 * Math.sin(clock * 2.1 + m.userData.k));
                this.tint(i / fx.rays + clock * 0.15, m.material.color);
            });
            this.glitter = (this.glitter ?? 0) + dt * fx.glitter * 0.45 * end * this.amount;
            while (this.glitter > 1) {
                this.glitter--;
                this.v.set(HERO.end[0] + r(-0.24, 0.24), TOP, HERO.end[1] + r(-0.2, 0.2));
                this.q.set(r(-0.22, 0.22), r(0.35, 1), r(-0.2, 0.2));
                this.lights.add(this.v, this.q, { life: r(0.9, 1.8), size: r(0.025, 0.075), color: this.tint(r()), drag: 0.5, spin: 1.5, twinkle: 12 });
            }
        }
        if (this.revealed !== undefined) {
            this.revealed += dt;
            this.burst.position.copy(cardAt).sub(camera.position).multiplyScalar(1.35).add(camera.position);
            this.burst.material.opacity = (0.25 + 0.75 * Math.exp(-this.revealed * 4)) * Math.min(0.75, 0.25 + fx.light * 0.3);
            this.tint(clock * 0.25, this.burst.material.color);
            this.burst.scale.setScalar(1.1 + 0.5 * Math.min(1, this.revealed * 3));
        }
        this.lights.update(dt);
    }
}
