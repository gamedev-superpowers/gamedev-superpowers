// A paper town at night. The same news flies to two sides: to the followers past a big cat, which is the feed and decides
// what gets through, and straight to the letter boxes of the people on the list.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 360, TAU = Math.PI * 2;
  const TOWER = [388, 150], EVERY = 4.2, FLY = 1.5; // where the news starts, seconds between two sends, seconds of a flight
  const WALLS = ['#3d4f7c', '#4a4577', '#37617a', '#54507f'], ROOFS = ['#d9647a', '#e48b5b', '#6fb3b8', '#b07cc6'];
  const ease = (x) => x * x * (3 - 2 * x);

  // rows of houses, the far row first
  const houses = (count, x0, x1, rows, seed) => Array.from({ length: count }, (_, i) => { const row = Math.floor(i * rows / count), first = Math.ceil(row * count / rows), n = Math.ceil((row + 1) * count / rows) - first, k = i - first, s = 0.72 + row * 0.13; return { x: U.lerp(x0, x1, (k + 0.5 + (row % 2 ? 0.16 : -0.16)) / n), y: 214 + row * 37, s, wall: WALLS[(i + seed) % 4], roof: ROOFS[(i * 3 + seed) % 4], lit: 0 }; });
  const LEFT = houses(40, 8, 268, 4, 1), RIGHT = houses(20, 430, 634, 4, 2);
  const order = Array.from({ length: 20 }, (_, i) => i).sort((a, b) => U.hash(a, 77) - U.hash(b, 77)); // in which order people join the list

  function house(x, h, lit) {
    const { s } = h; x.save(); x.translate(h.x, h.y); x.scale(s, s); x.fillStyle = '#0a102455'; x.beginPath(); x.ellipse(3, 1, 17, 4, 0, 0, TAU); x.fill();
    x.fillStyle = h.wall; x.fillRect(-12, -20, 24, 20); x.fillStyle = '#00000022'; x.fillRect(4, -20, 8, 20); x.fillStyle = h.roof; x.beginPath(); x.moveTo(-16, -19); x.lineTo(0, -34); x.lineTo(16, -19); x.fill(); x.fillStyle = '#ffffff26'; x.beginPath(); x.moveTo(-16, -19); x.lineTo(0, -34); x.lineTo(0, -19); x.fill();
    x.fillStyle = lit ? '#ffe07a' : '#1b2546'; x.fillRect(-8, -15, 7, 8); x.fillRect(2, -15, 6, 15); x.restore();
  }
  function backdrop() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    const g = x.createLinearGradient(0, 0, 0, 240); g.addColorStop(0, '#141b3d'); g.addColorStop(0.6, '#33406f'); g.addColorStop(1, '#8a6c94'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,244,214,${0.15 + U.hash(i, 1) * 0.6})`; x.fillRect(U.hash(i, 2) * W, U.hash(i, 3) * 170, 1.5, 1.5); }
    U.circle(x, 560, 62, 25, '#ffeebf'); U.circle(x, 570, 55, 21, '#232d57');
    // layers of cut paper, each with its own soft shadow
    for (const [base, amp, f, col] of [[178, 16, 0.013, '#3b4877'], [196, 12, 0.019, '#2f5470'], [218, 9, 0.016, '#2b6068'], [252, 9, 0.014, '#27595f'], [290, 8, 0.017, '#224e57'], [326, 7, 0.013, '#1d434e']]) { x.save(); x.shadowColor = '#050a1a88'; x.shadowBlur = 16; x.shadowOffsetY = -4; x.fillStyle = col; x.beginPath(); x.moveTo(-20, H + 20); for (let i = -20; i <= W + 20; i += 8) x.lineTo(i, base - amp * Math.sin(i * f + base)); x.lineTo(W + 20, H + 20); x.fill(); x.restore(); }
    for (const h of LEFT) house(x, h, false);
    return c;
  }

  function bird(ctx, x, y, a, flap, s, alpha = 1) { // a letter folded into a bird
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); if (Math.cos(a) < 0) { ctx.scale(-1, 1); a = Math.PI - a; } ctx.rotate(a); ctx.scale(s, s); const w = Math.sin(flap) * 9;
    ctx.fillStyle = '#c9d3ea'; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(5, 0); ctx.lineTo(-4, -w - 3); ctx.fill(); ctx.fillStyle = '#fffdf3'; ctx.beginPath(); ctx.moveTo(-13, -3); ctx.lineTo(9, -3); ctx.lineTo(0, 4); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(6, 0); ctx.lineTo(-1, -w - 5); ctx.fill(); ctx.fillStyle = '#ff7d6b'; ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(14, -1); ctx.lineTo(7, 0); ctx.fill(); ctx.restore();
  }

  function cat(ctx, S, closed) {
    const t = S.t, x = 272, y = 214, swat = closed ? 0 : S.swat, look = closed ? 0 : 1;
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    ctx.fillStyle = '#060b1c55'; ctx.beginPath(); ctx.ellipse(0, 3, 58, 9, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c96d3e'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(-34, -8); ctx.bezierCurveTo(-74, -4, -70, -44 + Math.sin(t * 1.6) * 8, -54, -52 + Math.sin(t * 1.6) * 10); ctx.stroke();
    const breath = 1 + Math.sin(t * 2) * 0.015; ctx.scale(1, breath);
    ctx.fillStyle = '#e5894f'; ctx.beginPath(); ctx.moveTo(-42, 2); ctx.bezierCurveTo(-50, -46, -28, -72, 0, -72); ctx.bezierCurveTo(28, -72, 48, -46, 40, 2); ctx.fill();
    ctx.fillStyle = '#ffe3c2'; ctx.beginPath(); ctx.ellipse(4, -22, 19, 24, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#c96d3e'; ctx.lineWidth = 5; for (const k of [-50, -36, -22]) { ctx.beginPath(); ctx.moveTo(-40 + (k + 50) * -0.1, k); ctx.lineTo(-25, k + 3); ctx.stroke(); }
    const hy = -88 + (closed ? 12 : 0); ctx.fillStyle = '#e5894f'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(k * 32, hy - 2); ctx.lineTo(k * 29, hy - 42); ctx.lineTo(k * 6, hy - 24); ctx.fill(); ctx.fillStyle = '#f7b6a0'; ctx.beginPath(); ctx.moveTo(k * 26, hy - 14); ctx.lineTo(k * 25, hy - 33); ctx.lineTo(k * 13, hy - 23); ctx.fill(); ctx.fillStyle = '#e5894f'; }
    ctx.beginPath(); ctx.ellipse(0, hy, 36, 29, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#c96d3e'; ctx.lineWidth = 4; for (const k of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(k, hy - 26); ctx.lineTo(k * 0.8, hy - 17); ctx.stroke(); }
    ctx.fillStyle = '#ffe3c2'; ctx.beginPath(); ctx.ellipse(3, hy + 12, 16, 10, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#d2556b'; ctx.beginPath(); ctx.moveTo(-1, hy + 5); ctx.lineTo(8, hy + 5); ctx.lineTo(3.5, hy + 10); ctx.fill();
    ctx.strokeStyle = '#5a2e2a'; ctx.lineWidth = 2; for (const k of [-13, 17]) { if (closed || Math.sin(t * 0.9) > 0.985) { ctx.beginPath(); ctx.arc(k, hy - 4, 6, 0.2, Math.PI - 0.2); ctx.stroke(); } else { U.circle(ctx, k, hy - 4, 8, '#f8ffd9'); ctx.fillStyle = '#2b2136'; ctx.beginPath(); ctx.ellipse(k + 3 * look, hy - 5 - swat * 2, 3.2, 6, 0, 0, TAU); ctx.fill(); U.circle(ctx, k + 4, hy - 8, 1.5, '#fff'); } }
    // the paw that catches what the cat does not pass on
    const px = U.lerp(30, 56, swat), py = U.lerp(-6, -96, swat); ctx.strokeStyle = '#d67c44'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(26, -40); ctx.quadraticCurveTo(50, -42, px, py); ctx.stroke(); U.circle(ctx, px, py, 9.5, '#ffe3c2'); ctx.fillStyle = '#ffe3c2'; ctx.beginPath(); ctx.ellipse(-22, 0, 12, 7, 0, 0, TAU); ctx.fill();
    ctx.restore(); if (closed) for (let i = 0; i < 3; i++) { const a = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = Math.sin(a * Math.PI); U.text(ctx, 'z', x + 30 + a * 24, 104 - a * 34, '#ffeebf', 14 + a * 8); ctx.globalAlpha = 1; }
  }

  function send(S, P) {
    S.round++; S.wait = EVERY; for (const h of LEFT) h.lit = 0; for (const h of RIGHT) h.lit = 0; S.heard = [0, 0];
    // the owner of the feed changes its mind: the share swings around the number you set
    const share = P.closed ? 0 : U.clamp(P.reach * (S.round % 2 ? 1 : 0.35), 0, 100) / 100, pass = Math.round(share * LEFT.length);
    const luck = LEFT.map((_, i) => i).sort((a, b) => U.hash(a, S.round) - U.hash(b, S.round)), lucky = new Set(luck.slice(0, pass));
    S.birds = []; LEFT.forEach((h, i) => S.birds.push({ h, side: 0, ok: lucky.has(i), t: -U.hash(i, S.round, 4) * 0.8, up: (lucky.has(i) ? 96 : 18) + U.hash(i, 6) * 30 }));
    order.slice(0, P.list).forEach((i) => S.birds.push({ h: RIGHT[i], side: 1, ok: U.hash(i, S.round, 8) < 0.92, t: -U.hash(i, S.round, 4) * 0.8, up: 24 + U.hash(i, 6) * 40 }));
    S.horn = 1;
  }

  define('newsletters-and-owned-audience', {
    h: H,
    hint: 'The cat is the feed. It decides how many followers see your news, and it changes its mind. The list on the right has fewer people, but every letter is sent to them. Close the feed, or grow the list. Tap to send the news again.',
    tip: 'Tap to send the news',
    fidelity: 'model',
    modelNote: 'A toy with 40 followers and up to 20 people on a list. The share that the feed shows is yours to set, and every second post gets about a third of it. One letter in twelve gets lost. None of this was measured on a real site.',
    params: [
      { k: 'reach', label: 'The feed shows', min: 0, max: 100, step: 5, v: 20, unit: '%' },
      { k: 'list', label: 'People on the list', min: 1, max: 20, step: 1, v: 14 },
      { k: 'closed', label: 'The feed closes', type: 'bool', v: false },
    ],
    init: (P) => { const S = { t: 0, round: 0, wait: EVERY, birds: [], heard: [0, 0], swat: 0, horn: 0, drops: [] }; send(S, P); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.wait -= dt; S.horn = Math.max(0, S.horn - dt * 1.6);
      if (I.mouse.clicked && S.wait < EVERY - 0.5 || S.wait <= 0) send(S, P);
      let busy = 0;
      for (const b of S.birds) {
        b.t += dt / FLY * (b.side ? 1 : 0.9); if (b.t < 0) continue;
        if (!b.side && (!b.ok || (P.closed && b.t < 0.4)) && b.t > 0.32 && !b.out) { b.out = true; S.drops.push({ x: 328, y: 118, vx: (U.hash(b.up, 3) - 0.62) * 150, vy: -40 - b.up * 2, r: b.up, a: 0, floor: 226 + U.hash(b.up, 9) * 16 }); }
        if (!b.side && !b.out && !b.ok) busy = Math.max(busy, 1 - Math.abs(b.t - 0.32) * 6);
        if (b.t >= 1 && !b.out) { b.out = true; if (b.ok) { b.h.lit = 1; b.h.pop = 1; S.heard[b.side]++; } }
      }
      S.birds = S.birds.filter((b) => !b.out); S.swat += (Math.max(0, busy) * (0.6 + 0.4 * Math.sin(S.t * 26)) - S.swat) * Math.min(1, dt * 18);
      for (const h of LEFT) h.pop = Math.max(0, (h.pop || 0) - dt * 2.5); for (const h of RIGHT) h.pop = Math.max(0, (h.pop || 0) - dt * 2.5);
      for (const d of S.drops) { d.a += dt; d.vy += 300 * dt; d.x += d.vx * dt * 0.5; d.y += d.vy * dt; if (d.vx) d.r += dt * 6; if (d.y > d.floor) { d.y = d.floor; d.vy = d.vx = 0; } } S.drops = S.drops.filter((d) => d.a < 3);
    },
    draw(ctx, S, P, W, H) {
      S.back ||= backdrop(); ctx.drawImage(S.back, 0, 0, W, H); const t = S.t;
      const glow = (h) => { const r = 30 * h.s * (1 + h.pop * 0.6), g = ctx.createRadialGradient(h.x, h.y - 12, 2, h.x, h.y - 12, r); g.addColorStop(0, '#ffdf7a88'); g.addColorStop(1, '#ffdf7a00'); ctx.fillStyle = g; ctx.fillRect(h.x - r, h.y - 12 - r, r * 2, r * 2); house(ctx, { ...h, s: h.s * (1 + h.pop * 0.25) }, true); };
      cat(ctx, S, P.closed);
      for (const h of LEFT) { if (h.lit) glow(h); else if (h.x > 196 && h.y > 220) house(ctx, h, false); }
      const on = new Set(order.slice(0, P.list)); RIGHT.forEach((h, i) => { if (!on.has(i)) return; if (h.lit) glow(h); else house(ctx, h, false); const bx = h.x + 17 * h.s, by = h.y; ctx.fillStyle = '#e9d9c0'; ctx.fillRect(bx - 1, by - 11, 2, 11); ctx.fillStyle = '#ff6f61'; ctx.beginPath(); ctx.roundRect(bx - 5, by - 17, 10, 7, [3, 3, 1, 1]); ctx.fill(); if (h.lit) { ctx.fillStyle = '#fffdf3'; ctx.fillRect(bx - 3, by - 20, 6, 5); } });

      // you, on a tower, with the news
      const [tx, ty] = TOWER; ctx.fillStyle = '#060b1c55'; ctx.beginPath(); ctx.ellipse(tx, 242, 26, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#e8dcc6'; ctx.beginPath(); ctx.moveTo(tx - 13, ty + 20); ctx.lineTo(tx + 13, ty + 20); ctx.lineTo(tx + 20, 242); ctx.lineTo(tx - 20, 242); ctx.fill(); ctx.fillStyle = '#d9647a'; ctx.fillRect(tx - 16, 188, 32, 12); ctx.fillRect(tx - 18, 214, 36, 12); ctx.fillStyle = '#8f7f86'; ctx.fillRect(tx - 20, ty + 15, 40, 6);
      U.hero(ctx, tx, ty + 15, { h: 46, color: '#ff5a4e', face: 1, hop: S.horn }); if (S.horn > 0) { ctx.strokeStyle = `rgba(255,238,191,${S.horn})`; ctx.lineWidth = 2; for (const k of [0, 1]) { ctx.beginPath(); ctx.arc(tx, ty - 8, 30 + (1 - S.horn) * 40 + k * 10, 0, TAU); ctx.stroke(); } }

      for (const b of S.birds) { if (b.t < 0) continue; const u = ease(Math.min(1, b.t)), ex = b.h.x + (b.side ? 15 * b.h.s : 0), ey = b.h.y - 18, p = (q) => [U.lerp(tx, ex, q), U.lerp(ty - 10, ey, q * q) - Math.sin(q * Math.PI) * b.up], [x, y] = p(u), [x2, y2] = p(u + 0.02); bird(ctx, x, y, Math.atan2(y2 - y, x2 - x), t * 16 + b.up, 0.95 - 0.15 * u); }
      for (const d of S.drops) { ctx.save(); ctx.globalAlpha = Math.min(1, 3 - d.a); ctx.translate(d.x, d.y); ctx.rotate(d.r); ctx.fillStyle = '#e9ecf4'; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i * TAU / 7, r = i % 2 ? 4.5 : 6.5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); ctx.strokeStyle = '#a5aecb'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(2, 1); ctx.lineTo(0, 4); ctx.stroke(); ctx.restore(); }

      const plate = (x, name, heard, of, col) => { ctx.fillStyle = '#0a102466'; ctx.beginPath(); ctx.roundRect(x + 2, 15, 176, 46, 8); ctx.fill(); ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.roundRect(x, 12, 176, 46, 8); ctx.fill(); U.text(ctx, name, x + 14, 31, '#5b5570', 12); U.text(ctx, `${heard} of ${of} heard it`, x + 14, 50, col, 15); };
      plate(16, P.closed ? 'The feed is closed' : 'Followers in a feed', S.heard[0], LEFT.length, '#c2394d'); plate(W - 192, 'People on your list', S.heard[1], P.list, '#1e7f5c');
    },
  });
})();
