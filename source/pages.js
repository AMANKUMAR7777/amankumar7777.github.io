// Turns content.js into complete HTML, so every word is there without JavaScript.
import { SITE, EMAIL, PROFILES, featured, games, groups, faq } from './content.js';
import { MASKS, DEFAULT_MASK } from './src/masks.js';
import { BOARD, STOPS, PATH, PATH_LENGTH, STOP_DIST } from './src/layout.js';

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const out = (href) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '');
const key = (href, text, label, hot) => `<a class="key${hot ? ' hot' : ''}" href="${href}"${out(href)}${label ? ` aria-label="${esc(label)}"` : ''}>${text}</a>`;

const maskCss = Object.entries(MASKS)
  .map(([id, m]) => `${id === DEFAULT_MASK ? ':root,' : ''}[data-mask=${id}]{--field:${m.field};--deep:${m.deep};--ink:${m.ink};--soft:${m.soft};--key:${m.key};--key-ink:${m.keyInk};color-scheme:${id === 'white' ? 'light' : 'dark'}}`)
  .join('');
const maskJs = `(function(d){try{var m=localStorage.getItem('mask');if(/^(${Object.keys(MASKS).join('|')})$/.test(m))d.dataset.mask=m}catch(e){}})(document.documentElement)`;

const person = {
  '@type': 'Person',
  '@id': `${SITE}#person`,
  name: 'Aman Kumar',
  givenName: 'Aman',
  familyName: 'Kumar',
  alternateName: 'AMANKUMAR7777',
  url: SITE,
  image: `${SITE}og.jpg`,
  email: `mailto:${EMAIL}`,
  jobTitle: 'Developer',
  description: 'Aman Kumar is a developer and Class 11 student in India who builds local AI tools, Rust programs, shaders and browser games.',
  disambiguatingDescription: 'Developer of HoneLM, Lumenquill, SiftAI and Paper Drive Storage, known on GitHub as AMANKUMAR7777.',
  homeLocation: { '@type': 'Country', name: 'India' },
  knowsAbout: ['Local language models', 'Rust', 'Python', 'JavaScript', 'TypeScript', 'WebGL', 'GLSL', 'Computer graphics', 'Linux'],
  sameAs: PROFILES.map((p) => p[1]),
};
const website = { '@type': 'WebSite', '@id': `${SITE}#website`, url: SITE, name: 'Aman Kumar', inLanguage: 'en', publisher: { '@id': `${SITE}#person` } };
const ld = (graph) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;

export function head({ title, desc, path, image, imageAlt, type = 'website', graph }) {
  const url = SITE + path;
  return `<meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(desc)}">
    <meta name="author" content="Aman Kumar">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
    <meta name="theme-color" content="${MASKS[DEFAULT_MASK].field}">
    <link rel="canonical" href="${url}">
    <link rel="me" href="${PROFILES[0][1]}">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="alternate icon" href="/favicon.png" type="image/png">
    <meta property="og:type" content="${type}">
    <meta property="og:site_name" content="Aman Kumar">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(desc)}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${SITE}${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${esc(imageAlt)}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:creator" content="@AMANKUM49168830">
    <style>${maskCss}</style>
    <script>${maskJs}</script>
    ${ld(graph)}`;
}

const topbar = (home) => `<a class="skip" href="#${home ? 'honelm' : 'main'}">Skip to ${home ? 'projects' : 'content'}</a>
    <header class="top">
      <a class="name" href="/"${home ? ' aria-current="page"' : ''}>Aman Kumar</a>
      <nav aria-label="Main">
        <a href="${home ? '' : '/'}#honelm">Work</a>
        <a href="${home ? '' : '/'}#more">Games</a>
        <a href="/about.html">About</a>
        <a href="${home ? '' : '/'}#contact">Contact</a>
      </nav>
    </header>`;
const footer = `<footer class="foot">
      <p>Aman Kumar, India</p>
      <nav aria-label="Footer">
        <a href="/about.html">About Aman Kumar</a>
        ${PROFILES.map(([n, u]) => `<a href="${u}" rel="me noopener" target="_blank">${n}</a>`).join('\n        ')}
        <a href="/archive/film/">Previous site</a>
      </nav>
    </footer>`;

const reach = (i) => (STOP_DIST[i] / PATH_LENGTH).toFixed(4);
const project = (p, i) => `
      <section class="project" id="${p.id}" data-stop data-img="${p.id}" data-reach="${reach(i + 1)}" aria-labelledby="${p.id}-title">
        <div class="pin"><div class="card">
          <h2 id="${p.id}-title"${/\S{9,}/.test(p.name) ? ' class="long"' : ''}>${esc(p.name)}</h2>
          <p class="kind">${esc(p.kind)}</p>
          <p class="text">${esc(p.text)}</p>
          ${p.id === 'honelm' ? `<fieldset class="swap"><legend class="sr">Compare the 80 test cases on the board</legend>
            <label><input type="radio" name="passes" value="single">One pass: 56 right</label>
            <label><input type="radio" name="passes" value="verified" checked>HoneLM: 74 right</label>
          </fieldset>` : ''}
          <div class="keys">
            ${p.demo ? key(p.demo, 'Open the demo', `Open the demo: ${p.name}`, true) : ''}
            ${key(`/projects/${p.id}/`, 'How it works', `How it works: ${p.name}`, !p.demo)}
            ${key(p.code, 'Code', `Code on GitHub: ${p.name}`)}
          </div>
          <p class="seen">${esc(p.model)}${p.id === 'pi-cpu-gpu' ? ' <span id="pi-now"></span>' : ''}</p>
        </div></div>
      </section>`;

function map() {
  const w = BOARD.x1 - BOARD.x0;
  const h = BOARD.z1 - BOARD.z0;
  const pts = PATH.map(([x, z]) => `${(x - BOARD.x0).toFixed(1)},${(z - BOARD.z0).toFixed(1)}`).join(' ');
  const names = ['Start', ...featured.map((p) => p.name), 'Contact'];
  return `<nav class="map" aria-label="Board map">
        <svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline class="rail" points="${pts}"/><polyline id="map-done" pathLength="1" points="${pts}"/></svg>
        ${STOPS.map((s, i) => `<a href="#${s.id}" data-tick="${s.id}" style="left:${(((s.x - BOARD.x0) / w) * 100).toFixed(1)}%;top:${(((s.z - BOARD.z0) / h) * 100).toFixed(1)}%"><span>${esc(names[i])}</span></a>`).join('\n        ')}
      </nav>`;
}

export const homeHead = () => head({
  title: 'Aman Kumar | Developer of local AI tools, Rust and WebGL',
  desc: 'Aman Kumar is a developer and Class 11 student in India. Explore a 3D circuit board of local AI tools, a Rust chess engine, shaders and browser games.',
  path: '', image: 'og.jpg', imageAlt: 'Aman Kumar, printed over a close-up of a circuit board', type: 'profile',
  graph: [
    { '@type': 'ProfilePage', '@id': `${SITE}#page`, url: SITE, name: 'Aman Kumar', dateCreated: '2026-11-03', dateModified: TODAY, inLanguage: 'en', isPartOf: { '@id': `${SITE}#website` }, mainEntity: { '@id': `${SITE}#person` } },
    person, website,
    { '@type': 'ItemList', name: 'Projects by Aman Kumar', itemListElement: featured.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: `${SITE}projects/${p.id}/` })) },
  ],
});

export const homeBody = () => `${topbar(true)}
    <div id="stage" aria-hidden="true"><canvas id="board"></canvas></div>
    <main>
      <section class="hero" id="top" data-stop data-img="top" data-reach="0">
        <div class="pin">
          <h1><span>Aman</span> <span>Kumar</span></h1>
          <div class="under">
            <p class="lead">I build small, sharp software that runs on your own machine: local AI tools, Rust programs, shaders and games. I'm a Class 11 student in India.</p>
          </div>
        </div>
      </section>
${featured.map(project).join('')}

      <section class="panel" id="more" data-stop data-reach="0.96" aria-labelledby="more-title">
        <h2 id="more-title">Play something</h2>
        <div class="games">
          ${games.map((g) => `<article class="game">
            <a class="shot" href="${g.href}" aria-label="Play ${g.name}"><img src="/img/${g.img}.webp" width="1280" height="720" loading="lazy" alt="${g.name}, a browser game by Aman Kumar"></a>
            <h3>${g.name}</h3>
            <p>${esc(g.text)}</p>
            <div class="keys">${key(g.href, g.action, `${g.action} in ${g.name}`, true)}${g.code ? key(g.code, 'Code', `Code on GitHub: ${g.name}`) : ''}</div>
          </article>`).join('\n          ')}
        </div>
        <div class="lists">
          <h2>More projects</h2>
          ${groups.map(([name, items]) => `<div class="group"><h3>${name}</h3><ul>
            ${items.map((p) => `<li class="row"><h4>${esc(p.name)}<small>${esc(p.stack)}</small></h4><p>${esc(p.text)}</p><div class="go">${p.demo ? `<a href="${p.demo}"${out(p.demo)} aria-label="Open ${esc(p.name)}">Open</a>` : ''}<a href="${p.code}" target="_blank" rel="noopener" aria-label="Code on GitHub: ${esc(p.name)}">Code</a></div></li>`).join('\n            ')}
          </ul></div>`).join('\n          ')}
          <p class="all">${key('https://github.com/AMANKUMAR7777?tab=repositories', 'All repositories on GitHub', '', true)}</p>
        </div>
      </section>

      <section class="about" id="about" data-stop data-img="about" data-reach="1" aria-labelledby="about-title">
        <div class="pin">
          <h2 id="about-title" class="sr">About Aman Kumar</h2>
          <p class="say">I like digging down to the layer where software stops feeling like magic and starts making sense.</p>
          <p class="more-say">Most of it happens between classes, or around midnight. The board you just crossed is the whole idea: every project here does its work on hardware you own.</p>
          <div class="keys">${key('/about.html', 'More about me', '', true)}</div>
        </div>
      </section>

      <section class="contact" id="contact" data-stop data-img="contact" data-reach="1" aria-labelledby="contact-title">
        <h2 id="contact-title">Write to me</h2>
        <p class="lead">I'm up for working together on local AI tools, Rust and systems projects, or a creative website. It's <time id="clock">evening</time> in India.</p>
        <div class="keys">
          ${key(`mailto:${EMAIL}`, EMAIL, '', true)}
          <button class="key" id="copy" type="button" data-copy="${EMAIL}"><span aria-live="polite">Copy address</span></button>
        </div>
        <p class="links">${PROFILES.map(([n, u]) => `<a href="${u}" rel="me noopener" target="_blank">${n}</a>`).join('')}</p>
        <p id="machine"></p>
      </section>
    </main>
    <div class="dock">
      ${map()}
      <fieldset class="masks"><legend class="sr">Board color</legend>
        ${Object.entries(MASKS).map(([id, m]) => `<label title="${m.label}" style="--c:${m.mask}"><input type="radio" name="mask" value="${id}"${id === DEFAULT_MASK ? ' checked' : ''}><i></i><span class="sr">${m.label}</span></label>`).join('')}
      </fieldset>
    </div>
    ${footer}`;

const shell = (headHtml, body, css, font) => `<!DOCTYPE html>
<html lang="en">
  <head>
    ${headHtml}
    <link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="${css}">
  </head>
  <body>
    ${body}
  </body>
</html>
`;

function projectPage(p, i, css, font) {
  const url = `${SITE}projects/${p.id}/`;
  const next = featured[(i + 1) % featured.length];
  const desc = `${p.name} by Aman Kumar. ${p.text}`;
  const short = desc.length > 158 ? `${desc.slice(0, desc.lastIndexOf(' ', 155)).replace(/[,.;:]$/, '')}…` : desc;
  return shell(head({
    title: `${p.name}: ${p.kind} | Aman Kumar`, desc: short, path: `projects/${p.id}/`, image: `img/og-${p.id}.jpg`, imageAlt: `${p.name} as a component on a circuit board`, type: 'article',
    graph: [
      { '@type': 'SoftwareSourceCode', '@id': `${url}#software`, name: p.name, description: p.text, url, codeRepository: p.code, programmingLanguage: p.stack, image: `${SITE}img/${p.id}.webp`, author: { '@id': `${SITE}#person` } },
      person, website,
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Aman Kumar', item: SITE }, { '@type': 'ListItem', position: 2, name: p.name, item: url }] },
    ],
  }), `${topbar(false)}
    <main class="page" id="main">
      <p class="crumbs"><a href="/#${p.id}">Back to the board</a></p>
      <h1>${esc(p.name)}</h1>
      <p class="kind">${esc(p.kind)}, by Aman Kumar</p>
      <figure class="hero-shot"><img src="/img/${p.id}.webp" width="1600" height="900" alt="${esc(p.name)} pictured as a component on a circuit board" fetchpriority="high"><figcaption>${esc(p.model.replace('the page you are reading', 'the home page').replace(', being ray-marched on your graphics card right now', '').replace(', worked out on your machine with the same formula', ', worked out with the same formula'))}</figcaption></figure>
      <div class="intro">
        <div><p class="lead">${esc(p.text)}</p>
          <div class="keys">${p.demo ? key(p.demo, 'Open the demo', `Open the demo: ${p.name}`, true) : ''}${key(p.code, 'Code on GitHub', `Code on GitHub: ${p.name}`, !p.demo)}</div></div>
        <dl><dt>Made with</dt><dd>${p.stack.map(esc).join(', ')}</dd><dt>By</dt><dd><a href="/about.html">Aman Kumar</a></dd></dl>
      </div>
      <div class="points">${p.points.map(([h, t]) => `<section><h2>${esc(h)}</h2><p>${esc(t)}</p></section>`).join('')}</div>
      ${p.table ? `<div class="figures"><table><caption>${esc(p.table.caption)}</caption><thead><tr>${p.table.head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${p.table.rows.map((r) => `<tr>${r.map((c, k) => (k ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <nav class="next" aria-label="More projects"><a href="/projects/${next.id}/">Next: ${esc(next.name)}</a><a href="/#more">All projects</a></nav>
    </main>
    ${footer}`, css, font);
}

function aboutPage(css, font) {
  return shell(head({
    title: 'About Aman Kumar, developer in India', desc: 'Who Aman Kumar is, what Aman builds, and how to get in touch. Developer of HoneLM, SiftAI, Lumenquill and Paper Drive Storage.', path: 'about.html', image: 'og.jpg', imageAlt: 'Aman Kumar, printed over a close-up of a circuit board', type: 'profile',
    graph: [
      { '@type': 'AboutPage', '@id': `${SITE}about.html#page`, url: `${SITE}about.html`, name: 'About Aman Kumar', dateModified: TODAY, isPartOf: { '@id': `${SITE}#website` }, mainEntity: { '@id': `${SITE}#person` } },
      person, website,
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  }), `${topbar(false).replace('href="/about.html"', 'href="/about.html" aria-current="page"')}
    <main class="page" id="main">
      <h1>About Aman Kumar</h1>
      <figure class="hero-shot"><img src="/img/about.webp" width="1600" height="900" alt="The whole circuit board from Aman Kumar's portfolio, seen from above" fetchpriority="high"></figure>
      <div class="intro">
        <div>
          <p class="lead">I'm Aman Kumar, a developer and Class 11 student in India. I build small, sharp software that runs on your own machine.</p>
          <p class="note">I like digging down to the layer where software stops feeling like magic and starts making sense. Most of it happens between classes, or around midnight.</p>
          <div class="keys">${key(`mailto:${EMAIL}`, EMAIL, '', true)}</div>
        </div>
        <dl>${PROFILES.map(([n, u]) => `<dt>${n}</dt><dd><a href="${u}" rel="me noopener" target="_blank">${u.replace(/^https:\/\/(www\.)?|\/$/g, '')}</a></dd>`).join('')}</dl>
      </div>
      <div class="qa">
        ${faq.map(([q, a]) => `<section><h2>${esc(q)}</h2><p>${esc(a)}</p></section>`).join('\n        ')}
        <section><h2>Projects by Aman Kumar</h2><ul class="plain-list">${featured.map((p) => `<li><a href="/projects/${p.id}/">${esc(p.name)}</a>: ${esc(p.kind.charAt(0).toLowerCase() + p.kind.slice(1)).replace('gPU', 'GPU')}</li>`).join('')}</ul></section>
      </div>
    </main>
    ${footer}`, css, font);
}

const notFound = (css, font) => shell(`<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Aman Kumar</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><style>${maskCss}</style><script>${maskJs}</script>`,
  `${topbar(false)}
    <main class="page" id="main"><h1>No signal here</h1><p class="kind">That page does not exist. It may have moved, or the address may be mistyped.</p><div class="keys">${key('/', 'Go to the home page', '', true)}</div></main>
    ${footer}`, css, font);

export function extraFiles(css, font) {
  const urls = [['', 'top'], ['about.html', 'about'], ...featured.map((p) => [`projects/${p.id}/`, p.id]), ['realistic-game/', 'hard-shoulder']];
  return {
    ...Object.fromEntries(featured.map((p, i) => [`projects/${p.id}/index.html`, projectPage(p, i, css, font)])),
    'about.html': aboutPage(css, font),
    '404.html': notFound(css, font),
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map(([u, img]) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod><image:image><image:loc>${SITE}img/${img}.webp</image:loc></image:image></url>`).join('\n')}\n</urlset>\n`,
  };
}
