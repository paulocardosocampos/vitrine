import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // preserva o domínio acessado (aracatuba.localhost, campinas.localhost…) para a API resolver a região
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: false, xfwd: true },
      '/uploads': { target: 'http://localhost:3001', changeOrigin: false },
      '/sitemap.xml': { target: 'http://localhost:3001', changeOrigin: false },
      '/robots.txt': { target: 'http://localhost:3001', changeOrigin: false },
    },
  },
  build: {
    chunkSizeWarningLimit: 800,
  },
});
