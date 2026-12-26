// Level flow. A walled garden in the snow, seen from above. People come in, light their lantern at the fire and carry the
// light out through the gate. They know only what they have seen, and every step stays in the snow. You open and close
// hedges, build steps that work one way, and move the fire. The set comes from media/demo-art/levels.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, OVER, soft, near, pill } = Levels;
  const W = U.W, H = 400;

  // ---------------------------------------------------------------- the garden: rooms, and what is between two of them
  const COLS = 7, ROWS = 4, SHUT = 0, OPEN = 1, AHEAD = 2, BACK = 3; // AHEAD: steps that can only be taken right or down, BACK: left or up
  const START = 21, GATE = 7;
  const room = (x, y) => y * COLS + x, EDGES = [], BETWEEN = new Map();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) if (x + dx < COLS && y + dy < ROWS) { const a = room(x, y), b = room(x + dx, y + dy); BETWEEN.set(a * 100 + b, EDGES.length); EDGES.push({ a, b, x: x + dx / 2, y: y + dy / 2, side: dx }); }
  const between = (a, b) => BETWEEN.get(Math.min(a, b) * 100 + Math.max(a, b));
  const passable = (edges, a, b) => { const e = edges[between(a, b)]; return e === OPEN || (e === AHEAD && b > a) || (e === BACK && b < a); };
  const AROUND = Array.from({ length: COLS * ROWS }, (_, r) => { const x = r % COLS, y = (r / COLS) | 0, list = []; if (x + 1 < COLS) list.push(r + 1); if (y > 0) list.push(r - COLS); if (y + 1 < ROWS) list.push(r + COLS); if (x > 0) list.push(r - 1); return list; });
  const FIRST = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [7, 8], [8, 9], [11, 12], [14, 15], [15, 16], [17, 18], [18, 19], [21, 22], [22, 23], [23, 24], [25, 26], [26, 27], [0, 7], [3, 10], [6, 13], [9, 16], [11, 18], [13, 20], [14, 21], [17, 24], [19, 26], [20, 27]];
  const firstEdges = () => { const e = new Array(EDGES.length).fill(SHUT); for (const [a, b] of FIRST) e[between(a, b)] = OPEN; return e; };

  // ---------------------------------------------------------------- a walker's mind
  // It knows the rooms it has been in, and what it can see from there. It guesses the rest.

  const newMind = (seed) => ({ at: START, from: -1, lit: false, been: new Set([START]), spotted: false, steps: 0, twice: 0, out: 0, n: seed * 97, guess: 1.3 + 0.8 * (((seed * 0.618) % 1 + 1) % 1) });
  const dice = (m) => { const v = Math.sin((m.n += 1) * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function route(edges, m, goal) {
    const cost = new Array(COLS * ROWS).fill(1e9), via = new Array(COLS * ROWS).fill(-1), done = new Set(); cost[m.at] = 0;
    for (;;) {
      let r = -1; for (let k = 0; k < cost.length; k++) if (!done.has(k) && cost[k] < 1e9 && (r < 0 || cost[k] < cost[r])) r = k;
      if (r < 0) return -1; if (goal(r)) { let n = r; while (via[n] !== m.at && via[n] >= 0) n = via[n]; return n; } done.add(r);
      for (const n of AROUND[r]) { const known = m.been.has(r) || m.been.has(n), c = known ? (passable(edges, r, n) ? 1 : 1e9) : m.guess; if (cost[r] + c < cost[n]) { cost[n] = cost[r] + c; via[n] = r; } }
    }
  }
  // The room to go to next, or -1 if there is none.
  function decide(edges, fire, seen, m) {
    if (m.at === fire) m.lit = true;
    if (m.lit) return m.at === GATE ? GATE : route(edges, m, (r) => r === GATE);
    for (const step of [1, -1, COLS, -COLS]) { let r = m.at; while (AROUND[r].includes(r + step) && edges[between(r, r + step)] !== SHUT) { r += step; if (r === fire) m.spotted = true; } }
    if (m.spotted || seen) return route(edges, m, (r) => r === fire);
    const fresh = AROUND[m.at].filter((n) => !m.been.has(n) && passable(edges, m.at, n));
    if (fresh.length) { const w = fresh.map((n) => (n - m.at === m.at - m.from ? 2 : 1)); let v = dice(m) * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (v -= w[k]) > 0) k++; return fresh[k]; }
    // nothing new here: go back to the nearest way not taken
    const next = route(edges, m, (r) => !m.been.has(r)); return next;
  }
  function walk(m, next) { m.steps++; if (m.been.has(next)) m.twice++; m.been.add(next); m.from = m.at; m.at = next; }
  // Sends walkers through without drawing them.
  const CROWD = 60;
  function survey(edges, fire, seen) {
    const sum = { there: 0, back: 0, twice: 0, lost: 0, rooms: new Array(COLS * ROWS).fill(0), n: 0 };
    for (let k = 0; k < CROWD; k++) {
      const m = newMind(k + 500); let there = 0, lost = false;
      for (;;) { const next = decide(edges, fire, seen, m); if (m.lit && !there) there = m.steps || 1; if (m.lit && m.at === GATE) break; if (next < 0 || m.steps > 140) { lost = true; break; } walk(m, next); }
      m.been.forEach((r) => sum.rooms[r]++); if (lost) { sum.lost++; continue; }
      sum.n++; sum.there += there; sum.back += m.steps - there; sum.twice += m.twice / m.steps;
    }
    const n = Math.max(1, sum.n); return { there: sum.there / n, back: sum.back / n, twice: sum.twice / n, lost: sum.lost, unused: sum.rooms.filter((v) => !v).length, rooms: sum.rooms.map((v) => v / CROWD) };
  }

  // ---------------------------------------------------------------- the same garden in metres
  const SIDE = 3.4, wide = COLS * SIDE, deep = ROWS * SIDE, AREA = [36, 22.5];
  const X = (r) => ((r % COLS) - (COLS - 1) / 2) * SIDE, Z = (r) => (((r / COLS) | 0) - (ROWS - 1) / 2) * SIDE;
  const EX = (e) => (e.x - (COLS - 1) / 2) * SIDE, EZ = (e) => (e.y - (ROWS - 1) / 2) * SIDE;
  const PEOPLE = 14, SPEED = 4.4, STRIDE = 0.40, COATS = ['#c8473a', '#3f7fa8', '#d9a13b', '#5b8f5a', '#8a5aa0', '#d9784a', '#3f9a94'], FIRE_AT = [0.62, -0.62];
  const LEDGE = (s) => (s < -1.25 ? 0 : s < 0.95 ? 1.12 * clamp((s + 1.25) / 1.7, 0, 1) : s < 1.5 ? 1.12 * (1 - ((s - 0.95) / 0.55) ** 2) : 0);

  // ---------------------------------------------------------------- shaders
  const FIELD = `${NOISE} uniform float uTime; uniform sampler2D uWarm, uSolid, uTracks; vec2 field(vec2 p) { return vec2(p.x / ${AREA[0].toFixed(1)} + 0.5, 0.5 - p.y / ${AREA[1].toFixed(1)}); }`;
  const SUN = 'normalize(vec3(-0.62, 0.50, -0.60))';
  const SKY = `
    const vec3 MOON = vec3(0.52, 0.66, 1.0) * 0.62; vec3 above(float up) { return mix(vec3(0.030, 0.045, 0.085), vec3(0.085, 0.135, 0.265), up * 0.5 + 0.5); }
    vec3 mist(vec3 c, vec3 p) { float far = smoothstep(9.0, 26.0, length(p * vec3(0.72, 0.0, 1.0) - vec3(0.0, 0.0, 1.0))); return mix(c, vec3(0.075, 0.115, 0.205), far * 0.92); }`;
  const SURFACE = `${FIELD} ${BUMP} ${SHADOW} ${SKY}
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint, face = N; float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), thin = 0.0, own = 0.0;
      if (kind == 5.0) { float s = cloudy(vOwn.xz * 3.0 + vOwn.y * 4.0 + vAt.x); base *= 0.6 + 0.8 * s; N = bump(vAt, N, s * 0.05, 1.0); }
      else if (kind == 3.0) { base *= 0.7 + 0.6 * noise(vAt.xz * 3.0 + vAt.y * 5.0); thin = 0.35; float frost = smoothstep(0.15, 0.85, face.y + 0.5 * noise(vAt.xz * 7.0 + vAt.y * 9.0) - 0.25); base = mix(base, vec3(0.72, 0.79, 0.88), frost * 0.55); }
      else if (kind == 9.0) { base = vec3(0.80, 0.86, 0.94); N = bump(vAt, N, noise(vAt.xz * 5.0) * 0.03, 1.0); thin = 0.3; }
      else if (kind == 10.0) base = vTint; else if (kind == 2.0) own = 1.0;
      float lit = sunlit(vAt, face); vec3 light = above(N.y) * ao * ao * 1.25 + MOON * lit * max((dot(N, ${SUN}) + thin) / (1.0 + thin), 0.0);
      vec2 out1 = vAt.xz + face.xz * 0.42; vec3 warm = texture2D(uWarm, field(out1)).rgb * 0.7 + texture2D(uWarm, field(vAt.xz + face.xz * 0.8)).rgb * 0.3; warm *= exp(-max(vAt.y - 0.9, 0.0) * 0.55) * (0.45 + 0.55 * ao) * (face.y > 0.7 ? 0.55 : 1.0);
      vec3 c = base * (light + warm); c += pow(1.0 - max(dot(N, V), 0.0), 3.0) * above(1.0) * 0.5 * ao;
      if (own > 0.5) c = vPaint * vec3(3.6, 2.5, 1.7) * vTint.x + base * light;
      gl_FragColor = vec4(mist(c, vAt), 1.0);
    }`;
  const GROUND = `${FIELD} ${BUMP} ${SHADOW} ${SKY} varying vec3 vAt; uniform vec2 uGrain;
    // R: how deep, G: how often trodden, B: how much of that by people who had been there before
    float high(vec2 p, vec3 t) { return 0.05 * cloudy(p * 0.55) + 0.012 * noise(p * 6.0) - 0.085 * (1.0 - exp(-t.r * 1.6)) - 0.055 * (1.0 - exp(-t.g * 0.55)); }
    void main() {
      vec2 p = vAt.xz, at = field(p), e = uGrain; vec3 t = texture2D(uTracks, at).rgb, tx = texture2D(uTracks, at + vec2(e.x, 0.0)).rgb, tz = texture2D(uTracks, at - vec2(0.0, e.y)).rgb;
      vec2 step1 = e * vec2(${AREA[0].toFixed(1)}, ${AREA[1].toFixed(1)}); float h = high(p, t); vec3 N = normalize(vec3((h - high(p + vec2(step1.x, 0.0), tx)) / step1.x, 1.0, (h - high(p + vec2(0.0, step1.y), tz)) / step1.y));
      float often = 1.0 - exp(-t.g * 0.30), again = clamp(t.b / max(t.g, 0.02), 0.0, 1.0) * smoothstep(0.05, 0.6, t.g);
      vec3 base = mix(vec3(0.80, 0.86, 0.94), vec3(0.50, 0.55, 0.63), often * 0.75); base = mix(base, vec3(0.93, 0.33, 0.50), again * 0.62);
      float near1 = 0.0; for (int k = 0; k < 4; k++) near1 += texture2D(uSolid, field(p + vec2(k < 2 ? -0.42 : 0.42, k == 0 || k == 2 ? -0.42 : 0.42))).r; float ao = 1.0 - 0.42 * near1 * 0.25;
      vec2 q = vec2(0.9, 0.0); vec3 w = texture2D(uWarm, at).rgb; float gx = texture2D(uWarm, field(p + q.xy)).r - texture2D(uWarm, field(p - q.xy)).r, gz = texture2D(uWarm, field(p + q.yx)).r - texture2D(uWarm, field(p - q.yx)).r; vec2 to = vec2(gx, gz); to /= length(to) + 0.12;
      float lit = sunlit(vAt, vec3(0.0, 1.0, 0.0)); vec3 light = above(N.y) * ao * 1.25 + MOON * lit * max(dot(N, ${SUN}), 0.0) + w * max(0.62 + 1.25 * dot(N.xz, to), 0.05);
      vec3 c = base * light; vec3 V = normalize(cameraPosition - vAt); vec2 cell = floor(p * 26.0); float glint = step(0.992, hash(cell)) * pow(max(sin(dot(V.xz, vec2(41.0, 67.0)) * 3.0 + hash(cell + 3.0) * 6.28 + uTime * 0.6), 0.0), 12.0); c += glint * (MOON * lit * 0.8 + w * 1.6) * (1.0 - often);
      gl_FragColor = vec4(mist(c, vAt), 1.0);
    }`;
  // Quads that lie on the field. A row of the matrix holds what a quad needs to know.
  const ON_FIELD = `varying vec2 vQ; varying vec4 vA, vB; varying vec2 vP; void main() { vec4 a = instanceMatrix[0], b = instanceMatrix[1], c = instanceMatrix[2]; vA = b; vB = c; vQ = position.xy; vec2 d = position.xy * a.xy; vec2 dir = instanceMatrix[3].xy; vP = a.zw + vec2(d.x * dir.y + d.y * dir.x, -d.x * dir.x + d.y * dir.y); gl_Position = vec4(vP.x / ${(AREA[0] / 2).toFixed(2)}, -vP.y / ${(AREA[1] / 2).toFixed(3)}, 0.0, 1.0); }`;
  const STAMP = `varying vec2 vQ; varying vec4 vA, vB; varying vec2 vP; void main() { float foot = max(smoothstep(0.34, 0.20, length((vQ - vec2(0.0, 0.14)) * vec2(1.0, 0.72))), smoothstep(0.26, 0.14, length(vQ + vec2(0.0, 0.36)))), wide = exp(-dot(vQ, vQ) * 3.2) - 0.04; gl_FragColor = vec4(foot, max(wide, 0.0) * vA.x, max(wide, 0.0) * vA.x * vA.y, 0.0); }`;
  const SOLID = 'varying vec2 vQ; varying vec4 vA, vB; varying vec2 vP; void main() { gl_FragColor = vec4(vA.x, 0.0, 0.0, 1.0); }';
  const GLOW = `${FIELD} varying vec2 vQ; varying vec4 vA, vB; varying vec2 vP; void main() { vec2 to = vB.xy - vP; float d = length(to), left = 1.0; if (d > vA.w) discard;
      for (float k = 0.5; k < 18.0; k++) { float v = k / 18.0; left *= 1.0 - 0.62 * texture2D(uSolid, field(vP + to * v)).r * smoothstep(0.35, 0.8, v * d + 0.1) * min(1.0, d * 0.35); }
      float edge = 1.0 - d / vA.w; gl_FragColor = vec4(vA.rgb * left * edge * edge / (0.35 + d * d * 0.32), 0.0); }`;
  const FLAKE_VERTEX = `${FIELD} varying vec2 vQ; varying vec3 vC; uniform float uStorm; void main() { vec3 s = instanceMatrix[3].xyz, box = vec3(30.0, 9.0, 20.0), p = s * box + vec3(uTime * 0.5, -uTime * (0.9 + 0.5 * s.x), uTime * 0.12) + 0.25 * sin(uTime * 0.9 + s.zxy * 50.0); p = mod(p, box) + vec3(-15.0, 0.0, -9.0); vQ = position.xy;
      vC = (vec3(0.30, 0.40, 0.62) * 0.8 + texture2D(uWarm, field(p.xz)).rgb * exp(-p.y * 0.35) * 1.1) * step(s.y, uStorm); vec4 q = viewMatrix * vec4(p, 1.0); q.xy += position.xy * (0.030 + 0.030 * s.z) * step(s.y, uStorm); gl_Position = projectionMatrix * q; }`;
  const FLAKE = 'varying vec2 vQ; varying vec3 vC; void main() { float a = smoothstep(1.0, 0.1, length(vQ)) * 0.75; gl_FragColor = vec4(vC * a, a * 0.35); }';
  const FLAME_VERTEX = 'varying vec2 vQ; uniform vec3 uFire; uniform vec2 uTall; void main() { vQ = position.xy; vec4 q = viewMatrix * vec4(uFire + vec3(0.0, uTall.y * 0.5 + 0.35, 0.0), 1.0); q.xy += position.xy * uTall * 0.5; q.z += 0.5; gl_Position = projectionMatrix * q; }';
  const FLAME = `${NOISE} varying vec2 vQ; uniform float uTime; void main() { float y = vQ.y * 0.5 + 0.5; vec2 p = vec2(vQ.x * 1.5, y * 2.2 - uTime * 1.9); float n = noise(p * 2.0) * 0.6 + noise(p * 4.3 + 7.0) * 0.4, wide = (1.0 - y) * (0.35 + 0.65 * smoothstep(0.0, 0.25, y)), x = abs(vQ.x + (n - 0.5) * 0.9 * y); float a = smoothstep(wide, wide * 0.25, x + 0.30 * n * y) * smoothstep(1.0, 0.55, y + n * 0.25);
      gl_FragColor = vec4(mix(vec3(2.2, 0.42, 0.05), vec3(3.4, 1.9, 0.6), smoothstep(0.35, 0.95, a)) * a * 1.25, 0.0); }`;
  const BEACON = `${NOISE} varying vec2 vQ; uniform float uTime, uSeen; void main() { float y = vQ.y * 0.5 + 0.5, n = noise(vec2(vQ.x * 2.0, y * 5.0 - uTime * 0.7)); float a = exp(-vQ.x * vQ.x * (9.0 - 5.0 * y)) * (1.0 - y) * smoothstep(0.0, 0.1, y) * (0.55 + 0.6 * n); vec2 c = vec2(vQ.x * 9.0, y * 26.0 - uTime * 3.0), i = floor(c); float spark = step(0.90, hash(i)) * smoothstep(0.28, 0.05, length(fract(c) - 0.5)) * exp(-vQ.x * vQ.x * 6.0) * (1.0 - y);
      gl_FragColor = vec4((vec3(1.0, 0.45, 0.14) * a * 0.75 + vec3(3.0, 1.3, 0.4) * spark) * uSeen, 0.0); }`;

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null;
  const camera = new T.PerspectiveCamera(30, W / H, 1, 90), EYE = [-4.6, 30.0, 22.0], LOOK = [-0.25, 0, 0.75];
  function build(art) {
    const small = matchMedia('(pointer: coarse)').matches, film = Levels.studio({ shadow: small ? 1024 : 2048 }), half = (w, h) => new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false });
    const size = small ? [864, 540] : [1440, 900], tracks = half(...size), warm = half(288, 180), solid = half(288, 180);
    const u = { uTime: { value: 0 }, uWind: { value: 0.4 }, uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: film.shadowSize }, uWarm: { value: warm.texture }, uSolid: { value: solid.texture }, uTracks: { value: tracks.texture }, uGrain: { value: new T.Vector2(1.6 / size[0], 1.6 / size[1]) }, uStorm: { value: 0.5 }, uSeen: { value: 0 }, uFire: { value: new T.Vector3() } };
    const scene = new T.Scene(), dummy = new T.Object3D(), white = new T.Color(1, 1, 1), skin = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, uniforms: u, side: T.DoubleSide }), add = (m) => { m.frustumCulled = false; scene.add(m); return m; };
    const place = (m, i, x, y, z, turn = 0, s = 1) => { dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); };
    const some = (part, n) => { const m = add(new T.InstancedMesh(art[part].geo, skin, n)); for (let k = 0; k < n; k++) m.setColorAt(k, white); return m; };
    const many = (part, list) => { const m = some(part, list.length); list.forEach((at, i) => place(m, i, ...at)); return m; };
    const right = wide / 2, front = deep / 2, Q = Math.PI / 2;
    const knots = []; for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) knots.push([(x - COLS / 2) * SIDE, 0, (y - ROWS / 2) * SIDE, U.hash(x, y) * 0.2]);
    many('knot', knots);
    const walls = [], piers = []; for (let x = 0; x < COLS; x++) { walls.push([(x - 3) * SIDE, 0, -front], [(x - 3) * SIDE, 0, front, Math.PI]); } for (let y = 0; y < ROWS; y++) { walls.push([right, 0, (y - 1.5) * SIDE, Q]); if (y !== 1 && y !== 3) walls.push([-right, 0, (y - 1.5) * SIDE, -Q]); }
    for (let x = 0; x <= COLS; x++) piers.push([(x - COLS / 2) * SIDE, 0, -front], [(x - COLS / 2) * SIDE, 0, front]); for (let y = 1; y < ROWS; y++) piers.push([right, 0, (y - 2) * SIDE], [-right, 0, (y - 2) * SIDE]);
    many('wall', walls); many('pier', piers); many('gate', [[-right, 0, Z(GATE), Q]]); many('bower', [[-right, 0, Z(START), Q]]);
    const pines = []; for (let k = 0; k < 90 && pines.length < 34; k++) { const x = (U.hash(k, 3) - 0.5) * 42, z = -front - 1.6 - U.hash(k, 9) * 8, s = 0.75 + 0.6 * U.hash(k, 5); if (pines.every((p) => Math.hypot(p[0] - x, p[2] - z) > 1.7 * s)) pines.push([x, -0.1, z, k, s]); }
    for (let k = 0; k < 14; k++) pines.push([right + 1.7 + U.hash(k, 1) * 5, -0.1, -front + 1 + k * 1.05, k, 0.6 + 0.5 * U.hash(k, 2)]); for (const [x, z, s] of [[-right - 2.6, -front + 0.6, 0.9], [-right - 4.6, -front + 2.0, 1.1], [-right - 5.4, 2.0, 0.8]]) pines.push([x, -0.1, z, x, s]);
    many('pine', pines); many('snowman', [[X(10) + 0.55, 0, Z(10) + 0.45, 0.35 + Math.PI, 0.95]]); many('bench', [[X(5) - 0.1, 0, Z(5) - 0.95, 0], [X(25), 0, Z(25) + 0.95, Math.PI]]); many('urn', [[X(12) + 0.85, 0, Z(12) - 0.85], [X(22) + 0.2, 0, Z(22) + 0.9], [X(2) - 0.9, 0, Z(2) - 0.9]]);
    const n = EDGES.length, hedges = [some('hedgea', n), some('hedgeb', n)], steps = some('steps', n), fire = some('fire', 1), people = some('person', PEOPLE), boots = some('boot', PEOPLE * 2), lamps = some('lamp', PEOPLE), doors = [add(new T.Mesh(art.door.geo, skin)), add(new T.Mesh(art.door.geo, skin))];
    const plane = new T.PlaneGeometry(2, 2), sheet = (fragmentShader, count, more) => { const m = new T.InstancedMesh(plane, new T.ShaderMaterial({ vertexShader: ON_FIELD, fragmentShader, uniforms: u, depthTest: false, depthWrite: false, side: T.DoubleSide, ...more }), count), s = new T.Scene(); m.frustumCulled = false; s.add(m); return { m, s }; };
    const ADD = { transparent: true, blending: 5, blendSrc: 201, blendDst: 201 }, stamps = sheet(STAMP, 1024, ADD), blocks = sheet(SOLID, 160), glows = sheet(GLOW, PEOPLE + 3, ADD);
    const melt = film.pass('uniform float uKeep; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uKeep); }', { uKeep: { value: 1 } }); Object.assign(melt, { transparent: true, blending: 5, blendSrc: 200, blendDst: 204 });
    const ground = add(new T.Mesh(new T.PlaneGeometry(90, 70).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: 'varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: GROUND, uniforms: u })));
    const flakes = add(new T.InstancedMesh(plane, new T.ShaderMaterial({ vertexShader: FLAKE_VERTEX, fragmentShader: FLAKE, uniforms: u, ...OVER }), small ? 350 : 800)); for (let k = 0; k < flakes.count; k++) { dummy.position.set(U.hash(k, 1), U.hash(k, 2), U.hash(k, 3)); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); flakes.setMatrixAt(k, dummy.matrix); } flakes.renderOrder = 6;
    const card = (fragmentShader, tall) => { const m = add(new T.Mesh(plane, new T.ShaderMaterial({ vertexShader: FLAME_VERTEX, fragmentShader, uniforms: { ...u, uTall: { value: new T.Vector2(...tall) } }, ...OVER }))); m.renderOrder = 5; return m; };
    const flame = card(FLAME, [1.5, 2.1]), beacon = card(BEACON, [3.4, 9.5]);
    const sun = new T.OrthographicCamera(-19, 19, 13, -13, 1, 70); sun.position.set(-0.62, 0.50, -0.60).multiplyScalar(36); sun.lookAt(0, 0, 0); sun.updateMatrixWorld(); sun.updateProjectionMatrix(); u.uShadowView.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
    camera.position.set(...EYE); camera.lookAt(...LOOK); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    return { film, u, scene, dummy, place, hedges, steps, fire, people, boots, lamps, doors, tracks, warm, solid, stamps, blocks, glows, melt, ground, flakes, flame, beacon, sun, art, owner: null, color: new T.Color() };
  }
  camera.position.set(...EYE); camera.lookAt(...LOOK); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const screen = (x, y, z) => GL.toScreen([x, y, z], camera, 0, 0, W, H) || [-99, -99];
  // The place in the snow under the mouse.
  function under(mx, my) { const v = new T.Vector3((mx / W) * 2 - 1, 1 - (my / H) * 2, 0.5).unproject(camera).sub(camera.position), k = -(camera.position.y - 0.45) / v.y; return [camera.position.x + v.x * k, camera.position.z + v.z * k]; }
  const roomAt = (x, z) => { const cx = Math.floor(x / SIDE + COLS / 2), cy = Math.floor(z / SIDE + ROWS / 2); return cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS ? -1 : room(cx, cy); };
  function edgeAt(x, z) { let best = -1, least = 1.35; EDGES.forEach((e, k) => { const dx = Math.abs(x - EX(e)), dz = Math.abs(z - EZ(e)), d = e.side ? Math.max(dx, dz * 0.62) : Math.max(dz, dx * 0.62); if (d < least) { least = d; best = k; } }); return best; }

  // ---------------------------------------------------------------- people in the garden
  const doorway = (a, b, lane) => { const e = EDGES[between(a, b)], dx = Math.sign(X(b) - X(a)), dz = Math.sign(Z(b) - Z(a)); return [EX(e) - dz * lane, EZ(e) + dx * lane]; };
  function arrive(S) {
    const k = S.count++, m = newMind(k + 1); S.people.push({ m, x: -wide / 2 - 2.6, z: Z(START) + 0.3 * Math.sin(k * 5), dir: Math.PI / 2, y: 0, lane: 0.22 + 0.5 * U.hash(k, 6), pace: 0.9 + 0.22 * U.hash(k, 7), coat: COATS[k % COATS.length], walked: 0, foot: 1, wait: 0, path: [[-wide / 2 + 0.6, Z(START)]], next: -2, again: false, gone: 0, glow: 0 });
  }
  function think(S, w, P) {
    const m = w.m, was = m.lit; w.next = decide(S.edges, S.fire, P.seen, m); w.stuck = false;
    if (m.lit && !was) { const fx = X(S.fire) + FIRE_AT[0], fz = Z(S.fire) + FIRE_AT[1], d = Math.hypot(w.x - fx, w.z - fz) || 1; w.path = [[fx + ((w.x - fx) / d) * 1.1, fz + ((w.z - fz) / d) * 1.1]]; w.warm = true; }
    if (m.lit && m.at === GATE) { w.path.push([-wide / 2 - 0.2, Z(GATE)], [-wide / 2 - 4.2, Z(GATE) + 0.4]); w.leaving = true; w.next = -2; return; }
    if (w.next < 0) { w.stuck = true; w.path = [[X(m.at) + 0.7 * Math.sin(S.t * 1.3 + w.lane * 9), Z(m.at) + 0.7 * Math.cos(S.t * 0.9 + w.lane * 7)]]; return; }
    if (w.next === m.from && !w.warm) w.path.push([X(m.at) + 0.35 * Math.sin(w.lane * 40), Z(m.at) + 0.35]);
    w.path.push(doorway(m.at, w.next, w.lane));
  }
  function move(S, w, P, dt) {
    if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0 && w.m.lit) w.glow = 1; return; }
    if (w.stuck) { w.lost = (w.lost || 0) + dt; if (w.lost > 5) w.gone += dt; }
    const to = w.path[0]; if (!to) { if (w.leaving) { w.gone = 1; return; } think(S, w, P); return; }
    const dx = to[0] - w.x, dz = to[1] - w.z, d = Math.hypot(dx, dz), want = Math.atan2(dx, dz); let turn = Math.atan2(Math.sin(want - w.dir), Math.cos(want - w.dir)); w.dir += clamp(turn, -11 * dt, 11 * dt);
    const v = SPEED * w.pace * (w.stuck ? 0.35 : 1) * (Math.abs(turn) > 1.2 ? 0.35 : 1) * (w.y > 0.05 ? 0.75 : 1), s = v * dt; w.x += Math.sin(w.dir) * s; w.z += Math.cos(w.dir) * s; w.walked += s;
    // steps lift people on one side and drop them on the other
    w.y = 0; for (const e of [w.next >= 0 ? between(w.m.at, w.next) : -1, w.behind ?? -1]) if (e >= 0 && S.edges[e] >= AHEAD) { const q = EDGES[e], way = S.edges[e] === AHEAD ? 1 : -1; w.y = Math.max(w.y, LEDGE((q.side ? w.x - EX(q) : w.z - EZ(q)) * way)); }
    if (w.walked > STRIDE) { w.walked -= STRIDE; w.foot = -w.foot; if (w.y < 0.03) S.prints.push([w.x + Math.cos(w.dir) * 0.11 * w.foot, w.z - Math.sin(w.dir) * 0.11 * w.foot, w.dir, w.again ? 1 : 0]); }
    if (d < 0.45) {
      w.path.shift();
      if (w.warm && w.path.length === 1) { w.warm = false; w.wait = 0.55; w.dir = Math.atan2(X(S.fire) + FIRE_AT[0] - w.x, Z(S.fire) + FIRE_AT[1] - w.z); return; }
      if (!w.path.length && w.next >= 0) { w.behind = between(w.m.at, w.next); w.again = w.m.been.has(w.next); walk(w.m, w.next); w.next = -2; think(S, w, P); }
    }
  }
  // After a change people look at the way in front of them again.
  function rethink(S, P) { for (const w of S.people) { if (w.m.lit && w.leaving) continue; w.m.spotted = false; w.lost = 0; w.gone = 0; if (w.next === -2 && w.path.length) continue; w.path = []; w.warm = false; if (w.m.lit && !w.glow) w.glow = 1; w.next = -2; } }
  function measure(S, P) { S.lured = P.seen ? survey(S.edges, S.fire, false).there + 2 : 1e9; S.now = survey(S.edges, S.fire, P.seen); S.key = P.seen; S.shown ||= { ...S.now }; }
  function set(S, P, k, to) { S.edges[k] = to; S.flash = { k, t: 0 }; S.fresh = 1.6; rethink(S, P); measure(S, P); }

  function init() {
    const S = { t: 0, edges: firstEdges(), fire: 6, fireAt: [X(6) + FIRE_AT[0], Z(6) + FIRE_AT[1]], people: [], prints: [], count: 0, next: 0, rise: null, tour: { k: 0, t: 0 }, rest: 0, fresh: 0, drag: null, over: -1, hand: null }, P = { seen: false };
    S.rise = S.edges.map((e) => [e === SHUT ? 1 : 0, 0]); S.first = survey(S.edges, S.fire, false); measure(S, P);
    for (let t = 0; t < 58; t += 1 / 30) live(S, 1 / 30, P); S.t = 0; return S;
  }
  function live(S, dt, P) {
    S.t += dt; S.next -= dt; if (S.next <= 0 && S.people.length < PEOPLE) { arrive(S); S.next = 3.1; }
    for (const w of S.people) move(S, w, P, dt); S.people = S.people.filter((w) => w.gone < 1);
  }

  // ---------------------------------------------------------------- what happens by itself, and what you do
  const LOOP = between(5, 6);
  const TOUR = [{ wait: 8 }, { edge: LOOP, to: () => OPEN, wait: 13 }, { edge: LOOP, to: () => BACK, wait: 13 }, { edge: LOOP, to: () => SHUT, wait: 8 }];
  function update(S, dt, P, I) {
    const m = I.mouse; if (S.key !== P.seen) { measure(S, P); rethink(S, P); }
    if (!I.auto) {
      S.rest = 30; S.hand = null; const [x, z] = m.inside ? under(m.x, m.y) : [99, 99];
      if (m.clicked) { S.tour.k = 0; S.tour.t = 0; const d = Math.hypot(x - S.fireAt[0], z - S.fireAt[1]); if (d < 1.25) S.drag = { from: S.fire }; else { const k = edgeAt(x, z); if (k >= 0) { const now = S.edges[k]; set(S, P, k, P.tap === TAPS[0] ? (now === OPEN ? SHUT : OPEN) : now === AHEAD ? BACK : now === BACK ? OPEN : AHEAD); } } }
      if (S.drag) { const r = roomAt(x, z); if (m.down) { S.fireAt = [near(S.fireAt[0], clamp(x, -wide / 2 + 1, wide / 2 - 1), 18, dt), near(S.fireAt[1], clamp(z, -deep / 2 + 1, deep / 2 - 1), 18, dt)]; if (r >= 0 && r !== START && r !== GATE) S.drag.room = r; } else { if (S.drag.room >= 0 && S.drag.room !== S.fire) { S.fire = S.drag.room; S.fresh = 1.6; rethink(S, P); measure(S, P); } S.drag = null; } }
      S.over = S.drag || Math.hypot(x - S.fireAt[0], z - S.fireAt[1]) < 1.25 ? -1 : m.inside ? edgeAt(x, z) : -1;
    } else {
      S.over = -1; S.drag = null; S.rest -= dt;
      if (S.rest <= 0) {
        const c = S.tour, step = TOUR[c.k]; if (!c.t && c.k === 0) { S.edges = firstEdges(); if (S.fire !== 6 || c.again) { S.fire = 6; rethink(S, P); measure(S, P); } c.again = true; }
        c.t += dt; const e = step.edge === undefined ? null : EDGES[step.edge];
        if (e) { const to = screen(EX(e), 0.8, EZ(e)), v = soft(c.t / 1.3); S.hand = c.t < 2.8 ? [lerp(to[0] - 90, to[0], v), lerp(to[1] + 120, to[1], v), clamp(Math.min(c.t * 3, (2.8 - c.t) * 2), 0, 1)] : null; if (c.t > 1.6 && !c.done) { c.done = true; set(S, P, step.edge, step.to()); } }
        if (c.t > step.wait) { c.k = (c.k + 1) % TOUR.length; c.t = 0; c.done = false; if (!c.k) c.t = 0.001; }
      }
    }
    if (!S.drag) S.fireAt = [near(S.fireAt[0], X(S.fire) + FIRE_AT[0], 10, dt), near(S.fireAt[1], Z(S.fire) + FIRE_AT[1], 10, dt)];
    live(S, dt, P); S.rise.forEach((r, k) => { r[0] = near(r[0], S.edges[k] === SHUT ? 1 : 0, 6, dt); r[1] = near(r[1], S.edges[k] >= AHEAD ? 1 : 0, 6, dt); });
    for (const key of ['there', 'back', 'twice']) S.shown[key] = near(S.shown[key], S.now[key], 5, dt); S.fresh = Math.max(0, S.fresh - dt); if (S.flash) S.flash.t += dt; S.melt = (S.melt || 0) + dt;
  }

  // ---------------------------------------------------------------- picture
  const M = new T.Matrix4();
  function pose(G, S, P, owner) {
    const { u, dummy } = G; u.uTime.value = S.t; u.uStorm.value = S.fresh > 0 ? 1 : 0.42; u.uSeen.value = near(u.uSeen.value, P.seen ? 1 : 0, 5, 0.016); u.uFire.value.set(S.fireAt[0], 0, S.fireAt[1]);
    EDGES.forEach((e, k) => {
      const [h, s] = S.rise[k], turn = e.side ? Math.PI / 2 : 0;
      G.hedges.forEach((m, i) => G.place(m, k, EX(e), (k + (k >> 2)) % 2 === i && h > 0.02 ? -1.5 * (1 - h) : -9, EZ(e), turn, 1));
      const way = S.edges[k] === BACK ? 1 : 0; G.place(G.steps, k, EX(e), s > 0.02 ? -1.3 * (1 - s) : -9, EZ(e), (e.side ? 0 : -Math.PI / 2) + way * Math.PI, 1);
    });
    G.hedges.forEach((m) => (m.instanceMatrix.needsUpdate = true)); G.steps.instanceMatrix.needsUpdate = true; G.place(G.fire, 0, S.fireAt[0], S.drag ? 0.25 : 0, S.fireAt[1]); G.fire.instanceMatrix.needsUpdate = true;
    const near1 = S.people.reduce((a, w) => Math.max(a, w.leaving ? soft((4.5 - Math.abs(w.x + wide / 2)) / 2) : 0), 0); S.door = near(S.door || 0, near1, 6, 0.016);
    G.doors.forEach((d, i) => { const s = i ? -1 : 1; d.position.set(-wide / 2, 0, Z(GATE) + 0.86 * s); d.rotation.set(0, (i ? -Math.PI / 2 : Math.PI / 2) + s * 1.35 * S.door, 0); d.scale.set(1, 1, 1); });
    // people
    G.people.count = G.lamps.count = S.people.length; G.boots.count = S.people.length * 2; const J = G.art.boot.joint, L = G.art.lamp.joint, glow = [];
    const light = (x, z, r, g, b, reach) => glow.push([x, z, r, g, b, reach]), f = 1 + 0.10 * Math.sin(S.t * 9) * Math.sin(S.t * 5.3) + 0.05 * Math.sin(S.t * 17);
    light(S.fireAt[0], S.fireAt[1], 6.6 * f, 2.75 * f, 0.72 * f, 10.5); light(-wide / 2 + 0.9, Z(GATE), 1.5, 0.66, 0.20, 5.5);
    S.people.forEach((w, i) => {
      const swing = w.wait > 0 ? 0 : Math.sin(((w.walked / STRIDE) + (w.foot > 0 ? 1 : 0)) * Math.PI), s = clamp(1 - w.gone, 0.001, 1); dummy.position.set(w.x, w.y + 0.045 * Math.abs(swing) - 0.03, w.z); dummy.rotation.set(0.07, w.dir + Math.PI, 0.05 * swing, 'YXZ'); dummy.scale.setScalar(s * 1.28); dummy.updateMatrix(); G.people.setMatrixAt(i, dummy.matrix); G.people.setColorAt(i, G.color.set(w.coat));
      for (const k of [0, 1]) { M.makeRotationX((k ? -1 : 1) * swing * 0.75); M.setPosition(k ? -J[0] : J[0], J[1], J[2]); G.boots.setMatrixAt(i * 2 + k, M.premultiply(dummy.matrix)); }
      M.makeRotationX(0.25 * Math.sin(S.t * 5 + i)); M.setPosition(L[0], L[1], L[2]); G.lamps.setMatrixAt(i, M.premultiply(dummy.matrix)); const on = w.glow ? 1 : 0.03; G.lamps.setColorAt(i, G.color.setRGB(on, on, on));
      const lx = w.x + Math.sin(w.dir) * 0.65, lz = w.z + Math.cos(w.dir) * 0.65; if (w.glow) light(lx, lz, 2.5 * s, 1.12 * s, 0.34 * s, 5.2);
    });
    for (const m of [G.people, G.boots, G.lamps]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // the field: what blocks light, the light, the tracks
    const row = (m, i, sx, sz, x, z, b, c, turn = 0) => { M.set(sx, b[0], c[0], Math.sin(turn), sz, b[1], c[1], Math.cos(turn), x, b[2], 0, 0, z, b[3], 0, 0); m.setMatrixAt(i, M); };
    let n = 0; const B = G.blocks.m, wall = (x, z, sx, sz, v = 1) => row(B, n++, sx, sz, x, z, [v, 0, 0, 0], [0, 0]);
    EDGES.forEach((e, k) => { const v = Math.max(S.rise[k][0], S.rise[k][1] * 0.6); if (v > 0.02) wall(EX(e), EZ(e), e.side ? 0.36 : 1.45, e.side ? 1.45 : 0.36, v); });
    for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) wall((x - COLS / 2) * SIDE, (y - ROWS / 2) * SIDE, 0.44, 0.44);
    for (const s of [-1, 1]) wall(0, (s * deep) / 2, wide / 2 + 0.3, 0.3); wall(wide / 2, 0, 0.3, deep / 2); wall(-wide / 2, Z(0), 0.3, 1.7); wall(-wide / 2, Z(14), 0.3, 1.7); B.count = n; B.instanceMatrix.needsUpdate = true;
    glow.forEach(([x, z, r, g, b, reach], i) => row(G.glows.m, i, reach, reach, x, z, [r, g, b, reach], [x, z])); G.glows.m.count = glow.length; G.glows.m.instanceMatrix.needsUpdate = true;
    const r = GL.get(), auto = r.autoClear, flat = camera; r.setClearColor(0x000000, 1); r.autoClear = true;
    r.setRenderTarget(G.solid); r.render(G.blocks.s, flat); r.setRenderTarget(G.warm); r.render(G.glows.s, flat); r.autoClear = false; r.setRenderTarget(G.tracks);
    if (G.owner !== owner) { r.clear(); G.owner = owner; S.prints = [...(S.all || []), ...S.prints]; S.all = []; }
    if (S.melt > 0.4 || S.fresh > 0) { G.melt.uniforms.uKeep.value = Math.exp(-(S.melt || 0) / (S.fresh > 0 ? 1.1 : 42)); S.melt = 0; G.film.draw(r, G.melt, G.tracks); }
    while (S.prints.length) { const some = S.prints.splice(0, 1024); (S.all ||= []).push(...some); some.forEach(([x, z, dir, again], i) => row(G.stamps.m, i, 0.24, 0.30, x, z, [0.30, again, 0, 0], [0, 0], dir)); G.stamps.m.count = some.length; G.stamps.m.instanceMatrix.needsUpdate = true; r.render(G.stamps.s, flat); }
    if (S.all?.length > 5000) S.all.splice(0, S.all.length - 5000); r.autoClear = auto;
  }
  const art = () => Levels.load('garden');
  function render(ctx, G) {
    G.film.shoot(ctx, G.scene, camera, 0, 0, W, H, { glow: 0.6, cut: 0.95, light: 0.95, edge: 0.7, before(r, dark) {
      const hide = [G.ground, G.flakes, G.flame, G.beacon]; hide.forEach((m) => (m.visible = false)); G.u.uShadow.value = null; r.setRenderTarget(dark); r.render(G.scene, G.sun); hide.forEach((m) => (m.visible = true)); G.u.uShadow.value = dark.depthTexture;
    } });
  }
  function outline(ctx, k, color, alpha) { const e = EDGES[k], a = e.side ? 0.42 : 1.3, b = e.side ? 1.3 : 0.42, h = 1.25 * S0(k); ctx.beginPath(); [[-a, -b], [a, -b], [a, b], [-a, b]].forEach(([x, z], i) => { const p = screen(EX(e) + x, h, EZ(e) + z); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }); ctx.closePath(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill(); ctx.globalAlpha = Math.min(1, alpha * 2.4); ctx.lineWidth = 2; ctx.strokeStyle = color; ctx.stroke(); ctx.globalAlpha = 1; }
  let S0 = () => 0;
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = '#0c1424'; ctx.fillRect(0, 0, w, h); const set1 = art();
    if (!set1 || !GL.ok()) { U.text(ctx, GL.ok() ? 'It is still snowing' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    stage ||= build(set1); pose(stage, S, P, S); render(ctx, stage); S0 = (k) => Math.max(S.rise[k][0], S.rise[k][1]);
    if (S.over >= 0) outline(ctx, S.over, C.ink, 0.22); if (S.flash && S.flash.t < 0.9) outline(ctx, S.flash.k, C.yellow, 0.35 * (1 - S.flash.t / 0.9));
    for (const w1 of S.people) if (w1.stuck) { const [x, y] = screen(w1.x, 1.9, w1.z); pill(ctx, 'no way on', x, y - 22, C.bad, { align: 'center', dot: false, size: 14 }); }
    const [sx, sy] = screen(-wide / 2 - 0.4, 3.0, Z(START)), [gx, gy] = screen(-wide / 2, 4.4, Z(GATE)); pill(ctx, 'way in', sx - 6, sy - 26, C.ink, { align: 'center', dot: false, size: 14 }); pill(ctx, 'gate', gx, gy - 26, C.ink, { align: 'center', dot: false, size: 14 });
    // how far people walk, before your change and now
    const n = S.now, all = S.shown.there + S.shown.back, first = S.first.there + S.first.back, scale = 166 / Math.max(first, all, 1), x0 = W - 12 - 240, y0 = H - 12 - 74;
    ctx.beginPath(); ctx.roundRect(x0, y0, 240, 74, 12); ctx.fillStyle = '#101112d9'; ctx.fill();
    const bar = (y, name, a, b, t) => { U.text(ctx, name, x0 + 12, y + 10, C.ink, 13); const bx = x0 + 60; ctx.fillStyle = C.blue; ctx.fillRect(bx, y, a * scale, 9); ctx.fillStyle = C.yellow; ctx.fillRect(bx + a * scale + 1, y, Math.max(0, b * scale - 1), 9); ctx.fillStyle = C.bad; ctx.fillRect(bx, y + 11, (a + b) * t * scale, 4); };
    bar(y0 + 12, 'before', S.first.there, S.first.back, S.first.twice); bar(y0 + 34, 'now', S.shown.there, S.shown.back, S.shown.twice);
    let kx = x0 + 12; for (const [name, color] of [['to the fire', C.blue], ['to the gate', C.yellow], ['seen before', C.bad]]) { ctx.fillStyle = color; ctx.fillRect(kx, y0 + 60, 7, 7); U.text(ctx, name, kx + 10, y0 + 67, C.ink, 11); kx += 18 + ctx.measureText(name).width; }
    const twice = Math.round(S.shown.twice * 100), lost = n.lost > 0, good = !lost && n.there + n.back < first * 0.85 && n.twice < 0.30; pill(ctx, lost ? `${Math.round((n.lost / CROWD) * 100)}% never get out` : `${Math.round(all)} rooms to cross, ${twice}% seen before`, 12, 12, lost ? C.bad : good ? C.good : C.yellow, { size: 15 });
    if (S.hand) { ctx.globalAlpha = S.hand[2]; U.pointer(ctx, S.hand[0], S.hand[1]); ctx.globalAlpha = 1; }
    U.captions = [{ color: lost ? C.bad : good ? C.good : C.yellow, caption: lost ? 'Some people cannot get out. Leave them a way to the fire, and from there a way to the gate.' : good ? `The walk is ${Math.round((1 - (n.there + n.back) / first) * 100)}% shorter than in the first garden, and fewer rooms are crossed twice.` : n.there > S.lured ? 'Now that people see the fire, they walk straight at it and end up behind hedges. A goal you can see needs a way there that you can see too.' : `Pink tracks are second visits. Of all the rooms people cross, ${Math.round(n.twice * 100)}% are rooms they have been in before.` }];
  }

  const TAPS = ['opens or closes a hedge', 'builds one-way steps'];
  define('level-flow', {
    h: H, fidelity: 'playable', play: { controls: 'tap a hedge, or drag the fire', tap: 'Tap' },
    params: [{ k: 'tap', label: 'A tap', type: 'select', options: TAPS, v: TAPS[0] }, { k: 'seen', label: 'The fire can be seen over the hedges', type: 'bool', v: false }],
    hint: 'People come in on the left, look for the fire, light their lantern and carry it out through the gate. They know only what they have seen. Every step stays in the snow, and turns pink where someone crosses a room again. Tap the hedge beside the fire and watch the way back get short. Then let a tap build one-way steps: people can go up and jump down, but not climb back. Open more hedges, or drag the fire into another room, and see where the tracks go.',
    modelNote: 'The numbers are averages of 60 made-up walkers sent through your garden at once. The ones you see think in the same way: they prefer a room they have not been in, remember every hedge, and go to the fire once they see it. Real players forget, look around and get bored. That is why designers watch real people play the blockout.',
    init, update, draw,
  });
})();
