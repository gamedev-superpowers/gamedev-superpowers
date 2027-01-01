// Two robots jump off the same paper island with the same stick. One can steer in the air, the other is committed.
// The island ahead slides away after takeoff. The fan is every place the steering robot can still reach.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const W = U.W, H = 380, TOP = 282, WIDE = 104, GAP = 205;
  // px and seconds. The jump is slower than Celeste's, and ACCEL keeps its ratio to the length of the jump.
  const JUMP = 430, GRAVITY = 575, RUN = 210, TAKEOFF = 137, ACCEL = 760, AIR = (2 * JUMP) / GRAVITY;
  const STEER = '#ff7a59', FIXED = '#5d6b9e';
  const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by));
  // U.arrow has a small head, which a thick line hides
  const arrow = (ctx, x0, y0, x1, y1, color, w) => { const a = Math.atan2(y1 - y0, x1 - x0), s = w * 2.6, c = Math.cos(a), n = Math.sin(a), bx = x1 - c * s, by = y1 - n * s; ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx, by); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - n * s * 0.8, by + c * s * 0.8); ctx.lineTo(bx + n * s * 0.8, by - c * s * 0.8); ctx.fill(); ctx.lineCap = 'butt'; };
  const ease = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };

  function steer(vx, stick, grip, P, dt) {
    if (!stick && P.release === 'Keeps its speed') return vx;
    return toward(vx, RUN * stick, ACCEL * grip * dt);
  }

  // Left and right edge of what can be reached, from now until the feet are back at island height.
  function reach(b, grip) {
    const rows = [], dt = 0.04;
    let l = b.x, r = b.x, vl = b.vx, vr = b.vx, y = b.y, vy = b.vy;
    rows.push([l, r, y]);
    for (let k = 0; k < 60 && (y < TOP || vy < 0); k++) {
      vl = toward(vl, -RUN, ACCEL * grip * dt); vr = toward(vr, RUN, ACCEL * grip * dt);
      l += vl * dt; r += vr * dt; y += vy * dt + GRAVITY * dt * dt / 2; vy += GRAVITY * dt;
      rows.push([l, r, Math.min(y, TOP)]);
    }
    return rows;
  }

  // ---- paper scenery, painted once ----
  let sky, hills;
  const sheet = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); paint(g); return c; };
  function scenery() {
    sky = sheet(W, H, (g) => {
      const f = g.createLinearGradient(0, 0, 0, H);
      f.addColorStop(0, '#f7b7a3'); f.addColorStop(0.55, '#fbdcb4'); f.addColorStop(1, '#fdf0d2');
      g.fillStyle = f; g.fillRect(0, 0, W, H);
      [[118, '#fff3d255'], [86, '#fff3d277'], [56, '#fff6dd']].forEach(([r, color]) => U.circle(g, 470, 112, r, color));
      const rnd = U.rng(4);
      for (let k = 0; k < 900; k++) { g.fillStyle = k % 2 ? '#ffffff14' : '#8a4b3a0c'; g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1); }
    });
    // three strips of paper clouds that repeat every W
    hills = [['#f3c6b4', 250, 30, 5], ['#f9ddd0', 296, 26, 6], ['#fffaf0', 342, 22, 8]].map(([color, y, r, n], i) => sheet(W, H, (g) => {
      g.shadowColor = '#a8594a55'; g.shadowBlur = 9; g.shadowOffsetY = -3; g.fillStyle = color;
      g.beginPath(); g.rect(-20, y + r * 0.5, W + 40, H);
      for (let k = -1; k <= n; k++) { const q = (k + n) % n, s = r * (1.1 + U.hash(q, i, 3) * 0.9), x = (k + 0.5) * W / n; g.moveTo(x + s, y + 10); g.arc(x, y + 10, s, 0, 7); g.moveTo(x + s * 1.5, y + 18); g.arc(x + s * 0.8, y + 18, s * 0.7, 0, 7); }
      g.fill();
    }));
  }

  function island(ctx, x, w, seed, glow) {
    ctx.save(); ctx.translate(x, TOP);
    ctx.shadowColor = '#7b3d3a66'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 7;
    ctx.fillStyle = '#b5695a'; ctx.beginPath(); ctx.moveTo(-w / 2, 4);
    for (let k = 0; k <= 6; k++) ctx.lineTo(-w / 2 + 8 + (w - 16) * k / 6, 18 + Math.sin(Math.PI * k / 6) * 44 + (k % 2 ? 9 : 0) * (0.6 + U.hash(k, seed)));
    ctx.lineTo(w / 2, 4); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#cf8570'; ctx.beginPath(); ctx.moveTo(-w / 2 + 6, 8); ctx.lineTo(-w / 2 + 16, 24); ctx.lineTo(-4, 46); ctx.lineTo(4, 8); ctx.fill();
    ctx.fillStyle = '#3f9c86'; ctx.beginPath(); ctx.roundRect(-w / 2 - 4, 0, w + 8, 15, 7); ctx.fill();
    for (let k = 0; k < 7; k++) U.circle(ctx, -w / 2 + 6 + (w - 12) * k / 6, 13, 7, '#3f9c86');
    ctx.fillStyle = glow ? '#c9f29b' : '#76c9a0'; ctx.beginPath(); ctx.roundRect(-w / 2 - 2, 0, w + 4, 5, 3); ctx.fill();
    ctx.restore();
  }

  const fresh = (x, name) => ({ name, x, y: TOP, vx: 0, vy: 0, mode: 'ground', run: 0, pop: 1, squash: 0, trail: [], good: 0, all: 0 });

  function next(S, P) {
    const from = S.to, slides = [1, -1, 0.2, 0.8, -0.7];
    S.from = from; S.n++;
    S.to = { x: from.x + WIDE / 2 + GAP + 2, home: from.x + WIDE / 2 + GAP + 2, seed: S.n };
    S.way = slides[S.n % slides.length];
    S.phase = 'ready'; S.t = 0;
  }

  function init(P) {
    const S = { t: 0, clock: 0, n: -1, cam: 0, to: { x: 120, home: 120, seed: 9 }, bots: [fresh(104, 'fixed'), fresh(104, 'steer')], stick: 0, puffs: [], from: null, old: null };
    next(S, P); S.t = -0.3; S.cam = -35;
    return S;
  }

  function update(S, dt, P, I) {
    dt = Math.min(dt, 0.04);
    S.t += dt; S.clock += dt;
    const [fixed, free] = S.bots, edge = S.from.x + WIDE / 2 - 4;
    // the stick
    let stick = 0;
    if (I.auto) {
      if (free.mode === 'air') {
        const left = Math.max(0.06, (-free.vy + Math.sqrt(free.vy * free.vy + 2 * GRAVITY * Math.max(0, TOP - free.y))) / GRAVITY);
        stick = S.t < 0.22 ? TAKEOFF / RUN : clamp((S.to.x - free.x) / left / RUN, -1, 1);
      }
    } else {
      stick = (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0);
      if (!stick && I.mouse.down) stick = clamp((I.mouse.x + S.cam - free.x) / 50, -1, 1);
    }
    S.stick = lerp(S.stick, stick, 1 - Math.exp(-dt * 18));

    if (S.phase === 'ready') {
      for (const b of S.bots) { const u = 1 - Math.exp(-dt * 9), to = S.from.x - (b === free ? 12 : 38); b.run += Math.abs(to - b.x) * u * 0.05; b.x = lerp(b.x, to, u); b.vx = 0; }
      if (S.t > 0.75) S.phase = 'run';
    } else if (S.phase === 'run') {
      for (const b of S.bots) { b.vx = toward(b.vx, TAKEOFF, 600 * dt); b.x += b.vx * dt; b.run += dt * 2.6; }
      fixed.x = lerp(free.x - 26, free.x, ease(1 - (edge - free.x) / 62)); // both leave from the same point
      if (free.x >= edge) {
        S.phase = 'air'; S.t = 0;
        for (const b of S.bots) { b.x = edge; b.vx = TAKEOFF; b.vy = -JUMP; b.mode = 'air'; b.trail = []; b.squash = -0.8; b.all++; U.fx.add(S.puffs, b.x, TOP, 5, { speed: 70, color: '#fffaf0', r: 4, g: -30, life: 0.5 }); }
      }
    } else if (S.phase === 'air') {
      S.to.x = S.to.home + S.way * P.slide * ease((S.t - 0.25) / 0.75);
      for (const b of S.bots) {
        if (b.mode === 'air' || b.mode === 'lost') {
          if (b.mode === 'air') b.vx = steer(b.vx, stick, b === free ? P.control : 0, P, dt);
          if (b === fixed) b.vx = TAKEOFF;
          const before = b.y;
          b.x += b.vx * dt; b.y += b.vy * dt + GRAVITY * dt * dt / 2; b.vy += GRAVITY * dt;
          if (b.mode === 'air') b.trail.push([b.x, b.y]);
          if (b.vy > 0 && before <= TOP && b.y >= TOP && b.mode === 'air') {
            const on = [S.to, S.from].find((i) => Math.abs(b.x - i.x) < WIDE / 2 + 9);
            if (on) { b.y = TOP; b.mode = 'ground'; b.squash = 1; b.vx = 0; if (on === S.to) b.good++; U.fx.add(S.puffs, b.x, TOP, 9, { speed: 90, color: '#fffaf0', r: 4, g: -20, life: 0.6 }); }
            else b.mode = 'lost';
          }
          if (b.mode === 'lost' && b.y > H + 50) { b.mode = 'gone'; U.fx.add(S.puffs, b.x, H - 24, 16, { speed: 170, spread: 2, color: '#fffaf0', r: 7, g: 200, life: 0.9 }); }
        }
      }
      if (S.t > AIR + 0.75) {
        for (const b of S.bots) { if (b.mode !== 'ground' || Math.abs(b.x - S.from.x) < WIDE / 2 + 9) { b.pop = 0; b.x = S.to.x - 20; b.y = TOP; } b.mode = 'ground'; b.vx = 0; b.trail = []; }
        S.old = S.from; next(S, P);
      }
    }
    for (const b of S.bots) { b.squash *= Math.exp(-dt * 8); b.pop = Math.min(1, b.pop + dt * 3); }
    S.cam = lerp(S.cam, S.from.x - 155, 1 - Math.exp(-dt * 4));
    U.fx.step(S.puffs, dt);
  }

  function draw(ctx, S, P) {
    if (!sky) scenery();
    U.clear(ctx, H);
    ctx.drawImage(sky, 0, 0, W, H);
    hills.slice(0, 2).forEach((c, i) => { const o = -(((S.cam * (0.12 + i * 0.2) + S.clock * (3 + i * 3)) % W) + W) % W; ctx.drawImage(c, o, 0, W, H); ctx.drawImage(c, o + W, 0, W, H); });
    const [fixed, free] = S.bots;
    ctx.save(); ctx.translate(-S.cam, 0);
    // everything that can still be reached
    if (P.fan && (free.mode === 'air' || S.phase === 'run')) {
      const b = free.mode === 'air' ? free : { x: S.from.x + WIDE / 2 - 4, y: TOP, vx: TAKEOFF, vy: -JUMP };
      const rows = reach(b, P.control), last = rows[rows.length - 1];
      ctx.globalAlpha = free.mode === 'air' ? 1 : 0.5;
      ctx.beginPath(); rows.forEach(([l, , y], k) => (k ? ctx.lineTo(l, y) : ctx.moveTo(l, y))); for (let k = rows.length - 1; k >= 0; k--) ctx.lineTo(rows[k][1], rows[k][2]); ctx.closePath();
      ctx.fillStyle = '#ff7a5938'; ctx.fill(); ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.strokeStyle = STEER; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(last[0], TOP - 3); ctx.lineTo(last[1], TOP - 3); ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // where the committed jump must come down
    if (fixed.mode === 'air' || S.phase === 'run') {
      const x0 = S.from.x + WIDE / 2 - 4;
      ctx.fillStyle = FIXED;
      for (let t = 0.05; t < AIR; t += 0.07) U.circle(ctx, x0 + TAKEOFF * t, TOP - JUMP * t + GRAVITY * t * t / 2, 2.2, FIXED);
    }
    const t = free.trail; ctx.strokeStyle = STEER; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k < t.length; k++) k ? ctx.lineTo(t[k][0], t[k][1] - 20) : ctx.moveTo(t[k][0], t[k][1] - 20); ctx.globalAlpha = 0.5; ctx.stroke(); ctx.globalAlpha = 1;
    if (S.old) island(ctx, S.old.x, WIDE, S.old.seed);
    island(ctx, S.from.x, WIDE, S.from.seed);
    island(ctx, S.to.x, WIDE, S.to.seed, S.phase === 'air');
    if (S.phase !== 'air' || S.t < 1) { const a = S.phase === 'air' ? 1 - S.t : 1, d = S.way * P.slide; if (Math.abs(d) > 12) { ctx.globalAlpha = 0.75 * a; arrow(ctx, S.to.x - Math.sign(d) * 6, TOP - 22, S.to.x + Math.sign(d) * 42, TOP - 22, '#3f9c86', 4); ctx.globalAlpha = 1; } }
    for (const b of S.bots) {
      if (b.mode === 'gone') continue;
      const air = b.mode !== 'ground', p = ease(b.pop);
      U.hero(ctx, b.x, b.y, { h: 46, sx: (1 + b.squash * 0.22) * p, sy: (1 - b.squash * 0.22) * p, color: b === free ? STEER : FIXED, face: 1, air, run: air || Math.abs(b.vx) < 5 ? undefined : b.run, lean: air && b === free ? S.stick * 0.22 : 0 });
    }
    for (const p of S.puffs) { ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * 0.9; U.circle(ctx, p.x, p.y, p.r, p.color); }
    ctx.globalAlpha = 1;
    // the stick, over the robot it steers
    if (free.mode === 'air') { const y = free.y - 66; ctx.fillStyle = '#4a2f3acc'; ctx.beginPath(); ctx.roundRect(free.x - 24, y - 7, 48, 14, 7); ctx.fill(); U.circle(ctx, free.x + S.stick * 17, y, 6, '#fffaf0'); }
    ctx.restore();
    const o = -(((S.cam * 0.7 + S.clock * 10) % W) + W) % W; ctx.drawImage(hills[2], o, 0, W, H); ctx.drawImage(hills[2], o + W, 0, W, H);
    // score
    [[fixed, 'Committed', FIXED], [free, 'Steers in the air', STEER]].forEach(([b, name, color], i) => {
      const x = i ? 196 : 14, w = i ? 216 : 172, done = b.all - (b.mode === 'air' ? 1 : 0);
      ctx.fillStyle = '#fffaf0ee'; ctx.beginPath(); ctx.roundRect(x, 12, w, 30, 9); ctx.fill();
      U.circle(ctx, x + 16, 27, 6, color);
      U.text(ctx, name, x + 29, 31.5, '#4a2f3a', 13); U.text(ctx, `${b.good} of ${done}`, x + w - 11, 31.5, '#4a2f3a', 13, 'right');
    });
  }

  define('air-control', {
    h: H,
    hint: 'Both robots jump by themselves, and the island ahead slides away after takeoff. Steer in the air to land on it. The fan is everything you can still reach: watch it close as you fall, then set air control to zero.',
    play: { controls: '← →, or hold beside the robot', tap: 'steer' },
    params: [
      { k: 'control', label: 'Air control', min: 0, max: 1, step: 0.05, v: 0.65, unit: '' },
      { k: 'slide', label: 'Island slides by', min: 0, max: 110, step: 10, v: 90, unit: 'px' },
      { k: 'release', label: 'Letting go of the stick', type: 'select', options: ['Stops the robot', 'Keeps its speed'], v: 'Stops the robot' },
      { k: 'fan', label: 'Show what is in reach', type: 'bool', v: true },
    ],
    init, update, draw,
  });
})();
