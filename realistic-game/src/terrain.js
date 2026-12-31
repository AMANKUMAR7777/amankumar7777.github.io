// The land, drawn as a quadtree of square patches: 8 m detail near the rider, 128 m on the horizon.
import * as T from 'three';
import { HALF, SIZE, clamp, smooth } from './map.js';

const N = 32, V = N + 1, LEAF = 256;
export class Terrain {
  constructor(map, material, group, origin) {
    Object.assign(this, { map, material, group, origin }); this.root = []; this.leaf = new Map(); this.queue = []; this.job = null; this.shown = []; this.reach = 1.35;
    for (let z = -HALF; z < HALF; z += 4096) for (let x = -HALF; x < HALF; x += 4096) this.root.push({ x, z, size: 4096, kids: null, mesh: null, used: 0 });
    const I = [];
    let e = V * V; const ring = []; for (let i = 0; i < N; i++) ring.push(i); for (let j = 0; j < N; j++) ring.push(j * V + N); for (let i = N; i > 0; i--) ring.push(N * V + i); for (let j = N; j > 0; j--) ring.push(j * V); this.ring = ring; for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length], c = e + k, d = e + (k + 1) % ring.length; I.push(a, b, c, b, d, c); } this.skirt = I; this.tick = 0;
  }
  *build(n) {
    const c = n.size / N, W = V + 2, H = new Float32Array(W * W), E = new Float32Array(W * W).fill(99), map = this.map, cell = c > 64 ? 1e9 : c; let y0 = 1e9;
    for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) { const h = cell === 1e9 ? map.coarse(n.x + (i - 1) * c, n.z + (j - 1) * c) : map.height(n.x + (i - 1) * c, n.z + (j - 1) * c, c); H[j * W + i] = h; if (cell !== 1e9) E[j * W + i] = map.margin; if (h < y0) y0 = h; } yield; }
    const total = V * V + this.ring.length, P = new Float32Array(total * 3), M = new Int8Array(total * 4), B = new Uint8Array(total * 4), o = [0, 0, 0, 0], skirt = c * .9 + 1.5; let hi = -1e9, k = 0; y0 = Math.floor(y0);
    for (let j = 0; j < V; j++) { for (let i = 0; i < V; i++, k++) { const q = (j + 1) * W + i + 1, h = H[q], dx = (H[q + 1] - H[q - 1]) / (2 * c), dz = (H[q + W] - H[q - W]) / (2 * c), l = 127 / Math.hypot(dx, 1, dz); P[k * 3] = i * c; P[k * 3 + 1] = h - y0; P[k * 3 + 2] = j * c; if (h > hi) hi = h; M[k * 4] = -dx * l; M[k * 4 + 1] = l; M[k * 4 + 2] = -dz * l; map.biome(n.x + i * c, n.z + j * c, h, o); o[1] *= smooth(7, 15, E[q]); for (let e = 0; e < 4; e++) B[k * 4 + e] = clamp(o[e], 0, 1) * 255; } if (j & 1) yield; }
    for (const a of this.ring) { P[k * 3] = P[a * 3]; P[k * 3 + 1] = P[a * 3 + 1] - skirt; P[k * 3 + 2] = P[a * 3 + 2]; for (let e = 0; e < 4; e++) { M[k * 4 + e] = M[a * 4 + e]; B[k * 4 + e] = B[a * 4 + e]; } k++; }
    // split every square along the diagonal that follows the ridge, or slopes turn into saw teeth
    const X = new Uint16Array(N * N * 6 + this.skirt.length); let t = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * V + i, b = a + 1, c = a + V, d = c + 1, q = (j + 1) * W + i + 1; if (Math.abs(H[q] - H[q + W + 1]) < Math.abs(H[q + 1] - H[q + W])) { X[t++] = a; X[t++] = c; X[t++] = d; X[t++] = a; X[t++] = d; X[t++] = b; } else { X[t++] = a; X[t++] = c; X[t++] = b; X[t++] = b; X[t++] = c; X[t++] = d; } } X.set(this.skirt, t);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(M, 4, true)); g.setAttribute('aB', new T.BufferAttribute(B, 4, true)); g.setIndex(new T.BufferAttribute(X, 1)); const r = n.size / 2, hh = (hi - y0) / 2; g.boundingSphere = new T.Sphere(new T.Vector3(r, hh, r), Math.hypot(r, r, hh + skirt));
    const m = new T.Mesh(g, this.material); m.userData.w = [n.x, y0, n.z]; this.settle(m); m.matrixAutoUpdate = true; m.visible = false; m.renderOrder = 2; if (n.size > 512) m.layers.enable(1); this.group.add(m); n.mesh = m; if (n.size === LEAF) { n.H = H; this.leaf.set((n.x / LEAF) * 4096 + n.z / LEAF, n); }
  }
  settle(m) { const w = m.userData.w, o = this.origin; m.position.set(w[0] - o.x, w[1] - o.y, w[2] - o.z); }
  drop(n) { if (n.kids) { n.kids.forEach(k => this.drop(k)); n.kids = null; } if (n.mesh) { this.group.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; if (n.H) { this.leaf.delete((n.x / LEAF) * 4096 + n.z / LEAF); n.H = null; } } n.dead = true; }
  far(n, x, z) { const dx = Math.max(n.x - x, 0, x - n.x - n.size), dz = Math.max(n.z - z, 0, z - n.z - n.size); return Math.hypot(dx, dz); }
  #visit(n, x, z) {        // returns true once this square can be drawn
    const d = this.far(n, x, z), R = this.reach * (n.size > 512 ? 1.6 : 1), split = n.size > LEAF && d < n.size * R - (n.kids ? 0 : n.size * .1); n.used = this.tick;
    if (split) { const s = n.size / 2; n.kids ||= [0, 1, 2, 3].map(k => ({ x: n.x + (k & 1) * s, z: n.z + (k >> 1) * s, size: s, kids: null, mesh: null })); let ok = true; for (const k of n.kids) if (!k.mesh) { ok = false; k.d = this.far(k, x, z); k.want = this.tick; if (!k.queued) { k.queued = true; this.queue.push(k); } } if (ok) { for (const k of n.kids) this.#visit(k, x, z); return; } if (!n.mesh && !n.queued) { n.queued = true; n.d = 0; n.want = this.tick; this.queue.push(n); } }
    else if (n.kids && d > n.size * (R + .25)) { n.kids.forEach(k => this.drop(k)); n.kids = null; }
    if (n.mesh) this.shown.push(n.mesh); else if (!n.queued) { n.queued = true; n.d = d; n.want = this.tick; this.queue.push(n); }
  }
  update(x, z, ms) {
    this.tick++; for (const m of this.shown) m.visible = false; this.shown.length = 0; for (const n of this.root) this.#visit(n, x, z); for (const m of this.shown) m.visible = true;
    const t = performance.now(); do { if (!this.job) { if (!this.queue.length) return true; this.queue.sort((a, b) => (b.d ?? 0) / b.size - (a.d ?? 0) / a.size); const n = this.queue.pop(); n.queued = false; if (n.dead || n.mesh || this.tick - n.want > 3) continue; this.job = this.build(n); } if (this.job.next().done) this.job = null; } while (performance.now() - t < ms); return false;
  }
  fill(x, z) { for (let i = 0; i < 12; i++) if (this.update(x, z, 1e9)) break; this.update(x, z, 1e9); }
  // Height of the triangles as drawn, so that wheels and tree trunks meet the ground exactly
  at(x, z) {
    const n = this.leaf.get(Math.floor(x / LEAF) * 4096 + Math.floor(z / LEAF)), i = Math.floor(x / 8), j = Math.floor(z / 8), u = x / 8 - i, v = z / 8 - j; let a, b, c, d;
    if (n) { const W = V + 2, q = (j - n.z / 8 + 1) * W + i - n.x / 8 + 1, H = n.H; a = H[q]; b = H[q + 1]; c = H[q + W]; d = H[q + W + 1]; } else { const h = (p, q) => this.map.height(p * 8, q * 8, 8); a = h(i, j); b = h(i + 1, j); c = h(i, j + 1); d = h(i + 1, j + 1); }
    if (Math.abs(a - d) < Math.abs(b - c)) return u > v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u;
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }
}
