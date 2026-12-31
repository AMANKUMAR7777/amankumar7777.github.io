// One material paints the whole cross-section: tarmac, paint, wear, verge and forest floor.
import * as T from 'three';
import { worldly, G, BEAM_GLSL } from './env.js';

export function noiseTexture(n = 256) {      // tiling value noise, four different octave mixes in RGBA
  const d = new Uint8Array(n * n * 4); let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) { const acc = new Float32Array(n * n); let tot = 0;
    for (let o = [2, 3, 4, 5][c], a = 1; o < 8; o++, a *= .55) { const g = 1 << o, v = Float32Array.from({ length: g * g }, R); tot += a;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * g, Y = y / n * g, i = X | 0, j = Y | 0, s = t => t * t * (3 - 2 * t), u = s(X - i), w = s(Y - j), A = v[j * g + i], B = v[j * g + (i + 1) % g], C = v[((j + 1) % g) * g + i], D = v[((j + 1) % g) * g + (i + 1) % g]; acc[y * n + x] += a * (A + (B - A) * u + (C - A) * w + (A - B - C + D) * u * w); } }
    for (let i = 0; i < n * n; i++) d[i * 4 + c] = Math.min(255, Math.max(0, ((acc[i] / tot - .5) * 1.7 + .5) * 255)); }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export function groundMaterial(tex) {
  const U = { tA: { value: tex.asphalt_col }, tAn: { value: tex.asphalt_nrm }, tG: { value: tex.grass_col }, tGn: { value: tex.grass_nrm }, tF: { value: tex.forest_col }, tFn: { value: tex.forest_nrm }, tN: { value: tex.noise },
    tRef: { value: null }, uRefM: { value: new T.Matrix4() }, uRef: { value: 0 } };
  const m = worldly(new T.MeshStandardMaterial({ roughness: 1, metalness: 0 }), { key: 'ground', uniforms: U,
    vert: v => v.replace('#include <common>', '#include <common>\n attribute vec3 aRoad; varying vec3 vRoad, vW; varying vec4 vRefP; uniform mat4 uRefM;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vRoad = aRoad; vW = (modelMatrix * vec4(position, 1.)).xyz; vRefP = uRefM * vec4(vW, 1.);'),
    frag: f => f.replace('#include <common>', `#include <common>
      varying vec3 vRoad, vW; varying vec4 vRefP; uniform sampler2D tA, tAn, tG, tGn, tF, tFn, tN, tRef; uniform float uWet, uRef, uLamps, uTime; ${BEAM_GLSL}
      float gPuddle, gPaint, gRoad; vec3 gN; float gRough;
      float band(float x, float c, float w){ float f = fwidth(x) + 1e-4; return clamp((w - abs(x - c)) / f + .5, 0., 1.) * min(1., 2. * w / f + .15); }
      vec2 hash2(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      vec2 ripples(vec2 p){ vec2 r = vec2(0.); for (int i = 0; i < 2; i++) { vec2 c = floor(p), f = fract(p) - .5, h = hash2(c + float(i) * 17.); float t = fract(uTime * (1.1 + h.x * .6) + h.y); vec2 q = f - (h - .5) * .5; float d = length(q); r += q / (d + 1e-3) * sin((d - t * .42) * 60.) * exp(-abs(d - t * .42) * 26.) * (1. - t); p = p * 1.37 + 5.3; } return r; }`)
      .replace('#include <map_fragment>', `
        float x = vRoad.x, s = vRoad.y, ax = abs(x), dist = length(vViewPosition);
        vec4 n1 = texture2D(tN, vec2(x / 24., s / 96.)), n2 = texture2D(tN, vec2(x / 3.2, s / 7.2)), n3 = texture2D(tN, vec2(x / 72., s / 288.));
        float edge = 17.1 + (n2.g - .5) * .5, inner = 2.25 - (n2.b - .5) * .3;
        gRoad = smoothstep(.06, -.06, ax - edge) * smoothstep(-.06, .06, ax - inner);
        // --- tarmac: two scales of the same scan hide the tiling
        vec2 ua = vec2(x, s) / 3.; vec3 a1 = texture2D(tA, ua).rgb, a2 = texture2D(tA, vec2(s, -x) / 8. + .37).rgb;
        vec3 an = texture2D(tAn, ua).rgb; vec3 asph = a1 * mix(vec3(1.), a2 / .0165, .55) * 2.6; asph = mix(asph, vec3(dot(asph, vec3(.33))), .6);
        asph *= .72 + .56 * n1.g; asph *= mix(1., .8 + .4 * n3.r, 1.);
        float lane = (ax - 3.05) / 3.75, li = floor(lane), lf = fract(lane) - .5; float inLane = step(0., lane) * step(lane, 3.);
        float track = exp(-pow((abs(lf) - .235) * 9.5, 2.)) * inLane, oil = exp(-lf * lf * 60.) * inLane;
        asph *= 1. - .2 * track * (.6 + .8 * n1.r) - .24 * oil * n1.a; asph *= mix(1., 1.35, step(14.45, ax) * (.5 + .5 * n1.r)); asph += step(14.45, ax) * .004 * n2.a;
        float seam = max(band(ax, 6.93, .012), band(ax, 10.68, .012)); seam = max(seam, band(mod(s + li * 23. + 9., 144.), 40. + li * 11. + (n2.a - .5) * .1, .02) * inLane);
        float cr = abs(texture2D(tN, vec2(x / 9., s / 24.)).a - .5 + (n2.a - .5) * .12); float crack = smoothstep(.012, .004, cr) * smoothstep(.62, .75, n3.b); asph *= 1. - .6 * max(seam, crack);
        float patchy = step(.5, texture2D(tN, vec2(li * .37 + .11, floor(s / 36.) * .173)).g - .19) * inLane * step(.12, abs(fract(s / 36.) - .5)) * step(abs(lf), .47); asph *= 1. - .28 * patchy;
        // --- paint
        float dash = smoothstep(-.02, .02, mod(s, 18.)) * step(mod(s, 18.), 6.);
        float df = fwidth(s) / 18.; dash = mix(dash, .333, clamp(df * 3., 0., 1.));
        gPaint = max(max(band(ax, 3.05, .075), band(ax, 14.3, .15)), dash * max(band(ax, 6.8, .075), band(ax, 10.55, .075)));
        float worn = smoothstep(.1, .5, n2.g * .55 + n1.b * .5 + a1.r * 6. - .12); gPaint *= mix(.35, .96, worn);
        vec3 road = mix(asph, vec3(.46, .46, .44) * (.75 + .35 * n1.g), gPaint);
        gPaint *= gRoad;
        // --- verge
        vec2 ug = vec2(x, s) / 4.; vec3 g1 = texture2D(tG, ug).rgb, g2 = texture2D(tG, vec2(s, x) / 18.).rgb; vec3 gr = g1 * mix(vec3(1.), g2 / vec3(.33, .25, .12), .4);
        gr = mix(gr, vec3(dot(gr, vec3(.3, .5, .2))) * vec3(1.02, 1.05, .34), .55); gr *= vec3(.44, .5, .3) * (.6 + .7 * n1.r); float deep = smoothstep(27., 38., ax + n1.g * 8. - 4.); vec3 fo = texture2D(tF, vec2(x, s) / 4.5).rgb * vec3(.34, .36, .32); gr = mix(gr, fo, deep);
        gr = mix(gr, vec3(.085, .075, .062) * (.5 + n2.a), smoothstep(1.1, .1, ax - edge) * step(edge - .3, ax) * .75);
        // --- water
        float pud = smoothstep(.52, .8, n1.g * .62 + n3.g * .22 + .22 * track + .2 * smoothstep(13.8, 16.8, ax)); gPuddle = pud * uWet * gRoad;
        float wet = uWet * (.65 + .35 * n1.a); road *= mix(1., .5, wet); gr *= mix(1., .62, uWet);
        diffuseColor.rgb = mix(gr, road, gRoad);
        vec3 gnm = mix(texture2D(tGn, ug).rgb, texture2D(tFn, vec2(x, s) / 4.5).rgb, deep);
        float fade = 1. / (1. + dist * .03);
        gN = mix((gnm * 2. - 1.) * 1.1, (an * 2. - 1.) * .85 * (1. - .65 * gPaint) * (1. - .55 * wet), gRoad) * fade; gN.xy *= 1. - .93 * gPuddle;
        if (uWet > .1 && dist < 26.) gN.xy += ripples(vec2(x, s) * 3.1) * .55 * uWet * gRoad * (.25 + .75 * gPuddle) * (1. - dist / 26.);
        float rr = mix(.72 + an.b * .24 - .1 * track, .55, gPaint); rr = mix(rr, .34, wet * .9); rr = mix(rr, .035, gPuddle); gRough = mix(mix(.93, .72, uWet), rr, gRoad);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <normal_fragment_maps>', `{ vec3 r_ = normalize(cross(vec3(0., 1., 0.), vec3(0., 0., 1.))); vec3 dpx = dFdx(vW), dpy = dFdy(vW); vec2 dx_ = dFdx(vRoad.xy), dy_ = dFdy(vRoad.xy);
          vec3 tx = normalize(dpx * dy_.y - dpy * dx_.y), ty = normalize(dpy * dx_.x - dpx * dy_.x); float sg = sign(dx_.x * dy_.y - dy_.x * dx_.y); tx *= sg; ty *= sg;
          normal = normalize(normal + (viewMatrix * vec4(tx * gN.x + ty * gN.y, 0.)).xyz); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // street lamps and our own headlight
        float lampS = mod(s, 36.) - 18.; float lx = ax - 3.2; float lampE = uLamps * vRoad.z / pow(1. + (lampS * lampS + lx * lx) / 60., 1.7);
        vec3 lampC = vec3(1., .72, .42) * lampE * .55; float be = beamAt(vW); vec3 beamC = vec3(.93, .97, 1.) * be;
        reflectedLight.directDiffuse += (lampC + beamC * (1. + gPaint * 5.)) * diffuseColor.rgb;
        vec3 Vw = normalize((vec4(vViewPosition, 0.) * viewMatrix).xyz); float cosV = max(dot(normalize(normal), normalize(vViewPosition)), .0);
        reflectedLight.directSpecular += lampC * uWet * .05 * pow(1. - cosV, 3.) * (.4 + gPuddle * 2.);
        if (uRef > 0.) { vec2 ruv = vRefP.xy / vRefP.w; vec3 nv = normal - normalize(vNormal); ruv += vec2(nv.x * .06, abs(nv.y) * .02 + nv.z * .05) * (1.2 - gPuddle);
          float blur = mix(3.6, .6, gPuddle) ; vec3 rc = textureLod(tRef, ruv, blur).rgb * .5 + textureLod(tRef, ruv + vec2(0., .012 * blur), blur + .6).rgb * .3 + textureLod(tRef, ruv - vec2(0., .02 * blur), blur + 1.).rgb * .2;
          float fr = .02 + .98 * pow(1. - cosV, 5.); float k = uRef * gRoad * mix(.62, 1., gPuddle); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, rc * fr, k); }`) });
  m.userData.U = U; return m;
}
