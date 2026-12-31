// The island: 32 x 32 km of terrain, roads, junctions and towns. Metres; x = east, z = south, y = up, sea level = 0.
// Land shape and biomes are plain functions. Roads and buildings are laid out by tools/build-world.mjs and loaded from assets/world.*
export const SIZE = 32768, HALF = SIZE / 2, STEP = 4;                       // STEP: metres between road samples
export const LANES = [4.93, 8.68, 12.43];                                   // motorway lane centres, left to right
export const KIND = {                                                       // half: tarmac half width, limit: km/h that traffic aims for
  mw: { id: 0, half: 17.1, limit: 125 }, main: { id: 1, half: 4.0, limit: 88 }, lane: { id: 2, half: 3.2, limit: 66 }, ramp: { id: 3, half: 2.9, limit: 62 } };
export const KINDS = ['mw', 'main', 'lane', 'ramp'];
export const PITCH = 86, STREET = 4.2, RING_IN = 9, RING_OUT = 19;          // town street grid, street half width, roundabout radii

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const cellSeed = (x, z) => (Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) >>> 0;

// --- gradient noise, about -1..1
const PERM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256);
{ const r = rng(20261), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; GX[i] = Math.cos(a) * 1.5; GZ[i] = Math.sin(a) * 1.5; } }
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, I = i & 255, J = j & 255, u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
  const A = PERM[PERM[I] + J], B = PERM[PERM[I + 1] + J], C = PERM[PERM[I] + J + 1], D = PERM[PERM[I + 1] + J + 1];
  const p = GX[A] * a + GZ[A] * b, q = GX[B] * (a - 1) + GZ[B] * b, r = GX[C] * a + GZ[C] * (b - 1), s = GX[D] * (a - 1) + GZ[D] * (b - 1); return mix(mix(p, q, u), mix(r, s, u), v);
}
const fbm = (x, z, n) => { let a = 1, t = 0, w = 0; for (let i = 0; i < n; i++) { t += a * noise(x, z); w += a; a *= .5; x = x * 2.03 + 17.3; z = z * 2.03 - 9.1; } return t / w; };

// --- the land before anything was built on it
export const mountains = (x, z) => { const a = (x - 3200) / 8200, b = (z + 8600) / 4700, c = (x + 9600) / 2600, d = (z + 5600) / 2400; return Math.max(smooth(1.05, .25, Math.hypot(a, b)), .55 * smooth(1, .2, Math.hypot(c, d))); };
export function natural(x, z) {
  const wx = x + 420 * noise(x / 2300, z / 2300 + 40), wz = z + 420 * noise(x / 2300 + 70, z / 2300);
  const r = Math.hypot(x / 15700, z / 15100) + .15 * fbm(x / 5600 + 3, z / 5600, 4); if (r > 1.16) return -40;
  const hill = 38 + 46 * fbm(wx / 3400, wz / 3400, 3) + 26 * fbm(wx / 940 + 5, wz / 940, 3) * (1 + .5 * noise(x / 2700, z / 2700 + 9)) + 3.2 * noise(x / 170, z / 170);
  let h = hill > 16 ? hill : 16 - 9 * (1 - Math.exp((hill - 16) / 9));                       // plains instead of bogs
  const m = mountains(x, z); if (m > 0) { const a = 1 - Math.abs(fbm(wx / 2700 + 11, wz / 2700, 4)) * 1.9, b = 1 - Math.abs(noise(wx / 760, wz / 760 + 30)) * 1.7; h += m * (90 + 560 * Math.max(0, a) ** 2 * (.45 + .55 * m) + 85 * b * m); }
  h -= 74 * Math.exp(-(((x + 3900) / 1500) ** 2 + ((z - 5200) / 1050) ** 2)) + 60 * Math.exp(-(((x - 9800) / 900) ** 2 + ((z - 2300) / 1300) ** 2));   // two lakes
  const c = smooth(1.02, .9, r); return -34 + (h + 34) * (c * c * .35 + c * .65);
}

export const FOREST = (x, z) => smooth(-.02, .13, fbm(x / 1700 + 21, z / 1700, 3) + .22 * noise(x / 310, z / 310) + .1 * mountains(x, z));

export class WorldMap {
  constructor(meta, buf) {
    this.nodes = meta.nodes; this.places = meta.nodes.filter(n => n.name); this.landmarks = meta.landmarks; let at = 0; const I = new Int32Array(buf, 0, meta.ints);
    this.roads = meta.roads.map((m, id) => { const r = { ...m, ...KIND[m.kind], id, type: KIND[m.kind].id }; const n = m.pts, cx = new Float64Array(n), cz = new Float64Array(n), cy = new Float64Array(n); for (let i = 0; i < n; i++) { cx[i] = I[at++] / 100; cz[i] = I[at++] / 100; cy[i] = I[at++] / 100; }
      const L = (n - 1) * 4 + 1; r.n = L; r.len = (L - 1) * STEP; r.X = new Float64Array(L); r.Z = new Float64Array(L); r.Y = new Float32Array(L); r.T = new Float32Array(L); r.K = new Float32Array(L); r.G = new Float32Array(L); r.lit = new Uint8Array(L); r.rail = new Uint8Array(L);
      const g = r.loop ? i => (i + n - 1) % (n - 1) : i => clamp(i, 0, n - 1), cr = (a, i, t) => { const p0 = a[g(i - 1)], p1 = a[g(i)], p2 = a[g(i + 1)], p3 = a[g(i + 2)]; return .5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t); };
      for (let i = 0; i < L; i++) { const k = i >> 2, t = (i & 3) / 4; r.X[i] = cr(cx, k, t); r.Z[i] = cr(cz, k, t); r.Y[i] = cr(cy, k, t); }
      const w = r.loop ? i => (i + L - 1) % (L - 1) : i => clamp(i, 0, L - 1); let prev = null; for (let i = 0; i < L; i++) { const a = w(i - 1), b = w(i + 1); let t = Math.atan2(r.X[b] - r.X[a], -(r.Z[b] - r.Z[a])); if (prev !== null) while (Math.abs(t - prev) > Math.PI) t += t < prev ? 2 * Math.PI : -2 * Math.PI; prev = r.T[i] = t; r.G[i] = (r.Y[b] - r.Y[a]) / (((r.loop || (i > 0 && i < L - 1)) ? 2 : 1) * STEP); }
      for (let i = 0; i < L; i++) { const a = Math.max(0, i - 2), b = Math.min(L - 1, i + 2); r.K[i] = (r.T[b] - r.T[a]) / ((b - a) * STEP); } return r; });
    this.buildings = new Float32Array(buf, meta.ints * 4, meta.floats); this.wrap = r => r.T[r.n - 1] - r.T[0];
    // spatial index: every fourth road sample, in 128 m cells
    this.cells = new Map(); const put = (x, z, v) => { const k = this.key(x, z); let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(v); }; this.C = [];
    for (const r of this.roads) for (let i = 0; i < r.n; i += 4) { put(r.X[i], r.Z[i], this.C.length); this.C.push([r.id, i]); }
    this.ncells = new Map(); this.nodes.forEach((n, i) => { n.id = i; n.cos = Math.cos(n.ang || 0); n.sin = Math.sin(n.ang || 0); const R = (n.H || RING_OUT) * 1.5 + 260; for (let a = Math.floor((n.x - R) / 512); a <= Math.floor((n.x + R) / 512); a++) for (let b = Math.floor((n.z - R) / 512); b <= Math.floor((n.z + R) / 512); b++) { const k = a * 4096 + b; if (!this.ncells.has(k)) this.ncells.set(k, []); this.ncells.get(k).push(n); } });
    this.hits = Array.from({ length: 12 }, () => ({ road: null, i: 0, s: 0, lat: 0, dist: 0, y: 0, d2: 0 })); this.nh = 0;
    this.#dress();
  }
  key(x, z) { return Math.floor(x / 128) * 4096 + Math.floor(z / 128); }
  // Every road within about 120 m of a point, with distance along it (s) and to the right of its centre line (lat)
  query(x, z) {
    const H = this.hits; let n = 0; const cx = Math.floor(x / 128), cz = Math.floor(z / 128);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = this.cells.get((cx + a) * 4096 + cz + b); if (!c) continue; for (let q = 0; q < c.length; q++) { const e = this.C[c[q]], r = this.roads[e[0]], dx = r.X[e[1]] - x, dz = r.Z[e[1]] - z, d = dx * dx + dz * dz; if (d > 17000) continue; let h = null; for (let k = 0; k < n; k++) if (H[k].road === r) { h = H[k]; break; } if (!h) { if (n === 12) continue; h = H[n++]; h.road = r; h.d2 = 1e9; } if (d < h.d2) { h.d2 = d; h.i = e[1]; } } }
    for (let k = 0; k < n; k++) this.refine(H[k], x, z); this.nh = n; return n;
  }
  refine(h, x, z) {
    const r = h.road, L = r.n; let best = 1e18, bi = 0, bt = 0; for (let o = -4; o < 4; o++) { let i = h.i + o; if (r.loop) i = (i + L - 1) % (L - 1); else if (i < 0 || i >= L - 1) continue; const ax = r.X[i], az = r.Z[i], ex = r.X[i + 1] - ax, ez = r.Z[i + 1] - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), dx = x - ax - ex * t, dz = z - az - ez * t, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; bt = t; } }
    const ex = r.X[bi + 1] - r.X[bi], ez = r.Z[bi + 1] - r.Z[bi], l = Math.hypot(ex, ez); h.i = bi; h.s = (bi + bt) * STEP; h.dist = Math.sqrt(best); h.lat = Math.sign((x - r.X[bi]) * -ez + (z - r.Z[bi]) * ex) * h.dist; h.y = mix(r.Y[bi], r.Y[bi + 1], bt); h.end = !r.loop && ((bi === 0 && bt === 0) || (bi === L - 2 && bt === 1)); h.over = ((x - r.X[bi]) * ex + (z - r.Z[bi]) * ez) / l; return h;
  }
  // Pose at distance s, lat metres to the right. th: heading (0 = north, clockwise)
  pose(r, s, lat, o) { if (r.loop) s = ((s % r.len) + r.len) % r.len; const f = clamp(s / STEP, 0, r.n - 1.001), i = f | 0, t = f - i, th = mix(r.T[i], r.T[i + 1], t); o.th = th; o.k = mix(r.K[i], r.K[i + 1], t); o.g = mix(r.G[i], r.G[i + 1], t); o.i = i; o.x = mix(r.X[i], r.X[i + 1], t) + Math.cos(th) * lat; o.z = mix(r.Z[i], r.Z[i + 1], t) + Math.sin(th) * lat; o.y = mix(r.Y[i], r.Y[i + 1], t) + this.profile(r, lat); return o; }
  // Shape of the road surface and its verge, relative to the centre line
  profile(r, lat) { const a = Math.abs(lat), h = r.half; if (r.type === 0) { if (a < 2.25) return .05 * (1 - (a / 2.25) ** 2); if (a < h) return -.012 * (a - 2.25); return -.178 - .05 - .42 * smooth(h + .4, h + 5, a); } if (a < h) return -.018 * a; return -.018 * h - .05 - .5 * smooth(h + .3, h + 4.6, a); }
  nodesNear(x, z) { return this.ncells.get(Math.floor(x / 512) * 4096 + Math.floor(z / 512)); }
  // Terrain height. cell: grid spacing of the mesh that will use it, so that coarse triangles never cut through a road
  height(x, z, cell = 8) {        // also leaves the distance to the nearest road edge in this.margin
    let h = natural(x, z); const N = this.nodesNear(x, z), n = this.query(x, z), pad = 3 + cell * 1.35;
    if (N) for (const q of N) { const dx = x - q.x, dz = z - q.z; let d; if (q.H) { const u = Math.abs(dx * q.cos + dz * q.sin), v = Math.abs(-dx * q.sin + dz * q.cos); d = Math.hypot(Math.max(0, u - q.H), Math.max(0, v - q.H)); } else d = Math.max(0, Math.hypot(dx, dz) - RING_OUT - 4); const t = q.y - .34, w = smooth(pad, pad + 18 + 2.4 * Math.abs(h - t), d); h = t + (h - t) * w; }
    let bridge = false; this.margin = 99; for (let k = 0; k < n; k++) this.margin = Math.min(this.margin, this.hits[k].dist - this.hits[k].road.half); for (let k = 0; k < n; k++) if (this.hits[k].road.bridge && this.hits[k].dist < 14 && cell < 12) bridge = true;
    for (let pass = 3; pass >= 0; pass--) for (let k = 0; k < n; k++) { const e = this.hits[k], r = e.road; if ((r.type === 0 ? 0 : r.type === 3 ? 1 : r.type === 1 ? 2 : 3) !== pass) continue; const over = this.isBridge(r, e.i); if (over) continue; const t = e.y - (r.type === 0 ? .62 : .5), by = r.type === 0 && bridge, edge = by ? r.half + 4 : r.half + pad, w = smooth(edge, edge + (by ? 13 : 10 + 2 * Math.abs(h - t)), e.dist); if (w < 1) h = t + (h - t) * w; }
    return h;
  }
  coarse(x, z) { let h = natural(x, z); const N = this.nodesNear(x, z); if (N) for (const q of N) if (q.H) { const w = smooth(q.H * 1.2, q.H * 1.2 + 160, Math.hypot(x - q.x, z - q.z)); h = q.y - 1.2 + (h - q.y + 1.2) * w; } return h; }
  isBridge(r, i) { return r.bridge && Math.abs(i * STEP - r.len / 2) < 36; }
  // forest, farmland, bare rock, beach: 0..1 each
  biome(x, z, h, o) { const f = FOREST(x, z), m = mountains(x, z); o[2] = smooth(330, 460, h + 60 * noise(x / 240, z / 240)); o[3] = smooth(4.6, 2.4, h + 1.2 * noise(x / 60, z / 60)); o[0] = f * (1 - o[2]) * smooth(3.5, 7, h); o[1] = (1 - smooth(0, .3, f)) * smooth(.45, .15, m) * smooth(5, 9, h) * smooth(-.38, -.12, noise(x / 1300 + 60, z / 1300)); return o; }
  #dress() {        // street lamps near towns and interchanges, guard rails where they are needed
    const near = (x, z, R) => this.nodes.some(n => (n.H ? n.H > 150 : n.ix) && Math.hypot(n.x - x, n.z - z) < R + (n.H || 0));
    for (const r of this.roads) for (let i = 0; i < r.n; i += 9) { const on = r.kind !== 'lane' && near(r.X[i], r.Z[i], r.type === 0 ? 700 : 420) ? 1 : 0; let R = 0, L = 0;
      if (r.type === 0) { R = L = 1; } else if (!this.isBridge(r, i)) for (const sg of [1, -1]) { const t = r.T[i], d = r.half + 24, q = natural(r.X[i] + Math.cos(t) * d * sg, r.Z[i] + Math.sin(t) * d * sg); if (r.Y[i] - q > 6.5) { if (sg > 0) R = 1; else L = 1; } }
      for (let j = i; j < Math.min(r.n, i + 9); j++) { r.lit[j] = on; r.rail[j] = R | L << 1; } }
    for (const r of this.roads) if (!r.loop) for (let i = 0; i < r.n; i++) if (i < 8 || i > r.n - 9) r.rail[i] = 0;                 // open at junctions
    const mw = this.roads.find(r => r.type === 0); if (mw) for (const r of this.roads) if (r.type === 3) for (let i = 0; i < r.n; i += 2) { const h = { road: mw, i: 0 }; let best = 1e18; for (let j = Math.floor(r.ms / STEP) - 130; j < r.ms / STEP + 130; j += 4) { const q = (j + mw.n - 1) % (mw.n - 1), d = (mw.X[q] - r.X[i]) ** 2 + (mw.Z[q] - r.Z[i]) ** 2; if (d < best) { best = d; h.i = q; } } this.refine(h, r.X[i], r.Z[i]); if (h.dist < 25) for (let o = -5; o <= 5; o++) mw.rail[(h.i + o + mw.n - 1) % (mw.n - 1)] &= h.lat > 0 ? ~1 : ~2; }
  }
  // Shortest way by road between two road positions, as a list of {road, from, to} in metres
  route(ra, sa, rb, sb) {
    const D = new Map(), P = new Map(), Q = [], sp = { mw: 1 / 2.1, main: 1, lane: 1.35, ramp: .9 }; const relax = (n, d, p) => { if (d < (D.get(n) ?? 1e18)) { D.set(n, d); P.set(n, p); Q.push([d, n]); } }; const mwR = this.roads.find(r => r.type === 0); let best = null, bd = 1e18;
    const same = (from, to) => ({ road: ra, from, to }); const fin = (d, n, leg) => { if (d < bd) { bd = d; best = [n, leg]; } };
    const alongMw = (from, to) => ((to - from) % mwR.len + mwR.len) % mwR.len;                      // forward carriageway; the other one is the reverse
    const M = []; for (const r of this.roads) if (r.type === 3) M.push(r); const joinsMw = (from, fwd, d0, p) => { for (const r of M) if (r.out && r.fwd === fwd) { const L = fwd ? alongMw(from, r.ms) : alongMw(r.ms, from); if (L > 60) relax(r.a, d0 + (L + 1e-3) * sp.mw + r.len * sp.ramp, { ...p, legs: [{ road: mwR, from, to: from + (fwd ? L : -L) }, { road: r, from: 0, to: r.len }] }); } };
    if (ra === rb && ra.type !== 0) fin(Math.abs(sa - sb) * sp[ra.kind], null, same(sa, sb));
    if (ra.type === 0) for (const f of [true, false]) { joinsMw(sa, f, 0, { from: null }); if (rb === ra) fin((f ? alongMw(sa, sb) : alongMw(sb, sa)) * sp.mw, null, { road: mwR, from: sa, to: sa + (f ? alongMw(sa, sb) : -alongMw(sb, sa)) }); }
    else if (ra.type === 3) { if (ra.out) relax(ra.a, (ra.len - sa) * sp.ramp, { from: null, legs: [{ road: ra, from: sa, to: ra.len }] }); else joinsMw(ra.ms, ra.fwd, (ra.len - sa) * sp.ramp, { from: null }); }
    else { relax(ra.a, sa * sp[ra.kind], { from: null, legs: [same(sa, 0)] }); relax(ra.b, (ra.len - sa) * sp[ra.kind], { from: null, legs: [same(sa, ra.len)] }); }
    while (Q.length) { let m = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[m][0]) m = i; const [d, n] = Q.splice(m, 1)[0]; if (d > D.get(n)) continue; if (d > bd) break;
      for (const arm of this.nodes[n].arms) { const r = this.roads[arm.road]; if (r.type === 3) { if (!r.out) { if (rb.type === 0) { const L = r.fwd ? alongMw(r.ms, sb) : alongMw(sb, r.ms); fin(d + r.len * sp.ramp + L * sp.mw, n, [{ road: r, from: 0, to: r.len }, { road: mwR, from: r.ms, to: r.ms + (r.fwd ? L : -L) }]); } for (const e of M) if (e.out && e.fwd === r.fwd) { const L = r.fwd ? alongMw(r.ms, e.ms) : alongMw(e.ms, r.ms); if (L > 900) relax(e.a, d + (r.len + e.len) * sp.ramp + L * sp.mw, { from: n, legs: [{ road: r, from: 0, to: r.len }, { road: mwR, from: r.ms, to: r.ms + (r.fwd ? L : -L) }, { road: e, from: 0, to: e.len }] }); } } continue; }
        const from = arm.end ? r.len : 0; if (r === rb) fin(d + Math.abs(sb - from) * sp[r.kind], n, { road: r, from, to: sb }); relax(arm.end ? r.a : r.b, d + r.len * sp[r.kind] + 25, { from: n, legs: [{ road: r, from, to: r.len - from }] }); } }
    if (!best) return null; const out = [].concat(best[1]); let n = best[0]; while (n !== null) { const p = P.get(n); out.unshift(...p.legs); n = p.from; } return out;
  }
}
