import CharacterBase from './CharacterBase.js';

/** スケボーの人。両腕をばたつかせてバランスを取る */
export default class SkateboardCharacter extends CharacterBase {
    constructor(scene, options) {
        super(scene, 'skateboard', options);
        this.flap = 0.004;
    }

    animate(t) {
        this.twitch('armUpperL', Math.sin(t * 13) * this.flap);
        this.twitch('armUpperR', Math.sin(t * 13 + 1.5) * this.flap);
    }

    startFall() {
        super.startFall();
        this.flap = 0.05;
    }
}
