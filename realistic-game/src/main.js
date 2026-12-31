import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LANES, theta, curvature, slope, lit, RAIL } from './road.js';
import { Environment, G } from './env.js';
import { groundMaterial, noiseTexture } from './ground.js';
import { World } from './world.js';
import { Traffic } from './traffic.js';
import { Rider } from './rider.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { Input } from './input.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (a, b, dt, r) => a + (b - a) * (1 - Math.exp(-dt * r));
const coarse = matchMedia('(pointer: coarse)').matches, params = new URLSearchParams(location.search);
const saved = (() => { try { return JSON.parse(localStorage.getItem('hard-shoulder') || '{}'); } catch { return {}; } })();
const opt = { sky: 'overcast', rain: false, traffic: .7, view: 'helmet', steer: 'touch', gfx: coarse ? 'medium' : 'high', sound: true, ...saved };
const GFX = { low: { px: .8, msaa: 2, refl: 0, tex: 1024 }, medium: { px: 1.15, msaa: 4, refl: .28, tex: 2048 }, high: { px: 1.6, msaa: 4, refl: .5, tex: 4096 } };

const canvas = $('view'); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); } catch { fail('This game needs WebGL 2, which this browser or device does not offer. Try the latest Chrome, Safari or Firefox.'); throw new Error('no webgl'); }
renderer.setPixelRatio(1); renderer.autoClear = false; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(70, 1, .06, 1500), prev = camera.clone(); scene.add(camera);
const post = new Post(renderer), sound = new Sound(); let env, world, traffic, rider, ground, meta, ready = false;
function fail(t) { $('status').textContent = t; $('status').className = 'error'; $('bar').hidden = true; }

/* ---------------------------------------------------------------- loading */
const SIZE = { 'asphalt_col.webp': 952, 'asphalt_nrm.webp': 898, 'bike.glb': 1382, 'cars.bin': 3351, 'forest_nrm.webp': 474, 'grass_nrm.webp': 556, 'trees_alpha.webp': 800, 'trees_col.webp': 430 }; let got = 0; const total = 10400;
async function file(name, type = 'arrayBuffer') { const r = await fetch('assets/' + name); if (!r.ok) throw new Error(name + ' ' + r.status); const d = await r[type](); got += SIZE[name] || 120; $('bar').style.setProperty('--p', Math.min(1, got / total)); return d; }
async function texture(name, { srgb = false, repeat = true, max = 4096 } = {}) {
  const b = await file(name + '.webp', 'blob'); const url = URL.createObjectURL(b), im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url); let src = im;
  if (Math.max(im.width, im.height) > max) { const k = max / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c; }
  const t = new T.Texture(src); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = /asphalt/.test(name) ? 12 : 4; t.needsUpdate = true; return t;
}
async function load() {
  const max = Math.min(GFX[opt.gfx].tex, renderer.capabilities.maxTextureSize), tex = {}; const L = new GLTFLoader(); const glb = async n => { const d = await file(n), keep = window.createImageBitmap; window.createImageBitmap = undefined; try { return L.parseAsync(d, ''); } finally { window.createImageBitmap = keep; } };   // plain <img> decoding also works under strict content policies
  const jobs = [['asphalt_col', 1], ['asphalt_nrm'], ['grass_col', 1], ['grass_nrm'], ['forest_col', 1], ['forest_nrm'], ['leather_nor'], ['trees_col', 1, 1], ['trees_alpha', 0, 1], ['trees_nor', 0, 1], ['grassp_col', 1, 1], ['grassp_alpha', 0, 1], ['grassp_nor', 0, 1]].map(async ([n, s, once]) => { tex[n] = await texture(n, { srgb: !!s, repeat: !once, max }); });
  const [skies, plants, cars, bin, bike, hl, hr] = await Promise.all([file('skies.json', 'json'), file('plants.json', 'json'), file('cars.json', 'json'), file('cars.bin'), glb('bike.glb'), glb('hand_left.glb'), glb('hand_right.glb'), document.fonts?.load('600 40px "Barlow Condensed"').catch(() => 0), document.fonts?.load('500 40px "Barlow Condensed"').catch(() => 0), ...jobs]);
  meta = skies; tex.noise = noiseTexture(); env = new Environment(renderer, scene, n => texture('sky_' + n)); ground = groundMaterial(tex);
  const pt = {}; for (const k in tex) pt[k.replace('grassp', 'grass')] = pt[k.replace('grassp', 'grass')] && !k.startsWith('grassp') ? pt[k.replace('grassp', 'grass')] : tex[k];
  world = new World(scene, pt, plants, ground); { const c = id => cars.find(c => c.id === id); c('up').head = [.62, .74, -1.6]; c('sprinter').tail = [.86, 1.02, 3.42]; c('e30').tail = [.6, .68, 2.1]; }   // lamp centres measured by eye
  traffic = new Traffic(scene, world, cars, bin); rider = new Rider(bike, hl, hr, tex); scene.add(rider.root);
  scene.add(spot, spot.target, lampLight, fill, rain); await mood(); traffic.seed(ride.s); world.at(ride.s, 0, P0); world.rebase(P0.x, P0.y, P0.z); world.update(ride.s, true); resize();
}

/* ------------------------------------------------------------ night lights */
const spot = new T.SpotLight(0xeaf3ff, 0, 130, .5, .8, 1.6), lampLight = new T.PointLight(0xffb469, 0, 32, 2), fill = new T.HemisphereLight(0x9fb4d8, 0x2a2622, .16); fill.visible = spot.visible = lampLight.visible = false;
const rain = (() => { const n = 900, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iR', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, Math.random), 3)); g.instanceCount = n;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide, uniforms: { ...G, uOff: { value: new T.Vector3() }, uVel: { value: new T.Vector3() } },
    vertexShader: 'attribute vec3 iR; uniform vec3 uOff, uVel; varying float a; void main(){ vec3 B = vec3(26., 14., 26.); vec3 p = mod(iR * B - uOff, B) - B * .5; vec3 w = cameraPosition + p; vec3 d = uVel * .013; vec3 r = normalize(cross(d, p)) * .0021 * (1. + length(p) * .16); vec3 q = w + d * (position.y - .5) + r * position.x; a = smoothstep(.9, 2.5, length(p)) * smoothstep(13., 7., length(p)); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }',
    fragmentShader: 'varying float a; uniform vec3 uAmbSky; uniform float uBeam; void main(){ gl_FragColor = vec4(uAmbSky * 1.1 + uBeam * .12, a * .2); }' });
  const me = new T.Mesh(g, m); me.frustumCulled = false; me.visible = false; me.renderOrder = 8; return me; })();

async function mood() {
  const p = await env.set(opt.sky, opt.rain, meta), night = opt.sky === 'night'; spot.visible = night; lampLight.visible = fill.visible = night; rain.visible = opt.rain; world.mood(p, night); ground.userData.U.uRef.value = opt.rain && GFX[opt.gfx].refl ? 1 : 0; world.pl.grass.material.uniforms.uFar.value = { low: 60, medium: 110, high: 170 }[opt.gfx]; wetTarget = opt.rain ? 1 : 0; if (!ready) wet = wetTarget;
}
let wet = 0, wetTarget = 0;

/* ---------------------------------------------------------------- the ride */
const RATIO = [0, 15, 11.6, 9.6, 8.1, 7, 6.1];             // total gearing, engine turns per wheel turn
const ride = { s: 260, x: LANES[2], v: 27, vy: 0, lean: 0, steer: 0, gear: 5, rpm: 6000, shift: 0, accel: 0, km: 0, crash: 0, scrape: 0, bump: 0, psi: 0, tuck: 0, bar: 0 };
let playing = false, paused = false, time = 0; const P0 = { x: 0, y: 0, z: 0 }, input = new Input({ steer: $('steer'), throttle: $('throttle'), brake: $('brake') }); input.mode = opt.steer;

function physics(dt) {
  const r = ride; let steer = 0, th = 0, br = 0;
  if (playing && !r.crash) ({ steer, throttle: th, brake: br } = input.read(dt));
  else if (!r.crash) { let gap = 1e9; for (const c of traffic.cars) if (c.show && c.dir > 0 && Math.abs(c.x - r.x) < 2 && c.s > r.s) gap = Math.min(gap, c.s - r.s - 6); const want = gap < 60 ? Math.min(30, gap * .5) : 30; th = clamp((want - r.v) * .3 + .2, 0, .7); br = clamp((r.v - want) * .1 - .15, 0, .5); steer = clamp((LANES[2] - r.x) * .25, -.4, .4); }
  // engine and gearbox (automatic, with a quick ignition cut for every change)
  const wheel = r.v / .31, rpmOf = g => wheel * RATIO[g] / (2 * Math.PI) * 60; r.shift = Math.max(0, r.shift - dt);
  if (!r.shift) { const up = 7200 + th * 6900, dn = 3600 + th * 4300; if (r.gear < 6 && rpmOf(r.gear) > up) { r.gear++; r.shift = .16; r.dir = 1; } else if (r.gear > 1 && rpmOf(r.gear) < dn && rpmOf(r.gear - 1) < up - 500) { r.gear--; r.shift = .2; r.dir = -1; } }
  const idle = 1350 + Math.sin(time * 7) * 25, tgt = Math.max(idle + th * 2600 * (r.v < 4 ? 1 : 0), rpmOf(r.gear)) + (r.shift && r.dir < 0 ? 900 : 0); r.rpm = ease(r.rpm, tgt, dt, r.shift ? 16 : 22);
  const cut = r.shift > 0 && r.dir > 0, power = 92000 * (.55 + .45 * Math.min(1, r.rpm / 11500)); let a = cut ? 0 : th * Math.min(9.4, power / (268 * Math.max(4, r.v))); const drag = .00078 * r.v * r.v + (r.v > .3 ? .16 : 0) + (1 - th) * (r.v > 1 ? .55 + r.rpm / 11000 : 0); const off = Math.abs(r.x) > 17.1 ? 1 : 0;
  a -= drag + br * (9.2 - wetTarget * 2.2) * Math.min(1, r.v * .7) + off * Math.min(3.5, r.v * .1) + 9.8 * slope(r.s) * .8; r.v = Math.max(0, r.v + a * dt); if (r.v < .15 && !th) r.v = 0; r.accel = ease(r.accel, a, dt, 9);
  // steering: the bars ask for a sideways speed, the lean angle follows from the side force it takes
  const k = curvature(r.s), agile = Math.min(1, r.v / 9), maxVy = Math.min(r.v * .5, 3.2 + r.v * .075), vyT = steer * maxVy; const rate = 2.6 - Math.min(1, r.v / 80) * .9; const ay = clamp((vyT - r.vy) * rate, -8.2, 8.2) * agile; r.vy += ay * dt; if (r.v < .5) r.vy *= .8; r.x += r.vy * dt; r.psi = ease(r.psi, Math.atan2(r.vy, Math.max(3, r.v)), dt, 12); const g = Math.atan((ay + r.v * r.v * k) / 9.8); r.lean = ease(r.lean, clamp(g * 1.15, -.92, .92), dt, 7); r.bar = ease(r.bar, clamp(-g * .12 - steer * .14 * (1 - Math.min(1, r.v / 14)) * 2, -.3, .3), dt, 9);
  r.s += r.v * Math.cos(r.psi) / (1 - k * r.x * -1 * -1) * dt; r.km += r.v * dt / 1000; r.scrape = ease(r.scrape, 0, dt, 6);
  const lo = 2.35, hi = RAIL - .62; for (const [lim, sgn] of [[lo, -1], [hi, 1]]) if ((r.x - lim) * sgn > 0) { const hit = Math.abs(r.vy); r.x = lim; r.vy *= -.25; if (r.v > 3) { r.scrape = 1; r.v *= 1 - dt * 1.6; r.bump += Math.min(1, hit * .25); } if (hit > 5.4 && playing) crash(); }
  r.off = off; r.tuck = ease(r.tuck, clamp((r.v - 45) / 25, 0, 1) * (br > .1 ? 0 : 1), dt, 2.2); r.th = th; r.br = br; r.cut = cut; r.clutch = r.shift ? 1 : r.v < 2 ? .8 : 0;
}
function crash() { if (ride.crash) return; ride.crash = .001; sound.thump(); if (navigator.vibrate) try { navigator.vibrate(180); } catch { /* not allowed */ } }
function respawn() { const r = ride; Object.assign(r, { crash: 0, v: 16, vy: 0, lean: 0, x: 15.7, psi: 0, gear: 3, scrape: 0, bump: 0 }); for (const c of traffic.cars) if (Math.abs(c.s - r.s) < 60 && c.dir > 0) c.s += c.s > r.s ? 70 : -70; say('Back on the hard shoulder'); }

/* ------------------------------------------------------------------ camera */
const eye = new T.Vector3(), qL = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), lastP = new T.Vector3(), lastQ = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), sh = { y: 0, p: 0, r: 0, lx: 0 }; let first = true;
const n1 = (t, k) => Math.sin(t * 1.0 + k) * .5 + Math.sin(t * 2.17 + k * 2.3) * .3 + Math.sin(t * 4.31 + k * 1.7) * .2;
function place(dt) {
  const r = ride, th = theta(r.s), w = Math.min(1, r.v / 70); world.at(r.s, r.x, P0); if (Math.hypot(P0.x, P0.z) > 1500) { const o = world.origin; world.rebase(P0.x + o.x, P0.y + o.y, P0.z + o.z); world.at(r.s, r.x, P0); first = true; }
  const rough = (r.off ? 1 : .16) * Math.min(1, r.v / 12) + r.scrape * .8, susp = n1(time * 23, 1) * .007 * rough + n1(time * 9, 4) * .005 * w; r.bump = ease(r.bump, 0, dt, 5);
  rider.root.position.set(P0.x, P0.y + susp - Math.abs(Math.sin(r.lean)) * .03, P0.z); eu.set(slope(r.s) + clamp(r.accel * .0026, -.03, .03) + n1(time * 17, 2) * .002 * rough, -th - r.psi, -r.lean); rider.root.quaternion.setFromEuler(eu);
  sh.p = ease(sh.p, clamp(-r.accel * .0065, -.035, .06), dt, 5); sh.r = ease(sh.r, r.lean * .34, dt, 6); sh.lx = ease(sh.lx, clamp(r.vy * .02 + curvature(r.s) * 32, -.13, .13), dt, 3);
  const tank = opt.view === 'tank'; if (tank) eye.set(0, 1.115, -.235); else eye.set(-r.lean * .05 + n1(time * 2.1, 3) * .004, 1.47 - r.tuck * .1 + n1(time * 31, 5) * .0028 * rough, +.33 - r.tuck * .1 - r.accel * .0045); eye.applyQuaternion(rider.root.quaternion).add(rider.root.position); camera.position.copy(eye);
  const j = .0016 * w + .004 * rough + r.bump * .03; const roll = tank ? r.lean : sh.r; eu.set((tank ? -.02 : -.2 + r.tuck * .04) + slope(r.s) + sh.p + n1(time * 27, 7) * j + n1(time * 1.3, 9) * .004, -th - r.psi * .7 - sh.lx + n1(time * 19, 8) * j * .6 + n1(time * .9, 6) * .006, -roll + n1(time * 11, 2) * j);
  if (r.crash) { const u = Math.min(1, r.crash / 1.1); camera.position.y -= u * .75; camera.position.x += Math.sin(u * 4) * .3; eu.z += u * 1.5; eu.x += Math.sin(u * 9) * .25 * (1 - u); } camera.quaternion.setFromEuler(eu);
  const land = camera.aspect > 1; camera.fov = ease(camera.fov, (land ? 66 : 82) + w * 7, dt || 1, 3); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  // where the camera was one shutter opening ago
  const shutter = opt.sky === 'night' ? .013 : .0105; prev.copy(camera); if (!first && dt > 0) { const k = Math.min(1, shutter / dt); prev.position.copy(camera.position).addScaledVector(lastP.sub(camera.position), k); prev.quaternion.copy(camera.quaternion).slerp(lastQ, k); if (k >= 1 || shutter > dt) { prev.position.copy(camera.position).addScaledVector(lastP, shutter / dt); } } prev.updateMatrixWorld(); prev.matrixWorldInverse.copy(prev.matrixWorld).invert(); lastP.copy(camera.position); lastQ.copy(camera.quaternion); first = false;
  env.follow(camera, th); const f = new T.Vector3(0, -.045, -1).normalize().applyQuaternion(qL.setFromEuler(eu.set(slope(r.s), -th - r.psi - r.bar * .3, 0))); G.uBeamDir.value.copy(f); G.uBeamPos.value.copy(rider.root.position).addScaledVector(f, .9); G.uBeamPos.value.y += .82;
  if (spot.visible) { spot.position.copy(G.uBeamPos.value).addScaledVector(f, .4); spot.target.position.copy(spot.position).addScaledVector(f, 20); spot.intensity = 170; const a = Math.round((r.s - 18) / 36) * 36 + 18, on = lit(Math.floor(a / 72) * 72 + 36) ? 1 : 0, d = Math.abs(a - r.s); world.at(a, 2.8, P0); lampLight.position.set(P0.x, P0.y + 10.4, P0.z); lampLight.intensity = 210 * on * (1 - T.MathUtils.smoothstep(d, 12, 18)); }
}

/* ------------------------------------------------- mirror image for wet road */
const mCam = new T.PerspectiveCamera(); mCam.layers.set(1); let mRT; const pl = new T.Plane(), cp = new T.Vector4(), qv = new T.Vector4();
function reflect() {
  const N = new T.Vector3(0, 1, 0), t = theta(ride.s), sl = slope(ride.s + 14); N.set(-Math.sin(t) * sl, 1, Math.cos(t) * sl).normalize(); world.at(ride.s + 12, ride.x, P0); const R = new T.Vector3(P0.x, P0.y, P0.z), C = camera.position; const view = R.clone().sub(C).reflect(N).negate().add(R); const look = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(C); const tg = R.clone().sub(look).reflect(N).negate().add(R);
  mCam.position.copy(view); mCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(N); mCam.lookAt(tg); mCam.near = camera.near; mCam.far = camera.far; mCam.updateMatrixWorld(); mCam.projectionMatrix.copy(camera.projectionMatrix); ground.userData.U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
  pl.setFromNormalAndCoplanarPoint(N, R).applyMatrix4(mCam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant + .3); const e = mCam.projectionMatrix.elements; qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; mCam.projectionMatrixInverse.copy(mCam.projectionMatrix).invert();
  rain.visible = false; ground.userData.U.tRef.value = null; renderer.setRenderTarget(mRT); renderer.clear(); renderer.render(scene, mCam); ground.userData.U.tRef.value = mRT.texture; rain.visible = opt.rain;
}

/* -------------------------------------------------------------------- frame */
let scale = 1, slow = 0, fast = 0, last = 0, dashT = 0, frames = 0;
function resize() { const w = innerWidth, h = innerHeight, q = GFX[opt.gfx], px = Math.min(devicePixelRatio || 1, q.px) * scale; renderer.setSize(w * px | 0, h * px | 0, false); post.size(Math.max(2, w * px | 0), Math.max(2, h * px | 0), q.msaa); camera.aspect = w / h; mRT?.dispose(); mRT = q.refl ? new T.WebGLRenderTarget(Math.max(2, w * px * q.refl | 0), Math.max(2, h * px * q.refl | 0), { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }) : null; first = true; }
function step(dt) {
  time += dt; const r = ride; if (!paused) { physics(dt); if (r.crash) { r.crash += dt; r.v *= Math.exp(-dt * 2.6); if (r.crash > 2.1) respawn(); } }
  wet = ease(wet, wetTarget, dt, .8); G.uWet.value = wet; G.uTime.value = time % 1000; G.uAir.value.w = time % 1000; world.update(r.s); const hit = traffic.update(dt, r, env.preset, wet, 0); if (hit && playing && !r.crash) { r.v = Math.max(0, r.v * .35 + hit.v * hit.dir * .3); r.bump = 1; crash(); }
  place(dt); rider.update({ v: r.v, lean: r.lean, steer: r.bar, accel: r.accel, brake: r.br || 0, throttle: r.th || 0, clutch: r.clutch || 0, rpm: r.rpm, tuck: r.tuck, dt });
  if (rain.visible) { const u = rain.material.uniforms, t = theta(r.s); u.uVel.value.set(-Math.sin(t) * r.v, -9, Math.cos(t) * r.v); u.uOff.value.addScaledVector(u.uVel.value, -dt).add(new T.Vector3(Math.sin(t) * r.v * dt, 0, -Math.cos(t) * r.v * dt)); u.uOff.value.set(u.uOff.value.x + Math.sin(t) * r.v * dt, u.uOff.value.y % 14, u.uOff.value.z - Math.cos(t) * r.v * dt); u.uOff.value.x %= 26; u.uOff.value.z %= 26; }
  if ((dashT -= dt) < 0) { dashT = .07; const d = new Date(); rider.drawDash({ kmh: r.v * 3.6, rpm: r.rpm, gear: r.v < .3 && !r.th ? 'N' : r.gear, km: r.km, clock: `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, high: opt.sky === 'night', limiter: r.rpm > 13200 }); $('kmh').textContent = Math.round(r.v * 3.6); $('dist').textContent = r.km.toFixed(1); }
  sound.update({ rpm: r.rpm, throttle: r.th || 0, v: r.v, wet, close: traffic.close, scrape: r.scrape, cut: r.cut });
}
function draw() {
  renderer.info.reset(); const U = post.U; U.time.value = time % 61; U.rain.value = opt.rain ? 1 : 0; U.speed.value = Math.min(1, ride.v / 55); U.fade.value = Math.max(ride.crash ? T.MathUtils.smoothstep(ride.crash, 1.3, 2) : 0, veil); rider.dash.material.emissiveIntensity = opt.sky === 'night' ? .22 : .62;
  if (ground.userData.U.uRef.value && mRT) reflect(); post.render(scene, camera, prev, env.preset);
}
let veil = 1, veilTo = 0;
function loop(t) {
  requestAnimationFrame(loop); if (!ready || document.hidden) { last = t; return; } const raw = (t - last) / 1000; last = t; const dt = clamp(raw, .001, .05); veil = ease(veil, veilTo, dt, 5); if (!paused) step(dt); draw(); frames++;
  // keep it smooth: trade resolution for frame rate
  if (frames > 60 && raw < .25) { slow = raw > 1 / 42 ? slow + 1 : Math.max(0, slow - 2); fast = raw < 1 / 57 ? fast + 1 : 0; if (slow > 24 && scale > .55) { scale = Math.max(.55, scale * .86); slow = fast = 0; resize(); } else if (fast > 900 && scale < 1) { scale = Math.min(1, scale * 1.1); fast = 0; resize(); } }
}

/* ---------------------------------------------------------------------- UI */
let sayT; function say(t) { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 2200); }
const save = () => { try { localStorage.setItem('hard-shoulder', JSON.stringify(opt)); } catch { /* private mode */ } };
const APPLY = {
  sky: () => change(), rain: () => change(), traffic: () => { traffic.density = opt.traffic; }, view: () => { first = true; }, gfx: () => { scale = 1; world.pl.grass.material.uniforms.uFar.value = { low: 60, medium: 110, high: 170 }[opt.gfx]; ground.userData.U.uRef.value = opt.rain && GFX[opt.gfx].refl ? 1 : 0; resize(); }, sound: () => sound.toggle(opt.sound),
  steer: async () => { input.mode = opt.steer; if (opt.steer === 'tilt' && !await input.enableTilt()) { opt.steer = input.mode = 'touch'; sync(); say('Tilt is not available here'); } document.body.dataset.steer = opt.steer; } };
async function change() { if (!rider) return; if (!paused) rider.tap = 1.5; veilTo = 1; await new Promise(r => setTimeout(r, paused ? 0 : 480)); await mood(); veilTo = 0; if (paused) { veil = 0; step(.001); } }
function sync() { for (const f of document.querySelectorAll('[data-opt]')) for (const b of f.querySelectorAll('button')) b.setAttribute('aria-pressed', String(opt[f.dataset.opt]) === b.value); }
document.addEventListener('click', e => { const b = e.target.closest('[data-opt] button'); if (!b) return; const k = b.closest('[data-opt]').dataset.opt; const v = b.value === 'true' ? true : b.value === 'false' ? false : isNaN(+b.value) ? b.value : +b.value; if (opt[k] === v) return; opt[k] = v; save(); sync(); if (ready) APPLY[k]?.(); });
function menu(open) { if (!playing) return; paused = open; input.release(); $('menu').hidden = !open; document.body.classList.toggle('paused', open); sound.pause(open); if (open) $('resume').focus({ preventScroll: true }); else canvas.focus?.(); }
function start() { if (!ready || playing) return; playing = true; document.body.classList.add('playing'); $('title').hidden = true; ride.km = 0; sound.on = opt.sound; sound.start(); if (coarse) { const d = document.documentElement; (d.requestFullscreen?.() || Promise.reject()).then(() => screen.orientation?.lock?.('landscape')).catch(() => 0); say(innerHeight > innerWidth ? 'Turn your phone sideways for the full view' : 'Left thumb steers, right thumb rides'); } else say('W A S D or arrow keys'); if (opt.steer === 'tilt') APPLY.steer(); }
$('go').onclick = start; $('open').onclick = () => menu(true); $('resume').onclick = () => menu(false); $('reset').onclick = () => { ride.crash = 0; respawn(); ride.v = 0; menu(false); };
Object.assign(input.actions, { Escape: () => menu(!paused), KeyP: () => menu(!paused), KeyR: () => { opt.rain = !opt.rain; save(); sync(); change(); }, KeyT: () => { const a = ['overcast', 'sunset', 'night']; opt.sky = a[(a.indexOf(opt.sky) + 1) % 3]; save(); sync(); change(); }, KeyC: () => { opt.view = opt.view === 'tank' ? 'helmet' : 'tank'; first = true; save(); sync(); }, KeyM: () => { opt.sound = !opt.sound; save(); sync(); sound.toggle(opt.sound); } });
addEventListener('resize', () => ready && resize()); document.addEventListener('visibilitychange', () => { sound.pause(document.hidden || paused); if (document.hidden && playing) menu(true); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; $('title').hidden = false; document.body.classList.remove('playing'); $('go').hidden = true; fail('The graphics driver stopped. Reload the page to ride again.'); });
document.body.dataset.steer = opt.steer; sync();

const game = window.game = { ride, opt, mood, step, draw, post, get world() { return world; }, get traffic() { return traffic; }, get rider() { return rider; }, get env() { return env; }, camera, renderer, start, menu, resize, set ready(v) { ready = v; }, get ready() { return ready; }, T, setVeil: v => { veil = veilTo = v; } };
window.claude?.hot?.snapshot?.(() => ({ s: ride.s, x: ride.x, km: ride.km }));
const was = window.claude?.hot?.data; if (isFinite(was?.s)) Object.assign(ride, { s: was.s, x: was.x, km: was.km });
load().then(() => { traffic.density = opt.traffic; step(.016); if (!params.has('manual')) { ready = true; requestAnimationFrame(loop); } else { veil = veilTo = 0; } $('bar').hidden = true; $('status').textContent = ''; $('go').hidden = false; $('go').focus({ preventScroll: true }); game.loaded = true; }).catch(e => { console.error(e); fail('Some of the game files did not load. Check your connection and reload the page.'); });
