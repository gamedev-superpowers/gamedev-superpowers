// needs: glow
// Designing melee enemies: eight birds in the rain want one sandwich, and you hold the umbrella. A bird needs attack tokens
// before it may step inside the inner circle: a duckling one, a goose two, the swan four. A second rule keeps their pecks
// apart in time. The strip under the picture shows every peck that is coming, so you can see two that no umbrella can answer.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const W = U.W, VIEW = 384, PANEL = 196, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const turnBy = (from, to) => ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

  // ---------------------------------------------------------------- the rules. The picture and the bot's minute use the same code
  const KINDS = [
    { name: 'duckling', weight: 1, wind: 0.75, bite: 1, size: 0.62, speed: 2.6, color: '#ffd447' },
    { name: 'goose', weight: 2, wind: 0.95, bite: 1, size: 1, speed: 2.9, color: '#b9a58c' },
    { name: 'swan', weight: 4, wind: 1.35, bite: 2, size: 1.42, speed: 2.4, color: '#f8f6ea' },
  ];
  const FLOCK = [2, 1, 0, 1, 0, 0, 1, 0], ALL = FLOCK.reduce((sum, k) => sum + KINDS[k].weight, 0);
  const OUTER = 3.35, INNER = 1.75, SHIELD = 0.8, BITES = 6;
  function newFight(seed) {
    const random = U.rng(seed);
    return { t: 0, random, turn: random() * TAU, news: [], birds: FLOCK.map((kind, i) => ({ i, kind, a: i / FLOCK.length * TAU + random() * 0.4, r: OUTER + 1 + random(), mode: 'wait', since: 0, t: 0, ready: 0.5 + random() * 1.5, last: -random() * 5, impact: 0, hiss: random() * 4 })), free: [0, 0, 0] };
  }
  const holds = (b) => b.mode === 'go' || b.mode === 'near' || b.mode === 'wind';
  const used = (f) => f.birds.reduce((sum, b) => sum + (holds(b) ? KINDS[b.kind].weight : 0), 0);
  // rule: { tokens, gap, lively }. aim is where the umbrella points.
  function stepFight(f, dt, rule, aim) {
    f.t += dt; const waiting = f.birds.filter((b) => b.mode === 'wait').sort((a, b) => a.a - b.a);
    if (rule.lively) f.turn += dt * 0.22;
    // Whoever has waited longest is first. If it does not fit yet, nobody jumps the line, so the swan gets its turn too.
    // Without a limit nobody rests and no kind of attack has a cooldown.
    const all = rule.tokens >= ALL, line = waiting.filter((b) => (all ? f.t > b.last + 0.4 : f.t > b.ready && f.t > f.free[b.kind]) && KINDS[b.kind].weight <= rule.tokens && b.r < OUTER + 0.5).sort((a, b) => a.last - b.last);
    for (const b of line) { if (used(f) + KINDS[b.kind].weight > rule.tokens) break; go(b, 'go'); }
    const anchor = waiting.length ? waiting[0].a - turnBy(f.turn, waiting[0].a) : 0;
    for (const b of f.birds) {
      const kind = KINDS[b.kind]; b.t += dt; b.walk = 0;
      if (b.mode === 'wait') {
        const place = waiting.indexOf(b), want = anchor + place / waiting.length * TAU, off = turnBy(b.a, want), pace = clamp(off * 1.6, -0.8, 0.8) * (rule.lively || Math.abs(off) > 0.35 ? 1 : 0);
        b.a += pace * dt; const far = OUTER + (rule.lively ? 0.3 * Math.sin(f.t * 1.1 + b.i * 2.4) : 0); b.r += clamp(far - b.r, -1.6, 1.6) * Math.min(1, dt * 2.4); b.walk = Math.abs(pace) * b.r * 0.6 + Math.abs(far - b.r) * 0.8;
        if (rule.lively && f.t > b.hiss) { if (b.hissing) { b.hissing = false; b.hiss = f.t + 1.5 + f.random() * 3.5; } else { b.hissing = true; b.hiss = f.t + 0.7 + f.random() * 0.5; } } if (!rule.lively) b.hissing = false;
      } else if (b.mode === 'go') { b.hissing = false; b.r -= kind.speed * dt; b.walk = kind.speed; if (b.r <= INNER) { b.r = INNER; go(b, 'near'); } }
      if (b.mode === 'near') { // it may start when its peck lands apart from every other peck
        const at = f.t + kind.wind; if (f.birds.every((q) => q === b || q.mode !== 'wind' || Math.abs(q.impact - at) >= rule.gap - 1e-6)) { b.impact = at; go(b, 'wind'); f.news.push({ k: 'wind', b }); }
      } else if (b.mode === 'wind' && f.t >= b.impact) {
        const blocked = Math.abs(turnBy(aim, b.a)) < SHIELD; f.news.push({ k: blocked ? 'block' : 'bite', b, at: f.t }); release(f, b); go(b, blocked ? 'reel' : 'back');
      } else if (b.mode === 'reel') { b.r = Math.min(OUTER, b.r + 5.5 * dt * Math.exp(-b.t * 2.5)); if (b.t > 0.95) go(b, 'wait'); }
      else if (b.mode === 'back') { if (b.t > 0.28) { b.r += 2.4 * dt; b.walk = 2.4; } if (b.r > OUTER) go(b, 'wait'); }
    }
    // nobody stands inside anybody
    for (const b of f.birds) for (const q of f.birds) if (q.i > b.i && Math.abs(q.r - b.r) < 0.7) { const off = turnBy(b.a, q.a), room = 0.42 * (KINDS[b.kind].size + KINDS[q.kind].size) / Math.max(b.r, 1), push = room - Math.abs(off); if (push > 0) { const s = off < 0 ? -1 : 1; if (b.mode !== 'wind') b.a -= s * push * 0.5 * Math.min(1, dt * 12); if (q.mode !== 'wind') q.a += s * push * 0.5 * Math.min(1, dt * 12); } }
  }
  const go = (b, mode) => { b.mode = mode; b.t = 0; };
  function release(f, b) { b.last = f.t; b.ready = f.t + 1.8 + f.random() * 1.3; f.free[b.kind] = f.t + 0.8; }
  // The bot answers one peck at a time, the one that lands first. It needs time to pick it, longer when more birds are
  // close, and then time to turn. So do you.
  function botAim(f, bot, aim, dt) {
    if (bot.at && (bot.at.mode !== 'wind' || bot.at.impact !== bot.due)) bot.at = null;
    if (!bot.at) { let next = null; for (const b of f.birds) if (b.mode === 'wind' && (!next || b.impact < next.impact)) next = b; if (next) { bot.at = next; bot.due = next.impact; bot.wait = 0.06 + 0.05 * f.birds.filter(holds).length; } }
    if (!bot.at || (bot.wait -= dt) > 0) return aim;
    return aim + clamp(turnBy(aim, bot.at.a), -9 * dt, 9 * dt);
  }
  function minute(rule) {
    let bites = 0, pecks = 0, busy = 0; const f = newFight(3), bot = {}, dt = 1 / 60, long = 180; let aim = 0;
    while (f.t < long) { aim = botAim(f, bot, aim, dt); stepFight(f, dt, rule, aim); busy += f.birds.filter(holds).length * dt; for (const n of f.news) if (n.k !== 'wind') { pecks++; if (n.k === 'bite') bites += KINDS[n.b.kind].bite; } f.news.length = 0; }
    return { bites: bites / long * 60, pecks: pecks / long * 60, busy: busy / long };
  }

  // ---------------------------------------------------------------- shapes
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  function horn(solid, from, way, length, r0, r1, bend, tint, { n = 8, rings = 7, flat = 1, belly = 0 } = {}) {
    const right = V().crossVectors(way, bend).normalize(), p = from.clone(), dir = way.clone().normalize(), loops = [];
    for (let j = 0; j <= rings; j++) {
      const u = j / rings, r = lerp(r0, r1, u) + belly * Math.sin(u * Math.PI), up = V().crossVectors(right, dir).normalize(), loop = [];
      for (let k = 0; k < n; k++) { const a = k / n * TAU, out = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(right, Math.sin(a) / flat).normalize(); loop.push([p.clone().addScaledVector(up, Math.cos(a) * r).addScaledVector(right, Math.sin(a) * r * flat).toArray(), out.toArray()]); }
      loops.push(loop); p.addScaledVector(dir, length / rings); dir.addScaledVector(bend, 1 / rings).normalize();
    }
    const paint = (j) => (Array.isArray(tint[0]) ? tint[Math.min(tint.length - 1, Math.floor(j / rings * tint.length))] : tint);
    for (let j = 0; j < rings; j++) for (let k = 0; k < n; k++) { const a = loops[j][k], b = loops[j][(k + 1) % n], c = loops[j + 1][(k + 1) % n], d = loops[j + 1][k]; for (const q of [a, b, c, a, c, d]) solid.push(q[0], q[1], paint(j), 0); }
    for (const [loop, face, tone] of [[loops[rings], dir.toArray(), paint(rings - 1)], [loops[0], way.clone().negate().toArray(), paint(0)]]) for (let k = 1; k + 1 < n; k++) for (const q of [loop[0], loop[k], loop[k + 1]]) solid.push(q[0], face, tone, 0);
    return solid;
  }
  function blob(solid, x, y, z, rx, ry, rz, tint, paint, glow = 0) {
    const ball = new T.SphereGeometry(1, 20, 14).toNonIndexed().attributes.position, n = V();
    for (let i = 0; i < ball.count; i++) { const at = [ball.getX(i), ball.getY(i), ball.getZ(i)]; n.set(at[0] / rx, at[1] / ry, at[2] / rz).normalize(); solid.push([x + at[0] * rx, y + at[1] * ry, z + at[2] * rz], n.toArray(), paint ? paint(...at) : tint, glow); }
    return solid;
  }
  const INK = light('#17120f'), ORANGE = light('#ff8a1e'), LOOKS = [{ body: light('#ffb21c'), low: light('#ffd766'), wing: light('#f39a12'), tip: light('#d99412'), beak: light('#ff8a2a') }, { body: light('#9c8570'), low: light('#e6dccb'), wing: light('#7d6956'), tip: light('#4a3d33'), beak: ORANGE }, { body: light('#f4f3ee'), low: light('#ffffff'), wing: light('#ffffff'), tip: light('#d9e0e8'), beak: light('#ff7a1a') }];
  const birdShapes = LOOKS.map((look, kind) => ({
    body: () => { const s = blob(new Glow.Solid(), 0, 0.46, 0, 0.29, 0.26, 0.45, look.body, (x, y) => (y < -0.15 ? look.low : look.body)); for (let k = -2; k < 3; k++) horn(s, V(k * 0.05, 0.50, -0.32), V(k * 0.16, 0.42, -1), 0.34, 0.07, 0.03, V(0, 0.35, 0), kind === 1 ? look.tip : look.body, { flat: 1.4 }); return s; },
    wing: () => { const s = blob(new Glow.Solid(), 0.24, 0, 0.02, 0.32, 0.055, 0.19, look.wing); for (let k = 0; k < 7; k++) { const a = -0.12 - k * 0.19, long = kind ? 0.74 - k * 0.055 : 0.36 - k * 0.03; horn(s, V(0.30 - k * 0.035, -0.004 * k, -0.02 - k * 0.012), V(Math.cos(a), 0, Math.sin(a)), long, 0.045, 0.025, V(0, -0.12, -0.1), [look.wing, look.wing, look.tip], { flat: 2.1, n: 6 }); } return s; },
    head: () => { const s = blob(new Glow.Solid(), 0, 0, 0.02, 0.115, 0.115, 0.15, kind === 1 ? light('#6b5848') : look.body); for (const k of [-1, 1]) { blob(s, k * 0.088, 0.035, 0.08, 0.026, 0.030, 0.026, INK); s.move(k * 0.082, 0.085, 0.085, k * 0.4).box(0, 0, 0, 0.02, 0.02, 0.09, INK, { bevel: 0.006 }); s.move(); } if (kind === 2) blob(s, 0, 0.055, 0.135, 0.035, 0.04, 0.035, INK); return s; },
    beak: () => horn(new Glow.Solid(), V(0, 0.02, 0.12), V(0, -0.12, 1), 0.23, 0.06, 0.022, V(0, -0.05, 0), kind === 2 ? [look.beak, look.beak, INK] : look.beak, { flat: 1.25 }),
    jaw: () => horn(new Glow.Solid(), V(0, 0, 0), V(0, -0.05, 1), 0.19, 0.04, 0.016, V(0, 0.05, 0), look.beak, { flat: 1.2 }),
    foot: () => { const s = horn(new Glow.Solid(), V(0, 0.26, 0), V(0, -1, 0.05), 0.25, 0.028, 0.024, V(0, 0, 0.01), ORANGE); for (const a of [-0.45, 0, 0.45]) horn(s, V(0, 0.02, -0.02), V(Math.sin(a), 0, Math.cos(a)), 0.2, 0.026, 0.02, V(0, -0.02, 0), ORANGE, { flat: 1.8 }); return s; },
    bead: () => blob(new Glow.Solid(), 0, 0, 0, 1, 1, 1, kind === 1 ? light('#6b5848') : look.body),
  }));
  const COAT = light('#ffae08'), COAT2 = light('#fff3d0'), SKIN = light('#ffcaa0'), BOOT = light('#2f6fb0'), RED = light('#ff3b30'), RED2 = light('#d81f22'), CRUST = light('#c98a45'), BREAD = light('#fff0cf');
  const things = {
    coat: () => { const s = new Glow.Solid(); s.turned([[0.36, 0.22], [0.37, 0.27], [0.27, 0.62], [0.19, 0.86], [0, 0.9]], 22, [COAT2, COAT, COAT, COAT]); for (let k = 0; k < 3; k++) blob(s, 0, 0.42 + k * 0.14, 0.325 - k * 0.055, 0.022, 0.022, 0.018, INK); return s; },
    hood: () => { const s = blob(new Glow.Solid(), 0, 0, 0, 0.235, 0.245, 0.235, COAT); horn(s, V(0, 0.17, -0.06), V(0, 0.8, -1), 0.22, 0.11, 0.015, V(0, -0.5, -0.2), COAT); blob(s, 0, -0.02, 0.075, 0.175, 0.175, 0.185, SKIN); for (const k of [-1, 1]) { blob(s, k * 0.065, 0.0, 0.250, 0.022, 0.032, 0.016, INK); blob(s, k * 0.105, -0.055, 0.225, 0.032, 0.020, 0.012, light('#ff8f7a')); } horn(s, V(-0.03, -0.07, 0.255), V(1, -0.3, 0.1), 0.06, 0.008, 0.008, V(0, 0.8, 0), INK); horn(s, V(-0.12, 0.10, 0.19), V(1, 0.2, 0.5), 0.26, 0.03, 0.03, V(0, -0.35, -0.9), light('#7a3b1c')); return s; },
    boot: () => { const s = horn(new Glow.Solid(), V(0, 0.3, 0), V(0, -1, 0), 0.24, 0.075, 0.08, V(0, 0, 0.01), BOOT); return blob(s, 0, 0.065, 0.05, 0.095, 0.075, 0.14, BOOT); },
    arm: () => horn(new Glow.Solid(), V(), V(1, 0, 0), 1, 0.075, 0.07, V(0, 0.001, 0), [COAT, COAT, COAT, COAT, SKIN]),
    canopy: () => {
      const s = new Glow.Solid(), n = 8, q = 5, R = 0.98, at = (a, u) => { const f = (a * n) % 1, sag = 1 - 0.055 * Math.sin(f * Math.PI) * u, r = R * Math.sin(u * 1.18) / Math.sin(1.18) * sag; return [Math.cos(a * TAU) * r, 0.46 * (Math.cos(u * 1.35) - 1) / (1 - Math.cos(1.35)) * 0.85 + 0.02 * Math.sin(f * Math.PI) * u, Math.sin(a * TAU) * r]; };
      for (let k = 0; k < n * q; k++) for (let j = 0; j < 7; j++) { const a = k / n / q, b = (k + 1) / n / q, tint = Math.floor(k / q) % 2 ? RED : RED2; s.middle = [0, -1.4, 0]; const list = [at(a, j / 7), at(b, j / 7), at(b, (j + 1) / 7), at(a, (j + 1) / 7)]; s.face(j ? list : [list[0], list[2], list[3]], tint); }
      s.middle = [0, 0, 0]; for (let k = 0; k < n; k++) { const e = at(k / n + 1e-5, 1); blob(s, e[0], e[1], e[2], 0.022, 0.022, 0.022, BREAD); } horn(s, V(0, 0, 0), V(0, 1, 0), 0.16, 0.025, 0.012, V(0, 0, 0.001), INK); horn(s, V(0, 0, 0), V(0, -1, 0), 1.0, 0.018, 0.018, V(0, 0, 0.001), light('#c9b28e')); return s;
    },
    slice: () => { const s = new Glow.Solid(); s.box(0, 0, 0, 0.30, 0.055, 0.26, BREAD, { bevel: 0.02 }); s.box(0, 0.045, 0, 0.31, 0.03, 0.27, light('#6cc24a'), { bevel: 0.012 }); s.box(0, 0.075, 0, 0.29, 0.03, 0.25, light('#ff6a5a'), { bevel: 0.012 }); s.box(0, 0.125, 0, 0.30, 0.055, 0.26, BREAD, { bevel: 0.02 }); s.box(0, 0.155, 0, 0.30, 0.012, 0.26, CRUST, { bevel: 0.004 }); return s; },
  };
  function square() {
    const s = new Glow.Solid(), iron = light('#1c2530'), wood = light('#8a5a34'), stone = light('#5a6472');
    for (const [x, z] of [[-4.5, -3.9], [5.6, -4.6]]) { s.turned([[0.24, 0], [0.2, 0.16], [0.09, 0.28], [0.06, 0.5], [0.05, 3.0], [0.11, 3.06], [0.05, 3.12]], 12, iron, { x, z }); s.move(x, 3.4, z).box(0, 0, 0, 0.30, 0.46, 0.30, light('#ff8f38'), { glow: 3.4, bevel: 0.03, top: 1 }); s.box(0, 0.30, 0, 0.44, 0.12, 0.44, iron, { bevel: 0.04, top: 0.5 }); s.box(0, -0.26, 0, 0.36, 0.06, 0.36, iron, { bevel: 0.02 }); for (const a of [-1, 1]) for (const b of [-1, 1]) s.box(a * 0.16, 0, b * 0.16, 0.03, 0.5, 0.03, iron, { bevel: 0.005 }); s.move(); }
    s.move(1.6, 0, -5.0, -0.12); for (let k = 0; k < 4; k++) s.box(0, 0.5, 0.06 + k * 0.13, 1.9, 0.045, 0.10, wood, { bevel: 0.015 }); for (let k = 0; k < 3; k++) s.box(0, 0.72 + k * 0.16, -0.05 - k * 0.03, 1.9, 0.11, 0.04, wood, { bevel: 0.015 }); for (const x of [-0.8, 0.8]) { s.box(x, 0.25, 0.25, 0.07, 0.5, 0.5, iron, { bevel: 0.02 }); s.box(x, 0.65, -0.06, 0.06, 0.9, 0.06, iron, { bevel: 0.02 }); } s.move();
    for (let x = -13; x < 13; x += 1.15) s.box(x, 0.10, -6.5, 1.10, 0.22, 0.42, stone, { bevel: 0.04 });
    for (let x = -13; x < 13; x += 0.36) s.box(x, 0.62, -6.62, 0.035, 0.9, 0.035, iron, { bevel: 0.008 }); for (const y of [0.32, 1.02]) s.box(0, y, -6.62, 26, 0.05, 0.05, iron, { bevel: 0.01 }); for (let x = -12.6; x < 13; x += 2.52) { s.box(x, 0.66, -6.62, 0.11, 1.1, 0.11, iron, { bevel: 0.02 }); blob(s, x, 1.27, -6.62, 0.09, 0.09, 0.09, iron); }
    return s;
  }
  function leaves() {
    const s = new Glow.Solid(), random = U.rng(21), tints = ['#ff7a1a', '#ffb02e', '#e0431b', '#c9601c'].map((c) => light(c, 0.8));
    for (let k = 0; k < 130; k++) { const a = random() * TAU, r = 1.1 + 6.4 * Math.sqrt(random()), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85, turn = random() * TAU, size = 0.09 + random() * 0.07, tint = tints[k % 4], tilt = (random() - 0.5) * 0.05; s.middle = [x, -1, z]; const at = (b, q) => [x + Math.cos(turn + b) * size * q, 0.014 + tilt * Math.cos(b), z + Math.sin(turn + b) * size * q]; for (let j = 0; j < 5; j++) { const b = (j - 2) * 0.75; s.face([[x, 0.018, z], at(b - 0.32, 0.55), at(b, j === 2 ? 1.25 : 1)], tint); s.face([[x, 0.018, z], at(b, j === 2 ? 1.25 : 1), at(b + 0.32, 0.55)], tint); } }
    s.middle = [0, 0, 0]; return s;
  }

  // ---------------------------------------------------------------- the wet square
  const GROUND_V = 'varying vec3 vSpot; varying vec4 vClip; void main() { vSpot = (modelMatrix * vec4(position, 1.0)).xyz; vClip = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); gl_Position = vClip; }';
  const GROUND = `${Glow.NOISE} varying vec3 vSpot; varying vec4 vClip; uniform sampler2D uMirror; uniform float uTime, uAll; uniform vec4 uBird[8]; uniform vec4 uMore[8]; uniform vec3 uLamp[2]; uniform vec3 uAim;
    vec2 drops(vec2 p, float size, float speed) { vec2 i = floor(p / size), sum = vec2(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = i + vec2(x, y); float n = hash(c), t = uTime * speed + n * 9.0, k = floor(t), u = fract(t); vec2 at = (c + 0.15 + 0.7 * vec2(hash(c + k * 3.1), hash(c + k * 5.3 + 7.0))) * size, d = p - at; float r = length(d), w = r - u * size * 0.62; sum += d / (r + 1e-3) * sin(w * 62.0 / size * 0.35) * exp(-w * w * 260.0 / size) * (1.0 - u) * (1.0 - u); } return sum; }
    void main() {
      vec2 p = vSpot.xz; float edge = smoothstep(-6.2, -6.35, p.y);
      vec2 g = p / vec2(0.46, 0.34); g.x += 0.5 * mod(floor(g.y), 2.0) + 0.12 * (noise(p * 2.0) - 0.5); vec2 i = floor(g), f = fract(g) - 0.5; vec2 q = abs(f) * vec2(1.0, 1.0); float d = max(q.x, q.y), stone = smoothstep(0.49, 0.40, d); vec2 slope = f * smoothstep(0.18, 0.5, d) * 0.9 + (vec2(hash(i), hash(i + 5.0)) - 0.5) * 0.12;
      float pool = smoothstep(0.50, 0.60, fbm(p * 0.42 + 3.7) + 0.05 * (1.0 - stone)); vec2 ring = drops(p, 0.62, 1.3) + 0.7 * drops(p + 3.3, 0.37, 1.7);
      vec2 bend = mix(slope * 0.55 + 0.05 * (vec2(noise(p * 40.0), noise(p * 40.0 + 9.0)) - 0.5), vec2(0.0), pool) + ring * mix(0.05, 0.22, pool); vec3 N = normalize(vec3(-bend.x, 1.0, -bend.y)), V = normalize(cameraPosition - vSpot);
      vec3 base = mix(vec3(0.030, 0.036, 0.052), vec3(0.085, 0.092, 0.115), stone * (0.55 + 0.45 * hash(i + 2.0))); base *= mix(1.0, 0.45, pool); base = mix(base, vec3(0.01, 0.02, 0.02), edge);
      vec3 c = base * vec3(0.55, 0.72, 1.05) * 0.85; for (int k = 0; k < 2; k++) { vec3 L = uLamp[k] - vSpot; float m = dot(L, L); L /= sqrt(m); vec3 tone = vec3(1.0, 0.46, 0.15) * (k == 0 ? 32.0 : 24.0); c += base * tone * max(dot(N, L), 0.0) / (m + 1.5); vec3 h = normalize(L + V); c += tone * 0.012 * pow(max(dot(N, h), 0.0), mix(60.0, 260.0, pool)) * (1.0 - edge); }
      vec2 at = vClip.xy / vClip.w * 0.5 + 0.5; at.y = 1.0 - at.y; vec2 off = bend * vec2(0.16, -0.30); vec3 m = vec3(0.0); float wide = mix(0.020, 0.0015, pool); for (int k = 0; k < 5; k++) { float s = float(k) - 2.0; m += texture2D(uMirror, clamp(at + off + vec2(0.0, s * wide), 0.002, 0.998)).rgb * (3.0 - abs(s)); } m /= 9.0;
      c += m * mix(0.30, 0.78, pool) * (1.0 - edge) * mix(0.5, 1.0, stone);
      // chalk: the two circles, and the light under a bird that holds tokens
      float r = length(p), a = atan(p.y, p.x), chalk = 0.55 + 0.45 * noise(p * 26.0); float inner = smoothstep(0.035, 0.012, abs(r - ${(INNER + 0.32).toFixed(2)})), outer = smoothstep(0.03, 0.01, abs(r - ${OUTER.toFixed(2)})) * step(0.0, sin(a * 36.0)); c += (inner * 0.42 + outer * 0.16) * chalk * vec3(0.9, 0.95, 1.0) * (1.0 - 0.7 * uAll);
      float open = smoothstep(0.86, 0.72, abs(mod(a - uAim.x + 3.14159, 6.28318) - 3.14159)) * smoothstep(0.55, 0.9, r) * smoothstep(${(INNER + 0.30).toFixed(2)}, ${(INNER + 0.1).toFixed(2)}, r); c += open * vec3(1.0, 0.16, 0.10) * 0.10;
      for (int k = 0; k < 8; k++) { vec4 b = uBird[k]; vec4 o = uMore[k]; vec2 e = p - b.xy; float s = length(e), size = b.z; c *= 1.0 - 0.62 * smoothstep(0.62 * size, 0.12 * size, length(e * vec2(1.0, 1.2))) * (1.0 - o.z); if (b.w > 0.0) { vec3 tone = mix(vec3(1.0, 0.70, 0.18), vec3(1.0, 0.20, 0.10), o.y); float way = fract(atan(e.x, -e.y) / 6.28318 + 0.5), arc = o.x > 0.0 ? step(way, o.x) : 1.0; c += b.w * tone * (smoothstep(0.055, 0.02, abs(s - 0.66 * size)) * (0.35 + 1.5 * arc) + 0.20 * smoothstep(0.66 * size, 0.0, s)); } }
      c *= 1.0 - 0.55 * smoothstep(0.55, 0.1, r); float far = smoothstep(7.0, 13.0, length(p)); c = mix(c, vec3(0.012, 0.020, 0.040), far); gl_FragColor = vec4(c, 1.0);
    }`;
  const NIGHT = 'uniform float uTime; void main() { vec3 c = mix(vec3(0.020, 0.034, 0.066), vec3(0.008, 0.014, 0.030), vAt.y); for (int k = 0; k < 9; k++) { float f = float(k); vec2 at = vec2(hash(vec2(f, 1.0)), 0.90 + 0.09 * hash(vec2(f, 2.0))); float d = length((vAt - at) * vec2(1.66, 1.0)); c += vec3(1.0, 0.55, 0.2) * smoothstep(0.030, 0.026, d) * 0.25; } gl_FragColor = vec4(c, 1.0); }';
  const GRADE = 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.46); c *= 1.0 - dot(q, q) * 1.0; float l = dot(c, vec3(0.3, 0.6, 0.1)); return max(mix(vec3(l) * vec3(0.92, 0.98, 1.1), c, 1.12), 0.0); }';

  const EYE = [0, 6.9, 7.7], LOOK = [0, 0.32, -0.12], LENS = 35.5, LAMPS = [[-4.5, 3.4, -3.9], [5.6, 3.4, -4.6]];
  let stage = null;
  function open() {
    if (stage || !T) return stage;
    const view = Glow.view({ grade: GRADE }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60); camera.position.set(...EYE); camera.lookAt(...LOOK); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const time = { value: 0 }; scene.add(Glow.cover(NIGHT, { uTime: time }), new T.HemisphereLight(0x8fb4e8, 0x28303c, 1.15));
    for (const [k, at] of LAMPS.entries()) { const l = new T.PointLight(0xff9a48, k ? 60 : 75, 22, 1.7); l.position.set(at[0], at[1], at[2] + 0.4); scene.add(l); } const key = new T.DirectionalLight(0xcfe0ff, 1.15); key.position.set(2.5, 6, 5); scene.add(key);
    const wet = { rough: 0.42, grain: 0.10, rim: [0.10, 0.16, 0.30] }, plume = Glow.clay({ ...wet, rough: 0.72, grain: 0.16, scale: 9 }), shiny = Glow.clay({ ...wet, rough: 0.28, side: T.DoubleSide, rim: [0.16, 0.13, 0.16] }), stony = Glow.clay({ ...wet, rough: 0.5, grain: 0.3 });
    const mesh = (g, m = plume) => { const q = new T.Mesh(g, m); q.frustumCulled = false; return q; };
    const mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }), back = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60); back.matrixAutoUpdate = back.matrixWorldAutoUpdate = false;
    // The mirror sees the square from below the ground. Its picture is upside down, so that faces keep their front side.
    const down = new T.Matrix4().makeScale(1, -1, 1); back.matrixWorld.copy(down).multiply(camera.matrixWorld); back.matrixWorldInverse.copy(back.matrixWorld).invert(); back.projectionMatrix.copy(camera.projectionMatrix).multiply(down); back.projectionMatrixInverse.copy(back.projectionMatrix).invert();
    const flat = new T.PlaneGeometry(60, 40); flat.rotateX(-Math.PI / 2); const ground = new T.Mesh(flat, new T.ShaderMaterial({ vertexShader: GROUND_V, fragmentShader: GROUND, uniforms: { uMirror: { value: mirror.texture }, uTime: time, uAll: { value: 0 }, uAim: { value: V() }, uLamp: { value: LAMPS.map((p) => V(...p)) }, uBird: { value: new Float32Array(32) }, uMore: { value: new Float32Array(32) } } })); scene.add(ground, mesh(square().build(), stony), mesh(leaves().build(), Glow.clay({ ...wet, rough: 0.5, side: T.DoubleSide })));
    const geo = birdShapes.map((shapes) => Object.fromEntries(Object.entries(shapes).map(([k, make]) => [k, make().build()])));
    const birds = FLOCK.map((kind) => {
      const g = geo[kind], root = new T.Group(), body = new T.Group(), head = new T.Group(), jaw = mesh(g.jaw); body.add(mesh(g.body)); head.add(mesh(g.head), mesh(g.beak), jaw); jaw.position.set(0, -0.045, 0.12);
      const wings = [1, -1].map((side) => { const pivot = new T.Group(), w = mesh(g.wing); pivot.scale.x = side; pivot.position.set(side * 0.20, 0.58, 0.12); pivot.add(w); body.add(pivot); return w; }), feet = [1, -1].map(() => { const f = mesh(g.foot); root.add(f); return f; });
      const neck = new T.InstancedMesh(g.bead, plume, 12); neck.frustumCulled = false; root.add(body, head, neck); root.scale.setScalar(KINDS[kind].size); scene.add(root); return { root, body, head, jaw, wings, feet, neck, now: null };
    });
    const t = Object.fromEntries(Object.entries(things).map(([k, make]) => [k, make().build()])), child = new T.Group(), hood = mesh(t.hood, shiny), boots = [1, -1].map((s) => { const b = mesh(t.boot, shiny); b.position.set(s * 0.13, 0, 0); return b; }), arms = [0, 1].map(() => mesh(t.arm, shiny)), umbrella = mesh(t.canopy, shiny), lunch = Array.from({ length: BITES / 2 }, () => mesh(t.slice)); hood.position.y = 1.02; child.add(mesh(t.coat, shiny), hood, ...boots); scene.add(child, umbrella, ...arms, ...lunch);
    const lines = Glow.lines(260, W, VIEW), dots = Glow.sprites(520); scene.add(lines, dots);
    return (stage = { view, scene, camera, back, mirror, ground, time, birds, child, hood, boots, arms, umbrella, lunch, lines, dots });
  }
  const project = (x, y, z) => { const q = V(x, y, z).project(stage.camera); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * VIEW]; };
  function onGround(x, y) { const d = V(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(stage.camera).sub(stage.camera.position), k = -stage.camera.position.y / d.y; return [stage.camera.position.x + d.x * k, stage.camera.position.z + d.z * k]; }

  // ---------------------------------------------------------------- posing
  // [head height, head reach, control height, control reach, wing sweep, wing lift, jaw, lean]
  const POSES = { rest: [1.06, 0.44, 0.92, 0.18, 1.42, 0.05, 0.02, 0], look: [1.12, 0.40, 0.98, 0.16, 1.42, 0.05, 0, -0.05], hiss: [0.62, 1.02, 0.52, 0.62, 0.95, 0.22, 0.42, 0.16], near: [0.90, 0.72, 0.98, 0.34, 0.95, 0.20, 0.12, 0.05], wind: [1.42, -0.02, 1.02, 0.62, -0.05, 0.75, 0.35, -0.26], peck: [0.66, 1.52, 0.72, 0.95, 0.75, 0.35, 0.0, 0.30], reel: [1.20, -0.20, 0.80, 0.40, -0.1, 0.9, 0.5, -0.62] };
  const X = T && V(1, 0, 0), Y = T && V(0, 1, 0), tmp = T && V(), one = T && new T.Matrix4();
  function poseBird(rig, b, t, dt, shown) {
    const kind = KINDS[b.kind], x = Math.cos(b.a) * b.r, z = Math.sin(b.a) * b.r, long = [0.72, 1, 1.32][b.kind]; rig.root.position.set(x, 0, z); rig.root.rotation.y = Math.atan2(-x, -z) + (b.mode === 'wait' && b.walk > 0.25 && !b.hissing ? 0.45 * (shown.side || 1) : 0) + (b.mode === 'back' && b.t > 0.28 ? Math.PI * ease((b.t - 0.28) * 4) : 0);
    const name = b.mode === 'wind' ? (b.t > kind.wind - 0.09 ? 'peck' : 'wind') : b.mode === 'back' && b.t < 0.2 ? 'peck' : b.mode === 'reel' ? 'reel' : b.mode === 'near' || b.mode === 'go' ? 'near' : b.hissing ? 'hiss' : 'rest', want = POSES[name], rate = name === 'peck' ? 34 : name === 'wind' ? 9 : 11; rig.now = rig.now ? rig.now.map((v, k) => toward(v, want[k], rate, dt)) : [...want];
    const [hy, hz, cy, cz, sweep, lift, jaw, lean] = rig.now, step = shown.walk * 7 / kind.size, busy = Math.min(1, b.walk / 1.2), flap = name === 'wind' ? 0.16 * Math.sin(t * 24) : name === 'reel' ? 0.55 * Math.sin(t * 30) : name === 'hiss' ? 0.08 * Math.sin(t * 18) : 0, hop = name === 'reel' ? Math.sin(Math.min(1, b.t / 0.5) * Math.PI) * 0.5 : name === 'peck' ? 0.08 : 0, roll = 0.10 * Math.sin(step) * busy;
    rig.body.position.y = hop; rig.body.rotation.set(-lean * -1, 0, roll); rig.wings.forEach((w) => { w.rotation.set(0, sweep, lift + flap, 'YZX'); });
    const push = name === 'peck' ? 0.42 : 0, base = [0.60 + hop - lean * 0.2, 0.34 + push * 0.3], head = [0.60 + (hy - 0.60) * long + hop, hz * lerp(1, long, 0.4) + push], mid = [0.60 + (cy - 0.60) * long + hop, cz * lerp(1, long, 0.4) + 0.24 + push * 0.6];
    for (let k = 0; k < 12; k++) { const u = k / 11, v = 1 - u, y = v * v * base[0] + 2 * v * u * mid[0] + u * u * head[0], zz = v * v * base[1] + 2 * v * u * mid[1] + u * u * head[1], r = lerp(0.17, 0.082, Math.min(1, u * 1.5)); one.makeScale(r, r, r).setPosition(roll * -0.4 * u, y, zz); rig.neck.setMatrixAt(k, one); } rig.neck.instanceMatrix.needsUpdate = true;
    rig.head.position.set(roll * -0.4, head[0], head[1]); rig.head.rotation.x = name === 'peck' ? 0.5 : name === 'wind' ? 0.35 : name === 'hiss' ? 0.1 : 0.12; rig.head.scale.setScalar(b.kind === 0 ? 1.45 : 1); rig.jaw.rotation.x = jaw;
    rig.feet.forEach((foot, k) => { const phase = step + k * Math.PI; foot.position.set((k ? -1 : 1) * 0.13, Math.max(0, Math.sin(phase)) * 0.10 * busy + hop, Math.cos(phase) * 0.13 * busy); foot.rotation.x = name === 'reel' ? -0.6 : 0; });
  }

  // ---------------------------------------------------------------- the picture
  const FEATHER = [light('#ffc94a'), light('#cbb79d'), light('#ffffff')], RAIN = [0.55, 0.72, 1.0], CRUMB = light('#ffd9a0');
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const f = S.fight, t = S.t, dt = S.lag; S.lag = 0; s.time.value = t; const u = s.ground.material.uniforms; u.uAll.value = toward(u.uAll.value, S.rule.tokens >= ALL ? 1 : 0, 5, dt); u.uAim.value.x = S.aim;
    f.birds.forEach((b, k) => {
      poseBird(s.birds[k], b, t, dt, S.shown[k]); const size = KINDS[b.kind].size, wound = b.mode === 'wind' ? b.t / KINDS[b.kind].wind : 0; S.shown[k].lit = toward(S.shown[k].lit, holds(b) ? 1 : 0, 10, dt);
      u.uBird.value.set([Math.cos(b.a) * b.r, Math.sin(b.a) * b.r, size, S.shown[k].lit * (0.55 + (b.mode === 'wind' ? 0.45 : 0))], k * 4); u.uMore.value.set([wound, wound > 0 ? 1 : 0, b.mode === 'reel' ? 0.5 : 0, 0], k * 4);
    });
    // the child, the umbrella and what is left of the sandwich
    const dir = V(Math.cos(S.aim), 0, Math.sin(S.aim)), face = Math.atan2(dir.x, dir.z), side = V(dir.z, 0, -dir.x), jolt = S.jolt, sad = S.over > 0 ? 1 : 0, hop = Math.abs(Math.sin(t * 9)) * 0.03 * S.turning; s.child.rotation.y = face; s.child.scale.setScalar(1.12); s.child.position.set(-dir.x * jolt * 0.16, hop, -dir.z * jolt * 0.16); s.child.rotation.x = 0; s.hood.rotation.set(sad * 0.45, S.over > 0 ? 0 : 0.12 * Math.sin(t * 1.7), 0.06 * Math.sin(t * 1.3)); s.boots.forEach((b, k) => { b.position.y = Math.max(0, Math.sin(t * 16 + k * Math.PI)) * 0.08 * S.turning; });
    const up = 0.52 + jolt * 0.22, tip = dir.clone().multiplyScalar(Math.cos(up)).setY(Math.sin(up)), hand = dir.clone().multiplyScalar(0.34 - jolt * 0.14).addScaledVector(side, -0.05).setY(0.72 + hop), top = hand.clone().addScaledVector(tip, 0.72); s.umbrella.position.copy(top); s.umbrella.quaternion.setFromUnitVectors(Y, tip).multiply(new T.Quaternion().setFromAxisAngle(Y, S.twirl)); const pop = 1 + 0.16 * S.pop * Math.sin(S.pop * 9); s.umbrella.scale.set(pop, 2 - pop, pop);
    const food = dir.clone().multiplyScalar(-0.10).addScaledVector(side, 0.46).setY(0.98 + hop - sad * 0.3); [[side.clone().multiplyScalar(-0.17).setY(0.76 + hop), hand], [side.clone().multiplyScalar(0.17).setY(0.76 + hop), food]].forEach(([a, b], k) => { const arm = s.arms[k]; tmp.copy(b).sub(a); const len = tmp.length(); arm.position.copy(a); arm.quaternion.setFromUnitVectors(X, tmp.divideScalar(len)); arm.scale.set(len, 1, 1); });
    s.lunch.forEach((m, k) => { const left = clamp(S.food - k * 2, 0, 2) / 2; m.visible = left > 0; m.position.copy(food).add(V(0, 0.07 + k * 0.19, 0)); m.rotation.set(0.05, face + 0.3 + k * 0.25, 0.05 * Math.sin(t * 3 + k)); m.scale.set(0.25 + 0.75 * left, 1, 1); });

    const { lines, dots } = s; lines.begin(); dots.begin();
    for (let k = 0; k < 230; k++) { const v = 0.9 + 0.5 * U.hash(k, 1), y = 8 - ((t * 9 * v + U.hash(k, 2) * 8) % 8), x = -8 + 16 * U.hash(k, 3) + (8 - y) * 0.10, z = -6 + 11 * U.hash(k, 4); lines.put([x, y, z], [x - 0.055, y + 0.55 * v, z], 0.4, RAIN, 0.10 + 0.10 * U.hash(k, 5), 0.2); }
    for (let k = 0; k < 26; k++) { const a = U.hash(k, 7) * TAU, q = (t * 2.6 + U.hash(k, 8)) % 1, r = 0.86 * Math.sqrt(U.hash(k, Math.floor(t * 2.6 + U.hash(k, 8)))), p = V(Math.cos(a) * r, -0.40 * (r / 0.98) ** 2 + 0.02, Math.sin(a) * r).applyQuaternion(s.umbrella.quaternion).add(top); dots.put(p.x, p.y + q * 0.09 - q * q * 0.06, p.z, 0.014, [1.2, 1.4, 1.8], 1 - q, DOT.disc); }
    for (const [k, at] of LAMPS.entries()) dots.put(at[0], at[1], at[2], 2.1, [1.3, 0.62, 0.22], 0.20 + 0.012 * Math.sin(t * 9 + k), DOT.glow);
    for (const e of S.bits) { const age = e.t / e.long; dots.put(e.at.x, Math.max(0.02, e.at.y), e.at.z, e.size, e.tint, Math.min(1, (1 - age) * 3), e.k === 'feather' ? DOT.disc : DOT.square, { solid: 1, turn: e.turn + e.t * 3, tall: e.k === 'feather' ? 0.34 : 0.8 }); }
    for (const e of S.rings) { const age = e.t / 0.35; dots.put(e.at.x, e.at.y, e.at.z, 0.2 + age * 0.8, e.tint, (1 - age) ** 2, DOT.ring); }
    lines.end(); dots.end();

    // first what the ground reflects, then the picture itself
    const r = s.view.r, k = Math.min(ctx.getTransform().a || 1, 2) * 0.6, pw = Math.round(W * k), ph = Math.round(VIEW * k); if (s.mirror.width !== pw || s.mirror.height !== ph) s.mirror.setSize(pw, ph);
    s.ground.visible = false; r.setRenderTarget(s.mirror); r.setClearColor(0x000000, 1); r.shadowMap.enabled = false; r.toneMapping = T.NoToneMapping; r.render(s.scene, s.back); r.setRenderTarget(null); s.ground.visible = true;
    s.camera.position.set(EYE[0] + Math.sin(t * 71) * S.shake, EYE[1], EYE[2] + Math.sin(t * 93) * S.shake); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.42, expose: 1.25, time: t }); s.camera.position.set(...EYE);
  }

  // ---------------------------------------------------------------- the panel: what is coming, the two rules, and the bot's minute
  const LANE = { y: VIEW + 10, h: 48, now: 150, px: 285 }, SLOT = { x: 16, y: VIEW + 88, w: (W - 32 - 13 * 4) / 14, h: 30 }, GAP = { x: 16, y: VIEW + 158, w: 228 }, IDLE = [268, VIEW + 136, 164, 48];
  const slotX = (k) => SLOT.x + k * (SLOT.w + 4), inside = ([x, y, w, h], m) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  function bird(ctx, x, y, r, kind, side = 1) { const big = [0.72, 0.9, 1.1][kind] * r; ctx.fillStyle = ['#ff8a2a', '#ff8a1e', '#ff7a1a'][kind]; ctx.beginPath(); ctx.moveTo(x + side * big * 0.6, y - big * 0.4); ctx.lineTo(x + side * big * 1.75, y + big * 0.12); ctx.lineTo(x + side * big * 0.6, y + big * 0.45); ctx.fill(); U.circle(ctx, x, y, big, KINDS[kind].color); U.circle(ctx, x + side * big * 0.32, y - big * 0.2, Math.max(1.3, big * 0.17), C.bg); }
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1); const f = S.fight, now = f.t;
    // the strip of pecks
    ctx.save(); ctx.beginPath(); ctx.roundRect(16, LANE.y, W - 32, LANE.h, 8); ctx.fillStyle = C.bg2; ctx.fill(); ctx.clip(); const X = (at) => LANE.now + (at - now) * LANE.px, mid = LANE.y + LANE.h / 2;
    const list = [...S.done, ...f.birds.filter((b) => b.mode === 'wind').map((b) => ({ at: b.impact, kind: b.kind, a: b.a }))].sort((a, b) => a.at - b.at);
    for (let k = 0; k + 1 < list.length; k++) if (list[k + 1].at - list[k].at < 0.2 && Math.abs(turnBy(list[k].a, list[k + 1].a)) > SHIELD) { const a = X(list[k].at), b = X(list[k + 1].at); ctx.fillStyle = C.bad + '55'; ctx.beginPath(); ctx.roundRect(a - 15, mid - 17, b - a + 30, 34, 17); ctx.fill(); }
    for (const p of list) { const x = X(p.at); ctx.globalAlpha = p.k ? clamp(1 - (now - p.at) * 1.1, 0, 1) : 1; bird(ctx, x, mid, 10.5, p.kind, Math.cos(p.a) > 0 ? -1 : 1); if (p.k) { ctx.lineWidth = 2.5; ctx.strokeStyle = p.k === 'bite' ? C.bad : C.good; ctx.beginPath(); if (p.k === 'bite') { ctx.moveTo(x - 6, mid - 6); ctx.lineTo(x + 6, mid + 6); ctx.moveTo(x + 6, mid - 6); ctx.lineTo(x - 6, mid + 6); } else { ctx.moveTo(x - 7, mid); ctx.lineTo(x - 2, mid + 6); ctx.lineTo(x + 8, mid - 7); } ctx.stroke(); ctx.lineWidth = 1; } ctx.globalAlpha = 1; }
    ctx.fillStyle = C.ink; ctx.fillRect(LANE.now - 1, LANE.y, 2, LANE.h); ctx.restore(); U.text(ctx, 'now', LANE.now - 6, LANE.y + 14, C.mute, 12, 'right'); if (!list.some((p) => p.at > now)) U.text(ctx, 'nothing is coming', W - 30, mid + 5, C.mute, 14, 'right');
    // tokens
    const free = S.rule.tokens >= ALL; U.text(ctx, 'Attack tokens', SLOT.x, SLOT.y - 9, C.ink, 14.5); U.text(ctx, free ? 'no limit' : String(S.rule.tokens), SLOT.x + 106, SLOT.y - 9, C.yellow, 14.5); U.text(ctx, 'duckling 1, goose 2, swan 4', W - 16, SLOT.y - 9, C.mute, 13, 'right');
    const taken = []; f.birds.filter(holds).sort((a, b) => a.a - b.a).forEach((b) => taken.push(...Array(KINDS[b.kind].weight).fill(b))); let k = 0;
    for (let q = 0; q < ALL; q++) { ctx.fillStyle = q < S.rule.tokens ? '#3a3423' : C.bg2; ctx.beginPath(); ctx.roundRect(slotX(q), SLOT.y, SLOT.w, SLOT.h, 6); ctx.fill(); }
    while (k < Math.min(taken.length, ALL)) { const b = taken[k], n = KINDS[b.kind].weight, w = n * SLOT.w + (n - 1) * 4; ctx.fillStyle = b.mode === 'wind' ? C.accent : '#e2b03c'; ctx.beginPath(); ctx.roundRect(slotX(k), SLOT.y, w, SLOT.h, 6); ctx.fill(); bird(ctx, slotX(k) + w / 2 - 3, SLOT.y + SLOT.h / 2, 10.5, b.kind); k += n; }
    const hx = slotX(S.rule.tokens) - 2; ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(hx - 6, SLOT.y - 5, 12, SLOT.h + 10, 6); ctx.fill(); ctx.fillStyle = C.bg; for (const d of [-2, 1]) ctx.fillRect(hx + d, SLOT.y + 6, 1.3, SLOT.h - 12);
    // the gap, and what the others do
    U.text(ctx, 'Gap between pecks', GAP.x, GAP.y - 10, C.ink, 14.5); U.text(ctx, S.rule.gap ? `${S.rule.gap.toFixed(1)} s` : 'none', GAP.x + 152, GAP.y - 10, C.yellow, 14.5); ctx.fillStyle = C.grid; ctx.beginPath(); ctx.roundRect(GAP.x, GAP.y + 7, GAP.w, 8, 4); ctx.fill(); const gx = GAP.x + S.rule.gap / 0.8 * GAP.w; ctx.fillStyle = '#e2b03c'; ctx.beginPath(); ctx.roundRect(GAP.x, GAP.y + 7, Math.max(8, gx - GAP.x), 8, 4); ctx.fill(); U.circle(ctx, clamp(gx, GAP.x + 6, GAP.x + GAP.w - 6), GAP.y + 11, 11, C.ink);
    const on = S.rule.lively; ctx.fillStyle = S.hover ? C.grid : C.bg2; ctx.beginPath(); ctx.roundRect(...IDLE, 9); ctx.fill(); ctx.fillStyle = on ? C.good : C.line; ctx.beginPath(); ctx.roundRect(IDLE[0] + 11, IDLE[1] + 14, 36, 20, 10); ctx.fill(); U.circle(ctx, IDLE[0] + 21 + S.knob * 16, IDLE[1] + 24, 7.5, C.ink); U.text(ctx, 'Those who wait', IDLE[0] + 55, IDLE[1] + 20, C.mute, 12.5); U.text(ctx, on ? 'circle, hiss' : 'stand, stare', IDLE[0] + 55, IDLE[1] + 38, on ? C.ink : C.yellow, 14);
    const r = known(S.rule); [[`${Math.round(r.bites)}`, 'bites lost', 'a minute', r.bites > 7 ? C.bad : C.good, 512], [r.busy.toFixed(1), 'birds of 8', 'close at once', r.busy < 1.8 ? C.yellow : C.ink, W - 16]].forEach(([n, a, b, tone, x]) => { U.text(ctx, n, x, IDLE[1] + 18, tone, 22, 'right'); U.text(ctx, a, x, IDLE[1] + 34, C.mute, 12, 'right'); U.text(ctx, b, x, IDLE[1] + 48, C.mute, 12, 'right'); });
  }
  const book = new Map(); function known(rule) { const key = `${rule.tokens} ${rule.gap.toFixed(1)} ${rule.lively}`; if (!book.has(key)) book.set(key, minute(rule)); return book.get(key); }
  function verdict(rule) {
    const r = known(rule); if (rule.tokens < 4) return [C.yellow, 'A queue, and the swan never gets its 4 tokens'];
    if (r.bites > 7) return [C.bad, rule.tokens >= ALL ? 'Everyone at once: nobody can answer this' : 'Pecks land together: one umbrella is not enough'];
    if (!rule.lively) return [C.yellow, 'A fair fight, but the crowd looks staged']; return [C.good, 'They overlap, and you can answer every peck'];
  }

  // ---------------------------------------------------------------- running it
  const TOUR = [{ tokens: ALL, gap: 0, lively: true, long: 6 }, { tokens: 2, gap: 0.5, lively: true, long: 10 }, { tokens: 8, gap: 0, lively: true, long: 10 }, { tokens: 8, gap: 0.5, lively: true, long: 16 }, { tokens: 8, gap: 0.5, lively: false, long: 9 }];
  define('melee-enemy-behaviour', {
    h: H, params: [],
    hint: 'Turn the umbrella toward the bird that is about to peck. A gold ring means a bird holds attack tokens, a red ring fills up until the peck lands. Drag the white handle to give the birds more or fewer tokens, drag the gap to keep pecks apart in time, and switch what the birds without tokens do. The strip shows the pecks that are coming.',
    watch: 'A flock of birds attacks, and there is one umbrella to block with. First everybody pecks at once, and nobody could answer that. Then a bird needs tokens before it may attack, and the others circle and wait. Watch the bites lost a minute, and the swan that needs four tokens and never gets them when there are only two.',
    modelNote: 'The weights, distances and times are made up for this square. The bites and the birds close at once come from a bot that plays three minutes with the same rules. It answers one peck at a time, takes longer to pick when more birds are close, and turns at a limited speed. Real games also count attacks by kind, prefer enemies on screen and let the one in front of you take over a token.',
    play: { controls: 'turn the umbrella to the next peck', tap: 'Turn' },
    init() { const { long, ...rule } = TOUR[0]; void long; return { t: 0, lag: 0, fight: newFight(7), rule, bot: {}, aim: 1.2, want: 1.2, shown: FLOCK.map(() => ({ lit: 0, walk: 0, side: 1 })), done: [], bits: [], rings: [], food: BITES, over: 0, jolt: 0, pop: 0, twirl: 0, turning: 0, shake: 0, step: 0, left: TOUR[0].long, mine: false, drag: null, hover: false, knob: 1 }; },
    update(S, dt, P, I) {
      if (!T) return; open(); const m = I.mouse, f = S.fight; S.t += dt; S.lag += dt;
      // the rules in the panel
      S.hover = m.inside && inside(IDLE, m); if (m.clicked && !I.auto) { if (S.hover) { S.rule = { ...S.rule, lively: !S.rule.lively }; S.mine = true; } else if (m.y > SLOT.y - 24 && m.y < SLOT.y + SLOT.h + 8) S.drag = 'tokens'; else if (m.y > GAP.y - 24 && m.x < GAP.x + GAP.w + 14) S.drag = 'gap'; }
      if (!m.down) S.drag = null; if (S.drag === 'tokens') { S.mine = true; S.rule = { ...S.rule, tokens: clamp(Math.round((m.x - SLOT.x) / (SLOT.w + 4)), 1, ALL) }; } if (S.drag === 'gap') { S.mine = true; S.rule = { ...S.rule, gap: clamp(Math.round((m.x - GAP.x) / GAP.w * 8) / 10, 0, 0.8) }; }
      if (I.auto && !S.mine && (S.left -= dt) < 0) { S.step = (S.step + 1) % TOUR.length; const { long, ...rule } = TOUR[S.step]; S.rule = rule; S.left = long; S.food = BITES; }
      S.knob = toward(S.knob, S.rule.lively ? 1 : 0, 14, dt);
      // the umbrella
      const before = S.aim; if (S.over <= 0) {
        if (I.auto) S.aim = botAim(f, S.bot, S.aim, dt);
        else { const key = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0); if (key) { S.want = S.aim + key * 6 * dt; S.aim = S.want; } else { if (m.inside && m.y < VIEW && !S.drag && stage) { const [x, z] = onGround(m.x, m.y); if (Math.hypot(x, z) > 0.25) S.want = Math.atan2(z, x); } S.aim += turnBy(S.aim, S.want) * (1 - Math.exp(-22 * dt)); } }
      }
      const spun = Math.abs(turnBy(before, S.aim)) / Math.max(dt, 1e-3); S.turning = toward(S.turning, Math.min(1, spun / 2.5), 10, dt);
      const was = f.birds.map((b) => b.a); if (S.over > 0) { S.over -= dt; if (S.over <= 0) { S.food = BITES; } }
      stepFight(f, dt, S.over > 0 ? { ...S.rule, tokens: 0 } : S.rule, S.aim); f.birds.forEach((b, k) => { S.shown[k].walk += b.walk * dt; const d = turnBy(was[k], b.a); if (Math.abs(d) > 1e-4) S.shown[k].side = d > 0 ? 1 : -1; });
      for (const n of f.news) {
        if (n.k === 'wind') continue; const { b } = n, x = Math.cos(b.a), z = Math.sin(b.a), at = V(x * 1.05, 0.95, z * 1.05); S.done.push({ at: n.at, kind: b.kind, a: b.a, k: n.k });
        if (n.k === 'block') { S.pop = 1; S.jolt = 0.6 + 0.4 * (b.kind === 2); S.shake = 0.03; S.rings.push({ at, t: 0, tint: [1.6, 0.9, 0.7] }); for (let k = 0; k < 7 + b.kind * 6; k++) S.bits.push({ k: 'feather', at: at.clone().add(V(x * 0.4, 0, z * 0.4)), v: V(x * 2.2 + (f.random() - 0.5) * 3, 1.5 + f.random() * 2.4, z * 2.2 + (f.random() - 0.5) * 3), t: 0, long: 1.6 + f.random(), size: 0.05 + f.random() * 0.05, tint: FEATHER[b.kind], turn: f.random() * 6 }); }
        else if (S.over <= 0) { S.food -= KINDS[b.kind].bite; S.jolt = 1; S.shake = 0.07; S.rings.push({ at: V(x * 0.4, 1.0, z * 0.4), t: 0, tint: [2.0, 0.5, 0.6] }); for (let k = 0; k < 16; k++) S.bits.push({ k: 'crumb', at: V(x * 0.3, 1.0, z * 0.3), v: V((f.random() - 0.5) * 3.4, 1 + f.random() * 2.6, (f.random() - 0.5) * 3.4), t: 0, long: 1.1, size: 0.028 + f.random() * 0.03, tint: CRUMB, turn: f.random() * 6 }); if (S.food <= 0) { S.food = 0; S.over = 2.2; } }
      }
      f.news.length = 0; S.done = S.done.filter((p) => f.t - p.at < 1);
      S.jolt = toward(S.jolt, 0, 7, dt); S.pop = toward(S.pop, 0, 5, dt); S.shake = toward(S.shake, 0, 9, dt); S.twirl += dt * (0.25 + S.pop * 5);
      for (const e of S.bits) { e.t += dt; if (e.at.y > 0.03) { e.v.y -= (e.k === 'feather' ? 3.4 : 9) * dt; if (e.k === 'feather') e.v.multiplyScalar(Math.exp(-2.2 * dt)); e.at.addScaledVector(e.v, dt); } } S.bits = S.bits.filter((e) => e.t < e.long).slice(-220); for (const e of S.rings) e.t += dt; S.rings = S.rings.filter((e) => e.t < 0.35);
    },
    draw(ctx, S) {
      render(ctx, S); panel(ctx, S); if (!stage) return; const [tone, text] = verdict(S.rule); pill(ctx, 12, 12, text, { size: 16, color: tone });
      if (S.over > 0) { const [x, y] = project(0, 1.5, 0); pill(ctx, x, y - 44, 'They ate it all', { align: 'center', size: 16, ink: C.bad }); }
    },
  });
})();
