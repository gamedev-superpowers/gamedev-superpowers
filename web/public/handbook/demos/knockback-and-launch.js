// Knockback and launch. Three toy animals of different weight take the same hit in a clay meadow.
// Pink dots are the time without control, green dots the time in which the player can steer home again.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, TAU = Math.PI * 2, RAD = Math.PI / 180;
  const HOME = 128, WALL = 590, METER = 40, G = 900;                 // px, px, px per meter, px/s²
  const WALK = 190, GRIP = 1100, AIR = 430, SLIDE = 130;             // px/s, then px/s² on foot, in the air, and sliding while stunned
  const SWING = 0.38, LONGEST = 4.4;                                 // seconds
  const LOST = '#f0487f', FREE = '#1f9d6b', INK = '#3c2f4f';
  const KINDS = [{ name: 'chick', mass: 60, y: 300, r: 17 }, { name: 'pig', mass: 100, y: 334, r: 24 }, { name: 'elephant', mass: 190, y: 374, r: 36 }];

  const clay = (c, x, y, rx, ry, light, dark, roll = 0) => {
    c.save(); c.translate(x, y); c.rotate(roll); c.scale(rx, ry);
    const g = c.createRadialGradient(-0.35, -0.45, 0.05, 0, 0, 1.05); g.addColorStop(0, light); g.addColorStop(1, dark);
    c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fillStyle = g; c.fill(); c.restore();
  };
  const eye = (c, x, y, r, dizzy) => {
    if (dizzy) { c.strokeStyle = INK; c.lineWidth = r * 0.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); }
    else { U.circle(c, x, y, r, INK); U.circle(c, x - r * 0.3, y - r * 0.35, r * 0.35, '#fff'); }
  };
  // Painted with the middle of the body at 0, 0, looking left at the hammer.
  const PAINT = {
    chick(c, z) {
      for (const s of [-5, 6]) { c.fillStyle = '#ef8432'; c.fillRect(s - 1.5, 11, 3, 6); c.beginPath(); c.ellipse(s - 2, 17, 5, 2, 0, 0, TAU); c.fill(); }
      clay(c, 1, 2, 16, 14, '#fff0a0', '#f0b22c'); clay(c, -5, -11, 11, 10.5, '#fff3b0', '#f3bb38'); clay(c, 8, 2, 8, 6, '#ffe27a', '#dd9a22', -0.4);
      c.fillStyle = '#ef8432'; c.beginPath(); c.moveTo(-14, -13); c.lineTo(-23, -9); c.lineTo(-14, -6); c.fill(); eye(c, -8, -13, 2, z);
    },
    pig(c, z) {
      for (const [x, d] of [[-9, 1], [12, 1], [-14, 0], [7, 0]]) clay(c, x, 18, 5, 7, d ? '#e88fa4' : '#ffc4cf', d ? '#c9647f' : '#e5839c');
      c.strokeStyle = '#e5839c'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(27, -4, 4, 2, 7.4); c.stroke();
      clay(c, 3, 1, 25, 18.5, '#ffdbe0', '#e88098'); clay(c, -14, -8, 15, 14, '#ffdfe4', '#ec8ca2');
      clay(c, -8, -22, 5, 7, '#f7a5b6', '#d36b87', 0.4); clay(c, -20, -21, 5, 7, '#ffc4cf', '#dd7892', -0.4); clay(c, -25, -5, 7, 6, '#ffb9c6', '#dd7892');
      c.fillStyle = '#a8485f'; c.fillRect(-29, -7, 2, 4); c.fillRect(-25, -7, 2, 4); eye(c, -18, -12, 2.4, z);
    },
    elephant(c, z) {
      for (const [x, d] of [[-10, 1], [20, 1], [-19, 0], [12, 0]]) { clay(c, x, 25, 9, 12, d ? '#8b98c4' : '#b7c3ea', d ? '#5c689a' : '#7582b8'); }
      c.strokeStyle = '#7582b8'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(38, -8); c.quadraticCurveTo(46, 2, 42, 10); c.stroke();
      clay(c, 7, -2, 34, 26, '#ccd6f7', '#7886bd');
      c.strokeStyle = '#8391c8'; c.lineWidth = 11; c.beginPath(); c.moveTo(-33, -10); c.quadraticCurveTo(-47, 6, -40, 20); c.stroke(); c.strokeStyle = '#a7b4e0'; c.lineWidth = 5; c.beginPath(); c.moveTo(-36, -10); c.quadraticCurveTo(-49, 6, -42, 19); c.stroke();
      clay(c, -22, -15, 20, 19, '#d3dcfa', '#8290c6'); clay(c, -4, -14, 14, 18, '#c0cbf2', '#6b79b2', 0.15); clay(c, -5, -13, 9, 12, '#f6bccb', '#d68fa8', 0.15); eye(c, -29, -18, 2.8, z);
    },
  };
  const sprites = {};
  function sprite(kind, dizzy) {
    return (sprites[kind + dizzy] ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 330; const c = cv.getContext('2d'); c.translate(165, 165); c.scale(3, 3); PAINT[kind](c, dizzy); return cv; })());
  }

  const meadow = (() => { let cv; return () => {
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const c = cv.getContext('2d'); c.scale(2, 2);
    const fill = (y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; };
    fill(0, 270, '#9fd8e8', '#fff1cf'); c.fillRect(0, 0, W, H); clay(c, 470, 86, 30, 30, '#fffbe0', '#ffd978');
    for (const [x, y, s] of [[90, 74, 1], [330, 52, 0.8], [560, 140, 0.7]]) for (const [dx, dy, r] of [[-26, 5, 15], [0, -3, 22], [25, 4, 17]]) clay(c, x + dx * s, y + dy * s, r * s * 1.15, r * s, '#ffffff', '#dcecf2');
    for (const [x, rx, ry, a, b] of [[80, 190, 120, '#b9dcc4', '#8cc0ad'], [420, 250, 100, '#b3d9bd', '#83b9a5'], [630, 160, 140, '#a9d2b4', '#7bb39c'], [250, 190, 62, '#a5d38c', '#74b077']]) { c.save(); c.beginPath(); c.rect(0, 0, W, 290); c.clip(); clay(c, x, 284, rx, ry, a, b); c.restore(); }
    KINDS.forEach(({ y }, i) => { fill(y - 22, y + 30, ['#a9d873', '#98cd68', '#86c060'][i], ['#8dc763', '#7bb658', '#63a04f'][i]); c.beginPath(); c.moveTo(0, H); c.lineTo(0, y - 16); for (let x = 0; x <= W; x += 20) c.lineTo(x, y - 17 + Math.sin(x * 0.021 + i * 2) * 3); c.lineTo(W, H); c.fill(); });
    const r = U.rng(4); for (let k = 0; k < 46; k++) { const x = r() * 560, y = 300 + r() * 92; c.strokeStyle = '#5f9c4c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 3, y - 5); c.lineTo(x, y); c.lineTo(x + 3, y - 6); c.stroke(); if (k % 4 === 0) { U.circle(c, x + 8, y - 4, 2.6, k % 8 ? '#fff' : '#ffb7c8'); U.circle(c, x + 8, y - 4, 1, '#f0b22c'); } }
    // The wall stands across all three rows.
    for (let row = 0; row < 9; row++) for (let k = 0; k < 3; k++) { const x = WALL + 8 + k * 27 - (row % 2) * 12, y = 376 - row * 24; c.beginPath(); c.roundRect(Math.max(WALL, x), y, x < WALL ? 25 - (WALL - x) : 25, 22, 6); fill(y, y + 22, ['#e8b7a0', '#dda58f', '#efc4ac'][(row * 2 + k) % 3], '#b97767'); c.fill(); }
    return cv;
  }; })();

  function home(S) { S.t = 0; S.hit = false; S.done = 0; S.bodies.forEach((b) => Object.assign(b, { x: HOME, h: 0, vx: 0, vy: 0, stun: 0, angle: 0, spin: 0, squash: 0, path: [], tick: 0, far: 0, lost: 0, air: false, calm: false, flown: 0 })); }
  function aim(S, P, I) { const a = I.auto ? [[P.angle, P.power], [68, 520], [14, 430]][S.round % 3] : [P.angle, P.power]; S.angle = a[0]; S.power = a[1]; }
  // Moves the slider of the page too, so that the arrow and the slider always say the same.
  function set(S, P, k, value) { if (P[k] === value) return; P[k] = value; const field = S.canvas?.closest?.('.demo')?.querySelector(`[data-k="${k}"]`); if (field) { field.value = value; field.dispatchEvent(new Event('input', { bubbles: true })); } }

  function puff(S, x, y, n, color) { for (let k = 0; k < n; k++) { const a = -Math.PI * S.rng(); S.fx.push({ x, y, vx: Math.cos(a) * 90 * S.rng(), vy: Math.sin(a) * 70, r: 3 + S.rng() * 5, life: 0.45, color }); } }

  define('knockback-and-launch', {
    h: H,
    tip: 'Drag to aim the hit',
    hint: 'Drag from the animals to set the angle and the strength, and let go to hit. Pink dots: no control. Green dots: the player steers again. Then switch off "Keep the push" to see walking code erase it.',
    params: [
      { k: 'angle', label: 'Launch angle', min: 0, max: 85, step: 1, v: 42, unit: '°' },
      { k: 'power', label: 'Strength', min: 150, max: 600, step: 10, v: 480, unit: '' },
      { k: 'stun', label: 'Hit stun', min: 0, max: 1.5, step: 0.05, v: 0.7, unit: ' s' },
      { k: 'keep', label: 'Keep the push', type: 'bool', v: true },
    ],
    init: (P) => { const S = { time: 0, round: 0, rng: U.rng(3), fx: [], angle: P?.angle ?? 42, power: P?.power ?? 480, drag: false, bodies: KINDS.map((k) => ({ k })) }; home(S); return S; },
    update(S, dt, P, I) {
      S.time += dt;
      const m = I.mouse;
      if (!I.auto && m.down) {
        if (!S.drag) home(S);
        S.drag = true;
        const dx = m.x - HOME, dy = KINDS[1].y - 24 - m.y;
        set(S, P, 'angle', Math.round(U.clamp(Math.atan2(dy, dx) / RAD, 0, 85))); set(S, P, 'power', Math.round(U.clamp(Math.hypot(dx, dy) * 2.4, 150, 600) / 10) * 10);
      } else if (S.drag) { S.drag = false; S.t = SWING * 0.55; }
      if (!S.hit) aim(S, P, I);
      if (!S.drag) S.t += dt;

      if (!S.hit && S.t >= SWING) {
        S.hit = true;
        for (const b of S.bodies) {
          // An impulse: the same push gives a heavy body less speed.
          const v = S.power * 100 / b.k.mass;
          b.vx += Math.cos(S.angle * RAD) * v; b.vy += Math.sin(S.angle * RAD) * v;
          b.stun = P.stun; b.squash = 1; b.spin = v / 75; b.air = b.vy > 30; puff(S, b.x - b.k.r, b.k.y - b.k.r, 7, '#fff6d8');
        }
      }
      if (S.hit) for (const b of S.bodies) {
        const stunned = b.stun > 0, wish = b.calm && Math.abs(HOME - b.x) < 5 ? 0 : Math.sign(HOME - b.x);
        b.stun -= dt; b.flown += dt; if (stunned) b.lost += Math.min(dt, b.stun + dt);
        if (!P.keep) { b.vx = -Math.sign(b.x - HOME + 26) * 40; b.stun = 0; } // the bug: the stick writes the velocity, whatever it was
        else if (stunned) { if (!b.air) b.vx -= Math.sign(b.vx) * Math.min(Math.abs(b.vx), SLIDE * dt); }
        else { const rate = (b.air ? AIR : GRIP) * dt; b.vx += U.clamp(wish * WALK - b.vx, -rate, rate); b.calm = true; }
        b.vy -= b.air ? G * dt : 0; b.x += b.vx * dt; b.h += b.vy * dt;
        if (b.x > WALL - b.k.r) { b.x = WALL - b.k.r; if (b.vx > 60) { puff(S, WALL - 4, b.k.y - b.h - b.k.r, 9, '#f3d2bd'); b.squash = -1; } b.vx *= -0.5; }
        if (b.calm && !b.air && wish && Math.sign(HOME - b.x) !== wish) { b.x = HOME; b.vx = 0; }
        if (b.air && b.h <= 0) {
          b.h = 0; puff(S, b.x, b.k.y, Math.min(8, 2 + (-b.vy / 90) | 0), '#e9f3c6');
          if (stunned && b.vy < -150) { b.vy *= -0.34; b.squash = 0.5; } else { b.air = false; b.vy = 0; b.squash = 0.35; }
        }
        b.far = Math.max(b.far, b.x - HOME);
        b.squash *= Math.exp(-9 * dt);
        if (b.stun > 0 && (b.air || Math.abs(b.vx) > 20)) b.angle += b.spin * dt; else { b.angle = Math.atan2(Math.sin(b.angle), Math.cos(b.angle)) * Math.exp(-12 * dt); }
        b.tick -= dt; const back = b.calm && !b.air;
        if (b.tick <= 0 && !back && b.path.length < 70) { b.tick = 0.05; b.path.push([b.x, b.k.y - b.h - b.k.r, b.stun > 0]); }
      }
      for (const p of S.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      S.fx = S.fx.filter((p) => p.life > 0);
      const rest = S.hit && S.bodies.every((b) => !b.air && b.stun <= 0 && Math.abs(b.x - HOME) < 40);
      S.done = rest ? S.done + dt : 0;
      if (S.done > 0.45 && S.t > 1.5 || S.t > LONGEST + P.stun) { S.round++; home(S); }
    },
    draw(ctx, S, P) {
      S.canvas = ctx.canvas;
      U.clear(ctx, H);
      ctx.drawImage(meadow(), 0, 0, W, H);
      const a = S.angle * RAD, ux = Math.cos(a), uy = -Math.sin(a);
      for (const b of S.bodies) { // the back row first
        const { name, r, y } = b.k, low = U.clamp(1 - b.h / 260, 0.3, 1);
        b.path.forEach(([x, py, lost], i) => { U.circle(ctx, x, py, 5, '#ffffffcc'); U.circle(ctx, x, py, 3.6, lost ? LOST : FREE); });
        ctx.fillStyle = `rgba(40,70,50,${0.34 * low})`; ctx.beginPath(); ctx.ellipse(b.x, y + 1, r * 1.25 * low, 5 * low, 0, 0, TAU); ctx.fill();
        if (S.hit && b.far > 12) { // how far the hit carried it
          const x = HOME + b.far; ctx.fillStyle = '#7b5240'; ctx.fillRect(x - 1.5, y - 24, 3, 26); ctx.fillStyle = '#fff8e6'; ctx.beginPath(); ctx.roundRect(x - 22, y - 32, 44, 17, 4); ctx.fill(); U.text(ctx, `${(b.far / METER).toFixed(1)} m`, x, y - 19, INK, 12, 'center');
        }
        const dizzy = S.hit && b.stun > 0, step = S.hit && !dizzy && !b.air && Math.abs(b.vx) > 20 ? Math.abs(Math.sin(S.time * 14)) * 3 : 0;
        const py = y - b.h - r, size = 110, sx = 1 - Math.abs(b.squash) * 0.28 * (b.squash < 0 ? 1.4 : 1), idle = Math.sin(S.time * 3 + r) * 0.015;
        if (py < -r) { U.tag(ctx, b.x, 30, `${Math.round((b.h + r) / METER)} m up`, LOST); ctx.fillStyle = LOST; ctx.beginPath(); ctx.moveTo(b.x, 4); ctx.lineTo(b.x - 7, 14); ctx.lineTo(b.x + 7, 14); ctx.fill(); }
        ctx.save(); ctx.translate(b.x, py - step); ctx.rotate(b.angle); ctx.scale(sx, (2 - sx) * (1 + idle)); ctx.drawImage(sprite(name, dizzy), -size / 2, -size / 2, size, size); ctx.restore();
        if (dizzy && py > -r) { // what is left of the stun
          const ry = py - r - 15; ctx.lineWidth = 5; ctx.strokeStyle = '#ffffffb0'; ctx.beginPath(); ctx.arc(b.x, ry, 8, 0, TAU); ctx.stroke(); ctx.strokeStyle = LOST; ctx.beginPath(); ctx.arc(b.x, ry, 8, -Math.PI / 2, -Math.PI / 2 + TAU * b.stun / Math.max(0.05, P.stun)); ctx.stroke();
        }
        // The mallet comes along the launch angle and stops where it lands.
        const u = S.t / SWING, back = S.hit ? 0 : u < 0.55 ? 26 + 30 * Math.sin(u / 0.55 * Math.PI / 2) : 56 * (1 - ((u - 0.55) / 0.45) ** 2), gone = S.hit ? U.clamp((S.t - SWING - 0.12) / 0.25, 0, 1) : 0;
        if (gone < 1) {
          ctx.save(); ctx.globalAlpha = 1 - gone; ctx.translate(HOME - ux * (back + r + 9), y - r - uy * (back + r + 9)); ctx.rotate(Math.atan2(uy, ux));
          const s = 0.5 + r / 50; ctx.scale(s, s);
          ctx.fillStyle = '#a8683f'; ctx.beginPath(); ctx.roundRect(-10, -50, 7, 50, 3); ctx.fill();
          const g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#ff8f78'); g.addColorStop(1, '#b93a4c'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-22, -14, 31, 28, 6); ctx.fill(); ctx.fillStyle = '#ffe7c2'; ctx.fillRect(-18, -14, 5, 28); ctx.fillRect(1, -14, 5, 28); ctx.restore();
        }
      }
      for (const p of S.fx) { ctx.globalAlpha = U.clamp(p.life * 2, 0, 1); U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;

      if (!S.hit) { const long = S.power / 2.4, x = HOME, y = KINDS[1].y - 24; ctx.save(); ctx.translate(x, y); ctx.rotate(-a); ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(long - 20, -4); ctx.lineTo(long - 20, -13); ctx.lineTo(long, 0); ctx.lineTo(long - 20, 13); ctx.lineTo(long - 20, 4); ctx.lineTo(0, 3); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.fillStyle = INK; ctx.fill(); ctx.restore(); U.tag(ctx, x + ux * long + 24, y + uy * long - 14, `${S.angle}°`, C.yellow); }
      U.panel?.(ctx, 10, 10, U.phone ? 296 : 222, 28);
      U.circle(ctx, 26, 24, 5, LOST); U.text(ctx, P.keep ? 'no control' : 'push erased by walking', 37, 28, C.ink, 12); if (P.keep) { U.circle(ctx, U.phone ? 160 : 124, 24, 5, FREE); U.text(ctx, 'steering again', U.phone ? 171 : 135, 28, C.ink, 12); }
    },
  });
})();
