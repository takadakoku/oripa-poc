/**
 * 終了地点に着いてから結果を表示するまでの演出（ゲーム画面側）。
 * それぞれ、結果を表示するまでの待ち時間(ms)を返す。
 */

/** トゲ床への激突。内容は rarities.js の end.effect で決まる */
export function gameOver(scene, { power, blood, shake, dark, flash, slow, wait }) {
    const { hero, hitFx, cameras: { main } } = scene;
    const { part, y } = hero.lowest;
    const { x } = part.body.position;

    scene.freeze = 0;
    hero.unghost();
    hero.setVelocity((Math.random() * 2 - 1) * 2, -2 - power * 4);
    hero.hit(part, 0, -1, power);
    hero.collapse((Math.random() < 0.5 ? -1 : 1) * (0.06 + power * 0.04));
    hero.showDizzy();
    scene.severAtEnd(part, power);

    for (let i = 0; i < blood; i++) {
        const dx = i ? (Math.random() * 2 - 1) * 45 : 0;
        scene.time.delayedCall(i * 45, () => scene.blood.splash(x + dx, y, 0, -1, power));
    }
    if (shake) main.shake(shake[0], shake[1], true);
    if (flash) {
        main.flash(flash, 220, 0, 0, true);
        hitFx.pop('glow', x, y, 900, 0xff2010, 700);
    }
    if (dark) {
        const { x: cx, y: cy } = scene.look;
        const cover = scene.add.rectangle(cx, cy, 1400, 2400, 0x000000).setAlpha(0).setDepth(38);
        scene.tweens.add({ targets: cover, alpha: dark, duration: 450, delay: 200 });
    }
    if (slow) {
        scene.cameraFx.focus({ slow: slow.scale, zoom: 1.12, time: slow.time }, true);
    }
    return wait;
}

/** ゴール到達。種類を増やすときはここに足し、rarities.js の end.effect で指定する */
export const GOAL_EFFECTS = {
    ultimate(scene, x, y) {
        const { hitFx, cameras: { main } } = scene;
        // いったん暗くして溜め、連鎖爆発から大きな光へ
        const dark = scene.add.rectangle(x, y, 1400, 2400, 0x000000, 0).setDepth(38);
        scene.tweens.add({ targets: dark, fillAlpha: 0.88, duration: 320 });
        for (let i = 0; i < 5; i++) {
            scene.time.delayedCall(500 + i * 130, () => {
                const a = (i / 5) * Math.PI * 2;
                hitFx.explode(x + Math.cos(a) * 95, y - 90 + Math.sin(a) * 95, 230, 10);
                main.shake(130, 0.009);
            });
        }
        scene.time.delayedCall(1300, () => {
            hitFx.explode(x, y - 90, 760, 44);
            hitFx.pop('glow', x, y - 90, 1700, 0xfff2c0, 900, 1);
            main.shake(480, 0.018);
        });
        return 2000;
    },
};
