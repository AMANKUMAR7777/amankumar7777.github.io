// Decides which object is on screen, where it is, and how far it has melted into the next one.
import { createStage } from './gl/stage.js';
import { makeObjects } from './gl/objects.js';
import { clean } from './gl/metal.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
const mix = (a, b, t) => a + (b - a) * t;
const BLOCK = 'a,button,input,label,.games,.lists';
const BEAD = [[0, 0, 0, .7], [0, 0, 0, 2], [0, 0, 0, .7]];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function direct({ canvas, calm, emit, onStop, onHover }) {
  const stage = createStage(canvas);
  if (!stage) return null;
  const objects = makeObjects(emit);
  const single = canvas.dataset.scene;
  const root = document.documentElement;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let W = 0, H = 0, tall = false, stops = [];

  function measure() {
    stage.resize(); [W, H] = stage.size; tall = W / H < .82;
    if (single) { stops = [{ id: single, obj: objects[single], a: 0, b: 1e9 }]; return; }
    const y = scrollY;
    stops = [...document.querySelectorAll('[data-stop]')].map((el) => { const r = el.getBoundingClientRect(), a = r.top + y; return { el, id: el.id, obj: objects[el.id] || null, a, b: Math.max(a, a + r.height - innerHeight), left: el.classList.contains('left'), room: Math.max(0, (el.querySelector('.card,.intro-row,#contact-title')?.getBoundingClientRect().top || 0) - (el.querySelector('.pin') || el).getBoundingClientRect().top) }; });
  }
  function place(s) {
    const o = s.obj; if (!o) return null;
    if (o.metal && (s.id === 'top' || s.id === 'contact')) {
      // words fit the space above the text, and the last one scrolls with its section
      const box = o.metal.box, end = s.id === 'contact', room = single ? H : Math.max(120, s.room - 66);
      const to = Math.min(W * (tall ? .82 : end ? .52 : .78) / box.width, room * (single ? .62 : tall ? .86 : end ? .74 : .66) / box.height);
      o.unit = o.unit ? mix(o.unit, to, .12) : to;
      return { x: W / 2, y: single ? H * .5 : 62 + room / 2 - (end ? Math.max(0, sc - s.a) : 0), unit: o.unit };
    }
    if (single) return { x: W / 2, y: H * .5, unit: Math.min(W * .9, H * .92) / o.size };
    if (W < 900) { const room = Math.max(90, s.room - 62); return { x: W / 2, y: 58 + room / 2, unit: Math.min(W * .86, room * .96, H * .44) / o.size }; }   // the space above the text
    return { x: W * (s.left ? .275 : .725), y: H * .5, unit: Math.min(W * .43, H * .82) / o.size };
  }

  // pointer
  const ptr = { x: -1e4, y: -1e4, mx: 0, my: 0, sx: 0, sy: 0, blocked: true, down: null, drag: { x: 0, y: 0, v: 0 } };
  const local = (e) => { const r = canvas.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.mx = e.clientX / innerWidth * 2 - 1; ptr.my = e.clientY / innerHeight * 2 - 1; ptr.blocked = !!e.target.closest?.(BLOCK); };
  addEventListener('pointermove', (e) => { const px = ptr.x; local(e); if (ptr.down && fine) { ptr.drag.x -= (ptr.x - px) * .009; ptr.moved = (ptr.moved || 0) + Math.abs(ptr.x - px); } }, { passive: true });
  addEventListener('pointerdown', (e) => { local(e); ptr.moved = 0; ptr.sy0 = e.clientY; ptr.down = !ptr.blocked && cur && hit() ? performance.now() : null; }, { passive: true });
  addEventListener('pointerup', (e) => { local(e); if (ptr.down && ptr.moved < 9 && Math.abs(e.clientY - ptr.sy0) < 9 && performance.now() - ptr.down < 600 && cur) press(); ptr.down = null; }, { passive: true });
  addEventListener('pointercancel', () => { ptr.down = null; }, { passive: true });
  addEventListener('scroll', () => { if (fine && ptr.x > -1) ptr.blocked = !!document.elementFromPoint(ptr.x, ptr.y)?.closest(BLOCK); }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.x = ptr.y = -1e4; });

  let cur = null, at = { x: 0, y: 0, unit: 1 }, ctx = null, melt = 0, hovering = null;
  function hit() {
    if (!cur || melt > .25) return false;
    const x = (ptr.x - at.x) / at.unit, y = (at.y - ptr.y) / at.unit;
    if (cur.obj.metal && cur.id !== 'pi-cpu-gpu') { const b = cur.obj.metal.box; return Math.abs(x) < b.width / 2 + .35 && Math.abs(y) < b.height / 2 + .4; }
    return Math.hypot(x, y) < Math.min(1.45, cur.obj.radius * .92);
  }
  function press(id) { const o = id ? objects[id] : cur?.obj; if (!o) return; const c = { px: 0, py: 0, ...(id ? {} : { px: (ptr.x - at.x) / at.unit, py: (at.y - ptr.y) / at.unit }) }; o.wait = 0; o.press(c); wake(); }

  // Compile the first scene now. The others follow one at a time while the visitor is not scrolling,
  // nearest first, because browsers without parallel compilation pause for a moment on each.
  const order = [...new Set(single ? [objects[single].scene] : Object.values(objects).map((o) => o.scene))];
  let building = order[0], quiet = 0; stage.start(building);
  function compile(dt, index) {
    if (building) { if (!stage.ready(building)) return; building = null; quiet = 0; }
    quiet = vel < .02 ? quiet + dt : 0;
    if (t < 2.6 || quiet < (stage.parallel ? 0 : .5)) return;
    const near = stops.filter((s) => s.obj && !stage.progs[s.obj.scene]).sort((a, b) => Math.abs(stops.indexOf(a) - index - .4) - Math.abs(stops.indexOf(b) - index - .4))[0];
    if (near) { building = near.obj.scene; stage.start(building); }
  }

  let last = 0, t = 0, sc = scrollY, vel = 0, dark = root.dataset.theme === 'light' ? 0 : 1, begun = false, raf = 0, stopId = null, still = 0;
  const fps = { n: 0, t: 0 };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const ms = Math.min(250, now - last || 16); last = now; const dt = Math.min(.05, ms / 1000);
    if (!calm) t += dt;
    fps.n++; fps.t += ms; if (fps.t > 700) { emit('fps', Math.round(fps.n / fps.t * 1000)); fps.n = fps.t = 0; }
    const sy = single ? 0 : scrollY; vel = damp(vel, cl(Math.abs(sy - sc) / 260), 7, dt); sc = calm ? sy : damp(sc, sy, 11, dt);
    ptr.sx = damp(ptr.sx, ptr.mx, 5, dt); ptr.sy = damp(ptr.sy, ptr.my, 5, dt);
    if (!ptr.down) ptr.drag.x = damp(ptr.drag.x, 0, 1.6, dt);
    dark = calm ? (root.dataset.theme === 'light' ? 0 : 1) : damp(dark, root.dataset.theme === 'light' ? 0 : 1, 9, dt);

    // where are we between two stops?
    let i = 0, k = 0;
    for (let j = 0; j < stops.length; j++) { if (sc <= stops[j].b + .5) { if (sc >= stops[j].a - .5 || j === 0) { i = j; k = 0; } else { i = j - 1; k = cl((sc - stops[i].b) / Math.max(1, stops[j].a - stops[i].b)); } break; } i = j; }
    const A = stops[i], B = k > 0 ? stops[i + 1] : null, S = B && k > .5 ? B : A;
    const near = k < .24 ? A.id : k > .64 && B ? B.id : null;
    emit('away', A.id === 'top' ? k : 1);
    if (near !== stopId) { stopId = near; onStop?.(near, i + (k > .5 ? 1 : 0)); }

    if (begun) compile(dt, i + k);
    if (!S.obj) { cur = null; stage.clear(); hover(null); return; }
    if (S !== cur) { cur = S; S.obj.arrive?.(); }
    const o = S.obj, made = begun && stage.ready(o.scene);
    // not compiled yet: keep the drop of mercury, then form the object out of it
    o.form = made ? (calm ? 1 : damp(o.form ?? (begun && o.scene !== order[0] ? 0 : 1), 1, 5, dt)) : 0;
    const pa = place(A), pb = B ? place(B) : null, e = ss(.06, .94, k), p = pa && pb ? { x: mix(pa.x, pb.x, e), y: mix(pa.y, pb.y, e) - Math.sin(Math.PI * k) * H * .05, unit: mix(pa.unit, pb.unit, e) } : { ...(pa || pb) };
    if (k && !pb) p.unit *= 1 - ss(.24, .5, k);
    if (k && !pa) p.unit *= ss(.5, .74, k);
    if (k && !pa) p.y += (1 - ss(.5, 1, k)) * H * .25;
    at = p;
    let alpha = 1;
    if (calm) { melt = 0; alpha = k ? (k < .5 ? 1 - ss(0, .4, k) : ss(.6, 1, k)) : 1; } else melt = k ? (k < .5 ? ss(0, .44, k) : 1 - ss(.56, 1, k)) : 0;
    if (begun) melt = Math.max(melt, 1 - ss(0, .97, o.form));
    if (melt > .05 && o.wait > 0) o.wait += dt;

    if (!begun) { if (!stage.ready(o.scene)) return; begun = true; for (const id of ['top', 'contact', 'pi-cpu-gpu']) { const m = objects[id]; m.write(m.word, tall && id === 'top', { from: [0, 0, 0], delay: id === 'top' ? .25 : 0 }); } root.classList.add('live'); }
    const over = !ptr.blocked && hit();
    ctx = { t, dt, melt, calm, fine, over, px: (ptr.x - p.x) / p.unit, py: (p.y - ptr.y) / p.unit, rot: [0, 0] };
    const swing = o.metal ? .20 : .34;
    const rot = calm ? [o.yaw || 0, o.pitch] : [(o.yaw || 0) + (fine ? -ptr.sx * swing : 0) + ptr.drag.x + (o.metal ? .07 * Math.sin(t * .6) : 0), o.pitch - (fine ? ptr.sy * .14 : 0) + (o.metal ? .03 * Math.sin(t * .9) : 0)];
    ctx.rot = rot; o.update(ctx);
    const a = t * .55, w = fine ? .7 : 0;
    stage.draw(made ? o.scene : order[0], { ...p, y: p.y + (calm ? 0 : Math.sin(t * 1.1) * p.unit * .025), rot, time: t, dark, k: o.k, melt, wob: vel, radius: Math.max(o.radius, melt > 0 ? 1.12 : 0), alpha, sun: [mix(Math.sin(a), ptr.sx * 1.5, w), .35 - (fine ? ptr.sy * .5 : 0), mix(Math.abs(Math.cos(a)) + .25, .7, w)], a: o.a, p: made ? o.p : BEAD, per: made ? o.per : 3, reach: made && melt < .01 ? o.metal?.reach : null });
    hover(over && fine ? o.label : null);
    stage.pace(ms);
    if (calm && ++still > 40) { cancelAnimationFrame(raf); raf = 0; }
  }
  function hover(label) { if (label !== hovering) { hovering = label; onHover?.(label); } }
  function wake() { still = 0; if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  let seen = true;
  new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) wake(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
  document.addEventListener('visibilitychange', () => { cancelAnimationFrame(raf); raf = 0; if (seen) wake(); });
  addEventListener('resize', () => { const was = tall; measure(); if (begun && was !== tall) objects.top.write(objects.top.word, tall && !single); wake(); });
  if (calm) { addEventListener('scroll', wake, { passive: true }); new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); }
  new ResizeObserver(measure).observe(document.body);
  if (canvas.dataset.word) objects[single].word = canvas.dataset.word;
  measure(); wake();

  return {
    objects, press, stage,
    spell(text) { const { word, cut } = clean(text); const o = objects.top; if (word.trim() && word !== o.word) { o.write(word, tall); wake(); } return { word, cut }; },
    get debug() { return { cur: cur?.id, melt, scale: stage.scale, card: stage.card, ms: Object.fromEntries(Object.entries(stage.progs).map(([k, v]) => [k, v.ms])), parallel: stage.parallel, strokes: objects.top.metal.s.length }; },
  };
}
