// Guiding with shape and light. A flooded hall has three ways out and one of them is real. You turn a mirror that throws
// daylight into the hall. Four times a second the page takes the picture that a traveller sees, in gray, and measures
// where the contrast is strongest. The boats go there. The set comes from media/demo-art/levels.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, OVER, soft, near, pill } = Levels;
  const W = U.W, H = 400;

  // ---------------------------------------------------------------- the hall, in metres. The water is at 0.
  const WALL = -16, GATES = [-5, 0, 5], WAY = 2, NAMES = ['left', 'middle'];
  const MIRROR = [0, 5.05, -4.6], GOLD = [-7.0, 0, -13.9], CONE = 0.150;
  const VIEWS = { 'the front': { eye: [0, 2.55, 9.2], look: [0, 2.35, -16], from: [[1.6, 9.5], [0.5, 1.2]] }, 'the left side': { eye: [-5.2, 2.5, 7.0], look: [2.2, 2.2, -16], from: [[-4.6, 8.4], [-2.6, -0.6]] } };
  const BOATS = 3, SPEED = 3.4, PILLARS = [];
  for (const z of [4, -1, -6, -11, WALL + 0.25]) for (const x of [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]) if (!(Math.abs(x) < 3 && z > -10)) PILLARS.push([x, 0, z, U.hash(x, z) < 0.5 ? 0 : Math.PI / 2]);

  // ---------------------------------------------------------------- shaders
  const LIGHT = `${NOISE}
    uniform float uTime, uGold, uBounceWet; uniform vec3 uBeamAt, uBeamDir, uBounce; uniform vec2 uCone; uniform highp sampler2D uShadow; uniform mat4 uShadowView; uniform vec4 uLamp[${BOATS}];
    const vec3 DAY = vec3(1.0, 0.86, 0.60), WARM = vec3(1.0, 0.50, 0.16), GOLD = vec3(${GOLD[0].toFixed(1)}, 1.3, ${(GOLD[2] + 0.7).toFixed(1)});
    float seen(vec3 p, float bias) { vec4 q = uShadowView * vec4(p, 1.0); vec3 s = q.xyz / q.w * 0.5 + 0.5; return s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 ? 1.0 : step(s.z - bias, texture2D(uShadow, s.xy).r); }
    float cone(vec3 p) { vec3 d = p - uBeamAt; float along = dot(d, uBeamDir), off = length(d - uBeamDir * along), wide = 0.55 + along * uCone.x; return step(0.0, along) * smoothstep(wide, wide * 0.72, off); }
    float shaft(vec3 p) { float off = length(p.xz - uBeamAt.xz); return smoothstep(0.66, 0.50, off) * smoothstep(-0.7, 0.7, p.y - uBeamAt.y); }
    float glint(vec2 p) { vec2 q = p; float v = 0.0; for (int k = 0; k < 3; k++) { q += vec2(sin(q.y * 1.7 + uTime * 1.1), cos(q.x * 1.5 - uTime * 0.9)) * 0.55; v += abs(sin(q.x * 1.3 + q.y * 0.9 + float(k))); q *= 1.35; } return pow(clamp(1.25 - v / 2.2, 0.0, 1.0), 2.2) * 2.4; }`;
  // The same with a soft edge, for what the beam lands on.
  const SOFT = `
    float seenSoft(vec3 p, float bias) { vec4 q = uShadowView * vec4(p, 1.0); vec3 s = q.xyz / q.w * 0.5 + 0.5; if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0) return 1.0; float a = hash(gl_FragCoord.xy) * 6.2832, v = 0.0; mat2 turn = mat2(cos(a), sin(a), -sin(a), cos(a)); vec2 tap[5] = vec2[5](vec2(0.0), vec2(0.8, 0.3), vec2(-0.3, 0.8), vec2(-0.8, -0.3), vec2(0.3, -0.8)); for (int k = 0; k < 5; k++) v += step(s.z - bias, texture2D(uShadow, s.xy + turn * tap[k] * 0.0022).r); return v / 5.0; }`;
  const SURFACE = `${LIGHT} ${SOFT} ${BUMP}
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind; uniform float uFlip, uFlat;
    float bricks(vec2 p, out float id) { vec2 q = p / vec2(0.46, 0.19); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0) + 0.12 * hash(vec2(row, 1.0)); vec2 f = fract(q), e = min(f, 1.0 - f) * vec2(0.46, 0.19); id = hash(vec2(floor(q.x), row)); return smoothstep(0.004, 0.022, min(e.x, e.y) + 0.006 * (noise(p * 30.0) - 0.5)); }
    void main() {
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      if (uFlip < 0.0 && vAt.y < 0.0) discard;
      vec3 N = normalize(vNormal), V = normalize(cameraPosition * vec3(1.0, uFlip, 1.0) - vAt), base = vPaint, face; if (dot(N, V) < 0.0) N = -N; face = N;
      float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), metal = 0.0, own = 0.0, gloss = 0.10, thin = 0.0, fine = smoothstep(26.0, 9.0, distance(cameraPosition, vAt));
      if (kind == 7.0) {
        vec2 p = abs(N.z) > 0.6 ? vAt.xy : abs(N.x) > 0.6 ? vAt.zy : abs(N.x) > abs(N.z) ? vAt.zx : vAt.xz; float id, m = bricks(p, id), s = cloudy(p * 0.8);
        base *= (0.55 + 0.55 * id) * (0.55 + 0.9 * s) * mix(0.55, 1.0, m); base = mix(base, vec3(0.40, 0.38, 0.33), 0.45 * smoothstep(0.55, 0.78, cloudy(p * 0.45 + 4.0)));
        N = bump(vAt, N, m * 0.02 + s * 0.05 + id * 0.012, 0.35 + 0.65 * fine);
      } else if (kind == 5.0) { float s = cloudy(vOwn.xz * 2.4 + vOwn.y * 3.0 + vAt.x); base *= 0.55 + 0.9 * s; N = bump(vAt, N, s * 0.05, 1.0); }
      else if (kind == 1.0) { metal = 1.0; gloss = 0.9; } else if (kind == 2.0) own = 1.0; else if (kind == 4.0) thin = 0.6;
      else base *= 0.75 + 0.5 * noise(vOwn.xy * vec2(26.0, 5.0) + vOwn.z * 9.0);
      // wet and green where the water reaches
      if (kind == 7.0 || kind == 5.0) { float wet = smoothstep(0.9, 0.05, vAt.y + 0.35 * (cloudy(vAt.xz * 2.0 + vAt.y) - 0.5)); base = mix(base, base * vec3(0.30, 0.42, 0.33), wet); gloss += wet * 0.5; }
      vec3 light = mix(vec3(0.010, 0.024, 0.030), vec3(0.024, 0.045, 0.060), N.y * 0.5 + 0.5) * ao * ao, shine = vec3(0.0);
      // the beam, soft at its rim, and what it throws back into the room
      float on = cone(vAt) * seenSoft(vAt + face * 0.05, 0.0012); vec3 L = -uBeamDir; float nl = max(dot(N, L), 0.0);
      light += DAY * 4.6 * on * (nl + thin * 0.5) * mix(1.0, ao, 0.4); shine += DAY * 4.6 * on * pow(max(dot(N, normalize(L + V)), 0.0), 40.0);
      vec3 q = uBounce - vAt; float d2 = dot(q, q), hang = max(dot(N, q) / sqrt(d2 + 0.01) * 0.75 + 0.25, 0.0), wave = mix(1.0, 0.45 + 1.1 * glint(vAt.xz * 1.1 + vAt.y * 1.3), uBounceWet);
      light += mix(DAY * vec3(1.0, 0.82, 0.62), vec3(0.50, 0.95, 0.85), uBounceWet * 0.7) * hang * wave * 1.35 / (1.0 + d2 * 0.42) * ao;
      float top = shaft(vAt); light += vec3(0.80, 0.92, 1.0) * 3.0 * top * max(N.y, 0.0); q = uBeamAt + vec3(0.0, 1.6, 0.0) - vAt; d2 = dot(q, q); light += vec3(0.42, 0.66, 0.80) * max(dot(N, q) / sqrt(d2) * 0.7 + 0.3, 0.0) * 1.5 / (1.0 + d2 * 0.20) * ao;
      light += (vTint.z - 1.0) * vec3(0.20, 0.25, 0.30) * (0.35 + pow(max(dot(N, normalize(vec3(-0.75, 0.75, 0.25))), 0.0), 1.5) * 1.6) * ao;
      q = GOLD - vAt; d2 = dot(q, q); float fl = uGold * (0.90 + 0.10 * sin(uTime * 9.0) * sin(uTime * 5.3)); hang = max(dot(N, normalize(q)) * 0.8 + 0.2, 0.0); light += WARM * fl * hang * 3.6 / (0.5 + d2 * 0.9) * ao; shine += WARM * fl * 5.0 / (0.6 + d2) * pow(max(dot(N, normalize(normalize(q) + V)), 0.0), 26.0);
      for (int k = 0; k < ${BOATS}; k++) { q = uLamp[k].xyz - vAt; d2 = dot(q, q); hang = max(dot(N, normalize(q)) * 0.7 + 0.3, 0.0); light += WARM * uLamp[k].w * hang * 0.62 / (0.12 + d2 * 0.9) * ao; }
      vec3 c = base * light * (1.0 - metal * 0.5) + mix(vec3(0.05), base * 1.7, metal) * shine * gloss * 1.8 + metal * base * 0.05;
      if (kind == 2.0) c += vPaint * mix(vPaint, vec3(1.0), 0.35) * vec3(3.4, 2.7, 2.0) * mix(vTint.x, uGold, step(1.5, vTint.x)) * (0.9 + 0.1 * sin(uTime * 11.0 + vOwn.x * 20.0));
      if (kind == 8.0) c = mix(vec3(0.10, 0.16, 0.18), vec3(1.0, 0.92, 0.75) * 3.6, smoothstep(0.66, 0.1, length(vOwn.xz)) * 0.6 + 0.4) ;
      float far = distance(cameraPosition, vAt), t = exp(-far * 0.017); gl_FragColor = vec4(c * t + vec3(0.010, 0.026, 0.034) * (1.0 - t), 1.0);
    }`;
  const WATER = `${LIGHT} ${SOFT} uniform sampler2D uMirror; uniform vec2 uSize; uniform vec4 uWake[${BOATS}]; varying vec3 vAt;
    float swell(vec2 p) { float h = 0.012 * noise(p * 1.3 + vec2(uTime * 0.22, -uTime * 0.16)) + 0.006 * noise(p * 3.4 - vec2(uTime * 0.35, uTime * 0.2)) + 0.002 * noise(p * 9.0 + uTime * 0.7);
      for (int k = 0; k < ${BOATS}; k++) { if (uWake[k].w < 0.01) continue; vec2 d = p - uWake[k].xy; float a = uWake[k].z; vec2 own = vec2(d.x * cos(a) - d.y * sin(a), d.x * sin(a) + d.y * cos(a)); float back = max(own.y + 1.0, 0.0), arm = abs(abs(own.x) - back * 0.34 - 0.35), r = length(d); h += uWake[k].w * (0.020 * exp(-arm * 3.6) * exp(-back * 0.18) * step(0.0, own.y + 1.0) * sin(back * 5.5 - uTime * 7.0) + 0.007 * sin(r * 6.0 - uTime * 5.0) * exp(-r * 0.7)); }
      return h; }
    void main() {
      vec2 p = vAt.xz; float e = 0.03, h = swell(p); vec3 V = cameraPosition - vAt; float far = length(V); V /= far;
      vec3 N = normalize(vec3((h - swell(p + vec2(e, 0.0))) / e, 1.0, (h - swell(p + vec2(0.0, e))) / e)); N.xz *= 1.0 / (1.0 + far * 0.03);
      float f = 0.03 + 0.97 * pow(1.0 - max(dot(normalize(N), V), 0.0), 4.0); vec2 at = gl_FragCoord.xy / uSize + N.xz * vec2(0.9, 1.5) * 0.35 * min(1.0, 7.0 / far);
      vec3 c = texture2D(uMirror, clamp(at, 0.002, 0.998)).rgb * mix(0.30, 0.95, f);
      float on = cone(vAt) * seenSoft(vAt + vec3(0.0, 0.05, 0.0), 0.0014); c += vec3(0.10, 0.34, 0.30) * 2.1 * on * (0.35 + glint(p * 1.6) * 0.8) + DAY * on * 9.0 * pow(max(dot(normalize(N), normalize(V - uBeamDir)), 0.0), 160.0);
      c += vec3(0.003, 0.012, 0.015);
      vec3 q = uBounce - vAt; c += vec3(0.05, 0.10, 0.08) / (1.0 + dot(q, q) * 0.5);
      float t = exp(-far * 0.017); gl_FragColor = vec4(c * t + vec3(0.010, 0.026, 0.034) * (1.0 - t), 1.0);
    }`;
  // Light in the dusty air. Every ray is cut against the beam first, so all the samples land inside it.
  const METRES = 'float metres(float z) { return 0.2 * 60.0 / (60.0 - z * (60.0 - 0.2)); }';
  const AIR = `${LIGHT} uniform highp sampler2D uDepth; uniform mat4 uBack; uniform vec3 uEye; varying vec2 vUv;
    ${METRES}
    vec3 march(vec3 from, vec3 dir, float far, float grain) {
      vec3 o = from - uBeamAt + uBeamDir * (0.55 / uCone.x); float k = 1.0 / (1.0 + uCone.x * uCone.x), dd = dot(dir, uBeamDir), od = dot(o, uBeamDir), a = dd * dd - k, b = dd * od - k * dot(dir, o), c = od * od - k * dot(o, o), h = b * b - a * c, t0 = 0.0, t1 = 0.0; vec3 sum = vec3(0.0);
      if (h > 0.0) { h = sqrt(h); float r0 = (-b - h) / a, r1 = (-b + h) / a; if (r0 > r1) { float r = r0; r0 = r1; r1 = r; }
        if (a < 0.0) { if (od + dd * (r0 + r1) * 0.5 > 0.0) { t0 = r0; t1 = r1; } } else if (dd > 0.0) { t0 = r1; t1 = far; } else { t0 = 0.0; t1 = r0; } }
      t0 = max(t0, 0.0); t1 = min(t1, far);
      if (t1 > t0) { float dt = (t1 - t0) / 16.0; for (float n = 0.0; n < 16.0; n++) { vec3 p = from + dir * (t0 + (n + grain) * dt); float on = cone(p); if (on > 0.01) sum += DAY * on * seen(p, 0.0004) * (0.45 + 1.1 * noise3(p * vec3(0.9, 1.5, 0.9) + vec3(uTime * 0.10, -uTime * 0.05, 0.0))) * dt; } }
      sum *= 0.15;
      // the straight shaft from the hole in the vault
      vec2 q = from.xz - uBeamAt.xz, d = dir.xz; float aa = dot(d, d), bb = dot(q, d), hh = bb * bb - aa * (dot(q, q) - 0.44);
      if (hh > 0.0 && aa > 1e-5) { hh = sqrt(hh); float s0 = max((-bb - hh) / aa, 0.0), s1 = min((-bb + hh) / aa, far); if (s1 > s0) { float dt = (s1 - s0) / 6.0; for (float n = 0.0; n < 6.0; n++) { vec3 p = from + dir * (s0 + (n + grain) * dt); sum += vec3(0.62, 0.86, 1.0) * shaft(p) * (0.4 + noise3(p * vec3(1.6, 0.7, 1.6) + vec3(0.0, uTime * 0.12, 0.0))) * dt * 0.34; } } }
      return sum;
    }
    void main() {
      float z = texture2D(uDepth, vUv).r; vec4 q = uBack * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 ray = q.xyz / q.w - uEye; float far = length(ray); vec3 dir = ray / far;
      float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); vec3 sum = march(uEye, dir, far, grain), hit = uEye + ray;
      if (hit.y < 0.04 && dir.y < 0.0) { vec2 w = vec2(noise(hit.xz * 2.2 + uTime * 0.3), noise(hit.xz * 2.2 - uTime * 0.25 + 9.0)) - 0.5; vec3 up = normalize(vec3(dir.x + w.x * 0.10, -dir.y + 0.02 * w.y, dir.z + w.y * 0.10)); sum += march(vec3(hit.x, 0.02, hit.z), up, min(30.0, (${WALL.toFixed(1)} - hit.z) / min(up.z, -0.05)), grain) * (0.12 + 0.75 * pow(1.0 - abs(dir.y), 4.0)); }
      float d2 = 0.0; vec3 g = uEye - GOLD; float b = dot(g, dir), s = 1.0 / sqrt(max(dot(g, g) + 0.25 - b * b, 0.01)); sum += WARM * uGold * 0.030 * s * (atan((far + b) * s) - atan(b * s));
      gl_FragColor = vec4(sum, metres(z));
    }`;
  const JOIN = `uniform sampler2D uColor, uAir; uniform highp sampler2D uDepth; ${METRES} varying vec2 vUv;
    void main() { vec2 size = vec2(textureSize(uAir, 0)), p = vUv * size - 0.5; ivec2 at = ivec2(floor(p)); vec3 sum = vec3(0.0); float n = 0.0; ivec2 last = ivec2(size) - 1;
      float far = metres(texture2D(uDepth, vUv).r);
      for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec4 w = texelFetch(uAir, clamp(at + ivec2(x, y), ivec2(0), last), 0); float k = 1.0 / (0.06 + abs(w.a - far) / far * 4.0); sum += w.rgb * k; n += k; }
      gl_FragColor = vec4(texture2D(uColor, vUv).rgb + sum / n, 1.0); }`;
  const MOTE_VERTEX = `${LIGHT} varying vec2 vUv; varying vec3 vTone; void main() { vUv = uv * 2.0 - 1.0; vec3 seed = instanceMatrix[3].xyz, box = vec3(13.0, 7.0, 17.0), p = seed * box + vec3(uTime * 0.10, -uTime * 0.06, uTime * 0.07) + 0.3 * sin(uTime * 0.5 + seed.zxy * 40.0); p = mod(p, box) + vec3(-6.5, 0.0, -15.5);
      float on = cone(p) * seen(p, 0.0006) + shaft(p) * 0.5; vTone = DAY * on * (0.6 + 0.4 * sin(uTime * 3.0 + seed.x * 90.0)); vec4 q = viewMatrix * vec4(p, 1.0); q.xy += position.xy * (0.010 + 0.014 * fract(seed.y * 17.0)) * (on > 0.02 ? 1.0 : 0.0); gl_Position = projectionMatrix * q; }`;
  const MOTE = 'varying vec2 vUv; varying vec3 vTone; void main() { gl_FragColor = vec4(vTone * 1.6 * smoothstep(1.0, 0.2, length(vUv)), 0.0); }';

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null;
  const LOOK_W = 160, LOOK_H = 100;
  function build(art) {
    const small = matchMedia('(pointer: coarse)').matches, set = { depth: true, shadow: small ? 512 : 1024 }, film = Levels.studio(set), eye = Levels.studio({ depth: true, shadow: 0, samples: 0 });
    const u = { uTime: { value: 0 }, uWind: { value: 1 }, uFlip: { value: 1 }, uFlat: { value: 0 }, uGold: { value: 1 }, uBounceWet: { value: 0 }, uBeamAt: { value: new T.Vector3(...MIRROR) }, uBeamDir: { value: new T.Vector3(0, -1, 0) }, uBounce: { value: new T.Vector3() }, uCone: { value: new T.Vector2(CONE, 0) },
      uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uLamp: { value: new Float32Array(BOATS * 4) }, uWake: { value: new Float32Array(BOATS * 4) }, uMirror: { value: null }, uSize: { value: new T.Vector2() }, uDepth: { value: null }, uBack: { value: new T.Matrix4() }, uEye: { value: new T.Vector3() } };
    const vertexShader = VERTEX.replace('uniform float uTime, uWind;', 'uniform float uTime, uWind, uFlip;').replace('gl_Position = projectionMatrix * viewMatrix * p;', 'p.y *= uFlip; gl_Position = projectionMatrix * viewMatrix * p;');
    const skin = (defines = {}) => new T.ShaderMaterial({ vertexShader, fragmentShader: SURFACE, defines, side: T.DoubleSide, uniforms: u });
    const scene = new T.Scene(), stone = skin(), dummy = new T.Object3D(), white = new T.Color(1, 1, 1), add = (m, parent = scene) => { m.frustumCulled = false; parent.add(m); return m; };
    const many = (part, list, tone = white) => { const m = add(new T.InstancedMesh(art[part].geo, stone, list.length)); list.forEach(([x, y, z, turn = 0, s = 1], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tone); }); return m; };
    many('column', PILLARS); many('stump', [[2.5, 0, -1, 0.4], [-2.5, 0, -1, 2], [2.5, 0, -6, 3.6], [-2.5, 0, -6, 5]]); many('fallen', [[-3.6, 0, -8.7, 0.5], [9.5, 0, -8, 2.2]]);
    const bays = []; for (const z of [6.5, 1.5, -3.5, -8.5, -13.5]) for (const x of [-10, -5, 0, 5, 10]) if (x || z !== -3.5) bays.push([x, 0, z]);
    many('vault', bays); many('hole', [[0, 0, -3.5]]);
    many('gate', GATES.map((x) => [x, 0, WALL])); many('wall', [[-10, 0, WALL], [10, 0, WALL], ...[6.5, 1.5, -3.5, -8.5, -13.5].flatMap((z) => [[-12.5, 0, z, Math.PI / 2], [12.5, 0, z, -Math.PI / 2]])]);
    many('plug', GATES.filter((_, i) => i !== WAY).map((x) => [x, 0, WALL - 3.7]));
    const boards = many('boards', GATES.filter((_, i) => i !== WAY).map((x) => [x, 0, WALL + 0.05])), gold = add(new T.InstancedMesh(art.gold.geo, stone, 1)); dummy.position.set(...GOLD); dummy.rotation.set(0, 0.22, 0); dummy.scale.setScalar(1.0); dummy.updateMatrix(); gold.setMatrixAt(0, dummy.matrix); gold.setColorAt(0, new T.Color(2, 1, 1));
    const line = Array.from({ length: 9 }, (_, i) => { const v = i / 8; return [GATES[WAY] * soft(v * 1.25) * 0.62 + 0.55 + 0.1 * Math.sin(i * 5), 0, lerp(1.2, WALL + 1.7, v), i]; }); // stops beside the way out
    const posts = many('post', line, new T.Color(1, 1, 3)), rope = add(new T.InstancedMesh(Levels.dress(new T.CylinderGeometry(0.018, 0.018, 1, 5), '#e9e2cc'), stone, 48)); let n = 0;
    for (let i = 0; i < 8; i++) for (let k = 0; k < 6; k++) { const on = (v) => new T.Vector3(lerp(line[i][0], line[i + 1][0], v), 0.86 - 1.1 * v * (1 - v), lerp(line[i][2], line[i + 1][2], v)), a = on(k / 6), b = on((k + 1) / 6), d = b.clone().sub(a); dummy.position.copy(a).add(b).multiplyScalar(0.5); dummy.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); dummy.scale.set(1, d.length() * 1.03, 1); dummy.updateMatrix(); rope.setMatrixAt(n, dummy.matrix); rope.setColorAt(n++, new T.Color(1, 1, 3)); }
    const doves = add(new T.InstancedMesh(art.dove.geo, skin({ WINGS: 1 }), 16)); for (let k = 0; k < 16; k++) doves.setColorAt(k, new T.Color(1, 1, 7));
    const boats = add(new T.InstancedMesh(art.boat.geo, stone, BOATS)), poles = add(new T.InstancedMesh(art.pole.geo, stone, BOATS)); for (let k = 0; k < BOATS; k++) { boats.setColorAt(k, new T.Color(1, 1, 2)); poles.setColorAt(k, new T.Color(1, 1, 2)); }
    const mirror = add(new T.Mesh(art.mirror.geo, stone)), yoke = add(new T.Mesh(art.yoke.geo, stone)); mirror.position.set(...MIRROR); yoke.position.set(...MIRROR);
    const water = add(new T.Mesh(new T.PlaneGeometry(40, 44).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: 'varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: WATER, uniforms: u }))); water.position.z = -8;
    const motes = add(new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: MOTE_VERTEX, fragmentShader: MOTE, uniforms: u, ...OVER }), 420)); for (let k = 0; k < 420; k++) { dummy.position.set(U.hash(k, 1), U.hash(k, 2), U.hash(k, 3)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); motes.setMatrixAt(k, dummy.matrix); } motes.renderOrder = 5;
    const lamp = new T.PerspectiveCamera(2 * Math.atan(CONE + 0.03) * 57.2958 + 5, 1, 0.8, 34), mirrored = film.target(true), air = film.target(false), joined = film.target(false), gauge = new T.WebGLRenderTarget(LOOK_W, LOOK_H, { depthBuffer: false });
    const fog = film.pass(AIR, u), join = film.pass(JOIN, { uColor: { value: null }, uAir: { value: null }, uDepth: { value: null } });
    return { film, eye, u, scene, boards, gold, posts, rope, doves, boats, poles, mirror, yoke, water, motes, lamp, mirrored, air, joined, gauge, fog, join, dummy, bytes: new Uint8Array(LOOK_W * LOOK_H * 4) };
  }
  const camera = new T.PerspectiveCamera(38, W / H, 0.2, 60);
  function aim(S, P) { const v = VIEWS[P.from], k = Math.sin(S.t * 0.4) * 0.05; camera.position.set(v.eye[0] + k, v.eye[1] + 0.03 * Math.sin(S.t * 0.7), v.eye[2]); camera.lookAt(...v.look); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); }
  const screen = (x, y, z) => GL.toScreen([x, y, z], camera, 0, 0, W, H) || [-99, -99];

  // ---------------------------------------------------------------- what stands out: contrast in the gray picture, at three places
  // Contrast = how much lighter or darker a small patch is than the larger patch around it. Lighter counts more, because
  // eyes go to the brighter way first. What a column hides does not count.
  function measure(S, bytes) {
    const w = LOOK_W / 2, h = LOOK_H / 2, gray = new Float32Array(w * h), sum = new Float32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((LOOK_H - 1 - (y * 2 + j)) * LOOK_W + x * 2 + i) * 4; v += bytes[k] * 0.30 + bytes[k + 1] * 0.59 + bytes[k + 2] * 0.11; } gray[y * w + x] = v / 1020; }
    for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += gray[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; }
    const mean = (x, y, r) => { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); return (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
    const eye = camera.position, hidden = (sx) => { const v = new T.Vector3((sx / W) * 2 - 1, 0, 0.5).unproject(camera).sub(eye), l = Math.hypot(v.x, v.z); return PILLARS.some(([x, , z]) => z > WALL + 1 && z < eye.z - 1 && Math.abs((x - eye.x) * v.z - (z - eye.z) * v.x) / l < 0.5); };
    const moved = S.gray && !S.moving ? S.gray : null;
    const score = GATES.map((gx) => {
      const [x0, y0] = screen(gx - 2.0, 3.5, WALL), [x1, y1] = screen(gx + 2.0, -0.2, WALL + 1); let all = 0, n = 0;
      for (let y = clamp(Math.round((y0 / H) * h), 0, h - 1); y <= clamp(Math.round((y1 / H) * h), 0, h - 1); y++) for (let x = clamp(Math.round((Math.min(x0, x1) / W) * w), 0, w - 1); x <= clamp(Math.round((Math.max(x0, x1) / W) * w), 0, w - 1); x++) { n++; if (hidden(((x + 0.5) / w) * W)) continue; const d = mean(x, y, 1) - mean(x, y, 11); all += (d > 0 ? d : -0.2 * d) + (moved ? 1.5 * Math.max(0, Math.abs(gray[y * w + x] - moved[y * w + x]) - 0.02) : 0); }
      return all / Math.max(1, n);
    });
    S.gray = gray; S.score = S.score && !S.fresh ? S.score.map((v, i) => lerp(v, score[i], 1 - 0.5 ** ((S.t - S.seen) / 0.25))) : score; S.fresh = false; S.seen = S.t;
    const total = S.score.reduce((a, b) => a + b, 0) || 1; S.share = S.score.map((v) => v / total); const open = S.share.map((v, i) => (S.closed && i !== WAY ? -1 : v)); S.best = open.indexOf(Math.max(...open));
  }

  // ---------------------------------------------------------------- play
  const bezier = (p, v) => { const a = 1 - v; return [0, 1].map((k) => p[0][k] * a * a * a + 3 * p[1][k] * a * a * v + 3 * p[2][k] * a * v * v + p[3][k] * v * v * v); };
  function init() { return { t: 0, target: [-4.4, 0, -11.6], aim: [-4.4, 0, -11.6], boats: [], next: 0.4, log: [], tour: { k: 0, t: 0, seen: 0 }, look: 0, seed: 3, fresh: true, notes: [] }; }
  function launch(S, P) { const [a, b] = VIEWS[P.from].from; S.boats.push({ path: [a, [lerp(a[0], b[0], 0.4), lerp(a[1], b[1], 0.35)], [lerp(a[0], b[0], 0.8), lerp(a[1], b[1], 0.7)], b], u: 0, state: 'in', tried: [], time: 0, x: a[0], z: a[1], turn: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), wait: 0, phase: U.hash(S.seed++, 4) * 9, first: true }); }
  const long = (p) => { let l = 0, q = p[0]; for (let k = 1; k <= 12; k++) { const r = bezier(p, k / 12); l += Math.hypot(r[0] - q[0], r[1] - q[1]); q = r; } return l; };
  function choose(S, P, b) {
    const open = [0, 1, 2].filter((i) => !b.tried.includes(i) && !(P.close && i !== WAY)); if (!open.length) { b.tried = []; return choose(S, P, b); }
    const share = S.share || [0.4, 0.3, 0.3], order = open.sort((i, j) => share[j] - share[i]); let pick = order[0];
    if (order.length > 1 && share[order[0]] / Math.max(0.001, share[order[1]]) < 1.12 && !b.unsure) { b.unsure = true; b.wait = 1.3; b.note = 'which way?'; return; } // nothing stands out: stop and look again
    if (b.unsure && order.length > 1 && share[order[0]] / share[order[1]] < 1.12) pick = order[Math.random() < 0.5 ? 0 : 1];
    const gx = GATES[pick], end = pick === WAY ? WALL - 4.4 : WALL - 1.5, dir = [-Math.sin(b.turn), -Math.cos(b.turn)];
    b.goal = pick; b.unsure = false; b.note = ''; b.state = 'go'; b.u = 0; b.path = [[b.x, b.z], [b.x + dir[0] * 3.4, b.z + dir[1] * 3.4], [gx, Math.min(-7, b.z - 3)], [gx, end]]; b.long = long(b.path);
  }
  function sail(S, P, b, dt) {
    b.time += dt; b.wait -= dt; b.phase += dt * 2.1;
    if (b.wait > 0) return;
    const ahead = b.state === 'back' ? -1 : 1, l = b.long ||= long(b.path), slow = b.state === 'go' && b.goal !== WAY ? clamp((1 - b.u) * l * 0.9, 0.25, 1) : b.state === 'back' ? 0.8 : 1;
    b.u += (ahead * SPEED * slow * dt) / l; const [x, z] = bezier(b.path, clamp(b.u, 0, 1)), dx = x - b.x, dz = z - b.z;
    if (Math.hypot(dx, dz) > 1e-4) { let d = Math.atan2(-dx * ahead, -dz * ahead) - b.turn; d = Math.atan2(Math.sin(d), Math.cos(d)); b.turn += d * (1 - Math.exp(-5 * dt)); }
    b.x = x; b.z = z;
    if (b.state === 'in' && b.u >= 1) choose(S, P, b);
    else if (b.state === 'go' && b.u >= 1) {
      if (b.goal === WAY) { b.gone = true; S.log.push({ time: b.time, first: !b.tried.length }); if (S.log.length > 6) S.log.shift(); S.tour.seen++; S.notes.push({ text: `out in ${Math.round(b.time)} s`, x: GATES[WAY], t: 0, color: b.tried.length ? C.yellow : C.good }); } else { b.tried.push(b.goal); b.state = 'back'; b.wait = 0.8; b.bump = 1; S.tour.dead = (S.tour.dead || 0) + 1; S.notes.push({ text: 'dead end', x: GATES[b.goal], t: 0, color: C.bad }); }
    } else if (b.state === 'back' && (b.z > -8.5 || b.u <= 0.05)) choose(S, P, b);
  }
  // The mouse on the hall: the water in front, or the far wall.
  function point(mx, my) {
    const v = new T.Vector3((mx / W) * 2 - 1, 1 - (my / H) * 2, 0.5).unproject(camera).sub(camera.position).normalize(), o = camera.position; let k = v.y < -0.001 ? -o.y / v.y : 1e9;
    for (const [n, side] of [[v.z, WALL - o.z], [v.x, 12.3 - o.x], [v.x, -12.3 - o.x]]) if (side / n > 0) k = Math.min(k, side / n);
    const p = [o.x + v.x * k, Math.max(0, o.y + v.y * k), Math.min(1.5, o.z + v.z * k)]; if (Math.hypot(p[0] - MIRROR[0], p[2] - MIRROR[2]) < 1.2) p[2] = MIRROR[2] - 1.2; return [p[0], Math.min(p[1], 5.6), p[2]];
  }
  const AIMS = [{ at: [-4.4, 0, -11.6], till: (c) => c.dead >= 1 && c.t > 6 }, { at: [GATES[WAY], 1.7, WALL], till: (c) => c.seen >= 2 }, { at: [0, 1.7, WALL], till: (c) => c.dead >= 1 }, { at: [GATES[WAY], 1.7, WALL], till: (c) => c.seen >= 2 }];
  function update(S, dt, P, I) {
    S.t += dt; S.closed = P.close; aim(S, P); const m = I.mouse;
    if (S.from !== P.from) { S.from = P.from; S.boats = []; S.next = 0.3; S.fresh = true; S.gray = null; }
    if (I.auto) {
      const c = S.tour; c.t += dt; if (S.held) { S.held = false; c.k = 1; Object.assign(c, { t: 0, seen: 0, dead: 0 }); c.from = [...S.target]; }
      const a = AIMS[c.k % AIMS.length]; if (!c.from) c.from = [...S.target];
      const v = soft((c.t - 0.7) / 2.2); S.target = S.target.map((_, i) => lerp(c.from[i], a.at[i], v)); S.hand = c.k && c.t < 3.6 ? clamp(Math.min(c.t * 3, (3.6 - c.t) * 2), 0, 1) : 0;
      if (a.till(c) && c.t > 4) { c.k = c.k % AIMS.length === AIMS.length - 1 ? 1 : c.k + 1; if (c.k === 1) c.k = 2; Object.assign(c, { t: 0, seen: 0, dead: 0, from: [...S.target] }); }
    } else { S.hand = 0; S.held = true; if (m.down) S.target = point(m.x, m.y); for (const [key, d] of [['ArrowLeft', -1], ['ArrowRight', 1]]) if (I.keys.has(key)) S.target = [clamp(S.target[0] + d * 7 * dt, -11, 11), S.target[1], S.target[2]]; }
    const was = [...S.aim]; S.aim = S.aim.map((v, i) => near(v, S.target[i], 9, dt)); S.moving = Math.hypot(...S.aim.map((v, i) => v - was[i])) > 0.02;
    S.next -= dt; if (S.next <= 0 && S.boats.length < BOATS) { launch(S, P); S.next = 5.2; }
    for (const b of S.boats) { sail(S, P, b, dt); b.bump = Math.max(0, (b.bump || 0) - dt * 1.4); } S.boats = S.boats.filter((b) => !b.gone);
    for (const n of S.notes) n.t += dt; S.notes = S.notes.filter((n) => n.t < 2.6);
    S.look -= dt;
  }

  // ---------------------------------------------------------------- picture
  const A = new T.Vector3(), B = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  function pose(G, S, P) {
    const { u, dummy } = G, dir = u.uBeamDir.value.set(...S.aim).sub(A.set(...MIRROR)).normalize();
    u.uTime.value = S.t; u.uGold.value = P.gold ? 1 : 0; const wet = S.aim[1] < 0.25; u.uBounceWet.value = near(u.uBounceWet.value, wet ? 1 : 0, 6, 0.016); u.uBounce.value.set(...S.aim).addScaledVector(dir, -1.1);
    B.copy(dir).add(UP).normalize(); G.mirror.quaternion.setFromUnitVectors(UP, B); G.yoke.rotation.y = Math.atan2(dir.x, dir.z);
    G.lamp.position.set(...MIRROR); G.lamp.lookAt(...S.aim); G.lamp.updateMatrixWorld(); G.lamp.updateProjectionMatrix(); u.uShadowView.value.multiplyMatrices(G.lamp.projectionMatrix, G.lamp.matrixWorldInverse);
    G.gold.visible = P.gold; G.boards.visible = P.close; G.posts.visible = G.rope.visible = P.posts; G.doves.visible = P.birds;
    if (P.birds) { for (let k = 0; k < 16; k++) { const v = (S.t * 0.13 + k / 16) % 1, a = v * 5 + k, r = 0.4 + v * 2.2; dummy.position.set(GATES[WAY] + Math.cos(a) * r * 0.9 - v * 1.6, 1.4 + v * 3.6 + 0.3 * Math.sin(k * 3), WALL - 1 + v * 7 + Math.sin(a) * r * 0.5); dummy.rotation.set(0.25, -a + 0.4, 0); dummy.scale.setScalar(1.15 * soft(v * 8) * soft((1 - v) * 6)); dummy.updateMatrix(); G.doves.setMatrixAt(k, dummy.matrix); } G.doves.instanceMatrix.needsUpdate = true; }
    G.boats.count = G.poles.count = S.boats.length;
    for (let k = 0; k < BOATS; k++) {
      const b = S.boats[k]; if (!b) { u.uLamp.value.fill(0, k * 4, k * 4 + 4); u.uWake.value.fill(0, k * 4, k * 4 + 4); continue; }
      const push = b.wait > 0 ? 0 : Math.sin(b.phase), deep = b.goal === WAY && b.state === 'go' ? soft((b.z - (WALL - 4.4)) / 2) : 1; dummy.position.set(b.x, 0.06 + 0.02 * Math.sin(S.t * 1.7 + k), b.z); dummy.rotation.set(0.02 * push + 0.09 * (b.bump || 0), b.turn, 0.035 * Math.sin(S.t * 1.3 + k * 2) - 0.03 * push, 'YXZ'); dummy.scale.setScalar(1); dummy.updateMatrix(); G.boats.setMatrixAt(k, dummy.matrix);
      const place = new T.Matrix4().makeRotationX(0.30 * push - 0.15); place.setPosition(art().pole.joint[0], art().pole.joint[1] + 0.22 * Math.max(0, -Math.cos(b.phase)), art().pole.joint[2]); G.poles.setMatrixAt(k, place.premultiply(dummy.matrix));
      const front = new T.Vector3(0, 1.0, -1.8).applyMatrix4(dummy.matrix); u.uLamp.value.set([front.x, front.y, front.z, 0.9 * deep], k * 4); u.uWake.value.set([b.x, b.z, b.turn, b.wait > 0 ? 0.25 : 1], k * 4);
    }
    G.boats.instanceMatrix.needsUpdate = G.poles.instanceMatrix.needsUpdate = true;
  }
  const art = () => Levels.load('cistern');
  function passes(G, S, studio) {
    const { u, film } = G;
    return {
      glow: 0.55, cut: 0.9, light: 1.25, edge: 0.75,
      between(r, main, pw, ph) {
        const w = Math.ceil(pw / 2), h = Math.ceil(ph / 2); film.size(G.air, w, h); film.size(G.joined, pw, ph);
        u.uDepth.value = main.depthTexture; u.uBack.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); u.uEye.value.copy(camera.position); film.draw(r, G.fog, G.air); u.uDepth.value = null;
        G.join.uniforms.uDepth.value = main.depthTexture; G.join.uniforms.uColor.value = main.texture; G.join.uniforms.uAir.value = G.air.texture; film.draw(r, G.join, G.joined); G.join.uniforms.uDepth.value = null; return G.joined.texture;
      },
    };
  }
  function render(ctx, G, S, P) {
    const { u, film } = G, r = GL.get();
    const reflect = (w, h) => { film.size(G.mirrored, w, h); u.uMirror.value = null; u.uFlip.value = -1; G.water.visible = G.motes.visible = false; r.setRenderTarget(G.mirrored); r.render(G.scene, camera); u.uFlip.value = 1; G.water.visible = G.motes.visible = true; u.uMirror.value = G.mirrored.texture; };
    const auto = r.autoClear; r.autoClear = true;
    const hide = [G.water, G.motes, G.mirror, G.yoke]; hide.forEach((m) => (m.visible = false)); u.uFlat.value = 1; u.uShadow.value = null; r.setRenderTarget(film.shadow); r.render(G.scene, G.lamp); hide.forEach((m) => (m.visible = true)); u.uFlat.value = 0; u.uShadow.value = film.shadow.depthTexture;
    // the traveller's first look: the same picture without boats, small
    if (S.look <= 0) {
      S.look = 0.25; const lamps = u.uLamp.value, wakes = u.uWake.value; u.uLamp.value = u.uWake.value = new Float32Array(BOATS * 4); G.boats.visible = G.poles.visible = false; u.uSize.value.set(LOOK_W, LOOK_H);
      reflect(LOOK_W / 2, LOOK_H / 2); G.eye.develop(r, G.scene, camera, LOOK_W, LOOK_H, G.gauge, passes(G, S)); r.readRenderTargetPixels(G.gauge, 0, 0, LOOK_W, LOOK_H, G.bytes); measure(S, G.bytes);
      u.uLamp.value = lamps; u.uWake.value = wakes; G.boats.visible = G.poles.visible = true;
    }
    const [pw, ph] = film.pixels(ctx, W, H); u.uSize.value.set(pw, ph); reflect(Math.ceil(pw / 2), Math.ceil(ph / 2)); r.autoClear = auto;
    film.shoot(ctx, G.scene, camera, 0, 0, W, H, { ...passes(G, S), gray: P.gray ? 1 : 0 });
  }
  const glance = document.createElement('canvas'); glance.width = LOOK_W / 2; glance.height = LOOK_H / 2;
  function draw(ctx, S, P, w, h, I) {
    ctx.fillStyle = '#0a1214'; ctx.fillRect(0, 0, w, h); const set = art();
    if (!set || !GL.ok()) { U.text(ctx, GL.ok() ? 'The hall is filling with water' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    stage ||= build(set); aim(S, P); pose(stage, S, P); render(ctx, stage, S, P);
    const share = S.share || [0.33, 0.33, 0.33], right = S.best === WAY;
    // how much of the contrast each way out has
    GATES.forEach((x, i) => { const [sx, sy] = screen(x, 4.75, WALL), first = i === S.best, shut = P.close && i !== WAY; pill(ctx, shut ? 'closed' : `${i === WAY ? 'way out ' : ''}${Math.round(share[i] * 100)}%`, sx, sy - 12, shut ? C.mute : first ? (i === WAY ? C.good : C.bad) : C.ink, { align: 'center', dot: false, size: first && !shut ? 17 : 13.5 }); });
    for (const n of S.notes) { const [sx, sy] = screen(n.x, 1.5, WALL); ctx.globalAlpha = soft((2.6 - n.t) * 2); pill(ctx, n.text, sx, sy - 14 * soft(n.t * 2), n.color, { align: 'center', size: 15 }); ctx.globalAlpha = 1; }
    for (const b of S.boats) if (b.note && b.wait > 0) { const [sx, sy] = screen(b.x, 2.2, b.z); pill(ctx, b.note, sx, sy - 20, C.yellow, { align: 'center', dot: false, size: 14 }); }
    pill(ctx, P.close ? 'Only the way out is open' : right ? 'The way out stands out most' : `The ${NAMES[S.best ?? 0]} arch stands out most`, 12, 12, right ? C.good : C.bad, { size: 14 });
    if (S.log.length) { const last = S.log[S.log.length - 1], text = `Last boat: ${Math.round(last.time)} s`, dots = S.log.length * 13; ctx.font = U.font(14, 600); const tw = ctx.measureText(text).width; ctx.beginPath(); ctx.roundRect(W - 12 - tw - dots - 26, 12, tw + dots + 26, 26, 13); ctx.fillStyle = '#101112d9'; ctx.fill(); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, W - tw - dots - 26, 26); ctx.textBaseline = 'alphabetic'; S.log.forEach((l, k) => U.circle(ctx, W - 12 - dots + k * 13 - 1, 25, 4.4, l.first ? C.good : C.yellow)); }
    // the picture that was measured
    if (S.gray) {
      const c = glance.getContext('2d'), image = c.createImageData(glance.width, glance.height); for (let k = 0; k < S.gray.length; k++) { image.data[k * 4] = image.data[k * 4 + 1] = image.data[k * 4 + 2] = Math.min(255, 255 * S.gray[k] * 1.25); image.data[k * 4 + 3] = 255; } c.putImageData(image, 0, 0);
      const gw = 136, gh = 85, gx = W - gw - 12, gy = H - gh - 12, scale = gw / W; ctx.save(); ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 7); ctx.fillStyle = '#101112'; ctx.fill(); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(glance, gx, gy, gw, gh); ctx.imageSmoothingEnabled = true; ctx.restore();
      ctx.strokeStyle = '#ffffff50'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(gx, gy, gw, gh, 7); ctx.stroke();
      const [ex, ey] = screen(GATES[S.best], 1.9, WALL); ctx.lineWidth = 2; U.circle(ctx, gx + ex * scale, gy + ey * scale, 14 + Math.sin(S.t * 4), null, right ? C.good : C.bad); pill(ctx, 'first glance', gx + gw, gy - 28, C.ink, { align: 'right', dot: false, size: 13 });
    }
    if (S.hand) { const [hx, hy] = screen(...S.aim); ctx.globalAlpha = S.hand; U.pointer(ctx, hx, hy); ctx.globalAlpha = 1; }
    U.captions = [{ color: right ? C.good : C.bad, caption: right ? 'The way out has the strongest contrast, so a new traveller goes there first.' : 'A wrong way has the strongest contrast. New travellers go there first and have to come back.' }];
  }

  define('guiding-with-shape-and-light', {
    h: H, fidelity: 'playable', play: { controls: 'drag the light', tap: 'Tap' },
    params: [{ k: 'gold', label: 'Treasure by the wrong way', type: 'bool', v: true }, { k: 'posts', label: 'Line of posts to the way out', type: 'bool', v: false }, { k: 'birds', label: 'Birds at the way out', type: 'bool', v: false }, { k: 'close', label: 'Board up the false ways', type: 'bool', v: false }, { k: 'gray', label: 'See it in gray', type: 'bool', v: false }, { k: 'from', label: 'Boats arrive from', type: 'select', options: Object.keys(VIEWS), v: 'the front' }],
    hint: 'Three ways lead out of the hall and only the right one goes on. Travellers do not know that. They head for whatever stands out when they arrive. Drag the light and watch the numbers over the arches: each is that arch’s share of the contrast in the small gray picture. Then take the treasure away, add posts or birds, or board up the false ways. Last, let the boats arrive from the left side: a column now hides part of the way out, and the light that worked from the front works less well.',
    modelNote: 'The contrast is measured four times a second in the picture on your screen, without the boats and without color. Bright counts more than dark, and by how much is our guess. That travellers always follow it is a simplification: real players also look for landmarks, remember, and guess. Only a playtest tells you where they go.',
    init, update, draw,
  });
})();
