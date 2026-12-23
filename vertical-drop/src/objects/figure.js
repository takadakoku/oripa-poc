import { ART_RES } from '../characters.js';
import { artOf, buildBody, CANOPY, ORIGIN, PARTS, PLATES } from '../body.js';
import { bakeGear, GEAR_ORIGIN } from '../gearArt.js';

/** 装備を着けた全身の絵。カードの絵に使う。[幅, 高さ] に収まる大きさにする */
export function drawFigure(scene, look, equipment, [width, height]) {
    bakeGear(scene, equipment, look);
    const { at, parts } = buildBody(equipment);
    const list = [];
    const put = (key, origin, { x, y, angle = 0 }, z) => list.push({ z, view: scene.add.image(x, y, key).setOrigin(...origin).setScale(1 / ART_RES).setRotation(angle) });
    PARTS.forEach(([name, art], i) => put(artOf(art, look, equipment, 'scream'), ORIGIN[art], at[name], i));
    for (const p of parts) put(p.art, gearOrigin(scene, p), p, p.z);
    if (equipment === 'full_armor') for (const [, on, art] of PLATES) put(`armor/${art}`, GEAR_ORIGIN[`armor/${art}`], at[on], PARTS.findIndex(([n]) => n === on) + 0.5);
    if (equipment === 'parachute') {
        put('gear/pack', GEAR_ORIGIN['gear/pack'], at.torso, 5.4);
        put(CANOPY.art, GEAR_ORIGIN[CANOPY.art], { x: CANOPY.back[0], y: CANOPY.y }, -1);
        const ropes = scene.add.graphics();
        drawRopes(ropes, { x: CANOPY.back[0], y: CANOPY.back[1] }, { x: CANOPY.back[0], y: CANOPY.y, angle: 0 }, 1, 1);
        list.push({ z: -0.5, view: ropes });
    }
    const box = scene.add.container(0, 0, list.sort((a, b) => a.z - b.z).map((p) => p.view));
    const views = list.map((p) => p.view).filter((v) => v.getBounds && v.width);
    const [l, r, t, b] = views.reduce(([l0, r0, t0, b0], v) => {
        const q = v.getBounds();
        return [Math.min(l0, q.left), Math.max(r0, q.right), Math.min(t0, q.top), Math.max(b0, q.bottom)];
    }, [Infinity, -Infinity, Infinity, -Infinity]);
    const scale = Math.min(width / (r - l), height / (b - t));
    return box.setScale(scale).setPosition((-(l + r) / 2) * scale, (-(t + b) / 2) * scale);
}

/** 絵の原点。乗り物の車体だけは、剛体の中心が絵の原点からずれている */
export function gearOrigin(scene, { art, offset }) {
    const [x, y] = GEAR_ORIGIN[art];
    if (!offset) return [x, y];
    const { width, height } = scene.textures.getFrame(art);
    return [x + (offset[0] * ART_RES) / width, y + (offset[1] * ART_RES) / height];
}

/** 背中から傘の縁へ伸びるひも。size は 1 単位の px、open は傘の開き具合 */
export function drawRopes(g, from, { x, y, angle }, size, open) {
    g.lineStyle(1.1 * size, 0x3a342e, 0.9);
    for (const t of [-1, -0.67, -0.33, 0, 0.33, 0.67, 1]) {
        const [ex, ey] = [t * 42 * size * open, 7 * size];
        g.lineBetween(from.x, from.y, x + ex * Math.cos(angle) - ey * Math.sin(angle), y + ex * Math.sin(angle) + ey * Math.cos(angle));
    }
}
