// Four items of one inventory, drawn by one function with a list of settings. That list is the style.
// needs: illus
(() => {
  const { U, define, select, range } = ArtKit, { css, mix, clamp } = U;
  const { curve, oval, rect, form, fill, ink, inside, grain } = Illus;
  // role colors: glass, liquid, metal, wood, cloth, paper, each [L, C, h] for one palette
  const PAL = {
    earth: { slot: [0.86, 0.045, 85], edge: [0.66, 0.07, 65], hot: [0.58, 0.14, 35], cool: [0.5, 0.07, 190], metal: [0.72, 0.03, 90], wood: [0.5, 0.08, 55], pale: [0.91, 0.04, 90], ink: [0.27, 0.05, 40] },
    candy: { slot: [0.9, 0.06, 320], edge: [0.74, 0.12, 320], hot: [0.68, 0.2, 5], cool: [0.72, 0.13, 210], metal: [0.85, 0.08, 95], wood: [0.66, 0.14, 50], pale: [0.96, 0.03, 340], ink: [0.34, 0.12, 300] },
    cold: { slot: [0.33, 0.045, 255], edge: [0.46, 0.05, 245], hot: [0.62, 0.16, 25], cool: [0.6, 0.1, 220], metal: [0.66, 0.035, 240], wood: [0.42, 0.05, 50], pale: [0.82, 0.025, 230], ink: [0.14, 0.03, 260] },
  };
  const down = (c, k) => [clamp(c[0] - 0.15 * k), c[1] * 1.05, c[2] + (c[2] > 180 ? 10 : -10) * k], up = (c, k) => [clamp(c[0] + 0.12 * k), c[1] * 0.75, c[2]];
  let serial = 0;
  // One part of an item. o: line width, tones 1..3 or 0 for a soft gradient, corners 0 sharp .. 1 round.
  function part(c, path, col, o, dx = -7, dy = -5) {
    if (o.tones === 1) fill(c, path, col);
    else if (o.tones === 0) { form(c, path, up(col, 0.5), { shade: down(col, 1), dx: dx * 1.1, dy: dy * 1.1, soft: 9 }); }
    else { form(c, path, col, { shade: down(col, 1), dx, dy }); if (o.tones === 3) inside(c, path, () => { c.save(); c.translate(dx * 3.1, dy * 3.1); fill(c, path, up(col, 1)); c.restore(); }); }
    if (o.tex) inside(c, path, () => { const R = U.rng(++serial); c.lineWidth = 1.1; c.strokeStyle = css(down(col, 1.3), 0.55); for (let i = 0; i < 90; i++) { const x = -60 + R() * 120, y = -60 + R() * 120; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5 + R() * 8, y - 3 - R() * 4); c.stroke(); } });
    if (o.line) ink(c, path, o.lineCol || o.pal.ink, o.line);
  }
  const shape = (pts, o) => curve(pts.map(([x, y, sharp]) => (o.round > 0.5 && !(sharp === 2) ? [x, y] : [x, y, 1])), { t: o.round > 0.5 ? 1.05 : 0 });
  const ITEMS = [
    (c, o) => { const p = o.pal; part(c, shape([[-9, -40], [9, -40], [9, -22], [30, 2], [32, 26], [20, 42], [-20, 42], [-32, 26], [-30, 2], [-9, -22]], o), p.pale, o); part(c, shape([[-27, 8], [-8, 4], [8, 10], [27, 6], [28, 25], [18, 37], [-18, 37], [-28, 25]], o), p.hot, o); part(c, rect(-12, -51, 24, 14, o.round * 5), p.wood, o, -4, -3); if (o.tones !== 1) ink(c, curve([[-20, 6], [-22, 18], [-18, 28]], { close: false }), up(p.pale, 1), 4, 0.8); },
    (c, o) => { const p = o.pal; part(c, shape([[-34, -38, 2], [0, -46], [34, -38, 2], [32, 4], [20, 28], [0, 46, 2], [-20, 28], [-32, 4]], o), p.metal, o, -9); part(c, shape([[-25, -29, 2], [0, -36], [25, -29, 2], [24, 2], [14, 20], [0, 33, 2], [-14, 20], [-24, 2]], o), p.cool, o, -8); part(c, shape([[0, -22], [7, -6], [19, -2], [9, 6], [11, 20], [0, 12], [-11, 20], [-9, 6], [-19, -2], [-7, -6]], o), p.pale, o, -3, -2); },
    (c, o) => { const p = o.pal; c.save(); c.rotate(0.5); part(c, rect(-6, -14, 12, 62, o.round * 5), p.metal, o, -4, -2); part(c, rect(4, 30, 15, 8, o.round * 3), p.metal, o, -3, -2); part(c, rect(4, 42, 11, 8, o.round * 3), p.metal, o, -3, -2); const ring = o.round > 0.5 ? oval(0, -28, 20) : curve([[-20, -28], [-10, -47], [10, -47], [20, -28], [10, -9], [-10, -9]], { t: 0 }); part(c, ring, p.metal, o, -6, -5); fill(c, o.round > 0.5 ? oval(0, -28, 9) : curve([[-9, -28], [-4, -37], [4, -37], [9, -28], [4, -19], [-4, -19]], { t: 0 }), p.slot); if (o.line) ink(c, o.round > 0.5 ? oval(0, -28, 9) : curve([[-9, -28], [-4, -37], [4, -37], [9, -28], [4, -19], [-4, -19]], { t: 0 }), o.lineCol || p.ink, o.line); c.restore(); },
    (c, o) => { const p = o.pal; c.save(); c.rotate(-0.12); part(c, rect(-32, -35, 64, 70, o.round * 11), p.wood, o, -8); part(c, rect(-20, -27, 44, 54, o.round * 7), p.hot, o, -7); part(c, shape([[2, -17], [11, -2], [4, 15], [-6, 1]], { ...o, round: 0 }), p.pale, o, -3, -2); part(c, rect(24, -7, 15, 13, o.round * 4), p.metal, o, -4, -3); c.restore(); },
  ];
  // What happens when four people answer the same questions on their own.
  const LOOSE = [{ line: 4, tones: 1, round: 1, pal: 'candy' }, { line: 0, tones: 0, round: 1, pal: 'cold' }, { line: 1.5, tones: 2, round: 0, pal: 'earth', tex: true, lineCol: [0.55, 0.2, 25] }, { line: 0, tones: 3, round: 0, pal: 'candy' }];
  define('what-is-style', {
    hint: 'Change one answer on the right. All four items follow it, so they stay one family. On the left each item was good when it was made.',
    h: 384, params: [select('pal', 'Palette', [['earth', 'Earth'], ['candy', 'Candy'], ['cold', 'Cold iron']]), select('tones', 'Shading', [['2', 'Two tones'], ['1', 'Flat'], ['3', 'Three tones'], ['0', 'Soft gradient']]), range('line', 'Outline', 3, 0, 5, 0.5, ' px'), select('round', 'Corners', [['1', 'Round'], ['0', 'Sharp']])],
    note: () => 'Left: four items, four sets of answers, and the bag looks like four games. Right: one set of answers for everything. None of these answers is the right one. Keeping to them is.',
    draw(c, S, P, W, h) {
      serial = 0; const w = W / 2, mine = { line: P.line, tones: +P.tones, round: +P.round, pal: PAL[P.pal] };
      [0, 1].forEach((k) => {
        c.save(); c.translate(k * w, 0); c.beginPath(); c.rect(0, 0, w, h); c.clip();
        const base = k ? mine.pal : PAL.earth, dark = k && P.pal === 'cold'; c.fillStyle = css(k ? mix(base.edge, base.ink, 0.45) : [0.4, 0.03, 60]); c.fillRect(0, 0, w, h);
        for (let i = 0; i < 4; i++) {
          const o = k ? mine : { ...LOOSE[i], pal: PAL[LOOSE[i].pal] }, x = w / 2 + (i % 2 ? 66 : -66), y = 78 + (i > 1 ? 132 : 0), s = k ? base.slot : o.pal.slot;
          c.save(); c.translate(x, y); const r = k ? P.round * 16 : o.round * 16; c.fillStyle = css(down(s, 0.9)); c.beginPath(); c.roundRect(-58, -56, 116, 118, r); c.fill(); c.fillStyle = css(s); c.beginPath(); c.roundRect(-58, -60, 116, 116, r); c.fill();
          if (o.line) { c.strokeStyle = css(o.lineCol || o.pal.ink); c.lineWidth = o.line; c.stroke(); } c.translate(0, -2); ITEMS[i](c, o); c.restore();
        }
        void dark; c.fillStyle = 'rgba(0,0,0,.42)'; c.fillRect(0, h - 98, w, 98);
        const rows = k ? [['palette', { earth: 'earth', candy: 'candy', cold: 'cold iron' }[P.pal]], ['shading', { 0: 'soft', 1: 'flat', 2: 'two tones', 3: 'three tones' }[P.tones]], ['outline', P.line ? `${P.line} px` : 'none'], ['corners', +P.round ? 'round' : 'sharp']] : [['palette', '3 answers'], ['shading', '4 answers'], ['outline', '3 answers'], ['corners', '2 answers']];
        U.text(c, k ? 'one style' : 'four good items', 16, h - 76, { size: 14, w: 700 });
        rows.forEach(([a, b], i) => { const x = 16 + (i % 2) * 152, y = h - 48 + (i > 1 ? 26 : 0); U.text(c, `${a}:`, x, y, { size: 13, color: '#cfc6b8' }); U.text(c, b, x + 58, y, { size: 13, w: 700, color: k ? '#9fe3c4' : '#ffb49a' }); });
        c.restore();
      });
      c.fillStyle = '#17130f'; c.fillRect(w - 2, 0, 4, h); grain(c, W, h, 0.05);
    },
  });
})();
