// needs: knead
// Skill trees: a potted plant with a real tree on its head. Every point grows a branch, and the branch is what the plant
// can do on its way to the sun. The same rules run every possible build, so the bars show what the winners have in common.
(() => {
  const { U, GL, Glow, Knead, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const { ease, toward, mixed, ball, egg, stick, melt, skin, inside, box, button } = Knead;
  const W = U.W, VIEW = 384, PANEL = 212, H = VIEW + PANEL, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the rules
  // Six nodes on three branches. The outer node of a branch needs the inner one.
  const NODES = [{ key: 'wings', at: [-0.62, 1.66] }, { key: 'shine', at: [-1.0, 2.3], needs: 'wings' }, { key: 'thorns', at: [0, 1.9] }, { key: 'vine', at: [0, 2.6], needs: 'thorns' }, { key: 'lamp', at: [0.62, 1.66] }, { key: 'scent', at: [1.0, 2.3], needs: 'lamp' }];
  const POINTS = 3, TESTS = ['gap', 'slugs', 'dark'];
  // What each node gets past, in each of the three trees.
  const TREES = [
    { key: 'plus', name: 'All +5%', names: ['Leaf', 'Leaf', 'Stem', 'Stem', 'Bud', 'Bud'], gets: {} },
    { key: 'star', name: 'One star', names: ['Jet', 'Glow', 'Thorns', 'Vine', 'Lamp', 'Scent'], gets: { wings: ['gap', 'slugs', 'dark'], shine: ['dark'], thorns: ['slugs'], vine: [], lamp: ['dark'], scent: ['slugs'] } },
    { key: 'real', name: 'Real choices', names: ['Wings', 'Glow', 'Thorns', 'Vine', 'Lamp', 'Scent'], gets: { wings: ['gap'], shine: ['dark'], thorns: ['slugs'], vine: ['gap'], lamp: ['dark'], scent: ['slugs'] } },
  ];
  // Which node gets a build past a test. With +5% only the number of points matters.
  function past(tree, build, test) { if (tree.key === 'plus') return build.length >= POINTS ? 'plus' : null; return build.find((k) => tree.gets[k].includes(test)) || null; }
  const wins = (tree, build) => TESTS.every((test) => past(tree, build, test));
  const BUILDS = []; for (let mask = 0; mask < 64; mask++) { const b = NODES.filter((_, k) => mask >> k & 1); if (b.length === POINTS && b.every((n) => !n.needs || b.some((q) => q.key === n.needs))) BUILDS.push(b.map((n) => n.key)); }
  const REPORT = TREES.map((tree) => { const won = BUILDS.filter((b) => wins(tree, b)); return { won: won.length, share: NODES.map((n) => won.filter((b) => b.includes(n.key)).length / Math.max(1, won.length)) }; });
  const node = (key) => NODES.find((n) => n.key === key), has = (S, key) => S.build.includes(key);
  const canTake = (S, key) => !has(S, key) && S.build.length < POINTS && (!node(key).needs || has(S, node(key).needs));
  const canCut = (S, key) => has(S, key) && S.refund && !NODES.some((n) => n.needs === key && has(S, n.key));

  // ---------------------------------------------------------------- shapes
  const tint = T && Object.fromEntries(Object.entries({ clay: '#d8744a', clay2: '#b95a38', soil: '#4a2f26', stem: '#5a9c38', stem2: '#3f7f34', leaf: '#1f9150', leaf2: '#63c94e', rib: '#c9f0a0', moss: '#7cb64a', moss2: '#4f8f3c', path: '#c9b483', bark: '#7a563d', bark2: '#5a3c2c', inner: '#c79a6a', slug: '#f07a92', slug2: '#ffb3b8', ink: '#1c1418', white: '#ffffff', cactus: '#3f9c7a', spike: '#fff3c8', lamp: '#ffd56a', bell: '#fff0b8', scent: '#a86af0', scent2: '#e0b8ff', gold: '#ffc83d', stone: '#9aa0a0', stone2: '#7a8288', water: '#4aa8b8', red: '#e5483a', cream: '#fff2dc', steel: '#e4e8ee', cheek: '#f0a080' }).map(([k, v]) => [k, light(v)]));
  const orb = (s, x, y, z, r, c, g = 0, n = 12, tall = 1) => s.move(x, y, z).turned([-1, -0.8, -0.4, 0, 0.4, 0.8, 1].map((u) => [Math.sqrt(1 - u * u) * r, u * r * tall]), n, c, { glow: g }).move();
  // A stem along a bent line of points.
  function stem(s, pts, r0, r1, c, n = 7, glow = 0) {
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
    const rings = pts.map((p, k) => { const way = unit(pts[Math.min(k + 1, pts.length - 1)].map((v, q) => v - pts[Math.max(k - 1, 0)][q])), side = unit(cross(way, Math.abs(way[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), up = cross(side, way), r = lerp(r0, r1, k / (pts.length - 1)); return Array.from({ length: n }, (_, j) => { const a = j / n * TAU, out = side.map((v, q) => v * Math.cos(a) + up[q] * Math.sin(a)); return [p.map((v, q) => v + out[q] * r), out]; }); });
    for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j < n; j++) { const a = rings[k][j], b = rings[k][(j + 1) % n], c2 = rings[k + 1][(j + 1) % n], d = rings[k + 1][j]; for (const q of [a, b, c2, a, c2, d]) s.push(q[0], q[1], c, glow); }
    return s;
  }
  const curve = (a, b, c, n = 8) => Array.from({ length: n + 1 }, (_, k) => { const u = k / n; return a.map((v, q) => (1 - u) ** 2 * v + 2 * u * (1 - u) * b[q] + u * u * c[q]); });
  // A leaf along +x with a fold in the middle. cut = how deep the edge is notched.
  function blade(s, long, wide, one, two, { droop = 0.25, fold = 0.25, cut = 0, glow = 0 } = {}) {
    const N = 18, at = (u, v) => { const shape = Math.sin(Math.PI * u ** 0.72) * (1 - cut * (0.5 + 0.5 * Math.cos(u * 34)) * Math.abs(v)), w = wide * Math.max(0.03, shape) * v; return [u * long, -droop * u * u + Math.abs(w) * fold, w]; };
    for (let k = 0; k < N; k++) for (const [v0, v1] of [[-1, -0.5], [-0.5, -0.06], [-0.06, 0.06], [0.06, 0.5], [0.5, 1]]) { const p = [at(k / N, v0), at(k / N, v1), at((k + 1) / N, v1), at((k + 1) / N, v0)]; s.middle = [long / 2, -9, 0]; s.face(p, Math.abs(v0 + v1) < 0.01 ? tint.rib : (k + (Math.abs(v0 + v1) > 1 ? 1 : 0)) % 3 ? one : mixed(one, two, 0.5), glow); } s.middle = [0, 0, 0]; return s;
  }
  // The path: a stream at STREAM, slugs at SLUGS, a hollow log and the sun.
  const STREAM = [5.6, 8.4], SLUGS = 12, LOG = [16.2, 20.2], SUN = 23.6, HOOK = [7, 4.6, -0.2];
  const inStream = (x) => clamp(1 - Math.abs(x - 7) / 1.5, 0, 1), landAt = (x, z) => { const s = ease(inStream(x + 0.18 * Math.sin(z * 2)) * 2.2); return 0.06 * Math.sin(x * 1.3 + z) + 0.05 * Math.sin(z * 2.1 - x) + Math.max(0, -z - 1.6) * 0.16 - s * 0.95; };
  function land() {
    const g = new T.PlaneGeometry(44, 13, 260, 60); g.rotateX(-Math.PI / 2); g.translate(11, 0, -2.6); const p = g.attributes.position, color = [];
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), near = Math.abs(z + 0.12 * Math.sin(x)) < 0.75 ? 1 : 0, h = landAt(x, z) * (near ? 1 : 1); p.setY(k, h); let c = mixed(tint.moss, tint.moss2, U.vnoise(x * 1.4, z * 1.4, 4) * 1.5 - 0.3); c = mixed(c, tint.path, (0.72 - Math.abs(z + 0.12 * Math.sin(x * 0.9)) + 0.2 * (U.vnoise(x * 3, z * 3, 6) - 0.5)) * 5); if (inStream(x) > 0.1) c = mixed(c, tint.stone2, inStream(x) * 2); color.push(...c); }
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(color), 3)); g.setAttribute('glow', new T.BufferAttribute(new Float32Array(p.count), 1)); g.computeVertexNormals(); return g;
  }
  function* garden() {
    const s = new Glow.Solid(), rnd = (k, n) => U.hash(k, n, 12);
    // stones along the stream, mushrooms, giant pots and a boot in the back
    for (let k = 0; k < 26; k++) { const side = k % 2 ? STREAM[0] - 0.1 - rnd(k, 1) * 0.4 : STREAM[1] + 0.1 + rnd(k, 1) * 0.4, z = -3.4 + rnd(k, 2) * 5; if (Math.abs(z) < 0.7) continue; orb(s, side, 0.02, z, 0.14 + 0.2 * rnd(k, 3), k % 3 ? tint.stone : tint.stone2, 0, 8, 0.7); }
    for (let k = 0; k < 20; k++) { const x = -5 + rnd(k, 4) * 32, z = k % 3 ? -1.2 - rnd(k, 5) * 2 : 1.15 + rnd(k, 5) * 0.5, h = 0.18 + 0.4 * rnd(k, 6); if (inStream(x) > 0 || (x > LOG[0] - 0.5 && x < LOG[1] + 0.5)) continue; const y = landAt(x, z); s.move(x, y, z).turned([[0.05, 0], [0.04, h]], 8, tint.cream).turned([[0.04, h * 0.9], [h * 0.62, h * 0.95], [h * 0.5, h * 1.25], [0, h * 1.5]], 12, k % 2 ? tint.red : tint.gold).move(); for (let q = 0; q < 4; q++) orb(s, x + Math.cos(q * 1.7 + k) * h * 0.36, y + h * 1.26, z + Math.sin(q * 1.7 + k) * h * 0.36, h * 0.09, tint.cream, 0, 6, 0.6); }
    yield;
    for (const [x, z, r, h, c] of [[-2.6, -4.6, 1.3, 2.3, tint.clay], [3.2, -5.6, 1.0, 1.7, tint.stone2], [10.2, -5.0, 1.4, 2.4, tint.clay2], [14.2, -4.4, 0.8, 1.3, tint.clay], [22.4, -5.4, 1.5, 2.6, tint.clay]]) { s.move(x, landAt(x, z) - 0.1, z).turned([[r * 0.7, 0], [r * 0.92, h * 0.8]], 26, c).turned([[r * 1.06, h * 0.8], [r * 1.08, h], [r * 0.92, h], [r * 0.88, h * 0.86], [0, h * 0.86]], 26, [c, c, c, tint.soil]).move(); for (let q = 0; q < 9; q++) { const a = q / 9 * TAU + x; stem(s, curve([x, h * 0.9, z], [x + Math.cos(a) * r * 0.5, h + 1.4 + rnd(q, 7), z + Math.sin(a) * r * 0.4], [x + Math.cos(a) * r * 1.5, h + 0.7 + 0.9 * rnd(q, 8), z + Math.sin(a) * r]), 0.05, 0.16, q % 2 ? tint.leaf : tint.moss2, 5); } }
    yield;
    // the branch above the stream that a vine can hold
    stem(s, [[3.4, 7, -3.5], [5.2, 5.6, -1.6], [6.6, 4.8, -0.4], [7.4, 4.6, 0], [8.6, 4.9, 0.3]], 0.34, 0.09, tint.bark, 9); for (let q = 0; q < 7; q++) orb(s, 7.6 + rnd(q, 9) * 1.4, 4.8 + rnd(q, 10) * 0.5, rnd(q, 11) * 0.8 - 0.4, 0.2, q % 2 ? tint.leaf : tint.leaf2, 0, 7, 0.6);
    // the hollow log: its back half, and a rim at both ends
    const [x0, x1] = LOG, R = 1.62, ring = (x, a, r) => [x, 0.98 + Math.sin(a) * r, -0.15 + Math.cos(a) * r * 0.86], from = Math.PI * 0.24, to = Math.PI * 1.62, N = 24;
    for (let j = 0; j < 10; j++) for (let k = 0; k < N; k++) { const a = lerp(from, to, k / N), b = lerp(from, to, (k + 1) / N), xa = lerp(x0, x1, j / 10), xb = lerp(x0, x1, (j + 1) / 10), w = 1 + 0.05 * Math.sin(k * 2.4); s.middle = [xa, 0.98, 9]; const flip = (list, c) => { s.face(list, c); }; s.middle = [(xa + xb) / 2, 0.98, -0.15]; flip([ring(xa, a, R * w), ring(xb, a, R * w), ring(xb, b, R * w), ring(xa, b, R * w)], k % 3 ? tint.bark : tint.bark2); const m = ring((xa + xb) / 2, (a + b) / 2, R * 2.5); s.middle = m; flip([ring(xa, a, R * 0.86), ring(xb, a, R * 0.86), ring(xb, b, R * 0.86), ring(xa, b, R * 0.86)], k % 4 ? tint.bark2 : tint.soil); }
    for (const x of [x0, x1]) for (let k = 0; k < N; k++) { const a = lerp(from, to, k / N), b = lerp(from, to, (k + 1) / N); s.middle = [x + (x === x0 ? 1 : -1), 0.98, 0]; s.face([ring(x, a, R), ring(x, b, R), ring(x, b, R * 0.86), ring(x, a, R * 0.86)], tint.inner); }
    s.middle = [0, 0, 0]; for (let q = 0; q < 6; q++) orb(s, x0 + 0.5 + q * 0.62, 2.55 + 0.05 * Math.sin(q * 3), -0.2, 0.3, q % 2 ? tint.moss : tint.moss2, 0, 8, 0.4);
    return s.build();
  }
  // Blades of grass, as one instanced mesh that bends in the wind.
  function grass(count, place) {
    const s = new Glow.Solid(); for (let q = 0; q < 4; q++) { const y0 = q / 4, y1 = (q + 1) / 4, w = (y) => 0.055 * (1 - y ** 1.6), z = (y) => y * y * 0.35; s.middle = [0, 0.5, -3]; s.face([[-w(y0), y0, z(y0)], [w(y0), y0, z(y0)], [w(y1), y1, z(y1)], [-w(y1), y1, z(y1)]], mixed(tint.moss2, tint.leaf2, y1)); }
    const uniforms = { uTime: { value: 0 } }, material = Glow.clay({ grain: 0.05, side: T.DoubleSide, rim: [0.12, 0.18, 0.05], uniforms, vertex: 'vec3 root = vec3(instanceMatrix[3].xyz); transformed.x += sin(uTime * 1.5 + root.x * 0.9 + root.z) * 0.12 * position.y * position.y;' }), mesh = new T.InstancedMesh(s.build(), material, count), o = new T.Object3D(); let n = 0;
    for (let k = 0; k < count; k++) { const p = place(k); if (!p) continue; o.position.set(p[0], landAt(p[0], p[1]) - 0.03, p[1]); o.rotation.set(0, U.hash(k, 31) * TAU, 0); const h = p[2]; o.scale.set(0.8 + h * 0.5, h, 1); o.updateMatrix(); mesh.setMatrixAt(n++, o.matrix); } mesh.count = n; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.uniforms = uniforms; return mesh;
  }

  function* plant(clay, gloss) {
    const root = new T.Group(), pot = new T.Group(), crown = new T.Group(); root.add(pot); pot.add(crown); const mesh = (s, parent, m = clay) => { const q = new T.Mesh(s.build ? s.build() : s, m); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; parent.add(q); return q; };
    let s = new Glow.Solid(); s.turned([[0, 0.12], [0.34, 0.12], [0.38, 0.16], [0.5, 0.66]], 30, tint.clay).turned([[0.56, 0.64], [0.585, 0.68], [0.585, 0.82], [0.55, 0.86], [0.5, 0.86], [0.48, 0.78], [0, 0.8]], 30, [tint.clay, tint.clay, tint.clay, tint.clay2, tint.clay2, tint.soil]); for (const q of [-1, 1]) orb(s, q * 0.27, 0.41, 0.36, 0.07, tint.cheek, 0, 10, 0.6); mesh(s, pot);
    const eyes = [-1, 1].map((q) => { const e = new Glow.Solid(); orb(e, 0, 0, 0, 0.075, tint.ink, 0, 14, 1.25); orb(e, 0.02, 0.035, 0.062, 0.024, tint.white, 1); const m = mesh(e, pot, gloss); m.position.set(q * 0.155, 0.5, 0.42); return m; });
    const smile = new Glow.Solid(); stem(smile, curve([-0.055, 0.42, 0.44], [0, 0.35, 0.47], [0.055, 0.42, 0.44], 6), 0.013, 0.013, tint.ink, 5); const mouth = mesh(smile, pot, gloss);
    const shoe = new Glow.Solid(); shoe.box(0, 0.06, 0.04, 0.2, 0.13, 0.32, tint.clay2, { bevel: 0.05 }); const feet = [-1, 1].map((q) => { const m = mesh(shoe, root); m.position.set(q * 0.17, 0, 0); return m; });
    yield; s = new Glow.Solid(); stem(s, curve([0, 0.76, 0], [0.05, 1.0, 0], [0, 1.24, 0]), 0.1, 0.085, tint.stem); mesh(s, crown);
    // each node: the branch that leads to it, and what grows there
    const parts = {}, paths = { wings: [[0, 1.2, 0], [-0.4, 1.25, 0]], shine: [[-0.62, 1.66, 0], [-1.05, 1.85, 0]], thorns: [[0, 1.2, 0], [0.08, 1.5, 0]], vine: [[0, 1.9, 0], [-0.1, 2.3, 0]], lamp: [[0, 1.2, 0], [0.4, 1.25, 0]], scent: [[0.62, 1.66, 0], [1.05, 1.85, 0]] };
    for (const n of NODES) { const g = new T.Group(), b = new Glow.Solid(), [a, m] = paths[n.key], end = [...n.at, 0]; stem(b, curve(a, m, end), n.needs ? 0.07 : 0.095, 0.055, n.needs ? tint.stem2 : tint.stem); for (let q = 0; q < 2; q++) { const p = curve(a, m, end)[3 + q * 2]; b.move(...p, q ? 0.4 : 3.4); blade(b, 0.26, 0.09, tint.leaf2, tint.leaf, { droop: -0.05 }); b.move(); } const branch = mesh(b, crown), tip = new T.Group(); tip.position.set(...end); crown.add(tip); g.add(tip); crown.add(g); parts[n.key] = { branch, tip, grown: 0, g }; }
    const thick = Glow.clay({ grain: 0.1, scale: 9, rough: 0.6, side: T.DoubleSide, rim: [0.1, 0.2, 0.08] });
    const wing = new Glow.Solid(); blade(wing, 1.35, 0.5, tint.leaf, tint.leaf2, { droop: 0.3, fold: 0.2, cut: 0.5 }); const wings = [-1, 1].map((q) => { const m = mesh(wing, crown, thick); m.position.set(q * 0.08, 1.16, -0.12); m.scale.x = q; return m; });
    yield; const jet = new Glow.Solid(); jet.turned([[0.12, -0.34], [0.2, -0.24], [0.24, 0], [0.18, 0.26], [0, 0.46]], 18, [tint.red, tint.steel, tint.steel, tint.red]); for (let q = 0; q < 3; q++) { const a = q / 3 * TAU + 0.5; jet.box(Math.cos(a) * 0.26, -0.22, Math.sin(a) * 0.26, 0.16, 0.24, 0.16, tint.red, { bevel: 0.03 }); } parts.jet = mesh(jet, parts.wings.tip, gloss); parts.jet.position.y = 0.2;
    const glowing = new Glow.Solid(); for (let q = 0; q < 6; q++) { glowing.move(0, 0, 0, q / 6 * TAU); blade(glowing, 0.5, 0.15, light('#4fe0b0'), light('#b8ffd8'), { droop: -0.16, glow: 0.75 }); } glowing.move(); orb(glowing, 0, 0.05, 0, 0.1, light('#d8ffe8'), 1.6); mesh(glowing, parts.shine.tip, thick);
    const cactus = new Glow.Solid(); cactus.turned([[0.1, -0.16], [0.27, -0.06], [0.33, 0.12], [0.27, 0.32], [0.12, 0.42], [0, 0.44]], 20, tint.cactus, { wobble: (k) => (k % 2 ? 0.9 : 1.03) }); const spike = (S2, x, y, z, dx, dy, dz, l) => stem(S2, [[x, y, z], [x + dx * l * 0.5, y + dy * l * 0.5, z + dz * l * 0.5], [x + dx * l, y + dy * l, z + dz * l]], 0.02, 0.002, tint.spike, 4); for (let k = 0; k < 40; k++) { const a = k * 2.4, y = 1 - 1.5 * (k + 0.5) / 40, q = Math.sqrt(1 - y * y); spike(cactus, Math.cos(a) * q * 0.31, 0.14 + y * 0.29, Math.sin(a) * q * 0.31, Math.cos(a) * q, y, Math.sin(a) * q, 0.2); } mesh(cactus, parts.thorns.tip);
    const armor = new Glow.Solid(); for (let k = 0; k < 34; k++) { const a = k * 2.4, v = (k + 0.5) / 34, r = lerp(0.4, 0.5, v), front = Math.sin(a) > 0.72 && v < 0.75; if (!front) spike(armor, Math.cos(a) * r, 0.2 + v * 0.42, Math.sin(a) * r, Math.cos(a), 0.15, Math.sin(a), 0.22); } parts.armor = mesh(armor, pot);
    yield; const coil = new Glow.Solid(), loop = Array.from({ length: 30 }, (_, k) => { const u = k / 29, a = u * TAU * 2.1; return [Math.sin(a) * 0.34 * (1 - u * 0.75), 0.05 + 0.42 * u + 0.1 * Math.cos(a), Math.cos(a) * 0.1]; }); stem(coil, loop, 0.055, 0.02, tint.leaf2, 6); for (let k = 2; k < 28; k += 4) { coil.move(...loop[k], k); blade(coil, 0.16, 0.06, tint.leaf, tint.leaf2, { droop: 0 }); } coil.move(); mesh(coil, parts.vine.tip, thick);
    const lamp = new Glow.Solid(); stem(lamp, curve([0, 0, 0], [0.12, 0.5, 0], [0.42, 0.26, 0.08]), 0.045, 0.028, tint.stem); lamp.move(0.42, 0.2, 0.08).turned([[0.29, -0.3], [0.24, -0.2], [0.17, -0.02], [0.06, 0.07], [0, 0.08]], 18, tint.bell, { glow: 0.7, wobble: (k, i) => (i === 0 && k % 3 === 0 ? 0.82 : 1) }).move(); orb(lamp, 0.42, -0.04, 0.08, 0.1, tint.lamp, 3); mesh(lamp, parts.lamp.tip, thick);
    const flower = new Glow.Solid(); for (let q = 0; q < 7; q++) { flower.move(0, 0.06, 0, q / 7 * TAU); blade(flower, 0.56, 0.2, tint.scent, tint.scent2, { droop: -0.24, glow: 0.12 }); } for (let q = 0; q < 5; q++) { flower.move(0, 0.12, 0, q / 5 * TAU + 0.4); blade(flower, 0.32, 0.12, tint.scent2, tint.white, { droop: -0.22, glow: 0.15 }); } flower.move(); orb(flower, 0, 0.16, 0, 0.1, tint.gold, 0.5); mesh(flower, parts.scent.tip, thick).rotation.x = 0.5;
    const bud = new Glow.Solid(); bud.turned([[0.03, -0.13], [0.115, -0.03], [0.1, 0.09], [0, 0.22]], 10, [tint.stem, tint.leaf2, tint.rib], { glow: 0.12 }); for (const n of NODES) parts[n.key].bud = (() => { const m = mesh(bud, crown); m.position.set(...n.at, 0); return m; })();
    return { root, pot, crown, eyes, mouth, feet, parts, wings };
  }
  function slugShape() { return skin((p) => { let d = stick(p, [-0.42, 0.12, 0], [0.3, 0.2, 0], 0.12, 0.2); d = melt(d, stick(p, [0.3, 0.2, 0], [0.42, 0.42, 0], 0.17, 0.15), 0.12); return Math.max(d, 0.005 - p[1]); }, [-0.7, -0.08, -0.35], [0.72, 0.7, 0.35], 0.05, (p) => mixed(tint.slug, tint.slug2, (0.16 - p[1]) * 8 + (Math.sin(p[0] * 22) > 0.6 && p[1] > 0.22 ? 0.5 : 0))); }

  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(g), c, 1.1), 0.0) * (1.0 - dot(q, q) * 0.7); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(31, W / VIEW, 0.5, 60), time = { value: 0 }, slide = { value: 0 }; scene.fog = new T.Fog(0x4c7a48, 10, 27);
    const sky = new T.HemisphereLight(0xd6f0e0, 0x4a5a34, 1.0); scene.add(sky); const key = new T.DirectionalLight(0xffe6b0, 3.0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -4, near: 1, far: 22 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.025; key.shadow.radius = 4; scene.add(key, key.target);
    scene.add(Glow.cover(`uniform float uTime, uSlide; void main() { vec2 q = vAt; vec3 c = mix(vec3(0.06, 0.18, 0.08), vec3(0.20, 0.42, 0.20), smoothstep(0.1, 1.0, q.y)) + vec3(0.65, 0.50, 0.14) * exp(-4.0 * length((q - vec2(0.12, 1.0)) * vec2(1.0, 0.8))); vec2 g = q * vec2(1.63, 1.0) + vec2(uSlide * 0.02, 0.0);
      for (int k = 0; k < 3; k++) { float z = 3.0 + float(k) * 2.2; vec2 p = g * z + vec2(float(k) * 3.7, uTime * 0.02), id = floor(p); vec2 off = vec2(hash(id + float(k)), hash(id + 5.0)) * 0.5 + 0.25; float r = 0.16 + 0.2 * hash(id + 9.0), d = length(fract(p) - off); c += vec3(0.75, 0.80, 0.30) * (smoothstep(r, r - 0.04, d) * 0.13 + smoothstep(0.03, 0.0, abs(d - r)) * 0.05) * hash(id + 2.0) * smoothstep(0.1, 0.7, q.y); }
      float ray = fbm(vec2((q.x + q.y * 0.55) * 7.0 + uSlide * 0.05, uTime * 0.05)); c += vec3(1.0, 0.80, 0.35) * smoothstep(0.45, 0.8, ray) * 0.30 * q.y; gl_FragColor = vec4(c, 1.0); }`, { uTime: time, uSlide: slide }));
    const clay = Glow.clay({ grain: 0.16, scale: 8, rim: [0.16, 0.18, 0.08] }), gloss = Glow.clay({ grain: 0.02, rough: 0.25, rim: [0.2, 0.2, 0.16] }), put = (g, m = clay, cast = true) => { const q = new T.Mesh(g, m); q.castShadow = cast; q.receiveShadow = true; q.frustumCulled = false; scene.add(q); return q; };
    yield; put(land(), Glow.clay({ grain: 0.22, scale: 5, rim: [0.05, 0.07, 0.02] }), false); yield; put(yield* garden());
    yield; const field = grass(3400, (k) => { const x = -8 + U.hash(k, 21) * 38, front = k % 5 === 0, z = front ? 1.35 + U.hash(k, 22) * 1.2 : -1.1 - U.hash(k, 22) ** 1.4 * 6; if (inStream(x) > 0.05 || (x > LOG[0] - 0.2 && x < LOG[1] + 0.2 && z > -1.9 && z < 1.2)) return null; return [x, z, front ? 0.22 + 0.3 * U.hash(k, 23) : 0.35 + 0.75 * U.hash(k, 23)]; }); scene.add(field);
    const stream = new T.Mesh(new T.PlaneGeometry(3.6, 13), new T.ShaderMaterial({ transparent: true, uniforms: { uTime: time }, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vAt; uniform float uTime; ${Glow.NOISE} void main() { float w = fbm(vec2(vAt.x * 1.6, vAt.y * 0.8 + uTime * 0.7)), s = smoothstep(0.62, 0.7, noise(vec2(vAt.x * 5.0, vAt.y * 2.0 + uTime * 1.6))); gl_FragColor = vec4(mix(vec3(0.03, 0.26, 0.30), vec3(0.24, 0.62, 0.60), w) + s * 0.5, 0.86); }` })); stream.rotation.x = -Math.PI / 2; stream.position.set(7, -0.42, -2.6); scene.add(stream);
    yield; const hero = yield* plant(clay, gloss); scene.add(hero.root);
    yield; const body = slugShape(), slugs = [0, 1, 2].map((k) => { const g = new T.Group(), m = new T.Mesh(body, gloss), e = new Glow.Solid(); m.castShadow = true; for (const q of [-1, 1]) { stem(e, [[0.42, 0.5, q * 0.07], [0.45, 0.62, q * 0.1], [0.5, 0.74, q * 0.12]], 0.028, 0.022, tint.slug, 5); orb(e, 0.52, 0.78, q * 0.12, 0.07, tint.white); orb(e, 0.575, 0.785, q * 0.12, 0.04, tint.ink); } const eyes = new T.Mesh(e.build(), gloss); eyes.castShadow = true; g.add(m, eyes); g.eyes = eyes; g.scale.setScalar([1.15, 0.95, 1.25][k]); scene.add(g); return g; });
    const glow = new T.PointLight(0xffd070, 0, 7, 1.6), dark = new T.Mesh(new T.PlaneGeometry(LOG[1] - LOG[0] - 0.1, 2.26), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uDark: { value: 1 }, uAt: { value: new T.Vector2() }, uLamp: { value: 0 } }, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vAt; uniform float uDark, uLamp; uniform vec2 uAt; void main() { vec2 q = abs(vAt) / vec2(1.95, 1.13); float edge = smoothstep(1.0, 0.9, q.x) * smoothstep(1.0, 0.82, q.y); float hole = uLamp * smoothstep(2.1, 0.3, length(vAt - uAt)); gl_FragColor = vec4(0.004, 0.006, 0.016, 0.97 * edge * uDark * (1.0 - hole)); }' })); dark.position.set((LOG[0] + LOG[1]) / 2, 1.14, 0.7); dark.renderOrder = 6; scene.add(glow, dark);
    const dots = Glow.sprites(500), lines = Glow.lines(140, W, VIEW); dots.renderOrder = 11; scene.add(lines, dots); return { view, scene, camera, time, slide, key, sky, hero, slugs, glow, dark, field, dots, lines };
  });

  // ---------------------------------------------------------------- the picture
  const bounce = (u) => (u <= 0 ? 0.001 : u >= 1 ? 1 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);
  function render(ctx, S) {
    const s = build(); if (!s) { Knead.noGL(ctx, VIEW); return; }
    const t = S.t, { hero, dots, lines } = s, r = S.run, tree = TREES[S.tree]; dots.begin(); lines.begin(); s.time.value = t; s.slide.value = S.cam; s.field.uniforms.uTime.value = t;
    // the camera: close while you choose, further off while it runs
    const far = ease(S.far), look = [S.cam + lerp(0, 0.7, far), lerp(1.5, 1.72, far), 0]; s.camera.position.set(look[0] - 0.4 * (1 - far), lerp(2.15, 2.9, far), lerp(7.6, 9.4, far)); s.camera.lookAt(...look); s.camera.updateMatrixWorld(); s.key.position.set(look[0] - 3.5, 8, 6); s.key.target.position.set(look[0], 0, 0); s.key.target.updateMatrixWorld();
    // the plant
    const run = r?.move ?? 0, step = S.stride, land0 = landAt(S.x, 0); hero.root.position.set(S.x, S.y + (inStream(S.x) > 0 ? 0 : land0), 0); hero.root.rotation.y = toward(hero.root.rotation.y, S.turn, 10, 1 / 60); hero.pot.position.y = Math.abs(Math.sin(step)) * 0.09 * run + Math.sin(t * 2.6) * 0.008; hero.pot.rotation.set(0, 0, Math.sin(step) * 0.07 * run + S.tip);
    hero.feet.forEach((f, k) => { const a = step + k * Math.PI; f.position.z = Math.sin(a) * 0.2 * run; f.position.y = Math.max(0, Math.cos(a)) * 0.12 * run + (S.air ? -0.05 : 0); f.rotation.x = -Math.cos(a) * 0.4 * run; });
    const blink = ((t + 1) % 3.3) < 0.1 || S.mood === 'ouch' ? 0.15 : 1; hero.eyes.forEach((e) => { e.scale.y = blink; e.position.y = 0.5 + (S.mood === 'joy' ? 0.02 : 0); }); hero.mouth.rotation.z = S.mood === 'ouch' ? Math.PI : 0; hero.mouth.position.y = S.mood === 'ouch' ? 0.8 : 0;
    S.sway += (-S.sway * 60 - S.swayV * 7 - run * 2 + Math.sin(t * 1.3) * 0.5) * 0; hero.crown.rotation.z = Math.sin(t * 1.4) * 0.02 - run * 0.1 + S.lag;
    const p = hero.parts, plus = tree.key === 'plus', star = tree.key === 'star';
    for (const n of NODES) { const q = p[n.key], g = S.grown[n.key], b = bounce(g), show = g > 0.01; q.branch.visible = show; q.branch.scale.setScalar(0.9 + 0.1 * Math.min(1, b)); if (show) q.branch.scale.set(Math.max(0.01, b), Math.max(0.01, 0.4 + 0.6 * b), Math.max(0.01, b)); q.tip.visible = show && !plus; q.tip.scale.setScalar(Math.max(0.01, b)); q.bud.visible = g < 0.5 || plus; q.bud.scale.setScalar(plus && show ? 1.05 : 1); q.tip.position.set(n.at[0], n.at[1], 0); }
    const wing = plus ? 0 : S.grown.wings, flap = S.pose === 'glide' ? Math.sin(t * 13) * 0.35 - 0.35 : Math.sin(t * 1.8) * 0.06 + 0.28; hero.wings.forEach((m, k) => { const q = k ? 1 : -1, b = bounce(wing) * (S.pose === 'glide' ? 1.25 : 1); m.visible = wing > 0.01 && !star; m.scale.set(q * Math.max(0.01, b), Math.max(0.01, b), Math.max(0.01, b)); m.rotation.set(0.5, q * -0.1, q * -flap); });
    p.jet.visible = star; p.armor.visible = !plus && S.grown.thorns > 0.3; p.armor.scale.setScalar(0.85 + 0.15 * bounce(S.grown.thorns));
    const place = (x, y, z = 0) => hero.crown.localToWorld(new T.Vector3(x, y, z)).toArray(); hero.root.updateMatrixWorld(true);
    if (!plus && wing > 0.5 && star && (S.pose === 'jet' || !r)) { const o = place(-0.62, 1.5); for (let k = 0; k < 18; k++) { const u = (t * 2.2 + k / 18) % 1, on = S.pose === 'jet' ? 1 : 0.25; dots.put(o[0] + (U.hash(k, 1) - 0.5) * 0.14, o[1] - u * 1.5 * on, o[2], 0.16 * (1.1 - u) * (0.4 + 0.6 * on), light(k % 2 ? '#ffd24a' : '#ff6a2a', 2.6), 1 - u); } }
    // light that the plant makes itself
    const shine = plus ? 0 : S.grown.shine, lampOn = plus ? 0 : S.grown.lamp, own = Math.max(shine, lampOn, S.pose === 'jet' ? 1 : 0); s.glow.position.set(S.x + 0.3, 1.9, 1.1); s.glow.color.set(lampOn >= shine ? 0xffd070 : 0x70ffc0); s.glow.intensity = own * 14 * S.shade;
    if (lampOn > 0.5) { const o = place(1.02, 1.78, 0.08); dots.put(...o, 0.5 + 0.03 * Math.sin(t * 3), light('#ffc65a', 0.55 + S.shade), 0.8); } if (shine > 0.5) { const o = place(-1.0, 2.35); dots.put(...o, 0.55 + 0.04 * Math.sin(t * 2), light('#5affc0', 0.4 + S.shade), 0.7); for (let k = 0; k < 8; k++) { const u = (t * 0.3 + k / 8) % 1; dots.put(o[0] + Math.sin(k * 4 + t) * 0.45, o[1] - 0.2 + u * 0.8, o[2] + 0.2, 0.025, light('#a8ffe0', 1.6), Math.sin(u * Math.PI)); } }
    if (!plus && S.grown.scent > 0.5) { const o = place(1.0, 2.4), much = S.pose === 'scent' ? 34 : 7; for (let k = 0; k < much; k++) { const u = (t * 0.42 + k / much) % 1; dots.put(o[0] + u * (S.pose === 'scent' ? 2.2 : 0.4) + Math.sin(k * 5 + t * 2) * 0.22, o[1] + 0.25 - u * (S.pose === 'scent' ? 1.5 : -0.3) + Math.sin(k * 3 + t) * 0.12, o[2] + 0.2 + (k % 3) * 0.1, 0.09 + 0.13 * u, light('#c08aff', 1), 0.32 * (1 - u), DOT.puff); } }
    // buds that wait for a point
    if (!r || r.end) for (const n of NODES) { const o = place(...n.at), open = canTake(S, n.key); if (S.grown[n.key] < 0.5) { const from = n.needs ? node(n.needs).at : [0, 1.24], a = place(...from), can = open ? 1 : 0.35; for (let k = 0; k < 7; k++) lines.put(a.map((v, q) => lerp(v, o[q], (k + 0.2) / 7)), a.map((v, q) => lerp(v, o[q], (k + 0.65) / 7)), 3.2, open ? [1.5, 1.5, 0.8] : [0.5, 0.6, 0.4], can); if (open) dots.put(o[0], o[1] + 0.03, 0.1, 0.24 + 0.05 * Math.sin(t * 4), [1.6, 1.4, 0.6], 0.8, DOT.ring); } if (plus && S.grown[n.key] > 0.5) dots.put(o[0], o[1], 0.1, 0.2, [0.5, 0.6, 0.3], 0.5); }
    // the vine, when it holds the branch above the stream
    if (S.pose === 'vine') { const a = place(0, 2.75), b = HOOK; let was = a; for (let k = 1; k <= 14; k++) { const u = k / 14, q = a.map((v, i) => lerp(v, b[i], u)); q[0] += Math.sin(u * 9 + t * 5) * 0.05; lines.put(was, q, 7, light('#7fd069', 1.1), 1); lines.put(was, q, 3, light('#d0ffa0', 0.8), 1); was = q; } }
    // slugs
    s.slugs.forEach((g, k) => { const q = S.slugs[k]; g.position.set(q.x, landAt(q.x, q.z) + q.y, q.z); g.rotation.set(0, q.turn, q.roll); const sq = 1 + 0.08 * Math.sin(t * 4 + k * 2) * (1 - q.sleep); g.scale.set((1.05 + k * 0.1) * sq, (1.05 + k * 0.1) * (1 - 0.35 * q.sleep) / sq, 1.05 + k * 0.1); g.eyes.scale.y = 1 - 0.3 * q.sleep; if (q.sleep > 0.6) for (let z = 0; z < 2; z++) { const u = (t * 0.4 + z / 2 + k * 0.3) % 1; dots.put(q.x + 0.4 + u * 0.3, 0.8 + u * 0.7, q.z, 0.05 + 0.05 * u, [1.2, 1.1, 1.6], (1 - u) * 0.8, DOT.ring); } });
    // the log
    const d = s.dark.material.uniforms; d.uDark.value = 0.94; d.uAt.value.set(S.x - s.dark.position.x + 0.2, 0.3); d.uLamp.value = own * (S.x > LOG[0] - 1.4 ? 1 : 0); if (own * S.shade < 0.5) for (let k = 0; k < 4; k++) { const bx = LOG[0] + 0.7 + k * 0.85 + 0.05 * Math.sin(t + k), by = 1.2 + 0.7 * U.hash(k, 6), wink = (t * 0.7 + k * 1.3) % 4 < 0.15 ? 0 : 1; for (const q of [-1, 1]) dots.put(bx + q * 0.09, by, 0.75, 0.05, [2.2, 1.9, 0.5], wink * 0.95, DOT.disc, { tall: 1.4 }); } else for (let k = 0; k < 4; k++) { const bx = LOG[0] + 0.7 + k * 0.85, by = 1.2 + 0.7 * U.hash(k, 6) + 0.08 * Math.sin(t * 5 + k), w = Math.abs(Math.sin(t * 14 + k)); for (const q of [-1, 1]) dots.put(bx + q * 0.09 * w, by, 0.8, 0.12, light(k % 2 ? C.pink : C.yellow, 1.1), 1, DOT.disc, { tall: 1.3, solid: 1 }); dots.put(bx, by, 0.85, 0.035, [0.1, 0.05, 0.1], 1, DOT.disc, { tall: 2.6, solid: 1 }); }
    // splash, the sun and dust
    if (S.splash > 0) for (let k = 0; k < 40; k++) { const u = (1 - S.splash) * 1.3 - U.hash(k, 5) * 0.2, w = U.hash(k, 3) * TAU, q = 0.5 + U.hash(k, 4); if (u < 0) continue; dots.put(S.splashX + Math.cos(w) * u * 1.3 * q, -0.4 + u * 4.2 * q - u * u * 5.4, Math.sin(w) * u * q + 0.3, 0.07, [0.6, 1.3, 1.4], clamp(1.2 - u, 0, 1), DOT.disc, { solid: 1 }); }
    for (let k = 0; k < 9; k++) lines.put([SUN - 1.4 + k * 0.36, 6, -1.4], [SUN - 2.6 + k * 0.5, 0, 0.4], 26, [1.0, 0.8, 0.35], 0.14 + 0.05 * Math.sin(t * 0.8 + k), 0.2); dots.put(SUN - 0.4, 0.1, 0.2, 1.5, [1.4, 1.1, 0.4], 0.55); dots.put(SUN + 2.2, 5.0, -3, 3.4, [2.2, 1.6, 0.5], 0.8); dots.put(SUN + 2.2, 5.0, -3, 0.95, [3.4, 2.9, 1.5], 1, DOT.disc);
    for (let k = 0; k < 40; k++) { const x = S.cam - 6 + 13 * ((U.hash(k, 7) + t * 0.006 * (1 + k % 3)) % 1); dots.put(x, 0.4 + 3.4 * ((U.hash(k, 8) + t * 0.02) % 1), -1.5 + 2.6 * U.hash(k, 9), 0.018, [1.5, 1.4, 0.7], 0.55, DOT.disc); }
    if (S.party > 0) for (let k = 0; k < 80; k++) { const v = (3 - S.party) * (0.4 + 0.3 * U.hash(k, 61)) - 0.2 * U.hash(k, 62); if (v < 0 || v > 1.2) continue; const w = U.hash(k, 63) * TAU; dots.put(S.x + Math.cos(w) * v * 2.4, 2 + Math.sin(w) * v * 1.6 - v * v * 0.9, 0.7, 0.05, light([C.yellow, C.accent, C.pink, C.blue][k % 4], 0.9), clamp(1.4 - v, 0, 1), DOT.square, { solid: 1, turn: t * 4 + k, tall: 0.5 }); }
    lines.end(); dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.26, expose: 0.98, time: t });
    S.buds = NODES.map((n) => GL.toScreen(place(...n.at), s.camera, 0, 0, W, VIEW)); S.head = GL.toScreen([S.x, 0.9, 0], s.camera, 0, 0, W, VIEW);
  }

  // ---------------------------------------------------------------- the panel
  const CHIPS = NODES.map((n, k) => ({ key: n.key, k, x: 8 + k * 105, y: VIEW + 8, w: 99, h: 92 }));
  const KINDS = TREES.map((q, k) => ({ k, name: q.name, x: 8 + k * 210, y: VIEW + 108, w: 204, h: 46 }));
  const GO = { x: 428, y: VIEW + 160, w: 204, h: 46 }, BACK = { x: 8, y: VIEW + 160, w: 414, h: 46 };
  function badge(ctx, test, x, y, state) {
    ctx.save(); ctx.translate(x, y); U.circle(ctx, 0, 0, 19, state === 'ok' ? C.good : state === 'no' ? C.bad : C.bg + 'd8'); const ink = state ? C.bg : C.ink; ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
    if (test === 'gap') { for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(-10, k * 6); ctx.quadraticCurveTo(-5, k * 6 - 5, 0, k * 6); ctx.quadraticCurveTo(5, k * 6 + 5, 10, k * 6); ctx.stroke(); } }
    else if (test === 'slugs') { ctx.beginPath(); ctx.moveTo(-12, 8); ctx.quadraticCurveTo(-4, -4, 5, 3); ctx.quadraticCurveTo(8, -4, 11, 0); ctx.quadraticCurveTo(13, 8, 9, 8); ctx.closePath(); ctx.fill(); for (const k of [6, 11]) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 1, -8); ctx.stroke(); } }
    else { ctx.beginPath(); ctx.arc(-1, 0, 11, 0.7, 5.2); ctx.arc(5, -3, 9, 4.4, 1.5, true); ctx.fill(); } ctx.restore();
  }
  function overlay(ctx, S, I) {
    const m = S.mine ? I?.mouse : null, over = (b) => Boolean(m?.inside && inside(m, b)), tree = TREES[S.tree], rep = REPORT[S.tree], left = POINTS - S.build.length;
    pill(ctx, 12, 12, S.say, { size: 20, color: S.tone });
    TESTS.forEach((q, k) => badge(ctx, q, W - 118 + k * 46, 32, S.marks[q]));
    if ((!S.run || S.run.end) && S.buds) S.buds.forEach((p, k) => { if (!p) return; const key = NODES[k].key, open = canTake(S, key), taken = has(S, key); if (!open && !taken) return; const name = tree.key === 'plus' ? '+5%' : tree.names[k]; ctx.font = U.font(18, 700); const side = NODES[k].at[0], x = p[0] + (side < 0 ? -26 : side > 0 ? 26 : 0), y = p[1] + (side ? 6 : -27); ctx.textAlign = side < 0 ? 'right' : side > 0 ? 'left' : 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = C.bg; if (!taken || tree.key === 'plus') { ctx.strokeText(name, x, y); ctx.fillStyle = C.ink; ctx.fillText(name, x, y); } ctx.lineWidth = 1; });
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    for (const b of CHIPS) {
      const mine = has(S, b.key), open = canTake(S, b.key), share = rep.share[b.k], bad = share > 0.9; box(ctx, b, mine ? C.good : over(b) ? C.grid : C.bg2, mine ? null : open ? C.yellow : C.line, open ? 2 : 1.5);
      ctx.font = U.font(18.5, 700); const word = tree.names[b.k], fit = Math.min(1, 86 / ctx.measureText(word).width); ctx.font = U.font(18.5 * fit, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = mine ? C.bg : open ? C.ink : C.mute; ctx.fillText(word, b.x + b.w / 2, b.y + 25); if (tree.key === 'plus') { ctx.font = U.font(15, 600); ctx.fillText('+5%', b.x + b.w / 2, b.y + 43); }
      ctx.fillStyle = mine ? '#00000030' : C.grid; ctx.beginPath(); ctx.roundRect(b.x + 10, b.y + 74, b.w - 20, 9, 4.5); ctx.fill(); if (share > 0) { ctx.fillStyle = mine ? C.bg : bad ? C.bad : C.info; ctx.beginPath(); ctx.roundRect(b.x + 10, b.y + 74, Math.max(9, (b.w - 20) * share), 9, 4.5); ctx.fill(); }
      U.text(ctx, `${Math.round(share * 100)}%`, b.x + b.w / 2, b.y + 67, mine ? C.bg : bad ? C.bad : C.ink, tree.key === 'plus' ? 17 : 20, 'center');
    }
    for (const b of KINDS) button(ctx, b, b.name, { on: S.tree === b.k, tone: b.k === 2 ? C.good : b.k ? C.yellow : C.blue, size: 20, hot: over(b) });
    button(ctx, BACK, S.refund ? 'Points come back: tap a branch' : 'No refunds: a point is spent for good', { on: false, tone: S.refund ? C.info : C.bad, size: 19, hot: over(BACK) });
    const busy = S.run && !S.run.end; button(ctx, GO, busy ? 'Stop' : left ? `${left} ${left === 1 ? 'point' : 'points'} left` : 'To the sun!', { on: !busy && !left, off: !busy && left > 0, tone: busy ? C.line : C.good, size: 21, hot: over(GO) });
    Knead.drawHand(ctx, S.hand);
  }

  // ---------------------------------------------------------------- what happens
  const slugsHome = () => [0, 1, 2].map((k) => ({ x: SLUGS + (k - 1) * 0.95, z: [0.25, -0.2, 0.15][k], y: 0, turn: Math.PI, roll: 0, sleep: 0, vx: 0, vy: 0 }));
  function home(S) { if (S.x > 4) S.cam = 0; Object.assign(S, { run: null, x: 0, y: 0, turn: 0, tip: 0, pose: '', air: false, mood: '', marks: {}, slugs: slugsHome(), party: 0, splash: 0, stride: 0 }); note(S); }
  function note(S) { const tree = TREES[S.tree], rep = REPORT[S.tree], left = POINTS - S.build.length; if (S.run && !S.run.end) return; if (left) { S.say = tree.key === 'plus' ? 'Three points. Does it matter where?' : tree.key === 'star' ? 'Three points. One node is in every win' : 'Three points for six branches'; S.tone = C.yellow; } else { S.say = tree.key === 'plus' ? `${rep.won} builds, all the same run` : tree.key === 'star' ? `${rep.won} of ${BUILDS.length} builds win, all with Jet` : `${rep.won} of ${BUILDS.length} builds win, none shares them all`; if (tree.key === 'real') S.say = `${rep.won} of ${BUILDS.length} builds win, each in its own way`; S.tone = tree.key === 'real' ? C.good : C.bad; } }
  function tap(S, key) {
    if (S.run && !S.run.end) return; if (S.run) home(S); if (canTake(S, key)) { S.build.push(key); note(S); } else if (canCut(S, key)) { S.build.splice(S.build.indexOf(key), 1); S.say = 'Cut back. The point is yours again'; S.tone = C.info; }
    else if (has(S, key)) { S.say = S.refund ? 'Cut the outer branch first' : 'No way back. Only a new plant'; S.tone = C.bad; } else if (S.build.length >= POINTS) { S.say = S.refund ? 'No points left. Tap a branch to cut it' : 'No points left, and none come back'; S.tone = C.bad; } else { S.say = 'This grows from the branch below it'; S.tone = C.yellow; }
  }
  function go(S) { if (S.run && !S.run.end) { home(S); return; } if (S.build.length < POINTS) return; home(S); S.run = { k: 0, act: null, t: 0, move: 1 }; S.say = 'Off to the sun'; S.tone = C.ink; }
  function pickTree(S, k) { S.tree = k; S.build = []; home(S); }
  const STARTS = { gap: STREAM[0] - 0.35, slugs: SLUGS - 2.3, dark: LOG[0] - 0.5 }, ENDS = { gap: STREAM[1] + 0.5, slugs: SLUGS + 2.1, dark: LOG[1] + 0.6 };
  const PASS = { gap: { wings: 'The leaves carry it across', vine: 'The vine swings it across', plus: 'A jump, 15% longer', jet: 'Jet, straight over' }, slugs: { thorns: 'Nobody bites a cactus', scent: 'The scent puts them to sleep', plus: 'A push, 15% stronger', jet: 'Jet again' }, dark: { shine: 'The leaves light the way', lamp: 'The lamp lights the way', plus: 'Eyes, 15% better', jet: 'And jet once more' } };
  const FAIL = { gap: 'Too far, and nothing to cross with', slugs: 'The slugs love soft leaves', dark: 'Too dark to go on' };
  function run(S, dt) {
    const r = S.run; r.t += dt; S.stride += dt * 11 * r.move; const tree = TREES[S.tree]; S.turn = 1.15;
    if (r.end) { r.move = 0; S.pose = ''; S.turn = 0; if (r.won) { S.mood = 'joy'; S.y = Math.abs(Math.sin(r.t * 5)) * 0.35 * Math.max(0, 1 - r.t * 0.3); } return; }
    if (!r.act) {
      r.move = 1; S.x += dt * 2.9; S.y = 0; S.pose = ''; S.air = false; S.mood = ''; S.tip = 0; const test = TESTS[r.k];
      if (test && S.x >= STARTS[test]) { S.x = STARTS[test]; const how = past(tree, S.build, test); r.act = test; r.how = how && tree.key === 'star' && how === 'wings' ? 'jet' : how; r.t = 0; S.say = how ? PASS[test][r.how] : FAIL[test]; S.tone = how ? C.good : C.bad; }
      if (!test && S.x >= SUN) { r.end = r.won = true; r.t = 0; S.party = 3; S.say = tree.key === 'plus' ? 'Won, like every other build here' : tree.key === 'star' ? 'Won. Was there a choice?' : 'Won, in one of four ways'; S.tone = tree.key === 'real' ? C.good : C.yellow; } return;
    }
    const from = STARTS[r.act], to = ENDS[r.act], done = () => { S.marks[r.act] = 'ok'; r.act = null; r.k++; S.y = 0; S.tip = 0; };
    if (!r.how) { // it does not work out
      const u = r.t; r.move = 0; S.mood = 'ouch';
      if (r.act === 'gap') { if (u < 0.75) { S.x = from + u * 2.2; S.y = Math.sin(Math.min(1, u / 0.75) * Math.PI * 0.9) * 0.9; S.air = true; S.mood = ''; } else { if (!r.wet) { r.wet = true; S.splash = 1; S.splashX = S.x; } S.y = toward(S.y, -1.0 + 0.05 * Math.sin(u * 6), 6, dt); S.tip = (u - 0.75) * 0.6; } }
      else if (r.act === 'slugs') { S.x = from + Math.min(0.9, u * 1.4); S.slugs.forEach((q, k) => { q.x = toward(q.x, S.x + 0.75 + k * 0.35, 3, dt); q.y = Math.abs(Math.sin(u * 9 + k)) * 0.14; }); if (u > 0.9) S.tip = Math.sin(u * 38) * 0.1; }
      else { S.x = from + Math.min(1.5, u * 1.3); S.tip = u > 1.1 ? Math.sin(u * 30) * 0.08 : 0; r.move = u < 1.1 ? 0.5 : 0; }
      if (u > 2.6) { S.marks[r.act] = 'no'; const was = S.marks; home(S); S.marks = was; S.run = { end: true, won: false, t: 0, move: 0 }; S.say = S.refund ? 'Cut a branch and try another' : 'Stuck with it. No refunds'; S.tone = S.refund ? C.info : C.bad; } return;
    }
    const long = { jet: r.act === 'dark' ? 1.7 : 1.3, wings: 2.1, vine: 2, thorns: 1.9, scent: 3.2, shine: 2.1, lamp: 2.1, plus: r.act === 'gap' ? 1.1 : 2.3 }[r.how], u = clamp(r.t / long, 0, 1); r.move = 1; S.x = lerp(from, to, u);
    if (r.how === 'jet') { S.pose = 'jet'; S.air = true; r.move = 0; S.y = Math.sin(u * Math.PI) * (r.act === 'dark' ? 0.25 : 1.25); S.tip = -0.16; }
    else if (r.how === 'wings') { S.pose = 'glide'; S.air = true; r.move = 0; S.y = Math.sin(Math.min(1, u * 1.0) * Math.PI) * 1.0 + Math.sin(r.t * 13) * 0.04; S.tip = -0.1; }
    else if (r.how === 'vine') { S.pose = 'vine'; S.air = true; r.move = 0; const a = lerp(-0.72, 0.72, ease(u)); S.x = lerp(from, to, 0.5) + Math.sin(a) / Math.sin(0.72) * (to - from) / 2; S.y = (1 - Math.cos(a)) * -0.0 + 0.25 + 0.7 * (u * 2 - 1) ** 2 - 0.95 * (Math.abs(u * 2 - 1) ** 6); S.tip = -a * 0.6; }
    else if (r.act === 'gap') { S.air = true; r.move = 0; S.y = Math.sin(u * Math.PI) * 1.1; }
    else if (r.how === 'thorns' || (r.how === 'plus' && r.act === 'slugs')) S.slugs.forEach((q, k) => { if (!q.hit && S.x > q.x - 0.75) { q.hit = true; q.vx = 1.6 + k * 0.5; q.vy = r.how === 'plus' ? 1.6 : 4.4; q.vz = k % 2 ? -2.0 : -1.4; } });
    else if (r.how === 'scent') { S.pose = 'scent'; S.x = lerp(from, to, ease((u - 0.35) / 0.65)); r.move = u < 0.35 ? 0 : 0.7; S.slugs.forEach((q, k) => { q.sleep = clamp((u - 0.12 - k * 0.05) * 6, 0, 1); q.z = toward(q.z, k % 2 ? -0.95 : 0.85, u > 0.12 ? 1.6 : 0, dt); }); }
    if (u >= 1) done();
  }

  // The visitor who plays alone.
  const at = (b) => [b.x + b.w * 0.6, b.y + b.h * 0.62], press = (p, rest = 0.45) => [['to', p], ['tap'], ['rest', rest]], grow = (...keys) => keys.flatMap((k) => press(at(CHIPS.find((c) => c.key === k))));
  const TOUR = [['rest', 1], ...grow('wings', 'lamp', 'scent'), ['rest', 0.5], ...press(at(GO)), ['end'], ['rest', 2.6], ...grow('scent', 'lamp', 'wings'), ...grow('thorns', 'vine', 'wings'), ...press(at(GO)), ['end'], ['rest', 1.8], ...grow('wings', 'lamp'), ...press(at(GO)), ['end'], ['rest', 2.6], ...grow('vine', 'scent'), ...press(at(GO)), ['end'], ['rest', 2],
    ...press(at(KINDS[1]), 1.4), ...grow('wings', 'thorns', 'lamp'), ...press(at(GO)), ['end'], ['rest', 2.4], ...press(at(KINDS[0]), 1.4), ...grow('thorns', 'lamp', 'scent'), ...press(at(GO)), ['end'], ['rest', 2.4], ...press(at(KINDS[2]), 0.8)];
  function direct(S, dt) {
    const h = S.hand; Knead.stepHand(h, dt, !S.run || S.run.end); h.down = S.think > 0 && S.tapped; S.think -= dt; if (S.think > 0 || h.u < 1) return; S.tapped = false; const [what, a] = TOUR[S.tour % TOUR.length];
    if (what === 'end') { if (S.run?.end) S.tour++; return; } S.tour++; if (what === 'rest') S.think = a; else if (what === 'to') Knead.sendHand(h, a[0], a[1], 0.55); else { S.think = 0.16; S.tapped = true; act(S, h.x, h.y); }
  }
  function act(S, x, y) {
    const m = { x, y }, c = CHIPS.find((b) => inside(m, b)); if (c) { tap(S, c.key); return; } const q = KINDS.find((b) => inside(m, b)); if (q) { pickTree(S, q.k); return; } if (inside(m, GO)) { go(S); return; } if (inside(m, BACK)) { S.refund = !S.refund; if (S.refund) note(S); else { S.say = 'Now every point is for good'; S.tone = C.bad; } return; }
    if (y < VIEW && S.buds && (!S.run || S.run.end)) { let best = 34, key = null; S.buds.forEach((p, k) => { const d = p ? Math.hypot(p[0] - x, p[1] - y) : 99; if (d < best) { best = d; key = NODES[k].key; } }); if (key) tap(S, key); }
  }

  define('skill-trees', {
    h: H, fidelity: 'playable',
    modelNote: 'The bars come from running every way to spend three points through the same rules, seven builds in all. The plant, its branches and the three obstacles are made up, and each branch either gets past an obstacle or does not. In a real game builds are close or far apart by degrees, so you need many simulated or recorded runs to see the same thing.',
    play: { controls: 'grow three branches', tap: 'Tap' },
    hint: 'Spend three points: tap a bud on the plant or its name below, and the branch grows. Then send the plant to the sun, past a stream, some slugs and a dark log. Tap a branch to cut it and get the point back. The bar under each name says how many of the winning builds have it. Compare the three trees: in one all nodes are +5%, in one a single node wins everything, and in one you can win in four ways. Then switch the refunds off and choose again.',
    watch: 'In the tree with real choices the plant wins with wings, a lamp and a scent, fails with wings and a vine in the dark, and wins again with thorns and a lamp. In the tree with one star every winner has the jet. In the tree of +5% every build makes the same run.',
    params: [],
    init() { const S = { t: 0, mine: false, tree: 2, build: [], refund: true, grown: Object.fromEntries(NODES.map((n) => [n.key, 0])), cam: 0, far: 0, shade: 0, lag: 0, sway: 0, swayV: 0, tour: 0, think: 0.4, hand: Knead.hand() }; home(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.tour = 0; S.think = 0.4; S.refund = true; pickTree(S, 2); }
      if (S.mine) { I.pinned = true; Knead.stepHand(S.hand, dt, false); if (I.mouse.clicked) act(S, I.mouse.x, I.mouse.y); NODES.forEach((n, k) => { if (I.pressed.has(`Digit${k + 1}`)) tap(S, n.key); }); if (I.pressed.has('Space') && !I.mouse.down) go(S); } else direct(S, dt);
      if (S.run) run(S, dt); for (const n of NODES) S.grown[n.key] = clamp(S.grown[n.key] + (has(S, n.key) ? 2.2 : -4) * dt, 0, 1);
      for (const q of S.slugs) if (q.hit) { q.vy -= 9 * dt; q.x += q.vx * dt; q.z = Math.max(-2.3, q.z + q.vz * dt); q.y += q.vy * dt; q.roll += dt * 7; if (q.y < 0) { q.y = 0; q.vy = q.vx = q.vz = 0; q.roll = Math.PI; } }
      S.splash = Math.max(0, S.splash - dt * 0.9); S.party = Math.max(0, S.party - dt); const away = S.run && !(S.run.end && !S.run.won); S.cam = toward(S.cam, S.x, S.run ? 5 : 3, dt); S.far = toward(S.far, away ? 1 : 0, 2.4, dt); S.shade = toward(S.shade, S.x > LOG[0] - 1.4 && S.x < LOG[1] + 0.6 ? 1 : 0, 5, dt); S.lag = toward(S.lag, S.pose ? 0.12 : 0, 6, dt);
    },
    draw(ctx, S, P, w, h, I) { render(ctx, S); overlay(ctx, S, I); const k = S.tree; U.captions = [{ color: k === 2 ? C.good : C.bad, caption: k === 2 ? 'Every obstacle has two answers on different branches, so good players can disagree. The bars show how many winning builds have each node.' : k ? 'One node gets past everything. All winning builds have it, so the tree has one answer.' : 'Every node adds 5%. All builds win with the same run, and the plant never looks or acts different.' }]; },
  });
})();
