import { defineConfig } from 'vite';

export default defineConfig({
    base: './', // サブディレクトリに置いても動くよう相対パスで出力
    server: { host: true, port: 5177 },
    preview: { host: true, port: 4177 },
    build: { chunkSizeWarningLimit: 1600 }, // Phaser 本体が大きい
});
