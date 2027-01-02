// needs: levels, crates
// A crane game that rents its physics. Eight files call the supplier by name, or one door does. Then the supplier is sold and the
// license ends: every file that names it has to be opened. The new supplier also combines the grip of two surfaces by another rule,
// so the same number no longer holds the cargo. The port comes from media/demo-art/engines.py.
(() => {
  const { U, GL, define, Levels, Crates } = window.Demo;
  const { T } = GL;
  const { C, clamp } = U;
  const { soft, near, NOISE, BUMP, SHADOW, OVER } = Levels;
  const W = U.W, VIEW = 304, H = 552, RAD = Math.PI / 180;
  const DECK = 1.10, HALF = [0.6, 0.48, 1.0], WIDE = 3.42, BOOM = 6.55, FULL = 12, DECK_GRIP = 0.2, FIRST = 0.4;
  const TONES = ['#d8452f', '#e9a52b', '#2f86a8', '#4c9a63', '#e6dfcf', '#7a5aa8', '#e0702c'];

  // Three made-up suppliers. Each answers "how much do two surfaces grip each other?" by the default rule of a real library.
  const SUPPLIERS = [
    { name: 'Anvil', tone: '#ffae4a', rule: 'averages', mix: (a, b) => (a + b) / 2 },
    { name: 'Marble', tone: '#6fc3ff', rule: 'multiplies', mix: (a, b) => a * b },
    { name: 'Cobalt', tone: '#b79cff', rule: 'takes the root', mix: (a, b) => Math.sqrt(a * b) },
  ];
  const FILES = ['crane', 'cargo', 'ship', 'waves', 'score', 'sound', 'camera', 'save'];

  // ---------------------------------------------------------------- the project
  function project(S, door) {
    S.files = FILES.map((name) => ({ name, to: door ? 'door' : 0, work: 0 })); S.door = door ? { to: 0, work: 0 } : null; S.now = 0; S.gone = new Set(); S.opened = 0; S.grip = FIRST; S.sold = -9; S.fixed = -9;
    const world = new Crates.World({ rounds: 12, calm: 0, gravity: 0 }); S.world = world; world.add({ p: [0, DECK - 0.5, 0], half: [WIDE, 0.5, 1.5], friction: DECK_GRIP }); for (const s of [-1, 1]) world.add({ p: [0, 6, s * (HALF[2] + 1.03)], half: [14, 9, 1], friction: 0 });
    S.cargo = []; S.loose = []; S.lost = 0; S.ship = { mode: 'load', t: 0, x: 0, z: 0 }; S.crane = { x: 4.5, v: 0, ang: 0, w: 0, rope: 2.3, hold: 1, wait: 0, tone: 2 };
    [[-2.52, 0, 0], [-1.26, 0, 4], [0, 0, 1], [1.26, 0, 3], [2.52, 0, 2], [-2.52, 1, 5], [2.52, 1, 6]].forEach(([x, row, tone]) => stow(S, [x, DECK + HALF[1] + row * 0.965, 0], tone));
  }
  function stow(S, p, tone, v = [0, 0, 0], q = [0, 0, 0, 1], w = 0) { const b = S.world.add({ p, q, half: HALF, mass: 20, friction: S.grip, restitution: 0.06, tone }); b.v = [...v]; b.w = [0, 0, w]; S.cargo.push(b); return b; }
  const broken = (S) => (S.door ? (S.door.to !== S.now ? [S.door] : []) : S.files.filter((f) => f.to !== S.now));
  const runs = (S) => broken(S).length === 0;
  function sell(S) { if (!runs(S) || S.now === SUPPLIERS.length - 1) return; S.gone.add(S.now); S.now++; S.opened = 0; S.sold = S.t; }
  const holds = (S) => SUPPLIERS[S.now].mix(S.grip, DECK_GRIP), needs = (P) => Math.tan(P.sea * RAD);

  function init() { const S = { t: 0, clock: 0, step: 0, mine: false, last: -99, roll: 0, heave: 0, sent: 0, bits: [], rings: [], tally: {}, left: 0, hand: null, at: { x: 330, y: H + 20 } }; project(S, false); return S; }

  // ---------------------------------------------------------------- the game
  const swell = (x, t) => 0.085 * Math.sin(x * 0.9 + t * 1.3) + 0.05 * Math.sin(x * 1.9 - t * 1.7 + 1);
  function toShip(S, [x, y]) { const c = Math.cos(S.roll), s = Math.sin(S.roll), dx = x - S.ship.x, dy = y - S.heave; return [c * dx + s * dy, -s * dx + c * dy]; }
  function toSea(S, [x, y]) { const c = Math.cos(S.roll), s = Math.sin(S.roll); return [c * x - s * y + S.ship.x, s * x + c * y + S.heave]; }
  const turned = (q, r) => { const s = Math.sin(r / 2), c = Math.cos(r / 2), [x, y, z, w] = q; return [c * x - s * y, c * y + s * x, c * z + s * w, c * w - s * z]; };
  function release(S) {
    const c = S.crane; if (c.hold < 1 || S.ship.mode !== 'load') return; const at = hook(S), [x, y] = toShip(S, at), v = c.v + c.w * c.rope * Math.cos(c.ang); stow(S, [x, y, 0], c.tone, [v, 0, 0], turned([0, 0, 0, 1], c.ang - S.roll), c.w * 0.5); c.hold = 0; c.wait = 0.75;
  }
  const hook = (S) => { const c = S.crane; return [c.x + Math.sin(c.ang) * c.rope, BOOM - Math.cos(c.ang) * c.rope]; };
  const topAt = (S, x) => S.cargo.reduce((top, b) => (Math.abs(b.p[0] - x) < 1.1 ? Math.max(top, b.p[1] + HALF[1]) : top), DECK);
  function splash(S, x, z, power) { for (let i = 0; i < 26 * power; i++) { const a = Math.random() * 6.28, r = Math.random(); if (S.bits.length < 150) S.bits.push({ p: [x + Math.cos(a) * 0.5 * r, 0.1, z + Math.sin(a) * 0.9 * r], v: [Math.cos(a) * 1.4 * r, (2.4 + 3.4 * Math.random()) * power, Math.sin(a) * 1.0 * r], life: 0, max: 0.9 + Math.random() * 0.6, size: 0.18 + Math.random() * 0.34 }); } S.rings.push({ x, z, t: 0, power }); if (S.rings.length > 6) S.rings.shift(); }
  function play(S, dt, P, want, drop) {
    const c = S.crane, ship = S.ship; S.sea = (S.sea || 0) + dt; const t = S.sea; S.roll = -P.sea * RAD * (0.93 * Math.sin(t * 0.74) + 0.07 * Math.sin(t * 1.9 + 1)); S.heave = 0.07 * Math.sin(t * 1.3);
    // the crane: a trolley, and a load that swings under it
    const force = clamp((want - c.x) * 9 - c.v * 5.2, -9, 9); c.v = clamp(c.v + force * dt, -5, 5); c.x = clamp(c.x + c.v * dt, -4.6, 7.2); c.w += (-9.8 / c.rope * Math.sin(c.ang) - force / c.rope * Math.cos(c.ang) * 0.5 - c.w * 1.6) * dt; c.ang += c.w * dt;
    const clear = BOOM - (Math.max(topAt(S, toShip(S, [c.x, 3])[0]), 2.4) + 1.35); c.rope = near(c.rope, clamp(clear, 1.3, 2.7), 4, dt); if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) { c.hold = 1; c.tone = Math.floor(Math.random() * TONES.length); } } if (drop) release(S);
    if (ship.mode === 'load') {
      S.world.mix = (a, b) => (a && b ? SUPPLIERS[S.now].mix(a, b) : 0); for (const b of S.cargo) b.friction = S.grip; const g = [-9.8 * Math.sin(S.roll), -9.8 * Math.cos(S.roll)]; S.left += dt; let n = 0; while (S.left > 1 / 60 && n++ < 4) { S.left -= 1 / 60; for (const b of S.cargo) { b.v[0] += g[0] / 60; b.v[1] += g[1] / 60; } S.world.step(1 / 60); } if (n >= 4) S.left = 0;
      for (const b of [...S.cargo]) { const [x, y] = toSea(S, b.p); if (y < swell(x, t) + 0.35 && Math.abs(b.p[0]) > WIDE - 0.2) { S.world.remove(b); S.cargo.splice(S.cargo.indexOf(b), 1); S.loose.push({ p: [x, y, b.p[2]], v: [b.v[0] * 0.5, Math.min(b.v[1], -1.5), 0], q: turned(b.q, S.roll), spin: 0, tone: b.tone, t: 0 }); S.lost++; splash(S, x, b.p[2], 1); } }
      if (S.cargo.length >= FULL && S.cargo.every((b) => Math.hypot(...b.v) < 0.5)) { S.full = (S.full || 0) + dt; if (S.full > 1.2) { ship.mode = 'leave'; ship.t = 0; S.full = 0; S.sent++; } } else S.full = 0;
    } else if (ship.mode === 'leave') { ship.t += dt; ship.z = -34 * soft(ship.t / 6) * (ship.t / 6); if (ship.t > 6) { for (const b of S.cargo) S.world.remove(b); S.cargo = []; ship.mode = 'come'; ship.t = 0; ship.z = 0; ship.x = -19; } }
    else { ship.t += dt; ship.x = -19 * (1 - soft(ship.t / 3.6)); if (ship.t > 3.6) { ship.mode = 'load'; ship.x = 0; } }
    for (const o of S.loose) { o.t += dt; const deep = swell(o.p[0], t) - 0.12 - o.p[1] - Math.max(0, o.t - 6) * 0.35; o.v[1] += (-9.8 + clamp(deep + 0.45, 0, 1.2) * 22) * dt; o.v[1] *= 1 - 2.4 * dt; o.v[0] += (Math.sign(o.p[0]) * 0.55 - o.v[0]) * dt * 1.5; if (o.p[0] > 5.2) o.v[0] = Math.min(o.v[0], 0); for (let k = 0; k < 3; k++) o.p[k] += o.v[k] * dt; o.p[2] += 0.25 * dt; o.q = turned(o.q, Math.sin(t * 1.4 + o.p[0]) * 0.10 * dt); } S.loose = S.loose.filter((o) => o.t < 12);
    for (const b of S.bits) { b.life += dt; b.v[1] -= 9.8 * dt; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt; } S.bits = S.bits.filter((b) => b.life < b.max && b.p[1] > -0.2); for (const r of S.rings) r.t += dt; S.rings = S.rings.filter((r) => r.t < 4);
  }
  function helper(S) { // where the page would put the next container
    const c = S.crane; if (c.hold < 1) return [c.x, false]; const slots = [-2.52, -1.26, 0, 1.26, 2.52], best = slots.map((x) => { const top = topAt(S, x * 0.98); return [x, top + (top > DECK + 0.5 ? Math.abs(x) * 0.25 : 0) + Math.abs(x - c.x) * 0.02]; }).sort((a, b) => a[1] - b[1])[0][0], x = toSea(S, [best, 4])[0]; return [x, Math.abs(c.x - x) < 0.14 && Math.abs(c.ang) < 0.05 && Math.abs(c.w) < 0.2 && Math.abs(S.roll) < 0.10 && S.ship.mode === 'load' && S.cargo.length < FULL];
  }

  // ---------------------------------------------------------------- the panel
  const tile = (k) => [14 + k * 77, VIEW + 12, 73, 32], DOOR = [14, VIEW + 82, 612, 30], maker = (k) => [14 + k * 206, VIEW + 154, 200, 38], SELL = [14, H - 44, 178, 34], AGAIN = [200, H - 44, 178, 34], TRACK = [404, H - 24, 208], inside = ([x, y, w, h], m, pad = 0) => m.x >= x - pad && m.x <= x + w + pad && m.y >= y - pad && m.y <= y + h + pad;
  const reach = (m) => clamp(((m.x / W) * 2 - 1) * 8.9 + 0.75, -4.6, 7.2);
  function press(S, m) {
    const wrong = broken(S); if (S.door && inside(DOOR, m, 4) && wrong.length) S.door.work ||= 0.01; S.files.forEach((f, k) => { if (inside(tile(k), m, 3) && wrong.includes(f)) f.work ||= 0.01; });
    if (inside(SELL, m, 2)) sell(S); if (inside(AGAIN, m, 2)) project(S, !S.door); if (m.y > H - 48 && m.x > TRACK[0] - 14) S.slide = true;
  }
  const middle = ([x, y, w, h]) => ({ x: x + w / 2, y: y + h / 2 });
  const TOUR = [[8, 'press', () => middle(SELL)], [10.4, 'fix'], [25, 'slide', 0.95], [36, 'press', () => middle(AGAIN)], [42, 'press', () => middle(SELL)], [44.4, 'fix'], [55, 'slide', 0.95], [65, 'end']];
  function tour(S, dt) {
    S.clock += dt; const [when, kind, what] = TOUR[S.step], since = S.clock - when; S.hand = null; if (since < -1) return; let goal = null;
    if (kind === 'press') goal = what(); else if (kind === 'fix') { const next = broken(S).find((f) => !f.work); goal = next ? middle(next === S.door ? DOOR : tile(S.files.indexOf(next))) : null; } else if (kind === 'slide') goal = { x: TRACK[0] + S.grip * TRACK[2], y: TRACK[1] };
    if (goal) { S.at = { x: near(S.at.x, goal.x, 11, dt), y: near(S.at.y, goal.y, 11, dt) }; S.hand = S.at; } const there = goal && Math.hypot(S.at.x - goal.x, S.at.y - goal.y) < 7;
    if (since < 0) return; if (kind === 'press' && there) { press(S, goal); S.step++; } else if (kind === 'fix') { if (there) press(S, goal); if (runs(S)) S.step++; } else if (kind === 'slide') { if (there) S.grip = Math.min(what, S.grip + dt * 0.3); if (S.grip >= what) S.step++; } else if (kind === 'end') Object.assign(S, init(), { t: S.t });
  }

  function update(S, dt, P, I) {
    S.t += dt; const m = I.mouse; if (!I.auto) { S.mine = true; S.last = S.t; } else if (S.mine && S.t - S.last > 45) Object.assign(S, init(), { t: S.t });
    let want = S.crane.x, drop = false;
    if (S.mine) {
      S.hand = null; if (m.clicked) { if (m.y < VIEW) S.grab = true; else press(S, m); } if (m.inside && m.y < VIEW) S.aim = reach(m);
      const go = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0); if (go) S.aim = clamp((S.aim ?? S.crane.x) + go * 5 * dt, -4.6, 7.2); want = S.aim ?? want; drop = I.pressed.has('Space'); if (!m.down) { if (S.grab) S.owed = 0.5; S.grab = S.slide = false; }
      if (S.owed) { S.owed -= dt; if (Math.abs(S.crane.x - want) < 0.12 || S.owed <= 0) { drop = true; S.owed = 0; } } if (S.slide) S.grip = clamp((m.x - TRACK[0]) / TRACK[2], 0, 1);
    } else { tour(S, dt); [want, drop] = helper(S); }
    for (const f of [...S.files, ...(S.door ? [S.door] : [])]) if (f.work) { f.work += dt / 0.55; if (f.work >= 1) { f.work = 0; f.to = S.now; S.opened++; if (runs(S)) { S.tally[S.door ? 'door' : 'none'] = S.opened; S.fixed = S.t; } } }
    S.gray = near(S.gray || 0, runs(S) ? 0 : 0.85, 6, dt); if (runs(S)) play(S, dt, P, want, drop);
  }

  // ---------------------------------------------------------------- the picture
  const VERTEX = `attribute float light, kind; attribute vec3 paint; uniform float uFlip; varying vec3 vAt, vOwn, vN, vOwnN, vPaint, vTint; varying float vLight, vKind;
    void main() { vec4 p = vec4(position, 1.0); vec3 n = normal; vTint = vec3(1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #endif
      p = modelMatrix * p; n = normalize(mat3(modelMatrix) * n); vAt = p.xyz * vec3(1.0, uFlip, 1.0); vN = n * vec3(1.0, uFlip, 1.0); vOwn = position; vOwnN = normal; vPaint = paint; vLight = light; vKind = kind; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const SKY = `vec3 sky(vec3 d) { float y = max(d.y, 0.0); vec3 c = mix(vec3(1.05, 0.62, 0.38), vec3(0.62, 0.55, 0.60), smoothstep(0.0, 0.13, y)); c = mix(c, vec3(0.16, 0.34, 0.55), smoothstep(0.06, 0.42, y)); float s = max(dot(d, normalize(vec3(-0.62, 0.07, -1.0))), 0.0); c += vec3(1.0, 0.55, 0.22) * (pow(s, 26.0) * 0.55 + pow(s, 900.0) * 7.0); return c; }`;
  const SURFACE = `${NOISE} ${BUMP} ${SHADOW} ${SKY} uniform float uFlat, uTime; uniform vec3 uSun; varying vec3 vAt, vOwn, vN, vOwnN, vPaint, vTint; varying float vLight, vKind;
    void main() { if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; } if (vAt.y < -1.2) discard;
      vec3 N = normalize(vN), V = normalize(cameraPosition - vAt), own = abs(vOwnN), c = vPaint; float k = vKind; vec2 q = own.y > 0.6 ? vOwn.xz : own.x > 0.6 ? vOwn.zy : vOwn.xy; if (dot(N, V) < 0.0) N = -N;
      if (k > 1.5 && k < 2.5) { float beat = vPaint.g < 0.2 ? step(0.5, fract(uTime * 0.5)) * 2.4 + 0.3 : 1.5; gl_FragColor = vec4(vPaint * beat, 1.0); return; }
      float n = cloudy(q * 2.2), gloss = 0.05, hard = 20.0, mirror = 0.0;
      if (k > 10.5) { c = vTint * (0.80 + 0.34 * n); float drip = smoothstep(0.55, 0.85, noise(vec2(q.x * 16.0, q.y * 1.2))) * smoothstep(0.1, 0.5, vOwn.y + 0.35); c = mix(c, c * vec3(0.55, 0.42, 0.34), drip * 0.55); c = mix(c, vec3(0.20, 0.09, 0.04), smoothstep(0.70, 0.78, cloudy(q * 5.0 + vTint.xy * 20.0)) * 0.8); gloss = 0.35; hard = 34.0; mirror = 0.04; }
      else if (k > 7.5 && k < 8.5) c *= 0.8 + 0.5 * n;
      else if (k > 4.5 && k < 5.5) { c *= 0.62 + 0.74 * n; N = bump(vAt, N, n * 0.05, 1.0); }
      else if (k > 0.5 && k < 1.5) { float wear = smoothstep(0.62, 0.74, cloudy(q * 1.7 + 5.0)); c *= 0.86 + 0.28 * n; c = mix(c, c * vec3(0.62, 0.50, 0.42), wear * 0.6); float weed = smoothstep(0.35, 0.05, vAt.y) * smoothstep(3.8, 3.2, abs(vAt.x)); c = mix(c, vec3(0.05, 0.08, 0.04), weed * 0.5 * n); gloss = 0.5; hard = 46.0; mirror = 0.07; }
      float sun = max(dot(N, uSun), 0.0) * sunlit(vAt, N), ao = 0.30 + 0.70 * vLight; vec3 up = mix(vec3(0.13, 0.11, 0.12), vec3(0.34, 0.42, 0.58), N.y * 0.5 + 0.5), l = vec3(2.35, 1.72, 1.12) * sun + up * ao; l += vec3(1.1, 0.50, 0.20) * pow(max(dot(N, normalize(vec3(-0.5, 0.1, -1.0))), 0.0), 1.5) * 0.9; float shine = pow(max(dot(N, normalize(uSun + V)), 0.0), hard) * gloss * sun * 2.2; float edge = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 color = c * l + vec3(1.0, 0.85, 0.65) * shine + sky(reflect(-V, N)) * (mirror + edge * 0.22) * ao; float far = smoothstep(26.0, 90.0, length(cameraPosition - vAt)); color = mix(color, vec3(0.80, 0.54, 0.45), far * 0.85); gl_FragColor = vec4(color, 1.0); }`;
  const BACK_V = 'uniform float uFlip; varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz * vec3(1.0, uFlip, 1.0); gl_Position = projectionMatrix * viewMatrix * p; }';
  const BACK_F = `${NOISE} ${SKY} uniform float uTime; uniform vec3 uEyeAt; varying vec3 vAt; void main() { vec3 d = normalize(vAt - uEyeAt); vec3 c = sky(d); vec2 p = vec2(d.x * 4.0 / (d.y + 0.16), 1.2 / (d.y + 0.16)) + vec2(uTime * 0.012, 0.0); float cl = smoothstep(0.46, 0.78, cloudy(p * vec2(0.45, 1.0))) * smoothstep(0.02, 0.12, d.y); c = mix(c, vec3(1.15, 0.74, 0.56), cl * 0.55); c = mix(c, vec3(0.62, 0.42, 0.45), smoothstep(0.55, 0.9, cloudy(p * vec2(0.45, 1.0) + 0.16)) * 0.35);
      for (int i = 0; i < 2; i++) { float fi = float(i), h = 0.020 + 0.055 * noise(vec2(d.x * (5.0 - fi * 1.5) + fi * 7.0, 1.0)) + 0.012 * noise(vec2(d.x * 26.0, fi)) - fi * 0.022; c = mix(c, mix(vec3(0.62, 0.42, 0.44), vec3(0.34, 0.27, 0.36), fi), smoothstep(h + 0.002, h, d.y)); } vec2 w = vec2(d.x * 150.0, d.y * 150.0); float town = step(0.86, hash(floor(w))) * step(d.y, 0.020) * step(0.004, d.y) * step(0.05, d.x); c += vec3(1.0, 0.7, 0.35) * town * 0.7; gl_FragColor = vec4(c, 1.0); }`;
  const WAVES = `float swell(vec2 p) { return 0.085 * sin(p.x * 0.9 + uTime * 1.3) + 0.05 * sin(p.x * 1.9 - uTime * 1.7 + 1.0 + p.y * 0.6) + 0.04 * sin(p.y * 1.3 + uTime * 1.1); }`;
  const SEA_V = `uniform float uTime; varying vec3 vAt; ${WAVES} void main() { vec4 p = modelMatrix * vec4(position, 1.0); p.y += swell(p.xz) * smoothstep(60.0, 20.0, -p.z); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
  const SEA_F = `${NOISE} ${SHADOW} ${SKY} uniform float uTime; uniform vec2 uSize, uShip; uniform vec3 uSun; uniform sampler2D uMirror; uniform vec4 uRings[6]; varying vec3 vAt; ${WAVES}
    float chop(vec2 p) { return swell(p) + 0.075 * noise(p * 1.7 + vec2(uTime * 0.7, uTime * 0.4)) + 0.045 * noise(p * vec2(3.6, 5.0) - vec2(uTime * 0.9, uTime * 0.5)) + 0.018 * noise(p * 9.0 + uTime); }
    void main() { vec2 p = vAt.xz; vec3 V = normalize(cameraPosition - vAt); float far = length(cameraPosition - vAt), e = 0.02 + far * 0.002, h = chop(p); vec3 N = normalize(vec3((h - chop(p + vec2(e, 0.0))) / e, 1.0, (h - chop(p + vec2(0.0, e))) / e)); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), smoothstep(20.0, 80.0, far) * 0.8));
      float fres = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0); vec2 at = gl_FragCoord.xy / uSize + vec2(N.x * 0.10, abs(N.z) * 0.10); vec3 seen = texture2D(uMirror, clamp(at, 0.002, 0.998)).rgb; float lit = sunlit(vec3(vAt.x, 0.02, vAt.z), vec3(0.0, 1.0, 0.0)); vec3 deep = mix(vec3(0.015, 0.070, 0.085), vec3(0.035, 0.190, 0.185), 0.5 + 3.0 * (h - 0.05)) * (0.55 + 0.75 * lit); vec3 c = mix(deep, seen, clamp(fres * 1.15 + 0.10, 0.0, 1.0));
      vec3 S = normalize(vec3(-0.62, 0.10, -1.0)); c += vec3(1.0, 0.55, 0.22) * pow(max(dot(reflect(-V, N), S), 0.0), 120.0) * 2.0; float foam = 0.0, lace = noise(p * 5.0 + vec2(uTime * 0.3, 0.0)) * 0.6 + noise(p * 13.0 - uTime * 0.2) * 0.4;
      vec2 s = p - uShip; vec2 b = abs(s - vec2(0.0, -2.2)) - vec2(3.25, 3.9); float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0); foam += smoothstep(0.55, 0.0, d + sin(uTime * 1.3 + p.x) * 0.10) * smoothstep(0.30, 0.62, lace); foam += smoothstep(6.0, 6.35, p.x) * smoothstep(0.38, 0.65, lace) * 0.8;
      for (int i = 0; i < 6; i++) { vec4 r = uRings[i]; if (r.w <= 0.0) continue; float a = length((p - r.xy) * vec2(1.0, 0.8)), wide = 0.5 + r.z * 1.3; foam += (smoothstep(0.32, 0.0, abs(a - wide)) + smoothstep(1.0, 0.0, a) * smoothstep(1.6, 0.0, r.z)) * smoothstep(4.0, 0.5, r.z) * r.w * smoothstep(0.18, 0.55, lace); }
      c = mix(c, vec3(0.95, 0.84, 0.76) * (0.45 + 0.65 * lit), clamp(foam, 0.0, 1.0) * 0.85); c = mix(c, vec3(0.86, 0.56, 0.44), smoothstep(30.0, 110.0, far) * 0.6); gl_FragColor = vec4(c, 1.0); }`;
  const PUFF_V = 'varying float vA; varying vec2 vUv; void main() { vec4 a = instanceMatrix[0]; vA = instanceMatrix[1].x; vUv = position.xy; vec4 p = viewMatrix * vec4(a.xyz, 1.0); p.xy += position.xy * a.w; gl_Position = projectionMatrix * p; }';
  const PUFF_F = 'varying float vA; varying vec2 vUv; void main() { float a = smoothstep(1.0, 0.2, length(vUv) * 2.0) * vA; gl_FragColor = vec4(vec3(1.0, 0.90, 0.82) * a, a); }';

  let G = null; const LOAD = 34;
  function build(art) {
    const phone = matchMedia('(pointer: coarse)').matches, film = Levels.studio({ shadow: phone ? 1024 : 2048 }), scene = new T.Scene(), root = new T.Group(); scene.add(root); scene.background = new T.Color(0, 0, 0);
    const u = { uShadow: { value: film.shadow.depthTexture }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: film.shadowSize }, uFlat: { value: 0 }, uFlip: { value: 1 }, uTime: { value: 0 }, uSun: { value: new T.Vector3(-0.50, 0.62, 0.60).normalize() }, uMirror: { value: null }, uSize: { value: new T.Vector2(1, 1) }, uShip: { value: new T.Vector2() }, uRings: { value: Array.from({ length: 6 }, () => new T.Quaternion(0, 0, 0, 0)) }, uEyeAt: { value: new T.Vector3() } };
    const skin = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, side: T.DoubleSide, uniforms: u }), add = (m, to) => { m.frustumCulled = false; to.add(m); return m; }, one = (part, to) => { const o = add(new T.Mesh(art[part].geo, skin), to); o.position.set(...art[part].joint); return o; };
    G = { film, scene, root, u, ship: new T.Group(), swing: new T.Group(), m: new T.Matrix4(), q: new T.Quaternion(), v: new T.Vector3(), one: new T.Vector3(1, 1, 1), tone: new T.Color() }; root.add(G.ship, G.swing); one('ship', G.ship); G.grab = one('grab', G.swing); one('quay', root); G.boom = one('boom', root); G.boom.position.y = BOOM + 0.12; G.trolley = one('trolley', root);
    const rock = one('rock', root); rock.position.set(-15.5, -0.5, -26); rock.scale.setScalar(1.25); G.buoys = [[-7.6, -3.5, 1], [-11.5, -13, 1.1]].map(([x, z, s]) => { const b = one('buoy', root); b.position.set(x, 0, z); b.scale.setScalar(s); return b; });
    G.boxes = add(new T.InstancedMesh(art.box.geo, skin, LOAD), root); for (let i = 0; i < LOAD; i++) G.boxes.setColorAt(i, new T.Color('#fff'));
    G.ropes = [-0.24, 0.24].map((x) => { const g = Levels.dress(new T.CylinderGeometry(0.022, 0.022, 1, 6), '#23262c', 8); const o = add(new T.Mesh(g, skin), G.swing); o.userData.x = x; return o; });
    const plate = GL.canvasTex(1024, 128, (c) => { c.clearRect(0, 0, 1024, 128); c.fillStyle = '#fff'; c.font = U.font(92, 700); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SECOND SOURCE', 512, 68); }); const name = new T.Mesh(new T.PlaneGeometry(3.1, 0.39), new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D uArt; varying vec2 vUv; void main() { float a = texture2D(uArt, vUv).a; gl_FragColor = vec4(vec3(0.95, 0.80, 0.62) * a, a); }', uniforms: { uArt: { value: plate } }, ...OVER })); name.position.set(0, 0.76, 1.60); G.ship.add(name); G.name = name;
    G.back = add(new T.Mesh(new T.PlaneGeometry(420, 170), new T.ShaderMaterial({ vertexShader: BACK_V, fragmentShader: BACK_F, uniforms: u, side: T.DoubleSide, depthWrite: false })), root); G.back.position.set(0, 40, -130); G.back.renderOrder = -2;
    G.sea = add(new T.Mesh(new T.PlaneGeometry(260, 150, 130, 110).rotateX(-Math.PI / 2).translate(0, 0, -62), new T.ShaderMaterial({ vertexShader: SEA_V, fragmentShader: SEA_F, uniforms: u })), scene); G.foam = add(new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: PUFF_V, fragmentShader: PUFF_F, ...OVER }), 150), scene); G.foam.renderOrder = 4;
    G.eye = new T.PerspectiveCamera(27, W / VIEW, 1, 260); G.sun = new T.OrthographicCamera(-13, 13, 9, -8, 1, 50); G.sun.position.copy(u.uSun.value).multiplyScalar(24); G.sun.lookAt(1.5, 1, -1); G.sun.updateMatrixWorld(); u.uShadowView.value.multiplyMatrices(G.sun.projectionMatrix, G.sun.matrixWorldInverse); G.mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  }
  // Containers waiting on the quay: x, y, z, color.
  const YARD = [[9.6, 1.96, -9, 2], [9.6, 2.93, -9, 0], [10.9, 1.96, -9, 1], [10.9, 2.93, -9, 4], [9.6, 1.96, -12, 3], [9.6, 2.93, -12, 5], [9.6, 3.9, -12, 1], [12.2, 1.96, -9, 6], [10.9, 1.96, -12, 0], [10.9, 2.93, -12, 2], [10.9, 3.9, -9, 3], [12.2, 2.93, -12, 1]];
  function render(ctx, S) {
    const art = Levels.load('harbor'); if (!art || !GL.get()) return false; if (!G) build(art); const { u } = G, t = S.sea || 0, c = S.crane; u.uTime.value = t;
    G.ship.position.set(S.ship.x, S.heave, S.ship.z); G.ship.rotation.z = S.roll; u.uShip.value.set(S.ship.x, S.ship.z); G.trolley.position.set(c.x, BOOM + 0.12, 0); G.swing.position.set(c.x, BOOM, 0); G.swing.rotation.z = c.ang; const drop = c.hold < 1 ? Math.sin(clamp(c.wait / 0.75, 0, 1) * Math.PI) * 0.5 : 0; G.grab.position.y = -c.rope + drop; for (const r of G.ropes) { const long = c.rope - drop - 0.95; r.scale.y = long; r.position.set(r.userData.x, -long / 2, 0); }
    G.buoys.forEach((b, i) => { b.position.y = swell(b.position.x, t) + 0.05; b.rotation.z = Math.sin(t * 1.2 + i) * 0.14; });
    let n = 0; const put = (p, q, tone) => { if (n >= LOAD) return; G.q.set(...q); G.m.compose(G.v.set(...p), G.q, G.one); G.boxes.setMatrixAt(n, G.m); G.boxes.setColorAt(n, G.tone.set(TONES[tone])); n++; };
    for (const b of S.cargo) { const [x, y] = toSea(S, b.p); put([x, y, b.p[2] + S.ship.z], turned(b.q, S.roll), b.tone); } for (const o of S.loose) put(o.p, o.q, o.tone); if (c.hold >= 1) { const [x, y] = hook(S); put([x, y, 0], turned([0, 0, 0, 1], c.ang), c.tone); } for (const [x, y, z, k] of YARD) put([x, y, z], [0, 0, 0, 1], k); G.boxes.count = n; G.boxes.instanceMatrix.needsUpdate = G.boxes.instanceColor.needsUpdate = true;
    u.uRings.value.forEach((r, i) => { const o = S.rings[i]; if (o) r.set(o.x, o.z, o.t, o.power); else r.set(0, 0, 0, 0); }); S.bits.forEach((b, i) => { const a = 1 - b.life / b.max; G.m.set(b.p[0], a * 0.8, 0, 0, b.p[1], 0, 0, 0, b.p[2], 0, 0, 0, b.size * (1 + b.life), 0, 0, 0); G.foam.setMatrixAt(i, G.m); }); G.foam.count = S.bits.length; G.foam.instanceMatrix.needsUpdate = true;
    G.eye.position.set(0.75 + Math.sin(S.t * 0.11) * 0.35, 4.1, 18.4); G.eye.lookAt(0.75, 3.02, 0); G.eye.updateMatrixWorld(); u.uEyeAt.value.copy(G.eye.position);
    G.film.shoot(ctx, G.scene, G.eye, 0, 0, W, VIEW, { cut: 1.0, glow: 0.36, light: 0.92, edge: 0.75, gray: S.gray || 0, before: (r, dark) => {
      const [pw, ph] = G.film.pixels(ctx, W, VIEW); G.sea.visible = G.foam.visible = G.back.visible = G.name.visible = false; u.uFlat.value = 1; u.uShadow.value = null; r.setRenderTarget(dark); r.render(G.scene, G.sun); u.uFlat.value = 0; u.uShadow.value = dark.depthTexture; G.back.visible = true;
      const mw = Math.round(pw / 2), mh = Math.round(ph / 2); if (G.mirror.width !== mw || G.mirror.height !== mh) G.mirror.setSize(mw, mh); G.root.scale.y = -1; u.uFlip.value = -1; u.uMirror.value = null; r.setRenderTarget(G.mirror); r.render(G.scene, G.eye); G.root.scale.y = 1; u.uFlip.value = 1; u.uMirror.value = G.mirror.texture; u.uSize.value.set(pw, ph); G.sea.visible = G.foam.visible = G.name.visible = true;
    } }); return true;
  }

  // ---------------------------------------------------------------- the page
  const plate = (ctx, [x, y, w, h], fill, line, wide = 1.5) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = wide; ctx.stroke(); } };
  function cable(ctx, x0, y0, x1, y1, tone, wide, t) { const sag = 10 + 3 * Math.sin(t * 1.4 + x0); for (const [w, c] of [[wide + 3, '#0b0c0d'], [wide, tone]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0, y0 + (y1 - y0) * 0.55 + sag, x1, y1 - (y1 - y0) * 0.55 + sag, x1, y1); ctx.stroke(); } }
  function loose(ctx, x, y, t) { const w = Math.sin(t * 5 + x) * 3; ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y + 12, x + w, y + 20); ctx.stroke(); ctx.fillStyle = C.bad; ctx.fillRect(x + w - 4, y + 19, 8, 7); if (Math.sin(t * 13 + x * 3) > 0.8) { ctx.fillStyle = C.yellow; for (let i = 0; i < 4; i++) ctx.fillRect(x + w + Math.sin(i * 9 + t * 40) * 8, y + 30 + Math.cos(i * 5 + t * 31) * 5, 2, 2); } }
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); if (!render(ctx, S)) U.text(ctx, 'Filling the harbor', W / 2, 150, C.mute, 14, 'center'); const wrong = broken(S), now = SUPPLIERS[S.now], well = !wrong.length;
    Levels.pill(ctx, `${S.cargo.length} of ${FULL} aboard`, W - 12, 12, C.good, { align: 'right' }); Levels.pill(ctx, `${S.lost} lost`, W - 12, 42, S.lost ? C.bad : C.mute, { align: 'right' }); if (S.sent) Levels.pill(ctx, `${S.sent} sent`, W - 12, 72, C.yellow, { align: 'right' });
    if (!well) { ctx.fillStyle = '#0c0d0eb8'; ctx.fillRect(0, 106, W, 64); U.text(ctx, 'The game does not build', W / 2, 132, '#ffffff', 21, 'center'); U.text(ctx, S.door ? 'One file still calls ' + SUPPLIERS[S.door.to].name : `${wrong.length} ${wrong.length === 1 ? 'file still calls' : 'files still call'} ${SUPPLIERS[wrong[0].to].name}`, W / 2, 156, C.yellow, 14.5, 'center'); }
    // cables first, then what they plug into
    S.files.forEach((f, k) => { const [x, y, tw, th] = tile(k), mid = x + tw / 2; if (S.door) cable(ctx, mid, y + th, mid, DOOR[1], '#c9c2ae', 3, S.t); else if (f.to === S.now) { const [bx, by, bw] = maker(f.to); cable(ctx, mid, y + th, bx + 18 + (bw - 36) * k / 7, by, SUPPLIERS[f.to].tone, 3, S.t); } else loose(ctx, mid, y + th, S.t); });
    if (S.door) { const [x, y, dw, dh] = DOOR, [bx, by, bw] = maker(S.door.to), good = S.door.to === S.now; if (good) cable(ctx, x + dw / 2, y + dh, bx + bw / 2, by, now.tone, 6, S.t); else loose(ctx, x + dw / 2, y + dh, S.t); plate(ctx, DOOR, good ? '#2b2a22' : '#3a1720', good ? '#c9c2ae' : C.bad); if (S.door.work) plate(ctx, [x, y, Math.max(14, dw * S.door.work), dh], now.tone); U.text(ctx, good ? 'Your door: the only file that knows the supplier' : 'Your door: tap to open it', W / 2, y + 20, S.door.work > 0.5 ? C.bg : C.ink, 13.5, 'center'); }
    S.files.forEach((f, k) => { const b = tile(k), bad = wrong.includes(f); plate(ctx, b, bad ? '#3a1720' : C.bg2, bad ? C.bad : S.door ? '#c9c2ae66' : SUPPLIERS[f.to].tone); if (f.work) plate(ctx, [b[0], b[1], Math.max(14, b[2] * f.work), b[3]], now.tone); U.text(ctx, f.name, b[0] + b[2] / 2, b[1] + 21, f.work > 0.5 ? C.bg : C.ink, 13.5, 'center'); });
    SUPPLIERS.forEach((s, k) => { const b = maker(k), gone = S.gone.has(k), live = k === S.now; ctx.globalAlpha = live ? 1 : 0.55; plate(ctx, b, live ? '#1d2126' : C.bg2, live ? s.tone : C.line, live ? 2 : 1); U.text(ctx, s.name, b[0] + 12, b[1] + 24, gone ? C.mute : s.tone, 15); U.text(ctx, gone ? '' : s.rule === 'takes the root' ? (U.phone ? 'takes a root' : 'root of the product') : U.phone ? s.rule : `${s.rule} grip`, b[0] + b[2] - 12, b[1] + 24, live ? C.ink : C.mute, 12.5, 'right'); ctx.globalAlpha = 1; if (gone) { ctx.save(); ctx.translate(b[0] + 134, b[1] + 19); ctx.rotate(-0.07); plate(ctx, [-58, -12, 116, 24], '#2a1016', C.bad); U.text(ctx, 'Sold to a rival', 0, 5, C.bad, 13, 'center'); ctx.restore(); } });
    const last = S.now === SUPPLIERS.length - 1, can = well && !last; plate(ctx, SELL, can ? '#3a2a14' : C.bg2, can ? C.yellow : C.line); U.text(ctx, last ? 'No more suppliers' : `Sell ${now.name}`, SELL[0] + SELL[2] / 2, SELL[1] + 22, can ? C.yellow : C.mute, 13.5, 'center'); plate(ctx, AGAIN, C.bg2, '#c9c2ae'); U.text(ctx, S.door ? 'Start over, no door' : 'Start over with a door', AGAIN[0] + AGAIN[2] / 2, AGAIN[1] + 22, C.ink, 13.5, 'center');
    const force = holds(S), enough = force > needs(P), gx = TRACK[0] + S.grip * TRACK[2]; U.text(ctx, `${U.phone ? 'Grip' : 'Cargo grip'} ${S.grip.toFixed(2)}`, TRACK[0], TRACK[1] - 13, C.ink, 13.5); U.text(ctx, `holds ${force.toFixed(2)}`, TRACK[0] + TRACK[2], TRACK[1] - 13, enough ? C.good : C.bad, 13.5, 'right'); ctx.fillStyle = C.line; ctx.fillRect(TRACK[0], TRACK[1], TRACK[2], 4); ctx.fillStyle = now.tone; ctx.fillRect(TRACK[0], TRACK[1], S.grip * TRACK[2], 4); U.circle(ctx, gx, TRACK[1] + 2, 9, now.tone);
    if (S.hand) U.pointer(ctx, S.hand.x, S.hand.y);
    const sums = { averages: `(${S.grip.toFixed(2)} + ${DECK_GRIP}) / 2`, multiplies: `${S.grip.toFixed(2)} × ${DECK_GRIP}`, 'takes the root': `√(${S.grip.toFixed(2)} × ${DECK_GRIP})` }[now.rule], both = S.tally.none && S.tally.door ? ` Files opened after a sale: ${S.tally.none} without a door, ${S.tally.door} with one.` : '';
    U.captions = !well ? [{ color: C.bad, caption: `${SUPPLIERS[S.now - 1].name} went to a rival and the license ended. ${S.door ? 'Only the door knows its name, so you open one file.' : `${FILES.length} files call it by name, so you open ${FILES.length} files. Tap them.`}` }] : enough ? [{ color: now.tone, caption: `${now.name} ${now.rule} the grip of cargo and deck: ${sums} = ${force.toFixed(2)}. The ship leans up to ${P.sea}°, which needs ${needs(P).toFixed(2)}.${both}` }] : [{ color: C.bad, caption: `The game builds, and the cargo slides. ${now.name} ${now.rule} the grip: ${sums} = ${force.toFixed(2)}, and a lean of ${P.sea}° needs ${needs(P).toFixed(2)}. A door hides names, not behavior. Raise the grip.${both}` }];
  }

  define('renderware-and-middleware', {
    h: H, fidelity: 'playable', play: { controls: 'move, tap to drop', tap: 'Drop' },
    params: [{ k: 'sea', label: 'The ship leans up to', min: 0, max: 10, step: 1, v: 9, unit: '°' }],
    hint: 'Load the ship: move and tap, or use the Arrow keys and Space. Then sell Anvil, and open every red file to get the game back. It runs on Marble now, with the same numbers in every file, and the cargo goes into the sea: raise the grip until it stays. Start over with a door in front of the supplier and sell it again. You open one file this time, and you still have to tune.',
    modelNote: 'The suppliers are invented. Their three rules are the defaults of real libraries: PhysX averages the friction of two surfaces, Bullet multiplies it, and Jolt takes the square root of the product. All three run on one small solver here, so real suppliers differ in more ways than this. In the story of the lesson, EA said it would go on licensing RenderWare. Here the license simply ends. Opening a file takes half a second, and in a real project it can take weeks.',
    init, update, draw,
  });
})();
