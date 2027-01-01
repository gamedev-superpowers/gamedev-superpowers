// A funfair with free entry, for one year. The height of the roller coaster is the money in the bank, and below the
// grass is debt. The pale dashed track is the same fair when nothing new opens after launch.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 360;
  const GRASS = 236, WEEKS = 52, LEFT = 34, STEP = (W - LEFT - 34) / WEEKS, TAU = Math.PI * 2;
  const TEAM = 12, RIDE = 20, SERVER = 0.16; // thousands a week, thousands for each new ride, thousands a week for a thousand players
  const CANDY = ['#ff6f61', '#ffc24b', '#3fb8af', '#7d6bd6', '#f58fb0'];
  const xOf = (w) => LEFT + w * STEP, yOf = (m) => GRASS - 12 - (m > 0 ? 132 * Math.tanh(m / 220) : 82 * Math.tanh(m / 170));

  // One year, week by week. every = weeks between new rides, 0 for none.
  function year(every, pay, kind) {
    const r = U.rng(11), rows = []; let here = 0, gone = 0, bank = 30, since = 0;
    const quality = every ? U.clamp(every / 5, 0.3, 1) : 0; // a rushed team makes smaller things
    for (let w = 0; w <= WEEKS; w++) {
      const opens = every > 0 && w > 0 && w % every === 0;
      since = opens ? (1 - quality) * 6 : since + 1;
      const fresh = Math.exp(-since / 6), back = opens ? gone * 0.34 * quality : 0;
      const leave = here * (0.05 + 0.2 * (1 - fresh)), luck = 0.3 + 1.4 * r();
      here += 42 * Math.exp(-w / 2.2) + 1 + back - leave; gone += leave * 0.8 - back;
      const each = kind === 'Season pass' ? 0.15 + 1.15 * fresh : kind === 'Random pull' ? 1.0 * luck : 1;
      const earns = here * (pay / 100) * 11 * each, costs = TEAM + here * SERVER + (opens ? RIDE : 0);
      bank += earns - costs; rows.push({ here, earns, costs, bank, opens, quality });
    }
    return rows;
  }
  const at = (rows, w, k) => { const i = Math.min(WEEKS - 1, Math.floor(w)); return U.lerp(rows[i][k], rows[i + 1][k], w - i); };

  function backdrop() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    const g = x.createLinearGradient(0, 0, 0, GRASS); g.addColorStop(0, '#7cc8d8'); g.addColorStop(0.6, '#c9e8d6'); g.addColorStop(1, '#fff0c4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = '#fff7d6'; x.beginPath(); x.arc(548, 92, 26, 0, TAU); x.fill();
    for (const [cx, cy, s] of [[120, 84, 1], [330, 66, 0.8], [470, 120, 0.7]]) { x.fillStyle = '#ffffffb0'; for (const [a, b, r] of [[-22, 4, 13], [0, -4, 18], [20, 3, 14], [0, 7, 15]]) { x.beginPath(); x.arc(cx + a * s, cy + b * s, r * s, 0, TAU); x.fill(); } }
    for (const [base, amp, col] of [[190, 22, '#a8d6b0'], [212, 14, '#86c49a']]) { x.fillStyle = col; x.beginPath(); x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, base - amp * Math.sin(i * 0.011 + amp) - 5 * Math.sin(i * 0.031)); x.lineTo(W, H); x.fill(); }
    const s = x.createLinearGradient(0, GRASS, 0, H); s.addColorStop(0, '#8a5540'); s.addColorStop(1, '#4c2c30'); x.fillStyle = s; x.fillRect(0, GRASS, W, H);
    const r = U.rng(4); for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? '#ffffff12' : '#00000020'; x.beginPath(); x.ellipse(r() * W, GRASS + 16 + r() * 110, 3 + r() * 7, 2 + r() * 4, r() * 3, 0, TAU); x.fill(); }
    x.fillStyle = '#5fae6a'; x.fillRect(0, GRASS - 2, W, 10); x.fillStyle = '#79c97c'; x.fillRect(0, GRASS - 2, W, 4);
    x.fillStyle = '#5fae6a'; for (let i = 0; i < W; i += 9) { x.beginPath(); x.moveTo(i, GRASS + 7); x.lineTo(i + 4, GRASS + 13); x.lineTo(i + 9, GRASS + 7); x.fill(); }
    return c;
  }

  function wheel(ctx, x, r, t, a, b) {
    const y = GRASS - r - 12; ctx.strokeStyle = '#f7f2e6'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - r * 0.6, GRASS); ctx.lineTo(x, y); ctx.lineTo(x + r * 0.6, GRASS); ctx.stroke();
    ctx.strokeStyle = a; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) { const q = t * 0.5 + i * TAU / 8, px = x + Math.cos(q) * r, py = y + Math.sin(q) * r; ctx.strokeStyle = a; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(px, py); ctx.stroke(); ctx.fillStyle = i % 2 ? b : '#fff6df'; ctx.beginPath(); ctx.arc(px, py + 4, r * 0.17, 0, Math.PI); ctx.fill(); ctx.fillRect(px - r * 0.17, py + 2, r * 0.34, 2); }
    U.circle(ctx, x, y, 5, b);
  }
  function tent(ctx, x, s, a) {
    const w = 23 * s, h = 24 * s; ctx.fillStyle = '#fff6df'; ctx.fillRect(x - w, GRASS - h, w * 2, h);
    for (let i = 0; i < 6; i += 2) { ctx.fillStyle = a; ctx.fillRect(x - w + i * w / 3, GRASS - h, w / 3, h); }
    ctx.fillStyle = a; ctx.beginPath(); ctx.moveTo(x - w * 1.15, GRASS - h); ctx.quadraticCurveTo(x - w * 0.2, GRASS - h * 1.3, x, GRASS - h * 2.1); ctx.quadraticCurveTo(x + w * 0.2, GRASS - h * 1.3, x + w * 1.15, GRASS - h); ctx.fill();
    ctx.fillStyle = '#4a3040'; ctx.beginPath(); ctx.moveTo(x - 6 * s, GRASS); ctx.lineTo(x, GRASS - h * 0.8); ctx.lineTo(x + 6 * s, GRASS); ctx.fill();
  }
  function swing(ctx, x, s, t, a, b) {
    const top = GRASS - 54 * s; ctx.fillStyle = '#f7f2e6'; ctx.fillRect(x - 3 * s, top, 6 * s, 54 * s);
    for (let i = 0; i < 6; i++) { const q = t * 1.8 + i * TAU / 6, px = x + Math.cos(q) * 30 * s, py = top + 30 * s + Math.sin(q) * 5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * 20 * s, top + 4); ctx.lineTo(px, py); ctx.stroke(); U.circle(ctx, px, py, 3.5 * s, i % 2 ? a : b); }
    ctx.fillStyle = a; ctx.beginPath(); ctx.ellipse(x, top + 3, 24 * s, 7 * s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 16 * s, top); ctx.lineTo(x, top - 14 * s); ctx.lineTo(x + 16 * s, top); ctx.fill();
  }
  function ride(ctx, i, x, s, t) { const a = CANDY[i % 5], b = CANDY[(i + 2) % 5]; if (i % 3 === 0) tent(ctx, x, s, a); else if (i % 3 === 1) swing(ctx, x, s, t, a, b); else wheel(ctx, x, 21 * s, -t, a, b); }

  function path(ctx, rows, from, to) { ctx.beginPath(); for (let w = from; w <= to; w += 0.5) { const x = xOf(w), y = yOf(at(rows, w, 'bank')); if (w === from) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.lineTo(xOf(to), yOf(at(rows, to, 'bank'))); ctx.stroke(); }

  define('free-to-play-and-live-service', {
    h: H,
    hint: 'The track is the money in the bank, and under the grass is debt. Change how often a new ride opens, and how many players pay. The dashed track is the same fair with nothing new after launch. Drag the cart to look at any week.',
    tip: 'Drag the cart',
    fidelity: 'model',
    modelNote: 'A toy with made-up prices, costs and numbers of players, the same every time. It shows how the parts pull on each other and not what a real game earns.',
    params: [
      { k: 'every', label: 'New ride every', min: 2, max: 26, step: 1, v: 6, unit: ' weeks' },
      { k: 'pay', label: 'Players who pay', min: 1, max: 10, step: 0.5, v: 5, unit: '%' },
      { k: 'sell', label: 'What is sold', type: 'select', options: ['Looks', 'Season pass', 'Random pull'], v: 'Looks' },
    ],
    init: () => ({ t: 0, w: 3, hold: 0, key: '', rows: null, none: null, coins: [], pop: 0, drag: false, people: Array.from({ length: 70 }, (_, i) => ({ x: U.hash(i, 1) * W, v: (6 + U.hash(i, 2) * 12) * (i % 2 ? 1 : -1), c: CANDY[i % 5], h: 11 + U.hash(i, 3) * 4, pays: U.hash(i, 9) })) }),
    update(S, dt, P, I) {
      S.t += dt; const key = `${P.every}|${P.pay}|${P.sell}`;
      if (key !== S.key) { S.key = key; S.rows = year(P.every, P.pay, P.sell); S.none = year(0, P.pay, P.sell); }
      S.drag = I.mouse.down && (S.drag || I.mouse.clicked || I.mouse.inside);
      if (S.drag) { S.w = U.clamp((I.mouse.x - LEFT) / STEP, 0, WEEKS); S.hold = 0; }
      else if (S.w < WEEKS) S.w = Math.min(WEEKS, S.w + dt * 4.6); else if ((S.hold += dt) > 2) { S.w = 0; S.hold = 0; }
      for (const p of S.people) { p.x += p.v * dt; if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; }
      const n = at(S.rows, S.w, 'here') * 0.95;
      if ((S.pop -= dt) < 0) { S.pop = 0.16; const i = Math.floor(U.hash(Math.floor(S.t * 20), 5) * Math.min(70, n)), p = S.people[i]; if (p && p.pays < P.pay / 30) S.coins.push({ x: p.x, y: GRASS - 20, a: 0 }); }
      for (const c of S.coins) { c.a += dt; c.y -= 34 * dt; } S.coins = S.coins.filter((c) => c.a < 0.9);
    },
    draw(ctx, S, P, W, H) {
      if (!S.rows) { S.rows = year(P.every, P.pay, P.sell); S.none = year(0, P.pay, P.sell); }
      S.back ||= backdrop(); ctx.drawImage(S.back, 0, 0, W, H);
      const { rows, none, w, t } = S, bank = at(rows, w, 'bank'), q = rows[0].quality;
      wheel(ctx, 52, 38, t, CANDY[0], CANDY[1]);
      for (let k = P.every, i = 0; k < WEEKS; k += P.every, i++) if (w > k) { const e = U.clamp((w - k) / 2, 0, 1), s = (0.55 + 0.55 * q) * (1 + 0.35 * Math.sin(e * Math.PI)) * Math.min(1, e * 2); if (s > 0.05) ride(ctx, i, xOf(k) + 8, s, t); }

      ctx.lineJoin = ctx.lineCap = 'round';
      // tunnels: the ground is dug out around a track in debt
      ctx.save(); ctx.beginPath(); ctx.rect(0, GRASS + 8, W, H); ctx.clip(); ctx.strokeStyle = '#2b1a22'; ctx.lineWidth = 30; path(ctx, rows, 0, WEEKS); ctx.restore();
      ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2.5; ctx.setLineDash([2, 7]); path(ctx, none, 0, WEEKS); ctx.setLineDash([]);
      ctx.strokeStyle = '#a8485a66'; ctx.lineWidth = 3; path(ctx, rows, w, WEEKS);
      ctx.strokeStyle = '#8d4b4b'; ctx.lineWidth = 2; for (let k = 1; k < w; k += 2) { const y = yOf(at(rows, k, 'bank')); if (y < GRASS - 14) { ctx.beginPath(); ctx.moveTo(xOf(k), y); ctx.lineTo(xOf(k), GRASS); ctx.stroke(); } }
      ctx.strokeStyle = '#7c2f43'; ctx.lineWidth = 7; path(ctx, rows, 0, w); ctx.strokeStyle = '#ff7d6b'; ctx.lineWidth = 3.5; path(ctx, rows, 0, w);

      const count = Math.min(70, Math.round(at(rows, w, 'here') * 0.95));
      for (let i = 0; i < count; i++) { const p = S.people[i], step = Math.sin(t * 9 + i) * 2.4, y = GRASS + 3; ctx.strokeStyle = '#3c3244'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, y - 5); ctx.lineTo(p.x - step, y); ctx.moveTo(p.x, y - 5); ctx.lineTo(p.x + step, y); ctx.stroke();
        ctx.fillStyle = p.c; ctx.beginPath(); ctx.roundRect(p.x - 3.5, y - p.h, 7, p.h - 4, 3); ctx.fill(); U.circle(ctx, p.x, y - p.h - 2, 3.6, i % 3 ? '#f4cfae' : '#8a5a44');
        if (p.pays < P.pay / 30) { const bx = p.x + 5 + Math.sin(t * 2 + i) * 2, by = y - p.h - 24; ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x + 3, y - 9); ctx.lineTo(bx, by + 7); ctx.stroke(); ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.ellipse(bx, by, 6, 7.5, 0, 0, TAU); ctx.fill(); U.circle(ctx, bx - 2, by - 3, 1.8, '#fff8'); } }
      for (const c of S.coins) { ctx.globalAlpha = 1 - c.a / 0.9; U.circle(ctx, c.x, c.y, 5, '#c98a1b'); U.circle(ctx, c.x, c.y - 1, 4.2, '#ffd75e'); ctx.globalAlpha = 1; }

      const cx = xOf(w), cy = yOf(bank), a = Math.atan2(yOf(at(rows, Math.min(WEEKS, w + 0.6), 'bank')) - yOf(at(rows, Math.max(0, w - 0.6), 'bank')), STEP * 1.2);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(U.clamp(a, -1, 1)); const shout = a > 0.25 ? -7 : 0;
      for (const [px, c] of [[-8, '#3fb8af'], [7, '#7d6bd6']]) { ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px - 3, -15); ctx.lineTo(px - 6, -17 + shout); ctx.moveTo(px + 3, -15); ctx.lineTo(px + 6, -17 + shout); ctx.stroke(); ctx.fillStyle = c; ctx.fillRect(px - 4, -18, 8, 9); U.circle(ctx, px, -22, 5, '#f4cfae'); U.circle(ctx, px + 2, -22.5, 0.9, '#33202a'); }
      ctx.fillStyle = '#ffc24b'; ctx.beginPath(); ctx.roundRect(-18, -13, 36, 11, [3, 7, 4, 4]); ctx.fill(); ctx.fillStyle = '#e08b2c'; ctx.fillRect(-16, -6, 32, 3); U.circle(ctx, -10, -1, 3.5, '#4a3040'); U.circle(ctx, 10, -1, 3.5, '#4a3040'); ctx.restore();

      const i = Math.round(w), from = Math.max(0, i - 3), part = rows.slice(from, i + 1), sum = (k) => part.reduce((s, r) => s + r[k], 0) / part.length * 4;
      const inn = sum('earns'), out = sum('costs'), sign = (x, width, name, value, col) => { ctx.fillStyle = '#6b4038'; ctx.fillRect(x + 14, 0, 3, 14); ctx.fillRect(x + width - 17, 0, 3, 14); ctx.fillStyle = '#00000022'; ctx.beginPath(); ctx.roundRect(x + 2, 13, width, 38, 7); ctx.fill(); ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.roundRect(x, 10, width, 38, 7); ctx.fill(); U.text(ctx, name, x + width / 2, 25, '#6b4a48', 11, 'center'); U.text(ctx, value, x + width / 2, 42, col, 14, 'center'); };
      const k = (v) => `${v < 0 ? '-' : ''}${Math.abs(v).toFixed(0)}k`;
      sign(18, 92, 'Week', `${Math.floor(w)}`, '#4a3040'); sign(122, 128, 'In a month', `+${k(inn)}`, '#1e7f5c'); sign(262, 128, 'Out a month', `-${k(out)}`, '#c2394d'); sign(402, 112, 'In the bank', k(bank), bank < 0 ? '#c2394d' : '#1e7f5c'); sign(526, 96, 'Players', k(at(rows, w, 'here')), '#4a3040');
      const ny = yOf(none[46].bank); U.text(ctx, 'Nothing new', xOf(46), ny > 318 ? ny - 12 : ny + 20, '#ffe9d6', 12, 'center');
    },
  });
})();
