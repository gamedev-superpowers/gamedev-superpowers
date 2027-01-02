// The title of a climbing game. Every gap between two letters is filled with snow and its area is measured.
// needs: lettering
(() => {
  const { U } = ArtKit, { css, clamp, lerp } = U, { put, still, pick, flag, SANS } = Faces, W = 640, H = 400, store = {};
  Faces.use('Cinzel');
  const WORD = [...'WAYFALL'], SIZE = 92, FONT = `700 ${SIZE}px Cinzel`, BASE = 214, N = WORD.length;
  // How deep snow reaches in from the outermost edge of a letter. Open shapes such as L are not filled to the stem.
  const REACH = 0.32 * SIZE;
  let shape = null;
  // The left and right edge of every letter on each row, read from its pixels.
  function outlines() {
    const q = 2, s = U.surface(SIZE * q * 1.6, SIZE * q * 1.2), c = s.getContext('2d', { willReadFrequently: true });
    const letters = WORD.map((ch) => {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, s.width, s.height); c.setTransform(q, 0, 0, q, 0, 0); c.font = FONT; c.textBaseline = 'alphabetic'; c.fillStyle = '#000'; c.fillText(ch, 20, SIZE);
      const d = c.getImageData(0, 0, s.width, s.height).data, rows = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let y = 0; y < s.height; y++) { let a = -1, b = -1; for (let x = 0; x < s.width; x++) if (d[(y * s.width + x) * 4 + 3] > 110) { if (a < 0) a = x; b = x; } if (a < 0) continue; const r = [y / q - SIZE, a / q - 20, (b + 1) / q - 20]; rows.push(r); x0 = Math.min(x0, r[1]); x1 = Math.max(x1, r[2]); y0 = Math.min(y0, r[0]); y1 = Math.max(y1, r[0]); }
      return { rows: new Map(rows.map((r) => [r[0], r])), x0, x1, y0, y1 };
    });
    const top = Math.max(...letters.map((l) => l.y0)), bottom = Math.min(...letters.map((l) => l.y1)), levels = []; for (let y = top; y <= bottom; y += 1 / q) levels.push(y);
    return { letters, levels, step: 1 / q };
  }
  // Open space between letter i and the next one when their outermost edges are `gap` pixels apart.
  const spans = (i, gap) => { const { letters, levels } = shape, a = letters[i], b = letters[i + 1]; return levels.map((y) => { const p = a.rows.get(y), r = b.rows.get(y), u = p ? Math.max(p[2], a.x1 - REACH) : a.x1 - REACH, v = r ? Math.min(r[1], b.x0 + REACH) : b.x0 + REACH; return [y, u - a.x1, Math.max(u - a.x1, v - b.x0 + gap)]; }); };
  const area = (i, gap) => spans(i, gap).reduce((t, [, u, v]) => t + (v - u), 0) * shape.step;
  const RULER = 7;
  function solve() {
    const ruler = Array(N - 1).fill(RULER), target = ruler.reduce((t, g, i) => t + area(i, g), 0) / (N - 1);
    const eye = ruler.map((_, i) => { let lo = -40, hi = 60; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (area(i, m) < target) lo = m; else hi = m; } return lo; });
    return { ruler, eye };
  }
  function gorge(c) {
    c.fillStyle = U.grad(c, 0, 0, 0, 300, [[0, css([0.6, 0.1, 245])], [1, css([0.93, 0.035, 220])]]); c.fillRect(0, 0, W, H);
    const ridge = (pts, col, snow) => { U.poly(c, [[-10, H], ...pts, [W + 10, H]], col); if (snow) pts.forEach(([x, y], i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b || y > a[1] || y > b[1]) return; const k = 0.36; U.poly(c, [[x, y], [lerp(x, b[0], k), lerp(y, b[1], k)], [lerp(x, b[0], 0.16), lerp(y, b[1], k) + 2], [x + 2, lerp(y, b[1], k) + 13], [lerp(x, a[0], 0.14), lerp(y, a[1], k * 0.8)], [lerp(x, a[0], k), lerp(y, a[1], k)]], snow); }); };
    ridge([[-10, 120], [60, 58], [118, 110], [190, 30], [262, 118], [330, 76], [404, 128], [486, 40], [560, 112], [650, 66]], css([0.74, 0.06, 240]), css([0.98, 0.01, 220]));
    ridge([[-10, 90], [44, 130], [96, 122], [160, 196], [230, 224], [300, 236]], css([0.6, 0.075, 247])); ridge([[330, 240], [420, 214], [470, 158], [540, 142], [590, 96], [650, 78]], css([0.6, 0.075, 247]));
    c.fillStyle = css([0.3, 0.065, 255]); U.poly(c, [[-10, H], [-10, 150], [70, 176], [130, 250], [220, 286], [W * 0.56, 300], [450, 282], [530, 262], [580, 236], [650, 222], [650, H]], css([0.3, 0.065, 255]));
    c.fillStyle = U.grad(c, 0, 210, 0, H, [[0, css([0.97, 0.02, 215])], [1, css([0.82, 0.06, 225])]]); U.poly(c, [[309, 236], [335, 236], [354, H], [292, H]], c.fillStyle); for (let i = 0; i < 9; i++) U.line(c, 312 + i * 2.5, 244 + (i % 3) * 12, 296 + i * 7, H, css([0.72, 0.08, 230], 0.5), 1.3);
    c.fillStyle = css([0.97, 0.015, 215], 0.6); for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(280 + i * 14, 386 + (i % 2) * 6, 26, 15, 0, 0, 7); c.fill(); }
    U.poly(c, [[-10, H], [-10, 306], [90, 326], [176, 374], [200, H]], css([0.19, 0.045, 262])); U.poly(c, [[440, H], [470, 356], [560, 316], [650, 300], [650, H]], css([0.19, 0.045, 262]));
    const red = css([0.66, 0.2, 32]); U.line(c, 563, 316, 552, 262, css([0.95, 0.02, 90]), 1.4); c.save(); c.translate(563, 300); U.circle(c, 0, -14, 5, css([0.84, 0.07, 60])); U.poly(c, [[-6, -8], [6, -8], [7, 8], [-7, 8]], red); U.line(c, -3, 8, -7, 18, css([0.14, 0.03, 262]), 4); U.line(c, 3, 8, 5, 17, css([0.14, 0.03, 262]), 4); U.line(c, -4, -5, -11, -18, red, 3.4); c.restore();
  }
  Demo.define('kerning-and-tracking', {
    asDrawn: true,
    h: H, hint: 'Each gap is filled with snow, and its bar shows how much fits in. Gaps that are equal for the ruler hold very different amounts. Drag the letters until the bars are level, then hide the snow and turn the title upside down, so that you see shapes and not a word.',
    tip: 'Drag a letter',
    params: [pick('mode', 'Spacing', ['Yours', 'Same distance', 'Same amount of space']), flag('snow', 'Fill the gaps', true), flag('flip', 'Upside down')],
    init: () => ({ gaps: null, on: -1, shown: null }),
    update(S, dt, P, I) {
      if (!document.fonts.check(FONT)) return;
      if (!shape) shape = outlines(); if (!S.gaps) { S.sol = solve(); S.gaps = [...S.sol.ruler]; S.shown = [...S.gaps]; }
      const m = I.mouse, mx = P.flip ? W - m.x : m.x, x = this.places(S.shown);
      if (m.clicked && P.mode === 'Yours') { S.on = -1; let best = 46; for (let i = 0; i < N; i++) { const l = shape.letters[i], d = Math.abs(mx - (x[i] + (l.x0 + l.x1) / 2)); if (d < best) { best = d; S.on = i; } } S.last = mx; }
      if (!m.down) S.on = -1;
      if (S.on >= 0) { const d = mx - S.last; S.last = mx; if (S.on > 0) S.gaps[S.on - 1] = clamp(S.gaps[S.on - 1] + d, -40, 60); if (S.on < N - 1) S.gaps[S.on] = clamp(S.gaps[S.on] - d, -40, 60); }
      const goal = P.mode === 'Yours' ? S.gaps : P.mode === 'Same distance' ? S.sol.ruler : S.sol.eye;
      S.shown = S.shown.map((g, i) => (S.on >= 0 ? goal[i] : g + (goal[i] - g) * Math.min(1, dt * 9)));
    },
    places(gaps) { const { letters } = shape, x = [0]; let edge = letters[0].x1; for (let i = 1; i < N; i++) { x.push(edge + gaps[i - 1] - letters[i].x0); edge = x[i] + letters[i].x1; } const shift = (W - (edge - letters[0].x0)) / 2 - letters[0].x0; return x.map((v) => v + shift); },
    draw(c, S, P) {
      still(store, 'gorge', W, H, c, gorge); if (!S.shown) return;
      const x = this.places(S.shown), sizes = S.shown.map((g, i) => area(i, g)), mean = sizes.reduce((a, b) => a + b, 0) / sizes.length, off = Math.max(...sizes.map((a) => Math.abs(a / mean - 1))), snow = css([0.99, 0.008, 220]);
      c.save(); if (P.flip) { c.translate(W / 2, BASE - 32); c.rotate(Math.PI); c.translate(-W / 2, -(BASE - 32)); }
      c.save(); Faces.cast(c, css([0.2, 0.06, 260], 0.35), 12, 3); WORD.forEach((ch, i) => put(c, ch, x[i], BASE, FONT, S.on === i ? css([0.55, 0.17, 258]) : css([0.2, 0.06, 262]))); c.restore();
      if (P.snow) for (let i = 0; i < N - 1; i++) { const edge = x[i] + shape.letters[i].x1; c.fillStyle = snow; c.globalAlpha = 0.94; for (const [y, u, v] of spans(i, S.shown[i])) if (v > u) c.fillRect(edge + u, BASE + y, v - u, shape.step + 0.3); c.globalAlpha = 1; }
      c.restore();
      if (P.snow) for (let i = 0; i < N - 1; i++) { const mid = x[i] + shape.letters[i].x1 + S.shown[i] / 2, X = P.flip ? W - mid : mid, level = (sizes[i] / mean) * 34; c.fillStyle = css([0.19, 0.045, 262], 0.85); c.beginPath(); c.roundRect(X - 12, 236, 24, 82, 5); c.fill(); c.fillStyle = snow; c.fillRect(X - 7, 313 - level, 14, level); c.fillStyle = css([0.74, 0.18, 52]); c.fillRect(X - 12, 312 - 34, 24, 2.4); }
      Demo.U.captions = [{ color: off < 0.12 ? Demo.U.C.good : Demo.U.C.bad, caption: `The fullest gap is ${Math.round((Math.max(...sizes) / Math.min(...sizes) - 1) * 100)}% larger than the emptiest. ${off < 0.12 ? 'Every gap holds about the same, and the word is one piece.' : P.mode === 'Same distance' ? 'The distance is the same everywhere, and the word still has holes.' : 'Move a letter away from a gap with too little, toward one with too much.'}` }];
    },
  });
})();
