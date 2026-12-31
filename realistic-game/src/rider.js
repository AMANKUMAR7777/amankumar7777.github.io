// The bike in front of the camera and the rider's arms. Units are metres in bike space: -z ahead, y up, origin on the road.
import * as T from 'three';
import { worldly, keepMask, G } from './env.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], SEG = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];

/* A hand whose joints are placed directly: rest pose + a curl for every finger. */
class Hand {
  constructor(gltf, side, mat) {
    this.side = side; this.root = new T.Group(); this.root.add(gltf.scene); gltf.scene.traverse(o => { if (o.isSkinnedMesh) this.mesh = o; }); this.mesh.frustumCulled = false; this.mesh.material = mat;
    const g = this.mesh.geometry, P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + N.getX(i) * .0032, P.getY(i) + N.getY(i) * .0032, P.getZ(i) + N.getZ(i) * .0032);   // glove thickness
    this.j = {}; gltf.scene.traverse(o => { if (o.isBone || /finger|thumb|wrist/.test(o.name)) this.j[o.name] = { o, p: o.position.clone(), q: o.quaternion.clone() }; });
    const J = n => this.j[n].p; const w = J('wrist'), ip = J('index-finger-phalanx-proximal'), pp = J('pinky-finger-phalanx-proximal'), mp = J('middle-finger-phalanx-proximal');
    this.f = mp.clone().sub(w).normalize(); this.l = ip.clone().sub(pp); this.l.addScaledVector(this.f, -this.l.dot(this.f)).normalize();         // f: towards the fingers, l: pinky -> index
    this.n = new T.Vector3().crossVectors(this.f, this.l).multiplyScalar(side > 0 ? -1 : 1).normalize();                                      // n: out of the palm
    if (this.n.dot(J('thumb-tip').clone().sub(ip)) < 0) this.palmCheck = true;
    this.palm = mp.clone().lerp(pp.clone().add(ip).multiplyScalar(.5), .5).addScaledVector(this.f, .004);
    const rest = new T.Matrix4().makeBasis(this.f, this.n, new T.Vector3().crossVectors(this.f, this.n)); this.restInv = rest.clone().invert();
  }
  curl(c, spread = 0, thumb = [1.1, .9, .8]) {            // c: four curls, 0 = straight, 1 = fist
    const ax = new T.Vector3().crossVectors(this.f, this.n).normalize(), q = new T.Quaternion(), dq = new T.Quaternion(), A = [1.12, 1.42, .72];
    FINGERS.forEach((f, i) => { q.identity(); let pp = null, pr = null; SEG.forEach((s, k) => { const n = this.j[`${f}-${s}`]; if (!n) return; if (pp) { const d = n.p.clone().sub(pr).applyQuaternion(q); n.o.position.copy(pp).add(d); } else n.o.position.copy(n.p); pp = n.o.position.clone(); pr = n.p; if (k < 3) { const own = dq.setFromAxisAngle(ax, A[k] * c[i]); q.premultiply(own); } n.o.quaternion.copy(n.q).premultiply(q); }); });
    q.identity(); let pp = null, pr = null; ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].forEach((s, k) => { const n = this.j[s]; if (pp) n.o.position.copy(pp).add(n.p.clone().sub(pr).applyQuaternion(q)); else n.o.position.copy(n.p); pp = n.o.position.clone(); pr = n.p; if (k < 3) { const a = k === 0 ? this.l.clone().negate() : this.f; q.premultiply(dq.setFromAxisAngle(k === 0 ? this.f : ax, (k === 0 ? -this.side * .55 : .5) * thumb[k])); } n.o.quaternion.copy(n.q).premultiply(q); });
  }
  // Place the palm on a bar: centre, bar direction (outer -> inner), finger direction, bar radius.
  pose(c, bar, fwd, r, out) {
    const l = bar.clone().normalize(), f = fwd.clone().addScaledVector(l, -fwd.dot(l)).normalize(); let n = new T.Vector3().crossVectors(f, l).multiplyScalar(this.side > 0 ? -1 : 1).normalize();
    const m = new T.Matrix4().makeBasis(f, n, new T.Vector3().crossVectors(f, n)).multiply(this.restInv); out.q.setFromRotationMatrix(m); out.p.copy(c).sub(this.palm.clone().applyQuaternion(out.q)).addScaledVector(n, -(r + .013)); return out;
  }
  set(p, q) { this.root.position.copy(p); this.root.quaternion.copy(q); }
  wrist(out) { return out.copy(this.j.wrist.p).applyQuaternion(this.root.quaternion).add(this.root.position); }
  back() { return this.f.clone().applyQuaternion(this.root.quaternion).negate(); }
}

function suitTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#8f0709'; x.fillRect(0, 0, 512, 1024);
  x.fillStyle = '#d6d5d0'; x.fillRect(196, 0, 52, 1024); x.fillStyle = '#0d0d0e'; x.fillRect(188, 0, 8, 1024); x.fillRect(248, 0, 8, 1024);
  x.fillStyle = '#121213'; for (const e of [0, 512]) { x.beginPath(); x.ellipse(e, 520, 70, 140, 0, 0, 7); x.fill(); }
  x.strokeStyle = 'rgba(30,0,0,.55)'; x.lineWidth = 3; for (const a of [110, 150, 330, 420]) { x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 18, 340, a - 20, 660, a, 1024); x.stroke(); } x.setLineDash([7, 6]); x.strokeStyle = 'rgba(220,120,110,.4)'; x.lineWidth = 2; for (const a of [118, 158, 338, 412]) { x.beginPath(); x.moveTo(a, 0); x.bezierCurveTo(a + 18, 340, a - 20, 660, a, 1024); x.stroke(); } x.setLineDash([]);
  x.fillStyle = '#131314'; x.fillRect(0, 926, 512, 98); x.fillStyle = '#8f0709'; x.fillRect(0, 950, 512, 40); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 4; return t;
}

class Arm {
  constructor(side, tex, leather) {
    this.side = side; this.R = 46; this.S = 22; const g = this.g = new T.BufferGeometry(), n = (this.R + 1) * (this.S + 1); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); const uv = new Float32Array(n * 2), ix = [];
    for (let r = 0; r <= this.R; r++) for (let s = 0; s <= this.S; s++) { const i = r * (this.S + 1) + s; uv[i * 2] = side > 0 ? s / this.S : 1 - s / this.S; uv[i * 2 + 1] = 1 - r / this.R; if (r < this.R && s < this.S) { const a = i, b = i + 1, c = i + this.S + 1, d = c + 1; ix.push(a, b, c, b, d, c); } } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
    const nm = leather.clone(); nm.wrapS = nm.wrapT = T.RepeatWrapping; nm.repeat.set(5, 11); nm.needsUpdate = true;
    this.mesh = new T.Mesh(g, worldly(new T.MeshPhysicalMaterial({ map: tex, normalMap: nm, normalScale: new T.Vector2(.32, .32), roughness: .42, clearcoat: .55, clearcoatRoughness: .22, side: T.DoubleSide }), { mask: '0.', key: 'suit' })); this.mesh.frustumCulled = false;
  }
  update(S, W, hint) {                          // two-bone reach, then a creased leather tube is wrapped around it
    const a = .345, b = .315, d = V().subVectors(W, S), D = Math.min(d.length(), (a + b) * .998); d.normalize(); const h = Math.sqrt(Math.max(0, a * a - ((D * D + a * a - b * b) / (2 * D)) ** 2)), k = (D * D + a * a - b * b) / (2 * D); const pole = hint.clone().addScaledVector(d, -hint.dot(d)).normalize(); const E = S.clone().addScaledVector(d, k).addScaledVector(pole, h);
    const P = this.g.attributes.position, up = pole.clone(), c = V(), t = V(), A = V(), B = V(); let i = 0; const back = S.clone().addScaledVector(V().subVectors(S, E), .5).add(V(0, -.02, .12));
    const pt = (u, o) => { const m = a / (a + b), s = .17; if (u < .06) return o.lerpVectors(back, S.clone().lerp(E, .06 / m), u / .06); if (u < m - s) return o.lerpVectors(S, E, u / m); if (u > m + s) return o.lerpVectors(E, W, (u - m) / (1 - m)); const p0 = S.clone().lerp(E, (m - s) / m), p2 = E.clone().lerp(W, s / (1 - m)), v = (u - m + s) / (2 * s); return o.copy(p0).multiplyScalar((1 - v) ** 2).addScaledVector(E, 2 * v * (1 - v)).addScaledVector(p2, v * v); };
    for (let r = 0; r <= this.R; r++) { const u = r / this.R; pt(u, c); pt(Math.min(1, u + .02), A); pt(Math.max(0, u - .02), B); t.subVectors(A, B).normalize(); const n = up.clone().addScaledVector(t, -up.dot(t)).normalize(), bi = V().crossVectors(t, n);
      const prof = [[0, .078], [.2, .07], [.42, .06], [.54, .061], [.68, .056], [.84, .045], [.9, .043], [.905, .048], [.985, .043], [1, .035]]; let q = 0; while (q < prof.length - 2 && prof[q + 1][0] < u) q++; const f = (u - prof[q][0]) / (prof[q + 1][0] - prof[q][0]), rad = prof[q][1] + (prof[q + 1][1] - prof[q][1]) * Math.min(1, Math.max(0, f));
      const bend = Math.exp(-(((u - .53) / .1) ** 2)), wr = Math.exp(-(((u - .85) / .09) ** 2));
      for (let s = 0; s <= this.S; s++, i++) { const an = s / this.S * Math.PI * 2, ca = Math.cos(an), sa = Math.sin(an); const inner = Math.max(0, -ca);
        let R = rad * (1 + .05 * Math.sin(u * 31 + Math.sin(an * 2) * 1.5) * (.3 + bend * inner * 2 + wr) + .025 * Math.sin(u * 67 + an * 3 + this.side) + .03 * Math.sin(an * 2 + u * 9)); R *= 1 + bend * Math.max(0, ca) * .1;
        P.setXYZ(i, c.x + (n.x * ca + bi.x * sa) * R, c.y + (n.y * ca + bi.y * sa) * R, c.z + (n.z * ca + bi.z * sa) * R); } }
    P.needsUpdate = true; this.g.computeVertexNormals(); const N = this.g.attributes.normal; for (let r = 0; r <= this.R; r++) { const p0 = r * (this.S + 1), p1 = p0 + this.S; const x = N.getX(p0) + N.getX(p1), y = N.getY(p0) + N.getY(p1), z = N.getZ(p0) + N.getZ(p1), l = Math.hypot(x, y, z) || 1; N.setXYZ(p0, x / l, y / l, z / l); N.setXYZ(p1, x / l, y / l, z / l); }
  }
}

export class Rider {
  constructor(bike, handL, handR, tex) {
    this.root = new T.Group(); const s = bike.scene; this.root.add(s); s.updateMatrixWorld(true); const find = n => s.getObjectByName(n);
    // steering assembly pivots around the headstock
    this.pivot = new T.Group(); this.pivot.position.set(0, .93, -.44); this.pivot.rotation.x = .4; this.root.add(this.pivot); const st = find('steer'); this.pivot.updateMatrixWorld(true); this.pivot.attach(st); this.steerQ = this.pivot.quaternion.clone();
    s.traverse(o => { if (!o.isMesh) return; const n = o.material.name; o.frustumCulled = false;
      if (n === 'Dash') { this.dash = o; return; } if (n === 'Windshield') { o.material = worldly(keepMask(new T.MeshStandardMaterial({ color: 0x0a0b0c, roughness: .05, opacity: .34, side: T.DoubleSide, envMapIntensity: 1.6 })), { mask: '0.', key: 'screen' }); o.renderOrder = 9; return; }
      const m = o.material; m.envMapIntensity = 1; for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 4;
      if (n === 'Panels') { const p = new T.MeshPhysicalMaterial({ map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .05 }); o.material = worldly(p, { mask: '0.', key: 'panel' }); } else { m.color.setScalar(.5); worldly(m, { mask: '0.', key: 'bikepart' }); } });
    this.#dash(); this.#profile(bike); this.#mirrors();
    // where the grips are
    const leather = tex.leather_nor; leather.colorSpace = T.NoColorSpace; const gn = leather.clone(); gn.wrapS = gn.wrapT = T.RepeatWrapping; gn.repeat.set(7, 7); gn.needsUpdate = true;
    const glove = worldly(new T.MeshPhysicalMaterial({ color: 0x8a0a0b, normalMap: gn, normalScale: new T.Vector2(.35, .35), roughness: .46, clearcoat: .4, clearcoatRoughness: .3, vertexColors: false }), { mask: '0.', key: 'glove' });
    const armTex = suitTexture(), black = worldly(new T.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: .35, clearcoat: .6 }), { mask: '0.', key: 'slider' });
    this.side = [[-1, handL], [1, handR]].map(([k, g]) => { const hand = new Hand(g, k, glove), arm = new Arm(k, armTex, leather); this.root.add(hand.root, arm.mesh);
      for (const [i, f] of FINGERS.entries()) { const a = hand.j[`${f}-phalanx-proximal`]; const cap = new T.Mesh(new T.SphereGeometry(.0105, 12, 8).scale(1, .62, 1.25), black); const o = hand.n.clone().multiplyScalar(-.0145); cap.position.copy(o.applyQuaternion(a.q.clone().invert())); a.o.add(cap); }
      const grip = this.#grip(k); return { k, hand, arm, grip, g: { p: V(), q: new T.Quaternion() }, away: 0, cur: { p: V(), q: new T.Quaternion() } }; });
    this.#strap(); this.tap = 0; this.steer = 0; this.t = 0;
  }
  #grip(k) {      // measured on the model: the rubber runs outwards, down and back from the switch gear
    this.root.updateMatrixWorld(true); const inv = this.pivot.matrixWorld.clone().invert(), a = V(k * .262, .897, -.4), b = V(k * .322, .862, -.352);
    return { c: a.clone().lerp(b, .52).applyMatrix4(inv), a: a.applyMatrix4(inv), b: b.applyMatrix4(inv) };
  }
  #profile() { this.prof = new Float32Array(60).fill(.8); const v = V(); this.root.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position || o.parent === this.pivot) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x) < .05 && v.z > -.42 && v.z < .3) { const k = Math.floor((v.z + .42) / .0125); if (v.y < 1.08) this.prof[k] = Math.max(this.prof[k], v.y); } } }); for (let p = 0; p < 6; p++) for (let i = 1; i < 59; i++) if (this.prof[i] < .86) this.prof[i] = Math.max(this.prof[i], (this.prof[i - 1] + this.prof[i + 1]) / 2); }
  #mirrors() {    // lift the two mirror faces out of the model and give them real silvered glass
    const out = [], a = V(), b = V(), c = V(), n = V(); this.root.updateMatrixWorld(true); this.root.traverse(o => { if (!o.isMesh || !o.geometry.index || o === this.dash) return; const P = o.geometry.attributes.position, I = o.geometry.index; for (let i = 0; i < I.count; i += 3) { a.fromBufferAttribute(P, I.getX(i)).applyMatrix4(o.matrixWorld); if (Math.abs(a.x) < .27 || a.y < .94 || a.z > -.6) continue; b.fromBufferAttribute(P, I.getX(i + 1)).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, I.getX(i + 2)).applyMatrix4(o.matrixWorld); n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const ar = n.length(); n.normalize(); if (n.z > .45) for (const p of [a, b, c]) out.push(p.x + n.x * .0012, p.y + n.y * .0012, p.z + n.z * .0012); } });
    this.mirrorTris = out.length / 9; if (!out.length) return; const nor = []; for (let i = 0; i < out.length; i += 3) { const k = Math.sign(out[i]); n.set(-k * .10 + (out[i] - k * .33) * .9, .26 + (out[i + 1] - .995) * 1.1, 1).normalize(); nor.push(n.x, n.y, n.z); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); const m = new T.Mesh(g, worldly(new T.MeshStandardMaterial({ color: 0xc4ccd0, roughness: .03, metalness: 1 }), { mask: '0.', key: 'mirror' })); m.frustumCulled = false; this.root.add(m);
    const bb = new T.Box3().setFromObject(m); this.mirrorBox = [bb.min.toArray(), bb.max.toArray()];
  }
  surf(z) { const f = Math.max(0, Math.min(58, (z + .42) / .0125)), i = f | 0; return this.prof[i] + (this.prof[i + 1] - this.prof[i]) * (f - i); }
  #dash() {
    const c = this.dc = document.createElement('canvas'); c.width = 768; c.height = 272; this.dx = c.getContext('2d'); this.dt = new T.CanvasTexture(c); this.dt.colorSpace = T.SRGBColorSpace; this.dt.anisotropy = 8; const o = this.dash; o.updateMatrixWorld(true); const P = o.geometry.attributes.position, uv = new Float32Array(P.count * 2), v = V(), b = new T.Box3().setFromObject(o); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); uv[i * 2] = (v.x - b.min.x) / (b.max.x - b.min.x); uv[i * 2 + 1] = (v.y - b.min.y) / (b.max.y - b.min.y); } o.geometry.setAttribute('uv', new T.BufferAttribute(uv, 2));
    o.material = worldly(new T.MeshStandardMaterial({ color: 0x050505, map: null, emissive: 0xffffff, emissiveMap: this.dt, emissiveIntensity: .7, roughness: .16 }), { mask: '0.', key: 'dash' }); this.dashBox = b; this.drawDash({ kmh: 0, rpm: 1300, gear: 'N', km: 0, clock: '' });
  }
  drawDash({ kmh, rpm, gear, km, clock, high, limiter }) {
    const x = this.dx, W = 768, H = 272; x.fillStyle = '#07080a'; x.fillRect(0, 0, W, H); const F = (w, s) => x.font = `${w} ${s}px "Barlow Condensed", sans-serif`;
    const cx = 384, cy = 146, r = 122, A = v => Math.PI * (.8 + v / 16 * 1.4); x.lineCap = 'butt'; x.strokeStyle = '#b3201c'; x.lineWidth = 9; x.beginPath(); x.arc(cx, cy, r - 6, A(14), A(16)); x.stroke();
    for (let i = 0; i <= 32; i++) { const a = A(i / 2), l = i % 2 ? 9 : 19; x.strokeStyle = i >= 28 ? '#e8463c' : '#dfe3e6'; x.lineWidth = i % 2 ? 2 : 4; x.beginPath(); x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.lineTo(cx + Math.cos(a) * (r - l), cy + Math.sin(a) * (r - l)); x.stroke(); }
    x.fillStyle = '#dfe3e6'; x.textAlign = 'center'; x.textBaseline = 'middle'; F(500, 25); for (let i = 0; i <= 16; i += 2) { const a = A(i); x.fillText(i, cx + Math.cos(a) * (r - 37), cy + Math.sin(a) * (r - 37)); } F(500, 15); x.fillStyle = '#8b9298'; x.fillText('×1000 r/min', cx, cy + 48); F(600, 46); x.fillStyle = gear === 'N' ? '#46d868' : '#f3f5f6'; x.fillText(gear, cx, cy + 84);
    const a = A(Math.min(16, rpm / 1000)); x.strokeStyle = '#ff5a36'; x.lineWidth = 6; x.beginPath(); x.moveTo(cx - Math.cos(a) * 20, cy - Math.sin(a) * 20); x.lineTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14)); x.stroke(); x.fillStyle = '#17191c'; x.beginPath(); x.arc(cx, cy, 15, 0, 7); x.fill();
    x.fillStyle = '#b9c6bd'; x.beginPath(); x.roundRect(530, 70, 216, 152, 10); x.fill(); x.fillStyle = '#10151a'; x.textAlign = 'right'; F(600, 118); x.fillText(Math.round(kmh), 694, 138); F(600, 24); x.fillText('km/h', 740, 172); F(500, 23); x.textAlign = 'left'; x.fillText(clock, 542, 90); x.textAlign = 'right'; x.fillText(km.toFixed(1) + ' km', 736, 205);
    const L = (y, col, on, t) => { x.fillStyle = on ? col : '#1b1e21'; x.beginPath(); x.arc(74, y, 11, 0, 7); x.fill(); x.textAlign = 'left'; F(500, 21); x.fillStyle = on ? '#dfe3e6' : '#3b4046'; x.fillText(t, 100, y + 1); }; L(96, '#3f8cff', high, 'Main beam'); L(138, '#46d868', gear === 'N', 'Neutral'); L(180, '#ff5340', limiter, 'Shift'); this.dt.needsUpdate = true;
  }
  #strap() {      // a fabric key tag that flutters over the tank
    const n = this.sn = 9, c = document.createElement('canvas'); c.width = 64; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#9d1013'; x.fillRect(0, 0, 64, 512); x.save(); x.translate(32, 256); x.rotate(Math.PI / 2); x.fillStyle = '#e8e6e0'; x.font = '600 36px "Barlow Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('REMOVE BEFORE FLIGHT', 0, 2, 440); x.restore(); x.strokeStyle = 'rgba(255,220,210,.5)'; x.setLineDash([6, 5]); x.strokeRect(5, 5, 54, 502); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const g = this.sg = new T.PlaneGeometry(1, 1, 1, n - 1); this.sm = new T.Mesh(g, worldly(new T.MeshStandardMaterial({ map: t, roughness: .8, side: T.DoubleSide }), { mask: '0.', key: 'strap' })); this.sm.frustumCulled = false; this.root.add(this.sm); this.sp = Array.from({ length: n }, (_, i) => V(.045, 1.0 - i * .002, -.43 + i * .02)); this.so = this.sp.map(p => p.clone());
  }
  // r: {v, lean, steer, accel, brake, throttle, rpm, dt}
  update(r) {
    const dt = Math.min(r.dt, .033), t = this.t += dt; this.steer += (r.steer - this.steer) * Math.min(1, dt * 9); this.pivot.quaternion.copy(this.steerQ).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), this.steer)); this.pivot.updateMatrix();
    this.tap = Math.max(0, this.tap - dt); const buzz = .0006 + r.rpm / 14000 * .0009;
    for (const s of this.side) {
      const m = this.pivot.matrix, c = s.grip.c.clone().applyMatrix4(m), a = s.grip.a.clone().applyMatrix4(m), b = s.grip.b.clone().applyMatrix4(m), bar = a.clone().sub(b).normalize().lerp(V(-s.k, .16, -.12), .62); const roll = s.k > 0 ? r.throttle * .32 : 0; const fwd = V(-s.k * .3, -.12 + roll * .45, -1).normalize(); s.hand.pose(c, bar, fwd, .0165, s.g);
      let w = 0; if (s.k < 0 && this.tap > 0) { const u = 1 - this.tap / 1.5; w = T.MathUtils.smoothstep(u, 0, .32) * (1 - T.MathUtils.smoothstep(u, .62, 1)); }
      const lv = s.k > 0 ? r.brake : r.clutch; s.lever = (s.lever || 0) + (lv - (s.lever || 0)) * Math.min(1, dt * 16);
      const on = 1 - s.lever; s.hand.curl([.95 - s.lever * .32 - w * .5 - .2 * (s.k > 0 ? 0 : .3), .97 - s.lever * .26 + w * .0, 1, 1.02], 0);
      if (w > 0) { const d = V(-.055, 1.02, -.475), q = new T.Quaternion(); const o = { p: V(), q }; s.hand.pose(d, V(.9, .1, -.3), V(.35, -.25, -1), .03, o); s.g.p.lerp(o.p, w); s.g.p.y += Math.sin(w * Math.PI) * .05; s.g.q.slerp(q, w); }
      s.g.p.x += Math.sin(t * 91 + s.k) * buzz; s.g.p.y += Math.sin(t * 117 + s.k * 2) * buzz; s.hand.set(s.g.p, s.g.q);
      const W = s.hand.wrist(V()).addScaledVector(s.hand.back(), .016), S = V(s.k * .215 - r.lean * .03, 1.225 - r.tuck * .07, .285 - r.tuck * .09 + r.accel * .002); s.arm.update(S, W, V(s.k * .9, -.55, .1));
    }
    // strap: a few verlet points pushed by wind, resting on the tank
    const P = this.sp, O = this.so, top = V(.045, 1.005, -.418); const wind = Math.min(26, r.v * .55), len = .019; for (let i = 1; i < this.sn; i++) { const p = P[i], vx = p.x - O[i].x, vy = p.y - O[i].y, vz = p.z - O[i].z; O[i].copy(p); const g = Math.sin(t * 23 + i * .9) * .5 + Math.sin(t * 41 - i * 1.7) * .5; p.x += vx * .93 + (Math.sin(r.lean) * 9.8 + g * wind * .7) * dt * dt; p.y += vy * .93 + (-9.8 + wind * (.18 + .5 * Math.max(0, g))) * dt * dt; p.z += vz * .93 + (wind * .6 - r.accel * .6 * -1) * dt * dt; }
    P[0].copy(top); for (let k = 0; k < 6; k++) for (let i = 1; i < this.sn; i++) { const d = V().subVectors(P[i], P[i - 1]), l = d.length() || 1e-5; d.multiplyScalar((l - len) / l); if (i > 1) { P[i - 1].addScaledVector(d, .5); P[i].addScaledVector(d, -.5); } else P[i].sub(d); const y = this.surf(P[i].z) + .006; if (P[i].y < y) { P[i].y = y; O[i].lerp(P[i], .5); } }
    const A = this.sg.attributes.position; for (let i = 0; i < this.sn; i++) { const h = .013; A.setXYZ(i * 2, P[i].x - h, P[i].y, P[i].z); A.setXYZ(i * 2 + 1, P[i].x + h, P[i].y + .002 * Math.sin(t * 30 + i), P[i].z); } A.needsUpdate = true; this.sg.computeVertexNormals();
  }
}
