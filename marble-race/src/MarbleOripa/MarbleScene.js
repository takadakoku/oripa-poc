import Phaser from 'phaser';
import { paintCommon } from './assets/textures.js';
import BonusRenderer from './bonus/BonusRenderer.js';
import BreakableRenderer from './breakable/BreakableRenderer.js';
import CollisionEffect from './effects/CollisionEffect.js';
import DebrisEffect from './effects/DebrisEffect.js';
import ParticleEffect from './effects/ParticleEffect.js';
import FieldRenderer from './field/FieldRenderer.js';
import MarbleRenderer from './field/MarbleRenderer.js';
import GameFlow from './GameFlow.js';
import GoalManager from './goal/GoalManager.js';
import CountDisplay from './result/CountDisplay.js';
import ResultManager from './result/ResultManager.js';
import ObstacleRenderer from './track/ObstacleRenderer.js';
import TrackRenderer from './track/TrackRenderer.js';

const VIEW = 400; // 円形フィールドがちょうど収まる幅と高さ
const DEPTH = { under: 1, marble: 2, effect: 5, result: 10 };

/** 進行（GameFlow）に合わせて、描画・演出・カメラを動かす */
export default class MarbleScene extends Phaser.Scene {
    constructor() {
        super('MarbleScene');
    }

    /** run: MarbleGame.newRun() で決めた今回の内容 */
    create({ host, run }) {
        this.host = host;
        this.run = run;
        const { config, seed } = run;
        const { fieldRadius, goalRadius } = config.trackConfig;
        this.flow = new GameFlow(config, seed);
        this.intensity = 0;
        this.clock = 0;
        this.arrived = false;
        this.flashed = false;
        const onSound = (name, detail) => host.notify('onSound', name, detail);
        this.playSound = onSound;

        if (run.repaint) this.textures.getTextureKeys().filter((key) => key.startsWith('mg-')).forEach((key) => this.textures.remove(key));
        paintCommon(this, config.marbleConfig);
        this.field = new FieldRenderer(this, config.trackConfig);
        this.track = new TrackRenderer(this, this.flow.track, this.flow.gateT, fieldRadius);
        this.obstacles = new ObstacleRenderer(this, this.flow.obstacles.items);
        this.obstacles.views.forEach((o) => o.setDepth(DEPTH.under));
        this.marbles = new MarbleRenderer(this, this.flow.marbles, DEPTH.marble);
        this.walls = new BreakableRenderer(this, this.flow.breakables.blocks, DEPTH.under);
        this.particles = new ParticleEffect(this, DEPTH.effect);
        this.debris = new DebrisEffect(this, DEPTH.effect);
        this.bonuses = new BonusRenderer(this, this.flow.bonuses.points, this.particles, DEPTH);
        this.goal = new GoalManager(this, goalRadius, this.particles, DEPTH);
        this.collisions = new CollisionEffect(this, { particles: this.particles, debris: this.debris, field: this.field, obstacles: this.obstacles, walls: this.walls, onSound, config });
        this.counter = new CountDisplay(this, DEPTH.effect);
        this.result = new ResultManager(this, run, this.particles, DEPTH.result);
        this.extensions = run.extensions.map((Extension) => new Extension({ scene: this, config, flow: this.flow, particles: this.particles, onSound, depth: DEPTH }));

        // フィールド → コース → ゴールと障害物 → ビー玉 の順に現れる
        this.marbles.setVisible(0);
        const fade = (target, delay) => this.tweens.addCounter({ from: 0, to: 1, duration: 550, delay, onUpdate: (t) => target.setVisible(t.getValue()) });
        fade(this.field, 0);
        fade(this.track, 300);
        fade(this.goal, 600);
        fade(this.obstacles, 700);
        fade(this.walls, 800);
        fade(this.bonuses, 900);
        fade(this.marbles, 950);
        fade(this.counter, 950);

        this.flow.onPhase = (phase) => this.onPhase(phase);
        this.events.once('shutdown', () => this.flow.destroy());
    }

    onPhase(phase) {
        if (phase === 'roll') {
            this.track.openGate();
            this.playSound('start');
        }
        if (phase === 'result') {
            const { rarity, card } = this.run;
            this.tweens.add({ targets: this.counter.text, alpha: 0, duration: 300 });
            this.result.play(() => {
                this.playSound('reveal', { rarity });
                this.host.notify('onReveal', { rarity, card });
            }, () => this.host.notify('onFinish', { rarity, card }));
        }
    }

    update(_, delta) {
        const { flow } = this;
        const ms = Math.min(delta, 60);
        this.clock += ms;
        flow.advance(ms);

        // 残り 2 割から、ゴールに近づくほど盛り上げる。公開後は落ち着かせる
        const near = Phaser.Math.Clamp(((flow.marbles.leader()?.progress ?? 0) - 0.8) / 0.17, 0, 1);
        const target = { result: 0, goal: 1 }[flow.phase] ?? near;
        this.intensity += (target - this.intensity) * (1 - Math.exp(-ms / 500));

        this.handleEvents(flow.takeEvents(), ms);
        this.field.update(this.clock, ms, this.intensity);
        this.track.update(this.clock, this.intensity);
        this.obstacles.update(flow.alpha);
        this.bonuses.update(this.clock);
        this.debris.update(ms);
        this.goal.update(this.clock, this.intensity);
        this.marbles.update(flow.alpha, this.intensity);
        if (flow.phase === 'goal' && !this.flashed && flow.time > flow.flow.goalMs - 450) {
            this.flashed = true;
            this.goal.flash();
        }
        this.extensions.forEach((e) => e.update?.(ms));

        // ゴールは中央にあるので、中心のまま寄る
        const { width, height } = this.scale;
        const base = Math.min(width, height) / VIEW;
        this.cameras.main.setZoom(base * (1 + this.intensity * 0.4)).centerOn(0, 0);
        this.counter.update(flow.marbles.count, base);
    }

    /** 物理とルールの側で起きたことを、見た目と音に変える */
    handleEvents(events, ms) {
        const { flow } = this;
        const playing = flow.phase === 'roll' || flow.phase === 'goal';
        this.collisions.update(playing ? events.filter((e) => e.type === 'contact') : [], ms, this.intensity);
        for (const e of events) {
            if (e.type === 'spawn') {
                this.particles.ring(e.marble.body.position.x, e.marble.body.position.y, 20, 300, { tint: 0xffd34d });
                this.playSound('spawn');
            } else if (e.type === 'crash') {
                this.collisions.crash(e);
            } else if (e.type === 'bonus') {
                this.bonuses.take(e);
                this.playSound('bonus', { value: e.bonus.value, before: e.before, after: e.after });
            } else if (e.type === 'split') {
                const { x, y } = e.marble.body.position;
                this.particles.spark(x, y, 2);
                this.field.lightAt(x, y, 22, 0.7);
            } else if (e.type === 'arrive') {
                this.goal.absorb(e.marble, !this.arrived);
                if (!this.arrived) this.playSound('goal');
                this.arrived = true;
            }
        }
        // 先頭の玉の足元のタイルを光らせる
        const leader = flow.marbles.leader();
        if (playing && leader) this.field.lightAt(leader.body.position.x, leader.body.position.y, 19, 0.35);
    }
}
