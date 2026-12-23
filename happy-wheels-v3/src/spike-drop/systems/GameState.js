/** 演出の状態と、次に進める状態。スキップはどの途中からでも CARD_REVEAL へ進める */
const NEXT = {
    READY: ['START', 'CARD_REVEAL'],
    START: ['FALLING', 'CARD_REVEAL'],
    FALLING: ['DAMAGING', 'LANDING', 'STRUGGLING', 'CARD_REVEAL'],
    DAMAGING: ['FALLING', 'LANDING', 'STRUGGLING', 'CARD_REVEAL'],
    STRUGGLING: ['GAME_OVER', 'CARD_REVEAL'], // 非 UR: トゲに引っかかってもがく
    GAME_OVER: ['CARD_REVEAL'],
    LANDING: ['CARD_REVEAL'], // UR: 最下部に到達
    CARD_REVEAL: ['FINISHED'],
    FINISHED: [],
};

export default class GameState {
    constructor(onChange) {
        this.value = 'READY';
        this.onChange = onChange;
    }

    is(...states) {
        return states.includes(this.value);
    }

    /** 許されない遷移は無視して false を返す（二重の着地やスキップの連打で壊れないように） */
    to(next) {
        if (!NEXT[this.value].includes(next)) return false;
        this.set(next);
        return true;
    }

    /** リセット・リプレイ用。どの状態からでも READY に戻す */
    reset() {
        if (this.value !== 'READY') this.set('READY');
    }

    set(next) {
        const prev = this.value;
        this.value = next;
        this.onChange?.(next, prev);
    }
}
