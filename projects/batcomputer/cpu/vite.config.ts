import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const rootDir = dirname(fileURLToPath(import.meta.url));

// Vite root is `source/`; production assets land in the project folder
// so `/projects/batcomputer/cpu/` serves the built app on the static site.
export default defineConfig({
  root: 'source',
  base: '/projects/batcomputer/cpu/',
  publicDir: false,
  build: {
    outDir: resolve(rootDir, '.'),
    emptyOutDir: false,
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    target: 'es2022'
  },
  server: {
    port: 5173,
    open: false
  },
  preview: {
    port: 4173
  }
});
