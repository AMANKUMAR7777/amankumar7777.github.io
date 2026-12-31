// Every model on the site is a list of small cubes.
// A form returns cubes as [x, y, z, accent(0|1), shade(0..1), size].
// bake() turns that list into texture rows, with ambient occlusion and accent
// glow worked out once so the shader stays cheap.

export const COLS = 128;
export const ROWS = 72;
export const COUNT = COLS * ROWS;

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));

/* ---------- the models ---------- */

// The "A" from the favicon, extruded, shedding a few pieces at the top right.
function mark() {
  const r = random(7);
  const out = [];
  const H = 42;
  for (let y = 0; y < H; y++) {
    const cx = 18.5 * (1 - y / (H - 3));
    for (let x = -24; x <= 24; x++) {
      const leg = Math.abs(Math.abs(x) - Math.max(cx, 0)) < 4.3;
      const bar = y >= 10 && y <= 15 && Math.abs(x) < cx;
      if (!leg && !bar) continue;
      const accent = bar && !leg ? 1 : 0;
      const d = accent ? 7 : 5;
      for (let z = -d; z < d; z++) {
        const loose = clamp((x * 0.9 + y - 27) / 26) ** 1.6;
        if (!accent && r() < loose * 0.5) {
          if (r() < 0.45) {
            const f = 3 + r() * r() * 22;
            out.push([x + f * (0.5 + r() * 0.7), y - 21 + f * (0.2 + r() * 0.7), z + (r() - 0.5) * f, 0, 1, 0.45 + r() * 0.5]);
          }
          continue;
        }
        out.push([x, y - 21, z, accent, 1, 1]);
      }
    }
  }
  return out;
}

// HoneLM: its real benchmark. 80 cases, 6 still wrong.
function cases() {
  const wrong = new Set([12, 27, 38, 51, 64, 73]);
  const out = [];
  for (let i = 0; i < 80; i++) {
    const gx = (i % 10) * 4.6 - 20.7;
    const gz = Math.floor(i / 10) * 4.6 - 16.1;
    const bad = wrong.has(i);
    const h = bad ? 3 : 7;
    for (let y = 0; y < h; y++)
      for (let x = -1; x <= 1; x++)
        for (let z = -1; z <= 1; z++) out.push([gx + x, y - 5, gz + z, bad ? 1 : 0, 1, 1]);
  }
  return out;
}

// Lumenquill: a king on its board, with one line of play marked.
function chess() {
  const out = [];
  const line = new Set(['1,6', '2,5', '3,4', '4,5', '5,6', '6,5']);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const dark = (i + j) % 2 === 0;
      const hot = line.has(`${i},${j}`);
      for (let x = 0; x < 5; x++)
        for (let z = 0; z < 5; z++) {
          out.push([i * 5 + x - 19.5, -19, j * 5 + z - 19.5, 0, 0.7, 1]);
          if (!dark || hot) out.push([i * 5 + x - 19.5, -18, j * 5 + z - 19.5, hot ? 1 : 0, 1, 1]);
        }
    }
  const profile = [8, 8, 8, 7.2, 6.2, 6.8, 6.8, 5, 4.4, 4, 3.8, 3.6, 3.5, 3.4, 3.4, 3.4, 3.5, 3.6, 5.6, 5.6, 4, 4.4, 4.8, 5.2, 5.7, 6.1, 5, 3.4];
  profile.forEach((rad, y) => {
    for (let x = -9; x <= 9; x++)
      for (let z = -9; z <= 9; z++) if (Math.hypot(x, z) <= rad) out.push([x - 2, y - 17, z - 4, 0, 1, 1]);
  });
  for (let y = 0; y < 8; y++)
    for (let x = -3; x <= 3; x++)
      for (let z = -1; z <= 1; z++) if (Math.abs(x) <= 1 || (y >= 3 && y <= 5)) out.push([x - 2, y + 11, z - 4, 1, 1, 1]);
  return out;
}

// Billet: a frozen weight matrix and the two thin LoRA matrices beside it.
function lora() {
  const r = random(21);
  const out = [];
  for (let x = 0; x < 30; x++)
    for (let y = 0; y < 30; y++)
      for (let z = 0; z < 9; z++) {
        if (z === 8 && r() < 0.34) continue;
        out.push([x - 11, y - 18, z - 4, 0, 1, 1]);
      }
  for (let a = 0; a < 30; a++)
    for (let b = 0; b < 3; b++)
      for (let z = 0; z < 9; z++) {
        out.push([-18 + b, a - 18, z - 4, 1, 1, 1]);
        out.push([a - 11, 16 + b, z - 4, 1, 1, 1]);
      }
  return out;
}

// GLSL-Stress: a Menger sponge, one of its built-in fractals.
function sponge() {
  const out = [];
  const solid = (x, y, z) => {
    for (let k = 0; k < 3; k++) {
      if ((x % 3 === 1) + (y % 3 === 1) + (z % 3 === 1) >= 2) return false;
      x = Math.floor(x / 3);
      y = Math.floor(y / 3);
      z = Math.floor(z / 3);
    }
    return true;
  };
  for (let x = 0; x < 27; x++)
    for (let y = 0; y < 27; y++)
      for (let z = 0; z < 27; z++)
        if (solid(x, y, z)) {
          const d = Math.max(Math.abs(x - 13), Math.abs(y - 13), Math.abs(z - 13));
          out.push([x - 13, y - 13, z - 13, d < 9 ? 1 : 0, 1, 1]);
        }
  return out;
}

// Paper Drive Storage: an A4 sheet of 3-bit cells with alignment markers.
function sheet() {
  const r = random(33);
  const out = [];
  const W = 62;
  const H = 88;
  const u = 0.56;
  for (let i = 0; i < W; i++)
    for (let j = 0; j < H; j++) {
      const ci = i < 9 ? i : i >= W - 9 ? W - 1 - i : -1;
      const cj = j < 9 ? j : j >= H - 9 ? H - 1 - j : -1;
      const corner = ci >= 0 && cj >= 0 && !(i >= W - 9 && j < 9);
      let level = Math.floor(r() * 8);
      let accent = 0;
      if (corner) {
        const ring = Math.max(Math.abs(ci - 4), Math.abs(cj - 4));
        accent = ring === 4 || ring <= 2 ? 1 : 0;
        level = accent ? 9 : 7;
      }
      const x = (i - W / 2) * u;
      const y = (j - H / 2) * u;
      const curl = 0.016 * (x + 4) ** 2 + 5.5 * clamp((y - 10) / 15) ** 2;
      out.push([x, y, curl - 4 + level * 0.13, accent, accent ? 1 : 0.42 + 0.58 * (level / 7), u]);
    }
  out.unit = u;
  return out;
}

// GigapixelCam: five overlapping frames holding one continuous picture.
function frames() {
  const out = [];
  const u = 0.6;
  const R = 38;
  const hill = (a, f, p) => Math.sin(a * f + p) * 0.5 + Math.sin(a * f * 2.3 + p * 1.7) * 0.28 + Math.sin(a * f * 5.1) * 0.09;
  for (let k = 0; k < 5; k++)
    for (let i = 0; i < 31; i++)
      for (let j = 0; j < 42; j++) {
        const s = (i - 15) * u;
        const a = (k - 2) * 0.33 + s / R;
        const y = (j - 20.5) * u + (k % 2 ? 1.6 : -1.6);
        const edge = i === 0 || i === 30 || j === 0 || j === 41;
        const near = -6 + 3.2 * hill(a, 4, 0.4);
        const far = 0.5 + 4.5 * hill(a, 3, 2.1);
        let shade = 1;
        let lift = 0;
        let accent = 0;
        if (y < near) (shade = 0.42), (lift = 1.7);
        else if (y < far) (shade = 0.68), (lift = 0.9);
        else if (Math.hypot(a * R - 5, y - 6.4) < 3.7) (accent = 1), (lift = 0.7);
        if (edge) (shade = 1), (lift = 2.2), (accent = 0);
        const rad = R - lift - (k % 2 ? 1.8 : 0);
        out.push([Math.sin(a) * rad, y, R - Math.cos(a) * rad - 9, accent, shade, u]);
      }
  out.unit = u;
  return out;
}

// Pi CPU vs GPU: real hexadecimal digits of pi, one bar each.
export const PI_DIGITS = 620;
function piHex(n) {
  const one = 1n << BigInt(4 * (n + 8));
  const atan = (x) => {
    let t = one / x;
    let sum = t;
    let k = 3n;
    let sign = -1n;
    while (t) {
      t /= x * x;
      sum += (sign * t) / k;
      sign = -sign;
      k += 2n;
    }
    return sum;
  };
  return (4n * (4n * atan(5n) - atan(239n))).toString(16).slice(0, n);
}
function digits() {
  const out = [];
  [...piHex(PI_DIGITS)].forEach((ch, k) => {
    const v = parseInt(ch, 16);
    const a = k * 2.399963;
    const rad = 0.88 * Math.sqrt(k + 0.4);
    for (let y = 0; y <= v; y++) out.push([Math.cos(a) * rad, y - 8, Math.sin(a) * rad, v === 15 ? 1 : 0, 1, 1]);
  });
  return out;
}

// SiftAI: loose files above, sorted folders below. One category glows.
function sorted() {
  const r = random(90);
  const out = [];
  const heights = [7, 10, 5, 8, 6, 9, 11, 6, 8, 5, 7, 9];
  heights.forEach((h, i) => {
    const gx = (i % 4) * 9.5 - 14.25;
    const gz = Math.floor(i / 4) * 9.5 - 9.5;
    for (let x = -3; x <= 3; x++)
      for (let z = -3; z <= 3; z++) for (let y = 0; y < h; y++) out.push([gx + x, y - 19, gz + z, i === 6 ? 1 : 0, 1, 1]);
  });
  for (let i = 0; i < 1500; i++) {
    const a = r() * 6.2832;
    const t = r();
    const spread = 3 + 17 * t ** 0.7;
    const d = Math.sqrt(r()) * spread;
    out.push([Math.cos(a) * d, -4 + t * 27 + (r() - 0.5) * 3, Math.sin(a) * d * 0.7, r() < 0.1 ? 1 : 0, 1, 0.55 + r() * 0.5]);
  }
  return out;
}

// A quiet field that runs under the long project list.
function field() {
  const out = [];
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) out.push([(i - 63.5) * 1.7, 0, (j - 40) * 1.7, 0, 1, 1.05]);
  out.unit = 1.7;
  return out;
}

// About: most of this gets built late at night.
function moon() {
  const r = random(5);
  const out = [];
  for (let x = -19; x <= 19; x++)
    for (let y = -19; y <= 19; y++)
      for (let z = -9; z <= 9; z++) {
        const crater = Math.hypot(x + 11, y + 6, z - 7) < 4 || Math.hypot(x + 4, y + 14, z - 5) < 3.2 || Math.hypot(x + 13, y - 5, z - 6) < 2.6;
        if (Math.hypot(x, y, z * 2) <= 18.6 && Math.hypot(x - 9, y - 5) > 15.4 && !crater) out.push([x, y, z, 0, 1, 1]);
      }
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28;
    const d = 12 + r() * 22;
    const s = 0.5 + r() * 0.9;
    out.push([6 + Math.cos(a) * d * 0.9, 3 + Math.sin(a) * d * 0.75, (r() - 0.5) * 16, i % 4 === 0 ? 1 : 0, 1, s]);
  }
  return out;
}

/* ---------- the shot list ---------- */

// One shot per stop on the page. The camera moves from `from` to `to` as you scroll.
//   az, el: angle around and above the model, in degrees   d: distance   y: height it looks at
//   lens: field of view   side: where the model sits in frame (-1 left, 0 center, 1 right)
//   light: [angle, height] of the spotlight, in degrees    f: aperture, higher is blurrier
export const FORMS = [
  { make: mark, side: 0, v: 0.24, light: [198, 36], f: 0.9, from: { az: -20, el: 2, d: 134, y: 21, lens: 30 }, to: { az: 12, el: 7, d: 92, y: 21, lens: 30 } },
  { make: cases, side: 1, x: 0.56, light: [214, 30], f: 1.3, from: { az: -52, el: 11, d: 44, y: 4, lens: 34 }, to: { az: -26, el: 38, d: 90, y: 1, lens: 34 } },
  { make: chess, side: -1, light: [150, 36], f: 1.1, from: { az: 10, el: 3, d: 44, y: 30, lens: 32 }, to: { az: 38, el: 21, d: 96, y: 17, lens: 32 } },
  { make: lora, side: 1, light: [222, 38], f: 1, from: { az: -62, el: 3, d: 58, y: 18, lens: 34 }, to: { az: -26, el: 9, d: 92, y: 18, lens: 34 } },
  { make: sponge, side: -1, light: [168, 40], f: 1.2, from: { az: 4, el: 4, d: 38, y: 14, lens: 40 }, to: { az: 40, el: 24, d: 82, y: 13, lens: 32 } },
  { make: sheet, side: 1, light: [216, 34], f: 1.2, from: { az: -46, el: 8, d: 40, y: 38, lens: 32 }, to: { az: -20, el: 6, d: 114, y: 23.5, lens: 32 } },
  { make: frames, side: -1, span: 72, light: [160, 36], f: 0.9, from: { az: 42, el: 3, d: 54, y: 13, lens: 36 }, to: { az: 12, el: 7, d: 100, y: 13, lens: 34 } },
  { make: digits, side: 1, light: [200, 26], f: 1.4, from: { az: -30, el: 5, d: 42, y: 8, lens: 40 }, to: { az: 6, el: 30, d: 78, y: 5, lens: 34 } },
  { make: sorted, side: -1, light: [150, 42], f: 1, from: { az: 16, el: 1.5, d: 62, y: 33, lens: 34 }, to: { az: 34, el: 13, d: 104, y: 21, lens: 32 } },
  { make: field, side: 0, light: [184, 14], f: 0.8, from: { az: -6, el: 9, d: 78, y: 8, lens: 36 }, to: { az: 8, el: 13, d: 78, y: 8, lens: 36 }, dim: 0.62, wave: 1, base: 1 },
  { make: moon, side: 1, light: [128, 44], f: 0.8, from: { az: -16, el: 1.5, d: 110, y: 25, lens: 32 }, to: { az: 6, el: 4, d: 92, y: 27, lens: 32 }, base: 31 },
  { make: mark, side: 1, light: [208, 34], f: 1, from: { az: -44, el: 5, d: 78, y: 21, lens: 32 }, to: { az: -26, el: 3, d: 108, y: 22, lens: 32 } },
];
FORMS.forEach((form, i) => (form.stop = i));

/* ---------- baking ---------- */

export function bake(index, target) {
  let cubes = FORMS[index].make();
  const unit = cubes.unit || 1;
  const r = random(index * 31 + 3);

  let min = [1e9, 1e9, 1e9];
  let max = [-1e9, -1e9, -1e9];
  for (const c of cubes)
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], c[k]);
      max[k] = Math.max(max[k], c[k]);
    }
  // Stand the model on the floor.
  FORMS[index].lift = FORMS[index].base ?? unit / 2 - min[1];

  const pad = 4;
  const o = min.map((n) => Math.floor(n / unit) - pad);
  const s = max.map((n, k) => Math.ceil(n / unit) - o[k] + pad + 1);
  const fill = new Uint8Array(s[0] * s[1] * s[2]);
  const hot = new Uint8Array(fill.length);
  const at = (x, y, z) => x + s[0] * (y + s[1] * z);
  const cell = (c) => [Math.round(c[0] / unit) - o[0], Math.round(c[1] / unit) - o[1], Math.round(c[2] / unit) - o[2]];
  for (const c of cubes) {
    const i = at(...cell(c));
    fill[i] = 1;
    if (c[3]) hot[i] = 1;
  }

  // Cubes nobody can see are not worth drawing.
  cubes = cubes.filter((c) => {
    const i = at(...cell(c));
    return !(fill[i - 1] && fill[i + 1] && fill[i - s[0]] && fill[i + s[0]] && fill[i - s[0] * s[1]] && fill[i + s[0] * s[1]]);
  });
  if (cubes.length > COUNT) {
    if (import.meta.env?.DEV) console.warn('form', index, 'has', cubes.length, 'cubes, limit', COUNT);
    cubes.length = COUNT;
  }

  // Pair cubes top to top between models, with enough noise to feel loose.
  cubes = cubes.map((c) => [c, c[1] + (r() - 0.5) * 14]).sort((a, b) => b[1] - a[1]).map((p) => p[0]);

  const { pos, look, open } = target;
  const base = index * COUNT * 4;
  const slotOf = new Int32Array(COUNT).fill(-1);
  cubes.forEach((_, i) => (slotOf[Math.floor((i * COUNT) / cubes.length)] = i));

  const seen = new Array(cubes.length);
  for (let n = 0; n < COUNT; n++) {
    const real = slotOf[n] >= 0;
    const id = real ? slotOf[n] : Math.floor(r() * cubes.length);
    const c = cubes[id];
    const p = base + n * 4;
    let l = seen[id];
    if (!l) l = seen[id] = light(c);
    pos[p] = c[0];
    pos[p + 1] = c[1];
    pos[p + 2] = c[2];
    pos[p + 3] = real ? c[5] * 0.965 : 0;
    look[p] = c[3] ? 1 : 0;
    look[p + 1] = c[4];
    look[p + 2] = l.glow;
    open[p] = l.dir[0];
    open[p + 1] = l.dir[1];
    open[p + 2] = l.dir[2];
    open[p + 3] = l.ao;
  }

  function light(c) {
    const [x, y, z] = cell(c);
    let hit = 0;
    let total = 0;
    let glow = 0;
    const dir = [0, 0, 0];
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++) {
          const d2 = i * i + j * j + k * k;
          if (!d2 || d2 > 10) continue;
          const w = 1 / d2;
          total += w;
          const q = at(x + i, y + j, z + k);
          if (fill[q]) {
            hit += w;
            const f = w / Math.sqrt(d2);
            dir[0] -= i * f;
            dir[1] -= j * f;
            dir[2] -= k * f;
          }
          if (hot[q]) glow += w;
        }
    return { ao: 1 - hit / total, dir: dir.map((n) => n / total), glow: Math.min(1, (glow / total) * 2.2) };
  }
  return cubes.length;
}
