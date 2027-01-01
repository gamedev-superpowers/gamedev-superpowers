// One minute on a picnic cloth full of ants. The visitor only steers; the weapons fire on their own timers.
// Without the choice at each level the same crowd meets the same pea shooter for the whole minute.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, TAU = Math.PI * 2, LENGTH = 60, MOST = 130;
  const CARDS = [
    { id: 'peas', name: 'More peas', color: '#7dbb4e' }, { id: 'forks', name: 'Forks', color: '#9db4c4' }, { id: 'chili', name: 'Chili', color: '#e4503c' },
    { id: 'boots', name: 'Boots', color: '#d9964a' }, { id: 'magnet', name: 'Magnet', color: '#b07ad0' },
  ];
  const INK = '#402a2c';
  const oval = (c, x, y, a, b, fill, turn = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, TAU); c.fill(); };
  const made = {};
  const sprite = (key, size, paint) => { if (!made[key]) { const el = made[key] = document.createElement('canvas'); el.width = el.height = size * 2; const c = el.getContext('2d'); c.scale(2, 2); c.translate(size / 2, size / 2); paint(c); } return made[key]; };

  // An ant seen from above with its head to the right. Two frames make the walk.
  function bug(big, frame, hit) {
    return sprite(`bug${big}${frame}${hit}`, 44, (c) => {
      const k = big ? 1.55 : 1; c.scale(k, k);
      const body = hit ? '#fff' : big ? '#5d3a8c' : '#4a2b33', lit = hit ? '#fff' : big ? '#9a73c9' : '#8b5560';
      c.strokeStyle = hit ? '#fff' : '#2c1a22'; c.lineWidth = 1.5; c.lineCap = 'round';
      for (const s of [-1, 1]) for (let j = -1; j < 2; j++) { const step = ((j + frame + (s > 0 ? 1 : 0)) & 1 ? 2.2 : -2.2); c.beginPath(); c.moveTo(j * 2, 0); c.lineTo(j * 4 + step * 0.5, s * 6); c.lineTo(j * 6 + step, s * 9); c.stroke(); }
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(8, s * 2); c.quadraticCurveTo(12, s * 6, 14, s * 4); c.stroke(); }
      oval(c, -6.5, 0, big ? 7.5 : 6, big ? 6.4 : 4.8, body); oval(c, 0, 0, 3.4, 3, body); oval(c, 6.3, 0, 4.1, 3.9, body);
      oval(c, -7.5, -1.8, 3, 1.5, lit); oval(c, 6, -1.4, 1.6, 0.9, lit);
      if (!hit) for (const s of [-1, 1]) oval(c, 8, s * 2, 1.2, 1.2, '#fff6df');
    });
  }
  const sugar = () => sprite('sugar', 18, (c) => { c.fillStyle = '#fff'; c.strokeStyle = '#3f9fb5'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -6.5); c.lineTo(5, 0); c.lineTo(0, 6.5); c.lineTo(-5, 0); c.closePath(); c.fillStyle = '#8fe3ea'; c.fill(); c.stroke(); c.fillStyle = '#eafcff'; c.beginPath(); c.moveTo(0, -5); c.lineTo(0, 5); c.lineTo(-3.6, 0); c.fill(); });
  const cloth = () => {
    if (!made.cloth) {
      const el = made.cloth = document.createElement('canvas'); el.width = el.height = 160; const c = el.getContext('2d'); // two checks of 40 units at double size
      c.fillStyle = '#fbf1e2'; c.fillRect(0, 0, 160, 160); c.fillStyle = 'rgba(240,150,128,0.42)'; c.fillRect(0, 0, 80, 160); c.fillRect(0, 0, 160, 80);
      c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1; for (let k = 0; k < 160; k += 5) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 160); c.stroke(); } c.strokeStyle = 'rgba(150,70,60,0.06)'; for (let k = 0; k < 160; k += 5) { c.beginPath(); c.moveTo(0, k); c.lineTo(160, k); c.stroke(); }
    }
    return made.cloth;
  };
  function icon(c, id, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
    if (id === 'peas') for (const [a, b, r] of [[-7, 4, 7], [7, 5, 7], [0, -6, 8]]) { oval(c, a, b, r, r, '#4f8d34'); oval(c, a - 0.5, b - 1, r - 1.6, r - 1.8, '#8fd05c'); oval(c, a - 2, b - 3, 2, 1.4, '#e6ffc9'); }
    if (id === 'forks') { c.rotate(0.6); c.strokeStyle = '#5f7686'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 15); c.lineTo(0, 0); c.stroke(); c.strokeStyle = '#c4d5e0'; c.lineWidth = 2.6; c.stroke(); c.strokeStyle = '#5f7686'; c.lineWidth = 2.6; for (const a of [-5, 0, 5]) { c.beginPath(); c.moveTo(a, -14); c.lineTo(a, -4); c.lineTo(0, 1); c.stroke(); } }
    if (id === 'chili') { c.fillStyle = '#c93626'; c.beginPath(); c.moveTo(-7, -9); c.bezierCurveTo(14, -12, 14, 8, -12, 14); c.bezierCurveTo(0, 6, -4, 0, -7, -9); c.fill(); c.strokeStyle = '#ff9a7d'; c.lineWidth = 2; c.beginPath(); c.moveTo(3, -5); c.quadraticCurveTo(6, 0, 1, 5); c.stroke(); c.strokeStyle = '#4f8d34'; c.lineWidth = 4; c.beginPath(); c.moveTo(-3, -10); c.lineTo(-7, -16); c.stroke(); }
    if (id === 'boots') { c.fillStyle = '#a8622c'; c.beginPath(); c.moveTo(-9, -14); c.lineTo(3, -14); c.lineTo(4, 0); c.quadraticCurveTo(15, 2, 14, 10); c.lineTo(-9, 10); c.fill(); c.fillStyle = INK; c.fillRect(-10, 9, 25, 4); c.fillStyle = '#f2c489'; c.fillRect(-9, -14, 12, 4); }
    if (id === 'magnet') { c.strokeStyle = '#8b4db0'; c.lineWidth = 8; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-9, -12); c.lineTo(-9, 2); c.arc(0, 2, 9, Math.PI, 0, true); c.lineTo(9, -12); c.stroke(); c.strokeStyle = '#eee6f4'; c.beginPath(); c.moveTo(-9, -13); c.lineTo(-9, -7); c.moveTo(9, -13); c.lineTo(9, -7); c.stroke(); }
    c.restore();
  }
  const place = (k) => ({ x: 86 + k * 160, y: 124, w: 148, h: 158 });

  function fresh(S, P) {
    Object.assign(S, { time: 0, x: 0, y: 0, face: 1, speed: 0, hp: 6, safe: 0, blink: 0, xp: 0, need: 4, level: 1, have: { peas: 1, forks: 0, chili: 0, boots: 0, magnet: 0 }, bugs: [], shots: [], gems: [], fx: [], spawn: 0, pea: 0, puff: 1.5, ring: 9, turn: 0, offer: null, over: 0, won: false, downs: 0, mode: P.choices, run: (S.run || 0) + 1, grown: 9 });
    S.rand = U.rng(S.run * 77 + 5);
  }
  function hurt(S, e, n) { e.hp -= n; e.hit = 0.09; if (e.hp > 0 || e.dead) return; e.dead = true; S.downs++; S.gems.push({ x: e.x, y: e.y, v: e.big ? 4 : 1 }); if (S.fx.length < 160) U.fx.add(S.fx, e.x, e.y, 5, { color: e.big ? '#9a73c9' : '#7a4450', speed: 90, g: 0, life: 0.4, r: 2 }); }
  function choose(S, k) { const c = S.offer.cards[k]; S.have[c.id]++; S.offer = null; S.grown = 0; S.safe = 0.8; }

  function step(S, dt, P, I) {
    if (S.over) { S.over += dt; U.fx.step(S.fx, dt); if (S.over > 2.4) fresh(S, P); return; }
    if (S.offer) {
      S.offer.age += dt;
      let pick = -1;
      if (I.auto) { if (S.offer.age > 1.15) pick = S.offer.best; }
      else {
        for (let k = 0; k < 3; k++) { const b = place(k); if (I.mouse.clicked && I.mouse.x > b.x - 6 && I.mouse.x < b.x + b.w + 6 && I.mouse.y > b.y - 10 && I.mouse.y < b.y + b.h + 10) pick = k; if (I.pressed.has(`Digit${k + 1}`)) pick = k; }
      }
      if (pick >= 0) choose(S, pick);
      return;
    }
    S.time += dt; S.grown += dt; S.safe -= dt; S.blink -= dt; S.ring += dt;
    if (S.time >= LENGTH) { S.won = true; S.over = 0.01; for (const e of S.bugs) U.fx.add(S.fx, e.x, e.y, 2, { color: '#f6cf5c', speed: 120, g: 0, life: 0.9, r: 2.5 }); S.bugs.length = 0; return; }
    // The only control: a direction.
    let dx = 0, dy = 0;
    if (I.auto) {
      const near = S.gems.reduce((a, g) => { const d = Math.hypot(g.x - S.x, g.y - S.y); return d < a.d ? { d, g } : a; }, { d: 260, g: null });
      if (near.g) { dx += (near.g.x - S.x) / near.d * 0.9; dy += (near.g.y - S.y) / near.d * 0.9; }
      for (const e of S.bugs) { const ax = S.x - e.x, ay = S.y - e.y, d = Math.hypot(ax, ay) + 1; if (d < 130) { const k = (1 - d / 130) ** 2 * 2.6; dx += (ax / d) * k - (ay / d) * k * 0.35; dy += (ay / d) * k + (ax / d) * k * 0.35; } }
      S.sx = U.lerp(S.sx || 0, dx, 0.12); S.sy = U.lerp(S.sy || 0, dy, 0.12); dx = S.sx; dy = S.sy;
    } else {
      const k = I.keys; dx = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); dy = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
      if (!dx && !dy && I.mouse.down) { dx = (I.mouse.x - W / 2) / 40; dy = (I.mouse.y - H / 2) / 40; if (Math.hypot(dx, dy) < 0.3) dx = dy = 0; }
    }
    const size = Math.max(1, Math.hypot(dx, dy)), fast = 92 * (1 + S.have.boots * 0.18);
    S.x += (dx / size) * fast * dt; S.y += (dy / size) * fast * dt; S.speed = Math.hypot(dx, dy) / size; if (Math.abs(dx) > 0.15) S.face = Math.sign(dx);
    // The clock sends them thicker and tougher, always from outside the view.
    S.spawn += dt * P.crowd * (2.6 + S.time * 0.17);
    while (S.spawn > 1) { S.spawn--; if (S.bugs.length >= MOST) continue; const a = S.rand() * TAU, big = S.time > 16 && S.rand() < 0.1 + S.time / 400, tough = 1 + S.time / 34; S.bugs.push({ x: S.x + Math.cos(a) * 385, y: S.y + Math.sin(a) * 265, hp: (big ? 8 : 2) * tough, big, v: (big ? 34 : 46 + S.rand() * 16) + S.time * 0.4, a: 0, hit: 0, fork: 0 }); }
    const bugs = S.bugs;
    for (let i = 0; i < bugs.length; i++) {
      const e = bugs[i], ex = S.x - e.x, ey = S.y - e.y, d = Math.hypot(ex, ey) + 0.01; e.a = Math.atan2(ey, ex); e.hit -= dt; e.fork -= dt;
      const v = e.hit > 0 ? -20 : e.v; e.x += (ex / d) * v * dt; e.y += (ey / d) * v * dt;
      for (let j = i + 1; j < bugs.length; j++) { const o = bugs[j], ox = o.x - e.x, oy = o.y - e.y, room = e.big || o.big ? 24 : 16, q = ox * ox + oy * oy; if (q < room * room && q > 0.01) { const l = Math.sqrt(q), k = (room - l) / l * 0.25; e.x -= ox * k; e.y -= oy * k; o.x += ox * k; o.y += oy * k; } }
      if (d < (e.big ? 25 : 18) && S.safe <= 0) { S.hp--; S.safe = S.blink = 0.8; U.fx.add(S.fx, S.x, S.y - 12, 10, { color: '#e4503c', speed: 130, g: 0 }); if (S.hp <= 0) { S.over = 0.01; U.fx.add(S.fx, S.x, S.y - 12, 26, { color: C.info, speed: 190, g: 0, life: 0.9, r: 3 }); return; } }
    }
    // Every weapon waits for its own timer and aims itself.
    S.pea -= dt;
    if (S.pea <= 0) {
      const aim = bugs.map((e) => ({ e, d: Math.hypot(e.x - S.x, e.y - S.y) })).filter((o) => o.d < 250).sort((a, b) => a.d - b.d);
      if (aim.length) { S.pea = Math.max(0.22, 0.55 - S.have.peas * 0.05); for (let k = 0; k < S.have.peas; k++) { const o = aim[k % aim.length].e, a = Math.atan2(o.y - S.y + 12, o.x - S.x) + (k >= aim.length ? 0.2 * (k % 2 ? 1 : -1) : 0); S.shots.push({ x: S.x, y: S.y - 12, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, life: 0.95, hot: S.have.chili > 0 }); } }
    }
    for (const s of S.shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; for (const e of bugs) if (!e.dead && Math.hypot(e.x - s.x, e.y - s.y) < (e.big ? 17 : 12)) { s.life = 0; hurt(S, e, 2); if (s.hot) { for (const o of bugs) if (!o.dead && Math.hypot(o.x - s.x, o.y - s.y) < 34) hurt(S, o, 1 + S.have.chili * 0.6); if (S.fx.length < 160) U.fx.add(S.fx, s.x, s.y, 5, { color: '#ff8a3c', speed: 110, g: 0, life: 0.3, r: 3 }); } break; } }
    S.turn += dt * 3.1;
    for (let k = 0; k < S.have.forks * 2; k++) { const a = S.turn + k / (S.have.forks * 2) * TAU, fx = S.x + Math.cos(a) * 62, fy = S.y - 8 + Math.sin(a) * 62; for (const e of bugs) if (!e.dead && e.fork <= 0 && Math.hypot(e.x - fx, e.y - fy) < (e.big ? 24 : 18)) { e.fork = 0.3; hurt(S, e, 3); } }
    if (S.have.chili) { S.puff -= dt; if (S.puff <= 0) { S.puff = 2.2; S.ring = 0; const reach = 70 + S.have.chili * 14; for (const e of bugs) if (!e.dead && Math.hypot(e.x - S.x, e.y - S.y) < reach) hurt(S, e, 2 + S.have.chili); } }
    S.shots = S.shots.filter((s) => s.life > 0); S.bugs = bugs.filter((e) => !e.dead && Math.hypot(e.x - S.x, e.y - S.y) < 520);
    const reach = 42 * (1 + S.have.magnet * 0.55);
    for (const g of S.gems) { const gx = S.x - g.x, gy = S.y - 8 - g.y, d = Math.hypot(gx, gy); if (d < reach) g.pull = true; if (g.pull) { const v = Math.min(d, 330 * dt); g.x += (gx / (d + 0.01)) * v; g.y += (gy / (d + 0.01)) * v; } if (d < 12) { g.gone = true; S.xp += g.v; } }
    S.gems = S.gems.filter((g) => !g.gone); if (S.gems.length > 160) S.gems.shift();
    if (S.xp >= S.need) {
      S.xp -= S.need; S.need += 2; S.level++; S.grown = 0;
      if (P.choices) {
        const pool = CARDS.slice(), cards = []; while (cards.length < 3) cards.push(pool.splice(Math.floor(S.rand() * pool.length), 1)[0]);
        const want = ['chili', 'forks', 'peas', 'boots', 'magnet'], value = (c) => want.indexOf(c.id) + S.have[c.id] * 1.5;
        S.offer = { cards, age: 0, best: cards.reduce((b, c, k) => (value(c) < value(cards[b]) ? k : b), 0) };
      }
    }
    U.fx.step(S.fx, dt);
  }

  define('survivors-likes', {
    h: H,
    hint: 'You only steer. Pick one of three cards at each level and last a minute. Then turn the choices off and meet the same crowd with what you started with.',
    play: { controls: 'arrow keys, or hold and drag', tap: 'steer' },
    params: [
      { k: 'choices', label: 'Choose at each level', type: 'bool', v: true },
      { k: 'crowd', label: 'Size of the crowd', min: 0.4, max: 2, step: 0.1, v: 1, unit: '×' },
    ],
    init(P) { const S = { t: 0 }; fresh(S, P); const idle = { auto: true, keys: new Set(), pressed: new Set(), mouse: {} }; for (let k = 0; k < 1500 && S.time < 19; k++) step(S, 1 / 30, P, idle); return S; },
    update(S, dt, P, I) { S.t += dt; S.steered = !I.auto; if (S.mode !== P.choices) fresh(S, P); step(S, dt, P, I); },
    draw(ctx, S, P) {
      const cx = Math.round(W / 2 - S.x), cy = Math.round(H / 2 + 8 - S.y), wrap = (v) => ((v % 80) + 80) % 80;
      for (let x = wrap(cx) - 80; x < W; x += 80) for (let y = wrap(cy) - 80; y < H; y += 80) ctx.drawImage(cloth(), x, y, 80.5, 80.5);
      // Picnic things lie at fixed places on the endless cloth, so the movement can be read.
      const col = Math.floor((S.x - W / 2) / 260), row = Math.floor((S.y - H / 2) / 230);
      for (let i = col; i < col + 5; i++) for (let j = row; j < row + 4; j++) {
        const h = (((i * 2 + j) % 3) + 3) % 3 / 3, x = cx + i * 260 + U.hash(i, j, 4) * 130 + 40, y = cy + j * 230 + U.hash(i, j, 5) * 110 + 40;
        oval(ctx, x + 4, y + 7, 41, 38, 'rgba(110,50,45,0.16)');
        if (h < 0.4) { oval(ctx, x, y, 40, 38, '#dcecf0'); oval(ctx, x, y, 35, 33, '#fdfefe'); oval(ctx, x, y, 25, 23, '#e6f1f4'); ctx.fillStyle = '#e4503c'; ctx.beginPath(); ctx.moveTo(x - 20, y - 4); ctx.lineTo(x + 20, y - 4); ctx.lineTo(x, y + 17); ctx.fill(); ctx.fillStyle = '#5da04a'; ctx.fillRect(x - 21, y - 9, 42, 5); for (const k of [-8, 0, 8]) oval(ctx, x + k, y + 2 + (k ? 0 : 5), 1.4, 2.4, INK); }
        else if (h < 0.7) { oval(ctx, x, y, 38, 36, '#d99a55'); oval(ctx, x, y, 33, 31, '#f0c083'); for (let k = 0; k < 8; k++) oval(ctx, x + Math.cos(k * 2.4) * (8 + k * 2.4), y + Math.sin(k * 2.4) * (8 + k * 2.2), 4, 3.6, '#6b3a28'); }
        else { oval(ctx, x, y, 32, 32, '#c94f6d'); oval(ctx, x, y, 27, 27, '#f5c5b5'); oval(ctx, x, y, 22, 22, '#ffd75e'); oval(ctx, x - 6, y - 6, 7, 6, '#fff3b8'); }
      }
      ctx.save(); ctx.translate(cx, cy);
      for (const g of S.gems) ctx.drawImage(sugar(), g.x - 9, g.y - 9 + Math.sin(S.t * 4 + g.x) * 1.5, 18, 18);
      if (S.have.chili && S.ring < 0.45) { const u = S.ring / 0.45, r = (70 + S.have.chili * 14) * Math.sqrt(u); oval(ctx, S.x, S.y, r, r, `rgba(255,122,60,${0.35 * (1 - u)})`); ctx.strokeStyle = `rgba(228,80,60,${1 - u})`; ctx.lineWidth = 5 * (1 - u) + 1; ctx.beginPath(); ctx.arc(S.x, S.y, r, 0, TAU); ctx.stroke(); }
      for (const e of S.bugs) { oval(ctx, e.x + 1, e.y + 5, e.big ? 18 : 11, e.big ? 9 : 5, 'rgba(70,30,35,0.2)'); ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.a); ctx.drawImage(bug(e.big, Math.floor(S.time * 9 + e.v) & 1, e.hit > 0), -22, -22, 44, 44); ctx.restore(); }
      if (!S.over || S.won) {
        oval(ctx, S.x, S.y + 1, 15, 5, 'rgba(50,20,25,0.35)');
        ctx.globalAlpha = S.blink > 0 && Math.floor(S.blink * 6) % 2 ? 0.45 : 1; U.hero(ctx, S.x, S.y + 3, { h: 50, color: '#2b9fc4', face: S.face, run: S.speed > 0.1 ? S.time * 11 : 0 }); ctx.globalAlpha = 1;
        ctx.strokeStyle = '#5f7686'; for (let k = 0; k < S.have.forks * 2; k++) { const a = S.turn + k / (S.have.forks * 2) * TAU; ctx.save(); ctx.translate(S.x + Math.cos(a) * 62, S.y - 8 + Math.sin(a) * 62); ctx.rotate(a + Math.PI - 0.6); icon(ctx, 'forks', 0, 0, 0.95); ctx.restore(); }
      }
      for (const s of S.shots) { if (s.hot) { oval(ctx, s.x - s.vx * 0.022, s.y - s.vy * 0.022, 7, 7, 'rgba(255,150,60,0.55)'); oval(ctx, s.x, s.y, 6.5, 6.5, '#ff7a3c'); oval(ctx, s.x, s.y, 3.5, 3.5, '#ffe28a'); } else { oval(ctx, s.x, s.y, 5.5, 5.5, '#4f8d34'); oval(ctx, s.x - 1, s.y - 1, 3.8, 3.8, '#a5e070'); } }
      for (const p of S.fx) { ctx.globalAlpha = U.clamp(p.life / p.max, 0, 1); oval(ctx, p.x, p.y, p.r, p.r, p.color); } ctx.globalAlpha = 1;
      if (S.grown < 0.7) { const u = S.grown / 0.7; ctx.strokeStyle = `rgba(63,159,181,${1 - u})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(S.x, S.y - 10, 20 + u * 60, 0, TAU); ctx.stroke(); }
      ctx.restore();
      // Level bar, clock, hearts, and what the run has become.
      ctx.fillStyle = INK; ctx.fillRect(0, 0, W, 12); ctx.fillStyle = '#62cfdc'; ctx.fillRect(2, 2, (W - 4) * U.clamp(S.xp / S.need, 0, 1), 8);
      const plate = (x, y, w, h) => { ctx.fillStyle = 'rgba(64,42,44,0.9)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); };
      plate(W / 2 - 38, 20, 76, 30); U.text(ctx, `0:${String(Math.floor(Math.min(59, S.time))).padStart(2, '0')}`, W / 2, 41, '#fff6df', 18, 'center');
      plate(12, 20, 128, 30); for (let k = 0; k < 6; k++) { ctx.globalAlpha = k < S.hp ? 1 : 0.25; U.prop(ctx, 'heart', 26 + k * 20, 43, 16); } ctx.globalAlpha = 1;
      const held = CARDS.filter((c) => S.have[c.id]); plate(12, H - 48, held.length * 44 + 8, 38); held.forEach((c, k) => { icon(ctx, c.id, 34 + k * 44, H - 29, 0.75); if (S.have[c.id] > 1) U.text(ctx, String(S.have[c.id]), 53 + k * 44, H - 15, '#fff6df', 12, 'right'); });
      plate(W - 104, 20, 92, 30); U.text(ctx, `Level ${S.level}`, W - 58, 40, '#fff6df', 14, 'center');
      if (S.offer) {
        ctx.fillStyle = 'rgba(52,28,34,0.5)'; ctx.fillRect(0, 12, W, H);
        U.text(ctx, 'Choose one', W / 2, 104, '#fff6df', 20, 'center');
        S.offer.cards.forEach((c, k) => {
          const b = place(k), u = U.clamp(S.offer.age * 5 - k * 0.5, 0, 1), rise = (1 - u) ** 2 * 60, chosen = S.offer.best === k && S.offer.age > 0.75 && !S.steered;
          ctx.save(); ctx.globalAlpha = u; ctx.translate(b.x + b.w / 2, b.y + b.h / 2 + rise); if (chosen) ctx.scale(1.07, 1.07);
          ctx.fillStyle = 'rgba(40,18,22,0.4)'; ctx.beginPath(); ctx.roundRect(-b.w / 2 + 3, -b.h / 2 + 7, b.w, b.h, 12); ctx.fill();
          ctx.fillStyle = chosen ? '#ffd75e' : '#fff6df'; ctx.beginPath(); ctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 12); ctx.fill();
          ctx.fillStyle = c.color; ctx.beginPath(); ctx.roundRect(-b.w / 2 + 7, -b.h / 2 + 7, b.w - 14, 100, 8); ctx.fill(); oval(ctx, 0, -22, 36, 36, 'rgba(255,255,255,0.35)');
          icon(ctx, c.id, 0, -22, 1.7); U.text(ctx, c.name, 0, 52, INK, 16, 'center'); ctx.restore();
        });
      }
      if (S.over) { const u = U.clamp(S.over * 4, 0, 1); ctx.globalAlpha = u; plate(W / 2 - 130, 150, 260, 74); U.text(ctx, S.won ? 'You lasted the minute' : `Overrun at 0:${String(Math.floor(S.time)).padStart(2, '0')}`, W / 2, 182, S.won ? '#ffd75e' : '#ff9c8c', 19, 'center'); U.text(ctx, `${S.downs} ants chased off`, W / 2, 207, '#fff6df', 14, 'center'); ctx.globalAlpha = 1; }
    },
  });
})();
