// needs: glow
// Hardware limits as creative catalysts: a jungle path on a machine that can draw 800 polygons. Bend the path, pull in the fog, and each repair turns it into another game.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, W, clamp } = U;
  const { T } = GL;
  const { light, DOT } = Glow || {};

  const VIEW = 372, MAP = 118, H = VIEW + MAP + 70, LOOP = 120, FAR = 110, SEG = 4, SEGS = LOOP / SEG, HALF = 4.2, WALL = 5.4, BENDS = 6, GAP = LOOP / BENDS, TAU = Math.PI * 2, SWING = 8.5, LIMIT = 800, NEAREST = 16;
  const ease = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const wrap = (v, n) => ((v % n) + n) % n, comma = (n) => Math.round(n).toLocaleString('en-US');

  // ---------------------------------------------------------------- the path, and what can be seen from one spot of it
  const middle = (bends, s) => { const v = wrap(s, LOOP) / GAP - 0.5, i = Math.floor(v); return bends[wrap(i, BENDS)] + (bends[wrap(i + 1, BENDS)] - bends[wrap(i, BENDS)]) * ease(v - i); };
  function eyeOf(bends, at) { const s = at - 5.6, x = middle(bends, s), tx = middle(bends, at + 6), ty = 11.6, len = Math.hypot(tx - x, ty); return { s, x, y: 3.3, tx, sin: (tx - x) / len, cos: ty / len }; }
  // A straight line from the eye: cut by a cliff wherever it leaves the path below the edge of the cliff.
  function hidden(bends, eye, x, y, s) {
    const far = s - eye.s, n = Math.ceil(far / 2);
    for (let k = 1; k < n; k++) { const v = k / n; if (eye.y + (y - eye.y) * v < WALL && Math.abs(eye.x + (x - eye.x) * v - middle(bends, eye.s + far * v)) > HALF + 0.9) return true; }
    return false;
  }
  function framed(eye, x, s, room) { const dx = x - eye.x, dz = s - eye.s, depth = dx * eye.sin + dz * eye.cos, side = dx * eye.cos - dz * eye.sin; return depth > -room && Math.abs(side) < depth * 0.98 + room * 1.6; }

  // Everything that stands along the path. side runs from -1 to 1 across it, and beyond that on top of the cliffs.
  const PLANTS = 8, KINDS = ['palm', 'mushroom', 'fern', 'cactus', 'flower', 'bush', 'reed', 'pine'];
  const ITEMS = (() => {
    const list = [], random = U.rng(21), add = (kind, s, side, size, more = {}) => list.push({ kind, s, side, size, turn: random() * TAU, id: list.length, ...more });
    for (let k = 0; k < 36; k++) add('plant', k * LOOP / 36 + random() * 1.6, (k % 2 ? 1 : -1) * (0.76 + random() * 0.14), 0.75 + random() * 0.55, { plant: Math.floor(random() * PLANTS), tint: random() });
    for (let k = 0; k < 18; k++) add('plant', k * LOOP / 18 + random() * 3, (k % 2 ? 1 : -1) * (1.32 + random() * 0.15), 1.2 + random() * 0.8, { plant: [0, 7, 5, 0][k % 4], tint: random(), up: WALL + 0.3 });
    for (let k = 0; k < 12; k++) add('rock', k * 10 + 3 + random() * 4, (random() < 0.5 ? -1 : 1) * (0.62 + random() * 0.1), 0.5 + random() * 0.5);
    for (let k = 0; k < 10; k++) add('foe', k * 12 + 8, 0, 1, { rare: k % 4 !== 0, phase: random() * TAU });
    for (let k = 0; k < 16; k++) { const group = Math.floor(k / 4); add('crate', group * 30 + 17 + (k % 2) * 1.3, [-0.3, 0.25, 0.1, -0.15][group] + (k % 4 > 1 ? 0.16 : -0.12), 1, { turn: (random() - 0.5) * 0.5 }); }
    add('gate', 113, 0, 1);
    return list;
  })();
  // Walks the view once: what the machine draws, what a player could see of it, and what that costs.
  function survey(S, cost) {
    const eye = eyeOf(S.bends, S.at), out = { eye, items: [], ground: [], drawn: cost.fox, waste: 0, foes: 0, sight: 0, saved: 0 }, first = Math.floor(eye.s / SEG);
    const judge = (x, y, s, room, price) => { if (!framed(eye, x, s, room) || s - eye.s > FAR) return null; const away = Math.hypot(x - eye.x, s - eye.s), blind = away > S.fog + 1 || hidden(S.bends, eye, x, y, s); if (blind && S.skip) { out.saved += price; return { blind, drawn: false }; } out.drawn += price; if (blind) out.waste += price; return { blind, drawn: true }; };
    for (let k = first; k < first + FAR / SEG + 1; k++) for (const side of [-1, 0, 1]) { const s = (k + 0.5) * SEG, x = middle(S.bends, s) + side * HALF, v = s < eye.s + SEG * 1.5 ? (s > eye.s - SEG ? (out.drawn += cost.ground, { blind: false, drawn: true }) : null) : judge(x, side ? WALL - 0.4 : 0.2, s, SEG, cost.ground); if (v) { if (v.drawn) out.ground.push(k, side); if (!side && !v.blind) out.sight = Math.max(out.sight, s - S.at); } }
    for (const item of ITEMS) {
      if (item.kind === 'crate' ? !S.crates : item.kind === 'foe' && S.crates && item.rare) continue;
      let s = item.s; while (s < eye.s - 1) s += LOOP; if (s - eye.s > FAR) continue;
      if (item.kind === 'crate' && S.broken.get(item.id) > S.at - 12) continue;
      const lane = item.kind === 'foe' ? Math.sin(S.time * 1.3 + item.phase) * 0.42 : item.side, x = middle(S.bends, s) + lane * HALF, price = cost[item.kind === 'plant' ? (S.reuse ? 'palm' : KINDS[item.plant]) : item.kind], v = judge(x, (item.up || 0) + 1.2 * item.size, s, 1.6, price); if (!v) continue;
      out.items.push({ item, x, s, ...v }); if (item.kind === 'foe' && v.drawn) out.foes += price;
    }
    return out;
  }
  const speedOf = (drawn) => (drawn <= LIMIT ? 60 : 30 * LIMIT / drawn);

  // ---------------------------------------------------------------- shapes, with as few faces as they can stand
  const SHAPES = Glow && T && (() => {
    const L = (h, p) => light(h, p), make = (f) => { const s = new Glow.Solid(); f(s); return s; };
    const leaf = (s, a, reach, rise, fall, wide, tint, base = [0, 0, 0]) => { const c = Math.cos(a), q = Math.sin(a), p = (r, y, w) => [base[0] + c * r - q * w, base[1] + y, base[2] + q * r + c * w]; s.middle = [base[0], base[1] - 9, base[2]]; s.face([p(0, 0, 0), p(reach * 0.5, rise, wide), p(reach, rise - fall, 0)], tint); s.face([p(0, 0, 0), p(reach * 0.5, rise, -wide), p(reach, rise - fall, 0)], tint.map((v) => v * 0.72)); s.middle = [0, 0, 0]; };
    const cone = (s, y, h, r, n, tint, x = 0, z = 0) => s.turned([[r, y], [0.0, y + h]], n, tint, { x, z, smooth: false });
    return {
      palm: make((s) => { s.turned([[0.15, 0], [0.09, 1.7]], 3, L('#a8683c'), { smooth: false }); for (let k = 0; k < 6; k++) leaf(s, k * TAU / 6 + 0.2, 1.25, 0.42, 0.75, 0.3, k % 2 ? L('#4cc04a') : L('#2f9f55'), [0, 1.65, 0]); }),
      mushroom: make((s) => { s.turned([[0.2, 0], [0.14, 0.8]], 4, L('#f2dfc0'), { smooth: false }); s.turned([[0.72, 0.72], [0.45, 1.15], [0, 1.32]], 6, [L('#e2503e'), L('#ff8a5a')], { smooth: false }); }),
      fern: make((s) => { for (let k = 0; k < 9; k++) leaf(s, k * TAU / 9, 1.0, 0.85, 0.35, 0.16, k % 2 ? L('#7ed047') : L('#4aa84a')); }),
      cactus: make((s) => { s.turned([[0.26, 0], [0.3, 1.1], [0, 1.5]], 5, L('#2f9a7a'), { smooth: false }); s.turned([[0.13, 0.6], [0.13, 1.1]], 3, L('#48b890'), { x: 0.42, smooth: false }); }),
      flower: make((s) => { s.turned([[0.07, 0], [0.05, 1.1]], 3, L('#4aa84a'), { smooth: false }); for (let k = 0; k < 6; k++) leaf(s, k * TAU / 6, 0.62, 0.3, 0.12, 0.26, k % 2 ? L('#ff6fae') : L('#ffa0c8'), [0, 1.1, 0]); }),
      bush: make((s) => { s.turned([[0.55, 0], [0.78, 0.45], [0, 1.05]], 7, [L('#2c8f5c'), L('#54b84e')], { smooth: false }); }),
      reed: make((s) => { for (let k = 0; k < 4; k++) { const a = k * 1.9; s.turned([[0.07, 0], [0.05, 1.2 + k * 0.25]], 3, k % 2 ? L('#c6d24a') : L('#8cb83e'), { x: Math.cos(a) * 0.28, z: Math.sin(a) * 0.28, smooth: false }); } }),
      pine: make((s) => { s.turned([[0.13, 0], [0.11, 0.6]], 3, L('#8a5638'), { smooth: false }); cone(s, 0.5, 1.0, 0.8, 6, L('#1f7f63')); cone(s, 1.15, 1.0, 0.55, 6, L('#33a070')); }),
      rock: make((s) => { s.turned([[0.8, -0.1], [0.62, 0.5], [0, 0.85]], 5, [L('#8d6f86'), L('#b592a0')], { smooth: false }); }),
      foe: make((s) => { s.turned([[0.62, 0.12], [0.72, 0.45], [0.42, 0.86], [0, 1.0]], 7, [L('#a63a8c'), L('#d65a9a'), L('#f08ab0')], { smooth: false }); for (const q of [-1, 1]) { s.box(q * 0.86, 0.42, 0.42, 0.36, 0.34, 0.5, L('#ffb14a'), { bevel: 0 }); s.box(q * 0.24, 1.05, 0.38, 0.17, 0.3, 0.17, L('#fff4dc'), { bevel: 0, glow: 0.3 }); } }),
      crate: make((s) => { s.box(0, 0.5, 0, 1, 1, 1, L('#c98544'), { bevel: 0, roof: L('#e5a860') }); for (const q of [-1, 1]) s.face([[q * 0.42 - 0.07, 0.1, 0.51], [q * 0.42 + 0.07, 0.1, 0.51], [-q * 0.42 + 0.07, 0.9, 0.51], [-q * 0.42 - 0.07, 0.9, 0.51]], L('#6e3d1c')); }),
      gate: make((s) => { for (const q of [-1, 1]) { s.box(q * 3.1, 2.6, 0, 1.3, 5.2, 1.4, L('#b9a184'), { bevel: 0 }); s.box(q * 3.1, 5.5, 0, 1.7, 0.6, 1.8, L('#7fae52'), { bevel: 0 }); } s.box(0, 5.4, 0, 5.0, 1.1, 1.2, L('#cdb596'), { bevel: 0 }); s.box(0, 6.5, 0, 1.5, 1.3, 1.0, L('#ffc65a'), { bevel: 0, glow: 0.7 }); }),
      fox: make((s) => { s.turned([[0.24, 0.48], [0.31, 0.7], [0.2, 1.1]], 6, L('#ee7430'), { smooth: false }); s.turned([[0.27, 1.0], [0.3, 1.14]], 6, L('#e03a4a'), { smooth: false }); s.turned([[0.2, 1.12], [0.40, 1.32], [0.34, 1.58], [0, 1.72]], 6, [L('#fff0d8'), L('#ee7430'), L('#f58c44')], { smooth: false }); s.middle = [0, 1.4, 0]; for (const q of [-1, 1]) { s.face([[q * 0.36, 1.5, 0], [q * 0.12, 1.66, 0], [q * 0.32, 2.05, 0.02]], L('#ee7430')); s.face([[q * 0.36, 1.5, 0.05], [q * 0.12, 1.66, 0.05], [q * 0.32, 2.05, 0.02]], L('#5a2a34')); } s.middle = [0, 0, 0]; }),
      tail: make((s) => { s.data.position.length = 0; const ring = [[0, 0.05], [0.24, 0.45], [0.16, 0.85], [0, 1.15]]; s.turned(ring, 5, [L('#ee7430'), L('#ee7430'), L('#fff4e0')], { smooth: false }); }),
      leg: make((s) => { s.box(0, -0.24, 0, 0.17, 0.5, 0.2, L('#5a2a34'), { bevel: 0 }); }),
    };
  })();
  const COST = SHAPES ? Object.fromEntries(Object.entries(SHAPES).map(([k, s]) => [k, s.data.position.length / 9])) : {}; COST.ground = 6; COST.fox = (COST.fox || 0) + (COST.tail || 0) + 4 * (COST.leg || 0);

  // ---------------------------------------------------------------- stage: a small picture, as an old console drew it
  const PW = 426, PH = Math.round(PW * VIEW / W);
  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ samples: 0, levels: 4, grade: 'float bayer(vec2 p) { vec2 a = mod(floor(p), 2.0), b = mod(floor(p / 2.0), 2.0); float m = mod(a.x * 2.0 + a.y * 3.0, 4.0) * 4.0 + mod(b.x * 2.0 + b.y * 3.0, 4.0); return m / 16.0 - 0.47; } vec3 grade(vec3 c, vec2 at) { vec3 q = pow(c, vec3(0.4545)); return pow(max(floor(q * 34.0 + bayer(gl_FragCoord.xy) + 0.5) / 34.0, 0.0), vec3(2.2)); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(56, W / VIEW, 0.3, 160), v3 = (...a) => ({ value: new T.Vector3(...a) });
    const uniforms = { uSnap: { value: new T.Vector2(PW / 2, PH / 2) }, uSun: v3(0.42, 0.62, 0.66), uSunC: v3(), uSky: v3(), uEarth: v3(), uFogC: v3(), uFog: { value: 110 }, uLamp: v3(), uLampP: { value: 0 }, uMist: { value: 0 }, uPan: { value: 0 }, uTime: { value: 0 } };
    const names = 'uniform vec3 uSun, uSunC, uSky, uEarth, uFogC, uLamp; uniform vec2 uSnap; uniform float uFog, uLampP;';
    const material = new T.ShaderMaterial({ vertexColors: true, side: T.DoubleSide, uniforms, vertexShader: `${names} attribute float glow; varying vec3 vC; varying float vF;
      void main() {
        mat4 m = modelMatrix; vec3 tint = color;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          tint *= instanceColor;
        #endif
        vec4 w = m * vec4(position, 1.0); vec3 n = normalize(mat3(m) * normal), d = uLamp - w.xyz;
        vec3 lit = mix(uEarth, uSky, n.y * 0.5 + 0.5) + uSunC * max(dot(n, uSun), 0.0) + vec3(1.0, 0.56, 0.22) * uLampP * (0.35 + 0.65 * max(dot(n, normalize(d)), 0.0)) / (1.0 + dot(d, d) * 0.10);
        vec4 v = viewMatrix * w; vC = tint * (lit + glow); vF = smoothstep(uFog * 0.16, uFog, length(v.xyz)); gl_Position = projectionMatrix * v;
        if (gl_Position.w > 0.5) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + 0.5) / uSnap * gl_Position.w;
      }`, fragmentShader: `${names} varying vec3 vC; varying float vF; void main() { gl_FragColor = vec4(mix(vC, uFogC, vF), 1.0); }` });
    scene.add(Glow.cover(`uniform float uMist, uPan, uTime; uniform vec3 uFogC; void main() {
      float x = (vAt.x - 0.5) * 1.7 + uPan, y = vAt.y; vec3 c = mix(vec3(1.05, 0.50, 0.26), vec3(0.62, 0.22, 0.36), smoothstep(0.50, 0.74, y)); c = mix(c, vec3(0.10, 0.12, 0.34), smoothstep(0.66, 1.05, y));
      c += vec3(1.5, 0.8, 0.3) * exp(-length(vec2(x - 0.34, y - 0.72)) * 6.0); c = mix(c, vec3(3.0, 2.2, 1.1), step(length(vec2(x - 0.34, (y - 0.72) * 0.62)), 0.075));
      float cloud = smoothstep(0.52, 0.62, fbm(vec2(x * 2.2 + uTime * 0.01, y * 9.0))); c = mix(c, vec3(1.15, 0.55, 0.45), cloud * 0.55 * smoothstep(0.6, 0.7, y));
      float peak = 0.86 - abs(x + 0.12) * 0.95 - 0.02 * noise(vec2(x * 30.0, 1.0)); peak = min(peak, 0.80 - 0.012 * noise(vec2(x * 40.0, 4.0))); float side = step(0.0, x + 0.12 + 0.05 * (noise(vec2(y * 22.0, 2.0)) - 0.5));
      c = mix(c, mix(vec3(0.16, 0.08, 0.20), vec3(0.36, 0.13, 0.22), side), step(y, peak)); c += vec3(2.6, 0.7, 0.2) * step(y, peak) * step(abs(x + 0.12 + 0.02 * sin(y * 60.0)), 0.007 + 0.012 * step(0.78, y)) * smoothstep(0.62, 0.8, y);
      c += vec3(1.0, 0.35, 0.2) * exp(-length(vec2(x + 0.12, y - 0.82)) * 11.0); float hills = 0.60 + 0.05 * noise(vec2(x * 5.0, 7.0)); c = mix(c, vec3(0.20, 0.17, 0.25), step(y, hills));
      gl_FragColor = vec4(mix(c, uFogC, max(uMist, smoothstep(0.62, 0.5, y) * 0.8)), 1.0); }`, uniforms));
    const crowd = {}, room = { palm: 80, rock: 20, foe: 16, crate: 24, gate: 2, fox: 1, tail: 1, leg: 4 };
    for (const [k, shape] of Object.entries(SHAPES)) { const mesh = new T.InstancedMesh(shape.build(), material, room[k] || 40); mesh.frustumCulled = false; mesh.setColorAt(0, new T.Color(1, 1, 1)); mesh.instanceColor.array.fill(1); scene.add(mesh); crowd[k] = mesh; }
    const many = (FAR / SEG + 6) * 3 * COST.ground * 3, ground = new T.Mesh(new T.BufferGeometry(), material); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]]) ground.geometry.setAttribute(k, new T.BufferAttribute(new Float32Array(many * n), n)); ground.frustumCulled = false; scene.add(ground);
    const dots = Glow.sprites(300); scene.add(dots);
    const small = document.createElement('canvas'); small.width = PW; small.height = PH;
    return (stage = { view, scene, camera, uniforms, crowd, ground, dots, small, pen: small.getContext('2d') });
  }
  const tmp = T && { m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), p: new T.Vector3(), s: new T.Vector3() };
  const DAY = { sun: [1.65, 1.15, 0.72], sky: [0.42, 0.46, 0.66], earth: [0.32, 0.20, 0.26], fog: [0.80, 0.36, 0.28] }, GLOOM = { sun: [0.06, 0.07, 0.08], sky: [0.17, 0.21, 0.24], earth: [0.05, 0.06, 0.07], fog: [0.135, 0.165, 0.175] };
  const SAND = Glow && T && ['#e8b878', '#dba566'].map((h) => light(h)), TURF = Glow && T && ['#7cc24a', '#62ab46'].map((h) => light(h)), CLAY = Glow && T && ['#a4566a', '#8c4562', '#c0707a'].map((h) => light(h)), HEAD = Glow && T && ['#58b04c', '#3f9850'].map((h) => light(h));
  // One stretch of ground (side 0) or cliff (side -1 or 1). Its corners are shared with the next stretch.
  function lay(g, S, k, side) {
    const at = (i, j) => { const r = (n) => U.hash(wrap(i, SEGS), j, n + side * 3 + 9) - 0.5, s = i * SEG, m = middle(S.bends, s); if (!side) return [m + [-HALF, -1.75 + r(1) * 0.7, 1.75 + r(2) * 0.7, HALF][j], j === 0 || j === 3 ? 0.35 : 0, -s]; return [m + side * [HALF, HALF + 0.7 + r(1) * 0.9, HALF + 1.3 + r(2) * 0.8, HALF + 5.5][j], [0.35, 2.5 + r(3) * 1.3, WALL + r(4) * 0.8, WALL + 0.9 + r(5)][j], -s + (j === 1 ? r(6) * 1.6 : 0)]; };
    for (let j = 0; j < 3; j++) {
      const a = at(k, j), b = at(k + 1, j), c = at(k + 1, j + 1), d = at(k, j + 1), h = U.hash(wrap(k, SEGS), j, side + 5), base = !side ? (j === 1 ? SAND : TURF) : j === 2 ? HEAD : CLAY;
      [[a, b, c], [a, c, d]].forEach((three, q) => {
        const [p, u, v] = three, e = u.map((w, i) => w - p[i]), f = v.map((w, i) => w - p[i]); let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const len = Math.hypot(...n), flip = side ? (j < 2 ? n[0] * -side : n[1]) : n[1]; n = n.map((w) => w / len * (flip < 0 ? -1 : 1));
        const tint = base[Math.floor(h * 7 + q) % base.length], shade = 0.88 + 0.24 * U.hash(wrap(k, SEGS), j, q + 20);
        for (const w of three) { g.p.set(w, g.n * 3); g.o.set(n, g.n * 3); for (let i = 0; i < 3; i++) g.c[g.n * 3 + i] = tint[i] * shade; g.n++; }
      });
    }
  }
  function render(S) {
    const s = open(); if (!s) return; const { uniforms: u, crowd, dots } = s, { eye, items, ground } = S.look, t = S.time, z = -S.at, x = middle(S.bends, S.at) + S.lane * HALF, y = S.lift, gloom = ease((62 - S.fog) / 34), mix = (k) => DAY[k].map((v, i) => v + (GLOOM[k][i] - v) * gloom);
    u.uSunC.value.set(...mix('sun')); u.uSky.value.set(...mix('sky')); u.uEarth.value.set(...mix('earth')); u.uFogC.value.set(...mix('fog')); u.uFog.value = S.fog; u.uMist.value = clamp((95 - S.fog) / 45, 0, 1); u.uPan.value = Math.atan2(eye.sin, eye.cos) * 1.1; u.uTime.value = t; u.uLamp.value.set(x + 0.5, y + 1.3, z - 0.7); u.uLampP.value = gloom * (1.7 + 0.2 * Math.sin(t * 17));
    const used = {}, put = (kind, px, py, pz, turn, size, { tall = size, tilt = 0, roll = 0, tint } = {}) => { const mesh = crowd[kind], k = used[kind] = (used[kind] ?? -1) + 1; tmp.q.setFromEuler(tmp.e.set(tilt, turn, roll, 'YXZ')); tmp.m.compose(tmp.p.set(px, py, pz), tmp.q, tmp.s.set(size, tall, size)); mesh.setMatrixAt(k, tmp.m); if (tint) mesh.instanceColor.array.set(tint, k * 3); };
    const g = { p: s.ground.geometry.attributes.position.array, o: s.ground.geometry.attributes.normal.array, c: s.ground.geometry.attributes.color.array, n: 0 }; for (let k = 0; k < ground.length; k += 2) lay(g, S, ground[k], ground[k + 1]); s.ground.geometry.setDrawRange(0, g.n); for (const k of ['position', 'normal', 'color']) s.ground.geometry.attributes[k].needsUpdate = true;
    dots.begin(); const shade = (px, pz, size, alpha = 0.4) => dots.put(px, 0.12, pz, size, [0.01, 0.005, 0.02], alpha, DOT.disc, { solid: 1, tall: 0.32 });
    for (const { item, x: px, s: at, drawn, blind } of items) {
      if (!drawn) continue; const pz = -at;
      if (item.kind === 'plant') { const { tint: q, size } = item; if (S.reuse) put('palm', px, item.up || 0.2, pz, item.turn, size * (item.up ? 1.1 : 0.72 + q * 0.5), { tall: size * (item.up ? 1.1 : 0.42 + q * 0.75), tint: q < 0.3 ? [1.35, 0.8, 0.9] : q < 0.6 ? [0.9, 1, 1.25] : [1.1, 1.05, 0.7] }); else put(KINDS[item.plant], px, item.up || 0.2, pz, item.turn, size, { tint: [1, 1, 1] }); }
      else if (item.kind === 'foe') { const hop = Math.abs(Math.sin(t * 7 + item.phase)) * 0.12; shade(px, pz, 0.8); put('foe', px, hop, pz, Math.sin(t * 2 + item.phase) * 0.25, 1, { roll: Math.sin(t * 7 + item.phase) * 0.06 }); if (gloom > 0.05 && !blind) for (const q of [-1, 1]) { dots.put(px + q * 0.24, 1.08 + hop, pz + 0.5, 0.34, [2.4, 0.3, 0.15], 0.5 * gloom); dots.put(px + q * 0.24, 1.08 + hop, pz + 0.52, 0.085, [3.4, 1.0, 0.4], gloom, DOT.square); } }
      else if (item.kind === 'crate') { shade(px, pz, 0.75); put('crate', px, 0, pz, item.turn, 1.05); }
      else put(item.kind, px, 0, pz, item.kind === 'gate' ? 0 : item.turn, item.size);
    }
    // the fox, seen from behind
    const run = S.at * 1.55, air = y > 0.05, lean = clamp((middle(S.bends, S.at + 2) - middle(S.bends, S.at)) * 0.5, -0.8, 0.8), bob = air ? 0 : Math.abs(Math.sin(run)) * 0.1, c = Math.cos(-lean), q = Math.sin(-lean), own = (a, b, d) => [x + a * c + d * q, y + bob + b, z - a * q + d * c];
    shade(x, z, 0.55, 0.45 - y * 0.12); put('fox', ...own(0, 0, 0), -lean, 1, { tilt: -0.14, roll: -lean * 0.15 }); put('tail', ...own(0, 0.62, 0.2), -lean, 1, { tilt: 1.0 + Math.sin(run * 2) * 0.1, roll: Math.sin(run) * 0.35 });
    [[-0.14, 0.52, 0], [0.14, 0.52, 1], [-0.34, 1.0, 1], [0.34, 1.0, 0]].forEach(([a, b, phase]) => put('leg', ...own(a, b, 0), -lean, b > 0.9 ? 0.8 : 1, { tilt: air ? (phase ? 0.7 : -0.7) : Math.sin(run + phase * Math.PI) * 0.9, tint: b > 0.9 ? [2.6, 2.0, 1.0] : [1, 1, 1] }));
    if (gloom > 0.05) { const [lx, ly, lz] = own(0.52, 0.86, -0.2); dots.put(lx, ly, lz, 0.13, [4, 2.2, 0.8], gloom, DOT.square); dots.put(lx, ly, lz, 1.6, [1.6, 0.8, 0.3], 0.5 * gloom); }
    for (const b of S.bits) { const v = b.t / 0.8; dots.put(b.x + b.vx * b.t, Math.max(0.1, b.y + b.vy * b.t - 9 * b.t * b.t), b.z + b.vz * b.t, b.gold ? 0.13 : 0.2 * (1 - v * 0.5), b.gold ? [3.4, 2.2, 0.5] : [0.75, 0.32, 0.09], v < 0.8 ? 1 : 0.5, DOT.square, { solid: b.gold ? 0 : 1, turn: b.t * b.vx * 3, tall: b.gold ? 1 : 0.45 }); }
    for (let k = 0; k < 22; k++) { const a = wrap(U.hash(k, 1) * 24 + S.at * 0 - t * 0.4, 24), px = middle(S.bends, S.at + a) + (U.hash(k, 2) - 0.5) * 8; dots.put(px + Math.sin(t + k) * 0.4, 1 + U.hash(k, 3) * 4, z - a, 0.05, gloom > 0.5 ? [0.35, 0.4, 0.42] : [2, 1.5, 0.6], 0.8, DOT.square); }
    dots.end(); for (const [k, mesh] of Object.entries(crowd)) { mesh.count = (used[k] ?? -1) + 1; mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }
    s.camera.position.set(eye.x, eye.y + y * 0.25, -eye.s); s.camera.lookAt(eye.tx, 1.5 + y * 0.2, z - 6); s.pen.clearRect(0, 0, PW, PH); s.view.draw(s.pen, s.scene, s.camera, [0, 0, PW, PH], { glow: 0.28, time: t }); s.last = S;
  }

  // ---------------------------------------------------------------- the picture, the count and the map
  function screen(ctx, S) {
    const s = open(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    if (S.fresh || s.last !== S) { render(S); S.fresh = false; }
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(s.small, 0, 0, W, VIEW); ctx.restore();
    const n = S.look.drawn, over = n > LIMIT, tint = over ? C.bad : C.good, full = 188, at = (v) => 14 + Math.min(1, v / 3000) * full;
    ctx.fillStyle = `${C.bg}d9`; ctx.beginPath(); ctx.roundRect(6, 8, full + 18, 92, 12); ctx.fill(); U.text(ctx, comma(n), 14, 43, tint, 31); ctx.font = U.font(31, 600); U.text(ctx, 'polygons', 22 + ctx.measureText(comma(n)).width, 43, C.ink, 15);
    ctx.fillStyle = C.line; ctx.fillRect(14, 53, full, 9); ctx.fillStyle = tint; ctx.fillRect(14, 53, at(n) - 14, 9); ctx.fillStyle = C.ink; ctx.fillRect(at(LIMIT) - 1, 49, 2.5, 17);
    U.text(ctx, over ? `${Math.max(1, Math.round(S.fps))} frames a second` : 'Full speed', 14, 88, tint, 16);
    if (S.reading > 0) { const cx = W / 2, cy = VIEW / 2; ctx.fillStyle = `${C.bg}d9`; ctx.beginPath(); ctx.roundRect(cx - 118, cy - 32, 236, 64, 32); ctx.fill(); ctx.save(); ctx.translate(cx - 84, cy); ctx.rotate(S.clock * 9); U.circle(ctx, 0, 0, 21, '#c9d4e6'); ctx.fillStyle = '#7fd6e8'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 21, 0, 0.7); ctx.fill(); ctx.fillStyle = '#f2a6d8'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 21, 3.1, 3.8); ctx.fill(); U.circle(ctx, 0, 0, 6, C.bg); ctx.restore(); U.text(ctx, 'Reading the disc', cx - 52, cy + 6, C.ink, 17); }
    const [text, mood] = story(S); ctx.font = U.font(17, 600); const wide = ctx.measureText(text).width; ctx.fillStyle = `${C.bg}d9`; ctx.beginPath(); ctx.roundRect(W / 2 - wide / 2 - 22, VIEW - 42, wide + 44, 32, 8); ctx.fill(); ctx.fillStyle = mood; ctx.fillRect(W / 2 - wide / 2 - 15, VIEW - 36, 4, 20); U.text(ctx, text, W / 2 + 5, VIEW - 20, C.ink, 17, 'center');
  }
  const bent = (S) => Math.max(...S.bends) - Math.min(...S.bends);
  function story(S) {
    const { drawn, waste } = S.look, foggy = S.fog < 62, winding = bent(S) > 7;
    if (drawn > LIMIT && waste > 250 && (foggy || winding)) return [`${foggy ? 'The fog' : 'The cliff'} hides them. The machine still draws them`, C.bad];
    if (drawn > LIMIT * 1.6) return ['A grand valley, seen as a slide show', C.bad];
    if (drawn > LIMIT) return ['Almost. A little less in view', C.yellow];
    if (!S.reuse) return ['Eight plants do not fit in memory', C.bad];
    if (foggy) return ['It runs. And now it is a scary game', C.good];
    if (S.crates) return ['It runs. And now it is about smashing crates', C.good];
    if (winding) return ['It runs. And now every corner is a surprise', C.good];
    return ['It runs', C.good];
  }
  const KX = 5.1, KY = 4.0, X0 = 62, CY = VIEW + MAP / 2 + 1;
  const handles = (S) => { const list = []; for (let k = -1; k < BENDS * 2; k++) { const s = (k + 0.5) * GAP + Math.floor(S.at / LOOP) * LOOP, x = X0 + (s - S.at) * KX; if (x > X0 + 24 && x < W - 8 && Math.abs(x - fogX(S)) > 27) list.push({ k: wrap(k, BENDS), x, y: CY + S.bends[wrap(k, BENDS)] * KY }); } return list; };
  const fogX = (S) => X0 + Math.min(S.fog - 5.6, 107) * KX;
  function map(ctx, S) {
    const { items, eye, sight } = S.look; ctx.save(); ctx.beginPath(); ctx.rect(0, VIEW, W, MAP); ctx.clip(); ctx.fillStyle = '#152019'; ctx.fillRect(0, VIEW, W, MAP);
    const edge = (side, from, to) => { for (let x = from; x <= to; x += 6) ctx.lineTo(x, CY + (middle(S.bends, S.at + (x - X0) / KX) + side * HALF) * KY); }, back = (from, to) => { for (let x = to; x >= from; x -= 6) ctx.lineTo(x, CY + (middle(S.bends, S.at + (x - X0) / KX) + HALF) * KY); }, strip = (from, to, color) => { ctx.beginPath(); edge(-1, from, to); back(from, to); ctx.fillStyle = color; ctx.fill(); };
    strip(-6, W + 6, '#4a3d33'); const seen = X0 + Math.min(sight, S.fog - 5.6) * KX; if (seen > X0) strip(X0 - 24, Math.max(X0, seen), '#a8794a');
    for (const side of [-1, 1]) { ctx.beginPath(); edge(side, -6, W + 6); ctx.strokeStyle = '#7fb45c'; ctx.lineWidth = 2.5; ctx.stroke(); }
    for (const { item, x, s, blind, drawn } of items) { const px = X0 + (s - S.at) * KX, py = CY + x * KY, big = item.kind === 'foe' || item.kind === 'gate' ? 4.2 : item.kind === 'crate' ? 3.4 : 2.7; if (!drawn) { ctx.globalAlpha = 0.5; ctx.strokeStyle = C.mute; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px, py, big - 0.6, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } else U.circle(ctx, px, py, big, blind ? C.bad : item.kind === 'crate' ? C.yellow : C.ink); }
    const fx = fogX(S); ctx.fillStyle = '#a9b6bb38'; ctx.fillRect(fx, VIEW, W, MAP); for (let k = 0; k < 5; k++) { ctx.fillStyle = '#a9b6bb14'; ctx.fillRect(fx - 8 * (k + 1), VIEW, 8 * (k + 1), MAP); }
    const ex = X0 + (eye.s - S.at) * KX, ey = CY + eye.x * KY, a = Math.atan2(eye.sin * KY, eye.cos * KX); ctx.fillStyle = `${C.yellow}2e`; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.arc(ex, ey, 74, a - 0.62, a + 0.62); ctx.fill(); U.circle(ctx, X0, CY + (middle(S.bends, S.at) + S.lane * HALF) * KY, 6.5, '#ff8a3c'); ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.stroke();
    const knob = (x, y, on, color, turn) => { U.circle(ctx, x, y, 14, on ? C.ink : color); ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.fillStyle = C.bg; for (const q of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-4.5, q * 2.5); ctx.lineTo(4.5, q * 2.5); ctx.lineTo(0, q * 8.5); ctx.fill(); } ctx.restore(); };
    for (const h of handles(S)) knob(h.x, h.y, S.grab === h.k, C.yellow, 0);
    ctx.strokeStyle = '#dbe6ea'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, VIEW); ctx.lineTo(fx, VIEW + MAP); ctx.stroke(); knob(fx, VIEW + 18, S.grab === 'fog', '#dbe6ea', Math.PI / 2); U.text(ctx, 'fog', fx > W - 70 ? fx - 20 : fx + 20, VIEW + 23, '#dbe6ea', 15, fx > W - 70 ? 'right' : 'left'); ctx.restore(); ctx.lineWidth = 1;
  }
  const CW = (W - 24 - 16) / 3, CARDS = [['skip', 'Skip hidden'], ['reuse', 'Reuse a plant'], ['crates', 'Crates for foes']].map(([k, name], i) => ({ k, name, x: 12 + i * (CW + 8), y: VIEW + MAP + 6, w: CW, h: 58 }));
  function cards(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW + MAP, W, H - VIEW - MAP);
    for (const { k, name, x, y, w, h } of CARDS) {
      const on = S[k], v = S.look, sub = k === 'skip' ? (on ? `${comma(v.saved)} not drawn` : v.waste ? `${comma(v.waste)} drawn for nothing` : 'nothing hidden') : k === 'reuse' ? (on ? '1 plant in memory' : '8 plants in memory') : on ? '3 foes, 16 crates' : '10 foes', bad = (k === 'skip' && !on && v.waste > 0) || (k === 'reuse' && !on);
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = on ? '#2c2a24' : C.bg2; ctx.fill(); ctx.strokeStyle = on ? C.yellow : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 10, y + 10, 30, 17, 8.5); ctx.fillStyle = on ? C.yellow : C.line; ctx.fill(); U.circle(ctx, x + (on ? 31.5 : 18.5), y + 18.5, 6, on ? C.bg : C.ink);
      U.text(ctx, name, x + 47, y + 25, C.ink, 18); ctx.font = U.font(16, 600); U.text(ctx, sub, x + 11, y + 48, bad ? C.bad : on ? C.yellow : C.mute, Math.min(16, 16 * (w - 32) / ctx.measureText(sub).width));
    }
  }

  const BENT = [7.5, -7.5, 8, -8, 7.5, -8], SOFT = [7, -7, 6.5, -7.5, 7, -7], STRAIGHT = [0, 0, 0, 0, 0, 0];
  const TOUR = [[7, BENT, 112, true, true, false], [5, STRAIGHT, 112, true, true, false], [4.5, STRAIGHT, 27, false, true, false], [6.5, STRAIGHT, 27, true, true, false], [7, SOFT, 112, true, true, true], [4.5, SOFT, 112, true, false, true]];
  function count(S) { S.look = survey(S, COST); }

  define('hardware-limits-as-creative-catalysts', {
    h: H, fidelity: 'playable',
    modelNote: 'The polygons are counted: they are the triangles this small picture draws, without sparks and shadows. The limit of 800 is what the makers of Crash Bandicoot worked to on the first PlayStation, and the coarse picture, the few colors and the trembling corners imitate that console. How far the frame rate drops above 800 and the pause for the disc are made up. Working out what is hidden costs nothing here. Crash Bandicoot did that work in advance.',
    play: { controls: 'drag the path and the fog', tap: 'Space' },
    hint: 'The machine can draw 800 polygons, and the valley needs far more. On the map below the picture, drag the yellow handles to bend the path behind its cliffs, or drag the white line to bring the fog closer. Pink dots are things that are drawn although nobody can see them. Get it to full speed, then look at what kind of game you have made. Tap the picture or press Space to jump.',
    watch: 'The machine can draw 800 polygons. A path that bends behind cliffs keeps the view under that. On a straight path the number is three times too high, and fog does not help while the game still draws what the fog hides. Watch the number in the corner, and how each trick changes what kind of game this is.',
    params: [],
    init() { const S = { bends: [...BENT], fog: 112, skip: true, reuse: true, crates: false, at: 6, time: 0, clock: 0, lane: 0, lift: 0, rise: 0, acc: 0, fps: 60, reading: 0, read: 0, stop: 0, left: TOUR[0][0], broken: new Map(), bits: [], mine: false, grab: null, fresh: true }; count(S); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.clock += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.grab = null; if (S.mine) { S.goal = { bends: STRAIGHT, fog: 112 }; S.skip = false; S.reuse = true; S.crates = false; } else { S.stop = 0; S.left = TOUR[0][0]; [, , , S.skip, S.reuse, S.crates] = TOUR[0]; } }
      let jump = false;
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 40000 || !I.lastInput;
        if (m.clicked) {
          const card = CARDS.find((c) => m.x > c.x && m.x < c.x + c.w && m.y > c.y - 4); if (card) S[card.k] = !S[card.k]; else if (m.y < VIEW) jump = true;
          else { const near = handles(S).map((h) => ({ k: h.k, d: Math.hypot(h.x - m.x, h.y - m.y) })).concat({ k: 'fog', d: Math.min(Math.abs(fogX(S) - m.x) + 6, Math.hypot(fogX(S) - m.x, VIEW + 18 - m.y)) }).sort((a, b) => a.d - b.d)[0]; if (near.d < 46) { S.grab = near.k; S.goal = null; } }
        }
        if (!m.down) S.grab = null; else if (S.grab === 'fog') S.fog = clamp((m.x - X0) / KX + 5.6, NEAREST, 112); else if (S.grab !== null) S.bends[S.grab] = clamp((m.y - CY) / KY, -SWING, SWING);
        if (I.pressed.has('Space') || I.pressed.has('ArrowUp')) jump = true;
      } else { S.left -= dt; if (S.left < 0) { S.stop = (S.stop + 1) % TOUR.length; [S.left, , , S.skip, S.reuse, S.crates] = TOUR[S.stop]; } S.goal = { bends: TOUR[S.stop][1], fog: TOUR[S.stop][2] }; }
      if (S.goal) { S.bends = S.bends.map((v, k) => toward(v, S.goal.bends[k], 2.6, dt)); S.fog = toward(S.fog, S.goal.fog, 2.6, dt); }
      if (jump && S.lift === 0) S.rise = 6.6;
      // The machine shows a new picture only when it has finished one.
      S.acc += dt; if (S.reading > 0) { S.reading -= dt; S.acc = 0; return; } if (S.acc < 1 / S.fps - 0.004) return;
      const step = Math.min(S.acc, 0.25); S.acc = 0; S.time += step; S.at += step * 7.5; if (S.at > LOOP * 50) { S.at -= LOOP * 49; S.broken.clear(); }
      const soon = S.look.items.filter((o) => o.s > S.at - 0.3 && o.s < S.at + 9 && (o.item.kind === 'crate' || o.item.kind === 'foe')).sort((a, b) => a.s - b.s)[0], lane = soon ? (soon.x - middle(S.bends, soon.s)) / HALF : 0; S.lane = toward(S.lane, soon?.item.kind === 'crate' ? lane : 0, 6, step);
      if (soon?.item.kind === 'foe' && soon.s - S.at < 2.6 && Math.abs(lane - S.lane) < 0.4 && S.lift === 0) S.rise = 6.6;
      if (S.rise || S.lift) { S.lift += S.rise * step; S.rise -= 17 * step; if (S.lift <= 0) S.lift = S.rise = 0; }
      if (S.crates) for (const o of S.look.items) if (o.item.kind === 'crate' && Math.abs(o.s - S.at) < 0.9 + step * 4 && Math.abs(o.x - middle(S.bends, S.at) - S.lane * HALF) < 1.1 && S.lift < 1.1 && !(S.broken.get(o.item.id) > S.at - 12)) { S.broken.set(o.item.id, S.at); for (let k = 0; k < 16; k++) S.bits.push({ x: o.x, y: 0.6, z: -o.s, vx: (U.hash(k, 1, o.item.id) - 0.5) * 7, vy: 2.5 + U.hash(k, 2, o.item.id) * 5, vz: -4 - U.hash(k, 3) * 6, t: 0, gold: k % 3 === 0 }); }
      S.bits.forEach((b) => { b.t += step; }); S.bits = S.bits.filter((b) => b.t < 0.8);
      if (!S.reuse && S.at - S.read > 11) { S.read = S.at; S.reading = 0.85; } else if (S.reuse) S.read = S.at - 8;
      count(S); S.fps = speedOf(S.look.drawn); S.fresh = true;
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); screen(ctx, S); map(ctx, S); cards(ctx, S);
      const foggy = S.fog < 62; U.captions = [{ color: S.look.drawn > LIMIT ? C.bad : C.good, caption: !S.reuse ? 'Memory is another budget than polygons. NES backgrounds repeat a small set of tiles. Here one plant is turned, stretched and tinted until it looks like many.' : S.look.waste > 250 && S.look.drawn > LIMIT ? 'Hiding something saves nothing by itself. The machine only gets faster when it stops drawing what is hidden.' : foggy ? 'Turok used fog to keep its frame rate up. Silent Hill hid scenery popping into view with it, and used fog again on a stronger console, to leave players unsure of what is out there.' : S.crates ? 'Only two or three enemies fit in a view of Crash Bandicoot and the levels felt empty, so the team added crates. They became the heart of the game.' : bent(S) > 7 ? 'Crash Bandicoot runs its camera on a track and hides the distance behind trees, cliffs and twists, to keep every view under about 800 polygons.' : 'A straight path shows everything at once, and everything has to be drawn.' }];
    },
  });
})();
