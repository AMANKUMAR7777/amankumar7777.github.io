// Liquid lettering. A word is a set of strokes; every stroke is a pair of springs,
// so letters can bend away from the cursor, shatter into beads and flow into other words.
// A path is a list of points. [x, y] is a straight line, [x, y, cx, cy] a curve with control point (cx, cy).
const arc = (x, y, rx, ry, from, to, n) => Array.from({ length: n + 1 }, (_, i) => {
  const s = (to - from) / n * Math.PI / 180, a = from * Math.PI / 180 + s * i, c = 1 / Math.cos(s / 2), p = [x + rx * Math.cos(a), y + ry * Math.sin(a)];
  return i ? [...p, x + rx * c * Math.cos(a - s / 2), y + ry * c * Math.sin(a - s / 2)] : p;
});
const O = arc(0, 0, .5, .65, 90, 450, 6);
const G = {
  A: [1.2, [[-.6, -.65], [0, .65], [.6, -.65]], [[-.36, -.22], [.36, -.22]]],
  B: [.84, [[-.38, .65], [-.38, -.65]], [[-.38, .65], ...arc(.05, .335, .30, .315, 90, -90, 3), [-.38, .02]], [[.05, .02], ...arc(.08, -.315, .36, .335, 90, -90, 3), [-.38, -.65]]],
  C: [.92, arc(.02, 0, .5, .65, 48, 312, 5)],
  D: [.92, [[-.42, -.65], [-.42, .65], ...arc(-.05, 0, .5, .65, 90, -90, 3), [-.42, -.65]]],
  E: [.78, [[.38, .65], [-.38, .65], [-.38, -.65], [.38, -.65]], [[-.38, 0], [.26, 0]]],
  F: [.76, [[.38, .65], [-.36, .65], [-.36, -.65]], [[-.36, .02], [.24, .02]]],
  G: [1, [...arc(0, 0, .5, .65, 48, 320, 5), [.47, -.03], [.14, -.03]]],
  H: [.94, [[-.47, -.65], [-.47, .65]], [[.47, -.65], [.47, .65]], [[-.47, 0], [.47, 0]]],
  I: [.06, [[0, -.65], [0, .65]]],
  J: [.68, [[.32, .65], ...arc(-.01, -.32, .33, .33, 0, -150, 3)]],
  K: [.86, [[-.42, -.65], [-.42, .65]], [[.42, .65], [-.40, -.08]], [[-.10, .17], [.44, -.65]]],
  L: [.74, [[-.36, .65], [-.36, -.65], [.38, -.65]]],
  M: [1.3, [[-.65, -.65], [-.65, .65], [0, -.25], [.65, .65], [.65, -.65]]],
  N: [1.08, [[-.54, -.65], [-.54, .65], [.54, -.65], [.54, .65]]],
  O: [1, O],
  P: [.82, [[-.38, -.65], [-.38, .65], ...arc(.08, .30, .33, .35, 90, -90, 3), [-.38, -.05]]],
  Q: [1, O, [[.14, -.26], [.5, -.66]]],
  R: [.86, [[-.38, -.65], [-.38, .65], ...arc(.08, .30, .33, .35, 90, -90, 3), [-.38, -.05]], [[.06, -.05], [.44, -.65]]],
  S: [.82, [...arc(0, .325, .36, .325, 35, 270, 4), ...arc(0, -.325, .40, .325, 90, -148, 4).slice(1)]],
  T: [1, [[-.5, .65], [.5, .65]], [[0, .65], [0, -.65]]],
  U: [.92, [[-.45, .65], ...arc(0, -.20, .45, .45, 180, 360, 3), [.45, .65]]],
  V: [1.1, [[-.55, .65], [0, -.65], [.55, .65]]],
  W: [1.5, [[-.75, .65], [-.38, -.65], [0, .40], [.38, -.65], [.75, .65]]],
  X: [.96, [[-.48, .65], [.48, -.65]], [[.48, .65], [-.48, -.65]]],
  Y: [1, [[-.5, .65], [0, 0], [.5, .65]], [[0, 0], [0, -.65]]],
  Z: [.92, [[-.45, .65], [.45, .65], [-.45, -.65], [.45, -.65]]],
  0: [1, O], 1: [.4, [[-.22, .36], [.1, .65], [.1, -.65]]],
  2: [.8, [...arc(0, .30, .37, .35, 165, -32, 4), [-.38, -.65], [.40, -.65]]],
  3: [.8, [...arc(0, .325, .34, .325, 150, -90, 4), ...arc(0, -.325, .40, .325, 90, -150, 4).slice(1)]],
  4: [.9, [[.22, -.65], [.22, .65], [-.44, -.26], [.46, -.26]]],
  5: [.8, [[.36, .65], [-.28, .65], ...arc(0, -.22, .40, .43, 142, -142, 5)]],
  6: [.84, arc(0, -.25, .40, .40, 155, -205, 6), [[.20, .65], [-.36, -.08]]],
  7: [.84, [[-.42, .65], [.42, .65], [-.08, -.65]]],
  8: [.84, arc(0, .33, .31, .32, -90, 270, 6), arc(0, -.30, .39, .35, 90, -270, 6)],
  9: [.84, arc(0, .25, .40, .40, -25, 335, 6), [[-.20, -.65], [.36, .08]]],
  '!': [.06, [[0, .65], [0, -.18]], [[0, -.62], [0, -.63]]],
  '?': [.74, [...arc(0, .33, .34, .32, 165, -55, 4), [0, -.03], [0, -.20]], [[0, -.62], [0, -.63]]],
  '-': [.5, [[-.25, 0], [.25, 0]]], '.': [.06, [[0, -.62], [0, -.63]]],
  '&': [.94, [[.46, -.65], [-.20, .20], ...arc(0, .38, .25, .27, 222, -42, 4), [-.28, -.06], ...arc(-.06, -.33, .34, .32, 135, 335, 4), [.44, -.10]]],
  '<': [.7, [[.34, .45], [-.34, 0], [.34, -.45]]], '>': [.7, [[-.34, .45], [.34, 0], [-.34, -.45]]], '/': [.6, [[-.3, -.65], [.3, .65]]],
  ' ': [.3],
  π: [1.24, [[-.62, .40], [-.40, .55], [.62, .55]], [[-.22, .55], [-.26, -.12], [-.48, -.62]], [[.26, .55], [.23, -.34], [.36, -.60], [.58, -.52]]],
};
export const MAX = 36;
const GAP = 0.56, LEAD = 1.98, R = 0.168;

// path -> strokes: centre, half length, bend, and whether it carries on smoothly from the stroke before it
function trace(line) {
  const out = []; let dir = null;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1].length ? line[i - 1] : [0, 0], [bx, by, cx = (ax + bx) / 2, cy = (ay + by) / 2] = line[i];
    if (Math.hypot(bx - ax, by - ay) < 1e-3) continue;
    const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, start = unit(cx - ax, cy - ay);
    out.push({ c: [(ax + bx) / 2, (ay + by) / 2, 0], h: [(bx - ax) / 2, (by - ay) / 2, 0], m: [cx - (ax + bx) / 2, cy - (ay + by) / 2, 0], join: !!dir && dir[0] * start[0] + dir[1] * start[1] > .93 });
    dir = unit(bx - cx, by - cy);
  }
  return out;
}
const strokesIn = (ch) => (G[ch] || [0]).slice(1).reduce((n, l) => n + trace(l).length, 0);
export function clean(text) {
  let out = '', n = 0;
  for (const c of text.toUpperCase()) { if (!G[c]) continue; n += strokesIn(c); if (n > MAX - 1) return { word: out, cut: true }; out += c; }
  return { word: out, cut: false };
}
export function layout(word, portrait) {
  const chars = [...word];
  const rows = portrait && chars.length > 3 ? [chars.slice(0, Math.ceil(chars.length / 2)), chars.slice(Math.ceil(chars.length / 2))] : [chars];
  const widths = rows.map((r) => r.reduce((w, c) => w + G[c][0], 0) + GAP * (r.length - 1));
  const strokes = [];
  rows.forEach((row, ri) => {
    let x = -widths[ri] / 2; const y = ((rows.length - 1) / 2 - ri) * LEAD;
    for (const c of row) { const [w, ...lines] = G[c]; const cx = x + w / 2; for (const l of lines) for (const s of trace(l)) strokes.push({ ...s, c: [cx + s.c[0], y + s.c[1], 0] }); x += w + GAP; }
  });
  return { strokes, width: Math.max(...widths, 1) + 2 * R, height: 1.3 + (rows.length - 1) * LEAD + 2 * R };
}

const rnd = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

export class Metal {
  constructor({ beads = 0 } = {}) { this.s = []; this.beads = beads; this.word = ''; this.box = { width: 6.6, height: 1.64 }; this.cursor = { x: 0, y: 0, r: 0, vx: 0, vy: 0 }; this.heat = 0; this.t = 0; }
  write(word, portrait, { from = null, delay = 0 } = {}) {
    const L = layout(word, portrait); this.word = word; this.box = L;
    const n = L.strokes.length;
    L.strokes.forEach((s, i) => {
      let k = this.s[i];
      if (!k) {
        const o = from || (this.s.length ? this.s[i % this.s.length].c : [0, 0, 0]);
        k = this.s[i] = { c: [o[0] + (rnd(i) - .5) * .5, o[1] + (rnd(i + 9) - .5) * .5, (rnd(i + 5) - .5) * .6], h: [0, 0, 0], m: [0, 0, 0], r: from ? .24 : .02, vc: [0, 0, 0], vh: [0, 0, 0], vm: [0, 0, 0], vr: 0, wake: 0, free: 0 };
      }
      k.to = s.c; k.th = s.h; k.tm = s.m; k.join = s.join; k.tr = R; k.wake = this.t + delay + i * Math.min(.028, .6 / n); k.dead = false;
    });
    for (let i = n; i < this.s.length; i++) { const k = this.s[i]; k.dead = true; k.to = [...(this.s[i % Math.max(n, 1)]?.to || [0, 0, 0])]; k.th = k.tm = [0, 0, 0]; k.join = false; k.tr = 0; k.wake = this.t; }
  }
  // break into beads that spin as a helix, then come home one after another
  shatter(x = 0, y = 0) {
    this.s.forEach((k, i) => {
      const dx = k.c[0] - x, dy = k.c[1] - y, d = Math.hypot(dx, dy) + .25, f = 7 / d;
      k.vc[0] += dx / d * f; k.vc[1] += dy / d * f; k.vc[2] += (rnd(i + this.t) - .3) * 9;
      k.free = this.t + .85 + (k.to[0] / this.box.width + .5) * .55 + rnd(i) * .12;
    });
  }
  settle() { this.s = this.s.filter((k) => !k.dead); for (const k of this.s) { k.c = [...k.to]; k.h = [...k.th]; k.m = [...k.tm]; k.r = k.tr; k.vc = [0, 0, 0]; k.vh = [0, 0, 0]; k.vm = [0, 0, 0]; } this.cursor.r = 0; }
  step(dt, pointer) {
    this.t += dt; let heat = 0; const n = this.s.length, sub = 2, d = Math.min(dt, 1 / 30) / sub, C = this.cursor;
    for (let q = 0; q < sub; q++) {
      const on = pointer.active ? 1 : 0;
      if (on && C.r < .01) { C.x = pointer.x; C.y = pointer.y; C.vx = C.vy = 0; }
      C.vx += ((pointer.x - C.x) * 240 - C.vx * 24) * d; C.vy += ((pointer.y - C.y) * 240 - C.vy * 24) * d; C.x += C.vx * d; C.y += C.vy * d; C.r += ((on ? .135 : 0) - C.r) * Math.min(1, d * 9);
      for (let i = 0; i < n; i++) {
        const k = this.s[i], loose = this.t < k.free, asleep = this.t < k.wake;
        let to = k.to, th = k.th, tm = k.tm, tr = k.tr, ks = 95, cs = 11;
        if (loose) { const a = i * 1.21 - this.t * 7.5, w = this.box.width; to = [((i + .5) / n - .5) * w, .82 * Math.sin(a), .82 * Math.cos(a)]; th = tm = [0, 0, 0]; tr = .235; ks = 70; cs = 9; }
        else if (asleep) { to = k.c; th = k.h; tm = k.m; tr = k.r; ks = 0; cs = 4; }
        let fx = 0, fy = 0, fz = 0, lean = 0;
        if (on && C.r > .02 && !loose) {
          const L2 = k.h[0] ** 2 + k.h[1] ** 2 + 1e-5, u = Math.max(-1, Math.min(1, ((C.x - k.c[0]) * k.h[0] + (C.y - k.c[1]) * k.h[1]) / L2));
          const dx = k.c[0] + k.h[0] * u - C.x, dy = k.c[1] + k.h[1] * u - C.y, m = Math.hypot(dx, dy) + 1e-3, e = Math.max(0, 1 - m / .8);
          const f = e * e * 58; fx = dx / m * f; fy = dy / m * f; fz = -e * e * 26; lean = u;
        }
        for (let a = 0; a < 3; a++) {
          const push = a === 0 ? fx : a === 1 ? fy : fz;
          k.vc[a] += ((to[a] - k.c[a]) * ks - k.vc[a] * cs + push) * d; k.c[a] += k.vc[a] * d;
          k.vh[a] += ((th[a] - k.h[a]) * ks * 1.15 - k.vh[a] * cs + push * lean * .8) * d; k.h[a] += k.vh[a] * d;
          k.vm[a] += ((tm[a] - k.m[a]) * ks * 1.15 - k.vm[a] * cs) * d; k.m[a] += k.vm[a] * d;
        }
        k.vr += ((tr - k.r) * 120 - k.vr * 16) * d; k.r = Math.max(0, k.r + k.vr * d);
        if (q === 0) heat += Math.min(4, Math.hypot(...k.vc) + Math.hypot(...k.vh));
      }
    }
    this.s = this.s.filter((k) => !(k.dead && k.r < .012));
    this.heat += (Math.min(1, heat / Math.max(1, n) / 2.6) - this.heat) * Math.min(1, dt * 8);
  }
  // gather pulls everything into one body while the page scrolls away
  pack(gather, time) {
    const g = 1 - gather, w = 1 - Math.min(1, gather * 1.3), out = [], hot = Math.min(1, Math.max(0, this.heat * 3 - .1) + gather * 6);
    for (const k of this.s) out.push([k.c[0] * g, k.c[1] * g, k.c[2] * g, k.r + gather * .16], [k.h[0] * w, k.h[1] * w, k.h[2] * w, k.join ? hot : 2], [k.m[0] * w, k.m[1] * w, k.m[2] * w, w * (Math.hypot(...k.h) + Math.hypot(...k.m) / 2) + k.r + gather * .16]);
    for (let i = 0; i < this.beads; i++) { const a = i / this.beads * Math.PI * 2 + time * .9, R2 = 1.28 * g; out.push([R2 * Math.cos(a), .34 * g * Math.sin(a) + .10 * Math.sin(a * 3 + time), R2 * Math.sin(a), .058], [0, 0, 0, 2], [0, 0, 0, .058]); }
    if (this.cursor.r > .004) out.push([this.cursor.x, this.cursor.y, .12, this.cursor.r * g], [0, 0, 0, 2], [0, 0, 0, this.cursor.r * g]);
    // how far the metal reaches, so only that part of the screen is drawn
    this.reach = out.reduce(([x, y], _, i) => (i % 3 ? [x, y] : [Math.max(x, Math.abs(out[i][0]) + out[i + 2][3]), Math.max(y, Math.abs(out[i][1]) + out[i + 2][3])]), [0, 0]).map((v) => v * 1.12 + .3);
    return out.slice(0, 117);
  }
  get radius() { return Math.hypot(this.box.width / 2, this.box.height / 2) + .75; }
}
