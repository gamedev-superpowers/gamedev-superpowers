// Cross-contours. A sea serpent in flat color, without any shading. Its stripes are circles around the body: seen in space they
// are half ellipses, and the way they bend says which way the neck leans. Straight stripes say "paper".
// needs: easel
(() => {
  const { K, define, range, select, pair, grain, lerp } = window.Easel, { css, grad } = K;
  const SKIN = css([0.68, 0.125, 168]), STRIPE = css([0.40, 0.085, 195]), INK = css([0.20, 0.05, 240]), FIN = css([0.68, 0.19, 35]);
  // Each arch of the body: points [x, y, half width], and how much it leans toward the viewer at its start and end.
  const ARCHES = [
    { pts: [[300, 330, 9], [284, 262, 8], [300, 214, 5], [318, 190, 2]], lean: [-0.5, -0.5], n: 9 },
    { pts: [[196, 340, 24], [206, 262, 23], [236, 226, 21], [268, 260, 19], [278, 340, 17]], lean: [0.55, -0.55], n: 17 },
    { pts: [[92, 356, 42], [88, 288, 40], [112, 232, 36], [124, 178, 32], [108, 128, 29], [88, 100, 27]], lean: [1, 1], n: 20, neck: true },
  ];
  function path(pts, n) { const out = []; for (let i = 0; i <= n; i++) { const u = (i / n) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(u)), t = u - k, at = (j) => pts[K.clamp(j, 0, pts.length - 1)], [a, b, d, e] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; out.push([0, 1, 2].map((m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t * t * t))); } return out; }
  function tube(c, { pts, lean, n, neck }, wrap, way) {
    const P = path(pts, n * 6), N = P.length - 1;
    const ring = (i, grow = 0) => {
      const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = p[2] + grow;
      const tip = lerp(lean[0], lean[1], i / N) * (neck ? way * 0.62 : 1) * wrap; // sine of the angle between the body and the picture
      return Array.from({ length: 15 }, (_, k) => { const q = (k / 14) * Math.PI; return [p[0] - t[1] * Math.cos(q) * r - t[0] * Math.sin(q) * r * tip, p[1] + t[0] * Math.cos(q) * r - t[1] * Math.sin(q) * r * tip]; });
    };
    const edge = (i, side) => ring(i, 2.5)[side ? 14 : 0], out = []; for (let i = 0; i <= N; i++) out.push(edge(i, 0)); for (let i = N; i >= 0; i--) out.push(edge(i, 1)); K.poly(c, out, INK);
    for (const i of [0, N]) K.poly(c, ring(i), SKIN); // closes an end whose ring bends inward
    for (let i = 0; i < N; i++) { const col = i % 6 < 2 ? STRIPE : SKIN; K.poly(c, [...ring(i), ...ring(i + 1).reverse()], col, col, 0.7); }
  }
  function head(c) {
    const frill = [[104, 128], [128, 112], [158, 104], [140, 90], [160, 70], [134, 68], [140, 42], [114, 54], [100, 70]]; K.poly(c, frill, FIN, INK, 2.5); for (const p of [[156, 103], [157, 71], [138, 44]]) K.line(c, 104, 92, p[0], p[1], css([0.52, 0.17, 30]), 2);
    K.spline(c, [[112, 124], [110, 84], [92, 60], [66, 62], [40, 78], [20, 84], [12, 98], [22, 106], [48, 104], [62, 122], [84, 132]], { fill: SKIN, stroke: INK, lw: 2.8 });
    K.spline(c, [[62, 122], [46, 116], [24, 118], [20, 126], [36, 134], [64, 138], [86, 134]], { fill: css([0.80, 0.09, 150]), stroke: INK, lw: 2.8 });
    K.poly(c, [[30, 105], [36, 117], [41, 104]], '#fff', INK, 1.5); K.poly(c, [[48, 104], [53, 114], [57, 108]], '#fff', INK, 1.5);
    K.circle(c, 74, 82, 9.5, css([0.93, 0.15, 98]), INK, 2.2); c.fillStyle = INK; c.beginPath(); c.ellipse(71, 83, 2.6, 7, 0, 0, 7); c.fill(); K.line(c, 60, 70, 86, 73, INK, 3.5); K.circle(c, 20, 92, 2.2, INK);
  }
  function water(c, w, h, y, col, seed) { c.fillStyle = css(col); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) c.lineTo(x, y + Math.sin(x / 15 + seed) * 3.5 + Math.sin(x / 6.3 + seed * 2) * 1.2); c.lineTo(w, h); c.fill(); }
  function foam(c, x, y, r) { c.strokeStyle = css([0.97, 0.02, 190]); c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, r * 1.35, r * 0.34, 0, 0.1, 3.05); c.stroke(); c.lineWidth = 1.6; c.beginPath(); c.ellipse(x, y + 4, r * 1.75, r * 0.5, 0, 0.5, 2.6); c.stroke(); }

  define('cross-contours', {
    hint: 'Both serpents have the same outline and the same flat colors. Bend the stripes around the body, then lean the neck away. The outline stays where it is, and only the stripes tell you.',
    h: 420, params: [range('w', 'Wrap the stripes around', 1), select('t', 'The neck leans', [['n', 'Toward you'], ['f', 'Away from you']])],
    draw(c, P, H) {
      const way = P.t === 'n' ? 1 : -1;
      pair(c, H, [
        { label: 'Straight stripes', good: false, verdict: 'Flat: a paper cut-out', caption: 'Stripes that run straight across say that the surface is flat.' },
        { label: 'Stripes around the body', good: P.w > 0.4, verdict: P.w < 0.15 ? 'Flat again' : way > 0 ? 'Round, and the neck comes at you' : 'Round, and the neck leans back', caption: way > 0 ? 'The stripes on the neck sag, as on a glass that you look into.' : 'The stripes on the neck arch up, as on a tower above you.' },
      ], (g, w, top, base, i) => {
        const h = base - top, wrap = i ? P.w : 0; g.save(); g.translate(0, top);
        g.fillStyle = grad(g, 0, 0, 0, 300, [[0, css([0.90, 0.06, 80])], [1, css([0.95, 0.045, 60])]]); g.fillRect(0, 0, w, h); K.circle(g, 236, 96, 46, css([0.985, 0.03, 90]));
        g.fillStyle = css([0.84, 0.05, 40]); for (const [x, y, s] of [[232, 236, 54], [286, 242, 40], [318, 232, 52]]) K.poly(g, [[x - s, y + 20], [x - s * 0.5, y - s * 0.7], [x - s * 0.1, y - s * 0.5], [x + s * 0.25, y - s * 1.05], [x + s * 0.8, y + 20]], css([0.84, 0.05, 40]));
        water(g, w, h, 250, [0.72, 0.085, 205], 0); tube(g, ARCHES[0], wrap, way); water(g, w, h, 282, [0.62, 0.095, 218], 2); foam(g, 291, 284, 10); tube(g, ARCHES[1], wrap, way); water(g, w, h, 312, [0.52, 0.10, 228], 4); foam(g, 200, 316, 24); foam(g, 275, 314, 18); tube(g, ARCHES[2], wrap, way); head(g); water(g, w, h, 342, [0.40, 0.09, 238], 1); foam(g, 92, 346, 40); grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
