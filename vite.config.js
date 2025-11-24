import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
    root: 'src',
    publicDir: '../public',
    build: {
        outDir: '../dist',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: path.resolve(__dirname, 'src/index.html'),
                marketplace: path.resolve(__dirname, 'src/marketplace.html'),
                agent: path.resolve(__dirname, 'src/agent.html'),
                upload: path.resolve(__dirname, 'src/upload.html'),
                login: path.resolve(__dirname, 'src/login.html'),
                dashboard: path.resolve(__dirname, 'src/dashboard.html'),
                settings: path.resolve(__dirname, 'src/settings.html'),
                admin: path.resolve(__dirname, 'src/admin.html'),
            },
        },
    },
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true,
            },
        },
    },
});
