import './style.css';
import { calm, dressUp } from './ui.js';
import { direct } from './director.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const ring = dressUp();

// ---- widgets that mirror what the object is doing
const cases = $$('#cases i'), fixed = cases.filter((c) => c.className === 'f'), score = $('#score');
const race = $$('#race li'), raceGo = { id: 0 };
function runRace() {
  cancelAnimationFrame(raceGo.id); const t0 = performance.now(), times = race.map((l) => +l.dataset.s);
  const tick = (now) => { const s = (now - t0) / 1000; let left = false; race.forEach((l, i) => { const p = calm ? 1 : Math.min(1, s / times[i]); l.style.setProperty('--p', p); l.classList.toggle('won', p >= 1); $('b', l).textContent = p >= 1 ? l.dataset.t : `${s.toFixed(1)} s`; if (p < 1) left = true; }); if (left) raceGo.id = requestAnimationFrame(tick); };
  raceGo.id = requestAnimationFrame(tick);
}
const intro = $('.intro-row');
const act = (id, text) => { const b = $(`[data-act="${id}"] span`); if (b) b.textContent = text; };
const say = {
  honelm(p) { if (!score) return; const n = Math.round(p * fixed.length); if (say.n === n) return; say.n = n; fixed.forEach((c, i) => c.classList.toggle('on', i < n)); score.textContent = 56 + n; },
  'honelm-set'(v) { const r = $(`[name=passes][value=${v ? 'verified' : 'single'}]`); if (r) r.checked = true; },
  lumenquill: (q) => act('lumenquill', q ? 'Back to a pawn' : 'Promote the pawn'),
  billet: (o) => act('billet', o ? 'Close the block' : 'Open the block'),
  siftai: (s) => act('siftai', s ? 'Undo' : 'Sort the files'),
  shots(n) { const el = $('#frames'); if (!el) return; el.dataset.n = n; $('span', el).textContent = n >= 5 ? '250 MP, one picture' : n ? `${n} of 5 frames` : 'No frames yet'; },
  race: runRace,
  away(k) { k = Math.min(1, Math.max(0, (k - .06) / .3)); if (say.k !== k && intro) { say.k = k; intro.style.opacity = 1 - k; intro.style.translate = `0 ${-k * 3}rem`; intro.style.visibility = k === 1 ? 'hidden' : ''; } },
  fps(n) { const el = $('#fps'); if (el) el.textContent = `${n} frames a second right now.`; },
};

const stops = $$('.project'), ticks = $$('.rail a');
const canvas = $('#metal');
const show = canvas && !/[?&]flat\b/.test(location.search) && direct({
  canvas, calm, emit: (name, v) => say[name]?.(v), onHover: ring,
  onStop(id) {
    stops.forEach((s) => { const on = s.id === id; if (on && !s.classList.contains('on') && s.id === 'pi-cpu-gpu') setTimeout(runRace, calm ? 0 : 700); s.classList.toggle('on', on); });
    if (id) ticks.forEach((a) => (a.dataset.to === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  },
});

if (!show) {   // no graphics card: pictures instead, everything readable
  root.classList.add('flat'); 
  const pictures = () => $$('.flat-shot').forEach((i) => { i.src = `/img/flat/${i.dataset.id}${root.dataset.theme === 'light' ? '-light' : ''}.webp`; });
  pictures(); new MutationObserver(pictures).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
 
  stops.forEach((s) => s.classList.add('on')); say.honelm(1); if (race.length) race.forEach((l) => l.style.setProperty('--p', 1));
} else {
  $$('[data-act]').forEach((b) => b.addEventListener('click', () => show.press(b.dataset.act)));
  $$('[name=passes]').forEach((r) => r.addEventListener('change', () => { show.objects.honelm.wait = 0; show.objects.honelm.set(r.value === 'verified' && r.checked); if (calm) dispatchEvent(new Event('scroll')); }));
  const word = $('#word');
  if (word) {
    const form = word.closest('form');
    word.addEventListener('input', () => { const { word: w, cut } = show.spell(word.value || 'AMAN'); if (cut) { word.value = w; form.classList.remove('full'); void form.offsetWidth; form.classList.add('full'); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); show.press('top'); });
    // start typing anywhere on the first screen
    addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ' || scrollY > innerHeight * .6 || /input|textarea|select/i.test(document.activeElement?.tagName)) return; word.focus({ preventScroll: true }); });
  }
}
root.classList.add('ready');
window.__show = show;
