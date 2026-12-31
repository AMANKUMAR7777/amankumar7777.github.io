// Small things that make the page feel alive. Everything here works on any page of the site.
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const root = document.documentElement;

// Split text into words and letters. Screen readers get the original sentence.
export function split(el, by = 'char') {
  const text = el.textContent.trim().replace(/\s+/g, ' ');
  let i = 0;
  const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.className = 'split';
  text.split(' ').forEach((w, n, all) => {
    const word = document.createElement('span'); word.className = 'w';
    if (by === 'char') for (const c of w) { const s = document.createElement('i'); s.textContent = c; s.style.setProperty('--i', i++); word.append(s); }
    else { const s = document.createElement('i'); s.textContent = w; s.style.setProperty('--i', i++); word.append(s); }
    vis.append(word); if (n < all.length - 1) vis.append(' ');
  });
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text;
  el.replaceChildren(sr, vis); el.style.setProperty('--n', i);
  return $$('i', vis);
}

export function dressUp() {
  $$('[data-split]').forEach((el) => {
    const letters = split(el, el.dataset.split || 'char');
    if (!fine || calm || el.dataset.split === 'word') return;
    // letters rise and thicken around the cursor
    el.addEventListener('pointermove', (e) => { for (const l of letters) { const r = l.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)) / (r.height * .9), f = Math.max(0, 1 - d); l.style.setProperty('--up', (f * f * (3 - 2 * f)).toFixed(3)); } });
    el.addEventListener('pointerleave', () => letters.forEach((l) => l.style.setProperty('--up', 0)));
  });

  $$('[data-roll]').forEach((el) => {
    const text = el.textContent; el.setAttribute('aria-label', el.getAttribute('aria-label') || text); el.classList.add('roll');
    el.replaceChildren(...[...text].map((c, i) => { const s = document.createElement('i'); s.dataset.c = c; s.textContent = c; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); return s; }));
  });

  // buttons fill from the point where the cursor came in, and lean towards it
  $$('.key,.act,.theme').forEach((el) => {
    const set = (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--x', `${e.clientX - r.left}px`); el.style.setProperty('--y', `${e.clientY - r.top}px`); return r; };
    el.addEventListener('pointerenter', set); el.addEventListener('pointerleave', (e) => { set(e); el.style.setProperty('--tx', 0); el.style.setProperty('--ty', 0); });
    if (fine && !calm) el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--tx', `${((e.clientX - r.left - r.width / 2) * .22).toFixed(1)}px`); el.style.setProperty('--ty', `${((e.clientY - r.top - r.height / 2) * .34).toFixed(1)}px`); });
  });

  $$('.row').forEach((el) => { const side = (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--o', e.clientY < r.top + r.height / 2 ? 'top' : 'bottom'); }; el.addEventListener('pointerenter', side); el.addEventListener('pointerleave', side); });

  if (fine && !calm) $$('.shot').forEach((el) => {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; el.style.setProperty('--ry', `${(x * 11).toFixed(2)}deg`); el.style.setProperty('--rx', `${(-y * 11).toFixed(2)}deg`); el.style.setProperty('--gx', `${((x + .5) * 100).toFixed(1)}%`); el.style.setProperty('--gy', `${((y + .5) * 100).toFixed(1)}%`); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
  });

  // things come in one after another as they reach the screen
  const io = new IntersectionObserver((list) => { let n = 0; for (const x of list) if (x.isIntersecting) for (const el of x.target.closest('.contact') ? $$('.contact [data-in]:not(.in)') : [x.target]) { el.style.setProperty('--d', `${n++ * 70}ms`); el.classList.add('in'); io.unobserve(el); } }, { rootMargin: '0px 0px -9% 0px' });
  $$('[data-in]').forEach((el) => io.observe(el));

  // a sentence that lights up word by word while you scroll
  const say = $$('.say').map((el) => [el, split(el, 'word')]);
  if (say.length) { const lit = () => { for (const [el, ws] of say) { const r = el.getBoundingClientRect(), p = calm ? 1 : (innerHeight * .86 - r.top) / (innerHeight * .46 + r.height); ws.forEach((w, i) => w.style.setProperty('--lit', Math.min(1, Math.max(0, p * ws.length - i)).toFixed(2))); } }; addEventListener('scroll', lit, { passive: true }); addEventListener('resize', lit); lit(); }

  theme(); copy(); clock();
  return cursor();
}

function theme() {
  const b = document.querySelector('.theme'); if (!b) return;
  const name = () => { const l = root.dataset.theme === 'light'; b.setAttribute('aria-label', l ? 'Switch to dark' : 'Switch to light'); document.querySelector('meta[name=theme-color]')?.setAttribute('content', l ? '#f1f1ef' : '#0a0a0b'); };
  name();
  b.addEventListener('click', () => {
    const flip = () => { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem('theme', root.dataset.theme); } catch { /* private mode */ } name(); };
    if (calm || !document.startViewTransition) return flip();
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('flipping');
    const v = document.startViewTransition(flip);
    v.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 750, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    v.finished.finally(() => root.classList.remove('flipping'));
  });
}

function copy() {
  const b = document.querySelector('#copy'); if (!b) return; const s = b.querySelector('span'), was = s.textContent; let id;
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(b.dataset.copy); s.textContent = 'Copied'; b.classList.add('done'); } catch { s.textContent = 'Press Ctrl+C on the address'; } clearTimeout(id); id = setTimeout(() => { s.textContent = was; b.classList.remove('done'); }, 1800); });
}

function clock() {
  const el = document.querySelector('#clock'); if (!el) return;
  const tick = () => { el.textContent = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date()); };
  tick(); setInterval(tick, 15000);
}

// A ring that trails the real cursor, grows over links and names what a press will do.
function cursor() {
  if (!fine || calm) return () => {};
  const el = document.createElement('div'); el.className = 'cur'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<b></b>';
  const tag = document.createElement('div'); tag.className = 'tag'; tag.setAttribute('aria-hidden', 'true'); tag.innerHTML = '<span></span>'; document.body.append(el, tag);
  const word = tag.firstChild; let x = -99, y = -99, cx = x, cy = y, on = false, id = 0, before = 0;
  const run = (now) => { const dt = Math.min(.05, (now - before) / 1000 || .016); before = now; const k = 1 - Math.exp(-15 * dt); cx += (x - cx) * k; cy += (y - cy) * k; el.style.transform = tag.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`; id = Math.abs(x - cx) + Math.abs(y - cy) > .1 ? requestAnimationFrame(run) : 0; };
  addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; if (!on) { on = true; cx = x; cy = y; el.classList.add('on'); } el.classList.toggle('link', !!e.target.closest?.('a,button,label,input')); if (!id) { before = performance.now(); id = requestAnimationFrame(run); } }, { passive: true });
  addEventListener('scroll', () => { if (on) el.classList.toggle('link', !!document.elementFromPoint(x, y)?.closest('a,button,label,input')); }, { passive: true });
  addEventListener('pointerdown', () => el.classList.add('down')); addEventListener('pointerup', () => el.classList.remove('down'));
  document.addEventListener('pointerleave', () => { on = false; el.classList.remove('on'); });
  return (label) => { if (label) word.textContent = label; el.classList.toggle('big', !!label); };
}
