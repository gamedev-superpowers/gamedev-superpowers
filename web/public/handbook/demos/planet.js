// needs: knead
// Crafting systems: you write the recipe for a balloon and a robot on a very small planet has to make it. Every
// ingredient lies somewhere, so the recipe is the route. Boards are made next to the bench with a lot of presses, and
// there is only one pearl, which two machines could use.
(() => {
  const { U, GL, Glow, Knead, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const { ease, toward, mixed, ball, stick, melt, skin, inside, box, button } = Knead;
  const W = U.W, VIEW = 392, PANEL = 196, H = VIEW + PANEL, TAU = Math.PI * 2, DEG = Math.PI / 180;

  // ---------------------------------------------------------------- the rules
  // at = where it lies, in degrees round the planet. The bench is at zero. presses = what it takes to have one in the hand.
  const STUFF = [
    { key: 'board', name: 'Boards', at: 17, presses: 8, folded: 1, tone: '#c98f55' },
    { key: 'kelp', name: 'Kelp', at: 84, presses: 1, tone: '#5fbf6a' },
    { key: 'pearl', name: 'Pearl', at: 112, presses: 1, tone: '#f3e6ff', only: true },
    { key: 'ice', name: 'Ice', at: 180, presses: 1, tone: '#9fe4ff' },
    { key: 'ember', name: 'Ember', at: 248, presses: 1, tone: '#ff7a3a' },
    { key: 'petal', name: 'Petals', at: 312, presses: 1, tone: '#ff8fc0' },
  ];
  const PARTS = ['Balloon', 'Basket', 'Fire'], STEPS = ['log', 'plank', 'board'];
  const stuff = (key) => STUFF.find((s) => s.key === key), wrap = (a) => ((a % 360) + 360) % 360, near = (a) => wrap(a + 180) - 180;
  const pressesFor = (key, folded) => { const s = stuff(key); return (folded && s.folded) || s.presses; };
  // What a recipe asks of whoever makes it. Assembling costs one press.
  function judge(recipe, folded) {
    const places = [...new Set(recipe)].filter((k) => k !== 'board').length, presses = recipe.reduce((n, k) => n + pressesFor(k, folded), 1), choices = recipe.includes('pearl') ? 1 : 0;
    const say = places + choices === 0 ? (presses > 9 ? 'A chore' : 'Just a button') : choices ? 'A trip and a choice' : places > 1 ? 'A journey' : 'A trip';
    return { places, presses, choices, say, tone: places + choices === 0 ? C.bad : places + choices > 1 ? C.good : C.yellow };
  }
  // The shortest way to every place and back: round the planet, or out and back on either side.
  function route(recipe) {
    const stops = [...new Set(recipe)].map((k) => stuff(k)).sort((a, b) => a.at - b.at), cost = (list) => { let at = 0, sum = 0; for (const s of list) { sum += Math.abs(near(s.at - at)); at = s.at; } return sum + Math.abs(near(at)); };
    const tries = [stops, [...stops].reverse()]; for (let k = 1; k < stops.length; k++) tries.push([...stops.slice(0, k), ...stops.slice(k).reverse()], [...stops.slice(k).reverse(), ...stops.slice(0, k)]);
    return tries.sort((a, b) => cost(a) - cost(b))[0];
  }

  // ---------------------------------------------------------------- the planet. Angles go clockwise from the top
  const R = 2.5;
  const bump = (a, at, wide) => { const d = Math.abs(near(a - at)) / wide; return d < 1 ? (1 - d * d) ** 2 : 0; };
  function height(a, z) {
    const sea = clamp((bump(a, 98, 40) * 1.7), 0, 1), side = Math.exp(-((z + 0.1) ** 2) / 0.9);
    let h = 0.05 * Math.sin(a * DEG * 7 + z * 3) + 0.04 * Math.sin(a * DEG * 13 - z * 5);
    h -= sea * 0.62 + bump(a, 112, 14) * 0.1; h += bump(a, 180, 34) * 0.95 * side + bump(a, 164, 16) * 0.3 * Math.exp(-((z + 0.7) ** 2) / 0.2) + bump(a, 198, 15) * 0.36 * Math.exp(-((z + 0.55) ** 2) / 0.2);
    const cone = Math.hypot(near(a - 248) * DEG * R, z + 0.75), hill = Math.max(0, 1 - cone / 1.25); h += hill * 1.35 - Math.max(0, 0.32 - cone) * 2.6;
    return h * (Math.abs(near(a)) < 26 ? 0.35 : 1);
  }
  const ground = (a, z = 0) => Math.sqrt(R * R - z * z) + height(wrap(a), z);
  const spot = (a, z = 0, up = 0) => { const r = ground(a, z) + up; return [Math.sin(a * DEG) * r, Math.cos(a * DEG) * r, z]; };
  const WATER = R - 0.05;

  const tint = T && Object.fromEntries(Object.entries({ grass: '#7cc068', grass2: '#4f9a52', meadow: '#a9d66a', meadow2: '#ffb3cc', sand: '#f0d59a', deep: '#3b8d92', snow: '#fbfdff', rock: '#8f8ba8', lava: '#5a3a4c', ash: '#7d5463', glow: '#ff8a2a', trunk: '#8a5a3c', leaf: '#3f9150', leaf2: '#63b356', pine: '#2f7a68', wood: '#c98f55', wood2: '#a06a3c', cream: '#fff2dc', red: '#e0503f', dark: '#3a2c36', pink: '#ff8fc0', pink2: '#ffd0e2', gold: '#ffc94a', kelp: '#4fae5a', kelp2: '#8fd06a', pearl: '#fff4ff', shell: '#ffb09a', shell2: '#ffd9c4', ice: '#a9e6ff', ice2: '#e4f8ff', ember: '#ff6a2a', white: '#ffffff', core: '#c9805a' }).map(([k, v]) => [k, light(v)]));
  function globe() {
    const geometry = new T.SphereGeometry(1, 220, 150); geometry.rotateX(Math.PI / 2); const p = geometry.attributes.position, color = [], n = p.count;
    for (let k = 0; k < n; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), flat = Math.hypot(x, y), a = wrap(Math.atan2(x, y) / DEG), fade = clamp(flat * 2.2, 0, 1), r = R + height(a, z * R) * fade; p.setXYZ(k, x * r, y * r, z * r);
      const h = height(a, z * R) * fade, n3 = (f, k) => (U.vnoise(x * f + 9, y * f + 3, k) + U.vnoise(z * f + 5, x * f + 7, k + 1) + U.vnoise(y * f + 1, z * f + 2, k + 2)) / 3, q = clamp((n3(4.5, 4) - 0.5) * 2.4 + 0.5, 0, 1), cone = Math.hypot(near(a - 248) * DEG * R, z * R + 0.75);
      let c = mixed(tint.grass, tint.grass2, q * 1.4 - 0.2); c = mixed(c, mixed(tint.meadow, tint.meadow2, (n3(11, 8) - 0.56) * 9), bump(a, 312, 52) * 2.4);
      c = mixed(c, tint.sand, (bump(a, 98, 56) * 1.6 - 0.25) * 2); c = mixed(c, tint.deep, (-0.2 - h) * 3); c = mixed(c, tint.snow, bump(a, 180, 54) * 2.6 + (q - 0.5) * 0.5); if (bump(a, 180, 40) > 0.1) c = mixed(c, tint.rock, (0.47 - n3(5, 12)) * 11 * bump(a, 180, 44));
      c = mixed(c, mixed(tint.ash, tint.lava, q), (1.75 - cone) * 1.6 * bump(a, 248, 48) * 1.5); if (cone < 0.3) c = tint.glow.map((v) => v * 1.6);
      c = mixed(c, mixed(tint.grass, tint.grass2, q), (0.2 - flat) * 5); color.push(...c);
    }
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(color), 3)); geometry.setAttribute('glow', new T.BufferAttribute(new Float32Array(n).map((_, k) => { const a = wrap(Math.atan2(p.getX(k), p.getY(k)) / DEG); return Math.hypot(near(a - 248) * DEG * R, p.getZ(k) + 0.75) < 0.3 ? 1.3 : 0; }), 1)); geometry.computeVertexNormals(); return geometry;
  }
  // Draws `work` standing on the ground at an angle. Solid cannot tilt, so every thing is its own piece and is turned after.
  function stand(a, z, work, up = 0, turn = 0) { const s = new Glow.Solid(); work(s); const g = s.build(); g.rotateY(turn); g.rotateZ(-a * DEG); g.translate(...spot(a, z, up)); return g; }
  function join(list) { const out = new T.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]]) { const all = new Float32Array(list.reduce((n, g) => n + g.attributes[name].array.length, 0)); let at = 0; for (const g of list) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; } out.setAttribute(name, new T.BufferAttribute(all, size)); } return out; }
  const orb = (s, x, y, z, r, c, g = 0, n = 10, tall = 1) => s.move(x, y, z).turned([-1, -0.75, 0, 0.75, 1].map((u) => [Math.sqrt(1 - u * u) * r, u * r * tall]), n, c, { glow: g }).move();
  function* scenery() {
    const all = [], add = (...a) => all.push(stand(...a));
    // the bench, a tent and a flag
    add(0, -0.62, (s) => { s.box(0, 0.3, 0, 0.86, 0.07, 0.4, tint.wood, { bevel: 0.02 }); for (const x of [-0.36, 0.36]) for (const z of [-0.14, 0.14]) s.box(x, 0.12, z, 0.07, 0.34, 0.07, tint.wood2, { bevel: 0.015 }); s.box(-0.3, 0.38, 0, 0.16, 0.1, 0.12, tint.rock, { bevel: 0.03 }).box(0.24, 0.35, 0.05, 0.2, 0.03, 0.14, tint.cream, { bevel: 0.006 }); });
    add(-12, -0.95, (s) => { s.middle = [0, 0.2, 0]; const p = [[-0.5, 0, 0.45], [0.5, 0, 0.45], [0.5, 0, -0.45], [-0.5, 0, -0.45]], top = [[0, 0.85, 0.34], [0, 0.85, -0.45]]; s.face([p[0], top[0], top[1], p[3]], tint.red); s.face([p[1], top[0], top[1], p[2]], tint.cream); s.face([p[0], [-0.06, 0, 0.44], top[0]], tint.red); s.face([p[1], [0.06, 0, 0.44], top[0]], tint.cream); s.middle = [0, 0, 0]; s.box(0, 0.45, 0.2, 0.3, 0.6, 0.02, tint.gold, { bevel: 0.005, glow: 0.5 }); });
    yield;
    // a wood. Everything a board needs grows next to the bench
    for (let k = 0; k < 26; k++) { const a = 12 + U.hash(k, 1) * 34, z = -0.6 - U.hash(k, 2) * 1.45, h = 0.62 + 0.6 * U.hash(k, 3), c = k % 3 ? tint.leaf : tint.leaf2; add(a, z, (s) => { s.box(0, h * 0.25, 0, 0.09, h * 0.6, 0.09, tint.trunk, { bevel: 0.02 }); if (k % 2) { orb(s, 0, h * 0.8, 0, h * 0.38, c); orb(s, 0.12, h * 1.02, 0.03, h * 0.25, tint.leaf2); } else s.turned([[h * 0.34, h * 0.35], [0, h * 0.95]], 9, c, { smooth: false }).turned([[h * 0.26, h * 0.68], [0, h * 1.22]], 9, c, { smooth: false }); }); }
    for (let k = 0; k < 46; k++) { const a = 318 + U.hash(k, 6) * 104, z = 0.4 + 1.5 * U.hash(k, 7); add(a, z, (s) => { if (k % 4 === 0) orb(s, 0, 0.03, 0, 0.06 + 0.05 * U.hash(k, 8), tint.rock, 0, 6, 0.7); else for (let q = 0; q < 3; q++) s.move((q - 1) * 0.05, 0, 0, q * 2).turned([[0.03, 0], [0.018, 0.08], [0, 0.17 + 0.05 * q]], 4, k % 4 === 1 ? tint.leaf2 : tint.leaf, { smooth: false }).move(); }); }
    for (let k = 0; k < 3; k++) add(17 + k * 2.4, -0.3 - k * 0.02, (s) => s.turned([[0.085, 0], [0.08, 0.13], [0, 0.135]], 10, [tint.trunk, tint.wood]));
    yield;
    // the beach and the sea floor
    for (let k = 0; k < 30; k++) { const a = 76 + U.hash(k, 11) * 17, z = -1.3 + 1.9 * U.hash(k, 12), tall = 0.34 + 0.4 * U.hash(k, 13); if (Math.abs(z) < 0.12) continue; add(a, z, (s) => { for (let q = 0; q < 6; q++) s.box(Math.sin(q * 1.3 + k) * 0.05, (q + 0.5) * tall / 6, 0, 0.1 - q * 0.011, tall / 5.4, 0.022, q % 2 ? tint.kelp : tint.kelp2, { bevel: 0.006, glow: 0.05 }); }, -0.02, U.hash(k, 14) * 3); }
    for (let k = 0; k < 12; k++) add(70 + U.hash(k, 15) * 56, -1.2 + 2.2 * U.hash(k, 16), (s) => orb(s, 0, 0, 0, 0.06 + 0.07 * U.hash(k, 17), [tint.shell, tint.rock, tint.pink][k % 3], 0, 7));
    add(64, -0.75, (s) => { s.box(0, 0.4, 0, 0.05, 0.85, 0.05, tint.wood2); s.turned([[0.5, 0.72], [0.3, 0.92], [0, 0.98]], 12, tint.red, { smooth: false }); }); add(112, -0.24, (s) => { s.turned([[0.05, 0], [0.24, 0.05], [0.27, 0.12]], 14, tint.shell, { wobble: (q) => (q % 2 ? 0.88 : 1) }); s.move(0, 0.12, -0.2).turned([[0.27, 0], [0.24, 0.12], [0.08, 0.3], [0, 0.31]], 14, tint.shell2, { wobble: (q) => (q % 2 ? 0.88 : 1) }).move(); });
    yield;
    // snow
    for (let k = 0; k < 20; k++) { const a = k % 2 ? 147 + U.hash(k, 21) * 18 : 197 + U.hash(k, 21) * 17, z = -1.3 + 2.1 * U.hash(k, 22), h = 0.4 + 0.3 * U.hash(k, 23); if (Math.abs(z) < 0.3) continue; add(a, z, (s) => { s.box(0, 0.05, 0, 0.07, 0.16, 0.07, tint.trunk); for (let q = 0; q < 3; q++) s.turned([[h * (0.4 - q * 0.1), h * (0.18 + q * 0.27)], [0, h * (0.62 + q * 0.27)]], 9, q > 1 ? tint.snow : tint.pine, { smooth: false }); }); }
    for (let k = 0; k < 13; k++) add(173 + U.hash(k, 25) * 15, k % 3 ? -0.3 - 0.35 * U.hash(k, 26) : 0.32 + 0.2 * U.hash(k, 26), (s) => { const h = 0.18 + 0.34 * U.hash(k, 27); s.turned([[0.07, 0], [0.085, h * 0.7], [0, h]], 5, tint.ice, { smooth: false, glow: 0.28 }); }, -0.03);
    // embers and black rock
    for (let k = 0; k < 22; k++) { const z = -1.4 + 2.3 * U.hash(k, 31); if (Math.abs(z) < 0.14) continue; add(226 + U.hash(k, 32) * 44, z, (s) => s.turned([[0.1 + 0.1 * U.hash(k, 33), 0], [0.07, 0.16], [0, 0.22 + 0.2 * U.hash(k, 34)]], 6, k % 4 ? tint.lava : tint.ember, { smooth: false, glow: k % 4 ? 0 : 0.9 }), -0.03); }
    yield;
    // the side that faces you: small things only, so that they never hide the robot
    for (let k = 0; k < 90; k++) { const a = 146 + U.hash(k, 71) * 176, z = 0.5 + 1.6 * U.hash(k, 72), kind = bump(a, 180, 52) > 0.12 ? 0 : bump(a, 248, 42) > 0.1 ? 1 : 2, h = U.hash(k, 73); add(a, z, (s) => {
      if (kind === 0) { if (k % 2) orb(s, 0, 0, 0, 0.07 + 0.1 * h, tint.snow, 0, 8, 0.6); else if (k % 4) for (let q = 0; q < 2; q++) s.turned([[0.13 - q * 0.04, 0.05 + q * 0.1], [0, 0.2 + q * 0.12]], 7, q ? tint.snow : tint.pine, { smooth: false }); else s.turned([[0.04, 0], [0.05, 0.1 + 0.1 * h], [0, 0.2 + 0.1 * h]], 5, tint.ice, { smooth: false, glow: 0.25 }); }
      else if (kind === 1) s.turned([[0.06 + 0.05 * h, 0], [0.05, 0.07], [0, 0.12 + 0.1 * h]], 6, k % 5 ? tint.lava : tint.ember, { smooth: false, glow: k % 5 ? 0 : 0.8 });
      else { s.box(0, 0.05, 0, 0.018, 0.12, 0.018, tint.leaf, { bevel: 0.002 }); s.move(0, 0.11, 0).turned([[0.02, 0], [0.07, 0.03], [0.05, 0.045], [0, 0.03]], 10, [tint.pink, tint.white, tint.gold][k % 3], { wobble: (q) => (q % 2 ? 0.65 : 1), glow: 0.1 }).move(); }
    }); }
    yield;
    // giant flowers
    for (let k = 0; k < 24; k++) { const a = 288 + U.hash(k, 41) * 52, z = k % 3 ? -0.45 - 1.35 * U.hash(k, 42) : 0.45 + U.hash(k, 42), h = 0.3 + 0.75 * U.hash(k, 43), c = [tint.pink, tint.gold, tint.white, tint.red][k % 4], r = 0.12 + 0.09 * U.hash(k, 44); if (near(a) > -20) continue; add(a, z, (s) => { s.box(0, h / 2, 0, 0.035, h, 0.035, tint.leaf); s.move(0, h, 0).turned([[0.02, -0.08], [r, -0.03], [r * 1.5, 0.05], [r * 1.3, 0.09], [0.04, 0.05]], 15, c, { wobble: (q) => (q % 3 ? 1 : 0.66), glow: 0.06 }).turned([[0.09, 0.03], [0.08, 0.12], [0, 0.15]], 9, tint.gold, { glow: 0.12 }).move(); if (k % 3 === 0) orb(s, 0.09, h * 0.4, 0, 0.06, tint.leaf, 0, 6, 0.4); }); }
    return join(all);
  }

  // ---------------------------------------------------------------- the balloon. Each part takes the look of what it is made of
  const WAYS = {
    board: { n: 12, wobble: () => 1, paint: [tint?.wood, tint?.wood2, tint?.wood, tint?.wood2, tint?.wood, tint?.wood2, tint?.wood, tint?.wood2], smooth: false, glow: 0 },
    kelp: { n: 18, wobble: (k) => (k % 3 ? 1 : 0.86), paint: [tint?.kelp2, tint?.kelp, tint?.kelp2, tint?.kelp, tint?.kelp2, tint?.kelp, tint?.kelp2, tint?.kelp], smooth: true, glow: 0.05 },
    pearl: { n: 28, wobble: () => 1, paint: [tint?.pearl], smooth: true, glow: 0.18 },
    ice: { n: 7, wobble: () => 1, paint: [tint?.ice, tint?.ice2, tint?.ice, tint?.ice2, tint?.ice], smooth: false, glow: 0.22 },
    ember: { n: 14, wobble: (k, i) => 0.93 + 0.12 * U.hash(k, i, 3), paint: [tint?.ember, tint?.lava, tint?.ember, tint?.lava, tint?.ember, tint?.lava], smooth: false, glow: 0.55 },
    petal: { n: 20, wobble: (k, i) => 1 - (k % 4 ? 0 : 0.34 - 0.045 * i), paint: [tint?.pink2, tint?.pink, tint?.pink, tint?.pink, tint?.pink, tint?.pink], smooth: true, glow: 0.06 },
  };
  function envelope(key) {
    const s = new Glow.Solid(), w = WAYS[key], opt = { smooth: w.smooth, glow: w.glow, wobble: w.wobble }, rings = key === 'petal' ? [[0.68, -0.5], [0.52, -0.32], [0.49, -0.08], [0.47, 0.18], [0.38, 0.42], [0.2, 0.6], [0, 0.66]] : key === 'ice' ? [[0.17, -0.52], [0.58, -0.05], [0.5, 0.3], [0.2, 0.62], [0, 0.72]] : [[0.17, -0.56], [0.36, -0.34], [0.54, -0.08], [0.6, 0.16], [0.52, 0.4], [0.33, 0.58], [0.12, 0.66], [0, 0.67]];
    s.turned(rings, w.n, w.paint, opt); if (key === 'board') for (const [r, y] of [[0.555, -0.08], [0.545, 0.38]]) s.turned([[r, y - 0.03], [r + 0.02, y], [r, y + 0.03]], 24, tint.dark);
    if (key === 'petal') s.box(0, 0.72, 0, 0.05, 0.2, 0.05, tint.leaf).turned([[0.2, 0.62], [0.1, 0.7], [0, 0.71]], 8, tint.leaf, { wobble: (k) => (k % 2 ? 0.5 : 1) });
    return s.build();
  }
  function basket(key) {
    const s = new Glow.Solid(), w = WAYS[key]; if (key === 'board') { for (const q of [-1, 1]) { s.box(q * 0.19, 0, 0, 0.04, 0.24, 0.4, tint.wood); s.box(0, 0, q * 0.19, 0.4, 0.24, 0.04, tint.wood2); } s.box(0, -0.11, 0, 0.38, 0.03, 0.38, tint.wood2); return s.build(); }
    s.turned([[0, -0.14], [0.15, -0.13], [0.21, 0], [0.245, 0.12], [0.2, 0.12], [0.17, 0]], Math.max(8, w.n), w.paint, { smooth: w.smooth, glow: w.glow, wobble: w.wobble }); return s.build();
  }

  const NEAR = [[0, 4.7, 8.4], [0, 2.72, 0]], FAR = [[0, 5.2, 10.8], [0, 3.55, 0]];
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(g), c, 1.12), 0.0) * (1.0 - dot(q, q) * 0.45); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(31, W / VIEW, 1, 60), time = { value: 0 }, turn = { value: 0 }; 
    scene.add(new T.HemisphereLight(0xcfe6ff, 0x8a6fa8, 1.0)); const key = new T.DirectionalLight(0xffecc8, 2.9); key.position.set(-4, 7, 5.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4.4, bottom: -4, near: 1, far: 18 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3; scene.add(key);
    scene.add(Glow.cover(`uniform float uTime, uTurn; void main() { vec2 q = vAt; vec3 c = mix(vec3(1.0, 0.50, 0.30), vec3(0.90, 0.42, 0.52), smoothstep(0.0, 0.35, q.y)); c = mix(c, vec3(0.24, 0.30, 0.66), smoothstep(0.25, 0.75, q.y)); c = mix(c, vec3(0.05, 0.10, 0.34), smoothstep(0.6, 1.1, q.y));
      float m = length((q - vec2(0.84, 0.78)) * vec2(1.63, 1.0)); vec2 mo = (q - vec2(0.84, 0.78)) * vec2(1.63, 1.0); float crater = smoothstep(0.55, 0.72, noise(mo * 34.0 + 3.0)) * 0.22 + smoothstep(0.6, 0.7, noise(mo * 70.0)) * 0.1; c = mix(c, vec3(1.0, 0.88, 0.70) * (1.0 - crater) * (0.35 + 0.75 * smoothstep(0.17, 0.02, length(mo + vec2(0.035, -0.035)))), smoothstep(0.103, 0.099, m)); c += vec3(0.55, 0.38, 0.40) * exp(-m * 7.0) * 0.45;
      vec2 g = q * vec2(46.0, 28.0) + vec2(uTurn * 1.2, 0.0), id = floor(g); float star = smoothstep(0.09, 0.0, length(fract(g) - 0.5 - (vec2(hash(id), hash(id + 9.0)) - 0.5) * 0.7)) * step(0.72, hash(id + 4.0)); c += star * 1.4 * smoothstep(0.4, 0.85, q.y) * step(0.11, m);
      float n = fbm(vec2(q.x * 3.2 + uTurn * 0.9 + uTime * 0.006, q.y * 7.0)); c = mix(c, vec3(1.1, 0.74, 0.66), smoothstep(0.5, 0.78, n) * 0.55 * smoothstep(1.0, 0.3, q.y)); gl_FragColor = vec4(c, 1.0); }`, { uTime: time, uTurn: turn }));
    const world = new T.Group(); scene.add(world); const clay = Glow.clay({ grain: 0.16, scale: 8, rim: [0.22, 0.2, 0.28] });
    const put = (geometry, material = clay, parent = world, cast = true) => { const m = new T.Mesh(geometry, material); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; parent.add(m); return m; };
    yield; put(globe(), Glow.clay({ grain: 0.05, scale: 7, rim: [0.16, 0.2, 0.3] })); yield; put(yield* scenery());
    // water: only the part over the sea is drawn
    yield; const sea = new T.SphereGeometry(WATER, 150, 90); sea.rotateX(Math.PI / 2); const water = new T.Mesh(sea, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: time }, vertexShader: 'varying vec3 vOwn, vN, vE; uniform float uTime; void main() { vOwn = position; vec4 p = modelMatrix * vec4(position * (1.0 + 0.004 * sin(position.x * 9.0 + uTime * 1.6) * sin(position.z * 7.0 + uTime)), 1.0); vN = normalize(mat3(modelMatrix) * position); vE = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 vOwn, vN, vE; uniform float uTime; ${Glow.NOISE} void main() { float a = degrees(atan(vOwn.x, vOwn.y)); if (abs(a - 98.0) > 39.0 || length(vOwn.xy) < 0.75) discard; vec3 n = normalize(vN), e = normalize(vE); float f = pow(1.0 - max(dot(n, e), 0.0), 2.2), w = noise(vOwn.xz * 5.0 + vOwn.y * 4.0 + uTime * 0.5), spark = smoothstep(0.74, 0.86, noise(vOwn.xz * 13.0 + vOwn.y * 11.0 - uTime * 0.9)); gl_FragColor = vec4(mix(vec3(0.03, 0.34, 0.46), vec3(0.42, 0.82, 0.86), f + w * 0.18) + spark * 0.5, 0.30 + 0.45 * f); }` })); water.renderOrder = 3; world.add(water);
    yield; const robot = Knead.robot(); scene.add(robot.root);
    // clouds go round on their own
    yield; const sky = new T.Group(); scene.add(sky); const white = Glow.clay({ grain: 0.04, rim: [0.3, 0.28, 0.34] }); for (let k = 0; k < 7; k++) { const a = k * 51 + U.hash(k, 51) * 20, s = new Glow.Solid(); for (let q = 0; q < 5; q++) orb(s, (q - 2) * 0.2, 0.05 * Math.sin(q * 2 + k), 0, 0.13 + 0.1 * Math.sin((q + 0.5) / 5 * Math.PI), tint.white, 0.12, 12, 0.8); const m = put(s.build(), white, sky, false), r = 3.75 + 0.35 * U.hash(k, 52); m.position.set(Math.sin(a * DEG) * r, Math.cos(a * DEG) * r, k % 2 ? -1.5 : -1.9); m.rotation.z = -a * DEG; }
    yield; const craft = new T.Group(), hang = new T.Group(), shiny = Glow.clay({ grain: 0.06, scale: 12, rough: 0.35, rim: [0.3, 0.26, 0.36] }); scene.add(craft); craft.add(hang); const balloons = {}, baskets = {};
    for (const { key: k } of STUFF) { balloons[k] = put(envelope(k), shiny, hang); baskets[k] = put(basket(k), shiny, craft); yield; }
    const lying = {}, held = {}; for (const { key: k } of STUFF) { const g = piece(k); lying[k] = put(g, shiny, scene); held[k] = [0, 1, 2].map(() => put(g, shiny, scene)); }
    const rope = new Glow.Solid(); for (const x of [-1, 1]) for (const z of [-1, 1]) for (let q = 0; q < 6; q++) rope.box(x * lerp(0.17, 0.15, q / 6), q * 0.105 + 0.12, z * lerp(0.17, 0.15, q / 6), 0.014, 0.11, 0.014, tint.cream, { bevel: 0.002 }); const ropes = put(rope.build(), shiny, craft);
    const pole = new Glow.Solid(); pole.box(0, 0.86, -0.16, 0.05, 1.85, 0.05, tint.wood2).box(0, 1.72, -0.12, 0.3, 0.16, 0.012, tint.red, { bevel: 0.003 }); const mast = put(pole.build(), shiny, craft);
    const hammer = new Glow.Solid(); hammer.box(0, -0.16, 0, 0.03, 0.3, 0.03, tint.wood2).box(0, -0.3, 0, 0.1, 0.09, 0.2, tint.rock, { bevel: 0.02 }); const tool = put(hammer.build(), shiny, robot.arms[1]); tool.position.set(0, -0.18, 0.02); tool.rotation.x = -1.4;
    const dots = Glow.sprites(500); scene.add(dots); return { view, scene, camera, time, turn, world, robot, sky, craft, hang, balloons, baskets, ropes, mast, tool, dots, lying, held };
  });

  // ---------------------------------------------------------------- the picture
  // One of each ingredient, small enough to hold.
  function piece(key) {
    const s = new Glow.Solid(); if (key === 'board') for (let k = 0; k < 3; k++) s.move(0, k * 0.055, 0, k * 0.25 - 0.2).box(0, 0, 0, 0.36, 0.045, 0.12, k % 2 ? tint.wood2 : tint.wood, { bevel: 0.01 });
    else if (key === 'kelp') for (let k = 0; k < 5; k++) for (let q = 0; q < 5; q++) s.move((k - 2) * 0.05 + Math.sin(q * 1.4 + k) * 0.025, q * 0.075 - 0.12, (k % 2) * 0.04).box(0, 0, 0, 0.055, 0.085, 0.02, (q + k) % 2 ? tint.kelp : tint.kelp2, { bevel: 0.005, glow: 0.12 });
    else if (key === 'pearl') orb(s, 0, 0, 0, 0.13, tint.pearl, 0.7, 20);
    else if (key === 'ice') for (const [x, h, r] of [[-0.09, 0.2, 0.05], [0.02, 0.33, 0.065], [0.11, 0.17, 0.045]]) s.move(x, -0.13, 0).turned([[r * 0.8, 0], [r, h * 0.7], [0, h]], 5, tint.ice, { smooth: false, glow: 0.45 });
    else if (key === 'ember') { s.turned([[0, -0.12], [0.12, -0.07], [0.14, 0.02], [0.08, 0.12], [0, 0.16]], 7, [tint.lava, tint.ember, tint.gold, tint.ember], { smooth: false, glow: 1.0 }); }
    else s.turned([[0.02, -0.05], [0.1, -0.01], [0.17, 0.06], [0.14, 0.08], [0.03, 0.03]], 15, tint.pink, { wobble: (q) => (q % 3 ? 1 : 0.62), glow: 0.15 }).turned([[0.05, 0.02], [0.04, 0.08], [0, 0.09]], 8, tint.gold, { glow: 0.3 });
    return s.move().build();
  }
  const FIRES = { board: ['#ffb04a', '#ff7a2a'], kelp: ['#8dffa0', '#4fd07a'], pearl: ['#fff0ff', '#c8a8ff'], ice: ['#bff2ff', '#6fc8ff'], ember: ['#ffd24a', '#ff4a1a'], petal: ['#ffc0dc', '#ff7ab4'] };
  function render(ctx, S) {
    const s = build(); if (!s) { Knead.noGL(ctx, VIEW); return; }
    const t = S.t, { robot, dots, craft, hang } = s; dots.begin(); s.time.value = t; s.turn.value = S.trek / 360; s.world.rotation.z = S.at * DEG; s.sky.rotation.z = (S.at * 0.8 + t * 1.4) * DEG;
    const aloft = S.phase === 'fly' ? ease(S.wait / 2.4) : 0, boat = S.way === 'sail', a = wrap(S.at), floor = ground(a), inSea = floor < WATER - 0.12;
    // the machine, on the bench side of the robot, then in the air
    const made = S.parts, show = ['build', 'choose', 'fly', 'done'].includes(S.phase); craft.visible = show;
    const sail = boat ? ease(aloft * 1.4) : 0, base = lerp(floor, WATER, sail), cx = 0.62 * (1 - aloft), cy = base + 0.16 + (boat ? 0.04 * Math.sin(t * 2.2) * sail : aloft * (0.55 + 0.1 * Math.sin(t * 0.9)));
    if (show) {
      craft.position.set(cx, cy, 0.12 * (1 - aloft)); craft.rotation.set(0, 0.3 + (boat ? 0 : Math.sin(t * 0.4) * 0.25), Math.sin(t * 1.4) * 0.05 * (0.3 + aloft)); craft.scale.setScalar(1.15 + 0.25 * aloft);
      const grown = (k) => { const u = clamp((S.phase === 'build' ? S.wait * 2.2 - k : 9), 0, 1); return u <= 0 ? 0.001 : 1 + Math.sin(u * Math.PI) * 0.25 * (1 - u) - (1 - u) ** 3; };
      for (const { key } of STUFF) { s.balloons[key].visible = made[0] === key; s.baskets[key].visible = made[1] === key; } s.baskets[made[1]].scale.setScalar(grown(0)); hang.scale.setScalar(grown(1)); s.ropes.visible = S.phase !== 'build' || S.wait > 0.9;
      hang.position.set(0.02 * sail, 1.36 - 0.24 * sail, -0.12 * sail); hang.rotation.set(0.12 * sail, 0.5 * sail, 0); hang.scale.z *= 1 - 0.8 * sail; s.ropes.scale.set(1, 1 - 0.75 * sail, 1); s.mast.visible = sail > 0.05; s.mast.scale.y = Math.max(0.01, sail);
      const [one, two] = FIRES[made[2]], lit = grown(2); if (lit > 0.5) for (let k = 0; k < 16; k++) { const u = (t * 1.3 + k / 16) % 1, w = U.hash(k, 3) - 0.5, cold = ['ice', 'petal', 'kelp', 'pearl'].includes(made[2]); dots.put(cx + w * 0.16 * (1 - u) + Math.sin(t * 3 + k) * 0.02, cy + 0.42 + u * (cold ? 0.42 : 0.34), craft.position.z + 0.02 * k / 16, 0.05 * (1.2 - u), light(k % 2 ? one : two, cold ? 1.4 : 2.6), 1 - u, made[2] === 'kelp' ? DOT.ring : made[2] === 'petal' || made[2] === 'ice' ? DOT.square : DOT.glow, { turn: t * 3 + k }); }
    }
    // the robot
    const walk = S.phase === 'walk', hit = S.phase === 'press' || S.phase === 'build', swing = hit ? Math.abs(Math.sin(S.swing * Math.PI)) : 0, inside = aloft > 0 || S.phase === 'fly', tilt = (Math.atan2(ground(a + 3) - ground(a - 3), 6 * DEG * R)) * (walk ? 1 : 0);
    const hop = S.phase === 'fly' ? clamp(S.wait / 0.5, 0, 1) : 0, x = inside ? craft.position.x * hop : 0, y = inside ? lerp(floor, cy - 0.06, hop) + Math.sin(hop * Math.PI) * 0.4 : floor;
    robot.root.position.set(x, y + (inSea && !inside ? 0.05 + 0.03 * Math.sin(t * 3) : 0), inside ? craft.position.z : 0.02); robot.root.scale.setScalar(inside ? 0.8 : 1.12); robot.root.rotation.set(0, inside ? 0.3 : S.face, 0); robot.root.rotation.z = inside ? craft.rotation.z : clamp(tilt * 0.4, -0.35, 0.35) * 1;
    const tired = S.phase === 'press' && S.presses > 6; robot.pose({ t, walk: S.stride, run: walk ? 1 : 0, wind: walk ? 0.8 : inside ? 0.5 : 0.16, arm: hit ? [0.3, 0.5 + swing * 1.9] : inside ? [2.5 + 0.3 * Math.sin(t * 7), 0.4] : S.carry && walk ? [1.1, 1.1] : S.phase === 'got' ? [2.6, 2.6] : [0, 0], look: [walk || inside ? 0 : -S.face * 0.4 + 0.25 * Math.sin(t * 0.8), tired ? 0.22 : 0], blink: (t % 3.1) < 0.1, squint: tired ? 0.8 : 0 }); s.tool.visible = hit;
    if (inSea && !inside) for (let k = 0; k < 7; k++) { const u = (t * 0.7 + k / 7) % 1; dots.put(Math.sin(k * 9 + t) * 0.12, floor + 0.7 + u * (WATER - floor) * 0.7, 0.2, 0.02 + 0.02 * U.hash(k, 4), [0.8, 1.2, 1.3], 0.9 * (1 - u), DOT.ring); }
    if (tired) for (let k = 0; k < 3; k++) { const u = (t * 0.5 + k / 3) % 1; dots.put(0.3 + u * 0.25, floor + 0.95 + u * 0.5, 0.2, 0.05 + 0.03 * u, [0.9, 0.95, 1.1], 1 - u, DOT.puff, { solid: 0.6 }); }
    if (hit && S.swing % 1 > 0.42 && S.swing % 1 < 0.75) for (let k = 0; k < 9; k++) { const u = (S.swing % 1 - 0.42) * 3, w = U.hash(k, Math.floor(S.swing)) * TAU; dots.put(0.32 + Math.cos(w) * u * 0.3, floor + 0.3 + Math.sin(w) * u * 0.3, 0.3, 0.035, light(stuff(S.now || 'board').tone, 1.5), 1 - u, DOT.square, { turn: k + u * 6 }); }
    // what is there to pick up, and what is being carried
    for (const q of STUFF) {
      const m = s.lying[q.key], d = near(q.at - S.at); m.visible = q.key !== 'board' && !(q.only && (S.taken || S.spent)) && Math.abs(d) < 100; if (!m.visible) continue;
      const want = S.stops.some((v) => v.key === q.key), r = ground(q.at) + 0.3 + 0.05 * Math.sin(t * 2 + q.at), px = Math.sin(d * DEG) * r, py = Math.cos(d * DEG) * r; m.position.set(px, py, 0.12); m.rotation.set(0.25, t * 1.2, -d * DEG); m.scale.setScalar(want ? 1.35 + 0.1 * Math.sin(t * 5) : 1); dots.put(px, py, 0.1, want ? 0.5 : 0.3, light(q.tone, 0.5), want ? 0.8 : 0.45);
    }
    for (const q of STUFF) s.held[q.key].forEach((m) => { m.visible = false; });
    if (!show) { const seen = {}; S.bag.forEach((key, k) => { const m = s.held[key][(seen[key] = (seen[key] ?? -1) + 1)], fresh = S.phase === 'got' && key === S.now ? Math.sin(clamp(S.wait / 0.5, 0, 1) * Math.PI) * 0.25 : 0; m.visible = true; m.position.set((k - (S.bag.length - 1) / 2) * 0.32, y + 1.5 + fresh + 0.03 * Math.sin(t * 4 + k), 0.1); m.rotation.set(0.25, 0.4 * Math.sin(t + k), 0); m.scale.setScalar(0.95); }); }
    if (S.phase === 'fly' && S.wait < 3) for (let k = 0; k < 70; k++) { const v = S.wait * (0.5 + 0.3 * U.hash(k, 61)) - 0.2 * U.hash(k, 62); if (v < 0 || v > 1) continue; const w = U.hash(k, 63) * TAU; dots.put(cx + Math.cos(w) * v * 1.9, cy + 0.6 + Math.sin(w) * v * 1.2 - v * v * 0.8, 0.5, 0.04, light([C.yellow, C.good, C.pink, C.blue][k % 4], 1.3), 1 - v * v, DOT.square, { solid: 1, turn: t * 4 + k, tall: 0.5 }); }
    dots.end(); const far = ease(S.zoom); const eye = (k) => NEAR[k].map((v, q) => lerp(v, FAR[k][q], far)); S.rise = toward(S.rise ?? 0, (floor - R) * 0.55 * (1 - far), 4, 1 / 60); const up = (v) => [v[0], v[1] + S.rise, v[2]]; s.camera.position.set(...up(eye(0))); s.camera.lookAt(...up(eye(1))); s.camera.updateMatrixWorld();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.24, expose: 0.86, time: t });
  }

  // ---------------------------------------------------------------- small pictures of the ingredients
  function icon(ctx, key, x, y, r) {
    const { tone } = stuff(key); ctx.save(); ctx.translate(x, y); ctx.scale(r / 14, r / 14); ctx.lineJoin = 'round'; ctx.fillStyle = tone; ctx.strokeStyle = tone; ctx.lineWidth = 3;
    if (key === 'board') { for (const k of [-1, 0, 1]) { ctx.save(); ctx.translate(k * 1.5, k * 8.4); ctx.rotate(-0.08); ctx.beginPath(); ctx.roundRect(-13, -3.3, 26, 6.6, 1.6); ctx.fill(); ctx.restore(); } }
    else if (key === 'kelp') { ctx.lineWidth = 4.5; ctx.lineCap = 'round'; for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(k * 7, 13); ctx.bezierCurveTo(k * 7 - 9, 4, k * 7 + 9, -4, k * 7 + (k || 0.6) * 1, -12 + Math.abs(k) * 5); ctx.stroke(); } }
    else if (key === 'pearl') { ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill(); ctx.fillStyle = C.violet; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(0, 0, 12, 0.1, 2.4); ctx.arc(-3, -3, 12, 2, 0.45, true); ctx.fill(); }
    else if (key === 'ice') { for (const [px, h, w] of [[-7, 9, 4.4], [1, 14, 5.4], [8.5, 7, 4]]) { ctx.beginPath(); ctx.moveTo(px - w, 12); ctx.lineTo(px - w, 12 - h * 1.1); ctx.lineTo(px, 12 - h * 1.8); ctx.lineTo(px + w, 12 - h * 1.1); ctx.lineTo(px + w, 12); ctx.fill(); } }
    else if (key === 'ember') { ctx.beginPath(); ctx.moveTo(0, -14); ctx.bezierCurveTo(11, -3, 12, 13, 0, 13); ctx.bezierCurveTo(-12, 13, -11, 1, -5, -3); ctx.bezierCurveTo(-3, 1, 1, -4, 0, -14); ctx.fill(); ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.ellipse(0, 7, 4, 5.4, 0, 0, TAU); ctx.fill(); }
    else { for (let k = 0; k < 5; k++) { ctx.save(); ctx.rotate(k * TAU / 5); ctx.beginPath(); ctx.ellipse(0, -7.6, 5, 6.8, 0, 0, TAU); ctx.fill(); ctx.restore(); } ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  const CHIPS = STUFF.map((s, k) => ({ key: s.key, x: 8 + k * 105, y: VIEW + 8, w: 99, h: 62 }));
  const SLOTS = PARTS.map((name, k) => ({ name, k, x: 8 + k * 137, y: VIEW + 78, w: 131, h: 62 }));
  const MAKE = { x: 419, y: VIEW + 78, w: 213, h: 62 }, FOLD = { x: 8, y: VIEW + 148, w: 200, h: 42 };
  const FORK = [{ key: 'fly', name: 'Fly', x: 152, y: VIEW - 78, w: 160, h: 58 }, { key: 'sail', name: 'Sail', x: 328, y: VIEW - 78, w: 160, h: 58 }];
  function overlay(ctx, S, I) {
    const m = S.mine ? I?.mouse : null, j = judge(S.recipe, S.fold), over = (b) => Boolean(m?.inside && inside(m, b));
    pill(ctx, 12, 12, S.say, { size: 20, color: S.tone });
    if (['press', 'got', 'walk', 'build'].includes(S.phase) && S.presses) { ctx.font = U.font(42, 800); ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeStyle = C.bg; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; if (S.phase === 'press' && S.now === 'board') { const text = `${S.step} ×${S.presses}`; ctx.strokeText(text, W / 2, 104); ctx.fillStyle = C.yellow; ctx.fillText(text, W / 2, 104); } ctx.lineWidth = 1; }
    if (S.phase === 'choose') { pill(ctx, W / 2, VIEW - 122, 'One pearl. What is it for?', { size: 20, align: 'center' }); for (const b of FORK) button(ctx, b, b.name, { size: 24, on: over(b), tone: C.violet }); }
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    for (const b of CHIPS) { const used = S.recipe.includes(b.key); box(ctx, b, over(b) ? C.grid : C.bg2, used ? stuff(b.key).tone : C.line, used ? 2.5 : 1.5); icon(ctx, b.key, b.x + b.w / 2, b.y + 22, 15); U.text(ctx, stuff(b.key).name, b.x + b.w / 2, b.y + 54, used ? C.ink : C.mute, 17, 'center'); }
    for (const b of SLOTS) { const on = S.slot === b.k; box(ctx, b, on ? C.grid : C.bg2, on ? C.yellow : C.line, on ? 2.5 : 1.5); U.text(ctx, b.name, b.x + 12, b.y + 37, C.ink, 18.5); icon(ctx, S.recipe[b.k], b.x + b.w - 26, b.y + 31, 15); }
    const idle = S.phase === 'idle' || S.phase === 'fly'; button(ctx, MAKE, idle ? 'Make it' : 'Start again', { on: idle, tone: idle ? C.good : C.line, size: 23, hot: over(MAKE) });
    button(ctx, FOLD, S.fold ? 'Steps folded' : 'Fold the steps', { on: S.fold, tone: C.info, size: 19, hot: over(FOLD) });
    const y = VIEW + 176; let x = 226; for (const [n, one, many] of [[j.presses, 'press', 'presses'], [j.places, 'place', 'places'], [j.choices, 'choice', 'choices']]) { ctx.font = U.font(23, 800); const good = many === 'presses' ? n < 10 : n > 0; ctx.fillStyle = good ? C.good : many !== 'presses' && j.places + j.choices ? C.mute : C.bad; ctx.textAlign = 'left'; ctx.fillText(n, x, y); x += ctx.measureText(n).width + 6; ctx.font = U.font(19, 600); ctx.fillStyle = C.ink; const word = n === 1 ? one : many; ctx.fillText(word, x, y - 0.5); x += ctx.measureText(word).width + 20; }
    Knead.drawHand(ctx, S.hand);
  }

  // ---------------------------------------------------------------- what happens
  function rest(S) { S.phase = 'idle'; S.wait = 0; S.bag = []; S.stops = []; S.presses = 0; S.taken = false; S.spent = false; S.now = null; S.carry = false; S.way = 'fly'; note(S); }
  function note(S) { const j = judge(S.recipe, S.fold); S.say = j.say; S.tone = j.tone; }
  function make(S) { if (S.phase !== 'idle' && S.phase !== 'fly') { rest(S); return; } rest(S); S.parts = [...S.recipe]; S.stops = route(S.recipe); S.phase = 'walk'; note(S); }
  function put(S, key) { S.recipe[S.slot] = key; S.slot = (S.slot + 1) % 3; if (S.phase !== 'idle') { if (S.phase !== 'fly') rest(S); } note(S); }
  function act(S, x, y) {
    const m = { x, y }; if (S.phase === 'choose') { const f = FORK.find((b) => inside(m, b)); if (f) { choose(S, f.key); return; } }
    const c = CHIPS.find((b) => inside(m, b)); if (c) { put(S, c.key); return; } const q = SLOTS.find((b) => inside(m, b)); if (q) { S.slot = q.k; return; }
    if (inside(m, MAKE)) make(S); else if (inside(m, FOLD)) { S.fold = !S.fold; note(S); } else if (y < VIEW && S.phase === 'press') S.swing = Math.floor(S.swing) + 1;
  }
  function choose(S, way) { S.way = way; S.spent = true; S.phase = 'fly'; S.wait = 0; S.say = way === 'fly' ? 'It flies. No pearl for a boat' : 'It sails. No pearl for the sky'; S.tone = C.violet; }
  const PACE = 62;
  function step(S, dt) {
    S.wait += dt; S.carry = S.bag.length > 0; let face = 0.35;
    if (S.phase === 'walk') {
      const goal = S.stops[0] ? S.stops[0].at : 0, d = near(goal - S.at), go = clamp(d, -PACE * dt, PACE * dt); S.at = wrap(S.at + go); S.trek += go; S.stride += dt * 11; S.say = S.stops[0] ? `Next: ${stuff(S.stops[0].key).name.toLowerCase()}` : 'Back to the bench'; S.tone = S.stops[0] ? C.yellow : C.good; face = d > 0 ? 1.25 : -1.25;
      if (Math.abs(d) < 0.6) { S.at = goal; S.wait = 0; S.swing = 0; S.presses = 0; if (S.stops[0]) { S.phase = 'press'; S.now = S.stops[0].key; S.many = S.parts.filter((k) => k === S.now).length * pressesFor(S.now, S.fold); } else S.phase = 'build'; }
    } else if (S.phase === 'press') {
      const was = Math.floor(S.swing); S.swing += dt * (S.now === 'board' ? 4.2 : 2); const each = pressesFor('board', S.fold); if (Math.floor(S.swing) > was) S.presses++; S.step = STEPS[Math.min(2, Math.floor((S.presses % each) / each * 3))]; const grass = S.presses > 6 && S.now === 'board'; S.say = grass ? 'Nothing to decide here' : S.now === 'board' ? 'Log, plank, board' : { kelp: 'Down where the kelp grows', pearl: 'The only pearl there is', ice: 'Up to the ice', ember: 'Under the volcano', petal: 'Among giant flowers' }[S.now]; S.tone = grass ? C.bad : S.now === 'board' ? C.yellow : C.good;
      if (S.presses >= S.many) { for (const k of S.parts) if (k === S.now) S.bag.push(k); if (S.now === 'pearl') S.taken = true; S.phase = 'got'; S.wait = 0; }
    } else if (S.phase === 'got') { if (S.wait > 0.55) { S.stops.shift(); S.phase = 'walk'; } }
    else if (S.phase === 'build') { S.swing += dt * 3; S.say = 'Putting it together'; S.tone = C.ink; if (S.wait > 1.7) { S.wait = 0; S.phase = S.parts.includes('pearl') ? 'choose' : 'fly'; if (S.phase === 'fly') { const j = judge(S.parts, S.fold); S.say = j.places ? `${j.places === 1 ? 'One place' : `${['', '', 'Two', 'Three'][j.places]} places`} seen on the way` : j.presses > 9 ? `${j.presses} presses, and nowhere to go` : 'A shop would do the same'; S.tone = j.tone; } } }
    else if (S.phase === 'choose') { S.say = 'Now you have to choose'; S.tone = C.violet; }
    else if (S.phase === 'fly') { const go = clamp(S.wait - 1.4, 0, 1) * (S.way === 'sail' ? clamp(near(92 - S.at), -40, 40) * (Math.abs(near(92 - S.at)) < 24 ? 0.3 : 1) : 17); S.at = wrap(S.at + go * dt); S.trek += go * dt; }
    S.zoom = toward(S.zoom, S.phase === 'fly' ? 1 : S.phase === 'build' || S.phase === 'choose' ? 0.6 : 0, 1.8, dt); S.face = toward(S.face, face, 9, dt);
  }

  // The visitor who plays alone.
  const at = (b) => [b.x + b.w * 0.6, b.y + b.h * 0.6], chip = (key) => at(CHIPS.find((c) => c.key === key));
  const press = (p, rest = 0.35) => [['to', p], ['tap'], ['rest', rest]], write = (a, b, c) => [...press(at(SLOTS[0]), 0.15), ...press(chip(a)), ...press(chip(b)), ...press(chip(c))];
  const TOUR = [['rest', 1.2], ...press(at(MAKE)), ['until', 'fly'], ['rest', 4.2], ...write('petal', 'kelp', 'ember'), ...press(at(MAKE)), ['until', 'fly'], ['rest', 7], ...write('ice', 'kelp', 'pearl'), ...press(at(MAKE)), ['until', 'choose'], ['rest', 1.2], ...press(at(FORK[1])), ['rest', 9], ...write('board', 'board', 'board'), ...press(at(FOLD)), ...press(at(MAKE)), ['until', 'fly'], ['rest', 4], ...press(at(FOLD))];
  function direct(S, dt) {
    const h = S.hand; Knead.stepHand(h, dt, S.phase === 'idle' || S.phase === 'fly' || S.phase === 'choose'); h.down = S.think > 0 && S.tapped; S.think -= dt; if (S.think > 0 || h.u < 1) return; S.tapped = false; const [what, a] = TOUR[S.tour % TOUR.length];
    if (what === 'until') { if (S.phase === a) S.tour++; return; } S.tour++; if (what === 'rest') S.think = a; else if (what === 'to') Knead.sendHand(h, a[0], a[1], 0.6); else { S.think = 0.16; S.tapped = true; act(S, h.x, h.y); }
  }

  define('crafting-systems', {
    h: H, fidelity: 'playable',
    modelNote: 'The planet, its materials and the eight presses for a board are made up, and the wood beside the bench does not count as a place. The words above the planet judge only what this demo counts: presses, places and choices. A real recipe also has to be checked for prices that loop and for ingredients nobody can reach yet.',
    play: { controls: 'write a recipe and make it', tap: 'Tap' },
    hint: 'Pick a part of the balloon, then what it is made of, and press Make it. The robot has to go where the ingredients are, so your recipe is its route. Try three times boards, which are made from logs right next to the bench, and count the presses. Then fold the steps. Try three things from three places. Then use the pearl: there is only one on the planet, and a boat would like it too.',
    watch: 'Three parts made of boards cost 25 presses in one spot and nothing to decide. A balloon of petals, kelp and embers sends the robot through the flowers, under the sea and to the volcano. The pearl exists once, so it makes the robot choose between a balloon and a boat. Folding the steps removes the presses, and shows that the recipe was only a button.',
    params: [],
    init() { const S = { t: 0, mine: false, at: 0, trek: 0, recipe: ['board', 'board', 'board'], parts: ['board', 'board', 'board'], slot: 0, fold: false, swing: 0, stride: 0, face: 0.35, zoom: 0, step: 'log', tour: 0, think: 0.4, hand: Knead.hand() }; rest(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.tour = 0; S.think = 0.4; if (!S.mine) { S.recipe = ['board', 'board', 'board']; S.fold = false; S.slot = 0; S.at = 0; rest(S); } }
      if (S.mine) { I.pinned = true; Knead.stepHand(S.hand, dt, false); if (I.mouse.clicked) act(S, I.mouse.x, I.mouse.y); STUFF.forEach((s, k) => { if (I.pressed.has(`Digit${k + 1}`)) put(S, s.key); }); if (I.pressed.has('Space') && !I.mouse.down) { if (S.phase === 'choose') choose(S, 'fly'); else make(S); } } else direct(S, dt);
      step(S, dt);
    },
    draw(ctx, S, P, w, h, I) { render(ctx, S); overlay(ctx, S, I); const j = judge(S.recipe, S.fold); U.captions = [{ color: j.tone, caption: j.choices ? 'The pearl exists once, so this recipe asks what you want more.' : j.places > 1 ? `This recipe leads through ${j.places} places. Gathering is the game.` : j.places ? 'This recipe leads to one place.' : S.fold ? 'Folded, the steps cost nothing. What is left is a button.' : 'Every step happens at the same tree, and none of them asks a question.' }]; },
  });
})();
