// needs: knead
// Inventories: a hamster whose cheeks are the slots. A drag, two taps and the arrow keys all ask for the same move,
// which changes both ends and says how much did not fit. The owl closes the bag in the middle of a move, and then it
// shows whether what you carry was in a slot or only in a picture.
(() => {
  const { U, GL, Glow, Knead, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const { ease, toward, mixed, ball, egg, stick, melt, skin, fluffy, inside, button } = Knead;
  const W = U.W, VIEW = 396, PANEL = 172, H = VIEW + PANEL, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the rules. This is the whole inventory
  const ITEMS = { seed: { most: 99, size: 1, one: 'seed', many: 'seeds' }, nut: { most: 12, size: 8, one: 'nut', many: 'nuts' } };
  const slot = (item = null, n = 0) => ({ item, n });
  const NAMES = ['tray 1', 'tray 2', 'tray 3', 'tray 4', 'tray 5', 'left cheek', 'right cheek', 'paws'];
  const LEFT = 5, RIGHT = 6, PAWS = 7, HIDE = 1.9;
  const SEEDS = 30 + 57 + 80, NUTS = 7 + 9;
  const start = () => [slot('seed', 30), slot('nut', 7), slot('seed', 57), slot(), slot('nut', 9), slot('seed', 80), slot(), slot()];
  function move(slots, from, to, count) {
    const a = slots[from], b = slots[to]; if (from === to || !a.n) return 0;
    let n = Math.min(count, a.n);
    if (!b.n || a.item === b.item) {
      n = Math.min(n, ITEMS[a.item].most - b.n); if (n <= 0) return 0;
      b.item = a.item; b.n += n; a.n -= n; if (!a.n) a.item = null; return n;
    }
    if (n < a.n) return 0;
    [a.item, b.item] = [b.item, a.item]; [a.n, b.n] = [b.n, a.n]; return n;
  }
  const HOLD = [{ key: 'slot', name: 'Paws are a slot' }, { key: 'cut', name: 'Cut to the cursor' }, { key: 'copy', name: 'Copy to the cursor' }];
  const nameOf = (item, n) => `${n} ${n === 1 ? ITEMS[item].one : ITEMS[item].many}`;
  // With 'copy' the thing in the hand is a second one until it is put down, so it does not count.
  const total = (S, item) => S.slots.reduce((sum, s, k) => sum + (s.item === item && !(k === PAWS && S.hold === 'copy') ? s.n : 0), 0);

  function pick(S, from, count, by) {
    const s = S.slots[from]; if (!s.n || S.slots[PAWS].n) return;
    const n = Math.min(count, s.n); S.source = from;
    if (S.hold === 'copy') S.slots[PAWS] = slot(s.item, n); else move(S.slots, from, PAWS, n);
    fly(S, from, PAWS, S.slots[PAWS].item, n); tell(S, from, PAWS, n, n, by);
  }
  function place(S, to, by) {
    const held = S.slots[PAWS], item = held.item, n = held.n; if (!n) return;
    if (S.hold === 'copy') {
      if (to === S.source) { S.slots[PAWS] = slot(); tell(S, PAWS, to, n, n, by); return; }
      const from = S.slots[S.source], there = S.slots[to];
      if (there.n && there.item !== item) { if (n === from.n) { move(S.slots, S.source, to, n); S.slots[PAWS] = slot(); fly(S, PAWS, to, item, n); tell(S, PAWS, to, n, n, by, true); } else refuse(S, to, n, by); return; }
      const done = move(S.slots, S.source, to, n); held.n -= done; if (!held.n) held.item = null;
      if (done) { fly(S, PAWS, to, item, done); tell(S, PAWS, to, n, done, by); } else refuse(S, to, n, by); return;
    }
    const swap = S.slots[to].n && S.slots[to].item !== item, done = move(S.slots, PAWS, to, n);
    if (!done) { refuse(S, to, n, by); return; }
    fly(S, PAWS, to, item, done); if (swap) fly(S, to, PAWS, held.item, held.n); tell(S, PAWS, to, n, done, by, swap);
  }
  function refuse(S, to, n, by) { S.shake[to] = 1; tell(S, PAWS, to, n, 0, by); }
  function tell(S, from, to, asked, done, by, swap) { S.log = { from, to, asked, done, by, swap }; S.closed = false; }
  function closeBag(S) {
    if (S.owl) return; const held = S.slots[PAWS]; S.owl = 0.001; S.drag = null; if (!held.n) return;
    if (S.hold === 'slot') return;
    if (S.hold === 'copy') { // the usual clean-up: give back what is on the cursor. The tray never lost it.
      const home = [3, 0, 1, 2, 4, RIGHT, LEFT].find((k) => !S.slots[k].n) ?? S.source, was = held.n, item = held.item;
      const done = move(S.slots, PAWS, home, was); if (done) fly(S, PAWS, home, item, done);
    } else { for (let k = 0; k < Math.min(40, held.n); k++) S.falls.push({ item: held.item, x: S.pile[0] + (Math.random() - 0.5) * 0.5, y: S.pile[1], z: S.pile[2], vx: (Math.random() - 0.5) * 2.4, vy: 1 + Math.random() * 2, t: 0, turn: Math.random() * 6 }); }
    S.slots[PAWS] = slot();
  }
  function stuff(S) {
    if (S.slots[PAWS].n) { for (const to of [LEFT, RIGHT, 0, 1, 2, 3, 4]) if (S.slots[PAWS].n && (!S.slots[to].n || S.slots[to].item === S.slots[PAWS].item)) place(S, to, 'button'); }
    let all = 0, asked = 0;
    for (let k = 0; k < 5; k++) { asked += S.slots[k].n; for (const to of [LEFT, RIGHT]) { const s = S.slots[k], item = s.item; if (!s.n || (S.slots[to].n && S.slots[to].item !== item)) continue; const n = move(S.slots, k, to, s.n); if (n) { fly(S, k, to, item, n); all += n; } } }
    if (asked) { S.log = { asked, done: all, by: 'button' }; S.closed = false; }
  }

  // ---------------------------------------------------------------- where things are
  const TRAY = { z: 1.75, y: 0.4, step: 1.04 };
  const trayAt = (k) => [(k - 2) * TRAY.step, TRAY.y, TRAY.z];
  const fullness = (s) => (s.n ? s.n * ITEMS[s.item].size : 0);
  const cheekSize = (amount) => (amount <= 0 ? 0.24 : 0.27 + 0.6 * Math.cbrt(amount / 99));
  function cheekAt(S, side) { const r = S.cheeks[side].r; return [(side ? 1 : -1) * (0.3 + r * 0.92), 1.37 - r * 0.22 + S.duck, 0.26 + r * 0.02]; } // the hamster faces you: its left cheek is drawn on the left, as you see it
  function spotOf(S, k) { return k < 5 ? trayAt(k) : k < PAWS ? cheekAt(S, k - LEFT) : S.pile; }
  function fly(S, from, to, item, n) { const many = Math.min(n, item === 'seed' ? 34 : 12); S.wait[to] += n; for (let k = 0; k < many; k++) S.flies.push({ item, from, to, n: n / many, t: -k * (0.34 / many), seed: Math.random() }); }

  // ---------------------------------------------------------------- shapes
  const tint = T && Object.fromEntries(Object.entries({ gold: '#e8a04c', deep: '#c97a30', cream: '#fff0da', pink: '#f2a098', rose: '#e07a78', ink: '#17100f', wood: '#a87a50', wood2: '#80583c', dark: '#4a3430', seed: '#f3ead6', stripe: '#2a2326', nut: '#9a5a2e', nut2: '#dcbf96', earth: '#5f4a48', earth2: '#43343a', stone: '#8d7c74', leaf: '#6ea04a', red: '#d2463c', glass: '#9fd0c4', jam: '#c93a58', honey: '#f0a520', moon: '#fff4d0', owl: '#5a4a5e', owl2: '#8b7688' }).map(([k, v]) => [k, light(v)]));
  const round = (s, x, y, z, r, c, { g = 0, tall = 1, n = 14 } = {}) => s.move(x, y, z).turned([-1, -0.8, -0.45, 0, 0.45, 0.8, 1].map((u) => [Math.sqrt(Math.max(0, 1 - u * u)) * r, u * r * tall]), n, c, { glow: g }).move();
  function seedShape() { const s = new Glow.Solid(); s.tube([[-0.105, 0, 0, 0.004, 0.006], [-0.06, 0, 0, 0.026, 0.042], [0, 0, 0, 0.032, 0.056], [0.055, 0, 0, 0.026, 0.044], [0.098, 0, 0, 0.012, 0.018], [0.102, 0, 0, 0, 0]], 9, () => tint.seed); const c = s.data.color; for (let k = 0; k < c.length; k += 9) { const p = s.data.position, z = (p[k + 2] + p[k + 5] + p[k + 8]) / 3; if (Math.floor((z + 0.06) / 0.019) % 2) for (let q = 0; q < 3; q++) c.splice(k + q * 3, 3, ...tint.stripe); } return s.build(); }
  function nutShape() { const s = new Glow.Solid(); s.turned([[0, -0.13], [0.08, -0.125], [0.125, -0.085], [0.15, -0.02], [0.145, 0.04], [0.105, 0.11], [0.045, 0.155], [0, 0.18]], 16, [tint.nut2, tint.nut2, tint.nut, tint.nut, tint.nut, tint.nut, tint.nut2]); return s.build(); }
  function tray() {
    const s = new Glow.Solid(), wide = TRAY.step * 5 + 0.16, z = TRAY.z;
    s.box(0, 0.1, z, wide, 0.1, 1.06, tint.wood2, { bevel: 0.02 });
    for (const q of [-1, 1]) s.box(0, q > 0 ? 0.25 : 0.3, z + q * 0.52, wide + 0.1, q > 0 ? 0.32 : 0.42, 0.1, q > 0 ? tint.wood : tint.wood2, { bevel: 0.035 });
    for (let k = 0; k <= 5; k++) s.box((k - 2.5) * TRAY.step, 0.3, z, 0.08, k % 5 ? 0.34 : 0.42, 1.0, tint.wood, { bevel: 0.025 });
    return s.build();
  }
  function burrow() {
    const s = new Glow.Solid(); s.middle = [0, -9, 0];
    for (let k = 0; k < 9; k++) s.box(0, -0.06, -2.4 + k * 0.62, 11, 0.1, 0.59, k % 2 ? tint.wood2 : tint.dark, { bevel: 0.02 });
    const shelf = (x, y, w) => { s.box(x, y, -2.05, w, 0.09, 0.55, tint.wood, { bevel: 0.025 }); for (const q of [-1, 1]) s.box(x + q * w * 0.38, y - 0.15, -2.15, 0.07, 0.24, 0.3, tint.wood2, { bevel: 0.02 }); };
    shelf(-2.65, 2.15, 1.7); shelf(-2.75, 1.2, 1.6);
    const jar = (x, y, c, r = 0.17, tall = 0.36) => s.move(x, y + 0.05, -1.98).turned([[0, 0], [r, 0.01], [r * 1.06, tall * 0.4], [r * 0.96, tall * 0.82], [r * 0.7, tall]], 16, c, { glow: 0.06 }).turned([[r * 0.84, tall], [r * 0.84, tall + 0.07], [0, tall + 0.09]], 14, tint.red).move();
    jar(-3.2, 2.15, tint.jam); jar(-2.75, 2.15, tint.honey, 0.2, 0.42); jar(-2.25, 2.15, tint.leaf, 0.15, 0.3); jar(-3.25, 1.2, tint.honey, 0.16, 0.3); jar(-2.3, 1.2, tint.jam, 0.19, 0.4);
    for (let k = 0; k < 5; k++) round(s, -2.9 + (k % 3) * 0.17, 1.33 + (k > 2 ? 0.16 : 0), -1.95 + (k > 2 ? 0.02 : 0) + (k % 2) * 0.05, 0.1, k % 2 ? tint.red : tint.jam);
    // a clock, a scarf on a peg and a heap of straw
    s.box(3.35, 2.15, -2.2, 0.05, 0.14, 0.24, tint.wood).box(3.35, 1.7, -2.12, 0.34, 0.95, 0.09, tint.red, { bevel: 0.04 }).box(3.35, 1.36, -2.07, 0.36, 0.1, 0.06, tint.cream, { bevel: 0.02 }).box(3.35, 1.56, -2.07, 0.36, 0.06, 0.06, tint.cream, { bevel: 0.02 });
    for (let k = 0; k < 90; k++) { const a = U.hash(k, 3) * TAU, r = Math.sqrt(U.hash(k, 4)) * 1.5, x = (k % 2 ? -1 : 1) * 3.1 + Math.cos(a) * r, z = -0.7 + Math.sin(a) * r * 0.7; s.move(x, 0.02 + 0.1 * U.hash(k, 5), z, a).box(0, 0, 0, 0.42, 0.022, 0.03, k % 3 ? tint.honey.map((v) => v * 0.8) : tint.nut2, { bevel: 0.004 }).move(); }
    return s.build();
  }
  const HOLE = [1.95, 2.55, 0.78];
  // The wall of the burrow: earth with a round window, stones and roots.
  function wall() {
    const [hx, hy, hr] = HOLE;
    const shape = (p) => { const bump = 0.1 * Math.sin(p[0] * 2.3 + 1) * Math.sin(p[1] * 2.7) + 0.05 * Math.sin(p[0] * 6.1 + p[1] * 3) * Math.sin(p[1] * 5.3), flat = p[2] + 2.45 - 0.045 * (p[0] * p[0] + (p[1] - 1.6) ** 2) + bump, hole = hr - Math.hypot(p[0] - hx, p[1] - hy) - 0.03 * Math.sin(p[0] * 9 + p[1] * 7); return Math.max(flat, hole, -2.9 - p[2]); };
    return skin(shape, [-5.2, -0.5, -3], [5.2, 5, 0.6], 0.115, (p) => { const near = Math.hypot(p[0] - hx, p[1] - hy) - hr; if (near < 0.1) return tint.stone; return mixed(tint.earth, tint.earth2, U.vnoise(p[0] * 1.7, p[1] * 5, 3)); });
  }
  function hamster(add) {
    const body = (p) => { let d = egg(p, 0, 0.72, 0, 0.76, 0.76, 0.66); d = melt(d, egg(p, 0, 1.15, 0.02, 0.6, 0.55, 0.52), 0.2); for (const s of [-1, 1]) d = melt(d, ball(p, s * 0.4, 0.3, 0.34, 0.3), 0.14); return d; };
    const coat = (p) => { const front = (p[2] - 0.26 - Math.abs(p[0]) * 0.42) * 5; return mixed(mixed(tint.gold, tint.deep, (p[1] - 1.2) * 1.5), tint.cream, front); };
    const root = new T.Group(), head = new T.Group(); root.add(head); head.position.set(0, 1.5, 0.08);
    root.add(fluffy(skin(body, [-1, -0.1, -0.85], [1, 1.85, 0.85], 0.075, coat), { long: 0.1, fine: 24, comb: [0, -0.9, 0] }));
    const face = (p) => { let d = egg(p, 0, 0, 0, 0.66, 0.53, 0.54); d = melt(d, egg(p, 0, -0.12, 0.36, 0.27, 0.2, 0.26), 0.16); return d; };
    const mask = (p) => { const stripe = p[1] > 0.12 && Math.abs(p[0]) < 0.075 + p[1] * 0.05 ? 0.7 : 0, white = Math.max((-0.02 - p[1]) * 9 + (p[2] - 0.1) * 2, (0.2 - Math.hypot(Math.abs(p[0]) - 0.22, (p[1] - 0.26) * 1.6)) * 7 * (p[2] > 0 ? 0.8 : 0)); return mixed(mixed(tint.gold, tint.deep, stripe + (p[1] - 0.36) * 2), tint.cream, white); };
    head.add(fluffy(skin(face, [-0.85, -0.7, -0.75], [0.85, 0.75, 0.85], 0.06, mask), { long: 0.075, fine: 30, comb: [0, -0.35, -0.7] }));
    const ear = skin((p) => Math.max(egg(p, 0, 0, 0, 0.21, 0.24, 0.1), -egg(p, 0, 0.0, 0.1, 0.15, 0.175, 0.085)), [-0.27, -0.3, -0.16], [0.27, 0.3, 0.16], 0.03, (p, n) => (p[2] > 0 && Math.hypot(p[0], p[1]) < 0.17 ? tint.pink : tint.deep));
    const velvet = Glow.clay({ grain: 0.12, scale: 20, rim: [0.3, 0.2, 0.14] }), wet = Glow.clay({ rough: 0.12, grain: 0, rim: [0.12, 0.1, 0.1] });
    const ears = [-1, 1].map((q) => { const m = new T.Mesh(ear, velvet); m.position.set(q * 0.43, 0.5, -0.02); m.rotation.set(0.05, q * 0.35, -q * 0.5); m.castShadow = true; head.add(m); return m; });
    const dark = new Glow.Solid(); round(dark, 0, 0, 0, 0.125, tint.ink, { n: 20, tall: 1.08 }); const shine = new Glow.Solid(); round(shine, 0.036, 0.048, 0.103, 0.034, [1, 1, 1], { g: 1.2 }); round(shine, -0.032, -0.036, 0.11, 0.016, [1, 1, 1], { g: 0.6 });
    const eyes = [-1, 1].map((q) => { const g = new T.Group(); g.add(new T.Mesh(dark.build(), wet), new T.Mesh(shine.build(), wet)); g.position.set(q * 0.265, 0.1, 0.475); g.rotation.y = q * 0.36; head.add(g); return g; });
    const bits = new Glow.Solid(); round(bits, 0, -0.035, 0.625, 0.055, tint.rose, { tall: 0.72 }); for (const q of [-1, 1]) bits.move().box(q * 0.026, -0.27, 0.585, 0.046, 0.09, 0.025, [0.95, 0.93, 0.86], { bevel: 0.012 }); const nose = new T.Mesh(bits.build(), wet); head.add(nose);
    const paw = (p) => { let d = stick(p, [0, 0.02, -0.16], [0, 0, 0.02], 0.1, 0.085); for (const x of [-0.055, 0, 0.055]) d = melt(d, stick(p, [x, 0, 0.05], [x * 1.3, -0.02, 0.13], 0.035, 0.026), 0.04); return d; };
    const pawSkin = skin(paw, [-0.18, -0.16, -0.32], [0.18, 0.18, 0.22], 0.03, (p) => mixed(tint.cream, tint.pink, (p[2] + 0.02) * 12)), paws = [-1, 1].map((q) => { const m = new T.Mesh(pawSkin, velvet); m.castShadow = true; root.add(m); return m; });
    // Cheeks are balls of fur that grow. Nuts show as lumps.
    const round1 = skin((p) => ball(p, 0, 0, 0, 1), [-1.3, -1.3, -1.3], [1.3, 1.3, 1.3], 0.14, (p) => mixed(tint.cream, tint.gold, (p[1] - 0.25) * 1.7 - p[2] * 0.35));
    const cheeks = [0, 1].map(() => { const lump = { value: 0 }, m = fluffy(round1, { long: 0.07, fine: 20, comb: [0, -0.7, 0], shells: 16, uniforms: { uLump: lump }, bend: 'vec3 q = position * 4.4; float lumps = max(0.0, sin(q.x) * sin(q.y + 0.7) * sin(q.z)) ; transformed += normal * uLump * (lumps * 1.1 - 0.05);' }); m.lump = lump; root.add(m); return m; });
    // Invisible shapes that cast the shadow of the fur.
    const hidden = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), blob = new T.SphereGeometry(1, 16, 12), cast = [[0, 0.75, 0, 0.8, 0.82, 0.68], [0, 1.5, 0.08, 0.68, 0.56, 0.56]].map((a) => { const m = new T.Mesh(blob, hidden); m.position.set(a[0], a[1], a[2]); m.scale.set(a[3], a[4], a[5]); m.castShadow = true; root.add(m); return m; });
    const casts = [0, 1].map(() => { const m = new T.Mesh(blob, hidden); m.castShadow = true; root.add(m); return m; });
    add(root); return { root, head, ears, eyes, nose, paws, cheeks, cast, casts };
  }
  function owlShape() {
    const s = new Glow.Solid(); for (const q of [-1, 1]) { round(s, q * 0.2, 0.08, 0.33, 0.23, tint.owl2, { n: 18 }); round(s, q * 0.2, 0.08, 0.42, 0.175, light('#ffb91e'), { g: 1.3, n: 18 }); round(s, q * 0.2, 0.08, 0.53, 0.095, tint.ink); s.move(q * 0.3, 0.44, 0).turned([[0.12, -0.1], [0.07, 0.1], [0, 0.26]], 8, tint.owl).move(); }
    round(s, 0, 0, 0, 0.5, tint.owl, { n: 20, tall: 0.95 }); s.move(0, -0.1, 0.52).turned([[0, -0.13], [0.05, 0], [0.04, 0.07], [0, 0.09]], 8, tint.honey).move(); return s.build();
  }

  const EYE = [0, 3.7, 8.9], AIM = [0, 1.36, 0.3];
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.52); float g = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(g), c, 1.12), 0.0) * (1.0 - dot(q, q) * 1.05); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(27, W / VIEW, 1, 40); camera.position.set(...EYE); camera.lookAt(...AIM);
    const sky = new T.HemisphereLight(0xe8dcff, 0x6a4a3a, 1.2); scene.add(sky); const key = new T.DirectionalLight(0xffe2bc, 2.7); key.position.set(-3.4, 6.2, 5.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.4, bottom: -3, near: 1, far: 16 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; key.shadow.radius = 4; scene.add(key);
    const moon = new T.PointLight(0x86aaff, 14, 9, 2); moon.position.set(HOLE[0], HOLE[1] + 0.2, -1.5); scene.add(moon); const lamp = new T.PointLight(0xff9a40, 9, 8, 2); lamp.position.set(-1.6, 3.3, -1.0); scene.add(lamp);
    const put = (geometry, material, cast = true) => { const m = new T.Mesh(geometry, material); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
    yield; put(burrow(), Glow.clay({ grain: 0.24, scale: 5, rim: [0.1, 0.06, 0.04] })); yield; put(wall(), Glow.clay({ grain: 0.22, scale: 2.2, rim: [0.06, 0.03, 0.02] }), false); yield; put(tray(), Glow.clay({ grain: 0.26, scale: 7, rough: 0.7, rim: [0.16, 0.09, 0.05] }));
    // night outside the window
    const night = new T.Mesh(new T.PlaneGeometry(4.6, 3.6), new T.ShaderMaterial({ vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vAt; ${Glow.NOISE} void main() { vec3 c = mix(vec3(0.05, 0.10, 0.28), vec3(0.012, 0.022, 0.10), smoothstep(-0.8, 0.9, vAt.y)); vec2 g = vAt * 9.0, id = floor(g); float star = smoothstep(0.10, 0.0, length(fract(g) - 0.5 - (vec2(hash(id), hash(id + 7.0)) - 0.5) * 0.7)) * step(0.7, hash(id + 3.0)); c += star * vec3(1.6, 1.7, 2.2); float m = length(vAt - vec2(0.34, 0.3)); c += vec3(3.2, 2.9, 2.1) * smoothstep(0.215, 0.2, m) * (0.8 + 0.3 * noise(vAt * 12.0)) + vec3(0.5, 0.6, 0.9) * exp(-m * 3.0); gl_FragColor = vec4(c, 1.0); }` })); night.position.set(HOLE[0] + 0.05, HOLE[1], -3.6); scene.add(night);
    yield; const owl = put(owlShape(), Glow.clay({ grain: 0.3, scale: 12, rim: [0.1, 0.16, 0.5] }), false); owl.position.set(HOLE[0], HOLE[1] - 2, -2.75);
    yield; const pet = hamster((m) => scene.add(m));
    yield; const hard = Glow.clay({ grain: 0.05, scale: 20, rough: 0.5, rim: [0.12, 0.09, 0.06] }), many = (geometry, max) => { const m = new T.InstancedMesh(geometry, hard, max); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
    const seeds = many(seedShape(), 1100), nuts = many(nutShape(), 130);
    const dots = Glow.sprites(300), lines = Glow.lines(60, W, VIEW); scene.add(lines, dots);
    return { view, scene, camera, sky, key, lamp, moon, owl, pet, seeds, nuts, dots, lines };
  });

  // ---------------------------------------------------------------- the picture
  // Place number k of a heap in a compartment, or of a loose pile round a point.
  const PLACES = { seed: [], nut: [] };
  const heap = (item, k) => (PLACES[item][k] ||= (() => {
    const h = (n) => U.hash(k, n, item === 'seed' ? 5 : 6);
    if (item === 'nut') { const row = k % 6, layer = Math.floor(k / 6); return [(row % 3 - 1) * 0.29 + (layer % 2) * 0.08 + (h(1) - 0.5) * 0.05, -0.12 + layer * 0.22, (row < 3 ? -0.17 : 0.17) + (h(2) - 0.5) * 0.06, h(3) * 0.8 - 0.4, h(4) * 6, h(5) * 0.8 - 0.4]; }
    const u = k / 99, spread = 1 - u * 0.55; return [(h(1) - 0.5) * 0.76 * spread, -0.2 + u * 0.4 + h(6) * 0.03, (h(2) - 0.5) * 0.74 * spread, (h(3) - 0.5) * 1.0, h(4) * 6, (h(5) - 0.5) * 0.7];
  })());
  const spin = T && new T.Object3D();
  function render(ctx, S, I) {
    const s = build(); if (!s) { Knead.noGL(ctx, VIEW); return; }
    const t = S.t, { pet, dots, lines } = s, dark = S.dark; let ns = 0, nn = 0; dots.begin(); lines.begin();
    const put = (item, x, y, z, a, b, c, size = 1) => { const seed = item === 'seed'; if (seed ? ns >= 1100 : nn >= 130) return; spin.position.set(x, y, z); spin.rotation.set(a, b, c); spin.scale.setScalar(size * (seed ? 1.12 : 1.15)); spin.updateMatrix(); if (seed) s.seeds.setMatrixAt(ns++, spin.matrix); else s.nuts.setMatrixAt(nn++, spin.matrix); };
    for (let k = 0; k < 5; k++) { const q = S.slots[k], n = q.item ? Math.max(0, Math.round(q.n - S.wait[k])) : 0, [x, y, z] = trayAt(k), sh = S.shake[k] * Math.sin(t * 50) * 0.04; for (let i = 0; i < n; i++) { const p = heap(q.item, i); put(q.item, x + p[0] + sh, y + p[1], z + p[2], p[3], p[4], p[5]); } }
    const held = S.slots[PAWS]; if (held.n) { const n = Math.max(0, Math.round(held.n - S.wait[PAWS])), [x, y, z] = S.pile, bob = Math.sin(t * 3) * 0.015; for (let i = 0; i < n; i++) { const p = heap(held.item, i), g = held.item === 'seed' ? 0.62 : 0.8; put(held.item, x + p[0] * g, y + 0.06 + p[1] * g + bob, z + p[2] * g, p[3], p[4], p[5]); } }
    for (const f of S.flies) { if (f.t < 0) continue; const u = f.t / 0.42, a = f.from < PAWS ? spotOf(S, f.from) : S.pile, b = f.to >= LEFT && f.to < PAWS ? [(f.to === LEFT ? -1 : 1) * 0.16, 1.27 + S.duck, 0.72] : spotOf(S, f.to), h = U.hash(f.seed * 999, 1) - 0.5, e = u * u * (3 - 2 * u); put(f.item, lerp(a[0], b[0], e) + h * 0.3 * (1 - u), lerp(a[1], b[1], e) + Math.sin(u * Math.PI) * (0.55 + h * 0.5) + 0.1, lerp(a[2], b[2], e) + Math.sin(u * Math.PI) * 0.35, t * 9 + h * 9, h * 20, t * 7); }
    for (const f of S.falls) put(f.item, f.x, f.y, f.z, f.turn + t * 8, f.turn, t * 6, clamp(2.2 - f.t * 1.6, 0, 1));
    s.seeds.count = ns; s.nuts.count = nn; s.seeds.instanceMatrix.needsUpdate = s.nuts.instanceMatrix.needsUpdate = true;

    // the hamster
    const breath = Math.sin(t * 2.6) * 0.012, chew = S.chew * Math.sin(t * 26); pet.root.position.set(0, S.duck, 0); pet.root.scale.set(1 - breath * 0.6, 1 + breath, 1 - breath * 0.6);
    const [lx, ly] = S.look, load = S.cheeks[1].r - S.cheeks[0].r; pet.head.rotation.set(-ly * 0.18 + chew * 0.03, lx * 0.3, -load * 0.16 + Math.sin(t * 0.7) * 0.02);
    const happy = clamp((S.cheeks[0].r + S.cheeks[1].r - 1.25) * 2.2, 0, 1), blink = ((t + 1.4) % 3.7) < 0.12 ? 0.12 : 1; pet.eyes.forEach((e) => e.scale.set(1 + 0.08 * happy, Math.max(0.1, blink * (1 + 0.16 * S.scare + 0.12 * happy)), 1)); pet.nose.position.y = Math.sin(t * 9) * 0.006 * (Math.sin(t * 0.9) > 0 ? 1 : 0);
    pet.ears.forEach((e, k) => { e.rotation.x = 0.05 + 0.5 * S.scare + (Math.sin(t * 0.8 + k * 2) > 0.96 ? 0.2 * Math.sin(t * 40) : 0); });
    [0, 1].forEach((k) => { const c = S.cheeks[k], at = cheekAt(S, k), m = pet.cheeks[k], q = c.wobble, sh = S.shake[LEFT + k] * Math.sin(t * 50) * 0.05; m.position.set(at[0] + sh, at[1] - S.duck + c.r * 0.05 * Math.sin(t * 2.6 + 0.8), at[2]); m.scale.set(c.r * (1 + q), c.r * (1 - q) * 0.97, c.r * (1 + q * 0.5)); m.rotation.z = -lx * 0.05; m.material.uniforms.uLong.value = 0.095 / c.r; m.material.uniforms.uFine.value = 19 * c.r; m.lump.value = toward(m.lump.value, S.slots[LEFT + k].item === 'nut' && S.slots[LEFT + k].n ? 0.2 : 0, 6, 1 / 60); pet.casts[k].position.copy(m.position); pet.casts[k].scale.copy(m.scale); });
    const grip = S.hold === 'slot' && held.n ? 1 : 0; S.grip = toward(S.grip, grip, 9, 1 / 60); [-1, 1].forEach((q, k) => { const m = pet.paws[k], g = S.grip; m.position.set(q * lerp(0.24, 0.34, g), lerp(0.9, 0.86, g) + 0.02 * Math.sin(t * 3 + k), lerp(0.64, 0.86, g)); m.rotation.set(lerp(0.9, -0.15, g), -q * lerp(0.3, 0.62, g), 0); });
    const face = (x, y, z) => { const v = new T.Vector3(x, y, z).applyEuler(pet.head.rotation); return [v.x, v.y + 1.5 + S.duck, v.z + 0.08]; }; for (const q of [-1, 1]) for (let k = 0; k < 3; k++) lines.put(face(q * 0.16, -0.08 - k * 0.03, 0.58), face(q * (0.62 + 0.05 * k), 0.06 - k * 0.12 + Math.sin(t * 9 + k) * 0.01, 0.62), 1.4, [1.1, 1.0, 0.86], 0.55, 0.1);

    // light: the lamp string, the owl, dust
    s.key.intensity = 2.7 * (1 - dark * 0.93); s.sky.intensity = 1.15 * (1 - dark * 0.8); s.lamp.intensity = 9 * (1 - dark); s.moon.intensity = 14 * (1 + dark * 1.4);
    for (let k = 0; k < 11; k++) { const u = k / 10, at = (v) => [-4.4 + 5.2 * v, 3.72 - Math.sin(v * Math.PI) * 0.42, -1.6], p = at(u), on = (1 - dark) * (0.85 + 0.15 * Math.sin(t * 2 + k * 1.7)), c = light([C.yellow, '#ff9a5e', '#ffd27a'][k % 3], 2.6 * on); if (k) lines.put(at((k - 1) / 10), p, 1.6, [0.12, 0.07, 0.05], 1); dots.put(p[0], p[1] - 0.07, p[2], 0.05, c, 1, DOT.disc); dots.put(p[0], p[1] - 0.07, p[2], 0.32, c.map((v) => v * 0.3), 0.7); }
    for (let k = 0; k < 34; k++) { const u = (t * 0.03 + U.hash(k, 1)) % 1; dots.put(-4 + 8 * U.hash(k, 2) + Math.sin(t * 0.3 + k) * 0.3, 0.3 + 3.2 * u, -1 + 2.4 * U.hash(k, 3), 0.014, [1.3, 1.0, 0.6], 0.5 * Math.sin(u * Math.PI) * (1 - dark), DOT.disc); }
    s.owl.visible = S.owl > 0; if (S.owl) { const u = clamp(S.owl / HIDE, 0, 1), up = ease(u * 5) * ease((1 - u) * 5); s.owl.scale.setScalar(1.2); s.owl.position.set(HOLE[0] + Math.sin(u * 9) * 0.1, HOLE[1] - 1.35 + up * 1.25, -2.72); s.owl.rotation.set(0.1, -0.3 + 0.45 * Math.sin(u * 7), 0.12 * Math.sin(u * 8)); }
    lines.end(); dots.end(); s.camera.position.x = EYE[0] + lx * 0.14; s.camera.lookAt(...AIM); s.camera.updateMatrixWorld();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.3, expose: 1.12, time: t });
    s.camera.updateMatrixWorld(); S.screen = NAMES.map((_, k) => { const p = GL.toScreen(spotOf(S, k), s.camera, 0, 0, W, VIEW) || [0, 0]; return k < 5 ? { x: p[0], y: p[1], w: 88, h: 78 } : k < PAWS ? { x: p[0], y: p[1], w: Math.max(74, S.cheeks[k - LEFT].r * 172), h: Math.max(74, S.cheeks[k - LEFT].r * 160) } : { x: p[0], y: p[1], w: 80, h: 64 }; });
    const inv = s.camera; S.point = (x, y) => { const v = new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(inv).sub(inv.position), u = (1.9 - inv.position.z) / v.z; return [inv.position.x + v.x * u, inv.position.y + v.y * u, 1.9]; };
  }

  // ---------------------------------------------------------------- what is written on top
  const ROW = { y: VIEW + 60, h: 48 }, LAST = { y: VIEW + 114, h: 50 };
  const HOLDS = HOLD.map((h, k) => ({ ...h, x: 8 + k * 210, y: ROW.y, w: 204, h: ROW.h }));
  const ACTS = [{ key: 'owl', name: 'Owl! Hide!' }, { key: 'stuff', name: 'Stuff it all in' }, { key: 'again', name: 'Start over' }].map((b, k) => ({ ...b, x: 8 + k * 210, y: LAST.y, w: 204, h: LAST.h }));
  function count(ctx, x, y, text, hot, full) { ctx.font = U.font(20, 700); const w = ctx.measureText(text).width + 20; ctx.fillStyle = hot ? C.yellow : full ? C.good : C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 15, w, 30, 15); ctx.fill(); ctx.fillStyle = hot || full ? C.bg : C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y + 7); }
  function overlay(ctx, S, I) {
    const m = I?.mouse, held = S.slots[PAWS];
    if (S.screen && S.dark < 0.5) {
      S.screen.forEach((r, k) => {
        const s = S.slots[k]; if (k === PAWS) return; const focus = (S.by === 'pad' && S.focus === k) || S.over === k, full = s.n && s.n === ITEMS[s.item].most;
        if (focus) { ctx.strokeStyle = C.yellow; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(r.x - r.w / 2, r.y - r.h / 2, r.w, r.h, k < 5 ? 14 : 40); ctx.stroke(); ctx.lineWidth = 1; }
        if (s.n || focus) count(ctx, r.x, k < 5 ? r.y + 37 : r.y + r.h * 0.3, full ? `${s.n} full` : String(s.n), focus, full);
      });
      if (held.n) { const p = S.screen[PAWS]; if (S.hold !== 'slot') { ctx.setLineDash([6, 5]); ctx.lineWidth = 2.5; ctx.strokeStyle = S.hold === 'cut' ? C.pink : C.violet; ctx.beginPath(); ctx.roundRect(p.x - 43, p.y - 40, 86, 74, 10); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; } count(ctx, p.x, p.y - 38, String(held.n), true); }
    }
    // every seed there is
    const seeds = total(S, 'seed') - SEEDS, nuts = total(S, 'nut') - NUTS, off = seeds || nuts, item = seeds ? 'seed' : 'nut', d = seeds || nuts;
    pill(ctx, 12, 12, off ? (d < 0 ? `${nameOf(item, -d)} gone` : `${nameOf(item, d)} too many`) : `${SEEDS} seeds, ${NUTS} nuts: all here`, { size: 20, color: off ? C.bad : C.good });
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    const g = S.log, y = VIEW + 37; let left = 'Move something', right = 'drag, tap twice, or use the arrow keys', tone = C.mute;
    if (S.closed) { left = 'Bag closed:'; right = S.verdict[0]; tone = S.verdict[1]; }
    else if (g) { const by = { drag: 'Drag', tap: 'Two taps', pad: 'Keys', button: 'Button' }[g.by]; left = g.from == null ? `${by}: move all, ${g.asked}` : `${by}: ${NAMES[g.from]} to ${NAMES[g.to]}, ${g.asked}`; right = g.swap ? 'they swap' : g.done === g.asked ? `${g.done} moved` : g.done ? `${g.done} moved, ${g.asked - g.done} left` : 'full, 0 moved'; tone = g.done === g.asked ? C.good : g.done ? C.yellow : C.bad; }
    U.text(ctx, left, 14, y, C.ink, 19); U.text(ctx, right, W - 14, y, tone, g || S.closed ? 19 : 16, 'right');
    for (const b of HOLDS) button(ctx, b, b.name, { on: S.hold === b.key, size: 20, tone: b.key === 'slot' ? C.good : b.key === 'cut' ? C.pink : C.violet, hot: m?.inside && inside(m, b) });
    for (const b of ACTS) button(ctx, b, b.name, { size: 20, tone: b.key === 'owl' ? C.yellow : C.line, hot: m?.inside && inside(m, b), off: b.key === 'owl' && S.owl > 0 });
    Knead.drawHand(ctx, S.hand);
  }

  // ---------------------------------------------------------------- one set of actions, whoever asks
  const slotAt = (S, x, y) => { if (!S.screen || y > VIEW) return -1; for (const k of [0, 1, 2, 3, 4, LEFT, RIGHT]) { const r = S.screen[k]; if (Math.abs(x - r.x) < r.w / 2 + 3 && Math.abs(y - r.y) < r.h / 2 + 4) return k; } return -1; };
  function press(S, x, y) {
    const b = [...HOLDS, ...ACTS].find((q) => inside({ x, y }, q)); if (b) { act(S, b.key); return; }
    if (S.owl) return; const k = slotAt(S, x, y); S.by = 'tap'; S.cursor = [x, y];
    if (S.slots[PAWS].n) { if (k >= 0) place(S, k, 'tap'); else S.drag = { x, y, moved: 0, had: true }; } else if (k >= 0) { pick(S, k, 999, 'tap'); S.drag = { x, y, moved: 0, from: k }; }
  }
  function release(S, x, y) { const d = S.drag; S.drag = null; if (!d || d.moved < 14 || !S.slots[PAWS].n) return; const k = slotAt(S, x, y); if (k >= 0 && k !== d.from) place(S, k, 'drag'); else if (k === d.from) place(S, k, 'drag'); }
  function act(S, key) {
    if (key === 'owl') { const held = S.slots[PAWS]; S.verdict = !held.n ? ['nothing was being carried', C.ink] : S.hold === 'slot' ? [`${nameOf(held.item, held.n)} safe in the paws`, C.good] : S.hold === 'cut' ? [`the picture is gone, with ${held.n}`, C.bad] : [`${held.n} given back, but never taken`, C.bad]; closeBag(S); S.closed = true; }
    else if (key === 'stuff') { if (!S.owl) stuff(S); } else if (key === 'again') reset(S, S.hold);
    else { const back = S.slots[PAWS]; if (back.n) { if (S.hold === 'copy') S.slots[PAWS] = slot(); else for (const to of [S.source, 3, 0, 1, 2, 4, LEFT, RIGHT]) if (back.n && (!S.slots[to].n || S.slots[to].item === back.item)) move(S.slots, PAWS, to, back.n); } S.hold = key; }
  }
  function reset(S, hold = 'slot') { Object.assign(S, { slots: start(), hold, log: null, closed: false, flies: [], falls: [], wait: NAMES.map(() => 0), owl: 0, drag: null, source: 0, focus: 0, over: -1 }); }
  const ORDER = [LEFT, 0, 1, 2, 3, 4, RIGHT];

  // The visitor who plays alone: [seconds until the next step, what the hand does].
  const on = (k) => (S) => [S.screen[k].x, S.screen[k].y], key = (list, name) => () => { const b = list.find((q) => q.key === name); return [b.x + b.w * 0.6, b.y + b.h * 0.55]; };
  const drag = (a, b) => [['to', on(a)], ['down'], ['to', on(b), 0.9], ['up'], ['rest', 1.3]], tap = (a) => [['to', on(a)], ['down'], ['up'], ['rest', 0.7]], hit = (list, name, rest = 0.8) => [['to', key(list, name)], ['down'], ['up'], ['rest', rest]];
  const TOUR = [['rest', 0.8], ...drag(0, LEFT), ...tap(3), ['rest', 0.5], ...tap(1), ...tap(RIGHT), ...drag(4, RIGHT), ['rest', 0.4], ...tap(3), ...tap(2), ['rest', 0.4],
    ['to', on(2)], ['down'], ['to', on(0), 0.7], ...hit(ACTS, 'owl', 3.4), ...tap(2), ...hit(HOLDS, 'cut'), ['to', on(3)], ['down'], ['up'], ['rest', 0.5], ...hit(ACTS, 'owl', 3.6),
    ...hit(HOLDS, 'copy'), ...tap(2), ...hit(ACTS, 'owl', 3.6), ...hit(HOLDS, 'slot', 0.3), ...hit(ACTS, 'again', 0.8), ...hit(ACTS, 'stuff', 3.2), ...hit(ACTS, 'again', 0.6)];
  function direct(S, dt) {
    const h = S.hand; Knead.stepHand(h, dt, true); S.think -= dt; if (S.think > 0 || h.u < 1 || !S.screen) return; const [what, a, b] = TOUR[S.step % TOUR.length]; S.step++;
    if (what === 'rest') S.think = a; else if (what === 'to') { Knead.sendHand(h, ...a(S), b || 0.65); S.think = 0.05; }
    else if (what === 'down') { h.down = true; press(S, h.x, h.y); S.think = 0.14; } else if (what === 'up') { h.down = false; release(S, h.x, h.y); S.think = 0.12; }
  }

  define('inventories', {
    h: H, fidelity: 'playable',
    modelNote: 'The rules are a working inventory: a stack of 99 seeds or 12 nuts, one move operation, and a hand that is a slot of its own. The two pictures repeat common bugs in a simple form. A real hamster has cheek pouches too, but it is not given exact numbers here.',
    play: { controls: 'drag or tap the food', tap: 'Tap' },
    hint: 'Move food between the tray and the cheeks: drag it, tap it and then tap a place, or use the arrow keys with Space (X takes half). All three ask for the same move, and the line under the picture says what came of it. A cheek holds 99 seeds or 12 nuts. Then pick something up and call the owl, which closes the bag while you carry it. When the paws are a slot, nothing can go missing. When the carried food is only a picture, see what the count at the top says.',
    watch: 'A drag of 30 seeds onto 80 moves 19, and 11 stay in the paws. Two taps do the same thing as a drag. When the owl closes the bag in the middle of a move, food in the paws is safe, food that was cut to a picture is lost, and food that was copied to a picture is there twice.',
    params: [],
    init() { const S = { t: 0, mine: false, step: 0, think: 0.6, hand: Knead.hand(), look: [0, 0], cheeks: [0, 1].map(() => ({ r: 0.24, v: 0, wobble: 0 })), shake: NAMES.map(() => 0), pile: [0, 1, 0.95], duck: 0, dark: 0, scare: 0, chew: 0, grip: 0, by: 'tap', cursor: [320, 200], verdict: ['', C.ink] }; reset(S); S.cheeks[0].r = cheekSize(80); return S; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.mine === I.auto) { S.mine = !I.auto; const old = S.screen; reset(S); S.screen = old; S.step = 0; S.think = 0.6; S.hand.down = false; }
      if (S.mine) {
        I.pinned = true; Knead.stepHand(S.hand, dt, false); if (m.clicked) press(S, m.x, m.y); else if (S.drag && !m.down) release(S, m.x, m.y); if (m.inside) S.cursor = [m.x, m.y];
        const go = I.pressed.has('ArrowRight') || I.pressed.has('ArrowDown') ? 1 : I.pressed.has('ArrowLeft') || I.pressed.has('ArrowUp') ? -1 : 0, at = ORDER.indexOf(S.focus);
        if (go) { S.by = 'pad'; S.focus = ORDER[(at + go + ORDER.length) % ORDER.length]; }
        if (!m.clicked && !m.down && !S.owl) { const half = I.pressed.has('KeyX'); if (I.pressed.has('Space') || I.pressed.has('Enter') || half) { S.by = 'pad'; if (S.slots[PAWS].n) place(S, S.focus, 'pad'); else pick(S, S.focus, half ? Math.ceil(S.slots[S.focus].n / 2) : 999, 'pad'); } if (I.pressed.has('KeyO')) act(S, 'owl'); }
      } else { direct(S, dt); S.cursor = [S.hand.x, S.hand.y]; }
      const [cx, cy] = S.cursor; if (S.drag) { S.drag.moved = Math.max(S.drag.moved, Math.hypot(cx - S.drag.x, cy - S.drag.y)); }
      S.over = S.owl ? -1 : S.by !== 'pad' && (!S.mine || m.inside) ? slotAt(S, cx, cy) : -1;
      // what is carried: in the paws, or at the cursor
      const atPaws = [0, 0.98 + S.duck, 0.98], follow = S.hold !== 'slot' || S.drag?.moved > 8, pad = S.by === 'pad' && S.screen, goal = follow && S.point ? (pad ? spotOf(S, S.focus).map((v, k) => v + [0, 0.55, 0.3][k]) : S.point(cx, Math.min(cy, VIEW - 40))) : atPaws; S.pile = S.pile.map((v, k) => toward(v, goal[k], follow && !pad ? 26 : 10, dt));
      S.look = [toward(S.look[0], clamp((cx - W / 2) / 300, -1, 1), 4, dt), toward(S.look[1], clamp((190 - cy) / 260, -1, 0.6), 4, dt)];
      for (const f of S.flies) { const was = f.t; f.t += dt; if (f.t >= 0.42) { S.wait[f.to] = Math.max(0, S.wait[f.to] - f.n); if (f.to === LEFT || f.to === RIGHT) S.chew = 1; } }
      S.flies = S.flies.filter((f) => f.t < 0.42); if (!S.flies.length) S.wait.fill(0);
      for (const f of S.falls) { f.t += dt; f.vy -= 9 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += 0.4 * dt; if (f.y < 0.08) { f.y = 0.08; f.vy *= -0.3; f.vx *= 0.6; } } S.falls = S.falls.filter((f) => f.t < 1.4);
      S.shake = S.shake.map((v) => Math.max(0, v - dt * 3)); S.chew = Math.max(0, S.chew - dt * 1.6);
      S.cheeks.forEach((c, k) => { const q = S.slots[LEFT + k], n = q.n ? Math.max(0, q.n - S.wait[LEFT + k]) * ITEMS[q.item].size : 0, want = cheekSize(n), pull = (want - c.r) * 130 - c.v * 11; c.v += pull * dt; c.r = clamp(c.r + c.v * dt, 0.2, 1.05); c.wobble = clamp(-c.v * 0.09, -0.16, 0.16); });
      if (S.owl) { S.owl += dt; if (S.owl > HIDE) S.owl = 0; }
      const hide = S.owl > 0 && S.owl < HIDE - 0.25; S.dark = toward(S.dark, hide ? 1 : 0, 9, dt); S.scare = toward(S.scare, hide ? 1 : 0, 12, dt); S.duck = toward(S.duck, hide ? -1.75 : 0, hide ? 13 : 7, dt);
    },
    draw(ctx, S, P, w, h, I) {
      render(ctx, S, I); overlay(ctx, S, I);
      U.captions = [{ color: S.hold === 'slot' ? C.good : C.bad, caption: S.hold === 'slot' ? 'What you carry lies in a slot of its own, so closing the bag cannot lose it.' : S.hold === 'cut' ? 'Picked-up food leaves its slot and lives in the picture at the cursor. Close the bag and it is gone.' : 'Picked-up food stays in its slot and the cursor shows a copy. Close the bag and both are kept.' }];
    },
  });
})();
