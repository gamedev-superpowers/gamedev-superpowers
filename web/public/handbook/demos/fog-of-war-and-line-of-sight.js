// A scout walks a sunny valley that the map still hides. Each cell counts who sees it now and remembers whether anybody
// ever did. The guards use the same sight rule, and shoot when they see the scout, so an unfair rule shows at once.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 360, CELL = 20, COLS = 32, ROWS = 18, SIZE = COLS * ROWS, TAU = Math.PI * 2;
  const SIGHTS = ['Shadowcasting', 'One-sided', 'Circle'];
  // T tree, # wall, ^ hill, ~ water, B barracks. Trees, walls and barracks block sight.
  const MAP = `
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT
T......T..........T...........TT
T..........####..........^^^^..T
T..........#..#.........^^^^^^.T
T...T......#............^^^^^^.T
T..........#..#..........^^^^..T
TT.........####.......T........T
T......T............#......T...T
T...................#..........T
T..^^^......####....#...~~.....T
T.^^^^^.....#.......#..~~~~....T
T.^^^^^.....#...........~~~....T
T..^^^......#...#..............T
T...........#####....T....######
T....T....................#..BBT
TT...........T...............BBT
T.........................#....T
TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT`.trim().split(/\r?\n/).join('');
  const at = (x, y) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? 'T' : MAP[y * COLS + x]);
  const solid = (x, y) => 'T#B'.includes(at(x, y)), closed = (x, y) => 'T#B~'.includes(at(x, y)), high = (x, y) => (at(x, y) === '^' ? 1 : 0);

  // ---------------------------------------------------------------- the rules
  const TURNS = [[1, 0, 0, 1], [0, 1, 1, 0], [-1, 0, 0, 1], [0, 1, -1, 0]];
  function fieldOfView(ux, uy, P) {
    const seen = [uy * COLS + ux], mine = P.hills ? high(ux, uy) : 9, r = P.radius + 0.35, got = new Uint8Array(SIZE); got[seen[0]] = 1;
    const blocks = (x, y) => solid(x, y) || high(x, y) > mine;
    // The lip of a hill stops the view and stays hidden itself.
    const see = (x, y) => { if (x < 0 || y < 0 || x >= COLS || y >= ROWS || Math.hypot(x - ux, y - uy) > r || high(x, y) > mine || got[y * COLS + x]) return; got[y * COLS + x] = 1; seen.push(y * COLS + x); };
    if (P.sight === 'Circle') { for (let y = uy - 10; y <= uy + 10; y++) for (let x = ux - 10; x <= ux + 10; x++) see(x, y); return seen; }
    for (const [ax, bx, ay, by] of TURNS) {
      const X = (d, c) => ux + d * ax + c * bx, Y = (d, c) => uy + d * ay + c * by;
      const scan = (d, from, to) => {
        if (d > r) return; let before = null;
        for (let c = Math.floor(d * from + 0.5); c <= Math.ceil(d * to - 0.5); c++) {
          const x = X(d, c), y = Y(d, c), wall = blocks(x, y);
          // Open ground counts when its center is inside the view. Without that test a cell can be seen and not see back.
          if (wall || P.sight === 'One-sided' || (c >= d * from - 1e-9 && c <= d * to + 1e-9)) see(x, y);
          const edge = (2 * c - 1) / (2 * d); if (before === true && !wall) from = edge; if (before === false && wall) scan(d + 1, from, edge); before = wall;
        }
        if (before === false) scan(d + 1, from, to);
      };
      scan(1, -1, 1);
    }
    return seen;
  }
  function look(S, u, P) {
    const cx = Math.floor(u.x), cy = Math.floor(u.y), cell = cy * COLS + cx; if (u.cell === cell) return; u.cell = cell;
    // Take back exactly the list that was added, then add the new one.
    if (u.ours) for (const c of u.seen) S.count[c]--; u.seen = fieldOfView(cx, cy, P);
    if (u.ours) for (const c of u.seen) { S.count[c]++; S.known[c] = 1; }
  }
  function walkTo(u, tx, ty) {
    const start = Math.floor(u.y) * COLS + Math.floor(u.x), goal = ty * COLS + tx, from = new Int16Array(SIZE).fill(-1), open = [start]; from[start] = start;
    for (let k = 0; k < open.length && from[goal] < 0; k++) { const x = open[k] % COLS, y = Math.floor(open[k] / COLS); for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const n = (y + dy) * COLS + x + dx; if (closed(x + dx, y + dy) || (dx && dy && (closed(x + dx, y) || closed(x, y + dy))) || from[n] >= 0) continue; from[n] = open[k]; open.push(n); } }
    u.path = []; if (from[goal] < 0) return; for (let c = goal; c !== start; c = from[c]) u.path.unshift([c % COLS + 0.5, Math.floor(c / COLS) + 0.5]);
  }
  function step(u, far) {
    while (far > 0 && u.path.length) { const [x, y] = u.path[0], dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy); if (Math.abs(dx) > 0.05) u.face = Math.sign(dx); if (d <= far) { u.x = x; u.y = y; u.path.shift(); far -= d; } else { u.x += dx / d * far; u.y += dy / d * far; far = 0; } u.run += 0.16; }
  }

  // ---------------------------------------------------------------- the valley
  let valley = null, clouds = null, mist = null, small = null, big = null;
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  function paint() {
    valley = canvas(W * 2, H * 2); const c = valley.getContext('2d'); c.scale(2, 2); c.fillStyle = '#a9c766'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 5) for (let x = 0; x < W; x += 5) { const v = U.vnoise(x / 62, y / 62, 3) * 0.7 + U.vnoise(x / 17, y / 17, 5) * 0.3; c.fillStyle = v > 0.56 ? 'rgba(214,222,120,0.30)' : v < 0.42 ? 'rgba(70,140,90,0.25)' : 'rgba(0,0,0,0)'; c.fillRect(x, y, 5, 5); }
    for (let k = 0; k < 420; k++) { const x = U.hash(k, 1) * W, y = U.hash(k, 2) * H; c.fillStyle = k % 9 ? '#7fa850' : ['#fff3c4', '#f79f8e'][k % 2]; c.fillRect(x, y, 2, k % 9 ? 4 : 2); }
    const cells = (kind, draw) => { for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (at(x, y) === kind) draw(x * CELL, y * CELL, x, y); };
    const blob = (kind, grow, dy, color) => { c.fillStyle = color; c.beginPath(); cells(kind, (x, y) => { c.moveTo(x + 10, y); c.roundRect(x - grow, y - grow + dy, CELL + grow * 2, CELL + grow * 2, 9 + grow); }); c.fill();
      // bridges between neighbors, or the shape is a row of beads
      cells(kind, (x, y, i, j) => { const side = at(i + 1, j) === kind, below = at(i, j + 1) === kind; if (side) c.fillRect(x + 10, y - grow + dy, CELL, CELL + grow * 2); if (below) c.fillRect(x - grow, y + 10 + dy, CELL + grow * 2, CELL); if (side && below && at(i + 1, j + 1) === kind) c.fillRect(x + 10, y + 10 + dy, CELL, CELL); }); };
    blob('~', 5, 0, '#e8d99a'); blob('~', 2, 0, '#3aa7b8'); blob('~', -2, 2, '#54c3cb');
    blob('^', 4, 9, '#86a052'); blob('^', 3, 5, '#8f7443'); blob('^', 3, 1, '#a98a52'); blob('^', 3, -3, '#d3dd86'); blob('^', -2, -3, '#e0e796');
    cells('#', (x, y) => { c.fillStyle = 'rgba(50,50,40,0.35)'; c.fillRect(x + 3, y + 6, CELL, CELL); });
    cells('#', (x, y, i, j) => { const below = at(i, j + 1) === '#'; c.fillStyle = '#b98f6d'; c.fillRect(x, y - 6, CELL, CELL + 6); c.fillStyle = '#f0d2a6'; c.fillRect(x, y - 6, CELL, below ? CELL + 6 : CELL - 4); c.strokeStyle = 'rgba(130,85,55,0.35)'; c.strokeRect(x + 0.5, y - 5.5, CELL - 1, CELL / 2); if (!below) { c.fillStyle = '#8f6a50'; c.fillRect(x + (i % 2) * 8 + 2, y + 15, 7, 2); } });
    cells('T', (x, y, i, j) => { const s = 0.9 + U.hash(i, j) * 0.25, cx = x + 10 + U.hash(i, j, 2) * 4 - 2, cy = y + 8; c.fillStyle = 'rgba(30,60,40,0.4)'; c.beginPath(); c.ellipse(cx + 4, cy + 9, 12, 6, 0, 0, TAU); c.fill(); U.circle(c, cx, cy, 12 * s, '#2f7050'); U.circle(c, cx - 2, cy - 4, 9 * s, '#438a5b'); U.circle(c, cx - 4, cy - 7, 4 * s, '#69ab6c'); });
    const bx = 29 * CELL, by = 14 * CELL; c.fillStyle = '#8c4a3e'; c.fillRect(bx - 1, by + 12, 42, 28); c.fillStyle = '#d9574a'; c.beginPath(); c.moveTo(bx - 5, by + 17); c.lineTo(bx + 8, by - 9); c.lineTo(bx + 32, by - 9); c.lineTo(bx + 45, by + 17); c.fill(); c.fillStyle = '#3a2228'; c.fillRect(bx + 14, by + 23, 12, 17); c.fillStyle = '#ffd46b'; c.fillRect(bx + 4, by + 23, 6, 6); c.fillRect(bx + 30, by + 23, 6, 6);
    clouds = canvas(W, H); const k = clouds.getContext('2d');
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const v = U.vnoise(x / 70, y / 42, 11) * 0.6 + U.vnoise(x / 26, y / 18, 12) * 0.4, q = Math.round(v * 9) / 9; k.fillStyle = `rgb(${24 + q * 30},${24 + q * 34},${58 + q * 50})`; k.fillRect(x, y, 4, 4); }
    mist = canvas(W, H); small = canvas(COLS, ROWS); big = canvas(COLS * 4, ROWS * 4);
  }
  const BW = COLS * 4, BH = ROWS * 4, one = new Float32Array(BW * BH), two = new Float32Array(BW * BH); let plainPixels = null, softPixels = null;
  // The rules stay one value per cell. Only the picture is four times finer, and blurred along both axes.
  function fog(c, S, P) {
    const k = mist.getContext('2d'); k.globalCompositeOperation = 'copy';
    if (P.smooth) {
      const R = 3, span = R * 2 + 1;
      for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) one[y * BW + x] = S.shade[(y >> 2) * COLS + (x >> 2)];
      for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < BH; y++) { let sum = 0; for (let i = -R; i <= R; i++) sum += one[y * BW + clamp(i, 0, BW - 1)]; for (let x = 0; x < BW; x++) { two[y * BW + x] = sum / span; sum += one[y * BW + Math.min(BW - 1, x + R + 1)] - one[y * BW + Math.max(0, x - R)]; } }
        for (let x = 0; x < BW; x++) { let sum = 0; for (let i = -R; i <= R; i++) sum += two[clamp(i, 0, BH - 1) * BW + x]; for (let y = 0; y < BH; y++) { one[y * BW + x] = sum / span; sum += two[Math.min(BH - 1, y + R + 1) * BW + x] - two[Math.max(0, y - R) * BW + x]; } }
      }
      const g = big.getContext('2d'); softPixels ||= g.createImageData(BW, BH); for (let i = 0; i < one.length; i++) softPixels.data[i * 4 + 3] = one[i] * 255; g.putImageData(softPixels, 0, 0); k.imageSmoothingEnabled = true; k.drawImage(big, 0, 0, W, H);
    } else { const g = small.getContext('2d'); plainPixels ||= g.createImageData(COLS, ROWS); for (let i = 0; i < SIZE; i++) plainPixels.data[i * 4 + 3] = S.shade[i] * 255; g.putImageData(plainPixels, 0, 0); k.imageSmoothingEnabled = false; k.drawImage(small, 0, 0, W, H); }
    k.globalCompositeOperation = 'source-in'; k.drawImage(clouds, 0, 0); c.drawImage(mist, 0, 0);
  }

  const TOUR = [[9, 4], [17, 7], [14, 11], [18, 15], [27, 15], [28, 8], [27, 4], [16, 2], [9, 8], [4, 10], [6, 15], [5, 7]];
  const unit = (x, y, o) => ({ x: x + 0.5, y: y + 0.5, seen: [], cell: -1, path: [], face: 1, run: 0, ...o });
  const keyOf = (P) => P.sight + P.radius + P.hills;
  function recount(S, P) { S.key = keyOf(P); S.count.fill(0); S.known.fill(0); for (const u of [...S.ours, ...S.foes]) { u.seen = []; u.cell = -1; look(S, u, P); } }

  define('fog-of-war-and-line-of-sight', {
    h: H,
    hint: 'Click or hold where the scout should go. Dark is never seen, dim is remembered, bright is seen now. Guards on the hill shoot from out of sight, and so can any guard with the one-sided rule.',
    play: { controls: 'click or hold to walk, or arrow keys', tap: 'steer' },
    params: [
      { k: 'sight', label: 'Sight', type: 'select', options: SIGHTS, v: 'Shadowcasting' },
      { k: 'radius', label: 'Sight radius', min: 3, max: 9, step: 1, v: 6, unit: 'cells' },
      { k: 'hills', label: 'High ground hides', type: 'bool', v: true },
      { k: 'smooth', label: 'Smooth edges', type: 'bool', v: true },
    ],
    init(P) {
      const S = { t: 0, count: new Int16Array(SIZE), known: new Uint8Array(SIZE), shade: new Float32Array(SIZE).fill(1), stop: 0, arrows: [], bits: [], hit: 0, unseen: 0,
        ours: [unit(5, 7, { ours: true }), unit(2, 2, { ours: true, post: true })],
        foes: [unit(26, 3, { beat: [[25, 3], [28, 4]] }), unit(18, 4, { beat: [[18, 3], [18, 15]] }), unit(24, 15, { beat: [[28, 16], [20, 14]] }), unit(13, 4, { beat: [[13, 4], [12, 5]] })] };
      S.foes.forEach((f, i) => { f.leg = 0; f.reload = 0.5 + i * 0.3; f.show = 0; }); recount(S, P); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; if (S.key !== keyOf(P)) recount(S, P); const scout = S.ours[0], speed = dt * 4.1; S.moving = false;
      if (I.auto) {
        if (!scout.path.length) { const [x, y] = TOUR[S.stop % TOUR.length]; if (S.stop && S.stop % TOUR.length === 0) { S.known.fill(0); for (const u of S.ours) u.cell = -1, look(S, u, P); } S.stop++; walkTo(scout, x, y); }
      } else {
        // A press also holds an arrow key for demos that steer, and here the press already names the place.
        const dir = (a, b) => (I.mouse.down ? 0 : (I.keys.has(a[0]) || I.keys.has(a[1]) ? 1 : 0) - (I.keys.has(b[0]) || I.keys.has(b[1]) ? 1 : 0)), dx = dir(['ArrowRight', 'KeyD'], ['ArrowLeft', 'KeyA']), dy = dir(['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW']);
        if (dx || dy) { scout.path = []; const k = speed / Math.hypot(dx, dy), nx = scout.x + dx * k, ny = scout.y + dy * k, pad = 0.32; if (dx) scout.face = dx; const free = (x, y) => ![[-pad, -pad], [pad, -pad], [-pad, pad], [pad, pad]].some(([a, b]) => closed(Math.floor(x + a), Math.floor(y + b))); if (free(nx, scout.y)) scout.x = nx; if (free(scout.x, ny)) scout.y = ny; scout.run += 0.16; S.moving = true; }
        else if (I.mouse.down || I.mouse.clicked) { const x = clamp(Math.floor(I.mouse.x / CELL), 0, COLS - 1), y = clamp(Math.floor(I.mouse.y / CELL), 0, ROWS - 1), goal = y * COLS + x; if (I.mouse.clicked || S.goal !== goal) { S.goal = goal; if (!closed(x, y)) walkTo(scout, x, y); } }
      }
      if (scout.path.length) { S.moving = true; step(scout, speed); }
      for (const f of S.foes) { if (!f.path.length) walkTo(f, ...f.beat[f.leg++ % 2]); step(f, dt * 1.5); look(S, f, P); }
      look(S, scout, P); S.hit = Math.max(0, S.hit - dt * 4); S.unseen = Math.max(0, S.unseen - dt);
      const home = scout.cell;
      for (const f of S.foes) {
        f.visible = S.count[f.cell] > 0; f.show += ((f.visible ? 1 : 0) - f.show) * (1 - Math.exp(-12 * dt)); f.aims = f.seen.includes(home); f.reload -= dt;
        if (f.aims && f.reload <= 0) { f.reload = 1.5; S.arrows.push({ x: f.x * CELL, y: f.y * CELL - 8, dark: !f.visible }); }
      }
      const tx = scout.x * CELL, ty = scout.y * CELL - 8;
      for (const a of S.arrows) { const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy); a.turn = Math.atan2(dy, dx); if (d < 8) { a.done = true; S.hit = 1; if (a.dark) S.unseen = 1.3; U.fx.add(S.bits, tx, ty, 7, { color: a.dark ? '#ff6a58' : '#ffe9a8', speed: 90, r: 2.4, g: 120 }); } else { a.x += dx / d * 250 * dt; a.y += dy / d * 250 * dt; } }
      S.arrows = S.arrows.filter((a) => !a.done); U.fx.step(S.bits, dt);
      const quick = 1 - Math.exp(-9 * dt); for (let i = 0; i < SIZE; i++) S.shade[i] += ((S.count[i] > 0 ? 0 : S.known[i] ? 0.56 : 1) - S.shade[i]) * quick;
    },
    draw(c, S, P) {
      if (!valley) paint(); c.drawImage(valley, 0, 0, W, H); const [scout, post] = S.ours;
      const shadow = (u) => { c.fillStyle = 'rgba(30,50,30,0.35)'; c.beginPath(); c.ellipse(u.x * CELL, u.y * CELL + 7, 10, 4, 0, 0, TAU); c.fill(); };
      const px = post.x * CELL, py = post.y * CELL; c.fillStyle = 'rgba(30,50,30,0.35)'; c.fillRect(px - 8, py + 5, 24, 6); c.fillStyle = '#a9794f'; c.fillRect(px - 8, py - 16, 16, 25); c.fillStyle = '#8a5f3d'; c.fillRect(px + 3, py - 16, 5, 25); c.fillStyle = '#4fa7c4'; c.beginPath(); c.moveTo(px - 13, py - 15); c.lineTo(px, py - 31); c.lineTo(px + 13, py - 15); c.fill(); c.fillStyle = '#ffe9a8'; c.fillRect(px - 3, py - 11, 6, 7);
      const goal = scout.path[scout.path.length - 1]; if (goal) { c.fillStyle = 'rgba(255,255,255,0.75)'; for (let k = 1; k < scout.path.length - 1; k += 2) U.circle(c, scout.path[k][0] * CELL, scout.path[k][1] * CELL, 2); }
      for (const f of S.foes) if (f.show > 0.02) { c.save(); c.globalAlpha = f.show; shadow(f); U.hero(c, f.x * CELL, f.y * CELL + 8, { h: 30, kind: 'brute', color: '#e4553f', face: f.face, run: f.run }); c.restore(); }
      fog(c, S, P);
      shadow(scout); U.hero(c, scout.x * CELL, scout.y * CELL + 8, { h: 34, color: '#4fc3e8', face: scout.face, run: S.moving ? scout.run : undefined, hurt: S.hit > 0.4 });
      c.lineWidth = 1.5; c.setLineDash([3, 6]); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(scout.x * CELL, scout.y * CELL, (P.radius + 0.35) * CELL, 0, TAU); c.stroke(); c.setLineDash([]); c.lineWidth = 1;
      if (goal) { c.strokeStyle = '#fff'; c.lineWidth = 2; U.circle(c, goal[0] * CELL, goal[1] * CELL, 6 + Math.sin(S.t * 6) * 1.5, null, '#fff'); c.lineWidth = 1; }
      for (const f of S.foes) if (f.visible) { const x = f.x * CELL, y = f.y * CELL - 33; c.fillStyle = '#fffdf2'; c.beginPath(); c.moveTo(x - 10, y); c.quadraticCurveTo(x, y - 11, x + 10, y); c.quadraticCurveTo(x, y + 11, x - 10, y); c.fill(); if (f.aims) U.circle(c, x, y, 3.8, '#d8382c'); else { c.strokeStyle = '#6a6480'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 7, y + 5); c.lineTo(x + 7, y - 5); c.stroke(); c.lineWidth = 1; } }
      for (const a of S.arrows) { c.save(); c.translate(a.x, a.y); c.rotate(a.turn); c.strokeStyle = a.dark ? '#ff6a58' : '#fff0c0'; c.lineWidth = 3; c.beginPath(); c.moveTo(-11, 0); c.lineTo(5, 0); c.stroke(); c.fillStyle = c.strokeStyle; c.beginPath(); c.moveTo(11, 0); c.lineTo(3, -5); c.lineTo(3, 5); c.fill(); c.restore(); }
      for (const p of S.bits) { c.globalAlpha = clamp(p.life / p.max, 0, 1); U.circle(c, p.x, p.y, p.r, p.color); } c.globalAlpha = 1;
      if (S.unseen > 0) { const x = clamp(scout.x * CELL, 66, W - 66), y = Math.max(20, scout.y * CELL - 42); c.globalAlpha = Math.min(1, S.unseen * 3); c.fillStyle = '#c8362b'; c.beginPath(); c.roundRect(x - 54, y - 14, 108, 21, 10); c.fill(); U.text(c, 'Unseen shooter', x, y + 1, '#fff', 12.5, 'center'); c.globalAlpha = 1; }
    },
  });
})();
