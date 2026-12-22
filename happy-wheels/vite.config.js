import { defineConfig } from 'vite';

export default defineConfig({
    // スマートフォン実機から LAN 経由で確認できるよう外部公開（last-war の 5173 と重ならないポート）
    server: { host: true, port: 5174 },
    preview: { host: true, port: 4174 },
    base: './',
    build: { chunkSizeWarningLimit: 2000 },
});
