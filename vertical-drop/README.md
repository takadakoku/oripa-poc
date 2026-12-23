# VERTICAL DROP（オリパ演出 POC）

人がトゲだらけの縦穴を自動で落ちていく演出です。Phaser 3 + Matter.js。他のプロジェクトのコードは使っていません。人物の絵だけは、happy-wheels-v3 で自作したものを画像に書き出して使っています。

```bash
npm install
npm run dev      # http://localhost:5177
npm run build
```

画面下のボタンでレアリティを切り替えられます（確認用ページだけの機能）。URL でも指定できます: `?rarity=UR&seed=123&character=mustache`（人物は `mustache` / `beard` / `visor` / `beanie`）。同じ `seed` なら、同じステージ・同じ落ち方になります。

## サイトへの組み込み

```javascript
import VerticalDrop from './VerticalDrop.js';

const drop = new VerticalDrop(element, { // element には高さが必要
    rarity: 'SSR',                       // N / R / SR / SSR / UR
    card: { name: 'カード名', image: '/cards/1.png', rarity: 'SSR' },
    onReveal: ({ rarity, card }) => {},  // カードが出た瞬間
    onFinish: ({ rarity, card }) => {},  // 公開演出の終わり
});
drop.play({ rarity: 'UR', card });       // 次の結果を見せる。引数なしなら同じ結果をもう一度
drop.destroy();
```

- **当選結果は渡した値だけで決まります。** 抽選はしません。未定義のレアリティや、`rarity` と `card.rarity` の不一致はエラーになります。
- 画像を省略したとき、読み込めないときは仮のカードを出します。別ドメインの画像には配信側の CORS 許可が必要です。

## 進み具合

- [x] PHASE 1: 縦長ステージ、人物、自動落下、カメラ追従
- [x] PHASE 2: トゲ、物理演算、衝突判定、ラグドール
- [x] PHASE 3: 体の分離、骨・内臓、飛沫、効果音（画面揺れ・スロー・ズームは不要との判断で外した）
- [x] PHASE 4: レアリティ別の進行、ゴール演出、カード公開、画面上部の表示
- [x] PHASE 5: 調整、最適化

## ファイル

| | |
|---|---|
| `src/config.js` | 縦穴の長さと狭まり方（`SHAFT`）、背景の色（`BANDS`）と文字（`SIGNS`）、トゲ、落下速度、弾かれ方 |
| `src/rarity.js` | レアリティ別の、トゲに触れ始める深さ（`touch`）と終わる深さ（`end`）、外れる回数、カード公開の色 |
| `src/points.js` | 深さからポイントの合計を計算 |
| `src/jump.js` | 跳ぶ勢いと、トゲに触れるまでの軌道の計算 |
| `src/objects/Stage.js` | 壁の板、トゲ、背景、ゴール |
| `src/objects/Ragdoll.js` | 体のつながり、関節の可動域、当たったときの動き |
| `src/scenes/GameScene.js` | 進行、カメラ、衝突判定、終わり方 |
| `src/scenes/UIScene.js` | 画面上部の表示、ポイントの演出、カード公開 |
| `src/effects/Gore.js` | 飛沫、切り口、骨・内臓、土煙 |
| `src/systems/Sound.js` | 効果音の合成 |
| `src/art.js` | トゲと雲の絵 |
| `src/assets/characters/` | 人物の絵（パーツごとの画像） |

- 全員が画面左の同じ板から跳びます。跳ぶ高さ・触れる壁・斜め具合の候補は `src/rarity.js` の `jumps`、触れ始める深さは `touch`。軌道はそこから `src/jump.js` が逆算します。
- 落ちるほどポイントが増えます。間隔・1 回の量・単位・ゴールのボーナスは `POINTS`（`src/config.js`）。見せるだけの数字で、当選結果には影響せず、サイト側にも渡しません。
- 落下中の腕は、下からの風で持ち上がってばたつきます。強さと向きは `WIND`（`src/config.js`）。
- 体の外れやすさは `BREAK`、骨と内臓の有無は `GORE.organs`（`src/config.js`）。
- 音は、最初に画面をタップするまで鳴りません（ブラウザの制限）。M キーで消音します。
- 壁とトゲは、体の近く（`ACTIVE`）だけを物理計算します。
- 物理は 1/60 秒ずつ固定で進めるので、端末の描画速度で落ち方は変わりません。
- 0.38 秒ほど止まったら、トゲを少しの間すり抜けさせて引っかかりを外します。
