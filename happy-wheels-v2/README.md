# SPIKE DROP（オリパ演出 POC）

トゲだらけの曲がりくねった縦穴を落ちていく、オリパの開封演出です。N〜SSR は途中のトゲに引っかかってゲームオーバー、UR だけが最下部に到達し、そのあとカードが出現します。仕様は [開発仕様書](<SPIKE DROP｜オリパ演出POC開発仕様書.md>) と [修正仕様書 1.1](<SPIKE DROP｜落下演出・レアリティ別挙動 修正仕様書.md>)（こちらが優先）を参照してください。

Vite + JavaScript / Phaser 3 + Matter.js。キャラクター・背景・効果音はすべてコードで作った仮素材で、画像や音声のファイルなしで動きます。

## 起動方法

```bash
npm install
npm run dev      # http://localhost:5175（同じ LAN のスマホからも開ける）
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
| N | ゲームオーバー | 20% | 約 19 秒 | 壊れやすい |
| R | ゲームオーバー | 35% | 約 27 秒 | |
| SR | ゲームオーバー | 50% | 約 35 秒 | トゲのすぐ横を通ると「ギリギリ！」 |
| SSR | ゲームオーバー | 75% | 約 49 秒 | 途中で一度、全身が復活する |
| UR | 最下部に到達 | 100% | 約 53 秒 | トゲを壊して突破する |

- **落下:** 普段は横の速度を抑えてまっすぐ落とし、トゲに当たった直後だけ抑えるのをやめます（`systems/FallDirector.js`）。くねった壁のほうが進路に出てくるので、左右に動かさなくてもトゲに当たります。
- **時間:** `targetDuration` に合うよう、落下速度を自動で少しずつ増減します。
- **引っかかり:** 目標の深さの手前で、落ちてくる位置に合わせてトゲ付きの出っ張りを作り、触れた瞬間に胴体の 1 点をトゲに留めます。ぶら下がり方や揺れ方は物理演算です（`systems/StruggleSystem.js`）。
- **UR:** 当たったトゲは必ず壊れ、ゲームオーバーの処理は動きません。

## 変更したいとき

`src/spike-drop/` 以下のファイルです。

| 変えたいもの | 場所 |
|---|---|
| レアリティ別の結果・深さ・時間・もがく時間・速度・反動・分離確率・スロー・カード公開 | `config/rarityConfig.js` |
| キャラクターの重さ・姿勢・乗り物の寸法・色 | `config/characterConfig.js` |
| 壁のくねり方とトゲの配置パターン、ステージの長さ、もがき方、物理の共通設定 | `config/gameConfig.js` |
| 効果音の音量 | `config/soundConfig.js` |
| 絵 | `graphics/`、または `assets/` に画像を置いて差し替え |

`assets/` に同じ名前のファイルを置くと、仮素材と差し替わります（画像は png / jpg / webp / svg、音声は mp3 / ogg / wav / m4a）。

- `assets/characters/<キャラクター>/<パーツ>_<状態>.png` — 例: `bicycle/head_scream.png`。頭は `calm` / `scream` / `dead`、他は `ok` / `hurt`
- `assets/spikes/<種類>_<0 か 1>.png` — 例: `normal_0.png`（先端が右向き）
- `assets/backgrounds/`、`assets/effects/` — 名前は `graphics/stageArt.js`
- `assets/sounds/<キー>.mp3` — キーは `config/soundConfig.js`
