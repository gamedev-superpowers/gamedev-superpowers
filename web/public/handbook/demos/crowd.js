// needs: glow
// Players optimize the fun out: a small game with six moves, and a crowd that always plays the best plan for it. The
// plan is worked out exactly, backward from the end of the day, so nobody scripts what the crowd does. You change what
// the rules pay for and watch the crowd run, like water, to the next dull trick or to the dragon.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT } = Glow;
  const W = U.W, VIEW = 404, PANEL = 156, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the game the crowd plays
  // A day has 36 steps. Three places: the field with the scarecrow, the glade with the slimes, the dragon.
  const DAY = 36, HEARTS = 4, WEAR = 5, BLOWS = 5, SLIME = 1.4, HOARD = 5, FINE = 8, DEATH = 10, DOWN = 5;
  const WORTH = [1, 0.55, 0.25, 0.1, 0], SKILL = [0.43, 0.55, 0.67];
  const MOVES = ['straw', 'rest', 'sling', 'close', 'strike', 'guard'], USED = 0.025;
  const SIZE = 3 * (HEARTS + 1) * WEAR * BLOWS * 4;
  // A state is [place, hearts, how worn the straw is, blows on the dragon, the dragon breathes in, the dragon is beaten].
  const idOf = ([p, h, w, k, b, s]) => ((((p * (HEARTS + 1) + h) * WEAR + w) * BLOWS + k) * 2 + b) * 2 + s;
  const DAWN = [0, HEARTS, 0, 0, 0, 0];

  // Everything a player can do in a state: the move, how many steps it takes, what it pays, and how it can end.
  function options([p, h, w, k, b, s], rule, hard, miss) {
    const list = [], up = rule.heal ? 1 : 0, rest = (d) => Math.max(0, w - d), after = (loss) => (h - loss <= 0 ? 0 : Math.min(HEARTS, h - loss + up));
    if (p === 0) {
      list.push(['straw', 1, rule.straw ? WORTH[w] : 1, [[1, [0, h, rule.straw ? Math.min(WEAR - 1, w + 1) : 0, 0, 0, s]]]]);
      if (h < HEARTS) list.push(['rest', 2, 0, [[1, [0, h + 1, rest(2), 0, 0, s]]]]);
    } else if (p === 1) {
      list.push(['sling', 2, SLIME, [[1, [1, h, rest(2), 0, 0, s]]]]);
      list.push(['close', 1, SLIME, [[1 - miss, [1, after(0), rest(1), 0, 0, s]], [miss, [1, after(hard), rest(1), 0, 0, s]]]]);
    } else if (!s) {
      const won = k + 1 >= BLOWS, k2 = won ? 0 : k + 1, s2 = won ? 1 : 0, hurt = b ? 1 : miss * 0.5;
      const ends = (share, hp, blows, done) => (b ? [[share, [2, hp, rest(1), blows, 0, done]]] : [[share / 2, [2, hp, rest(1), blows, 1, done]], [share / 2, [2, hp, rest(1), blows, 0, done]]]);
      list.push(['strike', 1, won ? HOARD * (rule.hoard ? 2 : 1) : 0, [...(hurt < 1 ? ends(1 - hurt, after(0), k2, s2) : []), ...ends(hurt, after(b ? hard * 2 : hard), k2, s2)]]);
      list.push(['guard', 1, 0, ends(1, h, k, 0)]);
    }
    for (let to = 0; to < 3; to++) if (to !== p && !(to === 2 && s)) list.push([`walk${to}`, Math.abs(to - p), 0, [[1, [to, h, rest(Math.abs(to - p)), 0, 0, s]]]]);
    return list;
  }

  const STATES = [];
  for (let p = 0; p < 3; p++) for (let h = 1; h <= HEARTS; h++) for (let w = 0; w < WEAR; w++) for (let k = 0; k < (p === 2 ? BLOWS : 1); k++) for (let b = 0; b < (p === 2 ? 2 : 1); b++) for (let s = 0; s < 2; s++) STATES.push([p, h, w, k, b, s]);

  // The best plan for one kind of player, and what a day looks like for someone who follows it.
  function solve(rule, hard, miss) {
    const back = idOf(DAWN), last = DAY + DOWN + 3, table = new Map();
    for (const x of STATES) table.set(idOf(x), { s: x[5], list: options(x, rule, hard, miss).map(([move, d, pay, ends]) => ({ move, d, pay, ends: ends.map(([q, y]) => (y[1] <= 0 ? [q, back + y[5], DOWN, -DEATH] : [q, idOf(y), 0, 0])) })) });
    const value = Array.from({ length: last }, () => new Float64Array(SIZE)), plan = Array.from({ length: DAY }, () => new Int8Array(SIZE));
    if (rule.sunset) for (let t = DAY; t < last; t++) for (const [i, { s }] of table) if (!s) value[t][i] = -FINE;
    for (let t = DAY - 1; t >= 0; t--) for (const [i, { list }] of table) {
      let best = -1e9, pick = 0;
      for (let j = 0; j < list.length; j++) { const c = list[j]; let v = (t + c.d > DAY ? 0 : c.pay) - j * 1e-6; for (const [q, y, lost, fee] of c.ends) v += q * (fee + value[t + c.d + lost][y]); if (v > best) { best = v; pick = j; } }
      value[t][i] = best; plan[t][i] = pick;
    }
    const chance = Array.from({ length: DAY }, () => new Map()), share = Object.fromEntries(MOVES.map((m) => [m, 0])); chance[0].set(back, 1);
    let falls = 0, wins = 0;
    for (let t = 0; t < DAY; t++) for (const [i, q] of chance[t]) {
      const c = table.get(i).list[plan[t][i]]; if (c.move in share) share[c.move] += q * Math.min(c.d, DAY - t) / DAY;
      if (c.move === 'strike' && c.pay) wins += q;
      for (const [r, y, lost] of c.ends) { if (lost) falls += q * r; const then = t + c.d + lost; if (then < DAY) chance[then].set(y, (chance[then].get(y) || 0) + q * r); }
    }
    return { plan, share, falls, wins, coins: value[0][back] };
  }

  // ---------------------------------------------------------------- places
  const SCARE = [-4.35, 1.35], CAMP = [-1.35, -3.7], GLADE = [2.35, 2.75], LAIR = [4.6, -1.9], CROWD = 54;
  const JELLY = Array.from({ length: 7 }, (_, k) => { const a = k * 2.4, r = 0.35 + 0.42 * Math.sqrt(k) ; return [GLADE[0] + Math.cos(a) * r * 1.5, GLADE[1] + Math.sin(a) * r]; });
  function slot(i, move) {
    const q = (i * 29) % CROWD;
    if (move === 'straw') { const ring = q < 11 ? 0 : q < 29 ? 1 : 2, n = [11, 18, 25][ring], a = (q - [0, 11, 29][ring]) / n * TAU + ring * 0.2, r = [1.0, 1.65, 2.3][ring]; return [SCARE[0] + Math.cos(a) * r, SCARE[1] + Math.sin(a) * r * 0.92, SCARE]; }
    if (move === 'rest' || move === 'sleep') { const a = q / CROWD * TAU * 5, r = 0.95 + (q % 3) * 0.42; return [CAMP[0] + Math.cos(a) * r, CAMP[1] + Math.sin(a) * r * 0.8, CAMP]; }
    if (move === 'sling') { const row = q % 3, a = lerp(2.0, 4.3, Math.floor(q / 3) / (CROWD / 3 - 1)) + row * 0.05, r = 3.0 + row * 0.62; return [GLADE[0] + Math.cos(a) * r, GLADE[1] + Math.sin(a) * r * 0.86, GLADE]; }
    if (move === 'close') { const b = JELLY[q % 7], a = Math.floor(q / 7) * 0.8 + q * 2.1; return [b[0] + Math.cos(a) * 0.62, b[1] + Math.sin(a) * 0.56, b]; }
    const row = q % 3, a = lerp(1.25, 3.75, Math.floor(q / 3) / (CROWD / 3 - 1)) + row * 0.09, r = 2.15 + row * 0.55; return [LAIR[0] - 0.5 + Math.cos(a) * r * 1.15, LAIR[1] + 0.3 + Math.sin(a) * r, [LAIR[0] - 1.2, LAIR[1] + 0.6]];
  }

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ straw: '#f2c14e', straw2: '#d99a2b', cloth: '#d9583b', cloth2: '#3f78b5', wood: '#8a5a34', wood2: '#6a4226', stone: '#a3a8b0', stone2: '#7f858f', leaf: '#4fa04a', leaf2: '#7cbf4c', leaf3: '#2f7f55', trunk: '#75502f', steel: '#e6edf4', steel2: '#a9b6c6', skin: '#ffd3a8', ink: '#20161a', white: '#ffffff', boot: '#5a3b2a', red: '#d8432f', red2: '#b32a2a', belly: '#ffd58a', horn: '#fff0cf', wing: '#ff8a3c', gold: '#ffc52e', gold2: '#e89a12', roof: '#c9543c', wall: '#f4e3c1', jelly: '#5fe08a', jelly2: '#36b56c', tent: '#f0ead8', tent2: '#5a9bd8' }).map(([k, v]) => [k, light(v)]));
  const disc = (s, at, u, v, a, b, tint, n = 12, glow = 0) => s.face(Array.from({ length: n }, (_, k) => { const q = k / n * TAU; return at.map((c, j) => c + u[j] * Math.cos(q) * a + v[j] * Math.sin(q) * b); }), tint, glow);
  function spike(s, x, y, z, tall, wide, tint, lean = -0.3) { const was = s.middle; s.middle = [x, y + tall * 0.3, z]; const tip = [x + lean * tall, y + tall, z], base = [[x - wide, y, z], [x, y, z + wide * 0.45], [x + wide, y, z], [x, y, z - wide * 0.45]]; base.forEach((p, k) => s.face([p, base[(k + 1) % 4], tip], tint)); s.middle = was; }

  function knight() {
    const dyed = new Glow.Solid(), plain = new Glow.Solid(), sword = new Glow.Solid(), shield = new Glow.Solid(), white = TINT.white;
    dyed.turned([[0.10, 0.10], [0.235, 0.12], [0.225, 0.26], [0.15, 0.46]], 12, white); dyed.box(-0.05, 0.99, 0, 0.26, 0.11, 0.05, white, { bevel: 0.02 });
    for (const z of [0.1, -0.1]) plain.box(0.03, 0.06, z, 0.19, 0.12, 0.12, TINT.boot, { bevel: 0.03 });
    plain.turned([[0.225, 0.225], [0.245, 0.23], [0.24, 0.275], [0.215, 0.28]], 12, TINT.boot);
    plain.turned([[0, 0.42], [0.15, 0.45], [0.215, 0.55], [0.22, 0.66]], 14, TINT.skin); plain.turned([[0.225, 0.64], [0.25, 0.65], [0.245, 0.72], [0.20, 0.84], [0.10, 0.93], [0, 0.95]], 14, [TINT.steel2, TINT.steel, TINT.steel, TINT.steel, TINT.steel]);
    for (const z of [0.085, -0.085]) { plain.middle = [-1, 0.56, 0]; disc(plain, [0.215, 0.57, z], [0, 0, 1], [0, 1, 0], 0.03, 0.05, TINT.ink, 8); plain.middle = [0, 0, 0]; }
    sword.box(0.02, 0, 0, 0.11, 0.11, 0.11, TINT.skin, { bevel: 0.035 }).box(0.08, 0, 0, 0.05, 0.05, 0.22, TINT.gold2, { bevel: 0.01 }).box(0.35, 0, 0, 0.50, 0.035, 0.085, TINT.steel, { bevel: 0.012, glow: 0.12 });
    shield.move(0, 0, 0, 0); shield.middle = [-1, 0, 0]; disc(shield, [0.03, 0, 0], [0, 0, 1], [0, 1, 0], 0.19, 0.21, white, 12); shield.middle = [1, 0, 0]; disc(shield, [-0.02, 0, 0], [0, 0, 1], [0, 1, 0], 0.20, 0.22, TINT.steel2, 12); shield.middle = [0, 0, 0]; shield.turned([[0, 0]], 3, white); shield.box(0.035, 0, 0, 0.03, 0.07, 0.07, TINT.gold, { bevel: 0.01 });
    return [dyed, plain, sword, shield].map((s) => s.build());
  }
  function scarecrow() {
    const s = new Glow.Solid();
    s.box(0, 0.95, 0, 0.13, 1.9, 0.13, TINT.wood2).box(0, 1.5, 0, 0.10, 0.10, 1.9, TINT.wood2);
    s.turned([[0.30, 0.62], [0.36, 0.72], [0.33, 1.25], [0.24, 1.62]], 10, TINT.cloth2, { smooth: false }).box(0.33, 1.05, 0.05, 0.05, 0.22, 0.22, TINT.cloth, { bevel: 0.01 });
    for (const z of [1, -1]) { s.box(0, 1.5, z * 0.52, 0.24, 0.24, 0.5, TINT.cloth2, { bevel: 0.05 }); for (let k = 0; k < 7; k++) s.box((k % 3 - 1) * 0.06, 1.5 + (k % 2 - 0.5) * 0.1, z * (0.86 + (k % 3) * 0.04), 0.035, 0.035, 0.28, k % 2 ? TINT.straw : TINT.straw2, { bevel: 0.005 }); }
    for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; s.box(Math.cos(a) * 0.29, 0.52, Math.sin(a) * 0.29, 0.05, 0.3, 0.05, k % 2 ? TINT.straw : TINT.straw2, { bevel: 0.005 }); }
    s.turned([[0, 1.62], [0.20, 1.66], [0.29, 1.83], [0.27, 2.02], [0.12, 2.12]], 12, TINT.straw);
    s.turned([[0.50, 2.03], [0.50, 2.07], [0.27, 2.12], [0.22, 2.38], [0, 2.46]], 12, [TINT.wood2, TINT.wood, TINT.cloth, TINT.wood], { smooth: false });
    s.middle = [-1, 1.85, 0]; for (const z of [0.11, -0.11]) { s.face([[0.30, 1.93, z - 0.05], [0.30, 1.95, z - 0.03], [0.30, 1.85, z + 0.05], [0.30, 1.83, z + 0.03]], TINT.ink); s.face([[0.301, 1.93, z + 0.05], [0.301, 1.95, z + 0.03], [0.301, 1.85, z - 0.05], [0.301, 1.83, z - 0.03]], TINT.ink); }
    s.face([[0.29, 1.77, -0.11], [0.30, 1.74, 0], [0.29, 1.77, 0.11], [0.30, 1.71, 0]], TINT.ink); s.middle = [0, 0, 0];
    return s.build();
  }
  function dragonParts() {
    const back = (a) => (a > 0.55 ? TINT.red2 : a > -0.5 ? TINT.red : TINT.belly), body = new Glow.Solid();
    body.tube([[-1.7, 0.95, 0, 0.36, 0.36], [-1.2, 1.0, 0, 0.72, 0.72], [-0.4, 1.02, 0, 0.94, 0.98], [0.45, 1.12, 0, 0.92, 0.92], [1.05, 1.32, 0, 0.72, 0.66], [1.45, 1.55, 0, 0.46, 0.42]], 10, back);
    [[-1.3, 1.62, 0.34], [-0.75, 1.88, 0.42], [-0.15, 1.98, 0.46], [0.45, 2.0, 0.42], [1.0, 2.0, 0.34]].forEach(([x, y, h]) => spike(body, x, y - 0.05, 0, h, 0.2, TINT.horn));
    for (const z of [1, -1]) for (const [x, big] of [[-0.95, 1.12], [0.8, 0.92]]) {
      body.tube([[x - 0.38 * big, 0.72, z * 0.86, 0.15, 0.12], [x - 0.12, 0.74, z * 0.92, 0.48 * big, 0.27], [x + 0.2, 0.6, z * 0.95, 0.42 * big, 0.26], [x + 0.42 * big, 0.42, z * 0.95, 0.14, 0.12]], 8, () => TINT.red);
      body.box(x + 0.28, 0.15, z * 0.98, 0.62, 0.3, 0.42, TINT.red2, { bevel: 0.09 }); for (const c of [-0.13, 0, 0.13]) body.box(x + 0.64, 0.08, z * 0.98 + c, 0.16, 0.1, 0.08, TINT.horn, { bevel: 0.03 });
    }
    const link = new Glow.Solid(); link.tube([[-0.62, 0, 0, 0.62, 0.62], [-0.2, 0, 0, 1, 1], [0.35, 0, 0, 0.98, 0.98], [0.72, 0, 0, 0.7, 0.7]], 9, back); spike(link, -0.05, 0.86, 0, 0.75, 0.38, TINT.horn);
    const head = new Glow.Solid();
    head.tube([[-0.38, 0.05, 0, 0.26, 0.26], [-0.1, 0.12, 0, 0.42, 0.44], [0.25, 0.10, 0, 0.36, 0.42], [0.62, 0.02, 0, 0.23, 0.32], [1.0, 0.0, 0, 0.20, 0.28], [1.14, -0.02, 0, 0.09, 0.16]], 10, (a) => (a > 0.6 ? TINT.red2 : TINT.red));
    for (const z of [1, -1]) {
      head.tube([[-0.15, 0.42, z * 0.24, 0.11, 0.11], [-0.5, 0.62, z * 0.34, 0.09, 0.09], [-0.85, 0.74, z * 0.36, 0.05, 0.05], [-1.12, 0.92, z * 0.34, 0.01, 0.01]], 6, () => TINT.horn);
      head.box(0.18, 0.42, z * 0.24, 0.36, 0.12, 0.22, TINT.red2, { bevel: 0.04 }); head.box(1.02, 0.17, z * 0.13, 0.12, 0.09, 0.1, TINT.red2, { bevel: 0.03 });
      for (let k = 0; k < 4; k++) head.box(0.55 + k * 0.15, -0.19, z * (0.27 - k * 0.015), 0.05, 0.12, 0.05, TINT.white, { bevel: 0.012 });
      head.box(-0.28, 0.0, z * 0.5, 0.34, 0.05, 0.3, TINT.wing, { bevel: 0.02 });
    }
    const eyes = new Glow.Solid(), lids = new Glow.Solid();
    for (const z of [1, -1]) { eyes.middle = [0, 0.2, 0]; disc(eyes, [0.27, 0.27, z * 0.425], [0.94, 0, -0.33 * z], [0, 1, 0], 0.15, 0.12, light('#ffe14a'), 12, 1.2); disc(eyes, [0.29, 0.27, z * 0.435], [0.94, 0, -0.33 * z], [0, 1, 0], 0.045, 0.11, TINT.ink, 8); lids.box(0.27, 0.28, z * 0.42, 0.40, 0.30, 0.14, TINT.red2, { bevel: 0.05 }).box(0.29, 0.20, z * 0.485, 0.30, 0.03, 0.03, TINT.ink, { bevel: 0.005 }); }
    const jaw = new Glow.Solid(); jaw.tube([[-0.1, -0.02, 0, 0.08, 0.26], [0.35, -0.06, 0, 0.12, 0.32], [0.8, -0.04, 0, 0.09, 0.25], [1.0, 0, 0, 0.03, 0.12]], 8, (a) => (a > 0.4 ? TINT.red2 : TINT.belly)); for (const z of [1, -1]) for (let k = 0; k < 3; k++) jaw.box(0.5 + k * 0.17, 0.08, z * (0.23 - k * 0.03), 0.045, 0.1, 0.045, TINT.white, { bevel: 0.012 });
    const wing = new Glow.Solid(), root = [0, 0, 0], wrist = [0.35, 1.25, 0.95], tips = [[-0.25, 1.5, 2.5], [-1.15, 0.75, 2.35], [-1.75, 0.15, 1.75], [-1.5, -0.1, 0.55]];
    const bone = (a, b, r) => { const n = a.map((v, k) => b[k] - v), side = [n[2], 0, -n[0]], l = Math.hypot(...side) || 1; for (const [u, v] of [[side.map((q) => q / l * r), [0, r, 0]], [[0, r, 0], side.map((q) => -q / l * r)], [side.map((q) => -q / l * r), [0, -r, 0]], [[0, -r, 0], side.map((q) => q / l * r)]]) { wing.middle = a.map((q, k) => (q + b[k]) / 2); wing.face([a.map((q, k) => q + u[k]), a.map((q, k) => q + v[k]), b.map((q, k) => q + v[k] * 0.4), b.map((q, k) => q + u[k] * 0.4)], TINT.red2); } };
    bone(root, wrist, 0.13); tips.forEach((p) => bone(wrist, p, 0.075));
    const skin = [...tips]; for (let k = 0; k < skin.length; k++) { const a = skin[k], b = skin[k + 1] || root, dip = a.map((v, j) => lerp((v + b[j]) / 2, wrist[j], 0.16)); for (const side of [1, -1]) { wing.middle = [0, side * 50, -side * 50]; wing.face([wrist, a, dip], TINT.wing, 0.06); wing.face([wrist, dip, b], TINT.wing, 0.06); } }
    wing.middle = [0, 0, 0];
    return { body, link, head, eyes, lids, jaw, wing };
  }
  function slime() { const s = new Glow.Solid(); s.turned([[0.30, 0], [0.40, 0.06], [0.42, 0.18], [0.35, 0.36], [0.20, 0.49], [0, 0.54]], 18, [TINT.jelly2, TINT.jelly, TINT.jelly, TINT.jelly, TINT.jelly]); s.middle = [0, 0, -1]; for (const x of [0.12, -0.12]) { disc(s, [x, 0.27, 0.40], [1, 0, 0], [0, 0.95, -0.3], 0.045, 0.07, TINT.ink, 10); disc(s, [x + 0.012, 0.295, 0.405], [1, 0, 0], [0, 0.95, -0.3], 0.017, 0.02, TINT.white, 6, 0.8); } disc(s, [0, 0.17, 0.42], [1, 0, 0], [0, 1, -0.1], 0.05, 0.02, TINT.ink, 8); s.middle = [0, 0, 0]; return s.build(); }
  function pile() { const s = new Glow.Solid(), random = U.rng(5); s.turned([[1.9, 0], [1.5, 0.22], [0.9, 0.52], [0.3, 0.72], [0, 0.76]], 22, TINT.gold2, { smooth: false, wobble: (k, i) => 1 + (U.hash(k, i, 7) - 0.5) * 0.16 }); for (let k = 0; k < 190; k++) { const a = random() * TAU, r = Math.sqrt(random()) * 1.75, y = 0.78 * (1 - r / 1.95) ** 0.85, u = [Math.cos(a * 7), (random() - 0.5) * 0.7, Math.sin(a * 7)], v = [-u[2], (random() - 0.5) * 0.5, u[0]]; s.middle = [Math.cos(a) * r, y - 1, Math.sin(a) * r]; disc(s, [Math.cos(a) * r, y + 0.05, Math.sin(a) * r], u, v, 0.115, 0.115, random() < 0.7 ? TINT.gold : TINT.gold2, 9, 0.18); } s.middle = [0, 0, 0]; return s.build(); }
  function scenery() {
    const s = new Glow.Solid();
    // the camp
    for (const [x, z, turn, tint] of [[-3.1, -4.7, 0.5, TINT.tent2], [-0.2, -5.4, -0.3, TINT.roof], [-1.7, -5.7, 0.1, TINT.tent]]) { s.move(x, 0, z, turn); s.middle = [0, 0.4, 0]; const a = [[-0.7, 0, 0.7], [-0.7, 0, -0.7], [-0.6, 1.1, 0]], b = a.map(([p, q, r]) => [-p, q, r]); s.face([a[0], b[0], b[2], a[2]], tint).face([a[1], b[1], b[2], a[2]], tint).face(a, TINT.tent).face(b, TINT.tent); s.middle = [0, 0, 0]; }
    s.move(CAMP[0], 0, CAMP[1]); for (let k = 0; k < 9; k++) { const a = k / 9 * TAU; s.box(Math.cos(a) * 0.36, 0.06, Math.sin(a) * 0.36, 0.2, 0.16, 0.18, TINT.stone2, { bevel: 0.05 }); } for (let k = 0; k < 4; k++) { s.move(CAMP[0], 0, CAMP[1], k * 0.8); s.box(0, 0.12, 0, 0.5, 0.1, 0.1, TINT.wood2, { bevel: 0.02 }); }
    // a fence round the field
    for (let k = 0; k < 15; k++) { const a = 2.15 + k / 14 * 2.7, x = SCARE[0] + Math.cos(a) * 3.0, z = SCARE[1] + Math.sin(a) * 2.9; s.move(x, 0, z, -a); s.box(0, 0.3, 0, 0.12, 0.62, 0.12, TINT.wood, { bevel: 0.02 }); if (k < 14) for (const y of [0.24, 0.45]) s.box(-0.02, y, 0.0, 0.05, 0.09, 0.68, TINT.wood, { bevel: 0.015 }); }
    // rocks round the lair
    s.move(); for (const [x, z, r] of [[7.6, -3.0, 0.9], [6.9, -4.4, 1.3], [5.2, -5.0, 1.0], [7.9, -1.2, 0.7], [3.6, -4.9, 0.6], [7.4, 0.5, 0.45], [2.7, -4.1, 0.35], [-0.55, 1.2, 0.3], [4.3, 3.9, 0.4]]) { const n = 7; s.turned([[r * 1.05, -0.1], [r, r * 0.5], [r * 0.7, r * 1.05], [0, r * 1.25]], n, r > 0.6 ? TINT.stone2 : TINT.stone, { x, z, smooth: false, wobble: (k, i) => 0.8 + 0.4 * U.hash(k, i, x * 10) }); }
    // a windmill and houses far away
    const house = (x, y, z, w, turn) => { s.move(x, y, z, turn); s.box(0, w * 0.4, 0, w, w * 0.8, w * 0.8, TINT.wall, { bevel: 0.02 }); s.middle = [0, w * 0.9, 0]; const e = w * 0.6, f = w * 0.5, h = w * 0.8; s.face([[-e, h, f], [e, h, f], [e, w * 1.35, 0], [-e, w * 1.35, 0]], TINT.roof).face([[-e, h, -f], [e, h, -f], [e, w * 1.35, 0], [-e, w * 1.35, 0]], TINT.roof).face([[e, h, f], [e, h, -f], [e, w * 1.35, 0]], TINT.wall).face([[-e, h, f], [-e, h, -f], [-e, w * 1.35, 0]], TINT.wall); s.middle = [0, 0, 0]; };
    house(-9.6, 1.0, -13, 1.7, 0.4); house(-6.9, 0.75, -14, 1.5, -0.3); house(-8.2, 1.2, -16, 1.8, 0.1); s.move(-5.0, 0.6, -13.5); s.turned([[0.95, 0], [0.62, 2.9], [0.0, 3.6]], 10, [TINT.wall, TINT.roof], { smooth: false });
    return s.build();
  }
  function tree(kind) { const s = new Glow.Solid(); s.turned([[0.16, -0.3], [0.1, 0.9]], 7, TINT.trunk, { smooth: false }); if (kind) for (let k = 0; k < 3; k++) s.turned([[0, 0.55 + k * 0.5], [0.78 - k * 0.2, 0.55 + k * 0.5], [0, 1.45 + k * 0.52]], 8, [TINT.leaf3, k === 1 ? TINT.leaf : TINT.leaf3], { smooth: false }); else for (const [x, y, z, r] of [[0, 1.35, 0, 0.72], [0.45, 1.05, 0.2, 0.46], [-0.42, 1.1, -0.1, 0.5]]) { const rings = Array.from({ length: 6 }, (_, k) => { const a = -Math.PI / 2 + k / 5 * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r * 0.9]; }); s.turned(rings, 9, [TINT.leaf3, TINT.leaf, TINT.leaf, TINT.leaf2, TINT.leaf2], { x, z, smooth: false, wobble: (k, i) => 0.92 + 0.16 * U.hash(k, i, 3) }); } return s.build(); }
  function sign() { const s = new Glow.Solid(); s.box(0, 0.55, 0, 0.1, 1.1, 0.1, TINT.wood2).box(0, 1.15, 0.05, 1.05, 0.62, 0.08, TINT.wood, { bevel: 0.02 }); s.box(0, 1.24, 0.11, 0.10, 0.26, 0.03, TINT.white, { bevel: 0.005 }).box(0, 0.99, 0.11, 0.10, 0.09, 0.03, TINT.white, { bevel: 0.005 }); for (const x of [-0.3, 0.3]) s.box(x, 1.24, 0.11, 0.10, 0.26, 0.03, TINT.white, { bevel: 0.005 }).box(x, 0.99, 0.11, 0.10, 0.09, 0.03, TINT.white, { bevel: 0.005 }); return s.build(); }

  const hill = (x, z) => { const far = ease((-z - 6.2) / 9), side = ease((Math.abs(x) - 8.5) / 6) * ease((4 - z) / 8); return Math.max(far, side * 0.6) * (0.35 + 1.1 * U.noise1(x * 0.16 + 40, 3) + 0.5 * U.noise1(x * 0.37 + z * 0.2, 8)) * (1 + far * Math.max(0, -z - 12) * 0.05); };
  const GRASS = `float mow = noise2(vSpot.xz * 0.55), fine = noise2(vSpot.xz * 7.0); vec3 grass = mix(vec3(0.115, 0.31, 0.045), vec3(0.26, 0.46, 0.07), smoothstep(0.25, 0.8, mow * 0.75 + fine * 0.25));
    float bare = smoothstep(2.9, 0.7, length((vSpot.xz - vec2(${SCARE})) * vec2(1.0, 1.05)) + fine * 0.6) + smoothstep(1.7, 0.7, length(vSpot.xz - vec2(${CAMP})) + fine * 0.5) + smoothstep(3.6, 1.6, length(vSpot.xz - vec2(${LAIR})) + fine * 0.7);
    vec2 a = vec2(-2.4, -0.6), b = vec2(3.0, 0.2), p = vSpot.xz - a; float along = clamp(dot(p, b - a) / dot(b - a, b - a), 0.0, 1.0); bare = max(bare, smoothstep(0.75, 0.3, length(p - (b - a) * along) + 0.35 * noise2(vSpot.xz * 1.3)) * 0.8);
    diffuseColor.rgb = mix(grass, mix(vec3(0.36, 0.23, 0.11), vec3(0.50, 0.35, 0.18), fine), clamp(bare, 0.0, 1.0) * 0.85);`;
  const SKY = `uniform float uTime, uDusk;
    void main() {
      vec2 p = vec2(vAt.x * ${(W / VIEW).toFixed(3)}, vAt.y); float up = smoothstep(0.66, 1.0, vAt.y);
      vec3 day = mix(vec3(0.62, 0.86, 1.0), vec3(0.13, 0.42, 0.86), up), dusk = mix(vec3(1.5, 0.62, 0.26), vec3(0.22, 0.20, 0.55), up), c = mix(day, dusk, uDusk);
      vec2 sun = mix(vec2(0.30, 0.965), vec2(0.62, 0.83), uDusk) * vec2(${(W / VIEW).toFixed(3)}, 1.0); float d = length(p - sun);
      c += mix(vec3(1.0, 0.9, 0.6), vec3(1.6, 0.6, 0.2), uDusk) * exp(-d * 9.0) * 0.8 + mix(vec3(6.0, 5.4, 4.0), vec3(6.0, 2.6, 0.9), uDusk) * smoothstep(0.050, 0.044, d);
      vec2 q = vec2(p.x * 2.3 - uTime * 0.012, p.y * 7.5); float puff = fbm(q) * 0.65 + fbm(q * 2.1 + 7.0) * 0.35, cloud = smoothstep(0.50, 0.60, puff);
      c = mix(c, mix(vec3(1.05), vec3(1.5, 0.80, 0.62), uDusk) * (0.80 + 0.35 * smoothstep(0.5, 0.75, puff)), cloud * 0.85);
      gl_FragColor = vec4(c, 1.0);
    }`;

  // ---------------------------------------------------------------- stage
  const LENS = 33, EYE = [0, 6.3, 14.4], LOOK = [0, 1.55, 0];
  const basis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), [, fy, fz] = f.map((v) => v / len); return { fy, fz, zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  const project = (x, y, z) => { const dy = y - EYE[1], dz = z - EYE[2], depth = dy * basis.fy + dz * basis.fz, up = -dy * basis.fz + dz * basis.fy, k = basis.zoom * VIEW / 2 / depth; return [W / 2 + (x - EYE[0]) * k, VIEW / 2 - up * k]; };
  const CLOTH = ['#ff6b5b', '#5fb2ff', '#ffd166', '#8f7bff', '#ff9ad5', '#4fd1b5', '#ff9f45'].map((c) => light(c));

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return pow(c, vec3(1.16)) * (1.0 - dot(q, q) * 0.35); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 90); camera.position.set(...EYE); camera.lookAt(...LOOK);
    const time = { value: 0 }, dusk = { value: 0 }, sky = new T.HemisphereLight(0xbfe3ff, 0x7a9a48, 1.5), sun = new T.DirectionalLight(0xfff1d0, 3.4), fire = new T.PointLight(0xff7a2a, 0, 9, 1.5);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 2, far: 36 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
    scene.fog = new T.Fog(0xa8d8f4, 18, 46); scene.add(Glow.cover(SKY, { uTime: time, uDusk: dusk }), sky, sun, fire);
    const rim = [0.10, 0.12, 0.14], solid = (geometry, options = {}, cast = true) => { const mesh = new T.Mesh(geometry.build ? geometry.build() : geometry, Glow.clay({ grain: 0.12, scale: 4, rim, ...options })); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };
    const many = (geometry, n, options = {}, cast = true) => { const mesh = new T.InstancedMesh(geometry, Glow.clay({ grain: 0.08, scale: 4, rim, ...options }), n); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };

    const land = new T.PlaneGeometry(64, 46, 110, 76); land.rotateX(-Math.PI / 2); land.translate(0, 0, -12); { const p = land.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, hill(p.getX(k), p.getZ(k)) - 0.01); land.computeVertexNormals(); land.setAttribute('color', new T.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); land.setAttribute('glow', new T.BufferAttribute(new Float32Array(p.count), 1)); }
    scene.add(solid(land, { color: GRASS, grain: 0.1, rim: [0, 0, 0] }, false), solid(scenery()));
    const m = new T.Matrix4(), q = new T.Quaternion(), at = new T.Vector3(), size = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
    // grass that bends in the wind, and flowers
    const blade = new Glow.Solid(); for (let k = 0; k < 4; k++) { const a = k * 1.7, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05; blade.middle = [0, 0, -9]; blade.face([[x - 0.025, 0, z], [x + 0.025, 0, z], [x * 2.6, 0.24 + (k % 2) * 0.09, z * 2]], k % 2 ? light('#7fc043') : light('#4f9a33')); }
    const lawn = many(blade.build(), 1500, { grain: 0.3, rim: [0, 0, 0], vertex: 'transformed.x += sin(uTime * 1.9 + instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 0.6) * 0.22 * position.y;', uniforms: { uTime: time } }, false), petal = new Glow.Solid(); petal.middle = [0, -1, 0]; disc(petal, [0, 0.2, 0], [1, 0, 0], [0, 0.45, -0.9], 0.07, 0.07, TINT.white, 6); disc(petal, [0, 0.21, 0.005], [1, 0, 0], [0, 0.45, -0.9], 0.028, 0.028, TINT.gold, 6);
    const flowers = many(petal.build(), 150, { grain: 0 }, false), random = U.rng(3);
    const free = (x, z) => Math.hypot(x - SCARE[0], z - SCARE[1]) > 2.6 && Math.hypot(x - LAIR[0], z - LAIR[1]) > 2.9 && Math.hypot(x - CAMP[0], z - CAMP[1]) > 1.3;
    for (const [mesh, n] of [[lawn, 1500], [flowers, 150]]) for (let k = 0; k < n; k++) { let x, z; do { x = (random() - 0.5) * 20; z = 6 - random() * 13; } while (!free(x, z)); const g = mesh === lawn ? 0.7 + random() * 0.9 : 0.8 + random() * 0.5; mesh.setMatrixAt(k, m.compose(at.set(x, hill(x, z), z), q.setFromAxisAngle(Y, mesh === lawn ? (random() - 0.5) : 0), size.setScalar(g))); if (mesh === flowers) mesh.setColorAt(k, new T.Color(...light(['#ffffff', '#ffd1e8', '#ffe07a', '#c9b8ff'][k % 4]))); }
    scene.add(lawn, flowers);
    for (const kind of [0, 1]) { const wood = many(tree(kind), 60, { grain: 0.2 }); for (let k = 0; k < 60; k++) { let x, z; do { x = (random() - 0.5) * 46; z = -11 - random() * 19; if (k < 6) { x = (k % 2 ? 1 : -1) * (8.6 + random() * 1.4); z = -7 + k * 1.1; } } while (Math.abs(x + 7) < 4.5 && z > -18 && z < -9); const g = 0.75 + random() * 0.55; wood.setMatrixAt(k, m.compose(at.set(x, hill(x, z), z), q.setFromAxisAngle(Y, random() * 6), size.set(g, g * (0.9 + random() * 0.4), g))); } scene.add(wood); }
    const sails = new Glow.Solid(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4, c = Math.cos(a), s2 = Math.sin(a); sails.middle = [0, 0, -5]; sails.face([[c * 0.2 - s2 * 0.05, s2 * 0.2 + c * 0.05, 0], [c * 2 - s2 * 0.05, s2 * 2 + c * 0.05, 0], [c * 2 - s2 * 0.5, s2 * 2 + c * 0.5, 0], [c * 0.3 - s2 * 0.4, s2 * 0.3 + c * 0.4, 0]], TINT.tent); } const mill = solid(sails, {}, false); mill.position.set(-5.0, 3.6, -12.7); scene.add(mill);

    const straw = solid(scarecrow(), { grain: 0.2 }); straw.position.set(SCARE[0], 0, SCARE[1]); straw.rotation.y = -1.25; scene.add(straw);
    const post = solid(sign()); post.position.set(-6.75, 0, -1.5); post.rotation.y = 0.25; scene.add(post);
    const jelly = many(slime(), JELLY.length, { rough: 0.18, grain: 0, rim: [0.25, 0.75, 0.42] }); scene.add(jelly);
    const [dyed, plain, sword, shield] = knight().map((g, k) => many(g, CROWD, { grain: 0.03, rough: k ? 0.55 : 0.8, rim: [0.16, 0.17, 0.18] })); for (let i = 0; i < CROWD; i++) for (const mesh of [dyed, shield]) mesh.setColorAt(i, new T.Color(...CLOTH[(i * 5) % CLOTH.length])); scene.add(dyed, plain, sword, shield);

    const parts = dragonParts(), hide = { rough: 0.6, grain: 0.16, scale: 5, rim: [0.30, 0.13, 0.05] }, dragon = new T.Group(), trunk = solid(parts.body, hide), link = many(parts.link.build(), 18, hide), head = new T.Group(), jaw = solid(parts.jaw, hide), lids = solid(parts.lids, hide), wings = [1, -1].map((side) => { const g = new T.Group(), mesh = solid(parts.wing, hide); mesh.scale.z = side; mesh.material.side = T.DoubleSide; g.add(mesh); g.position.set(0.55, 1.65, side * 0.42); dragon.add(g); return g; });
    head.add(solid(parts.head, hide), solid(parts.eyes, { grain: 0, shine: 1.2 }), lids, jaw); jaw.position.set(0.1, -0.2, 0); dragon.add(trunk, link, head); dragon.position.set(LAIR[0] + 0.3, 0.18, LAIR[1] - 0.2); dragon.rotation.y = -2.55; scene.add(dragon);
    const gold = solid(pile(), { rough: 0.28, metal: 0.35, grain: 0.1, rim: [0.5, 0.3, 0.05] }); gold.position.set(LAIR[0] + 0.9, 0, LAIR[1] + 1.5); scene.add(gold);
    const dots = Glow.sprites(1100); scene.add(dots);
    return (stage = { view, scene, camera, time, dusk, sky, sun, fire, mill, straw, post, jelly, dyed, plain, sword, shield, dragon, trunk, link, head, jaw, lids, wings, gold, dots });
  }

  // ---------------------------------------------------------------- the picture
  const m4 = T && new T.Matrix4(), root = T && new T.Matrix4(), hold = T && new T.Matrix4(), quat = T && new T.Quaternion(), quat2 = T && new T.Quaternion(), va = T && new T.Vector3(), vb = T && new T.Vector3(), AY = T && new T.Vector3(0, 1, 0), AZ = T && new T.Vector3(0, 0, 1), MIX = T && new T.Color(), MIX2 = T && new T.Color();
  const blend = (to, a, b, k) => to.copy(MIX.setHex(a)).lerp(MIX2.setHex(b), k);
  const FIRE = [2.6, 0.75, 0.10], HOT = [3.2, 1.9, 0.55], COIN = [2.2, 1.45, 0.25], CHAFF = light('#ffd257', 1.1), GOO = light('#6df09a', 1.1), STONE = [0.32, 0.32, 0.36], SMOKE = [0.28, 0.27, 0.30];

  // The neck and the tail are chains of the same link, laid along a curve.
  function chain(mesh, from, n, points, fat) {
    const curve = (u) => { const v = 1 - u; return [0, 1, 2].map((k) => v * v * v * points[0][k] + 3 * v * v * u * points[1][k] + 3 * v * u * u * points[2][k] + u * u * u * points[3][k]); };
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, a = curve(u - 0.5 / n), b = curve(Math.min(1, u + 0.5 / n)), size = lerp(fat[0], fat[1], u);
      va.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = va.length() || 1e-3; va.divideScalar(len);
      quat.setFromAxisAngle(AY, Math.atan2(-va.z, va.x)); quat2.setFromAxisAngle(AZ, Math.asin(clamp(va.y, -1, 1))); quat.multiply(quat2);
      mesh.setMatrixAt(from + k, m4.compose(va.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), quat, vb.set(len * 0.95, size, size)));
    }
  }
  function mouthOf(S) { const c = Math.cos(-2.55), s = Math.sin(-2.55), x = S.head.x + 0.9 * Math.cos(S.head.pitch), y = S.head.y - 0.05 + 0.9 * Math.sin(S.head.pitch), z = S.head.z; return [LAIR[0] + 0.3 + c * x + s * z, 0.18 + y, LAIR[1] - 0.2 - s * x + c * z]; }

  function drawDragon(s, S) {
    const t = S.t, a = ease(S.awake), breath = Math.sin(t * (1.3 + a * 1.2)) * 0.5 + 0.5, h = S.head;
    s.trunk.scale.set(1, 1 - 0.14 * (1 - a) + 0.035 * breath, 1 + 0.03 * breath); s.trunk.position.y = -0.16 * (1 - a);
    s.head.position.set(h.x, h.y, h.z); s.head.rotation.set(0, h.turn, h.pitch, 'YZX'); s.jaw.rotation.z = -h.jaw; s.lids.visible = S.awake < 0.35 || (t % 3.7) < 0.12;
    const back = [h.x - Math.cos(h.turn) * 0.35 * Math.cos(h.pitch), h.y - 0.35 * Math.sin(h.pitch), h.z + Math.sin(h.turn) * 0.35];
    chain(s.link, 0, 8, [[1.2, 1.42 - 0.16 * (1 - a), 0], [1.9, lerp(1.0, 2.2, a), 0], [back[0] - lerp(-0.1, 0.9, a), back[1] + lerp(0.1, 0.2, a), back[2] - lerp(0.8, 0, a)], back], [0.52, 0.27]);
    const sway = Math.sin(t * (0.6 + 2 * a)) * (0.12 + 0.55 * a); chain(s.link, 8, 10, [[-1.4, 0.92, 0], [-2.6, 0.5, 0.1], [-3.0, 0.24, 1.0 + sway], [-1.9, 0.3 + a * 0.5, 2.2 + sway * 1.6]], [0.46, 0.09]);
    s.link.instanceMatrix.needsUpdate = true;
    const flap = a * (0.42 + 0.34 * Math.sin(t * 5.2)); s.wings.forEach((w, k) => { const side = k ? -1 : 1; w.rotation.set(side * lerp(0.75, 0.05 - flap, a), side * lerp(-0.42, 0, a), 0, 'YXZ'); w.scale.setScalar(lerp(0.62, 1, a)); });
    if (a < 0.6) for (let k = 0; k < 3; k++) { const age = (t * 0.33 + k / 3) % 1, [x, y, z] = mouthOf(S); s.dots.put(x - age * 0.3, y + 0.2 + age * 1.3, z + 0.1, 0.10 + age * 0.22, SMOKE, (1 - age) * age * 2.2 * (1 - a), DOT.puff, { solid: 0.7, turn: k }); }
  }

  function render(ctx, S) {
    const s = open();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { dots } = s, t = S.t, k = ease(S.dusk);
    dots.begin(); s.time.value = t; s.dusk.value = k; s.mill.rotation.z = t * 0.5;
    s.sun.position.set(lerp(-7, 9, k), lerp(15, 7.5, k), lerp(9, 3, k)); s.sun.intensity = lerp(3.4, 3.1, k); blend(s.sun.color, 0xfff1d0, 0xff9a4a, k); s.sky.intensity = lerp(1.5, 1.1, k); blend(s.sky.color, 0xbfe3ff, 0xa79ae0, k); blend(s.scene.fog.color, 0xa8d8f4, 0xe89a72, k);
    s.straw.rotation.x = Math.sin(t * 31) * S.shake; s.straw.rotation.z = Math.cos(t * 27) * S.shake; s.straw.scale.setScalar(1 - 0.12 * ease(S.on.straw));
    s.post.scale.setScalar(Math.max(0.001, ease(S.on.sign))); s.gold.scale.set(lerp(0.62, 1, ease(S.on.hoard)), lerp(0.55, 1.35, ease(S.on.hoard)), lerp(0.62, 1, ease(S.on.hoard)));
    JELLY.forEach(([x, z], i) => { const hop = Math.abs(Math.sin(t * 2.2 + i * 1.9)), hit = S.jelly[i], sy = (0.86 + hop * 0.2) * (1 - hit * 0.6); s.jelly.setMatrixAt(i, m4.compose(va.set(x, hop * 0.16 * (1 - hit), z), quat.setFromAxisAngle(AY, -0.3 + Math.sin(t * 0.7 + i) * 0.5), vb.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy)).multiplyScalar(1.12))); }); s.jelly.instanceMatrix.needsUpdate = true;

    // the crowd
    S.crowd.forEach((a, i) => {
      const u = a.u / a.long, swing = a.move === 'straw' || a.move === 'close' || a.move === 'strike', beat = clamp(a.u, 0, 1), sit = (a.move === 'rest' || a.move === 'sleep') && a.near < 0.4;
      root.compose(va.set(a.x, a.y, a.z), quat.setFromAxisAngle(AY, -a.a), vb.set(1, 1, 1).multiplyScalar(a.show));
      quat.setFromAxisAngle(AZ, a.lean); hold.compose(va.set(0, sit ? -0.1 : 0, 0), quat, vb.set(1 / Math.sqrt(a.squash), a.squash, 1 / Math.sqrt(a.squash))); root.multiply(hold);
      s.dyed.setMatrixAt(i, root); s.plain.setMatrixAt(i, root);
      const cut = swing && a.near < 0.7 ? (beat < 0.42 ? lerp(0.5, 2.1, ease(beat / 0.42)) : beat < 0.56 ? lerp(2.1, -0.65, (beat - 0.42) / 0.14) : lerp(-0.65, 0.5, ease((beat - 0.56) / 0.44))) : a.move === 'sling' && a.near < 0.7 ? 1.5 : a.joy > 0 ? 1.7 : 0.8;
      hold.compose(va.set(0.05, 0.36, 0.25), quat.setFromAxisAngle(AZ, cut), vb.setScalar(a.move === 'sling' && a.near < 0.7 || sit ? 0.001 : 1)); s.sword.setMatrixAt(i, m4.multiplyMatrices(root, hold));
      const g = a.guard; hold.compose(va.set(lerp(0.02, 0.27, g), lerp(0.32, 0.45, g), lerp(-0.24, -0.02, g)), quat.setFromAxisAngle(AY, lerp(1.2, 0, g)), vb.setScalar(sit ? 0.001 : 1 + 0.25 * g)); s.shield.setMatrixAt(i, m4.multiplyMatrices(root, hold));
      if (a.move === 'sling' && a.near < 0.7) {
        const [tx, tz] = JELLY[i % JELLY.length], w = clamp((a.u - 1.15) / 0.55, 0, 1);
        if (a.u < 1.15) { const q = t * 17 + i; dots.put(a.x + Math.cos(q) * 0.24, a.y + 1.08, a.z + Math.sin(q) * 0.24, 0.055, STONE, 1, DOT.disc, { solid: 1 }); }
        else if (w < 1) dots.put(lerp(a.x, tx, w), 0.9 + Math.sin(w * Math.PI) * 0.9 - w * 0.6, lerp(a.z, tz, w), 0.06, STONE, 1, DOT.disc, { solid: 1 });
      }
      if (a.move === 'down' && u > 0.35 && a.show > 0.1) dots.put(a.x, a.y + 0.7 + (u - 0.35) * 1.8, a.z, 0.2, [0.9, 1.1, 1.4], (1 - u) * 1.2, DOT.puff, { solid: 0.3 });
      if (a.burn > 0.03) for (let j = 0; j < 4; j++) { const age = (t * 1.8 + j / 4 + i * 0.3) % 1; dots.put(a.x + (U.hash(j, i) - 0.5) * 0.3, a.y + 0.3 + age * 0.8, a.z, 0.17 * (1 - age * 0.6), age < 0.3 ? HOT : FIRE, a.burn * (1 - age), DOT.puff, { turn: j, solid: 0.9 }); }
    });
    for (const mesh of [s.dyed, s.plain, s.sword, s.shield]) mesh.instanceMatrix.needsUpdate = true;

    drawDragon(s, S);
    for (let k2 = 0; k2 < 7; k2++) { const age = (t * 1.1 + k2 / 7) % 1; dots.put(CAMP[0] + Math.sin(k2 * 5 + t) * 0.08, 0.2 + age * 0.7, CAMP[1], 0.22 * (1 - age * 0.75), age < 0.3 ? HOT : FIRE, (1 - age) * 0.8, DOT.puff, { turn: k2, solid: 0.3 }); }
    let blaze = 0;
    for (const f of S.bits) {
      const age = f.t / f.long, [x, y, z] = f.at;
      if (f.k === 'ball') { const [mx, my, mz] = f.from; for (let j = 0; j < 6; j++) { const w = clamp(age - j * 0.045, 0, 1); dots.put(lerp(mx, x, w), lerp(my, 0.5, w) + Math.sin(w * Math.PI) * 0.35, lerp(mz, z, w), 0.34 - j * 0.038, j < 2 ? HOT : FIRE, 1 - j * 0.12, DOT.puff, { turn: j + f.seed, solid: 0.9 }); } blaze = 1; }
      else if (f.k === 'burst') for (let j = 0; j < 9; j++) { const a = j / 9 * TAU + f.seed; dots.put(x + Math.cos(a) * age * 0.55, 0.45 + Math.sin(j * 2) * 0.2 + age * 0.4, z + Math.sin(a) * age * 0.5, 0.24 * (1 - age * 0.4), age < 0.3 ? HOT : FIRE, (1 - age) ** 1.2, DOT.puff, { turn: j, solid: 0.9 }); }
      else if (f.k === 'ring') dots.put(x, 0.5, z, 0.25 + age * 0.4, [1.2, 1.8, 2.4], (1 - age) ** 2, DOT.ring);
      else for (let j = 0; j < f.n; j++) { const a = U.hash(j, f.seed) * TAU, v = 0.5 + U.hash(j, f.seed, 2) * 0.9, up = 1.6 + 1.7 * U.hash(j, f.seed, 3), q = f.t; dots.put(x + Math.cos(a) * v * q * f.wide, Math.max(0.05, y + up * q * f.high - 4.4 * q * q), z + Math.sin(a) * v * q * f.wide, f.size, f.tint, clamp((1 - age) * 3, 0, 1), f.k === 'coin' ? DOT.disc : f.k === 'chaff' ? DOT.square : DOT.disc, { solid: f.k === 'coin' ? 0.6 : 1, turn: a + q * 9, tall: f.k === 'chaff' ? 0.28 : f.k === 'coin' ? 0.35 + 0.65 * Math.abs(Math.cos(q * 13 + j)) : 1 }); }
    }
    s.fire.intensity = toward(s.fire.intensity, blaze ? 26 : 0, 8, S.dt); s.fire.position.set(LAIR[0] - 1.6, 1.8, LAIR[1] + 1.4);
    dots.end();
    s.camera.position.set(EYE[0] + Math.sin(t * 0.17) * 0.12, EYE[1], EYE[2]);
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.2, expose: 0.92, time: t });
  }

  // ---------------------------------------------------------------- rules, signs and tanks
  const TAGS = [
    { k: 'sign', off: 'No sign', on: 'Sign: be brave!', at: [98, 98] },
    { k: 'straw', off: 'Straw pays 1, for ever', on: 'Straw pays less each hit', at: [122, 138] },
    { k: 'sunset', off: 'No deadline', on: `No dragon by sunset: lose ${FINE}`, at: [320, 12] },
    { k: 'heal', off: 'Close hits do not heal', on: 'Close hits heal', at: [516, 360] },
    { k: 'hoard', off: `Hoard: ${HOARD} coins`, on: `Hoard: ${HOARD * 2} coins`, at: [548, 62] },
  ];
  const nameOf = (rule, hard) => ['straw', 'heal', 'hoard', 'sunset'].map((k) => (rule[k] ? 1 : 0)).join('') + hard;
  function tag(ctx, S, g) {
    const on = S.rule[g.k], text = on ? g.on : g.off; ctx.font = U.font(16, 600);
    const w = ctx.measureText(text).width + 62, h = 34, x = clamp(g.at[0] - w / 2, 8, W - w - 8), y = g.at[1], hot = S.hover === g.k; g.box = [x, y, w, h];
    ctx.fillStyle = on ? C.yellow : hot ? C.grid : C.bg + 'd9'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 17); ctx.fill();
    ctx.fillStyle = on ? C.bg : C.line; ctx.beginPath(); ctx.roundRect(x + 9, y + 9, 30, 16, 8); ctx.fill(); U.circle(ctx, x + 17 + 14 * ease(S.on[g.k]), y + 17, 5.5, on ? C.yellow : C.ink);
    ctx.font = U.font(16, 600); ctx.textAlign = 'left'; ctx.fillStyle = on ? C.bg : C.ink; ctx.fillText(text, x + 47, y + 22.5);
  }
  const NAMES = ['Hit straw', 'Rest', 'Sling stones', 'Fight close', 'Hit dragon', 'Guard'], TANK = (W - 24 - 5 * 8) / 6;
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    const used = MOVES.filter((m) => S.share[m] >= USED).length, all = used === MOVES.length;
    U.text(ctx, all ? 'They use all 6 moves' : `They use ${used} of 6 moves`, 14, VIEW + 29, all ? C.good : used < 3 ? C.bad : C.yellow, 18);
    U.text(ctx, `${Math.round(S.coins)} coins a day each`, W - 14, VIEW + 29, C.mute, 15, 'right');
    MOVES.forEach((move, k) => {
      const x = 12 + k * (TANK + 8), y = VIEW + 44, h = 100, share = S.share[move], lit = share >= USED, level = S.water[k];
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, TANK, h, 10); ctx.fillStyle = C.bg2; ctx.fill(); ctx.clip();
      if (level.y > 0.004) for (const [shift, color] of [[2.1, C.blue + '50'], [0, C.blue + '78']]) {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y + h);
        for (let q = 0; q <= 12; q++) ctx.lineTo(x + q / 12 * TANK, y + h - level.y * h * 0.97 - 2 + Math.sin(q * 0.75 + S.t * 3 + k + shift) * (1.3 + Math.min(5, Math.abs(level.v) * 9)) * Math.min(1, level.y * 12));
        ctx.lineTo(x + TANK, y + h); ctx.fill();
      }
      ctx.restore(); ctx.lineWidth = 1.5; ctx.strokeStyle = lit ? C.blue : C.line; ctx.beginPath(); ctx.roundRect(x, y, TANK, h, 10); ctx.stroke(); ctx.lineWidth = 1;
      U.text(ctx, `${Math.round(share * 100)}%`, x + TANK / 2, y + 44, lit ? C.ink : C.dim, 26, 'center');
      U.text(ctx, NAMES[k], x + TANK / 2, y + 72, lit ? C.ink : C.mute, 14.5, 'center');
    });
  }
  function overlay(ctx, S) {
    for (const f of S.marks) {
      const age = f.t / f.long, [x, y] = project(f.at[0], f.at[1] + age * 0.7, f.at[2]), a = clamp((1 - age) * 3, 0, 1); ctx.globalAlpha = a;
      if (f.k === 'heart') { const r = 7; ctx.fillStyle = C.bad; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.35); ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r); ctx.fill(); }
      if (f.k === 'idea') { const g = Math.min(1, f.t * 8); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(x, y - 6, 10 * g, 0, TAU); ctx.fill(); U.text(ctx, '!', x, y - 0.5, C.bg, 16, 'center'); }
      if (f.k === 'coins') { ctx.font = U.font(20, 700); ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = C.bg; ctx.strokeText(`+${f.n}`, x, y); ctx.fillStyle = C.yellow; ctx.fillText(`+${f.n}`, x, y); ctx.lineWidth = 1; }
      ctx.globalAlpha = 1;
    }
    TAGS.forEach((g) => tag(ctx, S, g));
    panel(ctx, S);
  }

  // ---------------------------------------------------------------- running it
  const STEP = 0.6, bare = () => ({ sign: false, straw: false, heal: false, hoard: false, sunset: false });
  const TOUR = [[[], 6], [['sign'], 4.5], [['straw'], 7.5], [['straw', 'heal'], 7.5], [['straw', 'heal', 'hoard'], 16], [['sunset'], 7]];
  const plans = new Map();

  function begin(S, a) {
    const pick = a.plan[Math.min(a.t, DAY - 1)][idOf(a.state)], list = options(a.state, S.rule, S.hard, SKILL[a.kind]), [move, long, pay, ends] = list[Math.min(pick, list.length - 1)];
    let q = S.random(), end = ends[ends.length - 1][1]; for (const [share, y] of ends) { if (q < share) { end = y; break; } q -= share; }
    Object.assign(a, { move: move.startsWith('walk') ? 'walk' : move, to: move.startsWith('walk') ? ['straw', 'sling', 'strike'][+move[4]] : move, long, u: 0, pay, end, done: false, hurt: end[1] < a.state[1], healed: S.rule.heal && (move === 'close' || move === 'strike') && end[1] > 0, ball: false });
  }
  function bit(S, k, at, long, more) { if (S.bits.length < 90) S.bits.push({ k, at, t: 0, long, seed: Math.floor(S.random() * 1e4), ...more }); }
  function mark(S, k, at, long, more) { if (S.marks.length < 26) S.marks.push({ k, at, t: 0, long, ...more }); }

  function hit(S, a, i) {
    a.done = true; if (a.near > 0.9) return;
    const at = [a.x, a.y + 0.8, a.z];
    if (a.move === 'straw') { S.shake = Math.min(0.09, S.shake + 0.02); if (i % 2) bit(S, 'chaff', [lerp(a.x, SCARE[0], 0.7), 1.0, lerp(a.z, SCARE[1], 0.7)], 0.6, { n: 3, wide: 1, high: 1, size: 0.11, tint: CHAFF }); if (a.pay > 0.2 && i % 3 === 0) bit(S, 'coin', at, 0.55, { n: 1, wide: 0.3, high: 1.2, size: 0.085, tint: COIN }); }
    if (a.move === 'close' || a.move === 'sling') { const j = a.move === 'close' ? ((i * 29) % CROWD) % 7 : i % 7, [x, z] = JELLY[j]; S.jelly[j] = 1; bit(S, 'goo', [x, 0.4, z], 0.6, { n: 4, wide: 1, high: 1, size: 0.05, tint: GOO }); bit(S, 'coin', [x, 0.6, z], 0.55, { n: 1, wide: 0.5, high: 1.2, size: 0.085, tint: COIN }); }
    if (a.move === 'strike') { bit(S, 'chaff', [lerp(a.x, LAIR[0], 0.35), 0.9, lerp(a.z, LAIR[1], 0.35)], 0.4, { n: 4, wide: 1.2, high: 0.8, size: 0.09, tint: HOT }); if (a.pay) { bit(S, 'coin', at, 1.0, { n: 14, wide: 1, high: 1.7, size: 0.10, tint: COIN }); mark(S, 'coins', [a.x, 1.5, a.z], 1.3, { n: a.pay }); a.joy = 1.2; } }
    if (a.healed) mark(S, 'heart', at, 0.8);
    if (a.hurt) { a.knock = 1; if (a.state[4] && a.move === 'strike') { a.burn = 1; bit(S, 'burst', [a.x, 0, a.z], 0.5); } else bit(S, 'goo', at, 0.35, { n: 3, wide: 1.2, high: 0.5, size: 0.05, tint: TINT.white }); }
    if (a.move === 'guard' && a.state[4]) { bit(S, 'ring', [a.x, 0, a.z], 0.4); bit(S, 'burst', [a.x - Math.cos(a.a) * -0.3, 0, a.z + Math.sin(a.a) * 0.3], 0.4); }
  }

  function live(S, a, i, dt) {
    a.learn -= dt; if (a.learn < 0 && a.next) { if (a.next.key !== a.key && i % 3 === 0) mark(S, 'idea', [a.x, a.y + 1.2, a.z], 0.8); a.key = a.next.key; a.plan = a.next.kinds[a.kind].plan; a.next = null; }
    a.u += dt / STEP;
    if (a.state[4] && !a.ball && (a.move === 'strike' || a.move === 'guard') && a.near < 0.8) { a.ball = true; bit(S, 'ball', [a.x, 0, a.z], 0.5 * STEP, { from: mouthOf(S) }); S.roar = 1; }
    if (!a.done && a.u > (a.move === 'sling' ? 1.7 : 0.5)) hit(S, a, i);
    if (a.u >= a.long) {
      if (a.move === 'down') { a.state = [...DAWN.slice(0, 5), a.end[5]]; a.t += DOWN; a.x = CAMP[0] + (S.random() - 0.5); a.z = CAMP[1] + 1; a.y = 0; a.show = 0; }
      else if (a.move === 'sleep') { a.state = [...DAWN]; a.t = 0; }
      else { a.t += a.long; if (a.end[1] <= 0) { Object.assign(a, { move: 'down', to: 'down', long: DOWN, u: 0, done: true, vx: a.x < LAIR[0] ? -2.4 : 2.4, vy: 3.4, vz: 1.2 }); return; } a.state = a.end; }
      if (a.t >= DAY) Object.assign(a, { move: 'sleep', to: 'sleep', long: 4, u: 0, done: true }); else begin(S, a);
    }
  }
  function pose(S, a, i, dt) {
    a.burn = toward(a.burn, 0, 1.6, dt); a.knock = toward(a.knock, 0, 7, dt); a.joy = Math.max(0, a.joy - dt); a.guard = toward(a.guard, a.move === 'guard' ? 1 : 0, 14, dt);
    if (a.move === 'down') { a.vy -= 9 * dt; a.y += a.vy * dt; if (a.y > 0) { a.x += a.vx * dt; a.z += a.vz * dt; a.lean = toward(a.lean, 1.55, 8, dt); } a.y = Math.max(0.0, a.y); a.lean = toward(a.lean, 1.55, 8, dt); a.squash = 1; a.show = a.u / a.long > 0.75 ? toward(a.show, 0, 9, dt) : 1; return; }
    a.show = toward(a.show, 1, 9, dt);
    const [tx, tz, face] = S.spots[a.to][i], lunge = (a.move === 'straw' || a.move === 'strike' || a.move === 'close') ? Math.max(0, Math.sin(clamp((a.u - 0.3) / 0.45, 0, 1) * Math.PI)) * 0.28 : 0;
    let dx = tx - a.x, dz = tz - a.z; const d = Math.hypot(dx, dz); a.near = d;
    const pace = Math.min(d * 7, 6.4); if (d > 0.01) { a.x += dx / d * pace * dt; a.z += dz / d * pace * dt; }
    const look = d > 0.5 ? Math.atan2(dz, dx) : Math.atan2(face[1] - a.z, face[0] - a.x), turn = ((look - a.a + Math.PI * 5) % TAU) - Math.PI; a.a += turn * (1 - Math.exp(-14 * dt));
    const run = clamp(d * 2, 0, 1), hop = Math.abs(Math.sin(S.t * 13 + i * 1.7)) * run * 0.16 + (a.joy > 0 ? Math.abs(Math.sin(a.joy * 9)) * 0.45 : 0);
    a.y = toward(a.y, hop + lunge * 0.35 + a.knock * 0.3, 30, dt);
    if (lunge && d < 0.5) { a.x += Math.cos(look) * (lunge - a.push) * 0.9; a.z += Math.sin(look) * (lunge - a.push) * 0.9; } a.push = d < 0.5 ? lunge : 0;
    if (a.knock > 0.05) { a.x -= Math.cos(a.a) * a.knock * dt * 3.2; a.z -= Math.sin(a.a) * a.knock * dt * 3.2; }
    a.lean = toward(a.lean, -run * 0.22 - lunge * 0.7 + a.knock * 0.6 + (a.move === 'guard' ? 0.1 : 0), 18, dt); a.squash = toward(a.squash, 1 + 0.04 * Math.sin(S.t * 5 + i) + hop * 0.4 - (a.move === 'rest' && d < 0.4 ? 0.16 : 0), 20, dt);
  }

  // The plan for the rules of the moment: one kind of player in each frame, so the picture never stops.
  function study(S) {
    const key = nameOf(S.rule, S.hard); let found = plans.get(key); if (!found) plans.set(key, found = { key, kinds: [] });
    if (found.kinds.length < SKILL.length) found.kinds.push(solve(S.rule, S.hard, SKILL[found.kinds.length]));
    if (found.kinds.length < SKILL.length || S.key === key) return;
    S.key = key; const mean = (pick) => found.kinds.reduce((sum, q) => sum + pick(q), 0) / found.kinds.length;
    S.share = Object.fromEntries(MOVES.map((m) => [m, mean((q) => q.share[m])])); S.coins = mean((q) => q.coins); S.wins = mean((q) => q.wins);
    for (const a of S.crowd) { a.next = found; a.learn = 0.15 + S.random() ** 2 * 2.6; }
  }
  function setRule(S, k, on) { S.rule = { ...S.rule, [k]: on }; }
  function find(S, x, y) { const g = TAGS.find(({ box }) => box && x > box[0] - 5 && x < box[0] + box[2] + 5 && y > box[1] - 7 && y < box[1] + box[3] + 7); if (g) return g.k; if (y > VIEW) return null; for (const [k, at, r] of [['straw', [SCARE[0], 1.4, SCARE[1]], 52], ['hoard', [LAIR[0], 1.3, LAIR[1]], 80], ['heal', [GLADE[0], 0.3, GLADE[1]], 50]]) { const [px, py] = project(...at); if (Math.hypot(px - x, py - y) < r) return k; } return null; }

  function caption(S) {
    const on = (k) => S.rule[k], share = (k) => `${Math.round(S.share[k] * 100)}%`, top = MOVES.reduce((a, b) => (S.share[b] > S.share[a] ? b : a)), used = MOVES.filter((m) => S.share[m] >= USED).length;
    if (used === 6) return [C.good, `All six moves are worth making now, and ${S.wins > 0.95 ? 'nearly everyone' : `${Math.round(S.wins * 100)}% of the crowd`} beats the dragon each day. Nobody told them to. The rules made it pay.`];
    if (top === 'straw' && on('sunset') && S.wins < 0.05) return [C.bad, `They take the fine. Losing ${FINE} coins costs less than facing the dragon, so the straw still gets ${share('straw')} of the day.`];
    if (top === 'straw' && on('sign') && !on('heal') && !on('hoard') && !on('sunset')) return [C.bad, 'The sign changes nothing. The straw still pays, and it never hits back.'];
    if (top === 'straw' && on('hoard') && S.wins < 0.05) return [C.bad, 'More gold for the dragon changes nothing while the straw pays for ever and never hits back.'];
    if (top === 'straw') return [C.bad, `One coin a hit, no danger, no end: the best plan is to hit straw for ${share('straw')} of the day.`];
    if (top === 'sling' && S.share.sling > 0.5) return [C.bad, `Water finds the next crack. The straw wears out, so they throw stones from far away, where nothing can hit them, for ${share('sling')} of the day.`];
    if (top === 'close' && S.share.close > 0.7) return [C.bad, `A new crack: hits that heal cancel every wound here, so they fight slimes for ${share('close')} of the day.`];
    return [C.yellow, `Better: ${used} of the six moves are worth making.${S.wins < 0.05 ? ' Nobody has a reason to try the dragon yet.' : ` ${Math.round(S.wins * 100)}% beat the dragon each day.`}`];
  }

  define('optimizing-the-fun-out', {
    h: H, fidelity: 'playable',
    modelNote: `A made-up game with six moves and a day of ${DAY} steps. The page works out the plan that earns the most coins, exactly, backward from the end of the day, for players of three skill levels. The percentages are the average share of the day. The rest of the day is walking and getting up again. Every knight plays its own copy of the game, and the picture shows all of them at once. Real people also play for other reasons than coins.`,
    play: { controls: 'tap a rule to change it', tap: 'Tap' },
    hint: 'Every knight plays the plan that earns the most coins. At first that is hitting a scarecrow all day. Change what the rules pay for by tapping the labels, and watch the water in the tanks: it shows how the crowd spends its time. Can you get all six moves used? A coin is worth the same everywhere, so ask what is safe, quick and endless. Keys 1 to 5 switch the rules.',
    params: [{ k: 'hard', label: 'Hearts lost to a monster', min: 1, max: 3, step: 1, v: 2, fmt: (v) => `${v} of ${HEARTS}` }],
    init(P) {
      const random = U.rng(77), S = { t: 0, dt: 0, random, rule: bare(), on: Object.fromEntries(TAGS.map((g) => [g.k, 0])), hard: P.hard, key: '', share: Object.fromEntries(MOVES.map((m) => [m, 0])), coins: 0, wins: 0, water: MOVES.map(() => ({ y: 0, v: 0 })), crowd: [], bits: [], marks: [], jelly: JELLY.map(() => 0), shake: 0, awake: 0, roar: 0, dusk: 0, head: { x: 2.5, y: 0.45, z: 0.9, turn: -0.5, pitch: 0, jaw: 0 }, mine: false, act: 0, clock: 0, hover: null };
      S.spots = Object.fromEntries([...MOVES, 'sleep'].map((m) => [m, Array.from({ length: CROWD }, (_, i) => slot(i, m === 'guard' ? 'strike' : m))]));
      for (let k = 0; k < SKILL.length; k++) study(S);
      for (let i = 0; i < CROWD; i++) { const [x, z] = S.spots.straw[i], a = { kind: i % 3, state: [...DAWN], t: Math.floor(random() * DAY), x, z, y: 0, a: Math.atan2(SCARE[1] - z, SCARE[0] - x), lean: 0, squash: 1, show: 1, guard: 0, burn: 0, knock: 0, joy: 0, push: 0, near: 0, key: S.key, plan: plans.get(S.key).kinds[i % 3].plan, next: null, learn: 0 }; begin(S, a); a.u = random(); S.crowd.push(a); }
      S.water.forEach((w, k) => { w.y = S.share[MOVES[k]]; });
      return S;
    },
    update(S, dt, P, I) {
      S.dt = dt; S.t += dt; S.clock += dt; S.hard = P.hard;
      if (S.mine === I.auto) { S.mine = !I.auto; S.hover = null; S.act = 0; S.clock = 0; if (!S.mine) S.rule = bare(); }
      if (S.mine) {
        I.pinned = true; const over = I.mouse.inside ? find(S, I.mouse.x, I.mouse.y) : null; S.hover = over;
        if (I.mouse.clicked && over) setRule(S, over, !S.rule[over]);
        TAGS.forEach((g, k) => { if (I.pressed.has(`Digit${k + 1}`)) setRule(S, g.k, !S.rule[g.k]); });
      } else if (S.clock > TOUR[S.act][1]) { S.act = (S.act + 1) % TOUR.length; S.clock = 0; S.rule = bare(); for (const k of TOUR[S.act][0]) S.rule[k] = true; }
      study(S);
      S.crowd.forEach((a, i) => { live(S, a, i, dt); pose(S, a, i, dt); });
      for (const g of TAGS) S.on[g.k] = toward(S.on[g.k], S.rule[g.k] ? 1 : 0, 9, dt);
      S.water.forEach((w, k) => { w.v += ((S.share[MOVES[k]] - w.y) * 26 - w.v * 5.5) * dt; w.y = clamp(w.y + w.v * dt, 0, 1); });
      S.jelly = S.jelly.map((v) => toward(v, 0, 9, dt)); S.shake = toward(S.shake, 0, 7, dt); S.dusk = toward(S.dusk, S.rule.sunset ? 1 : 0, 1.8, dt); S.roar = toward(S.roar, 0, 2.6, dt);
      for (const list of ['bits', 'marks']) S[list] = S[list].filter((f) => (f.t += dt) < f.long);
      const foes = S.crowd.filter((a) => (a.move === 'strike' || a.move === 'guard') && a.near < 1.5), h = S.head; S.awake = toward(S.awake, foes.length ? 1 : 0, foes.length ? 3 : 0.8, dt);
      const e = ease(S.awake), sweep = Math.sin(S.t * 1.1) * 0.8; h.x = toward(h.x, lerp(2.45, 2.35 + S.roar * 0.35, e), 8, dt); h.y = toward(h.y, lerp(0.42 + Math.sin(S.t * 1.3) * 0.02, 2.35 + Math.sin(S.t * 2.1) * 0.16 - S.roar * 0.35, e), 8, dt); h.z = toward(h.z, lerp(1.0, sweep * 0.8, e), 6, dt); h.turn = toward(h.turn, lerp(-0.9, -sweep * 0.7, e), 6, dt); h.pitch = toward(h.pitch, lerp(0, -0.42, e), 8, dt); h.jaw = toward(h.jaw, e * (0.12 + S.roar * 0.55), 14, dt);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); overlay(ctx, S);
      const [color, text] = caption(S); U.captions = [{ color, caption: text }];
    },
  });
})();
