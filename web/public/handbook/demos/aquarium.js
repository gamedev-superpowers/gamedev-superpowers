// needs: glow, robot
// Swimming in an aquarium. The rubber duck floats on the water, and dragging it moves the surface, so one visitor can look
// at every depth: water at the feet, at the waist and over the eyes. Every ledge says how far it stands out of the water
// and whether the robot can get up there. His face fills with water while he holds his breath.
(() => {
  const { U, GL, Glow, Robot, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const { V, soft, ball, pipe, ease, toward, Poses, pose, mixPose } = Robot;
  const W = U.W, VIEW = 480, H = 590, TAU = Math.PI * 2, STEP = 1 / 60;

  // ---------------------------------------------------------------- the tank. One unit is 1.25 m, so the robot is 1.8 m tall
  const METER = 1.25, TALL = 1.45, HALF = 0.32, SIDE = 5.5, FLOOR = 0.35, LOW = 0.9, HIGH = 6.35, FRONT = 1.9, BACK = -2.4;
  const WET = { feet: 0.06, waist: 0.52, eyes: 0.82 }, ENTER = 0.52, LEAVE = 0.36, FLOAT = 0.74; // shares of his height
  // Solid boxes: [left, right, bottom, top]. `ledge` marks a top he can get out on.
  const BOXES = [
    { b: [-5.5, -4.0, 0, 1.9], ledge: true }, { b: [-3.3, -1.2, 3.5, 3.86], ledge: true },
    { b: [1.3, 2.2, 2.05, 2.9] }, { b: [2.2, 3.4, 2.65, 2.9] }, { b: [3.4, 4.3, 2.05, 2.9] }, { b: [3.15, 4.3, 2.9, 4.6], ledge: true }, { b: [4.75, 5.5, 4.9, 5.85], ledge: true },
  ];
  const LEDGES = [{ box: 0, x0: -5.5, x1: -4.0, y: 1.9 }, { box: 1, x0: -3.3, x1: -1.2, y: 3.86 }, { box: 2, x0: 1.3, x1: 3.15, y: 2.9 }, { box: 5, x0: 3.15, x1: 4.3, y: 4.6 }, { box: 6, x0: 4.75, x1: 5.5, y: 5.85 }];
  const POCKET = [2.2, 3.4, 2.05, 2.65]; // air that stays in the dome of the castle
  const PEARLS = [[-4.75, 2.45], [-2.3, 0.95], [2.8, 1.0], [3.72, 5.2], [5.12, 6.42], [-2.25, 4.45]];
  const RUN = 4.4, SWIM = RUN / 2, GRAVITY = 15; // water halves his speed, as in Quake III

  // ---------------------------------------------------------------- the surface: a row of springs
  const COLS = 128, colOf = (x) => clamp(Math.round((x + SIDE) / (2 * SIDE) * (COLS - 1)), 0, COLS - 1);
  const surfaceAt = (S, x) => S.level + S.wave[colOf(x)];
  function ripple(S, dt) {
    const { wave: h, speed: v } = S; for (let q = 0; q < 2; q++) { const k = dt / 2; for (let i = 0; i < COLS; i++) { const a = h[Math.max(0, i - 1)], b = h[Math.min(COLS - 1, i + 1)]; v[i] += ((a + b - 2 * h[i]) * 900 - h[i] * 5 - v[i] * 1.3) * k; } for (let i = 0; i < COLS; i++) h[i] = clamp(h[i] + v[i] * k, -0.5, 0.7); }
  }
  const poke = (S, x, much, wide = 5) => { const c = colOf(x); for (let i = -wide * 2; i <= wide * 2; i++) if (S.speed[c + i] !== undefined) S.speed[c + i] += much * Math.exp(-((i / wide) ** 2)); };
  function splash(S, x, much) { poke(S, x, -much * 0.55); const y = surfaceAt(S, x); for (let k = 0; k < 8 + much * 5; k++) S.bits.push({ kind: 'drop', x: x + (S.random() - 0.5) * 0.6, y, z: 0.4 + (S.random() - 0.5) * 0.9, vx: (S.random() - 0.5) * 2.4, vy: (0.4 + S.random()) * Math.min(5, 1.2 + much * 0.8), t: 0, long: 1.2, r: 0.03 + 0.05 * S.random() }); }

  // ---------------------------------------------------------------- the robot. `b` holds the middle of his feet
  const inPocket = (x, y) => x > POCKET[0] && x < POCKET[1] && y > POCKET[2] && y < POCKET[3] + 0.6;
  const hits = (x, y, tall) => BOXES.find(({ b }) => x + HALF > b[0] && x - HALF < b[1] && y + tall > b[2] && y < b[3]);
  const depthOf = (S, b) => surfaceAt(S, b.x) - b.y;
  function move(S, b, dt) {
    const tall = b.swim ? 0.95 : TALL, up = b.swim ? 0.25 : 0; // stretched out in the water he is lower
    b.wall = 0; const x = b.x + b.vx * dt; if (hits(x, b.y + up, tall) || Math.abs(x) > SIDE - HALF) { b.wall = Math.sign(b.vx) || b.face; b.vx = 0; if (b.swim && Math.abs(x) < SIDE - HALF && !hits(x, b.y + up - 0.3, tall)) b.y -= 1.6 * dt; } else b.x = x;
    const y = b.y + b.vy * dt, box = hits(b.x, y + up, tall), was = b.floor; b.floor = false; b.rest = null;
    if (y + up <= FLOOR) { b.y = FLOOR - up; b.rest = FLOOR; if (b.vy < 0) { b.floor = !b.swim; b.vy = 0; } } else if (box) { if (b.vy <= 0) { b.y = box.b[3] - up; b.rest = box.b[3]; b.floor = !b.swim; } else b.y = box.b[2] - tall - up - 0.001; b.vy = 0; } else b.y = y;
    if (b.floor && !was) b.land = 1;
  }
  // The ledge he pushes against, if there is one with its top near the water and with room to stand.
  function ledgeAhead(S, b, way) { return LEDGES.find((l) => { const edge = way > 0 ? l.x0 : l.x1; return Math.abs(edge - (b.x + way * HALF)) < 0.16 && l.y > b.y + 0.35 && l.y < b.y + 3; }); }
  function live(S, P, input, dt) {
    const b = S.bot, over = (l) => (l.y - surfaceAt(S, b.x)) * METER; b.land = toward(b.land, 0, 9, dt);
    if (b.climb) { const c = b.climb; c.t += dt; const u = clamp(c.t / 0.55, 0, 1); b.y = lerp(c.y0, c.y1, ease(u * 1.6)); b.x = lerp(c.x0, c.x1, ease((u - 0.4) / 0.6)); b.vx = b.vy = 0; b.swim = false; if (u >= 1) { b.climb = null; b.floor = true; } wet(S, P, dt); return; }
    // Two depths keep him from changing his mind: one to start swimming and a smaller one to stop.
    const ground = b.swim && b.rest !== null && hits(b.x, b.rest + 0.01, TALL) === undefined ? (surfaceAt(S, b.x) - b.rest) / TALL : 9, deep = depthOf(S, b) / TALL, was = b.swim, enter = P.two ? ENTER : FLOAT, leave = P.two ? LEAVE : FLOAT;
    if (!b.swim && deep > enter) { b.swim = true; if (b.vy < -2) splash(S, b.x, -b.vy * 0.45); b.vy *= 0.35; } else if (b.swim && Math.min(deep, ground) < leave) { b.swim = false; if (ground < leave) b.y = b.rest; }
    if (b.swim !== was) { S.swaps.push(S.t); if (b.swim) b.floor = false; }
    if (input.x) b.face = Math.sign(input.x);
    if (b.swim) {
      const near = deep < FLOAT + 0.55, idle = !input.x && !input.y; let wx = input.x * SWIM, wy = input.y * SWIM; if (input.x && input.y) { wx *= 0.75; wy *= 0.75; }
      if (idle) wy = P.drift * 1.3; if (deep < FLOAT + 0.12 && wy >= 0) wy = clamp((deep - FLOAT) * 9, -1.5, wy); // the surface holds him at eye height
      const grip = idle ? 1 / Math.max(0.06, P.glide) : 5.5; b.vx = toward(b.vx, wx, grip, dt); b.vy = toward(b.vy, wy, idle && near ? 5 : grip, dt);
      if (input.jump && near) { b.vy = 5.6; b.swim = false; b.floor = false; b.free = 0.25; splash(S, b.x, 1.6); }
      const way = Math.sign(input.x); if (way && near) { const l = ledgeAhead(S, b, way); if (l && b.wall === way) { const m = over(l); if (m <= P.out) { if (m > -0.75) { b.climb = { t: 0, x0: b.x, y0: b.y, x1: (way > 0 ? l.x0 : l.x1) + way * 0.42, y1: l.y }; poke(S, b.x, 1.5); return; } } else if (!S.note || S.note.t > 0.9) S.note = { text: 'Too high', tone: C.bad, x: b.x, y: b.y - 0.35, t: 0 }; } }
    } else {
      const slow = b.floor ? 1 - 0.5 * clamp(deep / ENTER, 0, 1) : 1; b.vx = toward(b.vx, input.x * RUN * slow, b.floor ? 14 : 5, dt); b.vy -= GRAVITY * (deep > 0.1 && !b.floor ? 0.55 : 1) * dt; if (input.jump && b.floor) { b.vy = 6.4; b.floor = false; }
      if (b.floor && deep > 0.05 && Math.abs(b.vx) > 0.5 && S.random() < 0.25) poke(S, b.x + b.vx * 0.05, -0.35, 3);
    }
    move(S, b, dt); b.pace += Math.abs(b.vx) * dt * 4.2; b.stroke += (2 + Math.hypot(b.vx, b.vy) * 2.6) * dt; wet(S, P, dt);
  }
  // Which of the three places is under water, and what that does to his air.
  function wet(S, P, dt) {
    const b = S.bot, top = surfaceAt(S, b.x), eye = b.swim ? b.y + 0.62 + 0.45 * (1 - b.flat) : b.y + TALL * WET.eyes, pocket = inPocket(b.x, eye);
    b.wet = [top > b.y + TALL * WET.feet, top > b.y + TALL * WET.waist, top > eye + 0.02 && !pocket]; const under = b.wet[2];
    if (under) { b.air -= dt / P.air; if (S.random() < dt * 2.2) S.bits.push(bubble(S, b.x + b.face * 0.3, eye, 0.03 + 0.05 * S.random())); } else { if (b.air < 0.6 && !b.gasp) { b.gasp = 1; S.note = { text: pocket ? 'Air under the dome' : 'Air', tone: C.info, x: b.x, y: b.y + 2.0, t: 0 }; } b.air = Math.min(1, b.air + dt * 1.6); if (b.air >= 1) b.gasp = 0; }
    if (b.air <= 0) { b.air = 0; b.late = (b.late || 0) + dt; if (b.late > 1) { b.late -= 1; b.hurt = Math.min(15, (b.hurt || 0) + 2); b.health -= b.hurt; b.flash = 1; S.note = { text: `−${b.hurt}`, tone: C.bad, x: b.x, y: b.y + 1.9, t: 0 }; } } else { b.late = 0.999; if (!under) { b.hurt = 0; b.health = Math.min(100, b.health + dt * 30); } }
    b.flash = toward(b.flash || 0, 0, 4, dt); if (b.health <= 0) { S.bot = { ...newBot(), x: -4.75, y: 1.9 }; S.level = Math.min(S.level, 4.2); S.goal = S.level; S.note = { text: 'Out of air', tone: C.bad, x: -4.0, y: 3.8, t: -0.5 }; }
  }
  const newBot = () => ({ x: -2.6, y: 2.6, vx: 0, vy: 0, face: 1, swim: true, floor: false, wall: 0, rest: null, climb: null, air: 1, health: 100, hurt: 0, late: 0.999, pace: 0, stroke: 0, flat: 1, land: 0, wet: [true, true, true], tilt: -1.2, yaw: 1.5 });
  const bubble = (S, x, y, r) => ({ kind: 'bubble', x, y, z: 0.3 + S.random() * 0.5, vx: 0, vy: 1 + S.random() * 0.7, t: 0, long: 6, r, a: S.random() * 6 });

  // ---------------------------------------------------------------- shapes
  const STONE = light('#8d86a3'), STONE2 = light('#655f7e'), ROOF = light('#e4572e'), LOG = light('#8b5a34'), LOG2 = light('#5e3a22'), MOSS = light('#5aa05a'), YELLOW = light('#ffc21c'), BEAK = light('#ff6a1f'), INK = light('#16141c'), WHITE = light('#fdf6e6'), GOLD = light('#ffb52e'), FISH = light('#ff6b1a'), FISH2 = light('#ffd9a0'), PLASTIC = light('#1c2028');
  const bricks = (s, x0, x1, y0, y1, z0, z1, seed) => { const random = U.rng(seed), rows = Math.max(1, Math.round((y1 - y0) / 0.3)), h = (y1 - y0) / rows; for (let r = 0; r < rows; r++) { const n = Math.max(1, Math.round((x1 - x0) / 0.52)), w = (x1 - x0) / n, off = r % 2 ? 0.5 : 0; for (let k = 0; k < n + (off ? 1 : 0); k++) { const a = Math.max(x0, x0 + (k - off) * w), b = Math.min(x1, x0 + (k + 1 - off) * w); if (b - a < 0.05) continue; const v = 0.75 + random() * 0.5; soft(s, [(a + b) / 2, y0 + (r + 0.5) * h, (z0 + z1) / 2], [b - a - 0.02, h - 0.02, z1 - z0 + (random() - 0.5) * 0.06], 0.05, STONE.map((q, i) => lerp(q, STONE2[i], random() * 0.6) * v), { seg: 12, rings: 6 }); } } };
  const shapes = {
    castle() {
      const s = new Glow.Solid(); bricks(s, 1.3, 2.2, 2.05, 2.9, -1.1, 0.95, 3); bricks(s, 3.4, 4.3, 2.05, 2.9, -1.1, 0.95, 4); bricks(s, 2.2, 3.4, 2.65, 2.9, -1.1, 0.95, 6); for (const [a, b] of [[1.3, 1.62], [3.98, 4.3]]) bricks(s, a, b, FLOOR - 0.2, 2.05, -1.1, -0.2, 5); bricks(s, 1.3, 4.3, FLOOR - 0.2, 2.9, -1.4, -1.0, 8); bricks(s, 3.15, 4.3, 2.9, 4.6, -0.9, 0.85, 11);
      for (const x of [1.5, 2.0, 2.5, 3.0]) soft(s, [x, 3.02, 0.72], [0.28, 0.3, 0.3], 0.06, STONE, { seg: 12, rings: 6 }); for (const x of [3.28, 3.72, 4.16]) soft(s, [x, 4.68, -0.7], [0.26, 0.42, 0.26], 0.06, STONE, { seg: 12, rings: 6 });
      soft(s, [3.72, 3.85, 0.86], [0.36, 0.62, 0.1], 0.16, INK, { seg: 16, rings: 10 }); // the dome, where the air stays
      const arch = [[3.46, 2.0, 0.97], [3.46, 2.45, 0.97]]; for (let k = 1; k < 12; k++) { const a = Math.PI * k / 12; arch.push([2.8 + Math.cos(a) * 0.66, 2.45 + Math.sin(a) * 0.24, 0.97]); } arch.push([2.14, 2.45, 0.97], [2.14, 2.0, 0.97]); pipe(s, arch, 0.09, light('#c9a45c'), { n: 10 });
      pipe(s, [[3.72, 4.6, -0.75], [3.72, 6.1, -0.75]], 0.035, light('#d9c49a'), { n: 8 }); s.middle = [3.9, 5.8, -5]; s.face([[3.74, 6.05, -0.74], [4.5, 5.85, -0.6], [3.74, 5.6, -0.74]], ROOF); s.face([[3.74, 6.05, -0.76], [4.5, 5.85, -0.62], [3.74, 5.6, -0.76]], ROOF); s.middle = [0, 0, 0]; return s;
    },
    rock() { const s = new Glow.Solid(), random = U.rng(2); for (let k = 0; k < 26; k++) { const y = random() * 1.7, x = -5.4 + random() * (1.2 - y * 0.12); ball(s, [x, y, -0.9 + random() * 1.7], [0.38 + random() * 0.2, 0.3 + random() * 0.12, 0.45], STONE2.map((v, i) => lerp(v, STONE[i], random())), { seg: 14, rings: 10 }); } soft(s, [-4.76, 1.72, 0], [1.52, 0.36, 1.9], 0.15, STONE, { seg: 20, rings: 10 }); for (let k = 0; k < 9; k++) ball(s, [-5.3 + random() * 1.1, 1.86, -0.8 + random() * 1.4], [0.2, 0.06, 0.2], MOSS, { seg: 10, rings: 6 }); return s; },
    log() { const s = new Glow.Solid(), p = []; for (let k = 0; k <= 12; k++) p.push([-3.45 + k * 0.196, 3.64 + 0.05 * Math.sin(k * 0.9), 0]); pipe(s, p, (u) => 0.27 + 0.03 * Math.sin(u * 19), (u) => (Math.floor(u * 12) % 3 ? LOG : LOG2), { n: 16 }); soft(s, [-2.25, 3.77, 0], [2.1, 0.18, 0.6], 0.08, LOG, { seg: 14, rings: 6 }); pipe(s, [[-2.9, 3.6, -0.1], [-3.3, 2.6, -0.8], [-3.2, 1.2, -1.3], [-3.6, 0.2, -1.5]], [0.2, 0.3], LOG2, { n: 10 }); pipe(s, [[-1.7, 3.6, -0.1], [-1.2, 4.3, -0.7], [-1.35, 5.1, -1.0]], [0.16, 0.05], LOG, { n: 10 }); pipe(s, [[-1.25, 4.4, -0.7], [-0.8, 4.8, -0.9]], [0.09, 0.03], LOG, { n: 8 }); for (let k = 0; k < 7; k++) ball(s, [-3.1 + k * 0.27, 3.87, (k % 3 - 1) * 0.16], [0.17, 0.05, 0.13], MOSS, { seg: 10, rings: 6 }); return s; },
    filter() { const s = new Glow.Solid(); soft(s, [5.15, 5.375, 0], [0.82, 0.95, 1.7], 0.09, PLASTIC, { seg: 16, rings: 8 }); for (let k = 0; k < 5; k++) soft(s, [4.73, 5.1 + k * 0.14, 0], [0.03, 0.05, 1.2], 0.012, light('#46c9ff'), { seg: 8, rings: 4, glow: 0.25 }); pipe(s, [[5.2, 4.9, -0.4], [5.2, 1.2, -0.4]], 0.1, PLASTIC, { n: 12 }); return s; },
    duck() {
      const s = new Glow.Solid(); ball(s, [0, 0.1, 0], [0.82, 0.55, 0.62], YELLOW, { seg: 32, rings: 20 }); ball(s, [-0.74, 0.36, 0], [0.28, 0.24, 0.24], YELLOW, { seg: 16, rings: 10, turn: [0, 0, -0.6] }); for (const k of [-1, 1]) ball(s, [-0.16, 0.2, k * 0.55], [0.42, 0.25, 0.12], light('#ffb000'), { seg: 18, rings: 10, turn: [0, 0, -0.2] });
      ball(s, [0.5, 0.86, 0], [0.45, 0.43, 0.42], YELLOW, { seg: 28, rings: 18 }); soft(s, [0.98, 0.78, 0], [0.4, 0.12, 0.42], 0.06, BEAK, { seg: 16, rings: 8 }); soft(s, [0.96, 0.86, 0], [0.34, 0.12, 0.34], 0.06, BEAK, { seg: 16, rings: 8, turn: [0, 0, 0.25] });
      for (const k of [-1, 1]) { ball(s, [0.75, 1.0, k * 0.27], [0.1, 0.125, 0.1], WHITE, { seg: 14, rings: 10 }); ball(s, [0.82, 1.0, k * 0.31], [0.055, 0.075, 0.055], INK, { seg: 12, rings: 8 }); } return s;
    },
    fish() { const s = new Glow.Solid(); ball(s, [0, 0, 0], [0.42, 0.27, 0.17], FISH, { seg: 24, rings: 14, paint: (p) => (p[1] < -0.09 ? FISH2 : p[0] > 0.24 ? light('#ff8a3a') : FISH) }); const fin = (pts, tone) => { s.middle = [0, 0, -9]; s.face(pts, tone); s.middle = [0, 0, 9]; s.face(pts, tone); s.middle = [0, 0, 0]; }; fin([[-0.36, 0.05, 0], [-0.85, 0.34, 0.02], [-0.72, 0, 0], [-0.85, -0.34, 0.02], [-0.36, -0.05, 0]], light('#ff9b4a')); fin([[0.15, 0.24, 0], [-0.1, 0.5, 0], [-0.28, 0.2, 0]], light('#ff9b4a')); fin([[0.02, -0.22, 0.05], [-0.18, -0.46, 0.06], [-0.2, -0.18, 0.05]], light('#ff9b4a')); for (const k of [-1, 1]) { ball(s, [0.27, 0.07, k * 0.13], 0.07, WHITE, { seg: 12, rings: 8 }); ball(s, [0.3, 0.07, k * 0.175], 0.042, INK, { seg: 10, rings: 6 }); } return s; },
    chest() { const s = new Glow.Solid(); soft(s, [0, 0.3, 0], [1.0, 0.6, 0.65], 0.05, LOG, { seg: 12, rings: 6 }); for (const x of [-0.42, 0, 0.42]) soft(s, [x, 0.3, 0], [0.09, 0.63, 0.69], 0.02, GOLD, { seg: 8, rings: 4 }); const random = U.rng(6); for (let k = 0; k < 22; k++) ball(s, [(random() - 0.5) * 0.8, 0.6 + random() * 0.08, (random() - 0.5) * 0.45], [0.08, 0.04, 0.08], GOLD, { seg: 10, rings: 6, glow: 0.12 }); return s; },
    lid() { const s = new Glow.Solid(); for (let k = 0; k < 7; k++) { const a = Math.PI * (k + 0.5) / 7; soft(s, [0, Math.sin(a) * 0.27, 0.33 - Math.cos(a) * 0.33], [1.0, 0.09, 0.19], 0.03, LOG, { seg: 10, rings: 6, turn: [a - Math.PI / 2, 0, 0] }); } return s; },
    kelp(seed) { const s = new Glow.Solid(), random = U.rng(seed), tone = light(['#3fae5a', '#8bc34a', '#2b8f7a', '#d0548f'][seed % 4]); for (let k = 0; k < 6; k++) { const x = (random() - 0.5) * 0.7, z = (random() - 0.5) * 0.5, h = 1.6 + random() * 2.6, p = []; for (let q = 0; q <= 14; q++) p.push([x + 0.12 * Math.sin(q * 0.7 + k), q / 14 * h, z]); pipe(s, p, (u) => 0.075 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)) + 0.012, (u) => tone.map((v) => v * (0.5 + 0.8 * u)), { n: 5 }); for (let q = 2; q < 14; q += 2) ball(s, [x + 0.12 * Math.sin(q * 0.7 + k) + (q % 4 ? 0.13 : -0.13), q / 14 * h, z], [0.16, 0.05, 0.04], tone, { seg: 8, rings: 5, turn: [0, 0, q % 4 ? 0.5 : -0.5] }); } return s; },
    frame() { const s = new Glow.Solid(); soft(s, [0, -0.32, 0], [12.4, 0.8, 4.9], 0.1, PLASTIC, { seg: 12, rings: 6 }); soft(s, [0, 7.42, -0.2], [12.4, 0.55, 4.7], 0.14, PLASTIC, { seg: 16, rings: 8 }); soft(s, [0, 7.13, -0.2], [9.6, 0.06, 1.6], 0.03, light('#e8fbff'), { seg: 10, rings: 4, glow: 2.4 }); for (const k of [-1, 1]) soft(s, [k * 5.62, 3.6, FRONT], [0.09, 7.4, 0.09], 0.03, light('#8fd8e0'), { seg: 8, rings: 4 }); return s; },
    pearl: () => ball(new Glow.Solid(), [0, 0, 0], 0.17, light('#ffe9f4'), { seg: 24, rings: 14, glow: 0.7 }),
  };

  // ---------------------------------------------------------------- light under water
  const WATER = `uniform sampler2D uWave; uniform float uLevel;
    float lineAt(float x) { float u = clamp((x + ${SIDE.toFixed(1)}) / ${(2 * SIDE).toFixed(1)}, 0.0, 1.0) * ${(COLS - 1).toFixed(1)}, i = floor(u); return uLevel + mix(texture2D(uWave, vec2((i + 0.5) / ${COLS.toFixed(1)}, 0.5)).r, texture2D(uWave, vec2((i + 1.5) / ${COLS.toFixed(1)}, 0.5)).r, u - i); }
    float web(vec2 p) { vec2 q = p; float v = 0.0; for (int k = 0; k < 3; k++) { float a = float(k) * 2.1; q += vec2(cos(uTime * 0.7 + a + q.y * 1.7), sin(uTime * 0.6 - a + q.x * 1.6)) * 0.45; v += 1.0 / (0.35 + 6.0 * abs(sin(q.x * 1.5 + a) * sin(q.y * 1.4 - a))); } return pow(v / 5.2, 2.2); }`;
  const SOAK = `if (vSpot.y < lineAt(vSpot.x)) { float deep = lineAt(vSpot.x) - vSpot.y; diffuseColor.rgb *= mix(vec3(0.80, 0.98, 1.02), vec3(0.34, 0.66, 0.92), clamp(deep / 5.5, 0.0, 1.0)); diffuseColor.rgb *= 0.82 + 1.25 * web(vSpot.xz * 1.1 + vSpot.y * 0.35) * exp(-deep * 0.22); }`;
  const PLACE = 'varying vec3 vAt3; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt3 = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const BACKDROP = `varying vec3 vAt3; void main() { vec2 p = vAt3.xy; float up = clamp(p.y / 7.0, 0.0, 1.0); vec3 c = mix(vec3(0.010, 0.060, 0.15), vec3(0.05, 0.36, 0.52), up * up); float top = lineAt(p.x);
      for (int k = 0; k < 3; k++) { float f = float(k), hill = 1.1 + f * 0.9 + (0.9 - f * 0.1) * noise(vec2(p.x * (0.8 - f * 0.15) + f * 7.0, f)) + 0.35 * noise(vec2(p.x * 3.0, f + 3.0)); c = mix(c, mix(vec3(0.012, 0.07, 0.14), vec3(0.025, 0.17, 0.28), f / 3.0), smoothstep(0.03, -0.03, p.y - hill) * (0.85 - f * 0.22)); }
      float beam = noise(vec2((p.x + p.y * 0.32) * 1.3 + uTime * 0.05, uTime * 0.12)) * noise(vec2((p.x + p.y * 0.32) * 3.1 - uTime * 0.07, 4.0)); if (p.y < top) c += vec3(0.20, 0.62, 0.70) * pow(beam, 1.6) * smoothstep(0.0, 6.0, p.y) * 0.9; else c = mix(vec3(0.16, 0.36, 0.44), vec3(0.50, 0.78, 0.80), smoothstep(top, 7.4, p.y)) * (0.92 + 0.08 * noise(p * 3.0)); gl_FragColor = vec4(c, 1.0); }`;
  const TOP_V = `uniform float uTime; ${WATER} varying vec3 vAt3; varying vec3 vN; float high(vec2 p) { return lineAt(p.x) + 0.028 * sin(p.x * 2.6 + p.y * 3.1 + uTime * 1.9) + 0.02 * sin(p.x * 5.1 - p.y * 4.2 - uTime * 2.3); } void main() { vec3 p = position; float e = 0.09; p.y = high(p.xz); vN = normalize(vec3(high(p.xz - vec2(e, 0.0)) - high(p.xz + vec2(e, 0.0)), 2.0 * e, high(p.xz - vec2(0.0, e)) - high(p.xz + vec2(0.0, e)))); vAt3 = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
  const TOP_F = `varying vec3 vAt3; varying vec3 vN; uniform float uTime; void main() { vec3 v = normalize(cameraPosition - vAt3), n = normalize(vN); bool below = v.y < 0.0; if (below) n = -n; float f = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0); vec3 r = reflect(-v, n); float lamp = smoothstep(0.55, 0.98, abs(r.y)) * 0.4 + pow(clamp(noise(r.xz * 6.0 + vAt3.xz * 1.4), 0.0, 1.0), 3.0); vec3 c = below ? mix(vec3(0.10, 0.50, 0.62), vec3(0.75, 0.98, 1.0), lamp) : mix(vec3(0.06, 0.42, 0.52), vec3(0.80, 0.97, 1.0), 0.25 + 0.6 * f + lamp * 0.3); float a = below ? 0.62 : 0.42 + 0.4 * f; gl_FragColor = vec4(c * a, a); }`;
  // The front of the water is drawn over the finished picture: it bends, tints and lights what is behind it.
  const GRADE = `${WATER} uniform vec4 uPlane;
    vec3 grade(vec3 c, vec2 at) {
      vec2 p = (at - uPlane.xy) / uPlane.zw; float line = lineAt(p.x) + 0.028 * sin(p.x * 2.6 + 5.9 + uTime * 1.9), d = line - p.y; vec2 air = abs(vec2(p.x / 0.93, 3.75 + (p.y - 3.75) / 0.93) - vec2(2.8, 2.35)); float pocket = d > 0.0 ? smoothstep(0.62, 0.59, air.x) * smoothstep(0.31, 0.29, air.y) : 0.0; vec3 dry = c * 1.25 + vec3(0.03, 0.10, 0.11);
      if (d > 0.0 && p.y > -0.05 && abs(p.x) < 5.6) { vec2 bend = vec2(sin(p.y * 5.0 + uTime * 1.7) + sin(p.x * 3.0 - uTime * 1.3), cos(p.x * 4.0 + uTime * 1.5)) * 0.0011 * smoothstep(0.0, 0.7, d); c = (texture2D(uImage, at + bend).rgb + texture2D(uBloom, at + bend).rgb * uGlow) * uExpose;
        c = c * mix(vec3(0.84, 1.0, 1.02), vec3(0.50, 0.80, 0.96), clamp(d / 6.0, 0.0, 1.0)) + vec3(0.004, 0.030, 0.045) * (0.6 + d * 0.12); float beam = noise(vec2((p.x + p.y * 0.35) * 1.1 - uTime * 0.06, uTime * 0.1)); c += vec3(0.22, 0.60, 0.62) * pow(beam, 5.0) * exp(-d * 0.35) * 0.4; }
      c = mix(c, dry, pocket); c += vec3(0.4, 0.9, 1.0) * step(0.0, d) * smoothstep(0.62, 0.59, air.x) * smoothstep(0.035, 0.0, abs(p.y - 2.17));
      if (abs(p.x) < 5.58) c += vec3(0.55, 0.95, 1.0) * smoothstep(0.045, 0.0, abs(d - 0.01)) * 0.75;
      vec2 q = at - 0.5; float shine = smoothstep(0.03, 0.0, abs(at.x + at.y * 0.35 - 0.30) - 0.035) + 0.6 * smoothstep(0.02, 0.0, abs(at.x + at.y * 0.35 - 0.39) - 0.008); c += vec3(0.6, 0.9, 1.0) * shine * 0.018; return c * (1.0 - dot(q, q) * 0.55);
    }`;

  // ---------------------------------------------------------------- the set
  let stage = null;
  const EYE = [0, 3.75, 14.6], LENS = 33.2;
  function open() {
    if (stage || !T) return stage;
    const view = Glow.view({ shadows: true, grade: GRADE }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 50); camera.position.set(...EYE); camera.lookAt(0, 3.55, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const data = new Float32Array(COLS * 4), wave = new T.DataTexture(data, COLS, 1, T.RGBAFormat, T.FloatType); wave.magFilter = wave.minFilter = T.NearestFilter; wave.needsUpdate = true; const uniforms = { uWave: { value: wave }, uLevel: { value: 4 }, uTime: { value: 0 } };
    const at = (x, y) => { const p = V(x, y, FRONT).project(camera); return [p.x * 0.5 + 0.5, p.y * 0.5 + 0.5]; }, o = at(0, 0), e = at(1, 1), plane = { value: [o[0], o[1], e[0] - o[0], e[1] - o[1]] };
    scene.add(new T.HemisphereLight(0xbfefff, 0x3a4a78, 1.5)); const lamp = new T.DirectionalLight(0xfff4dc, 2.7); lamp.position.set(-1.6, 12, 4.4); lamp.target.position.set(0, 2, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 24 }); lamp.shadow.bias = -0.0008; lamp.shadow.normalBias = 0.03; scene.add(lamp, lamp.target);
    // Our clay, with the water in it. The uniforms need their own declaration, because one of them is a picture.
    const clay = (o = {}) => { const m = Glow.clay({ rough: 0.7, grain: 0.22, scale: 5, rim: [0.05, 0.16, 0.2], ...o, color: `${o.color || ''} ${SOAK}` }), old = m.onBeforeCompile; m.onBeforeCompile = (shader, r) => { old(shader, r); Object.assign(shader.uniforms, uniforms); shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform float uTime; ${WATER}\nvoid main() {`); }; const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `soak${key}`; return m; };
    const sway = (much) => ({ vertex: `transformed.x += sin(uSway * 1.3 + position.y * 1.1 + position.z * 3.0) * ${much} * position.y * position.y * 0.05; transformed.z += cos(uSway + position.y) * ${much} * position.y * 0.03;` }), swayAt = { value: 0 };
    const stone = clay(), shiny = clay({ rough: 0.24, grain: 0.02, rim: [0.2, 0.25, 0.2] }), plant = clay({ rough: 0.6, side: T.DoubleSide, uniforms: { uSway: swayAt }, ...sway(1.4) }), wag = { value: 0 }, fishy = clay({ rough: 0.35, grain: 0.08, side: T.DoubleSide, uniforms: { uWag: wag }, vertex: 'transformed.z += sin(uWag + position.x * 4.0) * 0.16 * (0.35 - position.x);' });
    const add = (shape, material, to = scene, cast = true) => { const m = new T.Mesh(shape.build(), material); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; };
    for (const name of ['castle', 'rock', 'log']) add(shapes[name](), stone); add(shapes.filter(), shiny); add(shapes.frame(), Glow.clay({ rough: 0.4, grain: 0.05, shine: 1 }), scene, false);
    [[-4.2, -1.7, 1], [-0.5, -1.7, 2], [0.45, -1.3, 0], [4.9, -1.5, 3], [-1.6, -2.0, 4], [2.2, -2.0, 5]].forEach(([x, z, k]) => add(shapes.kelp(k), plant).position.set(x, 0.2, z));
    const chest = new T.Group(), lid = new T.Group(); chest.position.set(-0.4, FLOOR - 0.08, -0.7); chest.rotation.y = 0.25; add(shapes.chest(), stone, chest); lid.position.set(0, 0.6, -0.33); add(shapes.lid(), stone, lid); chest.add(lid); scene.add(chest);
    const random = U.rng(9), gravel = new T.InstancedMesh(new T.IcosahedronGeometry(0.13, 1), new T.MeshStandardMaterial({ roughness: 0.6 }), 1500), m4 = new T.Matrix4(), tones = ['#ff7eb6', '#46d1c4', '#ffd166', '#8f7bff', '#ff9a5c', '#eaf6ff'].map((c) => new T.Color(c)); for (let k = 0; k < 1500; k++) { m4.makeRotationFromEuler(new T.Euler(random() * 6, random() * 6, 0)); m4.setPosition(-5.6 + random() * 11.2, 0.2 + random() * 0.12, -2.4 + random() * 4.2); gravel.setMatrixAt(k, m4); gravel.setColorAt(k, tones[Math.floor(random() * tones.length)]); } gravel.receiveShadow = true; gravel.frustumCulled = false; scene.add(gravel);
    const quad = (geometry, vertexShader, fragmentShader, more) => { const m = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...more })); m.frustumCulled = false; scene.add(m); return m; };
    quad(new T.PlaneGeometry(15, 9), PLACE, `uniform float uTime; ${Glow.NOISE} ${WATER} ${BACKDROP}`).position.set(0, 3.6, BACK - 0.1); const sheet = new T.PlaneGeometry(2 * SIDE + 0.1, FRONT - BACK, 150, 16).rotateX(-Math.PI / 2).translate(0, 0, (FRONT + BACK) / 2); quad(sheet, TOP_V, `${Glow.NOISE} ${TOP_F}`, { transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide }).renderOrder = 5;
    const duck = add(shapes.duck(), shiny), fish = [0, 1, 2, 3].map(() => add(shapes.fish(), fishy)), pearls = PEARLS.map(() => add(shapes.pearl(), shiny, scene, false));
    const robot = Robot.make({ size: 1 }); scene.add(robot.group, robot.cape.mesh); const fill = new T.Mesh(new T.PlaneGeometry(0.62, 0.41).translate(0, 0.205, 0), new T.MeshBasicMaterial({ color: 0x2fa8ff, transparent: true, opacity: 0.72 })); fill.position.set(0, 0.11, 0.372); robot.head.add(fill);
    const dots = Glow.sprites(420); scene.add(dots); return (stage = { view, scene, camera, uniforms, plane, wave, data, swayAt, wag, lid, duck, fish, pearls, robot, fill, dots });
  }
  const spot = T && V(); const project = (x, y, z = 0.4) => { spot.set(x, y, z).project(stage.camera); return [(spot.x * 0.5 + 0.5) * W, (0.5 - spot.y * 0.5) * VIEW]; };
  const unproject = (px, py, z = 0.4) => { const a = project(0, 0, z), b = project(1, 1, z); return [(px - a[0]) / (b[0] - a[0]), (py - a[1]) / (b[1] - a[1])]; };

  // ---------------------------------------------------------------- one picture
  const qz = T && new T.Quaternion(), qy = T && new T.Quaternion(), ZED = T && V(0, 0, 1), UP = T && V(0, 1, 0), DUCK = [0.35, -0.9];
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); return; }
    const b = S.bot, dt = S.lag; s.uniforms.uTime.value = S.t; s.uniforms.uLevel.value = S.level; for (let k = 0; k < COLS; k++) s.data[k * 4] = S.wave[k]; s.wave.needsUpdate = true; s.swayAt.value = S.t; s.wag.value = S.t * 9;
    s.lid.rotation.x = -0.35 - 0.55 * ease(Math.sin(S.t * 0.9) * 2);
    const dy = surfaceAt(S, DUCK[0]), slope = (surfaceAt(S, DUCK[0] + 0.5) - surfaceAt(S, DUCK[0] - 0.5)); s.duck.position.set(DUCK[0], dy + 0.12, DUCK[1]); s.duck.rotation.set(0.05 * Math.sin(S.t * 1.7), -0.35 + 0.1 * Math.sin(S.t * 0.6), slope * 0.9 + 0.05 * Math.sin(S.t * 1.3)); s.duck.scale.setScalar(0.92 * (1 + 0.07 * S.hot));
    s.fish.forEach((m, k) => { const f = S.fish[k]; m.position.set(f.x, f.y, f.z); m.rotation.set(0, f.turn, clamp(f.vy * 0.5, -0.5, 0.5) * Math.cos(f.turn)); m.scale.setScalar(f.size); });
    s.pearls.forEach((m, k) => { m.visible = !S.got[k]; m.position.set(PEARLS[k][0], PEARLS[k][1] + 0.06 * Math.sin(S.t * 2 + k), 0.4); });
    // the robot: stretched out along the way he swims, upright when he stops
    const r = s.robot, fast = Math.hypot(b.vx, b.vy), top = depthOf(S, b) / TALL < FLOAT + 0.16, still = b.swim && fast < 0.7, swim = b.swim && !b.climb; b.flat = toward(b.flat, swim && !still ? 1 : 0, 7, dt || 0.016);
    const way = Math.atan2(b.vy + (top ? 0.35 : 0), b.vx || b.face * 0.01) - Math.PI / 2, want = swim && !still ? Math.atan2(Math.sin(way), Math.cos(way)) : 0; b.tilt = toward(b.tilt, clamp(want, -2.6, 2.6), 9, dt || 0.016); b.yaw = toward(b.yaw, still ? b.face * 0.75 : b.face * 1.45, 9, dt || 0.016);
    qz.setFromAxisAngle(ZED, b.tilt); qy.setFromAxisAngle(UP, b.yaw); const mid = 0.72; r.group.quaternion.copy(qz).multiply(qy); r.group.position.set(b.x + Math.sin(b.tilt) * mid, b.y + mid - Math.cos(b.tilt) * mid, 0.4); r.group.scale.set(1 + b.land * 0.1, 1 - b.land * 0.14, 1 + b.land * 0.1);
    let p, face = b.air <= 0 || b.flash > 0.2 ? 'hurt' : S.party > 0 ? 'happy' : 'open', rate = 14; if (b.climb) { const u = clamp(b.climb.t / 0.55, 0, 1); p = mixPose(Poses.hang(1.25), pose({ sink: 0.12, lean: 0.7, look: [-0.6, 0, 0], hands: [[0.27, 0.4, 0.25], [-0.27, 0.4, 0.25]], feet: [[0.13, 0.2, 0.18], [-0.13, 0.02, -0.12]] }), ease(u * 1.8)); rate = 40; }
    else if (swim) { const a = b.stroke * 1.3, tread = pose({ look: [-0.15, 0, 0], hands: [[0.5, 0.62 + 0.08 * Math.sin(a), 0.16 * Math.cos(a)], [-0.5, 0.62 - 0.08 * Math.sin(a), 0.16 * Math.cos(a)]], feet: [[0.14, 0.05, 0.13 * Math.sin(a * 1.4)], [-0.14, 0.05, -0.13 * Math.sin(a * 1.4)]], toes: [-0.4, -0.4] }); p = mixPose(tread, Poses.swim(b.stroke * 1.5), b.flat); rate = 24; }
    else if (!b.floor) p = Poses.air(clamp(b.vy / 4, -1, 1)); else if (S.party > 0) p = pose({ hands: [[0.42, 1.12, 0.05], [-0.42, 1.12, 0.05]] }); else p = Math.abs(b.vx) > 0.4 ? Poses.run(b.pace) : Poses.stand(S.t);
    r.set(p, dt, { face, rate }); s.fill.scale.y = Math.max(0.001, 1 - b.air); s.fill.visible = b.air < 0.995; r.dress(dt, b.swim ? { wind: [-b.vx * 1.2, -b.vy * 1.2 + 1.0 + 0.8 * Math.sin(S.t * 2), 0.5], pull: 1.2, drag: 0.14 } : { wind: [-b.vx * 1.4, 0, 0.6] }); S.lag = 0;
    s.dots.begin(); for (const e of S.bits) { if (e.kind === 'drop') s.dots.put(e.x, e.y, e.z, e.r, light('#d8fbff', 0.9), Math.min(1, (e.long - e.t) * 3), DOT.disc, { solid: 0.6 }); else if (e.kind === 'spark') s.dots.put(e.x, e.y, 0.8, 0.12, light('#ffe3f2', 1.8), 1 - e.t / e.long); else { s.dots.put(e.x + 0.05 * Math.sin(S.t * 4 + e.a), e.y, e.z, e.r, light('#bff4ff', 0.9), 0.55, DOT.ring); s.dots.put(e.x + 0.05 * Math.sin(S.t * 4 + e.a) - e.r * 0.3, e.y + e.r * 0.35, e.z, e.r * 0.28, light('#ffffff', 1.4), 0.9, DOT.disc); } }
    PEARLS.forEach(([x, y], k) => { if (!S.got[k]) s.dots.put(x, y, 0.5, 0.55, light('#ffc4e2'), 0.30 + 0.1 * Math.sin(S.t * 3 + k)); }); for (let k = 0; k < 40; k++) { const x = -5.4 + 10.8 * U.hash(k, 1) + 0.4 * Math.sin(S.t * 0.2 + k), y = 0.5 + ((U.hash(k, 2) * 6 + S.t * 0.05 * (1 + U.hash(k, 4))) % 6); if (y < S.level - 0.1) s.dots.put(x, y, -1.5 + 3 * U.hash(k, 3), 0.022, light('#dffcff'), 0.5); }
    if (S.pour > 0.05) for (let k = 0; k < 40; k++) { const u = ((k / 40 + S.t * 1.6) % 1), y = lerp(7.0, S.level, u); s.dots.put(DUCK[0] - 1.35 + 0.05 * Math.sin(u * 20 + S.t * 20), y, -0.6, 0.075 + 0.03 * u, light('#c8f6ff', 0.8), 0.2 * S.pour, DOT.disc, { tall: 2.4 }); }
    s.dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.42, expose: 1.05, time: S.t, extra: { uPlane: s.plane.value, uWave: s.wave, uLevel: S.level } });
  }

  // ---------------------------------------------------------------- the robot plays by himself: one place after another
  const TOUR = [
    { x: -4.5, y: 1.9, level: 3.0 }, { x: -4.75, y: 1.9, push: -1 }, { x: -3.6, y: 1.4 }, { x: -2.3, y: 0.7 }, { x: 0.6, y: 0.7, level: 4.45 }, { x: 2.8, y: 0.7 }, { x: 2.8, y: 1.55, rest: 1.3 }, { x: 2.8, y: 0.45 }, { x: 4.72, y: 0.45 }, { x: 4.72, y: 3.6 }, { x: 3.75, y: 4.6, push: -1 }, { x: 3.75, y: 4.6, level: 5.7, rest: 2.0 }, { x: 5.15, y: 5.85, push: 1 },
    { x: 3.6, y: 5.0, push: -1 }, { x: -0.8, y: 2.95, level: 4.05 }, { x: -2.25, y: 3.86, push: -1 }, { x: -2.25, y: 3.86, rest: 1.2, level: 1.05 }, { x: 0.3, y: 0.35 }, { x: -3.0, y: 0.35, level: 3.6 }, { x: -0.6, y: 2.4 },
  ];
  function guide(S, dt) {
    const g = S.guide, b = S.bot, w = TOUR[g.k]; if (g.new) { g.new = false; if (w.level) S.goal = w.level; g.t = 0; g.rest = 0; } g.t += dt; const next = () => { g.k = (g.k + 1) % TOUR.length; g.new = true; if (!g.k) { S.got.fill(false); S.found = 0; } };
    const dx = w.x - b.x, dy = w.y + (b.swim ? 0.1 : 0) - b.y, near = Math.abs(dx) < 0.28 && (Math.abs(dy) < 0.32 || (!b.swim && b.floor)); if (w.rest && near) { if ((g.rest += dt) > w.rest) next(); return { x: 0, y: 0, jump: false }; } if (near || g.t > 8) next();
    if (!b.swim) return { x: Math.abs(dx) > 0.12 ? Math.sign(dx) : 0, y: 0, jump: b.wall !== 0 && b.floor }; const len = Math.hypot(dx, dy) || 1; if (w.push) return { x: Math.abs(dx) > 0.1 ? Math.sign(dx) : 0, y: S.level - b.y - TALL * FLOAT > 0.12 ? 1 : 0, jump: false }; if (b.wall && Math.abs(dy) > 0.1 && !(g.t % 1.2 > 0.9)) return { x: 0, y: Math.sign(dy), jump: false };
    return { x: Math.abs(dx) / len > 0.3 ? Math.sign(dx) * Math.min(1, Math.abs(dx) * 2.5) : 0, y: Math.abs(dy) / len > 0.3 ? Math.sign(dy) * Math.min(1, Math.abs(dy) * 2.5) : 0, jump: false };
  }
  function swimFish(S, dt) { S.fish.forEach((f, k) => { const b = S.bot, a = S.t * (0.25 + k * 0.06) + k * 2; let tx = Math.sin(a) * 4.2 + Math.cos(a * 0.7) * 0.8, ty = 1.0 + (0.5 + 0.5 * Math.sin(a * 1.7 + k)) * 3.4; if (k === 0) { tx = b.x - b.face * 1.3; ty = b.y + 0.9 + 0.3 * Math.sin(S.t); } ty = clamp(ty, 0.8, S.level - 0.45); const near = 0.9; f.vx = toward(f.vx, clamp((tx - f.x) * 0.8, -near * 1.6, near * 1.6), 2, dt); f.vy = toward(f.vy, clamp((ty - f.y) * 0.9, -near, near), 2, dt); f.x += f.vx * dt; f.y = Math.min(f.y + f.vy * dt, S.level - 0.32); if (Math.abs(f.vx) > 0.08) f.turn = toward(f.turn, f.vx > 0 ? 0 : Math.PI, 5, dt); }); }

  // ---------------------------------------------------------------- the panel
  const PART = [['Feet', 'walks slower'], ['Waist', 'swims'], ['Eyes', 'holds breath']];
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); const b = S.bot, y = VIEW + 12, w = 150; PART.forEach(([name, what], k) => { const x = 12 + k * (w + 8), on = b.wet[k]; ctx.fillStyle = on ? '#123c52' : C.bg2; ctx.beginPath(); ctx.roundRect(x, y, w, 86, 12); ctx.fill(); if (on) { ctx.strokeStyle = '#46c9ff'; ctx.lineWidth = 2; ctx.stroke(); }
      // a small robot, wet up to this place
      const cx = x + 26, foot = y + 70, line = foot - [10, 26, 44][k]; ctx.save(); ctx.fillStyle = on ? '#eaf6ff' : C.mute; ctx.beginPath(); ctx.roundRect(cx - 13, foot - 54, 26, 20, 5); ctx.roundRect(cx - 9, foot - 32, 18, 17, 4); ctx.roundRect(cx - 8, foot - 14, 6, 14, 2); ctx.roundRect(cx + 2, foot - 14, 6, 14, 2); ctx.fill(); ctx.fillStyle = C.bg; ctx.fillRect(cx - 9, foot - 50, 18, 12); ctx.fillStyle = '#2fa8ff'; ctx.globalAlpha = on ? 0.75 : 0.35; ctx.fillRect(cx - 18, line, 36, foot - line + 3); ctx.restore();
      U.text(ctx, name, x + 52, y + 38, on ? C.ink : C.mute, 20); U.text(ctx, what, x + 52, y + 60, on ? '#8fdcff' : C.mute, 14.5); });
    const x = 12 + 3 * (w + 8) + 6, swaps = S.swaps.length, bad = swaps > 2; U.text(ctx, bad ? `${swaps}×` : b.climb ? 'climbs' : b.swim ? 'swims' : Math.abs(b.vx) > 0.4 ? 'walks' : 'stands', x, y + 38, bad ? C.bad : C.ink, 24); U.text(ctx, bad ? 'swim or stand?' : 'right now', x, y + 60, bad ? C.bad : C.mute, 14.5); if (bad) U.text(ctx, 'in one second', x, y + 78, C.bad, 14.5);
  }

  define('swimming', {
    h: H, fidelity: 'playable',
    hint: 'Drag the duck to raise or lower the water, and look at the ledges and at the three small robots. Then press where he should swim and collect the pearls. The ones on the high ledges need the right water. Take one of the two depths away and let him float at the surface.',
    modelNote: 'The three places, half the running speed and the growing damage after the air runs out follow Quake III Arena, which gives 12 seconds. The two climb-out marks, 0.25 m and 0.75 m, are from The Last of Us Part II. The size of the tank, the other speeds and the pocket of air are made up.',
    params: [
      { k: 'two', label: 'Two depths: one to start swimming, one to stop', type: 'bool', v: true },
      { k: 'drift', label: 'With no key: sinks or rises', min: -1, max: 1, step: 0.1, v: 0.4 },
      { k: 'glide', label: 'Glide after you stop', min: 0.05, max: 1.5, step: 0.05, v: 0.3, unit: ' s' },
      { k: 'out', label: 'Climbs out at up to', min: 0, max: 1, step: 0.05, v: 0.3, unit: ' m' },
      { k: 'air', label: 'Air', min: 3, max: 20, step: 1, v: 12, unit: ' s' },
    ],
    play: { controls: 'arrows and Space, or press where he should swim. Drag the duck', tap: 'Tap' },
    init() {
      open(); const S = { t: 0, lag: 0, acc: 0, random: U.rng(3), level: 4.3, goal: 4.3, wave: new Float32Array(COLS), speed: new Float32Array(COLS), bot: newBot(), bits: [], swaps: [], got: Array(PEARLS.length).fill(false), found: 0, party: 0, note: null, guide: { k: 2, new: true, t: 0, rest: 0 }, fish: [0, 1, 2, 3].map((k) => ({ x: -3 + k * 1.9, y: 2 + (k % 2), z: [0.9, -0.7, -1.3, -0.2][k], vx: 0.5, vy: 0, turn: 0, size: [0.8, 1, 0.9, 0.62][k] })), hot: 0, pour: 0, drag: false, mine: false };
      S.bot.air = 0.7; S.got[0] = true; S.found = 1; for (let k = 0; k < 30; k++) S.bits.push({ ...bubble(S, -0.5 + S.random() * 0.4, 0.8 + S.random() * 3, 0.03 + 0.06 * S.random()), z: -0.6 }); poke(S, -2, 1.5); poke(S, 3, -1.2); return S;
    },
    update(S, dt, P, I) {
      const m = I.mouse, b = S.bot; S.t += dt; S.lag += dt; if (!stage) return; if (S.mine === I.auto) { S.mine = !I.auto; S.drag = false; if (!S.mine) { S.guide = { k: 0, new: true, t: 0, rest: 0 }; } else S.goal = S.level; }
      const [dx, dy] = project(DUCK[0], S.level + 0.45, DUCK[1]), over = m.inside && Math.hypot(m.x - dx, m.y - dy) < 48; S.hot = toward(S.hot, over || S.drag ? 1 : 0, 12, dt); if (S.mine && m.clicked && over) { S.drag = true; S.off = S.level - unproject(m.x, m.y, DUCK[1])[1]; } if (!m.down) S.drag = false; if (S.drag) S.goal = clamp(unproject(m.x, m.y, DUCK[1])[1] + S.off, LOW, HIGH);
      const was = S.level, by = clamp(S.goal - S.level, -2.4 * dt, (S.drag ? 2.4 : 1.1) * dt); S.level += by; S.pour = toward(S.pour, by > 0.3 * dt ? 1 : 0, 8, dt); if (S.pour > 0.2 && S.random() < 0.6) poke(S, DUCK[0] - 1.35, (S.random() - 0.6) * 1.2, 2); if (Math.abs(S.level - was) > 0.002 && S.random() < 0.3) poke(S, -5 + 10 * S.random(), (S.random() - 0.5) * 0.7, 6);
      const k = I.keys, any = (...q) => q.some((c) => k.has(c)); let input = { x: (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0), y: (any('ArrowUp', 'KeyW') ? 1 : 0) - (any('ArrowDown', 'KeyS') ? 1 : 0), jump: I.pressed.has('Space') };
      if (S.mine && m.down && !S.drag && m.y < VIEW) { const [x, y] = unproject(m.x, m.y), ax = x - b.x, ay = y - b.y - 0.7, len = Math.hypot(ax, ay); if (len > 0.3) { input.x = Math.abs(ax) / len > 0.35 && Math.abs(ax) > 0.15 ? Math.sign(ax) : 0; input.y = Math.abs(ay) / len > 0.35 ? Math.sign(ay) : 0; if (m.clicked && ay > 0.8 && (b.floor || surfaceAt(S, b.x) - b.y < TALL)) input.jump = true; } S.aim = [x, y]; } else S.aim = null;
      S.jump ||= input.jump; S.acc = Math.min(S.acc + dt, 0.1); while (S.acc >= STEP - 1e-6) { S.acc -= STEP; ripple(S, STEP); live(S, P, S.mine ? { ...input, jump: S.jump } : guide(S, STEP), STEP); S.jump = false; }
      swimFish(S, dt); S.swaps = S.swaps.filter((q) => S.t - q < 1); if (S.note && (S.note.t += dt) > 1.3) S.note = null; S.party = Math.max(0, S.party - dt); const bot = S.bot;
      PEARLS.forEach(([x, y], i) => { if (!S.got[i] && Math.hypot(x - bot.x, y - bot.y - 0.7) < 0.75) { S.got[i] = true; S.found++; for (let q = 0; q < 18; q++) { const a = S.random() * TAU, v = 0.6 + 1.6 * S.random(); S.bits.push({ kind: 'spark', x, y, z: 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, long: 0.8 }); } if (S.found === PEARLS.length) { S.party = 2.6; S.again = 3.4; } } }); if (S.mine && S.again > 0 && (S.again -= dt) <= 0) { S.got.fill(false); S.found = 0; }
      if (S.random() < dt * (3 + 9 * ease(Math.sin(S.t * 0.9) * 2))) S.bits.push({ ...bubble(S, -0.4 + (S.random() - 0.5) * 0.5, 1.0, 0.03 + 0.07 * S.random()), z: -0.5 });
      for (const e of S.bits) { e.t += dt; if (e.kind === 'drop') { e.vy -= 12 * dt; if (e.y < surfaceAt(S, e.x) - 0.02 && e.vy < 0) e.t = 9; } else if (e.kind === 'bubble' && (e.y > surfaceAt(S, e.x) || (e.x > 1.3 && e.x < 4.3 && e.y > 2.0 && e.y < 2.2 && e.z > -0.4))) e.t = 9; e.x += e.vx * dt; e.y += e.vy * dt; } S.bits = S.bits.filter((e) => e.t < e.long);
    },
    draw(ctx, S, P) {
      render(ctx, S); if (!stage) { ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); return; } const b = S.bot;
      // how far every ledge stands out of the water
      for (const l of LEDGES) { const x = (l.x0 + l.x1) / 2, m = (l.y - S.level) * METER; if (m < -0.12 || m > 1.6) continue; const ok = m <= P.out, tone = ok ? C.good : C.bad, side = l.x1 >= 5.4 ? l.x0 : l.x0 <= -5.4 ? l.x1 : l.box === 5 ? l.x0 : l.x1, [px, y0] = project(side, l.y, 0.9), y1 = project(side, S.level, 0.9)[1]; ctx.strokeStyle = tone; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, y0); ctx.lineTo(px, y1); ctx.moveTo(px - 9, y0); ctx.lineTo(px + 9, y0); ctx.stroke(); pill(ctx, clamp(project(x, l.y, 0.9)[0], 62, W - 62), y0 - 78 - (l.box === 5 ? 0 : 0), `${Math.max(0, m).toFixed(2)} m`, { align: 'center', size: 18, ink: tone }); }
      if (S.drag || S.hot > 0.1) { const [x, y] = project(DUCK[0], S.level + 0.5, DUCK[1]); ctx.globalAlpha = S.hot; ctx.fillStyle = C.ink; for (const s of [-1, 1]) { const at = y + s * 58 - (s > 0 ? 4 : 0); ctx.beginPath(); ctx.moveTo(x, at + s * 9); ctx.lineTo(x - 9, at - s * 4); ctx.lineTo(x + 9, at - s * 4); ctx.fill(); } ctx.globalAlpha = 1; }
      // his air, as a ring that empties
      if (b.air < 0.995) { const [x, y] = project(b.x, b.y + (b.swim ? 0.75 : 0.8)), tone = b.air > 0.35 ? '#7fe3ff' : b.air > 0.12 ? C.yellow : C.bad; ctx.lineCap = 'round'; ctx.strokeStyle = '#04202c99'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(x, y, 56, 0, TAU); ctx.stroke(); ctx.strokeStyle = tone; ctx.lineWidth = 5; if (b.air > 0) { ctx.beginPath(); ctx.arc(x, y, 56, -Math.PI / 2, -Math.PI / 2 + TAU * b.air); ctx.stroke(); } }
      if (S.aim) { const [x, y] = project(...S.aim); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, 12 + 2 * Math.sin(S.t * 9), 0, TAU); ctx.stroke(); }
      pill(ctx, 12, 10, S.found === PEARLS.length ? 'All six pearls' : `Pearls ${S.found} of ${PEARLS.length}`, { size: 19, ink: '#ffd6ea' });
      if (S.note && S.note.t >= -1) { const n = S.note, [x, y] = project(n.x, n.y); ctx.globalAlpha = clamp((1.3 - n.t) * 4, 0, 1); pill(ctx, clamp(x, 90, W - 90), clamp(y - 20, 52, VIEW - 60), n.text, { size: 20, align: 'center', ink: n.tone }); ctx.globalAlpha = 1; } panel(ctx, S);
    },
  });
})();
