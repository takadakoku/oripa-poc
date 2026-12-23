import { paint, place } from '../assets/textures.js';

const SCALE = 5;

/** 壊れる壁を描く。1 個ずつの大きさと位置は物理側の値を使う */
export default class BreakableRenderer {
    constructor(scene, blocks, depth) {
        this.scene = scene;
        this.views = new Map(blocks.map((block) => {
            const key = this.texture(block);
            // body の幅は中心から外へ向かう方向
            return [block, place(scene, block.x, block.y, key, SCALE).setRotation(block.angle).setDepth(depth)];
        }));
        this.setVisible(0);
    }

    texture({ width, depth, hp, maxHp }) {
        const tough = maxHp > 1;
        const damage = 1 - hp / maxHp;
        return paint(this.scene, `mg-block-${width.toFixed(1)}-${tough}-${damage.toFixed(2)}`, width + 10, depth + 10, (ctx) => paintBlock(ctx, width, depth, tough, damage), SCALE);
    }

    setVisible(v) {
        for (const view of this.views.values()) view.setAlpha(v);
    }

    /** 衝突したとき。壊れていなければ、ひびの入った絵に替える */
    hit(block, broken) {
        const view = this.views.get(block);
        if (broken) {
            view.destroy();
            this.views.delete(block);
            return;
        }
        view.setTexture(this.texture(block)).setScale(1.25 / SCALE);
        this.scene.tweens.add({ targets: view, scale: 1 / SCALE, duration: 200 });
    }
}

function paintBlock(ctx, w, h, tough, damage) {
    const [light, main, dark, edge] = tough ? ['#e8eefc', '#8fa0c4', '#46557a', '#ffffff'] : ['#ffe0a0', '#ff8a2b', '#a83a08', '#fff0cf'];
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, light);
    g.addColorStop(0.35, main);
    g.addColorStop(1, dark);
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 0.3, -h / 2 + 0.3, w - 0.6, h - 0.6, 1.4);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    // ひび。傷つくほど濃くなる
    ctx.strokeStyle = `rgba(60,15,0,${0.4 + damage * 0.5})`;
    ctx.lineWidth = 0.5 + damage * 0.7;
    for (let x = -w / 2 + 5; x < w / 2 - 2; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, -h / 2 + 0.6);
        ctx.lineTo(x + 1.6, -h * 0.12);
        ctx.lineTo(x - 0.8, h * 0.14);
        ctx.lineTo(x + 1.2, h / 2 - 0.6);
        ctx.stroke();
    }
}
