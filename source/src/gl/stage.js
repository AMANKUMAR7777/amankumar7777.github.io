// Owns the canvas: compiles scenes without blocking the page, draws one per frame,
// and lowers the resolution when the graphics card falls behind.
import { VERT, frag } from './core.js';
import { scenes } from './scenes.js';

const NAMES = ['CEN', 'ROT', 'UNIT', 'TIME', 'DARK', 'K', 'MELT', 'WOB', 'RADB', 'ALPHA', 'SUN', 'A', 'P', 'N'];

export function createStage(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|software|basic render/i.test(card)) return null;
  const par = gl.getExtension('KHR_parallel_shader_compile');
  const progs = {};
  let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; Object.keys(progs).forEach((k) => delete progs[k]); });

  function start(name) {
    if (progs[name] || !scenes[name]) return;
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag(scenes[name])]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    progs[name] = { p, u: null, at: performance.now() };
  }
  function ready(name) {
    const e = progs[name];
    if (!e) { start(name); return false; }
    if (e.u) return true;
    if (e.bad) return false;
    if (par ? !gl.getProgramParameter(e.p, par.COMPLETION_STATUS_KHR) : performance.now() - e.at < 60) return false;
    const t0 = performance.now();
    if (!gl.getProgramParameter(e.p, gl.LINK_STATUS)) {
      e.bad = true;
      console.error(name, gl.getAttachedShaders(e.p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      return false;
    }
    e.ms = [Math.round(t0 - e.at), Math.round(performance.now() - t0)];
    e.u = Object.fromEntries(NAMES.map((n) => [n, gl.getUniformLocation(e.p, n)]));
    return true;
  }

  const max = () => Math.min(1.75, Math.max(1.4, window.devicePixelRatio || 1));   // a little above 1 smooths edges on ordinary screens
  let scale = 1, slow = 0, fast = 0, ceiling = max(), W = 0, H = 0;
  const pack = new Float32Array(468);
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    const w = Math.max(2, Math.round(W * scale)), h = Math.max(2, Math.round(H * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }
  // ms is the time since the last frame
  function pace(ms) {
    if (ms > 200) return;
    if (ms > 24) { slow += 1; fast = 0; } else { slow = Math.max(0, slow - 0.5); fast += ms < 18.5 ? 1 : 0; }
    if (slow > 10 && scale > 0.42) { ceiling = Math.min(ceiling, scale * 0.95); scale = Math.max(0.42, scale * 0.8); slow = 0; resize(); }
    else if (fast > 240 && scale < ceiling) { scale = Math.min(ceiling, scale * 1.15); fast = 0; resize(); }
  }
  let dirty = false;
  function clear() { if (!dirty || lost) return; gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); dirty = false; }

  // x, y and unit are in CSS pixels, measured from the top left of the canvas
  function draw(name, s) {
    if (lost || !ready(name)) return false;
    const { p, u } = progs[name];
    const w = canvas.width, h = canvas.height, k = w / W, cx = s.x * k, cy = h - s.y * k, unit = s.unit * k, r = s.radius * unit * 1.06 + 2, rx = s.reach ? Math.min(r, s.reach[0] * unit) : r, ry = s.reach ? Math.min(r, s.reach[1] * unit) : r;
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const x0 = Math.max(0, Math.floor(cx - rx)), y0 = Math.max(0, Math.floor(cy - ry)), x1 = Math.min(w, Math.ceil(cx + rx)), y1 = Math.min(h, Math.ceil(cy + ry));
    if (x1 <= x0 || y1 <= y0 || s.alpha < 0.004) return true;
    gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, y0, x1 - x0, y1 - y0);
    gl.useProgram(p);
    gl.uniform2f(u.CEN, cx, cy); gl.uniform1f(u.UNIT, unit); gl.uniform2f(u.ROT, s.rot[0], s.rot[1]);
    gl.uniform1f(u.TIME, s.time); gl.uniform1f(u.DARK, s.dark); gl.uniform1f(u.K, s.k); gl.uniform1f(u.MELT, s.melt);
    gl.uniform1f(u.WOB, s.wob); gl.uniform1f(u.RADB, s.radius); gl.uniform1f(u.ALPHA, s.alpha); gl.uniform3f(u.SUN, ...s.sun); gl.uniform4f(u.A, ...s.a);
    if (s.p && u.P) { for (let i = 0; i < s.p.length; i++) for (let j = 0; j < 4; j++) pack[i * 4 + j] = s.p[i][j]; gl.uniform4fv(u.P, pack, 0, s.p.length * 4); if (u.N) gl.uniform1i(u.N, s.per ? s.p.length / s.per : 0); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); dirty = true;
    return true;
  }
  resize();
  window.addEventListener('resize', resize);
  return { start, ready, progs, parallel: !!par, draw, clear, pace, resize, card, get scale() { return scale; }, get size() { return [W, H]; } };
}
