// Cars, vans and lorries. All vehicles of one type are drawn in one call, near ones in full detail.
import * as T from 'three';
import { LANES, theta, slope } from './road.js';
import { worldly, G, SKY_GLSL, additive, keepMask } from './env.js';

const PAINT = [[.55, .56, .57], [.3, .31, .32], [.012, .013, .015], [.05, .052, .056], [.62, .62, .6], [.03, .06, .16], [.2, .012, .012], [.1, .11, .12], [.62, .62, .6], [.02, .03, .03], [.13, .1, .075], [.34, .35, .35]];
const MIX = ['duster', 'tucson', 'up', 'civic', 'e30', 'sprinter', 'truck', 'tucson', 'sprinter', 'truck', 'up', 'duster'];
const kmh = v => v / 3.6;
const p = { x: 0, y: 0, z: 0 }, m4 = new T.Matrix4(), e = new T.Euler(0, 0, 0, 'YXZ'), q = new T.Quaternion(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);

function lorry() {                     // articulated lorry in the same vertex format as the converted cars
  const P = [], N = [], C = [], M = [], I = []; const L = 15.6, H = 3.95, W = 1.27, half = L / 2;
  const put = (g, col, rough, metal, kind = 0, wheel = 0) => { const b = P.length / 3, a = g.attributes, ix = g.index; for (let i = 0; i < a.position.count; i++) { P.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i)); N.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); C.push(...col.map(c => Math.sqrt(c) * 255), 255); M.push(rough * 255, metal * 255, kind * 40, wheel); } for (let i = 0; i < ix.count; i++) I.push(b + ix.getX(i)); };
  const box = (x0, x1, y0, y1, z0, z1, ...r) => put(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), ...r);
  const D = [.02, .02, .022], S = [.42, .43, .44], Wt = [.6, .6, .58];
  box(-W, W, 1.12, H, -half + 2.5, half - .06, Wt, .42, 0, 1);                                                  // trailer body
  for (const k of [-1, 1]) { box(k * W - .03, k * W + .03, 1.06, 1.2, -half + 2.5, half, S, .4, .8); box(k * W - .03, k * W + .03, H - .1, H + .02, -half + 2.5, half, S, .4, .8); box(k * W - .035, k * W + .035, 1.06, H, half - .12, half, S, .4, .8);
    for (let z = -half + 4; z < half - 1; z += 1.35) box(k * W - .012, k * W + .012, 1.2, H - .1, z, z + .03, [.4, .4, .39], .5, 0);
    box(k * W * .98 - .02, k * W * .98 + .02, .55, 1.0, -half + 5, half - 4.6, [.5, .5, .49], .5, 0); }
  box(-W, W, H - .12, H + .02, half - .08, half, S, .4, .8); box(-W, W, 1.02, 1.18, half - .1, half + .02, S, .4, .8);
  box(-.012, .012, 1.18, H - .12, half - .06, half + .006, [.12, .12, .12], .6, 0); for (const x of [-.85, -.42, .42, .85]) { box(x - .02, x + .02, 1.1, H - .08, half, half + .045, S, .35, .9); box(x - .07, x + .07, 1.35, 1.42, half, half + .06, S, .35, .9); }
  for (const x of [-1.18, 1.18]) for (const y of [1.6, 2.4, 3.2]) box(x - .05, x + .05, y - .06, y + .06, half - .04, half + .03, D, .6, 0);
  for (let i = 0; i < 7; i++) box(-1.15 + i * .33, -.98 + i * .33, 1.055, 1.105, half + .02, half + .026, i % 2 ? [.5, .5, .48] : [.45, .015, .01], .3, 0);
  box(-1.2, 1.2, .5, .62, half - .3, half - .18, S, .5, .6); box(-1.22, 1.22, .74, .98, half - .16, half - .04, D, .7, 0);                      // underrun bar, lamp board
  for (const k of [-1, 1]) { box(k * .98 - .2, k * .98 + .2, .79, .93, half - .05, half + .0, [.4, .01, .01], .15, 0, 3); box(k * .69 - .07, k * .69 + .07, .79, .93, half - .05, half + .0, [.5, .16, .01], .15, 0, 5); box(k * 1.0 - .3, k * 1.0 + .3, .2, .74, half - 1.02, half - 1.0, D, .9, 0); }
  box(-.26, .26, .78, .92, half - .04, half + .004, [.55, .55, .5], .4, 0);                                                              // plate
  box(-.45, .45, .75, 1.12, -half + 2.6, half - .5, D, .8, 0);
  const wheel = (x, z) => { const g = new T.CylinderGeometry(.5, .5, .34, 20).rotateZ(Math.PI / 2).translate(x, .5, z); put(g, [.025, .025, .025], .9, 0); const h = new T.CylinderGeometry(.27, .27, .36, 14).rotateZ(Math.PI / 2).translate(x, .5, z); put(h, [.3, .3, .3], .5, .6); };
  for (const k of [-1, 1]) for (const z of [half - 1.7, half - 3.0, half - 4.3, -half + 1.35, -half + 4.6]) wheel(k * 1.06, z);
  // cab
  const cab = new T.BoxGeometry(2.46, 2.75, 2.2, 6, 6, 4); const A = cab.attributes.position; for (let i = 0; i < A.count; i++) { let [x, y, z] = [A.getX(i), A.getY(i), A.getZ(i)]; const f = Math.max(0, (y + .1) / 1.4); if (z < 0) z += f * .32 * (-z / 1.1) + Math.pow(Math.abs(x) / 1.23, 4) * .16 * (-z / 1.1); A.setXYZ(i, x, y, z); } cab.computeVertexNormals(); put(cab.translate(0, 2.05, -half + 1.12), [.5, .5, .5], .25, 0, 1);
  put(new T.BoxGeometry(2.2, .95, .04).rotateX(.2).translate(0, 2.55, -half + .1), [.01, .01, .012], .05, 0, 2); box(-1.1, 1.1, 1.05, 1.95, -half - .02, -half + .1, D, .5, 0); for (let i = 0; i < 4; i++) box(-.95, .95, 1.15 + i * .2, 1.19 + i * .2, -half - .05, -half, S, .3, .9);
  box(-1.24, 1.24, .42, 1.0, -half - .06, -half + .3, [.2, .2, .2], .5, 0); for (const k of [-1, 1]) { box(k * .92 - .22, k * .92 + .22, .68, .9, -half - .08, -half - .05, [.8, .8, .8], .1, 0, 4); box(k * 1.24 - .02, k * 1.24 + .02, 2.1, 2.9, -half + .55, -half + 1.25, [.01, .01, .012], .05, 0, 2); box(k * 1.45 - .1, k * 1.45 + .1, 2.1, 2.85, -half + .1, -half + .2, D, .4, 0); }
  put(new T.BoxGeometry(2.3, .85, 1.7).rotateX(-.25).translate(0, 3.6, -half + 1.4), [.5, .5, .5], .3, 0, 1);
  return { P, N, C, M, I, len: L, wide: 2.55, high: H, axles: [0, 0], radius: .5, tail: [.98, .86, half], head: [.92, .79, -half - .08] };
}

export class Traffic {
  constructor(scene, world, manifest, bin) {
    this.world = world; this.types = {}; this.cars = []; this.density = 1; this.near = 14; const NEAR = 5, FAR = 16;
    const type = (t, geos) => { const U = { uAx: { value: new T.Vector3(t.axles[0], t.axles[1], t.radius) } };
      const mat = worldly(new T.MeshStandardMaterial({ roughness: 1, metalness: 1 }), { key: 'car', mask: 'vSt.z', uniforms: U,
        vert: s => s.replace('#include <common>', '#include <common>\n attribute vec4 aCol, aMat, iState; attribute vec3 iPaint; varying vec4 vCol, vMt, vSt; varying vec3 vPt; uniform vec3 uAx;')
          .replace('#include <begin_vertex>', `vec3 transformed = position * 8.; vCol = aCol; vMt = aMat; vSt = iState; vPt = iPaint;
            if (aMat.w > .2) { float az = aMat.w < .6 ? uAx.x : uAx.y, c = cos(iState.w), s = sin(iState.w); vec2 r = transformed.yz - vec2(uAx.z, az); transformed.yz = vec2(r.x * c - r.y * s, r.x * s + r.y * c) + vec2(uAx.z, az); }`),
        frag: s => s.replace('#include <common>', '#include <common>\n varying vec4 vCol, vMt, vSt; varying vec3 vPt; float gK;')
          .replace('#include <map_fragment>', `gK = floor(vMt.z * 6.375 + .5); vec3 bc = vCol.rgb * vCol.rgb; if (gK == 1.) bc = vPt; if (gK == 2.) bc = vec3(.006); if (gK == 3.) bc = vec3(.12, .004, .004); if (gK == 4.) bc = vec3(.35); diffuseColor.rgb = bc;`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vMt.x, .16);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMt.y;')
          .replace('#include <emissivemap_fragment>', 'if (gK == 3.) totalEmissiveRadiance = vec3(1., .035, .02) * vSt.x; if (gK == 4.) totalEmissiveRadiance = vec3(1., .96, .88) * vSt.y;') });
      const mk = (g, n) => { const me = new T.InstancedMesh(g, mat, n); me.frustumCulled = false; me.count = 0; me.layers.enable(1); me.instanceMatrix.setUsage(T.DynamicDrawUsage); g.setAttribute('iPaint', new T.InstancedBufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('iState', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); scene.add(me); return me; };
      this.types[t.id] = { ...t, lod: [mk(geos[0], NEAR), mk(geos[1], FAR)] }; };
    for (const t of manifest) type(t, t.lods.map(l => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Int16Array(bin, l.pos, l.verts * 4), 4, true)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(bin, l.nor, l.verts * 4), 4, true)); g.setAttribute('aCol', new T.BufferAttribute(new Uint8Array(bin, l.col, l.verts * 4), 4, true)); g.setAttribute('aMat', new T.BufferAttribute(new Uint8Array(bin, l.mat, l.verts * 4), 4, true)); g.setIndex(new T.BufferAttribute(l.wide ? new Uint32Array(bin, l.idx, l.count) : new Uint16Array(bin, l.idx, l.count), 1)); return g; }));
    const t = lorry(), g = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(t.P.map(x => x / 8), 3)); g.setAttribute('normal', new T.Float32BufferAttribute(t.N, 3)); g.setAttribute('aCol', new T.BufferAttribute(new Uint8Array(t.C), 4, true)); g.setAttribute('aMat', new T.BufferAttribute(new Uint8Array(t.M), 4, true)); g.setIndex(t.I); return g; }; type({ id: 'truck', ...t }, [g(), g()]);
    // lamp glows (facing the camera) and soft contact shadows / light pools (flat on the road)
    const sprites = (n, frag, flat, blend) => { const b = new T.PlaneGeometry(2, 2), g = new T.InstancedBufferGeometry(); g.index = b.index; g.attributes.position = b.attributes.position; for (const [k, c] of [['iP', 3], ['iS', 4], ['iC', 4]]) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * c), c).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
      const m = blend(new T.ShaderMaterial({ uniforms: G, vertexShader: `attribute vec3 iP; attribute vec4 iS, iC; varying vec2 u; varying vec4 c; varying vec3 vV; void main(){ u = position.xy; c = iC; ${flat ? 'vec2 f = vec2(sin(iS.z), -cos(iS.z)), r = vec2(cos(iS.z), sin(iS.z)); vec2 o = r * u.x * iS.x + f * u.y * iS.y; vec4 mv = viewMatrix * vec4(iP + vec3(o.x, u.y * iS.y * iS.w, o.y), 1.); mv.xyz *= .997;' : 'vec4 mv = viewMatrix * vec4(iP, 1.); mv.xy += u * iS.xy; mv.xyz *= .994;'} vV = mv.xyz; gl_Position = projectionMatrix * mv; }`, fragmentShader: `varying vec2 u; varying vec4 c; varying vec3 vV; ${SKY_GLSL} void main(){ ${frag} }` })); const me = new T.Mesh(g, m); me.frustumCulled = false; me.renderOrder = flat ? 1 : 6; scene.add(me); return me; };
    this.shadow = sprites(90, 'vec2 q = max(abs(u) - vec2(.62, .8), 0.) / vec2(.38, .2); float a = smoothstep(1., 0., length(q)); gl_FragColor = vec4(0., 0., 0., a * a * c.a * exp(-length(vV) * .004));', true, keepMask);
    this.pool = sprites(160, 'float r = dot(u, u); if (r > 1.) discard; float a = (1. - r) * (1. - r); gl_FragColor = vec4(c.rgb * a * exp(-pow(length(vV) * uAir.x, 1.35)), 1.);', true, additive);
    this.glow = sprites(320, 'float r = length(u); if (r > 1.) discard; float a = pow(1. - r, 3.) * .35 + exp(-r * r * 60.) * 1.6; gl_FragColor = vec4(c.rgb * a * exp(-pow(length(vV) * uAir.x, 1.35) * .7), 1.);', false, additive);
    this.shadow.layers.set(0); this.pool.layers.set(0); this.glow.layers.enable(1); this.mist = sprites(70, 'float r = length(u); if (r > 1.) discard; gl_FragColor = vec4(c.rgb, c.a * (1. - r) * (1. - r));', false, keepMask);
  }
  seed(s) { this.cars.length = 0; for (let i = 0; i < 46; i++) this.cars.push(this.#fresh({}, s + 60 + Math.random() * 1000)); let k = 0; for (const c of this.cars) { c.s = s + 45 + (k++ / 46) * 980 * (c.dir > 0 ? 1 : 1); if (c.dir > 0 && c.lane === 2 && c.s < s + 90) c.s += 80; } }
  #fresh(c, s) { const R = Math.random; c.dir = R() < .5 ? 1 : -1; c.id = MIX[(R() * MIX.length) | 0]; const slow = c.id === 'truck' ? 2 : c.id === 'sprinter' ? 1 : 0; c.lane = slow === 2 ? 2 : slow === 1 ? 1 + ((R() * 2) | 0) : (R() * 2.6) | 0; c.want = kmh(c.id === 'truck' ? 84 + R() * 7 : [138, 116, 98][c.lane] + R() * 16); c.v = c.want; c.s = s; c.x = LANES[c.lane] * c.dir; c.off = (R() - .5) * .5; c.paint = c.id === 'truck' || c.id === 'sprinter' ? PAINT[[0, 4, 8, 4, 3, 5][(R() * 6) | 0]] : PAINT[(R() * PAINT.length) | 0]; c.brake = 0; c.roll = 0; c.change = 4 + R() * 20; c.on = 1; c.rank = R(); c.passed = false; c.blink = 0; return c; }
  // bike: {s, x, v}. Returns the vehicle hit, if any.
  update(dt, bike, preset, wet, heading) {
    const cars = this.cars; let hit = null; this.close = null; let best = 1e9;
    for (const c of cars) {
      if (c.s > bike.s + 1080 || c.s < bike.s - 130) { const ahead = c.s < bike.s - 130; const d = c.dir > 0 && bike.v < c.want ? -110 : 0; this.#fresh(c, 0); c.s = ahead ? bike.s + 900 + Math.random() * 170 : bike.s + (c.dir > 0 && bike.v < c.want ? -120 : 950); if (c.dir < 0) c.s = bike.s + 850 + Math.random() * 220; for (const o of cars) if (o !== c && o.dir === c.dir && o.lane === c.lane && Math.abs(o.s - c.s) < 30) c.s += c.s > bike.s ? 45 : -40; }
      const T_ = this.types[c.id]; c.show = c.rank < this.density; if (!c.show) { c.s += c.dir * c.want * dt; continue; }
      let gap = 1e9, lv = c.want; for (const o of cars) if (o !== c && o.show !== false && o.dir === c.dir && Math.abs(o.x - c.x) < 2) { const d = (o.s - c.s) * c.dir - (this.types[o.id].len + T_.len) / 2; if (d > -2 && d < gap) { gap = d; lv = o.v; } }
      if (c.dir > 0 && Math.abs(bike.x - c.x) < 1.7) { const d = bike.s - c.s - T_.len / 2 - 1; if (d > -1 && d < gap) { gap = d; lv = bike.v; } }
      const safe = 6 + c.v * .9 + Math.max(0, c.v - lv) * 1.6; let a = gap < safe ? Math.max(-7.5, (lv - c.v) * .9 - (safe - gap) * .12) : Math.min(1.6, (c.want - c.v) * .4); c.v = Math.max(0, c.v + a * dt); c.brake += ((a < -1.1 ? 1 : 0) - c.brake) * Math.min(1, dt * 14);
      c.change -= dt; if (c.change < 0) { c.change = 6 + Math.random() * 18; const to = c.lane + (gap < safe * 1.5 && c.lane > 0 ? -1 : Math.random() < .5 ? 1 : -1); if (to >= 0 && to < 3 && !(c.id === 'truck' && to === 0)) { const X = LANES[to] * c.dir; let ok = Math.abs(bike.x - X) > 2.2 || Math.abs(bike.s - c.s) > 45; for (const o of cars) if (o !== c && Math.abs(o.x - X) < 2 && Math.abs(o.s - c.s) < 26) ok = false; if (ok) { c.lane = to; c.blink = 3.4; } } }
      c.blink = Math.max(0, c.blink - dt); const X = LANES[c.lane] * c.dir + c.off, dx = Math.max(-1.1, Math.min(1.1, (X - c.x) * .7)) * (c.blink > 2.4 ? 0 : 1); c.x += dx * dt; c.yaw = Math.atan2(dx, Math.max(8, c.v)) * c.dir; c.s += c.dir * c.v * dt; c.on -= c.v * dt / T_.radius; if (c.on < -6.2831853) c.on += 6.2831853;
      const ds = c.s - bike.s, ddx = c.x - bike.x; if (Math.abs(ds) < T_.len / 2 + .95 && Math.abs(ddx) < T_.wide / 2 + .36) hit = c; const rel = Math.hypot(ds, ddx * 1.5); if (rel < best) { best = rel; this.close = { c, ds, dx: ddx, rel: bike.v - c.v * c.dir }; }
    }
    this.#draw(bike, preset, wet, heading); return hit;
  }
  #draw(bike, P, wet, heading) {
    const n = {}, night = P.lamps === 1, tailI = night ? .9 : .55, headI = night ? 26 : 9; for (const k in this.types) n[k] = [0, 0]; let sh = 0, po = 0, gl = 0, mi = 0;
    const list = this.cars.filter(c => c.show && Math.abs(c.s - bike.s) < 1100).sort((a, b) => Math.abs(a.s - bike.s) - Math.abs(b.s - bike.s));
    const spr = (me, i, x, y, z, a, b, c, d, col, al = 1) => { const g = me.geometry.attributes; if (i >= g.iP.count) return i; g.iP.setXYZ(i, x, y, z); g.iS.setXYZW(i, a, b, c, d); g.iC.setXYZW(i, col[0], col[1], col[2], al); return i + 1; };
    const shd = (s, x, w, l, al) => { this.world.at(s, x, p); sh = spr(this.shadow, sh, p.x, p.y + .015, p.z, w, l, theta(s), slope(s), [0, 0, 0], al); };
    shd(bike.s, bike.x, .42, 1.25, .8);
    for (const c of list) {
      const t = this.types[c.id], dist = Math.abs(c.s - bike.s); let L = dist < 42 && n[c.id][0] < 5 ? 0 : 1; if (n[c.id][L] >= t.lod[L].instanceMatrix.count) continue; const i = n[c.id][L]++, me = t.lod[L];
      this.world.at(c.s, c.x, p); const h = -theta(c.s) - c.yaw + (c.dir < 0 ? Math.PI : 0); e.set(slope(c.s) * c.dir, h, 0); q.setFromEuler(e); m4.compose(v.set(p.x, p.y, p.z), q, one); me.setMatrixAt(i, m4);
      const rel = Math.min(1, Math.abs(bike.v - c.v * c.dir) / Math.max(6, bike.v)); me.geometry.attributes.iPaint.setXYZ(i, ...c.paint); const tl = tailI * (.7 + wet * .4) + c.brake * 5.5; me.geometry.attributes.iState.setXYZW(i, tl, headI, rel, c.on);
      if (dist < 230) shd(c.s, c.x, t.wide * .62, t.len * .56, .92);
      const lamp = (o, k, col, size, face) => { v.set(k * o[0], o[1], o[2]).applyQuaternion(q); const X = p.x + v.x, Y = p.y + v.y, Z = p.z + v.z; if (face) gl = spr(this.glow, gl, X, Y, Z, size, size, 0, 0, col); return [X, Y, Z]; };
      if (gl < 312) { const f = 1 + dist * .006; if (c.dir > 0 && t.tail && c.s > bike.s - 5) for (const k of [-1, 1]) lamp(t.tail, k, [tl * .55, tl * .03, tl * .018], (night ? .42 : .3) * f, true); if ((c.dir < 0 && c.s > bike.s - 3) && t.head) for (const k of [-1, 1]) lamp(t.head, k, [headI * .32, headI * .305, headI * .27], (night ? 1.15 : .6) * f, true);
        if (c.blink > 0 && Math.sin(c.blink * 9) > 0 && c.dir > 0 && t.tail) lamp([t.tail[0] + .05, t.tail[1] - .02, t.tail[2]], Math.sign(LANES[c.lane] - c.x) || 1, [3, 1.1, .1], .35 * f, true); }
      // light on the road: head-lamp pools at night, long streaks when it is wet
      if (po < 150 && dist < 420) { const w = theta(c.s); if (night) { this.world.at(c.s + c.dir * (t.len / 2 + 9), c.x, p); po = spr(this.pool, po, p.x, p.y + .02, p.z, 2.6, 10, w, slope(c.s), [.32, .31, .28]); }
        if (night || wet) { const B = c.dir > 0, I = (B ? tl * .05 : headI * .012) * (wet ? 1.5 : .35) * (night ? 1 : .55); this.world.at(c.s - (B ? 1 : 1) * (t.len / 2 + (wet ? 5 : 2)), c.x, p); po = spr(this.pool, po, p.x, p.y + .025, p.z, B ? 1.1 : 1.3, wet ? 6 : 2.2, w, slope(c.s), B ? [I, I * .05, I * .03] : [I, I * .95, I * .85]); } }
      if (wet && dist < 260 && mi < 66 && c.dir > 0 && c.s > bike.s) for (let k = 0; k < 3; k++) { this.world.at(c.s - t.len / 2 - 1.2 - k * 2.6, c.x, p); const A = G.uAmbSky.value, f = night ? 1.6 : .5; mi = spr(this.mist, mi, p.x, p.y + .7 + k * .22, p.z, t.wide * (.65 + k * .22), .8 + k * .35, 0, 0, [A.x * f, A.y * f, A.z * f], (.26 - k * .06) * Math.min(1, c.v / 26)); }
    }
    for (const k in this.types) this.types[k].lod.forEach((me, L) => { me.count = n[k][L]; if (me.count) { me.instanceMatrix.needsUpdate = true; me.geometry.attributes.iPaint.needsUpdate = me.geometry.attributes.iState.needsUpdate = true; } });
    for (const [me, c] of [[this.shadow, sh], [this.pool, po], [this.glow, gl], [this.mist, mi]]) { me.geometry.instanceCount = c; const a = me.geometry.attributes; a.iP.needsUpdate = a.iS.needsUpdate = a.iC.needsUpdate = true; }
  }
}
