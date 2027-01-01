// Two greenhouses play the same gamepad presses. Each plant opens a small window, and when that window closes one menu
// has lost its focus while the other puts it back on the plant it came from.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 412, PAIR = 290, VIEW = W / 2, TAU = Math.PI * 2;
  const COLS = 3, COUNT = 6, INK = '#23343a';
  const spot = (i) => [60 + (i % COLS) * 100, i < COLS ? 136 : 244]; // where a pot stands
  const ASK = { x: 58, y: 88, w: 204, h: 112 }, CHOICES = [{ x: 70, y: 140, w: 84, h: 46 }, { x: 166, y: 140, w: 84, h: 46 }];
  const BLOOM = ['#f4775f', '#f6c445', '#b183e0', '#f08fbe', '#6fb5ee', '#fff1d6'];
  const PAD = { x: 226, y: 350 }, KEYS = { U: [PAD.x, PAD.y - 33], D: [PAD.x, PAD.y + 33], L: [PAD.x - 33, PAD.y], R: [PAD.x + 33, PAD.y], A: [424, 340], B: [372, 364] };
  const CODES = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', Enter: 'A', Space: 'A', Backspace: 'B', Escape: 'B' };
  const within = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  const rounded = (ctx, x, y, w, h, r, fill, stroke, lw = 2.5) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };

  const menu = (keeps) => ({ keeps, focus: 0, ask: null, water: Array(COUNT).fill(0), grown: Array(COUNT).fill(0), rain: Array(COUNT).fill(0), dead: 0, miss: 0, at: spot(0) });
  const happy = (m) => m.water.filter(Boolean).length;
  const fresh = (S) => Object.assign(S, { pair: [menu(false), menu(true)], next: 0.3, end: 0, lit: {}, presses: 0 });

  function close(m, P) {
    const { from, yes } = m.ask; m.ask = null;
    if (yes) { m.water[from]++; m.rain[from] = 0.8; }
    m.focus = m.keeps ? from : P.left === 'Jumps to the first' ? 0 : null;
  }
  // Only the top layer hears a press. With nothing focused there is nobody to hear it.
  function press(m, key, P) {
    if (m.ask) {
      if (key === 'L') m.ask.pick = 0; else if (key === 'R') m.ask.pick = 1;
      else if (key === 'A' || key === 'B') { m.ask.yes = key === 'A' && m.ask.pick === 0; close(m, P); }
      return;
    }
    if (m.focus == null) { m.dead++; m.miss = 0.35; return; }
    const c = m.focus % COLS, r = Math.floor(m.focus / COLS);
    if (key === 'A') m.ask = { from: m.focus, pick: 0, pop: 0 };
    else if (key !== 'B') m.focus = clamp(c + (key === 'R') - (key === 'L'), 0, COLS - 1) + COLS * clamp(r + (key === 'D') - (key === 'U'), 0, 1);
  }
  // The demo presses what the healthy menu needs: to the next dry plant, then yes.
  function plan(m) {
    if (m.ask) return m.ask.pick ? 'L' : 'A';
    const to = [0, 1, 2, 5, 4, 3].find((i) => !m.water[i]); if (to == null || m.focus == null) return null;
    const dx = to % COLS - m.focus % COLS, dy = Math.floor(to / COLS) - Math.floor(m.focus / COLS);
    return dx ? (dx > 0 ? 'R' : 'L') : dy ? (dy > 0 ? 'D' : 'U') : 'A';
  }
  function send(S, key, P) { S.lit[key] = 0.18; S.presses++; for (const m of S.pair) press(m, key, P); }

  const houses = [];
  function house(i) {
    if (houses[i]) return houses[i];
    const canvas = houses[i] = document.createElement('canvas'); canvas.width = VIEW * 2; canvas.height = PAIR * 2; const c = canvas.getContext('2d'); c.scale(2, 2);
    const air = c.createLinearGradient(0, 28, 0, 262); air.addColorStop(0, i ? '#a9ddd6' : '#b9c9d6'); air.addColorStop(1, i ? '#e9f2c9' : '#e5dccb'); c.fillStyle = air; c.fillRect(0, 0, VIEW, PAIR);
    c.fillStyle = i ? 'rgba(74,140,112,0.35)' : 'rgba(92,120,128,0.35)'; for (let k = 0; k < 9; k++) U.circle(c, k * 42 - 6, 176 + Math.sin(k * 2.3) * 16, 36, c.fillStyle);
    c.fillStyle = 'rgba(255,255,255,0.28)'; for (const x of [30, 150, 250]) { c.beginPath(); c.moveTo(x, 28); c.lineTo(x + 34, 28); c.lineTo(x - 60, 262); c.lineTo(x - 94, 262); c.fill(); }
    c.strokeStyle = '#f7f6ea'; c.lineWidth = 5; for (const x of [10, 110, 210, 310]) { c.beginPath(); c.moveTo(x, 28); c.lineTo(x, 262); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.moveTo(0, 62); c.lineTo(VIEW, 62); c.stroke();
    for (const y of [136, 244]) { c.fillStyle = 'rgba(40,50,40,0.18)'; c.fillRect(0, y + 10, VIEW, 7); c.fillStyle = '#b57a4b'; c.fillRect(0, y - 2, VIEW, 13); c.fillStyle = '#d79f69'; c.fillRect(0, y - 2, VIEW, 4); c.fillStyle = '#8a5735'; c.fillRect(0, y + 10, VIEW, 2); }
    return canvas;
  }

  function plant(ctx, i, grown, wet, t) {
    const [x, y] = spot(i), soggy = wet > 1, sway = Math.sin(t * 1.8 + i) * 1.6, tall = lerp(14, 44, grown), top = y - 32 - tall, bow = soggy ? 12 : 0;
    ctx.fillStyle = 'rgba(40,40,30,0.22)'; ctx.beginPath(); ctx.ellipse(x + 3, y, 23, 4, 0, 0, TAU); ctx.fill();
    if (soggy) { ctx.fillStyle = '#62b4de'; ctx.beginPath(); ctx.ellipse(x, y + 2, 20 + Math.min(wet, 6) * 3.5, 5, 0, 0, TAU); ctx.fill(); }
    const green = grown < 0.3 ? '#a8a655' : soggy ? '#8f9a4c' : '#3f9a62';
    ctx.strokeStyle = green; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - 28); ctx.quadraticCurveTo(x, top + 8, x + sway + bow, top + bow); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = green; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 9, y - 34 - tall * 0.3, 10 * (0.6 + grown * 0.5), 4.5, s * (grown < 0.3 ? 0.5 : -0.5), 0, TAU); ctx.fill(); }
    const r = 3.5 + grown * 7, fx = x + sway + bow, fy = top + bow;
    if (grown > 0.15) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + i; U.circle(ctx, fx + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.72, soggy ? '#b7a795' : BLOOM[i]); }
    U.circle(ctx, fx, fy, grown > 0.15 ? r * 0.7 : 4, grown > 0.15 ? (i === 1 ? '#a8603a' : '#ffe08a') : '#a8a655');
    ctx.beginPath(); ctx.moveTo(x - 20, y - 26); ctx.lineTo(x + 20, y - 26); ctx.lineTo(x + 14, y); ctx.lineTo(x - 14, y); ctx.closePath(); ctx.fillStyle = '#cf6f4c'; ctx.fill(); ctx.fillStyle = 'rgba(70,20,30,0.2)'; ctx.beginPath(); ctx.moveTo(x + 6, y - 26); ctx.lineTo(x + 20, y - 26); ctx.lineTo(x + 14, y); ctx.lineTo(x + 5, y); ctx.fill();
    rounded(ctx, x - 23, y - 33, 46, 9, 3, '#e38a62');
  }

  function corners(ctx, x, y, w, h, t) { // the focus mark: corners that breathe, so it does not rest on color alone
    const g = Math.sin(t * 5) * 1.5, L = 15; x -= g; y -= g; w += g * 2; h += g * 2;
    for (const [color, lw] of [[INK, 8], ['#ffd84d', 4.5]]) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L); } ctx.stroke(); } ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  }

  function gamepad(ctx, S) {
    const bg = ctx.createLinearGradient(0, PAIR, 0, H); bg.addColorStop(0, '#2c4d4f'); bg.addColorStop(1, '#1b3138'); ctx.fillStyle = bg; ctx.fillRect(0, PAIR, W, H - PAIR);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(W / 2, H - 5, 190, 7, 0, 0, TAU); ctx.fill();
    rounded(ctx, 156, PAIR + 6, 328, 108, 50, '#f3ead6', INK, 3.5); ctx.fillStyle = 'rgba(90,70,60,0.13)'; ctx.beginPath(); ctx.roundRect(162, H - 32, 316, 24, 22); ctx.fill();
    const on = (k) => S.lit[k] > 0, { x, y } = PAD;
    ctx.beginPath(); ctx.roundRect(x - 50, y - 17, 100, 34, 7); ctx.roundRect(x - 17, y - 50, 34, 100, 7); ctx.fillStyle = '#3a4c55'; ctx.fill();
    for (const [k, a] of [['R', 0], ['D', 1], ['L', 2], ['U', 3]]) { const [kx, ky] = KEYS[k]; if (on(k)) rounded(ctx, kx - 17, ky - 17, 34, 34, 7, '#ffd84d'); ctx.save(); ctx.translate(kx, ky); ctx.rotate(a * Math.PI / 2); ctx.fillStyle = on(k) ? INK : '#c9d6d4'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -8); ctx.lineTo(-5, 8); ctx.fill(); ctx.restore(); }
    for (const [k, color] of [['A', '#48b583'], ['B', '#ea6a5e']]) { const [kx, ky] = KEYS[k], d = on(k) ? 3 : 0; U.circle(ctx, kx, ky + 4, 24, INK); ctx.lineWidth = 3; U.circle(ctx, kx, ky + d - 1, 23, on(k) ? '#ffd84d' : color, INK); U.text(ctx, k, kx, ky + d + 7, on(k) ? INK : '#ffffff', 21, 'center'); }
    for (const s of [-8, 8]) rounded(ctx, 306 + s - 9, 326, 12, 5, 2.5, '#9a9488');
  }

  define('controller-menus', {
    h: H,
    hint: 'Water all six plants with the arrows and A. Both menus get the same presses. When a window closes, the left one forgets where you were. A click on a plant finds the focus again.',
    play: { controls: 'arrow keys and Enter, or tap the gamepad', tap: 'steer' },
    params: [
      { k: 'left', label: 'When the left window closes', type: 'select', options: ['Focus is lost', 'Jumps to the first'], v: 'Focus is lost' },
      { k: 'mark', label: 'Show the focus mark', type: 'bool', v: true },
      { k: 'speed', label: 'Presses a second', min: 1, max: 6, step: 0.5, v: 3.5, unit: '' },
    ],
    init() { const S = { t: 0, auto: true }; fresh(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; for (const k in S.lit) S.lit[k] -= dt;
      for (const m of S.pair) {
        m.miss = Math.max(0, m.miss - dt); if (m.ask) m.ask.pop = Math.min(1, m.ask.pop + dt * 9);
        for (let i = 0; i < COUNT; i++) { m.rain[i] = Math.max(0, m.rain[i] - dt); if (m.water[i]) m.grown[i] = Math.min(1, m.grown[i] + dt * 1.8); }
        if (m.focus != null) { const [x, y] = spot(m.focus), k = 1 - Math.exp(-dt * 26); m.at = [lerp(m.at[0], x, k), lerp(m.at[1], y, k)]; }
      }
      if (S.auto !== I.auto) { S.auto = I.auto; fresh(S); }
      if (S.end) { S.end += dt; if (S.end > 2.4) fresh(S); return; }
      if (I.auto) { S.next -= dt; if (S.next <= 0) { S.next = 1 / P.speed; const key = plan(S.pair[1]); if (key) send(S, key, P); } }
      for (const code of I.pressed) if (CODES[code]) send(S, CODES[code], P);
      if (I.mouse.clicked) {
        const { x, y } = I.mouse;
        if (y > PAIR) { let best = null, near = 36; for (const k in KEYS) { const d = Math.hypot(KEYS[k][0] - x, KEYS[k][1] - y); if (d < near) { near = d; best = k; } } if (best) send(S, best, P); }
        else {
          const m = S.pair[x < VIEW ? 0 : 1], lx = x % VIEW;
          if (m.ask) { const k = CHOICES.findIndex((b) => within(b, lx, y)); if (k >= 0) { m.ask.yes = k === 0; close(m, P); } }
          else { const i = Array.from({ length: COUNT }, (_, k) => k).find((k) => Math.abs(spot(k)[0] - lx) < 48 && y < spot(k)[1] + 10 && y > spot(k)[1] - 98); if (i != null) m.focus = i; }
        }
      }
      if (happy(S.pair[1]) === COUNT) S.end = 0.001;
    },
    draw(ctx, S, P) {
      U.pair(ctx, PAIR, S.pair.map((m, i) => ({ label: i ? 'Goes back to the plant' : P.left === 'Jumps to the first' ? 'Jumps to the first' : 'Forgets where you were', good: !!i, verdict: `${happy(m)} of ${COUNT} watered${m.dead ? (U.phone ? `, ${m.dead} lost` : `, ${m.dead} ${m.dead === 1 ? 'press' : 'presses'} lost`) : ''}`, verdictGood: !!i || !(m.dead || m.water.some((n) => n > 1)) })), (c, w, top, bottom, i) => {
        const m = S.pair[i]; c.drawImage(house(i), 0, 0, VIEW, PAIR);
        for (let k = 0; k < COUNT; k++) {
          const hop = S.end && m.water[k] === 1 ? Math.abs(Math.sin(S.end * 7 + k)) * 6 : 0; c.save(); c.translate(0, -hop); plant(c, k, m.grown[k], m.water[k], S.t); c.restore();
          if (m.rain[k]) { const [x, y] = spot(k); c.fillStyle = '#4fa9e0'; for (let d = 0; d < 7; d++) { const u = ((0.8 - m.rain[k]) * 2.2 + d * 0.37) % 1; c.beginPath(); c.ellipse(x - 18 + d * 6, y - 96 + u * 66, 2, 5, 0, 0, TAU); c.fill(); } }
        }
        if (P.mark && m.focus != null && !m.ask) corners(c, m.at[0] - 40, m.at[1] - 94, 80, 98, S.t);
        if (m.focus == null && !m.ask) { const s = m.miss ? Math.sin(m.miss * 55) * 5 : 0; c.save(); c.translate(160 + s, 146); c.lineWidth = 3; U.circle(c, 0, 0, 30 + m.miss * 12, '#fff3e6', '#d9486a'); U.text(c, '?', 0, 14, '#d9486a', 38, 'center'); c.restore(); }
        if (m.ask) {
          c.fillStyle = 'rgba(20,40,44,0.42)'; c.fillRect(0, top, w, bottom - top); const z = 0.85 + 0.15 * m.ask.pop; c.save(); c.translate(160, 144); c.scale(z, z); c.translate(-160, -144);
          rounded(c, ASK.x + 3, ASK.y + 6, ASK.w, ASK.h, 14, 'rgba(15,30,35,0.35)'); rounded(c, ASK.x, ASK.y, ASK.w, ASK.h, 14, '#fffaf0', INK, 3); U.text(c, 'Water this one?', 160, ASK.y + 33, INK, 17, 'center');
          CHOICES.forEach((b, k) => { const on = m.ask.pick === k && P.mark; rounded(c, b.x, b.y, b.w, b.h, 10, k ? '#e6dccb' : '#58aee0', on ? INK : null, 3); U.text(c, k ? 'No' : 'Yes', b.x + b.w / 2, b.y + 29, k ? INK : '#ffffff', 17, 'center'); if (on) corners(c, b.x - 3, b.y - 3, b.w + 6, b.h + 6, S.t); }); c.restore();
        }
      });
      gamepad(ctx, S);
    },
  });
})();
