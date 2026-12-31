// The road is an endless curve described by plain functions of distance `s` (metres).
// Everything else (terrain, traffic, the bike) is placed with frame(s, x): x is metres to the right of the median.
export const CHUNK = 72;
export const LANES = [4.93, 8.68, 12.43];          // lane centres, left to right
export const EDGE_IN = 3.05, EDGE_OUT = 14.3;      // painted edge lines
export const TARMAC_IN = 2.25, TARMAC = 17.1;      // tarmac limits
export const RAIL_IN = 1.75, RAIL = 18.0;          // guard rails

export const theta = s => .42 * Math.sin(s / 1150) + .17 * Math.sin(s / 460 + 1.3) - .164;
export const curvature = s => .42 / 1150 * Math.cos(s / 1150) + .17 / 460 * Math.cos(s / 460 + 1.3);
export const height = s => 7 * Math.sin(s / 540) + 2.4 * Math.sin(s / 235 + 2);
export const slope = s => 7 / 540 * Math.cos(s / 540) + 2.4 / 235 * Math.cos(s / 235 + 2);

const STEP = 4, BACK = 100;                          // the curve is integrated once, 4 m at a time
const px = [0], pz = [0];
function extend(i) { while (px.length <= i) { const n = px.length, t = theta((n - .5 - BACK) * STEP); px.push(px[n - 1] + Math.sin(t) * STEP); pz.push(pz[n - 1] - Math.cos(t) * STEP); } }
export function centre(s, out) {
  const f = s / STEP + BACK, i = Math.max(0, Math.floor(f)), k = f - i; extend(i + 1);
  out.x = px[i] + (px[i + 1] - px[i]) * k; out.z = pz[i] + (pz[i + 1] - pz[i]) * k; return out;
}

// Deterministic randomness, so that a place looks the same whenever it is rebuilt.
export function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h1 = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export const noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const BRIDGE_EVERY = 1944, SIGN_EVERY = 1296;    // multiples of CHUNK
export const bridgeAt = s => { const n = Math.round((s - 900) / BRIDGE_EVERY); return n * BRIDGE_EVERY + 900; };
export const lit = s => noise(s / 1700 + 31.7) > .56;     // stretches of road with street lamps

// Ground height relative to the road surface.
export function terrain(x, s) {
  const a = Math.abs(x);
  if (a < TARMAC_IN) return .05 * (1 - (a / TARMAC_IN) ** 2);
  if (a < TARMAC) return -.012 * (a - TARMAC_IN);
  const side = x > 0 ? 0 : 57, t = a - TARMAC, d = s - bridgeAt(s);
  let bank = (noise(s / 130 + side) - .36) * 8 + (noise(s / 37 + side * 2) - .5) * 1.4;
  bank += (5.6 - bank) * Math.exp(-((d / 40) ** 2));
  return -.18 - .35 * smooth(.6, 2.4, t) * (1 - smooth(3, 6, t)) + bank * smooth(2.5, 19, t) + (noise(s / 11 + x / 9) - .5) * .5 * smooth(4, 12, t);
}

const c = { x: 0, z: 0 };
export function frame(s, x, out) {
  centre(s, c); const t = theta(s);
  out.x = c.x + Math.cos(t) * x; out.z = c.z + Math.sin(t) * x; out.y = height(s) + terrain(x, s); return out;
}
