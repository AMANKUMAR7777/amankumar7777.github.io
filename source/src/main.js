import '@fontsource-variable/jost/wght.css';
import '@fontsource-variable/figtree/wght.css';
import './style.css';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(ScrollTrigger, SplitText, Flip);

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

/* ---------- color grade ---------- */

let stage = null;
const picks = $$('[name=grade]');
picks.forEach((input) => {
  input.checked = input.value === root.dataset.grade;
  input.addEventListener('change', () => {
    root.dataset.grade = input.value;
    stage?.theme();
    try {
      localStorage.setItem('grade', input.value);
    } catch {}
  });
});

/* ---------- 3D scene ---------- */

const hash = location.hash;
const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) < 4;
import('./scene.js')
  .then(({ createStage }) => {
    stage = createStage($('#stage'), { still: calm, quality: small && hash !== '#debug' ? 1 : 2, locked: hash === '#debug' });
    stage.theme(true);
    measure();
    follow();
    if (import.meta.env.DEV || hash === '#debug') window.stage = stage;
    return stage.start();
  })
  .catch((err) => console.warn('3D scene unavailable, showing the page without it.', err));

/* ---------- scroll ---------- */

const lenis = calm ? null : new Lenis({ lerp: 0.085, anchors: { duration: 1.8 } });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

const stops = $$('[data-stop]');
const ticks = $$('[data-tick]');
const sceneName = $('.scene');
const navLinks = $$('.links-main a');
const spot = $('.spot');
let marks = [];
let end = 1;
let frame = { top: 0, height: innerHeight };

function measure() {
  marks = stops.map((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.offsetHeight, id: el.id }));
  end = Math.max(1, root.scrollHeight - innerHeight);
  slide(true);
  frame = $('#stage').getBoundingClientRect();
  stage?.rooms(
    stops.map((el) => {
      const pin = $('.pin', el);
      const roof = $('.top').offsetHeight / frame.height;
      if (!pin) return [roof, 0.6];
      const words = Math.min(...[...pin.children].map((c) => c.offsetTop));
      return [roof, (words - frame.top) / frame.height - 0.02];
    }),
  );
}

// Each boundary between scenes rebuilds the set. Inside a scene, scrolling moves the camera.
function follow() {
  if (!marks.length) measure();
  const vh = innerHeight;
  let goal = 0;
  for (let i = 1; i < marks.length; i++) goal += clamp01(((scrollY - (marks[i].top - vh)) / vh - 0.06) / 0.86);
  stage?.scrollTo(goal, marks.map((m) => clamp01((scrollY - m.top + vh * 0.12) / Math.max(1, m.height - vh * 0.9))));

  const here = Math.round(goal);
  const id = marks[here]?.id;
  ticks.forEach((t, i) => {
    t.classList.toggle('here', i === here);
    t.classList.toggle('done', i < here);
  });
  sceneName.textContent = ticks[here]?.textContent || '';
  const inWork = here > 0 && here < 9;
  const now = navLinks.find((a) => a.hash === `#${id}` || (a.hash === '#work' && inWork)) || null;
  if (now !== current) {
    current = now;
    navLinks.forEach((a) => (a === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    slide();
  }
}

// The spotlight follows the scene, or the pointer while it is over a link.
let current = null;
let hovered = null;
let aim = null;
function slide(instant) {
  const to = hovered || current;
  navLinks.forEach((a) => a.classList.toggle('lit', a === to));
  const wasOn = spot.classList.contains('on');
  spot.classList.toggle('on', !!to);
  if (!to?.offsetWidth) return;
  const x = to.offsetLeft + to.offsetWidth / 2 - spot.offsetWidth / 2;
  if (instant || calm || !wasOn) {
    aim = x;
    gsap.set(spot, { x, rotation: 0, overwrite: true });
  } else if (x !== aim) {
    // It hangs from the top edge, so it lags behind and swings before it settles.
    const lean = Math.max(-26, Math.min(26, (x - aim) * 0.16));
    aim = x;
    gsap.to(spot, { x, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
    gsap.timeline({ overwrite: 'auto' }).to(spot, { rotation: lean, duration: 0.18, ease: 'power2.out' }).to(spot, { rotation: 0, duration: 1.3, ease: 'elastic.out(1, 0.32)' });
  }
}
navLinks.forEach((a) => {
  a.addEventListener('pointerenter', () => ((hovered = a), slide()));
  a.addEventListener('focus', () => ((hovered = a), slide()));
  a.addEventListener('blur', () => ((hovered = null), slide()));
});
$('.links-main').addEventListener('pointerleave', () => ((hovered = null), slide()));

// Drag across the cubes to scrub. Each cube is a scene, the gaps are the way between them.
const timeline = $('.scenes');
let drag = null;
const seek = (e) => {
  const centers = ticks.map((t) => t.getBoundingClientRect()).map((b) => b.left + b.width / 2);
  const last = centers.length - 1;
  const at = clamp01((e.clientX - centers[0]) / (centers[last] - centers[0])) * last;
  const i = Math.min(last - 1, Math.floor(at));
  const y = Math.min(end, marks[i].top + (marks[i + 1].top - marks[i].top) * (at - i));
  if (lenis) lenis.scrollTo(y, { duration: 0.5, force: true });
  else scrollTo(0, y);
};
timeline.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  stop();
  drag = { x: e.clientX, moved: false };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.moved && Math.abs(e.clientX - drag.x) < 5) return;
  drag.moved = true;
  root.classList.add('scrubbing');
  seek(e);
});
for (const type of ['pointerup', 'pointercancel'])
  addEventListener(type, () => {
    if (drag?.moved) timeline.dataset.dragged = '1';
    setTimeout(() => delete timeline.dataset.dragged, 0);
    drag = null;
    root.classList.remove('scrubbing');
  });
timeline.addEventListener('click', (e) => timeline.dataset.dragged && (e.preventDefault(), e.stopPropagation()), true);
timeline.addEventListener('dragstart', (e) => e.preventDefault());

// Full-screen menu on phones.
const menu = $('.menu');
$('.menu-open').addEventListener('click', () => {
  stop();
  menu.showModal();
  lenis?.stop();
});
$('.menu-close').addEventListener('click', () => menu.close());
menu.addEventListener('close', () => lenis?.isStopped && lenis.start());
$$('a', menu).forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    lenis?.start();
    menu.close();
    const target = $(a.hash);
    lenis ? lenis.scrollTo(target, { duration: 1.8, force: true }) : target.scrollIntoView();
  }),
);
addEventListener('scroll', follow, { passive: true });
const watch = new ResizeObserver(() => {
  measure();
  follow();
});
$$('.pin .copy').forEach((el) => watch.observe(el));
ScrollTrigger.addEventListener('refresh', () => {
  measure();
  follow();
});

/* ---------- play the page as a film ---------- */

let reel = 0;
const playButtons = $$('[data-play]');
if (lenis) playButtons.forEach((b) => (b.hidden = false));
function stop() {
  if (!reel) return;
  reel = 0;
  root.classList.remove('playing');
  $('.play').setAttribute('aria-label', 'Play the film');
  $('.play span').textContent = 'Play';
}
async function play() {
  const mine = (reel = Date.now());
  root.classList.add('playing');
  $('.play').setAttribute('aria-label', 'Stop');
  $('.play span').textContent = 'Stop';
  const glide = (y, duration, easing) => new Promise((done) => lenis.scrollTo(y, { duration, easing, force: true, onComplete: done }));
  const cut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  if (scrollY > end - 40) lenis.scrollTo(0, { immediate: true });
  for (const m of marks) {
    const out = m.top + m.height - innerHeight;
    if (out < scrollY - 20) continue;
    if (m.top > scrollY) await glide(m.top, 3.4, cut);
    if (reel !== mine) return;
    if (m.id === 'more') await glide(m.top + innerHeight * 0.5, 4, (t) => t);
    else if (out > scrollY + 10) await glide(out, 6.5, (t) => t);
    else await new Promise((done) => setTimeout(done, 3000));
    if (reel !== mine) return;
  }
  stop();
}
playButtons.forEach((b) =>
  b.addEventListener('click', () => {
    if (reel) {
      stop();
      lenis.scrollTo(scrollY, { immediate: true });
    } else play();
  }),
);
for (const type of ['wheel', 'touchmove', 'keydown'])
  addEventListener(type, (e) => {
    if (type === 'keydown' && (e.key === 'Tab' || (e.target.closest?.('[data-play]') && /^( |Enter)$/.test(e.key)))) return;
    if (reel) {
      stop();
      lenis.scrollTo(scrollY, { immediate: true });
    }
  }, { passive: true });

/* ---------- reveals ---------- */

// Lines are fixed before letters change weight, so a title never re-wraps mid-reveal.
const letters = (el, onSplit) =>
  SplitText.create(el, { type: 'lines,words,chars', wordsClass: 'word', charsClass: 'char', autoSplit: true, onSplit });

// Titles arrive the way a lens finds focus: thin and blurred, then solid and sharp.
const unfocused = { fontWeight: 300, opacity: 0, filter: 'blur(18px)' };

function openHero() {
  let done = false;
  letters($('[data-hero-title]'), ({ chars }) => {
    if (done) return;
    done = true;
    root.classList.add('shown');
    gsap
      .timeline({ delay: 1 })
      .from(chars, { ...unfocused, duration: 2.2, ease: 'power3.out', stagger: { each: 0.09, from: 'center' }, clearProps: 'filter' }, 0)
      .from('[data-hero]', { opacity: 0, filter: 'blur(8px)', duration: 1.4, ease: 'power2.out', stagger: 0.28, clearProps: 'filter' }, 1.1);
  });
}

function reveals() {
  // The opening title drifts out of focus as the camera pushes past it.
  gsap.to('.hero .copy', { opacity: 0, filter: 'blur(14px)', scale: 1.14, ease: 'power1.in', scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=62%', scrub: 0.4 } });

  $$('[data-title]').forEach((el) =>
    letters(el, ({ chars }) =>
      gsap.from(chars, {
        ...unfocused, ease: 'power2.out', stagger: 0.07,
        scrollTrigger: el.closest('.pin')
          ? { trigger: el.closest('.stop'), start: 'top 16%', end: 'top -26%', scrub: 0.6 }
          : { trigger: el, start: 'top 92%', end: 'top 50%', scrub: 0.5 },
      }),
    ),
  );

  // Words drift out of focus before the set comes apart.
  $$('.project .pin').forEach((pin) => {
    const scene = pin.closest('.stop');
    gsap.to([$('.copy', pin), $('.subtitle span', pin)], { opacity: 0, filter: 'blur(10px)', ease: 'power1.in', scrollTrigger: { trigger: scene, start: 'bottom 98%', end: 'bottom 58%', scrub: 0.3 } });
  });

  // Body text follows line by line, then the legend and buttons.
  $$('[data-lines]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 105, duration: 0.9, ease: 'power3.out', stagger: 0.08,
          scrollTrigger: { trigger: el.closest('.stop'), start: 'top -14%', toggleActions: 'play none none reverse' },
        }),
    });
    const words = [...$$('[data-rise]', el.closest('.copy')), $('.subtitle', el.closest('.pin'))].filter(Boolean);
    gsap.from(words, {
      opacity: 0, y: 26, duration: 0.8, ease: 'power3.out', stagger: 0.12, delay: 0.25,
      scrollTrigger: { trigger: el.closest('.stop'), start: 'top -14%', toggleActions: 'play none none reverse' },
    });
  });

  // List rows tip up into place in small groups.
  const rows = $$('.row');
  gsap.set(rows, { opacity: 0, rotateX: -55, y: 30 });
  ScrollTrigger.batch(rows, {
    start: 'top 94%', once: true,
    onEnter: (batch) => gsap.to(batch, { opacity: 1, rotateX: 0, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07, clearProps: 'transform' }),
  });

  // The about text inks in as it is read.
  const ink = $('[data-ink]');
  gsap.fromTo(SplitText.create(ink, { type: 'words' }).words, { opacity: 0.16 }, {
    opacity: 1, ease: 'none', stagger: 0.1,
    scrollTrigger: { trigger: ink, start: 'top 82%', end: 'bottom 48%', scrub: 0.4 },
  });
}

// The words never wait for the 3D scene. It fades in behind them when it is ready.
const patience = new Promise((done) => setTimeout(done, 2500));
Promise.race([document.fonts.ready, patience]).then(() => {
  if (!calm) {
    openHero();
    reveals();
  }
  ScrollTrigger.refresh();
  // Land correctly when the page is opened on a section link.
  const target = hash.length > 1 && document.getElementById(hash.slice(1));
  if (target) lenis ? lenis.scrollTo(target, { immediate: true, force: true }) : target.scrollIntoView();
});

/* ---------- filter ---------- */

const chips = $$('[data-filter]');
chips.forEach((chip) =>
  chip.addEventListener('click', () => {
    const rows = $$('.row');
    const pick = chip.dataset.filter;
    chips.forEach((c) => c.setAttribute('aria-pressed', c === chip));
    const apply = () => rows.forEach((r) => (r.hidden = pick !== 'all' && r.dataset.group !== pick));
    if (calm) {
      apply();
      return ScrollTrigger.refresh();
    }
    gsap.killTweensOf(rows);
    gsap.set(rows, { opacity: 1, clearProps: 'transform' });
    const before = Flip.getState(rows);
    apply();
    Flip.from(before, {
      duration: 0.6, ease: 'power3.inOut', stagger: 0.015,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, rotateX: -55 }, { opacity: 1, rotateX: 0, duration: 0.55, stagger: 0.03, clearProps: 'transform' }),
      onComplete: () => ScrollTrigger.refresh(),
    });
  }),
);

/* ---------- pointer ---------- */

const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - ((e.clientY - frame.top) / frame.height) * 2];
const solid = (t) => t.closest?.('a, button, label, h1, h2, h3, p, li, .top, .dock');

if (fine && !calm) {
  const cursor = $('#cursor');
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
  let grab = null;

  addEventListener('pointermove', (e) => {
    cx(e.clientX);
    cy(e.clientY);
    cursor.classList.add('on');
    cursor.classList.toggle('link', !!e.target.closest?.('a, button, label'));
    if (grab) {
      stage?.drag(e.clientX - grab.x, e.clientY - grab.y);
      grab.moved += Math.hypot(e.clientX - grab.x, e.clientY - grab.y);
      grab.x = e.clientX;
      grab.y = e.clientY;
    }
    stage?.point(...ndc(e), !grab);
  });
  root.addEventListener('pointerleave', () => {
    cursor.classList.remove('on');
    stage?.point(9, 9, false);
  });
  addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    cursor.classList.add('down');
    if (solid(e.target)) return;
    e.preventDefault();
    grab = { x: e.clientX, y: e.clientY, moved: 0 };
    stage?.hold(true);
  });
  addEventListener('mouseup', (e) => {
    cursor.classList.remove('down');
    if (grab && grab.moved < 6) stage?.shock(...ndc(e));
    grab = null;
    stage?.hold(false);
  });

  // Buttons lean toward the pointer.
  $$('[data-magnet]').forEach((el) => {
    const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' });
    const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const b = el.getBoundingClientRect();
      x((e.clientX - b.left - b.width / 2) * 0.22);
      y((e.clientY - b.top - b.height / 2) * 0.3);
    });
    el.addEventListener('pointerleave', () => (x(0), y(0)));
  });

  // Project text tilts a little in 3D, opposite the model.
  $$('[data-tilt]').forEach((el) => {
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.8, ease: 'power3' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.8, ease: 'power3' });
    el.closest('.pin').addEventListener('pointermove', (e) => {
      const [x, y] = ndc(e);
      rx(y * 2);
      ry(x * 3);
    });
  });
} else if (!calm) {
  addEventListener('click', (e) => {
    if (!solid(e.target)) stage?.shock(...ndc(e));
  });
}

/* ---------- contact ---------- */

const copy = $('#copy');
copy.addEventListener('click', async (e) => {
  const label = $('span', copy);
  try {
    await navigator.clipboard.writeText('aman.build@proton.me');
    label.textContent = 'Address copied';
    stage?.shock(...ndc(e));
  } catch {
    label.textContent = 'Copy failed, use the address on the left';
  }
  clearTimeout(copy.timer);
  copy.timer = setTimeout(() => (label.textContent = 'Copy address'), 2400);
});

const clock = $('#clock');
const tick = () => {
  const text = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date());
  const live = $$('#clock').at(0) || clock;
  if (live) live.textContent = text;
};
tick();
setInterval(tick, 20000);

