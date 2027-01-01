// A guardian swings a great sword at our robot in a bamboo grove. The film at the bottom is the roll, one cell per step of
// 1/60 s: blue cells are protected, red marks are the steps in which the blade was touching the robot.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U;
  const W = U.W, H = 410, FLOOR = 300, STEP = 1 / 60;
  const FAR = 214, NEAR = 356, BOSS = 440, HAND = { x: BOSS - 46, y: FLOOR - 58 }, BLADE = 236;
  const ROLL = 27, RAISE = 0.5, SWING = 0.2, LINGER = 0.1, UP = -1.15, DOWN = -3.36; // steps, seconds, radians (y down)
  const SAFE = '#55d6ff', OPEN = '#ffe9bd', TAIL = '#8b6f86', HIT = '#ff4f5e';
  const ease = (u) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
  // seconds the sword stays up before each swing. early = the computer's player falls for the wait.
  const PLAN = [{ holds: [0.35] }, { holds: [1.0], early: true }, { holds: [1.0] }, { holds: [0.3, 0.42] }];

  let back;
  function scenery() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const g = back.getContext('2d'); g.scale(2, 2);
    const f = g.createLinearGradient(0, 0, 0, FLOOR); f.addColorStop(0, '#0d3b45'); f.addColorStop(0.55, '#2b7f78'); f.addColorStop(1, '#bfe3b4');
    g.fillStyle = f; g.fillRect(0, 0, W, H);
    [[104, '#f9f3c61c'], [80, '#f9f3c630'], [58, '#fbf6d5']].forEach(([r, c]) => U.circle(g, 250, 118, r, c));
    const rnd = U.rng(7);
    [['#4d9a86', 15, 9], ['#2f7468', 12, 13], ['#174b4a', 8, 19]].forEach(([color, n, w], layer) => {
      for (let k = 0; k < n; k++) {
        const x = (k + rnd() * 0.8) * W / n, lean = (rnd() - 0.5) * 26;
        if (layer === 2 && x > 120 && x < 560) continue;
        g.save(); g.transform(1, 0, lean / FLOOR, 1, x - lean, 0);
        g.fillStyle = color; g.fillRect(0, -10, w, FLOOR + 10); g.fillStyle = '#ffffff1e'; g.fillRect(w * 0.18, -10, w * 0.2, FLOOR + 10);
        g.fillStyle = '#0000002e'; for (let y = rnd() * 50; y < FLOOR; y += 46 + layer * 10) g.fillRect(-1, y, w + 2, 3);
        g.fillStyle = color; for (let l = 0; l < 7; l++) { const y = rnd() * 180, s = rnd() < 0.5 ? -1 : 1, q = 22 + rnd() * 22; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * q * 0.6, y - 5, w / 2 + s * q, y + 15); g.quadraticCurveTo(w / 2 + s * q * 0.4, y + 9, w / 2, y); g.fill(); }
        g.restore();
      }
      const m = g.createLinearGradient(0, 170, 0, FLOOR); m.addColorStop(0, '#d8f0c800'); m.addColorStop(1, '#d8f0c844'); g.fillStyle = m; g.fillRect(0, 170, W, FLOOR - 170);
    });
    g.fillStyle = '#1b3f43'; g.fillRect(0, FLOOR, W, H); g.fillStyle = '#7fb387'; g.fillRect(0, FLOOR, W, 6); g.fillStyle = '#4b8570'; g.fillRect(0, FLOOR + 6, W, 7);
    g.fillStyle = '#7fb387'; for (let k = 0; k < 120; k++) { const x = rnd() * W, h = 3 + rnd() * 7; g.beginPath(); g.moveTo(x, FLOOR + 1); g.lineTo(x + 2, FLOOR - h); g.lineTo(x + 4, FLOOR + 1); g.fill(); }
  }

  const bodyAt = (S) => [S.x, FLOOR - (S.roll >= 0 && S.roll < ROLL ? 20 : 34)]; // a rolling robot is low
  const init = () => ({ t: 0, left: 0, plan: 0, swing: 0, clock: -1.05, angle: UP, angleWas: UP, x: FAR, from: FAR, to: FAR, roll: -1, queue: 0, film: [], marks: new Uint8Array(200), hurt: 0, struck: false, used: false, dodged: 0, hits: 0, fx: [], leaves: Array.from({ length: 14 }, (_, k) => [U.hash(k, 1) * W, U.hash(k, 2) * FLOOR, U.hash(k, 3)]), said: '', saidT: 9, boss: 0 });

  const total = (P) => ROLL + Math.round(P.recovery / 1000 * 60);
  const protectedAt = (n, P) => n * STEP * 1000 >= P.start - 0.01 && n * STEP * 1000 < P.start + P.length - 0.01 && n < ROLL;

  function begin(S) { S.from = S.x; S.to = Math.abs(S.x - FAR) < Math.abs(S.x - NEAR) ? NEAR : FAR; S.roll = 0; S.queue = 0; S.marks.fill(0); S.used = true; }

  function tick(S, P, auto) {
    const plan = PLAN[S.plan], hold = plan.holds[S.swing], raise = S.swing ? 0.22 : RAISE;
    const go = raise + hold, touch = go + SWING * 0.84; // when the blade reaches the robot
    const before = S.clock;
    S.clock += STEP; S.t += STEP;
    // the sword
    S.angleWas = S.angle;
    const c = S.clock;
    if (c < 0) S.angle = lerp(S.angle, -2.2, 0.08);
    else if (c < go) S.angle = lerp(S.angle, UP + Math.sin(S.t * 26) * 0.015, 0.16);
    else if (c < go + SWING) { const u = (c - go) / SWING; S.angle = lerp(UP, DOWN, u * u * (1.6 - 0.6 * u)); } else S.angle = DOWN;
    const active = c >= go && c < go + SWING + LINGER;
    if (before < go + SWING && c >= go + SWING) { S.boss = 1; U.fx.add(S.fx, HAND.x + Math.cos(DOWN) * BLADE * 0.9, FLOOR, 14, { speed: 190, spread: 2.2, color: '#d8f0c8', r: 3.5, g: 380, life: 0.6 }); }
    // the computer's player
    if (auto) {
      const press = plan.early && !S.swing ? raise + 0.38 : touch - 0.06;
      if (before < press && c >= press) S.queue = 0.1;
    }
    // the roll
    S.queue -= STEP;
    if (S.roll < 0 && S.queue > 0 && S.hurt <= 0) begin(S);
    let safe = false;
    if (S.roll >= 0) {
      safe = protectedAt(S.roll, P);
      const u = Math.min(1, (S.roll + 1) / ROLL); S.x = lerp(S.from, S.to, 1 - (1 - u) ** 1.7);
    }
    // does the blade touch him in this step
    const [x, y] = bodyAt(S);
    let touching = false;
    if (active) for (let k = 0; k <= 6 && !touching; k++) {
      const a = lerp(S.angleWas, S.angle, k / 6), dx = Math.cos(a), dy = Math.sin(a), along = clamp((x - HAND.x) * dx + (y - HAND.y) * dy, 0, BLADE);
      touching = Math.hypot(HAND.x + dx * along - x, HAND.y + dy * along - y) < 21;
    }
    S.safe = safe;
    if (touching && S.roll >= 0) S.marks[S.roll] = safe ? 1 : 2;
    if (touching && !safe && !S.struck) {
      S.struck = true; S.hurt = 0.55; S.hits++; S.said = S.roll < 0 ? (S.used ? 'Rolled too early' : 'Did not roll') : S.roll >= ROLL ? 'Hit while recovering' : S.roll * STEP * 1000 < P.start ? 'Protected too late' : 'Protection ran out'; S.saidT = 0;
      U.fx.add(S.fx, x, y, 18, { speed: 260, color: HIT, r: 3.5, life: 0.5 });
    }
    if (S.roll >= 0 && ++S.roll >= total(P)) S.roll = -1;
    if (S.hurt > 0) S.hurt -= STEP;
    S.saidT += STEP; S.boss *= 0.9;
    // after the swing
    if (before < go + SWING + LINGER && c >= go + SWING + LINGER && !S.struck) { S.dodged++; S.said = 'Dodged'; S.saidT = 0; }
    if (c > go + SWING + LINGER + 0.1 && S.swing + 1 < plan.holds.length) { S.swing++; S.clock = 0; S.struck = false; S.used = false; }
    else if (c > go + SWING + LINGER + 0.75) { S.plan = (S.plan + 1) % PLAN.length; S.swing = 0; S.clock = -0.55; S.struck = false; S.used = false; S.from = S.x; }
    // between attacks he walks back to where the blade can reach
    if (S.clock < 0 && S.roll < 0) S.x = lerp(S.x, FAR, 0.13);
    U.fx.step(S.fx, STEP);
  }

  function update(S, dt, P, I) {
    dt = Math.min(dt, 0.05);
    if (!I.auto && (I.mouse.clicked || I.pressed.has('Space'))) S.queue = 0.12; // a press during recovery is kept this long
    const plan = PLAN[S.plan], go = (S.swing ? 0.22 : RAISE) + plan.holds[S.swing];
    const slow = P.slow && S.clock > go - 0.02 && S.clock < go + SWING + LINGER + 0.12;
    S.left += dt * (slow ? 0.28 : 1);
    for (let k = 0; k < 4 && S.left >= STEP; k++) { S.left -= STEP; tick(S, P, I.auto); }
    for (const l of S.leaves) { l[1] += dt * (14 + l[2] * 16) * (slow ? 0.28 : 1); l[0] -= dt * 12 * (slow ? 0.28 : 1); if (l[1] > FLOOR) { l[1] = -8; l[0] = Math.random() * W + 60; } }
  }

  function sword(ctx, a, alpha) {
    ctx.save(); ctx.translate(HAND.x, HAND.y); ctx.rotate(a); ctx.globalAlpha = alpha;
    ctx.fillStyle = '#5b3140'; ctx.fillRect(-20, -4, 34, 8); ctx.fillStyle = '#e9b44c'; ctx.beginPath(); ctx.roundRect(11, -17, 9, 34, 4); ctx.fill();
    ctx.fillStyle = '#eef6f2'; ctx.beginPath(); ctx.moveTo(20, -11); ctx.lineTo(BLADE - 26, -13); ctx.lineTo(BLADE, 0); ctx.lineTo(BLADE - 26, 13); ctx.lineTo(20, 11); ctx.fill();
    ctx.fillStyle = '#a9c7c6'; ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(BLADE, 0); ctx.lineTo(BLADE - 26, 13); ctx.lineTo(20, 11); ctx.fill();
    ctx.restore();
  }

  function draw(ctx, S, P) {
    if (!back) scenery();
    U.clear(ctx, H); ctx.drawImage(back, 0, 0, W, H);
    ctx.fillStyle = '#e8c86a'; for (const [x, y, s] of S.leaves) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(S.t * (1 + s) + s * 9)); ctx.beginPath(); ctx.ellipse(0, 0, 5, 1.8, 0, 0, 7); ctx.fill(); ctx.restore(); }
    const shake = S.boss > 0.05 ? Math.sin(S.t * 90) * 4 * S.boss : 0;
    ctx.save(); ctx.translate(0, shake);
    const plan = PLAN[S.plan], go = (S.swing ? 0.22 : RAISE) + plan.holds[S.swing], swinging = S.clock >= go && S.clock < go + SWING + LINGER;
    ctx.fillStyle = '#0b2a2e66'; ctx.beginPath(); ctx.ellipse(BOSS + 8, FLOOR + 4, 60, 7, 0, 0, 7); ctx.ellipse(S.x, FLOOR + 4, 22, 5, 0, 0, 7); ctx.fill();
    U.hero(ctx, BOSS + 8, FLOOR + 1, { kind: 'brute', h: 128, color: '#c9503f', face: -1, lean: swinging ? -0.12 : 0.05 });
    if (swinging) { // the path the blade has swept
      const from = Math.min(UP, S.angle + 1.5); ctx.beginPath(); ctx.moveTo(HAND.x, HAND.y); ctx.arc(HAND.x, HAND.y, BLADE - 4, from, S.angle, true); ctx.closePath();
      const f = ctx.createRadialGradient(HAND.x, HAND.y, 60, HAND.x, HAND.y, BLADE); f.addColorStop(0, '#ffffff00'); f.addColorStop(1, '#ffffffa0'); ctx.fillStyle = f; ctx.fill();
    }
    sword(ctx, S.angle, 1);
    // the robot, with a shell of light in the protected steps
    const rolling = S.roll >= 0 && S.roll < ROLL, way = S.to >= S.from ? 1 : -1, tail = S.roll >= ROLL;
    const robot = (x, u, alpha, ghost) => { ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, FLOOR - 21); if (u != null) { ctx.rotate(way * u * Math.PI * 2); ctx.scale(0.86, 0.86); } U.hero(ctx, 0, 21, { h: 48, color: '#ffb52e', face: way, ghost, air: u != null, hurt: S.hurt > 0.2, sy: tail ? 0.84 : 1, sx: tail ? 1.1 : 1 }); ctx.restore(); };
    if (rolling) {
      const u = S.roll / ROLL;
      for (const d of [0.24, 0.12]) if (u > d) robot(lerp(S.from, S.to, 1 - (1 - u + d) ** 1.7), u - d, 0.28);
      robot(S.x, u, 1);
    } else robot(S.x, null, 1);
    if (rolling && S.safe) { const r = 31 + Math.sin(S.t * 40) * 1.5; ctx.fillStyle = '#55d6ff44'; ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(S.x, FLOOR - 21, r, 0, 7); ctx.fill(); ctx.stroke(); }
    for (const p of S.fx) { ctx.globalAlpha = clamp(p.life / p.max, 0, 1); U.circle(ctx, p.x, Math.min(p.y, FLOOR + 2), p.r, p.color); } ctx.globalAlpha = 1;
    if (S.saidT < 0.9 && S.said) {
      const good = S.said === 'Dodged', u = ease(S.saidT * 7); ctx.font = U.font(16, 700); const w = ctx.measureText(S.said).width + 28, x = clamp(S.x, w / 2 + 8, W), y = FLOOR - 76 - 12 * u;
      ctx.globalAlpha = u; ctx.fillStyle = good ? '#c9f7c0' : '#ffd3d3'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 20, w, 29, 14); ctx.fill(); U.text(ctx, S.said, x, y, '#173a3d', 15, 'center'); ctx.globalAlpha = 1;
    }
    ctx.restore();
    // score
    ctx.fillStyle = '#0d3238d0'; ctx.beginPath(); ctx.roundRect(14, 12, 184, 30, 15); ctx.fill();
    U.text(ctx, `Dodged ${S.dodged}`, 30, 32, '#c9f7c0', 14); U.text(ctx, `Hit ${S.hits}`, 182, 32, '#ffb3b3', 14, 'right');
    // the film of the roll
    const n = 64, cw = 9, x0 = (W - n * cw) / 2, y0 = 340, all = total(P);
    ctx.fillStyle = '#0a2227'; ctx.beginPath(); ctx.roundRect(x0 - 10, y0 - 13, n * cw + 20, 48, 7); ctx.fill();
    ctx.fillStyle = '#2d5a5c'; for (let k = 0; k < 32; k++) { ctx.fillRect(x0 + k * 18 + 5, y0 - 9, 8, 5); ctx.fillRect(x0 + k * 18 + 5, y0 + 26, 8, 5); }
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = k < ROLL ? (protectedAt(k, P) ? SAFE : OPEN) : k < all ? TAIL : '#173a3d'; ctx.globalAlpha = S.roll < 0 || k <= S.roll ? 1 : 0.5; ctx.fillRect(x0 + k * cw, y0, cw - 1.5, 22); ctx.globalAlpha = 1;
      if (S.marks[k]) { ctx.fillStyle = HIT; if (S.marks[k] === 2) ctx.fillRect(x0 + k * cw, y0 - 3, cw - 1.5, 28); ctx.beginPath(); ctx.moveTo(x0 + k * cw, y0 + 3); ctx.lineTo(x0 + k * cw + cw - 1.5, y0 + 3); ctx.lineTo(x0 + k * cw + (cw - 1.5) / 2, y0 + 19); ctx.fill(); }
    }
    if (S.roll >= 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.strokeRect(x0 + Math.min(S.roll, n - 1) * cw - 1.5, y0 - 3, cw + 1.5, 28); }
    let at = x0; for (const [name, color] of [['Protected', SAFE], ['Open to a hit', OPEN], ['Recovering', '#c3a3bd'], ['Blade touches', HIT]]) { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(at, 387, 11, 11, 3); ctx.fill(); U.text(ctx, name, at + 17, 397, '#e4f3e4', 12.5); at += 148; }
  }

  define('dash-and-dodge-roll', {
    h: H,
    hint: 'Roll through the sword when it comes down, not when it goes up. He sometimes holds it there to catch a nervous roll. Then start the protection later, or make it shorter, and watch a good press get hit.',
    play: { controls: 'Space or tap to roll', tap: 'Space' },
    params: [
      { k: 'start', label: 'Protection starts after', min: 0, max: 250, step: 10, v: 0, unit: 'ms' },
      { k: 'length', label: 'Protected for', min: 0, max: 450, step: 10, v: 250, unit: 'ms' },
      { k: 'recovery', label: 'Recovery', min: 0, max: 600, step: 50, v: 150, unit: 'ms' },
      { k: 'slow', label: 'Slow down the swing', type: 'bool', v: true },
    ],
    init, update, draw,
  });
})();
