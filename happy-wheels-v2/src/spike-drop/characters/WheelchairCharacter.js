import CharacterBase from './CharacterBase.js';

/** 車椅子のおじさん。重くて、頭がぐらぐら揺れる */
export default class WheelchairCharacter extends CharacterBase {
    constructor(scene, options) {
        super(scene, 'wheelchair', options);
    }

    animate(t) {
        this.twitch('head', Math.sin(t * 9) * 0.012);
    }

    startFall() {
        super.startFall();
        this.twitch('wheelB', 0.25);
    }
}
