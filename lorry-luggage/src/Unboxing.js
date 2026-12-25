import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { HERO } from './layout.js';
import * as T from './textures.js';

const [W, H, D] = HERO.size;
const v = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const SEGMENTS = 44;
const CARD = { w: 0.63, h: 0.88 };

/** 開封する箱、それを開ける両手、テープ、カード。時刻だけで姿が決まる */
export default class Unboxing {
    constructor(stage) {
        const { toon, models, scene } = stage;
        this.toon = toon;
        this.box = models.heroBox.scene.getObjectByName('hero') ?? models.heroBox.scene;
        toon.dress(models.heroBox.scene, { line: 0.9 });
        // この箱だけは、テープを剥がせるよう、テープのない絵を使う
        this.material = toon.material('cardboard').clone();
        this.material.name = 'cardboard';
        this.material.map = T.cardboard(false);
        this.box.traverse((o) => { if (o.isMesh && !o.userData.outline) o.material = this.material; });
        this.root = models.heroBox.scene;
        scene.add(this.root);
        this.mixer = new THREE.AnimationMixer(this.root);
        this.clip = this.mixer.clipAction(models.heroBox.animations[0]);
        this.clip.setLoop(THREE.LoopOnce);
        this.clip.clampWhenFinished = true;
        this.flaps = ['flapLeft', 'flapRight'].map((n) => this.box.getObjectByName(n));

        toon.dress(models.hand.scene, { line: 0.55 });
        this.hands = [-1, 1].map((side) => {
            const model = side < 0 ? models.hand.scene : clone(models.hand.scene);
            const holder = new THREE.Group();
            model.scale.setScalar(1.12);
            if (side > 0) model.scale.x *= -1;
            model.traverse((o) => { o.frustumCulled = false; });
            holder.add(model);
            this.root.add(holder);
            const mixer = new THREE.AnimationMixer(model);
            const poses = Object.fromEntries(models.hand.animations.map((c) => [c.name, mixer.clipAction(c).play()]));
            return { side, holder, mixer, poses, tip: model.getObjectByName('index2'), thumb: model.getObjectByName('thumb2') };
        });

        this.buildTape();
        this.buildCard();
        scene.add(this.card);
    }

    buildTape() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage));
        g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((SEGMENTS + 1) * 6), 3));
        const index = [];
        for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        g.setIndex(index);
        this.tape = new THREE.Mesh(g, new THREE.MeshToonMaterial({ gradientMap: this.toon.ramp, color: '#bd8f60', side: THREE.DoubleSide, transparent: true, opacity: 0.93 }));
        this.tape.frustumCulled = false;
        this.tape.receiveShadow = true;
        this.root.add(this.tape);
        // 手前の面 → 上面 → 奥の面に貼られている
        const e = 0.0025;
        const tail = 0.13;
        this.tapePath = [v(0, H / 2 - tail, D / 2 + e), v(0, H / 2 + e, D / 2 + e), v(0, H / 2 + e, -D / 2 - e), v(0, H / 2 - tail, -D / 2 - e)];
        this.tapeLength = tail * 2 + D;
        this.onTape = (s, out) => {
            const d = s * this.tapeLength;
            const [a, b, c, f] = this.tapePath;
            if (d < tail) return out.lerpVectors(a, b, d / tail);
            if (d < tail + D) return out.lerpVectors(b, c, (d - tail) / D);
            return out.lerpVectors(c, f, (d - tail - D) / tail);
        };
    }

    buildCard() {
        const s = new THREE.Shape();
        const [w, h, r] = [CARD.w / 2, CARD.h / 2, 0.034];
        s.moveTo(-w + r, -h).lineTo(w - r, -h).quadraticCurveTo(w, -h, w, -h + r).lineTo(w, h - r).quadraticCurveTo(w, h, w - r, h).lineTo(-w + r, h).quadraticCurveTo(-w, h, -w, h - r).lineTo(-w, -h + r).quadraticCurveTo(-w, -h, -w + r, -h);
        const face = new THREE.ShapeGeometry(s, 8);
        const p = face.attributes.position;
        for (let i = 0; i < p.count; i++) face.attributes.uv.setXY(i, p.getX(i) / CARD.w + 0.5, p.getY(i) / CARD.h + 0.5);
        const thick = 0.008;
        const edge = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
        edge.translate(0, 0, -thick / 2);
        const basic = (props) => new THREE.MeshBasicMaterial({ fog: false, ...props });
        this.front = new THREE.Mesh(face, basic());
        this.front.position.z = thick / 2 + 0.001;
        this.back = new THREE.Mesh(face, basic({ map: T.cardBack() }));
        this.back.rotation.y = Math.PI;
        this.back.position.z = -thick / 2 - 0.001;
        this.sheen = new THREE.Mesh(face, basic({ map: T.sheen(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        this.sheen.position.z = thick / 2 + 0.003;
        this.card = new THREE.Group();
        this.card.add(new THREE.Mesh(edge, basic({ color: '#f1ead9' })), this.front, this.back, this.sheen);
        this.card.traverse((o) => { o.renderOrder = 8; });
    }

    begin(story, fx, texture) {
        this.fx = fx;
        this.marks = story.marks;
        this.front.material.map?.dispose();
        this.front.material.map = texture;
        this.front.material.needsUpdate = true;
        this.clip.reset().play();
        this.clip.paused = true;
    }

    /** 右手: テープをつまんで奥へ剥がし、戻って右のフタを開ける。左手: 箱を押さえ、左のフタを開ける */
    moveHands(t) {
        const m = this.marks;
        const peel = smooth(t, m.tape, m.tape + 0.62);
        const back = smooth(t, m.tape + 0.72, m.open);
        this.hands.forEach((hand) => {
            const { side, holder } = hand;
            const enter = smooth(t, m.hands, m.hands + 0.62);
            const leave = smooth(t, m.open + 0.62, m.open + 1.15);
            holder.visible = enter > 0 && leave < 1;
            if (!holder.visible) return;
            const out = v(side * 0.75, 0.12, 0.85);
            // フタの縁の位置（手はここについていく）
            const flap = this.flaps[side < 0 ? 0 : 1];
            const angle = 2 * Math.atan2(Math.abs(flap.quaternion.z), flap.quaternion.w);
            const lift = Math.min(angle, 1.95);
            const edge = v(side * (W / 2 - (W / 2 - 0.025) * Math.cos(lift)), H / 2 + (W / 2 - 0.025) * Math.sin(lift), 0.06);
            const onFlap = edge.clone().add(v(side * 0.115, 0.05, 0.135));
            const flapTurn = [-0.3, side * 0.62, side * -Math.min(0.9, lift * 0.45)];

            let at;
            let turn;
            let pinch = 0;
            if (side < 0) {
                const hold = v(-W / 2 - 0.02, H / 2 + 0.056, 0.2);
                at = hold.lerp(onFlap, back);
                turn = [-0.24, -0.62, 0.1].map((a, i) => a + (flapTurn[i] - a) * back);
            } else {
                const start = v(0.125, H / 2 + 0.035, D / 2 + 0.15);
                const lifted = v(0.15 + 0.12 * peel, H / 2 + 0.06 + 0.3 * Math.sin(peel * 1.8), D / 2 + 0.17 - 0.42 * peel);
                at = start.lerp(lifted, smooth(peel, 0, 0.15)).lerp(onFlap, back);
                turn = [-0.2 + 0.35 * peel, 0.72, -0.1].map((a, i) => a + (flapTurn[i] - a) * back);
                pinch = smooth(t, m.tape - 0.25, m.tape) * (1 - smooth(t, m.tape + 0.66, m.tape + 0.8));
            }
            const wiggle = Math.sin(t * 5 + side) * 0.0025;
            holder.position.copy(out).lerp(at, enter * (1 - leave));
            holder.position.y += Math.sin(enter * Math.PI) * 0.08 + wiggle;
            if (leave) holder.position.x += side * leave * 0.25;
            holder.rotation.set(turn[0] * enter + 0.15 * leave, turn[1], turn[2], 'YXZ');

            const grip = back * (1 - leave);
            hand.poses.pinch.setEffectiveWeight(pinch);
            hand.poses.grip.setEffectiveWeight(grip * (1 - pinch));
            hand.poses.relax.setEffectiveWeight(Math.max(0, 1 - pinch - grip * (1 - pinch)));
            hand.mixer.update(0.001);
        });
    }

    moveTape(t) {
        const m = this.marks;
        const p = smooth(t, m.tape, m.tape + 0.62);
        const gone = THREE.MathUtils.clamp((t - m.tape - 0.66) / 0.55, 0, 1);
        this.tape.visible = gone < 1;
        if (!this.tape.visible) return;
        if (p > 0 && p < 1 || !this.pinched) {
            this.root.updateMatrixWorld(true);
            const right = this.hands[1];
            this.pinched = this.root.worldToLocal(right.tip.localToWorld(v(0, 0, -0.016))).lerp(this.root.worldToLocal(right.thumb.localToWorld(v(0.012, -0.003, -0.012))), 0.5);
        }
        const { position, normal } = this.tape.geometry.attributes;
        const [a, b, at, mid] = [v(), v(), v(), v()];
        this.onTape(Math.min(1, p), a);
        const hold = this.pinched.clone().add(v(0.55 * gone, 0.12 * gone - 0.9 * gone * gone, -0.25 * gone));
        if (p >= 1) a.lerp(hold.clone().add(v(0.05, -0.3, -0.12)), smooth(gone, 0, 0.3)); // 離した後は、手から垂れて落ちる
        mid.lerpVectors(a, hold, 0.4).add(v(0, 0.05 * p, 0.1 * p));
        const half = 0.026;
        for (let i = 0; i <= SEGMENTS; i++) {
            const s = i / SEGMENTS;
            if (s >= p) this.onTape(s, at);
            else {
                const k = 1 - s / Math.max(p, 1e-3);
                at.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(hold, k * k);
            }
            const twist = s < p ? (1 - s / p) * 0.5 * p + gone * 2 * s : 0;
            b.set(Math.cos(twist) * half, Math.sin(twist) * half, 0);
            position.setXYZ(i * 2, at.x - b.x, at.y - b.y, at.z);
            position.setXYZ(i * 2 + 1, at.x + b.x, at.y + b.y, at.z);
        }
        position.needsUpdate = true;
        this.tape.geometry.computeVertexNormals();
        normal.needsUpdate = true;
    }

    moveCard(story, camera, clock) {
        const { card: from, reveal } = this.marks;
        const t = story.time;
        this.card.visible = t > from - 0.02;
        if (!this.card.visible) return;
        const k = THREE.MathUtils.clamp((t - from) / (reveal - from), 0, 1);
        // カメラの前で、画面に収まる大きさになる距離
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const near = 0.86;
        const height = 2 * near * tan;
        const scale = Math.min((height * 0.5) / CARD.h, (height * camera.aspect * 0.66) / CARD.w);
        const goal = v(0, height * 0.085, -near).applyMatrix4(camera.matrixWorld);
        const start = v(HERO.end[0], this.root.position.y, HERO.end[1]);
        const rise = start.clone().add(v(0, 0.52, 0.02));
        const [up, come] = [smooth(k, 0, 0.55), smooth(k, 0.3, 0.92)];
        this.card.position.copy(start).lerp(rise, up).lerp(goal, come);
        this.card.scale.setScalar(THREE.MathUtils.lerp(0.4, scale, come));
        const spin = (1 - (1 - k) ** 2.4) * this.fx.cardTurns * Math.PI * 2;
        const turn = spin - this.fx.cardTurns * Math.PI * 2;
        const settle = smooth(t, reveal, reveal + 0.5);
        this.card.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05 * Math.sin(clock * 1.3) * settle, turn + 0.09 * Math.sin(clock * 1.1) * settle, 0)));
        const shine = [0, 0.08, 0.14, 0.2, 0.32][this.fx.fanfare];
        this.sheen.visible = shine > 0;
        this.sheen.material.opacity = shine;
        this.sheen.material.map.offset.set(clock * 0.22 + turn * 0.3, 0);
    }

    update(dt, story, camera, clock) {
        const { hero, time: t } = story;
        this.root.position.copy(hero.position);
        this.root.quaternion.copy(hero.quaternion);
        this.clip.paused = false;
        this.clip.time = 0;
        this.mixer.update(0);
        this.clip.time = THREE.MathUtils.clamp(t - this.marks.open, 0, this.clip.getClip().duration);
        this.mixer.update(0);
        this.moveHands(t);
        this.moveTape(t);
        this.moveCard(story, camera, clock);
        // 高レアは、着地した箱そのものが光る
        const glow = this.fx.boxGlow * smooth(t, this.marks.land, this.marks.approach) * (0.16 + 0.07 * Math.sin(clock * 5));
        if (this.fx.rainbow) this.material.emissive.setHSL((clock * 0.3) % 1, 0.9, 0.5).multiplyScalar(glow * 0.7);
        else this.material.emissive.set(this.fx.color).multiplyScalar(glow * 1.1);
    }

    dispose() { this.material.map.dispose(); this.mixer.stopAllAction(); }
}
