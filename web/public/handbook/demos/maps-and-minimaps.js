// A paper town seen from a post bicycle: five letters for five landmarks, with a minimap, a compass strip or nothing.
// After the last letter the visitor marks the landmarks on an empty map, and the miss is measured in meters.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 384, TAU = Math.PI * 2;
  const EYE = 5, FOCAL = 400, LINE = 138, HALF = 125; // meters, pixels, pixels, meters
  const NODES = [[0, 0], [0, -50], [45, -40], [60, 10], [35, 55], [-20, 60], [-60, 30], [-55, -25], [-30, -85], [85, -80], [96, 48], [0, 100], [-100, -5]];
  const ROADS = [[0, 1], [0, 3], [0, 5], [0, 6], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 1], [7, 8], [1, 8], [2, 9], [3, 10], [4, 10], [5, 11], [7, 12], [6, 12]];
  const SITES = [8, 9, 10, 11, 12];
  const NAMES = ['windmill', 'lighthouse', 'clock', 'balloon', 'big tree'];
  const GRID = 32, CELL = HALF * 2 / GRID, SIGHT = 34;
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

  // ---- cut paper, each on its own sheet of 200 by 240 with its foot at (100, 236)
  const SHEETS = {};
  function cut(name, draw) {
    const a = document.createElement('canvas'); a.width = 200; a.height = 240; draw(a.getContext('2d'));
    const b = document.createElement('canvas'); b.width = 200; b.height = 240; const c = b.getContext('2d');
    // the white rim of the paper: the same shape, pushed out in a ring
    for (let i = 0; i < 16; i++) c.drawImage(a, Math.cos(i / 16 * TAU) * 4, Math.sin(i / 16 * TAU) * 4);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 200, 240); c.globalCompositeOperation = 'source-over'; c.drawImage(a, 0, 0); SHEETS[name] = b;
  }
  const poly = (c, color, ...p) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
  function paper() {
    [['#f4b6a0', '#c9574f'], ['#f7dc9c', '#3f7f95'], ['#bcd8cf', '#d9793f'], ['#e9c7dd', '#7a5a9c']].forEach(([wall, roof], i) => cut(`house${i}`, (c) => {
      const t = i % 2 ? 96 : 116; c.fillStyle = wall; c.fillRect(30, t, 140, 236 - t); c.fillStyle = 'rgba(70,30,50,.10)'; c.fillRect(110, t, 60, 236 - t); poly(c, roof, 14, t + 6, 100, t - 74, 186, t + 6); poly(c, 'rgba(50,20,50,.14)', 100, t - 74, 186, t + 6, 110, t + 6);
      c.fillStyle = roof; box(c, 82, 178, 36, 58, [18, 18, 0, 0]); c.fill(); for (const x of [44, 132]) { c.fillStyle = '#fff7dc'; c.fillRect(x, 150, 26, 30); c.fillStyle = roof; c.fillRect(x + 11.5, 150, 3, 30); c.fillRect(x, 163, 26, 3); }
    }));
    ['#5e9f63', '#89b653', '#d99a45'].forEach((leaf, i) => cut(`tree${i}`, (c) => { c.fillStyle = '#8a5a44'; c.fillRect(91, 150, 18, 86); c.fillStyle = leaf; if (i) { c.beginPath(); c.ellipse(100, 105, 58, 74, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,220,.22)'; c.beginPath(); c.ellipse(82, 84, 24, 36, 0, 0, TAU); c.fill(); } else for (const [y, w] of [[190, 66], [140, 54], [92, 40]]) poly(c, y === 140 ? '#6db071' : leaf, 100 - w, y, 100, y - 72, 100 + w, y); }));
    cut('windmill', (c) => { poly(c, '#f6ead2', 64, 236, 80, 92, 120, 92, 136, 236); poly(c, 'rgba(90,50,60,.13)', 104, 236, 104, 92, 120, 92, 136, 236); poly(c, '#cf5348', 72, 96, 100, 54, 128, 96); c.fillStyle = '#cf5348'; box(c, 86, 196, 28, 40, [14, 14, 0, 0]); c.fill(); });
    cut('lighthouse', (c) => { for (let i = 0; i < 6; i++) { const a = 60 + i * 29.4, w = (y) => 20 + (y - 60) * 0.1; poly(c, i % 2 ? '#fff' : '#e0524b', 100 - w(a), a, 100 + w(a), a, 100 + w(a + 29.6), a + 29.6, 100 - w(a + 29.6), a + 29.6); } c.fillStyle = '#35476b'; c.fillRect(72, 54, 56, 8); c.fillStyle = '#ffdf75'; c.fillRect(84, 28, 32, 26); poly(c, '#35476b', 78, 29, 100, 6, 122, 29); });
    cut('clock', (c) => { c.fillStyle = '#6f83b8'; c.fillRect(68, 70, 64, 166); c.fillStyle = 'rgba(30,20,70,.16)'; c.fillRect(104, 70, 28, 166); poly(c, '#3d4a80', 58, 74, 100, 8, 142, 74); U.circle(c, 100, 104, 25, '#fff7dc'); c.strokeStyle = '#2c3157'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(100, 88); c.lineTo(100, 104); c.lineTo(112, 110); c.stroke(); c.fillStyle = '#fff7dc'; for (const y of [150, 184]) { box(c, 90, y, 20, 24, [10, 10, 0, 0]); c.fill(); } });
    cut('balloon', (c) => { for (let i = 0; i < 5; i++) { c.fillStyle = ['#ef6b5a', '#ffd36b', '#4aa9a1', '#ffd36b', '#ef6b5a'][i]; c.beginPath(); c.ellipse(100, 82, 74, 76, 0, 0, TAU); c.save(); c.clip(); c.fillRect(26 + i * 29.6, 0, 30, 170); c.restore(); } poly(c, '#b8483f', 76, 150, 124, 150, 112, 176, 88, 176); c.strokeStyle = '#7c4c3a'; c.lineWidth = 4; c.beginPath(); c.moveTo(86, 170); c.lineTo(88, 204); c.moveTo(114, 170); c.lineTo(112, 204); c.stroke(); c.fillStyle = '#a86a42'; box(c, 80, 202, 40, 34, 6); c.fill(); });
    cut('big tree', (c) => { poly(c, '#7d4d3d', 82, 236, 90, 130, 112, 130, 122, 236); for (const [x, y, r, col] of [[58, 112, 42, '#b35a8d'], [142, 110, 42, '#c76c9c'], [100, 66, 54, '#d987b0'], [100, 118, 44, '#c76c9c'], [82, 52, 20, '#eaa9c9']]) U.circle(c, x, y, r, col); });
    cut('goose', (c) => { c.fillStyle = '#ef8a3c'; c.fillRect(84, 200, 8, 36); c.fillRect(108, 200, 8, 36); c.fillStyle = '#f4f2ee'; c.beginPath(); c.ellipse(96, 172, 56, 38, 0, 0, TAU); c.fill(); c.strokeStyle = '#f4f2ee'; c.lineWidth = 20; c.lineCap = 'round'; c.beginPath(); c.moveTo(138, 160); c.lineTo(146, 90); c.stroke(); poly(c, '#ef8a3c', 152, 78, 182, 90, 152, 100); U.circle(c, 149, 84, 4, '#2c2438'); });
  }

  // ---- the town: the same streets every round, the landmarks on other corners
  const HOUSES = [], TREES = [], PIECES = [];
  function build() {
    const r = U.rng(21), near = (x, y) => Math.min(...ROADS.map(([a, b]) => { const [ax, ay] = NODES[a], [bx, by] = NODES[b], dx = bx - ax, dy = by - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * u, y - ay - dy * u); }));
    const free = (x, y, gap) => HOUSES.every((h) => Math.hypot(h.x - x, h.y - y) > gap) && SITES.every((n) => Math.hypot(site(n)[0] - x, site(n)[1] - y) > 17);
    for (let k = 0; k < 900 && HOUSES.length < 58; k++) { const x = (r() - 0.5) * 200, y = (r() - 0.5) * 200, d = near(x, y); if (d > 7.5 && d < 11 && free(x, y, 11)) HOUSES.push({ x, y, name: `house${Math.floor(r() * 4)}`, tall: 7.4, wall: 3.6 }); }
    for (let k = 0; k < 900 && TREES.length < 80; k++) { const x = (r() - 0.5) * 236, y = (r() - 0.5) * 236; if (near(x, y) > 8 && free(x, y, 7)) TREES.push({ x, y, name: `tree${Math.floor(r() * 3)}`, tall: 5 + r() * 3, wall: 1.2 }); }
    for (const [a, b] of ROADS) { const [ax, ay] = NODES[a], [bx, by] = NODES[b], l = Math.hypot(bx - ax, by - ay), n = Math.ceil(l / 5), nx = -(by - ay) / l * 3, ny = (bx - ax) / l * 3; for (let i = 0; i < n; i++) PIECES.push([lerp(ax, bx, i / n), lerp(ay, by, i / n), lerp(ax, bx, (i + 1.04) / n), lerp(ay, by, (i + 1.04) / n), nx, ny]); }
  }
  const site = (n) => { const [x, y] = NODES[n], l = Math.hypot(x, y); return [x + x / l * 13, y + y / l * 13]; };

  let sheet, mist, mistData;
  function drawMap() { // the whole town on paper, 4 pixels a meter
    sheet = document.createElement('canvas'); sheet.width = sheet.height = 1000; const c = sheet.getContext('2d'); c.scale(4, 4); c.translate(HALF, HALF);
    c.fillStyle = '#a9cf8a'; c.fillRect(-HALF, -HALF, 250, 250); c.lineCap = 'round';
    for (const [w, col] of [[9, '#8c6a4d'], [7, '#fff1cf']]) { c.strokeStyle = col; c.lineWidth = w; for (const [a, b] of ROADS) { c.beginPath(); c.moveTo(...NODES[a]); c.lineTo(...NODES[b]); c.stroke(); } }
    for (const t of TREES) U.circle(c, t.x, t.y, 2.4, '#77a962'); for (const h of HOUSES) { c.fillStyle = '#d98b6a'; c.fillRect(h.x - 3.2, h.y - 3.2, 6.4, 6.4); }
    mist = document.createElement('canvas'); mist.width = mist.height = GRID; mistData = mist.getContext('2d').createImageData(GRID, GRID);
  }

  // ---- what is remembered: 0 never seen, 1 seen once, 2 in view now
  const cellAt = (x, y) => clamp(Math.floor((y + HALF) / CELL), 0, GRID - 1) * GRID + clamp(Math.floor((x + HALF) / CELL), 0, GRID - 1);
  function look(S) {
    for (let i = 0; i < S.seen.length; i++) {
      if (S.seen[i] === 2) S.seen[i] = 1;
      const x = (i % GRID + 0.5) * CELL - HALF, y = (Math.floor(i / GRID) + 0.5) * CELL - HALF; if (Math.hypot(x - S.x, y - S.y) < SIGHT) S.seen[i] = 2;
      mistData.data.set([38, 30, 66, [238, 105, 0][S.seen[i]]], i * 4);
    }
    mist.getContext('2d').putImageData(mistData, 0, 0);
  }

  function route(from, to) { // breadth first over the streets
    const back = { [from]: -1 }, open = [from];
    while (open.length) { const n = open.shift(); if (n === to) break; for (const [a, b] of ROADS) { const m = a === n ? b : b === n ? a : -1; if (m >= 0 && back[m] === undefined) { back[m] = n; open.push(m); } } }
    const path = []; for (let n = to; n !== -1; n = back[n]) path.unshift(n); return path;
  }
  function round(S) {
    const r = S.random, mix = (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    const at = mix([...SITES]); S.marks = NAMES.map((name, i) => { const [x, y] = site(at[i]); return { name, x, y, node: at[i], tall: 27, wall: 5 }; });
    S.order = mix([0, 1, 2, 3, 4]); S.done = 0; S.x = 0; S.y = 4; S.yaw = 0; S.speed = 0; S.turn = 0; S.node = 0; S.path = null; S.quiz = null; S.joy = 0; S.seen = new Uint8Array(GRID * GRID); S.wait = 0;
    S.geese = Array.from({ length: 6 }, (_, i) => ({ x: (r() - 0.5) * 150, y: (r() - 0.5) * 150, a: r() * TAU, name: 'goose', tall: 2.6 })); look(S);
  }
  const goal = (S) => S.marks[S.order[Math.min(S.done, 4)]];

  function ride(S, dt, I) {
    let turn = 0, go = 0; const k = I.keys, m = I.mouse;
    if (I.auto) {
      if (!S.path) { let best = 0; NODES.forEach((n, i) => { if (Math.hypot(n[0] - S.x, n[1] - S.y) < Math.hypot(NODES[best][0] - S.x, NODES[best][1] - S.y)) best = i; }); S.path = route(best, goal(S).node); if (S.path.length > 1 && Math.hypot(NODES[best][0] - S.x, NODES[best][1] - S.y) < 15) S.path.shift(); }
      const [nx, ny] = NODES[S.path[0]]; if (Math.hypot(nx - S.x, ny - S.y) < 8 && S.path.length > 1) S.path.shift();
      const off = angle(Math.atan2(nx - S.x, -(ny - S.y)) - S.yaw); turn = clamp(off * 1.8, -1, 1); go = Math.abs(off) > 1 ? 0.25 : 1;
    } else {
      S.path = null;
      if (k.has('ArrowLeft') || k.has('KeyA')) turn = -1; if (k.has('ArrowRight') || k.has('KeyD')) turn = 1; if (k.has('ArrowUp') || k.has('KeyW')) go = 1; if (k.has('ArrowDown') || k.has('KeyS')) go = -0.4;
      if (m.down) { const u = (m.x - W / 2) / 220; turn = Math.abs(u) < 0.1 ? 0 : clamp(u, -1, 1); go = 1; }
    }
    const ease = 1 - Math.exp(-dt * 6); S.turn += (turn - S.turn) * ease; S.speed += (go * 17 - S.speed) * ease; S.yaw = angle(S.yaw + S.turn * 1.9 * dt);
    S.x = clamp(S.x + Math.sin(S.yaw) * S.speed * dt, -116, 116); S.y = clamp(S.y - Math.cos(S.yaw) * S.speed * dt, -116, 116);
    for (const list of [HOUSES, TREES, S.marks]) for (const o of list) { const dx = S.x - o.x, dy = S.y - o.y, d = Math.hypot(dx, dy) || 1, gap = o.wall + 1.4; if (d < gap) { S.x = o.x + dx / d * gap; S.y = o.y + dy / d * gap; } }
    const g = goal(S);
    if (Math.hypot(g.x - S.x, g.y - S.y) < 25) { S.done++; S.joy = 1; S.path = null; U.fx.add(S.bits, W / 2, 150, 34, { speed: 330, life: 1.1, color: '#ffd35c', r: 5, g: 420 }); if (S.done === 5) S.wait = 1.4; }
  }

  // ---- the view
  const seenFrom = (S, x, y) => { const dx = x - S.x, dy = y - S.y, s = Math.sin(S.yaw), c = Math.cos(S.yaw); return [dx * c + dy * s, dx * s - dy * c]; };
  function town(ctx, S) {
    let g = ctx.createLinearGradient(0, 0, 0, LINE); g.addColorStop(0, '#6fbfd0'); g.addColorStop(1, '#ffe7c0'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, LINE);
    const at = (a) => W / 2 + angle(a - S.yaw) * FOCAL * 0.9; U.circle(ctx, at(2), 52, 30, '#fff3c9'); U.circle(ctx, at(2), 52, 23, '#ffc95e');
    for (let i = 0; i < 7; i++) { const x = at(i * 0.9 + S.t * 0.004), y = 34 + (i * 37) % 50; ctx.fillStyle = 'rgba(255,255,255,.85)'; for (const [dx, dy, r] of [[-22, 4, 12], [0, 0, 18], [22, 5, 11]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, TAU); ctx.fill(); } }
    for (const [tall, col, n, s] of [[34, '#9cc6b4', 2.4, 1], [20, '#84b88e', 5, 2]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, LINE + 2); for (let x = 0; x <= W; x += 10) { const a = S.yaw + (x - W / 2) / (FOCAL * 0.9); ctx.lineTo(x, LINE - tall * (0.55 + 0.25 * Math.sin(a * Math.round(n * 2)) + 0.2 * Math.sin(a * Math.round(n * 5) + s))); } ctx.lineTo(W, LINE + 2); ctx.fill(); }
    g = ctx.createLinearGradient(0, LINE, 0, H); g.addColorStop(0, '#b9d68c'); g.addColorStop(0.3, '#93c272'); g.addColorStop(1, '#6ba95e'); ctx.fillStyle = g; ctx.fillRect(0, LINE, W, H - LINE);
    // The bottom edge of the view is 8 m away, so ground held at 2 m is never seen bent.
    const put = (x, y) => { const [a, far] = seenFrom(S, x, y), z = Math.max(2, far); return [W / 2 + a * FOCAL / z, LINE + EYE * FOCAL / z, far]; };
    for (const [wide, col] of [[1.16, '#c49b6b'], [1, '#f6dfb0']]) {
      ctx.fillStyle = col; ctx.beginPath();
      for (const [ax, ay, bx, by, nx, ny] of PIECES) { const p = [put(ax + nx * wide, ay + ny * wide), put(bx + nx * wide, by + ny * wide), put(bx - nx * wide, by - ny * wide), put(ax - nx * wide, ay - ny * wide)]; if (p.every((q) => q[2] < 2)) continue; ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); }
      for (const [x, y] of NODES) { if (seenFrom(S, x, y)[1] < -3) continue; for (let i = 0; i < 18; i++) { const a = -i / 18 * TAU, [px, py] = put(x + Math.cos(a) * 3 * wide, y + Math.sin(a) * 3 * wide); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath(); }
      ctx.fill('nonzero');
    }
    const all = S.view; all.length = 0;
    for (const list of [HOUSES, TREES, S.marks, S.geese]) for (const o of list) { const [a, z] = seenFrom(S, o.x, o.y); if (z > 3 && z < 230 && Math.abs(a) < z * 0.95 + 14) all.push([z, a, o]); }
    all.sort((p, q) => q[0] - p[0]);
    for (const [z, a, o] of all) {
      const k = FOCAL / z, h = o.tall * k, w = h * 200 / 240, x = W / 2 + a * k, y = LINE + EYE * k, lift = o.name === 'balloon' ? (5 + Math.sin(S.t * 1.3)) * k * 0.6 : 0;
      ctx.fillStyle = 'rgba(40,50,40,.24)'; ctx.beginPath(); ctx.ellipse(x + w * 0.12, y, w * 0.42, Math.max(1, w * 0.07), 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = clamp((z - 3) / 5, 0, 1); ctx.drawImage(SHEETS[o.name], x - w / 2, y - h - lift, w, h);
      if (o.name === 'windmill') { ctx.save(); ctx.translate(x, y - h * 0.62); ctx.rotate(S.t * 0.9); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = '#fffaf0'; ctx.fillRect(-h * 0.012, 0, h * 0.085, h * 0.36); ctx.fillStyle = '#4c87a8'; ctx.fillRect(h * 0.006, h * 0.05, h * 0.055, h * 0.295); } U.circle(ctx, 0, 0, h * 0.03, '#8a3c3c'); ctx.restore(); }
      ctx.globalAlpha = 1;
    }
  }
  function bicycle(ctx, S) {
    const bob = Math.sin(S.t * 9) * Math.abs(S.speed) * 0.12; ctx.save(); ctx.translate(W / 2, H + 6 + bob); ctx.rotate(S.turn * 0.13);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3b3350'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-132, -12); ctx.quadraticCurveTo(-112, -50, -52, -42); ctx.lineTo(52, -42); ctx.quadraticCurveTo(112, -50, 132, -12); ctx.stroke();
    ctx.strokeStyle = '#d8574c'; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(-135, -6); ctx.lineTo(-124, -28); ctx.moveTo(135, -6); ctx.lineTo(124, -28); ctx.stroke();
    for (let i = 0; i < 5 - S.done; i++) { ctx.save(); ctx.translate(-30 + i * 15, -66); ctx.rotate((i - 2) * 0.13); ctx.fillStyle = i % 2 ? '#fff6e2' : '#ffe0b8'; ctx.fillRect(-16, -20, 32, 36); ctx.strokeStyle = '#c98f6a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-16, -20); ctx.lineTo(0, -6); ctx.lineTo(16, -20); ctx.stroke(); ctx.restore(); }
    poly(ctx, '#b9784a', -58, -62, 58, -62, 46, 4, -46, 4); ctx.strokeStyle = 'rgba(80,40,30,.45)'; ctx.lineWidth = 2; for (let x = -48; x <= 48; x += 16) { ctx.beginPath(); ctx.moveTo(x, -60); ctx.lineTo(x * 0.8, 4); ctx.stroke(); } ctx.fillStyle = '#dba06a'; box(ctx, -62, -67, 124, 9, 4); ctx.fill(); ctx.restore();
  }
  function stamp(ctx, name, x, y, s) { ctx.drawImage(SHEETS[name], x - s * 0.417, y - s / 2, s * 0.833, s); if (name === 'windmill') { ctx.save(); ctx.translate(x, y - s * 0.12); ctx.rotate(0.5); ctx.fillStyle = '#4c87a8'; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(0, 0, s * 0.07, s * 0.33); } ctx.restore(); } }

  function minimap(ctx, S, P) {
    const R = U.phone ? 82 : 70, x = W - R - 16, y = R + 16, k = R / 62, rot = P.turn ? -S.yaw : 0, s = Math.sin(rot), c = Math.cos(rot);
    U.circle(ctx, x + 2, y + 5, R + 7, 'rgba(50,30,50,.3)'); U.circle(ctx, x, y, R + 7, '#fffaf0'); U.circle(ctx, x, y, R + 2, '#b9784a');
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip(); ctx.fillStyle = '#a9cf8a'; ctx.fillRect(x - R, y - R, R * 2, R * 2);
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k); ctx.translate(-S.x, -S.y); ctx.drawImage(sheet, -HALF, -HALF, HALF * 2, HALF * 2); if (P.fog) { ctx.imageSmoothingEnabled = true; ctx.drawImage(mist, -HALF, -HALF, HALF * 2, HALF * 2); } ctx.restore();
    const place = (o) => { const dx = (o.x - S.x) * k, dy = (o.y - S.y) * k; return [dx * c - dy * s, dx * s + dy * c]; };
    for (const o of S.geese) { if (P.fog && S.seen[cellAt(o.x, o.y)] !== 2) continue; const [px, py] = place(o); if (Math.hypot(px, py) < R - 5) { ctx.lineWidth = 1.5; U.circle(ctx, x + px, y + py, 4.5, '#fff', '#e07a2f'); } }
    const g = goal(S); let [px, py] = place(g); const d = Math.hypot(px, py), a = Math.atan2(py, px), rim = R - 15;
    if (d > rim) { px *= rim / d; py *= rim / d; ctx.save(); ctx.translate(x + Math.cos(a) * (R + 2), y + Math.sin(a) * (R + 2)); ctx.rotate(a); poly(ctx, '#d8374f', 9, 0, -6, -8, -6, 8); ctx.restore(); }
    ctx.lineWidth = 2.5; U.circle(ctx, x + px, y + py, 15, '#fffaf0', '#d8374f'); stamp(ctx, g.name, x + px, y + py, 25);
    ctx.save(); ctx.translate(x, y); ctx.rotate(S.yaw + rot); ctx.fillStyle = '#d8374f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    const nx = x + s * (R + 2), ny = y - c * (R + 2); U.circle(ctx, nx, ny, 10, '#3b3350'); U.text(ctx, 'N', nx, ny + 4.5, '#fff', 12, 'center');
  }
  function compass(ctx, S) {
    const x0 = W / 2 - 150, w = 300, y = 14; ctx.fillStyle = 'rgba(50,30,50,.25)'; box(ctx, x0 + 2, y + 4, w, 38, 10); ctx.fill(); ctx.fillStyle = '#fffaf0'; box(ctx, x0, y, w, 38, 10); ctx.fill();
    ctx.save(); box(ctx, x0, y, w, 38, 10); ctx.clip();
    for (let i = 0; i < 24; i++) { const off = angle(i / 24 * TAU - S.yaw), x = W / 2 + off * 105; if (Math.abs(off) > 1.6) continue; if (i % 6) { ctx.fillStyle = '#c49b6b'; ctx.fillRect(x - 1, y + 25, 2, i % 3 ? 7 : 12); } else U.text(ctx, 'NESW'[i / 6], x, y + 25, '#3b3350', 16, 'center'); }
    ctx.restore(); const g = goal(S), x = W / 2 + clamp(angle(Math.atan2(g.x - S.x, -(g.y - S.y)) - S.yaw) * 105, -134, 134); ctx.lineWidth = 2.5; U.circle(ctx, x, y + 38, 16, '#fffaf0', '#d8374f'); stamp(ctx, g.name, x, y + 38, 26);
  }

  // ---- the empty map
  const SHEET = { x: 24, y: 22, s: 340 }, onSheet = (x, y) => [SHEET.x + (x + HALF) / (HALF * 2) * SHEET.s, SHEET.y + (y + HALF) / (HALF * 2) * SHEET.s];
  function quizDraw(ctx, S) {
    const q = S.quiz; ctx.fillStyle = '#7a4f6b'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 12; i++) ctx.fillRect(i * 56, 0, 28, H);
    ctx.fillStyle = 'rgba(40,16,40,.35)'; ctx.fillRect(SHEET.x + 4, SHEET.y + 8, SHEET.s, SHEET.s); ctx.drawImage(sheet, SHEET.x, SHEET.y, SHEET.s, SHEET.s); ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 7; ctx.strokeRect(SHEET.x, SHEET.y, SHEET.s, SHEET.s);
    const [cx, cy] = onSheet(0, 4); U.circle(ctx, cx, cy, 7, '#d8374f'); U.text(ctx, 'Start', cx + 11, cy + 5, '#3b3350', 14);
    for (const a of q.answers) { const o = S.marks[a.i], [x, y] = onSheet(o.x, o.y), [gx, gy] = onSheet(a.x, a.y); ctx.strokeStyle = '#d8374f'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); U.circle(ctx, gx, gy, 6, '#d8374f'); stamp(ctx, o.name, x, y - 10, 54); }
    const mid = 508, big = U.phone ? 22 : 18;
    if (q.answers.length < 3) { U.text(ctx, 'Where was it?', mid, 62, '#fff3dc', big, 'center'); stamp(ctx, S.marks[q.ask[q.answers.length]].name, mid, 150, 140); U.text(ctx, `${q.answers.length + 1} of 3`, mid, 246, '#ffd9a8', 15, 'center'); }
    else { U.text(ctx, 'You missed by', mid, 62, '#fff3dc', big, 'center'); U.text(ctx, `${Math.round(q.miss)} m`, mid, 112, '#ffd35c', 42, 'center'); ctx.fillStyle = '#ffd35c'; box(ctx, mid - 82, 138, 164, 46, 12); ctx.fill(); U.text(ctx, 'Ride again', mid, 167, '#3b2140', 17, 'center'); }
    ['Minimap', 'Compass', 'Landmarks'].forEach((name, i) => { const y = 272 + i * 34, v = S.best[name]; ctx.fillStyle = name === q.guide ? 'rgba(255,243,220,.24)' : 'rgba(255,243,220,.08)'; box(ctx, mid - 100, y, 200, 29, 8); ctx.fill(); U.text(ctx, name, mid - 88, y + 20, '#fff3dc', 14); U.text(ctx, v == null ? 'not yet' : `${Math.round(v)} m off`, mid + 88, y + 20, v == null ? '#c9a5bd' : '#ffd35c', 14, 'right'); });
  }

  define('maps-and-minimaps', {
    h: H,
    hint: 'Bring five letters to five landmarks, then mark three of them on an empty map. Ride once with the minimap, once with the compass and once with landmarks only, and compare how well you know the town.',
    play: { controls: 'arrow keys, or hold and drag left and right', tap: 'steer' },
    params: [
      { k: 'guide', label: 'Guide', type: 'select', options: ['Minimap', 'Compass', 'Landmarks'], v: 'Minimap' },
      { k: 'turn', label: 'Turn the map with you', type: 'bool', v: true },
      { k: 'fog', label: 'Fog of war on the map', type: 'bool', v: true },
    ],
    init: () => { if (!sheet) { paper(); build(); drawMap(); } const S = { t: 0, random: U.rng(12), view: [], bits: [], best: {}, tick: 0, mine: false }; round(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.joy = Math.max(0, S.joy - dt); U.fx.step(S.bits, dt);
      if (S.mine === I.auto) { S.mine = !I.auto; round(S); } // a new rider starts a new round
      if (S.quiz) {
        const q = S.quiz, m = I.mouse; q.age += dt; if (!m.clicked || q.age < 0.4) return;
        if (q.answers.length === 3) { if (m.x > 400) round(S); return; }
        const x = (m.x - SHEET.x) / SHEET.s * HALF * 2 - HALF, y = (m.y - SHEET.y) / SHEET.s * HALF * 2 - HALF; if (Math.abs(x) > HALF || Math.abs(y) > HALF) return;
        q.answers.push({ i: q.ask[q.answers.length], x, y });
        if (q.answers.length === 3) { q.miss = q.answers.reduce((a, b) => a + Math.hypot(b.x - S.marks[b.i].x, b.y - S.marks[b.i].y), 0) / 3; S.best[q.guide] = Math.min(S.best[q.guide] ?? 1e9, q.miss); }
        return;
      }
      if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) { if (I.auto) round(S); else S.quiz = { ask: S.order.slice(0, 3), answers: [], guide: P.guide, age: 0 }; } return; }
      ride(S, dt, I);
      for (const g of S.geese) { g.a += U.noise1(S.t * 0.5 + g.tall, 3) * dt * 2; g.x += Math.cos(g.a) * 2.2 * dt; g.y += Math.sin(g.a) * 2.2 * dt; if (Math.hypot(g.x, g.y) > 95) g.a = Math.atan2(-g.y, -g.x); }
      S.tick += dt; if (S.tick > 0.2) { S.tick = 0; look(S); } // five times a second is enough for a map
    },
    draw(ctx, S, P) {
      if (S.quiz) { quizDraw(ctx, S); return; }
      town(ctx, S); bicycle(ctx, S);
      const g = goal(S), s = 1 + S.joy * 0.15; ctx.save(); ctx.translate(62, 66); ctx.rotate(-0.05); ctx.scale(s, s); ctx.fillStyle = 'rgba(50,30,50,.3)'; ctx.fillRect(-42, -46, 90, 104); ctx.fillStyle = '#fffaf0'; ctx.fillRect(-46, -52, 92, 104); ctx.fillStyle = '#9ed0d2'; ctx.fillRect(-39, -45, 78, 70); stamp(ctx, g.name, 0, -9, 66); U.text(ctx, `${U.phone ? '' : 'Letter '}${Math.min(S.done + 1, 5)} of 5`, 0, 43, '#3b2140', U.phone ? 15 : 13, 'center'); ctx.restore();
      if (P.guide === 'Minimap') minimap(ctx, S, P); else if (P.guide === 'Compass') compass(ctx, S);
      for (const p of S.bits) { ctx.globalAlpha = clamp(p.life / p.max * 2, 0, 1); ctx.fillStyle = p.r > 4 && p.vx > 0 ? '#ef6b5a' : p.color; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 1.4); } ctx.globalAlpha = 1;
    },
  });
})();
