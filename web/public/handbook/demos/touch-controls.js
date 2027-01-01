// A bee on a phone, steered by a thumb: with a stick painted on the glass, with a stick that appears where the thumb lands,
// or by dragging the bee itself. 4 px are 1 mm of the phone, so every size here is a real one.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U;
  const W = U.W, H = 420, MM = 4, SPEED = 165;
  const PX = 50, PY = 62, PW = 540, PH = 272;           // the glass: 135 by 68 mm
  const BASE = { x: PX + 92, y: PY + PH - 84 };         // the painted stick
  const MODES = ['Fixed stick', 'Floating stick', 'Drag the bee'];
  const FLOWERS = [[330, 130], [505, 250], [420, 95], [270, 235], [520, 120], [385, 270], [250, 120], [460, 180]];
  const PETALS = ['#ff8fb3', '#ffd257', '#b79bff', '#ff9d6b'];

  // U.arrow has a small head, which a thick line hides
  const arrow = (ctx, x0, y0, x1, y1, color, w) => { const a = Math.atan2(y1 - y0, x1 - x0), s = w * 2.6, c = Math.cos(a), n = Math.sin(a), bx = x1 - c * s, by = y1 - n * s; ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(bx, by); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx - n * s * 0.8, by + c * s * 0.8); ctx.lineTo(bx + n * s * 0.8, by - c * s * 0.8); ctx.fill(); ctx.lineCap = 'butt'; };

  let table, garden;
  const sheet = (paint) => { const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2); paint(g); return c; };
  function scenery() {
    table = sheet((g) => { // a checked picnic cloth
      g.fillStyle = '#fff3e4'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ef6f6c66'; for (let x = 0; x < W; x += 64) g.fillRect(x, 0, 32, H); for (let y = 0; y < H; y += 64) g.fillRect(0, y, W, 32);
      g.fillStyle = '#ffffff22'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
      g.save(); g.shadowColor = '#5a1f2a88'; g.shadowBlur = 22; g.shadowOffsetY = 12; g.fillStyle = '#25303f'; g.beginPath(); g.roundRect(PX - 30, PY - 13, PW + 60, PH + 26, 32); g.fill(); g.restore();
      g.strokeStyle = '#5b6c82'; g.lineWidth = 2; g.beginPath(); g.roundRect(PX - 28, PY - 11, PW + 56, PH + 22, 30); g.stroke();
      U.circle(g, PX + PW + 15, PY + PH / 2, 5, '#0f1620');
    });
    garden = sheet((g) => {
      const f = g.createLinearGradient(0, PY, 0, PY + PH); f.addColorStop(0, '#8fd694'); f.addColorStop(1, '#5fb98a'); g.fillStyle = f; g.fillRect(PX, PY, PW, PH);
      const rnd = U.rng(5);
      for (let k = 0; k < 46; k++) { g.fillStyle = k % 2 ? '#ffffff12' : '#1f7a5a16'; g.beginPath(); g.ellipse(PX + rnd() * PW, PY + rnd() * PH, 20 + rnd() * 46, 12 + rnd() * 22, rnd(), 0, 7); g.fill(); }
      for (let k = 0; k < 190; k++) { const x = PX + rnd() * PW, y = PY + rnd() * PH; g.strokeStyle = k % 3 ? '#3f9a73' : '#b5e8a4'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y - 6); g.lineTo(x, y); g.lineTo(x + 4, y - 7); g.stroke(); }
    });
  }

  function flower(ctx, x, y, r, color, t) {
    ctx.fillStyle = '#1f6b5240'; ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.85, 0, 0, 7); ctx.fill();
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + t; U.circle(ctx, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, color); }
    U.circle(ctx, x, y, r * 0.4, '#7a4a2b'); U.circle(ctx, x - 1, y - 1, r * 0.27, '#ffdf80');
  }
  function bee(ctx, x, y, angle, t) {
    ctx.fillStyle = '#1f6b5240'; ctx.beginPath(); ctx.ellipse(x + 7, y + 15, 16, 9, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, y + Math.sin(t * 7) * 2); ctx.rotate(angle);
    const flap = 0.75 + Math.sin(t * 70) * 0.25; ctx.fillStyle = '#eafaffd8'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-3, s * 14 * flap, 8, 13 * flap, s * 0.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#3a2b2b'; ctx.beginPath(); ctx.moveTo(-17, -4); ctx.lineTo(-25, 0); ctx.lineTo(-17, 4); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(-3, 0, 18, 12, 0, 0, 7); ctx.clip(); ctx.fillStyle = '#ffc933'; ctx.fillRect(-30, -20, 60, 40); ctx.fillStyle = '#3a2b2b'; ctx.fillRect(-14, -20, 6, 40); ctx.fillRect(-3, -20, 6, 40); ctx.fillStyle = '#ffffff44'; ctx.fillRect(-30, -12, 60, 7); ctx.restore();
    U.circle(ctx, 15, 0, 9, '#3a2b2b'); for (const s of [-1, 1]) { U.circle(ctx, 18, s * 4.5, 3, '#ffffff'); U.circle(ctx, 19, s * 4.5, 1.4, '#1b1414'); ctx.strokeStyle = '#3a2b2b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(20, s * 4); ctx.quadraticCurveTo(27, s * 5, 29, s * 10); ctx.stroke(); }
    ctx.restore();
  }

  const init = () => ({ t: 0, mode: 0, modeT: 0, caught: 0, goal: 0, bee: { x: 200, y: 150, a: 0, vx: 0, vy: 0 }, touch: null, was: false, thumb: { x: 120, y: H + 90, on: 0 }, wait: 0.35, push: 0, err: [1, 0.3], stick: null, move: [0, 0], meant: null, miss: null, hidden: 0, off: null, lands: 0, pops: [] });
  const modeOf = (S, P) => (P.control === 'Take turns' ? S.mode : MODES.indexOf(P.control));

  // The thumb as a tapered shape from the corner of the phone to its tip, used for the picture and for what it hides.
  function limb(S, P) { const r = P.size * MM / 2, left = S.side !== 1; return { x: S.thumb.x, y: S.thumb.y, r, bx: left ? PX - 60 : PX + PW + 60, by: PY + PH + 120, br: r * 1.45 }; }
  function covers(l, x, y) { const dx = l.bx - l.x, dy = l.by - l.y, u = clamp(((x - l.x) * dx + (y - l.y) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(l.x + dx * u - x, l.y + dy * u - y) < lerp(l.r, l.br, Math.min(1, u * 2.5)); }

  function change(S, mode) { S.mode = mode; S.modeT = 0; S.caught = 0; lift(S); S.wait = 0.45; S.miss = null; }
  function lift(S) { S.touch = null; S.stick = null; S.meant = null; S.wait = 0.28; S.push = 0; }

  // What the computer's thumb does. It aims at the stick from memory and misses by P.miss.
  function thumb(S, dt, P, mode, goal) {
    const b = S.bee, dx = goal[0] - b.x, dy = goal[1] - b.y, d = Math.hypot(dx, dy) || 1;
    if (!S.touch) {
      S.wait -= dt; if (S.wait > 0) return;
      if (mode === 2) S.touch = { x: b.x, y: b.y, from: [b.x, b.y] };
      else { const a = 0.5 + S.lands * 2.1, e = P.miss * MM; S.lands++; S.touch = { x: BASE.x + Math.cos(a) * e, y: BASE.y + Math.sin(a) * e }; S.touch.from = [S.touch.x, S.touch.y]; }
      S.push = 0; return;
    }
    S.push += dt;
    const t = S.touch;
    if (mode === 2) { const s = Math.min(d, 185 * dt); t.x += dx / d * s; t.y += dy / d * s; return; }
    S.meant = Math.atan2(dy, dx);
    const u = clamp(S.push / 0.18, 0, 1), reach = P.reach * MM * 0.9;
    if (mode === 0) { t.from[0] = lerp(t.from[0], BASE.x, dt * 0.4); t.from[1] = lerp(t.from[1], BASE.y, dt * 0.4); } // sees the mistake and slides back
    t.x = lerp(t.x, t.from[0] + dx / d * reach * u, 1 - Math.exp(-dt * 16)); t.y = lerp(t.y, t.from[1] + dy / d * reach * u, 1 - Math.exp(-dt * 16));
  }

  function update(S, dt, P, I) {
    dt = Math.min(dt, 0.04); S.t += dt; S.modeT += dt;
    if (P.control !== S.shown) { if (S.shown) { lift(S); S.caught = 0; S.miss = null; } S.shown = P.control; }
    if (P.control === 'Take turns' && (I.auto ? S.modeT > 5.2 : S.caught >= 3)) change(S, (S.mode + 1) % 3);
    const mode = modeOf(S, P), goal = FLOWERS[S.goal], b = S.bee, R = P.reach * MM;
    if (I.auto) thumb(S, dt, P, mode, goal);
    else {
      const m = I.mouse, inside = m.x > PX && m.x < PX + PW && m.y > PY && m.y < PY + PH;
      if (S.own !== true) { S.own = true; lift(S); }
      if (!m.down) { S.touch = null; S.stick = null; } else if (S.touch) { S.touch.x = m.x; S.touch.y = m.y; } else if (m.clicked && inside) S.touch = { x: m.x, y: m.y };
      S.meant = null;
    }
    const t = S.touch;
    if (t && !t.read) { // first contact
      t.read = true;
      if (mode === 0) { S.stick = { x: BASE.x, y: BASE.y }; S.miss = Math.hypot(t.x - BASE.x, t.y - BASE.y) / MM; t.dead = S.miss > P.reach * 2.4; } else if (mode === 1) { S.stick = { x: t.x, y: t.y }; S.miss = 0; } else { S.miss = null; t.dead = Math.hypot(t.x - b.x, t.y - b.y) > 64; t.grip = [b.x - t.x, b.y - t.y]; }
    }
    S.move = [0, 0];
    if (t && !t.dead) {
      if (mode === 2) {
        const k = 1 - Math.exp(-dt * 22), nx = lerp(b.x, t.x + t.grip[0], k), ny = lerp(b.y, t.y + t.grip[1], k);
        if (Math.hypot(nx - b.x, ny - b.y) > 0.4) b.to = Math.atan2(ny - b.y, nx - b.x);
        b.x = nx; b.y = ny; b.vx = b.vy = 0;
      } else if (S.stick) {
        let dx = t.x - S.stick.x, dy = t.y - S.stick.y, d = Math.hypot(dx, dy);
        if (mode === 1 && d > R) { S.stick.x = t.x - dx / d * R; S.stick.y = t.y - dy / d * R; }
        const k = d < R * 0.15 ? 0 : Math.min(1, d / R) / (d || 1); S.move = [dx * k, dy * k];
      }
    }
    if (mode !== 2) { const k = 1 - Math.exp(-dt * 9); b.vx = lerp(b.vx, S.move[0] * SPEED, k); b.vy = lerp(b.vy, S.move[1] * SPEED, k); b.x += b.vx * dt; b.y += b.vy * dt; if (Math.hypot(...S.move) > 0.1) b.to = Math.atan2(S.move[1], S.move[0]); }
    b.x = clamp(b.x, PX + 20, PX + PW - 20); b.y = clamp(b.y, PY + 20, PY + PH - 20);
    const turn = (b.to || 0) - b.a; b.a += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 12));
    S.off = S.meant != null && Math.hypot(...S.move) > 0.1 ? Math.abs(Math.atan2(Math.sin(S.meant - Math.atan2(S.move[1], S.move[0])), Math.cos(S.meant - Math.atan2(S.move[1], S.move[0])))) * 180 / Math.PI : null;
    if (Math.hypot(b.x - goal[0], b.y - goal[1]) < 26) { S.pops.push({ x: goal[0], y: goal[1], t: 0 }); S.caught++; S.goal = (S.goal + 1) % FLOWERS.length; if (I.auto && mode !== 2) lift(S); }
    for (const p of S.pops) p.t += dt; S.pops = S.pops.filter((p) => p.t < 0.7);
    // the thumb comes from the corner nearer to it, and leaves the same way
    if (t) { if (!S.was) S.side = t.x > PX + PW / 2 ? 1 : 0; S.thumb.x = lerp(S.thumb.x, t.x, 1 - Math.exp(-dt * 40)); S.thumb.y = lerp(S.thumb.y, t.y, 1 - Math.exp(-dt * 40)); if (!S.was) { S.thumb.x = t.x; S.thumb.y = t.y; } }
    S.was = !!t; S.thumb.on = lerp(S.thumb.on, t ? 1 : 0, 1 - Math.exp(-dt * 16));
    let n = 0; if (t) { const l = limb(S, P); for (let j = 0; j < 17; j++) for (let i = 0; i < 34; i++) if (covers(l, PX + (i + 0.5) * PW / 34, PY + (j + 0.5) * PH / 17)) n++; S.hidden = lerp(S.hidden, n / 578, 0.2); S.under = covers(l, b.x, b.y); } else { S.under = false; S.hidden *= Math.exp(-dt * 3); }
  }

  function draw(ctx, S, P) {
    if (!table) scenery();
    U.clear(ctx, H); ctx.drawImage(table, 0, 0, W, H);
    const mode = modeOf(S, P), goal = FLOWERS[S.goal], b = S.bee, R = P.reach * MM, t = S.touch;
    ctx.save(); ctx.beginPath(); ctx.roundRect(PX, PY, PW, PH, 18); ctx.clip();
    ctx.drawImage(garden, 0, 0, W, H);
    FLOWERS.forEach(([x, y], k) => { if (k !== S.goal) { ctx.globalAlpha = 0.5; flower(ctx, x, y, 12, PETALS[k % 4], k); ctx.globalAlpha = 1; } });
    const beat = 1 + Math.sin(S.t * 5) * 0.06; U.circle(ctx, goal[0], goal[1], 35 * beat, '#fff7c455'); ctx.lineWidth = 3; U.circle(ctx, goal[0], goal[1], 29 * beat, null, '#fff7c4'); flower(ctx, goal[0], goal[1], 21 * beat, PETALS[S.goal % 4], S.t * 0.4);
    // where the thumb meant to send the bee, and where the stick sent it
    if (mode !== 2 && Math.hypot(...S.move) > 0.1) {
      const a = Math.atan2(S.move[1], S.move[0]), wrong = S.off > 20;
      if (S.meant != null) { ctx.setLineDash([5, 6]); ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x + Math.cos(S.meant) * 30, b.y + Math.sin(S.meant) * 30); ctx.lineTo(goal[0] - Math.cos(S.meant) * 34, goal[1] - Math.sin(S.meant) * 34); if (Math.hypot(goal[0] - b.x, goal[1] - b.y) > 72) ctx.stroke(); ctx.setLineDash([]); }
      arrow(ctx, b.x + Math.cos(a) * 30, b.y + Math.sin(a) * 30, b.x + Math.cos(a) * 66, b.y + Math.sin(a) * 66, wrong ? '#ff3f5b' : '#ffffff', 5);
    }
    bee(ctx, b.x, b.y, b.a, S.t);
    for (const p of S.pops) { ctx.globalAlpha = 1 - p.t / 0.7; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, d = 18 + p.t * 60; U.circle(ctx, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 4, '#ffe27a'); } } ctx.globalAlpha = 1;
    const ring = (x, y, solid) => { U.circle(ctx, x, y, R + 9, '#123a3a55'); ctx.lineWidth = 3; U.circle(ctx, x, y, R + 9, null, solid ? '#ffffffd0' : '#ffffff90'); ctx.strokeStyle = '#ffffffc0'; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke(); };
    if (mode === 0) ring(BASE.x, BASE.y); else if (mode === 1 && S.stick) ring(S.stick.x, S.stick.y, true);
    // the thumb
    if (S.thumb.on > 0.03) {
      const l = limb(S, P), away = (1 - S.thumb.on) * 120, dir = Math.atan2(l.by - l.y, l.bx - l.x), nx = -Math.sin(dir), ny = Math.cos(dir);
      ctx.save(); ctx.translate(Math.cos(dir) * away, Math.sin(dir) * away); ctx.globalAlpha = 0.9 * clamp(S.thumb.on * 1.6, 0, 1);
      const skin = ctx.createLinearGradient(l.x - nx * l.r, l.y - ny * l.r, l.x + nx * l.r, l.y + ny * l.r); skin.addColorStop(0, '#b06a4a'); skin.addColorStop(0.5, '#d08a63'); skin.addColorStop(1, '#a35f42');
      const mx = lerp(l.x, l.bx, 0.4), my = lerp(l.y, l.by, 0.4);
      ctx.shadowColor = '#10302a77'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7; ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(l.x, l.y, l.r, dir + Math.PI / 2, dir - Math.PI / 2); ctx.lineTo(mx - nx * l.br, my - ny * l.br); ctx.lineTo(l.bx - nx * l.br, l.by - ny * l.br); ctx.lineTo(l.bx + nx * l.br, l.by + ny * l.br); ctx.lineTo(mx + nx * l.br, my + ny * l.br); ctx.closePath(); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.translate(l.x, l.y); ctx.rotate(dir); ctx.fillStyle = '#f3c5ab'; ctx.beginPath(); ctx.roundRect(-l.r * 0.78, -l.r * 0.56, l.r * 1.25, l.r * 1.12, [l.r * 0.5, l.r * 0.22, l.r * 0.22, l.r * 0.5]); ctx.fill(); ctx.fillStyle = '#ffffff55'; ctx.fillRect(-l.r * 0.5, -l.r * 0.38, l.r * 0.8, l.r * 0.16);
      ctx.strokeStyle = '#8d4f3766'; ctx.lineWidth = 2; for (const d of [1.5, 1.7]) { ctx.beginPath(); ctx.moveTo(l.r * d, -l.r * 0.5); ctx.quadraticCurveTo(l.r * (d + 0.12), 0, l.r * d, l.r * 0.5); ctx.stroke(); }
      ctx.restore();
      // how far the real contact is from the middle of the stick
      if (t && mode === 0 && !t.dead && t.from && S.push < 1.6) { arrow(ctx, BASE.x, BASE.y, t.from[0], t.from[1], '#ff3f5b', 3); }
      if (t) { U.circle(ctx, S.thumb.x, S.thumb.y, 6, '#ffffff'); U.circle(ctx, S.thumb.x, S.thumb.y, 3.5, '#25303f'); }
      if (S.under) { ctx.lineWidth = 3; ctx.setLineDash([5, 5]); U.circle(ctx, b.x, b.y, 24, null, '#ffffff'); ctx.setLineDash([]); }
    }
    ctx.restore();
    const plate = (x, w, y, label, fill, ink, align = 'center') => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, 32, 16); ctx.fill(); U.text(ctx, label, align === 'center' ? x + w / 2 : x + 16, y + 21, ink, 14, align); };
    MODES.forEach((name, k) => plate(50 + k * 184, 172, 9, name, k === mode ? '#25303f' : '#fff9f0', k === mode ? '#ffe27a' : '#8a5a5f'));
    const note = mode === 2 ? (S.under ? 'The bee is under the thumb' : 'Touch the bee to drag it') : S.off != null ? `Flies ${Math.round(S.off)}° off course` : S.miss != null ? `Thumb landed ${S.miss.toFixed(0)} mm off` : 'Put a thumb on the glass';
    const bad = mode === 2 ? S.under : S.off != null ? S.off > 20 : S.miss > 3;
    plate(50, 264, 368, note, bad ? '#ff5f70' : '#fff9f0', bad ? '#ffffff' : '#25303f');
    plate(326, 264, 368, `Hides ${Math.round(S.hidden * 100)}% of the screen`, '#fff9f0', '#25303f');
  }

  define('touch-controls', {
    h: H,
    hint: 'Hold and push on the glass to fly the bee to the bright flower. With the fixed stick, a thumb that lands beside the center already steers. The floating stick starts where you land. Dragging the bee needs no stick, and hides it.',
    play: { controls: 'hold and drag on the phone', tap: 'steer' },
    params: [
      { k: 'control', label: 'Control', type: 'select', options: ['Take turns', ...MODES], v: 'Take turns' },
      { k: 'miss', label: 'Thumb lands off by', min: 0, max: 16, step: 1, v: 9, unit: 'mm' },
      { k: 'size', label: 'Thumb width', min: 12, max: 26, step: 1, v: 18, unit: 'mm' },
      { k: 'reach', label: 'Full speed after', min: 5, max: 20, step: 1, v: 10, unit: 'mm' },
    ],
    init, update, draw,
  });
})();
