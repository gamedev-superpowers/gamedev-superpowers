// A clay island with steps, trees and water. The ghost asks every cell of its footprint whether it may build there, and says which one says no.
// Undo takes back the whole action: the building, the cells it held and the gold.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 404, N = 10, TW = 26, TH = 13, STEP = 14, OX = 320, OY = 96, TAU = Math.PI * 2, GOLD = 320;
  const KINDS = {
    Farm: { cost: 60, cells: [[0, 0, 'barn'], [1, 0, 'wheat'], [1, 1, 'wheat']] },
    Inn: { cost: 80, cells: [[0, 0, 'house'], [1, 0, 'tall'], [2, 0, 'garden']] },
    Mill: { cost: 100, cells: [[0, 0, 'mill'], [1, 0, 'wheat'], [0, 1, 'wheat'], [1, 1, 'garden']] },
  };
  const NAMES = Object.keys(KINDS);
  // 0 is water, 1 to 4 are steps of ground. Read it as the island seen from above, far corner first.
  const LAND = ['0333221100', '3443222110', '3432222111', '3322211111', '2222211221', '2221111221', '1221111111', '1111122110', '0111122110', '0011111100'].map((r) => [...r].map(Number));
  const WILD = { '2,5': 1, '4,2': 1, '5,6': 1, '7,2': 1, '1,7': 1, '8,6': 1, '3,8': 1, '6,8': 1, '0,2': 1 };
  const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N, land = (x, y) => (inside(x, y) ? LAND[y][x] : 0);
  const px = (x, y) => OX + (x - y) * TW, py = (x, y, z) => OY + (x + y) * TH - z;
  const turn = ([x, y, part], r) => { for (let i = 0; i < r; i++) [x, y] = [-y, x]; return [x, y, part]; };
  const footprint = (kind, x, y, rot) => KINDS[kind].cells.map((c) => { const [a, b, part] = turn(c, rot); return [a + x, b + y, part]; });

  function check(S, P, kind, x, y, rot, self = 0) {
    const level = land(x, y), out = [];
    for (const [a, b] of footprint(kind, x, y, rot)) {
      const held = inside(a, b) ? S.cells[b * N + a] : 0;
      if (!land(a, b)) out.push([a, b, 'Water']); else if (held && held !== self) out.push([a, b, 'Taken']); else if (WILD[`${a},${b}`]) out.push([a, b, 'Tree']);
      else if (level && Math.abs(land(a, b) - level) > P.slope) out.push([a, b, 'Too steep']);
    }
    return out;
  }
  const hold = (S, b, id) => { for (const [x, y] of footprint(b.kind, b.x, b.y, b.rot)) S.cells[y * N + x] = id; };
  const floorOf = (kind, x, y, rot) => Math.max(...footprint(kind, x, y, rot).map(([a, b]) => land(a, b))) * STEP;
  const puff = (S, b, color) => { for (const [x, y] of footprint(b.kind, b.x, b.y, b.rot)) for (let k = 0; k < 7; k++) { const a = U.hash(k, x, y) * TAU; S.bits.push({ x: px(x + 0.5, y + 0.5), y: py(x + 0.5, y + 0.5, land(x, y) * STEP), vx: Math.cos(a) * 60, vy: Math.sin(a) * 26 - 20, r: 4 + U.hash(k, y, x) * 5, life: 0.7, color }); } };
  function money(S, n, b) { S.gold += n; S.notes.push({ t: 0, text: n > 0 ? `+${n}` : `${n}`, x: px(b.x + 0.5, b.y + 0.5), y: py(b.x, b.y, 60), good: n > 0 }); }
  function build(S, P, kind, x, y, rot) {
    if (check(S, P, kind, x, y, rot).length || S.gold < KINDS[kind].cost) { S.shake = 1; return false; } // asked again at the click
    const b = { id: S.next++, kind, x, y, rot, t: 0 }; S.list.push(b); hold(S, b, b.id); money(S, -KINDS[kind].cost, b); puff(S, b, '#fff3d6'); S.past.push({ id: b.id, cost: KINDS[kind].cost }); return true;
  }
  function move(S, P, b, x, y, rot) {
    if (check(S, P, b.kind, x, y, rot, b.id).length) { S.shake = 1; return false; }
    if (b.x === x && b.y === y && b.rot === rot) return true;
    S.past.push({ id: b.id, from: [b.x, b.y, b.rot] }); hold(S, b, 0); Object.assign(b, { x, y, rot, t: 0 }); hold(S, b, b.id); puff(S, b, '#fff3d6'); return true;
  }
  function undo(S) {
    const a = S.past.pop(); if (!a) return; const b = S.list.find((o) => o.id === a.id); S.back = 1; puff(S, b, '#c9b6ff'); hold(S, b, 0);
    if (a.from) { [b.x, b.y, b.rot] = a.from; b.t = 0; hold(S, b, b.id); } else { S.list = S.list.filter((o) => o !== b); S.gone = { ...b, t: 0 }; money(S, a.cost, b); }
  }

  // ---- clay ----
  const quad = (c, color, ...p) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  function box(c, x0, y0, x1, y1, z0, z1, top, left, right) {
    quad(c, left, px(x0, y1), py(x0, y1, z0), px(x1, y1), py(x1, y1, z0), px(x1, y1), py(x1, y1, z1), px(x0, y1), py(x0, y1, z1));
    quad(c, right, px(x1, y0), py(x1, y0, z0), px(x1, y1), py(x1, y1, z0), px(x1, y1), py(x1, y1, z1), px(x1, y0), py(x1, y0, z1));
    quad(c, top, px(x0, y0), py(x0, y0, z1), px(x1, y0), py(x1, y0, z1), px(x1, y1), py(x1, y1, z1), px(x0, y1), py(x0, y1, z1));
  }
  function roof(c, x0, y0, x1, y1, z, tall, light, mid, dark) {
    const mx = px((x0 + x1) / 2, (y0 + y1) / 2), my = py((x0 + x1) / 2, (y0 + y1) / 2, z + tall);
    quad(c, light, px(x0, y0), py(x0, y0, z), px(x0, y1), py(x0, y1, z), mx, my); quad(c, mid, px(x0, y0), py(x0, y0, z), px(x1, y0), py(x1, y0, z), mx, my);
    quad(c, light, px(x0, y1), py(x0, y1, z), px(x1, y1), py(x1, y1, z), mx, my); quad(c, dark, px(x1, y0), py(x1, y0, z), px(x1, y1), py(x1, y1, z), mx, my);
  }
  const WALL = ['#fff2d8', '#f6dfba', '#d9b48c'];
  function part(c, kind, x, y, z, low, t) {
    if (z > low) box(c, x + 0.04, y + 0.04, x + 0.96, y + 0.96, low, z, '#b9b2b4', '#a59da3', '#847c8b'); // stones under the cells that lie lower
    if (kind === 'wheat' || kind === 'garden') {
      box(c, x + 0.06, y + 0.06, x + 0.94, y + 0.94, z, z + 3, kind === 'wheat' ? '#d9a441' : '#8fc46c', '#a9743a', '#8a5a34');
      for (let k = 0; k < 9; k++) { const a = x + 0.22 + (k % 3) * 0.28, b = y + 0.22 + Math.floor(k / 3) * 0.28, sx = px(a, b), sy = py(a, b, z + 3), s = Math.sin(t * 2 + a * 2 + b) * 1.5;
        if (kind === 'wheat') { c.strokeStyle = '#f6cf63'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + s, sy - 8); c.stroke(); } else { c.fillStyle = ['#ff8a7a', '#fff2d8', '#ffc857'][k % 3]; c.beginPath(); c.arc(sx + s * 0.4, sy - 3, 2.6, 0, TAU); c.fill(); } }
      return;
    }
    const tall = { barn: 20, house: 20, tall: 32, mill: 34 }[kind], i = kind === 'mill' ? 0.2 : 0.1, red = kind === 'barn', w = red ? ['#e8705f', '#dd6252', '#b34a48'] : WALL;
    box(c, x + i, y + i, x + 1 - i, y + 1 - i, z, z + tall, ...w);
    const dx = (a, h) => [px(x + a, y + 1 - i), py(x + a, y + 1 - i, z + h)];
    quad(c, red ? '#fff2d8' : '#8a5a3c', ...dx(0.36, 0), ...dx(0.64, 0), ...dx(0.64, 13), ...dx(0.36, 13));
    const wx = (b, h) => [px(x + 1 - i, y + b), py(x + 1 - i, y + b, z + h)];
    for (const h of kind === 'tall' ? [8, 20] : [8]) quad(c, '#ffd675', ...wx(0.38, h), ...wx(0.64, h), ...wx(0.64, h + 8), ...wx(0.38, h + 8));
    if (kind === 'barn') roof(c, x + 0.02, y + 0.02, x + 0.98, y + 0.98, z + tall, 17, '#7d5a78', '#6b4b69', '#553a58'); else if (kind === 'mill') roof(c, x + 0.1, y + 0.1, x + 0.9, y + 0.9, z + tall, 16, '#4fa3a0', '#468f8f', '#357176'); else roof(c, x + 0.02, y + 0.02, x + 0.98, y + 0.98, z + tall, 18, '#f08a5d', '#e07a50', '#bf5d45');
    if (kind === 'mill') { const sx = px(x + 0.55, y + 0.85), sy = py(x + 0.55, y + 0.85, z + tall - 1); c.lineCap = 'round'; for (let k = 0; k < 4; k++) { const a = t * 1.2 + k * TAU / 4, ex = sx + Math.cos(a) * 23, ey = sy + Math.sin(a) * 23; c.strokeStyle = '#7a4f38'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.stroke(); c.strokeStyle = '#fffaf0'; c.lineWidth = 6; c.beginPath(); c.moveTo(U.lerp(sx, ex, 0.4), U.lerp(sy, ey, 0.4)); c.lineTo(ex, ey); c.stroke(); } U.circle(c, sx, sy, 3.5, '#7a4f38'); }
  }
  function house(c, b, z, t, squash = 1, ground = true) {
    for (const [x, y, kind] of footprint(b.kind, b.x, b.y, b.rot).sort((p, q) => p[0] + p[1] - q[0] - q[1])) { c.save(); const my = py(x + 1, y + 1, z); c.translate(0, my); c.scale(1, squash); c.translate(0, -my); part(c, kind, x, y, z, ground ? land(x, y) * STEP : z, t); c.restore(); }
  }
  const TOPS = ['', '#f2d79b', '#a8d27a', '#8cc272', '#78b06f'], LEFT = ['', '#d9ae73', '#b98a5d', '#ad7d58', '#a07254'], RIGHT = ['', '#b98a5d', '#946a50', '#8a604b', '#7e5749'];
  function tile(c, x, y) {
    const h = land(x, y); if (!h) return; const z = h * STEP;
    box(c, x, y, x + 1, y + 1, -10, z, TOPS[h], LEFT[h], RIGHT[h]);
    if ((x + y) % 2) quad(c, '#ffffff1c', px(x, y), py(x, y, z), px(x + 1, y), py(x + 1, y, z), px(x + 1, y + 1), py(x + 1, y + 1, z), px(x, y + 1), py(x, y + 1, z));
    if (land(x - 1, y) > h) quad(c, '#2b365033', px(x, y), py(x, y, z), px(x + 0.3, y), py(x + 0.3, y, z), px(x + 0.3, y + 1), py(x + 0.3, y + 1, z), px(x, y + 1), py(x, y + 1, z));
    if (WILD[`${x},${y}`]) { const sx = px(x + 0.5, y + 0.5), sy = py(x + 0.5, y + 0.5, z); c.fillStyle = '#2b365044'; c.beginPath(); c.ellipse(sx + 3, sy, 13, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#8a5a3c'; c.fillRect(sx - 2.5, sy - 12, 5, 12); for (const [r, dy, col] of [[13, -17, '#3f8f6b'], [10, -27, '#54a577'], [6.5, -36, '#70bd86']]) U.circle(c, sx, sy + dy, r, col); }
  }
  const diamond = (c, x, y, z, k = 0.06) => { c.beginPath(); c.moveTo(px(x + k, y + k), py(x + k, y + k, z)); c.lineTo(px(x + 1 - k, y + k), py(x + 1 - k, y + k, z)); c.lineTo(px(x + 1 - k, y + 1 - k), py(x + 1 - k, y + 1 - k, z)); c.lineTo(px(x + k, y + 1 - k), py(x + k, y + 1 - k, z)); c.closePath(); };
  function pick(mx, my) { // the cell whose drawn top is under the pointer, nearest first
    for (let s = 2 * N - 2; s >= 0; s--) for (let x = Math.max(0, s - N + 1); x <= Math.min(N - 1, s); x++) { const y = s - x, dx = mx - px(x + 0.5, y + 0.5), dy = my - py(x + 0.5, y + 0.5, land(x, y) * STEP); if (Math.abs(dx) / TW + Math.abs(dy) / TH <= 1) return [x, y]; }
    const a = (mx - OX) / TW, b = (my - OY) / TH; return [U.clamp(Math.floor((a + b) / 2), 0, N - 1), U.clamp(Math.floor((b - a) / 2), 0, N - 1)];
  }
  let sea, veil;
  function paintSea() {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = x.createRadialGradient(320, 230, 60, 320, 230, 420); g.addColorStop(0, '#7fd3cd'); g.addColorStop(0.6, '#4fb0bd'); g.addColorStop(1, '#2f7f9e'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    return c;
  }
  const BUTTONS = [{ id: 'Turn', x: 18, w: 120, color: '#f08a5d' }, { id: 'Undo', x: 502, w: 120, color: '#7d68b8' }], BY = 346;

  // What the demo does by itself: aim at a spot that fails, turn or move until it fits, build. After four, take two back.
  function plan(S, P) {
    const kind = NAMES[(NAMES.indexOf(P.kind) + S.round) % 3], r = U.rng(S.round * 31 + 5), good = [], bad = []; S.round++;
    if (S.past.length > 3 || S.gold < KINDS[kind].cost) return [{ wait: 0.5, undo: 1 }, { wait: 0.8, undo: 1 }, { wait: 0.8 }];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) for (let k = 0; k < 4; k++) { const e = check(S, P, kind, x, y, k); (e.length ? e.length < 3 && land(x, y) ? bad : [] : good).push([x, y, k]); }
    if (!good.length) return [{ wait: 0.5, undo: 1 }, { wait: 0.6, undo: 1 }];
    const g = good[Math.floor(r() * good.length)], near = bad.filter((b) => b[0] === g[0] && b[1] === g[1]), b = near[0] || bad.sort((p, q) => Math.hypot(p[0] - g[0], p[1] - g[1]) - Math.hypot(q[0] - g[0], q[1] - g[1]))[0] || g;
    const steps = [{ kind, to: b, wait: S.round > 1 ? 1.5 : 0.9 }]; if (near[0]) for (let k = b[2]; k % 4 !== g[2];) { k++; steps.push({ kind, to: [g[0], g[1], k % 4], wait: 0.45 }); } else steps.push({ kind, to: g, wait: 0.8 });
    return [...steps, { kind, to: g, wait: 0.35, build: 1 }, { wait: 0.35 }];
  }

  define('building-placement', {
    h: H,
    hint: 'Drag the ghost over the island and let go to build. The red cell shows where it fails and the label says why. Turn it, drag a finished building to move it, and undo to get the gold back.',
    play: { controls: 'drag, let go to build, R turns, Z undoes', tap: 'steer' },
    params: [
      { k: 'why', label: 'Show which cell fails', type: 'bool', v: true },
      { k: 'kind', label: 'Building', type: 'select', options: NAMES, v: 'Farm' },
      { k: 'slope', label: 'Steps allowed', min: 0, max: 2, step: 1, v: 0, unit: '' },
    ],
    init: (P) => ({ t: 0, cells: new Int16Array(N * N), list: [], past: [], gold: GOLD, next: 1, notes: [], bits: [], shake: 0, back: 0, gone: null, g: { kind: P.kind, x: 4, y: 4, rot: 0, sx: 4, sy: 4, sr: 0, on: true }, lift: null, was: false, aim: false, round: 0, todo: [], beat: 0 }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, g = S.g; S.shake = Math.max(0, S.shake - dt * 2.5); S.back = Math.max(0, S.back - dt * 2);
      for (const b of S.list) b.t += dt; if (S.gone && (S.gone.t += dt * 3.5) > 1) S.gone = null;
      for (const n of S.notes) n.t += dt; S.notes = S.notes.filter((n) => n.t < 1.3);
      for (const b of S.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; } S.bits = S.bits.filter((b) => b.life > 0);
      if (I.auto) {
        S.beat -= dt; if (S.beat <= 0) { if (!S.todo.length) S.todo = plan(S, P); const s = S.todo.shift(); S.beat = s.wait; if (s.undo) undo(S); g.on = !!s.to; if (s.to) { g.kind = s.kind;[g.x, g.y, g.rot] = s.to; } if (s.build) { build(S, P, g.kind, g.x, g.y, g.rot); g.on = false; } }
      } else {
        const over = BUTTONS.find((b) => m.x > b.x - 6 && m.x < b.x + b.w + 6 && m.y > BY - 6);
        if (!S.lift) g.kind = P.kind;
        if ((m.clicked && over?.id === 'Turn') || I.pressed.has('KeyR')) g.rot = (g.rot + 1) % 4;
        if (((m.clicked && over?.id === 'Undo') || I.pressed.has('KeyZ')) && !S.lift) undo(S);
        if (m.inside && !over) { const [x, y] = pick(m.x, m.y); g.x = x; g.y = y; }
        if (m.clicked && !over) { S.aim = true; const b = S.list.find((o) => o.id === S.cells[g.y * N + g.x]); if (b) { S.lift = b; g.kind = b.kind; g.rot = b.rot; g.dx = b.x - g.x; g.dy = b.y - g.y; } }
        if (S.lift) { g.x = U.clamp(g.x + g.dx, 0, N - 1); g.y = U.clamp(g.y + g.dy, 0, N - 1); }
        if (S.rest !== g.x * N + g.y || I.pressed.size || m.clicked) S.rest = -1; g.on = S.rest < 0; // what was just built is not covered by the next ghost
        if (S.was && !m.down && S.aim) { if (S.lift) { move(S, P, S.lift, g.x, g.y, g.rot); S.lift = null; } else build(S, P, g.kind, g.x, g.y, g.rot); S.aim = false; S.rest = g.x * N + g.y; }
      }
      S.was = m.down; const k = Math.min(1, dt * 16); g.sx += (g.x - g.sx) * k; g.sy += (g.y - g.sy) * k;
      g.sr *= Math.max(0, 1 - dt * 9); if (g.last !== g.rot) { g.last = g.rot; g.sr = 1; }
    },
    draw(ctx, S, P, W, H, I) {
      sea ||= paintSea(); ctx.drawImage(sea, 0, 0); const g = S.g;
      ctx.strokeStyle = '#ffffff44'; ctx.lineWidth = 2; for (let k = 0; k < 12; k++) { const x = (U.hash(k, 1) * 700 + S.t * 8) % 700 - 30, y = 30 + U.hash(k, 2) * 360; ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.quadraticCurveTo(x - 6, y - 7, x, y); ctx.quadraticCurveTo(x + 6, y - 7, x + 12, y); ctx.stroke(); }
      for (const [grow, col] of [[1 + Math.sin(S.t * 1.5) * 0.15, '#ffffff33'], [0.5, '#ffffff55']]) { ctx.fillStyle = col; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (land(x, y) && (!land(x + 1, y) || !land(x, y + 1) || !land(x - 1, y) || !land(x, y - 1))) { diamond(ctx, x, y, -10, -0.3 * grow); ctx.fill(); } }
      for (let s = 0; s <= 2 * N - 2; s++) for (let x = Math.max(0, s - N + 1); x <= Math.min(N - 1, s); x++) {
        const y = s - x, id = S.cells[y * N + x]; tile(ctx, x, y); if (!id) continue;
        const b = S.list.find((o) => o.id === id); if (!b || b === S.lift) continue;
        const cell = footprint(b.kind, b.x, b.y, b.rot).find((c) => c[0] === x && c[1] === y), z = floorOf(b.kind, b.x, b.y, b.rot), q = b.t < 0.5 ? 1 - Math.cos(b.t * 22) * 0.3 * Math.exp(-b.t * 8) : 1, my = py(x + 1, y + 1, land(x, y) * STEP);
        ctx.save(); ctx.translate(0, my); ctx.scale(1, q); ctx.translate(0, -my); part(ctx, cell[2], x, y, z, land(x, y) * STEP, S.t); ctx.restore();
      }
      if (S.gone) { ctx.globalAlpha = 1 - S.gone.t; house(ctx, S.gone, floorOf(S.gone.kind, S.gone.x, S.gone.y, S.gone.rot), S.t, Math.max(0.02, 1 - S.gone.t)); ctx.globalAlpha = 1; }
      for (const b of S.bits) { ctx.globalAlpha = b.life; U.circle(ctx, b.x, b.y, b.r * (1.6 - b.life), b.color); } ctx.globalAlpha = 1;

      for (const n of S.notes) { ctx.globalAlpha = Math.min(1, 2.6 - n.t * 2); U.text(ctx, n.text, n.x + 1.5, n.y - n.t * 34 + 1.5, '#2b3650', 22, 'center'); U.text(ctx, n.text, n.x, n.y - n.t * 34, n.good ? '#ffe27a' : '#fff', 22, 'center'); } ctx.globalAlpha = 1;
      if (g.on) {
        const cost = S.lift ? 0 : KINDS[g.kind].cost, errors = check(S, P, g.kind, g.x, g.y, g.rot, S.lift?.id || 0), poor = S.gold < cost, bad = errors.length > 0 || poor, cells = footprint(g.kind, g.x, g.y, g.rot);
        if (P.why) for (const [x, y] of cells) {
          const e = errors.find((c) => c[0] === x && c[1] === y), z = Math.max(land(x, y) * STEP, e?.[2] === 'Water' ? -10 : 0), mx = px(x + 0.5, y + 0.5), my = py(x + 0.5, y + 0.5, z);
          ctx.fillStyle = e ? '#e8433fdd' : '#fffbe0bb'; diamond(ctx, x, y, z); ctx.fill(); ctx.strokeStyle = e ? '#7d1526' : '#2f8f6b'; ctx.lineWidth = 2.5; ctx.stroke();
          if (e) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(mx - 9, my - 4.5); ctx.lineTo(mx + 9, my + 4.5); ctx.moveTo(mx + 9, my - 4.5); ctx.lineTo(mx - 9, my + 4.5); ctx.stroke(); }
        }
        veil ||= document.createElement('canvas'); if (!veil.width || veil.width !== 560) { veil.width = 560; veil.height = 560; }
        const v = veil.getContext('2d'), z = Math.max(STEP, floorOf(g.kind, g.x, g.y, g.rot)) + 12 + Math.sin(S.t * 4) * 2, cx = px(g.x + 0.5, g.y + 0.5), cy = py(g.x + 0.5, g.y + 0.5, z);
        v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = 'source-over'; v.clearRect(0, 0, 560, 560); v.setTransform(2, 0, 0, 2, 280 - cx * 2, 300 - cy * 2); house(v, g, z, S.t, 1 + g.sr * 0.18, false);
        v.setTransform(1, 0, 0, 1, 0, 0); v.globalCompositeOperation = 'source-atop'; v.fillStyle = bad ? '#e8433f88' : '#eafff044'; v.fillRect(0, 0, 560, 560);
        const shake = Math.sin(S.shake * 30) * 6 * S.shake, lag = (g.sx - g.x), lag2 = (g.sy - g.y);
        ctx.globalAlpha = bad ? 0.8 : 0.88; ctx.drawImage(veil, cx - 140 + (lag - lag2) * TW + shake, cy - 150 + (lag + lag2) * TH, 280, 280); ctx.globalAlpha = 1;
        // one label for every reason, on a stick in the first cell that gives it
        if (P.why) { const said = new Set(); for (const [x, y, why] of errors) { if (said.has(why)) continue; const lx = px(x + 0.5, y + 0.5), ly = py(x + 0.5, y + 0.5, Math.max(0, land(x, y) * STEP)); flag(ctx, lx, ly, why, said.size); said.add(why); }
          if (poor && !errors.length) flag(ctx, cx, cy, `Needs ${cost} gold`, 0); }
      }
      // gold, and the two buttons
      ctx.fillStyle = '#2b3650cc'; ctx.beginPath(); ctx.roundRect(18, 16, 104, 38, 19); ctx.fill(); U.circle(ctx, 38, 35, 12, '#d99a2b'); U.circle(ctx, 38, 33, 11, '#ffcf52'); U.circle(ctx, 38, 33, 6.5, '#f0b53a'); U.text(ctx, `${S.gold}`, 60, 42, '#fff6dd', 19);
      for (const b of BUTTONS) {
        const on = b.id === 'Turn' || S.past.length, push = b.id === 'Turn' ? g.sr > 0.3 && g.on : S.back > 0.3; ctx.globalAlpha = on ? 1 : 0.5;
        ctx.fillStyle = '#22304a88'; ctx.beginPath(); ctx.roundRect(b.x, BY + 5, b.w, 42, 14); ctx.fill(); ctx.fillStyle = b.color; ctx.beginPath(); ctx.roundRect(b.x, BY + (push ? 3 : 0), b.w, 42, 14); ctx.fill(); ctx.fillStyle = '#ffffff33'; ctx.beginPath(); ctx.roundRect(b.x + 5, BY + 4 + (push ? 3 : 0), b.w - 10, 12, 8); ctx.fill();
        U.text(ctx, b.id, b.x + b.w / 2, BY + 28 + (push ? 3 : 0), '#fff', 18, 'center'); ctx.globalAlpha = 1;
      }
    },
  });
  let tops = []; // of the labels already drawn in this frame, so that the next one goes above them
  function flag(ctx, x, y, label, n) {
    if (!n) tops = []; let top = y - 88; if (tops.some((o) => Math.abs(o - top) < 34)) top = Math.min(...tops) - 36; top = Math.max(8, top); tops.push(top);
    ctx.font = U.font(16, 700); const w = ctx.measureText(label).width + 26, lx = U.clamp(x - w / 2, 8, W - w - 8);
    ctx.strokeStyle = '#7d1526'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, top + 24); ctx.stroke(); ctx.fillStyle = '#7d1526'; ctx.beginPath(); ctx.roundRect(lx, top + 3, w, 28, 9); ctx.fill(); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(lx, top, w, 28, 9); ctx.fill();
    U.text(ctx, label, lx + w / 2, top + 20, '#a8202f', 15, 'center');
  }
})();
