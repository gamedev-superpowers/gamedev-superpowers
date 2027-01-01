// A clay courtyard beside its table of who notices whom. Every touch in the yard asks the table first:
// block (push apart), tell (report and pass through) or ignore.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 400, YARD = 400, TAU = Math.PI * 2;
  const IGNORE = 0, TELL = 1, BLOCK = 2;
  const ROWS = ['hero', 'slime', 'bolt'], COLS = ['wall', 'coin', 'bolt', 'slime'];
  const RIGHT = { 'hero wall': BLOCK, 'hero coin': TELL, 'hero bolt': IGNORE, 'hero slime': BLOCK, 'slime wall': BLOCK, 'slime coin': IGNORE, 'slime bolt': TELL, 'slime slime': BLOCK, 'bolt wall': TELL, 'bolt coin': IGNORE };
  const CELL = 46, GX = YARD + 52, GY = 84;
  const WALLS = [[92, 104, 74, 52], [238, 92, 54, 92], [112, 236, 54, 76], [226, 262, 82, 50]];
  const EDGE = { x0: 26, y0: 50, x1: YARD - 26, y1: H - 24 };
  const COINS = [[60, 78], [200, 76], [336, 80], [342, 222], [200, 212], [200, 340], [336, 350], [62, 210], [60, 350]];
  const LOOP = [[56, 78], [200, 76], [342, 78], [344, 220], [200, 214], [200, 346], [344, 352], [200, 346], [60, 350], [60, 210]];
  const THROUGH = [[60, 130], [350, 136], [344, 290], [60, 276]];
  // What the hand does while nobody plays: [second, pair]. Each tap moves a pair one state on.
  const SCRIPT = [[3.4, 'hero bolt'], [3.75, 'hero bolt'], [6.6, 'slime coin'], [9.6, 'slime coin'], [9.95, 'slime coin'], [11.2, 'hero wall'], [15.2, 'hero wall'], [15.55, 'hero wall'], [17.6, 'hero bolt']];
  const LONG = 18;

  const spot = (pair) => { const [a, b] = pair.split(' '); return [GX + (COLS.indexOf(b) + 0.5) * CELL, GY + (ROWS.indexOf(a) + 0.5) * CELL]; };
  const say = (S, x, y, label, color) => { S.notes.push({ x, y, label, color, t: 0 }); if (S.notes.length > 12) S.notes.shift(); };
  const cycle = (S, pair) => { S.table[pair] = (S.table[pair] + 1) % 3; S.pop = { pair, t: 0 }; };

  // Pushes a circle out of a box. Returns the way out, or null when they do not touch.
  function outOfBox(o, [x, y, w, h]) {
    const cx = clamp(o.x, x, x + w), cy = clamp(o.y, y, y + h), dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
    if (d >= o.r) return null;
    if (d > 1e-4) return [dx / d, dy / d, o.r - d];
    const sides = [[-1, 0, o.x - x], [1, 0, x + w - o.x], [0, -1, o.y - y], [0, 1, y + h - o.y]].sort((a, b) => a[2] - b[2])[0];
    return [sides[0], sides[1], sides[2] + o.r];
  }
  function apart(a, b, share) {
    const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 1e-4, deep = a.r + b.r - d; if (deep <= 0) return;
    a.x += dx / d * deep * share; a.y += dy / d * deep * share; b.x -= dx / d * deep * (1 - share); b.y -= dy / d * deep * (1 - share);
  }
  const touch = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
  const inside = (o) => { o.x = clamp(o.x, EDGE.x0, EDGE.x1); o.y = clamp(o.y, EDGE.y0, EDGE.y1); };

  // The hero is built from two shapes, like many characters. Both can touch the same coin.
  const shapes = (m) => [m, { x: m.x - m.face * 9, y: m.y - 9, r: 8 }];

  function build() {
    const S = { t: 0, table: { ...RIGHT, 'hero bolt': TELL }, score: 0, notes: [], bits: [], bolts: [], hand: { x: 520, y: 330, press: 0, stay: 0, at: [520, 330] }, pop: null, next: 0, clock: 0, way: 1,
      hero: { x: 110, y: 78, r: 11, face: 1, run: 0, reload: 0.5, hurt: 0 }, slimes: [], coins: COINS.map(([x, y]) => ({ x, y, r: 9, gone: 0, seen: 0 })) };
    for (const [x, y] of [[340, 130], [200, 180], [320, 340]]) S.slimes.push({ x, y, r: 14, life: 2, gone: 0, hit: 0, full: 0, hop: x });
    return S;
  }

  function shoot(S) {
    const m = S.hero; let best = null, far = 270;
    for (const s of S.slimes) { const d = Math.hypot(s.x - m.x, s.y - m.y); if (!s.gone && d < far) { far = d; best = s; } }
    if (!best) return;
    const a = Math.atan2(best.y - m.y, best.x - m.x); m.reload = 0.55; if (Math.abs(Math.cos(a)) > 0.2) m.face = Math.sign(Math.cos(a));
    S.bolts.push({ x: m.x + Math.cos(a) * 8, y: m.y + Math.sin(a) * 8, r: 6, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, owner: m, life: 2.2 });
  }
  function burst(S, b, color = '#ffcf5a') { b.life = 0; U.fx.add(S.bits, b.x, b.y - 12, 12, { color, speed: 130, g: 120, life: 0.45, r: 3 }); }

  function physics(S, dt, P) {
    const { hero: m, table: T } = S;
    inside(m);
    for (const box of WALLS) { const out = outOfBox(m, box); if (out && T['hero wall'] === BLOCK) { m.x += out[0] * out[2]; m.y += out[1] * out[2]; } }
    for (const s of S.slimes) {
      if (s.gone) continue; inside(s);
      if (T['slime wall'] === BLOCK) for (const box of WALLS) { const out = outOfBox(s, box); if (out) { s.x += out[0] * out[2]; s.y += out[1] * out[2]; } }
      if (T['slime slime'] === BLOCK) for (const o of S.slimes) if (o !== s && !o.gone) apart(s, o, 0.5);
      if (touch(m, s)) {
        if (T['hero slime'] === BLOCK) apart(m, s, 0.3);
        else if (T['hero slime'] === TELL && m.hurt <= 0) { m.hurt = 0.8; say(S, m.x, m.y - 48, 'Ouch!', '#d8405a'); }
      }
      for (const c of S.coins) if (!c.gone && touch(s, c)) {
        if (T['slime coin'] === BLOCK) apart(s, c, 1);
        else if (T['slime coin'] === TELL) { c.gone = 3.5; s.full = 1; say(S, s.x, s.y - 34, 'Yum!', '#8a4fd0'); U.fx.add(S.bits, c.x, c.y - 8, 8, { color: '#ffcf5a', speed: 90, g: 200 }); }
      }
    }
    const parts = shapes(m);
    for (const c of S.coins) {
      if (c.gone) { c.gone = Math.max(0, c.gone - dt); c.seen = 0; continue; }
      let hits = 0; parts.forEach((p, k) => { if (touch(p, { x: c.x, y: c.y, r: 15 })) hits |= 1 << k; });
      if (hits && T['hero coin'] === BLOCK) apart(m, c, 1);
      if (hits && T['hero coin'] === TELL) for (const bit of [1, 2]) if (hits & bit && !(c.seen & bit) && !(P.once && c.seen)) {
        // Without the mark on the coin, each shape of the hero sends its own event.
        const second = c.seen > 0; c.seen |= bit; c.took = c.took || S.t; S.score++; say(S, c.x + (second ? 24 : 0), c.y - 26 - (second ? 12 : 0), '+1', second ? '#d8405a' : '#b06a10'); U.fx.add(S.bits, c.x, c.y - 8, 8, { color: '#ffcf5a', speed: 110, g: 200 });
      }
      if (c.seen && (P.once || S.t - c.took > 0.25)) { c.gone = 4; c.took = 0; }
    }
    for (const b of S.bolts) {
      b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < EDGE.x0 - 8 || b.x > EDGE.x1 + 8 || b.y < EDGE.y0 - 8 || b.y > EDGE.y1 + 8) { burst(S, b); continue; }
      for (const box of WALLS) { const out = outOfBox(b, box); if (!out) continue; if (T['bolt wall'] === TELL) { burst(S, b); break; } if (T['bolt wall'] === BLOCK) bounce(b, out); }
      if (b.life <= 0) continue;
      if (!(P.owner && b.owner === m) && touch(b, m)) {
        if (T['hero bolt'] === TELL) { burst(S, b, '#ff7a5a'); m.hurt = 0.8; say(S, m.x, m.y - 48, 'Ouch!', '#d8405a'); continue; }
        if (T['hero bolt'] === BLOCK) { const d = Math.hypot(b.x - m.x, b.y - m.y) || 1; bounce(b, [(b.x - m.x) / d, (b.y - m.y) / d, m.r + b.r - d]); }
      }
      for (const s of S.slimes) if (!s.gone && touch(b, s)) {
        if (T['slime bolt'] === TELL) { burst(S, b); s.hit = 0.25; s.x += b.vx * 0.03; s.y += b.vy * 0.03; if (--s.life <= 0) { s.gone = 2.2; U.fx.add(S.bits, s.x, s.y - 10, 22, { color: '#b98cff', speed: 170, g: 260, life: 0.6, r: 4 }); } break; }
        if (T['slime bolt'] === BLOCK) { const d = Math.hypot(b.x - s.x, b.y - s.y) || 1; bounce(b, [(b.x - s.x) / d, (b.y - s.y) / d, s.r + b.r - d]); }
      }
      if (b.life > 0) for (const c of S.coins) if (!c.gone && touch(b, c)) {
        if (T['bolt coin'] === TELL) { burst(S, b); c.gone = 3.5; break; }
        if (T['bolt coin'] === BLOCK) { const d = Math.hypot(b.x - c.x, b.y - c.y) || 1; bounce(b, [(b.x - c.x) / d, (b.y - c.y) / d, c.r + b.r - d]); }
      }
    }
    for (let k = S.bolts.length - 1; k >= 0; k--) if (S.bolts[k].life <= 0) S.bolts.splice(k, 1);
  }
  function bounce(b, [nx, ny, deep]) { b.x += nx * deep; b.y += ny * deep; const v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= 2 * v * nx; b.vy -= 2 * v * ny; } }

  // ---------------------------------------------------------------- pictures
  let floor;
  function paintFloor() {
    floor = document.createElement('canvas'); floor.width = W * 2; floor.height = H * 2; const c = floor.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#f3c99b'; c.fillRect(0, 0, YARD, H);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const n = U.hash(x, y, 2); c.fillStyle = (x + y) % 2 ? `hsl(${28 + n * 5} 72% ${77 + n * 3}%)` : `hsl(${24 + n * 5} 64% ${71 + n * 3}%)`; c.beginPath(); c.roundRect(x * 38 - 8, y * 38 - 2, 36, 36, 6); c.fill(); }
    for (let k = 0; k < 24; k++) { const x = U.hash(k, 1) * YARD, y = U.hash(k, 2) * H; c.fillStyle = '#c9855a40'; c.beginPath(); c.ellipse(x, y, 2 + U.hash(k, 3) * 3, 1.5, 0, 0, TAU); c.fill(); }
    const rim = [[-10, -20, YARD + 10, 42], [-10, 0, 22, H + 9], [YARD - 12, 0, 30, H + 9], [-10, H - 14, YARD + 20, 40]]; for (const r of rim) hedge(c, r, 12);
    const wood = c.createLinearGradient(YARD, 0, W, H); wood.addColorStop(0, '#375a68'); wood.addColorStop(1, '#24414f'); c.fillStyle = wood; c.fillRect(YARD + 4, 0, W, H);
    c.fillStyle = '#18303b'; c.fillRect(YARD, 0, 5, H);
  }
  function hedge(c, [x, y, w, h], tall = 20) {
    c.fillStyle = '#7a3f2a38'; c.beginPath(); c.roundRect(x + 5, y + 7, w, h, 9); c.fill();
    c.fillStyle = '#1f7f78'; c.beginPath(); c.roundRect(x, y - tall + 8, w, h + tall - 8, 9); c.fill();
    c.fillStyle = '#4fc0a2'; c.beginPath(); c.roundRect(x, y - tall, w, h, 9); c.fill();
    c.fillStyle = '#7bdcb7'; for (let k = 0; k < w * h / 260; k++) { const px = x + 7 + U.hash(k, x, y) * (w - 14), py = y - tall + 6 + U.hash(k, y, x) * (h - 12); c.beginPath(); c.ellipse(px, py, 4.5, 2.6, U.hash(k, 9) * 3, 0, TAU); c.fill(); }
  }
  function coin(c, x, y, r, t = 0) { const w = r * (0.35 + 0.65 * Math.abs(Math.cos(t))); c.fillStyle = '#b06a10'; c.beginPath(); c.ellipse(x, y + 1.5, w, r, 0, 0, TAU); c.fill(); c.fillStyle = '#ffc93c'; c.beginPath(); c.ellipse(x, y, w, r, 0, 0, TAU); c.fill(); c.fillStyle = '#fff0a8'; c.beginPath(); c.ellipse(x - w * 0.2, y - r * 0.15, w * 0.35, r * 0.55, 0, 0, TAU); c.fill(); }
  function slime(c, x, y, r, { hop = 0, hit = 0, full = 0 } = {}) {
    const s = Math.sin(hop) * 0.12, w = r * (1.15 + s + full * 0.15), h = r * (1.25 - s * 1.4); c.fillStyle = hit > 0 ? '#ffffff' : '#8a5be0';
    c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x - w * 1.05, y - h * 1.5, x + w * 1.05, y - h * 1.5, x + w, y); c.quadraticCurveTo(x, y + r * 0.35, x - w, y); c.fill();
    c.fillStyle = hit > 0 ? '#ffffff' : '#b98cff'; c.beginPath(); c.ellipse(x - w * 0.15, y - h * 0.68, w * 0.62, h * 0.36, 0, 0, TAU); c.fill();
    c.fillStyle = '#2b1b4f'; U.circle(c, x - r * 0.35, y - h * 0.5, r * 0.15, '#2b1b4f'); U.circle(c, x + r * 0.35, y - h * 0.5, r * 0.15, '#2b1b4f');
    if (full > 0) { c.beginPath(); c.arc(x, y - h * 0.36, r * 0.22, 0, Math.PI); c.fill(); }
  }
  function bolt(c, x, y, r) { U.circle(c, x, y, r * 1.9, '#ff9c3c44'); U.circle(c, x, y, r * 1.15, '#ff7a2e'); U.circle(c, x, y, r * 0.65, '#ffe9a0'); }
  function icon(c, name, x, y) {
    if (name === 'hero') U.hero(c, x, y + 17, { h: 34, color: C.info, face: 1 });
    else if (name === 'slime') slime(c, x, y + 9, 13); else if (name === 'bolt') bolt(c, x, y, 7); else if (name === 'coin') coin(c, x, y, 11); else { c.save(); hedge(c, [x - 14, y - 2, 28, 14], 9); c.restore(); }
  }
  // Full square = blocks, ring with waves = tells, dot = ignores.
  function mark(c, state, x, y, s = 1) {
    c.save(); c.translate(x, y); c.scale(s, s);
    if (state === BLOCK) { c.fillStyle = '#c9553d'; c.beginPath(); c.roundRect(-13, -11, 26, 25, 5); c.fill(); c.fillStyle = '#ff8a66'; c.beginPath(); c.roundRect(-13, -13, 26, 23, 5); c.fill(); }
    else if (state === TELL) { U.circle(c, 0, 0, 5, '#ffe27a'); c.strokeStyle = '#ffe27a'; c.lineWidth = 2.6; for (const r of [9.5, 14]) for (const a of [0, Math.PI]) { c.beginPath(); c.arc(0, 0, r, a - 0.75, a + 0.75); c.stroke(); } }
    else U.circle(c, 0, 0, 3.5, '#7fa3ad');
    c.restore();
  }

  define('collision-layers-and-triggers', {
    h: H,
    hint: 'Tap the table to decide who blocks whom, who is only told, and who is ignored. Let shots notice the hero, let slimes notice coins, then put it right again.',
    play: { controls: 'arrow keys, or hold where the robot should go. Tap the table to change it', tap: 'steer' },
    params: [
      { k: 'owner', label: 'Shots skip whoever fired them', type: 'bool', v: false },
      { k: 'once', label: 'A coin counts only once', type: 'bool', v: true },
      { k: 'shapes', label: 'Show the shapes', type: 'bool', v: false },
    ],
    init: build,
    update(S, dt, P, I) {
      S.t += dt; const { hero: m } = S, { mouse } = I;
      if (I.auto) {
        S.clock += dt; while (S.next < SCRIPT.length && SCRIPT[S.next][0] <= S.clock) { cycle(S, SCRIPT[S.next][1]); S.hand.press = 1; S.hand.at = spot(SCRIPT[S.next][1]); S.hand.stay = 0.45; S.next++; }
        if (S.clock >= LONG) { S.clock -= LONG; S.next = 0; }
        const goal = SCRIPT[S.next % SCRIPT.length], soon = S.next < SCRIPT.length && goal[0] - S.clock < 1, [hx, hy] = (S.hand.stay -= dt) > 0 ? S.hand.at : soon ? spot(goal[1]) : [GX + 92, 318], k = 1 - Math.exp(-7 * dt);
        S.hand.x = lerp(S.hand.x, hx, k); S.hand.y = lerp(S.hand.y, hy, k); S.hand.press = Math.max(0, S.hand.press - dt * 5);
      } else if (mouse.clicked && mouse.x > YARD) for (const pair in RIGHT) { const [x, y] = spot(pair); if (Math.abs(mouse.x - x) <= CELL / 2 && Math.abs(mouse.y - y) <= CELL / 2) cycle(S, pair); }
      if (mouse.clicked) S.onTable = mouse.x > YARD;
      if (S.pop && (S.pop.t += dt) > 0.5) S.pop = null;

      let dx = 0, dy = 0;
      if (I.auto) {
        const ghost = S.table['hero wall'] !== BLOCK, route = ghost ? THROUGH : LOOP; if (S.ghost !== ghost) { S.ghost = ghost; let far = 1e9; route.forEach(([x, y], k) => { const d = Math.hypot(x - m.x, y - m.y); if (d < far) { far = d; S.way = k; } }); }
        const [x, y] = route[S.way % route.length]; dx = x - m.x; dy = y - m.y; if (Math.hypot(dx, dy) < 9) S.way = (S.way + 1) % route.length;
        S.stuck = Math.hypot(m.x - (S.px ?? 0), m.y - (S.py ?? 0)) < 0.4 ? (S.stuck || 0) + dt : 0; S.px = m.x; S.py = m.y; if (S.stuck > 1) { S.way = (S.way + 1) % route.length; S.stuck = 0; }
      } else {
        // The page also turns a held pointer into arrow keys, so the pointer is read first.
        const held = (...keys) => keys.some((k) => I.keys.has(k)); 
        if (mouse.down) { if (mouse.x < YARD && !S.onTable) { dx = mouse.x - m.x; dy = mouse.y + 10 - m.y; if (Math.hypot(dx, dy) < 6) dx = dy = 0; } }
        else { dx = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'); dy = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW'); }
      }
      const far = Math.hypot(dx, dy), slow = m.hurt > 0.45 ? 0.15 : 1;
      if (far > 0) { m.x += dx / far * 96 * slow * dt; m.y += dy / far * 96 * slow * dt; m.run += dt * 11; if (Math.abs(dx) > 3 || !I.auto && dx) m.face = Math.sign(dx); m.moving = true; } else m.moving = false;
      m.hurt = Math.max(0, m.hurt - dt); m.reload -= dt; if (m.reload <= 0) shoot(S);
      for (const s of S.slimes) {
        if (s.gone) { s.gone -= dt; if (s.gone <= 0) { s.gone = 0; s.life = 2; const k = Math.floor(S.t * 7) % 3; [s.x, s.y] = [[342, 84], [60, 350], [344, 346]][k]; if (Math.hypot(s.x - m.x, s.y - m.y) < 120) [s.x, s.y] = [200, 214]; } continue; }
        s.hit = Math.max(0, s.hit - dt); s.full = Math.max(0, s.full - dt * 0.6); s.hop += dt * 8;
        // Slimes go for the nearest coin when they can notice coins, and for the hero when they cannot.
        let goal = m; if (S.table['slime coin'] === TELL) { let best = 1e9; for (const c of S.coins) { const d = Math.hypot(c.x - s.x, c.y - s.y); if (!c.gone && d < best) { best = d; goal = c; } } }
        const a = Math.atan2(goal.y - s.y, goal.x - s.x) + Math.sin(S.t * 0.9 + s.r * s.hop * 0.01) * 0.6, v = (goal === m ? 30 : 62) * Math.max(0, 0.5 + Math.sin(s.hop)); s.x += Math.cos(a) * v * dt; s.y += Math.sin(a) * v * dt;
      }
      physics(S, dt, P); U.fx.step(S.bits, dt); for (const n of S.notes) n.t += dt; while (S.notes.length && S.notes[0].t > 1) S.notes.shift();
    },
    draw(ctx, S, P, w, h, I) {
      if (!floor) paintFloor(); ctx.drawImage(floor, 0, 0, W, H);
      const { hero: m } = S, things = [];
      for (const box of WALLS) things.push([box[1] + box[3], () => { ctx.globalAlpha = S.table['hero wall'] === BLOCK ? 1 : 0.5; hedge(ctx, box); ctx.globalAlpha = 1; }]);
      const shade = (x, y, r) => { ctx.fillStyle = '#7a3f2a45'; ctx.beginPath(); ctx.ellipse(x, y + 2, r, r * 0.45, 0, 0, TAU); ctx.fill(); };
      for (const c of S.coins) if (!c.gone) things.push([c.y, () => { shade(c.x, c.y, 8); coin(ctx, c.x, c.y - 12 - Math.sin(S.t * 3 + c.x) * 2, 10, S.t * 2.2 + c.x); }]);
      for (const s of S.slimes) if (!s.gone) things.push([s.y, () => { shade(s.x, s.y, 17); slime(ctx, s.x, s.y, s.r, s); }]);
      things.push([m.y, () => { shade(m.x, m.y, 15); U.hero(ctx, m.x, m.y + 3, { h: 48, color: C.info, face: m.face, run: m.moving ? m.run : undefined, hurt: m.hurt > 0.3, lean: m.hurt > 0 ? Math.sin(S.t * 40) * 0.12 : 0 }); }]);
      for (const b of S.bolts) things.push([b.y + 4, () => { shade(b.x, b.y, 6); bolt(ctx, b.x, b.y - 13, b.r); }]);
      things.sort((a, b) => a[0] - b[0]); for (const t of things) t[1]();
      for (const p of S.bits) { ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
      if (P.shapes) {
        ctx.lineWidth = 2; ctx.strokeStyle = '#123f6b'; for (const p of shapes(m)) U.circle(ctx, p.x, p.y, p.r, '#3aa0ff55', '#123f6b');
        for (const s of S.slimes) if (!s.gone) U.circle(ctx, s.x, s.y, s.r, '#b98cff55', '#4a2a90'); for (const b of S.bolts) U.circle(ctx, b.x, b.y, b.r, '#ff7a2e66', '#8a3208'); for (const c of S.coins) if (!c.gone) U.circle(ctx, c.x, c.y, 16, '#ffe27a44', '#9a5a08');
        ctx.strokeStyle = '#0d4a46'; for (const [x, y, a, b] of WALLS) ctx.strokeRect(x, y, a, b);
      }
      for (const n of S.notes) { ctx.save(); ctx.globalAlpha = clamp((1 - n.t) * 3, 0, 1); const size = 15 * (1 + 0.5 * Math.max(0, 0.15 - n.t) / 0.15); ctx.font = U.font(size, 800); ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff6e4'; const x = clamp(n.x, 34, YARD - 34), y = n.y - n.t * 18; ctx.strokeText(n.label, x, y); ctx.fillStyle = n.color; ctx.fillText(n.label, x, y); ctx.restore(); }
      ctx.fillStyle = '#fff6e4'; ctx.beginPath(); ctx.roundRect(10, H - 33, 66, 27, 13); ctx.fill(); coin(ctx, 26, H - 20, 8); U.text(ctx, String(S.score), 42, H - 14, '#7a3f12', 15);

      U.text(ctx, 'Who notices whom', YARD + 20, 27, '#fff6e4', 14);
      COLS.forEach((name, k) => icon(ctx, name, GX + (k + 0.5) * CELL, GY - 20)); ROWS.forEach((name, k) => icon(ctx, name, GX - 22, GY + (k + 0.5) * CELL));
      for (const pair in RIGHT) {
        const [x, y] = spot(pair), state = S.table[pair], wrong = state !== RIGHT[pair], pop = S.pop?.pair === pair ? 1 + Math.sin(clamp(S.pop.t / 0.3, 0, 1) * Math.PI) * 0.35 : 1, hover = !I.auto && I.mouse.inside && Math.abs(I.mouse.x - x) < CELL / 2 && Math.abs(I.mouse.y - y) < CELL / 2;
        ctx.fillStyle = hover ? '#47707f' : '#1b3541'; ctx.beginPath(); ctx.roundRect(x - 21, y - 21, 42, 42, 9); ctx.fill();
        if (wrong) { ctx.strokeStyle = '#ff8fa5'; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.65 + 0.35 * Math.sin(S.t * 6); ctx.stroke(); ctx.globalAlpha = 1; }
        mark(ctx, state, x, y, pop);
      }
      [[BLOCK, 'Blocks'], [TELL, 'Only tells'], [IGNORE, 'Ignores']].forEach(([state, label], k) => { const y = 262 + k * 40; mark(ctx, state, YARD + 36, y, 0.85); U.text(ctx, label, YARD + 62, y + 5, '#dfeef0', 13.5); });
      if (I.auto) { const { x, y, press, at } = S.hand, s = 1.25 - press * 0.25; if (press > 0) { ctx.lineWidth = 3; ctx.globalAlpha = press; U.circle(ctx, at[0], at[1], 34 - press * 14, null, '#fff6e4'); ctx.globalAlpha = 1; } ctx.save(); ctx.translate(x + 2, y + 4); ctx.scale(s, s); ctx.beginPath(); for (const [a, b] of [[0, 0], [0, 19], [4.5, 15], [7.5, 22], [11, 20.5], [8, 14], [14, 13.5]]) ctx.lineTo(a, b); ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#18303b'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#fff6e4'; ctx.fill(); ctx.restore(); }
    },
  });
})();
