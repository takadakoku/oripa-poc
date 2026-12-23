import CharacterBase from './CharacterBase.js';

/** 自転車のおじさん。落ちながら必死にペダルをこぐ */
export default class BicycleCharacter extends CharacterBase {
    constructor(scene, options) {
        super(scene, 'bicycle', options);
        this.crank = [-5, 1];
        this.crankRadius = 6.5;
        this.pedalling = false; // 足場の上ではこがない
    }

    animate(t) {
        if (!this.pedalling || this.hook || !this.isAttached('vehicle')) return;
        const { body, center } = this.parts.frame;
        for (const m of this.mounts) {
            if (!m.child.startsWith('legLower')) continue;
            const a = t * 11 + (m.child.endsWith('L') ? Math.PI : 0);
            const x = this.crank[0] + Math.cos(a) * this.crankRadius - center.x;
            const y = this.crank[1] + Math.sin(a) * this.crankRadius - center.y;
            m.link.pointA.x = x * Math.cos(body.angle) - y * Math.sin(body.angle);
            m.link.pointA.y = x * Math.sin(body.angle) + y * Math.cos(body.angle);
            m.link.angleA = body.angle; // 書き換えた接続点が、今の車体の角度のものだと Matter に伝える
        }
        this.twitch('wheelB', 0.02);
    }

    startFall() {
        super.startFall();
        this.pedalling = true;
    }
}
