import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@api':        path.resolve(__dirname, 'src/api'),
      '@auth':       path.resolve(__dirname, 'src/auth'),
      '@components': path.resolve(__dirname, 'src/components'),
      '@hooks':      path.resolve(__dirname, 'src/hooks'),
      '@pages':      path.resolve(__dirname, 'src/pages'),
      '@config':     path.resolve(__dirname, 'src/config'),
      '@utils':      path.resolve(__dirname, 'src/utils'),
      '@context':    path.resolve(__dirname, 'src/context'),
      '@router':     path.resolve(__dirname, 'src/router'),
      '@styles':     path.resolve(__dirname, 'src/styles'),
      '@assets':     path.resolve(__dirname, 'src/assets'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
});
