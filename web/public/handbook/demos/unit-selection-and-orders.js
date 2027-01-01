// Ladybirds fight, ants carry leaves. A box that takes exactly what is inside also pulls the ants from their work and misses the ladybirds
// at its edge. The other rule takes every bug the box touches and lets the fighters win. The demo steers through the same input as a visitor.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 412, FIELD = 352, R = 11, TAU = Math.PI * 2, POND = { x: 352, y: 182, r: 50 }, NEST = [52, 52], LEAF = [300, 306];
  const ANTS = 10, CAMPS = [[150, 168], [508, 236], [500, 96], [158, 250]];
  const CHIPS = [0, 1, 2].map((i) => ({ id: i, x: 312 + i * 62, w: 54 })), QUEUE = { id: 'queue', x: 504, w: 120 }, BAR = FIELD + 8;
  const soldier = (u) => u.kind === 'ladybird', wet = (x, y, pad = 14) => Math.hypot(x - POND.x, y - POND.y) < POND.r + pad;

  // ---- choosing ----
  const inBox = (u, b, pad) => u.x + pad > Math.min(b.x0, b.x) && u.x - pad < Math.max(b.x0, b.x) && u.y + pad > Math.min(b.y0, b.y) && u.y - pad < Math.max(b.y0, b.y);
  function choose(S, P, b) {
    if (!P.meant) return S.units.filter((u) => inBox(u, b, 0)); // the middle of the bug, and any kind
    const hits = S.units.filter((u) => inBox(u, b, R)), fighters = hits.filter(soldier); return fighters.length ? fighters : hits;
  }
  // ---- places to stand: the nearest free squares of a grid around the spot, on dry ground ----
  function slots(x, y, n, face) {
    const out = [], c = Math.cos(face), s = Math.sin(face), all = [];
    for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) all.push([i, j, Math.max(Math.abs(i) * 1.7, Math.abs(j)) + Math.hypot(i, j) * 0.01]);
    all.sort((a, b) => a[2] - b[2]);
    for (const [i, j] of all) { const a = x + (i * c - j * s) * 26, b = y + (i * s + j * c) * 26; if (a < 16 || a > W - 16 || b < 16 || b > FIELD - 14 || wet(a, b)) continue; out.push([a, b]); if (out.length === n) break; }
    return out;
  }
  function order(S, P, x, y, add) {
    const team = S.units.filter((u) => u.on); if (!team.length) return;
    const from = team.map((u) => (add && u.todo.length ? u.todo[u.todo.length - 1] : [u.x, u.y])), mx = from.reduce((a, p) => a + p[0], 0) / team.length, my = from.reduce((a, p) => a + p[1], 0) / team.length;
    const spots = P.stand === 'Own place' ? slots(x, y, team.length, Math.atan2(y - my, x - mx)) : team.map(() => [x, y]);
    const pairs = []; team.forEach((u, i) => spots.forEach((s, k) => pairs.push([Math.hypot(from[i][0] - s[0], from[i][1] - s[1]), i, k]))); pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const given = new Set(), used = new Set();
    for (const [, i, k] of pairs) { if (given.has(i) || used.has(k)) continue; given.add(i); used.add(k); const u = team[i]; if (!add) u.todo = []; u.todo.push(spots[k]); u.rest = 0; u.work = false; }
    if (!add) S.marks = []; S.marks.push({ x, y, t: 0, spots: P.stand === 'Own place' ? spots : [[x, y]] }); S.pings.push({ x, y, t: 0 });
  }
  const select = (S, list) => { const set = new Set(list); for (const u of S.units) { const on = set.has(u); if (on && !u.on) u.pop = 1; u.on = on; } };
  function chip(S, i, save) {
    const team = S.units.filter((u) => u.on), g = S.groups[i];
    if (save || !g.length) { if (team.length) { S.groups[i] = team; S.glow[i] = 1; } } else { select(S, g); S.glow[i] = 1; }
  }
  // one pointer for the visitor and for the demo itself: press, drag, let go
  function point(S, P, m, dt, shift) {
    S.mx = m.x; S.my = m.y;
    if (m.clicked) {
      const c = m.y > FIELD ? [...CHIPS, QUEUE].find((b) => m.x > b.x - 4 && m.x < b.x + b.w + 4) : null;
      if (c) S.chip = { id: c.id, t: 0 }; else if (m.y <= FIELD) S.drag = { x0: m.x, y0: m.y, x: m.x, y: m.y };
    }
    if (S.chip) { const c = S.chip; c.t += dt; if (c.id !== 'queue' && c.t > 0.45) { chip(S, c.id, true); S.chip = null; } else if (!m.down) { if (c.id === 'queue') S.queue = !S.queue; else chip(S, c.id, false); S.chip = null; } return; }
    const d = S.drag; if (!d) return; if (m.down) { d.x = m.x; d.y = U.clamp(m.y, 0, FIELD); return; }
    S.drag = null;
    if (Math.hypot(d.x - d.x0, d.y - d.y0) > 9) { select(S, choose(S, P, d)); return; }
    let near = null, best = P.meant ? 19 : 8; for (const u of S.units) { const r = Math.hypot(u.x - d.x, u.y - d.y); if (r < best) { best = r; near = u; } }
    if (S.last && S.t - S.last.t < 0.45 && Math.hypot(S.last.x - d.x, S.last.y - d.y) < 24) { select(S, S.units.filter((u) => u.kind === S.last.kind)); S.last = null; return; }
    if (near) { S.last = { t: S.t, x: d.x, y: d.y, kind: near.kind }; select(S, [near]); } else order(S, P, d.x, d.y, S.queue || shift);
  }

  // ---- the hand of the demo: a list of moves for the same pointer ----
  function plan(S) {
    const team = S.units.filter(soldier), xs = team.map((u) => u.x), ys = team.map((u) => u.y), n = S.round++, a = CAMPS[(n * 2 + 1) % 4], b = CAMPS[(n * 2 + 2) % 4], ant = S.units.find((u) => !soldier(u) && u.x > 60 && u.y < FIELD - 60) || S.units.find((u) => !soldier(u));
    const box = [Math.max(6, Math.min(...xs) + 4), Math.max(6, Math.min(...ys) + 4), Math.min(W - 6, Math.max(...xs) - 4), Math.min(FIELD - 4, Math.max(...ys) - 4)];
    const group = [{ go: [CHIPS[0].x + 27, BAR + 24], s: 0.5 }, { down: 1, s: 0.55 }, { down: 0, s: 0.2 }];
    return [{ go: [box[0], box[1]], s: n ? 0.6 : 0.3 }, { down: 1, s: 0.1 }, { go: [box[2], box[3]], s: n ? 1.3 : 1.7 }, { s: n ? 0.5 : 1.1 }, { down: 0, s: 0.45 }, { go: a, s: 0.5 }, { down: 1, s: 0.08 }, { down: 0, s: 0.3 }, ...(n ? [] : group),
      { go: [QUEUE.x + 60, BAR + 24], s: 0.5 }, { down: 1, s: 0.1 }, { down: 0, s: 0.2 }, { go: b, s: 0.55 }, { down: 1, s: 0.08 }, { down: 0, s: 0.3 }, { go: [QUEUE.x + 60, BAR + 24], s: 0.4 }, { down: 1, s: 0.1 }, { down: 0, s: 1.6 },
      { chase: ant, s: 0.6 }, { chase: ant, down: 1, s: 0.07 }, { chase: ant, down: 0, s: 0.1 }, { chase: ant, down: 1, s: 0.07 }, { chase: ant, down: 0, s: 0.8 }, { go: [320, 60], s: 0.5 }, { down: 1, s: 0.08 }, { down: 0, s: 3.2 }];
  }
  function hand(S, P, dt) {
    const h = S.hand; let clicked = false; h.t += dt;
    while (!h.step || h.t >= h.step.s) { h.t = h.step ? h.t - h.step.s : 0; if (!S.todo.length) S.todo = plan(S); h.step = S.todo.shift(); h.fx = h.x; h.fy = h.y; if (h.step.down === 1) { clicked = true; h.down = true; } if (h.step.down === 0) h.down = false; if (clicked || h.step.down === 0) break; }
    const s = h.step, to = s.chase ? [s.chase.x, s.chase.y] : s.go; if (to) { const k = s.down == null ? U.clamp(h.t / s.s, 0, 1) : 1, e = k * k * (3 - 2 * k); h.x = U.lerp(h.fx, to[0], e); h.y = U.lerp(h.fy, to[1], e); }
    point(S, P, { x: h.x, y: h.y, down: h.down, clicked }, dt, false);
  }

  // ---- walking ----
  function walk(S, P, dt) {
    for (const u of S.units) {
      let goal = u.todo[0], pace = soldier(u) ? 118 : 84;
      if (!goal && !soldier(u)) { u.rest += dt; if (u.rest > 2.5) u.work = true; } // back to the leaves
      if (u.work) { goal = u.load ? NEST : LEAF; pace = 52; if (Math.hypot(u.x - goal[0], u.y - goal[1]) < 24) u.load = !u.load; }
      let vx = 0, vy = 0;
      if (goal) {
        let dx = goal[0] - u.x, dy = goal[1] - u.y; const d = Math.hypot(dx, dy) || 1, near = P.stand === 'Own place' ? 2.5 : 3;
        if (!u.work && d < near && (u.todo.length > 1 || P.stand === 'Own place')) { u.todo.shift(); u.rest = 0; } else if (!u.work && u.todo.length > 1 && d < 46 && P.stand !== 'Own place') u.todo.shift();
        dx /= d; dy /= d; const ox = POND.x - u.x, oy = POND.y - u.y, along = ox * dx + oy * dy, side = ox * dy - oy * dx; // turn before the water when it lies on the way
        if (along > 0 && along < d && Math.abs(side) < POND.r + 16 && Math.hypot(ox, oy) < POND.r + 70) { const k = side >= 0 ? 1 : -1, r = Math.hypot(ox, oy), push = U.clamp((POND.r + 74 - r) / 46, 0, 1.6); dx -= oy / r * k * push; dy += ox / r * k * push; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; }
        const v = Math.min(pace, d * 7); vx = dx * v; vy = dy * v;
      }
      u.wx = vx; u.wy = vy;
    }
    for (let i = 0; i < S.units.length; i++) for (let j = i + 1; j < S.units.length; j++) {
      const a = S.units[i], b = S.units[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > 21) continue;
      const k = (21 - d) * 7, nx = d > 0.01 ? dx / d : Math.cos(i), ny = d > 0.01 ? dy / d : Math.sin(i), ka = a.todo.length || a.work ? 1 : 0.35, kb = b.todo.length || b.work ? 1 : 0.35;
      a.wx -= nx * k * ka; a.wy -= ny * k * ka; b.wx += nx * k * kb; b.wy += ny * k * kb;
    }
    for (const u of S.units) {
      const k = Math.min(1, dt * 12); u.vx += (u.wx - u.vx) * k; u.vy += (u.wy - u.vy) * k; u.x += u.vx * dt; u.y += u.vy * dt;
      const r = Math.hypot(u.x - POND.x, u.y - POND.y) || 1; if (r < POND.r + 9) { u.x = POND.x + (u.x - POND.x) / r * (POND.r + 9); u.y = POND.y + (u.y - POND.y) / r * (POND.r + 9); }
      u.x = U.clamp(u.x, 12, W - 12); u.y = U.clamp(u.y, 12, FIELD - 12);
      const v = Math.hypot(u.vx, u.vy); u.step += v * dt * 0.32; if (v > 9) { let t = Math.atan2(u.vy, u.vx) - u.face; t = Math.atan2(Math.sin(t), Math.cos(t)); u.face += t * Math.min(1, dt * 9); } u.pop = Math.max(0, u.pop - dt * 4);
    }
  }

  // ---- the garden ----
  let garden;
  function paint() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2); const r = U.rng(4);
    const g = x.createRadialGradient(300, 150, 40, 320, 180, 420); g.addColorStop(0, '#a9cf74'); g.addColorStop(1, '#6fa557'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { x.fillStyle = i % 2 ? '#c4e08a22' : '#4f8a4a22'; x.beginPath(); x.ellipse(r() * W, r() * FIELD, 20 + r() * 50, 12 + r() * 26, r() * 3, 0, TAU); x.fill(); }
    x.lineCap = 'round'; for (let i = 0; i < 520; i++) { const a = r() * W, b = r() * FIELD, s = 4 + r() * 6; x.strokeStyle = ['#5c9650', '#8abf62', '#bfdd86'][i % 3] + '99'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(a + 1, b - s * 0.6, a + (r() - 0.5) * 7, b - s); x.stroke(); }
    x.strokeStyle = '#d9c38a77'; x.lineWidth = 26; x.beginPath(); x.moveTo(...NEST); x.quadraticCurveTo(190, 150, ...LEAF); x.stroke(); // the trail of the ants
    for (const [k, col] of [[9, '#8d9b78'], [4, '#d6cf9f'], [0, '#5fb7c4'], [-12, '#77cad2']]) U.circle(x, POND.x, POND.y, POND.r + k, col); x.strokeStyle = '#ffffff88'; x.lineWidth = 3; x.beginPath(); x.arc(POND.x, POND.y, 30, 3.5, 4.6); x.stroke();
    x.fillStyle = '#4e9a5c'; x.beginPath(); x.moveTo(POND.x + 14, POND.y + 16); x.arc(POND.x + 14, POND.y + 16, 14, 0.6, 5.9); x.fill(); for (let k = 0; k < 6; k++) U.circle(x, POND.x + 10 + Math.cos(k) * 5, POND.y + 16 + Math.sin(k) * 5, 3.4, '#ffd3e2'); U.circle(x, POND.x + 10, POND.y + 16, 3, '#ffe27a');
    for (let k = 0; k < 15; k++) { const a = k / 15 * TAU; x.save(); x.translate(POND.x + Math.cos(a) * (POND.r + 5), POND.y + Math.sin(a) * (POND.r + 5)); x.fillStyle = ['#b6b3a4', '#cfcab8', '#9fa094'][k % 3]; x.beginPath(); x.ellipse(0, 0, 8 + r() * 3, 6 + r() * 2, a, 0, TAU); x.fill(); x.fillStyle = '#ffffff44'; x.beginPath(); x.ellipse(-2, -2, 4, 2.5, a, 0, TAU); x.fill(); x.restore(); }
    for (const [k, col] of [[30, '#a97b4c'], [22, '#c2935f'], [9, '#4c3126']]) U.circle(x, ...NEST, k, col);
    x.save(); x.translate(...LEAF); x.rotate(-0.4); x.fillStyle = '#3f7d3c44'; x.beginPath(); x.ellipse(4, 6, 46, 20, 0, 0, TAU); x.fill(); x.fillStyle = '#4fa04a'; x.beginPath(); x.moveTo(-48, 0); x.quadraticCurveTo(0, -38, 50, 0); x.quadraticCurveTo(0, 36, -48, 0); x.fill(); x.strokeStyle = '#a5d889'; x.lineWidth = 2; x.beginPath(); x.moveTo(-56, 2); x.lineTo(46, 0); for (let k = -2; k < 3; k++) { x.moveTo(k * 15, 0); x.lineTo(k * 15 + 12, -12); x.moveTo(k * 15, 0); x.lineTo(k * 15 + 12, 12); } x.stroke(); x.restore();
    for (const [a, b, s] of [[604, 30, 1], [560, 330, 0.8], [26, 330, 1], [250, 24, 0.7], [620, 190, 0.7]]) { for (let k = 0; k < 8; k++) { x.save(); x.translate(a, b); x.rotate(k * TAU / 8); x.fillStyle = k % 2 ? '#fff' : '#f2efff'; x.beginPath(); x.ellipse(13 * s, 0, 9 * s, 5 * s, 0, 0, TAU); x.fill(); x.restore(); } U.circle(x, a, b, 6.5 * s, '#ffc83d'); }
    const wood = x.createLinearGradient(0, FIELD, 0, H); wood.addColorStop(0, '#8a5a3a'); wood.addColorStop(1, '#6b4230'); x.fillStyle = wood; x.fillRect(0, FIELD, W, H - FIELD); x.fillStyle = '#c08a58'; x.fillRect(0, FIELD, W, 4); x.strokeStyle = '#54332655'; for (let k = 0; k < 5; k++) { x.beginPath(); x.moveTo(0, FIELD + 14 + k * 10); x.bezierCurveTo(200, FIELD + 6 + k * 12, 400, FIELD + 20 + k * 9, W, FIELD + 12 + k * 10); x.stroke(); }
    return c;
  }
  function bug(ctx, u) {
    const red = soldier(u); ctx.fillStyle = '#26402a55'; ctx.beginPath(); ctx.ellipse(u.x + 2, u.y + 4, 11, 8, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(u.x, u.y); ctx.rotate(u.face); const k = 1 + u.pop * 0.35; ctx.scale(k, k); ctx.strokeStyle = '#2b2326'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) { const sw = Math.sin(u.step + i * 2 + (s > 0 ? Math.PI : 0)) * 3; ctx.moveTo(i * 4, s * 4); ctx.lineTo(i * 6 + sw, s * (red ? 12 : 10)); }
    ctx.moveTo(9, -2); ctx.lineTo(15, -5); ctx.moveTo(9, 2); ctx.lineTo(15, 5); ctx.stroke();
    if (red) {
      U.circle(ctx, 8, 0, 5, '#2b2326'); U.circle(ctx, 10, -2.6, 1.4, '#fff'); U.circle(ctx, 10, 2.6, 1.4, '#fff'); U.circle(ctx, -1, 0, 9.6, '#b92f2c'); U.circle(ctx, -0.6, -0.6, 8.4, '#e8483d'); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-10, 0); ctx.stroke();
      for (const [a, b] of [[2, -5], [2, 5], [-5, -4], [-5, 4]]) U.circle(ctx, a, b, 1.9, '#2b2326'); U.circle(ctx, 2, -2.2, 1.6, '#ffffff99');
    } else {
      ctx.fillStyle = '#5b3a2e'; for (const [a, b, c] of [[-7, 6, 4.6], [0, 3.6, 3.2], [6.5, 4.4, 4]]) { ctx.beginPath(); ctx.ellipse(a, 0, b, c, 0, 0, TAU); ctx.fill(); } U.circle(ctx, -8, -1.4, 1.5, '#a9785c');
      if (u.load && u.work) { ctx.fillStyle = '#3f8f45'; ctx.beginPath(); ctx.moveTo(-12, -2); ctx.quadraticCurveTo(0, -15, 12, -2); ctx.quadraticCurveTo(0, 7, -12, -2); ctx.fill(); ctx.strokeStyle = '#a5d889'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(10, -2); ctx.stroke(); }
    }
    ctx.restore();
  }
  const ring = (ctx, u, color, w, r = 14.5) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(u.x, u.y, r, 0, TAU); ctx.stroke(); };
  const say = (a, b) => [a && `${a} ladybird${a > 1 ? 's' : ''}`, b && `${b} ant${b > 1 ? 's' : ''}`].filter(Boolean).join(' + ');

  define('unit-selection-and-orders', {
    h: H,
    hint: 'Drag a box round the ladybirds, then tap the grass to send them. Tap a bug twice to take its whole kind. Turn the first switch off and box them again: the ants leave their work too.',
    play: { controls: 'drag a box, tap to send, hold 1 to 3 to save a group', tap: 'steer' },
    params: [
      { k: 'meant', label: 'Take what you meant', type: 'bool', v: true },
      { k: 'stand', label: 'On arrival', type: 'select', options: ['Own place', 'Same point'], v: 'Own place' },
      { k: 'n', label: 'Ladybirds', min: 6, max: 50, step: 1, v: 30, unit: '' },
    ],
    init(P) {
      const units = [], put = (kind, x, y, more) => units.push({ kind, x, y, vx: 0, vy: 0, wx: 0, wy: 0, face: U.hash(units.length, 3) * 1.6 - 0.8, step: 0, pop: 0, on: false, todo: [], rest: 0, work: false, load: false, ...more });
      slots(...CAMPS[0], P.n, 0.25).forEach(([x, y], i) => put('ladybird', x + U.hash(i, 1) * 8 - 4, y + U.hash(i, 2) * 8 - 4));
      for (let i = 0; i < ANTS; i++) { const k = (i + 0.5) / ANTS; put('ant', U.lerp(NEST[0], LEAF[0], k), U.lerp(NEST[1], LEAF[1], k), { work: true, load: i % 2 > 0, face: i % 2 ? -2.3 : 0.8 }); }
      return { t: 0, units, count: P.n, groups: [[], [], []], glow: [0, 0, 0], marks: [], pings: [], queue: false, drag: null, chip: null, last: null, round: 0, todo: [], hand: { x: 40, y: 40, t: 0, step: null, down: false }, mx: 0, my: 0, mine: false };
    },
    update(S, dt, P, I) {
      if (S.count !== P.n) Object.assign(S, this.init(P));
      S.t += dt; for (let i = 0; i < 3; i++) S.glow[i] = Math.max(0, S.glow[i] - dt * 2);
      if (I.auto) hand(S, P, dt);
      else {
        if (!S.mine) { S.mine = true; S.drag = S.chip = null; S.queue = false; }
        const shift = I.keys.has('ShiftLeft') || I.keys.has('ShiftRight'); for (let i = 0; i < 3; i++) if (I.pressed.has(`Digit${i + 1}`)) chip(S, i, shift);
        point(S, P, I.mouse, dt, shift);
      }
      walk(S, P, dt); for (const p of S.pings) p.t += dt; S.pings = S.pings.filter((p) => p.t < 0.6);
      for (const m of S.marks) m.t += dt; if (S.marks.length > 1 && !S.units.some((u) => u.todo.length >= S.marks.length)) S.marks.shift(); if (S.marks.length === 1 && S.marks[0].t > 1 && !S.units.some((u) => u.todo.length)) S.marks = [];
    },
    draw(ctx, S, P, W, H, I) {
      garden ||= paint(); ctx.drawImage(garden, 0, 0, W, H);
      // places to stand, and the way from one order to the next
      ctx.setLineDash([7, 7]); S.marks.forEach((m, i) => { if (!i) return; const a = S.marks[i - 1]; ctx.strokeStyle = '#fff8dccc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(m.x, m.y); ctx.stroke(); }); ctx.setLineDash([]);
      S.marks.forEach((m, i) => { for (const [x, y] of m.spots) { ctx.fillStyle = '#fff8dc77'; ctx.beginPath(); ctx.arc(x, y, 5 * Math.min(1, m.t * 6), 0, TAU); ctx.fill(); } });
      const d = S.drag, big = d && Math.hypot(d.x - d.x0, d.y - d.y0) > 9, hits = big ? choose(S, P, d) : null, held = hits && new Set(hits);
      for (const u of S.units) if (held ? held.has(u) : u.on) { ctx.fillStyle = soldier(u) ? '#fff3b077' : '#ffffff66'; ctx.beginPath(); ctx.arc(u.x, u.y, 14.5, 0, TAU); ctx.fill(); ring(ctx, u, soldier(u) ? '#fff6c9' : '#ffffff', 2.6, 14.5 + u.pop * 5); }
      for (const u of S.units) bug(ctx, u);
      S.marks.forEach((m, i) => { const y = m.y - 30 * Math.min(1, m.t * 7); ctx.strokeStyle = '#5b3a2e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x, y); ctx.stroke(); ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.moveTo(m.x, y); ctx.lineTo(m.x + 26, y + 8); ctx.lineTo(m.x, y + 17); ctx.fill(); U.text(ctx, `${i + 1}`, m.x + 8, y + 12.5, '#b92f2c', 11, 'center'); });
      for (const p of S.pings) { ctx.strokeStyle = `rgba(255,248,220,${1 - p.t / 0.6})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(p.x, p.y, 8 + p.t * 60, 5 + p.t * 40, 0, 0, TAU); ctx.stroke(); }
      if (big) {
        const x = Math.min(d.x0, d.x), y = Math.min(d.y0, d.y), w = Math.abs(d.x - d.x0), h = Math.abs(d.y - d.y0); ctx.fillStyle = '#fff8dc2e'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = '#fff8dc'; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
        const ants = hits.filter((u) => !soldier(u)).length, label = say(hits.length - ants, ants); // a red ring on ants that are pulled from their work
        for (const u of hits) if (!soldier(u) && ants < hits.length) ring(ctx, u, '#e0382f', 3.5, 16);
        if (label) { ctx.font = U.font(16, 700); const tw = ctx.measureText(label).width + 24, lx = U.clamp(x + w / 2 - tw / 2, 6, W - tw - 6), ly = y > 36 ? y - 32 : y + 6; ctx.fillStyle = '#3c2a22e6'; ctx.beginPath(); ctx.roundRect(lx, ly, tw, 27, 9); ctx.fill(); U.text(ctx, label, lx + tw / 2, ly + 19, ants && ants < hits.length ? '#ffb3a8' : '#fff8dc', 15, 'center'); }
      }
      // what is chosen, the three groups and the switch that queues
      const on = S.units.filter((u) => u.on), ants = on.filter((u) => !soldier(u)).length; U.text(ctx, say(on.length - ants, ants) || 'Nobody chosen', 18, BAR + 30, '#fff3d9', 17);
      for (const c of CHIPS) { const g = S.groups[c.id], down = S.chip?.id === c.id; plate(ctx, c, down, g.length ? '#f3dfb4' : '#a77b56', S.glow[c.id]); if (down) { ctx.fillStyle = '#e8483d'; ctx.fillRect(c.x + 6, BAR + 37, (c.w - 12) * Math.min(1, S.chip.t / 0.45), 4); } U.text(ctx, `${c.id + 1}`, c.x + (g.length ? 15 : c.w / 2), BAR + 29, '#5b3326', 18, 'center'); if (g.length) U.text(ctx, `${g.length}`, c.x + 37, BAR + 28, g.some(soldier) ? '#c23a32' : '#7a4a35', 14, 'center'); }
      plate(ctx, QUEUE, S.chip?.id === 'queue', S.queue ? '#ffd45e' : '#a77b56', 0); U.text(ctx, S.queue ? 'Queue: on' : 'Queue: off', QUEUE.x + QUEUE.w / 2, BAR + 29, '#5b3326', 16, 'center');
      if (I.auto) { const { x, y, down } = S.hand, k = down ? 0.85 : 1; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.fillStyle = '#fffdf4'; ctx.strokeStyle = '#3c2a22'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.beginPath(); for (const [a, b] of [[0, 0], [0, 23], [6, 18], [10, 27], [15, 25], [11, 16], [18, 16]]) ctx.lineTo(a, b); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    },
  });
  function plate(ctx, b, down, color, glow) { ctx.fillStyle = '#3c241b'; ctx.beginPath(); ctx.roundRect(b.x, BAR + 3, b.w, 42, 9); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(b.x, BAR + (down ? 2 : 0), b.w, 41, 9); ctx.fill(); if (glow) { ctx.strokeStyle = `rgba(255,255,255,${glow})`; ctx.lineWidth = 4; ctx.stroke(); } }
})();
