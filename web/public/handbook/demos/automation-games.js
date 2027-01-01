// A toy factory on one floor: drills, a belt, furnaces, a belt, presses, a belt, a crate. Every item is simulated.
// A machine that stops says why, and each order is bigger than the last, so the hold-up keeps moving.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const GAP = 17, INK = '#3c3550', GOOD = '#1f8a63', WARM = '#d3493c';
  // Each machine eats `need` items and makes one in `time` seconds. Drills need nothing.
  const KIND = [
    { name: 'Drill', need: 0, time: 1, slots: [44, 92, 140, 188, 236, 284], y: 62, body: '#f4b53f', dark: '#c9832a', from: -1, to: 0, size: 42 },
    { name: 'Furnace', need: 2, time: 1.6, slots: [362, 420, 478, 536, 594], y: 190, body: '#f0705c', dark: '#b8453f', from: 0, to: 1, size: 48 },
    { name: 'Press', need: 2, time: 1.5, slots: [300, 222, 144, 66], y: 302, body: '#5b8fe0', dark: '#3a62ad', from: 1, to: 2, size: 50 },
  ];
  // x runs along each belt from its start to its end. Belt 1 flows left, back over the presses.
  const BELT = [{ y: 126, a: 20, b: 620, dir: 1 }, { y: 250, a: 622, b: 34, dir: -1 }, { y: 360, a: 40, b: 530, dir: 1 }];
  const place = (b, s) => b.a + b.dir * s, along = (b, x) => (x - b.a) * b.dir, span = (b) => Math.abs(b.b - b.a);
  const machine = (kind, slot) => ({ kind, slot, x: KIND[kind].slots[slot], load: 0, work: 0, out: 0, jam: 0, why: '', pop: 0, held: 0, idle: 0.5 });

  function fresh() { return { t: 0, belts: BELT.map(() => []), list: [machine(0, 0), machine(1, 0), machine(2, 0)], order: 1, want: 0.25, made: [], rate: 0, ok: 0, wait: 2.2, stars: [], hand: null, gears: 0, full: 0, quick: [1, 1, 1] }; }
  // The first line has been running for a while, so there are gears from the first second.
  function start() { const S = fresh(), I = { auto: true, mouse: {} }; for (let i = 0; i < 560; i++) { S.wait = 9; S.ok = 0; update(S, 0.05, { belt: 4, grow: 1 }, I); } S.t = 8; S.made = S.made.map((v) => v - 20); S.wait = 2; S.gears = 2; return S; }
  const has = (S, kind, slot) => S.list.some((m) => m.kind === kind && m.slot === slot);
  const count = (S, kind) => S.list.filter((m) => m.kind === kind).length;
  function build(S, kind, slot = KIND[kind].slots.findIndex((_, i) => !has(S, kind, i))) {
    if (slot < 0 || has(S, kind, slot)) return false;
    S.list.push(machine(kind, slot)); S.hand = { x: KIND[kind].slots[slot], y: KIND[kind].y, t: 0 }; return true;
  }
  // The belt keeps its items sorted from the front to the back.
  function put(list, s, kind) {
    let i = 0; while (i < list.length && list[i].s > s) i++;
    if ((i > 0 && list[i - 1].s - s < GAP) || (i < list.length && s - list[i].s < GAP)) return false;
    list.splice(i, 0, { s, kind, u: 0 }); return true;
  }

  // Walk back from the crate to the first stage that is fed. That stage is what holds the line up.
  function slowest(S) {
    const fed = (k) => { const all = S.list.filter((m) => m.kind === k); return all.length > 0 && all.every((m) => m.idle < 0.14); };
    const none = [2, 1, 0].find((k) => !count(S, k)); if (none != null) return none;
    if (fed(2)) return 2; if (fed(1)) return S.list.filter((m) => m.kind === 1 && m.why === 'full').length > 1 && S.quick[1] < 2 ? 4 : 1;
    return S.quick[0] < 2 && S.list.some((m) => m.kind === 0 && m.held === 0 && m.jam > 0.8) ? 3 : 0;
  }

  function update(S, dt, P, I) {
    S.t += dt; S.belts.forEach((list, b) => {
      const speed = P.belt * GAP * S.quick[b];
      const end = span(BELT[b]); let front = end + GAP;
      for (const item of list) { item.s = Math.max(item.s, Math.min(item.s + speed * dt, front - GAP)); item.u = Math.min(1, item.u + dt * 5); front = item.s; }
      if (b === 2 && list.length && list[0].s >= end - 1) { list.shift(); S.made.push(S.t); S.gears++; S.full = 1; }
      // Scrap at the end of a belt would stop it for good when one kind of machine is missing, so the last item only waits.
    });
    S.full = Math.max(0, S.full - dt * 3);
    for (const m of S.list) {
      const k = KIND[m.kind]; m.pop = Math.min(1, m.pop + dt * 3.2);
      if (k.need && m.load < k.need * 2) { const list = S.belts[k.from], s = along(BELT[k.from], m.x), i = list.findIndex((v) => Math.abs(v.s - s) < 7); if (i >= 0) { list.splice(i, 1); m.load++; } }
      if (m.out && put(S.belts[k.to], along(BELT[k.to], m.x), m.kind)) m.out--;
      m.jam = clamp(m.jam + (m.out ? dt : -dt * 0.4), 0, 1);
      if (m.out) m.why = 'full'; else if (m.load < k.need && !m.work) m.why = 'empty'; else { m.why = ''; if (!m.work) m.load -= k.need; m.work += dt; if (m.work >= k.time) { m.work = 0; m.out++; } }
      m.idle += ((m.why === 'empty' ? 1 : 0) - m.idle) * Math.min(1, dt / 3); // share of the last seconds without input
      m.held = clamp(m.held + (m.why === 'empty' ? dt : -dt * 1.5) * 0.9, 0, 1);
    }
    while (S.made.length && S.made[0] < S.t - 8) S.made.shift();
    S.rate = S.made.length / Math.min(8, Math.max(3, S.t));
    S.ok = S.rate >= S.want - 0.01 ? S.ok + dt : 0;
    if (S.ok > 1.2) {
      S.ok = 0; S.order++; S.want *= P.grow; S.wait = 2; S.stars = Array.from({ length: 18 }, (_, i) => ({ x: 580, y: 340, vx: Math.cos(i * 2.4) * (60 + i * 7), vy: -130 - (i * 37) % 90, t: 0 }));
      if (S.want > 1.4) { const { stars } = S; Object.assign(S, start(), { stars }); return; } // more than six drills can feed
    }
    for (const p of S.stars) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; }
    S.stars = S.stars.filter((p) => p.t < 1.4); if (S.hand) { S.hand.t += dt; if (S.hand.t > 0.9) S.hand = null; }
    if (I.auto) { S.wait -= dt; if (S.wait <= 0) { S.wait = 3; const k = slowest(S); if (k > 2) S.quick[k - 3] = 2; else if (!build(S, k) && S.t > 70) Object.assign(S, start()); } }
    else if (I.mouse.clicked) {
      let best = null, far = 32; KIND.forEach((k, i) => k.slots.forEach((x, j) => { const d = Math.hypot(x - I.mouse.x, (k.y - I.mouse.y) * 0.8); if (d < far) { far = d; best = [i, j]; } }));
      if (best && !build(S, ...best)) { S.list = S.list.filter((m) => m.kind !== best[0] || m.slot !== best[1]); }
      if (!best) BELT.forEach((b, i) => { if (Math.abs(I.mouse.y - b.y) < 20) S.quick[i] = 3 - S.quick[i]; });
    }
  }

  // ---------------------------------------------------------------- the picture
  const round = (ctx, x, y, w, h, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  function item(ctx, kind, x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = 'rgba(40,30,60,.28)'; ctx.beginPath(); ctx.ellipse(1, 4.5, 7, 3.5, 0, 0, TAU); ctx.fill();
    if (kind === 0) { ctx.fillStyle = '#8a5a44'; ctx.beginPath(); ctx.moveTo(-7, 2); ctx.lineTo(-4, -6); ctx.lineTo(3, -7); ctx.lineTo(7, -1); ctx.lineTo(4, 5); ctx.lineTo(-4, 5); ctx.fill(); ctx.fillStyle = '#c98a63'; ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(3, -7); ctx.lineTo(1, -2); ctx.lineTo(-4, -1); ctx.fill(); }
    if (kind === 1) { round(ctx, -7, -5, 14, 10, 2, '#a9b7cb'); round(ctx, -7, -6, 14, 7, 2, '#e6eef8'); }
    if (kind === 2) { ctx.fillStyle = '#e8a91f'; for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillRect(-2.2, -8.4, 4.4, 16.8); ctx.restore(); } U.circle(ctx, 0, 0, 6, '#ffd24d'); U.circle(ctx, 0, 0, 2.4, '#9b6a10'); }
    ctx.restore();
  }
  let floor;
  function ground(ctx) {
    if (!floor) {
      floor = document.createElement('canvas'); floor.width = W * 2; floor.height = H * 2; const g = floor.getContext('2d'); g.scale(2, 2); g.fillStyle = '#bfe3cf'; g.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 20) for (let x = 0; x < W; x += 20) { U.circle(g, x + 10.6, y + 11.4, 5.6, 'rgba(60,110,95,.22)'); U.circle(g, x + 10, y + 10, 5.2, '#cdecdb'); }
      for (const b of BELT) { const l = Math.min(b.a, b.b) - 12, w = span(b) + 24; round(g, l + 3, b.y - 10, w, 26, 9, 'rgba(50,80,80,.25)'); round(g, l, b.y - 14, w, 27, 9, '#6a6485'); round(g, l + 3, b.y - 10, w - 6, 19, 6, '#463f5e'); }
    }
    ctx.drawImage(floor, 0, 0, W, H);
  }
  function device(ctx, m, t, tell, bad) {
    const k = KIND[m.kind], s = k.size, p = m.pop, pop = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.25 - (1 - p) * 0.8 : 1, busy = !m.why, u = m.work / k.time, y = k.y;
    ctx.save(); ctx.translate(m.x, y + s / 2); ctx.scale(pop, pop * (busy ? 1 + Math.sin(t * 16 + m.x) * 0.015 : 1)); ctx.translate(0, -s / 2);
    // arms to the belts
    ctx.strokeStyle = '#6a6485'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); if (k.from >= 0) { ctx.moveTo(-7, 0); ctx.lineTo(-7, BELT[k.from].y - y + 10); } ctx.moveTo(7, 0); ctx.lineTo(7, BELT[k.to].y - y - 10); ctx.stroke(); ctx.lineCap = 'butt';
    round(ctx, -s / 2 + 3, -s / 2 + 6, s, s, 9, 'rgba(40,60,70,.28)'); round(ctx, -s / 2, -s / 2 + 3, s, s, 9, busy ? k.dark : '#8c8a99'); round(ctx, -s / 2, -s / 2 - 3, s, s, 9, busy ? k.body : '#b9b7c2'); round(ctx, -s / 2 + 4, -s / 2, s - 8, 5, 3, 'rgba(255,255,255,.35)');
    if (m.kind === 0) { ctx.save(); ctx.translate(0, 0); ctx.rotate(u * TAU); U.circle(ctx, 0, 0, 12, INK); ctx.fillStyle = '#e9e4f5'; for (let i = 0; i < 3; i++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(11, -4); ctx.lineTo(11, 4); ctx.fill(); } ctx.restore(); }
    if (m.kind === 1) { round(ctx, -14, -6, 28, 20, 6, INK); if (busy) { const f = Math.sin(t * 14 + m.x) * 2; U.circle(ctx, 0, 6, 9 + f * 0.4, '#ff8a2b'); U.circle(ctx, f * 0.6, 8, 5, '#ffe27a'); } round(ctx, 8, -s / 2 - 12, 9, 14, 3, '#7d4040'); if (busy) for (let i = 0; i < 2; i++) { const q = (t * 0.7 + i / 2 + m.slot * 0.3) % 1; ctx.globalAlpha = 0.6 * (1 - q); U.circle(ctx, 13 + q * 6, -s / 2 - 14 - q * 13, 3 + q * 5, '#fff'); ctx.globalAlpha = 1; } }
    if (m.kind === 2) { const d = busy ? Math.abs(Math.sin(u * Math.PI * 2)) * 9 : 0; round(ctx, -15, 8, 30, 8, 3, INK); if (m.load || m.work) item(ctx, 1, 0, 5, 0.9); ctx.fillStyle = '#dfe8f7'; ctx.fillRect(-3, -16, 6, 9 + d); round(ctx, -13, -9 + d, 26, 8, 3, '#dfe8f7'); }
    if (bad) { ctx.strokeStyle = WARM; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -t * 18; ctx.beginPath(); ctx.roundRect(-s / 2 - 5, -s / 2 - 8, s + 10, s + 16, 12); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
    if (!tell || !m.why || (m.why === 'empty' && m.held < 0.25)) return;
    // The bubble shows the missing item with a slash, or a belt with no room.
    const bx = m.x + s * 0.33, by = y - s / 2 - 4 + Math.sin(t * 5 + m.x) * 1.5; U.circle(ctx, bx + 1, by + 2, 15, 'rgba(40,30,60,.3)'); U.circle(ctx, bx, by, 15, '#fffdf6'); ctx.lineWidth = 2.5; U.circle(ctx, bx, by, 15, null, WARM);
    if (m.why === 'empty') { item(ctx, m.kind - 1, bx, by, 1.05); ctx.strokeStyle = WARM; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx - 9, by + 9); ctx.lineTo(bx + 9, by - 9); ctx.stroke(); } else { ctx.fillStyle = WARM; for (const o of [-6, 0, 6]) ctx.fillRect(bx + o - 2, by - 6, 4, 12); }
  }

  define('automation-games', {
    h: H,
    hint: 'Ore becomes plates, plates become gears. Tap an empty spot to build there, tap a machine to take it away. Look for the red bubble: it shows what that machine is missing. Tap a belt to make it twice as fast. Every order asks for more than the last.',
    tip: 'Tap an empty spot to build',
    params: [
      { k: 'why', label: 'Machines say why they stop', type: 'bool', v: true },
      { k: 'belt', label: 'Belt carries', min: 1, max: 8, step: 0.5, v: 4, unit: ' items/s' },
      { k: 'grow', label: 'Next order grows', min: 1.2, max: 2.5, step: 0.1, v: 1.6, unit: 'x' },
    ],
    init: start, update,
    draw(ctx, S, P, w, h, I) {
      ground(ctx); const t = S.t, slow = slowest(S);
      BELT.forEach((b, i) => { const q = S.quick[i], jam = P.why && slow === i + 3 && S.rate < S.want; if (q > 1) round(ctx, Math.min(b.a, b.b) - 9, b.y - 10, span(b) + 18, 19, 6, '#8a4560'); if (jam) { ctx.strokeStyle = WARM; ctx.lineWidth = 3; ctx.setLineDash([8, 5]); ctx.beginPath(); ctx.roundRect(Math.min(b.a, b.b) - 14, b.y - 16, span(b) + 28, 32, 11); ctx.stroke(); ctx.setLineDash([]); } ctx.fillStyle = q > 1 ? '#e8879a' : '#6b6389'; const l = span(b), off = (t * P.belt * GAP * q) % 24; for (let s = off; s < l; s += 24) { const x = place(b, s); ctx.beginPath(); ctx.moveTo(x - 3 * b.dir, b.y - 6); ctx.lineTo(x + 3 * b.dir, b.y); ctx.lineTo(x - 3 * b.dir, b.y + 6); ctx.lineTo(x, b.y + 6); ctx.lineTo(x + 6 * b.dir, b.y); ctx.lineTo(x, b.y - 6); ctx.fill(); } });
      KIND.forEach((k, i) => k.slots.forEach((x, j) => { if (has(S, i, j)) return; const s = k.size - 6, over = !I.auto && I.mouse.inside && Math.hypot(I.mouse.x - x, I.mouse.y - k.y) < 28; ctx.strokeStyle = over ? k.dark : 'rgba(60,90,90,.45)'; ctx.lineWidth = 2; ctx.fillStyle = over ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.3)'; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.roundRect(x - s / 2, k.y - s / 2, s, s, 8); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = over ? k.dark : 'rgba(60,90,90,.55)'; ctx.fillRect(x - 7, k.y - 1.5, 14, 3); ctx.fillRect(x - 1.5, k.y - 7, 3, 14); }));
      S.belts.forEach((list, b) => { for (const v of list) item(ctx, v.kind, place(BELT[b], v.s), BELT[b].y - 2, 0.6 + 0.4 * v.u); });
      const stopped = S.rate < S.want;
      for (const m of S.list) device(ctx, m, t, P.why, P.why && stopped && m.kind === slow && !m.why);
      // the crate
      const bump = S.full * 3; round(ctx, 548, 322 + 6, 76, 62, 8, 'rgba(40,60,70,.3)'); round(ctx, 545, 318 - bump, 76, 62, 8, '#a86c3c'); round(ctx, 551, 324 - bump, 64, 50, 4, '#5f3b28'); for (let i = 0; i < Math.min(9, S.gears); i++) item(ctx, 2, 563 + (i % 3) * 20, 362 - Math.floor(i / 3) * 14 - bump, 1.25); round(ctx, 545, 364 - bump, 76, 16, 5, '#c98a51');
      for (const p of S.stars) { ctx.globalAlpha = 1 - p.t / 1.4; item(ctx, 2, p.x, p.y, 1); ctx.globalAlpha = 1; }
      // the order
      round(ctx, 341, 17, 284, 72, 12, 'rgba(50,80,80,.28)'); round(ctx, 338, 13, 284, 72, 12, '#fffdf6'); item(ctx, 2, 366, 50, 2.1);
      U.text(ctx, `Order ${S.order}`, 394, 36, '#6d6585', 13); U.text(ctx, `${S.rate.toFixed(1)} of ${S.want.toFixed(1)}${U.phone ? '/s' : ' a second'}`, 610, 36, stopped ? WARM : GOOD, 14, 'right');
      round(ctx, 394, 50, 214, 18, 9, '#dcd6ea'); const f = clamp(S.rate / S.want, 0, 1); if (f > 0.02) round(ctx, 394, 50, Math.max(18, 214 * f), 18, 9, stopped ? '#f0a03c' : '#36b889');
      if (S.hand) { const v = S.hand.t / 0.9; ctx.globalAlpha = 1 - v; ctx.lineWidth = 4; U.circle(ctx, S.hand.x, S.hand.y, 26 + v * 22, null, '#fff'); ctx.globalAlpha = 1; }
    },
  });
})();
