// needs: artkit
// One game in eight frames: a child carries a lamp down an old well and comes home. Each frame is a level.
(() => {
  const { U, define, select } = ArtKit, { css, mix, clamp, poly, spline, circle, grad, line } = U;
  const H = 384, TW = 74, TH = 46;
  // sky, far, near, light, accent of each level
  const PLAN = [
    ['Home', [[0.86, 0.06, 95], [0.74, 0.1, 125], [0.4, 0.09, 140], [0.97, 0.05, 95], [0.66, 0.18, 35]], 'Home. Light and full of color: this is what there is to lose.'],
    ['The well', [[0.74, 0.07, 175], [0.58, 0.08, 165], [0.3, 0.06, 170], [0.92, 0.06, 110], [0.64, 0.14, 40]], 'The well in the woods. Still green, a little cooler.'],
    ['Roots', [[0.52, 0.05, 190], [0.4, 0.05, 195], [0.22, 0.035, 200], [0.76, 0.06, 130], [0.64, 0.12, 50]], 'Under the roots. The color begins to drain.'],
    ['Flood', [[0.46, 0.025, 225], [0.34, 0.025, 230], [0.19, 0.02, 235], [0.62, 0.025, 215], [0.58, 0.07, 60]], 'The flooded hall. Almost no chroma is left.'],
    ['Silence', [[0.28, 0.02, 250], [0.21, 0.02, 255], [0.12, 0.012, 260], [0.4, 0.02, 240], [0.54, 0.07, 65]], 'Silence. Dark and gray: the lamp is nearly out.'],
    ['The deep', [[0.13, 0.03, 290], [0.09, 0.025, 290], [0.04, 0.012, 290], [0.2, 0.05, 300], [0.72, 0.17, 60]], 'The worst moment. Nearly black, with one small flame.'],
    ['The climb', [[0.5, 0.09, 320], [0.34, 0.08, 305], [0.17, 0.05, 295], [0.86, 0.09, 45], [0.78, 0.16, 60]], 'The climb. The first warm light from above.'],
    ['Home again', [[0.84, 0.11, 60], [0.72, 0.15, 48], [0.36, 0.11, 25], [0.97, 0.08, 85], [0.66, 0.21, 28]], 'Home again, warmer than at the start. It feels earned because of the dark before it.'],
  ];
  const SWAP = { noon: [[0.88, 0.09, 220], [0.76, 0.13, 150], [0.46, 0.13, 145], [0.98, 0.04, 100], [0.68, 0.2, 35]], gray: [[0.5, 0.008, 250], [0.42, 0.008, 250], [0.28, 0.008, 250], [0.64, 0.008, 250], [0.56, 0.05, 60]] };
  const wave = (c, w, h, pts, fill) => spline(c, [...pts.map(([x, y]) => [x * w, y * h]), [1.05 * w, 1.1 * h], [-0.05 * w, 1.1 * h]], { fill, tension: 0.7 });

  function child(c, x, y, s, q, i) {
    const D = css([q[2][0] * 0.55, q[2][1], q[2][2]]), A = css(q[4]), lx = x + s * 0.34, ly = y - s * 0.5, weak = i < 2 || i === 7 ? 0.5 : i === 4 ? 0.45 : 1;
    c.fillStyle = U.radial(c, lx, ly, s * (i === 5 ? 2.6 : 1.5) * weak, [[0, css(q[4], 0.6 * weak)], [1, css(q[4], 0)]]); c.fillRect(lx - s * 3, ly - s * 3, s * 6, s * 6);
    poly(c, [[x - s * 0.13, y - s * 0.68], [x + s * 0.13, y - s * 0.68], [x + s * 0.22, y - s * 0.16], [x - s * 0.24, y - s * 0.16]], A); poly(c, [[x + s * 0.02, y - s * 0.68], [x - s * 0.13, y - s * 0.68], [x - s * 0.24, y - s * 0.16], [x - s * 0.06, y - s * 0.16]], css([q[4][0] * 0.72, q[4][1] * 0.8, q[4][2]]));
    line(c, x - s * 0.08, y - s * 0.16, x - s * 0.1, y, D, s * 0.08); line(c, x + s * 0.08, y - s * 0.16, x + s * 0.11, y, D, s * 0.08); circle(c, x, y - s * 0.8, s * 0.155, D); poly(c, [[x - s * 0.18, y - s * 0.78], [x, y - s * 1.08], [x + s * 0.18, y - s * 0.78]], A); line(c, x + s * 0.1, y - s * 0.56, lx, ly - s * 0.1, D, s * 0.05); circle(c, lx, ly, s * 0.08, css([0.95, 0.06, 85]));
  }

  function level(c, w, h, i, q) {
    const [sky, far, near, light] = q, C = (x, a) => css(x, a), M = (a, b, t) => css(mix(a, b, t)), px = [0.4, 0.3, 0.42, 0.5, 0.52, 0.42, 0.49, 0.44][i]; let py = 0.8;
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = grad(c, 0, 0, 0, h, [[0, C(sky)], [1, M(sky, light, i < 2 || i > 5 ? 0.55 : 0.2)]]); c.fillRect(0, 0, w, h);
    const tree = (x, y, s, col) => { line(c, x * w, y * h, x * w, (y - s * 0.6) * h, C(near), s * 0.1 * h); for (const [a, b, r] of [[-0.18, -0.62, 0.26], [0.16, -0.66, 0.27], [0, -0.9, 0.28]]) circle(c, x * w + a * s * h, (y + b * s) * h, r * s * h, col); };
    const hut = (x, y, s, lit) => { c.fillStyle = M(light, far, 0.25); c.fillRect(x * w - s * h * 0.5, (y - s * 0.55) * h, s * h, s * 0.55 * h); poly(c, [[x * w - s * h * 0.66, (y - s * 0.5) * h], [x * w, (y - s * 1.06) * h], [x * w + s * h * 0.66, (y - s * 0.5) * h]], C(q[4])); poly(c, [[x * w + s * h * 0.1, (y - s * 0.98) * h], [x * w, (y - s * 1.06) * h], [x * w + s * h * 0.66, (y - s * 0.5) * h], [x * w + s * h * 0.34, (y - s * 0.5) * h]], css([q[4][0] - 0.12, q[4][1], q[4][2]])); c.fillStyle = lit ? css([0.93, 0.13, 90]) : C(near); c.fillRect(x * w - s * h * 0.12, (y - s * 0.34) * h, s * 0.24 * h, s * 0.34 * h); };
    if (i === 0 || i === 7) {
      circle(c, w * (i ? 0.66 : 0.2), h * (i ? 0.42 : 0.24), h * (i ? 0.17 : 0.1), C(light)); wave(c, w, h, [[-0.05, 0.6], [0.2, 0.46], [0.45, 0.56], [0.75, 0.42], [1.05, 0.54]], M(far, sky, 0.5)); wave(c, w, h, [[-0.05, 0.7], [0.25, 0.64], [0.55, 0.7], [0.8, 0.6], [1.05, 0.64]], C(far));
      hut(0.72, 0.72, 0.3, i); hut(0.88, 0.76, 0.24, i); tree(0.08, 0.84, 0.56, M(far, near, 0.55)); tree(0.97, 0.9, 0.5, M(far, near, 0.7)); if (i) { c.strokeStyle = C(near); c.lineWidth = h * 0.008; c.beginPath(); c.moveTo(w * 0.1, h * 0.3); c.quadraticCurveTo(w * 0.42, h * 0.52, w * 0.72, h * 0.42); c.stroke(); for (let k = 1; k < 9; k++) { const t = k / 9, x = (1 - t) ** 2 * 0.1 + 2 * t * (1 - t) * 0.42 + t * t * 0.72, y = (1 - t) ** 2 * 0.3 + 2 * t * (1 - t) * 0.52 + t * t * 0.42; poly(c, [[(x - 0.013) * w, y * h], [(x + 0.013) * w, y * h], [x * w, (y + 0.06) * h]], k % 2 ? C(q[4]) : C(light)); } }
      wave(c, w, h, [[-0.05, 0.84], [0.3, 0.78], [0.6, 0.83], [1.05, 0.78]], C(near)); py = 0.83;
    } else if (i === 1) {
      for (let k = 0; k < 9; k++) { const x = 0.04 + k * 0.118; c.fillStyle = M(far, sky, 0.45); c.fillRect(x * w, 0, w * 0.02, h * 0.72); } wave(c, w, h, [[-0.05, 0.02], [0.2, 0.2], [0.4, 0.1], [0.62, 0.22], [0.84, 0.1], [1.05, 0.18]].map(([x, y]) => [x, y - 0.9]), C(far)); spline(c, [[-0.1, -0.1], [0.05, 0.2], [0.22, 0.13], [0.36, 0.24], [0.54, 0.12], [0.72, 0.25], [0.9, 0.14], [1.1, 0.24], [1.1, -0.1]].map(([x, y]) => [x * w, y * h]), { fill: M(far, near, 0.35), tension: 0.9 });
      for (const [x, k] of [[0.1, 0.05], [0.9, 0.06]]) { c.fillStyle = C(near); c.fillRect((x - k / 2) * w, 0, k * w, h * 0.84); } wave(c, w, h, [[-0.05, 0.74], [0.4, 0.7], [1.05, 0.75]], M(far, near, 0.4));
      const x = 0.62 * w, y = 0.8 * h, s = h * 0.2; c.fillStyle = M(light, near, 0.35); c.fillRect(x - s, y - s * 0.9, s * 2, s * 0.95); c.fillStyle = M(light, near, 0.62); c.fillRect(x + s * 0.3, y - s * 0.9, s * 0.7, s * 0.95); c.fillStyle = css([0.1, 0.02, 200]); c.beginPath(); c.ellipse(x, y - s * 0.9, s, s * 0.22, 0, 0, 7); c.fill(); line(c, x - s * 0.9, y - s * 0.9, x - s * 0.9, y - s * 2.1, C(near), s * 0.13); line(c, x + s * 0.9, y - s * 0.9, x + s * 0.9, y - s * 2.1, C(near), s * 0.13); poly(c, [[x - s * 1.35, y - s * 2], [x, y - s * 2.75], [x + s * 1.35, y - s * 2]], C(q[4])); line(c, x, y - s * 2, x, y - s * 1.2, C(near), s * 0.05);
      wave(c, w, h, [[-0.05, 0.86], [0.4, 0.8], [1.05, 0.87]], C(near)); py = 0.84;
    } else if (i === 2) {
      poly(c, [[0.42 * w, 0], [0.58 * w, 0], [0.72 * w, h], [0.3 * w, h]], C(light, 0.3)); for (const [a, b, k, t] of [[0.02, 0.2, 0.07, 0.3], [0.94, 0.7, 0.08, 0.2], [0.24, 0.08, 0.035, 0.7], [0.76, 0.96, 0.04, 0.6]]) { c.strokeStyle = M(near, far, t); c.lineCap = 'round'; c.lineWidth = k * w; c.beginPath(); c.moveTo(a * w, -0.1 * h); c.bezierCurveTo((a + 0.1) * w, 0.3 * h, (b - 0.12) * w, 0.5 * h, b * w, 1.1 * h); c.stroke(); } wave(c, w, h, [[-0.05, 0.84], [0.3, 0.8], [0.7, 0.85], [1.05, 0.8]], C(near)); py = 0.84;
    } else if (i === 3) {
      for (let k = 0; k < 5; k++) { const x = (0.1 + k * 0.2) * w; c.fillStyle = M(far, sky, 0.3); c.fillRect(x - w * 0.025, h * 0.1, w * 0.05, h * 0.6); c.fillRect(x - w * 0.045, h * 0.1, w * 0.09, h * 0.05); } c.fillStyle = C(near); c.fillRect(0, 0, w, h * 0.09); c.fillStyle = grad(c, 0, h * 0.66, 0, h, [[0, M(light, sky, 0.4)], [1, C(near)]]); c.fillRect(0, h * 0.66, w, h * 0.4); for (let k = 0; k < 9; k++) { c.fillStyle = C(light, 0.4); c.fillRect(U.hash(k, 2) * w, (0.7 + U.hash(k, 5) * 0.26) * h, w * 0.1, h * 0.008); } c.fillStyle = C(near); c.beginPath(); c.ellipse(px * w, 0.845 * h, 0.14 * w, 0.035 * h, 0, 0, 7); c.fill(); py = 0.84;
    } else if (i === 4) {
      spline(c, [[-0.1, -0.1], [-0.1, 0.5], [0.12, 0.34], [0.26, 0.12], [0.5, 0.05], [0.76, 0.14], [0.9, 0.38], [1.1, 0.5], [1.1, -0.1]].map(([x, y]) => [x * w, y * h]), { fill: C(near), tension: 0.9 }); for (const [x, l, k] of [[0.2, 0.42, 0.03], [0.34, 0.24, 0.02], [0.68, 0.28, 0.022], [0.82, 0.5, 0.034]]) poly(c, [[(x - k) * w, 0], [(x + k) * w, 0], [x * w, l * h]], C(near)); wave(c, w, h, [[-0.05, 0.68], [0.3, 0.76], [0.7, 0.75], [1.05, 0.66]], C(far)); wave(c, w, h, [[-0.05, 0.84], [0.5, 0.82], [1.05, 0.86]], C(near)); py = 0.83;
    } else if (i === 5) {
      spline(c, [[0.5, 1.05], [0.52, 0.5], [0.6, 0.2], [0.74, 0.08], [0.9, 0.18], [1.02, 0.44], [1.1, 1.05]].map(([x, y]) => [x * w, y * h]), { fill: C(light), tension: 0.9 }); for (const [x, y] of [[0.69, 0.34], [0.8, 0.33]]) { c.fillStyle = css([0.86, 0.1, 75]); c.beginPath(); c.ellipse(x * w, y * h, h * 0.035, h * 0.016, x < 0.75 ? 0.3 : -0.3, 0, 7); c.fill(); } wave(c, w, h, [[-0.05, 0.86], [0.4, 0.83], [1.05, 0.88]], C(near)); py = 0.84;
    } else {
      c.fillStyle = U.radial(c, 0.6 * w, 0.02 * h, h * 0.95, [[0, C(light, 0.95)], [0.3, C(light, 0.45)], [1, C(light, 0)]]); c.fillRect(0, 0, w, h); poly(c, [[-5, -5], [0.38 * w, -5], [0.3 * w, 0.3 * h], [0.2 * w, 0.6 * h], [0.24 * w, h * 1.1], [-5, h * 1.1]], C(near)); poly(c, [[w * 1.02, -5], [0.82 * w, -5], [0.86 * w, 0.34 * h], [0.76 * w, 0.62 * h], [0.8 * w, h * 1.1], [w * 1.02, h * 1.1]], M(near, far, 0.35)); for (let k = 0; k < 5; k++) { const x = 0.24 + k * 0.09, y = 0.92 - k * 0.13; poly(c, [[x * w, y * h], [(x + 0.2) * w, y * h], [(x + 0.17) * w, (y + 0.07) * h], [(x + 0.02) * w, (y + 0.09) * h]], M(near, far, 0.2 + k * 0.14)); c.fillStyle = C(light, 0.7); c.fillRect(x * w, y * h - h * 0.006, 0.2 * w, h * 0.01); } py = 0.66;
    }
    child(c, px * w, py * h, h * (i === 5 || i === 3 ? 0.17 : 0.23), q, i); c.restore();
  }

  define('color-script', {
    hint: 'Eight levels of one game as a strip. Squint at it: you can read the story from color alone. Tap a frame to see it large. Then replace the darkest frame and look at the last one again.',
    h: H, pointer: true, tip: 'Tap a frame', params: [select('f', 'Frame 6 is', [['a', 'as planned'], ['noon', 'bright like the others'], ['gray', 'plain gray']])], init: () => ({ sel: 7 }),
    note: (P, S) => P.f !== 'a' && S.sel >= 5 ? 'Without the darkest moment the way home is only one more pretty picture.' : PLAN[S.sel][2],
    draw(c, S, P, W, h, I) {
      const cols = PLAN.map((p, i) => (i === 5 && P.f !== 'a' ? SWAP[P.f] : p[1])); if (I.mouse.clicked && I.mouse.y < 104) S.sel = clamp(Math.floor((I.mouse.x - 10) / 78), 0, 7);
      c.fillStyle = '#1b1a1e'; c.fillRect(0, 0, W, H);
      cols.forEach((q, i) => {
        const x = 11 + i * 78; c.save(); c.translate(x, 10); c.scale(TW / 260, TH / 161.6); level(c, 260, 161.6, i, q); c.restore(); if (i === S.sel) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(x - 1, 9, TW + 2, TH + 2); }
        // how light and how colorful the frame is, as the mean of its five colors
        const L = q.reduce((a, p) => a + p[0], 0) / 5, K = q.slice(0, 4).reduce((a, p) => a + p[1], 0) / 4; c.fillStyle = '#3a393f'; c.fillRect(x, 62, TW, 30); c.fillStyle = css([L, 0, 0]); c.fillRect(x, 92 - L * 30, TW / 2, L * 30); c.fillStyle = css([0.72, 0.15, 40]); const k = clamp(K / 0.13) * 30; c.fillRect(x + TW / 2, 92 - k, TW / 2, k);
      });
      c.save(); c.translate(0, 104); level(c, W, H - 104, S.sel, cols[S.sel]); c.restore(); U.tag(c, `${S.sel + 1}. ${PLAN[S.sel][0]}`, 12, 124, { size: 14.5 });
      U.tag(c, 'bars: how light, how colorful', W - 12, 124, { size: 12.5, align: 'right' });
    },
  });
})();
