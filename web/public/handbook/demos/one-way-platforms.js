// Two painters on the same scaffold get the same jumps. Left: a plank is solid whenever the painter falls into it,
// so a jump that came short is pulled up. Right: a plank catches only feet that were above it one step ago.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 380, VW = W / 2, FLOOR = 334, BOX = 24, TALL = 44, THICK = 10, G = 1300, STEP = 1 / 60;
  const planksOf = (P) => [{ x: 52, w: 196, y: FLOOR - P.gap }, { x: 84, w: 196, y: FLOOR - P.gap * 2 }];

  let wall = null;
  function paint() {
    wall = document.createElement('canvas'); wall.width = VW * 2; wall.height = H * 2;
    const c = wall.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#274b5e'; c.fillRect(0, 0, VW, H);
    // the mural: a sun, a whale and two rows of waves
    c.fillStyle = '#f2b65a'; c.beginPath(); c.arc(226, 112, 62, 0, 7); c.fill();
    c.fillStyle = '#f7d48b'; c.beginPath(); c.arc(226, 112, 44, 0, 7); c.fill();
    c.strokeStyle = '#f2b65a'; c.lineWidth = 7; c.lineCap = 'round';
    for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; c.beginPath(); c.moveTo(226 + Math.cos(a) * 74, 112 + Math.sin(a) * 74); c.lineTo(226 + Math.cos(a) * 88, 112 + Math.sin(a) * 88); c.stroke(); }
    c.fillStyle = '#3f7f8c'; c.beginPath(); c.moveTo(0, 214); for (let x = 0; x <= VW; x += 8) c.lineTo(x, 214 + Math.sin(x * 0.045) * 11); c.lineTo(VW, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#e07a5f'; c.beginPath(); c.moveTo(22, 222); c.bezierCurveTo(28, 140, 150, 140, 186, 214); c.bezierCurveTo(206, 212, 214, 196, 208, 176); c.bezierCurveTo(222, 180, 228, 186, 230, 196); c.bezierCurveTo(238, 186, 250, 184, 258, 190); c.bezierCurveTo(248, 226, 220, 262, 150, 264); c.bezierCurveTo(70, 268, 24, 260, 22, 222); c.fill();
    c.fillStyle = '#f4d9c0'; c.beginPath(); c.moveTo(25, 236); c.bezierCurveTo(70, 246, 120, 244, 156, 263); c.bezierCurveTo(70, 268, 30, 262, 25, 236); c.fill();
    c.fillStyle = '#22343f'; c.beginPath(); c.arc(58, 212, 5, 0, 7); c.fill();
    c.fillStyle = '#5aa7a7'; c.beginPath(); c.moveTo(0, 262); for (let x = 0; x <= VW; x += 8) c.lineTo(x, 262 + Math.sin(x * 0.05 + 2) * 9); c.lineTo(VW, H); c.lineTo(0, H); c.fill();
    c.strokeStyle = 'rgba(10,25,35,0.20)'; c.lineWidth = 1;
    for (let y = 0; y < H; y += 12) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(VW, y + 0.5); c.stroke(); for (let x = (y / 12) % 2 ? 0 : 14; x < VW; x += 28) { c.beginPath(); c.moveTo(x + 0.5, y); c.lineTo(x + 0.5, y + 12); c.stroke(); } }
    for (let y = 0; y < H; y += 12) for (let k = 0; k < 12; k++) { const r = U.hash(k, y, 3); c.fillStyle = r > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)'; c.fillRect(k * 28 + ((y / 12) % 2 ? 0 : 14), y, 28, 12); }
    const dim = c.createLinearGradient(0, 0, 0, H); dim.addColorStop(0, 'rgba(12,24,40,0.30)'); dim.addColorStop(1, 'rgba(12,24,40,0.12)'); c.fillStyle = dim; c.fillRect(0, 0, VW, H);
    c.fillStyle = '#56636b'; c.fillRect(0, FLOOR, VW, H); c.fillStyle = '#8b989c'; c.fillRect(0, FLOOR, VW, 4);
  }

  const body = (naive) => ({ naive, x: 160, feet: FLOOR, prev: FLOOR, vy: 0, ground: 'floor', ignored: -1, face: 1, run: 0, stamp: null, squash: 0, short: false, bits: [] });

  function step(S, P, b, planks, input) {
    b.prev = b.feet;
    if (input.jump && b.ground !== null) { b.vy = -Math.sqrt(2 * G * input.jump); b.ground = null; b.stamp = null; b.short = true; }
    if (input.drop && typeof b.ground === 'number') { b.ignored = b.ground; b.ground = null; b.feet += 1; b.prev = b.feet; b.stamp = null; b.short = false; }
    b.x = U.clamp(b.x + input.dir * 130 * STEP, 18, VW - 18);
    if (input.dir) b.face = input.dir;
    b.run = input.dir ? b.run + STEP * 8 : 0;
    b.vy += G * STEP; b.feet += b.vy * STEP;
    const landed = b.ground; b.ground = null;
    planks.forEach((p, k) => {
      const across = b.x + BOX / 2 > p.x && b.x - BOX / 2 < p.x + p.w;
      if (b.ignored === k) { if (!across || b.feet - TALL >= p.y + THICK) b.ignored = -1; return; }
      if (!across || b.ground !== null) return;
      const caught = b.naive
        ? b.vy >= 0 && b.feet >= p.y && b.feet - TALL < p.y + THICK
        : b.prev <= p.y + 0.01 && b.feet >= p.y;
      if (!caught) return;
      if (landed !== k) {
        b.stamp = { from: b.prev, top: p.y, x: b.x, age: 0 }; b.squash = 1;
        U.fx.add(b.bits, b.x, p.y, 12, { speed: 130, spread: 2.6, life: 0.5, color: b.prev > p.y + 1 ? C.bad : '#f2b65a', r: 3 });
      }
      b.feet = p.y; b.vy = 0; b.ground = k; b.ignored = -1;
    });
    if (b.feet >= FLOOR) { if (landed === null) b.squash = 1; b.feet = FLOOR; b.vy = 0; b.ground = 'floor'; b.ignored = -1; }
  }

  // The self-playing round: a jump that comes short, a full one, then down through the planks.
  function pilot(S, P) {
    S.clock += STEP;
    const idle = { dir: 0, jump: 0, drop: false }, due = (at) => S.clock >= at && S.clock - STEP < at;
    if (S.clock < 0.5) return idle;
    if (due(0.5)) return { ...idle, jump: P.jump };
    if (due(3.7)) return { ...idle, jump: P.gap + 30 };
    if (S.clock > 3.7 && S.clock < 4.1) return { ...idle, dir: S.side };
    if (S.clock > 5.3) {
      if (S.pair.every((b) => b.ground === 'floor')) { if (S.clock > 6.7) { S.clock = 0; S.side = -S.side; } return idle; }
      if (S.pair.every((b) => b.ground !== null) && S.clock - S.dropped > 0.8) { S.dropped = S.clock; return { ...idle, drop: true }; }
    } else S.dropped = 0;
    return idle;
  }

  function scene(ctx, S, P, b) {
    ctx.drawImage(wall, 0, 0, VW, H);
    const planks = planksOf(P);
    ctx.fillStyle = 'rgba(8,18,26,0.28)';
    planks.forEach((p) => ctx.fillRect(p.x + 7, p.y + 9, p.w, 12));
    for (const x of [66, 262]) {
      const top = x === 66 ? planks[0].y - 34 : planks[1].y - 34;
      ctx.fillStyle = '#2f3d45'; ctx.fillRect(x - 4, top, 9, FLOOR - top); ctx.fillStyle = '#b9c6c8'; ctx.fillRect(x - 3, top, 3, FLOOR - top);
    }
    ctx.strokeStyle = '#90a0a5'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(67, FLOOR - 4); ctx.lineTo(262, planks[0].y + 14); ctx.stroke(); ctx.lineWidth = 1;
    planks.forEach((p, k) => {
      const held = b.ground === k, skip = b.ignored === k, y = p.y + (held ? b.squash * 3 : 0);
      ctx.globalAlpha = skip ? 0.4 : 1;
      ctx.fillStyle = '#8a5a34'; ctx.fillRect(p.x, y, p.w, THICK);
      ctx.fillStyle = '#e2a865'; ctx.fillRect(p.x, y, p.w, 5);
      ctx.fillStyle = '#f8d9a0'; ctx.fillRect(p.x, y, p.w, 1.5);
      ctx.fillStyle = '#5f3b20'; for (let x = p.x + 24; x < p.x + p.w; x += 28) ctx.fillRect(x, y, 2, THICK);
      if (k === 0) bucket(ctx, p.x + 30, y, '#5aa7a7'); else bucket(ctx, p.x + p.w - 32, y, '#e07a5f');
      ctx.globalAlpha = 1;
    });
    bucket(ctx, 292, FLOOR, '#f2b65a');
    const color = b.naive ? '#ff86b2' : '#74d6a0', press = b.squash * 0.16;
    if (b.stamp && P.feet && b.stamp.age < 3) {
      const { from, top, x } = b.stamp, bad = from > top + 1;
      ctx.globalAlpha = U.clamp((3 - b.stamp.age) * 2, 0, 1);
      if (bad) {
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffb3cf'; ctx.strokeRect(x - BOX / 2, from - TALL, BOX, TALL); ctx.setLineDash([]);
        U.hero(ctx, x, from, { h: TALL, color, face: b.face, air: true, alpha: 0.55 });
        ctx.fillStyle = C.bad; ctx.fillRect(x + 30, top - 12, 5, from - top + 12); ctx.beginPath(); ctx.moveTo(x + 32.5, top - 26); ctx.lineTo(x + 23, top - 11); ctx.lineTo(x + 42, top - 11); ctx.fill();
      }
      ctx.fillStyle = bad ? C.bad : C.good; ctx.fillRect(x - 46, from - 1.5, 92, 3);
      U.tag(ctx, x - 50, bad ? from + 4 : top - 14, 'Feet before', bad ? C.bad : C.good, 'right');
      ctx.globalAlpha = 1;
    }
    for (const p of b.bits) { ctx.globalAlpha = p.life / p.max; U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
    U.hero(ctx, b.x, b.feet + (typeof b.ground === 'number' ? b.squash * 3 : 0), { h: TALL, color, face: b.face, run: b.ground !== null && b.run ? b.run : undefined, air: b.ground === null, sx: 1 + press, sy: 1 - press });
    if (P.feet) { ctx.fillStyle = '#fff6d8'; ctx.fillRect(b.x - 17, b.feet - 1, 34, 2.5); }
  }

  function bucket(ctx, x, y, color) {
    ctx.fillStyle = '#d9dfdd'; ctx.beginPath(); ctx.moveTo(x - 9, y - 16); ctx.lineTo(x + 9, y - 16); ctx.lineTo(x + 7, y); ctx.lineTo(x - 7, y); ctx.fill();
    ctx.fillStyle = '#a9b4b4'; ctx.fillRect(x + 2, y - 14, 5, 13);
    ctx.fillStyle = color; ctx.fillRect(x - 10, y - 18, 20, 4); ctx.fillRect(x - 6, y - 15, 3, 9);
  }

  const verdict = (b) => {
    if (!b.stamp) return b.ground === null ? (b.ignored >= 0 ? 'Ignores this plank until clear' : 'In the air') : b.short ? 'Came short, fell back' : 'On the ground';
    const off = Math.round(b.stamp.from - b.stamp.top);
    return off > 1 ? `Pulled up ${off} px` : 'Landed from above';
  };

  define('one-way-platforms', {
    h: H,
    hint: 'Tap above a robot and both jump to that height. A jump that comes short should fall back, but the left robot is pulled up. Tap below a robot to drop through its plank.',
    play: { controls: 'up, space for a short jump, down, left and right, or tap above or below a robot', tap: 'steer' },
    params: [
      { k: 'jump', label: 'Short jump', min: 30, max: 130, step: 5, v: 65, unit: ' px' },
      { k: 'gap', label: 'Gap between planks', min: 64, max: 104, step: 4, v: 92, unit: ' px' },
      { k: 'feet', label: 'Show where the feet were', type: 'bool', v: true },
    ],
    init: () => ({ left: 0, clock: 0, dropped: 0, side: 1, gap: 0, pair: [body(true), body(false)] }),
    update(S, dt, P, I) {
      S.left = Math.min(S.left + dt, 0.1);
      const planks = planksOf(P), ask = { dir: 0, jump: 0, drop: false };
      if (S.gap !== P.gap) { S.gap = P.gap; for (const b of S.pair) { b.stamp = null; if (typeof b.ground === 'number') { b.feet = planks[b.ground].y; b.prev = b.feet; } } }
      if (!I.auto) {
        S.clock = 5.3; S.dropped = 5;
        if (I.mouse.down || I.mouse.clicked) {
          const b = S.pair[I.mouse.x < VW ? 0 : 1], dx = I.mouse.x % VW - b.x;
          if (I.mouse.clicked) { if (I.mouse.y < b.feet - TALL + 8) ask.jump = U.clamp(b.feet - I.mouse.y, 30, 130); else if (I.mouse.y > b.feet + 2) ask.drop = true; }
          if (Math.abs(dx) > 26) ask.dir = Math.sign(dx);
        } else {
          ask.dir = (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0);
          if (I.pressed.has('ArrowUp') || I.pressed.has('KeyW')) ask.jump = P.gap + 30;
          if (I.pressed.has('Space')) ask.jump = P.jump;
          if (I.pressed.has('ArrowDown') || I.pressed.has('KeyS')) ask.drop = true;
        }
        if (ask.jump || ask.drop) S.ask = { jump: ask.jump, drop: ask.drop };
      }
      while (S.left >= STEP) {
        S.left -= STEP;
        const input = I.auto ? pilot(S, P) : { dir: ask.dir, jump: S.ask?.jump || 0, drop: !!S.ask?.drop };
        S.ask = null;
        for (const b of S.pair) step(S, P, b, planks, input);
      }
      for (const b of S.pair) { b.squash = Math.max(0, b.squash - dt * 5); if (b.stamp) b.stamp.age += dt; U.fx.step(b.bits, dt); }
    },
    draw(ctx, S, P) {
      if (!wall) paint();
      U.pair(ctx, H, S.pair.map((b) => ({ label: b.naive ? 'Solid while falling' : 'Solid if feet were above', good: !b.naive, verdict: verdict(b), verdictGood: b.stamp ? b.stamp.from <= b.stamp.top + 1 : null })),
        (c, w, top, bottom, i) => scene(c, S, P, S.pair[i]));
    },
  });
})();
