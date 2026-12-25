import { mkdirSync, writeFileSync } from 'node:fs';
import { Blob as NodeBlob } from 'node:buffer';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { crate, heroBox } from './models/box.js';
import { hand, shoe } from './models/hand.js';
import { car, truck } from './models/truck.js';
import { damage, leaf, rock, tree, world } from './models/world.js';

// 書き出しに必要なブラウザの機能を補う
globalThis.Blob ??= NodeBlob;
globalThis.FileReader ??= class {
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); }
};

// 1 バイトに丸めた法線の長さは厳密に 1 ではないが、描画時に直るので知らせは要らない
const { warn } = console;
console.warn = (...a) => String(a[0]).includes('normalized normal') || warn(...a);

const out = new URL('../src/assets/models/', import.meta.url);
mkdirSync(out, { recursive: true });
const models = { truck, car, world, tree, crate, heroBox, hand, shoe, props: () => [leaf(), rock(), damage()] };
for (const [name, make] of Object.entries(models)) {
    const root = make();
    const list = [root].flat();
    let triangles = 0;
    list.forEach((r) => r.traverse((o) => o.isMesh && (triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3)));
    const data = await new GLTFExporter().parseAsync(root, { binary: true, animations: list.flatMap((r) => r.animations), trs: true });
    writeFileSync(new URL(`${name}.glb`, out), Buffer.from(data));
    console.log(`${name}.glb  ${Math.round(data.byteLength / 1024)} KB  三角形 ${Math.round(triangles)}`);
}
