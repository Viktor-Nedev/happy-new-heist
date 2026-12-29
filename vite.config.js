import { defineConfig } from 'vite';

// Relative base: itch.io serves the game from a nested folder inside an iframe.
export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { port: 5188, strictPort: true, host: true },
});
