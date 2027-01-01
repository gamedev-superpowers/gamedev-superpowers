// Four friends at home, and one van that leaves when its four seats are full. The van is the lobby, a cable is a connection.
// One friend opens the invite with the game closed and another loses the signal: a weak lobby gives their seats to strangers.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W;
  const H = 360, SIZE = 2;
  const BOOT = 3, AWAY = 3, PATIENCE = 7.5; // seconds: to start the game, without a signal, and until a seat nobody came for is given away
  const ROOM = (k) => 85 + k * 156.5, SEAT = (k) => 190 + k * 74, ROAD = 326, SHELF = 117;
  const PEOPLE = [
    { name: 'Ana', color: C.yellow, wall: '#f29a76', roof: '#a8434f' }, { name: 'Bo', color: C.info, wall: '#f6cf7a', roof: '#c4703c' },
    { name: 'Cy', color: '#ff9fb8', wall: '#9ccfb0', roof: '#3f7f78' }, { name: 'Dot', color: '#b79cf2', wall: '#a9b8ea', roof: '#5a5aa0' },
  ];
  const ease = (x) => { const t = U.clamp(x, 0, 1); return t * t * (3 - 2 * t); };

  const sheet = (w, h, paint) => { let cv; return () => { if (!cv) { cv = document.createElement('canvas'); cv.width = w * SIZE; cv.height = h * SIZE; const g = cv.getContext('2d'); g.scale(SIZE, SIZE); paint(g); } return cv; }; };
  const fill = (g, c, draw) => { g.fillStyle = c; g.beginPath(); draw(); g.fill(); };
  const town = sheet(W, H, (g) => {
    const r = U.rng(3), sky = g.createLinearGradient(0, 0, 0, 220); sky.addColorStop(0, '#6d5aa6'); sky.addColorStop(0.55, '#e88f8f'); sky.addColorStop(1, '#ffd39a'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (const [x, y, s] of [[40, 20, 1], [240, 12, 0.8], [402, 22, 1], [600, 14, 0.9]]) for (const [dx, dy, q] of [[0, 0, 13], [15, -5, 16], [32, 0, 12]]) fill(g, '#f3b9b0', () => g.arc(x + dx * s, y + dy * s, q * s, 0, 7));
    const hill = (c, base, amp, k) => fill(g, c, () => { g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, base + Math.sin(x * k + base) * amp); g.lineTo(W, H); });
    hill('#c9789a', 122, 12, 0.012); hill('#6f9a6a', 156, 5, 0.018);
    for (let k = 0; k < 50; k++) { const x = r() * W, y = 176 + r() * 110; g.strokeStyle = '#5b8659'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y - 5); g.lineTo(x, y); g.lineTo(x + 3, y - 6); g.stroke(); }
    PEOPLE.forEach((p, k) => {
      const x = ROOM(k); fill(g, '#00000030', () => g.ellipse(x, 158, 74, 7, 0, 0, 7));
      fill(g, '#7d4a44', () => g.rect(x + 34, 8, 14, 30)); fill(g, p.wall, () => g.roundRect(x - 62, 42, 124, 116, 4)); fill(g, '#ffffff30', () => g.rect(x - 62, 42, 9, 116)); fill(g, '#00000018', () => g.rect(x + 50, 42, 12, 116));
      fill(g, p.roof, () => { g.moveTo(x - 74, 48); g.lineTo(x - 48, 14); g.lineTo(x + 48, 14); g.lineTo(x + 74, 48); }); fill(g, '#ffffff22', () => { g.moveTo(x - 62, 32); g.lineTo(x - 55, 23); g.lineTo(x + 55, 23); g.lineTo(x + 62, 32); });
      fill(g, '#fff1d8', () => g.roundRect(x - 52, 54, 104, 74, 8)); fill(g, '#3b2c4d', () => g.roundRect(x - 47, 59, 94, 64, 5)); fill(g, '#6a4a5c', () => g.rect(x - 47, SHELF, 94, 6));
    });
    fill(g, '#4f5268', () => g.rect(0, 296, W, 50)); fill(g, '#8fa37b', () => g.rect(0, 291, W, 5)); fill(g, '#5b8659', () => g.rect(0, 346, W, 14)); for (let x = 12; x < W; x += 62) fill(g, '#f6e3b0', () => g.rect(x, 333, 32, 3.5));
    fill(g, '#7d4a44', () => g.rect(62, 250, 8, 52)); fill(g, '#8a5a3e', () => g.roundRect(12, 192, 108, 66, 8)); fill(g, '#f9e5bf', () => g.roundRect(17, 197, 98, 56, 5));
  });
  const van = sheet(430, 130, (g) => { // its left end stands at x 130 and its roof at y 200
    fill(g, '#00000040', () => g.ellipse(205, 126, 196, 6, 0, 0, 7));
    const paint = g.createLinearGradient(0, 8, 0, 112); paint.addColorStop(0, '#fff3dc'); paint.addColorStop(0.62, '#fbe3bd'); paint.addColorStop(0.621, '#ee6a50'); paint.addColorStop(1, '#c44a3f');
    fill(g, paint, () => { g.moveTo(20, 8); g.lineTo(330, 8); g.quadraticCurveTo(352, 8, 364, 32); g.lineTo(380, 62); g.quadraticCurveTo(406, 66, 408, 88); g.lineTo(408, 104); g.quadraticCurveTo(408, 112, 400, 112); g.lineTo(14, 112); g.quadraticCurveTo(6, 112, 6, 104); g.lineTo(6, 22); g.quadraticCurveTo(6, 8, 20, 8); });
    fill(g, '#a9dcec', () => { g.moveTo(326, 20); g.quadraticCurveTo(345, 20, 353, 36); g.lineTo(367, 64); g.lineTo(326, 64); }); fill(g, '#ffffff80', () => { g.moveTo(336, 20); g.lineTo(344, 24); g.lineTo(334, 64); g.lineTo(328, 64); });
    fill(g, '#ffe28a', () => g.ellipse(402, 86, 6, 9, 0, 0, 7)); fill(g, '#d7dce0', () => g.roundRect(0, 104, 414, 8, 4)); g.strokeStyle = '#00000025'; g.lineWidth = 2; g.beginPath(); g.moveTo(318, 18); g.lineTo(318, 104); g.stroke();
    for (let k = 0; k < 4; k++) { const x = SEAT(k) - 130; fill(g, '#b9543f', () => g.roundRect(x - 34, 18, 68, 53, 9)); fill(g, '#39304f', () => g.roundRect(x - 30, 22, 60, 45, 6)); fill(g, '#51466e', () => g.roundRect(x - 17, 40, 34, 30, 8)); }
  });

  const fresh = () => ({
    t: 0, left: 0, closed: 0, host: 0, drive: 0, done: false, planes: [1, 2, 3].map((to) => ({ to, at: 0.35 + to * 0.12 })),
    who: PEOPLE.map((_, k) => ({ game: k === 2 ? 'off' : 'menu', boot: 0, pending: false, asked: false, answer: [0, 2.3, 1.5, 1.35][k], link: true, back: 0, lost: false, hop: 0 })),
    seats: [0, null, null, null].map((who) => ({ who, hop: 0, ready: 0, away: 0, stranger: false })), dropped: false,
  });

  // A friend asks for a seat at a safe point: the game runs, the profile is loaded, and there is a signal.
  function join(S, k) {
    const f = S.who[k]; f.pending = false;
    const free = (s) => s.who === null && !s.stranger, seat = free(S.seats[k]) ? S.seats[k] : S.seats.find(free);
    if (!seat || S.closed || S.left) { f.lost = true; return; }
    Object.assign(seat, { who: k, hop: 0, ready: 0, away: 0 });
  }
  function cut(S, k) { const f = S.who[k]; if (f.link && f.game !== 'off' && !S.left && !S.closed) { f.link = false; f.back = AWAY; S.shake = k; } }

  define('lobbies-and-invites', {
    h: H,
    tip: 'Tap a house to cut its connection',
    fidelity: 'model', modelNote: 'The steps and their order are real, the times are shortened: a game takes longer to start, and a seat is usually held longer. Here every lost connection comes back after 3 seconds.',
    hint: 'Cy opens the invite with the game closed, and Dot loses the signal. Switch off "Keep the invite", or hold the seat for less than 3 seconds, and see who stays at home. Tap a house to cut its cable yourself.',
    params: [
      { k: 'keep', label: 'Keep the invite while the game starts', type: 'bool', v: true },
      { k: 'hold', label: 'Hold a lost seat for', min: 0, max: 6, step: 0.5, v: 4, unit: ' s' },
      { k: 'drop', label: 'Who loses the signal', type: 'select', options: ['Dot', 'Ana, the host', 'Nobody'], v: 'Dot' },
      { k: 'pass', label: 'Pass on the host role', type: 'bool', v: true },
    ],
    init: () => ({ ...fresh(), clock: 0, bits: [], shake: -1 }),
    update(S, dt, P, I) {
      S.clock += dt; S.t += dt;
      U.fx.step(S.bits, dt);
      if (I.mouse.clicked) PEOPLE.forEach((_, k) => { if (Math.abs(I.mouse.x - ROOM(k)) < 76 && I.mouse.y < 190) { cut(S, k); S.dropped = true; } });
      if (!S.dropped && S.t > 3.6) { S.dropped = true; if (P.drop !== 'Nobody') cut(S, P.drop === 'Dot' ? 3 : 0); }

      S.who.forEach((f, k) => {
        if (!f.link && (f.back -= dt) <= 0) f.link = true;
        if (f.game === 'boot' && (f.boot += dt) >= BOOT) f.game = 'menu';
        if (!f.asked && k && S.t > f.answer) { // they press Accept
          f.asked = true;
          if (f.game === 'off') { f.game = 'boot'; f.pending = P.keep; f.dropped = !P.keep; } else f.pending = true;
        }
        if (f.game === 'menu' && f.link && f.pending) join(S, k);
        if (f.game === 'menu' && f.dropped) f.lost = true;
      });
      for (const s of S.seats) {
        s.hop = Math.min(1, s.hop + dt * 2.6);
        if (s.who === null) { if (!S.closed && !S.left && !s.stranger && (s.freed || S.t > PATIENCE) && (s.wait = (s.wait || 0) + dt) > 0.7) Object.assign(s, { stranger: true, hop: 0, ready: 0.5 }); continue; }
        const f = S.who[s.who];
        if (f.link) { s.away = 0; s.ready += dt; continue; }
        if (S.left) continue;
        s.ready = 0;
        if (s.who === S.host) { // the host is gone: the role moves to the next friend with a signal, or the room closes
          const next = P.pass && S.seats.find((o) => o.who !== null && S.who[o.who].link);
          if (next) S.host = next.who; else if (!S.closed) { S.closed = 0.001; U.fx.add(S.bits, 320, 260, 40, { speed: 260, color: '#fff3dc', r: 6, life: 0.8, g: 60 }); }
        }
        if ((s.away += dt) >= P.hold) { f.lost = true; Object.assign(s, { who: null, away: 0, freed: true, wait: 0 }); }
      }
      if (S.closed) { S.closed += dt; for (const s of S.seats) if (s.who !== null) { S.who[s.who].lost = true; s.who = null; } if (S.closed > 3.4) Object.assign(S, fresh()); return; }
      if (!S.left && S.seats.every((s) => s.stranger || (s.who !== null && s.ready > 0.6))) { S.left = 0.001; if (S.seats.every((s) => !s.stranger)) for (let k = 0; k < 4; k++) U.fx.add(S.bits, SEAT(k), 205, 14, { speed: 240, color: PEOPLE[k].color, r: 3.5, life: 1.3, g: 240 }); }
      if (S.left) { S.left += dt; S.drive = Math.max(0, S.left - 1.1) ** 2.2 * 190; if (S.left > 3.1) Object.assign(S, fresh()); }
    },
    draw(ctx, S, P) {
      ctx.drawImage(town(), 0, 0, W, H);
      const t = S.clock, seatOf = (k) => S.seats.findIndex((s) => s.who === k);

      // the friends at home, each in front of a screen that shows what their game does
      PEOPLE.forEach((p, k) => {
        const f = S.who[k], x = ROOM(k), on = f.game !== 'off', seat = seatOf(k), sx = x + 24, sy = 90;
        ctx.save(); ctx.beginPath(); ctx.roundRect(x - 47, 59, 94, 64, 5); ctx.clip();
        if (on) { const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, 62); g.addColorStop(0, (f.link ? p.color : '#ff6a6a') + '88'); g.addColorStop(1, p.color + '00'); ctx.fillStyle = g; ctx.fillRect(x - 47, 59, 94, 64); }
        U.hero(ctx, x - 20, SHELF + 2 - (seat >= 0 && f.link ? Math.abs(Math.sin(t * 5 + k)) * 2.5 : 0), { h: 48, color: p.color, face: 1 });
        ctx.fillStyle = '#191426'; ctx.beginPath(); ctx.roundRect(sx - 20, sy - 17, 40, 30, 4); ctx.fill(); ctx.fillRect(sx - 3, sy + 12, 6, 14); ctx.fillRect(sx - 11, SHELF - 3, 22, 4);
        ctx.fillStyle = !on ? '#2c2540' : !f.link ? '#5b2634' : f.game === 'boot' ? '#f3ead8' : seat >= 0 ? '#ee6a50' : '#3d6aa8'; ctx.beginPath(); ctx.roundRect(sx - 17, sy - 14, 34, 24, 2); ctx.fill();
        ctx.lineWidth = 3; ctx.lineCap = 'round';
        if (on && !f.link) { ctx.strokeStyle = '#ff9a9a'; ctx.beginPath(); ctx.moveTo(sx - 6, sy - 8); ctx.lineTo(sx + 6, sy + 4); ctx.moveTo(sx + 6, sy - 8); ctx.lineTo(sx - 6, sy + 4); ctx.stroke(); }
        else if (f.game === 'boot') { // three logos, and then the loading bar
          const n = Math.floor((f.boot / BOOT) * 4), c = ['#e8604c', '#3fa08f', '#8a6fd0'][n];
          if (n === 0) U.circle(ctx, sx, sy - 2, 7, c); else if (n === 1) { ctx.fillStyle = c; ctx.fillRect(sx - 6, sy - 8, 12, 12); } else if (n === 2) fill(ctx, c, () => { ctx.moveTo(sx, sy - 10); ctx.lineTo(sx + 8, sy + 5); ctx.lineTo(sx - 8, sy + 5); });
          else { ctx.fillStyle = '#b9ab90'; ctx.fillRect(sx - 12, sy - 4, 24, 5); ctx.fillStyle = '#3fa08f'; ctx.fillRect(sx - 12, sy - 4, 24 * ((f.boot / BOOT) * 4 - 3), 5); }
        } else if (on && seat >= 0) { ctx.fillStyle = '#fff3dc'; ctx.beginPath(); ctx.roundRect(sx - 11, sy - 8, 22, 10, 3); ctx.fill(); U.circle(ctx, sx - 6, sy + 3, 3, '#2b2036'); U.circle(ctx, sx + 6, sy + 3, 3, '#2b2036'); }
        else if (on) for (let i = 0; i < 3; i++) { ctx.fillStyle = i ? '#ffffff55' : '#ffffffd0'; ctx.fillRect(sx - 10, sy - 9 + i * 6, 20, 3.5); }
        ctx.restore();
        if (f.pending && f.game === 'boot') envelope(ctx, x + 40, 62 + Math.sin(t * 5) * 2, 1); // the invite waits with them
        const [word, tone] = f.game === 'off' ? ['game closed', C.mute] : !f.link ? ['no signal', C.bad] : f.lost ? ['left out', C.bad] : f.game === 'boot' ? ['starting', C.yellow] : seat >= 0 ? ['in the lobby', C.good] : ['in the menu', C.ink];
        U.tag(ctx, x, 146, U.phone ? p.name : `${p.name}: ${word}`, tone);
      });

      // the van, with a cable to every friend inside
      const dx = S.drive, gone = S.closed ? ease(S.closed * 2.5) : 0, bump = S.left > 1.1 ? Math.sin(S.left * 24) * 1.5 : Math.sin(t * 9) * 0.5;
      const cable = (k, i) => {
        const f = S.who[k], x0 = ROOM(k), x1 = SEAT(i), y0 = 158, y1 = 205, c = (u) => { const v = 1 - u, my = 205 + (f.link ? 0 : 12); return [v * v * v * x0 + 3 * v * v * u * x0 + 3 * v * u * u * x1 + u * u * u * x1, v * v * v * y0 + 3 * v * v * u * my + 3 * v * u * u * 160 + u * u * u * y1]; };
        ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.strokeStyle = f.link ? PEOPLE[k].color : '#ffffff70';
        const run = (a, b) => { ctx.beginPath(); for (let n = 0; n <= 12; n++) ctx.lineTo(...c(a + ((b - a) * n) / 12)); ctx.stroke(); };
        if (f.link) { run(0, 1); U.circle(ctx, ...c((t * 0.9 + k * 0.3) % 1), 3.5, '#fff'); }
        else { run(0, 0.14); run(0.42, 1); const q = c(0.28); ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(q[0] - 7, q[1] - 7); ctx.lineTo(q[0] + 7, q[1] + 7); ctx.moveTo(q[0] + 7, q[1] - 7); ctx.lineTo(q[0] - 7, q[1] + 7); ctx.stroke(); }
      };
      if (!S.left) S.seats.forEach((s, i) => { if (s.who !== null) cable(s.who, i); });
      if (gone < 1 && dx < 560) {
        ctx.save(); ctx.globalAlpha = 1 - gone; ctx.translate(dx, bump);
        ctx.drawImage(van(), 130, 200, 430, 130);
        for (const x of [204, 462]) { U.circle(ctx, x, ROAD - 14 - bump, 19, '#2b2638'); U.circle(ctx, x, ROAD - 14 - bump, 10, '#e9e2d2'); ctx.strokeStyle = '#8d8798'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 3; k++) { const a = dx / 19 + (k * Math.PI) / 3; ctx.moveTo(x - Math.cos(a) * 9, ROAD - 14 - bump - Math.sin(a) * 9); ctx.lineTo(x + Math.cos(a) * 9, ROAD - 14 - bump + Math.sin(a) * 9); } ctx.stroke(); }
        S.seats.forEach((s, i) => {
          const x = SEAT(i), full = s.stranger || s.who !== null;
          if (full) {
            const f = s.who === null ? null : S.who[s.who], up = (1 - ease(s.hop)) * 56;
            ctx.save(); ctx.beginPath(); ctx.roundRect(x - 30, 222, 60, 45, 6); ctx.clip(); ctx.globalAlpha *= f && !f.link && !S.left ? 0.3 : 1;
            U.hero(ctx, x, (f ? 290 : 284) + up, f ? { h: 66, color: PEOPLE[s.who].color, face: 1 } : { h: 58, color: '#8e8a99', face: 1, kind: 'brute' }); ctx.restore();
            if (f && s.who === S.host && !S.left) crown(ctx, x, 213);
          } else U.text(ctx, '?', x, 252, '#ffffff60', 22, 'center');
          if (s.away > 0 && !S.left) { // how long the seat is still theirs
            ctx.lineWidth = 6; ctx.strokeStyle = '#1d1726'; ctx.beginPath(); ctx.arc(x, 244, 15, 0, 7); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = C.yellow; ctx.beginPath(); ctx.arc(x, 244, 15, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - s.away / Math.max(P.hold, 0.01))); ctx.stroke();
          }
          U.circle(ctx, x, 284, 6, '#00000040'); U.circle(ctx, x, 284, 4.5, full && s.ready > 0.4 ? '#8df0ae' : '#7d2f2c'); // the ready light
        });
        ctx.restore();
      }
      if (S.closed > 0.4) U.tag(ctx, 320, 262, 'The host left, the room closed', C.bad);

      for (const p of S.planes) { const u = (S.t - p.at) / 0.9; if (u <= 0 || u >= 1) continue; const e = ease(u), x = U.lerp(ROOM(0), ROOM(p.to), e); envelope(ctx, x, U.lerp(70, 78, e) - Math.sin(Math.PI * e) * (46 + p.to * 6), 1.2); }
      for (const b of S.bits) { ctx.globalAlpha = U.clamp(b.life * 2, 0, 1); U.circle(ctx, b.x, b.y, b.r, b.color); } ctx.globalAlpha = 1;

      const n = S.closed ? 0 : S.seats.filter((s) => s.who !== null).length, late = S.left || S.closed;
      U.text(ctx, `${n} of 4`, 66, 225, late ? (n === 4 ? '#23785a' : '#b8323c') : '#4b3348', 23, 'center'); U.text(ctx, 'friends', 66, 244, '#6f5263', 13, 'center');
    },
  });

  function envelope(ctx, x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#8a5a3e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(-11, -8, 22, 15, 2); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(0, 1); ctx.lineTo(10, -7); ctx.stroke(); U.circle(ctx, 0, 1, 3, '#e8604c'); ctx.restore(); }
  function crown(ctx, x, y) { ctx.fillStyle = '#ffce4a'; ctx.strokeStyle = '#8a5a1e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 11, y + 4); ctx.lineTo(x - 13, y - 9); ctx.lineTo(x - 5, y - 3); ctx.lineTo(x, y - 12); ctx.lineTo(x + 5, y - 3); ctx.lineTo(x + 13, y - 9); ctx.lineTo(x + 11, y + 4); ctx.closePath(); ctx.fill(); ctx.stroke(); }
})();
