// Small parts and helpers used to assemble the board.
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// Collects thousands of identical parts and draws each kind in one call.
export class Batches {
  constructor() { this.kinds = new Map(); }
  def(name, geo, mat, { cast = true, receive = true } = {}) {
    this.kinds.set(name, { geo, mat, cast, receive, m: [] });
  }
  add(name, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) {
    Q.setFromAxisAngle(UP, ry);
    M.compose(P.set(x, y, z), Q, S.set(sx, sy, sz));
    this.kinds.get(name).m.push(...M.elements);
  }
  build(parent) {
    for (const { geo, mat, cast, receive, m } of this.kinds.values()) {
      if (!m.length) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, m.length / 16);
      mesh.instanceMatrix.array.set(m);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.kinds.clear();
  }
}

// Box with a chamfer on its top edges only: enough to catch light, very few triangles.
export function chamferBox(bevel = 0.08) {
  const b = 0.5 - bevel;
  const y1 = 1 - bevel;
  const ring = (r, y) => [[-r, y, -r], [r, y, -r], [r, y, r], [-r, y, r]];
  const rings = [ring(0.5, 0), ring(0.5, y1), ring(b, 1)];
  const pos = [];
  const quad = (a, c, d, e) => pos.push(...a, ...c, ...d, ...a, ...d, ...e);
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(rings[r][j], rings[r][i], rings[r + 1][i], rings[r + 1][j]);
    }
  }
  quad(rings[2][3], rings[2][2], rings[2][1], rings[2][0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// Gull-wing pin: leaves the chip, bends down, lands flat on its pad. Points along +x.
export function gullPin() {
  const s = new THREE.Shape();
  const top = [[0, 0.62], [0.34, 0.62], [0.52, 0.12], [1, 0.12]];
  const bot = [[1, 0], [0.44, 0], [0.26, 0.5], [0, 0.5]];
  [...top, ...bot].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
}

// Joins polyline segments offset sideways, keeping the spacing constant through bends.
export function offsetLine(pts, off) {
  const out = [];
  const nor = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  };
  for (let i = 0; i < pts.length; i++) {
    const a = i ? nor(pts[i - 1], pts[i]) : nor(pts[0], pts[1]);
    const b = i < pts.length - 1 ? nor(pts[i], pts[i + 1]) : a;
    const k = off / (1 + a[0] * b[0] + a[1] * b[1]);
    out.push([pts[i][0] + (a[0] + b[0]) * k, pts[i][1] + (a[1] + b[1]) * k]);
  }
  return out;
}

// Flat ribbon along a polyline, with the distance travelled stored on each vertex.
export function ribbon(pts, width, y) {
  const L = offsetLine(pts, -width / 2);
  const R = offsetLine(pts, width / 2);
  const pos = [];
  const nor = [];
  const dist = [];
  const idx = [];
  let d = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    pos.push(L[i][0], y, L[i][1], R[i][0], y, R[i][1]);
    nor.push(0, 1, 0, 0, 1, 0);
    dist.push(d, d);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('dist', new THREE.Float32BufferAttribute(dist, 1));
  g.setIndex(idx);
  return g;
}

// Printed lettering. Every label shares one texture, so all print is one draw call.
export class Print {
  constructor(size = 2048) {
    this.size = size;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.fillStyle = '#fff';
    this.ctx.textBaseline = 'alphabetic';
    this.x = 4; this.y = 4; this.row = 0;
    this.pos = []; this.uv = []; this.nor = []; this.idx = [];
    this.cache = new Map();
  }
  slot(key, w, h, paint) {
    if (this.cache.has(key)) return this.cache.get(key);
    if (this.x + w + 4 > this.size) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    const r = { x: this.x, y: this.y, w, h };
    this.ctx.save();
    this.ctx.translate(r.x, r.y);
    paint(this.ctx, w, h);
    this.ctx.restore();
    this.x += w + 6;
    this.row = Math.max(this.row, h);
    this.cache.set(key, r);
    return r;
  }
  // height is the cap height in board units; the label is centred on x, z.
  text(str, height, x, y, z, ry = 0, { px = 64, weight = 700, stretch = 100, align = 'center' } = {}) {
    const font = `${weight} ${px}px "Archivo Variable", Arial, sans-serif`;
    this.ctx.font = font;
    this.ctx.fontStretch = stretch > 110 ? 'expanded' : 'normal';
    const w = Math.ceil(this.ctx.measureText(str).width) + 8;
    const h = Math.ceil(px * 1.02);
    const r = this.slot(`${str}|${px}|${weight}|${stretch}`, w, h, (c) => {
      c.font = font;
      c.fontStretch = stretch > 110 ? 'expanded' : 'normal';
      c.fillText(str, 4, px * 0.8);
    });
    const scale = height / (px * 0.7);
    this.quad(r, w * scale, h * scale, x, y, z, ry, align);
    return w * scale;
  }
  quad(r, w, d, x, y, z, ry = 0, align = 'center') {
    const c = Math.cos(ry);
    const s = Math.sin(ry);
    const ox = align === 'left' ? w / 2 : 0;
    const base = this.pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const lx = (u - 0.5) * w + ox;
      const lz = (v - 0.5) * d;
      this.pos.push(x + lx * c + lz * s, y, z - lx * s + lz * c);
      this.nor.push(0, 1, 0);
      this.uv.push((r.x + u * r.w) / this.size, 1 - (r.y + v * r.h) / this.size);
    }
    this.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    const t = new THREE.CanvasTexture(this.canvas);
    t.anisotropy = 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    // The canvas holds white on transparent, so its alpha channel is the print.
    material.map = t;
    material.transparent = true;
    material.depthWrite = false;
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}

// Soft round glows drawn as camera-facing points. Cheap stand-in for bloom.
export function glowPoints(count, color, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute('power', new THREE.BufferAttribute(new Float32Array(count), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uH: { value: 800 } },
    vertexShader: `attribute float power; uniform float uSize, uH; varying float vP;
      void main(){ vP = power; vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = power > .002 ? min(uSize * uH * projectionMatrix[1][1] / -mv.z, 420.) : 0.; }`,
    fragmentShader: `uniform vec3 uColor; varying float vP;
      void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = pow(max(0., 1. - d), 2.6);
        gl_FragColor = vec4(uColor * a * vP, 1.); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  p.renderOrder = 5;
  return p;
}
