# Lorry Luggage（オリパ演出 POC・トラック衝突編）

段ボールを積みすぎたトラックが橋にぶつかり、崩れた 1 箱が足元に落ちてきます。その箱を開けるとカードが出ます。仕様は [specification.md](specification.md)。描画は Three.js、物理演算は Rapier 3D。動画は使わず、すべてリアルタイムの 3D です。

```bash
npm install
npm run dev      # http://localhost:5179
npm run build
npm test         # 画面なしで最後まで動かす検証（崩落、着地、手すりとの干渉、再現性）
npm run models   # tools/models/ から GLB を作り直す
```

URL で指定できます: `?rarity=UR&seed=123&quality=low`。同じ `seed` なら同じ崩れ方になります。

## サイトへの組み込み

```javascript
import LorryOripa from './LorryOripa.js';

const oripa = new LorryOripa(element, {     // element には高さが必要
    rarity: 'SSR',                          // N / R / SR / SSR / UR
    card: { name: 'カード名', image: '/cards/1.png' },
    score: 12000,                           // 省略すると表示しない
    quality: 'auto',                        // auto / low / medium / high
    volume: 0.7,
    onReveal: ({ card, rarity, score }) => {}, // カードが表になった瞬間
    onFinish: ({ card, rarity, score }) => {}, // 演出の終わり
});
oripa.play({ rarity: 'UR', card });         // 次の結果を見せる。引数なしなら同じ結果をもう一度
oripa.skip();                               // カードの公開まで飛ばす
oripa.setVolume(0.3);
oripa.destroy();
```

- **当選結果は渡した値だけで決まります。** 箱の崩れ方は影響しません。未定義のレアリティなど、不正な値はエラーになります。
- 画像を省略したとき、読み込めないときは仮のカードを出します。別ドメインの画像には配信側の CORS 許可が必要です。
- ブラウザが音を止めているときは「タップしてスタート」を出し、触れてから始めます。

## 調整する場所（`src/`）

| | |
|---|---|
| `rarity.js` | **レアリティ別の演出。** `base` との違いだけを書く。追加もここだけ |
| `config.js` | 各場面の時刻、トラックの速さ、スローモーション、描画品質、BGM の URL |
| `layout.js` | 橋・道路・荷台などの寸法。モデル制作、物理演算、描画が共有する |
| `CameraRig.js` | カメラの構図（時刻と立ち位置の表）と揺れ |
| `Story.js` | 進行と物理演算。画面がなくても動く |
| `Stage.js`, `toon.js`, `textures.js` | 舞台、アニメ調の材質と輪郭線、絵 |
| `Unboxing.js`, `Effects.js` | 手・テープ・フタ・カード、ほこり・破片・光 |
| `Sound.js` | 効果音（すべて合成） |

## 仕組みと注意

- 開封する箱だけは、必ず足元に届くよう計算した軌道で動かします。物理演算は、衝突後の上の段の箱（68〜80 個）だけです。橋のかけらや粒は簡易計算です。
- モデルは `tools/models/` のコードで作り、`src/assets/models/*.glb` に書き出しています。外部の素材は使っていません。Blender などで作った GLB に差し替えるときは、材質名（`toon.js` の一覧）と部品名（`wheel0`、`flapLeft`、`hand` など）を合わせてください。`layout.js` の寸法を変えたら `npm run models` も必要です。
- 絵は起動時に canvas で描くため、WebP / KTX2 の画像ファイルはありません。
- `quality: 'auto'` は、40FPS を下回り続けると解像度を下げ、それでも重ければ輪郭線を消します。
- 端末が「視差効果を減らす」設定なら、カメラの揺れと画面の光を止めます。
