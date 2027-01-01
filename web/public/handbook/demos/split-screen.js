// Two robots play on one television. The dynamic split is the real one: each robot gets its own camera, the two cameras become the
// same one when the robots are close, and the dividing line is the bisector between them. Everything inside a view is culled and drawn again.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 420, TV = { x: 26, y: 18, w: 588, h: 322 }, LAND = { w: 1900, h: 1150 }, RED = '#ff6b57', BLUE = '#4fc6ff';
  const pond = (x, y) => Math.min(Math.hypot((x - 560) / 190, (y - 720) / 110), Math.hypot((x - 1400) / 230, (y - 360) / 120)) ;
  const THINGS = (() => {
    const r = U.rng(12), out = [], put = (kind, n, gap) => { for (let k = 0, tries = 0; k < n && tries < 4000; tries++) { const x = 40 + r() * (LAND.w - 80), y = 50 + r() * (LAND.h - 80); if (pond(x, y) < 1.15 || out.some((o) => Math.hypot(o.x - x, o.y - y) < gap)) continue; out.push({ kind, x, y, s: 0.8 + r() * 0.5, v: Math.floor(r() * 4) }); k++; } };
    put('tree', 105, 52); put('rock', 40, 36); put('mushroom', 60, 28); put('flower', 300, 13); return out.sort((a, b) => a.y - b.y);
  })();
  const PETALS = ['#ffdf6b', '#ff9dbb', '#ffffff', '#b79cff'];

  const stamps = {};
  function stamp(kind, v) { // one painted picture for each kind, drawn many times
    const key = kind + v; if (stamps[key]) return stamps[key];
    const cv = document.createElement('canvas'); cv.width = cv.height = 220; const c = cv.getContext('2d'); c.scale(2, 2); c.translate(55, 96);
    const blob = (x, y, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    if (kind !== 'flower') blob(4, 1, kind === 'tree' ? 25 : 14, kind === 'tree' ? 9 : 5, 'rgba(20,60,70,.28)');
    if (kind === 'tree') {
      c.fillStyle = '#8b5a3c'; c.fillRect(-5, -24, 10, 25); c.fillStyle = '#6e4330'; c.fillRect(1, -24, 4, 25);
      const [a, b, d] = [['#2e8f6f', '#44b27d', '#7ad694'], ['#398f4e', '#5bb558', '#9bdc70'], ['#e0793e', '#f79b4b', '#ffc76d'], ['#2e8f6f', '#44b27d', '#7ad694']][v];
      blob(0, -42, 29, 26, a); blob(-3, -48, 25, 22, b); blob(-8, -56, 14, 11, d);
    } else if (kind === 'rock') { blob(0, -7, 15, 11, '#70809a'); blob(-2, -10, 12, 8, '#93a5ba'); blob(-5, -13, 6, 3.5, '#c0cfd8'); } else if (kind === 'mushroom') { c.fillStyle = '#fff1d6'; c.fillRect(-4, -12, 8, 12); blob(0, -14, 12, 9, '#e24f5f'); c.fillStyle = '#fff1d6'; c.fillRect(-5, -11, 10, 4); blob(-5, -17, 2.4, 2, '#fff'); blob(4, -19, 2.2, 1.8, '#fff'); blob(6, -13, 1.8, 1.5, '#fff'); } else { c.fillStyle = '#3f9a5d'; c.fillRect(-1, -8, 2, 8); for (let k = 0; k < 5; k++) blob(Math.cos(k * 1.256) * 3.4, -10 + Math.sin(k * 1.256) * 3.4, 2.5, 2.5, PETALS[v]); blob(0, -10, 2, 2, '#f09b3d'); }
    return (stamps[key] = cv);
  }
  let turf = null;
  function ground() { // at half size: soft patches need no more
    turf = document.createElement('canvas'); turf.width = LAND.w / 4; turf.height = LAND.h / 4; const c = turf.getContext('2d'), img = c.createImageData(turf.width, turf.height), d = img.data;
    for (let y = 0; y < turf.height; y++) for (let x = 0; x < turf.width; x++) { const wx = x * 4, wy = y * 4, p = pond(wx, wy) + (U.vnoise(x / 9, y / 9, 3) - 0.5) * 0.16, n = U.vnoise(x / 22, y / 22, 6) + U.vnoise(x / 7, y / 7, 8) * 0.25, path = Math.abs(wy - 560 - Math.sin(wx / 210) * 130), i = (y * turf.width + x) * 4, q = p < 0.8 ? [66, 172, 205] : p < 0.96 ? [112, 208, 220] : p < 1.07 ? [247, 224, 164] : path < 24 ? [238, 208, 146] : n > 0.72 ? [132, 205, 112] : n > 0.5 ? [148, 217, 120] : [166, 226, 130]; d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; }
    c.putImageData(img, 0, 0);
  }

  // Where each camera looks. reach = how far from the middle of the screen a robot may stand before the picture has to split.
  function cameras(S, P) {
    const [a, b] = S.men, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dx = (b.x - a.x) / 2, dy = (b.y - a.y) / 2, half = Math.hypot(dx, dy) || 1;
    if (P.mode === 'Always split') return { views: [a, b].map((m, i) => ({ x: m.x + (i ? -TV.w / 4 : TV.w / 4), y: m.y - 12, side: i })), line: 1, nx: 1, ny: 0 };
    if (P.mode === 'One camera') return { views: [{ x: S.cam.x, y: S.cam.y, side: -1 }], line: 0, nx: 1, ny: 0 };
    const nx = dx / half, ny = dy / half, reach = Math.min(P.reach / 2, TV.w * 0.27 / Math.max(0.001, Math.abs(nx)), TV.h * 0.27 / Math.max(0.001, Math.abs(ny))), off = Math.min(half, reach);
    if (half <= reach) return { views: [{ x: mid.x, y: mid.y - 12, side: -1 }], line: 0, nx, ny };
    return { views: [a, b].map((m, i) => ({ x: m.x + nx * off * (i ? -1 : 1), y: m.y - 12 + ny * off * (i ? -1 : 1), side: i })), line: clamp((half - reach) / 26, 0, 1), nx, ny };
  }
  // The part of the screen on one side of the dividing line through the middle, as a polygon.
  function region(side, nx, ny) {
    const s = side ? 1 : -1, w = TV.w / 2, h = TV.h / 2, box = [[-w, -h], [w, -h], [w, h], [-w, h]], out = [], at = (p) => (p[0] * nx + p[1] * ny) * s;
    box.forEach((p, k) => { const q = box[(k + 1) % 4], u = at(p), v = at(q); if (u >= 0) out.push(p); if (u * v < 0) { const f = u / (u - v); out.push([lerp(p[0], q[0], f), lerp(p[1], q[1], f)]); } }); return out;
  }
  function robot(ctx, m, t, pushed) {
    const c = m.color; ctx.fillStyle = 'rgba(20,60,70,.3)'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 1, 19, 7, 0, 0, 7); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = c; ctx.beginPath(); ctx.ellipse(m.x, m.y + 1, 23, 9, 0, 0, 7); ctx.stroke();
    U.hero(ctx, m.x + (pushed ? Math.sin(t * 40) : 0), m.y, { h: 50, color: c, face: m.face, run: m.move ? m.step : undefined });
  }
  function drawView(ctx, S, view, shape, P) {
    const ox = view.x - TV.w / 2, oy = view.y - TV.h / 2; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of shape) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 += view.x; x1 += view.x; y0 += view.y; y1 += view.y; ctx.save(); ctx.beginPath(); shape.forEach(([x, y]) => ctx.lineTo(x + TV.w / 2, y + TV.h / 2)); ctx.closePath(); ctx.clip(); ctx.fillStyle = '#58b9a6'; ctx.fillRect(0, 0, TV.w, TV.h); ctx.translate(-ox, -oy); ctx.imageSmoothingEnabled = true; ctx.drawImage(turf, 0, 0, LAND.w, LAND.h);
    let n = 0, next = 0; const men = [...S.men].sort((a, b) => a.y - b.y), lean = P.light && view.side >= 0;
    for (const o of THINGS) {
      if (lean && o.kind === 'flower') continue; // decorations are the first thing to go in a split picture
      const r = 56 * o.s; if (o.x + r < x0 || o.x - r > x1 || o.y + 12 < y0 || o.y - 90 * o.s > y1) continue;
      while (next < 2 && men[next].y < o.y) { robot(ctx, men[next], S.t, S.pushed === men[next]); next++; }
      const sway = o.kind === 'tree' || o.kind === 'flower' ? Math.sin(S.t * 1.6 + o.x) * 0.02 : 0; ctx.save(); ctx.translate(o.x, o.y); ctx.transform(1, 0, sway * 2, 1, 0, 0); ctx.scale(o.s, o.s); if (o.kind === 'tree' && men.some((m) => m.y < o.y && o.y - m.y < 80 * o.s && Math.abs(m.x - o.x) < 36 * o.s)) ctx.globalAlpha = 0.45; ctx.drawImage(stamp(o.kind, o.v), -55, -96, 110, 110); ctx.restore(); n++;
    }
    while (next < 2) { robot(ctx, men[next], S.t, S.pushed === men[next]); next++; } ctx.restore(); return n + 2;
  }

  define('split-screen', {
    h: H,
    hint: 'Walk the red robot away from the blue one. The picture splits, and the line turns with them. The number on the couch counts the things that each view draws.',
    play: { controls: 'arrow keys, or press where the red robot should go', tap: 'steer' },
    params: [
      { k: 'mode', label: 'Camera', type: 'select', options: ['Split when apart', 'One camera', 'Always split'], v: 'Split when apart' },
      { k: 'reach', label: 'Split when this far apart', min: 80, max: 320, step: 20, v: 240, unit: '' },
      { k: 'light', label: 'No flowers when split', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, men: [{ x: 900, y: 590, color: RED, step: 0, face: 1, move: false }, { x: 1020, y: 560, color: BLUE, step: 0, face: -1, move: false }], cam: { x: 960, y: 563 }, drawn: [0, 0], show: [0, 0], line: 0, pushed: null }),
    update(S, dt, P, I) {
      S.t += dt; const [a, b] = S.men, t = S.t; let vx = 0, vy = 0;
      if (I.auto) { // apart and together again, around a meeting point that wanders
        const swing = Math.sin(t * 0.72 - 0.3), apart = 60 + 250 * Math.max(0, swing) ** 0.7, turn = 0.25 + t * 0.21, cx = 960 + Math.sin(t * 0.13) * 260, cy = 570 + Math.sin(t * 0.19) * 110; S.aim = [[cx - Math.cos(turn) * apart, cy - Math.sin(turn) * apart * 0.8], [cx + Math.cos(turn) * apart, cy + Math.sin(turn) * apart * 0.8]];
        vx = S.aim[0][0] - a.x; vy = S.aim[0][1] - a.y; const d = Math.hypot(vx, vy), k = clamp(d / 30, 0, 1) / (d || 1); vx *= k; vy *= k;
      } else {
        const on = (...keys) => keys.some((k) => I.keys.has(k)); vx = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'); vy = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
        if (I.mouse.down && S.at) { const dx = I.mouse.x - S.at[0], dy = I.mouse.y - S.at[1], d = Math.hypot(dx, dy); if (d > 12) { vx = dx / d; vy = dy / d; } } const d = Math.hypot(vx, vy); if (d > 1) { vx /= d; vy /= d; }
      }
      const g = S.aim && I.auto ? S.aim[1] : [1020 + Math.sin(t * 0.5) * 130, 560 + Math.sin(t * 0.83) * 80], bx = g[0] - b.x, by = g[1] - b.y, bd = Math.hypot(bx, by), bk = clamp(bd / 30, 0, 1) / (bd || 1); S.pushed = null;
      [[a, vx, vy], [b, bx * bk, by * bk]].forEach(([m, x, y]) => {
        const was = [m.x, m.y]; m.x = clamp(m.x + x * 190 * dt, 40, LAND.w - 40); m.y = clamp(m.y + y * 190 * dt, 70, LAND.h - 30);
        if (pond(m.x, m.y) < 0.99) { const c = Math.hypot((m.x - 560) / 190, (m.y - 720) / 110) < 1 ? [560, 720] : [1400, 360], f = 1.0 / Math.max(0.05, pond(m.x, m.y)); m.x = c[0] + (m.x - c[0]) * f; m.y = c[1] + (m.y - c[1]) * f; }
        if (P.mode === 'One camera') { const o = m === a ? b : a, mw = TV.w - 70, mh = TV.h - 90; let hit = false; if (Math.abs(m.x - o.x) > mw) { m.x = Math.abs(was[0] - o.x) > mw ? lerp(m.x, o.x + Math.sign(m.x - o.x) * mw, Math.min(1, dt * 8)) : o.x + Math.sign(m.x - o.x) * mw; hit = true; } if (Math.abs(m.y - o.y) > mh) { m.y = Math.abs(was[1] - o.y) > mh ? lerp(m.y, o.y + Math.sign(m.y - o.y) * mh, Math.min(1, dt * 8)) : o.y + Math.sign(m.y - o.y) * mh; hit = true; } if (hit) S.pushed = m; }
        m.move = Math.hypot(x, y) > 0.1; if (m.move) { m.step += dt * 190 * 0.11 * Math.hypot(x, y); if (Math.abs(x) > 0.15) m.face = Math.sign(x); }
      });
      S.cam.x = (a.x + b.x) / 2; S.cam.y = (a.y + b.y) / 2 - 12;
    },
    draw(ctx, S, P) {
      U.clear(ctx, H, '#2b2140'); if (!turf) ground();
      const wall = ctx.createLinearGradient(0, 0, 0, H); wall.addColorStop(0, '#3a2b55'); wall.addColorStop(1, '#211832'); ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H); U.glow(ctx, W / 2, 210, 400, '#7fe0b0', 0.3);
      ctx.fillStyle = '#120e1c'; ctx.beginPath(); ctx.roundRect(TV.x - 10, TV.y - 10, TV.w + 20, TV.h + 20, 14); ctx.fill();
      const C = cameras(S, P), full = [[-TV.w / 2, -TV.h / 2], [TV.w / 2, -TV.h / 2], [TV.w / 2, TV.h / 2], [-TV.w / 2, TV.h / 2]];
      ctx.save(); ctx.translate(TV.x, TV.y); ctx.beginPath(); ctx.roundRect(0, 0, TV.w, TV.h, 6); ctx.clip(); S.drawn[0] = S.drawn[1] = 0;
      C.views.forEach((v, i) => { S.drawn[i] = drawView(ctx, S, v, v.side < 0 ? full : region(v.side, C.nx, C.ny), P); });
      const v0 = C.views[0]; S.at = [TV.x + S.men[0].x - v0.x + TV.w / 2, TV.y + S.men[0].y - 24 - v0.y + TV.h / 2];
      if (C.line > 0) { const L = 420, x = TV.w / 2, y = TV.h / 2, px = -C.ny * L, py = C.nx * L; ctx.lineCap = 'butt'; ctx.strokeStyle = '#120e1c'; ctx.lineWidth = 8 * C.line; ctx.beginPath(); ctx.moveTo(x - px, y - py); ctx.lineTo(x + px, y + py); ctx.stroke(); }
      if (S.pushed) { const m = S.pushed, x = m.x - S.cam.x + TV.w / 2, y = m.y - S.cam.y + TV.h / 2 - 66; ctx.fillStyle = m.color; ctx.beginPath(); ctx.roundRect(clamp(x - 42, 6, TV.w - 90), y - 18, 84, 26, 8); ctx.fill(); U.text(ctx, 'Held back', clamp(x, 48, TV.w - 48), y, '#1c1428', 13, 'center'); }
      ctx.restore();
      // the couch, with the two who hold the controllers
      ctx.fillStyle = '#16101f'; ctx.beginPath(); ctx.roundRect(70, 372, W - 140, 90, 24); ctx.fill(); ctx.fillStyle = '#5a2f55'; ctx.beginPath(); ctx.roundRect(76, 378, W - 152, 80, 20); ctx.fill(); ctx.fillStyle = '#6d3b63'; ctx.fillRect(96, 380, W - 192, 5);
      [[200, RED], [440, BLUE]].forEach(([x, c], i) => { const bob = Math.sin(S.t * 3 + i * 2) * 1.5; ctx.save(); ctx.translate(x, 384 + bob); ctx.rotate(Math.sin(S.t * 1.1 + i) * 0.05); ctx.fillStyle = '#1a1326'; ctx.beginPath(); ctx.roundRect(-27, -38, 54, 46, 13); ctx.fill(); ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(-23, -34, 46, 42, 10); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(-16, -34, 32, 4); ctx.fillStyle = '#1a1326'; ctx.fillRect(-2, -50, 4, 14); U.circle(ctx, 0, -52, 5, c); ctx.restore(); });
      const two = C.views.length === 2; if (S.two !== two || S.t - S.read > 0.2 || S.light !== P.light) { S.two = two; S.light = P.light; S.read = S.t; S.show = [...S.drawn]; } // read five times a second, so that the digits can be read
      const word = two ? `${S.show[0]} + ${S.show[1]}` : `${S.show[0]}`;
      U.text(ctx, word, 320, 417, '#ffe7b0', 22, 'center'); U.text(ctx, two ? 'drawn in two views' : 'things drawn once', 320, U.phone ? 390 : 395, '#dcc0d6', 11, 'center');
    },
  });
})();
