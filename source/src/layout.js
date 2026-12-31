// Where everything sits on the board. Shared by the 3D world and the HTML map,
// so this file must not import three.js.

export const BOARD = { x0: -80, x1: 80, z0: -86, z1: 42 };

// The signal visits these in order. x runs right, z runs toward the viewer.
export const STOPS = [
  { id: 'top', x: 0, z: 0 },
  { id: 'honelm', x: 34, z: 6 },
  { id: 'lumenquill', x: 60, z: -22 },
  { id: 'billet', x: 42, z: -56 },
  { id: 'glsl-stress', x: 8, z: -44 },
  { id: 'paper-drive', x: -26, z: -64 },
  { id: 'gigapixelcam', x: -60, z: -44 },
  { id: 'pi-cpu-gpu', x: -52, z: -10 },
  { id: 'siftai', x: -30, z: 19 },
  { id: 'contact', x: 8, z: 41 },
];

// Circuit traces only turn by 45 degrees: straight, diagonal, straight.
export function route45(a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const diag = Math.min(Math.abs(dx), Math.abs(dz));
  const alongX = Math.abs(dx) > Math.abs(dz);
  const straight = (Math.max(Math.abs(dx), Math.abs(dz)) - diag) / 2;
  const sx = Math.sign(dx);
  const sz = Math.sign(dz);
  const p1 = alongX ? [a.x + sx * straight, a.z] : [a.x, a.z + sz * straight];
  const p2 = [p1[0] + sx * diag, p1[1] + sz * diag];
  return [[a.x, a.z], p1, p2, [b.x, b.z]];
}

const pts = [[STOPS[0].x, STOPS[0].z]];
const dist = [0];
let total = 0;
for (let i = 1; i < STOPS.length; i++) {
  for (const p of route45(STOPS[i - 1], STOPS[i]).slice(1)) {
    const q = pts[pts.length - 1];
    const step = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (step < 0.01) continue;
    total += step;
    pts.push(p);
  }
  dist.push(total);
}

export const PATH = pts;
export const STOP_DIST = dist;
export const PATH_LENGTH = total;
