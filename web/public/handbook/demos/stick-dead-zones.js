// One worn stick steers three penguins on three ponds. They differ only in the dead zone, and the ice keeps the path each one took:
// without one the penguin creeps while nobody steers, and a dead zone for each axis cuts straight edges into a round sweep.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 410;
  const SIDE = 200, TOP = 36, LEFT = [12, 220, 428], HALF = SIDE / 2 - 26;
  const STICK = { x: 320, y: 326, r: 58 }, OUTER = 0.95, SPEED = 170; // SPEED: pixels a second at full tilt
  const REST = 0.5, SWEEP = 3.2, WAIT = 2.9, CLEAN = 0.6, KEEP = 7;   // seconds
  const NAMES = ['No dead zone', 'Each axis alone', 'Round and scaled'], SHORT = ['None', 'Each axis', 'Round'], SCARF = ['#ef6f8e', '#f2b441', '#46b98a'];

  const ZONES = [
    (x, y) => [x, y],
    (x, y, P) => [Math.abs(x) < P.inner ? 0 : x, Math.abs(y) < P.inner ? 0 : y],
    (x, y, P) => {
      const m = Math.hypot(x, y); if (m <= P.inner) return [0, 0];
      const t = Math.pow(Math.min((m - P.inner) / (OUTER - P.inner), 1), P.curve);
      return [x / m * t, y / m * t];
    },
  ];

  let snow;
  function paint() {
    snow = document.createElement('canvas'); snow.width = W * 2; snow.height = H * 2;
    const c = snow.getContext('2d'), rnd = U.rng(8); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#dfeaf6'); g.addColorStop(1, '#b9cde6');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { c.fillStyle = rnd() < 0.5 ? '#ffffffaa' : '#9fb9d855'; c.beginPath(); c.arc(rnd() * W, rnd() * H, 0.6 + rnd() * 1.6, 0, 7); c.fill(); }
    for (const x of LEFT) {
      const edge = (o) => { c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, q = Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), r = (SIDE / 2 - 3 + o) / Math.pow(q, 0.2) + U.noise1(i % 60 * 0.5 + x, 2) * 2; c.lineTo(x + SIDE / 2 + Math.cos(a) * r, TOP + SIDE / 2 + Math.sin(a) * r); } c.closePath(); };
      c.fillStyle = '#ffffff'; c.shadowColor = '#6d8fb877'; c.shadowBlur = 8; c.shadowOffsetY = 3; edge(3); c.fill(); c.shadowColor = 'transparent';
      const ice = c.createLinearGradient(x, TOP, x + SIDE, TOP + SIDE); ice.addColorStop(0, '#4f9fc4'); ice.addColorStop(0.5, '#3a86b3'); ice.addColorStop(1, '#2c6d9c');
      c.fillStyle = ice; edge(-4); c.fill();
      c.save(); edge(-4); c.clip(); c.strokeStyle = '#ffffff1c'; c.lineWidth = 9;
      for (let k = 0; k < 4; k++) { const q = x + 10 + k * 62 + rnd() * 20; c.beginPath(); c.moveTo(q, TOP); c.lineTo(q - 70, TOP + SIDE); c.stroke(); }
      c.restore();
    }
    // the controller
    c.shadowColor = '#35507a88'; c.shadowBlur = 16; c.shadowOffsetY = 6;
    const b = c.createLinearGradient(0, 255, 0, H); b.addColorStop(0, '#47506b'); b.addColorStop(1, '#2b3147');
    c.fillStyle = b; c.beginPath(); c.moveTo(118, 300); c.bezierCurveTo(140, 246, 240, 254, 320, 254); c.bezierCurveTo(400, 254, 500, 246, 522, 300); c.bezierCurveTo(540, 350, 560, 400, 556, 440); c.lineTo(84, 440); c.bezierCurveTo(80, 400, 100, 350, 118, 300); c.fill();
    c.shadowColor = 'transparent'; c.strokeStyle = '#ffffff24'; c.lineWidth = 2; c.beginPath(); c.moveTo(130, 292); c.bezierCurveTo(156, 250, 240, 257, 320, 257); c.bezierCurveTo(400, 257, 484, 250, 510, 292); c.stroke();
    c.fillStyle = '#1d2233'; c.beginPath(); c.roundRect(160, 319, 62, 20, 5); c.roundRect(181, 298, 20, 62, 5); c.fill();
    for (const [dx, dy, col] of [[0, -23, '#f2b441'], [23, 0, '#ef6f8e'], [0, 23, '#46b98a'], [-23, 0, '#5da9e0']]) { c.fillStyle = '#1d2233'; c.beginPath(); c.arc(449 + dx, 330 + dy, 13, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(449 + dx, 329 + dy, 10, 0, 7); c.fill(); }
    c.fillStyle = '#171b29'; c.beginPath(); c.arc(STICK.x, STICK.y, STICK.r + 7, 0, 7); c.fill();
  }

  const start = (S) => { S.birds = LEFT.map(() => ({ x: 0, y: -50, a: 0, vx: 0, vy: 0, path: [] })); };

  define('stick-dead-zones', {
    h: H,
    play: { controls: 'drag the stick, or arrow keys', tap: 'steer' },
    hint: 'Let go of the stick: it does not come back to the middle, and the left penguin slides off. Then move the stick slowly in a circle and compare the paths in the ice.',
    params: [
      { k: 'inner', label: 'Dead zone', min: 0, max: 0.5, step: 0.05, v: 0.25, unit: '' },
      { k: 'wear', label: 'Worn stick rests at', min: 0, max: 0.35, step: 0.05, v: 0.15, unit: '' },
      { k: 'curve', label: 'Response curve', min: 1, max: 3, step: 0.5, v: 1, unit: '' },
    ],
    init: () => { const S = { t: 0, clock: 0, hand: [0, 0], raw: [0, 0], out: [[0, 0], [0, 0], [0, 0]], fade: 0, grip: 0, from: null }; start(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt;
      let x = 0, y = 0, held = false;
      if (I.auto) {
        const t = S.clock - REST;
        if (t > 0 && t < SWEEP) { const a = t / SWEEP * Math.PI * 2; x = Math.cos(a) * 0.62; y = Math.sin(a) * 0.62; held = true; }
        const over = t - SWEEP - WAIT; S.fade = U.clamp(over / CLEAN, 0, 1);
        if (over > CLEAN) { S.clock = 0; S.fade = 0; start(S); }
      } else {
        S.fade = 0;
        const m = I.mouse;
        if (m.down) { S.from ||= Math.hypot(m.x - STICK.x, m.y - STICK.y) < 85 ? [STICK.x, STICK.y] : [m.x, m.y]; x = (m.x - S.from[0]) / STICK.r; y = (m.y - S.from[1]) / STICK.r; held = true; }
        else {
          S.from = null;
          const on = (a, b) => (I.keys.has(a) || I.keys.has(b) ? 1 : 0);
          x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'); y = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW'); held = !!(x || y);
        }
        const m2 = Math.hypot(x, y); if (m2 > 1) { x /= m2; y /= m2; }
      }
      const k = 1 - Math.exp(-(I.auto ? 40 : 26) * dt);
      S.hand[0] += (x - S.hand[0]) * k; S.hand[1] += (y - S.hand[1]) * k; S.grip += ((held ? 1 : 0) - S.grip) * (1 - Math.exp(-20 * dt));
      // the worn spring only decides where the stick rests: a thumb on it overrules the spring
      S.raw = [S.hand[0] - P.wear * 0.92 * (1 - S.grip), S.hand[1] + P.wear * 0.39 * (1 - S.grip)];
      S.birds.forEach((b, i) => {
        const [ox, oy] = S.out[i] = ZONES[i](S.raw[0], S.raw[1], P), pace = Math.hypot(ox, oy);
        b.x = U.clamp(b.x + ox * SPEED * dt, -HALF, HALF); b.y = U.clamp(b.y + oy * SPEED * dt, -HALF, HALF);
        if (pace > 0.02) { const turn = Math.atan2(oy, ox) - b.a; b.a += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-16 * dt)); }
        const last = b.path[b.path.length - 1];
        if (!last || Math.hypot(last[0] - b.x, last[1] - b.y) > 2) b.path.push([b.x, b.y, S.t]);
        while (b.path.length > 1 && S.t - b.path[0][2] > KEEP) b.path.shift();
      });
    },
    draw(ctx, S, P) {
      if (!snow) paint();
      ctx.drawImage(snow, 0, 0, W, H);
      const held = S.grip > 0.5;
      S.birds.forEach((b, i) => {
        const cx = LEFT[i] + SIDE / 2, cy = TOP + SIDE / 2, [ox, oy] = S.out[i], pace = Math.hypot(ox, oy);
        U.text(ctx, U.phone ? SHORT[i] : NAMES[i], cx, 22, '#22364f', 15, 'center');
        ctx.save(); ctx.translate(cx, cy);
        ctx.globalAlpha = 1 - S.fade;
        ctx.lineJoin = ctx.lineCap = 'round';
        for (const [w, c, o] of [[8, '#123f6355', 1.5], [6, '#e8f6ffdd', 0]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); for (const p of b.path) ctx.lineTo(p[0], p[1] + o); ctx.lineTo(b.x, b.y + o); ctx.stroke(); }
        ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
        ctx.globalAlpha = 1 - S.fade * 0.9;
        penguin(ctx, b, SCARF[i], pace, S.t);
        ctx.globalAlpha = 1;

        // what the game makes of the stick: the hole in the disc is what it ignores
        ctx.save(); ctx.translate(68, -68); const r = 25;
        ctx.fillStyle = '#10243aee'; ctx.beginPath(); ctx.arc(0, 0, r + 3, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#2f5878'; ctx.fill(); ctx.save(); ctx.clip();
        ctx.fillStyle = '#10243a'; const z = P.inner * r;
        if (i === 1 && z) { ctx.fillRect(-z, -r, z * 2, r * 2); ctx.fillRect(-r, -z, r * 2, z * 2); }
        if (i === 2) { ctx.beginPath(); ctx.arc(0, 0, z, 0, 7); ctx.fill(); }
        ctx.restore();
        ctx.fillStyle = '#ffffff88'; ctx.beginPath(); ctx.arc(S.raw[0] * r, S.raw[1] * r, 3, 0, 7); ctx.fill();
        ctx.fillStyle = SCARF[i]; ctx.beginPath(); ctx.arc(ox * r, oy * r, 4.5, 0, 7); ctx.fill();
        ctx.restore();

        let word, good = true;
        if (!held) { good = pace < 0.005; word = good ? 'stays put' : U.phone ? 'creeps' : 'creeps on its own'; }
        else if (pace < 0.005) word = 'ignored';
        else { const d = Math.atan2(oy, ox) - Math.atan2(S.raw[1], S.raw[0]), off = Math.round(Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI); good = off < 3; word = good ? U.phone ? 'on course' : 'follows the thumb' : `${off}° off`; }
        U.tag(ctx, 0, SIDE / 2 - 14, word, good ? C.good : C.bad);
        ctx.restore();
      });

      // the stick, leaning
      const x = STICK.x + S.raw[0] * 34, y = STICK.y + S.raw[1] * 34;
      const well = ctx.createRadialGradient(STICK.x, STICK.y, 6, STICK.x, STICK.y, STICK.r); well.addColorStop(0, '#0a0c14'); well.addColorStop(1, '#262c40');
      ctx.fillStyle = well; ctx.beginPath(); ctx.arc(STICK.x, STICK.y, STICK.r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(STICK.x - STICK.r, STICK.y); ctx.lineTo(STICK.x + STICK.r, STICK.y); ctx.moveTo(STICK.x, STICK.y - STICK.r); ctx.lineTo(STICK.x, STICK.y + STICK.r); ctx.stroke();
      ctx.strokeStyle = '#3a4159'; ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(STICK.x, STICK.y); ctx.lineTo(x, y); ctx.stroke(); ctx.lineCap = 'butt';
      ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.arc(x + 2, y + 6, 33, 0, 7); ctx.fill();
      const cap = ctx.createRadialGradient(x - 10, y - 14, 4, x, y, 34); cap.addColorStop(0, '#8d97b8'); cap.addColorStop(0.7, '#5a6384'); cap.addColorStop(1, '#3b4260');
      ctx.fillStyle = cap; ctx.beginPath(); ctx.arc(x, y, 33, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2f3650'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 23, 0, 7); ctx.stroke();
      ctx.fillStyle = held ? '#ffffff' : '#ff9db2'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
      U.tag(ctx, STICK.x, H - 10, held ? 'thumb on the stick' : 'nobody touches it', held ? C.ink : C.yellow);
    },
  });

  // Seen from above, sliding on its belly.
  function penguin(ctx, b, scarf, pace, t) {
    ctx.save(); ctx.translate(b.x, b.y);
    ctx.fillStyle = '#0c2c4a55'; ctx.beginPath(); ctx.ellipse(2, 5, 18, 14, 0, 0, 7); ctx.fill();
    ctx.rotate(b.a); ctx.scale(1.15, 1.15);
    const flap = pace > 0.02 ? Math.sin(t * 13) * 0.25 : 0;
    ctx.fillStyle = '#f5973d'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-17, s * 5, 5, 3, s * 0.3 + flap, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#16202f'; for (const s of [-1, 1]) { ctx.save(); ctx.translate(2, s * 9); ctx.rotate(s * (2.3 + flap)); ctx.beginPath(); ctx.ellipse(8, 0, 10, 3.6, 0, 0, 7); ctx.fill(); ctx.restore(); }
    const g = ctx.createRadialGradient(-1, -3, 1, -2, 0, 17); g.addColorStop(0, '#4b5f7d'); g.addColorStop(1, '#1b2638');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(-2, 0, 15, 11, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f5973d'; ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(17, -3.5); ctx.lineTo(17, 3.5); ctx.fill();
    ctx.fillStyle = '#1b2638'; ctx.beginPath(); ctx.arc(12, 0, 7.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(15, s * 4, 2.2, 0, 7); ctx.fill(); }
    ctx.strokeStyle = scarf; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(6, -8); ctx.quadraticCurveTo(8.5, 0, 6, 8); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(5, 7); ctx.quadraticCurveTo(-3, 10 + flap * 8, -9, 7); ctx.stroke();
    ctx.restore();
  }
})();
