// Slow motion. Three cats push the good dishes off a shelf and a waiter has to catch them all. One number slows the world.
// The switches decide which systems keep the real clock: the waiter, and the timer that ends the effect.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const SHELF = 112, TRAY = 262, FLOOR = 326, CATS = [122, 320, 518], GRAPH = 346; // canvas pixels
  const FALL = 480, RUN = 660, REACH = 42, HOLD = 2.7;  // px/s², px/s, px, seconds of slow motion
  const SPAN = 8;                                        // real seconds in the graph
  const LINE = '#4a2c33';

  const KINDS = ['cake', 'pot', 'vase'];
  const line = (c, w = 2.5) => { c.strokeStyle = LINE; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
  function dish(c, kind, x, y, angle = 0, size = 1) { // its foot is at (x, y)
    c.save(); c.translate(x, y - 15 * size); c.rotate(angle); c.scale(size, size); c.translate(0, 15);
    if (kind === 'cake') {
      c.beginPath(); c.ellipse(0, -2, 24, 4, 0, 0, TAU); c.fillStyle = '#fff'; c.fill(); line(c, 2);
      c.beginPath(); c.roundRect(-18, -24, 36, 21, 4); c.fillStyle = '#f7c98b'; c.fill(); line(c, 2);
      c.beginPath(); c.moveTo(-18, -14); c.lineTo(-18, -22); c.quadraticCurveTo(0, -31, 18, -22); c.lineTo(18, -14); for (let k = 0; k < 4; k++) c.quadraticCurveTo(13.5 - k * 9, -6, 9 - k * 9, -14); c.fillStyle = '#f06a8a'; c.fill(); line(c, 2);
      U.circle(c, 0, -30, 5, '#d92f3c'); line(c, 2);
    } else if (kind === 'pot') {
      c.beginPath(); c.arc(18, -15, 8, -1.6, 1.6); line(c, 6); c.strokeStyle = '#4fb3a5'; c.lineWidth = 2.5; c.stroke();
      c.beginPath(); c.moveTo(-14, -12); c.lineTo(-29, -25); c.lineTo(-23, -27); c.lineTo(-10, -20); c.fillStyle = '#4fb3a5'; c.fill(); line(c, 2);
      c.beginPath(); c.ellipse(0, -14, 18, 14, 0, 0, TAU); c.fillStyle = '#64cbb9'; c.fill(); line(c, 2); for (const d of [-8, 0, 8]) U.circle(c, d, -13 + Math.abs(d) * 0.2, 2.5, '#fff');
      c.beginPath(); c.ellipse(0, -27, 9, 3, 0, 0, TAU); c.fillStyle = '#4fb3a5'; c.fill(); line(c, 2); U.circle(c, 0, -32, 3, '#ffd15c'); line(c, 1.5);
    } else {
      c.beginPath(); c.moveTo(0, -32); c.quadraticCurveTo(-4, -42, -10, -44); c.moveTo(0, -32); c.quadraticCurveTo(4, -42, 9, -47); c.strokeStyle = '#3f8a5b'; c.lineWidth = 3; c.stroke();
      U.circle(c, -11, -46, 6, '#ffd15c'); line(c, 1.5); U.circle(c, 9, -49, 6.5, '#ff8c5a'); line(c, 1.5);
      c.beginPath(); c.moveTo(-8, -34); c.quadraticCurveTo(-5, -27, -14, -18); c.quadraticCurveTo(-18, -4, -9, 0); c.lineTo(9, 0); c.quadraticCurveTo(18, -4, 14, -18); c.quadraticCurveTo(5, -27, 8, -34); c.closePath(); c.fillStyle = '#6f8fe0'; c.fill(); line(c, 2);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-13, -14); c.lineTo(13, -14); c.stroke();
    }
    c.restore();
  }

  function cat(c, x, color, dark, push, t, i) {
    const lean = push * 9;
    c.save(); c.translate(x - 34, SHELF);
    c.beginPath(); c.moveTo(-14, -6); c.bezierCurveTo(-42, -4, -40, -34 + Math.sin(t * 2.4 + i) * 7, -28, -38 + Math.sin(t * 2.4 + i) * 6); line(c, 11); c.strokeStyle = color; c.lineWidth = 6.5; c.stroke();
    c.beginPath(); c.moveTo(-20, 0); c.quadraticCurveTo(-22, -36, 2 + lean, -36); c.quadraticCurveTo(18, -30, 15, 0); c.closePath(); c.fillStyle = color; c.fill(); line(c);
    c.beginPath(); c.moveTo(8 + lean * 0.5, -18); c.lineTo(17 + push * 20, -15 - push * 5); line(c, 12); c.strokeStyle = '#fff4e4'; c.lineWidth = 7.5; c.stroke();
    c.translate(5 + lean, -46); c.rotate(push * 0.12);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 17, -4); c.lineTo(s * 16, -24); c.lineTo(s * 4, -14); c.fillStyle = s < 0 ? dark : color; c.fill(); line(c); }
    c.beginPath(); c.ellipse(0, 0, 19, 16, 0, 0, TAU); c.fillStyle = color; c.fill(); line(c);
    c.fillStyle = dark; for (const d of [-5, 0, 5]) c.fillRect(d - 1, -15, 2.5, 6);
    c.beginPath(); c.ellipse(3, 6, 8, 5.5, 0, 0, TAU); c.fillStyle = '#fff4e4'; c.fill();
    for (const s of [-1, 1]) { if (push > 0.3) { c.beginPath(); c.arc(3 + s * 8, -1, 3.5, Math.PI, 0); line(c, 2); } else U.circle(c, 3 + s * 8, -2, 2.8, LINE); }
    U.circle(c, 3, 3, 2, '#e0607a'); c.restore();
  }

  const room = (() => { let cv; return () => {
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const c = cv.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#f5b56b'); g.addColorStop(1, '#fbdc9f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(224,122,80,.16)'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, FLOOR);
    c.fillStyle = '#fdf1d8'; c.fillRect(0, 262, W, FLOOR - 262); c.fillStyle = '#e6c698'; c.fillRect(0, 262, W, 4); for (let x = 10; x < W; x += 52) { c.strokeStyle = '#ecd5ae'; c.lineWidth = 2; c.strokeRect(x, 274, 40, 38); }
    // A window with an evening behind it, and the sun it throws on the wall.
    for (const x of [176, 394]) { c.fillStyle = '#fff6e2'; c.beginPath(); c.roundRect(x, 148, 72, 88, [36, 36, 4, 4]); c.fill(); c.save(); c.beginPath(); c.roundRect(x + 6, 154, 60, 76, [30, 30, 2, 2]); c.clip(); const s = c.createLinearGradient(0, 150, 0, 230); s.addColorStop(0, '#6f8fe0'); s.addColorStop(1, '#ffb7a0'); c.fillStyle = s; c.fillRect(x, 148, 72, 90); U.circle(c, x + 46, 206, 13, '#fff0b8'); c.fillStyle = '#7a6bb5'; c.beginPath(); c.ellipse(x + 18, 238, 34, 22, 0, 0, TAU); c.fill(); c.restore(); c.fillStyle = '#fff6e2'; c.fillRect(x + 34, 152, 4, 80); c.fillRect(x + 4, 192, 64, 4); }
    c.fillStyle = 'rgba(120,60,50,.18)'; c.fillRect(24, SHELF + 12, W - 40, 9);
    for (const x of [70, 320, 570]) { c.fillStyle = '#8f4f3c'; c.beginPath(); c.moveTo(x - 5, SHELF + 8); c.lineTo(x + 5, SHELF + 8); c.lineTo(x + 2, SHELF + 32); c.lineTo(x - 2, SHELF + 32); c.fill(); }
    c.fillStyle = '#c27450'; c.beginPath(); c.roundRect(18, SHELF, W - 36, 12, 4); c.fill(); c.fillStyle = '#dd9468'; c.fillRect(20, SHELF, W - 40, 4);
    for (let x = -1; x < 17; x++) for (let r = 0; r < 2; r++) { c.fillStyle = (x + r) % 2 ? '#c95f52' : '#f6e3c4'; const y0 = FLOOR - 4 + r * 11, a = 320 + (x * 46 - 340) * (1 + r * 0.09), b = 320 + ((x + 1) * 46 - 340) * (1 + r * 0.09); c.fillRect(a, y0, b - a + 1, 12); }
    c.fillStyle = '#33232f'; c.fillRect(0, GRAPH - 6, W, H);
    return cv;
  }; })();

  function start(S, slow) {
    const order = S.rng() < 0.5 ? [0, 2, 1] : [2, 0, 1]; // far apart on purpose: nobody can run that far in real time
    S.wave = { slow, asked: false, t: 0, over: 0, items: order.map((at, n) => ({ cat: at, kind: KINDS[(at + S.round) % 3], at: 0.35 + n * 0.17, land: U.clamp(CATS[at] + 26 + (S.rng() - 0.5) * 60, 60, 585), state: 'shelf', x: CATS[at] + 4, y: SHELF, vx: 0, vy: 0, angle: 0, spin: (S.rng() - 0.5) * 3 })) };
    S.round++;
  }

  define('slow-motion', {
    h: H,
    play: { controls: 'arrow keys, or drag the waiter', tap: 'steer' },
    hint: 'Catch all three dishes. Then put the waiter on the slow clock and try again: you get more time and nothing to do with it. Put the timer on the slow clock, and the effect outlives its reason.',
    params: [
      { k: 'slow', label: 'World slows to', min: 5, max: 100, step: 5, v: 25, unit: '%' },
      { k: 'free', label: 'Waiter keeps real time', type: 'bool', v: true },
      { k: 'timer', label: 'Timer counts real seconds', type: 'bool', v: true },
      { k: 'ease', label: 'Ease in and out', type: 'bool', v: true },
    ],
    init: () => { const S = { t: 0, world: 0, scale: 1, target: 1, hold: 0, x: 420, face: 1, pace: 0, rng: U.rng(5), round: 0, got: [], bits: [], log: [], said: null, sad: 0, wave: null }; start(S, false); S.wave.t = 0.35; return S; },
    update(S, dt, P, I) {
      S.t += dt;
      const V = S.wave;
      if (!I.auto) V.slow = true; // only the demo that plays itself has rounds at full speed, to compare
      // The request for slow motion, and the timer that ends it.
      if (V.slow && !V.asked && V.t > 0.85) { V.asked = true; S.target = P.slow / 100; S.hold = HOLD; }
      S.hold -= P.timer ? dt : dt * S.scale;
      if (S.hold <= 0) S.target = 1;
      const rate = (S.target < S.scale ? 8 : 4) * dt;
      S.scale = P.ease ? S.scale + U.clamp(S.target - S.scale, -rate, rate) : S.target;
      const w = dt * S.scale; // the one line: the time step of the world
      S.world += w; V.t += w;
      S.log.push([S.t, S.scale]); while (S.log.length && S.log[0][0] < S.t - SPAN) S.log.shift();

      const left = V.items.filter((d) => d.state === 'shelf' || d.state === 'fall');
      for (const d of V.items) {
        if (d.state === 'shelf') { const u = U.clamp((V.t - d.at + 0.1) / 0.1, 0, 1); d.x = CATS[d.cat] + 4 + u * 14; if (V.t >= d.at) { d.state = 'fall'; d.vx = (d.land - d.x) / Math.sqrt(2 * (TRAY - SHELF) / FALL); } }
        if (d.state !== 'fall') continue;
        const before = d.y;
        d.vy += FALL * w; d.y += d.vy * w; d.x += d.vx * w; d.angle += d.spin * w;
        if (before < TRAY && d.y >= TRAY && Math.abs(d.x - S.x) < REACH) { d.state = 'got'; S.got.push({ kind: d.kind, off: U.clamp(d.x - S.x, -20, 20), at: S.t }); }
        else if (d.y > FLOOR) { d.state = 'broken'; d.y = FLOOR; S.sad = 0.9; for (let k = 0; k < 12; k++) S.bits.push({ x: d.x, y: FLOOR, vx: (S.rng() - 0.5) * 260, vy: -80 - S.rng() * 190, r: 2.5 + S.rng() * 4, a: S.rng() * 6, life: 1.3, color: { cake: k % 2 ? '#f06a8a' : '#f7c98b', pot: k % 3 ? '#64cbb9' : '#fff', vase: k % 3 ? '#6f8fe0' : '#ffd15c' }[d.kind] }); }
      }
      for (const b of S.bits) { b.vy += 620 * w; b.x += b.vx * w; b.y += b.vy * w; b.a += w * 8; b.life -= w; if (b.y > FLOOR + 4) { b.y = FLOOR + 4; b.vy *= -0.3; b.vx *= 0.5; } }
      S.bits = S.bits.filter((b) => b.life > 0);

      // The waiter: on the clock of the hand that steers, or on the clock of the world.
      const own = P.free ? dt : w; let want = null;
      if (I.auto) { const next = left.filter((d) => d.y < TRAY).sort((a, b) => a.at - b.at)[0]; if (next && V.t > 0.4) want = next.land; }
      else {
        const on = (...k) => k.some((e) => I.keys.has(e)), way = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA');
        want = I.mouse.down ? I.mouse.x : way ? S.x + way * 200 : null; // a held finger also counts as an arrow key, so the finger goes first
      }
      const step = want == null ? 0 : U.clamp(want - S.x, -RUN * own, RUN * own);
      S.x = U.clamp(S.x + step, 40, W - 40); S.pace = Math.abs(step) > 0.05 ? S.pace + own * 22 : 0; if (Math.abs(step) > 0.3) S.face = Math.sign(step);
      S.sad -= w;
      if (!left.length) {
        if (!V.over) S.said = { n: V.items.filter((d) => d.state === 'got').length, slow: V.slow, t: S.t };
        V.over += w; // the next round waits for the world, so a slow world keeps everybody waiting
        if (V.over > 0.85) { S.got = []; start(S, !I.auto || !V.slow); }
      }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      ctx.drawImage(room(), 0, 0, W, H);
      const V = S.wave, slow = U.clamp(1 - S.scale, 0, 1);
      // The clock on the wall belongs to the world.
      ctx.save(); ctx.translate(320, 188); U.circle(ctx, 2, 4, 28, 'rgba(120,60,50,.2)'); ctx.lineWidth = 5; U.circle(ctx, 0, 0, 27, '#fffaf0', '#c95f52');
      for (let k = 0; k < 12; k++) { ctx.save(); ctx.rotate(k * TAU / 12); ctx.fillStyle = LINE; ctx.fillRect(-1, -22, 2, k % 3 ? 3 : 6); ctx.restore(); }
      ctx.save(); ctx.rotate(S.world * TAU / 24); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); line(ctx, 4); ctx.restore(); ctx.rotate(S.world * TAU / 2); ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(0, -19); ctx.strokeStyle = '#e0524d'; ctx.lineWidth = 2.5; ctx.stroke(); U.circle(ctx, 0, 0, 3, LINE); ctx.restore();

      CATS.forEach((x, i) => { const d = V.items.find((e) => e.cat === i), push = U.clamp(1 - Math.abs(V.t - d.at) / 0.16, 0, 1); cat(ctx, x, ['#f2994a', '#8d8aa8', '#f4e2c6'][i], ['#c96a2b', '#5f5c80', '#a9714e'][i], push, S.world, i); });
      if (slow > 0.02) { ctx.fillStyle = `rgba(52,58,140,${0.3 * slow})`; ctx.fillRect(0, 0, W, GRAPH - 6); }

      for (const d of V.items) {
        if (d.state !== 'shelf' && d.state !== 'fall') continue;
        if (d.state === 'fall') {
          ctx.fillStyle = `rgba(60,25,40,${0.1 + 0.25 * U.clamp(d.y / FLOOR, 0, 1)})`; ctx.beginPath(); ctx.ellipse(d.land, FLOOR + 3, 24, 5, 0, 0, TAU); ctx.fill();
          for (let k = 3; k > 0; k--) { ctx.globalAlpha = 0.28 * slow * (1 - k / 4); const back = k * 0.055; dish(ctx, d.kind, d.x - d.vx * back, d.y - d.vy * back, d.angle - d.spin * back); } ctx.globalAlpha = 1;
        }
        dish(ctx, d.kind, d.x, d.y, d.angle);
      }

      // The waiter with a tray, and the ring of the timer around the hand that holds it.
      ctx.fillStyle = 'rgba(60,25,40,.3)'; ctx.beginPath(); ctx.ellipse(S.x, FLOOR + 3, 30, 6, 0, 0, TAU); ctx.fill();
      const bounce = S.pace ? Math.abs(Math.sin(S.pace)) * 2 : 0;
      U.hero(ctx, S.x, FLOOR + 2, { h: 50, color: C.accent, face: S.face, run: S.pace || undefined, hurt: S.sad > 0 });
      ctx.strokeStyle = LINE; ctx.lineWidth = 5; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(S.x + s * 17, FLOOR - 22); ctx.quadraticCurveTo(S.x + s * 30, FLOOR - 40, S.x + s * 22, TRAY + 5 - bounce); } ctx.stroke();
      S.got.forEach((g, i) => { const hop = Math.max(0, 1 - (S.t - g.at) * 5); dish(ctx, g.kind, S.x + [-26, 26, 0][i] , TRAY - 1 - bounce - hop * 9, 0, 0.88); });
      ctx.beginPath(); ctx.ellipse(S.x, TRAY + 1 - bounce, 46, 6, 0, 0, TAU); ctx.fillStyle = '#e8edf0'; ctx.fill(); line(ctx);
      for (const b of S.bits) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.globalAlpha = U.clamp(b.life * 2, 0, 1); ctx.fillStyle = b.color; ctx.beginPath(); ctx.moveTo(-b.r, b.r * 0.7); ctx.lineTo(b.r, b.r * 0.5); ctx.lineTo(0, -b.r); ctx.fill(); ctx.restore(); }

      if (S.hold > 0) { const x = 594, y = 190, u = U.clamp(S.hold / HOLD, 0, 1); ctx.fillStyle = '#33232f'; ctx.fillRect(x - 4, y - 32, 8, 9); U.circle(ctx, x, y, 25, '#33232f'); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * u); ctx.fillStyle = P.timer ? C.good : C.bad; ctx.fill(); U.tag(ctx, x, y + 43, 'timer', P.timer ? C.good : C.bad); }
      const shown = S.said && S.t - S.said.t < 1.1;
      if (shown) U.tag(ctx, U.clamp(S.x, 70, W - 70), TRAY - 64, `caught ${S.said.n} of 3`, S.said.n === 3 ? C.good : C.bad);

      // How fast the world ran during the last seconds.
      const X = (t) => W - 14 - (S.t - t) / SPAN * (W - 176), Y = (v) => H - 10 - v * 32;
      U.text(ctx, 'World speed', 14, GRAPH + 14, C.mute, 12); U.text(ctx, `${Math.round(S.scale * 100)}%`, 14, GRAPH + 40, slow > 0.02 ? C.info : C.ink, 22);
      ctx.fillStyle = '#4b3644'; ctx.fillRect(162, Y(0), W - 176, 1); ctx.fillRect(162, Y(1), W - 176, 1);
      if (S.log.length > 1) { ctx.beginPath(); S.log.forEach(([t, v]) => ctx.lineTo(X(t), Y(v))); ctx.strokeStyle = C.info; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.lineTo(X(S.t), Y(0)); ctx.lineTo(X(S.log[0][0]), Y(0)); ctx.fillStyle = C.info + '30'; ctx.fill(); U.circle(ctx, X(S.t), Y(S.scale), 4.5, C.ink); }
    },
  });
})();
