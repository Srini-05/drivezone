import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/online': {
        target: loadEnv(mode, process.cwd(), 'MULTIPLAYER_').MULTIPLAYER_PROXY_TARGET || 'http://127.0.0.1:2567',
        ws: true,
        rewrite: (path) => path.replace(/^\/online/, ''),
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          physics: ['@dimforge/rapier3d-compat'],
          three: ['three'],
        },
      },
    },
  },
}));
