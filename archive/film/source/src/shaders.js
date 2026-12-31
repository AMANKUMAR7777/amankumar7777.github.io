import { COLS, ROWS, COUNT } from './forms.js';

const head = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2D;
#define FILM 2
`;

// Spotlight, shadow and haze helpers shared by everything in the set.
const lamp = /* glsl */ `
uniform sampler2D uShadow;
uniform mat4 uLampM;
uniform vec3 uLampP, uLampD, uKey, uHaze, uGround, uAccent, uEye;
uniform float uLampOn, uTexel, uTime, uFogK;

float cone(vec3 p) {
  vec3 v = normalize(p - uLampP);
  float c = smoothstep(.93, .985, dot(v, uLampD));
  return c * c;
}
float litOnce(vec3 p, float bias) {
  vec4 c = uLampM * vec4(p, 1.);
  vec3 q = c.xyz / c.w * .5 + .5;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 1.;
  return step(q.z - bias, texture2D(uShadow, q.xy).r);
}
float lit(vec3 p, float bias, float spread) {
  vec4 c = uLampM * vec4(p, 1.);
  vec3 q = c.xyz / c.w * .5 + .5;
  if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) return 1.;
  float s = 0.;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 2.399963 + .7;
    vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + .5) / 8.) * spread * uTexel;
    s += step(q.z - bias, texture2D(uShadow, q.xy + o).r);
  }
  return s / 8.;
}
vec3 air(vec3 rd) {
  // Horizon glow around the lamp, falling to near black overhead.
  float toward = max(dot(normalize(vec3(rd.x, 0., rd.z)), normalize(vec3(uLampP.x, 0., uLampP.z))), 0.);
  float low = exp(-max(rd.y, 0.) * 5.5);
  return uGround * (.5 + .5 * low) + uHaze * low * (.035 + .13 * pow(toward, 4.)) * uLampOn;
}
`;

export const cubeVertex = /* glsl */ `${head}
uniform sampler2D uPos, uLook, uOpen;
uniform int uFrom, uTo;
uniform float uMix, uIntro, uTime, uWave, uStill, uFlip;
uniform vec3 uRayO, uRayD;
uniform float uTouch, uShock;
uniform vec3 uShockO, uShockD;
varying vec3 vN, vNLocal, vCube, vOpen, vWorld;
varying vec4 vLook;
varying float vAo;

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
  float fly = sin(3.14159 * t) * (1. - uStill);
  vec3 p = mix(A.xyz, B.xyz, t);
  float size = mix(A.w, B.w, t) * (1. - .3 * fly);
  p += dir * fly * (3. + 10. * h2);
  p.y += fly * 7. * h3;
  float swirl = fly * (.4 + .6 * h);
  p.xz = mat2(cos(swirl), sin(swirl), -sin(swirl), cos(swirl)) * p.xz;
  float spin = fly * (2. + 5. * h3);

  // Opening: the pieces drift in out of the dark and lock together.
  float inWait = mix(n / ${COUNT}., h2, .35) * .6;
  float e = 1. - pow(1. - clamp((uIntro - inWait) / .4, 0., 1.), 3.);
  p += dir * (1. - e) * (20. + 34. * h);
  size *= e;
  spin += (1. - e) * 5. * h3;

  // The project list floats on a slow sea.
  p.y += uWave * (sin(p.x * .07 + uTime * .5) * 1.9 + sin(p.z * .1 - uTime * .38 + p.x * .03) * 1.7);

  // The pointer pushes cubes away from the line of sight.
  vec3 v = p - uRayO;
  vec3 perp = v - uRayD * dot(v, uRayD);
  float d = length(perp);
  float push = smoothstep(6.5, 0., d) * uTouch;
  p += (perp / max(d, .4)) * push * (2.4 + 2.4 * h) - uRayD * push * (1. + 3. * h2);
  spin += push * (1.2 + h3);

  // A click sends a ring through the model.
  vec3 sv = p - uShockO;
  vec3 sp = sv - uShockD * dot(sv, uShockD);
  float sd = length(sp);
  float ring = exp(-pow((sd - uShock * 48.) / 4.5, 2.)) * (1. - uShock) * step(.001, uShock);
  p += (sp / max(sd, .5)) * ring * 3.5 + dir * ring * 6. * h;
  spin += ring * 2.6 * h2;

  mat3 R = turn(dir, spin);
  vec4 world = modelMatrix * vec4(p + R * position * size, 1.);
  // Nothing falls through the floor.
  world.y = max(world.y, .02 + .25 * h * step(world.y, 0.));
  vec4 seen = world;
  seen.y *= uFlip;
  gl_Position = projectionMatrix * viewMatrix * seen;

  vCube = position * 2.;
  vNLocal = normal;
  vN = R * normal;
  vLook = mix(texelFetch(uLook, a, 0), texelFetch(uLook, b, 0), t);
  vec4 o = mix(texelFetch(uOpen, a, 0), texelFetch(uOpen, b, 0), t);
  float loose = clamp(max(fly, max(push, ring)) * 1.4 + (1. - e), 0., 1.);
  vOpen = o.xyz * (1. - loose);
  vAo = mix(o.w, .85, loose);
  vLook.z *= 1. - loose;
  vWorld = world.xyz;
}`;

export const cubeFragment = /* glsl */ `${head}${lamp}
varying vec3 vN, vNLocal, vCube, vOpen, vWorld;
varying vec4 vLook;
varying float vAo;

void main() {
  // Bevel the edges in the shader instead of adding geometry.
  vec3 c = abs(vCube);
  vec3 across = 1. - abs(vNLocal);
  float px = max(fwidth(vCube.x), max(fwidth(vCube.y), fwidth(vCube.z)));
  float w = max(.14, px * 1.5);
  vec3 k = smoothstep(1. - w, 1., c) * across;
  float crisp = 1. - smoothstep(.25, .8, px);
  float edge = max(k.x, max(k.y, k.z)) * crisp;

  vec3 N = normalize(vN);
  vec3 V = normalize(uEye - vWorld);
  vec3 toLamp = uLampP - vWorld;
  vec3 L = normalize(toLamp);
  vec3 H = normalize(L + V);

  float ao = clamp(vAo * .85 + dot(vNLocal, vOpen) * 1.25 + .1, 0., 1.);
  ao = ao * ao * (3. - 2. * ao);
  float hot = smoothstep(.35, .9, vLook.x);
  float shade = pow(vLook.y, 1.6);

  float sun = cone(vWorld) * uLampOn;
  if (sun > .01) sun *= lit(vWorld + N * .3, .0009, 3.);
  float ndl = max(dot(N, L), 0.);
  float grazing = pow(1. - max(dot(N, V), 0.), 4.);
  float spec = pow(max(dot(N, H), 0.), 40.) * 1.4 + pow(max(dot(N, H), 0.), 9.) * .16;

  // Backlit stone: hard key from behind, soft colored fill from the haze.
  vec3 stone = mix(vec3(.5), uHaze, .1) * shade;
  vec3 col = stone * uKey * sun * (ndl * 3.1 + edge * .3);
  col += uKey * sun * spec * (.5 + .5 * shade) * (.4 + 2.4 * grazing);
  float up = N.y * .5 + .5;
  vec3 fill = mix(uGround * 1.6 + uHaze * .1, uHaze * .5, up) + uKey * .26 * pow(max(dot(N, V), 0.), 2.);
  col += stone * fill * (.24 + .76 * ao) * (.95 + edge * .7);
  col += uHaze * grazing * .16 * ao;

  // The accent cubes are lamps. They light their neighbors.
  col += stone * uAccent * vLook.z * 2.6 * (1. - hot);
  vec3 bulb = uAccent * (.62 + .42 * max(dot(N, V), 0.) + .4 * ndl * sun) * (1. - edge * .45);
  col = mix(col, bulb, hot * mix(.25, 1., uLampOn));

  float z = length(uEye - vWorld);
  float fog = 1. - exp(-pow(z * uFogK, 2.4));
  col = mix(col, air(-V), fog);
  gl_FragColor = vec4(col, 1.);
}`;

export const nothing = /* glsl */ `void main() { gl_FragColor = vec4(1.); }`;

const noise = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
`;

export const floorVertex = /* glsl */ `
varying vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}`;

// Wet concrete: puddles mirror the set, dry patches only catch the light.
export const floorFragment = /* glsl */ `${head}${lamp}${noise}
uniform sampler2D uMirror;
uniform vec2 uSize;
uniform float uWet;
varying vec3 vWorld;
void main() {
  vec3 V = normalize(uEye - vWorld);
  float z = length(uEye - vWorld);
  vec2 p = vWorld.xz;
  float near = 1. - smoothstep(60., 220., z);
  float big = vnoise(p * .045) * .65 + vnoise(p * .13 + 7.) * .35;
  float fine = mix(.5, vnoise(p * 1.7) * .6 + vnoise(p * 5.3) * .4, near);
  float puddle = smoothstep(.36, .62, big + (fine - .5) * .16);
  float rough = mix(1., .12, puddle);

  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 ripple = (vec2(vnoise(p * .8 + uTime * .12), vnoise(p * .8 + 40. - uTime * .1)) - .5) * .006 * near;
  vec4 m = vec4(0.);
  float jitter = h21(gl_FragCoord.xy) - .5;
  for (int i = 0; i < 9; i++) {
    float s = (float(i) + jitter - 4.) / 4.;
    float side = fract(float(i) * .618) - .5;
    m += texture2D(uMirror, uv + ripple + vec2(side * .012, s * .034) * rough);
  }
  m /= 9.;

  float fresnel = .06 + .94 * pow(1. - max(V.y, 0.), 4.);
  vec3 base = mix(vec3(.12), vec3(.035), puddle) * (.7 + .6 * fine);
  vec3 L = normalize(uLampP - vWorld);
  float sun = cone(vWorld) * uLampOn;
  if (sun > .01) sun *= lit(vWorld + vec3(0., .05, 0.), .0007, 6.);
  vec3 H = normalize(L + V);
  float sheen = pow(max(H.y, 0.), mix(26., 240., puddle)) * mix(.5, 3.2, puddle);

  vec3 col = base * (uKey * sun * L.y * 3. + uGround * 1.2 + uHaze * .1);
  col += uKey * sun * sheen * (.25 + fresnel);
  vec3 sky = air(reflect(-V, vec3(0., 1., 0.)));
  float strength = fresnel * mix(.35, 1.1, puddle) * uWet + mix(.04, .16, puddle);
  col += (m.rgb + sky * (1. - m.a)) * strength;

  float fog = 1. - exp(-pow(z * uFogK, 2.4));
  col = mix(col, air(normalize(vec3(-V.x, 0., -V.z))), fog);
  gl_FragColor = vec4(col, 1.);
}`;

export const skyVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy; gl_Position = vec4(position.xy, 1., 1.); }`;
export const skyFragment = /* glsl */ `${head}${lamp}
uniform mat4 uInv;
varying vec2 vUv;
void main() {
  vec4 f = uInv * vec4(vUv, 1., 1.);
  gl_FragColor = vec4(air(normalize(f.xyz / f.w - uEye)), 1.);
}`;

// Dust in the beam. Each mote grows into a soft disc when out of focus.
export const dustVertex = /* glsl */ `${head}${lamp}
uniform float uFocus, uAperture, uH;
varying float vA;
void main() {
  vec3 p = position;
  float n = p.x * 3.1 + p.z * 1.7;
  p += vec3(sin(uTime * .13 + n), sin(uTime * .17 + n * 1.3) * .6, cos(uTime * .11 + n)) * 5.;
  vec4 view = viewMatrix * vec4(p, 1.);
  float z = -view.z;
  float blur = min(abs(z - uFocus) / z * uAperture * .022, .03) * uH;
  float s = max(1.6, .14 * uH / z);
  float full = s + blur * 1.3;
  vA = cone(p) * litOnce(p, .001) * uLampOn * min(1., (s * s) / (full * full) * 3.) * smoothstep(4., 16., z);
  gl_PointSize = min(full, 60.);
  gl_Position = projectionMatrix * view;
}`;
export const dustFragment = /* glsl */ `precision highp float;
uniform vec3 uKey;
varying float vA;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float a = smoothstep(1., .82, d) * (.75 + .25 * smoothstep(.5, .95, d));
  gl_FragColor = vec4(uKey * a * vA * 1.5, 0.);
}`;

export const screenVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;

const depth = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uNearFar;
float viewZ(vec2 uv) {
  float d = texture2D(uDepth, uv).r * 2. - 1.;
  return 2. * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - d * (uNearFar.y - uNearFar.x));
}
`;

// March from the camera into the scene and add up lit haze along the way.
export const beam = /* glsl */ `${head}${lamp}${noise}
uniform sampler2D uDepth;
uniform mat4 uInv;
uniform float uFrame, uSteps, uReach;
varying vec2 vUv;
void main() {
  vec4 f = uInv * vec4(vec3(vUv, texture2D(uDepth, vUv).r) * 2. - 1., 1.);
  vec3 end = f.xyz / f.w;
  vec3 rd = end - uEye;
  float far = min(length(rd), uReach + 115.);
  rd = normalize(rd);
  float start = max(8., uReach - 120.);
  float len = max(far - start, 0.) / uSteps;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uFrame * 5.588, vec2(.06711056, .00583715))));
  float sum = 0.;
  for (float i = 0.; i < 40.; i++) {
    if (i >= uSteps) break;
    vec3 p = uEye + rd * (start + (i + j) * len);
    float c = cone(p);
    if (c < .004 || p.y < 0.) continue;
    float drift = .55 + .9 * vnoise(p.xz * .05 + vec2(uTime * .06, p.y * .06 - uTime * .03));
    sum += c * litOnce(p, .0012) * drift * len * smoothstep(12., 85., distance(p, uLampP));
  }
  float g = .55;
  float mu = dot(rd, normalize(uLampP - uEye));
  float phase = (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5);
  gl_FragColor = vec4(vec3(sum * phase * .0021 * uLampOn), 1.);
}`;

export const soften = /* glsl */ `${head}
uniform sampler2D uTex;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb * .2270;
  c += (texture2D(uTex, vUv + uStep * 1.3846).rgb + texture2D(uTex, vUv - uStep * 1.3846).rgb) * .3162;
  c += (texture2D(uTex, vUv + uStep * 3.2308).rgb + texture2D(uTex, vUv - uStep * 3.2308).rgb) * .0703;
  gl_FragColor = vec4(c, 1.);
}`;

const coc = /* glsl */ `
uniform float uFocus, uAperture;
float blurOf(float z) {
  float c = (z - uFocus) / z;
  c = sign(c) * max(abs(c) - .1, 0.);
  return clamp(c * uAperture * 1.5, -1., 1.);
}
`;

// Golden-angle bokeh gather at half resolution.
export const focus = /* glsl */ `${head}${depth}${coc}
uniform sampler2D uTex, uBeam;
uniform vec3 uHaze;
uniform vec2 uStep;
uniform float uTaps;
varying vec2 vUv;
vec3 at(vec2 uv) { return min(texture2D(uTex, uv).rgb, vec3(9.)) + uHaze * texture2D(uBeam, uv).r; }
void main() {
  float R = .017 / uStep.y;
  float zc = viewZ(vUv);
  float cc = abs(blurOf(zc)) * R;
  vec3 sum = at(vUv);
  float total = 1.;
  for (float i = 1.; i < 64.; i++) {
    if (i >= uTaps) break;
    float r = sqrt(i / uTaps) * R;
    float a = i * 2.399963;
    vec2 uv = vUv + vec2(cos(a) * .82, sin(a)) * r * uStep;
    float z = viewZ(uv);
    float cs = abs(blurOf(z)) * R;
    if (z > zc) cs = min(cs, cc * 2.);
    float w = smoothstep(r - 1.5, r + 1.5, cs);
    sum += mix(sum / total, at(uv), w);
    total += 1.;
  }
  gl_FragColor = vec4(sum / total, 1.);
}`;

export const down = /* glsl */ `${head}
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uFirst;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb * .4;
  c += (texture2D(uTex, vUv + uStep * vec2(1.4, 1.4)).rgb + texture2D(uTex, vUv + uStep * vec2(-1.4, 1.4)).rgb
      + texture2D(uTex, vUv + uStep * vec2(1.4, -1.4)).rgb + texture2D(uTex, vUv + uStep * vec2(-1.4, -1.4)).rgb) * .15;
  if (uFirst > .5) {
    float l = max(c.r, max(c.g, c.b));
    c *= smoothstep(.42, 1.15, l);
  }
  gl_FragColor = vec4(c, 1.);
}`;

export const up = /* glsl */ `${head}
uniform sampler2D uTex, uAdd;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb * .25;
  for (float i = 0.; i < 8.; i++) c += texture2D(uTex, vUv + vec2(cos(i * .7854), sin(i * .7854)) * uStep * 1.4).rgb * .09375;
  gl_FragColor = vec4(texture2D(uAdd, vUv).rgb + c * .92, 1.);
}`;

export const streak = /* glsl */ `${head}
uniform sampler2D uTex;
uniform float uStep;
varying vec2 vUv;
void main() {
  vec3 c = vec3(0.);
  float t = 0.;
  for (float i = -8.; i <= 8.; i++) {
    float w = exp(-abs(i) * .3);
    c += texture2D(uTex, vUv + vec2(i * uStep, 0.)).rgb * w;
    t += w;
  }
  gl_FragColor = vec4(c / t, 1.);
}`;

// The final print: lens, light, contrast curve, vignette and grain.
export const film = /* glsl */ `${head}${depth}${coc}
uniform sampler2D uTex, uSoft, uBeam, uGlow, uStreak;
uniform vec3 uHaze, uGround, uAccent;
uniform float uTime, uSide, uLow, uExpose, uDim;
uniform vec2 uSize;
varying vec2 vUv;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 curve(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }

void main() {
  vec2 c = vUv - .5;
  float r2 = dot(c * vec2(1., .8), c * vec2(1., .8));
  float b = abs(blurOf(viewZ(vUv)));
  vec3 sharp = min(texture2D(uTex, vUv).rgb, vec3(9.)) + uHaze * texture2D(uBeam, vUv).r;
  vec2 split = c * r2 * .012;
  vec3 soft = vec3(texture2D(uSoft, vUv + split).r, texture2D(uSoft, vUv).g, texture2D(uSoft, vUv - split).b);
  vec3 col = mix(sharp, soft, max(smoothstep(.015, .13, b), smoothstep(.16, .4, r2)));

  col += texture2D(uGlow, vUv).rgb * .26;
  col += texture2D(uStreak, vUv).rgb * mix(vec3(.5), uHaze, .4) * .5;

  // Let the light fall off where the words sit.
  float words = uSide == 0. ? 0. : smoothstep(.1, -.3, c.x * sign(uSide)) * abs(uSide);
  words = max(words, uLow * smoothstep(-.02, -.3, c.y) * .8);
  col *= 1. - words * .78;
  col *= 1. - uDim * .85;
  col *= mix(1., .22, smoothstep(.1, .42, r2));

  col = curve(col * uExpose * .9);
  col = pow(col, vec3(1. / 2.2));
  col = mix(col, col * col * (3. - 2. * col), .35);
  float l = dot(col, vec3(.3, .59, .11));
  float g = hash(floor(gl_FragCoord.xy) + uTime * vec2(17.13, 9.71)) + hash(floor(gl_FragCoord.xy) * .73 + uTime * vec2(5.3, 21.7)) - 1.;
  col += g * mix(.038, .018, l);
  gl_FragColor = vec4(col, 1.);
}`;
