import Phaser from 'phaser';
import { ACTIVE, BREAK, HANG, HERO_AT, MIN_VIEW_HEIGHT, PHYSICS, SPIKE, START_X, START_Y, STEP_OFF, WIDTH } from '../config.js';
import { IMAGES } from '../characters.js';
import Gore from '../effects/Gore.js';
import Sparks from '../effects/Sparks.js';
import { buildBody, SIZE } from '../body.js';
import { EQUIPMENT } from '../equipment.js';
import Premium from '../objects/Premium.js';
import { END_WINDOW } from '../zones.js';
import { planDrop } from '../jump.js';
import { pointsAt } from '../points.js';
import Random from '../random.js';
import Items from '../objects/Items.js';
import Ragdoll from '../objects/Ragdoll.js';
import Stage from '../objects/Stage.js';
import Sound, { SOUND_FILES } from '../systems/Sound.js';

/** 自動で落下し、トゲに当たって壊れながら、はじめに決めた深さで終わるまで */
export default class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene', physics: { default: 'matter', matter: { autoUpdate: false, positionIterations: 8, constraintIterations: 12 } } });
    }

    preload() {
        for (const [key, url] of Object.entries(IMAGES)) this.load.image(key, url);
        for (const [key, url] of SOUND_FILES) this.load.audio(key, url);
    }

    /** run: VerticalDrop.newRun() で決めた、今回の内容 */
    create({ host, run }) {
        this.run = run;
        const rnd = new Random(run.seed);
        for (let i = 0; i < 20; i++) rnd.next(); // 近い種どうしでも、最初から違う値になるように
        this.matter.world.setGravity(0, PHYSICS.gravity);
        const { paths, touch } = run.config;
        const path = paths[Math.floor(rnd.next() * paths.length)];
        const jitter = rnd.between(-120, 120);
        this.spec = EQUIPMENT[run.equipment];
        this.targets = this.planHits();
        const feet = buildBody(run.equipment).foot * SIZE;
        const hold = run.premium ? Premium.length / PHYSICS.step + 40 : 0;
        this.plan = planDrop(path, this.targets ? this.targets[0] : touch + jitter, feet, this.spec, hold);
        this.stage = new Stage(this, (this.spec.ledge ?? STEP_OFF.ledge) * SIZE);
        this.items = new Items(this, this.stage, run.seed);
        this.hero = new Ragdoll(this, START_X, START_Y - feet, rnd, run.character, run.equipment);
        this.hero.time = rnd.between(0, 4000); // 手足の振り始めを毎回変える
        this.hero.keepHead = run.config.keepHead;
        this.gore = new Gore(this, this.stage);
        this.sparks = new Sparks(this);
        this.premium = run.premium ? new Premium(this, this.stage) : null;
        this.sfx = new Sound(this.sound);
        this.revealed = false;
        this.torn = 0; // 体が外れた回数
        this.tearWait = 0;
        this.gearWait = 0;
        this.fallTime = 0; // 落ち始めてからの時間(ms)
        this.blast = null; // パンツ一丁で吹き飛んでいる間の { dir, time }
        this.phase = 'wait'; // wait → fall → hang（トゲに刺さって終わり）
        this.clock = 0;
        this.rest = 0;
        this.hits = 0;
        this.points = 0;
        this.earned = 0; // points のうち、深さだけで増えた分
        this.drift = 0; // 跳ね返った後の、横の速さ
        this.slips = 0; // 引っかかりを外した回数
        this.stuck = { y: 0, time: 0 };
        this.matter.world.on('collisionstart', (e) => this.onContact(e.pairs));

        this.camY = START_Y;
        this.fit();
        this.scale.on('resize', this.fit, this);
        this.events.once('shutdown', () => this.scale.off('resize', this.fit, this));
        const mute = () => (this.sound.mute = !this.sound.mute);
        this.input.keyboard.on('keydown-M', mute);
        this.awaitSound();
        this.scene.launch('UIScene', { host, run, game: this });
    }

    /** 音を出せないうちは、始めずに待つ。画面に触れても出せるようにならないときは、音なしで始める */
    awaitSound() {
        this.waiting = this.sfx.blocked;
        this.waited = 0; // 待った時間(ms)
        this.giveUp = Infinity;
        if (!this.waiting) return;
        const touched = () => (this.giveUp = Math.min(this.giveUp, this.waited + 600));
        const names = ['pointerup', 'keydown'];
        names.forEach((name) => window.addEventListener(name, touched));
        this.events.once('shutdown', () => names.forEach((name) => window.removeEventListener(name, touched)));
    }

    fit() {
        const { width, height } = this.scale;
        this.zoom = Math.min(width / WIDTH, height / MIN_VIEW_HEIGHT);
        this.viewHeight = height / this.zoom;
        this.cameras.main.setZoom(this.zoom);
    }

    update(_, delta) {
        // 端末の描画速度に関係なく、1/60 秒ずつ進める
        this.rest = Math.min(this.rest + delta, PHYSICS.step * 4);
        while (this.rest >= PHYSICS.step) {
            this.rest -= PHYSICS.step;
            this.step();
        }
        const t = this.rest / PHYSICS.step;
        const { hero } = this;
        hero.render(t);
        this.gore.render();
        this.items.render(delta);
        this.sparks.render();
        this.follow(delta);
        const [top, bottom] = [this.camY - this.viewHeight / 2, this.camY + this.viewHeight / 2];
        this.stage.render(top, bottom);
        this.premium?.render(hero, top, bottom, this.scale.width / this.zoom);
    }

    step() {
        const { hero, stage } = this;
        if (this.waiting) {
            this.waited += PHYSICS.step;
            this.waiting = this.sfx.blocked && this.waited < this.giveUp;
            return;
        }
        this.clock += PHYSICS.step;
        if (this.phase === 'wait') {
            // 止まった状態から、板を離れる速さになるまで加速する
            const reach = (this.spec.reach ?? STEP_OFF.reach) * SIZE;
            const time = Math.max(STEP_OFF.time / PHYSICS.step, (2 * reach) / this.plan.speed);
            const k = Math.max(0, (this.clock - STEP_OFF.hold) / PHYSICS.step / time);
            if (k > 1) this.leave();
            else hero.stepOff(k, reach * k ** ((this.plan.speed * time) / reach), this.plan.speed * k);
        }
        stage.activate(hero.y - ACTIVE[0], hero.y + ACTIVE[1]);
        hero.discard(hero.y - ACTIVE[0] + 50, hero.y + ACTIVE[1] - 50);
        if (hero.falling && !this.ended) this.fallTime += PHYSICS.step;
        hero.ghost = !this.touchable;
        if (this.spec.openDelay && !hero.canopy && !this.ended && this.fallTime > this.spec.openDelay) {
            hero.openChute();
            this.sfx.play('chute');
        }
        hero.beforeStep(!this.blast && this.ended && this.clock > this.endedAt + HANG.struggle);
        this.matter.world.step(PHYSICS.step);
        hero.afterStep();
        this.gore.step(PHYSICS.step);
        this.sparks.step(PHYSICS.step);
        this.premium?.step(hero, hero.falling);
        this.gearWait -= PHYSICS.step;
        if (this.blast) this.fly();
        this.tearWait -= PHYSICS.step;
        if (this.phase === 'fall') {
            this.glide();
            this.earn();
            if (hero.falling) this.freeStuck();
            this.approachEnd();
        } else if (this.ended && !this.blast && !this.revealed && this.clock > this.endedAt + HANG.reveal) {
            this.revealed = true;
            this.scene.get('UIScene').reveal();
        }
    }

    /** 落ちた分のポイントを足し、アイテムを拾ったら合計を倍にする */
    earn() {
        const earned = Math.max(this.earned, pointsAt(this.hero.y)); // 跳ね上がっても減らさない
        this.points += earned - this.earned;
        this.earned = earned;
        const item = this.items.step(this.hero);
        if (!item) return;
        this.points *= item.times;
        this.sfx.play('boost', item.level);
        this.scene.get('UIScene').boost(item);
    }

    leave() {
        this.phase = 'fall';
        this.air = 0; // 板を離れてからの step 数
        this.stage.leaveStart();
        this.hero.letGo(this.plan.speed);
        this.sfx.play('leave');
        if (this.premium) this.sfx.play('rainbow');
    }

    /** 最初に触れるまでは、決めておいた軌道に沿わせる */
    glide() {
        const { hero, plan } = this;
        const { velocity } = hero.parts.torso.body;
        if (!hero.falling) {
            if (velocity.y > 2) {
                hero.panic();
                this.sfx.play('fall');
            }
        }
        const due = this.targets ? this.targets[this.hits] + 60 : this.hits ? Infinity : plan.depth + 150;
        if (hero.y > due) {
            // 当たるはずの深さを過ぎた。壁へ寄せて、必ずトゲに触れさせる
            this.drift = 7 * (Math.sign(this.drift) || plan.side);
            hero.push((this.drift - velocity.x) * 0.12, 0);
            return;
        }
        if (this.hits) {
            hero.push((this.drift - velocity.x) * 0.12, 0);
            return;
        }
        const t = ++this.air;
        hero.push((plan.at(t + 1) - plan.at(t) + (plan.at(t) - hero.x) * 0.06 - velocity.x) * 0.3, 0);
    }

    /**
     * 接触できる回数が決まっている装備の、当たる深さ。最後の 1 つが、はじめに決めた終わる深さになる。
     * 物理演算の成り行きで終わる場所が変わらないように、当たる深さのほうを先に決めておく
     */
    planHits() {
        const { maxSpikeHits, hitInterval } = this.spec;
        if (maxSpikeHits === null) return null;
        return Array.from({ length: maxSpikeHits + 1 }, (_, i) => this.run.config.end + 20 - (maxSpikeHits - i) * (hitInterval ?? 0));
    }

    /** 今、トゲに触れてよいか。プレミアム演出の間と、次に当たる深さの手前では、すり抜けさせる */
    get touchable() {
        if (this.premium?.busy) return false;
        return !this.targets || this.ended || this.hero.y > this.targets[this.hits] - 130;
    }

    get ended() {
        return this.phase === 'hang';
    }

    /**
     * 跳ね返ったときに、反対の壁までの横の速さを決める。終わる深さの直後に着くよう、勢いを強めたり弱めたりしておく。
     * 途中で向きを変えないので、引っぱられているようには見えない
     */
    rebound(dir) {
        const { hero, stage, run: { config: { end } } } = this;
        const goal = this.targets ? this.targets[this.hits] : end + 90;
        const steps = Math.max(1, (goal - hero.y) / (hero.fallCap * 0.94)); // 当たった直後は落ちるのが少し遅い
        const reach = SPIKE.length + (this.targets ? this.spec.width[dir < 0 ? 0 : 1] : 16) * SIZE;
        const across = Math.max(30, dir > 0 ? stage.edgeAt(1, goal) - reach - hero.x : hero.x - stage.edgeAt(-1, goal) - reach);
        // 遅すぎるなら、壁の間を何度か往復する速さにする
        const trips = this.targets ? 1 : Math.max(1, Math.ceil((2.4 * steps) / across));
        this.drift = dir * Math.min(this.targets ? 7.6 : 6.5, (across * trips) / steps);
    }

    /** 終わる深さの範囲を抜けそうなときの保険。進んでいる側のトゲに刺す */
    approachEnd() {
        const { hero, stage, run: { config: { end } } } = this;
        if (this.targets) return; // 必ず実際の接触で終わる（glide）
        if (hero.y > end + END_WINDOW - 100) this.impale(stage.nearestRod(hero.x, hero.y + 40, Math.sign(this.drift)));
    }

    /** トゲに刺さって終わる */
    impale(rod) {
        const { hero, gore, stage, run: { config } } = this;
        this.phase = 'hang';
        this.endedAt = this.clock;
        stage.stain({ plugin: { rod } });
        const at = stage.pierce(rod, HANG.depth);
        hero.hang(at);
        hero.setFace('dead', 700);
        gore.splash(at.x, at.y, config.finale === 'waist' ? 110 : 60, { x: 0, y: 1 }, config.finale === 'waist' ? 9 : 6);
        this.tear(hero.burst(config.finale));
    }

    /** 落下を省略して、カードを公開する。カードは変わらない */
    skip() {
        if (this.revealed) return;
        const { end } = this.run.config;
        this.points += Math.max(0, pointsAt(end) - this.earned);
        this.earned = Math.max(this.earned, pointsAt(end));
        this.phase = 'hang';
        this.blast = null;
        this.revealed = true;
        this.scene.get('UIScene').reveal();
        this.scene.pause();
    }

    /** 落下の先が見えるよう、キャラクターを画面の上寄りに置く */
    follow(delta) {
        const keep = 0.86; // 1 step ごとに残る、目標との差の割合
        // 落下中はカメラが遅れて付いていくので、その分だけ先を狙う
        const lead = this.hero.falling && !this.ended ? (PHYSICS.maxFall * keep) / (1 - keep) : 0;
        const target = this.hero.parts.torso.view.y + this.viewHeight * (0.5 - HERO_AT) + lead;
        this.camY += (target - this.camY) * (1 - keep ** (delta / PHYSICS.step));
        this.cameras.main.centerOn(WIDTH / 2, this.camY);
    }

    onContact(pairs) {
        for (const { bodyA, bodyB, collision } of pairs) {
            const [me, other] = bodyA.plugin?.part ? [bodyA, bodyB] : [bodyB, bodyA];
            const part = me.plugin?.part;
            if (!part || this.phase === 'wait') continue;
            if (part.sail) {
                if (!part.loose && other.label === 'spike' && this.phase === 'fall') this.ripChute(part, other);
                continue;
            }
            if (part.loose) {
                this.onLoose(part, me, other);
                continue;
            }
            if (this.phase !== 'fall') continue;
            if (other.label !== 'spike' || part.cooldown > 0) continue;
            const speed = Math.hypot(me.velocity.x, me.velocity.y);
            if (speed < 2.5) continue;
            for (const p of this.hero.list) p.cooldown = Math.max(p.cooldown, p === part ? 450 : 130);
            const count = this.spec.maxSpikeHits;
            this.hits++;
            // 障害物から離れる向きへ弾く
            const nx = Math.sign(me.position.x - other.position.x) || 1;
            const power = Math.min(1, 0.35 + speed / 18);
            if (count !== null && this.hits <= count) {
                this.guard(part, nx, power);
                return;
            }
            if (count === 0) {
                this.blow(part, nx);
                return;
            }
            // 終わる深さの少し手前からは、当たったら刺さる。体がいる高さの、当たった側のトゲを選ぶ
            if (count !== null || this.hero.y > this.run.config.end - 150) {
                this.impale(this.stage.nearestRod(this.hero.x, this.hero.y + 40, -nx));
                return;
            }
            this.hero.hit(part, nx, power);
            this.rebound(nx);
            this.impact(part, other, power);
        }
    }

    /** 鎧が防いだ。体は傷つかず、装甲だけが壊れて飛ぶ */
    guard(part, nx, power) {
        const { hero, hits, sparks, sfx } = this;
        const { x, y } = part.body.position;
        hero.hit(part, nx, power * 0.8);
        hero.breakArmor(hits, nx);
        const heavy = hits > 1;
        sparks.burst(x, y, heavy ? 60 : 28, 'metal', heavy ? 15 : 10, hero.parts.torso.body.velocity.y * 0.6);
        sfx.play('clang', heavy ? 1.5 : 0.9);
        this.rebound(nx);
    }

    /** パンツ一丁。触れた瞬間に終わりが決まり、大げさに吹き飛んでから反対側のトゲに刺さる */
    blow(part, nx) {
        const { hero, sparks, gore, sfx } = this;
        this.phase = 'hang';
        this.endedAt = this.clock;
        this.blast = { dir: nx, time: 0 };
        const { x, y } = part.body.position;
        sparks.burst(x, y, 26, 'star', 13);
        gore.splash(x, y, 14, { x: nx * 4, y: -3 }, 5);
        for (const { body } of hero.list) hero.Body.setVelocity(body, { x: nx * 6, y: -11.5 });
        sfx.play('blast');
    }

    /** 吹き飛んでいる間。回りながら飛び、落ち始めたら刺さる */
    fly() {
        const { hero, blast, stage } = this;
        blast.time += PHYSICS.step;
        hero.slip = 100; // 途中のトゲはすり抜ける
        const { velocity } = hero.parts.torso.body;
        hero.push((blast.dir * 5 - velocity.x) * 0.1, 0);
        hero.twist('torso', blast.dir * 0.05);
        if (blast.time < 900) return;
        this.blast = null;
        this.impale(stage.nearestRod(hero.x, hero.y + 40, blast.dir));
    }

    /** 傘がトゲに触れた。体への接触には数えない */
    ripChute(part, spike) {
        if (part.cooldown > 0) return;
        part.cooldown = 320;
        const { x, y } = spike.position;
        this.sparks.burst(x, y, 12, 'cloth', 6);
        this.sfx.play('rip');
        this.hero.ripChute(0.55);
    }

    /** 装備に当たった、または装備が外れたときの演出 */
    clatter(part, count) {
        const { x, y } = part.body.position;
        const wood = part.name.startsWith('stilt');
        this.sparks.burst(x, y, count, wood ? 'wood' : 'metal', 9, part.body.velocity.y * 0.5);
        this.sfx.play(wood ? 'crack' : 'clang', 0.7);
    }

    /** 当たったときの演出と、体の分離 */
    impact(part, spike, power) {
        const { hero, gore, sfx } = this;
        const { x, y } = part.body.position;
        if (part.gear) this.clatter(part, 14);
        else {
            this.stage.stain(spike);
            gore.splash(x, y, Math.round(8 + power * 12), part.body.velocity, 3 + power * 2.5);
        }
        const { tears, end } = this.run.config;
        const depth = Math.max(0, (hero.y - BREAK.from) / (end - BREAK.from));
        const allowed = this.tearWait <= 0 && this.torn < Math.ceil(tears * depth);
        const torn = hero.wear(part, power, allowed, this.gearWait <= 0);
        if (torn?.kind === 'gear') this.dropGear(torn.joint);
        else if (torn) this.tear(torn);
        else if (!part.gear) sfx.play('hit', power);
    }

    /** 乗り物や竹馬が外れた。支えを失って、体の傾きも変わる */
    dropGear({ child, parent }) {
        const { hero } = this;
        this.gearWait = 260;
        if (child.broken) child.view.setTexture(child.broken);
        this.clatter(child, 26);
        if (!parent.gear) {
            const side = child.name.endsWith('L') ? -1 : 1;
            hero.twist('torso', side * 0.16);
            hero.twist('pelvis', side * 0.12);
        }
    }

    /** 関節が外れたときの演出 */
    tear(torn) {
        if (!torn) return;
        this.torn++;
        this.tearWait = BREAK.wait;
        this.sfx.play('tear');
        const { joint: { parent, child, ends }, kind } = torn;
        this.gore.tear({ part: parent, ...ends[0] }, { part: child, ...ends[1] }, kind);
    }

    /** 外れたパーツが、トゲに当たったとき */
    onLoose(part, body, other) {
        const speed = Math.hypot(body.velocity.x, body.velocity.y);
        if (part.cooldown > 0 || speed < 3) return;
        part.cooldown = 350;
        if (part.gear) {
            if (Math.abs(body.position.y - this.camY) < this.viewHeight / 2) this.clatter(part, 6);
            return;
        }
        this.gore.splash(body.position.x, body.position.y, 5, { x: body.velocity.x * 0.5, y: 0 }, 3);
        if (other.label === 'spike') this.stage.stain(other);
        if (Math.abs(body.position.y - this.camY) < this.viewHeight / 2) this.sfx.play('plop');
    }

    /** ほとんど落ちていない状態が続いたら、引っかかりを外す */
    freeStuck() {
        const { hero, stuck } = this;
        if (hero.y > stuck.y + 25) Object.assign(stuck, { y: hero.y, time: 0 });
        else if ((stuck.time += PHYSICS.step) > PHYSICS.stuckTime) {
            hero.slipOut(Math.sign(this.stage.centerAt(hero.y) - hero.x) || 1);
            Object.assign(stuck, { y: hero.y, time: 0 });
            this.slips++;
        }
    }
}
