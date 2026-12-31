import {
  WebGLRenderer, WebGLRenderTarget, Scene, PerspectiveCamera, OrthographicCamera, Mesh, Points, BoxGeometry, PlaneGeometry,
  BufferGeometry, BufferAttribute, InstancedBufferGeometry, ShaderMaterial, DataTexture, DepthTexture, RGBAFormat, FloatType,
  HalfFloatType, UnsignedIntType, NearestFilter, LinearFilter, Color, Vector2, Vector3, Vector4, Matrix4, Raycaster,
  DoubleSide, AdditiveBlending, NoBlending,
} from 'three';
import { FORMS, COLS, ROWS, COUNT, bake } from './forms.js';
import * as glsl from './shaders.js';

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const rad = (d) => (d * Math.PI) / 180;

export function createStage(host, { still = false, quality = 2, locked = false } = {}) {
  const renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.autoClear = false;
  host.append(renderer.domElement);
  if (!renderer.getContext().getExtension('EXT_color_buffer_float')) {
    renderer.dispose();
    renderer.domElement.remove();
    throw new Error('This browser cannot render to float textures.');
  }

  /* ---------- models ---------- */

  const F = FORMS.length;
  const data = { pos: new Float32Array(COUNT * 4 * F), look: new Float32Array(COUNT * 4 * F), open: new Float32Array(COUNT * 4 * F) };
  const tex = {};
  for (const key in data) {
    tex[key] = new DataTexture(data[key], COLS, ROWS * F, RGBAFormat, FloatType);
    tex[key].minFilter = tex[key].magFilter = NearestFilter;
  }
  const upload = () => Object.values(tex).forEach((t) => (t.needsUpdate = true));
  bake(0, data);
  upload();
  let baked = 1;
  let ready = false;
  let dirty = true;
  const bakeNext = () => {
    if (baked < F) {
      bake(baked++, data);
      setTimeout(bakeNext, 16);
    } else {
      upload();
      ready = dirty = true;
    }
  };

  /* ---------- render targets ---------- */

  const target = (options) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...options });
  const deep = (options) => {
    const rt = target({ depthBuffer: true, ...options });
    rt.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    rt.depthTexture.minFilter = rt.depthTexture.magFilter = NearestFilter;
    return rt;
  };
  const picture = deep({ samples: quality > 1 ? 4 : 0 });
  const mirror = target({ depthBuffer: true });
  const shadow = deep({ minFilter: NearestFilter, magFilter: NearestFilter });
  const SHADOW = quality > 1 ? 1536 : 1024;
  shadow.setSize(SHADOW, SHADOW);
  const beam = target();
  const beam2 = target();
  const focus = target();
  const glow = [target(), target(), target(), target()];
  const glowUp = [target(), target(), target()];
  const streak = [target(), target()];

  /* ---------- scene ---------- */

  const camera = new PerspectiveCamera(32, 1, 2, 700);
  const lamp = new PerspectiveCamera(44, 1, 30, 260);

  const light = {
    uShadow: { value: shadow.depthTexture }, uLampM: { value: new Matrix4() }, uLampP: { value: new Vector3() }, uLampD: { value: new Vector3() },
    uLampOn: { value: 1 }, uKey: { value: new Color() }, uHaze: { value: new Color() }, uGround: { value: new Color() }, uAccent: { value: new Color() },
    uEye: { value: new Vector3() }, uTime: { value: 0 }, uTexel: { value: 1 / SHADOW }, uFogK: { value: 0.0052 },
  };
  const move = {
    uPos: { value: tex.pos }, uLook: { value: tex.look }, uOpen: { value: tex.open },
    uFrom: { value: 0 }, uTo: { value: 0 }, uMix: { value: 0 }, uIntro: { value: still ? 1 : 0 }, uWave: { value: 0 }, uStill: { value: still ? 1 : 0 },
    uRayO: { value: new Vector3(0, 0, 900) }, uRayD: { value: new Vector3(0, 0, -1) }, uTouch: { value: 0 },
    uShock: { value: 0 }, uShockO: { value: new Vector3() }, uShockD: { value: new Vector3(0, 0, -1) }, uFlip: { value: 1 },
  };

  const box = new BoxGeometry(1, 1, 1);
  const cubeGeo = new InstancedBufferGeometry();
  cubeGeo.index = box.index;
  cubeGeo.setAttribute('position', box.attributes.position);
  cubeGeo.setAttribute('normal', box.attributes.normal);
  cubeGeo.instanceCount = COUNT;
  const cubeMat = new ShaderMaterial({ vertexShader: glsl.cubeVertex, fragmentShader: glsl.cubeFragment, uniforms: { ...move, ...light }, side: DoubleSide });
  const shadowMat = new ShaderMaterial({ vertexShader: glsl.cubeVertex, fragmentShader: glsl.nothing, uniforms: { ...move, ...light }, side: DoubleSide });
  const cubes = new Mesh(cubeGeo, cubeMat);
  cubes.frustumCulled = false;

  const floor = new Mesh(
    new PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2),
    new ShaderMaterial({ vertexShader: glsl.floorVertex, fragmentShader: glsl.floorFragment, uniforms: { ...light, uMirror: { value: mirror.texture }, uSize: { value: new Vector2() }, uWet: { value: 1 } } }),
  );
  floor.frustumCulled = false;

  const sky = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: glsl.skyVertex, fragmentShader: glsl.skyFragment, uniforms: { ...light, uInv: { value: new Matrix4() } }, depthWrite: false, depthTest: false }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;

  const DUST = 420;
  const motes = new Float32Array(DUST * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 58 : (Math.random() - 0.5) * 130));
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new BufferAttribute(motes, 3));
  const dust = new Points(dustGeo, new ShaderMaterial({ vertexShader: glsl.dustVertex, fragmentShader: glsl.dustFragment, uniforms: { ...light, uFocus: { value: 80 }, uAperture: { value: 1 }, uH: { value: 800 } }, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  dust.frustumCulled = false;
  dust.visible = !still;

  const world = new Scene();
  world.add(sky, floor, cubes, dust);

  /* ---------- lens and film passes ---------- */

  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const screen = new Scene();
  screen.add(quad);
  const pass = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: glsl.screenVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
  const tx = () => ({ value: null });
  const lens = { uDepth: { value: picture.depthTexture }, uNearFar: { value: new Vector2(camera.near, camera.far) } };
  const beamPass = pass(glsl.beam, { ...light, ...lens, uInv: { value: new Matrix4() }, uFrame: { value: 0 }, uSteps: { value: 22 }, uReach: { value: 100 } });
  const softPass = pass(glsl.soften, { uTex: tx(), uStep: { value: new Vector2() } });
  const focusPass = pass(glsl.focus, { ...lens, uTex: { value: picture.texture }, uBeam: tx(), uHaze: light.uHaze, uStep: { value: new Vector2() }, uFocus: { value: 80 }, uAperture: { value: 1 }, uTaps: { value: 40 } });
  const downPass = pass(glsl.down, { uTex: tx(), uStep: { value: new Vector2() }, uFirst: { value: 0 } });
  const upPass = pass(glsl.up, { uTex: tx(), uAdd: tx(), uStep: { value: new Vector2() } });
  const streakPass = pass(glsl.streak, { uTex: tx(), uStep: { value: 0 } });
  const filmPass = pass(glsl.film, {
    ...lens, uTex: { value: picture.texture }, uSoft: { value: focus.texture }, uBeam: tx(), uGlow: { value: glowUp[0].texture }, uStreak: { value: streak[1].texture },
    uFocus: focusPass.uniforms.uFocus, uAperture: focusPass.uniforms.uAperture, uHaze: light.uHaze, uGround: light.uGround, uAccent: light.uAccent,
    uTime: { value: 0 }, uSize: { value: new Vector2() }, uSide: { value: 0 }, uLow: { value: 0 }, uExpose: { value: 1 }, uDim: { value: 0 },
  });
  const draw = (material, rt) => {
    quad.material = material;
    renderer.setRenderTarget(rt);
    renderer.render(screen, flat);
  };

  /* ---------- sizing ---------- */

  let ratio = Math.min(window.devicePixelRatio || 1, quality > 1 ? 1.5 : 1.25);
  let wide = true;
  let size = new Vector2();
  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(size);
    const set = (rt, k) => rt.setSize(Math.max(2, Math.round(size.x / k)), Math.max(2, Math.round(size.y / k)));
    set(picture, 1);
    set(mirror, 2);
    set(beam, 3);
    set(beam2, 3);
    set(focus, 2);
    glow.forEach((rt, i) => set(rt, 4 << i));
    glowUp.forEach((rt, i) => set(rt, 4 << i));
    set(streak[0], 8);
    set(streak[1], 8);
    floor.material.uniforms.uSize.value.copy(size);
    filmPass.uniforms.uSize.value.copy(size);
    dust.material.uniforms.uH.value = size.y;
    camera.aspect = w / h;
    wide = w >= 900 && camera.aspect > 1;
    dirty = true;
  }
  new ResizeObserver(resize).observe(host);
  resize();

  /* ---------- color grade, read from CSS so page and picture match ---------- */

  const grade = { uKey: new Color(), uHaze: new Color(), uGround: new Color(), uAccent: new Color() };
  function theme(instant) {
    const css = getComputedStyle(document.documentElement);
    const names = { uKey: '--light', uHaze: '--haze', uGround: '--ground', uAccent: '--accent' };
    for (const u in names) {
      grade[u].set(css.getPropertyValue(names[u]).trim());
      if (instant || still) light[u].value.copy(grade[u]);
    }
    dirty = true;
  }

  /* ---------- camera ---------- */

  const state = { at: 0, goal: 0, spin: 0, spinV: 0, tilt: 0, px: 0, py: 0, touch: 0, touchGoal: 0, shock: 0, held: false };
  let rolls = FORMS.map(() => 0);
  const rollNow = FORMS.map(() => 0);
  let rooms = [];
  const pointer = new Vector2(9, 9);
  const ray = new Raycaster();

  // Where the camera is within one shot, u from 0 to 1.
  function shot(i, u) {
    const form = FORMS[i];
    const t = still ? (i ? 1 : 0) : ease(u);
    const s = {};
    for (const k in form.from) s[k] = lerp(form.from[k], form.to[k], t);
    const tan = Math.tan(rad(form.to.lens / 2));
    if (wide) {
      s.d *= Math.max(1, 1.7 / camera.aspect) * (form.side ? 1.13 : 1.08);
      s.x = form.side * (form.x || 0.46);
      // Lift models a little to leave the subtitle its own space.
      s.v = form.side ? 0.1 : (form.v || 0) * (still ? 1 : 1 - t);
    } else {
      const [top, bottom] = rooms[i] || [0.08, 0.55];
      const tall = Math.max(0.16, bottom - top);
      const need = form.dim ? form.to.d : Math.max((form.span || 54) / (2 * tan * camera.aspect), 52 / (2 * tan * tall));
      s.d *= need / form.to.d;
      s.x = 0;
      s.v = form.dim ? 0 : 1 - (top + bottom);
      if (!form.dim) s.y = lerp(s.y, form.to.y, 0.6);
    }
    s.la = form.light[0];
    s.le = form.light[1];
    s.f = form.f * (wide ? 1 : 0.6);
    s.side = wide ? form.side : 0;
    s.dim = form.dim || 0;
    s.wave = form.wave || 0;
    s.lift = form.lift || 0;
    // The focus puller finds the subject as the shot settles.
    s.pull = still ? 0 : (1 - ease(Math.min(1, u / 0.3))) * -0.16;
    return s;
  }

  const eye = new Vector3();
  const look = new Vector3();
  const at = (az, el, d, out) => out.set(Math.sin(rad(az)) * Math.cos(rad(el)) * d, Math.sin(rad(el)) * d, Math.cos(rad(az)) * Math.cos(rad(el)) * d);

  function frameCamera(s, time) {
    const sway = still ? 0 : 1;
    const az = s.az + (state.px * 5 + Math.sin(time * 0.31) * 0.5 + Math.sin(time * 0.83) * 0.14) * sway + state.spin;
    const el = Math.max(0.6, s.el - (state.py * 2.4 - Math.sin(time * 0.43) * 0.22) * sway + state.tilt);
    look.set(0, s.y, 0);
    at(az, el, s.d, eye).add(look);
    eye.y = Math.max(1.4, eye.y);
    camera.position.copy(eye);
    camera.fov = s.lens;
    camera.updateProjectionMatrix();
    camera.up.set(Math.sin(time * 0.27) * 0.004 * sway, 1, 0);
    camera.lookAt(look);
    // Slide the frame, not the camera, to leave room for text.
    camera.projectionMatrix.elements[8] = -s.x;
    camera.projectionMatrix.elements[9] = -s.v;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    at(s.la, s.le, 118, lamp.position);
    lamp.position.y += 16;
    lamp.lookAt(0, 16, 0);
    lamp.updateMatrixWorld();
    light.uLampM.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
    light.uLampP.value.copy(lamp.position);
    light.uLampD.value.set(0, 16, 0).sub(lamp.position).normalize();
    light.uEye.value.copy(eye);
  }

  /* ---------- the loop ---------- */

  const inv = new Matrix4();
  let last = performance.now();
  let slow = 0;
  let frames = 0;
  let clock = 0;

  function castRay(o, d) {
    ray.setFromCamera(pointer, camera);
    o.copy(ray.ray.origin);
    o.y -= cubes.position.y;
    d.copy(ray.ray.direction);
  }

  function render(now) {
    requestAnimationFrame(render);
    const real = (now - last) / 1000;
    last = now;
    if (document.hidden) return;
    const dt = Math.min(real, 0.05);
    const goal = ready ? state.goal : 0;

    if (still) {
      const snap = Math.round(goal);
      if (snap !== state.at) dirty = true;
      state.at = snap;
      if (!dirty) return;
    } else {
      state.at = lerp(state.at, goal, 1 - Math.exp(-dt * 6));
      if (Math.abs(goal - state.at) < 0.0004) state.at = goal;
      rolls.forEach((u, i) => (rollNow[i] = lerp(rollNow[i], u, 1 - Math.exp(-dt * 5))));
      clock += dt;
      const k = 1 - Math.exp(-dt * 5);
      for (const u in grade) light[u].value.lerp(grade[u], k);
      if (move.uIntro.value < 1) move.uIntro.value = Math.min(1, move.uIntro.value + dt / 3.4);
      if (!state.held) {
        state.spin += state.spinV * dt;
        state.spinV *= Math.exp(-dt * 2.6);
        const home = Math.round(state.spin / 360) * 360;
        state.spin = lerp(state.spin, home, 1 - Math.exp(-dt * 0.9));
        state.tilt = lerp(state.tilt, 0, 1 - Math.exp(-dt * 1.4));
      }
      const soft = 1 - Math.exp(-dt * 2.6);
      state.px = lerp(state.px, Math.abs(pointer.x) > 1 ? 0 : pointer.x, soft);
      state.py = lerp(state.py, Math.abs(pointer.y) > 1 ? 0 : pointer.y, soft);
      state.touch = lerp(state.touch, state.touchGoal, 1 - Math.exp(-dt * 7));
    }

    const i = Math.min(F - 1, Math.floor(state.at));
    const j = Math.min(F - 1, i + 1);
    const m = state.at - i;
    const t = ease(m);
    const A = shot(i, rollNow[i]);
    const B = shot(j, rollNow[j]);
    const s = {};
    for (const key in A) s[key] = lerp(A[key], B[key], t);
    // Dolly back while the set is rebuilt, then settle into the next shot.
    s.d *= 1 + Math.sin(Math.PI * m) * 0.22;

    move.uFrom.value = i;
    move.uTo.value = j;
    move.uMix.value = m;
    move.uWave.value = s.wave;
    cubes.position.y = s.lift;
    light.uTime.value = clock;
    light.uLampOn.value = lerp(0.12, 1, ease(Math.min(1, move.uIntro.value * 1.6))) * (1 - s.dim * 0.55);
    // Haze scales with the shot, so far cameras on phones still see the set.
    light.uFogK.value = 0.0052 * Math.min(1, 125 / s.d);
    beamPass.uniforms.uReach.value = s.d;
    frameCamera(s, clock);

    if (!still) castRay(move.uRayO.value, move.uRayD.value);
    move.uTouch.value = state.touch;
    if (state.shock > 0) {
      state.shock = Math.min(1, state.shock + dt / 1.6);
      move.uShock.value = 1 - (1 - state.shock) ** 2;
      if (state.shock === 1) state.shock = move.uShock.value = 0;
    }

    const focal = s.d * (1 + s.pull);
    const wideOpen = s.f * (1 + Math.sin(Math.PI * m) * 1.2);
    focusPass.uniforms.uFocus.value = focal;
    focusPass.uniforms.uAperture.value = wideOpen;
    dust.material.uniforms.uFocus.value = focal;
    dust.material.uniforms.uAperture.value = wideOpen;

    // Shadows, then the floor's reflection, then the picture itself.
    floor.visible = sky.visible = false;
    const motesOn = dust.visible;
    dust.visible = false;
    cubes.material = shadowMat;
    renderer.setRenderTarget(shadow);
    renderer.clear();
    renderer.render(world, lamp);
    cubes.material = cubeMat;
    renderer.setRenderTarget(mirror);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    if (quality > 0) {
      move.uFlip.value = -1;
      renderer.render(world, camera);
      move.uFlip.value = 1;
    }
    floor.visible = sky.visible = true;
    dust.visible = motesOn;
    inv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    sky.material.uniforms.uInv.value.copy(inv);
    renderer.setRenderTarget(picture);
    renderer.clear();
    renderer.render(world, camera);

    // Light through haze.
    beamPass.uniforms.uInv.value.copy(inv);
    beamPass.uniforms.uFrame.value = still ? 0 : (beamPass.uniforms.uFrame.value + 1) % 64;
    draw(beamPass, beam);
    softPass.uniforms.uTex.value = beam.texture;
    softPass.uniforms.uStep.value.set(1 / beam.width, 0);
    draw(softPass, beam2);
    softPass.uniforms.uTex.value = beam2.texture;
    softPass.uniforms.uStep.value.set(0, 1 / beam.height);
    draw(softPass, beam);
    focusPass.uniforms.uBeam.value = filmPass.uniforms.uBeam.value = beam.texture;

    // Depth of field, bloom and the horizontal lens streak.
    focusPass.uniforms.uStep.value.set(1 / size.x, 1 / size.y);
    draw(focusPass, focus);
    let from = focus;
    glow.forEach((rt, n) => {
      downPass.uniforms.uTex.value = from.texture;
      downPass.uniforms.uStep.value.set(1 / from.width, 1 / from.height);
      downPass.uniforms.uFirst.value = n === 0 ? 1 : 0;
      draw(downPass, rt);
      from = rt;
    });
    for (let n = 2; n >= 0; n--) {
      const small = n === 2 ? glow[3] : glowUp[n + 1];
      upPass.uniforms.uTex.value = small.texture;
      upPass.uniforms.uAdd.value = glow[n].texture;
      upPass.uniforms.uStep.value.set(1 / small.width, 1 / small.height);
      draw(upPass, glowUp[n]);
    }
    streakPass.uniforms.uTex.value = glow[1].texture;
    streakPass.uniforms.uStep.value = 1.5 / streak[0].width;
    draw(streakPass, streak[0]);
    streakPass.uniforms.uTex.value = streak[0].texture;
    streakPass.uniforms.uStep.value = 7 / streak[0].width;
    draw(streakPass, streak[1]);

    const film = filmPass.uniforms;
    film.uTime.value = still ? 0 : Math.floor(clock * 24);
    film.uSide.value = s.side;
    film.uLow.value = wide ? 0 : 1;
    film.uDim.value = s.dim;
    film.uExpose.value = 1.06;
    draw(filmPass, null);
    dirty = false;

    // On slow machines, give up resolution before frames.
    if (!locked && !still && ++frames > 50) {
      slow = real > 0.028 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40) {
        slow = 0;
        if (ratio > 0.7) {
          ratio = Math.max(0.7, ratio * 0.8);
          resize();
        } else if (quality > 0) {
          quality = 0;
          focusPass.uniforms.uTaps.value = 18;
          beamPass.uniforms.uSteps.value = 10;
        }
      }
    }
    onFirst?.();
  }

  // Compile every shader off the main thread first, so the page never freezes on a first visit.
  async function warm() {
    const jobs = [];
    const prepare = (scene, cam, rt) => {
      renderer.setRenderTarget(rt);
      jobs.push(renderer.compileAsync(scene, cam));
    };
    cubes.material = shadowMat;
    prepare(world, lamp, shadow);
    cubes.material = cubeMat;
    prepare(world, camera, picture);
    const passes = [[beamPass, beam], [softPass, beam2], [focusPass, focus], [downPass, glow[0]], [upPass, glowUp[0]], [streakPass, streak[0]], [filmPass, null]];
    for (const [material, rt] of passes) {
      quad.material = material;
      prepare(screen, flat, rt);
    }
    renderer.setRenderTarget(null);
    await Promise.all(jobs);
  }

  let onFirst;
  renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    upload();
    resize();
  });
  if (quality < 2) {
    focusPass.uniforms.uTaps.value = 24;
    beamPass.uniforms.uSteps.value = 14;
  }

  return {
    // Resolves once the first frame is on screen.
    start: async () => {
      await warm();
      await new Promise((done) => {
        onFirst = () => (done(), (onFirst = null));
        last = performance.now();
        frames = 0;
        requestAnimationFrame(render);
        setTimeout(bakeNext, still ? 0 : 200);
      });
      host.classList.add('lit');
    },
    theme,
    rooms(list) {
      rooms = list;
      dirty = true;
    },
    scrollTo(goal, progress) {
      state.goal = goal;
      rolls = progress;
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
      state.spin -= dx * 0.28;
      state.tilt = Math.max(-20, Math.min(45, state.tilt + dy * 0.14));
      state.spinV = Math.max(-220, Math.min(220, -dx * 6));
    },
    shock(x, y) {
      if (still) return;
      pointer.set(x, y);
      castRay(move.uShockO.value, move.uShockD.value);
      state.shock = 0.001;
    },
    get debug() {
      return { ...state, ready, ratio, quality, frames };
    },
  };
}
