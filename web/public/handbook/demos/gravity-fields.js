// Small garden planets and one long log hang in the sky. A robot runs around them and jumps from one to the next.
// One function answers "which way is down here", and everything else (feet, jump, landing) asks it.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const METER = 20, TICK = 1 / 240, TALL = 42; // px per meter, s, px
  const MODES = ['Nearest body wins', 'Add all of them', 'One down for all'];
  // A body is a line with a thickness: a planet has no length, the log has one.
  const BODIES = [
    { x: 148, y: 250, r: 62, half: 0, tilt: 0, skin: ['#8fd06a', '#4f9a55', '#b5794d', '#8a5638'], kind: 'grove' },
    { x: 322, y: 116, r: 42, half: 0, tilt: 0, skin: ['#ffffff', '#c6dcf2', '#8fa9d6', '#6b82b8'], kind: 'snow' },
    { x: 478, y: 270, r: 36, half: 66, tilt: -0.32, skin: ['#ffd98a', '#f0ae5c', '#d8805a', '#aa5950'], kind: 'log' },
  ];

  // Nearest point on the body's line, the way out from it, and how far the surface is.
  function near(b, x, y) {
    const ax = Math.cos(b.tilt), ay = Math.sin(b.tilt), along = clamp((x - b.x) * ax + (y - b.y) * ay, -b.half, b.half);
    const px = b.x + ax * along, py = b.y + ay * along, dx = x - px, dy = y - py, d = Math.hypot(dx, dy) || 1e-6;
    return { nx: dx / d, ny: dy / d, gap: d - b.r };
  }
  function gravityAt(bodies, x, y, mode, pull) {
    if (mode === 2) return [0, pull];
    if (mode === 1) {
      let gx = 0, gy = 0;
      for (const b of bodies) { const n = near(b, x, y), k = pull * (b.r / (b.r + Math.max(0, n.gap))) ** 2; gx -= n.nx * k; gy -= n.ny * k; }
      return [gx, gy];
    }
    let best = null; for (const b of bodies) { const n = near(b, x, y); if (!best || n.gap < best.gap) best = n; }
    return [-best.nx * pull, -best.ny * pull];
  }

  // One step of the runner. The same code runs ahead of time when the robot picks a moment to jump.
  function move(m, bodies, mode, pull, speed) {
    const [gx, gy] = gravityAt(bodies, m.x, m.y, mode, pull); m.gx = gx; m.gy = gy;
    m.vx += gx * TICK; m.vy += gy * TICK; m.x += m.vx * TICK; m.y += m.vy * TICK;
    const g = Math.hypot(gx, gy) || 1e-6, ux = -gx / g, uy = -gy / g; m.on = -1;
    for (let k = 0; k < bodies.length; k++) {
      const n = near(bodies[k], m.x, m.y); if (n.gap > 0.25) continue;
      const out = m.vx * n.nx + m.vy * n.ny;
      if (n.gap < 0) { m.x -= n.nx * n.gap; m.y -= n.ny * n.gap; }
      if (out <= 0) { m.vx -= n.nx * out; m.vy -= n.ny * out; }
      // A floor is only a floor when it faces up, and up is the opposite of this gravity.
      if (out < 30 && n.nx * ux + n.ny * uy > 0.55) {
        m.on = k; const tx = -n.ny * m.dir, ty = n.nx * m.dir, slip = speed - (m.vx * tx + m.vy * ty); m.vx += tx * slip; m.vy += ty * slip;
      }
    }
  }
  const leap = (m, power) => { const g = Math.hypot(m.gx, m.gy) || 1; m.vx -= m.gx / g * power; m.vy -= m.gy / g * power; m.on = -1; };
  const ghost = {};
  function lands(S, mode, pull, speed, power) {
    Object.assign(ghost, S.man); leap(ghost, power);
    for (let k = 0; k < 400; k++) { move(ghost, S.bodies, mode, pull, speed); if (k > 20 && ghost.on >= 0) return ghost.on; if (ghost.x < 10 || ghost.x > W - 10 || ghost.y < 10 || ghost.y > H) return -1; }
    return -1;
  }

  function spawn(S) {
    const b = S.bodies[0]; S.man = { x: b.x, y: b.y - b.r - 50, vx: 0, vy: 0, gx: 0, gy: 1, on: -1, dir: 1 }; S.lean = 0; S.home = -1; S.since = 0; S.trail.length = 0;
  }
  const starAt = (S, s) => { const b = S.bodies[s.body], a = s.a, ax = Math.cos(b.tilt), ay = Math.sin(b.tilt), side = Math.sign(Math.cos(a)) * b.half, x = Math.cos(a) * (b.r + 24) + side, y = Math.sin(a) * (b.r + 24); return [b.x + x * ax - y * ay, b.y + x * ay + y * ax]; };

  let sky;
  function heavens() {
    sky = document.createElement('canvas'); sky.width = W * 2; sky.height = H * 2; const c = sky.getContext('2d'), random = U.rng(8); c.scale(2, 2);
    const wash = c.createLinearGradient(0, 0, 0, H); wash.addColorStop(0, '#2b2a63'); wash.addColorStop(0.55, '#6a4b92'); wash.addColorStop(1, '#d9788f'); c.fillStyle = wash; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 26; k++) { const x = random() * W, y = H * (0.45 + random() * 0.6), r = 50 + random() * 90, puff = c.createRadialGradient(x, y, 0, x, y, r); puff.addColorStop(0, '#ffc2a81f'); puff.addColorStop(1, '#ffc2a800'); c.fillStyle = puff; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let k = 0; k < 110; k++) { c.globalAlpha = 0.25 + random() * 0.6; U.circle(c, random() * W, random() * H * 0.8, 0.5 + random() * 1.1, '#fff3dc'); }
  }

  function outline(ctx, b, r) { ctx.beginPath(); ctx.arc(b.half, 0, r, -Math.PI / 2, Math.PI / 2); ctx.arc(-b.half, 0, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); }
  function tree(ctx, size, kind) {
    ctx.fillStyle = '#7d4d3a'; ctx.fillRect(-2, -size * 0.5, 4, size * 0.5 + 3);
    if (kind === 'snow') { for (let k = 0; k < 3; k++) { const y = -size * (0.25 + k * 0.25), w = size * (0.36 - k * 0.08); ctx.fillStyle = k === 2 ? '#ffffff' : '#5d9fa8'; ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.lineTo(0, y - size * 0.42); ctx.fill(); } return; }
    const leaf = kind === 'log' ? ['#d8607a', '#f58f95'] : ['#2f8a63', '#5cc07a'];
    U.circle(ctx, 0, -size * 0.66, size * 0.34, leaf[0]); U.circle(ctx, -size * 0.07, -size * 0.74, size * 0.23, leaf[1]);
  }
  function body(ctx, b, hot) {
    const [grass, edge, soil, deep] = b.skin;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.tilt);
ctx.fillStyle = hot ? '#fff1b81c' : '#fff1d80e'; for (const more of [8, 17, 27]) { outline(ctx, b, b.r + more); ctx.fill(); }
    // Trees stand on the surface, each with its own up.
    const spots = b.half ? [[-40, 1], [34, 1], [8, -1]] : b.kind === 'snow' ? [[0.5], [2.5], [4.1]] : [[0.3], [1.9], [3.1], [4.9]];
    spots.forEach((s, k) => { ctx.save(); if (b.half) { ctx.translate(s[0], -b.r * s[1]); if (s[1] < 0) ctx.rotate(Math.PI); } else { ctx.rotate(s[0]); ctx.translate(0, -b.r); } tree(ctx, 20 + (k * 7) % 11, b.kind); ctx.restore(); });
    outline(ctx, b, b.r); ctx.fillStyle = edge; ctx.fill();
    outline(ctx, b, b.r - 2); ctx.fillStyle = grass; ctx.fill();
    outline(ctx, b, b.r - 9); ctx.fillStyle = soil; ctx.fill(); ctx.save(); ctx.clip();
    ctx.rotate(-b.tilt); const shade = ctx.createLinearGradient(-b.r, -b.r, b.r * 0.8, b.r); shade.addColorStop(0.25, deep + '00'); shade.addColorStop(1, deep); ctx.fillStyle = shade; ctx.fillRect(-160, -120, 320, 240); ctx.rotate(b.tilt);
    for (let k = 0; k < 9; k++) { const x = (U.hash(k, b.r) - 0.5) * 2 * (b.r + b.half), y = (U.hash(k, b.r, 2) - 0.5) * 2 * b.r, r = 3 + U.hash(k, b.r, 5) * 6; U.circle(ctx, x, y + 1.5, r, '#ffffff2e'); U.circle(ctx, x, y, r, deep + 'b0'); }
    ctx.restore(); ctx.restore();
  }

  define('gravity-fields', {
    h: H,
    hint: 'Jump from one little world to the next, or drag a world somewhere else. The darts show which way is down in every place. Try one down for all, or run too fast for a small planet to hold you.',
    play: { controls: 'Space or a tap to jump, drag a planet to move it', tap: 'Space' },
    params: [
      { k: 'mode', label: 'Which way is down', type: 'select', options: MODES, v: MODES[0] },
      { k: 'speed', label: 'Running speed', min: 2, max: 12, step: 0.5, v: 5.5, unit: ' m/s' },
      { k: 'pull', label: 'Gravity', min: 8, max: 40, step: 1, v: 20, unit: ' m/s²' },
      { k: 'darts', label: 'Show which way is down', type: 'bool', v: true },
    ],
    init: () => {
      const S = { t: 0, due: 0, got: 0, trail: [], bits: [], drag: -1, look: 0, lost: 0, bodies: BODIES.map((b) => ({ ...b })), stars: [] };
      BODIES.forEach((b, k) => { for (let n = 0; n < 3; n++) S.stars.push({ body: k, a: n / 3 * TAU + 0.5 + k, back: 0 }); });
      spawn(S); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; const mode = Math.max(0, MODES.indexOf(P.mode)), pull = P.pull * METER, speed = P.speed * METER, { mouse } = I, { man } = S;
      U.fx.step(S.bits, dt);
      if (!I.auto && mouse.clicked) { S.drag = -1; S.bodies.forEach((b, k) => { if (near(b, mouse.x, mouse.y).gap < 8) S.drag = k; }); if (S.drag >= 0) { S.holdX = S.bodies[S.drag].x - mouse.x; S.holdY = S.bodies[S.drag].y - mouse.y; } }
      const held = S.drag >= 0;
      if (!mouse.down || I.auto) S.drag = -1;
      if (S.drag >= 0) {
        const b = S.bodies[S.drag], was = [b.x, b.y], tx = clamp(mouse.x + S.holdX, b.r + b.half * 0.9 + 20, W - b.r - b.half * 0.9 - 20), ty = clamp(mouse.y + S.holdY, b.r + 40, H - b.r - 40), k = 1 - Math.exp(-14 * dt);
        b.x = lerp(b.x, tx, k); b.y = lerp(b.y, ty, k);
        for (const o of S.bodies) if (o !== b) { const n = near(o, b.x, b.y), room = b.r + b.half * 0.7 + 14 - n.gap; if (room > 0) { b.x += n.nx * room; b.y += n.ny * room; } }
        if (man.on === S.drag) { man.x += b.x - was[0]; man.y += b.y - was[1]; }
      }
      if (S.lost > 0) { S.lost -= dt; if (S.lost <= 0) { spawn(S); U.fx.add(S.bits, S.man.x, S.man.y, 16, { color: '#fff1b8', g: 0, life: 0.6 }); } return; }

      // Jump about one body length higher than the widest gap, whatever the gravity is.
      const power = Math.sqrt(2 * pull * 74); let jump = (I.pressed.has('Space') || I.pressed.has('ArrowUp')) && !(mouse.clicked && held);
      if (I.pressed.has('ArrowLeft')) man.dir = -1; if (I.pressed.has('ArrowRight')) man.dir = 1;
      S.since += dt; S.look -= dt;
      if (I.auto && man.on >= 0 && S.since > 1.1 && S.look <= 0) { S.look = 0.03; const to = lands(S, mode, pull, speed, power); jump = to >= 0 && to !== man.on; if (!jump && S.since > 6) jump = true; }
      if (jump && (man.on >= 0 || S.since < 0.1)) { leap(man, power); S.since = 0; U.fx.add(S.bits, man.x, man.y, 7, { color: '#fff3dc', g: 0, speed: 70 }); }
      S.due = Math.min(S.due + dt, 0.05);
      const before = man.on;
      while (S.due >= TICK) { S.due -= TICK; move(man, S.bodies, mode, pull, speed); if (man.on >= 0) S.ground = S.t; }
      if (before < 0 && man.on >= 0 && S.since > 0.3) { S.since = 0; S.land = S.t; U.fx.add(S.bits, man.x, man.y, 8, { color: S.bodies[man.on].skin[0], g: 0, speed: 80 }); }
      // The body turns at most 540 degrees a second, so a new down never snaps it round in one frame.
      const want = Math.atan2(-man.gx, man.gy); let turn = (want - S.lean) % TAU; if (turn > Math.PI) turn -= TAU; if (turn < -Math.PI) turn += TAU; S.lean += clamp(turn, -9.4 * dt, 9.4 * dt);
      S.trail.push(man.x, man.y); if (S.trail.length > 120) S.trail.splice(0, 2);
      for (const s of S.stars) { if (s.back > 0) { s.back -= dt; continue; } const [x, y] = starAt(S, s), g = Math.hypot(man.gx, man.gy) || 1; if (Math.hypot(x - man.x + man.gx / g * 16, y - man.y + man.gy / g * 16) < 24) { s.back = 7; S.got++; U.fx.add(S.bits, x, y, 14, { color: '#ffe27a', g: 0, life: 0.6 }); } }
      if (man.x < -50 || man.x > W + 50 || man.y < -70 || man.y > H + 50) S.lost = 0.5;
    },
    draw(ctx, S, P, w, h, I) {
      if (!sky) heavens(); ctx.drawImage(sky, 0, 0, W, H);
      const mode = Math.max(0, MODES.indexOf(P.mode)), { man } = S;
      if (P.darts) for (let y = 18; y < H; y += 29) for (let x = 16 + (y % 2) * 14; x < W; x += 29) {
        let gap = 1e9, who = 0; S.bodies.forEach((b, k) => { const n = near(b, x, y); if (n.gap < gap) { gap = n.gap; who = k; } }); if (gap < 5) continue;
        const [gx, gy] = gravityAt(S.bodies, x, y, mode, 1), g = Math.hypot(gx, gy), size = mode === 1 ? clamp(g * 1.6, 0.12, 1) : 1, a = Math.atan2(gy, gx), flow = Math.sin(S.t * 4 + gap * 0.07) * 1.5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.translate(flow, 0); ctx.scale(size, size); ctx.globalAlpha = clamp(0.95 - gap / 210, 0.35, 0.9);
        ctx.fillStyle = mode ? '#fff1d8' : ['#c8f59a', '#d8ecff', '#ffd68a'][who]; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -4); ctx.lineTo(-2.5, 0); ctx.lineTo(-5, 4); ctx.fill(); ctx.restore();
      }
      S.bodies.forEach((b, k) => body(ctx, b, S.drag === k || man.on === k));
      for (const s of S.stars) { if (s.back > 0) continue; const [x, y] = starAt(S, s), r = 8 + Math.sin(S.t * 4 + s.a * 3); ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + S.t * 0.8, q = k % 2 ? r * 0.48 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = '#ffe27a'; ctx.fill(); ctx.strokeStyle = '#c9783f'; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.lineCap = 'round'; for (let k = 2; k < S.trail.length; k += 2) { ctx.strokeStyle = '#fff6dc'; ctx.globalAlpha = k / S.trail.length * 0.5; ctx.lineWidth = k / S.trail.length * 5; ctx.beginPath(); ctx.moveTo(S.trail[k - 2], S.trail[k - 1]); ctx.lineTo(S.trail[k], S.trail[k + 1]); ctx.stroke(); } ctx.globalAlpha = 1; ctx.lineCap = 'butt';
      if (S.lost <= 0) {
        const squash = clamp(1 - (S.t - (S.land ?? -9)) * 6, 0, 1) * 0.22, air = S.t - (S.ground ?? 0) > 0.06;
        ctx.save(); ctx.translate(man.x, man.y); ctx.rotate(S.lean); ctx.scale(1 + squash, 1 - squash); U.hero(ctx, 0, 1, { h: TALL, color: C.info, face: man.dir, run: air ? undefined : S.t * P.speed * 2.1, air }); ctx.restore();
        if (P.darts) { const g = Math.hypot(man.gx, man.gy) || 1, x = man.x - man.gx / g * 18, y = man.y - man.gy / g * 18; U.arrow(ctx, x, y, x + man.gx / g * 46, y + man.gy / g * 46, '#fff', 3.5); U.arrow(ctx, x, y, x + man.gx / g * 46, y + man.gy / g * 46, '#ff5a7a', 2); }
      }
      for (const p of S.bits) { ctx.globalAlpha = p.life / p.max; U.circle(ctx, p.x, p.y, p.r + 1, p.color); } ctx.globalAlpha = 1;
      // What a round body needs to hold a runner: speed squared over radius.
      const on = man.on >= 0 ? S.bodies[man.on] : S.bodies[S.home] || S.bodies[0]; if (man.on >= 0) S.home = man.on;
      const need = P.speed ** 2 / (on.r / METER), ok = need <= P.pull;
      const label = ok ? `Needs ${need.toFixed(0)} m/s² to hold on, has ${P.pull}` : `Needs ${need.toFixed(0)}, has ${P.pull}: too fast`;
      if (mode === 0) { ctx.font = U.font(13, 600); const wide = ctx.measureText(label).width + 24; ctx.fillStyle = '#241f4ecc'; ctx.beginPath(); ctx.roundRect(12, h - 36, wide, 25, 12); ctx.fill(); U.text(ctx, label, 24, h - 19, ok ? '#fff1d8' : '#ffb3a8', 12.3); }
      if (!I.auto) U.text(ctx, `★ ${S.got}`, W - 16, 28, '#ffe27a', 17, 'right');
    },
  });
})();
