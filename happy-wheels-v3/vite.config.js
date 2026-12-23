import { defineConfig } from 'vite';

export default defineConfig({
    // スマートフォン実機から LAN 経由で確認できるよう外部公開（既存 POC の 5173〜5175 と重ならないポート）
    server: { host: true, port: 5176 },
    preview: { host: true, port: 4176 },
    base: './',
    build: { chunkSizeWarningLimit: 2000 },
});
