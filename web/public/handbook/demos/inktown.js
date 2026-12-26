// Multiplayer maps. A town as a white plaster model. Two teams start at their camps, and the time each needs to reach a place
// floods the streets as ink: a spot takes the color of the team that gets there first. You move the camps, open and close
// gates and put crates in the way. 200 rounds are played ahead of the picture. The set comes from media/demo-art/rooms.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, soft, near, pill } = Levels;
  const W = U.W, H = 490, VIEW = 372, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the town in metres: x to the right, z to the front. Half of it, the other half is turned round.
  const WIDE = 64, DEEP = 40, CELL = 0.5, GW = WIDE / CELL, GH = DEEP / CELL;
  const HALF_TOWN = [[-18, -7.4, 5.4, 3.0], [-17.6, 7.2, 5.0, 3.2], [-4.2, -8.8, 3.6, 3.4], [-6.8, 8.4, 3.0, 3.0], [-27.5, -14.6, 4.5, 5.4], [-14, -18.8, 9, 1.2], [6, -18.8, 11, 1.2], [-9.6, -4.1, 1.1, 1.3], [-9.6, 4.1, 1.1, 1.3]]; // x, z, half width, half depth: the same numbers as in places.py
  const HOUSES = HALF_TOWN.flatMap(([x, z, hx, hz]) => [[x, z, hx, hz], [-x, -z, hx, hz]]), WELL = [0, 0, 1.5, 1.5];
  const GATES = [{ x: -9.6, z: 0, hx: 0.7, hz: 2.8 }, { x: 9.6, z: 0, hx: 0.7, hz: 2.8 }, { x: -10.2, z: -8.6, hx: 2.4, hz: 0.7 }, { x: 10.2, z: 8.6, hx: 2.4, hz: 0.7 }, { x: -11.2, z: 8.2, hx: 1.4, hz: 0.7 }, { x: 11.2, z: -8.2, hx: 1.4, hz: 0.7 }, { x: 1.6, z: -8.8, hx: 2.2, hz: 0.7 }, { x: -1.6, z: 8.8, hx: 2.2, hz: 0.7 }];
  const POINTS = [{ name: 'market', x: 2, z: -14.8 }, { name: 'well', x: 0, z: 3.2 }, { name: 'tree', x: -2, z: 14.8 }], CAMPS = [[-27.5, 0], [27.5, 0]], CRATE = 1.1;
  const cellOf = (x, z) => [clamp(Math.floor((x + WIDE / 2) / CELL), 0, GW - 1), clamp(Math.floor((z + DEEP / 2) / CELL), 0, GH - 1)], at = (x, z) => { const [i, j] = cellOf(x, z); return j * GW + i; };
  // 1: nobody can walk here. 2: nor see across.
  function fill(solid, [x, z, hx, hz], v) { const [i0, j0] = cellOf(x - hx + 0.01, z - hz + 0.01), [i1, j1] = cellOf(x + hx - 0.01, z + hz - 0.01); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) solid[j * GW + i] = Math.max(v, solid[j * GW + i]); }
  function plan(town) { const solid = new Uint8Array(GW * GH); HOUSES.forEach((h) => fill(solid, h, 2)); fill(solid, WELL, 1); GATES.forEach((g, k) => town.shut[k] && fill(solid, [g.x, g.z, g.hx, g.hz], 2)); town.crates.forEach(([x, z]) => fill(solid, [x, z, CRATE, CRATE], 2)); return solid; }
  const FAR = 1e6;
  // How far it is to walk from (x, z) to every cell: |gradient| = 1, solved by sweeping the grid from its four corners.
  function reach(solid, x, z) {
    const d = new Float32Array(GW * GH).fill(FAR); d[at(x, z)] = 0; const h = CELL; let more = true;
    for (let round = 0; round < 12 && more; round++) { more = false;
      for (let s = 0; s < 4; s++) for (let b = 0; b < GH; b++) { const j = s & 1 ? GH - 1 - b : b; for (let a = 0; a < GW; a++) { const i = s & 2 ? GW - 1 - a : a, k = j * GW + i; if (solid[k]) continue;
        const p = Math.min(i ? d[k - 1] : FAR, i < GW - 1 ? d[k + 1] : FAR), q = Math.min(j ? d[k - GW] : FAR, j < GH - 1 ? d[k + GW] : FAR); if (p >= FAR && q >= FAR) continue; const v = Math.abs(p - q) >= h ? Math.min(p, q) + h : (p + q + Math.sqrt(2 * h * h - (p - q) * (p - q))) / 2; if (v < d[k] - 1e-3) { d[k] = v; more = true; } } } }
    return d;
  }
  function sees(solid, ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.42), dx = (bx - ax) / n, dz = (bz - az) / n; let x = ax, z = az; for (let k = 1; k < n; k++) { x += dx; z += dz; if (solid[((z + DEEP / 2) / CELL | 0) * GW + ((x + WIDE / 2) / CELL | 0)] === 2) return false; } return true; }
  // The longest line of sight between two places where somebody can stand. Works for some milliseconds, returns true when done.
  function look(s, until) {
    const { solid } = s, q = (s.look ||= { spots: [], a: 0, long: 0, line: null }); if (!q.spots.length) for (let z = -DEEP / 2 + 1; z < DEEP / 2; z += 1.5) for (let x = -WIDE / 2 + 1; x < WIDE / 2; x += 1.5) if (!solid[at(x, z)]) q.spots.push([x, z]);
    for (; q.a < q.spots.length; q.a++) { if (performance.now() > until) return false; const [ax, az] = q.spots[q.a]; for (let b = q.a + 1; b < q.spots.length; b++) { const [bx, bz] = q.spots[b], d = Math.hypot(bx - ax, bz - az); if (d > q.long && sees(solid, ax, az, bx, bz)) { q.long = d; q.line = [ax, az, bx, bz]; } } }
    s.sight = { long: q.long, line: q.line }; return true;
  }

  // ---------------------------------------------------------------- one round: both teams run to the three places, hold them and shoot what they see
  const RANGE = 17, TICK = 0.2;
  const dice = (r) => { const v = Math.sin((r.n += 1) * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  function newRound(seed, study, size, speed) {
    const r = { n: seed * 37.7 + 5, t: 0, men: [], study, speed, over: 0, dead: [], shots: [] }; for (const team of [0, 1]) for (let k = 0; k < size; k++) { const [x, z] = study.camps[team], a = (k / size) * TAU; r.men.push({ team, x: x + 0.9 * Math.cos(a), z: z + 0.9 * Math.sin(a), goal: Math.floor(dice(r) * 3), pace: 0.94 + 0.12 * dice(r), wait: 0.3 * dice(r), hp: 1, off: [(dice(r) - 0.5) * 5, (dice(r) - 0.5) * 3], held: 0, dir: team ? -1 : 1, step: 0, id: k }); }
    for (const m of r.men) if (r.study.solid[at(m.x, m.z)]) [m.x, m.z] = study.camps[m.team]; return r;
  }
  const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function round(r, dt) {
    r.t += dt; const { solid, to } = r.study, live = r.men.filter((m) => m.hp > 0);
    for (const m of live) {
      let foe = null, best = RANGE; for (const o of live) if (o.team !== m.team) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < best && sees(solid, m.x, m.z, o.x, o.z)) { best = d; foe = o; } } m.foe = foe; m.moving = false; m.aim = foe ? (m.aim || 0) + dt : 0;
      const field = to[m.goal], k = at(m.x, m.z), left = field[k]; m.ready = left < 4.5 ? (m.ready || 0) + dt : 0; // how long it has had to pick its spot
      if (foe) { m.wait -= dt; m.face = Math.atan2(foe.x - m.x, foe.z - m.z); if (m.wait <= 0 && m.aim > (m.ready > 0.5 ? 0.1 : 0.55)) { m.wait = 0.55 + 0.25 * dice(r); const p = (m.ready > 0.5 ? 0.60 : 0.20) * clamp(1.25 - best / 34, 0.4, 1.1) * (foe.ready > 0.5 ? 0.5 : 1), hit = dice(r) < p; r.shots.push({ a: [m.x, m.z], b: [foe.x, foe.z], team: m.team, t: 0, hit }); if (hit) foe.hit = true; } }
      else if (left > 2.4 || left >= FAR) {
        let i = k % GW, j = (k / GW) | 0, bx = 0, bz = 0, low = left; for (const [a, b] of NEAR) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= GW || v >= GH) continue; const q = v * GW + u; if (solid[q] || (a && b && (solid[j * GW + u] || solid[v * GW + i]))) continue; const slope = (field[q] - left) / Math.hypot(a, b); if (slope < low - left && field[q] < left) { low = left + slope; bx = a; bz = b; } }
        if (bx || bz) { const l = Math.hypot(bx, bz), s = r.speed * m.pace * dt; m.vx = lerp(m.vx || 0, bx / l, 0.5); m.vz = lerp(m.vz || 0, bz / l, 0.5); let nx = m.x + m.vx * s, nz = m.z + m.vz * s; if (solid[at(nx, nz)]) { nx = m.x + (bx / l) * s; nz = m.z + (bz / l) * s; } if (solid[at(nx, nz)]) { nx = (i + bx + 0.5) * CELL - WIDE / 2; nz = (j + bz + 0.5) * CELL - DEEP / 2; } m.x = nx; m.z = nz; m.step += s; m.moving = true; m.face = Math.atan2(m.vx, m.vz); } m.held = 0;
      } else { m.held += dt; if (m.held > 5 + 3 * dice(r)) { m.goal = Math.floor(dice(r) * 3); m.held = 0; } }
    }
    for (const m of live) if (m.hit) { m.hp = 0; m.hit = false; m.out = 0; r.dead.push([m.x, m.z, m.team]); } for (const m of r.men) if (m.hp <= 0) m.out += dt; for (const s of r.shots) s.t += dt; if (r.shots.length && r.shots[0].t > 0.3) r.shots = r.shots.filter((s) => s.t < 0.3);
    const a = r.men.some((m) => !m.team && m.hp > 0), b = r.men.some((m) => m.team && m.hp > 0); if (!a || !b) { r.won ??= a ? 0 : b ? 1 : 2; r.over += dt; }
  }

  // ---------------------------------------------------------------- what follows from the plan: times, sight, and 200 rounds
  const ROUNDS = 200;
  function study(town, speed, size) {
    const solid = plan(town), from = town.camps.map(([x, z]) => reach(solid, x, z)), to = POINTS.map((p) => reach(solid, p.x, p.z)), times = POINTS.map((p) => from.map((f) => f[at(p.x, p.z)] / speed));
    return { solid, camps: town.camps.map((c) => [...c]), from, to, times, sight: null, speed, size, k: 0, wins: [0, 0, 0], dead: [], done: false, run: null };
  }
  function trial(s, budget) {
    const until = performance.now() + budget; if (!s.sight && !look(s, until)) return;
    while (s.k < ROUNDS && performance.now() < until) { const r = (s.run ||= newRound(s.k + 1, s, s.size, s.speed)); for (let k = 0; k < 8 && r.won === undefined && r.t < 60; k++) round(r, TICK); if (r.won === undefined && r.t < 60) continue; s.wins[r.won ?? 2]++; s.dead.push(...r.dead); s.k++; s.run = null; } if (s.k >= ROUNDS) s.done = true;
  }
  // ---------------------------------------------------------------- the demo: what is on the table, and the tour that plays by itself
  const TEAMS = ['coral', 'teal'], HUES = [C.accent, C.teal], TILT = 0.94, CRATES = 8;
  const camera = new T.PerspectiveCamera(16.7, W / VIEW, 20, 400); camera.position.set(0, 133 * Math.sin(TILT), 133 * Math.cos(TILT)); camera.lookAt(0, 0.6, 0.6); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  const screen = (x, y, z) => GL.toScreen([x, y, z], camera, 0, 0, W, VIEW) || [-99, -99];
  const under = (mx, my, y = 0) => { const v = new T.Vector3((mx / W) * 2 - 1, 1 - (my / VIEW) * 2, 0.5).unproject(camera).sub(camera.position), k = (y - camera.position.y) / v.y; return [camera.position.x + v.x * k, camera.position.z + v.z * k]; };
  const START = () => ({ shut: GATES.map((_, k) => k === 1 || k === 3 || k === 5), crates: [], camps: CAMPS.map((c) => [...c]) });
  const RACE = 0, LOOK = 1, FALLS = 2, CLEAR = 3;
  function init(P = { speed: 5, size: 5 }) {
    const S = { t: 0, town: START(), mode: RACE, since: 0, front: 0, ink: 1, fall: 0, lifts: GATES.map(() => 0), seed: 0, drag: null, over: null, hand: null, rest: 0, tour: { k: 0, t: 0 }, share: 0.5, key: '' };
    S.key = `${P.speed} ${P.size}`; S.study = study(S.town, P.speed, P.size); S.field = new Float32Array(GW * GH * 4); aim(S); S.field.set(S.goal); S.lifts = S.town.shut.map(Number); race(S); return S;
  }
  const CAP = 90;
  // The two distances for the picture. They run a little way into the walls, so the ink has a clean edge there. The third number is the shade beside a wall.
  function aim(S) {
    const { from, solid } = S.study, out = (S.goal ||= new Float32Array(GW * GH * 4));
    from.forEach((d, team) => { let a = d; for (let n = 0; n < 3; n++) { const b = a.slice(); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i; if (a[k] < FAR) continue; const low = Math.min(i ? a[k - 1] : FAR, i < GW - 1 ? a[k + 1] : FAR, j ? a[k - GW] : FAR, j < GH - 1 ? a[k + GW] : FAR); if (low < FAR) b[k] = low + CELL * 0.4; } a = b; } for (let k = 0; k < a.length; k++) out[k * 4 + team] = Math.min(CAP, a[k]); });
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { let sum = 0, n = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= GW || v >= GH) continue; const w = 1 / (1 + a * a + b * b); sum += solid[v * GW + u] === 2 ? w : 0; n += w; } out[(j * GW + i) * 4 + 2] = sum / n; }
  }
  function race(S) { S.mode = RACE; S.since = 0; S.front = 0; S.round = newRound(++S.seed * 3 + 400, S.study, S.study.size, S.study.speed); }
  function changed(S, P) { S.study = study(S.town, P.speed, P.size); aim(S); S.mode = LOOK; S.since = 0; S.round = null; }
  // The nearest place to (x, z) with room around it. A crate stays off the three places everybody runs to.
  const OFF = 3.2, onGoal = (x, z) => POINTS.some((p) => Math.hypot(p.x - x, p.z - z) < OFF);
  function room(town, x, z, r, own = null, crate = false) {
    const solid = plan({ ...town, crates: town.crates.filter((c) => c !== own) }), free = (x, z) => { for (let a = -r; a <= r; a += CELL) for (let b = -r; b <= r; b += CELL) if (Math.abs(x + a) > WIDE / 2 || Math.abs(z + b) > DEEP / 2 || solid[at(x + a, z + b)]) return false; return true; };
    for (let d = 0; d < 12; d += 0.5) for (let k = 0; k < (d ? 16 : 1); k++) { const u = x + d * Math.cos((k / 16) * TAU), v = z + d * Math.sin((k / 16) * TAU); if (free(u, v) && !(crate && onGoal(u, v))) return [u, v]; } return null;
  }
  const campAt = (S, team, x, z) => room(S.town, team ? clamp(x, 5, 30) : clamp(x, -30, -5), clamp(z, -18, 18), 1);
  function pick(S, mx, my) {
    let best = null, least = 27; const offer = (what, x, y, z, more = 0) => { const [a, b] = screen(x, y, z), d = Math.hypot(mx - a, my - b) + more; if (d < least) { least = d; best = what; } };
    S.town.camps.forEach(([x, z], k) => offer({ camp: k }, x, 1.6, z, -6)); S.town.crates.forEach((c) => offer({ crate: c }, c[0], 1, c[1], 8)); GATES.forEach((g, k) => offer({ gate: k }, g.x, S.town.shut[k] ? 1 : 0, g.z, 5)); return best;
  }
  function drop(S, x, z) { const { town } = S; if (town.crates.length >= CRATES || town.camps.some((c) => Math.hypot(c[0] - x, c[1] - z) < 3)) return false; const spot = room(town, x, z, 1, null, true); if (!spot || Math.hypot(spot[0] - x, spot[1] - z) > 3) return false; town.crates.push(spot); return true; }
  const TOUR = [{ wait: 25 }, { gate: 1, wait: 0.2 }, { gate: 3, wait: 0.2 }, { gate: 5, wait: 23 }, { camp: 0, to: [-20.5, 0], wait: 25 }];
  function tour(S, dt, P) {
    const c = S.tour, step = TOUR[c.k]; if (!c.k && !c.t && c.again) { S.town = START(); changed(S, P); } c.again = true; c.t += dt;
    const act = step.gate !== undefined ? 1.1 : step.camp !== undefined ? 3 : 0;
    if (act && c.t < act + 0.4) {
      if (step.gate !== undefined) { const g = GATES[step.gate], p = screen(g.x, 1, g.z), v = soft(c.t / 0.9); S.hand = [lerp(p[0] + 40, p[0], v), lerp(p[1] + 60, p[1], v), Math.min(1, c.t * 4)]; if (c.t >= 1 && !c.did) { c.did = true; S.town.shut[step.gate] = !S.town.shut[step.gate]; changed(S, P); } }
      else { const v = soft((c.t - 0.9) / 1.8), x = lerp(CAMPS[step.camp][0], step.to[0], v), z = lerp(CAMPS[step.camp][1], step.to[1], v); const p = screen(x, 1.6, z), u = soft(c.t / 0.8); S.hand = [lerp(p[0] + 50, p[0], u), lerp(p[1] + 70, p[1], u), Math.min(1, c.t * 3)]; if (c.t > 0.9 && c.t < act) { S.town.camps[step.camp] = campAt(S, step.camp, x, z) || S.town.camps[step.camp]; changed(S, P); } }
    }
    if (c.t > act + 0.4 + step.wait) { c.k = (c.k + 1) % TOUR.length; c.t = 0; c.did = false; }
  }
  function update(S, dt, P, I) {
    S.t += dt; S.since += dt; S.hand = null; const m = I.mouse, key = `${P.speed} ${P.size}`; if (key !== S.key) { S.key = key; changed(S, P); }
    if (!I.auto) {
      S.rest = 25; S.tour = { k: 0, t: 0, again: true }; const inside = m.y < VIEW && m.inside; S.over = S.drag || (inside ? pick(S, m.x, m.y) : null); S.spot = inside && !S.over ? under(m.x, m.y) : null;
      if (m.clicked && m.y < VIEW) { const it = pick(S, m.x, m.y); S.drag = { ...it, x: m.x, y: m.y, far: false }; const p = under(m.x, m.y), c = it?.camp !== undefined ? S.town.camps[it.camp] : it?.crate; S.drag.off = c ? [c[0] - p[0], c[1] - p[1]] : null; }
      const d = S.drag; if (d) {
        d.far ||= Math.hypot(m.x - d.x, m.y - d.y) > 5; const p = under(m.x, clamp(m.y, 0, VIEW));
        if (m.down && d.far && d.off) { const x = p[0] + d.off[0], z = p[1] + d.off[1]; if (d.camp !== undefined) { const to = campAt(S, d.camp, x, z), c = S.town.camps[d.camp]; if (to && (to[0] !== c[0] || to[1] !== c[1])) { S.town.camps[d.camp] = to; changed(S, P); } } else { const to = room(S.town, clamp(x, -30, 30), clamp(z, -18, 18), 1, d.crate, true); if (to && (to[0] !== d.crate[0] || to[1] !== d.crate[1])) { [d.crate[0], d.crate[1]] = to; changed(S, P); } } }
        if (!m.down) { S.drag = null; if (!d.far) { if (d.gate !== undefined) { S.town.shut[d.gate] = !S.town.shut[d.gate]; changed(S, P); } else if (d.crate) { S.town.crates.splice(S.town.crates.indexOf(d.crate), 1); changed(S, P); } else if (d.camp === undefined && drop(S, ...p)) changed(S, P); } }
      }
    } else { S.drag = S.over = S.spot = null; S.rest -= dt; if (S.rest <= 0) tour(S, dt, P); }
    const s = S.study; if (!s.done && !(S.drag?.far && S.since < 0.15)) trial(s, 5); if (s.done && !s.map) s.map = fallen(s.dead);
    const v = 1 - Math.exp(-9 * dt), { field, goal } = S; for (let k = 0; k < field.length; k++) field[k] += (goal[k] - field[k]) * v;
    if (S.mode === RACE) { S.front = Math.min(CAP, S.since * P.speed); for (let k = S.since > 12 ? 3 : 1; k > 0; k--) round(S.round, Math.min(dt, 0.05)); if (S.round.over > 1.6 || S.since > 34) { S.mode = s.done ? FALLS : LOOK; S.since = 0; } }
    else if (S.mode === LOOK) { S.front = CAP * 2; if (S.since > 2.6 && !S.drag) { S.mode = CLEAR; S.since = 0; } }
    else if (S.mode === FALLS) { if (S.since > 6) { S.mode = CLEAR; S.since = 0; } }
    else if (S.since > 0.7) race(S);
    S.ink = near(S.ink, S.mode === RACE || S.mode === LOOK ? 1 : 0, S.mode === LOOK ? 9 : 6, dt); if (S.mode === RACE && S.since < 0.05) S.ink = 1; S.fall = near(S.fall, S.mode === FALLS ? 1 : 0, 5, dt);
    S.lifts = S.lifts.map((v, k) => near(v, S.town.shut[k] ? 1 : 0, 9, dt)); const all = s.wins[0] + s.wins[1]; if (s.k > 20 && all) S.share = near(S.share, s.wins[0] / all, 6, dt);
  }
  // Where players fell in all the rounds, as a soft map from 0 to 1.
  function fallen(dead) {
    let a = new Float32Array(GW * GH); for (const [x, z] of dead) a[at(x, z)]++;
    for (let n = 0; n < 3; n++) for (const step of [1, GW]) { const b = a.slice(); for (let k = 0; k < a.length; k++) b[k] = ((a[k - step] || 0) + 2 * a[k] + (a[k + step] || 0)) / 4; a = b; } const most = Math.max(...a, 1e-6); return a.map((v) => Math.sqrt(v / most));
  }

  // ---------------------------------------------------------------- shaders
  const SUN = [-0.52, 0.72, 0.30], UPSUN = `normalize(vec3(${SUN.map((v) => v.toFixed(2)).join(', ')}))`;
  const SURFACE = `${NOISE} ${BUMP} ${SHADOW} uniform float uTime, uFront, uInk, uFall, uRing; uniform highp sampler2D uField; uniform sampler2D uHeat;
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    const vec3 CORAL = vec3(1.0, 0.085, 0.055), TEAL = vec3(0.030, 0.520, 0.420);
    vec3 cell(ivec2 c) { return texelFetch(uField, clamp(c, ivec2(0), ivec2(${GW - 1}, ${GH - 1})), 0).rgb; }
    vec3 field(vec2 p) { vec2 g = (p + vec2(${WIDE / 2}.0, ${DEEP / 2}.0)) / ${CELL} - 0.5; ivec2 i = ivec2(floor(g)); vec2 f = fract(g); return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + ivec2(1, 1)), f.x), f.y); }
    // The color of the ink at a place and, in w, how much of it there is.
    vec4 ink(vec2 p, vec3 d) {
      float first = min(d.x, d.y), grain = cloudy(p * 0.55), edge = uFront - first + (grain - 0.5) * 2.4 + (noise(p * 3.1) - 0.5) * 0.5; if (first > 80.0) return vec4(1.0, 1.0, 1.0, 0.0);
      float wet = smoothstep(0.0, 0.35, edge), gap = abs(d.x - d.y) + (noise(p * 1.7) - 0.5) * 0.35, seam = smoothstep(0.28, 0.62, gap), rim = exp(-max(edge, 0.0) * 1.5) * 0.55 + exp(-max(gap - 0.5, 0.0) * 1.6) * 0.30;
      float r = first / uRing, line = 1.0 - smoothstep(0.6, 1.6, abs(fract(r + 0.5) - 0.5) / max(fwidth(r), 1e-4)); line *= step(0.5, r);
      float much = 0.60 + 0.34 * grain + rim + 0.34 * line - 0.12 * smoothstep(0.45, 0.75, noise(p * 7.0)); return vec4(d.x < d.y ? CORAL : TEAL, clamp(much, 0.0, 1.25) * wet * seam);
    }
    vec3 dye(vec3 base, vec4 k, float much) { return base * pow(k.rgb, vec3(k.w * much)); }
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; if (!gl_FrontFacing) N = -N; float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), shine = 0.0, thin = 0.08; vec3 bounce = vec3(0.0);
      if (kind == 20.0) {
        vec2 p = vAt.xz; vec3 d = field(p); ao = 1.0 - 0.62 * smoothstep(0.0, 0.75, d.z); base = vec3(0.86, 0.845, 0.81) * (0.955 + 0.07 * noise(p * 9.0) + 0.03 * noise(p * 31.0));
        vec4 k = ink(p, d); base = dye(base, k, uInk); float h = texture2D(uHeat, (p + vec2(${WIDE / 2}.0, ${DEEP / 2}.0)) / vec2(${WIDE}.0, ${DEEP}.0)).r * uFall; h = smoothstep(0.10, 1.0, h + 0.10 * (noise(p * 2.3) - 0.5) * step(0.03, h)); base *= pow(vec3(0.42, 0.10, 0.62), vec3(h * 1.9)); shine = 0.10 * k.w * uInk;
      } else if (kind == 21.0) { gl_FragColor = vec4(vTint, 1.0); return; }
      else if (kind == 22.0) { vec2 b = abs(vAt.xz) - vec2(33.2, 21.2); float r = length(max(b, 0.0)); base = vec3(0.150, 0.215, 0.250) * (0.95 + 0.1 * noise(vAt.xz * 1.5)); ao = mix(0.30, 1.0, smoothstep(0.0, 3.0, r)); }
      else if (kind == 12.0) { vec3 q = vOwn; float g = noise(vec2((q.x + q.y * 0.3) * 0.9, (q.z + q.y) * 9.0)); base *= 0.84 + 0.26 * g; shine = 0.12; }
      else if (kind == 10.0) { base = vTint; shine = 0.55; thin = 0.22; }
      else if (kind == 0.0) {
        base *= 0.955 + 0.08 * noise(vOwn.xy * 4.0 + vOwn.z * 5.0); thin = 0.14;
        if (abs(N.y) < 0.6 && vAt.y < 3.2) { vec2 p = vAt.xz + N.xz * 0.5; vec3 d = field(p); vec4 k = ink(p, d); float climb = min(0.75, max(uFront - min(d.x, d.y), 0.0) * 0.05) * (0.45 + 1.1 * noise(vec2(p.x + p.y, 1.0) * 2.2)); base = dye(base, k, uInk * smoothstep(climb, climb - 0.35, vAt.y) * 0.85); bounce = k.rgb * min(k.w, 1.0) * uInk * exp(-vAt.y * 0.9) * 0.30; }
      }
      float s = sunlit(vAt, N), d = max((dot(N, ${UPSUN}) + thin) / (1.0 + thin), 0.0);
      vec3 light = mix(vec3(0.36, 0.34, 0.36), vec3(0.40, 0.47, 0.60), N.y * 0.5 + 0.5) * ao * (0.6 + 0.4 * ao) + vec3(1.0, 0.86, 0.66) * d * s * 1.02 + bounce * ao;
      vec3 c = base * light + vec3(1.0, 0.92, 0.80) * pow(max(dot(N, normalize(${UPSUN} + V)), 0.0), 42.0) * shine * s; gl_FragColor = vec4(c, 1.0);
    }`;

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null;
  function build(art) {
    const film = Levels.studio({ shadow: matchMedia('(pointer: coarse)').matches ? 1024 : 2048 }), field = new T.DataTexture(new Float32Array(GW * GH * 4), GW, GH, undefined, T.FloatType), heat = new T.DataTexture(new Uint8Array(GW * GH * 4), GW, GH); heat.minFilter = heat.magFilter = T.LinearFilter;
    const u = { uTime: { value: 0 }, uWind: { value: 1 }, uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: film.shadowSize }, uField: { value: field }, uHeat: { value: heat }, uFront: { value: 0 }, uInk: { value: 1 }, uFall: { value: 0 }, uRing: { value: 10 } };
    const scene = new T.Scene(), skin = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, uniforms: u, side: T.DoubleSide }), add = (m) => { m.frustumCulled = false; scene.add(m); return m; }, one = (geo) => add(new T.Mesh(geo, skin)), crew = (geo, n) => { const m = add(new T.InstancedMesh(geo, skin, n)); for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color(1, 1, 1)); return m; };
    const ground = one(Levels.dress(new T.PlaneGeometry(WIDE + 1, DEEP + 1).rotateX(-Math.PI / 2), '#ffffff', 20)); one(art.town.geo); one(art.board.geo); const desk = one(Levels.dress(new T.PlaneGeometry(260, 200).rotateX(-Math.PI / 2), '#ffffff', 22)); desk.position.y = -1.26;
    const G = { film, u, scene, field, heat, ground, desk, gates: crew(art.gate.geo, 8), crates: crew(art.crate.geo, CRATES), camps: crew(art.camp.geo, 2), men: crew(art.man.geo, 16), shots: crew(Levels.dress(new T.BoxGeometry(1, 1, 1), '#ffffff', 21), 40), shown: null };
    const sun = (G.sun = new T.OrthographicCamera(-37, 37, 26, -26, 1, 160)); sun.position.set(...SUN).multiplyScalar(80); sun.lookAt(0, 0, 0); sun.updateMatrixWorld(); sun.updateProjectionMatrix(); u.uShadowView.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse); return G;
  }
  const Q = new T.Object3D(), hue = new T.Color(), DEEPER = ['#f2402f', '#0f9a86'];
  const put = (mesh, k, color) => { Q.updateMatrix(); mesh.setMatrixAt(k, Q.matrix); if (color) mesh.setColorAt(k, hue.set(color)); };
  const flush = (m, n) => { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; };
  function pose(G, S) {
    const { u } = G, { town } = S; u.uTime.value = S.t; u.uFront.value = S.front; u.uInk.value = S.ink; u.uFall.value = S.fall; u.uRing.value = 2 * S.study.speed; G.field.image.data.set(S.field); G.field.needsUpdate = true;
    if (S.study.map && G.shown !== S.study.map) { G.shown = S.study.map; for (let k = 0; k < GW * GH; k++) G.heat.image.data[k * 4] = G.shown[k] * 255; G.heat.needsUpdate = true; }
    GATES.forEach((g, k) => { const up = S.lifts[k], along = g.hx > g.hz; Q.position.set(g.x, -2.04 * (1 - up), g.z); Q.rotation.set(0, along ? 0 : Math.PI / 2, 0); Q.scale.set(2 * Math.max(g.hx, g.hz), 1, 1.5); put(G.gates, k); }); flush(G.gates, 8);
    town.crates.forEach((c, k) => { c.up = near(c.up ?? 5, S.drag?.crate === c && S.drag.far ? 0.8 : 0, 12, 0.016); Q.position.set(c[0], c.up, c[1]); Q.rotation.set(0, 0.12 * Math.sin(c[0] * 7), 0); Q.scale.setScalar(1); put(G.crates, k); }); flush(G.crates, town.crates.length);
    town.camps.forEach(([x, z], k) => { Q.position.set(x, S.drag?.camp === k || (S.hand && S.tour.k === 4 && !k) ? 0.6 : 0, z); Q.rotation.set(0, k ? Math.PI : 0, 0); Q.scale.setScalar(1); put(G.camps, k, DEEPER[k]); }); flush(G.camps, 2);
    let n = 0; if (S.round) for (const m of S.round.men) { const out = m.hp <= 0 ? soft(m.out / 0.3) : 0, hop = m.moving && m.hp > 0 ? Math.abs(Math.sin(m.step * 1.9)) * 0.45 : 0; m.turn = m.face ?? 0; Q.position.set(m.x, hop + 0.45 * out - 1.2 * soft((m.out - 6) / 2 || 0), m.z); Q.rotation.set(1.5 * out + (m.moving ? 0.16 : 0), m.turn, 0, 'YXZ'); Q.scale.setScalar(1.08 * (S.mode === CLEAR ? 1 - soft(S.since / 0.5) : 1)); if (n < 16) put(G.men, n++, DEEPER[m.team]); } flush(G.men, n);
    n = 0; if (S.round && S.mode === RACE) for (const s of S.round.shots) if (n < 40 && s.t < 0.16) { const [ax, az] = s.a, [bx, bz] = s.b, v = s.t / 0.16, long = Math.hypot(bx - ax, bz - az), len = Math.min(3, long); Q.position.set(lerp(ax, bx, v), 1.5, lerp(az, bz, v)); Q.rotation.set(0, Math.atan2(bx - ax, bz - az), 0); Q.scale.set(0.16, 0.16, len); put(G.shots, n++, s.team ? '#0a5f54' : '#a3170c'); } flush(G.shots, n);
  }
  function render(ctx, G) { G.film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { glow: 0.16, cut: 0.95, light: 1.0, edge: 0.30, before(r, dark) { G.desk.visible = G.shots.visible = false; G.u.uShadow.value = null; r.setRenderTarget(dark); r.render(G.scene, G.sun); G.desk.visible = G.shots.visible = true; G.u.uShadow.value = dark.depthTexture; } }); }

  // ---------------------------------------------------------------- the lines below: when each team gets there, and who wins
  const EVEN = 0.4, first = ([a, b]) => (Math.abs(a - b) < EVEN ? null : a < b ? 0 : 1), sec = (t) => (t > 99 ? 'never' : `${t.toFixed(1)} s`);
  function chart(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); const s = S.study, x0 = 78, x1 = 372, longest = 14, X = (t) => lerp(x0, x1, clamp(t / longest, 0, 1)), y0 = VIEW + 44;
    U.text(ctx, 'When each team arrives', 12, VIEW + 21, C.ink, 14.5); for (const t of [0, 5, 10]) { ctx.fillStyle = C.grid; ctx.fillRect(X(t), y0 - 12, 1, 62); U.text(ctx, `${t} s`, X(t), H - 6, C.mute, 11.5, 'center'); }
    if (S.mode === RACE && S.since * s.speed < CAP) { const x = X(S.since); if (S.since < longest) { ctx.fillStyle = C.ink; ctx.fillRect(x - 0.75, y0 - 12, 1.5, 62); } }
    POINTS.forEach((p, k) => { const y = y0 + k * 22, [a, b] = s.times[k], who = first(s.times[k]), gap = Math.abs(a - b); U.text(ctx, p.name, 12, y + 4, C.mute, 13); ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = who === null ? C.line : HUES[who] + '66'; ctx.beginPath(); ctx.moveTo(X(a), y); ctx.lineTo(X(b), y); ctx.stroke(); for (const t of who ? [0, 1] : [1, 0]) if (s.times[k][t] < 99) U.circle(ctx, X(s.times[k][t]), y, 5.5, HUES[t]); U.text(ctx, Math.max(a, b) > 99 ? 'no way in' : who === null ? 'even' : `${gap.toFixed(1)} s`, x1 + 14, y + 4, who === null ? C.mute : HUES[who], 13); });
    const px = 442, wide = W - 12 - px, done = s.k >= ROUNDS, y = VIEW + 34, mid = px + wide * S.share; U.text(ctx, done ? `Who wins ${ROUNDS} rounds` : `round ${s.k + 1} of ${ROUNDS}`, px, VIEW + 21, C.ink, 14.5);
    ctx.save(); ctx.beginPath(); ctx.roundRect(px, y, wide, 20, 4); ctx.clip(); ctx.fillStyle = HUES[0]; ctx.fillRect(px, y, wide, 20); ctx.fillStyle = HUES[1]; ctx.fillRect(mid, y, wide, 20); ctx.restore(); ctx.fillStyle = C.bg; ctx.fillRect(mid - 1, y, 2, 20); ctx.fillStyle = C.ink; ctx.fillRect(px + wide / 2 - 0.5, y - 3, 1, 26);
    if (s.k > 20) { U.text(ctx, String(s.wins[0]), px, y + 40, HUES[0], 19); U.text(ctx, String(s.wins[1]), W - 12, y + 40, HUES[1], 19, 'right'); if (s.wins[2] > 2 && done) U.text(ctx, `${s.wins[2]} drawn`, px + wide / 2, y + 38, C.mute, 12, 'center'); }
    if (s.sight) { U.text(ctx, `${Math.round(s.sight.long)} m`, px, H - 7, C.yellow, 15); const w = ctx.measureText(`${Math.round(s.sight.long)} m`).width; U.text(ctx, 'longest view', px + w + 7, H - 7, C.mute, 12.5); }
  }
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); const art = Levels.load('town'), s = S.study; if (!art || !GL.ok()) { U.text(ctx, GL.ok() ? 'The town is being set out' : 'WebGL is not available in this browser', W / 2, VIEW / 2, C.ink, 14, 'center'); chart(ctx, S); return; }
    stage ||= build(art); pose(stage, S); render(ctx, stage);
    const showing = S.mode === FALLS ? S.fall : 0; if (showing > 0.02 && s.sight?.line) { const [ax, az, bx, bz] = s.sight.line, a = screen(ax, 0.8, az), b = screen(bx, 0.8, bz), v = soft(S.since / 0.9); ctx.globalAlpha = showing; ctx.strokeStyle = C.bg; ctx.lineWidth = 2.5; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(lerp(a[0], b[0], v), lerp(a[1], b[1], v)); ctx.stroke(); ctx.setLineDash([]); U.circle(ctx, ...a, 4, C.bg); if (v > 0.98) U.circle(ctx, ...b, 4, C.bg); pill(ctx, `${Math.round(s.sight.long)} m`, lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5) - 12, C.yellow, { align: 'center', dot: false, size: 13 }); ctx.globalAlpha = 1; }
    if (S.mode !== FALLS) POINTS.forEach((p, k) => { const [x, y] = screen(p.x, 0, p.z), [a, b] = s.times[k], who = first(s.times[k]), soon = Math.min(a, b), here = S.mode === LOOK || (S.mode === RACE && S.since >= soon), age = S.mode === RACE ? S.since - soon : 1; ctx.strokeStyle = here ? C.bg : '#10111299'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 17, 14, 0, 0, TAU); ctx.stroke(); if (here && age < 0.6) { ctx.globalAlpha = 1 - age / 0.6; ctx.beginPath(); ctx.ellipse(x, y, 17 + age * 50, 14 + age * 41, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; } pill(ctx, here ? `${p.name} ${sec(soon)}` : p.name, x, y + 17, here && who !== null ? HUES[who] : C.mute, { align: 'center', size: 12.5 }); });
    const o = S.over; if (o && !S.drag?.far) { const g = o.gate !== undefined ? GATES[o.gate] : null, [x, y] = g ? screen(g.x, 0, g.z) : o.camp !== undefined ? screen(S.town.camps[o.camp][0], 0, S.town.camps[o.camp][1]) : screen(o.crate[0], 0, o.crate[1]); ctx.strokeStyle = C.bg; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, 26, 21, 0, 0, TAU); ctx.stroke(); pill(ctx, g ? (S.town.shut[o.gate] ? 'open the gate' : 'shut the gate') : o.camp !== undefined ? 'drag the camp' : 'take it away', clamp(x, 70, W - 70), y - 48, C.ink, { align: 'center', dot: false, size: 13 }); }
    pill(ctx, S.mode === FALLS ? `where players fell in ${ROUNDS} rounds` : S.mode === RACE && S.since < 2 ? 'both teams set off' : 'who gets there first', W / 2, 8, S.mode === FALLS ? C.violet : C.ink, { align: 'center', size: 14, dot: false });
    chart(ctx, S); if (S.hand) { ctx.globalAlpha = S.hand[2]; U.pointer(ctx, S.hand[0], S.hand[1]); ctx.globalAlpha = 1; }
    U.captions = [caption(S)];
  }
  function caption(S) {
    const s = S.study, gaps = s.times.map(([a, b]) => b - a), k = gaps.reduce((best, g, i) => (Math.abs(g) > Math.abs(gaps[best]) ? i : best), 0), who = first(s.times[k]), all = s.wins[0] + s.wins[1], part = s.wins[0] / (all || 1);
    if (!s.done) return { color: C.ink, caption: `${ROUNDS} rounds are being played on the town as it is now.` }; if (s.times.flat().some((t) => t > 99)) return { color: C.bad, caption: 'One team has no way to one of the places. Open a gate or take a crate away.' };
    const best = part > 0.5 ? 0 : 1, wins = `${TEAMS[0]} ${s.wins[0]}, ${TEAMS[1]} ${s.wins[1]}`, text = TEAMS[who ?? 0][0].toUpperCase() + TEAMS[who ?? 0].slice(1);
    if (Math.abs(part - 0.5) < 0.08) return { color: C.good, caption: who === null ? `Nobody is more than ${EVEN} s ahead anywhere, and the wins are close: ${wins}.` : `Each side gets something: ${TEAMS[who]} is ${Math.abs(gaps[k]).toFixed(1)} s ahead at the ${POINTS[k].name}, yet the wins are close: ${wins}.` };
    return { color: HUES[best], caption: who === best ? `${text} reaches the ${POINTS[k].name} ${Math.abs(gaps[k]).toFixed(1)} s before the others, has time to pick a spot, and wins more: ${wins}. Give the other team a shorter way.` : `The wins lean to ${TEAMS[best]}: ${wins}. Look at who is first at each place, then change one thing.` };
  }

  define('multiplayer-maps', {
    h: H, fidelity: 'playable', play: { controls: 'tap a gate, drag a camp', tap: 'Tap' },
    params: [{ k: 'speed', label: 'Running speed', min: 3, max: 9, step: 0.5, v: 5, unit: ' m/s' }, { k: 'size', label: 'Players in a team', min: 3, max: 8, step: 1, v: 5 }],
    hint: 'Ink runs through the streets as fast as a player does, and a street takes the color of the team that gets there first. The white line is where they would meet. Three gates on the teal side are shut, so teal has to go round. Tap a gate to open or shut it, drag a camp, or tap a street to put a crate there. The rings are two seconds apart. Then compare the times with the wins below. Between rounds the town shows where players fell and how far somebody can see.',
    modelNote: 'The run times are worked out from the plan, the way you would do it with a navigation mesh. The fights are made up: players run to one of three places, shoot what they see within 17 m, and hit more often once they have had half a second to pick a spot. That rule is why arriving first wins here. In 200 rounds chance alone moves the wins by several rounds either way. The seconds belong to this town and this speed, so measure your own and check with real matches.',
    init, update, draw,
  });
})();
