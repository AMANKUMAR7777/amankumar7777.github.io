// One working component for each project. Every builder returns update(time, on),
// where "on" goes from 0 to 1 as the signal arrives.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, glowPoints } from './kit.js';
import { piDigit } from './pi.js';
import { BOARD } from './layout.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mesh = (geo, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};
const outline = (c, x, z, w, d) => {
  for (const s of [-1, 1]) {
    c.batch.add('ink', x, 0.05, z + (s * d) / 2, w + 0.12, 1, 0.12);
    c.batch.add('ink', x + (s * w) / 2, 0.05, z, 0.12, 1, d + 0.12);
  }
};

function mainChip(c, { x, z }) {
  const S = 13;
  mesh(new RoundedBoxGeometry(S, 1.5, S, 3, 0.16), c.mats.epoxy, x, 1.0, z, c.scene);
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2;
    for (let i = 0; i < 26; i++) {
      const o = (i - 12.5) * 0.46;
      const px = Math.round(Math.cos(a)) * (S / 2 - 0.05) - Math.round(Math.sin(a)) * o;
      const pz = Math.round(Math.sin(a)) * (S / 2 - 0.05) + Math.round(Math.cos(a)) * o;
      c.batch.add('goldpin', x + px, 0.03, z + pz, 1.25, 1.35, 0.23, -a);
    }
  }
  const top = 1.757;
  c.etch.text('AK', 4.6, x - 0.1, top, z - 0.9, 0, { px: 420, weight: 800, stretch: 125 });
  c.etch.text('AMANKUMAR7777', 0.62, x, top, z + 3.1, 0, { px: 72, weight: 600 });
  c.etch.text('MADE IN INDIA', 0.42, x, top, z + 4.3, 0, { px: 56, weight: 500 });
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 32), c.mats.dimple, x - 5.2, 1.75, z - 5.2, c.scene).castShadow = false;
  outline(c, x, z, 17.2, 17.2);
  c.silk.text('U1', 0.8, x - 7.6, 0.05, z + 9.4, 0, { px: 64 });
  return () => {};
}

function honelm(c, { x, z }) {
  // 20 cases in each of four groups: correct in one pass, and correct with HoneLM.
  const groups = [['MATHS', 12, 15], ['FROM A TEXT', 17, 19], ['FACTS', 18, 20], ['JSON', 9, 20]];
  const pitch = 1.55;
  const n = 80;
  const dome = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.16, 0.6), new THREE.MeshBasicMaterial(), n);
  const glow = glowPoints(n, c.signal, 0.62);
  const pos = [];
  const m = new THREE.Matrix4();
  const lit = [new Float32Array(n), new Float32Array(n)];
  const rand = rng(80);
  for (let g = 0; g < 4; g++) {
    const order = [...Array(20).keys()].map((i) => [rand(), i]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    order.forEach((slot, rank) => {
      for (const k of [0, 1]) lit[k][g * 20 + slot] = rank < groups[g][k + 1] ? 1 : 0;
    });
    const gz = z + (g - 1.5) * 3.5;
    for (let i = 0; i < 20; i++) {
      const px = x + ((i % 10) - 4.5) * pitch;
      const pz = gz + (i < 10 ? -0.72 : 0.72);
      c.batch.add('epoxy', px, 0.05, pz, 1.08, 0.42, 0.92);
      for (const s of [-1, 1]) c.batch.add('tin', px + s * 0.6, 0.04, pz, 0.22, 0.2, 0.7);
      m.makeTranslation(px, 0.44, pz);
      dome.setMatrixAt(g * 20 + i, m);
      pos.push(px, 0.62, pz);
    }
    c.silk.text(groups[g][0], 0.42, x + 8.3, 0.05, gz, 0, { px: 56, align: 'left' });
  }
  glow.geometry.attributes.position.array.set(pos);
  dome.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  c.scene.add(dome, glow);
  outline(c, x + 2, z, 21.6, 15.6);
  const cur = new Float32Array(n);
  const off = new THREE.Color('#3a3222');
  const hot = c.signal.clone().multiplyScalar(2.6);
  const col = new THREE.Color();
  return (t, on) => {
    const target = lit[c.state.verified ? 1 : 0];
    for (let i = 0; i < n; i++) {
      const go = clamp(on * 3.2 - (i % 10) * 0.12 - Math.floor(i / 20) * 0.2);
      cur[i] += (target[i] * go - cur[i]) * 0.1;
      dome.setColorAt(i, col.copy(off).lerp(hot, cur[i]));
      glow.geometry.attributes.power.array[i] = cur[i] * 0.42;
    }
    dome.instanceColor.needsUpdate = true;
    glow.geometry.attributes.power.needsUpdate = true;
  };
}

function lathe(profile) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40);
}
const BASE = [[0, 0], [0.46, 0], [0.46, 0.1], [0.4, 0.17], [0.4, 0.22], [0.31, 0.3]];
const pawnGeo = () => lathe([...BASE, [0.19, 0.46], [0.15, 0.78], [0.27, 0.86], [0.27, 0.9], [0.15, 0.95], [0.23, 1.08], [0.25, 1.2], [0.2, 1.34], [0.1, 1.42], [0, 1.44]]);
const rookGeo = () => lathe([...BASE, [0.24, 0.5], [0.21, 1.15], [0.34, 1.28], [0.36, 1.32], [0.36, 1.66], [0.25, 1.66], [0.25, 1.5], [0, 1.5]]);
const kingGeo = () => lathe([...BASE, [0.24, 0.55], [0.17, 1.45], [0.31, 1.56], [0.31, 1.61], [0.2, 1.68], [0.21, 1.74], [0.33, 2.12], [0.3, 2.18], [0.1, 2.3], [0, 2.32]]);

function lumenquill(c, { x, z }) {
  const q = 1.5;
  mesh(new RoundedBoxGeometry(q * 8 + 1.3, 0.6, q * 8 + 1.3, 2, 0.1), c.mats.epoxy, x, 0.36, z, c.scene);
  const top = 0.66;
  const at = (f, r) => [x + (f - 3.5) * q, z + (3.5 - r) * q];
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) {
    const [px, pz] = at(f, r);
    c.batch.add((f + r) % 2 ? 'padlight' : 'pad', px, top, pz, q * 0.93, 0.05, q * 0.93);
  }
  'ABCDEFGH'.split('').forEach((l, f) => c.silk.text(l, 0.4, at(f, 0)[0], 0.05, z + q * 4 + 1.35, 0, { px: 56 }));
  outline(c, x, z, q * 8 + 4.4, q * 8 + 4.4);
  const geo = { p: pawnGeo(), r: rookGeo(), k: kingGeo() };
  const put = (kind, mat, f, r) => {
    const [px, pz] = at(f, r);
    const m = mesh(geo[kind], mat, px, top + 0.05, pz, c.scene);
    m.scale.setScalar(1.28);
    if (kind === 'k') {
      mesh(new THREE.BoxGeometry(0.09, 0.42, 0.09), mat, 0, 2.48, 0, m);
      mesh(new THREE.BoxGeometry(0.28, 0.09, 0.09), mat, 0, 2.52, 0, m);
    }
    if (kind === 'r') for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mesh(new THREE.BoxGeometry(0.11, 0.16, 0.2), mat, Math.cos(a) * 0.3, 1.72, Math.sin(a) * 0.3, m).rotation.y = -a;
    }
    return m;
  };
  const { steel, dark } = c.mats;
  put('k', steel, 6, 0);
  for (const f of [0, 1, 5, 6, 7]) put('p', steel, f, 1);
  const rook = put('r', steel, 4, 0);
  put('k', dark, 6, 7);
  for (const f of [5, 6, 7]) put('p', dark, f, 6);
  put('p', dark, 0, 5);
  put('p', dark, 2, 4);
  // The open file lights up behind the rook.
  const file = [];
  for (let r = 0; r < 8; r++) {
    const [px, pz] = at(4, r);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(q * 0.93, q * 0.93), new THREE.MeshBasicMaterial({ color: c.signal, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(px, top + 0.062, pz);
    c.scene.add(m);
    file.push(m);
  }
  const z0 = at(4, 0)[1];
  const z1 = at(4, 7)[1];
  return (t, on) => {
    const k = (t % 7) / 7;
    const go = on * (k < 0.72 ? ease((k - 0.12) / 0.2) : 1 - ease((k - 0.8) / 0.16));
    rook.position.z = z0 + (z1 - z0) * go;
    file.forEach((m, r) => { m.material.opacity = clamp(go * 7.6 - r + 0.4) * (0.5 + 0.35 * (r / 7)); });
  };
}

function billet(c, { x, z }) {
  const w = 14;
  mesh(new RoundedBoxGeometry(w, 1.1, 10, 2, 0.08), c.mats.alu, x, 0.6, z, c.scene);
  const rand = rng(41);
  const strips = [];
  const fins = 21;
  for (let i = 0; i < fins; i++) {
    const f = i / (fins - 1);
    const h = 1.1 + 6.4 * Math.exp(-f * 3.3) + (rand() - 0.5) * 0.5 * (1 - f);
    const px = x - w / 2 + 0.45 + f * (w - 0.9);
    c.batch.add('alu', px, 1.1, z, 0.3, h, 9.4);
    if (i % 4 === 1) {
      const next = 1.1 + 6.4 * Math.exp((-(i + 1) / (fins - 1)) * 3.3);
      const m = mesh(new THREE.BoxGeometry(0.16, next + 0.3, 10), new THREE.MeshBasicMaterial({ color: c.signal }), px + 0.33, 1.1 + (next + 0.3) / 2, z, c.scene);
      m.castShadow = false;
      strips.push(m);
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 6), c.mats.steel, x + sx * (w / 2 + 1), 0.25, z + sz * 4, c.scene);
  }
  outline(c, x, z, w + 4.6, 12.6);
  c.silk.text('FROZEN WEIGHTS', 0.5, x - 5.4, 0.05, z + 7.3, 0, { px: 56 });
  const hot = c.signal.clone().multiplyScalar(2.2);
  const cold = new THREE.Color('#6d5a2c');
  return (t, on) => strips.forEach((m, i) => {
    m.material.color.copy(cold).lerp(hot, on * (0.72 + 0.28 * Math.sin(t * 1.7 - i * 0.9)));
  });
}

function glsl(c, { x, z }) {
  mesh(new RoundedBoxGeometry(14, 0.5, 14, 2, 0.08), c.mats.epoxy, x, 0.3, z, c.scene);
  for (let i = 0; i < 44; i++) {
    const s = Math.floor(i / 11), o = ((i % 11) - 5) * 1.05;
    const r = 5.9;
    const [px, pz] = [[o, -r], [o, r], [-r, o], [r, o]][s];
    c.batch.add('ceramic', x + px, 0.55, z + pz, s < 2 ? 0.5 : 0.8, 0.3, s < 2 ? 0.8 : 0.5);
  }
  const die = mesh(new THREE.BoxGeometry(8.4, 0.35, 8.4), c.mats.die, x, 0.72, z, c.scene);
  die.castShadow = false;
  outline(c, x, z, 16.6, 16.6);
  c.silk.text('GPU', 0.8, x - 7.1, 0.05, z + 9.2, 0, { px: 64 });
  const R = 3.7;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uT: { value: 0 }, uSun: { value: c.sunDir }, uMask: { value: c.maskLin }, uSig: { value: c.signal }, uR: { value: R },
      uOn: { value: 0 }, uC: { value: new THREE.Vector3(x, 1.0 + R, z) }, uVP: { value: new THREE.Matrix4() },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      uniform vec3 uSun, uMask, uSig, uC; uniform float uT, uR, uOn; uniform mat4 uVP;
      vec4 trap;
      float bulb(vec3 p){
        vec3 z = p; float dr = 1., r = 0.; trap = vec4(9.);
        float pw = 7.2 + 1.3 * sin(uT * .22);
        for (int i = 0; i < 5; i++) {
          r = length(z); if (r > 1.6) break;
          float th = acos(clamp(z.y / r, -1., 1.)) * pw, ph = atan(z.z, z.x) * pw;
          float zr = pow(r, pw - 1.); dr = zr * pw * dr + 1.; zr *= r;
          z = zr * vec3(sin(th) * cos(ph), cos(th), sin(th) * sin(ph)) + p;
          trap = min(trap, vec4(abs(z), dot(z, z)));
        }
        return .5 * log(max(r, 1e-4)) * r / dr;
      }
      vec3 nor(vec3 p, float e){ vec2 k = vec2(1., -1.);
        return normalize(k.xyy * bulb(p + k.xyy * e) + k.yyx * bulb(p + k.yyx * e) + k.yxy * bulb(p + k.yxy * e) + k.xxx * bulb(p + k.xxx * e)); }
      void main(){
        vec3 ro = (cameraPosition - uC) / uR, rd = normalize(vW - cameraPosition);
        float a = uT * .12, ca = cos(a), sa = sin(a); mat3 rot = mat3(ca, 0., sa, 0., 1., 0., -sa, 0., ca);
        float S = 1.22 / 1.0;
        vec3 o = rot * ro * S, d = rot * rd;
        float b = dot(o, d), h = b * b - dot(o, o) + 1.5; if (h < 0.) discard; h = sqrt(h);
        float t = max(-b - h, 0.), tm = -b + h, e = .0028; bool hit = false; float n = 0.;
        for (int i = 0; i < 72; i++) { float s = bulb(o + d * t); if (s < e) { hit = true; break; } t += s; n += 1.; if (t > tm) break; }
        if (!hit) discard;
        vec3 p = o + d * t; vec4 tr = trap; vec3 N = nor(p, .0045); vec3 L = rot * uSun;
        float dif = max(dot(N, L), 0.), ao = clamp(1.15 - n / 58., .12, 1.);
        float sh = 1.; { float q = .03; for (int i = 0; i < 14; i++) { float s = bulb(p + L * q); sh = min(sh, 9. * s / q); q += clamp(s, .02, .16); if (sh < .02) break; } sh = clamp(sh, 0., 1.); }
        vec3 V = -d, Rr = reflect(d, N); vec3 up = rot * vec3(0., 1., 0.);
        vec3 gold = vec3(1., .62, .2), deep = vec3(.5, .14, .03);
        vec3 base = mix(deep, gold, smoothstep(.18, .95, tr.w));
        vec3 env = mix(uMask * .45 + .05, vec3(1.35), smoothstep(-.25, .8, dot(Rr, up)));
        float f = pow(1. - max(dot(N, V), 0.), 4.);
        vec3 col = base * (env * .75 * ao + dif * sh * vec3(3.1, 2.9, 2.6)) + pow(max(dot(Rr, L), 0.), 28.) * sh * vec3(3.4) * mix(gold, vec3(1.), .4) + f * env * .35 * ao;
        col += uSig * uOn * 1.5 * exp(-9. * tr.w) * ao;
        gl_FragColor = vec4(col, 1.);
        vec4 clip = uVP * vec4(cameraPosition + rd * (t / S * uR), 1.);
        gl_FragDepth = clip.z / clip.w * .5 + .5;
      }`,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(R * 2.05, R * 2.05, R * 2.05), mat);
  box.position.set(x, 1.0 + R, z);
  box.onBeforeRender = (r, s, cam) => mat.uniforms.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  c.scene.add(box);
  // The fractal has no triangles, so a plain ball stands in for it when casting a shadow.
  const caster = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 0.86, 3), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  caster.position.copy(box.position);
  caster.castShadow = true;
  c.scene.add(caster);
  return (t, on) => {
    mat.uniforms.uT.value = t;
    mat.uniforms.uOn.value = on;
    box.visible = c.near(x, z);
  };
}

const INKS = ['#111214', '#1747d1', '#149a45', '#17a9c4', '#d8261c', '#b426a8', '#f2c40f', '#ffffff'];

function paper(c, { x, z }) {
  // Encodes the words of this page for real: three bits choose one of eight colors.
  const cols = 60;
  const rows = 85;
  const px = 10;
  const cv = document.createElement('canvas');
  cv.width = (cols + 6) * px;
  cv.height = (rows + 6) * px;
  const g = cv.getContext('2d');
  g.fillStyle = '#f7f6f1';
  g.fillRect(0, 0, cv.width, cv.height);
  const bytes = new TextEncoder().encode(c.pageText);
  const bit = (i) => (bytes[(i >> 3) % bytes.length] >> (7 - (i & 7))) & 1;
  let k = 0;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const corner = (r < 9 || r >= rows - 9) && (q < 9 || q >= cols - 9);
    if (corner) continue;
    g.fillStyle = INKS[(bit(k) << 2) | (bit(k + 1) << 1) | bit(k + 2)];
    k += 3;
    g.fillRect((q + 3) * px, (r + 3) * px, px, px);
  }
  for (const [a, b] of [[0, 0], [cols - 8, 0], [0, rows - 8], [cols - 8, rows - 8]]) {
    [['#111', 0, 8], ['#f7f6f1', 1, 6], ['#111', 2, 4]].forEach(([f, o, s]) => { g.fillStyle = f; g.fillRect((a + 3 + o) * px, (b + 3 + o) * px, s * px, s * px); });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.magFilter = THREE.NearestFilter;
  const w = 9;
  const h = (w * 297) / 210;
  const geo = new THREE.PlaneGeometry(w, h, 1, 48);
  const base = geo.attributes.position.array.slice();
  const sheet = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.55 }), x, 0.9, z, c.scene);
  mesh(new RoundedBoxGeometry(w + 2.6, 1.3, 1.7, 2, 0.12), c.mats.epoxy, x, 0.68, z + 0.95, c.scene);
  mesh(new RoundedBoxGeometry(w + 2.6, 1.0, 0.9, 2, 0.12), c.mats.led, x, 0.55, z - 0.62, c.scene);
  for (let i = 0; i < 24; i++) c.batch.add('goldpin', x + (i - 11.5) * 0.42, 0.03, z + 1.7, 1.0, 0.8, 0.2, -Math.PI / 2);
  outline(c, x, z + 0.4, w + 4.6, 6.4);
  c.silk.text('3 BITS PER CELL', 0.5, x, 0.05, z + 4.4, 0, { px: 56 });
  return (t, on) => {
    // Bend the sheet by integrating a changing slope along its length.
    const p = geo.attributes.position.array;
    const n = 49;
    const out = 0.3 + 0.7 * ease(on * 1.15);
    let y = -h * (1 - out);
    let zz = 0;
    const seg = h / 48;
    for (let i = n - 1; i >= 0; i--) {
      const v = 1 - i / (n - 1);
      for (const s of [0, 1]) {
        const j = (i * 2 + s) * 3;
        p[j] = base[j];
        p[j + 1] = y;
        p[j + 2] = zz;
      }
      const free = clamp(y / (h * 0.9));
      const ang = 0.05 + free * 0.62 + 0.035 * Math.sin(t * 0.9 + v * 4) * free;
      y += Math.cos(ang) * seg;
      zz -= Math.sin(ang) * seg;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

function camera(c, { x, z }) {
  const cz = z + 3.4;
  mesh(new RoundedBoxGeometry(8.4, 1.8, 8.4, 3, 0.3), c.mats.epoxy, x, 0.95, cz, c.scene);
  const ring = (r0, r1, y, h, mat) => mesh(new THREE.LatheGeometry([[r1, 0], [r0, 0], [r0, h], [r0 - 0.08, h + 0.06], [r1, h + 0.06], [r1, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 64), mat, x, y, cz, c.scene);
  ring(3.5, 2.95, 1.8, 0.9, c.mats.dark);
  ring(3.1, 2.4, 1.8, 1.35, c.mats.steel);
  ring(2.5, 1.7, 1.8, 1.0, c.mats.epoxy);
  ring(1.8, 1.0, 1.8, 0.55, c.mats.dark);
  const glass = new THREE.SphereGeometry(3.6, 48, 16, 0, Math.PI * 2, 0, 0.72);
  const lens = mesh(glass, new THREE.MeshPhysicalMaterial({ color: '#0b0714', metalness: 0, roughness: 0.08, transparent: true, opacity: 0.5, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 420, envMapIntensity: 2.2, specularIntensity: 1 }), x, 0.05, cz, c.scene);
  lens.castShadow = false;
  mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.05, 40), new THREE.MeshBasicMaterial({ color: '#020203' }), x, 1.95, cz, c.scene);
  outline(c, x, cz, 10.6, 10.6);
  c.silk.text('50 MP x 5', 0.5, x - 3.4, 0.05, cz + 6.2, 0, { px: 56 });
  // Five overlapping frames of one wide photo of this board.
  const frames = [];
  const fw = 5.4;
  const fh = 6.6;
  const step = fw * 0.75;
  const wide = step * 4 + fw;
  for (let i = 0; i < 5; i++) {
    const g = new THREE.PlaneGeometry(fw, fh);
    const uv = g.attributes.uv;
    for (let k = 0; k < 4; k++) uv.setX(k, (i * step + uv.getX(k) * fw) / wide);
    const holder = new THREE.Group();
    const photo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: c.photo.texture }));
    photo.position.z = 0.05;
    mesh(new THREE.BoxGeometry(fw + 0.3, fh + 0.3, 0.07), c.mats.led, 0, 0, 0, holder);
    holder.add(photo);
    holder.userData.off = i - 2;
    c.scene.add(holder);
    frames.push(holder);
  }
  return (t, on) => {
    const k = (t % 8) / 8;
    const apart = 1 - on * (k < 0.6 ? ease((k - 0.1) / 0.25) : 1 - ease((k - 0.82) / 0.18));
    frames.forEach((f) => {
      const o = f.userData.off;
      const a = o * (0.2 + apart * 0.07);
      const r = 19.5;
      f.position.set(x + Math.sin(a) * r, 5.6 + apart * (Math.abs(o) % 2 ? 0.9 : -0.2) + Math.sin(t * 0.8 + o) * 0.08, z - 4.6 + (1 - Math.cos(a)) * r + (o + 2) * 0.09);
      f.rotation.set(-0.06, -a, apart * o * 0.05);
      f.visible = c.near(x, z);
    });
  };
}

const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abfgcd', 10: 'abcefg', 11: 'fgcde', 12: 'afed', 13: 'bcdeg', 14: 'afged', 15: 'afge' };

function pi(c, { x, z }) {
  const N = 16;
  const g = new THREE.Group();
  g.position.set(x, 0.4, z + 3.2);
  g.rotation.x = 0.42;
  c.scene.add(g);
  const dw = 2.3;
  const dh = 3.7;
  const segs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 1), new THREE.MeshBasicMaterial(), N * 7);
  segs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 21), 3);
  const m = new THREE.Matrix4();
  const sh = new THREE.Matrix4().makeShear(0, 0, 0, 0, -0.1, 0);
  const layout = { a: [0, -1.25, 1, 0.24], g: [0, 0, 1, 0.24], d: [0, 1.25, 1, 0.24], f: [-0.62, -0.63, 0.24, 1], b: [0.62, -0.63, 0.24, 1], e: [-0.62, 0.63, 0.24, 1], c: [0.62, 0.63, 0.24, 1] };
  for (let row = 0; row < 2; row++) mesh(new RoundedBoxGeometry(dw * 8 + 0.4, 1.1, dh, 2, 0.1), c.mats.epoxy, 0, 0.55, (row - 0.5) * (dh + 0.12), g);
  for (let i = 0; i < N; i++) {
    const cx = ((i % 8) - 3.5) * dw;
    const cz = ((i < 8 ? 0 : 1) - 0.5) * (dh + 0.12);
    'abcdefg'.split('').forEach((s, k) => {
      const [px, pz, sx, sz] = layout[s];
      m.makeScale(sx * 0.98, 1, sz).setPosition(px, 0, pz).premultiply(sh).premultiply(new THREE.Matrix4().makeTranslation(cx, 1.12, cz));
      segs.setMatrixAt(i * 7 + k, m);
    });
  }
  g.add(segs);
  // Two contenders behind the display.
  for (const [dx, label, lid] of [[-5.4, 'CPU', c.mats.steel], [5.4, 'GPU', c.mats.die]]) {
    mesh(new RoundedBoxGeometry(7.4, 0.5, 7.4, 2, 0.08), c.mats.epoxy, x + dx, 0.3, z - 7, c.scene);
    mesh(new RoundedBoxGeometry(5.6, 0.6, 5.6, 2, 0.16), lid, x + dx, 0.82, z - 7, c.scene);
    c.etch.text(label, 1.3, x + dx, 1.13, z - 7, 0, { px: 160, weight: 800, stretch: 125 });
  }
  outline(c, x, z - 1.2, 22.4, 20.6);
  const digits = new Array(N).fill(-1);
  let ready = 0;
  const level = new Float32Array(N * 7);
  const off = new THREE.Color('#1f1a12');
  const hot = c.signal.clone().multiplyScalar(2.4);
  const col = new THREE.Color();
  // Sixteen digits at a time, filled in left to right, then held long enough to read.
  let page = -1;
  let since = 0;
  return (t, on) => {
    if (on > 0.4 && (page < 0 || t - since > 4.2)) {
      page = (page + 1) % 60;
      since = t;
      c.onPi?.(page * N);
      ready = 0;
    }
    if (page >= 0) while (ready < N && t - since > ready * 0.05) { digits[ready] = piDigit(page * N + ready); ready++; }
    for (let i = 0; i < N; i++) {
      const lit = digits[i] >= 0 ? SEG[digits[i]] : '';
      for (let k = 0; k < 7; k++) {
        const j = i * 7 + k;
        level[j] += ((lit.includes('abcdefg'[k]) ? on : 0) - level[j]) * 0.35;
        segs.setColorAt(j, col.copy(off).lerp(hot, level[j]));
      }
    }
    segs.instanceColor.needsUpdate = true;
  };
}

function siftai(c, { x, z }) {
  const kinds = ['#f4f3ee', '#1c1d21', '#f0b51f', '#2f9e8f'];
  const names = ['INVOICES', 'SCRIPTS', 'PHOTOS', 'PAPERS'];
  const rand = rng(12);
  const per = 6;
  const n = kinds.length * per;
  const cards = new THREE.InstancedMesh(new RoundedBoxGeometry(2.1, 3, 0.14, 1, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.5 }), n);
  const feet = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.6, 0.17).translate(0, -1.22, 0), c.mats.gold, n);
  cards.castShadow = feet.castShadow = cards.receiveShadow = true;
  cards.frustumCulled = feet.frustumCulled = false;
  const items = [];
  const col = new THREE.Color();
  for (let k = 0; k < kinds.length; k++) {
    const sz = z + (k - 1.5) * 3.5;
    mesh(new RoundedBoxGeometry(16.4, 1.0, 0.62, 1, 0.06), c.mats.epoxy, x, 0.54, sz - 0.42, c.scene);
    mesh(new RoundedBoxGeometry(16.4, 1.0, 0.62, 1, 0.06), c.mats.epoxy, x, 0.54, sz + 0.42, c.scene);
    for (const s of [-1, 1]) mesh(new RoundedBoxGeometry(0.8, 2.1, 1.3, 1, 0.08), c.mats.led, x + s * 8.4, 1.05, sz, c.scene);
    c.silk.text(names[k], 0.46, x - 8.6, 0.05, sz + 1.42, 0, { px: 56, align: 'left' });
    for (let i = 0; i < per; i++) {
      const id = items.length;
      cards.setColorAt(id, col.set(kinds[k]));
      items.push({
        home: new THREE.Vector3(x + (i - 2.5) * 2.55, 1.95, sz),
        away: new THREE.Vector3(x + (rand() - 0.5) * 19, 5.6 + rand() * 6.4, z + (rand() - 0.5) * 11),
        rot: new THREE.Euler((rand() - 0.5) * 2.2, (rand() - 0.5) * 2.4, (rand() - 0.5) * 2),
        delay: rand() * 0.55,
      });
    }
  }
  outline(c, x, z, 20.4, 16.4);
  c.scene.add(cards, feet);
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  return (t, on) => {
    const k = (t % 11) / 11;
    const phase = on * (k < 0.7 ? (k - 0.06) / 0.34 : 1 - (k - 0.8) / 0.18);
    items.forEach((it, i) => {
      const f = ease(phase * 1.55 - it.delay);
      const over = ease(f * 1.6);
      p.lerpVectors(it.away, it.home, over);
      p.y = THREE.MathUtils.lerp(it.away.y + Math.sin(t * 0.7 + i) * 0.25, it.home.y + (1 - ease((f - 0.6) / 0.4)) * 2.6, over);
      e.set(it.rot.x * (1 - over) + Math.sin(t * 0.4 + i) * 0.1 * (1 - over), it.rot.y * (1 - over), it.rot.z * (1 - over));
      m.compose(p, q.setFromEuler(e), one);
      cards.setMatrixAt(i, m);
      feet.setMatrixAt(i, m);
    });
    cards.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true;
  };
}

function edge(c, { x }) {
  const z = BOARD.z1;
  for (let i = 0; i < 46; i++) {
    if (i === 14) continue;
    c.batch.add('finger', x + (i - 22.5) * 0.92, 0.02, z - 2.3, 0.62, 0.05, 4.2);
  }
  return () => {};
}

export const BUILD = { top: mainChip, honelm, lumenquill, billet, 'glsl-stress': glsl, 'paper-drive': paper, gigapixelcam: camera, 'pi-cpu-gpu': pi, siftai, contact: edge };

// Space each component keeps clear of stray copper.
export const CLEAR = {
  top: [17.4, 17.4], honelm: [23, 17], lumenquill: [18, 18], billet: [20, 16.4], 'glsl-stress': [18, 20], 'paper-drive': [16, 11],
  gigapixelcam: [18, 22], 'pi-cpu-gpu': [24, 23], siftai: [22, 18], contact: [44, 12],
};
