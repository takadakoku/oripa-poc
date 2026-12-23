# Marble Oripa（オリパ演出 POC）

外周から次々に投入されるビー玉が、一本の螺旋コースを中央へ進みます。道をふさぐ壁にぶつかると、壁が砕けて玉も消えます。ボーナスを取ると玉が増えます。中央のゴールに届くとカードを公開します。描画は Phaser 3、物理演算は Matter.js。他の POC のコードは使っていません。

```bash
npm install
npm run dev      # http://localhost:5178
npm run build
npm test         # コースの形の検証と、画面なしでゴールまで動かす検証
```

URL で指定できます: `?seed=123&max=50&interval=500&rarity=SSR`。同じ `seed` なら同じ動きになります。

## サイトへの組み込み

```javascript
import MarbleGame from './MarbleOripa/MarbleGame.js';

const game = new MarbleGame(element, {   // element には高さが必要
    rarity: 'SSR',                       // N / R / SR / SSR / UR
    card: { name: 'カード名', image: '/cards/1.png', rarity: 'SSR' },
    config: { marbleConfig: { maxCount: 60 } }, // 変えたい値だけ
    onSound: (name, detail) => {},       // 効果音を鳴らすきっかけ: start / spawn / wall / hit / break / crack / bonus / multiplier / goal / reveal
    onReveal: ({ rarity, card }) => {},  // カードが表になった瞬間
    onFinish: ({ rarity, card }) => {},  // 公開演出の終わり
});
game.play({ rarity: 'UR', card });       // 次の結果を見せる。引数なしなら同じ結果をもう一度
game.destroy();
```

- **当選結果は渡した値だけで決まります。** ビー玉の数や動き、倍率は結果に影響しません。未定義のレアリティや、`rarity` と `card.rarity` の不一致はエラーになります。
- 画像を省略したとき、読み込めないときは仮のカードを出します。別ドメインの画像には配信側の CORS 許可が必要です。

## ファイル（`src/MarbleOripa/`）

| | |
|---|---|
| `MarbleGame.js` | 組み込み口。オプション機能の登録 |
| `config/gameConfig.js` | 調整値のすべて（コース、ビー玉、推進力、障害物、壊れる壁、ボーナス、時間、効果） |
| `GameFlow.js` | 物理演算と進行（intro → roll → goal → result）。画面がなくても動く |
| `track/SpiralTrack.js` | **コースの形。** 描画も当たり判定も、ここの計算だけを使う |
| `track/TrackPhysics.js` | コースの壁の当たり判定 |
| `track/TrackRenderer.js`, `ObstacleRenderer.js` | コースと障害物の描画 |
| `physics/PhysicsManager.js` | Matter.js の世界と衝突の通知 |
| `physics/MarbleManager.js` | ビー玉の生成・消滅・増殖、数、コース上の位置 |
| `physics/TrackDrive.js` | コースに沿った推進力と、左右の揺れ |
| `physics/ObstacleManager.js` | 障害物 |
| `field/` | 虹色の六角形フィールドと、ビー玉の描画 |
| `rules/GameRules.js` | **破壊と増殖のルール。** 衝突の通知を受けて、何が起きるかを決める |
| `breakable/` | 壊れる壁（`BreakableWalls` が当たり判定と耐久値、`BreakableRenderer` が描画） |
| `bonus/` | 増殖ボーナス（`BonusPoints` が取得の検知、`BonusRenderer` が表示と演出） |
| `goal/GoalManager.js` | 中央ゴールの表示と、吸い込まれる演出 |
| `effects/` | 衝突の光、粒、破片、揺れ |
| `result/` | 玉の数の表示とカード公開。レアリティ別の演出は `revealStyles.js` の `play` に足す |
| `multiplier/MultiplierManager.js` | 倍率ポイント（標準は OFF。玉の数は変えない、光るだけの表示） |
| `MarbleScene.js` | 進行に合わせた演出とカメラ |

- コースの壁は 1 本のアルキメデスの螺旋です。1 周先の自分自身が内側の壁になるので、幅は常に一定で、交差もしません。周回数は `trackConfig` の `startRadius`・`pitch`・`goalRadius` で決まります。
- 障害物は `obstacleConfig` の `at`（スタート 0〜ゴール 1）と `side`（内側 -1〜外側 1）で置きます。種類は `pin` / `bump` / `spinner` / `bumper`。道幅の内側は 30、玉の直径は 14 なので、横に 16 以上の空きを残してください。
- 壊れる壁は `breakableConfig` の `at`・`rows`（段）・`cols`（列）・`hp`（耐久値）。ぶつかった玉は、壁が壊れなくても必ず消えます。`hp` が 2 以上のブロックは灰色で、傷つくとひびが濃くなります。
- ボーナスは `bonusConfig` の `at`・`value`。最初の玉が取った瞬間に、コース上の玉の総数が `value` 倍になり、ボーナスは消えます。
- 玉の色は `marbleConfig.colors` に `#rrggbb` で並べます。投入順に使い、分裂した玉は元の玉と同じ色です。当選結果とは関係ありません。
- 玉は `maxCount` を超えません。達している間は新しい投入も止まります。
- `onSound` の `wall` と `hit` は頻繁に呼ばれるので、鳴らす側で間引いてください。
- 推進力は加速を与えるだけで、位置は書き換えません。2.6 秒以上足止めされたときだけ、障害物を一時的にすり抜けさせます。
- 物理は 1/240 秒ずつ固定で進めるので、端末の描画速度で動きは変わりません。
- 端末が「視差効果を減らす」設定なら、画面を揺らしません。
