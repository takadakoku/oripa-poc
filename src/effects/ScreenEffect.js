import { BASE_WIDTH, VIEW, LAYER, RENDER_SCALE } from '../config/gameConfig.js';

/**
 * 画面全体の演出（フェード・ズーム・揺れ・フラッシュ・ヒットストップ）。
 * カメラ効果は Phaser のカメラ機能をそのまま使う。
 */
export default class ScreenEffect {
    constructor(scene) {
        this.scene = scene;
        this.cam = scene.cameras.main;
        this.cam.setSize(scene.scale.width, scene.scale.height);
        this.cam.setZoom(RENDER_SCALE);
        this.cam.centerOn(BASE_WIDTH / 2, VIEW.height / 2);
        this.cam.setBackgroundColor('#000000');

        // 黒幕（カメラが揺れても隙間が出ないよう大きめにとる）
        this.curtain = scene.add.rectangle(BASE_WIDTH / 2, VIEW.height / 2, BASE_WIDTH * 3, VIEW.height * 3, 0x000000)
            .setDepth(LAYER.overlay);
        this.curtain.alpha = 1;
    }

    fadeIn(duration = 900) {
        this.scene.tweens.killTweensOf(this.curtain);
        this.scene.tweens.add({ targets: this.curtain, alpha: 0, duration, ease: 'Sine.easeOut' });
    }

    fadeToBlack(duration = 600) {
        this.scene.tweens.killTweensOf(this.curtain);
        this.scene.tweens.add({ targets: this.curtain, alpha: 1, duration, ease: 'Sine.easeIn' });
    }

    setBlack(black) {
        this.scene.tweens.killTweensOf(this.curtain);
        this.curtain.alpha = black ? 1 : 0;
    }

    shake(duration = 120, intensity = 0.006) {
        // 進行中の揺れより強いときだけ上書き
        const s = this.cam.shakeEffect;
        if (s.isRunning && s.intensity.x > intensity) return;
        this.cam.shake(duration, intensity, true);
    }

    flash(duration = 200, color = 0xffffff) {
        const r = (color >> 16) & 255;
        const g = (color >> 8) & 255;
        const b = color & 255;
        this.cam.flash(duration, r, g, b, true);
    }

    /** k: 1 = 等倍 */
    zoom(k, duration = 500, ease = 'Cubic.easeInOut') {
        this.cam.zoomTo(RENDER_SCALE * k, duration, ease, true);
    }

    pan(x, y, duration = 500, ease = 'Cubic.easeInOut') {
        this.cam.pan(x, y, duration, ease, true);
    }

    setZoomInstant(k) {
        this.cam.setZoom(RENDER_SCALE * k);
    }

    /** ヒットストップ／スローモーション：ワールドの時間倍率を一時的に下げる */
    slowMotion(scale = 0.2, hold = 300, recover = 300) {
        const scene = this.scene;
        scene.tweens.killTweensOf(scene.world);
        scene.world.timeScale = scale;
        scene.tweens.add({
            targets: scene.world,
            timeScale: 1,
            delay: hold,
            duration: recover,
            ease: 'Quad.easeIn',
        });
    }
}
