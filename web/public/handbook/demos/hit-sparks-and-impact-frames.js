// Hit sparks. A printed comic page: a boxing glove strikes wood, metal or jelly from any side, and a film strip
// keeps the frames of the last hit. Everything a hit draws is a function of its frame, so the strip can show any moment.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const INK = '#2a1f3d', PAPER = '#fbeed3', FLOOR = 268, LAST = 44, WIND = 7; // frames at 60 per second
  const SHOWN = [0, 2, 5, 10, 20, 34], STRIP = 312, CELL = 100, TALL = 76;    // the film strip
  const along = ['Along the blow', 'Round burst', 'Off'];

  const THINGS = [
    { name: 'wood', x: 120, y: 190, rx: 42, ry: 72, box: true, tint: '#ffe9bd', spark: '#ff9f43', hot: '#fff3c4', n: 7, speed: 23, width: 9 },
    { name: 'metal', x: 320, y: 196, rx: 62, ry: 64, tint: '#ffffff', spark: '#ffc21f', hot: '#ffffff', n: 12, speed: 34, width: 6.5 },
    { name: 'jelly', x: 520, y: 208, rx: 70, ry: 56, tint: '#ffd9ec', spark: '#ff5fa2', hot: '#ffe3ef', n: 7, speed: 21, width: 13 },
  ];

  // The first point of a thing on the way of the blow, and the direction its surface faces there.
  function contact(o, x, y, dx, dy) {
    if (o.box) {
      const tx = dx ? (Math.sign(-dx) * o.rx + o.x - x) / dx : -Infinity, ty = dy ? (Math.sign(-dy) * o.ry + o.y - y) / dy : -Infinity, t = Math.max(tx, ty);
      return { x: U.clamp(x + dx * t, o.x - o.rx, o.x + o.rx), y: U.clamp(y + dy * t, o.y - o.ry, o.y + o.ry), nx: tx > ty ? -Math.sign(dx) : 0, ny: tx > ty ? 0 : -Math.sign(dy) };
    }
    const px = (x - o.x) / o.rx, py = (y - o.y) / o.ry, vx = dx / o.rx, vy = dy / o.ry;
    const a = vx * vx + vy * vy, b = px * vx + py * vy, t = (-b - Math.sqrt(Math.max(0, b * b - a * (px * px + py * py - 1)))) / a;
    const hx = x + dx * t, hy = y + dy * t, nx = (hx - o.x) / o.rx ** 2, ny = (hy - o.y) / o.ry ** 2, n = Math.hypot(nx, ny) || 1;
    return { x: hx, y: hy, nx: nx / n, ny: ny / n };
  }

  function strike(S, index, angle, side = 0) { // side: how far beside the middle the blow lands, from -1 to 1
    const o = THINGS[index], dx = Math.cos(angle), dy = Math.sin(angle), rnd = U.rng(++S.seed * 77);
    const beside = U.clamp(side, -0.8, 0.8) * Math.min(o.rx, o.ry), at = contact(o, o.x - dx * 200 - dy * beside, o.y - dy * 200 + dx * beside, dx, dy);
    // The blow slides along the surface, or every streak would fly into the target.
    const into = Math.min(0, dx * at.nx + dy * at.ny);
    let ox = dx - at.nx * into + at.nx * 0.3, oy = dy - at.ny * into + at.ny * 0.3; const l = Math.hypot(ox, oy) || 1;
    const out = Math.atan2(oy / l, ox / l);
    const streaks = Array.from({ length: o.n }, (_, i) => ({ a: (rnd() - 0.5) * 1.1, round: (i + rnd() * 0.5) / o.n * TAU, v: o.speed * (0.5 + rnd() * 0.5), w: o.width * (0.7 + rnd() * 0.5) }));
    const bits = Array.from({ length: o.name === 'metal' ? 5 : 9 }, () => ({ a: out + (rnd() - 0.5) * 1.7, v: 2.4 + rnd() * 4.2, r: 4 + rnd() * 5, roll: rnd() * 6, turn: (rnd() - 0.5) * 0.5, lift: 1 + rnd() * 2.4 }));
    S.hit = { index, dx, dy, at, out, streaks, bits, roll: rnd() * TAU, f: -WIND };
    S.held = null;
  }

  const line = (c, w = 3) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
  function thing(c, o, h, t) {
    const f = h ? h.f : -1, live = f >= 0, soft = o.name === 'jelly' ? 1 : o.name === 'metal' ? 0.25 : 0.4;
    const shake = live ? Math.exp(-f / (soft === 1 ? 13 : 6)) * Math.cos(f * (soft === 1 ? 0.5 : 1.3)) : 0;
    c.save();
    c.fillStyle = 'rgba(42,31,61,.2)'; c.beginPath(); c.ellipse(o.x + 6, FLOOR + 2, o.rx * 1.25, 9, 0, 0, TAU); c.fill();
    c.translate(o.x, FLOOR);
    if (live) c.transform(1 - Math.abs(h.dx) * shake * 0.13 * soft, 0, -h.dx * shake * 0.22 * soft, 1 - h.dy * shake * 0.2 * soft, h.dx * shake * 7 * (1 - soft), 0);
    const top = o.y - o.ry - FLOOR;
    if (o.name === 'wood') {
      c.beginPath(); c.moveTo(-42, top + 12); c.lineTo(-42, 0); c.quadraticCurveTo(0, 11, 42, 0); c.lineTo(42, top + 12); c.closePath(); c.fillStyle = '#c9814a'; c.fill();
      c.save(); c.clip(); c.fillStyle = '#9c5b38'; c.fillRect(14, top, 30, 170); c.strokeStyle = '#7c432e'; c.lineWidth = 2.5; c.beginPath();
      for (const x of [-28, -12, 4, 24]) { c.moveTo(x, top + 26); c.bezierCurveTo(x + 7, top + 60, x - 8, top + 90, x + 3, 6); } c.stroke();
      c.fillStyle = '#f5e2b8'; for (const y of [-92, -82, -72]) { c.fillRect(-50, y, 100, 8); c.fillStyle = '#e8c98e'; } c.restore();
      c.beginPath(); c.moveTo(-42, top + 12); c.lineTo(-42, 0); c.quadraticCurveTo(0, 11, 42, 0); c.lineTo(42, top + 12); line(c, 3.5);
      c.beginPath(); c.ellipse(0, top + 12, 42, 13, 0, 0, TAU); c.fillStyle = '#f0bf82'; c.fill(); line(c, 3.5);
      for (const r of [0.66, 0.34]) { c.beginPath(); c.ellipse(0, top + 12, 42 * r, 13 * r, 0, 0, TAU); c.strokeStyle = '#a9683f'; c.lineWidth = 2; c.stroke(); }
    } else if (o.name === 'metal') { // a round kettle
      c.beginPath(); c.moveTo(-26, top + 5); c.bezierCurveTo(-34, top - 42, 34, top - 42, 26, top + 5); line(c, 11); c.strokeStyle = '#e0524d'; c.lineWidth = 5; c.stroke();
      c.beginPath(); c.ellipse(0, o.y - FLOOR, o.rx, o.ry, 0, 0, TAU); c.fillStyle = '#8fb3c7'; c.fill();
      c.save(); c.clip(); c.fillStyle = '#5f86a3'; c.beginPath(); c.ellipse(22, o.y - FLOOR + 20, 64, 62, 0, 0, TAU); c.fill(); c.fillStyle = '#8fb3c7'; c.beginPath(); c.ellipse(-10, o.y - FLOOR - 10, 60, 58, 0, 0, TAU); c.fill();
      c.fillStyle = '#eefaff'; c.beginPath(); c.ellipse(-28, o.y - FLOOR - 28, 9, 20, 0.6, 0, TAU); c.fill(); c.restore();
      c.beginPath(); c.ellipse(0, o.y - FLOOR, o.rx, o.ry, 0, 0, TAU); line(c, 3.5);
      c.beginPath(); c.ellipse(0, top + 9, 30, 8, 0, 0, TAU); c.fillStyle = '#b6d3e0'; c.fill(); line(c); U.circle(c, 0, top - 3, 7, '#e0524d'); line(c);
    } else {
      const body = () => { c.beginPath(); c.moveTo(-70, 0); c.bezierCurveTo(-66, -50, -58, -98, -44, top + 6); c.quadraticCurveTo(0, top - 10, 44, top + 6); c.bezierCurveTo(58, -98, 66, -50, 70, 0); c.quadraticCurveTo(0, 13, -70, 0); c.closePath(); };
      body(); c.fillStyle = '#f2569b'; c.fill(); c.save(); c.clip(); c.fillStyle = '#c93482'; for (const x of [-44, -8, 30]) { c.beginPath(); c.moveTo(x, 12); c.quadraticCurveTo(x + 8, -60, x * 0.7 + 10, top); c.lineTo(x * 0.7 + 20, top); c.quadraticCurveTo(x + 26, -60, x + 20, 12); c.fill(); }
      c.fillStyle = '#ffe9a8'; c.beginPath(); c.ellipse(0, top + 2, 50, 17, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-44, -58, 5, 18, 0.2, 0, TAU); c.fill(); c.restore(); body(); line(c, 3.5);
      U.circle(c, 0, top - 9, 9, '#e0322f'); line(c); c.beginPath(); c.moveTo(2, top - 17); c.quadraticCurveTo(4, top - 29, 14, top - 31); line(c, 2.5);
    }
    if (live && f < 5) { c.globalAlpha = 0.75 * (1 - f / 5); c.fillStyle = o.tint; if (o.box) c.fillRect(-42, top + 2, 84, o.ry * 2); else { c.beginPath(); c.ellipse(0, o.y - FLOOR, o.rx, o.ry, 0, 0, TAU); c.fill(); } }
    c.restore();
  }

  function glove(c, h) {
    if (!h || h.f > 16) return;
    const f = h.f, back = f < 0 ? 190 * (-f / WIND) ** 1.4 : f < 2 ? 0 : 150 * ((f - 2) / 14) ** 1.5, r = 25;
    c.save(); c.translate(h.at.x - h.dx * (back + r), h.at.y - h.dy * (back + r)); c.rotate(Math.atan2(h.dy, h.dx)); c.globalAlpha = f < 2 ? 1 : 1 - (f - 2) / 14;
    if (f < 1.5) { // smear: the glove stretched over the way it came
      const long = 120 * U.clamp((f + WIND) / 4, 0, 1) * (f < 0 ? 1 : 1 - f / 1.5); c.fillStyle = '#e0524d';
      for (const [y, w, l] of [[0, 21, 1], [-15, 7, 1.3], [14, 6, 1.18]]) { c.beginPath(); c.moveTo(0, y - w); c.lineTo(-long * l, y); c.lineTo(0, y + w); c.fill(); }
    }
    const squash = f >= 0 && f < 4 ? 1 - 0.24 * (1 - f / 4) : 1; c.translate(r * (1 - squash), 0); c.scale(squash, 2 - squash); if (h.dx < 0) c.scale(1, -1);
    c.beginPath(); c.roundRect(-44, -15, 24, 30, 5); c.fillStyle = '#fff6e2'; c.fill(); line(c);
    c.beginPath(); c.ellipse(0, 0, r, 23, 0, 0, TAU); c.fillStyle = '#e0524d'; c.fill(); line(c, 3.5);
    c.beginPath(); c.ellipse(-3, -13, 15, 9, 0.15, 0, TAU); c.fillStyle = '#f0756a'; c.fill(); line(c, 2.5);
    c.restore();
  }

  function effect(c, h, P) {
    if (!h || h.f < 0) return;
    const f = h.f, o = THINGS[h.index], { x, y } = h.at;
    if (P.debris && f >= 1) for (const b of h.bits) {
      const n = f - 1, px = x + Math.cos(b.a) * b.v * n, fall = y + (Math.sin(b.a) * b.v - b.lift) * n + 0.17 * n * n, py = Math.min(FLOOR + 6, fall), fade = U.clamp((LAST - f) / 10, 0, 1);
      c.save(); c.translate(px, py); c.rotate(b.roll + (fall > FLOOR ? 0 : b.turn * n)); c.scale(fade, fade); c.beginPath();
      if (o.name === 'wood') { c.moveTo(-b.r * 1.7, -2); c.lineTo(b.r * 1.5, -3.5); c.lineTo(b.r * 1.9, 1); c.lineTo(-b.r, 4); c.closePath(); c.fillStyle = '#e3a263'; }
      else if (o.name === 'metal') { c.rect(-b.r * 0.5, -b.r * 0.5, b.r, b.r); c.fillStyle = '#b6d3e0'; }
      else { c.ellipse(0, 0, b.r * 1.15, fall > FLOOR ? b.r * 0.55 : b.r, 0, 0, TAU); c.fillStyle = '#ff74b0'; if (fall > FLOOR) c.rotate(-b.roll); }
      c.fill(); line(c, 2); c.restore();
    }
    if (P.streaks !== 'Off' && f < 14) for (const s of h.streaks) {
      // Speed falls to 80% every frame, so the way so far is the sum of a geometric series.
      const a = P.streaks === along[0] ? h.out + s.a : s.round, v = s.v * 0.8 ** f, far = s.v * (1 - 0.8 ** f) / 0.2 + 6, long = v * 3.4;
      if (long < 2) continue;
      c.save(); c.translate(x + Math.cos(a) * far, y + Math.sin(a) * far); c.rotate(a);
      const shape = (g) => { c.beginPath(); c.moveTo(long * 0.5 + g * 2, 0); c.lineTo(long * 0.16, s.w * 0.6 + g); c.lineTo(-long * 0.55 - g * 2, 0); c.lineTo(long * 0.16, -s.w * 0.6 - g); c.closePath(); c.fill(); };
      c.fillStyle = INK; shape(2.5); c.fillStyle = s.w > o.width ? o.hot : o.spark; shape(0); c.restore();
    }
    if (P.flash && f < 4) {
      const size = (o.name === 'metal' ? 42 : 36) * (f < 1 ? 0.75 + f * 0.25 : 1 - ((f - 1) / 3) ** 2 * 0.85), points = o.name === 'jelly' ? 8 : 10;
      c.save(); c.translate(x + h.at.nx * 4, y + h.at.ny * 4); c.rotate(h.roll);
      for (const [r, color] of [[1.16, INK], [1, o.spark], [0.62, '#ffffff']]) { c.beginPath(); for (let i = 0; i < points * 2; i++) { const d = size * r * (i % 2 ? (o.name === 'jelly' ? 0.74 : 0.42) : 1 - (i % 4) * 0.12); c.lineTo(Math.cos(i * Math.PI / points) * d, Math.sin(i * Math.PI / points) * d); } c.closePath(); c.fillStyle = color; c.fill(); }
      c.restore();
    }
  }

  const page = (() => { let cv; return () => {
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const c = cv.getContext('2d'); c.scale(2, 2);
    c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    c.fillStyle = '#8fd0c6'; c.fillRect(0, 0, W, FLOOR - 18);
    for (let y = 0; y < 40; y++) for (let x = 0; x < 82; x++) { const r = 0.6 + 3 * U.clamp(1 - y / 30, 0, 1); U.circle(c, x * 8 + (y % 2) * 4, y * 7, r, '#62b3b0'); }
    c.fillStyle = '#f6c667'; c.fillRect(0, FLOOR - 18, W, 60); c.fillStyle = '#eaa94c'; for (let x = 0; x < 82; x++) for (let y = 0; y < 5; y++) U.circle(c, x * 8 + (y % 2) * 4, FLOOR + 21 - y * 6, 2.6 - y * 0.45, '#e79f45');
    c.fillStyle = INK; c.fillRect(0, FLOOR - 19, W, 3); c.fillRect(0, STRIP - 12, W, H);
    return cv;
  }; })();

  function scene(c, S, P, h) {
    c.drawImage(page(), 0, 0, W, H);
    THINGS.forEach((o, i) => thing(c, o, h && h.index === i ? h : null));
    glove(c, h); effect(c, h, P);
  }

  define('hit-sparks-and-impact-frames', {
    h: H,
    tip: 'Swipe through a target',
    hint: 'Swipe across the wood, the kettle or the jelly from any side. Then press a picture in the strip to hold that frame. Turn off the flash, the streaks or the debris, and try the round burst: it no longer tells you where the blow came from.',
    params: [
      { k: 'flash', label: 'Flash', type: 'bool', v: true },
      { k: 'streaks', label: 'Streaks', type: 'select', options: along, v: along[0] },
      { k: 'debris', label: 'Debris', type: 'bool', v: true },
      { k: 'speed', label: 'Playback speed', min: 5, max: 100, step: 5, v: 30, unit: '%' },
    ],
    init: () => { const S = { seed: 3, hit: null, held: null, turn: 0, rest: 0, from: null, path: [], on: -1, done: false }; strike(S, 1, 0.45, -0.7); S.hit.f = -3; return S; },
    update(S, dt, P, I) {
      const h = S.hit, m = I.mouse;
      if (S.held == null) h.f = Math.min(LAST + 40, h.f + dt * 60 * P.speed / 100); else h.f = S.held;
      if (I.auto) {
        S.rest = h.f > LAST - 6 ? S.rest + dt : 0;
        if (S.rest > 0.25) { S.rest = 0; const next = [[0, 0.95, 0.5], [2, Math.PI - 0.5, 0.6], [1, 2.2, -0.65], [0, Math.PI + 0.7, 0.2], [2, 1.2, -0.5], [1, 0.45, -0.7]][S.turn++ % 6]; strike(S, ...next); }
        return;
      }
      if (m.down && m.y > STRIP - 12) { if (!S.from) S.held = SHOWN[U.clamp(Math.floor((m.x - 20) / CELL), 0, SHOWN.length - 1)]; return; }
      if (!m.down) {
        if (S.from && !S.done) { // a tap: from the side of the target that was pressed
          const i = THINGS.reduce((best, o, k) => (Math.abs(o.x - S.from.x) < Math.abs(THINGS[best].x - S.from.x) ? k : best), 0), o = THINGS[i];
          strike(S, i, Math.atan2(o.y - S.from.y, o.x - S.from.x || 0.01));
        }
        S.from = null; S.path = []; S.on = -1; return;
      }
      if (!S.from) { S.from = { x: m.x, y: m.y }; S.done = false; }
      S.path.push([m.x, m.y]); if (S.path.length > 10) S.path.shift();
      const [x0, y0] = S.path[0], far = Math.hypot(m.x - x0, m.y - y0);
      if (far > 24) {
        const i = THINGS.findIndex((o) => Math.abs(m.x - o.x) < o.rx + 8 && Math.abs(m.y - o.y) < o.ry + 8);
        if (i >= 0 && S.on !== i) { const o = THINGS[i], ux = (m.x - x0) / far, uy = (m.y - y0) / far; strike(S, i, Math.atan2(uy, ux), ((y0 - o.y) * ux - (x0 - o.x) * uy) / Math.min(o.rx, o.ry)); S.done = true; }
        S.on = i;
      }
    },
    draw(ctx, S, P, w, hh, I) {
      U.clear(ctx, H);
      const h = S.hit;
      scene(ctx, S, P, h);
      if (S.path.length > 1 && !S.done) { ctx.beginPath(); S.path.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke(); }
      ctx.fillStyle = INK; ctx.fillRect(0, STRIP - 12, W, H - STRIP + 12);
      ctx.fillStyle = PAPER; for (let x = 8; x < W; x += 20) { ctx.fillRect(x, STRIP - 8, 8, 4); ctx.fillRect(x, H - 7, 8, 4); }
      SHOWN.forEach((f, i) => {
        const x = 20 + i * CELL, zoom = 0.56, ready = h.f >= f - 0.01 || S.held != null, now = S.held != null ? S.held === f : h.f >= f && h.f < (SHOWN[i + 1] ?? LAST);
        ctx.save(); ctx.beginPath(); ctx.rect(x + 3, STRIP, CELL - 6, TALL); ctx.clip();
        ctx.fillStyle = '#453759'; ctx.fillRect(x, STRIP, CELL, TALL);
        if (ready) { ctx.translate(x + CELL / 2, STRIP + TALL / 2); ctx.scale(zoom, zoom); ctx.translate(-U.clamp(h.at.x + Math.cos(h.out) * 14, 85, W - 85), -Math.min(h.at.y + 4, 232)); scene(ctx, S, P, { ...h, f }); }
        ctx.restore();
        if (now) { ctx.strokeStyle = '#ffc21f'; ctx.lineWidth = 3; ctx.strokeRect(x + 3, STRIP, CELL - 6, TALL); }
        U.tag(ctx, x + 8, STRIP + TALL - 8, U.phone ? `${f}` : `frame ${f}`, now ? C.yellow : C.ink, 'left');
      });
      const f = Math.floor(h.f);
      U.tag(ctx, 14, 24, f < 0 ? 'swing' : f > LAST ? 'over' : `frame ${f} = ${Math.round(f * 1000 / 60)} ms`, f === 0 ? C.yellow : C.ink, 'left');
    },
  });
})();
