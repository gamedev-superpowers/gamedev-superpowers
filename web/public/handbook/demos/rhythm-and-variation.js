// Rhythm and variation. The street of a desert town in a side view. Above, one house was pasted nine times. Below, its width, its
// height and its gaps vary, and the pattern breaks at the one door that matters.
// needs: easel
(() => {
  const { K, U, define, range, grain, lerp } = window.Easel, { css, grad } = K;
  const TILE = [0.58, 0.13, 232];
  // Hand-made rhythm: a crowd, a gap, a pair, a tall one. [width, height, gap after, awning]
  const BEAT = [[62, 84, 0, 1], [46, 112, 2, 0], [78, 66, 26, 2], [54, 96, 0, 0], [92, 74, 6, 1], [40, 128, 34, 0], [70, 62, 0, 2], [52, 104, 4, 1], [84, 78, 0, 0], [60, 92, 0, 2]];
  const AWN = [[0.62, 0.18, 32], [0.80, 0.14, 85], [0.55, 0.10, 165]];
  function house(c, x, y, w, hh, o) {
    const wall = o.wall, side = [wall[0] - 0.11, wall[1] + 0.012, wall[2] - 8]; c.fillStyle = grad(c, x, 0, x + w, 0, [[0, css(wall)], [0.72, css(wall)], [1, css(side)]]); c.fillRect(x, y - hh, w, hh); c.fillStyle = css([wall[0] + 0.04, wall[1], wall[2]]); c.fillRect(x - 2, y - hh - 4, w + 4, 6); const n = Math.max(2, Math.round(w / 15)); for (let k = 0; k < n; k++) c.fillRect(x + (k + 0.2) * (w / n), y - hh - 9, (w / n) * 0.6, 6);
    const dark = css([0.36, 0.06, 45]), rows = Math.max(0, Math.floor((hh - 52) / 27)), cols = Math.max(1, Math.round(w / 30)); for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const X = x + (k + 0.5) * (w / cols), Y = y - hh + 22 + r * 27; c.fillStyle = dark; c.beginPath(); c.moveTo(X - 4.5, Y + 9); c.lineTo(X - 4.5, Y); c.arc(X, Y, 4.5, Math.PI, 0); c.lineTo(X + 4.5, Y + 9); c.fill(); }
    for (let k = 0; k < Math.round(w / 15); k++) { c.fillStyle = css([0.5, 0.08, 50]); c.fillRect(x + 5 + k * 15, y - hh + 8, 4, 3); } const dx = x + w * o.door; c.fillStyle = css(o.paint); c.beginPath(); c.moveTo(dx - 8, y); c.lineTo(dx - 8, y - 20); c.arc(dx, y - 20, 8, Math.PI, 0); c.lineTo(dx + 8, y); c.fill();
    if (o.awning != null) { const a = AWN[o.awning], L = x + w * 0.08, R = x + w * 0.92; for (let k = 0, m = Math.max(3, Math.round(w / 11)); k < m; k++) { const p = lerp(L, R, k / m), q = lerp(L, R, (k + 1) / m); K.poly(c, [[p, y - 42], [q, y - 42], [q - 3, y - 27], [p - 3, y - 27]], css(k % 2 ? [0.95, 0.03, 88] : a)); } }
  }
  function palace(c, x, y) { // the one thing that differs: a tower in blue tiles, with the door to go through
    const w = 62, hh = 112; c.fillStyle = grad(c, x, 0, x + w, 0, [[0, css([0.70, 0.13, 225])], [1, css([0.47, 0.13, 245])]]); c.fillRect(x, y - hh, w, hh); c.fillStyle = css([0.95, 0.04, 92]); c.fillRect(x - 3, y - hh - 5, w + 6, 7); K.spline(c, [[x + 4, y - hh - 4], [x + 2, y - hh - 26], [x + w / 2, y - hh - 52], [x + w - 2, y - hh - 26], [x + w - 4, y - hh - 4]], { fill: grad(c, x, 0, x + w, 0, [[0, css([0.86, 0.14, 90])], [1, css([0.64, 0.14, 68])]]), tension: 0.5 }); K.line(c, x + w / 2, y - hh - 50, x + w / 2, y - hh - 66, css([0.80, 0.14, 85]), 3);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) K.poly(c, [[x + 8 + k * 12, y - hh + 8 + r * 11], [x + 12 + k * 12, y - hh + 12 + r * 11], [x + 8 + k * 12, y - hh + 16 + r * 11], [x + 4 + k * 12, y - hh + 12 + r * 11]], css(r % 2 ? [0.90, 0.05, 200] : TILE)); c.fillStyle = css([0.95, 0.04, 92]); c.beginPath(); c.moveTo(x + 12, y); c.lineTo(x + 12, y - 30); c.arc(x + w / 2, y - 30, 19, Math.PI, 0); c.lineTo(x + w - 12, y); c.fill(); c.fillStyle = css([0.24, 0.07, 265]); c.beginPath(); c.moveTo(x + 18, y); c.lineTo(x + 18, y - 28); c.arc(x + w / 2, y - 28, 13, Math.PI, 0); c.lineTo(x + w - 18, y); c.fill();
  }
  define('rhythm-and-variation', {
    hint: 'Move the variation from a fence of houses to a town, and on until no pattern is left. Then count the breaks: with one blue tower you know where to go, with four you do not.',
    h: 440, params: [range('v', 'Variation', 0.6), range('b', 'Breaks in the pattern', 1, 0, 4, 1)],
    draw(c, P, H) {
      const b = Math.round(P.b);
      U.lanes(c, H, [
        { label: 'One house, pasted', good: false, verdict: 'Like a fence', caption: 'The eye predicts the next house and stops looking. The goal is behind one of these doors.' },
        { label: 'A theme with variations', good: P.v > 0.25 && P.v < 0.85 && b === 1, verdict: P.v < 0.25 ? 'Still a fence' : P.v > 0.85 ? 'No pattern left' : b === 1 ? 'A town, and one place to go' : b ? `${b} towers: which one?` : 'A town without a goal', caption: P.v > 0.85 ? 'Everything is different now, so nothing is special.' : b === 1 ? 'Widths, heights and gaps change, the style does not. The tower breaks it once.' : b ? 'A break that repeats is a new pattern.' : 'Pleasant to look at, and nothing tells you where to stop.' },
      ], (g, w, h, i) => {
        const y = h - 12 - 22, v = i ? P.v : 0, a = K.clamp(v / 0.6), wild = K.clamp((v - 0.65) / 0.35), R = K.rng(17); g.fillStyle = grad(g, 0, 28, 0, h, [[0, css([0.80, 0.075, 205])], [1, css([0.95, 0.05, 85])]]); g.fillRect(0, 28, w, h);
        for (const [Y, L, s] of [[y - 6, 0.90, 70], [y, 0.86, 46]]) { g.fillStyle = css([L, 0.055, 75]); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, Y - Math.abs(Math.sin(x / s / 2 + L * 9)) * s * 0.5); g.lineTo(w, h); g.fill(); }
        const towers = i ? [[5], [2, 7], [1, 5, 8], [0, 3, 6, 8]][b - 1] || [] : []; let x = lerp(-4, -14, a); for (let k = 0; x < w + 10 && k < 14; k++) {
          const m = BEAT[k % BEAT.length], ww = lerp(lerp(62, m[0], a), 24 + R() * 110, wild), hh = lerp(lerp(84, m[1], a), 28 + R() * 122, wild), gap = lerp(lerp(8, m[2], a), R() * 54, wild), r1 = R(), r2 = R(), r3 = R(); if (towers.includes(k)) { palace(g, x, y); x += 62 + lerp(8, 10, a); continue; }
          house(g, x, y, ww, hh, { wall: [lerp(0.83, 0.83 + ((k * 7) % 5 - 2) * 0.022, a), lerp(0.07, 0.03 + r1 * 0.15, wild), lerp(lerp(70, 70 + ((k * 3) % 4 - 1.5) * 9, a), r2 * 360, wild)], door: lerp(0.5, [0.3, 0.5, 0.72][k % 3], a), paint: wild > 0.5 ? [0.35 + r3 * 0.4, 0.15, r1 * 360] : [0.42, 0.075, 50], awning: a < 0.3 ? 0 : m[3] ? (m[3] + k) % 3 : null }); x += ww + gap;
        }
        g.fillStyle = css([0.72, 0.085, 65]); g.fillRect(0, y, w, h); g.fillStyle = css([0.62, 0.085, 58]); g.fillRect(0, y, w, 3); U.hero(g, 76, y + 13, { h: 40, face: 1, color: '#e9f4f2' }); g.save(); g.beginPath(); g.rect(0, 28, w, h); g.clip(); grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
