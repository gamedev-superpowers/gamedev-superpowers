// A garden hose against a runaway gnome. The thumb on the stick is late and overshoots, and three kinds of help are turned on one after another.
// Every shot is checked twice: where it went, and where the thumb alone would have sent it. That gives the color of the drop on the board.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 384;
  const PX = 20;            // pixels for one degree of view
  const LABELS = 294;       // top of the three labels
  const TURN = 30;          // degrees a second at full tilt
  const CX = 320, CY = 190, STICK = { x: 574, y: 324, r: 42 };
  const DELAY = 12, TICK = 1 / 60; // the computer's thumb reacts 12 ticks late, 0.2 s
  const SHOTS = 24, RATE = 7;
  const TOUR = [2, 3.4, 3.4, 5];   // seconds with no help, then one more kind each time
  const YOU = '#58c7f3', HELP = '#ffab40';
  const deg = (rad) => rad * 180 / Math.PI;
  const size = (P) => deg(Math.atan(0.5 / P.far)); // the gnome's radius is half a meter

  let garden;
  function paint() {
    garden = document.createElement('canvas'); garden.width = W * 2; garden.height = H * 2;
    const c = garden.getContext('2d'), rnd = U.rng(21); c.scale(2, 2);
    const s = c.createLinearGradient(0, 0, 0, 190); s.addColorStop(0, '#8fd0ea'); s.addColorStop(1, '#fdf0cf'); c.fillStyle = s; c.fillRect(0, 0, W, 200);
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = 128 + rnd() * 45, r = 16 + rnd() * 20; c.fillStyle = ['#3f7f4f', '#4c8f57', '#37714a'][i % 3]; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    for (let i = 0; i < 60; i++) { c.fillStyle = ['#ffd1dc', '#ffe28a', '#ffffff'][i % 3]; c.beginPath(); c.arc(rnd() * W, 112 + rnd() * 40, 2 + rnd() * 2, 0, 7); c.fill(); }
    c.fillStyle = '#d8c6a4'; c.fillRect(0, 152, W, 7); c.fillRect(0, 184, W, 7);
    for (let x = -4; x < W; x += 21) { const g = c.createLinearGradient(x, 0, x + 15, 0); g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#e3d5b8'); c.fillStyle = g; c.beginPath(); c.moveTo(x, 206); c.lineTo(x, 142); c.lineTo(x + 7.5, 132); c.lineTo(x + 15, 142); c.lineTo(x + 15, 206); c.fill(); }
    const l = c.createLinearGradient(0, 200, 0, H); l.addColorStop(0, '#7dbb5b'); l.addColorStop(1, '#4c8f45'); c.fillStyle = l; c.fillRect(0, 200, W, H);
    for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff10' : '#1d4a1d14'; c.beginPath(); c.moveTo(320 + (i - 2.5) * 110, 200); c.lineTo(320 + (i - 1.5) * 110, 200); c.lineTo(320 + (i - 1.5) * 260, H); c.lineTo(320 + (i - 2.5) * 260, H); c.fill(); }
    for (let i = 0; i < 420; i++) { const y = 202 + rnd() * 180, k = 2 + (y - 200) / 45; c.strokeStyle = rnd() < 0.5 ? '#a4d977aa' : '#3a7a3a88'; c.lineWidth = 1; const x = rnd() * W; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y - k); c.stroke(); }
    c.shadowColor = '#3b2b1588'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = '#9c6b3f'; c.beginPath(); c.roundRect(12, 10, W - 24, 62, 9); c.fill(); c.shadowColor = 'transparent';
    c.strokeStyle = '#6f4726'; c.lineWidth = 1; for (const y of [26, 43, 58]) { c.beginPath(); c.moveTo(16, y); c.bezierCurveTo(200, y - 5, 420, y + 6, W - 16, y); c.stroke(); }
  }

  const noise = (S) => (S.rnd() + S.rnd() + S.rnd() - 1.5) / 1.5;
  // How much of each kind is on. The tour turns them on in turn, and the visitor gets what the sliders say.
  const help = (S, P, auto) => { const n = auto ? S.stage : 3; return [n > 0 ? P.friction : 0, n > 1 ? P.follow : 0, n > 2 ? P.bend : 0]; };

  function tick(S, P, I) {
    const g = S.gnome, dt = TICK, [left, right] = lawn(P);
    // the gnome changes its mind every second or so
    if ((g.think -= dt) <= 0) { g.think = 0.7 + S.rnd() * 0.9; g.want = (S.rnd() < 0.72 ? -Math.sign(g.want) : Math.sign(g.want)) * (1.3 + S.rnd() * 1.3); }
    g.v += (g.want - g.v) * (1 - Math.exp(-6 * dt));
    const spin = deg(g.v / P.far); g.x += spin * dt;
    if (g.x < left || g.x > right) { g.x = U.clamp(g.x, left, right); g.want = -Math.sign(g.x) * Math.abs(g.want); }
    g.run += Math.abs(g.v) * dt * 5; g.y = (feet(P) - CY) / PX - size(P) * 1.05 - Math.abs(Math.sin(g.run)) * size(P) * 0.16;

    let sx, sy;
    if (I.auto) {
      const [ex, ey] = S.seen.length >= DELAY ? S.seen.shift() : [0, 0];
      S.shake = S.shake * 0.94 + noise(S) * 0.055;
      sx = U.clamp(ex * 0.15 + S.shake, -1, 1); sy = U.clamp(ey * 0.15 + S.shake * 0.35, -1, 1);
    } else [sx, sy] = S.thumb;
    S.seen.push([g.x - S.aim.x, g.y - S.aim.y]); while (S.seen.length > DELAY) S.seen.shift();
    S.stick[0] += (sx - S.stick[0]) * 0.5; S.stick[1] += (sy - S.stick[1]) * 0.5;

    const [friction, follow] = S.help, r = 1.5 * size(P), off = Math.hypot(g.x - S.aim.x, g.y - S.aim.y);
    const w = S.w = U.clamp(1 - off / r, 0, 1), moving = Math.hypot(S.stick[0], S.stick[1]) > 0.03;
    const free = [S.stick[0] * TURN, S.stick[1] * TURN], slow = 1 - friction * w, pull = moving ? spin * follow * w : 0;
    const vx = free[0] * slow + pull, vy = free[1] * slow;
    const ax = U.clamp(S.aim.x + vx * dt, -15.4, 15.4), ay = U.clamp(S.aim.y + vy * dt, -5, 8);
    // what the help did lately. It fades within half a second, because the player sees the result and steers again.
    const fade = Math.exp(-dt / 0.5);
    S.gift[0] = (S.gift[0] + ax - S.aim.x - free[0] * dt) * fade; S.gift[1] = (S.gift[1] + ay - S.aim.y - free[1] * dt) * fade;
    S.aim.x = ax; S.aim.y = ay;

    if ((S.next -= dt) <= 0) { S.next += 1 / RATE; shoot(S, P); }
  }

  function shoot(S, P) {
    const g = S.gnome, r = size(P), bend = S.help[2], dx = S.aim.x - g.x, dy = S.aim.y - g.y, off = Math.hypot(dx, dy);
    const alone = Math.hypot(dx - S.gift[0], dy - S.gift[1]) < r;
    let x = S.aim.x, y = S.aim.y, hit = off < r, bent = false;
    if (!hit && off < r + bend) { hit = bent = true; x = g.x + dx / off * r * 0.7; y = g.y + dy / off * r * 0.7; }
    const kind = !hit ? 0 : alone && !bent ? 1 : 2;
    S.jets.push({ ax: S.aim.x, ay: S.aim.y, x, y, kind, age: 0 });
  }

  const feet = (P) => 215 + 900 / P.far;
  // How far the gnome may run, in degrees. Up close its feet reach down to the labels on the left and the stick on the right.
  const lawn = (P) => [LABELS, 282].map((top, i) => (feet(P) + 4 < top ? 12.5 : (i ? 212 : 190) / PX - size(P) * 1.1) * (i ? 1 : -1));

  define('aim-assist', {
    h: H,
    play: { controls: 'drag anywhere like a stick, or arrow keys', tap: 'steer' },
    hint: 'Keep the water on the gnome. Blue drops are hits by your thumb, and orange drops only hit because of the help. Set all three to 0, try again, and then find out how much help you stop noticing.',
    params: [
      { k: 'friction', label: 'Slowdown', min: 0, max: 0.9, step: 0.1, v: 0.5, unit: '' },
      { k: 'follow', label: 'Tracking', min: 0, max: 1, step: 0.1, v: 0.5, unit: '' },
      { k: 'bend', label: 'Shot bending', min: 0, max: 4, step: 0.5, v: 1.5, unit: '°' },
      { k: 'far', label: 'Distance', min: 8, max: 30, step: 1, v: 13, unit: ' m' },
    ],
    init: () => ({ t: 0, wait: 0, stage: 0, clock: 0, aim: { x: -3, y: 2 }, gnome: { x: 0, y: 2, v: 1.6, want: 1.8, think: 0.9, run: 0, wet: 0 }, seen: [], shake: 0, stick: [0, 0], thumb: [0, 0], from: null, gift: [0, 0], w: 0, help: [0, 0, 0], own: false, next: 0.1, jets: [], board: [], bits: [], rnd: U.rng(4) }),
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; S.gnome.wet = Math.max(0, S.gnome.wet - dt * 4);
      if (I.auto) { if (S.clock > TOUR[S.stage]) { S.clock = 0; S.stage = (S.stage + 1) % 4; } }
      else {
        if (!S.own) { S.own = true; S.board.length = 0; } // the visitor starts with an empty board
        const m = I.mouse, on = (a, b) => (I.keys.has(a) || I.keys.has(b) ? 1 : 0);
        let x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), y = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
        if (m.down) { S.from ||= Math.hypot(m.x - STICK.x, m.y - STICK.y) < 60 ? [STICK.x, STICK.y] : [m.x, m.y]; x = (m.x - S.from[0]) / 55; y = (m.y - S.from[1]) / 55; } else S.from = null;
        const far = Math.max(1, Math.hypot(x, y)); S.thumb = [x / far, y / far];
      }
      S.help = help(S, P, I.auto);
      S.wait += Math.min(dt, 0.1);
      while (S.wait >= TICK) { S.wait -= TICK; tick(S, P, I); }
      for (const j of S.jets) {
        const before = j.age; j.age += dt;
        if (before < 0.12 && j.age >= 0.12) { // the water arrives
          S.board.push(j.kind); if (S.board.length > SHOTS) S.board.shift();
          if (j.kind) S.gnome.wet = 1;
          U.fx.add(S.bits, CX + j.x * PX, CY + j.y * PX, j.kind ? 9 : 4, { speed: 130, life: 0.4, color: j.kind === 2 ? '#ffd9a0' : '#d8f4ff', r: 2.6, g: 500 });
        }
      }
      while (S.jets.length && S.jets[0].age > 0.2) S.jets.shift();
      U.fx.step(S.bits, dt);
    },
    draw(ctx, S, P) {
      if (!garden) paint();
      ctx.drawImage(garden, 0, 0, W, H);
      const g = S.gnome, gx = CX + g.x * PX, gy = CY + g.y * PX, r = size(P) * PX, [friction, follow, bend] = S.help;
      ctx.fillStyle = '#1e4a1e66'; ctx.beginPath(); ctx.ellipse(gx, feet(P) + 2, r * 0.8, r * 0.18, 0, 0, 7); ctx.fill();
      if (bend) { ctx.strokeStyle = '#ffab4088'; ctx.lineWidth = 2; ctx.setLineDash([3, 6]); ctx.beginPath(); ctx.arc(gx, gy, r + bend * PX, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      if (friction || follow) { ctx.globalAlpha = 0.16 + 0.3 * S.w; ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(gx, gy, r * 1.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = '#fff3b0cc'; ctx.lineWidth = 2; ctx.stroke(); }
      gnome(ctx, gx, gy, r, g, S.t);

      // the hose
      const ax = CX + S.aim.x * PX, ay = CY + S.aim.y * PX, nx = 320, ny = 392, a = Math.atan2(ay - ny, ax - nx), tx = nx + Math.cos(a) * 62, ty = ny + Math.sin(a) * 62;
      ctx.lineCap = 'round';
      for (const j of S.jets) {
        const u = U.clamp(j.age / 0.12, 0, 1), fade = U.clamp((0.2 - j.age) / 0.08, 0, 1), ex = CX + j.x * PX, ey = CY + j.y * PX, mx = CX + j.ax * PX, my = CY + j.ay * PX;
        ctx.globalAlpha = fade; ctx.strokeStyle = j.kind === 2 ? '#ffd08a' : '#c9f0ff'; ctx.lineWidth = 5;
        const qx = (tx + mx * 2) / 3, qy = (ty + my * 2) / 3; // heads for the crosshair first, and then bends
        ctx.beginPath(); for (let k = 0; k <= 6; k++) { const v = U.lerp(Math.max(0, u - 0.55), u, k / 6), q = 1 - v; ctx.lineTo(q * q * tx + 2 * q * v * qx + v * v * ex, q * q * ty + 2 * q * v * qy + v * v * ey); } ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const b of S.bits) { ctx.globalAlpha = U.clamp(b.life / b.max, 0, 1); ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const [w, c] of [[22, '#1f5b3a'], [15, '#3a9c62']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx + Math.cos(a) * 34, ny + Math.sin(a) * 34); ctx.stroke(); }
      ctx.lineCap = 'butt'; ctx.strokeStyle = '#8a5a14'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(nx + Math.cos(a) * 36, ny + Math.sin(a) * 36); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = '#f0bd4f'; ctx.lineWidth = 11; ctx.stroke();

      for (const [w, c] of [[6, '#22301f']  , [3, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(ax, ay, 12, 0, 7); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(ax + dx * 12, ay + dy * 12); ctx.lineTo(ax + dx * 19, ay + dy * 19); } ctx.stroke(); }

      // the board: one drop for each of the last shots
      const n = [0, 0, 0]; for (const k of S.board) n[k]++;
      for (let i = 0; i < SHOTS; i++) drop(ctx, 30 + i * 25.2, 31, S.board[i]);
      const small = U.phone;
      U.text(ctx, `${small ? 'Thumb' : 'Hit by the thumb'} ${n[1]}`, 28, 62, '#c5efff', 14);
      U.text(ctx, `${small ? 'Help' : 'Hit by the help'} ${n[2]}`, 320, 62, '#ffd59b', 14, 'center');
      U.text(ctx, `Missed ${n[0]}`, 612, 62, '#f7e6cf', 14, 'right');

      [['Slowdown', friction], ['Tracking', follow], ['Bending', bend]].forEach(([name, on], i) => {
        const y = LABELS + i * 28; ctx.globalAlpha = on ? 1 : 0.62;
        ctx.fillStyle = '#26351f88'; ctx.beginPath(); ctx.roundRect(17, y + 3, 112, 24, 12); ctx.fill();
        ctx.fillStyle = on ? '#ffc95e' : '#40503a'; ctx.beginPath(); ctx.roundRect(15, y, 112, 24, 12); ctx.fill();
        ctx.fillStyle = on ? '#fff6dc' : '#6d7d66'; ctx.beginPath(); ctx.arc(28, y + 12, 7, 0, 7); ctx.fill();
        U.text(ctx, name, 42, y + 17, on ? '#4a2c05' : '#dfe8d6', 13); ctx.globalAlpha = 1;
      });

      const { x, y, r: R } = STICK, kx = x + S.stick[0] * 26, ky = y + S.stick[1] * 26;
      ctx.fillStyle = '#26351fbb'; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 2; ctx.stroke();
      const cap = ctx.createRadialGradient(kx - 7, ky - 9, 2, kx, ky, 24); cap.addColorStop(0, '#e6f8ff'); cap.addColorStop(1, '#3f9fca');
      ctx.fillStyle = cap; ctx.beginPath(); ctx.arc(kx, ky, 23, 0, 7); ctx.fill();
    },
  });

  function drop(ctx, x, y, kind) {
    ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.bezierCurveTo(x + 3, y - 5, x + 8, y - 1, x + 8, y + 4); ctx.arc(x, y + 4, 8, 0, Math.PI); ctx.bezierCurveTo(x - 8, y - 1, x - 3, y - 5, x, y - 12);
    if (!kind) { ctx.fillStyle = '#4b2e1766'; ctx.fill(); if (kind === 0) { ctx.strokeStyle = '#f7e6cfaa'; ctx.lineWidth = 1.5; ctx.stroke(); } return; }
    ctx.fillStyle = kind === 1 ? YOU : HELP; ctx.fill();
    ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.ellipse(x - 3, y + 3, 1.6, 3, 0.4, 0, 7); ctx.fill();
  }

  function gnome(ctx, x, y, r, g, t) { // the circle that counts as a hit has its middle at the chin
    const face = g.v < 0 ? -1 : 1, leg = Math.sin(g.run);
    ctx.save(); ctx.translate(x + (g.wet > 0.5 ? Math.sin(t * 60) * 1.5 : 0), y); ctx.scale(face * r / 40, r / 40); ctx.rotate(0.1);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#4c3627'; ctx.lineWidth = 12;
    for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(s * 5, 24); ctx.lineTo(s * 5 + leg * s * 13, 38 - Math.max(0, leg * s) * 5); ctx.lineTo(s * 5 + leg * s * 13 + 6, 39 - Math.max(0, leg * s) * 5); ctx.stroke(); }
    const coat = ctx.createLinearGradient(-20, 0, 22, 0); coat.addColorStop(0, '#31589c'); coat.addColorStop(1, '#5b8fe0');
    ctx.fillStyle = coat; ctx.beginPath(); ctx.moveTo(-14, -4); ctx.quadraticCurveTo(-27, 30, -18, 31); ctx.lineTo(19, 31); ctx.quadraticCurveTo(26, 28, 14, -4); ctx.fill();
    ctx.fillStyle = '#3d2a1c'; ctx.fillRect(-21, 17, 43, 6); ctx.fillStyle = '#f0bd4f'; ctx.fillRect(4, 15, 10, 10);
    ctx.strokeStyle = '#4876c4'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-17 - leg * 9, 13); ctx.stroke();
    ctx.fillStyle = '#f6c8a2'; ctx.beginPath(); ctx.arc(2, -10, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#fbf7ee'; ctx.beginPath(); ctx.moveTo(-11, -9); ctx.quadraticCurveTo(-10, 18, 7, 19); ctx.quadraticCurveTo(20, 10, 16, -6); ctx.quadraticCurveTo(6, 0, -11, -9); ctx.fill();
    ctx.fillStyle = '#ee9c7c'; ctx.beginPath(); ctx.arc(15, -7, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#25201d'; if (g.wet > 0.3) ctx.fillRect(5, -14, 7, 2); else { ctx.beginPath(); ctx.arc(8, -13, 2.3, 0, 7); ctx.fill(); }
    const hat = ctx.createLinearGradient(-16, 0, 20, 0); hat.addColorStop(0, '#b3262d'); hat.addColorStop(1, '#ff5d55');
    ctx.fillStyle = hat; ctx.beginPath(); ctx.moveTo(-16, -15); ctx.quadraticCurveTo(-10, -34, -17 - g.v * face * 2, -50); ctx.quadraticCurveTo(12, -40, 19, -17); ctx.quadraticCurveTo(2, -24, -16, -15); ctx.fill();
    ctx.restore();
  }
})();
