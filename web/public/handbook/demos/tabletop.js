// needs: glow
// From tabletop to code: a dungeon played on a table, where a pair of gloves does all the work the rules ask for. The
// dial at the bottom sets how fast the same rules are carried out, from a person's pace to twenty turns a second.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 404, PANEL = 160, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the rules
  // An action takes several turns, and the numbers say how many. Everybody follows the same steps for a blow.
  const COLS = 11, ROWS = 7, SIGHT = 4.6, TURNS = 20;
  const KNIGHT = { name: 'Knight', chips: 10, needs: 3, step: 5, blow: 10 }, IMP = { name: 'Imp', chips: 3, needs: 5, step: 8, blow: 14 };
  // # wall   S start   E stairs
  const ROOMS = [
    ['....#......', '.S..#..##..', '.......#...', '..#....#..E', '###.##.##.#', '......#....', '..#........'],
    ['S...#...#..', '....#...#.E', '.##.....#..', '..#..#.....', '..#..###.##', '.....#.....', '.###.....#.'],
    ['....#....#.', '.##.#.##...', '..#....#.#.', 'S.#.##.#.#E', '..#..#...#.', '.##..#.###.', '...........'],
  ];
  const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const cell = (x, y) => y * COLS + x, inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const isWall = (G, x, y) => !inside(x, y) || G.map[y][x] === '#';

  function clear(G, x0, y0, x1, y1) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 3);
    for (let k = 1; k < n; k++) { const x = Math.round(lerp(x0, x1, k / n)), y = Math.round(lerp(y0, y1, k / n)); if ((x !== x1 || y !== y1) && isWall(G, x, y)) return false; }
    return true;
  }
  const sees = (G, a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SIGHT && clear(G, a.x, a.y, b.x, b.y);
  // Steps from every square to the nearest goal.
  function field(G, goals, avoid) {
    const d = new Int16Array(COLS * ROWS).fill(-1), queue = [];
    goals.forEach(([x, y]) => { d[cell(x, y)] = 0; queue.push([x, y]); });
    for (let k = 0; k < queue.length; k++) for (const [dx, dy] of WAYS) { const x = queue[k][0] + dx, y = queue[k][1] + dy; if (isWall(G, x, y) || d[cell(x, y)] >= 0 || (avoid && avoid(x, y))) continue; d[cell(x, y)] = d[cell(...queue[k])] + 1; queue.push([x, y]); }
    return d;
  }
  const others = (G, me) => [G.hero, ...G.imps].filter((p) => p !== me && p.chips > 0);
  const taken = (G, me, x, y) => others(G, me).find((p) => p.x === x && p.y === y);
  function downhill(G, me, d) {
    let best = null, low = d[cell(me.x, me.y)]; if (low < 0) low = 999;
    for (const [dx, dy] of WAYS) { const x = me.x + dx, y = me.y + dy; if (isWall(G, x, y) || taken(G, me, x, y)) continue; const v = d[cell(x, y)]; if (v >= 0 && v < low) { low = v; best = [x, y]; } }
    return best;
  }

  function newGame(S, room, chips = KNIGHT.chips) {
    const map = ROOMS[room % ROOMS.length], find = (c) => { const y = map.findIndex((r) => r.includes(c)); return [map[y].indexOf(c), y]; }, [x, y] = find('S');
    const G = { map, room, turn: S.G ? S.G.turn : 0, seen: new Uint8Array(COLS * ROWS), now: new Uint8Array(COLS * ROWS), stairs: find('E'), hero: { rule: KNIGHT, id: 0, x, y, chips, wait: 0 }, imps: [], out: 0 };
    for (let id = 1; id <= 5; id++) G.imps.push({ rule: IMP, id, ...spot(S, G), chips: IMP.chips, wait: id * 3, know: null });
    look(G); G.imps.forEach((p) => { p.shown = false; });
    return G;
  }
  function spot(S, G) { for (let k = 0; k < 400; k++) { const x = Math.floor(S.random() * COLS), y = Math.floor(S.random() * ROWS); if (!isWall(G, x, y) && !G.now[cell(x, y)] && !taken(G, null, x, y) && Math.hypot(x - G.hero.x, y - G.hero.y) > 4) return { x, y }; } return { x: G.stairs[0], y: G.stairs[1] }; }
  function look(G) { let fresh = 0; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const s = sees(G, G.hero, { x, y }) ? 1 : 0; G.now[cell(x, y)] = s; if (s && !G.seen[cell(x, y)]) { G.seen[cell(x, y)] = 1; fresh++; } } return fresh; }

  // One turn of the game. Returns what happened, in order. It knows nothing of gloves or pictures.
  function turn(S, G, order) {
    const did = [], act = (me) => (event) => { did.push({ who: me.id, ...event }); };
    G.turn++;
    for (const me of [G.hero, ...G.imps]) {
      if (me.chips <= 0) { if (me !== G.hero && ++me.rest > 420) { Object.assign(me, spot(S, G), { chips: IMP.chips, wait: 10, know: null, shown: false }); did.push({ k: 'back', who: me.id }); } continue; }
      if (G.hero.chips <= 0 || me.wait-- > 0) continue;
      const say = act(me), wish = me === G.hero ? order(G) : hunt(S, G, me);
      if (!wish) { me.wait = me === G.hero ? 0 : 6; continue; }
      const foe = taken(G, me, wish[0], wish[1]);
      if (foe && (me === G.hero) !== (foe === G.hero)) {
        const roll = 1 + Math.floor(S.random() * 6), hit = roll >= me.rule.needs, harm = hit ? 1 + Math.floor(S.random() * 3) : 0, before = foe.chips;
        foe.chips = Math.max(0, before - harm); me.wait = me.rule.blow; if (foe.chips <= 0) { foe.rest = 0; if (me === G.hero) { G.out++; } }
        say({ k: 'blow', foe: foe.id, at: [foe.x, foe.y], from: [me.x, me.y], roll, needs: me.rule.needs, hit, harm, before, left: foe.chips });
      } else if (!foe) {
        const from = [me.x, me.y]; [me.x, me.y] = wish; me.wait = me.rule.step;
        const shown = me === G.hero || me.shown;
        if (shown) say({ k: 'step', from, to: wish });
        if (me === G.hero) { const fresh = look(G); if (fresh) did.push({ k: 'tiles', who: 0, n: fresh }); if (wish[0] === G.stairs[0] && wish[1] === G.stairs[1]) { did.push({ k: 'stairs', who: 0 }); return did; } }
      } else me.wait = 3;
      // a piece the knight cannot see stands off the board
      G.imps.forEach((p) => { const now = p.chips > 0 && Boolean(G.now[cell(p.x, p.y)]); if (p.chips > 0 && now !== p.shown) { p.shown = now; did.push({ k: now ? 'appear' : 'vanish', who: p.id, to: [p.x, p.y] }); } });
    }
    return did;
  }
  function hunt(S, G, me) {
    if (S.peek || sees(G, me, G.hero)) me.know = [G.hero.x, G.hero.y];
    if (me.know && (me.know[0] !== me.x || me.know[1] !== me.y)) return Math.abs(G.hero.x - me.x) + Math.abs(G.hero.y - me.y) === 1 ? [G.hero.x, G.hero.y] : downhill(G, me, field(G, [me.know], (x, y) => { const p = taken(G, me, x, y); return p && p !== G.hero; }));
    me.know = null;
    const way = WAYS[Math.floor(S.random() * 4)], x = me.x + way[0], y = me.y + way[1];
    return S.random() < 0.4 && !isWall(G, x, y) && !taken(G, me, x, y) ? [x, y] : null;
  }
  // The knight when nobody plays: hit what is close, look behind the next corner, then take the stairs.
  function explore(G) {
    const { hero } = G, close = G.imps.filter((p) => p.chips > 0 && p.shown);
    const beside = close.find((p) => Math.abs(p.x - hero.x) + Math.abs(p.y - hero.y) === 1); if (beside) return [beside.x, beside.y];
    if (close.length) { const go = downhill(G, hero, field(G, close.map((p) => [p.x, p.y]))); if (go) return go; }
    const dark = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (!G.seen[cell(x, y)] && !isWall(G, x, y)) dark.push([x, y]);
    return downhill(G, hero, field(G, dark.length > 6 ? dark : [G.stairs]));
  }
  function ordered(S) {
    return (G) => {
      const { hero } = G, key = S.keyWay; if (key) { const x = hero.x + key[0], y = hero.y + key[1]; if (!S.keyHeld) S.keyWay = null; return isWall(G, x, y) ? null : [x, y]; }
      if (!S.goal) return null;
      const foe = S.goal.id ? G.imps[S.goal.id - 1] : null; if (foe) { if (foe.chips <= 0 || !foe.shown) { S.goal = null; return null; } S.goal.x = foe.x; S.goal.y = foe.y; }
      if (S.goal.x === hero.x && S.goal.y === hero.y) { S.goal = null; return null; }
      if (foe && Math.abs(foe.x - hero.x) + Math.abs(foe.y - hero.y) === 1) { if (!S.live) S.goal = null; return [foe.x, foe.y]; }
      const go = downhill(G, hero, field(G, [[S.goal.x, S.goal.y]])); if (!go) S.goal = null; return go;
    };
  }

  // ---------------------------------------------------------------- the table
  const at = (x, y) => [x - (COLS - 1) / 2, y - (ROWS - 1) / 2], CHIP = 0.085;
  const TRAY = (id) => [-2.2 + (id - 1) * 1.1, -4.75], DISH = [6.75, -0.1], HEAP = [-6.7, 0.9];
  // How the gloves are held: bend of the fingers and the thumb, then the turn of the whole hand.
  const POSE = {
    open: { curl: 0.55, thumb: 0.35, pitch: -0.62, roll: 0, spread: 0.12 }, grip: { curl: 1.0, thumb: 1.0, pitch: -0.95, roll: 0, spread: -0.05 }, fist: { curl: 2.5, thumb: 1.3, pitch: -0.25, roll: 0.5, spread: 0 },
    flat: { curl: 0.30, thumb: 0.1, pitch: -0.16, roll: 0, spread: 0.10 }, palm: { curl: 0.35, thumb: 0.2, pitch: 0.1, roll: 2.6, spread: 0.2 },
  };
  const REST = [[4.7, 0.10, -3.95], [-4.7, 0.10, -3.95]];
  const mixPose = (a, b, u) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k], u)]));
  // A track is a list of [moment, place, pose, lift]. The hand eases from one to the next in an arc.
  function follow(track, u) {
    let k = 1; while (k < track.length - 1 && u > track[k][0]) k++;
    const a = track[k - 1], b = track[k], v = ease((u - a[0]) / (b[0] - a[0] || 1)), p = a[1].map((q, i) => lerp(q, b[1][i], v)); p[1] += Math.sin(v * Math.PI) * (b[3] || 0);
    return { tip: p, pose: mixPose(POSE[a[2]] || a[2], POSE[b[2]] || b[2], v) };
  }
  const topOf = (S, id) => { const p = S.pieces[id]; return [p.x, p.chips * CHIP + 1.0, p.z]; };

  // Sets up one event to be carried out by the gloves: where they go, what moves, and what happens when.
  function byHand(S, e) {
    const R0 = [0, S.hands[0].tip, S.hands[0].pose], L0 = [0, S.hands[1].tip, S.hands[1].pose], me = S.pieces[e.who], job = { e, u: 0, long: 1, right: null, left: null, marks: [], move: null };
    const top = me && topOf(S, e.who), over = (p, h) => [p[0], p[1] + h, p[2]];
    if (e.k === 'step' || e.k === 'appear') {
      const [x, z] = at(...e.to), from = [me.x, me.z], y = me.chips * CHIP;
      job.long = e.k === 'step' ? 1.15 : 1.25; job.right = [R0, [0.34, top, 'grip', 0.5], [0.80, [x, y + 1.0, z], 'grip', 0.55], [1, [x, y + 1.7, z - 0.3], 'open']];
      job.marks = [[0.34, () => { turnTo(me, x - from[0], z - from[1]); }], [0.80, () => { me.board = true; if (e.who === 0) show(S); }]]; job.move = [0.34, 0.80, from, [x, z], 0.55];
      job.card = e.k === 'step' ? { who: me.name, what: 'walks one square' } : { who: 'Umpire', what: 'puts an imp on the board: the knight can see it' };
    }
    if (e.k === 'vanish') { const to = TRAY(e.who); job.long = 1.1; job.right = [R0, [0.34, top, 'grip', 0.5], [0.80, [to[0], me.chips * CHIP + 1.0, to[1]], 'grip', 0.8], [1, [to[0], 2, to[1]], 'open']]; job.move = [0.34, 0.80, [me.x, me.z], to, 0.8]; job.marks = [[0.8, () => { me.board = false; }]]; job.card = { who: 'Umpire', what: 'takes an imp away: the knight lost sight of it' }; }
    if (e.k === 'blow') {
      const foe = S.pieces[e.foe], fall = topOf(S, e.foe), dx = foe.x - me.x, dz = foe.z - me.z, bump = [me.x + dx * 0.42, me.z + dz * 0.42], end = e.harm ? 1 : 0.72;
      job.long = (e.harm ? 3.9 : 2.9) + (e.left ? 0 : 0.7); const cut = (v) => v / (e.harm ? (e.left ? 1 : 1.15) : 0.76);
      job.right = [R0, [cut(0.12), top, 'grip', 0.5], [cut(0.24), [bump[0], top[1], bump[1]], 'grip', 0.1], [cut(0.34), top, 'grip', 0.1], [cut(0.42), over(top, 0.8), 'open']];
      job.left = [L0, [cut(0.12), [DISH[0] - 0.5, 1.5, DISH[1] - 0.9], 'fist', 0.6], [cut(0.22), [DISH[0] - 0.3, 1.2, DISH[1] - 1.1], 'fist', 0.3], [cut(0.30), [DISH[0] - 0.5, 1.5, DISH[1] - 0.8], 'fist', 0.2], [cut(0.37), [DISH[0] - 0.1, 1.0, DISH[1] - 0.4], 'open'], [cut(0.62), [DISH[0] - 0.6, 1.2, DISH[1] - 1.7], 'flat', 0.2]];
      job.lunge = [cut(0.12), cut(0.24), cut(0.34), dx * 0.42, dz * 0.42];
      job.marks = [[cut(0.03), () => { turnTo(me, dx, dz); turnTo(foe, -dx, -dz); }], [cut(0.24), () => { bang(S, foe, 0.35); }], [cut(0.34), () => throwDice(S, e, 0.9 / S.pace, S.hands[1].tip)]];
      if (e.harm) {
        const side = [fall[0], foe.chips * CHIP * 0.7 + 0.12, fall[2]];
        job.right.push([cut(0.70), side, 'grip', 0.4], [cut(0.90), [HEAP[0], 0.9, HEAP[1]], 'grip', 0.9], [cut(0.99), [HEAP[0] + 0.6, 1.5, HEAP[1] - 0.8], 'open']);
        job.marks.push([cut(0.70), () => { foe.chips = e.left; job.hold = e.before - e.left; foe.flash = 1; }], [cut(0.90), () => { spill(S, S.hands[0].tip, job.hold, e.foe, [0, 0, 0]); job.hold = 0; if (!e.left) { S.fall = 1; knock(S, e.foe); } }]);
      }
      job.right.push([Math.max(1, cut(1) + 0.001), end === 1 ? [HEAP[0] + 0.9, 1.6, HEAP[1] - 1] : over(top, 1), 'open']);
      job.card = { blow: e, who: me.name, cuts: [0, cut(0.40), cut(0.62), cut(0.70), cut(0.92)] };
    }
    if (e.k === 'tiles') { job.long = 0.55; const hero = S.pieces[0]; job.left = [L0, [0.5, [hero.x - 1.2, 0.9, hero.z - 0.9], 'flat', 0.3], [1, [hero.x + 1.3, 1.1, hero.z - 0.9], 'flat', 0.2]]; job.marks = [[0.1, () => show(S)]]; job.card = { who: 'Umpire', what: 'turns up the squares the knight can see' }; }
    if (e.k === 'stairs') { job.long = 1.4; job.marks = [[0.55, () => { S.next = 1; }]]; job.card = { who: 'Knight', what: 'takes the stairs to the next room' }; job.right = [R0, [0.5, top, 'grip', 0.4], [1, over(top, 1.6), 'grip']]; job.move = [0.5, 1, [me.x, me.z], [me.x, me.z], 1.5]; }
    if (e.k === 'back') { job.long = 0.01; job.marks = [[0, () => rise(S, e.who)]]; }
    return job;
  }
  // The same event without anybody to carry it out: pieces move on their own for as many turns as the action takes.
  function alone(S, e) {
    const me = S.pieces[e.who];
    if (e.k === 'step') { const [x, z] = at(...e.to), long = (me.rule.step + 1) / S.rate; me.walk = { t: 0, long, from: [me.x, me.z], to: [x, z] }; turnTo(me, x - me.x, z - me.z); if (e.who === 0) show(S); S.card = { who: me.name, what: 'walks one square', t: 0 }; }
    if (e.k === 'tiles') show(S);
    if (e.k === 'appear') { [me.x, me.z] = at(...e.to); me.walk = null; me.board = true; me.pop = 0; }
    if (e.k === 'vanish') { [me.x, me.z] = TRAY(e.who); me.walk = null; me.board = false; me.pop = 0; }
    if (e.k === 'blow') {
      const foe = S.pieces[e.foe], dx = foe.x - me.x, dz = foe.z - me.z; turnTo(me, dx, dz); if (e.foe) turnTo(foe, -dx, -dz);
      me.hit = { t: 0, long: 0.28, dx: dx * 0.45, dz: dz * 0.45 }; throwDice(S, e, 0.22, [DISH[0], 0.9, DISH[1]]); S.card = { blow: e, who: me.name, t: 0 };
      if (e.harm) { const lost = e.before - e.left; foe.chips = e.left; foe.flash = 1; bang(S, foe, 1); spill(S, [foe.x, 0.4, foe.z], lost, e.foe, [dx * 2.4, 3.4, dz * 2.4]); if (!e.left) knock(S, e.foe); if (!e.foe) S.shake = 0.1; } else bang(S, foe, 0.3);
    }
    if (e.k === 'stairs') S.next = 0.6;
    if (e.k === 'back') rise(S, e.who);
  }
  function rise(S, id) { const p = S.pieces[id]; [p.x, p.z] = TRAY(id); Object.assign(p, { board: false, chips: IMP.chips, down: 0, gone: false, pop: 0, walk: null }); }
  function knock(S, id) { S.pieces[id].down = 0.001; }
  function turnTo(p, dx, dz) { if (dx || dz) p.face = Math.atan2(-dz, dx); }
  function show(S) { const { G } = S; const hero = S.pieces[0]; for (let k = 0; k < COLS * ROWS; k++) if (G.seen[k] && !S.tiles[k].up) { const [x, z] = at(k % COLS, Math.floor(k / COLS)); S.tiles[k].up = true; S.tiles[k].t = -Math.hypot(x - hero.x, z - hero.z) * 0.06; } }
  function bang(S, foe, power) { S.sparks.push({ x: foe.x, z: foe.z, y: foe.chips * CHIP + 0.5, t: 0, power, seed: S.sparks.length + S.t }); }
  function throwDice(S, e, long, from) { S.dice = { t: 0, long, from: [...from], face: [e.roll, e.harm || 1], red: e.hit, yaw: [S.look() * TAU, S.look() * TAU], to: [[DISH[0] - 0.36 + S.look() * 0.1, DISH[1] - 0.18 + S.look() * 0.2], [DISH[0] + 0.36 - S.look() * 0.1, DISH[1] + 0.2 - S.look() * 0.2]] }; }
  function spill(S, [x, y, z], n, id, [vx, vy, vz]) { for (let k = 0; k < n; k++) { const j = () => S.look() - 0.5; S.loose.push({ x: x + j() * 0.2, y: y + k * 0.1, z: z + j() * 0.2, vx: vx + j() * 1.6, vy: vy + j(), vz: vz + j() * 1.6, spin: j() * 14, a: j() * 3, yaw: j() * 6, red: id > 0, t: 0, land: 0.05 + 0.06 * Math.floor(S.look() * 3) }); } if (S.loose.length > 70) S.loose.splice(0, S.loose.length - 70); }

  function setUp(S) {
    const { G } = S; S.jobs = []; S.job = null; S.goal = null; S.dice ||= null;
    S.pieces = [G.hero, ...G.imps].map((p) => { const [x, z] = p.id ? TRAY(p.id) : at(p.x, p.y); return { id: p.id, rule: p.rule, name: p.rule.name, x, z, y: 0, chips: p.chips, face: p.id ? -Math.PI / 2 : 0, yaw: p.id ? -Math.PI / 2 : 0, board: !p.id, flash: 0, down: 0, pop: 0 }; });
    S.tiles = Array.from({ length: COLS * ROWS }, (_, k) => ({ up: false, t: 0, turn: 0, lit: 0, seed: U.hash(k, G.room, 5) })); show(S);
  }

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ wood: '#6e4830', edge: '#5a3220', stone: '#a79c94', stone2: '#8b8182', back: '#26304f', gold: '#e0a63a', brass: '#b8863a', wall: '#8f8794', wall2: '#6d6678', ivory: '#f3e6cc', steel: '#aebdd0', dark: '#1a1620', blue: '#2f62b8', blue2: '#234a92', red: '#c5312c', red2: '#7f1f2c', skin: '#a8243a', skin2: '#7a1632', horn: '#f0d9b0', glove: '#f7f2e8', felt: '#1f5a48', wax: '#f4e3c0', eye: '#ffd23a', sleeve: '#2b2352' }).map(([k, v]) => [k, light(v)]));

  function tileShape() {
    const s = new Glow.Solid(); s.box(0, -0.06, 0, 0.965, 0.12, 0.965, TINT.stone, { bevel: 0.035 });
    s.middle = [0, 0, 0]; const y = -0.1215, q = (r) => [[r, y, 0], [0, y, r], [-r, y, 0], [0, y, -r]];
    s.face([[-0.45, y + 0.0005, -0.45], [0.45, y + 0.0005, -0.45], [0.45, y + 0.0005, 0.45], [-0.45, y + 0.0005, 0.45]], TINT.back, 0.02); s.face(q(0.30).map(([a, b, c]) => [a, b - 0.001, c]), TINT.gold, 0.12); s.face(q(0.235).map(([a, b, c]) => [a, b - 0.002, c]), TINT.back, 0.02); s.face(q(0.10).map(([a, b, c]) => [a, b - 0.003, c]), TINT.gold, 0.12);
    return s.build();
  }
  function wallShape() { const s = new Glow.Solid(); for (const [x, y, z, w, d] of [[-0.24, 0.15, -0.2, 0.46, 0.5], [0.24, 0.15, -0.24, 0.46, 0.44], [-0.2, 0.15, 0.27, 0.54, 0.4], [0.28, 0.15, 0.22, 0.38, 0.5], [0, 0.45, 0.24, 0.92, 0.44], [-0.26, 0.45, -0.24, 0.42, 0.46], [0.22, 0.45, -0.24, 0.5, 0.46]]) s.box(x, y, z, w, 0.29, d, y > 0.3 ? TINT.wall : TINT.wall2, { bevel: 0.05 }); return s.build(); }
  function chipShape() { const s = new Glow.Solid(); s.turned([[0.36, 0], [0.385, 0.018], [0.385, CHIP - 0.024], [0.36, CHIP - 0.006], [0.25, CHIP - 0.006], [0.24, CHIP - 0.018], [0, CHIP - 0.018]], 24, [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1], [0.55, 0.55, 0.55]], { smooth: false }); return s.build(); }
  function dieShape(faces) {
    const s = new Glow.Solid(), r = 0.27; s.box(0, 0, 0, r * 2, r * 2, r * 2, [1, 1, 1], { bevel: 0.05 });
    const spots = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
    SIDES.forEach((n, i) => { const a = n[0] ? [0, 1, 0] : [1, 0, 0], b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]; for (const [u, v] of spots[faces[i]]) s.face(Array.from({ length: 10 }, (_, k) => { const t = k / 10 * TAU, p = u * 0.135 + Math.cos(t) * 0.055, q = v * 0.135 + Math.sin(t) * 0.055; return [0, 1, 2].map((j) => n[j] * (r + 0.002) + a[j] * p + b[j] * q); }), [0.012, 0.01, 0.016]); });
    return s.build();
  }
  const SIDES = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]], WHITE_DIE = [1, 6, 2, 5, 3, 4], RED_DIE = [1, 1, 2, 2, 3, 3];
  const ball = (s, x, y, z, r, tint, { tall = 1, glow = 0, n = 14 } = {}) => s.turned(Array.from({ length: 9 }, (_, k) => { const a = (k / 8 - 0.5) * Math.PI; return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r * tall]; }), n, tint, { x, z, glow });
  // Both pieces look along +x.
  function knightShape() {
    const s = new Glow.Solid();
    s.turned([[0.33, 0], [0.35, 0.03], [0.35, 0.09], [0.28, 0.12]], 24, [TINT.brass, TINT.brass, TINT.gold], { smooth: false });
    s.turned([[0.29, 0.10], [0.27, 0.16], [0.21, 0.38], [0.20, 0.52], [0.23, 0.62], [0.13, 0.70]], 18, [TINT.gold, TINT.blue2, TINT.blue, TINT.blue, TINT.steel, TINT.steel]);
    s.turned([[0.215, 0.40], [0.225, 0.42], [0.215, 0.46]], 18, TINT.gold, { smooth: false });
    ball(s, 0, 0.84, 0, 0.19, TINT.steel, { tall: 1.12 }); s.turned([[0.195, 0.72], [0.215, 0.74], [0.195, 0.77]], 16, TINT.gold, { smooth: false });
    s.box(0.16, 0.86, 0, 0.09, 0.05, 0.24, TINT.dark, { bevel: 0.012 }).box(0.17, 0.80, 0, 0.07, 0.13, 0.03, TINT.gold, { bevel: 0.01 }); for (const z of [-0.055, 0.055]) s.box(0.205, 0.862, z, 0.012, 0.03, 0.035, [0.9, 0.95, 1], { bevel: 0.004, glow: 1.4 });
    for (let k = 0; k < 7; k++) { const a = k / 6; ball(s, 0.05 - a * 0.33, 1.10 + Math.sin(a * 2.3) * 0.11 - a * 0.17, 0, 0.075 + 0.025 * Math.sin(a * 3), k % 2 ? TINT.red : [0.72, 0.06, 0.05], { n: 8, tall: 1.15 }); }
    s.move(0.13, 0, -0.27, 0.25); s.turned([[0.0, -0.02], [0.20, 0], [0.21, 0.03], [0.17, 0.05]], 4, TINT.gold); s.move();
    // the shield on one arm, the sword in the other hand
    const shield = (r, out, tint, glow) => { s.middle = [0.1, 0.45, 0]; s.face([[-0.16, 0.20], [0.16, 0.20], [0.16, -0.02], [0, -0.24], [-0.16, -0.02]].map(([a, b]) => [0.13 + a * r, 0.45 + b * r, -0.27 - out]), tint, glow); s.middle = [0, 0, 0]; };
    s.box(0.13, 0.50, -0.25, 0.28, 0.24, 0.04, TINT.gold, { bevel: 0.01 }); shield(1.05, 0.01, TINT.gold, 0); shield(0.86, 0.016, TINT.red, 0); s.box(0.13, 0.46, -0.29, 0.05, 0.28, 0.012, TINT.ivory, { bevel: 0.003 }).box(0.13, 0.51, -0.29, 0.2, 0.05, 0.012, TINT.ivory, { bevel: 0.003 });
    s.box(0.16, 0.50, 0.24, 0.2, 0.10, 0.10, TINT.steel, { bevel: 0.03 }).box(0.27, 0.50, 0.24, 0.05, 0.16, 0.05, TINT.brass, { bevel: 0.01 }).box(0.27, 0.60, 0.24, 0.07, 0.045, 0.24, TINT.gold, { bevel: 0.01 }).box(0.27, 0.89, 0.24, 0.025, 0.56, 0.09, [0.75, 0.85, 1], { bevel: 0.012, glow: 0.12 });
    return s.build();
  }
  function impShape() {
    const s = new Glow.Solid();
    s.turned([[0.33, 0], [0.35, 0.03], [0.35, 0.09], [0.28, 0.12]], 24, [TINT.dark, TINT.dark, TINT.red2], { smooth: false });
    s.turned([[0.14, 0.10], [0.24, 0.18], [0.27, 0.30], [0.22, 0.44], [0.12, 0.52]], 16, [TINT.skin2, TINT.skin, TINT.skin, TINT.skin, TINT.skin2]); ball(s, 0.10, 0.29, 0, 0.19, [0.75, 0.32, 0.17], { tall: 0.95 });
    ball(s, 0.02, 0.68, 0, 0.25, TINT.skin, { tall: 0.88 }); ball(s, 0.24, 0.62, 0, 0.055, TINT.skin2);
    for (const q of [-1, 1]) {
      for (let k = 0; k < 6; k++) { const a = k / 5; ball(s, -0.02 - a * 0.05, 0.84 + a * 0.24, q * (0.13 + Math.sin(a * 2.4) * 0.12), 0.062 * (1 - a * 0.75), a > 0.5 ? TINT.horn : [0.5, 0.28, 0.2], { n: 7 }); }
      s.middle = [0, 0.7, q * 0.2]; s.face([[-0.02, 0.62, q * 0.21], [0.02, 0.76, q * 0.21], [-0.10, 0.80, q * 0.46]], TINT.skin2);
      ball(s, 0.205, 0.72, q * 0.095, 0.062, TINT.eye, { glow: 1.5, n: 10 }); ball(s, 0.255, 0.72, q * 0.088, 0.024, [0.01, 0.0, 0.0], { n: 7, tall: 1.6 }); s.box(0.21, 0.80, q * 0.10, 0.06, 0.03, 0.14, TINT.skin2, { bevel: 0.01 });
      ball(s, 0.17, 0.40, q * 0.25, 0.07, TINT.skin2, { n: 8 }); s.middle = [0.2, 0.6, q * 0.08]; s.face([[0.245, 0.555, q * 0.05], [0.235, 0.555, q * 0.11], [0.26, 0.49, q * 0.08]], TINT.ivory, 0.2); s.middle = [0, 0, 0];
    }
    s.middle = [0, 0, 0]; s.box(0.20, 0.48, 0.27, 0.03, 0.85, 0.03, TINT.wood, { bevel: 0.006 }); for (const z of [-0.075, 0, 0.075]) s.box(0.20, 0.97, 0.27 + z, 0.025, 0.16, 0.025, TINT.gold, { bevel: 0.006, top: 0.3 }); s.box(0.20, 0.90, 0.27, 0.03, 0.03, 0.19, TINT.gold, { bevel: 0.006 });
    return s.build();
  }
  function furniture() {
    const s = new Glow.Solid();
    // the board's frame, the shelf where hidden pieces wait, the dish for the dice
    const w = COLS / 2 + 0.16, d = ROWS / 2 + 0.16; for (const q of [-1, 1]) s.box(0, -0.1, q * d, w * 2 + 0.3, 0.3, 0.26, TINT.edge, { bevel: 0.05 }).box(q * w, -0.1, 0, 0.26, 0.3, d * 2, TINT.edge, { bevel: 0.05 }); for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(a * w, -0.06, b * d, 0.36, 0.34, 0.36, TINT.brass, { bevel: 0.06 });
    s.box(0, -0.2, -4.75, 6.1, 0.12, 0.95, TINT.felt, { bevel: 0.03 }).box(0, -0.16, -4.24, 6.2, 0.16, 0.10, TINT.edge, { bevel: 0.03 }).box(0, -0.16, -5.26, 6.2, 0.16, 0.10, TINT.edge, { bevel: 0.03 });
    s.turned([[0.95, -0.24], [1.05, -0.02], [1.0, 0.02], [0.92, -0.02], [0.86, -0.16], [0, -0.16]], 36, [TINT.edge, TINT.edge, TINT.brass, TINT.edge, TINT.felt, TINT.felt], { x: DISH[0], z: DISH[1], smooth: false });
    for (const [x, z, tall] of CANDLES) { s.turned([[0.62, -0.24], [0.66, -0.15], [0.30, -0.10], [0.26, 0.02]], 20, TINT.brass, { x, z }); s.turned([[0.25, 0], [0.24, tall * 0.7], [0.27, tall * 0.86], [0.235, tall], [0.16, tall - 0.05], [0, tall - 0.06]], 16, TINT.wax, { x, z, glow: 0.10, wobble: (k, i) => (i > 1 ? 1 + 0.10 * U.hash(k, i, x) : 1) }); s.box(x, tall + 0.03, z, 0.03, 0.16, 0.03, TINT.dark, { bevel: 0.005 }); }
    return s.build();
  }
  const CANDLES = [[-6.6, -3.0, 1.25], [6.7, -3.3, 0.85], [-7.5, -1.9, 0.55]];

  // A glove: palm, three fingers, thumb and a rolled cuff, bent anew for every frame.
  const RING = 10;
  function gloveMesh(side) {
    const parts = [{ n: 9 }, { n: 10 }, { n: 10 }, { n: 10 }, { n: 9 }, { n: 7 }], count = parts.reduce((a, p) => a + p.n * RING, 0), pos = new Float32Array(count * 3), color = new Float32Array(count * 3), glow = new Float32Array(count), index = [];
    let start = 0; parts.forEach((p, i) => { p.start = start; for (let j = 0; j < p.n - 1; j++) for (let k = 0; k < RING; k++) { const a = start + j * RING + k, b = start + j * RING + (k + 1) % RING, c = a + RING, d = b + RING; index.push(a, c, b, b, c, d); } for (let j = 0; j < p.n * RING; j++) color.set(i === 5 ? (Math.floor(j / RING) < 2 ? TINT.gold : TINT.sleeve) : TINT.glove, (start + j) * 3); start += p.n * RING; });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(color, 3)); g.setAttribute('glow', new T.BufferAttribute(glow, 1)); g.setIndex(side > 0 ? index : index.map((_, k) => index[k - k % 3 + [0, 2, 1][k % 3]]));
    // a tube through points: [x, y, z, half height, half width], with y up and z across
    function tube(p, points) { points.forEach(([x, y, z, h, w, tx = 1, ty = 0, tz = 0], j) => { const len = Math.hypot(tx, tz) || 1, across = [-tz / len, 0, tx / len], up = [-(ty * tx) / 1, tx * tx + tz * tz, -(ty * tz) / 1], ul = Math.hypot(...up) || 1; for (let k = 0; k < RING; k++) { const a = k / RING * TAU, c = Math.cos(a) * w, s = Math.sin(a) * h, at3 = (p.start + j * RING + k) * 3; pos[at3] = x + across[0] * c + up[0] / ul * s; pos[at3 + 1] = y + up[1] / ul * s; pos[at3 + 2] = (z + across[2] * c + up[2] / ul * s) * side; } }); }
    const finger = (x, y, z, long, r, bend, out, first = 0) => { const list = [], steps = 9; let px = x, py = y, pz = z; for (let j = 0; j <= steps; j++) { const v = j / steps, a = -(first + bend * v ** 0.8), dir = [Math.cos(a) * Math.cos(out), Math.sin(a), Math.cos(a) * Math.sin(out)], end = v > 0.72 ? Math.sqrt(Math.max(0, 1 - ((v - 0.72) / 0.28) ** 2)) : 1, rr = r * (0.94 + 0.14 * Math.sin(v * Math.PI)) * Math.max(0.02, end); list.push([px, py, pz, rr, rr, ...dir]); px += dir[0] * long / steps; py += dir[1] * long / steps; pz += dir[2] * long / steps; } return list; };
    return { geometry: g, bend({ curl, thumb, spread }, taps = [0, 0, 0]) {
      tube(parts[0], [[-0.50, 0, 0, 0.03, 0.06], [-0.49, 0, 0, 0.15, 0.22], [-0.38, 0.01, 0, 0.18, 0.28], [-0.2, 0.02, 0.01, 0.20, 0.34], [0, 0.02, 0.01, 0.20, 0.37], [0.18, 0.01, 0, 0.18, 0.37], [0.32, 0, 0, 0.15, 0.34], [0.40, -0.01, 0, 0.09, 0.27], [0.43, -0.01, 0, 0.01, 0.05]]);
      [-0.235, 0, 0.235].forEach((z, i) => tube(parts[i + 1], finger(0.26, 0, z, 0.66 - Math.abs(i - 1) * 0.06, 0.128, curl * (1 + (i - 1) * -0.06) + taps[i], (i - 1) * spread, 0.12 + curl * 0.22)));
      tube(parts[4], finger(-0.10, -0.05, 0.24, 0.62, 0.125, thumb * 0.9, 0.95 - thumb * 0.75, 0.18 + thumb * 0.25).slice(0, 9));
      tube(parts[5], [[-0.40, 0, 0, 0.21, 0.29], [-0.47, 0, 0, 0.26, 0.34], [-0.55, 0, 0, 0.24, 0.31], [-0.56, 0, 0, 0.25, 0.32], [-0.85, 0, 0, 0.31, 0.38], [-1.3, 0, 0, 0.40, 0.48], [-5, 0, 0, 0.62, 0.70]]);
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    } };
  }
  const PINCH = [0.80, -0.36, 0.10], BIG = 1.45;

  // ---------------------------------------------------------------- stage
  const LENS = 30, EYE = [0, 14.4, 12.2], LOOK = [0, 0, -0.75];
  const basis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), [, fy, fz] = f.map((v) => v / len); return { fy, fz, zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  function ground(px, py) { const u = (px - W / 2) / (basis.zoom * VIEW / 2), v = (VIEW / 2 - py) / (basis.zoom * VIEW / 2), dy = basis.fy - v * basis.fz, dz = basis.fz + v * basis.fy, k = -EYE[1] / dy; return [u * k, EYE[2] + dz * k]; }
  const NIGHT = 'uniform float uTime; void main() { vec3 c = mix(vec3(0.035, 0.014, 0.010), vec3(0.004, 0.003, 0.008), smoothstep(0.6, 1.0, vAt.y)); gl_FragColor = vec4(c, 1.0); }';

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = (at - vec2(0.5, 0.52)) * vec2(1.0, 0.9); return pow(c, vec3(1.0, 1.02, 1.06)) * (1.0 - dot(q, q) * 1.5); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60), time = { value: 0 }; scene.add(Glow.cover(NIGHT, { uTime: time }));
    const sky = new T.HemisphereLight(0xffd9ae, 0x51304a, 0.8), key = new T.DirectionalLight(0xffc88e, 1.7); key.position.set(-5, 10, -4.5); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 7, bottom: -7, near: 1, far: 24 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; key.shadow.radius = 3;
    const flames = CANDLES.map(([x, z, tall]) => { const l = new T.PointLight(0xff9a3c, 20, 14, 1.5); l.position.set(x * 0.94, tall + 1.1, z + 0.4); return l; }), torch = new T.PointLight(0xffa445, 0, 7.5, 1.3); scene.add(sky, key, ...flames, torch);
    const solid = (geometry, options, Kind = T.Mesh, n) => { const mesh = new Kind(geometry, Glow.clay(options), n); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
    const top = new Glow.Solid(); top.box(0, -0.4, -1, 40, 0.32, 24, TINT.wood, { bevel: 0.02 });
    const table = solid(top.build(), { grain: 0.1, rough: 0.55, rim: [0.02, 0.01, 0], color: 'float pl = floor(vSpot.z / 1.9 + 0.35), run = noise2(vec2(vSpot.x * 0.55 + pl * 17.0, vSpot.z * 9.0)), fine = noise2(vec2(vSpot.x * 2.2 + pl * 7.0, vSpot.z * 46.0)); diffuseColor.rgb *= (0.50 + 0.55 * run + 0.28 * fine) * (0.86 + 0.28 * hash2(vec2(pl, 3.0))); diffuseColor.rgb *= 1.0 - 0.7 * smoothstep(0.022, 0.0, abs(fract(vSpot.z / 1.9 + 0.35) - 0.5 - 0.5 * sign(fract(vSpot.z / 1.9 + 0.35) - 0.5)));' }); table.castShadow = false;
    solid(furniture(), { grain: 0.25, scale: 5, rough: 0.6, rim: [0.12, 0.06, 0.02] });
    const many = (geometry, options, n) => { const mesh = solid(geometry, options, T.InstancedMesh, n); mesh.setColorAt(0, new T.Color(1, 1, 1)); return mesh; };
    const tiles = many(tileShape(), { grain: 0.42, scale: 5, rim: [0.02, 0.02, 0.02] }, COLS * ROWS), walls = many(wallShape(), { grain: 0.4, scale: 4, rim: [0.06, 0.05, 0.07] }, COLS * ROWS), chips = many(chipShape(), { grain: 0.06, scale: 0.01, rough: 0.5, rim: [0.1, 0.08, 0.04], color: 'float edge = step(0.30, length(vOwn.xz)) * step(0.35, fract(atan(vOwn.z, vOwn.x) * 0.9549)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.78, 0.62), step(0.30, length(vOwn.xz)) - edge);' }, 170);
    const skin = () => ({ grain: 0.08, scale: 0.01, rough: 0.55, rim: [0.34, 0.20, 0.10], uniforms: { uFlash: { value: 0 }, uLit: { value: 1 } }, color: 'diffuseColor.rgb = mix(diffuseColor.rgb * uLit, vec3(3.0, 2.0, 1.4), uFlash);' });
    const knight = knightShape(), imp = impShape(), pieces = Array.from({ length: 6 }, (_, k) => solid(k ? imp : knight, skin()));
    const dice = [solid(dieShape(WHITE_DIE), { grain: 0, rough: 0.35, color: 'diffuseColor.rgb *= vec3(0.92, 0.86, 0.72);' }), solid(dieShape(RED_DIE), { grain: 0, rough: 0.35, color: 'diffuseColor.rgb = diffuseColor.r > 0.5 ? vec3(0.62, 0.03, 0.03) : vec3(0.9, 0.8, 0.6);' })];
    const gloves = [1, -1].map((side) => { const g = gloveMesh(side), mesh = solid(g.geometry, { grain: 0.07, scale: 5, rough: 0.85, rim: [0.30, 0.20, 0.14] }); return { ...g, mesh }; });
    const stairs = new T.PointLight(0x58c8ff, 0, 3.4, 1.5); scene.add(stairs);
    const lines = Glow.lines(260, W, VIEW), dots = Glow.sprites(700); scene.add(lines, dots);
    return (stage = { view, scene, camera, time, sky, key, flames, torch, stairs, tiles, walls, chips, pieces, dice, gloves, lines, dots });
  }

  const tmp = T && { m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), p: new T.Vector3(), s: new T.Vector3(), v: new T.Vector3(), up: new T.Vector3(0, 1, 0) };
  const FIRE = [3.0, 1.15, 0.22], HOT = [3.6, 2.4, 1.0], BLUE = [0.35, 1.5, 2.6], GOLD = [2.6, 1.6, 0.4], EYES = [3, 0.25, 0.1];

  function render(ctx, S) {
    const s = open();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { G, t } = S, { dots, lines } = s, dark = S.dark; s.time.value = t; dots.begin(); lines.begin();
    s.sky.intensity = lerp(0.85, 0.24, dark); s.key.intensity = lerp(1.75, 0.35, dark);
    s.flames.forEach((l, k) => { l.intensity = lerp(k === 2 ? 9 : 24, 9, dark) * (0.86 + 0.14 * U.noise1(t * 6, k + 3) + 0.06 * U.noise1(t * 17, k + 9)); });
    CANDLES.forEach(([x, z, tall], k) => { for (let q = 0; q < 6; q++) { const v = q / 5, sway = U.noise1(t * 2.4, k + 20) * 0.10 * v; dots.put(x + sway, tall + 0.14 + v * 0.34, z, 0.15 * (1 - v * 0.75), q < 2 ? HOT : FIRE, 0.62, DOT.glow, { tall: 1.8 }); } dots.put(x, tall + 0.3, z, 1.5, FIRE, 0.10); });

    // squares, walls and stairs
    const put = (mesh, k, x, y, z, rx, ry, rz, sx, sy, sz, tint) => { tmp.q.setFromEuler(tmp.e.set(rx, ry, rz)); tmp.m.compose(tmp.p.set(x, y, z), tmp.q, tmp.s.set(sx, sy, sz)); mesh.setMatrixAt(k, tmp.m); mesh.instanceColor.array.set(tint, k * 3); };
    let w = 0;
    S.tiles.forEach((q, k) => {
      const x = k % COLS, y = Math.floor(k / COLS), [px, pz] = at(x, y), v = ease(q.turn), lit = lerp(0.42, 1, q.lit), shade = (0.80 + 0.34 * q.seed) * lerp(1, lit, v), checker = (x + y) % 2 ? 1 : 0.86;
      put(s.tiles, k, px, Math.sin(v * Math.PI) * 0.7 - (1 - v) * 0.12, pz, (1 - v) * Math.PI, 0, 0, 1, 1, 1, [shade * checker, shade * checker, shade * checker]);
      if (G.map[y][x] === '#') { const up = ease((q.turn - 0.45) / 0.55); if (up > 0.01) put(s.walls, w++, px, 0, pz, 0, Math.floor(q.seed * 4) * Math.PI / 2, 0, 1, up, 1, [shade, shade, shade]); }
    });
    s.walls.count = w; for (const mesh of [s.tiles, s.walls]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    const [ex, ez] = at(...G.stairs), found = ease(S.tiles[cell(...G.stairs)].turn); s.stairs.position.set(ex, 0.6, ez); s.stairs.intensity = found * 7;
    if (found > 0) { for (let k = 0; k < 4; k++) dots.put(ex, 0.02 + k * 0.015, ez, 0.42 - k * 0.1, BLUE, 0.4 * found, DOT.square, { turn: Math.PI / 4 }); for (let k = 0; k < 9; k++) { const a = (t * 0.45 + k / 9) % 1; dots.put(ex + Math.sin(k * 2.4 + t) * 0.3, a * 1.3, ez + Math.cos(k * 2.4) * 0.25, 0.03, BLUE, Math.sin(a * Math.PI) * found, DOT.disc); } }
    if (S.goal && S.mine) { const [x, z] = at(S.goal.x, S.goal.y), r = 0.46 + 0.05 * Math.sin(t * 7); for (let k = 0; k < 24; k += 1) { const a = k / 24 * TAU, b = (k + 0.62) / 24 * TAU; lines.put([x + Math.cos(a) * r, 0.05, z + Math.sin(a) * r], [x + Math.cos(b) * r, 0.05, z + Math.sin(b) * r], 2.6, S.goal.id ? EYES : GOLD, 0.9); } }
    if (S.asks > 0) { const p = S.pieces[0]; for (const [dx, dy] of WAYS) if (!isWall(G, G.hero.x + dx, G.hero.y + dy)) { const a = 0.55 + 0.1 * Math.sin(t * 5), tip = [p.x + dx * (0.62 + a * 0.35), 0.06, p.z + dy * (0.62 + a * 0.35)]; for (const q of [1, -1]) lines.put(tip, [tip[0] - dx * 0.17 + dy * q * 0.17, 0.06, tip[2] - dy * 0.17 + dx * q * 0.17], 4, GOLD, S.asks); } }

    // pieces on their chips
    let c = 0; const RED = [0.62, 0.05, 0.05];
    const hero = S.pieces[0]; s.torch.position.set(hero.x + 0.5, 2.9, hero.z + 1.0); s.torch.intensity = dark * 17 * (0.9 + 0.1 * U.noise1(t * 8, 2));
    S.pieces.forEach((p, k) => {
      const mesh = s.pieces[k], show = !p.gone; mesh.visible = show; if (!show) return;
      const pop = p.pop < 1 ? ease(p.pop) : 1, y = p.chips * CHIP * pop + p.y, fall = ease(p.down * 2.2), u = mesh.material.uniforms, aside = !p.board && k > 0;
      mesh.position.set(p.x + p.ox + (p.fallX || 0) * fall, y + fall * 0.2, p.z + p.oz); tmp.q.setFromEuler(tmp.e.set(0, p.yaw, 0)); mesh.quaternion.setFromAxisAngle(tmp.v.set(0, 0, 1), -p.lean - fall * 1.5).premultiply(tmp.q); mesh.scale.set(pop * (1 - p.squash * 0.5), pop * (1 + p.squash), pop * (1 - p.squash * 0.5));
      u.uFlash.value = clamp(p.flash, 0, 1) * 0.8; u.uLit.value = aside ? lerp(0.75, 0.4, dark) : 1; u.uShine.value = aside && S.peek ? 4 : 1;
      if (k && (p.board || S.peek)) for (const q of [-1, 1]) { const f = Math.cos(p.yaw), g = -Math.sin(p.yaw); dots.put(p.x + p.ox + f * 0.24 - g * q * 0.09, y + 0.72, p.z + p.oz + g * 0.24 + f * q * 0.09, 0.16, S.peek ? EYES : GOLD, (S.peek ? 0.8 : 0.3) * pop * (1 - fall)); }
      for (let j = 0; j < p.chips && c < 90; j++) put(s.chips, c++, p.x + (U.hash(j, k) - 0.5) * 0.045, j * CHIP * pop, p.z + (U.hash(j, k, 3) - 0.5) * 0.045, 0, U.hash(j, k, 4) * 6, 0, pop, pop, pop, k ? RED : [0.10, 0.22, 0.62]);
    });
    if (S.job?.hold) { const [x, y, z] = S.hands[0].tip; for (let j = 0; j < S.job.hold; j++) put(s.chips, c++, x, y - 0.12 - j * CHIP, z, 0.15, j, 0.1, 1, 1, 1, S.job.e.foe ? RED : [0.10, 0.22, 0.62]); }
    for (const q of S.loose) put(s.chips, c++, q.x, q.y, q.z, q.a, q.yaw, 0, 1, 1, 1, q.red ? RED : [0.10, 0.22, 0.62]);
    s.chips.count = c; s.chips.instanceMatrix.needsUpdate = true; s.chips.instanceColor.needsUpdate = true;

    // dice
    s.dice.forEach((mesh, k) => {
      const d = S.dice || { t: 1, long: 1, from: [0, 0, 0], to: [[DISH[0] - 0.3, DISH[1]], [DISH[0] + 0.3, DISH[1] + 0.1]], face: [6, 3], yaw: [0.3, 1], red: true }, v = clamp(d.t / d.long, 0, 1), go = 1 - (1 - v) ** 2, faces = k ? RED_DIE : WHITE_DIE, up = SIDES[faces.indexOf(d.face[k])];
      const hold = S.job?.e.k === 'blow' && !S.job.thrown && S.job.left; mesh.visible = !hold;
      mesh.position.set(lerp(d.from[0], d.to[k][0], go), lerp(d.from[1], 0.11, v) + Math.abs(Math.sin(v * Math.PI * 2.5)) * (1 - v) * 0.8, lerp(d.from[2], d.to[k][1], go));
      mesh.quaternion.setFromUnitVectors(tmp.v.set(...up), tmp.up); tmp.q.setFromEuler(tmp.e.set((1 - go) * 13, d.yaw[k], (1 - go) * -9)); mesh.quaternion.premultiply(tmp.q);
      if (v > 0.98 && !hold && S.card.blow) dots.put(mesh.position.x, 0.3, mesh.position.z, 0.55, k ? FIRE : GOLD, (k ? d.red : true) ? 0.22 : 0);
    });

    // gloves
    s.gloves.forEach(({ mesh, bend }, k) => {
      const h = S.hands[k], p = h.pose, idle = S.idle * S.drum; bend(p, [0, 1, 2].map((i) => idle * 0.35 * Math.max(0, Math.sin(t * 9 - i * 0.9 + k * 2))));
      const side = k ? -1 : 1; tmp.q.setFromEuler(tmp.e.set(0, -Math.PI / 2 + side * h.yaw, 0)); mesh.quaternion.setFromEuler(tmp.e.set(p.roll * side, 0, p.pitch, 'ZXY')).premultiply(tmp.q); mesh.scale.setScalar(BIG);
      tmp.v.set(PINCH[0], PINCH[1], PINCH[2] * side).multiplyScalar(BIG).applyQuaternion(mesh.quaternion); mesh.position.set(h.tip[0] - tmp.v.x, h.tip[1] - tmp.v.y, h.tip[2] - tmp.v.z);
      // at speed they leave a blur behind
      if (S.idle < 0.5 && S.pace > 2.5) (h.trail ||= []).forEach((q, i) => { dots.put(q[0], q[1] + 0.35, q[2] - 0.45, 0.62, [0.9, 0.8, 0.65], 0.14 * i / h.trail.length, DOT.puff, { turn: i }); });
      h.trail = [...(h.trail || []).slice(-7), [...h.tip]];
    });

    for (const f of S.sparks) { const age = f.t / 0.45, n = Math.round(6 + f.power * 16); dots.put(f.x, f.y, f.z, 0.2 + age * 0.8 * f.power, HOT, (1 - age) ** 2 * f.power, DOT.ring); for (let k = 0; k < n; k++) { const a = U.hash(k, Math.round(f.seed * 99)) * TAU, v = (0.4 + U.hash(k, 7)) * (0.5 + f.power); dots.put(f.x + Math.cos(a) * v * age, f.y + (0.5 + U.hash(k, 8)) * age - age * age * 1.3, f.z + Math.sin(a) * v * age, 0.045 * (1 - age * 0.6), k % 2 ? HOT : FIRE, 1 - age, DOT.disc); } }
    // dust in the candle light
    for (let k = 0; k < 40; k++) { const a = (U.hash(k, 1) + t * 0.008 * (1 + U.hash(k, 2))) % 1; dots.put((a - 0.5) * 16, 0.8 + U.hash(k, 3) * 3, (U.hash(k, 4) - 0.6) * 9 + Math.sin(t * 0.3 + k) * 0.4, 0.016, GOLD, 0.35 * Math.sin(a * Math.PI) * (0.6 + 0.4 * Math.sin(t + k * 2)), DOT.disc); }
    dots.end(); lines.end();
    const near = S.dark * 0.07, sh = S.shake; s.camera.position.set(EYE[0] + hero.x * near * 1.6 + Math.sin(t * 80) * sh, EYE[1] * (1 - near), EYE[2] * (1 - near) + Math.sin(t * 63) * sh); s.camera.lookAt(LOOK[0] + hero.x * near * 2, LOOK[1], LOOK[2] + hero.z * near * 1.5);
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.40, time: t });
  }

  // ---------------------------------------------------------------- the panel: the steps of the rule, and the dial
  const DIAL = { x0: 100, x1: 372, y: VIEW + 122 }, EYE_BOX = { x: 396, y: VIEW + 92, w: 232, h: 56 }, LIVE = 0.76;
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    const card = S.card, e = card.blow, x0 = 12, y = VIEW + 12, tall = 64, lit = card.lit ?? 0;
    const round = (x, yy, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, yy, w, h, r); };
    const steps = e ? [['Whose turn', card.who, C.ink], ['Roll to hit', `${e.roll}, needs ${e.needs}`, e.hit ? C.good : C.bad], ['Damage', e.hit ? String(e.harm) : 'none', e.hit ? C.ink : C.mute], ['Cross it off', e.hit ? `${e.before} to ${e.left}` : '', C.ink], ['At zero', e.left ? '' : 'off the board', C.yellow]] : [['Whose turn', card.who, C.ink]];
    const widths = e ? [104, 142, 88, 118, 132] : [104, 504]; let x = x0;
    (e ? steps : [steps[0], [null, card.what, C.ink]]).forEach(([label, value, tint], k) => {
      const w = widths[k], on = lit === k || (S.live && e && value) || (!e && k === 1), done = !e || lit >= k;
      round(x, y, w, tall, 10); ctx.fillStyle = on ? '#2c2a24' : C.bg2; ctx.fill(); if (on) { ctx.strokeStyle = C.yellow; ctx.lineWidth = 1.5; ctx.stroke(); ctx.lineWidth = 1; }
      if (label) U.text(ctx, label, x + 12, y + 24, C.mute, 14); if (done && value) { ctx.font = U.font(17, 600); const room = w - 22, wide = ctx.measureText(value).width; ctx.font = U.font(Math.min(17, 17 * room / wide), 600); ctx.fillStyle = tint; ctx.textAlign = 'left'; ctx.fillText(value, x + 12, y + (label ? 48 : 39)); } x += w + 8;
    });
    const u = S.dial, px = lerp(DIAL.x0, DIAL.x1, u), mark = lerp(DIAL.x0, DIAL.x1, LIVE);
    glove(ctx, 34, DIAL.y - 4, 1); U.text(ctx, 'by hand', 12, DIAL.y + 28, S.live ? C.mute : C.ink, 14);
    ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(DIAL.x0, DIAL.y); ctx.lineTo(DIAL.x1, DIAL.y); ctx.stroke(); ctx.strokeStyle = S.live ? C.info : C.yellow; ctx.beginPath(); ctx.moveTo(DIAL.x0, DIAL.y); ctx.lineTo(px, DIAL.y); ctx.stroke(); ctx.lineCap = 'butt'; ctx.lineWidth = 1;
    ctx.fillStyle = C.mute; ctx.fillRect(mark - 1, DIAL.y - 13, 2, 26); U.text(ctx, 'by itself', mark + 6, DIAL.y + 28, S.live ? C.ink : C.mute, 14);
    U.circle(ctx, px, DIAL.y, 15, C.ink); ctx.fillStyle = C.bg; for (const q of [-4, 0, 4]) ctx.fillRect(px + q - 0.75, DIAL.y - 5, 1.5, 10);
    const b = EYE_BOX; round(b.x, b.y, b.w, b.h, 10); ctx.fillStyle = C.bg2; ctx.fill(); ctx.strokeStyle = S.peek ? C.bad : C.line; ctx.stroke();
    round(b.x + 12, b.y + 17, 42, 22, 11); ctx.fillStyle = S.peek ? C.bad : C.line; ctx.fill(); U.circle(ctx, b.x + (S.peek ? 43 : 23), b.y + 28, 8, C.ink); U.text(ctx, S.peek ? 'Imps see you' : 'Imps see only', b.x + 66, b.y + 25, S.peek ? C.bad : C.ink, 15); U.text(ctx, S.peek ? 'through walls' : 'what is in sight', b.x + 66, b.y + 44, S.peek ? C.bad : C.ink, 15);
  }
  function glove(ctx, x, y) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(x - 11, y - 6, 20, 17, 7); ctx.fill(); for (const k of [0, 1, 2]) { ctx.beginPath(); ctx.roundRect(x - 11 + k * 7, y - 18 + Math.abs(k - 1) * 3, 6, 18, 3); ctx.fill(); } ctx.save(); ctx.translate(x + 10, y + 2); ctx.rotate(0.6); ctx.beginPath(); ctx.roundRect(-2, -9, 6, 14, 3); ctx.fill(); ctx.restore(); ctx.fillStyle = C.yellow; ctx.fillRect(x - 10, y + 12, 18, 3); }

  function press(S, m) {
    if (m.y > VIEW) {
      const b = EYE_BOX; if (m.x > b.x && m.y > b.y - 8) { S.peek = !S.peek; return; }
      if (m.y > VIEW + 84 && m.x < 390) { S.dragging = true; }
      return;
    }
    const [x, z] = ground(m.x, m.y - 6), gx = Math.round(x + (COLS - 1) / 2), gy = Math.round(z + (ROWS - 1) / 2); let foe = null, best = 0.85;
    for (const p of S.G.imps) if (p.chips > 0 && p.shown) { const q = S.pieces[p.id], d = Math.hypot(q.x - x, (q.z - 0.35 - z) * 0.8); if (d < best) { best = d; foe = p; } }
    if (foe) S.goal = { id: foe.id, x: foe.x, y: foe.y }; else if (inside(gx, gy) && !isWall(S.G, gx, gy)) S.goal = { id: 0, x: gx, y: gy }; S.keyWay = null;
  }

  define('tabletop-roots-of-video-games', {
    h: H, fidelity: 'playable',
    modelNote: 'One set of rules runs at every setting of the dial, with the same dice. This little dungeon and its numbers are made up for the demo. The idea of running a turn-based game at about twenty turns a second is how David Brevik described Diablo becoming real time. How long the gloves take is a guess at a brisk person, not a measurement.',
    play: { controls: 'tap a square or an imp', tap: 'Tap' },
    hint: 'The knight stands on a stack of chips: those are the hit points. The gloves are the umpire, who rolls the dice, crosses off chips and puts a piece on the board only when the knight can see it. Drag the dial: the gloves hurry, and at the mark the rules run by themselves. Nothing in the rules changes. By hand the game waits for your order, and by itself it does not. Tap a square to walk, an imp to fight, and the blue square to take the stairs. Arrow keys work too.',
    params: [{ k: 'tour', label: 'Turn the dial by itself', type: 'bool', v: true }],
    init() {
      const S = { t: 0, clock: 0, random: U.rng(20), look: U.rng(7), dial: 0, pace: 1, rate: TURNS, peek: false, dark: 0, idle: 0, drum: 1, asks: 0, shake: 0, mine: false, goal: null, hands: REST.map((tip) => ({ tip: [...tip], pose: { ...POSE.flat }, yaw: 0.15 })), sparks: [], loose: [], card: { who: 'Umpire', what: 'lays out the board' }, count: 0, speed: 0, next: 0, live: false };
      S.G = newGame(S, 0); setUp(S); return S;
    },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt; S.clock += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.goal = null; S.clock = 0; if (S.mine && !m.clicked) S.touched = false; }
      if (S.mine) {
        I.pinned = true; if (m.clicked) press(S, m); if (!m.down) S.dragging = false;
        if (S.dragging) { S.dial = clamp((m.x - DIAL.x0) / (DIAL.x1 - DIAL.x0), 0, 1); S.touched = true; }
        const keys = [['ArrowRight', 'KeyD'], ['ArrowDown', 'KeyS'], ['ArrowLeft', 'KeyA'], ['ArrowUp', 'KeyW']], hit = keys.findIndex((k) => k.some((c) => I.pressed.has(c))), held = keys.findIndex((k) => k.some((c) => I.keys.has(c)));
        S.keyHeld = held >= 0; if (hit >= 0) { S.keyWay = WAYS[hit]; S.goal = null; } else if (held >= 0 && S.live) S.keyWay = WAYS[held]; else if (S.live && held < 0) S.keyWay = null;
      } else if (P.tour) { const v = S.clock % 46; S.dial = v < 14 ? 0 : v < 22 ? ease((v - 14) / 8) * (LIVE - 0.02) : v < 23 ? lerp(LIVE - 0.02, 1, ease(v - 22)) : v < 43 ? 1 : 1 - ease((v - 43) / 3); }
      const live = S.dial >= LIVE; S.pace = 7 ** Math.min(1, S.dial / LIVE); S.rate = lerp(9, TURNS, clamp((S.dial - LIVE) / (0.96 - LIVE), 0, 1));
      if (live !== S.live) { S.live = live; if (live) { while (S.job || S.jobs.length) finish(S); S.debt = 0; } else S.pieces.forEach((p) => { if (p.walk) [p.x, p.z] = p.walk.to; p.walk = p.hit = null; }); }
      S.dark = toward(S.dark, live ? 1 : 0, live ? 3 : 4, dt); S.idle = toward(S.idle, live || (!S.job && S.asks > 0.5) ? 1 : 0, 4, dt);

      const { G } = S, order = S.mine ? ordered(S) : explore, before = G.turn; let waits = false;
      if (S.next > 0) { S.next -= dt * (live ? 1 : 3); if (S.next <= 0) { const chips = G.hero.chips > 0 ? Math.min(KNIGHT.chips, G.hero.chips + 4) : KNIGHT.chips; S.G = newGame(S, G.hero.chips > 0 ? G.room + 1 : G.room, chips); setUp(S); return; } }
      else if (live) { S.debt = Math.min(4, (S.debt || 0) + dt * S.rate); while (S.debt >= 1) { S.debt--; turn(S, G, order).forEach((e) => alone(S, e)); if (S.next > 0) break; } }
      else {
        let left = dt * S.pace;
        for (let guard = 0; guard < 60 && left > 0; guard++) {
          if (!S.job) {
            if (!S.jobs.length) {
              if (G.hero.chips <= 0) break;
              // an umpire skips the turns in which nobody has anything to do, and waits for an order
              for (let k = 0; k < 14 && !S.jobs.length; k++) { if (S.mine && G.hero.wait <= 0 && !order.peeked && !S.goal && !S.keyWay) { waits = true; break; } S.jobs = turn(S, G, order); }
              if (!S.jobs.length) break;
            }
            S.job = byHand(S, S.jobs.shift()); if (S.job.card) S.card = S.job.card;
          }
          const job = S.job, need = (1 - job.u) * job.long; job.u = Math.min(1, job.u + left / job.long); left -= need; playJob(S, job); if (job.u >= 1) S.job = null;
        }
      }
      S.asks = toward(S.asks, waits || (live && S.mine && !S.goal && !S.keyWay) ? 1 : 0, 6, dt); if (waits) S.card = { who: 'You', what: 'Your order? The game waits as long as you like' };
      S.count += G.turn - before; S.window = (S.window || 0) + dt; if (S.window > (live ? 0.5 : 2.5 / S.pace + 0.4)) { S.speed = lerp(S.speed, S.count / S.window, S.speed ? 0.6 : 1); S.count = 0; S.window = 0; }
      if (S.card.blow) S.card.lit = S.live ? 5 : S.card.cuts.findLastIndex((v) => (S.job?.u ?? 1) >= v);
      if (G.hero.chips <= 0 && S.next <= 0 && !S.job && !S.jobs.length) S.next = live ? 1.8 : 3.2;

      // whatever has no hand to guide it goes back to rest
      S.hands.forEach((h, k) => { const guided = !live && S.job && (k ? S.job.left : S.job.right); if (guided) return; const back = S.jobs.length && !live ? 0 : live ? 5 : 1.6 * Math.min(4, S.pace); h.tip = h.tip.map((v, i) => toward(v, REST[k][i], back, dt)); const q = 1 - Math.exp(-back * dt); h.pose = mixPose(h.pose, POSE.flat, q); });
      S.pieces.forEach((p, k) => {
        p.ox = p.oz = 0; p.lean = 0; p.squash = 0; p.pop = Math.min(1, p.pop + dt * 5); p.flash = Math.max(0, p.flash - dt * 5); if (live || !p.lift) p.y = 0; if (live) p.lift = 0; p.y = p.lift || 0;
        if (p.walk) { p.walk.t += dt; const v = clamp(p.walk.t / p.walk.long, 0, 1); p.x = lerp(p.walk.from[0], p.walk.to[0], v); p.z = lerp(p.walk.from[1], p.walk.to[1], v); p.y = Math.abs(Math.sin(v * Math.PI)) * 0.16; p.lean = 0.12; p.squash = Math.sin(v * TAU) * 0.05; if (v >= 1) p.walk = null; }
        if (p.hit) { p.hit.t += dt; const v = clamp(p.hit.t / p.hit.long, 0, 1), q = Math.sin(v * Math.PI); p.ox = p.hit.dx * q; p.oz = p.hit.dz * q; p.lean = 0.35 * q; if (v >= 1) p.hit = null; }
        if (S.job?.lunge && S.job.e.who === k) { const [a, b, c, dx, dz] = S.job.lunge, u = S.job.u, q = u < b ? ease((u - a) / (b - a)) : 1 - ease((u - b) / (c - b)); p.ox = dx * q; p.oz = dz * q; p.lean = 0.25 * q; }
        if (k && !p.board && !p.down) p.face = S.peek ? Math.atan2(-(S.pieces[0].z - p.z), S.pieces[0].x - p.x) : -Math.PI / 2;
        const d = ((p.face - p.yaw + Math.PI * 5) % TAU) - Math.PI; p.yaw += d * (1 - Math.exp(-14 * dt * Math.max(1, Math.min(4, S.pace * 0.5))));
        if (p.down) { p.down += dt; if (p.down > 1.1 && k) p.gone = true; }
      });
      S.tiles.forEach((q, k) => { if (q.up) { q.t += dt * (live ? 1.4 : Math.min(3, S.pace)); q.turn = clamp(q.t / 0.42, 0, 1); } q.lit = toward(q.lit, G.now[k], 6, dt); });
      if (S.dice) S.dice.t += dt;
      S.sparks.forEach((f) => { f.t += dt; }); S.sparks = S.sparks.filter((f) => f.t < 0.45); S.shake = toward(S.shake, 0, 9, dt);
      for (const q of S.loose) { if (q.done) continue; q.t += dt; q.vy -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.spin * dt; const floor = Math.abs(q.x) < COLS / 2 + 0.3 && Math.abs(q.z) < ROWS / 2 + 0.3 ? 0 : -0.24; if (q.y < floor && q.vy < 0) { q.y = floor; q.vy *= -0.32; q.vx *= 0.6; q.vz *= 0.6; q.spin *= 0.5; q.a *= 0.4; if (Math.abs(q.vy) < 0.6) { q.done = floor < 0 ? 1 : 0; q.a = 0; if (!q.done) { q.sweep = (q.sweep || 0) + dt * 40; } } } if (q.t > 1.6 && floor === 0) q.gone = true; }
      S.loose = S.loose.filter((q) => !q.gone);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); panel(ctx, S);
      const n = S.live ? S.rate : S.speed, text = n >= 3 ? String(Math.round(n)) : n.toFixed(1); pill(ctx, 12, 12, n ? `${text} turns a second` : 'By hand', { size: 18, color: S.live ? C.info : C.yellow }); if (!S.mine) pill(ctx, W - 12, 12, `Turn ${S.G.turn}`, { size: 16, align: 'right' });
      if (S.G.hero.chips <= 0) pill(ctx, W / 2, 180, 'No chips left. The knight is out', { size: 19, align: 'center', color: C.bad });
      U.captions = [{ color: S.peek ? C.bad : S.live ? C.info : C.yellow, caption: S.peek ? 'The imps now read what the rules hide from them. It is harder, but you cannot see why, so it feels unfair.' : S.live ? 'The same rules at twenty turns a second look like real time. Nobody is needed to carry them out, so the umpire has nothing to do.' : S.pace > 2.5 ? 'The umpire hurries, but every roll and every chip still costs somebody a moment.' : 'Every rule costs somebody a moment: roll, compare, take chips away, move the piece, decide what the knight can see.' }];
    },
  });

  function playJob(S, job) {
    const { u, move } = job, me = S.pieces[job.e.who];
    if (move) { const [a, b, from, to, high] = move, v = ease((u - a) / (b - a)); if (u >= a) { me.x = lerp(from[0], to[0], v); me.z = lerp(from[1], to[1], v); me.lift = Math.sin(v * Math.PI) * high; if (u >= b) me.lift = 0; } }
    if (job.right) Object.assign(S.hands[0], follow(job.right, u)); if (job.left) Object.assign(S.hands[1], follow(job.left, Math.min(1, u)));
    while (job.marks.length && u >= job.marks[0][0]) { job.marks.shift()[1](); if (S.dice && S.dice.t === 0) job.thrown = true; }
  }
  function finish(S) { const job = S.job || byHand(S, S.jobs.shift()); job.u = 1; playJob(S, job); S.job = null; S.pieces.forEach((p) => { p.lift = 0; }); }
})();
