// needs: glow, robot
// A boss fight with a vacuum cleaner that swallowed a rubber duck. Every attack has a warning, a strike and a rest, and a
// dash into the glowing tank during the rest is the only thing that hurts it. The line under the picture keeps how far
// every try got and which attack ended it. By himself the robot learns: an attack has to hit him before he can dodge it.
(() => {
  const { U, GL, Glow, Robot, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const { V, soft, ball, pipe, ease, toward, Poses, pose, Sound } = Robot;
  const W = U.W, VIEW = 470, H = 596, TAU = Math.PI * 2, STEP = 1 / 60;

  // ---------------------------------------------------------------- the fight as data
  const ARENA = 7.6, HOME = -4.3, HOSE = 7.9, RUN = 6.4, DASH = 19, DASH_TIME = 0.24, SAFE = 0.32, HEARTS = 2;
  const MOVES = {
    slam: { name: 'the slam', strike: 0.13 }, sweep: { name: 'the sweep', strike: 0.55 },
    suck: { name: 'the suction', strike: 1.5 }, charge: { name: 'the charge', strike: 0.9 },
  };
  // Every phase asks for something new, and the last one is the shortest.
  const PHASES = [{ hits: 3, moves: ['slam', 'sweep'] }, { hits: 3, moves: ['suck', 'slam', 'sweep'] }, { hits: 2, moves: ['charge', 'sweep', 'suck'] }];
  const PADDED = [0, 1, 2].map(() => ({ hits: 4, moves: ['slam', 'sweep'] }));
  const phases = (P) => (P.fresh ? PHASES : PADDED), total = (P) => phases(P).reduce((n, p) => n + p.hits, 0);
  const phaseOf = (P, hits) => { let k = 0, left = hits; for (const p of phases(P)) { if (left < p.hits) return k; left -= p.hits; k++; } return 2; };
  const way = (a) => [Math.sin(a), Math.cos(a)], turnBetween = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  const newBoss = () => ({ x: 0, z: HOME, yaw: 0, state: 'wake', t: 0, move: null, last: null, hits: 0, phase: 0, first: true, aim: [0, 0], a0: 0, a1: 0, side: 1, open: false, nozzle: { p: [1.6, 2.8, -0.6], d: [0, -0.5, 1] }, squash: 0, roll: 0 });
  const newBot = () => ({ x: 0, z: 5.2, vx: 0, vz: 0, face: Math.PI, hearts: HEARTS, dash: 0, cool: 0, safe: 0, hurt: 0, down: false, pace: 0, dx: 0, dz: -1 });
  const go = (b, state) => { b.state = state; b.t = 0; };
  function pick(S, P) { const b = S.boss, list = phases(P)[b.phase].moves; b.move = b.first ? list[0] : list.filter((m) => m !== b.last)[Math.floor(S.random() * (list.length - (list.includes(b.last) ? 1 : 0)))]; b.first = false; b.last = b.move; b.side = S.random() < 0.5 ? -1 : 1; go(b, 'place'); }
  function hurt(S, why) { const r = S.bot; if (r.safe > 0 || r.hurt > 0 || r.down) return false; r.hearts--; r.hurt = 1.1; r.dash = 0; S.by = why; S.events.push(['hurt', why]); S.knows[why] = (S.knows[why] || 0) + 1; if (r.hearts <= 0) { r.down = true; go(S.boss, 'gloat'); S.tries.push({ n: S.count, at: S.boss.hits / total(S.P), by: why, t: 0 }); if (S.tries.length > 7) S.tries.shift(); S.events.push(['lost']); } return true; }

  // One step. input: { x, z } to walk and `dash` to dash that way.
  function fight(S, P, input, dt) {
    const b = S.boss, r = S.bot; S.P = P; b.t += dt; S.fighting += dt;
    // the robot
    r.cool = Math.max(0, r.cool - dt); r.safe = Math.max(0, r.safe - dt); r.hurt = Math.max(0, r.hurt - dt); const len = Math.hypot(input.x, input.z);
    if (r.down || S.won > 0) { r.vx = toward(r.vx, 0, 8, dt); r.vz = toward(r.vz, 0, 8, dt); }
    else if (r.dash > 0) { r.dash -= dt; r.vx = r.dx * DASH; r.vz = r.dz * DASH; if (r.dash <= 0) { r.vx *= 0.3; r.vz *= 0.3; } }
    else { if (len > 0.1) { r.dx = input.x / len; r.dz = input.z / len; } r.vx = toward(r.vx, len > 0.1 ? r.dx * RUN : 0, 16, dt); r.vz = toward(r.vz, len > 0.1 ? r.dz * RUN : 0, 16, dt); if (input.dash && r.cool <= 0) { r.dash = DASH_TIME; r.safe = SAFE; r.cool = 0.5; S.events.push(['dash']); } }
    if (b.state === 'strike' && b.move === 'suck' && !r.down) { const n = b.nozzle.p, dx = n[0] - r.x, dz = n[2] - r.z, l = Math.hypot(dx, dz) || 1, pull = 5.0 * ease(b.t / 0.3) * (r.dash > 0 ? 0.3 : 1); r.x += dx / l * pull * dt; r.z += dz / l * pull * dt; }
    r.x += r.vx * dt; r.z += r.vz * dt; const out = Math.hypot(r.x, r.z); if (out > ARENA) { r.x *= ARENA / out; r.z *= ARENA / out; } r.z = Math.max(r.z, -3.2); // the boss keeps the back of the rug
    { const dx = r.x - b.x, dz = r.z - b.z, l = Math.hypot(dx, dz) || 1e-4, touch = 2.75; if (l < touch && b.state !== 'dead') { r.x = b.x + dx / l * touch; r.z = b.z + dz / l * touch; if (r.dash > 0) { r.dash = 0; r.vx = dx / l * 9; r.vz = dz / l * 9; if (b.open) { b.open = false; b.hits++; b.squash = 1; S.events.push(['hit']); const k = phaseOf(P, b.hits); if (b.hits >= total(P)) { go(b, 'dead'); S.won = 5.2; S.events.push(['won']); S.tries.push({ n: S.count, at: 1, by: null, t: 0 }); } else if (k !== b.phase) { b.phase = k; b.first = true; go(b, 'breath'); S.events.push(['phase', k]); } else go(b, 'reel'); r.safe = 0.5; } else S.events.push(['clank']); } } }
    if (Math.hypot(r.vx, r.vz) > 0.6 && !r.hurt) r.face += turnBetween(r.face, Math.atan2(r.vx, r.vz)) * (1 - Math.exp(-18 * dt)); r.pace += Math.hypot(r.vx, r.vz) * dt * 1.7;
    // the boss
    b.squash = Math.max(0, b.squash - dt * 2.4); const toBot = Math.atan2(r.x - b.x, r.z - b.z), far = Math.hypot(r.x - b.x, r.z - b.z), face = (a, rate) => { b.yaw += turnBetween(b.yaw, a) * (1 - Math.exp(-rate * dt)); };
    const roll = (x, z, speed) => { const dx = x - b.x, dz = z - b.z, l = Math.hypot(dx, dz), s = Math.min(l, speed * dt); if (l > 1e-3) { b.x += dx / l * s; b.z += dz / l * s; } b.roll += s; return l < 0.3; };
    if (b.state === 'wake') { face(toBot, 3); if (b.t > 1.0) pick(S, P); }
    else if (b.state === 'place') {
      // it chose the attack first, and now goes to where that attack works
      face(toBot, 5); let there = true; if (b.move === 'charge') { b.lane ??= r.x > 0 ? -1 : 1; there = roll(b.lane * 5.9, clamp(r.z, -3.4, 1.6), 9); } else there = roll(clamp(r.x * 0.45, -2.6, 2.6), HOME, 7);
      if (b.t > (there ? 0.35 : 1.5)) { go(b, 'tell'); b.lane = undefined; b.aim = [r.x, r.z]; b.a0 = toBot - b.side * 1.9; b.a1 = toBot + b.side * 1.9; S.events.push(['tell', b.move]); }
    } else if (b.state === 'tell') {
      if (b.move === 'slam' && P.tell - b.t > 0.17) b.aim = [r.x, r.z]; if (b.move === 'sweep') face(lerp(toBot, b.a0, 0.35), 5); else if (b.move === 'charge') { if (P.tell - b.t > 0.2) b.aim = [r.x, r.z]; face(Math.atan2(b.aim[0] - b.x, b.aim[1] - b.z), 9); } else face(toBot, 6);
      if (b.t >= P.tell) { go(b, 'strike'); if (b.move === 'charge') { b.yaw = Math.atan2(b.aim[0] - b.x, b.aim[1] - b.z); b.from = [b.x, b.z]; } S.events.push(['strike', b.move]); }
    } else if (b.state === 'strike') {
      const u = clamp(b.t / MOVES[b.move].strike, 0, 1);
      if (b.move === 'slam') { if (u >= 1) { S.events.push(['land', b.aim]); if (Math.hypot(r.x - b.aim[0], r.z - b.aim[1]) < 1.7) hurt(S, 'slam'); } }
      else if (b.move === 'sweep') { const was = b.sweep ?? b.a0; b.sweep = lerp(b.a0, b.a1, ease(u)); const a = turnBetween(was, toBot), c = turnBetween(b.sweep, toBot); if (Math.sign(a) !== Math.sign(c) && Math.abs(a) < 0.7 && far < 9.6) hurt(S, 'sweep'); face(b.sweep, 12); }
      else if (b.move === 'suck') { face(toBot, 3.5); const n = b.nozzle.p; if (Math.hypot(r.x - n[0], r.z - n[2]) < 1.35 && r.dash <= 0 && b.t > 0.35) hurt(S, 'suck'); }
      else { const [sx, sz] = way(b.yaw); b.x += sx * 18 * dt; b.z += sz * 18 * dt; b.roll += 18 * dt; if (Math.hypot(r.x - b.x, r.z - b.z) < 2.85) hurt(S, 'charge'); if (Math.hypot(b.x, b.z) > 6.4 && b.x * sx + b.z * sz > 0) { b.t = 9; S.events.push(['crash']); } }
      if (b.t >= MOVES[b.move].strike) { b.sweep = undefined; if (b.state === 'strike') { go(b, 'rest'); b.open = true; } }
    } else if (b.state === 'rest') { face(toBot, 2.5); if (b.t > P.rest) { b.open = false; pick(S, P); } }
    else if (b.state === 'reel') { if (b.t > 0.55) pick(S, P); }
    else if (b.state === 'breath') { roll(0, HOME, 4); face(toBot, 3); if (b.t > 1.7) pick(S, P); }
    if (b.state !== 'strike') { const l = Math.hypot(b.x, b.z); if (l > 6.4) { b.x *= 6.4 / l; b.z *= 6.4 / l; } }
    if (b.state !== 'dead' && b.state !== 'rest') b.open = false; reach(S, P, dt);
  }
  // Where the nozzle is and where it points. Its place is part of the warning.
  function reach(S, P, dt) {
    const b = S.boss, r = S.bot, n = b.nozzle, [fx, fz] = way(b.yaw), t = S.t; let p = [b.x + fx * 2.6 + fz * 1.3, 2.9 + 0.25 * Math.sin(t * 2.3), b.z + fz * 2.6 - fx * 1.3], d = [r.x - p[0], 0.6 - p[1], r.z - p[2]], rate = 7;
    const u = clamp(b.t / P.tell, 0, 1), shake = (s) => Math.sin(t * 47) * s * u; if (b.state === 'tell' && P.same) { p = [b.x + fx * 2.2, 4.6 + shake(0.08), b.z + fz * 2.2]; d = [fx, -0.4, fz]; }
    else if (b.state === 'tell' || b.state === 'strike') {
      const on = b.state === 'strike', v = clamp(b.t / (MOVES[b.move]?.strike || 1), 0, 1); if (b.move === 'slam') { p = [b.aim[0] + (on ? 0 : shake(0.1)), on ? lerp(6.0, 1.32, v * v) : 4.8 + 1.4 * u, b.aim[1]]; d = [0, -1, 0]; rate = on ? 60 : 9; }
      else if (b.move === 'sweep') { const a = on ? b.sweep ?? b.a0 : b.a0 - b.side * 0.25 * u, [sx, sz] = way(a); p = [b.x + sx * HOSE, on ? 0.95 : 1.5 + shake(0.05), b.z + sz * HOSE]; d = [sx, -0.35, sz]; rate = on ? 60 : 9; }
      else if (b.move === 'suck') { const a = Math.atan2(r.x - b.x, r.z - b.z), [sx, sz] = way(on ? b.yaw : a); p = [b.x + sx * 3.4 + shake(0.05), 1.35 + (on ? 0.05 * Math.sin(t * 60) : 0), b.z + sz * 3.4]; d = [sx, -0.12, sz]; rate = 12; }
      else { p = [b.x - fx * 1.0, 5.0 + shake(0.12), b.z - fz * 1.0]; d = [-fx, 0.5, -fz]; rate = 9; }
    } else if (b.state === 'rest') { p = [n.p[0], b.move === 'slam' || b.move === 'sweep' ? 1.32 : Math.max(1.0, n.p[1] - 5 * dt), n.p[2]]; d = b.move === 'suck' ? [fx, 0.9 + 0.3 * Math.sin(t * 20), fz] : [0.12 * Math.sin(t * 17), -1, 0.12 * Math.cos(t * 13)]; const l = Math.hypot(p[0] - b.x, p[2] - b.z); if (l < 3) { p[0] = b.x + fx * 3; p[2] = b.z + fz * 3; } rate = 14; }
    else if (b.state === 'reel') { p = [b.x + fz * 2.6, 4.6, b.z - fx * 2.6]; d = [fz, 0.6, -fx]; rate = 10; } else if (b.state === 'breath') { p = [b.x + fx * 2.5, 2.2 + 0.5 * Math.abs(Math.sin(b.t * 9)), b.z + fz * 2.5]; d = [fx, -0.8 + Math.sin(b.t * 9), fz]; } else if (b.state === 'gloat') { p = [b.x + fx * 1.4 + Math.sin(t * 7) * 1.4, 5.2, b.z + fz * 1.4]; d = [Math.sin(t * 7), 0.9, 0.3]; } else if (b.state === 'dead') { p = [b.x + fx * 3 + fz * 1.6, 1.0, b.z + fz * 3 - fx * 1.6]; d = [fx, -0.7, fz]; rate = 3; }
    const l = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) { n.p[k] = toward(n.p[k], p[k], rate, dt); n.d[k] = toward(n.d[k], d[k] / l, rate, dt); }
  }

  // ---------------------------------------------------------------- the robot plays: an attack teaches him by hitting him
  function pilot(S, P) {
    const b = S.boss, r = S.bot, dx = b.x - r.x, dz = b.z - r.z, far = Math.hypot(dx, dz) || 1, ux = dx / far, uz = dz / far, input = { x: 0, z: 0, dash: false }, away = (x, z, s = 1) => { input.x = x * s; input.z = z * s; };
    const sees = b.t > 0.3 || b.state === 'strike', known = S.knows[b.move] > 0 && !(P.same && Math.floor(b.x * 7 + S.boss.hits * 3 + S.tries.length) % 2), side = r.x * uz - r.z * ux > 0 ? 1 : -1; // toward the middle of the arena
    if (r.down || S.won > 0) return input;
    if (b.state === 'rest' && b.open) { away(ux, uz); if (far < 5.8 && r.cool <= 0 && b.t > 0.2) input.dash = true; return input; }
    if (b.state === 'tell' || b.state === 'strike') {
      if (!known || !sees) {  return input; }
      if (b.move === 'slam') { away(uz * side, -ux * side); input.z += r.z < -1 ? 0.8 : 0; if (b.state === 'tell' && P.tell - b.t < 0.1) input.dash = true; }
      else if (b.move === 'sweep') { const c = b.sweep === undefined ? 9 : turnBetween(b.sweep, Math.atan2(-dx, -dz)); if (b.state === 'strike' && Math.abs(c) < 0.75) { const s = -b.side; away(-uz * s, ux * s); input.dash = true; } }
      else if (b.move === 'suck') { away(-ux * 0.8 - r.x * 0.12, 1); if (b.state === 'strike' && b.t > 0.7) input.dash = true; }
      else { const [sx, sz] = way(b.yaw), s = (r.x - b.x) * sz - (r.z - b.z) * sx > 0 ? 1 : -1, k = Math.hypot(r.x, r.z) > 6 && r.x * sz * s - r.z * sx * s > 0 ? -1 : 1; away(sz * s * k, -sx * s * k); if (b.state === 'tell' ? P.tell - b.t < 0.12 : b.t < 0.2) input.dash = true; }
      return input;
    }
    const gx = 2.2 * Math.sin(S.t * 0.7) - r.x, gz = 1.9 - r.z, l = Math.hypot(gx, gz); if (l > 0.5) away(gx / l, gz / l); return input;
  }

  // ---------------------------------------------------------------- shapes
  const RED = light('#e0212b'), RED2 = light('#8c0f1c'), INK = light('#14131a'), GREY = light('#3a3d49'), CHROME = light('#cfd6e2'), WHITE = light('#fff6e6'), YELLOW = light('#ffc21c'), BEAK = light('#ff6a1f'), TEAL = light('#1d7f86'), TEAL2 = light('#27a3a4'), WOOD = light('#7a4a2b'), CREAM = light('#f3e3c4');
  const shapes = {
    body() {
      const s = new Glow.Solid(); soft(s, [0, 0.62, 0], [4.2, 0.62, 4.5], 0.24, INK, { seg: 40, rings: 10 }); ball(s, [0, 1.15, 0], [2.1, 1.5, 2.25], RED, { seg: 44, rings: 26 }); const ring = []; for (let k = 0; k <= 40; k++) { const a = k / 40 * TAU; ring.push([Math.sin(a) * 2.1, 1.05, Math.cos(a) * 2.25]); } pipe(s, ring, 0.09, CHROME, { n: 8 });
      soft(s, [0, 0.98, 2.12], [2.0, 0.62, 0.36], 0.18, INK, { seg: 28, rings: 10 }); for (let k = 0; k < 6; k++) for (const up of [-1, 1]) s.face([[-0.82 + k * 0.3, 0.98 + up * 0.27, 2.33], [-0.58 + k * 0.3, 0.98 + up * 0.27, 2.33], [-0.70 + k * 0.3, 0.98 + up * 0.05, 2.37]], WHITE, 0.15);
      for (const k of [-1, 1]) { pipe(s, [[k * 1.75, 0.85, -0.9], [k * 2.35, 0.85, -0.9]], 0.86, INK, { n: 28 }); pipe(s, [[k * 2.3, 0.85, -0.9], [k * 2.42, 0.85, -0.9]], 0.5, CHROME, { n: 22 }); ball(s, [k * 2.42, 0.85, -0.9], [0.1, 0.24, 0.24], RED, { seg: 14, rings: 8 }); pipe(s, [[k * 0.55, 2.3, 1.55], [k * 1.12, 2.48, 1.5]], [0.05, 0.12], INK, { n: 8 }); }
      pipe(s, [[0, 2.35, 0.95], [0, 2.85, 1.05]], [0.52, 0.44], INK, { n: 20 }); pipe(s, [[0, 2.45, -0.75], [0, 2.75, -0.75]], [1.22, 1.12], INK, { n: 32 }); return s;
    },
    lid() { const s = new Glow.Solid(); ball(s, [0, 4.72, -0.75], [1.16, 0.38, 1.16], RED, { seg: 32, rings: 12 }); pipe(s, [[0, 4.5, -0.75], [0, 4.72, -0.75]], [1.18, 1.18], CHROME, { n: 32 }); pipe(s, [[-0.6, 4.95, -0.75], [-0.45, 5.35, -0.75], [0.45, 5.35, -0.75], [0.6, 4.95, -0.75]], 0.1, INK, { n: 8 }); return s; },
    eye() { const s = new Glow.Solid(); ball(s, [0, 0, 0], 0.56, light('#fff2c0'), { glow: 0.75, seg: 24, rings: 16 }); ball(s, [0, 0, 0.40], [0.26, 0.30, 0.2], INK, { seg: 18, rings: 12 }); return ball(s, [0.09, 0.12, 0.57], 0.06, WHITE, { glow: 1.5, seg: 8, rings: 6 }); },
    nozzle() { const s = new Glow.Solid(); pipe(s, [[0, 0.1, 0], [0, -0.35, 0], [0, -0.75, 0]], [0.36, 0.3], CHROME, { n: 18 }); soft(s, [0, -0.92, 0], [2.5, 0.46, 0.95], 0.18, RED, { seg: 28, rings: 10 }); soft(s, [0, -1.16, 0], [2.4, 0.14, 0.86], 0.05, INK, { seg: 24, rings: 6 }); for (let k = 0; k < 9; k++) s.box(-1.04 + k * 0.26, -1.27, 0.3, 0.11, 0.18, 0.08, YELLOW, { bevel: 0.01 }); for (let k = 0; k < 9; k++) s.box(-1.04 + k * 0.26, -1.27, -0.3, 0.11, 0.18, 0.08, YELLOW, { bevel: 0.01 }); return s; },
    duck() { const s = new Glow.Solid(); ball(s, [0, 0.1, 0], [0.62, 0.55, 0.82], YELLOW, { seg: 26, rings: 16 }); ball(s, [0, 0.36, -0.74], [0.24, 0.24, 0.28], YELLOW, { seg: 14, rings: 10 }); ball(s, [0, 0.86, 0.5], [0.42, 0.43, 0.45], YELLOW, { seg: 24, rings: 16 }); soft(s, [0, 0.8, 0.97], [0.42, 0.2, 0.38], 0.08, BEAK, { seg: 14, rings: 8 }); for (const k of [-1, 1]) { ball(s, [k * 0.55, 0.2, -0.16], [0.12, 0.25, 0.42], light('#ffb000'), { seg: 14, rings: 8 }); ball(s, [k * 0.29, 1.0, 0.78], [0.09, 0.12, 0.09], INK, { seg: 12, rings: 8 }); ball(s, [k * 0.33, 1.05, 0.85], 0.03, WHITE, { glow: 1, seg: 6, rings: 5 }); } return s; },
    room() {
      const s = new Glow.Solid(); s.box(0, -0.35, -12.6, 60, 1.3, 0.35, CREAM); // skirting
      // sofa
      const sofa = (x, z) => { soft(s, [x, 0.95, z], [9.4, 1.5, 3.0], 0.35, TEAL, { seg: 30, rings: 10 }); soft(s, [x, 2.6, z - 1.2], [9.4, 3.4, 1.0], 0.4, TEAL, { seg: 30, rings: 12 }); for (const k of [-1, 1]) { soft(s, [x + k * 4.6, 1.7, z], [1.2, 2.5, 3.2], 0.5, TEAL2, { seg: 24, rings: 12 }); soft(s, [x + k * 2.0, 1.95, z + 0.15], [3.8, 0.7, 2.5], 0.3, TEAL2, { seg: 26, rings: 10 }); } soft(s, [x - 2.9, 2.95, z - 0.2], [1.5, 1.4, 0.55], 0.25, light('#ffb347'), { seg: 20, rings: 10, turn: [-0.3, 0, 0.2] }); soft(s, [x + 2.8, 2.95, z - 0.2], [1.4, 1.3, 0.55], 0.25, light('#ff6f91'), { seg: 20, rings: 10, turn: [-0.3, 0, -0.25] }); for (const k of [-1, 1]) pipe(s, [[x + k * 4.3, 0, z + 1.2], [x + k * 4.3, 0.4, z + 1.2]], [0.14, 0.2], WOOD, { n: 8 }); }; sofa(-1.4, -10.4);
      // lamp, plant, shelf and pictures
      pipe(s, [[8.7, 0.05, -9.8], [8.7, 0.2, -9.8]], [1.0, 0.8], INK, { n: 24 }); pipe(s, [[8.7, 0.1, -9.8], [8.7, 7.0, -9.8]], 0.09, CHROME, { n: 8 }); s.turned([[1.75, 6.2], [1.0, 8.1]], 32, light('#ffd9a0'), { x: 8.7, z: -9.8, glow: 1.6 });
      pipe(s, [[-9.6, 0, -9.6], [-9.6, 1.5, -9.6]], [0.75, 1.05], light('#d8744a'), { n: 24 }); for (let k = 0; k < 11; k++) { const a = k * 2.4, l = 1.6 + (k % 3) * 0.6; pipe(s, [[-9.6, 1.4, -9.6], [-9.6 + Math.cos(a) * l * 0.5, 3.2 + (k % 4) * 0.5, -9.6 + Math.sin(a) * l * 0.4], [-9.6 + Math.cos(a) * l, 3.0 + (k % 5) * 0.55, -9.6 + Math.sin(a) * l * 0.7]], (u) => 0.32 * Math.sin(Math.PI * clamp(u * 0.9 + 0.08, 0, 1)) + 0.02, light(k % 2 ? '#2f8f5b' : '#1f6f52'), { n: 6 }); }
      for (const [x, y, w, h, c] of [[-4.6, 7.2, 2.6, 2.1, '#ffb347'], [-0.8, 7.7, 2.0, 2.6, '#6fd3e0'], [2.6, 7.1, 2.4, 1.8, '#ff8aa8']]) { s.box(x, y, -12.35, w + 0.3, h + 0.3, 0.12, WOOD); s.box(x, y, -12.27, w, h, 0.06, light(c)); ball(s, [x, y - h * 0.1, -12.22], [w * 0.26, h * 0.26, 0.04], light('#fff3d0'), { seg: 20, rings: 8 }); }
      s.box(5.6, 1.35, -12.35, 0.75, 0.95, 0.08, WHITE); return s;
    },
    plug() { const s = new Glow.Solid(); soft(s, [0, 0, 0], [0.42, 0.5, 0.55], 0.12, INK, { seg: 14, rings: 8 }); for (const k of [-1, 1]) pipe(s, [[k * 0.11, 0, -0.25], [k * 0.11, 0, -0.52]], 0.04, CHROME, { n: 6 }); return s; },
    heart: null,
    toys: [
      () => { const s = new Glow.Solid(); s.box(0, 0, 0, 0.7, 0.7, 0.7, light('#38b6ff'), { bevel: 0.07 }); return s; }, () => { const s = new Glow.Solid(); s.box(0, 0, 0, 0.62, 0.62, 0.62, light('#ffcf3a'), { bevel: 0.07 }); return s; },
      () => ball(new Glow.Solid(), [0, 0, 0], 0.4, light('#5bd66f'), { seg: 20, rings: 12, paint: (p) => (Math.abs(p[1]) < 0.1 ? light('#ffffff') : light('#5bd66f')) }),
      () => { const s = new Glow.Solid(); pipe(s, [[0, 0.32, 0], [0, -0.15, 0], [0, -0.22, 0.45]], [0.2, 0.19], (u) => (Math.floor(u * 7) % 2 ? light('#ff7ab8') : WHITE), { n: 12 }); return ball(s, [0, -0.22, 0.45], 0.19, light('#ff7ab8'), { seg: 12, rings: 8 }); },
    ],
  };
  const RUG = `{ float r = length(vOwn.xz), a = atan(vOwn.x, vOwn.z); vec3 c = vec3(0.40, 0.055, 0.12); float petals = 0.5 + 0.5 * cos(a * 12.0); c = mix(c, vec3(0.80, 0.42, 0.12), smoothstep(0.06, 0.0, abs(r - 7.7) - 0.22)); c = mix(c, vec3(0.05, 0.13, 0.26), smoothstep(7.25, 7.2, r)); c = mix(c, vec3(0.78, 0.60, 0.36), smoothstep(0.1, 0.0, abs(r - 6.3 - 0.35 * petals) - 0.08)); c = mix(c, vec3(0.09, 0.26, 0.36), smoothstep(0.05, 0.0, r - 5.3 - 0.5 * petals)); c = mix(c, vec3(0.75, 0.30, 0.10), smoothstep(0.06, 0.0, abs(r - 3.9) - 0.1)); c = mix(c, vec3(0.32, 0.05, 0.11), smoothstep(0.05, 0.0, r - 1.6 - 1.6 * pow(petals, 0.7))); c = mix(c, vec3(0.80, 0.55, 0.26), smoothstep(0.05, 0.0, r - 1.1)); diffuseColor.rgb = c * (0.8 + 0.4 * noise2(vSpot.xz * 26.0)); }`;
  const PLANKS = `{ vec2 p = vec2(vSpot.x / 1.5, vSpot.z / 7.0); float row = floor(p.x); p.y += row * 0.37; vec2 f = fract(p); float seam = min(min(f.x, 1.0 - f.x) * 1.5, min(f.y, 1.0 - f.y) * 7.0); diffuseColor.rgb = vec3(0.20, 0.088, 0.045) * (0.7 + 0.6 * hash2(vec2(row, floor(p.y)))) * (0.85 + 0.35 * noise2(vec2(vSpot.x * 9.0, vSpot.z * 0.8))) * smoothstep(0.0, 0.05, seam); }`;
  const PAPER = `{ float s = step(0.5, fract(vSpot.x / 2.6)); vec2 g = vec2(fract(vSpot.x / 1.3) - 0.5, fract(vSpot.y / 1.3 + 0.5 * floor(vSpot.x / 1.3)) - 0.5); diffuseColor.rgb = mix(vec3(0.075, 0.055, 0.17), vec3(0.095, 0.07, 0.21), s); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.13, 0.32), smoothstep(0.12, 0.09, length(g) * (1.0 + 0.4 * cos(4.0 * atan(g.x, g.y))))); }`;
  // The part of the floor an attack will reach. It fills up while the warning runs.
  const ZONE = `varying vec3 vAt3; uniform float uKind, uFill, uAlpha, uTime; uniform vec4 uA, uB;
    void main() { vec2 p = vAt3.xz; float d = 1.0, run = 0.0; vec2 q = p - uA.xy; float r = length(q), a = atan(q.x, q.y);
      if (uKind < 1.5) { d = r - uA.z; run = r / uA.z; }
      else if (uKind < 2.5) { float w = a - uB.x; w = atan(sin(w), cos(w)); d = max(max(uA.z - r, r - uA.w), (abs(w) - uB.y) * r); run = (w * uB.z + uB.y) / (2.0 * uB.y); }
      else if (uKind < 3.5) { float w = a - uB.x; w = atan(sin(w), cos(w)); d = max(max(uA.z - r, r - uA.w), (abs(w) - uB.y) * r); run = 1.0 - fract(r * 0.35 + uTime * 1.6); }
      else { vec2 f = vec2(sin(uB.x), cos(uB.x)); float along = dot(q, f), side = abs(q.x * f.y - q.y * f.x); d = max(max(-along, along - uA.w), side - uA.z); run = along / uA.w; }
      if (d > 0.0 || length(p) > 8.6) discard; float edge = smoothstep(-0.18, -0.06, d), fill = uKind > 2.5 && uKind < 3.5 ? smoothstep(0.55, 0.9, run) * 0.5 : step(run, uFill) * 0.5; float v = (0.24 + fill * 0.8 + edge * 0.6) * uAlpha; gl_FragColor = vec4(vec3(1.7, 0.05, 0.14) * v, min(1.0, v * 0.95)); }`;

  // ---------------------------------------------------------------- the set
  let stage = null; const RINGS = 52, CORD = 46, BIG = 1.3;
  function open() {
    if (stage || !T) return stage; const view = Glow.view({ shadows: true, levels: 6 }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, W / VIEW, 1, 80); scene.add(new T.HemisphereLight(0x8f9dff, 0x5a2a4a, 1.35)); const key = new T.DirectionalLight(0xffd2a0, 3.0); key.position.set(9, 16, 5); key.target.position.set(0, 0, -1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -14, right: 14, top: 13, bottom: -13, near: 1, far: 46 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04; const lamp = new T.PointLight(0xffa850, 90, 26, 1.8); lamp.position.set(8.4, 6.6, -9.0); const tank = new T.PointLight(0x5cffc0, 0, 9, 1.8); scene.add(key, key.target, lamp, tank);
    const cloth = Glow.clay({ rough: 0.9, grain: 0.24, rim: [0.10, 0.07, 0.2] }), shiny = Glow.clay({ rough: 0.28, metal: 0.05, grain: 0.02, rim: [0.35, 0.14, 0.2] }), add = (shape, material, to = scene, cast = true) => { const m = new T.Mesh(shape.build ? shape.build() : shape, material); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
    const plain = (g) => { const n = g.attributes.position.count; g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1)); return g; };
    add(shapes.room(), cloth); add(plain(new T.PlaneGeometry(70, 40).rotateX(-Math.PI / 2).translate(0, 0, 6)), Glow.clay({ rough: 0.45, grain: 0, rim: [0.02, 0.02, 0.05], color: PLANKS }), scene, false); add(plain(new T.CylinderGeometry(8.05, 8.1, 0.06, 72).translate(0, 0.02, 0)), Glow.clay({ rough: 1, grain: 0.1, rim: [0.05, 0.02, 0.06], color: RUG }), scene, false); add(plain(new T.PlaneGeometry(70, 24).translate(0, 11, -12.5)), Glow.clay({ rough: 0.95, grain: 0.05, rim: [0, 0, 0], color: PAPER }), scene, false);
    const boss = new T.Group(), top = new T.Group(); scene.add(boss); boss.add(top); add(shapes.body(), shiny, boss); add(shapes.lid(), shiny, top); const glass = new T.Mesh(new T.CylinderGeometry(1.06, 1.06, 1.85, 36, 1, true).translate(0, 3.6, -0.75), new T.MeshStandardMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.26, roughness: 0.08, emissive: 0x2affa0, emissiveIntensity: 0, depthWrite: false, side: T.DoubleSide })); glass.renderOrder = 4; top.add(glass);
    const eyes = [-1, 1].map((k) => { const g = new T.Group(); g.position.set(k * 0.78, 1.95, 1.62); add(shapes.eye(), shiny, g, false); const lid = new T.Mesh(plain(new T.SphereGeometry(0.61, 24, 10, 0, TAU, 0, Math.PI / 2)), Glow.clay({ rough: 0.3, grain: 0, rim: [0.3, 0.1, 0.1], color: `diffuseColor.rgb = vec3(${RED2.map((v) => v.toFixed(3))});`, side: T.DoubleSide })); g.add(lid); boss.add(g); return { g, lid, k }; });
    const nozzle = add(shapes.nozzle(), shiny), duck = add(shapes.duck(), shiny), plug = add(shapes.plug(), shiny), tube = (n, r, color, o) => { const m = new T.InstancedMesh(new T.CylinderGeometry(r, r, 1, 16, 1).translate(0, 0.5, 0), new T.MeshStandardMaterial({ color, roughness: 0.45, ...o }), n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; scene.add(m); return m; }, hose = tube(RINGS, 0.3, 0xffffff), cord = tube(CORD, 0.075, 0x17151d); for (let k = 0; k < RINGS; k++) hose.setColorAt(k, new T.Color(k % 2 ? 0x2c2f3a : 0x6d7385));
    const toys = shapes.toys.map((f) => f()).flatMap((shape, k) => [0, 1].map(() => add(shape, cloth))); const zoneU = { uKind: { value: 1 }, uFill: { value: 0 }, uAlpha: { value: 0 }, uTime: { value: 0 }, uA: { value: [0, 0, 1, 1] }, uB: { value: [0, 0, 1, 0] } }, zone = new T.Mesh(new T.PlaneGeometry(18, 18).rotateX(-Math.PI / 2).translate(0, 0.09, 0), new T.ShaderMaterial({ vertexShader: 'varying vec3 vAt3; void main() { vAt3 = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: ZONE, uniforms: zoneU, transparent: true, premultipliedAlpha: true, depthWrite: false })); zone.renderOrder = 2; scene.add(zone);
    const robot = Robot.make({ size: BIG }), dots = Glow.sprites(360); scene.add(robot.group, robot.cape.mesh, dots); return (stage = { view, scene, camera, key, tank, boss, top, glass, eyes, nozzle, duck, plug, hose, cord, toys, zone: zoneU, robot, dots });
  }
  const spot = T && V(); const project = (x, y, z) => { spot.set(x, y, z).project(stage.camera); return [(spot.x * 0.5 + 0.5) * W, (0.5 - spot.y * 0.5) * VIEW]; };
  const far3 = T && V(); function floorAt(px, py) { const c = stage.camera; far3.set(px / W * 2 - 1, 1 - py / VIEW * 2, 0.5).unproject(c).sub(c.position); const k = -c.position.y / Math.min(far3.y, -0.02); return [c.position.x + far3.x * k, c.position.z + far3.z * k]; }

  // ---------------------------------------------------------------- one picture
  const M = T && new T.Matrix4(), Q = T && new T.Quaternion(), A = T && V(), B = T && V(), UP = T && V(0, 1, 0), DOWN = T && V(0, -1, 0);
  const curve = (p0, p1, p2, p3, u) => { const v = 1 - u; return [0, 1, 2].map((k) => v * v * v * p0[k] + 3 * v * v * u * p1[k] + 3 * v * u * u * p2[k] + u * u * u * p3[k]); };
  function string(mesh, n, at, thick) { for (let k = 0; k < n; k++) { const a = at(k / n), c = at((k + 1) / n); B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); const l = B.length() || 1e-4; Q.setFromUnitVectors(UP, B.divideScalar(l)); const w = thick ? thick(k, k / n) : 1; M.compose(A.set(...a), Q, B.set(w, l * 1.12, w)); mesh.setMatrixAt(k, M); } mesh.instanceMatrix.needsUpdate = true; }
  function render(ctx, S, P) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); return; }
    const b = S.boss, r = S.bot, dt = S.lag, t = S.t, dead = b.state === 'dead', D = dead ? ease(b.t / 0.9) : 0; S.lag = 0;
    // the camera leans toward the fight
    const c = S.cam; c.x = toward(c.x, (r.x * 0.6 + b.x * 0.4) * 0.35, 3, dt); c.z = toward(c.z, (r.z + b.z) * 0.12, 3, dt); c.shake = toward(c.shake, 0, 7, dt); const j = c.shake * 0.35; s.camera.position.set(c.x * 0.9 + j * Math.sin(t * 73), 11.6 + j * Math.sin(t * 91), 17.4 + c.z); s.camera.lookAt(c.x, 1.15, -1.0 + c.z); s.camera.updateMatrixWorld();
    // the boss
    const q = b.squash, busy = b.state === 'tell' ? clamp(b.t / P.tell, 0, 1) : 0, hum = dead ? 0 : (0.02 + 0.05 * busy) * Math.sin(t * 60); s.boss.position.set(b.x + hum * 0.6, 0, b.z); s.boss.rotation.set(b.state === 'strike' && b.move === 'charge' ? 0.1 : b.state === 'tell' && b.move === 'charge' && !P.same ? -0.12 * busy : 0, b.yaw, (b.state === 'rest' ? 0.05 * Math.sin(b.t * 9) : 0) + 0.10 * D); const breathe = 0.02 * Math.sin(t * 5); s.boss.scale.set(1 + q * 0.18 - breathe + 0.07 * D, 1 - q * 0.26 + breathe - 0.30 * D, 1 + q * 0.18 - breathe + 0.07 * D); s.top.position.y = dead ? 0 : 0.05 * Math.sin(t * 9) * (b.open ? 1 : 0.2);
    s.glass.material.emissiveIntensity = b.open ? 0.75 + 0.35 * Math.sin(t * 12) : 0.05; const [fx, fz] = way(b.yaw); s.tank.position.set(b.x - fx * 0.7, 3.6, b.z - fz * 0.7); s.tank.intensity = b.open ? 46 + 16 * Math.sin(t * 12) : 2;
    const mood = b.state === 'rest' ? [0.15, 0.25] : b.state === 'reel' ? [0.8, -0.1] : dead ? [1.15, 0.2] : b.state === 'breath' ? [0.7, 0.3] : b.state === 'gloat' ? [0.75, 0.35] : b.state === 'tell' || b.state === 'strike' ? [b.move === 'suck' ? 0.1 : 0.55, -0.42] : [0.42, -0.22]; for (const e of s.eyes) { e.open = toward(e.open ?? 0.4, mood[0], 12, dt); e.tilt = toward(e.tilt ?? 0, mood[1], 12, dt); e.lid.rotation.set(-0.95 + e.open * 1.25, 0, e.tilt * -e.k * 1.1, 'ZXY'); const look = clamp(turnBetween(b.yaw, Math.atan2(r.x - b.x, r.z - b.z)), -0.5, 0.5); e.g.rotation.set(b.open ? 0.35 * Math.sin(t * 9 + e.k) : 0.25, b.open ? 0.35 * Math.cos(t * 9) : look, 0); }
    // hose, nozzle, cord and plug
    const n = b.nozzle, base = [b.x + fx * 1.05, 2.8 * (1 - 0.3 * D), b.z + fz * 1.05], l = Math.hypot(n.p[0] - base[0], n.p[1] - base[1], n.p[2] - base[2]); const end = n.p, back = 1.2 + l * 0.32, gulp = S.gulp; string(s.hose, RINGS, (u) => curve(base, [base[0] + fx * 0.3, base[1] + 1.2 + l * 0.28 * (1 - D * 0.8), base[2] + fz * 0.3], [end[0] - n.d[0] * back, Math.max(0.4, end[1] - n.d[1] * back), end[2] - n.d[2] * back], end, u), (k, u) => (k % 2 ? 1 : 1.13) * (1 + (gulp > 0 ? 0.9 * Math.exp(-(((u - (gulp - 0.1)) * 9) ** 2)) : 0) + (b.state === 'strike' && b.move === 'suck' ? 0.12 * Math.sin(u * 40 + t * 50) : 0))); s.nozzle.position.set(...end); B.set(...n.d).normalize(); s.nozzle.quaternion.setFromUnitVectors(DOWN, B); if (Math.abs(n.d[1]) > 0.8 || b.move !== 'slam') { Q.setFromAxisAngle(DOWN, b.move === 'sweep' && b.state !== 'place' ? Math.PI / 2 : 0); s.nozzle.quaternion.multiply(Q); }
    const wall = [5.6, 1.35, -11.95], loose = S.loose, pull = [wall[0] - 2.6 * loose, lerp(1.35, 0.25, ease(loose * 1.4)) + 1.6 * Math.sin(Math.PI * clamp(loose, 0, 1)), wall[2] + 2.8 * loose]; s.plug.position.set(...pull); s.plug.rotation.set(loose * 1.2, loose * 2.2, loose * 3); const rear = [b.x - fx * 2.2, 0.5, b.z - fz * 2.2]; string(s.cord, CORD, (u) => { const p = curve(rear, [rear[0] - fx * 2.6, 0.09, rear[2] - fz * 2.6], [pull[0] - 1.6, 0.09, pull[2] + 3.4], pull, u); return [p[0] + 0.35 * Math.sin(u * 15) * Math.sin(Math.PI * u), Math.max(0.1, p[1]), p[2] + 0.3 * Math.cos(u * 13) * Math.sin(Math.PI * u)]; });
    // the duck: in the tank, and on his head when he wins
    if (S.won > 0) { const u = clamp((5.2 - S.won - 0.5) / 1.1, 0, 1), from = [b.x - fx * 0.7, 3.0, b.z - fz * 0.7]; s.duck.position.set(lerp(from[0], r.x, u), lerp(from[1], 1.38 * BIG, u) + 5 * u * (1 - u) * 1.7, lerp(from[2], r.z, u)); s.duck.scale.setScalar(lerp(0.62, 0.6, u)); s.duck.rotation.set(0, u < 1 ? u * 9 : r.face, 0); } else { s.duck.position.set(b.x - fx * 0.75, 3.15 + 0.12 * Math.sin(t * 4), b.z - fz * 0.75); s.duck.scale.setScalar(0.62); s.duck.rotation.set(0.15 * Math.sin(t * 5), t * (b.state === 'strike' && b.move === 'suck' ? 9 : 1.4), 0.2 * Math.sin(t * 3)); }
    s.toys.forEach((m, k) => { const o = S.toys[k]; m.visible = !o.gone; m.position.set(o.x, o.y, o.z); m.rotation.set(o.a, o.b, o.c); });
    // the warning on the floor
    const zone = s.zone, showing = (b.state === 'tell' && !P.same) || (b.state === 'strike' && b.move !== 'slam'); S.zone = toward(S.zone, showing ? 1 : 0, showing ? 20 : 12, dt); zone.uAlpha.value = S.zone * (b.state === 'strike' ? 0.6 : 1); zone.uTime.value = t; zone.uFill.value = b.state === 'strike' ? 1 : busy; const toBot = Math.atan2(r.x - b.x, r.z - b.z); if (showing) { if (b.move === 'slam') { zone.uKind.value = 1; zone.uA.value = [b.aim[0], b.aim[1], 1.7, 0]; } else if (b.move === 'sweep') { zone.uKind.value = 2; zone.uA.value = [b.x, b.z, 2.4, 9.6]; zone.uB.value = [(b.a0 + b.a1) / 2, 1.9, b.side, 0]; } else if (b.move === 'suck') { zone.uKind.value = 3; zone.uA.value = [b.x, b.z, 3.0, 13]; zone.uB.value = [b.state === 'strike' ? b.yaw : toBot, 0.42, 1, 0]; } else { const a = b.state === 'strike' ? b.yaw : Math.atan2(b.aim[0] - b.x, b.aim[1] - b.z), at = b.state === 'strike' ? b.from : [b.x, b.z]; zone.uKind.value = 4; zone.uA.value = [at[0], at[1], 2.5, 14]; zone.uB.value = [a, 0, 1, 0]; } }
    // the robot
    const h = s.robot, speed = Math.hypot(r.vx, r.vz), pulled = b.state === 'strike' && b.move === 'suck'; h.group.position.set(r.x, 0.06, r.z); h.turnTo(S.won > 0 && S.won < 4.6 ? (r.face += turnBetween(r.face, 0) * Math.min(1, 6 * dt)) : r.face); h.group.scale.setScalar(BIG); let p, face = 'open', rate = 18;
    if (r.down) { const u = ease(S.fall * 2.4); h.group.quaternion.multiply(Q.setFromAxisAngle(A.set(1, 0, 0), -1.45 * u)); h.group.position.y = 0.06 + 0.24 * u + 0.9 * Math.sin(Math.PI * clamp(S.fall * 2.4, 0, 1)); p = pose({ hands: [[0.62, 0.72, 0.05], [-0.62, 0.72, 0.05]], feet: [[0.2, 0.06, 0.05], [-0.2, 0.06, 0.05]] }); face = 'hurt'; }
    else if (S.won > 0) { p = S.won < 4.0 ? pose({ sink: 0.03 * Math.sin(t * 9), hands: [[0.44, 1.16 + 0.05 * Math.sin(t * 9), 0.05], [-0.44, 1.16 - 0.05 * Math.sin(t * 9), 0.05]] }) : Poses.stand(t); face = 'happy'; } else if (r.dash > 0) { p = pose({ sink: 0.1, lean: 0.9, look: [-0.7, 0, 0], hands: [[0.24, 0.72, 0.62], [-0.24, 0.72, 0.62]], feet: [[0.1, 0.26, -0.5], [-0.1, 0.34, -0.42]], toes: [-1, -1] }); rate = 40; } else if (r.hurt > 0.7) { p = Poses.air(-1); face = 'hurt'; h.group.position.y = 0.06 + 0.5 * Math.sin(Math.PI * clamp((1.1 - r.hurt) / 0.4, 0, 1)); } else p = speed > 0.7 ? Poses.run(r.pace, clamp(speed / RUN, 0.4, 1)) : Poses.stand(t);
    h.group.visible = h.cape.mesh.visible = !(r.hurt > 0 && !r.down && Math.sin(t * 46) > 0.35); h.set(p, dt, { face, rate }); const to = [n.p[0] - r.x, n.p[2] - r.z], far = Math.hypot(...to) || 1; h.dress(dt, pulled ? { wind: [to[0] / far * 60, 6, to[1] / far * 60], pull: 5 } : { wind: [-r.vx * 2.4, 0, -r.vz * 2.4] });
    // sparks, dust and the light of the eyes
    s.dots.begin(); for (const e of S.bits) s.dots.put(e.x, e.y, e.z, e.r * (1 + e.t * e.grow), e.tint, (1 - e.t / e.long) * e.a, e.kind, { solid: e.solid, turn: e.turn || 0 }); if (!dead) for (const e of s.eyes) { e.g.getWorldPosition(A); s.dots.put(A.x + fx * 0.3, A.y, A.z + fz * 0.3, 1.5, light(b.state === 'tell' || b.state === 'strike' ? '#ff5a3a' : '#ffd98a'), 0.3); } for (let k = 0; k < 10; k++) { const a = t * 7 + k * 0.63, u = (k / 10 + t * 0.4) % 1; if (!dead) s.dots.put(b.x - fx * 0.75 + Math.cos(a) * 0.75, 2.85 + u * 1.5, b.z - fz * 0.75 + Math.sin(a) * 0.75, 0.2, light('#cbb8a0', 0.7), 0.35, DOT.puff, { solid: 0.7, turn: a }); }
    if (pulled) for (let k = 0; k < 34; k++) { const u = (U.hash(k, 1) + t * (1.2 + U.hash(k, 2))) % 1, a = b.yaw + (U.hash(k, 3) - 0.5) * 0.8 * (1 - u * 0.7), d = 3.6 + (1 - u) * 9, [sx, sz] = way(a); s.dots.put(b.x + sx * d, 0.4 + 1.0 * U.hash(k, 4) * (1 - u) + u * 0.9, b.z + sz * d, 0.09, light('#cfe8ff', 1.2), 0.8 * u, DOT.glow, { tall: 1 }); } for (let k = 0; k < 40; k++) s.dots.put(-12 + 24 * U.hash(k, 5) + Math.sin(t * 0.3 + k) * 0.6, 1 + ((U.hash(k, 6) * 8 + t * 0.12) % 8), -10 + 14 * U.hash(k, 7), 0.045, light('#ffcf9a'), 0.35); s.dots.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.5, expose: 1.12, time: t });
  }

  // ---------------------------------------------------------------- what happens to the picture and the ears
  const puff = (S, x, y, z, n, much = 1, hex = '#b9a48f') => { for (let k = 0; k < n; k++) { const a = S.random() * TAU, v = (1.5 + 3 * S.random()) * much; S.bits.push({ x, y, z, vx: Math.cos(a) * v, vy: 0.5 + 2 * S.random() * much, vz: Math.sin(a) * v, g: 0.6, t: 0, long: 0.6 + 0.6 * S.random(), r: 0.35 * much, grow: 1.6, tint: light(hex, 0.8), a: 0.5, kind: DOT.puff, solid: 0.9, turn: a }); } };
  const sparks = (S, x, y, z, n, hex, v = 6) => { for (let k = 0; k < n; k++) { const a = S.random() * TAU, u = S.random(); S.bits.push({ x, y, z, vx: Math.cos(a) * v * u, vy: 2 + v * S.random(), vz: Math.sin(a) * v * u, g: 13, t: 0, long: 0.5 + 0.5 * S.random(), r: 0.12, grow: 0, tint: light(hex, 2), a: 1, kind: DOT.glow, solid: 0 }); } };
  const ringOut = (S, x, z, r) => { for (let k = 0; k < 26; k++) { const a = k / 26 * TAU; S.bits.push({ x: x + Math.sin(a) * 0.8, y: 0.3, z: z + Math.cos(a) * 0.8, vx: Math.sin(a) * r * 3, vy: 0.6, vz: Math.cos(a) * r * 3, g: 0, t: 0, long: 0.42, r: 0.42, grow: 1.2, tint: light('#d8c3a8', 0.8), a: 0.55, kind: DOT.puff, solid: 0.8, turn: a }); } };
  function tell(S) {
    const b = S.boss, r = S.bot, on = S.sound; for (const [what, more] of S.events) {
      if (what === 'tell' && on) { if (S.P.same) Sound.tone(300, { loud: 0.12, long: 0.3 }); else if (more === 'slam') Sound.tone(180, { loud: 0.16, long: Math.max(0.2, S.P.tell), slide: 3.2, type: 'triangle' }); else if (more === 'sweep') for (const k of [0, 1]) Sound.tone(520 - k * 130, { loud: 0.14, long: 0.16, wait: k * 0.17, type: 'square' }); else if (more === 'suck') Sound.hiss({ loud: 0.3, long: Math.max(0.3, S.P.tell), low: 1800, high: 300 }); else for (const k of [0, 1, 2]) Sound.tone(90, { loud: 0.3, long: 0.2, wait: k * 0.18, slide: 1.8, type: 'sawtooth' }); }
      else if (what === 'strike' && on) Sound.hiss({ loud: 0.3, long: more === 'suck' ? 1.4 : 0.4, low: more === 'suck' ? 900 : 300, high: 2200 });
      else if (what === 'land') { S.cam.shake = 1; ringOut(S, more[0], more[1], 2.4); if (on) Sound.tone(70, { loud: 0.5, long: 0.3, slide: 0.5 }); for (const o of S.toys) { const d = Math.hypot(o.x - more[0], o.z - more[1]); if (d < 4) { o.vy = 5; o.vx += (o.x - more[0]) / (d || 1) * 3; o.vz += (o.z - more[1]) / (d || 1) * 3; } } }
      else if (what === 'crash') { S.cam.shake = 1.5; puff(S, b.x, 0.8, b.z, 16, 1.4); sparks(S, b.x, 2, b.z, 20, '#ffd27a', 8); if (on) { Sound.tone(60, { loud: 0.6, long: 0.5, slide: 0.5 }); Sound.hiss({ loud: 0.4, long: 0.4, low: 200, high: 1200 }); } }
      else if (what === 'dash') { puff(S, r.x, 0.2, r.z, 5, 0.6); if (on) Sound.hiss({ loud: 0.14, long: 0.2, low: 700, high: 2600 }); }
      else if (what === 'hit') { S.cam.shake = 0.8; S.stop = 0.09; sparks(S, (r.x + b.x) / 2, 1.8, (r.z + b.z) / 2, 26, '#7dffce', 8); if (on) { Sound.tone(660, { loud: 0.25, long: 0.5, parts: [[1, 1, 1], [1.5, 0.6, 0.7], [2.76, 0.4, 0.3]] }); Sound.tone(110, { loud: 0.4, long: 0.2, slide: 0.5 }); } }
      else if (what === 'clank') { sparks(S, r.x, 0.9, r.z, 8, '#ffffff', 4); if (on) Sound.tone(900, { loud: 0.12, long: 0.12, type: 'square' }); }
      else if (what === 'hurt') { S.cam.shake = 1; S.stop = 0.1; sparks(S, r.x, 0.9, r.z, 14, '#ff5a7a', 6); if (on) Sound.tone(300, { loud: 0.3, long: 0.4, slide: 0.35, type: 'sawtooth' }); }
      else if (what === 'phase') { S.news = { t: 0, k: more }; puff(S, b.x, 2.5, b.z, 26, 1.5); for (const o of S.toys) if (o.gone) Object.assign(o, { gone: false, x: b.x, y: 3, z: b.z, vx: (S.random() - 0.5) * 11, vy: 6, vz: 4 + S.random() * 4 }); if (on) for (const k of [0, 1, 2]) Sound.hiss({ loud: 0.3, long: 0.18, wait: k * 0.3, low: 300, high: 900 }); }
      else if (what === 'won') { S.cam.shake = 1; for (const c of ['#ffcf3a', '#ff5fa2', '#4fd8ff']) sparks(S, b.x, 4.4, b.z, 24, c, 10); if (on) { Sound.tone(420, { loud: 0.25, long: 1.3, slide: 0.12, type: 'sawtooth' }); [523, 659, 784, 1047].forEach((f, k) => Sound.tone(f, { loud: 0.2, long: 0.6, wait: 1.0 + k * 0.13 })); } }
    } S.events.length = 0;
  }
  function toys(S, dt) {
    const b = S.boss, n = b.nozzle.p; for (const o of S.toys) {
      if (o.gone) continue; if (b.state === 'strike' && b.move === 'suck') { const dx = n[0] - o.x, dz = n[2] - o.z, l = Math.hypot(dx, dz) || 1, a = Math.abs(turnBetween(b.yaw, Math.atan2(o.x - b.x, o.z - b.z))); if (a < 0.7) { o.vx += dx / l * 34 * dt; o.vz += dz / l * 34 * dt; if (l < 1.0) { o.gone = true; S.gulp = 1.2; if (S.sound) Sound.tone(200, { loud: 0.2, long: 0.2, slide: 2 }); } } }
      if (b.state === 'strike' && b.move === 'sweep' && b.sweep !== undefined) { const l = Math.hypot(o.x - b.x, o.z - b.z), a = turnBetween(b.sweep, Math.atan2(o.x - b.x, o.z - b.z)); if (l < 9.4 && Math.abs(a) < 0.16) { const [sx, sz] = way(b.sweep); o.vx = sz * b.side * 11 + sx * 3; o.vz = -sx * b.side * 11 + sz * 3; o.vy = 3.5; } }
      for (const [x, z, far] of [[b.x, b.z, 2.5], [S.bot.x, S.bot.z, 0.7]]) { const dx = o.x - x, dz = o.z - z, l = Math.hypot(dx, dz) || 1e-3; if (l < far) { o.x = x + dx / l * far; o.z = z + dz / l * far; o.vx += dx / l * 2.5; o.vz += dz / l * 2.5; } }
      o.vy -= 20 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 0.4) { o.y = 0.4; o.vy = Math.abs(o.vy) > 2 ? -o.vy * 0.4 : 0; } const k = Math.exp(-(o.y > 0.45 ? 0.5 : 4) * dt); o.vx *= k; o.vz *= k; o.a += o.vz * dt * 2; o.c -= o.vx * dt * 2; const l = Math.hypot(o.x, o.z); if (l > 8.8) { o.x *= 8.8 / l; o.z *= 8.8 / l; o.vx *= -0.4; o.vz *= -0.4; }
    }
  }

  // ---------------------------------------------------------------- the panel: how far every try got
  function panel(ctx, S, P) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); const all = total(P), list = phases(P), x0 = 26, wide = W - 76, y = VIEW + 50; let at = 0; list.forEach((p, k) => { const a = x0 + wide * at / all + (k ? 3 : 0), w = wide * p.hits / all - (k ? 3 : 0) - 3; ctx.fillStyle = '#24262e'; ctx.beginPath(); ctx.roundRect(a, y, w, 20, 7); ctx.fill(); const done = clamp((S.boss.hits - at) / p.hits, 0, 1); if (done > 0) { ctx.fillStyle = '#3fd9a0'; ctx.beginPath(); ctx.roundRect(a, y, w * done, 20, 7); ctx.fill(); } at += p.hits; });
    // the duck waits at the end
    const dx = W - 32, dy = y + 10; ctx.fillStyle = '#ffc21c'; ctx.beginPath(); ctx.ellipse(dx, dy + 5, 15, 10, 0, 0, TAU); ctx.arc(dx + 7, dy - 9, 9, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff6a1f'; ctx.beginPath(); ctx.ellipse(dx + 17, dy - 7, 5, 3, 0, 0, TAU); ctx.fill(); U.circle(ctx, dx + 9, dy - 11, 2, C.bg);
    S.tries.forEach((e, k) => { const last = k === S.tries.length - 1, x = x0 + wide * e.at, drop = ease(e.t * 3), y1 = y - 4 - (1 - drop) * 26; ctx.globalAlpha = last ? 1 : 0.55; ctx.fillStyle = e.by ? C.bad : C.good; ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x - 7, y1 - 12); ctx.lineTo(x + 7, y1 - 12); ctx.fill(); ctx.beginPath(); ctx.arc(x, y1 - 16, last ? 8 : 6, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; });
    const e = S.tries[S.tries.length - 1]; const text = e ? (e.by ? `Try ${e.n}: stopped by ${MOVES[e.by].name}` : `Try ${e.n}: the duck is free`) : 'First try'; U.text(ctx, text, x0, y + 50, e ? (e.by ? C.bad : C.good) : C.ink, 20);
    const sum = S.fighting + S.walking; if (S.walking > 0.5) { const u = S.fighting / sum; U.text(ctx, `${Math.round(100 - u * 100)} % of the time walking`, W - 26, y + 50, C.yellow, 17, 'right'); } else U.text(ctx, S.boss.phase === 0 ? 'Phase 1' : `Phase ${S.boss.phase + 1}`, W - 26, y + 50, C.mute, 17, 'right');
  }

  const again = (S) => { S.boss = newBoss(); S.bot = newBot(); S.fall = 0; S.won = 0; S.loose = 0; S.news = null; S.seen = true; };
  define('boss-fights', {
    h: H, fidelity: 'playable',
    hint: 'Move, and dash through an attack or into the green tank while the boss rests. Watch what it does before each attack. Then make the warnings shorter, give every attack the same one, or add a long walk back, and see how far you get.',
    modelNote: 'A boss made for this lesson. The parts come from it: a warning, a strike and a rest for every attack, a new attack in every phase, a short last phase, and a line that shows how far you got, as in Cuphead. The numbers are ours. When he plays by himself, the robot can dodge an attack once it has hit him, which is a simple way to show learning.',
    params: [
      { k: 'tell', label: 'Warning before an attack', min: 0.15, max: 1.6, step: 0.05, v: 0.8, unit: ' s' },
      { k: 'rest', label: 'Rest after an attack', min: 0.5, max: 3, step: 0.1, v: 1.5, unit: ' s' },
      { k: 'same', label: 'Same warning for every attack', type: 'bool', v: false },
      { k: 'fresh', label: 'Every phase brings a new attack', type: 'bool', v: true },
      { k: 'walk', label: 'Walk back after a loss', min: 0, max: 20, step: 1, v: 0, unit: ' s' },
      { k: 'sound', label: 'Sound', type: 'bool', v: true },
    ],
    play: { controls: 'arrows to move, Space to dash, or press where he should dash and hold to keep going', tap: 'Tap' },
    init(P) {
      open(); const S = { t: 0, lag: 0, acc: 0, P, random: U.rng(12), boss: newBoss(), bot: newBot(), events: [], bits: [], toys: [], knows: {}, tries: [], count: 1, fighting: 0, walking: 0, won: 0, loose: 0, fall: 0, back: 0, stop: 0, gulp: 0, zone: 0, news: null, cam: { x: 0, z: 0, shake: 0 }, mine: false, sound: false, by: null };
      for (let k = 0; k < 8; k++) { const a = k * 2.4 + 0.5, d = 4.6 + (k % 3) * 1.3; S.toys.push({ x: Math.cos(a) * d, y: 0.4, z: Math.sin(a) * d, vx: 0, vy: 0, vz: 0, a: 0, b: k, c: 0, gone: false }); } S.tries.push({ n: 1, at: 1 / 8, by: 'sweep', t: 9 }); S.count = 2; S.knows = { slam: 1 }; S.boss.t = 0.9; S.bot.z = 3.4; for (let k = 0; k < 66; k++) { S.t += STEP; fight(S, P, pilot(S, P), STEP); S.events.length = 0; } return S;
    },
    update(S, dt, P, I) {
      const m = I.mouse, r = S.bot; S.t += dt; S.lag += dt; if (!stage) return; if (S.mine === I.auto) { S.mine = !I.auto; if (S.mine) { again(S); S.tries = []; S.count = 1; S.fighting = S.walking = S.back = 0; } else S.knows = {}; } if (S.mine && P.sound && (m.down || I.keys.size)) Sound.wake(); S.sound = P.sound && S.mine && Sound.ready;
      const k = I.keys, any = (...q) => q.some((c) => k.has(c)), input = { x: (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0), z: (any('ArrowDown', 'KeyS') ? 1 : 0) - (any('ArrowUp', 'KeyW') ? 1 : 0), dash: I.pressed.has('Space') };
      if (S.mine && m.down && m.inside && m.y < VIEW) { const [x, z] = floorAt(m.x, m.y), l = Math.hypot(x - r.x, z - r.z); if (l > 0.5) { input.x = (x - r.x) / l; input.z = (z - r.z) / l; } if (m.clicked && l > 0.5) input.dash = true; S.aim = [x, z]; } else S.aim = null; S.dash ||= input.dash;
      if (S.stop > 0) { S.stop -= dt; return; } S.acc = Math.min(S.acc + dt, 0.1);
      while (S.acc >= STEP - 1e-6) {
        S.acc -= STEP; if (S.back > 0) { S.back -= STEP; S.walking += STEP; const u = 1 - S.back / Math.max(0.01, S.long); S.bot.x = lerp(-9.5, 0, ease(clamp(u * 1.02, 0, 1)) * 0.3 + u * 0.7); S.bot.z = 5.2 + 1.2 * Math.sin(u * Math.PI); S.bot.face = 1.4; S.bot.vx = 3; S.bot.pace += STEP * 9; if (S.back <= 0) { again(S); } continue; }
        fight(S, P, S.mine ? { ...input, dash: S.dash } : pilot(S, P), STEP); S.dash = false; tell(S); toys(S, STEP);
        if (S.bot.down) { S.fall += STEP; if (S.fall > 1.5) { S.count++; if (P.walk > 0) { again(S); S.back = S.long = P.walk; S.boss.t = -99; } else again(S); break; } }
        if (S.won > 0) { S.loose = Math.min(1, S.loose + STEP * 1.6); S.won -= STEP; if (S.won <= 0) { again(S); S.count++; S.knows = {}; } }
      }
      S.gulp = Math.max(0, S.gulp - dt * 1.6); for (const e of S.tries) e.t += dt; if (S.news && (S.news.t += dt) > 1.8) S.news = null;
      for (const e of S.bits) { e.t += dt; e.vy -= e.g * dt; const q = Math.exp(-2 * dt); e.vx *= q; e.vz *= q; e.x += e.vx * dt; e.y = Math.max(0.08, e.y + e.vy * dt); e.z += e.vz * dt; } S.bits = S.bits.filter((e) => e.t < e.long);
    },
    draw(ctx, S, P) {
      render(ctx, S, P); if (!stage) { ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); return; } const b = S.boss, r = S.bot;
      // hearts
      for (let k = 0; k < HEARTS; k++) { const x = 32 + k * 38, y = 30, on = k < r.hearts; ctx.fillStyle = on ? '#ff4f6e' : '#00000066'; ctx.strokeStyle = '#1a0d14'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.bezierCurveTo(x - 22, y, x - 15, y - 16, x, y - 6); ctx.bezierCurveTo(x + 15, y - 16, x + 22, y, x, y + 14); ctx.stroke(); ctx.fill(); }
      if (S.back > 0) { ctx.fillStyle = '#0b0a14aa'; ctx.fillRect(0, 0, W, VIEW); pill(ctx, W / 2, 180, `Walking back: ${Math.ceil(S.back)} s`, { size: 28, align: 'center', ink: C.yellow }); }
      else if (b.open && !r.down && S.mine) { const [x, y] = project(b.x, 6.3, b.z); pill(ctx, clamp(x, 90, W - 90), Math.max(50, y - 18), 'Dash at the tank', { size: 21, align: 'center', ink: '#7dffce' }); }
      else if (S.news) { ctx.globalAlpha = clamp((1.8 - S.news.t) * 4, 0, 1); pill(ctx, W / 2, 70, P.fresh ? `Phase ${S.news.k + 1}: ${['', 'it breathes in', 'it charges'][S.news.k]}` : `Phase ${S.news.k + 1}: the same again`, { size: 24, align: 'center' }); ctx.globalAlpha = 1; }
      else if (r.down) pill(ctx, W / 2, 70, `Hit by ${MOVES[S.by]?.name}`, { size: 26, align: 'center', ink: C.bad }); else if (S.won > 0 && S.won < 4) pill(ctx, W / 2, 60, 'The duck is free', { size: 26, align: 'center', ink: C.good });
      if (S.aim) { const [x, y] = project(S.aim[0], 0.1, S.aim[1]); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, 15, 9, 0, 0, TAU); ctx.stroke(); } panel(ctx, S, P);
    },
  });
})();
