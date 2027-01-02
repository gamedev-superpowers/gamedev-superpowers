// Line quality. One dragon head in ink, as a list of strokes. Every stroke knows how much it should weigh: heavy in the shadow
// under the jaw and where one form passes in front of another, thin on top, where the light falls.
// needs: easel
(() => {
  const { K, define, range, toggle, pair, grain, lerp } = window.Easel, { css } = K;
  const INK = '#1d1713';
  // [weight 0..1, points, closed fill]
  const DRAGON = [
    [0.95, [[300, 352], [262, 330], [236, 296], [222, 258], [212, 226]], 0], // throat, in shadow
    [0.35, [[190, 60], [226, 74], [256, 104], [282, 150], [300, 206], [318, 262]], 0], // neck, lit
    [0.30, [[40, 148], [52, 128], [76, 116], [100, 112], [122, 102], [140, 84], [164, 68], [190, 60]], 0], // muzzle to brow
    [0.45, [[40, 148], [34, 162], [40, 174], [56, 178]], 0], // nose tip
    [0.62, [[56, 178], [84, 176], [112, 180], [140, 190], [166, 192], [188, 182]], 0], // upper lip
    [0.95, [[62, 212], [86, 222], [116, 232], [150, 240], [184, 240], [212, 226]], 0], // jaw, in shadow
    [0.55, [[62, 212], [56, 202], [64, 194], [84, 198], [112, 204], [140, 206], [168, 204], [188, 182]], 0], // lower lip
    [0.80, [[212, 226], [226, 204], [230, 178], [220, 152]], 0], // cheek, in front of the neck
    [0.5, [[220, 152], [236, 150], [254, 162], [262, 182]], 0], [0.5, [[228, 186], [244, 190], [258, 204]], 0], [0.5, [[220, 212], [234, 220], [244, 236]], 0],
    [0.85, [[126, 126], [140, 116], [160, 112], [178, 120]], 0], // brow over the eye
    [0.4, [[130, 130], [142, 138], [160, 138], [176, 126]], 0], [0.5, [[150, 118], [156, 128], [152, 137]], 0],
    [0.55, [[56, 150], [62, 144], [70, 146], [70, 154]], 0], [0.25, [[78, 130], [92, 138], [100, 152]], 0], [0.25, [[92, 124], [106, 132], [114, 146]], 0],
    [0.6, [[172, 66], [186, 42], [212, 22], [244, 12], [280, 16]], 0], [0.9, [[196, 64], [216, 46], [244, 34], [280, 16]], 0], // horn
    [0.35, [[184, 46], [194, 50], [202, 58]], 0], [0.35, [[202, 30], [210, 36], [216, 46]], 0], [0.35, [[224, 18], [230, 26], [234, 37]], 0],
    [0.55, [[210, 84], [222, 66], [248, 54], [272, 54]], 0], [0.8, [[224, 92], [238, 76], [256, 64], [272, 54]], 0],
    [0.45, [[256, 104], [282, 96], [272, 128]], 0], [0.45, [[276, 138], [304, 132], [290, 164]], 0], [0.45, [[291, 176], [318, 174], [301, 204]], 0], [0.45, [[304, 218], [328, 220], [312, 244]], 0], // crest
    [0.5, [[72, 176], [77, 192], [83, 176]], 0], [0.5, [[98, 178], [103, 196], [110, 180]], 0], [0.45, [[124, 184], [129, 199], [136, 189]], 0], [0.45, [[86, 198], [90, 186], [95, 200]], 0], [0.45, [[114, 204], [118, 191], [123, 205]], 0], // teeth
    [0.35, [[222, 258], [240, 252], [256, 254]], 0], [0.35, [[234, 290], [254, 282], [272, 284]], 0], [0.35, [[252, 318], [272, 308], [292, 310]], 0], // belly plates
    [0.2, [[238, 120], [246, 128], [244, 138]], 0], [0.2, [[262, 158], [270, 166], [268, 176]], 0], [0.2, [[276, 206], [284, 214], [281, 224]], 0], [0.2, [[250, 210], [258, 216], [256, 226]], 0], [0.2, [[284, 256], [292, 264], [289, 274]], 0], [0.2, [[196, 100], [204, 106], [203, 115]], 0], [0.2, [[196, 142], [204, 148], [202, 158]], 0],
  ];
  function smooth(pts, n = 12) { const P = [], at = (i) => pts[K.clamp(i, 0, pts.length - 1)]; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; P.push([0, 1].map((m) => 0.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t * t * t))); } return [...P, pts.at(-1)]; }
  // A brush mark of a given half width that swells in the middle and leaves the paper at both ends.
  function mark(c, P, r, swell, shake, seed) {
    const L = [], R = [], n = P.length - 1; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, u = i / n, j = shake * (K.noise(i * 0.42, seed * 3.7, 3) - 0.5) * 7, w = Math.max(0.35, r * lerp(1, 0.25 + 1.05 * Math.sin(Math.PI * K.clamp(u * 0.94 + 0.03)) ** 0.7, swell)); L.push([p[0] + nx * (j + w), p[1] + ny * (j + w)]); R.unshift([p[0] + nx * (j - w), p[1] + ny * (j - w)]); });
    K.poly(c, [...L, ...R], INK);
  }
  function ink(c, { weight, vary, doubt }) {
    DRAGON.forEach(([heavy, pts], s) => {
      const P = smooth(pts), r = lerp(1.15, 0.35 + heavy * heavy * 4.6, vary) * weight;
      // Doubt breaks one sweep into many short strokes that overlap and miss a little.
      if (doubt > 0.05) { const step = Math.round(lerp(60, 7, doubt)), g = K.rng(s * 31 + 7); for (let pass = 0; pass < (doubt > 0.4 ? 2 : 1); pass++) for (let i = 0; i < P.length - 3; i += Math.max(4, Math.round(step * 0.72))) { const part = P.slice(Math.max(0, i - 2), i + step + 2), dx = (g() - 0.5) * 6 * doubt, dy = (g() - 0.5) * 6 * doubt, a = (g() - 0.5) * 0.16 * doubt, m = part[0]; mark(c, part.map(([x, y]) => [x + dx + (y - m[1]) * a, y + dy + (x - m[0]) * a]), r * 0.62, 0.8, doubt * 0.5, s + i); } } else mark(c, P, r, vary * 0.9, 0, s);
    });
    K.circle(c, 154, 128, lerp(3, 3.6, vary), INK);
  }
  define('line-quality', {
    hint: 'Take the weight out of your dragon, then put it back. Look under the jaw and at the cheek: a heavy line there makes a shadow without any shading. Then raise the doubt and see the confidence go.',
    h: 430, params: [range('v', 'Heavier in shadow and overlaps', 1), range('w', 'Width of the pen', 1, 0.6, 2, 0.05), range('b', 'Doubt: many short strokes', 0), toggle('s', 'See it at sprite size')],
    draw(c, P, H) {
      pair(c, H, [
        { label: 'One width everywhere', good: false, verdict: 'Clean and flat, like a sticker', caption: 'The horn, the jaw and the neck all lie at one distance.' },
        { label: 'Weight with a reason', good: P.v > 0.5 && P.b < 0.25, verdict: P.b > 0.25 ? 'Hairy: the hand was not sure' : P.v < 0.3 ? 'The same as on the left' : 'Heavy below, thin in the light', caption: P.b > 0.25 ? 'Every line is drawn from many short strokes, and it shows.' : 'The jaw casts a shadow, and the cheek stands in front of the neck.' },
      ], (g, w, top, base, i) => {
        const h = base - top, o = i ? { weight: P.w, vary: P.v, doubt: P.b } : { weight: P.w, vary: 0, doubt: 0 }; g.save(); g.translate(0, top); g.fillStyle = css([0.945, 0.028, 82]); g.fillRect(0, 0, w, h); const under = (g) => { g.fillStyle = css([0.72, 0.17, 38]); g.beginPath(); g.arc(178, 150, 118, 0, 7); g.fill();
        // one flat color under the ink, a little out of register, as in a print
        g.save(); g.translate(5, 5); K.spline(g, [[40, 148], [76, 116], [122, 102], [164, 68], [190, 60], [226, 74], [256, 104], [282, 150], [300, 206], [318, 262], [322, 380], [300, 360], [262, 330], [236, 296], [212, 226], [184, 240], [116, 232], [62, 212], [60, 196], [140, 206], [180, 190], [112, 180], [56, 178], [36, 168]], { fill: css([0.965, 0.022, 88]), tension: 0.45 }); g.restore(); };
        if (P.s) { const s = window.Easel.sheet(g, w, h, (q) => { under(q); ink(q, { ...o, weight: o.weight * 1.6 }); }); g.imageSmoothingQuality = 'high'; for (const [x, z] of [[14, 0.5], [188, 0.25], [282, 0.1]]) { g.drawImage(s, x, 250 - h * z, w * z, h * z); K.text(g, `${w * z} px`, x + w * z / 2, 274, { size: 13, w: 700, align: 'center', color: css([0.42, 0.05, 50]) }); } } else { under(g); ink(g, o); }
        grain(g, w, h, 0.035); g.restore();
      });
    },
  });
})();
