import { defineConfig } from 'vite';

export default defineConfig({
    // スマートフォン実機から LAN 経由で確認できるよう外部公開
    server: { host: true, port: 5173 },
    preview: { host: true, port: 4173 },
    base: './',
    build: {
        chunkSizeWarningLimit: 2000,
    },
});
