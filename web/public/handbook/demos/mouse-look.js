// A desk with two screens and one mouse. Both screens get the same hand, but the left one also multiplies by the frame time or averages.
// The dots on the mat are the frames the game drew: few of them means a slow moment, and that is when the left screen sails past the balloon.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 372, RAD = Math.PI / 180;
  const VW = 306, VH = 232, VY = 10, VX = [9, 325], F = 265;  // F: focal length in pixels, about 60 degrees across
  const PAD = { x: 168, y: 258, w: 304, h: 102 };
  const PX = 4;                // counts per canvas pixel of hand movement
  const N = 14, GAP = 360 / N; // balloons around the horizon
  const LATE = 8;              // frames in the average
  const SKINS = [['#f7b267', '#f4845f'], ['#9ad1d4', '#4f9da6'], ['#cdb4db', '#8e6bbf'], ['#ffe08a', '#e0a93b'], ['#b7e4c7', '#5fa777']];
  const wrap = (a) => ((a + 540) % 360 + 360) % 360 - 180;
  const ease = (u) => { u = U.clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  const high = (i) => 7 * Math.sin(i * 2.4) + 5;

  let desk;
  function paintDesk() {
    desk = document.createElement('canvas'); desk.width = W * 2; desk.height = H * 2;
    const c = desk.getContext('2d'), rnd = U.rng(5); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7a4a32'); g.addColorStop(1, '#a86943');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { c.strokeStyle = `rgba(${rnd() < 0.5 ? '50,24,12' : '255,205,160'},${0.03 + rnd() * 0.06})`; c.beginPath(); for (let x = 0; x <= W; x += 20) c.lineTo(x, y + U.noise1(x / 130, y >> 4) * 7); c.stroke(); }
    // mat
    c.shadowColor = '#2a120a99'; c.shadowBlur = 14; c.shadowOffsetY = 5;
    c.fillStyle = '#23505a'; c.beginPath(); c.roundRect(PAD.x, PAD.y, PAD.w, PAD.h, 12); c.fill();
    c.fillStyle = '#ffe9a8'; c.save(); c.translate(84, 308); c.rotate(-0.05); c.fillRect(-58, -38, 116, 76); c.restore();
    // cup
    c.fillStyle = '#f3ead9'; c.beginPath(); c.arc(560, 312, 36, 0, 7); c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 9; c.strokeStyle = '#f3ead9'; c.beginPath(); c.arc(598, 322, 14, -1.9, 2.4); c.stroke();
    const k = c.createRadialGradient(552, 304, 2, 560, 312, 30); k.addColorStop(0, '#8a5433'); k.addColorStop(1, '#4b2817');
    c.fillStyle = k; c.beginPath(); c.arc(560, 312, 29, 0, 7); c.fill();
    c.strokeStyle = '#ffffff22'; c.lineWidth = 2; c.beginPath(); c.arc(560, 312, 20, 3.4, 4.9); c.stroke();
    c.strokeStyle = '#ffffff30'; c.lineWidth = 1; c.setLineDash([4, 3]); c.beginPath(); c.roundRect(PAD.x + 5, PAD.y + 5, PAD.w - 10, PAD.h - 10, 8); c.stroke(); c.setLineDash([]);
  }

  // One drawn frame of the game: everything the mouse reported since the last one goes in.
  function frame(S, P, dt) {
    const scale = P.sens * 0.022, x = S.counts.x * scale, y = S.counts.y * scale, [a, b] = S.look;
    S.counts.x = S.counts.y = 0;
    const turn = (v, dx, dy) => { v.yaw += dx; v.pitch = U.clamp(v.pitch - dy, -45, 45); };
    turn(b, x, y);
    S.past.push([x, y]); if (S.past.length > LATE) S.past.shift();
    if (P.left === 'Averaged') { let sx = 0, sy = 0; for (const p of S.past) { sx += p[0]; sy += p[1]; } turn(a, sx / LATE, sy / LATE); }
    else turn(a, x * dt * 60, y * dt * 60); // 60: the sensitivity felt right on the developer's 60 fps screen
    if (S.trail.length < 400) S.trail.push([S.hand.x, S.hand.y]);
  }

  function shoot(S) {
    S.shot = 0;
    S.look.forEach((v, k) => {
      S.hit[k] = -1;
      for (let i = 0; i < N; i++) if (S.gone[k][i] <= 0 && Math.hypot(wrap(i * GAP - v.yaw), high(i) - v.pitch) < 4.2) { S.hit[k] = i; S.gone[k][i] = 2.6; U.fx.add(S.bits[k], VW / 2, VH / 2, 22, { speed: 190, life: 0.7, color: i === S.target ? '#e5383b' : SKINS[i % 5][0], r: 4, g: 260 }); }
    });
    if (S.hit[1] === S.target) S.next = true;
  }
  const choose = (S) => { S.target = (S.target + (S.rnd() < 0.5 ? 1 : N - 1)) % N; S.next = false; };

  const fresh = () => {
    const look = [0, 1].map(() => ({ yaw: 0, pitch: high(0) }));
    return { t: 0, clock: 0, round: 0, look, counts: { x: 0, y: 0 }, past: [], hand: { x: 0, y: 0 }, lift: 0, trail: [], fps: 60, wait: 0, target: 1, next: false, shot: 9, hit: [-1, -1], gone: [new Float32Array(N), new Float32Array(N)], bits: [[], []], down: false, from: null, rnd: U.rng(11), done: 0, auto: true };
  };
  function move(S, dx, dy) { S.hand.x += dx; S.hand.y += dy; S.counts.x += dx; S.counts.y += dy; }
  function together(S, k) { const [a, b] = S.look; a.yaw += (b.yaw - a.yaw) * k; a.pitch += (b.pitch - a.pitch) * k; }

  define('mouse-look', {
    h: H,
    play: { controls: 'drag to aim, let go to shoot', tap: 'steer' },
    hint: 'Both screens get the same hand. Aim at the red balloon while the frame rate jumps, and watch the left one miss. Then let the left screen average the movement instead: it gets there, but late.',
    params: [
      { k: 'left', label: 'Left screen', type: 'select', options: ['Times frame time', 'Averaged'], v: 'Times frame time' },
      { k: 'slow', label: 'Slowest frame rate', min: 15, max: 60, step: 5, v: 30, unit: ' fps' },
      { k: 'sens', label: 'Sensitivity', min: 1, max: 5, step: 0.5, v: 2.5, unit: '' },
    ],
    init: fresh,
    update(S, dt, P, I) {
      S.t += dt; S.shot += dt;
      for (const g of S.gone) for (let i = 0; i < N; i++) g[i] -= dt;
      S.bits.forEach((b) => U.fx.step(b, dt));
      const scale = P.sens * 0.022;
      if (I.auto) {
        const before = S.clock; S.clock += dt;
        S.fps = [60, P.slow, 144][S.round % 3];
        if (!S.from) S.from = { x: wrap(S.target * GAP - S.look[1].yaw) / scale, y: -(high(S.target) - S.look[1].pitch) / scale };
        const go = ease((S.clock - 0.4) / 0.35) - ease((before - 0.4) / 0.35);
        move(S, S.from.x * go, S.from.y * go);
        if (before < 0.84 && S.clock >= 0.84) shoot(S);
        if (S.clock > 1.85) { // both screens line up again, and the hand lifts the mouse back to the middle
          const k = 1 - Math.exp(-14 * dt); together(S, k); S.hand.x -= S.hand.x * k; S.hand.y -= S.hand.y * k; S.lift = Math.sin(U.clamp((S.clock - 1.85) / 0.45, 0, 1) * Math.PI);
          S.trail.length = 0;
        }
        if (S.clock > 2.3) { S.clock = 0; S.round++; S.from = null; S.lift = 0; S.past.length = 0; together(S, 1); choose(S); }
      } else {
        if (S.auto) { S.auto = false; S.trail.length = 0; S.hand.x = S.hand.y = S.lift = 0; S.past.length = 0; together(S, 1); }
        S.clock += dt;
        S.fps = [P.slow, 144, 60][Math.floor(S.t / 0.9) % 3];
        const m = I.mouse;
        if (m.down && !S.down) { S.trail.length = 0; S.hand.x = S.hand.y = 0; S.last = [m.x, m.y]; S.past.length = 0; S.counts.x = S.counts.y = 0; together(S, 1); if (S.next) choose(S); }
        if (m.down && S.last) { move(S, (m.x - S.last[0]) * PX, (m.y - S.last[1]) * PX); S.last = [m.x, m.y]; }
        const key = (a, b) => (I.keys.has(a) ? 1 : 0) - (I.keys.has(b) ? 1 : 0), kx = key('ArrowRight', 'ArrowLeft'), ky = key('ArrowDown', 'ArrowUp');
        if (kx || ky) move(S, kx * 700 * dt, ky * 700 * dt);
        if ((!m.down && S.down) || I.pressed.has('Space')) S.fire = 0.08; // the last reports still have to reach a slow frame
        if (S.fire > 0 && (S.fire -= dt) <= 0) { shoot(S); S.done = 1; }
        if (S.done && !m.down && S.shot > 1) { together(S, 1 - Math.exp(-8 * dt)); if (S.shot > 1.6) { S.done = 0; if (S.next) choose(S); } }
        S.down = m.down;
      }
      S.wait += dt;
      const step = 1 / S.fps;
      while (S.wait >= step) { S.wait -= step; frame(S, P, step); }
    },
    draw(ctx, S, P) {
      if (!desk) paintDesk();
      ctx.drawImage(desk, 0, 0, W, H);
      for (let k = 0; k < 2; k++) screen(ctx, S, P, k);

      // the mat, the frames and the mouse
      const mx = PAD.x + PAD.w / 2, my = PAD.y + PAD.h / 2 + 2, spot = (x, y) => [mx + U.clamp(x / PX, -132, 132), my + U.clamp(y / PX, -32, 32)];
      const slow = S.fps < 50, ink = slow ? '#ffb3a7' : '#bff3e0';
      ctx.fillStyle = ink;
      for (const p of S.trail) { const [x, y] = spot(p[0], p[1]); ctx.beginPath(); ctx.arc(x, y, slow ? 3.2 : 2, 0, 7); ctx.fill(); }
      const [x, y] = spot(S.hand.x, S.hand.y), up = S.lift * 7;
      ctx.strokeStyle = '#1b1f24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 20 - up); ctx.bezierCurveTo(x, y - 50, mx, PAD.y + 6, mx, VY + VH); ctx.stroke();
      ctx.fillStyle = '#0a1c2266'; ctx.beginPath(); ctx.ellipse(x + 2 + up, y + 5 + up, 16, 24, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(x - 15, 0, x + 15, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c9ccd2');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y - up, 15, 23, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8b9099'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 14, y - 5 - up); ctx.lineTo(x + 14, y - 5 - up); ctx.moveTo(x, y - 23 - up); ctx.lineTo(x, y - 5 - up); ctx.stroke();
      if (S.shot < 0.15) { ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.ellipse(x, y - up, 15, 23, 0, Math.PI, Math.PI * 1.5); ctx.lineTo(x, y - 5 - up); ctx.lineTo(x - 14, y - 5 - up); ctx.fill(); }
      else { ctx.fillStyle = '#5b616b'; ctx.fillRect(x - 2, y - 17 - up, 4, 8); }

      ctx.save(); ctx.translate(84, 308); ctx.rotate(-0.05);
      U.text(ctx, String(S.fps), 0, 6, slow ? '#b3261e' : '#3c3320', 32, 'center');
      U.text(ctx, 'frames a second', 0, 26, '#5d5030', 12, 'center');
      ctx.restore();
    },
  });

  const ridge = (a, k) => (k === 0 ? 5 + 2.6 * Math.sin(a * 5) + 1.5 * Math.sin(a * 13 + 1) : k === 1 ? 1.2 + 1.8 * Math.sin(a * 7 + 2) + 0.8 * Math.sin(a * 17) : -4.5 + 1.4 * Math.sin(a * 6 + 4) + 0.5 * Math.sin(a * 23));
  function screen(ctx, S, P, k) {
    const v = S.look[k], cx = VW / 2, cy = VH / 2, X = (yaw) => cx + F * Math.tan(wrap(yaw - v.yaw) * RAD), Y = (up) => cy - F * Math.tan((up - v.pitch) * RAD);
    ctx.save(); ctx.translate(VX[k], VY);
    ctx.fillStyle = '#1a1310aa'; ctx.beginPath(); ctx.roundRect(-3, 2, VW + 8, VH + 8, 12); ctx.fill();
    ctx.fillStyle = '#191b20'; ctx.beginPath(); ctx.roundRect(-5, -5, VW + 10, VH + 10, 11); ctx.fill();
    ctx.beginPath(); ctx.roundRect(0, 0, VW, VH, 7); ctx.clip();
    const flat = Y(0), sky = ctx.createLinearGradient(0, flat - 300, 0, flat);
    sky.addColorStop(0, '#5aa9d6'); sky.addColorStop(0.55, '#a9d8e6'); sky.addColorStop(1, '#ffe3c2');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, VW, VH);
    for (let i = 0; i < 9; i++) { const a = wrap(i * 40 + 11 - v.yaw); if (Math.abs(a) > 42) continue; const x = X(i * 40 + 11), y = Y(13 + (i * 7) % 9); ctx.fillStyle = '#ffffffb0'; for (const [dx, r] of [[-24, 10], [-9, 15], [9, 17], [25, 11]]) { ctx.beginPath(); ctx.arc(x + dx, y - r * 0.5, r, 0, 7); ctx.fill(); } }
    for (let n = 0; n < 2; n++) hill(n);
    for (let i = 0; i < N; i++) {
      if (Math.abs(wrap(i * GAP - v.yaw)) > 40) continue;
      const grow = S.gone[k][i] > 0 ? ease((0.5 - S.gone[k][i]) / 0.5) : 1; if (grow <= 0) continue;
      balloon(ctx, X(i * GAP), Y(high(i)), 19 * grow, i === S.target ? ['#ff6b5e', '#c9252b'] : SKINS[i % 5], i === S.target);
    }
    hill(2);
    function hill(n) {
      ctx.fillStyle = ['#8fb8b0', '#6ea37c', '#4a8060'][n]; ctx.beginPath(); ctx.moveTo(0, VH + 2);
      for (let x = 0; x <= VW + 6; x += 6) ctx.lineTo(x, Y(ridge((v.yaw + Math.atan((x - cx) / F) / RAD) * RAD, n)));
      ctx.lineTo(VW + 6, VH + 2); ctx.fill();
      if (n === 2) for (let i = 0; i < 60; i++) { const a = i * 6 + (i * 37 % 5); if (Math.abs(wrap(a - v.yaw)) > 34) continue; const x = X(a), y = Y(ridge(a * RAD, 2)) + 3, s = 9 + i * 13 % 8; ctx.fillStyle = i % 3 ? '#2f6149' : '#3b7355'; ctx.beginPath(); ctx.moveTo(x, y - s * 2); ctx.lineTo(x + s * 0.6, y); ctx.lineTo(x - s * 0.6, y); ctx.fill(); }
    }
    for (const b of S.bits[k]) { ctx.globalAlpha = U.clamp(b.life / b.max, 0, 1); ctx.fillStyle = b.color; ctx.fillRect(b.x - b.r, b.y - b.r / 2, b.r * 2, b.r); }
    ctx.globalAlpha = 1;

    // where this screen points
    const late = S.shot < 1.1, struck = late && S.hit[k] >= 0;
    for (const [w, c] of [[5, '#1d2730'], [2.4, struck ? '#8dffb0' : '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(cx + dx * 6, cy + dy * 6); ctx.lineTo(cx + dx * 15, cy + dy * 15); } ctx.stroke(); }
    ctx.lineCap = 'butt';
    const gap = wrap(S.target * GAP - v.yaw);
    if (Math.abs(gap) > 31) { const s = Math.sign(gap), x = s > 0 ? VW - 12 : 12; ctx.fillStyle = '#e5383b'; ctx.beginPath(); ctx.moveTo(x + s * 6, cy); ctx.lineTo(x - s * 9, cy - 12); ctx.lineTo(x - s * 9, cy + 12); ctx.fill(); }

    const name = k ? 'Counts only' : P.left === 'Averaged' ? 'Averaged' : 'Counts × frame time';
    U.tag(ctx, 10, 20, name, C.ink, 'left');
    const b = S.look[1], off = Math.round(Math.hypot(v.yaw - b.yaw, v.pitch - b.pitch));
    U.tag(ctx, VW - 10, VH - 16, off ? `${off}° from the hand` : 'follows the hand', off ? C.bad : C.good, 'right');
    if (late) { ctx.save(); ctx.translate(cx, cy - 36 - 8 * ease(S.shot * 5)); U.tag(ctx, 0, 0, struck ? 'Pop!' : 'Missed', struck ? C.good : C.bad); ctx.restore(); }
    ctx.restore();
  }

  function balloon(ctx, x, y, r, [light, dark], mark) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.15); g.addColorStop(0, '#fff6e6'); g.addColorStop(0.3, light); g.addColorStop(1, dark);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.86, Math.PI * 2.14); ctx.quadraticCurveTo(x + r * 0.7, y + r * 0.9, x + r * 0.24, y + r * 1.35); ctx.lineTo(x - r * 0.24, y + r * 1.35); ctx.quadraticCurveTo(x - r * 0.7, y + r * 0.9, x - r * 0.9, y + r * 0.42); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + r * 0.1, r * 0.42, r * 1.05, 0, 0, 7); ctx.stroke();
    if (mark) { ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 7); ctx.stroke(); }
    ctx.strokeStyle = '#6b4a33'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - r * 0.2, y + r * 1.35); ctx.lineTo(x - r * 0.18, y + r * 1.7); ctx.moveTo(x + r * 0.2, y + r * 1.35); ctx.lineTo(x + r * 0.18, y + r * 1.7); ctx.stroke();
    ctx.fillStyle = '#8a5a3b'; ctx.fillRect(x - r * 0.24, y + r * 1.7, r * 0.48, r * 0.34);
  }
})();
