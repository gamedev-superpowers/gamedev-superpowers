// Runway, taken at its word: each plank over the sea is one month the money pays for, and the plane is the game.
// Ask for money early and planks arrive in time. Ask late, or not at all, and the plane meets the edge.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 390, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const INK = '#2b2350', DECK = 268, SEA = 334, LEFT = 74, RIGHT = 556;
  const SAVED = 50, PACE = 0.28, FLY = 3.4, SPLASH = 2; // thousands; seconds a month, and for each ending
  // pays: [months after asking, thousands].
  const SOURCES = [
    { name: 'Savings only', pays: [], price: 'All the risk was yours', color: '#ffd166' },
    { name: 'Grant', pays: [[6, 40]], price: 'Price: rules and reports', color: '#6fe0b0' },
    { name: 'Campaign', pays: [[4, 28]], price: 'Price: rewards to ship', color: '#7cc7ff' },
    { name: 'Publisher', pays: [[3, 20], [6, 20], [9, 20]], price: 'Price: half of the sales', color: '#ff8fb8' },
  ];
  const PICK = ['One by one', ...SOURCES.map((s) => s.name)];

  let sky = null;
  function paintSky() {
    sky = document.createElement('canvas'); sky.width = W * 2; sky.height = H * 2; const c = sky.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, SEA); g.addColorStop(0, '#5b4bb0'); g.addColorStop(0.45, '#c56cae'); g.addColorStop(0.8, '#ff9f86'); g.addColorStop(1, '#ffd49a'); c.fillStyle = g; c.fillRect(0, 0, W, SEA);
    const s = c.createRadialGradient(470, 262, 10, 470, 262, 190); s.addColorStop(0, 'rgba(255,240,190,.9)'); s.addColorStop(1, 'rgba(255,220,160,0)'); c.fillStyle = s; c.fillRect(0, 0, W, SEA); U.circle(c, 470, 262, 44, '#fff1c4');
    for (const [y, h, k, color] of [[SEA, 54, 1, 'rgba(137,82,150,.45)'], [SEA, 30, 2, 'rgba(96,62,140,.5)']]) { c.fillStyle = color; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 8) c.lineTo(x, y - h * (0.45 + 0.55 * U.vnoise(x / 70, k * 9, k))); c.lineTo(W, y); c.fill(); }
  }
  const cloud = (ctx, x, y, s) => { for (const [dx, dy, r] of [[-26, 4, 13], [-8, -5, 19], [14, -1, 16], [31, 5, 11]]) U.circle(ctx, x + dx * s, y + dy * s, r * s, 'rgba(255,255,255,.42)'); };

  const source = (S, P) => (P.source === PICK[0] ? SOURCES[S.round % 4] : SOURCES[PICK.indexOf(P.source) - 1]);
  const X = (m, P) => LEFT + (RIGHT - LEFT) * m / P.need;
  // Money in hand that could be spent by the start of month m, when nothing is spent yet.
  const received = (S, src, m) => { let sum = SAVED; for (const [wait, k] of src.pays) if (S.ask + wait <= m) sum += k; return sum; };
  const begin = (S) => { S.m = 0; S.u = 0; S.end = null; S.paid = 0; S.fx.length = 0; S.fall = 0; S.sank = false; };
  function init(P) { const S = { t: 0, round: 0, ask: 2, base: 2, key: '', laid: new Float32Array(40), fx: [], over: -1 }; begin(S); return S; }

  function update(S, dt, P, I) {
    S.t += dt; const src = source(S, P), key = `${P.source}|${P.cost}|${P.need}`;
    if (key !== S.key) { S.key = key; begin(S); } if (S.base !== P.ask) { S.base = S.ask = P.ask; begin(S); }
    S.ask = Math.min(S.ask, P.need - 1);
    const { x, y } = I.mouse; S.over = I.mouse.inside && y > 130 ? clamp(Math.floor((x - LEFT) / (RIGHT - LEFT) * P.need), 0, P.need - 1) : -1;
    if (I.mouse.clicked && S.over >= 0) { S.ask = S.over; begin(S); }
    if (!S.end) {
      S.m += dt / PACE; const got = received(S, src, S.m), months = got / P.cost;
      let paid = 0; for (const [wait] of src.pays) if (S.ask + wait <= S.m) paid++;
      if (paid > S.paid) { S.paid = paid; U.fx.add(S.fx, X(S.m, P), 120, 12, { color: '#ffd94d', speed: 130, spread: 2.4, life: 1.1, r: 5, g: 330 }); }
      if (S.m >= months && months < P.need) { S.m = months; S.end = 'sea'; S.u = 0; } else if (S.m >= P.need) { S.m = P.need; S.end = 'sky'; S.u = 0; }
      for (let k = 0; k < P.need; k++) { const on = k + 0.01 < months; S.laid[k] = on ? Math.min(1, S.laid[k] + dt * 5) : 0; }
    } else {
      S.u += dt; if (S.end === 'sea' && !S.sank && S.u > 0.62) { S.sank = true; U.fx.add(S.fx, X(S.m, P) + 46, SEA + 4, 34, { color: '#eafcff', speed: 260, spread: 1.5, life: 0.9, r: 4.5, g: 520 }); }
      if (S.u > (S.end === 'sky' ? FLY : SPLASH)) { S.round++; begin(S); }
    }
    U.fx.step(S.fx, dt);
  }

  function plane(ctx, x, y, tilt, t, size = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(size, size);
    U.hero(ctx, 0, -8, { h: 42, color: '#6fd3cf', face: 1 });
    ctx.fillStyle = '#b32647'; ctx.beginPath(); ctx.moveTo(-38, -22); ctx.lineTo(-54, -46); ctx.lineTo(-40, -46); ctx.lineTo(-22, -22); ctx.fill();
    const g = ctx.createLinearGradient(0, -32, 0, 0); g.addColorStop(0, '#ff6b6b'); g.addColorStop(1, '#d4305a'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-50, -26); ctx.quadraticCurveTo(-10, -32, 30, -29); ctx.quadraticCurveTo(44, -26, 44, -17); ctx.quadraticCurveTo(42, -4, 20, -3); ctx.quadraticCurveTo(-20, -3, -50, -20); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(8, -25, 26, 2.6, 0.02, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffe3a1'; ctx.beginPath(); ctx.ellipse(-2, -12, 24, 5.5, 0.1, 0, TAU); ctx.fill(); ctx.strokeStyle = '#d99b45'; ctx.lineWidth = 1.5; ctx.stroke();
    U.circle(ctx, 45, -17, 5, INK); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(48, -17, 2.5, 4 + 17 * Math.abs(Math.sin(t * 31)), 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(14, -5); ctx.lineTo(18, 2); ctx.moveTo(-28, -10); ctx.lineTo(-30, 2); ctx.stroke(); U.circle(ctx, 18, 3, 6, INK); U.circle(ctx, 18, 3, 2.2, '#fff'); U.circle(ctx, -30, 4, 4.5, INK); ctx.restore();
  }
  function plate(ctx, x, y, w, h, color) { ctx.fillStyle = 'rgba(43,35,80,.28)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 4, w, h, 10); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); }
  const coin = (ctx, x, y, r) => { U.circle(ctx, x, y, r, '#d9932a'); U.circle(ctx, x, y - 1, r - 1.5, '#ffd94d'); ctx.fillStyle = '#fff3b0'; ctx.fillRect(x - r * 0.35, y - r * 0.55, r * 0.3, r); };

  function draw(ctx, S, P) {
    if (!sky) paintSky(); ctx.drawImage(sky, 0, 0, W, H); const t = S.t, src = source(S, P), cw = (RIGHT - LEFT) / P.need;
    for (const [x, y, s, v] of [[60, 96, 1, 5], [340, 84, 0.8, 8], [560, 130, 1.15, 6]]) cloud(ctx, ((x + t * v + 70) % (W + 140)) - 70, y, s);
    // the sea behind the runway
    ctx.fillStyle = '#3f6fb5'; ctx.fillRect(0, SEA - 12, W, H); ctx.fillStyle = 'rgba(255,226,170,.5)'; for (let k = 0; k < 12; k++) ctx.fillRect(470 - 40 + Math.sin(t * 1.3 + k * 2) * 12, SEA - 8 + k * 4, 80 - k * 4, 1.6);
    // launch ramp, always there: the day the game is finished
    ctx.fillStyle = '#6a4a86'; ctx.fillRect(RIGHT + 14, DECK + 8, 9, 90); ctx.fillRect(RIGHT + 52, DECK - 6, 9, 110); ctx.fillStyle = '#fff3dc'; ctx.beginPath(); ctx.moveTo(RIGHT, DECK); ctx.quadraticCurveTo(RIGHT + 40, DECK, RIGHT + 76, DECK - 26); ctx.lineTo(RIGHT + 76, DECK - 14); ctx.quadraticCurveTo(RIGHT + 40, DECK + 12, RIGHT, DECK + 12); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(RIGHT + 66, DECK - 20); ctx.lineTo(RIGHT + 66, DECK - 76); ctx.stroke(); ctx.fillStyle = '#6fe0b0'; ctx.beginPath(); ctx.moveTo(RIGHT + 66, DECK - 76); ctx.lineTo(RIGHT + 8, DECK - 66 + Math.sin(t * 4) * 2); ctx.lineTo(RIGHT + 66, DECK - 52); ctx.fill(); U.text(ctx, 'Release', RIGHT + 42, DECK - 84, '#fff', 14, 'center');
    ctx.fillStyle = '#7a4f72'; ctx.fillRect(0, DECK, LEFT, 12); ctx.fillStyle = '#ffdfae'; ctx.fillRect(0, DECK, LEFT, 4); ctx.fillStyle = '#6a4a86'; ctx.fillRect(18, DECK + 12, 9, 80); ctx.fillRect(56, DECK + 12, 9, 80);
    // one plank a month
    for (let k = 0; k < P.need; k++) {
      const x = X(k, P), on = S.laid[k], back = on ? 1 + 2.7 * (on - 1) ** 3 + 1.7 * (on - 1) ** 2 : 0;
      if (on < 1) { ctx.globalAlpha = 0.55; ctx.setLineDash([4, 4]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 2, DECK + 1, cw - 4, 9); ctx.setLineDash([]); ctx.globalAlpha = 1; }
      if (!on) continue; const y = DECK - (1 - back) * 46, sunk = k < S.m - 1 ? 1 : 0; ctx.fillStyle = '#6a4a86'; if (on === 1) ctx.fillRect(x + cw / 2 - 2.5, DECK + 10, 5, 80);
      ctx.fillStyle = k >= SAVED / P.cost ? src.color : sunk ? '#c99a78' : '#f2bd7f'; ctx.fillRect(x + 1, y, cw - 2, 12); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(x + 1, y, cw - 2, 3.5); ctx.fillStyle = 'rgba(70,35,70,.3)'; ctx.fillRect(x + 1, y + 9, cw - 2, 3);
    }
    if (S.over >= 0) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(X(S.over, P), DECK - 6, cw, 24); }
    // asking for money, and the wait until it is paid
    if (src.pays.length) {
      const ax = X(S.ask + 0.5, P), top = DECK - 82, asked = S.m >= S.ask; ctx.globalAlpha = S.end === 'sky' ? 0.35 : 1;
      for (const [wait, k] of src.pays) { const bx = X(S.ask + wait, P); if (S.ask + wait > P.need) continue; const done = S.m >= S.ask + wait, r = (bx - ax) / 2, lift = Math.min(44, 16 + r * 0.45); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(ax + r, top, r, lift, 0, Math.PI, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
        if (asked && !done) { const u = clamp((S.m - S.ask) / wait, 0, 1), q = Math.PI * (1 + u); ctx.fillStyle = '#fff'; ctx.save(); ctx.translate(ax + r + Math.cos(q) * r, top + Math.sin(q) * lift); ctx.fillRect(-9, -6, 18, 12); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(-9, -6, 18, 12); ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(0, 1); ctx.lineTo(9, -6); ctx.stroke(); ctx.restore(); }
        const fall = done ? clamp((S.m - S.ask - wait) * 0.9, 0, 1) : 0; if (fall < 1) { const y = lerp(top + 2, DECK - 6, fall * fall); for (let c = 0; c < 3; c++) coin(ctx, bx, y - c * 5, 9); if (!U.phone || src.pays.length < 2) U.text(ctx, `+${k}k`, bx + 13, y + 2, '#fff', 14); } }
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(ax, DECK); ctx.lineTo(ax, top + 6); ctx.stroke(); plate(ctx, ax - 24, top - 8, 48, 24, asked ? src.color : '#fff'); U.text(ctx, 'Ask', ax, top + 9, INK, 14, 'center'); ctx.globalAlpha = 1;
    }
    // the plane
    const x0 = X(S.m, P); let px = x0 - 18, py = DECK - 9 - Math.abs(Math.sin(t * 17)) * 1.2, tilt = 0, size = 1;
    if (S.end === 'sea') { const u = S.u; px += 90 * Math.min(u, 0.75); py += 25 * u + 210 * u * u; tilt = Math.min(1.1, u * 2.2); if (u > 0.95) py = 999; }
    if (S.end === 'sky') {
      const u = S.u; if (u < 0.85) { px += 250 * u + 90 * u * u; py -= 210 * u * u; tilt = -Math.min(0.5, u * 1.4); }
      else { const v = (u - 0.85) / (FLY - 0.85); size = 0.95; px = lerp(-20, 800, v); py = 150 + Math.sin(u * 4) * 5; const bw = 232, bx = px - 78 - bw, by = py - 32; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px - 46, py - 18); ctx.lineTo(bx + bw, by + 16); ctx.stroke();
        ctx.fillStyle = src.color; ctx.beginPath(); for (let k = 0; k <= 20; k++) ctx.lineTo(bx + bw * k / 20, by + Math.sin(k * 0.7 + t * 7) * 2.5); for (let k = 20; k >= 0; k--) ctx.lineTo(bx + bw * k / 20, by + 34 + Math.sin(k * 0.7 + t * 7) * 2.5); ctx.fill(); U.text(ctx, src.price, bx + bw / 2, by + 23, INK, 16, 'center'); }
    }
    if (py < 900) plane(ctx, px, py, tilt, t, size);
    for (const q of S.fx) { ctx.globalAlpha = clamp(q.life / q.max * 2, 0, 1); U.circle(ctx, q.x, q.y, q.r, q.color); } ctx.globalAlpha = 1;
    // the near waves
    for (const [y, color, v] of [[SEA + 10, '#3566ab', 26], [SEA + 28, '#28528f', -19]]) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 10) ctx.lineTo(x, y + Math.sin((x + t * v) * 0.045) * 4); ctx.lineTo(W, H); ctx.fill(); }
    // the signs
    const out = S.end === 'sea', hand = Math.max(0, Math.round(received(S, src, S.m) - S.m * P.cost)); plate(ctx, 16, 14, 148, 36, src.color); U.text(ctx, src.name, 90, 38, INK, 17, 'center');
    plate(ctx, 484, 14, 140, 36, out ? '#ff5d7a' : '#fff'); coin(ctx, 506, 32, 10); U.text(ctx, `${hand}k left`, 564, 38, out ? '#fff' : INK, 17, 'center');
    const word = out ? (S.paid < src.pays.length ? 'Paid too late' : src.pays.length ? 'Not enough' : 'Out of money') : S.end === 'sky' ? 'Released' : `Month ${Math.floor(S.m) + 1} of ${P.need}`;
    plate(ctx, 226, 14, 188, 36, out ? '#ff5d7a' : S.end ? '#6fe0b0' : INK); U.text(ctx, word, 320, 38, out || !S.end ? '#fff' : INK, 17, 'center');
  }

  define('funding-a-game', {
    h: H,
    hint: 'Each plank is a month you can pay for. Tap a month to ask for money there, and see if it arrives before the plane does.',
    tip: 'Tap a month to ask for money',
    fidelity: 'model', modelNote: 'A toy budget: 50k saved, and amounts and waiting times picked to show the shape of each source. A real grant, campaign or deal differs, and may say no.',
    params: [
      { k: 'source', label: 'Money from', type: 'select', options: PICK, v: PICK[0] },
      { k: 'ask', label: 'Ask after', min: 0, max: 14, step: 1, v: 2, unit: ' months' },
      { k: 'cost', label: 'One month costs', min: 3, max: 10, step: 0.5, v: 5, unit: 'k' },
      { k: 'need', label: 'Months to finish', min: 10, max: 24, step: 1, v: 15, unit: '' },
    ],
    init, update, draw,
  });
})();
