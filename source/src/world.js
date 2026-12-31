// The board, its light and the camera that follows the signal.
import * as THREE from 'three';
import { BOARD, STOPS, PATH, PATH_LENGTH, STOP_DIST } from './layout.js';
import { Batches, Print, chamferBox, gullPin, ribbon, glowPoints, offsetLine } from './kit.js';
import { layBoard } from './board.js';
import { BUILD, CLEAR } from './stations.js';
import { Lens } from './fx.js';

const DEG = Math.PI / 180;
const breathe = () => new Promise((r) => setTimeout(r));

// One shot per page section: where to look, from which side, how high, how far,
// how strong the blur is, and which stop the signal has reached.
const at = (i, dy = 1, dx = 0, dz = 0) => new THREE.Vector3(STOPS[i].x + dx, dy, STOPS[i].z + dz);
const SHOTS = [
  { look: at(0, 0.4, 0, 0), az: 32, el: 33, dist: 29, blur: 1.0, reach: 0 },
  { look: at(1, 0, 2), az: -24, el: 41, dist: 34, blur: 0.9, reach: 1 },
  { look: at(2, 1), az: 30, el: 28, dist: 28, blur: 0.9, reach: 2 },
  { look: at(3, 2.2), az: 30, el: 24, dist: 32, blur: 0.85, reach: 3 },
  { look: at(4, 3.4), az: -26, el: 20, dist: 28, blur: 0.9, reach: 4 },
  { look: at(5, 5.6), az: -30, el: 17, dist: 32, blur: 0.8, reach: 5 },
  { look: at(6, 3.8, 0, 0), az: 20, el: 23, dist: 39, blur: 0.7, reach: 6 },
  { look: at(7, 0.8, 0, -0.6), az: -18, el: 44, dist: 38, blur: 0.8, reach: 7 },
  { look: at(8, 3.8), az: 28, el: 24, dist: 38, blur: 0.7, reach: 8 },
  { look: new THREE.Vector3(-4, 0, -14), az: 8, el: 56, dist: 112, blur: 0.25, reach: 8.6, wide: 1 },
  { look: new THREE.Vector3(-2, 0, -17), az: -14, el: 47, dist: 118, blur: 0.3, reach: 9, wide: 1 },
  { look: at(9, 0.4, 0, -3), az: 27, el: 25, dist: 27, blur: 1.0, reach: 9 },
];

const TIERS = [
  { dpr: 1.6, samples: 4, taps: 34, shadow: 2048 },
  { dpr: 1.25, samples: 4, taps: 26, shadow: 2048 },
  { dpr: 1, samples: 2, taps: 20, shadow: 1024 },
  { dpr: 0.8, samples: 0, taps: 0, shadow: 1024 },
];

export async function createWorld(canvas, opts) {
  const renderer = new THREE.WebGLRenderer({ canvas, context: opts.gl });
  // Asking for error logs makes the page wait for every shader to finish compiling.
  renderer.debug.checkShaderErrors = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.info.autoReset = false;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 2, 420);
  const lens = new Lens(renderer);
  const signal = new THREE.Color('#ffe7a3');
  const sunDir = new THREE.Vector3(-0.68, 0.62, 0.3).normalize();
  const maskLin = new THREE.Color();

  const gold = new THREE.MeshStandardMaterial({ color: '#ffc063', metalness: 1, roughness: 0.24 });
  const mats = {
    gold,
    steel: new THREE.MeshStandardMaterial({ color: '#f1efea', metalness: 0.85, roughness: 0.2 }),
    dark: new THREE.MeshStandardMaterial({ color: '#3c3a40', metalness: 1, roughness: 0.22 }),
    alu: new THREE.MeshStandardMaterial({ color: '#d4d6da', metalness: 0.72, roughness: 0.4 }),
    epoxy: new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.5 }),
    dimple: new THREE.MeshStandardMaterial({ color: '#26262a', roughness: 0.25 }),
    led: new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.42 }),
    ceramic: new THREE.MeshStandardMaterial({ color: '#b98d5e', roughness: 0.6 }),
    die: new THREE.MeshStandardMaterial({ color: '#53535c', metalness: 1, roughness: 0.16 }),
  };
  const board = new THREE.MeshPhysicalMaterial({ roughness: 0.46, specularIntensity: 0.4 });
  const copper = new THREE.MeshPhysicalMaterial({ roughness: 0.38, specularIntensity: 0.6 });
  const ink = new THREE.MeshStandardMaterial({ roughness: 0.7 });

  const batch = new Batches();
  const box = chamferBox(0.08);
  const flat = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const ring = new THREE.LatheGeometry([[0.13, 0], [0.33, 0], [0.33, -0.05]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 14);
  batch.def('trace', new THREE.BoxGeometry(1, 0.07, 1).translate(0, 0.005, 0), copper, { cast: false });
  batch.def('joint', new THREE.CylinderGeometry(0.5, 0.5, 0.07, 10).translate(0, 0.005, 0), copper, { cast: false });
  batch.def('via', ring, gold, { cast: false });
  batch.def('pad', flat, gold);
  batch.def('padlight', flat, mats.led);
  batch.def('finger', box, gold);
  batch.def('ink', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ink, { cast: false });
  batch.def('hole', new THREE.LatheGeometry([[1.5, -0.02], [2.6, 0.04], [2.6, 0]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 40), gold, { cast: false });
  batch.def('epoxy', box, mats.epoxy);
  batch.def('resistor', box, mats.epoxy);
  batch.def('ceramic', box, mats.ceramic);
  batch.def('ferrite', chamferBox(0.12), new THREE.MeshStandardMaterial({ color: '#4c4c50', roughness: 0.62, metalness: 0.3 }));
  batch.def('foot', box, mats.epoxy);
  batch.def('can', new THREE.LatheGeometry([[0, 0], [1, 0], [1, 0.12], [0.93, 0.17], [1, 0.22], [1, 0.95], [0.92, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 28), mats.alu);
  batch.def('crystal', new THREE.CapsuleGeometry(0.62, 1.7, 4, 14).rotateZ(Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.45, 0), mats.steel);
  batch.def('tin', flat, new THREE.MeshStandardMaterial({ color: '#dddde2', metalness: 1, roughness: 0.34 }));
  batch.def('pin', gullPin(), mats.steel);
  batch.def('goldpin', gullPin(), gold);
  batch.def('led', box, mats.led);
  batch.def('alu', flat, mats.alu);

  const silk = new Print(2048);
  const etch = new Print(2048);
  const wide = matchMedia('(min-width: 800px)');

  // A wide photo of the finished board, shown by the camera component.
  const photo = new THREE.WebGLRenderTarget(1536, 512, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const head = new THREE.Vector3();
  const look = new THREE.Vector3();
  const ctx = {
    scene, batch, silk, etch, mats, signal, sunDir, maskLin, photo,
    pageText: opts.pageText, state: opts.state, onPi: opts.onPi,
    all: false,
    near: (x, z) => ctx.all || Math.hypot(look.x - x, look.z - z) < 34,
  };

  // The laminate, with a visible edge.
  const bw = BOARD.x1 - BOARD.x0;
  const bd = BOARD.z1 - BOARD.z0;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.6, bd), [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? board : new THREE.MeshStandardMaterial({ color: '#c9b27a', roughness: 0.8 }))));
  slab.position.set((BOARD.x0 + BOARD.x1) / 2, -0.8, (BOARD.z0 + BOARD.z1) / 2);
  slab.receiveShadow = true;
  scene.add(slab);

  await breathe();
  const updates = [];
  for (const s of STOPS) {
    updates.push(BUILD[s.id](ctx, s));
    await breathe();
  }
  layBoard(batch, silk, etch, STOPS.map((s) => ({
    x: s.id === 'honelm' ? s.x + 2 : s.x, z: s.id === 'gigapixelcam' ? s.z + 1.6 : s.id === 'pi-cpu-gpu' ? s.z - 1 : s.id === 'contact' ? BOARD.z1 - 4 : s.z, w: CLEAR[s.id][0], d: CLEAR[s.id][1],
  })));
  await breathe();
  batch.build(scene);
  scene.add(silk.mesh(ink.clone()));
  const inkPrint = scene.children[scene.children.length - 1].material;
  scene.add(etch.mesh(new THREE.MeshStandardMaterial({ color: '#c9cbd0', roughness: 0.6, opacity: 0.86 })));

  // The signal line: bare gold that lights up behind the pulse.
  const uHead = { value: 0 };
  const uSignal = { value: signal };
  const lineMat = gold.clone();
  lineMat.onBeforeCompile = (s) => {
    s.uniforms.uHead = uHead;
    s.uniforms.uSignal = uSignal;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float dist; varying float vDist;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDist = dist;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHead; uniform vec3 uSignal; varying float vDist;')
      .replace('#include <emissivemap_fragment>', `float behind = uHead - vDist; float lit = step(0., behind);
        totalEmissiveRadiance += uSignal * lit * (.34 + 3.4 * exp(-max(behind, 0.) * .32));`);
  };
  for (const [w, off] of [[0.62, 0], [0.16, 0.72], [0.16, -0.72]]) {
    const line = new THREE.Mesh(ribbon(off ? offsetLine(PATH, off) : PATH, w, 0.062), lineMat);
    line.receiveShadow = true;
    scene.add(line);
  }
  const spark = glowPoints(1, signal, 1.5);
  spark.geometry.attributes.power.array[0] = 0.9;
  scene.add(spark);
  const lamp = new THREE.PointLight(signal, 90, 16, 1.8);
  scene.add(lamp);

  const sun = new THREE.DirectionalLight('#fff3df', 3.3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  // Studio light boxes, reflected by all the metal.
  const studio = new THREE.Scene();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.MeshBasicMaterial({ color: '#85878d', side: THREE.BackSide }));
  const floor = new THREE.Mesh(new THREE.CircleGeometry(50, 32).rotateX(-Math.PI / 2).translate(0, -6, 0), new THREE.MeshBasicMaterial());
  studio.add(shell, floor);
  for (const [w, h, x, y, z, v] of [[34, 18, -22, 26, -24, 9], [14, 30, 34, 16, -6, 3.4], [44, 8, 0, 30, 24, 2.4], [10, 22, -36, 12, 16, 4], [70, 13, 0, 9, -42, 2.6]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * 0.98, v * 0.94), side: THREE.DoubleSide }));
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    studio.add(p);
  }
  await breathe();
  const pmrem = new THREE.PMREMGenerator(renderer);
  let env;
  const setMask = ({ field, mask, trace, silk: s }) => {
    lens.final.uniforms.uField.value.setStyle(field, THREE.LinearSRGBColorSpace);
    maskLin.set(mask);
    board.color.set(mask);
    copper.color.set(trace);
    ink.color.set(s);
    inkPrint.color.set(s);
    floor.material.color.set(mask).multiplyScalar(0.55);
    env?.dispose();
    env = pmrem.fromScene(studio, 0.02, 1, 120);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.62;
  };
  setMask(opts.mask);

  let tier = opts.tier;
  let W = 1;
  let H = 1;
  const applyTier = () => {
    const q = TIERS[tier];
    const dpr = Math.min(devicePixelRatio || 1, q.dpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    lens.setSize(W, H, dpr, q.samples, q.taps);
    if (sun.shadow.mapSize.x !== q.shadow) {
      sun.shadow.mapSize.set(q.shadow, q.shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  };
  const resize = () => {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    cam.aspect = W / H;
    applyTier();
  };
  resize();

  const headAt = (reach) => {
    const i = Math.min(Math.floor(reach), STOP_DIST.length - 1);
    const j = Math.min(i + 1, STOP_DIST.length - 1);
    return STOP_DIST[i] + (STOP_DIST[j] - STOP_DIST[i]) * (reach - i);
  };
  const pointOn = (d, out) => {
    let left = d;
    for (let i = 1; i < PATH.length; i++) {
      const [ax, az] = PATH[i - 1];
      const [bx, bz] = PATH[i];
      const l = Math.hypot(bx - ax, bz - az);
      if (left <= l || i === PATH.length - 1) { const k = Math.min(1, left / l); return out.set(ax + (bx - ax) * k, 0.3, az + (bz - az) * k); }
      left -= l;
    }
    return out;
  };

  const mix = (a, b, t) => a + (b - a) * t;
  // view.p: section number, whole at rest. view.d: slow drift while a section is held.
  const frame = (time, view) => {
    const i = Math.max(0, Math.min(SHOTS.length - 1, Math.floor(view.p)));
    const a = SHOTS[i];
    const b = SHOTS[Math.min(i + 1, SHOTS.length - 1)];
    const f = view.p - i;
    const k = f * f * f * (f * (f * 6 - 15) + 10);
    const lift = Math.sin(Math.PI * k);
    const phone = !wide.matches;
    const fit = phone ? Math.max(1.12, Math.min(1.95, 0.9 / cam.aspect)) : Math.max(1, 1.45 / cam.aspect);
    look.lerpVectors(a.look, b.look, k);
    const far = Math.min(a.look.distanceTo(b.look), 60);
    const az = (mix(a.az, b.az, k) + view.d * 7 + view.px * 3.5) * DEG;
    const el = (mix(a.el, b.el, k) + lift * 9 - view.py * 2.4) * DEG;
    const dist = mix(a.dist, b.dist, k) * fit * 1.55 + lift * far * 0.42;
    cam.fov = 21;
    cam.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, Math.max(1.5, look.y + Math.sin(el) * dist), look.z + Math.cos(az) * Math.cos(el) * dist);
    cam.lookAt(look);
    const sx = phone || view.center ? 0 : 0.215 * (1 - mix(a.wide || 0, b.wide || 0, k) * 0.35);
    const sy = phone ? 0.2 : i === 0 && !phone ? 0.06 * (1 - k) : 0;
    cam.near = Math.max(1, dist * 0.18);
    cam.far = dist * 3.2 + 60;
    cam.setViewOffset(W, H, -sx * W, sy * H, W, H);

    const focus = cam.position.distanceTo(look);
    lens.u.uFocus.value = focus;
    lens.u.uAperture.value = mix(a.blur, b.blur, k) * 2.6;
    const w = mix(a.wide || 0, b.wide || 0, k);
    lens.final.uniforms.uFog.value.set(focus * mix(1.12, 1.25, w), focus * mix(2.15, 1.9, w));
    lens.final.uniforms.uTime.value = time;

    const reach = mix(a.reach, b.reach, k);
    uHead.value = i >= 9 ? PATH_LENGTH : headAt(reach) + (reach === 0 ? 4 + ((time * 9) % 26) : 0);
    if (i === 8) uHead.value = mix(headAt(8), PATH_LENGTH, k);
    pointOn(Math.min(uHead.value, PATH_LENGTH), head);
    lamp.position.copy(head).setY(1.6);
    lamp.intensity = 90 * (0.85 + 0.15 * Math.sin(time * 7));
    spark.position.copy(head);

    STOPS.forEach((s, n) => {
      const shot = n === 9 ? 11 : n;
      const near = Math.abs(view.p - shot);
      const all = view.p > 8.4 && view.p < 11;
      ctx.all = all;
      if (near < 1.15 || all) updates[n](time, all ? 1 : Math.max(0, Math.min(1, view.p > shot ? 1 - (view.p - shot - 0.75) * 3 : 1 - (near - 0.12) * 1.9)));
    });

    const r = mix(24, 86, w) + lift * 16;
    sun.target.position.copy(look).setY(0);
    sun.position.copy(sun.target.position).addScaledVector(sunDir, 120);
    const sc = sun.shadow.camera;
    if (Math.abs(sc.right - r) > 0.5) { sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = 10; sc.far = 260; sc.updateProjectionMatrix(); }
    lens.final.uniforms.uFade.value = view.fade;
    renderer.info.reset();
    lens.render(scene, cam);
  };

  // Take the photo of the board, then warm up every shader before the first frame.
  const shotCam = new THREE.PerspectiveCamera(24, 3, 5, 300);
  shotCam.position.set(30, 44, 62);
  shotCam.lookAt(0, 0, -6);
  sun.position.copy(sunDir).multiplyScalar(120);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 260 });
  sun.shadow.camera.updateProjectionMatrix();
  ctx.all = true;
  for (let i = 0; i < 40; i++) {
    updates.forEach((u) => u(2 + i * 0.05, 1));
    if (i % 4 === 3) await breathe();
  }
  const raw = new THREE.WebGLRenderTarget(1536, 512, { type: THREE.HalfFloatType, samples: 4 });
  renderer.setRenderTarget(raw);
  await renderer.compileAsync(scene, shotCam);
  await lens.warm();
  await breathe();
  scene.traverse((o) => { if (o.userData.off !== undefined) o.visible = false; });
  scene.background = maskLin.clone();
  uHead.value = PATH_LENGTH;
  renderer.setRenderTarget(raw);
  renderer.render(scene, shotCam);
  lens.clean(raw, photo);
  raw.dispose();
  await breathe();
  scene.background = null;
  renderer.setClearColor(maskLin, 1);

  return {
    frame, resize, setMask,
    slower() { if (tier < TIERS.length - 1) { tier++; applyTier(); return true; } return false; },
    get tier() { return tier; },
    info: renderer.info,
  };
}
