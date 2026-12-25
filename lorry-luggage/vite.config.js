import { defineConfig } from 'vite';

export default defineConfig({
    base: './', // サブディレクトリに置いても動くよう相対パスで出力
    server: { host: true, port: 5179 },
    preview: { host: true, port: 4179 },
    build: { chunkSizeWarningLimit: 5400 }, // 物理演算（Rapier）の WASM を含む
});
