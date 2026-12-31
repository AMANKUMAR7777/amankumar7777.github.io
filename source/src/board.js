// The bare board: copper, vias, small parts and printed lettering.
import * as THREE from 'three';
import { BOARD, STOPS, PATH } from './layout.js';
import { rng, offsetLine } from './kit.js';

const CELL = 0.25;
const W = Math.ceil((BOARD.x1 - BOARD.x0) / CELL);
const H = Math.ceil((BOARD.z1 - BOARD.z0) / CELL);
const D = Math.SQRT1_2;
const DIRS = [[1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D], [0, -1], [D, -D]];

// Keeps copper and parts from overlapping.
class Grid {
  constructor() { this.a = new Uint8Array(W * H); }
  at(x, z) {
    const i = Math.floor((x - BOARD.x0) / CELL);
    const j = Math.floor((z - BOARD.z0) / CELL);
    return i < 4 || j < 4 || i >= W - 4 || j >= H - 4 ? 1 : this.a[j * W + i];
  }
  rect(x, z, w, d, set) {
    const i0 = Math.floor((x - w / 2 - BOARD.x0) / CELL), i1 = Math.ceil((x + w / 2 - BOARD.x0) / CELL);
    const j0 = Math.floor((z - d / 2 - BOARD.z0) / CELL), j1 = Math.ceil((z + d / 2 - BOARD.z0) / CELL);
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H) { if (!set) return false; continue; }
        if (set) this.a[j * W + i] = 1;
        else if (this.a[j * W + i]) return false;
      }
    }
    return true;
  }
  walk(pts, fn) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL) + 1;
      for (let k = 0; k <= n; k++) if (fn(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n) === false) return false;
    }
    return true;
  }
  free(pts) { return this.walk(pts, (x, z) => !this.at(x, z)); }
  mark(pts, r = 1) {
    this.walk(pts, (x, z) => this.rect(x, z, r * CELL * 2, r * CELL * 2, true));
  }
}

export function layBoard(batch, silk, etch, footprints) {
  const rand = rng(7777);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const grid = new Grid();
  for (const f of footprints) grid.rect(f.x, f.z, f.w, f.d, true);
  grid.mark(PATH, 5);

  const trace = (pts, w) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const l = Math.hypot(bx - ax, bz - az);
      batch.add('trace', (ax + bx) / 2, 0, (az + bz) / 2, l, 1, w, -Math.atan2(bz - az, bx - ax));
      if (i < pts.length - 1) batch.add('joint', bx, 0, bz, w, 1, w);
    }
  };
  const via = (x, z, s = 1) => batch.add('via', x, 0.045, z, s, 1, s);
  const bundle = (mid, lanes, pitch, w, vias = true) => {
    const all = [];
    for (let i = 0; i < lanes; i++) all.push(offsetLine(mid, (i - (lanes - 1) / 2) * pitch));
    if (!all.every((l) => grid.free(l))) return false;
    all.forEach((l, i) => {
      // Stagger the ends so neighbouring vias do not touch.
      const cut = (i % 2) * 0.5;
      const end = l[l.length - 1], pre = l[l.length - 2];
      const len = Math.hypot(end[0] - pre[0], end[1] - pre[1]) || 1;
      l[l.length - 1] = [end[0] - ((end[0] - pre[0]) / len) * cut, end[1] - ((end[1] - pre[1]) / len) * cut];
      trace(l, w);
      grid.mark(l);
      if (vias) { via(...l[0]); via(...l[l.length - 1]); }
    });
    return true;
  };

  // Fan-out from the main chip.
  const PIN = 0.46;
  for (let side = 0; side < 4; side++) {
    for (const s of [-1, 1]) {
      const a = (side * Math.PI) / 2;
      const rot = (x, z) => [Math.round(Math.cos(a)) * x - Math.round(Math.sin(a)) * z, Math.round(Math.sin(a)) * x + Math.round(Math.cos(a)) * z];
      const z0 = s * 3.3;
      const leg = 3 + rand() * 1.5;
      const run = 5 + rand() * 5;
      const mid = [rot(7.6, z0), rot(7.6 + leg, z0), rot(7.6 + leg + run, z0 + s * run), rot(7.6 + leg + run + 6 + rand() * 6, z0 + s * run)];
      for (let i = 0; i < 9; i++) {
        const l = offsetLine(mid, (i - 4) * PIN);
        let ok = l.length;
        if (!grid.free(l)) ok = 3;
        const part = l.slice(0, ok);
        if (!grid.free(part)) continue;
        trace(part, 0.17);
        via(...part[part.length - 1], 0.9);
        batch.add('trace', ...((p) => [p[0], 0, p[1]])(l[0]), 0.4, 1, 0.17, -a);
        grid.mark(part);
      }
    }
  }

  // Larger parts claim their space first.
  const refs = { R: 1, C: 1, U: 2, L: 1, Y: 1, D: 1 };
  const ref = (k) => `${k}${refs[k]++}`;
  const near = (x, z) => STOPS.some((s) => Math.hypot(s.x - x, s.z - z) < 17);
  const place = (tries, w, d, fn, count = () => 1, gap = 0.5) => {
    for (let t = 0; t < tries; t++) {
      const x = BOARD.x0 + 3 + rand() * (BOARD.x1 - BOARD.x0 - 6);
      const z = BOARD.z0 + 3 + rand() * (BOARD.z1 - BOARD.z0 - 6);
      const turn = rand() < 0.5;
      const n = count();
      const pw = turn ? d : w;
      const pd = turn ? w : d;
      const tw = turn ? pw : pw * n + gap * (n - 1);
      const td = turn ? pd * n + gap * (n - 1) : pd;
      if (!grid.rect(x, z, tw + 0.6, td + 0.6, false)) continue;
      grid.rect(x, z, tw + 0.4, td + 0.4, true);
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2);
        fn(turn ? x : x + o * (pw + gap), turn ? z + o * (pd + gap) : z, turn ? Math.PI / 2 : 0, x, z);
      }
    }
  };
  const smd = (body, h) => (x, z, r) => {
    const c = Math.cos(r), s = Math.sin(r);
    batch.add(body, x, 0.04, z, 0.62, h, 0.68, r + Math.PI / 2);
    for (const e of [-1, 1]) batch.add('tin', x - s * e * 0.42 * 1, 0.04, z - c * e * 0.42, 0.24, h + 0.02, 0.7, r + Math.PI / 2);
  };
  const soic = (x, z, r) => {
    const c = Math.cos(r), s = Math.sin(r);
    batch.add('epoxy', x, 0.1, z, 2.6, 0.75, 3.6, r);
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) {
      const lx = e * 1.3, lz = (i - 2.5) * 0.58;
      batch.add('pin', x + lx * c + lz * s, 0.03, z - lx * s + lz * c, 0.62, 0.62, 0.24, r + (e < 0 ? Math.PI : 0));
    }
    etch.text(pick(['AK7777', 'SIFT-1', 'HONE-80', 'PDS-8C', 'BBP-16', 'LQ-0900', 'QLORA4']), 0.34, x, 0.856, z, r + Math.PI / 2, { px: 40, weight: 600 });
    if (near(x, z)) silk.text(ref('U'), 0.42, x + 2.6 * c, 0.05, z - 2.6 * s, 0, { px: 40, weight: 600 });
  };
  place(120, 5, 4.4, soic);
  place(60, 3, 3, (x, z) => {
    batch.add('ferrite', x, 0.05, z, 2.5, 1.35, 2.5);
    etch.text(pick(['100', '220', '4R7', '330']), 0.6, x, 1.41, z, 0, { px: 64 });
  });
  place(46, 3.4, 3.4, (x, z) => {
    batch.add('foot', x, 0.05, z, 2.9, 0.4, 2.9);
    batch.add('can', x, 0.4, z, 1.35, 2.6 + (rand() * 3 | 0) * 0.5, 1.35);
  });
  place(44, 3.6, 1.6, (x, z, r) => { batch.add('crystal', x, 0.05, z, 1, 1, 1, r); });
  // Wide buses first, then finer wiring in the gaps.
  for (const [tries, lanesOf, pitch, width, legs] of [
    [900, [6, 8, 10], 0.5, 0.17, [6, 20]],
    [2600, [2, 3, 4], 0.5, 0.17, [3, 14]],
    [5200, [1, 1, 2], 0.5, 0.15, [1.5, 9]],
    [500, [1], 1, 0.6, [4, 14]],
  ]) {
    for (let t = 0; t < tries; t++) {
      let x = BOARD.x0 + rand() * (BOARD.x1 - BOARD.x0);
      let z = BOARD.z0 + rand() * (BOARD.z1 - BOARD.z0);
      if (grid.at(x, z)) continue;
      const lanes = pick(lanesOf);
      let d = Math.floor(rand() * 8);
      const mid = [[x, z]];
      const n = 1 + Math.floor(rand() * 3);
      const min = lanes * pitch * 0.6;
      for (let k = 0; k < n; k++) {
        const l = min + legs[0] + rand() * (legs[1] - legs[0]);
        x += DIRS[d][0] * l;
        z += DIRS[d][1] * l;
        mid.push([x, z]);
        d = (d + (rand() < 0.5 ? 1 : 7)) % 8;
      }
      bundle(mid, lanes, pitch, width);
    }
  }

  // Small parts fill what is left, usually in tidy rows.
  const rowOf = () => 1 + Math.floor(rand() * 6);
  const labelled = (kind, fn) => (x, z, r) => {
    fn(x, z, r);
    if (near(x, z)) silk.text(ref(kind), 0.27, x + (r ? 1.15 : 0), 0.05, z + (r ? 0 : 1.15), 0, { px: 40, weight: 600 });
  };
  place(1500, 0.7, 1.2, labelled('R', smd('resistor', 0.3)), rowOf, 0.42);
  place(1500, 0.7, 1.2, labelled('C', smd('ceramic', 0.55)), rowOf, 0.42);
  for (let t = 0; t < 2600; t++) {
    const x = BOARD.x0 + 2 + rand() * (BOARD.x1 - BOARD.x0 - 4);
    const z = BOARD.z0 + 2 + rand() * (BOARD.z1 - BOARD.z0 - 4);
    if (grid.rect(x, z, 0.9, 0.9, false)) { via(x, z, 0.8 + rand() * 0.4); grid.rect(x, z, 0.75, 0.75, true); }
  }
  for (const [x, z] of [[-75, -81], [75, -81], [-75, 37], [75, 37]]) batch.add('hole', x, 0.03, z, 1, 1, 1);
}
