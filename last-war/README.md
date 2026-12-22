# ORIPA SAMPLE

オリパ向け 2D ゲーム演出 POC

オンラインオリパの開封演出として使う、ブラウザで動く自動演出です。
兵士の部隊がゾンビの群れ（とボス）を倒し、最後に景品カードが登場します。ランク（N / R / SR / SSR）ごとに演出の内容と長さ（約9〜18秒）が変わります。

- Vite + JavaScript
- Phaser 3（ゲーム描画・パーティクル・カメラ演出）
- GSAP（HTML UI・景品演出・リザルト）
- バックエンドや外部 API への依存なし

## 起動方法

Node.js 18 以上が必要です。

```bash
npm install
npm run dev        # 開発サーバー http://localhost:5173
```

スマートフォンの実機で確認するときは、同じ LAN にある PC で `npm run dev` を起動します。
ターミナルに表示される `Network: http://192.168.x.x:5173` をスマホのブラウザで開いてください。

本番ビルドは次のとおりです。

```bash
npm run build      # dist/ に出力（相対パスなので静的サーバーの任意の場所に置ける）
npm run preview    # ビルド結果の確認 http://localhost:4173
```

## 操作

| 操作 | 内容 | キーボード |
|---|---|---|
| START | 演出開始（待機画面のタップでも開始） | Enter |
| PAUSE / RESUME | 一時停止 / 再開 | Space |
| REPLAY | 最初から再生 | R |
| SKIP | 景品表示までスキップ | S |
| N / R / SR / SSR | 景品のレアリティを選ぶ（次の再生から反映） | — |

検証用の URL パラメータもあります。

| パラメータ | 例 | 内容 |
|---|---|---|
| `rarity` | `?rarity=SR` | 初期ランク（再生されるシナリオも変わる） |
| `autoplay` | `?autoplay=1` | 読み込み後に自動で再生 |
| `from` | `?from=9000` | 指定時刻（ms）から再生（自動再生） |
| `scale` | `?scale=1.3` | シナリオ全体の時間倍率 |

## ランク別の演出

ランクごとにシナリオ（タイムライン）が分かれていて、演出の格が結果のランクと一致します。
低ランクに見せかけて高ランクを出す、あるいはその逆といった「ガセ予兆」は入れていません。

| ランク | 意味 | 長さ | 演出 | シナリオ |
|---|---|---|---|---|
| N | ハズレ・最低賞 | 約9秒 | ゾンビの群れを倒すだけ。フラッシュなしで暗転し、結果表示も控えめ | `nScenario.js` |
| R | 小当たり | 約11秒 | グレネードを投げ込み、群れをまとめて吹き飛ばす派手な爆発 | `rScenario.js` |
| SR | 中当たり | 約15秒 | 中型ボス（緑）が登場し、ミサイルの特殊攻撃で撃破 | `srScenario.js` |
| SSR | 大当たり | 約18.5秒 | 赤いオーラの大型ボスに集中砲火と空爆。金色の大爆発、花火、豪華なカード演出 | `ssrScenario.js` |

ランクの選択は次の再生から反映されます。SKIP は再生中のランクのまま景品表示まで飛びます。

### SSR のタイムライン（例）

| 時刻 | action | 内容 |
|---|---|---|
| 0.0s | `fade_in` | 暗転からフェードイン、ステージ名表示 |
| 1.0s | `background_show` | 道路と背景がせり上がり、カメラが引く |
| 2.0s | `soldier_appear` | 兵士の部隊が画面下から駆け込む |
| 3.0s | `zombie_appear` | 奥からゾンビの群れが出現 |
| 4.0s | `shooting_start` | 射撃開始（この時点では外れ弾） |
| 5.0s | `shooting_hit` | 命中し、撃破も始まる |
| 7.0s | `zombie_explosion` | 残りのゾンビが連鎖爆発 |
| 8.2s | `boss_warning` | WARNING 表示 |
| 9.0s | `boss_appear` | 大型ボス（`variant: 'giant'`）が迫り、着地の衝撃 |
| 10.5s | `focus_fire` | 集中砲火（HP を 50% まで削る） |
| 12.0s | `special_attack` | 空爆（`type: 'airstrike'`）で HP をほぼ 0 に |
| 14.0s | `boss_defeat` | `power: 'mega'`：スロー、金色の連鎖爆発 |
| 15.3s | `victory_fireworks` | 花火 |
| 16.0s | `flash_blackout` | 金色の二段フラッシュから暗転 |
| 17.0s | `reward_reveal` | 景品カードが登場 |
| 18.3s | `result_show` | リザルト表示 |

### 使えるアクションと主なパラメータ

| action | params |
|---|---|
| `zombie_appear` | `count` 体数, `spread` 後続が出てくるまでの時間(ms) |
| `zombie_explosion` | `power`: `'small'`（その場で倒れる）/ `'medium'` / `'big'`, `grenade`: true でグレネード, `interval`, `banner` |
| `boss_appear` | `variant`: `'medium'` / `'giant'`, `duration` |
| `focus_fire` | `duration`, `to`: HP をどこまで削るか (0〜1) |
| `special_attack` | `type`: `'missile'` / `'airstrike'`, `count`, `interval`, `to`, `label` |
| `boss_defeat` | `power`: `'normal'` / `'mega'` |
| `victory_fireworks` | `count`, `interval` |
| `flash_blackout` | `duration`（フラッシュの色・強さはランクで自動的に変わる） |

ボスの大きさ・色・オーラは `gameConfig.js` の `ACTORS.boss.variants` で変えられます。

### カード演出のランク差

| | N | R | SR | SSR |
|---|---|---|---|---|
| 暗転前のフラッシュ | なし（静かに暗転） | 青 | 紫・長め | 金・二段・画面揺れ |
| 反転前の溜め | なし | 短い | ← | 長い |
| 放射光 | なし | 薄い | あり | 虹色 |
| 光の粒 | なし | 22 | 40＋漂う光 | 70＋漂う光 |
| 光の柱・画面揺れ | — | — | — | あり |
| 結果表示 | `RESULT` / `GET`（光なし） | `STAGE CLEAR` / `GET!` | ← | ← |

## 開発方法

### ディレクトリ構成

```text
src/
├── main.js                     起動、サービスの組み立て
├── config/gameConfig.js        画面・奥行き・素材・キャラ・レアリティの設定
├── scenes/
│   ├── BootScene.js            素材読み込み、仮素材の生成、アニメ定義
│   └── GameScene.js            演出本体（アクションの実装）
├── objects/                    Soldier / Zombie / BossZombie / Bullet / Background
├── effects/                    Explosion / ParticleEffect / ScreenEffect
├── controllers/
│   ├── TimelineController.js   シナリオを時刻どおりに実行する
│   ├── ResultController.js     景品演出・リザルト（HTML + GSAP）
│   └── PlaybackController.js   START / PAUSE / SKIP などの再生制御
├── scenarios/                  ランク別シナリオ（n / r / sr / ssr）、index.js で対応付け
├── ui/                         Hud（ゲーム中 UI）/ ControlPanel（操作パネル）/ StageLayout（画面サイズ合わせ）
├── graphics/ProceduralTextures.js  仮素材を Canvas で描く
├── assets/                     images / audio / cards
└── styles/style.css
```

### 責務の分け方

- `ControlPanel` はボタンを描いて `PlaybackController` のメソッドを呼ぶだけです。ゲームの中身には触れません。
- `PlaybackController` は Phaser のシーンと GSAP をまとめて開始・停止・再起動します。
- `TimelineController` はシナリオの時刻になったらアクション名のハンドラを呼ぶだけで、演出の中身は知りません。
- 各アクションの演出は `GameScene.createActions()` にあります。

### タイトルを変える

`src/config/gameConfig.js` の `APP_TITLE` を書き換えます。ブラウザタブ、待機画面のロゴ、プレイ中のステージ名にまとめて反映されます。

### 演出のタイミングを変える

`src/scenarios/` の各シナリオの `time`（ms）と `params` を編集します。
全体を一律に伸び縮みさせたいときは、`gameConfig.js` の `PLAYBACK.durationScale` を変えます（`?scale=` でも可）。

### 新しい演出（シナリオ）を足す

1. 既存のシナリオ（例：`srScenario.js`）を複製し、`timeline` を書き換えます。
2. 新しいアクションが必要なら、`GameScene.createActions()` にハンドラを追加します。
   - ハンドラは `(params, { instant, time })` を受け取ります。
   - `instant` は途中から再生したときに「状態だけ作る」ためのフラグです。背景・兵士の表示などが該当します。
3. `scenarios/index.js` でランクと対応付けます。

### Phaser と GSAP の使い分け

| Phaser | GSAP |
|---|---|
| キャラクター、弾、背景のスクロール | ステージ名・中央テキスト・ゲージ・ボス HP バー |
| パーティクル（爆発・煙・火花・破片） | 景品カードの登場（3D 回転・閃光・放射光・光の粒） |
| カメラのズーム・揺れ・フラッシュ・暗転 | リザルトパネル |

PAUSE では Phaser のシーンと `gsap.globalTimeline` を同時に止めるので、両者がずれることはありません。

### 素材の差し替え

いまの画像はすべて `src/graphics/ProceduralTextures.js` が Canvas で描いた仮素材です。
`src/assets/` に、`gameConfig.js` の `ASSETS` で決めたファイル名で画像を置くと、自動的にそちらが使われます。コードの変更は要りません。

| キー | ファイル | 形式 |
|---|---|---|
| soldier | `images/soldier.png` | 96×128 × 4フレーム横並び（背面・歩き） |
| zombie / zombieB | `images/zombie.png`, `images/zombie_b.png` | 96×128 × 4フレーム（正面・歩き） |
| boss | `images/boss.png` | 256×300 × 2フレーム |
| sky / ground | `images/sky.png`, `images/ground.png` | 390×272 / 390×576 の比率 |
| ruinA〜C, lamp, tree, wreck, barrier | `images/ruin_a.png` など | 任意サイズ（足元中央が基準） |
| bullet, muzzle, fx_* | `images/bullet.png` など | エフェクト用 |
| カード | `cards/n.svg` 〜 `cards/ssr.svg` | 63:88。PNG にするなら `REWARDS` の `image` も変える |

- キャラクターは透過 PNG で、足元の中央が基準点になるように描いてください。
- 表示サイズは `ACTORS.*.height` で決まるので、画像の解像度は自由です。
- 銃口の位置は `ACTORS.soldier.muzzle` で調整します（フレーム内の 0〜1 の座標）。
- 既存ゲームの画像・キャラクター・ロゴは使わず、オリジナル素材を使ってください。

### 画面サイズ

- **スマホ（縦長の画面）**：余白が出ないよう、ゲーム画面を横幅いっぱいに広げます。
  - 横幅は論理座標で 390 に固定し、高さを端末の縦横比に合わせて変えます（540〜1000）。
  - 地平線の位置、道路、キャラクターや爆発の大きさは、その高さに合わせて自動で計算し直します（`gameConfig.js` の `applyViewHeight`）。
  - カードは画面が低いときに小さくなり、結果パネルと重ならないように配置されます。
- **PC（横長の画面）**：スマホ相当（390×844）の画面を中央に表示し、操作パネルは右側に置きます。
- **画面回転などでサイズが変わったとき**：待機中や再生後はすぐ作り直します。再生中は拡大縮小だけで続け、次の再生から新しいサイズで描きます。
- 内部では 2 倍の解像度で描くので、高 DPI 端末でもぼやけません。
- HTML の UI は container query 単位（`cqw` / `cqh`）を使っているので、ゲーム画面と一緒に拡大・縮小します。

## 既知の制限・今後の課題

- 効果音・BGM は未実装です（`src/assets/audio/` だけ用意しています）。
- `?from=` による途中再生では、`fade_in`・`background_show`・`soldier_appear`・`flash_blackout` だけが状態を復元します。ゾンビやボスはその時刻以降に出るものだけが登場します。
- バンドルのほとんどは Phaser 本体です（gzip で約 360KB）。必要なら Phaser のカスタムビルドで減らせます。
