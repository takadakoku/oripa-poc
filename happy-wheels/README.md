# 落下演出 POC

オリパの開封演出として使う、縦型の物理落下演出です。
人型のラグドールがトゲに当たりながら落ち、レアリティごとに決まった深度で終わります。N / R / SR / SSR は途中でゲームオーバー、UR だけが最下部のゴールに着き、そのあと最終スコアと当選カードが自動で同時に表示されます。仕様は [specification.md](specification.md)、見た目とキャラクターは [visual_change.md](visual_change.md)、終了地点とスコアは [レアリティ別進行システム変更仕様書](オリパ落下ゲーム・レアリティ別進行システム変更仕様書.md)、結果画面は [スコア・カード同時表示への仕様変更](スコア・カード同時表示への仕様変更.md) を参照してください（後のものほど優先）。体のパーツの分離は [身体パーツ分離演出 追加仕様](<ラグドール・身体パーツ分離演出 追加仕様.md>)、ハンマーなどのギミックとカメラ演出は [追加演出仕様書](オリパ落下ゲーム・追加演出仕様書.md) にあります。

- Vite + JavaScript / Phaser 3 + Matter.js（落下・衝突・エフェクト）/ GSAP（結果画面）
- 軌道は毎回変わりますが、終了深度とスコアは必ず下の値になります

| | 終了深度 | 最終スコア | 終わり方 | 落下時間の中央値 |
|---|---:|---:|---|---:|
| N | 15m | 200 | ゲームオーバー | 約 1 秒 |
| R | 35m | 800 | ゲームオーバー | 約 5 秒 |
| SR | 55m | 2,750 | ゲームオーバー | 約 10 秒 |
| SSR | 80m | 8,000 | ゲームオーバー | 約 13 秒 |
| UR | 100m | 20,000 | ゴール | 約 14 秒 |

## 起動方法

```bash
npm install
npm run dev      # http://localhost:5174（同じ LAN のスマホからも開ける）
npm run build    # dist/ に出力
```

画面下のボタンでランクを選べます（確認用ページだけの機能）。URL でも指定できます: `?rarity=UR&autoplay=1`

## サイトへの組み込み

`src/FallGame.js` が独立したコンポーネントです。渡した要素の大きさに合わせて表示します（要素には高さが必要）。

```javascript
import FallGame from './FallGame.js';

const game = new FallGame(document.getElementById('game'), {
    rarity: 'SSR',
    card: { name: 'カード名', image: 'https://example.com/card.png', result: 'SSR賞 当選！' }, // 省略時は仮カード
    onComplete: ({ rarity, card, reason, time, depth, score }) => {},
    onClose: () => {},
});
```

| メソッド | 内容 |
|---|---|
| `start({ rarity, card })` | 開始。引数を渡すと当選結果を差し替えてから始める |
| `skip()` | 落下中は結果画面へ、結果画面の演出中は最後まで飛ばす |
| `replay()` | 同じ結果でもう一度 |
| `close()` | 結果画面を閉じて開始画面に戻る |
| `setResult({ rarity, card })` | 次の開始で使う結果を設定 |
| `destroy()` | 破棄 |

**当選結果は外から渡した値だけで決まります。** 物理演算の成り行きは結果に影響しません。未定義のランクを渡すとエラーになります。

流れは 落下 → ゲームオーバー / ゴールの演出 → 結果画面（スコアとカードを同時に表示）で、操作は不要です。`onComplete` は結果画面の演出が終わったとき、`onClose` は「結果画面を閉じる」が押されて開始画面に戻ったときに呼ばれます。

`reason` は `gameover` / `goal` / `skip`（落下を飛ばした）/ `timeout`（落下が終わらない場合の打ち切り）/ `out`（場外）/ `watchdog`（描画が止まった場合、50 秒）のいずれかです。どの場合も `depth` と `score` は当選レアリティの値になり、結果画面まで進めます。落下が 20 秒を超えると、トゲをすり抜けさせて終了地点まで落とします。

## 変更したいとき

| 変えたいもの | 場所 |
|---|---|
| キャラクター・トゲ・背景の画像 | `config/gameConfig.js` の `ASSETS` にあるファイル名で `src/assets/images/` に置く |
| 終了深度・ゲームオーバー演出・深度ごとの背景とトゲ | `config/rarities.js` の `end` / `look` |
| スコアテーブル / 最下部の深度 | `config/gameConfig.js` の `SCORE_TABLE` / `DEPTH` |
| トゲの大きさ・段数・跳ね方 | `config/gameConfig.js` の `STAGE` |
| 体の構成（パーツの大きさ・関節の位置と可動域） | `config/ragdoll.js` |
| 体の大きさ・脱力の長さ・関節の力 | `config/gameConfig.js` の `CHARACTER` |
| 落下中にパーツが分離する強さ・個数（ゲームオーバー時は必ず全部） / 飛ぶ速さ・消えるまでの時間 | `config/rarities.js` の `sever` / `config/gameConfig.js` の `LOOSE` |
| 衝突の強さの基準・画面揺れ | 同 `IMPACT` |
| 重力・速度・時間制限 | 同 `PHYSICS` / `LIMITS` |
| 血しぶきの量・色 | 同 `BLOOD`（動きは `effects/BloodEffect.js`） |
| 特殊ギミックの配置・壁の反射の有無 | `config/rarities.js` の `gimmicks` / `wallBounce` |
| ギミックの大きさ・強さ / 種類の追加 | `config/gameConfig.js` の `GIMMICKS` / `gimmicks/index.js` |
| 壁の反射・ズームとスロー・コンボ | `config/gameConfig.js` の `WALL` / `FOCUS` / `COMBO` |
| 障害物の種類 | `stage/Stage.js` の `OBSTACLES` に追加し、`stage/layout.js` で配置 |
| レアリティの追加・演出の強さ | `config/rarities.js` |
| 結果画面の長さ・カードの回転・光の強さ | `config/rarities.js` の `reveal` |
| 結果画面の内容 / ゴール演出の追加 | `ui/ResultScreen.js` / `effects/endEffects.js` |

`src/` からの相対パスです。画像が置かれていないものは `graphics/textures.js` が仮素材を描きます。

トゲの間隔は `STAGE.clearance` で胴体より広く取っています。手足が引っかかって止まったときは、短時間だけトゲをすり抜けさせて外します。`CHARACTER.scale` やトゲの大きさを大きく変えたときは、途中で止まらないか確認してください。

## 未対応

- 効果音・BGM
- カード画像は仮素材
