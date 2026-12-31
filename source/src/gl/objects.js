// What each object does by itself, under the cursor and when it is pressed.
import { Metal } from './metal.js';

const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const TAU = Math.PI * 2;
const rnd = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
const spring = (s, to, k, c, dt) => { const d = Math.min(dt, 1 / 30); s.v += ((to - s.x) * k - s.v * c) * d; s.x += s.v * d; return s.x; };

function letters(word, label, opts = {}) {
  const m = new Metal(opts);
  return {
    scene: 'strokes', metal: m, label, pitch: -.05, size: 0, radius: 4, k: .016, a: [0, 0, 0, 0], p: [], per: 3, word,
    write(w, portrait, o) { this.word = w; m.write(w, portrait, o); },
    update(c) { if (c.calm) m.settle(); else m.step(c.dt, { x: c.px, y: c.py, active: c.over && c.fine && c.melt < .05 }); this.p = m.pack(c.melt, c.t); this.radius = Math.max(1.5, m.radius * (1 - c.melt) + 1.5 * c.melt); this.k = .016 + .06 * Math.max(m.heat, cl(c.melt * 2)); },
    press(c) { m.shatter(c.px, c.py); },
  };
}

const quat = { axis: (x, y, z, a) => { const l = Math.hypot(x, y, z), s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; }, mul: (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], mix: (a, b, t) => { const s = a.reduce((n, v, i) => n + v * b[i], 0) < 0 ? -1 : 1, q = a.map((v, i) => v + (b[i] * s - v) * t), l = Math.hypot(...q); return q.map((v) => v / l); } };

// 30 flat faces spread evenly around a ball, each tilted and cut a little differently
const faces = Array.from({ length: 30 }, (_, i) => { const y = 1 - 2 * (i + .5) / 30, a = i * 2.39996, w = Math.sqrt(1 - y * y), v = [w * Math.cos(a), y, w * Math.sin(a)].map((c, k) => c + .28 * (rnd(i + k * 31) - .5)), l = Math.hypot(...v); return [...v.map((c) => c / l), .80 + .17 * rnd(i + 3)]; });

export function makeObjects(emit) {
  const base = { pitch: -.3, size: 2.9, radius: 1.5, k: 1, a: [0, 0, 0, 0], p: null };
  return {
    top: letters('AMAN', 'Break it'),
    contact: letters('HELLO', 'Break it'),

    honelm: {
      ...base, scene: 'honelm', p: faces, label: 'Switch', pitch: .24, radius: 1.42, hh: 1.2, done: true,
      set(v) { this.done = v; },
      arrive() { this.hh = 1.2; this.wait = .55; },
      update(c) { this.wait = Math.max(0, (this.wait || 0) - c.dt); const to = this.done && !this.wait ? -.85 : 1.2;   // 6 of 80 answers stay wrong, so 7.5% of the surface stays rough
        const gap = to - this.hh; this.hh = c.calm ? to : this.hh + Math.sign(gap) * Math.min(Math.abs(gap), c.dt * (1.1 + Math.abs(gap) * .9)); this.a = [this.hh, c.t * .45, 0, 0]; emit('honelm', cl((1.05 - this.hh) / 1.88)); },
      press() { this.done = !this.done; emit('honelm-set', this.done); },
    },
    lumenquill: {
      ...base, scene: 'lumenquill', label: 'Promote', pitch: -.2, size: 3.15, radius: 1.62, m: { x: 0, v: 0 }, spin: { x: 0, v: 0 }, hop: { x: 0, v: 0 }, queen: false,
      arrive() { this.queen = false; this.m.x = 0; this.wait = .8; },
      update(c) { if (this.wait > 0 && (this.wait -= c.dt) <= 0 && !this.queen) this.press(); const to = this.queen ? 1 : 0; if (c.calm) this.m.x = to; else { spring(this.m, to, 60, 11, c.dt); spring(this.hop, 0, 90, 8, c.dt); spring(this.spin, 0, 7, 3.4, c.dt); } this.k = cl(this.m.x, 0, 1.05); this.a = [c.t * .35 + this.spin.x, .2 * (1 - this.k) + Math.max(-.05, this.hop.x), 0, 0]; },
      press() { this.queen = !this.queen; this.hop.v = 3.1; this.spin.v += 22; emit('lumenquill', this.queen); },
    },
    billet: {
      ...base, scene: 'billet', label: 'Open', pitch: -.46, yaw: .62, size: 3.35, radius: 1.85, o: { x: 0, v: 0 }, open: false,
      arrive() { this.open = false; this.o.x = 0; this.wait = .7; },
      update(c) { if (this.wait > 0 && (this.wait -= c.dt) <= 0 && !this.open) this.press(); const to = this.open ? 1 : 0; this.k = c.calm ? to : spring(this.o, to, 42, 7, c.dt); this.k = cl(this.k, 0, 1.15); },
      press() { this.open = !this.open; this.label = this.open ? 'Close' : 'Open'; emit('billet', this.open); },
    },
    'glsl-stress': {
      ...base, scene: 'glsl-stress', label: 'Reshape', pitch: -.35, size: 2.75, radius: 1.42, k: 7, kick: 0,
      update(c) { this.kick = damp(this.kick, 0, 1.4, c.dt); const to = (c.over && c.fine ? 5.6 + c.px * 2.3 : 6.2 + 1.8 * Math.sin(c.t * .5)) - this.kick; this.k = c.calm ? 8 : damp(this.k, cl(to, 2.6, 9), 3.2, c.dt); this.yaw = c.t * .22; },
      press() { this.kick = 4; },
    },
    'paper-drive': {
      ...base, scene: 'paper-drive', label: 'Ripple', pitch: -.74, yaw: -.5, size: 3.95, radius: 2.05, at: [0, 0], lift: 0, ring: 0, idle: .6,
      arrive() { this.idle = .7; this.ring = 0; },
      update(c) {
        // where the cursor's ray meets the sheet
        const [yaw, pitch] = c.rot, cs = Math.cos(pitch), sn = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
        const turn = ([x, y, z]) => { const y2 = cs * y + sn * z, z2 = -sn * y + cs * z; return [cy * x + sy * z2, y2, -sy * x + cy * z2]; };
        const o = turn([0, 0, 9]), l = Math.hypot(c.px, c.py, 9), r = turn([c.px / l, c.py / l, -9 / l]), t = (-.05 - o[1]) / r[1], hit = [o[0] + r[0] * t, o[2] + r[2] * t];
        const over = c.over && c.fine && Math.abs(hit[0]) < 1.9 && Math.abs(hit[1]) < 1.6;
        if (over) this.at = this.lift < .03 ? hit : this.at.map((v, i) => damp(v, hit[i], 11, c.dt));
        this.lift = damp(this.lift, over ? 1 : 0, 6, c.dt);
        if (this.ring > 0) { this.ring += c.dt * 1.55; if (this.ring > 2.6) { this.ring = 0; this.idle = 1.5; } } else if (!over && !c.calm && (this.idle -= c.dt) < 0) this.ring = .02;
        this.a = [this.at[0], this.at[1], this.lift, this.ring];
      },
      press() { this.ring = .02; },
    },
    gigapixelcam: {
      ...base, scene: 'gigapixelcam', label: 'Shoot', pitch: -.16, yaw: .34, size: 2.95, radius: 1.5, o: { x: .1, v: 0 }, shut: 0, shots: 0, turn: { x: 0, v: 0 },
      arrive() { this.o.x = .02; this.shots = 0; emit('shots', 0); },
      update(c) { this.shut = Math.max(0, this.shut - c.dt); const to = this.shut > 0 ? -.05 : .60 + .07 * Math.sin(c.t * 1.1) + (c.over && c.fine ? .10 : 0); this.k = cl(c.calm ? .6 : spring(this.o, to, this.shut > 0 ? 900 : 120, this.shut > 0 ? 50 : 13, c.dt), .012, .82); spring(this.turn, this.shots, 60, 10, c.dt); this.a = [this.turn.x * .33, 0, 0, 0]; },
      press() { this.shut = .11; this.shots = this.shots >= 5 ? 1 : this.shots + 1; emit('shots', this.shots); },
    },
    'pi-cpu-gpu': { ...letters('π', 'Race', { beads: 11 }), size: 2.7, pitch: -.12, press() { emit('race'); this.metal.shatter(0, 0); } },
    siftai: {
      ...base, scene: 'siftai', label: 'Sort', pitch: -.22, size: 3.55, radius: 2.25, p: [], s: Array.from({ length: 9 }, () => ({ x: 0, v: 0 })), sorted: false, clock: 0,
      arrive() { this.sorted = false; this.s.forEach((s) => { s.x = 0; s.v = 0; }); this.wait = 1.1; emit('siftai', false); },
      update(c) {
        if (this.wait > 0 && (this.wait -= c.dt) <= 0 && !this.sorted) this.press();
        this.clock += c.dt;
        this.p = this.s.flatMap((s, i) => {
          const k = i % 3, n = Math.floor(i / 3), j = rnd(i + 11), u = i / 9 * TAU, to = this.sorted && this.clock > i * .055 ? 1 : !this.sorted && this.clock < i * .035 ? s.x : 0;
          const x = c.calm ? (this.sorted ? 1 : 0) : spring(s, to, to ? 85 : 30, to ? 12 : 8, c.dt), a = u + c.t * .55;
          const free = [1.5 * Math.cos(a), (i % 2 ? .62 : -.62) * (.75 + .35 * j) + .14 * Math.sin(2 * a + j * 6), 1.2 * Math.sin(a)], home = [(k - 1) * 1.1 + .07 * (n - 1), .09 * (n - 1), .30 * (1 - n)];
          const fq = quat.mul(quat.axis(rnd(i) - .5, rnd(i + 20) - .5, rnd(i + 30) - .5, c.t * .7 + j * 6), quat.axis(0, 1, 0, j * 3));
          return [[...free.map((v, d) => v + (home[d] - v) * x), 0], quat.mix(fq, [0, 0, 0, 1], cl(x))];
        });
      },
      press() { this.sorted = !this.sorted; this.clock = 0; this.label = this.sorted ? 'Undo' : 'Sort'; emit('siftai', this.sorted); },
    },
  };
}
