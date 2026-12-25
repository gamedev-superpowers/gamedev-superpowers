// Explosions, fire and smoke: a gas station at dusk, and a robot who does not look back.
//
// Everything here is a function of one number, the seconds since the blast. So time can stop, run backwards or
// be dragged, and every layer (flash, light, fireball, shock wave, debris, smoke, embers) can be taken out.
// The cloud is about 150 puffs, painted into a 3D texture each frame and marched through with light and shadow.
// The set and its light come from Blender (media/demo-art/gas_station.py). The fireball's light on the set is baked
// at three heights, so the page only has to blend them.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const VIEW = 360, STRIP = 140, H = VIEW + STRIP;
  const LEAD = 1.6, TAIL = 8.4, LOOP = LEAD + TAIL;        // seconds before and after the blast
  const HERE = document.currentScript?.src || location.href;
  const at = (name) => new URL(`../assets/explosion/${name}`, HERE).href;
  const MAPS = ['paint', 'before', 'after', 'blast'];
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

  // ---- the layers and when each one plays ----
  const LAYERS = [
    { k: 'flash', name: 'Flash', color: C.ink },
    { k: 'light', name: 'Light on the world', color: C.yellow },
    { k: 'fire', name: 'Fireball', color: C.accent },
    { k: 'shock', name: 'Shock wave', color: C.info },
    { k: 'debris', name: 'Debris', color: C.blue },
    { k: 'smoke', name: 'Smoke', color: C.violet },
    { k: 'embers', name: 'Embers', color: C.pink },
  ];
  const flicker = (t) => 0.8 + 0.2 * U.noise1(t * 9, 3) + 0.12 * U.noise1(t * 23, 5);
  function level(k, t, P) {
    if (t < 0) return 0;
    if (P.together) return Math.max(0, 1 - t / 1.1);
    const pool = 0.15 * (1 - smooth(4.4, 6.8, t)) * smooth(0.1, 0.5, t);
    switch (k) {
      case 'flash': return Math.exp(-((t / 0.034) ** 1.5));
      case 'light': return Math.max(Math.exp(-((t / 0.07) ** 1.5)), 0.62 * (1 - smooth(0.35, 1.9, t)), pool * 0.8) * (t > 0.3 ? flicker(t) : 1);
      case 'fire': return Math.max(smooth(-0.01, 0.05, t) * (1 - smooth(0.35, 1.7, t)), pool);
      case 'shock': return 1 - smooth(0.05, 0.55, t);
      case 'debris': return 1 - smooth(1.2, 3.4, t);
      case 'smoke': return smooth(0.08, 0.9, t) * (1 - smooth(P.stay * 0.45, P.stay, t));
      default: return smooth(0, 0.2, t) * (1 - smooth(1.6, 5.2, t));
    }
  }
  const levels = (t, P) => Object.fromEntries(LAYERS.map(({ k }) => [k, P[k] ? level(k, t, P) : 0]));
  const shockAt = (t) => 46 * (1 - Math.exp(-t * 1.05));   // metres. Far slower than sound, or nobody would see it

  // ---- the cloud: puffs that are thrown out, slow down, rise and roll ----
  const BURST = 100, POOL = 56, PUFFS = BURST + POOL, RATE = 30, FIELDS = 6;
  const cloud = (() => {
    const rng = U.rng(21), puffs = [];
    for (let i = 0; i < BURST; i++) {
      const up = 1 - ((i + 0.5) / BURST) * 1.06, a = i * 2.39996 + rng() * 0.5, flat = Math.sqrt(Math.max(0, 1 - up * up));
      const dir = [Math.cos(a) * flat, up, Math.sin(a) * flat], lobe = 0.72 + 0.62 * U.vnoise(dir[0] * 1.6 + 5, dir[2] * 1.6 + dir[1] * 2 + 9, 4), inner = i % 3 === 0 ? 0.5 : 1;
      const speed = 33 * lobe * inner;
      puffs.push({ born: 0, p: dir.map((v, n) => v * 0.5 + (n === 1 ? 0.7 : 0)), v: [dir[0] * speed * 1.08, dir[1] * speed * 0.95 + 1.5, dir[2] * speed * 1.08], size: 0.8 + rng() * 0.55, cool: (inner < 1 ? 1.35 : 0.72) * (0.5 + rng()), thick: 1 });
    }
    for (let i = 0; i < POOL; i++) {
      const born = 0.12 + (i / POOL) * 6.4;
      puffs.push({ born, p: [(rng() - 0.5) * 2.6, 0.25, (rng() - 0.5) * 1.2], v: [0, 2.4 + rng(), 0], size: 0.48 + rng() * 0.25, cool: 0.55 + rng() * 0.35, thick: 0.8 * (1 - smooth(3.8, 5.9, born)), pool: true });
    }
    const frames = Math.ceil(TAIL * RATE) + 2, data = new Float32Array(frames * PUFFS * FIELDS), middle = new Float32Array(frames * 4), sub = 4, dt = 1 / RATE / sub;
    for (let f = 0; f < frames; f++) {
      const t = f / RATE;
      let my = 0, mx = 0, spread = 0;
      for (let i = 0; i < BURST; i++) { my += puffs[i].p[1] / BURST; mx += puffs[i].p[0] / BURST; }
      for (let i = 0; i < BURST; i++) spread += Math.hypot(puffs[i].p[0] - mx, puffs[i].p[1] - my, puffs[i].p[2]) / BURST;
      middle.set([mx, my, 0, Math.max(0.4, spread)], f * 4);
      puffs.forEach((q, i) => {
        const age = t - q.born, o = (f * PUFFS + i) * FIELDS;
        if (age < 0) { data.set([...q.p, 0.01, 0, 0], o); return; }
        const grown = q.pool ? q.size + 0.62 * age * Math.exp(-age * 0.16) : q.size * (0.55 + 0.85 * (1 - Math.exp(-age * 8))) + 0.27 * age;
        data.set([...q.p, grown, Math.exp(-((age / q.cool) ** 1.25)), q.thick * Math.min(1, age * 40 + 0.4) * ((q.size * 1.4) / Math.max(q.size * 1.4, grown)) ** (q.pool ? 0.9 : 1.15)], o);
      });
      for (let s = 0; s < sub; s++) {
        const now = t + s * dt, ring = 2.5 + 0.3 * now, spin = 15 * smooth(0.12, 0.6, now) * Math.exp(-now * 0.42);
        puffs.forEach((q, i) => {
          const age = now - q.born; if (age < 0) return;
          const drag = q.pool ? 1.5 : lerp(8, 1.45, smooth(0.10, 0.5, now)), heat = Math.exp(-((age / q.cool) ** 1.25));
          const x = q.p[0] - mx, z = q.p[2], out = Math.hypot(x, z) + 1e-4, dy = q.p[1] - my, dr = out - ring, pull = spin / (dr * dr + dy * dy + 1.6);
          const push = clamp(dy * pull, -4, 4), climb = clamp(-dr * pull, -3.2, 4), wave = now * 0.8 + i * 1.7;
          const wind = 0.25 + 0.085 * q.p[1];
          const want = [wind + (x / out) * push + 0.45 * Math.sin(wave + q.p[1]), climb + (heat * 6.4 + 1.25 * Math.exp(-age * 0.10)) / 1.5, (z / out) * push + 0.45 * Math.cos(wave * 1.2 + q.p[1] * 0.8) - 0.12];
          const gentle = smooth(0.05, 0.35, age);
          for (let n = 0; n < 3; n++) { q.v[n] += (want[n] * gentle - q.v[n]) * Math.min(1, drag * dt); q.p[n] += q.v[n] * dt; }
          if (q.p[1] < 0.35) { q.p[1] = 0.35; q.v[1] = Math.abs(q.v[1]) * 0.3; }
        });
      }
    }
    return { frames, data, middle };
  })();
  const puffsNow = new Float32Array(PUFFS * 8);
  // Fills puffsNow with x, y, z, radius, heat, density, seed, age for this moment. Returns the box they fill.
  function gather(t, P, now, whole) {
    const f = clamp(t * RATE, 0, cloud.frames - 1.001), a = Math.floor(f), u = f - a, low = [1e3, 1e3, 1e3], high = [-1e3, -1e3, -1e3];
    for (let i = 0; i < PUFFS; i++) {
      const o = (a * PUFFS + i) * FIELDS, n = o + PUFFS * FIELDS, v = (k) => lerp(cloud.data[o + k], cloud.data[n + k], u);
      let heat = v(4), thick = v(5);
      if (P.together) { heat = i < BURST ? now.fire : 0; thick *= i < BURST ? Math.max(now.fire, now.smoke) : 0; }
      else {
        const lasts = P.stay * (0.86 + 0.28 * U.hash(i, 3)), smoke = P.smoke ? 1 - smooth(lasts * 0.4, lasts, t) : 0;
        const burns = P.fire ? smooth(0.06, 0.5, heat) : 0;
        thick *= Math.max(smoke, burns); heat = P.fire ? heat : 0;
      }
      if (t < 0 || whole === false) thick = 0;
      puffsNow.set([v(0), v(1), v(2), v(3), heat, thick, U.hash(i, 7) * 17, t], i * 8);
      if (thick > 0.01) for (let k = 0; k < 3; k++) { low[k] = Math.min(low[k], v(k) - v(3) * 1.15); high[k] = Math.max(high[k], v(k) + v(3) * 1.15); }
    }
    const m = (k) => lerp(cloud.middle[a * 4 + k], cloud.middle[a * 4 + 4 + k], u);
    return { low, high, full: high[0] > low[0], middle: [m(0), m(1), m(2), m(3)] };
  }
  // How much of the view behind the blast is left, seen from where the player stands: 1 is clear, 0 is a wall.
  const EYE = [1.7, 1.3, 17.8], BEHIND = [-0.4, 2.0, -9];
  function clearView(t, P) {
    const now = levels(t, P); if (!gather(t, P, now).full) return 1;
    const d = BEHIND.map((v, k) => v - EYE[k]), long = Math.hypot(...d), dir = d.map((v) => v / long);
    let depth = 0;
    for (let i = 0; i < PUFFS; i++) {
      const o = i * 8, w = [0, 1, 2].map((k) => puffsNow[o + k] - EYE[k]), s = w[0] * dir[0] + w[1] * dir[1] + w[2] * dir[2], near = w[0] ** 2 + w[1] ** 2 + w[2] ** 2 - s * s, r = puffsNow[o + 3] * 0.8;
      if (near < r * r) depth += 2 * Math.sqrt(r * r - near) * puffsNow[o + 5] * 0.5;
    }
    return Math.exp(-depth);
  }

  // ---- debris: boxes that are thrown, spin, bounce and come to rest. Worked out once, then played back ----
  const FPS = 60, FLIGHT = 6;
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qrot = (q, v) => { const [x, y, z, w] = q, a = y * v[2] - z * v[1], b = z * v[0] - x * v[2], c = x * v[1] - y * v[0]; return [v[0] + 2 * (w * a + y * c - z * b), v[1] + 2 * (w * b + z * a - x * c), v[2] + 2 * (w * c + x * b - y * a)]; };
  const walk = (t) => 9.5 + 0.66 * t;                       // how far the robot has come
  const ROBOT_X = -1.55;
  function throwPiece({ from, half, v, spin, size = 1 }) {
    const h = half.map((x) => x * size), p = [...from], q = [0, 0, 0, 1], w = [...spin], vel = [...v], out = new Float32Array(FLIGHT * FPS * 7), sub = 3, dt = 1 / FPS / sub;
    const inertia = (h[0] ** 2 + h[1] ** 2 + h[2] ** 2) * 0.27;
    let turn = q, still = 0, nearest = 9;
    for (let f = 0; f < FLIGHT * FPS; f++) {
      out.set([...p, ...turn], f * 7);
      nearest = Math.min(nearest, Math.hypot(p[0] - ROBOT_X, Math.max(0, p[1] - 1), p[2] - walk(f / FPS)) - Math.max(...h) * 0.8, Math.hypot(p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]) - 4.5);
      for (let s = 0; s < sub && still < 24; s++) {
        vel[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) { p[k] += vel[k] * dt; vel[k] *= 1 - 0.10 * dt; w[k] *= 1 - 0.25 * dt; }
        const l = Math.hypot(...w); if (l > 1e-5) { const a = Math.sin((l * dt) / 2) / l; turn = qmul([w[0] * a, w[1] * a, w[2] * a, Math.cos((l * dt) / 2)], turn); }
        // the store stops what flies into it
        if (p[0] > 4.2 && p[0] < 13 && p[2] < -3 && p[2] > -9 && p[1] < 3.4) { if (p[0] - 4.2 < -3 - p[2]) { p[0] = 4.2; vel[0] = -Math.abs(vel[0]) * 0.3; } else { p[2] = -3; vel[2] = Math.abs(vel[2]) * 0.3; } }
        let deep = 0, hits = 0;
        for (let c = 0; c < 8; c++) {
          const r = qrot(turn, [c & 1 ? h[0] : -h[0], c & 2 ? h[1] : -h[1], c & 4 ? h[2] : -h[2]]), y = p[1] + r[1];
          if (y >= 0) continue;
          hits++; deep = Math.max(deep, -y);
          const at = [vel[0] + w[1] * r[2] - w[2] * r[1], vel[1] + w[2] * r[0] - w[0] * r[2], vel[2] + w[0] * r[1] - w[1] * r[0]];
          if (at[1] > 0) continue;
          const bounce = at[1] < -1.2 ? 0.28 : 0, j = (-(1 + bounce) * at[1]) / (1 + (r[0] ** 2 + r[2] ** 2) / inertia), slide = Math.hypot(at[0], at[2]) + 1e-5, grip = Math.min(0.55 * j, slide / (1 + (r[1] ** 2 + 0.5 * (r[0] ** 2 + r[2] ** 2)) / inertia));
          const push = [(-at[0] / slide) * grip, j, (-at[2] / slide) * grip];
          for (let k = 0; k < 3; k++) vel[k] += push[k];
          w[0] += (r[1] * push[2] - r[2] * push[1]) / inertia; w[1] += (r[2] * push[0] - r[0] * push[2]) / inertia; w[2] += (r[0] * push[1] - r[1] * push[0]) / inertia;
        }
        p[1] += deep * 0.7;
        if (hits) for (let k = 0; k < 3; k++) w[k] *= 1 - 3 * dt;
        still = hits > 1 && Math.hypot(...vel) + Math.hypot(...w) * 0.3 < 0.35 ? still + 1 : 0;
      }
    }
    return { path: out, nearest };
  }
  async function scatter(info, pause) {
    const rng = U.rng(77), list = [], add = (part, index, options, size = 1, tone = 1) => list.push({ part, index, size, tone, from: options.from, trail: options.trail, path: throwPiece({ half: info.half[part], size, ...options }).path });
    const spot = (part, i = 0) => info.places[part][i].slice(0, 3);
    // The big pieces are aimed by hand: they carry the shape of the blast.
    add('pickup', 0, { from: spot('pickup'), v: [1.9, 10.6, 1.5], spin: [0.4, 0.5, -3.5], trail: 1 });
    add('roofL', 0, { from: spot('roofL'), v: [-5.4, 11.8, -1.2], spin: [0.7, 0.5, 2.7], trail: 1 });
    add('roofR', 0, { from: spot('roofR'), v: [4.4, 14.6, -3.6], spin: [-2.4, 0.6, -1.7], trail: 1 });
    add('pump', 0, { from: spot('pump', 0), v: [-6.6, 8.6, 2.0], spin: [2.2, 1.0, 5.2], trail: 1 });
    add('pump', 1, { from: spot('pump', 1), v: [1.6, 15.5, -1.0], spin: [-4.4, 0.6, 2.4], trail: 1 });
    add('post', 0, { from: spot('post', 0), v: [-8.2, 5.0, -2.6], spin: [1.6, 0.4, 3.2] });
    add('post', 1, { from: spot('post', 1), v: [7.4, 6.6, 1.6], spin: [2.1, 0.4, -4.0] });
    [[-6.2, 11.6, -4.8], [-3.0, 14.2, -3.0], [-9.4, 7.6, 1.2]].forEach((v, i) => add('barrel', i, { from: spot('barrel', i), v, spin: [4 - i * 3, 1, 5 - i], trail: 1 }));
    // The small ones are drawn by chance, and drawn again when they would hit the robot.
    const loose = async (part, count, slow, fast, small, large) => {
      for (let i = 0; i < count; i++) for (let attempt = 0; attempt < 9; attempt++) {
        if (!attempt && i % 4 === 0) await pause();
        const a = rng() * Math.PI * 2, up = 0.35 + rng() * 0.62, speed = lerp(slow, fast, rng() ** 1.5), flat = Math.sqrt(1 - up * up), size = lerp(small, large, rng() ** 2);
        const from = [Math.cos(a) * 0.9 + (rng() - 0.5) * 2, 0.7 + rng() * 2.4, Math.sin(a) * 0.8], spin = [0, 0, 0].map(() => (rng() - 0.5) * 22);
        const made = throwPiece({ half: info.half[part], size, from, v: [Math.cos(a) * flat * speed, up * speed, Math.sin(a) * flat * speed], spin });
        if (made.nearest < 0.9 && attempt < 8) continue;
        list.push({ part, index: -1, size, tone: 0.55 + rng() * 0.6, from, path: made.path, trail: part === 'chunk' && i < 6 ? 1 : 0 }); break;
      }
    };
    await loose('wheel', 3, 9, 15, 1, 1); await loose('plate', 22, 8, 21, 0.18, 0.75); await loose('beam', 12, 8, 19, 0.6, 1.3); await loose('chunk', 40, 8, 24, 0.12, 0.42);
    // One wheel gets away and rolls past the robot.
    const roll = new Float32Array(FLIGHT * FPS * 7), r = info.half.wheel[0];
    for (let f = 0, x = 1.0, y = 1.2, z = 2.2, vy = 6.4, spun = 0; f < FLIGHT * FPS; f++) {
      const t = f / FPS, speed = 5.2 * Math.exp(-t * 0.36), lean = 0.10 * Math.sin(t * 5) + smooth(4.2, 5.6, t) * 0.3;
      roll.set([x, y, z, ...qmul(qmul([0, 0, Math.sin(lean / 2), Math.cos(lean / 2)], [0, Math.sin(Math.PI / 4 - 0.04), 0, Math.cos(Math.PI / 4 - 0.04)]), [0, 0, Math.sin(-spun / 2), Math.cos(-spun / 2)])], f * 7);
      x -= (-0.24 * speed / 5.2) / FPS; z += speed / FPS; spun += speed / r / FPS; vy -= 9.8 / FPS; y += vy / FPS; if (y < r) { y = r; vy = vy < -0.8 ? -vy * 0.45 : 0; }
    }
    list.push({ part: 'wheel', index: -1, size: 1, tone: 1, from: [1, 1.2, 2.2], path: roll });
    return list;
  }
  const pose = (piece, t, out) => {
    const f = clamp(t * FPS, 0, FLIGHT * FPS - 1.001), a = Math.floor(f) * 7, u = f % 1, d = piece.path;
    let sign = 0; for (let k = 3; k < 7; k++) sign += d[a + k] * d[a + 7 + k];
    for (let k = 0; k < 7; k++) out[k] = d[a + k] + (d[a + 7 + k] * (k > 2 && sign < 0 ? -1 : 1) - d[a + k]) * u;
    const l = Math.hypot(out[3], out[4], out[5], out[6]); for (let k = 3; k < 7; k++) out[k] /= l;
    return out;
  };

  // ---- matrices, column by column ----
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const turn = (axis, a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array(axis === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : axis === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const chain = (...all) => all.reduce(mul);
  const place = ([x, y, z, a, b, c, w], s, from) => {
    const m = new Float32Array([(1 - 2 * (b * b + c * c)) * s, 2 * (a * b + c * w) * s, 2 * (a * c - b * w) * s, 0, 2 * (a * b - c * w) * s, (1 - 2 * (a * a + c * c)) * s, 2 * (b * c + a * w) * s, 0, 2 * (a * c + b * w) * s, 2 * (b * c - a * w) * s, (1 - 2 * (a * a + b * b)) * s, 0, x, y, z, 1]);
    return from ? mul(m, move(-from[0], -from[1], -from[2])) : m;
  };
  const NONE = move(0, 0, 0);

  // The robot's walk. The hips sit as high as the straighter leg needs, so a foot is always on the ground.
  function robotParts(t, pushed) {
    const stride = 0.70, phase = ((walk(t) - walk(-LEAD)) / stride) * Math.PI * 2, parts = [];
    const legs = [0, Math.PI].map((o) => { const a = phase + o, thigh = -0.52 * Math.sin(a) - 0.06, knee = 0.12 + 0.75 * Math.max(0, Math.cos(a + 0.35)) ** 2; return { thigh, knee, foot: 0.19 * Math.cos(thigh) + 0.225 * Math.cos(thigh + knee) }; });
    const hip = Math.max(legs[0].foot, legs[1].foot), sway = 0.030 * Math.sin(phase), jolt = pushed;
    const root = chain(move(ROBOT_X + sway, hip, walk(t)), turn('y', 0.05 * Math.sin(phase)), turn('x', 0.03 + jolt * 0.20), turn('z', 0.045 * Math.sin(phase)));
    legs.forEach((leg, i) => {
      const thigh = chain(root, move(i ? 0.115 : -0.115, 0, 0), turn('x', leg.thigh)); parts.push(['robot_thigh', thigh]);
      parts.push(['robot_shin', chain(thigh, move(0, -0.19, 0), turn('x', leg.knee))]);
    });
    parts.push(['robot_body', root]);
    const head = chain(root, move(0, 0.51, 0), turn('y', -0.05 * Math.sin(phase)), turn('x', -0.05 - jolt * 0.16 + 0.025 * Math.cos(phase * 2)), turn('z', -0.05 * Math.sin(phase)));
    parts.push(['robot_head', head], ['robot_shades', chain(head, move(0, 0.335, 0.295))]);
    parts.push(['robot_antenna', chain(head, move(0.17, 0.5, -0.05), turn('x', 0.10 * Math.sin(phase * 2) + jolt * 1.1), turn('z', -0.12))]);
    // One arm swings, the other brings the coffee up for a sip now and then.
    const sip = smooth(2.5, 3.0, t) * (1 - smooth(3.9, 4.5, t));
    const left = chain(root, move(0.255, 0.38, 0), turn('z', 0.16), turn('x', 0.55 * Math.sin(phase) * (1 - 0.2 * jolt))); parts.push(['robot_upper', left], ['robot_lower', chain(left, move(0, -0.21, 0), turn('x', -0.35 - 0.2 * Math.sin(phase)))]);
    const right = chain(root, move(-0.255, 0.38, 0), turn('z', -0.20 + 0.1 * sip), turn('x', lerp(-0.30, -0.95, sip) + 0.05 * Math.sin(phase))), fore = chain(right, move(0, -0.21, 0), turn('x', lerp(-1.25, -1.55, sip)), turn('z', 0.25 * sip));
    parts.push(['robot_upper', right], ['robot_lower', fore], ['robot_cup', chain(fore, move(0, -0.22, 0.055), turn('x', lerp(1.55, 1.85, sip) - 0.05 * Math.sin(phase)))]);
    return parts;
  }

  // ---- shaders ----
  const NOISE = `
    float ease(float x) { return x * x * (3.0 - 2.0 * x); }
    float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;
  const CAMERA = `
    uniform vec3 uCam, uRight, uUp, uBack; uniform vec2 uTan; uniform float uTime;
    const float NEAR = 0.1, FAR = 700.0;
    vec3 rayAt(vec2 uv) { vec2 n = uv * 2.0 - 1.0; return normalize(uRight * n.x * uTan.x + uUp * n.y * uTan.y - uBack); }
    float reach(float depth, vec3 ray) { return NEAR * FAR / (FAR - depth * (FAR - NEAR)) / dot(ray, -uBack); }`;
  const SKY = `
    vec3 skyAt(vec3 d) {
      float up = max(d.y, 0.0), glow = clamp(d.x * -0.42 + d.z * -0.9, 0.0, 1.0), k = exp(-up * 3.2);
      return vec3(0.010, 0.026, 0.085) * (1.0 - k) + vec3(0.034, 0.050, 0.125) * k + vec3(1.05, 0.33, 0.070) * exp(-up * 7.0) * (0.07 + 0.93 * pow(glow, 3.0));
    }
    vec3 hazeAt(vec3 d) { return skyAt(vec3(d.x, 0.02, d.z)) * vec3(0.26, 0.28, 0.42); }`;
  const LIGHT = `
    uniform vec3 uFirePos, uFireColor; uniform float uFire, uPower, uGain;
    vec3 fireOn(vec3 at, vec3 n, float wrap) { vec3 l = uFirePos - at; float d2 = dot(l, l); return uFireColor * uFire * 36.0 / (d2 + 5.0) * max(0.0, (dot(n, l) / sqrt(d2 + 0.01) + wrap) / (1.0 + wrap)); }`;
  const FULLSCREEN = `layout(location=0) in vec2 aCorner; out vec2 vUv; void main() { vUv = aCorner; gl_Position = vec4(aCorner * 2.0 - 1.0, 0.0, 1.0); }`;

  // One slice of the tiling noise: billows in x, soft noise in y, fine billows in z.
  const NOISE_SLICE = `in vec2 vUv; out vec4 result; uniform float uZ;
    vec3 h3(vec3 p, float n) { p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float cells(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i; float best = 1.0;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 g = vec3(x, y, z), d = g + h3(i + g, n) - f; best = min(best, dot(d, d)); }
      return 1.0 - sqrt(best); }
    float soft(vec3 p, float n) { p *= n; vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
      #define G(a, b, c) h3(i + vec3(a, b, c), n).x
      return mix(mix(mix(G(0, 0, 0), G(1, 0, 0), f.x), mix(G(0, 1, 0), G(1, 1, 0), f.x), f.y), mix(mix(G(0, 0, 1), G(1, 0, 1), f.x), mix(G(0, 1, 1), G(1, 1, 1), f.x), f.y), f.z); }
    void main() { vec3 p = vec3(vUv, uZ);
      result = vec4(cells(p, 4.0) * 0.55 + cells(p + 0.3, 8.0) * 0.30 + cells(p + 0.7, 16.0) * 0.15,
        soft(p, 4.0) * 0.5 + soft(p, 8.0) * 0.27 + soft(p, 16.0) * 0.15 + soft(p, 32.0) * 0.08,
        cells(p, 10.0) * 0.6 + cells(p + 0.4, 20.0) * 0.4, soft(p + 0.5, 6.0)); }`;

  const BOX = `const vec3 LOW = vec3(-10.5, -0.4, -10.0), SIZE = vec3(22.0, 17.6, 20.0);`;
  // A puff, cut by one slice of the volume. Its outline is bent by noise that turns with it.
  const PUFF_VERTEX = `${BOX}
    layout(location=0) in vec2 aCorner; layout(location=1) in vec4 aPuff; layout(location=2) in vec4 aKind; uniform float uZ;
    out vec3 vAt; flat out vec4 vKind; flat out float vSize;
    void main() { float r = aPuff.w * 1.3, dz = LOW.z + uZ * SIZE.z - aPuff.z; vec2 p = (aCorner * 2.0 - 1.0) * r;
      vAt = vec3(p, dz) / aPuff.w; vKind = aKind; vSize = aPuff.w;
      gl_Position = abs(dz) > r || aKind.y < 0.01 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4((aPuff.xy + p - LOW.xy) / SIZE.xy * 2.0 - 1.0, 0.0, 1.0); }`;
  const PUFF_FRAGMENT = `uniform sampler3D uNoise; in vec3 vAt; flat in vec4 vKind; flat in float vSize; out vec4 result;
    void main() { float a = vKind.z * 1.7 + vKind.w * 0.25, c = cos(a), s = sin(a); vec3 q = vec3(vAt.x * c - vAt.y * s, vAt.x * s + vAt.y * c, vAt.z);
      vec4 n = textureLod(uNoise, q * 0.24 * (0.7 + vSize * 0.3) + vKind.z * 0.37 + vec3(0.0, -vKind.w * 0.03, 0.0), 0.0);
      float d = 1.0 - length(vAt) + (n.x - 0.42) * 1.15; float m = smoothstep(0.02, 0.34, d) * vKind.y;
      result = vec4(m, m * vKind.x * (0.55 + 0.75 * smoothstep(0.1, 0.8, d)), 0.0, 0.0); }`;

  // Light that reaches each part of the cloud: from the sky above, from the last sun behind, and from the fire within.
  const SHADE_SLICE = `${BOX} in vec2 vUv; out vec4 result; uniform float uZ; uniform sampler3D uCloud;
    float path(vec3 p, vec3 d, float far) { float sum = 0.0; for (int i = 0; i < 7; i++) { float s = (float(i) + 0.6) / 7.0; vec3 q = (p + d * far * s * s - LOW) / SIZE; sum += textureLod(uCloud, q, 1.0).r * (2.0 * s) * step(0.0, q.y) * step(q.y, 1.0); } return sum * far / 7.0; }
    void main() { vec3 q = vec3(vUv, uZ), p = LOW + q * SIZE;
      float sky = exp(-path(p, vec3(0.0, 1.0, 0.0), 6.0) * 0.42) * 0.6 + exp(-path(p, normalize(vec3(0.5, 0.6, 0.62)), 6.0) * 0.42) * 0.4;
      float sun = exp(-path(p, normalize(vec3(-0.42, 0.22, -0.9)), 7.0) * 0.55);
      float glow = textureLod(uCloud, q, 2.0).g * 0.35 + textureLod(uCloud, q, 3.0).g * 0.45 + textureLod(uCloud, q, 4.0).g * 0.6;
      result = vec4(sky, sun, min(1.0, glow * 0.5), 1.0); }`;

  const MARCH = `${BOX} ${CAMERA} ${NOISE}
    in vec2 vUv; out vec4 result; uniform sampler3D uCloud, uShade, uNoise; uniform sampler2D uDepth;
    uniform vec3 uLow, uHigh, uFireColor; uniform vec4 uMiddle; uniform float uHot, uAmbient, uSteps, uCarve, uDense, uPale;
    vec3 burn(float h) { return vec3(0.55, 0.075, 0.008) * smoothstep(0.10, 0.36, h) + vec3(1.75, 0.50, 0.045) * smoothstep(0.30, 0.62, h) + vec3(2.3, 1.50, 0.28) * smoothstep(0.58, 1.05, h) + vec3(4.0, 4.6, 3.6) * smoothstep(1.0, 2.0, h); }
    void main() {
      vec3 ray = rayAt(vUv), inv = 1.0 / ray, a = (uLow - uCam) * inv, b = (uHigh - uCam) * inv, lo = min(a, b), hi = max(a, b);
      float from = max(max(lo.x, max(lo.y, lo.z)), 0.0), to = min(min(hi.x, min(hi.y, hi.z)), reach(textureLod(uDepth, vUv, 0.0).r, ray));
      if (to <= from) discard;
      float dt = max((to - from) / uSteps, 0.09), clear = 1.0; vec3 sum = vec3(0.0);
      float s = from + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float forward = 0.45 + 0.9 * pow(max(0.0, dot(ray, normalize(vec3(-0.42, 0.22, -0.9)))), 4.0);
      for (int i = 0; i < 80; i++) {
        if (s > to || clear < 0.015) break;
        vec3 p = uCam + ray * s, q = (p - LOW) / SIZE; vec4 v = textureLod(uCloud, q, 0.0);
        if (v.r > 0.02) {
          vec3 m = (p - uMiddle.xyz) / (0.55 + uMiddle.w * 0.45);
          vec4 n = textureLod(uNoise, m * 0.21 + vec3(0.0, -uTime * 0.018, 0.0), 0.0), fine = textureLod(uNoise, m * 0.60 + (n.yxw - 0.5) * 0.14, 0.0);
          float bumps = n.z * 0.50 + fine.x * 0.50, carve = (1.0 - bumps) * uCarve, base = 1.0 - exp(-v.r * 0.95), d = clamp((base - carve) / (1.0 - carve), 0.0, 1.0);
          if (d > 0.0) {
            float dens = d * uDense, heat = v.g / v.r, warm = smoothstep(0.03, 0.4, heat);
            float h = heat * (0.70 + 0.45 * d) + ((bumps - 0.52) * 1.6 + (n.x - 0.5) * 0.55) * warm;
            vec3 shade = textureLod(uShade, q, 0.0).rgb;      // big shapes from the shade volume, small ones from which way the cloud thins out
            float top = clamp(0.5 + (v.r - textureLod(uCloud, q + vec3(0.0, 0.5, 0.0) / SIZE, 0.0).r) * 0.55 + (bumps - 0.5) * 0.9, 0.0, 1.0), rim = clamp(0.35 + (v.r - textureLod(uCloud, q + vec3(-0.21, 0.11, -0.45) / SIZE, 0.0).r) * 0.7 + (bumps - 0.5) * 0.7, 0.0, 1.0);
            vec3 lit = mix(vec3(0.060, 0.052, 0.050), vec3(0.150, 0.140, 0.145), uPale) * (vec3(0.40, 0.55, 1.0) * shade.r * (0.15 + 1.25 * top * top) * 0.62 + vec3(1.0, 0.36, 0.15) * shade.g * forward * rim * 5.0) * uAmbient + vec3(0.34, 0.120, 0.035) * uFireColor * shade.b * shade.b * (1.3 - top) * uHot * 3.6;
            vec3 glow = burn(max(0.0, h) * uHot) * smoothstep(0.02, 0.16, heat);
            float keep = exp(-dens * dt); sum += clear * (1.0 - keep) * (lit + glow); clear *= keep;
          }
          s += dt;
        } else s += dt * 1.6;
      }
      result = vec4(sum, 1.0 - clear);
    }`;

  const SCENE_VERTEX = `layout(location=0) in vec4 aPos; layout(location=1) in vec4 aNormal; layout(location=2) in vec4 aColor; layout(location=3) in vec2 aUv;
    uniform mat4 uView, uModel; out vec3 vWorld, vNormal, vLocal; out vec4 vColor; out vec2 vUv;
    void main() { vLocal = aPos.xyz / 32767.0 * (aPos.w > 0.5 ? 512.0 : 32.0); vec4 w = uModel * vec4(vLocal, 1.0); vWorld = w.xyz; vNormal = mat3(uModel) * aNormal.xyz; vColor = vec4(aColor.rgb * aColor.rgb, aColor.a * 4.0); vUv = aUv; gl_Position = uView * w; }`;
  const SCENE = `${CAMERA} ${SKY} ${LIGHT} ${NOISE}
    in vec3 vWorld, vNormal, vLocal; in vec4 vColor; in vec2 vUv; out vec4 result;
    uniform sampler2D uPaint, uBefore, uAfter, uBlast, uShadow; uniform sampler3D uNoise;
    uniform vec4 uHeights, uShadowBox; uniform vec2 uFeet; uniform float uKind, uScorch, uTone, uAmbient; uniform vec3 uScale;
    vec3 square(vec3 c) { return c * c; }
    void main() {
      vec3 n = normalize(vNormal), c = vColor.rgb; vec2 map = vec2(vUv.x, 1.0 - vUv.y);
      if (uKind > 3.5) {          // the mountains
        float far = length(vWorld - uCam); vec3 d = (vWorld - uCam) / far;
        c = c * (vec3(0.05, 0.055, 0.13) + vec3(0.40, 0.13, 0.07) * max(0.0, dot(n, normalize(vec3(-0.42, 0.1, -0.9)))));
        result = vec4(mix(c * 0.8, skyAt(vec3(d.x, 0.03, d.z)) * vec3(0.30, 0.33, 0.56), 1.0 - exp(-far * 0.0032)) * uAmbient, 1.0); return;
      }
      vec3 light, sheen = vec3(0.0);
      if (uKind > 2.5) {          // things that move
        float up = n.y * 0.5 + 0.5; light = (mix(vec3(0.055, 0.045, 0.060), vec3(0.105, 0.115, 0.215), up) + vec3(0.34, 0.12, 0.07) * max(0.0, dot(n, normalize(vec3(-0.42, 0.15, -0.9))))) * uAmbient;
        vec3 lamp = vec3(-0.2, 3.4, 0.0) - vWorld; light += uPower * vec3(0.80, 0.95, 1.0) * 5.0 * max(0.0, dot(n, normalize(lamp)) + 0.25) / (dot(lamp, lamp) + 6.0);
        light += fireOn(vWorld, n, 0.18) * 1.5;
        if (uTone < 0.99) c = mix(c, vec3(0.018, 0.015, 0.014), smoothstep(0.35, 0.62, texture(uNoise, vLocal * 0.23).y + (0.75 - uTone) * 0.45)) * uTone;
        light += uFireColor * uFire * 0.95 * pow(1.0 - max(0.0, dot(n, normalize(uCam - vWorld))), 2.4) * max(0.0, dot(normalize(uFirePos - vWorld), normalize(vWorld - uCam)));
      } else {
        vec3 before = square(textureLod(uBefore, map, 0.0).rgb) * uScale.x, after = square(textureLod(uAfter, map, 0.0).rgb) * uScale.y;
        vec3 fire = vec3(textureLod(uBlast, vec2(map.x, map.y / 3.0), 0.0).r, textureLod(uBlast, vec2(map.x, (map.y + 1.0) / 3.0), 0.0).r, textureLod(uBlast, vec2(map.x, (map.y + 2.0) / 3.0), 0.0).r); fire = square(fire) * uScale.z;
        float blast = pow(dot(fire, uHeights.xyz), 0.80) * 1.15;
        light = mix(after, before, uPower) * uAmbient;
        if (uKind < 0.5) {        // the ground
          c = square(textureLod(uPaint, vec2(vUv.x * 2.0, map.y), 0.0).rgb);
          float grit = texture(uNoise, vWorld * vec3(0.9, 0.9, 0.9)).y; c *= 0.82 + 0.36 * grit;
          vec2 s = (vWorld.xz - uShadowBox.xy) / uShadowBox.zw * 0.5 + 0.5, px = vec2(1.0 / 512.0); float dark = 0.0;
          for (int k = 0; k < 9; k++) dark += textureLod(uShadow, s + vec2(k % 3 - 1, k / 3 - 1) * px * 1.4, 0.0).r / 9.0;
          vec2 e = abs(s - 0.5); blast *= 1.0 - dark * 0.92 * step(max(e.x, e.y), 0.495); vec2 under = vWorld.xz - uFeet; light *= 1.0 - 0.72 * exp(-dot(under, under) * 11.0);
          float r = length(vWorld.xz * vec2(0.86, 1.0)) + (texture(uNoise, vWorld * 0.11).y - 0.5) * 5.0 + (grit - 0.5) * 1.6, burnt = uScorch * (1.0 - smoothstep(1.6, 6.2, r)); c *= 1.0 - 0.90 * burnt;
          vec3 ray = normalize(vWorld - uCam), mirror = reflect(ray, normalize(n + (vec3(grit, 0.5, texture(uNoise, vWorld * 0.9 + 0.5).y) - 0.5) * vec3(0.16, 0.0, 0.16))), l = uFirePos - vWorld; float along = dot(l, mirror), off = length(l - mirror * along);
          sheen = uFireColor * uFire * exp(-off * off / (5.0 + 0.10 * along * along)) * step(0.0, along) * (0.03 + 0.42 * pow(1.0 - max(0.0, -ray.y), 5.0)) * (1.0 - dark * 0.9) * (1.0 - burnt) * smoothstep(0.02, 0.10, dot(c, vec3(0.33)) + 0.03) * 0.42;
        }
        light += uFireColor * uFire * blast;
      }
      vec3 glow = vColor.rgb * vColor.a * uPower * (uKind < 0.5 ? 0.0 : 1.0); if (uKind > 2.5) glow = vColor.rgb * vColor.a * (uTone > 0.99 ? 1.0 : 0.0);
      vec3 air = vWorld - uCam; float far = length(air);
      result = vec4(mix(c * light + sheen + glow, hazeAt(air / far) * uAmbient, 1.0 - exp(-far * 0.0045)), 1.0);
    }`;
  const SHADOW_VERTEX = `layout(location=0) in vec4 aPos; uniform mat4 uModel; uniform vec4 uShadowBox; uniform vec3 uFirePos;
    void main() { vec3 w = (uModel * vec4(aPos.xyz / 32767.0 * 32.0, 1.0)).xyz; float k = uFirePos.y / max(0.12, uFirePos.y - max(w.y, 0.0)); gl_Position = vec4((uFirePos.xz + (w.xz - uFirePos.xz) * k - uShadowBox.xy) / uShadowBox.zw, 0.0, 1.0); }`;
  const SHADOW = `out vec4 result; void main() { result = vec4(1.0); }`;

  // The sky, and the desert beyond the yard.
  const BACKDROP = `${CAMERA} ${SKY} ${LIGHT} ${NOISE}
    in vec2 vUv; out vec4 result; uniform sampler3D uNoise; uniform float uAmbient;
    void main() { vec3 d = rayAt(vUv);
      if (d.y < -0.0005) { float s = -uCam.y / d.y; vec3 p = uCam + d * s;
        float n = textureLod(uNoise, vec3(p.x * 0.05, p.z * 0.05, 0.3), s * 0.02).y; vec3 sand = mix(vec3(0.485, 0.243, 0.113), vec3(0.381, 0.191, 0.089), n);
        vec3 c = sand * (vec3(0.023, 0.033, 0.092) * uAmbient + fireOn(p, vec3(0.0, 1.0, 0.0), 0.0));
        result = vec4(mix(c, hazeAt(d) * uAmbient, 1.0 - exp(-s * 0.0045)), 1.0); return; }
      vec3 c = skyAt(d); vec2 lane = d.xz / (d.y + 0.16);
      float wisps = smoothstep(0.46, 0.80, textureLod(uNoise, vec3(lane.x * 0.05 + 0.2, lane.y * 0.22, 0.4), 0.0).y * 0.75 + 0.35 * textureLod(uNoise, vec3(lane * vec2(0.16, 0.5), 0.8), 0.0).y);
      float glow = clamp(d.x * -0.42 + d.z * -0.9, 0.0, 1.0); c = mix(c, vec3(0.60, 0.17, 0.13) * (0.10 + 0.9 * glow * glow) + c * 0.5, wisps * 0.6 * smoothstep(0.0, 0.10, d.y) * exp(-d.y * 2.2));
      vec3 cell = d * 170.0; vec3 id = floor(cell); float star = hash1(id.xy + id.z * 17.3); vec3 f = fract(cell) - 0.5;
      c += step(0.9965, star) * smoothstep(0.30, 0.0, length(f)) * smoothstep(0.10, 0.45, d.y) * (0.35 + 0.65 * hash1(id.yz)) * vec3(0.8, 0.9, 1.0) * (1.0 - wisps * 0.8);
      result = vec4(c * uAmbient, 1.0); }`;

  // Dust and trails: soft round pictures that always face the camera.
  const SOFT_VERTEX = `${CAMERA} layout(location=0) in vec2 aCorner; layout(location=1) in vec4 aPuff; layout(location=2) in vec4 aKind; uniform mat4 uView;
    out vec2 vAt; out vec3 vWorld; flat out vec4 vKind; flat out float vSize;
    void main() { vec2 p = aCorner * 2.0 - 1.0; vAt = p; vKind = aKind; vSize = aPuff.w; vWorld = aPuff.xyz + (uRight * p.x + uUp * p.y) * aPuff.w; gl_Position = aKind.x < 0.004 ? vec4(2.0, 2.0, 0.0, 1.0) : uView * vec4(vWorld, 1.0); }`;
  const SOFT_FRAGMENT = `${CAMERA} ${LIGHT} in vec2 vAt; in vec3 vWorld; flat in vec4 vKind; flat in float vSize; out vec4 result;
    uniform sampler3D uNoise; uniform sampler2D uDepth; uniform vec2 uOut; uniform float uAmbient;
    void main() { float r = length(vAt); if (r > 1.0) discard;
      vec4 n = textureLod(uNoise, vec3(vAt * 0.34 + vKind.y * 7.0, vKind.y * 3.0 + uTime * 0.05), 0.0); float body = (1.0 - r) + (n.x - 0.5) * 1.15;
      vec3 ray = normalize(vWorld - uCam); float room = reach(texelFetch(uDepth, ivec2(gl_FragCoord.xy / uOut * vec2(textureSize(uDepth, 0))), 0).r, ray) - length(vWorld - uCam);
      float a = smoothstep(0.05, 0.75, body) * vKind.x * smoothstep(0.0, 0.25 + vSize * 0.35, room) * smoothstep(0.6, 2.2, length(vWorld - uCam)); if (a < 0.003) discard;
      vec3 normal = normalize(uRight * (vAt.x + (n.y - 0.5) * 1.4) + uUp * (vAt.y + (n.w - 0.5) * 1.4) + uBack * sqrt(max(0.0, 1.0 - r * r)) * 0.8);
      vec3 toFire = normalize(uFirePos - vWorld); float through = pow(max(0.0, dot(ray, toFire)), 5.0) * 0.55;
      vec3 c = mix(vec3(0.30, 0.20, 0.13), vec3(0.055, 0.050, 0.050), vKind.z);
      vec3 light = mix(vec3(0.07, 0.06, 0.09), vec3(0.13, 0.14, 0.26), normal.y * 0.5 + 0.5) * uAmbient * 1.3 + min(vec3(7.0), fireOn(vWorld, normal, 0.6) + uFireColor * uFire * through * 36.0 / (dot(uFirePos - vWorld, uFirePos - vWorld) + 8.0));
      result = vec4((c * light + vKind.w * vec3(4.5, 1.2, 0.15) * smoothstep(0.45, 1.0, body)) * a, a); }`;

  // Sparks and embers: streaks as long as they travel in one shutter time.
  const EMBER_VERTEX = `${CAMERA} layout(location=0) in vec2 aCorner; layout(location=1) in vec4 aSeed; uniform mat4 uView; uniform float uAge, uShutter, uLevel, uTogether; uniform vec2 uOut;
    out vec3 vGlow; out vec2 vAt;
    vec3 way(vec4 s) { float a = s.x * 6.2832, y = s.y * 1.05 - 0.05; return vec3(cos(a) * sqrt(max(0.0, 1.0 - y * y)), y, sin(a) * sqrt(max(0.0, 1.0 - y * y))); }
    vec3 spark(vec4 s, float t) { float k = 1.9 + s.w * 1.5; vec3 v = way(s) * (16.0 + 34.0 * s.z * s.z); vec3 p = vec3(0.0, 1.2, 0.0) + v * (1.0 - exp(-k * t)) / k; p.y -= 9.8 / k * (t - (1.0 - exp(-k * t)) / k); return p; }
    vec3 ember(vec4 s, float t, float born) { vec3 d = way(fract(s.yzwx * 17.13 + s.wxyz * 5.77)); float a = t - born; vec3 p = vec3(0.0, 1.4 + born * 1.9, 0.0) + d * vec3(3.4, 2.2, 3.0) * sqrt(s.z) + d * vec3(4.6, 2.4, 4.6) * (1.0 - exp(-1.2 * a)) * s.w * s.w;
      p.y += (1.0 + 2.6 * s.z) * a * exp(-a * 0.22); p.x += 0.5 * a + 0.10 * a * a; p += (0.30 + 0.55 * a) * vec3(sin(a * 1.9 + p.y * 0.9 + s.x * 40.0), 0.7 * sin(a * 2.6 + p.x * 0.8 + s.y * 30.0), cos(a * 2.2 + p.y * 0.7 + s.z * 50.0)) * (0.4 + s.y); return p; }
    void main() { bool fast = aSeed.w < 0.36; vec4 s = vec4(aSeed.xyz, fract(aSeed.w * 71.31)); float born = fast ? 0.0 : s.x * s.x * 2.4 * (1.0 - uTogether), last = fast ? 0.35 + 1.1 * s.w * s.w : 1.6 + 3.2 * s.y, age = uAge - born; vAt = aCorner * 2.0 - 1.0; vGlow = vec3(0.0);
      if (age <= 0.0 || age > last || uLevel <= 0.0) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
      float back = max(uAge - uShutter, born); vec3 now = fast ? spark(s, uAge) : ember(s, uAge, born), was = fast ? spark(s, back) : ember(s, back, born);
      vec4 a = uView * vec4(now, 1.0), b = uView * vec4(was, 1.0); if (a.w < 0.3 || b.w < 0.3 || now.y < 0.02) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
      vec2 pa = a.xy / a.w * uOut, pb = b.xy / b.w * uOut, d = pa - pb; float len = length(d); d = len > 0.01 ? d / len : vec2(1.0, 0.0); float size = fast ? 0.020 : 0.011 + 0.022 * s.y * s.y, real = size / a.w / uTan.y * uOut.y, wide = clamp(real, 1.1, max(1.2, uOut.y * 0.0019));
      vec2 p = mix(pb, pa, aCorner.x) + d * (aCorner.x * 2.0 - 1.0) * wide + vec2(-d.y, d.x) * vAt.y * wide; gl_Position = vec4(p / uOut * a.w, a.z, a.w);
      float left = 1.0 - age / last, beat = fast ? 1.0 : 0.55 + 0.45 * sin(age * (9.0 + 14.0 * s.z) + s.x * 60.0);
      vGlow = mix(vec3(2.2, 0.30, 0.03), vec3(6.0, 2.2, 0.42), fast ? left : left * left * 0.7) * (fast ? 2.6 : 0.5 + 2.6 * s.w * s.w) * beat * smoothstep(0.0, 0.35, left) * min(1.0, real / wide * 1.6 + 0.25) * uLevel / (1.0 + len / (wide * 7.0)); }`;
  const EMBER_FRAGMENT = `in vec3 vGlow; in vec2 vAt; out vec4 result; void main() { float tail = 0.5 + 0.5 * vAt.x; result = vec4(vGlow * (1.0 - vAt.y * vAt.y) * (0.12 + 1.3 * tail * tail), 0.0); }`;

  // Puts the half-size cloud over the full-size scene without a halo around what stands in front of it.
  const JOIN = `${CAMERA} in vec2 vUv; out vec4 result; uniform sampler2D uScene, uDepth, uSmoke;
    void main() { ivec2 full = textureSize(uDepth, 0), half_ = textureSize(uSmoke, 0); vec3 ray = rayAt(vUv); float here = reach(texelFetch(uDepth, ivec2(gl_FragCoord.xy), 0).r, ray);
      vec2 p = vUv * vec2(half_) - 0.5; ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i); vec4 sum = vec4(0.0); float all = 0.0;
      for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k & 1, k >> 1), q = clamp(i + o, ivec2(0), half_ - 1); vec2 uv = (vec2(q) + 0.5) / vec2(half_); float there = reach(textureLod(uDepth, uv, 0.0).r, ray);
        float w = (o.x == 1 ? f.x : 1.0 - f.x) * (o.y == 1 ? f.y : 1.0 - f.y) / (0.02 + abs(there - here) / here) + 1e-5; sum += texelFetch(uSmoke, q, 0) * w; all += w; }
      sum /= all; result = vec4(texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).rgb * (1.0 - sum.a) + sum.rgb, 1.0); }`;

  const SHRINK = `in vec2 vUv; out vec4 result; uniform sampler2D uImage; uniform vec2 uPx; uniform float uFirst;
    void main() { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 s = textureLod(uImage, vUv + vec2(x, y) * uPx, 0.0).rgb; c += s / (1.0 + uFirst * max(s.r, max(s.g, s.b)) * 0.12) * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); }
      c /= 16.0; if (uFirst > 0.5) c *= smoothstep(0.7, 2.6, max(c.r, max(c.g, c.b))); result = vec4(c, 1.0); }`;
  const GROW = `in vec2 vUv; out vec4 result; uniform sampler2D uImage; uniform vec2 uPx; uniform float uAmount;
    void main() { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(uImage, vUv + vec2(x, y) * uPx, 0.0).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0); result = vec4(c / 16.0 * uAmount, 1.0); }`;

  const FINISH = `${CAMERA} ${NOISE}
    in vec2 vUv; out vec4 result; uniform sampler2D uImage, uBloom, uDepth; uniform vec4 uShock; uniform vec3 uBurst; uniform float uFlash, uExposure, uSeed, uFade; uniform vec2 uOut;
    vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main() { vec2 uv = vUv; vec3 ray = rayAt(uv), to = vec3(0.0, 0.8, 0.0) - uCam; float haze = 0.0; vec2 away = normalize((uv - uBurst.xy) * vec2(uTan.x / uTan.y, 1.0) + 1e-5);
      if (uShock.y > 0.0) {       // the shock wave bends what is behind it, most where it is seen edge on
        float along = dot(to, ray), off = length(to - ray * along), edge = (off - uShock.x) / uShock.z, sees = smoothstep(-2.0, 2.0, reach(textureLod(uDepth, uv, 0.0).r, ray) - along + uShock.x * 0.7);
        float band = exp(-edge * edge) * step(0.0, ray.y * 200.0 + uCam.y * 40.0) * uShock.y * sees; uv -= away * band * (edge > 0.0 ? 0.016 : 0.030); haze = band; }
      vec3 c = vec3(textureLod(uImage, uv + away * haze * 0.004, 0.0).r, textureLod(uImage, uv, 0.0).g, textureLod(uImage, uv - away * haze * 0.004, 0.0).b);
      c += haze * vec3(0.16, 0.18, 0.22) + textureLod(uBloom, uv, 0.0).rgb * 0.16;
      float d = length((vUv - uBurst.xy) * vec2(uTan.x / uTan.y, 1.0)); c += uFlash * vec3(1.0, 0.93, 0.80) * (5.0 * exp(-d * 2.6) + 0.55);
      c = film(c * uExposure * uFade); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 1.08);
      vec2 v = vUv - 0.5; c *= 1.0 - 0.75 * dot(v, v); c = pow(c, vec3(1.0 / 2.2)); c += (hash1(gl_FragCoord.xy + uSeed * 61.0) - 0.5) * (0.018 + 0.02 * (1.0 - l)); result = vec4(c, 1.0); }`;

  // ---- the machine that draws it, shared by every copy of the demo on a page ----
  let studio = null;
  function open() {
    if (studio) return studio;
    const gl = document.createElement('canvas').getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    studio = { ready: false, failed: !gl || (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) };
    if (studio.failed) return studio;
    const load = async (name) => { const image = new Image(); image.crossOrigin = 'anonymous'; image.src = at(`${name}.webp`); await image.decode(); return image; };
    const loading = Promise.all([fetch(at('set.json')).then((r) => r.json()), fetch(at('set.bin')).then((r) => r.arrayBuffer()), ...MAPS.map(load)])
      .then(async ([info, mesh, ...images]) => Object.assign(studio, await build(gl, info, mesh, images), { ready: true }))
      .catch((error) => { studio.failed = true; console.error('explosions-fire-and-smoke', error); });
    window.Demo.art.wait('explosions', loading);
    return studio;
  }

  // Pauses after each heavy part, so that the page stays free while it gets ready.
  async function build(gl, info, mesh, images) {
    const pause = () => new Promise((next) => setTimeout(next));
    const T2 = gl.TEXTURE_2D, T3 = gl.TEXTURE_3D;
    const texture = (kind, low, high, wrap, setup) => {
      const x = gl.createTexture(); gl.bindTexture(kind, x); setup();
      gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, low); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, high);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(kind, side, wrap);
      return x;
    };
    const frame = (attach) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); attach(); return f; };
    const target = (width, height, format = gl.RGBA16F, filter = gl.LINEAR) => {
      const image = texture(T2, filter, filter, gl.CLAMP_TO_EDGE, () => gl.texStorage2D(T2, 1, format, width, height));
      return { image, width, height, frame: frame(() => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2, image, 0)) };
    };
    const volume = (w, h, d, format, mips, wrap) => {
      const image = texture(T3, mips > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR, gl.LINEAR, wrap, () => gl.texStorage3D(T3, mips, format, w, h, d));
      return { image, width: w, height: h, depth: d, mips, layers: Array.from({ length: d }, (_, z) => frame(() => gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, image, 0, z))) };
    };

    function program(vertex, fragment) {
      const id = gl.createProgram();
      for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;\n' + source); gl.compileShader(s);
        gl.attachShader(id, s);
      }
      gl.linkProgram(id);
      return id;
    }
    function setter(id) {
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(id), ...gl.getAttachedShaders(id).map((s) => gl.getShaderInfoLog(s))].join('\n'));
      const slots = {}, units = {};
      for (let k = 0; k < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); k++) {
        const { name, type } = gl.getActiveUniform(id, k);
        slots[name] = gl.getUniformLocation(id, name);
        if (type === gl.SAMPLER_2D || type === gl.SAMPLER_3D) units[name] = [Object.keys(units).length, type === gl.SAMPLER_3D ? T3 : T2];
      }
      // A number, a list of 2 to 4 numbers, a matrix or a texture, by the name it has in the shader.
      return (values) => {
        gl.useProgram(id);
        for (const name in values) {
          const value = values[name], slot = slots[name];
          if (!slot) continue;
          if (units[name]) { gl.activeTexture(gl.TEXTURE0 + units[name][0]); gl.bindTexture(units[name][1], value); gl.uniform1i(slot, units[name][0]); }
          else if (typeof value === 'number') gl.uniform1f(slot, value);
          else if (value.length === 16) gl.uniformMatrix4fv(slot, false, value);
          else gl[`uniform${value.length}f`](slot, ...value);
        }
      };
    }
    // All of them compile at the same time. Asking for a result too early would make the page wait for the driver.
    const programs = Object.entries({
      noise: [FULLSCREEN, NOISE_SLICE], puff: [PUFF_VERTEX, PUFF_FRAGMENT], shade: [FULLSCREEN, SHADE_SLICE], march: [FULLSCREEN, MARCH], scene: [SCENE_VERTEX, SCENE], shadow: [SHADOW_VERTEX, SHADOW],
      backdrop: [FULLSCREEN, BACKDROP], soft: [SOFT_VERTEX, SOFT_FRAGMENT], ember: [EMBER_VERTEX, EMBER_FRAGMENT], join: [FULLSCREEN, JOIN], shrink: [FULLSCREEN, SHRINK], grow: [FULLSCREEN, GROW], finish: [FULLSCREEN, FINISH],
    }).map(([name, pair]) => [name, program(...pair)]), run = {};
    const status = gl.getExtension('KHR_parallel_shader_compile')?.COMPLETION_STATUS_KHR;
    await window.Demo.art.quiet(gl);
    if (status) await window.Demo.art.until(() => programs.every(([, id]) => gl.getProgramParameter(id, status)));
    for (const [name, id] of programs) { run[name] = setter(id); await window.Demo.art.quiet(gl); }

    // shapes
    const buffer = (data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
    const corners = buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    const quads = (data, floats) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const b = floats && buffer(data, gl.DYNAMIC_DRAW);
      for (let k = 0; k * 4 < (floats || 0); k++) { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, floats * 4, k * 16); gl.vertexAttribDivisor(k + 1, 1); }
      return { vao, buffer: b };
    };
    const sheet = quads(), DUST = 84, TRAIL = 34, TRAILS = 10;
    const soft = new Float32Array((DUST + TRAILS * TRAIL) * 8), puffQuads = quads(puffsNow, 8), softQuads = quads(soft, 8);
    const rng = U.rng(5), EMBERS = 1700, emberQuads = quads(Float32Array.from({ length: EMBERS * 4 }, rng), 4);
    const solid = gl.createVertexArray(); gl.bindVertexArray(solid);
    const bytes = info.vertices * 20; gl.bindBuffer(gl.ARRAY_BUFFER, buffer(new Uint8Array(mesh, 0, bytes)));
    for (const [slot, size, type, unit, offset] of [[0, 4, gl.SHORT, false, 0], [1, 4, gl.BYTE, true, 8], [2, 4, gl.UNSIGNED_BYTE, true, 12], [3, 2, gl.UNSIGNED_SHORT, true, 16]]) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, type, unit, 20, offset); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(mesh, bytes), gl.STATIC_DRAW);
    gl.bindVertexArray(null);

    // pictures. They hold numbers, not colours: no colour management on the way in.
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const map = {};
    for (const [i, name] of MAPS.entries()) { map[name] = texture(T2, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE, () => gl.texImage2D(T2, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, images[i])); await pause(); }

    const full = () => { gl.bindVertexArray(sheet.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const into = (to, w = to.width, h = to.height) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.frame : null); gl.viewport(0, 0, w, h); };
    const slices = (v, each) => { gl.viewport(0, 0, v.width, v.height); for (let z = 0; z < v.depth; z++) { gl.bindFramebuffer(gl.FRAMEBUFFER, v.layers[z]); each((z + 0.5) / v.depth); } };
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const noise = volume(64, 64, 64, gl.RGBA8, 7, gl.REPEAT);
    slices(noise, (z) => { run.noise({ uZ: z }); full(); }); gl.bindTexture(T3, noise.image); gl.generateMipmap(T3);

    const small = Math.min(screen.width, screen.height) < 500;       // a phone
    const cloudBox = small ? volume(72, 60, 64, gl.RGBA16F, 6, gl.CLAMP_TO_EDGE) : volume(112, 90, 102, gl.RGBA16F, 6, gl.CLAMP_TO_EDGE), shade = volume(40, 34, 36, gl.RGBA8, 1, gl.CLAMP_TO_EDGE), shadow = target(512, 512, gl.R8);
    await pause();
    const pieces = await scatter(info, pause), trails = pieces.filter((p) => p.trail).slice(0, TRAILS), spot = new Float32Array(7);

    // Targets that depend on the size of the canvas.
    const GRADES = [{ scale: 0.5, steps: 60, wide: 1440 }, { scale: 0.42, steps: 48, wide: 1200 }, { scale: 0.36, steps: 40, wide: 1000 }, { scale: 0.32, steps: 32, wide: 800 }];
    const speed = { grade: small ? 2 : 0, slow: 0, last: 0, fence: null };
    let stage = null;
    function resize(w, h) {
      const { scale } = GRADES[speed.grade], key = `${w}x${h}@${scale}`; if (stage?.key === key) return stage;
      if (stage) for (const x of stage.all) { gl.deleteTexture(x.image); gl.deleteFramebuffer(x.frame); }
      stage?.buffers.forEach((b) => gl.deleteRenderbuffer(b));
      const depth = texture(T2, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE, () => gl.texStorage2D(T2, 1, gl.DEPTH_COMPONENT24, w, h)), scene = target(w, h), joined = target(w, h), sw = Math.round(w * scale), sh = Math.round(h * scale);
      gl.bindFramebuffer(gl.FRAMEBUFFER, scene.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T2, depth, 0);
      const sparks = { width: w, height: h, frame: frame(() => { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2, joined.image, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T2, depth, 0); }) };
      const most = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.[0] || 0, samples = Math.min(4, most), buffers = [];
      const store = (format, point) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, point, gl.RENDERBUFFER, b); buffers.push(b); };
      const rough = samples > 1 ? { width: w, height: h, frame: frame(() => { store(gl.RGBA16F, gl.COLOR_ATTACHMENT0); store(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); }) } : null;
      const bloom = []; for (let k = 1, a = w >> 1, b = h >> 1; k <= 6 && b > 6; k++, a >>= 1, b >>= 1) bloom.push(target(a, b));
      const smoke = target(sw, sh);
      return (stage = { key, w, h, depth, scene, joined, sparks, rough, smoke, bloom, buffers, all: [scene, joined, smoke, ...bloom, { image: depth, frame: rough?.frame }, { image: null, frame: sparks.frame }] });
    }

    const part = (range) => gl.drawElements(gl.TRIANGLES, range[1], gl.UNSIGNED_SHORT, range[0] * 2);
    const layered = () => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };

    // Dust that runs along the ground behind the shock wave, and smoke behind the big pieces. Returns how many are behind the blast.
    function fillSoft(t, now, P, cam) {
      const list = [];
      if (now.shock > 0 || (P.shock && t >= 0 && t < 3.2 && !P.together)) for (let i = 0; i < DUST; i++) {
        const a = (i / DUST) * Math.PI * 2 + U.hash(i, 1) * 0.12, r = (11.5 + 4.5 * U.hash(i, 2)) * (1 - Math.exp(-3.1 * t)) + 0.6, size = 0.35 + 1.5 * (1 - Math.exp(-2.2 * t)) * (0.7 + 0.6 * U.hash(i, 3)) + 0.22 * t;
        const x = Math.cos(a) * r, z = Math.sin(a) * r, near = smooth(7, 16, Math.hypot(x - cam[0], z - cam[2])); if (x > 4 && x < 13.4 && z < -2.6 && r > 6) continue;
        list.push([x, size * 0.42 + 0.10 * t, z, size, (P.together ? now.shock : smooth(0, 0.06, t) * (1 - smooth(0.35, 2.2, t))) * 0.46 * lerp(0.12, 1, near), U.hash(i, 5), 0, 0]);
      }
      if (P.debris && P.smoke && t > 0 && !P.together) for (const piece of trails) for (let k = 0; k < TRAIL; k++) {
        const born = (Math.floor(t * 38) - k) / 38; if (born < 0.02 || born > 1.4) continue;
        pose(piece, born, spot); const age = t - born, i = Math.round(born * 38), size = 0.20 + 0.75 * age;
        list.push([spot[0] + 0.3 * age, spot[1] + 0.35 * age, spot[2], size, 0.42 * smooth(0, 0.05, age) * (1 - smooth(0.25, 0.85, age)), U.hash(i, 9), 1, P.fire ? Math.max(0, 1 - age * 9) * (1 - smooth(0.4, 1.0, born)) : 0]);
      }
      const far = (q) => (q[0] - cam[0]) ** 2 + (q[1] - cam[1]) ** 2 + (q[2] - cam[2]) ** 2, middle = cam[0] ** 2 + (cam[1] - 3) ** 2 + cam[2] ** 2;
      list.sort((a, b) => far(b) - far(a)); list.forEach((q, i) => soft.set(q, i * 8));
      return { count: list.length, behind: list.filter((q) => far(q) > middle).length };
    }

    function draw(ctx, { t, P, cam, seed, fade }) {
      pace();
      const d = ctx.getTransform().a || 1, w = Math.min(GRADES[speed.grade].wide, Math.round(U.W * d)), h = Math.round((w * VIEW) / U.W), s = resize(w, h), now = levels(t, P), after = t >= 0;
      if (gl.canvas.width !== w || gl.canvas.height !== h) { gl.canvas.width = w; gl.canvas.height = h; }
      const box = gather(t, P, now, P.fire || P.smoke), burst = P.together ? 1 : Math.exp(-t * 1.6), high = clamp(P.together ? 2.4 : lerp(1.1, box.middle[1], burst), 2.6, 9);
      const fire = [box.middle[0] * burst, high, 0], power = after ? (P.debris || P.fire ? (t < 0.5 ? Math.max(0, U.noise1(t * 40, 2)) * (1 - t * 2) * 0.5 : 0) : 1) : 1;
      const mid = smooth(1.6, 5, high), top = smooth(5, 10, high), strength = now.light * 8.5, color = [1, lerp(0.46, 0.80, now.flash), lerp(0.15, 0.55, now.flash)];
      const steady = { uCam: cam.eye, uRight: cam.right, uUp: cam.up, uBack: cam.back, uTan: cam.tan, uView: cam.view, uTime: Math.max(t, 0), uNoise: noise.image, uFirePos: fire, uFireColor: color, uFire: strength, uPower: power, uAmbient: 1.25, uOut: [w, h] };

      // the cloud and the light in it
      const cloudy = box.full && after;
      if (cloudy) {
        gl.bindBuffer(gl.ARRAY_BUFFER, puffQuads.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffsNow);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0); run.puff({ uNoise: noise.image });
        slices(cloudBox, (z) => { gl.clear(gl.COLOR_BUFFER_BIT); run.puff({ uZ: z }); gl.bindVertexArray(puffQuads.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, PUFFS); });
        gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(T3, cloudBox.image); gl.generateMipmap(T3);
        slices(shade, (z) => { run.shade({ uZ: z, uCloud: cloudBox.image }); full(); });
      }

      // where everything is
      const pushed = P.shock && after ? ((x) => (x > 0 ? Math.exp(-x * 5) * smooth(0, 0.05, x) : 0))(t - (walk(0) - 0.8) / 46 - 0.06) : 0;
      const robot = robotParts(t, pushed).map(([name, m]) => ({ range: info.parts[name], model: m, tone: 1 }));
      const loose = [];
      if (after && P.debris) for (const piece of pieces) {
        if (P.together && t > 1.1) break;
        const m = place(pose(piece, t, spot), piece.size * (P.together ? now.debris ** 0.3 : 1), piece.index < 0 ? null : piece.from);
        loose.push({ range: piece.index < 0 ? info.parts[piece.part] : info.parts.placed[piece.part][piece.index], model: m, tone: piece.index < 0 ? 0.5 * piece.tone : lerp(1, 0.42, smooth(0, 0.35, t)) });
      }

      // shadows that the fire throws on the ground
      const shadowBox = [-1, 6, 15, 15];
      into(shadow); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (strength > 0.01) { gl.bindVertexArray(solid); run.shadow({ uShadowBox: shadowBox, uFirePos: fire }); for (const x of [...robot, ...loose.filter((_, i) => i < 10)]) { run.shadow({ uModel: x.model }); part(x.range); } }

      // the world
      into(s.rough || s.scene); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false); run.backdrop(steady); full(); gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(solid);
      run.scene({ ...steady, uPaint: map.paint, uBefore: map.before, uAfter: map.after, uBlast: map.blast, uShadow: shadow.image, uShadowBox: shadowBox, uScale: [info.scale.before, info.scale.after, info.scale.blast], uHeights: [1 - mid, mid * (1 - top), top, 0], uScorch: after && P.fire ? smooth(0, 0.08, t) : 0, uModel: NONE, uTone: 1, uFeet: [ROBOT_X, walk(t) - 0.03] });
      for (const [kind, name] of [[0, 'ground'], [1, 'set'], [4, 'far']]) { run.scene({ uKind: kind }); part(info.parts[name]); }
      if (!after || (!P.debris && !P.fire)) { run.scene({ uKind: 2 }); for (const list of Object.values(info.parts.placed)) list.forEach(part); }
      run.scene({ uKind: 3 }); for (const x of [...robot, ...loose]) { run.scene({ uModel: x.model, uTone: x.tone }); part(x.range); }
      gl.disable(gl.DEPTH_TEST);
      if (s.rough) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.rough.frame); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.scene.frame);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      }

      // smoke and dust, at a lower resolution
      const dust = fillSoft(t, now, P, cam.eye), smokeSize = { uDepth: s.depth, uOut: [s.smoke.width, s.smoke.height] };
      if (dust.count) { gl.bindBuffer(gl.ARRAY_BUFFER, softQuads.buffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, soft.subarray(0, dust.count * 8)); }
      into(s.smoke); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); layered();
      const puffsOf = (from, count) => { if (!count) return; run.soft({ ...steady, ...smokeSize }); gl.bindVertexArray(softQuads.vao); gl.bindBuffer(gl.ARRAY_BUFFER, softQuads.buffer); for (const k of [0, 1]) gl.vertexAttribPointer(k + 1, 4, gl.FLOAT, false, 32, from * 32 + k * 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); };
      puffsOf(0, dust.behind);
      if (cloudy) { run.march({ ...steady, ...smokeSize, uCloud: cloudBox.image, uShade: shade.image, uLow: box.low, uHigh: box.high, uMiddle: box.middle, uHot: P.fire ? 1 + 1.3 * Math.exp(-t * 14) * (P.together ? 0 : 1) : 0, uSteps: GRADES[speed.grade].steps, uCarve: lerp(0.62, 0.86, smooth(0.05, 0.5, t)), uDense: lerp(7, 2.6, smooth(0.6, 4.5, t)), uPale: smooth(0.8, 5, t) }); full(); }
      puffsOf(dust.behind, dust.count - dust.behind);
      gl.disable(gl.BLEND);

      into(s.joined); run.join({ ...steady, uScene: s.scene.image, uDepth: s.depth, uSmoke: s.smoke.image }); full();
      if (now.embers > 0) { into(s.sparks); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); run.ember({ ...steady, uAge: t, uShutter: 0.022, uLevel: P.together ? now.embers : 1, uTogether: P.together ? 1 : 0 }); gl.bindVertexArray(emberQuads.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, EMBERS); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); }

      // glow around what is bright
      s.bloom.forEach((to, k) => { const from = k ? s.bloom[k - 1] : s.joined; into(to); run.shrink({ uImage: from.image, uPx: [1 / from.width, 1 / from.height], uFirst: k ? 0 : 1 }); full(); });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let k = s.bloom.length - 1; k > 0; k--) { const from = s.bloom[k], to = s.bloom[k - 1]; into(to); run.grow({ uImage: from.image, uPx: [1 / from.width, 1 / from.height], uAmount: 0.85 }); full(); }
      gl.disable(gl.BLEND);

      const v = cam.view, y = 0.8, cw = v[7] * y + v[15], burstAt = [((v[4] * y + v[12]) / cw) * 0.5 + 0.5, ((v[5] * y + v[13]) / cw) * 0.5 + 0.5, 0], wave = shockAt(Math.max(0, t));
      into(null, w, h); run.finish({ ...steady, uImage: s.joined.image, uBloom: s.bloom[0].image, uDepth: s.depth, uShock: [wave, now.shock, 0.35 + wave * 0.055, 0], uBurst: burstAt, uFlash: now.flash * (calm ? 0.25 : 1) * (P.together ? 0.35 : 1), uExposure: 1.28 - 0.22 * smooth(0, 0.6, now.light), uSeed: seed, uFade: fade }); full();
      ctx.drawImage(gl.canvas, 0, 0, U.W, VIEW);
    }
    // When the graphics card has not finished the last frame by the time the next one starts, the picture gets coarser.
    function pace() {
      const time = performance.now(), took = time - speed.last, behind = speed.fence && gl.getSyncParameter(speed.fence, gl.SYNC_STATUS) !== gl.SIGNALED;
      speed.last = time; if (speed.fence) gl.deleteSync(speed.fence);
      speed.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      speed.slow = lerp(speed.slow, behind && took > 19 && took < 200 ? 1 : 0, 0.05);
      if (speed.slow > 0.7 && speed.grade < GRADES.length - 1) { speed.grade++; speed.slow = 0; }
    }
    return { draw };
  }

  // ---- the camera ----
  const TAN = Math.tan((40 / 2) * Math.PI / 180), AIM = [0.35, 3.05, 0];
  function camera(yaw, pitch, t, P, zoom = 1) {
    const reach = Math.hypot(EYE[0] - AIM[0], EYE[2] - AIM[2]) * zoom, base = Math.atan2(EYE[0] - AIM[0], EYE[2] - AIM[2]), a = base + yaw, rise = Math.atan2(EYE[1] - AIM[1], reach) + pitch, side = 0.26 * smooth(0, 0.9, Math.abs(yaw)), look = [lerp(AIM[0], ROBOT_X, side), AIM[1] + 1.1 * smooth(0.8, 4, t), lerp(AIM[2], walk(t), side)];
    let eye = [look[0] + Math.sin(a) * Math.cos(rise) * reach, Math.max(0.5, AIM[1] + Math.sin(rise) * reach), look[2] + Math.cos(a) * Math.cos(rise) * reach];
    // the shock wave shakes the camera when it gets there
    const hit = t - 0.30, jolt = P.shock && hit > 0 && !calm ? Math.exp(-hit * 4.2) * smooth(0, 0.03, hit) : 0;
    eye = eye.map((v, k) => v + 0.22 * jolt * U.noise1(t * 19, 11 + k));
    const back = eye.map((v, k) => v - look[k]), l = Math.hypot(...back); back.forEach((v, k) => { back[k] = v / l; });
    const roll = 0.035 * jolt * U.noise1(t * 16, 31), level = Math.hypot(back[0], back[2]), r0 = [back[2] / level, 0, -back[0] / level], u0 = [back[1] * r0[2], back[2] * r0[0] - back[0] * r0[2], -back[1] * r0[0]];
    const right = r0.map((v, k) => v * Math.cos(roll) + u0[k] * Math.sin(roll)), up = u0.map((v, k) => v * Math.cos(roll) - r0[k] * Math.sin(roll)), dot = (p) => -(p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2]);
    const tan = [TAN * (U.W / VIEW), TAN], near = 0.1, far = 700;
    const look4 = new Float32Array([right[0], up[0], back[0], 0, right[1], up[1], back[1], 0, right[2], up[2], back[2], 0, dot(right), dot(up), dot(back), 1]);
    const lens = new Float32Array([1 / tan[0], 0, 0, 0, 0, 1 / tan[1], 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, (-2 * far * near) / (far - near), 0]);
    return { eye, right, up, back, tan, view: mul(lens, look4) };
  }

  // ---- the timeline under the picture ----
  // The first tenth of a second gets as much room as the last three seconds, or the flash would be a hairline.
  const GRAPH = 142, WIDE = U.W - GRAPH - 14, BEFORE = 24, ROW = 15, TOP = VIEW + 9, BASE = TOP + LAYERS.length * ROW, BEND = 0.42;
  const xOf = (t) => GRAPH + (t < 0 ? (1 + t / LEAD) * BEFORE : BEFORE + (t / TAIL) ** BEND * (WIDE - BEFORE));
  const timeAt = (x) => { const u = x - GRAPH - BEFORE; return u < 0 ? Math.max(-LEAD, (u / BEFORE) * LEAD) : Math.min(TAIL - 0.02, (u / (WIDE - BEFORE)) ** (1 / BEND) * TAIL); };
  const blocked = new Map();
  // When the smoke hides what stands behind the blast, measured through the same puffs the picture is made of.
  function hidden(P) {
    const key = [P.stay, P.smoke, P.fire, P.together].join();
    if (!blocked.has(key)) { const times = []; for (let t = 0; t < TAIL; t += 0.1) if (clearView(t, P) < 0.3) times.push(t); blocked.set(key, times.length ? { from: times[0], to: times.at(-1) + 0.1, total: times.length * 0.1 } : { from: 0, to: 0, total: 0 }); }
    return blocked.get(key);
  }
  let rows = {};
  function rowsOf(P) {
    const key = [P.stay, P.together].join();
    if (rows.key !== key) {
      rows = { key };
      LAYERS.forEach(({ k }, i) => {
        const y = TOP + (i + 1) * ROW - 2, path = (rows[k] = new Path2D()); path.moveTo(xOf(0), y);
        for (let n = 0; n <= 170; n++) { const when = (n / 170) ** (1 / BEND) * TAIL; path.lineTo(xOf(when), y - Math.min(1, level(k, when, P)) * (ROW - 4)); }
        path.closePath();
      });
    }
    return rows;
  }
  function timeline(ctx, t, P) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, U.W, STRIP);
    for (const [when, label] of [[0, '0'], [0.05, '0.05'], [0.2, '0.2'], [0.5, '0.5'], [1, '1'], [2, '2'], [4, '4'], [8, '8 s']]) {
      const x = Math.round(xOf(when)); ctx.fillStyle = when ? C.grid : C.line; ctx.fillRect(x, TOP, 1, BASE - TOP + 4); U.text(ctx, label, x, BASE + 15, C.mute, 10, 'center');
    }
    LAYERS.forEach(({ k, name, color }, i) => {
      const y = TOP + (i + 1) * ROW - 2, shape = rowsOf(P)[k];
      if (P[k]) {
        ctx.fillStyle = color + '55'; ctx.fill(shape);
        ctx.save(); ctx.beginPath(); ctx.rect(0, y - ROW, xOf(t), ROW + 1); ctx.clip(); ctx.fillStyle = color; ctx.fill(shape); ctx.restore();
      } else { ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.stroke(shape); }
      if (P[k]) U.circle(ctx, 17, y - 4, 3.5, color); else { ctx.lineWidth = 1.2; U.circle(ctx, 17, y - 4, 3, null, C.line); ctx.lineWidth = 1; }
      U.text(ctx, name, 28, y, P[k] ? C.ink : C.mute, 11);
      if (k === 'smoke' && P.smoke) { const h = hidden(P); if (h.total) { ctx.fillStyle = C.ink; ctx.fillRect(xOf(h.from), y - 0.5, xOf(h.to) - xOf(h.from), 2); } }
    });
    const x = xOf(t); ctx.fillStyle = C.ink; ctx.fillRect(x - 0.75, TOP - 4, 1.5, BASE - TOP + 7); U.circle(ctx, x, TOP - 3, 4, C.ink);
  }

  const MISSING = {
    flash: 'No flash: you can catch the station turning into loose parts, and the blast loses its first punch.',
    light: 'No light: the fire looks pasted on. The ground, the store and the robot do not know it is there.',
    fire: 'No fireball: parts fly, and nothing threw them.',
    shock: 'No shock wave: the air and the camera stay still, so the blast has no reach.',
    debris: 'No debris: the station is gone when the fire clears, and nothing seemed to weigh anything.',
    smoke: 'No smoke: the fire goes out and leaves nothing behind.',
    embers: 'No embers: the last seconds are empty air.',
  };
  function note(S, P, t) {
    if (P.together) return 'Same layers, but they all start and stop together. After one second it is as if nothing had happened.';
    const off = LAYERS.filter(({ k }) => !P[k]);
    if (off.length > 2) return `${LAYERS.length - off.length} of ${LAYERS.length} layers are playing.`;
    if (off.length) return MISSING[P[S.muted] === false ? S.muted : off[0].k];
    if (t < 0) return 'Tap the picture to set it off. Hold it to stop time and look around.';
    if (t < 0.13) return 'The flash fills the screen for a few frames. Behind it, the station is swapped for loose parts.';
    if (t < 0.5) return 'The light gets everywhere at once. The shock wave comes next, and the fire is the slow one.';
    if (t < 1.5) return 'The fire cools from white to orange to black. What is left of it is the smoke.';
    if (t < 3.4) return 'Heavy parts come down while the smoke still climbs. Every layer keeps its own time.';
    return 'The end takes longest. Embers and smoke tell you it really happened.';
  }

  // ---- the sound: made once, then played at the speed of the picture ----
  const RATE_HZ = 24000;
  function boom() {
    const n = Math.floor(TAIL * RATE_HZ), out = new Float32Array(n), r = U.rng(9);
    let slow = 0, slower = 0, body = 0, phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / RATE_HZ, white = r() * 2 - 1;
      phase += (2 * Math.PI * (30 + 78 * Math.exp(-t * 7))) / RATE_HZ;
      const open = 0.012 + 0.30 * Math.exp(-t * 6); body += (white - body) * open; slow += (white - slow) * 0.030; slower += (slow - slower) * 0.02;
      out[i] = white * Math.exp(-t * 90) * 0.9 + Math.sin(phase) * Math.exp(-t * 3.2) * 1.15 + body * Math.exp(-t * 3.4) * 2.2 + slower * Math.exp(-t * 0.75) * 9 + slow * 0.5 * smooth(0.2, 0.8, t) * (1 - smooth(4, 7.5, t)) * (0.6 + 0.4 * U.noise1(t * 11, 2));
    }
    // parts that land, and a fire that crackles
    for (let k = 0; k < 70; k++) {
      const land = k < 34, start = land ? 0.9 + r() ** 1.4 * 2.6 : 0.8 + r() * 6, f = land ? 260 + r() * 2600 : 1800 + r() * 3000, ring = land ? 0.02 + r() * 0.09 : 0.003, loud = land ? 0.05 + r() * 0.16 : 0.05 + r() * 0.12;
      for (let i = 0, at = Math.floor(start * RATE_HZ), long = ring * 6 * RATE_HZ; i < long && at + i < n; i++) { const t = i / RATE_HZ; out[at + i] += (Math.sin(6.283 * f * t) + 0.6 * Math.sin(6.283 * f * 1.52 * t) + (r() - 0.5)) * Math.exp(-t / ring) * loud; }
    }
    const echo = Math.floor(0.86 * RATE_HZ);
    for (let i = n - 1; i >= echo; i--) out[i] += out[i - echo] * 0.13;
    for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * 1.25) * 0.85 * (1 - smooth(TAIL - 0.6, TAIL, i / RATE_HZ));
    return out;
  }
  const sound = {
    start(S) {
      const Audio = window.AudioContext || window.webkitAudioContext; if (!Audio) return;
      const ac = (sound.ac ||= new Audio()); ac.resume?.().catch(() => {});
      if (!sound.data) { sound.data = ac.createBuffer(1, Math.floor(TAIL * RATE_HZ), RATE_HZ); sound.data.copyToChannel(boom(), 0); }
      const gain = ac.createGain(); gain.gain.value = 0; gain.connect(ac.destination); S.audio = { ac, gain, at: 0, source: null, seen: performance.now() };
      // The page stops calling update() when the demo is paused or scrolls away, so the sound watches for that itself.
      S.audio.watch = setInterval(() => { if (performance.now() - S.audio?.seen > 300) sound.cut(S.audio); }, 150);
    },
    cut(a) { if (!a?.source) return; a.gain.gain.setTargetAtTime(0, a.ac.currentTime, 0.02); a.source.stop(a.ac.currentTime + 0.12); a.source = null; },
    stop(S) { if (!S.audio) return; clearInterval(S.audio.watch); sound.cut(S.audio); S.audio = null; },
    play(S, t, rate, dt) {
      const a = S.audio, heard = t - Math.hypot(EYE[0], EYE[2]) / 343; a.seen = performance.now(); a.at += dt * rate;
      if (rate <= 0 || heard < 0 || heard > TAIL - 0.2) return sound.cut(a);
      if (a.source && Math.abs(a.at - heard) > 0.12) sound.cut(a);
      if (!a.source) {
        a.source = a.ac.createBufferSource(); a.source.buffer = sound.data; a.source.connect(a.gain); a.source.playbackRate.value = rate; a.source.start(0, heard); a.at = heard;
        a.gain.gain.cancelScheduledValues(a.ac.currentTime); a.gain.gain.setTargetAtTime(0.8, a.ac.currentTime, heard < 0.05 ? 0.001 : 0.03);
      }
      a.source.playbackRate.setTargetAtTime(rate, a.ac.currentTime, 0.04);
    },
  };

  // Every other time the blast plays in slow motion, while the camera walks around it.
  const slowly = (t) => 1 - 0.957 * smooth(0.12, 0.2, t) * (1 - smooth(0.36, 1.0, t));
  const tour = (S, t) => (S.slow ? (S.pass % 4 ? 0.62 : -0.85) * smooth(0.13, 0.56, t) * (1 - smooth(1.1, 6.5, t)) : 0.05 * Math.sin(t * 0.5));

  // Quick taps never give more than three flashes in a second, which can trigger seizures.
  const again = (S) => { if (!S.stopped && S.clock - S.lit < 0.4) return; S.lit = S.clock; S.t = LEAD - 0.04; S.slow = false; };
  // The pointer: on the picture a tap sets the blast off and a hold stops time, on the rows it moves time, on a name it
  // takes the layer out. Returns true while time is held.
  function steer(S, P, I) {
    const m = I?.mouse; if (!m) return false;
    if (m.clicked) {
      S.press = { x: m.x, y: m.y, from: S.own ? [...S.goal] : [S.yaw, S.pitch], moved: 0, at: S.clock, on: m.y < VIEW ? 'view' : m.x < GRAPH - 6 ? 'names' : 'time' };
      const row = S.press.on === 'names' && LAYERS[Math.floor((m.y - TOP) / ROW)];
      if (row) { const box = S.canvas?.closest('.demo-stage')?.parentElement.querySelector(`[data-k="${row.k}"]`); if (box) box.click(); else P[row.k] = !P[row.k]; }
    }
    const press = S.press; if (!press) return false;
    const brief = press.moved <= 5 && S.clock - press.at <= 0.22;
    if (!m.down) { S.press = null; if (press.on === 'view' && brief) again(S); return false; }
    const dx = m.x - press.x, dy = m.y - press.y; press.moved = Math.max(press.moved, Math.hypot(dx, dy));
    if (press.on === 'time') { S.t = timeAt(m.x) + LEAD; S.slow = false; return true; }
    if (press.on !== 'view' || brief) return false;
    S.own = true; S.goal = [clamp(press.from[0] - dx * 0.009, -1.9, 1.9), clamp(press.from[1] + dy * 0.006, -0.1, 1.15)];
    return true;
  }

  define('explosions-fire-and-smoke', {
    h: H, fidelity: 'live-gpu',
    modelNote: 'Your GPU paints about 150 puffs into a 3D texture and marches through it for every pixel. The light on the station was baked once, for a fireball at three heights, and is blended live. The shock wave is slower than a real one, so that you can see it.',
    tip: 'Tap: set it off. Hold: stop time',
    hint: 'One explosion, taken apart. Each row under the picture is a layer, drawn as loud as it is at that moment; the first tenth of a second is stretched so that you can see it. Drag along the rows to move through time, forwards or backwards. Switch a layer off to learn what it did. The line under the smoke marks when it hides what is behind it.',
    params: [
      ...LAYERS.map(({ k, name }) => ({ k, label: name, type: 'bool', v: true })),
      { k: 'together', label: 'Everything at once', type: 'bool', v: false },
      { k: 'sound', label: 'Sound', type: 'bool', v: false },
      { k: 'stay', label: 'Smoke is gone after', min: 2, max: 8, step: 0.25, v: 5.5, unit: ' s' },
    ],
    init() { open(); return { t: LEAD - 0.6, yaw: 0, pitch: 0, goal: [0, 0], pass: 0, slow: true, own: false, press: null, clock: 0, lit: -9, speed: 1, text: '', textAt: -9 }; },
    update(S, dt, P, I) {
      S.clock += dt; S.stopped = false;
      const held = steer(S, P, I);
      let rate = held ? 0 : S.slow ? slowly(S.t - LEAD) : 1;
      if (I?.pressed.has('Space')) again(S);
      for (const [key, way] of [['ArrowLeft', -1], ['ArrowRight', 1]]) if (I?.keys.has(key)) { rate = 0; S.slow = false; S.t = clamp(S.t + way * dt * 0.4, 0, LOOP - 0.01); }
      S.speed = rate; S.t += dt * rate;
      if (S.t >= LOOP) { S.t -= LOOP; S.pass++; S.slow = S.pass % 2 === 0; S.own = false; }
      if (!S.own) S.goal = [tour(S, S.t - LEAD), 0];
      const ease = 1 - Math.exp(-dt * (S.press ? 16 : S.own ? 9 : 4)); S.yaw = lerp(S.yaw, S.goal[0], ease); S.pitch = lerp(S.pitch, S.goal[1], ease);
      for (const { k } of LAYERS) { if (S.had && S.had[k] && !P[k]) { S.muted = k; S.textAt = -9; } } S.had = { ...P };
      const text = note(S, P, S.t - LEAD); if (text !== S.text && (!rate || S.clock - S.textAt > 1.8 || S.textAt < 0)) { S.text = text; S.textAt = S.clock; }
      if (P.sound && !S.audio) sound.start(S); if (!P.sound && S.audio) sound.stop(S);
      if (S.audio) sound.play(S, S.t - LEAD, rate, dt);
    },
    draw(ctx, S, P, W, height, I) {
      S.canvas = ctx.canvas;
      if (S.stopped) { steer(S, P, I); [S.yaw, S.pitch] = S.goal; }     // paused: update() does not run, but the pointer still works
      S.stopped = true;
      const s = open(), t = S.t - LEAD;
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, U.W, H);
      if (s.failed) U.text(ctx, 'This demo needs WebGL, which is not available in this browser', U.W / 2, VIEW / 2, C.bad, 12, 'center');
      else if (!s.ready) U.text(ctx, 'Loading the gas station', U.W / 2, VIEW / 2, C.mute, 12, 'center');
      else {
        s.draw(ctx, { t, P, cam: camera(S.yaw, S.pitch, t, P), seed: (S.clock * 60) % 97, fade: smooth(-LEAD, -LEAD + 0.25, t) * (1 - smooth(TAIL - 0.35, TAIL, t)) });
        ctx.font = U.font(20, 400, U.MONO); ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        const label = `${t < 0 ? '-' : ''}${Math.abs(t).toFixed(2)} s`, slow = S.speed < 0.6 ? (S.speed > 0 ? 'slow motion' : 'time stopped') : '';
        ctx.fillStyle = C.bg + '90'; ctx.fillText(label, U.W - 13, 29); ctx.fillStyle = C.ink; ctx.fillText(label, U.W - 14, 28);
        if (slow) { U.text(ctx, slow, U.W - 13, 45, C.bg, 11, 'right'); U.text(ctx, slow, U.W - 14, 44, C.ink, 11, 'right'); }
      }
      timeline(ctx, t, P);
      const h = P.smoke ? hidden(P) : { total: 0 };
      U.captions = [{ color: C.ink, caption: S.text }, { color: C.violet, caption: h.total > 0.05 ? `The smoke hides what is behind the blast for ${h.total.toFixed(1)} s.` : 'You can see what is behind the blast the whole time.' }];
    },
    dispose(S) { sound.stop(S); },
  });

  open(); // this file is only on pages that show the blast, so it loads right away
})();
