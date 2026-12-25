// needs: circus
// SIMD contact solving, as a woodblock print: an octopus holds up a pyramid of crates. One step of the processor is one grip
// with every arm. The crates really are solved in those groups: when two arms work on the same crate, one result is lost.
(() => {
  const { U, Boxes, define } = window.Demo;
  const { clamp, lerp } = U;
  const { box, newWorld, collect, force, move, push, gapOf, FRAME, SLOP, FRICTION } = Boxes;
  const W = U.W, VIEW = 408, H = 604, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- contacts, colors, blocks
  const BASE = 9, HW = 0.4, HH = 0.26, PASSES = 8;
  function pile() {
    const w = newWorld(''); w.bodies.push(box(0, -0.5, 30, 0.5, 0));
    for (let r = 0; r < BASE; r++) for (let i = 0; i < BASE - r; i++) w.bodies.push(box((i - (BASE - 1 - r) / 2) * 0.86, HH + r * 2 * HH, HW, HH, 1, { mark: (r * 5 + i * 3) % 6, hurt: 0 }));
    w.crates = w.bodies.length - 1; return w;
  }
  // One contact is a touching pair with its one or two points.
  function pairsOf(w) { const list = []; for (const c of w.points) { const last = list[list.length - 1]; if (last && last.a === c.a && last.b === c.b) last.points.push(c); else list.push({ a: c.a, b: c.b, points: [c], color: 0 }); } return list; }
  // Greedy: the first color in which neither crate is taken. The ground is never written, so it does not count.
  function paint(list) {
    const used = [];
    for (const p of list) { let k = 0; for (;; k++) { const taken = (used[k] ||= new Set()); if ((p.a.im && taken.has(p.a)) || (p.b.im && taken.has(p.b))) continue; if (p.a.im) taken.add(p.a); if (p.b.im) taken.add(p.b); break; } p.color = k; }
    return used.length;
  }
  function blocksOf(list, lanes, sorted) {
    const blocks = [], cut = (part) => { for (let k = 0; k < part.length; k += lanes) blocks.push(part.slice(k, k + lanes)); }, colors = paint(list);
    if (sorted) for (let k = 0; k < colors; k++) cut(list.filter((p) => p.color === k)); else cut(list); return blocks;
  }
  // All lanes read first, then all calculate, then all write. When two lanes hold the same crate, the last write stays.
  function solve(block) {
    const read = block.map(({ a, b }) => [a.vx, a.vy, a.w, b.vx, b.vy, b.w]), out = []; let lost = 0;
    block.forEach(({ a, b, points }, k) => {
      const r = read[k]; [a.vx, a.vy, a.w, b.vx, b.vy, b.w] = r;
      for (const c of points) { const gap = gapOf(c), bias = gap > 0 ? gap / FRAME : Math.max(-4, 0.2 / FRAME * Math.min(0, gap + SLOP)), vn = (b.vx - b.w * c.rby - a.vx + a.w * c.ray) * c.nx + (b.vy + b.w * c.rbx - a.vy - a.w * c.rax) * c.ny, next = Math.max(0, c.pn - c.mn * (vn + bias)), p = next - c.pn; c.pn = next; push(c, p * c.nx, p * c.ny); }
      for (const c of points) { const vt = (b.vx - b.w * c.rby - a.vx + a.w * c.ray) * c.tx + (b.vy + b.w * c.rbx - a.vy - a.w * c.rax) * c.ty, top = FRICTION * c.pn, next = clamp(c.pt - c.mt * vt, -top, top), p = next - c.pt; c.pt = next; push(c, p * c.tx, p * c.ty); }
      out.push([a.vx, a.vy, a.w, b.vx, b.vy, b.w]); [a.vx, a.vy, a.w, b.vx, b.vy, b.w] = r;
    });
    const written = new Set(); block.forEach(({ a, b }, k) => { const o = out[k]; if (a.im) { if (written.has(a)) lost++; written.add(a); [a.vx, a.vy, a.w] = o; } if (b.im) { if (written.has(b)) lost++; written.add(b); [b.vx, b.vy, b.w] = o.slice(3); } }); return lost;
  }
  function step(S) {
    const w = S.w; collect(w); const list = pairsOf(w), blocks = blocksOf(list, S.lanes, S.sorted); let lost = 0;
    force(w, FRAME); for (const c of w.points) push(c, c.pn * c.nx + c.pt * c.tx, c.pn * c.ny + c.pt * c.ty);
    for (let k = 0; k < PASSES; k++) for (const b of blocks) lost += solve(b); move(w, FRAME); S.lost = lost / PASSES; S.pairs = list.length; S.blocks = blocks;
    for (const b of w.bodies) if (b.im) { const fast = Math.hypot(b.vx, b.vy); if (fast > 45) { b.vx *= 45 / fast; b.vy *= 45 / fast; } b.w = clamp(b.w, -14, 14); if (Math.abs(b.x) > 26 || !Number.isFinite(b.x + b.y)) { b.x = 26 * Math.sign(b.x || 1); b.y = clamp(b.y || 1, 0.3, 40); b.vx = 0; } }
  }

  // ---------------------------------------------------------------- the print
  const PAPER = '#f1e2c0', INK = '#141b33', DEEP = '#173a63', BLUE = '#2f6f9b', PALE = '#a9c9c4', RED = '#d1492f', DARK = '#9f2d24', FLESH = '#f2b48b', WOOD = '#dfb873', WOOD2 = '#c9995a', GOLD = '#e9a93a';
  const DYES = ['#f0c541', '#4fb3a4', '#f28c8c', '#8f8be0', '#e9813a', '#7fbf5a', '#d8d2c0', '#5aa0e0'];
  const PX = 47, FLOOR = 372, MID = 320, X = (x) => MID + x * PX, Y = (y) => FLOOR - y * PX;
  const path = (ctx, go, fill, line = INK, width = 2) => { ctx.beginPath(); go(ctx); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.stroke(); } };
  let sheet = null;
  function print(scale) {
    if (sheet?.scale === scale) return sheet.canvas; const canvas = document.createElement('canvas'); canvas.width = Math.round(W * scale); canvas.height = Math.round(VIEW * scale); const c = canvas.getContext('2d'), random = U.rng(12); c.scale(scale, scale);
    const sky = c.createLinearGradient(0, 0, 0, 330); sky.addColorStop(0, '#12305a'); sky.addColorStop(0.16, '#2c6590'); sky.addColorStop(0.42, '#a8c7bd'); sky.addColorStop(0.72, '#f1dfb8'); sky.addColorStop(1, '#eec79a'); c.fillStyle = sky; c.fillRect(0, 0, W, VIEW);
    path(c, (q) => q.arc(520, 128, 62, 0, TAU), '#dd5a3b', null);
    // bands of mist, as the old printers cut them
    const band = (x, y, wide, tall) => path(c, (q) => q.roundRect(x, y, wide, tall, tall / 2), '#f6ead0', INK, 1.3);
    band(-40, 92, 190, 15); band(30, 107, 210, 13); band(-20, 120, 120, 11); band(470, 156, 230, 14); band(410, 170, 170, 12); band(540, 182, 160, 11); band(505, 52, 120, 9);
    // a far mountain
    path(c, (q) => { q.moveTo(-10, 306); q.bezierCurveTo(60, 286, 96, 232, 128, 196); q.lineTo(152, 196); q.bezierCurveTo(186, 234, 230, 288, 300, 306); q.closePath(); }, '#4d7f94', INK, 1.6);
    path(c, (q) => { q.moveTo(128, 196); q.lineTo(152, 196); q.bezierCurveTo(162, 208, 168, 216, 176, 225); q.lineTo(166, 221); q.lineTo(160, 233); q.lineTo(150, 219); q.lineTo(142, 238); q.lineTo(133, 220); q.lineTo(124, 232); q.lineTo(118, 222); q.lineTo(106, 224); q.closePath(); }, '#f8f0dc', INK, 1.4);
    // two big waves with claws of foam
    const wave = (flip, x, y, size) => {
      c.save(); c.translate(x, y); c.scale(flip * size, size);
      path(c, (q) => { q.moveTo(-170, 120); q.bezierCurveTo(-120, 60, -96, -40, -20, -82); q.bezierCurveTo(26, -106, 74, -84, 82, -48); q.bezierCurveTo(60, -70, 26, -62, 14, -34); q.bezierCurveTo(-8, 16, 30, 76, 110, 120); q.closePath(); }, DEEP, INK, 2.2);
      for (let k = 0; k < 6; k++) { const u = k / 6; path(c, (q) => { q.moveTo(-150 + k * 26, 120); q.bezierCurveTo(-104 + k * 22, 60, -78 + k * 16, -20 + k * 6, lerp(-16, 12, u), lerp(-70, -36, u)); }, null, k % 2 ? PALE : BLUE, 5 - k * 0.4); }
      for (let k = 0; k < 13; k++) { const u = k / 12, a = lerp(-2.4, 0.5, u), px = 34 + Math.cos(a) * 58, py = -46 + Math.sin(a) * 44, r = 9 + 5 * Math.sin(k * 2.1); path(c, (q) => { q.arc(px, py, r, a - 1.7, a + 1.5); q.quadraticCurveTo(px + Math.cos(a + 0.6) * r * 0.5, py + Math.sin(a + 0.6) * r * 0.5, px + Math.cos(a + 1.1) * r * 1.9, py + Math.sin(a + 1.1) * r * 1.9 + 4); q.closePath(); }, '#fbf4e2', INK, 1.4); }
      for (let k = 0; k < 16; k++) path(c, (q) => q.arc(60 + random() * 70, -86 + random() * 70, 1.4 + random() * 2.4, 0, TAU), '#fbf4e2', INK, 0.8); c.restore();
    };
    wave(1, 66, 300, 1); wave(-1, 590, 306, 0.86);
    // the sea: rows of round waves
    for (let row = 0; row < 9; row++) for (let k = -1; k < 17; k++) { const x = k * 42 + (row % 2) * 21, y = 330 + row * 11; [[24, DEEP], [18, '#f3e8cc'], [14, BLUE], [9, '#f3e8cc'], [5, DEEP]].forEach(([r, tint], n) => path(c, (q) => q.arc(x, y, r, Math.PI, TAU), tint, n ? null : INK, 1.2)); }
    // the pier
    path(c, (q) => q.rect(-5, FLOOR, W + 10, 15), WOOD2, INK, 2.2); for (let k = 0; k < 13; k++) { const x = k * 52 + 8; path(c, (q) => { q.moveTo(x, FLOOR + 1); q.lineTo(x, FLOOR + 14); }, null, INK, 1.4); for (let j = 0; j < 3; j++) path(c, (q) => { q.moveTo(x + 5 + random() * 12, FLOOR + 4 + j * 4); q.lineTo(x + 26 + random() * 20, FLOOR + 4 + j * 4); }, null, '#9a6b38', 0.8); } for (const x of [44, 200, 440, 596]) path(c, (q) => q.rect(x - 9, FLOOR + 15, 18, 40), WOOD2, INK, 2);
    // the grain of the block shows in the flat colors
    c.globalCompositeOperation = 'multiply'; for (let k = 0; k < 90; k++) { const y = random() * VIEW, amp = 2 + random() * 5, q = random() * 6; c.strokeStyle = `rgba(90,60,40,${0.03 + random() * 0.05})`; c.lineWidth = 0.6 + random(); c.beginPath(); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * 0.008 + q) * amp + Math.sin(x * 0.021 + q * 2) * amp * 0.3); c.stroke(); } c.globalCompositeOperation = 'source-over';
    for (let k = 0; k < 1500; k++) { c.fillStyle = 'rgba(250,240,215,0.22)'; c.fillRect(random() * W, random() * VIEW, 0.7 + random(), 0.7); }
    sheet = { canvas, scale }; return canvas;
  }

  function crest(ctx, k, r, tint) {
    ctx.strokeStyle = ctx.fillStyle = tint; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.beginPath();
    if (k === 0) for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; ctx.moveTo(Math.cos(a) * r * 0.45 + r * 0.33, Math.sin(a) * r * 0.45); ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.33, 0, TAU); }
    else if (k === 1) { ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.65, r * 0.4); ctx.lineTo(-r * 0.65, r * 0.4); } else if (k === 2) { ctx.rect(-r * 0.6, -r * 0.45, r * 1.2, r * 0.3); ctx.rect(-r * 0.6, r * 0.12, r * 1.2, r * 0.3); }
    else if (k === 3) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; ctx.moveTo(0, 0); ctx.ellipse(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.36, r * 0.2, a, 0, TAU); }
    else if (k === 4) { ctx.moveTo(0, -r * 0.72); ctx.lineTo(r * 0.5, 0); ctx.lineTo(0, r * 0.72); ctx.lineTo(-r * 0.5, 0); } else { ctx.arc(r * 0.14, 0, r * 0.58, 0.9, TAU - 0.9); ctx.arc(r * 0.42, 0, r * 0.46, TAU - 1.3, 1.3, true); } ctx.fill();
  }
  function crate(ctx, b) {
    const w = b.hw * PX, h = b.hh * PX; ctx.save(); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(-b.a);
    if (b.bell) {
      path(ctx, (c) => { c.arc(0, -h - 5, 8, 0, TAU); }, null, INK, 6); path(ctx, (c) => { c.arc(0, -h - 5, 8, 0, TAU); }, null, '#7a9c86', 2.6);
      path(ctx, (c) => { c.moveTo(-w, h); c.lineTo(-w * 0.86, -h * 0.3); c.bezierCurveTo(-w * 0.8, -h * 0.9, -w * 0.4, -h, 0, -h); c.bezierCurveTo(w * 0.4, -h, w * 0.8, -h * 0.9, w * 0.86, -h * 0.3); c.lineTo(w, h); c.closePath(); }, '#5f8b7b', INK, 2.4); for (const y of [-0.25, 0.5, 0.72]) path(ctx, (c) => { c.moveTo(-w * 0.9, h * y); c.lineTo(w * 0.9, h * y); }, null, INK, 1.6); for (let k = 0; k < 8; k++) path(ctx, (c) => c.arc((k % 4 - 1.5) * w * 0.4, -h * (0.42 + 0.2 * Math.floor(k / 4)), 2.6, 0, TAU), '#a9c9b4', INK, 1.1); path(ctx, (c) => c.arc(0, h * 0.12, 8, 0, TAU), GOLD, INK, 1.6); ctx.restore(); return;
    }
    path(ctx, (c) => c.rect(-w, -h, w * 2, h * 2), b.hurt > 0.05 ? `rgb(${lerp(223, 235, b.hurt)},${lerp(184, 90, b.hurt)},${lerp(115, 78, b.hurt)})` : WOOD, INK, 1.8); ctx.strokeStyle = '#b78748'; ctx.lineWidth = 0.9; for (const y of [-0.55, 0.05, 0.6]) { ctx.beginPath(); ctx.moveTo(-w + 3, h * y); ctx.quadraticCurveTo(0, h * y + (b.mark % 3 - 1) * 2.4, w - 3, h * y); ctx.stroke(); }
    for (const s of [-1, 1]) path(ctx, (c) => c.rect(s * w * 0.78 - 2.6, -h, 5.2, h * 2), WOOD2, INK, 1.1); crest(ctx, b.mark, h * 0.6, b.mark % 2 ? DARK : DEEP); ctx.restore();
  }

  // The octopus. Its arms end where the contacts are.
  const TOP = 96, SHOULDER = 172;
  function arm(ctx, i, tip, press) {
    const side = i < 4 ? -1 : 1, n = 26, x0 = MID + (i - 3.5) * 15, y0 = SHOULDER + Math.abs(i - 3.5) * -3, reach = Math.hypot(tip.x - x0, tip.y - y0), out = side * (34 + reach * 0.22);
    const p = [[x0, y0], [x0 + out * 1.3, y0 - 34 - reach * 0.05], [tip.x + out * 0.9, tip.y - 46 - reach * 0.14], [tip.x, tip.y]], pts = [];
    for (let k = 0; k <= n; k++) { const u = k / n, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u, sway = Math.sin(u * 7 - tip.sway + i) * 5 * Math.sin(u * Math.PI); pts.push([a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1] + sway]); }
    const left = [], right = [], mid = []; for (let k = 0; k <= n; k++) { const q = pts[Math.min(n, k + 1)], o = pts[Math.max(0, k - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, nx = -(q[1] - o[1]) / l, ny = (q[0] - o[0]) / l, wide = lerp(11, 3.4, Math.pow(k / n, 0.75)); left.push([pts[k][0] + nx * wide, pts[k][1] + ny * wide]); right.push([pts[k][0] - nx * wide, pts[k][1] - ny * wide]); mid.push([pts[k][0] - side * nx * wide * 0.1, pts[k][1] - side * ny * wide * 0.1]); }
    const under = side > 0 ? left : right; path(ctx, (c) => { left.forEach((q) => c.lineTo(...q)); [...right].reverse().forEach((q) => c.lineTo(...q)); c.closePath(); }, RED, INK, 2);
    path(ctx, (c) => { mid.forEach((q) => c.lineTo(...q)); [...under].reverse().forEach((q) => c.lineTo(...q)); c.closePath(); }, FLESH, INK, 1); for (let k = 3; k < n; k += 2) { const x = (mid[k][0] + under[k][0]) / 2, y = (mid[k][1] + under[k][1]) / 2; path(ctx, (c) => c.arc(x, y, lerp(3.3, 1.2, k / n), 0, TAU), '#fff3dc', INK, 0.9); }
    if (press > 0) path(ctx, (c) => c.arc(tip.x, tip.y, 7 + press * 5, 0, TAU), null, tip.tint, 3.4); path(ctx, (c) => c.arc(tip.x, tip.y, 6, 0, TAU), tip.tint || FLESH, INK, 1.8);
  }
  function octopus(ctx, S) {
    const bob = Math.sin(S.t * 1.6) * 3, y = TOP + bob, panic = S.panic;
    path(ctx, (c) => { c.moveTo(MID - 46, y + 40); c.bezierCurveTo(MID - 70, 190, MID - 96, 250, MID - 150, 340); c.lineTo(MID + 150, 340); c.bezierCurveTo(MID + 96, 250, MID + 70, 190, MID + 46, y + 40); c.closePath(); }, DARK, INK, 2.4); for (let k = -3; k <= 3; k++) path(ctx, (c) => { c.moveTo(MID + k * 13, y + 70); c.quadraticCurveTo(MID + k * 20, 230, MID + k * 38, 338); }, null, '#7d211c', 2);
    path(ctx, (c) => { c.moveTo(MID - 50, y + 62); c.bezierCurveTo(MID - 58, y + 28, MID - 86, y + 4, MID - 80, y - 36); c.bezierCurveTo(MID - 74, y - 86, MID - 30, y - 96, MID + 6, y - 90); c.bezierCurveTo(MID + 56, y - 86, MID + 86, y - 56, MID + 78, y - 16); c.bezierCurveTo(MID + 72, y + 14, MID + 54, y + 34, MID + 50, y + 62); c.bezierCurveTo(MID + 20, y + 84, MID - 20, y + 84, MID - 50, y + 62); c.closePath(); }, RED, INK, 2.8);
    ctx.save(); ctx.clip(); const shade = ctx.createLinearGradient(0, y - 92, 0, y + 10); shade.addColorStop(0, '#8d241fdd'); shade.addColorStop(1, '#8d241f00'); ctx.fillStyle = shade; ctx.fillRect(MID - 100, y - 100, 200, 130); for (const [x, q, r] of [[-46, -52, 7], [-20, -70, 5], [16, -62, 8], [48, -44, 6], [34, -22, 4], [-60, -24, 5], [2, -40, 4]]) path(ctx, (c) => c.arc(MID + x, y + q, r, 0, TAU), '#e8795a', '#7d211c', 1.2); ctx.restore();
    // a twisted headband
    ctx.lineCap = 'round'; for (const [tint, wide] of [[INK, 15], ['#f8efd8', 11]]) { ctx.strokeStyle = tint; ctx.lineWidth = wide; ctx.beginPath(); ctx.moveTo(MID - 76, y - 8); ctx.quadraticCurveTo(MID, y + 16, MID + 74, y - 2); ctx.stroke(); } ctx.strokeStyle = BLUE; ctx.lineWidth = 2.4; for (let k = -4; k <= 4; k++) { const x = MID + k * 17, q = y + 6 - k * k * 0.75 + k * 0.6; ctx.beginPath(); ctx.moveTo(x - 4, q + 4); ctx.lineTo(x + 4, q - 4); ctx.stroke(); } path(ctx, (c) => { c.moveTo(MID + 70, y - 4); c.quadraticCurveTo(MID + 92, y - 20, MID + 98, y - 6); c.quadraticCurveTo(MID + 88, y + 2, MID + 76, y + 2); c.quadraticCurveTo(MID + 92, y + 10, MID + 90, y + 22); c.quadraticCurveTo(MID + 76, y + 14, MID + 70, y + 4); }, '#f8efd8', INK, 1.8); ctx.lineCap = 'butt';
    for (const s of [-1, 1]) { const x = MID + s * 27, q = y + 34, big = 1 + panic * 0.3; path(ctx, (c) => c.ellipse(x, q, 15 * big, 11.5 * big, s * 0.12, 0, TAU), '#fbf4e2', INK, 2.2); path(ctx, (c) => c.arc(x + S.gaze[0] * 6, q + S.gaze[1] * 4, lerp(5.4, 2.8, panic), 0, TAU), INK, null); if (panic < 0.5) path(ctx, (c) => { c.ellipse(x, q, 15.6, 12, s * 0.12, Math.PI + 0.1, TAU - 0.1); c.quadraticCurveTo(x, q - 3, x - 15, q - 2); c.closePath(); }, DARK, INK, 1.6); path(ctx, (c) => { c.moveTo(x - s * 14, y + 24 - panic * 5); c.quadraticCurveTo(x + s * 2, y + 12 - panic * 10, x + s * 19, y + 17 + panic * 3); }, null, INK, 4); }
    path(ctx, (c) => c.ellipse(MID, y + 58, 8 + panic * 3, 7 + panic * 5, 0, 0, TAU), DARK, INK, 2.2); path(ctx, (c) => c.ellipse(MID, y + 58, 3.6 + panic * 3, 3 + panic * 4, 0, 0, TAU), INK, null); if (panic > 0.3) for (const s of [-1, 1]) path(ctx, (c) => { c.moveTo(MID + s * 92, y - 38); c.quadraticCurveTo(MID + s * 104, y - 18, MID + s * 94, y - 15); c.quadraticCurveTo(MID + s * 84, y - 18, MID + s * 92, y - 38); }, '#dff0ee', INK, 1.5);
  }

  // ---------------------------------------------------------------- the panel: the same squares, stacked as high as there are lanes
  const NIGHT = '#101a33', CREAM = '#f6ead0', TX = 16, TY = VIEW + 14, CW = 7.3, CH = 10.6, BY = H - 60;
  const LANES = [1, 4, 8], MEASURED = { 1: '1.91', 4: '1.02', 8: '0.90' };
  const KEYS = [...LANES.map((n, k) => ({ k: 'lanes', n, x: 78 + k * 48, y: BY, w: 46, h: 48 })), { k: 'sort', x: 236, y: BY, w: 230, h: 48 }, { k: 'bell', x: 476, y: BY, w: 152, h: 48 }];
  const inside = (b, m) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  const say = (ctx, text, x, y, tint, size, align = 'left', weight = 600) => { ctx.font = U.font(size, weight); ctx.fillStyle = tint; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); };
  function panel(ctx, S) {
    ctx.fillStyle = NIGHT; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.fillStyle = INK; ctx.fillRect(0, VIEW, W, 3); const show = S.show, scale = Math.min(CW, (W - 2 * TX) / Math.max(1, show.length));
    show.forEach((block, i) => { for (let k = 0; k < S.lanes; k++) { const x = TX + i * scale, y = TY + k * CH, p = block[k]; if (!p) { ctx.strokeStyle = '#3a4a72'; ctx.lineWidth = 1; ctx.strokeRect(x + 1, y + 1, scale - 2.4, CH - 3); continue; } ctx.fillStyle = S.sorted ? DYES[p.color % 8] : S.doubled(block, k) ? '#ff5c49' : '#c9c3b2'; ctx.globalAlpha = i < S.at ? 1 : i === S.at ? 1 : 0.42; ctx.fillRect(x, y, scale - 1.2, CH - 1.8); ctx.globalAlpha = 1; } if (i === S.at) { ctx.strokeStyle = CREAM; ctx.lineWidth = 1.8; ctx.strokeRect(TX + i * scale - 1.4, TY - 2, scale + 1.4, S.lanes * CH + 2); } });
    const n = show.length, count = show.reduce((sum, b) => sum + b.length, 0), x = W - 16, bad = !S.sorted && S.lanes > 1; ctx.font = U.font(18, 600);
    const tail = ctx.measureText(n === 1 ? 'step' : 'steps').width; say(ctx, String(n), x - tail - 8, TY + 44, bad ? '#ff8a7a' : CREAM, 38, 'right', 750); say(ctx, n === 1 ? 'step' : 'steps', x, TY + 44, CREAM, 18, 'right');
    say(ctx, `for ${count} contacts, ${S.lanes === 1 ? 'one at a time' : `${S.lanes} at a time`}`, x, TY + 66, '#b9c4da', 15, 'right'); say(ctx, bad ? `${Math.round(S.lostShown)} results lost in every pass` : `Box2D, 5,050 boxes: ${MEASURED[S.lanes]} ms`, x, TY + 87, bad ? '#ff8a7a' : '#b9c4da', 15, 'right', 600);
    say(ctx, 'Arms', 16, BY + 30, '#b9c4da', 17);
    for (const b of KEYS) {
      const on = b.k === 'lanes' ? S.lanes === b.n : b.k === 'sort' ? S.sorted : false; path(ctx, (c) => c.roundRect(b.x, b.y, b.w, b.h, 6), on ? (b.k === 'sort' ? '#1e4f55' : RED) : '#1a2747', on ? CREAM : '#42527c', 1.6);
      if (b.k === 'lanes') say(ctx, String(b.n), b.x + b.w / 2, b.y + 31, CREAM, 20, 'center', 700); if (b.k === 'bell') say(ctx, 'Drop the bell', b.x + b.w / 2, b.y + 30, CREAM, 17, 'center');
      if (b.k === 'sort') { DYES.slice(0, 4).forEach((d, k) => path(ctx, (c) => c.arc(b.x + 20 + (k % 2) * 13, b.y + 17 + Math.floor(k / 2) * 14, 5, 0, TAU), S.sorted ? d : '#5b6788', null)); say(ctx, S.sorted ? 'Sorted by color' : 'Not sorted', b.x + 52, b.y + 30, CREAM, 17); }
    }
  }
  function overlap(block, k) { const p = block[k]; return block.some((q, j) => j !== k && ((p.a.im && (q.a === p.a || q.b === p.a)) || (p.b.im && (q.a === p.b || q.b === p.b)))); }

  // ---------------------------------------------------------------- the show
  function restack(S) { S.w = pile(); S.at = 0; S.clock = 0; S.hold = false; step(S); S.show = S.blocks; }
  function bell(S) { const b = S.w.bodies; if (b.filter((q) => q.bell).length > 2) b.splice(b.findIndex((q) => q.bell), 1); b.push(box((U.hash(b.length, Math.floor(S.t * 10)) - 0.5) * 3, 9, 0.5, 0.62, 5, { bell: true, hurt: 0, vy: -3 })); }
  const TOUR = [[3.4, (S) => { S.lanes = 1; S.sorted = true; restack(S); }], [4.5, (S) => { S.lanes = 4; }], [5.5, (S) => { S.lanes = 8; }], [4.5, (S) => bell(S)], [6.5, (S) => { S.sorted = false; restack(S); }], [5, (S) => { S.sorted = true; restack(S); }]];
  const anchor = (p) => { const c = p.points, x = c.reduce((s, q) => s + q.a.x + q.rax, 0) / c.length, y = c.reduce((s, q) => s + q.a.y + q.ray, 0) / c.length; return [clamp(X(x), 14, W - 14), clamp(Y(y), 16, FLOOR)]; };

  define('simd-contact-solving', {
    h: H,
    params: [],
    play: { controls: 'pull the crates, change the arms', tap: 'Pointer' },
    hint: 'Every dot between two crates is a contact, and every square below is that contact in the queue. With eight arms the octopus settles eight contacts in one step, as a processor does with wide registers. Turn the sorting off: now two arms can hold the same crate, one of the two results is lost, and the pile cannot stand. Pull a crate out, or drop the bell on it.',
    modelNote: 'The crates run live in 2D with 8 passes a frame, solved in exactly the groups shown: all lanes read, then calculate, then write. The arms show one group after another, much slower than the solver goes. JavaScript has no wide registers, so nothing here is timed. The milliseconds are Erin Catto’s measurements of Box2D’s large pyramid with four worker threads on an AMD 7950X: one at a time, SSE2 and AVX2.',
    init() { const S = { t: 0, lanes: 8, sorted: true, at: 0, clock: 0, stop: 0, left: 0, mine: false, drag: false, bank: 0, tips: Array.from({ length: 8 }, (_, i) => ({ x: MID + (i - 3.5) * 60, y: 240, sway: 0, tint: FLESH })), from: [], goal: [], gaze: [0, 0.4], panic: 0, lost: 0, lostShown: 0, blocks: [], show: [], pairs: 0, doubled: overlap }; restack(S); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.w.hold = null; if (!S.mine) { S.stop = 0; S.left = 0; } }
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput;
        if (m.clicked) {
          const b = KEYS.find((q) => inside(q, m));
          if (b?.k === 'lanes') { S.lanes = b.n; restack(S); } else if (b?.k === 'sort') { S.sorted = !S.sorted; if (!S.sorted && S.lanes === 1) S.lanes = 8; restack(S); } else if (b) bell(S);
          else if (m.y < VIEW) { const x = (m.x - MID) / PX, y = (FLOOR - m.y) / PX; let near = 0.3, best = null; for (const q of S.w.bodies) { if (!q.im) continue; const dx = x - q.x, dy = y - q.y, lx = q.c * dx + q.s * dy, ly = -q.s * dx + q.c * dy, d = Math.hypot(Math.max(0, Math.abs(lx) - q.hw), Math.max(0, Math.abs(ly) - q.hh)); if (d < near) { near = d; best = { b: q, lx: clamp(lx, -q.hw, q.hw), ly: clamp(ly, -q.hh, q.hh), x, y }; } } S.w.hold = best; }
        }
        if (!m.down) S.w.hold = null; if (S.w.hold) { S.w.hold.x = (m.x - MID) / PX; S.w.hold.y = Math.max(0.1, (FLOOR - m.y) / PX); }
        if (I.pressed.has('Space')) bell(S); if (I.pressed.has('ArrowRight') || I.pressed.has('ArrowLeft')) { const k = clamp(LANES.indexOf(S.lanes) + (I.pressed.has('ArrowRight') ? 1 : -1), 0, 2); if (LANES[k] !== S.lanes) { S.lanes = LANES[k]; restack(S); } } if (I.pressed.has('ArrowUp') || I.pressed.has('ArrowDown')) { S.sorted = !S.sorted; restack(S); }
      } else { S.left -= dt; if (S.left <= 0) { TOUR[S.stop][1](S); S.left = TOUR[S.stop][0]; S.stop = (S.stop + 1) % TOUR.length; } }
      S.bank = Math.min(S.bank + dt, 2 * FRAME); while (S.bank >= FRAME - 1e-6) { S.bank -= FRAME; step(S); }
      // the arms: one group at a time, then the next pass starts from the contacts as they are by then
      const long = S.lanes === 1 ? 0.13 : S.lanes === 4 ? 0.3 : 0.46; S.clock += dt;
      if (S.clock >= long || !S.goal.length || S.goalLanes !== S.lanes) { if (S.clock >= long) { S.clock = 0; S.at++; } if (S.at >= S.show.length || S.goalLanes !== S.lanes || !S.goal.length) { S.at = 0; S.show = S.blocks; S.goalLanes = S.lanes; } S.goal = (S.show[S.at] || []).filter((p) => { const x = X(p.points[0].a.x + p.points[0].rax); return x > -20 && x < W + 20; }).sort((p, q) => anchor(p)[0] - anchor(q)[0]); S.from = S.tips.map((t) => ({ x: t.x, y: t.y })); S.struck = false; }
      const n = S.goal.length, first = Math.floor((8 - n) / 2), u = ease(S.clock / long * 1.9); let gx = 0, gy = 0;
      S.tips.forEach((tip, i) => { const p = S.goal[i - first]; tip.sway += dt * 2; if (p) { const [x, y] = anchor(p); tip.x = lerp(S.from[i].x, x, u); tip.y = lerp(S.from[i].y, y, u) - Math.sin(u * Math.PI) * 16; tip.tint = S.sorted ? DYES[p.color % 8] : overlap(S.goal, i - first) ? '#ff5c49' : '#c9c3b2'; tip.busy = true; gx += tip.x / n; gy += tip.y / n; } else { tip.x = toward(tip.x, MID + (i < 4 ? -1 : 1) * (132 + (i < 4 ? 3 - i : i - 4) * 46), 5, dt); tip.y = toward(tip.y, 118 + Math.abs(i - 3.5) * 19 + Math.sin(S.t * 2 + i) * 6, 5, dt); tip.tint = null; tip.busy = false; } });
      S.press = clamp(S.clock / long * 2.2 - 1.1, 0, 1); if (S.press > 0 && !S.struck) { S.struck = true; if (!S.sorted && S.lanes > 1) S.goal.forEach((p, k) => { if (overlap(S.goal, k)) { if (p.a.im) p.a.hurt = 1; if (p.b.im) p.b.hurt = 1; } }); }
      for (const b of S.w.bodies) if (b.hurt) b.hurt = toward(b.hurt, 0, 3, dt); S.gaze[0] = toward(S.gaze[0], clamp((gx - MID) / 160, -1, 1), 7, dt); S.gaze[1] = toward(S.gaze[1], clamp((gy - 130) / 160, -0.6, 1), 7, dt); S.lostShown = toward(S.lostShown, S.lost, 4, dt); S.panic = toward(S.panic, S.lost > 1 ? 1 : 0, 4, dt);
    },
    draw(ctx, S) {
      const scale = Math.max(1, ctx.getTransform().a || 1); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip(); ctx.drawImage(print(scale), 0, 0, W, VIEW); octopus(ctx, S);
      for (const b of S.w.bodies) if (b.im) crate(ctx, b);
      for (const block of S.blocks) for (const p of block) { const [x, y] = anchor(p); path(ctx, (c) => c.arc(x, y, 3.6, 0, TAU), S.sorted ? DYES[p.color % 8] : '#d9d3c2', INK, 1.2); }
      S.tips.map((_, i) => i).sort((p, q) => Math.abs(q - 3.5) - Math.abs(p - 3.5)).forEach((i) => arm(ctx, i, S.tips[i], S.tips[i].busy && S.press > 0 ? 1 - S.press : 0));
      const h = S.w.hold; if (h) { const b = h.b; path(ctx, (c) => { c.moveTo(X(b.x + b.c * h.lx - b.s * h.ly), Y(b.y + b.s * h.lx + b.c * h.ly)); c.lineTo(X(h.x), Y(h.y)); }, null, INK, 2); path(ctx, (c) => c.arc(X(h.x), Y(h.y), 6, 0, TAU), CREAM, INK, 2); }
      // a red seal in the corner, as on a signed print
      path(ctx, (c) => c.roundRect(14, 14, 58, 58, 7), RED, CREAM, 2.4); say(ctx, `${S.lanes}`, 43, 49, CREAM, 34, 'center', 800); say(ctx, S.lanes === 1 ? 'arm' : 'arms', 43, 65, CREAM, 14, 'center'); ctx.restore(); panel(ctx, S);
      const bad = !S.sorted && S.lanes > 1; U.captions = [{ color: bad ? U.C.bad : S.lanes === 1 ? U.C.yellow : U.C.good, caption: bad ? 'Several arms hold the same crate. Each works from the old speed, the last one to finish wins, and the other results are gone.' : S.lanes === 1 ? 'One contact after another. Always right, and the longest queue.' : `Contacts of one color share no crate, so ${S.lanes} arms can work at once. The time falls less than the steps, because every body still has to be fetched and stored.` }];
    },
  });
})();
