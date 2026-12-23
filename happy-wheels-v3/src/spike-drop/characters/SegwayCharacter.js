import CharacterBase from './CharacterBase.js';

/** セグウェイの人。車体が前後にゆらゆら傾く */
export default class SegwayCharacter extends CharacterBase {
    constructor(scene, options) {
        super(scene, 'segway', options);
        this.sway = 0.0005;
    }

    animate(t) {
        this.twitch('frame', Math.sin(t * 5) * this.sway);
    }

    startFall() {
        super.startFall();
        this.sway = 0.006;
        this.twitch('wheelB', 0.2);
    }
}
