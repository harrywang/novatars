import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // served from https://harrywang.github.io/novatars/
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // the site always uses the package's own source from this repo
      novatars: path.resolve(__dirname, '../src/index.js'),
    },
  },
  server: { port: 5174, fs: { allow: ['..'] } },
  // React, Radix and the avatar drawings: about 190 kB gzipped, fine for one page
  build: { chunkSizeWarningLimit: 700 },
});
