// A toy street with a curb, a table and a roof. Three robots step off, and each landing is scored with Quake III's rule:
// impact speed squared. Squash, dust, noise and the time without control grow with it, or stay the same for all.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const W = U.W, H = 410, FLOOR = 348, TALL = 52;
  const UNIT = TALL / 56;              // px in one Quake unit: its player is 56 units tall
  const GRAVITY = 800 * UNIT;          // px/s2
  const MAX = 660;                     // units/s, the speed that gives the full squash
  const SPOTS = [
    { x: 62, edge: 92, land: 120, h: 15, color: '#ffcf5a' },
    { x: 222, edge: 262, land: 296, h: 66, color: '#58c6c0' },
    { x: 470, edge: 448, land: 410, h: 248, color: '#ff7d6b' },
  ];
  const GROUNDS = {
    Street: { top: '#8d86a8', side: '#6b6488', dust: '#e9e2f2', wet: 1 },
    Snow: { top: '#f3f7ff', side: '#b9c6e6', dust: '#ffffff', wet: 1 },
    Puddle: { top: '#64b5dd', side: '#3c7fae', dust: '#c8f0ff', wet: 0.5 }, // Quake halves the score in shallow water
  };
  const ease = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
  const score = (speed, wet) => speed * speed * 0.0001 * wet;
  const tier = (s) => (s < 1 ? ['silent', 0] : s <= 7 ? ['step', 1] : s <= 40 ? ['thud', 2] : s <= 60 ? ['ouch, -5', 3] : ['ouch, -10', 3]);

  let back, key = '';
  function scenery(name) {
    const G = GROUNDS[name]; key = name;
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const g = back.getContext('2d'); g.scale(2, 2);
    const f = g.createLinearGradient(0, 0, 0, FLOOR); f.addColorStop(0, '#3d3a78'); f.addColorStop(0.6, '#8a6bb0'); f.addColorStop(1, '#f0a7a8');
    g.fillStyle = f; g.fillRect(0, 0, W, H);
    U.circle(g, 92, 84, 44, '#ffe9b522'); U.circle(g, 92, 84, 29, '#ffe9b5');
    const rnd = U.rng(11); for (let k = 0; k < 42; k++) U.circle(g, rnd() * W, rnd() * 170, 0.6 + rnd() * 1.1, '#ffffffaa');
    // far houses
    for (let k = 0; k < 9; k++) {
      const x = k * 78 - 30, w = 66, t = 196 + U.hash(k, 2) * 62, color = ['#6d5a9e', '#7a62a4', '#64559a'][k % 3];
      g.fillStyle = color; g.fillRect(x, t, w, FLOOR - t); g.beginPath(); g.moveTo(x - 7, t); g.lineTo(x + w / 2, t - 32); g.lineTo(x + w + 7, t); g.fill();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { g.fillStyle = U.hash(k * 7 + r, c) > 0.5 ? '#ffd98acc' : '#54468a'; g.fillRect(x + 13 + c * 25, t + 14 + r * 32, 14, 18); }
    }
    // the ground is a thick toy board
    g.fillStyle = G.side; g.fillRect(0, FLOOR, W, H); g.fillStyle = G.top; g.fillRect(0, FLOOR, W, 20);
    g.fillStyle = '#ffffff33'; g.fillRect(0, FLOOR, W, 3); g.fillStyle = '#00000014'; for (let x = 20; x < W; x += 62) g.fillRect(x, FLOOR + 3, 2, 17);
    const box = (x, y, w, h, r, color, light) => { g.save(); g.shadowColor = '#1d164455'; g.shadowBlur = 12; g.shadowOffsetX = -5; g.shadowOffsetY = 3; g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); g.restore(); g.fillStyle = light; g.beginPath(); g.roundRect(x, y, w, Math.min(h, 7), r); g.fill(); };
    // curb
    box(-20, FLOOR - 15, 120, 30, 4, '#c9bfd8', '#eee6f6'); g.fillStyle = '#ffcf5a'; for (let x = 4; x < 90; x += 34) g.fillRect(x, FLOOR - 7, 18, 14);
    // table
    box(192, FLOOR - 56, 9, 58, 2, '#a65f43', '#a65f43'); box(252, FLOOR - 56, 9, 58, 2, '#a65f43', '#a65f43'); box(180, FLOOR - 66, 90, 13, 5, '#d98a5b', '#f4b583');
    // house with a flat roof
    const top = FLOOR - 248; box(446, top, 220, 252, 4, '#f2c7a0', '#f2c7a0');
    g.fillStyle = '#00000010'; for (let y = top + 30; y < FLOOR; y += 18) g.fillRect(446, y, 220, 2);
    box(438, top, 230, 18, 5, '#c8525c', '#ec7f7c');
    for (const [x, y] of [[476, top + 50], [562, top + 50], [562, top + 144]]) { g.fillStyle = '#8e4a55'; g.fillRect(x - 5, y - 5, 54, 64); g.fillStyle = '#ffe49a'; g.fillRect(x, y, 44, 54); g.fillStyle = '#8e4a55'; g.fillRect(x + 20, y, 4, 54); g.fillRect(x, y + 25, 44, 4); g.fillStyle = '#4fa388'; g.beginPath(); g.roundRect(x - 7, y + 56, 58, 10, 4); g.fill(); for (let k = 0; k < 4; k++) U.circle(g, x + 2 + k * 13, y + 54, 6, k % 2 ? '#ff9db0' : '#6fc2a0'); }
    g.fillStyle = '#4c6fa8'; g.beginPath(); g.roundRect(474, FLOOR - 100, 50, 100, [22, 22, 0, 0]); g.fill(); U.circle(g, 514, FLOOR - 46, 3.5, '#ffe49a');
  }

  // The top of whatever is under a falling robot. The ranges end before the edges where they step off.
  const under = (b) => { for (const [from, to, h] of [[-9, 88, 15], [176, 258, 66], [452, W, 248]]) if (b.x > from && b.x < to && b.y <= FLOOR - h + 1) return FLOOR - h; return FLOOR; };
  const fresh = (k) => ({ k, x: SPOTS[k].x, y: FLOOR - SPOTS[k].h, vy: 0, mode: 'wait', t: 0, run: 0, squash: 0, deep: 0, lock: 0, full: 1, hit: null, from: null });
  const init = () => ({ t: 0, round: 0, bots: [0, 1, 2].map(fresh), dust: [], rings: [], cracks: [], held: -1, shake: 0, last: -9 });
  const equal = (S, P) => P.mode === 'All the same' || (P.mode === 'Take turns' && S.round % 2 === 1);

  function land(S, b, P, floor) {
    const speed = b.vy / UNIT, G = GROUNDS[P.ground], s = score(speed, G.wet), same = equal(S, P), [word, rank] = tier(s);
    // "the same" gives every landing what suits a fall of about 120 units
    const force = same ? 0.66 : clamp(speed / MAX, 0, 1) * (s < 1 ? 0.3 : 1), loud = same ? 2 : rank;
    b.y = floor; b.vy = 0; b.mode = 'land'; b.t = 0; b.squash = force; b.deep = force;
    b.full = P.lock * (same ? 0.6 : s > 40 ? 1 : s > 7 ? 0.15 : 0); b.lock = b.full;
    b.hit = { speed, word: same ? 'thud' : word, rank: loud, t: 0 };
    if (loud > 1 || same) for (const way of [-1, 1]) U.fx.add(S.dust, b.x + way * 8, floor - 3, Math.round(3 + force * force * 20), { dir: way > 0 ? -0.45 : Math.PI + 0.45, spread: 0.8, speed: 70 + force * 170, life: 0.35 + force * 0.6, color: G.dust, r: 2 + force * 4.5, g: 90 });
    for (let k = 0; k < loud; k++) S.rings.push({ x: b.x, y: floor, t: -k * 0.09, size: 24 + loud * 26, color: SPOTS[b.k].color });
    if (loud > 2) { S.shake = 1; if (P.ground === 'Street' && floor === FLOOR) { S.cracks.push({ x: b.x, t: 0 }); if (S.cracks.length > 4) S.cracks.shift(); } }
  }

  function update(S, dt, P, I) {
    dt = Math.min(dt, 0.033); S.t += dt;
    const m = I.mouse;
    if (!I.auto && m.clicked) {
      let best = 62; S.held = -1;
      S.bots.forEach((b, k) => { const d = Math.hypot(m.x - b.x, m.y - (b.y - TALL / 2)); if (d < best) { best = d; S.held = k; } });
      if (S.held >= 0) { S.bots[S.held].hit = null; S.bots[S.held].lock = 0; S.bots[S.held].squash = 0; S.last = S.t; }
    }
    if (S.held >= 0) {
      const b = S.bots[S.held];
      S.last = S.t;
      if (m.down) { b.mode = 'held'; b.x = lerp(b.x, clamp(m.x, 20, W - 20), 1 - Math.exp(-dt * 25)); b.y = lerp(b.y, clamp(m.y + TALL / 2, 66, FLOOR), 1 - Math.exp(-dt * 25)); }
      else { b.mode = 'fall'; b.vy = 0; b.vx = 0; S.held = -1; }
    }
    const busy = S.t - S.last < 3.2; // somebody is dropping robots, so the street waits
    if (!busy) S.clock = (S.clock || 0) + dt;
    const c = S.clock || 0;
    for (const b of S.bots) {
      const spot = SPOTS[b.k], way = Math.sign(spot.land - spot.x);
      b.t += dt;
      if (b.hit) b.hit.t += dt;
      if (b.mode === 'wait' && !busy && c > 0.35 + b.k * 0.42) { b.mode = 'walk'; b.t = 0; }
      if (b.mode === 'walk') { b.x += way * 95 * dt; b.run += dt * 2.4; if ((spot.edge - b.x) * way <= 0) { b.mode = 'fall'; b.vx = way * 60; b.vy = 0; } }
      if (b.mode === 'fall') {
        const floor = under(b); b.vy += GRAVITY * dt; b.y += b.vy * dt - GRAVITY * dt * dt / 2; b.x += (b.vx || 0) * dt;
        if (b.y >= floor) land(S, b, P, floor);
      } else if (b.mode === 'land') {
        b.lock = Math.max(0, b.lock - dt);
        b.squash = b.lock > 0.12 ? lerp(b.squash, b.deep * 0.8, 1 - Math.exp(-dt * 12)) : b.squash * Math.exp(-dt * 9);
      } else if (b.mode === 'home') {
        const u = ease(b.t / 0.5); b.x = lerp(b.from[0], spot.x, u); b.y = lerp(b.from[1], FLOOR - spot.h, u) - Math.sin(Math.PI * u) * 46;
        if (b.t >= 0.5) b.mode = 'wait';
      }
    }
    if (c > 3.9) { S.clock = -0.5; S.round++; S.cracks = []; for (const b of S.bots) { b.mode = 'home'; b.t = 0; b.from = [b.x, b.y]; b.hit = null; b.lock = 0; b.squash = 0; } }
    S.shake = Math.max(0, S.shake - dt * 3.2);
    for (const r of S.rings) r.t += dt; S.rings = S.rings.filter((r) => r.t < 0.6);
    for (const k of S.cracks) k.t += dt;
    U.fx.step(S.dust, dt);
  }

  function draw(ctx, S, P) {
    if (key !== P.ground) scenery(P.ground);
    U.clear(ctx, H);
    ctx.save(); ctx.translate(0, Math.sin(S.t * 70) * 5 * S.shake * S.shake);
    ctx.drawImage(back, 0, -6, W, 6); ctx.drawImage(back, 0, 0, W, H);
    for (const k of S.cracks) { ctx.strokeStyle = '#4b4468'; ctx.lineWidth = 2.5; ctx.beginPath(); for (const a of [-1, -0.45, 0.4, 1]) { const u = ease(k.t * 12); ctx.moveTo(k.x, FLOOR + 2); ctx.lineTo(k.x + a * 20 * u, FLOOR + 8); ctx.lineTo(k.x + a * 42 * u, FLOOR + 10 + (1 - Math.abs(a)) * 12); } ctx.stroke(); }
    for (const r of S.rings) if (r.t > 0) { const u = r.t / 0.6; ctx.globalAlpha = (1 - u) * 0.9; ctx.strokeStyle = '#fff6df'; ctx.lineWidth = 3.5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(r.x, r.y, r.size * (0.3 + u), Math.PI, 0); ctx.stroke(); }
    ctx.globalAlpha = 1;
    S.bots.forEach((b, k) => {
      const ink = P.ground === 'Snow' ? '#2a2350' : '#fff8ea', color = SPOTS[k].color, way = Math.sign(SPOTS[k].land - SPOTS[k].x), air = b.mode === 'fall' || b.mode === 'held' || b.mode === 'home';
      if (b.mode === 'fall' && b.vy > 90) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = clamp(b.vy / 900, 0, 0.6); for (const d of [-14, 0, 14]) ctx.fillRect(b.x + d - 1, b.y - TALL - 8 - b.vy * 0.07, 2.5, b.vy * 0.07); ctx.globalAlpha = 1; }
      if (b.mode === 'fall' || b.mode === 'held') { ctx.fillStyle = '#1d164455'; ctx.beginPath(); ctx.ellipse(b.x, FLOOR + 4, 10 + 10 * clamp(1 - (FLOOR - b.y) / 260, 0, 1), 4, 0, 0, 7); ctx.fill(); }
      const q = b.squash * P.squash, stretch = b.mode === 'fall' ? clamp(b.vy / 2600, 0, 0.2) * P.squash : 0;
      U.hero(ctx, b.x, b.y, { h: TALL, color, face: way, sx: 1 + q * 0.42 - stretch * 0.5, sy: 1 - q * 0.5 + stretch, air, run: b.mode === 'walk' ? b.run : undefined, hurt: b.hit && b.hit.rank > 2 && b.hit.t < 0.35 });
      if (b.hit) {
        const u = ease(b.hit.t * 6), y = b.y - TALL - 24 - 10 * u, label = b.hit.word;
        ctx.font = U.font(15, 700); const w = ctx.measureText(label).width + 22;
        const x = clamp(b.x, w / 2 + 6, W - w / 2 - 6);
        ctx.globalAlpha = u; ctx.fillStyle = '#fff8ea'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 18, w, 26, 13); ctx.fill(); U.text(ctx, label, x, y, '#3a2f63', 14, 'center'); ctx.globalAlpha = 1;
      }
      // what is left of the time without control
      if (b.lock > 0) { const y = FLOOR + 31; ctx.fillStyle = '#2a2350'; ctx.beginPath(); ctx.roundRect(b.x - 38, y - 6, 76, 12, 6); ctx.fill(); ctx.fillStyle = '#ff6f7d'; ctx.beginPath(); ctx.roundRect(b.x - 36, y - 4, Math.max(8, 72 * b.lock / b.full), 8, 4); ctx.fill(); U.text(ctx, 'cannot move', b.x, y + 20, ink, 12, 'center'); }
      else if (b.hit) U.text(ctx, `${Math.round(b.hit.speed)} u/s`, b.x, FLOOR + 50, ink, 12, 'center');
    });
    for (const p of S.dust) { ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * 0.9; U.circle(ctx, p.x, Math.min(p.y, FLOOR + 2), p.r, p.color); }
    ctx.globalAlpha = 1; ctx.restore();
    const same = equal(S, P), label = same ? 'All land the same' : 'Landing fits the impact';
    ctx.font = U.font(15, 700); const w = ctx.measureText(label).width + 44;
    ctx.fillStyle = same ? '#ff8b93' : '#8be0b4'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2 - 40, 14, w, 32, 16); ctx.fill();
    U.text(ctx, label, W / 2 - 40, 35, '#2a2350', 14, 'center');
  }

  define('landing-and-footing', {
    h: H,
    hint: 'Lift a robot as high as you like and let it go. Dust, squash, noise and the time it cannot move follow the speed of the impact. Choose All the same to see a curb hit like a roof.',
    tip: 'Lift a robot and let go',
    params: [
      { k: 'mode', label: 'Landings', type: 'select', options: ['Take turns', 'By impact', 'All the same'], v: 'Take turns' },
      { k: 'ground', label: 'Ground', type: 'select', options: ['Street', 'Snow', 'Puddle'], v: 'Street' },
      { k: 'squash', label: 'Squash', min: 0, max: 1.5, step: 0.1, v: 1, unit: '' },
      { k: 'lock', label: 'Longest recovery', min: 0, max: 1.5, step: 0.1, v: 1, unit: 's' },
    ],
    init, update, draw,
  });
})();
