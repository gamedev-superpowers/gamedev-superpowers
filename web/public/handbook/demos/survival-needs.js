// One island on a paper map, explored three times at once: without hunger, with yours, and with a bar that never rests.
// The walker follows one rule everywhere, so the painted part of each map shows what the bar did to the trip.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 390, MW = 420, MH = 370, RES = 1.5, CELL = 12, SIGHT = 44, TAU = Math.PI * 2;
  const MINI = 0.445, WARN = 50, SPEED = 62, REGROW = 1.3, INK = '#5a4330';
  const sheet = () => { const c = document.createElement('canvas'); c.width = MW * RES; c.height = MH * RES; const g = c.getContext('2d'); g.scale(RES, RES); return [c, g]; };
  const PLACES = ['hut', 'arch', 'wreck', 'crystal', 'totem', 'pool'];
  const islands = {};

  function plant(g, x, y, s, r) {
    g.fillStyle = 'rgba(20,50,45,.28)'; g.beginPath(); g.ellipse(x + 4, y + 1, 9 * s, 3.5 * s, 0, 0, TAU); g.fill();
    if (r < 0.45) {
      g.strokeStyle = '#8a5f3a'; g.lineWidth = 2.6 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - 9 * s, x + 4 * s, y - 17 * s); g.stroke();
      for (let k = 0; k < 6; k++) { const a = -Math.PI + k * Math.PI / 5; g.strokeStyle = k % 2 ? '#3f9a5b' : '#2c7d50'; g.lineWidth = 2.8 * s; g.beginPath(); g.moveTo(x + 4 * s, y - 17 * s); g.quadraticCurveTo(x + 4 * s + Math.cos(a) * 7 * s, y - 24 * s, x + 4 * s + Math.cos(a) * 12 * s, y - 14 * s + Math.sin(a) * 3 * s); g.stroke(); }
    } else for (const [dx, dy, q, c] of [[-4, -5, 7, '#2a6f4b'], [4, -5, 7, '#2f7b50'], [0, -10, 7.5, '#3c9159'], [-2, -12, 4, '#62b36d']]) U.circle(g, x + dx * s, y + dy * s, q * s, c);
  }
  function landmark(g, kind, x, y) {
    g.save(); g.translate(x, y); g.fillStyle = 'rgba(20,40,40,.3)'; g.beginPath(); g.ellipse(3, 1, 19, 6, 0, 0, TAU); g.fill();
    const box = (c, ...r) => { g.fillStyle = c; g.fillRect(...r); }, poly = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([a, b]) => g.lineTo(a, b)); g.fill(); };
    if (kind === 'hut') { box('#d9a86a', -12, -14, 24, 15); box('#6a4129', -4, -10, 8, 11); poly('#c5543f', [[-17, -12], [0, -28], [17, -12]]); poly('#e0755a', [[-17, -12], [0, -28], [2, -12]]); }
    if (kind === 'arch') { box('#a8a39b', -15, -24, 8, 25); box('#8b8780', 8, -24, 8, 25); box('#c6c1b6', -18, -31, 37, 8); box('#77a169', -18, -32, 14, 3); }
    if (kind === 'wreck') { poly('#7c4b31', [[-20, -12], [18, -7], [12, 2], [-14, 2]]); poly('#a56a43', [[-20, -12], [18, -7], [17, -4], [-18, -8]]); box('#5d3826', -2, -32, 3, 23); poly('#f2e6cd', [[1, -31], [16, -18], [1, -13]]); }
    if (kind === 'crystal') { poly('#7a5fd6', [[-12, 0], [-9, -18], [-3, 0]]); poly('#b59cff', [[-6, 1], [1, -32], [7, 1]]); poly('#8f74ea', [[1, -32], [7, 1], [1, 1]]); poly('#9fe6ff', [[5, 1], [12, -15], [15, 1]]); }
    if (kind === 'totem') { box('#b8763f', -7, -32, 14, 33); box('#e05c4b', -7, -32, 14, 10); box('#3fa39a', -7, -12, 14, 6); box('#fff3d6', -5, -29, 4, 4); box('#fff3d6', 1, -29, 4, 4); box('#8a5228', -15, -24, 8, 4); box('#8a5228', 7, -24, 8, 4); }
    if (kind === 'pool') { g.fillStyle = '#e9f6ee'; g.beginPath(); g.ellipse(0, -5, 20, 9, 0, 0, TAU); g.fill(); g.fillStyle = '#39b4c6'; g.beginPath(); g.ellipse(0, -5, 17, 7, 0, 0, TAU); g.fill(); U.circle(g, -5, -6, 3.4, '#6cc26d'); U.circle(g, -4, -8, 1.8, '#ffb3cd'); }
    g.restore();
  }

  function island(seed) {
    if (islands[seed]) return islands[seed];
    const fbm = (x, y) => U.vnoise(x, y, seed) * 0.6 + U.vnoise(x * 2.1, y * 2.1, seed + 3) * 0.28 + U.vnoise(x * 4.3, y * 4.3, seed + 7) * 0.12;
    const high = new Float32Array((MW / 2 + 2) * (MH / 2 + 2)), nx = MW / 2 + 2;
    for (let j = 0; j < MH / 2 + 2; j++) for (let i = 0; i < nx; i++) { const x = i * 2, y = j * 2; high[j * nx + i] = 1 - Math.hypot((x - 210) / 188, (y - 196) / 148) + (fbm(x / 62, y / 62) - 0.5) * 0.62; }
    const at = (x, y) => high[clamp(Math.round(y / 2), 0, MH / 2) * nx + clamp(Math.round(x / 2), 0, MW / 2)];
    const SHORE = 0.14, steps = [[-0.2, 38, 112, 140], [-0.02, 47, 140, 160], [0.07, 74, 176, 180], [SHORE, 142, 214, 200], [0.21, 240, 217, 160], [0.42, 138, 190, 106], [0.64, 104, 165, 92], [0.86, 79, 138, 84], [9, 128, 140, 104]];
    const [painted, g] = sheet(), [drawn, k] = sheet(), small = document.createElement('canvas'); small.width = MW / 2; small.height = MH / 2;
    const s = small.getContext('2d'), a = s.createImageData(MW / 2, MH / 2), b = s.createImageData(MW / 2, MH / 2);
    for (let j = 0; j < MH / 2; j++) for (let i = 0; i < MW / 2; i++) {
      const n = j * nx + i, h = high[n], o = (j * (MW / 2) + i) * 4, c = steps.find((v) => h < v[0]) || steps[8], light = h > SHORE ? clamp((high[n + 1] + high[n + nx] - 2 * h) * 460, -24, 26) : 0, grain = (U.hash(i, j, 5) - 0.5) * 7;
      const ink = (h > SHORE) !== (high[n + 1] > SHORE) || (h > SHORE) !== (high[n + nx] > SHORE) ? 120 : Math.floor(h * 7) !== Math.floor(high[n + nx] * 7) && h > 0.2 ? 24 : h > SHORE - 0.045 && h < SHORE && j % 3 === 0 ? 26 : 0;
      for (let q = 0; q < 3; q++) { a.data[o + q] = c[q + 1] + light * 0.8 + grain; b.data[o + q] = [233, 214, 176][q] - ink - (h > SHORE ? 0 : 13) + grain; }
      a.data[o + 3] = b.data[o + 3] = 255;
    }
    s.putImageData(a, 0, 0); g.drawImage(small, 0, 0, MW, MH); s.putImageData(b, 0, 0); k.drawImage(small, 0, 0, MW, MH);
    const random = U.rng(seed * 91), camp = [205, 205], spots = [], bushes = [], cells = [];
    for (let i = 0; i < 6; i++) { const ang = i / 6 * TAU + 0.35 + random() * 0.4; let r = 180; while (r > 60 && at(210 + Math.cos(ang) * r, 196 + Math.sin(ang) * r) < 0.3) r -= 4; spots.push({ x: 210 + Math.cos(ang) * (r - 6), y: 196 + Math.sin(ang) * (r - 6) + 8, kind: PLACES[i] }); }
    // Two bushes stand by the bed: a fast bar never lets somebody get further than these.
    for (const [r, ang] of [[46, 2.7], [52, 5.6], [88, 0.6], [92, 2.0], [96, 3.9], [124, 1.2], [128, 3.1], [118, 4.9], [134, 6.0]]) { const x = 205 + Math.cos(ang) * r * 1.12, y = 205 + Math.sin(ang) * r * 0.86; if (at(x, y) > 0.2) bushes.push([x, y]); }
    for (let y = CELL / 2; y < MH; y += CELL) for (let x = CELL / 2; x < MW; x += CELL) if (at(x, y) > SHORE) cells.push([x, y]);
    const trees = [];
    for (let i = 0; i < 400 && trees.length < 46; i++) { const x = 30 + random() * 360, y = 40 + random() * 310; if (at(x, y) > 0.24 && [...spots.map((p) => [p.x, p.y]), ...bushes, camp, ...trees].every(([p, q], n) => Math.hypot(p - x, q - y) > (n < 6 ? 30 : n > 6 + bushes.length ? 13 : 24))) trees.push([x, y, 0.75 + random() * 0.4, random()]); }
    trees.sort((p, q) => p[1] - q[1]).forEach((p) => { plant(g, ...p); k.strokeStyle = 'rgba(90,67,48,.3)'; k.lineWidth = 1.1; k.beginPath(); k.arc(p[0], p[1] - 7, 4.5, Math.PI, TAU); k.moveTo(p[0], p[1] - 7); k.lineTo(p[0], p[1]); k.stroke(); });
    spots.forEach((p) => { landmark(g, p.kind, p.x, p.y); k.fillStyle = 'rgba(150,62,44,.8)'; k.font = U.font(24, 700); k.textAlign = 'center'; k.fillText('?', p.x, p.y - 2); });
    return (islands[seed] = { painted, drawn, camp, spots, bushes, cells, at });
  }

  function walker(land) {
    const [paper, pen] = sheet(); pen.drawImage(land.drawn, 0, 0, MW, MH); pen.globalCompositeOperation = 'destination-out';
    const S = { land, paper, pen, x: land.camp[0] + 14, y: land.camp[1] + 6, food: 62, seen: new Uint8Array(land.cells.length), share: 0, ripe: land.bushes.map(() => 1), found: new Float32Array(6), goal: null, mode: 'rest', face: 1, run: 0, last: [0, 0], crumbs: [], pop: 0, rest: 0 };
    reveal(S); return S;
  }
  function reveal(S) {
    const g = S.pen, soft = g.createRadialGradient(S.x, S.y, SIGHT * 0.45, S.x, S.y, SIGHT * 1.08); soft.addColorStop(0, '#000'); soft.addColorStop(1, 'transparent'); g.fillStyle = soft; g.fillRect(S.x - 60, S.y - 60, 120, 120);
    let n = 0; S.land.cells.forEach(([x, y], i) => { if (Math.hypot(x - S.x, y - S.y) < SIGHT) S.seen[i] = 1; n += S.seen[i]; }); S.share = n / S.seen.length; S.last = [S.x, S.y];
    S.land.spots.forEach((p, i) => { if (!S.found[i] && Math.hypot(p.x - S.x, p.y - S.y) < 34) S.found[i] = 0.01; });
  }
  const nearest = (S, list, ok) => { let best = null, far = 1e9; list.forEach((p, i) => { const d = Math.hypot(p[0] - S.x, p[1] - S.y); if (d < far && ok(i)) { far = d; best = p; } }); return best; };

  function step(S, dt, drain, fill, steer) {
    const { land } = S; S.food = Math.max(0, S.food - drain * dt); S.pop = Math.max(0, S.pop - dt);
    S.ripe.forEach((v, i) => { S.ripe[i] = Math.min(1, v + dt / REGROW); }); S.found.forEach((v, i) => { if (v) S.found[i] = Math.min(1, v + dt * 1.8); });
    let to = null;
    if (steer) { to = steer.to; S.mode = S.food < WARN ? 'eat' : to ? 'look' : 'rest'; } else if (S.food < WARN) { S.mode = 'eat'; to = nearest(S, land.bushes, () => true); S.goal = null; } else if (S.mode !== 'rest') { S.mode = 'look'; if (!S.goal || Math.hypot(S.goal[0] - S.x, S.goal[1] - S.y) < 14) S.goal = nearest(S, land.cells, (i) => !S.seen[i]); to = S.goal; if (!to) S.mode = 'rest'; }
    let moving = false;
    if (to) {
      const dx = to[0] - S.x, dy = to[1] - S.y, d = Math.hypot(dx, dy);
      if (d > 3) { const v = Math.min(d, SPEED * (S.food > 0 ? 1 : 0.55) * dt) / d, x = S.x + dx * v, y = S.y + dy * v; if (land.at(x, y) > 0.05) { S.x = x; S.y = y; moving = true; } else S.goal = null; if (Math.abs(dx) > 2) S.face = Math.sign(dx); }
    }
    if (moving) { S.run += dt * 11; const c = S.crumbs[S.crumbs.length - 1]; if (!c || Math.hypot(c[0] - S.x, c[1] - S.y) > 9) { S.crumbs.push([S.x, S.y, S.mode]); if (S.crumbs.length > 260) S.crumbs.shift(); } } else S.run = 0;
    if (Math.hypot(S.x - S.last[0], S.y - S.last[1]) > 7) reveal(S);
    land.bushes.forEach(([x, y], i) => { if (S.ripe[i] >= 1 && S.food < 92 && Math.hypot(x - S.x, y - S.y) < 15) { S.ripe[i] = 0; S.food = Math.min(100, S.food + fill); S.pop = 0.7; } });
  }

  function bush(ctx, x, y, ripe) {
    ctx.fillStyle = 'rgba(20,50,45,.3)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 1, 12, 4, 0, 0, TAU); ctx.fill();
    for (const [dx, dy, r, c] of [[-6, -5, 7, '#23704a'], [6, -5, 7, '#23704a'], [0, -9, 8, '#318a56']]) U.circle(ctx, x + dx, y + dy, r, c);
    if (ripe >= 1) for (const [dx, dy] of [[-7, -6], [-1, -12], [5, -8], [0, -4], [8, -3]]) { U.circle(ctx, x + dx, y + dy, 2.7, '#ff4f5e'); U.circle(ctx, x + dx - 0.8, y + dy - 0.9, 0.9, '#ffd6d6'); }
  }
  function map(ctx, S, x, y, scale, tilt, t) {
    ctx.save(); ctx.translate(x + MW * scale / 2, y + MH * scale / 2); ctx.rotate(tilt); ctx.scale(scale, scale); ctx.translate(-MW / 2, -MH / 2);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(7, 9, MW, MH); ctx.fillRect(4, 5, MW, MH); ctx.beginPath(); ctx.rect(0, 0, MW, MH); ctx.clip();
    ctx.drawImage(S.land.painted, 0, 0, MW, MH); ctx.drawImage(S.paper, 0, 0, MW, MH);
    for (const [cx, cy, mode] of S.crumbs) U.circle(ctx, cx, cy, 2, mode === 'eat' ? '#e2443f' : '#fffbe9');
    const [hx, hy] = S.land.camp; ctx.fillStyle = 'rgba(20,40,40,.3)'; ctx.beginPath(); ctx.ellipse(hx - 14, hy + 2, 20, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f0b64a'; ctx.beginPath(); ctx.moveTo(hx - 34, hy + 2); ctx.lineTo(hx - 15, hy - 27); ctx.lineTo(hx + 3, hy + 2); ctx.fill(); ctx.fillStyle = '#c98426'; ctx.beginPath(); ctx.moveTo(hx - 20, hy + 2); ctx.lineTo(hx - 15, hy - 27); ctx.lineTo(hx - 9, hy + 2); ctx.fill();
    const glow = ctx.createRadialGradient(hx + 16, hy + 12, 0, hx + 16, hy + 12, 32); glow.addColorStop(0, 'rgba(255,190,80,.6)'); glow.addColorStop(1, 'rgba(255,190,80,0)'); ctx.fillStyle = glow; ctx.fillRect(hx - 16, hy - 20, 64, 64);
    const f = Math.sin(t * 13) * 2; ctx.fillStyle = '#ff7b3a'; ctx.beginPath(); ctx.moveTo(hx + 10, hy + 15); ctx.quadraticCurveTo(hx + 11, hy + 4, hx + 16 + f * 0.4, hy - 2 - f); ctx.quadraticCurveTo(hx + 22, hy + 5, hx + 22, hy + 15); ctx.fill(); U.circle(ctx, hx + 16, hy + 12, 3.4, '#ffe27a');
    S.land.bushes.forEach((b, i) => bush(ctx, b[0], b[1], S.ripe[i]));
    S.land.spots.forEach((p, i) => { const v = S.found[i]; if (v > 0 && v < 1) { ctx.globalAlpha = 1 - v; ctx.lineWidth = 4; U.circle(ctx, p.x, p.y - 12, 14 + v * 26, null, '#fff3b0'); ctx.globalAlpha = 1; } });
    const big = scale < 0.9 ? 62 : 42; ctx.fillStyle = 'rgba(15,35,40,.35)'; ctx.beginPath(); ctx.ellipse(S.x, S.y + 1, big * 0.3, big * 0.1, 0, 0, TAU); ctx.fill();
    U.hero(ctx, S.x, S.y, { h: big, face: S.face, run: S.run, color: S.food < WARN ? '#ff8b6a' : C.info });
    if (S.food < WARN && Math.sin(t * 9) > -0.4) { const ty = S.y - big - 8; U.circle(ctx, S.x, ty, big * 0.24, '#fff8e6'); U.circle(ctx, S.x, ty + 1, big * 0.12, '#e2443f'); }
    if (S.pop > 0) { ctx.globalAlpha = S.pop / 0.7; U.text(ctx, 'yum', S.x, S.y - big - 24 + S.pop * 20, '#b3263a', 17, 'center'); ctx.globalAlpha = 1; }
    if (S.mode === 'rest' && S.food >= WARN) for (let k = 0; k < 3; k++) { const u = (t * 0.45 + k / 3) % 1; ctx.globalAlpha = 1 - u; U.text(ctx, 'z', S.x + 12 + u * 18, S.y - big - u * 30, INK, 18 + u * 8, 'center'); ctx.globalAlpha = 1; }
    ctx.restore();
  }
  function tag(ctx, label, x, y, size, fill, color = '#fff8e6', align = 'left') { ctx.font = U.font(size * 1.06, 600); const w = ctx.measureText(label).width + 14, l = align === 'right' ? x - w : x; ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(l, y, w, size + 11, 5); ctx.fill(); U.text(ctx, label, l + 7, y + size + 3, color, size); }

  const fresh = (seed) => { const land = island(seed), always = walker(land); always.food = 30; return { seed, t: 0, done: 0, yours: walker(land), never: walker(land), always, to: null }; };
  let desk;
  function wood(ctx) {
    if (!desk) { desk = document.createElement('canvas'); desk.width = W; desk.height = H; const g = desk.getContext('2d'); for (let y = 0; y < H; y += 1) { const n = U.vnoise(3, y / 5, 2) * 0.7 + U.vnoise(9, y / 1.6, 4) * 0.3; g.fillStyle = `rgb(${54 + n * 20},${36 + n * 14},${38 + n * 10})`; g.fillRect(0, y, W, 1); } g.fillStyle = 'rgba(0,0,0,.35)'; for (const y of [96, 197, 301]) g.fillRect(0, y, W, 2); }
    ctx.drawImage(desk, 0, 0);
  }

  define('survival-needs', {
    h: H,
    hint: 'Color appears where somebody has been. Red dots are trips for food, white dots are free steps. Turn the hunger down to nothing, then all the way up, and see how much of the map gets painted.',
    fidelity: 'model', modelNote: 'These walkers follow one rule: rest until hungry, eat, and look around while full. Real players are also curious, and go out without being hungry.',
    play: { controls: 'drag to walk, or arrow keys', tap: 'steer' },
    params: [
      { k: 'drain', label: 'Hunger speed', min: 0, max: 24, step: 1, v: 5, unit: '/s' },
      { k: 'fill', label: 'A berry fills', min: 10, max: 60, step: 5, v: 35, unit: '' },
    ],
    init: () => fresh(4),
    update(S, dt, P, I) {
      S.t += dt; let steer = null;
      if (!I.auto) {
        const k = I.keys, dx = (k.has('ArrowRight') || k.has('KeyD')) - (k.has('ArrowLeft') || k.has('KeyA')), dy = (k.has('ArrowDown') || k.has('KeyS')) - (k.has('ArrowUp') || k.has('KeyW'));
        if (I.mouse.down && I.mouse.x < 434) S.to = [clamp(I.mouse.x - 8, 0, MW), clamp(I.mouse.y - 10, 0, MH)];
        if (dx || dy) S.to = [S.yours.x + dx * 20, S.yours.y + dy * 20]; else if (S.to && Math.hypot(S.to[0] - S.yours.x, S.to[1] - S.yours.y) < 4) S.to = null;
        steer = { to: S.to };
      }
      step(S.yours, dt, P.drain, P.fill, steer); step(S.never, dt, 0, P.fill); step(S.always, dt, 24, P.fill);
      if (S.yours.share > 0.97) { S.done += dt; if (S.done > 3) Object.assign(S, fresh(S.seed === 4 ? 9 : 4)); }
    },
    draw(ctx, S, P) {
      wood(ctx); map(ctx, S.yours, 8, 10, 1, 0, S.t); map(ctx, S.never, 442, 10, MINI, 0.012, S.t); map(ctx, S.always, 442, 212, MINI, -0.014, S.t);
      const you = S.yours, low = you.food < WARN, seen = (s) => `${Math.round(s.share * 100)}% seen`;
      ctx.fillStyle = 'rgba(52,34,30,.88)'; ctx.beginPath(); ctx.roundRect(18, 20, 206, 30, 15); ctx.fill();
      for (const [dx, dy] of [[-4, 2], [4, 3], [0, -4]]) U.circle(ctx, 35 + dx, 35 + dy, 5, '#ff4f5e');
      ctx.fillStyle = '#21151a'; ctx.beginPath(); ctx.roundRect(50, 28, 162, 14, 7); ctx.fill(); ctx.fillStyle = low ? (Math.sin(S.t * 10) > 0 ? '#ff5a4e' : '#d23d3a') : '#ffc35a'; if (you.food > 1) { ctx.beginPath(); ctx.roundRect(50, 28, Math.max(12, 162 * you.food / 100), 14, 7); ctx.fill(); }
      ctx.fillStyle = '#fff8e6'; ctx.fillRect(50 + 81, 26, 2, 18);
      tag(ctx, seen(you), 420, 22, 14, 'rgba(52,34,30,.88)', '#fff8e6', 'right');
      const small = (s, name, y) => { tag(ctx, name, 446, y, 12, '#34221e'); tag(ctx, seen(s), 628, y, 12, '#34221e', '#ffd88a', 'right'); };
      small(S.never, 'No hunger', 178); small(S.always, 'Never full', 360);
    },
  });
})();
