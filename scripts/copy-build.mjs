// Publish the built Vite entry, CSS, lazy chunks and brotli sidecars at the
// stable paths the server loads into memory. The server falls back to
// gzip-compressing in memory when a .br sidecar is absent.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { resolve } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const built = resolve(root, 'dist');
const staticDir = resolve(root, 'static');
mkdirSync(staticDir, { recursive: true });

for (const name of ['app.css', 'app.js']) {
  copyFileSync(resolve(built, name), resolve(staticDir, name));
}

const chunksBuilt = resolve(built, 'chunks');
// app.js is copied to /static/app.js, so its relative chunk imports resolve to
// /static/chunks/*.js.
const chunksOut = resolve(staticDir, 'chunks');
rmSync(chunksOut, { recursive: true, force: true });
mkdirSync(chunksOut, { recursive: true });
if (existsSync(chunksBuilt)) {
  for (const name of readdirSync(chunksBuilt)) {
    if (name.endsWith('.js')) {
      copyFileSync(resolve(chunksBuilt, name), resolve(chunksOut, name));
    }
  }
}

function writeBrotli(file) {
  if (!existsSync(file)) return;
  const body = readFileSync(file);
  const compressed = brotliCompressSync(body, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_SIZE_HINT]: body.length
    }
  });
  writeFileSync(`${file}.br`, compressed);
}

// Self-hosted fonts stay at stable /static/assets/fonts/ paths referenced by
// the stylesheet and preload links.
const fontsBuilt = resolve(built, 'assets/fonts');
const fontsOut = resolve(staticDir, 'assets/fonts');
mkdirSync(fontsOut, { recursive: true });
if (existsSync(fontsBuilt)) {
  for (const name of readdirSync(fontsBuilt)) {
    if (name.endsWith('.woff2')) {
      copyFileSync(resolve(fontsBuilt, name), resolve(fontsOut, name));
    }
  }
}

writeBrotli(resolve(staticDir, 'app.css'));
writeBrotli(resolve(staticDir, 'app.js'));
for (const name of readdirSync(chunksOut)) {
  writeBrotli(resolve(chunksOut, name));
}

console.log('Copied app.css, app.js, lazy chunks and brotli sidecars to static');
