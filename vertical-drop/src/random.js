/** 種つき乱数。同じ種なら、同じステージで同じ落ち方になる */
export default class Random {
    constructor(seed) {
        this.s = seed >>> 0 || 1;
    }

    next() {
        // xorshift32
        this.s ^= this.s << 13;
        this.s ^= this.s >>> 17;
        this.s ^= this.s << 5;
        this.s >>>= 0;
        return this.s / 4294967296;
    }

    between(min, max) {
        return min + (max - min) * this.next();
    }

    sign() {
        return this.next() < 0.5 ? -1 : 1;
    }
}
