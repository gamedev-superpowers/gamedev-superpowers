// needs: glow
// Vertical slices: a game baked as a cake, with a city on top. A slice goes through every layer of one piece, a rough
// draft goes over the whole cake in gray. Each answers other questions, and what neither asked, the players find.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 430, PANEL = 134, H = VIEW + PANEL, TAU = Math.PI * 2, DEG = Math.PI / 180;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const wrap = (a) => ((a % 360) + 360) % 360, apart = (a, b) => Math.abs(wrap(a - b + 180) - 180);

  // ---------------------------------------------------------------- the city, in degrees round the cake
  const SECTORS = 24, STEP = 360 / SECTORS, WIDE = 3, RIM = 2.1, CORE = 0.42, ROAD = 1.4, LANE = 0.17, TOP = 0.86;
  const MEET = 202.5, RIVER = 277.5;
  // The city is streamed in three pieces. Two of them share the road for a third of the way, and in one place all three meet.
  const pieceAt = (angle, r) => { const a = wrap(angle - MEET); return a < 140 ? 0 : a < 250 || r < ROAD ? 2 : 1; };
  function loaded(angle) { const found = new Set(); for (let da = -14; da <= 14; da += 7) for (const r of [ROAD - 0.2, ROAD + 0.2]) found.add(pieceAt(angle + da, r)); return found.size; }
  const TARGET = 30, speedAt = (S, angle) => (loaded(angle) > 2 && !S.budget ? 12 : TARGET);

  // ---------------------------------------------------------------- the project
  const COST = { draft: 1, slice: 2 };
  const QUESTIONS = [{ key: 'whole', name: ['Is it whole,', 'start to end?'] }, { key: 'meant', name: ['Does it play', 'as we meant?'] }, { key: 'price', name: ['What does', 'a piece cost?'] }, { key: 'runs', name: ['Does it run in', 'the worst spot?'] }];
  function begin(S) { S.left = 4; S.state = Array(SECTORS).fill(0); S.shown = Array(SECTORS).fill(0); S.out = null; S.lift = 0; S.phase = 'plan'; S.wait = 0; S.bridge = false; S.budget = false; S.know = {}; S.found = []; S.car = null; S.fps = 0; S.say = ''; S.slices = 0; S.drafted = false; S.gapped = S.knew = false; }
  const middle = (S) => Math.floor(wrap(S.turn) / STEP), slab = (S) => [-1, 0, 1].map((k) => (middle(S) + k + SECTORS) % SECTORS);
  const can = (S, what) => S.phase === 'plan' && S.left >= COST[what] && !(what === 'draft' && S.drafted) && !(what === 'slice' && slab(S).every((k) => S.state[k] === 2));
  function draft(S) { if (!can(S, 'draft')) return; S.left -= COST.draft; S.drafted = true; S.phase = 'draft'; S.wait = 0; S.out = null; S.bridge = true; S.know.whole = 'good'; }
  function slice(S) {
    if (!can(S, 'slice')) return; S.left -= COST.slice; S.out = slab(S); S.lift = 0; S.phase = 'slice'; S.wait = 0; S.slices++; S.know.meant = S.know.price = 'good'; const mid = middle(S) * STEP + STEP / 2; let worst = TARGET; for (let a = mid - 22; a <= mid + 22; a += 4) worst = Math.min(worst, speedAt(S, a)); S.worst = worst; if (worst < TARGET && !S.budget) S.knew = S.drafted; if (S.out.some((k) => apart(k * STEP + STEP / 2, RIVER) < 8) && !S.bridge) S.bridge = S.gapped = true; else S.gapped = false;
  }
  function ship(S) { if (S.phase !== 'plan' || (!S.slices && !S.drafted)) return; S.phase = 'finish'; S.wait = 0; S.out = null; }

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ choc: '#5a3222', choc2: '#6c3f2b', vanilla: '#f3cf83', vanilla2: '#e9be6d', berry: '#ef7f98', berry2: '#e36a86', cream: '#fff6e6', cream2: '#f7e6cf', glaze: '#ffd9e6', gray: '#aeb4bd', gray2: '#949ba6', road: '#3b2a2a', line: '#fff3d0', jelly: '#3fb4e8', biscuit: '#d99a55', biscuit2: '#c07f3e', ginger: '#c4763b', ginger2: '#a95f2c', window: '#ffd873', red: '#f0453e', red2: '#c92f34', mint: '#7fdcae', mint2: '#58c08f', blue: '#7fb8f0', blue2: '#5b95d8', pink: '#ffb3cd', pink2: '#ff8db4', lilac: '#c3a4f2', yellow: '#ffdf6e', white: '#ffffff', dark: '#241b2b', plate: '#e8edf5', plate2: '#b9c8de', cloth: '#4a4596', steel: '#dfe7f0' }).map(([k, v]) => [k, light(v)]));
  const PIECES = [[TINT.pink, TINT.pink2], [TINT.blue, TINT.blue2], [TINT.mint, TINT.mint2]];
  const at = (angle, r, y) => [Math.sin(angle * DEG) * r, y, Math.cos(angle * DEG) * r];
  function rod(s, a, b, r, tint, { r2 = r, glow = 0, n = 7 } = {}) {
    const d = b.map((v, k) => v - a[k]), len = Math.hypot(...d) || 1, u = Math.abs(d[1]) / len > 0.9 ? [1, 0, 0] : [0, 1, 0], p = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], pl = Math.hypot(...p), e = p.map((v) => v / pl), f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]].map((v) => v / len), spot = (q, k, w) => { const c = k / n * TAU; return q.map((v, i) => v + (Math.cos(c) * e[i] + Math.sin(c) * f[i]) * w); };
    s.middle = a.map((v, k) => (v + b[k]) / 2); for (let k = 0; k < n; k++) s.face([spot(a, k, r), spot(a, k + 1, r), spot(b, k + 1, r2), spot(b, k, r2)], tint, glow); s.middle = [0, 0, 0]; return s;
  }
  // A piece of a ring: from one angle to another, one radius to another and one height to another.
  function ringPart(s, a0, a1, r0, r1, y0, y1, tint, { glow = 0, sides = true, n = 3 } = {}) {
    for (let k = 0; k < n; k++) { const a = lerp(a0, a1, k / n), b = lerp(a0, a1, (k + 1) / n), mid = at((a + b) / 2, (r0 + r1) / 2, (y0 + y1) / 2); s.middle = mid; s.face([at(a, r0, y1), at(b, r0, y1), at(b, r1, y1), at(a, r1, y1)], tint, glow); s.face([at(a, r1, y0), at(b, r1, y0), at(b, r1, y1), at(a, r1, y1)], tint, glow); if (r0 > 0) s.face([at(a, r0, y0), at(b, r0, y0), at(b, r0, y1), at(a, r0, y1)], tint, glow); }
    if (sides) for (const [a, other] of [[a0, a1], [a1, a0]]) { s.middle = at(other, (r0 + r1) / 2, (y0 + y1) / 2); s.face([at(a, r0, y0), at(a, r1, y0), at(a, r1, y1), at(a, r0, y1)], tint, glow); } s.middle = [0, 0, 0]; return s;
  }
  // The layers, from the bottom: what the slice goes through.
  const LAYERS = [['code', 0, 0.24, TINT.choc, TINT.choc2], ['rules', 0.28, 0.5, TINT.vanilla, TINT.vanilla2], ['art and sound', 0.54, 0.78, TINT.berry, TINT.berry2]];
  function body(k) {
    const s = new Glow.Solid(), a0 = k * STEP, a1 = a0 + STEP;
    for (const [, y0, y1, one, two] of LAYERS) { ringPart(s, a0, a1, CORE, RIM - 0.07, y0, y1, one); for (const [edge, way] of [[a0, 1], [a1, -1]]) for (let q = 0; q < 26; q++) { const r = lerp(CORE + 0.04, RIM - 0.13, U.hash(q, y0 * 100, 3)), y = lerp(y0 + 0.03, y1 - 0.03, U.hash(q, y0 * 100, 4)), w = 0.014 + 0.02 * U.hash(q, y0 * 100, 5), n = at(edge, r, y), side = [Math.cos(edge * DEG) * -way * 0.003, 0, Math.sin(edge * DEG) * way * 0.003]; s.middle = at(edge + way * 5, r, y); s.face([[-w, 0], [0, -w * 0.7], [w, 0], [0, w * 0.7]].map(([dr, dy]) => { const p = at(edge, r + dr, y + dy); return p.map((v, i) => v + side[i]); }), two); s.middle = n; } }
    s.middle = [0, 0, 0]; for (const y of [0.24, 0.5, 0.78]) ringPart(s, a0, a1, CORE, RIM - 0.05, y, y + 0.045, TINT.cream);
    ringPart(s, a0, a1, RIM - 0.075, RIM, 0, TOP, TINT.cream); ringPart(s, a0, a1, CORE, RIM, 0.82, TOP, TINT.cream);
    for (let q = 0; q < 3; q++) { const a = a0 + (q + 0.5) * STEP / 3, drop = 0.14 + 0.2 * U.hash(k, q, 9), p = at(a, RIM + 0.005, TOP - drop); s.move(...p).turned([[0, -0.08], [0.05, -0.05], [0.068, 0], [0.056, drop * 0.5], [0.07, drop]], 12, TINT.glaze).move(); const b = at(a, RIM + 0.03, 0.05); s.move(...b).turned([[0.1, -0.05], [0.11, 0], [0.06, 0.07], [0, 0.12]], 8, q % 2 ? TINT.pink : TINT.cream).move(); }
    return s.build();
  }
  // What stands on one sector, gray in the draft and finished in the game. Both have everything in the same place.
  function city(k, done) {
    const s = new Glow.Solid(), a0 = k * STEP, a1 = a0 + STEP, gray = !done, wet = (a, r) => apart(a, RIVER) * DEG * r < 0.24;
    for (let q = 0; q < 3; q++) for (const [r0, r1] of [[CORE, ROAD - LANE], [ROAD + LANE, RIM]]) { const a = a0 + q * STEP / 3, mid = a + STEP / 6, p = pieceAt(mid, (r0 + r1) / 2), tint = PIECES[p][(q + k) % 2]; if (Math.abs(wrap(mid - RIVER + 180) - 180) < 5.2 && r1 > ROAD - 0.2) { ringPart(s, a, a + STEP / 3, r0 < ROAD ? CORE + 0.3 : r0, r1 - (r1 === RIM ? 0.03 : 0), TOP, TOP + 0.012, gray ? TINT.gray2 : TINT.jelly, { n: 1, glow: gray ? 0 : 0.35 }); } else ringPart(s, a, a + STEP / 3, r0, r1, TOP, TOP + 0.035, gray ? tint.map((v) => 0.12 + v * 0.46) : tint, { n: 1 }); }
    const gap = apart((a0 + a1) / 2, RIVER) < 8; if (!gap) { ringPart(s, a0, a1, ROAD - LANE, ROAD + LANE, TOP, TOP + 0.03, gray ? TINT.gray2 : TINT.road); ringPart(s, a0 + 3, a0 + 9, ROAD - 0.012, ROAD + 0.012, TOP + 0.03, TOP + 0.034, TINT.line, { n: 1, glow: 0.2 }); } else { ringPart(s, a0, a0 + 3.2, ROAD - LANE, ROAD + LANE, TOP, TOP + 0.03, gray ? TINT.gray2 : TINT.road, { n: 1 }); ringPart(s, a1 - 3.2, a1, ROAD - LANE, ROAD + LANE, TOP, TOP + 0.03, gray ? TINT.gray2 : TINT.road, { n: 1 }); ringPart(s, a0 + 3.2, a1 - 3.2, ROAD - LANE, ROAD + LANE, TOP - 0.01, TOP + 0.01, gray ? TINT.dark : TINT.jelly, { n: 1, glow: gray ? 0 : 0.35 }); }
    const busy = apart((a0 + a1) / 2, MEET) < 24, spots = [[0.72, 0.5], [1.03, 0.24], [1.03, 0.76], [1.84, 0.16], [1.84, 0.5], [1.84, 0.84], ...(busy ? [[0.8, 0.12], [0.82, 0.88], [1.97, 0.33], [1.97, 0.67]] : [])];
    spots.forEach(([r, u], q) => {
      const a = a0 + u * STEP, p = pieceAt(a, r), h = U.hash(k, q, 21), g = U.hash(k, q, 22), [x, , z] = at(a, r, 0), y = TOP + 0.03; if (wet(a, r) || (h < 0.12 && !busy)) return; s.move(x, y, z, a * DEG + (r < ROAD ? 0 : Math.PI));
      if (gray) { const tall = r > ROAD ? 0.13 + 0.06 * g : p === 2 ? 0.16 + 0.14 * g : p === 1 ? 0.3 + 0.35 * g : 0.17 + 0.09 * g; s.box(0, tall / 2, 0, 0.15, tall, 0.15, q % 2 ? TINT.gray : TINT.gray2, { bevel: 0.004 }); return; }
      if (p === 0) { const w = 0.15 + 0.05 * g, tall = 0.13 + 0.07 * g, wall = g > 0.5 ? TINT.ginger : TINT.ginger2; s.box(0, tall / 2, 0, w, tall, w * 0.9, wall, { bevel: 0.012 }); s.middle = [0, tall, 0]; const e = w * 0.62, f = w * 0.56, up = tall + w * 0.62; for (const m of [-1, 1]) { s.face([[m * e, tall - 0.012, -f], [m * e, tall - 0.012, f], [0, up, f], [0, up, -f]], q % 2 ? TINT.pink2 : TINT.cream); s.face([[-e, tall - 0.012, m * f], [e, tall - 0.012, m * f], [0, up, m * f]], TINT.cream2); } s.middle = [0, 0, 0]; for (const m of [-1, 1]) s.box(m * w * 0.24, tall * 0.55, w * 0.455, 0.036, 0.045, 0.01, TINT.window, { bevel: 0.002, glow: 1.6 }); s.move(x, y + up - 0.01, z).turned([[0, -0.02], [0.022, 0], [0, 0.03]], 6, TINT.red).move(); }
      else if (p === 1) { const floors = r > ROAD ? 1 + Math.floor(g * 1.6) : 4 + Math.floor(g * 3), w = 0.15; for (let f = 0; f < floors; f++) { s.box(0, 0.045 + f * 0.095, 0, w - f * 0.008, 0.075, w - f * 0.008, f % 2 ? TINT.vanilla : TINT.cream, { bevel: 0.01 }).box(0, 0.09 + f * 0.095, 0, w + 0.012 - f * 0.008, 0.016, w + 0.012 - f * 0.008, h > 0.55 ? TINT.lilac : TINT.blue2, { bevel: 0.004 }); for (const m of [-1, 1]) s.box(m * 0.035, 0.048 + f * 0.095, w / 2 - f * 0.004, 0.03, 0.036, 0.008, TINT.window, { bevel: 0.002, glow: 1.7 }); } s.move(x, y + floors * 0.095, z).turned([[0.055, 0], [0.05, 0.025], [0, 0.1]], 8, h > 0.55 ? TINT.pink2 : TINT.red).move(); }
      else if (g < 0.62 || r > ROAD) { const w = 0.075 + 0.035 * h; s.turned([[w, 0], [w * 1.04, w * 0.35], [w * 0.72, w * 1.25], [w * 0.28, w * 1.72], [0, w * 1.8]], 10, [TINT.mint2, TINT.yellow, TINT.lilac, TINT.red][q % 4]); }
      else { rod(s, [0, 0, 0], [0, 0.22, 0], 0.012, TINT.white); s.move(x, y + 0.28, z).turned([[0, -0.085], [0.06, -0.06], [0.085, 0], [0.06, 0.06], [0, 0.085]], 10, [TINT.red, TINT.cream, TINT.red, TINT.cream]).move(); }
      s.move();
    });
    s.move(); if (done) for (const u of [0.25, 0.75]) { const a = a0 + u * STEP; if (wet(a, ROAD)) continue; const [x, , z] = at(a, ROAD + 0.22, 0), [ix, , iz] = at(a, ROAD + 0.12, 0), y = TOP + 0.03; rod(s, [x, y, z], [x, y + 0.2, z], 0.009, TINT.white, { n: 5 }); rod(s, [x, y + 0.2, z], [ix, y + 0.22, iz], 0.009, TINT.red, { n: 5 }); s.move(ix, y + 0.2, iz).turned([[0, -0.022], [0.022, 0], [0, 0.022]], 6, TINT.window, { glow: 2.6 }).move(); }
    return s.build();
  }
  function icing(k) { const s = new Glow.Solid(), a0 = k * STEP; ringPart(s, a0, a0 + STEP, CORE, RIM, TOP, TOP + 0.1, TINT.cream); for (let q = 0; q < 2; q++) { const p = at(a0 + (q + 0.5) * STEP / 2, RIM - 0.13, TOP + 0.1); s.move(...p, a0).turned([[0.13, 0], [0.135, 0.04], [0.08, 0.12], [0.03, 0.18], [0, 0.21]], 10, q ? TINT.cream : TINT.glaze, { smooth: false, wobble: (n) => (n % 2 ? 0.82 : 1) }).move(); } for (let q = 0; q < 9; q++) { const [x, , z] = at(a0 + STEP * U.hash(k, q, 31), lerp(CORE + 0.12, RIM - 0.35, Math.sqrt(U.hash(k, q, 32))), 0); s.move(x, TOP + 0.108, z, U.hash(k, q, 33) * 6).box(0, 0, 0, 0.065, 0.02, 0.02, [TINT.red, TINT.blue2, TINT.yellow, TINT.mint2][q % 4], { bevel: 0.006 }).move(); } return s.build(); }
  function bridge(gray) { const s = new Glow.Solid(), one = gray ? TINT.gray : TINT.biscuit, two = gray ? TINT.gray2 : TINT.biscuit2, n = 9, h = (u) => TOP + 0.03 + Math.sin(u * Math.PI) * 0.075; for (let k = 0; k < n; k++) { const a = RIVER - 5.6 + (k + 0.5) / n * 11.2, y = h((k + 0.5) / n); s.move(...at(a, ROAD, y), a * DEG).box(0, 0, 0, 0.034, 0.025, 0.36, k % 2 ? one : two, { bevel: 0.006 }).move(); for (const q of [-1, 1]) if (k % 2 === 0) rod(s, at(a, ROAD + q * 0.18, y), at(a, ROAD + q * 0.18, y + 0.075), 0.011, two, { n: 5 }); if (k) for (const q of [-1, 1]) rod(s, at(RIVER - 5.6 + (k - 0.5) / n * 11.2, ROAD + q * 0.18, h((k - 0.5) / n) + 0.07), at(a, ROAD + q * 0.18, y + 0.07), 0.01, one, { n: 5 }); } return s.build(); }
  function carShape() { const s = new Glow.Solid(); s.box(0, 0.05, 0, 0.13, 0.055, 0.22, TINT.red, { bevel: 0.02 }).box(0, 0.095, -0.012, 0.11, 0.055, 0.12, TINT.cream, { bevel: 0.022 }); for (const x of [-1, 1]) { for (const z of [-0.07, 0.07]) rod(s, [x * 0.05, 0.028, z], [x * 0.075, 0.028, z], 0.03, TINT.dark, { n: 10 }).move(); s.box(x * 0.042, 0.055, 0.112, 0.03, 0.022, 0.01, TINT.window, { bevel: 0.003, glow: 3 }).box(x * 0.042, 0.055, -0.112, 0.026, 0.018, 0.01, TINT.red, { bevel: 0.003, glow: 1.4 }); } return s.build(); }
  function table() { const s = new Glow.Solid(); s.turned([[0.9, -0.5], [0.62, -0.42], [0.22, -0.34], [0.2, -0.14], [0.5, -0.07], [2.55, -0.06], [2.62, -0.02], [2.6, 0.012], [2.45, -0.005], [0, -0.005]], 64, [TINT.plate2, TINT.plate, TINT.plate, TINT.plate, TINT.plate2, TINT.plate, TINT.white, TINT.plate, TINT.plate, TINT.plate]); return s.build(); }

  const LENS = 31, EYE = [0, 4.55, 6.1], AIM = [0, 0.42, 0.16], CLOSE = [[0.5, 4.1, 4.5], [0.1, 0.75, 0.82]], HOLD = 8; // the knife stands a little to the right of the front
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(g), c, 1.14), 0.0) * (1.0 - dot(q, q) * 0.7); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 40), time = { value: 0 }; camera.position.set(...EYE); camera.lookAt(...AIM);
    scene.add(new T.HemisphereLight(0xdfe4ff, 0xa87a86, 1.25)); const key = new T.DirectionalLight(0xffe0ba, 2.5); key.position.set(-3.6, 6, 3.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 14 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 3; scene.add(key); const rim = new T.DirectionalLight(0xff9ad0, 0.9); rim.position.set(4, 2.5, -4); scene.add(rim);
    const put = (geometry, material, parent = scene) => { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    yield; const cloth = new Glow.Solid(); cloth.middle = [0, -9, 0]; cloth.face([[-14, -0.5, -9], [14, -0.5, -9], [14, -0.5, 7], [-14, -0.5, 7]], TINT.cloth); put(cloth.build(), Glow.clay({ grain: 0.12, scale: 16, rim: [0, 0, 0], color: 'vec2 sq = step(0.5, fract(vSpot.xz * 0.9)); diffuseColor.rgb *= 0.55 + 0.32 * (sq.x + sq.y); diffuseColor.rgb *= 1.0 - 0.75 * smoothstep(3.0, 8.0, length(vSpot.xz));' }));
    const glossy = Glow.clay({ grain: 0.03, scale: 12, rough: 0.35, rim: [0.12, 0.12, 0.18] }), sponge = Glow.clay({ grain: 0.09, scale: 14, rough: 0.6, rim: [0.12, 0.08, 0.09] }), candy = Glow.clay({ grain: 0.1, scale: 24, rough: 0.55, rim: [0.1, 0.07, 0.1] }); put(table(), glossy);
    const cake = new T.Object3D(); scene.add(cake); const core = new Glow.Solid(); core.turned([[CORE - 0.006, 0], [CORE - 0.006, TOP + 0.1], [CORE * 0.8, TOP + 0.16], [0, TOP + 0.18]], 28, [TINT.cream, TINT.cream, TINT.glaze, TINT.glaze]); put(core.build(), candy, cake);
    const sectors = [];
    for (let k = 0; k < SECTORS; k++) { yield; const group = new T.Object3D(); cake.add(group); sectors.push({ group, body: put(body(k), sponge, group), rough: put(city(k, false), candy, group), done: put(city(k, true), candy, group), top: put(icing(k), candy, group) }); }
    yield; const home = sectors[Math.floor(RIVER / STEP)].group, bridges = [put(bridge(true), candy, home), put(bridge(false), candy, home)], car = put(carShape(), glossy, cake), small = put(carShape(), glossy, cake);
    const stick = (k) => { const s = new Glow.Solid(); for (let q = 0; q < 8; q++) s.turned([[0.034, q * 0.04], [0.034, q * 0.04 + 0.04]], 10, q % 2 ? [TINT.red, TINT.blue2, TINT.mint2, TINT.lilac][k] : TINT.white); rod(s, [0, 0.32, 0], [0, 0.36, 0], 0.006, TINT.dark, { n: 4 }); return s.build(); }, candles = [0, 1, 2, 3].map((k) => { const m = put(stick(k), candy, cake); m.position.set(Math.cos(k * TAU / 4 + 0.4) * 0.19, TOP + 0.13, Math.sin(k * TAU / 4 + 0.4) * 0.19); return m; });
    yield; const knife = new Glow.Solid(); knife.middle = [0, 0, 0]; const edge = [[0, 0, -1.3], [0, 0, 0.35], [0, 0.2, 0.5], [0, 0.2, -1.05]]; for (const q of [-1, 1]) { knife.middle = [-q, 0, 0]; knife.face(edge.map(([, y, z]) => [q * 0.008 * (y > 0 ? 1.6 : 0.2), y, z]), TINT.steel, 0.12); } knife.middle = [0, 0, 0]; knife.box(0, 0.13, 0.86, 0.055, 0.1, 0.72, TINT.choc, { bevel: 0.02 }); const blade = put(knife.build(), Glow.clay({ grain: 0.02, rough: 0.25, metal: 0.4, rim: [0.3, 0.3, 0.4] }));
    const lines = Glow.lines(120, W, VIEW), dots = Glow.sprites(900); scene.add(lines, dots); return { view, scene, camera, time, cake, sectors, bridges, car, small, candles, blade, lines, dots };
  });

  // ---------------------------------------------------------------- the picture
  // Where the car is: on the road, on the bridge, or in the jelly.
  // A slice comes out toward the visitor and turns its cut side to the front.
  const TURNED = 1.12;
  function away(S, v, lift) { const mid = S.out[1] * STEP + STEP / 2, p = at(mid, 1.25, 0), a = TURNED * lift, c = Math.cos(a), q = Math.sin(a), x = v[0] - p[0], z = v[2] - p[2], o = at(mid, 0.55 * lift, 0); return [p[0] + c * x + q * z + o[0], v[1] + 0.92 * lift, p[2] + c * z - q * x + o[2]]; }
  function park(mesh, a, y, tip) { mesh.position.set(...at(a, ROAD, TOP + 0.03 + y)); mesh.rotation.set(tip, a * DEG + Math.PI / 2, 0, 'YXZ'); }
  const over = (a) => { const u = (wrap(a - RIVER + 180) - 180) / 11.2 + 0.5; return u > 0 && u < 1 ? Math.sin(u * Math.PI) * 0.09 : 0; };
  function render(ctx, S) {
    const s = build(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { t, turn, car } = S.show, { lines, dots } = s; lines.begin(); dots.begin(); s.cake.rotation.y = -(turn - HOLD) * DEG; const mix = (a, b) => a.map((v, k) => lerp(v, b[k], ease(S.show.near))); s.camera.position.set(...mix(EYE, CLOSE[0])); s.camera.lookAt(...mix(AIM, CLOSE[1])); s.camera.updateMatrixWorld();
    const world = (v) => { const a = -(turn - HOLD) * DEG, c = Math.cos(a), q = Math.sin(a); return [c * v[0] + q * v[2], v[1], c * v[2] - q * v[0]]; };
    const lift = ease(S.lift), mid = S.out ? S.out[1] * STEP + STEP / 2 : 0;
    s.sectors.forEach((q, k) => {
      const v = S.shown[k], out = S.out?.includes(k) ? lift : 0, moved = (v) => (out ? away(S, v, out) : v); q.group.position.set(...moved([0, 0, 0])); q.group.rotation.y = TURNED * out; const pop = (x) => { const u = clamp(x, 0, 1) - 1; return 1 + u * u * (2.6 * u + 1.6); };
      q.top.visible = v < 1; q.top.scale.set(1, Math.max(0.001, 1 - ease(v)), 1); q.top.position.y = TOP * ease(v) * 0.999; q.rough.visible = v > 0.35 && v < 1.6; const low = v < 1 ? pop((v - 0.35) / 0.65) : 1 - ease((v - 1) / 0.5); q.rough.scale.y = Math.max(0.01, low); q.rough.position.y = TOP * (1 - q.rough.scale.y); q.done.visible = v > 1.4; q.done.scale.y = Math.max(0.01, pop((v - 1.4) / 0.6)); q.done.position.y = TOP * (1 - q.done.scale.y);
      if (v > 1.02 && v < 1.98) for (let n = 0; n < 7; n++) { const u = (v - 1 + U.hash(n, k)) % 1, p = world(moved(at((k + U.hash(n, k, 2)) * STEP, lerp(0.6, 2, U.hash(n, k, 3)), TOP + u * 0.6))); dots.put(p[0], p[1], p[2], 0.035 * (1 - u) + 0.01, light([C.yellow, C.pink, C.teal][n % 3], 2), 1 - u, n % 2 ? DOT.glow : DOT.square, { turn: t * 5 + n }); }
    });
    const near = S.shown[Math.floor(RIVER / STEP)], built = S.bridge && near > 0.9; s.bridges[0].visible = built && near < 1.5; s.bridges[1].visible = built && near >= 1.5;
    // candles are the months that are left
    s.candles.forEach((m, k) => { const on = k < S.left; m.visible = true; m.scale.y = on ? 1 : 0.55; const p = world([m.position.x, m.position.y + 0.42 * m.scale.y, m.position.z]); if (on) { const f = 0.9 + 0.2 * U.noise1(t * 7, k); dots.put(p[0], p[1], p[2], 0.05 * f, light('#ffcf5a', 3.4), 1, DOT.glow, { tall: 1.9 }); dots.put(p[0], p[1], p[2], 0.24 * f, light('#ff9a3c', 0.9), 0.5); } else for (let n = 0; n < 3; n++) { const v = (t * 0.35 + n / 3) % 1; dots.put(p[0] + Math.sin(v * 5 + k) * 0.04, p[1] + v * 0.45, p[2], 0.03 + 0.06 * v, [0.5, 0.48, 0.55], (1 - v) * 0.35, DOT.puff, { solid: 1 }); } });
    // the knife, and the slice it would cut
    const plan = S.phase === 'plan', cut = plan && can(S, 'slice'); s.blade.visible = cut; if (cut) { const c = (middle(S) * STEP + STEP / 2 - turn + HOLD), y = TOP + 0.16, e = [c - 22.5, c + 22.5]; const bob = Math.sin(t * 2.4) * 0.03; s.blade.position.set(...at(e[1], 1.32, y + 0.12 + bob)); s.blade.rotation.set(0.12, e[1] * DEG, 0, 'YXZ'); for (const a of e) { lines.put(at(a, CORE, y), at(a, RIM + 0.02, y), 4, [2.6, 2.2, 1.1], 0.95); lines.put(at(a, RIM + 0.05, y), at(a, RIM + 0.05, 0.05), 4, [2.6, 2.2, 1.1], 0.8); } for (let n = 0; n < 12; n++) lines.put(at(lerp(e[0], e[1], n / 12), RIM + 0.05, y), at(lerp(e[0], e[1], (n + 1) / 12), RIM + 0.05, y), 4, [2.6, 2.2, 1.1], 0.95); }
    // the taste of a slice: a car that can only go as far as the slice does
    s.small.visible = Boolean(S.out) && S.phase === 'slice' && S.wait > 1.5; if (s.small.visible) { const u = S.show.taste, a = mid + (u - 0.5) * 36, p = away(S, at(a, ROAD, TOP + 0.03 + over(a)), lift); park(s.small, a, 0, 0); s.small.position.set(...p); s.small.rotation.y += TURNED * lift + (S.show.back ? Math.PI : 0); }
    s.car.scale.setScalar(1.6); s.small.scale.setScalar(1.6); s.car.visible = Boolean(car); if (car) { park(s.car, car.a, car.y + (S.bridge ? over(car.a) : 0), car.tip); if (car.splash > 0) { const p = world(at(RIVER, ROAD, TOP)); for (let n = 0; n < 30; n++) { const v = (car.splash + U.hash(n, 7) * 0.35) % 0.75, w = U.hash(n, 5) * TAU, g = 0.5 + U.hash(n, 6); dots.put(p[0] + Math.cos(w) * v * g * 0.5, p[1] + v * 1.5 * g - v * v * 2.4, p[2] + Math.sin(w) * v * g * 0.5, 0.045, light('#58c8f5', 1.3), clamp(1.4 - v * 1.5, 0, 1), DOT.disc, { solid: 1 }); } } }
    for (let n = 0; n < 46; n++) { const depth = U.hash(n, 41), x = -7 + 14 * U.hash(n, 42), y = 0.2 + 3 * U.hash(n, 43); dots.put(x, y - 1.4, -5.5 - 2 * depth, 0.14 + 0.24 * U.hash(n, 44), light([C.pink, C.yellow, C.violet, C.blue][n % 4], 0.5), 0.24 + 0.12 * Math.sin(t * 0.6 + n), DOT.disc); }
    if (S.phase === 'end' && !S.found.length) for (let n = 0; n < 90; n++) { const v = (S.wait * (0.35 + 0.2 * U.hash(n, 51)) - U.hash(n, 52) * 0.6); if (v < 0 || v > 1) continue; dots.put(-3 + 6 * U.hash(n, 53), 3.4 - v * 3.6, 1.6 * U.hash(n, 54), 0.04, light([C.yellow, C.good, C.pink, C.blue][n % 4], 1.2), 1, DOT.square, { solid: 1, turn: t * 4 + n, tall: 0.4 + 0.6 * Math.abs(Math.sin(t * 5 + n)) }); }
    lines.end(); dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.28, expose: 1.14, time: t });
    S.face = (v) => { const p = world(v); return GL.toScreen(p, s.camera, 0, 0, W, VIEW); };
  }

  // ---------------------------------------------------------------- the controls
  const BUTTONS = [{ key: 'draft', x: 8, w: 200, name: 'Rough draft', cost: '1 month' }, { key: 'slice', x: 216, w: 208, name: 'Cut this slice', cost: '2 months' }, { key: 'ship', x: 432, w: 200, name: 'Ship the game', cost: '' }].map((b) => ({ ...b, y: H - 60, h: 52 }));
  const inside = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  function overlay(ctx, S, I) {
    const m = I?.mouse, say = S.phase === 'plan' ? `${S.left} ${S.left === 1 ? 'month' : 'months'} left` : S.say; if (say) pill(ctx, 12, 12, say, { size: 17, color: S.phase === 'plan' ? C.yellow : S.tone });
    if (S.fps && ['slice', 'drive'].includes(S.phase) && (S.phase === 'drive' || S.wait > 1.5)) { const slow = S.fps < TARGET, text = String(S.fps); ctx.fillStyle = C.bg + 'dd'; ctx.beginPath(); ctx.roundRect(W - 142, 12, 130, 60, 14); ctx.fill(); if (slow) { ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.stroke(); } U.text(ctx, text, W - 88, 53, slow ? C.bad : C.good, 34, 'right'); U.text(ctx, 'frames', W - 82, 38, C.ink, 13); U.text(ctx, 'a second', W - 82, 54, C.ink, 13); ctx.lineWidth = 1; }
    if (S.out && S.phase === 'slice' && S.wait > 0.9 && S.face) { LAYERS.forEach(([name, a, b]) => { const q = S.face(away(S, at(S.out[0] * STEP, 1.3, (a + b) / 2), ease(S.lift))); if (!q) return; ctx.font = U.font(16, 700); ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = C.bg; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.strokeText(name, q[0], q[1] + 5); ctx.fillStyle = C.ink; ctx.fillText(name, q[0], q[1] + 5); ctx.lineWidth = 1; }); }
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    QUESTIONS.forEach((q, k) => { const x = 8 + k * 157, w = 152, state = S.know[q.key], color = state === 'good' ? C.good : state === 'bad' ? C.bad : state === 'part' ? C.yellow : C.line; ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, VIEW + 8, w, 58, 11); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = state ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1; q.name.forEach((line, n) => U.text(ctx, line, x + 11, VIEW + 31 + n * 21, state ? C.ink : C.mute, 15)); const cx = x + w - 17, cy = VIEW + 25; if (state === 'good') { ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx - 1, cy + 5); ctx.lineTo(cx + 7, cy - 6); ctx.stroke(); } else if (state === 'bad') { ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 5, cy - 5); ctx.lineTo(cx + 5, cy + 5); ctx.moveTo(cx + 5, cy - 5); ctx.lineTo(cx - 5, cy + 5); ctx.stroke(); } else U.text(ctx, '?', cx, cy + 6, state ? color : C.mute, 17, 'center'); ctx.lineWidth = 1; });
    if (S.phase === 'end') { const b = { x: 8, y: H - 60, w: W - 16, h: 52 }; ctx.fillStyle = C.good; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill(); U.text(ctx, 'Bake it again', W / 2, b.y + 33, C.bg, 19, 'center'); return; }
    for (const b of BUTTONS) { const on = b.key === 'ship' ? S.phase === 'plan' && (S.slices > 0 || S.drafted) : can(S, b.key), hot = on && S.mine && m?.inside && inside(m, b), tone = b.key === 'ship' ? C.good : b.key === 'slice' ? C.yellow : C.blue; ctx.fillStyle = hot ? tone : C.bg2; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill(); ctx.strokeStyle = on ? tone : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1; U.text(ctx, b.name, b.x + b.w / 2, b.y + (b.cost ? 23 : 33), hot ? C.bg : on ? C.ink : C.mute, 17, 'center'); if (b.cost) U.text(ctx, b.key === 'draft' && S.drafted ? 'done' : b.cost, b.x + b.w / 2, b.y + 42, hot ? C.bg : C.mute, 14.5, 'center'); }
  }

  // The visitor who plays by itself first cuts where it is pretty, and later drafts, reads the map and cuts where three pieces meet.
  function direct(S, dt) {
    if (S.phase !== 'plan') { S.think = 0; return; } S.think += dt; const good = S.visit % 2, aim = good ? MEET : 75, spin = () => { const d = wrap(aim - S.turn + 180) - 180; S.turn = wrap(S.turn + clamp(d, -1, 1) * Math.min(Math.abs(d), 75 * dt)); return Math.abs(d) < 1; };
    if (good && !S.drafted) { if (S.think > 1) draft(S); return; } if (S.slices) { if (S.think > 1.1) ship(S); return; } if (S.think > 0.6 && spin() && S.think > 1.6) slice(S);
  }

  define('vertical-slice', {
    h: H, fidelity: 'playable',
    modelNote: 'The game, its months and its speeds are made up. A place where three pieces of a city have to be in memory at once is the case that the first Saints Row ran into, and 12 frames a second lies in the range its team saw. How a slice and a draft share out the questions is simplified: a real slice can also leave its own questions open.',
    play: { controls: 'turn the cake', tap: 'Tap' },
    hint: 'Drag the cake to choose where the knife goes. You have four months before the game ships. A slice takes two of them. It bakes one piece through every layer, and a small car tests how it plays and runs there. A rough draft takes one month and covers the whole cake in gray, which shows whether the game holds together and where the pieces of the city lie. Then ship the game, and the car drives all the way round. Try to ship it without a surprise for the players. Keys: left and right to turn, 1, 2 and 3 for the buttons.',
    watch: 'The knife cuts one piece of the game through every layer, and a small car tests it. The piece plays as meant, and it runs. Then the whole game ships, and the players find two problems in places nobody had tested. A slice only answers for the place where it was cut.',
    params: [],
    init() { const S = { t: 0, turn: 60, speed: 0, mine: false, visit: 0, think: 0, tick: 0, tone: C.ink, near: 0, show: { t: 0, turn: 60, near: 0, car: null, taste: 0.5 }, drag: null }; begin(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.wait += dt; const m = I.mouse; if (S.mine === I.auto) { S.mine = !I.auto; S.visit = 0; begin(S); S.speed = 0; }
      if (S.mine) {
        I.pinned = true; if (m.clicked) { if (S.phase === 'end') { if (m.y > H - 64) begin(S); } else for (const b of BUTTONS) if (inside(m, b)) ({ draft, slice, ship })[b.key](S); if (m.y < VIEW) S.drag = m.x; }
        else if (S.drag != null && m.down) { const d = m.x - S.drag; S.drag = m.x; if (S.phase === 'plan' || S.phase === 'end') { S.turn -= d * 0.32; S.speed = lerp(S.speed, -d * 0.32 / Math.max(dt, 0.004), 0.3); } } else S.drag = null;
        if (S.drag == null && ['plan', 'end'].includes(S.phase)) { S.turn += S.speed * dt; S.speed *= Math.exp(-dt * 4); for (const [key, way] of [['ArrowLeft', -1], ['ArrowRight', 1]]) if (I.keys.has(key)) S.turn += way * 60 * dt; }
        [draft, slice, ship].forEach((go, k) => { if (I.pressed.has(`Digit${k + 1}`)) go(S); }); if (S.phase === 'end' && I.pressed.has('Space')) begin(S);
      } else direct(S, dt);
      if (S.phase === 'draft') { S.state = S.state.map((v, k) => (S.wait * 26 > k ? Math.max(v, 1) : v)); S.turn += 34 * dt * (1 - ease(S.wait / 3.2)); S.say = S.wait < 1.4 ? 'Everything, in gray' : 'The road had a gap at the river. Fixed.'; S.tone = S.wait < 1.4 ? C.ink : C.good; if (S.wait > 3.6) { S.phase = 'plan'; S.speed = 0; } }
      if (S.phase === 'slice') {
        const back = S.wait > 5.2; S.lift = clamp(S.lift + (back ? -1.6 : 1.1) * dt, 0, 1); if (S.wait > 0.25) for (const k of S.out) S.state[k] = 2; S.turn += clamp(wrap(S.out[1] * STEP + STEP / 2 - S.turn + 180) - 180, -40 * dt, 40 * dt); const u = (S.wait - 1.5) / 3.4; S.taste = 0.5 + 0.5 * Math.sin(u * TAU - Math.PI / 2); S.back = Math.cos(u * TAU - Math.PI / 2) < 0; S.fps = speedAt(S, S.out[1] * STEP + STEP / 2 + (S.taste - 0.5) * 36); if (S.wait > 1.5) S.low = Math.min(S.low ?? 99, S.fps);
        const bad = S.worst < TARGET; S.say = S.wait < 1.5 ? 'One piece, through every layer' : bad && S.low < TARGET ? 'Three pieces of the city meet here. Too slow.' : S.gapped ? 'The road had a gap at the river. Fixed.' : 'It plays as meant, and it runs. Here.'; S.tone = S.wait < 1.5 ? C.ink : bad && S.low < TARGET ? C.bad : C.good; if (S.wait > 1.5) S.know.runs = bad ? (S.low < TARGET ? 'bad' : S.know.runs) : S.know.runs === 'good' ? 'good' : 'part';
        if (back && S.lift === 0) { if (bad) { S.budget = true; S.know.runs = 'good'; } S.phase = 'plan'; S.out = null; S.low = 99; S.fps = 0; S.speed = 0; }
      }
      if (S.phase === 'finish') { const from = middle(S); S.state = S.state.map((v, k) => (((k - from + SECTORS) % SECTORS) < S.wait * 14 ? 2 : v)); S.say = 'Building the rest of the game'; S.tone = C.ink; if (S.wait > 2.4) { S.phase = 'drive'; S.wait = 0; S.gone = 0; S.car = { a: RIVER + 32, y: 0, tip: 0, splash: 0, v: 0, sunk: 0 }; S.say = 'Launch day'; S.said = 0; } const d = wrap(RIVER + 32 - S.turn + 180) - 180; S.turn += clamp(d, -200 * dt, 200 * dt); }
      if (S.phase === 'drive') {
        const c = S.car, into = !S.bridge && apart(c.a, RIVER) < 2.5; S.fps = speedAt(S, c.a); S.said -= dt; if (S.said <= 0) { S.say = 'Launch day'; S.tone = C.ink; }
        if (into || c.sunk) { if (!c.sunk) { S.found.push('gap'); S.know.whole = 'bad'; } c.sunk += dt; c.splash += dt; c.tip = Math.min(0.55, c.sunk * 3); c.y = -Math.min(0.09, c.sunk * 0.4) + Math.sin(c.sunk * 9) * 0.012; S.say = 'Players found this: no bridge'; S.tone = C.bad; S.said = 1.6; if (c.sunk > 1.6) { c.sunk = 0; c.splash = 0; c.a += 9; S.gone += 9; c.y = c.tip = 0; } }
        else { c.v = toward(c.v, 36, 3, dt); c.a += c.v * dt; S.gone += c.v * dt; if (S.fps < TARGET) { if (!S.found.includes('slow')) { S.found.push('slow'); S.know.runs = 'bad'; } S.say = 'Players found this: 12 frames a second'; S.tone = C.bad; S.said = 0.8; } }
        S.turn = toward(S.turn, S.turn + (wrap(c.a - 6 - S.turn + 180) - 180), 5, dt); if (S.gone > 352) { S.phase = 'end'; S.wait = 0; S.car = { ...c }; for (const q of QUESTIONS) if (S.know[q.key] !== 'bad') { if (q.key === 'whole' || q.key === 'runs' || S.slices) S.know[q.key] = 'good'; } const n = S.found.length; S.say = n ? `Shipped. The players found ${n === 1 ? 'one problem' : 'two problems'}.` : 'Shipped, and no surprise for anybody'; S.tone = n ? C.yellow : C.good; }
      }
      if (S.phase === 'end' && !S.mine && S.wait > 4.5) { S.visit++; begin(S); }
      S.near = clamp(S.near + (S.phase === 'drive' ? 0.9 : -0.9) * dt, 0, 1);
      S.state.forEach((v, k) => { S.shown[k] = S.shown[k] < v ? Math.min(v, S.shown[k] + dt * 1.7) : v; });
      // Where the game runs slowly the picture does too: it only moves on when the next frame is ready.
      S.tick += dt; const slow = S.fps && S.fps < TARGET && (S.phase === 'drive' || S.phase === 'slice'); if (!slow || S.tick >= 1 / S.fps) { S.tick = 0; S.show = { t: S.t, turn: S.turn, near: S.near, car: S.car && { ...S.car }, taste: S.taste ?? 0.5, back: S.back }; }
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); overlay(ctx, S, I);
      U.captions = [{ color: C.ink, caption: S.phase === 'end' ? (S.found.length ? 'What no test asked, the players find. Name the question first, then choose where to cut.' : S.knew ? 'The draft showed where three pieces of the city meet, and the slice was cut there.' : 'The slice was cut where three pieces of the city meet, before anybody had seen the map. That took luck.') : S.phase === 'drive' ? 'The car drives through the whole game, also through the parts that nobody tested.' : S.phase === 'slice' ? 'A slice shows how the game feels and what a piece of it costs. It says nothing about the places it does not contain.' : S.drafted ? 'The draft shows the map. Three colors are three pieces of the city, and each has to be loaded before the car gets there.' : 'You cannot see under the icing yet. A slice shows one place finished, and a draft shows every place rough.' }];
    },
  });
})();
