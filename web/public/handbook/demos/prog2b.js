// Demos for procedural generation, AI, architecture and tools (round prog2b).
// Every demo runs the real algorithm live; numbers in the header strips are measured from the running simulation.
(() => {
  const { U, define } = window.Demo; const { C } = U;
  const range = (k, label, min, max, v, step = 1, unit = '', extra = {}) => ({ k, label, min, max, step, v, unit, ...extra });
  const toggle = (k, label, v) => ({ k, label, type: 'bool', v });
  const choose = (k, label, options, v) => ({ k, label, type: 'select', options, v: v ?? options[0] });
  const HEADER = 28;
  const shuffle = (list, rnd) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const inPanel = (m, x0, y0, w, h) => m && m.inside && m.x >= x0 && m.x < x0 + w && m.y >= y0 && m.y < y0 + h;

  // ---------- Gradient noise (Perlin 2002 "Improving Noise") ----------
  function permutation(seed) {
    const p = shuffle(Array.from({ length: 256 }, (_, i) => i), U.rng(seed * 9973 + 17)), out = new Uint8Array(512);
    for (let i = 0; i < 512; i++) out[i] = p[i & 255];
    return out;
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const G2 = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  function perlin2(p, x, y) {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
    const g = (h, dx, dy) => { const v = G2[h & 7]; return v[0] * dx + v[1] * dy; };
    const aa = p[p[xi] + yi], ab = p[p[xi] + yi + 1], ba = p[p[xi + 1] + yi], bb = p[p[xi + 1] + yi + 1];
    const u = fade(xf), v = fade(yf);
    return U.lerp(U.lerp(g(aa, xf, yf), g(ba, xf - 1, yf), u), U.lerp(g(ab, xf, yf - 1), g(bb, xf - 1, yf - 1), u), v);
  }
  function value2(p, x, y) {
    const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255, n = (h) => (h / 255) * 2 - 1;
    const u = fade(xf), v = fade(yf);
    return U.lerp(U.lerp(n(p[p[xi] + yi]), n(p[p[xi + 1] + yi]), u), U.lerp(n(p[p[xi] + yi + 1]), n(p[p[xi + 1] + yi + 1]), u), v);
  }
  // fBm: octave k has frequency lac^k and amplitude gain^k; each octave is shifted so they do not line up at the origin
  function octave(p, kind, x, y, k, lac, gain) {
    const f = Math.pow(lac, k), a = Math.pow(gain, k), n = kind === 'value' ? value2 : perlin2;
    return a * n(p, x * f + k * 31.7, y * f + k * 17.3);
  }
  function fbm(p, kind, x, y, oct, lac, gain) {
    let sum = 0, norm = 0;
    for (let k = 0; k < oct; k++) { sum += octave(p, kind, x, y, k, lac, gain); norm += Math.pow(gain, k); }
    return sum / norm;
  }

  // ---------- Designed randomness ----------
  const TILE = 14, COLS = 46;
  const CHUNKS = [
    { d: [0, 0, 0, 0, 0], coin: [2] }, { d: [0, 0, 0, 0, 0], coin: [] }, { d: [0, 1, 1, 2, 2], coin: [3] }, { d: [0, 0, -1, -1, -2], coin: [1] },
    { d: [0, 'g', 'g', 0, 0], coin: [1] }, { d: [0, 'g', 'g', 'g', 0], coin: [2], hard: true }, { d: [0, 0, 2, 0, 0], coin: [2] }, { d: [0, -1, -2, -1, 0], coin: [2] },
  ];
  function diceLevel(seed, gapChance) {
    const r = U.rng(seed * 131 + 7), cols = [], coins = [];
    for (let c = 0; c < COLS; c++) cols.push(c < 2 || c > COLS - 3 ? 2 : r() < gapChance ? 0 : 1 + Math.floor(r() * 6));
    for (let k = 0; k < 9; k++) coins.push([3 + Math.floor(r() * (COLS - 5)), 1 + Math.floor(r() * 8)]);
    return { cols, coins };
  }
  function chunkLevel(seed) {
    const r = U.rng(seed * 131 + 7), cols = [2, 2], coins = [], seams = [];
    let h = 2, bag = [], used = 0, hard = 0, wasHard = false;
    while (cols.length < COLS - 2) {
      if (!bag.length) bag = shuffle(CHUNKS.map((_, i) => i), r);
      let pick = -1;
      for (let k = 0; k < bag.length; k++) {
        const ch = CHUNKS[bag[k]];
        if (!(ch.hard && wasHard) && ch.d.every((d) => d === 'g' || (h + d >= 1 && h + d <= 6))) { pick = bag.splice(k, 1)[0]; break; }
      }
      const ch = pick < 0 ? CHUNKS[0] : CHUNKS[pick];
      if (pick < 0) bag.shift();
      used++; wasHard = !!ch.hard; if (ch.hard) hard++;
      const start = cols.length; seams.push(start);
      ch.d.forEach((d) => cols.push(d === 'g' ? 0 : h + d));
      ch.coin.forEach((k) => coins.push([start + k, (cols[start + k] || h) + 2]));
      h = cols[cols.length - 1];
    }
    while (cols.length < COLS) cols.push(h);
    return { cols: cols.slice(0, COLS), coins: coins.filter(([c]) => c < COLS), used, hard, seams };
  }
  // A jump can climb 2 tiles over a gap of up to 2, or 1 tile over a gap of 3; anything wider is impossible.
  function jumps(cols) {
    const hops = [];
    for (let i = 0; i < cols.length - 1;) {
      let j = i + 1; while (j < cols.length && !cols[j]) j++;
      if (j >= cols.length) break;
      const gap = j - i - 1, rise = cols[j] - cols[i];
      hops.push({ i, j, ok: gap <= 2 ? rise <= 2 : gap === 3 ? rise <= 1 : false });
      i = j;
    }
    return hops;
  }
  const lostCoin = (cols, [c, y]) => y <= cols[c] || y > Math.max(...cols.slice(Math.max(0, c - 2), c + 3)) + 4;
  define('designed-randomness', {
    h: 330, tip: 'Click for the next seed',
    hint: 'Both levels come from the same seed. Top: a dice roll for every column. Bottom: a dice roll between small hand-made chunks, drawn from a shuffle bag. Each stretch of colored ground is one chunk. The robot runs until it meets a jump it cannot make.',
    params: [range('seed', 'Seed', 1, 99, 7), range('gap', 'Pit chance (top level)', 0, 0.4, 0.2, 0.02)],
    init: () => ({ bump: 0, t: 0, key: '' }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) { S.bump++; S.t = 0; }
      const seed = P.seed + S.bump, key = `${seed}|${P.gap}`;
      if (key !== S.key) {
        S.key = key; S.seed = seed; S.t = 0;
        S.lv = [diceLevel(seed, P.gap), chunkLevel(seed)];
        S.lv.forEach((lv) => { lv.hops = jumps(lv.cols); lv.fails = lv.hops.filter((h) => !h.ok).length; lv.lost = lv.coins.filter((c) => lostCoin(lv.cols, c)).length; });
      }
      S.t += dt;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.lv) return;
      const [a, b] = S.lv;
      U.lanes(ctx, H, [
        { label: `seed ${S.seed}: a dice roll for every column`, good: false, verdict: `${a.fails} impossible jump${a.fails === 1 ? '' : 's'} · ${a.lost} lost coin${a.lost === 1 ? '' : 's'}`, verdictGood: !a.fails && !a.lost, caption: 'nothing stops the dice from rolling a six-tile wall next to a pit, or a coin inside the ground' },
        { label: `seed ${S.seed}: a dice roll between hand-made chunks`, good: true, verdict: `${b.fails} impossible jump${b.fails === 1 ? '' : 's'} · ${b.lost} lost coin${b.lost === 1 ? '' : 's'}`, verdictGood: !b.fails && !b.lost, caption: `${b.used} chunks from a shuffle bag of ${CHUNKS.length}: the hard pit appears ${b.hard} time${b.hard === 1 ? '' : 's'}, and a rule keeps two of them apart` },
      ], (c, w, h, li) => {
        const lv = S.lv[li], ground = h - 14, top = (col) => ground - lv.cols[col] * TILE;
        U.world(c, 0, HEADER, w, h - HEADER, { theme: li ? 'dusk' : 'dawn', line: ground - HEADER, ground: false });
        for (let col = 0; col < COLS; col++) {
          const hgt = lv.cols[col]; if (!hgt) continue;
          const x = col * TILE;
          c.fillStyle = '#5b4238'; c.fillRect(x, top(col), TILE, hgt * TILE + 14);
          c.fillStyle = '#765646'; for (let k = 1; k < hgt; k++) c.fillRect(x + ((k * 5) % 9), top(col) + k * TILE, 4, 2);
          c.fillStyle = '#8fae5a'; c.fillRect(x, top(col), TILE, 4);
          c.fillStyle = '#b9cf6d'; c.fillRect(x, top(col), TILE, 2);
        }
        lv.coins.forEach(([col, y]) => {
          const lost = lostCoin(lv.cols, [col, y]), x = col * TILE + TILE / 2, yy = ground - y * TILE + 6;
          U.prop(c, 'coin', x, yy, 12, { alpha: lost ? 0.5 : 1 });
          if (lost) { c.strokeStyle = C.bad; c.lineWidth = 2; c.strokeRect(x - 8, yy - 15, 16, 18); c.lineWidth = 1; }
        });
        lv.hops.forEach((hp) => { if (!hp.ok) { const x0 = hp.i * TILE + TILE, x1 = hp.j * TILE; c.fillStyle = C.bad + '44'; c.fillRect(x0, HEADER + 4, Math.max(4, x1 - x0), ground - HEADER - 4); } });
        // the ground of each chunk in its own color, with a line where the next one begins
        (lv.seams || []).forEach((start, k) => {
          const end = Math.min(COLS, lv.seams[k + 1] ?? COLS - 2), color = k % 2 ? C.yellow : C.info;
          for (let col = start; col < end; col++) if (lv.cols[col]) { c.fillStyle = color + '59'; c.fillRect(col * TILE, top(col) + 4, TILE, h - top(col) - 4); }
          c.fillStyle = color; c.fillRect(start * TILE, ground - 2 * TILE, 2, h - ground + 2 * TILE);
        });
        // the runner: walks hop by hop at 7 columns per second, stops at the first impossible hop
        const speed = 7, total = lv.hops.reduce((s, hp) => s + (hp.j - hp.i), 0);
        let budget = (S.t * speed) % (total / 1 + 14), x = TILE / 2, y = top(0), stuck = null;
        for (const hp of lv.hops) {
          const len = hp.j - hp.i;
          if (!hp.ok) { stuck = hp; x = hp.i * TILE + TILE / 2; y = top(hp.i); break; }
          if (budget < len) { const u = budget / len, arc = hp.j - hp.i > 1 || lv.cols[hp.j] !== lv.cols[hp.i] ? 18 + 6 * len : 0; x = U.lerp(hp.i, hp.j, u) * TILE + TILE / 2; y = U.lerp(top(hp.i), top(hp.j), u) - arc * Math.sin(Math.PI * u); break; }
          budget -= len; x = hp.j * TILE + TILE / 2; y = top(hp.j);
        }
        U.hero(c, x, y, { h: 22, color: li ? C.good : C.bad, run: stuck ? null : S.t * 14, hurt: !!stuck });
        if (stuck) U.tag(c, x + 20, y - 30, 'stuck', C.bad, 'left');
      });
    },
  });

  // ---------- Gradient noise and fBm ----------
  const OCT_TONES = [C.accent, C.info, C.violet, C.pink, C.good, C.yellow, C.blue, C.teal];
  define('gradient-noise-fbm', {
    h: 340, tip: 'Point at the map to choose the row on the right',
    hint: 'Left: a height map made by adding octaves of noise. Right: one row of that map, split into its octaves. Each octave has twice the frequency and less height than the one before.',
    params: [choose('kind', 'Noise', ['gradient (Perlin)', 'value'], 'gradient (Perlin)'), range('oct', 'Octaves', 1, 8, 5), range('lac', 'Lacunarity (frequency step)', 1.4, 3.2, 2, 0.1), range('gain', 'Gain (amplitude step)', 0.2, 0.8, 0.5, 0.05), range('scale', 'Base frequency', 1, 8, 2.5, 0.5, ' per map'), range('seed', 'Seed', 1, 30, 4)],
    init: () => ({ t: 0, key: '', row: 60, canvas: document.createElement('canvas') }),
    update(S, dt, P, I) {
      S.t += dt;
      const mw = 160, mh = 142;
      if (inPanel(I.mouse, 0, HEADER, 320, mh * 2)) S.row = U.clamp(Math.floor((I.mouse.y - HEADER) / 2), 0, mh - 1);
      else if (I.auto) S.row = Math.round(mh / 2 + Math.sin(S.t * 0.5) * (mh / 2 - 8));
      const kind = P.kind.startsWith('value') ? 'value' : 'perlin', key = `${kind}|${P.oct}|${P.lac}|${P.gain}|${P.scale}|${P.seed}`;
      if (key !== S.key) {
        S.key = key; S.perm = permutation(P.seed); S.kind = kind;
        const f = P.scale / mw;
        U.biomes(S.canvas, mw, mh, (x, y) => U.clamp(0.5 + 0.8 * fbm(S.perm, kind, x * f, y * f, P.oct, P.lac, P.gain), 0, 0.999));
        S.mw = mw; S.mh = mh;
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.perm) return;
      const last = Math.round(100 * Math.pow(P.gain, P.oct - 1)), base = H - HEADER, f = P.scale / S.mw;
      U.pair(ctx, H, [
        { label: `${S.kind === 'value' ? 'value' : 'gradient'} noise, ${P.oct} octave${P.oct > 1 ? 's' : ''}`, good: S.kind !== 'value', verdict: `${P.oct} noise call${P.oct > 1 ? 's' : ''} per pixel`, verdictGood: true, caption: S.kind === 'value' ? 'value noise puts random heights on the grid corners, so blobs line up with the grid' : 'gradient noise puts random slopes on the grid corners, so the grid hides' },
        { label: 'the chosen row, octave by octave', good: null, verdict: `last octave: ${last}% of the first`, verdictGood: last >= 3, caption: `octave k: frequency ×${P.lac.toFixed(1)}^k, height ×${P.gain.toFixed(2)}^k; the sum is the thick line` },
      ], (c, w, y0, y1, i) => {
        if (i === 0) {
          c.imageSmoothingEnabled = false; c.drawImage(S.canvas, 0, y0, S.mw * 2, S.mh * 2);
          c.fillStyle = C.ink; c.fillRect(0, y0 + S.row * 2, w, 2);
          c.fillStyle = C.bg + 'aa'; c.fillRect(0, y0 + S.row * 2 - 1, w, 1); c.fillRect(0, y0 + S.row * 2 + 2, w, 1);
          return;
        }
        const left = 12, room = w - 24, sumTop = y0 + 10, sumH = 92, rowH = Math.min(22, (y1 - sumTop - sumH - 14) / P.oct), N = 160;
        const sample = (k, x) => octave(S.perm, S.kind, x * f, S.row * f, k, P.lac, P.gain);
        let norm = 0; for (let k = 0; k < P.oct; k++) norm += Math.pow(P.gain, k);
        const sum = Array.from({ length: N }, (_, x) => { let s = 0; for (let k = 0; k < P.oct; k++) s += sample(k, x); return s / norm; });
        const mid = sumTop + sumH / 2, pts = sum.map((v, x) => [left + (x / (N - 1)) * room, U.clamp(mid - v * sumH * 1.1, sumTop, sumTop + sumH)]);
        U.area(c, pts, sumTop + sumH, (k) => (sum[k] > 0.12 ? '#8fae5a' : sum[k] > -0.12 ? '#e2cd94' : '#2f7585'), { alpha: 0.5, step: 2, edge: 3 });
        c.fillStyle = C.line; c.fillRect(left, mid, room, 1);
        for (let k = 0; k < P.oct; k++) {
          const yy = sumTop + sumH + 14 + k * rowH + rowH / 2, amp = Math.pow(P.gain, k) / norm;
          c.fillStyle = C.grid; c.fillRect(left, yy, room, 1);
          const line = Array.from({ length: N }, (_, x) => [left + (x / (N - 1)) * room, yy - sample(k, x) * rowH * 0.9]);
          U.curve(c, line, OCT_TONES[k % OCT_TONES.length], 2);
          c.fillStyle = OCT_TONES[k % OCT_TONES.length]; c.fillRect(left - 8, yy - Math.max(1, amp * rowH), 3, Math.max(2, amp * rowH * 2));
        }
      });
    },
  });

  // ---------- Poisson disk sampling (Bridson 2007) ----------
  function bridson(r, w, h, seed, sx, sy) {
    const cell = r / Math.SQRT2, gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
    const S = { r, w, h, cell, gw, gh, grid: new Int32Array(gw * gh).fill(-1), pts: [], active: [], rnd: U.rng(seed), tries: 0, rejected: 0, cands: [] };
    addPoint(S, sx ?? w / 2, sy ?? h / 2);
    return S;
  }
  function addPoint(S, x, y) { const i = S.pts.length; S.pts.push([x, y]); S.active.push(i); S.grid[Math.floor(y / S.cell) * S.gw + Math.floor(x / S.cell)] = i; }
  function farEnough(S, x, y) {
    const gx = Math.floor(x / S.cell), gy = Math.floor(y / S.cell);
    for (let j = Math.max(0, gy - 2); j <= Math.min(S.gh - 1, gy + 2); j++) for (let i = Math.max(0, gx - 2); i <= Math.min(S.gw - 1, gx + 2); i++) {
      const k = S.grid[j * S.gw + i]; if (k >= 0 && Math.hypot(S.pts[k][0] - x, S.pts[k][1] - y) < S.r) return false;
    }
    return true;
  }
  function bridsonStep(S, k) {
    if (!S.active.length) return false;
    const ai = Math.floor(S.rnd() * S.active.length), [px, py] = S.pts[S.active[ai]];
    for (let t = 0; t < k; t++) {
      const a = S.rnd() * Math.PI * 2, d = Math.sqrt(S.r * S.r + S.rnd() * 3 * S.r * S.r), x = px + Math.cos(a) * d, y = py + Math.sin(a) * d;
      S.tries++;
      const ok = x >= 0 && y >= 0 && x < S.w && y < S.h && farEnough(S, x, y);
      S.cands.push({ x, y, ok, life: 0.35 });
      if (ok) { addPoint(S, x, y); return true; }
      S.rejected++;
    }
    S.active[ai] = S.active[S.active.length - 1]; S.active.pop();
    return true;
  }
  define('poisson-disk-sampling', {
    h: 330, tip: 'Click the right panel to restart from that point',
    hint: 'The same number of trees on both sides. Left: every position is an independent random number. Right: Bridson’s algorithm only accepts a new tree at least r away from every other. Red trees are still trying to place neighbors.',
    params: [range('r', 'Minimum distance r', 9, 30, 16, 1, ' px'), range('k', 'Tries per point (k)', 1, 30, 30), range('speed', 'Points per second', 20, 800, 140, 10), toggle('grid', 'Show the background grid', false)],
    init: () => ({ key: '', seed: 3, hold: 0 }),
    update(S, dt, P, I) {
      const w = 304, h = 330 - 2 * HEADER - 16;
      const restart = (x, y) => { S.seed++; S.b = bridson(P.r, w, h, S.seed, x, y); S.acc = 0; S.hold = 0; S.free = U.rng(S.seed * 7 + 1); S.left = []; S.viol = 0; S.bad = new Set(); };
      if (`${P.r}` !== S.key) { S.key = `${P.r}`; restart(); }
      if (I.mouse.clicked && inPanel(I.mouse, 328, HEADER + 8, w, h)) restart(I.mouse.x - 328, I.mouse.y - HEADER - 8);
      S.acc += P.speed * dt;
      while (S.acc >= 1) { S.acc--; if (!bridsonStep(S.b, P.k)) break; }
      S.b.cands.forEach((c) => (c.life -= dt)); S.b.cands = S.b.cands.filter((c) => c.life > 0).slice(-60);
      while (S.left.length < S.b.pts.length) {
        const p = [S.free() * w, S.free() * h], i = S.left.length;
        S.left.forEach((q, j) => { if (Math.hypot(q[0] - p[0], q[1] - p[1]) < P.r) { S.viol++; S.bad.add(i); S.bad.add(j); } });
        S.left.push(p);
      }
      if (!S.b.active.length) { S.hold += dt; if (S.hold > 2.5) restart(); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.b) return;
      const b = S.b, n = b.pts.length;
      U.pair(ctx, H, [
        { label: `${n} trees at independent random spots`, good: false, verdict: `${S.viol} pair${S.viol === 1 ? '' : 's'} closer than r`, verdictGood: !S.viol, caption: 'independent random points clump and leave holes; that is what white noise looks like' },
        { label: `${n} trees by Bridson, k = ${P.k}`, good: true, verdict: b.active.length ? `${b.active.length} active · 0 closer than r` : `done · ${b.tries} tries for ${n} trees`, verdictGood: true, caption: `each try checks at most 25 grid cells of size r/√2; ${b.rejected} tries were rejected` },
      ], (c, w, y0, y1, i) => {
        const ox = 8, oy = y0 + 8;
        U.field(c, 0, y0, w, y1 - y0, { kind: 'grass', seed: 5 });
        if (i === 1 && P.grid) { c.strokeStyle = '#00000033'; c.beginPath(); for (let k = 0; k <= b.gw; k++) { c.moveTo(ox + k * b.cell, oy); c.lineTo(ox + k * b.cell, oy + b.h); } for (let k = 0; k <= b.gh; k++) { c.moveTo(ox, oy + k * b.cell); c.lineTo(ox + b.w, oy + k * b.cell); } c.stroke(); }
        const pts = i ? b.pts : S.left, act = new Set(i ? b.active : []), size = U.clamp(P.r * 1.15, 10, 26);
        pts.forEach(([x, y], k) => { c.fillStyle = (i === 0 && S.bad.has(k)) ? C.bad + '55' : '#00000026'; c.beginPath(); c.arc(ox + x, oy + y, P.r / 2, 0, Math.PI * 2); c.fill(); });
        const order = pts.map((p, k) => k).sort((a, z) => pts[a][1] - pts[z][1]);
        order.forEach((k) => { const [x, y] = pts[k]; U.prop(c, 'tree', ox + x, oy + y + size * 0.35, size, act.has(k) ? { color: C.accent } : {}); });
        if (i === 1) b.cands.forEach((cd) => { c.fillStyle = cd.ok ? C.good : C.bad; c.globalAlpha = U.clamp(cd.life / 0.35, 0, 1); c.fillRect(ox + cd.x - 2, oy + cd.y - 2, 4, 4); c.globalAlpha = 1; });
      });
    },
  });

  // ---------- Voronoi and Worley noise ----------
  const BIOME_TONES = ['#8fae5a', '#5a8a4f', '#e2cd94', '#7b8586', '#b9cf6d', '#6f9a4f', '#c98560', '#2f7585', '#9cbf97', '#a67a3e'];
  define('voronoi-and-worley', {
    h: 320, tip: 'Point at either map to see the two nearest sites',
    hint: 'One site per grid square, nudged by a random amount. Left: every pixel takes the color of its nearest site (Voronoi regions). Right: the same distances used as a texture (Worley noise). The lines show the nearest (red) and second nearest (blue) site.',
    params: [range('cells', 'Grid squares across', 3, 14, 7), range('jitter', 'Jitter', 0, 1, 0.85, 0.05), choose('view', 'Right panel shows', ['F2 − F1 (edges)', 'F1 (distance)', 'F2 (second distance)'], 'F2 − F1 (edges)'), toggle('move', 'Animate the sites', true), range('seed', 'Seed', 1, 30, 3)],
    init: () => ({ t: 0, probe: [80, 70], img: null }),
    update(S, dt, P, I) {
      if (P.move) S.t += dt;
      const mw = 160, mh = 132;
      for (const x0 of [0, 320]) if (inPanel(I.mouse, x0, HEADER, 320, mh * 2)) S.probe = [(I.mouse.x - x0) / 2, (I.mouse.y - HEADER) / 2];
      if (I.auto) S.probe = [mw / 2 + Math.cos(S.t * 0.6) * 50, mh / 2 + Math.sin(S.t * 0.9) * 40];
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const mw = 160, mh = 132, cs = mw / P.cells, gh = Math.ceil(mh / cs) + 1;
      const site = (i, j) => {
        const ph = U.hash(i, j, P.seed + 9) * 6.28, wob = P.move ? 0.18 * P.jitter : 0;
        return [(i + 0.5 + (U.hash(i, j, P.seed) - 0.5) * P.jitter * 0.96 + Math.cos(S.t + ph) * wob) * cs, (j + 0.5 + (U.hash(i, j, P.seed + 1) - 0.5) * P.jitter * 0.96 + Math.sin(S.t * 1.3 + ph) * wob) * cs];
      };
      const nearest = (x, y) => {
        const ci = Math.floor(x / cs), cj = Math.floor(y / cs); let d1 = 1e9, d2 = 1e9, id = [0, 0], id2 = [0, 0];
        for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
          const [sx, sy] = site(i, j), d = Math.hypot(sx - x, sy - y);
          if (d < d1) { d2 = d1; id2 = id; d1 = d; id = [i, j]; } else if (d < d2) { d2 = d; id2 = [i, j]; }
        }
        return { d1, d2, id, id2 };
      };
      if (!S.cv) { S.cv = [0, 1].map(() => { const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh; return cv; }); }
      const imgs = S.cv.map((cv) => cv.getContext('2d').createImageData(mw, mh));
      const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
      const tones = BIOME_TONES.map(hex), view = P.view.includes('edges') ? 'edge' : P.view.slice(0, 2);
      for (let y = 0, at = 0; y < mh; y++) for (let x = 0; x < mw; x++, at += 4) {
        const r = nearest(x + 0.5, y + 0.5), tone = tones[Math.floor(U.hash(r.id[0], r.id[1], P.seed + 3) * tones.length)];
        const edge = r.d2 - r.d1 < 1.2 ? 0.55 : 1;
        imgs[0].data[at] = tone[0] * edge; imgs[0].data[at + 1] = tone[1] * edge; imgs[0].data[at + 2] = tone[2] * edge; imgs[0].data[at + 3] = 255;
        let v = view === 'edge' ? (r.d2 - r.d1) / (cs * 0.5) : view === 'F1' ? r.d1 / (cs * 0.75) : r.d2 / cs;
        v = U.clamp(v, 0, 1); if (view === 'edge') v = Math.pow(v, 0.45);
        imgs[1].data[at] = 40 + 200 * v; imgs[1].data[at + 1] = 46 + 190 * v; imgs[1].data[at + 2] = 52 + 160 * v; imgs[1].data[at + 3] = 255;
      }
      S.cv.forEach((cv, k) => cv.getContext('2d').putImageData(imgs[k], 0, 0));
      const nSites = P.cells * Math.ceil(mh / cs), pr = nearest(...S.probe);
      U.pair(ctx, H, [
        { label: `Voronoi regions, ${nSites} sites`, good: null, verdict: 'the color tells which site is nearest', verdictGood: null, caption: 'each pixel belongs to its nearest site; borders sit where two sites are equally close' },
        { label: `Worley noise: ${P.view}`, good: null, verdict: view === 'edge' ? 'dark where two sites are equally near' : view === 'F1' ? 'dark close to a site' : 'dark where two sites are close', verdictGood: null, caption: `9 distance tests per pixel instead of ${nSites}: with one site per square, only the 3×3 squares around a pixel count; here F1 = ${pr.d1.toFixed(1)}, F2 = ${pr.d2.toFixed(1)}` },
      ], (c, w, y0, y1, i) => {
        c.imageSmoothingEnabled = false; c.drawImage(S.cv[i], 0, y0, mw * 2, mh * 2);
        for (let j = -1; j < gh; j++) for (let k = -1; k <= P.cells; k++) { const [sx, sy] = site(k, j); if (sx < 0 || sy < 0 || sx > mw || sy > mh) continue; c.fillStyle = C.bg; c.fillRect(sx * 2 - 3, y0 + sy * 2 - 3, 6, 6); c.fillStyle = C.ink; c.fillRect(sx * 2 - 2, y0 + sy * 2 - 2, 4, 4); }
        const [px, py] = S.probe, s1 = site(...pr.id), s2 = site(...pr.id2);
        U.pixelLine(c, px * 2, y0 + py * 2, s2[0] * 2, y0 + s2[1] * 2, C.info, 2);
        U.pixelLine(c, px * 2, y0 + py * 2, s1[0] * 2, y0 + s1[1] * 2, C.accent, 2);
        U.circle(c, px * 2, y0 + py * 2, 4, C.ink, C.bg);
      });
    },
  });

  // ---------- Room templates (Spelunky-style) ----------
  // 10 x 8 tiles per room. 1 = solid, 0 = air, 2 = solid half of the time.
  const ROOMS = {
    0: [['1111111111', '1000000001', '1002200001', '1000000221', '1220000001', '1000022001', '1000000001', '1111111111'],
      ['0000000000', '0022002200', '0000000000', '1110000111', '0000220000', '0000000000', '0011111100', '1111111111']],
    1: [['1111111111', '0000000000', '0000000000', '0002222000', '0000000000', '0000000000', '0000000000', '1111111111'],
      ['1111111111', '0000000000', '0011000000', '0000002200', '0000000000', '0220000000', '0000000000', '1111111111'],
      ['1111111111', '0000000000', '0000000000', '0000000000', '0001111000', '0000000000', '0000000000', '1112222111']],
    2: [['1111111111', '0000000000', '0000000000', '0001001000', '0000000000', '0000000000', '0000000000', '1110000111'],
      ['1111111111', '0000000000', '0022000000', '0000000220', '0000000000', '0000000000', '0000000000', '1111000011']],
    3: [['1110000111', '0000000000', '0000000000', '0011221100', '0000000000', '0000000000', '0000000000', '1111111111'],
      ['1100000011', '0000000000', '0000000000', '0000000000', '1111001111', '0000000000', '0000000000', '1111111111']],
    4: [['1110000111', '0000000000', '0000000000', '0220000220', '0000000000', '0000000000', '0000000000', '1110000111']],
  };
  function roomLevel(seed, noisy) {
    const r = U.rng(seed * 977 + 3), types = Array.from({ length: 4 }, () => [0, 0, 0, 0]), path = [];
    let x = Math.floor(r() * 4), y = 0, dir = r() < 0.5 ? -1 : 1;
    types[0][x] = 1; path.push([x, y]);
    const start = x;
    for (let guard = 0; guard < 40; guard++) {
      const down = r() < 0.2, nx = x + dir;
      if (!down && nx >= 0 && nx < 4) { x = nx; if (!types[y][x]) types[y][x] = 1; path.push([x, y]); continue; }
      if (y === 3) break;
      types[y][x] = types[y][x] === 3 || types[y][x] === 4 ? 4 : 2;
      y++; types[y][x] = 3; path.push([x, y]); dir = r() < 0.5 ? -1 : 1;
    }
    const exit = [x, y], tiles = Array.from({ length: 32 }, () => new Array(40).fill(0));
    for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) {
      const list = ROOMS[types[ry][rx]], tpl = list[Math.floor(r() * list.length)];
      for (let ty = 0; ty < 8; ty++) for (let tx = 0; tx < 10; tx++) {
        const ch = noisy ? (r() < 0.45 ? '1' : '0') : tpl[ty][tx];
        tiles[ry * 8 + ty][rx * 10 + tx] = ch === '1' || (ch === '2' && r() < 0.5) ? 1 : 0;
      }
    }
    for (let ty = 0; ty < 32; ty++) { tiles[ty][0] = 1; tiles[ty][39] = 1; }
    for (let tx = 0; tx < 40; tx++) { tiles[0][tx] = 1; tiles[31][tx] = 1; }
    const door = [start * 10 + 5, 6], goal = [exit[0] * 10 + 5, exit[1] * 8 + 6];
    [door, goal].forEach(([tx, ty]) => { tiles[ty][tx] = 0; tiles[ty - 1][tx] = 0; tiles[ty + 1][tx] = 1; });
    // flood fill through air, 4-connected, from the entrance
    const seen = new Map([[door[1] * 40 + door[0], 0]]), order = [door], q = [door];
    while (q.length) { const [cx, cy] = q.shift(), d = seen.get(cy * 40 + cx);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= 40 || ny >= 32 || tiles[ny][nx] || seen.has(ny * 40 + nx)) continue; seen.set(ny * 40 + nx, d + 1); order.push([nx, ny]); q.push([nx, ny]); } }
    const air = tiles.reduce((s, row) => s + row.filter((v) => !v).length, 0);
    return { types, path: noisy ? [] : path, tiles, door, goal, order, reached: seen.has(goal[1] * 40 + goal[0]), air };
  }
  define('room-templates', {
    h: 300, fidelity: 'model', modelNote: 'The room grid, the path walk and the templates follow Spelunky’s published method; the reachability check is a simple 4-way flood fill through air, not a platformer jump model.',
    tip: 'Click for the next seed',
    hint: 'Right: walk a path of rooms from the top row to the bottom first, then fill each room from templates that have exits where the path needs them. Left: the same 4 by 4 rooms filled with random tiles. The blue wash spreads from the entrance through open air.',
    params: [range('seed', 'Seed', 1, 99, 12), toggle('types', 'Show room types', true), range('speed', 'Speed', 0.5, 3, 1, 0.25, '×')],
    init: () => ({ t: 0, bump: 0, key: '' }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) { S.bump++; }
      const key = `${P.seed + S.bump}`;
      if (key !== S.key) { S.key = key; S.t = 0; S.lv = [roomLevel(P.seed + S.bump, true), roomLevel(P.seed + S.bump, false)]; }
      S.t += dt * P.speed;
      if (S.t > 7.5) { S.bump++; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.lv) return;
      const walk = U.clamp(S.t / 1.2, 0, 1), fill = U.clamp((S.t - 1.2) / 1, 0, 1), flood = U.clamp((S.t - 2.2) / 1.6, 0, 1), [a, b] = S.lv;
      const pct = (lv) => Math.round((100 * lv.order.length) / lv.air);
      U.pair(ctx, H, [
        { label: 'random tiles in every room', good: false, verdict: flood < 1 ? 'checking…' : a.reached ? `exit reached by luck · ${pct(a)}% of air open` : `exit cut off · ${pct(a)}% of air open`, verdictGood: flood >= 1 && a.reached, caption: 'noise makes caves, but nothing promises a way from the door to the exit' },
        { label: `path first, then templates (seed ${P.seed + S.bump})`, good: true, verdict: flood < 1 ? `path through ${b.path.length} rooms…` : `exit reached · path through ${b.path.length} rooms`, verdictGood: b.reached, caption: 'type 1 opens left and right, 2 adds a hole in the floor, 3 a hole in the ceiling; side rooms (0) can be anything' },
      ], (c, w, y0, y1, i) => {
        const lv = S.lv[i], T = 7, ox = 20, oy = y0 + 4;
        c.fillStyle = '#1c2831'; c.fillRect(ox, oy, 40 * T, 32 * T);
        const shown = Math.floor(fill * 16);
        for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) {
          if (ry * 4 + rx >= shown && i === 1) continue;
          if (i === 0 && fill <= 0) continue;
          for (let ty = 0; ty < 8; ty++) for (let tx = 0; tx < 10; tx++) {
            const gx = rx * 10 + tx, gy = ry * 8 + ty; if (!lv.tiles[gy][gx]) continue;
            c.fillStyle = lv.tiles[gy - 1]?.[gx] ? '#5b4238' : '#8b5c3a'; c.fillRect(ox + gx * T, oy + gy * T, T, T);
            if (!lv.tiles[gy - 1]?.[gx]) { c.fillStyle = '#b9834f'; c.fillRect(ox + gx * T, oy + gy * T, T, 2); }
          }
        }
        const n = Math.floor(flood * lv.order.length);
        c.fillStyle = C.info + '66'; for (let k = 0; k < n; k++) { const [tx, ty] = lv.order[k]; c.fillRect(ox + tx * T + 1, oy + ty * T + 1, T - 2, T - 2); }
        c.strokeStyle = '#ffffff1a'; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(ox + k * 10 * T + 0.5, oy); c.lineTo(ox + k * 10 * T + 0.5, oy + 32 * T); c.moveTo(ox, oy + k * 8 * T + 0.5); c.lineTo(ox + 40 * T, oy + k * 8 * T + 0.5); c.stroke(); }
        if (i === 1) {
          const steps = Math.ceil(walk * lv.path.length), mid = ([rx, ry]) => [ox + (rx * 10 + 5) * T, oy + (ry * 8 + 4) * T];
          for (let k = 0; k < steps; k++) { const [rx, ry] = lv.path[k]; c.fillStyle = C.accent + '22'; c.fillRect(ox + rx * 10 * T, oy + ry * 8 * T, 10 * T, 8 * T); }
          U.curve(c, lv.path.slice(0, steps).map(mid), C.accent, 3);
          if (P.types) for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) U.text(c, String(lv.types[ry][rx]), ox + rx * 10 * T + 6, oy + ry * 8 * T + 14, lv.types[ry][rx] ? C.accent : C.mute, 10, 'left', U.MONO);
        }
        U.prop(c, 'door', ox + lv.door[0] * T + T / 2, oy + (lv.door[1] + 1) * T, 16);
        U.prop(c, flood >= 1 && lv.reached ? 'doorOpen' : 'door', ox + lv.goal[0] * T + T / 2, oy + (lv.goal[1] + 1) * T, 16, { color: C.good });
        if (flood >= 1 && !lv.reached) U.tag(c, ox + lv.goal[0] * T, oy + lv.goal[1] * T - 18, 'no way in', C.bad);
      });
    },
  });

  // ---------- Hydraulic erosion (droplets, after Beyer 2015 and Lague 2019) ----------
  const EN = 96;
  function erosionTerrain(seed) {
    const p = permutation(seed), h = new Float32Array(EN * EN);
    for (let y = 0; y < EN; y++) for (let x = 0; x < EN; x++) {
      const v = fbm(p, 'perlin', x / 40, y / 40, 6, 2, 0.5), ridge = 1 - Math.abs(fbm(p, 'perlin', x / 70 + 9, y / 70 + 4, 3, 2, 0.5));
      h[y * EN + x] = U.clamp(0.42 + v * 0.55 + ridge * 0.25 - 0.12, 0, 1.2);
    }
    return h;
  }
  const BRUSH = (() => { const out = []; let sum = 0; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const w = Math.max(0, 2.2 - Math.hypot(x, y)); if (w > 0) { out.push([x, y, w]); sum += w; } } return out.map(([x, y, w]) => [x, y, w / sum]); })();
  function heightGrad(map, x, y) {
    const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, i = cy * EN + cx;
    const nw = map[i], ne = map[i + 1], sw = map[i + EN], se = map[i + EN + 1];
    return { h: nw * (1 - u) * (1 - v) + ne * u * (1 - v) + sw * (1 - u) * v + se * u * v, gx: (ne - nw) * (1 - v) + (se - sw) * v, gy: (sw - nw) * (1 - u) + (se - ne) * u };
  }
  function droplet(map, rnd, P, trace) {
    let x = rnd() * (EN - 2), y = rnd() * (EN - 2), dx = 0, dy = 0, speed = 1, water = 1, sed = 0, moved = 0;
    for (let life = 0; life < 30; life++) {
      const cx = Math.floor(x), cy = Math.floor(y), u = x - cx, v = y - cy, g = heightGrad(map, x, y);
      dx = dx * P.inertia - g.gx * (1 - P.inertia); dy = dy * P.inertia - g.gy * (1 - P.inertia);
      const len = Math.hypot(dx, dy); if (len < 1e-9) break;
      dx /= len; dy /= len; x += dx; y += dy;
      if (trace) trace.push([x, y]);
      if (x < 0 || y < 0 || x >= EN - 1 || y >= EN - 1) break;
      const dh = heightGrad(map, x, y).h - g.h, cap = Math.max(-dh * speed * water * 4, 0.01), i = cy * EN + cx;
      if (sed > cap || dh > 0) {
        const amt = dh > 0 ? Math.min(dh, sed) : (sed - cap) * P.deposit; sed -= amt;
        map[i] += amt * (1 - u) * (1 - v); map[i + 1] += amt * u * (1 - v); map[i + EN] += amt * (1 - u) * v; map[i + EN + 1] += amt * u * v;
      } else {
        const amt = Math.min((cap - sed) * P.erode, -dh);
        for (const [bx, by, w] of BRUSH) { const xx = cx + bx, yy = cy + by; if (xx < 0 || yy < 0 || xx >= EN || yy >= EN) continue; const k = yy * EN + xx, take = Math.min(map[k], amt * w); map[k] -= take; sed += take; moved += take; }
      }
      speed = Math.sqrt(Math.max(0, speed * speed - dh * 4)); water *= 0.99;
    }
    return moved;
  }
  function shadeTerrain(canvas, map) {
    canvas.width = EN; canvas.height = EN;
    const c = canvas.getContext('2d'), img = c.createImageData(EN, EN), L = [-0.6, -0.6, 0.53];
    for (let y = 0; y < EN; y++) for (let x = 0; x < EN; x++) {
      const i = y * EN + x, hx = (map[Math.min(i + 1, y * EN + EN - 1)] - map[Math.max(i - 1, y * EN)]) * 30, hy = (map[Math.min(i + EN, EN * EN - EN + x)] - map[Math.max(i - EN, x)]) * 30;
      const n = 1 / Math.hypot(hx, hy, 1), lit = U.clamp((-hx * L[0] - hy * L[1] + L[2]) * n, 0, 1), slope = Math.hypot(hx, hy), h = map[i];
      const base = h < 0.3 ? [47, 117, 133] : slope > 1.6 ? [123, 133, 134] : h > 0.85 ? [226, 230, 222] : h < 0.38 ? [226, 205, 148] : [111, 154, 79];
      const k = 0.35 + 0.85 * lit, at = i * 4;
      img.data[at] = base[0] * k; img.data[at + 1] = base[1] * k; img.data[at + 2] = base[2] * k; img.data[at + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }
  define('hydraulic-erosion', {
    h: 340, tip: 'Click to start again on fresh terrain',
    hint: 'Left: terrain from fractal noise alone. Right: the same terrain while thousands of raindrops roll downhill, pick up soil where they speed up and drop it where they slow down. Blue lines are this frame’s drops.',
    params: [range('drops', 'Drops per frame', 10, 600, 80, 10), range('erode', 'Erosion speed', 0.05, 1, 0.3, 0.05), range('deposit', 'Deposit speed', 0.05, 1, 0.3, 0.05), range('inertia', 'Inertia', 0, 0.6, 0.05, 0.05), range('seed', 'Seed', 1, 20, 2), toggle('trace', 'Show the drops', true)],
    init: () => ({ key: '', a: document.createElement('canvas'), b: document.createElement('canvas') }),
    update(S, dt, P, I) {
      if (`${P.seed}` !== S.key || I.mouse.clicked) {
        S.key = `${P.seed}`; S.before = erosionTerrain(P.seed); S.map = S.before.slice(); S.count = 0; S.moved = 0; S.rnd = U.rng(P.seed * 31 + (I.mouse.clicked ? 99 : 0));
        S.total = S.before.reduce((s, v) => s + v, 0); shadeTerrain(S.a, S.before);
      }
      S.traces = [];
      if (S.count < 30000) for (let k = 0; k < P.drops; k++) { const tr = P.trace && k < 50 ? [] : null; S.moved += droplet(S.map, S.rnd, P, tr); if (tr) S.traces.push(tr); S.count++; }
      shadeTerrain(S.b, S.map);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.map) return;
      const pct = (100 * S.moved) / S.total;
      U.pair(ctx, H, [
        { label: 'fractal noise only', good: false, verdict: 'no valleys, no fans of silt', verdictGood: false, caption: 'noise makes bumps of every size, but water never ran over them' },
        { label: `after ${fmt(S.count)} drops`, good: true, verdict: `${pct.toFixed(1)}% of the soil carried downhill`, verdictGood: pct > 1, caption: 'each drop: follow the slope, carry more when fast, drop it when slow or uphill' },
      ], (c, w, y0, y1, i) => {
        const size = Math.min(w - 16, y1 - y0 - 8), s = size / EN, ox = (w - size) / 2, oy = y0 + 4;
        c.imageSmoothingEnabled = false; c.drawImage(i ? S.b : S.a, ox, oy, size, size);
        if (i && P.trace) { c.strokeStyle = C.blue + 'cc'; c.lineWidth = 1; S.traces.forEach((tr) => { c.beginPath(); tr.forEach(([x, y], k) => (k ? c.lineTo(ox + x * s, oy + y * s) : c.moveTo(ox + x * s, oy + y * s))); c.stroke(); }); }
      });
    },
  });

  // ================= AI =================
  // Tile map helpers shared by the top-down AI demos. '#' wall, '.' floor, 'd' dark floor, 'm' metal grate.
  function tileMap(rows) { return { rows, w: rows[0].length, h: rows.length, at(x, y) { return this.rows[y]?.[x] ?? '#'; }, solid(x, y) { return this.at(x, y) === '#'; } }; }
  function lineOfSight(map, cell, ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / (cell / 4));
    for (let k = 1; k < n; k++) { const x = U.lerp(ax, bx, k / n), y = U.lerp(ay, by, k / n); if (map.solid(Math.floor(x / cell), Math.floor(y / cell))) return false; }
    return true;
  }
  // Returns false on arrival or when a wall stops the move, so callers can pick another target.
  function moveIn(map, cell, p, tx, ty, speed, dt, r = 6) {
    const ox = p.x, oy = p.y, dx = tx - ox, dy = ty - oy, d = Math.hypot(dx, dy); if (d < 0.5) return false;
    const step = Math.min(d, speed * dt), nx = p.x + (dx / d) * step, ny = p.y + (dy / d) * step;
    const free = (x, y) => !map.solid(Math.floor((x - r) / cell), Math.floor((y - r) / cell)) && !map.solid(Math.floor((x + r) / cell), Math.floor((y - r) / cell)) && !map.solid(Math.floor((x - r) / cell), Math.floor((y + r) / cell)) && !map.solid(Math.floor((x + r) / cell), Math.floor((y + r) / cell));
    if (free(nx, p.y)) p.x = nx; if (free(p.x, ny)) p.y = ny;
    p.face = Math.atan2(dy, dx);
    return Math.hypot(p.x - ox, p.y - oy) > step * 0.1;
  }
  function drawTiles(c, map, cell, ox, oy) {
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const t = map.at(x, y), px = ox + x * cell, py = oy + y * cell;
      if (t === '#') { c.fillStyle = '#3c4a52'; c.fillRect(px, py, cell, cell); c.fillStyle = '#566870'; c.fillRect(px, py, cell, 3); continue; }
      c.fillStyle = t === 'd' ? '#1a2229' : (x + y) % 2 ? '#2b3a3d' : '#2f3f42'; c.fillRect(px, py, cell, cell);
      if (t === 'm') { c.fillStyle = '#566870'; for (let k = 2; k < cell; k += 5) c.fillRect(px + 2, py + k, cell - 4, 1); }
    }
  }
  function cone(c, x, y, face, fov, reach, color) {
    c.fillStyle = color; c.beginPath(); c.moveTo(x, y); c.arc(x, y, reach, face - fov / 2, face + fov / 2); c.closePath(); c.fill();
  }
  // a sight cone clipped by walls: cast rays and fill the polygon they reach
  function visibleCone(c, map, cell, ox, oy, x, y, face, fov, reach, color) {
    const pts = [[ox + x, oy + y]];
    for (let k = 0; k <= 40; k++) {
      const a = face - fov / 2 + (fov * k) / 40; let d = 0;
      while (d < reach) { d += cell / 4; if (map.solid(Math.floor((x + Math.cos(a) * d) / cell), Math.floor((y + Math.sin(a) * d) / cell))) break; }
      pts.push([ox + x + Math.cos(a) * d, oy + y + Math.sin(a) * d]);
    }
    c.fillStyle = color; c.beginPath(); pts.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill();
  }
  const bot = (c, x, y, color, o = {}) => { U.shadow(c, x, y + 7, 0, 14); U.hero(c, x, y + 7, { h: 18, color, ...o }); };

  // ---------- Sense, think, act ----------
  const STA_MAP = tileMap([
    '#####################', '#...................#', '#...................#', '#....##.......##....#', '#....##.......##....#', '#...................#', '#.........#.........#',
    '#.........#.........#', '#...................#', '#....##.......##....#', '#....##.......##....#', '#...................#', '#...................#', '#####################']);
  const STA_PATROL = [[3, 2], [17, 2], [17, 11], [3, 11]];
  const STA_THIEF = [[8, 5], [12, 5], [12, 8], [16, 8], [16, 5], [16, 2], [12, 2], [8, 2], [8, 5], [3, 5], [3, 8], [8, 8]];
  define('sense-think-act', {
    h: 320, tip: 'Move the pointer over the map to sneak around as the thief',
    hint: 'The guard repeats three steps: sense (what is in the cone and not behind a wall), think (pick a state), act (walk toward a target). It only updates what it believes on each think tick, so a slow brain reacts late. The cross is where it thinks you are.',
    params: [range('hz', 'Think rate', 1, 30, 4, 1, ' per s'), range('fov', 'Field of view', 30, 160, 90, 5, '°'), range('reach', 'Sight range', 60, 260, 150, 10, ' px'), toggle('memory', 'Remember where it last saw you', true)],
    init: () => ({ t: 0, tick: 0, g: { x: 3.5 * 20, y: 2.5 * 20, face: 0, wp: 1 }, p: { x: 12.5 * 20, y: 5.5 * 20, face: 0, wp: 2 }, state: 'patrol', belief: null, seen: false, flash: [0, 0, 0], caught: 0, look: 0, react: null, spotAt: null }),
    update(S, dt, P, I) {
      const cell = 20, map = STA_MAP, g = S.g, p = S.p; S.t += dt;
      if (inPanel(I.mouse, 0, HEADER, 420, 280) && !I.auto) moveIn(map, cell, p, I.mouse.x, I.mouse.y - HEADER, 110, dt);
      else { const [wx, wy] = STA_THIEF[p.wp]; if (!moveIn(map, cell, p, (wx + 0.5) * cell, (wy + 0.5) * cell, 62, dt)) p.wp = (p.wp + 1) % STA_THIEF.length; }
      const visible = Math.hypot(p.x - g.x, p.y - g.y) < P.reach && Math.abs(Math.atan2(Math.sin(Math.atan2(p.y - g.y, p.x - g.x) - g.face), Math.cos(Math.atan2(p.y - g.y, p.x - g.x) - g.face))) < (P.fov * Math.PI) / 360 && lineOfSight(map, cell, g.x, g.y, p.x, p.y);
      if (visible && !S.spotAt) S.spotAt = S.t;
      if (!visible) S.spotAt = null;
      S.tick += dt; S.flash = S.flash.map((f) => Math.max(0, f - dt * 3));
      if (S.tick >= 1 / P.hz) {
        S.tick = 0; S.seen = visible; S.flash = [1, 0.8, 0.6];
        if (visible) { if (S.state !== 'chase' && S.spotAt != null) S.react = S.t - S.spotAt; S.state = 'chase'; S.belief = [p.x, p.y]; }
        else if (S.state === 'chase') { if (P.memory) { S.state = 'search'; S.look = 0; } else { S.state = 'patrol'; S.belief = null; } }
        else if (S.state === 'search' && S.look > 2.2) { S.state = 'patrol'; S.belief = null; }
      }
      const speed = S.state === 'chase' ? 92 : S.state === 'search' ? 80 : 58;
      if (S.state === 'patrol') { const [wx, wy] = STA_PATROL[g.wp]; if (!moveIn(map, cell, g, (wx + 0.5) * cell, (wy + 0.5) * cell, speed, dt)) g.wp = (g.wp + 1) % STA_PATROL.length; }
      else if (S.belief) { const moved = moveIn(map, cell, g, S.belief[0], S.belief[1], speed, dt); if (S.state === 'search' && !moved) { S.look += dt; g.face += dt * 2.6; } }
      if (Math.hypot(p.x - g.x, p.y - g.y) < 16) { S.caught++; S.state = 'patrol'; S.belief = null; Object.assign(p, { x: 12.5 * cell, y: 5.5 * cell, wp: 2 }); Object.assign(g, { x: 3.5 * cell, y: 2.5 * cell, wp: 1 }); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const tones = { patrol: C.info, chase: C.bad, search: C.accent }, cell = 20;
      U.lanes(ctx, H, [{ label: `the guard thinks ${P.hz} time${P.hz > 1 ? 's' : ''} a second`, good: P.hz >= 4, verdict: `${S.state}${S.react != null ? ` · last reaction ${Math.round(S.react * 1000)} ms` : ''} · caught ${S.caught}`, verdictGood: S.state !== 'chase', caption: P.memory ? 'when it loses you it walks to where it last saw you and looks around' : 'with no memory it forgets you the moment you step behind a pillar' }], (c, w, h) => {
        const ox = 0, oy = HEADER;
        drawTiles(c, STA_MAP, cell, ox, oy);
        visibleCone(c, STA_MAP, cell, ox, oy, S.g.x, S.g.y, S.g.face, (P.fov * Math.PI) / 180, P.reach, (tones[S.state]) + '40');
        if (S.belief) { const [bx, by] = S.belief; U.pixelLine(c, bx - 6, oy + by - 6, bx + 6, oy + by + 6, C.bad, 2); U.pixelLine(c, bx - 6, oy + by + 6, bx + 6, oy + by - 6, C.bad, 2); if (S.state === 'search') U.tag(c, U.clamp(bx, 50, 370), oy + by - 16, 'last seen here', C.bad); }
        bot(c, S.p.x, oy + S.p.y, C.violet, { face: Math.cos(S.p.face) < 0 ? -1 : 1 });
        bot(c, S.g.x, oy + S.g.y, tones[S.state], { face: Math.cos(S.g.face) < 0 ? -1 : 1 });
        const bx = 436, bw = w - bx - 12, steps = [['sense', S.seen ? 'thief in sight' : 'nothing in sight'], ['think', S.state], ['act', S.state === 'patrol' ? 'walk the route' : S.state === 'chase' ? 'run to the thief' : 'walk to last sighting']];
        steps.forEach(([name, what], k) => {
          const y = oy + 18 + k * 84, on = S.flash[k];
          U.shape(c, bx, y, bw, 64, U.mix(C.bg2, tones[S.state], on * 0.45), C.line);
          U.text(c, name.toUpperCase(), bx + 12, y + 22, C.mute, 10);
          U.text(c, what, bx + 12, y + 46, C.ink, 13);
          if (k < 2) U.arrow(c, bx + bw / 2, y + 66, bx + bw / 2, y + 82, C.line, 2);
        });
      });
    },
  });

  // ---------- Hierarchical state machines ----------
  const HSM_POS = { Patrol: [70, 46], Investigate: [70, 112], Chase: [236, 46], Attack: [236, 112], Stunned: [154, 178], Flee: [62, 178], Dead: [246, 178] };
  const HSM_SAYS = { noise: 'a noise', see: 'sees you', close: 'you are close', far: 'you back off', lost: 'lost you', calm: 'all quiet', hit: 'hit', recover: 'stun ends', hurt: 'badly hurt', safe: 'safe again', die: 'dead' };
  const HSM_GLOBALS = [['Stunned', 'hit', 'recover'], ['Flee', 'hurt', 'safe'], ['Dead', 'die', null]];
  const HSM_SCRIPT = [[0.6, 'noise'], [1.6, 'see'], [2.8, 'close'], [4.4, 'hit'], [5.8, 'recover'], [7.6, 'see'], [8.4, 'close'], [9.6, 'far'], [10.4, 'lost'], [11.4, 'hurt'], [12.6, 'safe'], [13.6, 'calm']];
  function hsmMachines(globals) {
    const base = [['Patrol', 'noise', 'Investigate'], ['Investigate', 'calm', 'Patrol'], ['Investigate', 'see', 'Chase'], ['Patrol', 'see', 'Chase'], ['Chase', 'close', 'Attack'], ['Attack', 'far', 'Chase'], ['Chase', 'lost', 'Investigate']];
    const leaves = ['Patrol', 'Investigate', 'Chase', 'Attack'], gl = HSM_GLOBALS.slice(0, globals);
    const flat = [...base];
    gl.forEach(([name, ev, back]) => { leaves.forEach((s) => flat.push([s, ev, name])); gl.forEach(([other]) => other !== name && flat.push([other, ev, name])); if (back) flat.push([name, back, 'Patrol']); });
    // hierarchy: Calm {Patrol*, Investigate}, Combat {Chase*, Attack}; globals hang off the root and return with history
    const parent = { Patrol: 'Calm', Investigate: 'Calm', Chase: 'Combat', Attack: 'Combat', Calm: 'Root', Combat: 'Root' };
    const hier = [['Patrol', 'noise', 'Investigate'], ['Investigate', 'calm', 'Patrol'], ['Calm', 'see', 'Combat'], ['Chase', 'close', 'Attack'], ['Attack', 'far', 'Chase'], ['Combat', 'lost', 'Investigate']];
    gl.forEach(([name, ev, back]) => { parent[name] = 'Root'; hier.push(['Root', ev, name]); if (back) hier.push([name, back, back === 'safe' ? 'Calm' : 'H']); });
    return { flat, hier, parent, states: [...leaves, ...gl.map((g) => g[0])] };
  }
  function hsmStep(m, kind, cur, ev, mem) {
    if (kind === 'flat') { const e = m.flat.find(([f, e2]) => f === cur && e2 === ev); return e ? { to: e[2], edge: e } : null; }
    for (let s = cur; s; s = m.parent[s]) {
      const e = m.hier.find(([f, e2]) => f === s && e2 === ev); if (!e) continue;
      if (e[2] === cur && s === cur) return null;
      let to = e[2] === 'H' ? mem.resume || 'Patrol' : e[2] === 'Combat' ? 'Chase' : e[2] === 'Calm' ? 'Patrol' : e[2];
      if (m.parent[to] === 'Root' && !['Calm', 'Combat'].includes(to) && m.parent[cur] !== 'Root') mem.resume = cur;
      return { to, edge: e };
    }
    return null;
  }
  define('hierarchical-state-machines', {
    h: 320, tip: 'Click to hit the guard and stun it',
    hint: 'Both guards get the same events: a noise, a sighting, the player coming close, a hit that stuns. Left is one flat machine; right groups the states into Calm and Combat and puts the interrupts on the root, so it can return to what it was doing.',
    params: [range('globals', 'States that can interrupt anything', 1, 3, 2), range('speed', 'Speed', 0.5, 2, 1, 0.25, '×')],
    init: (P) => ({ t: 0, k: 0, m: hsmMachines(P.globals), g: P.globals, cur: ['Patrol', 'Patrol'], mem: [{}, {}], fired: [null, null], hist: [[], []], ignored: [0, 0], player: 'away', after: null }),
    update(S, dt, P, I) {
      if (S.g !== P.globals) Object.assign(S, this.init(P));
      S.t += dt * P.speed;
      const fire = (ev) => {
        if (ev === 'see' || ev === 'close') S.player = 'close'; if (ev === 'lost' || ev === 'calm') S.player = 'away'; if (ev === 'recover') S.after = 0;
        ['flat', 'hier'].forEach((kind, i) => { const r = hsmStep(S.m, kind, S.cur[i], ev, S.mem[i]); if (r) { S.cur[i] = r.to; S.fired[i] = { edge: r.edge, t: 0.6 }; } });
      };
      if (I.mouse.clicked) { fire('hit'); S.pendingRecover = 1.4; }
      if (S.pendingRecover != null) { S.pendingRecover -= dt * P.speed; if (S.pendingRecover <= 0) { S.pendingRecover = null; fire('recover'); } }
      const loop = HSM_SCRIPT[HSM_SCRIPT.length - 1][0] + 1.2, prev = (S.t - dt * P.speed) % loop, now = S.t % loop;
      HSM_SCRIPT.forEach(([at, ev]) => { if ((prev < at && now >= at) || (now < prev && at <= now)) { if ((ev === 'hurt' || ev === 'safe') && P.globals < 2) return; fire(ev); } });
      if (now < prev) S.cur = ['Patrol', 'Patrol'];
      S.fired.forEach((f) => f && (f.t -= dt));
      S.cur.forEach((s, i) => { if (S.player === 'close' && ['Patrol', 'Investigate'].includes(s)) S.ignored[i] += dt * P.speed; S.hist[i].push(s); if (S.hist[i].length > 240) S.hist[i].shift(); });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const m = S.m, edges = [m.flat.length, m.hier.length], tone = { Patrol: C.info, Investigate: C.blue, Chase: C.accent, Attack: C.bad, Stunned: C.yellow, Flee: C.violet, Dead: C.mute };
      U.pair(ctx, H, [
        { label: 'one flat state machine', good: false, verdict: `${edges[0]} transitions · ignored the player ${S.ignored[0].toFixed(1)} s`, verdictGood: false, caption: 'after the stun it can only go back to Patrol, so it turns its back on a player standing right there' },
        { label: 'Calm and Combat, interrupts on the root', good: true, verdict: `${edges[1]} transitions · ignored the player ${S.ignored[1].toFixed(1)} s`, verdictGood: S.ignored[1] <= S.ignored[0], caption: 'one edge from the root covers every state; on recover it returns to the state it left (history)' },
      ], (c, w, y0, y1, i) => {
        const P0 = (s) => [HSM_POS[s][0], y0 + HSM_POS[s][1]], list = i ? m.hier : m.flat, cur = S.cur[i], f = S.fired[i];
        if (i) {
          [['Calm', ['Patrol', 'Investigate']], ['Combat', ['Chase', 'Attack']]].forEach(([name, kids]) => {
            const xs = kids.map((k) => P0(k)), x0 = xs[0][0] - 56, yy0 = xs[0][1] - 26;
            const on = kids.includes(cur); U.shape(c, x0, yy0, 112, 92, on ? U.mix(C.bg2, C.accent, 0.12) : C.bg2, on ? C.accent : C.line);
            U.text(c, name, x0 + 8, yy0 + 11, on ? C.accent : C.ink, 11);
          });
        }
        const anchor = (s) => (s === 'Root' ? [154, y0 + 150] : s === 'Calm' ? [P0('Patrol')[0] + 56, P0('Patrol')[1] + 33] : s === 'Combat' ? [P0('Chase')[0] - 56, P0('Chase')[1] + 33] : s === 'H' ? null : P0(s));
        list.forEach((e) => {
          const a = anchor(e[0]), b = e[2] === 'H' ? anchor('Root') : anchor(e[2] === 'Combat' ? 'Combat' : e[2] === 'Calm' ? 'Calm' : e[2]); if (!a || !b) return;
          const hot = f && f.t > 0 && f.edge === e;
          c.strokeStyle = hot ? C.ink : C.line + (i ? 'ff' : 'aa'); c.lineWidth = hot ? 2.5 : 1; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        });
        c.lineWidth = 1;
        if (i) { const [rx, ry] = anchor('Root'); U.circle(c, rx, ry, 4, C.ink); U.text(c, 'root', rx + 8, ry + 4, C.mute, 9); }
        m.states.forEach((s) => {
          const [x, y] = P0(s), on = s === cur;
          U.shape(c, x - 42, y - 11, 84, 22, on ? tone[s] : C.bg, on ? tone[s] : C.line);
          U.text(c, s, x, y + 4, on ? C.bg : C.ink, 10.5, 'center');
        });
        const hx = 12, hw = w - 24, hy = y1 - 18, hist = S.hist[i];
        if (f) U.text(c, `last event: ${HSM_SAYS[f.edge[1]] || f.edge[1]}`, hx, hy - 9, f.t > 0 ? C.ink : C.mute, 11);
        hist.forEach((s, k) => { c.fillStyle = tone[s]; c.fillRect(hx + (k / 240) * hw, hy, hw / 240 + 0.6, 10); });
        U.hero(c, w - 26, hy - 6, { h: 26, color: tone[cur], hurt: cur === 'Stunned' });
      });
    },
  });

  // ---------- Utility AI ----------
  const CURVES = { linear: (x) => x, quadratic: (x) => x * x, logistic: (x) => 1 / (1 + Math.exp(-12 * (x - 0.5))), inverse: (x) => 1 - x, 'inverse²': (x) => (1 - x) * (1 - x) };
  const SPOTS = { eat: 50, sleep: 330, work: 190 };
  define('utility-ai', {
    h: 388, tip: 'Move the pointer over the scene to bring the brute closer',
    hint: 'Each action multiplies a few considerations. A consideration turns one input (hunger, tiredness, danger, distance) into 0–1 through a response curve. The highest score wins, re-checked four times a second.',
    params: [choose('curve', 'Danger curve for Flee', ['linear', 'quadratic', 'logistic'], 'logistic'), range('bonus', 'Bonus for the current action', 0, 0.4, 0.1, 0.02), range('hunger', 'Hunger rate', 0.01, 0.12, 0.05, 0.01, ' /s'), range('noise', 'Noise on inputs', 0, 0.15, 0.04, 0.01)],
    init: () => ({ t: 0, tick: 0, x: 190, ex: 600, hunger: 0.3, tired: 0.2, act: 'work', sw: [], scores: {}, k: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (inPanel(I.mouse, 0, HEADER, 370, 348) && !I.auto) S.ex = U.clamp(I.mouse.x, 0, 370);
      else if (I.auto) S.ex = 280 + 200 * Math.sin(S.t * 0.35) + 60 * Math.sin(S.t * 1.3);
      S.hunger = U.clamp(S.hunger + P.hunger * dt, 0, 1); S.tired = U.clamp(S.tired + 0.03 * dt, 0, 1);
      const dist = Math.abs(S.ex - S.x), danger = U.clamp(1 - dist / 220, 0, 1);
      S.tick += dt;
      if (S.tick >= 0.25) {
        S.tick = 0; const k = S.k++, n = (s) => (U.hash(k, s) - 0.5) * 2 * P.noise;
        const inp = { hunger: U.clamp(S.hunger + n(1), 0, 1), tired: U.clamp(S.tired + n(2), 0, 1), danger: U.clamp(danger + n(3), 0, 1), food: U.clamp(Math.abs(S.x - SPOTS.eat) / 300, 0, 1) };
        const acts = {
          eat: [['hunger', 'quadratic', inp.hunger], ['food distance', 'inverse', inp.food], ['danger', 'inverse²', inp.danger]],
          sleep: [['tiredness', 'logistic', inp.tired], ['danger', 'inverse²', inp.danger]],
          work: [['always', 'linear', 0.4], ['danger', 'inverse', inp.danger]],
          flee: [['danger', P.curve, inp.danger]],
        };
        S.cons = acts; S.scores = {};
        for (const [name, list] of Object.entries(acts)) {
          let s = 1; const mod = 1 - 1 / list.length;
          for (const [, curve, x] of list) { const v = CURVES[curve](x); s *= v + (1 - v) * mod * v; }
          S.scores[name] = s * (name === S.act ? 1 + P.bonus : 1);
        }
        const best = Object.entries(S.scores).sort((a, b) => b[1] - a[1])[0][0];
        if (best !== S.act) { S.act = best; S.sw.push(S.t); }
        S.sw = S.sw.filter((x) => S.t - x < 10);
      }
      const target = S.act === 'flee' ? (S.ex > 185 ? 10 : 360) : SPOTS[S.act], d = target - S.x;
      S.moving = Math.abs(d) > 2; if (S.moving) { S.x += Math.sign(d) * Math.min(Math.abs(d), (S.act === 'flee' ? 110 : 60) * dt); S.face = Math.sign(d); }
      else if (S.act === 'eat') S.hunger = Math.max(0, S.hunger - 0.35 * dt);
      else if (S.act === 'sleep') S.tired = Math.max(0, S.tired - 0.25 * dt);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const tones = { eat: C.good, sleep: C.violet, work: C.info, flee: C.bad }, n = S.sw.length;
      U.lanes(ctx, H, [{ label: 'four actions, each a product of curves', good: n <= 6, verdict: `${S.act} · ${n} change${n === 1 ? '' : 's'} of mind in 10 s`, verdictGood: n <= 6, caption: P.bonus ? `the running action gets +${Math.round(P.bonus * 100)}%, so small noise cannot flip it back and forth` : 'with no bonus, two close scores and a little noise make it dither' }], (c, w, h) => {
        const view = 370, ground = h - 40;
        U.world(c, 0, HEADER, view, h - HEADER, { theme: 'dusk', line: ground - HEADER, ground: true });
        U.prop(c, 'chest', SPOTS.eat, ground, 18); U.prop(c, 'crate', SPOTS.work, ground, 18); U.prop(c, 'flag', SPOTS.sleep + 20, ground, 30, { color: C.violet });
        c.fillStyle = C.violet; c.fillRect(SPOTS.sleep - 18, ground - 8, 30, 8); c.fillStyle = '#f8f6ea'; c.fillRect(SPOTS.sleep - 18, ground - 10, 10, 4);
        U.hero(c, S.ex, ground, { h: 44, kind: 'brute', color: C.bad, face: S.ex > S.x ? -1 : 1 });
        U.shadow(c, S.x, ground, 0, 20);
        U.hero(c, S.x, ground, { h: 30, color: tones[S.act], face: S.face || 1, ...(S.moving && { run: S.t * 14 }), sy: S.act === 'sleep' && !S.moving ? 0.7 : 1 });
        U.bar(c, 14, ground + 16, 150, 6, S.hunger, C.good, ''); U.text(c, 'hunger', 170, ground + 23, C.mute, 10);
        U.bar(c, 220, ground + 16, 100, 6, S.tired, C.violet, ''); U.text(c, 'tired', 326, ground + 23, C.mute, 10);
        if (!S.cons) return;
        const left = view + 14, room = w - left - 12, rows = Object.keys(S.cons), best = S.act;
        rows.forEach((name, r) => {
          const y = HEADER + 10 + r * 84, on = name === best, list = S.cons[name], score = S.scores[name] || 0;
          U.shape(c, left, y, room, 76, on ? U.mix(C.bg2, tones[name], 0.25) : C.bg2, on ? tones[name] : C.line);
          U.text(c, name, left + 8, y + 16, C.ink, 11.5);
          U.text(c, score.toFixed(2), left + room - 8, y + 16, on ? C.ink : C.mute, 11, 'right');
          c.fillStyle = C.grid; c.fillRect(left + 8, y + 22, room - 16, 4); c.fillStyle = tones[name]; c.fillRect(left + 8, y + 22, (room - 16) * U.clamp(score, 0, 1), 4);
          list.forEach(([label, curve, x], k) => {
            const gx = left + 8 + k * 80, gy = y + 32, gw = 58, gh = 26, fn = CURVES[curve];
            c.fillStyle = C.bg; c.fillRect(gx, gy, gw, gh);
            U.curve(c, Array.from({ length: 16 }, (_, j) => [gx + (j / 15) * gw, gy + gh - fn(j / 15) * gh]), U.mix(tones[name], C.mute, 0.3), 2);
            U.circle(c, gx + x * gw, gy + gh - fn(x) * gh, 3, C.ink);
            U.text(c, label, gx, gy + gh + 13, C.mute, 8.5);
          });
        });
      });
    },
  });

  // ---------- Perception and stealth ----------
  const PS_MAP = tileMap(['################', '#......#.......#', '#......#.......#', '#..mm......dd..#', '#......#..dd...#', '####.###..dd...#', '#.........dd...#', '#..##..#.......#', '#..##..#####.###', '#......#.......#', '#......m.......#', '################']);
  const PS_ROUTE = [[2, 1], [5, 1], [5, 3], [4, 3], [4, 6], [2, 6], [2, 10], [6, 10], [9, 10], [12, 10], [12, 6], [12, 3], [9, 3], [6, 3], [3, 3]];
  function soundField(map, sx, sy) {
    const dist = new Map([[sy * map.w + sx, 0]]), q = [[sx, sy]];
    while (q.length) { const [x, y] = q.shift(), d = dist.get(y * map.w + x);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (map.solid(nx, ny) || dist.has(ny * map.w + nx)) continue; dist.set(ny * map.w + nx, d + 1); q.push([nx, ny]); } }
    return dist;
  }
  define('perception-and-stealth', {
    h: 300, tip: 'Move the pointer to sneak; click to make a noise',
    hint: 'The same thief and the same guard. Left: one distance check for sight and hearing, so walls do not matter. Right: a cone with a line of sight that fills a meter (faster when close, slower in the dark), and sound that travels along corridors. The rings show how far each noise carried.',
    params: [range('fov', 'Field of view', 40, 160, 100, 5, '°'), range('reach', 'Sight range', 60, 220, 150, 10, ' px'), range('loud', 'Noise loudness', 40, 240, 120, 10, ' px'), range('fill', 'Meter fill speed', 0.3, 3, 1.2, 0.1, '×')],
    init: () => ({ t: 0, p: { x: 2.5 * 20, y: 1.5 * 20, wp: 0 }, g: { x: 9.5 * 20, y: 6.5 * 20, face: Math.PI }, meter: 0, alarm: 0, unfair: 0, fair: 0, inside: false, noises: [], heard: [0, 0], made: 0, nextNoise: 2 }),
    update(S, dt, P, I) {
      const cell = 20, map = PS_MAP, p = S.p, g = S.g; S.t += dt;
      const mx = I.mouse.x % 320, my = I.mouse.y - HEADER;
      if (!I.auto && I.mouse.inside && my > 0 && my < 240) moveIn(map, cell, p, mx, my, 90, dt);
      else { const [wx, wy] = PS_ROUTE[p.wp]; if (!moveIn(map, cell, p, (wx + 0.5) * cell, (wy + 0.5) * cell, 55, dt)) p.wp = (p.wp + 1) % PS_ROUTE.length; }
      g.face = Math.PI + Math.sin(S.t * 0.5) * 1.3;
      const d = Math.hypot(p.x - g.x, p.y - g.y), ang = Math.abs(Math.atan2(Math.sin(Math.atan2(p.y - g.y, p.x - g.x) - g.face), Math.cos(Math.atan2(p.y - g.y, p.x - g.x) - g.face)));
      const los = lineOfSight(map, cell, g.x, g.y, p.x, p.y), inCone = d < P.reach && ang < (P.fov * Math.PI) / 360 && los;
      const nearNaive = d < 110;
      if (nearNaive && !S.inside) { if (!los) S.unfair++; S.naiveFlash = 0.6; }
      S.inside = nearNaive; S.naiveFlash = Math.max(0, (S.naiveFlash || 0) - dt);
      const dark = map.at(Math.floor(p.x / cell), Math.floor(p.y / cell)) === 'd';
      if (inCone) S.meter += dt * P.fill * (0.35 + 1.4 * (1 - d / P.reach)) * (dark ? 0.4 : 1); else S.meter -= dt * 0.35;
      S.meter = U.clamp(S.meter, 0, 1);
      if (S.meter >= 1 && S.alarm <= 0) { S.alarm = 1.2; S.fair++; }
      if (S.alarm > 0) { S.alarm -= dt; if (S.alarm <= 0) S.meter = 0; }
      S.nextNoise -= dt;
      const tile = map.at(Math.floor(p.x / cell), Math.floor(p.y / cell));
      if ((I.mouse.clicked && !I.auto) || (I.auto && S.nextNoise <= 0 && tile === 'm') || (I.auto && S.nextNoise < -4)) {
        S.nextNoise = 3; S.made++;
        const sx = Math.floor(p.x / cell), sy = Math.floor(p.y / cell), field = soundField(map, sx, sy), gd = field.get(Math.floor(g.y / cell) * map.w + Math.floor(g.x / cell));
        const heardNaive = d < P.loud, heardPath = gd != null && gd * cell <= P.loud;
        if (heardNaive) S.heard[0]++; if (heardPath) S.heard[1]++;
        S.noises.push({ x: p.x, y: p.y, t: 0, field, heard: [heardNaive, heardPath] });
      }
      S.noises.forEach((n) => (n.t += dt)); S.noises = S.noises.filter((n) => n.t < 1.4);
      S.dark = dark;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const cell = 20, map = PS_MAP;
      U.pair(ctx, H, [
        { label: 'distance checks only', good: false, verdict: `${S.unfair} sightings through walls · heard ${S.heard[0]}/${S.made}`, verdictGood: !S.unfair, caption: 'a radius check sees through walls and hears through rock; players call that cheating' },
        { label: 'cone + line of sight + sound paths', good: true, verdict: S.alarm > 0 ? 'spotted!' : `meter ${Math.round(S.meter * 100)}%${S.dark ? ' (dark: slower)' : ''} · heard ${S.heard[1]}/${S.made}`, verdictGood: S.alarm <= 0, caption: 'sight builds up over time so a glimpse is a warning, not a loss; sound counts steps along open tiles' },
      ], (c, w, y0, y1, i) => {
        const oy = y0, g = S.g, p = S.p;
        drawTiles(c, map, cell, 0, oy);
        if (i === 0) { c.fillStyle = (S.naiveFlash > 0 ? C.bad : C.accent) + '30'; c.beginPath(); c.arc(g.x, oy + g.y, 110, 0, Math.PI * 2); c.fill(); }
        else visibleCone(c, map, cell, 0, oy, g.x, g.y, g.face, (P.fov * Math.PI) / 180, P.reach, (S.alarm > 0 ? C.bad : C.accent) + '40');
        S.noises.forEach((n) => {
          const reach = P.loud * U.clamp(n.t / 0.6, 0, 1), alpha = U.clamp(1.4 - n.t, 0, 1);
          if (i === 0) { c.strokeStyle = C.info; c.globalAlpha = alpha; c.lineWidth = 2; c.beginPath(); c.arc(n.x, oy + n.y, reach, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1; }
          else { c.globalAlpha = alpha * 0.55; c.fillStyle = C.info; n.field.forEach((d, k) => { if (d * cell <= reach) c.fillRect((k % map.w) * cell + 3, oy + Math.floor(k / map.w) * cell + 3, cell - 6, cell - 6); }); }
          c.globalAlpha = 1;
          if (n.heard[i] && n.t > 0.5) U.tag(c, g.x, oy + g.y - 26, '?!', C.info);
        });
        bot(c, p.x, oy + p.y, C.violet, { alpha: S.dark ? 0.6 : 1 });
        bot(c, g.x, oy + g.y, i ? (S.alarm > 0 ? C.bad : C.accent) : S.naiveFlash > 0 ? C.bad : C.accent, { face: Math.cos(g.face) < 0 ? -1 : 1 });
        if (i) { c.fillStyle = C.bg; c.fillRect(g.x - 16, oy + g.y - 22, 32, 6); c.fillStyle = S.meter > 0.66 ? C.bad : C.accent; c.fillRect(g.x - 15, oy + g.y - 21, 30 * S.meter, 4); }
        else if (S.naiveFlash > 0) U.tag(c, g.x, oy + g.y - 26, '!', C.bad);
      });
    },
  });

  // ---------- GOAP planning (F.E.A.R. style) ----------
  const GOAP_FACTS = ['gunNearby', 'armed', 'ammoNearby', 'hasAmmo', 'loaded', 'enemyVisible', 'coverNearby', 'hasGrenade', 'inCover', 'atEnemy', 'enemyDead'];
  const GOAP_LABEL = { gunNearby: 'gun nearby', armed: 'holding gun', ammoNearby: 'ammo nearby', hasAmmo: 'has ammo', loaded: 'gun loaded', enemyVisible: 'sees enemy', coverNearby: 'cover nearby', hasGrenade: 'has grenade' };
  const FB = Object.fromEntries(GOAP_FACTS.map((f, i) => [f, 1 << i]));
  const GOAP_ACTIONS = [
    ['pick up gun', ['gunNearby'], [], ['armed'], ['gunNearby'], 2], ['pick up ammo', ['ammoNearby'], [], ['hasAmmo'], ['ammoNearby'], 2], ['reload', ['armed', 'hasAmmo'], [], ['loaded'], ['hasAmmo'], 1],
    ['search', [], ['enemyVisible'], ['enemyVisible'], [], 4], ['take cover', ['coverNearby', 'enemyVisible'], ['inCover'], ['inCover'], [], 1],
    ['shoot', ['loaded', 'enemyVisible'], [], ['enemyDead'], [], 3], ['shoot from cover', ['loaded', 'enemyVisible', 'inCover'], [], ['enemyDead'], [], 1],
    ['throw grenade', ['hasGrenade', 'enemyVisible'], [], ['enemyDead'], ['hasGrenade'], 4], ['charge', ['enemyVisible'], ['atEnemy'], ['atEnemy'], [], 3], ['melee', ['atEnemy'], [], ['enemyDead'], [], 5],
  ].map(([name, pre, not, add, del, cost]) => ({ name, pre: pre.reduce((m, f) => m | FB[f], 0), not: not.reduce((m, f) => m | FB[f], 0), add: add.reduce((m, f) => m | FB[f], 0), del: del.reduce((m, f) => m | FB[f], 0), cost }));
  const GOAP_SCENES = [['gunNearby', 'ammoNearby', 'coverNearby'], ['hasGrenade'], ['armed', 'hasAmmo', 'coverNearby'], ['enemyVisible', 'loaded', 'armed', 'coverNearby'], []];
  function goapStart(on) {
    const start = on.reduce((m, f) => m | FB[f], 0), nodes = [{ s: start, g: 0, parent: -1, act: null, depth: 0, state: 'open' }];
    return { start, nodes, open: [0], closed: new Map([[start, 0]]), done: false, plan: null, steps: 0 };
  }
  function goapStep(G) {
    if (G.done || !G.open.length) { G.done = true; return; }
    G.open.sort((a, b) => (G.nodes[a].g + (G.nodes[a].s & FB.enemyDead ? 0 : 1)) - (G.nodes[b].g + (G.nodes[b].s & FB.enemyDead ? 0 : 1)));
    const id = G.open.shift(), n = G.nodes[id]; n.state = 'closed'; G.steps++;
    if (n.s & FB.enemyDead) { n.state = 'goal'; G.done = true; const plan = []; for (let k = id; G.nodes[k].act; k = G.nodes[k].parent) plan.unshift(G.nodes[k].act); G.plan = { list: plan, cost: n.g, id }; return; }
    for (const a of GOAP_ACTIONS) {
      if ((n.s & a.pre) !== a.pre || (n.s & a.not)) continue;
      const s = (n.s | a.add) & ~a.del, g = n.g + a.cost;
      if (G.closed.has(s) && G.closed.get(s) <= g) continue;
      G.closed.set(s, g); G.nodes.push({ s, g, parent: id, act: a, depth: n.depth + 1, state: 'open' }); G.open.push(G.nodes.length - 1);
    }
  }
  define('goap-planning', {
    h: 340, tip: 'Click a fact on the left to change the world and plan again',
    hint: 'The soldier wants one thing: the enemy dead. The facts on the left are true now. Each dot in the middle is the world after one more action, and the green path is the cheapest way to the goal. Click a fact, such as the gun, and he finds another plan.',
    params: [range('speed', 'Expansions per second', 1, 40, 6), toggle('auto', 'Change the facts on its own', true)],
    init: () => ({ on: [...GOAP_SCENES[0]], scene: 0, G: goapStart(GOAP_SCENES[0]), acc: 0, hold: 0 }),
    update(S, dt, P, I) {
      const chips = ['gunNearby', 'armed', 'ammoNearby', 'hasAmmo', 'loaded', 'enemyVisible', 'coverNearby', 'hasGrenade'];
      if (I.mouse.clicked && I.mouse.x < 170) { const k = Math.floor((I.mouse.y - HEADER - 12) / 34); if (k >= 0 && k < chips.length) { const f = chips[k]; S.on = S.on.includes(f) ? S.on.filter((x) => x !== f) : [...S.on, f]; S.G = goapStart(S.on); S.hold = 0; } }
      S.acc += P.speed * dt; while (S.acc >= 1) { S.acc--; goapStep(S.G); }
      if (S.G.done) { S.hold += dt; if (P.auto && S.hold > 3.5) { S.scene = (S.scene + 1) % GOAP_SCENES.length; S.on = [...GOAP_SCENES[S.scene]]; S.G = goapStart(S.on); S.hold = 0; } }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const G = S.G, plan = G.plan;
      U.lanes(ctx, H, [{ label: 'goal: enemy dead · A* over world states', good: true, verdict: G.done ? (plan ? `expanded ${G.steps} states · plan cost ${plan.cost}` : `no plan after ${G.steps} states`) : `searching… ${G.steps} expanded, ${G.open.length} open`, verdictGood: !!plan || !G.done, caption: 'no designer wrote "if no gun, find a gun": the chain of steps falls out of preconditions and effects' }], (c, w, h) => {
        const chips = ['gunNearby', 'armed', 'ammoNearby', 'hasAmmo', 'loaded', 'enemyVisible', 'coverNearby', 'hasGrenade'];
        chips.forEach((f, k) => { const on = S.on.includes(f), y = HEADER + 12 + k * 34; U.shape(c, 12, y, 150, 26, on ? U.mix(C.bg2, C.good, 0.35) : C.bg2, on ? C.good : C.line); U.circle(c, 26, y + 13, 5, on ? C.good : C.bg, on ? null : C.mute); U.text(c, GOAP_LABEL[f], 38, y + 17, on ? C.ink : C.mute, 11); });
        const tx = 186, tw = 250, ty = HEADER + 14, th = h - HEADER - 30, maxD = Math.max(4, ...G.nodes.map((n) => n.depth)), byDepth = {};
        const pos = G.nodes.map((n) => { const k = (byDepth[n.depth] = (byDepth[n.depth] || 0) + 1) - 1; return [tx + 12 + (n.depth / maxD) * (tw - 24), ty + 10 + k * 13]; });
        const onPlan = new Set(); if (plan) for (let k = plan.id; k >= 0; k = G.nodes[k].parent) onPlan.add(k);
        G.nodes.forEach((n, k) => { if (n.parent < 0) return; const [x0, y0] = pos[n.parent], [x1, y1] = pos[k]; c.strokeStyle = onPlan.has(k) ? C.good : C.line; c.lineWidth = onPlan.has(k) ? 2.5 : 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, Math.min(y1, ty + th)); c.stroke(); });
        c.lineWidth = 1;
        G.nodes.forEach((n, k) => { const [x, y] = pos[k]; if (y > ty + th) return; const col = n.state === 'goal' ? C.good : n.state === 'closed' ? C.ink : C.accent; c.fillStyle = onPlan.has(k) ? C.good : col; c.fillRect(x - 3, y - 3, 6, 6); });
        U.text(c, 'start', tx + 4, ty + th + 12, C.mute, 9); U.text(c, 'deeper →', tx + tw - 8, ty + th + 12, C.mute, 9, 'right');
        const px = 448, pw = w - px - 12;
        U.text(c, plan ? 'plan' : G.done ? 'no plan' : 'planning…', px, HEADER + 22, plan ? C.good : C.mute, 11);
        (plan ? plan.list : []).forEach((a, k) => { const y = HEADER + 32 + k * 36; U.shape(c, px, y, pw, 28, C.bg2, C.good); U.text(c, `${k + 1}. ${a.name}`, px + 10, y + 18, C.ink, 11); U.text(c, `+${a.cost}`, px + pw - 10, y + 18, C.mute, 10, 'right'); if (k < plan.list.length - 1) U.arrow(c, px + 20, y + 28, px + 20, y + 36, C.line, 1); });
        if (plan) U.hero(c, px + pw - 30, h - 20, { h: 34, color: C.good });
      });
    },
  });

  // ---------- Navigation mesh generation ----------
  const NW = 30, NH = 24;
  function navDefault() { const g = new Uint8Array(NW * NH); const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * NW + x] = 1; }; box(7, 0, 9, 14); box(16, 9, 18, 23); box(23, 3, 27, 6); box(2, 18, 10, 19); box(23, 13, 25, 15); return g; }
  function navErode(g, r) { const out = new Uint8Array(NW * NH); for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) { let ok = 1; for (let dy = -r; dy <= r && ok; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= NW || yy >= NH || g[yy * NW + xx]) { ok = 0; break; } } out[y * NW + x] = ok; } return out; }
  function navRects(walk) {
    const id = new Int32Array(NW * NH).fill(-1), rects = [];
    for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
      if (!walk[y * NW + x] || id[y * NW + x] >= 0) continue;
      let w = 1; while (x + w < NW && walk[y * NW + x + w] && id[y * NW + x + w] < 0) w++;
      let h = 1; grow: while (y + h < NH) { for (let k = 0; k < w; k++) if (!walk[(y + h) * NW + x + k] || id[(y + h) * NW + x + k] >= 0) break grow; h++; }
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) id[yy * NW + xx] = rects.length;
      rects.push({ x, y, w, h });
    }
    const links = rects.map(() => []);
    rects.forEach((a, i) => rects.forEach((b, j) => {
      if (i >= j) return; let p = null;
      if (a.x + a.w === b.x || b.x + b.w === a.x) { const x = a.x + a.w === b.x ? b.x : a.x, y0 = Math.max(a.y, b.y), y1 = Math.min(a.y + a.h, b.y + b.h); if (y1 > y0) p = [[x, y0], [x, y1]]; }
      if (a.y + a.h === b.y || b.y + b.h === a.y) { const y = a.y + a.h === b.y ? b.y : a.y, x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w); if (x1 > x0) p = [[x0, y], [x1, y]]; }
      if (p) { links[i].push([j, p]); links[j].push([i, p]); }
    }));
    return { id, rects, links };
  }
  function astar(n, start, goal, neighbors, h) {
    const g = new Map([[start, 0]]), from = new Map(), open = [start], seen = new Set(); let expanded = 0;
    while (open.length) {
      open.sort((a, b) => g.get(a) + h(a) - (g.get(b) + h(b))); const cur = open.shift(); if (seen.has(cur)) continue; seen.add(cur); expanded++;
      if (cur === goal) { const path = [cur]; while (from.has(path[0])) path.unshift(from.get(path[0])); return { path, expanded, seen }; }
      for (const [nb, cost] of neighbors(cur)) { const ng = g.get(cur) + cost; if (!g.has(nb) || ng < g.get(nb)) { g.set(nb, ng); from.set(nb, cur); open.push(nb); } }
    }
    return { path: null, expanded, seen };
  }
  const cross2 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  // string pulling through a list of portals [left, right] (screen coordinates, y down; cross > 0 means "to the right")
  function funnel(portals) {
    const pts = [portals[0][0]]; let apex = portals[0][0], left = apex, right = apex, li = 0, ri = 0;
    const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
    for (let i = 1; i < portals.length; i++) {
      const [pl, pr] = portals[i];
      if (cross2(apex, right, pr) <= 0) {
        if (same(apex, right) || cross2(apex, left, pr) > 0) { right = pr; ri = i; }
        else { pts.push(left); apex = left; ri = li; right = apex; i = li; continue; }
      }
      if (cross2(apex, left, pl) >= 0) {
        if (same(apex, left) || cross2(apex, right, pl) < 0) { left = pl; li = i; }
        else { pts.push(right); apex = right; li = ri; left = apex; i = ri; continue; }
      }
    }
    const end = portals[portals.length - 1][0]; if (!same(pts[pts.length - 1], end)) pts.push(end);
    return pts;
  }
  define('navmesh-generation', {
    h: 300, fidelity: 'model', modelNote: 'Builds the mesh from grid cells merged into rectangles instead of Recast’s voxel regions, contours and convex polygons; the erosion by agent radius, the A* over polygons and the funnel string-pulling are the real steps.',
    tip: 'Drag on either map to paint or erase walls',
    hint: 'Left: A* on the raw grid, one node per cell. Right: the same walkable space eroded by the agent’s radius, merged into large convex rectangles, searched as a graph of rectangles and then pulled tight through the doorways between them (the funnel algorithm).',
    params: [range('radius', 'Agent radius', 0, 2, 1, 1, ' cells'), toggle('polys', 'Show the polygons', true), toggle('diag', 'Grid A*: 8-way moves', false)],
    init: () => ({ grid: navDefault(), key: '', paint: null, t: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse, cx = Math.floor(((m.x % 320) - 10) / 10), cy = Math.floor((m.y - HEADER - 4) / 10);
      if (m.down && !I.auto && cx >= 0 && cy >= 0 && cx < NW && cy < NH) { if (S.paint == null) S.paint = S.grid[cy * NW + cx] ? 0 : 1; if (S.grid[cy * NW + cx] !== S.paint) { S.grid[cy * NW + cx] = S.paint; S.key = ''; } } else if (!m.down) S.paint = null;
      const key = `${P.radius}|${P.diag}`; if (key === S.key) return; S.key = key;
      const walk = navErode(S.grid, P.radius), start = [1 + P.radius, NH - 2 - P.radius], goal = [NW - 2 - P.radius, 1 + P.radius];
      [start, goal].forEach(([x, y]) => { for (let dy = -P.radius; dy <= P.radius; dy++) for (let dx = -P.radius; dx <= P.radius; dx++) { S.grid[(y + dy) * NW + x + dx] = 0; } });
      const walk2 = navErode(S.grid, P.radius); walk.set(walk2);
      const dirs = P.diag ? [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] : [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]];
      const gs = astar(NW * NH, start[1] * NW + start[0], goal[1] * NW + goal[0], (k) => { const x = k % NW, y = Math.floor(k / NW); return dirs.filter(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < NW && ny < NH && walk[ny * NW + nx] && walk[y * NW + nx] && walk[ny * NW + x]; }).map(([dx, dy, c]) => [(y + dy) * NW + x + dx, c]); },
        (k) => { const dx = Math.abs((k % NW) - goal[0]), dy = Math.abs(Math.floor(k / NW) - goal[1]); return P.diag ? Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy) : dx + dy; });
      const nav = navRects(walk), ctr = (r) => [r.x + r.w / 2, r.y + r.h / 2], a = nav.id[start[1] * NW + start[0]], b = nav.id[goal[1] * NW + goal[0]];
      const ps = astar(nav.rects.length, a, b, (i) => nav.links[i].map(([j]) => [j, Math.hypot(ctr(nav.rects[i])[0] - ctr(nav.rects[j])[0], ctr(nav.rects[i])[1] - ctr(nav.rects[j])[1])]), (i) => Math.hypot(ctr(nav.rects[i])[0] - goal[0] - 0.5, ctr(nav.rects[i])[1] - goal[1] - 0.5));
      let line = null;
      if (ps.path) {
        const sp = [start[0] + 0.5, start[1] + 0.5], gp = [goal[0] + 0.5, goal[1] + 0.5], portals = [[sp, sp]];
        for (let k = 0; k < ps.path.length - 1; k++) {
          const [p, q] = nav.links[ps.path[k]].find(([j]) => j === ps.path[k + 1])[1], from = k ? portals[portals.length - 1][0] : sp, c0 = ctr(nav.rects[ps.path[k]]), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          void from; portals.push(cross2(c0, mid, p) < 0 ? [p, q] : [q, p]);
        }
        portals.push([gp, gp]); line = funnel(portals);
      }
      const len = (pts) => pts.reduce((s, p, k) => (k ? s + Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0);
      const gridPts = gs.path ? gs.path.map((k) => [(k % NW) + 0.5, Math.floor(k / NW) + 0.5]) : null;
      Object.assign(S, { walk, start, goal, gs, nav, ps, line, gridPts, lens: [gridPts ? len(gridPts) : 0, line ? len(line) : 0] });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.nav) return;
      const turns = (pts) => (pts ? pts.filter((p, k) => k && k < pts.length - 1 && cross2(pts[k - 1], p, pts[k + 1]) !== 0).length : 0);
      U.pair(ctx, H, [
        { label: `grid A*: ${NW * NH} nodes`, good: false, verdict: S.gridPts ? `searched ${S.gs.expanded} cells · ${turns(S.gridPts)} turns · ${S.lens[0].toFixed(1)} m` : 'no path', verdictGood: false, caption: 'one node per cell: many nodes to search and a staircase path to smooth afterwards' },
        { label: `navmesh: ${S.nav.rects.length} polygons`, good: true, verdict: S.line ? `searched ${S.ps.expanded} polygons · ${S.line.length - 2} corners · ${S.lens[1].toFixed(1)} m` : 'no path', verdictGood: !!S.line, caption: `walls grown by the agent radius (${P.radius} cell${P.radius === 1 ? '' : 's'}) so the path can hug corners without clipping` },
      ], (c, w, y0, y1, i) => {
        const T = 10, ox = 10, oy = y0 + 4, X = ([x, y]) => [ox + x * T, oy + y * T];
        c.fillStyle = '#2b3a3d'; c.fillRect(ox, oy, NW * T, NH * T);
        for (let k = 0; k < NW * NH; k++) {
          const x = ox + (k % NW) * T, y = oy + Math.floor(k / NW) * T;
          if (S.grid[k]) { c.fillStyle = '#566870'; c.fillRect(x, y, T, T); c.fillStyle = '#3c4a52'; c.fillRect(x, y + T - 3, T, 3); }
          else if (!S.walk[k]) { c.fillStyle = C.bad + '30'; c.fillRect(x, y, T, T); }
        }
        if (i === 0) {
          S.gs.seen.forEach((k) => { c.fillStyle = C.accent + '40'; c.fillRect(ox + (k % NW) * T + 2, oy + Math.floor(k / NW) * T + 2, T - 4, T - 4); });
          if (S.gridPts) U.curve(c, S.gridPts.map(X), C.ink, 3);
        } else {
          const onPath = new Set(S.ps.path || []);
          S.nav.rects.forEach((r, k) => { if (onPath.has(k)) { c.fillStyle = C.info + '33'; c.fillRect(ox + r.x * T, oy + r.y * T, r.w * T, r.h * T); } if (P.polys) { c.strokeStyle = onPath.has(k) ? C.info : '#ffffff30'; c.strokeRect(ox + r.x * T + 0.5, oy + r.y * T + 0.5, r.w * T - 1, r.h * T - 1); } });
          if (S.line) U.curve(c, S.line.map(X), C.ink, 3);
          (S.line || []).slice(1, -1).forEach((p) => U.circle(c, ...X(p), 3, C.accent));
        }
        U.circle(c, ...X([S.start[0] + 0.5, S.start[1] + 0.5]), 5, C.good, C.bg);
        U.prop(c, 'flag', ...X([S.goal[0] + 0.7, S.goal[1] + 1]), 18);
      });
    },
  });

  // ---------- Reciprocal velocity obstacles (ORCA, after the RVO2 library) ----------
  const EPS = 1e-5, det = (a, b) => a[0] * b[1] - a[1] * b[0], dot = (a, b) => a[0] * b[0] + a[1] * b[1];
  function lp1(lines, no, r, opt, dirOpt, res) {
    const L = lines[no], dp = dot(L.p, L.d), disc = dp * dp + r * r - dot(L.p, L.p); if (disc < 0) return false;
    const sq = Math.sqrt(disc); let tL = -dp - sq, tR = -dp + sq;
    for (let i = 0; i < no; i++) {
      const den = det(L.d, lines[i].d), num = det(lines[i].d, [L.p[0] - lines[i].p[0], L.p[1] - lines[i].p[1]]);
      if (Math.abs(den) <= EPS) { if (num < 0) return false; continue; }
      const t = num / den; if (den >= 0) tR = Math.min(tR, t); else tL = Math.max(tL, t); if (tL > tR) return false;
    }
    let t; if (dirOpt) t = dot(opt, L.d) > 0 ? tR : tL; else t = U.clamp(dot(L.d, [opt[0] - L.p[0], opt[1] - L.p[1]]), tL, tR);
    res[0] = L.p[0] + t * L.d[0]; res[1] = L.p[1] + t * L.d[1]; return true;
  }
  function lp2(lines, r, opt, dirOpt, res) {
    if (dirOpt) { res[0] = opt[0] * r; res[1] = opt[1] * r; } else if (dot(opt, opt) > r * r) { const l = Math.hypot(...opt); res[0] = (opt[0] / l) * r; res[1] = (opt[1] / l) * r; } else { res[0] = opt[0]; res[1] = opt[1]; }
    for (let i = 0; i < lines.length; i++) if (det(lines[i].d, [lines[i].p[0] - res[0], lines[i].p[1] - res[1]]) > 0) { const keep = [res[0], res[1]]; if (!lp1(lines, i, r, opt, dirOpt, res)) { res[0] = keep[0]; res[1] = keep[1]; return i; } }
    return lines.length;
  }
  function lp3(lines, begin, r, res) {
    let dist = 0;
    for (let i = begin; i < lines.length; i++) {
      if (det(lines[i].d, [lines[i].p[0] - res[0], lines[i].p[1] - res[1]]) <= dist) continue;
      const proj = [];
      for (let j = 0; j < i; j++) {
        const dd = det(lines[i].d, lines[j].d); let p;
        if (Math.abs(dd) <= EPS) { if (dot(lines[i].d, lines[j].d) > 0) continue; p = [(lines[i].p[0] + lines[j].p[0]) / 2, (lines[i].p[1] + lines[j].p[1]) / 2]; }
        else { const t = det(lines[j].d, [lines[i].p[0] - lines[j].p[0], lines[i].p[1] - lines[j].p[1]]) / dd; p = [lines[i].p[0] + t * lines[i].d[0], lines[i].p[1] + t * lines[i].d[1]]; }
        const d = [lines[j].d[0] - lines[i].d[0], lines[j].d[1] - lines[i].d[1]], l = Math.hypot(...d) || 1; proj.push({ p, d: [d[0] / l, d[1] / l] });
      }
      const keep = [res[0], res[1]]; if (lp2(proj, r, [-lines[i].d[1], lines[i].d[0]], true, res) < proj.length) { res[0] = keep[0]; res[1] = keep[1]; }
      dist = det(lines[i].d, [lines[i].p[0] - res[0], lines[i].p[1] - res[1]]);
    }
  }
  function orcaVelocity(a, agents, tau, dt, R, vmax) {
    const lines = [], inv = 1 / tau;
    for (const b of agents) {
      if (b === a) continue;
      const rp = [b.x - a.x, b.y - a.y], rv = [a.vx - b.vx, a.vy - b.vy], d2 = dot(rp, rp), cr = 2 * R, cr2 = cr * cr;
      if (d2 > (vmax * tau * 2 + cr) ** 2) continue;
      let dir, u;
      if (d2 > cr2) {
        const w = [rv[0] - inv * rp[0], rv[1] - inv * rp[1]], wl2 = dot(w, w), dp1 = dot(w, rp);
        if (dp1 < 0 && dp1 * dp1 > cr2 * wl2) { const wl = Math.sqrt(wl2), uw = [w[0] / wl, w[1] / wl]; dir = [uw[1], -uw[0]]; u = [(cr * inv - wl) * uw[0], (cr * inv - wl) * uw[1]]; }
        else {
          const leg = Math.sqrt(d2 - cr2);
          dir = det(rp, w) > 0 ? [(rp[0] * leg - rp[1] * cr) / d2, (rp[0] * cr + rp[1] * leg) / d2] : [-(rp[0] * leg + rp[1] * cr) / d2, -(-rp[0] * cr + rp[1] * leg) / d2];
          const dp2 = dot(rv, dir); u = [dp2 * dir[0] - rv[0], dp2 * dir[1] - rv[1]];
        }
      } else {
        const it = 1 / dt, w = [rv[0] - it * rp[0], rv[1] - it * rp[1]], wl = Math.hypot(...w) || 1e-6, uw = [w[0] / wl, w[1] / wl];
        dir = [uw[1], -uw[0]]; u = [(cr * it - wl) * uw[0], (cr * it - wl) * uw[1]];
      }
      lines.push({ p: [a.vx + 0.5 * u[0], a.vy + 0.5 * u[1]], d: dir });
    }
    const res = [0, 0], fail = lp2(lines, vmax, [a.px, a.py], false, res);
    if (fail < lines.length) lp3(lines, fail, vmax, res);
    return { v: res, lines };
  }
  define('rvo-crowd-avoidance', {
    h: 320, tip: 'Click to start the crowd again',
    hint: 'Every robot wants the spot straight across the circle. Left: each one aims at its goal and is pushed away by neighbors that get too close. Right: ORCA. Each robot assumes the other will dodge half of the way, turns every neighbor into a half-plane of forbidden velocities, and picks the allowed velocity closest to the one it wants. The small picture shows them for the robot with the white ring: each point is a speed and a direction, and the pink ones would lead to a collision. The red arrow is what it wants, the white one what it takes.',
    params: [range('n', 'Robots', 4, 36, 18, 1, '', { reset: true }), range('tau', 'Time horizon', 0.5, 5, 2, 0.25, ' s'), range('speed', 'Max speed', 30, 120, 60, 5, ' px/s')],
    init(P) {
      // a perfectly symmetric ring is a known ORCA deadlock (every solution is radial), so the starts are jittered; the goals stay evenly spaced, or two robots would want the same spot
      const make = () => Array.from({ length: P.n }, (_, i) => { const even = (i / P.n) * Math.PI * 2, a = even + Math.sin(i * 12.9898) * 0.3, b = even + Math.PI, R = 104; return { x: Math.cos(a) * R, y: Math.sin(a) * R, gx: Math.cos(b) * R, gy: Math.sin(b) * R, vx: 0, vy: 0, px: 0, py: 0, hue: i / P.n }; });
      return { t: 0, A: [make(), make()], bumps: [0, 0], touch: [new Set(), new Set()], done: [null, null], lines: [], n: P.n };
    },
    update(S, dt, P, I) {
      if (I.mouse.clicked || S.n !== P.n) Object.assign(S, this.init(P));
      const R = 7, h = 1 / 60; S.t += dt;
      for (let step = 0; step < Math.round(dt / h); step++) {
        S.A.forEach((list, li) => {
          list.forEach((a) => { const dx = a.gx - a.x, dy = a.gy - a.y, d = Math.hypot(dx, dy), s = Math.min(P.speed, d / 0.5); a.px = d > 0.1 ? (dx / d) * s : 0; a.py = d > 0.1 ? (dy / d) * s : 0; });
          const next = list.map((a, k) => {
            if (li === 1) { const r = orcaVelocity(a, list, P.tau, h, R, P.speed); if (k === 0) S.lines = r.lines; return r.v; }
            let vx = a.px, vy = a.py;
            list.forEach((b) => { if (b === a) return; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d < 3 * R && d > 0.01) { const push = ((3 * R - d) / (3 * R)) * P.speed * 1.2; vx += (dx / d) * push; vy += (dy / d) * push; } });
            const l = Math.hypot(vx, vy); return l > P.speed ? [(vx / l) * P.speed, (vy / l) * P.speed] : [vx, vy];
          });
          list.forEach((a, k) => { a.vx = next[k][0]; a.vy = next[k][1]; a.x += a.vx * h; a.y += a.vy * h; });
          const was = S.touch[li], now = (S.touch[li] = new Set()); // a bump is counted once, when two robots start to overlap
          for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) < 2 * R - 1) { const pair = i * 100 + j; now.add(pair); if (!was.has(pair)) S.bumps[li]++; }
          if (S.done[li] == null && list.every((a) => Math.hypot(a.gx - a.x, a.gy - a.y) < 4)) S.done[li] = S.t;
        });
      }
      if ((S.done[0] != null && S.done[1] != null && S.t > Math.max(...S.done) + 2) || S.t > 28) Object.assign(S, this.init(P));
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const verdict = (i) => { const home = S.A[i].filter((a) => Math.hypot(a.gx - a.x, a.gy - a.y) < 4).length; return `${S.bumps[i]} bump${S.bumps[i] === 1 ? '' : 's'} · ${S.done[i] != null ? `all across in ${S.done[i].toFixed(1)} s` : `${home} of ${S.A[i].length} across`}`; };
      U.pair(ctx, H, [
        { label: 'aim at the goal, get pushed apart', good: false, verdict: verdict(0), verdictGood: S.bumps[0] < 1, caption: 'pushes only start once robots are already close, so the middle jams and they shove through each other' },
        { label: 'ORCA: pick a velocity that cannot collide', good: true, verdict: verdict(1), verdictGood: S.bumps[1] < 3, caption: `each robot plans ${P.tau} s ahead and takes half the dodge; it needs no talk between robots, only their positions and velocities` },
      ], (c, w, y0, y1, i) => {
        const cx = 138, cy = (y0 + y1) / 2, list = S.A[i];
        c.fillStyle = C.bg2; c.fillRect(0, y0, w, y1 - y0);
        c.strokeStyle = C.grid; c.beginPath(); c.arc(cx, cy, 104, 0, Math.PI * 2); c.stroke();
        list.forEach((a) => { const col = `hsl(${Math.round(a.hue * 360)},60%,62%)`; c.fillStyle = col + ''; c.globalAlpha = 0.35; c.fillRect(cx + a.gx - 2, cy + a.gy - 2, 4, 4); c.globalAlpha = 1; });
        list.forEach((a, k) => {
          const col = `hsl(${Math.round(a.hue * 360)},60%,62%)`, x = cx + a.x, y = cy + a.y;
          U.circle(c, x, y, 7, col, i === 1 && k === 0 ? C.ink : C.bg);
          c.strokeStyle = C.ink; c.beginPath(); c.moveTo(x, y); c.lineTo(x + a.vx * 0.15, y + a.vy * 0.15); c.stroke();
        });
        let pairsNow = 0; list.forEach((a, k) => list.forEach((b, j) => { if (j > k && Math.hypot(a.x - b.x, a.y - b.y) < 13) { pairsNow++; U.circle(c, cx + (a.x + b.x) / 2, cy + (a.y + b.y) / 2, 9, null, C.bad); } }));
        if (i === 1) {
          const ix = w - 44, iy = y1 - 48, sc = 36 / P.speed, a = list[0];
          c.fillStyle = C.bg; c.fillRect(ix - 42, iy - 42, 84, 84); c.save(); c.beginPath(); c.rect(ix - 42, iy - 42, 84, 84); c.clip();
          U.circle(c, ix, iy, 36, '#ffffff0d', C.line);
          // every square is a velocity: pink when at least one neighbor forbids it
          for (let gy = -36; gy < 36; gy += 3) for (let gx = -36; gx < 36; gx += 3) { const x = gx + 1.5, y = gy + 1.5; if (x * x + y * y > 36 * 36) continue; const vx = x / sc, vy = y / sc; c.fillStyle = S.lines.some((L) => L.d[0] * (vy - L.p[1]) - L.d[1] * (vx - L.p[0]) < 0) ? U.mix(C.bad, C.bg, 0.45) : U.mix(C.good, C.bg, 0.6); c.fillRect(ix + gx, iy + gy, 3, 3); }
          U.arrow(c, ix, iy, ix + a.px * sc, iy + a.py * sc, C.accent, 2); U.arrow(c, ix, iy, ix + a.vx * sc, iy + a.vy * sc, C.ink, 2);
          c.restore();
          U.text(c, U.phone ? 'pink: hits' : 'pink: would collide', w - 6, iy - 46, C.bad, 10, 'right');
        }
        void pairsNow;
      });
    },
  });

  // ---------- AI director ----------
  function directorLane(kind) { return { kind, hp: 100, enemies: [], intensity: 0, phase: 'build up', phaseT: 0, spawnT: 0, lastHit: 99, hist: [], over: 0, bored: 0, total: 0, downs: 0, killT: 0 }; }
  function directorStep(L, dt, P) {
    L.phaseT += dt; L.spawnT += dt; L.lastHit += dt; L.total += dt;
    const spawn = (n) => { for (let k = 0; k < n; k++) L.enemies.push({ a: Math.random() * Math.PI * 2, d: 1 + Math.random() * 0.3 }); };
    if (L.kind === 'timer') { if (L.spawnT >= 7) { L.spawnT = 0; spawn(6); } }
    else {
      if (L.phase === 'build up') { if (L.spawnT >= 2 && L.enemies.length < 7) { L.spawnT = 0; spawn(Math.min(4, 2 + Math.floor(L.phaseT / 3))); } /* waves grow until the player feels it */ if (L.intensity >= P.peak || L.hp < 50) { L.phase = 'peak'; L.phaseT = 0; } }
      else if (L.phase === 'peak') { if (L.phaseT > 3 || L.hp < 35) { L.phase = 'fade'; L.phaseT = 0; } }
      else if (L.phase === 'fade') { L.enemies.forEach((e) => { e.d = Math.min(1.3, e.d + dt * 0.6); }); if (L.intensity < 0.3) { L.enemies = []; L.phase = 'relax'; L.phaseT = 0; } }
      else if (L.phase === 'relax') { if (L.phaseT > P.relax) { L.phase = 'build up'; L.phaseT = 0; L.spawnT = 99; } }
    }
    let damage = 0;
    L.enemies.forEach((e) => { e.d = Math.max(0.12, e.d - dt / 3); if (e.d <= 0.12) damage += 3.2 * dt; });
    L.killT += dt;
    if (L.enemies.length && L.killT >= 1 / P.skill) { L.killT = 0; L.enemies.sort((a, b) => a.d - b.d); const e = L.enemies.shift(); L.intensity += e.d < 0.4 ? 0.05 : 0.015; }
    if (damage > 0) { L.hp -= damage; L.intensity += damage * 0.012; L.lastHit = 0; }
    if (L.hp <= 0) { L.downs++; L.hp = 100; L.enemies = []; }
    L.hp = Math.min(100, L.hp + 1.5 * dt);
    if (L.lastHit > 1.5) L.intensity -= 0.07 * dt;
    L.intensity = U.clamp(L.intensity, 0, 1);
    if (L.hp < 30) L.over += dt; if (!L.enemies.length && L.intensity < 0.15) L.bored += dt;
  }
  define('ai-director', {
    h: 340, tip: 'Click to set off an alarm: a big wave in both lanes',
    hint: 'Two runs of the same survivor. Top: a wave every 7 seconds no matter what. Bottom: a director that tracks how stressed the survivor is (intensity), builds up to a peak, then holds enemies back so the player can breathe. The curve is the stress of the player. Behind it the bands name what the director is doing.',
    params: [range('skill', 'Player kills per second', 0.6, 3, 1.4, 0.1), range('peak', 'Peak intensity', 0.5, 1, 0.8, 0.05), range('relax', 'Relax time', 2, 20, 8, 1, ' s'), range('speed', 'Time speed', 1, 6, 3, 0.5, '×')],
    init: () => ({ L: [directorLane('timer'), directorLane('director')], acc: 0, t: 0 }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) S.L.forEach((L) => { for (let k = 0; k < 12; k++) L.enemies.push({ a: Math.random() * Math.PI * 2, d: 1 }); });
      const h = 1 / 30; S.acc += dt * P.speed;
      while (S.acc >= h) { S.acc -= h; S.t += h; S.L.forEach((L) => { directorStep(L, h, P); if (Math.round(S.t / h) % 6 === 0) { L.hist.push({ i: L.intensity, n: L.enemies.length, ph: L.phase }); if (L.hist.length > 200) L.hist.shift(); } }); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const pct = (L, v) => `${Math.round((100 * v) / Math.max(1, L.total))}%`, PH = { 'build up': C.accent, peak: C.bad, fade: C.violet, relax: C.good };
      U.lanes(ctx, H, S.L.map((L, i) => ({
        label: i ? `director: ${L.phase}` : 'a wave every 7 s', good: !!i,
        verdict: `overwhelmed ${pct(L, L.over)} · bored ${pct(L, L.bored)} · downed ${L.downs}`, verdictGood: L.total < 30 ? null : L.over / L.total < 0.15 && L.bored / L.total < 0.25,
        caption: i ? 'pressure rises to a peak, then backs off for a while; the pacing follows the player, not the clock' : 'a strong player is bored between waves, a weak one never gets to recover',
      })), (c, w, h, i) => {
        const L = S.L[i], ax = 90, ay = HEADER + (h - HEADER - 12) / 2, rad = 58;
        c.fillStyle = C.bg2; c.fillRect(12, HEADER + 4, 156, h - HEADER - 20);
        U.circle(c, ax, ay, rad, '#ffffff08', C.grid);
        L.enemies.forEach((e) => U.hero(c, ax + Math.cos(e.a) * rad * e.d, ay + Math.sin(e.a) * rad * e.d + 6, { h: 14, kind: 'brute', color: C.bad }));
        U.hero(c, ax, ay + 10, { h: 20, color: L.hp < 40 ? C.bad : C.info, hurt: L.lastHit < 0.2 });
        c.fillStyle = C.bg; c.fillRect(ax - 22, ay + 16, 44, 5); c.fillStyle = L.hp < 40 ? C.bad : C.good; c.fillRect(ax - 21, ay + 17, 42 * (L.hp / 100), 3);
        const gx = 184, gw = w - gx - 12, gy0 = HEADER + 6, gh = h - HEADER - 24, n = L.hist.length;
        c.fillStyle = C.bg2; c.fillRect(gx, gy0, gw, gh);
        if (i) L.hist.forEach((s, k) => { c.fillStyle = PH[s.ph] + '26'; c.fillRect(gx + (k / 200) * gw, gy0, gw / 200 + 0.5, gh); });
        c.fillStyle = C.bad; c.globalAlpha = 0.5; c.fillRect(gx, gy0 + gh * 0.1, gw, 1); c.globalAlpha = 1;
        U.area(c, L.hist.map((s, k) => [gx + (k / 200) * gw, gy0 + gh - s.i * gh]), gy0 + gh, i ? C.info : C.accent, { alpha: 0.35, step: 3, edge: 2 });
        L.hist.forEach((s, k) => { if (k % 3) return; c.fillStyle = C.bad; c.fillRect(gx + (k / 200) * gw, gy0 + gh - Math.min(gh, s.n * 3), 2, Math.min(gh, s.n * 3)); });
        U.text(c, 'how stressed the player is', gx + 6, gy0 + 12, C.ink, 10);
        if (i && n) for (let k = 0, from = 0; k <= n; k++) if (k === n || L.hist[k].ph !== L.hist[from].ph) { const at = gx + (from / 200) * gw, wide = ((k - from) / 200) * gw, name = L.hist[from].ph; if (wide > name.length * 6 + 6) U.text(c, name, at + wide / 2, gy0 + 28, C.ink, 10, 'center'); from = k; }
      });
    },
  });

  // ---------- Untangling the update loop ----------
  // A hero runs at a speed that changes over time, the camera follows it. Frame times vary.
  // Tangled: objects update in list order, and the camera was created first, so it centers on where the hero was last frame.
  // Phased: input, then movement, then the camera, then drawing: the camera always reads this frame's position.
  function loopLane() { return { x: 0, camX: 0, v: 0, hist: [], t: 0, frame: 0, worst: 0 } }
  define('untangling-the-update-loop', {
    h: 320, tip: 'Click to drop a long frame (a hitch) into both loops',
    hint: 'The same hero, camera and frame times in both lanes. Top: every object updates in the order it was created, and the camera was created before the hero, so it frames the hero where it stood last frame. Bottom: the loop runs fixed phases (input, movement, camera, draw), so the camera always reads this frame’s position. The graph is where the hero lands on screen, frame by frame.',
    params: [range('jitter', 'Frame time spread', 0, 12, 8, 1, ' ms'), range('speed', 'Hero top speed', 60, 500, 320, 10, ' px/s'), toggle('ordered', 'Top lane: sort the list by phase', false)],
    init: () => ({ L: [loopLane(), loopLane()], acc: 0, hitch: 0, rnd: U.rng(5) }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) S.hitch = 1;
      S.acc += dt;
      while (S.acc >= 1 / 60) {
        S.acc -= 1 / 60;
        let fdt = (16.7 + (S.rnd() * 2 - 1) * P.jitter) / 1000;
        if (S.hitch) { fdt = 0.09; S.hitch = 0; }
        S.L.forEach((L, i) => {
          const tangled = i === 0 && !P.ordered;
          L.t += fdt; L.frame++;
          const want = P.speed * (0.55 + 0.45 * Math.sin(L.t * 0.9));
          const follow = () => { L.camX = L.x; };
          if (tangled) follow();                       // camera first: last frame's hero position
          L.v = want; L.x += L.v * fdt;                // movement
          if (!tangled) follow();                      // camera after movement
          const screen = L.x - L.camX;                 // 0 means centered
          L.hist.push(screen); if (L.hist.length > 180) L.hist.shift();
          L.worst = Math.max(...L.hist.map(Math.abs));
        });
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const spread = (L) => { const h = L.hist; if (!h.length) return 0; return Math.max(...h) - Math.min(...h); };
      U.lanes(ctx, H, S.L.map((L, i) => {
        const tangled = i === 0 && !P.ordered, s = spread(L);
        return {
          label: tangled ? 'list order: camera, then hero' : 'phases: input → move → camera → draw', good: !tangled,
          verdict: `hero shakes ${s.toFixed(1)} px on screen`, verdictGood: s < 0.5,
          caption: tangled ? 'the camera reads the hero before it moves, so the hero sits one frame of travel off center, and that distance changes with every frame time' : 'the camera always reads the position this frame will draw, so the hero stays centered however long the frame was',
        };
      }), (c, w, h, i) => {
        const L = S.L[i], vw = 300, top = HEADER + 4, bottom = h - 14, ground = bottom - 18;
        U.world(c, 0, top, vw, bottom - top, { theme: 'dusk', line: ground - top, camera: L.camX * 0.6, ground: false });
        c.fillStyle = '#5b4238'; c.fillRect(0, ground, vw, bottom - ground);
        c.fillStyle = '#8fae5a'; c.fillRect(0, ground, vw, 3);
        for (let k = -1; k < 12; k++) { const x = (((k * 40 - L.camX) % 480) + 480) % 480 - 40; c.fillStyle = '#765646'; c.fillRect(x, ground + 8, 10, 3); }
        c.fillStyle = C.ink + '33'; c.fillRect(vw / 2, top, 1, ground - top);
        U.hero(c, vw / 2 + (L.x - L.camX), ground, { h: 30, color: i ? C.good : C.bad, run: L.t * 12 });
        const gx = 316, gw = w - gx - 12, gy = top + 6, gh = bottom - top - 12, mid = gy + gh / 2, sc = 3;
        c.fillStyle = C.bg2; c.fillRect(gx, gy, gw, gh);
        c.fillStyle = C.line; c.fillRect(gx, mid, gw, 1);
        U.text(c, 'hero offset from screen center', gx + 6, gy + 12, C.mute, 9);
        const pts = L.hist.map((v, k) => [gx + (k / 180) * gw, U.clamp(mid - v * sc, gy, gy + gh)]);
        U.curve(c, pts, i ? C.good : C.bad, 2);
      });
    },
  });

  // ---------- Game state stack (pushdown automaton) ----------
  const GS_EVENTS = [['open inventory', 'inv'], ['pause', 'pause'], ['unpause', 'unpause'], ['talk to merchant', 'dialog'], ['close dialog', 'close'], ['close inventory', 'close'], ['pause', 'pause'], ['unpause', 'unpause']];
  const GS_NAMES = { play: 'Gameplay', inv: 'Inventory', pause: 'Pause menu', dialog: 'Dialog' };
  function gsApply(m, ev) {
    if (m.kind === 'flags') {
      // each screen sets and clears its own flag and decides on its own whether the game should run
      if (ev === 'inv') { m.f.inv = true; m.running = false; }
      if (ev === 'pause') { m.f.pause = true; m.running = false; }
      if (ev === 'unpause') { m.f.pause = false; m.running = true; }
      if (ev === 'dialog') { m.f.dialog = true; m.running = false; }
      if (ev === 'close') { if (m.f.dialog) m.f.dialog = false; else m.f.inv = false; m.running = true; }
    } else {
      if (ev === 'inv' || ev === 'dialog' || ev === 'pause') m.stack.push(ev);
      if ((ev === 'unpause' && m.stack[m.stack.length - 1] === 'pause') || (ev === 'close' && m.stack.length > 1 && m.stack[m.stack.length - 1] !== 'pause')) m.stack.pop();
      m.running = m.stack[m.stack.length - 1] === 'play';
    }
  }
  const gsMenus = (m) => (m.kind === 'flags' ? Object.values(m.f).some(Boolean) : m.stack.length > 1);
  define('game-state-stack', {
    h: 320, tip: 'Click to fire the next event now',
    hint: 'Both games get the same events: open the inventory, pause, unpause, talk to a merchant from inside the inventory, close everything. Left: each screen keeps a flag and decides alone whether gameplay runs. Right: screens live on a stack; only the top one gets input, and gameplay runs only when it is on top.',
    params: [range('gap', 'Seconds between events', 0.5, 3, 1.4, 0.1)],
    init: () => ({ t: 0, k: 0, last: '', M: [{ kind: 'flags', f: { inv: false, pause: false, dialog: false }, running: true, leak: 0, x: 0 }, { kind: 'stack', stack: ['play'], running: true, leak: 0, x: 0 }] }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.clicked || S.t >= P.gap) {
        S.t = 0; const [name, ev] = GS_EVENTS[S.k % GS_EVENTS.length]; S.k++; S.last = name;
        S.M.forEach((m) => gsApply(m, ev));
        if (S.k % GS_EVENTS.length === 0) S.M.forEach((m) => { if (m.kind === 'flags') { m.f = { inv: false, pause: false, dialog: false }; m.running = true; } else m.stack = ['play']; });
      }
      S.M.forEach((m) => { if (m.running) { m.x += dt * 60; if (gsMenus(m)) m.leak += dt; } });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      U.pair(ctx, H, S.M.map((m, i) => ({
        label: i ? 'a stack of screens' : 'a flag per screen', good: !!i,
        verdict: `game ran ${m.leak.toFixed(1)} s behind a menu`, verdictGood: m.leak < 0.05,
        caption: i ? 'push opens a screen, pop returns to exactly the one below; only the top screen runs and takes input' : 'unpausing sets “running” back to true even though the inventory is still open, so enemies move behind it',
      })), (c, w, y0, y1, i) => {
        const m = S.M[i], sx = 14, sw = w - 28, sh = 92, sy = y0 + 10;
        U.world(c, sx, sy, sw, sh, { theme: 'dusk', line: sh - 16, camera: m.x, ground: false });
        c.fillStyle = '#5b4238'; c.fillRect(sx, sy + sh - 16, sw, 16); c.fillStyle = '#8fae5a'; c.fillRect(sx, sy + sh - 16, sw, 3);
        U.hero(c, sx + 60, sy + sh - 16, { h: 26, color: C.info, run: m.running ? m.x / 5 : null });
        const ex = sx + sw - ((m.x * 0.8) % (sw - 80)) - 10;
        U.hero(c, ex, sy + sh - 16, { h: 22, kind: 'brute', color: C.bad, face: -1 });
        const menus = gsMenus(m);
        if (menus) { c.fillStyle = C.bg + 'aa'; c.fillRect(sx, sy, sw, sh); }
        if (m.running && menus) U.tag(c, sx + sw / 2, sy + 20, 'game still running', C.bad);
        U.text(c, `event: ${S.last || '…'}`, sx, sy + sh + 18, C.mute, 10);
        const by = sy + sh + 30;
        if (m.kind === 'flags') {
          Object.entries(m.f).forEach(([k, v], j) => { const x = sx + j * 99; U.shape(c, x, by, 95, 26, v ? U.mix(C.bg2, C.accent, 0.4) : C.bg2, C.line); U.text(c, U.phone ? k : `${k} = ${v}`, x + 6, by + 17, v ? C.ink : C.mute, 10, 'left', U.MONO); });
          U.shape(c, sx, by + 36, 186, 26, m.running ? U.mix(C.bg2, C.good, 0.35) : C.bg2, C.line); U.text(c, `running = ${m.running}`, sx + 8, by + 53, C.ink, 10, 'left', U.MONO);
        } else {
          m.stack.forEach((s, j) => { const y = by + 66 - j * 22, top = j === m.stack.length - 1; U.shape(c, sx + j * 6, y - 4, 180, 20, top ? U.mix(C.bg2, C.good, 0.35) : C.bg2, top ? C.good : C.line); U.text(c, GS_NAMES[s], sx + j * 6 + 8, y + 10, top ? C.ink : C.mute, 10); });
        }
      });
    },
  });

  // ---------- Memory: general heap versus arena and pool ----------
  const MEM = 192;
  function heapAlloc(heap, size) { // first fit over a byte map; returns start or -1, counts the slots it scanned
    let run = 0, scanned = 0;
    for (let i = 0; i < MEM; i++) { scanned++; run = heap.map[i] ? 0 : run + 1; if (run === size) { const s = i - size + 1; for (let k = s; k <= i; k++) heap.map[k] = heap.next; heap.blocks.set(heap.next, [s, size]); heap.scan += scanned; return heap.next++; } }
    heap.scan += scanned; return -1;
  }
  function heapFree(heap, id) { const b = heap.blocks.get(id); if (!b) return; for (let k = b[0]; k < b[0] + b[1]; k++) heap.map[k] = 0; heap.blocks.delete(id); }
  function largestFree(map) { let best = 0, run = 0; for (let i = 0; i < MEM; i++) { run = map[i] ? 0 : run + 1; best = Math.max(best, run); } return best; }
  const MEM_COLS = 48, ARENA = 96, SLOT = 4, SLOTS = (MEM - ARENA) / SLOT; // both halves of the picture own the same MEM cells
  function memFrame(S, P) {
    const { heap, rnd: r } = S; S.frames++;
    // end of the last frame: the heap frees its temporary blocks one by one, the arena moves its pointer back
    S.temps.forEach((tm) => heapFree(heap, tm.id)); S.temps = []; S.arenaTop = 0;
    S.live = S.live.filter((e) => { if (--e.ttl > 0) return true; heapFree(heap, e.id); if (e.slot >= 0) S.pool[e.slot] = 0; return false; });
    const ask = (size) => { const id = heapAlloc(heap, size); if (id < 0) { S.fails++; S.miss = { size, big: largestFree(heap.map), free: heap.map.reduce((n, v) => n + !v, 0), map: heap.map.slice(), at: S.frames }; } return id; };
    const spawnAt = Math.floor(r() * P.temp);
    for (let k = 0; k < P.temp; k++) {
      const size = 1 + Math.floor(r() * P.size), id = ask(size);
      if (id >= 0) S.temps.push({ id });
      if (S.arenaTop + size <= ARENA) S.arenaTop += size; else S.aFails++;
      if (k === spawnAt && S.live.length < SLOTS && r() < 0.5) { // an enemy that stays for a few seconds
        const slot = S.pool.indexOf(0); if (slot >= 0) S.pool[slot] = 1; else S.aFails++;
        S.live.push({ id: ask(SLOT), slot, ttl: 30 + Math.floor(r() * 60) });
      }
    }
  }
  define('memory-arenas-and-pools', {
    h: 350, tip: 'Click to start both memories again', fidelity: 'model',
    modelNote: 'A real first-fit heap, arena and pool on 192 cells, fed the same requests. Real heaps have better ways to look for a hole, and far more memory.',
    hint: 'The same requests go to both memories. Blue blocks live for one frame, yellow ones are enemies and stay for seconds. Above, the enemies land between the blue blocks and cut the free space into holes. Ask for larger blocks and watch a request fail while plenty is free.',
    params: [range('temp', 'Short-lived blocks per frame', 2, 12, 6, 1, '', { reset: true }), range('size', 'Largest block', 2, 16, 16, 1, ' cells', { reset: true }), range('fps', 'Frames per second shown', 1, 30, 4)],
    init(P) {
      const S = { t: 0, rnd: U.rng(11), heap: { map: new Int32Array(MEM), blocks: new Map(), next: 1, scan: 0 }, live: [], temps: [], pool: new Array(SLOTS).fill(0), arenaTop: 0, frames: 0, fails: 0, aFails: 0, miss: null };
      for (let k = 0; k < 400 && (k < 60 || !S.miss); k++) memFrame(S, P); // the game has run for a while: start at the first request that found no hole
      return S;
    },
    update(S, dt, P, I) {
      if (I.mouse.clicked) Object.assign(S, this.init(P));
      S.t += dt;
      const wait = () => (S.miss && S.miss.at === S.frames ? 2.5 : 1 / P.fps); // stay on a failure long enough to read it
      while (S.t >= wait()) { S.t -= wait(); memFrame(S, P); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const heap = S.heap, free = heap.map.reduce((n, v) => n + !v, 0), big = largestFree(heap.map), m = S.miss, now = m && m.at === S.frames;
      const fails = (n) => `${n} request${n === 1 ? '' : 's'} failed`;
      U.lanes(ctx, H, [
        { label: 'one heap for everything', good: false, verdict: fails(S.fails), verdictGood: !S.fails, caption: m ? `the last failure asked for ${m.size} cells in a row: ${m.free} were free, but the largest hole had ${m.big}` : 'every block takes the first hole that is large enough' },
        { label: 'sorted by how long things live', good: true, verdict: fails(S.aFails), verdictGood: !S.aFails, caption: S.aFails ? 'the arena is too small for this much in one frame: size it by the busiest frame' : 'the arena empties all at once after every frame, and a free enemy slot always fits an enemy' },
      ], (c, w, h, i) => {
        const cw = (w - 28) / MEM_COLS, ch = 17, gap = 4, ox = 14, oy = HEADER + 8, seat = new Set(S.live.map((e) => e.id));
        const cell = (k, color, last) => { c.fillStyle = color; c.fillRect(ox + (k % MEM_COLS) * cw, oy + Math.floor(k / MEM_COLS) * (ch + gap), cw - (last ? 2 : 0), ch); };
        const y = oy + 4 * (ch + gap) + 14;
        if (!i) {
          for (let k = 0; k < MEM; k++) { const map = now ? m.map : heap.map, id = map[k]; cell(k, !id ? C.bg2 : seat.has(id) ? C.yellow : C.info, !id || map[k + 1] !== id); }
          U.text(c, now ? `${m.size} cells in a row? ${m.free} are free, but the largest hole has ${m.big}` : `${free} cells free, largest hole ${big}`, ox, y, now ? C.bad : C.ink, 12);
        } else {
          for (let k = 0; k < ARENA; k++) cell(k, k < S.arenaTop ? C.info : C.bg2, k >= S.arenaTop || k === S.arenaTop - 1);
          for (let k = 0; k < MEM - ARENA; k++) cell(ARENA + k, S.pool[Math.floor(k / SLOT)] ? C.yellow : C.bg2, k % SLOT === SLOT - 1);
          U.text(c, 'top half: arena', ox, y, C.info, 12); U.text(c, 'bottom half: enemy slots', w - ox, y, C.yellow, 12, 'right');
        }
      });
    },
  });

  // ---------- In-game console and cvars ----------
  const CON_SCRIPT = ['help', 'timescale 0.3', 'god 1', 'spawn brute 3', 'timescale 1', 'gravity 400', 'kill all', 'gravity 1200', 'god 0'];
  function conRun(S, line) {
    const [cmd, ...args] = line.trim().split(/\s+/), out = (t, ok = true) => S.log.push([t, ok]);
    const cv = S.cvars;
    if (!cmd) return;
    S.log.push([`> ${line}`, null]);
    if (cmd === 'help') return out(`commands: ${Object.keys(CON_CMDS).join(', ')}; cvars: ${Object.keys(cv).join(', ')}`);
    if (cmd in cv) { if (!args.length) return out(`${cmd} = ${cv[cmd]}`); const v = Number(args[0]); if (!Number.isFinite(v)) return out(`${cmd}: expected a number`, false); cv[cmd] = v; S.changes++; return out(`${cmd} = ${v}`); }
    if (cmd in CON_CMDS) { S.changes++; return CON_CMDS[cmd](S, args, out); }
    const close = [...Object.keys(CON_CMDS), ...Object.keys(cv)].filter((k) => k.startsWith(cmd[0]));
    out(`unknown command '${cmd}'${close.length ? `; did you mean ${close.join(' or ')}?` : ''}`, false);
  }
  const CON_CMDS = {
    help: () => {},
    spawn: (S, a, out) => { const n = U.clamp(Number(a[1]) || 1, 1, 8); for (let k = 0; k < n; k++) S.foes.push({ x: 380 + k * 30, vx: -30 - k * 6 }); out(`spawned ${n} ${a[0] || 'brute'}`); },
    kill: (S, a, out) => { out(`removed ${S.foes.length} enemies`); S.foes = []; },
    god: (S, a, out) => { S.cvars.god = Number(a[0]) ? 1 : 0; out(`god mode ${S.cvars.god ? 'on' : 'off'}`); },
  };
  const KEYMAP = (code, shift) => (code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code === 'Space' ? ' ' : code === 'Period' ? '.' : code === 'Minus' ? '-' : null);
  define('in-game-console', {
    h: 330, tip: 'Click the canvas, then type a command (try help) and press Enter',
    hint: 'A tiny game with a developer console. Commands and console variables (cvars) are registered by name; a line is split into words, the first word is looked up, and the rest are its arguments. Changing gravity or time scale takes effect on the next frame, with no rebuild.',
    params: [toggle('cheats', 'Allow cheat commands', true)],
    init: () => ({ t: 0, k: 0, typed: '', autoT: 0, log: [], cvars: { timescale: 1, gravity: 1200, god: 0 }, hero: { x: 80, y: 0, vy: 0, hp: 3 }, foes: [{ x: 420, vx: -40 }], changes: 0, hits: 0, hist: [] }),
    update(S, dt, P, I) {
      const cv = S.cvars, gdt = dt * cv.timescale, h = S.hero;
      if (!I.auto) {
        for (const code of I.pressed) {
          if (code === 'Enter') { const line = S.typed; S.typed = ''; if (!P.cheats && /^(god|spawn|kill)/.test(line)) { S.log.push([`> ${line}`, null], ['cheats are disabled in this build', false]); } else conRun(S, line); }
          else if (code === 'Backspace') S.typed = S.typed.slice(0, -1);
          else { const ch = KEYMAP(code); if (ch && S.typed.length < 28) S.typed += ch; }
        }
      } else {
        S.autoT += dt;
        const line = CON_SCRIPT[S.k % CON_SCRIPT.length];
        const n = Math.floor(S.autoT * 14);
        S.typed = line.slice(0, n);
        if (n > line.length + 10) { S.autoT = 0; S.k++; S.typed = ''; if (!P.cheats && /^(god|spawn|kill)/.test(line)) S.log.push([`> ${line}`, null], ['cheats are disabled in this build', false]); else conRun(S, line); }
      }
      if (S.log.length > 6) S.log.splice(0, S.log.length - 6);
      // the game: the hero hops, enemies walk in from the right
      h.vy += cv.gravity * gdt; h.y = Math.min(0, h.y + h.vy * gdt); if (h.y === 0) h.vy = -Math.sqrt(2 * cv.gravity * 40);
      S.foes.forEach((f) => { f.x += f.vx * gdt; if (f.x < 20) f.x = 420; if (Math.abs(f.x - h.x) < 14 && h.y > -18) { if (!cv.god) { S.hits++; } f.x = 420; } });
      S.t += gdt;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const cv = S.cvars;
      U.lanes(ctx, H, [{ label: `cvars: timescale ${cv.timescale} · gravity ${cv.gravity} · god ${cv.god}`, good: true, verdict: `${S.changes} changes, 0 rebuilds · hero hit ${S.hits}×`, verdictGood: true, caption: 'every tweak is live: tune a jump, slow time to inspect a bug, or spawn the exact fight you need to test' }], (c, w, h) => {
        const gy = HEADER + 150;
        U.world(c, 0, HEADER, w, 150, { theme: 'dusk', line: 128, camera: S.t * 20, ground: false });
        c.fillStyle = '#5b4238'; c.fillRect(0, gy - 22, w, 22); c.fillStyle = '#8fae5a'; c.fillRect(0, gy - 22, w, 3);
        U.hero(c, S.hero.x, gy - 22 + S.hero.y, { h: 26, color: cv.god ? C.yellow : C.info, air: S.hero.y < -2 });
        S.foes.forEach((f) => U.hero(c, f.x, gy - 22, { h: 22, kind: 'brute', color: C.bad, face: -1 }));
        const cx = 12, cy = gy + 6, cw = w - 24, ch = h - cy - 16;
        U.shape(c, cx, cy, cw, ch, '#0a100f', C.line);
        S.log.forEach(([t, ok], k) => U.text(c, t.length > 92 ? t.slice(0, 90) + '…' : t, cx + 10, cy + 16 + k * 14, ok == null ? C.ink : ok ? C.good : C.bad, 10, 'left', U.MONO));
        const caret = Math.floor(performance.now() / 400) % 2 ? '_' : ' ';
        U.text(c, `] ${S.typed}${caret}`, cx + 10, cy + ch - 10, C.accent, 11, 'left', U.MONO);
        const hint = Object.keys({ ...CON_CMDS, ...cv }).filter((k) => S.typed && k.startsWith(S.typed.split(' ')[0]) && !S.typed.includes(' '));
        if (hint.length) U.text(c, hint.join('  '), cx + cw - 10, cy + ch - 10, C.mute, 10, 'right', U.MONO);
      });
    },
  });

  // Record once, then compare two playbacks with the same post-tick samples.
  const REPLAY_HZ = 60;
  const BUMPERS = [[150, 110], [230, 190], [300, 90], [360, 170], [200, 60], [110, 210]];
  function replayBall(seed, ticks) {
    return { x: 40, y: 150, vx: 0, vy: 0, rng: U.rng(seed), tick: 0, error: 0, first: 0,
      trace: new Float64Array(4 * ticks) };
  }
  function recording(p, seed = 10) {
    const ticks = REPLAY_HZ * p.len;
    return { seed, rec: replayBall(seed, ticks), inputs: new Int8Array(ticks),
      play: [replayBall(seed + Number(p.changeSeed), ticks), replayBall(seed, ticks)],
      jitter: U.rng(3), budget: 0, hold: 0, wobble: p.wobble, changeSeed: p.changeSeed };
  }
  function recordTick(s) {
    const t = (s.rec.tick + 1) / REPLAY_HZ;
    const steer = Math.sin(t * 1.7 + s.seed) + 0.6 * Math.sin(t * 4.1);
    const input = steer > 0.3 ? 1 : steer < -0.3 ? -1 : 0;
    s.inputs[s.rec.tick] = input;
    replayStep(s.rec, input, 1 / REPLAY_HZ);
  }
  function replayStep(s, input, dt, reference) {
    s.vx += input * 260 * dt; s.vy += 140 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.y > 250) { s.y = 250; s.vy = -Math.abs(s.vy) * 0.92; s.vx += (s.rng() - 0.5) * 110; }
    if (s.y < 40) { s.y = 40; s.vy = Math.abs(s.vy); }
    if (s.x < 16 || s.x > 400) { s.x = U.clamp(s.x, 16, 400); s.vx = -s.vx * 0.9; }
    for (const [bx, by] of BUMPERS) {
      const dx = s.x - bx, dy = s.y - by, d = Math.hypot(dx, dy);
      if (d >= 22) continue;
      const nx = d ? dx / d : 1, ny = d ? dy / d : 0, vn = s.vx * nx + s.vy * ny;
      if (vn < 0) { s.vx -= 2 * vn * nx; s.vy -= 2 * vn * ny; }
      s.x = bx + nx * 22; s.y = by + ny * 22;
    }
    const k = 4 * s.tick++;
    s.trace[k] = s.x; s.trace[k + 1] = s.y; s.trace[k + 2] = s.vx; s.trace[k + 3] = s.vy;
    if (reference) {
      s.error = Math.max(s.error, Math.hypot(s.x - reference[k], s.y - reference[k + 1]));
      for (let i = k; !s.first && i < k + 4; i++) {
        if (s.trace[i] !== reference[i]) s.first = s.tick;
      }
    }
  }
  define('replay-systems', {
    h: 280, fidelity: 'live-sim', tip: 'Click to record a new run',
    hint: 'Both panels replay one steering command per tick. The ring follows the recording. On the left, set step variation to zero and leave the seed unchanged for a match. Then change only the seed. A velocity mismatch can precede visible drift.',
    params: [range('len', 'Recording length', 2, 10, 4, 1, ' s'), range('wobble', 'Step variation', 0, 8, 4, 1, ' ms'), toggle('changeSeed', 'Change bounce seed', false)],
    // The first run is recorded already, so the demo opens on the two playbacks.
    init(p) {
      const s = recording(p);
      while (s.rec.tick < s.inputs.length) recordTick(s);
      return s;
    },
    update(s, dt, p, i) {
      if (i.mouse.clicked || s.inputs.length !== p.len * REPLAY_HZ || s.wobble !== p.wobble || s.changeSeed !== p.changeSeed) {
        Object.assign(s, recording(p, s.seed + Number(!!i.mouse.clicked)));
      }
      s.budget += dt * REPLAY_HZ;
      while (s.budget >= 1 - 1e-9) {
        s.budget--;
        if (s.rec.tick < s.inputs.length) {
          recordTick(s);
        } else if (s.play[0].tick < s.inputs.length) {
          const input = s.inputs[s.play[0].tick];
          const variation = (s.jitter() * 2 - 1) * p.wobble / 1000;
          replayStep(s.play[0], input, 1 / REPLAY_HZ + variation, s.rec.trace);
          replayStep(s.play[1], input, 1 / REPLAY_HZ, s.rec.trace);
        } else if (++s.hold >= 2 * REPLAY_HZ) {
          Object.assign(s, recording(p, s.seed + 1), { budget: s.budget });
        }
      }
    },
    draw(ctx, s, p, W, H) {
      U.clear(ctx, H);
      const playing = s.play[0].tick > 0;
      U.pair(ctx, H, s.play.map((ball, j) => ({
        label: j ? 'Fixed step · original seed' : 'Test replay · ±' + p.wobble + ' ms · ' + (p.changeSeed ? 'new' : 'original') + ' seed',
        verdict: !playing ? 'Recording ' + s.rec.tick + ' / ' + s.inputs.length + ' ticks'
          : ball.first ? 'First difference at tick ' + ball.first + ' · max drift ' + ball.error.toFixed(1) + ' px'
          : ball.tick + ' ticks match · 0 px drift',
        verdictGood: playing ? !ball.first : null,
      })), (c, w, top, base, j) => {
        const scale = (w - 20) / 420, ox = 10, oy = (top + base) / 2 - 145 * scale;
        c.fillStyle = C.bg2; c.fillRect(ox, oy + 28 * scale, 420 * scale, 234 * scale);
        for (const [x, y] of BUMPERS) U.circle(c, ox + x * scale, oy + y * scale, 12 * scale + 2, C.line, C.mute);
        function trail(ball, color) {
          c.beginPath(); c.moveTo(ox + 40 * scale, oy + 150 * scale);
          for (let k = 0; k < 4 * ball.tick; k += 4) c.lineTo(ox + ball.trace[k] * scale, oy + ball.trace[k + 1] * scale);
          c.lineWidth = 2; c.strokeStyle = color; c.stroke();
        }
        trail(s.rec, C.mute);
        const ball = playing ? s.play[j] : s.rec;
        const color = !playing ? C.accent : ball.first ? C.bad : C.good;
        if (playing) {
          trail(ball, color);
          const k = 4 * (ball.tick - 1);
          U.circle(c, ox + s.rec.trace[k] * scale, oy + s.rec.trace[k + 1] * scale, 9, null, C.ink);
        }
        U.circle(c, ox + ball.x * scale, oy + ball.y * scale, 6, color, C.ink);
      });
    },
  });

  // ---------- Telemetry: death events to a heatmap ----------
  const TM_W = 32, TM_H = 18, TM_C = 9;
  function tmMap() { const g = new Uint8Array(TM_W * TM_H); const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y * TM_W + x] = 1; }; box(0, 0, TM_W - 1, 0); box(0, TM_H - 1, TM_W - 1, TM_H - 1); box(0, 0, 0, TM_H - 1); box(TM_W - 1, 0, TM_W - 1, TM_H - 1); box(10, 1, 11, 10); box(20, 7, 21, 16); box(14, 13, 17, 14); box(4, 6, 6, 7); box(25, 3, 28, 4); return g; }
  function tmSight(g, x0, y0, x1, y1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2); for (let k = 1; k < n; k++) { const x = Math.floor(x0 + ((x1 - x0) * k) / n), y = Math.floor(y0 + ((y1 - y0) * k) / n); if (g[y * TM_W + x]) return false; } return true; }
  function tmPath(g, from, to) { // breadth-first search on the grid, 4-way; returns cell centers
    const start = from[1] * TM_W + from[0], goal = to[1] * TM_W + to[0], prev = new Int32Array(TM_W * TM_H).fill(-1), q = [start]; prev[start] = start;
    while (q.length) { const k = q.shift(); if (k === goal) break; const x = k % TM_W, y = (k / TM_W) | 0; for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) { const n = (y + dy) * TM_W + x + dx; if (!g[n] && prev[n] < 0) { prev[n] = k; q.push(n); } } }
    if (prev[goal] < 0) return [];
    const out = []; for (let k = goal; k !== start; k = prev[k]) out.unshift([(k % TM_W) + 0.5, ((k / TM_W) | 0) + 0.5]); return out;
  }
  define('telemetry-heatmaps', {
    h: 330, tip: 'Drag the turret to a new spot and watch the heatmap move',
    hint: 'Bots play the level over and over: they walk from the left door toward the right door along random routes. A turret shoots any bot it can see within range. Every death is logged as an event with a position. Left: the raw events as dots. Right: the same events binned into cells, blurred with a small kernel and scaled so the hottest cell is white.',
    params: [range('runs', 'Bot runs per second', 2, 60, 30), range('range', 'Turret range', 4, 16, 9, 1, ' cells'), range('blur', 'Kernel radius', 0, 3, 1.5, 0.5, ' cells'), toggle('log', 'Log color scale', false)],
    init: () => ({ g: tmMap(), tur: [16, 6], ev: [], bots: [], acc: 0, rnd: U.rng(21), drag: false, runs: 0 }),
    update(S, dt, P, I) {
      const m = I.mouse, half = U.W / 2, ox = 8, oy = HEADER + 8;
      const toCell = (mx, my) => [Math.floor((((mx % half) - ox) / TM_C)), Math.floor((my - oy) / TM_C)];
      if (m.down && !I.auto) { const [cx, cy] = toCell(m.x, m.y); if (cx > 0 && cy > 0 && cx < TM_W - 1 && cy < TM_H - 1 && !S.g[cy * TM_W + cx]) { if (cx !== S.tur[0] || cy !== S.tur[1]) { S.tur = [cx, cy]; S.ev = []; S.runs = 0; } } }
      S.acc += dt * P.runs;
      while (S.acc >= 1) {
        S.acc -= 1; S.runs++; const r = S.rnd, cell = () => { for (;;) { const c = [1 + Math.floor(r() * (TM_W - 2)), 1 + Math.floor(r() * (TM_H - 2))]; if (!S.g[c[1] * TM_W + c[0]]) return c; } };
        // each bot visits two random spots on its way from the left door to the right door, along grid paths
        const stops = [[1, TM_H >> 1], cell(), cell(), [TM_W - 2, TM_H >> 1]].sort((a, b) => a[0] - b[0]);
        let route = []; for (let k = 0; k < 3; k++) route = route.concat(tmPath(S.g, stops[k], stops[k + 1]));
        S.bots.push({ x: 1.5, y: (TM_H >> 1) + 0.5, route, k: 0 });
      }
      S.bots = S.bots.filter((b) => {
        if (b.k >= b.route.length) return false;
        const [tx, ty] = b.route[b.k], dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), sp = 9 * dt;
        if (d <= sp) { b.x = tx; b.y = ty; b.k++; } else { b.x += (dx / d) * sp; b.y += (dy / d) * sp; }
        const td = Math.hypot(b.x - S.tur[0] - 0.5, b.y - S.tur[1] - 0.5);
        if (td < P.range && S.rnd() < dt * 3 && tmSight(S.g, S.tur[0] + 0.5, S.tur[1] + 0.5, b.x, b.y)) { S.ev.push([b.x, b.y]); if (S.ev.length > 4000) S.ev.shift(); return false; }
        return true;
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      // bin events into cells, then splat with a small Gaussian kernel
      const bins = new Float32Array(TM_W * TM_H), heat = new Float32Array(TM_W * TM_H), R = Math.ceil(P.blur);
      S.ev.forEach(([x, y]) => { bins[Math.floor(y) * TM_W + Math.floor(x)]++; });
      for (let y = 0; y < TM_H; y++) for (let x = 0; x < TM_W; x++) { const v = bins[y * TM_W + x]; if (!v) continue; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const xx = x + i, yy = y + j; if (xx < 0 || yy < 0 || xx >= TM_W || yy >= TM_H) continue; const wgt = P.blur ? Math.exp(-(i * i + j * j) / (2 * P.blur * P.blur)) : i || j ? 0 : 1; heat[yy * TM_W + xx] += v * wgt; } }
      let max = 0; heat.forEach((v) => { max = Math.max(max, v); });
      const hotK = heat.indexOf(max), hotShare = S.ev.length ? Math.round((100 * bins.reduce((s, v, k) => s + (Math.abs((k % TM_W) - (hotK % TM_W)) <= 1 && Math.abs(Math.floor(k / TM_W) - Math.floor(hotK / TM_W)) <= 1 ? v : 0), 0)) / S.ev.length) : 0;
      const ramp = (u) => u < 0.5 ? U.mix('#1b2b4a', '#e2643d', u * 2) : U.mix('#e2643d', '#fff3cf', (u - 0.5) * 2);
      U.pair(ctx, H, [
        { label: `${S.ev.length} death events as dots`, good: false, verdict: `${S.runs} runs · dots pile up, counts hide`, verdictGood: false, caption: 'past a few hundred events the dots overlap, and a spot with 300 deaths looks the same as one with 30' },
        { label: 'binned and blurred heatmap', good: true, verdict: S.ev.length ? `hottest 3 × 3 cells: ${hotShare}% of all deaths` : 'waiting for events…', verdictGood: true, caption: 'counting per cell keeps the totals; the kernel turns single cells into readable blobs, and the scale shows the share, not just presence' },
      ], (c, w, y0, y1, i) => {
        const ox = 8, oy = y0 + 8;
        for (let y = 0; y < TM_H; y++) for (let x = 0; x < TM_W; x++) {
          const k = y * TM_W + x, px = ox + x * TM_C, py = oy + y * TM_C;
          if (S.g[k]) { c.fillStyle = '#566870'; c.fillRect(px, py, TM_C, TM_C); continue; }
          if (i === 1 && max > 0 && heat[k] > 0) { let u = heat[k] / max; if (P.log) u = Math.log1p(heat[k]) / Math.log1p(max); c.fillStyle = ramp(u); } else c.fillStyle = '#22302f';
          c.fillRect(px, py, TM_C, TM_C);
        }
        if (i === 0) { c.fillStyle = C.bad + 'aa'; S.ev.forEach(([x, y]) => c.fillRect(ox + x * TM_C - 1, oy + y * TM_C - 1, 3, 3)); S.bots.forEach((b) => { c.fillStyle = C.info; c.fillRect(ox + b.x * TM_C - 2, oy + b.y * TM_C - 2, 4, 4); }); }
        const [tx, ty] = S.tur; c.strokeStyle = C.accent + '66'; c.beginPath(); c.arc(ox + (tx + 0.5) * TM_C, oy + (ty + 0.5) * TM_C, P.range * TM_C, 0, Math.PI * 2); c.stroke();
        U.circle(c, ox + (tx + 0.5) * TM_C, oy + (ty + 0.5) * TM_C, 5, C.accent, C.ink);
        U.prop(c, 'door', ox + 1.5 * TM_C, oy + (TM_H / 2 + 1) * TM_C, 14); U.prop(c, 'flag', ox + (TM_W - 1.5) * TM_C, oy + (TM_H / 2 + 1) * TM_C, 14);
      });
    },
  });

  // ---------- Automated playtest bots ----------
  // 24 small platformer levels. For every build, a bot searches each level for a route to the flag using the jump the build gives it.
  const BT_COLS = 22;
  function btLevel(seed) {
    const r = U.rng(seed * 313 + 9), cols = [];
    let h = 2;
    for (let c = 0; c < BT_COLS; c++) {
      if (c > 1 && c < BT_COLS - 2 && r() < 0.22) { cols.push(0); continue; }
      if (r() < 0.35) h = U.clamp(h + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 2)), 1, 6);
      cols.push(h);
    }
    return cols;
  }
  // breadth-first search over columns: from a column you can reach any later column within `reach` whose rise is at most `rise`
  function btSearch(cols, rise, reach) {
    const prev = new Array(BT_COLS).fill(-2); prev[0] = -1; const q = [0];
    while (q.length) { const c = q.shift(); for (let n = c + 1; n <= Math.min(BT_COLS - 1, c + reach); n++) { if (!cols[n] || prev[n] !== -2) continue; let blocked = false; for (let k = c + 1; k < n; k++) if (cols[k] > Math.max(cols[c], cols[n]) + 1) blocked = true; if (blocked || cols[n] - cols[c] > rise) continue; prev[n] = c; q.push(n); } }
    if (prev[BT_COLS - 1] === -2) { let far = 0; prev.forEach((p, k) => { if (p !== -2) far = Math.max(far, k); }); return { ok: false, far, path: btPath(prev, far) }; }
    return { ok: true, far: BT_COLS - 1, path: btPath(prev, BT_COLS - 1) };
  }
  const btPath = (prev, end) => { const p = [end]; while (prev[p[0]] >= 0) p.unshift(prev[p[0]]); return p; };
  define('automated-playtest-bots', {
    h: 340, tip: 'Click to ship a new build with the jump nerfed by one tile',
    hint: 'Every build, a bot plays all 24 levels: a breadth-first search from the start column to the flag, using the jump height and distance the build gives the player. Green levels it finished; pink ones it could not, with a mark where it got stuck. Lower the jump and watch which levels a designer would have to fix.',
    params: [range('rise', 'Jump height', 1, 4, 3, 1, ' tiles'), range('reach', 'Jump distance', 2, 5, 4, 1, ' tiles'), range('levels', 'Levels in the test set', 6, 24, 24, 1)],
    init: () => ({ build: 1, nerf: 0, t: 0, key: '', res: [], prevFail: 0 }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) { S.nerf = S.nerf ? 0 : 1; S.build++; }
      S.t += dt;
      const rise = Math.max(1, P.rise - S.nerf), key = `${rise}|${P.reach}|${P.levels}|${S.build}`;
      if (key !== S.key) {
        const before = S.res.filter((r) => !r.ok).length;
        S.key = key; S.t = 0; S.rise = rise; S.prevFail = before;
        S.res = Array.from({ length: P.levels }, (_, k) => { const cols = btLevel(k + 1); return { cols, ...btSearch(cols, rise, P.reach) }; });
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const fails = S.res.filter((r) => !r.ok).length, shown = Math.min(S.res.length, Math.floor(S.t * 12) + 1);
      U.lanes(ctx, H, [{ label: `build ${S.build}: jump ${S.rise} up, ${P.reach} across${S.nerf ? ' (nerfed)' : ''}`, good: !fails, verdict: shown < S.res.length ? `testing… ${shown}/${S.res.length}` : `${S.res.length - fails}/${S.res.length} levels finished · ${fails} need a fix`, verdictGood: !fails, caption: fails ? `the bot found ${fails} level${fails === 1 ? '' : 's'} a player can no longer finish, before any human played the build` : 'every level is still finishable with this jump; the run took no human time' }], (c, w, h) => {
        const cols = 6, cw = (w - 24) / cols, chh = (h - HEADER - 24) / 4, T = Math.min((cw - 10) / BT_COLS, (chh - 10) / 8);
        S.res.slice(0, shown).forEach((r, k) => {
          const bx = 12 + (k % cols) * cw, by = HEADER + 8 + Math.floor(k / cols) * chh, base = by + chh - 6;
          U.shape(c, bx, by, cw - 6, chh - 4, C.bg2, r.ok ? C.good : C.bad);
          r.cols.forEach((hh, x) => { if (!hh) return; c.fillStyle = '#6b4c3e'; c.fillRect(bx + 4 + x * T, base - hh * T, T, hh * T); c.fillStyle = '#8fae5a'; c.fillRect(bx + 4 + x * T, base - hh * T, T, 1.5); });
          const pts = r.path.map((x) => [bx + 4 + (x + 0.5) * T, base - r.cols[x] * T - 2]);
          U.curve(c, pts, r.ok ? C.good : C.accent, 1.5);
          if (!r.ok) { const [px, py] = pts[pts.length - 1]; U.circle(c, px, py - 3, 3, C.bad); }
          else { c.fillStyle = C.good; c.fillRect(bx + 4 + (BT_COLS - 0.5) * T, base - r.cols[BT_COLS - 1] * T - 8, 2, 7); }
        });
      });
    },
  });

  // @@END@@
})();
