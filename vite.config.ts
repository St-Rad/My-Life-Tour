import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // In dev, forward lookup calls to the local worker so the browser never
      // sees an API key and never hits a cross-origin request.
      '/api': {
        target: process.env.MLT_PROXY_ORIGIN ?? 'http://127.0.0.1:8787',
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
