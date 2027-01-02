// A bag of item icons drawn from one sheet, and how much of its neighbor each icon picks up when it is drawn smaller.
(() => {
  const { define, U } = Demo, { C } = U;
  const TOP = 28, VIEW = 306, SIZE = 192, CELL = 32;
  const ITEMS = ['key', 'flask', 'coin', 'heart', 'shield', 'chest', 'bolt', 'barrel', 'crate', 'sword', 'chestOpen', 'glove', 'rock', 'flag', 'cannon', 'door', 'sandbag', 'ship'];
  const FIT = { key: 13, flask: 25, coin: 23, heart: 22, shield: 24, chest: 20, bolt: 25, barrel: 22, crate: 22, sword: 24, chestOpen: 21, glove: 18, rock: 19, flag: 26, cannon: 22, door: 27, sandbag: 27, ship: 21 };
  const RANK = ['#2c63c8', '#e9a51d', '#25985f', '#c9364f', '#8a3fd6', '#e9a51d', '#2c63c8', '#25985f', '#d8d3c4'];
  const TINT = { flask: '#ff5fa2', flag: '#ff5a4e' };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function icon(c, k, x, y) {
    const name = ITEMS[k % ITEMS.length], rank = RANK[k % RANK.length];
    c.fillStyle = rank; c.fillRect(x, y, CELL, CELL);
    const g = c.createRadialGradient(x + 16, y + 13, 2, x + 16, y + 16, 21); g.addColorStop(0, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(0,0,0,.16)');
    c.fillStyle = g; c.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
    U.prop(c, name, x + 16, y + 16 + FIT[name] / 2, FIT[name], { color: TINT[name] });
  }
  function pack(n, pad) {
    const sheet = canvas(SIZE, SIZE), c = sheet.getContext('2d'), per = Math.floor((SIZE - pad) / (CELL + pad)), rows = per, at = [];
    for (let k = 0; k < Math.min(n, per * rows); k++) {
      const x = pad + (k % per) * (CELL + pad), y = pad + Math.floor(k / per) * (CELL + pad); icon(c, k, x, y); at.push([x, y]);
    }
    // Each icon repeats its own edge outward over its half of the gap.
    const b = Math.floor(pad / 2); c.imageSmoothingEnabled = false;
    if (b) for (const [x, y] of at) {
      for (const s of [0, 1]) c.drawImage(sheet, x + s * (CELL - 1), y, 1, CELL, x + (s ? CELL : -b), y, b, CELL);
      for (const s of [0, 1]) c.drawImage(sheet, x - b, y + s * (CELL - 1), CELL + 2 * b, 1, x - b, y + (s ? CELL : -b), CELL + 2 * b, b);
    }
    // The copy at half the size: plain averages of four pixels, as a graphics card makes them.
    const half = (src) => { const w = src.width / 2, out = canvas(w, w), a = src.getContext('2d').getImageData(0, 0, w * 2, w * 2).data, im = out.getContext('2d').createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) for (let q = 0; q < 4; q++) { const i = (y * 2 * w * 2 + x * 2) * 4 + q; im.data[(y * w + x) * 4 + q] = (a[i] + a[i + 4] + a[i + w * 8] + a[i + w * 8 + 4]) / 4; } out.getContext('2d').putImageData(im, 0, 0); return out; };
    const small = half(sheet);
    return { sheet, small, at, left: n - at.length };
  }
  // Draws one icon the way the card does: the blend at its rim reaches half a texel past the icon.
  function fetch(c, S, k, x, y, size, alone, view = [x, y, size]) {
    c.save(); c.beginPath(); c.rect(view[0], view[1], view[2], view[2]); c.clip(); c.imageSmoothingEnabled = true;
    if (alone) { const one = (S.single[k] ||= (() => { const big = canvas(CELL * 2, CELL * 2), g = big.getContext('2d'); icon(g, k, 16, 16); g.imageSmoothingEnabled = false; for (let i = 0; i < 16; i++) { /* edge repeated, as "clamp" does */ g.drawImage(big, 16, 16, 1, CELL, i, 16, 1, CELL); g.drawImage(big, 47, 16, 1, CELL, 48 + i, 16, 1, CELL); } for (let i = 0; i < 16; i++) { g.drawImage(big, 0, 16, 64, 1, 0, i, 64, 1); g.drawImage(big, 0, 47, 64, 1, 0, 48 + i, 64, 1); } const out = canvas(32, 32), o = out.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(big, 0, 0, 32, 32); return out; })()); const s = size / 16; c.drawImage(one, x - 8 * s, y - 8 * s, 32 * s, 32 * s); }
    else { const s = size / (CELL / 2), [ax, ay] = S.at[k]; c.drawImage(S.small, x - (ax / 2) * s, y - (ay / 2) * s, (SIZE / 2) * s, (SIZE / 2) * s); }
    c.restore();
  }
  define('texture-atlas', {
    h: TOP + VIEW, fidelity: 'model',
    modelNote: 'The sheet is packed and shrunk here the way a graphics card does it. The orders are counted for icons that share everything except their picture.',
    tip: 'Press an icon in the bag to look at it up close',
    hint: 'The bag is small on the screen, so the game reads a copy of the sheet at half its size. With no padding, look at the corner up close: its rim has the color of the icons beside it. Add padding until the corner is clean.',
    params: [{ k: 'n', label: 'Icons in the bag', min: 4, max: 18, step: 1, v: 18, reset: true }, { k: 'pad', label: 'Padding', min: 0, max: 12, step: 1, v: 0, unit: ' px', reset: true }, { k: 'one', label: 'All icons on one sheet', type: 'bool', v: true }],
    init: () => ({ t: 0, single: {}, pick: 7 }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (m.down && m.x < 322) { const i = Math.floor((m.x - 37) / 42), j = Math.floor((m.y - TOP - 42) / 42); if (i >= 0 && i < 6 && j >= 0 && j < 3 && j * 6 + i < P.n) { S.pick = j * 6 + i; S.hold = true; } }
      if (!S.hold && S.t > 2.6) { S.t = 0; S.pick = (S.pick + 5) % P.n; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const key = `${P.n}:${P.pad}:${Demo.art.has('props')}`; if (S.key !== key) { S.key = key; Object.assign(S, pack(P.n, P.pad)); S.single = {}; }
      // On the half-size copy a texel covers two pixels, so the rim needs two of its own color: half of a gap of four.
      const k = Math.min(S.pick, P.n - 1), dirty = P.one && P.pad < 4, calls = P.one ? 1 + (S.left ? 1 : 0) : P.n, on = (i) => P.one && i < S.at.length;
      const bleed = !P.one ? 'clean corner' : P.pad < 2 ? 'color of its neighbor' : dirty ? 'almost clean' : 'clean corner';
      U.pair(ctx, H + 28, [
        { label: 'The bag in the game', good: !dirty, verdict: '', caption: dirty ? 'Shrinking the sheet mixes pixels that lie side by side, also across the line between two icons.' : 'Every icon is averaged with copies of its own edge.' },
        { label: P.one ? 'The sheet' : 'One picture file for each icon', good: P.one && !S.left, verdict: '', caption: P.one ? `One order draws every icon on the sheet${S.left ? `, and ${S.left} icons need a second sheet` : ''}.` : 'The card has to change pictures before each icon.' },
      ], (c, w, top, base, i) => {
        const bottom = H;
        if (!i) {
          const g = c.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, '#3a2a22'); g.addColorStop(1, '#1f1714'); c.fillStyle = g; c.fillRect(0, top, w, bottom - top);
          c.fillStyle = '#6a4d37'; c.fillRect(22, top + 10, 276, 164); c.fillStyle = '#2b1f19'; c.fillRect(28, top + 36, 264, 132);
          U.text(c, `Bag, ${P.n} items`, 34, top + 28, '#f2dfbf', 12.5);
          for (let n = 0; n < 18; n++) { const x = 37 + (n % 6) * 42, y = top + 42 + Math.floor(n / 6) * 42; c.fillStyle = '#1a1310'; c.fillRect(x - 2, y - 2, 40, 40); if (n < P.n) fetch(c, S, n, x, y, 36, !on(n)); if (n === k) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(x - 1, y - 1, 38, 38); c.lineWidth = 1; } }
          const by = top + 184, s = 96, big = (s * 16) / 5, left = k % 6 > 0; c.fillStyle = '#120d0b'; c.fillRect(40, by - 2, s + 4, s + 4); c.fillRect(182, by - 2, s + 4, s + 4);
          fetch(c, S, k, 42, by, s, !on(k));
          // The lower corner on the side where the sheet has a neighbor, five texels of the small copy wide.
          fetch(c, S, k, left ? 184 : 184 + s - big, by + s - big, big, !on(k), [184, by, s]);
          const f = (s * 5) / 16; c.strokeStyle = '#fff'; c.strokeRect(left ? 42.5 : 41.5 + s - f, by + s - f - 0.5, f, f);
          U.text(c, 'one icon', 90, by + 115, C.ink, 11.5, 'center'); U.text(c, bleed, 232, by + 115, dirty ? C.bad : C.good, 11.5, 'center');
          return;
        }
        c.fillStyle = C.bg2; c.fillRect(0, top, w, bottom - top);
        const s = 206, x0 = 57, y0 = top + 10, z = s / SIZE;
        if (P.one) {
          c.fillStyle = '#0a0b0c'; c.fillRect(x0, y0, s, s); c.imageSmoothingEnabled = true; c.drawImage(S.sheet, x0, y0, s, s);
          if (on(k)) { const [ax, ay] = S.at[k]; c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(x0 + ax * z, y0 + ay * z, CELL * z, CELL * z); c.lineWidth = 1; }
        } else for (let n = 0; n < P.n; n++) { const x = 32 + (n % 6) * 44, y = y0 + 20 + Math.floor(n / 6) * 50; c.fillStyle = '#e9e6dc'; c.fillRect(x, y, 30, 30); c.drawImage(S.sheet, ...(S.at[n] || [0, 0]), CELL, CELL, x + 2, y + 2, 26, 26); }
        // What the card is told to do, from left to right.
        const by = bottom - 62; U.text(c, `${calls} ${calls === 1 ? 'order' : 'orders'} to draw the bag`, 20, by + 2, calls < 3 ? C.good : C.bad, 13);
        const cw = Math.min(22, 280 / P.n), now = (S.t * 12) % (P.n + 6); for (let n = 0; n < (P.one ? calls : P.n); n++) { const wide = P.one ? (n ? S.left : S.at.length) * cw - 2 : cw - 2, x = 20 + (P.one ? n * S.at.length : n) * cw; U.shape(c, x, by + 14, wide, 20, P.one ? C.good : n < now ? C.bad : C.line); }
      });
    },
  });
})();
