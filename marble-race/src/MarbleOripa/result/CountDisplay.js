/** コース上のビー玉の数を、縦長の画面では円の上、横長の画面では左上に出す */
export default class CountDisplay {
    constructor(scene, depth) {
        this.scene = scene;
        this.text = scene.add.text(0, 0, '', { fontFamily: 'sans-serif', fontStyle: '900', fontSize: 22, color: '#ffffff' }).setResolution(4).setDepth(depth).setAlpha(0);
        this.shown = -1;
    }

    setVisible(v) {
        this.text.setAlpha(v);
    }

    /** カメラが寄っても、画面上の大きさと位置を保つ。base: 寄っていないときの拡大率 */
    update(count, base) {
        const { width, height } = this.scene.scale;
        const { zoom } = this.scene.cameras.main;
        const k = base / zoom;
        if (count !== this.shown) {
            this.shown = count;
            this.text.setText(`ビー玉 ${count}`);
        }
        const w = width / base / 2;
        const h = height / base / 2;
        if (height > width * 1.2) this.text.setOrigin(0.5, 0.5).setPosition(0, -Math.min(h - 24, 300) * k);
        else this.text.setOrigin(0, 0).setPosition((-w + 16) * k, (-h + 14) * k);
        this.text.setScale(k);
    }
}
