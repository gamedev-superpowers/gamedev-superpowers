// Paintball in a hedge garden, seen twice: what the server holds to be true, and what a cheater's changed client shows.
// The cheater always tries the same three things. Each check the server takes over makes one of them worthless.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp } = U, W = U.W;
  const N = 10, ROWS = 7, CELL = 32, SIZE = N * CELL, TALL = ROWS * CELL, TOP = 28, H = TALL + TOP * 2; // flat enough for a phone to put one garden under the other
  const MAP = ['##########', '....#.....', '.##.##.##.', '.#......#.', '...##.#...', '.#.#..#.#.', '......#...']; // the hedge along the top leaves room for the heads of the robots in the first row
  const wall = (cx, cy) => cx < 0 || cy < 0 || cx >= N || cy >= ROWS || MAP[cy][cx] === '#';
  const cell = (v) => clamp(Math.floor(v / CELL), 0, N - 1), mid = (c) => (c + 0.5) * CELL;
  const OPEN = []; for (let y = 0; y < ROWS; y++) for (let x = 0; x < N; x++) if (!wall(x, y)) OPEN.push([x, y]);

  const WALK = 42, LEGAL = WALK * 1.15, CHEAT = 2.8; // px a second; the server leaves 15% for lag
  const RELOAD = 0.65, RAPID = 0.11, RANGE = 150, AHEAD = 0.4, ROUND = 4.5; // seconds and px
  const STAGES = ['One by one', 'Nothing', 'Moves', 'Moves and shots', 'Also what is sent'];
  const SAYS = ['It believes everything', 'It checks moves', 'It checks moves, shots', 'It also hides the unseen'];
  const COLORS = ['#4aa8ff', '#ffb829', '#a07bff', '#25c2a0'];

  // Breadth first from the goal, so every cell knows its next step.
  const dist = new Int16Array(N * N), queue = new Int16Array(N * N), STEP = [1, 0, -1, 0, 0, 1, 0, -1];
  function next(ax, ay, bx, by) {
    const from = ay * N + ax, goal = by * N + bx; if (from === goal) return null;
    dist.fill(-1); dist[goal] = 0; queue[0] = goal; let head = 0, tail = 1;
    while (head < tail && dist[from] < 0) { const c = queue[head++], x = c % N, y = (c / N) | 0; for (let k = 0; k < 8; k += 2) { const nx = x + STEP[k], ny = y + STEP[k + 1]; if (!wall(nx, ny) && dist[ny * N + nx] < 0) { dist[ny * N + nx] = dist[c] + 1; queue[tail++] = ny * N + nx; } } }
    for (let k = 0; k < 8; k += 2) { const nx = ax + STEP[k], ny = ay + STEP[k + 1]; if (!wall(nx, ny) && dist[ny * N + nx] === dist[from] - 1) return [nx, ny]; }
    return null;
  }
  function walk(a, tx, ty, far) {
    const ax = cell(a.x), ay = cell(a.y), step = next(ax, ay, cell(tx), cell(ty)), gx = step ? mid(step[0]) : tx, gy = step ? mid(step[1]) : ty;
    let dx = gx - a.x, dy = gy - a.y;
    // Round a corner through the middle of the cell, or the body cuts through the hedge.
    if (step && step[0] !== ax && Math.abs(a.y - mid(ay)) > 2) { dx = 0; dy = mid(ay) - a.y; } else if (step && step[1] !== ay && Math.abs(a.x - mid(ax)) > 2) { dy = 0; dx = mid(ax) - a.x; }
    const d = Math.hypot(dx, dy); if (d < 1) return false;
    const k = Math.min(far, d) / d; a.x += dx * k; a.y += dy * k; if (Math.abs(dx) > 1) a.face = Math.sign(dx); a.run += far * 0.16; return true;
  }
  const sees = (ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 5); for (let k = 1; k < n; k++) if (wall(Math.floor((ax + (bx - ax) * k / n) / CELL), Math.floor((ay + (by - ay) * k / n) / CELL))) return false; return true; };
  const soon = (a, e) => sees(a.x, a.y, e.x, e.y) || sees(a.x, a.y, clamp(e.x + e.vx * AHEAD, 4, SIZE - 4), clamp(e.y + e.vy * AHEAD, 4, TALL - 4)) || sees(clamp(a.x + a.vx * AHEAD, 4, SIZE - 4), clamp(a.y + a.vy * AHEAD, 4, TALL - 4), e.x, e.y);

  // ------------------------------------------------ the two gardens, painted once
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.scale(2, 2); paint(x); return c; };
  let art = null;
  function paintArt() {
    const lawn = canvas(SIZE, TALL, (c) => {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < N; x++) { c.fillStyle = (x + y) % 2 ? '#b9dd83' : '#aed577'; c.fillRect(x * CELL, y * CELL, CELL, CELL); }
      for (let k = 0; k < 260; k++) { const x = U.hash(k, 1) * SIZE, y = U.hash(k, 2) * TALL; c.fillStyle = k % 9 ? 'rgba(74,128,54,.28)' : ['#fff', '#ffe27a', '#ffc2d6'][k % 3]; c.fillRect(x, y, k % 9 ? 1.5 : 2.6, k % 9 ? 4 : 2.6); }
      c.fillStyle = 'rgba(38,82,52,.32)'; for (const row of MAP.keys()) for (let x = 0; x < N; x++) if (wall(x, row)) c.fillRect(x * CELL + 5, row * CELL + 12, CELL, CELL - 4);
    });
    // One strip for each row, so a robot can stand in front of one hedge and behind the next.
    const rows = MAP.map((_, y) => canvas(SIZE, CELL + 14, (c) => {
      for (let x = 0; x < N; x++) if (wall(x, y)) {
        const px = x * CELL, below = wall(x, y + 1) && y + 1 < ROWS;
        c.fillStyle = '#2f7a48'; c.fillRect(px, 14, CELL, CELL);
        const g = c.createLinearGradient(0, 0, 0, CELL); g.addColorStop(0, '#6cc26a'); g.addColorStop(1, '#4fa95a'); c.fillStyle = g; c.fillRect(px, 0, CELL, below ? CELL + 14 : CELL);
        for (let k = 0; k < 16; k++) { const lx = px + 3 + U.hash(k, x, y) * (CELL - 6), ly = 3 + U.hash(x, k, y + 9) * (CELL - 7); U.circle(c, lx, ly, 2.4, k % 2 ? 'rgba(165,226,130,.55)' : 'rgba(34,104,60,.35)'); }
        if (!below) for (let k = 0; k < 6; k++) U.circle(c, px + 3 + k * 5.2, CELL + 5 + (k % 2) * 4, 2.2, 'rgba(20,70,42,.5)');
      }
    }));
    const plan = canvas(SIZE, TALL, (c) => {
      c.fillStyle = '#12305e'; c.fillRect(0, 0, SIZE, TALL); c.strokeStyle = 'rgba(150,200,255,.13)'; c.lineWidth = 1;
      for (let k = 0; k <= SIZE; k += 16) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, TALL); c.moveTo(0, k); c.lineTo(SIZE, k); c.stroke(); }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < N; x++) if (wall(x, y)) {
        const px = x * CELL, py = y * CELL; c.save(); c.beginPath(); c.rect(px, py, CELL, CELL); c.clip(); c.fillStyle = '#1d4583'; c.fillRect(px, py, CELL, CELL);
        c.strokeStyle = 'rgba(160,208,255,.3)'; c.beginPath(); for (let k = -CELL; k < CELL; k += 8) { c.moveTo(px + k, py + CELL); c.lineTo(px + k + CELL, py); } c.stroke(); c.restore();
        c.strokeStyle = '#a9d2ff'; c.lineWidth = 1.6; c.beginPath(); for (const [dx, dy, a, b, e, f] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) if (!wall(x + dx, y + dy)) { c.moveTo(px + a * CELL, py + b * CELL); c.lineTo(px + e * CELL, py + f * CELL); } c.stroke();
      }
    });
    art = { lawn, rows, plan };
  }

  const pick = (S) => OPEN[Math.floor(S.random() * OPEN.length)];
  const clear = (S) => { S.hits = 0; S.clock = 0; S.stains.length = 0; };
  function init() {
    const S = { t: 0, stage: 0, turn: 0, clock: 0, hits: 0, random: U.rng(7), shots: [], fx: [], stains: [], lit: new Float32Array(180), crumbs: [], fix: 0, pull: 0, back: null, refused: 0, sent: 0, goal: [4, 5],
      me: { x: mid(5), y: mid(4), vx: 0, vy: 0, run: 0, face: 1 }, ghost: { x: mid(5), y: mid(4), run: 0, face: 1, load: 0 }, foes: [] };
    [[7, 3], [2, 1], [0, 5], [8, 6]].forEach(([x, y], k) => S.foes.push({ x: mid(x), y: mid(y), vx: 0, vy: 0, run: k, face: 1, goal: pick(S), out: 0, color: COLORS[k], known: true, load: 0 }));
    return S;
  }

  function update(S, dt, P, I) {
    S.t += dt; S.clock += dt; const auto = P.checks === STAGES[0];
    if (auto && S.clock > ROUND) S.turn = (S.turn + 1) % 4;
    const stage = auto ? S.turn : STAGES.indexOf(P.checks) - 1;
    if (stage !== S.stage || (auto && S.clock > ROUND)) { S.stage = stage; clear(S); }
    const { me, ghost } = S;
    for (const e of S.foes) {
      if (e.out > 0) { e.out -= dt; if (e.out <= 0) { let best = pick(S); for (let k = 0; k < 6; k++) { const c = pick(S); if (Math.hypot(mid(c[0]) - me.x, mid(c[1]) - me.y) > Math.hypot(mid(best[0]) - me.x, mid(best[1]) - me.y)) best = c; } e.x = mid(best[0]); e.y = mid(best[1]); e.goal = pick(S); } continue; }
      const x = e.x, y = e.y; if (!walk(e, mid(e.goal[0]), mid(e.goal[1]), WALK * dt)) e.goal = pick(S);
      if (dt > 0) { e.vx = (e.x - x) / dt; e.vy = (e.y - y) / dt; }
      e.known = S.stage < 3 || soon(me, e);
    }
    // What the cheater wants: the nearest robot the client was told about, or wherever the visitor points.
    let near = null, best = 1e9; for (const e of S.foes) if (e.out <= 0 && e.known) { const d = Math.hypot(e.x - ghost.x, e.y - ghost.y); if (d < best) { best = d; near = e; } }
    let tx = mid(S.goal[0]), ty = mid(S.goal[1]), go = true; const key = (a, b) => I.keys.has(a) || I.keys.has(b), kx = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA'), ky = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW');
    if (I.auto) { if (near) { tx = near.x; ty = near.y; go = best > 62 || !sees(ghost.x, ghost.y, tx, ty); } else if (Math.hypot(ghost.x - tx, ghost.y - ty) < 6) S.goal = pick(S); }
    // A press also holds an arrow key, so the pointer is asked first.
    else if (I.mouse.down) { tx = clamp(I.mouse.x % SIZE, 0, SIZE - 1); ty = clamp(I.mouse.y - TOP, 0, TALL - 1); if (wall(cell(tx), cell(ty))) { let close = 1e9; const px = tx, py = ty; for (const [x, y] of OPEN) { const d = Math.hypot(mid(x) - px, mid(y) - py); if (d < close) { close = d; tx = mid(x); ty = mid(y); } } } }
    else if (kx || ky) { const cx = cell(ghost.x), cy = cell(ghost.y), nx = cx + kx, ny = cy + ky; if (kx && !wall(nx, cy)) { tx = mid(nx); ty = mid(cy); } else if (ky && !wall(cx, ny)) { tx = mid(cx); ty = mid(ny); } else go = false; }
    else go = false;
    if (go) { walk(ghost, tx, ty, WALK * CHEAT * dt); S.crumbs.push(ghost.x, ghost.y); if (S.crumbs.length > 800) S.crumbs.splice(0, 2); }
    // The server walks the claimed path, no faster than a robot can, and now and then tells the client where it really is.
    const ox = me.x, oy = me.y; let budget = S.stage ? LEGAL * dt : Infinity, k = 0;
    while (k < S.crumbs.length && budget > 0) { const dx = S.crumbs[k] - me.x, dy = S.crumbs[k + 1] - me.y, d = Math.hypot(dx, dy); if (d > budget) { me.x += dx / d * budget; me.y += dy / d * budget; break; } me.x = S.crumbs[k]; me.y = S.crumbs[k + 1]; budget -= d; k += 2; }
    S.crumbs.splice(0, k); if (Math.abs(me.x - ox) > 0.05) me.face = Math.sign(me.x - ox); const moved = Math.hypot(me.x - ox, me.y - oy); me.run += Math.min(moved, 2) * 0.16; if (dt > 0) { me.vx = clamp((me.x - ox) / dt, -130, 130); me.vy = clamp((me.y - oy) / dt, -130, 130); }
    S.fix += dt; S.pull = Math.max(0, S.pull - dt * 2.4);
    if (S.fix > 0.55) { S.fix = 0; if (S.stage && Math.hypot(ghost.x - me.x, ghost.y - me.y) > 10) { S.back = [ghost.x, ghost.y, me.x, me.y]; S.pull = 1; ghost.x = me.x; ghost.y = me.y; S.crumbs.length = 0; } }
    // The client fires as often as it likes. The server keeps its own clock for the gun.
    ghost.load -= dt; me.load = (me.load || 0) - dt; S.refused = Math.max(0, S.refused - dt * 3);
    let aim = null, reach = RANGE; for (const e of S.foes) if (e.out <= 0) { const d = Math.hypot(e.x - me.x, e.y - me.y); if (d < reach && sees(me.x, me.y, e.x, e.y)) { reach = d; aim = e; } }
    if (aim && ghost.load <= 0) {
      ghost.load = RAPID; const ok = S.stage < 2 || me.load <= 0; if (ok) me.load = RELOAD; else S.refused = 1;
      const a = Math.atan2(aim.y - me.y, aim.x - me.x) + (S.random() - 0.5) * 0.5; me.face = ghost.face = Math.cos(a) < 0 ? -1 : 1;
      S.shots.push({ x: me.x, y: me.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, ok, life: ok ? 1 : 0.16 });
    }
    for (let i = S.shots.length - 1; i >= 0; i--) {
      const b = S.shots[i]; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; let gone = b.life <= 0 || wall(Math.floor(b.x / CELL), Math.floor(b.y / CELL));
      if (b.ok && !gone) for (const e of S.foes) if (e.out <= 0 && Math.hypot(e.x - b.x, e.y - b.y) < 12) { e.out = 1.1; S.hits++; gone = true; U.fx.add(S.fx, e.x, e.y - 10, 16, { color: '#ff4f8b', speed: 110, life: 0.5, r: 3, g: 160 }); S.stains.push([e.x, e.y, S.random()]); if (S.stains.length > 24) S.stains.shift(); break; }
      if (gone) S.shots.splice(i, 1);
    }
    U.fx.step(S.fx, dt);
    for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2, cx = Math.cos(a) * 4, cy = Math.sin(a) * 4; let x = me.x, y = me.y; while (!wall(Math.floor(x / CELL), Math.floor(y / CELL))) { x += cx; y += cy; } S.lit[i * 2] = x; S.lit[i * 2 + 1] = y; }
  }

  const robot = (ctx, a, color, h = 34) => { ctx.fillStyle = 'rgba(20,50,40,.28)'; ctx.beginPath(); ctx.ellipse(a.x, a.y + 8, 11, 4, 0, 0, 7); ctx.fill(); U.hero(ctx, a.x, a.y + 9, { h, color, face: a.face, run: a.run }); };
  const splash = (ctx, [x, y, r]) => { ctx.fillStyle = 'rgba(255,79,139,.75)'; for (let k = 0; k < 7; k++) { const a = r * 9 + k * 0.9, d = k ? 6 + (k % 3) * 3 : 0; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d, y + 6 + Math.sin(a) * d * 0.6, k ? 2.6 : 7, k ? 2 : 4.6, 0, 0, 7); ctx.fill(); } };
  const outline = (ctx, lit) => { ctx.beginPath(); for (let i = 0; i < lit.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](lit[i], lit[i + 1]); ctx.closePath(); };

  function server(ctx, S) {
    ctx.drawImage(art.plan, 0, 0, SIZE, TALL);
    const { me, ghost } = S; outline(ctx, S.lit); ctx.fillStyle = 'rgba(140,205,255,.17)'; ctx.fill();
    for (const e of S.foes) if (e.out <= 0) {
      if (e.known) { ctx.strokeStyle = S.stage < 3 && !sees(me.x, me.y, e.x, e.y) ? '#ff8fb5' : '#8ff0c0'; ctx.lineWidth = 1.6; ctx.setLineDash([3, 5]); ctx.lineDashOffset = S.t * 30; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(me.x, me.y); ctx.stroke(); ctx.setLineDash([]); }
      U.circle(ctx, e.x, e.y, 10, e.color); ctx.lineWidth = 2; U.circle(ctx, e.x, e.y, 10, null, '#eaf5ff');
      if (!e.known) { ctx.strokeStyle = '#eaf5ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y - 2.5, 5, 0.35, Math.PI - 0.35); ctx.stroke(); }
    }
    for (const b of S.shots) if (b.ok) U.circle(ctx, b.x, b.y, 3.4, '#ff7fac');
    if (S.stage && Math.hypot(ghost.x - me.x, ghost.y - me.y) > 8) { ctx.setLineDash([3, 3]); ctx.lineWidth = 1.6; U.circle(ctx, ghost.x, ghost.y, 10, 'rgba(255,79,139,.15)', '#ff8fb5'); ctx.setLineDash([]); }
    U.circle(ctx, me.x, me.y, 12, '#ff4f8b'); ctx.lineWidth = 2.4; U.circle(ctx, me.x, me.y, 12, null, '#fff');
    if (S.refused > 0) { ctx.globalAlpha = S.refused; ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(me.x - 5, me.y - 5); ctx.lineTo(me.x + 5, me.y + 5); ctx.moveTo(me.x + 5, me.y - 5); ctx.lineTo(me.x - 5, me.y + 5); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  function client(ctx, S) {
    ctx.drawImage(art.lawn, 0, 0, SIZE, TALL); for (const s of S.stains) splash(ctx, s);
    const { me, ghost } = S, far = cell(ghost.y);
    for (let y = 0; y < ROWS; y++) {
      for (const e of S.foes) if (e.out <= 0 && e.known && cell(e.y) === y) robot(ctx, e, e.color);
      if (far === y) robot(ctx, ghost, '#ff4f8b', 38);
      ctx.drawImage(art.rows[y], 0, y * CELL - 14, SIZE, CELL + 14);
    }
    // Shade all that this player has no right to see.
    ctx.fillStyle = 'rgba(22,46,74,.46)'; outline(ctx, S.lit); ctx.rect(0, 0, SIZE, TALL); ctx.fill('evenodd');
    U.hero(ctx, ghost.x, ghost.y + 9, { h: 38, color: '#ff4f8b', face: ghost.face, run: ghost.run });
    for (const e of S.foes) if (e.out <= 0 && e.known && !sees(me.x, me.y, e.x, e.y)) {
      U.hero(ctx, e.x, e.y + 9, { h: 34, color: e.color, face: e.face, run: e.run }); if (S.stage === 3) continue;
      ctx.strokeStyle = '#ff2f6e'; ctx.lineWidth = 2.4; const q = 4 * Math.sin(S.t * 7) * 0.4, l = e.x - 15 - q, t = e.y - 30 - q, w = 30 + q * 2, h = 44 + q * 2;
      ctx.beginPath(); for (const [x, y, sx, sy] of [[l, t, 1, 1], [l + w, t, -1, 1], [l, t + h, 1, -1], [l + w, t + h, -1, -1]]) { ctx.moveTo(x + sx * 9, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * 9); } ctx.stroke();
    }
    for (const b of S.shots) { ctx.globalAlpha = b.ok ? 1 : 0.5; U.circle(ctx, b.x, b.y - 8, 4, b.ok ? '#ff4f8b' : '#dfe6ea'); U.circle(ctx, b.x - 1, b.y - 9, 1.3, '#fff'); ctx.globalAlpha = 1; }
    for (const p of S.fx) { ctx.globalAlpha = clamp(p.life / p.max * 1.5, 0, 1); U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
    if (S.pull > 0 && S.back) { const [ax, ay, bx, by] = S.back; ctx.globalAlpha = S.pull; for (let k = 0; k < 4; k++) { const u = k / 4; U.hero(ctx, U.lerp(ax, bx, u), U.lerp(ay, by, u) + 9, { h: 38, color: '#ff4f8b', face: ghost.face, alpha: 0.5 * S.pull * (1 - u * 0.5) }); } U.arrow(ctx, ax, ay - 30, bx, by - 30, '#fff', 3); ctx.globalAlpha = 1; }
  }

  define('anti-cheat', {
    h: H,
    hint: 'The pink robot runs too fast, fires too fast and sees through hedges. Give the server one decision after another, and watch the same cheats stop working.',
    play: { controls: 'drag or arrow keys to run', tap: 'steer' },
    fidelity: 'model', modelNote: 'Both computers are simulated on this page, with no network between them. The checks are real: a speed limit, a clock for the gun, and a line of sight test that looks 0.4 seconds ahead.',
    params: [{ k: 'checks', label: 'The server checks', type: 'select', options: STAGES, v: STAGES[0] }],
    init, update,
    draw(ctx, S) {
      U.clear(ctx, H); if (!art) paintArt();
      U.pair(ctx, H, [
        { label: 'The server', verdict: SAYS[S.stage], verdictGood: S.stage === 3, caption: 'The server keeps the only copy that counts.' },
        { label: 'The cheater\'s screen', verdict: `Robots hit: ${S.hits}`, verdictGood: S.stage === 3, caption: 'The shade covers what an honest player could not see.' },
      ], (c, w, top, base, i) => { c.save(); c.translate(0, top); c.beginPath(); c.rect(0, 0, SIZE, TALL); c.clip(); (i ? client : server)(c, S); c.restore(); });
    },
  });
})();
