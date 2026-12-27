// Principles of good level design. A house at night, open like a doll's house. A raccoon wants the cake in the attic and has
// to carry it home. Four questions from the checklist are switches on the level. After every switch 30 raccoons play the
// house, and what they did is the answer. You can play it too. The set comes from media/demo-art/rooms.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, OVER, soft, near, pill } = Levels;
  const W = U.W, H = 500, VIEW = 350, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the house as lines to walk on
  const UP = 3.1, TOP = 6.2, NODES = { L: [-9.9, 0], D: [-7.6, 0], a: [-4, 0], b: [3.9, 0], F: [7.6, 0], R: [9.9, 0], c: [-6.5, UP], e: [1.7, UP], d: [6.4, UP], t: [-5.6, TOP], g: [-1.2, TOP], f: [1.7, TOP], h: [4.2, TOP], i: [4.2, 10.1], j: [8.1, 6.4], k: [8.1, 0] };
  const WALK = 0, CLIMB = 1, FRONT = 2, HATCH = 3;
  const EDGES = [['L', 'D', WALK], ['D', 'a', WALK], ['a', 'b', WALK], ['b', 'F', WALK], ['F', 'k', HATCH], ['k', 'R', WALK], ['L', 'R', FRONT], ['a', 'c', WALK], ['b', 'd', WALK], ['c', 'e', WALK], ['e', 'd', WALK], ['e', 'f', CLIMB], ['t', 'g', WALK], ['g', 'f', WALK], ['f', 'h', WALK], ['h', 'i', HATCH], ['i', 'j', WALK], ['j', 'k', CLIMB]]
    .map(([p, q, kind]) => { const a = NODES[p], b = NODES[q]; return { p, q, a, b, kind, long: Math.hypot(b[0] - a[0], b[1] - a[1]) + (kind === FRONT ? 5 : 0), extra: kind === HATCH || q === 'j' || p === 'j', stairs: kind === WALK && a[1] !== b[1] && p !== 'i' }; });
  const AT = Object.fromEntries(Object.keys(NODES).map((n) => [n, EDGES.flatMap((e, k) => (e.p === n || e.q === n ? [k] : []))]));
  const place = (e, u) => { const { a, b } = EDGES[e]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; };
  const HIDE = [[-3.1, 0], [5.3, 0], [-3.3, UP], [0.75, UP], [3.1, UP], [0.55, TOP]], DOG = -0.35, CHEESE = DOG + 1.45, CAKE = -1.2;
  // The place on the lines that is nearest to a point.
  function nearest(x, y, on, floors) {
    let best = null, least = 1e9;
    EDGES.forEach((e, k) => { if (e.extra && !on || floors && (e.stairs || e.kind !== WALK || e.p === 'i')) return; const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], oy = e.kind === FRONT ? -0.9 : 0.4, u = clamp(((x - e.a[0]) * dx + (y - oy - e.a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - lerp(e.a[0], e.b[0], u), (y - oy - lerp(e.a[1], e.b[1], u)) * 1.5) + (e.stairs ? 0.25 : 0); if (d < least) { least = d; best = [k, u]; } });
    return best;
  }
  // The shortest way as a list of [edge, how far along it].
  function route(from, to, on) {
    if (from[0] === to[0]) return [to];
    const cost = {}, via = {}, open = new Set(); const start = EDGES[from[0]];
    cost[start.p] = from[1] * start.long; cost[start.q] = (1 - from[1]) * start.long; via[start.p] = [from[0], 0]; via[start.q] = [from[0], 1]; open.add(start.p); open.add(start.q);
    while (open.size) {
      let n = null; for (const m of open) if (n === null || cost[m] < cost[n]) n = m; open.delete(n);
      for (const k of AT[n]) { const e = EDGES[k]; if (e.extra && !on) continue; const m = e.p === n ? e.q : e.p, c = cost[n] + e.long; if (!(cost[m] <= c)) { cost[m] = c; via[m] = [k, e.p === m ? 0 : 1, n]; open.add(m); } }
    }
    const goal = EDGES[to[0]], p = (cost[goal.p] ?? 1e9) + to[1] * goal.long, q = (cost[goal.q] ?? 1e9) + (1 - to[1]) * goal.long; if (Math.min(p, q) > 1e8) return [];
    const list = [to]; let n = p < q ? goal.p : goal.q; while (n) { const v = via[n]; list.unshift([v[0], v[1]]); n = v[2]; }
    return list;
  }
  // Rooms: 0 to 2 below, 3 to 5 above, 6 the attic, -1 outside.
  const roomOf = (x, y, e) => (Math.abs(x) > 7.5 || EDGES[e].kind === FRONT || EDGES[e].kind === HATCH || EDGES[e].p === 'i' ? -1 : y > TOP - 0.4 ? 6 : (y > UP - 0.4 ? 3 : 0) + clamp(Math.floor((x + 7.5) / 5), 0, 2));
  const NEXT = [[1, 3], [0, 2], [1, 5], [0, 4], [3, 5, 6], [2, 4], [4]], MIDDLE = [[-4.2, 0], [0, 0], [4.2, 0], [-4.8, UP], [1.2, UP], [4.6, UP], [CAKE, TOP]], TO_CAKE = [3, 0, 5, 4, 6, 4, 6];

  // ---------------------------------------------------------------- one raccoon in one house
  const SEES = 4.3, RUN = 3.7, SHUT = 3.5, ROUND = 5.4;
  const dice = (w) => { const v = Math.sin((w.n += 1) * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function newWorld(seed, on, bot = true) {
    const w = { on, bot, n: seed * 91.7, t: 0, caught: 0, tries: [0, 0], nerve: 0, over: false, bark: 9, hop: 0 }; w.nerve = dice(w); w.t = dice(w) * 11; w.wish = dice(w); start(w); return w;
  }
  function start(w) {
    w.have = w.cheese = w.dark = false; w.at = [0, 0.12]; [w.x, w.y] = place(0, 0.12); w.path = []; w.dir = 1; w.hide = null; w.fling = 0; w.seen = new Set(); w.rooms = 0; w.room = -1; w.lurk = 0; w.wait = 0; w.way = null; w.still = 0; w.moved = 0; w.age = 0; w.darkness = 0; w.dare = false; w.act = 0; w.pick = null; w.dodge = false; w.looked = null; w.fresh = true;
    w.granny = { list: [[-6.0, UP], [6.0, UP]], k: 1, x: -6 + (w.t % 11), y: UP, dir: 1, stop: 0 };
  }
  const watchful = (w) => (w.t % ROUND) > SHUT;                       // the dog has its eyes open
  const NIGHT = [[-6.5, UP], [-4.0, 0], [-6.7, 0], [1.2, 0]];           // she comes down the stairs and walks the hall
  const turns = (g) => { if (g.stop > 0) return true; const [x, y] = g.list[g.k]; if (y !== g.y || Math.abs(x - g.x) > 1.6) return false; const n = g.list[g.k + 1] || g.list[g.list === NIGHT ? 2 : 0]; return Math.sign(n[0] - x) !== g.dir; };
  function patrol(w, dt) {
    const g = w.granny; if (g.stop > 0) { g.stop -= dt; return; }
    const [x, y] = g.list[g.k], d = Math.hypot(x - g.x, y - g.y), v = (w.dark ? 1.7 : 1.35) * dt; if (Math.abs(x - g.x) > 0.02) g.dir = Math.sign(x - g.x);
    if (d <= v) { g.x = x; g.y = y; g.k = g.k + 1 < g.list.length ? g.k + 1 : g.list === NIGHT ? 2 : 0; const n = g.list[g.k]; g.stop = Math.sign(n[0] - x) !== g.dir ? 0.8 : 0; } else { g.x += ((x - g.x) / d) * v; g.y += ((y - g.y) / d) * v; }
  }
  const spot = (w) => HIDE.find(([x, y]) => Math.abs(w.x - x) < 0.34 && Math.abs(w.y - y) < 0.1);
  const go = (w, x, y) => { w.path = route(w.at, nearest(x, y + 0.4, w.on[1], true), w.on[1]); };
  function step(w, dt) {
    w.t += dt; w.age += dt; w.bark += dt; patrol(w, dt); w.darkness = near(w.darkness, w.dark ? 1 : 0, 5, dt);
    [w.x, w.y] = place(...w.at);
    if (w.fling > 0) { w.fling -= dt; if (w.fling <= 0) { const more = w.caught; start(w); w.caught = more; } return; }
    if (w.act > 0) { w.act -= dt; return; }
    if (w.bot) think(w, dt);
    let v = RUN * dt * (EDGES[w.at[0]].kind === CLIMB || EDGES[w.at[0]].kind === HATCH ? 0.75 : EDGES[w.at[0]].kind === FRONT ? 1.7 : 1); w.moved = 0;
    if (w.wait > 0) { w.wait -= dt; w.moved = 0; } else while (v > 0 && w.path.length) {
      const [k, u] = w.path[0]; if (k !== w.at[0]) { const a = EDGES[w.at[0]], b = EDGES[k], n = w.at[1] > 0.5 ? a.q : a.p; w.at = [k, b.p === n ? 0 : 1]; }
      const e = EDGES[k], far = Math.abs(u - w.at[1]) * e.long, s = Math.min(v, far), way = Math.sign(u - w.at[1]) || 1; w.at[1] = clamp(w.at[1] + (way * s) / e.long, 0, 1); if (s > 1e-4 && Math.abs(e.b[0] - e.a[0]) > 0.1) w.dir = way * Math.sign(e.b[0] - e.a[0]); w.moved += s; v -= s; if (far - s < 1e-4) { w.at = [k, u]; w.path.shift(); }
    }
    w.hop += w.moved; w.still = w.moved > 0 ? 0 : w.still + dt; [w.x, w.y] = place(...w.at);
    const room = roomOf(w.x, w.y, w.at[0]); if (room !== w.room) { if (room >= 0) { w.way ||= w.room === -1 ? (room === 0 ? 'door' : room === 2 ? 'flap' : 'chimney') : null; if (!w.have) w.rooms++; w.seen.add(room); } w.room = room; w.fresh = true; }
    const hid = w.still > 0.05 ? spot(w) : null; w.hide = hid; if (hid ? !w.bot || w.dodge : w.wait > 0) w.lurk += w.have && w.granny.y < UP - 0.2 ? dt : 0;  // time spent hiding from her where she never was on the way in
    if (!w.have && w.room === 6 && Math.abs(w.x - CAKE) < 0.25) { w.have = true; w.act = 0.7; w.path = []; w.fresh = true; if (w.on[3]) { w.dark = true; const g = w.granny; g.list = NIGHT; g.k = 0; g.stop = 0.5; } }
    if (w.on[2] && !w.cheese && w.room === 1 && Math.abs(w.x - CHEESE) < 0.2 && (!w.bot || w.pick === 'cheese')) { w.cheese = true; w.act = 0.35; w.pick = null; w.path = []; w.fresh = true; }
    if (w.room >= 0 && !w.hide) {
      const g = w.granny, far = (w.x - g.x) * g.dir; if (Math.hypot(w.x - g.x, w.y - g.y) < 0.55) get(w, 'granny'); else if (Math.abs(g.y - w.y) < 0.5 && !EDGES[w.at[0]].stairs && EDGES[w.at[0]].kind === WALK && far > -0.35 && far < SEES) get(w, 'granny');
      else if (w.y < 0.3 && !EDGES[w.at[0]].stairs && Math.abs(w.x - DOG) < 2.3 && watchful(w)) { w.bark = 0; get(w, 'dog'); }
    }
    if (w.have && w.x < -9.2 && EDGES[w.at[0]].kind !== FRONT) w.over = true;
  }
  function get(w, by) { w.caught++; w.by = by; w.fling = 1.5; w.from = [w.x, w.y]; w.path = []; if (w.dare) w.tries[0] = 1; }
  const danger = (w, reach) => { const g = w.granny, d = w.x - g.x; return Math.abs(g.y - w.y) < 0.6 && Math.abs(d) < reach && (d * g.dir > -0.4); };

  // ---------------------------------------------------------------- what a raccoon does by itself. It knows only the rooms it has been in.
  function think(w, dt) {
    const g = w.granny, shy = 5.0 + 2.2 * (1 - w.nerve);
    if (w.hide) { const d = w.x - g.x; if (Math.abs(g.y - w.y) < 0.6 && Math.abs(d) < 8 && (d * g.dir > -0.9 || (w.dodge && turns(g)))) { w.path = []; return; } if (w.dodge) { w.dodge = false; w.fresh = true; } }
    const e = EDGES[w.at[0]], floor = !e.stairs && e.kind === WALK;
    const turning = Math.abs(g.y - w.y) < 0.6 && turns(g) && Math.abs(w.x - g.x) < shy; // she is about to turn round
    if (w.room >= 0 && floor && !w.dodge && (danger(w, shy) || (turning && w.nerve < 0.8))) {
      const dir = turning ? -g.dir : g.dir;
      const near1 = HIDE.filter(([, y]) => Math.abs(y - w.y) < 0.1).map(([x, y]) => ({ x, y, d: Math.abs(x - w.x), left: (Math.abs(x - g.x) - SEES * 0.9) / 1.6 })).filter((s) => s.d / RUN < Math.max(0.25, s.left) && (s.x - g.x) * dir > 0).sort((a, b) => a.d - b.d)[0];
      w.dodge = true; w.fled = w.age; if (near1) go(w, near1.x, near1.y); else { const out = w.y > UP - 0.1 && w.y < UP + 0.1 ? [['c', 7, 0.6], ['d', 8, 0.6], ['e', 11, 0.5]] : [['a', 7, 0.4], ['b', 8, 0.4]]; const best = out.map(([n, k, u]) => ({ k, u, d: Math.abs(NODES[n][0] - w.x), ok: (NODES[n][0] - g.x) * dir > 0 })).filter((o) => o.ok).sort((a, b) => a.d - b.d)[0]; if (best) w.path = route(w.at, [best.k, best.u], w.on[1]); }
    }
    // stay behind her rather than run past
    if (floor && !w.dodge && w.path.length && Math.abs(g.y - w.y) < 0.6) { const to = Math.sign(place(...w.path[0])[0] - w.x), gap = (g.x - w.x) * to; if (gap > -0.2 && gap < (w.nerve > 0.9 ? 0.6 : 2.3) && g.dir === to) { w.wait = 0.15; return; } }
    if (w.dodge) { if (!w.path.length && !w.hide && (!danger(w, 8) || !floor)) { const y = w.y > 1.6 ? UP : 0; if (Math.abs(g.y - y) > 0.6 || ((w.x - g.x) * g.dir < -0.5 && !turns(g)) || Math.abs(w.x - g.x) > 7) { w.dodge = false; w.fresh = true; } } if (w.age - w.fled > 14) { w.dodge = false; w.fresh = true; } return; }
    if (g.y > 0.2 && g.y < UP - 0.2 && floor && w.path.some(([k]) => EDGES[k].p === 'a' && EDGES[k].q === 'c') && w.x < 0) { const s = HIDE.filter(([, y]) => Math.abs(y - w.y) < 0.1)[0]; w.dodge = true; w.fled = w.age; go(w, s[0], s[1]); return; }
    // look before stepping off the stairs, and before passing the dog
    if (e.stairs || e.kind === CLIMB) { const next = w.path[0], end = next && place(next[0], next[1]); if (end && Math.abs(end[1] - g.y) < 0.4 && Math.hypot(end[0] - w.x, end[1] - w.y) < 0.9 && Math.abs(end[0] - g.x) < shy + 0.6 && w.nerve < 0.93 && ((end[0] - g.x) * g.dir > -0.6 || turns(g) || (w.path[1] && (g.x - end[0]) * Math.sign(place(...w.path[1])[0] - end[0]) > -0.2))) { w.wait = 0.25; return; } }
    if (w.y < 0.1 && floor && w.path.length) { const to = Math.sign(place(...w.path[0])[0] - w.x), d = (DOG - w.x) * to; if (d > 2.3 && d < 2.75) { const left = SHUT - (w.t % ROUND); if (left < (w.nerve > 0.8 ? 0.7 : 1.5) + (w.pick === 'cheese' ? 0.9 : 0)) { w.wait = 0.2; return; } } }
    if (w.path.length && !w.fresh) return; w.fresh = false;
    if (w.have) { w.path = route(w.at, [0, 0.05], w.on[1] && w.wish > 0.75); return; }
    if (w.room < 0) { if (w.path.length) return; const ways = w.on[1] ? (w.on[0] ? (w.wish < 0.86 ? 0 : w.wish < 0.93 ? 1 : 2) : w.wish < 0.40 ? 0 : w.wish < 0.70 ? 1 : 2) : 0; w.path = ways === 0 ? route(w.at, [1, 0.6], false) : ways === 1 ? [[0, 0], [6, 1], [5, 0], [4, 0], [3, 0.4]] : [[0, 0], [6, 1], [5, 0], [17, 0], [16, 0], [15, 0], [14, 0.7]]; return; }
    if (w.on[2] && !w.cheese && !w.dare && w.nerve > 0.62 && (w.room === 0 || w.room === 2)) { w.dare = true; w.tries[0] = 1; w.pick = 'cheese'; }
    if (w.pick === 'cheese') { go(w, CHEESE, 0); return; }
    const [mx, my] = MIDDLE[w.room]; if (!w.path.length && Math.abs(w.x - mx) > 0.6 && !w.looked?.has(w.room)) { (w.looked ||= new Set()).add(w.room); go(w, mx, my); return; } if (w.path.length) return;
    if (w.seen.has(6) || w.room === 6) { go(w, CAKE, TOP); return; }
    let to = -1; if (w.on[0] && dice(w) < 0.94) to = TO_CAKE[w.room]; else { const fresh = NEXT[w.room].filter((r) => !w.seen.has(r)); if (fresh.length) to = fresh[Math.floor(dice(w) * fresh.length)]; else { const back = NEXT[w.room].filter((r) => NEXT[r].some((q) => !w.seen.has(q))); const any = back.length ? back : NEXT[w.room]; to = any[Math.floor(dice(w) * any.length)]; } }
    (w.looked ||= new Set()).delete(to); go(w, ...MIDDLE[to]);
  }

  // ---------------------------------------------------------------- 30 raccoons, played ahead of the picture
  const CROWD = 30, TICK = 1 / 20, LONGEST = 100, FILM_STEP = 2;
  const newTrial = (on) => ({ on: [...on], k: 0, films: [], sum: { rooms: 0, ways: { door: 0, flap: 0, chimney: 0 }, dared: 0, won: 0, anew: 0, n: 0, home: 0, caught: 0 }, done: false });
  function trial(t, many) {
    for (let i = 0; i < many && t.k < CROWD; i++) {
      const w = newWorld(t.k * 7 + 3, t.on), film = [], s = t.sum; w.wish = ((t.k * 0.618 + 0.13) % 1); let n = 0;
      while (!w.over && w.age < LONGEST && n < LONGEST / TICK) { step(w, TICK); if (n++ % FILM_STEP === 0) film.push([w.x, w.y, w.dir, w.at[0], w.at[1], w.fling, w.have ? 1 : 0, w.hop]); }
      t.films.push(film); t.k++; s.ways[w.way || 'door']++; s.caught += w.caught; if (w.tries[0]) { s.dared++; if (w.cheese && w.over) s.won++; } if (w.have) { s.n++; s.rooms += w.rooms; if (w.lurk > 0.4) s.anew++; } if (w.over) s.home++;
    }
    if (t.k >= CROWD && !t.done) { t.done = true; const s = t.sum, n = Math.max(1, s.n); s.rooms /= n;  s.used = Object.values(s.ways).filter(Boolean).length; }
  }

  // ---------------------------------------------------------------- the demo: your raccoon, the crowd, the switches
  const CARDS = [
    { ask: 'Can they find it?', add: 'a smell to follow', say: (s) => `${s.rooms.toFixed(1)} rooms to the cake`, good: (s) => s.rooms < 5.6 },
    { ask: 'What, not how?', add: 'two more ways in', say: (s) => (s.used === 1 ? 'all 30 use the door' : ''), good: (s) => Math.max(...Object.values(s.ways)) <= 18 },
    { ask: 'A dare they can skip?', add: 'cheese beside the dog', say: (s) => (s.dared ? `${s.dared} of 30 try, ${s.won} get it` : 'nothing to dare'), good: (s) => s.dared > 3 && s.dared < 27 },
    { ask: 'Is the way back new?', add: 'the lights go out', say: (s) => `${s.anew} of 30 hide downstairs too`, good: (s) => s.anew > 15 },
  ];
  const card = (k) => [6 + (k % 2) * 317, VIEW + 5 + (k >> 1) * 73, 311, 67];
  function init() {
    const S = { t: 0, on: [false, false, false, true], trial: null, before: null, flood: -1, tour: 0, next: 24, world: null, hand: null, over: -1, note: 0, cam: 0, runs: 0, won: 0, mine: false, last: null, bits: [] };
    S.trial = newTrial(S.on); trial(S.trial, CROWD); S.world = newWorld(5, S.on); Object.assign(S.world, { nerve: 0.35, wish: 0.2, at: [13, 0.05], x: 1.5, y: TOP, room: 6 }); S.world.granny.x = 2; [0, 3, 4, 6].forEach((k) => S.world.seen.add(k)); S.world.rooms = 4; return S;  // it starts a step away from the cake
  }
  function flip(S, k) { S.on[k] = !S.on[k]; S.before = S.trial.done ? S.trial : S.before; S.trial = newTrial(S.on); S.flood = 0; S.flipped = k; S.note = 3.2; }
  function again(S, mine) { S.mine = mine; S.runs++; S.world = newWorld(S.runs * 3 + 2, S.on, !mine); S.world.nerve = 0.2 + 0.4 * U.hash(S.runs, 4); S.world.wish = U.hash(S.runs, 9); }
  const camera = new T.PerspectiveCamera(20, W / VIEW, 5, 90);
  const under = (mx, my) => { const v = new T.Vector3((mx / W) * 2 - 1, 1 - (my / VIEW) * 2, 0.5).unproject(camera).sub(camera.position), k = (0.6 - camera.position.z) / v.z; return [camera.position.x + v.x * k, camera.position.y + v.y * k]; };
  const TOUR = [0, 1, 2, -1];
  function update(S, dt, P, I) {
    S.t += dt; const m = I.mouse; S.note = Math.max(0, S.note - dt); if (!S.trial.done) trial(S.trial, 4); S.over = -1; S.hand = null;
    if (m.inside) for (let k = 0; k < 4; k++) { const [x, y, w, h] = card(k); if (m.x > x && m.x < x + w && m.y > y && m.y < y + h) S.over = k; }
    if (S.trial.done && S.flood >= 0) { S.flood += dt * 5.5; const longest = S.trial.long ||= Math.max(...S.trial.films.map((f) => f.length)) * TICK * FILM_STEP; if (S.flood > Math.min(longest, 62) + 2 || (m.clicked && m.y < VIEW)) { S.flood = -1; again(S, !I.auto); } }
    const w = S.world;
    if (!I.auto) {
      S.next = 14; let hit = -1; if (m.clicked && S.over >= 0) hit = S.over; for (let k = 0; k < 4; k++) if (I.pressed.has(`Digit${k + 1}`)) hit = k; if (hit >= 0) flip(S, hit);
      if (S.flood < 0) {
        if (!S.mine) again(S, true);
        const mine = S.world, free = mine.fling <= 0; if (m.clicked && m.y < VIEW && free) { const [x, y] = under(m.x, m.y), s = HIDE.find((h) => Math.hypot(x - h[0], y - h[1] - 0.5) < 0.75), to = s ? nearest(s[0], s[1] + 0.4, S.on[1], true) : nearest(x, y, S.on[1]); mine.path = route(mine.at, to, S.on[1]); S.ping = { x: place(...to)[0], y: place(...to)[1], e: to[0], t: 0 }; }
        const kx = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0), ky = (I.keys.has('ArrowUp') ? 1 : 0) - (I.keys.has('ArrowDown') ? 1 : 0);
        if (kx && free) mine.path = [...route(mine.at, nearest(mine.x + kx * 0.6, mine.y + 0.4, S.on[1], !EDGES[mine.at[0]].stairs), S.on[1])]; else if (ky && free) { const e = EDGES[mine.at[0]], steep = (q) => Math.abs(EDGES[q].b[1] - EDGES[q].a[1]) > 1; let best = null; if (steep(mine.at[0])) best = [mine.at[0], (e.b[1] > e.a[1] ? ky : -ky) > 0 ? 1 : 0]; else for (const [n, p] of Object.entries(NODES)) if (Math.hypot(p[0] - mine.x, p[1] - mine.y) < 0.9) for (const q of AT[n]) if (steep(q) && (S.on[1] || !EDGES[q].extra)) { const end = EDGES[q].p === n ? 1 : 0, y = place(q, end)[1]; if ((y - p[1]) * ky > 0) best = [q, end]; } if (best) mine.path = route(mine.at, best, S.on[1]); }
        else if (I.keysWere && free) mine.path = []; I.keysWere = Boolean(kx || ky);
      }
    } else if (S.flood < 0 && S.trial.done) {
      S.next -= dt; const k = TOUR[S.tour % TOUR.length]; if (S.next < 1.6 && S.next > -1) { const [x, y] = k >= 0 ? card(k) : card(0), v = soft((1.6 - S.next) / 1.1); S.hand = [lerp(W / 2, x + 24, v), lerp(VIEW - 60, y + 34, v), clamp((1.6 - S.next) * 3, 0, 1)]; }
      if (S.next <= 0) { S.tour++; S.next = 20; if (k >= 0 && !S.on[k]) flip(S, k); else if (k < 0) flip(S, 0); }
    }
    if (S.flood < 0) { step(w, dt); if (w.over) { S.end = (S.end || 0) + dt; if (S.end < dt * 2) { S.last = { rooms: w.rooms, way: w.way, cheese: w.cheese, mine: S.mine, t: 0 }; for (let k = 0; k < 70; k++) S.bits.push({ x: -8.9, y: 1.3, vx: (Math.random() - 0.5) * 7, vy: 3 + Math.random() * 5, life: 2, k }); } if (S.end > 2.4) { S.end = 0; again(S, S.mine && !I.auto); } } else S.end = 0; }
    if (S.last) S.last.t += dt; if (S.ping) { S.ping.t += dt; if (S.ping.t > 0.7) S.ping = null; }
    for (const b of S.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 9 * dt; b.vx *= 1 - 1.4 * dt; b.life -= dt; } S.bits = S.bits.filter((b) => b.life > 0);
    S.cam = near(S.cam, S.flood >= 0 ? 0 : clamp(w.x, -8, 8) / 8, 1.6, dt); S.lift = near(S.lift ?? 0, S.on[1] ? 1 : 0, 5, dt); S.smell = near(S.smell ?? 0, S.on[0] ? 1 : 0, 3, dt); S.treat = near(S.treat ?? 0, S.on[2] ? 1 : 0, 7, dt);
  }

  // ---------------------------------------------------------------- shaders
  const TINT = [[1.0, 0.72, 0.42], [1.0, 0.66, 0.40], [1.0, 0.88, 0.66], [1.0, 0.62, 0.62], [1.0, 0.74, 0.44], [0.86, 0.95, 1.0], [1.0, 0.70, 0.38]];
  const ROOM = `
    uniform vec3 uLamp[7]; uniform float uDark; uniform vec4 uCandle, uGranny; uniform vec3 uFoot;
    int roomAt(vec3 p) { if (abs(p.x) > 7.7 || p.z < -1.9 || p.z > 1.75 || p.y < -0.12 || p.y > 9.4 - abs(p.x) * 0.42) return -1; if (p.y > 6.14) return 6; return (p.y > 3.04 ? 3 : 0) + int(clamp(floor((p.x + 7.5) / 5.0), 0.0, 2.0)); }
    vec3 lampOf(int r) { return r == 0 ? vec3(-5.0, 2.0, 0.1) : r == 1 ? vec3(-0.4, 2.0, 0.1) : r == 2 ? vec3(3.2, 2.0, 0.1) : r == 3 ? vec3(-5.7, 5.1, 0.1) : r == 4 ? vec3(-0.2, 5.1, 0.1) : r == 5 ? vec3(3.4, 5.1, 0.1) : vec3(-2.6, 7.7, 0.1); }
    vec3 lampColor(int r) { for (int k = 0; k < 7; k++) if (k == r) return uLamp[k]; return vec3(0.0); }`;
  const LIT = `vec3 light = vec3(0.0), gloss = vec3(0.0);
      vec3 moon = normalize(vec3(-0.5, 0.75, 0.62));
      if (r < 0) { light = mix(vec3(0.05, 0.08, 0.17), vec3(0.13, 0.20, 0.38), N.y * 0.5 + 0.5) * ao + vec3(0.34, 0.46, 0.80) * 0.62 * max((dot(N, moon) + thin) / (1.0 + thin), 0.0) * (0.4 + 0.6 * ao);
        for (int k = 0; k < 2; k++) { vec3 w = vec3(k == 0 ? -7.4 : 7.6, 1.2, 0.8), d = w - vAt; float l = length(d); vec3 c = k == 0 ? uLamp[0] : uLamp[2] * uCandle.w; light += c * (k == 0 ? 0.75 : 0.0) * max((dot(N, d / l) + 0.4) / 1.4, 0.0) / (0.6 + l * l * 0.45); } }
      else {
        vec3 c = lampColor(r), d = lampOf(r) - vAt; float l = length(d); d /= l; float fall = 1.0 / (1.0 + l * l * 0.13), wrap = max((dot(N, d) + thin + 0.12) / (1.12 + thin), 0.0);
        light = c * (0.34 * ao * ao + wrap * fall * 1.55 * (0.35 + 0.65 * ao)); gloss += c * pow(max(dot(N, normalize(d + V)), 0.0), 40.0) * fall * shine * 2.2;
        light += vec3(0.055, 0.085, 0.20) * uDark * ao * (0.8 + 0.5 * max(N.y, 0.0));
        float dx = (vAt.x - uGranny.x) * uGranny.z; if (abs(vAt.y - uGranny.y - 0.9) < 1.9 && ((r > 2) == (uGranny.y > 1.6)) && r != 6) { float cone = smoothstep(-0.5, 0.3, dx) * smoothstep(5.0, 3.6, dx); vec3 to = vec3(uGranny.x, uGranny.y + 0.95, 0.9) - vAt; float q = length(to); light += vec3(1.0, 0.82, 0.38) * uGranny.w * (cone * (0.35 + 0.65 * max(dot(N, to / q), 0.0)) * 1.15 + 0.7 / (0.7 + q * q * 2.2)) * ao; }
      }
      if (uCandle.w > 0.01) { vec3 d = uCandle.xyz - vAt; float l = length(d); d /= l; float lit = vAt.z < uCandle.z - 0.12 ? sunlit(vAt, N) : ((r == roomAt(uCandle.xyz)) ? 1.0 : 0.0), flick = 0.92 + 0.08 * sin(uTime * 13.0) * sin(uTime * 7.7); vec3 c = vec3(1.0, 0.60, 0.24) * uCandle.w * flick * lit / (0.35 + l * l * 0.16);
        light += c * max((dot(N, d) + thin) / (1.0 + thin), 0.0) * (0.5 + 0.5 * ao) * 1.7; gloss += c * pow(max(dot(N, normalize(d + V)), 0.0), 30.0) * shine * 1.6; }
      if (N.y > 0.8 && uFoot.z > 0.0 && abs(vAt.y - uFoot.y) < 0.12) light *= 1.0 - 0.6 * uFoot.z * exp(-dot((vAt.xz - vec2(uFoot.x, 0.4)) * vec2(2.4, 3.4), (vAt.xz - vec2(uFoot.x, 0.4)) * vec2(2.4, 3.4)));
      vec3 c = base * light + gloss + own; if (kind == 2.0) c = vPaint * mix(vec3(2.6, 1.9, 1.3), vec3(0.05), (r >= 0 && uRim < 0.5 && vOwn.y > 1.75) ? uDark : 0.0);
      c += uRim * pow(1.0 - max(dot(N, V), 0.0), 2.2) * vec3(1.0, 0.86, 0.66) * 0.9;
      gl_FragColor = vec4(c, 1.0);`;
  const SURFACE = `${NOISE} ${BUMP} ${SHADOW} ${ROOM} uniform float uTime, uRim, uGhost;
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), shine = 0.06, thin = 0.15, bh = 0.0; vec3 own = vec3(0.0);
      if (!gl_FrontFacing) N = -N; int r = roomAt(vAt + N * 0.02);
      if (kind == 11.0) {
        vec2 p = vAt.xy; vec3 more = base * 1.28 + 0.03; float y = p.y - (r > 2 ? 3.1 : 0.0);
        if (r == 0) base = mix(base, more, smoothstep(0.02, -0.02, abs(fract(p.x * 2.5) - 0.5) - 0.24));
        else if (r == 1) { vec2 q = fract(vec2(p.x * 2.2, p.y * 2.2 + 0.5 * mod(floor(p.x * 2.2), 2.0))) - 0.5; base = mix(base, more, smoothstep(0.22, 0.18, abs(q.x) + abs(q.y)) * 0.8); }
        else if (r == 2) { vec2 q = abs(fract(p * 3.2) - 0.5); base = mix(base, vec3(0.80, 0.83, 0.74), y < 1.35 ? 1.0 : 0.0) * (y < 1.35 ? 0.86 + 0.14 * smoothstep(0.49, 0.45, max(q.x, q.y)) : 1.0); shine = y < 1.35 ? 0.3 : 0.05; }
        else if (r == 3) { vec2 c = vec2(p.x * 1.9, p.y * 1.9 + 0.5 * mod(floor(p.x * 1.9), 2.0)), q = fract(c) - 0.5; float a = atan(q.y, q.x); base = mix(base, vec3(0.86, 0.50, 0.62), smoothstep(0.02, -0.02, length(q) - 0.13 - 0.05 * cos(a * 5.0))); }
        else if (r == 4) { vec2 c = floor(p * 3.0), q = fract(p * 3.0) - 0.5; q += (vec2(hash(c), hash(c + 7.0)) - 0.5) * 0.5; float s = step(0.45, hash(c + 3.0)); base = mix(base * 0.85, vec3(1.0, 0.80, 0.36), s * smoothstep(0.10, 0.03, abs(q.x) * abs(q.y) * 22.0 + length(q) * 0.55)); }
        else if (r == 5) { vec2 q = vec2(p.x * 2.4 + 0.5 * mod(floor(p.y * 2.4), 2.0), p.y * 2.4); q = fract(q) - 0.5; base *= 0.84 + 0.18 * smoothstep(0.52, 0.30, length(q - vec2(0.0, 0.18))); shine = 0.25; }
      }
      else if (kind == 12.0) { vec3 q = abs(N.y) > 0.7 ? vec3(vAt.x, vAt.z * 3.4, 0.0) : abs(N.z) > 0.7 ? vec3(vOwn.y, vOwn.x * 3.0, 0.0) : vec3(vOwn.z, vOwn.y * 3.0, 0.0); float g = noise(vec2(q.x * 1.3, q.y * 9.0)), plank = abs(N.y) > 0.7 ? smoothstep(0.03, 0.0, abs(fract(q.y * 0.9) - 0.5) - 0.47) : 1.0; base *= (0.78 + 0.34 * g) * (0.82 + 0.18 * hash(vec2(floor(q.y * 0.9), 3.0))) * mix(0.5, 1.0, plank); shine = 0.16; }
      else if (kind == 5.0 || kind == 6.0) { float g = cloudy(vOwn.xy * 2.6 + vOwn.z * 3.0); base *= 0.66 + 0.68 * g; bh = g * 0.03; }
      else if (kind == 4.0) { float g = noise(vOwn.xy * 34.0 + vOwn.z * 21.0); base *= 0.88 + 0.2 * g; thin = 0.4; }
      else if (kind == 3.0) { base *= 0.75 + 0.5 * hash(floor(vOwn.xy * 9.0)); thin = 0.5; }
      else if (kind == 1.0) shine = 0.75; else if (kind == 13.0) { shine = 0.35; thin = 0.35; }
      else if (kind == 10.0) { base = vTint; thin = 0.4; }
      else if (kind == 15.0) { base *= 0.6 + 0.7 * cloudy(vAt.xz * 1.4); }
      else if (kind == 14.0) { vec2 c = floor(vAt.xy * 9.0), q = fract(vAt.xy * 9.0) - 0.5; base *= 0.5; own += vec3(0.05, 0.10, 0.24) * (1.0 + uDark * 1.2) + step(0.92, hash(c)) * smoothstep(0.2, 0.0, length(q)) * vec3(0.8, 0.9, 1.0); shine = 0.6; }
      // Keep bump() in uniform control flow so HLSL does not flatten every room-wallpaper branch around it.
      vec3 bn = bump(vAt, N, bh, 1.0); if (kind == 5.0 || kind == 6.0) N = bn;
      ${LIT}
    }`;
  // Instanced raccoons only use kinds 0, 1, 4 and 10, so they need none of the house wallpaper or bump branches.
  const CREW_F = `${NOISE} ${SHADOW} ${ROOM} uniform float uTime, uRim, uGhost;
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), shine = 0.06, thin = 0.15; vec3 own = vec3(0.0);
      if (!gl_FrontFacing) N = -N; int r = roomAt(vAt + N * 0.02);
      if (kind == 4.0) { float g = noise(vOwn.xy * 34.0 + vOwn.z * 21.0); base *= 0.88 + 0.2 * g; thin = 0.4; }
      else if (kind == 1.0) shine = 0.75;
      else if (kind == 10.0) { base = vTint; thin = 0.4; }
      ${LIT}
    }`;
  const SKY = `${NOISE} varying vec2 vUv; uniform float uTime;
    void main() { vec2 p = vec2(vUv.x * 1.83, vUv.y); vec3 c = mix(vec3(0.16, 0.13, 0.30), vec3(0.018, 0.030, 0.095), smoothstep(0.05, 0.85, p.y)); c += vec3(0.36, 0.16, 0.20) * exp(-p.y * 7.0) * 0.5;
      vec2 g = p * 26.0, i = floor(g), f = fract(g) - 0.5; f += (vec2(hash(i), hash(i + 9.0)) - 0.5) * 0.7; c += step(0.72, hash(i + 4.0)) * smoothstep(0.09, 0.0, length(f)) * (0.5 + 0.5 * sin(uTime * 1.5 + hash(i) * 40.0)) * vec3(0.9, 0.95, 1.0) * p.y;
      vec2 m = p - vec2(0.17, 0.80); float d = length(m); c += vec3(1.4, 1.3, 1.05) * smoothstep(0.072, 0.069, d) * (0.75 + 0.25 * noise(m * 45.0)) + vec3(0.30, 0.34, 0.52) * exp(-d * 6.0) * 0.6;
      float a = 0.20 + 0.05 * sin(p.x * 3.1 + 0.7) + 0.02 * sin(p.x * 9.0); c = mix(c, vec3(0.055, 0.070, 0.155), smoothstep(a, a - 0.006, p.y)); float b = 0.12 + 0.04 * sin(p.x * 4.3 + 2.4) + 0.012 * noise(vec2(p.x * 60.0, 1.0)); c = mix(c, vec3(0.030, 0.045, 0.095), smoothstep(b, b - 0.006, p.y));
      gl_FragColor = vec4(c, 1.0); }`;
  const DOT_VERTEX = 'varying vec2 vQ; varying vec3 vC; void main() { vQ = position.xy; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }';
  const DOT = 'varying vec2 vQ; varying vec3 vC; void main() { float a = smoothstep(1.0, 0.0, length(vQ)); gl_FragColor = vec4(vC * a * a, 0.0); }';
  const BEAM = 'varying vec2 vUv; uniform float uTime, uPower; void main() { float wide = mix(0.12, 0.5, vUv.x), y = abs(vUv.y - mix(0.52, 0.42, vUv.x)); float a = smoothstep(wide, wide * 0.35, y) * smoothstep(1.0, 0.72, vUv.x) * (0.55 - 0.3 * vUv.x); gl_FragColor = vec4(vec3(1.0, 0.80, 0.34) * a * uPower * 0.62, 0.0); }';

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null; const FULL = CROWD + 1;
  const four = () => ({ x: 0, y: 0, z: 0, w: 0, isVector4: true, set(x, y, z, w) { Object.assign(this, { x, y, z, w }); } }); // this copy of three.js has no Vector4
  function build(art) {
    const film = Levels.studio({ shadow: 1024 }), u = { uTime: { value: 0 }, uWind: { value: 0.5 }, uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: 1024 }, uLamp: { value: TINT.map((c) => new T.Vector3(...c)) }, uDark: { value: 0 }, uCandle: { value: four() }, uGranny: { value: four() }, uFoot: { value: new T.Vector3() }, uPower: { value: 1 } };
    const scene = new T.Scene(), skin = (rim, fragmentShader = SURFACE) => new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { ...u, uRim: { value: rim }, uGhost: { value: 0 } }, side: T.DoubleSide }), plain = skin(0), bright = skin(0.42, CREW_F), add = (m) => { m.frustumCulled = false; scene.add(m); return m; };
    const one = (name, mat = plain) => add(new T.Mesh(art[name].geo, mat)), G = { film, u, scene, art };
    for (const k of ['house', 'yard', 'door', 'ways', 'boards', 'granny', 'dog', 'doghead', 'dogeyes', 'cake', 'cheese']) G[k] = one(k); const h = art.doghead.joint; for (const k of ['doghead', 'dogeyes']) G[k].position.set(DOG + h[0], h[1], h[2] - 0.12); G.dog.position.set(DOG, 0, -0.12);
    const crew = (name, n, mat) => { const m = add(new T.InstancedMesh(art[name].geo, mat, n)); for (let k = 0; k < n; k++) m.setColorAt(k, new T.Color(1, 0.15, 0.1)); return m; }; G.crew = { raccoon: crew('raccoon', FULL, bright), arm: crew('arm', FULL * 2, bright), leg: crew('leg', FULL * 2, bright), tail: crew('tail', FULL, bright) };
    const plane = new T.PlaneGeometry(2, 2); G.dots = add(new T.InstancedMesh(plane, new T.ShaderMaterial({ vertexShader: DOT_VERTEX, fragmentShader: DOT, ...OVER }), 260)); G.dots.setColorAt(0, new T.Color()); G.dots.renderOrder = 6;
    G.beam = add(new T.Mesh(new T.PlaneGeometry(1, 1).translate(0.5, 0, 0), new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: BEAM, uniforms: u, side: T.DoubleSide, ...OVER }))); G.beam.renderOrder = 5;
    const sky = new T.Mesh(plane, new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }', fragmentShader: SKY, uniforms: u, depthWrite: false })); G.sky = add(sky); sky.renderOrder = -5;
    G.sun = new T.PerspectiveCamera(150, 1, 0.12, 22); return G;
  }
  const aim = (S) => { camera.position.set(S.cam * 1.5 + 0.25 * Math.sin(S.t * 0.3), 6.6, 33); camera.lookAt(S.cam * 0.25, 4.72, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); };
  const screen = (x, y, z = 0.6) => GL.toScreen([x, y, z], camera, 0, 0, W, VIEW) || [-99, -99];
  const depth = (e, u, x, y) => { const k = EDGES[e]; if (k.kind === FRONT) return lerp(0.35, 2.9, clamp(Math.min(u, 1 - u) * 9, 0, 1)); if (k.kind === HATCH && k.p === 'h') return -0.5; if (k.kind === CLIMB) return k.p === 'e' ? 0.42 : 1.35; return y < 0.3 ? 0.35 + 0.75 * soft(1 - Math.abs(x - DOG) / 2.6) : 0.35; };
  const M = new T.Matrix4(), J = new T.Matrix4(), Q = new T.Object3D(), hue = new T.Color(), SCARVES = ['#ff9a3c', '#4fd0c4', '#b48cff', '#ffd84a', '#7fd070', '#ff86b2'];
  // Puts one raccoon in the picture.
  function dressUp(G, i, r, scarf, size) {
    const { crew, art } = G, e = EDGES[r.e], climb = e.kind === CLIMB || (e.kind === HATCH && e.p === 'h'), swing = Math.sin(r.hop * 5.2) * (r.moving ? 1 : 0), crouch = r.hide ? 0.80 : 1; let { x, y } = r, z = depth(r.e, r.u, x, y), roll = 0;
    if (r.fling > 0) { const v = 1 - r.fling / 1.5, far = r.x < 0 || true ? -10.5 : 10.5; x = lerp(r.x, far, v); y = lerp(r.y, 0, v) + Math.sin(v * Math.PI) * 4.2; z = lerp(z, 3.4, Math.min(1, v * 3)); roll = -v * TAU * 1.5; }
    Q.position.set(x, y + Math.abs(swing) * 0.06 + (roll ? 0.4 : 0), z); Q.rotation.set(climb ? 0 : 0.04, climb ? Math.PI : r.turn, roll, 'YXZ'); Q.scale.set(size, size * crouch, size); Q.updateMatrix(); crew.raccoon.setMatrixAt(i, Q.matrix); crew.raccoon.setColorAt(i, hue.set(scarf));
    const limb = (name, k, side, angle) => { const j = art[name].joint; J.makeRotationX(angle); if (side < 0) J.premultiply(M.makeScale(-1, 1, 1)); M.makeTranslation(side * j[0], j[1], j[2]).multiply(J).premultiply(Q.matrix); crew[name].setMatrixAt(k, M); };
    for (const s of [1, -1]) { const k = i * 2 + (s > 0 ? 0 : 1); limb('leg', k, s, s * swing * 0.85); limb('arm', k, s, climb ? -2.2 + s * swing * 0.6 : r.have ? -0.75 : -s * swing * 0.8); }
    const j = art.tail.joint; J.makeRotationY(0.35 * Math.sin(r.hop * 2.6 + i)); M.makeTranslation(j[0], j[1], j[2]).multiply(J).premultiply(Q.matrix); crew.tail.setMatrixAt(i, M); return [x, y, z];
  }
  const scent = [route([0, 0.2], [13, 0], false)].map((list) => { const out = [[...NODES.L]]; let at = [0, 0]; for (const [e, u] of list) { if (e !== at[0]) { const k = EDGES[e], n = at[1] > 0.5 ? EDGES[at[0]].q : EDGES[at[0]].p; at = [e, k.p === n ? 0 : 1]; } const [p, q] = [place(e, at[1]), place(e, u)], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.2)); for (let i = 1; i <= n; i++) out.push([lerp(p[0], q[0], i / n), lerp(p[1], q[1], i / n)]); at = [e, u]; } return out; })[0];
  function pose(G, S) {
    const { u, art } = G, w = S.world, flood = S.flood >= 0, dark = flood ? 0 : w.darkness, front = (dir) => dir * 1.15; u.uTime.value = S.t; u.uDark.value = dark; TINT.forEach((c, k) => u.uLamp.value[k].set(...c).multiplyScalar(1.22 * (1 - dark) * (k === 6 ? 1.15 : 1)));
    G.ways.scale.setScalar(Math.max(0.001, S.lift)); G.ways.visible = S.lift > 0.02; G.boards.visible = S.lift < 0.5; G.cheese.visible = S.treat > 0.02 && !(w.cheese && !flood); G.cheese.scale.setScalar(Math.max(0.01, S.treat * 1.35)); G.cheese.position.set(CHEESE, 0.03 * Math.sin(S.t * 3) + 0.05, 0.75); G.cheese.rotation.y = S.t * 0.8;
    const g = w.granny; S.face = near(S.face ?? 1, g.dir, 9, 0.016); G.granny.visible = G.beam.visible = !flood; const bob = Math.abs(Math.sin(S.t * 5.2)) * 0.03 * (g.stop > 0 ? 0 : 1); G.granny.position.set(g.x, g.y + bob, 0.42); G.granny.rotation.set(0, front(S.face) + 0.12 * Math.sin(S.t * 5.2), 0.03 * Math.sin(S.t * 5.2)); G.granny.scale.setScalar(1.06);
    G.beam.position.set(g.x + S.face * 0.35, g.y + 0.98, 1.0); G.beam.scale.set(S.face * SEES, 1.9, 1); u.uGranny.value.set(g.x, g.y, S.face, flood ? 0 : 0.55 + 0.45 * dark); u.uPower.value = 0.7 + 0.5 * dark;
    const alert = !flood && watchful(w), up = S.head = near(S.head ?? 0, alert ? 1 : 0, 9, 0.016); for (const k of ['doghead', 'dogeyes']) { G[k].rotation.set(0, -0.5 * up, 0.42 * up - 0.18 * (1 - up)); G[k].position.y = art.doghead.joint[1] + 0.12 * up - 0.10 * (1 - up); } G.dogeyes.visible = up > 0.4; G.dog.scale.set(1, 1 + 0.03 * Math.sin(S.t * 2), 1);
    // raccoons
    const crew = G.crew; let n = 0, hand = null; if (flood) { S.trial.films.forEach((f, i) => { const k = S.flood - i * 0.55, row = f[Math.floor(k / (TICK * FILM_STEP))]; if (k < 0 || !row) return; const [x, y, dir, e, v, fling, have, hop] = row, next = f[Math.floor(k / (TICK * FILM_STEP)) + 1] || row; dressUp(G, n++, { x, y, e, u: v, fling, have, hop, turn: front(dir), moving: next[7] !== hop }, SCARVES[i % 6], 0.92); }); } else { S.turn = near(S.turn ?? 1, w.dir, 14, 0.016); hand = dressUp(G, n++, { x: w.fling > 0 ? w.from[0] : w.x, y: w.fling > 0 ? w.from[1] : w.y, e: w.at[0], u: w.at[1], fling: w.fling, have: w.have, hop: w.hop, turn: front(S.turn), moving: w.moved > 0, hide: w.hide }, '#ff3d2e', 1.12); }
    for (const [k, m] of Object.entries(crew)) { m.count = n * (k === 'arm' || k === 'leg' ? 2 : 1); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } u.uFoot.value.set(w.x, w.y, flood || w.fling > 0 ? 0 : 1);
    if (!flood && w.have && w.fling <= 0 && !w.over) { const v = 1 - soft(clamp(w.act / 0.7, 0, 1)); G.cake.position.set(lerp(CAKE, hand[0] + S.turn * 0.42, v), lerp(TOP + 0.8, hand[1] + (w.hide ? 0.35 : 0.52), v), lerp(-0.35, hand[2] + 0.42, v)); G.cake.scale.setScalar(lerp(1.5, 0.95, v)); } else { G.cake.position.set(CAKE, TOP + 0.8, -0.35); G.cake.scale.setScalar(1.5); if (w.over && !flood) { G.cake.position.set(-9.0, 0.02, 1.2); } }
    const c = G.cake.position, hold = clamp(dark, 0, 1); u.uCandle.value.set(c.x, c.y + 0.75, c.z + 0.05, w.have && !flood ? 0.35 + 1.15 * hold : 0.32); G.sun.position.set(c.x, c.y + 0.75, c.z + 0.1); G.sun.lookAt(c.x, c.y + 0.70, c.z - 5); G.sun.updateMatrixWorld(); G.sun.updateProjectionMatrix(); u.uShadowView.value.multiplyMatrices(G.sun.projectionMatrix, G.sun.matrixWorldInverse);
    // small lights: the smell, the candles, the confetti
    let d = 0; const spark = (x, y, z, s, r, gg, b) => { if (d >= 260) return; Q.position.set(x, y, z); Q.rotation.set(0, 0, 0); Q.scale.setScalar(s); Q.updateMatrix(); G.dots.setMatrixAt(d, Q.matrix); G.dots.setColorAt(d++, hue.setRGB(r, gg, b)); };
    if (S.smell > 0.02) for (let k = 0; k < 130; k++) { const v = 1 - ((k / 130 + S.t * 0.022) % 1), at = v * (scent.length - 1), i = Math.floor(at), p = scent[i], q = scent[Math.min(i + 1, scent.length - 1)], x = lerp(p[0], q[0], at - i), y = lerp(p[1], q[1], at - i) + 1.05 + 0.24 * Math.sin(at * 0.22 - S.t * 2.0) + 0.10 * Math.sin(k * 2.4), a = S.smell * (0.6 + 0.4 * Math.sin(k * 1.7 + S.t * 3)); spark(x, y, 0.95, 0.09 + 0.05 * U.hash(k, 2), 1.5 * a, 0.42 * a, 0.75 * a); }
    for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6, s = G.cake.scale.x, f = 0.85 + 0.15 * Math.sin(S.t * 15 + k * 2); spark(c.x + 0.13 * s * Math.cos(a), c.y + 0.67 * s, c.z + 0.13 * s * Math.sin(a) + 0.1, 0.13 * f, 1.5, 0.75, 0.25); } spark(c.x, c.y + 0.75, c.z + 0.2, 1.1 + 0.8 * hold, 0.34, 0.16, 0.05);
    if (!flood) spark(g.x + S.face * 0.5, g.y + 1.0, 1.0, 0.42, 0.9, 0.62, 0.22); if (S.treat > 0.5 && G.cheese.visible) for (let k = 0; k < 4; k++) { const a = S.t * 1.2 + k * 1.57; spark(CHEESE + 0.42 * Math.cos(a), 0.35 + 0.22 * Math.sin(a * 1.7), 1.0, 0.06, 1.6, 1.2, 0.3); }
    for (const b of S.bits) { const a = Math.min(1, b.life); hue.set(SCARVES[b.k % 6]); spark(b.x, Math.max(0.05, b.y), 1.6 + (b.k % 5) * 0.2, 0.12, hue.r * a * 1.6, hue.g * a * 1.6, hue.b * a * 1.6); } G.dots.count = d; G.dots.instanceMatrix.needsUpdate = true; G.dots.instanceColor.needsUpdate = true;
  }
  function render(ctx, G) {
    G.film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { glow: 0.55, cut: 0.9, light: 1.0, edge: 0.45, before(r, dark) { const hide = [G.sky, G.beam, G.dots, G.cake, ...Object.values(G.crew)]; const were = hide.map((m) => m.visible); hide.forEach((m) => (m.visible = false)); G.u.uShadow.value = null; r.setRenderTarget(dark); r.render(G.scene, G.sun); hide.forEach((m, k) => (m.visible = were[k])); G.u.uShadow.value = dark.depthTexture; } });
  }

  // ---------------------------------------------------------------- the checklist
  const WAYS = [['door', C.yellow], ['flap', C.teal], ['chimney', C.violet]];
  function cards(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); const t = S.trial, s = t.sum, old = S.before?.sum;
    CARDS.forEach((c, k) => {
      const [x, y, w, h] = card(k), on = S.on[k], good = t.done && c.good(s), tone = !t.done ? C.mute : good ? C.good : C.yellow; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = S.over === k ? '#26292c' : C.bg2; ctx.fill(); if (S.flipped === k && S.note > 0) { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.globalAlpha = Math.min(1, S.note); ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.roundRect(x + 11, y + 13, 34, 19, 9.5); ctx.fillStyle = on ? C.good : C.line; ctx.fill(); U.circle(ctx, x + (on ? 35.5 : 20.5), y + 22.5, 7, on ? C.bg : C.ink);
      U.text(ctx, c.ask, x + 55, y + 20, C.ink, 15); if (k !== 1 || !on) U.text(ctx, c.add, x + 55, y + 37, on ? C.good : C.mute, 12.5); else U.text(ctx, 'three ways in', x + 55, y + 37, C.good, 12.5);
      if (k === 1 && on) { let lx = x + w - 12; for (const [name, color] of [...WAYS].reverse()) { U.text(ctx, name, lx, y + 37, color, 12.5, 'right'); lx -= ctx.measureText(name).width + 8; } }
      if (k === 1 && t.done && s.used > 1) { let bx = x + 55; const full = w - 68; for (const [name, color] of WAYS) { const v = (s.ways[name] / CROWD) * full; if (!v) continue; ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(bx, y + 45, Math.max(2, v - 2), 16, 4); ctx.fill(); const label = v > 76 ? `${s.ways[name]} ${name}` : `${s.ways[name]}`; if (v > 16) U.text(ctx, label, bx + 5, y + 57.5, C.bg, 12); bx += v; } }
      else { U.text(ctx, t.done ? c.say(s) : 'they are playing', x + 55, y + 57, tone, 14.5); if (t.done && old && k === 0 && Math.abs(old.rooms - s.rooms) > 0.05) { const w0 = ctx.measureText(c.say(s)).width; U.text(ctx, `was ${old.rooms.toFixed(1)}`, x + 63 + w0, y + 57, C.mute, 12.5); } }
    });
  }
  const cursor = (ctx, S) => { if (S.hand) { ctx.globalAlpha = S.hand[2]; U.pointer(ctx, S.hand[0], S.hand[1]); ctx.globalAlpha = 1; } };
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = '#0a0e1e'; ctx.fillRect(0, 0, w, h); const art = Levels.load('house');
    if (!art || !GL.ok()) { U.text(ctx, GL.ok() ? 'The house is still asleep' : 'WebGL is not available in this browser', W / 2, VIEW / 2, C.ink, 14, 'center'); cards(ctx, S); return; }
    stage ||= build(art); aim(S); pose(stage, S); render(ctx, stage); const a = S.world, flood = S.flood >= 0;
    if (S.ping) { const [x, y] = screen(S.ping.x, S.ping.y + 0.1, depth(S.ping.e, 0.5, S.ping.x, S.ping.y)), v = S.ping.t / 0.7; ctx.globalAlpha = 1 - v; ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 5 + 14 * v, 2 + 6 * v, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    if (flood) pill(ctx, S.trial.done ? '30 raccoons play it, sped up' : '30 raccoons play it', W / 2, 10, C.yellow, { align: 'center', size: 15 });
    else {
      const [x, y] = screen(a.x, a.y + 1.75); if (a.fling > 0.2) pill(ctx, a.by === 'dog' ? 'the dog woke up' : 'she saw you', clamp(screen(a.from[0], 0)[0], 70, W - 70), clamp(screen(0, a.from[1] + 2.1)[1], 8, VIEW - 40), C.bad, { align: 'center', dot: false, size: 15 }); else if (a.hide) pill(ctx, 'hidden', x, y - 8, C.good, { align: 'center', dot: false, size: 13 }); else if (S.mine && a.age < 6 && !a.have && !a.path.length) pill(ctx, 'you', x, y - 14, C.ink, { align: 'center', dot: false, size: 14 });
      const goal = a.over ? 'Home, with cake' : a.have ? 'Now carry it home' : 'Get the cake'; pill(ctx, goal, W / 2, 10, a.over ? C.good : a.have ? C.yellow : C.ink, { align: 'center', size: 15 });
    }
    cards(ctx, S); cursor(ctx, S);
    const t = S.trial, s = t.sum, k = S.flipped; let caption;
    if (!t.done || k === undefined) caption = 'Four questions about one level. The answers come from 30 raccoons who played it, not from the person who built it.';
    else if (S.on[0] && S.on[1] && s.ways.door > 20) caption = `Two principles pull against each other. The smell leads to the door, so ${s.ways.door} of 30 take it and hardly anyone sees the other ways in.`;
    else if (k === 0) caption = S.on[0] ? `The smell shows where the cake is without a word. They cross ${s.rooms.toFixed(1)} rooms to find it.` : `Nothing points at the cake, so they look around. They cross ${s.rooms.toFixed(1)} rooms to find it.`;
    else if (k === 1) caption = S.on[1] ? `The goal stays the same and the way is up to them: ${s.ways.door} take the door, ${s.ways.flap} the flap, ${s.ways.chimney} the chimney.` : 'With one way in, the level says how as well as what.';
    else if (k === 2) caption = S.on[2] ? `The cheese is there for those who want more trouble. ${s.dared} of 30 went for it, and the others lost nothing.` : 'Without the cheese, bold and careful raccoons get the same level.';
    else caption = S.on[3] ? 'Same rooms, other game: the lights are out, the candles show the way, and granny comes downstairs.' : 'The way back is the way in, the other way around.';
    U.captions = [{ color: !t.done ? C.ink : S.on[0] && S.on[1] && s.ways.door > 20 ? C.yellow : C.ink, caption }];
  }

  define('level-design-principles', {
    h: H, fidelity: 'playable', play: { controls: 'tap where to go, hide behind things', tap: 'Tap' }, params: [],
    hint: 'A raccoon wants the cake in the attic, and has to carry it home. Tap a place to go there, or use the arrow keys. Stand still behind a plant, a barrel or an armchair to hide from the light. The dog in the middle opens its eyes every few seconds. Below are four questions from the checklist. Each one switches one thing in the house. After a switch 30 raccoons play it, and what they did is written under the question. Switch on the smell and the two other ways in together, and see which one wins.',
    watch: 'A raccoon fetches the cake from the attic and has to carry it home past the dog. Below are four questions about the level. When one is switched on, 30 raccoons play the house again. Watch what that does to the number under each question.',
    modelNote: 'The 30 raccoons are simple made-up players: some bold, some careful, and they know only the rooms they have been in. A fixed share of them follows the smell, so the numbers show how you would read a playtest, not how people behave. The four questions are a pick from Dan Taylor’s ten principles, in our words.',
    init, update, draw,
  });
})();
