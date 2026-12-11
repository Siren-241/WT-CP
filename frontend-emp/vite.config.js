import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@api': path.resolve(rootDir, 'src/api'),
      '@auth': path.resolve(rootDir, 'src/auth'),
      '@components': path.resolve(rootDir, 'src/components'),
      '@config': path.resolve(rootDir, 'src/config'),
      '@context': path.resolve(rootDir, 'src/context'),
      '@hooks': path.resolve(rootDir, 'src/hooks'),
      '@pages': path.resolve(rootDir, 'src/pages'),
      '@router': path.resolve(rootDir, 'src/router'),
      '@styles': path.resolve(rootDir, 'src/styles'),
      '@utils': path.resolve(rootDir, 'src/utils'),
    },
  },
  server: {
    port: 3001,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
