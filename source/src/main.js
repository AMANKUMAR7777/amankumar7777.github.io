import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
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

/* ---------- 3D scene, loaded after the text is readable ---------- */

let stage = null;
import('./scene.js')
  .then(({ createStage }) => {
    stage = createStage($('#stage'), { still: calm });
    stage.theme(root.dataset.lights === 'off', true);
    measure();
    follow();
    stage.start();
    root.classList.add('scene');
    if (import.meta.env.DEV || location.hash === '#debug') window.stage = stage;
  })
  .catch((err) => console.warn('3D scene unavailable, showing the page without it.', err));

/* ---------- scroll ---------- */

const lenis = calm ? null : new Lenis({ lerp: 0.11, anchors: true });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

const stops = $$('[data-stop]');
const dots = $$('[data-dot]');
const work = $('#work');
const navLinks = $$('.top nav a');
let marks = [];

function measure() {
  marks = stops.map((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.offsetHeight, id: el.id }));
  const head = $('.top').offsetHeight / innerHeight;
  stage?.rooms(
    stops.map((el) => {
      const copy = $('.pin .copy', el);
      if (!copy) return [head, 0.6];
      const below = parseFloat(getComputedStyle(copy.parentElement).paddingBottom);
      return [head, 1 - (copy.offsetHeight + below) / innerHeight - 0.025];
    }),
  );
}

// Each boundary between sections drives one rebuild of the model.
function follow() {
  if (!marks.length) measure();
  const vh = innerHeight;
  let goal = 0;
  for (let i = 1; i < marks.length; i++) goal += clamp01(((scrollY - (marks[i].top - vh)) / vh - 0.1) / 0.78);
  const now = marks[Math.round(goal)];
  const local = now ? Math.min(0.5, Math.max(-0.5, (scrollY + vh / 2 - now.top) / now.height - 0.5)) : 0;
  stage?.scrollTo(goal, local);

  const id = now?.id;
  dots.forEach((d) => d.classList.toggle('here', d.dataset.dot === id));
  const inWork = dots.some((d) => d.dataset.dot === id);
  $('.dots').classList.toggle('on', inWork);
  navLinks.forEach((a) => a.classList.toggle('here', a.hash === `#${id}` || (a.hash === '#work' && inWork)));
}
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

/* ---------- light switch ---------- */

const lights = $('#lights');
function setLights(on, instant) {
  root.dataset.lights = on ? 'on' : 'off';
  lights.setAttribute('aria-checked', on);
  $('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--ground').trim();
  stage?.theme(!on, instant);
}
setLights(root.dataset.lights !== 'off', true);
lights.addEventListener('click', () => {
  const on = root.dataset.lights === 'off';
  setLights(on);
  try {
    localStorage.setItem('lights', on ? 'on' : 'off');
  } catch {}
});

/* ---------- reveals ---------- */

const NARROW = '"wdth" 50';

// Lines are fixed before letters change width, so a title never re-wraps mid-reveal.
const letters = (el, onSplit) =>
  SplitText.create(el, { type: 'lines,words,chars', wordsClass: 'word', charsClass: 'char', autoSplit: true, onSplit });

function openHero() {
  let played = false;
  letters($('[data-hero-title]'), ({ chars }) => {
    if (played) return;
    played = true;
    root.classList.add('shown');
    gsap
      .timeline({ delay: 0.15 })
      .from(chars, { fontVariationSettings: NARROW, duration: 1, ease: 'expo.out', stagger: 0.022 }, 0)
      .from(chars, { opacity: 0, y: '0.5em', duration: 0.7, ease: 'power3.out', stagger: 0.022 }, 0)
      .from('[data-hero]', { opacity: 0, y: 28, duration: 0.9, ease: 'power3.out', stagger: 0.12 }, 0.75);
  });
}

function reveals() {
  // Titles stretch open letter by letter, tied to the scrollbar.
  $$('[data-title]').forEach((el) =>
    letters(el, ({ chars }) =>
      gsap.from(chars, {
        fontVariationSettings: NARROW, opacity: 0, y: '0.7em', rotateX: -80, transformOrigin: '50% 100%', ease: 'power2.out', stagger: 0.07,
        scrollTrigger: el.closest('.pin')
          ? { trigger: el.closest('.stop'), start: 'top 62%', end: 'top 4%', scrub: 0.5 }
          : { trigger: el, start: 'top 95%', end: 'top 45%', scrub: 0.5 },
      }),
    ),
  );

  // Body text follows line by line, then the legend and buttons.
  $$('[data-lines]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 105, duration: 0.9, ease: 'power3.out', stagger: 0.08,
          scrollTrigger: { trigger: el.closest('.stop'), start: 'top 28%', toggleActions: 'play none none reverse' },
        }),
    });
    gsap.from($$('[data-rise]', el.closest('.copy')), {
      opacity: 0, y: 26, duration: 0.8, ease: 'power3.out', stagger: 0.12, delay: 0.25,
      scrollTrigger: { trigger: el.closest('.stop'), start: 'top 28%', toggleActions: 'play none none reverse' },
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

document.fonts.ready.then(() => {
  if (!calm) {
    openHero();
    reveals();
  }
  ScrollTrigger.refresh();
  // Land correctly when the page is opened on a section link.
  const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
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

const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
const solid = (t) => t.closest?.('a, button, h1, h2, h3, p, li, header');

if (fine && !calm) {
  const cursor = $('#cursor');
  const cx = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
  const cy = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
  let grab = null;

  addEventListener('pointermove', (e) => {
    cx(e.clientX);
    cy(e.clientY);
    cursor.classList.add('on');
    cursor.classList.toggle('link', !!e.target.closest?.('a, button'));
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
      rx(y * 3);
      ry(x * 4.5);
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

