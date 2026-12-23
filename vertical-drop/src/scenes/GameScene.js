import Phaser from 'phaser';
import { ACTIVE, BREAK, CROUCH, FLOOR_Y, HANG, HOLD, MIN_VIEW_HEIGHT, PHYSICS, POINTS, SPIKE, START_X, START_Y, WIDTH } from '../config.js';
import { IMAGES } from '../characters.js';
import Gore from '../effects/Gore.js';
import { END_WINDOW } from '../rarity.js';
import { planJump } from '../jump.js';
import { pointsAt } from '../points.js';
import Random from '../random.js';
import Ragdoll, { FEET } from '../objects/Ragdoll.js';
import Stage from '../objects/Stage.js';
import Sound from '../systems/Sound.js';

/** 自動で落下し、トゲに当たって壊れながら、レアリティごとに決まった場所で終わるまで */
export default class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene', physics: { default: 'matter', matter: { autoUpdate: false, positionIterations: 8, constraintIterations: 12 } } });
    }

    preload() {
        for (const [key, url] of Object.entries(IMAGES)) this.load.image(key, url);
    }

    /** run: VerticalDrop.newRun() で決めた、今回の内容 */
    create({ host, run }) {
        this.run = run;
        const rnd = new Random(run.seed);
        for (let i = 0; i < 20; i++) rnd.next(); // 近い種どうしでも、最初から違う値になるように
        this.matter.world.setGravity(0, PHYSICS.gravity);
        const { jumps, touch } = run.config;
        this.plan = planJump(jumps[Math.floor(rnd.next() * jumps.length)], touch + rnd.between(-120, 120), FEET);
        this.stage = new Stage(this);
        this.hero = new Ragdoll(this, START_X, START_Y - FEET, rnd, run.character);
        this.hero.time = rnd.between(0, 4000); // 手足の振り始めを毎回変える
        this.hero.keepHead = run.config.keepHead;
        this.gore = new Gore(this, this.stage);
        this.sfx = new Sound(this.sound);
        this.revealed = false;
        this.torn = 0; // 体が外れた回数
        this.tearWait = 0;
        this.phase = 'wait'; // wait → fall → landed（ゴール）または hang（トゲに刺さった）
        this.clock = 0;
        this.rest = 0;
        this.hits = 0;
        this.points = 0;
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
        this.scene.launch('UIScene', { host, run, game: this });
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
        this.hero.render(t);
        this.gore.render();
        this.follow(delta);
        this.stage.render(this.camY - this.viewHeight / 2, this.camY + this.viewHeight / 2);
    }

    step() {
        const { hero, stage } = this;
        this.clock += PHYSICS.step;
        if (this.phase === 'wait') {
            if (this.clock > HOLD) this.jump();
            else hero.crouch(Math.max(0, 1 - (HOLD - this.clock) / CROUCH));
        }
        stage.activate(hero.y - ACTIVE[0], hero.y + ACTIVE[1]);
        hero.discard(hero.y - ACTIVE[0] + 50, Math.min(hero.y + ACTIVE[1] - 50, FLOOR_Y - 100));
        hero.beforeStep(this.phase === 'landed' || (this.phase === 'hang' && this.clock > this.endedAt + HANG.struggle));
        this.matter.world.step(PHYSICS.step);
        hero.afterStep();
        this.gore.step(PHYSICS.step);
        this.tearWait -= PHYSICS.step;
        if (this.phase === 'fall') {
            this.glide();
            this.points = Math.max(this.points, pointsAt(hero.y)); // 跳ね上がっても減らさない
            if (hero.falling) this.freeStuck();
            this.approachEnd();
        } else if (this.ended && !this.revealed && this.clock > this.endedAt + (this.phase === 'hang' ? HANG.reveal : HANG.goal)) {
            this.revealed = true;
            this.scene.get('UIScene').reveal();
        }
    }

    jump() {
        this.phase = 'fall';
        this.air = 0; // 跳んでからの step 数
        this.stage.leaveStart();
        this.hero.jump(this.plan.at(1) - this.plan.at(0), -this.plan.lift);
        this.sfx.play('jump');
    }

    /** 最初に触れるまでは、決めておいた軌道に沿わせる */
    glide() {
        const { hero, plan } = this;
        const { velocity } = hero.parts.torso.body;
        if (!hero.falling) {
            if (velocity.y > 2) {
                hero.panic();
                this.sfx.play('fall');
            } else hero.leap(this.air);
        }
        if (this.hits) {
            hero.push((this.drift - velocity.x) * 0.12, 0);
            return;
        }
        const t = ++this.air;
        hero.push((plan.at(t + 1) - plan.at(t) + (plan.at(t) - hero.x) * 0.06 - velocity.x) * 0.3, 0);
    }

    get ended() {
        return this.phase === 'hang' || this.phase === 'landed';
    }

    /**
     * 跳ね返ったときに、反対の壁までの横の速さを決める。終わる深さの直後に着くよう、勢いを強めたり弱めたりしておく。
     * 途中で向きを変えないので、引っぱられているようには見えない
     */
    rebound(dir) {
        const { hero, stage, run: { config: { end } } } = this;
        const goal = (end ?? FLOOR_Y) + 90;
        const steps = Math.max(1, (goal - hero.y) / (PHYSICS.maxFall * 0.94)); // 当たった直後は落ちるのが少し遅い
        const reach = SPIKE.length + 22;
        const across = Math.max(30, dir > 0 ? stage.edgeAt(1, goal) - reach - hero.x : hero.x - stage.edgeAt(-1, goal) - reach);
        // 遅すぎるなら、壁の間を何度か往復する速さにする
        const trips = Math.max(1, Math.ceil((2.4 * steps) / across));
        this.drift = dir * Math.min(6.5, (across * trips) / steps);
    }

    /** 終わる深さの範囲を抜けそうなときの保険。進んでいる側のトゲに刺す */
    approachEnd() {
        const { hero, stage, run: { config: { end } } } = this;
        if (end && hero.y > end + END_WINDOW - 100) this.impale(stage.nearestRod(hero.x, hero.y + 40, Math.sign(this.drift)));
    }

    /** トゲに刺さって終わる（UR 以外） */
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

    /** 落下の先が見えるよう、キャラクターを画面の上寄りに置く */
    follow(delta) {
        const target = Math.min(this.hero.parts.torso.view.y + this.viewHeight * 0.14, FLOOR_Y + 110 - this.viewHeight / 2);
        this.camY += (target - this.camY) * (1 - 0.86 ** (delta / PHYSICS.step));
        this.cameras.main.centerOn(WIDTH / 2, this.camY);
    }

    onContact(pairs) {
        for (const { bodyA, bodyB, collision } of pairs) {
            const [me, other] = bodyA.plugin?.part ? [bodyA, bodyB] : [bodyB, bodyA];
            const part = me.plugin?.part;
            if (!part || this.phase === 'wait') continue;
            if (part.loose) {
                this.onLoose(part, me, other);
                continue;
            }
            if (this.phase !== 'fall') continue;
            if (other.label === 'floor') {
                this.land();
                return;
            }
            if (other.label !== 'spike' || part.cooldown > 0) continue;
            const speed = Math.hypot(me.velocity.x, me.velocity.y);
            if (speed < 2.5) continue;
            for (const p of this.hero.list) p.cooldown = Math.max(p.cooldown, p === part ? 450 : 130);
            this.hits++;
            // 障害物から離れる向きへ弾く
            const nx = Math.sign(me.position.x - other.position.x) || 1;
            const power = Math.min(1, 0.35 + speed / 18);
            // 終わる深さの少し手前からは、当たったら刺さる。体がいる高さの、当たった側のトゲを選ぶ
            if (this.run.config.end && this.hero.y > this.run.config.end - 150) {
                this.impale(this.stage.nearestRod(this.hero.x, this.hero.y + 40, -nx));
                return;
            }
            this.hero.hit(part, nx, power);
            this.rebound(nx);
            this.impact(part, other, power);
        }
    }

    /** 当たったときの演出と、体の分離 */
    impact(part, spike, power) {
        const { hero, gore, sfx } = this;
        const { x, y } = part.body.position;
        this.stage.stain(spike);
        gore.splash(x, y, Math.round(8 + power * 12), part.body.velocity, 3 + power * 2.5);
        const { tears, end } = this.run.config;
        const depth = Math.max(0, (hero.y - BREAK.from) / ((end ?? FLOOR_Y) - BREAK.from));
        const allowed = this.tearWait <= 0 && this.torn < Math.ceil(tears * depth);
        const torn = hero.wear(part, power, allowed);
        if (torn) this.tear(torn);
        else sfx.play('hit', power);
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

    /** 外れたパーツが、トゲや床に当たったとき */
    onLoose(part, body, other) {
        const speed = Math.hypot(body.velocity.x, body.velocity.y);
        if (part.cooldown > 0 || speed < 3) return;
        part.cooldown = 350;
        this.gore.splash(body.position.x, body.position.y, 5, { x: body.velocity.x * 0.5, y: 0 }, 3);
        if (other.label === 'spike') this.stage.stain(other);
        if (Math.abs(body.position.y - this.camY) < this.viewHeight / 2) this.sfx.play('plop');
    }

    land() {
        this.phase = 'landed';
        this.points = pointsAt(FLOOR_Y) + POINTS.goal;
        this.endedAt = this.clock;
        const { hero, gore } = this;
        hero.setFace('dead', 900);
        gore.puff(hero.x, FLOOR_Y);
        gore.splash(hero.x, FLOOR_Y - 12, 60, { x: 0, y: 0 }, 9);
        this.sfx.play('land');
        this.sfx.play('goal');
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
