import { BASE_WIDTH, RENDER_SCALE, VIEW, applyViewHeight, computeViewHeight } from '../config/gameConfig.js';
import { regenerateViewTextures } from '../graphics/ProceduralTextures.js';

/**
 * ゲーム画面の大きさを、表示できる領域に合わせて決める。
 *
 * - スマホ（縦長）：横幅いっぱいに広げ、ゲームの論理的な高さを端末の縦横比に合わせる
 * - PC（横長）    ：スマホ相当（390×844）の画面を中央に表示
 *
 * 画面回転などで高さが変わった場合、再生中は表示の拡大縮小だけで済ませ、
 * 次の再生（または待機中ならすぐ）に新しい高さで作り直す。
 */
export default class StageLayout {
    constructor({ area, stage }) {
        this.area = area;
        this.stage = stage;
        this.game = null;
        this.pendingHeight = null;
        this.canRebuild = () => true;
        this.onRebuild = null;

        applyViewHeight(this.measureHeight());
        this.fit();

        let timer = 0;
        const onResize = () => {
            clearTimeout(timer);
            timer = setTimeout(() => this.handleResize(), 120);
        };
        window.addEventListener('resize', onResize);
        window.addEventListener('orientationchange', onResize);
    }

    /** Phaser のゲームを生成した後に呼ぶ */
    attach(game) {
        this.game = game;
    }

    measureHeight() {
        const r = this.area.getBoundingClientRect();
        return computeViewHeight(r.width, r.height);
    }

    /** 現在の論理サイズ（390 × VIEW.height）を、領域に収まる最大サイズで表示する */
    fit() {
        const r = this.area.getBoundingClientRect();
        const scale = Math.min(r.width / BASE_WIDTH, r.height / VIEW.height);
        this.stage.style.width = `${Math.round(BASE_WIDTH * scale)}px`;
        this.stage.style.height = `${Math.round(VIEW.height * scale)}px`;
        this.game?.scale.refresh();
    }

    handleResize() {
        const h = this.measureHeight();
        if (Math.abs(h - VIEW.height) >= 2) {
            if (this.canRebuild()) this.rebuild(h);
            else this.pendingHeight = h;
        }
        this.fit();
    }

    /** 保留中の高さ変更があれば反映する（再生開始の直前に呼ぶ） */
    applyPending() {
        if (this.pendingHeight == null) return false;
        const h = this.pendingHeight;
        this.pendingHeight = null;
        this.rebuild(h);
        return true;
    }

    rebuild(h) {
        applyViewHeight(h);
        this.fit();
        if (!this.game) return;
        this.game.scale.setGameSize(BASE_WIDTH * RENDER_SCALE, h * RENDER_SCALE);
        const scene = this.game.scene.getScene('GameScene');
        if (scene?.sys.settings.active) regenerateViewTextures(scene);
        this.onRebuild?.(h);
    }
}
