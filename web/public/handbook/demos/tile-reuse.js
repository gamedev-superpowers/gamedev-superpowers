// Tile reuse: a platform level cut into 8 x 8 squares. Equal squares are stored once, and the level is a list of their numbers.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P;
  const W = 160, H = 112, COLS = 20, ROWS = 14, CELLS = COLS * ROWS;
  const INK = P.hexes(['#2b1c44', '#5b2f63', '#9b4a72', '#e0708a', '#ffb0a2', '#ffe6c8', '#1f6f86', '#37a9a4', '#86dcb8', '#ffffff', '#ffc94f', '#e8893a', '#8d5a3c', '#f7d7ef', '#c79be0', '#fff4f4']);
  // The colors by name: 13 and 14 are the sky and its far hills, 6-8 the icing, 1-4 the cake.
  function level() {
    const px = new Uint8Array(W * H).fill(13), set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = c; }, box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
    for (let y = 48; y < H; y++) for (let x = 0; x < W; x++) { const k = x % 32, top = 66 - Math.round(Math.sqrt(Math.max(0, 256 - (k - 15.5) ** 2))); if (y >= top) set(x, y, y > 66 && ((x + y) & 1) ? 13 : 14); }
    const cloud = (x, y, n) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 16 + n * 8; i++) { const e = Math.min(i, 15 + n * 8 - i), lid = e > 9 ? 0 : e > 5 ? 2 : e > 2 ? 4 : 6; if (j >= lid) set(x + i, y + j, j > 5 ? 5 : 9); } };
    cloud(8, 16, 0); cloud(56, 8, 1); cloud(112, 24, 0); cloud(136, 8, 0);
    const ground = (x, y, w, h) => { for (let j = 0; j < h * 8; j++) for (let i = 0; i < w * 8; i++) { const drip = [5, 7, 7, 6, 4, 4, 5, 4][i % 8]; let c = j < drip ? (j < 2 ? 8 : j === drip - 1 ? 6 : 7) : j < 8 ? 2 : j % 8 < 2 ? 5 : j % 8 === 2 ? 1 : (i * 3 + j * 5) % 16 === 7 ? 4 : 3; if (j >= drip && j < drip + 1 && j < 9) c = 1; if (i === 0 || i === w * 8 - 1) c = j < 7 ? 6 : 1; set(x * 8 + i, y * 8 + j, c); } };
    ground(0, 11, 9, 3); ground(12, 11, 8, 3); ground(4, 7, 4, 1); ground(14, 6, 4, 1);
    for (let x = 72; x < 96; x++) for (let y = 104; y < H; y++) set(x, y, y === 104 + [0, 0, 1, 2, 2, 2, 1, 0][x % 8] ? 9 : y < 104 + [0, 0, 1, 2, 2, 2, 1, 0][x % 8] ? 13 : 7);
    const gift = (x, y) => { box(x, y, 8, 8, 11); box(x, y, 8, 1, 10); box(x, y, 1, 8, 10); box(x + 3, y, 2, 8, 15); box(x, y + 3, 8, 2, 15); box(x + 7, y + 1, 1, 7, 12); box(x + 1, y + 7, 7, 1, 12); }; [10, 11, 12].forEach((k) => gift(k * 8, 56)); gift(16 * 8, 80); gift(16 * 8, 72); gift(17 * 8, 80);
    const coin = (x, y) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const r = Math.hypot(i - 3.5, j - 3.5); if (r < 3.8) set(x + i, y + j, r > 2.8 ? 12 : i < 4 ? 10 : 11); } set(x + 2, y + 2, 9); }; [[5, 5], [6, 5], [15, 4], [16, 4], [11, 5]].forEach(([x, y]) => coin(x * 8, y * 8));
    for (const x of [2, 19]) { box(x * 8 + 3, 64, 2, 24, 12); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const r = Math.hypot(i - 7.5, j - 7.5); if (r < 7.9) set(x * 8 - 4 + i, 52 + j, r > 6.9 ? 1 : ((Math.atan2(j - 7.5, i - 7.5) / 6.2832 + 1 + r * 0.09) * 5) % 1 > 0.5 ? 9 : 3); } }
    const RAMPS = { coat: [0, 1, 6, 7, 8], face: [1, 2, 4, 5, 5], hat: [0, 1, 2, 3, 4] }, s = P.sculpt(W, H, [P.limb('hat', 52, 83, 1.6, 51, 87, 1.6), P.limb('hat', 56, 83, 1.6, 58, 86.5, 1.6), P.limb('coat', 54, 77, 3.4, 54, 81, 3.8), P.ball('face', 55, 71, 4.6), P.limb('hat', 54, 67.5, 3.2, 47, 61, 1), P.limb('hat', 50, 69, 1, 60, 68, 1), P.dots('hat', 57, 70, ['0', '0'])]);
    P.steps(s, { wrap: 0.25 }).forEach((v, at) => { if (v >= 0) px[at] = RAMPS[s.mat[at]][v]; });
    return px;
  }
  const px = level(), pattern = (cell, mirror) => { const out = new Uint8Array(64); for (let k = 0; k < 64; k++) out[k] = px[(Math.floor(cell / COLS) * 8 + (k >> 3)) * W + (cell % COLS) * 8 + (mirror ? 7 - (k & 7) : k & 7)]; return out; };
  const near = INK.map((a) => INK.map((b) => a.reduce((n, v, k) => n + (v - b[k]) ** 2, 0)));
  // Exact copies first. When there are more patterns than the budget allows, the least used take the picture of the one that looks most like them.
  function pack({ budget, flip }) {
    const ids = new Map(), tiles = [], uses = [], map = [];
    for (let cell = 0; cell < CELLS; cell++) {
      const tile = pattern(cell), key = tile.join(), other = flip ? pattern(cell, true).join() : key, hit = ids.has(key) ? [ids.get(key), false] : ids.has(other) ? [ids.get(other), true] : null;
      if (hit) { map.push(hit); uses[hit[0]]++; } else { ids.set(key, tiles.length); map.push([tiles.length, false]); tiles.push(tile); uses.push(1); }
    }
    const order = tiles.map((_, k) => k).sort((a, b) => uses[b] - uses[a] || a - b), kept = order.slice(0, budget), to = new Map(kept.map((id, k) => [id, k]));
    for (const id of order.slice(budget)) { let best = Infinity; for (const k of kept) { let cost = 0; for (let j = 0; j < 64 && cost < best; j++) cost += near[tiles[id][j]][tiles[k][j]]; if (cost < best) { best = cost; to.set(id, to.get(k)); } } }
    const cells = map.map(([id, m]) => [to.get(id), m]), count = kept.map((_, k) => cells.filter(([id]) => id === k).length), image = A.surface(W, H), sheet = A.surface(8 * 9, 6 * 9), dot = (c, x, y, k) => { c.fillStyle = `rgb(${INK[k]})`; c.fillRect(x, y, 1, 1); }, ic = image.getContext('2d'), sc = sheet.getContext('2d');
    cells.forEach(([id, m], cell) => { const t = tiles[kept[id]]; for (let k = 0; k < 64; k++) dot(ic, (cell % COLS) * 8 + (m ? 7 - (k & 7) : k & 7), Math.floor(cell / COLS) * 8 + (k >> 3), t[k]); });
    kept.forEach((id, j) => { for (let k = 0; k < 64; k++) dot(sc, (j % 8) * 9 + (k & 7), Math.floor(j / 8) * 9 + (k >> 3), tiles[id][k]); });
    return { t: 0, cells, count, image, sheet, exact: tiles.length, tour: count.map((_, k) => k).filter((k) => count[k] > 1 && tiles[kept[k]].some((v) => v !== tiles[kept[k]][0])) };
  }
  define('tile-reuse', {
    h: 280, fidelity: 'live-sim', tip: 'Point at the level or at a pattern to see where it is used',
    hint: 'Every framed square shows the same stored pattern. Lower the budget and watch which things borrow the wrong picture first: the ones that appear only once, such as the hero.',
    params: [{ k: 'budget', label: 'Patterns you may store', min: 8, max: 48, step: 2, v: 48 }, { k: 'flip', label: 'Mirrored copies are free', type: 'bool', v: false }],
    init: pack, update(S, dt) { S.t += dt; },
    draw(ctx, S, Q, _, h, I) {
      const key = `${Q.budget}|${Q.flip}`; if (S.key !== key) { const t = S.t; Object.assign(S, pack(Q), { key, t }); }
      const m = I?.mouse, n = S.count.length, lost = S.exact - n, full = CELLS * 32, bytes = n * 32 + CELLS * (Q.flip ? 2 : 1); let id = S.tour[Math.floor(S.t / 1.3) % S.tour.length] ?? 0;
      if (m?.inside && m.y >= 28 && m.y < 252) { if (m.x < 320) id = S.cells[Math.min(CELLS - 1, Math.floor(m.x / 16) + COLS * Math.floor((m.y - 28) / 16))][0]; else { const k = Math.floor((m.x - 336) / 36) + 8 * Math.floor((m.y - 34) / 36); if (m.x >= 336 && m.x < 624 && k >= 0 && k < n) id = k; } }
      const frame = (c, x, y, s) => { c.strokeStyle = C.bg; c.lineWidth = 4; c.strokeRect(x + 1, y + 1, s - 2, s - 2); c.strokeStyle = C.accent; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, s - 2, s - 2); };
      U.clear(ctx, h);
      U.pair(ctx, h, [
        { label: `the level: ${CELLS} squares`, verdict: `${full.toLocaleString('en-US')} bytes if every square is stored`, caption: `the framed pattern appears ${S.count[id]} ${S.count[id] === 1 ? 'time' : 'times'}` },
        { label: lost > 0 ? `${n} patterns, ${lost} too few` : `only ${n} different patterns`, good: lost <= 0, verdict: `${bytes.toLocaleString('en-US')} bytes with the list`, caption: lost > 0 ? 'squares without a pattern of their own borrow the closest one' : '32 bytes for each pattern and a number for each square' },
      ], (c, w, top, _b, i) => {
        if (i) { P.blit(c, S.sheet, 16, 34, 288); frame(c, 16 + (id % 8) * 36, 34 + Math.floor(id / 8) * 36, 32); return; }
        P.blit(c, S.image, 0, top, w); S.cells.forEach(([k], cell) => { if (k === id) frame(c, (cell % COLS) * 16, top + Math.floor(cell / COLS) * 16, 16); });
      });
    },
  });
})();
