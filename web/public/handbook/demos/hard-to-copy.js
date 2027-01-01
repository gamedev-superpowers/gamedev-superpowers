// The same little hill runner twice: yours above, and below what a copier has after so many days. Both get the same
// jumps. The look and the rule arrive within days, the feel and the depth take months, and the fans stay with you.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 396, LANE = H / 2, GROUND = 146, TAU = Math.PI * 2;
  const SPEED = 150, LOOP = 1280, ME = 150, SIZE = 15;
  // days a copier needs for each part; the last one never comes
  const PARTS = [['Look', 1], ['Rule', 3], ['Feel', 30], ['Depth', 180], ['Fans', Infinity]];
  const ROCKS = [330, 690, 1100], SHROOMS = [450, 860], STARS = [500, 528, 556, 584, 910, 938, 966, 994];
  const HUES = ['#ff7d5c', '#ffd166', '#5bc0be', '#f4a6c0', '#8d7bd8', '#fff3d6'];
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const wrap = (x) => ((x % LOOP) + LOOP) % LOOP;
  const body = () => ({ y: 0, vy: 0, squash: 0, sv: 0, stumble: 0, fx: [], got: new Map(), stars: 0, cheer: 0, air: 0, bounce: 0, have: [0, 0, 0, 0, 0] });

  function jump(b, v) { b.vy = v; b.y = Math.max(b.y, 0.5); b.air = 0; b.squash = 0.35; }

  function step(b, S, dt, press) {
    const [, rule, feel, depth] = b.have.map((x) => x > 0.5);
    if (press && b.y <= 0 && rule) { jump(b, 330); if (feel) U.fx.add(b.fx, ME, GROUND, 7, { speed: 90, spread: 2.6, life: 0.45, color: '#fff3d6', r: 3, g: 120 }); }
    if (b.y > 0) {
      b.air += dt;
      // With the feel: a soft rise and a quick fall. Without it: straight up, straight down.
      if (feel) { b.vy -= (b.vy > 0 ? 820 : 1180) * dt; b.y += b.vy * dt; }
      else { b.y += (b.air < Math.abs(b.vy) / 900 ? 1 : -1) * Math.abs(b.vy) * 0.52 * dt; }
      if (b.y <= 0) { b.y = 0; b.vy = 0; if (feel) { b.squash = -0.42; U.fx.add(b.fx, ME, GROUND, 9, { speed: 110, spread: 3, life: 0.4, color: '#fff3d6', r: 3, g: 160 }); b.cheer = 1; } }
    }
    b.sv += (-b.squash * 260 - b.sv * 15) * dt; b.squash = clamp(b.squash + b.sv * dt, -0.5, 0.5);
    const at = S.x + ME;
    if (rule) for (const r of ROCKS) if (Math.abs(wrap(at - r + LOOP / 2) - LOOP / 2) < 15 && b.y < 17 && b.stumble <= 0) b.stumble = 0.7;
    if (depth) {
      for (const r of SHROOMS) if (Math.abs(wrap(at - r + LOOP / 2) - LOOP / 2) < 16 && b.y < 14 && b.vy <= 0) { jump(b, 372); b.bounce = 1; }
      STARS.forEach((r, i) => { if (Math.abs(wrap(at - r + LOOP / 2) - LOOP / 2) < 20 && b.y > 22 && !(b.got.get(i) > S.t)) { b.got.set(i, S.t + 4); b.stars++; b.cheer = 1; if (feel) U.fx.add(b.fx, ME, GROUND - b.y - 16, 8, { speed: 130, life: 0.5, color: '#ffd166', r: 3, g: 60 }); } });
    }
    b.stumble = Math.max(0, b.stumble - dt); b.cheer = Math.max(0, b.cheer - dt * 1.1); b.bounce = Math.max(0, b.bounce - dt * 3);
    U.fx.step(b.fx, dt);
  }

  const hill = (ctx, color, base, tall, wide, shift) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, LANE);
    for (let x = 0; x <= W; x += 16) { const k = (x + shift) / wide; ctx.lineTo(x, base - tall * (0.5 + 0.32 * Math.sin(k) + 0.18 * Math.sin(k * 2.3 + 1))); }
    ctx.lineTo(W, LANE); ctx.fill();
  };
  const blob = (ctx, x, y, r, color, sx = 1, sy = 1) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y - r * sy, r * sx, r * sy, 0, 0, TAU); ctx.fill(); };
  function star(ctx, x, y, r, turn) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = turn + i * Math.PI / 5, q = i % 2 ? r * 0.5 : r; ctx.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } ctx.closePath(); ctx.fill(); }

  function scene(ctx, S, b) {
    const [look, rule, feel, depth, fans] = b.have, t = S.t, g = GROUND;
    // a game with no look yet: bare paper with pencil lines
    ctx.fillStyle = '#d9d5cb'; ctx.fillRect(0, 0, W, LANE); ctx.strokeStyle = '#c3beb2'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let x = -(S.x % 24); x < W; x += 24) { ctx.moveTo(x, 0); ctx.lineTo(x, LANE); } for (let y = 4; y < LANE; y += 24) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    ctx.fillStyle = '#aaa598'; ctx.fillRect(0, g, W, LANE);
    if (look > 0.01) {
      // the paint comes in from the left
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W * look, LANE); ctx.clip();
      const sky = ctx.createLinearGradient(0, 28, 0, g); sky.addColorStop(0, '#4b8fa8'); sky.addColorStop(0.55, '#f6b48f'); sky.addColorStop(1, '#ffe0ac');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, LANE);
      U.circle(ctx, 372, 104, 40, 'rgba(255,240,200,0.35)'); U.circle(ctx, 372, 104, 28, '#fff3d6');
      hill(ctx, '#d98a86', g, 74, 90, S.x * 0.12); hill(ctx, '#a8617d', g + 4, 52, 62, S.x * 0.3 + 90);
      ctx.fillStyle = '#3c3560'; ctx.fillRect(0, g, W, LANE); ctx.fillStyle = '#5bc0a0'; ctx.fillRect(0, g, W, 8); ctx.fillStyle = '#8fe0b4'; ctx.fillRect(0, g, W, 3);
      ctx.fillStyle = '#4d4478'; for (let i = 0; i < 18; i++) { const x = (i * 74 - S.x % (18 * 74) + 18 * 74) % (18 * 74) - 40; blob(ctx, x, g + 24 + (i * 7) % 9, 4 + i % 3, '#4d4478', 1.6, 0.7); }
      ctx.restore();
    }
    const paint = (color, plain) => (look > 0.5 ? color : plain);
    // the stand: everybody can build one, and only people who like you sit in it
    const sx = 494;
    for (let row = 2; row >= 0; row--) {
      const y = g - 8 - row * 18;
      for (let i = 0; i < 6 && fans > 0.01; i++) {
        const k = row * 6 + i, hop = Math.abs(Math.sin(t * 7 + k * 1.9)) * 9 * b.cheer + Math.abs(Math.sin(t * 2 + k)) * 1.5, x = sx + 12 + i * 21 + row * 5;
        ctx.globalAlpha = fans; blob(ctx, x, y - hop, 9, HUES[(k * 5 + row) % 6], 0.95, 1.1);
        U.circle(ctx, x - 3, y - 12 - hop, 1.5, '#2c2545'); U.circle(ctx, x + 2, y - 12 - hop, 1.5, '#2c2545');
        if (k % 4 === 1) { const wave = Math.sin(t * 5 + k) * 0.3 * (0.4 + b.cheer); ctx.save(); ctx.translate(x + 8, y - 8 - hop); ctx.rotate(wave); ctx.fillStyle = '#fff3d6'; ctx.fillRect(0, -24, 2, 24); ctx.fillStyle = HUES[(k + 2) % 3]; ctx.beginPath(); ctx.moveTo(2, -24); ctx.lineTo(17, -19); ctx.lineTo(2, -13); ctx.fill(); ctx.restore(); }
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = paint(row % 2 ? '#8a5a4c' : '#9c6a55', '#8f8a7e'); ctx.fillRect(sx + row * 5 - 4, y, 134, 7); ctx.fillStyle = 'rgba(30,20,50,0.25)'; ctx.fillRect(sx + row * 5 - 4, y + 7, 134, 11);
    }
    const place = (r) => wrap(r - S.x + 60) - 60;
    for (const r of ROCKS) {
      const x = place(r); if (x > W + 30) continue;
      ctx.fillStyle = paint('#574b85', '#77736a'); if (rule < 0.5) ctx.globalAlpha = 0.4;
      ctx.beginPath(); ctx.moveTo(x - 17, g + 2); ctx.lineTo(x - 9, g - 19); ctx.lineTo(x + 5, g - 24); ctx.lineTo(x + 17, g + 2); ctx.fill();
      ctx.fillStyle = paint('#8678bb', '#8f8a7e'); ctx.beginPath(); ctx.moveTo(x - 9, g - 19); ctx.lineTo(x + 5, g - 24); ctx.lineTo(x + 1, g - 8); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (depth > 0.01) {
      for (const r of SHROOMS) { const x = place(r); if (x > W + 30) continue; const k = depth * (1 + (Math.abs(x - ME) < 60 ? b.bounce * 0.3 : 0)); ctx.fillStyle = '#fff3d6'; ctx.fillRect(x - 5, g - 13 * k, 10, 13 * k); ctx.fillStyle = '#ff5f6d'; ctx.beginPath(); ctx.ellipse(x, g - 11 * k, 20 * depth, 13 * k, 0, Math.PI, TAU); ctx.fill(); U.circle(ctx, x - 7, g - 17 * k, 2.6, '#fff3d6'); U.circle(ctx, x + 6, g - 18 * k, 3, '#fff3d6'); }
      STARS.forEach((r, i) => { const x = place(r); if (x > W + 30 || b.got.get(i) > t) return; const k = i % 4, y = g - 62 - 18 * Math.sin((k + 0.5) / 4 * Math.PI); ctx.fillStyle = '#c98a1e'; star(ctx, x, y + 2, 9 * depth, Math.sin(t * 3 + i) * 0.3); ctx.fillStyle = '#ffd94f'; star(ctx, x, y, 9 * depth, Math.sin(t * 3 + i) * 0.3); });
    }
    // the runner
    const smooth = feel > 0.5, q = smooth ? b.squash + (b.y <= 0 ? Math.sin(t * 16) * 0.05 : 0) : 0, sy = 1 + q, wide = 1 / Math.max(0.6, 1 + q * 0.8);
    const y = g - b.y, lean = smooth ? clamp(-b.vy / 900, -0.3, 0.3) : 0;
    ctx.fillStyle = `rgba(30,20,50,${0.35 - b.y * 0.002})`; ctx.beginPath(); ctx.ellipse(ME, g + 3, SIZE * (1.1 - b.y * 0.004), 3.5, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(ME, y); ctx.rotate(lean + (b.stumble > 0 ? Math.sin(b.stumble * 28) * 0.35 : 0));
    if (look < 0.5) { ctx.fillStyle = '#77736a'; ctx.fillRect(-13, -28, 26, 28); }
    else {
      if (smooth) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-8, -20); ctx.quadraticCurveTo(-22, -22 + b.vy * 0.03, -34, -18 + b.vy * 0.05 + Math.sin(t * 14) * 4); ctx.stroke(); ctx.lineCap = 'butt'; }
      blob(ctx, 0, 0, SIZE + 1, '#c9442f', wide, sy); blob(ctx, 0, -1.5, SIZE - 1, '#ff6a4d', wide, sy); blob(ctx, -4, -SIZE * sy * 1.15, 5, 'rgba(255,255,255,0.35)', 1.2, 0.7);
      const shut = smooth && (t % 2.7) < 0.12 || b.stumble > 0;
      for (const ex of [3, 10]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, -19 * sy, 3.6, shut ? 0.8 : 4.6, 0, 0, TAU); ctx.fill(); if (!shut) U.circle(ctx, ex + 1.2, -19 * sy, 2, '#2c2545'); }
    }
    ctx.restore();
    for (const p of b.fx) { ctx.globalAlpha = clamp(p.life / p.max, 0, 1); U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
    // what this game has, in the order a copier gets to it
    PARTS.forEach(([name], i) => {
      const on = b.have[i] > 0.5, x = 12 + i * 78, k = b.have[i] > 0.02 && b.have[i] < 0.98 ? 1 + Math.sin(b.have[i] * Math.PI) * 0.12 : 1;
      ctx.save(); ctx.translate(x + 35, 168); ctx.scale(k, k); ctx.fillStyle = on ? '#1f1a36' : 'rgba(31,26,54,0.4)'; ctx.beginPath(); ctx.roundRect(-35, -10, 70, 20, 10); ctx.fill(); ctx.restore();
      U.circle(ctx, x + 12, 168, 4, on ? '#8fe0b4' : 'rgba(255,255,255,0.35)'); U.text(ctx, name, x + 21, 172, on ? '#fffaf0' : 'rgba(255,255,255,0.85)', 11);
    });
  }

  define('hard-to-copy', {
    h: H,
    hint: 'Jump, and both games jump. Drag the days to give the copier more time, and watch which parts arrive. Then make your game only a clever idea and see how soon the copy has all of it.',
    play: { controls: 'Space, or tap, to jump', tap: 'Space' },
    fidelity: 'model', modelNote: 'Both games run for real. The days each part takes to copy are a way to think about it, not measurements.',
    params: [
      { k: 'days', label: 'Days to copy it', min: 0, max: 365, step: 1, v: 5, unit: '' },
      { k: 'deep', label: 'Yours has depth and fans', type: 'bool', v: true },
    ],
    init: (P) => { const mine = body(), copy = body(); mine.have = [1, 1, 1, P.deep ? 1 : 0, P.deep ? 1 : 0]; return { t: 0, x: 0, days: 0, set: P.days, own: false, idle: 9, mine, copy }; },
    update(S, dt, P, I) {
      S.t += dt; S.x = wrap(S.x + SPEED * dt);
      if (P.days !== S.set) { S.set = P.days; S.own = true; }
      // Left alone, a year passes in twelve seconds, slowly at first because that is where the quick parts are.
      S.days = S.own ? P.days : Math.min(365, Math.exp(0.5 * (S.t % 15)) - 1);
      const mine = [1, 1, 1, +P.deep, +P.deep];
      for (let i = 0; i < 5; i++) {
        const a = S.mine.have, b = S.copy.have, to = mine[i] && S.days >= PARTS[i][1] ? 1 : 0;
        a[i] = a[i] + clamp(mine[i] - a[i], -dt * 3, dt * 3); b[i] = b[i] + clamp(to - b[i], -dt * 3, dt * 2.2);
      }
      const press = I.pressed.has('Space') || I.pressed.has('ArrowUp') || I.mouse.clicked; S.idle = press ? 0 : S.idle + dt;
      const near = ROCKS.some((r) => { const d = wrap(r - S.x - ME); return d < 50 && d > 40; });
      const go = press || ((I.auto || S.idle > 5) && near);
      step(S.mine, S, dt, go); step(S.copy, S, dt, go);
    },
    draw(ctx, S, P) {
      const count = (b) => b.have.filter((x) => x > 0.5).length, all = P.deep ? 5 : 3, n = count(S.copy), day = Math.floor(S.days);
      U.lanes(ctx, H, [
        { label: 'Your game', good: true, verdict: `${all} ${U.phone ? '' : 'good '}parts`, caption: '' },
        { label: `The copy, day ${day}`, good: false, verdict: n >= all ? 'has all of it' : `has ${n} of ${all}`, caption: '' },
      ], (c, w, h, i) => scene(c, S, i ? S.copy : S.mine));
    },
  });
})();
