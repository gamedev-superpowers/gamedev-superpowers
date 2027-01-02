// Simplification. A mammoth for a small sprite. On the left the detailed drawing was only shrunk. On the right shapes were dropped
// from the least important one on, and the ones that say "mammoth" were pushed.
// needs: easel
(() => {
  const { K, define, range, toggle, sheet, pair, grain, lerp } = window.Easel, { css, grad } = K;
  const FUR = [0.46, 0.085, 48], DEEP = [0.30, 0.06, 38], LIT = [0.64, 0.10, 58], IVORY = [0.95, 0.045, 92];
  // keep 1 draws everything, 0 only the body. push makes the dome, the hump and the tusks larger. Facing left, in a box of 300 by 260.
  function mammoth(c, keep, push) {
    const e = push, dome = 34 * e, hump = 22 * e, slope = 20 * e, curl = 1 + 0.38 * e, g = K.rng(5);
    const leg = (x, y, w, col) => { K.spline(c, [[x - w, y], [x + w, y], [x + w * 0.92, 250], [x - w * 0.92, 250]], { fill: css(col), tension: 0.22 }); if (keep > 0.55) for (let k = -1; k < 2; k++) { c.fillStyle = css([0.72, 0.04, 70]); c.beginPath(); c.ellipse(x + k * w * 0.55, 247, w * 0.24, 4, 0, 0, 7); c.fill(); } };
    leg(142, 190, 15, DEEP); leg(228, 190, 15, DEEP);
    if (keep > 0.35) { K.spline(c, [[262, 120 + slope], [276, 140 + slope], [278, 176], [270, 196], [268, 170], [262, 146 + slope]], { fill: css(DEEP), tension: 0.4 }); }
    const body = [[104, 176], [100, 110], [118, 66 - hump], [156, 56 - hump], [204, 78], [248, 104 + slope], [268, 146 + slope * 0.6], [262, 200], [226, 214], [170, 210], [126, 208]]; K.spline(c, body, { fill: css(FUR), tension: 0.5 });
    leg(118, 180, 17, FUR); leg(246, 184, 17, FUR);
    // belly hair: a fringe of large locks
    if (keep > 0.25) for (let k = 0; k < 9; k++) { const x = 112 + k * 17; K.poly(c, [[x - 11, 196], [x + 12, 196], [x + 2, 226 + (k % 3) * 7]], css(k % 2 ? FUR : DEEP)); }
    if (keep > 0.45) K.spline(c, [[112, 84 - hump], [156, 66 - hump], [204, 88], [244, 112 + slope], [200, 104], [156, 88 - hump * 0.6]], { fill: css(LIT), tension: 0.5 });
    // head with its high dome, trunk
    K.spline(c, [[46, 112], [54, 66 - dome * 0.6], [82, 42 - dome], [112, 62 - dome * 0.6], [124, 110], [112, 148], [78, 158], [52, 144]], { fill: css(FUR), tension: 0.5 }); K.spline(c, [[58, 64 - dome * 0.7], [82, 40 - dome], [108, 60 - dome * 0.7], [92, 74 - dome * 0.4], [72, 74 - dome * 0.4]], { fill: css(DEEP), tension: 0.5 });
    const trunk = [[62, 128, 19], [50, 164, 15], [42, 200, 12], [34, 226, 9.5], [18, 232, 7.5]]; window.Easel.band(c, trunk, css(FUR)); if (keep > 0.6) for (let k = 0; k < 9; k++) { const y = 150 + k * 8.5, x = lerp(54, 34, k / 8); K.line(c, x - 12 + k * 0.5, y, x + 11 - k * 0.5, y + 2, css(DEEP), 1.5); }
    // the far tusk, the near tusk
    const tusk = (dx, col) => { const P = [[76, 148, 9], [70, 182, 8.5], [44 - 12 * (curl - 1) * 4, 204 + 6 * e, 7.5], [10 - 14 * (curl - 1) * 2, 194, 6], [-8 - 12 * (curl - 1) * 2, 166 - 24 * e, 4], [2 - 10 * (curl - 1), 142 - 44 * e, 1.6]].map(([x, y, r]) => [x + dx, y, r * (1 + 0.35 * e)]); window.Easel.band(c, P, css(col)); }; if (keep > 0.3) tusk(20, [0.78, 0.05, 80]); if (keep > 0.03) tusk(0, IVORY);
    if (keep > 0.15) { c.fillStyle = css([0.14, 0.03, 40]); c.beginPath(); c.ellipse(70, 106, 4.5, 5.5, 0, 0, 7); c.fill(); } if (keep > 0.7) { K.circle(c, 68.5, 104, 1.5, '#fff'); K.line(c, 60, 97, 78, 95, css(DEEP), 2.4); }
    if (keep > 0.2) K.spline(c, [[104, 100], [124, 92], [136, 112], [128, 138], [112, 136]], { fill: css(DEEP), tension: 0.5 });
    // hair, strand by strand
    const n = Math.max(0, (keep - 0.5) * 2); for (let i = 0; i < 620 * n; i++) { const u = g(), v = g(), x = 110 + u * 152, t = (x - 110) / 152, y0 = lerp(74 - hump, 118 + slope, t), y = lerp(y0, 206, v), l = 8 + g() * 15; K.line(c, x, y, x + (g() - 0.3) * 6, y + l, css([DEEP, FUR, LIT, [0.36, 0.07, 40]][i % 4]), 1.1); } for (let i = 0; i < 130 * n; i++) { const x = 56 + g() * 62, y = 60 + g() * 84 - dome * 0.4, l = 6 + g() * 12; K.line(c, x, y, x + (g() - 0.5) * 5, y + l, css([DEEP, LIT, FUR][i % 3]), 1.1); }
    if (n > 0.3) { for (let k = 0; k < 7; k++) K.line(c, 66 - k * 8, 190 + Math.sin(k) * 2, 62 - k * 8, 199, css([0.76, 0.07, 75]), 1.2); for (let i = 0; i < 90; i++) { const x = 104 + g() * 160; K.line(c, x, 205 + g() * 10, x + (g() - 0.5) * 6, 222 + g() * 14, css(DEEP), 1.2); } }
  }
  const SIZES = [64, 32, 20];
  define('simplification', {
    hint: 'Look at the small sprites first. On the left the fur became noise and the tusks became thin lines. Take shapes away until just before the animal is gone, then push the dome and the tusks.',
    h: 440, params: [range('d', 'Shapes that you keep', 0.34), range('e', 'Push what says mammoth', 0.7)],
    draw(c, P, H) {
      pair(c, H, [
        { label: 'Everything, only smaller', good: false, verdict: 'All the detail, none of it readable', caption: 'The drawing is careful. At 20 pixels it is a brown spot.' },
        { label: 'Chosen and pushed', good: P.d > 0.1 && P.d < 0.55 && P.e > 0.3, verdict: P.d < 0.03 ? 'One shape too few: what is it?' : P.d > 0.55 ? 'Still too much for this size' : P.e < 0.3 ? 'Simple, but ordinary' : 'Dome, hump and tusks survive', caption: P.e > 0.9 ? 'Pushed to a cartoon. Check that it still fits the other animals in the game.' : 'The large curve of the tusks is still there at 20 pixels.' },
      ], (g, w, top, base, i) => {
        const h = base - top, k = i ? P.d : 1, e = i ? P.e : 0; g.save(); g.translate(0, top); g.fillStyle = grad(g, 0, 0, 0, 270, [[0, css([0.80, 0.055, 215])], [1, css([0.95, 0.025, 200])]]); g.fillRect(0, 0, w, 270);
        for (const [x, y, s, L] of [[40, 214, 90, 0.86], [150, 210, 120, 0.83], [270, 214, 100, 0.86]]) K.poly(g, [[x - s, 250], [x - s * 0.3, y - s * 0.6], [x, y - s * 0.95], [x + s * 0.4, y - s * 0.4], [x + s, 250]], css([L, 0.04, 220])); K.poly(g, [[0, 246], [w, 238], [w, 280], [0, 280]], css([0.97, 0.014, 210])); g.fillStyle = css([0.72, 0.06, 235], 0.55); g.beginPath(); g.ellipse(168, 264, 118, 8, 0, 0, 7); g.fill();
        g.save(); g.translate(30, 14); mammoth(g, k, e); g.restore(); grain(g, w, 280, 0.03);
        // the same drawing at the size of a sprite, with its pixels enlarged as the game would show them
        g.fillStyle = css([0.33, 0.055, 235]); g.fillRect(0, 280, w, h - 280); const big = sheet(g, 320, 280, (q) => { q.translate(34, 24); mammoth(q, k, e); }); let x = 14;
        SIZES.forEach((n) => { const s = K.surface(n, Math.round(n * 0.875)), q = s.getContext('2d'); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(big, 0, 0, s.width, s.height); const z = n === 64 ? 1.5 : n === 32 ? 2.5 : 3, W = s.width * z, Y = 368 - s.height * z; g.fillStyle = css([0.62, 0.09, 150]); g.fillRect(x - 2, 288, W + 4, 80); g.imageSmoothingEnabled = false; g.drawImage(s, x, Y, W, s.height * z); K.tag(g, `${n} px`, x, 296, { size: 11 }); x += W + 20; });
        g.restore();
      });
    },
  });
})();
