import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Rutas relativas para GitHub Pages
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    minify: true
  }
});
