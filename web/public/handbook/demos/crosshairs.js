// A paint stall at a fair, twice. Both lanes fire the same shots, and only the right crosshair opens as wide as the shots scatter.
// The painted wall goes from snow to night, which is where a crosshair without an outline gets lost.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 384, RAD = Math.PI / 180;
  const LANE = [{ x: 8 }, { x: 324 }], LW = 308, TOP = 44, LH = 270, BASE = 70; // BASE: the vertical field of view the wall is painted for
  const FIXED = 7, MIN = 3;  // pixels
  const PAINT = ['#ff5d73', '#ffb52e', '#37c78b', '#4aa8ff', '#b47bff'];
  const ROWS = [{ y: 104, v: 26, n: 4 }, { y: 200, v: -20, n: 4 }], STEP = (LW + 60) / 4;

  const gapPx = (spread, fov, tall) => tall / 2 * Math.tan(spread * RAD) / Math.tan(fov / 2 * RAD);
  const duckX = (row, i, t) => (((i * STEP + t * ROWS[row].v) % (LW + 60)) + LW + 60) % (LW + 60) - 30;

  let wall, stall;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2); return [c, x]; };
  function paint() {
    let c; [wall, c] = sheet(LW, LH); const rnd = U.rng(3);
    const s = c.createLinearGradient(0, 0, LW, 0); s.addColorStop(0, '#e9f4fb'); s.addColorStop(0.36, '#bcdcf0'); s.addColorStop(0.6, '#5b6fae'); s.addColorStop(1, '#141b42'); c.fillStyle = s; c.fillRect(0, 0, LW, LH);
    for (let i = 0; i < 46; i++) { const x = LW * (0.58 + rnd() * 0.42); c.fillStyle = `rgba(255,246,214,${0.3 + rnd() * 0.6})`; c.beginPath(); c.arc(x, rnd() * 150, 0.6 + rnd() * 1.1, 0, 7); c.fill(); }
    c.fillStyle = '#fff2c6'; c.beginPath(); c.arc(266, 42, 17, 0, 7); c.fill(); c.fillStyle = '#27305f'; c.beginPath(); c.arc(274, 37, 15, 0, 7); c.fill();
    for (const [y, a, day, night, k] of [[120, 24, '#dcebf4', '#2b3568', 46], [168, 15, '#f3f9fc', '#1d2550', 60], [226, 8, '#ffffff', '#151b3d', 38]]) {
      const g = c.createLinearGradient(0, 0, LW, 0); g.addColorStop(0.25, day); g.addColorStop(0.9, night); c.fillStyle = g;
      c.beginPath(); c.moveTo(0, LH); for (let x = 0; x <= LW; x += 4) c.lineTo(x, y + U.noise1(x / k, y) * a); c.lineTo(LW, LH); c.fill();
      for (let i = 0; i < 9; i++) { const x = rnd() * LW, q = y + U.noise1(x / k, y) * a + 3, h = 12 + rnd() * 13; c.fillStyle = x < 130 ? '#9fbfae' : x < 200 ? '#40597a' : '#0e1432'; c.beginPath(); c.moveTo(x, q - h); c.lineTo(x + h * 0.32, q); c.lineTo(x - h * 0.32, q); c.fill(); }
    }
    for (const r of ROWS) { c.fillStyle = '#00000033'; c.fillRect(0, r.y + 19, LW, 7); c.fillStyle = '#c98b4b'; c.fillRect(0, r.y + 15, LW, 7); c.fillStyle = '#ffffff44'; c.fillRect(0, r.y + 15, LW, 1.5); }

    [stall, c] = sheet(W, H);
    c.fillStyle = '#6d2f2a'; c.fillRect(0, 0, W, H);
    for (const { x } of LANE) c.clearRect(x, TOP - 14, LW, LH + 14);
    for (const x of [0, 316, 632]) { const g = c.createLinearGradient(x, 0, x + 8, 0); g.addColorStop(0, '#a34b3c'); g.addColorStop(1, '#6a2a26'); c.fillStyle = g; c.fillRect(x, 0, 8, H); }
    const w = W / 20;
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#fff3dd' : i < 10 ? '#e2556b' : '#2f9e78'; c.beginPath(); c.moveTo(i * w, 0); c.lineTo(i * w + w, 0); c.lineTo(i * w + w, 34); c.arc(i * w + w / 2, 34, w / 2, 0, Math.PI); c.fill(); }
    const sh = c.createLinearGradient(0, 0, 0, 48); sh.addColorStop(0, '#00000044'); sh.addColorStop(0.5, '#00000000'); sh.addColorStop(1, '#00000038'); c.fillStyle = sh; c.fillRect(0, 0, W, 34);
    const d = c.createLinearGradient(0, TOP + LH, 0, H); d.addColorStop(0, '#d79a5b'); d.addColorStop(0.18, '#b97a3f'); d.addColorStop(1, '#7c4a25'); c.fillStyle = d; c.fillRect(0, TOP + LH, W, H);
    c.fillStyle = '#ffe3b455'; c.fillRect(0, TOP + LH, W, 3);
  }

  const inLane = (S) => [S.aim.x, S.aim.y];
  const spreadNow = (S, P) => P.spread + S.kick + S.sway;

  function fire(S, P) {
    const spread = spreadNow(S, P), a = S.rnd() * Math.PI * 2, off = spread * Math.sqrt(S.rnd()); // the root spreads the shots evenly over the circle
    const [ax, ay] = inLane(S), d = gapPx(off, P.fov, LH), zoom = Math.tan(BASE / 2 * RAD) / Math.tan(P.fov / 2 * RAD);
    const x = ax + Math.cos(a) * d / zoom, y = ay + Math.sin(a) * d / zoom; // on the wall
    let hit = false;
    ROWS.forEach((r, k) => { for (let i = 0; i < r.n; i++) { const q = S.ducks[k * 4 + i]; if (q <= 0 && Math.hypot(duckX(k, i, S.t) - x, r.y - y) < 17) { S.ducks[k * 4 + i] = 2.2; hit = true; } } });
    if (hit) S.mark = 0.3; else { S.splats.push({ x, y, age: 0, c: S.rnd() * 5 | 0, seed: S.rnd() * 99 }); if (S.splats.length > 44) S.splats.shift(); }
    const gaps = gapsOf(S, P); gaps.forEach((g, k) => { S.log[k].push(d <= g + 0.01 ? 1 : 0); if (S.log[k].length > 30) S.log[k].shift(); });
    S.balls.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, age: 0, c: S.rnd() * 5 | 0 });
    S.kick = Math.min(4, S.kick + 0.55); S.recoil = 1;
  }
  const gapsOf = (S, P) => [FIXED, Math.max(MIN, gapPx(spreadNow(S, P), P.fov, LH))];

  define('crosshairs', {
    h: H,
    play: { controls: 'drag to aim, hold to fire', tap: 'steer' },
    hint: 'Hold to fire at the ducks. Both lanes get the same shots, but only the right crosshair shows where they can land. Then take the outline away and aim at the snow.',
    params: [
      { k: 'spread', label: 'Spread at rest', min: 0, max: 8, step: 0.5, v: 3, unit: '°' },
      { k: 'fov', label: 'Field of view', min: 30, max: 90, step: 5, v: 70, unit: '°' },
      { k: 'outline', label: 'Dark outline', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, clock: 0, aim: { x: 70, y: 110 }, duck: 1, kick: 0, sway: 0, recoil: 0, next: 0, mark: 0, ducks: new Float32Array(8), splats: [], balls: [], log: [[], []], firing: false, rnd: U.rng(7) }),
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; S.mark -= dt;
      for (let i = 0; i < 8; i++) S.ducks[i] -= dt;
      S.kick *= Math.exp(-2.6 * dt); S.recoil *= Math.exp(-16 * dt);
      const was = { ...S.aim };
      if (I.auto) {
        const row = S.duck >> 2, x = duckX(row, S.duck & 3, S.t);
        if (S.clock > 2 || x < 12 || x > LW - 12) { // on to the next duck, a little further toward the other end of the wall
          S.clock = 0; let best = 1e9; const want = LW * (0.5 + 0.36 * Math.sin(S.t * 0.9 - 1.2));
          for (let i = 0; i < 8; i++) { const q = duckX(i >> 2, i & 3, S.t), far = Math.abs(q - want) + (S.ducks[i] > 0 ? 60 : 0) + (i === S.duck ? 90 : 0); if (q > 30 && q < LW - 30 && far < best) { best = far; S.duck = i; } }
        }
        const k = 1 - Math.exp(-7 * dt); S.aim.x += (duckX(S.duck >> 2, S.duck & 3, S.t) - S.aim.x) * k; S.aim.y += (ROWS[S.duck >> 2].y - S.aim.y) * k;
        S.firing = S.clock > 0.45 && S.clock < 1.6;
      } else {
        const m = I.mouse, on = (a, b) => (I.keys.has(a) || I.keys.has(b) ? 1 : 0);
        if (m.down || m.inside) { S.aim.x = m.x - (m.x < W / 2 ? LANE[0].x : LANE[1].x); S.aim.y = m.y - TOP; }
        S.aim.x += (on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')) * 190 * dt; S.aim.y += (on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW')) * 190 * dt;
        S.firing = m.down || I.keys.has('Space');
      }
      S.aim.x = U.clamp(S.aim.x, 6, LW - 6); S.aim.y = U.clamp(S.aim.y, 8, LH - 8);
      const pace = Math.hypot(S.aim.x - was.x, S.aim.y - was.y) / Math.max(dt, 1e-3);
      S.sway += (Math.min(2.5, pace / 120) - S.sway) * (1 - Math.exp(-9 * dt)); // a moving gun scatters more
      S.next -= dt; if (S.firing && S.next <= 0) { S.next = 1 / 9; fire(S, P); }
      for (const s of S.splats) s.age += dt;
      while (S.splats.length && S.splats[0].age > 6) S.splats.shift();
      for (const b of S.balls) b.age += dt;
      while (S.balls.length && S.balls[0].age > 0.1) S.balls.shift();
    },
    draw(ctx, S, P) {
      if (!wall) paint();
      const zoom = Math.tan(BASE / 2 * RAD) / Math.tan(P.fov / 2 * RAD), gaps = gapsOf(S, P), [ax, ay] = inLane(S);
      ctx.fillStyle = '#2a1414'; ctx.fillRect(0, 0, W, H);
      LANE.forEach(({ x }, k) => {
        ctx.save(); ctx.beginPath(); ctx.rect(x, TOP - 14, LW, LH + 14); ctx.clip(); ctx.translate(x, TOP);
        ctx.save(); ctx.translate(ax, ay); ctx.scale(zoom, zoom); ctx.translate(-ax, -ay);
        ctx.drawImage(wall, 0, 0, LW, LH); ctx.drawImage(wall, 0, 0, LW * 2, 20, 0, -16, LW, 17);
        for (const s of S.splats) splat(ctx, s);
        ROWS.forEach((r, n) => { for (let i = 0; i < r.n; i++) duck(ctx, duckX(n, i, S.t), r.y, S.ducks[n * 4 + i], Math.sign(r.v), n, S.t + i); });
        ctx.restore();
        gun(ctx, ax, ay, S);
        for (const b of S.balls) { const u = b.age / 0.1; ctx.fillStyle = PAINT[b.c]; ctx.beginPath(); ctx.arc(U.lerp(LW / 2, ax + b.x, u), U.lerp(LH + 4, ay + b.y, u), U.lerp(8, 3, u), 0, 7); ctx.fill(); }
        // the scatter itself, so that both crosshairs can be held against it
        ctx.strokeStyle = k ? '#37c78b' : '#ff4f86'; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(ax, ay, Math.max(1, gapPx(spreadNow(S, P), P.fov, LH)), 0, 7); ctx.stroke(); ctx.setLineDash([]);
        reticle(ctx, ax, ay, gaps[k], P.outline, S.mark);
        ctx.restore();
      });
      ctx.drawImage(stall, 0, 0, W, H);
      LANE.forEach(({ x }, k) => {
        const n = S.log[k].length, inside = S.log[k].reduce((a, b) => a + b, 0), out = n - inside, mid = x + LW / 2;
        ctx.fillStyle = '#3a1d10aa'; ctx.beginPath(); ctx.roundRect(mid - 128, 325, 256, 52, 8); ctx.fill();
        ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.roundRect(mid - 130, 321, 260, 52, 8); ctx.fill();
        U.text(ctx, k ? 'Gap shows the spread' : 'Gap never changes', mid, 342, '#4a2a18', 15, 'center');
        U.text(ctx, !n ? 'no shots yet' : out ? `${out} of ${n} shots outside it` : `all ${n} shots inside it`, mid, 362, out ? '#c01f4f' : '#14744f', 14, 'center');
      });
    },
  });

  function reticle(ctx, x, y, gap, outline, mark) {
    const lines = () => { ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + dx * gap, y + dy * gap); ctx.lineTo(x + dx * (gap + 13), y + dy * (gap + 13)); } };
    if (outline) { ctx.strokeStyle = '#0d1018'; ctx.lineWidth = 6.5; lines(); ctx.stroke(); ctx.fillStyle = '#0d1018'; ctx.fillRect(x - 3, y - 3, 6, 6); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; lines(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    if (mark > 0) for (const [w, c] of [[6, '#0d1018'], [3, '#ffdf57']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { ctx.moveTo(x + dx * 7, y + dy * 7); ctx.lineTo(x + dx * 16, y + dy * 16); } ctx.stroke(); }
  }

  function splat(ctx, s) {
    const grow = Math.min(1, s.age * 14); ctx.globalAlpha = U.clamp((6 - s.age) / 1.2, 0, 1) * 0.92; ctx.fillStyle = PAINT[s.c];
    ctx.beginPath(); ctx.arc(s.x, s.y, 5 * grow, 0, 7); ctx.fill();
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + s.seed, r = (5 + U.hash(i, s.seed | 0) * 4) * grow, q = 1.2 + U.hash(i, 7, s.seed | 0) * 1.6; ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, q, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffffff77'; ctx.beginPath(); ctx.arc(s.x - 1.5, s.y - 1.8, 1.3, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  }

  function duck(ctx, x, y, down, face, row, t) {
    const up = down > 0 ? Math.max(1 - (2.2 - down) * 7, 1 - down / 0.25, 0.08) : 1;
    ctx.save(); ctx.translate(x, y + 17); ctx.scale(face, up); ctx.rotate(Math.sin(t * 3) * 0.05); ctx.translate(0, -17);
    const g = ctx.createLinearGradient(0, -18, 0, 16); g.addColorStop(0, row ? '#ffb08a' : '#ffe26e'); g.addColorStop(1, row ? '#e5634a' : '#e9a01f');
    ctx.fillStyle = g; ctx.strokeStyle = '#4a2a1888'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-20, -3); ctx.quadraticCurveTo(-18, 15, 0, 15); ctx.quadraticCurveTo(19, 14, 15, -1); ctx.arc(8, -9, 9.5, 0.9, Math.PI * 1.02, true); ctx.quadraticCurveTo(-4, 1, -20, -3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2702b'; ctx.beginPath(); ctx.moveTo(16, -11); ctx.lineTo(25, -7); ctx.lineTo(16, -5); ctx.fill();
    ctx.fillStyle = '#2b1a12'; ctx.beginPath(); ctx.arc(11, -11, 1.9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffff99'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-3, 3, 7, 0.3, 2.7); ctx.stroke();
    ctx.restore();
  }

  function gun(ctx, ax, ay, S) {
    const x = LW / 2, y = LH + 26, a = Math.atan2(ay - y, ax - x);
    ctx.save(); ctx.translate(x - Math.cos(a) * S.recoil * 7, y - Math.sin(a) * S.recoil * 7); ctx.rotate(a);
    ctx.fillStyle = '#1e2c4d'; ctx.beginPath(); ctx.roundRect(0, -9, 58, 18, 6); ctx.fill();
    ctx.fillStyle = '#3e69b8'; ctx.beginPath(); ctx.roundRect(2, -7, 50, 11, 5); ctx.fill();
    ctx.fillStyle = '#ffcf4a'; ctx.beginPath(); ctx.roundRect(50, -8, 9, 16, 3); ctx.fill();
    ctx.restore();
  }
})();
