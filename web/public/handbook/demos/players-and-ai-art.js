// One hundred paper players on a square. Each card asks a real question, and the crowd walks to the answers a survey
// or a count of reviews found. The kind of use and the question move the crowd more than anything else.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 420, TAU = Math.PI * 2, TOP = 92, FLOOR = 322, STAY = 5;
  // against, in between, for: people in a hundred. strong = how many of those against chose the hardest answer.
  // Quantic Foundry, late 2025, 1,799 gamers: 85 % below neutral, 63 % at the lowest answer.
  // GameDiscoverCo, mid-2026, about 3,800 Steam players.
  // Reviews: 508,192 in English, 68.4 % recommend where the game discloses AI.
  const ASKS = [
    { k: 'AI in games at all', card: 'Any AI', n: [85, 15, 0], strong: 63, hard: 'very negative', sides: ['Against', 'Others', ''], from: 'Quantic Foundry, 2025: 1,799 gamers' },
    { k: 'Buying a game with AI', card: 'Buying it', n: [31, 26, 43], strong: 8, hard: 'will not buy', sides: ['Negative', 'Neutral', 'No big issue'], from: 'GameDiscoverCo, 2026: 3,800 on Steam' },
    { k: 'Reviews of games with AI', card: 'Reviews', n: [32, 0, 68], strong: 0, sides: ['Not for me', '', 'Recommended'], from: 'Bazzaz and Cooper, 2026: Steam reviews' },
  ];
  const COATS = ['#e8a33d', '#3f8f9b', '#8a6bb0', '#d97b5a', '#4f7f5c', '#c9607e', '#4c6fa8', '#b0905a'], SKIN = ['#f3cfa9', '#d9a273', '#a86f4a', '#7a4c33', '#efbf98'];
  const SIDE = [{ x: 126, ink: '#b8323f', rug: '#e98f86' }, { x: 320, ink: '#6a5a3c', rug: '#e5cf9a' }, { x: 514, ink: '#2e6f4e', rug: '#93c9a0' }];
  const CARD = (i) => ({ x: 14 + i * 206, y: 340, w: 200, h: 52 });
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

  // Who stands where: the same people give way first each time, so a visitor can follow one of them.
  function call(S, pick) {
    S.pick = pick; S.since = 0; const { n, strong } = ASKS[pick]; let from = 0;
    n.forEach((count, side) => {
      const wide = Math.max(4, Math.ceil(Math.sqrt(count * 1.05))), deep = Math.ceil(count / wide), gapX = Math.min(18.5, 168 / wide), gapY = Math.min(19, 158 / Math.max(1, deep));
      for (let i = 0; i < count; i++) {
        const p = S.crowd[from + i], row = Math.floor(i / wide), inRow = Math.min(wide, count - row * wide);
        p.side = side; p.mad = side === 0 && i < strong;
        p.tx = SIDE[side].x + (i % wide - (inRow - 1) / 2) * gapX + (row % 2 ? 3 : -3) + p.jx; p.ty = FLOOR - 92 + (row - (deep - 1) / 2) * gapY + 18 + p.jy;
        p.wait = p.late * 0.7;
      }
      from += count;
    });
  }

  let square;
  function paper() {
    if (square) return square; square = document.createElement('canvas'); square.width = W * 2; square.height = H * 2;
    const c = square.getContext('2d'), random = U.rng(5); c.scale(2, 2);
    c.fillStyle = '#f3e4c8'; c.fillRect(0, 0, W, H);
    // cut paper houses behind the square
    for (const [row, color, lit] of [[0, '#dcb8a0', '#f7dca6'], [1, '#c98f7d', '#ffe3a3']]) for (let x = -20 - row * 22; x < W; x += 58) {
      const tall = 34 + random() * 22 - row * 6, y = TOP + 12 - tall + row * 10; c.fillStyle = 'rgba(90,50,40,0.18)'; c.fillRect(x + 3, y + 3, 52, tall); c.fillStyle = color; c.fillRect(x, y, 52, tall);
      c.beginPath(); c.moveTo(x - 4, y); c.lineTo(x + 26, y - 15); c.lineTo(x + 56, y); c.fillStyle = row ? '#9c5a55' : '#bd8479'; c.fill();
      c.fillStyle = lit; for (const wx of [9, 31]) c.fillRect(x + wx, y + 9, 11, 12);
    }
    c.fillStyle = '#ecd5ae'; c.fillRect(0, TOP + 8, W, H); c.strokeStyle = 'rgba(160,115,70,0.16)'; c.lineWidth = 1.5;
    for (let row = 0; row < 15; row++) for (let i = 0; i < 17; i++) c.strokeRect(i * 42 - (row % 2) * 21, TOP + 8 + row * 18, 42, 18);
    for (const s of SIDE) { c.fillStyle = 'rgba(90,50,30,0.2)'; c.beginPath(); c.roundRect(s.x - 92 + 3, TOP + 36 + 4, 184, FLOOR - TOP - 38, 22); c.fill(); c.fillStyle = s.rug; c.beginPath(); c.roundRect(s.x - 92, TOP + 36, 184, FLOOR - TOP - 38, 22); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.setLineDash([6, 5]); c.beginPath(); c.roundRect(s.x - 86, TOP + 42, 172, FLOOR - TOP - 50, 17); c.stroke(); c.setLineDash([]); }
    for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${random() < 0.5 ? '255,255,255' : '100,60,30'},0.06)`; c.fillRect(random() * W, random() * H, 1.4, 1.4); }
    return square;
  }

  function person(ctx, p, t, many) {
    const walk = p.pace > 8, hop = walk ? Math.abs(Math.sin(t * 13 + p.late * 9)) * 4 : p.side === 2 ? Math.abs(Math.sin(t * 4 + p.late * 9)) * 2 : 0, rock = walk ? Math.sin(t * 13 + p.late * 9) * 0.13 : p.mad && !walk ? Math.sin(t * 15 + p.late * 20) * 0.05 : 0;
    ctx.fillStyle = 'rgba(80,45,25,0.28)'; ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 1, 8, 3, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(p.x, p.y - hop); ctx.rotate(rock);
    if (p.mad && !walk) { ctx.save(); ctx.translate(3, -14); ctx.scale(many ? 0.72 : 1, many ? 0.72 : 1); ctx.translate(-3, 14); ctx.fillStyle = '#7a5236'; ctx.fillRect(6, -33, 2, 24); ctx.fillStyle = '#c93643'; ctx.fillRect(0, -40, 14, 11); ctx.strokeStyle = '#fff6e5'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(4, -37.5); ctx.lineTo(10, -31.5); ctx.moveTo(10, -37.5); ctx.lineTo(4, -31.5); ctx.stroke(); ctx.restore(); }
    ctx.fillStyle = p.coat; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-7, -14, 0, -15); ctx.quadraticCurveTo(7, -14, 7, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-4.5, -9, 2.5, 8);
    U.circle(ctx, 0, -18, 5.8, p.skin); ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(0, -19, 6, Math.PI, TAU); ctx.fill();
    U.circle(ctx, -2, -17.5, 0.9, '#33231d'); U.circle(ctx, 2.2, -17.5, 0.9, '#33231d');
    ctx.strokeStyle = '#33231d'; ctx.lineWidth = 1; ctx.beginPath(); if (p.side === 2) ctx.arc(0, -16.2, 2.2, 0.3, Math.PI - 0.3); else if (p.side === 0) ctx.arc(0, -13.2, 2.1, Math.PI + 0.4, TAU - 0.4); else { ctx.moveTo(-1.8, -14.6); ctx.lineTo(1.8, -14.6); } ctx.stroke();
    ctx.restore();
  }

  define('players-and-ai-art', {
    h: H,
    hint: 'Each figure is one person, or one review, in a hundred. Tap a card to change the question and watch who moves. The groups are different people, so compare the questions and do not read it as a trend.',
    tip: 'Tap a card',
    fidelity: 'model', modelNote: 'The shares are the published survey and review figures, rounded to a hundred people. The people, and who moves, are invented.',
    params: [
      { k: 'ask', label: 'Question', type: 'select', options: ASKS.map((a) => a.k), v: ASKS[0].k },
      { k: 'signs', label: 'Show the strongest no', type: 'bool', v: true },
    ],
    init: (P) => {
      const random = U.rng(21), S = { t: 0, since: 0, pick: 0, set: P.ask, own: false, shown: [0, 0, 0], order: [] };
      S.crowd = Array.from({ length: 100 }, () => ({ x: 40 + random() * 560, y: 150 + random() * 160, jx: (random() - 0.5) * 4, jy: (random() - 0.5) * 3, late: random(), pace: 0, coat: COATS[Math.floor(random() * 8)], skin: SKIN[Math.floor(random() * 5)], hair: ['#3a2a24', '#6b4226', '#c98f4a', '#20222a'][Math.floor(random() * 4)], side: 1, mad: false }));
      S.order = [...S.crowd]; call(S, ASKS.findIndex((a) => a.k === P.ask)); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; S.since += dt;
      if (P.ask !== S.set) { S.set = P.ask; S.own = true; call(S, ASKS.findIndex((a) => a.k === P.ask)); }
      if (I.mouse.clicked) ASKS.forEach((_, i) => { const c = CARD(i); if (I.mouse.x > c.x - 3 && I.mouse.x < c.x + c.w + 3 && I.mouse.y > c.y - 8 && I.mouse.y < c.y + c.h + 8) { S.own = true; call(S, i); } });
      if (!S.own && S.since > STAY) call(S, (S.pick + 1) % ASKS.length);
      S.shown.fill(0);
      for (const p of S.crowd) {
        p.wait -= dt; const dx = p.tx - p.x, dy = p.ty - p.y, far = Math.hypot(dx, dy); p.pace = 0;
        if (p.wait < 0 && far > 0.5) { p.pace = Math.min(far * 5, 260); const k = Math.min(1, p.pace * dt / far); p.x += dx * k; p.y += dy * k; }
        S.shown[p.x < 223 ? 0 : p.x < 417 ? 1 : 2]++;
      }
      S.order.sort((a, b) => a.y - b.y);
    },
    draw(ctx, S, P) {
      const ask = ASKS[S.pick];
      ctx.drawImage(paper(), 0, 0, W, H);
      SIDE.forEach((s, i) => {
        if (!ask.sides[i]) return; const pulse = 1 + 0.1 * Math.max(0, 1 - Math.abs(S.since - 1.5) * 2);
        ctx.fillStyle = 'rgba(80,45,25,0.25)'; ctx.beginPath(); ctx.roundRect(s.x - 73, TOP + 12, 150, 36, 8); ctx.fill();
        ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(s.x - 75, TOP + 9, 150, 36, 8); ctx.fill();
        ctx.save(); ctx.translate(s.x - 64, TOP + 35); ctx.scale(pulse, pulse); U.text(ctx, `${S.shown[i]}`, 0, 0, s.ink, 23); ctx.restore();
        U.text(ctx, ask.sides[i], s.x + 66, TOP + 32, s.ink, 12.5, 'right');
      });
      for (const p of S.order) { const mad = p.mad; p.mad = mad && P.signs; person(ctx, p, S.t, ask.strong > 30); p.mad = mad; }
      if (P.signs && ask.strong && S.since > 1.6) {
        const k = ease((S.since - 1.6) * 4), x = SIDE[0].x; ctx.globalAlpha = k; ctx.fillStyle = '#c93643'; ctx.beginPath(); ctx.roundRect(x - 62, FLOOR - 15, 124, 24, 6); ctx.fill(); U.text(ctx, `${ask.strong} ${ask.hard}`, x, FLOOR + 2, '#fff6e5', 13, 'center'); ctx.globalAlpha = 1;
      }
      ASKS.forEach((a, i) => {
        const { x, y, w, h } = CARD(i), on = i === S.pick, up = on ? -5 : 0;
        ctx.fillStyle = 'rgba(80,45,25,0.3)'; ctx.beginPath(); ctx.roundRect(x + 3, y + 4, w, h, 9); ctx.fill();
        ctx.fillStyle = on ? '#2f4858' : '#fffaf0'; ctx.beginPath(); ctx.roundRect(x, y + up, w, h, 9); ctx.fill();
        U.text(ctx, a.card, x + w / 2, y + 23 + up, on ? '#fffaf0' : '#2f4858', 14, 'center');
        a.n.reduce((at, n, k) => { const part = (w - 24) * n / 100; ctx.fillStyle = ['#d8505a', '#dcbf7c', '#5aa876'][k]; ctx.fillRect(x + 12 + at, y + 34 + up, part, 7); return at + part; }, 0);
      });
      U.text(ctx, ask.from, W / 2, H - 10, '#5a3e2b', 12, 'center');
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, 28); U.text(ctx, ask.k, 12, 18, C.ink, 12); U.text(ctx, 'out of 100', W - 12, 18, C.mute, 12, 'right');
    },
  });
})();
