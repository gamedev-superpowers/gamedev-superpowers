// A ladybug on graph paper walks along an arrow made of two numbers, across and up. The pencil sketch beside it obeys
// the other rule, so on a diagonal you see how far the longer arrow carries it in the same time.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 380, TAU = Math.PI * 2;
  const UNIT = 80, CELL = 20, BEAT = 0.25; // pixels that an arrow of length 1 is drawn long; seconds between two dots
  const INK = '#27303a', ACROSS = '#0b8373', UP = '#6a3fc0', FAST = '#d23b2a', PAPER = '#f6efdc';
  const SPOTS = [[410, 58], [556, 250], [320, 250], [110, 300], [300, 110], [560, 110], [420, 300], [110, 190]];

  let sheet;
  function paper() {
    const c = document.createElement('canvas'), k = 2; c.width = W * k; c.height = H * k;
    const g = c.getContext('2d'), random = U.rng(7); g.scale(k, k);
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { g.fillStyle = random() < 0.5 ? '#ffffff55' : '#b59c6a18'; g.fillRect(random() * W, random() * H, 1 + random() * 3, 1); }
    for (let i = 0; i <= W / CELL; i++) { g.fillStyle = i % 4 ? '#8fc0cf55' : '#6fabc088'; g.fillRect(i * CELL, 0, 1, H); }
    for (let i = 0; i <= H / CELL; i++) { g.fillStyle = i % 4 ? '#8fc0cf55' : '#6fabc088'; g.fillRect(0, i * CELL, W, 1); }
    for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(139,90,43,${0.05 + random() * 0.05})`; g.lineWidth = 2 + random() * 6; g.beginPath(); g.arc(498 + random() * 3, 196 + random() * 3, 48, random() * 6, 5 + random() * 6); g.stroke(); }
    // a pencil across the lower corner
    g.save(); g.translate(566, 356); g.rotate(-0.16);
    g.fillStyle = '#00000022'; g.fillRect(-104, 5, 220, 15);
    g.fillStyle = '#f0b429'; g.fillRect(-90, -8, 220, 6); g.fillStyle = '#dd9a14'; g.fillRect(-90, -2, 220, 6); g.fillStyle = '#b87a0c'; g.fillRect(-90, 4, 220, 5);
    g.fillStyle = '#ecd0a0'; g.beginPath(); g.moveTo(-90, -8); g.lineTo(-116, 0.5); g.lineTo(-90, 9); g.fill();
    g.fillStyle = INK; g.beginPath(); g.moveTo(-108, -2); g.lineTo(-116, 0.5); g.lineTo(-108, 3.2); g.fill();
    g.restore();
    const shade = g.createRadialGradient(W / 2, H / 2, 180, W / 2, H / 2, 420); shade.addColorStop(0, '#0000'); shade.addColorStop(1, '#6b4a1c33');
    g.fillStyle = shade; g.fillRect(0, 0, W, H);
    return c;
  }

  function ladybug(ctx, x, y, a, walk, sketch) { // sketch: the color of the pencil
    ctx.save(); ctx.translate(x, y);
    if (!sketch) { ctx.fillStyle = '#3a2a1033'; ctx.beginPath(); ctx.ellipse(4, 6, 21, 17, 0, 0, TAU); ctx.fill(); }
    ctx.rotate(a); ctx.lineCap = 'round';
    ctx.strokeStyle = sketch || INK; ctx.lineWidth = sketch ? 2 : 2.6;
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) {
      const swing = Math.sin(walk + i * 2.1 + (s > 0 ? Math.PI : 0)) * 4;
      ctx.beginPath(); ctx.moveTo(i * 8, s * 11); ctx.lineTo(i * 11 + swing, s * 21); ctx.stroke();
    }
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(18, s * 3); ctx.quadraticCurveTo(25, s * 4, 28, s * 9); ctx.stroke(); }
    const body = (rx, cx, ry) => { ctx.beginPath(); ctx.ellipse(cx, 0, rx, ry, 0, 0, TAU); };
    if (sketch) {
      ctx.setLineDash([4, 3]); body(8, 15, 9); ctx.stroke(); body(18, 0, 16); ctx.fillStyle = '#ffffffaa'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(14, 0); ctx.stroke(); ctx.setLineDash([]); ctx.restore(); return;
    }
    ctx.fillStyle = INK; body(8, 15, 10); ctx.fill();
    ctx.fillStyle = '#fff'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(18, s * 5, 2.3, 0, TAU); ctx.fill(); }
    const shell = ctx.createRadialGradient(-3, -5, 2, 0, 0, 20); shell.addColorStop(0, '#ff8a5c'); shell.addColorStop(0.45, '#e8432a'); shell.addColorStop(1, '#a8231a');
    ctx.fillStyle = shell; body(18, 0, 16); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.fillStyle = INK; for (const [px, py, r] of [[-8, 7, 3.4], [-8, -7, 3.4], [4, 8, 3], [4, -8, 3], [-1, 3.5, 2], [-1, -3.5, 2]]) { ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); }
    ctx.restore();
  }

  function cookie(ctx, x, y, t) {
    const r = 13 + Math.sin(t * 3) * 0.8;
    ctx.fillStyle = '#3a2a1030'; ctx.beginPath(); ctx.arc(x + 3, y + 4, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c98a45'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e0aa66'; ctx.beginPath(); ctx.arc(x - 1.5, y - 2, r * 0.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#5b3317'; for (const [a, d] of [[0.4, 6], [2, 7], [3.4, 5], [4.9, 7.5], [1.2, 1]]) { ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 0, TAU); ctx.fill(); }
  }

  // An arrow longer than 1 is divided by its length. A shorter one stays, so a small drag is still a slow walk.
  const whole = (v) => { const len = Math.hypot(v.x, v.y); return len > 1 ? { x: v.x / len, y: v.y / len } : v; };
  const num = (n) => (Math.abs(n) < 0.005 ? 0 : n).toFixed(2).replace('-', '−');

  function arrow(ctx, x, y, ex, ey, color, wide) {
    const a = Math.atan2(ey - y, ex - x), far = Math.hypot(ex - x, ey - y); if (far < 3) return;
    const head = Math.min(15, far), bx = ex - Math.cos(a) * head * 0.8, by = ey - Math.sin(a) * head * 0.8;
    ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = wide; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex - head * Math.cos(a - 0.45), ey - head * Math.sin(a - 0.45)); ctx.lineTo(ex - head * Math.cos(a + 0.45), ey - head * Math.sin(a + 0.45)); ctx.fill();
  }

  define('vectors', {
    h: H,
    play: { controls: 'arrow keys, or drag an arrow out of the ladybug', tap: 'steer' },
    hint: 'Hold right and up at once, or drag toward a corner. The pencil sketch uses the other rule: see how far the longer arrow carries it. Then switch off "Make the arrow one long" and count the spaces between the dots.',
    params: [
      { k: 'norm', label: 'Make the arrow one long', type: 'bool', v: true },
      { k: 'sketch', label: 'Show the other rule', type: 'bool', v: true },
      { k: 'speed', label: 'Speed', min: 40, max: 200, step: 10, v: 110, unit: ' px/s' },
    ],
    init: () => ({ t: 0, x: 104, y: 340, a: -0.78, v: { x: 0, y: 0 }, raw: { x: 0, y: 0 }, off: { x: 0, y: 0 }, walk: 0, dots: [], beat: 0, spot: 0, eaten: 0, crumbs: [] }),
    update(S, dt, P, I) {
      S.t += dt;
      let x = 0, y = 0;
      const [cx, cy] = SPOTS[S.spot];
      if (I.auto) { // the way two keys do it: both until one side fits, then the other alone
        const dx = cx - S.x, dy = cy - S.y;
        x = Math.abs(dx) > 5 ? Math.sign(dx) : 0; y = Math.abs(dy) > 5 ? Math.sign(dy) : 0;
      } else if (I.mouse.down) {
        const dx = I.mouse.x - S.x, dy = I.mouse.y - S.y, far = Math.max(Math.abs(dx), Math.abs(dy), UNIT);
        if (Math.hypot(dx, dy) > 6) { x = dx / far; y = dy / far; }
      } else {
        const on = (...keys) => keys.some((k) => I.keys.has(k));
        x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'); y = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
      }
      S.raw = { x, y };
      const one = whole(S.raw), v = P.norm ? one : S.raw, other = P.norm ? S.raw : one;
      S.v = v;
      const len = Math.hypot(v.x, v.y);
      S.x = clamp(S.x + v.x * P.speed * dt, 34, W - 34); S.y = clamp(S.y + v.y * P.speed * dt, 34, H - 34);
      if (len > 0.02) { const turn = Math.atan2(v.y, v.x) - S.a; S.a += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt)); }
      S.walk += len * P.speed * dt * 0.16;

      // The sketch starts from the ladybug on every diagonal, and comes back when both rules agree.
      const dx = other.x - v.x, dy = other.y - v.y;
      if (Math.hypot(dx, dy) > 0.02) { S.off.x = clamp(S.off.x + dx * P.speed * dt, -110, 110); S.off.y = clamp(S.off.y + dy * P.speed * dt, -110, 110); }
      else { const k = Math.exp(-5 * dt); S.off.x *= k; S.off.y *= k; }

      S.beat += dt;
      if (S.beat >= BEAT) { S.beat %= BEAT; if (len > 0.02) { S.dots.push({ x: S.x, y: S.y, fast: len > 1.01 }); if (S.dots.length > 34) S.dots.shift(); } }
      if (Math.hypot(cx - S.x, cy - S.y) < 26 || (I.auto && !x && !y)) { U.fx.add(S.crumbs, cx, cy, 12, { color: '#c98a45', speed: 110, g: 0, life: 0.6, r: 2.4 }); S.spot = (S.spot + 1) % SPOTS.length; S.eaten = 1; }
      S.eaten = Math.max(0, S.eaten - dt * 3);
      U.fx.step(S.crumbs, dt);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H); sheet ||= paper(); ctx.drawImage(sheet, 0, 0, W, H);
      const { x, y, v, raw } = S, len = Math.hypot(v.x, v.y), long = len > 1.01, color = long ? FAST : INK;

      S.dots.forEach((d, i) => { ctx.globalAlpha = 0.2 + 0.7 * (i / S.dots.length); U.circle(ctx, d.x, d.y, 3.6, d.fast ? FAST : INK); });
      ctx.globalAlpha = 1;
      for (const c of S.crumbs) { ctx.globalAlpha = c.life / c.max; U.circle(ctx, c.x, c.y, c.r, c.color); } ctx.globalAlpha = 1;

      // every arrow of length 1 ends on the circle; two keys at once reach the corner of the square
      ctx.fillStyle = '#ffffff55'; ctx.beginPath(); ctx.arc(x, y, UNIT, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = '#27303a55'; ctx.lineWidth = 1.2; ctx.setLineDash([5, 5]); ctx.strokeRect(x - UNIT, y - UNIT, UNIT * 2, UNIT * 2); ctx.setLineDash([]);
      cookie(ctx, ...SPOTS[S.spot], S.t);

      const gap = Math.hypot(S.off.x, S.off.y);
      if (P.sketch && gap > 2) { ctx.globalAlpha = clamp(gap / 14, 0, 1); ladybug(ctx, x + S.off.x, y + S.off.y, S.a, S.walk * (P.norm ? 1.41 : 0.71), P.norm ? FAST : INK); ctx.globalAlpha = 1; }
      ladybug(ctx, x, y, S.a, S.walk);

      const ex = x + v.x * UNIT, ey = y + v.y * UNIT;
      if (len > 0.02) {
        if (P.norm && Math.hypot(raw.x, raw.y) > 1.01) { ctx.strokeStyle = FAST; ctx.lineWidth = 2; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(x + raw.x * UNIT, y + raw.y * UNIT); ctx.stroke(); ctx.setLineDash([]); U.circle(ctx, x + raw.x * UNIT, y + raw.y * UNIT, 4, FAST); }
        ctx.lineCap = 'round'; ctx.lineWidth = 4;
        ctx.strokeStyle = ACROSS; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, y); ctx.stroke();
        ctx.strokeStyle = UP; ctx.beginPath(); ctx.moveTo(ex, y); ctx.lineTo(ex, ey); ctx.stroke();
        arrow(ctx, x, y, ex, ey, PAPER, 8); arrow(ctx, x, y, ex, ey, color, 4.5);
      }

      // the note with the two numbers, moved aside when the ladybug comes near
      const right = x < 300 && y < 190, nx = right ? W - 196 : 16, ny = 14;
      ctx.save(); ctx.translate(nx, ny); ctx.rotate(-0.012);
      ctx.fillStyle = '#3a2a1030'; ctx.fillRect(4, 5, 180, 92); ctx.fillStyle = '#fff8b8'; ctx.fillRect(0, 0, 180, 92);
      ctx.fillStyle = '#ffffff88'; ctx.fillRect(62, -7, 56, 15);
      U.text(ctx, 'across', 14, 29, ACROSS, 13); U.text(ctx, num(v.x), 166, 29, ACROSS, 15, 'right');
      U.text(ctx, 'up', 14, 51, UP, 13); U.text(ctx, num(-v.y), 166, 51, UP, 15, 'right'); // the canvas counts y downward
      ctx.fillStyle = '#27303a33'; ctx.fillRect(14, 59, 152, 1);
      U.text(ctx, 'long', 14, 81, color, 14); U.text(ctx, num(len), 166, 82, color, 19, 'right');
      ctx.restore();
    },
  });
})();
