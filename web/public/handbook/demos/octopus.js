// needs: glow
// Monte Carlo tree search: an octopus painted in ink plays four in a row. It has eight arms for eight columns, and each arm
// is as thick as the number of games it has played out through that column. The tendrils at the tips are your replies.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, H = 604, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the rules: 8 columns, 6 rows, four in a line wins
  const COLS = 8, ROWS = 6, YOU = 1, IT = 2, WAYS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const newBoard = () => ({ cells: new Uint8Array(COLS * ROWS), tall: new Uint8Array(COLS), left: COLS * ROWS });
  function copy(to, from) { to.cells.set(from.cells); to.tall.set(from.tall); to.left = from.left; return to; }
  function drop(b, col, who) { b.cells[b.tall[col]++ * COLS + col] = who; b.left--; }
  // Would a stone of `who` in this column make four?
  function fours(b, col, who, line) {
    const row = b.tall[col];
    for (const [dx, dy] of WAYS) {
      let n = 1; const run = line ? [[col, row]] : null;
      for (const s of [1, -1]) for (let x = col + dx * s, y = row + dy * s; x >= 0 && x < COLS && y >= 0 && y < ROWS && b.cells[y * COLS + x] === who; x += dx * s, y += dy * s) { n++; run?.push([x, y]); }
      if (n >= 4) { line?.push(...run); return true; }
    }
    return false;
  }

  // ---------------------------------------------------------------- the search
  const newNode = (move, who, parent, over = 0) => ({ move, who, parent, over, kids: [], untried: null, visits: 0, total: 0 });
  const movesOf = (b) => { const list = []; for (let c = 0; c < COLS; c++) if (b.tall[c] < ROWS) list.push(c); return list; };
  const field = newBoard();
  function newSearch(board, who, { bold, sharp, seed }) { const root = newNode(-1, 3 - who, null); return { board, root, bold, sharp, random: U.rng(seed), passes: 0, wins: 0, path: [], ghost: null }; }
  // One pass: walk down the tree, add one move, play the rest of the game out, and write the result into every move on the way.
  function pass(s) {
    const b = copy(field, s.board), { random } = s; let node = s.root, won = 0;
    for (;;) {
      if (node.over) { won = node.over; break; }
      if (!node.untried) node.untried = movesOf(b);
      const who = 3 - node.who;
      if (!node.untried.length) {
        if (!node.kids.length) { won = -1; break; }
        const log = Math.log(node.visits); let best = null, top = -1;
        for (const k of node.kids) { const value = k.total / k.visits + s.bold * Math.sqrt(log / k.visits); if (value > top) { top = value; best = k; } }
        drop(b, best.move, who); node = best; continue;
      }
      const at = Math.floor(random() * node.untried.length), move = node.untried.splice(at, 1)[0], four = fours(b, move, who);
      drop(b, move, who); const kid = newNode(move, who, node, four ? who : b.left ? 0 : -1); node.kids.push(kid); node = kid; won = kid.over; break;
    }
    // the playout: random moves, or moves that at least take a win and stop a loss
    let who = 3 - node.who;
    while (!won) {
      const open = movesOf(b); if (!open.length) { won = -1; break; }
      let move = -1; if (s.sharp) { move = open.find((c) => fours(b, c, who)) ?? open.find((c) => fours(b, c, 3 - who)) ?? -1; }
      if (move < 0) move = open[Math.floor(random() * open.length)];
      if (fours(b, move, who)) won = who; drop(b, move, who); who = 3 - who;
    }
    s.path = []; for (let q = node; q; q = q.parent) { q.visits++; q.total += won < 0 ? 0.5 : won === q.who ? 1 : 0; if (q.parent) s.path.unshift(q.move); }
    s.passes++; if (won === 3 - s.root.who) s.wins++; else if (won < 0) s.wins += 0.5; s.last = won; return won;
  }
  // The answer is the move with the most visits, which one lucky game cannot change.
  const pick = (s) => s.root.kids.reduce((a, k) => (!a || k.visits > a.visits ? k : a), null);
  const answer = (board, who, passes, options) => { const s = newSearch(board, who, options); for (let k = 0; k < passes; k++) pass(s); return pick(s).move; };

  // ---------------------------------------------------------------- where things are
  const CELL = 62, ROW = 35, LEFT = 72, TOP = 286, FLOOR = TOP + ROWS * ROW, TIP = 196, HEAD = [320, 79];
  const colX = (c) => LEFT + CELL * (c + 0.5), rowY = (r) => FLOOR - ROW * (r + 0.5);
  const PASSES = [10, 100, 1000], BOLD = [[0, 'None'], [1.4, 'Normal'], [8, 'Too much']];
  // Games won out of 100 against a simple player, who takes a win, stops a loss and otherwise plays at random. Measured with
  // the search above, half of the games with each side first: [playouts][passes][curiosity].
  const WON = [[[9, 8, 6], [63, 77, 57], [72, 99, 95]], [[46, 34, 8], [78, 86, 64], [81, 99, 99]]];

  // ---------------------------------------------------------------- the picture is painted as amounts of ink, and a shader turns them into ink on paper
  const PAPER = `uniform sampler2D uInk; uniform vec2 uPx; uniform float uTime;
    void main() {
      vec2 px = vAt * vec2(640.0, 604.0); float rough = fbm(px * 0.11), fiber = noise(px * vec2(0.9, 0.16) + 7.0) * 0.5 + noise(px * vec2(0.13, 1.1)) * 0.5;
      vec2 at = vAt + (vec2(noise(px * 0.33), noise(px * 0.33 + 31.0)) - 0.5) * vec2(2.6, 2.6) / vec2(640.0, 604.0);
      vec3 d = texture2D(uInk, at).rgb, soft = vec3(0.0); for (int k = 0; k < 8; k++) { float a = float(k) * 0.7854; soft += texture2D(uInk, at + vec2(cos(a), sin(a)) * uPx * (k % 2 == 0 ? 3.0 : 5.5)).rgb; } soft /= 8.0;
      vec3 rim = clamp(d - soft, 0.0, 1.0), bleed = clamp(soft - d, 0.0, 1.0);
      float black = d.r * (0.74 + 0.42 * rough) + rim.r * 0.75 + bleed.r * 0.12, red = d.g * (0.82 + 0.3 * rough) + rim.g * 0.5 + bleed.g * 0.1, wash = d.b * (0.55 + 0.8 * fbm(px * 0.035 + 3.0)) + rim.b * 0.55;
      black *= mix(1.0, smoothstep(0.18, 0.62, fiber + d.r * 0.55), 0.5);
      vec3 paper = vec3(0.945, 0.905, 0.815) * (0.955 + 0.06 * fiber + 0.05 * fbm(px * 0.012)); paper *= 1.0 - 0.16 * pow(length(vAt - 0.5) * 1.3, 3.0);
      vec3 c = paper * exp(-black * vec3(2.75, 2.65, 2.35)) * exp(-red * vec3(0.22, 1.95, 2.35)) * exp(-wash * vec3(1.05, 0.86, 0.66));
      gl_FragColor = vec4(c, 1.0);
    }`;
  let stage;
  function open() {
    if (stage || !T) return stage; const ink = document.createElement('canvas'); ink.width = W; ink.height = H; const texture = new T.CanvasTexture(ink); texture.generateMipmaps = false; texture.minFilter = T.LinearFilter;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, W / H, 0.1, 10), sheet = Glow.cover(PAPER, { uInk: { value: texture }, uPx: { value: new T.Vector2(1 / W, 1 / H) }, uTime: { value: 0 } }); scene.add(sheet);
    return (stage = { ink, texture, scene, camera, sheet });
  }
  // Colors here are amounts: the first number is black ink, the second vermilion, the third a pale wash.
  const mix = (k, r, w, a) => `rgba(${k * 255 | 0},${r * 255 | 0},${w * 255 | 0},${a})`;
  function ribbon(c, pts, wide, from = -1, to = 1) { // a brush stroke along a list of points, or only part of its width
    const n = pts.length, side = (k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
    c.beginPath(); for (let k = 0; k < n; k++) { const [x, y] = side(k), w = wide[k] / 2 * to; c.lineTo(pts[k][0] + x * w, pts[k][1] + y * w); } for (let k = n - 1; k >= 0; k--) { const [x, y] = side(k), w = wide[k] / 2 * from; c.lineTo(pts[k][0] + x * w, pts[k][1] + y * w); } c.closePath(); c.fill();
  }
  const bow = (a, b, c, d, n) => Array.from({ length: n }, (_, k) => { const u = k / (n - 1), v = 1 - u; return [0, 1].map((q) => v * v * v * a[q] + 3 * v * v * u * b[q] + 3 * v * u * u * c[q] + u * u * u * d[q]); });
  function wobbly(c, x, y, rx, ry, seed, t, rough = 0.05) { c.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * TAU, r = 1 + rough * (U.noise1(a * 1.6 + 5 * Math.cos(a), seed) + 0.4 * Math.sin(a * 3 + t * 1.3 + seed)); c.lineTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r); } c.closePath(); c.fill(); }

  function paint(S) {
    const s = stage, sharp = s.sharp, c = s.ink.getContext('2d'), t = S.t; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, s.ink.width, s.ink.height); c.setTransform(sharp, 0, 0, sharp, 0, 0); c.globalCompositeOperation = 'lighter';
    // a pale moon, and hills of wash far behind
    c.fillStyle = mix(0, 0, 0.3, 1); wobbly(c, 136, 134, 52, 50, 4, 0, 0.02); for (const [y, h, a, q] of [[258, 26, 0.18, 1], [272, 18, 0.26, 2]]) { c.fillStyle = mix(0, 0, a, 1); c.beginPath(); c.moveTo(0, TOP + 6); for (let x = 0; x <= W; x += 16) c.lineTo(x, y - h * U.noise1(x / 90, q * 9) - h * 0.5 * U.noise1(x / 31, q * 5)); c.lineTo(W, TOP + 6); c.fill(); }

    // the board: a stroke between the columns, one below them, and a wash over the column you point at
    const hot = S.hover; if (hot >= 0) { c.fillStyle = mix(0, 0, 0.32, 1); wobbly(c, colX(hot), (TOP + FLOOR) / 2, 25, 104, 3, t, 0.03); }
    for (let k = 0; k <= COLS; k++) { const x = LEFT + k * CELL, pts = [], w = []; for (let q = 0; q <= 8; q++) { pts.push([x + 1.4 * U.noise1(q * 0.7, k + 3), lerp(TOP + 6, FLOOR + 2, q / 8)]); w.push(lerp(1.2, 3.6, q / 8) * (1 + 0.4 * U.noise1(q, k))); } c.fillStyle = mix(0.55, 0, 0, 1); ribbon(c, pts, w); }
    { const pts = [], w = []; for (let q = 0; q <= 24; q++) { pts.push([lerp(LEFT - 24, LEFT + CELL * COLS + 26, q / 24), FLOOR + 5 + 1.5 * U.noise1(q * 0.4, 8)]); w.push(9 * Math.sin(Math.PI * clamp(q / 24, 0.06, 0.96)) ** 0.4 * (1 + 0.25 * U.noise1(q * 0.9, 2))); } c.fillStyle = mix(0.8, 0, 0, 1); ribbon(c, pts, w); }

    // the game being played out at this moment, very pale
    const g = S.search?.ghost; if (g && S.phase === 'think') for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const v = g[r * COLS + q]; if (!v || S.board.cells[r * COLS + q]) continue; c.fillStyle = v === YOU ? mix(0.13, 0, 0.1, 1) : mix(0, 0.24, 0, 1); c.beginPath(); c.arc(colX(q), rowY(r), 11.5, 0, TAU); c.fill(); }

    // the stones
    const stone = (x, y, who, k, size = 1) => { const r = 14.6 * size; c.fillStyle = who === YOU ? mix(0.82, 0, 0.1, 1) : mix(0.05, 0.92, 0, 1); wobbly(c, x, y, r, r * 0.97, k * 7 + 1, 0, 0.045); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.ellipse(x - 4.5 * size, y - 5.5 * size, 4.2 * size, 2.4 * size, -0.6, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter'; };
    for (const q of S.stones) stone(colX(q.col), q.y, q.who, q.col * 6 + q.row);
    for (const e of S.splash) { const a = e.t / e.long; c.fillStyle = e.who === YOU ? mix(1, 0, 0, 0.8 * (1 - a)) : mix(0, 1, 0, 0.8 * (1 - a)); c.beginPath(); c.arc(e.x + e.vx * e.t, e.y + e.vy * e.t + 260 * e.t * e.t, e.r, 0, TAU); c.fill(); }
    if (S.line) { const u = ease((S.since - 0.5) * 1.6); S.line.forEach(([x, y], k) => { const part = clamp(u * 4 - k * 0.6, 0, 1); if (part <= 0) return; const pts = [], w = []; for (let q = 0; q <= 20; q++) { const a = -1.9 + q / 20 * TAU * 0.94 * part; pts.push([colX(x) + Math.cos(a) * 18.5, rowY(y) + Math.sin(a) * 17]); w.push(4.4 * (1 - 0.7 * q / 20)); } c.fillStyle = S.winner === YOU ? mix(0.9, 0, 0, 1) : mix(0, 1, 0, 1); ribbon(c, pts, w); }); }

    // the arms. Their width is their share of all games played out, and the tendrils below split that share again
    const [hx, hy] = [HEAD[0], HEAD[1] + 4 * Math.sin(t * 1.1)], order = [0, 7, 1, 6, 2, 5, 3, 4];
    for (const k of order) {
      const share = S.share[k], x = colX(k), full = S.board.tall[k] >= ROWS, thick = 5 + 54 * share ** 0.7, side = k < 4 ? -1 : 1, out = Math.abs(k - 3.5) / 3.5, sway = Math.sin(t * 0.9 + k * 1.7);
      const base = [hx + (k - 3.5) * 11, hy + 38 - 5 * out], reachY = full ? 160 : TIP + 5 * Math.sin(t * 1.3 + k * 2), tip = [x + 5 * sway, reachY];
      const pts = bow(base, [hx + (k - 3.5) * (30 + 16 * out), hy + 62 + 26 * (1 - out)], [x + side * (22 + 12 * out) + 7 * sway, lerp(110, 150, 1 - out)], tip, 22), wide = pts.map((_, q) => { const u = q / 21; return lerp(Math.min(thick * 0.6 + 8, 32), thick * 0.56, ease(u)) * (1 + 0.05 * Math.sin(q * 1.1 + k)); });
      const deep = 0.42 + 0.4 * Math.sqrt(share); c.fillStyle = mix(0, 0, 0.42, 1); ribbon(c, pts, wide.map((v) => v * 1.12)); for (let q = 0; q < 4; q++) { const a = -1 + q * 0.5; c.fillStyle = mix(deep * [0.95, 0.55, 0.42, 0.72][q], 0, 0, 1); ribbon(c, pts, wide, a, a + 0.5); }
      if (thick > 9) { c.globalCompositeOperation = 'source-over'; for (let q = 5; q < 21; q++) { const [px, py] = pts[q], a = pts[q - 1], b = pts[Math.min(21, q + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = wide[q] * 0.27 * -side, r = wide[q] * 0.13; c.fillStyle = 'rgba(0,0,0,0.75)'; c.beginPath(); c.arc(px - (b[1] - a[1]) / l * w, py + (b[0] - a[0]) / l * w, r, 0, TAU); c.fill(); } c.globalCompositeOperation = 'lighter'; }
      // tendrils: your replies, then its answers to them
      const kid = S.kids[k]; if (kid) for (const [list, from, size, len, deepest] of [[kid, tip, thick * 0.52, 56, false]]) sprout(c, list, from, size, len, k, t, deepest);
      // pulses: each one is a pass on its way down, and its color is who won that game
      for (const e of S.pulses) if (e.col === k) { const u = clamp(e.t / e.long, 0, 1), at = pts[Math.min(21, Math.floor(u * 21))]; c.fillStyle = e.won === IT ? mix(0, 0.95, 0, 1) : e.won === YOU ? mix(0.9, 0, 0, 1) : mix(0, 0, 0.8, 1); c.beginPath(); c.arc(at[0], at[1], 3 + wide[Math.min(21, Math.floor(u * 21))] * 0.3, 0, TAU); c.fill(); }
      S.tips[k] = tip;
    }
    if (S.phase === 'think' && S.holder >= 0) { const [x, y] = S.hold; stone(x, y, IT, 3, 1); }
    if (S.phase === 'show' && S.fall) stone(S.fall.x, S.fall.y, IT, 3, 1);

    // the head: a wash, darker ink on one side, a red band, and eyes that look at the arm it likes best
    const lean = clamp((S.look - 320) / 260, -1, 1), sad = S.phase === 'over' && S.winner === YOU, glad = S.phase === 'over' && S.winner === IT, puff = 1 + 0.025 * Math.sin(t * 2.2) + (S.phase === 'think' ? 0.02 * Math.sin(t * 9) : 0), top = hy - 14;
    c.fillStyle = mix(0.24, 0, 0.5, 1); wobbly(c, hx - lean * 6, top, 60 * puff, 56 * puff, 2, t, 0.05); c.fillStyle = mix(0.3, 0, 0, 1); wobbly(c, hx - 12 - lean * 8, top + 4, 45 * puff, 47 * puff, 5, t, 0.07); c.fillStyle = mix(0.3, 0, 0, 1); wobbly(c, hx - 23 - lean * 8, top - 2, 28, 34, 6, t, 0.1); c.fillStyle = mix(0.42, 0, 0.3, 1); wobbly(c, hx, hy + 32, 43, 20, 8, t, 0.06);
    c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(0,0,0,0.5)'; for (const [x, y, r] of [[26, -44, 6], [35, -30, 4], [17, -56, 3.5], [40, -14, 3]]) { c.beginPath(); c.arc(hx + x - lean * 7, hy + y, r, 0, TAU); c.fill(); }
    { const pts = Array.from({ length: 14 }, (_, k) => { const u = k / 13 * 2 - 1; return [hx + u * 59 * puff - lean * 5, hy - 14 + 9 * (1 - u * u)]; }), w = pts.map(() => 14); c.fillStyle = '#000'; ribbon(c, pts, w); c.globalCompositeOperation = 'lighter'; c.fillStyle = mix(0.04, 0.95, 0, 1); ribbon(c, pts, w); const kx = hx + 58 * puff - lean * 5, ky = hy - 13; for (const [a, b, q] of [[26, -14, 0], [30, 8, 1.5]]) { const f = bow([kx, ky], [kx + 8, ky + b * 0.2], [kx + a * 0.6, ky + b + 5 * Math.sin(t * 3 + q)], [kx + a, ky + b * 1.2 + 6 * Math.sin(t * 3 + q + 0.8)], 8); c.fillStyle = mix(0, 0.85, 0, 1); ribbon(c, f, f.map((_, k) => 6 + k)); } }
    for (const e of [-1, 1]) {
      const x = hx + e * 23 + lean * 5, y = hy + 13, blink = Math.sin(t * 0.7 + 1) > 0.985 ? 0.12 : 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x, y, 17, 15.5 * blink, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = mix(0.85, 0, 0, 1); c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 17, 15.5 * blink, 0, 0, TAU); c.stroke(); if (blink < 1) continue; const px = x + lean * 5, py = y + (S.phase === 'you' ? 5 : 4); c.fillStyle = mix(1, 0, 0, 1);
      if (glad) { c.lineWidth = 3.4; c.beginPath(); c.arc(x, y + 4, 7, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } else { c.beginPath(); c.roundRect(px - 9, py - 4.5, 18, 9, 4.5); c.fill(); }
      const brow = sad ? -5 * e : S.phase === 'think' ? 5 * e : 0; c.lineWidth = 3.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 13, y - 19 + brow * 0.9); c.quadraticCurveTo(x, y - 22, x + 13, y - 19 - brow * 0.9); c.stroke();
    }
    c.strokeStyle = mix(0.85, 0, 0, 1); c.lineWidth = 2.6; c.beginPath(); if (sad) c.arc(hx + lean * 4, hy + 40, 6, Math.PI * 1.15, Math.PI * 1.85); else if (S.phase === 'think') c.arc(hx + lean * 4, hy + 34, 3.4, 0, TAU); else c.arc(hx + lean * 4, hy + 30, 6.5, 0.2, Math.PI - 0.2); c.stroke();
  }
  // Tendrils under a tip. Each list holds [move, share, children].
  function sprout(c, list, [x, y], size, len, seed, t, last) {
    const n = list.length; list.forEach(([move, share, kids], k) => {
      const wide = Math.max(0.9, size * Math.sqrt(share) * 0.95), u = n > 1 ? k / (n - 1) * 2 - 1 : 0, a = u * (last ? 0.8 : 0.62), l = len * (0.62 + 0.38 * Math.sqrt(share)) * (1 - 0.1 * Math.abs(u)), curl = 0.5 * Math.sin(t * 1.4 + move * 2 + seed), end = [x + Math.sin(a) * l * 0.72 + curl * 3, y + Math.cos(a) * l];
      const pts = bow([x + u * size * 0.25, y - 2], [x + Math.sin(a) * l * 0.2, y + l * 0.35], [end[0] - curl * 9, end[1] - l * 0.3], end, 9); c.fillStyle = mix(0.3 + 0.45 * Math.sqrt(share), 0, 0.12, 1); ribbon(c, pts, pts.map((_, q) => lerp(wide, wide * (last ? 0.25 : 0.55), q / 8)));
      if (kids && kids.length && share > 0.08) sprout(c, kids, end, wide * 0.6, len * 0.42, seed + move, t, true);
    });
  }

  // ---------------------------------------------------------------- the game
  const MESS = [[3, YOU], [3, IT], [4, YOU], [1, IT], [2, YOU]]; // you have three in a row, and one column stops the fourth
  const TOUR = [{ passes: 1000, bold: 1, seed: 4 }, { passes: 10, bold: 1, seed: 11 }, { passes: 1000, bold: 0, seed: 13 }, { passes: 1000, bold: 2, seed: 2 }];
  const flat = () => Array(COLS).fill(0);
  function clear(S, moves = []) { S.board = newBoard(); S.stones = []; S.line = null; S.winner = 0; S.search = null; S.share = S.share || flat(); S.kids = []; S.since = 0; S.note = ''; for (const [col, who] of moves) { S.stones.push({ col, row: S.board.tall[col], who, y: rowY(S.board.tall[col]), v: 0, down: true }); drop(S.board, col, who); } }
  function put(S, col, who, y) {
    const line = [], won = fours(S.board, col, who, line), row = S.board.tall[col]; S.stones.push({ col, row, who, y, v: 0 }); drop(S.board, col, who); S.since = 0;
    if (won) { S.phase = 'over'; S.winner = who; S.line = line; } else if (!S.board.left) { S.phase = 'over'; S.winner = 0; } return won;
  }
  const speed = (n) => (n <= 10 ? 2.0 : n <= 100 ? 2.6 : 3.2);
  function think(S) { S.phase = 'think'; S.since = 0; S.search = newSearch(S.board, IT, { bold: BOLD[S.bold][0], sharp: S.sharp, seed: S.seed++ }); S.holder = -1; S.pulses = []; }
  function decide(S) { const best = pick(S.search); S.phase = 'show'; S.since = 0; S.fall = { x: S.tips[best.move][0], y: S.tips[best.move][1] + 10, v: 0, col: best.move }; S.saw = S.search.wins / S.search.passes; }
  const readTree = (root) => { const kids = []; for (const k of root.kids) kids[k.move] = [...k.kids].sort((a, b) => a.move - b.move).map((q) => [q.move, q.visits / Math.max(1, k.visits - 1), q.visits > 6 ? [...q.kids].sort((a, b) => a.move - b.move).map((r) => [r.move, r.visits / (q.visits - 1), null]) : null]); return kids; };
  const count = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
  const INK = '#2b2622', SOFT = '#5d5348', RED = '#a8321a';
  // Buttons under the board: [x, y, w, h, group, value, label]
  const BUTTONS = [...PASSES.map((n, k) => [16 + k * 58, 566, 54, 28, 'passes', n, count(n)]), ...BOLD.map(([, name], k) => [204 + [0, 56, 126][k], 566, [52, 66, 76][k], 28, 'bold', k, name]), [422, 566, 72, 28, 'sharp', false, 'Random'], [498, 566, 60, 28, 'sharp', true, 'Alert']], AGAIN = [570, 566, 58, 28];
  const inside = ([x, y, w, h], m) => m.x >= x - 2 && m.x <= x + w + 2 && m.y >= y - 5 && m.y <= y + h + 6;

  define('mcts', {
    h: H, params: [],
    hint: 'Tap a column to drop a stone. Four in a line wins. Then watch the arms: an arm is as thick as the number of games the octopus has played out through that column, and the number under a column is how often it won them. Tap while it thinks to make it answer at once.',
    modelNote: 'The search is real and runs in this page, slowed down so you can watch it. The last branches drawn are three moves deep, and the tree may go deeper. “Wins of 100” was measured earlier with the same code, in 400 to 2,000 games against a simple player who takes a win, stops a loss and otherwise plays at random.',
    play: { controls: 'tap a column', tap: 'Drop' },
    init() { const S = { t: 0, phase: 'wait', since: 0, seed: 1, passes: 1000, bold: 1, sharp: false, tour: 0, share: flat(), kids: [], tips: Array.from({ length: COLS }, (_, k) => [colX(k), TIP]), pulses: [], splash: [], holder: -1, hold: [320, 200], look: 320, hover: -1, shown: null }; clear(S, MESS); Object.assign(S, TOUR[0]); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt; S.since += dt; const col = m.inside && m.y > 120 && m.y < FLOOR + 48 ? Math.floor((m.x - LEFT) / CELL) : -1, valid = col >= 0 && col < COLS;
      S.hover = !I.auto && S.phase === 'you' && valid && S.board.tall[col] < ROWS ? col : -1; S.over = m.inside ? BUTTONS.findIndex((b) => inside(b, m)) : -1;
      if (I.auto && S.live) { S.live = false; clear(S, MESS); Object.assign(S, TOUR[S.tour]); S.sharp = false; S.phase = 'wait'; }
      if (!I.auto && !S.live) { S.live = true; clear(S); S.phase = 'you'; S.fall = null; S.passes = S.passes || 1000; }
      let want = -1; if (!I.auto) {
        if (I.pressed.has('ArrowLeft') || I.pressed.has('ArrowRight')) S.key = clamp((S.key ?? 3) + (I.pressed.has('ArrowRight') ? 1 : -1), 0, COLS - 1); if (S.key != null && !m.inside && S.phase === 'you') S.hover = S.board.tall[S.key] < ROWS ? S.key : -1;
        if (I.pressed.has('Space') || I.pressed.has('Enter')) want = S.key ?? 3;
        if (m.clicked) { if (S.over >= 0) { const b = BUTTONS[S.over]; S[b[4]] = b[5]; if (S.phase === 'think') think(S); } else if (inside(AGAIN, m)) { clear(S); S.phase = 'you'; } else if (valid) want = col; else if (S.phase === 'think') want = 0; }
      }
      const settled = S.stones.every((q) => q.down);
      if (want >= 0) { if (S.phase === 'over' && S.since > 1) { clear(S); S.phase = 'you'; } else if (S.phase === 'think' && S.search.passes) decide(S); else if (S.phase === 'you' && S.board.tall[want] < ROWS) { if (!put(S, want, YOU, 214) && S.phase !== 'over') S.phase = 'ask'; } }
      if (S.phase === 'ask' && settled && S.since > 0.25) think(S); if (S.phase === 'wait' && S.since > 0.6) think(S);
      if (S.phase === 'think') {
        const s = S.search, u = clamp(S.since / speed(S.passes), 0, 1), goal = Math.min(S.passes, Math.floor(S.passes ** u + (u >= 1 ? 1 : 0))), end = performance.now() + 7; let n = 0;
        while (s.passes < goal && (n < 1 || performance.now() < end)) { const won = pass(s); n++; if (s.path.length && S.pulses.length < 26 && (n === 1 || s.passes < 12)) S.pulses.push({ col: s.path[0], won, t: 0, long: s.passes < 30 ? 0.42 : 0.26 }); }
        if (n) { s.ghost = field.cells.slice(); S.kids = readTree(s.root); }
        const best = s.passes ? pick(s) : null; if (best) S.holder = best.move; if (s.passes >= S.passes && S.since > speed(S.passes) + 0.7) decide(S);
      }
      const root = S.search?.root, sum = root?.kids.reduce((a, k) => a + k.visits, 0) || 0, target = flat(); if (sum && S.phase !== 'you') for (const k of root.kids) target[k.move] = k.visits / sum; S.share = S.share.map((v, k) => toward(v, target[k], 7, dt)); if (S.phase === 'you' && !S.stones.length) S.kids = [];
      const goto = S.phase === 'think' && S.holder >= 0 ? S.tips[S.holder] : [320, 190]; S.hold = [toward(S.hold[0], goto[0], 9, dt), toward(S.hold[1], goto[1] + 10, 9, dt)]; S.look = toward(S.look, S.phase === 'think' ? S.hold[0] : S.hover >= 0 ? colX(S.hover) : S.fall ? S.fall.x : 320 + 120 * Math.sin(S.t * 0.6), 6, dt);
      if (S.phase === 'show') { const f = S.fall; if (S.since > 0.25) { S.fall = null; const at = f.col, won = put(S, at, IT, f.y); if (!won && S.phase !== 'over') { S.phase = S.live ? 'you' : 'reply'; S.since = 0; } } }
      // when it plays by itself, the other side takes its win if the octopus let it
      if (S.phase === 'reply' && settled && S.since > 0.9) { const w = movesOf(S.board).find((c) => fours(S.board, c, YOU)); if (w != null) put(S, w, YOU, 214); else { S.phase = 'saved'; S.since = 0; } }
      if (I.auto && ((S.phase === 'over' && S.since > 3.2) || (S.phase === 'saved' && S.since > 2.2))) { S.tour = (S.tour + 1) % TOUR.length; clear(S, MESS); Object.assign(S, TOUR[S.tour]); S.phase = 'wait'; }
      for (const q of S.stones) if (!q.down) { q.v += 1500 * dt; q.y += q.v * dt; const floor = rowY(q.row); if (q.y > floor) { q.y = floor; if (q.v > 260) { for (let k = 0; k < 7; k++) S.splash.push({ x: colX(q.col), y: floor + 10, vx: (k - 3) * 26 + 10 * Math.sin(k * 7 + q.col), vy: -60 - 50 * U.hash(k, q.col), r: 1 + 1.8 * U.hash(k, 3), t: 0, long: 0.5, who: q.who }); q.v *= -0.24; } else { q.v = 0; q.down = true; } } }
      for (const e of S.pulses) e.t += dt; S.pulses = S.pulses.filter((e) => e.t < e.long); for (const e of S.splash) e.t += dt; S.splash = S.splash.filter((e) => e.t < e.long);
    },
    draw(ctx, S) {
      const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, H / 2, C.bad, 12, 'center'); return; }
      const sharp = Math.min(2, ctx.getTransform().a || 1); if (s.sharp !== sharp) { s.sharp = sharp; s.ink.width = Math.round(W * sharp); s.ink.height = Math.round(H * sharp); s.texture.dispose(); s.sheet.material.uniforms.uPx.value.set(1 / W, 1 / H); }
      paint(S); s.texture.needsUpdate = true; GL.render(ctx, s.scene, s.camera, 0, 0, W, H);
      const say = (text, x, y, size, color = INK, align = 'left') => U.text(ctx, text, x, y, color, size, align), q = S.search;
      if (q) { say(count(q.passes), 16, 40, 28); say(q.passes === 1 ? 'game played out' : 'games played out', 16, 60, 14, SOFT); if (q.passes) { say(`${Math.round(q.wins / q.passes * 100)}%`, W - 16, 40, 28, RED, 'right'); say('won by the octopus', W - 16, 60, 14, SOFT, 'right'); } }
      else say('Four in a line wins', 16, 36, 17);
      if (q) for (const k of q.root.kids) { const lead = k.move === (q.passes ? pick(q).move : -1); say(`${Math.round(k.total / k.visits * 100)}%`, colX(k.move), FLOOR + 27, lead ? 16 : 14, lead ? RED : INK, 'center'); say(count(k.visits), colX(k.move), FLOOR + 43, 12, SOFT, 'center'); }
      const text = { you: S.stones.length ? 'Your turn. You are black' : 'You are black. You start', ask: '', think: '', saved: 'It saw your four and stopped it', reply: '', over: S.winner === YOU ? (S.live ? 'You win' : S.passes === 10 ? 'Ten games were too few: it missed your four' : 'It kept to its first lucky arm and missed your four') : S.winner === IT ? 'The octopus wins' : 'Nobody wins' }[S.phase]; if (text) { ctx.font = U.font(17, 600); const w = ctx.measureText(text).width + 28; ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 252, w, 32, 16); ctx.fill(); say(text, W / 2, 273.5, 16, '#f4e8d0', 'center'); }
      say('Games per move', 16, 558, 13.5, SOFT); say('Curiosity', 204, 558, 13.5, SOFT); say('Playouts', 422, 558, 13.5, SOFT);
      BUTTONS.forEach(([x, y, w, h, group, value, label], k) => { const on = S[group] === value; ctx.fillStyle = on ? INK : S.over === k ? '#d9ccb2' : '#e6dbc3'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.fill(); say(label, x + w / 2, y + 19, 14, on ? '#f4e8d0' : INK, 'center'); });
      ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(...AGAIN, 7); ctx.fill(); say('New', AGAIN[0] + AGAIN[2] / 2, AGAIN[1] + 19, 14, '#f8ecd6', 'center');
      const won = WON[+S.sharp][PASSES.indexOf(S.passes)][S.bold]; U.captions = [{ color: null, caption: `With these settings it wins ${won} of 100 games against a simple player` }];
    },
  });
})();
