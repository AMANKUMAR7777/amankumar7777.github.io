// Everything you can ride on: open land, roads, roundabouts and town streets. All of it shares one land shader, so verges run into fields without a seam.
import * as T from 'three';
import { worldly, G, BEAM_GLSL } from './env.js';
import { PITCH, STREET } from './map.js';

export const WRAP = 5760;                 // world texture coordinates repeat after this many metres; every texture scale below divides it
export function noiseTexture(n = 256) {      // tiling value noise, four different octave mixes in RGBA
  const d = new Uint8Array(n * n * 4); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) { const acc = new Float32Array(n * n); let tot = 0;
    for (let o = [2, 3, 4, 5][c], a = 1; o < 8; o++, a *= .55) { const g = 1 << o, v = Float32Array.from({ length: g * g }, R); tot += a;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * g, Y = y / n * g, i = X | 0, j = Y | 0, s = t => t * t * (3 - 2 * t), u = s(X - i), w = s(Y - j), A = v[j * g + i], B = v[j * g + (i + 1) % g], C = v[((j + 1) % g) * g + i], D = v[((j + 1) % g) * g + (i + 1) % g]; acc[y * n + x] += a * (A + (B - A) * u + (C - A) * w + (A - B - C + D) * u * w); } }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.min(255, Math.max(0, ((acc[i] / tot - .5) * 1.7 + .5) * 255)); }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}


const LAND = /* glsl */`
  uniform sampler2D tG, tGn, tF, tFn, tR, tRn, tS, tN; uniform vec3 uOrg; uniform float uWet, uLamps, uTime;
  float gRoad, gPuddle, gPaint, gRough, gLandR; vec3 gN; vec2 gLN;
  float band(float x, float c, float w){ float f = fwidth(x) + 1e-4; return clamp((w - abs(x - c)) / f + .5, 0., 1.) * min(1., 2. * w / f + .15); }
  vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  vec2 ripples(vec2 p){ vec2 r = vec2(0.); for (int i = 0; i < 2; i++) { vec2 c = floor(p), f = fract(p) - .5, h = hash2(c + float(i) * 17.); float t = fract(uTime * (1.1 + h.x * .6) + h.y); vec2 q = f - (h - .5) * .5; float d = length(q); r += q / (d + 1e-3) * sin((d - t * .42) * 60.) * exp(-abs(d - t * .42) * 26.) * (1. - t); p = p * 1.37 + 5.3; } return r; }
  // b: forest, farmland, rock, beach
  vec3 land(vec2 p, vec4 b, float h, float ny, float dist){
    vec4 n1 = texture2D(tN, p / 96.), n2 = texture2D(tN, p / 7.2), n3 = texture2D(tN, p / 720.), n4 = texture2D(tN, p.yx / 28.8);
    vec2 ug = p / 4.; vec3 g1 = texture2D(tG, ug).rgb, g2 = texture2D(tG, p.yx / 18.).rgb; vec3 gr = g1 * mix(vec3(1.), g2 / vec3(.33, .25, .12), .4);
    gr = mix(gr, vec3(dot(gr, vec3(.3, .5, .2))) * vec3(1.02, 1.05, .34), .55); gr *= vec3(1.36, 1.6, .36) * (.55 + .5 * n1.r + .5 * n3.g); gr *= mix(vec3(1.), vec3(1.25, 1.1, .8), smoothstep(.45, .8, n3.b));
    vec2 nm = texture2D(tGn, ug).xy * 2. - 1.; float fade = 1. / (1. + dist * .03); gLandR = .93;
    // farmland: warped parcels, each with its own crop and drilling direction
    float fw = b.y * smoothstep(.35, .6, b.y + (n2.r - .5) * .3); if (fw > .01) {
      vec2 q = p + (n3.rg - .5) * 34.; float row = floor(q.y / 160.); q.x += row * 77.; vec2 id = vec2(floor(q.x / 240.), row), f = vec2(mod(q.x, 240.), mod(q.y, 160.)); vec2 r = hash2(mod(id, vec2(24., 36.)) + 3.7); float along = r.y < .5 ? p.x : p.y;
      vec3 crop = r.x < .28 ? vec3(.075, .105, .026) : r.x < .5 ? vec3(.25, .185, .08) : r.x < .6 ? vec3(.14, .092, .058) : r.x < .66 ? vec3(.3, .25, .03) : vec3(-1.);
      float e = min(min(f.x, 240. - f.x), min(f.y, 160. - f.y)); float inside = smoothstep(2.2, 3.4, e + (n2.g - .5) * 1.5);
      if (crop.x >= 0.) { float w = fwidth(along) / .72, rowS = .5 + .5 * sin(along * 8.7266); rowS = mix(rowS, .5, clamp(w * 1.6, 0., 1.)); crop *= (.62 + .7 * n2.a) * (.8 + .4 * n1.g) * (.72 + .56 * rowS); float tl = band(mod(along, 24.), 11.1, .2) + band(mod(along, 24.), 12.9, .2); crop *= 1. - .45 * min(1., tl); crop = mix(crop, crop * g1 / vec3(.33, .25, .12), .35); gr = mix(gr, crop, inside * fw); nm = mix(nm, nm * .5 + (r.y < .5 ? vec2(1., 0.) : vec2(0., 1.)) * cos(along * 8.7266) * .5 * (1. - clamp(w * 2., 0., 1.)), inside * fw); } }
    vec3 fo = texture2D(tF, p / 4.5).rgb * vec3(.6, .6, .48) * (.7 + .5 * n1.g); fo = mix(fo, vec3(.03, .037, .016) * (.6 + .9 * n4.g), smoothstep(150., 700., dist)); float k = smoothstep(.35, .65, b.x + (n2.b - .5) * .35); gr = mix(gr, fo, k); nm = mix(nm, texture2D(tFn, p / 4.5).xy * 2. - 1., k);
    // rock on high or steep ground, snow above it, sand by the water
    float rk = clamp(max(smoothstep(.3, .7, b.z + (n1.a - .5) * .7), smoothstep(.8, .68, ny + (n2.g - .5) * .12) * smoothstep(5000., 1500., dist)), 0., 1.) * (1. - b.w);
    if (rk > .004) { vec2 ur = p / 14.4; vec3 r1 = texture2D(tR, ur).rgb, r2 = texture2D(tR, p.yx / 72.).rgb; vec3 rc = mix(vec3(dot(r1, vec3(.3, .5, .2))), r1, .35) * (.6 + 1.6 * dot(r2, vec3(.33))) * vec3(.95, .94, .92) * 1.15; gr = mix(gr, rc, rk); vec3 rn = texture2D(tRn, ur).rgb; nm = mix(nm, (rn.xy * 2. - 1.) * 1.6, rk); gLandR = mix(gLandR, .8, rk);
      float sn = smoothstep(495., 585., h + (n1.g - .5) * 120. + (n3.a - .5) * 90. + (n2.r - .5) * 26.) * mix(smoothstep(.62, .82, ny + (n2.a - .5) * .15), .8, smoothstep(700., 3000., dist)); gr = mix(gr, vec3(.72, .76, .8) * (.9 + .1 * n2.g), sn); nm *= 1. - .8 * sn; gLandR = mix(gLandR, .62, sn); }
    float sd = smoothstep(.35, .65, b.w + (n2.a - .5) * .4); vec3 sc = texture2D(tS, p / 6.).rgb * vec3(1.05, .93, .72) * (.75 + .5 * n1.r); sc *= mix(.5, 1., smoothstep(.1, 1.1, h + n2.g * .4)); gr = mix(gr, sc, sd); nm = mix(nm, (n2.rg - .5) * .5, sd); gLandR = mix(gLandR, .75, sd);
    gr *= mix(1., .62, uWet); gLandR = mix(gLandR, gLandR - .2, uWet); gLN = nm * 1.1 * fade; return gr; }`;
const TARMAC = /* glsl */`
  uniform sampler2D tA, tAn, tRef; uniform float uRef; vec3 gAn;
  // p: across and along the road. Two scales of the same scan hide the tiling.
  vec3 tarmac(vec2 p, float track, float oil, vec4 n1, vec4 n2, vec4 n3){
    vec2 ua = p / 3.; vec3 a1 = texture2D(tA, ua).rgb, a2 = texture2D(tA, vec2(p.y, -p.x) / 8. + .37).rgb; gAn = texture2D(tAn, ua).rgb;
    vec3 c = a1 * mix(vec3(1.), a2 / .0165, .55) * 2.6; c = mix(c, vec3(dot(c, vec3(.33))), .6); c *= .72 + .56 * n1.g; c *= .8 + .4 * n3.r; c *= 1. - .2 * track * (.6 + .8 * n1.r) - .24 * oil * n1.a;
    float cr = abs(texture2D(tN, p.xy / vec2(9., 24.)).a - .5 + (n2.a - .5) * .12); return c * (1. - .6 * smoothstep(.012, .004, cr) * smoothstep(.62, .75, n3.b)); }
  vec3 finish(vec3 ground, vec3 road, vec2 p, float track, float pud, float dist, vec4 n1){
    gPaint *= gRoad; gPuddle = pud * uWet * gRoad; float wet = uWet * (.65 + .35 * n1.a); road *= mix(1., .5, wet); float fade = 1. / (1. + dist * .03);
    gN = (gAn * 2. - 1.) * .85 * (1. - .65 * gPaint) * (1. - .55 * wet) * fade; gN.xy *= 1. - .93 * gPuddle;
    if (uWet > .1 && dist < 26.) gN.xy += ripples(p * 3.1) * .55 * uWet * (.25 + .75 * gPuddle) * (1. - dist / 26.);
    float rr = mix(.72 + gAn.b * .24 - .1 * track, .55, gPaint); rr = mix(rr, .34, wet * .9); rr = mix(rr, .035, gPuddle); gRough = mix(gLandR, rr, gRoad); return mix(ground, road, gRoad); }`;

const BODY = {
  land: 'vec2 wp = vW.xz + uOrg.xz; gRoad = gPuddle = gPaint = 0.; gN = vec3(0.); float lampE = 0.; diffuseColor.rgb = land(wp, vB, vW.y + uOrg.y, normalize(vNw).y, length(vViewPosition)); gRough = gLandR;',
  road: `float x = vRoad.x, s = vRoad.y, ax = abs(x), dist = length(vViewPosition); int type = int(vRoad.w + .5); bool mw = type == 0; vec2 wp = vW.xz + uOrg.xz; float half_ = mw ? 17.1 : type == 1 ? 4. : type == 2 ? 3.2 : 2.9;
    vec4 n1 = texture2D(tN, vec2(x / 24., s / 96.)), n2 = texture2D(tN, vec2(x / 3.2, s / 7.2)), n3 = texture2D(tN, vec2(x / 72., s / 288.));
    float edge = half_ + (n2.g - .5) * (type == 2 ? .7 : .4), inner = mw ? 2.25 - (n2.b - .5) * .3 : -1.; gRoad = smoothstep(.06, -.06, ax - edge) * (mw ? smoothstep(-.06, .06, ax - inner) : 1.);
    float lane = mw ? (ax - 3.05) / 3.75 : type == 3 ? .5 + x / 3.75 : ax / (half_ - .15), li = floor(lane), lf = fract(lane) - .5, inLane = mw ? step(0., lane) * step(lane, 3.) : step(lane, 1.) * step(0., lane);
    float track = exp(-pow((abs(lf) - .235) * 9.5, 2.)) * inLane, oil = exp(-lf * lf * 60.) * inLane; vec3 asph = tarmac(vec2(x, s), track, oil, n1, n2, n3);
    if (mw) { float sh = step(14.45, ax); asph *= mix(1., 1.35, sh * (.5 + .5 * n1.r)); asph += sh * .004 * n2.a; } else if (type == 2) asph = asph * 1.3 + .004 * n2.a;
    float seam = mw ? max(max(band(ax, 6.93, .012), band(ax, 10.68, .012)), band(mod(s + li * 23. + 9., 144.), 40. + li * 11. + (n2.a - .5) * .1, .02) * inLane) : band(x, .12, .012) * (type == 3 ? 0. : 1.); asph *= 1. - .6 * seam;
    float pk = mw ? li : sign(x) + 4.; asph *= 1. - .28 * step(.5, texture2D(tN, vec2(pk * .37 + .11, floor(s / 36.) * .173)).g - .19) * inLane * step(.12, abs(fract(s / 36.) - .5)) * step(abs(lf), .47);
    float per = mw ? 18. : 12., on = mw ? 6. : 4., dash = smoothstep(-.02, .02, mod(s, per)) * step(mod(s, per), on); dash = mix(dash, on / per, clamp(fwidth(s) / per * 3., 0., 1.));
    if (mw) gPaint = max(max(band(ax, 3.05, .075), band(ax, 14.3, .15)), dash * max(band(ax, 6.8, .075), band(ax, 10.55, .075))); else gPaint = max(band(ax, half_ - (type == 3 ? .32 : .24), type == 2 ? .05 : .065), type == 3 ? 0. : dash * band(x, 0., .06));
    float worn = smoothstep(.1, .5, n2.g * .55 + n1.b * .5 + gAn.b * .12 - .12); gPaint *= mix(.35, .96, worn) * (type == 2 ? .75 : 1.); vec3 road = mix(asph, vec3(.46, .46, .44) * (.75 + .35 * n1.g), gPaint);
    float lx = mw ? ax - 3.2 : x - half_ + .6, ls = mod(s, 36.) - 18.; float lampE = uLamps * vRoad.z / pow(1. + (ls * ls + lx * lx) / 60., 1.7);
    vec3 gr = land(wp, vB, 90., 1., dist); gr = mix(gr, vec3(.085, .075, .062) * (.5 + n2.a), smoothstep(1.1, .1, ax - edge) * step(edge - .3, ax) * .75);
    float pud = smoothstep(.52, .8, n1.g * .62 + n3.g * .22 + .22 * track + .2 * smoothstep(half_ - 3.3, half_ - .3, ax)); diffuseColor.rgb = finish(gr, road, vec2(x, s), track, pud, dist, n1);`,
  disc: `float r = vRoad.x, a = vRoad.y, dist = length(vViewPosition); vec2 wp = vW.xz + uOrg.xz, p = vec2(cos(a), sin(a)) * r; vec4 n1 = texture2D(tN, p / 57.6), n2 = texture2D(tN, p / 7.2), n3 = texture2D(tN, p / 150. + .3);
    gRoad = smoothstep(-.05, .05, r - 9.) * smoothstep(.1, -.1, r - 19. - (n2.g - .5) * .3); float t = r - 14., track = exp(-pow((abs(t) - .85) * 2.4, 2.)), oil = exp(-t * t * 4.); vec3 asph = tarmac(p, track, oil, n1, n2, n3);
    float sa = a * 18.6; gPaint = band(r, 18.55, .11) * step(fract(sa / 1.5), .5) + band(r, 9.55, .06); gPaint *= .85 * smoothstep(.1, .5, n2.g * .55 + n1.b * .5); vec3 road = mix(asph, vec3(.44), gPaint);
    float lampE = uLamps * .55 * vRoad.z; vec3 gr = land(wp, vB, 90., 1., dist); gr = mix(gr, vec3(.2, .195, .185) * (.7 + .5 * n2.a), smoothstep(8.45, 8.5, r) * step(r, 9.05)); float pud = smoothstep(.55, .8, n1.g * .7 + n3.g * .3 + .15 * track); diffuseColor.rgb = finish(gr, road, p, track, pud, dist, n1);`,
  // u, v: town grid. Streets, kerbs, pavements and gardens come straight from the grid distance.
  town: `vec2 p = vRoad.xy; float g = vB.x * 255., dist = length(vViewPosition), P = ${PITCH.toFixed(1)}, S = ${STREET.toFixed(1)}; vec2 wp = vW.xz + uOrg.xz, near = (fract(p / P + .5) - .5) * P, an = abs(near), id = floor(p / P + .5); float lim = g * P + S;
    float inU = step(abs(p.x), lim), inV = step(abs(p.y), lim), mainU = step(abs(id.x), .5), mainV = step(abs(id.y), .5); float du = an.x + 1e3 * (1. - max(inV, mainU)) * 1. + 1e3 * (1. - inU), dv = an.y + 1e3 * (1. - max(inU, mainV)) + 1e3 * (1. - inV); float d = min(du, dv); bool alongV = du < dv; vec2 q = alongV ? vec2(near.x, p.y) : vec2(near.y, p.x); float cross_ = alongV ? an.y : an.x, main_ = alongV ? mainU : mainV;
    vec4 n1 = texture2D(tN, p / 57.6), n2 = texture2D(tN, p / 7.2), n3 = texture2D(tN, p / 150. + .3); vec2 cr = max(vec2(0.), vec2(S + 3.) - vec2(max(du, dv), d)); float corner = d - S; if (max(du, dv) < S + 3. ) corner = min(corner, 3. - length(cr)); 
    gRoad = smoothstep(.03, -.03, corner); float lf = abs(q.x) - 2.1, track = exp(-pow((abs(lf) - .75) * 2.6, 2.)) * step(6., cross_), oil = exp(-lf * lf * 5.); vec3 asph = tarmac(q, track, oil, n1, n2, n3) * (main_ > .5 ? 1. : 1.12);
    float dash = step(mod(q.y, 6.), 3.); dash = mix(dash, .5, clamp(fwidth(q.y) * .5, 0., 1.)); float zebra = main_ * step(8.6, cross_) * step(cross_, 11.8) * step(fract(q.x), .5); gPaint = max(main_ * band(q.x, 0., .06) * dash * step(13.5, cross_), zebra) * .85 * smoothstep(.1, .5, n2.g * .55 + n1.b * .5); vec3 road = mix(asph, vec3(.44), gPaint);
    vec3 gr = land(wp, vec4(0.), 90., 1., dist); float built = step(max(abs(p.x), abs(p.y)), lim + 3.2); float pav = max(built * smoothstep(3.25, 3.15, d - S), main_ * smoothstep(1.7, 1.6, d - S)); vec2 bl = abs(fract(p / P) - .5) * P; vec2 bk = floor(p / P); float core = max(step(abs(bk.x) + abs(bk.y), .5), step(2.5, g) * step(length(bk + .5), g * .62)); 
    vec2 sl = fract(p / vec2(.6)); float jo = clamp(fwidth(p.x + p.y) * 2., 0., 1.), joint = mix(max(step(sl.x, .035), step(sl.y, .035)), .07, jo); vec3 slab = vec3(.15, .147, .14) * (.75 + .3 * n2.a + .2 * n1.r) * (1. - .45 * joint); vec2 co = fract(p / .14 + vec2(0., .5) * step(.5, fract(p.x / .28))) - .5; vec3 cob = vec3(.095, .09, .085) * (.7 + .5 * n2.g) * mix(1. - .5 * smoothstep(.34, .46, max(abs(co.x), abs(co.y))), .8, jo);
    gr = mix(gr, cob, core * built); gr = mix(gr, slab, pav); gr = mix(gr, vec3(.23, .225, .215) * (.8 + .3 * n2.a), smoothstep(.02, .03, corner) * smoothstep(.2, .19, corner)); gLN *= 1. - max(pav, core * built); gLandR = mix(gLandR, .78 - .3 * uWet, pav);
    vec2 lp = vec2(q.y, abs(q.x)); float ls = mod(q.y + 21.5, 43.) - 21.5; float lampE = uLamps * built * 6. / pow(1. + (ls * ls + pow(lp.y - 2.4, 2.)) / 70., 1.5);
    float pud = smoothstep(.55, .8, n1.g * .7 + n3.g * .3 + .15 * track + .25 * smoothstep(3., 4.2, abs(q.x))); diffuseColor.rgb = finish(gr, road, q.xy, track, pud, dist, n1);`,
};

const shared = { tRef: { value: null }, uRefM: { value: new T.Matrix4() }, uRef: { value: 0 }, uOrg: { value: new T.Vector3() } };
export function surface(kind, tex) {
  const land = kind === 'land', U = { ...shared, tG: { value: tex.grass_col }, tGn: { value: tex.grass_nrm }, tF: { value: tex.forest_col }, tFn: { value: tex.forest_nrm }, tR: { value: tex.rock_col }, tRn: { value: tex.rock_nrm }, tS: { value: tex.sand_col }, tN: { value: tex.noise }, tA: { value: tex.asphalt_col }, tAn: { value: tex.asphalt_nrm } };
  const m = worldly(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'g-' + kind, uniforms: U,
    vert: v => v.replace('#include <common>', `#include <common>\n ${land ? '' : 'attribute vec4 aRoad; varying vec4 vRoad;'} attribute vec4 aB; varying vec4 vB; varying vec3 vW, vNw; varying vec4 vRefP; uniform mat4 uRefM;`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n ${land ? '' : `{ vec4 q = mvPosition; q.xyz *= 1. - min(.004, length(q.xyz) * ${kind === 'road' ? '1.3e-5' : '1.1e-5'}); gl_Position = projectionMatrix * q; }`}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n ${land ? '' : 'vRoad = aRoad;'} vB = aB; vNw = mat3(modelMatrix) * normal; vW = (modelMatrix * vec4(position, 1.)).xyz; vRefP = uRefM * vec4(vW, 1.);`),
    frag: f => f.replace('#include <common>', `#include <common>\n ${land ? '' : 'varying vec4 vRoad;'} varying vec4 vB, vRefP; varying vec3 vW, vNw; ${BEAM_GLSL} ${LAND} ${land ? '' : TARMAC}`)
      .replace('#include <map_fragment>', BODY[kind])
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `{ vec3 w = vec3(gLN.x, 0., gLN.y) * (1. - gRoad); ${land ? '' : `vec2 rp = ${kind === 'disc' ? 'vec2(cos(vRoad.y), sin(vRoad.y)) * vRoad.x' : kind === 'town' ? 'q' : 'vRoad.xy'}; vec3 dpx = dFdx(vW), dpy = dFdy(vW); vec2 dx_ = dFdx(rp), dy_ = dFdy(rp);
          vec3 tx = normalize(dpx * dy_.y - dpy * dx_.y + 1e-9), ty = normalize(dpy * dx_.x - dpx * dy_.x + 1e-9); float sg = sign(dx_.x * dy_.y - dy_.x * dx_.y); w += (tx * gN.x + ty * gN.y) * sg * gRoad;`} normal = normalize(normal + (viewMatrix * vec4(w, 0.)).xyz); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        vec3 lampC = vec3(1., .72, .42) * lampE * .55; vec3 beamC = vec3(.93, .97, 1.) * beamAt(vW); reflectedLight.directDiffuse += (lampC + beamC * (1. + gPaint * 5.)) * diffuseColor.rgb;
        ${land ? '' : `float cosV = max(dot(normalize(normal), normalize(vViewPosition)), .0); reflectedLight.directSpecular += lampC * uWet * .05 * pow(1. - cosV, 3.) * (.4 + gPuddle * 2.);
        if (uRef > 0. && gRoad > 0.) { vec2 ruv = vRefP.xy / vRefP.w; vec3 nv = normal - normalize(vNormal); ruv += vec2(nv.x * .06, abs(nv.y) * .02 + nv.z * .05) * (1.2 - gPuddle);
          float blur = mix(3.6, .6, gPuddle); vec3 rc = textureLod(tRef, ruv, blur).rgb * .5 + textureLod(tRef, ruv + vec2(0., .012 * blur), blur + .6).rgb * .3 + textureLod(tRef, ruv - vec2(0., .02 * blur), blur + 1.).rgb * .2;
          float fr = .02 + .98 * pow(1. - cosV, 5.); float k = uRef * gRoad * mix(.62, 1., gPuddle); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, rc * fr, k); }`}`) });
  m.userData.U = U; return m;
}
export const mirror = shared;             // the wet-road mirror image and the world origin, common to all surfaces
