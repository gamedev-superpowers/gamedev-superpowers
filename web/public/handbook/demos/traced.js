// Small still lifes for the lessons on light. Each scene is a formula for the distance to its surface, and a path tracer on
// the graphics card lights it: lamps with a size, a sky, and light that goes from one surface to the next. So shadows, soft
// edges, reflected light and color bleeding are results here. Nobody painted them. A demo that uses this says "// needs: traced".
//
// const scene = Traced.scene({ map, paint, lights, bounces }); scene.take() keeps one picture of it, take.draw() shows it.
// A picture starts rough and gets finer in every frame. When it is done it is kept, and costs nothing until a number changes.
(() => {
  const { U, GL } = window.Demo;
  const { T } = GL;
  const KIND = 'glow', DONE = 220, SHARP = 1.5; // samples for every pixel of a finished picture, and its pixels for each pixel of the demo

  const SHAPES = `
    float ball(vec3 p, float r) { return length(p) - r; }
    float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
    float box(vec3 p, vec3 s, float r) { vec3 q = abs(p) - s + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
    float pipe(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
    float cone(vec3 p, vec3 a, vec3 b, float r1, float r2) { vec3 q = p - a, d = b - a; float t = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return length(q - d * t) - mix(r1, r2, t); }
    float drum(vec3 p, float h, float r, float e) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h) + e; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e; }
    float ring(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }
    float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
    float carve(float a, float b, float k) { return -join(-a, b, k); }
    vec2 near(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
    mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    float hash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float lumps(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

  // A calm grown-up face that looks along +z: 1 skin, 2 eyes, 3 brows. The chin is at y = -1 and the top of the head at 1.1.
  const FACE = `
    vec2 face(vec3 p) {
      vec3 q = vec3(abs(p.x), p.y, p.z);
      float d = egg(p - vec3(0.0, 0.34, -0.10), vec3(0.74, 0.80, 0.86));
      d = join(d, egg(p - vec3(0.0, -0.28, 0.14), vec3(0.56, 0.74, 0.60)), 0.22);
      d = join(d, egg(p - vec3(0.0, -0.84, 0.44), vec3(0.17, 0.15, 0.17)), 0.20);
      d = join(d, egg(q - vec3(0.37, -0.14, 0.50), vec3(0.20, 0.15, 0.18)), 0.20);
      d = join(d, pipe(q, vec3(0.06, 0.245, 0.725), vec3(0.40, 0.27, 0.575), 0.062), 0.15);
      d = carve(d, egg(q - vec3(0.265, 0.07, 0.83), vec3(0.17, 0.115, 0.19)), 0.13);
      float nose = cone(p, vec3(0.0, 0.17, 0.74), vec3(0.0, -0.245, 0.955), 0.055, 0.092); nose = join(nose, egg(q - vec3(0.085, -0.275, 0.85), vec3(0.068, 0.060, 0.085)), 0.06);
      d = join(d, nose, 0.09); d = carve(d, egg(q - vec3(0.048, -0.345, 0.90), vec3(0.030, 0.022, 0.045)), 0.03);
      float m = abs(p.x); d = join(d, egg(p - vec3(0.0, -0.53, 0.66), vec3(0.24, 0.16, 0.12)), 0.12);
      d = join(d, egg(q - vec3(0.055, -0.478 - 0.10 * m * m, 0.775 - 0.55 * m * m), vec3(0.15, 0.040, 0.060)), 0.03);
      d = join(d, egg(p - vec3(0.0, -0.580, 0.765 - 0.50 * m * m), vec3(0.145, 0.052, 0.068)), 0.03);
      d = carve(d, pipe(q, vec3(0.0, -0.524, 0.845), vec3(0.19, -0.530, 0.735), 0.007), 0.025);
      d = join(d, cone(p, vec3(0.0, -0.55, -0.16), vec3(0.0, -1.62, -0.30), 0.34, 0.40), 0.12);
      vec2 h = vec2(d, 1.0);
      float eye = length(q - vec3(0.265, 0.065, 0.545)) - 0.158;
      float lid = max(length(q - vec3(0.265, 0.065, 0.545)) - 0.176, -(q.y - 0.085 + 0.45 * (q.x - 0.265) * (q.x - 0.265) * 4.0 )); float low = max(length(q - vec3(0.265, 0.065, 0.545)) - 0.171, q.y + 0.015 - 0.9 * (q.x - 0.265) * (q.x - 0.265));
      h.x = join(h.x, min(lid, low), 0.02); h = near(h, vec2(eye, 2.0));
      h = near(h, vec2(pipe(q, vec3(0.10, 0.300, 0.775), vec3(0.28, 0.345, 0.70), 0.020), 3.0)); h = near(h, vec2(pipe(q, vec3(0.28, 0.345, 0.70), vec3(0.43, 0.295, 0.555), 0.014), 3.0));
      return h; }`;

  // map(p) gives (distance, number of the surface). paint() fills in the surface. Surface 0 is the ground: uCast and uContact
  // take the shadow of the lamps and the blocked sky away from it, and from nothing else.
  const TRACE = (o) => `precision highp float; precision highp int;
    #define LIGHTS ${o.lights}
    #define BOUNCES ${o.bounces}
    varying vec2 vAt; uniform vec2 uSize; uniform int uFrame;
    uniform vec3 uEye, uAim; uniform float uLens, uFlat, uBounce, uCast, uContact, uShine;
    uniform vec3 uDir[LIGHTS], uTone[LIGHTS]; uniform float uWide[LIGHTS];
    uniform vec3 uSky, uSide, uLow, uBack, uBack2;
    uniform vec4 uMore, uTint;
    uint seed; bool hide = false;
    float rnd() { seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.0; }
    ${SHAPES}
    struct Skin { vec3 color; float rough, metal, shine, mark; vec3 glow; };
    ${o.map}
    ${o.paint}
    vec2 at(vec3 p) { vec2 h = map(p); if (hide && h.y > 0.5) h = vec2(${o.floor || 'max(p.y, 0.02)'}, 0.0); return h; }
    float march(vec3 o, vec3 d, float far, int steps, out float id) { float t = 0.0; id = -1.0; for (int k = 0; k < steps; k++) { vec2 h = at(o + d * t); if (h.x < 0.0006 + 0.0004 * t) { id = h.y; return t; } t += h.x * ${o.step || '0.9'}; if (t > far) return -1.0; } return steps > 100 ? t : -1.0; }
    vec3 facing(vec3 p) { vec3 n = vec3(0.0); for (int k = min(uFrame, 0); k < 4; k++) { vec3 e = 0.5773 * (2.0 * vec3(float(((k + 3) >> 1) & 1), float((k >> 1) & 1), float(k & 1)) - 1.0); n += e * map(p + e * 0.0012).x; } return normalize(n); }
    mat3 frame(vec3 n) { vec3 a = abs(n.y) < 0.9 ? vec3(0, 1, 0) : vec3(1, 0, 0), x = normalize(cross(a, n)); return mat3(x, cross(n, x), n); }
    vec2 disc() { float r = sqrt(rnd()), a = 6.2831853 * rnd(); return r * vec2(cos(a), sin(a)); }
    vec3 sky(vec3 d) { return d.y > 0.0 ? mix(uSide, uSky, smoothstep(0.0, 0.8, d.y)) : mix(uSide, uLow, smoothstep(0.0, 0.5, -d.y)); }
    // What a mirror sees of the lamps: a round shape as wide as the lamp, as bright as its light needs.
    vec3 lamps(vec3 d) { vec3 c = vec3(0.0); for (int i = 0; i < LIGHTS; i++) { float w = max(uWide[i], 0.06), a = length(cross(d, uDir[i])); if (dot(d, uDir[i]) > 0.0) c += uTone[i] / (3.14159 * w * w) * smoothstep(w * 1.15, w * 0.85, a); } return min(c, vec3(14.0)); }
    vec4 radiance(vec3 o, vec3 d) {
      vec3 sum = vec3(0.0), left = vec3(1.0); float mark = 0.0; bool mirror = true;
      for (int k = 0; k < BOUNCES; k++) {
        float id, t = march(o, d, 60.0, k == 0 ? 160 : 72, id); hide = false;
        if (t < 0.0) { if (k == 0) sum += mix(uBack, uBack2, smoothstep(-0.25, 0.45, d.y)); else sum += left * (sky(d) + (mirror ? lamps(d) * uShine : vec3(0.0))); break; }
        vec3 p = o + d * t, n = facing(p); Skin s = Skin(vec3(0.7), 0.6, 0.0, 1.0, 0.0, vec3(0.0)); paint(id, p, n, s); if (dot(n, d) > 0.0) n = normalize(n - 1.02 * dot(n, d) * d);
        if (k == 0) mark = s.mark; if (k == 1) left *= uBounce; sum += left * s.glow;
        vec3 v = -d, lift = p + n * 0.004; float nv = max(dot(n, v), 0.03), a = max(s.rough * s.rough, 0.002); vec3 f0 = mix(vec3(0.04 * s.shine), s.color, s.metal), coat = f0 + (max(vec3(1.0 - s.rough), f0) - f0) * pow(1.0 - nv, 5.0) * min(s.shine, 1.0);
        bool ground = id < 0.5; int one = int(rnd() * float(LIGHTS)); if (one >= LIGHTS) one = 0;
        for (int i = 0; i < LIGHTS; i++) {
          if (k > 0 && i != one) continue; if (dot(uTone[i], vec3(1.0)) < 1e-4) continue;
          vec2 q = disc(); vec3 l = normalize(uDir[i] + frame(uDir[i]) * vec3(q * uWide[i], 0.0)); float nl = dot(n, l); if (nl <= 0.0) continue;
          hide = ground && uCast < 0.5; float who, far = march(lift, l, 30.0, 64, who); hide = false; if (far >= 0.0) continue;
          vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.0), e = nh * nh * (a * a - 1.0) + 1.0, D = a * a / (3.14159 * e * e), g = a * 0.5, G = 0.25 / ((nl * (1.0 - g) + g) * (nv * (1.0 - g) + g)); vec3 F = f0 + (1.0 - f0) * pow(1.0 - max(dot(h, v), 0.0), 5.0);
          vec3 body = s.color * (1.0 - s.metal) * (1.0 - f0), shine = s.rough > 0.24 ? min(D * G, 30.0) * F * 3.14159 * uShine : vec3(0.0);
          sum += left * (body + shine) * uTone[i] * nl * (k > 0 ? float(LIGHTS) : 1.0);
        }
        float glossy = clamp(max(coat.r, max(coat.g, coat.b)), 0.0, 1.0), pick = s.metal > 0.95 ? 1.0 : mix(0.1, 0.9, glossy) * step(0.001, uShine * s.shine);
        if (rnd() < pick) { vec2 q = vec2(rnd(), rnd()); float c = sqrt((1.0 - q.x) / (1.0 + (a * a - 1.0) * q.x)), r = sqrt(1.0 - c * c), b = 6.2831853 * q.y; vec3 h = frame(n) * vec3(r * cos(b), r * sin(b), c); d = reflect(d, h); if (dot(d, n) <= 0.0) break; left *= coat / pick * (s.metal > 0.5 ? 1.0 : uShine); mirror = s.rough <= 0.24; hide = false; }
        else { float z = 2.0 * rnd() - 1.0, b = 6.2831853 * rnd(); d = normalize(n + vec3(sqrt(1.0 - z * z) * vec2(cos(b), sin(b)), z) * 0.999); left *= s.color * (1.0 - s.metal) * (1.0 - glossy) / (1.0 - pick); mirror = false; hide = ground && uContact < 0.5; }
        o = lift; if (dot(left, vec3(1.0)) < 0.004) break;
      }
      return vec4(min(sum, vec3(12.0)), mark);
    }
    void main() {
      seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uFrame) * 26699u + 1u; rnd(); rnd();
      vec2 q = (gl_FragCoord.xy + vec2(rnd() + rnd(), rnd() + rnd()) - 1.0) / uSize * 2.0 - 1.0; q.x *= uSize.x / uSize.y;
      vec3 f = normalize(uAim - uEye), x = normalize(cross(f, vec3(0, 1, 0))), y = cross(x, f);
      vec4 c = uFlat > 0.5 ? radiance(uEye + (x * q.x + y * q.y) * uLens, f) : radiance(uEye, normalize(x * q.x + y * q.y + f * uLens));
      gl_FragColor = any(isnan(c)) ? vec4(0.0) : c;
    }`;
  const MIX = 'varying vec2 vAt; uniform sampler2D uNew, uOld; uniform float uPart; void main() { gl_FragColor = mix(texture2D(uOld, vAt), texture2D(uNew, vAt), uPart); }';
  // To the screen: exposure, a soft shoulder that starts at 0.7, and the curve of the monitor.
  const SHOW = `varying vec2 vAt; uniform sampler2D uNew, uOld; uniform float uPart, uExpose;
    void main() { vec3 c = mix(texture2D(uOld, vAt).rgb, texture2D(uNew, vAt).rgb, uPart) * uExpose; vec3 k = 0.7 + 0.3 * (1.0 - exp(-(c - 0.7) / 0.3)); c = mix(c, k, step(0.7, c));
      gl_FragColor = vec4(mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0); }`;
  const COVER = 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  const flat = T && new T.Scene(), lens = T && new T.Camera(), quad = T && new T.Mesh(new T.PlaneGeometry(2, 2)); if (T) { quad.frustumCulled = false; flat.add(quad); }
  const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: COVER, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  const run = (r, material, to) => { quad.material = material; r.setRenderTarget(to); r.render(flat, lens); };
  const vec = (v) => new T.Vector3(...v);
  let mixer, shower;

  // az: 0 is in front of the subject, next to the camera, and plus goes to the right. el: 0 is level, 90 above.
  const lampAt = (az, el) => { const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
  // Linear light from a screen color such as '#d8a070'.
  const light = (hex, k = 1) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }); };

  function scene({ map, paint, lights = 1, bounces = 4, floor, step }) {
    let material = null;
    const uniforms = T && { uSize: { value: new T.Vector2() }, uFrame: { value: 0 }, uEye: { value: vec([0, 1, 6]) }, uAim: { value: vec([0, 1, 0]) }, uLens: { value: 2.5 }, uFlat: { value: 0 }, uBounce: { value: 1 }, uCast: { value: 1 }, uContact: { value: 1 }, uShine: { value: 1 }, uDir: { value: Array.from({ length: lights }, () => vec([0, 1, 0])) }, uTone: { value: Array.from({ length: lights }, () => vec([0, 0, 0])) }, uWide: { value: Array(lights).fill(0.1) }, uSky: { value: vec([0, 0, 0]) }, uSide: { value: vec([0, 0, 0]) }, uLow: { value: vec([0, 0, 0]) }, uBack: { value: vec([0, 0, 0]) }, uBack2: { value: vec([0, 0, 0]) }, uMore: { value: [0, 0, 0, 0] }, uTint: { value: [1, 1, 1, 1] } };
    function light3(o) {
      const u = uniforms;
      u.uEye.value.set(...o.eye); u.uAim.value.set(...o.aim); u.uLens.value = o.lens; u.uFlat.value = o.flat ? 1 : 0;
      u.uBounce.value = o.bounce ?? 1; u.uCast.value = o.cast ?? 1; u.uContact.value = o.contact ?? 1; u.uShine.value = o.shine ?? 1;
      for (let i = 0; i < lights; i++) { const l = o.lights[i] || {}; u.uDir.value[i].set(...lampAt(l.az || 0, l.el ?? 40)); u.uTone.value[i].set(...(l.tone || [0, 0, 0])); u.uWide.value[i] = Math.tan((((l.wide ?? 8) / 2) * Math.PI) / 180); }
      u.uSky.value.set(...o.sky); u.uSide.value.set(...(o.side || o.sky)); u.uLow.value.set(...(o.low || [0, 0, 0])); u.uBack.value.set(...o.back); u.uBack2.value.set(...(o.back2 || o.back));
      u.uMore.value = o.more || [0, 0, 0, 0]; u.uTint.value = o.tint || [1, 1, 1, 1];
    }
    function take() {
      const target = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false });
      let raw, a, b, old, n = 0, key = '', seen = 0, each = 3, frame = 0, kept = null, keptKey = '', moving = false, fading = false, going = null;
      const copy = (r, from, other, part, to) => { const u = mixer.uniforms; u.uNew.value = from.texture; u.uOld.value = other.texture; u.uPart.value = part; run(r, mixer, to); };
      function ready(w, h, d) {
        const r = GL.get(KIND); if (!r) return null;
        material ||= pass(TRACE({ map, paint, lights, bounces, floor, step }), uniforms);
        mixer ||= pass(MIX, { uNew: { value: null }, uOld: { value: null }, uPart: { value: 1 } });
        shower ||= pass(SHOW, { uNew: { value: null }, uOld: { value: null }, uPart: { value: 1 }, uExpose: { value: 1 } });
        raw ||= target(); a ||= target(); b ||= target(); old ||= target();
        const pw = Math.round(w * d), ph = Math.round(h * d); if (a.width !== pw || a.height !== ph) { for (const t of [raw, a, b, old]) t.setSize(pw, ph); n = 0; key = ''; moving = fading = false; }
        return r;
      }
      const faded = () => (fading ? Math.min(1, n / 40) : 1);
      // One more sample for every pixel. While something moves, older samples fade out. At rest all of them count the same.
      function sample(r, o) { light3(o); uniforms.uSize.value.set(a.width, a.height); uniforms.uFrame.value = frame = (frame + 1) % 100000; run(r, material, raw); n++; copy(r, raw, a, moving ? Math.max(1 / n, 0.07) : 1 / n, b); [a, b] = [b, a]; }
      function develop(r, o) { const u = shower.uniforms; u.uNew.value = a.texture; u.uOld.value = old.texture; u.uPart.value = faded(); u.uExpose.value = o.expose ?? 1; r.setSize(a.width, a.height, false); run(r, shower, null); }
      function save(r) { kept ||= document.createElement('canvas'); if (kept.width !== a.width || kept.height !== a.height) { kept.width = a.width; kept.height = a.height; } kept.getContext('2d', { willReadFrequently: true }).drawImage(r.domElement, 0, 0); keptKey = key; }
      // For a first picture the page stays free while the samples are made.
      async function whole(r, o) {
        const mine = key; await GL.compiled(r, () => { light3(o); run(r, material, raw); run(r, mixer, b); run(r, shower, null); r.setRenderTarget(null); });
        while (mine === key && n < DONE) { GL.now(() => { for (let i = 0; i < 11; i++) sample(r, o); r.setRenderTarget(null); }); await Demo.art.quiet(r.getContext()); }
        going = null;
      }
      function draw(ctx, x, y, w, h, o) {
        const real = Math.min(ctx.getTransform().a || 1, SHARP), next = JSON.stringify([o, w, h]);
        if (next === keptKey && key === next && Math.abs(kept.width - w * real) < 2) { ctx.drawImage(kept, x, y, w, h); return true; }
        const r = ready(w, h, real); if (!r) { U.text(ctx, 'WebGL is not available in this browser', x + w / 2, y + h / 2, U.C.bad, 12, 'center'); return false; }
        const now = performance.now(), gap = now - seen; seen = now;
        if (Demo.art.patient() && (next !== key || n < DONE)) {
          if (next !== key) { key = next; n = 0; moving = fading = false; going = null; }
          Demo.art.later((going ||= whole(r, o))); ctx.fillStyle = U.C.bg; ctx.fillRect(x, y, w, h); return false;
        }
        GL.now(() => {
          if (next !== key) { if (key && n) { if (fading) { copy(r, a, old, faded(), b); [a, b] = [b, a]; } moving = true; n = 12; } fading = false; key = next; }
          else if (moving) { copy(r, a, a, 1, old); moving = false; fading = true; n = 0; } // at rest: a new picture from zero, over the rough one
          if (gap < 200) each = Math.max(1, Math.min(8, each + (gap < 19 ? 0.1 : gap > 26 ? -0.5 : 0)));
          for (let k = n ? Math.round(each) : fading ? 6 : 40; k > 0 && (moving || n < DONE); k--) sample(r, o);
          develop(r, o);
        });
        r.setRenderTarget(null); ctx.drawImage(r.domElement, x, y, w, h); if (n >= DONE && !moving) save(r);
        return true;
      }
      // The color on the screen at a place in the picture, from 0 to 1. Null until the picture is finished.
      function color(u, v, size = 3) { if (!kept || keptKey !== key) return null; const d = kept.getContext('2d', { willReadFrequently: true }).getImageData(Math.round(u * kept.width) - size, Math.round(v * kept.height) - size, size * 2 + 1, size * 2 + 1).data, c = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) c[k] += d[i + k] / (d.length / 4); return c; }
      return { draw, color, get done() { return keptKey === key && Boolean(kept); } };
    }
    return { take };
  }

  // Where a point of the scene is in the picture, for labels.
  function place(o, w, h) {
    const f = norm(sub(o.aim, o.eye)), x = norm(cross(f, [0, 1, 0])), y = cross(x, f);
    return (p) => { const q = sub(p, o.eye), z = o.flat ? o.lens : dot(q, f) / o.lens; const u = dot(q, x) / z / (w / h), v = dot(q, y) / z; return [(u * 0.5 + 0.5) * w, (0.5 - v * 0.5) * h]; };
  }
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  window.Demo.Traced = { scene, FACE, light, lampAt, place, norm, dot, sub, cross };
})();
