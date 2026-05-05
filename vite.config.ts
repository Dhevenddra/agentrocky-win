import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve(__dirname, 'src/renderer'),
  plugins: [react()],
  base: './',
  build: {
    outDir: resolve(__dirname, 'dist/renderer'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        sprite: resolve(__dirname, 'src/renderer/sprite/index.html'),
        chat: resolve(__dirname, 'src/renderer/chat/index.html'),
      },
    },
  },
});
