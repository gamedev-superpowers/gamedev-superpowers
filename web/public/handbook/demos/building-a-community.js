// Two winter camps with the same visitors and the same host. One only says "come and hang out". In the other a snow
// sculpture is started every Monday and judged every Friday, so people have a reason to stay.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 352, UP = 46, HALF = W / 2, TAU = Math.PI * 2;
  const DAY = 0.85, GROUND = 268, FULL = 13; // seconds a day, height of the snow line, people a camp has room for
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const COATS = ['#e85d5d', '#f2a541', '#4aa8a0', '#8a6fd1', '#e583a8', '#5b8fd6', '#9bbf5a'];
  // what is built: [x, y up, radius] of balls of snow, from the first to the last
  const SHAPES = [
    [[-14, 14, 17], [14, 14, 17], [0, 20, 21], [0, 50, 18], [0, 76, 13], [-19, 54, 7], [19, 54, 7]],
    [[-22, 12, 15], [0, 14, 17], [22, 12, 15], [-15, 34, 14], [12, 36, 16], [26, 58, 13], [20, 76, 6], [34, 76, 6], [-34, 30, 7]],
    [[-26, 12, 14], [26, 12, 14], [0, 12, 14], [-26, 36, 12], [26, 36, 12], [0, 34, 11], [-26, 57, 10], [26, 57, 10], [0, 54, 9], [0, 72, 8]],
  ];
  const guest = (n, x) => ({ n, x, home: 0, y: 4 + U.hash(n, 2) * 30, coat: COATS[n % COATS.length], hat: COATS[(n * 3 + 2) % COATS.length], patience: 1.1 + U.hash(n, 7) * 0.7, face: 1, state: 'come', ask: 0, throwAt: U.hash(n, 5) * 1.5 });

  function camp(plan, start) {
    const S = { plan, people: [], n: plan ? 40 : 0, gone: [], progress: 0, shape: 0, balls: [], sparks: [], next: 0.6, chat: 1, host: 150, judged: false };
    for (let i = 0; i < start; i++) { const p = guest(S.n++, 0); p.home = spot(S); p.x = p.home; p.state = 'stay'; p.patience = 1 + i * 0.5; S.people.push(p); }
    return S;
  }
  // the free place farthest from the others
  function spot(S) { let best = 60, far = -1; for (let x = 34; x < 300; x += 13) { if (Math.abs(x - 112) < 17 || Math.abs(x - 228) < 30) continue; const d = Math.min(200, ...S.people.filter((p) => p.state !== 'go').map((p) => Math.abs(p.home - x))); if (d > far) { far = d; best = x; } } return best; }

  function step(S, dt, day, P) {
    const week = Math.floor(day / 7), dow = day % 7, here = S.people.filter((p) => p.state === 'stay'), d = dt / DAY;
    const care = Math.min(1, P.hours / 5), on = S.plan && P.challenge && care > 0; // somebody has to set it and judge it
    if (week !== S.week) { S.week = week; S.shape = week % SHAPES.length; S.progress = 0; S.judged = false; }
    const building = on && dow < 4;
    if (building) S.progress = Math.min(1, S.progress + d * (0.1 + 0.035 * here.length));
    if (on && dow >= 4 && !S.judged) { S.judged = true; for (const p of here) { p.patience += 1.8 * care * S.progress; p.ask = 1.6; } for (let i = 0; i < 46; i++) { const a = U.hash(i, week) * TAU, v = 30 + U.hash(i, week, 3) * 70; S.sparks.push({ x: 228 + (i % 2 ? -36 : 36), y: 96 + (i % 2 ? 16 : 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: -(i % 2) * 0.35, c: COATS[i % 7] }); } }
    if ((S.next -= d) <= 0) { S.next = 7 / P.visitors; if (S.people.length < FULL + 3) { const p = guest(S.n++, -14); p.home = spot(S); S.people.push(p); } }
    // the host gives one person at a time an answer, the one closest to leaving
    if (P.hours > 0 && (S.chat -= d) <= 0) { S.chat = 7 / P.hours; const who = here.reduce((a, b) => (!a || b.patience < a.patience ? b : a), null); if (who) { who.patience += 1.1; who.ask = 1.2; S.goal = who.home - 22; } }
    S.host += U.clamp((S.goal ?? 150) - S.host, -90 * dt, 90 * dt);
    for (const p of S.people) {
      p.ask = Math.max(0, p.ask - dt);
      if (p.state === 'come') { p.x += Math.min(75 * dt, p.home - p.x); p.face = 1; if (p.home - p.x < 1) p.state = 'stay'; continue; }
      if (p.state === 'go') { p.x -= 58 * dt; p.face = -1; continue; }
      p.face = p.x < 180 ? 1 : -1;
      p.patience = Math.min(6, p.patience + d * (-1 + 0.035 * Math.min(8, here.length - 1) + (on ? 0.85 * care : 0)));
      if (building && (p.throwAt -= dt) < 0) { p.throwAt = 1 + U.hash(p.n, Math.floor(day * 9)) * 1.2; S.balls.push({ x: p.x, y: GROUND + p.y - 20, from: p.x, fy: GROUND + p.y - 20, a: 0 }); }
      if (p.patience <= 0 || (here.length > FULL && p === here[0])) { p.state = 'go'; S.gone.push(day); }
    }
    S.people = S.people.filter((p) => p.x > -24);
    S.gone = S.gone.filter((g) => day - g < 28);
    for (const b of S.balls) { b.a += dt * 1.7; const t = Math.min(1, b.a); b.x = U.lerp(b.from, 228, t); b.y = U.lerp(b.fy, GROUND - 20 - 40 * S.progress, t) - Math.sin(t * Math.PI) * 44; } S.balls = S.balls.filter((b) => b.a < 1);
    for (const s of S.sparks) { s.a += dt; if (s.a > 0) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 40 * dt; } } S.sparks = S.sparks.filter((s) => s.a < 1.3);
  }

  function backdrop() {
    const c = document.createElement('canvas'); c.width = W; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    const g = x.createLinearGradient(0, 20, 0, GROUND); g.addColorStop(0, '#182a56'); g.addColorStop(0.55, '#3c5f94'); g.addColorStop(1, '#a9a9cf'); x.fillStyle = g; x.fillRect(0, 0, HALF, H);
    for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + U.hash(i, 1) * 0.6})`; x.fillRect(U.hash(i, 2) * HALF, 30 + U.hash(i, 3) * 130, 1.3, 1.3); }
    x.fillStyle = '#7f92c4'; x.beginPath(); x.moveTo(0, 300); for (let i = 0; i <= 8; i++) x.lineTo(i * 42, i % 2 ? 128 + U.hash(i, 8) * 26 : 184); x.lineTo(HALF, 300); x.fill();
    x.fillStyle = '#dfe7f7'; for (let i = 1; i < 8; i += 2) { const px = i * 42, py = 128 + U.hash(i, 8) * 26; x.beginPath(); x.moveTo(px, py); x.lineTo(px - 14, py + 20); x.lineTo(px - 5, py + 15); x.lineTo(px + 2, py + 23); x.lineTo(px + 8, py + 15); x.lineTo(px + 14, py + 20); x.fill(); }
    const pine = (px, py, s, col) => { for (let k = 0; k < 3; k++) { const w = (22 - k * 5) * s, y = py - k * 17 * s; x.fillStyle = col; x.beginPath(); x.moveTo(px - w, y); x.lineTo(px, y - 32 * s); x.lineTo(px + w, y); x.fill(); x.fillStyle = '#eaf1fb'; x.beginPath(); x.moveTo(px - w * 0.5, y - 16 * s); x.lineTo(px, y - 32 * s); x.lineTo(px + w * 0.5, y - 16 * s); x.lineTo(px + w * 0.2, y - 12 * s); x.lineTo(px - w * 0.1, y - 17 * s); x.fill(); } };
    for (let i = 0; i < 13; i++) pine(i * 27, 238 + U.hash(i, 4) * 8, 0.8 + U.hash(i, 6) * 0.5, i % 2 ? '#274a67' : '#2f5874');
    x.fillStyle = '#cbd9f0'; x.beginPath(); x.moveTo(0, 246); x.quadraticCurveTo(90, 228, 180, 242); x.quadraticCurveTo(260, 252, 320, 238); x.lineTo(320, H); x.lineTo(0, H); x.fill();
    const s = x.createLinearGradient(0, 250, 0, H); s.addColorStop(0, '#e9f0fb'); s.addColorStop(1, '#b6c6e6'); x.fillStyle = s; x.beginPath(); x.moveTo(0, 262); x.quadraticCurveTo(160, 246, 320, 262); x.lineTo(320, H); x.lineTo(0, H); x.fill();
    x.fillStyle = '#d98a3d'; x.beginPath(); x.moveTo(8, 252); x.lineTo(42, 200); x.lineTo(76, 252); x.fill(); x.fillStyle = '#b96a31'; x.beginPath(); x.moveTo(42, 200); x.lineTo(76, 252); x.lineTo(56, 252); x.fill(); x.fillStyle = '#ffe2a0'; x.beginPath(); x.moveTo(30, 252); x.lineTo(42, 218); x.lineTo(50, 252); x.fill();
    return c;
  }

  function person(ctx, p, t) {
    const y = GROUND + p.y, walk = p.state !== 'stay', bob = walk ? Math.abs(Math.sin(t * 9 + p.n)) * 2.5 : p.ask > 0 ? Math.abs(Math.sin(t * 11 + p.n)) * 7 : Math.sin(t * 2 + p.n) * 0.7, sad = p.state === 'go' ? 2 : 0;
    ctx.save(); ctx.translate(p.x, y); ctx.fillStyle = '#5a6fa03d'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 3.2, 0, 0, TAU); ctx.fill(); ctx.scale(p.face, 1);
    const s = walk ? Math.sin(t * 9 + p.n) * 3 : 0; ctx.fillStyle = '#3a3550'; ctx.fillRect(-6 - s, -5, 5, 5); ctx.fillRect(1 + s, -5, 5, 5); ctx.translate(0, -bob);
    ctx.fillStyle = p.coat; ctx.beginPath(); ctx.roundRect(-9, -23, 18, 20, 8); ctx.fill(); ctx.fillStyle = '#ffffff30'; ctx.beginPath(); ctx.roundRect(-7, -21, 5, 15, 3); ctx.fill();
    ctx.translate(sad, sad * 1.5); U.circle(ctx, 0, -28, 8, '#f6d2b3'); ctx.fillStyle = p.hat; ctx.beginPath(); ctx.arc(0, -30, 8.3, Math.PI, 0); ctx.fill(); ctx.fillRect(-9, -31, 18, 3.5); U.circle(ctx, 0, -40, 3, '#fff');
    U.circle(ctx, 2, -26, 1.1, '#33263a'); U.circle(ctx, 6, -26, 1.1, '#33263a'); ctx.fillStyle = p.hat; ctx.fillRect(-7, -22, 14, 4); ctx.restore();
    if (p.state === 'go' || (p.state === 'stay' && p.patience < 0.9)) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(p.x - 13, y - 61, 26, 14, 7); ctx.fill(); for (let i = -1; i < 2; i++) U.circle(ctx, p.x + i * 6, y - 54, 1.9, '#6c7596'); }
    else if (p.ask > 0) heart(ctx, p.x, y - 54 - (1.6 - p.ask) * 6, 6);
  }
  function heart(ctx, x, y, r) { ctx.fillStyle = '#ff5f7c'; ctx.beginPath(); ctx.moveTo(x, y + r); ctx.bezierCurveTo(x - r * 2, y - r * 0.4, x - r * 0.8, y - r * 1.5, x, y - r * 0.4); ctx.bezierCurveTo(x + r * 0.8, y - r * 1.5, x + r * 2, y - r * 0.4, x, y + r); ctx.fill(); }

  function fire(ctx, x, y, size, t) {
    const g = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 50 + size * 75); g.addColorStop(0, `rgba(255,190,90,${0.25 + 0.4 * size})`); g.addColorStop(1, 'rgba(255,160,60,0)'); ctx.fillStyle = g; ctx.fillRect(x - 130, y - 130, 260, 180);
    ctx.strokeStyle = '#6a4334'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 13, y); ctx.lineTo(x + 11, y - 6); ctx.moveTo(x + 13, y); ctx.lineTo(x - 11, y - 6); ctx.stroke();
    for (const [c, k] of [['#f0603a', 1], ['#ffad3b', 0.7], ['#fff0a8', 0.38]]) { const h = (12 + size * 42) * k * (1 + 0.1 * Math.sin(t * 11 + k * 5)), w = (6 + size * 11) * k, s = Math.sin(t * 7 + k * 3) * 3 * k; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.bezierCurveTo(x - w * 1.8, y - 5, x - w, y - h * 0.55, x + s, y - h); ctx.bezierCurveTo(x + w, y - h * 0.55, x + w * 1.8, y - 5, x, y - 3); ctx.fill(); }
  }

  function sculpture(ctx, S, done) {
    const parts = SHAPES[S.shape], n = S.progress * parts.length, x = 228; if (S.progress <= 0) return;
    ctx.fillStyle = '#5a6fa03d'; ctx.beginPath(); ctx.ellipse(x, GROUND + 1, 46, 7, 0, 0, TAU); ctx.fill();
    parts.forEach(([a, b, r], i) => { const k = U.clamp(n - i, 0, 1); if (!k) return; const px = x + a, py = GROUND - b, R = r * (0.4 + 0.6 * k); U.circle(ctx, px, py, R + 0.6, '#a9bbdf'); U.circle(ctx, px - R * 0.08, py - R * 0.1, R * 0.92, '#dde8f8'); U.circle(ctx, px - R * 0.25, py - R * 0.3, R * 0.55, '#fbfdff'); });
    if (n >= parts.length - 0.01) { const [a, b, r] = S.shape === 0 ? parts[4] : S.shape === 1 ? parts[5] : parts[5], px = x + a, py = GROUND - b; if (S.shape < 2) { U.circle(ctx, px - 4, py - 2, 1.9, '#2d2b40'); U.circle(ctx, px + 4, py - 2, 1.9, '#2d2b40'); ctx.fillStyle = '#f08a3c'; ctx.beginPath(); ctx.moveTo(px - 1, py + 1); ctx.lineTo(px + r, py + 4); ctx.lineTo(px - 1, py + 5); ctx.fill(); } else { ctx.fillStyle = '#4b5b86'; ctx.beginPath(); ctx.arc(x, GROUND - 10, 8, Math.PI, 0); ctx.fillRect(x - 8, GROUND - 10, 16, 10); ctx.fill(); } }
    if (done) { const top = GROUND - Math.max(...parts.map(([, b, r]) => b + r)) * 1; ctx.fillStyle = '#7a4a38'; ctx.fillRect(x - 1, top - 26, 2.5, 28); ctx.fillStyle = '#ffce47'; ctx.beginPath(); ctx.moveTo(x + 1, top - 26); ctx.lineTo(x + 24, top - 19); ctx.lineTo(x + 1, top - 12); ctx.fill(); }
  }

  define('building-a-community', {
    h: H - UP,
    hint: 'The same people visit both camps, and the host has the same hours for each. Count who stays. Turn the weekly challenge off, or take the hours away from the host. Tap a camp to invite three more people.',
    tip: 'Tap a camp to invite people',
    fidelity: 'model',
    modelNote: 'A toy. Each visitor has a few days of patience that runs out, and company, an answer from the host or a challenge adds to it. The amounts are made up and were not measured on a real server.',
    params: [
      { k: 'challenge', label: 'Weekly challenge', type: 'bool', v: true },
      { k: 'hours', label: 'Hours of the host', min: 0, max: 12, step: 1, v: 5, unit: ' a week' },
      { k: 'visitors', label: 'Visitors', min: 2, max: 14, step: 1, v: 8, unit: ' a week' },
    ],
    init: () => ({ t: 0, day: 1.2, camps: [camp(false, 2), camp(true, 7)] }),
    update(S, dt, P, I) {
      S.t += dt; S.day += dt / DAY;
      if (I.mouse.clicked) { const c = S.camps[I.mouse.x < HALF ? 0 : 1]; for (let i = 0; i < 3 && c.people.length < FULL + 3; i++) { const p = guest(c.n++, -14 - i * 18); p.home = spot(c); c.people.push(p); } }
      for (const c of S.camps) step(c, dt, S.day, P);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); S.back ||= backdrop(); const { t, day } = S, dow = Math.floor(day % 7), counts = S.camps.map((c) => c.people.filter((p) => p.state === 'stay').length);
      const on = P.challenge && P.hours > 0;
      U.pair(ctx, H, S.camps.map((c, i) => ({ label: i ? (on ? 'Something to do' : 'Nothing to do today') : '“Come and hang out”', good: i ? on : false, verdict: `${counts[i]} here, ${c.gone.length} left this month` })), (ctx, w, top, bottom, i) => {
        const c = S.camps[i]; ctx.save(); ctx.translate(0, -UP); ctx.drawImage(S.back, 0, 0, HALF, H + UP);
        if (c.judged) for (const s of c.sparks) if (s.a > 0) { ctx.globalAlpha = U.clamp(1.3 - s.a, 0, 1); U.circle(ctx, s.x, s.y, 2.6, s.c); } ctx.globalAlpha = 1;
        sculpture(ctx, c, c.judged);
        // the board with the days of the week
        ctx.fillStyle = '#6a4334'; ctx.fillRect(139, 216, 4, 46); ctx.fillRect(177, 216, 4, 46); ctx.fillStyle = '#8a5a41'; ctx.beginPath(); ctx.roundRect(130, 196, 60, 34, 4); ctx.fill(); ctx.fillStyle = '#fff4d9'; ctx.beginPath(); ctx.roundRect(134, 200, 52, 26, 3); ctx.fill(); U.text(ctx, DAYS[dow], 160, 218, '#5a3a3a', 14, 'center');
        fire(ctx, 112, GROUND + 12, U.clamp(counts[i] / 12, 0.05, 1), t);
        const line = [...c.people].sort((a, b) => a.y - b.y); let told = false;
        for (const p of line) { if (!told && p.y > 14) { told = true; if (P.hours) U.hero(ctx, c.host, GROUND + 16, { h: 40, color: '#ff5a4e', face: (c.goal ?? 150) >= c.host ? 1 : -1, run: Math.abs((c.goal ?? 150) - c.host) > 2 ? t * 10 : undefined }); } person(ctx, p, t); }
        if (!told && P.hours) U.hero(ctx, c.host, GROUND + 16, { h: 40, color: '#ff5a4e', face: 1 });
        for (const b of c.balls) U.circle(ctx, b.x, b.y, 4, '#fff');
        ctx.fillStyle = '#ffffffc0'; for (let k = 0; k < 34; k++) { const y = UP + 28 + ((U.hash(k, 3) * 300 + t * (14 + U.hash(k, 4) * 16)) % (H - 56)), x = (U.hash(k, 5) * HALF + Math.sin(t * 0.7 + k) * 12 + HALF) % HALF; ctx.fillRect(x, y, 2, 2); }
        ctx.restore();
      });
    },
  });
})();
