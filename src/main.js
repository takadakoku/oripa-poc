import '@fontsource/black-ops-one';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './styles/style.css';

import Phaser from 'phaser';
import { APP_TITLE, BASE_WIDTH, VIEW, RENDER_SCALE, PLAYBACK } from './config/gameConfig.js';
import BootScene from './scenes/BootScene.js';
import GameScene from './scenes/GameScene.js';
import { SCENARIOS } from './scenarios/index.js';
import Hud from './ui/Hud.js';
import ControlPanel from './ui/ControlPanel.js';
import StageLayout from './ui/StageLayout.js';
import ResultController from './controllers/ResultController.js';
import PlaybackController from './controllers/PlaybackController.js';

// URL パラメータ（検証用）: ?rarity=SR&scale=1.2&autoplay=1&from=9000
const query = new URLSearchParams(location.search);

async function boot() {
    // Phaser のテキストで使うフォントを先に読み込む
    await Promise.race([
        document.fonts.load('20px "Black Ops One"'),
        new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => {});

    document.title = APP_TITLE;
    document.querySelectorAll('[data-title]').forEach((el) => {
        el.textContent = APP_TITLE;
    });

    const stage = document.getElementById('stage');
    const panel = new ControlPanel(document.getElementById('panel'));
    // 画面の空き領域に合わせてゲーム画面の高さを決める（Phaser の生成より先に）
    const layout = new StageLayout({ area: stage.parentElement, stage });
    const hud = new Hud(document.getElementById('hud'));
    const result = new ResultController({
        reveal: document.getElementById('reveal'),
        result: document.getElementById('result'),
    });

    const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: 'game',
        width: BASE_WIDTH * RENDER_SCALE,
        height: VIEW.height * RENDER_SCALE,
        backgroundColor: '#000000',
        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        render: { antialias: true, powerPreference: 'high-performance' },
        // フレーム時間の平滑化を切り、重い端末でも演出の進行を実時間に合わせる
        fps: { smoothStep: false },
        input: { mouse: false, touch: false, keyboard: false, gamepad: false },
        banner: false,
        scene: [BootScene, GameScene],
    });
    game.registry.set('services', { hud, result });
    layout.attach(game);

    const playback = new PlaybackController({
        game,
        hud,
        result,
        stage,
        scenarios: SCENARIOS,
        rarity: query.get('rarity')?.toUpperCase() ?? 'SSR',
        durationScale: Number(query.get('scale')) || PLAYBACK.durationScale,
    });
    panel.connect(playback);

    // 画面回転などで高さが変わったとき：待機中・終了後はすぐ作り直し、再生中は次の再生で反映
    layout.canRebuild = () => ['loading', 'idle', 'finished'].includes(playback.state);
    layout.onRebuild = () => {
        if (playback.state === 'idle' || playback.state === 'finished') {
            playback.scene.scene.restart({ mode: 'idle' });
        }
    };
    playback.beforePlay = () => layout.applyPending();

    // 待機画面をタップしても開始できる
    document.getElementById('idle').addEventListener('click', () => playback.start());

    if (query.has('autoplay') || query.has('from')) {
        playback.onChange((p) => {
            if (p.state === 'idle' && !p.autoplayed) {
                p.autoplayed = true;
                p.play(Number(query.get('from')) || 0);
            }
        });
    }

    // デバッグ用
    window.__oripa = { game, playback, layout };
}

boot();
