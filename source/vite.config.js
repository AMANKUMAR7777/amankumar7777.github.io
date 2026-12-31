import { defineConfig } from 'vite';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { homeHead, homeBody, extraFiles } from './pages.js';

const OUT = resolve(import.meta.dirname, '..');

export default defineConfig({
  base: '/',
  publicDir: false,
  build: { outDir: OUT, emptyOutDir: false, chunkSizeWarningLimit: 900, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  plugins: [{
    name: 'pages',
    buildStart() { rmSync(resolve(OUT, 'assets'), { recursive: true, force: true }); },
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('<!--head-->', homeHead).replace('<!--body-->', homeBody),
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const names = Object.keys(bundle);
        const css = `/${names.find((n) => n.endsWith('.css'))}`;
        const font = `/${names.find((n) => /latin-wght-normal.*\.woff2$/.test(n))}`;
        const js = `/${names.find((n) => n.endsWith('.js'))}`;
        const page = bundle['index.html'];
        page.source = page.source.replace('</title>', `</title>\n    <link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin>`);
        for (const [name, text] of Object.entries(extraFiles(css, font, js))) {
          const to = resolve(OUT, name);
          mkdirSync(dirname(to), { recursive: true });
          writeFileSync(to, text);
        }
      },
    },
  }],
});
