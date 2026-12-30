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
const rolling = import('./scene.js')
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
const played = $('.played');
const navLinks = $$('.top nav a');
let marks = [];
let end = 1;

function measure() {
  marks = stops.map((el) => ({ top: el.getBoundingClientRect().top + scrollY, height: el.offsetHeight, id: el.id }));
  end = Math.max(1, root.scrollHeight - innerHeight);
  ticks.forEach((t, i) => (t.style.left = `${1.5 + 97 * Math.min(1, marks[i].top / end)}%`));
  const head = $('.bar.top').offsetHeight;
  stage?.rooms(
    stops.map((el) => {
      const pin = $('.pin', el);
      if (!pin) return [0.1, 0.62];
      const bar = Math.min(head, innerHeight * 0.12) / innerHeight;
      const words = Math.min(...[...pin.children].map((c) => c.offsetTop));
      return [bar, words / innerHeight - 0.015];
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
  played.style.scale = `${0.015 + 0.97 * clamp01(scrollY / end)} 1`;
  const m = marks[here];
  const settled = Math.abs(goal - here) < 0.02 && (here || scrollY < vh * 0.5) && scrollY > m.top - vh * 0.02;
  caption(settled ? id : '');
  const inWork = here > 0 && here < 9;
  navLinks.forEach((a) => a.classList.toggle('here', a.hash === `#${id}` || (a.hash === '#work' && inWork)));
}

// Subtitles cut in once a shot has settled, and out before the next one.
const captionEl = $('.caption');
let spoken = '';
function caption(id) {
  if (id === spoken || (!root.classList.contains('shown') && !calm)) return;
  spoken = id;
  const text = (id && $(`#${id} .subtitle`)?.textContent) || '';
  gsap.killTweensOf(captionEl);
  gsap.timeline().to(captionEl, { opacity: 0, duration: captionEl.textContent ? 0.2 : 0 }).add(() => (captionEl.textContent = text)).to(captionEl, { opacity: text ? 1 : 0, duration: 0.3 });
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

/* ---------- play the page as a film ---------- */

let reel = 0;
const playButtons = $$('[data-play]');
if (lenis) playButtons.forEach((b) => (b.hidden = false));
function stop() {
  if (!reel) return;
  reel = 0;
  root.classList.remove('playing');
  $('.play span').textContent = 'Play';
}
async function play() {
  const mine = (reel = Date.now());
  root.classList.add('playing');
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

// Lines are fixed before letters change width, so a title never re-wraps mid-reveal.
const letters = (el, onSplit) =>
  SplitText.create(el, { type: 'lines,words,chars', wordsClass: 'word', charsClass: 'char', autoSplit: true, onSplit });

// Titles arrive the way a lens finds focus: narrow and blurred, then wide and sharp.
const unfocused = { fontVariationSettings: '"wdth" 96', opacity: 0, filter: 'blur(18px)' };

function openHero() {
  let done = false;
  letters($('[data-hero-title]'), ({ chars }) => {
    if (done) return;
    done = true;
    root.classList.add('shown');
    gsap
      .timeline({ delay: 1.5 })
      .from(chars, { ...unfocused, duration: 2.2, ease: 'power3.out', stagger: { each: 0.09, from: 'center' }, clearProps: 'filter' }, 0)
      .from('[data-hero]', { opacity: 0, filter: 'blur(8px)', duration: 1.4, ease: 'power2.out', stagger: 0.28, clearProps: 'filter' }, 1.1)
      .add(follow, 2.6);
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
    gsap.to(pin.children, { opacity: 0, filter: 'blur(10px)', ease: 'power1.in', scrollTrigger: { trigger: scene, start: 'bottom 98%', end: 'bottom 58%', scrub: 0.3 } });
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
    gsap.from($$('[data-rise]', el.closest('.copy')), {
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

const patience = new Promise((done) => setTimeout(done, 4000));
Promise.all([document.fonts.ready, Promise.race([rolling, patience])]).then(() => {
  if (!calm) {
    stage?.replay();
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

const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];
const solid = (t) => t.closest?.('a, button, label, h1, h2, h3, p, li, .bar');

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

