// Four systems that run for real, small enough to watch: a walk network whose weights turn with
// the phase, a ray traced reverb bake, a one-pass prefix sum, and shaders that hand work to shaders.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { sin, cos, PI, abs, floor, round, min, max, hypot, exp } = Math;
  const TAU = PI * 2, TOP = 28;
  const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const mod = (x, n) => ((x % n) + n) % n;
  const smooth = (u) => u * u * (3 - 2 * u);
  function line(c, points, color, width = 2) {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); points.forEach((p) => c.lineTo(p[0], p[1])); c.stroke();
  }
  const row = (c, items, x, y) => items.forEach(([label, color]) => {
    c.fillStyle = color; c.fillRect(x, y - 8, 9, 9);
    U.text(c, label, x + 14, y, C.mute, 11); x += c.measureText(label).width * (U.phone ? 1.4 : 1) + 30;
  });

  // ---------- phase-functioned neural network ----------
  // Pose = both feet (forward, up) and the hip height, in meters, measured from the ground under the hip.
  const FPS = 30, POSE = 5, IN = 10, HID = 16, OUT = 8, SENSE = [-0.5, -0.25, 0.25, 0.5];
  const COUNT = HID * (IN + 1) + OUT * (HID + 1), HIP = 0.88, NOISE = 0.5;
  const pace = (v) => 0.6 + 0.25 * v; // walk cycles per second
  const hill = (x, size) => size * (0.11 * sin(x * 1.3) + 0.05 * sin(x * 2.9 + 1));
  function recorded(phase, v, x, size) {
    const duty = 0.66 - 0.06 * v, reach = (duty * v) / pace(v) / 2, here = hill(x, size), pose = [], contact = [];
    for (const start of [0, 0.5]) {
      const u = mod(phase / TAU - start, 1), down = u < duty, w = (u - duty) / (1 - duty);
      const fx = down ? reach * (1 - (2 * u) / duty) : lerp(-reach, reach, smooth(w));
      pose.push(fx, hill(x + fx, size) - here + (down ? 0 : (0.09 + 0.04 * v) * sin(PI * w)));
      contact.push(+down);
    }
    return { pose: [...pose, HIP + 0.02 * cos(phase * 2 + 2.4)], contact };
  }
  // The four Catmull-Rom weights from the lesson, one per control set.
  function blend(phase, sets) {
    if (sets === 1) return [1];
    const s = mod(phase / TAU, 1) * 4, k = floor(s) % 4, t = s - floor(s), a = [0, 0, 0, 0];
    a[(k + 3) % 4] = -0.5 * t + t * t - 0.5 * t ** 3;
    a[k] = 1 - 2.5 * t * t + 1.5 * t ** 3;
    a[(k + 1) % 4] = 0.5 * t + 2 * t * t - 1.5 * t ** 3;
    a[(k + 2) % 4] = -0.5 * t * t + 0.5 * t ** 3;
    return a;
  }
  const mixWeights = (out, sets, share) => { for (let i = 0; i < COUNT; i++) { let w = 0; for (let k = 0; k < sets.length; k++) w += share[k] * sets[k][i]; out[i] = w; } return out; };
  function run(w, x, hidden, y) {
    let i = 0;
    for (let h = 0; h < HID; h++) { let z = w[i++]; for (let k = 0; k < IN; k++) z += w[i++] * x[k]; hidden[h] = z > 0 ? z : exp(z) - 1; }
    for (let o = 0; o < OUT; o++) { let z = w[i++]; for (let h = 0; h < HID; h++) z += w[i++] * hidden[h]; y[o] = z; }
    return y;
  }
  // Normalised so that every number has a spread near 1.
  const MEAN = [0, 0.07, 0, 0.07, HIP], SPREAD = [0.32, 0.09, 0.32, 0.09, 0.02];
  const encode = (pose, v, x, size) => [...pose.map((p, i) => (p - MEAN[i]) / SPREAD[i]), (v - 1.4) / 0.4, ...SENSE.map((d) => (hill(x + d, size) - hill(x, size)) / 0.08)];
  // Adam on the squared error of the next pose. Both networks see the same samples in the same order.
  // A generator, so that the page can train a little every frame.
  const STEPS = 2600;
  function* train(count, steps = STEPS, batch = 14) {
    const r = U.rng(7), sets = list(count, () => Float64Array.from({ length: COUNT }, () => (r() - 0.5) * 0.5));
    const m = sets.map(() => new Float64Array(COUNT)), q = sets.map(() => new Float64Array(COUNT)), g = sets.map(() => new Float64Array(COUNT));
    const w = new Float64Array(COUNT), local = new Float64Array(COUNT), hidden = new Float64Array(HID), y = new Float64Array(OUT), back = new Float64Array(HID), s = U.rng(11);
    yield sets;
    for (let step = 1; step <= steps; step++) {
      g.forEach((a) => a.fill(0));
      for (let b = 0; b < batch; b++) {
        const phase = s() * TAU, v = 0.8 + s() * 1.2, x0 = s() * 40, size = s() * 1.2, turn = (TAU * pace(v)) / FPS;
        const x = encode(recorded(phase, v, x0, size).pose, v, x0, size);
        for (let i = 0; i < POSE; i++) x[i] += (s() + s() + s() - 1.5) * 2 * NOISE;
        const next = recorded(phase + turn, v, x0 + v / FPS, size), want = [...next.pose.map((p, i) => (p - MEAN[i]) / SPREAD[i]), ...next.contact, turn * 5];
        const share = blend(phase, count);
        mixWeights(w, sets, share); run(w, x, hidden, y); back.fill(0);
        let i = HID * (IN + 1);
        for (let o = 0; o < OUT; o++) { const e = y[o] - want[o]; local[i++] = e; for (let h = 0; h < HID; h++) { back[h] += e * w[i]; local[i++] = e * hidden[h]; } }
        i = 0;
        for (let h = 0; h < HID; h++) { const e = back[h] * (hidden[h] > 0 ? 1 : hidden[h] + 1); local[i++] = e; for (let k = 0; k < IN; k++) local[i++] = e * x[k]; }
        for (let k = 0; k < count; k++) { const a = share[k] / batch, gk = g[k]; if (a) for (let j = 0; j < COUNT; j++) gk[j] += a * local[j]; }
      }
      const rate = 0.012 * (1 - 0.9 * step / steps), c1 = 1 - 0.9 ** step, c2 = 1 - 0.999 ** step;
      for (let k = 0; k < count; k++) { const a = sets[k], mk = m[k], qk = q[k], gk = g[k];
        for (let j = 0; j < COUNT; j++) { const d = gk[j]; mk[j] += 0.1 * (d - mk[j]); qk[j] += 0.001 * (d * d - qk[j]); a[j] -= (rate * mk[j] / c1) / (Math.sqrt(qk[j] / c2) + 1e-8); } }
      yield sets;
    }
  }
  const lessons = [1, 4].map((count) => { const work = train(count); return { count, work, sets: work.next().value, step: 0 }; });
  const fresh = (v) => [0, 1].map(() => ({ x: 0, phase: 0, pose: recorded(0, v, 0, 0).pose, contact: [1, 0], marks: [[], []], slip: 0, w: new Float64Array(COUNT), before: null }));
  const SCALE = 96, FLOOR = 226;
  function walkFrame(b, net, v, size, turning) {
    const y = run(mixWeights(b.w, net.sets, blend(b.phase, net.count)), encode(b.pose, v, b.x, size), new Float64Array(HID), new Float64Array(OUT));
    const pose = b.pose.map((_, i) => clamp(y[i] * SPREAD[i] + MEAN[i], MEAN[i] - 5 * SPREAD[i], MEAN[i] + 5 * SPREAD[i]));
    const x = b.x + v / FPS;
    let slide = 0, planted = 0;
    [0, 1].forEach((f) => {
      const down = y[POSE + f] > 0.5, at = x + pose[f * 2];
      if (down && b.contact[f]) { slide += abs(at - b.x - b.pose[f * 2]) * FPS; planted++; }
      b.contact[f] = +down;
      if (down) { b.marks[f].push(at); if (b.marks[f].length > 90) b.marks[f].shift(); }
    });
    if (planted) b.slip += (slide / planted - b.slip) * 0.06;
    b.before = { x: b.x, pose: b.pose };
    if (turning) b.phase += clamp(y[OUT - 1] / 5, 0, 0.6);
    b.x = x; b.pose = pose;
  }
  function limb(c, hip, foot, color, width) {
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = hypot(dx, dy) || 1, L = 0.485 * SCALE, bend = Math.sqrt(max(0, L * L - d * d / 4));
    const knee = [hip[0] + dx / 2 + (dy / d) * bend, hip[1] + dy / 2 - (dx / d) * bend];
    line(c, [hip, knee, foot], C.bg, width + 5); line(c, [hip, knee, foot], color, width);
    U.circle(c, knee[0], knee[1], 3.4, C.bg);
    U.shape(c, foot[0] - 8, foot[1] - 7, 25, 9, C.ink, C.bg);
  }
  function walker(c, b, u, size, color, camera) {
    const a = b.before || b, p = b.pose.map((v, i) => lerp(a.pose[i], v, u)), x = lerp(a.x, b.x, u), here = hill(x, size);
    const X = (m) => (m - camera) * SCALE, Y = (m) => FLOOR - m * SCALE, hx = X(x), hy = Y(here + p[4]);
    const foot = (f) => [X(x + p[f * 2]), Y(max(hill(x + p[f * 2], size), here + p[f * 2 + 1]))];
    const sway = clamp((p[0] - p[2]) * 0.9, -0.8, 0.8), arm = (s) => [[hx - 1, hy - 44], [hx - 1 + sin(s) * 19, hy - 44 + cos(s) * 19], [hx + 3 + sin(s + 0.5) * 37, hy - 45 + cos(s + 0.5) * 34]];
    line(c, arm(sway), C.bg, 12); line(c, arm(sway), U.mix(color, C.bg, 0.5), 7);
    limb(c, [hx + 2, hy], foot(1), U.mix(color, C.bg, 0.5), 9);
    limb(c, [hx, hy], foot(0), color, 9);
    U.shape(c, hx - 16, hy - 54, 33, 58, color, C.bg);
    U.shape(c, hx - 21, hy - 91, 46, 38, C.ink, C.bg); U.shape(c, hx - 9, hy - 83, 33, 20, C.bg);
    for (const e of [0, 14]) { c.fillStyle = color; c.fillRect(hx - 1 + e, hy - 79, 4, 11); }
    line(c, arm(-sway), C.bg, 12); line(c, arm(-sway), color, 7);
  }
  // Every weight of the network in use, one cell each: teal adds, red subtracts.
  function weights(c, w, x, y) {
    let i = 0;
    const cell = (v, cx, cy) => { c.globalAlpha = clamp(abs(v) * 0.75, 0.06, 1); c.fillStyle = v > 0 ? C.info : C.accent; c.fillRect(cx, cy, 5, 5); };
    for (let h = 0; h < HID; h++) for (let k = 0; k <= IN; k++) cell(w[i++], x + h * 6, y + k * 6);
    for (let o = 0; o < OUT; o++) for (let h = 0; h <= HID; h++) cell(w[i++], x + 106 + h * 6, y + o * 6);
    c.globalAlpha = 1;
  }
  define('phase-functioned-nn', {
    h: 408, fidelity: 'live-sim', tip: 'Click to start both walks again from the same step',
    modelNote: 'Two small networks really train in your browser, on a made-up walk instead of motion capture: 10 inputs, 16 hidden units, 8 outputs. The paper uses two layers of 512. Inputs are blurred with noise during training, and each network then runs on its own last pose.',
    hint: 'Both networks learned from the same steps and both start in mid stride. Watch the marks in the snow. The left network keeps one set of weights and slides toward the average of a left and a right step. The right one blends four sets as the phase dot goes around.',
    params: [
      { k: 'v', label: 'Walking speed', min: 0.8, max: 2, step: 0.1, v: 1.3, unit: ' m/s' },
      { k: 'turning', label: 'Phase turns the weights', type: 'bool', v: true },
      { k: 'hills', label: 'Rough ground', type: 'bool', v: false },
    ],
    init: (P) => ({ t: 0, acc: 0, size: P.hills ? 1 : 0, bots: fresh(P.v), v: P.v }),
    update(S, dt, P, I) {
      for (const net of lessons) for (let k = 0; k < 45 && net.step < STEPS; k++) { net.work.next(); net.step++; }
      S.size += ((P.hills ? 1 : 0) - S.size) * min(1, dt * 3); S.v += (P.v - S.v) * min(1, dt * 4);
      const ready = lessons[1].step >= STEPS;
      if (I.mouse.clicked || (ready && !S.ready) || S.t > 14) { S.bots = fresh(S.v); S.t = 0; }
      S.ready = ready; S.t += dt; S.acc += dt;
      while (S.acc >= 1 / FPS) { S.acc -= 1 / FPS; S.bots.forEach((b, i) => walkFrame(b, lessons[i], S.v, S.size, P.turning)); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const learning = lessons[1].step < STEPS, u = S.acc * FPS;
      U.pair(ctx, H, S.bots.map((b, i) => ({
        label: i ? 'Weights blended by the phase' : 'One fixed set of weights', good: !!i && P.turning,
        verdict: learning ? `learning: ${lessons[i].step.toLocaleString('en-US')} of ${STEPS.toLocaleString('en-US')} rounds` : `planted feet slide ${round(b.slip * 100)} cm/s`,
        caption: i ? P.turning ? 'a different network answers at each part of the step' : 'with the phase held still, this is a fixed network too' : 'steps shrink toward the average and the feet drag',
      })), (c, w, top, base, i) => {
        const b = S.bots[i], x = lerp((b.before || b).x, b.x, u), camera = x - 1.55, good = i && P.turning, bottom = 270;
        U.world(c, 0, top, w, bottom - top, { theme: 'snow', line: FLOOR - top + 3 + 17 * S.size, camera: camera * SCALE, seed: 3 });
        c.beginPath(); c.moveTo(0, bottom); for (let px = 0; px <= w; px += 5) c.lineTo(px, FLOOR - hill(camera + px / SCALE, S.size) * SCALE); c.lineTo(w, bottom); c.closePath();
        c.fillStyle = '#e3eff0'; c.fill();
        for (let m = Math.ceil(camera * 2) / 2; m < camera + w / SCALE; m += 0.5) { c.fillStyle = '#b7ccd3'; c.fillRect((m - camera) * SCALE, 262, 2, 8); }
        b.marks.forEach((marks, f) => { for (const m of marks) { const px = (m - camera) * SCALE; if (px < -20 || px > w) continue; U.shape(c, px - 7, FLOOR - hill(m, S.size) * SCALE + 4 + f * 9, 21, 6, f ? '#8fb0c2' : '#6f95ab'); } });
        walker(c, b, u, S.size, good ? C.good : C.bad, camera);
        c.fillStyle = C.bg; c.fillRect(0, bottom, w, base - bottom);
        const cx = 48, cy = 322, r = 27;
        if (i) {
          const share = blend(b.phase, 4);
          c.lineWidth = 2; U.circle(c, cx, cy, r, null, C.line);
          share.forEach((s, k) => { const a = (k / 4) * TAU - PI / 2, px = cx + cos(a) * r, py = cy + sin(a) * r; U.circle(c, px, py, 5 + 5 * clamp(s, 0, 1), s > 0.02 ? U.mix(C.bg2, C.violet, clamp(s, 0, 1)) : C.bg2, C.violet); });
          const a = b.phase - PI / 2; U.circle(c, cx + cos(a) * r, cy + sin(a) * r, 4, C.ink);
          U.text(c, 'phase', cx, cy + 4, C.mute, 11, 'center');
        } else { c.lineWidth = 2; U.circle(c, cx, cy, 10, U.mix(C.bg2, C.violet, 0.8), C.violet); }
        U.text(c, i ? '4 sets' : '1 set', cx, 372, C.violet, 11, 'center');
        weights(c, b.w, 104, 286);
        U.text(c, i ? P.turning ? 'weights in use, changing' : 'weights in use, held still' : 'weights in use, never change', 104, 372, C.mute, 11);
      });
    },
  });

  // ---------- baked reverb ----------
  // Half-meter cells. Every room has a ceiling height and the share of sound its surfaces swallow.
  const NX = 53, NY = 20, CELL = 12, STEP = 0.25, SOUND = 343, BIN = 0.01, BINS = 340, LEFT = 2, RAYS = 240;
  const ROOMS = [
    { name: 'stone hall', x0: 1, y0: 1, x1: 21, y1: 18, h: 8, soak: 0.085, floor: 'stone' },
    { name: 'corridor', x0: 23, y0: 8, x1: 51, y1: 11, h: 2.6, soak: 0.16, floor: 'dirt' },
    { name: 'tiled washroom', x0: 23, y0: 1, x1: 34, y1: 6, h: 2.6, soak: 0.055, floor: 'snow' },
    { name: 'carpeted study', x0: 36, y0: 1, x1: 51, y1: 6, h: 2.6, soak: 0.42, floor: 'dirt' },
    { name: 'open courtyard', x0: 23, y0: 13, x1: 51, y1: 18, h: 3, open: true, soak: 0.25, floor: 'grass' },
  ];
  const DOORS = [[22, 9, 22, 10], [28, 7, 29, 7], [43, 7, 44, 7], [36, 12, 38, 12]];
  const HALLS = ['bare stone', 'heavy curtains', 'roof blown off, old bake'];
  const PLAN = new Int8Array(NX * NY).fill(-1);
  ROOMS.forEach((r, k) => { for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) PLAN[y * NX + x] = k; });
  DOORS.forEach(([x0, y0, x1, y1]) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) PLAN[y * NX + x] = 1; });
  const BREACH = [6, 13]; // where the hall's outer wall falls
  const roomAt = (x, y) => { const i = floor(x * 2), j = floor(y * 2); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : PLAN[j * NX + i]; };
  const LEVELS = [0, 1, 2].map((hall) => ({ hall, soak: (k) => (k === 0 && hall === 1 ? 0.5 : ROOMS[k].soak), open: (k) => ROOMS[k].open || (k === 0 && hall === 2) }));
  const breached = (lv, x, y) => lv.hall === 2 && y < 0.5 && x * 2 >= BREACH[0] && x * 2 < BREACH[1];
  function ray(x, y, r) { const z = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - z * z); return { x, y, z: 1.6, dx: cos(a) * q, dy: sin(a) * q, dz: z, e: 1, hits: 0 }; }
  // Moves a ray one step. It loses energy at every surface, and some hits scatter. False when it is gone.
  function advance(a, lv, r) {
    const k = roomAt(a.x, a.y), nx = a.x + a.dx * STEP, ny = a.y + a.dy * STEP, keep = 1 - lv.soak(k);
    if (breached(lv, nx, ny)) return false;
    const solid = (x, y) => { const to = roomAt(x, y); return to < 0 || (to !== k && a.z > ROOMS[1].h); };
    if (solid(nx, ny)) {
      const sx = solid(nx, a.y), sy = solid(a.x, ny), flipX = sx || !sy, flipY = sy || !sx;
      if (r() < 0.35) { const b = ray(0, 0, r), x = Math.sign(a.dx || 1), y = Math.sign(a.dy || 1); a.dz = b.dz; a.dx = flipX ? -x * abs(b.dx) : b.dx; a.dy = flipY ? -y * abs(b.dy) : b.dy; }
      else { if (flipX) a.dx = -a.dx; if (flipY) a.dy = -a.dy; }
      a.e *= keep; a.hits++;
    } else { a.x = nx; a.y = ny; }
    a.z += a.dz * STEP;
    const over = roomAt(a.x, a.y), top = ROOMS[over].h;
    if (a.z < 0) { a.z = -a.z; a.dz = -a.dz; a.e *= keep; a.hits++; }
    else if (a.z > top) { if (lv.open(over)) return false; a.z = max(0, 2 * top - a.z); a.dz = -a.dz; a.e *= keep; a.hits++; }
    return a.e > 1e-7;
  }
  const sees = (x0, y0, x1, y1) => { const n = Math.ceil(hypot(x1 - x0, y1 - y0) * 5); for (let k = 0; k <= n; k++) if (roomAt(lerp(x0, x1, k / max(1, n)), lerp(y0, y1, k / max(1, n))) < 0) return false; return true; };
  const PROBES = ROOMS.flatMap((r) => {
    const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, nx = round(w / 4), ny = max(1, round(h / 4));
    return list(nx * ny, (k) => ({ x: (r.x0 + (w * ((k % nx) + 0.5)) / nx) / 2, y: (r.y0 + (h * (floor(k / nx) + 0.5)) / ny) / 2 }));
  });
  // Which probes hear a ray that crosses this cell.
  const HEARS = list(NX * NY, (c) => { const x = (c % NX + 0.5) / 2, y = (floor(c / NX) + 0.5) / 2; return PLAN[c] < 0 ? [] : PROBES.flatMap((p, k) => (hypot(p.x - x, p.y - y) < 1.25 && sees(x, y, p.x, p.y) ? [k] : [])); });
  const BELL = [2.6, 2.6];
  // From a response to the numbers a game keeps: how much echo, and the time it takes to fall by 60 dB.
  function measure(ir, direct) {
    const tail = new Float64Array(BINS + 1); for (let k = BINS - 1; k >= 0; k--) tail[k] = tail[k + 1] + ir[k];
    const when = (db) => { const goal = tail[0] * 10 ** (db / 10); let k = 0; while (k < BINS && tail[k] > goal) k++; if (!k) return 0; const a = tail[k - 1], b = tail[k] || goal * 0.5; return k - 1 + clamp(Math.log(a / goal) / Math.log(a / b), 0, 1); };
    return { rt: tail[0] > 0.02 ? clamp((when(-25) - when(-5)) * 3 * BIN, 0.05, 6) : 0.05, wet: tail[0], direct, curve: tail };
  }
  const bakes = new Map();
  function baker(hall, bell) {
    const key = hall + (bell ? 'b' : 'y');
    if (!bakes.has(key)) {
      const jobs = bell ? list(24, () => [...BELL, -1]) : PROBES.map((p, k) => [p.x, p.y, k]);
      const sums = PROBES.map(() => ({ ir: new Float64Array(BINS), direct: 0 })), r = U.rng(5 + hall), lv = LEVELS[hall], out = PROBES.map(() => null);
      let shot = 0;
      const bake = { done: false, out, at: jobs[0], total: jobs.length, job: 0, trails: [],
        work(steps) {
          while (steps > 0 && bake.job < jobs.length) {
            const [x, y, own] = bake.at = jobs[bake.job], a = ray(x, y, r), trail = shot % 40 ? null : [[x, y]]; let t = 0;
            do {
              const bin = floor((t * STEP) / SOUND / BIN); if (bin >= BINS) break;
              for (const k of HEARS[floor(a.y * 2) * NX + floor(a.x * 2)]) if (own < 0 || k === own) { if (a.hits) sums[k].ir[bin] += a.e / RAYS; else sums[k].direct += a.e / RAYS; }
              t++; steps--; if (trail && t < 260) trail.push([a.x, a.y]);
            } while (advance(a, lv, r));
            if (trail) { bake.trails.push(trail); if (bake.trails.length > 7) bake.trails.shift(); }
            if (++shot === RAYS) { shot = 0; bake.job++; sums.forEach((s, k) => { if (own < 0 || k === own) out[k] = measure(s.ir, s.direct); }); }
          }
          bake.done = bake.job >= jobs.length;
        } };
      bakes.set(key, bake);
    }
    return bakes.get(key);
  }
  // Run time: blend the probes around the listener that are not behind a wall. No sound rays.
  function lookup(bake, x, y) {
    let sum = 0, rt = 0, wet = 0, direct = 0; const curve = new Float64Array(BINS + 1), used = [];
    PROBES.forEach((p, k) => { const o = bake.out[k], d = hypot(p.x - x, p.y - y); if (!o || d > 3.2 || !sees(x, y, p.x, p.y)) return;
      const w = (1 - d / 3.2) ** 2 + 1e-4; sum += w; rt += w * o.rt; wet += w * o.wet; direct += w * o.direct; o.curve.forEach((v, j) => { curve[j] += (w * v) / (o.curve[0] || 1); }); used.push([p, w]); });
    return sum ? { rt: rt / sum, wet: wet / sum, direct: direct / sum, curve, used: used.map(([p, w]) => [p, w / sum]) } : null;
  }
  const SENDS = [0.5, 1, 3];
  const sends = (rt) => { const u = clamp(Math.log(rt / 0.5) / Math.log(2), 0, 1), v = clamp(Math.log(max(rt, 0.01)) / Math.log(3), 0, 1), dry = clamp(rt / 0.4, 0, 1); return [(1 - u) * dry, u * (1 - v), v]; };
  const RAMP = [[0, '#3f7f96'], [0.5, C.info], [1.2, C.yellow], [2, '#f39a4e'], [2.8, C.accent]];
  const heat = (rt) => { const k = RAMP.findIndex(([t]) => t > rt); if (k < 1) return k ? C.accent : RAMP[0][1]; const [a, from] = RAMP[k - 1], [b, to] = RAMP[k]; return U.mix(from, to, (rt - a) / (b - a)); };
  const TOUR = [[7.5, 6.5], [8.5, 4.9], [11.3, 5], [14.2, 5], [14.3, 2.4], [14.2, 5], [21.8, 5], [22, 2.2], [21.8, 5], [18.6, 5], [18.6, 7.9], [23, 8], [18.6, 7.9], [18.6, 5], [11.3, 5], [8.5, 4.9], [4.4, 7.3]];
  function speakers() {
    const A = new (window.AudioContext || window.webkitAudioContext)(), dry = A.createGain(), inlet = A.createGain(); dry.connect(A.destination); inlet.connect(dry);
    const wet = SENDS.map((rt) => { const n = floor(A.sampleRate * rt), buffer = A.createBuffer(2, n, A.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = buffer.getChannelData(ch); for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * 10 ** ((-3 * k) / n); }
      const v = A.createConvolver(), g = A.createGain(); v.buffer = buffer; inlet.connect(v); v.connect(g); g.connect(A.destination); g.gain.value = 0; return g; });
    const n = floor(A.sampleRate * 0.03), clap = A.createBuffer(1, n, A.sampleRate), d = clap.getChannelData(0); for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 3;
    return { A, dry, wet, inlet, clap };
  }
  define('baked-reverb', {
    h: 408, fidelity: 'live-sim', tip: 'Move the pointer over the map to walk',
    modelNote: 'Bakes in your browser with ray tracing: straight rays, one absorption number per room, no bending around corners and no difference between low and high sounds. A real bake uses far more rays or solves the sound wave.',
    hint: 'First every probe shoots rays and stores how long the echo lasts. Then the robot walks and the game only looks numbers up. White dots are a clap, slowed about 20 times: they ring on in the hall and die at once on carpet. Blow the roof off and the old bake still says church.',
    params: [
      { k: 'hall', label: 'Hall', type: 'select', options: HALLS, v: HALLS[0] },
      { k: 'who', label: 'Sound comes from', type: 'select', options: ['the walker clapping', 'a bell in the hall'], v: 'the walker clapping' },
      { k: 'listen', label: 'Listen', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, pos: [...TOUR[0]], leg: 0, dots: [], next: 0.4, rt: 1, face: 1, acc: 0, r: U.rng(9), now: null, real: null }),
    update(S, dt, P, I) {
      S.t += dt;
      const hall = HALLS.indexOf(P.hall), bell = P.who !== 'the walker clapping', bake = baker(hall === 2 ? 0 : hall, bell), truth = hall === 2 ? baker(2, bell) : null, lv = LEVELS[hall];
      if (!bake.done) bake.work(150000); else if (truth && !truth.done) truth.work(150000);
      S.bake = bake; S.bell = bell; S.hall = hall;
      const m = I.mouse, led = m.inside && m.y > TOP && m.y < TOP + NY * CELL, goal = led ? [(m.x - LEFT) / CELL / 2, (m.y - TOP) / CELL / 2] : TOUR[S.leg];
      const dx = goal[0] - S.pos[0], dy = goal[1] - S.pos[1], d = hypot(dx, dy), go = min(d, 2.4 * dt);
      S.moving = d > 0.08;
      if (S.moving) {
        const x = S.pos[0] + (dx / d) * go, y = S.pos[1] + (dy / d) * go, free = (a, b) => roomAt(a - 0.2, b) >= 0 && roomAt(a + 0.2, b) >= 0;
        if (!led || free(x, y)) S.pos = [x, y]; else if (free(x, S.pos[1])) S.pos[0] = x; else if (free(S.pos[0], y)) S.pos[1] = y; else S.moving = false;
        if (abs(dx) > 0.05) S.face = dx > 0 ? 1 : -1;
      } else if (!led) S.leg = (S.leg + 1) % TOUR.length;
      // after a visitor let go, walk back along the tour only from a point in plain sight
      if (!led && S.led) { const k = TOUR.findIndex(([x, y]) => sees(...S.pos, x, y)); S.leg = k < 0 ? 0 : k; if (k < 0) S.pos = [...TOUR[0]]; }
      S.led = led;
      S.now = lookup(bake, ...S.pos) || S.now; S.real = truth && truth.done ? lookup(truth, ...S.pos) : null;
      if (S.now) S.rt += (S.now.rt - S.rt) * (1 - exp(-dt / 0.2));
      if (S.t > S.next) {
        S.next = S.t + 2.6; S.clap = S.t; S.dots = [];
        if (bake.done) S.dots = list(70, () => ray(...(bell ? BELL : S.pos), S.r));
        if (this.audio && P.listen) { const v = this.audio.A.createBufferSource(); v.buffer = this.audio.clap; v.connect(this.audio.inlet); v.start(); }
      }
      S.acc += (dt * SOUND) / 20 / STEP;
      while (S.acc >= 1) { S.acc--; S.dots = S.dots.filter((a) => advance(a, lv, S.r) && a.e > 0.03); }
      if (!P.listen) { this.dispose(); return; }
      try {
        const a = (this.audio ||= speakers()); if (a.A.state === 'suspended') a.A.resume().catch(() => {});
        const near = S.now ? S.now.direct : 1, wet = S.now ? S.now.wet : 0;
        a.dry.gain.setTargetAtTime(bell ? clamp(Math.sqrt(near) * 2, 0, 0.8) : 0.6, a.A.currentTime, 0.05);
        sends(S.rt).forEach((g, k) => a.wet[k].gain.setTargetAtTime(clamp(g * Math.sqrt(wet) * 0.6, 0, 1), a.A.currentTime, 0.1));
      } catch (e) { /* no audio device */ }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const bake = S.bake || baker(0, false), X = (x) => LEFT + x * 2 * CELL, Y = (y) => TOP + y * 2 * CELL, [px, py] = S.pos, here = roomAt(px, py), stale = S.real && S.rt - S.real.rt > 0.3;
      const name = here === 0 ? ['Stone hall', 'Curtained hall', 'Ruined hall'][S.hall || 0] : here > 0 ? ROOMS[here].name[0].toUpperCase() + ROOMS[here].name.slice(1) : '';
      U.lanes(ctx, H, [{ label: bake.done ? `${name}: numbers looked up, no rays` : `Baking ${S.bell ? 'the bell, batch' : 'probe'} ${min(bake.total, bake.job + 1)} of ${bake.total}`, good: bake.done ? !stale : null,
        verdict: !S.now ? '' : stale ? `baked ${S.rt.toFixed(1)} s · really ${S.real.rt.toFixed(1)} s` : S.rt < 0.12 ? 'almost no echo' : `echo lasts ${S.rt.toFixed(1)} s`, verdictGood: !stale,
        caption: stale ? 'the bake describes the level as it was' : 'color shows how long an echo takes to fall by 60 dB' }], (c) => {
        c.fillStyle = '#23262b'; c.fillRect(0, TOP, W, NY * CELL);
        ROOMS.forEach((r, k) => {
          const x = LEFT + r.x0 * CELL, y = TOP + r.y0 * CELL, w = (r.x1 - r.x0 + 1) * CELL, h = (r.y1 - r.y0 + 1) * CELL;
          c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
          U.field(c, x, y, w, h, { kind: r.floor, seed: k + 2 });
          c.fillStyle = `rgba(12,14,18,${k === 4 ? 0.25 : k ? 0.5 : 0.3})`; c.fillRect(x, y, w, h);
          if (k === 2) { c.fillStyle = 'rgba(12,14,18,0.35)'; for (let q = 0; q < w; q += 12) c.fillRect(x + q, y, 1, h); for (let q = 0; q < h; q += 12) c.fillRect(x, y + q, w, 1); }
          if (k === 3) { c.fillStyle = '#7a3f4b'; c.fillRect(x + 18, y + 12, w - 36, h - 24); c.strokeStyle = '#c98d72'; c.lineWidth = 2; c.strokeRect(x + 23, y + 17, w - 46, h - 34); }
          c.restore();
        });
        DOORS.forEach(([x0, y0, x1, y1]) => { c.fillStyle = '#4a3a33'; c.fillRect(LEFT + x0 * CELL, TOP + y0 * CELL, (x1 - x0 + 1) * CELL, (y1 - y0 + 1) * CELL); });
        PROBES.forEach((p, k) => { const o = bake.out[k]; if (o) U.glow(c, X(p.x), Y(p.y), 34, heat(o.rt), 0.5); }); // the stored numbers, as a wash of color
        for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (PLAN[j * NX + i] < 0) {
          const x = LEFT + i * CELL, y = TOP + j * CELL;
          if (S.hall === 2 && !j && i >= BREACH[0] && i < BREACH[1]) { c.fillStyle = '#5c8f52'; c.fillRect(x, y, CELL, CELL); continue; }
          c.fillStyle = U.hash(i, j, 4) > 0.5 ? '#6f6a7d' : '#7a7488'; c.fillRect(x, y, CELL, CELL);
          c.fillStyle = j + 1 < NY && PLAN[(j + 1) * NX + i] >= 0 ? '#3d3a49' : '#565163'; c.fillRect(x, y + CELL - 3, CELL, 3);
        }
        c.fillStyle = '#6f6a7d'; c.fillRect(0, TOP, LEFT, NY * CELL); c.fillRect(LEFT + NX * CELL, TOP, 4, NY * CELL);
        if (S.hall === 1) for (let q = 0; q < 21 * CELL; q += 6) { c.fillStyle = q % 12 ? '#8c3b4c' : '#a94c5c'; c.fillRect(LEFT + CELL + q, TOP + CELL, 6, 9); c.fillRect(LEFT + CELL + q, TOP + 19 * CELL - 7, 6, 7); }
        // pews, too small to be worth baking
        if (S.hall !== 2) for (let k = 0; k < 6; k++) for (const y of [2.1, 6]) { const x = X(4.1 + k * 0.95); c.fillStyle = '#2a1f1b'; c.fillRect(x, Y(y) + 3, 9, 46); c.fillStyle = '#7c5a41'; c.fillRect(x, Y(y), 9, 46); c.fillStyle = '#9a7352'; c.fillRect(x, Y(y), 3, 46); }
        else for (const [x, y, s] of [[3.6, 1.2, 16], [4.9, 2.3, 22], [5.7, 1.1, 14], [6.8, 3.4, 18], [2.6, 5, 15], [8.4, 7.2, 17]]) U.prop(c, 'rock', X(x), Y(y) + 6, s, { color: '#8f8a9c' });
        PROBES.forEach((p, k) => { const o = bake.out[k]; U.circle(c, X(p.x), Y(p.y), 2.5, o ? heat(o.rt) : C.line); });
        if (!bake.done) { bake.trails.forEach((t, k) => { c.globalAlpha = 0.25 + 0.09 * k; line(c, t.map(([x, y]) => [X(x), Y(y)]), C.yellow, 1); }); c.globalAlpha = 1; U.circle(c, X(bake.at[0]), Y(bake.at[1]), 6, C.yellow, C.bg); }
        else if (S.now) S.now.used.forEach(([p, w]) => { c.globalAlpha = 0.25 + 0.75 * w; line(c, [[X(p.x), Y(p.y)], [X(px), Y(py)]], C.ink, 1 + 2 * w); });
        for (const a of S.dots) { c.globalAlpha = clamp(1 + Math.log10(a.e) / 1.6, 0.1, 1); c.fillStyle = C.ink; c.fillRect(X(a.x) - 2, Y(a.y) - 2, 4, 4); }
        c.globalAlpha = 1;
        if (S.bell) {
          const age = S.t - (S.clap || 0); U.glow(c, X(BELL[0]), Y(BELL[1]), 40, C.yellow, 0.4);
          c.save(); c.translate(X(BELL[0]), Y(BELL[1]) - 14); c.rotate(sin(age * 14) * exp(-age * 1.6) * 0.5);
          c.beginPath(); c.moveTo(-4, 0); c.quadraticCurveTo(-7, 14, -13, 20); c.lineTo(13, 20); c.quadraticCurveTo(7, 14, 4, 0); c.closePath();
          c.fillStyle = '#e8b64c'; c.fill(); c.lineWidth = 2; c.strokeStyle = C.bg; c.stroke(); U.circle(c, 0, 23, 4, '#8a6424'); c.restore();
        }
        U.shadow(c, X(px), Y(py) + 9, 0, 16); U.hero(c, X(px), Y(py) + 10, { h: 30, color: C.info, run: S.moving ? S.t * 11 : null, face: S.face });
      });
      const x0 = 46, x1 = 396, y0 = 286, y1 = 376, T = (t) => lerp(x0, x1, t / 3);
      [0, 30, 60].forEach((d) => { const y = lerp(y0, y1, d / 60); ctx.fillStyle = C.grid; ctx.fillRect(x0, y, x1 - x0, 1); U.text(ctx, d ? `-${d}` : '0 dB', x0 - 6, y + 4, C.mute, 11, 'right'); });
      [1, 2, 3].forEach((t) => U.text(ctx, `${t} s`, T(t), y1 + 16, C.mute, 11, t === 3 ? 'right' : 'center'));
      if (S.now) {
        const fade = (o) => { const a = []; for (let k = 0; k < 300; k += 3) { const v = o.curve[k] / (o.curve[0] || 1), db = -10 * Math.log10(max(v, 1e-9)); a.push([T(k * BIN), lerp(y0, y1, min(1, db / 60))]); if (db >= 60) break; } return a; };
        U.area(ctx, fade(S.now), y1, heat(S.rt));
        if (stale) line(ctx, fade(S.real), C.ink, 2);
        U.text(ctx, stale ? 'echo fading: baked, and real in white' : 'echo fading at the robot', x1, y0 + 14, C.mute, 11, 'right');
      }
      U.text(ctx, 'sent to three shared reverbs', 424, y0 + 4, C.mute, 11);
      sends(S.now ? S.rt : 0).forEach((g, k) => { const y = y0 + 22 + k * 25; U.text(ctx, ['short', 'medium', 'long'][k], 424, y + 9, C.ink, 11); U.text(ctx, `${SENDS[k]} s`, 510, y + 9, C.mute, 11, 'right'); ctx.fillStyle = C.grid; ctx.fillRect(520, y, 106, 10); ctx.fillStyle = heat(SENDS[k]); ctx.fillRect(520, y, 106 * g, 10); });
    },
    dispose() { if (this.audio) { this.audio.A.close().catch(() => {}); this.audio = null; } },
  });

  // ---------- decoupled look-back ----------
  const TILES = 16, ITEMS = 6, CREW = 5, STUCK = 5, SPEED = 9; // SPEED = values a group moves per second
  const FREEZE = ['never', 'after its local sum', 'before its local sum'];
  const NONE = 0, LOCAL = 1, FULL = 2;
  // A machine that runs CREW groups at once. mode: 'look', 'chain' or 'three' (three dispatches with stops between).
  function machine(mode, values) {
    const sums = list(TILES, (p) => values.slice(p * ITEMS, (p + 1) * ITEMS).reduce((a, b) => a + b, 0));
    return { mode, values, sums, t: 0, pass: 0, gap: 0, next: 0, ended: 0, groups: [], moved: 0, idle: 0, done: false, hung: false, hops: [],
      state: list(TILES, () => ({ flag: NONE, value: 0 })), out: new Array(TILES * ITEMS).fill(null) };
  }
  function stepMachine(m, dt, P) {
    if (m.done) return;
    if (!m.hung) m.t += dt;
    m.hops = m.hops.filter((h) => m.t - h.t < 0.7);
    if (m.gap > 0) { m.gap -= dt; return; }
    const { mode } = m, jobs = mode === 'three' && m.pass === 1 ? 1 : TILES;
    while (m.groups.length < CREW && m.next < jobs) { const p = m.next++; m.groups.push({ p, stage: mode === 'three' ? ['reduce', 'totals', 'reread'][m.pass] : 'reduce', at: 0, prev: 0, j: p - 1, wait: 0, spins: 0, speed: 0.65 + 0.7 * U.hash(p, m.pass, 21), frozen: false, seen: false }); }
    let moving = false;
    for (const g of [...m.groups]) {
      const { p } = g, finish = () => { m.groups.splice(m.groups.indexOf(g), 1); m.ended++; };
      const freeze = () => { if (p !== STUCK || g.seen || m.pass) return false; g.seen = g.frozen = true; return true; };
      if (g.frozen) { if (m.ended === TILES - 1) g.frozen = false; else continue; } // it may not run again until the rest are gone
      if (g.stage === 'reduce' || g.stage === 'reread') {
        moving = true;
        const old = floor(g.at); g.at = min(ITEMS, g.at + dt * SPEED * g.speed); m.moved += floor(g.at) - old;
        if (g.stage === 'reduce' && P.freeze === FREEZE[2] && g.at > ITEMS / 2 && freeze()) continue;
        if (g.at < ITEMS) continue;
        g.at = 0;
        if (g.stage === 'reread') { g.prev = m.state[p].value - m.sums[p]; g.stage = 'write'; continue; }
        if (mode !== 'chain') m.state[p] = { flag: p || mode === 'three' ? LOCAL : FULL, value: m.sums[p] };
        g.stage = mode === 'three' ? 'leave' : 'look';
        if (P.freeze === FREEZE[1]) freeze();
      } else if (g.stage === 'leave') { moving = true; finish(); }
      else if (g.stage === 'totals') {
        moving = true; const old = floor(g.at); g.at += dt * SPEED * 1.4;
        for (let k = old; k < min(TILES, floor(g.at)); k++) { g.prev += m.sums[k]; m.state[k] = { flag: FULL, value: g.prev }; m.moved += 2; }
        if (g.at >= TILES) finish();
      } else if (g.stage === 'look') {
        g.wait -= dt; if (g.wait > 0) { moving ||= !g.spins || !!g.rescue; continue; }
        if (g.rescue) { g.prev += m.sums[g.j]; m.moved += ITEMS; m.hops.push({ from: p, to: g.j, t: m.t, kind: LOCAL }); g.j--; g.rescue = false; g.spins = 0; }
        if (g.j >= 0) {
          const s = m.state[g.j];
          if (s.flag === FULL || (s.flag === LOCAL && mode === 'look')) { g.prev += s.value; m.hops.push({ from: p, to: g.j, t: m.t, kind: s.flag }); g.wait = 0.2; g.spins = 0; g.j = s.flag === FULL ? -1 : g.j - 1; moving = true; continue; }
          g.spins++; g.wait = 0.1;
          if (mode === 'look' && P.rescue && g.spins > 7) { g.rescue = true; g.wait = ITEMS / SPEED; moving = true; }
          continue;
        }
        m.state[p] = { flag: FULL, value: g.prev + m.sums[p] }; g.stage = 'write'; moving = true;
      } else {
        moving = true;
        const old = floor(g.at); g.at = min(ITEMS, g.at + dt * SPEED * g.speed * 1.3); m.moved += floor(g.at) - old;
        for (let k = old; k < floor(g.at); k++) { g.prev += m.values[p * ITEMS + k]; m.out[p * ITEMS + k] = g.prev; }
        if (g.at >= ITEMS) finish();
      }
    }
    m.idle = moving ? 0 : m.idle + dt; m.hung = m.idle > 1;
    if (m.ended === jobs) { if (mode === 'three' && m.pass < 2) { m.pass++; m.gap = 0.45; m.next = m.ended = 0; } else m.done = true; }
  }
  const PASSES = ['1 of 3: sum each block', '2 of 3: scan the block sums', '3 of 3: read again, add, write'];
  define('decoupled-lookback-scan', {
    h: 420, fidelity: 'model', tip: 'Click to start again with new numbers',
    modelNote: 'Both versions compute a real prefix sum of 96 numbers on the same pretend machine: five groups run at once, at uneven speeds. Real blocks hold thousands of values, and the timings here are slowed down and made up.',
    hint: 'Each block posts its own sum (yellow) at once, then walks back adding yellow sums until it meets a running total (green). Nobody waits for a long line, and each number is read once. Freeze a block before it posts, with the rescue off, to see the catch.',
    params: [
      { k: 'other', label: 'Compare with', type: 'select', options: ['three passes', 'a chain of blocks'], v: 'three passes' },
      { k: 'freeze', label: 'Block 6 freezes', type: 'select', options: FREEZE, v: FREEZE[0] },
      { k: 'rescue', label: 'Rescue: re-add a silent block', type: 'bool', v: true },
    ],
    init(P) { const S = { seed: 1 }; this.start(S, P); return S; },
    start(S, P) {
      const r = U.rng(S.seed++), values = list(TILES * ITEMS, () => 1 + floor(r() * 9));
      S.key = P.other + P.freeze + P.rescue; S.total = values.reduce((a, b) => a + b, 0); S.rest = 0;
      S.machines = [machine(P.other === 'three passes' ? 'three' : 'chain', values), machine('look', values)];
    },
    update(S, dt, P, I) {
      if (I.mouse.clicked || S.key !== P.other + P.freeze + P.rescue) this.start(S, P);
      S.machines.forEach((m) => { for (let k = 0; k < 2; k++) stepMachine(m, dt / 2, P); });
      if (S.machines.every((m) => m.done || m.hung)) { S.rest += dt; if (S.rest > 3.5) this.start(S, P); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      U.lanes(ctx, H, S.machines.map((m, i) => ({
        label: i ? 'One pass with look-back' : m.mode === 'chain' ? 'One pass, each block waits for the last' : m.done ? 'Three passes' : `Pass ${PASSES[m.pass]}`, good: !!i,
        verdict: m.hung ? 'hung: waiting for a block that never runs' : `${m.moved} values moved · ${m.done ? 'done in ' : ''}${m.t.toFixed(1)} s`, verdictGood: m.hung ? false : i ? true : m.done ? false : null,
        caption: i ? 'sums are posted early, so a block can reach past an unfinished neighbor' : m.mode === 'chain' ? 'every block needs the finished total of the one before' : 'every number is read twice, with two stops in between',
      })), (c, w, h, i) => {
        const m = S.machines[i], x0 = 20, tw = 37.5, X = (p) => x0 + p * tw, base = 176, tall = 66, chip = 76;
        for (let p = 0; p < TILES; p++) {
          const g = m.groups.find((k) => k.p === p && k.stage !== 'totals'), s = m.state[p], x = X(p), ice = g && g.frozen;
          U.shape(c, x + 1, 100, tw - 3, base - 98, ice ? '#23344a' : g ? '#25282c' : C.bg2, ice ? C.blue : g ? C.ink : C.grid);
          for (let k = 0; k < ITEMS; k++) {
            const q = p * ITEMS + k, bx = x + 4 + k * 5, v = m.values[q] * 1.9, out = m.out[q], read = g && (g.stage === 'reduce' || g.stage === 'reread') && k < g.at;
            if (out != null) { const y = (out / S.total) * tall; c.fillStyle = C.good; c.globalAlpha = 0.35; c.fillRect(bx, base - y, 5, y); c.globalAlpha = 1; c.fillRect(bx, base - y - 1, 5, 3); }
            else { c.fillStyle = read ? C.info : C.line; c.fillRect(bx, base - v, 4, v); }
          }
          const color = s.flag === FULL ? C.good : s.flag ? C.yellow : C.line;
          U.shape(c, x + 2, chip, tw - 5, 19, s.flag ? U.mix(C.bg, color, 0.2) : C.bg, color);
          if (s.flag) U.text(c, String(s.value), x + tw / 2 - 0.5, chip + 14, color, 11, 'center');
          if (g && g.stage === 'look' && !ice && g.spins > 1) { for (let k = 0; k < 3; k++) { c.fillStyle = C.bad; c.globalAlpha = floor(m.t * 5) % 3 === k ? 1 : 0.35; c.fillRect(x + tw / 2 - 9 + k * 7, 106, 4, 4); } c.globalAlpha = 1; }
          if (ice) U.text(c, 'frozen', x + tw / 2 - 0.5, 115, C.blue, 10.5, 'center');
        }
        // each step back, as an arc from the block that asks to the block it reads
        const arc = (from, to, color, alpha, dash) => {
          const a = X(from) + tw / 2, b = X(to) + tw / 2, up = min(34, 12 + abs(a - b) * 0.14);
          c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = 2; if (dash) c.setLineDash([3, 4]);
          c.beginPath(); c.moveTo(a, chip - 1); c.quadraticCurveTo((a + b) / 2, chip - up * 2, b, chip - 2); c.stroke(); c.setLineDash([]);
          c.fillStyle = color; c.beginPath(); c.moveTo(b, chip - 1); c.lineTo(b - 1, chip - 9); c.lineTo(b + 7, chip - 6); c.fill(); c.globalAlpha = 1;
        };
        for (const g of m.groups) if (g.stage === 'look' && !g.frozen && g.j >= 0 && g.spins > 1) arc(g.p, g.j, C.bad, 0.8, true);
        for (const o of m.hops) arc(o.from, o.to, o.kind === FULL ? C.good : C.yellow, clamp(1.4 - (m.t - o.t) * 2, 0, 1));
        const boss = m.groups.find((g) => g.stage === 'totals');
        if (m.gap > 0) U.tag(c, w / 2, 58, 'barrier: every group waits', C.bad);
        else if (boss) U.tag(c, clamp(X(min(TILES - 1, floor(boss.at))) + tw / 2, 90, w - 90), 58, 'one group adds the sums', C.good);
        row(c, i ? [['its own sum', C.yellow], ['running total', C.good], ['being read', C.info], ['waiting', C.bad]] : [['input', C.line], ['finished prefix sum', C.good]], 22, 193);
      });
    },
  });

  // ---------- work graphs ----------
  const SLOTS = 8, COST = { grow: 0.34, leaf: 0.2, empty: 0.07, stop: 0.22 }, WALL = { top: TOP, base: 226 }, PANE = [196, 78, 62, 70];
  const HOW = ['worst-case dispatches', 'ExecuteIndirect'];
  const inPane = (x, y, pad = 9) => x > PANE[0] - pad && x < PANE[0] + PANE[2] + pad && y > PANE[1] - pad && y < PANE[1] + PANE[3] + pad;
  function sprout(seed, id, x, y, a, depth) {
    const long = (depth ? 31 : 36) * (0.8 + 0.4 * U.hash(id, 1, seed)), curl = (U.hash(id, 2, seed) - 0.5) * 0.8;
    return { id, depth, x, y, a, tip: [x + cos(a + curl / 2) * long, y + sin(a + curl / 2) * long], bend: [x + cos(a - curl) * long * 0.5, y + sin(a - curl) * long * 0.5], leaves: 3 + floor(U.hash(id, 3, seed) * 6) };
  }
  // What the Grow shader decides. Nobody knows the answer before it has run: two children, one, or none.
  function forks(b, seed, P) {
    if (b.depth + 1 >= P.depth) return [];
    return [-1, 1].flatMap((side, k) => {
      const id = b.id * 2 + k + 1, keep = U.hash(id, 4, seed) < min(1, P.fork / 100 + (b.depth ? 0 : 0.35));
      const child = sprout(seed, id, ...b.tip, lerp(b.a, -PI / 2, 0.25) + side * (0.25 + 0.5 * U.hash(id, 5, seed)), b.depth + 1), [x, y] = child.tip;
      return keep && x > 8 && x < 312 && y > WALL.top + 6 && y < WALL.base - 4 && !inPane(x, y) ? [child] : [];
    });
  }
  const roots = (S) => S.plants.map((x, k) => sprout(S.seed, (k + 1) * 1000, x, WALL.base - 2, -PI / 2 + (U.hash(k, 6, S.seed) - 0.5) * 0.5, 0));
  const gpu = (graph, S) => ({ graph, t: 0, slots: list(SLOTS, () => null), log: [], drawn: [], leafy: [], queue: graph ? roots(S).map((b) => ({ kind: 'grow', b })) : [], peak: 0,
    level: roots(S), pass: 0, made: [], dispatch: null, gap: 0, counts: [], done: false });
  function runGpu(m, dt, P, S) {
    if (m.done) return;
    m.t += dt;
    m.slots.forEach((job, k) => {
      if (!job || m.t < job.end) return;
      m.slots[k] = null; m.log.push([k, job.start, job.end, job.kind]);
      if (job.kind === 'leaf') m.leafy.push({ b: job.b, t: m.t });
      if (job.kind !== 'grow') return;
      const next = forks(job.b, S.seed, P); m.drawn.push({ b: job.b, t: m.t });
      if (m.graph) m.queue.push(...next.map((b) => ({ kind: 'grow', b })), { kind: 'leaf', b: job.b }); else m.made.push(...next);
    });
    if (m.graph) m.peak = max(m.peak, m.queue.length);
    else if (m.gap > 0) { m.gap -= dt; return; }
    else {
      // the fixed chain: these passes were recorded before anyone knew the counts
      if (m.dispatch && !m.dispatch.left && m.slots.every((s) => !s)) {
        m.dispatch = null;
        if (m.pass < P.depth) { m.level = m.made; m.made = []; }
        if (++m.pass > P.depth) { m.done = true; return; }
        m.log.push([-1, m.t, m.t + COST.stop, 'stop']); m.gap = COST.stop; return;
      }
      if (!m.dispatch) {
        const leaf = m.pass === P.depth, live = leaf ? m.drawn.map((d) => d.b) : m.level;
        const size = P.how === HOW[1] ? live.length : S.plants.length * (leaf ? 2 ** P.depth - 1 : 2 ** m.pass);
        m.dispatch = { left: size, live, kind: leaf ? 'leaf' : 'grow', taken: 0 }; m.counts.push([live.length, size]);
      }
    }
    for (let k = 0; k < SLOTS; k++) if (!m.slots[k]) {
      let job;
      if (m.graph) job = m.queue.shift();
      else if (m.dispatch.left) { const d = m.dispatch, b = d.live[d.taken++]; d.left--; job = b ? { kind: d.kind, b } : { kind: 'empty' }; }
      if (!job) break;
      m.slots[k] = { ...job, start: m.t, end: m.t + COST[job.kind] * (job.b ? 0.75 + 0.5 * U.hash(job.b.id, 7, S.seed) : 1) };
    }
    if (m.graph && !m.queue.length && m.slots.every((s) => !s)) m.done = true;
  }
  const DULL = '#7d5468', PAINT = { grow: C.good, leaf: C.yellow, empty: DULL, stop: C.accent };
  function ivy(c, m) {
    c.lineCap = 'round';
    for (const [color, extra] of [['#2b2018', 2], ['#8a6a43', 0]]) for (const { b, t } of m.drawn) {
      const u = m.done ? 1 : clamp((m.t - t) * 5 + 0.3, 0, 1); c.strokeStyle = color; c.lineWidth = max(1.6, 5 - b.depth * 0.7) + extra;
      c.beginPath(); c.moveTo(b.x, b.y); c.quadraticCurveTo(lerp(b.x, b.bend[0], u), lerp(b.y, b.bend[1], u), lerp(b.x, b.tip[0], u), lerp(b.y, b.tip[1], u)); c.stroke();
    }
    for (const { b, t } of m.leafy) for (let k = 0; k < b.leaves; k++) {
      const u = (k + 0.7) / b.leaves, q = 1 - u, x = q * q * b.x + 2 * q * u * b.bend[0] + u * u * b.tip[0], y = q * q * b.y + 2 * q * u * b.bend[1] + u * u * b.tip[1];
      const a = b.a + (k % 2 ? 1.1 : -1.1), r = (4 + 2.6 * U.hash(b.id, k, 8)) * (m.done ? 1 : clamp((m.t - t) * 6 - k * 0.1, 0, 1)); if (!r) continue;
      c.save(); c.translate(x + cos(a) * 4, y + sin(a) * 4); c.rotate(a);
      c.fillStyle = '#17301f'; c.beginPath(); c.ellipse(r * 0.6, 1.5, r * 1.15, r * 0.8, 0, 0, TAU); c.fill();
      c.fillStyle = ['#4f8f4c', '#6bab55', '#8cc665', '#3f7d4d'][floor(U.hash(b.id, k, 9) * 4)]; c.beginPath(); c.moveTo(-r * 0.4, 0); c.quadraticCurveTo(r * 0.4, -r, r * 1.6, 0); c.quadraticCurveTo(r * 0.4, r, -r * 0.4, 0); c.fill(); c.restore();
    }
  }
  function house(c, w) {
    const [x, y, ww, wh] = PANE, wood = '#3a2a24';
    U.wall(c, 0, TOP, w, WALL.base - TOP, '#8d6a5d'); c.fillStyle = 'rgba(16,17,18,0.34)'; c.fillRect(0, TOP, w, WALL.base - TOP);
    U.glow(c, x + ww / 2, y + wh / 2, 80, '#ffc46b', 0.35); U.shape(c, x - 5, y - 5, ww + 10, wh + 10, wood);
    c.fillStyle = '#f3c983'; c.fillRect(x, y, ww, wh); c.fillStyle = '#ffe3a8'; c.fillRect(x, y, ww, 16);
    c.fillStyle = wood; c.fillRect(x + ww / 2 - 2, y, 4, wh); c.fillRect(x, y + wh / 2 - 2, ww, 4); c.fillRect(x - 9, y + wh + 3, ww + 18, 6);
  }
  define('work-graphs', {
    h: 420, fidelity: 'model', tip: 'Click a wall to plant the ivy there',
    modelNote: 'A real scheduler loop runs both versions on 8 pretend thread slots, and the ivy you see is made of the records they processed. The time costs are made up, so compare the shapes and not the seconds.',
    hint: 'Both walls grow the same ivy. On the left the passes were fixed in advance, so most launches find nothing (dull squares) and every pass ends in a stop (red). On the right each branch sends records to the next shader, and any free slot takes one.',
    params: [
      { k: 'how', label: 'Left side uses', type: 'select', options: HOW, v: HOW[0] },
      { k: 'fork', label: 'Chance of each fork', min: 30, max: 90, step: 5, v: 75, unit: '%' },
      { k: 'depth', label: 'Generations', min: 3, max: 6, step: 1, v: 6 },
    ],
    init(P) { const S = { seed: 3, plants: [46, 122, 182, 276] }; this.start(S, P); return S; },
    start(S, P) { S.key = P.how + P.fork + P.depth; S.rest = 0; S.machines = [gpu(false, S), gpu(true, S)]; },
    update(S, dt, P, I) {
      if (I.mouse.clicked && I.mouse.y > TOP && I.mouse.y < WALL.base) { const x = clamp(I.mouse.x % 320, 50, 270); S.plants = [-36, -12, 12, 36].map((d) => x + d); this.start(S, P); }
      if (S.key !== P.how + P.fork + P.depth) this.start(S, P);
      S.machines.forEach((m) => { for (let k = 0; k < 2; k++) runGpu(m, dt / 2, P, S); });
      if (S.machines.every((m) => m.done)) { S.rest += dt; if (S.rest > 3.5) { S.seed++; this.start(S, P); } }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const span = max(4, S.machines[0].t, S.machines[1].t), indirect = P.how === HOW[1];
      U.pair(ctx, H, S.machines.map((m, i) => {
        const all = m.counts.reduce((a, b) => a + b[1], 0), empty = all - m.counts.reduce((a, b) => a + b[0], 0), time = `${m.done ? 'done in ' : ''}${m.t.toFixed(1)} s · `;
        return { label: i ? 'Work graph' : indirect ? 'Passes sized by the GPU' : 'Passes sized for the worst case', good: !!i,
          verdict: time + (i ? `at most ${m.peak} records waiting` : indirect ? `${min(m.pass, P.depth)} stops between passes` : `${empty} of ${all} launches empty`),
          caption: i ? 'a finished shader feeds the next one directly' : indirect ? 'no empty launches, but each pass still waits for the one before' : 'space and launches reserved for branches that never grew' };
      }), (c, w, top, base, i) => {
        const m = S.machines[i];
        house(c, w); ivy(c, m);
        c.fillStyle = '#2b3a2a'; c.fillRect(0, WALL.base - 3, w, 5); S.plants.forEach((x) => U.circle(c, x, WALL.base, 7, '#3a2a22'));
        c.fillStyle = C.bg; c.fillRect(0, WALL.base + 2, w, base - WALL.base);
        const y0 = 241, tx = 14, tw = w - 28, ty = 306, rh = 8, T = (t) => tx + (t / span) * tw;
        if (i) {
          const node = (x, label, kind, color) => { const n = m.slots.filter((s) => s && s.kind === kind).length; U.shape(c, x, y0 + 4, 68, 36, U.mix(C.bg, color, n ? 0.28 : 0.1), color); U.text(c, label, x + 34, y0 + 19, C.ink, 11, 'center'); U.text(c, `${n} running`, x + 34, y0 + 33, color, 11, 'center'); };
          node(44, 'Grow', 'grow', C.good); node(238, 'Leaves', 'leaf', C.yellow);
          c.strokeStyle = C.good; c.lineWidth = 2; c.beginPath(); c.arc(35, y0 + 22, 13, 0.9, TAU - 0.9); c.stroke(); U.arrow(c, 36, y0 + 9, 44, y0 + 13, C.good, 2);
          U.arrow(c, 116, y0 + 22, 234, y0 + 22, C.line, 2);
          m.queue.slice(0, 48).forEach((q, k) => { c.fillStyle = PAINT[q.kind]; c.fillRect(123 + (k % 12) * 8.5, y0 + 1 + floor(k / 12) * 9 + (k >= 24 ? 9 : 0), 6, 6); });
          U.text(c, 'records waiting', 175, y0 + 58, C.mute, 11, 'center');
        } else {
          let x = tx;
          for (let d = 0; d < P.depth; d++) {
            const worst = S.plants.length * 2 ** d, got = m.counts[d], n = indirect ? (got ? got[1] : 0) : worst, cols = Math.ceil(max(1, n) / 7);
            for (let k = 0; k < n; k++) { const used = got && k < got[0]; c.fillStyle = used ? C.good : DULL; c.globalAlpha = used ? 1 : 0.6; c.fillRect(x + floor(k / 7) * 6, y0 + (k % 7) * 6, 5, 5); }
            c.globalAlpha = 1;
            if (m.pass === d && !m.done) { c.fillStyle = C.ink; c.fillRect(x, y0 + 43, cols * 6 - 1, 2); }
            x += cols * 6 + 9;
          }
          U.text(c, indirect ? 'one group per pass, counted by the GPU' : 'branch slots reserved for each pass', tx, y0 + 58, C.mute, 11);
        }
        c.fillStyle = C.bg2; c.fillRect(tx, ty, tw, rh * SLOTS);
        const mark = ([k, a, b, kind]) => { c.fillStyle = PAINT[kind]; if (k < 0) c.fillRect(T(a), ty, max(1.5, T(b) - T(a)), rh * SLOTS); else c.fillRect(T(a), ty + k * rh, max(1, T(b) - T(a) - 0.7), rh - 1); };
        m.log.forEach(mark); m.slots.forEach((s, k) => { if (s) mark([k, s.start, m.t, s.kind]); });
        if (!m.done) { c.fillStyle = C.ink; c.fillRect(T(m.t), ty - 2, 1, rh * SLOTS + 4); }
        if (i) U.text(c, '8 thread slots over time', tx, ty + 78, C.mute, 11); else row(c, [['grow', PAINT.grow], ['leaves', PAINT.leaf], ['empty', DULL], ['stop', PAINT.stop]], tx, ty + 78);
      });
    },
  });
})();
