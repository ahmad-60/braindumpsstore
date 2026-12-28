import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages project sites are served from /<repo>/; local dev stays at /.
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
    allowedHosts: ['.trycloudflare.com'],
    headers: { 'X-Robots-Tag': 'noindex, nofollow' },
  },
});
