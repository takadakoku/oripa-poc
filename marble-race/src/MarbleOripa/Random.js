/** 種つき乱数。同じ種なら、同じ動きになる */
export default class Random {
    constructor(seed) {
        this.s = seed >>> 0 || 1;
        for (let i = 0; i < 20; i++) this.next(); // 近い種どうしでも、最初から違う値になるように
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
}
