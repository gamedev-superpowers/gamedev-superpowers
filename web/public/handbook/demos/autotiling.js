// An island painted with a brush. Every cell adds up its neighbors, and the sum picks one stamp from the sheet below.
// The same map with 47 stamps, with 16 and with one shows what each set can and cannot draw.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, CELL = 40, COLS = 16, ROWS = 8, MAP = CELL * ROWS, H = MAP + 72, TAU = Math.PI * 2, SHARP = 2;
  const KINDS = ['47 tiles', '16 tiles', '1 tile'];
  const N = 1, NE = 2, E = 4, SE = 8, S_ = 16, SW = 32, WE = 64, NW = 128;
  const AROUND = [[0, -1, N], [1, -1, NE], [1, 0, E], [1, 1, SE], [0, 1, S_], [-1, 1, SW], [-1, 0, WE], [-1, -1, NW]];

  // A corner counts only when both sides beside it are filled.
  const reduce = (m) => {
    if (!(m & N && m & E)) m &= ~NE; if (!(m & E && m & S_)) m &= ~SE;
    if (!(m & S_ && m & WE)) m &= ~SW; if (!(m & WE && m & N)) m &= ~NW; return m;
  };
  const SETS = { '47 tiles': [...new Set(Array.from({ length: 256 }, (_, m) => reduce(m)))].sort((a, b) => a - b), '16 tiles': Array.from({ length: 16 }, (_, k) => (k & 1 ? N : 0) | (k & 2 ? E : 0) | (k & 4 ? S_ : 0) | (k & 8 ? WE : 0)), '1 tile': [0] };
  const PLACE = Object.fromEntries(KINDS.map((k) => [k, new Map(SETS[k].map((m, i) => [m, i]))]));

  // Off the map, the nearest cell on it answers, so the border of the map draws no shore.
  const land = (g, x, y) => g[clamp(y, 0, ROWS - 1) * COLS + clamp(x, 0, COLS - 1)];
  const maskOf = (g, x, y, kind) => { if (kind === '1 tile') return 0; let m = 0; for (const [dx, dy, bit] of AROUND) if (land(g, x + dx, y + dy)) m |= bit; return kind === '16 tiles' ? m & (N | E | S_ | WE) : reduce(m); };

  // ---------------------------------------------------------------- the stamps
  // The ground of a tile, `d` pixels in from the shore. Each quarter looks at its two sides and the corner between them.
  function ground(c, mask, d, r, kind) {
    const h = CELL / 2;
    for (const [turn, a, corner, b] of [[0, N, NE, E], [1, E, SE, S_], [2, S_, SW, WE], [3, WE, NW, N]]) {
      const up = mask & a, side = mask & b, full = kind !== '47 tiles' || mask & corner;
      c.save(); c.translate(h, h); c.rotate(turn * TAU / 4); c.beginPath(); c.moveTo(-0.4, 0.4);
      const top = up ? -h : -h + d, right = side ? h : h - d; c.lineTo(-0.4, top);
      if (!up && !side) { c.lineTo(right - r, top); c.arcTo(right, top, right, top + r, r); } else if (up && side && !full) { c.lineTo(h - d, -h); c.arc(h, -h, d, Math.PI, Math.PI / 2, true); } else c.lineTo(right, top);
      c.lineTo(right, 0.4); c.closePath(); c.fill(); c.restore();
    }
  }
  function stamps(kind) {
    const list = SETS[kind], sheet = document.createElement('canvas'); sheet.width = list.length * CELL * SHARP; sheet.height = CELL * SHARP;
    const c = sheet.getContext('2d');
    list.forEach((mask, i) => {
      const tile = document.createElement('canvas'); tile.width = tile.height = CELL * SHARP; const t = tile.getContext('2d'); t.scale(SHARP, SHARP);
      if (kind === '1 tile') { t.fillStyle = '#f5dd9c'; t.fillRect(0, 0, CELL, CELL); t.fillStyle = '#7cc46a'; t.fillRect(4, 4, CELL - 8, CELL - 8); } else {
        const skin = (d, r, color) => { t.fillStyle = color; ground(t, mask, d, r, kind); };
        skin(1, 15, '#e9fff4'); skin(3, 14, '#c99a5b'); t.save(); t.translate(0, -2); t.restore(); skin(4.5, 13, '#f7dfa0'); skin(9.5, 10, '#4f9a55'); skin(11, 9, '#7cc46a');
      }
      c.drawImage(tile, i * CELL * SHARP, 0);
    });
    return sheet;
  }
  const sheets = {};
  const sheetOf = (kind) => (sheets[kind] ||= stamps(kind));
  let sea = null, shallow = null;
  function paintSea() {
    sea = document.createElement('canvas'); sea.width = W; sea.height = H; const c = sea.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, MAP); g.addColorStop(0, '#2b9fb8'); g.addColorStop(1, '#1f7fa6'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#4a2c3d'; c.fillRect(0, MAP, W, H - MAP); c.fillStyle = '#6a4054'; c.fillRect(0, MAP, W, 3);
    shallow = document.createElement('canvas'); shallow.width = shallow.height = 128; const s = shallow.getContext('2d'), q = s.createRadialGradient(64, 64, 18, 64, 64, 64); q.addColorStop(0, 'rgba(120,235,220,0.75)'); q.addColorStop(0.6, 'rgba(100,225,215,0.32)'); q.addColorStop(1, 'rgba(90,220,215,0)'); s.fillStyle = q; s.fillRect(0, 0, 128, 128);
  }
  // The same cell rolls the same extra after every repaint. Most of them stay plain.
  function dress(c, x, y, px, py, t) {
    const roll = U.hash(x, y, 7), cx = px + CELL / 2 + (U.hash(x, y, 8) - 0.5) * 8, cy = py + CELL / 2;
    if (roll < 0.16) { c.fillStyle = 'rgba(20,60,40,0.30)'; c.beginPath(); c.ellipse(cx + 5, cy + 12, 12, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#7a4d35'; c.fillRect(cx - 2, cy, 4, 12); const s = Math.sin(t * 1.6 + x) * 1; U.circle(c, cx + s * 0.4, cy - 3, 12, '#2f7d4c'); U.circle(c, cx - 2 + s, cy - 8, 9, '#45a05c'); U.circle(c, cx - 4 + s, cy - 11, 4, '#74c476'); }
    else if (roll < 0.28) for (let k = 0; k < 3; k++) { const fx = cx - 9 + k * 9, fy = cy - 5 + U.hash(x, k, y) * 12; U.circle(c, fx, fy, 2.8, k % 2 ? '#ffe27a' : '#ff9fb4'); U.circle(c, fx, fy, 1.1, '#fff'); }
    else if (roll < 0.6) { c.strokeStyle = '#5aa955'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); for (const k of [-4, 0, 4]) { c.moveTo(cx + k, cy + 4); c.lineTo(cx + k * 1.6, cy - 2); } c.stroke(); c.lineWidth = 1; }
  }

  // The brush of the demo itself: an island grows, a bay and a lake are cut, then they close again.
  const STROKES = [
    { land: 1, at: [[3, 2], [11, 2], [11, 5], [4, 5], [4, 3], [10, 3], [10, 4], [5, 4]] }, { land: 0, at: [[6, 3], [8, 3], [8, 4]] }, { land: 1, at: [[12, 4], [13, 4], [13, 6], [11, 6]] },
    { land: 0, at: [[4, 5], [4, 4]] }, { land: 1, at: [[2, 2], [2, 6], [6, 6]] }, { land: 0, at: [[11, 2], [11, 3], [10, 3]] }, { land: 1, at: [[6, 3], [8, 3], [8, 4], [4, 4], [4, 5]] }, { land: 0, at: [[13, 4], [13, 6], [11, 6], [12, 4], [2, 6], [5, 6], [2, 6], [2, 2], [11, 5]] }, { land: 1, at: [[11, 2], [11, 5]] },
  ];

  function put(S, x, y, value, P) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS || S.grid[y * COLS + x] === value) return;
    S.grid[y * COLS + x] = value;
    // The cell and its eight neighbors choose again. Nobody else has to.
    for (let yy = Math.max(0, y - 1); yy <= Math.min(ROWS - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(COLS - 1, x + 1); xx++) { const i = yy * COLS + xx, m = maskOf(S.grid, xx, yy, P.set); if (m !== S.mask[i] || i === y * COLS + x) { S.mask[i] = m; S.pop[i] = 1; if (S.grid[i]) S.glow[PLACE[P.set].get(m)] = 1; } }
  }
  function retile(S, P) { S.set = P.set; S.glow.fill(0); for (let i = 0; i < S.grid.length; i++) { S.mask[i] = maskOf(S.grid, i % COLS, Math.floor(i / COLS), P.set); S.pop[i] = 1; } }
  function line(S, x0, y0, x1, y1, value, P) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)); for (let k = 0; k <= n; k++) put(S, Math.floor(x0 + (x1 - x0) * k / n), Math.floor(y0 + (y1 - y0) * k / n), value, P); }

  define('autotiling', {
    h: H,
    hint: 'Drag on the sea to add land, and on land to dig. Each cell adds up its neighbors and picks a stamp from the sheet. Look at the inside corners with 16 tiles.',
    tip: 'Drag to paint land or dig water',
    params: [
      { k: 'set', label: 'Stamps', type: 'select', options: KINDS, v: '47 tiles' },
      { k: 'sums', label: 'Show the sums', type: 'bool', v: false },
    ],
    init(P) {
      const S = { t: 0, grid: new Uint8Array(COLS * ROWS), mask: new Uint8Array(COLS * ROWS), pop: new Float32Array(COLS * ROWS), glow: new Float32Array(47), stroke: 0, leg: 0, pen: [3.5, 2.5], rest: 0, brush: 1, last: null, cell: [3, 2] };
      for (const [x, y] of [[4, 2], [5, 2], [6, 2], [3, 3], [4, 3], [5, 3], [4, 4], [13, 1], [14, 1], [14, 2]]) S.grid[y * COLS + x] = 1;
      retile(S, P); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; if (S.set !== P.set) retile(S, P);
      for (let i = 0; i < S.pop.length; i++) S.pop[i] = Math.max(0, S.pop[i] - dt * 4); for (let i = 0; i < S.glow.length; i++) S.glow[i] = Math.max(0, S.glow[i] - dt * 1.3);
      if (I.auto) {
        S.last = null; if ((S.rest -= dt) > 0) return;
        const s = STROKES[S.stroke], [x, y] = s.at[S.leg].map((v) => v + 0.5), dx = x - S.pen[0], dy = y - S.pen[1], far = Math.hypot(dx, dy), step = dt * (S.leg ? 8.5 : 14); S.brush = s.land; S.down = S.leg > 0;
        const from = [...S.pen]; if (far <= step) { S.pen = [x, y]; if (S.leg) line(S, ...from, x, y, s.land, P); else put(S, Math.floor(x), Math.floor(y), s.land, P); if (++S.leg >= s.at.length) { S.leg = 0; S.stroke = (S.stroke + 1) % STROKES.length; S.rest = 0.55; S.down = false; } } else { S.pen[0] += dx / far * step; S.pen[1] += dy / far * step; if (S.leg) line(S, ...from, ...S.pen, s.land, P); }
      } else {
        const x = clamp(I.mouse.x / CELL, 0, COLS - 0.01), y = I.mouse.y / CELL, on = y >= 0 && y < ROWS; S.down = I.mouse.down;
        if (on || S.last) S.pen = [x, clamp(y, 0, ROWS - 0.01)];
        if ((I.mouse.clicked || (I.mouse.down && !S.last)) && on) { S.brush = land(S.grid, Math.floor(x), Math.floor(y)) ? 0 : 1; S.last = [...S.pen]; put(S, Math.floor(x), Math.floor(y), S.brush, P); }
        if (I.mouse.down && S.last) { line(S, ...S.last, ...S.pen, S.brush, P); S.last = [...S.pen]; } else if (!I.mouse.down) S.last = null;
      }
      S.cell = S.pen.map(Math.floor);
    },
    draw(c, S, P) {
      if (!sea) paintSea(); c.drawImage(sea, 0, 0, W, H); const sheet = sheetOf(P.set), list = SETS[P.set];
      c.save(); c.beginPath(); c.rect(0, 0, W, MAP); c.clip();
      const soft = P.set !== '1 tile'; if (soft) for (let i = 0; i < S.grid.length; i++) if (S.grid[i] && S.mask[i] !== 255) c.drawImage(shallow, (i % COLS) * CELL + 20 - 44, Math.floor(i / COLS) * CELL + 20 - 44, 88, 88);
      c.strokeStyle = 'rgba(220,255,255,0.28)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath();
      for (let k = 0; k < 26; k++) { const x = U.hash(k, 3) * W + Math.sin(S.t * 0.7 + k) * 5, y = U.hash(k, 4) * MAP + Math.sin(S.t + k * 2) * 2; c.moveTo(x - 8, y); c.quadraticCurveTo(x - 4, y - 4, x, y); c.quadraticCurveTo(x + 4, y + 4, x + 8, y); } c.stroke(); c.lineWidth = 1;
      const stamp = (i, size) => { const k = PLACE[P.set].get(S.mask[i]) ?? 0, x = (i % COLS) * CELL + CELL / 2, y = Math.floor(i / COLS) * CELL + CELL / 2, s = size / 2; c.drawImage(sheet, k * CELL * SHARP, 0, CELL * SHARP, CELL * SHARP, x - s, y - s, size, size); };
      for (let i = 0; i < S.grid.length; i++) if (S.grid[i]) stamp(i, CELL + 0.6); // a hair of overlap, or a scaled canvas shows seams
      for (let i = 0; i < S.grid.length; i++) if (S.grid[i] && S.pop[i] > 0) { stamp(i, CELL * (1 + Math.sin(S.pop[i] * Math.PI) * 0.13)); }
      for (let i = 0; i < S.grid.length; i++) if (S.grid[i]) {
        const x = i % COLS, y = Math.floor(i / COLS), px = x * CELL, py = y * CELL;
        if (P.sums) U.text(c, String(S.mask[i]), px + 20, py + 25, '#173d2a', 14, 'center'); else if (!soft || [N, E, S_, WE].filter((bit) => S.mask[i] & bit).length > 2) dress(c, x, y, px, py, S.t);
        if (S.pop[i] > 0) { c.fillStyle = `rgba(255,255,255,${S.pop[i] * 0.3})`; c.fillRect(px + 2, py + 2, CELL - 4, CELL - 4); }
      }
      // the brush and the eight cells that are asked
      const [x, y] = S.cell, bx = x * CELL, by = y * CELL; c.strokeStyle = 'rgba(255,255,255,0.55)'; c.setLineDash([4, 5]); c.lineWidth = 1.5; c.beginPath(); c.roundRect(bx - CELL, by - CELL, CELL * 3, CELL * 3, 6); c.stroke(); c.setLineDash([]);
      c.strokeStyle = S.brush ? '#fff4b8' : '#b8f6ff'; c.lineWidth = 3; c.beginPath(); c.roundRect(bx + 1.5, by + 1.5, CELL - 3, CELL - 3, 6); c.stroke(); c.lineWidth = 1;
      const tx = S.pen[0] * CELL, ty = S.pen[1] * CELL - (S.down ? 0 : 7); c.save(); c.translate(tx, ty); c.rotate(0.6); c.fillStyle = 'rgba(0,20,40,0.25)'; c.fillRect(3, -44, 8, 42); c.fillStyle = '#e8793c'; c.beginPath(); c.roundRect(-4, -58, 8, 38, 4); c.fill(); c.fillStyle = '#dfe6ea'; c.fillRect(-6, -23, 12, 8); c.fillStyle = S.brush ? '#7cc46a' : '#35b3cc'; c.beginPath(); c.moveTo(-6, -15); c.quadraticCurveTo(-8, -5, 0, 1); c.quadraticCurveTo(8, -5, 6, -15); c.fill(); c.restore(); c.restore();
      // the sheet of stamps, with the ones that were just picked lit
      const size = P.set === '47 tiles' ? 24 : P.set === '16 tiles' ? 35 : 48, per = P.set === '47 tiles' ? 24 : 16, gap = P.set === '47 tiles' ? 2 : 4, rows = Math.ceil(list.length / per), left = (W - Math.min(per, list.length) * (size + gap) + gap) / 2, top = MAP + 3 + (69 - rows * (size + gap) + gap) / 2;
      const here = S.grid[y * COLS + x] ? PLACE[P.set].get(S.mask[y * COLS + x]) : -1;
      for (let pass = 0; pass < 2; pass++) list.forEach((_, k) => {
        const hot = Math.max(S.glow[k], k === here ? 1 : 0); if (hot > 0 !== !!pass) return; const grow = hot * (size < 30 ? 6 : 4), px = left + (k % per) * (size + gap) - grow / 2, py = top + Math.floor(k / per) * (size + gap) - grow / 2, s = size + grow;
        c.fillStyle = '#2791b0'; c.beginPath(); c.roundRect(px, py, s, s, 3); c.fill(); c.drawImage(sheet, k * CELL * SHARP, 0, CELL * SHARP, CELL * SHARP, px, py, s, s);
        if (hot) { c.globalAlpha = hot; c.strokeStyle = '#fff4b8'; c.lineWidth = 2.5; c.strokeRect(px, py, s, s); c.globalAlpha = 1; c.lineWidth = 1; }
      });
    },
  });
})();
