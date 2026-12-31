import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LANES, STEP, PITCH, STREET, WorldMap, smooth } from './map.js';
import { Environment, G } from './env.js';
import { mirror, noiseTexture } from './ground.js';
import { World, railAt, RAIL_IN } from './world.js';
import { Traffic } from './traffic.js';
import { Rider } from './rider.js';
import { Post } from './post.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Chart } from './chart.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = (a, b, dt, r) => a + (b - a) * (1 - Math.exp(-dt * r));
const coarse = matchMedia('(pointer: coarse)').matches, params = new URLSearchParams(location.search);
const saved = (() => { try { return JSON.parse(localStorage.getItem('hard-shoulder') || '{}'); } catch { return {}; } })();
const opt = { sky: 'overcast', rain: false, traffic: .7, view: 'helmet', steer: 'touch', help: true, gfx: coarse ? 'medium' : 'high', sound: true, ...saved };
const GFX = { low: { px: .8, msaa: 2, refl: 0, tex: 1024 }, medium: { px: 1.15, msaa: 4, refl: .28, tex: 2048 }, high: { px: 1.6, msaa: 4, refl: .5, tex: 4096 } };

const canvas = $('view'); let renderer;
try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false }); } catch { fail('This game needs WebGL 2, which this browser or device does not offer. Try the latest Chrome, Safari or Firefox.'); throw new Error('no webgl'); }
renderer.setPixelRatio(1); renderer.autoClear = false; renderer.toneMapping = T.NoToneMapping; renderer.outputColorSpace = T.LinearSRGBColorSpace; renderer.info.autoReset = false;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(70, 1, .09, 16000), prev = camera.clone(); scene.add(camera);
const post = new Post(renderer), sound = new Sound(); let env, map, world, traffic, rider, chart, meta, ready = false;
function fail(t) { $('status').textContent = t; $('status').className = 'error'; $('bar').hidden = true; }

/* ---------------------------------------------------------------- loading */
const SIZE = { 'asphalt_col.webp': 952, 'asphalt_nrm.webp': 898, 'bike.glb': 1382, 'cars.bin': 3351, 'forest_nrm.webp': 474, 'grass_nrm.webp': 556, 'trees_alpha.webp': 800, 'trees_col.webp': 430, 'world.bin': 447, 'rock_nrm.webp': 402, 'rock_col.webp': 226, 'roof_nrm.webp': 236 }; let got = 0; const total = 11900;
async function file(name, type = 'arrayBuffer') { const r = await fetch('assets/' + name); if (!r.ok) throw new Error(name + ' ' + r.status); const d = await r[type](); got += SIZE[name] || 120; $('bar').style.setProperty('--p', Math.min(1, got / total)); return d; }
async function texture(name, { srgb = false, repeat = true, max = 4096 } = {}) {
  const b = await file(name + '.webp', 'blob'); const url = URL.createObjectURL(b), im = new Image(); im.src = url; await im.decode(); URL.revokeObjectURL(url); let src = im;
  if (Math.max(im.width, im.height) > max) { const k = max / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c; }
  const t = new T.Texture(src); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = /asphalt/.test(name) ? 12 : 4; t.needsUpdate = true; return t;
}
async function load() {
  const max = Math.min(GFX[opt.gfx].tex, renderer.capabilities.maxTextureSize), tex = {}; const L = new GLTFLoader(); const glb = async n => { const d = await file(n), keep = window.createImageBitmap; window.createImageBitmap = undefined; try { return L.parseAsync(d, ''); } finally { window.createImageBitmap = keep; } };   // plain <img> decoding also works under strict content policies
  const jobs = [['asphalt_col', 1], ['asphalt_nrm'], ['grass_col', 1], ['grass_nrm'], ['forest_col', 1], ['forest_nrm'], ['rock_col', 1], ['rock_nrm'], ['sand_col', 1], ['roof_col', 1], ['roof_nrm'], ['leather_nor'], ['trees_col', 1, 1], ['trees_alpha', 0, 1], ['trees_nor', 0, 1], ['grassp_col', 1, 1], ['grassp_alpha', 0, 1], ['grassp_nor', 0, 1]].map(async ([n, s, once]) => { tex[n] = await texture(n, { srgb: !!s, repeat: !once, max }); });
  const [wj, wb, picture, skies, plants, cars, bin, bike, hl, hr] = await Promise.all([file('world.json', 'json'), file('world.bin'), texture('map', { max: 4096 }).then(t => t.image), file('skies.json', 'json'), file('plants.json', 'json'), file('cars.json', 'json'), file('cars.bin'), glb('bike.glb'), glb('hand_left.glb'), glb('hand_right.glb'), document.fonts?.load('600 40px "Barlow Condensed"').catch(() => 0), document.fonts?.load('500 40px "Barlow Condensed"').catch(() => 0), ...jobs]);
  meta = skies; tex.noise = noiseTexture(); env = new Environment(renderer, scene, n => texture('sky_' + n)); map = new WorldMap(wj, wb);
  const pt = {}; for (const k in tex) pt[k.replace('grassp', 'grass')] = pt[k.replace('grassp', 'grass')] && !k.startsWith('grassp') ? pt[k.replace('grassp', 'grass')] : tex[k];
  world = new World(scene, map, pt, plants, opt.gfx); chart = new Chart(map, $('mini'), $('chart'), picture, showPick); { const c = id => cars.find(c => c.id === id); c('up').head = [.62, .74, -1.6]; c('sprinter').tail = [.86, 1.02, 3.42]; c('e30').tail = [.6, .68, 2.1]; }   // lamp centres measured by eye
  traffic = new Traffic(scene, world, cars, bin); rider = new Rider(bike, hl, hr, tex); scene.add(rider.root);
  scene.add(spot, spot.target, lampLight, fill, rain); await mood(); const at = opt.pos; if (at && isFinite(at.x + at.z + at.psi)) Object.assign(ride, { x: at.x, z: at.z, psi: at.psi }); else spot0(); arrive(); resize();
}

/* ------------------------------------------------------------ night lights */
const spot = new T.SpotLight(0xeaf3ff, 0, 130, .5, .8, 1.6), lampLight = new T.PointLight(0xffb469, 0, 32, 2), fill = new T.HemisphereLight(0x9fb4d8, 0x2a2622, .16); fill.visible = spot.visible = lampLight.visible = false;
const rain = (() => { const n = 900, g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iR', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, Math.random), 3)); g.instanceCount = n;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide, uniforms: { ...G, uOff: { value: new T.Vector3() }, uVel: { value: new T.Vector3() } },
    vertexShader: 'attribute vec3 iR; uniform vec3 uOff, uVel; varying float a; void main(){ vec3 B = vec3(26., 14., 26.); vec3 p = mod(iR * B - uOff, B) - B * .5; vec3 w = cameraPosition + p; vec3 d = uVel * .013; vec3 r = normalize(cross(d, p)) * .0021 * (1. + length(p) * .16); vec3 q = w + d * (position.y - .5) + r * position.x; a = smoothstep(.9, 2.5, length(p)) * smoothstep(13., 7., length(p)); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }',
    fragmentShader: 'varying float a; uniform vec3 uAmbSky; uniform float uBeam; void main(){ gl_FragColor = vec4(uAmbSky * 1.1 + uBeam * .12, a * .2); }' });
  const me = new T.Mesh(g, m); me.frustumCulled = false; me.visible = false; me.renderOrder = 8; return me; })();

async function mood() {
  const p = await env.set(opt.sky, opt.rain, meta), night = opt.sky === 'night'; spot.visible = night; lampLight.visible = fill.visible = night; rain.visible = opt.rain; world.mood(p, night); mirror.uRef.value = opt.rain && GFX[opt.gfx].refl ? 1 : 0; wetTarget = opt.rain ? 1 : 0; if (!ready) wet = wetTarget;
}
let wet = 0, wetTarget = 0;

/* ---------------------------------------------------------------- the ride */
const RATIO = [0, 15, 11.6, 9.6, 8.1, 7, 6.1];             // total gearing, engine turns per wheel turn
// x, z, y: metres on the island. psi: heading, clockwise from north. The nearest road is looked up fresh every step.
const ride = { x: 0, z: 0, y: 0, psi: 0, v: 0, up: 0, air: false, pitch: 0, a: 0, vy: 0, lean: 0, steer: 0, gear: 1, rpm: 1400, shift: 0, accel: 0, km: 0, crash: 0, scrape: 0, bump: 0, tuck: 0, bar: 0, off: 0, k: 0 };
let playing = false, paused = false, time = 0, mapOpen = false; const P0 = { x: 0, y: 0, z: 0 }, S1 = {}, S2 = {}, PO = {}, input = new Input({ steer: $('steer'), throttle: $('throttle'), brake: $('brake') }); input.mode = opt.steer;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const onRoad = (road, s, dir) => { const lat = road.type === 0 ? LANES[2] : road.type === 3 ? 0 : road.half / 2; map.pose(road, s, lat * dir, PO); Object.assign(ride, { x: PO.x, z: PO.z, y: PO.y, psi: PO.th + (dir < 0 ? Math.PI : 0) }); };
function spot0() { const r = map.roads.filter(r => r.kind === 'main' && !r.bridge && [r.a, r.b].some(i => map.nodes[i].name === 'Nordhafen') && [r.a, r.b].some(i => map.nodes[i].name === 'Seeberg'))[0] || map.roads.find(r => r.kind === 'main' && r.len > 2000); const d = map.nodes[r.a].name === 'Nordhafen' ? 1 : -1; onRoad(r, r.len * (d > 0 ? .3 : .7), d); }
function arrive() { const r = ride; Object.assign(r, { v: 0, vy: 0, a: 0, up: 0, air: false, crash: 0, lean: 0, bump: 0 }); world.rebase(r.x, 0, r.z); world.fill(r.x, r.z); r.y = world.ground(r.x, r.z, 1e9).y; world.rebase(r.x, r.y, r.z); traffic.seed(r.x, r.z); first = true; }

// Which way does the road under the wheels run? Used to help the rider hold a lane.
function guideAt(r, g) {
  if (g.node && !g.node.H) return null; let th, k = 0, lat = 0, road = null; if (g.kind === 'street') { const u = Math.abs(g.u - Math.round(g.u / PITCH) * PITCH), v = Math.abs(g.v - Math.round(g.v / PITCH) * PITCH), n = g.node.ang, a = u < STREET + 1, b = v < STREET + 1; const da = Math.abs(Math.sin(r.psi - n)), db = Math.abs(Math.cos(r.psi - n)); th = a && (!b || da < db) ? n : n + Math.PI / 2; } else if (g.road && Math.abs(g.lat) < g.road.half + 2) { map.pose(g.road, g.s, 0, PO); th = PO.th; k = PO.k; road = g.road; lat = g.lat; } else return null;
  const dir = Math.cos(r.psi - th) >= 0 ? 1 : -1; return { th: th + (dir < 0 ? Math.PI : 0), k: k * dir, dir, road, lat: lat * dir };
}
function physics(dt) {
  const r = ride; let steer = 0, th = 0, br = 0; const g = world.ground(r.x, r.z, r.y), G_ = guideAt(r, g);
  if (playing && !r.crash) ({ steer, throttle: th, brake: br } = input.read(dt));
  else if (!r.crash) {       // behind the title: ride along the road and stop well before it ends
    let want = 0; if (G_?.road) { const e = G_.road.loop ? 1e9 : G_.dir > 0 ? G_.road.len - g.s : g.s; want = Math.min(20, Math.sqrt(Math.max(0, e - 90) * 3)); const lane = G_.road.type === 0 ? LANES[2] : G_.road.half / 2; steer = clamp((lane - G_.lat) * .4, -.4, .4); } for (const c of traffic.cars) if (c.show) { const dx = c.x - r.x, dz = c.z - r.z, f = dx * Math.sin(r.psi) - dz * Math.cos(r.psi); if (f > 0 && f < 60 && Math.abs(dx * Math.cos(r.psi) + dz * Math.sin(r.psi)) < 1.6) want = Math.min(want, Math.max(0, f - 9) * .5); } th = clamp((want - r.v) * .3 + .16, 0, .6); br = clamp((r.v - want) * .15 - .15, 0, .6); if (want < .5) { th = 0; br = .4; } }
  // engine and gearbox (automatic, with a quick ignition cut for every change)
  const wheel = r.v / .31, rpmOf = g => wheel * RATIO[g] / (2 * Math.PI) * 60; r.shift = Math.max(0, r.shift - dt);
  if (!r.shift) { const up = 7200 + th * 6900, dn = 3600 + th * 4300; if (r.gear < 6 && rpmOf(r.gear) > up) { r.gear++; r.shift = .16; r.dir = 1; } else if (r.gear > 1 && rpmOf(r.gear) < dn && rpmOf(r.gear - 1) < up - 500) { r.gear--; r.shift = .2; r.dir = -1; } }
  const idle = 1350 + Math.sin(time * 7) * 25, tgt = Math.max(idle + th * 2600 * (r.v < 4 ? 1 : 0), rpmOf(r.gear)) + (r.shift && r.dir < 0 ? 900 : 0) + (r.air ? th * 2500 : 0); r.rpm = ease(r.rpm, tgt, dt, r.shift ? 16 : 22);
  const off = g.on ? 0 : g.kind === 'pave' || (g.kind === 'verge' && g.road && Math.abs(g.lat) < g.road.half + .4) ? .3 : 1, cut = r.shift > 0 && r.dir > 0, power = 92000 * (.55 + .45 * Math.min(1, r.rpm / 11500)); let a = cut || r.air ? 0 : th * Math.min(9.4 - off * 3.4, power / (268 * Math.max(4, r.v)));
  const drag = .00078 * r.v * r.v + (r.v > .3 && !r.air ? .16 + off * (.7 + Math.min(4.2, r.v * r.v * .0052)) : 0) + (1 - th) * (r.v > 1 && !r.air ? .55 + r.rpm / 11000 : 0); a -= drag + (r.air ? 0 : br * (9.2 - wetTarget * 2.2 - off * 3.6) * Math.min(1, r.v * .7) + 9.8 * Math.sin(r.pitch) * .85);
  r.v = Math.max(0, r.v + a * dt); if (r.v < .15 && !th) r.v = 0; r.accel = ease(r.accel, a, dt, 9);
  // steering. Free: the bars set a turning force. With help on a road, they set a drift across it, and the bike follows the bend by itself.
  const grip = 9.7 - wetTarget * 2 - off * 3.6, free = steer * Math.min(r.v * 1.25, grip - .9), rate = 2.6 - Math.min(1, r.v / 80) * .9; let lat = free, help = 0;
  if (G_ && (opt.help || !playing)) { const phi = wrap(r.psi - G_.th); r.vy = r.v * Math.sin(phi); help = smooth(6, 11, r.v) * smooth(.8, .45, Math.abs(phi)) * (off ? .6 : 1); const ay = clamp((steer * Math.min(r.v * .5, 3.2 + r.v * .075) - r.vy) * rate, -8.2, 8.2); lat = free + (ay + r.v * r.v * G_.k - free) * help; } else r.vy = ease(r.vy, 0, dt, 4);
  lat = clamp(lat, -grip, grip); r.a = r.air ? r.a : ease(r.a, lat, dt, 14); if (r.v > .2 && !r.air) { r.k = r.a / Math.max(r.v, 1.2); r.psi = wrap(r.psi + r.k * dt); } r.k = r.v > .2 ? r.k : 0;
  const tilt = Math.atan(r.a / 9.8); r.lean = ease(r.lean, clamp(tilt * 1.15, -.92, .92), dt, 7); r.bar = ease(r.bar, clamp(-tilt * .12 * Math.min(1, r.v / 8) + steer * .3 * (1 - Math.min(1, r.v / 9)), -.32, .32), dt, 9);
  // move, then push out of anything solid
  const lanes = []; for (let i = 0; i < map.query(r.x, r.z); i++) lanes.push([map.hits[i].road, map.hits[i].lat]); const back = r.v < .2 && br > .6 && !th && playing ? -1.1 : 0, vel = r.v + back; r.x += Math.sin(r.psi) * vel * Math.cos(r.pitch) * dt; r.z -= Math.cos(r.psi) * vel * Math.cos(r.pitch) * dt; r.km += r.v * dt / 1000; r.scrape = ease(r.scrape, 0, dt, 6);
  const nh = map.query(r.x, r.z); for (let i = 0; i < nh; i++) { const h = map.hits[i], q = h.road; if (h.end || Math.abs(h.y - r.y) > 1.8 || h.dist > 24) continue; const was = lanes.find(l => l[0] === q)?.[1] ?? h.lat, t = q.T[h.i], c = Math.cos(t), s = Math.sin(t), bridge = map.isBridge(q, h.i) && Math.abs(h.s - q.len / 2) < 42;
    for (const sg of [1, -1]) { const R = bridge ? q.half + .22 : railAt(q); if (!bridge && !(q.rail[h.i] & (sg > 0 ? 1 : 2))) continue; const p = was * sg, n = h.lat * sg, inside = p < R; if (inside ? n > R - .5 && n < R + 3 : n < R + .55 && n > R - 3) { const d = inside ? n - R + .5 : R + .55 - n; bounce(c * sg * (inside ? -1 : 1), s * sg * (inside ? -1 : 1), d, 5.4, dt); } }
    if (q.type === 0 && h.dist < RAIL_IN + .62) { const sg = was >= 0 ? 1 : -1; bounce(c * sg, s * sg, RAIL_IN + .62 - h.lat * sg, 5.4, dt); } }
  const hit = world.solid(r.x, r.z, .42); if (hit && r.y < world.ground(r.x, r.z, r.y, S1).y + 3) bounce(hit.nx, hit.nz, hit.d, hit.tree ? 3.5 : 4.5, dt);
  // follow the ground, or leave it over a crest
  const e = .7, sx = Math.sin(r.psi) * e, sz = -Math.cos(r.psi) * e, h0 = world.ground(r.x, r.z, r.y).y, hf = world.ground(r.x + sx, r.z + sz, r.y, S1).y, hb = world.ground(r.x - sx, r.z - sz, r.y, S2).y, inc = clamp((hf - hb) / (2 * e), -1.2, 1.2), climb = inc * r.v;
  if (r.air) { r.up -= 9.8 * dt; r.y += r.up * dt; r.pitch = ease(r.pitch, clamp(Math.atan2(r.up, Math.max(6, r.v)), -.5, .5), dt, 1.6); if (r.y <= h0) { const f = climb - r.up; r.air = false; r.y = h0; r.up = climb; r.bump = Math.min(1.6, r.bump + f * .13); if (f > 2.5) sound.thump(.5); if (f > 13 && playing) crash(); } }
  else { const next = r.y + r.up * dt - 4.9 * dt * dt; if (r.v > 9 && next - h0 > .05 + (g.on ? .04 : .02) * r.v * .3) { r.air = true; r.y = next; } else { if (Math.abs(h0 - r.y) > .2 && !g.on) r.bump = Math.min(1, r.bump + .05); r.y = Math.abs(h0 - r.y) > 2 ? h0 : ease(r.y, h0, dt, g.on ? 45 : 22); r.up = ease(r.up, climb, dt, 20); } r.pitch = ease(r.pitch, Math.atan(inc), dt, g.on ? 14 : 9); }
  if (h0 < -.35 && !r.crash && r.y < .2) { r.v *= Math.exp(-dt * 3); if (h0 < -.9) { r.wet = true; crash(); } }
  r.off = off; r.tuck = ease(r.tuck, clamp((r.v - 45) / 25, 0, 1) * (br > .1 ? 0 : 1), dt, 2.2); r.th = th; r.br = br; r.cut = cut; r.clutch = r.shift ? 1 : r.v < 2 ? .8 : 0;
}
// Slide along or bounce off a wall whose surface points towards (nx, nz)
function bounce(nx, nz, depth, limit) {
  const r = ride; r.x += nx * depth; r.z += nz * depth; let vx = Math.sin(r.psi) * r.v, vz = -Math.cos(r.psi) * r.v; const into = -(vx * nx + vz * nz); if (into <= 0) return; vx += nx * into * 1.22; vz += nz * into * 1.22; const v = Math.hypot(vx, vz); if (v > .3) r.psi = Math.atan2(vx, -vz); r.v = Math.min(v, r.v) * (1 - Math.min(.6, into * .05)); r.a *= .3; if (r.v > 3) { r.scrape = 1; r.bump = Math.min(1.5, r.bump + into * .2); } if (into > limit && playing) crash();
}
function crash() { if (ride.crash) return; ride.crash = .001; sound.thump(); if (navigator.vibrate) try { navigator.vibrate(180); } catch { /* not allowed */ } }
function respawn(text = 'Back on the road') { const r = ride, h = chart.nearest(r.x, r.z), end = h.road.loop ? h.s : clamp(h.s, 30, h.road.len - 30); map.pose(h.road, end, 0, PO); const dir = h.road.type === 3 ? 1 : h.road.type === 0 ? ((r.x - PO.x) * Math.cos(PO.th) + (r.z - PO.z) * Math.sin(PO.th) >= 0 ? 1 : -1) : Math.cos(r.psi - PO.th) >= 0 ? 1 : -1; const jump = h.dist > 300; onRoad(h.road, end, dir); if (h.road.type === 0) { map.pose(h.road, end, 15.7 * dir, PO); r.x = PO.x; r.z = PO.z; } if (jump) arrive(); Object.assign(r, { crash: 0, wet: false, v: 0, vy: 0, a: 0, up: 0, air: false, lean: 0, gear: 1, scrape: 0, bump: 0, pitch: 0 }); r.y = world.ground(r.x, r.z, 1e9).y; for (const c of traffic.cars) if (Math.hypot(c.x - r.x, c.z - r.z) < 32) c.gone = true; first = true; if (chart.dest) reroute(); say(text); }

/* ------------------------------------------------------------------ camera */
const eye = new T.Vector3(), qL = new T.Quaternion(), eu = new T.Euler(0, 0, 0, 'YXZ'), lastP = new T.Vector3(), lastQ = new T.Quaternion(), Z = new T.Vector3(0, 0, 1), sh = { y: 0, p: 0, r: 0, lx: 0 }; let first = true;
const n1 = (t, k) => Math.sin(t * 1.0 + k) * .5 + Math.sin(t * 2.17 + k * 2.3) * .3 + Math.sin(t * 4.31 + k * 1.7) * .2;
function place(dt) {
  const r = ride, w = Math.min(1, r.v / 70), O = world.origin; if (Math.hypot(r.x - O.x, r.z - O.z) > 700 || Math.abs(r.y - O.y) > 200) { const d = world.rebase(r.x, r.y, r.z); lastP.x -= d[0]; lastP.y -= d[1]; lastP.z -= d[2]; } P0.x = r.x - O.x; P0.y = r.y - O.y; P0.z = r.z - O.z;
  const rough = (r.air ? 0 : .16 + r.off * 1.2) * Math.min(1, r.v / 12) + r.scrape * .8, susp = n1(time * 23, 1) * .007 * rough + n1(time * 9, 4) * .005 * w; r.bump = ease(r.bump, 0, dt, 5);
  rider.root.position.set(P0.x, P0.y + susp - Math.abs(Math.sin(r.lean)) * .03, P0.z); eu.set(r.pitch + clamp(r.accel * .0026, -.03, .03) + n1(time * 17, 2) * .002 * rough, -r.psi, -r.lean); rider.root.quaternion.setFromEuler(eu);
  sh.p = ease(sh.p, clamp(-r.accel * .0065, -.035, .06), dt, 5); sh.r = ease(sh.r, r.lean * .34, dt, 6); sh.lx = ease(sh.lx, clamp(r.k * .32, -.2, .2), dt, 3);
  const tank = opt.view === 'tank'; if (tank) eye.set(0, 1.115, -.235); else eye.set(-r.lean * .05 + n1(time * 2.1, 3) * .004, 1.47 - r.tuck * .1 + n1(time * 31, 5) * .0028 * rough, +.33 - r.tuck * .1 - r.accel * .0045); eye.applyQuaternion(rider.root.quaternion).add(rider.root.position); camera.position.copy(eye);
  const j = .0016 * w + .004 * rough + r.bump * .03; const roll = tank ? r.lean : sh.r; eu.set((tank ? -.02 : -.2 + r.tuck * .04) + r.pitch * .8 + sh.p + n1(time * 27, 7) * j + n1(time * 1.3, 9) * .004, -r.psi - sh.lx + n1(time * 19, 8) * j * .6 + n1(time * .9, 6) * .006, -roll + n1(time * 11, 2) * j);
  if (r.crash) { const u = Math.min(1, r.crash / 1.1); camera.position.y -= u * .75; camera.position.x += Math.sin(u * 4) * .3; eu.z += u * 1.5; eu.x += Math.sin(u * 9) * .25 * (1 - u); } camera.quaternion.setFromEuler(eu);
  const land = camera.aspect > 1; camera.fov = ease(camera.fov, (land ? 66 : 82) + w * 7, dt || 1, 3); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  // where the camera was one shutter opening ago
  const shutter = opt.sky === 'night' ? .013 : .0105; prev.copy(camera); if (!first && dt > 0) { const k = Math.min(1, shutter / dt); prev.position.copy(camera.position).addScaledVector(lastP.sub(camera.position), k); prev.quaternion.copy(camera.quaternion).slerp(lastQ, k); if (k >= 1 || shutter > dt) { prev.position.copy(camera.position).addScaledVector(lastP, shutter / dt); } } prev.updateMatrixWorld(); prev.matrixWorldInverse.copy(prev.matrixWorld).invert(); lastP.copy(camera.position); lastQ.copy(camera.quaternion); first = false;
  env.follow(camera, r.psi); const f = new T.Vector3(0, -.045, -1).normalize().applyQuaternion(qL.setFromEuler(eu.set(r.pitch, -r.psi - r.bar * .3, 0))); G.uBeamDir.value.copy(f); G.uBeamPos.value.copy(rider.root.position).addScaledVector(f, .9); G.uBeamPos.value.y += .82;
  if (spot.visible) { spot.position.copy(G.uBeamPos.value).addScaledVector(f, .4); spot.target.position.copy(spot.position).addScaledVector(f, 20); spot.intensity = 170; const g = world.surf; let on = 0, d = 99; if (g.road && g.road.lit[g.i]) { const q = g.road, a = Math.round((g.s - 18) / 36) * 36 + 18; d = Math.abs(a - g.s); on = 1; map.pose(q, a, q.type === 0 ? 2.8 * Math.sign(g.lat) : q.half - .4, PO); } else if (g.kind === 'street') { const n = g.node, u = Math.round(g.u / PITCH), v = Math.round((g.v - 43) / PITCH) * PITCH + 43, U = u * PITCH + 2.8; d = Math.hypot(g.u - U, g.v - v); on = .7; PO.x = n.x + U * n.cos - v * n.sin; PO.z = n.z + U * n.sin + v * n.cos; } if (on) lampLight.position.set(PO.x - O.x, r.y - O.y + (g.road?.type === 0 ? 10.4 : 7.4), PO.z - O.z); lampLight.intensity = 210 * on * (1 - T.MathUtils.smoothstep(d, 12, 18)); }
}

/* ------------------------------------------------- mirror image for wet road */
const mCam = new T.PerspectiveCamera(); mCam.layers.set(1); let mRT; const pl = new T.Plane(), cp = new T.Vector4(), qv = new T.Vector4();
function reflect() {
  const N = new T.Vector3(0, 1, 0), t = ride.psi, O = world.origin, X = ride.x + Math.sin(t) * 14, Z = ride.z - Math.cos(t) * 14, h = world.ground(X, Z, ride.y, S1).y, sl = clamp((h - ride.y) / 14, -.2, .2); N.set(-Math.sin(t) * sl, 1, Math.cos(t) * sl).normalize(); const R = new T.Vector3(ride.x - O.x, ride.y - O.y, ride.z - O.z), C = camera.position; const view = R.clone().sub(C).reflect(N).negate().add(R); const look = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(C); const tg = R.clone().sub(look).reflect(N).negate().add(R);
  mCam.position.copy(view); mCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(N); mCam.lookAt(tg); mCam.near = camera.near; mCam.far = camera.far; mCam.updateMatrixWorld(); mCam.projectionMatrix.copy(camera.projectionMatrix); mirror.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
  pl.setFromNormalAndCoplanarPoint(N, R).applyMatrix4(mCam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant + .3); const e = mCam.projectionMatrix.elements; qv.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(qv)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; mCam.projectionMatrixInverse.copy(mCam.projectionMatrix).invert();
  rain.visible = false; mirror.tRef.value = null; renderer.setRenderTarget(mRT); renderer.clear(); renderer.render(scene, mCam); mirror.tRef.value = mRT.texture; rain.visible = opt.rain;
}

/* -------------------------------------------------------------------- frame */
let scale = 1, slow = 0, fast = 0, last = 0, dashT = 0, frames = 0;
function resize() { const w = innerWidth, h = innerHeight, q = GFX[opt.gfx], px = Math.min(devicePixelRatio || 1, q.px) * scale; renderer.setSize(w * px | 0, h * px | 0, false); post.size(Math.max(2, w * px | 0), Math.max(2, h * px | 0), q.msaa); camera.aspect = w / h; mRT?.dispose(); mRT = q.refl ? new T.WebGLRenderTarget(Math.max(2, w * px * q.refl | 0), Math.max(2, h * px * q.refl | 0), { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }) : null; first = true; }
function step(dt) {
  time += dt; const r = ride; if (!paused) { physics(dt); if (r.crash) { r.crash += dt; r.v *= Math.exp(-dt * 2.6); if (r.crash > 2.1) respawn(); } }
  wet = ease(wet, wetTarget, dt, .8); G.uWet.value = wet; G.uTime.value = time % 1000; G.uAir.value.w = time % 1000; world.update(r.x, r.z, coarse ? 3 : 4); world.spin(time); const hit = traffic.update(dt, r, env.preset, wet); if (hit && playing && !r.crash) { r.v = Math.max(0, r.v * .35 + hit.v * Math.cos(hit.th - r.psi) * .3); r.bump = 1; crash(); }
  place(dt); rider.update({ v: r.v, lean: r.lean, steer: r.bar, accel: r.accel, brake: r.br || 0, throttle: r.th || 0, clutch: r.clutch || 0, rpm: r.rpm, tuck: r.tuck, dt });
  if (rain.visible) { const u = rain.material.uniforms, t = r.psi; u.uVel.value.set(-Math.sin(t) * r.v, -9, Math.cos(t) * r.v); u.uOff.value.addScaledVector(u.uVel.value, -dt).add(new T.Vector3(Math.sin(t) * r.v * dt, 0, -Math.cos(t) * r.v * dt)); u.uOff.value.set(u.uOff.value.x + Math.sin(t) * r.v * dt, u.uOff.value.y % 14, u.uOff.value.z - Math.cos(t) * r.v * dt); u.uOff.value.x %= 26; u.uOff.value.z %= 26; }
  if ((dashT -= dt) < 0) { dashT = .07; const d = new Date(); rider.drawDash({ kmh: r.v * 3.6, rpm: r.rpm, gear: r.v < .3 && !r.th ? 'N' : r.gear, km: r.km, clock: `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, high: opt.sky === 'night', limiter: r.rpm > 13200 }); $('kmh').textContent = Math.round(r.v * 3.6); $('dist').textContent = r.km.toFixed(1); }
  if (playing) { chart.small(dt, r); guide(dt); }
  sound.update({ rpm: r.rpm, throttle: r.th || 0, v: r.v, wet, close: traffic.close, scrape: r.scrape, cut: r.cut });
}
function draw() {
  renderer.info.reset(); const U = post.U; U.time.value = time % 61; U.rain.value = opt.rain ? 1 : 0; U.speed.value = Math.min(1, ride.v / 55); U.fade.value = Math.max(ride.crash ? T.MathUtils.smoothstep(ride.crash, 1.3, 2) : 0, veil); rider.dash.material.emissiveIntensity = opt.sky === 'night' ? .22 : .62;
  if (mirror.uRef.value && mRT) reflect(); post.render(scene, camera, prev, env.preset);
}
let veil = 1, veilTo = 0;
function loop(t) {
  requestAnimationFrame(loop); if (!ready || document.hidden) { last = t; return; } const raw = (t - last) / 1000; last = t; const dt = clamp(raw, .001, .05); veil = ease(veil, veilTo, dt, 5); if (!paused) step(dt); draw(); frames++;
  // keep it smooth: trade resolution for frame rate
  if (frames > 60 && raw < .25) { slow = raw > 1 / 42 ? slow + 1 : Math.max(0, slow - 2); fast = raw < 1 / 57 ? fast + 1 : 0; if (slow > 24 && scale > .55) { scale = Math.max(.55, scale * .86); slow = fast = 0; resize(); } else if (fast > 900 && scale < 1) { scale = Math.min(1, scale * 1.1); fast = 0; resize(); } }
}

/* ---------------------------------------------------------------------- UI */
// where am I, and is the route still right?
let guideT = 0, saveT = 5, here = null; function reroute() { const km = chart.guide(ride, chart.dest); $('goal').hidden = !chart.dest; if (chart.dest) $('goal').textContent = `${km ? km.toFixed(1) : (Math.hypot(chart.dest.x - ride.x, chart.dest.z - ride.z) / 1000).toFixed(1)} km to ${chart.dest.name || 'your marker'}`; return km; }
function guide(dt) {
  if ((saveT -= dt) < 0) { saveT = 6; opt.pos = { x: +ride.x.toFixed(1), z: +ride.z.toFixed(1), psi: +ride.psi.toFixed(3) }; save(); } if ((guideT -= dt) > 0) return; guideT = 1.5; const n = map.places.find(n => Math.hypot(n.x - ride.x, n.z - ride.z) < n.H * 1.2) || null; if (n !== here) { here = n; if (n && !ride.crash) say(n.name); }
  if (chart.dest) { if (Math.hypot(chart.dest.x - ride.x, chart.dest.z - ride.z) < (chart.dest.name ? 130 : 45)) { say(`You have arrived${chart.dest.name ? ' in ' + chart.dest.name : ''}`); chart.guide(ride, null); $('goal').hidden = true; } else reroute(); }
}
let picked = null; function showPick(p) { picked = p; $('pick').hidden = false; $('where').textContent = p.name || 'Marked point'; $('far').textContent = `${(Math.hypot(p.x - ride.x, p.z - ride.z) / 1000).toFixed(1)} km away`; }
function chartOpen(open) { if (!playing || !ready) return; mapOpen = open; $('atlas').hidden = !open; $('menu').hidden = true; paused = open; input.release(); document.body.classList.toggle('paused', open); sound.pause(open); if (open) { $('pick').hidden = true; $('clear').hidden = !chart.dest; chart.open(ride); $('shut').focus({ preventScroll: true }); } }
async function travel(h) { chartOpen(false); veilTo = 1; say('On the way'); await new Promise(r => setTimeout(r, 500)); ready = false; const dir = h.road.type === 3 || Math.random() < .5 ? 1 : -1; onRoad(h.road, h.road.loop ? h.s : clamp(h.s, 40, h.road.len - 40), dir); await new Promise(r => setTimeout(r, 30)); arrive(); if (chart.dest) reroute(); ready = true; veilTo = 0; }
let sayT; function say(t) { $('say').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 2200); }
const save = () => { try { localStorage.setItem('hard-shoulder', JSON.stringify(opt)); } catch { /* private mode */ } };
const APPLY = {
  sky: () => change(), rain: () => change(), traffic: () => { traffic.density = opt.traffic; }, view: () => { first = true; }, gfx: () => { scale = 1; world.setGfx(opt.gfx); world.fill(ride.x, ride.z); mirror.uRef.value = opt.rain && GFX[opt.gfx].refl ? 1 : 0; resize(); }, sound: () => sound.toggle(opt.sound),
  steer: async () => { input.mode = opt.steer; if (opt.steer === 'tilt' && !await input.enableTilt()) { opt.steer = input.mode = 'touch'; sync(); say('Tilt is not available here'); } document.body.dataset.steer = opt.steer; } };
async function change() { if (!rider) return; if (!paused) rider.tap = 1.5; veilTo = 1; await new Promise(r => setTimeout(r, paused ? 0 : 480)); await mood(); veilTo = 0; if (paused) { veil = 0; step(.001); } }
function sync() { for (const f of document.querySelectorAll('[data-opt]')) for (const b of f.querySelectorAll('button')) b.setAttribute('aria-pressed', String(opt[f.dataset.opt]) === b.value); }
document.addEventListener('click', e => { const b = e.target.closest('[data-opt] button'); if (!b) return; const k = b.closest('[data-opt]').dataset.opt; const v = b.value === 'true' ? true : b.value === 'false' ? false : isNaN(+b.value) ? b.value : +b.value; if (opt[k] === v) return; opt[k] = v; save(); sync(); if (ready) APPLY[k]?.(); });
function menu(open) { if (!playing) return; if (mapOpen) chartOpen(false); paused = open; input.release(); $('menu').hidden = !open; document.body.classList.toggle('paused', open); sound.pause(open); if (open) $('resume').focus({ preventScroll: true }); else canvas.focus?.(); }
function start() { if (!ready || playing) return; playing = true; document.body.classList.add('playing'); $('title').hidden = true; ride.km = 0; sound.on = opt.sound; sound.start(); if (coarse) { const d = document.documentElement; (d.requestFullscreen?.() || Promise.reject()).then(() => screen.orientation?.lock?.('landscape')).catch(() => 0); say(innerHeight > innerWidth ? 'Turn your phone sideways for the full view' : 'Left thumb steers, right thumb rides'); } else say('W A S D or arrow keys'); if (opt.steer === 'tilt') APPLY.steer(); }
$('go').onclick = start; $('open').onclick = () => menu(true); $('resume').onclick = () => menu(false); $('reset').onclick = () => { respawn(); menu(false); };
$('mini').onclick = $('tomap').onclick = () => chartOpen(true); $('shut').onclick = () => chartOpen(false); $('nearer').onclick = () => chart.zoom(1.6); $('further').onclick = () => chart.zoom(1 / 1.6); $('clear').onclick = () => { chart.guide(ride, null); $('goal').hidden = $('clear').hidden = true; chart.draw(); };
$('route').onclick = () => { if (!picked) return; chart.dest = picked; const km = reroute(); chartOpen(false); say(km ? `Follow the blue line, ${km.toFixed(1)} km` : 'No road leads there'); }; $('jump').onclick = () => picked && travel(picked.h);
Object.assign(input.actions, { Escape: () => mapOpen ? chartOpen(false) : menu(!paused), KeyP: () => menu(!paused), KeyR: () => { opt.rain = !opt.rain; save(); sync(); change(); }, KeyT: () => { const a = ['overcast', 'sunset', 'night']; opt.sky = a[(a.indexOf(opt.sky) + 1) % 3]; save(); sync(); change(); }, KeyC: () => { opt.view = opt.view === 'tank' ? 'helmet' : 'tank'; first = true; save(); sync(); }, KeyM: () => chartOpen(!mapOpen), KeyN: () => { opt.sound = !opt.sound; save(); sync(); sound.toggle(opt.sound); } });
addEventListener('resize', () => { if (ready) resize(); if (mapOpen) chart.draw(); }); document.addEventListener('visibilitychange', () => { sound.pause(document.hidden || paused); if (document.hidden && playing) menu(true); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; $('title').hidden = false; document.body.classList.remove('playing'); $('go').hidden = true; fail('The graphics driver stopped. Reload the page to ride again.'); });
document.body.dataset.steer = opt.steer; sync();

const game = window.game = { ride, opt, mood, step, draw, post, get world() { return world; }, get map() { return map; }, get chart() { return chart; }, arrive, onRoad, respawn, travel, reroute, get playing() { return playing; }, set playing(v) { playing = v; }, get traffic() { return traffic; }, get rider() { return rider; }, get env() { return env; }, camera, prev, renderer, start, menu, resize, set ready(v) { ready = v; }, get ready() { return ready; }, T, setVeil: v => { veil = veilTo = v; } };
window.claude?.hot?.snapshot?.(() => ({ x: ride.x, z: ride.z, psi: ride.psi, km: ride.km }));
const was = window.claude?.hot?.data; if (isFinite(was?.z)) { opt.pos = was; ride.km = was.km; }
load().then(() => { traffic.density = opt.traffic; step(.016); if (!params.has('manual')) { ready = true; requestAnimationFrame(loop); } else { veil = veilTo = 0; } $('bar').hidden = true; $('status').textContent = ''; $('go').hidden = false; $('go').focus({ preventScroll: true }); game.loaded = true; }).catch(e => { console.error(e); fail('Some of the game files did not load. Check your connection and reload the page.'); });
