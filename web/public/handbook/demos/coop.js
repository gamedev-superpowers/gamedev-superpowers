// needs: knead
// Idle and offline progress: a chicken farm in an egg that closes like a powder box. The lid is the game. Shut it, turn the
// alarm clock as far as you like, forward or back, and open it again. Four rules decide what the time away was worth.
(() => {
  const { U, GL, Glow, Knead, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const { ease, toward, mixed, orb, slab, inside, box, button } = Knead;
  const W = U.W, VIEW = 404, PANEL = 188, H = VIEW + PANEL, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the rules
  const BASE = 10, GROWTH = 1.07, HENS = 20, LONGEST = 7 * 86400, TICK = 1 / 60;
  const cost = (k) => BASE * GROWTH ** k, bulk = (k, n) => cost(k) * (GROWTH ** n - 1) / (GROWTH - 1);
  const canBuy = (k, eggs) => (eggs < cost(k) ? 0 : Math.floor(Math.log(eggs * (GROWTH - 1) / cost(k) + 1) / Math.log(GROWTH) + 1e-9));
  // What each rule pays for `away` seconds, and how many steps it takes to work it out.
  const RULES = [
    { key: 'none', name: 'Pay nothing', tone: C.mute, pay: () => ({ eggs: 0, steps: 0 }) },
    { key: 'replay', name: 'Replay it', tone: C.yellow, pay: (away, rate) => ({ eggs: rate * Math.max(0, away), steps: Math.max(0, Math.round(away / TICK)) }) },
    { key: 'trust', name: 'Trust clock', tone: C.bad, pay: (away, rate) => ({ eggs: rate * away, steps: 1 }) },
    { key: 'clamp', name: 'Limit it', tone: C.good, pay: (away, rate) => ({ eggs: rate * clamp(away, 0, LONGEST), steps: 1 }) },
  ];
  const short = (v) => { const a = Math.abs(v), sign = v < 0 ? '-' : ''; if (a < 1000) return `${sign}${Math.floor(a)}`; const k = Math.min(4, Math.floor(Math.log10(a) / 3 + 1e-9)), q = a / 1000 ** k; return `${sign}${q < 100 ? (Math.floor(q * 10) / 10).toFixed(1) : Math.floor(q)}${['', 'K', 'M', 'B', 'T'][k]}`; };
  const span = (s) => { const a = Math.abs(s), sign = s < -30 ? '-' : ''; return a < 3570 ? `${sign}${Math.round(a / 60)} min` : a < 86000 ? `${sign}${(a / 3600).toFixed(a < 36000 ? 1 : 0)} hours` : `${sign}${(a / 86400).toFixed(1)} days`; };

  // ---------------------------------------------------------------- shapes
  const tint = T && Object.fromEntries(Object.entries({ shell: '#ff9db0', shell2: '#ffc4c8', pearl: '#fff0ea', gold: '#ffc83d', grass: '#7cc84a', grass2: '#4f9e3a', path: '#e8cc90', water: '#4ab8e0', barn: '#d8382c', barn2: '#a82820', roof: '#6a4a5a', white: '#fffdf6', wood: '#c08850', wood2: '#9a6438', hay: '#f0c850', hen: '#fffaf2', wing: '#f0dcc4', comb: '#e8302c', beak: '#ffae2a', leg: '#f08a2a', ink: '#201418', egg: '#ffeedd', mint: '#58c8b4', mint2: '#2f9a8c', face: '#fff8e4', brass: '#f0b840', sky: '#5cc0f0', sky2: '#c8f0ff', leaf: '#3f9a46', bark: '#7a5236', red: '#e8302c' }).map(([k, v]) => [k, light(v)]));
  const SHELL = [-0.95, 0, 0], RIM = 0.62, RX = 2.15, RZ = 1.72, HINGE = -RZ * 0.97;
  // The outline of the egg from above: a little wider at the front.
  const edge = (a) => { const c = Math.cos(a), s = Math.sin(a), n = 2.25; return 1 / (Math.abs(c / RX) ** n + Math.abs(s / RZ) ** n) ** (1 / n); };
  // Rings of the outline, from [scale, height, color]. out = 1 shades the outside, -1 the inside.
  function loft(s, rings, out = 1, n = 72, glow = 0) {
    const at = (k, [q, y]) => { const a = k / n * TAU, r = edge(a) * q; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
    const lean = rings.map((_, j) => { const a = rings[Math.max(0, j - 1)], b = rings[Math.min(rings.length - 1, j + 1)]; return [b[1] - a[1], -(b[0] - a[0]) * 1.9]; });
    const up = (k, j) => { const a = k / n * TAU, [d, y] = lean[j]; return unit([Math.cos(a) * d * out, y * out, Math.sin(a) * d * out]); };
    for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < n; k++) for (const [a, b] of out > 0 ? [[k, j], [k + 1, j + 1], [k + 1, j], [k, j], [k, j + 1], [k + 1, j + 1]] : [[k, j], [k + 1, j], [k + 1, j + 1], [k, j], [k + 1, j + 1], [k, j + 1]]) s.push(at(a, rings[b]), up(a, b), rings[b][2], glow);
    return s;
  }
  const hill = (x, z) => RIM - 0.1 + 0.05 * Math.sin(x * 2.1 + 1) * Math.cos(z * 2.6) + 0.16 * Math.exp(-((x + 0.95) ** 2 + (z + 0.75) ** 2) * 1.6);
  const BARN = [-1.0, -0.72], POND = [1.05, 0.62];
  function* farm() {
    const s = new Glow.Solid(), g = new T.BufferGeometry(), pos = [], col = [], idx = [], N = 60, M = 20;
    for (let j = 0; j <= M; j++) for (let k = 0; k <= N; k++) { const a = k / N * TAU, r = edge(a) * 0.93 * j / M, x = Math.cos(a) * r, z = Math.sin(a) * r, wet = Math.hypot((x - POND[0]) / 1.35, z - POND[1]) < 0.36, y = hill(x, z) - (wet ? 0.05 : 0); pos.push(x, y, z); const way = Math.abs(z + 0.05 - 0.35 * Math.sin(x * 1.4)) < 0.15; col.push(...(wet ? tint.water : way ? mixed(tint.path, tint.grass, U.vnoise(x * 5, z * 5, 3) - 0.3) : mixed(tint.grass, tint.grass2, U.vnoise(x * 3, z * 3, 5) * 1.6 - 0.4))); }
    for (let j = 0; j < M; j++) for (let k = 0; k < N; k++) { const a = j * (N + 1) + k, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('glow', new T.BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
    yield; const [bx, bz] = BARN, by = hill(bx, bz) - 0.04; s.box(bx, by + 0.28, bz, 0.72, 0.56, 0.5, tint.barn, { bevel: 0.02 }); for (const q of [-1, 1]) { s.middle = [bx, by + 0.5, bz]; s.face([[bx + q * 0.43, by + 0.52, bz + 0.33], [bx + q * 0.43, by + 0.52, bz - 0.33], [bx, by + 0.9, bz - 0.33], [bx, by + 0.9, bz + 0.33]], tint.roof); s.face([[bx + q * 0.36, by + 0.55, bz + 0.251], [bx - q * 0.36, by + 0.55, bz + 0.251], [bx, by + 0.86, bz + 0.251]], tint.barn); } s.middle = [0, 0, 0];
    s.box(bx, by + 0.2, bz + 0.255, 0.3, 0.38, 0.02, tint.white, { bevel: 0.006 }); s.box(bx, by + 0.19, bz + 0.262, 0.24, 0.34, 0.02, tint.ink, { bevel: 0.006 }); s.box(bx, by + 0.62, bz + 0.258, 0.13, 0.13, 0.02, tint.white, { bevel: 0.005 }); for (const q of [-1, 1]) s.box(bx + q * 0.35, by + 0.28, bz + 0.25, 0.03, 0.52, 0.02, tint.white, { bevel: 0.004 });
    for (const [x, z, h] of [[1.35, -0.72, 0.75], [0.95, -1.05, 0.55], [-1.65, 0.05, 0.42]]) { const y = hill(x, z); s.move(x, y, z).turned([[0.06, 0], [0.045, h * 0.5]], 8, tint.bark).move(); for (let q = 0; q < 4; q++) orb(s, x + (q % 2 ? 0.12 : -0.1) * h, y + h * (0.6 + q * 0.13), z + (q > 1 ? 0.06 : -0.05), h * (0.28 - q * 0.02), q % 2 ? tint.leaf : tint.grass2, 0, 9); }
    for (let k = 0; k < 7; k++) { const x = 0.15 + k * 0.14, z = -1.2 - 0.02 * k, y = hill(x, z); s.box(x, y + 0.12, z, 0.035, 0.24, 0.035, tint.white, { bevel: 0.006 }); if (k) for (const q of [0.1, 0.18]) s.box(x - 0.07, y + q, z, 0.14, 0.025, 0.02, tint.white, { bevel: 0.004 }); }
    for (let k = 0; k < 26; k++) { const a = U.hash(k, 1) * TAU, r = edge(a) * (0.55 + 0.33 * U.hash(k, 2)), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x - bx, z - bz) < 0.6 || Math.hypot(x - POND[0], z - POND[1]) < 0.55) continue; orb(s, x, hill(x, z) + 0.035, z, 0.028, [tint.white, tint.gold, tint.shell][k % 3], 0.1, 6); }
    return { ground: g, things: s.build() };
  }
  function henShape() {
    const s = new Glow.Solid(); orb(s, 0, 0.17, 0, 0.115, tint.hen, 0, 12, 0.95); orb(s, 0, 0.2, -0.08, 0.075, tint.hen, 0, 9, 0.9); for (const q of [-1, 0, 1]) s.box(q * 0.03, 0.27 - Math.abs(q) * 0.02, -0.15, 0.03, 0.11, 0.05, tint.wing, { bevel: 0 });
    orb(s, 0, 0.3, 0.075, 0.066, tint.hen, 0, 11, 1.1); s.box(0, 0.38, 0.075, 0.02, 0.05, 0.09, tint.comb, { bevel: 0 }); s.box(0, 0.3, 0.15, 0.032, 0.026, 0.05, tint.beak, { bevel: 0 }); s.box(0, 0.262, 0.135, 0.02, 0.035, 0.02, tint.comb, { bevel: 0 });
    for (const q of [-1, 1]) { s.box(q * 0.044, 0.318, 0.128, 0.022, 0.026, 0.02, tint.ink, { bevel: 0 }); orb(s, q * 0.105, 0.17, -0.01, 0.055, tint.wing, 0, 8, 0.9); s.box(q * 0.045, 0.035, 0.01, 0.018, 0.08, 0.018, tint.leg, { bevel: 0 }); s.box(q * 0.045, 0.006, 0.03, 0.04, 0.012, 0.06, tint.leg, { bevel: 0 }); }
    return s.build();
  }
  const CLOCK = [2.55, 1.12, 0.35], DIAL = 0.92;
  function clockShapes() {
    const s = new Glow.Solid(), R = DIAL; slab(s, () => R, [[0, -0.34, tint.mint2], [0.86, -0.34, tint.mint2], [1.0, -0.22, tint.mint], [1.08, 0.0, tint.mint], [1.08, 0.12, tint.mint], [1.0, 0.18, tint.pearl], [0.93, 0.16, tint.brass], [0.9, 0.08, tint.brass], [0.89, 0.07, tint.face], [0, 0.07, tint.face]], 60);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, big = k % 3 === 0, r = 0.74; slab(s, () => (big ? 0.052 : 0.028), [[1, 0.075, big ? tint.mint2 : tint.ink], [0, 0.09, big ? tint.mint2 : tint.ink]], 12, { x: Math.sin(a) * r, y: Math.cos(a) * r }); }
    for (const q of [-1, 1]) { const x = q * 0.52, y = 1.02; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, b = (k + 1) / 14 * TAU; for (let j = 0; j < 4; j++) { const p = (t, u) => { const v = u / 4 * Math.PI / 2, r = Math.cos(v) * 0.27, h = Math.sin(v) * 0.23, lx = Math.cos(t) * r, ly = h, lz = Math.sin(t) * r, c = Math.cos(-q * 0.5), d = Math.sin(-q * 0.5); return [x + lx * c - ly * d, y + lx * d + ly * c, lz - 0.04]; }; s.middle = [x, y, -0.04]; s.face([p(a, j), p(b, j), p(b, j + 1), p(a, j + 1)], tint.brass); } } s.middle = [0, 0, 0]; orb(s, x + q * 0.13, y + 0.23, -0.04, 0.05, tint.mint, 0, 8); s.box(q * 0.55, -0.98, 0, 0.14, 0.34, 0.16, tint.mint2, { bevel: 0.05 }); }
    s.box(0, 1.16, -0.04, 0.05, 0.22, 0.05, tint.pearl, { bevel: 0.01 }); orb(s, 0, 1.3, -0.04, 0.085, tint.pearl, 0, 10);
    const hand = (len, w, c, z) => { const h = new Glow.Solid(); h.middle = [0, len / 2, z - 1]; h.face([[-w, -0.1, z], [w, -0.1, z], [w * 0.7, len * 0.8, z], [0, len, z], [-w * 0.7, len * 0.8, z]], c); h.middle = [0, 0, 0]; return h; }; const cap = hand(0.42, 0.055, tint.ink, 0.13); slab(cap, () => 0.075, [[1, 0.13, tint.red], [0, 0.17, tint.red]], 16);
    return { body: s.build(), hour: cap.build(), minute: hand(0.68, 0.035, tint.red, 0.115).build() };
  }

  // Where hen number k stands: on the grass, then on the rim, on the roof, and at last all over the table.
  const SPOTS = (() => {
    const list = []; for (let k = 0; list.length < 40 && k < 400; k++) { const a = k * 2.39996, r = Math.sqrt((k + 0.5) / 62) * 0.9, q = edge(a) * r, x = Math.cos(a) * q, z = Math.sin(a) * q; if (r > 0.88 || Math.hypot(x - BARN[0], z - BARN[1]) < 0.52 || Math.hypot((x - POND[0]) / 1.3, z - POND[1]) < 0.4 || Math.hypot(x + 0.15, z - 0.55) < 0.32) continue; list.push([x, hill(x, z), z, 0]); }
    const grass = list.length; for (let k = 0; k < 34; k++) { const a = Math.PI * (-0.06 + 1.12 * k / 33), r = edge(a) * 0.985; list.push([Math.cos(a) * r, RIM + 0.03, Math.sin(a) * r, 1]); }
    for (let k = 0; k < 6; k++) list.push([BARN[0], hill(...BARN) + 0.84, BARN[1] - 0.28 + k * 0.11, 1]); list.push([-0.15, hill(-0.15, 0.55) + 0.64, 0.55, 1]);
    for (let k = 0; list.length < 210 && k < 900; k++) { const x = -3.9 + 6.6 * U.hash(k, 41) + 0.95, z = -0.6 + 3.5 * U.hash(k, 42), a = Math.atan2(z, x); if (Math.hypot(x, z) < edge(a) * 1.13 || Math.hypot(x + SHELL[0] - CLOCK[0], z - CLOCK[2]) < 0.75) continue; if (list.slice(grass + 41).some((p) => Math.hypot(p[0] - x, p[2] - z) < 0.2)) continue; list.push([x, 0, z, 2]); } return { list, grass };
  })();

  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'uniform float uGray; vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(vec3(g), c, 1.12 * (1.0 - uGray * 0.85)); return max(c, 0.0) * (1.0 - dot(q, q) * 0.7) * (1.0 - 0.25 * uGray); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(31, W / VIEW, 0.5, 60), time = { value: 0 }, hour = { value: 9 }; camera.position.set(0.3, 5.5, 9.0); camera.lookAt(0.15, 1.3, -0.1); camera.updateMatrixWorld();
    const sky = new T.HemisphereLight(0xd8ecff, 0xc8a080, 1.2); scene.add(sky); const sun = new T.DirectionalLight(0xffe4b8, 3.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 1, far: 22 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.018; sun.shadow.radius = 4; scene.add(sun);
    // a window behind the table: the sky outside follows the alarm clock
    scene.add(Glow.cover(`uniform float uTime, uHour; void main() { vec2 q = vAt; float a = (uHour - 6.0) / 12.0 * 3.14159, up = sin(a), day = smoothstep(-0.15, 0.35, up), dusk = exp(-pow(up * 3.2, 2.0));
      vec3 c = mix(mix(vec3(0.02, 0.03, 0.12), vec3(0.05, 0.08, 0.24), q.y), mix(vec3(0.62, 0.86, 1.0), vec3(0.16, 0.48, 0.88), smoothstep(0.6, 1.0, q.y)), day); c = mix(c, vec3(1.0, 0.45, 0.22), dusk * 0.6 * smoothstep(1.05, 0.65, q.y));
      vec2 g = q * vec2(1.58, 1.0); float star = step(0.985, hash(floor(g * 70.0))) * smoothstep(0.5, 0.1, length(fract(g * 70.0) - 0.5)); c += star * (1.0 - day) * (0.6 + 0.4 * sin(uTime * 3.0 + g.x * 90.0));
      vec2 s = vec2(0.79 - 0.62 * cos(a), 0.60 + 0.36 * up), m = vec2(0.79 + 0.62 * cos(a), 0.60 - 0.36 * up); c += vec3(3.0, 2.2, 1.0) * smoothstep(0.052, 0.046, length(g - s)) * step(-0.2, up) + vec3(0.9, 0.6, 0.25) * exp(-9.0 * length(g - s)) * day; float moon = smoothstep(0.045, 0.040, length(g - m)) * (1.0 - smoothstep(0.042, 0.037, length(g - m - vec2(0.018, 0.010)))); c += vec3(1.0, 0.95, 0.75) * moon * step(up, 0.2);
      float cl = smoothstep(0.55, 0.8, fbm(vec2(g.x * 3.5 + uTime * 0.015 + uHour * 0.12, g.y * 6.0))); c = mix(c, mix(vec3(0.10, 0.12, 0.24), vec3(1.0, 0.98, 0.95), day), cl * 0.6);
      float h1 = 0.69 + 0.035 * sin(g.x * 5.0 + 1.0) + 0.02 * sin(g.x * 11.0); c = mix(c, mix(vec3(0.02, 0.05, 0.08), vec3(0.22, 0.52, 0.24), day), smoothstep(0.003, -0.003, q.y - h1));
      vec3 wall = mix(vec3(0.10, 0.08, 0.16), vec3(0.98, 0.72, 0.50), 0.18 + 0.72 * day); vec3 wood = mix(vec3(0.16, 0.14, 0.22), vec3(1.0, 0.95, 0.86), 0.15 + 0.85 * day); float x = abs(fract(q.x * 2.0) - 0.5); c = mix(c, wood, step(0.478, x) * step(0.02, q.x) * step(q.x, 0.98)); c = mix(c, wood, step(q.y, 0.665));
      c = mix(c, wall * (0.85 + 0.15 * step(0.5, fract(q.x * 60.0))), step(0.968, abs(q.x - 0.5) * 2.0)); gl_FragColor = vec4(c, 1.0); }`, { uTime: time, uHour: hour }));
    const clay = Glow.clay({ grain: 0.08, scale: 14, rough: 0.6, rim: [0.12, 0.11, 0.09] }), gloss = Glow.clay({ grain: 0.0, rough: 0.22, rim: [0.32, 0.22, 0.24] }), put = (g, m = clay, parent = scene, cast = true) => { const q = new T.Mesh(g.build ? g.build() : g, m); q.castShadow = cast; q.receiveShadow = true; parent.add(q); return q; };
    yield; const top = new Glow.Solid(); top.box(0.2, -0.15, 0.4, 13, 0.3, 7.6, tint.wood, { bevel: 0.05 }); put(top, Glow.clay({ grain: 0.05, scale: 20, rough: 0.6, rim: [0.02, 0.02, 0.02], color: '{ float plank = floor(vSpot.z * 1.1 + 0.3), run = vSpot.x * 0.7 + plank * 3.7; float ring = noise2(vec2(run, vSpot.z * 14.0)) * 0.5 + noise2(vec2(run * 3.0, vSpot.z * 46.0)) * 0.3; diffuseColor.rgb = mix(vec3(0.62, 0.34, 0.17), vec3(0.34, 0.15, 0.065), ring) * (0.88 + 0.2 * hash2(vec2(plank, 2.0))) * (0.45 + 0.55 * smoothstep(0.0, 0.03, abs(fract(vSpot.z * 1.1 + 0.3) - 0.5) * -1.0 + 0.5)); }' }), scene, false);
    yield; // the egg
    const shell = new T.Group(); shell.position.set(...SHELL); scene.add(shell); const low = new Glow.Solid(), P = tint.shell, Q = tint.shell2, G = tint.gold; loft(low, [[0, 0.0, P], [0.62, 0.0, P], [0.8, 0.05, P], [0.93, 0.2, P], [0.99, 0.4, P], [1.0, RIM - 0.1, P], [1.015, RIM - 0.09, G], [1.015, RIM - 0.015, G], [1.0, RIM, Q], [0.95, RIM + 0.005, Q], [0.935, RIM - 0.03, Q], [0.93, RIM - 0.3, Q]]); put(low, gloss, shell);
    const lid = new T.Group(); lid.position.set(0, RIM + 0.02, HINGE); shell.add(lid); const up = new Glow.Solid(), dome = (k) => [Math.cos(k * Math.PI / 2) ** 0.8, 0.12 + Math.sin(k * Math.PI / 2) * 0.98]; loft(up, [[0.95, 0, Q], [1.0, 0.005, Q], [1.015, 0.02, G], [1.015, 0.09, G], [1.0, 0.1, P], ...[0.08, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.88, 0.95, 1].map((k) => [...dome(k), P])]); loft(up, [[0.95, 0, Q], [0.94, 0.12, tint.sky2], ...[0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9, 1].map((k) => { const [r, y] = dome(k); return [r * 0.94, y * 0.95, mixed(tint.sky2, tint.sky, k * 1.4)]; })], -1, 72, 0.12);
    for (const [x, z, r] of [[-1.2, 0.75, 0.2], [-0.95, 0.8, 0.26], [-0.68, 0.75, 0.18], [1.1, -0.35, 0.2], [1.35, -0.3, 0.16], [0.85, -0.3, 0.15]]) { const a = Math.atan2(z, x), q = Math.hypot(x, z) / edge(a), k = Math.acos(Math.min(1, (q / 0.94) ** 1.25)) / (Math.PI / 2); orb(up, x, (0.12 + Math.sin(k * Math.PI / 2) * 0.98) * 0.95 - 0.13, z, r, tint.white, 0.25, 12, 0.3); }
    up.data.position = up.data.position.map((v, k) => (k % 3 === 2 ? v - HINGE : v)); put(up, gloss, lid); const chick = henShape(), knob = put(chick, Glow.clay({ grain: 0, rough: 0.25, metal: 0.35, color: 'diffuseColor.rgb = vec3(1.0, 0.58, 0.06);', rim: [0.4, 0.25, 0.08] }), lid); knob.position.set(0, 1.08, -HINGE); knob.scale.setScalar(1.7); knob.rotation.y = 0.35;
    const pin = new Glow.Solid(); for (const q of [-1, 1]) pin.box(q * 0.55, RIM, HINGE - 0.04, 0.5, 0.14, 0.12, G, { bevel: 0.05 }); pin.box(0, RIM - 0.02, RZ + 0.05, 0.34, 0.14, 0.08, G, { bevel: 0.035 }); put(pin, gloss, shell);
    yield; const land = yield* farm(); put(land.ground, clay, shell, false); const things = put(land.things, clay, shell);
    yield; const hero = Knead.robot(); hero.root.position.set(-0.15, hill(-0.15, 0.55), 0.55); hero.root.scale.setScalar(0.62); shell.add(hero.root);
    yield; const hens = new T.InstancedMesh(chick, Glow.clay({ grain: 0.02, rough: 0.7, rim: [0.2, 0.18, 0.15] }), SPOTS.list.length); hens.castShadow = hens.receiveShadow = true; hens.frustumCulled = false; shell.add(hens);
    const oval = new Glow.Solid(); oval.turned([[0, -0.075], [0.04, -0.064], [0.066, -0.03], [0.07, 0.0], [0.06, 0.04], [0.035, 0.076], [0, 0.09]], 12, tint.egg); const eggs = new T.InstancedMesh(oval.build(), Glow.clay({ grain: 0.02, rough: 0.35, rim: [0.18, 0.15, 0.12] }), EGGS); eggs.castShadow = eggs.receiveShadow = true; eggs.frustumCulled = false; eggs.count = 0; for (let k = 0; k < EGGS; k++) eggs.setColorAt(k, new T.Color(...[[1, 0.72, 0.48], [0.92, 0.55, 0.32], [1, 0.86, 0.66], [0.62, 0.9, 0.95]][Math.floor(U.hash(k, 8) * 4)])); scene.add(eggs);
    yield; const c = clockShapes(), alarm = new T.Group(); alarm.position.set(...CLOCK); alarm.rotation.set(-0.2, -0.2, 0); scene.add(alarm); put(c.body, gloss, alarm); const hands = [put(c.hour, clay, alarm), put(c.minute, clay, alarm)];
    const lamp = new T.PointLight(0xffd090, 0, 5, 1.5); lamp.position.set(0, 1.5, 0.3); shell.add(lamp); const dots = Glow.sprites(300); scene.add(dots); return { view, scene, camera, time, hour, sky, sun, shell, lid, things, hero, hens, eggs, alarm, hands, lamp, dots, o: new T.Object3D() };
  });

  // ---------------------------------------------------------------- the eggs that fly about
  const EGGS = 420; let turnCount = 0;
  const egg = (S, p, v, more) => { if (S.loose.length >= EGGS) S.loose.shift(); S.loose.push({ p, v, a: U.hash(++turnCount, 3) * TAU, b: U.hash(turnCount, 4) * TAU, spin: 4 + 6 * U.hash(turnCount, 5), t: 0, ...more }); };
  const floorAt = (x, z) => { const a = Math.atan2(z - SHELL[2], x - SHELL[0]), r = Math.hypot(z - SHELL[2], x - SHELL[0]) / edge(a); return r < 0.93 ? hill(x - SHELL[0], z) + 0.07 : r < 1.05 ? RIM + 0.07 : 0.07; };
  function burst(S, much) { const n = Math.round(clamp(Math.log10(Math.max(1, much)) * 52, 8, 400)); S.shoot = n; S.shootAll = n; }
  function moveEggs(S, dt) {
    if (S.shoot > 0) { const n = Math.min(S.shoot, Math.ceil(S.shootAll * dt / 0.9)); S.shoot -= n; for (let k = 0; k < n; k++) { const a = Math.random() * TAU, out = 0.4 + Math.random() * 2.6; egg(S, [SHELL[0] + (Math.random() - 0.5) * 2, 0.9 + Math.random() * 0.4, (Math.random() - 0.5) * 1.4], [Math.cos(a) * out * 1.25, 4 + Math.random() * 3.4, Math.abs(Math.sin(a)) * out * 0.95 - 0.5], {}); } }
    for (const e of S.loose) {
      e.t += dt; if (e.home) { const u = clamp((e.t - e.wait) / 0.7, 0, 1), q = ease(u); if (!e.from) e.from = [...e.p]; e.p = e.from.map((v, k) => lerp(v, e.home[k], q)); e.p[1] += Math.sin(q * Math.PI) * 1.1; e.a += dt * 6; e.size = u > 0.85 ? (1 - u) / 0.15 : 1; if (u >= 1) e.gone = true; continue; }
      if (e.rest) continue; e.v[1] -= 13 * dt; for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt; e.a += e.spin * dt; const y = floorAt(e.p[0], e.p[2]) + (e.lift ?? (e.lift = Math.random() ** 3 * 0.22)); if (e.p[1] < y) { e.p[1] = y; if (Math.abs(e.v[1]) < 1.2) { e.rest = true; e.a = Math.PI / 2 + (Math.random() - 0.5) * 0.5; } e.v = [e.v[0] * 0.55, -e.v[1] * 0.34, e.v[2] * 0.55]; e.spin *= 0.5; } if (e.p[2] > 4.4 || e.p[0] < -5.4 || e.p[0] > 5) e.gone = true;
    }
    S.loose = S.loose.filter((e) => !e.gone);
  }
  const sendHome = (S, to) => S.loose.forEach((e, k) => { if (e.home) return; e.home = to(k); e.wait = U.hash(k, 9) * 0.5; e.t = 0; e.from = null; });
  const inFarm = (k) => { const p = SPOTS.list[k % SPOTS.grass]; return [SHELL[0] + p[0], p[1] + 0.12, p[2]]; };

  // ---------------------------------------------------------------- what happens
  const say = (S, text, tone = C.ink) => { S.say = text; S.tone = tone; };
  function fresh(S) { Object.assign(S, { hens: HENS, eggs: 60, all: 60, open: true, away: 0, goal: 0, wall: 9, frozen: null, result: null, loose: [], shoot: 0, lastLay: 0, news: 0, before: null, trips: S.trips || 0, broke: 0 }); say(S, 'The farm runs while the lid is open', C.good); }
  function buy(S, n) { if (!S.open || S.frozen) return; const can = canBuy(S.hens, S.eggs); if (!can) { say(S, S.eggs < 0 ? 'You owe eggs now' : 'Not enough eggs yet', C.bad); return; } const many = Math.min(n, can), was = S.hens; S.eggs -= bulk(S.hens, many); S.hens += many; S.eggs = Math.max(0, S.eggs); S.hop = 1; sendHome(S, () => [SHELL[0] + BARN[0], 1.0, BARN[1] + 0.3]); if (many > 1) say(S, `${many} hens for all of it. The next costs ${short(cost(S.hens))}`, C.yellow); else say(S, `Hen ${was + 1}. The next costs 7% more`, C.yellow); }
  function shut(S) { if (!S.open || S.frozen) return; S.open = false; S.away = 0; S.goal = 0; S.result = null; S.shoot = 0; sendHome(S, inFarm); say(S, 'The game is closed. Turn the clock', C.info); }
  function skip(S, seconds) { if (S.open) return; S.goal = clamp(S.goal + seconds, -40 * 86400, 40 * 86400); }
  function reopen(S) {
    if (S.open || Math.abs(S.goal - S.away) > 60) return; const rule = RULES[S.rule], paid = rule.pay(S.away, S.hens); S.open = true; S.trips++; S.result = { away: S.away, rule: S.rule, ...paid, ready: false };
    if (rule.key === 'replay' && paid.steps > 1000) { S.frozen = { done: 0, all: paid.steps, t: 0 }; say(S, 'Replaying every frame you missed', C.yellow); } else { S.settle = 0.55; say(S, 'What was the time away worth?', C.info); }
  }
  function payOut(S) {
    const r = S.result, key = RULES[r.rule].key; r.ready = true; S.eggs += r.eggs; if (key === 'none') { say(S, `${span(r.away)} away, and nothing waited for you`, C.mute); return; } if (r.away < -30) { if (r.eggs < 0) { S.broke = 1; for (let k = 0; k < 130; k++) egg(S, [-4.6 + U.hash(k, 51) * 9, 0.1, 0.9 + U.hash(k, 52) * 2.6], [0, 0, 0], { home: inFarm(k), wait: U.hash(k, 53) * 1.1 }); say(S, 'Negative time: the hens take eggs back', C.bad); } else say(S, 'The clock went back, so it pays 0. Not less', C.good); return; }
    burst(S, r.eggs); if (key === 'trust' && r.away > LONGEST) say(S, 'Any date you like, paid in full', C.bad); else if (key === 'clamp' && r.away > LONGEST) say(S, 'Paid for seven days, the longest it allows', C.good); else if (key === 'replay') say(S, 'The same eggs, after a long wait', C.yellow); else say(S, `Welcome back! ${short(r.eggs)} eggs`, C.good);
  }
  const wallHour = (S) => (((S.wall + S.away / 3600) % 24) + 24) % 24;

  // ---------------------------------------------------------------- the picture
  function render(ctx, S) {
    const s = build(); if (!s) { Knead.noGL(ctx, VIEW); return; }
    const t = S.live, { dots, o } = s, wide = S.lid, h = wallHour(S), up = Math.sin((h - 6) / 12 * Math.PI), day = ease((up + 0.15) / 0.5), dusk = Math.exp(-((up * 3.2) ** 2)); dots.begin(); s.time.value = S.t; s.hour.value = h;
    s.sun.color.setRGB(lerp(0.45, 1, day), lerp(0.55, lerp(0.86, 0.55, dusk), day), lerp(1, lerp(0.68, 0.3, dusk), day)); s.sun.intensity = lerp(0.8, 3.0, day); s.sun.position.set(-4.5 * Math.cos((h - 6) / 12 * Math.PI) * (day > 0.5 ? 1 : -1) * 0.8 - 1.5, 7, 5.5); s.sky.intensity = lerp(0.42, 1.25, day); s.sky.color.setRGB(lerp(0.4, 0.85, day), lerp(0.5, 0.93, day), 1); s.lamp.intensity = (1 - day) * 9 * wide;
    s.lid.rotation.x = -lerp(0, 1.92, wide) - Math.sin(clamp(S.knock, 0, 1) * 9) * 0.03 * S.knock; s.shell.scale.set(1 + 0.02 * S.knock, 1 - 0.05 * S.knock, 1 + 0.02 * S.knock); const wob = S.open ? 0 : Math.sin(S.t * 2.2) * 0.008; s.shell.rotation.z = wob;
    s.things.scale.y = lerp(0.5, 1, ease(wide * 1.4 - 0.2)); s.hands[0].rotation.z = -h / 12 * TAU; s.hands[1].rotation.z = -(h % 1) * TAU; const ring = !S.open && Math.abs(S.goal - S.away) > 60 ? 1 : 0; s.alarm.rotation.z = Math.sin(S.t * 50) * 0.012 * ring; s.alarm.position.y = CLOCK[1] + 0.03 * ring * Math.abs(Math.sin(S.t * 30));
    // hens: one mesh drawn many times. While the lid shuts, those outside run in.
    const n = Math.min(S.shownHens, SPOTS.list.length), dull = S.result?.ready && RULES[S.result.rule].key === 'none' ? 1 : 0; for (let k = 0; k < n; k++) { const p = SPOTS.list[k], q = SPOTS.list[k % SPOTS.grass], u = p[3] ? ease(wide * 2.2 - 1.1 - U.hash(k, 6) * 0.1) : 1, born = clamp(S.shownHens - k, 0, 1), beat = t * (1.6 + U.hash(k, 2)) + k * 1.7, peck = Math.max(0, Math.sin(beat)) ** 6, jump = Math.max(0, Math.sin(t * 7 + k * 0.9)) * (S.hop * 0.35 + S.cheer * 0.25) + Math.sin(clamp(u, 0, 1) * Math.PI) * 0.7; o.position.set(lerp(q[0], p[0], u), lerp(q[1], p[1], u) + jump, lerp(q[2], p[2], u)); o.rotation.set(peck * 0.7 * (1 - dull), U.hash(k, 7) * 2.4 - 1.2 + Math.sin(t * 0.5 + k) * 0.5 + (p[3] === 1 ? 0 : 0), S.broke > 0 ? Math.sin(t * 24 + k) * 0.12 * S.broke : 0); o.scale.setScalar((0.95 + 0.25 * U.hash(k, 8)) * Math.max(0.01, born) * (p[3] ? lerp(0.4, 1, u) : 1)); o.scale.y *= 1 - 0.3 * dull; o.updateMatrix(); s.hens.setMatrixAt(k, o.matrix); } s.hens.count = Math.max(0, Math.ceil(n)); s.hens.instanceMatrix.needsUpdate = true;
    S.loose.forEach((e, k) => { o.position.set(...e.p); o.rotation.set(e.a, e.b, 0); o.scale.setScalar(e.size ?? 1); o.updateMatrix(); s.eggs.setMatrixAt(k, o.matrix); }); s.eggs.count = S.loose.length; s.eggs.instanceMatrix.needsUpdate = true;
    const glad = S.cheer > 0.2; s.hero.pose({ t, arm: glad ? [2.7 + Math.sin(t * 9) * 0.3, 2.7 - Math.sin(t * 9) * 0.3] : S.broke > 0.2 ? [2.2, 2.2] : [0.3, 0.3 + 1.6 * Math.max(0, Math.sin(t * 0.7)) ** 4], look: [Math.sin(t * 0.6) * 0.4, -0.1], blink: (t % 3.6) < 0.1 || dull > 0, squint: glad ? 0.6 : 0, wind: 0.25 }); s.hero.root.position.y = hill(-0.15, 0.55) + (glad ? Math.abs(Math.sin(t * 7)) * 0.14 : 0); s.hero.root.rotation.y = Math.sin(t * 0.3) * 0.3 + 0.1;
    if (!S.open && wide < 0.1) for (let k = 0; k < 3; k++) { const u = (S.t * 0.35 + k / 3) % 1; dots.put(SHELL[0] + 0.5 + u * 0.7 + Math.sin(u * 7 + k) * 0.08, 1.7 + u * 1.2, 0.2, 0.05 + 0.08 * u, [1.0, 0.95, 1.2], Math.sin(u * Math.PI) * 0.8, DOT.ring); }
    if (S.cheer > 0) for (let k = 0; k < 26; k++) { const a = k * 2.4, u = 1 - S.cheer; dots.put(SHELL[0] + Math.cos(a) * (0.5 + u * 3), 1.2 + u * 2.4 - u * u * 2.6 + U.hash(k, 3) * 0.6, Math.sin(a) * u * 1.6 + 0.3, 0.1 + 0.08 * U.hash(k, 4), light('#ffd76a', 1.8), S.cheer * 0.8); }
    dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.24, expose: 0.95, time: S.t, extra: { uGray: S.gray } }); s.shell.updateMatrixWorld(true); const mid = s.lid.localToWorld(new T.Vector3(0, 0.75, -HINGE - 0.15)).toArray(); S.sign = GL.toScreen(mid, s.camera, 0, 0, W, VIEW); S.dial = GL.toScreen(CLOCK, s.camera, 0, 0, W, VIEW);
  }

  // ---------------------------------------------------------------- the panel
  const ROW = (n, y, h, gap = 6) => Array.from({ length: n }, (_, k) => ({ k, x: 8 + k * ((W - 16 + gap) / n), y, w: (W - 16 + gap) / n - gap, h })), TOP = ROW(3, VIEW + 7, 49), SHUT = ROW(4, VIEW + 7, 49), WAYS = ROW(4, VIEW + 88, 42), SKIPS = [8 * 3600, 4 * 86400, -86400];
  function big(ctx, text, x, y, size, ink, around = C.bg) { ctx.font = U.font(size, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.2; ctx.strokeStyle = around; ctx.strokeText(text, x, y); ctx.fillStyle = ink; ctx.fillText(text, x, y); ctx.lineWidth = 1; }
  function overlay(ctx, S, I) {
    const m = S.mine ? I?.mouse : null, over = (b) => Boolean(m?.inside && inside(m, b)), free = S.open && !S.frozen, moving = Math.abs(S.goal - S.away) > 60;
    if (S.sign && S.lid > 0.75) { ctx.globalAlpha = clamp((S.lid - 0.75) * 5, 0, 1); big(ctx, short(S.eggs), S.sign[0], S.sign[1] + 8, 46, S.eggs < 0 ? C.bad : C.ink); big(ctx, `${S.hens} hens`, S.sign[0], S.sign[1] + 34, 20, C.yellow); ctx.globalAlpha = 1; }
    if (S.dial && !S.open) big(ctx, Math.abs(S.away) < 30 ? 'turn me' : `${S.away > 0 ? '+' : ''}${span(S.away)}`, S.dial[0], S.dial[1] + 116, 25, S.away < -30 ? C.bad : C.yellow);
    pill(ctx, 12, 12, S.say, { size: 20, color: S.tone });
    if (S.frozen) { const x = 262, y = 262; ctx.fillStyle = C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(x - 170, y - 58, 340, 116, 16); ctx.fill(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; ctx.globalAlpha = 0.15 + 0.85 * (((k / 10 - S.t * 1.1) % 1 + 1) % 1); U.circle(ctx, x - 128 + Math.cos(a) * 20, y - 10 + Math.sin(a) * 20, 4.5, C.ink); } ctx.globalAlpha = 1; U.text(ctx, `Frame ${short(S.frozen.done)}`, x - 88, y - 14, C.ink, 22); U.text(ctx, `of ${short(S.frozen.all)}`, x - 88, y + 13, C.mute, 20); box(ctx, { x: x - 150, y: y + 30, w: 300, h: 12 }, C.grid, null, 0, 6); box(ctx, { x: x - 150, y: y + 30, w: Math.max(12, 300 * S.frozen.done / S.frozen.all), h: 12 }, C.yellow, null, 0, 6); }
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    if (S.open) { const can = canBuy(S.hens, S.eggs); button(ctx, TOP[0], ['Buy a hen', `${short(cost(S.hens))} eggs`], { off: !free || !can, tone: C.yellow, size: 20, hot: over(TOP[0]) }); button(ctx, TOP[1], ['Spend it all', can ? `+${can} ${can === 1 ? 'hen' : 'hens'}` : 'no hens yet'], { off: !free || !can, on: free && can > 5, tone: C.yellow, size: 20, hot: over(TOP[1]) }); button(ctx, TOP[2], S.frozen ? 'Not responding' : 'Close the game', { off: !free, tone: C.info, size: 20, hot: over(TOP[2]) }); }
    else { ['+8 hours', '+4 days', '-1 day'].forEach((q, k) => button(ctx, SHUT[k], q, { tone: k === 2 ? C.bad : C.yellow, size: 20, hot: over(SHUT[k]) })); button(ctx, SHUT[3], 'Open it', { on: !moving, off: moving, tone: C.info, size: 20, hot: over(SHUT[3]) }); }
    U.text(ctx, 'When you come back, the game will', 12, VIEW + 79, C.mute, 17); RULES.forEach((r, k) => button(ctx, WAYS[k], r.name, { on: S.rule === k, tone: r.tone, size: 19, hot: over(WAYS[k]) }));
    const r = S.result, base = VIEW + 163; if (r?.ready) { const cells = [['away', span(r.away), r.away < -30 ? C.bad : C.ink], ['steps', short(r.steps), r.steps > 1e3 ? C.bad : C.ink], ['paid', short(r.eggs), r.eggs < 0 ? C.bad : r.eggs ? C.good : C.mute]]; cells.forEach(([name, v, ink], k) => { const x = 12 + k * 212; U.text(ctx, name, x, base, C.mute, 18); U.text(ctx, v, x + [52, 54, 46][k], base, ink, 22); }); } else U.text(ctx, S.open ? `${S.hens} hens lay ${S.hens} eggs a second` : ['It forgets the time away', 'It plays all the frames you missed, one by one', 'It pays rate x time, whatever the clock says', 'It pays rate x time, from 0 up to 7 days'][S.rule], 12, base, C.ink, 20);
    Knead.drawHand(ctx, S.hand);
  }

  // The visitor who plays alone.
  const at = (b) => [b.x + b.w * 0.6, b.y + b.h * 0.66], press = (b, rest = 0.5) => [['to', at(b)], ['tap'], ['rest', rest]];
  const TOUR = [['rest', 1.2], ...press(TOP[2], 0.9), ...press(SHUT[1]), ['still'], ...press(SHUT[3], 3.4), ...press(TOP[1], 3), ...press(TOP[2], 0.7), ...press(SHUT[1]), ['still'], ...press(SHUT[3], 3.2), ...press(TOP[1], 3), ...press(TOP[2], 0.7), ...press(SHUT[2]), ['still'], ...press(SHUT[3], 2.8),
    ...press(WAYS[2], 0.8), ...press(TOP[2], 0.7), ...press(SHUT[2]), ['still'], ...press(SHUT[3], 4), ...press(WAYS[1], 0.8), ...press(TOP[2], 0.7), ...press(SHUT[1]), ['still'], ...press(SHUT[3], 0.6), ['still'], ['rest', 3], ...press(WAYS[0], 0.8), ...press(TOP[2], 0.7), ...press(SHUT[0]), ['still'], ...press(SHUT[3], 3.4), ['again']];
  function direct(S, dt) {
    const h = S.hand; Knead.stepHand(h, dt, true); h.down = S.think > 0 && S.tapped; S.think -= dt; if (S.think > 0 || h.u < 1) return; S.tapped = false; const [what, a] = TOUR[S.tour % TOUR.length]; if (what === 'still') { if (!S.frozen && Math.abs(S.goal - S.away) <= 60) { S.tour++; S.think = 0.3; } return; }
    S.tour++; if (what === 'rest') S.think = a; else if (what === 'to') Knead.sendHand(h, a[0], a[1], 0.55); else if (what === 'again') { S.rule = 3; fresh(S); } else { S.think = 0.16; S.tapped = true; act(S, h.x, h.y); }
  }
  function act(S, x, y) {
    const m = { x, y }, hit = (list) => list.findIndex((b) => inside(m, b)); const w = hit(WAYS); if (w >= 0) { if (S.frozen) return; S.rule = w; S.result = null; say(S, ['No reason to come back', 'Honest, but slow', 'The clock belongs to the player', 'Never below zero, and never more than a week'][w], RULES[w].tone); return; }
    if (S.open) { const k = hit(TOP); if (k === 0) buy(S, 1); else if (k === 1) buy(S, 1e9); else if (k === 2 || (y < VIEW && onShell(x, y))) shut(S); else if (onDial(S, x, y)) say(S, 'Close the game first', C.info); } else { const k = hit(SHUT); if (k >= 0 && k < 3) skip(S, SKIPS[k]); else if (k === 3 || (y < VIEW && onShell(x, y))) reopen(S); }
  }
  const onShell = (x, y) => Math.hypot((x - 236) / 190, (y - 250) / 120) < 1, onDial = (S, x, y) => S.dial && Math.hypot(x - S.dial[0], y - S.dial[1]) < 92;

  define('idle-and-offline-progress', {
    h: H, fidelity: 'playable',
    modelNote: 'Each hen lays one egg a second and costs 7% more than the one before, and those sums are worked out exactly. The first hen price, the limit of seven days and the speed of the replay are made up. The replay counts one step for every frame at 60 frames a second, and it runs here at about three million a second. A real game does far more work in each step, so it would take longer.',
    play: { controls: 'close the game and turn the clock', tap: 'Tap' },
    hint: 'Close the egg: the game is now shut. Drag the hands of the alarm clock forward or back, or use the buttons, then open the egg. The four rules decide what the time away is worth. Try four days with each of them, and then one day back. After a long absence, spend everything on hens and go away again: the second four days buy far fewer hens than the first.',
    watch: 'The farm is closed for four days and opens with a flood of eggs, enough for more than a hundred hens. Four more days buy about thirty. Then the clock goes back a day: the game with a limit pays nothing, and the one that trusts the clock takes eggs away. Replaying every missed frame leaves the game frozen for a while.',
    params: [],
    init() { const S = { t: 0, live: 0, mine: false, rule: 3, lid: 1, knock: 0, hop: 0, cheer: 0, gray: 0, settle: 0, shownHens: HENS, tour: 0, think: 0.4, hand: Knead.hand(), grab: null }; fresh(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.tour = 0; S.think = 0.4; S.rule = 3; S.shownHens = HENS; fresh(S); }
      if (S.mine) {
        I.pinned = true; Knead.stepHand(S.hand, dt, false); const m = I.mouse; if (m.clicked) act(S, m.x, m.y);
        if (!S.open && m.down && S.dial && (S.grab != null || onDial(S, m.x, m.y))) { const a = Math.atan2(m.x - S.dial[0], S.dial[1] - m.y); if (S.grab != null) { let d = a - S.grab; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; skip(S, d / TAU * 12 * 3600); S.away = S.goal; } S.grab = a; } else S.grab = null;
        ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((k, q) => { if (I.pressed.has(k) && !S.frozen) act(S, ...at(WAYS[q])); }); if (I.pressed.has('Space') && !m.down) { if (S.open) shut(S); else reopen(S); } if (I.keys.has('ArrowRight')) skip(S, dt * 4 * 3600); if (I.keys.has('ArrowLeft')) skip(S, -dt * 4 * 3600);
      } else direct(S, dt);
      if (!S.frozen) S.live += dt;
      if (S.frozen) { const f = S.frozen; f.t += dt; if (S.lid > 0.9) f.done = Math.min(f.all, f.done + 3.1e6 * dt); if (f.t > 3 && S.tone === C.yellow) say(S, 'Still replaying. Nothing answers', C.bad); if (f.done >= f.all) { S.frozen = null; payOut(S); } } else if (S.result && !S.result.ready) { S.settle -= dt; if (S.settle <= 0) payOut(S); }
      const before = S.lid; S.lid = clamp(S.lid + (S.open ? 1 : -1) * dt * (S.open ? 1.9 : 2.1), 0, 1); if (before > 0 && S.lid === 0) S.knock = 1; if (S.result?.ready && S.result.eggs > 0 && !S.result.glad) { S.result.glad = true; S.cheer = 1; }
      const gap = S.goal - S.away; if (gap) { const pace = clamp(Math.abs(gap) * 1.6, 7200, 1.35 * 86400); S.away = Math.abs(gap) <= pace * dt ? S.goal : S.away + Math.sign(gap) * pace * dt; }
      if (S.open && !S.frozen) { const add = S.hens * dt; if (!S.result || S.result.ready) { S.eggs += add; } S.lastLay += Math.min(9, S.hens / 5) * dt; while (S.lastLay > 1) { S.lastLay--; if (S.lid > 0.9 && S.loose.length < EGGS - 30 && !S.broke) { const p = SPOTS.list[Math.floor(Math.random() * Math.min(S.hens, SPOTS.grass))]; egg(S, [SHELL[0] + p[0], p[1] + 0.15, p[2]], [0, 1.6, 0], { home: [SHELL[0] + 0.55, 0.75, 0.95], wait: 0.0 }); } } }
      if (!S.frozen) moveEggs(S, dt); S.shownHens = S.shownHens < S.hens ? Math.min(S.hens, S.shownHens + dt * Math.max(8, (S.hens - S.shownHens) * 2.2)) : S.hens; S.knock = Math.max(0, S.knock - dt * 2.6); S.hop = Math.max(0, S.hop - dt * 0.6); S.cheer = Math.max(0, S.cheer - dt * 0.5); S.broke = Math.max(0, S.broke - dt * 0.4); S.gray = toward(S.gray, S.frozen ? 1 : 0, 8, dt);
    },
    draw(ctx, S, P, w, h, I) { render(ctx, S); overlay(ctx, S, I); const r = RULES[S.rule]; U.captions = [{ color: r.tone, caption: ['The time away is lost, so there is no reason to come back.', 'The eggs are right, but the game counts every missed frame before it answers.', 'Rate times time, with no limits. A clock set back takes eggs away, and a clock set forward pays anything.', 'Rate times time, never below zero and never above seven days. One step, whatever the absence.'][S.rule] }]; },
  });
})();
