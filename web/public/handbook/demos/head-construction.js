// A party portrait, with the eyes where people put them from memory and where they are. Beside it the ball that Loomis
// starts from, projected in 3D: cut the sides off, and the size of the cut gives the hairline, the nose and the chin.
// needs: illus
(() => {
  const { U, define, range, toggle } = ArtKit, { clamp, css } = U;
  const { curve, oval, rect, form, fill, ink, glow, grain, face } = Illus;
  const SKIN = { base: [0.58, 0.095, 50], shade: [0.39, 0.085, 32], dark: [0.25, 0.055, 25], lip: [0.47, 0.11, 22], light: [0.7, 0.085, 65] };
  const curls = (c) => {
    const R = U.rng(5), base = [0.27, 0.045, 30];
    form(c, curve([[-0.385, 0.0, 1], [-0.46, -0.2], [-0.38, -0.47], [-0.16, -0.61], [0.12, -0.62], [0.36, -0.49], [0.45, -0.22], [0.385, 0.0, 1], [0.335, -0.14], [0.28, -0.26], [0.12, -0.325], [-0.1, -0.325], [-0.27, -0.26], [-0.33, -0.13]]), base, { shade: [0.18, 0.03, 20], dx: -0.07, dy: -0.03 });
    for (let i = 0; i < 110; i++) { const a = Math.PI * (1.02 + R() * 0.96), r = 0.37 + R() * 0.2, x = Math.cos(a) * r * 0.79, y = Math.sin(a) * r - 0.03; if (y > -0.14 || y < -0.55 || (Math.abs(x) < 0.3 && y > -0.37)) continue; c.strokeStyle = css(x < 0.08 ? [0.44, 0.07, 45] : [0.28, 0.05, 30]); c.lineWidth = 0.011; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, 0.027, R() * 6, R() * 6 + 3.6); c.stroke(); }
  };
  function pilot(c, w, h, eye) {
    c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.8, 0.1, 80])], [1, css([0.66, 0.13, 50])]]); c.fillRect(0, 0, w, h);
    fill(c, oval(w * 0.5, h * 0.44, w * 0.42), [0.88, 0.1, 88]); for (let i = 0; i < 3; i++) fill(c, curve([[-20, h * (0.72 + i * 0.09)], [w * 0.3, h * (0.68 + i * 0.1)], [w * 0.7, h * (0.74 + i * 0.09)], [w + 20, h * (0.69 + i * 0.1)], [w + 20, h + 9], [-20, h + 9]]), [0.62 - i * 0.08, 0.12, 45 - i * 8]);
    const x = w / 2, s = h * 0.66, y = h * 0.45;
    form(c, rect(x - s * 0.13, y + s * 0.3, s * 0.26, s * 0.4), SKIN.base, { shade: SKIN.shade, dx: -s * 0.13, dy: s * 0.05 });
    form(c, curve([[x - s * 0.13, y + s * 0.53], [x - s * 0.5, y + s * 0.66], [x - s * 0.66, y + s], [x + s * 0.66, y + s], [x + s * 0.5, y + s * 0.66], [x + s * 0.13, y + s * 0.53]]), [0.47, 0.085, 215], { shade: [0.31, 0.07, 235], dx: -s * 0.2, dy: -3 });
    for (const d of [-1, 1]) form(c, curve([[x + d * s * 0.1, y + s * 0.5], [x + d * s * 0.27, y + s * 0.53], [x + d * s * 0.25, y + s * 0.7], [x + d * s * 0.03, y + s * 0.8]], { t: 0.6 }), [0.93, 0.03, 85], { shade: [0.72, 0.04, 65], dx: -s * 0.09, dy: 0 });
    face(c, x, y, s, { eye, lid: 0.82, browIn: -0.15, browOut: 0.1, smile: 0.3, jaw: 0.96, skin: SKIN, iris: [0.42, 0.07, 60], hairCol: [0.19, 0.03, 30], hair: curls });
    return { top: y - s / 2, mid: y, chin: y + s / 2, x, s };
  }
  // The ball has radius 1 and its middle on the brow line. Cutting the sides at 0.745 leaves a circle of radius 2/3.
  const CUT = 0.745, THIRD = Math.sqrt(1 - CUT * CUT);
  function ball(c, cx, cy, R, yaw, pitch) {
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const at = ([x, y, z]) => { const X = x * cyaw + z * syaw, Z = -x * syaw + z * cyaw, Y = y * cp - Z * sp, D = y * sp + Z * cp, k = 7 / (7 - D); return [cx + X * R * k, cy - Y * R * k, D]; };
    const path3 = (pts, col, w, hidden = 0.18) => { for (let i = 1; i < pts.length; i++) { const a = at(pts[i - 1]), b = at(pts[i]); U.line(c, a[0], a[1], b[0], b[1], css(col, a[2] + b[2] > -0.02 ? 1 : hidden), w); } };
    const ring = (f, n = 72) => Array.from({ length: n + 1 }, (_, i) => f((i / n) * Math.PI * 2));
    const chin = [0, -2 * THIRD, 0.78], jawL = [-0.56, -1.5 * THIRD, 0.3], jawR = [0.56, -1.5 * THIRD, 0.3], sideL = [-CUT, -THIRD * 0.55, -0.1], sideR = [CUT, -THIRD * 0.55, -0.1];
    const hull = [sideL, jawL, [-0.2, -2 * THIRD, 0.7], [0.2, -2 * THIRD, 0.7], jawR, sideR].map(at);
    fill(c, curve(hull, { t: 0.5 }), [0.74, 0.06, 75]);
    const clay = new Path2D(); clay.arc(cx, cy, R, 0, 7); c.fillStyle = U.radial(c, cx - R * 0.4, cy - R * 0.45, R * 1.6, [[0, css([0.93, 0.04, 85])], [0.55, css([0.76, 0.06, 72])], [1, css([0.5, 0.07, 45])]]); c.fill(clay);
    for (const d of [-1, 1]) { const disc = ring((a) => [d * CUT, Math.sin(a) * THIRD, Math.cos(a) * THIRD]), f = at([d, 0, 0]); if (f[2] > 0) { const p = new Path2D(); disc.forEach((q, i) => { const [x, y] = at(q); if (i) p.lineTo(x, y); else p.moveTo(x, y); }); fill(c, p, d < 0 ? [0.86, 0.05, 82] : [0.58, 0.07, 50]); } path3(disc, [0.42, 0.1, 40], 1.8); path3([[d * CUT, THIRD, 0], [d * CUT, -THIRD, 0]], [0.42, 0.1, 40], 1.2); }
    path3(ring((a) => [Math.sin(a), 0, Math.cos(a)]), [0.45, 0.16, 30], 2.4);
    path3([...Array(25)].map((_, i) => { const a = Math.PI * 0.5 - (i / 24) * Math.PI * 0.72; return [0, Math.sin(a), Math.cos(a)]; }).concat([[0, -THIRD, 0.92], [0, -THIRD - 0.06, 0.86], [0, -2 * THIRD, 0.8]]), [0.45, 0.16, 30], 2.4);
    for (const d of [-1, 1]) path3([d < 0 ? sideL : sideR, d < 0 ? jawL : jawR, [d * 0.2, -2 * THIRD, 0.72], chin], [0.42, 0.1, 40], 2, 0.1);
    for (const [y, half] of [[THIRD, 0.5], [-THIRD, 0.42]]) path3([...Array(13)].map((_, i) => { const x = -half + (i / 12) * 2 * half; return [x, y, Math.sqrt(Math.max(0.2, 1 - x * x - (y > 0 ? y * y : 0.18)))]; }), [0.42, 0.1, 40], 1.6, 0);
    const eyeY = -(2 * THIRD - 1) / 2, e = (x) => [x, eyeY, Math.sqrt(1 - x * x - 0.06)];
    path3([...Array(17)].map((_, i) => e(-0.66 + (i / 16) * 1.32)), [0.45, 0.16, 265], 3, 0);
    return { at, eyeY };
  }
  define('head-construction', {
    hint: 'Slide the eyes up and down. The blue line marks the middle of the head. Then turn the ball and see the same line travel around it.',
    h: 360, params: [range('eye', 'Eyes from the top', 50, 36, 60, 1, '%'), range('turn', 'Turn the ball', 32, -80, 80, 1, '°'), toggle('guide', 'Show the lines', true)],
    note: (P) => (Math.abs(P.eye - 50) < 2.5 ? 'The eyes sit halfway between the top of the skull and the chin. Everything else is hair and forehead.' : P.eye < 50 ? 'Too high: the forehead shrinks and the back of the skull seems cut off. It is the usual mistake.' : 'Too low: a large forehead makes the face younger. Artists do this on purpose for children.'),
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.24, 0.045, 235]); c.fillRect(0, 0, W, h);
      const w = 204, H = h - 66;
      [0.4, P.eye / 100].forEach((eye, i) => {
        c.save(); c.translate(12 + i * (w + 10), 14); c.save(); c.beginPath(); c.roundRect(0, 0, w, H, 10); c.clip(); const f = pilot(c, w, H, eye);
        if (P.guide) { for (const y of [f.top, f.chin]) U.line(c, 10, y, w - 10, y, 'rgba(255,255,255,.85)', 1.5); U.line(c, 10, f.mid, w - 10, f.mid, css([0.5, 0.2, 262]), 2.5, [7, 5]); }
        grain(c, w, H, 0.06); c.restore(); c.strokeStyle = css([0.78, 0.1, 80]); c.lineWidth = 3; c.beginPath(); c.roundRect(0, 0, w, H, 10); c.stroke();
        U.text(c, i ? 'yours' : 'from memory', w / 2, H + 21, { align: 'center', size: 14, w: 700 }); U.text(c, `eyes at ${Math.round(eye * 100)}%${Demo.U.phone ? '' : ' of the head'}`, w / 2, H + 39, { align: 'center', size: 13, color: '#c6d2da' }); c.restore();
      });
      const cx = 526, cy = 112, R = 66; glow(c, cx, cy + 30, 170, [0.6, 0.09, 220], 0.5);
      const b = ball(c, cx, cy, R, (P.turn * Math.PI) / 180, 0.06), k = R * THIRD;
      if (P.guide) for (const [y, n] of [[cy - k, 'hair'], [cy, 'brow'], [cy + k, 'nose'], [cy + 2 * k, 'chin']]) { U.line(c, cx - R - 14, y, cx - R - 5, y, '#e9dcc6', 2); U.text(c, n, cx + R + 8, y + 4, { size: 12, color: '#e9dcc6' }); }
      void b; void clamp;
      U.text(c, 'the ball of Loomis', cx, H + 35, { align: 'center', size: 14, w: 700 }); U.text(c, Demo.U.phone ? 'three equal steps' : 'three equal steps down', cx, H + 53, { align: 'center', size: 13, color: '#c6d2da' });
    },
  });
})();
