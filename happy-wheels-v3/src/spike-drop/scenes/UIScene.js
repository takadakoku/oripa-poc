import Phaser from 'phaser';
import { CHARACTERS } from '../config/characterConfig.js';
import { BUST, bustKey, iconKey } from '../graphics/characterArt.js';
import { UI } from '../graphics/uiArt.js';
import { labelStyle, titleStyle } from '../systems/AnimationSystem.js';
import { fitView } from '../systems/CameraSystem.js';

/**
 * 画面の操作部。いちばん手前に常に出ていて、SpikeDropGame（host）の状態に合わせて中身を作り直す。
 * 座標は画面中央が原点で、GameScene・ResultScene と同じ拡大率を使う。
 */
export default class UIScene extends Phaser.Scene {
    constructor() {
        super('UIScene');
    }

    create({ host }) {
        this.host = host;
        this.shown = null;
        const onResize = () => this.build(this.wanted(), false);
        this.scale.on('resize', onResize);
        this.events.once('shutdown', () => this.scale.off('resize', onResize));
    }

    /** 今の状態で出すべき画面 */
    wanted() {
        const { state, pending, paused } = this.host;
        if (state.is('READY')) return pending ? 'none' : 'menu';
        if (state.is('CARD_REVEAL')) return 'reveal';
        if (state.is('FINISHED')) return 'end';
        return paused ? 'pause' : 'hud';
    }

    update(time) {
        const wanted = this.wanted();
        if (wanted !== this.shown) this.build(wanted, true);
        if (this.timer) {
            const { scene, state } = this.host;
            if (state.is('START')) this.timer.setText('0.00');
            else if (scene?.falling) this.timer.setText((scene.clock.elapsed / 1000).toFixed(2));
        }
        // 0.2 秒で赤くなり、1 秒かけて引く
        const beat = (time % 1200) / 1200;
        this.vignette?.setAlpha(this.host.state.is('STRUGGLING') ? (beat < 0.17 ? beat / 0.17 : (1 - beat) / 0.83) * 0.8 : 0);
    }

    build(name, animate) {
        const from = this.shown;
        this.shown = name;
        this.timer = this.vignette = null;
        this.tweens.killAll();
        this.children.removeAll(true);
        this.view = fitView(this.scale);
        this.cameras.main.setZoom(this.view.zoom).centerOn(0, 0);
        this.animate = animate;
        this[name]?.(this.view.width, this.view.height);
        if (animate && from === 'menu') this.fade();
    }

    /** 黒から明ける */
    fade() {
        const { width, height } = this.view;
        const black = this.add.rectangle(0, 0, width + 9, height + 9, 0x000000);
        this.tweens.add({ targets: black, alpha: 0, duration: 400, onComplete: () => black.destroy() });
    }

    // --- 画面 -----------------------------------------------------------------

    menu(w, h) {
        const { host } = this;
        const wide = w / h > 1.1;
        const size = Math.max(w, h) + 10;
        this.add.image(0, 0, 'ui/menu').setDisplaySize(size, size);

        // 奥に他のキャラクター、手前に大きく今回の挑戦者
        const { character } = host.run;
        const others = Object.keys(CHARACTERS).filter((id) => id !== character);
        const front = wide ? -w * 0.24 : -30;
        const scale = Math.min(1.75, (h - (wide ? 60 : 210)) / BUST.h);
        const bust = (id, x, k) => this.add.image(x, h / 2 + 8, bustKey(id)).setOrigin(0.5, 1).setDisplaySize(BUST.w * k, BUST.h * k);
        others.reverse().forEach((id, i) => bust(id, front + scale * (300 - i * 85) * (wide ? 1 : 0.72), scale * (0.62 + i * 0.1)).setTint([0x55536f, 0x6d6a88, 0x8583a0][i]));
        const hero = bust(character, front, scale);
        if (this.animate) {
            hero.x -= 60;
            this.tweens.add({ targets: hero, x: front, duration: 600, ease: 'Expo.easeOut' });
        }

        const logo = this.add.container(wide ? w * 0.2 : 0, wide ? -h / 2 + 130 : -h / 2 + 108).setAngle(-4);
        logo.add([['SPIKE', -36], ['DROP', 38]].map(([text, y]) => this.add.text(0, y, text, titleStyle(86, '#d8281f', '#ffffff')).setOrigin(0.5)));
        if (this.animate) {
            logo.setScale(0.2);
            this.tweens.add({ targets: logo, scale: 1, duration: 800, ease: 'Bounce.easeOut' });
        }

        const x = wide ? w / 2 - 170 : 0;
        const y = h / 2 - 66;
        const pick = host.canPick;
        this.label(x, y - (pick ? 164 : 68), CHARACTERS[character].name, UI.blue, 22);
        if (pick) Object.keys(CHARACTERS).forEach((id, i) => this.face(id, x + (i - 1.5) * 78, y - 104, id === character));
        this.button(x - 100, y, 'grey', this.soundIcon, () => this.toggleSound(), { order: 1 });
        this.button(x + 50, y, 'blue', 'play', () => host.start(), { wide: true });
    }

    /** キャラクターの枠。選んでいないものは白黒 */
    face(id, x, y, on) {
        const frame = this.add.rectangle(x, y, 68, 68, 0xffffff, on ? 0.45 : 0.14).setStrokeStyle(on ? 5 : 3, 0xffffff, on ? 1 : 0.5);
        this.add.image(x, y, iconKey(id, on)).setDisplaySize(64, 64).setAlpha(on ? 1 : 0.7);
        frame.setInteractive({ useHandCursor: true }).on('pointerup', () => {
            if (on) return;
            this.host.pickCharacter(id);
            this.build('menu', false);
        });
    }

    hud(w, h) {
        this.vignette = this.add.image(0, 0, 'ui/vignette').setDisplaySize(w + 4, h + 4).setAlpha(0);
        this.round(-w / 2 + 46, -h / 2 + 46, 'pause', () => this.host.setPaused(true));
        this.round(w / 2 - 46, -h / 2 + 46, 'skip', () => this.host.skip());
        const pill = this.add.graphics().fillStyle(0x14141a, 0.45);
        pill.fillRoundedRect(-66, -h / 2 + 24, 132, 44, 14);
        this.timer = this.add.text(0, -h / 2 + 46, '0.00', { ...labelStyle(28, '#000000'), strokeThickness: 0 }).setOrigin(0.5);
    }

    pause(w, h) {
        this.add.rectangle(0, 0, w + 9, h + 9, 0x000000, 175 / 255).setInteractive();
        const { host } = this;
        [
            ['pink', 'play', '続ける', () => host.setPaused(false)],
            ['blue', 'replay', '最初から', () => host.replay()],
            ['blue', 'skip', '結果を見る', () => host.skip()],
            ['grey', this.soundIcon, '音', () => this.toggleSound()],
        ].forEach(([color, icon, label, act], i) => this.button((i - 1.5) * 112, 0, color, icon, act, { label, order: i }));
    }

    reveal(w, h) {
        this.round(w / 2 - 46, -h / 2 + 46, 'skip', () => this.host.skip());
    }

    end(w, h) {
        const wide = w / h > 1.1;
        const at = (i) => (wide ? [w / 2 - 90, -65 + i * 135] : [i ? 85 : -85, h / 2 - 60]);
        this.button(...at(0), 'blue', 'replay', () => this.host.replay(), { label: 'もう一度見る', size: 0.8 });
        this.button(...at(1), 'pink', 'home', () => this.host.reset(), { label: '最初に戻る', order: 1, size: 0.8 });
    }

    // --- 部品 -----------------------------------------------------------------

    get soundIcon() {
        return this.host.options.soundEnabled ? 'soundOn' : 'soundOff';
    }

    toggleSound() {
        this.host.setSound(!this.host.options.soundEnabled);
    }

    /** 音の切り替えなど、同じ画面のまま表示を更新する */
    refresh() {
        if (this.shown) this.build(this.shown, false);
    }

    label(x, y, text, color, size = 17) {
        return this.add.text(x, y, text, labelStyle(size, color)).setOrigin(0.5);
    }

    /** 角丸のボタン。右から順に飛び込んでくる */
    button(x, y, color, icon, act, { wide = false, label, order = 0, size = 1 } = {}) {
        const bg = this.add.image(0, 0, `ui/${wide ? 'wide' : 'btn'}_${color}`).setDisplaySize(wide ? 192 : 92, 92);
        const box = this.add.container(x, y, [bg, this.add.image(0, -1, `ui/${icon}`).setDisplaySize(56, 56)]);
        if (label) box.add(this.label(0, 56, label, UI[color]));
        this.press(bg, box, act, size, size * 0.92);
        box.setScale(size);
        if (this.animate) {
            box.x = this.view.width / 2 + 120;
            this.tweens.add({ targets: box, x, delay: order * 70, duration: 350, ease: 'Expo.easeOut' });
        }
    }

    /** プレイ中の丸ボタン。普段は薄く小さく、押すとはっきりする */
    round(x, y, icon, act) {
        const bg = this.add.image(0, 0, 'ui/round').setDisplaySize(80, 80);
        const box = this.add.container(x, y, [bg, this.add.image(0, 0, `ui/${icon}`).setDisplaySize(44, 44)]).setAlpha(0.6).setScale(0.86);
        this.press(bg, box, act, 0.86, 1, 0.6);
    }

    press(target, box, act, up, down, alpha = 1) {
        let held = false;
        const set = (on) => {
            held = on;
            box.setScale(on ? down : up).setAlpha(on ? 1 : alpha);
        };
        target.setInteractive({ useHandCursor: true })
            .on('pointerdown', () => set(true))
            .on('pointerout', () => set(false))
            .on('pointerup', () => {
                if (!held) return;
                set(false);
                act();
            });
    }
}
