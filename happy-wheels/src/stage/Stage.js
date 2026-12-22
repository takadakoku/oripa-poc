import { DEPTH, STAGE, VIEW } from '../config/gameConfig.js';
import { RARITIES } from '../config/rarities.js';
import { createGimmick } from '../gimmicks/index.js';
import { buildLayout } from './layout.js';
import { CATEGORY, FOOT_Y } from '../objects/Ragdoll.js';

/** 深度の浅い順の [終了深度, 見た目] */
const LOOKS = Object.values(RARITIES).map((r) => [r.end.depth, r.look]).sort((a, b) => a[0] - b[0]);
const lookAt = (depth) => (LOOKS.find(([d]) => depth <= d) ?? LOOKS.at(-1))[1];

const DIRS = {
    up: { angle: 0, tip: [0, -1] },
    right: { angle: Math.PI / 2, tip: [1, 0] },
    left: { angle: -Math.PI / 2, tip: [-1, 0] },
};

/** 障害物の種類ごとの生成処理。種類を増やすときはここに足し、layout.js から type で呼ぶ */
const OBSTACLES = {
    spike(scene, o, look, index) {
        const { angle, tip: [tx, ty] } = DIRS[o.dir];
        const half = o.size / 2;
        // 見た目より少しだけ細い三角形
        const base = half * 0.88;
        const verts = [
            { x: o.x + tx * o.size * 0.97, y: o.y + ty * o.size * 0.97 },
            { x: o.x - ty * base, y: o.y + tx * base },
            { x: o.x + ty * base, y: o.y - tx * base },
        ];
        const cx = (verts[0].x + verts[1].x + verts[2].x) / 3;
        const cy = (verts[0].y + verts[1].y + verts[2].y) / 3;
        const body = scene.matter.add.fromVertices(cx, cy, verts, { isStatic: true, label: 'spike', friction: 0.02, collisionFilter: { category: CATEGORY.spike } });
        body.plugin.obstacle = o;

        const mx = o.x + tx * half;
        const my = o.y + ty * half;
        // 宙に浮いて見えないよう、奥の壁に留める金具を付ける（当たり判定なし）
        if (o.dir === 'up') {
            scene.add.image(o.x, o.y + o.size * 0.12, 'bracket').setDisplaySize(o.size * 1.1, o.size * 0.55).setDepth(17);
        }
        if (look.glow && (o.bed || index % look.glow.every === 0)) {
            o.glow = scene.add.image(mx, my, 'glow')
                .setDisplaySize(o.size * 2.4, o.size * 2.4)
                .setTint(look.glow.color).setBlendMode('ADD').setDepth(18);
            o.glowAlpha = look.glow.alpha;
        }
        o.view = scene.add.image(mx, my, look.spike)
            .setDisplaySize(o.size, o.size).setRotation(angle).setDepth(20);
        if (look.tint) o.view.setTint(look.tint);
        o.embers = look.embers;
    },
};

/** 背景・左右の壁・障害物・ゴール */
export default class Stage {
    constructor(scene, rarity) {
        this.scene = scene;
        this.end = rarity.end;
        const { obstacles, gimmicks, goalY, endY, height } = buildLayout({ topY: FOOT_Y, end: rarity.end, gimmicks: rarity.gimmicks });
        this.obstacles = obstacles;
        this.goalY = goalY;
        this.endY = endY;
        this.height = height;
        this.startY = STAGE.firstRowY;

        const cx = VIEW.width / 2;
        scene.add.image(cx, height / 2, 'bg').setDisplaySize(VIEW.width + 40, height + 80).setDepth(0);
        // 深度に応じて背景を暗くする・光らせる。カメラに付いて動く
        this.shade = scene.add.rectangle(cx, 0, VIEW.width + 40, VIEW.maxHeight + 40, 0x050103).setAlpha(0).setDepth(1);
        this.light = scene.add.image(cx, 0, 'glow').setDisplaySize(900, 1100).setBlendMode('ADD').setAlpha(0).setDepth(2);

        // 壁（すり抜け防止に、物理ボディは見た目より外側へ厚くする）
        const thick = 200;
        for (const side of [-1, 1]) {
            const inner = side < 0 ? STAGE.wall : VIEW.width - STAGE.wall;
            scene.matter.add.rectangle(inner + side * thick / 2, height / 2, thick, height + 2000, {
                isStatic: true, label: 'wall', friction: 0.02, collisionFilter: { category: CATEGORY.wall },
            });
        }
        this.walls = [-1, 1].map((side) => scene.add
            .tileSprite(side < 0 ? STAGE.wall / 2 : VIEW.width - STAGE.wall / 2, 0, STAGE.wall, VIEW.maxHeight + 40, 'wall')
            .setTileScale(STAGE.wall / 64).setFlipX(side > 0).setDepth(16));

        obstacles.forEach((o, i) => OBSTACLES[o.type](scene, o, o.bed ? rarity.look : lookAt(this.depthAt(o.y)), i));
        this.gimmicks = gimmicks.map((g) => createGimmick(scene, g));
        this.glowing = obstacles.filter((o) => o.glow);
        this.embers = scene.add.particles(0, 0, 'glow', {
            emitting: false,
            speedX: { min: -18, max: 18 },
            speedY: { min: -90, max: -35 },
            scale: { start: 0.13, end: 0 },
            lifespan: { min: 500, max: 1000 },
            blendMode: 'ADD',
            maxAliveParticles: 60,
        }).setDepth(21);
        this.nextEmber = 0;

        this.goalGlow = scene.add.image(cx, goalY + 10, 'glow').setDisplaySize(460, 300)
            .setTint(0xffc24a).setBlendMode('ADD').setAlpha(0.5).setDepth(14);
        // 奥と手前に分け、キャラクターがその間に落ちて隠れるようにする
        const inner = VIEW.width - STAGE.wall * 2;
        scene.add.image(cx, goalY + 28, 'goal_back').setDisplaySize(inner, inner * 96 / 512).setDepth(15);
        scene.add.image(cx, goalY + 28, 'goal_front').setOrigin(0.5, 0).setDisplaySize(inner, inner * 320 / 512).setDepth(34);
    }

    /** 開始地点の足場。中央の落とし戸が開いて落ちる（見た目だけで、当たり判定はない） */
    addTrapdoor(y, open) {
        const half = 78; // 落とし戸 1 枚の長さ
        const h = 14;
        const cx = VIEW.width / 2;
        const fixed = cx - half - STAGE.wall;
        for (const side of [-1, 1]) {
            const hinge = cx + side * half;
            this.scene.add.image(hinge + side * fixed / 2, y + h / 2, 'plank').setDisplaySize(fixed, h).setDepth(13);
            const door = this.scene.add.image(hinge, y + h / 2, 'plank')
                .setOrigin(side < 0 ? 0 : 1, 0.5).setDisplaySize(half, h).setDepth(13);
            if (open) this.scene.tweens.add({ targets: door, angle: -side * 88, duration: 420, ease: 'Bounce.out' });
        }
    }

    /** 0（上端の段）〜 1（ゴール） */
    progress(y) {
        return Math.min(1, Math.max(0, (y - this.startY) / (this.goalY - this.startY)));
    }

    /** 高さ → 深度(m)。0 〜 DEPTH.max */
    depthAt(y) {
        return Math.min(1, Math.max(0, (y - FOOT_Y) / (this.goalY - FOOT_Y))) * DEPTH.max;
    }

    /** その高さのエリア設定 */
    zoneAt(y) {
        let zone = STAGE.zones[0];
        let top = this.startY;
        for (const z of STAGE.zones) {
            if (y >= top - z.rowGap / 2) zone = z;
            top += z.rows * z.rowGap;
        }
        return zone;
    }

    /** 壁はカメラ位置に置き、柄だけをずらしてスクロールさせる */
    update(viewY, time, delta) {
        const top = viewY - this.walls[0].height / 2;
        for (const w of this.walls) {
            w.y = viewY;
            w.tilePositionY = top / w.tileScaleY;
        }
        const pulse = 1 + Math.sin(time / 260) * 0.3;
        for (const o of this.glowing) o.glow.setAlpha(o.glowAlpha * pulse);
        for (const g of this.gimmicks) g.update?.(time);
        this.updateBackdrop(viewY, delta);
        this.emitEmbers(viewY, time);
        this.goalGlow.setAlpha(0.45 + Math.sin(time / 300) * 0.15);
    }

    /** 物理 1 step ごと。hero は落下中だけ渡す */
    step(hero) {
        for (const g of this.gimmicks) g.step(hero);
    }

    updateBackdrop(viewY, delta) {
        // 画面の中心はキャラクターより先にあるため、終了地点より深い区間の色は出さない
        const { shade = 0, light } = lookAt(Math.min(this.depthAt(viewY), this.end.depth));
        const k = 1 - Math.exp(-delta / 350);
        this.shade.y = viewY;
        this.light.y = viewY;
        this.shade.alpha += (shade - this.shade.alpha) * k;
        if (light) this.light.setTint(light.color);
        this.light.alpha += ((light?.alpha ?? 0) - this.light.alpha) * k;
    }

    emitEmbers(viewY, time) {
        if (time < this.nextEmber) return;
        this.nextEmber = time + 45;
        const near = this.obstacles.filter((o) => o.embers && Math.abs(o.y - viewY) < 420);
        if (!near.length) return;
        const o = near[Math.floor(Math.random() * near.length)];
        this.embers.setParticleTint(o.embers);
        this.embers.emitParticleAt(o.view.x + (Math.random() - 0.5) * o.size * 0.7, o.view.y, 1);
    }
}
