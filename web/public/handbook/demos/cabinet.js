// needs: glow
// Preproduction and the first playable: a cabinet of fifteen levels, all built for one jump. Two gray test rooms ask what
// that jump has to do. Production can start before the second test, and then the answer arrives after the levels.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 440, PANEL = 124, H = VIEW + PANEL;
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the levels, measured in tiles
  // A level is ground, walls to jump over and a roof to stay under. A jump is its height and its length.
  const BODY = 0.95, PACE = 4.2, LOW = { h: 1, l: 2 }, HIGH = { h: 4, l: 5.4 };
  const ROOM_A = { wide: 12, solid: [[-2, 7.9], [9.9, 14]], walls: [{ x: 4.2, h: 2 }], roof: null };
  const cave = (wide, at, spare = 0) => ({ wide, solid: [[-2, at], [at + 3.9 - spare, wide + 2]], walls: [], roof: { a: at - 1.6, b: at + 5.4, y: 3.5 + spare } });
  const ROOM_B = cave(12, 4);
  const LEVELS = 15, isCave = (k) => k === 7 || k === 10 || k === 13;
  // Production builds every level for the jump of that day: walls just low enough, stones just far enough apart.
  function design(k, jump) {
    if (isCave(k)) return cave(10, 3, 0.12);
    const u = 0.5 - 0.64 / jump.l, tall = jump.h * 4 * u * (1 - u) * 0.95, edge = 2.6, stone = edge - 0.12 + jump.l;
    if (k % 2) return { wide: 10, solid: [[-2, 12]], walls: k % 4 === 1 ? [{ x: 5, h: tall }] : [{ x: 3, h: tall * 0.75 }, { x: 3 + jump.l + 0.9, h: tall }], roof: null };
    const second = stone + 0.63 + jump.l; return { wide: 10, solid: [[-2, edge], [stone - 0.75, stone + 0.75], [second - 0.75, second + 6]], walls: [], roof: null };
  }
  // One runner. It jumps at the end of the ground and so that the top of its arc is over a wall. It fails when the arc does not fit.
  const runner = () => ({ x: -0.6, y: 0, mode: 'run', from: 0, base: 0, t: 0, fell: 0 });
  const under = (level, x) => level.solid.find(([a, b]) => x >= a && x <= b);
  function step(r, level, jump, dt) {
    if (r.mode === 'done' || r.mode === 'out') { r.t += dt; if (r.mode === 'out') { r.fell += dt * 26; if (!under(level, r.x) || r.y > 0) r.y = Math.max(-2.4, r.y - r.fell * dt); if (under(level, r.x)) r.y = Math.max(0, r.y); } return; }
    r.x += PACE * dt; if (r.x > level.wide + 0.6) { r.mode = 'done'; r.t = 0; return; }
    if (r.mode === 'run') {
      const wall = level.walls.find((w) => r.x >= w.x - jump.l / 2 && r.x < w.x - 0.4), ground = under(level, r.x), edge = ground && r.x > ground[1] - 0.12 && ground[1] < level.wide + 1;
      if (wall || edge) { r.mode = 'air'; r.from = r.x; } else if (!ground) { r.mode = 'out'; r.t = 0; r.fell = 0; }
    }
    if (r.mode === 'air') {
      const u = (r.x - r.from) / jump.l; r.y = 4 * jump.h * u * (1 - u); const { roof } = level;
      if (roof && r.x > roof.a && r.x < roof.b && r.y + BODY > roof.y) { r.mode = 'out'; r.t = 0; r.fell = 0; r.bump = true; }
      else if (u >= 1) { r.y = 0; const ground = under(level, r.x); if (ground) r.mode = 'run'; else { r.mode = 'out'; r.t = 0; r.fell = 4; } }
    }
    if (r.mode !== 'out' && level.walls.some((w) => r.x > w.x - 0.62 && r.x < w.x + 0.5 && r.y < w.h - 0.04)) { r.mode = 'out'; r.t = 0; r.fell = 0; r.x -= 0.1; }
  }
  function passes(level, jump) { const r = runner(); for (let k = 0; k < 400 && r.mode !== 'done' && r.mode !== 'out'; k++) step(r, level, jump, 1 / 60); return r.mode === 'done'; }

  // ---------------------------------------------------------------- the project
  const TEST = 2, PER_LEVEL = 0.5, SECOND = 0.95; // months for a test and for a level, and seconds in a month
  const months = (run) => Math.ceil(run.spent.length / 2);
  const FIRST = { h: 1.5, l: 2.6 };
  function begin(S) { S.jump = { ...FIRST }; S.month = 0; S.spent = []; S.tests = 0; S.testing = 0; S.mode = 'test'; S.slots = Array.from({ length: LEVELS }, () => ({ level: null, build: 0, ok: true, lit: 0, was: null, r: runner() })); S.thrown = 0; S.stuck = -1; S.rooms = [{ up: 0, r: runner() }, { up: 0, r: runner() }]; S.shipped = false; S.sum = 0; S.actAt = 0; test(S); }
  const solved = (S, k) => S.tests > k && passes(k ? ROOM_B : ROOM_A, S.jump);
  function test(S) { if (S.testing || S.tests > 1 || S.mode !== 'test') return; S.testing = 1; S.left = TEST; }
  function produce(S) { if (S.mode !== 'test' || S.testing || !solved(S, 0)) return; S.mode = 'build'; S.began = S.tests; }
  // While the jump is being dragged the lamps already tell which levels survive. Letting go makes it final.
  function judge(S) { for (const q of S.slots) if (q.level) q.ok = passes(q.level, S.jump); }
  function settle(S) { if (S.mode !== 'build') return; S.slots.forEach((q, k) => { if (q.level && !q.ok) { if (isCave(k)) return; q.level = null; q.fall = 0; S.thrown++; S.rubble.push({ k, t: 0, kind: k }); } }); S.stuck = S.slots.findIndex((q) => q.level && !q.ok); }
  function pass(S, dt) {
    const spend = (kind) => { const was = Math.floor(S.month / PER_LEVEL); S.month += dt / SECOND; if (Math.floor(S.month / PER_LEVEL) > was) S.spent.push(kind); };
    if (S.testing) { S.left -= dt / SECOND; spend('test'); if (S.left <= 0) { S.testing = 0; S.tests++; S.rooms[S.tests - 1].r = runner(); } return; }
    if (S.mode !== 'build' || S.drag || S.stuck >= 0) return;
    const k = S.slots.findIndex((q) => !q.level || q.build < 1); if (k < 0) { S.mode = 'shipped'; S.sum = 0; S.runs.push({ spent: S.spent, tests: S.began, thrown: S.thrown }); if (S.runs.length > 2) S.runs.shift(); return; }
    const q = S.slots[k]; if (!q.level) { q.level = design(k, S.jump); q.build = 0; q.fresh = true; q.r = runner(); q.ok = true; S.kinds[k] = (S.kinds[k] || 0) + 1; }
    q.build += dt / SECOND / PER_LEVEL; spend(S.kinds[k] > 1 ? 'again' : 'build'); if (q.build >= 1) { q.build = 1; q.ok = passes(q.level, S.jump); if (!q.ok) S.stuck = k; }
  }

  // ---------------------------------------------------------------- places on the cabinet, in canvas pixels
  const ROOM = { w: 306, h: 138, y: 8, x: (k) => 10 + k * 314, tile: 25.5 }, CELL = { w: 118, h: 86, x: (k) => 11 + (k % 5) * 125, y: (k) => 158 + Math.floor(k / 5) * 94, tile: 11.8 };
  const EYE = [3.2, 2.72, 13], LENS = 2 * Math.atan(2.2 / 13) * 180 / Math.PI, toX = (px) => px / 100, toY = (py) => (VIEW - py) / 100;

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ wood: '#94704e', wood2: '#a37c56', wood3: '#7a5b41', brass: '#f0bd57', gray: '#b9bec6', gray2: '#9299a4', gray3: '#6e7683', chalk: '#e9ecf0', coral: '#ff5a4e', coral2: '#d93a36', white: '#fffaf0', dark: '#1a1722', scarf: '#ffd45e' }).map(([k, v]) => [k, light(v)]));
  const THEMES = [
    { sky: ['#8fd6f2', '#cdeff5'], top: '#7ccf5a', soil: '#a0693f', soil2: '#8b5a36', far: '#6db7a0', deep: '#3f8fd0', prop: 'tree', a: '#4faf58', b: '#8a5a3a' },
    { sky: ['#ffb15e', '#ffe0a0'], top: '#f3cf7f', soil: '#d99a53', soil2: '#c98645', far: '#e58f55', deep: '#b4553a', prop: 'cactus', a: '#5aa860', b: '#f08fa8' },
    { sky: ['#5f78c8', '#b7c6f2'], top: '#ffffff', soil: '#9db4dc', soil2: '#88a0cc', far: '#8ea6dd', deep: '#2f5aa8', prop: 'pine', a: '#dff0ff', b: '#6f7fae' },
    { sky: ['#f79ac0', '#ffd9e6'], top: '#fff2f6', soil: '#f27aa0', soil2: '#e0608c', far: '#c98ae0', deep: '#a94a9a', prop: 'lolly', a: '#ff6a6a', b: '#fff6ea' },
    { sky: ['#3a2a5c', '#b0508a'], top: '#8d7ae6', soil: '#4c3f7d', soil2: '#403468', far: '#5a3f86', deep: '#ff7a3c', prop: 'pine', a: '#6ee0c8', b: '#3a2c60' },
  ], CAVE = { sky: ['#1f2f4a', '#35607a'], top: '#62c9c0', soil: '#3c5670', soil2: '#334a62', far: '#27405a', deep: '#36e0c8', prop: 'crystal', a: '#7af0e0', b: '#c79bff' };
  // A level as blocks. x runs along the level, y is up, and the front of the ground is at z = 0.
  function blocks(level, tile, high, deep, look, seed) {
    const s = new Glow.Solid(), glow = s.data.glow, u = tile / 100, wide = level.wide * u, floor = u * 1.9, G = look ? 0.42 : 0.3, col = (hex) => (typeof hex === 'string' ? light(hex) : hex), th = look || {}, top = high / 100;
    // Every block carries the moment it drops into place in the tens of its glow. Zero is for what is there from the start.
    let done = 0; const seat = (x) => { const code = 10 * (1 + Math.round(clamp(x / wide, 0, 1) * 60)); for (; done < glow.length; done++) glow[done] += code; };
    const clip = (a, b) => [clamp(a, 0, level.wide) * u, clamp(b, 0, level.wide) * u];
    if (look) { const [s0, s1] = look.sky.map((c) => light(c)); for (let k = 0; k < 8; k++) s.box(wide / 2, (k + 0.5) * top / 8, -deep - 0.02, wide, top / 8 + 0.002, 0.02, s0.map((v, q) => lerp(s1[q], v, k / 7)), { bevel: 0, glow: 0.62 });
      for (let k = 0; k < 7; k++) { const x = (k + 0.5 * U.hash(k, seed)) / 6.5 * wide, h = top * (0.3 + 0.25 * U.hash(k, seed, 2)); s.box(clamp(x, 0.09, wide - 0.09), h / 2, -deep + 0.03, 0.18, h, 0.03, light(look.far), { bevel: 0.03, glow: 0.4, top: 0.6 }); }
      s.box(wide / 2, 0.02, -deep / 2 - 0.02, wide, 0.04, deep - 0.06, light(look.deep), { bevel: 0, glow: look.deep === '#ff7a3c' || look.prop === 'crystal' ? 1.4 : 0.6 });
    } else { for (let x = 0; x < level.wide; x++) for (let y = 0; y < Math.ceil(high / tile); y++) s.box((x + 0.5) * u, Math.min((y + 0.5) * u, top - 0.01), -deep - 0.02, u, u, 0.02, (x + y) % 2 ? TINT.gray3 : TINT.gray3.map((v) => v * 0.78), { bevel: 0, glow: 0.2 }); s.box(wide / 2, 0.02, -deep / 2 - 0.02, wide, 0.04, deep - 0.06, light('#8d2f38'), { bevel: 0, glow: 0.7 }); }
    done = glow.length;
    for (const [p, q] of level.solid) { const [a, b] = clip(p, q); if (b - a < 0.01) continue; const n = Math.max(1, Math.round((b - a) / u / (look ? 1.5 : 1))); for (let k = 0; k < n; k++) { const w = (b - a) / n, x = a + (k + 0.5) * w; s.box(x, floor / 2 - 0.01, -deep / 2, w - (look ? 0 : 0.006), floor - 0.02, deep, look ? col(k % 2 ? th.soil : th.soil2) : k % 2 ? TINT.gray : TINT.gray2, { bevel: look ? 0 : 0.012, glow: G }); if (look) s.box(x, floor - 0.014, -deep / 2 + 0.008, w, 0.032, deep + 0.02, col(th.top), { bevel: 0.01, glow: G }); seat(x); } }
    for (const w of level.walls) { const n = Math.ceil(w.h), h = w.h * u / n; for (let k = 0; k < n; k++) s.box(w.x * u, floor + (k + 0.5) * h, -deep / 2, 0.8 * u, h - 0.004, deep * 0.8, look ? col(k % 2 ? th.soil : th.soil2) : TINT.chalk, { bevel: 0.012, glow: G }); if (look) s.box(w.x * u, floor + w.h * u - 0.012, -deep / 2, 0.92 * u, 0.028, deep * 0.86, col(th.top), { bevel: 0.01, glow: G }); seat(w.x * u); }
    if (level.roof) { const [a, b] = clip(level.roof.a, level.roof.b), y = floor + level.roof.y * u, n = Math.round((b - a) / u); for (let k = 0; k < n; k++) { const w = (b - a) / n, hang = u * (0.15 + 0.35 * U.hash(k, seed, 5)); s.box(a + (k + 0.5) * w, (y + top) / 2, -deep / 2, w - 0.004, top - y, deep, look ? col(k % 2 ? th.soil : th.soil2) : k % 2 ? TINT.gray2 : TINT.gray, { bevel: 0.01, glow: G }); if (look) s.box(a + (k + 0.5) * w, y - hang / 2 + 0.01, -deep * 0.75, w * 0.6, hang, 0.06, col(th.soil2), { bevel: 0.01, glow: G }); seat(a + (k + 0.5) * w); } }
    if (look) for (let k = 0; k < 7; k++) { const x = (0.4 + k * 1.4 + 0.8 * U.hash(k, seed, 7)); if (!under(level, x - 0.3) || !under(level, x + 0.3) || level.walls.some((w) => Math.abs(w.x - x) < 0.9) || x > level.wide - 0.4) continue; const h = u * (1.3 + 1.2 * U.hash(k, seed, 8)), z = -deep * 0.8; s.move(x * u, floor, z);
      if (th.prop === 'tree') s.turned([[0.014, 0], [0.012, h * 0.5]], 6, light(th.b), { glow: G }).turned([[0, h * 0.35], [h * 0.3, h * 0.55], [h * 0.26, h * 0.85], [0, h * 1.05]], 8, light(th.a), { glow: G, smooth: false });
      if (th.prop === 'pine') for (let q = 0; q < 3; q++) s.turned([[h * (0.32 - q * 0.08), h * (0.15 + q * 0.27)], [0, h * (0.6 + q * 0.27)]], 7, light(th.a), { glow: G, smooth: false });
      if (th.prop === 'cactus') s.turned([[h * 0.13, 0], [h * 0.15, h * 0.7], [0, h * 0.85]], 7, light(th.a), { glow: G }).move(x * u + h * 0.22, floor + h * 0.3, z).turned([[h * 0.08, 0], [h * 0.08, h * 0.3], [0, h * 0.38]], 6, light(th.a), { glow: G });
      if (th.prop === 'lolly') { s.turned([[0.008, 0], [0.008, h * 0.7]], 5, light(th.b), { glow: G }); s.turned([[0, h * 0.55], [h * 0.26, h * 0.72], [h * 0.28, h * 0.85], [0, h * 1.08]], 10, light(k % 2 ? th.a : '#7ad0f0'), { glow: G }); }
      if (th.prop === 'crystal') s.turned([[h * 0.12, 0], [h * 0.17, h * 0.6], [0, h]], 5, light(k % 2 ? th.a : th.b), { glow: 1.1, smooth: false }); s.move(); seat(x * u); }
    return s.build();
  }
  function heroShape() { const s = new Glow.Solid(), ring = [[0, 0.02], [0.3, 0.06], [0.36, 0.3], [0.33, 0.62], [0.2, 0.84], [0, 0.92]]; s.turned(ring, 14, [TINT.coral2, TINT.coral, TINT.coral, TINT.coral, TINT.coral], { glow: 0.55 }).turned([[0.37, 0.36], [0.4, 0.4], [0.38, 0.48], [0.35, 0.5]], 14, TINT.scarf, { glow: 0.6 }); s.box(-0.48, 0.42, 0, 0.36, 0.13, 0.1, TINT.scarf, { bevel: 0.03, glow: 0.6 }); for (const z of [-0.14, 0.17]) s.move(0.27, 0.64, z).turned([[0, -0.11], [0.1, -0.05], [0.1, 0.05], [0, 0.11]], 8, TINT.white, { glow: 1 }).move(0.345, 0.64, z + 0.02).turned([[0, -0.055], [0.045, 0], [0, 0.055]], 6, TINT.dark).move(); return s.build(); }
  function cabinet() {
    const s = new Glow.Solid(), DEEP = 0.62, plank = (x0, y0, x1, y1, z = -0.02, tint = TINT.wood) => s.box(toX((x0 + x1) / 2), toY((y0 + y1) / 2), z - DEEP / 2, (x1 - x0) / 100, (y1 - y0) / 100, DEEP, tint, { bevel: 0.012 });
    plank(-14, -30, 654, ROOM.y, 0.05, TINT.wood2); plank(-14, ROOM.y + ROOM.h, 654, CELL.y(0), 0.05, TINT.wood2); plank(-30, 0, ROOM.x(0), VIEW, 0.02); plank(ROOM.x(1) + ROOM.w, 0, 670, VIEW, 0.02); plank(ROOM.x(0) + ROOM.w, 0, ROOM.x(1), 150, 0.03, TINT.wood3);
    for (let row = 0; row < 3; row++) { const y = CELL.y(row * 5); plank(-14, y + CELL.h, 654, row < 2 ? y + 94 : y + CELL.h + 14, 0.04, row < 2 ? TINT.wood : TINT.wood2); for (let k = 0; k < 4; k++) plank(CELL.x(k) + CELL.w, y, CELL.x(k + 1), y + CELL.h, 0, TINT.wood3); }
    s.box(3.2, 2.2, -DEEP - 0.12, 7, 5, 0.1, TINT.wood3.map((v) => v * 0.62), { bevel: 0 }); for (let k = 0; k < LEVELS; k++) s.box(toX(CELL.x(k) + CELL.w / 2), toY(CELL.y(k) + CELL.h + 4), 0.045, 0.2, 0.052, 0.02, TINT.brass, { bevel: 0.006 });
    return s.build();
  }

  // Blocks drop into place from left to right, and fall out of the shelf when a level is thrown away.
  const DROP = 'float code = floor(glow / 10.0); vGlow = glow - code * 10.0; float seat = clamp(uBuild * 2.2 - code / 61.0 * 1.2, 0.0, 1.0); transformed.y += code > 0.0 ? (1.0 - seat) * (1.0 - seat) * uHigh : 0.0; transformed.z -= code > 0.0 && seat <= 0.0 ? 3.0 : 0.0; transformed.x = code > 0.0 ? transformed.x : min(transformed.x, uWide * uBuild * 1.6);';
  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(g), c, 1.18), 0.0) * (1.0 - dot(q, q) * 0.5); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 40), time = { value: 0 }; camera.position.set(...EYE);
    scene.add(new T.HemisphereLight(0xcfd8ff, 0x8a6a54, 1.35)); const key = new T.DirectionalLight(0xffdcae, 1.7); key.position.set(0.6, 6.4, 6); key.target.position.set(3.2, 2.2, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 3.4, bottom: -3.4, near: 1, far: 16 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.008; key.shadow.radius = 3; scene.add(key, key.target);
    const put = (geometry, material, parent = scene) => { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    put(cabinet(), Glow.clay({ grain: 0.42, scale: 7, rough: 0.7, rim: [0.02, 0.02, 0.03], color: 'diffuseColor.rgb *= 0.86 + 0.28 * noise2(vec2(vSpot.x * 3.0 + vSpot.y * 40.0, vSpot.y * 3.0 + vSpot.x * 2.0));' }));
    const skin = (wide, high) => Glow.clay({ grain: 0.1, scale: 20, rim: [0.03, 0.03, 0.05], uniforms: { uBuild: { value: 0 }, uWide: { value: wide }, uHigh: { value: high } }, vertex: DROP });
    const rooms = [ROOM_A, ROOM_B].map((level, k) => { const m = put(blocks(level, ROOM.tile, ROOM.h, 0.5, null, k), skin(ROOM.w / 100, ROOM.h / 100)); m.position.set(toX(ROOM.x(k)), toY(ROOM.y + ROOM.h), -0.02); return m; });
    const slots = Array.from({ length: LEVELS }, (_, k) => { const m = put(new T.BufferGeometry(), skin(CELL.w / 100, CELL.h / 100)); m.position.set(toX(CELL.x(k)), toY(CELL.y(k) + CELL.h), -0.02); m.visible = false; return { m, made: null }; });
    const body = heroShape(), hero = (tile) => { const m = put(body, Glow.clay({ grain: 0.05, scale: 20, rough: 0.6, rim: [0.25, 0.1, 0.08] })); m.scale.setScalar(tile / 100 * 1.08); return m; }, heroes = [...rooms.map(() => hero(ROOM.tile)), ...slots.map(() => hero(CELL.tile))];
    const dots = Glow.sprites(1200); scene.add(dots); return (stage = { view, scene, camera, time, rooms, slots, heroes, dots });
  }
  const lookOf = (k) => (isCave(k) ? CAVE : THEMES[(k + Math.floor(k / 5) * 2) % 5]);

  function render(ctx, S) {
    const s = build(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const t = S.t, { dots } = s; s.camera.position.set(EYE[0] + S.pan, EYE[1], EYE[2]); s.camera.lookAt(3.2, 2.2, 0); dots.begin();
    const place = (m, r, x0, y0, tile, deep, on) => { m.visible = on; if (!on) return; const u = tile / 100, k = tile / 100 * 1.08, air = r.mode === 'air', out = r.mode === 'out', squash = r.mode === 'run' ? 1 + 0.08 * Math.sin(r.x * 9) : air ? 1.1 : 1; m.position.set(x0 + clamp(r.x, -0.6, 30) * u, y0 + (1.9 + r.y) * u, -deep / 2); m.scale.set(k * (2 - squash), k * squash, k); m.rotation.set(0, -0.5, out ? -Math.min(1.5, r.t * 6) : air ? 0.25 * Math.cos((r.x - r.from) / 2) : 0); };
    s.rooms.forEach((m, k) => { const q = S.rooms[k], { uniforms } = m.material; uniforms.uBuild.value = q.up; m.visible = q.up > 0; uniforms.uShine.value = 1 + 0.4 * q.glow; const x = q.r.x; place(s.heroes[k], q.r, toX(ROOM.x(k)), toY(ROOM.y + ROOM.h), ROOM.tile, 0.5, S.tests > k && x > 0.3 && x < 11.6); });
    s.slots.forEach((slot, k) => {
      const q = S.slots[k]; if (q.level && slot.made !== q.level) { slot.m.geometry.dispose(); slot.m.geometry = blocks(q.level, CELL.tile, CELL.h, 0.44, lookOf(k), k + 3); slot.made = q.level; }
      slot.m.visible = Boolean(q.level) && q.build > 0; slot.m.material.uniforms.uBuild.value = q.build; const flick = q.ok ? 1 : 0.55 + 0.45 * Math.sin(t * 34 + k * 7) * Math.sin(t * 13 + k); slot.m.material.uniforms.uShine.value = lerp(0.06, 1.05, q.lit) * lerp(1, flick, q.lit * (1 - q.lit) * 4);
      place(s.heroes[k + 2], q.r, toX(CELL.x(k)), toY(CELL.y(k) + CELL.h), CELL.tile, 0.44, Boolean(q.level) && q.build === 1 && q.r.x > 0.2 && q.r.x < 9.8 && q.r.y > -1.9);
      if (q.level && q.build < 1) for (let n = 0; n < 9; n++) { const v = (t * 2.4 + U.hash(n, k)) % 1, x = toX(CELL.x(k)) + q.build * CELL.w / 100; dots.put(clamp(x + (U.hash(n, k, 2) - 0.4) * 0.3 * v, 0, 6.4), toY(CELL.y(k) + CELL.h) + 0.2 + 0.4 * U.hash(n, k, 3) + 0.2 * v - 0.4 * v * v, 0.02, 0.03 * (1 - v) + 0.008, light('#ffd27a', 2.6), 1 - v); }
    });
    // what is thrown away tumbles out of the shelf
    for (const r of S.rubble) { const look = lookOf(r.k), tints = [look.top, look.soil, look.soil2, look.a].map((c) => light(c, 1.1)); for (let n = 0; n < 34; n++) { const a = U.hash(n, r.k, 4), b = U.hash(n, r.k, 5), late = r.t - a * 0.25; if (late < 0) { dots.put(toX(CELL.x(r.k) + a * CELL.w), toY(CELL.y(r.k) + CELL.h) + b * 0.5, 0, 0.05, tints[n % 4], 1, DOT.square, { solid: 1 }); continue; } const x = toX(CELL.x(r.k) + (0.1 + 0.8 * a) * CELL.w) + (b - 0.5) * 1.3 * late, y = toY(CELL.y(r.k) + CELL.h) + 0.15 + b * 0.35 + (0.5 + b) * late - 4.6 * late * late, z = 0.1 + late * (0.6 + a); if (y > -0.6) dots.put(x, y, z, 0.035 + 0.04 * U.hash(n, 6), tints[n % 4], clamp(3 - r.t * 1.8, 0, 1), DOT.square, { solid: 1, turn: late * (6 + 9 * b) * (n % 2 ? 1 : -1) }); } }
    if (S.shipped) for (let n = 0; n < 130; n++) { const v = S.sum * (0.5 + 0.4 * U.hash(n, 2)) - U.hash(n, 3) * 0.9; if (v < 0 || v > 2.4) continue; dots.put(6.4 * U.hash(n, 1) + Math.sin(S.sum * 3 + n) * 0.08, 4.6 - v * 2, 0.5, 0.035, light([C.yellow, C.good, C.pink, C.blue][n % 4], 1.3), 1, DOT.square, { solid: 1, turn: S.sum * 5 + n, tall: 0.4 + 0.6 * Math.abs(Math.sin(S.sum * 6 + n)) }); }
    for (let n = 0; n < 40; n++) dots.put(6.4 * U.hash(n, 8) + Math.sin(t * 0.3 + n) * 0.2, (4.4 * U.hash(n, 9) + t * 0.03) % 4.4, 0.4, 0.008, light('#ffdca0', 1.2), 0.35 + 0.35 * Math.sin(t + n * 2));
    dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.3, expose: 1.1, time: t });
  }

  // ---------------------------------------------------------------- the controls
  const BOX = { x: 8, y: VIEW + 8, w: 164, h: PANEL - 16 }, GRID = 21, ORIGIN = [26, H - 31], TESTS = { x: 182, y: VIEW + 40, w: 208, h: 40 }, BUILD = { x: 400, y: VIEW + 40, w: 232, h: 40 };
  const inside = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h, handle = (j) => [ORIGIN[0] + j.l * GRID * 1.22 / 2 + 8, ORIGIN[1] - j.h * GRID];
  const wish = (m) => ({ l: clamp((m.x - ORIGIN[0] - 8) * 2 / GRID / 1.22, LOW.l, HIGH.l), h: clamp((ORIGIN[1] - m.y) / GRID, LOW.h, HIGH.h) });
  const setJump = (S, j) => { S.jump = j; judge(S); };
  function says(S) {
    if (S.shipped) return [`Shipped in month ${months(S)}. ${S.thrown ? `${S.thrown} levels thrown away` : 'Nothing thrown away'}.`, S.thrown ? C.yellow : C.good];
    if (S.testing) return [S.tests ? 'Building a gray cave, to learn what it asks for' : 'Building a gray room, to learn what it asks for', C.ink];
    if (S.mode === 'test') return !solved(S, 0) ? ['The jump cannot pass this room. Drag it.', C.bad] : S.tests < 2 ? ['It works in one room. What now?', C.ink] : solved(S, 1) ? ['One jump passes both rooms.', C.good] : ['A cave: longer, and not so high. Drag the jump.', C.bad];
    if (S.drag && S.slots.some((q) => q.level && !q.ok)) { const n = S.slots.filter((q, k) => q.level && !q.ok && !isCave(k)).length; return [n ? `This jump breaks ${n} finished ${n === 1 ? 'level' : 'levels'}` : 'The cave still cannot be passed', C.bad]; }
    if (S.stuck >= 0) return [`Level ${S.stuck + 1} is a cave. This jump cannot pass it. Drag it.`, C.bad];
    return [S.thrown ? 'Building again for the new jump' : 'Full production: two levels a month', C.ink];
  }
  function button(ctx, b, label, on, tone, hot) { ctx.fillStyle = on && hot ? tone : C.bg2; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 11); ctx.fill(); ctx.strokeStyle = on ? tone : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); U.text(ctx, label, b.x + b.w / 2, b.y + 26, on ? (hot ? C.bg : C.ink) : C.mute, 16, 'center'); ctx.lineWidth = 1; }
  function overlay(ctx, S, I) {
    const m = I?.mouse, hover = (b) => S.mine && m?.inside && inside(m, b); // the names of the rooms, and what each one asks for
    ['Test 1', 'Test 2'].forEach((name, k) => { const x = ROOM.x(k), there = S.tests > k, ok = there && solved(S, k); if (there) pill(ctx, x + 6, ROOM.y + 6, name, { color: ok ? C.good : C.bad, size: 14.5 }); else if (S.testing && S.tests === k) pill(ctx, x + 6, ROOM.y + 6, `${name}, being built`, { size: 14.5 }); else { U.text(ctx, k ? 'Not tested yet' : '', x + ROOM.w / 2, ROOM.y + ROOM.h / 2 + 6, C.mute, 17, 'center'); } });
    S.slots.forEach((q, k) => { const x = CELL.x(k) + CELL.w / 2, y = CELL.y(k) + CELL.h / 2; if (!q.level) U.text(ctx, String(k + 1), x, y + 7, C.mute, 19, 'center'); else if (!q.ok && q.build === 1) { ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(CELL.x(k) + 1, CELL.y(k) + 1, CELL.w - 2, CELL.h - 2, 4); ctx.stroke(); ctx.lineWidth = 1; if (k === S.stuck) pill(ctx, x, CELL.y(k) + 5, `Level ${k + 1}`, { align: 'center', size: 14, color: C.bad }); } });
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    // the jump, drawn in tiles, with a handle on its highest point
    const need = (S.tests > 0 && !solved(S, 0)) || S.stuck >= 0 || (S.mode === 'test' && S.tests > 1 && !solved(S, 1)), [ox, oy] = ORIGIN, wideTile = GRID * 1.22, [hx, hy] = handle(S.jump); ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(BOX.x, BOX.y, BOX.w, BOX.h, 12); ctx.fill(); ctx.strokeStyle = need ? C.yellow : C.line; ctx.lineWidth = need ? 2 : 1; ctx.stroke(); ctx.save(); ctx.clip(); ctx.strokeStyle = C.line; ctx.lineWidth = 1; for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(ox + 8 + k * wideTile, BOX.y); ctx.lineTo(ox + 8 + k * wideTile, oy); ctx.stroke(); } for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(BOX.x, oy - k * GRID); ctx.lineTo(BOX.x + BOX.w, oy - k * GRID); ctx.stroke(); } ctx.restore();
    ctx.strokeStyle = C.accent; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k <= 30; k++) { const u = k / 30, x = ox + 8 + S.jump.l * wideTile * u, y = oy - 4 * S.jump.h * GRID * u * (1 - u); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); ctx.lineCap = 'butt'; const beat = need ? 3 * Math.sin(S.t * 6) : 0; U.circle(ctx, hx, hy, 12 + beat, C.yellow + '55'); U.circle(ctx, hx, hy, 8, C.yellow); U.text(ctx, `${S.jump.h.toFixed(1)} high, ${S.jump.l.toFixed(1)} long`, BOX.x + BOX.w / 2, H - 14, C.ink, 15, 'center');
    const [line, color] = says(S); U.text(ctx, line, 184, VIEW + 27, color, 17);
    if (S.shipped) button(ctx, { ...TESTS, w: 450 }, 'Make the game again', true, C.good, true); else { const free = S.mode === 'test' && !S.testing && solved(S, 0); button(ctx, TESTS, 'Build a second test', free && S.tests < 2, C.blue, hover(TESTS)); button(ctx, BUILD, S.mode === 'build' ? 'In full production' : 'Start full production', free, C.good, hover(BUILD)); }
    // the calendar: this project, and the one before it
    const past = S.shipped ? S.runs.slice(0, -1) : S.runs.slice(-1), rows = [...past.slice(-1), { spent: S.spent, tests: S.mode === 'test' ? S.tests + S.testing : S.began, now: true }], tall = 11, x0 = 184, cell = 11, tones = { test: C.blue, build: C.good, again: C.bad };
    rows.forEach((run, k) => { const y = H - 34 + (rows.length > 1 ? k * 15 - 3 : 6); run.spent.forEach((kind, n) => { ctx.globalAlpha = run.now ? 1 : 0.55; ctx.fillStyle = tones[kind]; ctx.fillRect(x0 + n * cell, y, cell - 1.5, tall); ctx.globalAlpha = 1; }); const n = months(run); U.text(ctx, `${n} ${n === 1 ? 'month' : 'months'}`, x0 + run.spent.length * cell + 7, y + 10.5, run.now ? C.ink : C.mute, 13.5); });
  }

  // The visitor who plays by itself rushes the first game and tests twice in the second.
  function direct(S, dt) {
    S.actAt += dt; const glide = (to, next) => { S.drag = true; const k = 1 - Math.exp(-dt * 3.2); setJump(S, { h: lerp(S.jump.h, to.h, k), l: lerp(S.jump.l, to.l, k) }); if (Math.abs(S.jump.h - to.h) + Math.abs(S.jump.l - to.l) < 0.05) { setJump(S, { ...to }); S.drag = false; settle(S); S.actAt = 0; if (next) next(); } };
    if (S.shipped) { if (S.sum > 5) { S.visit++; if (S.visit % 2 === 0) S.runs = []; S.kinds = {}; begin(S); } return; } if (S.testing) { S.actAt = 0; return; }
    if (S.mode === 'test') { if (S.tests < 2 && (S.drag || !solved(S, 0))) { if (S.actAt > 1.2) glide({ h: 3.2, l: 3.1 }); } else if (S.tests < 2) { if (S.actAt > 1.6) { S.actAt = 0; if (S.visit % 2) test(S); else produce(S); } } else if (!solved(S, 1) || S.drag) { if (S.actAt > 1.4) glide({ h: 2.4, l: 4.4 }); } else if (S.actAt > 1.6) produce(S); }
    else if (S.stuck >= 0 || S.drag) { if (S.actAt > 1.6) glide({ h: 2.4, l: 4.4 }); } else S.actAt = 0;
  }

  define('preproduction-first-playable', {
    h: H, fidelity: 'playable',
    modelNote: 'The months are made up: two for a test, half a month for a level. Real tests ask more than one question, and a real team changes a level by hand before it throws it away. The runners are real: a level counts as broken when its runner cannot finish it with the jump you chose.',
    play: { controls: 'drag the jump', tap: 'Tap' },
    hint: 'Drag the yellow point until the runner in the gray room gets through. Then decide: build a second test room, or start full production now. Production makes every level fit the jump of that day. Later the game reaches its caves, and they need something else from the jump. Drag it then and watch the lamps in the cabinet: a level that goes dark was built for the old jump and has to be made again. Finish the game twice, once each way, and compare the two calendars. Blue is testing, green is building, pink is building again.',
    watch: 'One gray test room decides how the jump works, and 15 levels are built for it. Then the caves need a different jump, and seven finished levels have to be made again. Blue months are testing, green ones building, pink ones building again. Count the pink.',
    params: [],
    init() { const S = { t: 0, runs: [], rubble: [], kinds: {}, visit: 0, mine: false, pan: 0, owed: 0, drag: false }; begin(S); S.kinds = {}; return S; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse; if (S.mine === I.auto) { S.mine = !I.auto; S.runs = []; S.rubble = []; S.visit = 0; S.drag = false; S.kinds = {}; begin(S); }
      if (S.mine) {
        I.pinned = true; const hold = () => { const j = wish(m); setJump(S, { h: Math.round(j.h * 20) / 20, l: Math.round(j.l * 20) / 20 }); };
        if (m.clicked) { if (S.shipped) { if (inside(m, { ...TESTS, w: 450 }) && S.sum > 0.6) { S.kinds = {}; begin(S); } } else if (inside(m, BOX)) { S.drag = true; hold(); } else if (inside(m, TESTS) && solved(S, 0)) test(S); else if (inside(m, BUILD)) produce(S); }
        else if (S.drag && m.down) hold(); if (S.drag && !m.down) { S.drag = false; settle(S); }
        const nudge = [['ArrowUp', 0.1, 0], ['ArrowDown', -0.1, 0], ['ArrowRight', 0, 0.1], ['ArrowLeft', 0, -0.1]].filter(([key]) => I.pressed.has(key)); if (nudge.length && !S.shipped) { for (const [, h, l] of nudge) setJump(S, { h: clamp(S.jump.h + h, LOW.h, HIGH.h), l: clamp(S.jump.l + l, LOW.l, HIGH.l) }); S.nudged = 0.7; } if (S.nudged > 0 && (S.nudged -= dt) <= 0) settle(S);
      } else direct(S, dt);
      pass(S, dt); if (S.mode === 'shipped') { S.shipped = true; S.sum += dt; }
      // Runners move in steps of a sixtieth of a second, like the check that decides whether a level can be passed.
      S.owed += dt * 60; const beats = Math.floor(S.owed + 1e-6); S.owed -= beats;
      S.rooms.forEach((q, k) => { q.up = toward(q.up, S.tests > k ? 1 : S.testing && S.tests === k ? 1 - S.left / TEST : 0, 10, dt); q.glow = toward(q.glow || 0, solved(S, k) ? 1 : 0, 6, dt); if (S.tests > k) { for (let n = 0; n < beats; n++) step(q.r, k ? ROOM_B : ROOM_A, S.jump, 1 / 60); if ((q.r.mode === 'done' && q.r.t > 0.2) || (q.r.mode === 'out' && q.r.t > 0.7)) q.r = runner(); } });
      for (const q of S.slots) { q.lit = toward(q.lit, q.level && q.ok ? 1 : 0, 9, dt); if (q.level && q.build === 1) { for (let n = 0; n < beats; n++) step(q.r, q.level, S.jump, 1 / 60); if ((q.r.mode === 'done' && q.r.t > 0.2) || (q.r.mode === 'out' && q.r.t > 0.9)) q.r = runner(); } }
      for (const r of S.rubble) r.t += dt; while (S.rubble.length && S.rubble[0].t > 1.8) S.rubble.shift(); S.pan = toward(S.pan, m.inside ? (m.x / W - 0.5) * 0.9 : Math.sin(S.t * 0.35) * 0.3, 3, dt);
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); overlay(ctx, S, I);
      const [a, b] = S.runs; U.captions = [{ color: C.ink, caption: S.shipped && a && b ? `${a.tests} ${a.tests === 1 ? 'test' : 'tests'} first: ${a.thrown} levels thrown away, ${months(a)} months. ${b.tests} ${b.tests === 1 ? 'test' : 'tests'} first: ${b.thrown} thrown away, ${months(b)} months.`  : S.shipped ? (S.thrown ? `${S.thrown} finished levels were built for a jump that had to change. Make the game again, with a second test first.` : 'Both questions had an answer before the first level was built.') : S.mode === 'build' ? 'Every level is built for the jump of that day. A lit level can be finished with the jump of today.' : 'Preproduction: small gray rooms that show what the jump must do, before anything is built on it.' }];
    },
  });
})();
