// Turns content.js into complete HTML, so every word is there without JavaScript.
import { SITE, EMAIL, PROFILES, featured, games, groups, faq } from './content.js';

const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const out = (href) => (/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '');
const key = (href, text, label, hot) => `<a class="key${hot ? ' hot' : ''}" href="${href}"${out(href)}${label ? ` aria-label="${esc(label)}"` : ''}>${text}</a>`;

const themeJs = `(function(d){var t;try{t=localStorage.getItem('theme')}catch(e){}d.dataset.theme=/^(dark|light)$/.test(t)?t:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';d.classList.add('js')})(document.documentElement)`;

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
    <meta name="theme-color" content="#0a0a0b">
    <link rel="canonical" href="${url}">
    <link rel="me" href="${PROFILES[0][1]}">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="alternate icon" href="/favicon.png" type="image/png">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png">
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
    <script>${themeJs}</script>
    ${ld(graph)}`;
}

const topbar = (home) => `<a class="skip" href="#${home ? 'honelm' : 'main'}">Skip to ${home ? 'projects' : 'content'}</a>
    <header class="top">
      <a class="name" href="/"${home ? ' aria-current="page"' : ''} data-roll>Aman Kumar</a>
      <nav aria-label="Main">
        <a href="${home ? '' : '/'}#honelm" data-roll>Work</a>
        <a class="wide" href="${home ? '' : '/'}#more" data-roll>Games</a>
        <a href="/about.html" data-roll>About</a>
        <a href="${home ? '' : '/'}#contact" data-roll>Contact</a>
        <button class="theme" type="button" aria-label="Switch theme"><i></i></button>
      </nav>
    </header>`;
const footer = `<footer class="foot">
      <p>Aman Kumar, India</p>
      <nav aria-label="Footer">
        <a href="/about.html">About Aman Kumar</a>
        ${PROFILES.map(([n, u]) => `<a href="${u}" rel="me noopener" target="_blank" data-roll>${n}</a>`).join('\n        ')}
        <a href="/archive/film/">Previous site</a>
      </nav>
    </footer>`;

// shown only when the browser can't draw the live 3D version
const flat = (id) => { const [w, h] = { top: [1600, 520], contact: [1200, 420] }[id] || [900, 900]; return `<img class="flat-shot" data-id="${id}" width="${w}" height="${h}" alt="">`; };
const widget = (p) => {
  if (p.cases) return `<fieldset class="swap"><legend class="sr">Compare the 80 test cases</legend>
              <label><input type="radio" name="passes" value="single"><span>One pass</span></label>
              <label><input type="radio" name="passes" value="verified" checked><span>HoneLM</span></label>
              <p class="score"><b id="score">74</b> of 80 right</p>
            </fieldset>
            <div id="cases" aria-hidden="true">${[...p.cases].map((c, i) => `<i class="${c}" style="--i:${i}"></i>`).join('')}</div>`;
  if (p.race) return `<ol id="race">${p.race.map(([n, s, t]) => `<li data-s="${s}" data-t="${t}"><span>${n}</span><b>${t}</b><i></i></li>`).join('')}</ol>`;
  if (p.id === 'gigapixelcam') return `<p id="frames" data-n="0"><i></i><i></i><i></i><i></i><i></i><span>No frames yet</span></p>`;
  return '';
};
const project = (p, i) => `
      <section class="project ${i % 2 ? 'right' : 'left'}" id="${p.id}" data-stop aria-labelledby="${p.id}-title">
        <div class="pin">${flat(p.id)}<div class="card">
          <h2 id="${p.id}-title" data-split${/\S{9,}/.test(p.name) ? ' class="long"' : ''}>${esc(p.name)}</h2>
          <p class="kind">${esc(p.kind)}</p>
          <p class="text">${esc(p.text)}</p>
          <div class="toy">
            ${widget(p)}
            <p class="seen">${p.act ? `<button class="act" type="button" data-act="${p.id}"><span>${p.act}</span></button>` : ''}<small>${esc(p.model)}${p.id === 'glsl-stress' ? ' <span id="fps"></span>' : ''}</small></p>
          </div>
          <div class="keys">
            ${p.demo ? key(p.demo, 'Open the demo', `Open the demo: ${p.name}`, true) : ''}
            ${key(`/projects/${p.id}/`, 'How it works', `How it works: ${p.name}`, !p.demo)}
            ${key(p.code, 'Code', `Code on GitHub: ${p.name}`)}
          </div>
        </div></div>
      </section>`;

const rail = () => `<nav class="rail" aria-label="Projects">
      ${[['top', 'Start'], ...featured.map((p) => [p.id, p.name]), ['more', 'Games and more'], ['contact', 'Contact']].map(([id, n]) => `<a href="#${id}" data-to="${id}"><span>${esc(n)}</span></a>`).join('\n      ')}
    </nav>`;

export const homeHead = () => head({
  title: 'Aman Kumar | Developer of local AI tools, Rust and WebGL',
  desc: 'Aman Kumar is a developer and Class 11 student in India. Play with local AI tools, a Rust chess engine, shaders and browser games in liquid chrome.',
  path: '', image: 'og.jpg', imageAlt: 'AMAN in liquid chrome letters', type: 'profile',
  graph: [
    { '@type': 'ProfilePage', '@id': `${SITE}#page`, url: SITE, name: 'Aman Kumar', dateCreated: '2026-11-03', dateModified: TODAY, inLanguage: 'en', isPartOf: { '@id': `${SITE}#website` }, mainEntity: { '@id': `${SITE}#person` } },
    person, website,
    { '@type': 'ItemList', name: 'Projects by Aman Kumar', itemListElement: featured.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: `${SITE}projects/${p.id}/` })) },
  ],
});

export const homeBody = () => `${topbar(true)}
    <canvas id="metal" aria-hidden="true"></canvas>
    ${rail()}
    <main>
      <section class="hero" id="top" data-stop>
        <div class="pin">
          ${flat('top')}
          <div class="intro-row">
            <div>
              <h1 data-split>Aman Kumar</h1>
              <p class="lead">I build small, sharp software that runs on your own machine: local AI tools, Rust programs, shaders and games. I'm a Class 11 student in India.</p>
            </div>
            <form class="spell" autocomplete="off">
              <label for="word">Type a word, get it in metal</label>
              <span><input id="word" maxlength="12" placeholder="AMAN" spellcheck="false" autocapitalize="characters" enterkeyhint="go"><button class="act" type="submit"><span>Break it</span></button></span>
            </form>
          </div>
        </div>
      </section>
${featured.map(project).join('')}

      <section class="panel" id="more" data-stop aria-labelledby="more-title">
        <h2 id="more-title" data-split data-in>Play something</h2>
        <div class="games">
          ${games.map((g) => `<article class="game" data-in>
            <a class="shot" href="${g.href}" aria-label="Play ${g.name}"><img src="/img/${g.img}.webp" width="1280" height="720" loading="lazy" alt="${g.name}, a browser game by Aman Kumar"></a>
            <h3>${g.name}</h3>
            <p>${esc(g.text)}</p>
            <div class="keys">${key(g.href, g.action, `${g.action} in ${g.name}`, true)}${g.code ? key(g.code, 'Code', `Code on GitHub: ${g.name}`) : ''}</div>
          </article>`).join('\n          ')}
        </div>
        <div class="lists">
          <h2 data-split data-in>More projects</h2>
          ${groups.map(([name, items]) => `<div class="group"><h3 data-in>${name}</h3><ul>
            ${items.map((p) => `<li class="row" data-in><h4>${esc(p.name)}<small>${esc(p.stack)}</small></h4><p>${esc(p.text)}</p><div class="go">${p.demo ? `<a href="${p.demo}"${out(p.demo)} aria-label="Open ${esc(p.name)}" data-roll>Open</a>` : ''}<a href="${p.code}" target="_blank" rel="noopener" aria-label="Code on GitHub: ${esc(p.name)}" data-roll>Code</a></div></li>`).join('\n            ')}
          </ul></div>`).join('\n          ')}
          <p class="all" data-in>${key('https://github.com/AMANKUMAR7777?tab=repositories', 'All repositories on GitHub', '', true)}</p>
        </div>
      </section>

      <section class="about" id="about" data-stop aria-labelledby="about-title">
        <h2 id="about-title" class="sr">About Aman Kumar</h2>
        <p class="say">I like digging down to the layer where software stops feeling like magic and starts making sense.</p>
        <p class="more-say" data-in>Most of it happens between classes, or around midnight. Every project here does its work on hardware you own.</p>
        <div class="keys" data-in>${key('/about.html', 'More about me', '', true)}</div>
      </section>

      <section class="contact" id="contact" data-stop aria-labelledby="contact-title">
        ${flat('contact')}
        <h2 id="contact-title" data-in>Write to me</h2>
        <a class="mail" href="mailto:${EMAIL}" data-split data-in>${EMAIL}</a>
        <p class="lead" data-in>I'm up for working together on local AI tools, Rust and systems projects, or a creative website. It's <time id="clock">evening</time> in India.</p>
        <div class="keys" data-in>
          <button class="key hot" id="copy" type="button" data-copy="${EMAIL}"><span aria-live="polite">Copy address</span></button>
          ${PROFILES.map(([n, u]) => `<a class="key" href="${u}" rel="me noopener" target="_blank">${n}</a>`).join('')}
        </div>
      </section>
    </main>
    ${footer}`;

const shell = (headHtml, body, css, font, js) => `<!DOCTYPE html>
<html lang="en">
  <head>
    ${headHtml}
    <link rel="preload" href="${font}" as="font" type="font/woff2" crossorigin>
    <link rel="stylesheet" href="${css}">
    <script type="module" src="${js}"></script>
  </head>
  <body>
    ${body}
  </body>
</html>
`;

const live = (id, extra = '') => `<figure class="hero-shot"><canvas id="metal" data-scene="${id}"${extra} aria-hidden="true"></canvas>${flat(id)}`;

function projectPage(p, i, css, font, js) {
  const url = `${SITE}projects/${p.id}/`;
  const next = featured[(i + 1) % featured.length];
  const desc = `${p.name} by Aman Kumar. ${p.text}`;
  const short = desc.length > 158 ? `${desc.slice(0, desc.lastIndexOf(' ', 155)).replace(/[,.;:]$/, '')}…` : desc;
  return shell(head({
    title: `${p.name}: ${p.kind} | Aman Kumar`, desc: short, path: `projects/${p.id}/`, image: `img/og-${p.id}.jpg`, imageAlt: `${p.name}, a chrome object on black`, type: 'article',
    graph: [
      { '@type': 'SoftwareSourceCode', '@id': `${url}#software`, name: p.name, description: p.text, url, codeRepository: p.code, programmingLanguage: p.stack, image: `${SITE}img/${p.id}.webp`, author: { '@id': `${SITE}#person` } },
      person, website,
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Aman Kumar', item: SITE }, { '@type': 'ListItem', position: 2, name: p.name, item: url }] },
    ],
  }), `${topbar(false)}
    <main class="page" id="main">
      <p class="crumbs"><a href="/#${p.id}" data-roll>All projects</a></p>
      <h1 data-split${/\S{9,}/.test(p.name) ? ' class="long"' : ''}>${esc(p.name)}</h1>
      <p class="kind">${esc(p.kind)}, by Aman Kumar</p>
      ${live(p.id)}<figcaption>${p.act ? `<button class="act" type="button" data-act="${p.id}"><span>${p.act === 'Run it again' ? 'Break it' : p.act}</span></button>` : ''}<small>${esc(p.id === 'pi-cpu-gpu' ? 'π in liquid metal. Press it.' : p.model)}</small></figcaption></figure>
      <div class="intro">
        <div><p class="lead">${esc(p.text)}</p>
          <div class="keys">${p.demo ? key(p.demo, 'Open the demo', `Open the demo: ${p.name}`, true) : ''}${key(p.code, 'Code on GitHub', `Code on GitHub: ${p.name}`, !p.demo)}</div></div>
        <dl><dt>Made with</dt><dd>${p.stack.map(esc).join(', ')}</dd><dt>By</dt><dd><a href="/about.html">Aman Kumar</a></dd></dl>
      </div>
      <div class="points">${p.points.map(([h, t]) => `<section data-in><h2>${esc(h)}</h2><p>${esc(t)}</p></section>`).join('')}</div>
      ${p.table ? `<div class="figures"><table><caption>${esc(p.table.caption)}</caption><thead><tr>${p.table.head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${p.table.rows.map((r) => `<tr>${r.map((c, k) => (k ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <nav class="next" aria-label="More projects" data-in><small>Next project</small><a href="/projects/${next.id}/" data-split>${esc(next.name)}</a></nav>
    </main>
    ${footer}`, css, font, js);
}

function aboutPage(css, font, js) {
  return shell(head({
    title: 'About Aman Kumar, developer in India', desc: 'Who Aman Kumar is, what Aman builds, and how to get in touch. Developer of HoneLM, SiftAI, Lumenquill and Paper Drive Storage.', path: 'about.html', image: 'og.jpg', imageAlt: 'AMAN in liquid chrome letters', type: 'profile',
    graph: [
      { '@type': 'AboutPage', '@id': `${SITE}about.html#page`, url: `${SITE}about.html`, name: 'About Aman Kumar', dateModified: TODAY, isPartOf: { '@id': `${SITE}#website` }, mainEntity: { '@id': `${SITE}#person` } },
      person, website,
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  }), `${topbar(false).replace('href="/about.html"', 'href="/about.html" aria-current="page"')}
    <main class="page" id="main">
      <h1 data-split>About Aman Kumar</h1>
      ${live('top')}</figure>
      <div class="intro">
        <div>
          <p class="lead">I'm Aman Kumar, a developer and Class 11 student in India. I build small, sharp software that runs on your own machine.</p>
          <p class="note">I like digging down to the layer where software stops feeling like magic and starts making sense. Most of it happens between classes, or around midnight.</p>
          <div class="keys">${key(`mailto:${EMAIL}`, EMAIL, '', true)}</div>
        </div>
        <dl>${PROFILES.map(([n, u]) => `<dt>${n}</dt><dd><a href="${u}" rel="me noopener" target="_blank">${u.replace(/^https:\/\/(www\.)?|\/$/g, '')}</a></dd>`).join('')}</dl>
      </div>
      <div class="qa">
        ${faq.map(([q, a]) => `<section data-in><h2>${esc(q)}</h2><p>${esc(a)}</p></section>`).join('\n        ')}
        <section><h2>Projects by Aman Kumar</h2><ul class="plain-list">${featured.map((p) => `<li><a href="/projects/${p.id}/">${esc(p.name)}</a>: ${esc(p.kind.charAt(0).toLowerCase() + p.kind.slice(1)).replace('gPU', 'GPU')}</li>`).join('')}</ul></section>
      </div>
    </main>
    ${footer}`, css, font, js);
}

const notFound = (css, font, js) => shell(`<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found | Aman Kumar</title><link rel="icon" href="/favicon.svg" type="image/svg+xml"><script>${themeJs}</script>`,
  `${topbar(false)}
    <main class="page" id="main"><h1 data-split>Nothing here</h1><p class="kind">That page does not exist. It may have moved, or the address may be mistyped.</p><div class="keys">${key('/', 'Go to the home page', '', true)}</div>
      ${live('top', ' data-word="404"')}</figure></main>
    ${footer}`, css, font, js);

export function extraFiles(css, font, js) {
  const urls = [['', 'top'], ['about.html', 'about'], ...featured.map((p) => [`projects/${p.id}/`, p.id]), ['realistic-game/', 'hard-shoulder']];
  return {
    ...Object.fromEntries(featured.map((p, i) => [`projects/${p.id}/index.html`, projectPage(p, i, css, font, js)])),
    'about.html': aboutPage(css, font, js),
    '404.html': notFound(css, font, js),
    'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`,
    'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.map(([u, img]) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod><image:image><image:loc>${SITE}img/${img}.webp</image:loc></image:image></url>`).join('\n')}\n</urlset>\n`,
  };
}
