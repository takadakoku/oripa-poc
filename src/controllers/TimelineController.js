/**
 * シナリオのタイムラインを時間どおりに再生する。
 *
 * - 経過時間はシーンの update から渡される delta で進める（シーンを止めれば自動的に一時停止する）
 * - 各イベントの処理は登録されたアクションハンドラを呼び出すだけで、演出の中身は知らない
 * - seek 開始時、指定時刻より前のイベントのうち「状態を作るもの」はハンドラを instant モードで実行する
 */
export default class TimelineController {
    /**
     * @param {object} options
     * @param {Record<string, Function>} options.actions  action 名 → (params, ctx) => void
     * @param {string[]} [options.persistentActions]       seek 時に即時適用するアクション
     * @param {Function} [options.onComplete]
     */
    constructor({ actions, persistentActions = [], onComplete } = {}) {
        this.actions = actions ?? {};
        this.persistent = new Set(persistentActions);
        this.onComplete = onComplete;
        this.reset();
    }

    reset() {
        this.events = [];
        this.cursor = 0;
        this.elapsed = 0;
        this.duration = 0;
        this.playing = false;
        this.paused = false;
        this.completed = false;
    }

    /**
     * @param {object} scenario
     * @param {object} [options] { durationScale }
     */
    load(scenario, { durationScale = 1 } = {}) {
        this.reset();
        this.scenario = scenario;
        this.scale = durationScale;
        this.events = scenario.timeline
            .map((e, index) => ({ ...e, index, at: e.time * durationScale }))
            .sort((a, b) => a.at - b.at || a.index - b.index);
        const last = this.events.at(-1)?.at ?? 0;
        this.duration = Math.max(last, (scenario.duration ?? 0) * durationScale);
        return this;
    }

    /** 指定アクションの（倍率適用後の）時刻 */
    timeOf(action) {
        return this.events.find((e) => e.action === action)?.at ?? null;
    }

    /** from(ms) から再生を開始 */
    start(from = 0) {
        this.cursor = 0;
        this.elapsed = from;
        this.playing = true;
        this.paused = false;
        this.completed = false;

        if (from > 0) {
            while (this.cursor < this.events.length && this.events[this.cursor].at < from) {
                const e = this.events[this.cursor];
                if (this.persistent.has(e.action)) this.run(e, true);
                this.cursor++;
            }
        }
        this.flush();
    }

    pause() {
        this.paused = true;
    }

    resume() {
        this.paused = false;
    }

    stop() {
        this.playing = false;
    }

    update(deltaMs) {
        if (!this.playing || this.paused) return;
        this.elapsed += deltaMs;
        this.flush();
    }

    flush() {
        while (this.cursor < this.events.length && this.events[this.cursor].at <= this.elapsed) {
            this.run(this.events[this.cursor], false);
            this.cursor++;
        }
        if (!this.completed && this.cursor >= this.events.length && this.elapsed >= this.duration) {
            this.completed = true;
            this.playing = false;
            this.onComplete?.();
        }
    }

    run(event, instant) {
        const handler = this.actions[event.action];
        if (!handler) {
            console.warn(`[Timeline] 未定義のアクション: ${event.action}`);
            return;
        }
        handler(event.params ?? {}, { instant, time: event.at, timeline: this });
    }

    get progress() {
        return this.duration ? Math.min(1, this.elapsed / this.duration) : 0;
    }
}
