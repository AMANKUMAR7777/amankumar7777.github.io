// Sky, light and fog. Every material samples the same HDR sky, so haze and reflections always match it.
import * as T from 'three';

export const PRESETS = {
  overcast: { sky: 'overcast', bright: .1, I: 1, exposure: 2.5, fog: .00021, tint: [.965, 1, 1.03], sat: .98, contrast: 1.1, lamps: 0, beam: .0, cars: .55, grain: .05 },
  sunset: { sky: 'sunset', bright: -.09, I: .8, exposure: 1.3, fog: .00016, tint: [1.03, 1, .98], sat: 1.02, contrast: 1.1, lamps: .25, beam: .3, cars: .9, grain: .05 },
  night: { sky: 'night', bright: .2, I: .042, exposure: 1.75, fog: .00035, tint: [1.02, .96, 1.07], sat: .92, contrast: 1.08, lamps: 1, beam: 1, cars: .5, grain: .085 },
};
export const RAIN_SKY = { sky: 'rain', bright: .06, exposure: 1.5, fog: .0012, tint: [.89, .99, 1.12], sat: .74 };

export const SKY_GLSL = /* glsl */`
  uniform sampler2D uSky; uniform vec4 uSkyP; uniform vec4 uAir;   // uSkyP: range, K, covered part, rotation. uAir: fog density, sky level, fog level, time
  vec3 skyAt(vec3 d, float lod){
    float u = atan(d.z, d.x) / 6.2831853 + .5 + uSkyP.w, v = asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5;
    vec3 t = textureLod(uSky, vec2(u, 1. - (1. - v) / uSkyP.z), lod).rgb;
    return (exp2(t * uSkyP.x) - 1.) / uSkyP.y * uAir.y;
  }
  vec3 applyAir(vec3 col, vec3 viewPos, mat4 vm){
    float d = length(viewPos); vec3 dir = (vec4(viewPos / d, 0.) * vm).xyz; dir.y = max(dir.y, .035);
    float f = 1. - exp(-pow(d * uAir.x, 1.35));
    return mix(col, skyAt(normalize(dir), 4.) * uAir.z, f);
  }`;

export const G = {               // uniforms shared by every material
  uSky: { value: null }, uSkyP: { value: new T.Vector4(6, 12, .53, 0) }, uAir: { value: new T.Vector4(.001, 1, .9, 0) },
  uWet: { value: 0 }, uAmbSky: { value: new T.Vector3(1, 1, 1) }, uAmbGround: { value: new T.Vector3(.1, .1, .1) }, uGlow: { value: new T.Vector3() }, uGlowDir: { value: new T.Vector3(0, .2, -1) },
  uLamps: { value: 0 }, uBeam: { value: 0 }, uBeamPos: { value: new T.Vector3() }, uBeamDir: { value: new T.Vector3(0, 0, -1) }, uTime: { value: 0 },
};
export const BEAM_GLSL = /* glsl */`
  uniform float uBeam; uniform vec3 uBeamPos, uBeamDir;
  float beamAt(vec3 w){ vec3 d = w - uBeamPos; float l = length(d); d /= l; float side = dot(d, normalize(cross(uBeamDir, vec3(0.,1.,0.)))), up = d.y - uBeamDir.y;
    float shape = exp(-side * side * 9.) * smoothstep(.05, -.012, up) * smoothstep(-.5, -.03, up) + exp(-(side * side * 60. + up * up * 260.)) * .8;
    return uBeam * shape * step(0., dot(d, uBeamDir)) * 95. / (l * l * .16 + 9.); }`;

T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogP = mvPosition.xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vFogP;\n ${SKY_GLSL}\n#endif`;
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\n gl_FragColor.rgb = applyAir(gl_FragColor.rgb, vFogP, viewMatrix);\n#endif';

// Prepares a built-in material: shared air, and a motion mask in alpha (1 = part of the passing world, 0 = moves with the camera).
export function worldly(mat, { mask = '1.', vert, frag, uniforms = {}, key = '' } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, G, uniforms); if (vert) sh.vertexShader = vert(sh.vertexShader); if (frag) sh.fragmentShader = frag(sh.fragmentShader);
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>\n gl_FragColor = vec4(clamp(gl_FragColor.rgb, 0., 60.), ${mask});`);
  };
  mat.customProgramCacheKey = () => key + mask; return mat;
}
// Transparent things must leave the motion mask alone.
export const keepMask = m => { m.blending = T.CustomBlending; m.blendSrc = T.SrcAlphaFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; m.transparent = true; m.depthWrite = false; return m; };
export const additive = m => { keepMask(m); m.blendSrc = T.OneFactor; m.blendDst = T.OneFactor; return m; };

export class Environment {
  constructor(renderer, scene, load) {
    Object.assign(this, { renderer, scene, load, cache: {}, baked: {} });
    scene.fog = new T.FogExp2(0, .001);
    this.dome = new T.Mesh(new T.SphereGeometry(1400, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: G,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }',
      fragmentShader: `varying vec3 d; ${SKY_GLSL} void main(){ vec3 n = normalize(d); vec3 c = skyAt(vec3(n.x, max(n.y, .002), n.z), 0.); vec3 h = skyAt(normalize(vec3(n.x, .035, n.z)), 4.) * uAir.z; gl_FragColor = vec4(mix(h, c, smoothstep(.0, .16, n.y) * .85 + .15 * step(0., n.y)), 1.); }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.dome.layers.enable(1); scene.add(this.dome);
    // What the bike and cars reflect: the sky, a wall of trees open along the road, and dark ground.
    this.bakeScene = new T.Scene(); this.bakeScene.add(new T.Mesh(new T.SphereGeometry(50, 48, 32), new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...G, uWetB: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 uAmbSky, uAmbGround; ${SKY_GLSL}
        void main(){ vec3 n = normalize(d); float a = atan(n.x, -n.z), side = abs(sin(a)); float edge = atan((13. + 3.*sin(a*23.) + 2.*sin(a*61.+1.)) * side / 25.);
        float el = asin(n.y); vec3 c = skyAt(vec3(n.x, max(n.y, .01), n.z), 0.); vec3 tree = uAmbSky * vec3(.028,.036,.022) * (.6 + el);
        c = mix(tree, c, smoothstep(edge - .05, edge + .05, el)); vec3 road = uAmbSky * mix(.03, .06, 1. - side); c = mix(c, road, smoothstep(.0, -.03, el)); gl_FragColor = vec4(c, 1.); }` })));
    this.pmrem = new T.PMREMGenerator(renderer);
  }
  async set(name, rain, meta) {
    const p = { ...PRESETS[name], ...(rain ? (name === 'night' ? { fog: .0012 } : name === 'sunset' ? { ...RAIN_SKY, exposure: 1.4, tint: [1.02, 1, 1.02] } : RAIN_SKY) : {}) }; const m = meta[p.sky];
    if (!this.cache[p.sky]) { const t = await this.load(p.sky); t.colorSpace = T.NoColorSpace; t.wrapS = T.RepeatWrapping; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; this.cache[p.sky] = t; }
    this.preset = p; G.uSky.value = this.cache[p.sky];
    // -z is u = .25 in atan(z,x) terms; turn the sky so that its brightest part sits `bright` turns from straight ahead
    G.uSkyP.value.set(m.R, m.K, m.top, m.sun[0] - .25 - p.bright); G.uAir.value.set(p.fog, p.I, name === 'night' ? .8 : .92, 0);
    G.uAmbSky.value.fromArray(m.avg).multiplyScalar(p.I); G.uAmbGround.value.copy(G.uAmbSky.value).multiplyScalar(.09);
    const a = (p.bright + .25) * Math.PI * 2 - Math.PI; G.uGlowDir.value.set(Math.cos(a), .15, Math.sin(a)).normalize(); G.uGlow.value.fromArray(m.horizon).multiplyScalar(p.I * (name === 'sunset' ? .5 : .15));
    G.uLamps.value = p.lamps; G.uBeam.value = p.beam;
    const k = name + rain; if (!this.baked[k]) this.baked[k] = this.pmrem.fromScene(this.bakeScene, .01, .1, 100);
    this.scene.environment = this.baked[k].texture; return p;
  }
  follow(cam, heading) { this.dome.position.copy(cam.position); this.scene.environmentRotation.y = -heading; }
}
