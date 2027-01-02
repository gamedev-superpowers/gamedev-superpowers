// Straights against curves. The same ogre boss twice. On the left both sides of every form bulge at the same height. On the right
// one side holds straight while the other bulges, and the high points never face each other.
// needs: easel
(() => {
  const { K, define, range, toggle, pair, grain, lerp } = window.Easel, { css, grad } = K;
  // Half widths along a limb, from its top to its end: the side toward the viewer's left, then the other. First the sausage.
  const S = [0.62, 0.92, 1, 0.86, 0.60, 0.80, 0.92, 0.78, 0.50];
  const ARM = { out: [0.78, 1.10, 1.12, 0.86, 0.66, 0.98, 0.98, 0.66, 0.50], in: [0.66, 0.66, 0.72, 0.80, 0.62, 0.60, 0.60, 0.58, 0.50] };
  const LEG = { out: [0.95, 1.12, 1.05, 0.84, 0.62, 0.60, 0.58, 0.55, 0.52], in: [0.70, 0.72, 0.84, 0.82, 0.60, 0.92, 0.94, 0.66, 0.44] };
  const SKIN = [0.66, 0.095, 150], DARK = [0.49, 0.085, 165], LINE = css([0.20, 0.05, 200]);
  // A limb along three points, with the two outlines given by half widths. Returns both outlines.
  function limb(c, pts, r, shape, t, flip, col) {
    const L = [], R = [], n = 8; for (let i = 0; i <= n; i++) {
      const u = i / n, k = u < 0.5 ? 0 : 1, v = (u - k * 0.5) * 2, a = pts[k], b = pts[k + 1], x = lerp(a[0], b[0], v), y = lerp(a[1], b[1], v), p = pts[0], q = pts[2], d1 = [pts[1][0] - p[0], pts[1][1] - p[1]], d2 = [q[0] - pts[1][0], q[1] - pts[1][1]], w = K.smooth(0.35, 0.65, u), dx = lerp(d1[0], d2[0], w), dy = lerp(d1[1], d2[1], w), l = Math.hypot(dx, dy), nx = dy / l, ny = -dx / l, o = lerp(S[i], shape.out[i], t) * r, m = lerp(S[i], shape.in[i], t) * r, A = flip ? m : o, B = flip ? o : m;
      L.push([x - nx * A, y - ny * A]); R.push([x + nx * B, y + ny * B]);
    }
    const all = [...L, ...R.slice().reverse()]; K.spline(c, all, { fill: css(col), stroke: LINE, lw: 2.6, tension: 0.5 }); return { out: flip ? R : L, in: flip ? L : R };
  }
  function ogre(c, t, guides) {
    const m = (a, b) => a.map((p, i) => [lerp(p[0], b[i][0], t), lerp(p[1], b[i][1], t)]);
    // club, resting on the ground
    K.spline(c, [[36, 150], [52, 146], [66, 250], [74, 318], [60, 336], [34, 334], [22, 316], [30, 250]], { fill: css([0.50, 0.08, 55]), stroke: LINE, lw: 2.6 }); for (const [x, y] of [[30, 300], [56, 290], [44, 322], [66, 314]]) K.poly(c, [[x - 6, y + 5], [x, y - 9], [x + 6, y + 5]], css([0.90, 0.03, 90]), LINE, 1.6);
    const legL = limb(c, [[128, 236], [lerp(122, 114, t), 290], [lerp(118, 124, t), 336]], 30, LEG, t, false, DARK), legR = limb(c, [[196, 236], [lerp(202, 214, t), 290], [lerp(206, 204, t), 336]], 30, LEG, t, true, SKIN);
    for (const [x, f] of [[lerp(116, 118, t), -1], [lerp(208, 210, t), 1]]) { K.spline(c, [[x - 18, 330], [x + 18, 330], [x + 22 + f * 10 * t, 346], [x - 22 + f * 10 * t, 346]], { fill: css(f < 0 ? DARK : SKIN), stroke: LINE, lw: 2.6, tension: 0.5 }); for (let k = -1; k < 2; k++) { c.fillStyle = css([0.9, 0.04, 90]); c.beginPath(); c.ellipse(x + k * 12 + f * 8 * t, 345, 5, 3.6, 0, 0, 7); c.fill(); } }
    // trunk: a pear, or a straight back wall of chest over a belly that hangs to one side
    const trunk = m([[162, 84], [120, 92], [98, 130], [100, 166], [88, 204], [104, 246], [162, 258], [220, 246], [236, 204], [224, 166], [226, 130], [204, 92]], [[162, 78], [112, 82], [84, 108], [92, 148], [104, 190], [116, 238], [158, 250], [216, 250], [246, 218], [236, 176], [240, 118], [214, 82]]);
    K.spline(c, trunk, { fill: css(SKIN), stroke: LINE, lw: 2.8, tension: 0.5 }); K.spline(c, m([[128, 190], [162, 182], [198, 190], [204, 222], [164, 242], [122, 222]], [[132, 190], [168, 178], [214, 186], [226, 218], [176, 240], [134, 224]]), { fill: css([0.78, 0.085, 125]) });
    K.spline(c, m([[120, 134], [140, 150], [160, 140]], [[104, 128], [132, 146], [164, 138]]), { close: false, stroke: LINE, lw: 2.4 }); K.spline(c, m([[164, 140], [184, 150], [204, 134]], [[166, 138], [196, 150], [226, 126]]), { close: false, stroke: LINE, lw: 2.4 });
    K.poly(c, m([[98, 232], [226, 232], [222, 252], [206, 292], [186, 270], [162, 300], [138, 270], [118, 292], [102, 252]], [[110, 228], [236, 236], [230, 258], [214, 300], [190, 272], [168, 308], [144, 270], [124, 292], [112, 250]]), css([0.52, 0.15, 30]), LINE, 2.6); K.poly(c, m([[97, 226], [227, 226], [226, 240], [98, 240]], [[106, 222], [243, 230], [240, 246], [108, 238]]), css([0.42, 0.07, 50]), LINE, 2.4); K.circle(c, lerp(162, 172, t), lerp(233, 235, t), 11, css([0.86, 0.13, 88]), LINE, 2.4);
    // arms
    const armL = limb(c, [[lerp(98, 92, t), 112], [lerp(70, 56, t), 162], [52, lerp(216, 212, t)]], 29, ARM, t, false, DARK), armR = limb(c, [[lerp(226, 234, t), 112], [lerp(254, 268, t), 166], [lerp(262, 254, t), 224]], 29, ARM, t, true, SKIN);
    K.spline(c, [[36, 206], [56, 200], [72, 214], [68, 236], [48, 242], [32, 228]], { fill: css(DARK), stroke: LINE, lw: 2.6 }); { const x = lerp(262, 254, t), y = 236; K.spline(c, [[x - 20, y - 14], [x + 14, y - 18], [x + 24, y + 2], [x + 14, y + 20], [x - 12, y + 20], [x - 24, y + 4]], { fill: css(SKIN), stroke: LINE, lw: 2.6 }); for (let k = 0; k < 3; k++) K.line(c, x - 12 + k * 11, y + 4, x - 13 + k * 12, y + 17, LINE, 2.2); }
    for (const [x, y] of [[lerp(96, 86, t), 92], [lerp(228, 240, t), 90]]) { K.spline(c, m([[x - 26, y + 14], [x - 20, y - 12], [x, y - 20], [x + 20, y - 12], [x + 26, y + 14], [x, y + 20]], [[x - 30, y + 18], [x - 24, y - 16], [x, y - 22], [x + 24, y - 16], [x + 30, y + 18], [x, y + 16]]), { fill: css([0.62, 0.04, 250]), stroke: LINE, lw: 2.6, tension: 0.35 }); K.poly(c, [[x - 6, y - 16], [x, y - 36], [x + 6, y - 16]], css([0.90, 0.03, 90]), LINE, 2); }
    // head: an egg, or a flat brow over a heavy jaw
    for (const f of [-1, 1]) K.spline(c, m([[162 + f * 32, 58], [162 + f * 62, 46], [162 + f * 58, 62], [162 + f * 34, 74]], [[162 + f * 32, 54], [162 + f * 72, 34], [162 + f * 60, 58], [162 + f * 34, 72]]), { fill: css(f < 0 ? DARK : SKIN), stroke: LINE, lw: 2.5, tension: 0.35 });
    K.spline(c, m([[162, 22], [136, 32], [126, 62], [138, 92], [162, 102], [186, 92], [198, 62], [188, 32]], [[162, 24], [138, 26], [132, 54], [122, 88], [146, 110], [182, 110], [204, 86], [192, 30]]), { fill: css(SKIN), stroke: LINE, lw: 2.8, tension: 0.42 });
    K.poly(c, m([[138, 52], [162, 58], [186, 52], [184, 46], [162, 50], [140, 46]], [[134, 50], [164, 62], [194, 48], [192, 38], [164, 50], [136, 40]]), LINE); for (const f of [-1, 1]) { K.circle(c, 162 + f * 13, 64, 5, css([0.90, 0.16, 95]), LINE, 1.6); K.circle(c, 162 + f * 12, 65, 1.9, LINE); }
    K.spline(c, [[154, 74], [162, 68], [170, 74], [168, 80], [156, 80]], { fill: css([0.58, 0.10, 145]), stroke: LINE, lw: 2 }); K.spline(c, m([[142, 88], [162, 92], [182, 88]], [[138, 92], [164, 90], [192, 84]]), { close: false, stroke: LINE, lw: 3.2 }); for (const f of [-1, 1]) K.poly(c, [[162 + f * 15 - 5, 92], [162 + f * 17, 74], [162 + f * 15 + 5, 91]], css([0.96, 0.03, 95]), LINE, 1.8);
    if (guides) for (const g of [armL, armR, legL, legR]) {
      const peak = (side, from, to) => { const a = side[from], b = side[to], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let best = from + 1, far = -1; for (let i = from + 1; i < to; i++) { const d = Math.abs((side[i][0] - a[0]) * (b[1] - a[1]) - (side[i][1] - a[1]) * (b[0] - a[0])) / l; if (d > far) { far = d; best = i; } } return { p: side[best], far }; };
      for (const [a, b] of [[0, 4], [4, 8]]) { const o = peak(g.out, a, b), q = peak(g.in, a, b); for (const s of [o, q]) if (s.far > 2.6) K.circle(c, ...s.p, 5, '#ffd000', '#1b1420', 1.8); if (o.far > 2.6 && q.far > 2.6) K.line(c, ...o.p, ...q.p, '#ffd000', 2, [4, 4]); const [s, e] = o.far < q.far ? [g.out[a], g.out[b]] : [g.in[a], g.in[b]]; if (Math.min(o.far, q.far) < 2.6) K.line(c, ...s, ...e, '#ff2f6d', 3.5); }
    }
  }
  define('straights-against-curves', {
    hint: 'Move from sausage to designed, and look at the arms and the legs. Yellow dots mark the high points. On the left they face each other in pairs. On the right one side goes straight, in pink, and the bulges take turns.',
    h: 430, params: [range('t', 'Sausage to designed', 1), toggle('g', 'Show the high points', true)],
    draw(c, P, H) {
      pair(c, H, [
        { label: 'Bulge against bulge', good: false, verdict: 'Mirrored: a balloon animal', caption: 'Both sides swell at the same height, so no form has a direction.' },
        { label: 'Straight against curve', good: P.t > 0.55, verdict: P.t < 0.25 ? 'Still mirrored' : P.t < 0.55 ? 'One side starts to hold still' : 'Firm side, full side', caption: 'The weight has somewhere to rest, and the limbs look strong.' },
      ], (g, w, top, base, i) => {
        const h = base - top; g.save(); g.translate(0, top); g.fillStyle = grad(g, 0, 0, 0, h, [[0, css([0.62, 0.11, 55])], [0.75, css([0.84, 0.10, 78])]]); g.fillRect(0, 0, w, h);
        for (let k = 0; k < 7; k++) { const x = k * 52 - 8, y = 210 - K.hash(k, 3) * 110; K.poly(g, [[x - 20, h], [x - 14, y + 20], [x + 4, y], [x + 26, y + 26], [x + 40, h]], css([0.58, 0.10, 48], 0.55)); } K.poly(g, [[0, 342], [w, 336], [w, h], [0, h]], css([0.38, 0.08, 40])); g.fillStyle = 'rgba(40,10,20,.4)'; g.beginPath(); g.ellipse(160, 352, 122, 9, 0, 0, 7); g.fill();
        ogre(g, i ? P.t : 0, P.g); grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
