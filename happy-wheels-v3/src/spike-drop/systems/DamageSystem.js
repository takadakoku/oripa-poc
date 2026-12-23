import { damageConfig } from '../config/damageConfig.js';

export const PART_STATE = { ATTACHED: 'ATTACHED', DAMAGED: 'DAMAGED', DETACHED: 'DETACHED' };

/**
 * 身体の破損状態。どのパーツがどう壊れているかを管理し、致命的な破損かどうかを判定する。
 * 接触回数は参考として数えるだけで、ゲームオーバーの判定には使わない。
 */
export default class DamageSystem {
    constructor(hero, rarity) {
        const { parts, criticalParts, damageEnabled } = damageConfig.characters[hero.id];
        this.hero = hero;
        this.rule = rarity;
        this.enabled = damageEnabled;
        this.critical = criticalParts;
        this.contacts = 0;
        this.parts = Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, { ...p, state: PART_STATE.ATTACHED, damage: 0 }]));
    }

    /** 物理側の部位名 → パーツ ID。設定にない車輪は、乗り物の一部として扱う */
    idOf(unit) {
        const find = (u) => Object.keys(this.parts).find((id) => this.parts[id].unit === u);
        return find(unit) ?? find('vehicle');
    }

    isCritical(id) {
        return this.critical.includes(id);
    }

    /** 失われた致命的パーツの ID。なければ undefined */
    get lostCritical() {
        return this.critical.find((id) => this.parts[id]?.state === PART_STATE.DETACHED);
    }

    /** この深さまでに外れてよい回数。最初の 1 個はすぐに外れ、残りは深さに応じて増える */
    budget(progress) {
        const { maxDetach, gameOverEnabled, criticalFrom, targetDepth } = this.rule;
        const end = gameOverEnabled ? criticalFrom : targetDepth; // 致命傷が起きうる深さまでに、出し切る
        return 1 + Math.floor((maxDetach - 1) * Math.min(1, progress / end));
    }

    canDetach(id, progress) {
        const { hero, rule } = this;
        const { unit, state } = this.parts[id];
        if (state === PART_STATE.DETACHED) return false;
        if (this.isCritical(id) && progress < rule.criticalFrom) return false;
        if (unit === 'torso') {
            // 腰から下が残っていて、ちぎれた後も（非 UR なら）腕でもがける場合だけ
            return hero.hasLowerBody && (!rule.gameOverEnabled || hero.hasLower('armL') || hero.hasLower('armR'));
        }
        if (hero.hasLower(unit)) return hero.wholeLimbs > rule.keepLimbs;
        return hero.isAttached(unit);
    }

    /**
     * トゲとの接触 1 回ぶん。(x, y) は接触点。
     * 当たったパーツを傷つけ、限界を超えていれば外す。当たったパーツを今は外せないときは、
     * 衝撃がいちばん近い外せるパーツに伝わったことにする。
     * @returns {{id:string, unit:string}|null} 外すべきパーツ
     */
    hit(part, x, y, progress) {
        this.contacts++;
        if (!this.enabled) return null;
        const struck = this.idOf(part.unit);
        this.wound(struck);
        const ok = (id) => this.canDetach(id, progress);

        // ここまでに溜まった傷で、もう限界の致命的パーツがあれば、この衝撃がとどめになる
        const fatal = this.critical
            .filter((c) => ok(c) && this.parts[c].damage >= this.parts[c].toughness)
            .sort((a, b) => this.wornness(b) - this.wornness(a))[0];
        if (fatal) return { id: fatal, unit: this.parts[fatal].unit };

        let id = struck;
        if (!ok(struck)) {
            const target = this.hero.nearestPart(x, y, (p) => p.unit !== 'torso' && ok(this.idOf(p.unit)));
            if (!target) return null;
            id = this.idOf(target.unit);
            this.wound(id);
        }
        const { damage, toughness, unit } = this.parts[id];
        if (damage < toughness || this.hero.detached >= this.budget(progress)) return null;
        return { id, unit };
    }

    /** 限界に対する傷の割合 */
    wornness(id) {
        return this.parts[id].damage / this.parts[id].toughness;
    }

    wound(id) {
        const p = this.parts[id];
        if (p.state === PART_STATE.DETACHED) return;
        p.damage += this.rule.perHit;
        p.state = PART_STATE.DAMAGED;
        this.hero.markHurt(p.unit);
    }

    /** 体から実際に離れたものを状態に反映する。腰から下がちぎれたときや、足を失って乗り物が落ちたときもここで揃う */
    sync(tornId) {
        for (const p of Object.values(this.parts)) if (p.unit !== 'torso' && !this.hero.isAttached(p.unit)) p.state = PART_STATE.DETACHED;
        if (tornId && this.parts[tornId].unit === 'torso') this.parts[tornId].state = PART_STATE.DETACHED;
    }
}
