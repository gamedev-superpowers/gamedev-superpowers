// Buttons sewn on linen. The board looks for a possible swap after every move and shuffles when there is none. Beside
// it a bot plays the same level again and again, with and without that check, and the wins are counted.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 372, TAU = Math.PI * 2;
  const N = 6, CELL = 52, BX = 26, BY = 30, GOAL = 60, GAMES = 100;
  const COLORS = [['#f0604d', '#a8322a'], ['#f6bd35', '#b27a0c'], ['#2fa79b', '#14645f'], ['#4d7fe0', '#27479b'], ['#a56bd6', '#643693'], ['#f58fb4', '#b64a74'], ['#8bbd4a', '#4f7a20']];

  // ---- the game itself, the same for the board you see and for the bot
  const same = (b, i, j) => b[i] && b[j] && b[i].c === b[j].c;
  function lined(b, i) {
    const x = i % N, y = (i / N) | 0; let l = x, r = x, u = y, d = y;
    while (l > 0 && same(b, i, y * N + l - 1)) l--; while (r < N - 1 && same(b, i, y * N + r + 1)) r++;
    while (u > 0 && same(b, i, (u - 1) * N + x)) u--; while (d < N - 1 && same(b, i, (d + 1) * N + x)) d++;
    return r - l > 1 || d - u > 1;
  }
  const swap = (b, i, j) => { const k = b[i]; b[i] = b[j]; b[j] = k; };
  function legal(b) {
    const out = [];
    for (let i = 0; i < N * N; i++) for (const j of [i % N < N - 1 ? i + 1 : -1, i + N < N * N ? i + N : -1]) { if (j < 0) continue; swap(b, i, j); if (lined(b, i) || lined(b, j)) out.push([i, j]); swap(b, i, j); }
    return out;
  }
  function runs(b) {
    const out = [];
    for (const [step, turn] of [[1, N], [N, 1]]) for (let k = 0; k < N; k++) for (let a = 0; a < N;) { let e = a + 1; while (e < N && same(b, k * turn + a * step, k * turn + e * step)) e++; if (e - a > 2) out.push(Array.from({ length: e - a }, (_, q) => k * turn + (a + q) * step)); a = e; }
    return out;
  }
  // four in a line leave a sewn button behind, and that one takes its whole row when it goes
  function clear(b, lines, moved) {
    const gone = new Set(lines.flat()), rows = [], keep = [];
    for (const i of gone) if (b[i].sewn) { const y = (i / N) | 0; if (!rows.includes(y)) { rows.push(y); for (let x = 0; x < N; x++) gone.add(y * N + x); } }
    for (const line of lines) if (line.length > 3) { const i = line.find((q) => moved.includes(q)) ?? line[line.length >> 1]; if (!b[i].sewn) { gone.delete(i); keep.push(i); } }
    for (const i of keep) b[i].sewn = true;
    return { gone: [...gone], rows };
  }
  function fall(b, rng, colors) {
    for (let x = 0; x < N; x++) { let to = N - 1, fresh = 0; for (let y = N - 1; y >= 0; y--) { const p = b[y * N + x]; if (p) { b[y * N + x] = null; b[to-- * N + x] = p; } } while (to >= 0) b[to-- * N + x] = { c: Math.floor(rng() * colors), sewn: false, x, y: -1.2 - fresh++, s: 1, v: 0 }; }
  }
  function fill(rng, colors) {
    for (;;) { const b = []; for (let i = 0; i < N * N; i++) { let c; do c = Math.floor(rng() * colors); while ((i % N > 1 && b[i - 1].c === c && b[i - 2].c === c) || (i >= 2 * N && b[i - N].c === c && b[i - 2 * N].c === c)); b.push({ c, sewn: false, x: i % N, y: (i / N) | 0, s: 1, v: 0 }); } if (legal(b).length) return b; }
  }
  function mix(b, rng, colors) {
    for (let k = 0; k < 300; k++) { for (let i = N * N - 1; i > 0; i--) swap(b, i, Math.floor(rng() * (i + 1))); if (!runs(b).length && legal(b).length) return b; }
    return fill(rng, colors);
  }
  function play(seed, colors, moves, check) {
    const rng = U.rng(seed); let b = fill(rng, colors), score = 0, dead = 0;
    for (let m = 0; m < moves; m++) {
      let can = legal(b); if (!can.length) { dead ||= m; if (!check) break; b = mix(b, rng, colors); can = legal(b); }
      const pair = can[Math.floor(rng() * can.length)]; swap(b, ...pair);
      for (let lines = runs(b), first = pair; lines.length; lines = runs(b), first = []) { const { gone } = clear(b, lines, first); score += gone.length; for (const i of gone) b[i] = null; fall(b, rng, colors); }
      if (score >= GOAL) return { win: true, dead };
    }
    return { win: false, dead: dead || (legal(b).length ? 0 : moves) };
  }

  function start(S, P, auto) {
    // with nobody playing, take a deal that runs dry soon, because that is what there is to see
    let seed = S.seed + 1; if (auto) for (let k = 0; k < 40; k++) { const { dead } = play(seed + k, P.colors, 6, false); if (dead > 0 && dead < 4) { seed += k; break; } }
    S.seed = seed; S.rng = U.rng(seed); S.board = fill(S.rng, P.colors); S.board.forEach((p) => { p.y -= N + 1 + (p.x * 0.35); }); S.can = legal(S.board); S.score = 0; S.moves = P.moves; S.state = 'fall'; S.age = 0; S.pick = -1; S.chain = 0; S.rows = []; S.said = null; S.grey = 0;
  }
  function settle(S, P) {
    S.can = legal(S.board); S.chain = 0; S.age = 0; S.moved = [];
    if (S.score >= GOAL) { S.state = 'end'; S.said = 'Level won'; S.good = true; } else if (S.moves <= 0) { S.state = 'end'; S.said = 'Out of moves'; S.good = false; } else if (!S.can.length) S.state = 'search'; else S.state = 'idle';
  }
  function go(S, i, j) { swap(S.board, i, j); S.moved = [i, j]; S.good = lined(S.board, i) || lined(S.board, j); S.state = 'swap'; S.age = 0; S.pick = -1; }

  const sprites = [], path = (c, k, r) => {
    c.beginPath(); if (k === 0) c.arc(0, 0, r, 0, TAU); else if (k === 2) c.roundRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8, r * 0.38);
    else for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU - Math.PI / 2, q = a + Math.PI / 2, n = { 1: 5, 3: 6, 4: 3, 5: 4, 6: 8 }[k], sw = { 1: 0.15, 3: 0.11, 4: 0.13, 5: 0.14, 6: 0.05 }[k], d = r * (0.99 - sw + sw * Math.cos(q * n)) * (k === 4 ? 1.1 : 1.02); c.lineTo(Math.cos(a) * d, Math.sin(a) * d + (k === 4 ? r * 0.1 : 0)); }
    c.closePath();
  };
  function sprite(k, grey) {
    const id = k + (grey ? 10 : 0); if (sprites[id]) return sprites[id];
    const o = document.createElement('canvas'); o.width = o.height = 120; const c = o.getContext('2d'); c.translate(60, 58); c.scale(2, 2); const [light, dark] = grey ? ['#b9b2ab', '#77706b'] : COLORS[k];
    c.shadowColor = 'rgba(50,25,45,.45)'; c.shadowBlur = 7; c.shadowOffsetY = 6; path(c, k, 21); c.fillStyle = dark; c.fill(); c.shadowColor = 'transparent';
    c.translate(0, -1.6); path(c, k, 21); c.fillStyle = light; c.fill(); path(c, k, 19.5); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; c.stroke();
    path(c, k, 14); c.fillStyle = 'rgba(30,10,40,.13)'; c.fill(); c.save(); c.translate(0, 1); path(c, k, 13); c.fillStyle = light; c.fill(); c.restore();
    c.fillStyle = dark; for (const [x, y] of [[-3.8, -3.8], [3.8, -3.8], [-3.8, 3.8], [3.8, 3.8]]) { c.beginPath(); c.arc(x, y + 1, 2.1, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(-9, -11, 4.6, 2.2, -0.7, 0, TAU); c.fill();
    return (sprites[id] = o);
  }
  let felt;
  function paint() {
    const o = document.createElement('canvas'); o.width = W * 2; o.height = H * 2; const c = o.getContext('2d'), r = U.rng(3); c.scale(2, 2);
    c.fillStyle = '#4b2f5c'; c.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { const x = r() * W, y = r() * H, a = r() * TAU; c.strokeStyle = r() < 0.5 ? 'rgba(255,220,255,.055)' : 'rgba(20,5,35,.10)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); c.stroke(); }
    const patch = (x, y, w, h, color) => { c.save(); c.shadowColor = 'rgba(20,5,30,.55)'; c.shadowBlur = 14; c.shadowOffsetY = 4; c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, 14); c.fill(); c.restore(); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 14); c.clip(); for (let k = 0; k < Math.max(w, h); k += 3) { c.fillStyle = `rgba(120,80,60,${0.03 + r() * 0.05})`; c.fillRect(x + k, y, 1, h); c.fillRect(x, y + k, w, 1); } c.restore(); c.strokeStyle = '#d9785f'; c.lineWidth = 2; c.setLineDash([7, 5]); c.beginPath(); c.roundRect(x + 5, y + 5, w - 10, h - 10, 10); c.stroke(); c.setLineDash([]); };
    patch(BX - 12, BY - 12, N * CELL + 24, N * CELL + 24, '#f4e6cd'); patch(366, 18, 258, 104, '#f4e6cd'); patch(366, 134, 258, 220, '#f4e6cd');
    for (let i = 0; i < N * N; i++) { c.fillStyle = (i + ((i / N) | 0)) % 2 ? 'rgba(150,95,80,.09)' : 'rgba(255,255,255,.28)'; c.beginPath(); c.roundRect(BX + (i % N) * CELL + 2, BY + ((i / N) | 0) * CELL + 2, CELL - 4, CELL - 4, 8); c.fill(); }
    return o;
  }

  define('match-three', {
    h: H,
    hint: 'Drag a button to its neighbor to line up three. Switch the check off and a board can run dry. Every dot is one game that a bot played.',
    play: { controls: 'drag a button to its neighbor', tap: 'steer' },
    fidelity: 'model', modelNote: 'The bot picks any legal swap at random, so it plays worse than a person. Its success rate is good for comparing levels, not for predicting players.',
    params: [
      { k: 'check', label: 'Shuffle when no move is left', type: 'bool', v: true },
      { k: 'colors', label: 'Colors', min: 4, max: 7, step: 1, v: 7, unit: '' },
      { k: 'moves', label: 'Moves in the level', min: 8, max: 30, step: 1, v: 16, unit: '' },
    ],
    init(P) { const S = { t: 0, seed: 1, tests: [[], []], colors: P.colors, limit: P.moves, bits: [], from: null }; start(S, P, true); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.age += dt; U.fx.step(S.bits, dt);
      if (S.colors !== P.colors || S.limit !== P.moves) { S.colors = P.colors; S.limit = P.moves; S.tests = [[], []]; start(S, P, I.auto); }
      for (let stop = performance.now() + 1.5; performance.now() < stop;) { const list = S.tests[0].length <= S.tests[1].length ? 0 : 1, { length } = S.tests[list]; if (length >= GAMES) break; S.tests[list].push(play(9000 + length, P.colors, P.moves, list === 1)); }
      const { board: b } = S; let still = true;
      for (let i = 0; i < N * N; i++) {
        const p = b[i]; if (!p) continue; const x = i % N, y = (i / N) | 0;
        if (S.state === 'fall') { p.x = x; p.v += 46 * dt; p.y += p.v * dt; if (p.y >= y) { p.y = y; p.v = p.v > 5 ? -p.v * 0.16 : 0; if (p.v) still = false; } else still = false; }
        else { const q = 1 - Math.exp(-dt * (S.state === 'mix' ? 6 : 20)); p.x = lerp(p.x, x, q); p.y = lerp(p.y, y, q); }
      }
      const { state, age } = S, m = I.mouse;
      if (state === 'fall' && still) { const lines = runs(b); if (lines.length) { S.lines = lines; S.state = 'clear'; S.age = 0; S.chain++; } else settle(S, P); }
      else if (state === 'swap' && age > 0.2) { if (S.good) { S.moves--; S.lines = runs(b); S.state = 'clear'; S.chain = 1; } else { swap(b, ...S.moved); S.state = 'back'; } S.age = 0; }
      else if (state === 'back' && age > 0.2) { S.state = 'idle'; S.age = 0; }
      else if (state === 'clear') {
        if (!S.gone) { const { gone, rows } = clear(b, S.lines, S.moved || []); S.gone = gone; S.rows = rows; S.score += gone.length; S.moved = []; for (const i of gone) U.fx.add(S.bits, BX + (i % N + 0.5) * CELL, BY + (((i / N) | 0) + 0.5) * CELL, 5, { color: COLORS[b[i].c][0], speed: 130, life: 0.5, r: 2.6, g: 300 }); }
        for (const i of S.gone) b[i].s = Math.max(0, 1 - age / 0.22);
        if (age > 0.24) { for (const i of S.gone) b[i] = null; S.gone = null; fall(b, S.rng, P.colors); S.state = 'fall'; }
      } else if (state === 'search' && age > 1.3) { S.age = 0; if (P.check) { S.board = mix(b, S.rng, P.colors); S.state = 'mix'; S.said = null; } else { S.state = 'end'; S.good = false; S.said = 'No move left'; } }
      else if (state === 'mix' && age > 0.85) settle(S, P);
      else if (state === 'end' && age > 2.1) start(S, P, I.auto);
      else if (state === 'idle') {
        if (I.auto) { if (age > 0.32) go(S, ...S.can[Math.floor(S.rng() * S.can.length)]); }
        else {
          const x = Math.floor((m.x - BX) / CELL), y = Math.floor((m.y - BY) / CELL), on = x >= 0 && y >= 0 && x < N && y < N ? y * N + x : -1;
          const near = (i, j) => i >= 0 && j >= 0 && Math.abs(i % N - j % N) + Math.abs(((i / N) | 0) - ((j / N) | 0)) === 1;
          if (m.clicked) { if (near(S.pick, on)) go(S, S.pick, on); else { S.pick = on; S.from = on >= 0 ? [m.x, m.y] : null; } }
          else if (m.down && S.from && S.pick >= 0) { const dx = m.x - S.from[0], dy = m.y - S.from[1]; if (Math.hypot(dx, dy) > CELL * 0.45) { const i = S.pick, j = Math.abs(dx) > Math.abs(dy) ? i + Math.sign(dx) : i + N * Math.sign(dy); S.from = null; if (j >= 0 && j < N * N && near(i, j)) go(S, i, j); } }
        }
      }
      S.grey = lerp(S.grey, S.state === 'end' && !S.good ? 1 : 0, 1 - Math.exp(-dt * 8));
    },
    draw(ctx, S, P, w, h, I) {
      felt ||= paint(); ctx.drawImage(felt, 0, 0, W, H);
      const { board: b, state, age } = S, at = (i) => [BX + (i % N + 0.5) * CELL, BY + (((i / N) | 0) + 0.5) * CELL];
      ctx.save(); ctx.beginPath(); ctx.roundRect(BX - 5, BY - 5, N * CELL + 10, N * CELL + 10, 9); ctx.clip();
      if (S.pick >= 0) { const [x, y] = at(S.pick); ctx.fillStyle = 'rgba(217,120,95,.4)'; ctx.beginPath(); ctx.roundRect(x - 24, y - 24, 48, 48, 9); ctx.fill(); }
      const help = state === 'idle' && !I?.auto && age > 3.5 ? S.can[0] : null;
      for (let i = 0; i < N * N; i++) {
        const p = b[i]; if (!p || p.y < -1) continue;
        const seen = state === 'search' ? clamp(1 - Math.abs(age * 15 - (i % N) - ((i / N) | 0)) / 2, 0, 1) : 0, lift = state === 'mix' ? Math.sin(clamp(age / 0.8, 0, 1) * Math.PI) : 0;
        const x = BX + (p.x + 0.5) * CELL, y = BY + (p.y + 0.5) * CELL + S.grey * 3, k = (p.s + 0.12 * lift + 0.14 * seen) * (S.pick === i ? 1.08 : 1);
        ctx.save(); ctx.translate(x, y); ctx.rotate(lift * 2.4 * (i % 2 ? 1 : -1) + (help?.includes(i) ? Math.sin(S.t * 14) * 0.14 : 0) + (p.s < 1 ? (1 - p.s) * 2 : 0)); ctx.scale(k, k); ctx.drawImage(sprite(p.c), -30, -29, 60, 60); if (S.grey > 0.02) { ctx.globalAlpha = S.grey; ctx.drawImage(sprite(p.c, true), -30, -29, 60, 60); ctx.globalAlpha = 1; }
        if (p.sewn) { ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-15, -1); ctx.lineTo(15, -1); ctx.stroke(); ctx.strokeStyle = '#3a2148'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.stroke(); ctx.setLineDash([]); } ctx.restore();
      }
      if (state === 'clear') for (const r of S.rows) { ctx.fillStyle = `rgba(255,250,225,${0.75 * (1 - age / 0.26)})`; ctx.fillRect(BX, BY + r * CELL + 14, N * CELL, CELL - 28); }
      ctx.restore();
      for (const p of S.bits) { ctx.globalAlpha = p.life / p.max; U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
      const mid = BX + N * CELL / 2, sign = (words, color) => { const y = BY + N * CELL / 2; ctx.fillStyle = 'rgba(40,15,45,.35)'; ctx.beginPath(); ctx.roundRect(mid - 98, y - 21, 196, 50, 25); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(mid - 98, y - 25, 196, 50, 25); ctx.fill(); U.text(ctx, words, mid, y + 7, '#fffaf0', 20, 'center'); };
      if (state === 'search' && age > 0.55) sign('No move left', '#c8344c'); else if (state === 'mix') sign('Shuffle', '#1f8a7d'); else if (state === 'end') sign(S.said, S.good ? '#1f8a7d' : '#c8344c'); else if (S.chain > 1) sign(`${S.chain} in a row`, '#c9820f');
      const ink = '#3d2450';
      U.text(ctx, 'Moves', 386, 48, '#82637a', 13); U.text(ctx, String(S.moves), 386, 84, ink, 32); U.text(ctx, 'Buttons', 604, 48, '#82637a', 13, 'right'); U.text(ctx, `${Math.min(S.score, GOAL)} of ${GOAL}`, 604, 82, ink, 24, 'right');
      ctx.fillStyle = 'rgba(90,50,80,.18)'; ctx.beginPath(); ctx.roundRect(386, 96, 218, 9, 4.5); ctx.fill(); ctx.fillStyle = '#1f8a7d'; ctx.beginPath(); ctx.roundRect(386, 96, Math.max(9, 218 * clamp(S.score / GOAL, 0, 1)), 9, 4.5); ctx.fill();
      [['With the check', 1], ['No check', 0]].forEach(([name, k], row) => {
        const list = S.tests[k], wins = list.filter((g) => g.win).length, y = 166 + row * 102, on = !!P.check === !!k; ctx.globalAlpha = on ? 1 : 0.5;
        U.text(ctx, name, 386, y, ink, 14); U.text(ctx, list.length ? `${Math.round(wins / list.length * 100)}% won` : '', 604, y, k ? '#14736a' : '#b32c45', 16, 'right');
        for (let i = 0; i < GAMES; i++) { const x = 392 + (i % 20) * 10.9, v = y + 17 + ((i / 20) | 0) * 12.4, g = list[i]; if (!g) U.circle(ctx, x, v, 1.6, 'rgba(90,50,80,.3)'); else if (g.win) U.circle(ctx, x, v, 4.6, '#1f8a7d'); else if (g.dead && !k) U.circle(ctx, x, v, 4.6, '#d9475a'); else { ctx.lineWidth = 1.6; U.circle(ctx, x, v, 3.8, null, '#9a7d90'); } }
        ctx.globalAlpha = 1;
      });
    },
  });
})();
