import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Builds the Svelte islands and the shared Tailwind/shadcn stylesheet into
// dist/; scripts/copy-build.mjs then writes the stable files the
// server-rendered pages load (static/app.css, static/app.js and
// static/chunks/*.js), so the existing content-hash cache-buster keeps
// working.
export default defineConfig({
  base: '/static/',
  plugins: [tailwindcss(), svelte()],
  resolve: {
    alias: {
      $lib: path.resolve('./src/lib'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: '',
    cssCodeSplit: false,
    rollupOptions: {
      input: path.resolve('./src/main.ts'),
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: (asset) =>
          asset.names?.some((name) => name.endsWith('.css'))
            ? 'app.css'
            : 'assets/fonts/[name][extname]',
      },
    },
  },
});
