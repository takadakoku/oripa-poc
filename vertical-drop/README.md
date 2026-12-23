# VERTICAL DROP（オリパ演出 POC）

人がトゲだらけの縦穴を自動で落ちていく演出です。Phaser 3 + Matter.js。他のプロジェクトのコードは使っていません。人物の絵だけは、happy-wheels-v3 で自作したものを画像に書き出して使っています。

```bash
npm install
npm run dev      # http://localhost:5177
npm run build
```

画面下のボタンでレアリティを切り替えられます（確認用ページだけの機能）。URL でも指定できます: `?rarity=UR&seed=123&character=mustache&equipment=full_armor&premium=1`（人物は `mustache` / `beard` / `visor` / `beanie`、装備は下の表）。同じ `seed` なら、同じステージ・同じ落ち方になります。

## サイトへの組み込み

```javascript
import VerticalDrop from './VerticalDrop.js';

const drop = new VerticalDrop(element, { // element には高さが必要
    rarity: 'SSR',                       // N / R / SR / SSR / UR
    card: { name: 'カード名', image: '/cards/1.png', rarity: 'SSR' },
    onReveal: ({ rarity, card }) => {},  // カードが出た瞬間
    onFinish: ({ rarity, card }) => {},  // 公開演出の終わり
});
drop.play({ rarity: 'UR', card });       // 次の結果を見せる。引数なしなら同じ結果・同じ装備でもう一度
drop.skip();                             // 落下を省略して、すぐにカードを公開する
drop.destroy();
```

- **当選結果は渡した値だけで決まります。** 抽選はしません。未定義のレアリティや、`rarity` と `card.rarity` の不一致はエラーになります。
- 画像を省略したとき、読み込めないときは仮のカードを出します。別ドメインの画像には配信側の CORS 許可が必要です。

## 装備とプレミアム演出

`equipment` と `premium` は、オプションか `card` の中で指定します（オプションが優先）。省略すると、レアリティごとの割合（`odds`）で選びます。どちらも当選結果と終わる深さを変えません。

| `equipment` | 内容 |
|---|---|
| `none` | 装備なし |
| `bicycle` / `wheelchair` / `stilts` | 自転車・車椅子・竹馬。性能は通常。車輪・車体・竹がばらばらに外れる |
| `full_armor` | 鎧。2 回まで防ぎ、3 回目で終わる（N では使えない） |
| `underwear` | パンツ一丁。1 回目の接触で吹き飛んで終わる |
| `parachute` | 落下速度 75%。傘が破れて外れると通常の速さに戻る |

- `premium: true` は、壁が最初の 5 秒だけ外へ広がり、壁と体が虹色に光る演出です。5 秒より先に終わる N と R では使えません。
- 使えない組み合わせや未定義の値はエラーになります。
- 性能・割合・時間はすべて `src/equipment.js` で変えられます。
- 鎧とパンツ一丁は、当たる深さを先に決めて、その手前ではトゲをすり抜けさせます（`GameScene.planHits`）。物理演算の成り行きで、終わる深さが当選結果とずれないようにするためです。
- プレミアム演出で動くのは壁の絵だけです。広がっている間はトゲに触れません。

## 進み具合

- [x] PHASE 1: 縦長ステージ、人物、自動落下、カメラ追従
- [x] PHASE 2: トゲ、物理演算、衝突判定、ラグドール
- [x] PHASE 3: 体の分離、骨・内臓、飛沫、効果音（画面揺れ・スロー・ズームは不要との判断で外した）
- [x] PHASE 4: レアリティ別の進行、カード公開、画面上部の表示
- [x] PHASE 5: 調整、最適化

## ファイル

| | |
|---|---|
| `src/config.js` | 縦穴の長さと狭まり方（`SHAFT`）、背景の色（`BANDS`）と文字（`SIGNS`）、トゲ、落下速度、弾かれ方 |
| `src/rarity.js` | レアリティ別の、トゲに触れ始める深さ（`touch`）と終わる深さ（`end`）、外れる回数、カード公開の色 |
| `src/points.js` | 深さからポイントの合計を計算 |
| `src/equipment.js` | 装備の性能と出やすさ、プレミアム演出の設定 |
| `src/body.js` | 体と装備の形・つながり・始まりの姿勢 |
| `src/gearArt.js` | 装備の絵 |
| `src/jump.js` | 板を離れてから、トゲに触れるまでの軌道の計算 |
| `src/objects/Stage.js` | 壁の板、トゲ、背景 |
| `src/objects/figure.js` | カードに描く、装備を着けた全身 |
| `src/objects/Premium.js` | 虹色の発光と、壁の広がり |
| `src/effects/Sparks.js` | 火花・布きれ・木くず |
| `src/objects/Items.js` | ポイントが倍になるアイテム |
| `src/objects/Ragdoll.js` | 体のつながり、関節の可動域、当たったときの動き |
| `src/scenes/GameScene.js` | 進行、カメラ、衝突判定、終わり方 |
| `src/scenes/UIScene.js` | 画面上部の表示、ポイントの演出、カード公開 |
| `src/effects/Gore.js` | 飛沫、切り口、骨・内臓 |
| `src/systems/Sound.js` | 効果音の合成 |
| `src/art.js` | トゲと雲の絵 |
| `src/assets/characters/` | 人物の絵（パーツごとの画像） |

- 途中に「×2」「×5」「×10」のアイテムがランダムに出て、拾うとそれまでの合計が倍になります。1 個も出ない回もあります。候補の間隔・出る割合・倍率の種類と出やすさ・吸い寄せる距離は `ITEMS`（`src/config.js`）。拾えるかどうかは落ち方しだいで、当選結果には影響しません。
- 背景の色は、深さに応じて 白 → 青 → 黄 → 緑 → 赤 → 金 と変わります（`src/config.js` の `BANDS`）。金に入るのは UR だけです。
- ゴールはありません。どのレアリティも必ずトゲに刺さってゲームオーバーになり、深さだけが違います（`src/rarity.js` の `end`）。
- 全員が画面左の板の端から踏み出して、上へは跳ばずにそのまま落ちます（`src/config.js` の `STEP_OFF`）。触れる壁・斜め具合の候補は `src/rarity.js` の `jumps`、触れ始める深さは `touch`。軌道はそこから `src/jump.js` が逆算します。
- 落ちるほどポイントが増えます。間隔・1 回の量・単位は `POINTS`（`src/config.js`）。見せるだけの数字で、当選結果には影響せず、サイト側にも渡しません。
- 落下中の腕は、下からの風で持ち上がってばたつきます。強さと向きは `WIND`（`src/config.js`）。
- 体の外れやすさは `BREAK`、骨と内臓の有無は `GORE.organs`（`src/config.js`）。
- 音は、最初に画面をタップするまで鳴りません（ブラウザの制限）。M キーで消音します。
- 壁とトゲは、体の近く（`ACTIVE`）だけを物理計算します。
- 物理は 1/60 秒ずつ固定で進めるので、端末の描画速度で落ち方は変わりません。
- 0.38 秒ほど止まったら、トゲを少しの間すり抜けさせて引っかかりを外します。
