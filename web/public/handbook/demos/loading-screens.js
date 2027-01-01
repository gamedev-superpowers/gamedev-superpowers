// Three cats wait for the same level on three televisions: a frozen picture, a bar that counts steps and a bar that
// counts measured time. Each cat, or the visitor, calls the halfway point, and the end of the load shows how far off it was.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 384, TAU = Math.PI * 2;
  const SETS = [
    { name: 'Frozen picture', short: 'Frozen', x: 112, shell: '#e4685c', dark: '#a83f3f', fur: '#3b3552', ear: '#57507a' },
    { name: 'Counts steps', short: 'Counts steps', x: 320, shell: '#edb243', dark: '#b07a22', fur: '#d9813b', ear: '#f1a765' },
    { name: 'Counts time', short: 'Counts time', x: 528, shell: '#3fa796', dark: '#25695f', fur: '#f0e6d6', ear: '#f5b9ae' },
  ];
  const SW = 164, SH = 116, TOP = 46, SHELF = 214, RULER = 160;
  // Seconds of each stage on the machine where the weights were measured.
  const STAGES = [3, 1.25, 0.75], SUM = 5, REST = 2.8;

  // The real load is never the measured one: each stage takes up to 15% more or less, and a fast disk shortens the reading.
  function load(S, P) {
    const r = S.random, whole = 0.9 + r() * 0.4;
    S.stages = STAGES.map((s, i) => s * whole * (0.85 + r() * 0.3) / (i ? 1 : P.disk));
    S.total = S.stages.reduce((a, b) => a + b, 0);
    S.now = 0; S.shown = [0, 0, 0]; S.still = [0, 0, 0]; S.calls = [null, null, null]; S.round = (S.round || 0) + 1;
  }
  function bars(S, P) {
    let t = S.now, steps = 0, time = 0;
    STAGES.forEach((weight, i) => { const f = clamp(t / S.stages[i], 0, 1); t -= S.stages[i]; steps += Math.floor(f + 1e-6) / 3; time += f * weight / SUM; });
    return [0, steps, P.weigh ? time : steps];
  }

  let room;
  function paintRoom() {
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2;
    const c = room.getContext('2d'); c.scale(2, 2);
    let g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, '#3a2c55'); g.addColorStop(1, '#7a4a69'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,220,190,.055)'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, SHELF);
    for (let y = 18; y < SHELF; y += 36) for (let x = 10 + (y % 72 ? 20 : 0); x < W; x += 40) { c.fillStyle = 'rgba(255,214,170,.10)'; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); }
    // sideboard
    g = c.createLinearGradient(0, SHELF, 0, SHELF + 62); g.addColorStop(0, '#9c5f3d'); g.addColorStop(1, '#6b3c2b'); c.fillStyle = g; c.fillRect(0, SHELF, W, 62);
    c.fillStyle = '#c8875a'; c.fillRect(0, SHELF, W, 6); c.fillStyle = 'rgba(40,14,20,.35)'; c.fillRect(0, SHELF + 6, W, 4);
    for (const x of [216, 424]) { c.fillStyle = 'rgba(40,14,20,.4)'; c.fillRect(x - 1, SHELF + 8, 2, 54); }
    // floor and rug
    g = c.createLinearGradient(0, SHELF + 62, 0, H); g.addColorStop(0, '#3d2338'); g.addColorStop(1, '#54304a'); c.fillStyle = g; c.fillRect(0, SHELF + 62, W, H);
    c.fillStyle = '#8d3f58'; c.beginPath(); c.ellipse(W / 2, 384, 340, 72, 0, 0, TAU); c.fill();
    c.strokeStyle = '#e2a06c'; c.lineWidth = 3; c.beginPath(); c.ellipse(W / 2, 384, 318, 62, 0, 0, TAU); c.stroke();
  }
  const round = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

  function television(ctx, S, P, set, i) {
    const x = set.x - SW / 2, done = S.now >= S.total, open = clamp((S.now - S.total) / 0.35, 0, 1);
    ctx.fillStyle = 'rgba(20,6,24,.35)'; ctx.beginPath(); ctx.ellipse(set.x, SHELF + 2, 88, 7, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = set.dark; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(set.x - 60, SHELF - 22); ctx.lineTo(set.x - 68, SHELF); ctx.moveTo(set.x + 60, SHELF - 22); ctx.lineTo(set.x + 68, SHELF); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(set.x, TOP - 8); ctx.lineTo(set.x - 24, TOP - 32); ctx.moveTo(set.x, TOP - 8); ctx.lineTo(set.x + 24, TOP - 32); ctx.stroke();
    U.circle(ctx, set.x - 24, TOP - 32, 3.5, set.shell); U.circle(ctx, set.x + 24, TOP - 32, 3.5, set.shell);
    const g = ctx.createLinearGradient(0, TOP - 12, 0, SHELF - 14); g.addColorStop(0, set.shell); g.addColorStop(1, set.dark);
    ctx.fillStyle = g; round(ctx, x - 13, TOP - 12, SW + 26, SHELF - TOP - 4, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; round(ctx, x - 11, TOP - 10, SW + 22, SHELF - TOP - 8, 18); ctx.stroke();
    ctx.fillStyle = '#1c1426'; round(ctx, x - 4, TOP - 4, SW + 8, SH + 8, 15); ctx.fill();
    U.text(ctx, U.phone ? set.short : i === 2 && !P.weigh ? 'Counts steps too' : set.name, set.x, SHELF - 27, '#fff6e2', 13, 'center');

    ctx.save(); round(ctx, x, TOP, SW, SH, 12); ctx.clip();
    if (done) {
      U.world(ctx, x, TOP, SW, SH, { theme: 'dawn', line: 92, camera: S.now * 60, ground: true });
      const hop = Math.abs(Math.sin(S.now * 5)) * 9;
      U.hero(ctx, set.x - 8, TOP + 92 - hop, { h: 44, color: C.accent, face: 1, run: S.now * 11, air: hop > 3 });
      U.prop(ctx, 'coin', x + SW - ((S.now * 60) % 210) + 20, TOP + 72, 18);
    }
    if (open < 1) {
      ctx.globalAlpha = 1 - open;
      U.world(ctx, x, TOP, SW, SH, { theme: 'castle', line: 92, camera: 30, ground: true });
      ctx.fillStyle = 'rgba(18,8,34,.12)'; ctx.fillRect(x, TOP, SW, SH);
      const moves = i === 2 && P.alive;
      if (i) {
        const bx = x + 16, by = TOP + 94, bw = SW - 32, f = S.shown[i];
        ctx.fillStyle = '#120a20'; round(ctx, bx - 3, by - 3, bw + 6, 15, 7); ctx.fill();
        if (f > 0.01) { ctx.fillStyle = i === 2 ? '#7be3b4' : '#ffc857'; round(ctx, bx, by, Math.max(8, bw * f), 9, 4.5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(bx + 4, by + 2, Math.max(0, bw * f - 8), 2); }
        if (i === 2) U.hero(ctx, bx + bw * f, by - 4, { h: 36, color: C.accent, face: 1, run: moves ? S.now * 11 : 0 });
        else U.hero(ctx, set.x, by - 8, { h: 36, color: C.accent, face: 1 });
      } else U.hero(ctx, set.x, TOP + 92, { h: 44, color: C.accent, face: 1, run: 1.1 });
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.beginPath(); ctx.moveTo(x, TOP); ctx.lineTo(x + 70, TOP); ctx.lineTo(x + 22, TOP + SH); ctx.lineTo(x, TOP + SH); ctx.fill();
    ctx.restore();
  }

  // The drawer under a television keeps the truth: how much time went by, the called half and, at the end, the real half.
  function drawer(ctx, S, set, i) {
    const x = set.x - RULER / 2, y = SHELF + 42, call = S.calls[i], done = S.now >= S.total, scale = RULER / (done ? S.total : Math.max(S.total, 1));
    ctx.fillStyle = '#f3dcae'; round(ctx, x - 8, y - 5, RULER + 16, 13, 5); ctx.fill();
    if (!done) {
      if (call == null) U.text(ctx, 'Half yet?', set.x, y - 13, '#ffe7c2', 12, 'center');
      else U.text(ctx, 'Called half!', set.x, y - 13, '#ffd76a', 12, 'center');
      U.circle(ctx, set.x, y + 1.5, 3, '#9c6a4a');
      return;
    }
    const u = clamp((S.now - S.total) / 0.5, 0, 1);
    ctx.fillStyle = '#d6b27c'; ctx.fillRect(x, y - 1, RULER * u, 5);
    ctx.fillStyle = '#4b2a35'; ctx.fillRect(x + RULER / 2 - 1.5, y - 5, 3, 13);
    const off = call == null ? null : call - S.total / 2, good = off != null && Math.abs(off) < S.total * 0.1;
    if (call != null) {
      const fx = x + call * scale;
      ctx.fillStyle = good ? '#1f8f62' : '#d8374f'; ctx.fillRect(Math.min(fx, x + RULER / 2), y - 1, Math.abs(fx - x - RULER / 2) * u, 5);
      ctx.beginPath(); ctx.arc(fx, y + 1.5, 7 * u, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    }
    U.text(ctx, off == null ? 'No idea' : `${Math.abs(off).toFixed(1)} s too ${off < 0 ? 'early' : 'late'}`, set.x, y - 13, good ? '#a9f2cb' : '#ffb3b0', 13, 'center');
  }

  // Seen from behind. The tail beats faster the longer nothing on the screen has moved.
  function cat(ctx, S, set, i) {
    const done = S.now >= S.total, bored = done ? 0 : clamp((S.still[i] - 0.5) / 2, 0, 1), x = set.x, y = H - 6;
    const hop = done ? Math.abs(Math.sin((S.now - S.total) * 7)) * 9 * clamp(1.6 - (S.now - S.total), 0, 1) : 0, tilt = bored * 0.16 * Math.sin(S.t * 1.7 + i);
    ctx.fillStyle = 'rgba(30,6,24,.3)'; ctx.beginPath(); ctx.ellipse(x, y, 46, 7, 0, 0, TAU); ctx.fill();
    const wag = Math.sin(S.tail[i]) * (7 + bored * 14);
    ctx.save(); ctx.translate(x, y - hop);
    ctx.strokeStyle = set.fur; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(24, -8); ctx.bezierCurveTo(52, -4, 58 + wag * 0.4, -22, 52 + wag, -42); ctx.stroke();
    ctx.strokeStyle = set.ear; ctx.beginPath(); ctx.moveTo(53 + wag * 0.95, -38); ctx.lineTo(52 + wag, -42); ctx.stroke();
    ctx.fillStyle = set.fur; ctx.beginPath(); ctx.moveTo(-32, 0); ctx.bezierCurveTo(-36, -38, -18, -52, 0, -52); ctx.bezierCurveTo(18, -52, 36, -38, 32, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(20,6,30,.13)'; ctx.beginPath(); ctx.ellipse(-16, -8, 13, 11, 0, 0, TAU); ctx.ellipse(16, -8, 13, 11, 0, 0, TAU); ctx.fill();
    ctx.translate(0, -54); ctx.rotate(tilt); ctx.fillStyle = set.fur;
    for (const s of [-1, 1]) { ctx.fillStyle = set.fur; ctx.beginPath(); ctx.moveTo(s * 24, -4); ctx.lineTo(s * 23, -30); ctx.lineTo(s * 4, -17); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(0, -2, 26, 20, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = set.ear; ctx.lineWidth = 3; for (const s of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(s, -19); ctx.lineTo(s * 0.8, -10); ctx.stroke(); }
    ctx.restore();
    if (bored > 0.35) { const k = clamp((bored - 0.35) * 4, 0, 1), bx = x - 52, by = y - 74 + Math.sin(S.t * 3 + i) * 2; ctx.globalAlpha = k; U.circle(ctx, bx, by, 15, '#fff6e2'); U.circle(ctx, bx + 15, by + 14, 3.5, '#fff6e2'); U.text(ctx, '?', bx, by + 7, '#c2384f', 19, 'center'); ctx.globalAlpha = 1; }
  }

  define('loading-screens', {
    h: H,
    hint: 'All three load the same level. Tap a television when you think its load is half done, then see how far off you were. Turn off the measured time and the third one misleads you too.',
    tip: 'Tap a screen at its halfway point',
    params: [
      { k: 'weigh', label: 'Weigh steps by measured time', type: 'bool', v: true },
      { k: 'alive', label: 'Keep something moving', type: 'bool', v: true },
      { k: 'disk', label: 'Disk speed', min: 0.5, max: 4, step: 0.5, v: 1, unit: '×' },
    ],
    init: (P) => { const S = { t: 0, random: U.rng(4), tail: [0, 1, 2] }; load(S, P); S.disk = P.disk; return S; },
    update(S, dt, P, I) {
      if (S.disk !== P.disk) { S.disk = P.disk; load(S, P); }
      S.t += dt; S.now += dt;
      const target = bars(S, P);
      for (let i = 0; i < 3; i++) {
        const before = S.shown[i];
        S.shown[i] = Math.max(before, lerp(before, target[i], 1 - Math.exp(-dt * 18)));
        const moving = S.shown[i] - before > 0.0004 || (i === 2 && P.alive);
        S.still[i] = moving ? 0 : S.still[i] + dt;
        S.tail[i] += dt * (1.6 + 9 * clamp((S.still[i] - 0.5) / 2, 0, 1));
        if (I.auto && S.now < S.total && S.calls[i] == null && S.shown[i] >= 0.5) S.calls[i] = S.now;
      }
      if (I.mouse.clicked && S.now < S.total) { const i = clamp(Math.floor(I.mouse.x / (W / 3)), 0, 2); if (S.calls[i] == null) S.calls[i] = S.now; }
      if (S.now > S.total + REST) load(S, P);
    },
    draw(ctx, S, P) {
      if (!room) paintRoom();
      ctx.drawImage(room, 0, 0, W, H);
      SETS.forEach((set, i) => {
        const g = ctx.createRadialGradient(set.x, 110, 20, set.x, 110, 150); g.addColorStop(0, S.now >= S.total ? 'rgba(255,214,150,.32)' : 'rgba(150,130,255,.20)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(set.x - 150, 0, 300, 300);
      });
      SETS.forEach((set, i) => { television(ctx, S, P, set, i); drawer(ctx, S, set, i); });
      SETS.forEach((set, i) => cat(ctx, S, set, i));
    },
  });
})();
