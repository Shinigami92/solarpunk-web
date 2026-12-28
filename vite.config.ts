import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/solarpunk-web/',
  plugins: [vue()],
  server: { port: 47920, strictPort: true, host: '127.0.0.1' },
  preview: { port: 47921, strictPort: true, host: '127.0.0.1' },
  build: { target: 'esnext', chunkSizeWarningLimit: 4000 },
  worker: { format: 'es' },
  // Some tests build large parts of the city, which takes a while on a busy or slow computer.
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 120000,
    hookTimeout: 180000,
  },
});
