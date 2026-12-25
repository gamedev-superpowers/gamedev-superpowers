// needs: glow
// Area lights with linearly transformed cosines: a dark studio with a glossy floor and four rubber ducks. Any shape drawn
// in the air becomes a light, and each pixel works out what it receives from the whole outline, one term for every edge.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, NOISE, cover } = Glow;
  const W = U.W, VIEW = 408, PANEL = 146, H = VIEW + PANEL;
  const LIGHTS = 4, EDGES = 16, OPEN = 3, DUCKS = 4, BACK = -5, FOV = 40; // three lights to draw, and a lamp above the picture
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], damp = (rate, dt) => 1 - Math.exp(-rate * dt);

  // ---------------------------------------------------------------- the table
  // Fitted for this demo with media/demo-art/fit_ltc.mjs. One row for each view angle, one column for each roughness:
  // four numbers of the inverse matrix, how much the material reflects, and its Fresnel part.
  const TABLE = {"size":24,"ends":[[0.01277,1.00982],[-0.11863,0.80134],[-0.55507,0.16411],[0.00089,1.27786],[0.55411,1],[0,0.93194]]};
  TABLE.data = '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';
  const table = (() => {
    const raw = Uint8Array.from(atob(TABLE.data), (c) => c.charCodeAt(0)), list = new Uint16Array(raw.buffer), n = TABLE.size * TABLE.size, one = new Float32Array(n * 4), two = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { const [a, b] = TABLE.ends[k], v = list[i * 6 + k] / 65535 * (b - a) + a, q = Math.sign(v) * v * v; if (k < 4) one[i * 4 + k] = q; else two[i * 4 + k - 4] = q; }
    return { one, two };
  })();

  // ---------------------------------------------------------------- shaders
  const AREA = `
    #define EDGES ${EDGES}
    uniform vec3 uPoly[${LIGHTS * EDGES}], uTint[${LIGHTS}], uHeart[${LIGHTS}]; uniform int uCount[${LIGHTS}]; uniform float uSize[${LIGHTS}], uMode, uRough, uTime; uniform sampler2D uOne, uTwo, uSpots; uniform vec3 uEye;
    const float PI = 3.14159265;
    // The angle between two corners divided by its sine, as a fraction that stays precise for bright lights.
    vec3 term(vec3 a, vec3 b) { float x = dot(a, b), y = abs(x), v = (0.871854 + (0.499413 + 0.014180 * y) * y) / (3.487423 + (4.217592 + y) * y); return cross(a, b) * (x > 0.0 ? v : 0.5 * inversesqrt(max(1.0 - x * x, 1e-7)) - v); }
    // Every corner goes through the matrix, what lies under the horizon is cut away, and each edge adds one term.
    float outline(mat3 m, vec3 p, int which) {
      int n = uCount[which]; if (n < 3) return 0.0; int base = which * EDGES; vec3 a = m * (uPoly[base + n - 1] - p), first = vec3(0.0), gone = vec3(0.0), sum = vec3(0.0); bool out2 = false, any2 = false, early = false;
      for (int k = 0; k < EDGES; k++) {
        if (k >= n) break; vec3 b = m * (uPoly[base + k] - p);
        if (a.z > 0.0 || b.z > 0.0) {
          vec3 s = a, e = b; if (a.z <= 0.0) s = mix(a, b, a.z / (a.z - b.z)); if (b.z <= 0.0) e = mix(a, b, a.z / (a.z - b.z)); s = normalize(s); e = normalize(e);
          if (a.z <= 0.0) { if (out2) { sum += term(gone, s); out2 = false; } else { first = s; early = true; } }
          sum += term(s, e); if (b.z <= 0.0) { gone = e; out2 = true; }
        }
        a = b;
      }
      if (out2 && early) sum += term(gone, first);
      return abs(sum.z);
    }
    mat3 frameOf(vec3 n, vec3 v) { vec3 x = normalize(v - n * dot(v, n) + vec3(1e-5, 0.0, 0.0)), y = cross(n, x); return transpose(mat3(x, y, n)); }
    vec2 slot(float rough, float nv) { return (vec2(rough, sqrt(1.0 - nv)) * ${(TABLE.size - 1).toFixed(1)} + 0.5) / ${TABLE.size.toFixed(1)}; }
    float lobe(vec3 n, vec3 v, vec3 l, float a) { vec3 h = normalize(v + l); float nh = max(dot(n, h), 0.0), nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.02), d = nh * nh * (a * a - 1.0) + 1.0, k = a * 0.5; return a * a / (PI * d * d) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)); }
    // x: what a matte surface receives, y: what a glossy one reflects towards the eye, before Fresnel.
    vec2 receive(vec3 p, vec3 n, vec3 v, float rough, mat3 plain, mat3 squash, int which, vec2 seed) {
      vec2 sum = vec2(0.0); int take = uMode < 0.5 ? 0 : uMode < 1.5 ? 1 : 4; if (take == 0) sum = vec2(outline(plain, p, which), outline(squash * plain, p, which)); float a = max(rough * rough, 0.002);
      for (int k = 0; k < 4; k++) { if (k >= take) break; vec3 at = uMode < 1.5 ? uHeart[which] : texture2D(uSpots, vec2(fract(hash(seed + float(k) * 7.31) + 0.1), (float(which) + 0.5) / ${LIGHTS}.0)).xyz, to = at - p; float d2 = dot(to, to); vec3 l = to / sqrt(d2); float nl = max(dot(n, l), 0.0), face = which == 3 ? abs(l.y) : abs(l.z), w = uSize[which] * face / d2 * nl; sum += vec2(w / PI, w * lobe(n, v, l, a)) / float(take); }
      return take == 0 ? sum : min(sum, vec2(60.0));
    }
    vec3 shade(vec3 p, vec3 n, vec3 v, vec3 matte, float f0, float rough, float hidden, vec2 seed) {
      float nv = clamp(dot(n, v), 0.02, 1.0); vec2 s = slot(rough, nv); vec4 t = texture2D(uOne, s), q = texture2D(uTwo, s); mat3 plain = frameOf(n, v), squash = mat3(vec3(t.x, 0.0, t.z), vec3(0.0, 1.0, 0.0), vec3(t.y, 0.0, t.w)); float shine = f0 * q.x + (1.0 - f0) * q.y; vec3 c = vec3(0.0);
      for (int k = 0; k < ${LIGHTS}; k++) { if (uCount[k] < 3) continue; vec2 g = receive(p, n, v, rough, plain, squash, k, seed + float(k) * 3.7); float scale = uMode < 0.5 ? shine : (f0 + (1.0 - f0) * pow(1.0 - nv, 5.0)); c += uTint[k] * (matte * g.x + scale * g.y * (1.0 - hidden)); }
      return c;
    }`;
  const FLOCK = `
    uniform vec4 uDuck[${DUCKS}], uTurn[${DUCKS}]; uniform vec2 uBlink;
    float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
    float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
    vec3 spin(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
    vec3 lean(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.y, c * p.y - s * p.x, p.z); }
    vec3 headOf(vec3 p, vec4 t) { return lean(spin(p - vec3(0.44, 1.34, 0.0), t.x), t.y); }
    // x: the rubber body, y: the beak.
    vec2 duck(vec3 p, vec4 t) {
      float d = egg(p - vec3(-0.03, 0.55, 0.0), vec3(0.86, 0.56, 0.64)); vec3 tail = lean(p - vec3(-0.74, 0.84, 0.0), -0.55); d = join(d, egg(tail, vec3(0.36, 0.13, 0.24)), 0.22);
      vec3 w = p; w.z = abs(w.z); w = lean(w - vec3(-0.14, 0.66, 0.57), -0.18); d = join(d, egg(w, vec3(0.44, 0.25, 0.13)), 0.07); w = lean(w - vec3(-0.34, 0.05, 0.02), -0.35); d = join(d, egg(w, vec3(0.24, 0.10, 0.08)), 0.06);
      vec3 h = headOf(p, t); d = join(d, egg(p - vec3(0.36, 0.98, 0.0), vec3(0.34, 0.30, 0.33)), 0.20); d = join(d, length(h) - 0.43, 0.10); d = join(d, egg(lean(h - vec3(-0.08, 0.43, 0.0), 0.7), vec3(0.05, 0.12, 0.05)), 0.06);
      vec3 b = h - vec3(0.45, -0.07, 0.0); b.y -= b.x * b.x * 0.7; float beak = join(egg(b - vec3(0.02, 0.03, 0.0), vec3(0.24, 0.065, 0.21)), egg(b - vec3(-0.01, -0.055, 0.0), vec3(0.18, 0.045, 0.16)), 0.012); return vec2(d, beak);
    }
    vec3 into(vec3 p, int k) { return spin(p - uDuck[k].xyz, uTurn[k].z) / uDuck[k].w; }
    float far(vec3 p, int k) { vec2 d = duck(into(p, k), uTurn[k]); return min(d.x, d.y) * uDuck[k].w; }
    // Walks along a ray to the nearest duck. Returns the distance, which duck, and how much of the pixel it fills.
    vec3 seek(vec3 o, vec3 d, float wide) {
      vec3 got = vec3(1e3, -1.0, 0.0);
      for (int k = 0; k < ${DUCKS}; k++) {
        vec3 c = uDuck[k].xyz + vec3(0.0, 0.86, 0.0) * uDuck[k].w - o; float r = 1.18 * uDuck[k].w, b = dot(c, d), h = r * r - (dot(c, c) - b * b); if (h < 0.0 || b + sqrt(h) < 0.0) continue; h = sqrt(h);
        float t = max(b - h, 0.0), best = 9.0, at = t; for (int j = 0; j < 44; j++) { float q = far(o + d * t, k), w = q / (wide * max(t, 0.4)); if (w < best) { best = w; at = t; } if (q < 0.0006 * uDuck[k].w || t > b + h) break; t += q * 0.95; }
        float fill = clamp(1.0 - best, 0.0, 1.0); if (fill > got.z * 0.99 && fill > 0.01 && (at < got.x || got.z < 0.5)) got = vec3(at, float(k), fill);
      }
      return got;
    }
    // How much of a widening cone the ducks fill, with an egg for the body and a ball for the head.
    float block(vec3 o, vec3 d, vec3 at, vec3 r, float wide) { o = (o - at) / r; d /= r; float k = length(d), t = max(-dot(o, d) / (k * k), 0.0), near = length(o + d * t), w = wide * t * k + 0.02; return smoothstep(1.0 + w, 1.0 - w, near) * min(1.0, 1.0 / (w * w)); }
    float veil(vec3 o, vec3 d, float wide) { float open2 = 1.0; for (int k = 0; k < ${DUCKS}; k++) { vec3 q = into(o, k), e = spin(d, uTurn[k].z); open2 *= (1.0 - block(q, e, vec3(-0.05, 0.58, 0.0), vec3(0.86, 0.58, 0.64), wide)) * (1.0 - block(q, e, vec3(0.42, 1.26, 0.0), vec3(0.44, 0.50, 0.44), wide)); } return 1.0 - open2; }
    vec3 facing(vec3 p, int k) { vec2 e = vec2(0.0018, -0.0018); return normalize(e.xyy * far(p + e.xyy, k) + e.yyx * far(p + e.yyx, k) + e.yxy * far(p + e.yxy, k) + e.xxx * far(p + e.xxx, k)); }
    float cover2(vec3 p, vec3 n) { float dim = 1.0; for (int k = 0; k < ${DUCKS}; k++) { vec3 c = uDuck[k].xyz + vec3(-0.02, 0.50, 0.0) * uDuck[k].w - p; float l = length(c), r = 0.66 * uDuck[k].w; dim *= 1.0 - clamp(dot(n, c / l), 0.0, 1.0) * clamp(r * r / (l * l), 0.0, 1.0) * 0.92; } return dim; }
    vec3 duckColor(vec3 p, int k, vec3 v, vec2 seed) {
      vec3 n = facing(p, k), q = into(p, k), h = headOf(q, uTurn[k]); vec2 d = duck(q, uTurn[k]); vec3 matte = vec3(0.92, 0.56, 0.035); float rough = 0.24; if (d.y < d.x) { matte = vec3(0.90, 0.17, 0.015); rough = 0.30; }
      vec3 eye = vec3(h.x - 0.335, h.y - 0.10, abs(h.z) - 0.235); float shut = uBlink.x == float(k) ? uBlink.y : 0.0, r = length(eye); if (r < 0.078 && d.x < d.y) { matte = vec3(0.012); rough = 0.10; if (shut > 0.5 && abs(eye.y) > 0.014) { matte = vec3(0.92, 0.56, 0.035); rough = 0.24; } else if (shut < 0.5 && length(eye - vec3(0.004, 0.036, -0.004)) < 0.030) matte = vec3(6.0); } else if (r < 0.098 && d.x < d.y) matte *= 0.62;
      float under = clamp(0.35 + 0.65 * smoothstep(-0.9, 0.5, n.y) + 0.0, 0.0, 1.0) * clamp(0.35 + p.y / uDuck[k].w * 1.6, 0.0, 1.0), crease = clamp(0.3 + 0.7 * far(p + n * 0.09 * uDuck[k].w, k) / (0.09 * uDuck[k].w), 0.0, 1.0);
      vec3 c = shade(p, n, v, matte * under * crease, 0.045, rough, 0.0, seed); vec3 floorGlow = vec3(0.0); for (int j = 0; j < 3; j++) if (uCount[j] > 2) floorGlow += uTint[j] * uSize[j]; return c + matte * floorGlow * 0.006 * clamp(-n.y * 0.7 + 0.5, 0.0, 1.0) + matte * 0.010;
    }`;
  const STUDIO = `${AREA} ${FLOCK} uniform mat4 uBack; uniform float uWide; uniform vec3 uMark;
    float inside2(vec2 p, int which, out float away) { int n = uCount[which], base = which * EDGES; float d = 1e9, s = 1.0; vec2 a = uPoly[base + n - 1].xy; for (int k = 0; k < EDGES; k++) { if (k >= n) break; vec2 b = uPoly[base + k].xy, e = a - b, w = p - b, q = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(q, q)); bvec3 c = bvec3(p.y >= b.y, p.y < a.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; a = b; } away = s * sqrt(d); return away; }
    float grime(vec2 p) { float a = noise(p * 1.3 + 4.0) * 0.6 + noise(p * 3.7) * 0.4; return a; }
    void main() {
      vec4 q = uBack * vec4(vAt * 2.0 - 1.0, 0.5, 1.0); vec3 d = normalize(q.xyz / q.w - uEye), c = vec3(0.004, 0.005, 0.009); vec2 seed = gl_FragCoord.xy + fract(uTime * 0.37) * 517.0;
      c += vec3(0.010, 0.012, 0.024) * exp(-abs(d.y - 0.02) * 6.0);
      if (d.y < -0.002) {
        float t = -uEye.y / d.y; vec3 p = uEye + d * t, n = vec3(0.0, 1.0, 0.0), v = -d; float g = grime(p.xz);
        vec2 cell = p.xz / 0.62, f = fract(cell), w = fwidth(cell); float odd = mod(floor(cell.x) + floor(cell.y), 2.0); vec2 edge = min(f, 1.0 - f) / max(w, 1e-4); float fade = clamp(1.0 - max(w.x, w.y) * 1.2, 0.0, 1.0), seam = 1.0 - clamp(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 0.62 / 0.008, 0.0, 1.0);
        float white = mix(0.5, mix(odd, 0.5, 1.0 - clamp(min(edge.x, edge.y) + 0.5, 0.5, 1.0)), fade); vec3 matte = mix(vec3(0.012, 0.012, 0.016), vec3(0.44, 0.43, 0.42), white) * (0.86 + 0.2 * g) * (1.0 - 0.7 * seam * fade);
        float rough = clamp(uRough * (0.72 + 0.62 * g) + seam * fade * 0.2, 0.045, 1.0), dim = cover2(p, n);
        vec3 r = reflect(d, n), hit = vec3(0.0); float blur = clamp(1.3 - rough * 4.0, 0.0, 1.0); if (blur > 0.0) hit = seek(p + n * 0.002, r, 0.006); float hidden = veil(p, r, 0.004 + rough * rough * 0.9);
        c = shade(p, n, v, matte * dim, 0.045, rough, hidden, seed); if (hit.z > 0.01) { vec3 o = p + r * hit.x; float fr = 0.045 + 0.955 * pow(1.0 - max(dot(n, v), 0.0), 5.0); c += duckColor(o, int(hit.y), -r, seed) * hit.z * fr * blur; }
        c *= exp(-max(t - 9.0, 0.0) * 0.10); float ring = abs(length((p.xz - uMark.xz)) - 0.085); c = mix(c, vec3(1.5), smoothstep(0.016, 0.010, ring) * uMark.y);
      }
      float tz = (${BACK.toFixed(2)} - uEye.z) / d.z; vec3 at = uEye + d * tz;
      if (at.y > 0.0) for (int k = 0; k < ${OPEN}; k++) { if (uCount[k] < 3) continue; float away; inside2(at.xy, k, away); float px = uWide * tz; vec3 tone = uTint[k]; c = mix(c, tone * 0.62 + dot(tone, vec3(0.03)), clamp(0.5 - away / px, 0.0, 1.0)); c += tone * 0.010 * exp(-max(away, 0.0) * 1.3); }
      vec3 hit = seek(uEye, d, uWide); if (hit.z > 0.01) c = mix(c, duckColor(uEye + d * hit.x, int(hit.y), -d, seed), hit.z);
      gl_FragColor = vec4(max(c, 0.0), 1.0);
    }`;

  // ---------------------------------------------------------------- the stage, built once
  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ samples: 0, levels: 6, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return c * (1.0 - dot(q, q) * 0.5); }' }); if (!view) return (stage = null);
    const own = (value) => ({ value });
    // Older phones cannot blend between floats of 32 bits, so the table is stored in 16.
    const half = (list) => { const f = new Float32Array(1), i = new Int32Array(f.buffer); return Uint16Array.from(list, (v) => { f[0] = v; const x = i[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? s : e > 30 ? s | 0x7bff : s | (e << 10) | m; }); };
    const soft = (data) => Object.assign(new T.DataTexture(half(data), TABLE.size, TABLE.size, T.RGBAFormat, T.HalfFloatType), { magFilter: T.LinearFilter, minFilter: T.LinearFilter, needsUpdate: true });
    const spots = Object.assign(new T.DataTexture(new Float32Array(64 * LIGHTS * 4), 64, LIGHTS, T.RGBAFormat, T.FloatType), { needsUpdate: true }), v3 = (n) => Array.from({ length: n }, () => new T.Vector3());
    const uniforms = { uPoly: own(v3(LIGHTS * EDGES)), uTint: own(v3(LIGHTS)), uHeart: own(v3(LIGHTS)), uCount: own([0, 0, 0, 0]), uSize: own([0, 0, 0, 0]), uMode: own(0), uRough: own(0.2), uTime: own(0), uOne: own(soft(table.one)), uTwo: own(soft(table.two)), uSpots: own(spots), uEye: own(new T.Vector3()), uDuck: own(new Float32Array(DUCKS * 4)), uTurn: own(new Float32Array(DUCKS * 4)), uBlink: own(new T.Vector2(-1, 0)), uBack: own(new T.Matrix4()), uWide: own(0.002), uMark: own(new T.Vector3()) };
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, W / VIEW, 0.1, 60), wall = cover(STUDIO, uniforms); scene.add(wall); return (stage = { view, uniforms, scene, camera, spots });
  }

  // ---------------------------------------------------------------- lights: any outline
  const TINTS = [['#ff2f8e', 9], ['#ffd23c', 7.5], ['#21d4ff', 8], ['#7dff5a', 7], ['#b06bff', 9.5], ['#ff6a2a', 8.5]];
  const SHAPES = {
    heart: Array.from({ length: 16 }, (_, k) => { const a = k / 16 * Math.PI * 2; return [0.98 * Math.sin(a) ** 3, 0.80 * Math.cos(a) - 0.32 * Math.cos(2 * a) - 0.12 * Math.cos(3 * a) - 0.06 * Math.cos(4 * a) + 0.12]; }),
    star: Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2, r = k % 2 ? 0.45 : 1.05; return [Math.sin(a) * r, Math.cos(a) * r]; }),
    bolt: [[0.25, 1.05], [-0.62, -0.10], [-0.08, -0.10], [-0.30, -1.05], [0.62, 0.22], [0.08, 0.22], [0.52, 1.05]],
    moon: [...Array.from({ length: 9 }, (_, k) => { const a = -2.35 + k / 8 * 4.7; return [-Math.cos(a), Math.sin(a)]; }), ...Array.from({ length: 6 }, (_, k) => { const a = 1.95 - (k + 0.5) / 6 * 3.9; return [0.42 - Math.cos(a) * 0.80, Math.sin(a) * 0.76]; })],
    fish: [[-1.1, 0], [-0.72, 0.40], [-0.2, 0.58], [0.3, 0.42], [0.62, 0.12], [1.12, 0.52], [0.98, 0], [1.12, -0.52], [0.62, -0.12], [0.3, -0.42], [-0.2, -0.58], [-0.72, -0.40]],
  };
  const areaOf = (p) => Math.abs(p.reduce((s, [x, y], k) => { const [a, b] = p[(k + 1) % p.length]; return s + x * b - a * y; }, 0)) / 2;
  // Points spread over the shape, for the two methods that do not know its outline.
  function spread(p) { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], out = [], within = (x, y) => { let odd = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) odd = !odd; return odd; }; for (let k = 1; out.length < 64 && k < 6000; k++) { const x = lerp(lo[0], hi[0], (k * 0.7548777) % 1), y = lerp(lo[1], hi[1], (k * 0.5698403) % 1); if (within(x, y)) out.push([x, y]); } while (out.length && out.length < 64) out.push(out[out.length % 7]); return out; }
  // Fewer corners, same shape: the corner that matters least goes first.
  function trim(points, most) { const p = points.map((q) => [...q]), loss = (k) => { const a = p[(k + p.length - 1) % p.length], b = p[k], c = p[(k + 1) % p.length]; return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; }, whole = areaOf(p); while (p.length > 3) { let best = 0, low = 1e9; for (let k = 0; k < p.length; k++) { const l = loss(k); if (l < low) { low = l; best = k; } } if (p.length <= most && low > whole * 0.004) break; p.splice(best, 1); } return p; }
  function hang(S, points) { const p = trim(points, EDGES - 1), size = areaOf(p); if (p.length < 3 || size < 0.03) return null; const spots = spread(p); if (spots.length < 64) return null; const [hex, power] = TINTS[S.next++ % TINTS.length], one = { p, size, spots, hex, tint: light(hex, power), heart: [spots.reduce((s, q) => s + q[0], 0) / 64, spots.reduce((s, q) => s + q[1], 0) / 64], move: [0, 0], on: 0, going: false }; const alive = S.lights.filter((l) => !l.going); if (alive.length >= OPEN) alive[0].going = true; S.lights.push(one); S.newest = one; return one; }
  const placed = (name, x, y, s, turn = 0) => SHAPES[name].map(([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) * s, y + (a * Math.sin(turn) + b * Math.cos(turn)) * s]);

  // ---------------------------------------------------------------- the same sum, twice, for one spot on the floor
  const DISC = 46;
  const ggx = (V, L, a) => { if (L[2] <= 0) return 0; const h = unit(add(V, L)), d = h[2] * h[2] * (a * a - 1) + 1, k = (c) => (-1 + Math.sqrt(1 + a * a * (1 / (c * c) - 1))) / 2; return a * a / (Math.PI * d * d) / (1 + k(V[2]) + k(L[2])) / (4 * V[2]); };
  function matrixAt(rough, nv) { const n = TABLE.size, x = clamp(rough * (n - 1), 0, n - 1.001), y = clamp(Math.sqrt(1 - nv) * (n - 1), 0, n - 1.001), i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; return [0, 1, 2, 3].map((k) => lerp(lerp(table.one[(j * n + i) * 4 + k], table.one[(j * n + i + 1) * 4 + k], f), lerp(table.one[((j + 1) * n + i) * 4 + k], table.one[((j + 1) * n + i + 1) * 4 + k], f), g)); }
  function clip(list) { const out = []; list.forEach((b, k) => { const a = list[(k + list.length - 1) % list.length], cut = () => add(a, add(b, a, -1), a[2] / (a[2] - b[2])); if (a[2] > 0 !== b[2] > 0) out.push(cut()); if (b[2] > 0) out.push(b); }); return out.map(unit); }
  function compare(S) {
    const l = S.newest; if (!l || !stage) return; const eye = stage.camera.position.toArray(), P = S.mark, V = unit(add(eye, P, -1)), nv = V[1], x = unit([V[0], 0, V[2]]), y = cross([0, 1, 0], x), local = (q) => { const d = add(q, P, -1); return [dot(d, x), dot(d, y), d[1]]; }, a = S.rough * S.rough, view = [Math.sqrt(1 - nv * nv), 0, nv];
    const corners = l.p.map(([u, v]) => local([u + l.move[0], v + l.move[1], BACK])), m = matrixAt(S.rough, nv), squash = ([p, q, r]) => [m[0] * p + m[1] * r, q, m[2] * p + m[3] * r], real = clip(corners), bent = clip(corners.map(squash));
    // The long way: throw rays where the floor reflects, and count those that reach the light.
    let hits = 0, all = 0; const poly = l.p; for (let k = 0; k < 1500; k++) { const u = (k + 0.5) / 1500, p = 2 * Math.PI * ((k * 0.61803399) % 1), r = a * Math.sqrt(u / (1 - u)), h = unit([r * Math.cos(p), r * Math.sin(p), 1]), c = dot(h, view), d = h.map((v, i) => 2 * c * v - view[i]); if (d[2] <= 0 || c <= 0) continue; const w = ggx(view, d, a) * 4 * c / (a * a / (Math.PI * (h[2] * h[2] * (a * a - 1) + 1) ** 2) * h[2]); all += w; const way = add(x.map((v) => v * d[0]), add(y.map((v) => v * d[1]), [0, d[2], 0])), t = (BACK - P[2]) / way[2]; if (t <= 0) continue; const s = P[0] + way[0] * t - l.move[0], q = P[1] + way[1] * t - l.move[1]; let odd = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i][1] > q) !== (poly[j][1] > q) && s < (poly[j][0] - poly[i][0]) * (q - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) odd = !odd; if (odd) hits += w; }
    let sum = 0; bent.forEach((p, k) => { const q = bent[(k + 1) % bent.length], c = cross(p, q), s = len(c); if (s > 1e-7) sum += c[2] / s * Math.atan2(s, dot(p, q)); }); S.sums = { rays: all ? hits / all : 0, edges: Math.abs(sum) / (2 * Math.PI), real, bent, view, a, corners: l.p.length, hex: l.hex };
  }
  const discs = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = DISC; return c; });
  function paintDiscs(S) {
    const s = S.sums; if (!s) return; discs.forEach((cv, which) => { const c = cv.getContext('2d'), image = c.createImageData?.(DISC, DISC); if (!image) return; let top = 1e-6; const v = new Float32Array(DISC * DISC).fill(-1); for (let j = 0; j < DISC; j++) for (let i = 0; i < DISC; i++) { const y = (i + 0.5) / DISC * 2 - 1, x = (j + 0.5) / DISC * 2 - 1, r = x * x + y * y; if (r > 0.98) continue; const d = [x, y, Math.sqrt(1 - r)], q = which ? d[2] : ggx(s.view, d, s.a); v[j * DISC + i] = q; top = Math.max(top, q); } v.forEach((q, k) => { if (q < 0) return; const u = Math.sqrt(q / top); image.data.set([lerp(20, 255, u), lerp(24, 246, u), lerp(38, 226, u), 255], k * 4); }); c.putImageData(image, 0, 0); });
  }

  // ---------------------------------------------------------------- the picture
  const FLOCKS = [[-0.95, 0, 0.1, 0.92, -2.5], [0.62, 0, 0.75, 0.42, -2.6], [1.45, 0, 0.5, 0.40, -2.95], [2.2, 0, 0.85, 0.38, -2.35]];
  function aim() { const c = stage.camera; c.position.set(0, 1.15, 6.2); c.lookAt(0, 0.6, 0); c.updateMatrixWorld(); }
  function render(ctx, S) {
    const s = build(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    aim(); const u = s.uniforms, { camera } = s; u.uEye.value.copy(camera.position); u.uBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); u.uTime.value = S.t; u.uMode.value = S.mode; u.uRough.value = S.rough; u.uWide.value = 2 * Math.tan(FOV * Math.PI / 360) / (VIEW * Math.min(ctx.getTransform().a || 1, 2)); u.uMark.value.set(S.mark[0], S.ring, S.mark[2]);
    const data = s.spots.image.data; for (let k = 0; k < LIGHTS; k++) { const l = k < OPEN ? S.slots[k] : LAMP; u.uCount.value[k] = l ? l.p.length : 0; if (!l) continue; const flick = l === LAMP ? 1 : l.on; u.uTint.value[k].set(...l.tint.map((v) => v * flick)); u.uSize.value[k] = l.size; const world = (q) => (l === LAMP ? [q[0], 5.4, q[1]] : [q[0] + l.move[0], q[1] + l.move[1], BACK]); u.uHeart.value[k].set(...world(l.heart)); l.p.forEach((q, i) => u.uPoly.value[k * EDGES + i].set(...world(q))); l.spots.forEach((q, i) => data.set(world(q), (k * 64 + i) * 4)); } s.spots.needsUpdate = true;
    FLOCKS.forEach(([x, y, z, scale, turn], k) => { const b = S.birds[k]; u.uDuck.value.set([x, y + Math.max(0, Math.sin(b.hop * Math.PI)) * 0.16 * scale, z, scale], k * 4); u.uTurn.value.set([b.look, b.nod, turn + Math.sin(S.t * 0.9 + k * 1.7) * 0.03, 0], k * 4); }); u.uBlink.value.set(Math.floor(S.t / 1.3) * 7 % 4, S.t % 1.3 < 0.12 ? 1 : 0);
    s.view.draw(ctx, s.scene, camera, [0, 0, W, VIEW], { glow: 0.34, expose: 1.0, time: S.t });
    if (S.stroke?.length > 1) { ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; const tone = TINTS[S.next % TINTS.length][0]; for (const [w, a] of [[16, 0.16], [8, 0.35], [3.5, 1]]) { ctx.globalAlpha = a; ctx.strokeStyle = w < 4 ? C.ink : tone; ctx.lineWidth = w; ctx.beginPath(); S.stroke.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); } ctx.restore(); }
  }
  const LAMP = (() => { const p = [[-2.6, 2.4], [2.2, 2.4], [2.2, 4.6], [-2.6, 4.6]]; return { p, size: areaOf(p), spots: spread(p), heart: [-0.2, 3.5], tint: [2.6, 2.7, 3.1] }; })();

  // ---------------------------------------------------------------- the panel
  const X0 = 292, MODES = [['Outline', 0], ['One point', 1], ['4 random', 2]].map(([name, mode], k) => ({ name, mode, x: X0 + k * 115, y: VIEW + 10, w: 110, h: 39 })), SLIDE = { x: X0 + 112, y: VIEW + 76, w: 214 }, CLEAR = { x: X0, y: VIEW + 100, w: 340, h: 37 };
  const inside = (m, b) => m.x >= b.x && m.x < b.x + b.w && m.y >= b.y && m.y < b.y + b.h, slideRough = (x) => clamp((x - SLIDE.x) / SLIDE.w, 0, 1) * 0.75 + 0.05;
  function panel(ctx, S, I) {
    const s = S.sums, y0 = VIEW + 10, size = 96; ['what the floor reflects', 'a plain cosine'].forEach((_, k) => {
      const x = 14 + k * 138, c = [x + size / 2, y0 + size / 2]; ctx.save(); ctx.beginPath(); ctx.arc(...c, size / 2, 0, Math.PI * 2); ctx.fillStyle = C.bg2; ctx.fill(); ctx.clip(); if (s) { ctx.drawImage(discs[k], x, y0, size, size); const list = k ? s.bent : s.real; if (list.length > 2) { ctx.beginPath(); list.forEach((a, i) => { const b = list[(i + 1) % list.length]; for (let j = 0; j < 8; j++) { const q = unit(add(a, add(b, a, -1), j / 8)), px = c[0] + q[1] * size / 2, py = c[1] + q[0] * size / 2; i || j ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } }); ctx.closePath(); ctx.globalAlpha = 0.42; ctx.fillStyle = s.hex; ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = s.hex; ctx.lineWidth = 2.4; ctx.stroke(); } } ctx.restore(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(...c, size / 2, 0, Math.PI * 2); ctx.stroke();
      if (s) { U.text(ctx, `${((k ? s.edges : s.rays) * 100).toFixed(1)}%`, x + size / 2, y0 + size + 17, k ? C.good : C.ink, 16, 'center'); U.text(ctx, k ? `${s.corners} edges` : '1,500 rays', x + size / 2, y0 + size + 33, C.mute, 13, 'center'); }
    });
    U.arrow(ctx, 116, y0 + 48, 146, y0 + 48, C.mute, 2);
    for (const b of MODES) { const on = S.mode === b.mode, tone = b.mode ? C.bad : C.good, hot = S.mine && I?.mouse.inside && inside(I.mouse, b); ctx.fillStyle = on ? tone : hot ? C.line : C.bg2; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.strokeStyle = on ? tone : C.line; ctx.stroke(); U.text(ctx, b.name, b.x + b.w / 2, b.y + 25.5, on ? C.bg : C.ink, 16, 'center'); }
    const u = (S.rough - 0.05) / 0.75; U.text(ctx, 'Rough floor', X0 + 2, SLIDE.y + 6, C.ink, 16); ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(SLIDE.x, SLIDE.y - 3, SLIDE.w, 6, 3); ctx.fill(); ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.roundRect(SLIDE.x, SLIDE.y - 3, Math.max(6, SLIDE.w * u), 6, 3); ctx.fill(); U.circle(ctx, SLIDE.x + SLIDE.w * u, SLIDE.y, 11, C.ink);
    ctx.fillStyle = S.mine && I?.mouse.inside && inside(I.mouse, CLEAR) ? C.line : C.bg2; ctx.beginPath(); ctx.roundRect(CLEAR.x, CLEAR.y, CLEAR.w, CLEAR.h, 9); ctx.fill(); ctx.strokeStyle = C.line; ctx.stroke(); U.text(ctx, S.lights.length ? 'Lights out' : 'Lights on', CLEAR.x + CLEAR.w / 2, CLEAR.y + 24.5, C.ink, 16, 'center');
  }
  const onWall = (x, y) => { aim(); const c = stage.camera, v = new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(c), o = c.position, t = (BACK - o.z) / (v.z - o.z); return [o.x + (v.x - o.x) * t, o.y + (v.y - o.y) * t]; }, onPage = ([x, y]) => { aim(); return GL.toScreen([x, y, BACK], stage.camera, 0, 0, W, VIEW); };
  const onFloor = (x, y) => { aim(); const c = stage.camera, v = new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(c), o = c.position, t = -o.y / (v.y - o.y); return [o.x + (v.x - o.x) * t, 0, o.z + (v.z - o.z) * t]; }, SKIRT = 215;
  const lit = (S, x, y) => { const [u, v] = onWall(x, y); return [...S.lights].reverse().find((l) => { if (l.going) return false; const a = u - l.move[0], b = v - l.move[1]; let odd = false; for (let i = 0, j = l.p.length - 1; i < l.p.length; j = i++) if ((l.p[i][1] > b) !== (l.p[j][1] > b) && a < (l.p[j][0] - l.p[i][0]) * (b - l.p[i][1]) / (l.p[j][1] - l.p[i][1]) + l.p[i][0]) odd = !odd; return odd; }); };
  // The spot under test: where the floor mirrors the middle of the newest light, unless somebody chose another.
  function mirror(S) { const l = S.newest; if (!l || S.chosen || !stage) return; const e = stage.camera.position, h = [l.heart[0] + l.move[0], l.heart[1] + l.move[1]], k = e.y / (e.y + h[1]); S.mark = [lerp(e.x, h[0], k), 0, lerp(e.z, BACK, k)]; }
  function start(S) { S.lights = []; S.slots = []; S.next = 0; S.chosen = false; hang(S, placed('heart', -3.3, 2.9, 0.92, 0.12)); hang(S, placed('bolt', 3.5, 2.6, 0.95, -0.12)); }
  function finish(S) { const p = S.stroke; S.stroke = null; if (!p || p.length < 6) return; const list = []; for (const q of p) { const w = onWall(...q); w[1] = Math.max(w[1], 0.08); if (!list.length || Math.hypot(w[0] - list.at(-1)[0], w[1] - list.at(-1)[1]) > 0.05) list.push(w); } if (list.length > 4 && hang(S, list)) { S.chosen = false; S.birds.forEach((b, k) => { b.wait = 0.1 + k * 0.12; }); } }

  // Nobody plays: shapes are drawn one after the other, the floor gets rough and smooth, and the two other methods have a turn.
  const ACTS = [[2.2, 'draw', 'moon', 0.35, 2.95, 0.92, 0.2], [7, 'rough', 0.34], [9.6, 'rough', 0.12], [11.6, 'mode', 1], [14.6, 'mode', 2], [17.6, 'mode', 0], [18.6, 'draw', 'fish', -3.1, 2.8, 1.0, 0.1], [23, 'move'], [28.5, 'draw', 'star', 3.5, 2.6, 0.98, -0.12], [33, 'again']];
  function direct(S, dt) {
    S.clock += dt; while (ACTS[S.act][0] < S.clock) { const [, what, a, ...rest] = ACTS[S.act]; if (what === 'draw' && stage) { const alive = S.lights.filter((l) => !l.going); if (alive.length >= OPEN) alive[0].going = true; const p = placed(a, ...rest); S.pen = { path: [...p, p[0]].map(onPage), t: 0 }; S.stroke = []; } else if (what === 'rough') S.goal = a; else if (what === 'mode') S.mode = a; else if (what === 'move') S.sway = 5; S.act++; if (what === 'again') { S.act = 0; S.clock = 0; break; } }
    if (S.pen) { const p = S.pen; p.t += dt / 1.7; const u = Math.min(p.t, 1) * (p.path.length - 1), i = Math.min(Math.floor(u), p.path.length - 2), a = p.path[i], b = p.path[i + 1]; S.stroke.push([lerp(a[0], b[0], u - i), lerp(a[1], b[1], u - i)]); if (p.t >= 1) { S.pen = null; S.stroke = null; const list = p.path.slice(0, -1).map(([x, y]) => onWall(x, y)); if (hang(S, list)) S.birds.forEach((q, k) => { q.wait = 0.1 + k * 0.12; }); } }
    if (S.sway > 0 && S.newest) { S.sway -= dt; const u = clamp(S.sway / 5, 0, 1); S.newest.move = [Math.sin(u * Math.PI * 2) * 1.6 * Math.sin(u * Math.PI), -0.95 * Math.sin(u * Math.PI) ** 2]; } S.rough += (S.goal - S.rough) * damp(2.4, dt);
  }

  define('ltc-area-lights', {
    h: H, fidelity: 'live-gpu',
    modelNote: 'Every pixel adds one term for each edge of each light, after sending the corners through a matrix from a table of 24 by 24 entries that was fitted for this demo. Outlines are cut at the horizon. As the lesson says, the method casts no shadows: the dark spot under a duck and the mirror image of the ducks come from separate, simple tricks. The two circles compare the newest light at the white ring: 1,500 rays through the real material against the exact sum for the plain cosine, so the small difference is the error of the fit.',
    play: { controls: 'draw a shape above the ducks', tap: 'Tap' },
    hint: 'Draw any closed shape in the dark above the ducks and it becomes a light. Drag a light to move it: its reflection keeps the shape and stretches towards you. Make the floor rough and the shape melts, but it stays smooth. One point loses the shape, and four random points for each light give noise. Tap the floor to move the white ring. The left circle shows what the floor reflects there and the light as seen from there. On the right, a matrix has turned the first pattern into a plain cosine and bent the light along with it, and that sum has an exact answer.',
    params: [],
    init() { const S = { t: 0, mode: 0, rough: 0.12, goal: 0.12, lights: [], slots: [], next: 0, newest: null, mark: [0, 0, 2], chosen: false, ring: 1, stroke: null, pen: null, sway: 0, sums: null, asked: -9, clock: 0, act: 0, mine: false, grab: null, birds: FLOCKS.map(() => ({ look: 0, nod: 0, hop: 0, wait: 0 })) }; start(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.mine === I.auto) { S.mine = !I.auto; S.act = 0; S.clock = 0; S.pen = null; S.stroke = null; S.sway = 0; S.goal = 0.12; if (!S.mine) { S.mode = 0; start(S); } }
      if (S.mine) {
        I.pinned = true; if (m.clicked) { if (m.y >= VIEW) { const b = MODES.find((q) => inside(m, q)); if (b) S.mode = b.mode; else if (m.x > SLIDE.x - 24 && m.y > SLIDE.y - 24 && m.y < SLIDE.y + 22) S.grab = { slide: true }; else if (inside(m, CLEAR)) { if (S.lights.length) { S.lights.forEach((l) => { l.going = true; }); S.newest = null; S.sums = null; } else start(S); } } else if (stage) { const l = lit(S, m.x, m.y); S.grab = l ? { l, from: onWall(m.x, m.y), was: [...l.move] } : m.y > SKIRT ? { floor: true } : { draw: true }; if (S.grab.draw) S.stroke = [[m.x, m.y]]; if (l) S.newest = l; } }
        const g = S.grab; if (g) { if (g.slide) S.rough = slideRough(m.x); else if (g.l) { const [x, y] = onWall(m.x, Math.min(m.y, VIEW)), low = Math.min(...g.l.p.map((q) => q[1])); g.l.move = [clamp(g.was[0] + x - g.from[0], -6 - g.l.heart[0], 6 - g.l.heart[0]), Math.max(g.was[1] + y - g.from[1], 0.04 - low)]; S.chosen = false; } else if (g.floor && m.y > SKIRT) { S.mark = onFloor(m.x, Math.min(m.y, VIEW)); S.chosen = true; } else if (g.draw && m.down) { const e = S.stroke.at(-1), y = Math.min(m.y, VIEW - 4); if (Math.hypot(m.x - e[0], y - e[1]) > 3) S.stroke.push([m.x, y]); } if (!m.down) { if (g.draw) finish(S); S.grab = null; } }
        if (I.pressed.has('Space')) { const names = Object.keys(SHAPES), k = S.next; hang(S, placed(names[(k * 2 + 1) % names.length], -3.4 + (k * 3.1) % 7, 2.7, 0.9, 0)); } MODES.forEach((b, k) => { if (I.pressed.has(`Digit${k + 1}`)) S.mode = b.mode; });
      } else direct(S, dt);
      for (const l of S.lights) l.on = l.going ? Math.max(0, l.on - dt * 5) : l.on + ((Math.sin(l.on * 60) > 0.3 && l.on < 0.7 ? 0.55 : 1) - l.on) * damp(7, dt); S.lights = S.lights.filter((l) => !l.going || l.on > 0); S.slots = S.lights.slice(-OPEN);
      // The ducks look at whatever is being drawn.
      const end = S.stroke?.at(-1), see = end && stage ? onWall(...end) : S.newest ? [S.newest.heart[0] + S.newest.move[0], S.newest.heart[1] + S.newest.move[1]] : null;
      S.birds.forEach((b, k) => { const [x, , z, s, turn] = FLOCKS[k], to = see && (S.stroke || S.grab?.l || S.sway > 0) ? see : null; let look = Math.sin(S.t * 0.5 + k * 2.1) * 0.22, nod = Math.sin(S.t * 0.8 + k) * 0.04; if (to) { const a = Math.atan2(-(BACK - z), to[0] - x); let d = a - turn; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; look = clamp(d, -0.3, 0.9); nod = clamp((to[1] - 1.3 * s) * 0.16, -0.1, 0.42); } b.look += (look - b.look) * damp(5, dt); b.nod += (nod - b.nod) * damp(5, dt); if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) b.hop = 1; } b.hop = Math.max(0, b.hop - dt * 3.2); });
      if (S.t - S.asked > 0.08) { S.asked = S.t; mirror(S); compare(S); paintDiscs(S); }
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); panel(ctx, S, I);
      const [text, tone] = !S.lights.length ? ['Draw a light', C.yellow] : S.mode === 1 ? ['The shape is gone', C.bad] : S.mode === 2 ? ['Right on average, but noisy', C.bad] : [S.rough > 0.26 ? 'Soft, and free of noise' : 'The shape stays', C.good]; pill(ctx, W - 12, VIEW - 40, text, { size: 16, align: 'right', color: tone });
      U.captions = [{ color: C.ink, caption: S.mode === 1 ? 'The whole light sits in its middle, so every shape leaves the same round spot.' : S.mode === 2 ? 'Each pixel asks four random points of each light. The average is right, but each pixel is off in its own way.' : 'The matrix turns the lobe of the floor into a plain cosine and bends the light the same way. Then one term for each edge gives the exact sum.' }];
    },
  });
})();
