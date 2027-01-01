// A tea corner with a shelf to arrange and a guest who would like a cup. The same room gets one rule more, plants that
// die on a timer, and the hands that were moving mugs do nothing but water.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 400, TAU = Math.PI * 2, INK = '#4a2f2b';
  const BOARD = [{ y: 128, a: 40, b: 338 }, { y: 210, a: 40, b: 338 }, { y: 316, a: 268, b: 606 }], TRAY = 418, TEA = ['#e8745f', '#5aa9a0', '#f0b84c', '#9a82d4'];
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const START = [['cup', 78, 0, 0], ['books', 142, 0], ['cup', 212, 0, 1], ['jar', 282, 0, '#c9d8a0'], ['cup', 92, 1, 2], ['pot', 168, 1], ['cup', 246, 1, 3], ['cat', 304, 1], ['jar', 306, 2, '#f3c7b0'], ['lamp', 582, 2]];
  const WIDE = { cup: 30, books: 46, jar: 28, pot: 50, cat: 30, lamp: 32 };
  const fresh = () => ({ t: 0, items: START.map(([kind, x, b, c]) => ({ kind, x, y: BOARD[b].y, b, c, v: 0, squash: 0, held: false })), plants: [62, 136, 210].map((x, i) => ({ x, wet: 1 - i * 0.2, grow: 0.45 + i * 0.2, dead: 0, pour: 0 })), hand: { x: 300, y: 240, down: 0 }, plan: null, rest: 0.25, step: 0, item: null, wish: 1, sip: 0, glad: 0, lit: 1, fear: 0, timer: false, fun: 0, chores: 0, lost: 0, sparks: [] });
  const sparkle = (S, x, y, n, c) => { for (let i = 0; i < n; i++) S.sparks.push({ x, y, a: i / n * TAU, t: 0, c }); };

  // Nearest free place on a board, so that nothing ever falls or overlaps.
  function room(S, item, x, b) {
    const { a, b: end } = BOARD[b], half = WIDE[item.kind] / 2, free = (q) => q - half >= a && q + half <= end && !(b === 2 && Math.abs(q - TRAY) < 34 + half) && S.items.every((o) => o === item || o.held || o.b !== b || Math.abs(o.x - q) > half + WIDE[o.kind] / 2);
    for (let d = 0; d < 340; d += 4) { if (free(x + d)) return x + d; if (free(x - d)) return x - d; } return null;
  }
  function drop(S, item, x, y) {
    item.held = false; S.item = null; S.fun++;
    if (item.kind === 'cup' && Math.abs(x - TRAY) < 48 && y > 220) {
      if (item.c === S.wish && !S.sip) { item.b = -1; item.x = TRAY; item.y = y; S.sip = 2.6; S.cup = item; return; }
    }
    let b = y < 136 ? 0 : y < 222 ? 1 : 2; if (x > 350) b = 2;
    for (const k of [b, 1, 0, 2]) { const q = room(S, item, x, k); if (q != null) { item.b = k; item.x = q; item.y = Math.min(y, BOARD[k].y); item.v = 0; return; } }
  }
  function water(S, p) { p.pour = 0.7; S.chores++; if (p.dead) { p.dead = 0; p.grow = 0.25; } p.wet = 1; p.grow = Math.min(1, p.grow + 0.12); }

  // The hands that play when nobody does: with a timer they watch the driest plant, without one they potter about.
  function choose(S) {
    if (S.timer) { const p = S.plants.reduce((a, b) => ((b.dead ? 2 : b.wet) < (a.dead ? 2 : a.wet) ? b : a)); S.plan = { p, x: p.x + 6, y: 236 }; return; }
    S.step++; const gift = S.step % 3 === 2 && !S.sip, item = gift ? S.items.find((i) => i.kind === 'cup' && i.c === S.wish) : S.items[(S.step * 3) % S.items.length];
    const b = (item.b + 1) % 2; S.plan = { item, x: item.x, y: item.y - 14, to: gift ? [TRAY, 292] : [70 + (S.step * 83) % 240, BOARD[b].y - 16] };
  }

  function update(S, dt, P, I) {
    S.t += dt; const timer = P.timer === 'On' || (P.timer === 'Take turns' && S.t % 13 > 5.5);
    if (timer !== S.timer) { S.timer = timer; S.fun = S.chores = S.lost = 0; S.plants.forEach((p, i) => { p.wet = timer ? 0.9 - i * 0.22 : Math.max(p.wet, 0.3); if (!timer && p.dead) { p.dead = 0; p.grow = 0.3; } }); if (S.item && I.auto) drop(S, S.item, S.hand.x, S.hand.y); S.plan = null; S.rest = 0.1; }
    S.fear = toward(S.fear, timer ? 1 : 0, 3.5, dt);
    for (const p of S.plants) {
      p.pour = Math.max(0, p.pour - dt);
      // Without the timer a dry plant only waits. It never goes below a little thirsty.
      if (timer && !p.dead) { p.wet -= dt / P.life; if (p.wet <= 0) { p.wet = 0; p.dead = 1; S.lost++; } } else if (!timer) p.wet = Math.max(0.3, p.wet - dt * 0.03);
    }
    for (const o of S.items) { if (o.held || o.b < 0) continue; const y = BOARD[o.b].y; o.squash = Math.max(0, o.squash - dt * 4); if (o.y < y) { o.v += 1500 * dt; o.y += o.v * dt; if (o.y >= y) { o.y = y; o.squash = Math.min(1, o.v / 260); o.v = 0; } } }
    if (S.sip) { S.sip -= dt; const o = S.cup, u = 1 - S.sip / 2.6; o.x = lerp(TRAY, 480, clamp(u * 4, 0, 1)); o.y = toward(o.y, 268, 9, dt); if (S.sip <= 0) { S.sip = 0; S.glad = 1.6; S.lit = S.lit % 7 + 1; o.b = 0; o.x = room(S, o, 120, 0) ?? 120; o.y = BOARD[0].y - 24; S.wish = (S.wish + 1) % 4; sparkle(S, 62 + (S.lit - 1) * 86, 44, 12, '#ffe7a0'); } }
    S.glad = Math.max(0, S.glad - dt); const { hand } = S;
    if (I.auto) {
      const speed = timer ? 620 : 300;
      if (S.rest > 0) S.rest -= dt; else if (!S.plan) choose(S);
      else {
        const q = S.plan, [x, y] = S.item ? q.to : [q.x, q.y], dx = x - hand.x, dy = y - hand.y, d = Math.hypot(dx, dy), v = Math.min(d, speed * dt * clamp(d / 50, 0.25, 1));
        if (d > 2) { hand.x += dx / d * v; hand.y += dy / d * v; } else if (q.p) { water(S, q.p); S.plan = null; S.rest = 0.55; } else if (!S.item) { if (q.item.b < 0) S.plan = null; else { S.item = q.item; S.item.held = true; } } else { drop(S, S.item, hand.x, hand.y + 14); S.plan = null; S.rest = 0.5; }
      }
    } else {
      S.plan = null; hand.x = I.mouse.x; hand.y = I.mouse.y;
      if (I.mouse.clicked && !S.item) {
        let best = null, far = 34; for (const o of S.items) { const d = Math.hypot(o.x - hand.x, o.y - 16 - hand.y); if (o.b >= 0 && d < far) { far = d; best = o; } }
        const p = S.plants.find((v) => Math.abs(v.x - hand.x) < 36 && hand.y > 222 && hand.y < 330); if (best) { S.item = best; best.held = true; } else if (p) water(S, p);
      }
      if (S.item && !I.mouse.down) drop(S, S.item, hand.x, hand.y + 14);
    }
    if (S.item) { const o = S.item; o.x = toward(o.x, hand.x, 22, dt); o.y = toward(o.y, hand.y + 14, 22, dt); }
    for (const q of S.sparks) q.t += dt; S.sparks = S.sparks.filter((q) => q.t < 0.9);
  }

  // ---------------------------------------------------------------- the picture
  const box = (g, x, y, w, h, fill, r = 0) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const oval = (g, x, y, a, b, fill, turn = 0) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, a, b, turn, 0, TAU); g.fill(); };
  const grain = (g, x, y, w, h, c, s) => { g.strokeStyle = c; g.lineWidth = 1; for (let k = 5; k < h; k += 7) { g.beginPath(); for (let i = 0; i <= w; i += 14) g.lineTo(x + i, y + k + U.noise1((x + i) / 60 + k, s) * 3); g.stroke(); } };
  let scene;
  function back(ctx) {
    if (!scene) {
      scene = document.createElement('canvas'); scene.width = W * 2; scene.height = H * 2; const g = scene.getContext('2d'); g.scale(2, 2);
      const wall = g.createLinearGradient(0, 0, 0, 320); wall.addColorStop(0, '#d99a7c'); wall.addColorStop(1, '#f2c9a0'); g.fillStyle = wall; g.fillRect(0, 0, W, H);
      for (let y = 12; y < 320; y += 30) for (let x = (y / 30 | 0) % 2 * 20; x < W; x += 40) { oval(g, x, y, 2, 4, 'rgba(255,240,215,.28)', 0.6); oval(g, x + 5, y, 2, 4, 'rgba(255,240,215,.28)', -0.6); }
      for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,210,.05)' : 'rgba(120,50,40,.05)'; g.fillRect(U.hash(i, 1) * W, U.hash(i, 2) * 320, 3, 1.5); }
      g.save(); g.beginPath(); g.roundRect(392, 74, 196, 190, [90, 90, 4, 4]); g.clip(); const sky = g.createLinearGradient(0, 74, 0, 264); sky.addColorStop(0, '#7f86c4'); sky.addColorStop(0.5, '#f2a58c'); sky.addColorStop(1, '#ffdf9a'); g.fillStyle = sky; g.fillRect(392, 74, 196, 190); U.circle(g, 438, 178, 20, '#fff2c0');
      for (const [y, c, s] of [[196, '#a9789a', 2], [216, '#7a6a92', 6], [236, '#55607f', 8]]) { g.fillStyle = c; g.beginPath(); g.moveTo(392, 270); for (let x = 392; x <= 590; x += 6) g.lineTo(x, y + U.noise1(x / 42, s) * 22); g.lineTo(590, 270); g.fill(); } g.restore();
      g.strokeStyle = '#8d5138'; g.lineWidth = 9; g.beginPath(); g.roundRect(392, 74, 196, 190, [90, 90, 4, 4]); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(490, 74); g.lineTo(490, 264); g.moveTo(392, 160); g.lineTo(588, 160); g.stroke();
      for (const b of BOARD.slice(0, 2)) { box(g, b.a - 14, b.y + 12, b.b - b.a + 28, 12, 'rgba(110,50,40,.22)', 4); for (const x of [b.a + 24, b.b - 30]) { g.fillStyle = '#7d452f'; g.beginPath(); g.moveTo(x, b.y + 8); g.lineTo(x + 8, b.y + 8); g.lineTo(x + 8, b.y + 26); g.fill(); } box(g, b.a - 14, b.y, b.b - b.a + 28, 11, '#a7643f', 4); box(g, b.a - 14, b.y, b.b - b.a + 28, 4, '#cd8a5b', 3); }
    }
    ctx.drawImage(scene, 0, 0, W, H);
  }
  let bar;
  function counter(ctx) {
    if (!bar) { bar = document.createElement('canvas'); bar.width = W * 2; bar.height = 176; const g = bar.getContext('2d'); g.scale(2, 2); box(g, 0, 0, W, 88, '#8c4f37'); for (let x = 0; x < W; x += 80) { box(g, x + 4, 22, 72, 62, '#9c5b3f', 5); g.fillStyle = 'rgba(60,20,20,.2)'; g.fillRect(x, 16, 2, 80); } grain(g, 0, 18, W, 74, 'rgba(70,25,25,.16)', 3); box(g, 0, 0, W, 16, '#c98556'); box(g, 0, 0, W, 5, '#e6aa78'); g.fillStyle = 'rgba(50,15,20,.3)'; g.fillRect(0, 16, W, 5); }
    ctx.drawImage(bar, 0, 312, W, 88);
  }
  function thing(ctx, o, t) {
    const q = o.squash; ctx.save(); ctx.translate(o.x, o.y); if (o.held) ctx.rotate(Math.sin(t * 5) * 0.06); else if (o.b >= 0) oval(ctx, 3, 1, WIDE[o.kind] * 0.55, 3.5, 'rgba(70,25,30,.28)'); ctx.scale(1 + q * 0.14, 1 - q * 0.16);
    if (o.kind === 'cup') { const c = TEA[o.c]; ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(13, -12, 6, -1.4, 1.5); ctx.stroke(); box(ctx, -13, -23, 26, 23, c, [3, 3, 11, 11]); box(ctx, -10, -19, 5, 13, 'rgba(255,255,255,.3)', 3); oval(ctx, 0, -23, 13, 3.6, '#fff3df'); oval(ctx, 0, -22.6, 10, 2.5, '#9c5a34'); }
    if (o.kind === 'books') for (const [x, w, h, c, r] of [[-20, 10, 38, '#4f7f86', 0], [-9, 9, 32, '#d8a24a', 0], [1, 11, 40, '#a84f4c', 0], [14, 9, 33, '#6f5a92', 0.14]]) { ctx.save(); ctx.translate(x, 0); ctx.rotate(r ? -r : 0); box(ctx, 0, -h, w, h, c, 2); box(ctx, 0, -h + 7, w, 3, 'rgba(255,240,210,.6)'); ctx.restore(); }
    if (o.kind === 'jar') { box(ctx, -12, -30, 24, 30, 'rgba(240,250,250,.65)', 6); box(ctx, -10, -19, 20, 17, o.c, 4); box(ctx, -11, -35, 22, 7, '#b3704a', 3); box(ctx, -7, -16, 14, 8, '#fff6e2', 2); }
    if (o.kind === 'pot') { ctx.strokeStyle = '#3e7a80'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-20, -16, 8, 1.4, 5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(15, -10); ctx.quadraticCurveTo(25, -12, 26, -26); ctx.stroke(); oval(ctx, 0, -16, 20, 16, '#4d929a'); oval(ctx, -6, -21, 7, 5, 'rgba(255,255,255,.3)', -0.5); oval(ctx, 0, -30, 11, 3.5, '#3e7a80'); U.circle(ctx, 0, -35, 3.4, '#f0b84c'); }
    if (o.kind === 'cat') { oval(ctx, 0, -11, 12, 11, '#fff3e0'); U.circle(ctx, 0, -26, 10, '#fff3e0'); ctx.fillStyle = '#e59a5c'; ctx.beginPath(); ctx.moveTo(-10, -28); ctx.lineTo(-9, -40); ctx.lineTo(-1, -34); ctx.moveTo(10, -28); ctx.lineTo(9, -40); ctx.lineTo(1, -34); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(-4, -27, 2.2, 0.2, 2.9); ctx.moveTo(6, -27); ctx.arc(4, -27, 2.2, 0.2, 2.9); ctx.stroke(); box(ctx, -7, -17, 14, 3.5, '#d8574f', 2); }
    if (o.kind === 'lamp') { box(ctx, -2, -22, 4, 22, '#7d452f'); oval(ctx, 0, -2, 11, 3.5, '#7d452f'); ctx.fillStyle = '#ffe2a0'; ctx.beginPath(); ctx.moveTo(-15, -20); ctx.lineTo(-8, -42); ctx.lineTo(8, -42); ctx.lineTo(15, -20); ctx.fill(); }
    ctx.restore();
    if (o.kind === 'cup' && !o.held) for (let k = 0; k < 2; k++) { const u = (t * 0.35 + k / 2 + o.c * 0.2) % 1; ctx.globalAlpha = 0.4 * Math.sin(u * Math.PI); oval(ctx, o.x + Math.sin(u * 6 + k * 2) * 4, o.y - 30 - u * 18, 3, 5, '#fff'); ctx.globalAlpha = 1; }
  }
  function plant(ctx, p, i, t, timer) {
    const y = 314, dry = p.dead ? 1 : timer ? clamp(1 - p.wet * 1.4, 0, 1) : 0, leaf = p.dead ? '#8b6a4a' : dry > 0.5 ? '#a8a552' : ['#4d9a63', '#5cab74', '#3f8a6b'][i]; oval(ctx, p.x + 4, y + 1, 21, 4, 'rgba(70,25,30,.3)');
    const shake = timer && !p.dead && p.wet < 0.3 ? Math.sin(t * 40) * 1.5 : 0; ctx.save(); ctx.translate(p.x + shake, y - 28); ctx.lineCap = 'round';
    for (let k = -2; k <= 2; k++) { const tall = (22 + p.grow * 26) * (1 - Math.abs(k) * 0.13), bend = k * 10 + Math.sin(t * 1.3 + k + i) * 2, x = bend * (1 + dry * 0.9), e = -tall * (1 - dry * 0.75); ctx.strokeStyle = leaf; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(k * 2, 0); ctx.quadraticCurveTo(k * 2, -tall * 0.8, x, e); ctx.stroke(); oval(ctx, x, e, 9, 5, leaf, k * 0.35 + dry * k * 0.5); if (!p.dead && p.grow > 0.6 && k % 2 === 0) { U.circle(ctx, x, e - 4, 5.5, ['#ffd0d8', '#ffe29a', '#e7d3ff'][i]); U.circle(ctx, x, e - 4, 2, '#e8955a'); } }
    ctx.lineCap = 'butt'; ctx.restore(); ctx.fillStyle = '#c9694a'; ctx.beginPath(); ctx.moveTo(p.x - 18, y - 30); ctx.lineTo(p.x + 18, y - 30); ctx.lineTo(p.x + 13, y); ctx.lineTo(p.x - 13, y); ctx.fill(); box(ctx, p.x - 21, y - 34, 42, 9, '#e08360', 3);
    if (timer) { const cy = y - 12; U.circle(ctx, p.x, cy, 11, '#fff6e2'); if (!p.dead) { ctx.fillStyle = p.wet < 0.35 ? '#d8362f' : '#5d86b8'; ctx.beginPath(); ctx.moveTo(p.x, cy); ctx.arc(p.x, cy, 9, -Math.PI / 2, -Math.PI / 2 + TAU * p.wet); ctx.fill(); } else { ctx.strokeStyle = '#d8362f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(p.x - 5, cy - 5); ctx.lineTo(p.x + 5, cy + 5); ctx.moveTo(p.x + 5, cy - 5); ctx.lineTo(p.x - 5, cy + 5); ctx.stroke(); } }
    if (p.pour) { ctx.save(); ctx.translate(p.x + 34, y - 96); ctx.rotate(-0.55 * Math.sin(Math.min(1, p.pour * 2) * Math.PI / 2)); can(ctx, 1); ctx.restore(); for (let k = 0; k < 7; k++) { const u = (t * 2.4 + k / 7) % 1; oval(ctx, p.x + 6 - (k % 3) * 6, y - 84 + u * 44, 1.8, 4, '#a5dcf2'); } }
  }
  function can(ctx, s) { ctx.save(); ctx.scale(s, s); ctx.strokeStyle = '#4a7f9c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(13, -3, 9, -1.3, 1.6); ctx.stroke(); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-25, -9); ctx.stroke(); box(ctx, -12, -11, 25, 22, '#66a5c4', 4); oval(ctx, 0, -11, 12, 3.4, '#3f6f8a'); ctx.restore(); }
  function guest(ctx, S, t) {
    const x = 496, glad = S.glad > 0, tense = S.fear > 0.5, hop = glad ? Math.abs(Math.sin(t * 8)) * 7 : Math.sin(t * 1.6) * 1.5, drink = S.sip > 0 && S.sip < 2;
    ctx.save(); ctx.translate(x, 320 - hop); oval(ctx, 0, -14, 56, 58, '#8a5a44'); oval(ctx, 0, -2, 36, 46, '#c79873'); for (const s of [-1, 1]) { U.circle(ctx, s * 32, -112, 14, '#8a5a44'); U.circle(ctx, s * 32, -111, 7.5, '#d99a8a'); } oval(ctx, 0, -82, 47, 40, '#9a674d'); oval(ctx, -14, -98, 20, 10, 'rgba(255,220,190,.16)', -0.4); oval(ctx, 0, -70, 21, 15, '#e0b894'); oval(ctx, 0, -77, 7, 4.5, INK);
    box(ctx, -38, -51, 76, 15, '#d8574f', 8); box(ctx, 14, -45, 15, 30, '#c44b46', 5); for (const s of [-1, 1]) oval(ctx, s * 31, -73, 8, 5, 'rgba(240,120,110,.55)');
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; for (const s of [-1, 1]) { if (glad || drink) { ctx.beginPath(); ctx.arc(s * 19, -86, 5, Math.PI + 0.2, TAU - 0.2); ctx.stroke(); } else { const blink = (t % 3.7) < 0.12; oval(ctx, s * 19 + (tense ? -2 : 0), -88, 3.6, blink ? 0.8 : 4.6, INK); if (!blink) U.circle(ctx, s * 19 + 1 + (tense ? -2 : 0), -90, 1.3, '#fff'); } }
    ctx.beginPath(); if (tense && !glad) { ctx.moveTo(-5, -66); ctx.lineTo(5, -65); } else ctx.arc(0, -70, 6, 0.4, Math.PI - 0.4); ctx.stroke(); ctx.lineCap = 'butt'; if (tense) { const u = (t * 0.9) % 1; oval(ctx, 41, -104 + u * 18, 3.4, 5.5, '#a5dcf2'); }
    ctx.restore();
    if (!S.sip && !glad) { const y = 214 + Math.sin(t * 2) * 2, bx = TRAY; U.circle(ctx, 447, 238, 4, '#fffaf0'); U.circle(ctx, 440, 230, 6, '#fffaf0'); oval(ctx, bx, y - 12, 27, 24, '#fffaf0'); thing(ctx, { kind: 'cup', c: S.wish, x: bx - 2, y: y, b: -1, squash: 0, held: false }, t); }
    if (glad) for (let k = 0; k < 3; k++) { const u = (t * 0.8 + k / 3) % 1; ctx.globalAlpha = 1 - u; ctx.save(); ctx.translate(466 + k * 30, 190 - u * 46); ctx.fillStyle = '#ff7f8a'; ctx.beginPath(); ctx.moveTo(0, 7); ctx.bezierCurveTo(-14, -3, -6, -12, 0, -4); ctx.bezierCurveTo(6, -12, 14, -3, 0, 7); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1; }
  }
  const sag = (x) => 14 + Math.sin(((x + 24) % 344) / 344 * Math.PI) * 14;
  function lanterns(ctx, S, t) {
    ctx.strokeStyle = '#7d452f'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, sag(x)); ctx.stroke();
    for (let i = 0; i < 7; i++) { const x = 62 + i * 86, y = sag(x) + 18, on = i < S.lit, c = TEA[i % 4]; if (on) { const g = ctx.createRadialGradient(x, y, 0, x, y, 54); g.addColorStop(0, `rgba(255,214,120,${0.6 + Math.sin(t * 3 + i) * 0.06})`); g.addColorStop(1, 'rgba(255,214,120,0)'); ctx.fillStyle = g; ctx.fillRect(x - 54, y - 54, 108, 108); } box(ctx, x - 1, y - 18, 2, 8, '#7d452f'); oval(ctx, x, y, 13, 11, on ? '#ffe39a' : '#b98a78'); oval(ctx, x, y, 6, 11, on ? '#fff4cc' : '#a87a6b'); box(ctx, x - 7, y - 12, 14, 4, on ? c : '#8b5c4d', 2); box(ctx, x - 7, y + 9, 14, 4, on ? c : '#8b5c4d', 2); }
  }

  define('cozy-games', {
    h: H, tip: 'Drag the cups and mugs',
    hint: 'Move things around the shelf as you like. The guest would enjoy the cup in the bubble, but can wait forever. Then give the plants a timer, and see what your hands do. Tap a plant to water it.',
    params: [
      { k: 'timer', label: 'Plants die on a timer', type: 'select', options: ['Take turns', 'Off', 'On'], v: 'Take turns' },
      { k: 'life', label: 'A plant lives', min: 2, max: 12, step: 1, v: 4, unit: ' s' },
    ],
    init: fresh, update,
    draw(ctx, S, P, w, h, I) {
      const t = S.t; back(ctx);
      if (S.fear > 0.02) { ctx.globalAlpha = S.fear * 0.72; ctx.save(); ctx.beginPath(); ctx.roundRect(396, 78, 188, 182, [86, 86, 2, 2]); ctx.clip(); ctx.fillStyle = '#39405f'; ctx.fillRect(392, 70, 200, 200); ctx.strokeStyle = '#b8c6e4'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 30; i++) { const u = (t * 1.6 + i * 0.37) % 1, x = 396 + (i * 47) % 200; ctx.moveTo(x - u * 20, 74 + u * 190); ctx.lineTo(x - u * 20 - 3, 74 + u * 190 + 12); } ctx.stroke(); ctx.restore(); ctx.globalAlpha = 1; }
      lanterns(ctx, S, t); guest(ctx, S, t); counter(ctx);
      oval(ctx, TRAY, 318, 33, 6, 'rgba(70,25,30,.3)'); oval(ctx, TRAY, 315, 32, 6, '#fff0d8'); oval(ctx, TRAY, 314, 25, 4, '#e9cda8');
      S.plants.forEach((p, i) => plant(ctx, p, i, t, S.timer));
      for (const o of S.items) if (!o.held) thing(ctx, o, t);
      const glow = ctx.createRadialGradient(582, 290, 0, 582, 290, 130), lamp = S.items[9]; if (lamp.b >= 0 && !lamp.held) { ctx.save(); ctx.translate(lamp.x - 582, lamp.y - 316); glow.addColorStop(0, 'rgba(255,222,140,.42)'); glow.addColorStop(1, 'rgba(255,222,140,0)'); ctx.fillStyle = glow; ctx.fillRect(452, 160, 260, 260); ctx.restore(); }
      if (S.fear > 0.02) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = S.fear * 0.62; ctx.fillStyle = '#8f9ccb'; ctx.fillRect(0, 0, W, H); ctx.restore(); const beat = 0.24 + 0.1 * Math.sin(t * 7), v = ctx.createRadialGradient(320, 200, 190, 320, 200, 400); v.addColorStop(0, 'rgba(200,30,40,0)'); v.addColorStop(1, `rgba(200,30,40,${beat * S.fear * 1.2})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); S.plants.forEach((p, i) => { if (!p.dead && p.wet < 0.35) plant(ctx, p, i, t, S.timer); }); }
      if (S.item) thing(ctx, S.item, t);
      // what the hands did since the rule changed
      box(ctx, 14, 346, 250, 40, '#3f2a30', 10); U.circle(ctx, 34, 366, 7, S.timer ? '#ff6a5c' : '#8fd6a0'); U.text(ctx, S.timer ? `Water or lose them in ${P.life} s` : 'The plants can wait', 48, 371, '#fff3df', 13.5);
      box(ctx, 418, 346, 208, 40, '#3f2a30', 10); ctx.save(); ctx.translate(444, 377); ctx.scale(0.85, 0.85); thing(ctx, { kind: 'cup', c: 2, x: 0, y: 0, b: -1, squash: 0, held: true }, 0); ctx.restore(); U.text(ctx, `${S.fun}`, 466, 373, '#ffe2a0', 19); ctx.save(); ctx.translate(544, 367); can(ctx, 0.85); ctx.restore(); U.text(ctx, `${S.chores}`, 566, 373, '#a5dcf2', 19);
      for (const q of S.sparks) { ctx.globalAlpha = 1 - q.t / 0.9; U.circle(ctx, q.x + Math.cos(q.a) * q.t * 50, q.y + Math.sin(q.a) * q.t * 50, 3, q.c); ctx.globalAlpha = 1; }
      if (I.auto) { const { x, y } = S.hand; ctx.save(); ctx.translate(x, y); ctx.rotate(-0.25); oval(ctx, 5, 17, 12, 12, 'rgba(60,20,30,.25)'); ctx.fillStyle = '#fff6e8'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(-4, -4, 8, 24, 4); ctx.roundRect(-9, 9, 24, 19, 8); ctx.fill(); ctx.stroke(); box(ctx, -3, -3, 6, 20, '#fff6e8', 3); box(ctx, -8, 10, 22, 17, '#fff6e8', 7); box(ctx, -6, 26, 18, 8, '#d8574f', 3); ctx.restore(); }
    },
  });
})();
