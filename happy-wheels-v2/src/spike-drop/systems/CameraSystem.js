import { CAMERA, STAGE, VIEW } from '../config/gameConfig.js';

/** 画面の大きさ(px)から、ステージの左右のトゲが必ず収まる拡大率と、見える範囲(論理座標)を求める */
export function fitView({ width, height }) {
    const zoom = Math.min(width / STAGE.width, height / VIEW.minHeight);
    return { zoom, width: width / zoom, height: height / zoom };
}

/** 縦方向だけキャラクターを追う。横はステージの中央に固定して、左右のトゲを常に見せる */
export default class CameraSystem {
    constructor(scene, floorY, settings) {
        this.scene = scene;
        this.camera = scene.cameras.main;
        this.floorY = floorY;
        this.settings = settings;
        this.punchTime = 0;
        this.focusZoom = 1;
        this.zoomNow = 1;
        this.resize();
        this.y = 0;
    }

    resize() {
        this.view = fitView(this.scene.scale);
    }

    get bottomY() {
        return this.floorY + CAMERA.floorMargin - this.view.height / 2;
    }

    targetY(heroY) {
        return Math.min(heroY + (0.5 - CAMERA.heroAt) * this.view.height, this.bottomY);
    }

    snap(heroY) {
        this.y = this.targetY(heroY);
        this.apply();
    }

    /** 着地後の構図へすぐに切り替える（スキップ用） */
    snapToFloor() {
        this.y = this.bottomY;
        this.punchTime = 0;
        this.apply();
    }

    update(heroY, delta) {
        const k = 1 - (1 - CAMERA.follow) ** (delta / (1000 / 60));
        this.y += (this.targetY(heroY) - this.y) * k;
        this.punchTime = Math.max(0, this.punchTime - delta);
        this.zoomNow += (this.focusZoom - this.zoomNow) * k * 0.3;
        this.apply();
    }

    /** 引っかかったキャラクターに少し寄る */
    focus(zoom) {
        this.focusZoom = zoom;
    }

    punch(ms = 220) {
        this.punchTime = this.punchLength = ms;
    }

    shake(duration, intensity) {
        this.camera.shake(duration, intensity * this.settings.shake, true);
    }

    apply() {
        const t = this.punchTime > 0 ? this.punchTime / this.punchLength : 0;
        this.camera.setZoom(this.view.zoom * this.zoomNow * (1 + (this.settings.punch - 1) * t));
        this.camera.centerOn(STAGE.width / 2, this.y);
    }

    /** 今見えている上下の範囲 */
    get range() {
        return { top: this.y - this.view.height / 2, bottom: this.y + this.view.height / 2 };
    }
}
