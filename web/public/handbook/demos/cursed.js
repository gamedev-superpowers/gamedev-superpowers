// needs: glow
// Cursed design problems: four marshmallows fight on a cookie over hot coals, and the design makes five promises. Four
// are rules you switch on and off. The fifth, "the best fighter wins", is measured: the page plays hundreds of matches
// with the rules you chose. With all four rules on, the other three gang up on the best one, so the fifth fails.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 366, PANEL = 196, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const turnBy = (from, to) => ((to - from + Math.PI * 5) % TAU) - Math.PI;

  // ---------------------------------------------------------------- the fight. The picture and the count use the same code
  const RING = 3.9, BODY = 0.5, TICK = 1 / 60, BEST = 0, TALKER = 3;
  const TEAM = [{ name: 'red', color: '#ff5a4e' }, { name: 'blue', color: '#5fb2ff' }, { name: 'green', color: '#63d68b' }, { name: 'violet', color: '#c08cff' }];
  // What each rule makes the bots do. Nobody scripts the gang: with only the last one standing winning, and everybody
  // able to see who is strongest, going for the strongest wins the other three more matches than any other plan does.
  const planOf = (keep) => (!keep.last ? 'weak' : keep.see ? 'lead' : 'near');

  function newMatch(seed, keep, gap) {
    const random = U.rng(seed), turn = random() * TAU, mixed = () => { const list = [0, 1, 2, 3]; for (let k = 3; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } return list; }, seats = mixed(), round = mixed();
    const men = seats.map((seat, i) => { const a = turn + seat * TAU / 4; return { i, x: Math.cos(a) * 2.4, y: Math.sin(a) * 2.4, vx: 0, vy: 0, a: a + Math.PI, mode: 'walk', t: 0, cool: 0.5 + random() * 0.6, hurt: 0, out: 0, target: -1, think: 0, side: random() < 0.5 ? 1 : -1, ko: 0, last: -1, skill: i === BEST ? 0.3 + gap : 0.275 + random() * 0.05 }; });
    return { men, random, keep, t: 0, order: [], news: [], done: false, mark: keep.anyone ? null : round.reduce((list, p, k) => { list[p] = round[(k + 1) % 4]; return list; }, []), vote: { t: 0, round: 0, picks: null } };
  }
  const standing = (m) => m.men.filter((p) => !p.out);
  function markOf(m, i) { let q = m.mark[i]; while (m.men[q].out) q = m.mark[q]; return q === i ? -1 : q; }
  function choose(m, p) {
    const rest = standing(m).filter((o) => o !== p), far = (o) => Math.hypot(o.x - p.x, o.y - p.y);
    if (!rest.length) return -1;
    if (m.mark) return markOf(m, p.i);
    const plan = p.i === BEST ? (m.keep.last ? 'near' : 'weak') : planOf(m.keep);
    const worth = plan === 'lead' ? (o) => (o.skill > 0.4 ? 10 : 0) - far(o) : plan === 'weak' ? (o) => o.hurt - far(o) * 0.12 - (m.keep.see ? o.skill * 2 : 0) : (o) => -far(o);
    return rest.reduce((a, b) => (worth(b) > worth(a) ? b : a)).i;
  }
  function charge(p, aim) { p.mode = 'wind'; p.t = 0; p.aim = aim; }

  // One tick. `hand` is what the visitor wants the red one to do.
  function fight(m, hand) {
    m.t += TICK;
    const all = standing(m);
    for (const p of all) {
      const mine = hand && p.i === BEST;
      p.t += TICK; p.cool -= TICK; p.think -= TICK;
      if (p.think <= 0 || p.target < 0 || m.men[p.target].out) { p.target = choose(m, p); p.think = 0.35 + m.random() * 0.3; }
      const q = p.target >= 0 ? m.men[p.target] : null, from = Math.hypot(p.x, p.y);
      if (p.mode === 'walk') {
        // a fighter can watch one attacker at a time, and turns to the nearest who is about to charge
        const threat = all.filter((o) => o !== p && o.mode === 'wind' && o.target === p.i).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0], look = threat || q;
        if (look) { const rate = (3 + 9 * p.skill) * TICK; p.a += clamp(turnBy(p.a, Math.atan2(look.y - p.y, look.x - p.x)), -rate, rate); }
        let ax = 0, ay = 0;
        if (mine) { ax = hand.x; ay = hand.y; if (hand.dash != null && p.cool < 0.25) { charge(p, hand.dash); hand.dash = null; } }
        else if (q) {
          const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, near = d > 1.9 ? 1 : d < 1.3 ? -0.6 : 0;
          ax = dx / d * near - dy / d * p.side * 0.5; ay = dy / d * near + dx / d * p.side * 0.5;
          if (p.cool < 0 && d < 2.3) charge(p, Math.atan2(dy, dx));
        }
        if (from > RING * 0.62 && !mine) { ax -= p.x / from * (from / RING) * 1.5; ay -= p.y / from * (from / RING) * 1.5; }
        const len = Math.hypot(ax, ay), pace = mine ? 3.1 : 2.4; if (len > 1) { ax /= len; ay /= len; }
        p.vx += (ax * pace - p.vx) * 8 * TICK; p.vy += (ay * pace - p.vy) * 8 * TICK;
      } else if (p.mode === 'wind') {
        p.vx *= 0.86; p.vy *= 0.86;
        if (q && !mine) p.aim = Math.atan2(q.y + q.vy * 0.12 * p.skill - p.y, q.x + q.vx * 0.12 * p.skill - p.x);
        p.a = p.aim;
        if (p.t > 0.42 - 0.12 * p.skill - (mine ? 0.16 : 0)) { const v = 8.2 + 1.6 * p.skill; p.mode = 'dash'; p.t = 0; p.hit = false; p.vx = Math.cos(p.aim) * v; p.vy = Math.sin(p.aim) * v; m.news.push({ k: 'dash', p: p.i }); }
      } else {
        p.vx *= 0.955; p.vy *= 0.955;
        if (p.mode === 'dash' && p.t > 0.24) { p.mode = 'walk'; p.t = 0; p.cool = 0.55 + m.random() * 0.7 - 0.25 * p.skill; p.vx *= 0.35; p.vy *= 0.35; }
        if (p.mode === 'fly' && p.t > 0.32 && Math.hypot(p.vx, p.vy) < 2.2) { p.mode = 'walk'; p.t = 0; }
      }
      p.x += p.vx * TICK; p.y += p.vy * TICK;
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-3;
      if (d >= BODY * 2) continue;
      const nx = dx / d, ny = dy / d, push = (BODY * 2 - d) / 2;
      a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      for (const [p, q, s] of [[a, b, 1], [b, a, -1]]) {
        if (p.mode !== 'dash' || p.hit) continue;
        p.hit = true;
        const at = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        if (m.mark && markOf(m, p.i) !== q.i) { m.news.push({ k: 'barred', p: p.i, q: q.i, ...at }); p.vx *= 0.2; p.vy *= 0.2; continue; }
        const sees = -(Math.cos(q.a) * nx + Math.sin(q.a) * ny) * s > 0.6 && q.mode !== 'fly' && q.mode !== 'dash';
        if (sees && m.random() < 0.25 + 0.75 * q.skill) { m.news.push({ k: 'block', p: p.i, q: q.i, ...at }); p.vx = -nx * s * 4.5; p.vy = -ny * s * 4.5; p.mode = 'fly'; p.t = 0; p.hurt += 0.06; continue; }
        const v = (4 + p.skill * 1.6) * (1 + q.hurt * 1.25);
        q.hurt += 0.22 + 0.12 * p.skill; q.last = p.i; q.vx = nx * s * v; q.vy = ny * s * v; q.mode = 'fly'; q.t = 0; p.vx *= 0.2; p.vy *= 0.2;
        m.news.push({ k: 'hit', p: p.i, q: q.i, v, ...at });
      }
    }
    for (const p of all) if (Math.hypot(p.x, p.y) > RING) { p.out = m.t; m.order.push(p.i); if (p.last >= 0) m.men[p.last].ko++; m.news.push({ k: 'out', p: p.i, by: p.last }); }
    finish(m);
  }
  function finish(m) {
    const left = standing(m);
    if (m.done || left.length > 1) return;
    if (left.length) m.order.push(left[0].i);
    m.done = true; m.winner = m.order.at(-1);
    // with a point for each knock-out the most points win, and nobody wins a tie
    if (!m.keep.last) { const top = Math.max(...m.men.map((p) => p.ko)), who = m.men.filter((p) => p.ko === top); m.winner = who.length === 1 ? who[0].i : -1; }
  }
  // The secret vote: everyone names somebody, the most named one leaves, and those who left choose between the last two.
  // The violet one is good at talking: every other time it brings one more vote to its side.
  function ballot(m, own) {
    const left = standing(m), rnd = m.random, any = (list) => list[Math.floor(rnd() * list.length)], picks = [];
    if (left.length === 2) { const jury = m.men.filter((p) => p.out); jury.forEach((p) => { const other = left.filter((q) => q.i !== TALKER); picks[p.i] = other.length < 2 && rnd() < 0.55 ? other[0].i : any(left).i; }); }
    else {
      left.forEach((p) => { picks[p.i] = any(left.filter((q) => q !== p)).i; });
      if (own != null && !m.men[own].out && picks[BEST] != null) picks[BEST] = own;
      if (picks[TALKER] != null && rnd() < 0.5) { const friend = any(left.filter((p) => p.i !== TALKER && p.i !== picks[TALKER] && !(own != null && p.i === BEST))); if (friend) picks[friend.i] = picks[TALKER]; }
    }
    const count = [0, 0, 0, 0]; picks.forEach((v) => { count[v]++; });
    const top = Math.max(...count), gone = any([0, 1, 2, 3].filter((i) => count[i] === top));
    return { picks, gone };
  }
  function leave(m, i) { const p = m.men[i], d = Math.hypot(p.x, p.y) || 1; p.out = m.t || TICK; p.vx = p.x / d * 4.2; p.vy = p.y / d * 4.2; m.order.push(i); m.news.push({ k: 'out', p: i, by: -1 }); finish(m); if (m.done) m.winner = m.order.at(-1); }

  function quick(seed, keep, gap) {
    const m = newMatch(seed, keep, gap);
    if (!keep.fists) { while (!m.done) { m.t += 1; leave(m, ballot(m).gone); } return m; }
    while (!m.done && m.t < 60) { fight(m); m.news.length = 0; }
    return m;
  }

  // ---------------------------------------------------------------- the promises
  const RULES = [
    { k: 'anyone', on: ['Hit anyone', 'you like'], off: ['Hit only', 'your target'], way: 'Barrier' },
    { k: 'see', on: ['See who', 'is ahead'], off: ['Bags hide', 'who is who'], way: 'Gate' },
    { k: 'last', on: ['Last one', 'standing wins'], off: ['A point for', 'a knock-out'], way: 'Carrot' },
    { k: 'fists', on: ['Fists', 'decide'], off: ['A secret', 'vote decides'], way: 'S\'more' },
  ];
  const COST = {
    anyone: 'You gave up choosing your opponent, a part of what makes a free fight free.',
    see: 'You gave up knowing how the match stands, and with it the tension of a close finish.',
    last: 'You gave up the match as its own contest: being the last one left is worth nothing.',
    fists: 'You gave up the fighting. This is another game, and it can be a good one for people who like to scheme.',
  };
  const full = () => ({ anyone: true, see: true, last: true, fists: true });
  const nameOf = (keep, gap) => RULES.map(({ k }) => +keep[k]).join('') + gap;

  // ---------------------------------------------------------------- shapes and materials
  const TINT = Object.fromEntries(Object.entries({ cream: '#fff4e4', cream2: '#f3dcc4', ink: '#1d1216', cookie: '#c98a45', cookie2: '#a9682f', choco: '#4a2416', stone: '#595a66', stone2: '#3d3e4c', twig: '#6b452c', bag: '#f6cd92', bag2: '#e3b172', pine: '#12352f', pine2: '#0c2527', white: '#ffffff', blush: '#ff9a8c' }).map(([k, v]) => [k, light(v)]));
  function marshmallow(team) {
    const s = new Glow.Solid(), color = light(team.color), r = 0.47, h = 0.82, edge = [];
    for (let k = 0; k <= 6; k++) { const a = -Math.PI / 2 + k / 6 * Math.PI / 2; edge.push([r - 0.13 + Math.cos(a) * 0.13, 0.13 + Math.sin(a) * 0.13]); }
    for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI / 2; edge.push([r - 0.13 + Math.cos(a) * 0.13, h - 0.13 + Math.sin(a) * 0.13]); }
    s.turned([[0, 0], ...edge, [0, h + 0.01]], 28, TINT.cream);
    const spot = (y, z, out = 0) => [Math.sqrt(Math.max(0, r * r - z * z)) + out, y, z];
    const oval = (y, z, a, b, tint, out, glow = 0) => { s.middle = [-1, y, 0]; s.face(Array.from({ length: 12 }, (_, k) => { const q = k / 12 * TAU; return spot(y + Math.sin(q) * b, z + Math.cos(q) * a, out); }), tint, glow); s.middle = [0, 0, 0]; };
    for (const side of [1, -1]) { oval(0.50, side * 0.15, 0.052, 0.075, TINT.ink, 0.012); oval(0.525, side * 0.15 + 0.016, 0.018, 0.022, TINT.white, 0.018, 0.8); oval(0.40, side * 0.25, 0.05, 0.03, TINT.blush, 0.010); s.middle = [-1, 0.6, 0]; s.face([spot(0.60, side * 0.09, 0.016), spot(0.635, side * 0.09, 0.016), spot(0.69, side * 0.235, 0.016), spot(0.655, side * 0.235, 0.016)], TINT.ink); s.middle = [0, 0, 0]; }
    oval(0.375, 0, 0.045, 0.022, TINT.ink, 0.012);
    if (team === TEAM[BEST]) {
      // the headband of the best fighter
      s.turned([[r + 0.004, 0.70], [r + 0.03, 0.71], [r + 0.02, 0.795], [r - 0.03, 0.80]], 28, color, { glow: 0.12 });
      s.move(-r - 0.02, 0.74, 0, 0.2).box(-0.17, -0.05, 0.08, 0.36, 0.10, 0.025, color, { glow: 0.12, bevel: 0.008 }).move(-r - 0.02, 0.74, 0, -0.25).box(-0.15, -0.10, -0.06, 0.32, 0.09, 0.025, color, { glow: 0.12, bevel: 0.008 }).move();
    } else s.turned([[r + 0.005, 0.12], [r + 0.05, 0.15], [r + 0.05, 0.25], [r + 0.005, 0.285]], 28, color, { glow: 0.12 }).box(0.36, 0.10, 0.33, 0.10, 0.24, 0.05, color, { glow: 0.12, bevel: 0.015 });
    return s.build();
  }
  function arm() { const s = new Glow.Solid(); s.box(0.15, 0, 0, 0.32, 0.055, 0.055, TINT.twig, { bevel: 0.012 }).box(0.26, 0.05, 0.02, 0.03, 0.12, 0.03, TINT.twig, { bevel: 0.006 }).box(0.33, 0, 0, 0.12, 0.13, 0.13, TINT.cream2, { bevel: 0.045 }); return s.build(); }
  // a paper bag with holes for the eyes, and a question mark on the other three sides
  function paperBag() {
    const s = new Glow.Solid(), n = 32, w = 0.52;
    const at = (k, y, grow = 1) => { const a = k / n * TAU, c = Math.cos(a), d = Math.sin(a), r = w * grow / Math.pow(Math.pow(Math.abs(c), 7) + Math.pow(Math.abs(d), 7), 1 / 7), crease = 1 + 0.018 * Math.sin(k * 5.1 + y * 9) * (y < 0.9 ? 1 : 0.3); return [c * r * crease, y, d * r * crease]; };
    const rows = [[0.14, 1.07], [0.40, 1.03], [0.66, 1.05], [0.98, 0.97]];
    for (let k = 0; k < n; k++) {
      s.middle = [0, 0.5, 0];
      for (let j = 0; j < 3; j++) { const hem = (q) => (j ? rows[j][0] : rows[0][0] + (q % 2) * 0.05); s.face([at(k, hem(k), rows[j][1]), at(k + 1, hem(k + 1), rows[j][1]), at(k + 1, rows[j + 1][0], rows[j + 1][1]), at(k, rows[j + 1][0], rows[j + 1][1])], (k + j) % 5 === 1 ? TINT.bag2 : TINT.bag); }
      s.face([at(k, 0.98, 0.97), at(k + 1, 0.98, 0.97), [0, 0.965, 0]], TINT.bag);
    }
    const x = 0.575, ring = (y, z, a, b, count, out, tint, glow) => { s.middle = [-1, y, z]; s.face(Array.from({ length: count }, (_, k) => { const q = k / count * TAU; return [x + out, y + Math.sin(q) * b, z + Math.cos(q) * a]; }), tint, glow); };
    for (const side of [1, -1]) { ring(0.56, side * 0.17, 0.095, 0.115, 14, 0, TINT.ink); ring(0.59, side * 0.17 + 0.02, 0.03, 0.036, 8, 0.008, TINT.white, 0.8); }
    const mark = [[0.80, 0.13], [0.87, 0.06], [0.87, -0.05], [0.80, -0.12], [0.70, -0.11], [0.62, -0.02], [0.50, -0.01]];
    for (const turn of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const put = (y, z) => [Math.cos(turn) * x - Math.sin(turn) * z, y, Math.sin(turn) * x + Math.cos(turn) * z]; s.middle = [0, 0.6, 0];
      for (let k = 0; k + 1 < mark.length; k++) { const [y1, z1] = mark[k], [y2, z2] = mark[k + 1], l = Math.hypot(y2 - y1, z2 - z1), ny = (z2 - z1) / l * 0.032, nz = -(y2 - y1) / l * 0.032, ey = (y2 - y1) / l * 0.02, ez = (z2 - z1) / l * 0.02; s.face([put(y1 + ny - ey, z1 + nz - ez), put(y2 + ny + ey, z2 + nz + ez), put(y2 - ny + ey, z2 - nz + ez), put(y1 - ny - ey, z1 - nz - ez)], TINT.ink); }
      s.face([put(0.35, -0.04), put(0.35, 0.05), put(0.43, 0.05), put(0.43, -0.04)], TINT.ink);
    }
    s.middle = [0, 0, 0]; return s.build();
  }
  function cookie() {
    const s = new Glow.Solid(), wave = (k, n) => Math.sin(k / 96 * TAU * n), rough = (k) => 1 + 0.006 * wave(k, 7) + 0.005 * wave(k, 17), drip = (k) => 1 + 0.012 * wave(k, 9) + 0.016 * Math.max(0, wave(k, 23)), top = RING + 0.12;
    s.turned([[0, -0.62], [top - 0.25, -0.62], [top, -0.5], [top + 0.02, -0.36], [top - 0.02, -0.30]], 96, TINT.cookie2, { wobble: rough });
    s.turned([[top - 0.08, -0.33], [top + 0.09, -0.29], [top + 0.10, -0.2], [top - 0.05, -0.17]], 96, TINT.choco, { wobble: drip });
    s.turned([[top - 0.05, -0.18], [top + 0.03, -0.13], [top + 0.02, -0.04], [top - 0.09, 0], [0, 0]], 96, [TINT.cookie2, TINT.cookie, TINT.cookie, TINT.cookie], { wobble: rough });
    return s.build();
  }
  function camp() {
    const s = new Glow.Solid();
    for (let k = 0; k < 30; k++) { const a = k / 30 * TAU + U.hash(k, 1, 7) * 0.08, r = 6.15 + U.hash(k, 2, 7) * 0.35, size = 0.52 + U.hash(k, 3, 7) * 0.35; s.move(Math.cos(a) * r, -0.62, Math.sin(a) * r, k).turned([[size * 0.7, -0.2], [size, 0.1], [size * 0.72, size * 0.75], [0, size * 0.95]], 7, [TINT.stone2, TINT.stone, TINT.stone], { smooth: false, wobble: (m, n) => 0.78 + 0.4 * U.hash(m + k * 9, n, 3) }); }
    for (let k = 0; k < 30; k++) { const a = Math.PI + (k + 0.5) / 30 * Math.PI + (U.hash(k, 4, 7) - 0.5) * 0.1, r = 9.5 + U.hash(k, 5, 7) * 6, tall = 3.4 + U.hash(k, 6, 7) * 3.2, y = -1.2; for (let q = 0; q < 4; q++) s.move(Math.cos(a) * r, y + q * tall * 0.2, Math.sin(a) * r, k + q).turned([[tall * (0.27 - q * 0.05), 0.2], [tall * 0.02, tall * 0.42]], 7, q % 2 ? TINT.pine : TINT.pine2, { smooth: false }); }
    return s.move().build();
  }
  const GROUND_FRAG = `varying vec3 vSpot; uniform float uTime, uHeat;
    ${Glow.NOISE}
    void main() {
      vec2 p = vSpot.xz; float r = length(p), pit = smoothstep(6.3, 5.9, r);
      // coals: cells of a Voronoi pattern, dark on top and glowing in the gaps between them
      vec2 q = p * 2.1, cell = floor(q); float near = 9.0, next = 9.0, id = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = cell + vec2(x, y); vec2 at = c + 0.2 + 0.6 * vec2(hash(c), hash(c + 7.7)) - q; float d = length(at); if (d < near) { next = near; near = d; id = hash(c + 3.1); } else next = min(next, d); }
      float gap = next - near, breath = 0.55 + 0.45 * noise(p * 0.7 + vec2(uTime * 0.35, -uTime * 0.2)), pulse = noise(vec2(id * 40.0, uTime * 0.8));
      breath *= 0.35 + 1.1 * noise(p * 1.9 - uTime * 0.15);
      vec3 ember = vec3(1.5, 0.16, 0.012) * smoothstep(0.30, 0.0, gap) * breath * breath * 1.2 + vec3(0.55, 0.05, 0.004) * pow(pulse, 3.0) + vec3(3.4, 0.80, 0.09) * smoothstep(0.14, 0.0, gap) * breath * breath * breath * 1.1;
      vec3 ash = vec3(0.022, 0.018, 0.020) * (0.6 + noise(q * 4.0)) + vec3(0.10) * smoothstep(0.55, 0.9, noise(q * 2.3 + id * 9.0)) * 0.6;
      vec3 coal = ash * (1.0 - near * 0.5) + ember * (0.8 + uHeat);
      vec3 grass = vec3(0.010, 0.030, 0.020) * (0.6 + fbm(p * 1.8)) + vec3(0.55, 0.20, 0.05) * 0.35 * exp(-(r - 6.2) * 0.55) * (0.4 + fbm(p * 3.1));
      gl_FragColor = vec4(mix(grass, coal, pit), 1.0);
    }`;
  const SKY_FRAG = `uniform float uTime;
    void main() { vec3 c = mix(vec3(0.020, 0.060, 0.075), vec3(0.004, 0.010, 0.030), smoothstep(0.72, 1.0, vAt.y)); vec2 g = floor(gl_FragCoord.xy / 1.7); float s = hash(g); c += step(0.997, s) * vec3(0.5, 0.6, 0.7) * smoothstep(0.75, 0.9, vAt.y); c += vec3(0.10, 0.035, 0.010) * smoothstep(0.98, 0.62, vAt.y); gl_FragColor = vec4(c, 1.0); }`;

  // ---------------------------------------------------------------- stage
  const LENS = 27, EYE = [0, 8.3, 11.4], LOOK = [0, 0.12, 0.0];
  const basis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), [, fy, fz] = f.map((v) => v / len); return { fy, fz, zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  const project = (x, y, z) => { const dy = y - EYE[1], dz = z - EYE[2], depth = dy * basis.fy + dz * basis.fz, up = -dy * basis.fz + dz * basis.fy, k = basis.zoom * VIEW / 2 / depth; return [W / 2 + (x - EYE[0]) * k, VIEW / 2 - up * k]; };
  // Where a point of the canvas lies on the cookie.
  function ground(px, py) { const u = (px - W / 2) / (basis.zoom * VIEW / 2), v = (VIEW / 2 - py) / (basis.zoom * VIEW / 2), dy = basis.fy - v * basis.fz, dz = basis.fz + v * basis.fy, k = -EYE[1] / dy; return [u * k, EYE[2] + dz * k]; }

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return pow(c, vec3(1.04, 1.0, 0.97)) * (1.0 - dot(q, q) * 0.9); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60); camera.position.set(...EYE); camera.lookAt(...LOOK);
    const time = { value: 0 };
    scene.add(Glow.cover(SKY_FRAG, { uTime: time }), new T.HemisphereLight(0x9fbfe0, 0x9a5a3a, 0.95));
    const moon = new T.DirectionalLight(0xe4ecff, 1.9); moon.position.set(-3.5, 9, 3); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3; scene.add(moon);
    const fires = [[-5.4, 0.9, -2.2], [5.4, 0.9, -2.2], [0, 0.7, 5.6]].map((at) => { const l = new T.PointLight(0xff7a2a, 14, 12, 1.6); l.position.set(...at); scene.add(l); return l; }), burst = new T.PointLight(0xffa040, 0, 7, 1.6); scene.add(burst);
    const solid = (geometry, options) => { const mesh = new T.Mesh(geometry, Glow.clay(options)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh; };
    const plain = 'varying vec3 vSpot; void main() { vSpot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }';
    const flat = new T.PlaneGeometry(60, 40); flat.rotateX(-Math.PI / 2);
    const floor = new T.Mesh(flat, new T.ShaderMaterial({ vertexShader: plain, fragmentShader: GROUND_FRAG, uniforms: { uTime: time, uHeat: { value: 0 },  } })); floor.position.y = -0.72; scene.add(floor);
    const biscuit = solid(cookie(), { grain: 0.3, scale: 5, rim: [0.25, 0.09, 0.03], color: `if (vSpot.y > -0.05) { vec2 g = abs(fract(vSpot.xz * 0.78 + 0.5) - 0.5); float hole = smoothstep(0.10, 0.055, length(g)); diffuseColor.rgb *= 1.0 - hole * 0.72; float edge = length(vSpot.xz) / ${RING.toFixed(1)}; diffuseColor.rgb *= mix(1.0, 0.62, smoothstep(0.86, 1.0, edge)); float line = smoothstep(0.02, 0.006, abs(length(vSpot.xz) - 1.15)); diffuseColor.rgb *= 1.0 - line * 0.35; }` });
    biscuit.castShadow = false; scene.add(biscuit, Object.assign(solid(camp(), { grain: 0.3, scale: 3, rim: [0.02, 0.05, 0.06] }), { castShadow: false }));
    const toast = { uToast: { value: 0 }, uFlash: { value: 0 }, uSeed: { value: 0 } };
    const skin = (i) => ({ rough: 0.75, grain: 0.05, scale: 0.01, rim: [0.42, 0.22, 0.12], uniforms: Object.fromEntries(Object.entries(toast).map(([k]) => [k, { value: k === 'uSeed' ? i * 7.3 : 0 }])), color: 'float burn = noise2(vOwn.xy * 5.0 + vOwn.z * 4.0 + uSeed) * 0.6 + noise2(vOwn.zy * 11.0 - uSeed) * 0.4; float brown = smoothstep(1.02 - uToast * 0.75, 1.25 - uToast * 0.75, burn + 0.28 * uToast + 0.15); float black = smoothstep(1.35 - uToast * 0.75, 1.55 - uToast * 0.75, burn + 0.3 * uToast); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.30, 0.11), brown * 0.9); diffuseColor.rgb *= 1.0 - black * 0.88; diffuseColor.rgb += uFlash;' });
    const limb = arm(), sack = paperBag();
    const men = TEAM.map((team, i) => { const root = new T.Group(), material = skin(i), body = solid(marshmallow(team), material), hands = [1, -1].map(() => solid(limb, { grain: 0.1, rim: [0.3, 0.12, 0.05] })), bag = solid(sack, { grain: 0.25, scale: 0.01, rim: [0.4, 0.18, 0.08] }); root.add(body, ...hands, bag); scene.add(root); return { root, body, hands, bag, u: body.material.uniforms }; });
    const lines = Glow.lines(200, W, VIEW), dots = Glow.sprites(900); scene.add(lines, dots);
    return (stage = { view, scene, camera, time, fires, burst, floor, men, lines, dots });
  }

  // ---------------------------------------------------------------- the picture
  const FIRE = [2.6, 0.85, 0.16], HOT = [3.4, 2.0, 0.7], SMOKE = [0.05, 0.05, 0.06], EMBER = [3.2, 1.1, 0.25];
  const glowOf = TEAM.map(({ color }) => light(color, 1.7));
  function render(ctx, S) {
    const s = open();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { dots, lines } = s, t = S.t, m = S.match;
    dots.begin(); lines.begin(); s.time.value = t;
    s.fires.forEach((l, k) => { l.intensity = 13 * (0.82 + 0.18 * U.noise1(t * 7, k + 3) + 0.10 * U.noise1(t * 19, k + 9)); });
    // flames round the cookie, taller at the back
    for (let k = 0; k < 130; k++) {
      const a = k / 130 * TAU + U.hash(k, 1) * 0.2, back = Math.max(0, -Math.sin(a)), age = (t * (0.8 + 0.6 * U.hash(k, 2)) + U.hash(k, 3)) % 1, r = 5.0 + 0.75 * (U.hash(k, 4) - 0.4), tall = (0.55 + back * 1.5) * (0.6 + 0.8 * U.hash(k, 5)) * (1 + S.heat);
      dots.put(Math.cos(a) * r + Math.sin(t * 3 + k) * 0.06, -0.6 + age * tall, Math.sin(a) * r, (0.20 + 0.12 * back) * (1 - age * 0.8), age < 0.2 ? HOT : FIRE, Math.sin(Math.min(1, age * 1.2) * Math.PI) * 0.42, DOT.puff, { turn: Math.sin(k + t * 2) * 0.35, tall: 2.6 });
    }
    for (let k = 0; k < 44; k++) { const age = (t * (0.13 + 0.12 * U.hash(k, 6)) + U.hash(k, 7)) % 1, a = U.hash(k, 8) * TAU, r = 3.6 + U.hash(k, 9) * 2.2; dots.put(Math.cos(a + age) * r + Math.sin(t + k) * 0.3 * age, -0.4 + age * 5.5, Math.sin(a + age) * r, 0.022, EMBER, Math.sin(age * Math.PI) * (0.6 + 0.4 * Math.sin(t * 9 + k)), DOT.disc); }

    // who goes for whom, drawn on the cookie
    if (S.phase === 'fight' && m.keep.fists) standing(m).forEach((p) => {
      const q = p.target >= 0 ? m.men[p.target] : null; if (!q || q.out) return;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, off = (p.i - 1.5) * 0.06, from = 0.58, to = d - 0.66; if (to < from) return;
      const at = (v) => [p.x + dx / d * v - dy / d * off, 0.03, p.y + dy / d * v + dx / d * off], tint = m.keep.see || !m.keep.fists ? glowOf[p.i] : light('#cbb08a', 1.2);
      for (let v = from + (t * 1.2) % 0.22; v < to; v += 0.22) lines.put(at(v), at(Math.min(to, v + 0.12)), 3.4, tint, 0.8);
      const tip = at(to + 0.06); for (const w of [2.5, -2.5]) { const a = Math.atan2(dy, dx) + w; lines.put(tip, [tip[0] + Math.cos(a) * 0.24, 0.03, tip[2] + Math.sin(a) * 0.24], 3.4, tint, 0.9); }
    });

    let burst = 0;
    s.men.forEach((mesh, i) => {
      const p = m.men[i], look = S.look[i], { root, body, hands, bag, u } = mesh;
      root.visible = look.show > 0; if (!root.visible) return;
      root.position.set(look.x, look.y, look.z); root.rotation.set(look.tiltX, -look.a, look.tilt); root.scale.set(look.sx, look.sy, look.sz);
      const guard = p.mode === 'wind' ? -0.9 : p.mode === 'dash' ? 0.35 : p.mode === 'fly' ? 1.1 : 0.25 + 0.12 * Math.sin(t * 6 + i * 2), up = S.phase === 'end' && m.winner === i ? 1.1 + 0.3 * Math.sin(t * 14) : p.mode === 'fly' || p.out ? 0.8 + 0.4 * Math.sin(t * 30) : 0.12;
      hands.forEach((h, k) => { const side = k ? -1 : 1; h.position.set(0.06, 0.40, side * 0.44); h.rotation.set(0, -side * (1.15 - guard), up * 0.9); });
      u.uToast.value = look.toast; u.uFlash.value = look.flash; bag.visible = look.bag > 0.02; bag.position.y = (1 - ease(look.bag)) * 2.2; body.scale.set(1 - 0.34 * look.bag, 1, 1 - 0.1 * look.bag); bag.scale.setScalar(0.65 + 0.42 * look.bag);
      if (look.burning > 0) {
        for (let k = 0; k < 12; k++) { const age = (t * 1.3 + k / 12) % 1; dots.put(look.x + (U.hash(k, i, 3) - 0.5) * 0.55, look.y + 0.3 + age * 1.3, look.z + (U.hash(k, i, 4) - 0.5) * 0.4, 0.30 * (1 - age * 0.7), age < 0.3 ? HOT : FIRE, look.burning * (1 - age) * 0.7, DOT.puff, { turn: k, tall: 1.5 }); }
        for (let k = 0; k < 5; k++) { const age = (t * 0.5 + k / 5) % 1; dots.put(look.x + Math.sin(k * 3 + t) * 0.2, look.y + 1.2 + age * 2, look.z, 0.25 + age * 0.4, SMOKE, look.burning * (1 - age) * 0.6, DOT.puff, { solid: 0.8, turn: k }); }
        burst = Math.max(burst, look.splash); s.burst.position.set(look.x, 0.8, look.z);
      }
    });
    s.burst.intensity = burst * 30; S.heat = burst * 0.6; s.floor.material.uniforms.uHeat.value = burst * 0.5;
    for (const f of S.sparks) {
      const age = f.t / f.long;
      if (f.k === 'hit') { dots.put(f.x, 0.5, f.z, 0.35 + age * 0.9, HOT, (1 - age) ** 2, DOT.ring); for (let k = 0; k < 14; k++) { const a = U.hash(k, f.seed) * TAU, v = (0.5 + U.hash(k, f.seed, 2)) * f.power; dots.put(f.x + Math.cos(a) * v * age * 1.4, 0.5 + (0.6 + U.hash(k, f.seed, 3)) * age * 1.3 - age * age * 1.6, f.z + Math.sin(a) * v * age * 1.4, 0.05 * (1 - age * 0.5), [1.3, 1.1, 0.9], 1 - age, DOT.disc, { solid: 1 }); } }
      if (f.k === 'block') { dots.put(f.x, 0.5, f.z, 0.25 + age * 0.4, [1.1, 1.8, 2.4], (1 - age) ** 2, DOT.ring); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; dots.put(f.x + Math.cos(a) * age * 0.8, 0.5 + Math.sin(k * 2) * 0.2, f.z + Math.sin(a) * age * 0.8, 0.035, [1.1, 1.8, 2.4], 1 - age, DOT.disc); } }
      if (f.k === 'coal') for (let k = 0; k < 30; k++) { const a = U.hash(k, f.seed) * TAU, v = 0.4 + U.hash(k, f.seed, 2) * 1.3; dots.put(f.x + Math.cos(a) * v * age * 1.3, -0.5 + (2 + 2.4 * U.hash(k, f.seed, 3)) * age - 3.4 * age * age, f.z + Math.sin(a) * v * age * 1.3, 0.05, EMBER, 1 - age, DOT.disc); }
      if (f.k === 'dust') for (let k = 0; k < 5; k++) dots.put(f.x + (U.hash(k, f.seed) - 0.5) * 0.4, 0.1 + age * 0.3, f.z + (U.hash(k, f.seed, 2) - 0.5) * 0.4, 0.12 + age * 0.22, [0.9, 0.6, 0.36], (1 - age) * 0.35, DOT.puff, { solid: 0.6 });
    }
    dots.end(); lines.end();
    const shake = S.shake;
    s.camera.position.set(EYE[0] + Math.sin(t * 71) * shake, EYE[1] + Math.sin(t * 93) * shake, EYE[2]);
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.40, time: t });
  }

  // Bubbles say what somebody is thinking about: a small portrait of one of the others.
  function face(ctx, x, y, r, i, bag) {
    ctx.fillStyle = bag ? '#e2bb86' : '#ffdcb8'; ctx.beginPath(); ctx.roundRect(x - r, y - r * 0.95, r * 2, r * 1.9, r * 0.45); ctx.fill();
    if (!bag) { ctx.fillStyle = TEAM[i].color; if (i === BEST) { ctx.fillRect(x - r, y - r * 0.72, r * 2, r * 0.36); ctx.beginPath(); ctx.moveTo(x + r, y - r * 0.6); ctx.lineTo(x + r * 1.55, y - r * 0.85); ctx.lineTo(x + r * 1.45, y - r * 0.25); ctx.fill(); } else ctx.fillRect(x - r * 1.04, y + r * 0.42, r * 2.08, r * 0.34); }
    ctx.fillStyle = '#1d1216'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * r * 0.38, y + r * 0.02, r * 0.14, r * 0.21, 0, 0, TAU); ctx.fill(); }
  }
  function bubble(ctx, x, y, w, h, grow, draw) {
    if (grow <= 0.02) return;
    ctx.save(); ctx.translate(x, y); ctx.scale(grow, grow); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(-w / 2, -h - 9, w, h, 11); ctx.fill(); ctx.beginPath(); ctx.moveTo(-6, -10); ctx.lineTo(6, -10); ctx.lineTo(0, 0); ctx.fill(); draw(-h / 2 - 9); ctx.restore();
  }
  function overlay(ctx, S) {
    const m = S.match, bagged = !m.keep.see, headOf = (i) => { const l = S.look[i]; return project(l.x, l.y + 1.05 * l.sy, l.z); };
    S.talk.forEach((talk, i) => {
      if (talk.grow < 0.02 || S.look[i].show <= 0) return;
      const [x, y] = headOf(i);
      if (talk.k === 'plan') bubble(ctx, clamp(x, 44, W - 44), y, 76, 36, talk.grow, (cy) => { U.text(ctx, 'get', -32, cy + 5, C.bg, 14); face(ctx, 14, cy, 12, talk.who, false); });
      if (talk.k === 'vote') bubble(ctx, x, y, 44, 36, talk.grow, (cy) => { if (talk.shut) U.text(ctx, '?', 0, cy + 7, C.bg, 20, 'center'); else face(ctx, 0, cy, 12, talk.who, false); });
      if (talk.k === 'point') bubble(ctx, x, y, 44, 32, talk.grow, (cy) => U.text(ctx, '+1', 0, cy + 6, C.bg, 17, 'center'));
      if (talk.k === 'barred') bubble(ctx, clamp(x, 60, W - 60), y, 104, 32, talk.grow, (cy) => U.text(ctx, 'not my target', 0, cy + 5, C.bg, 14, 'center'));
    });
    if (S.mine && !m.men[BEST].out) { const [x, y] = headOf(BEST); if (S.talk[BEST].grow < 0.1) pill(ctx, x, y - 30, 'you', { align: 'center', size: 14, ink: TEAM[BEST].color }); }
    else if (bagged && !m.men[BEST].out && S.phase !== 'end') { const [x, y] = headOf(BEST); pill(ctx, x, y - 30, 'the best', { align: 'center', size: 14, ink: TEAM[BEST].color }); }
    if (!m.keep.last) m.men.forEach((p, i) => { const x = W - 34 - (3 - i) * 58; ctx.fillStyle = C.bg + 'cc'; ctx.beginPath(); ctx.roundRect(x - 26, 12, 52, 32, 16); ctx.fill(); face(ctx, x - 10, 28, 9, i, false); U.text(ctx, String(p.ko), x + 14, 34, C.ink, 17, 'center'); });

    const kept = RULES.filter(({ k }) => S.keep[k]).length, best = bestOf(S), good = best.n >= 40 && best.win > 0.5, lost = m.winner !== BEST;
    if (S.phase === 'end') pill(ctx, 12, 12, m.winner === -1 ? 'A tie: nobody wins' : lost ? (S.mine ? 'You lost, and you are the best' : 'The best fighter lost') : S.mine ? 'You won' : 'The best fighter won', { size: 17, color: lost ? C.bad : C.good });
    else pill(ctx, 12, 12, `${kept + good} of 5 promises kept`, { size: 17, color: kept + good > 4 ? C.good : C.yellow });
    panel(ctx, S, best, good);
  }
  const bestOf = (S) => { const c = S.counts.get(nameOf(S.keep, S.gap)); return c ? { n: c.n, win: c.n ? c.win / c.n : 0, talk: c.n ? c.talk / c.n : 0, gang: c } : { n: 0, win: 0, talk: 0 }; };

  const COL = (W - 24 - 3 * 8) / 4, ROW = VIEW + 84, TILE = 100, tileX = (k) => 12 + k * (COL + 8);
  function panel(ctx, S, best, good) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    // the promise nobody can switch
    const x = 12, y = VIEW + 12, w = W - 24;
    ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, y, w, 62, 10); ctx.fill();
    lamp(ctx, x + 22, y + 22, good, S.t);
    U.text(ctx, 'The best fighter wins', x + 42, y + 28, C.ink, 17);
    U.text(ctx, best.n ? `${Math.round(S.shown * 100)}%` : '...', x + w - 14, y + 29, good ? C.good : C.bad, 22, 'right');
    U.text(ctx, best.n ? `${best.n} matches played` : 'counting', x + w - 76, y + 27, C.mute, 13, 'right');
    const bx = x + 14, bw = w - 28, by = y + 42;
    ctx.fillStyle = C.grid; ctx.beginPath(); ctx.roundRect(bx, by, bw, 9, 4.5); ctx.fill();
    ctx.fillStyle = good ? C.good : C.bad; ctx.beginPath(); ctx.roundRect(bx, by, Math.max(9, bw * S.shown), 9, 4.5); ctx.fill();
    ctx.fillStyle = C.ink; ctx.fillRect(bx + bw * 0.5 - 1, by - 3, 2, 15);
    // the four that are rules
    RULES.forEach((rule, k) => {
      const on = S.keep[rule.k], X = tileX(k), Y = ROW, hot = S.hover === k;
      ctx.fillStyle = hot ? C.grid : C.bg2; ctx.beginPath(); ctx.roundRect(X, Y, COL, TILE, 10); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = on ? C.good + '70' : C.yellow + '90'; ctx.stroke(); ctx.lineWidth = 1;
      const knob = S.knob[k], sx = X + 12, sy = Y + 12; ctx.fillStyle = on ? C.good : C.line; ctx.beginPath(); ctx.roundRect(sx, sy, 42, 22, 11); ctx.fill(); U.circle(ctx, sx + 11 + 20 * knob, sy + 11, 8, C.ink);
      if (!on) U.text(ctx, rule.way, X + COL - 12, Y + 28, C.yellow, 15, 'right');
      (on ? rule.on : rule.off).forEach((line, j) => U.text(ctx, line, X + 12, Y + 60 + j * 21, on ? C.ink : C.yellow, 16.5));
    });
  }
  function lamp(ctx, x, y, on, t) { if (on) { ctx.globalAlpha = 0.25 + 0.08 * Math.sin(t * 5); U.circle(ctx, x, y, 14, C.good); ctx.globalAlpha = 1; } U.circle(ctx, x, y, 7.5, on ? C.good : C.bg, null); ctx.lineWidth = 2; U.circle(ctx, x, y, 7.5, null, on ? C.good : C.bad); ctx.lineWidth = 1; }

  // ---------------------------------------------------------------- running it
  const TOUR = [null, 'anyone', 'see', 'last', 'fists'];
  function begin(S) {
    S.number++; S.match = newMatch(S.number * 131 + 17, { ...S.keep }, S.gap); S.phase = 'drop'; S.clock = 0; S.sparks = []; S.own = null; S.acc = 0;
    S.look = S.match.men.map((p, i) => ({ x: p.x, z: p.y, y: 7 + i, a: p.a, tilt: 0, tiltX: 0, sx: 1, sy: 1, sz: 1, show: 1, toast: 0, flash: 0, bag: S.keep.see ? 0 : 1, burning: 0, splash: 0, vy: 0, down: false }));
    S.talk = S.look.map(() => ({ k: '', grow: 0, left: 0 }));
  }
  function speak(S, i, k, left, more = {}) { S.talk[i] = { k, left, grow: S.talk[i].k === k ? S.talk[i].grow : 0, ...more }; }
  function setRules(S, keep) { S.keep = keep; begin(S); S.shown = 0; }
  // Plays matches nobody sees, a few in each frame, until the share is steady.
  function count(S) {
    const key = nameOf(S.keep, S.gap); let c = S.counts.get(key);
    if (!c) S.counts.set(key, c = { n: 0, win: 0, talk: 0 });
    const until = performance.now() + 2.5;
    for (let k = 0; k < 12 && c.n < 600 && performance.now() < until; k++) { const m = quick(c.n * 7919 + 1, S.keep, S.gap); c.n++; c.win += m.winner === BEST; c.talk += m.winner === TALKER; }
    S.shown = toward(S.shown, c.n ? c.win / c.n : 0, 7, S.dt);
  }

  function news(S) {
    for (const n of S.match.news) {
      if (n.k === 'hit' || n.k === 'block') { S.sparks.push({ k: n.k, x: n.x, z: n.y, t: 0, long: 0.5, power: n.v ? n.v / 5 : 1, seed: S.sparks.length + S.number * 9 + Math.round(S.t * 60) }); if (n.k === 'hit') { S.look[n.q].flash = 0.5; S.shake = Math.max(S.shake, 0.02 + n.v * 0.007); } }
      if (n.k === 'dash') { const l = S.look[n.p]; S.sparks.push({ k: 'dust', x: l.x, z: l.z, t: 0, long: 0.6, seed: Math.round(S.t * 60) }); }
      if (n.k === 'barred') speak(S, n.p, 'barred', 0.9);
      if (n.k === 'out' && !S.match.keep.last && n.by >= 0) speak(S, n.by, 'point', 1.1);
    }
    S.match.news.length = 0;
  }
  // Everything the picture adds to the bare positions: squash, lean, falling, burning.
  function pose(S, dt) {
    const m = S.match;
    m.men.forEach((p, i) => {
      const l = S.look[i], air = S.phase === 'drop';
      l.flash = toward(l.flash, 0, 12, dt); l.bag = toward(l.bag, m.keep.see ? 0 : 1, 6, dt); l.splash = toward(l.splash, 0, 2.2, dt);
      if (air) { const wait = i * 0.09, v = S.clock - wait; l.y = v < 0.42 ? 7 * (1 - (Math.max(0, v) / 0.42) ** 2) : 0; const land = v - 0.42; l.sy = land > 0 ? 1 - 0.42 * Math.exp(-land * 9) * Math.cos(land * 26) : 1.15; l.sx = l.sz = 1 / Math.sqrt(l.sy); l.x = p.x; l.z = p.y; l.a = p.a; return; }
      if (p.out) {
        l.vy -= 13 * dt; l.y += l.vy * dt; const far = Math.hypot(l.x, l.z);
        if (!l.down) { const slow = far > 5.2 ? 0.86 : 1; l.vx = (l.vx ?? p.vx * 0.75) * slow; l.vz = (l.vz ?? p.vy * 0.75) * slow; if (Math.hypot(l.vx, l.vz) < 2.4 && far < 4.7) { l.vx += l.x / far * 0.8; l.vz += l.z / far * 0.8; } l.x += l.vx * dt; l.z += l.vz * dt; l.tilt += 5 * dt; if (far < RING + 0.55) l.y = Math.max(l.y, 0); }
        if (l.y < -0.62) { l.y = -0.62; if (!l.down) { l.down = true; l.splash = 1; l.burning = 1; S.shake = 0.09; S.sparks.push({ k: 'coal', x: l.x, z: l.z, t: 0, long: 1.1, seed: i + S.number }); } }
        if (l.down) { l.tilt = toward(l.tilt, Math.round(l.tilt / Math.PI * 2) * Math.PI / 2, 9, dt); l.toast = toward(l.toast, 1.5, 0.9, dt); l.burning = toward(l.burning, 0.35, 0.3, dt); l.sy = toward(l.sy, 0.82, 0.8, dt); }
        return;
      }
      l.x = p.x; l.z = p.y; l.a = p.a; l.toast = toward(l.toast, Math.min(0.95, p.hurt * 0.55), 6, dt);
      const pace = Math.hypot(p.vx, p.vy), step = p.mode === 'walk' ? Math.abs(Math.sin(S.t * 11 + i)) * Math.min(1, pace / 2.2) : 0, joy = S.phase === 'end' && m.winner === i ? Math.abs(Math.sin(S.clock * 7)) * 0.7 : 0;
      l.y = toward(l.y, step * 0.13 + (p.mode === 'fly' ? 0.3 * Math.sin(Math.min(1, p.t / 0.32) * Math.PI) : 0) + joy, 30, dt);
      const want = p.mode === 'wind' ? [0.86, 0.90, 0.30] : p.mode === 'dash' ? [1.28, 0.86, -0.34] : p.mode === 'fly' ? [0.92, 1.1, 0.5] : [1, 1 + 0.05 * Math.sin(S.t * 5 + i) + step * 0.06 + joy * 0.12, 0];
      l.sx = toward(l.sx, want[0], 22, dt); l.sy = toward(l.sy, want[1], 22, dt); l.sz = 1 / Math.sqrt(l.sx * l.sy); l.tilt = toward(l.tilt, want[2], 20, dt);
    });
    S.sparks = S.sparks.filter((f) => (f.t += dt) < f.long); S.shake = toward(S.shake, 0, 9, dt);
    S.talk.forEach((talk) => { talk.left -= dt; talk.grow = toward(talk.grow, talk.left > 0 ? 1 : 0, 16, dt); });
    S.knob = S.knob.map((v, k) => toward(v, S.keep[RULES[k].k] ? 1 : 0, 16, dt));
  }

  function vote(S, dt) {
    const m = S.match, v = m.vote; v.t += dt; m.t += dt;
    const left = standing(m), voters = left.length === 2 ? m.men.filter((p) => p.out) : left;
    left.forEach((p, k) => { const a = k / left.length * TAU + m.t * 0.12, r = left.length === 2 ? 1.4 : 2.1; p.x = toward(p.x, Math.cos(a) * r, 3, dt); p.y = toward(p.y, Math.sin(a) * r, 3, dt); const pick = v.picks && v.t > 1.7 ? m.men[v.picks[p.i] ?? p.i] : null; p.a += turnBy(p.a, pick && pick !== p ? Math.atan2(pick.y - p.y, pick.x - p.x) : Math.atan2(-p.y, -p.x)) * (1 - Math.exp(-7 * dt)); });
    if (!v.shut && v.t > 0.35) { v.shut = true; voters.forEach((p) => speak(S, p.i, 'vote', 5, { shut: true })); }
    if (!v.picks && v.t > (S.mine && !m.men[BEST].out ? 2.6 : 1.5)) { Object.assign(v, ballot(m, S.mine ? S.own : null)); v.t = 1.6; voters.forEach((p) => speak(S, p.i, 'vote', 1.7, { who: v.picks[p.i] })); }
    if (v.picks && v.t > 3.0) { leave(m, v.gone); S.look[v.gone].vy = 5; m.vote = { t: 0 }; S.own = null; }
  }

  function yourTurn(S, I) {
    const m = I.mouse, tile = m.y > ROW ? RULES.findIndex((_, k) => m.x >= tileX(k) && m.x <= tileX(k) + COL) : -1;
    S.hover = m.inside ? tile : -1;
    if (m.clicked && tile >= 0) { setRules(S, { ...S.keep, [RULES[tile].k]: !S.keep[RULES[tile].k] }); S.press = null; return; }
    const me = S.match.men[BEST], hand = S.hand2, keys = [['ArrowRight', 'KeyD', 1, 0], ['ArrowLeft', 'KeyA', -1, 0], ['ArrowDown', 'KeyS', 0, 1], ['ArrowUp', 'KeyW', 0, -1]];
    hand.x = hand.y = 0; for (const [a, b, x, y] of keys) if (I.keys.has(a) || I.keys.has(b)) { hand.x += x; hand.y += y; }
    if (hand.x || hand.y) S.way = Math.atan2(hand.y, hand.x);
    if (I.pressed.has('Space')) hand.dash = hand.x || hand.y ? S.way : me.target >= 0 ? Math.atan2(S.match.men[me.target].y - me.y, S.match.men[me.target].x - me.x) : S.way;
    if (m.clicked && m.y < VIEW) {
      S.press = { t: 0, x: m.x, y: m.y };
      if (!S.match.keep.fists) { let best = 60; S.look.forEach((l, i) => { const [x, y] = project(l.x, 0.5, l.z), d = Math.hypot(x - m.x, y - m.y); if (i !== BEST && !S.match.men[i].out && d < best) { best = d; S.own = i; } }); }
    }
    if (S.press) {
      S.press.t += S.dt; const [gx, gz] = ground(m.x, m.y), dx = gx - me.x, dy = gz - me.y, d = Math.hypot(dx, dy);
      if (m.down && S.press.t > 0.16 && d > 0.3) { hand.x = dx / d; hand.y = dy / d; }
      if (!m.down) { if (S.press.t < 0.25) hand.dash = Math.atan2(dy, dx); S.press = null; }
    }
  }

  define('cursed-design-problems', {
    h: H, fidelity: 'playable',
    modelNote: 'The percentage comes from up to 600 matches between bots, played in this page with the same code as the fight above. The bots are simple. Their plan for each set of rules is the one that did best for them, or close to it, when it was tried against the others. The secret vote is a small made-up model in which violet is better at winning people over.',
    play: { controls: 'tap to charge, hold to walk', tap: 'Tap' },
    hint: 'Red is the best fighter: it hits harder, blocks more and turns faster. Yet it can only watch one attacker at a time, so when the others see who is strongest and only the last one standing wins, they all go for red. Each switch gives up one promise in return. Barrier: you may only hit your own target. Gate: paper bags hide who is who. Carrot: a knock-out is worth a point, so picking on the weak pays more. S\'more: stop fighting and enjoy the scheming. Try to light all five lamps. Keys: arrows walk, Space charges.',
    params: [{ k: 'gap', label: 'How much better the best fighter is', min: 0.2, max: 0.7, step: 0.1, v: 0.4, fmt: (v) => ['a little', 'some', 'a lot', 'far better', 'extremely', 'on another level'][Math.round((v - 0.2) * 10)] }],
    init(P) {
      const S = { t: 0, dt: 0, number: 0, keep: full(), gap: P.gap, counts: new Map(), shown: 0, heat: 0, shake: 0, hover: -1, knob: [1, 1, 1, 1], mine: false, tour: 0, late: 0, hand2: { x: 0, y: 0, dash: null }, way: 0, sparks: [] };
      begin(S); S.clock = 0.5;
      return S;
    },
    update(S, dt, P, I) {
      S.dt = dt; S.t += dt; S.clock += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.hover = -1; if (!S.mine) { S.tour = 0; setRules(S, full()); } else if (I.mouse.y < VIEW) begin(S); }
      if (S.mine) I.pinned = true;
      if (S.gap !== P.gap) { S.gap = P.gap; begin(S); S.shown = 0; }
      if (S.mine) yourTurn(S, I);
      count(S);
      const m = S.match;
      if (S.phase === 'drop') { if (S.clock > 1.15) { S.phase = 'fight'; S.clock = 0; } }
      else if (S.phase === 'fight') {
        if (!m.keep.fists) vote(S, dt);
        else {
          S.acc += dt; while (S.acc >= TICK && !m.done) { S.acc -= TICK; fight(m, S.mine ? S.hand2 : null); }
          // the moment the others agree on red
          if (S.clock > 0.25 && !S.said) { S.said = true; if (m.keep.anyone && m.keep.see && m.keep.last) standing(m).forEach((p) => { if (p.i !== BEST && p.target === BEST) speak(S, p.i, 'plan', 1.7 + p.i * 0.15, { who: BEST }); }); }
        }
        // nobody needs to watch the rest of a match that has already shown what the rules do
        const over = !S.mine && m.keep.last && m.men[BEST].out;
        S.late = over ? S.late + dt : 0;
        if (m.done || S.late > 1.3) { S.phase = 'end'; S.clock = 0; }
      } else if (S.clock > (S.mine ? 2.2 : 2.6)) {
        if (!S.mine) { S.tour = (S.tour + 1) % TOUR.length; const off = TOUR[S.tour], keep = full(); if (off) keep[off] = false; S.keep = keep; S.shown = 0; }
        begin(S);
      }
      if (S.phase !== 'fight') S.said = false;
      news(S); pose(S, dt);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); overlay(ctx, S);
      const off = RULES.filter(({ k }) => !S.keep[k]), best = bestOf(S), share = `${Math.round(best.win * 100)}%`;
      const caption = !off.length ? `Everyone hits whom they like, sees who is ahead and plays to win, so the others gang up: the best of four fighters wins ${share} of the matches. Luck alone would give 25%.`
        : off.length === 1 ? (off[0].k === 'fists' ? `${COST.fists} Violet, the best talker, wins ${Math.round(best.talk * 100)}%.` : `The best fighter now wins ${share}. ${COST[off[0].k]}`)
          : `The best fighter wins ${share}, and you gave up ${off.length} promises for it.`;
      U.captions = [{ color: off.length ? C.yellow : C.bad, caption: best.n < 40 ? 'Playing matches to see who wins.' : caption }];
    },
  });
})();
