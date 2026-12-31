import './style.css';
import { MASKS, DEFAULT_MASK } from './masks.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const canvas = $('#board');
const sections = $$('[data-stop]');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');
const state = { verified: true };
let world = null;
let maskId = MASKS[root.dataset.mask] ? root.dataset.mask : DEFAULT_MASK;

/* ---------- Where are we on the page? ---------- */
let marks = [];
function measure() {
  const vh = innerHeight;
  marks = sections.map((s) => {
    const top = s.offsetTop;
    return [top, Math.max(top, top + s.offsetHeight - vh)];
  });
}
function locate(y) {
  for (let i = 0; i < marks.length; i++) {
    const [a, b] = marks[i];
    if (y <= b || i === marks.length - 1) {
      if (y >= a) return [i, b > a ? Math.min(1, (y - a) / (b - a)) * 2 - 1 : 0];
      const from = marks[i - 1][1];
      return [i - 1 + (y - from) / (a - from), 0];
    }
  }
  return [0, 0];
}

/* ---------- Board map ---------- */
const ticks = $$('[data-tick]');
const lineDone = $('#map-done');
let current = -1;
function mark(i) {
  if (i === current) return;
  current = i;
  const id = sections[i].id;
  ticks.forEach((t) => (t.dataset.tick === id ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
  $('.dock')?.classList.toggle('away', id === 'more');
  if (lineDone) lineDone.style.strokeDashoffset = 1 - (sections[i].dataset.reach || 0);
  if (root.dataset.view === 'flat') poster(id);
}

/* ---------- Without 3D: still pictures of the same board ---------- */
function poster(id) {
  const stage = $('#stage');
  const url = `/img/flat/${$(`#${id}`).dataset.img || 'about'}.webp`;
  if (stage.dataset.img === url) return;
  stage.dataset.img = url;
  const img = new Image();
  img.alt = '';
  img.src = url;
  img.decode().catch(() => {}).then(() => {
    if (stage.dataset.img !== url) return;
    $$('img', stage).forEach((o) => o.remove());
    stage.append(img);
  });
}
function goFlat() {
  root.dataset.view = 'flat';
  current = -1;
  mark(Math.round(locate(scrollY)[0]));
}

/* ---------- Is there a real graphics card? ---------- */
function gpu() {
  try {
    // The same context is handed to the renderer: making a second one is slow on phones.
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return /swiftshader|llvmpipe|basic render|software/i.test(name) ? null : { gl, name };
  } catch { return null; }
}
const card = (name) => {
  const m = name.match(/ANGLE \([^,]+,\s*(?:ANGLE [^:]+:\s*)?([^,(]+)/);
  return (m ? m[1] : name).replace(/\/PCIe.*|Direct3D.*|OpenGL.*|\s*\(0x.*/g, '').replace(/^NVIDIA NVIDIA/, 'NVIDIA').trim();
};

/* ---------- The render loop ---------- */
const view = { p: 0, d: 0, px: 0, py: 0, fade: 0 };
const pointer = { x: 0, y: 0 };
let last = 0;
let clock = 0;
let ms = 16.7;
let slow = 0;
let warm = 0;
let still = 0;
let tick = 0;
let lastY = -1;
const panel = $('.panel');

function loop(now) {
  requestAnimationFrame(loop);
  const raw = now - last;
  last = now;
  if (document.hidden || !world) return;
  const y = scrollY;
  const [p, d] = locate(y);
  mark(Math.max(0, Math.min(sections.length - 1, Math.round(p))));
  const r = panel.getBoundingClientRect();
  if (r.top <= 0 && r.bottom >= innerHeight) { view.p = p; return; }
  still = y === lastY ? still + raw : 0;
  lastY = y;
  // Phones rest at half rate while nobody is scrolling.
  if (coarse.matches && still > 1500 && ++tick % 2) return;

  const dt = Math.min(raw, 60) / 1000;
  if (!calm.matches) clock += dt;
  const goal = calm.matches ? Math.round(p) : p;
  const jump = Math.abs(goal - view.p) > (calm.matches ? 0.01 : 1.7);
  if (jump && view.fade > 0.04) view.fade = Math.max(0, view.fade - dt * 5);
  else {
    if (jump) { view.p = goal; view.d = d; }
    view.p += (goal - view.p) * (1 - Math.exp(-dt * 5.5));
    view.fade = Math.min(1, view.fade + dt * 2);
  }
  if (!calm.matches) {
    view.d += (d - view.d) * (1 - Math.exp(-dt * 3));
    view.px += (pointer.x - view.px) * (1 - Math.exp(-dt * 2.5));
    view.py += (pointer.y - view.py) * (1 - Math.exp(-dt * 2.5));
  }
  world.frame(calm.matches ? 4.2 : clock + 3, view);

  // Step the quality down if this machine cannot keep up.
  if (raw < 400) ms += (raw - ms) * 0.06;
  if (++warm > 50) {
    slow = ms > 27 ? slow + 1 : 0;
    if (slow > 40) { slow = 0; warm = 0; ms = 16.7; if (!world.slower() && raw > 90) { world = null; goFlat(); } }
  }
}

async function start() {
  if (new URLSearchParams(location.search).has('flat')) return goFlat();
  const found = gpu();
  if (!found) return goFlat();
  const { gl, name } = found;
  try {
    const [{ createWorld }] = await Promise.all([import('./world.js'), document.fonts.load('800 40px "Archivo Variable"')]);
    const low = coarse.matches || (navigator.hardwareConcurrency || 4) <= 2;
    world = await createWorld(canvas, {
      gl,
      mask: MASKS[maskId],
      tier: low ? 1 : 0,
      state,
      pageText: $('main').textContent.replace(/\s+/g, ' ').trim(),
      onPi: (start) => { const el = $('#pi-now'); if (el) el.textContent = `Now showing digits ${start + 1} to ${start + 16}.`; },
    });
  } catch (err) {
    console.warn('3D view unavailable, showing pictures instead.', err);
    return goFlat();
  }
  view.p = locate(scrollY)[0];
  root.dataset.view = '3d';
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); world = null; goFlat(); });
  const out = $('#machine');
  if (out) {
    const threads = navigator.hardwareConcurrency;
    const say = () => { out.textContent = `This page runs on your own machine too: ${card(name)}${threads ? `, ${threads} threads` : ''}, ${Math.round(1000 / ms)} frames a second.`; };
    say();
    setInterval(() => { if (current === sections.length - 1) say(); }, 1000);
  }
  if (location.hash === '#debug') window.__board = { world, view };
}

/* ---------- Controls ---------- */
function setMask(id) {
  maskId = id;
  root.dataset.mask = id;
  $('meta[name="theme-color"]')?.setAttribute('content', MASKS[id].field);
  try { localStorage.setItem('mask', id); } catch { /* private mode */ }
  world?.setMask(MASKS[id]);
}
$$('input[name="mask"]').forEach((el) => {
  el.checked = el.value === maskId;
  el.addEventListener('change', () => setMask(el.value));
});
$$('input[name="passes"]').forEach((el) => el.addEventListener('change', () => { state.verified = el.value === 'verified'; }));

$('#copy')?.addEventListener('click', async (e) => {
  const label = $('span', e.currentTarget);
  try {
    await navigator.clipboard.writeText(e.currentTarget.dataset.copy);
    label.textContent = 'Copied';
  } catch { label.textContent = 'Copy failed'; }
  setTimeout(() => { label.textContent = 'Copy address'; }, 2200);
});
const time = $('#clock');
if (time) {
  // Set up only when the contact section comes near.
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    const f = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    const show = () => { time.textContent = f.format(new Date()); };
    show();
    setInterval(show, 15000);
  }, { rootMargin: '100%' }).observe(time);
}

if (sections.length && canvas) {
  measure();
  addEventListener('resize', () => { measure(); world?.resize(); });
  new ResizeObserver(measure).observe(document.body);
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });
  addEventListener('scroll', () => { if (!world) mark(Math.max(0, Math.min(sections.length - 1, Math.round(locate(scrollY)[0])))); }, { passive: true });
  mark(Math.round(locate(scrollY)[0]));
  requestAnimationFrame(loop);
  // Words first. The board is built once the page has painted and settled.
  const go = () => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 1200 }) : setTimeout(start, 200));
  document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true });
}
