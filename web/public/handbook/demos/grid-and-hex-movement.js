// Two wooden board games under one pointer: the same walk on squares and on hexagons. Each tile shows how many steps
// away it is, from a real flood of the board, so the shape of a move comes from the rule and not from a circle.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 384, TAU = Math.PI * 2, UNIT = 32, TOP = 58, LIFT = 6;
  const RULES = ['4 ways', '8 ways', '8, no corners'];
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

  // ---------------------------------------------------------------- the boards
  const ROW = UNIT * Math.sqrt(3) / 2;
  const square = { hex: false, x0: 16, name: 'Squares', cells: [], at: new Map() };
  const hex = { hex: true, x0: 336, name: 'Hexes', cells: [], at: new Map() };
  for (let r = 0; r < 9; r++) for (let q = 0; q < 9; q++) square.cells.push({ q, r, x: square.x0 + (q + 0.5) * UNIT, y: TOP + (r + 0.5) * UNIT });
  // Axial coordinates: q slides half a tile back for every second row, so the board stays a rectangle.
  for (let r = 0; r < 10; r++) for (let k = 0; k < 9 - (r & 1); k++) hex.cells.push({ q: k - (r >> 1), r, x: hex.x0 + (k + 0.5 + (r & 1) / 2) * UNIT, y: TOP + 20 + r * ROW });
  for (const b of [square, hex]) b.cells.forEach((c, i) => { c.i = i; c.key = c.q + ',' + c.r; b.at.set(c.key, c); });
  const nearest = (b, x, y) => b.cells.reduce((a, c) => (Math.hypot(c.x - x, c.y - y) < Math.hypot(a.x - x, a.y - y) ? c : a));
  // Rocks lie at the same places of both boards, in tiles from the left and the top.
  const ROCKS = [[5.5, 2.5], [5.5, 3.5], [6.5, 4.5], [3.5, 6.5], [2.5, 5.5], [1.5, 1.5]];
  for (const b of [square, hex]) { b.rocks = new Set(ROCKS.map(([x, y]) => nearest(b, b.x0 + x * UNIT, TOP + y * UNIT).i)); }
  const HEX = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]], FOUR = [[1, 0], [0, 1], [-1, 0], [0, -1]], EIGHT = [...FOUR, [1, 1], [-1, 1], [-1, -1], [1, -1]];

  function flood(b, start, P) {
    const wall = (c) => !c || (P.walls && b.rocks.has(c.i)), cost = new Int16Array(b.cells.length).fill(-1), from = new Int16Array(b.cells.length).fill(-1), open = [start];
    cost[start.i] = 0;
    const ways = b.hex ? HEX : P.rule === '4 ways' ? FOUR : EIGHT;
    for (let k = 0; k < open.length; k++) for (const [dq, dr] of ways) {
      const c = open[k], n = b.at.get((c.q + dq) + ',' + (c.r + dr)); if (wall(n) || cost[n.i] >= 0) continue;
      if (!b.hex && dq && dr && P.rule === '8, no corners' && (wall(b.at.get((c.q + dq) + ',' + c.r)) || wall(b.at.get(c.q + ',' + (c.r + dr))))) continue;
      cost[n.i] = cost[c.i] + 1; from[n.i] = c.i; open.push(n);
    }
    return { cost, from };
  }
  const route = (b, map, to) => { const list = []; if (map.cost[to.i] < 0) return list; for (let i = to.i; i >= 0; i = map.from[i]) list.unshift(b.cells[i]); return list; };

  // ---------------------------------------------------------------- the look
  const SKIN = [
    { board: '#5b2f22', edge: '#3a1c15', tile: ['#d9a06b', '#d29560'], side: '#8d5632', lit: '#ffe0a0', litSide: '#c98b3c', text: '#6b3613', pawn: ['#e4553f', '#8f2a20'] },
    { board: '#1f4a43', edge: '#12302c', tile: ['#7fb08a', '#76a681'], side: '#3f6f58', lit: '#e9f5a8', litSide: '#8fae45', text: '#35552a', pawn: ['#3f7fd0', '#234a86'] },
  ];
  function outline(c, b, x, y, s) {
    c.beginPath();
    if (!b.hex) { c.roundRect(x - s, y - s, s * 2, s * 2, 4); return; }
    const r = s / Math.cos(Math.PI / 6); for (let k = 0; k < 6; k++) c.lineTo(x + Math.sin(k * TAU / 6) * r, y - Math.cos(k * TAU / 6) * r); c.closePath();
  }
  let table = null;
  function paint() {
    const layer = document.createElement('canvas'); layer.width = W * 2; layer.height = H * 2; const c = layer.getContext('2d'); c.scale(2, 2);
    const g = c.createRadialGradient(320, 150, 40, 320, 190, 420); g.addColorStop(0, '#8a3b4a'); g.addColorStop(1, '#3a1626'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 2600; k++) { c.fillStyle = k % 2 ? 'rgba(255,190,190,0.05)' : 'rgba(20,0,10,0.08)'; c.fillRect(U.hash(k, 1) * W, U.hash(k, 2) * H, 3, 1); }
    [square, hex].forEach((b, i) => {
      const skin = SKIN[i]; c.save(); c.shadowColor = 'rgba(15,0,8,0.7)'; c.shadowBlur = 16; c.shadowOffsetY = 8; c.fillStyle = skin.edge; c.beginPath(); c.roundRect(b.x0 - 10, 16, 308, 350, 12); c.fill(); c.restore();
      c.fillStyle = skin.board; c.beginPath(); c.roundRect(b.x0 - 10, 12, 308, 348, 12); c.fill();
      c.save(); c.clip(); for (let k = 0; k < 40; k++) { c.strokeStyle = k % 2 ? 'rgba(255,220,180,0.05)' : 'rgba(0,0,0,0.10)'; c.beginPath(); const y = 12 + k * 9; c.moveTo(b.x0 - 10, y); c.bezierCurveTo(b.x0 + 90, y + U.hash(k, 5) * 12 - 6, b.x0 + 190, y - U.hash(k, 6) * 12 + 6, b.x0 + 300, y); c.stroke(); } c.restore();
      c.strokeStyle = 'rgba(255,230,190,0.22)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(b.x0 - 8.5, 13.5, 305, 345, 11); c.stroke();
    });
    return layer;
  }
  function rock(c, x, y) {
    c.fillStyle = 'rgba(20,10,10,0.35)'; c.beginPath(); c.ellipse(x + 2, y + 8, 14, 5, 0, 0, TAU); c.fill();
    c.fillStyle = '#6f6a78'; c.beginPath(); c.moveTo(x - 13, y + 8); c.lineTo(x - 9, y - 8); c.lineTo(x - 1, y - 16); c.lineTo(x + 9, y - 9); c.lineTo(x + 13, y + 8); c.closePath(); c.fill();
    c.fillStyle = '#a5a1b0'; c.beginPath(); c.moveTo(x - 9, y - 8); c.lineTo(x - 1, y - 16); c.lineTo(x + 2, y - 4); c.lineTo(x - 5, y + 2); c.closePath(); c.fill(); c.fillStyle = '#8a8595'; c.beginPath(); c.moveTo(x - 13, y + 8); c.lineTo(x - 9, y - 8); c.lineTo(x - 5, y + 2); c.lineTo(x - 3, y + 8); c.fill();
  }
  function pawn(c, x, y, hop, [light, dark]) {
    c.fillStyle = `rgba(20,5,5,${0.45 - hop * 0.012})`; c.beginPath(); c.ellipse(x + 2, y + 6, 11 - hop * 0.2, 4.5, 0, 0, TAU); c.fill(); y -= hop;
    const g = c.createLinearGradient(x - 11, 0, x + 11, 0); g.addColorStop(0, light); g.addColorStop(0.45, light); g.addColorStop(1, dark); c.fillStyle = g;
    c.beginPath(); c.moveTo(x - 11, y + 4); c.quadraticCurveTo(x - 4, y - 4, x - 4, y - 15); c.lineTo(x + 4, y - 15); c.quadraticCurveTo(x + 4, y - 4, x + 11, y + 4); c.quadraticCurveTo(x, y + 10, x - 11, y + 4); c.fill();
    c.beginPath(); c.ellipse(x, y - 15, 7, 2.6, 0, 0, TAU); c.fill(); U.circle(c, x, y - 21, 7.5, g); U.circle(c, x - 2.5, y - 24, 2.2, 'rgba(255,255,255,0.75)');
  }

  const TOUR = [[7.4, 1.5], [7.5, 6.5], [4.4, 4.4], [1.4, 7.5], [1.5, 3.4], [4.5, 1.4], [4.4, 7.4]];
  const keyOf = (P) => P.steps + P.rule + P.walls;
  function think(S, P) { S.sides.forEach((m) => { if (P.walls && m.b.rocks.has(m.cell.i)) m.cell = m.b.cells.filter((c) => !m.b.rocks.has(c.i)).reduce((a, c) => (Math.hypot(c.x - m.cell.x, c.y - m.cell.y) < Math.hypot(a.x - m.cell.x, a.y - m.cell.y) ? c : a)); m.map = flood(m.b, m.cell, P); m.path = null; }); S.age = 0; S.key = keyOf(P); }

  define('grid-and-hex-movement', {
    h: H,
    hint: 'Point at a tile to see the walk on both boards, and click to take it. Change the diagonal rule and look at the shape of the lit tiles.',
    play: { controls: 'point at a tile, click to walk', tap: 'steer' },
    params: [
      { k: 'steps', label: 'Steps per move', min: 1, max: 6, step: 1, v: 3, unit: '' },
      { k: 'rule', label: 'Steps on squares', type: 'select', options: RULES, v: '4 ways' },
      { k: 'walls', label: 'Rocks block the way', type: 'bool', v: true },
    ],
    init(P) {
      const S = { t: 0, aim: [7.4, 1.5], want: 0, wait: 2.1, age: 0, sides: [square, hex].map((b) => ({ b, cell: nearest(b, b.x0 + 4.5 * UNIT, TOP + 4.5 * UNIT), walk: null, map: null, path: null })) };
      think(S, P); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; S.age += dt; if (S.key !== keyOf(P)) think(S, P);
      let go = false; const m = I.mouse, board = m.x > W / 2 ? hex : square;
      if (I.auto) {
        const to = TOUR[S.want % TOUR.length]; for (const k of [0, 1]) S.aim[k] += (to[k] - S.aim[k]) * (1 - Math.exp(-5 * dt));
        S.wait -= dt; if (S.wait <= 0) { go = true; S.wait = 3.1; }
      } else if (m.inside || m.down) { S.aim[0] = clamp((m.x - board.x0) / UNIT, 0, 9); S.aim[1] = clamp((m.y - TOP) / UNIT, 0, 9); go = m.clicked; }
      let moved = false;
      for (const s of S.sides) {
        if (s.walk) { s.walk.t += dt * 4.2; if (s.walk.t >= s.walk.path.length - 1) s.walk = null; }
        s.to = nearest(s.b, s.b.x0 + S.aim[0] * UNIT, TOP + S.aim[1] * UNIT);
        if (s.path?.to !== s.to) { s.path = route(s.b, s.map, s.to); s.path.to = s.to; }
        // The rules move the piece at once. Only the picture walks.
        if (go && s.path.length > 1 && !s.walk) { const taken = s.path.slice(0, P.steps + 1); s.walk = { t: 0, path: taken }; s.cell = taken[taken.length - 1]; moved = true; }
      }
      if (moved) { think(S, P); S.age = -0.25; S.tries = (S.tries || 0) + 1; if (I.auto && (S.tries > 4 || S.sides.every((m) => m.cell === m.to))) { S.hold = 1.3; S.tries = 0; } }
      if (S.hold > 0 && (S.hold -= dt) <= 0) S.want++;
    },
    draw(c, S, P) {
      table ||= paint(); c.drawImage(table, 0, 0, W, H);
      S.sides.forEach((s, n) => {
        const { b, map } = s, skin = SKIN[n], on = new Set((s.path || []).slice(1).map((x) => x.i)), steps = map.cost[s.to?.i ?? 0];
        for (const t of b.cells) {
          const d = map.cost[t.i], reach = d > 0 && d <= P.steps, blocked = P.walls && b.rocks.has(t.i);
          // Tiles rise one step after the other, as the flood found them.
          const u = reach ? ease((S.age - d * 0.1) / 0.22) : 0, up = u * 4 + (on.has(t.i) && reach ? 2 : 0), half = UNIT / 2 - 1.5, y = t.y - up;
          c.fillStyle = 'rgba(10,5,5,0.35)'; outline(c, b, t.x, t.y + LIFT - 1, half); c.fill();
          c.fillStyle = u > 0.5 ? skin.litSide : skin.side; outline(c, b, t.x, t.y + 3.5, half); c.fill(); if (up > 1) { outline(c, b, t.x, t.y + 3.5 - up / 2, half); c.fill(); }
          c.fillStyle = u > 0.5 ? skin.lit : skin.tile[(t.q + t.r) & 1]; outline(c, b, t.x, y, half); c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 1; outline(c, b, t.x, y, half - 1); c.stroke();
          if (blocked) rock(c, t.x, t.y);
          else if (reach && u > 0.6 && !on.has(t.i)) U.text(c, String(d), t.x, y + 4.5, skin.text, 12.5, 'center');
        }
        if (s.path?.length > 1) {
          const lift = (x) => (map.cost[x.i] > 0 && map.cost[x.i] <= P.steps ? 6 : 0); c.lineCap = 'round'; c.lineJoin = 'round';
          for (const [wide, color] of [[7, 'rgba(50,15,15,0.55)'], [3.5, '#ffffff']]) { c.lineWidth = wide; c.strokeStyle = color; c.beginPath(); s.path.forEach((x) => c.lineTo(x.x, x.y - lift(x))); c.stroke(); }
          s.path.forEach((x, k) => { if (!k) return; const far = k > P.steps; U.circle(c, x.x, x.y - lift(x), 9.5, far ? '#4a3a40' : '#fffdf5'); U.text(c, String(k), x.x, x.y - lift(x) + 4.5, far ? '#f0d8d0' : skin.pawn[1], 12, 'center'); });
          c.lineWidth = 1;
        }
        // The tile under the pointer, also where no way leads.
        if (s.to) { c.strokeStyle = steps < 0 ? '#ff6a58' : '#fff'; c.lineWidth = 2.5; outline(c, b, s.to.x, s.to.y - (steps > 0 && steps <= P.steps ? 6 : 0), UNIT / 2 - 1 + Math.sin(S.t * 5)); c.stroke(); c.lineWidth = 1; }
        // Where the rules already have the piece, and where the picture still is.
        c.strokeStyle = skin.pawn[0]; c.lineWidth = 3; outline(c, b, s.cell.x, s.cell.y, UNIT / 2 - 3); c.stroke(); c.lineWidth = 1;
        let x = s.cell.x, y = s.cell.y, hop = 0; if (s.walk) { const k = Math.min(Math.floor(s.walk.t), s.walk.path.length - 2), u = s.walk.t - k, e = ease(u), a = s.walk.path[k], z = s.walk.path[k + 1]; x = lerp(a.x, z.x, e); y = lerp(a.y, z.y, e); hop = Math.sin(clamp(u, 0, 1) * Math.PI) * 13; }
        pawn(c, x, y, hop, skin.pawn);
        U.text(c, b.name, b.x0 + 4, 39, '#fff3dc', 18); U.text(c, steps < 0 ? 'No way' : `${steps} ${steps === 1 ? 'step' : 'steps'}`, b.x0 + 284, 39, steps < 0 ? '#ff9c8c' : skin.lit, 18, 'right');
      });
    },
  });
})();
