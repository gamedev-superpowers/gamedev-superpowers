// needs: glow
// Rules and game state: a small winter game in a snow globe, and its save in a smaller globe beside it. The visitor
// chooses which parts of the state the save keeps. What it leaves out starts again after loading, and then the world
// stands in a position that no order of legal moves can make. Every position the rules allow is listed to check that.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 452, PANEL = 128, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));

  // ---------------------------------------------------------------- the game: its state and its rules
  const START = { place: 'camp', coins: 0, chest: 0, gift: 0, pond: 0 };
  const FIELDS = [
    { k: 'place', name: 'Place', say: (v) => ({ camp: 'camp', chest: 'chest', man: 'snowman', gate: 'gate', pond: 'pond', star: 'star' })[v] },
    { k: 'coins', name: 'Coins', say: (v) => String(v) },
    { k: 'chest', name: 'Chest', say: (v) => (v ? 'open' : 'closed') },
    { k: 'gift', name: 'Gift', say: (v) => (v ? 'given' : 'not yet') },
    { k: 'pond', name: 'Pond', say: (v) => (v ? 'empty' : '1 coin') },
  ];
  const SPOTS = ['camp', 'chest', 'man', 'gate', 'pond'];
  // The one place where the rules live. Gives the next state, or the same one when the move changes nothing.
  function apply(s, to, rule) {
    if (s.place === 'star') return { next: s, say: '' };
    if (s.place === 'pond' && to !== 'pond' && !rule.ladder) return { next: s, stuck: true, say: 'The ice wall is too steep to climb' };
    const at = { ...s, place: to };
    if (to === 'chest') return s.chest ? { next: at, say: 'The chest is open, so it gives nothing' } : { next: { ...at, chest: 1, coins: s.coins + 1 }, gain: 'chest', say: 'The chest is closed: it opens, 1 coin' };
    if (to === 'man') return s.gift ? { next: at, say: 'One coin each, and you had yours' } : { next: { ...at, gift: 1, coins: s.coins + 1 }, gain: 'man', say: 'First visit: the snowman gives 1 coin' };
    if (to === 'pond') return s.pond ? { next: at, say: 'The coin in the pond is gone' } : { next: { ...at, pond: 1, coins: s.coins + 1 }, gain: 'pond', say: rule.ladder ? 'A coin in the ice: 1 coin' : '1 coin, and no way back up' };
    if (to === 'gate') return s.coins >= rule.price ? { next: { ...at, place: 'star', coins: s.coins - rule.price }, won: true, say: `${rule.price} coin${rule.price > 1 ? 's' : ''}: the gate opens` } : { next: at, say: `The gate wants ${rule.price}. You have ${s.coins}` };
    return { next: at, say: '' };
  }
  const name = (s) => FIELDS.map(({ k }) => s[k]).join();
  // Every position that some order of legal moves can make.
  function positions(rule) {
    const seen = new Map([[name(START), START]]);
    for (const s of seen.values()) for (const to of SPOTS) { const { next } = apply(s, to, rule); if (!seen.has(name(next))) seen.set(name(next), next); }
    return { all: new Set(seen.keys()), count: seen.size, winnable: [...seen.values()].some((s) => s.place === 'star') };
  }
  const known = new Map();
  const legal = (rule) => { const key = `${rule.price}${rule.ladder}`; if (!known.has(key)) known.set(key, positions(rule)); return known.get(key); };

  // ---------------------------------------------------------------- places, in the units of a globe
  const POND = -0.86;
  const AT = { camp: [0.02, 0, 0.36], chest: [-1.62, 0, 0.42], man: [-0.98, 0, -1.02], gate: [1.12, 0, -0.22], star: [1.6, 0, -1.3], pond: [0.55, POND, 1.78] };
  const THING = { camp: AT.camp, chest: [-2.03, 0, 0.30], man: [-1.32, 0, -1.42], gate: [1.52, 0, -0.7], star: [1.6, 0, -1.4], pond: [0.92, POND, 1.72] };
  const BIG = { x: -1.27, y: -0.26, z: 0, size: 0.94 }, SMALL = { x: 3.2, y: -1.02, z: 0.5, size: 0.44 }, GLASS = 3.12;
  const inGlobe = (g, [x, y, z]) => [g.x + x * g.size, g.y + y * g.size, g.z + z * g.size];

  const LENS = 29, EYE = [0.55, 5.0, 13.0], LOOK = [0.55, 0.02, 0];
  const axis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), fwd = f.map((v) => v / len); return { fwd, up: [0, -fwd[2], fwd[1]], zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  const project = (p) => { const d = p.map((v, k) => v - EYE[k]), dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], k = axis.zoom * VIEW / 2 / dot(axis.fwd); return [W / 2 + d[0] * k, VIEW / 2 - dot(axis.up) * k, k]; };

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ snow: '#eef3ff', snow2: '#cfdcf6', ice: '#8fd0ea', ice2: '#5b9fcf', rock: '#6d7796', rock2: '#474f72', pine: '#2c6a5a', pine2: '#1f4d4b', trunk: '#5a3b33', wood: '#8a4f2f', wood2: '#5f3320', plank: '#a86b42', roof: '#b3414a', gold: '#ffc44d', brass: '#d9a04a', coat: '#ffb52e', coat2: '#e58a1c', scarf: '#2f7fd1', skin: '#ffd9b8', ink: '#1c1a2b', carrot: '#ff7a2f', window: '#ffc46b', iron: '#3a3f5c', white: '#ffffff', red: '#d8343f', table: '#4b2a1f' }).map(([k, v]) => [k, light(v)]));

  // How far the upper ground reaches in each direction. It opens at the front, where the pond is.
  const reach = (a) => { const d = Math.abs(((a - 1.18 + Math.PI * 3) % TAU) - Math.PI); return lerp(0.98, 2.62, ease((d - 0.62) / 0.42)) * (0.975 + 0.05 * U.hash(Math.round(a * 9), 3)); };
  function landShape() {
    const s = new Glow.Solid(), n = 72, r = (k, i) => (i < 4 ? reach(k / n * TAU) * (i < 3 ? 0.94 + 0.09 * U.hash(k, i, 5) : 1) : i === 4 ? reach(k / n * TAU) - 0.05 : reach(k / n * TAU) * [0.6, 0.3, 0][i - 5]);
    s.turned([[2.72, -1.35], [2.76, POND - 0.06], [2.7, POND - 0.02], [0, POND]], 48, [TINT.rock2, TINT.snow2, TINT.snow2, TINT.snow], { smooth: false });
    s.turned([[1, -1.1], [1, -0.55], [1, -0.18], [1, -0.07], [1, 0], [1, 0.02], [1, 0.03], [1, 0.03]], n, [TINT.rock2, TINT.rock, TINT.rock, TINT.snow2, TINT.snow, TINT.snow, TINT.snow, TINT.snow], { smooth: false, wobble: r });
    // icicles under the edge of the snow
    for (let k = 0; k < 34; k++) { const a = 0.35 + k / 34 * 1.75, R = reach(a) * 0.985, l = 0.12 + 0.24 * U.hash(k, 7); s.move(Math.cos(a) * R, 0, Math.sin(a) * R).turned([[0, -0.08 - l], [0.03, -0.1]], 5, TINT.ice, { smooth: false, glow: 0.12 }).move(); }
    for (let k = 0; k < 7; k++) { const a = 0.45 + k * 0.27 + (k > 3 ? 0.1 : 0), R = 2.42, q = 0.1 + 0.1 * U.hash(k, 8); s.move(Math.cos(a) * R, POND, Math.sin(a) * R, k).turned([[q * 1.4, -0.05], [q, q * 0.8], [0, q * 1.1]], 6, [TINT.rock, TINT.snow, TINT.snow], { smooth: false }).move(); }
    // footprints from the camp to every place
    for (const to of ['chest', 'man', 'gate']) { const [x0, , z0] = AT.camp, [x1, , z1] = AT[to]; for (let k = 1; k < 9; k++) { const u = k / 9, side = (k % 2 ? 0.05 : -0.05), dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz); s.middle = [0, -1, 0]; const cx = lerp(x0, x1, u) - dz / l * side, cz = lerp(z0, z1, u) + dx / l * side; s.face(Array.from({ length: 7 }, (_, q) => { const a = q / 7 * TAU; return [cx + Math.cos(a) * 0.045, 0.034, cz + Math.sin(a) * 0.045]; }), TINT.snow2); s.middle = [0, 0, 0]; } }
    // trees and the cabin
    for (const [x, z, q] of [[-2.15, -0.72, 0.9], [-1.95, -1.32, 0.62], [-0.25, -2.2, 0.95], [0.38, -1.62, 0.62], [1.15, -2.0, 1.05], [2.3, 0.18, 0.62], [-0.62, -2.08, 0.6]]) pine(s, x, z, q);
    cabin(s, 0.35, -0.92);
    return s.build();
  }
  function pine(s, x, z, q) {
    s.move(x, 0, z, x * 7).turned([[0.07 * q, 0], [0.06 * q, 0.3 * q]], 6, TINT.trunk, { smooth: false });
    [[0.42, 0.2, 0.55], [0.34, 0.52, 0.5], [0.24, 0.84, 0.46]].forEach(([r, y, h], i) => {
      const rag = (k) => (k % 2 ? 0.8 : 1.05);
      s.turned([[r * q * 0.5, y * q], [r * q, (y - 0.04) * q], [r * q * 0.55, (y + h * 0.42) * q]], 12, [TINT.pine2, TINT.pine, TINT.pine], { smooth: false, wobble: rag });
      s.turned([[r * q * 0.62, (y + h * 0.36) * q], [0, (y + h) * q]], 12, i === 2 ? TINT.snow : [TINT.snow2, TINT.snow], { smooth: false, wobble: rag });
    });
    s.move();
  }
  function cabin(s, x, z) {
    const turn = -0.32; s.move(x, 0, z, turn);
    for (let k = 0; k < 5; k++) s.box(0, 0.06 + k * 0.105, 0, 0.86, 0.1, 0.62, k % 2 ? TINT.wood : TINT.plank, { bevel: 0.03 });
    s.face([[-0.40, 0.56, 0.30], [0.40, 0.56, 0.30], [0, 0.95, 0.30]], TINT.plank);
    for (const side of [1, -1]) { s.middle = [0, 0, 0]; s.face([[0, 1.0, 0.40], [0, 1.0, -0.40], [side * 0.54, 0.47, -0.40], [side * 0.54, 0.47, 0.40]], TINT.roof); s.face([[0, 1.07, 0.38], [0, 1.07, -0.38], [side * 0.50, 0.565, -0.38], [side * 0.50, 0.565, 0.38]], TINT.snow); s.face([[0, 1.07, 0.38], [side * 0.50, 0.565, 0.38], [side * 0.54, 0.47, 0.40], [0, 1.0, 0.40]], TINT.snow2); }
    s.box(0.2, 0.26, 0.315, 0.2, 0.2, 0.03, TINT.window, { glow: 2.6, bevel: 0.01 }).box(0.2, 0.26, 0.335, 0.02, 0.22, 0.015, TINT.wood2, { bevel: 0 }).box(0.2, 0.26, 0.335, 0.22, 0.02, 0.015, TINT.wood2, { bevel: 0 });
    s.box(-0.17, 0.2, 0.315, 0.2, 0.36, 0.03, TINT.red, { bevel: 0.01 }).box(-0.1, 0.2, 0.335, 0.025, 0.025, 0.02, TINT.brass, { bevel: 0.005 });
    s.box(0.26, 0.98, -0.1, 0.13, 0.34, 0.13, TINT.rock, { bevel: 0.02, roof: TINT.snow });
    s.move();
  }
  function iceShape() { const s = new Glow.Solid(); s.middle = [0, -1, 0]; s.face(Array.from({ length: 26 }, (_, k) => { const a = k / 26 * TAU, r = 0.92 + 0.1 * Math.sin(a * 3 + 1); return [0.55 + Math.cos(a) * r * 1.35, POND + 0.012, 1.78 + Math.sin(a) * r * 0.62]; }), TINT.ice2); return s.build(); }
  function chestShape() { const s = new Glow.Solid(); s.box(0, 0.15, 0, 0.36, 0.28, 0.5, TINT.wood, { bevel: 0.03 }).box(0, 0.285, 0, 0.3, 0.02, 0.44, TINT.ink, { bevel: 0 }); for (const z of [-0.18, 0.18]) s.box(0, 0.15, z, 0.385, 0.3, 0.06, TINT.brass, { bevel: 0.015 }); s.box(0.19, 0.22, 0, 0.03, 0.12, 0.1, TINT.brass, { bevel: 0.01 }); return s.build(); }
  function lidShape() {
    const s = new Glow.Solid(), n = 7, p = (k, z, r = 0.19) => { const a = k / n * Math.PI; return [0.18 + Math.cos(a) * r, Math.sin(a) * r * 0.8, z]; }; s.middle = [0.18, 0, 0];
    for (const [z0, z1, tint, r] of [[-0.25, 0.25, TINT.plank, 0.18], [-0.21, -0.15, TINT.brass, 0.2], [0.15, 0.21, TINT.brass, 0.2]]) for (let k = 0; k < n; k++) s.face([p(k, z0, r), p(k + 1, z0, r), p(k + 1, z1, r), p(k, z1, r)], tint);
    for (const z of [-0.25, 0.25]) s.face(Array.from({ length: n + 1 }, (_, k) => p(k, z, 0.18)), TINT.wood);
    s.face([[0, 0, -0.25], [0.36, 0, -0.25], [0.36, 0, 0.25], [0, 0, 0.25]], TINT.ink); return s.build();
  }
  // Round shapes: rings of a ball from its middle and radius.
  const ball = (y, r, n = 8, flat = 1) => Array.from({ length: n + 1 }, (_, k) => { const a = -Math.PI / 2 + k / n * Math.PI; return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r * flat]; });
  function manShape() {
    const s = new Glow.Solid(); s.turned(ball(0.24, 0.31, 8, 0.86), 18, TINT.snow).turned(ball(0.62, 0.22), 18, TINT.snow).turned(ball(0.93, 0.165), 18, TINT.snow);
    s.turned([[0.2, 1.05], [0.2, 1.075], [0.125, 1.08], [0.115, 1.27], [0, 1.275]], 18, [TINT.ink, TINT.ink, TINT.red, TINT.ink], { smooth: false });
    s.turned([[0.15, 0.77], [0.2, 0.80], [0.16, 0.84]], 18, TINT.red);
    const dot = (y, z, r, out) => { s.middle = [-1, y, 0]; s.face(Array.from({ length: 9 }, (_, k) => { const a = k / 9 * TAU; return [out, y + Math.cos(a) * r, z + Math.sin(a) * r]; }), TINT.ink); s.middle = [0, 0, 0]; };
    dot(0.965, 0.06, 0.02, 0.163); dot(0.965, -0.06, 0.02, 0.163); dot(0.66, 0, 0.02, 0.225); dot(0.57, 0, 0.02, 0.22);
    s.middle = [0.2, 0.92, 0]; for (let k = 0; k < 6; k++) { const at = (q) => { const a = q / 6 * TAU; return [0.14, 0.92 + Math.cos(a) * 0.03, Math.sin(a) * 0.03]; }; s.face([at(k), at(k + 1), [0.35, 0.9, 0]], TINT.carrot); } s.middle = [0, 0, 0];
    for (const side of [1, -1]) s.box(0.1, 0.68, side * 0.3, 0.03, 0.03, 0.26, TINT.trunk, { bevel: 0.01 }).box(0.1, 0.73, side * 0.4, 0.02, 0.1, 0.02, TINT.trunk, { bevel: 0.005 });
    return s.build();
  }
  function gateShape() {
    const s = new Glow.Solid();
    for (const z of [-0.42, 0.42]) { s.box(0, 0.45, z, 0.2, 0.9, 0.2, TINT.rock, { bevel: 0.03, top: 0.9 }).box(0, 0.93, z, 0.27, 0.08, 0.27, TINT.snow, { bevel: 0.03 }).box(0, 0.04, z, 0.27, 0.1, 0.27, TINT.rock2); s.move(0, 0, z).turned(ball(1.07, 0.085), 12, TINT.window, { glow: 3 }).move(); }
    // the arch
    const n = 10, p = (k, r, x) => { const a = k / n * Math.PI; return [x, 0.92 + Math.sin(a) * r, Math.cos(a) * r]; };
    for (let k = 0; k < n; k++) { s.middle = [0, 0.92 + Math.sin((k + 0.5) / n * Math.PI) * 0.44, Math.cos((k + 0.5) / n * Math.PI) * 0.44]; const a = [p(k, 0.4, 0.06), p(k + 1, 0.4, 0.06), p(k + 1, 0.48, 0.06), p(k, 0.48, 0.06)], b = a.map(([, y, z]) => [-0.06, y, z]); s.face(a, TINT.iron).face(b, TINT.iron).face([a[2], a[3], b[3], b[2]], TINT.snow).face([a[0], a[1], b[1], b[0]], TINT.iron); } s.middle = [0, 0, 0];
    return s.build();
  }
  function doorShape() { const s = new Glow.Solid(); for (let k = 0; k < 4; k++) s.box(0, 0.45 + k * 0.05, 0.05 + k * 0.095, 0.035, 0.84 + k * -0.02, 0.035, TINT.brass, { bevel: 0.01, glow: 0.12 }); s.box(0, 0.22, 0.19, 0.03, 0.04, 0.36, TINT.brass, { glow: 0.12 }).box(0, 0.66, 0.19, 0.03, 0.04, 0.36, TINT.brass, { glow: 0.12 }); return s.build(); }
  function starShape() { const s = new Glow.Solid(), rim = Array.from({ length: 10 }, (_, k) => { const a = k / 10 * TAU + Math.PI / 2, r = k % 2 ? 0.12 : 0.28; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }); for (const z of [0.09, -0.09]) for (let k = 0; k < 10; k++) s.face([rim[k], rim[(k + 1) % 10], [0, 0, z]], TINT.gold, 1); return s.build(); }
  function coinShape() { const s = new Glow.Solid(); s.turned([[0, -0.022], [0.105, -0.022], [0.115, 0], [0.105, 0.022], [0.075, 0.022], [0.07, 0.014], [0, 0.014]], 18, [TINT.gold, TINT.gold, TINT.gold, TINT.gold, TINT.brass, TINT.gold], { smooth: false, glow: 0.5 }); return s.build(); }
  function ladderShape() { const s = new Glow.Solid(); for (const x of [-0.13, 0.13]) s.box(x, -0.36, 0.08, 0.04, 1.16, 0.04, TINT.plank, { bevel: 0.01 }); for (let k = 0; k < 7; k++) s.box(0, -0.84 + k * 0.15, 0.08, 0.26, 0.035, 0.035, TINT.wood, { bevel: 0.008 }); return s.build(); }
  // The walker looks along +x: a yellow winter coat, a blue scarf and a round face in a hood.
  function walkerShape() {
    const s = new Glow.Solid();
    for (const z of [-0.07, 0.07]) s.box(0.02, 0.05, z, 0.15, 0.1, 0.1, TINT.ink, { bevel: 0.03 });
    s.turned([[0.0, 0.07], [0.19, 0.08], [0.2, 0.14], [0.17, 0.26], [0.135, 0.38], [0.1, 0.42]], 18, [TINT.coat2, TINT.coat2, TINT.coat, TINT.coat, TINT.coat]);
    s.turned(ball(0.56, 0.19, 9, 0.98), 18, TINT.coat); s.turned([[0.14, 0.375], [0.185, 0.40], [0.185, 0.44], [0.14, 0.465]], 18, TINT.scarf);
    s.box(-0.13, 0.36, 0.11, 0.05, 0.2, 0.09, TINT.scarf, { bevel: 0.02 });
    const oval = (y, z, a, b, out, tint, glow = 0) => { s.middle = [-1, y, z]; s.face(Array.from({ length: 16 }, (_, k) => { const q = k / 16 * TAU, dz = z + Math.cos(q) * a, dy = y + Math.sin(q) * b; return [out - (dz * dz + (dy - 0.56) ** 2) * 1.6, dy, dz]; }), tint, glow); s.middle = [0, 0, 0]; };
    oval(0.555, 0, 0.145, 0.135, 0.192, TINT.white); oval(0.55, 0, 0.115, 0.108, 0.2, TINT.skin); for (const side of [1, -1]) { oval(0.565, side * 0.045, 0.015, 0.024, 0.207, TINT.ink); oval(0.525, side * 0.078, 0.02, 0.013, 0.207, light('#ff9a8c')); } oval(0.518, 0, 0.018, 0.007, 0.206, TINT.ink);
    for (const side of [1, -1]) s.box(0.04, 0.27, side * 0.2, 0.09, 0.19, 0.085, TINT.coat2, { bevel: 0.03 }).box(0.05, 0.165, side * 0.205, 0.08, 0.06, 0.08, TINT.scarf, { bevel: 0.025 });
    return s.build();
  }
  function baseShape() { const s = new Glow.Solid(); s.turned([[2.95, -2.35], [3.0, -2.2], [2.92, -2.05], [2.7, -1.9], [2.62, -1.55], [2.78, -1.42], [2.8, -1.26], [2.72, -1.2], [2.4, -1.2]], 64, [TINT.wood2, TINT.wood2, TINT.wood, TINT.wood, TINT.wood2, TINT.brass, TINT.brass, TINT.brass]); return s.build(); }

  // ---------------------------------------------------------------- shaders
  const ROOM_FRAG = `uniform float uTime, uJoy;
    float lamp(vec2 p, vec2 at, float r) { float d = length(p - at) / r; return smoothstep(1.0, 0.86, d) * (0.55 + 0.45 * d); }
    void main() {
      vec2 p = vec2(vAt.x * 1.416, vAt.y); vec3 c = mix(vec3(0.034, 0.014, 0.018), vec3(0.012, 0.009, 0.026), smoothstep(0.3, 1.0, vAt.y));
      c += vec3(0.11, 0.036, 0.014) * exp(-length((p - vec2(1.25, 0.66)) * vec2(1.0, 1.3)) * 2.6);
      // a window with a blue evening behind it
      vec2 w = (p - vec2(0.20, 0.80)) / vec2(0.26, 0.36); float pane = smoothstep(1.03, 0.97, max(abs(w.x), abs(w.y))), bar = smoothstep(0.05, 0.09, abs(w.x)) * smoothstep(0.035, 0.065, abs(w.y + 0.1));
      vec3 dusk = mix(vec3(0.10, 0.16, 0.36), vec3(0.03, 0.06, 0.20), smoothstep(-1.0, 1.0, w.y)) * (0.8 + 0.5 * fbm(p * 5.0)); c = mix(c, dusk * bar + vec3(0.02, 0.01, 0.012) * (1.0 - bar), pane * 0.85);
      // a string of lamps, far out of focus
      for (int k = 0; k < 13; k++) { float f = float(k), x = f * 0.125 - 0.02, y = 0.90 - 0.12 * sin(x * 4.4 + 0.4) - 0.03 * hash(vec2(f, 2.0)); float h = hash(vec2(f, 5.0)), on = 0.65 + 0.35 * sin(uTime * (0.6 + h) + f * 2.0); vec3 tint = h < 0.25 ? vec3(1.0, 0.28, 0.16) : h < 0.5 ? vec3(1.0, 0.72, 0.25) : h < 0.75 ? vec3(0.25, 0.75, 0.60) : vec3(0.35, 0.45, 1.0); c += tint * lamp(p, vec2(x, y), 0.026 + 0.018 * h) * (0.34 + 0.4 * uJoy) * on; }
      // the table
      float t = smoothstep(0.375, 0.365, vAt.y); vec2 q = vec2((vAt.x - 0.5) / (0.62 - vAt.y * 0.9), 1.0 / (0.62 - vAt.y)); float grain = fbm(vec2(q.x * 3.0, q.y * 0.5) * vec2(1.2, 9.0)); vec3 wood = mix(vec3(0.060, 0.022, 0.012), vec3(0.150, 0.062, 0.028), grain) * (0.35 + 1.1 * exp(-length((p - vec2(0.62, 0.12)) * vec2(1.0, 1.8)) * 1.7));
      wood += vec3(0.10, 0.045, 0.02) * smoothstep(0.25, 0.37, vAt.y) * 0.5; c = mix(c, wood, t);
      gl_FragColor = vec4(c, 1.0);
    }`;
  const GLASS_VERT = 'varying vec3 vNormal, vSpot; void main() { vNormal = normalize(mat3(modelMatrix) * normal); vSpot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }';
  const GLASS_FRAG = `varying vec3 vNormal, vSpot; uniform float uTime, uTouch; uniform vec3 uTint;
    float pane(vec2 q) { vec2 a = abs(q); return smoothstep(1.0, 0.86, max(a.x, a.y)) * smoothstep(0.05, 0.11, a.x) * smoothstep(0.04, 0.09, a.y); }
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vSpot), R = reflect(-V, N); float edge = pow(1.0 - abs(dot(N, V)), 2.6);
      vec3 c = vec3(0.30, 0.42, 0.70) * edge * 0.75 + vec3(1.0, 0.55, 0.25) * edge * smoothstep(0.0, 1.0, N.x) * 0.55;
      c += vec3(0.62, 0.78, 1.1) * pane((vec2(R.x / (0.4 + R.z), R.y / (0.4 + R.z)) - vec2(-0.70, 0.78)) / vec2(0.20, 0.30)) * step(0.0, R.z) * 0.55;
      c += uTint * (edge * 0.9 + 0.05) * uTouch;
      gl_FragColor = vec4(c, edge * 0.16);
    }`;

  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.45, 0.5); float g = dot(c, vec3(0.3, 0.6, 0.1)); return mix(vec3(g), c, 1.08) * (1.0 - dot(q, q) * 0.55); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 60); camera.position.set(...EYE); camera.lookAt(...LOOK);
    const time = { value: 0 }, room = Glow.cover(ROOM_FRAG, { uTime: time, uJoy: { value: 0 } });
    scene.add(room, new T.HemisphereLight(0x9db4ff, 0x4a3a55, 0.62));
    const moon = new T.DirectionalLight(0xc4d2ff, 1.35); moon.position.set(-6, 9, 6); moon.target.position.set(0.5, -1, 0); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -5.5, right: 5.5, top: 5, bottom: -5, near: 1, far: 22 }); moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.025; moon.shadow.radius = 3; scene.add(moon, moon.target);
    const warm = new T.DirectionalLight(0xff9a4a, 0.7); warm.position.set(8, 4, 3); scene.add(warm);
    const clay = { snow: Glow.clay({ grain: 0.07, rim: [0.10, 0.15, 0.32] }), toy: Glow.clay({ grain: 0.08, rough: 0.7, rim: [0.16, 0.12, 0.14] }), ice: Glow.clay({ grain: 0.35, scale: 5, rough: 0.18, metal: 0.1, rim: [0.2, 0.4, 0.6] }), gold: Glow.clay({ grain: 0, rough: 0.35, metal: 0.35, rim: [0.4, 0.25, 0.05] }), star: Glow.clay({ grain: 0, shine: 2 }), wood: Glow.clay({ grain: 0.5, scale: 2.2, rough: 0.45, rim: [0.12, 0.06, 0.03] }) };
    const shape = { land: landShape(), ice: iceShape(), chest: chestShape(), lid: lidShape(), man: manShape(), gate: gateShape(), door: doorShape(), star: starShape(), coin: coinShape(), ladder: ladderShape(), walker: walkerShape(), base: baseShape() };
    const dome = (() => { const g = new T.SphereGeometry(GLASS, 64, 40, 0, TAU, 0, 2.02); return g; })();
    // Both globes are the same model. They only differ in the state they show.
    const world = ({ x, y, z, size }) => {
      const group = new T.Group(); group.position.set(x, y, z); group.scale.setScalar(size); scene.add(group);
      const add = (geometry, material, at, parent = group) => { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; if (at) mesh.position.set(...at); parent.add(mesh); return mesh; };
      add(shape.base, clay.wood); add(shape.land, clay.snow); add(shape.ice, clay.ice).castShadow = false;
      const chest = new T.Group(); chest.position.set(...THING.chest); chest.rotation.y = -0.42; group.add(chest); add(shape.chest, clay.toy, null, chest); const lid = add(shape.lid, clay.toy, [-0.18, 0.29, 0], chest);
      const man = add(shape.man, clay.snow, THING.man); man.rotation.y = -0.85;
      const gate = new T.Group(); gate.position.set(...THING.gate); gate.rotation.y = 1.32; group.add(gate); add(shape.gate, clay.toy, null, gate); const doors = [1, -1].map((side) => { const hinge = add(shape.door, clay.gold, [0, 0, side * -0.36], gate); if (side < 0) hinge.scale.z = -1; return hinge; });
      const star = add(shape.star, clay.star, [1.6, 0.72, -1.4]); star.castShadow = false;
      const pond = add(shape.coin, clay.gold, [THING.pond[0], POND + 0.14, THING.pond[2]]), ladder = add(shape.ladder, clay.toy, [0.42, -0.02, 0.99]);
      const walker = new T.Group(), body = add(shape.walker, clay.toy, null, walker); group.add(walker);
      const purse = Array.from({ length: 6 }, (_, k) => add(shape.coin, clay.gold, [0, 0.79 + k * 0.052, 0], walker));
      const glass = new T.Mesh(dome, new T.ShaderMaterial({ vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, uniforms: { uTime: time, uTouch: { value: 0 }, uTint: { value: new T.Vector3(...light(C.info)) } }, transparent: true, premultipliedAlpha: true, depthWrite: false })); glass.position.y = 0.62; glass.renderOrder = 20; group.add(glass);
      return { group, chest, lid, man, gate, doors, star, pond, ladder, walker, body, purse, glass, open: 0, gateOpen: 0 };
    };
    const big = world(BIG), small = world(SMALL), dots = Glow.sprites(1800); scene.add(dots);
    const fire = new T.PointLight(0xffb060, 5, 3.4, 1.6), goal = new T.PointLight(0xffc860, 4, 3, 1.6), low = new T.PointLight(0x62c8ff, 3.2, 3, 1.5);
    fire.position.set(...inGlobe(BIG, [0.5, 0.5, 0.0])); goal.position.set(...inGlobe(BIG, [1.95, 1.0, -0.9])); low.position.set(...inGlobe(BIG, [0.5, POND + 0.6, 1.9])); scene.add(fire, goal, low);
    return (stage = { view, scene, camera, time, room, big, small, dots, goal });
  }

  // ---------------------------------------------------------------- playing
  const ruleOf = (P) => ({ price: P.price, ladder: P.ladder });
  const whole = () => Object.fromEntries(FIELDS.map(({ k }) => [k, true]));
  const saved = (S) => (S.save ? Object.fromEntries(FIELDS.map(({ k }) => [k, S.kept[k] ? S.save[k] : START[k]])) : null);
  function fresh(S) { S.world = { ...START }; S.walk = null; S.pos = [...AT.camp]; S.won = 0; S.said = null; S.face = 0.6; S.fly = []; S.trail = new Set(); }
  function say(S, text, tone) { if (text) S.said = { text, tone, t: 0 }; }
  // Where a walk goes: from place to place past the camp, and over the edge into the pond.
  function route(from, to, ladder) {
    const legs = [], a = from, b = to;
    if (a === 'pond' && b !== 'pond') legs.push(AT.pond, [0.42, 0, 0.72]); else legs.push(null);
    if (a !== 'camp' && b !== 'camp' && a !== b && !(b === 'star')) legs.push(AT.camp);
    if (b === 'pond' && a !== 'pond') legs.push(ladder ? [0.42, 0, 0.72] : [0.42, 0, 0.78]);
    legs.push(AT[b]); return legs.filter(Boolean);
  }
  function go(S, P, to) {
    if (S.walk || S.storm || S.won) return;
    const rule = ruleOf(P), out = apply(S.world, to, rule);
    if (out.stuck) { S.bump = 0.001; say(S, out.say, C.bad); return; }
    const legs = [[...S.pos], ...(to === S.world.place ? [[S.pos[0], S.pos[1], S.pos[2] + 0.001]] : route(S.world.place, to, rule.ladder))];
    S.walk = { legs, leg: 0, u: 0, to, out };
  }
  function arrive(S) {
    const { out, to } = S.walk; S.walk = null;
    const before = S.world; S.world = out.next;
    if (out.gain) { S.fly.push({ from: { chest: [THING.chest[0], 0.35, THING.chest[2]], man: [THING.man[0] + 0.2, 0.75, THING.man[2] + 0.2], pond: [THING.pond[0], POND + 0.15, THING.pond[2]] }[out.gain], t: 0 }); S.nod = 1; }
    say(S, out.say, out.won ? C.good : out.gain ? C.yellow : C.mute);
    if (out.won) { S.fromGate = true; S.walk = { legs: [[...AT.gate], [...AT.star]], leg: 0, u: 0, to: 'star', out: { next: S.world, say: '' }, slow: true }; S.won = 0.001; S.paid = before.coins; const leaks = FIELDS.filter(({ k }) => S.trail.has(k)).map(({ k }) => k); if (S.legal.winnable && !leaks.length) S.fair = true; else if (leaks.length) S.found.add(leaks.join()); S.how = leaks; }
    if (to === 'star') S.pos = [...AT.star];
  }
  function save(S) {
    if (S.walk || S.storm || S.won) return;
    S.save = { ...S.world }; S.stream = 0.001; S.press = { k: 'save', t: 1 };
  }
  function load(S) {
    if (S.storm || S.won || !S.save) { if (!S.save) say(S, 'Nothing is saved yet', C.mute); return; }
    S.storm = 0.001; S.swapped = false; S.walk = null; S.press = { k: 'load', t: 1 };
  }
  function swap(S) {
    const next = saved(S); S.lost = FIELDS.filter(({ k }) => next[k] !== S.save[k]).map(({ k }) => k); S.lost.forEach((k) => S.trail.add(k));
    S.world = next; S.pos = [...AT[next.place]]; S.fly = []; S.flash = Object.fromEntries(S.lost.map((k) => [k, 1])); S.swapped = true;
    say(S, S.lost.length ? `The save forgot: ${S.lost.map((k) => FIELDS.find((f) => f.k === k).name.toLowerCase()).join(', ')}` : 'Loaded: exactly the same position', S.lost.length ? C.bad : C.good);
  }

  // The self-playing visit. A name is a place to go to, "-name" makes the save forget that part.
  const ACTS = [
    ['chest', 'man', 'gate', 'save', 'load', 'chest', '.', '.'],
    ['chest', 'man', '-chest', 'save', 'load', 'chest', 'gate', '.'],
    ['chest', 'pond', 'chest', '-place', 'save', 'load', 'man', 'gate', '.'],
    ['chest', '-coins', 'save', 'load', 'chest', '.', '.'],
    ['chest', 'man', '-gift', 'save', 'load', 'man', 'gate', '.'],
  ];
  function act(S, n) { fresh(S); S.act = n % ACTS.length; S.script = [...ACTS[S.act]]; S.kept = whole(); S.save = null; S.rest = 1.0; }

  const CHIP = { y: VIEW + 8, w: 120, h: PANEL - 16, x: (k) => 10 + k * 125 };
  const KEYS_AT = [{ k: 'save', x: 446, y: 362, w: 86, h: 42, label: 'Save' }, { k: 'load', x: 542, y: 362, w: 86, h: 42, label: 'Load' }];
  const inside = (m, b, more = 0) => m.x > b.x - more && m.x < b.x + b.w + more && m.y > b.y - more && m.y < b.y + b.h + more;
  const TOUCH = Object.fromEntries(SPOTS.map((k) => [k, project(inGlobe(BIG, [(AT[k][0] + THING[k][0]) / 2, AT[k][1] + (k === 'gate' || k === 'man' ? 0.5 : 0.22), (AT[k][2] + THING[k][2]) / 2]))]));
  const spotAt = (m) => { let best = null, near = 62; for (const k of SPOTS) { const d = Math.hypot(m.x - TOUCH[k][0], m.y - TOUCH[k][1]); if (d < near) { near = d; best = k; } } return best; };
  function toggle(S, k) { S.kept[k] = !S.kept[k]; S.pop = { k, t: 1 }; }

  function yourTurn(S, P, I) {
    const m = I.mouse, press = (...names) => names.some((n) => I.pressed.has(n));
    if (press('ArrowLeft')) go(S, P, 'chest'); if (press('ArrowUp')) go(S, P, 'man'); if (press('ArrowRight')) go(S, P, 'gate'); if (press('ArrowDown')) go(S, P, 'pond'); if (press('Space')) go(S, P, 'camp');
    if (press('KeyS')) save(S); if (press('KeyL')) load(S);
    FIELDS.forEach(({ k }, i) => { if (press(`Digit${i + 1}`)) toggle(S, k); });
    if (!m.clicked) return;
    if (m.y > VIEW) { const i = FIELDS.findIndex((_, k) => inside(m, { x: CHIP.x(k), y: CHIP.y, w: CHIP.w, h: CHIP.h }, 2)); if (i >= 0) toggle(S, FIELDS[i].k); return; }
    const key = KEYS_AT.find((b) => inside(m, b, 5));
    if (key) { if (key.k === 'save') save(S); else load(S); return; }
    const spot = spotAt(m); if (spot) { S.ring = { at: spot, t: 0 }; go(S, P, spot); }
  }

  // ---------------------------------------------------------------- the picture
  const GOLD = light('#ffc44d', 2.4), FLAKE = [1.0, 1.15, 1.5], PINK = light(C.bad, 2.2), TEAL = light(C.info, 2);
  function show(S, w, s, t, { live, kept }) {
    // `s` is the state this globe shows, or null for an empty globe
    const is = s || START, has = (k) => live || (s && kept[k]);
    w.open = toward(w.open, is.chest ? 1 : 0, live ? 12 : 20, S.dt); w.lid.rotation.z = w.open * 1.75;
    w.chest.visible = live || !s || kept.chest; w.man.visible = live || !s || kept.gift; w.man.rotation.z = live ? Math.sin(t * 1.1) * 0.02 - S.nod * 0.18 : 0;
    w.gateOpen = toward(w.gateOpen, is.place === 'star' ? 1 : 0, 7, S.dt); w.doors[0].rotation.y = -w.gateOpen * 1.7; w.doors[1].rotation.y = w.gateOpen * 1.7;
    w.star.rotation.y = Math.sin(t * 1.4) * 0.8; const held = live && is.place === 'star' ? ease(S.won - 0.5) : 0; w.star.position.set(1.6, 0.72 + held * 0.5 + Math.sin(t * 2) * 0.04, -1.4 + held * 0.1); w.star.scale.setScalar(1 + held * 0.35);
    w.pond.visible = !is.pond && has('pond') && !(live && S.fly.some((f) => f.from[1] < 0)); w.pond.rotation.set(Math.PI / 2, 0, t * 1.5); w.ladder.visible = S.ladder;
    w.walker.visible = Boolean(live || !s || kept.place); const pos = live ? S.pos : AT[is.place];
    const step = live && S.walk ? S.gait : 0, hop = Math.abs(Math.sin(step)) * 0.09;
    const joy = live && S.won > 0.9 ? Math.abs(Math.sin(S.won * 6)) * 0.22 : 0, bump = live && S.bump ? Math.sin(clamp(S.bump / 0.5, 0, 1) * Math.PI) * 0.3 : 0;
    w.walker.position.set(pos[0], pos[1] + hop + joy + bump + 0.02 + (live ? S.air : 0), pos[2]); w.walker.rotation.y = live ? S.yaw : -1.1; w.body.rotation.x = Math.sin(step) * 0.12; const breathe = Math.sin(t * 2.4) * 0.012; w.walker.scale.set(1.06, 1.06 * (1 + breathe), 1.06);
    const coins = Math.max(0, is.coins - (live ? S.fly.length : 0)); w.purse.forEach((c, k) => { c.visible = has('coins') && k < coins; c.position.x = Math.sin(step + k * 0.5) * 0.008 * k; });
  }

  function render(ctx, S, P) {
    const s = build();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const t = S.t, { dots } = s; s.time.value = t; s.room.material.uniforms.uJoy.value = S.glad; S.ladder = P.ladder;
    show(S, s.big, S.world, t, { live: true }); show(S, s.small, S.save, t, { kept: S.kept });
    s.goal.intensity = S.world.place === 'star' ? 2.6 : 1.9 + Math.sin(t * 3) * 0.4;
    dots.begin();
    const put = (g, [x, y, z], size, tint, alpha, kind, more) => { const p = inGlobe(g, [x, y, z]); dots.put(p[0], p[1], p[2], size * g.size, tint, alpha, kind, more); };
    // snow: it falls slowly, and a loaded save shakes the whole globe
    const wild = S.storm ? Math.sin(clamp(S.storm / 1.5, 0, 1) * Math.PI) : 0;
    for (const [g, n, storm] of [[BIG, 620, wild], [SMALL, 170, S.stream ? Math.sin(clamp(S.stream / 1.3, 0, 1) * Math.PI) * 0.5 : 0]]) for (let k = 0; k < n * (0.22 + 0.78 * storm); k++) {
      const a = U.hash(k, 1) * TAU + t * (0.05 + storm * (1.5 + U.hash(k, 6) * 2)), r = Math.sqrt(U.hash(k, 2)) * 2.55, y = 3.1 - ((U.hash(k, 3) + t * (0.05 + 0.04 * U.hash(k, 4))) % 1) * 3.6 + storm * Math.sin(t * 5 + k) * 0.4, wide = Math.min(r, Math.sqrt(Math.max(0, 8.7 - (y - 0.62) ** 2)));
      put(g, [Math.cos(a) * wide, y, Math.sin(a) * wide], (0.022 + 0.018 * U.hash(k, 5)) * (g === SMALL ? 1.7 : 1) * (1 + storm * 0.4), FLAKE, 0.85, DOT.disc);
    }
    if (wild > 0) for (let k = 0; k < 60; k++) { const a = U.hash(k, 11) * TAU + t * 1.8, r = 2.1 * Math.sqrt(U.hash(k, 12)); put(BIG, [Math.cos(a) * r, -0.7 + 2.9 * U.hash(k, 13), Math.sin(a) * r], 0.75 + 0.6 * U.hash(k, 14), [0.62, 0.72, 0.98], 0.85 * wild * wild, DOT.puff, { solid: 0.9, turn: a }); }
    // smoke, lights and the star
    for (let k = 0; k < 7; k++) { const u = (t * 0.14 + k / 7) % 1; put(BIG, [0.6 + Math.sin(u * 5 + k) * 0.07 + u * 0.15, 1.15 + u * 0.95, -1.05], 0.05 + u * 0.15, [0.5, 0.52, 0.66], 0.3 * Math.sin(u * Math.PI), DOT.puff, { solid: 0.4, turn: k + t * 0.3 }); }
    put(BIG, [0.52, 0.3, -0.62], 0.42, light('#ffa040', 1.6), 0.4);
    { put(BIG, [1.6, 0.72, -1.4], 0.72, GOLD, 0.28 + 0.4 * S.glad); for (let k = 0; k < 6; k++) { const u = (t * 0.3 + k / 6) % 1, a = k * 2.4 + t; put(BIG, [1.6 + Math.cos(a) * 0.3, 0.2 + u * 1.0, -1.4 + Math.sin(a) * 0.3], 0.022, GOLD, Math.sin(u * Math.PI), DOT.disc); } }
    if (S.won > 0.8) { const w = S.won - 0.8; for (let k = 0; k < 90; k++) { const a = k * 2.399, v = 0.8 + 1.4 * U.hash(k, 21), h = U.hash(k, 22) * 2.4 + 0.8, tint = [GOLD, light('#ff6a5e', 2), TEAL, FLAKE][k % 4]; put(BIG, [1.5 + Math.cos(a) * v * Math.min(w, 1.2) * 0.8 - Math.min(w, 1.4) * 0.6, 0.8 + h * w - 1.3 * w * w, -1.2 + Math.sin(a) * v * Math.min(w, 1.2) * 0.8 + w * 0.3], 0.035, tint, clamp(2 - w, 0, 1), DOT.square, { turn: k + w * 6 }); } }
    // a coin on its way to the pile on the hood
    for (const f of S.fly) { const u = ease(f.t / 0.55), to = [S.pos[0], S.pos[1] + 0.95 + S.world.coins * 0.05, S.pos[2]], p = mix(f.from, to, u); p[1] += Math.sin(u * Math.PI) * 0.6; put(BIG, p, 0.1, GOLD, 1, DOT.disc, { tall: 0.4 + 0.6 * Math.abs(Math.cos(f.t * 16)) }); put(BIG, p, 0.32, GOLD, 0.5); }
    // the parts of the state fly to the save, and the forgotten ones fall to the table
    if (S.stream && S.save) FIELDS.forEach(({ k }, i) => {
      const src = { place: S.pos, coins: [S.pos[0], S.pos[1] + 0.9, S.pos[2]], chest: THING.chest, gift: [THING.man[0], 0.7, THING.man[2]], pond: THING.pond }[k], from = inGlobe(BIG, [src[0], src[1] + 0.2, src[2]]), to = inGlobe(SMALL, [src[0], src[1] + 0.2, src[2]]), keep = S.kept[k];
      for (let q = 0; q < 26; q++) { const u = clamp(S.stream * 1.25 - i * 0.05 - q * 0.013, 0, 1); if (u <= 0 || u >= 1) continue; const v = ease(u), p = mix(from, to, v), fall = keep ? 0 : Math.max(0, u - 0.42) ** 2 * 16; p[1] += Math.sin(v * Math.PI) * 1.5 - fall; p[2] += Math.sin(v * Math.PI) * 1.2; dots.put(...p, 0.06 * (1 - q / 30), keep ? TEAL : PINK, (1 - q / 26) * (keep ? 1 : clamp(1.75 - u * 1.9, 0, 1)), DOT.disc); if (!q) dots.put(...p, 0.3, keep ? TEAL : PINK, 0.6); }
    });
    // holes in the small world where the save keeps nothing
    if (S.save) for (const { k } of FIELDS) if (!S.kept[k]) { const src = k === 'place' ? AT[S.save.place] : k === 'coins' ? [AT[S.save.place][0], AT[S.save.place][1] + 0.9, AT[S.save.place][2]] : k === 'gift' ? [THING.man[0], 0.35, THING.man[2]] : THING[k]; for (let q = 0; q < 5; q++) put(SMALL, [src[0] + Math.cos(q * 1.3 + t) * 0.12, src[1] + 0.28 + Math.sin(q * 2 + t * 1.3) * 0.1, src[2] + 0.1], 0.4, light(C.bad, 0.5), 0.34, DOT.puff, { solid: 0.7, turn: q + t * 0.4 }); }
    for (const [k, v] of Object.entries(S.flash)) if (v > 0) { const src = k === 'place' || k === 'coins' ? S.pos : k === 'gift' ? THING.man : THING[k]; put(BIG, [src[0], src[1] + 0.3, src[2]], 0.5 + (1 - v) * 0.8, PINK, v, DOT.ring); put(BIG, [src[0], src[1] + 0.3, src[2]], 0.9, PINK, v * 0.5); }
    if (S.ring) { const p = AT[S.ring.at]; put(BIG, [p[0], p[1] + 0.05, p[2]], 0.2 + S.ring.t * 0.4, FLAKE, 1 - S.ring.t, DOT.ring); }
    dots.end();
    s.small.glass.material.uniforms.uTouch.value = S.stream ? 1 - clamp(S.stream / 1.4, 0, 1) : 0; s.big.glass.material.uniforms.uTouch.value = wild;
    const shake = wild * 0.035; s.big.group.position.set(BIG.x + Math.sin(t * 43) * shake, BIG.y + Math.sin(t * 57) * shake, 0);
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.4, time: t, expose: 1.08 });
  }

  function icon(ctx, k, x, y, color) {
    ctx.save(); ctx.translate(x, y); ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath();
    if (k === 'place') { ctx.arc(0, -3, 6.5, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(0, 10); ctx.closePath(); ctx.stroke(); U.circle(ctx, 0, -3, 2.2, color); }
    else if (k === 'coins') { ctx.ellipse(0, 5, 8, 3.6, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.6, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -5, 8, 3.6, 0, 0, TAU); ctx.fill(); }
    else if (k === 'chest') { ctx.rect(-9, 0, 18, 9); ctx.moveTo(-9, 0); ctx.arc(-4, 0, 5, Math.PI, Math.PI * 1.5); ctx.lineTo(4, -5); ctx.arc(4, 0, 5, Math.PI * 1.5, TAU); ctx.stroke(); ctx.fillRect(-2, -1, 4, 5); }
    else if (k === 'gift') { U.circle(ctx, 0, 4, 6, null, color); U.circle(ctx, 0, -5, 4, null, color); ctx.fillRect(-6, -10, 12, 2); ctx.fillRect(-3.5, -14, 7, 5); }
    else { ctx.ellipse(0, 3, 10, 5, 0, 0, TAU); ctx.stroke(); U.circle(ctx, 0, 0, 3.4, color); }
    ctx.restore();
  }
  function overlay(ctx, S, P) {
    // is this a position the rules can make?
    const ok = S.legal.all.has(name(S.world));
    pill(ctx, 12, 12, ok ? `One of the ${S.legal.count} positions the rules allow` : 'The rules never allow this position', { color: ok ? C.good : C.bad, size: 17 });
    if (S.said && S.said.t < 3.4) { ctx.save(); ctx.globalAlpha = clamp((3.4 - S.said.t) * 3, 0, 1) * clamp(S.said.t * 8, 0, 1); pill(ctx, 12, 50, S.said.text, { color: S.said.tone, size: 17 }); ctx.restore(); }
    if (S.found.size && S.mine) pill(ctx, W - 12, 12, `${S.found.size} way${S.found.size > 1 ? 's' : ''} found`, { color: C.yellow, align: 'right', size: 16 });
    const [bx, by] = project(inGlobe(SMALL, [0, 3.75, 0])); U.text(ctx, S.save ? 'The save' : 'Nothing saved', bx, by - 6, S.save ? C.ink : C.mute, 17, 'center');
    if (S.save) for (const { k } of FIELDS) if (!S.kept[k]) { const src = k === 'place' ? AT[S.save.place] : k === 'coins' ? [AT[S.save.place][0] + 0.1, AT[S.save.place][1] + 0.95, AT[S.save.place][2]] : k === 'gift' ? [THING.man[0], 0.4, THING.man[2]] : THING[k], [x, y] = project(inGlobe(SMALL, [src[0], src[1] + 0.2, src[2]])); U.text(ctx, '?', x, y + 6, C.ink, 18, 'center'); }
    for (const b of KEYS_AT) {
      const on = S.press?.k === b.k ? S.press.t : 0, off = b.k === 'load' && !S.save;
      ctx.fillStyle = off ? C.bg2 : on > 0.2 ? C.info : C.ink; ctx.beginPath(); ctx.roundRect(b.x, b.y + on * 2, b.w, b.h, 12); ctx.fill(); U.text(ctx, b.label, b.x + b.w / 2, b.y + 27 + on * 2, off ? C.mute : C.bg, 18, 'center');
    }
    // the state, part by part
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    const next = saved(S);
    FIELDS.forEach(({ k, name: label, say: words }, i) => {
      const x = CHIP.x(i), { y, w, h } = CHIP, keep = S.kept[k], pop = S.pop?.k === k ? S.pop.t : 0, hurt = S.flash[k] || 0;
      ctx.fillStyle = hurt > 0 ? '#4a2434' : C.bg2; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.strokeStyle = keep ? C.line : C.bad; ctx.lineWidth = keep ? 1 : 1.6 + pop * 2; ctx.stroke();
      icon(ctx, k, x + 20, y + 25, keep ? C.info : C.bad); U.text(ctx, label, x + 37, y + 30, C.mute, 16);
      U.text(ctx, words(S.world[k]), x + 12, y + 58, C.ink, 20);
      ctx.fillStyle = C.line; ctx.fillRect(x + 10, y + 71, w - 20, 1);
      const sx = x + 12, sy = y + 83; ctx.fillStyle = keep ? C.good : C.grid; ctx.beginPath(); ctx.roundRect(sx, sy, 28, 16, 8); ctx.fill(); U.circle(ctx, sx + (keep ? 20 : 8), sy + 8, 5.5, C.ink);
      U.text(ctx, keep ? (next ? words(next[k]) : 'kept') : 'forgotten', x + 46, y + 96, keep ? C.good : C.bad, 14.5);
    });
  }

  const STORY = {
    place: 'You fell into the pond, kept its coin and came back to the camp, which no rule can do.',
    chest: 'The chest was full again and you still had its coin.',
    gift: 'Nothing in the picture shows that the snowman has given a coin. The rules read it, so the save has to keep it.',
    pond: 'The coin lay in the pond again and you still had it.', coins: 'Your coins were gone and the chest stayed open.',
  };

  define('rules-state-and-formal-systems', {
    h: H, fidelity: 'playable',
    modelNote: 'The game is made up for this demo. The page walks through every order of moves its rules allow, so the number of positions and the word "never" are exact. A part the save leaves out returns to its value at the start of the game, which is what happens in a real game when loading fills only some of the fields.',
    play: { controls: 'tap a place or Save', tap: 'Tap' },
    hint: 'Reach the star. The gate wants three coins, and no order of legal moves brings three coins to it. So make the save forget something: tap one of the five parts below the picture, save, and load. The big globe is the game and the small one is what the save keeps. There are three ways to win by forgetting a single part. Then change one rule with the controls and see how the number of possible positions changes. Keys: arrows and space walk, S saves, L loads, 1 to 5 switch the parts.',
    params: [
      { k: 'price', label: 'Coins the gate wants', min: 1, max: 5, step: 1, v: 3 },
      { k: 'ladder', label: 'A ladder out of the pond', type: 'bool', v: false },
    ],
    init(P) {
      const S = { t: 0, dt: 0, found: new Set(), kept: whole(), save: null, flash: {}, fly: [], nod: 0, air: 0, yaw: -1.1, gait: 0, glad: 0, bump: 0, mine: false, legal: legal(ruleOf(P)), was: `${P.price}${P.ladder}` };
      act(S, 0); S.rest = 0.7; return S;
    },
    update(S, dt, P, I) {
      S.dt = dt; S.t += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; if (S.mine) { fresh(S); S.save = null; S.kept = whole(); S.storm = S.stream = 0; } else { S.storm = S.stream = 0; act(S, 0); } }
      if (S.mine) I.pinned = true; // finding a way takes longer than three seconds of thought
      const now = `${P.price}${P.ladder}`; if (now !== S.was) { S.was = now; S.legal = legal(ruleOf(P)); if (S.mine) fresh(S); else act(S, 0); say(S, S.legal.winnable ? 'Now the rules can bring you to the star' : 'The rules cannot bring you to the star', S.legal.winnable ? C.good : C.mute); }
      if (S.mine) yourTurn(S, P, I);
      else if (!S.walk && !S.storm && !S.stream && !S.fly.length) {
        S.rest -= dt;
        if (S.rest < 0 && !S.won) { const next = S.script.shift(); S.rest = 0.85; if (!next) act(S, S.act + 1); else if (next === 'save') save(S); else if (next === 'load') load(S); else if (next === '.') S.rest = 1.2; else if (next[0] === '-') toggle(S, next.slice(1)); else { S.ring = { at: next, t: 0 }; go(S, P, next); } }
      }
      // walking
      S.air = 0;
      if (S.walk) {
        const w = S.walk, a = w.legs[w.leg], b = w.legs[w.leg + 1], long = Math.hypot(b[0] - a[0], b[2] - a[2]), drop = Math.abs(b[1] - a[1]) > 0.1;
        w.u += dt * (drop ? 1.7 : (w.slow ? 1.5 : 3.0) / Math.max(long, 0.15)); const u = clamp(w.u, 0, 1);
        S.pos = [lerp(a[0], b[0], u), drop ? (b[1] < a[1] ? lerp(a[1], b[1], u * u) : lerp(a[1], b[1], ease(u))) : lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; if (drop && b[1] < a[1]) S.air = Math.sin(u * Math.PI) * 0.35;
        S.gait += dt * (drop ? 0 : 15); const aim = Math.atan2(-(b[2] - a[2]), b[0] - a[0]); if (long > 0.05) S.yaw += (((aim - S.yaw + Math.PI * 5) % TAU) - Math.PI) * (1 - Math.exp(-14 * dt));
        if (w.u >= 1) { w.leg++; w.u = 0; if (w.leg >= w.legs.length - 1) { if (w.to === 'star') { S.walk = null; S.pos = [...AT.star]; } else arrive(S); } }
      } else { const aim = S.won ? -1.4 : -1.15; S.yaw += (((aim - S.yaw + Math.PI * 5) % TAU) - Math.PI) * (1 - Math.exp(-3 * dt)); }
      if (S.bump) { S.bump += dt; if (S.bump > 0.5) S.bump = 0; }
      S.fly.forEach((f) => { f.t += dt; }); S.fly = S.fly.filter((f) => f.t < 0.55);
      S.nod = toward(S.nod, 0, 4, dt); S.glad = toward(S.glad, S.won > 0.8 ? 1 : 0, 3, dt);
      if (S.stream) { S.stream += dt; if (S.stream > 1.5) S.stream = 0; }
      if (S.storm) { S.storm += dt; if (!S.swapped && S.storm > 0.75) swap(S); if (S.storm > 1.5) S.storm = 0; }
      for (const k of Object.keys(S.flash)) S.flash[k] = Math.max(0, S.flash[k] - dt * 0.8);
      for (const k of ['press', 'pop']) if (S[k]) S[k].t = Math.max(0, S[k].t - dt * 4);
      if (S.ring) { S.ring.t += dt * 2; if (S.ring.t > 1) S.ring = null; }
      if (S.said) S.said.t += dt;
      if (S.won) { S.won += dt; if (S.won > (S.mine ? 4.5 : 3.6)) { if (S.mine) { fresh(S); S.save = null; } else act(S, S.act + 1); } }
    },
    draw(ctx, S, P) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S, P); overlay(ctx, S, P);
      const lost = [...S.trail].at(-1), ok = S.legal.all.has(name(S.world));
      const caption = S.won && !S.trail.size ? 'You won by the rules: this time some order of legal moves leads to the star.'
        : lost ? `${STORY[lost]} ${S.won ? 'That is how the star was reached.' : ok ? '' : `None of the ${S.legal.count} possible positions looks like this.`}`
        : S.legal.winnable ? `With these rules there are ${S.legal.count} possible positions, and the star is one of them.` : `With these rules there are ${S.legal.count} possible positions, and the star is not one of them.`;
      U.captions = [{ color: lost ? C.bad : C.info, caption: caption.trim() }];
    },
  });
})();
