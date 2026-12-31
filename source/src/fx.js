// Lens and film: depth of field, distance fade into the page color, tone mapping.
import * as THREE from 'three';

const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const lens = `uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uAperture, uMax;
  float dist(vec2 uv){ float z = texture2D(tDepth, uv).r; return uNear * uFar / (uFar - z * (uFar - uNear)); }
  float coc(float d){ return clamp((abs(d - uFocus) - uFocus * .07) / d * uAperture, 0., 1.) * uMax; }`;

export class Lens {
  constructor(renderer) {
    this.renderer = renderer;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    const shared = { tColor: { value: null }, tDepth: { value: null }, uNear: { value: 1 }, uFar: { value: 400 }, uFocus: { value: 20 }, uAperture: { value: 1 }, uMax: { value: 14 } };
    this.u = shared;
    this.blur = new THREE.ShaderMaterial({
      defines: { TAPS: 34 },
      uniforms: { ...shared, uPx: { value: new THREE.Vector2() } },
      vertexShader: vert,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tColor; uniform vec2 uPx; ${lens}
        void main(){
          float d0 = dist(vUv), c0 = coc(d0); vec3 acc = clamp(texture2D(tColor, vUv).rgb, 0., 5.); float w = 1., wide = c0;
          for (int i = 0; i < TAPS; i++) {
            float f = (float(i) + .5) / float(TAPS), r = sqrt(f) * uMax, a = float(i) * 2.39996;
            vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPx;
            float d = dist(uv), c = coc(d); if (d > d0) c = min(c, c0 * 2.);
            float m = smoothstep(r - 1.5, r + 1.5, c);
            acc += mix(acc / w, clamp(texture2D(tColor, uv).rgb, 0., 5.), m); w += 1.; wide = max(wide, c * m);
          }
          gl_FragColor = vec4(acc / w, wide / uMax);
        }`,
      depthTest: false, depthWrite: false,
    });
    this.final = new THREE.ShaderMaterial({
      defines: { BLUR: 1 },
      uniforms: {
        ...shared, tBlur: { value: null }, uField: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(40, 100) },
        uExposure: { value: 1 }, uTime: { value: 0 }, uFade: { value: 0 },
      },
      vertexShader: vert,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tColor, tBlur; uniform vec3 uField; uniform vec2 uFog; uniform float uExposure, uTime, uFade; ${lens}
        vec3 neutral(vec3 c){ const float s = .76, q = .15; float x = min(c.r, min(c.g, c.b)); float o = x < .08 ? x - 6.25 * x * x : .04; c -= o;
          float p = max(c.r, max(c.g, c.b)); if (p < s) return c; float d = 1. - s; float n = 1. - d * d / (p + d - s); c *= n / p;
          float g = 1. - 1. / (q * (p - n) + 1.); return mix(c, vec3(n), g); }
        vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
        void main(){
          vec3 c = clamp(texture2D(tColor, vUv).rgb, 0., 40.);
          #if BLUR
            vec4 b = texture2D(tBlur, vUv); c = mix(c, b.rgb, smoothstep(.06, .2, b.a));
          #endif
          c = srgb(clamp(neutral(c * uExposure), 0., 1.));
          float d = dist(vUv); float f = smoothstep(uFog.x, uFog.y, d);
          c = mix(c, uField, f);
          c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022;
          gl_FragColor = vec4(mix(uField, c, uFade), 1.);
        }`,
      depthTest: false, depthWrite: false,
    });
  }
  // Copies a render into another target with extreme values removed, so they cannot spread through its mipmaps.
  clean(from, to) {
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: from.texture } }, vertexShader: vert, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = vec4(clamp(texture2D(t, vUv).rgb, 0., 6.), 1.); }', depthTest: false, depthWrite: false });
    this.pass(m, to);
    m.dispose();
  }
  async warm() {
    for (const m of [this.blur, this.final]) {
      this.quad.material = m;
      this.renderer.setRenderTarget(m === this.blur ? this.half : null);
      await this.renderer.compileAsync(this.scene, this.cam);
    }
  }
  setSize(w, h, dpr, samples, taps) {
    this.target?.depthTexture.dispose();
    this.target?.dispose();
    this.half?.dispose();
    const W = Math.max(2, Math.floor(w * dpr));
    const H = Math.max(2, Math.floor(h * dpr));
    this.target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples });
    this.target.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const hw = Math.ceil(W / 2);
    const hh = Math.ceil(H / 2);
    this.half = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType, depthBuffer: false });
    this.blur.uniforms.uPx.value.set(1 / hw, 1 / hh);
    this.u.uMax.value = Math.max(5, hh * 0.026);
    this.u.tColor.value = this.target.texture;
    this.u.tDepth.value = this.target.depthTexture;
    this.final.uniforms.tBlur.value = this.half.texture;
    this.on = taps > 0;
    if (this.on) this.blur.defines.TAPS = taps;
    this.final.defines.BLUR = this.on ? 1 : 0;
    this.blur.needsUpdate = this.final.needsUpdate = true;
  }
  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.cam);
  }
  render(scene, camera) {
    this.u.uNear.value = camera.near;
    this.u.uFar.value = camera.far;
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    if (this.on) this.pass(this.blur, this.half);
    this.pass(this.final, null);
  }
}
