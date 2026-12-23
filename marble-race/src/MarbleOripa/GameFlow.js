import BonusPoints from './bonus/BonusPoints.js';
import BreakableWalls from './breakable/BreakableWalls.js';
import MarbleManager from './physics/MarbleManager.js';
import ObstacleManager from './physics/ObstacleManager.js';
import PhysicsManager, { STEP } from './physics/PhysicsManager.js';
import TrackDrive from './physics/TrackDrive.js';
import Random from './Random.js';
import GameRules from './rules/GameRules.js';
import SpiralTrack from './track/SpiralTrack.js';
import TrackPhysics from './track/TrackPhysics.js';

/**
 * 1 回分の物理演算と進行。画面がなくても動く。
 * intro（待機）→ roll（コース進行）→ goal（後続も次々ゴール）→ result（結果公開）
 *
 * 起きたことは events にたまり、描画側が takeEvents() で受け取る:
 *   contact（衝突） / spawn（投入） / split（分裂した玉） / crash（ブロックに衝突して消滅） / bonus（増殖） / arrive（ゴール）
 */
export default class GameFlow {
    constructor(config, seed) {
        this.flow = config.flowConfig;
        const rnd = new Random(seed);
        this.rnd = rnd;
        this.events = [];
        const emit = (event) => this.events.push(event);
        this.emit = emit;

        this.track = new SpiralTrack(config.trackConfig);
        this.gateT = MarbleManager.gateAngle(this.track, config.marbleConfig);
        this.physics = new PhysicsManager();
        this.walls = new TrackPhysics(this.physics, this.track, this.gateT);
        this.obstacles = new ObstacleManager(this.physics, config.obstacleConfig, this.track);
        this.breakables = new BreakableWalls(this.physics, config.breakableConfig, this.track);
        this.bonuses = new BonusPoints(this.physics, config.bonusConfig, this.track);
        this.marbles = new MarbleManager(this.physics, config, this.track, rnd, {
            isFree: (x, y, r) => this.isFree(x, y, r),
            // 増えた玉を、まだ壊れていない壁の向こうへ置かない
            limitAfter: (t) => this.breakables.nextAfter(t) - (config.marbleConfig.radius + 6) / this.track.centerRadius(t),
        });
        this.drive = new TrackDrive(config, this.track, this.marbles, rnd);
        this.marbles.onSplit = (marble) => {
            this.drive.release(marble, rnd.between(0.7, 1.7), rnd.between(-1.6, 1.6));
            emit({ type: 'split', marble });
        };
        this.rules = new GameRules({ marbles: this.marbles, walls: this.breakables, bonuses: this.bonuses, emit });

        this.phase = 'intro';
        this.time = 0; // 今の段階に入ってからのミリ秒
        this.rest = 0;
        this.alpha = 0; // 次の計算までの進み具合（描画の補間用）
        this.goals = 0; // ゴールした玉の数
        this.onPhase = () => {};
    }

    isFree(x, y, r) {
        const far = (o, reach) => Math.hypot(o.x - x, o.y - y) > r + reach;
        return this.obstacles.items.every((i) => far(i, (i.spec.size ?? i.spec.length / 2) + 1)) && this.breakables.blocks.every((b) => far(b, Math.hypot(b.width, b.depth) / 2));
    }

    /** 実時間を渡して進める */
    advance(ms) {
        this.rest += Math.min(ms, 60); // 別タブから戻ったときに一気に進めない
        while (this.rest >= STEP) {
            this.rest -= STEP;
            this.step();
        }
        this.alpha = this.rest / STEP;
    }

    takeEvents() {
        const list = this.events;
        this.events = [];
        return list;
    }

    step() {
        this.time += STEP;
        this.marbles.beforeStep();
        const playing = this.phase === 'roll' || this.phase === 'goal';
        if (this.phase === 'roll') {
            const marble = this.marbles.updateSpawn();
            if (marble) {
                this.drive.release(marble);
                this.emit({ type: 'spawn', marble });
            }
        }
        this.obstacles.step(STEP / 1000, this.drive.isJammed());
        if (playing) this.drive.step();
        this.physics.step();

        const contacts = this.physics.takeContacts();
        for (const contact of contacts) this.emit({ type: 'contact', ...contact });
        if (playing) this.rules.process(contacts);
        this.marbles.afterStep();
        if (playing) this.collect();
        this.next();
    }

    /** ゴールに入った玉を回収する */
    collect() {
        for (const marble of this.marbles.arrived()) {
            this.marbles.remove(marble);
            this.goals++;
            this.emit({ type: 'arrive', marble });
        }
    }

    next() {
        if (this.phase === 'intro' && this.time >= this.flow.introMs) {
            this.walls.openGate();
            this.marbles.marbles.forEach((m) => this.drive.release(m));
            this.enter('roll');
        } else if (this.phase === 'roll' && this.goals > 0) {
            this.enter('goal');
        } else if (this.phase === 'goal' && this.time >= this.flow.goalMs) {
            this.enter('result');
        }
    }

    enter(phase) {
        this.phase = phase;
        this.time = 0;
        this.onPhase(phase);
    }

    destroy() {
        this.physics.destroy();
    }
}
