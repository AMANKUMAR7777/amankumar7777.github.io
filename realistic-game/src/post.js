// The "camera": lens distortion, real shutter blur from depth, bloom, rain on the visor, grain and a film curve.
import * as T from 'three';
const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mesh = new T.Mesh(tri, null); this.mesh.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.mesh); const m = (fs, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = m('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1. : 1., i == 0 || i == 2 ? -1. : 1.) * px; c += min(texture2D(t, u + o).rgb, vec3(24.)); } gl_FragColor = vec4(c * .25, 1.); }', { t: { value: null }, px: { value: new T.Vector2() } });
    this.up = m('varying vec2 u; uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = texture2D(t, u).rgb * 4.; c += (texture2D(t, u + vec2(px.x, 0.)).rgb + texture2D(t, u - vec2(px.x, 0.)).rgb + texture2D(t, u + vec2(0., px.y)).rgb + texture2D(t, u - vec2(0., px.y)).rgb) * 2.; c += texture2D(t, u + px).rgb + texture2D(t, u - px).rgb + texture2D(t, u + vec2(px.x, -px.y)).rgb + texture2D(t, u + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(mix(texture2D(b, u).rgb, c / 16., .62), 1.); }', { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
    this.U = { t: { value: null }, z: { value: null }, b: { value: null }, re: { value: new T.Matrix4() }, ip: { value: new T.Matrix4() }, res: { value: new T.Vector2() }, time: { value: 0 }, exposure: { value: 1 }, tint: { value: new T.Vector3(1, 1, 1) }, sat: { value: 1 }, con: { value: 1 }, grain: { value: .05 }, rain: { value: 0 }, speed: { value: 0 }, fade: { value: 0 }, bloom: { value: .07 }, asp: { value: 1 }, dist: { value: .16 } };
    this.comp = m(`varying vec2 u; uniform sampler2D t, z, b; uniform mat4 re; uniform vec2 res; uniform vec3 tint; uniform float time, exposure, sat, con, grain, rain, speed, fade, bloom, asp, dist;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      vec3 film(vec3 x){ x *= .72; x = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777) * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * x, 0., 1.); }
      vec3 drops(vec2 p, float sc, float seed){ p.x += p.y * .0; vec2 g = p * sc; float run = time * (.25 + speed * 2.4); vec2 c0 = normalize(p + 1e-4); vec2 id = floor(g); vec2 f = fract(g) - .5; float r1 = h(id + seed), r2 = h(id + seed + 7.3); float life = fract(r1 * 9. + time * (.18 + .5 * r2) * (.5 + speed)); vec2 o = (vec2(r2, h(id + seed + 3.1)) - .5) * .6 + c0 * life * .25 * (1. + speed * 2.); vec2 d = f - o; float along = dot(d, c0); d -= c0 * along * min(.75, speed * .85); float rad = (.05 + .16 * r1 * r1) * (1. - life * .7); float m = smoothstep(rad, rad * .45, length(d)) * step(.52 - rain * .22, r2); return vec3(d / max(rad, .02) * m, m); }
      void main(){
        vec2 p = (u - .5) * 2.; vec2 a = vec2(asp, 1.) / sqrt(1. + asp * asp); float r2 = dot(p * a, p * a); vec2 q = p * (1. + dist * r2) / (1. + dist); 
        float dm = 0.; if (rain > 0.) { vec3 d1 = drops(p * a * 2., 5., 1.), d2 = drops(p * a * 2. + 3.7, 9., 5.); vec2 k = d1.xy + d2.xy; dm = max(d1.z, d2.z) * rain; q -= k * .1 * rain; }
        vec2 uv = q * .5 + .5; float ca = .0011 * r2; vec4 c0 = texture2D(t, uv); float dep = texture2D(z, uv).x;
        vec4 w = re * vec4(uv * 2. - 1., dep * 2. - 1., 1.); vec2 pv = w.xy / w.w * .5 + .5; vec2 vel = uv - pv; float l = length(vel * vec2(asp, 1.)); vel *= min(1., .085 / max(l, 1e-5)) * c0.a;
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + time * 7.13); vec3 c = vec3(0.); float ws = 0.;
        if (l * c0.a * res.y > .8) { for (int i = 0; i < 12; i++) { float k = (float(i) + j) / 12. - .5; vec2 s = uv + vel * k; vec4 e = texture2D(t, s); float wt = max(.0, e.a - c0.a * .4 + .02); c += min(e.rgb, vec3(40.)) * wt; ws += wt; } c /= max(ws, 1e-4); }
        else { c = c0.rgb; vec2 px = 1. / res; vec3 n = (texture2D(t, uv + vec2(px.x, 0.)).rgb + texture2D(t, uv - vec2(px.x, 0.)).rgb + texture2D(t, uv + vec2(0., px.y)).rgb + texture2D(t, uv - vec2(0., px.y)).rgb) * .25; c = max(c + clamp((c - n) * .35, -.12, .12), 0.); }
        c.r = mix(c.r, texture2D(t, uv + p * ca).r, .5 * step(l * c0.a * res.y, .8)); c.b = mix(c.b, texture2D(t, uv - p * ca).b, .5 * step(l * c0.a * res.y, .8));
        vec3 bl = texture2D(b, uv).rgb; c = mix(c, bl, bloom + dm * .35 + rain * .05); c *= exposure * tint; c *= 1. - .42 * smoothstep(.25, 1.15, r2);
        c = film(c); float y = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(y), c, sat); c = pow(max(c, 0.), vec3(1. / 2.2)); c = (c - .46) * con + .46; c = mix(c, c * vec3(.94, 1., 1.06), (1. - y) * .5);
        float g = h(gl_FragCoord.xy + fract(time) * 517.) + h(gl_FragCoord.xy * .5 + fract(time * 1.7) * 311.) - 1.; c += g * grain * (1. - .6 * y) * .8;
        gl_FragColor = vec4(clamp(c, 0., 1.) * (1. - fade), 1.); }`, this.U);
    this.K = new T.Matrix4(); this.K2 = new T.Matrix4();
  }
  size(w, h, samples) {
    this.rt?.dispose(); this.chain?.forEach(c => { c[0].dispose(); c[1].dispose(); }); const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false };
    this.rt = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples }); this.rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); this.chain = []; let a = w, b = h; for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); this.chain.push([new T.WebGLRenderTarget(a, b, o), new T.WebGLRenderTarget(a, b, o)]); }
    this.U.res.value.set(w, h); this.U.asp.value = w / h;
  }
  #pass(m, to) { this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  // motion: velocity of the camera (world units/s) and its turn rate, over one shutter opening
  render(scene, camera, prev, preset, out = null) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera); let src = this.rt.texture, W = this.rt.width, H = this.rt.height;
    for (const [d] of this.chain) { this.down.uniforms.t.value = src; this.down.uniforms.px.value.set(.5 / d.width, .5 / d.height); this.#pass(this.down, d); src = d.texture; }
    for (let i = this.chain.length - 2; i >= 0; i--) { const s = i === this.chain.length - 2 ? this.chain[i + 1][0] : this.chain[i + 1][1]; this.up.uniforms.t.value = s.texture; this.up.uniforms.b.value = this.chain[i][0].texture; this.up.uniforms.px.value.set(1 / s.width, 1 / s.height); this.#pass(this.up, this.chain[i][1]); }
    const U = this.U; U.t.value = this.rt.texture; U.z.value = this.rt.depthTexture; U.b.value = this.chain[0][1].texture; U.re.value.multiplyMatrices(prev.projectionMatrix, prev.matrixWorldInverse).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    U.exposure.value = preset.exposure; U.tint.value.fromArray(preset.tint); U.sat.value = preset.sat; U.con.value = preset.contrast; U.grain.value = preset.grain; this.#pass(this.comp, out);
  }
}
