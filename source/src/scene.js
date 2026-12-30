import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, InstancedBufferGeometry,
  ShaderMaterial, DataTexture, RGBAFormat, FloatType, NearestFilter, Color, Vector2, Vector3, Matrix4, Raycaster,
} from 'three';
import { FORMS, COLS, ROWS, COUNT, LIGHT_DIR, bake } from './forms.js';

const vertex = /* glsl */ `
precision highp float;
precision highp sampler2D;
uniform sampler2D uPos, uLook, uOpen;
uniform int uFrom, uTo;
uniform float uMix, uIntro, uTime, uWave, uStill;
uniform vec3 uRayO, uRayD;
uniform float uTouch, uShock;
uniform vec3 uShockO, uShockD;
varying vec3 vN, vNLocal, vCube, vOpen, vWorld;
varying vec4 vLook;
varying float vAo, vDepth, vLift;

float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
mat3 turn(vec3 k, float a) {
  float s = sin(a), c = cos(a), t = 1. - c;
  return mat3(t*k.x*k.x+c, t*k.x*k.y+s*k.z, t*k.x*k.z-s*k.y,
              t*k.x*k.y-s*k.z, t*k.y*k.y+c, t*k.y*k.z+s*k.x,
              t*k.x*k.z+s*k.y, t*k.y*k.z-s*k.x, t*k.z*k.z+c);
}
void main() {
  int id = gl_InstanceID;
  ivec2 at = ivec2(id % ${COLS}, id / ${COLS});
  ivec2 a = at + ivec2(0, uFrom * ${ROWS});
  ivec2 b = at + ivec2(0, uTo * ${ROWS});
  vec4 A = texelFetch(uPos, a, 0), B = texelFetch(uPos, b, 0);

  float n = float(id);
  float h = hash(n + 1.), h2 = hash(n + 9.7), h3 = hash(n + 23.1);
  vec3 dir = normalize(vec3(h, h2, h3) - .5 + 1e-3);

  // Staggered flight: each cube leaves a little after the one above it.
  float wait = mix(n / ${COUNT}., h, .45) * .5;
  float t = uStill > .5 ? uMix : smoothstep(wait, wait + .5, uMix);
  float air = sin(3.14159 * t) * (1. - uStill);
  vec3 p = mix(A.xyz, B.xyz, t);
  float size = mix(A.w, B.w, t) * (1. - .3 * air);
  p += dir * air * (3. + 9. * h2);
  float swirl = air * (.35 + .5 * h);
  p.xz = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl)) * p.xz;
  float spin = air * (2. + 5. * h3);

  // First load: the pieces fly in and lock together.
  float inWait = mix(n / ${COUNT}., h2, .35) * .6;
  float e = 1. - pow(1. - clamp((uIntro - inWait) / .4, 0., 1.), 3.);
  p += dir * (1. - e) * (18. + 26. * h);
  size *= e;
  spin += (1. - e) * 5. * h3;

  // The project list sits on a slow swell.
  p.y += uWave * (sin(p.x * .07 + uTime * .5) * 1.9 + sin(p.z * .1 - uTime * .38 + p.x * .03) * 1.7);

  // The pointer pushes cubes away from the line of sight.
  vec3 v = p - uRayO;
  vec3 perp = v - uRayD * dot(v, uRayD);
  float d = length(perp);
  float push = smoothstep(7.5, 0., d) * uTouch;
  p += (perp / max(d, .4)) * push * (2.6 + 2.5 * h) - uRayD * push * (1. + 3. * h2);
  spin += push * (1.2 + h3);

  // A click sends a ring through the model.
  vec3 sv = p - uShockO;
  vec3 sp = sv - uShockD * dot(sv, uShockD);
  float sd = length(sp);
  float ring = exp(-pow((sd - uShock * 46.) / 4.5, 2.)) * (1. - uShock) * step(.001, uShock);
  p += (sp / max(sd, .5)) * ring * 3.5 + dir * ring * 5.5 * h;
  spin += ring * 2.6 * h2;
  vLift = max(push, ring);

  mat3 R = turn(dir, spin);
  vec4 world = modelMatrix * vec4(p + R * position * size, 1.);
  vec4 view = viewMatrix * world;
  gl_Position = projectionMatrix * view;

  vCube = position * 2.;
  vNLocal = normal;
  vN = mat3(modelMatrix) * R * normal;
  vLook = mix(texelFetch(uLook, a, 0), texelFetch(uLook, b, 0), t);
  vec4 o = mix(texelFetch(uOpen, a, 0), texelFetch(uOpen, b, 0), t);
  float loose = clamp(max(air, max(push, ring)) * 1.4 + (1. - e), 0., 1.);
  vOpen = o.xyz * (1. - loose);
  vAo = mix(o.w, .85, loose);
  vLook.w = mix(vLook.w, 1., loose * .8);
  vDepth = -view.z;
  vWorld = world.xyz;
}`;

const fragment = /* glsl */ `
precision highp float;
uniform vec3 uBg, uClay, uAccent, uLight, uEye;
uniform float uNight, uDim, uFar;
varying vec3 vN, vNLocal, vCube, vOpen, vWorld;
varying vec4 vLook;
varying float vAo, vDepth, vLift;

void main() {
  // Round the edges in the shader instead of adding geometry.
  vec3 c = abs(vCube);
  vec3 flat_ = 1. - abs(vNLocal);
  float px = max(fwidth(vCube.x), max(fwidth(vCube.y), fwidth(vCube.z)));
  float w = max(.16, px * 1.5);
  vec3 k = smoothstep(1. - w, 1., c) * flat_;
  float crisp = 1. - smoothstep(.25, .7, px);
  vec3 N = normalize(vN);
  float edge = max(k.x, max(k.y, k.z)) * crisp;

  vec3 V = normalize(uEye - vWorld);
  float ao = clamp(vAo * .85 + dot(vNLocal, vOpen) * 1.25 + .12, 0., 1.);
  ao = ao * ao * (3. - 2. * ao);
  float key = max(dot(N, uLight), 0.) * mix(vLook.w, 1., .06);
  float sky = N.y * .5 + .5;
  float rim = pow(1. - max(dot(N, V), 0.), 3.);
  float spec = pow(max(dot(N, normalize(uLight + V)), 0.), 26.) * vLook.w;

  float hot = smoothstep(.35, .9, vLook.x);
  vec3 clay = uClay * mix(vLook.y, 1., .1);

  vec3 day = clay * (mix(.5, .74, sky) * mix(.5, 1., ao) + key * .46);
  day = min(day, vec3(1.)) * (1. - edge * .13) + spec * .05;
  vec3 dayHot = uAccent * (mix(.74, .92, sky) * mix(.66, 1., ao) + key * .36) * (1. - edge * .12);
  day = mix(day, dayHot, hot);
  day += uAccent * vLook.z * .2 * (1. - hot);

  vec3 night = clay * (mix(.16, .34, sky) * mix(.3, 1., ao) + key * .62 + rim * .3);
  night += edge * .09 * ao + spec * .14;
  vec3 nightHot = uAccent * (.82 + .3 * ao + .25 * key) + edge * .1;
  night = mix(night, nightHot, hot);
  night += uAccent * vLook.z * .95 * (1. - hot);

  vec3 col = mix(day, night, uNight);
  float fog = smoothstep(uFar * .92, uFar * 1.75, vDepth);
  col = mix(col, uBg, clamp(max(fog, uDim), 0., 1.));
  gl_FragColor = vec4(col, 1.);
}`;

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const FOV = 26;
const VIEW = 60; // world units visible top to bottom
const DIST = VIEW / 2 / Math.tan((FOV * Math.PI) / 360);

export function createStage(host, { still = false } = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(ratio);
  renderer.setClearColor(0x000000, 0); // the page background shows through
  host.append(renderer.domElement);

  const F = FORMS.length;
  const data = {
    pos: new Float32Array(COUNT * 4 * F),
    look: new Float32Array(COUNT * 4 * F),
    open: new Float32Array(COUNT * 4 * F),
  };
  const textures = Object.fromEntries(
    Object.entries(data).map(([key, array]) => {
      const t = new DataTexture(array, COLS, ROWS * F, RGBAFormat, FloatType);
      t.minFilter = t.magFilter = NearestFilter;
      return [key, t];
    }),
  );
  const upload = () => Object.values(textures).forEach((t) => (t.needsUpdate = true));

  bake(0, data);
  let baked = 1;
  upload();
  const bakeNext = () => {
    if (baked < F) {
      bake(baked++, data);
      setTimeout(bakeNext, 16);
    } else {
      upload();
      ready = true;
      dirty = true;
    }
  };
  let ready = false;
  let dirty = true;

  const uniforms = {
    uPos: { value: textures.pos }, uLook: { value: textures.look }, uOpen: { value: textures.open },
    uFrom: { value: 0 }, uTo: { value: 0 }, uMix: { value: 0 },
    uIntro: { value: still ? 1 : 0 }, uTime: { value: 0 }, uWave: { value: 0 }, uStill: { value: still ? 1 : 0 },
    uRayO: { value: new Vector3(0, 0, 500) }, uRayD: { value: new Vector3(0, 0, -1) }, uTouch: { value: 0 },
    uShock: { value: 0 }, uShockO: { value: new Vector3() }, uShockD: { value: new Vector3(0, 0, -1) },
    uBg: { value: new Color() }, uClay: { value: new Color() }, uAccent: { value: new Color() },
    uLight: { value: new Vector3(...LIGHT_DIR) }, uEye: { value: new Vector3(0, 0, DIST) },
    uNight: { value: 0 }, uDim: { value: 0 }, uFar: { value: DIST },
  };

  const box = new BoxGeometry(1, 1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = box.index;
  geometry.setAttribute('position', box.attributes.position);
  geometry.setAttribute('normal', box.attributes.normal);
  geometry.instanceCount = COUNT;

  const cubes = new Mesh(geometry, new ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms }));
  cubes.frustumCulled = false;
  const group = new Group();
  group.add(cubes);
  const scene = new Scene();
  scene.add(group);
  const camera = new PerspectiveCamera(FOV, 1, 10, 600);
  camera.position.z = DIST;

  let wide = true;
  let viewW = 100;
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewW = VIEW * camera.aspect;
    wide = w >= 900 && camera.aspect > 1;
    dirty = true;
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // Colors come from CSS so the page and the scene always match.
  const shades = { bg: new Color(), clay: new Color(), accent: new Color(), night: 0 };
  function theme(night, instant) {
    const css = getComputedStyle(document.documentElement);
    // The empty color space keeps values as written: the shader works in display color.
    const read = (name) => new Color().setStyle(css.getPropertyValue(name).trim(), '');
    shades.bg = read('--ground');
    shades.clay = read('--clay');
    shades.accent = read('--accent');
    shades.night = night ? 1 : 0;
    if (instant || still) {
      uniforms.uBg.value.copy(shades.bg);
      uniforms.uClay.value.copy(shades.clay);
      uniforms.uAccent.value.copy(shades.accent);
      uniforms.uNight.value = shades.night;
    }
    dirty = true;
  }

  const state = { at: 0, goal: 0, local: 0, spin: 0, spinV: 0, tilt: 0, tiltV: 0, px: 0, py: 0, touch: 0, touchGoal: 0, shock: 0 };
  const pointer = new Vector2(9, 9);
  const ray = new Raycaster();
  const inverse = new Matrix4();

  function toLocalRay(o, d) {
    ray.setFromCamera(pointer, camera);
    inverse.copy(group.matrixWorld).invert();
    o.copy(ray.ray.origin).applyMatrix4(inverse);
    d.copy(ray.ray.direction).transformDirection(inverse);
  }

  let rooms = [];
  function place(form) {
    const field = form.dim > 0;
    if (wide) {
      const fit = field ? 1 : Math.min(1, viewW / 104);
      return { x: form.side * viewW * 0.225, y: form.y, s: form.scale * fit, yaw: form.yaw };
    }
    if (field) return { x: 0, y: form.y, s: 0.8, yaw: form.yaw };
    // Stacked layout: fit the model between the header and the text below it.
    const [top, bottom] = rooms[form.stop] || [0.08, 0.55];
    const tall = Math.max(9, (bottom - top) * VIEW);
    const fit = Math.min((viewW * 0.84) / 44, tall / 50) * (form.narrow || 1);
    return { x: 0, y: VIEW / 2 - top * VIEW - tall / 2, s: form.scale * fit, yaw: form.yaw };
  }

  let last = performance.now();
  let slow = 0;
  let frames = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const real = (now - last) / 1000;
    last = now;
    const dt = Math.min(real, 0.05);

    const goal = ready ? state.goal : 0;
    if (still) {
      const snap = Math.round(goal);
      if (snap !== state.at) dirty = true;
      state.at = snap;
      if (!dirty) return;
    } else {
      state.at = lerp(state.at, goal, 1 - Math.exp(-dt * 7));
      if (Math.abs(goal - state.at) < 0.0004) state.at = goal;
    }

    const i = Math.min(F - 1, Math.floor(state.at));
    const j = Math.min(F - 1, i + 1);
    const m = state.at - i;
    const A = place(FORMS[i]);
    const B = place(FORMS[j]);
    const t = ease(m);
    uniforms.uFrom.value = i;
    uniforms.uTo.value = j;
    uniforms.uMix.value = m;
    uniforms.uDim.value = lerp(FORMS[i].dim || 0, FORMS[j].dim || 0, t);
    uniforms.uWave.value = still ? 0 : lerp(FORMS[i].wave || 0, FORMS[j].wave || 0, t);

    if (!still) {
      uniforms.uTime.value += dt;
      const k = 1 - Math.exp(-dt * 6);
      uniforms.uBg.value.lerp(shades.bg, k);
      uniforms.uClay.value.lerp(shades.clay, k);
      uniforms.uAccent.value.lerp(shades.accent, k);
      uniforms.uNight.value = lerp(uniforms.uNight.value, shades.night, k);
      if (uniforms.uIntro.value < 1) uniforms.uIntro.value = Math.min(1, uniforms.uIntro.value + dt / 2.4);
      if (!state.held) {
        state.spin += state.spinV * dt;
        state.tilt += state.tiltV * dt;
      }
      state.spinV *= Math.exp(-dt * 2.4);
      state.tiltV *= Math.exp(-dt * 2.4);
      if (!state.held) {
        // Settle on the nearest full turn so the model ends up facing its good side.
        const home = Math.round(state.spin / (Math.PI * 2)) * Math.PI * 2;
        state.spin = lerp(state.spin, home, 1 - Math.exp(-dt * 0.9));
        state.tilt = lerp(state.tilt, 0, 1 - Math.exp(-dt * 1.4));
      }
      const soft = 1 - Math.exp(-dt * 4);
      state.px = lerp(state.px, Math.abs(pointer.x) > 1 ? 0 : pointer.x, soft);
      state.py = lerp(state.py, Math.abs(pointer.y) > 1 ? 0 : pointer.y, soft);
      state.touch = lerp(state.touch, state.touchGoal, 1 - Math.exp(-dt * 7));
    }

    const flat = 1 - lerp(FORMS[i].dim ? 1 : 0, FORMS[j].dim ? 1 : 0, t);
    const sway = still ? 0 : Math.sin(uniforms.uTime.value * 0.35) * 0.06;
    group.position.set(lerp(A.x, B.x, t), lerp(A.y, B.y, t), 0);
    group.scale.setScalar(lerp(A.s, B.s, t));
    group.rotation.set(
      lerp(FORMS[i].pitch, FORMS[j].pitch, t) - state.py * 0.1 * flat + state.tilt * flat,
      lerp(A.yaw, B.yaw, t) + (state.px * 0.22 + sway + state.local * 0.55 + state.spin) * flat,
      0,
    );
    group.updateMatrixWorld();

    toLocalRay(uniforms.uRayO.value, uniforms.uRayD.value);
    uniforms.uTouch.value = state.touch;
    if (state.shock > 0) {
      state.shock = Math.min(1, state.shock + dt / 1.5);
      uniforms.uShock.value = 1 - (1 - state.shock) ** 2;
      if (state.shock === 1) state.shock = uniforms.uShock.value = 0;
    }

    renderer.render(scene, camera);
    dirty = false;

    // Drop resolution on slow machines rather than dropping frames.
    if (++frames > 40 && !document.hidden) {
      slow = real > 0.027 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 45 && ratio > 0.8) {
        ratio = Math.max(0.8, ratio * 0.8);
        renderer.setPixelRatio(ratio);
        resize();
        slow = 0;
      }
    }
  }

  renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    upload();
    dirty = true;
  });

  return {
    start() {
      last = performance.now();
      requestAnimationFrame(frame);
      setTimeout(bakeNext, still ? 0 : 300);
    },
    theme,
    // Free space for each stop, as [top, bottom] fractions of the screen height.
    rooms(list) {
      rooms = list;
      dirty = true;
    },
    scrollTo(goal, local) {
      state.goal = goal;
      state.local = local;
    },
    point(x, y, on) {
      pointer.set(x, y);
      state.touchGoal = on && !still ? 1 : 0;
    },
    hold(on) {
      state.held = on;
    },
    drag(dx, dy) {
      if (still) return;
      state.spin += dx * 0.006;
      state.tilt = Math.max(-0.7, Math.min(0.9, state.tilt + dy * 0.004));
      state.spinV = Math.max(-5, Math.min(5, dx * 0.12));
      state.tiltV = dy * 0.05;
    },
    shock(x, y) {
      if (still) return;
      pointer.set(x, y);
      toLocalRay(uniforms.uShockO.value, uniforms.uShockD.value);
      state.shock = 0.001;
    },
    get debug() {
      return { ...state, ready, ratio };
    },
  };
}
