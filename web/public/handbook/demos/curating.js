// Twelve store pictures for one game about a fox with a lantern. The criteria are written down first, and two of the
// three are measured on the picture at the small size in which a store shows it.
// needs: illus
(() => {
  const { U, define, select, range } = ArtKit, { css, mix } = U;
  const { curve, oval, rect, form, fill, ink, glow, grain, vignette, picture } = Illus;
  const FUR = [0.7, 0.18, 48], W0 = 200, H0 = 120;
  // bg: sky from top to bottom, s: size of the fox, x: its place, fur: its color, busy: things around it
  const SET = [
    { bg: [[0.27, 0.08, 265], [0.42, 0.1, 285]], s: 0.92, x: 76, moon: 1 }, { bg: [[0.84, 0.08, 210], [0.94, 0.05, 110]], s: 0.9, x: 100 }, { bg: [[0.3, 0.07, 255], [0.45, 0.08, 230]], s: 0.3, x: 142, trees: 9 },
    { bg: [[0.58, 0.16, 40], [0.74, 0.15, 65]], s: 0.9, x: 100, trees: 4 }, { bg: [[0.22, 0.06, 300], [0.36, 0.12, 330]], s: 0.8, x: 100, busy: 60, halo: 1 }, { bg: [[0.2, 0.05, 190], [0.38, 0.08, 175]], s: 0.98, x: 128, trees: 4 },
    { bg: [[0.15, 0.03, 270], [0.22, 0.05, 280]], s: 0.9, x: 96, fur: [0.28, 0.06, 40], moon: 1 }, { bg: [[0.24, 0.07, 265], [0.4, 0.09, 250]], s: 0.42, x: 100, trees: 6, moon: 1 }, { bg: [[0.9, 0.06, 90], [0.8, 0.1, 70]], s: 0.85, x: 70, trees: 3 },
    { bg: [[0.26, 0.09, 290], [0.34, 0.12, 300]], s: 1.5, x: 100, moon: 0 }, { bg: [[0.3, 0.1, 265], [0.6, 0.18, 20]], s: 0.7, x: 120, busy: 90 }, { bg: [[0.66, 0.05, 200], [0.8, 0.03, 190]], s: 0.55, x: 60, trees: 8 },
  ];
  function fox(c, x, y, s, fur, mask) {
    c.save(); c.translate(x, y); c.scale(s, s); const d = mix(fur, [0.3, 0.1, 25], 0.5), w = mask || [0.95, 0.025, 85], f = (p, a, b, o) => (mask ? fill(c, p, mask) : form(c, p, a, { shade: b, dx: -6, dy: -3, ...o }));
    f(curve([[30, 52], [66, 42], [72, 8], [56, -12], [58, 16], [42, 30], [18, 34]]), fur, d); f(curve([[56, -12, 1], [70, 4], [66, 20], [58, 10]]), w, [0.75, 0.04, 60]); f(curve([[-24, 54, 1], [-22, 20], [0, 6], [24, 20], [30, 54, 1]]), fur, d); f(curve([[-12, 30], [0, 22], [13, 30], [8, 54, 1], [-8, 54, 1]]), w, [0.76, 0.04, 60]);
    for (const e of [-1, 1]) { f(curve([[e * 10, -38, 1], [e * 30, -64, 1], [e * 36, -24, 1]], { t: 0.4 }), fur, d); if (!mask) fill(c, curve([[e * 17, -39, 1], [e * 28, -54, 1], [e * 31, -30, 1]], { t: 0.4 }), [0.28, 0.05, 30]); }
    f(curve([[0, -42], [28, -36], [40, -14], [22, 4], [7, 20], [0, 23], [-7, 20], [-22, 4], [-40, -14], [-28, -36]]), fur, d, { dx: -12 }); if (!mask) { for (const e of [-1, 1]) { fill(c, curve([[e * 38, -12, 1], [e * 20, -10], [e * 5, 2], [e * 6, 19], [e * 22, 5]]), e < 0 ? w : [0.8, 0.04, 60]); fill(c, curve([[e * 9, -12], [e * 17, -19], [e * 24, -14], [e * 16, -10]]), [0.17, 0.03, 40]); } fill(c, oval(0, 18, 5, 4), [0.15, 0.02, 30]); }
    if (!mask) { const L = [-42, 30]; U.line(c, -24, 24, L[0], L[1] - 12, css([0.25, 0.04, 40]), 3); glow(c, ...L, 62, [0.9, 0.14, 82], 0.95); fill(c, rect(L[0] - 8, L[1] - 9, 16, 20, 3), [0.95, 0.12, 90]); fill(c, rect(L[0] - 10, L[1] - 13, 20, 5, 2), [0.27, 0.05, 40]); fill(c, rect(L[0] - 10, L[1] + 10, 20, 4, 2), [0.27, 0.05, 40]); } c.restore();
  }
  function cover(c, i, mask) {
    const q = SET[i], R = U.rng(i + 3); if (!mask) { c.fillStyle = U.grad(c, 0, 0, 0, H0, [[0, css(q.bg[0])], [1, css(q.bg[1])]]); c.fillRect(0, 0, W0, H0); if (q.moon) { glow(c, 158, 32, 60, [0.9, 0.05, 230], 0.6); fill(c, oval(158, 32, 17), [0.95, 0.03, 95]); } if (q.halo) glow(c, q.x, 60, 110, [0.85, 0.19, 60], 1); const dark = mix(q.bg[0], [0.1, 0.04, 260], 0.45); for (let k = 0; k < (q.trees || 2); k++) { const x = R() * W0, t = 50 + R() * 44; fill(c, curve([[x - 15, H0, 1], [x - 2, H0 - t, 1], [x + 2, H0 - t, 1], [x + 15, H0, 1]], { t: 0 }), dark); } fill(c, curve([[-9, 104], [60, 99], [130, 106], [209, 100], [209, 130], [-9, 130]]), dark); }
    if (!mask || mask === true) fox(c, q.x, H0 - 12 - 52 * q.s * 0.86, q.s * 0.86, q.fur || FUR, mask ? [0, 0, 0] : null); if (!mask) { for (let k = 0; k < (q.busy || 0); k++) { const x = R() * W0, y = R() * H0, z = 1 + R() * 3.4; fill(c, k % 3 ? oval(x, y, z) : curve([[x, y - z * 2.6, 1], [x + z * 0.6, y - z * 0.6, 1], [x + z * 2.6, y, 1], [x + z * 0.6, y + z * 0.6, 1], [x, y + z * 2.6, 1], [x - z * 0.6, y + z * 0.6, 1], [x - z * 2.6, y, 1], [x - z * 0.6, y - z * 0.6, 1]], { t: 0 }), [0.92, 0.15, [60, 320, 190, 95][k % 4]]); } vignette(c, W0, H0, 0.3); }
  }
  const SW = 50, SH = 30; let score = null;
  // At 50 pixels wide: how much the fox stands out from what is around it, and how much of the picture it fills.
  function judge() {
    if (score) return score; return (score = SET.map((q, i) => {
      const draw = (mask) => picture(SW, SH, (c) => { c.scale(SW / W0, SH / H0); cover(c, i, mask); }).getContext('2d').getImageData(0, 0, SW, SH).data, a = draw(false), m = draw(true), sum = [[0, 0, 0, 0], [0, 0, 0, 0]]; let spread = 0, n = 0;
      for (let p = 0; p < a.length; p += 4) { const k = m[p + 3] > 128 ? 0 : 1, v = U.toOk(a[p], a[p + 1], a[p + 2]); sum[k][0] += v.L; sum[k][1] += v.a; sum[k][2] += v.b; sum[k][3]++; } const g = sum.map((s) => s.slice(0, 3).map((v) => v / Math.max(1, s[3])));
      for (let p = 0; p < a.length; p += 4) if (m[p + 3] <= 128) { const v = U.toOk(a[p], a[p + 1], a[p + 2]); spread += Math.hypot(v.L - g[1][0], v.a - g[1][1], v.b - g[1][2]); n++; }
      const apart = Math.hypot(...g[0].map((v, k) => v - g[1][k])) / (0.06 + spread / n), share = sum[0][3] / (SW * SH), night = g[1][0] < 0.5; return { first: share > 0.14 && share < 0.55, reads: apart > 1.45, night, apart, share };
    }));
  }
  const pass = (s) => s.first && s.reads && s.night;
  define('curating', {
    hint: 'Before you go on to the second step, choose your favorite. Then see whether it survives your own criteria.',
    h: 384, params: [range('step', 'Step', 3, 1, 4, 1), select('must', 'Look only at', [['all', 'All criteria'], ['first', 'The fox comes first'], ['reads', 'Stands out when small'], ['night', 'It is night']])],
    note: (P) => ['Twelve pictures, large. The shiny one with the sparks asks for your vote.', 'The same twelve at 50 pixels wide, all at once. The weak ones drop out without an argument.', `The criteria were there before the pictures. ${judge().filter((s) => (P.must === 'all' ? pass(s) : s[P.must])).length} of 12 pass.`, 'Two are left. Look at them side by side and ask which one is the game, not which one is prettier.'][P.step - 1],
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.2, 0.025, 285]); c.fillRect(0, 0, W, h); const s = judge(), ok = (i) => (P.must === 'all' ? pass(s[i]) : s[i][P.must]);
      const put = (i, x, y, w) => { const k = w / W0; c.save(); c.translate(x, y); c.beginPath(); c.roundRect(0, 0, w, H0 * k, 4); c.clip(); c.scale(k, k); cover(c, i); c.restore(); };
      if (P.step === 4) { const left = SET.map((_, i) => i).filter((i) => pass(s[i])).slice(0, 2); left.forEach((i, k) => { put(i, 14 + k * 310, 46, 302); put(i, 14 + k * 310, 252, 92); put(i, 120 + k * 310, 252, 50); U.text(c, 'the same, as the store shows it', 14 + k * 310, 332, { size: 13, color: '#bcb3c6' }); U.text(c, `number ${i + 1}`, 14 + k * 310, 32, { size: 14, w: 700 }); }); }
      else { const w = P.step === 2 ? 50 : 148, gx = P.step === 2 ? 74 : 156; for (let i = 0; i < 12; i++) { const x = (P.step === 2 ? 105 : 12) + (i % 4) * (P.step === 2 ? 126 : gx), y = (P.step === 2 ? 64 : 12) + Math.floor(i / 4) * (P.step === 2 ? 84 : 100); put(i, x, y, w); U.tag(c, String(i + 1), x + (P.step === 2 ? -26 : 4), y + 13, { size: 12 }); if (P.step === 3 && !ok(i)) { fill(c, rect(x, y, w, w * 0.6, 4), [0.15, 0.02, 285], 0.66); ink(c, curve([[x + w / 2 - 15, y + 29], [x + w / 2 + 15, y + 59]], { close: false }), [0.68, 0.19, 28], 6); ink(c, curve([[x + w / 2 + 15, y + 29], [x + w / 2 - 15, y + 59]], { close: false }), [0.68, 0.19, 28], 6); } } }
      const crit = [['first', 'The fox comes first'], ['reads', Demo.U.phone ? 'Reads small' : 'Stands out when small'], ['night', 'It is night']]; if (P.step !== 4) { U.text(c, 'criteria:', 14, h - 20, { size: 13, w: 700, color: P.step > 2 ? '#fff' : '#8f86a0' }); crit.forEach(([k, t], i) => { const x = 92 + (Demo.U.phone ? [0, 192, 330] : [0, 178, 372])[i], on = P.step > 2 && (P.must === 'all' || P.must === k); U.circle(c, x, h - 25, 5, css(on ? [0.8, 0.14, 160] : [0.45, 0.02, 285])); U.text(c, t, x + 12, h - 20, { size: 13, w: 600, color: on ? '#fff' : '#8f86a0' }); }); } else U.text(c, 'Compare in pairs, then wait a night.', 14, h - 16, { size: 14, w: 600 }); grain(c, W, h, 0.05);
    },
  });
})();
