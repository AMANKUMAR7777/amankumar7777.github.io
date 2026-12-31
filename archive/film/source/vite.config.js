import { defineConfig } from 'vite';
import { featured, more, groups } from './src/projects.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const link = (href, text, label, cls = 'key') =>
  `<a class="${cls}" href="${href}" target="_blank" rel="noopener" aria-label="${esc(label)}"${cls.includes('key') ? ' data-magnet' : ''}>${text}</a>`;

const work = () =>
  featured
    .map(
      (p) => `
        <section class="stop project" id="${p.id}" data-copy="${p.side}" data-stop aria-labelledby="${p.id}-title">
          <div class="pin">
            <div class="copy" data-tilt>
              <h2 id="${p.id}-title" class="big${/\S{10,}/.test(p.name) ? ' long' : ''}" data-title>${esc(p.name)}</h2>
              <p class="text" data-lines>${esc(p.text)}</p>
              <div class="foot" data-rise>
                ${p.demo ? link(p.demo, 'Open the demo', `Open the ${p.name} demo`, 'key hot') : ''}
                ${link(p.code, 'View the code', `View the ${p.name} code on GitHub`, p.demo ? 'key' : 'key hot')}
                <span class="stack">${esc(p.stack)}</span>
              </div>
            </div>
            <p class="subtitle"><span>${esc(p.model)}</span></p>
          </div>
        </section>`,
    )
    .join('');

const list = () =>
  more
    .map(
      (p) => `
            <li class="row" data-group="${p.group}">
              <h3><a class="row-main" href="${p.code}" target="_blank" rel="noopener">${esc(p.name)}</a></h3>
              <p>${esc(p.text)}</p>
              <span class="stack">${esc(p.stack)}</span>
              ${p.demo ? link(p.demo, 'Demo', `Open the ${p.name} demo`, 'line') : ''}
            </li>`,
    )
    .join('');

const filters = () =>
  [['all', 'Everything', more.length], ...Object.entries(groups).map(([k, v]) => [k, v, more.filter((p) => p.group === k).length])]
    .map(([k, v, n], i) => `<button type="button" class="chip" data-filter="${k}" aria-pressed="${i === 0}">${v} <span>${n}</span></button>`)
    .join('\n              ');

const ticks = () =>
  [['top', 'Opening'], ...featured.map((p) => [p.id, p.name]), ['more', 'More projects'], ['about', 'About'], ['contact', 'Contact']]
    .map(([id, name]) => `<a href="#${id}" data-tick="${id}"><svg class="cube" viewBox="0 0 20 22" aria-hidden="true"><use href="#cube" /></svg><span>${esc(name)}</span></a>`)
    .join('\n          ');

const scenes = () => featured.map((p) => `<a href="#${p.id}">${esc(p.name)}</a>`).join('\n        ');

export default defineConfig({
  base: './',
  publicDir: false,
  build: { outDir: '..', emptyOutDir: false, chunkSizeWarningLimit: 700 },
  plugins: [
    {
      name: 'content',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html.replace('<!--work-->', work).replace('<!--list-->', list).replace('<!--filters-->', filters).replace('<!--ticks-->', ticks).replace('<!--scenes-->', scenes),
      },
    },
  ],
});
