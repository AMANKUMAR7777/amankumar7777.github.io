// Streams the world in 72 m chunks. Buffers are allocated once and rewritten in place, so riding never allocates.
import * as T from 'three';
import { CHUNK, RAIL, RAIL_IN, TARMAC, frame, theta, terrain, rng, noise, lit, bridgeAt, SIGN_EVERY, BRIDGE_EVERY } from './road.js';
import { worldly, G, SKY_GLSL, BEAM_GLSL } from './env.js';

const XS = [-96, -72, -54, -42, -34, -28, -24, -21, -19, -17.8, -17.1, -14.3, -8, -2.25, -1.2, 0, 1.2, 2.25, 8, 14.3, 17.1, 17.8, 19, 21, 24, 28, 34, 42, 54, 72, 96];
const NZ = 12, BEHIND = 2;
const RAILS = [RAIL, RAIL_IN, -RAIL_IN, -RAIL];
// W-beam cross-section: [towards the road, up]
const BEAM = [[0, .43], [.045, .455], [.075, .5], [.04, .55], [.012, .585], [.04, .62], [.075, .67], [.045, .715], [0, .74]];
const PER = { tree: 104, shrub: 26, grass: 760 };
const m4 = new T.Matrix4(), q = new T.Quaternion(), v3 = new T.Vector3(), one = new T.Vector3(1, 1, 1), up = new T.Vector3(0, 1, 0), p = { x: 0, y: 0, z: 0 };

function plantMaterial(tex, cells, { cut = .42, grass = false } = {}) {
  return new T.ShaderMaterial({ side: T.DoubleSide, alphaToCoverage: true,
    uniforms: { ...G, tC: { value: tex.col }, tA: { value: tex.alpha }, tN: { value: tex.nor }, cUV: { value: cells.map(c => new T.Vector4(...c.uv)) }, cWH: { value: cells.map(c => new T.Vector2(c.w, c.h)) }, uFar: { value: grass ? 150 : 1e5 }, uFlat: { value: 0 } },
    vertexShader: `attribute vec3 iPos; attribute vec4 iPar; uniform vec4 cUV[${cells.length}]; uniform vec2 cWH[${cells.length}]; uniform float uFar; uniform vec4 uAir;
      varying vec2 vU; varying vec3 vV, vR, vF, vW; varying vec3 vT;
      void main(){ int c = int(iPar.y + .5); vec2 wh = cWH[c] * iPar.x * ${grass ? 'vec2(.72, 1.55)' : '1.'}; vec3 f = cameraPosition - iPos; f.y = 0.; float d = length(f); f /= max(d, .01); vec3 r = vec3(f.z, 0., -f.x);
        vec2 a = position.xy; float sway = sin(uAir.w * 1.3 + iPos.x * .7 + iPos.z) * a.y * a.y * ${grass ? '.05' : '.012'} * wh.y;
        vec3 w = iPos + r * (a.x * wh.x + sway) + vec3(0., a.y * wh.y, 0.); if (d > uFar) w = iPos;
        vec2 u = vec2(a.x + .5, a.y); if (iPar.w > .5) u.x = 1. - u.x; vU = cUV[c].xy + u * cUV[c].zw; vR = iPar.w > .5 ? -r : r; vF = f; vW = w; vT = vec3(iPar.z, a.y * wh.y, a.y);
        vec4 mv = viewMatrix * vec4(w, 1.); vV = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D tC, tA, tN; uniform vec3 uAmbSky, uAmbGround, uGlow, uGlowDir; uniform float uWet, uLamps; varying vec2 vU; varying vec3 vT, vV, vR, vF, vW; ${SKY_GLSL} ${BEAM_GLSL}
      void main(){ vec2 tx = vU * vec2(textureSize(tA, 0)); float lod = max(0., .5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx)))));
        float a = texture2D(tA, vU).r * (1. + lod * .16) * smoothstep(1., .95, vT.z); a = (a - ${cut}) / max(fwidth(a), 1e-3) + .5; ${grass ? 'a *= smoothstep(0., .1, vT.y + .5 * (fract(sin(dot(floor(vU * 700.), vec2(12.9898, 78.233))) * 43758.5) - .5) * .12);' : ''} if (a < .04) discard;
        vec3 alb = texture2D(tC, vU).rgb; vec3 n = texture2D(tN, vU).xyz * 2. - 1.; n = normalize(vR * n.x + vec3(0., 1., 0.) * n.y + vF * max(n.z, .1));
        alb *= mix(vec3(1.), vec3(1.16, 1.02, .78), clamp(vT.x, 0., 1.)) * (1. + .5 * min(vT.x, 0.)) * ${grass ? '(vU.y > .667 ? vec3(3.2, 2.8, 1.7) : vU.y > .334 ? vec3(1.75, 1.8, 1.35) : vec3(1.6))' : '1.75'}; alb *= 1. - .3 * uWet;
        vec3 l = mix(uAmbGround, uAmbSky, pow(n.y * .5 + .5, 1.4)) * ${grass ? 'mix(.7, 1., smoothstep(0., .4, vT.y))' : 'mix(.42, 1., smoothstep(0., 7., vT.y))'};
        l += uGlow * (max(0., dot(n, uGlowDir)) + .35 * pow(max(0., dot(-vF, uGlowDir)), 4.));
        l += vec3(.93, .97, 1.) * beamAt(vW) * .55 * max(.25, dot(n, vF)); l += vec3(1., .72, .42) * uLamps * .02 * exp(-vT.y * .15);
        gl_FragColor = vec4(applyAir(alb * l, vV, viewMatrix), 1.); gl_FragColor.a = clamp(a, 0., 1.); }` });
}

export class World {
  constructor(scene, tex, plants, groundMat, ahead = 13) {
    this.scene = scene; this.origin = { x: 0, y: 0, z: 0 }; this.N = ahead + BEHIND; this.slot = new Array(this.N).fill(null); this.group = new T.Group(); scene.add(this.group); this.plants = plants;
    const steel = this.steel = worldly(new T.MeshStandardMaterial({ color: 0x8b9094, metalness: .75, roughness: .46, side: T.DoubleSide }), { key: 'steel' });
    this.concrete = worldly(new T.MeshStandardMaterial({ color: 0x77756f, roughness: .95 }), { key: 'conc', vert: v => v.replace('#include <common>', '#include <common>\n varying vec3 vW2;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vW2 = (modelMatrix * vec4(position, 1.)).xyz;'),
      uniforms: { tNz: { value: tex.noise } }, frag: f => f.replace('#include <common>', '#include <common>\n varying vec3 vW2; uniform sampler2D tNz;').replace('#include <map_fragment>', 'vec4 cz = texture2D(tNz, vec2(vW2.x + vW2.z, vW2.y * .35) / 9.), cy = texture2D(tNz, vec2(vW2.x + vW2.z, vW2.y * .12) / 2.); diffuseColor.rgb *= .5 + .55 * cz.g + .25 * cy.a; diffuseColor.rgb *= mix(1., .55, smoothstep(.55, .8, cy.b));') });
    this.ground = []; this.rails = [];
    const nx = XS.length;
    for (let i = 0; i < this.N; i++) {
      const g = new T.BufferGeometry(), n = nx * (NZ + 1); for (const [k, c] of [['position', 3], ['normal', 3], ['aRoad', 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * c), c).setUsage(T.DynamicDrawUsage));
      const ix = []; for (let z = 0; z < NZ; z++) for (let x = 0; x < nx - 1; x++) { const a = z * nx + x, b = a + 1, c = a + nx, d = c + 1; ix.push(a, b, c, b, d, c); } g.setIndex(ix);
      const mesh = new T.Mesh(g, groundMat); mesh.frustumCulled = true; this.group.add(mesh); this.ground.push(mesh);
      const nb = BEAM.length, rg = new T.BufferGeometry(), rn = RAILS.length * (NZ + 1) * nb; rg.setAttribute('position', new T.BufferAttribute(new Float32Array(rn * 3), 3)); rg.setAttribute('normal', new T.BufferAttribute(new Float32Array(rn * 3), 3)); const ri = [];
      for (let r = 0; r < RAILS.length; r++) for (let z = 0; z < NZ; z++) for (let b = 0; b < nb - 1; b++) { const a = (r * (NZ + 1) + z) * nb + b; ri.push(a, a + 1, a + nb, a + 1, a + nb + 1, a + nb); } rg.setIndex(ri);
      const rail = new T.Mesh(rg, steel); rail.layers.enable(1); this.group.add(rail); this.rails.push(rail);
    }
    // instanced things: [geometry, material, how many per chunk]
    const box = (w, h, d, y = h / 2) => new T.BoxGeometry(w, h, d).translate(0, y, 0);
    const post = box(.07, .78, .12, .3), white = worldly(new T.MeshStandardMaterial({ color: 0xc9c9c4, roughness: .6 }), { key: 'white' });
    const marker = mergeColored([[box(.11, .95, .06, .475), [.62, .62, .6]], [box(.115, .2, .065, .8), [.02, .02, .02]]]);
    const vc = worldly(new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), { key: 'vc' });
    const refl = this.refl = worldly(new T.MeshStandardMaterial({ color: 0x331a08, emissive: 0xff8a2a, emissiveIntensity: .12, roughness: .3 }), { key: 'refl' });
    const lampGeo = mergeColored([[new T.CylinderGeometry(.07, .12, 10.5, 8).translate(0, 5.25, 0), [.3, .31, .32]], ...[-1, 1].flatMap(k => [[box(2.6, .07, .07, 0).rotateZ(k * .09).translate(k * 1.3, 10.55, 0), [.3, .31, .32]], [box(.85, .11, .3, 0).translate(k * 2.8, 10.66, 0), [.22, .23, .24]]])]);
    const headGeo = mergeColored([-1, 1].map(k => [box(.6, .02, .22, 0).translate(k * 2.8, 10.6, 0), [1, 1, 1]]));
    this.headMat = worldly(new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xffb469, emissiveIntensity: 0 }), { key: 'lamphead' });
    this.inst = {}; for (const [k, g, m, n] of [['post', post, steel, 72], ['marker', marker, vc, 4], ['mref', box(.05, .15, .02, .8).translate(0, 0, .035), refl, 4], ['lamp', lampGeo, vc, 2], ['head', headGeo, this.headMat, 2]]) {
      const me = new T.InstancedMesh(g, m, n * this.N); me.per = n; me.frustumCulled = false; me.instanceMatrix.setUsage(T.DynamicDrawUsage); me.layers.enable(1); if (k === 'post') me.layers.disable(1); this.inst[k] = me; this.group.add(me); }
    // plants
    const quad = new T.PlaneGeometry(1, 1).translate(0, .5, 0); this.pl = {};
    for (const [k, set, cells] of [['tree', 'trees', plants.trees], ['shrub', 'grass', plants.grass], ['grass', 'grass', plants.grass]]) {
      const n = PER[k] * this.N, g = new T.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.instanceCount = n;
      g.setAttribute('iPos', new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('iPar', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage));
      const me = new T.Mesh(g, plantMaterial({ col: tex[set + '_col'], alpha: tex[set + '_alpha'], nor: tex[set + '_nor'] }, cells, { grass: k === 'grass' })); me.frustumCulled = false; if (k !== 'grass') me.layers.enable(1); this.pl[k] = me; this.group.add(me); }
    this.#structures(tex);
  }
  #structures() {
    const C = this.concrete, B = this.bridge = new T.Group(), add = (g, m = C) => { const me = new T.Mesh(g, m); me.layers.enable(1); B.add(me); return me; };
    add(new T.BoxGeometry(76, .9, 11).translate(0, 6.35, 0)); for (const k of [-1, 1]) { add(new T.BoxGeometry(76, 1.0, .35).translate(0, 7.2, k * 5.4)); add(new T.BoxGeometry(76, .5, .6).translate(0, 5.8, k * 4.2)); for (const x of [-3, 3]) add(new T.CylinderGeometry(.38, .38, 6, 16).translate(0, 2.9, x)); for (const x of [-21.6, 21.6]) add(new T.BoxGeometry(1.2, 6.2, 11).translate(k * 21.6, 3, 0)); add(new T.BoxGeometry(76, .06, .06).translate(0, 8.1, k * 5.4), this.steel); }
    this.bridge2 = B.clone(); this.group.add(B, this.bridge2);
    const gantry = (lines, exit) => { const g = new T.Group(); const S = this.steel, a = (geo, m) => { const me = new T.Mesh(geo, m); me.layers.enable(1); g.add(me); };
      for (const x of [1.0, 18.8]) a(new T.BoxGeometry(.35, 7.6, .35).translate(x, 3.8, 0), S); for (const y of [6.7, 7.5]) for (const z of [-.3, .3]) a(new T.BoxGeometry(18.2, .1, .1).translate(9.9, y, z), S); for (let i = 0; i < 12; i++) a(new T.BoxGeometry(.06, 1.02, .06).rotateZ(i % 2 ? .95 : -.95).translate(1.9 + i * 1.45, 7.1, .3), S);
      lines.forEach((L, i) => { const t = signTexture(L, exit && i === lines.length - 1); const w = 5.4; const face = worldly(new T.MeshStandardMaterial({ map: t, roughness: .5, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .02 }), { key: 'sign' }); this.signs.push(face); a(new T.PlaneGeometry(w, 2.7).translate(5.6 + i * 6.4, 7, .42), face); a(new T.BoxGeometry(w, 2.7, .06).translate(5.6 + i * 6.4, 7, .37), S); }); this.group.add(g); return g; };
    this.signs = [];
    this.gantries = [gantry([['A 7', 'Nordhafen', 'Lindmark', '↑'], ['A 7', 'Ostersund', 'Flughafen', '↑']]), gantry([['A 7', 'Nordhafen', '48 km', '↑'], ['24', 'Eichwald', 'Seeberg', '↗']], true)];
  }
  rebase(x, y, z) {               // keep coordinates small so that floats stay precise
    const o = this.origin, d = [x - o.x, y - o.y, z - o.z]; Object.assign(o, { x, y, z });
    for (const m of [...this.ground, ...this.rails]) if (m.userData.w) m.position.set(m.userData.w[0] - x, m.userData.w[1] - y, m.userData.w[2] - z);
    for (const k in this.pl) { const a = this.pl[k].geometry.attributes.iPos, r = a.array; for (let i = 0; i < r.length; i += 3) { r[i] -= d[0]; r[i + 1] -= d[1]; r[i + 2] -= d[2]; } a.needsUpdate = true; }
    for (const k in this.inst) { const a = this.inst[k].instanceMatrix, r = a.array; for (let i = 0; i < r.length; i += 16) { r[i + 12] -= d[0]; r[i + 13] -= d[1]; r[i + 14] -= d[2]; } a.needsUpdate = true; }
    this.near = null;
  }
  at(s, x, out) { frame(s, x, out); out.x -= this.origin.x; out.y -= this.origin.y; out.z -= this.origin.z; return out; }
  update(s, all = false) {
    const c0 = Math.floor(s / CHUNK) - BEHIND; let done = 0;
    for (let c = c0; c < c0 + this.N; c++) { const i = ((c % this.N) + this.N) % this.N; if (this.slot[i] !== c && (all || done < 1)) { this.#build(c, i); this.slot[i] = c; done++; } }
    const place = (g, at, x = 0) => { this.at(at, x, p); g.position.set(p.x, p.y, p.z); g.rotation.y = -theta(at); };
    const b = bridgeAt(s); place(this.bridge, b); place(this.bridge2, b + (s > b - 200 ? BRIDGE_EVERY : -BRIDGE_EVERY)); for (const g of [this.bridge, this.bridge2]) g.rotation.y += .16;
    const k = Math.floor((s + 100) / SIGN_EVERY); [k, k + 1].forEach(n => { const g = this.gantries[((n % 2) + 2) % 2]; place(g, n * SIGN_EVERY + 420); });
  }
  #put(k, i, j, x, y, z, ry, s = 1) { const me = this.inst[k]; m4.compose(v3.set(x, y, z), q.setFromAxisAngle(up, ry), one); if (s !== 1) m4.scale(new T.Vector3(s, s, s)); m4.toArray(me.instanceMatrix.array, (i * me.per + j) * 16); }
  #build(c, i) {
    const s0 = c * CHUNK, R = rng(c + 5000), O = this.origin, L = lit(s0 + 36) ? 1 : 0; frame(s0 + 36, 0, p); const W = [p.x, p.y, p.z];
    const g = this.ground[i], P = g.geometry.attributes.position, N = g.geometry.attributes.normal, A = g.geometry.attributes.aRoad, nx = XS.length; let k = 0;
    const sMod = ((s0 % 9216) + 9216) % 9216, a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 };
    for (let z = 0; z <= NZ; z++) { const s = s0 + z * CHUNK / NZ, t = theta(s), st = Math.sin(t), ct = Math.cos(t);
      for (let x = 0; x < nx; x++, k++) { const X = XS[x]; frame(s, X, p); P.setXYZ(k, p.x - W[0], p.y - W[1], p.z - W[2]); const e = .4, hx = (terrain(X + e, s) - terrain(X - e, s)) / (2 * e); frame(s + e, X, a); frame(s - e, X, b); const hz = (a.y - b.y) / (2 * e);
        const n = [-hx * ct - hz * st, 1, -hx * st + hz * ct], l = Math.hypot(...n); N.setXYZ(k, n[0] / l, n[1] / l, n[2] / l); A.setXYZ(k, X, sMod + z * CHUNK / NZ, L); } }
    P.needsUpdate = N.needsUpdate = A.needsUpdate = true; g.geometry.computeBoundingSphere(); g.position.set(W[0] - O.x, W[1] - O.y, W[2] - O.z); g.userData.w = W;
    const r = this.rails[i], RP = r.geometry.attributes.position, RN = r.geometry.attributes.normal; k = 0;
    RAILS.forEach((x, ri) => { const f = (ri === 0 || ri === 2) ? -1 : 1; for (let z = 0; z <= NZ; z++) { const s = s0 + z * CHUNK / NZ, t = theta(s); frame(s, x, p); const y0 = p.y;
      BEAM.forEach(([o, h], bi) => { const X = f * (o + .06), pr = BEAM[Math.max(0, bi - 1)], nx_ = BEAM[Math.min(BEAM.length - 1, bi + 1)]; const nrm = [nx_[1] - pr[1], -(nx_[0] - pr[0])], l = Math.hypot(...nrm); RP.setXYZ(k, p.x + Math.cos(t) * X - W[0], y0 + h - W[1], p.z + Math.sin(t) * X - W[2]); RN.setXYZ(k, f * nrm[0] / l * Math.cos(t), nrm[1] / l, f * nrm[0] / l * Math.sin(t)); k++; }); } });
    RP.needsUpdate = RN.needsUpdate = true; r.geometry.computeBoundingSphere(); r.position.copy(g.position); r.userData.w = W;
    // posts, markers, lamps
    let j = 0; for (const x of RAILS) for (let z = 0; z < 18; z++) { const s = s0 + z * 4 + 1; this.at(s, x, p); this.#put('post', i, j++, p.x, p.y, p.z, -theta(s)); }
    j = 0; for (const x of [17.55, -17.55]) for (let z = 0; z < 2; z++) { const s = s0 + 12 + z * 36; this.at(s, x, p); const y = -theta(s) + (x < 0 ? Math.PI : 0); this.#put('marker', i, j, p.x, p.y, p.z, y); this.#put('mref', i, j++, p.x, p.y, p.z, y); }
    for (let z = 0; z < 2; z++) { const s = s0 + 18 + z * 36; this.at(s, 0, p); this.#put('lamp', i, z, p.x, L ? p.y : -500, p.z, -theta(s)); this.#put('head', i, z, p.x, L ? p.y : -500, p.z, -theta(s)); }
    for (const n in this.inst) this.inst[n].instanceMatrix.needsUpdate = true;
    // plants
    const plant = (kind, n, x, s, scale, cell, tint) => { const G_ = this.pl[kind].geometry.attributes, id = i * PER[kind] + n; this.at(s, x, p); G_.iPos.setXYZ(id, p.x, p.y - .06, p.z); G_.iPar.setXYZW(id, scale, cell, tint, R() < .5 ? 0 : 1); };
    const bridgeGap = s => Math.abs(s - bridgeAt(s)) < 9;
    for (let n = 0; n < PER.tree; n++) { const side = n % 2 ? 1 : -1, sp = noise((s0 + side * 900) / 310), row = n / PER.tree, s = s0 + R() * CHUNK, clearing = noise(s / 95 + side * 40) > .8 ? 14 : 0;
      let x = 25 + Math.pow(row, 1.25) * 62 + R() * 5 + clearing, cell, sc = .8 + R() * .5; const u = R();
      if (sp < .36) cell = [0, 1, 0, 4, 5, 2][(u * 6) | 0]; else if (sp < .56) cell = [2, 3, 0, 1, 6, 9][(u * 6) | 0]; else cell = [6, 7, 8, 9, 10, 7, 1][(u * 7) | 0];
      if (cell === 4 || cell === 5) { sc *= 1.15; if (row < .3) x -= 1.5; } if (cell >= 6 && cell <= 8) sc *= .62; if (cell >= 9) sc *= 2.1; if (bridgeGap(s)) x += 20;
      plant('tree', n, side * x, s, sc, cell, (R() - .5) * 1.4); }
    for (let n = 0; n < PER.shrub; n++) { const side = n % 2 ? 1 : -1, s = s0 + R() * CHUNK; plant('shrub', n, side * (21.5 + R() * 9), s, .8 + R() * 1.1, 4 + ((R() * 4) | 0), R() - .4); }
    for (let n = 0; n < PER.grass; n++) { const s = s0 + R() * CHUNK, u = n / PER.grass, mid = u < .14; const x = mid ? (R() - .5) * 3 : (n % 3 ? 1 : -1) * (17.55 + Math.pow(R(), 1.8) * 11), tall = Math.abs(x) > 18.9 && noise(s / 13 + x * .3) > .35; plant('grass', n, x, s, (tall ? .95 : .5) + R() * .5, tall ? [0, 2, 0, 2, 1][(R() * 5) | 0] : [1, 1, 3, 1][(R() * 4) | 0], R() * 1.2 - .4); }
    for (const n in this.pl) { const G_ = this.pl[n].geometry.attributes; G_.iPos.needsUpdate = G_.iPar.needsUpdate = true; }
  }
  mood(p, night) { this.headMat.emissiveIntensity = p.lamps * (night ? 14 : 5); this.refl.emissiveIntensity = night ? .8 : .1; for (const s of this.signs) s.emissiveIntensity = night ? .22 : .02; }
}

export function mergeColored(parts) {
  const pos = [], nor = [], col = [], idx = []; let base = 0;
  for (const [g, c] of parts) { const P = g.attributes.position, N = g.attributes.normal, I = g.index; for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(...c); } for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i)); base += P.count; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
function signTexture([road, a, b, arrow], exit) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#0b3f8c'; x.fillRect(0, 0, 1024, 512); x.strokeStyle = '#e9ecec'; x.lineWidth = 10; x.beginPath(); x.roundRect(16, 16, 992, 480, 34); x.stroke();
  x.fillStyle = '#e9ecec'; x.font = '600 112px "Barlow Condensed", sans-serif'; x.fillText(a, 70, 260); x.fillText(b, 70, 410); if (exit) { x.font = '600 84px "Barlow Condensed", sans-serif'; x.fillText('Ausfahrt ' + road, 70, 120); } else { x.font = '600 76px "Barlow Condensed", sans-serif'; x.strokeStyle = '#e9ecec'; x.lineWidth = 6; x.beginPath(); x.roundRect(70, 56, 150, 90, 16); x.stroke(); x.fillText(road, 100, 128); }
  x.font = '600 250px sans-serif'; x.fillText(arrow, 800, 350); const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, 'rgba(20,20,18,.28)'); g.addColorStop(.4, 'rgba(20,20,18,0)'); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
