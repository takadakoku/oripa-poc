# SPIKE DROP（オリパ演出 POC）

トゲだらけの曲がりくねった縦穴を落ちていく、オリパの開封演出です。N〜SSR は途中のトゲに引っかかってゲームオーバー、UR だけが最下部に到達し、そのあとカードが出現します。仕様は [開発仕様書](<docs/spec-history/SPIKE DROP｜オリパ演出POC開発仕様書.md>) と [修正仕様書 1.1](<docs/spec-history/SPIKE DROP｜落下演出・レアリティ別挙動 修正仕様書.md>)、[修正仕様書 1.2](<docs/spec-history/SPIKE DROP｜身体破損・ゲームオーバー判定 修正仕様書.md>)、[修正仕様書 1.3](<docs/spec-history/SPIKE DROP｜グラフィックデザイン修正仕様書.md>)、[修正指示 1.4](<docs/spec-history/SPIKE DROP｜キャラクターグラフィック修正指示 v1.4.md>) を参照してください（新しいものほど優先）。

v3 は、ゲームの流れと当選結果の扱いを v2 のまま変えず、絵・動き・UI を [OpenWheels](https://github.com/officialmelon/OpenWheels)（MIT）を参考に作り直した版です。コードや素材は流用していません。[解析結果](docs/1-解析結果.md) / [デザイン仕様書](docs/2-デザイン仕様書.md)

Vite + JavaScript / Phaser 3 + Matter.js。キャラクター・背景・効果音はすべてコードで作った仮素材で、画像や音声のファイルなしで動きます。

## 起動方法

```bash
npm install
npm run dev      # http://localhost:5176（同じ LAN のスマホからも開ける）
npm run build    # dist/ に出力
```

画面下のバーでレアリティとキャラクターを選べます（確認用ページだけの機能）。URL でも指定できます: `?rarity=UR&character=bicycle&autoplay=1`

## サイトへの組み込み

`src/spike-drop/` が独立したモジュールです。渡した要素の大きさに合わせて表示します（要素には高さが必要）。

```javascript
import SpikeDropGame from './spike-drop/SpikeDropGame.js';

const game = new SpikeDropGame(container, {
    rarity: 'SSR',
    card: { id: 1001, name: 'サンプルカード', image: '/assets/cards/sample.jpg', rarity: 'SSR' },
    character: 'random', // bicycle / wheelchair / segway / skateboard / random
    soundEnabled: true,
    onStateChange: (state, prev) => {},
    onReveal: ({ card, rarity }) => {},                      // カードが出現した瞬間
    onFinish: ({ card, rarity, character, skipped }) => {},  // 公開演出の終わり
});
game.start();
```

| メソッド | 内容 |
|---|---|
| `start()` | 演出開始。生成直後に呼んでもよい |
| `skip()` | 落下を省略してカードを公開。公開演出中なら最後まで飛ばす |
| `replay()` | 同じカード・キャラクター・乱数でもう一度（抽選も選び直しもしない） |
| `reset(options?)` | 初期状態に戻す。`options` で次の当選結果に差し替えられる。`random` のキャラクターは選び直す |
| `setSound(enabled)` | 音の ON / OFF |
| `destroy()` | 破棄 |

- **当選結果は外から渡した値だけで決まります。** 物理演算の成り行きは結果に影響しません。未定義のレアリティや、`rarity` と `card.rarity` の不一致はエラーになります。
- 別ドメインのカード画像には、配信側の CORS 許可が必要です。読み込めないときは無地のカードを出して演出を続けます。
- ブラウザの制限により、利用者が一度画面に触れるまで音は鳴りません。

状態は `READY → START → FALLING ⇄ DAMAGING` のあと、UR は `LANDING`、それ以外は `STRUGGLING → GAME_OVER` を経て、`CARD_REVEAL → FINISHED` と進みます。

## レアリティ別の演出

| | 終わり方 | 深さ | カード公開までの目安 | 特徴 |
|---|---|---:|---:|---|
| N | ゲームオーバー | 20% | 約 19 秒 | 少ない接触で壊れる |
| R | ゲームオーバー | 35% | 約 27 秒 | |
| SR | ゲームオーバー | 50% | 約 35 秒 | トゲのすぐ横を通ると「ギリギリ！」 |
| SSR | ゲームオーバー | 75% | 約 47 秒 | 大きく壊れながら落ち、頭や下半身を失って終わることが多い |
| UR | 最下部に到達 | 100% | 約 53 秒 | トゲを壊して突破する。頭や下半身を失っても落ち続ける |

- **落下:** 普段は横の速度を抑えてまっすぐ落とし、トゲに当たった直後だけ抑えるのをやめます（`systems/FallDirector.js`）。くねった壁のほうが進路に出てくるので、左右に動かさなくてもトゲに当たります。
- **時間:** `targetDuration` に合うよう、落下速度を自動で少しずつ増減します。
- **破損:** トゲに当たったパーツに傷が溜まり、限界を超えると外れます。手足は「ひじ・ひざから先」→「付け根」の 2 段階です。そのパーツを今は外せないときは、いちばん近い外せるパーツが代わりに傷みます。パーツの状態は `ATTACHED → DAMAGED → DETACHED` と進み、元には戻りません（`systems/DamageSystem.js`）。
- **ゲームオーバー（非 UR）:** 頭か胴体（腰から下がちぎれる）を失うか、目標の深さに着くと、触れたトゲに引っかかります。致命的パーツは `criticalFrom` の深さまでは外れないので、早く終わりすぎません。接触回数は数えるだけで、判定には使いません。
- **引っかかり:** 目標の深さの手前で、落ちてくる位置に合わせてトゲ付きの出っ張りを作り、触れた瞬間に胴体の 1 点をトゲに留めます。ぶら下がり方や揺れ方は物理演算です（`systems/StruggleSystem.js`）。
- **UR:** 当たったトゲは必ず壊れ、ゲームオーバーの処理は動きません。

## 絵と動き

- **絵:** 輪郭線を使わず、基本色の面に角ばった影を重ねます（`graphics/ink.js`）。横顔（`faceArt.js`）は、ゲーム中の頭・メニューの胸像・選択アイコンで共用します。
- **体:** 頭・胸・骨盤・腕と脚の各 2 節の、計 11 個の剛体です。関節の可動域は人体に近く、肘と膝は逆に曲がりません（`CharacterBase.js` の `RANGE`）。
- **血:** 赤い点が体の速度を引き継いで飛び、切り口からしばらく流れます（`effects/BloodEffect.js`、量は `gameConfig.js` の `BLOOD`）。
- **ステージ:** 深さで 5 段階に地層の色が変わります（`graphics/stageArt.js` の `STRATA`）。
- **UI:** メニュー・ポーズ・終了画面などは、すべて Phaser の `scenes/UIScene.js` で描きます。挑戦者を選べるのは `character: 'random'` のときだけで、当選結果には影響しません。
- **キーボード:** Enter = 決定、Esc = ポーズ、S = スキップ、M = 音。
- **書体:** 端末に入っている書体を使います。ロゴなどのスラブセリフは、端末によって形が少し変わります。

## 変更したいとき

`src/spike-drop/` 以下のファイルです。

| 変えたいもの | 場所 |
|---|---|
| 壊れるパーツと壊れにくさ、致命的パーツ、レアリティ別の終わる深さ・外れる数・もがく時間 | `config/damageConfig.js` |
| レアリティ別の落下時間・速度・反動・スロー・カード公開 | `config/rarityConfig.js` |
| キャラクターの重さ・姿勢・乗り物の寸法・色 | `config/characterConfig.js` |
| 壁のくねり方とトゲの配置パターン、ステージの長さ、もがき方、物理の共通設定 | `config/gameConfig.js` |
| 効果音の音量 | `config/soundConfig.js` |
| ボタンやメニューの配置 | `scenes/UIScene.js` |
| 絵 | `graphics/`、または `assets/` に画像を置いて差し替え |

`assets/` に同じ名前のファイルを置くと、仮素材と差し替わります（画像は png / jpg / webp / svg、音声は mp3 / ogg / wav / m4a）。

- `assets/characters/<キャラクター>/<パーツ>_<状態>.png` — 例: `bicycle/head_scream.png`。頭は `calm` / `scream` / `dead`、他は `ok` / `hurt`
- `assets/spikes/<種類>.png` と `<種類>_blood.png`（刺さったトゲ）、`<種類>_spot.png`（その隣） — 種類は `short` / `mid` / `long` / `hook`。先端が右向き
- `assets/backgrounds/`、`assets/effects/` — 名前は `graphics/stageArt.js`
- `assets/sounds/<キー>.mp3` — キーは `config/soundConfig.js`
