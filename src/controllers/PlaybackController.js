import gsap from 'gsap';
import { RARITIES, REWARDS, PLAYBACK } from '../config/gameConfig.js';

/**
 * 再生制御（START / PAUSE / RESUME / REPLAY / SKIP / レアリティ選択）。
 * 操作パネルなどの UI はこのクラスのメソッドを呼ぶだけで、ゲーム内部には触れない。
 *
 * state: 'loading' | 'idle' | 'playing' | 'paused' | 'finished'
 */
export default class PlaybackController {
    constructor({ game, hud, result, stage, scenarios, rarity, durationScale = PLAYBACK.durationScale }) {
        this.game = game;
        this.hud = hud;
        this.result = result;
        this.stageEl = stage;
        this.scenarios = scenarios;
        this.durationScale = durationScale;
        this.rarity = RARITIES[rarity] && scenarios[rarity] ? rarity : 'SSR';
        this.current = null; // 再生中のシナリオ
        this.state = 'loading';
        this.listeners = new Set();

        game.events.once('boot-complete', () => this.setState('idle'));
        game.events.on('playback-complete', () => this.setState('finished'));
        result.onReplay = () => this.replay();
    }

    onChange(fn) {
        this.listeners.add(fn);
        fn(this);
        return () => this.listeners.delete(fn);
    }

    setState(state) {
        this.state = state;
        this.stageEl.dataset.state = state;
        this.listeners.forEach((fn) => fn(this));
    }

    get scene() {
        return this.game.scene.getScene('GameScene');
    }

    /** 選択中ランクの演出シナリオ */
    get scenario() {
        return this.scenarios[this.rarity];
    }

    /** 景品（シナリオの reward を優先し、足りない項目は REWARDS で補う） */
    resolveReward(scenario, rarity) {
        return { ...(REWARDS[rarity] ?? {}), ...(scenario.reward ?? {}), rarity };
    }

    timeOf(action, scenario = this.current ?? this.scenario) {
        const e = scenario.timeline.find((ev) => ev.action === action);
        return e ? e.time * this.durationScale : null;
    }

    // -----------------------------------------------------------------------

    /**
     * @param {number} from    開始時刻(ms)
     * @param {string} rarity  再生するランク（省略時は選択中のランク）
     */
    play(from = 0, rarity = this.rarity) {
        if (this.state === 'loading') return;
        this.beforePlay?.(); // 保留中の画面サイズ変更を反映
        if (this.game.scene.isPaused('GameScene')) this.game.scene.resume('GameScene');
        gsap.globalTimeline.resume();
        this.stageEl.classList.remove('is-paused');
        this.hud.reset();
        this.result.reset();

        this.current = this.scenarios[rarity];
        this.currentRarity = rarity;
        this.scene.scene.restart({
            mode: 'play',
            scenario: this.current,
            durationScale: this.durationScale,
            reward: this.resolveReward(this.current, rarity),
            rarity: RARITIES[rarity],
            from,
        });
        this.setState('playing');
    }

    start() {
        if (this.state === 'idle' || this.state === 'finished') this.play(0);
    }

    pause() {
        if (this.state !== 'playing') return;
        this.game.scene.pause('GameScene');
        gsap.globalTimeline.pause();
        this.stageEl.classList.add('is-paused');
        this.setState('paused');
    }

    resume() {
        if (this.state !== 'paused') return;
        this.game.scene.resume('GameScene');
        gsap.globalTimeline.resume();
        this.stageEl.classList.remove('is-paused');
        this.setState('playing');
    }

    togglePause() {
        if (this.state === 'playing') this.pause();
        else if (this.state === 'paused') this.resume();
    }

    replay() {
        if (this.state !== 'loading') this.play(0);
    }

    /** 景品表示までスキップ（再生中のシナリオのまま） */
    skip() {
        if (!this.canSkip) return;
        this.play(this.timeOf('reward_reveal') ?? 0, this.currentRarity);
    }

    get canSkip() {
        if (this.state !== 'playing' && this.state !== 'paused') return false;
        const at = this.timeOf('reward_reveal');
        const elapsed = this.scene?.timeline?.elapsed ?? 0;
        return at !== null && elapsed < at;
    }

    /** 次回の再生から反映 */
    setRarity(rarity) {
        if (!RARITIES[rarity]) return;
        this.rarity = rarity;
        this.listeners.forEach((fn) => fn(this));
    }
}
