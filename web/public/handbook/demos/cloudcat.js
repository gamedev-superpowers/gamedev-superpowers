// needs: glow
// Voxel clouds: a cloud in the shape of a cat with an arched back. A coarse grid stores the shape and a repeating noise adds
// the fluff while the ray passes. You fly a small plane through it, and the plane cuts tunnels into the grid.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT, NOISE, cover } = Glow;
  const W = U.W, VIEW = 408, PANEL = 146, H = VIEW + PANEL;
  // The grid, in voxels. One voxel is one unit of the world, and the cat faces x.
  const GX = 128, GY = 80, GZ = 64, COLS = 8, LX = 64, LY = 40, LZ = 32, NEAR = 12, FAR = 28, THICK = 7;
  const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], damp = (rate, dt) => 1 - Math.exp(-rate * dt), mix3 = (a, b, t) => a.map((v, k) => lerp(v, b[k], t));

  // ---------------------------------------------------------------- shaders
  // The model of the cat. It is drawn once, slice by slice, and read back as voxels.
  const MODEL = `
    float stick(vec3 p, vec3 a, vec3 b, float r, float s) { vec3 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t) - mix(r, s, t); }
    float ball(vec3 p, vec3 c, vec3 r) { vec3 q = (p - c) / r; float l = length(q); return (l - 1.0) * min(r.x, min(r.y, r.z)); }
    float join(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
    vec3 cat(vec3 p) {
      float d = stick(p, vec3(-25, 37, 0), vec3(-13, 51, 0), 11.5, 10.5); d = join(d, stick(p, vec3(-13, 51, 0), vec3(4, 55, 0), 10.5, 10.0), 6.0); d = join(d, stick(p, vec3(4, 55, 0), vec3(18, 48, 0), 10.0, 10.0), 6.0); d = join(d, stick(p, vec3(18, 48, 0), vec3(25, 36, 0), 10.0, 10.5), 6.0);
      for (int k = 0; k < 2; k++) { float s = k == 0 ? 1.0 : -1.0;
        d = join(d, stick(p, vec3(24, 34, 6.5 * s), vec3(25.0 + s * 1.5, 7, 7.5 * s), 7.0, 4.6), 5.0); d = join(d, ball(p, vec3(28.0 + s * 1.5, 5.5, 7.5 * s), vec3(8, 4.8, 5.6)), 3.0);
        d = join(d, stick(p, vec3(-27, 34, 6.5 * s), vec3(-31.0 + s * 1.5, 18, 7.5 * s), 8.0, 5.0), 5.0); d = join(d, stick(p, vec3(-31.0 + s * 1.5, 18, 7.5 * s), vec3(-27.0 + s * 1.5, 7, 7.5 * s), 5.0, 4.6), 4.0); d = join(d, ball(p, vec3(-23.0 + s * 1.5, 5.5, 7.5 * s), vec3(8, 4.8, 5.6)), 3.0); }
      // The head looks a little towards +z.
      vec3 h = p - vec3(41, 45, 2); float c = 0.72, e = 0.69; h = vec3(c * h.x + e * h.z, h.y, c * h.z - e * h.x);
      d = join(d, stick(p, vec3(25, 42, 0), vec3(37, 44, 1), 9.0, 9.0), 6.0);
      float f = ball(h, vec3(0), vec3(12.0, 11.5, 14.0)); f = join(f, ball(h, vec3(9.5, -4.5, 3.4), vec3(4.6, 4.2, 4.6)), 2.5); f = join(f, ball(h, vec3(9.5, -4.5, -3.4), vec3(4.6, 4.2, 4.6)), 2.5); f = join(f, ball(h, vec3(12.5, -1.4, 0), vec3(2.0, 1.5, 2.2)), 1.0);
      for (int k = 0; k < 2; k++) { float s = k == 0 ? 1.0 : -1.0; f = join(f, stick(h, vec3(-1.0, 7.0, 8.0 * s), vec3(-1.5, 19.0, 11.0 * s), 5.4, 1.0), 2.5); vec3 q = h - vec3(10.6, 2.4, 5.6 * s); float eye = max(length(vec3(q.x * 0.4, q.y, q.z)) - 3.7, -(length(vec3(q.x * 0.4, q.y + 2.6, q.z)) - 3.5)); f = max(f, -eye * 0.8); }
      d = join(d, f, 3.0);
      float tail = stick(p, vec3(-33, 40, 0), vec3(-45, 50, 0), 5.0, 5.0); tail = join(tail, stick(p, vec3(-45, 50, 0), vec3(-50, 62, 0), 5.0, 5.4), 4.0); tail = join(tail, stick(p, vec3(-50, 62, 0), vec3(-43, 71, 2), 5.4, 5.6), 4.0); tail = join(tail, stick(p, vec3(-43, 71, 2), vec3(-35, 68, 3), 5.6, 3.6), 4.0);
      return vec3(join(d, tail, 4.0), clamp(p.y / 60.0, 0.0, 1.0), max(smoothstep(7.0, 0.0, f), 0.55 * smoothstep(6.0, 0.0, tail)));
    }`;
  const FILL = `${MODEL} void main() { vec2 px = floor(gl_FragCoord.xy), tile = floor(px / vec2(${GX}.0, ${GY}.0)); vec3 v = vec3(mod(px, vec2(${GX}.0, ${GY}.0)), tile.x + tile.y * ${COLS}.0) + 0.5;
      vec3 c = cat(v - vec3(${GX / 2}.0, 0.0, ${GZ / 2}.0)); gl_FragColor = vec4(clamp((c.x + ${NEAR}.0) / ${NEAR + FAR}.0, 0.0, 1.0), c.y, c.z, 1.0); }`;
  // A noise that repeats in all three directions: round billows in red, thin wisps in green.
  const FLUFF = 64, TILE_NOISE = `
    vec3 any3(vec3 p, float n) { p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973) + 0.11); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float cells(vec3 p, float n) { vec3 i = floor(p), f = fract(p); float d = 9.0; for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(x, y, z), q = o + any3(i + o, n) - f; d = min(d, dot(q, q)); } return 1.0 - sqrt(min(d, 1.0)); }
    float waves(vec3 p, float n) { vec3 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f); float v = 0.0; for (int k = 0; k < 8; k++) { vec3 o = vec3(k & 1, (k >> 1) & 1, k >> 2), g = any3(i + o, n) * 2.0 - 1.0, w = mix(1.0 - u, u, o); v += w.x * w.y * w.z * dot(g, f - o); } return v; }
    void main() { vec2 px = floor(gl_FragCoord.xy), tile = floor(px / 64.0); vec3 p = (vec3(mod(px, 64.0), tile.x + tile.y * 8.0) + 0.5) / 64.0;
      float round2 = cells(p * 4.0, 4.0) * 0.62 + cells(p * 9.0, 9.0) * 0.27 + cells(p * 18.0, 18.0) * 0.11, wisp = 0.0, a = 0.6, n = 4.0; vec3 bend = vec3(waves(p * 4.0 + 1.7, 4.0), waves(p * 4.0 + 5.1, 4.0), waves(p * 4.0 + 9.4, 4.0)) * 0.10; for (int k = 0; k < 4; k++) { wisp += a * (1.0 - abs(waves((p + bend) * n, n)) * 2.6); a *= 0.5; n *= 2.0; }
      gl_FragColor = vec4(clamp(round2 * 1.25 - 0.08, 0.0, 1.0), clamp(wisp * 0.95 - 0.12, 0.0, 1.0), 0.0, 1.0); }`;

  const SKY = `uniform vec3 uSun, uEye; uniform float uTime, uDusk;
    vec3 skyAt(vec3 d) { float y = max(d.y, 0.0), s = max(dot(d, uSun), 0.0); vec3 c = mix(mix(vec3(0.20, 0.52, 0.93), vec3(0.95, 0.52, 0.34), uDusk), mix(vec3(0.035, 0.17, 0.62), vec3(0.09, 0.10, 0.34), uDusk), pow(smoothstep(-0.02, 0.62, y), 0.55)); c = mix(mix(vec3(0.50, 0.78, 0.98), vec3(1.25, 0.60, 0.28), uDusk), c, smoothstep(0.0, 0.16, y)); return c + mix(vec3(1.0, 0.85, 0.6), vec3(1.5, 0.6, 0.2), uDusk) * (pow(s, 8.0) * 0.16 + pow(s, 90.0) * 0.5) + vec3(40.0, 34.0, 24.0) * smoothstep(0.99955, 0.9997, s); }`;
  // Everything that reads the grid.
  const GRID = `precision highp sampler3D; uniform sampler3D uGrid, uNoise, uGlowing; uniform float uFluff, uHop; uniform vec3 uCam;
    const vec3 SIZE = vec3(${GX}.0, ${GY}.0, ${GZ}.0), LOW = vec3(${-GX / 2}.0, 0.0, ${-GZ / 2}.0);
    vec4 voxel(vec3 p) { return textureLod(uGrid, (p - LOW) / SIZE, 0.0); }
    float away(vec4 v) { return v.r * ${NEAR + FAR}.0 - ${NEAR}.0; }
    float density(vec3 p, vec4 v, float t, float fine) {
      float depth = clamp(-away(v) / ${THICK}.0, 0.0, 1.0); if (depth <= 0.0) return 0.0; depth = depth * (2.0 - depth);
      if (uFluff < 0.5) return smoothstep(0.0, 0.5, depth);
      vec3 q = p / 34.0 - vec3(uTime * 0.006, uTime * 0.004, 0.0); float lod = clamp(log2(max(t, 1.0) / 60.0), 0.0, 3.0); vec2 n = textureLod(uNoise, q, lod).rg; float carve = mix(n.g, n.r, clamp(v.g * 0.5 + 0.5, 0.0, 1.0));
      if (fine > 0.5 && t < 75.0) { vec2 m = textureLod(uNoise, q * 4.7 + 0.31, 0.0).rg; carve = mix(carve, carve * 0.70 + m.r * 0.30, smoothstep(75.0, 25.0, t)); }
      carve = smoothstep(0.18, 0.80, carve);
      float cut = (1.0 - carve) * (0.80 - 0.42 * v.b); return smoothstep(0.0, 0.20, depth - cut);
    }
    vec2 slab(vec3 o, vec3 d) { vec3 a = (LOW + 0.5 - o) / d, b = (LOW + SIZE - 0.5 - o) / d, n = min(a, b), f = max(a, b); return vec2(max(max(n.x, n.y), max(n.z, 0.0)), min(f.x, min(f.y, f.z))); }
    float sunlight(vec3 p) { return textureLod(uGlowing, (p - LOW) / SIZE, 0.0).r; }
    vec3 litAt(vec3 p, vec4 v, float mu, float t) {
      float near = 0.0; if (t < 260.0) { vec3 q = p + uSun * 1.6; near += density(q, voxel(q), t, 0.0) * 2.2; q = p + uSun * 4.4; near += density(q, voxel(q), t + 200.0, 0.0) * 3.4; }
      float depth = clamp(-away(v) / ${NEAR}.0, 0.0, 1.0), tau = sunlight(p) * 34.0 * 0.20 + near * 0.55, g1 = 0.62, g2 = -0.18, f1 = (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * mu, 1.5), f2 = (1.0 - g2 * g2) / pow(1.0 + g2 * g2 - 2.0 * g2 * mu, 1.5), phase = mix(f1, f2, 0.62) * 0.55 + 0.45;
      vec3 sun = mix(vec3(1.0, 0.92, 0.78) * 1.5, vec3(1.0, 0.46, 0.17) * 2.3, uDusk) * (exp(-tau) * phase + exp(-tau * 0.32) * 0.20 + exp(-tau * 0.10) * 0.07);
      vec3 air = mix(vec3(0.17, 0.33, 0.68), vec3(0.30, 0.22, 0.50), uDusk) * (0.45 + 0.55 * clamp(p.y / 70.0, 0.0, 1.0)) * (1.0 - 0.62 * depth);
      return sun + air + mix(vec3(0.10, 0.20, 0.26), vec3(0.24, 0.12, 0.10), uDusk) * (1.0 - depth) * smoothstep(50.0, 0.0, p.y);
    }`;
  const WAY = 'uniform mat4 uBack; vec3 wayTo(vec2 at) { vec4 q = uBack * vec4(at * 2.0 - 1.0, 0.5, 1.0); return normalize(q.xyz / q.w - uCam); }';
  const CLOUD = `${SKY} ${GRID} ${WAY} uniform float uShow, uLimit;
    vec3 heat(float x) { return x < 0.33 ? mix(vec3(0.015, 0.02, 0.09), vec3(0.10, 0.22, 0.85), x * 3.0) : x < 0.66 ? mix(vec3(0.10, 0.22, 0.85), vec3(1.0, 0.25, 0.35), x * 3.0 - 1.0) : mix(vec3(1.0, 0.25, 0.35), vec3(1.7, 1.45, 0.6), min(x * 3.0 - 2.0, 1.0)); }
    void main() {
      vec3 d = wayTo(vAt), o = uCam; vec2 span = slab(o, d); float open = 1.0, steps = 0.0; vec3 sum = vec3(0.0); float far = 0.0;
      if (span.y > span.x) {
        float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), t = span.x + dither * 0.8, mu = dot(d, uSun);
        for (int k = 0; k < 220; k++) {
          if (t > span.y || open < 0.02 || steps > uLimit) break; steps += 1.0;
          vec3 p = o + d * t; vec4 v = voxel(p); float a = away(v), least = max(0.55, sqrt(t) * 0.085);
          if (a > 0.0) { t += uHop > 0.5 ? max(a * 0.92, least) : least; continue; }
          float w = density(p, v, t, 1.0); if (w > 0.003) { float pass = exp(-w * 0.62 * least); sum += litAt(p, v, mu, t) * (1.0 - pass) * open; far += t * (1.0 - pass) * open; open *= pass; } t += least;
        }
      }
      float a = 1.0 - open; if (a > 0.0) sum = mix(sum, a * skyAt(normalize(vec3(d.x, 0.05, d.z))), 0.30 * smoothstep(80.0, 420.0, far / a));
      if (uShow > 1.5) gl_FragColor = vec4(steps / 255.0, 0.0, 0.0, 1.0); else if (uShow > 0.5) gl_FragColor = vec4(heat(steps / 110.0), 1.0); else gl_FragColor = vec4(sum, a);
    }`;
  // The sea, with the shadow of the cat on it, and small clouds along the horizon.
  const BACK = `${SKY} ${GRID} ${WAY}
    float puffs(vec2 p) { float base = fbm(vec2(p.x * 2.4, 1.0)) * 0.20 - 0.035; return smoothstep(0.0, 0.035, base - p.y + (fbm(p * vec2(17.0, 22.0)) - 0.5) * 0.12) * smoothstep(-0.004, 0.012, p.y); }
    void main() {
      vec3 d = wayTo(vAt), c = skyAt(d); float turn = atan(d.z, d.x);
      if (d.y > -0.01) { vec2 p = vec2(turn * 1.9 + uTime * 0.0006, d.y); float a = puffs(p), b = puffs(p + vec2(0.012, 0.022)); vec3 white = mix(mix(vec3(1.25, 1.27, 1.3), vec3(1.7, 0.95, 0.6), uDusk), mix(vec3(0.62, 0.78, 0.98), vec3(0.62, 0.40, 0.52), uDusk), clamp(b * 0.75 + (0.09 - p.y) * 1.8, 0.0, 1.0)); c = mix(c, white, a * 0.85); }
      if (d.y < 0.0) {
        float t = (uCam.y + 34.0) / -d.y; vec3 p = uCam + d * t; float near = exp(-t * 0.0022); vec2 q = p.xz * 0.06; float e = 0.03;
        float h0 = noise(q * 2.0 + uTime * 0.16) + 0.6 * noise(q * vec2(5.0, 6.3) - uTime * 0.21), hx = noise((q + vec2(e, 0.0)) * 2.0 + uTime * 0.16) + 0.6 * noise((q + vec2(e, 0.0)) * vec2(5.0, 6.3) - uTime * 0.21), hz = noise((q + vec2(0.0, e)) * 2.0 + uTime * 0.16) + 0.6 * noise((q + vec2(0.0, e)) * vec2(5.0, 6.3) - uTime * 0.21);
        vec3 n = normalize(vec3((h0 - hx) * 1.7 * near, 1.0, (h0 - hz) * 1.7 * near)); float edge = pow(1.0 - max(dot(-d, n), 0.0), 5.0); vec3 r = reflect(d, n); r.y = abs(r.y);
        vec3 deep = mix(mix(vec3(0.004, 0.085, 0.20), vec3(0.01, 0.23, 0.34), smoothstep(0.35, 0.75, fbm(p.xz * 0.006 + 3.0))), vec3(0.05, 0.05, 0.13), uDusk); c = mix(deep, skyAt(r) * 0.9, 0.05 + 0.9 * edge);
        float shade = 1.0; for (int k = 0; k < 9; k++) { vec3 s = p + uSun * ((3.0 + float(k) * 9.0 + 34.0) / uSun.y); if (all(greaterThan(s, LOW)) && all(lessThan(s, LOW + SIZE))) shade *= exp(-clamp(-away(voxel(s)) * 0.12, 0.0, 0.5)); } c *= mix(0.45, 1.0, shade);
        c += mix(vec3(2.6, 2.3, 1.8), vec3(3.0, 1.2, 0.4), uDusk) * pow(max(dot(r, uSun), 0.0), 240.0) * 1.6 * shade; c = mix(mix(vec3(0.42, 0.72, 0.96), vec3(1.15, 0.62, 0.36), uDusk), c, exp(-t * 0.0011)); }
      gl_FragColor = vec4(c, 1.0);
    }`;
  const LAY = `uniform sampler2D uImage; uniform vec2 uPx; void main() { vec4 c = texture2D(uImage, vAt) * 0.28; for (int k = 0; k < 4; k++) { vec2 o = vec2(k & 1, k >> 1) * 2.0 - 1.0; c += texture2D(uImage, vAt + o * uPx * 0.75) * 0.18; } gl_FragColor = c; }`;
  const PLANE_VERT = 'attribute vec3 color; attribute float glow; varying vec3 vN, vP, vC, vO; varying float vG; void main() { vC = color; vG = glow; vO = position; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const PLANE_FRAG = `${NOISE} ${SKY} ${GRID} uniform float uSpin; varying vec3 vN, vP, vC, vO; varying float vG;
    void main() {
      vec3 n = normalize(vN), to = vP - uCam, e = normalize(-to); float t = length(to), sun = exp(-sunlight(vP + uSun * 2.0) * 7.0), edge = pow(1.0 - max(dot(n, e), 0.0), 4.0), a = 1.0; vec3 c = vC;
      if (vG > 1.5) { a = 0.20 + 0.18 * smoothstep(0.6, 1.0, abs(sin(atan(vO.y, vO.z) - uSpin))); c = vec3(0.75, 0.8, 0.85); }
      vec3 warm = mix(vec3(2.7, 2.5, 2.1), vec3(3.0, 1.5, 0.6), uDusk), air = mix(vec3(0.42, 0.62, 0.95), vec3(0.45, 0.35, 0.62), uDusk), col = c * (warm * max(dot(n, uSun), 0.0) * sun + air * (0.75 + 0.35 * n.y));
      vec3 h = normalize(uSun + e); col += warm * pow(max(dot(n, h), 0.0), 60.0) * 0.7 * sun + skyAt(normalize(reflect(-e, n) + vec3(0, 0.3, 0))) * edge * 0.45;
      float open = 1.0; vec3 fog = vec3(0.0); for (int k = 0; k < 12; k++) { float q = t * (float(k) + 0.5) / 12.0; vec3 p = uCam + (vP - uCam) * q / t; vec4 v = voxel(p); if (any(lessThan(p, LOW)) || any(greaterThan(p, LOW + SIZE)) || away(v) > 0.0) continue; float w = density(p, v, q, 1.0), pass = exp(-w * 0.62 * t / 12.0); fog += litAt(p, v, dot(-e, uSun), q) * (1.0 - pass) * open; open *= pass; }
      gl_FragColor = vec4((col * open + fog) * a, a);
    }`;
  // One slice of the grid as it is stored, one square for each voxel.
  const SLICE = `precision highp sampler3D; uniform sampler3D uGrid; uniform float uZ; uniform vec3 uDot;
    void main() { ivec3 q = ivec3(floor(vec3(vAt * vec2(${GX}.0, ${GY}.0), uZ))); float d = clamp((${NEAR}.0 - texelFetch(uGrid, q, 0).r * ${NEAR + FAR}.0) / ${THICK}.0, 0.0, 1.0); vec3 c = mix(vec3(0.030, 0.055, 0.11), vec3(0.22, 0.48, 0.85), step(0.001, d)); c = mix(c, vec3(1.0), smoothstep(0.0, 0.9, d) * 0.92); float r = length((vAt - uDot.xy) * vec2(1.6, 1.0)); c = mix(c, vec3(1.0, 0.25, 0.18), smoothstep(0.035, 0.028, r)); gl_FragColor = vec4(c, 1.0); }`;

  // ---------------------------------------------------------------- the plane
  function plane() {
    const s = new Glow.Solid(), red = light('#e8362a'), cream = light('#fff1cf'), dark = light('#2b2f38'), wood = light('#9a5a2c'), steel = light('#c9d2da'), skin = light('#e9a46c');
    s.tube([[1.75, 0, 0, 0.12, 0.12], [1.7, 0, 0, 0.40, 0.40], [1.35, 0, 0, 0.47, 0.47]], 18, () => steel); s.tube([[1.35, 0, 0, 0.50, 0.50], [0.7, 0, 0, 0.52, 0.50], [-0.2, 0.02, 0, 0.48, 0.44], [-1.2, 0.08, 0, 0.32, 0.27], [-2.3, 0.18, 0, 0.13, 0.09]], 18, (h, j) => (j === 1 ? cream : red));
    s.box(0.45, -0.38, 0, 0.95, 0.09, 5.2, red, { bevel: 0.04 }).box(0.62, 0.86, 0, 0.95, 0.09, 5.8, red, { bevel: 0.04 }); for (const z of [-1, 1]) { s.box(0.62, 0.915, z * 2.1, 0.96, 0.02, 0.55, cream, { bevel: 0 }).box(0.45, -0.33, z * 1.9, 0.96, 0.02, 0.5, cream, { bevel: 0 }); for (const x of [0.25, 0.85]) s.box(x, 0.24, z * 1.75, 0.06, 1.2, 0.06, wood, { bevel: 0.01 }).box(x, 0.62, z * 0.32, 0.05, 0.5, 0.05, wood, { bevel: 0.01 }); s.box(0.75, -0.75, z * 0.42, 0.07, 0.6, 0.07, dark, { bevel: 0.01 }); }
    s.box(-2.15, 0.24, 0, 0.62, 0.06, 1.75, red, { bevel: 0.03 }).box(-2.2, 0.62, 0, 0.6, 0.8, 0.07, cream, { bevel: 0.03, top: 0.75 });
    const g = s.build(), group = new T.Group(); return { g, group, skin, dark, cream, red };
  }

  // ---------------------------------------------------------------- the stage, built once
  let stage;
  const solid3 = (data, x, y, z, format) => Object.assign(new T.Texture(), { isData3DTexture: true, image: { data, width: x, height: y, depth: z }, magFilter: T.LinearFilter, minFilter: T.LinearFilter, wrapR: T.ClampToEdgeWrapping, generateMipmaps: false, flipY: false, unpackAlignment: 1, format: format ?? T.RGBAFormat, needsUpdate: true });
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ samples: 4, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, 1.12); return c * (1.0 - dot(q, q) * 0.35); }' }); if (!view) return null;
    const { r } = view, own = (value) => ({ value }), flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = cover('void main() { gl_FragColor = vec4(1.0); }'); flat.add(quad);
    const pass = (material, to) => { quad.material = material; r.setRenderTarget(to); r.render(flat, eye); }, slices = (frag, x, y, z) => { const w = x * COLS, h = y * z / COLS, to = new T.WebGLRenderTarget(w, h, { depthBuffer: false }), data = new Uint8Array(x * y * z * 4), wide = new Uint8Array(w * h * 4); GL.now(() => pass(cover(frag).material, to)); r.readRenderTargetPixels(to, 0, 0, w, h, wide); r.setRenderTarget(null); to.dispose(); for (let k = 0; k < z; k++) for (let j = 0; j < y; j++) { const from = ((Math.floor(k / COLS) * y + j) * w + (k % COLS) * x) * 4; data.set(wide.subarray(from, from + x * 4), (k * y + j) * x * 4); } return data; };
    const probe = new T.WebGLRenderTarget(1, 1), once = (frag, ...size) => { const was = r.autoClear; r.autoClear = false; const made = slices(frag, ...size); r.autoClear = was; return made; };
    yield GL.compiled(r, () => { for (const frag of [FILL, TILE_NOISE]) pass(cover(frag).material, probe); r.setRenderTarget(null); }); probe.dispose();
    const shape = once(FILL, GX, GY, GZ); yield; const fluff = once(TILE_NOISE, FLUFF, FLUFF, FLUFF); yield;
    const noise3 = Object.assign(solid3(fluff, FLUFF, FLUFF, FLUFF), { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, wrapR: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true });
    // The flat version keeps only what a map and a height can say: how high each column reaches, filled down to the base.
    const pressed = shape.slice(), at = (x, y, z) => (z * GY + y) * GX + x; for (let z = 0; z < GZ; z++) for (let x = 0; x < GX; x++) { let low = 255, tall = 0; for (let y = 0; y < GY; y++) { const v = shape[at(x, y, z) * 4]; low = Math.min(low, v); if (v < NEAR / (NEAR + FAR) * 255) tall = y + 1; } for (let y = 0; y < GY; y++) { const up = clamp((Math.max(y + 0.5 - tall, 4 - y) + NEAR) / (NEAR + FAR), 0, 1) * 255; pressed[at(x, y, z) * 4] = Math.max(low, up); } }
    yield; const glowing = solid3(new Uint8Array(LX * LY * LZ * 4), LX, LY, LZ), shared = { uGrid: own(null), uNoise: own(noise3), uGlowing: own(glowing), uFluff: own(1), uHop: own(1), uCam: own(new T.Vector3()), uSun: own(new T.Vector3(0.4, 0.6, 0.6)), uEye: own(new T.Vector3()), uTime: own(0), uDusk: own(0), uBack: own(new T.Matrix4()), uSpin: own(0) };
    const step = (frag, extra) => { const m = cover(frag).material; m.uniforms = { ...shared, ...extra }; return m; }, half = (n) => new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false });
    yield; const cloud = step(CLOUD, { uShow: own(0), uLimit: own(200) }), slice = step(SLICE, { uZ: own(32), uDot: own(new T.Vector3()) }), image = half(4), count = new T.WebGLRenderTarget(40, 26, { depthBuffer: false });
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(52, W / VIEW, 0.5, 900), back = cover('void main() {}'); back.material = step(BACK); scene.add(back);
    const lay = cover('void main() {}'); lay.material = step(LAY, { uImage: own(image.texture), uPx: own(new T.Vector2()) }); Object.assign(lay.material, { transparent: true, premultipliedAlpha: true }); lay.renderOrder = 1; scene.add(lay);
    yield; const { g, group, skin, dark, cream, red } = plane(), paint = new T.ShaderMaterial({ vertexShader: PLANE_VERT, fragmentShader: PLANE_FRAG, uniforms: shared, transparent: true, premultipliedAlpha: true, side: T.DoubleSide }); group.add(new T.Mesh(g, paint));
    const lump = (geometry, tint, glow = 0) => { const n = geometry.attributes.position.count; geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(Array.from({ length: n }, () => tint).flat()), 3)); geometry.setAttribute('glow', new T.BufferAttribute(new Float32Array(n).fill(glow), 1)); return new T.Mesh(geometry, paint); };
    const put = (m, x, y, z, turn) => { m.position.set(x, y, z); if (turn) m.rotation.set(...turn); group.add(m); return m; };
    put(lump(new T.SphereGeometry(0.24, 20, 14), light('#5b3a22')), -0.45, 0.62, 0); put(lump(new T.SphereGeometry(0.19, 20, 14), skin), -0.36, 0.58, 0); put(lump(new T.TorusGeometry(0.2, 0.07, 10, 20), cream), -0.46, 0.42, 0, [Math.PI / 2, 0, 0]); for (const z of [-1, 1]) { put(lump(new T.TorusGeometry(0.2, 0.1, 10, 22), dark), 0.75, -1.05, z * 0.5); put(lump(new T.SphereGeometry(0.09, 12, 8), light('#ffd277')), -0.2, 0.65, z * 0.09); }
    yield; const prop = put(lump(new T.CircleGeometry(0.98, 40), red, 2), 1.8, 0, 0, [0, Math.PI / 2, 0]); prop.renderOrder = 3; void prop; scene.add(group); group.traverse((m) => { m.renderOrder = Math.max(m.renderOrder, 2); m.frustumCulled = false; });
    yield; const dots = Glow.sprites(400); scene.add(dots);
    return (stage = { view, r, shared, scene, camera, pass, cloud, slice, image, count, lay, group, dots, glowing, plain: { voxel: shape, flat: pressed }, sheets: {}, owner: null, detail: 0.75 });
  });
  // Each visitor gets a fresh copy of the grid, because the plane cuts into it.
  function own(S) { const s = stage; if (s.owner === S) return; s.owner = S; for (const k of ['voxel', 'flat']) { s.sheets[k]?.dispose(); s.sheets[k] = solid3(s.plain[k].slice(), GX, GY, GZ); } S.cut = 0; S.fresh = true; }

  // How much cloud lies between each spot and the sun, worked out for one eighth of a small grid at a time.
  function shine(S, all) {
    const s = stage, grid = s.sheets[S.flat ? 'flat' : 'voxel'].image.data, out = s.glowing.image.data, sun = S.sun, edge = NEAR / (NEAR + FAR) * 255;
    const reach = []; for (let k = 0, t = 1.5; k < 13; k++) { const step = 1.6 * 1.22 ** k; reach.push([t + step / 2, step]); t += step; }
    for (let part = 0; part < (all ? 8 : 1); part++) { const from = S.part; S.part = (S.part + 1) % 8; for (let z = from; z < LZ; z += 8) for (let y = 0; y < LY; y++) for (let x = 0; x < LX; x++) { let sum = 0; for (const [t, step] of reach) { const a = Math.floor((x + 0.5) * 2 + sun[0] * t), b = Math.floor((y + 0.5) * 2 + sun[1] * t), c = Math.floor((z + 0.5) * 2 + sun[2] * t); if (a < 0 || b < 0 || c < 0 || a >= GX || b >= GY || c >= GZ) break; const v = grid[((c * GY + b) * GX + a) * 4]; if (v < edge) sum += step * Math.min(1, (edge - v) / 38); if (sum > 33) break; } out[((z * LY + y) * LX + x) * 4] = Math.min(255, sum * 7.5); } }
    s.glowing.needsUpdate = true;
  }
  // The plane pushes the surface away from itself: every voxel keeps the larger of two distances.
  function carve(S, p, r) {
    const s = stage, sheet = s.sheets.voxel, data = sheet.image.data, c = [p[0] + GX / 2, p[1], p[2] + GZ / 2]; let hit = 0;
    for (let z = Math.max(0, Math.floor(c[2] - r - 4)); z <= Math.min(GZ - 1, c[2] + r + 4); z++) for (let y = Math.max(0, Math.floor(c[1] - r - 4)); y <= Math.min(GY - 1, c[1] + r + 4); y++) for (let x = Math.max(0, Math.floor(c[0] - r - 4)); x <= Math.min(GX - 1, c[0] + r + 4); x++) { const far = r - Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1], z + 0.5 - c[2]), v = Math.round(clamp((far + NEAR) / (NEAR + FAR), 0, 1) * 255), i = ((z * GY + y) * GX + x) * 4; if (v > data[i] && data[i] < 90) { if (far > 0 && data[i] < 76) hit++; data[i] = v; } }
    if (hit) { sheet.needsUpdate = true; S.cut += hit; } return hit;
  }

  // ---------------------------------------------------------------- flying
  // The autopilot: past the face, under the belly, over the back, then through the cat from end to end.
  const ROUTE = [[62, 50, 84], [22, 40, 86], [2, 26, 56], [-3, 20, 14], [-2, 22, -34], [-26, 42, -64], [-70, 50, -52], [-98, 46, -16], [-76, 42, 1], [-30, 41, 0], [-6, 52, 0], [14, 50, 0], [32, 44, 1], [60, 48, 18], [84, 52, 52], [64, 52, 88], [10, 52, 98], [-44, 56, 90], [-88, 62, 56], [-92, 72, 10], [-58, 82, -14], [-10, 78, 0], [34, 72, 12], [78, 62, 20], [98, 54, 54]];
  const route = (u) => { const n = ROUTE.length, i = Math.floor(u), f = u - i, q = [-1, 0, 1, 2].map((k) => ROUTE[(i + k + n) % n]); return [0, 1, 2].map((k) => 0.5 * (2 * q[1][k] + (q[2][k] - q[0][k]) * f + (2 * q[0][k] - 5 * q[1][k] + 4 * q[2][k] - q[3][k]) * f * f + (3 * q[1][k] - q[0][k] - 3 * q[2][k] + q[3][k]) * f ** 3)); };
  const SPEED = 19;
  function fly(S, dt, I) {
    let want; if (S.steer) { const m = I.mouse, key = (k) => (I.keys.has(k) ? 1 : 0); let x = 0, y = 0; if (m.inside && m.y < VIEW && m.x >= 0) { x = clamp((m.x - W / 2) / (W * 0.42), -1, 1); y = clamp((VIEW * 0.47 - m.y) / (VIEW * 0.42), -1, 1); } const kx = key('ArrowRight') - key('ArrowLeft'), ky = key('ArrowUp') - key('ArrowDown'); if (kx || ky) { x = kx; y = ky; } S.stick = [lerp(S.stick[0], x, damp(6, dt)), lerp(S.stick[1], y, damp(6, dt))]; // Hands off: the plane turns back to the cat, so nobody gets lost over the sea.
      const free = 1 - clamp(Math.hypot(...S.stick) * 4, 0, 1), home = unit(add([0, 42, 0], S.p, -1)), ahead = S.dir[0] * home[0] + S.dir[2] * home[2], heading = Math.atan2(S.dir[2], S.dir[0]), off = ((Math.atan2(home[2], home[0]) - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI; S.lost = lerp(S.lost, ahead < 0.55 && Math.hypot(S.p[0], S.p[2]) > 40 ? 1 : 0, damp(2, dt));
      const yaw = heading + clamp(off, -1.2, 1.2) * free * S.lost + S.stick[0] * Math.abs(S.stick[0]) * 1.3, up = S.stick[1] * 0.85; want = [Math.cos(yaw) * Math.cos(up), Math.sin(up), Math.sin(yaw) * Math.cos(up)]; }
    else { for (let k = 0; k < 40 && len(add(route(S.u), S.p, -1)) < 13; k++) S.u = (S.u + 0.02) % ROUTE.length; want = unit(add(route(S.u), S.p, -1)); }
    // Invisible walls turn the plane back towards the cat.
    const out = Math.hypot(S.p[0], S.p[2]) - 96; if (out > 0) { const back = unit([-S.p[0], 0, -S.p[2]]), side = S.dir[0] * back[2] - S.dir[2] * back[0], facing = S.dir[0] * back[0] + S.dir[2] * back[2]; if (facing < 0.75) { const a = Math.atan2(S.dir[2], S.dir[0]) + (side >= 0 ? 1 : -1) * 1.2; want = mix3(want, [Math.cos(a), 0, Math.sin(a)], clamp(out / 18, 0, 1)); } } if (S.p[1] < 4) want[1] = Math.max(want[1], (4 - S.p[1]) * 0.12); if (S.p[1] > 92) want[1] = Math.min(want[1], (92 - S.p[1]) * 0.06); want = unit(want);
    const was = Math.atan2(S.dir[2], S.dir[0]); S.dir = unit(mix3(S.dir, want, damp(S.steer ? 1.7 : 2.3, dt))); let turn = Math.atan2(S.dir[2], S.dir[0]) - was; if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2; S.roll += (clamp(turn / Math.max(dt, 1e-3) * 0.95, -1.15, 1.15) - S.roll) * damp(4, dt); S.p = add(S.p, S.dir, SPEED * dt);
    // While nobody steers, the camera keeps the plane between itself and the cat. Close to the cat it follows the plane.
    const from = [S.p[0] * 0.9, S.p[1] - 40, S.p[2]], wide = S.steer ? 0 : clamp((Math.hypot(S.p[0] * 0.75, S.p[2]) - 34) / 26, 0, 1); S.wide = lerp(S.wide, wide, damp(1.6, dt));
    const chase = add(add(S.p, S.dir, S.steer ? -12 : -9.6), [0, 1, 0], S.steer ? 3.3 : 2.7), off = unit(from), across = unit(cross([0, 1, 0], off)), away = add(add(add(S.p, off, 15), across, -5), [0, 1, 0], 3.5), aim = mix3(add(S.p, S.dir, 11), mix3(S.p, [2, 40, 0], 0.55), S.wide);
    S.cam = mix3(S.cam, mix3(chase, away, S.wide), damp(5.5, dt)); S.spot = mix3(S.spot, aim, damp(6, dt));
    S.puffs.push({ p: add(S.p, S.dir, -2.5), life: 2.2 }); if (S.puffs.length > 150) S.puffs.shift(); for (const q of S.puffs) q.life -= dt;
  }

  // ---------------------------------------------------------------- the picture
  function render(ctx, S, P) {
    const s = build(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    own(S); const { shared, camera, r, group, dots } = s, hour = P.sun; const dusk = clamp((hour - 0.55) / 0.4, 0, 1), up = lerp(0.95, 0.13, hour); S.sun = unit([Math.cos(up) * 0.62, Math.sin(up), Math.cos(up) * 0.78]); if (S.fresh || S.seen !== hour) { S.fresh = false; S.seen = hour; shine(S, true); } else shine(S, false);
    camera.position.set(...S.cam); camera.up.set(0, 1, 0); camera.lookAt(...S.spot); camera.rotateZ(-S.roll * 0.22); camera.updateMatrixWorld(); shared.uCam.value.set(...S.cam); shared.uSun.value.set(...S.sun); shared.uDusk.value = dusk; shared.uTime.value = S.t; shared.uBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); shared.uGrid.value = s.sheets[S.flat ? 'flat' : 'voxel']; shared.uFluff.value = S.fluff ? 1 : 0; shared.uHop.value = S.hop ? 1 : 0; shared.uSpin.value = S.t * 23;
    const side = unit(cross(S.dir, [0, 1, 0])), top = cross(side, S.dir), c = Math.cos(S.roll), q = Math.sin(S.roll), z = add(side.map((v) => v * c), top, -q), y = add(top.map((v) => v * c), side, q); group.matrixAutoUpdate = false; group.matrix.set(S.dir[0], y[0], z[0], S.p[0], S.dir[1], y[1], z[1], S.p[1], S.dir[2], y[2], z[2], S.p[2], 0, 0, 0, 1); group.matrixWorldNeedsUpdate = true;
    // The cloud is drawn smaller than the picture. A slow computer gets an even smaller one.
    const now = performance.now(), gap = now - (s.seen || now); s.seen = now; if (gap < 200) s.slow = (s.slow || 0) + ((gap > 21 ? 1 : 0) - (s.slow || 0)) * 0.03; if (s.slow > 0.7 && s.detail > 0.4) { s.detail *= 0.8; s.slow = 0; }
    const w = Math.round(W * s.detail * Math.min(1.35, Math.max(1, (ctx.getTransform().a || 1) * 0.7))), h = Math.round(w * VIEW / W); if (s.image.width !== w) s.image.setSize(w, h); const auto = r.autoClear; r.autoClear = false; s.cloud.uniforms.uLimit.value = 210; s.cloud.uniforms.uShow.value = S.heat ? 1 : 0; s.pass(s.cloud, s.image);
    if (!S.busy && S.t - S.asked > 0.4) { S.asked = S.t; S.busy = true; s.cloud.uniforms.uShow.value = 2; s.pass(s.cloud, s.count); s.tally ||= new Uint8Array(40 * 26 * 4); const read = r.readRenderTargetPixelsAsync?.(s.count, 0, 0, 40, 26, s.tally) ?? Promise.reject(); read.then(() => { let sum = 0; for (let k = 0; k < s.tally.length; k += 4) sum += s.tally[k]; S.steps = sum / (40 * 26); }).catch(() => {}).finally(() => { S.busy = false; }); }
    r.setRenderTarget(null); r.autoClear = auto; s.lay.material.uniforms.uPx.value.set(1 / w, 1 / h);
    dots.begin(); if (!S.heat) for (const p of S.puffs) if (p.life > 0) { const a = p.life / 2.2; dots.put(...p.p, 0.14 + (1 - a) * 0.55, [1.5, 1.55, 1.6], a * 0.35, DOT.puff, { solid: 0.7, turn: p.life * 2 }); } dots.end();
    s.view.draw(ctx, s.scene, camera, [0, 0, W, VIEW], { glow: S.heat ? 0.05 : 0.16, expose: 0.86, time: S.t });
    const d = Math.min(ctx.getTransform().a || 1, 2), pw = Math.round(PIC.w * d), ph = Math.round(PIC.h * d), u = s.slice.uniforms; u.uZ.value = clamp(S.p[2], -9, 9) + GZ / 2; u.uDot.value.set((S.p[0] + GX / 2) / GX, S.p[1] / GY, 0); r.autoClear = false; r.setRenderTarget(null); r.setViewport(0, 0, pw, ph); s.pass(s.slice, null); r.autoClear = true; ctx.drawImage(r.domElement, 0, r.domElement.height - ph, pw, ph, PIC.x, PIC.y, PIC.w, PIC.h); r.setViewport(0, 0, r.domElement.width, r.domElement.height);
  }

  // ---------------------------------------------------------------- the panel
  const PIC = { x: 12, y: VIEW + 10, w: 166, h: 104 }, X0 = 190, BW = 143, BUTTONS = [['voxel', 'Voxel grid', 0, 0], ['flat', 'Flat map', 1, 0], ['whole', 'Whole cat', 2, 0], ['fluff', 'Noise', 0, 1], ['hop', 'Skip empty air', 1, 1], ['heat', 'Show steps', 2, 1]].map(([key, name, x, y]) => ({ key, name, x: X0 + x * (BW + 5), y: VIEW + 10 + y * 45, w: BW, h: 39 }));
  const inside = (m, b) => m.x >= b.x && m.x < b.x + b.w && m.y >= b.y && m.y < b.y + b.h;
  function tap(S, key) { if (key === 'voxel' || key === 'flat') { S.flat = key === 'flat'; S.fresh = true; } else if (key === 'whole') { if (stage) stage.owner = null; } else S[key] = !S[key]; }
  function panel(ctx, S, I) {
    ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(PIC.x - 0.5, PIC.y - 0.5, PIC.w + 1, PIC.h + 1); U.text(ctx, 'one slice, as stored', PIC.x, PIC.y + PIC.h + 21, C.blue, 16);
    for (const b of BUTTONS) { const on = b.key === 'voxel' ? !S.flat : b.key === 'flat' ? S.flat : b.key === 'whole' ? false : S[b.key], tone = b.key === 'flat' ? C.bad : b.key === 'heat' ? C.yellow : C.good, hot = S.mine && I?.mouse.inside && inside(I.mouse, b); ctx.fillStyle = on ? tone : hot ? C.line : C.bg2; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.strokeStyle = on ? tone : C.line; ctx.stroke(); U.text(ctx, b.name, b.x + b.w / 2, b.y + 25.5, on ? C.bg : b.key === 'whole' && !S.cut ? C.mute : C.ink, 16, 'center'); }
    const y = VIEW + 124; U.text(ctx, 'Steps a ray', X0 + 2, y + 6, C.ink, 16); const x = X0 + 104, w = 258, n = S.steps == null ? 0 : S.steps, tone = S.hop ? C.good : C.bad; ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, y - 7, w, 14, 7); ctx.fill(); S.shown = lerp(S.shown, n, 0.12); ctx.fillStyle = tone; ctx.beginPath(); ctx.roundRect(x, y - 7, clamp(S.shown / 130, 0.05, 1) * w, 14, 7); ctx.fill(); U.text(ctx, S.steps == null ? '' : `${Math.round(S.shown)}`, W - 12, y + 6, tone, 17, 'right');
  }
  const ACTS = [[12, 'fluff'], [14.6, 'fluff'], [28.8, 'heat'], [30.4, 'hop'], [32.2, 'hop'], [33, 'heat'], [33.1, 'flat'], [37.4, 'voxel'], [57, 'end']];

  define('nubis-cubed', {
    h: H, fidelity: 'live-gpu',
    modelNote: 'The coarse grid, the noise, the jumps through empty air and the small grid of sunlight that is refreshed in eight parts work as in the lesson. This cat is far smaller than a sky in a game: 128 by 80 by 64 voxels, not compressed, with shapes made of round pieces instead of a fluid simulation. The clouds on the horizon are a flat picture, and the plane also clears the view between itself and the camera. The bar counts the steps of about a thousand rays of the current view.',
    play: { controls: 'press in the picture and steer', tap: 'Tap' },
    hint: 'Press in the picture to fly the plane yourself, and point where it should go. Let go and it turns back to the cat. Fly under the belly, then straight into the cat: the plane cuts a tunnel into the stored grid, and the sun finds its way in. Flat map stores one height for every column instead, so the space under the belly fills up. Noise off shows what the grid really holds. Show steps colors each ray by how often it had to look, and Skip empty air makes the difference.',
    params: [{ k: 'sun', label: 'Time of day', min: 0, max: 1, step: 0.01, v: 0.32, fmt: (v) => (v < 0.4 ? 'morning' : v < 0.7 ? 'late' : 'sunset') }],
    init() { const p = route(0), dir = unit(add(route(0.05), p, -1)); return { t: 0, u: 0.3, p, dir, roll: 0, wide: 1, cam: add(p, [12, 4, 16]), spot: mix3(p, [2, 40, 0], 0.55), stick: [0, 0], puffs: [], sun: [0.4, 0.6, 0.6], part: 0, cut: 0, flat: false, fluff: true, hop: true, heat: false, steps: null, shown: 0, asked: -9, busy: false, fresh: true, seen: null, clock: 0, act: 0, mine: false, steer: false, lost: 0 }; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.mine === I.auto) { S.mine = !I.auto; S.act = 0; S.clock = 0; if (!S.mine) { Object.assign(S, { steer: false, flat: false, fluff: true, hop: true, heat: false, fresh: true }); let best = 1e9; for (let u = 0; u < ROUTE.length; u += 0.25) { const a = route(u), way = add(a, S.p, -1), l = len(way) + (way[0] * S.dir[0] + way[2] * S.dir[2] < 0 ? 60 : 0); if (l < best) { best = l; S.u = u; } } } }
      if (S.mine) { I.pinned = true; if (m.clicked && m.y < VIEW || I.pressed.has('ArrowLeft') || I.pressed.has('ArrowRight') || I.pressed.has('ArrowUp') || I.pressed.has('ArrowDown')) S.steer = true; if (m.clicked && m.y >= VIEW) { const b = BUTTONS.find((q) => inside(m, q)); if (b) tap(S, b.key); } BUTTONS.forEach((b, k) => { if (I.pressed.has(`Digit${k + 1}`)) tap(S, b.key); }); }
      else { S.clock += dt; while (ACTS[S.act][0] < S.clock) { const what = ACTS[S.act][1]; S.act++; if (what === 'end') { S.act = 0; S.clock = 0; tap(S, 'whole'); break; } tap(S, what); } }
      fly(S, dt, I); if (stage?.owner === S && !S.flat) { carve(S, add(S.p, S.dir, 2.5), 4.4); if (S.wide < 0.4) for (let k = 0; k < 5; k++) carve(S, mix3(S.cam, S.p, k / 5), 3.4); }
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S, P); panel(ctx, S, I);
      // Which way is the cat? Only while somebody flies and it is out of the picture.
      if (S.steer && stage) { const v = new T.Vector3(0, 42, 0).applyMatrix4(stage.camera.matrixWorldInverse), a = Math.atan2(-v.y, v.x), away = v.z > 0 || Math.abs(v.x / v.z) > 0.72; if (away && Math.hypot(S.p[0], S.p[2]) > 48) { const x = clamp(W / 2 + Math.cos(a) * 400, 46, W - 46), y = clamp(VIEW * 0.45 + Math.sin(a) * 260, 96, VIEW - 92), dir = v.x > 0 ? 1 : -1; pill(ctx, x - dir * 20, y - 15, 'cat', { size: 16, align: dir > 0 ? 'right' : 'left' }); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(x + dir * 14, y); ctx.lineTo(x - dir * 4, y - 9); ctx.lineTo(x - dir * 4, y + 9); ctx.fill(); } }
      const [text, tone] = S.heat ? [S.hop ? 'Blue rays jump through empty air' : 'Every ray creeps through empty air', S.hop ? C.good : C.bad] : S.flat ? ['A flat map cannot say there is a hole under the belly', C.bad] : !S.fluff ? ['What the grid holds: 128 × 80 × 64 voxels', C.yellow] : ['Coarse voxels, with noise added on the way', C.good]; pill(ctx, W - 12, 12, text, { size: 16, align: 'right', color: tone });
      U.captions = [{ color: C.ink, caption: S.flat ? 'One height for each column: the arch, the space between the legs and any tunnel are gone.' : !S.fluff ? 'Without the noise the cloud is as smooth as a balloon. All the fluff is made while the ray passes.' : S.cut > 300 ? 'The plane cut its tunnel into the stored voxels, so the light and the noise follow the new shape.' : 'The grid stores a shape with holes, so there is room to fly under the belly.' }];
    },
  });
})();
