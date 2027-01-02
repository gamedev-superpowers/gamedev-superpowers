// Gesture. A dragoon thrusts a spear at something above. The same body in the same colors: on the left every part stands straight,
// on the right one long curve runs from the back heel to the point of the spear.
// needs: easel
(() => {
  const { K, define, range, toggle, pair, grain, band, mixin } = window.Easel, { css, grad } = K;
  // Joints in heights of the figure, y up. Left and right are the viewer's.
  const STIFF = { head: [0.005, 0.925], neck: [0, 0.825], chest: [0, 0.70], waist: [0, 0.57], hip: [0, 0.49], ls: [-0.115, 0.775], le: [-0.145, 0.62], lh: [-0.145, 0.465], rs: [0.115, 0.775], re: [0.165, 0.625], rh: [0.20, 0.50], lk: [-0.075, 0.265], lf: [-0.08, 0.03], rk: [0.075, 0.265], rf: [0.085, 0.03], tail: [0.20, 0.02], tip: [0.20, 1.13], c1: [-0.10, 0.60], c2: [-0.13, 0.36], c3: [-0.14, 0.13], p1: [-0.05, 1.03], p2: [-0.12, 0.99] };
  const THRUST = { head: [0.135, 0.805], neck: [0.085, 0.715], chest: [0.02, 0.605], waist: [-0.055, 0.49], hip: [-0.125, 0.405], ls: [-0.065, 0.69], le: [-0.235, 0.655], lh: [-0.335, 0.52], rs: [0.145, 0.665], re: [0.265, 0.765], rh: [0.335, 0.925], lk: [-0.335, 0.235], lf: [-0.60, 0.035], rk: [0.135, 0.325], rf: [0.115, 0.03], tail: [0.055, 0.50], tip: [0.60, 1.335], c1: [-0.26, 0.63], c2: [-0.50, 0.56], c3: [-0.72, 0.66], p1: [0.05, 0.915], p2: [-0.085, 0.94] };
  function dragoon(g, x, y, s, J, { curve, one }) {
    const T = (k) => [x + J[k][0] * s, y - J[k][1] * s], w = (k, r) => [...T(k), r * s], tone = (L, C, h) => one || css([L, C, h]);
    const armor = tone(0.90, 0.025, 85), steel = tone(0.70, 0.035, 250), dark = tone(0.33, 0.05, 265), red = tone(0.56, 0.20, 27), deep = tone(0.40, 0.155, 24), gold = tone(0.80, 0.14, 82), skin = tone(0.74, 0.08, 55);
    const limb = (a, b, d, r, light, shade) => { band(g, [w(a, r[0]), [(T(a)[0] + T(b)[0]) / 2, (T(a)[1] + T(b)[1]) / 2, r[1] * s], w(b, r[2])], light); band(g, [w(b, r[2] * 1.02), [(T(b)[0] * 0.62 + T(d)[0] * 0.38), (T(b)[1] * 0.62 + T(d)[1] * 0.38), r[3] * s], w(d, r[4])], shade); K.circle(g, ...T(b), r[2] * s * 1.08, shade); };
    const foot = (k, f) => { const [X, Y] = T(k); K.spline(g, [[X - 0.03 * s * f, Y - 0.03 * s], [X + 0.03 * s * f, Y - 0.025 * s], [X + 0.095 * s * f, Y + 0.018 * s], [X + 0.09 * s * f, Y + 0.03 * s], [X - 0.04 * s * f, Y + 0.03 * s]], { fill: steel, tension: 0.35 }); };
    // cape
    const ls = T('ls'), rs = T('rs'), c1 = T('c1'), c2 = T('c2'), c3 = T('c3'), n = T('neck'); const dx = (c3[0] - c1[0]), dy = (c3[1] - c1[1]), l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, W = (p, k) => [p[0] + nx * k * s, p[1] + ny * k * s];
    K.spline(g, [rs, n, ls, W(c1, 0.10), W(c2, 0.14), W(c3, 0.15), W(c3, 0.03), W(c3, -0.06), W(c3, -0.15), W(c2, -0.14), W(c1, -0.10)], { fill: deep, tension: 0.42 }); K.spline(g, [n, ls, W(c1, 0.10), W(c2, 0.14), W(c3, 0.15), W(c3, 0.03), W(c2, 0.02), W(c1, 0.0)], { fill: red, tension: 0.42 });
    // the arm and the leg behind
    limb('ls', 'le', 'lh', [0.048, 0.050, 0.036, 0.040, 0.024], dark, steel); K.circle(g, ...T('lh'), 0.034 * s, skin);
    limb('hip', 'lk', 'lf', [0.072, 0.074, 0.048, 0.054, 0.028], dark, steel); foot('lf', 1);
    limb('hip', 'rk', 'rf', [0.074, 0.076, 0.050, 0.056, 0.029], dark, armor); foot('rf', 1); K.circle(g, ...T('rk'), 0.045 * s, gold);
    // trunk: one band, so that the curve goes through it
    band(g, [w('hip', 0.090), w('waist', 0.072), w('chest', 0.112), [n[0], n[1] + 0.02 * s, 0.075 * s]], armor); band(g, [[...T('waist').map((v, i) => v + (i ? 0 : 0.03 * s)), 0.03 * s], [T('chest')[0] + 0.055 * s, T('chest')[1], 0.045 * s], [n[0] + 0.045 * s, n[1] + 0.05 * s, 0.02 * s]], steel);
    band(g, [[T('hip')[0] - 0.02 * s, T('hip')[1] - 0.035 * s, 0.084 * s], [T('hip')[0] + 0.005 * s, T('hip')[1] + 0.055 * s, 0.115 * s]], red, 0.2); K.circle(g, ...T('waist').map((v, i) => (v + T('hip')[i]) / 2), 0.026 * s, gold);
    // head, helmet and plume
    const H = T('head'), a = Math.atan2(H[1] - n[1], H[0] - n[0]) + Math.PI / 2; band(g, [w('neck', 0.032), [...H, 0.032 * s]], skin);
    K.spline(g, [[H[0] - 0.02 * s, H[1] - 0.05 * s], [(H[0] + T('p1')[0]) / 2, T('p1')[1] - 0.035 * s], T('p1'), T('p2'), [T('p2')[0] - 0.03 * s, T('p2')[1] + 0.05 * s], [T('p1')[0], T('p1')[1] + 0.05 * s]], { fill: red });
    g.save(); g.translate(...H); g.rotate(a); g.scale(s, s); K.spline(g, [[-0.062, 0.03], [-0.068, -0.03], [-0.03, -0.075], [0.03, -0.072], [0.066, -0.025], [0.062, 0.035], [0.03, 0.068], [-0.03, 0.066]], { fill: armor }); K.poly(g, [[0.0, -0.012], [0.085, -0.012], [0.07, 0.012], [0.0, 0.012]], dark); K.poly(g, [[0.045, 0.012], [0.095, 0.04], [0.03, 0.07]], steel); g.restore();
    // spear and the arm in front
    const t0 = T('tail'), t1 = T('tip'), q = Math.atan2(t1[1] - t0[1], t1[0] - t0[0]), u = (k, v) => [t1[0] - Math.cos(q) * k * s - Math.sin(q) * v * s, t1[1] - Math.sin(q) * k * s + Math.cos(q) * v * s]; K.line(g, ...t0, ...u(0.12, 0), tone(0.45, 0.08, 50), 0.022 * s); K.poly(g, [t1, u(0.11, 0.038), u(0.16, 0), u(0.11, -0.038)], tone(0.96, 0.01, 200)); K.line(g, ...u(0.17, 0.045), ...u(0.17, -0.045), gold, 0.02 * s);
    limb('rs', 're', 'rh', [0.050, 0.052, 0.038, 0.042, 0.026], dark, armor); K.circle(g, ...T('rh'), 0.036 * s, skin); K.circle(g, ...T('rs'), 0.062 * s, gold); K.circle(g, rs[0], rs[1] - 0.008 * s, 0.050 * s, armor);
    if (curve) { const P = J.push < 0.12 ? [[x, y], T('hip'), T('neck'), [x, y - 1.05 * s]] : [T('lf'), T('hip'), T('neck'), T('rh'), T('tip')]; K.spline(g, P, { close: false, stroke: 'rgba(16,34,42,.75)', lw: 5 }); K.spline(g, P, { close: false, stroke: '#00e0d0', lw: 2.6 }); }
  }
  define('gesture', {
    hint: 'Push the pose until one curve runs from the back heel to the point of the spear. Stop where it feels alive, and go past it once to see it break. Then look at the silhouettes alone.',
    h: 430, params: [range('t', 'Push the pose', 1, 0, 1.35), toggle('l', 'Show the line of action', true), toggle('s', 'Silhouettes only')],
    draw(c, P, H) {
      pair(c, H, [
        { label: 'Correct and stiff', good: false, verdict: 'A straight line: she waits', caption: 'Nothing is wrong with the body. It just does nothing.' },
        { label: 'Pushed', good: P.t > 0.45 && P.t < 1.22, verdict: P.t < 0.2 ? 'Still a straight line' : P.t < 0.45 ? 'A weak bend' : P.t < 1.22 ? 'One curve, from the heel to the point' : 'Past the limit: the body breaks', caption: P.t > 1.22 ? 'The curve still flows, but the joints no longer fit a body.' : 'The cape and the spear continue the curve, and the free arm answers it.' },
      ], (g, w, top, base, i) => {
        const h = base - top, k = i ? P.t : 0, one = P.s ? '#1c2030' : null; g.save(); g.translate(0, top);
        g.fillStyle = P.s ? css([0.93, 0.03, 190]) : grad(g, 0, 0, 0, h, [[0, css([0.70, 0.085, 190])], [1, css([0.92, 0.06, 130])]]); g.fillRect(0, 0, w, h);
        if (!P.s) { K.circle(g, 210, 130, 92, css([0.95, 0.06, 110])); for (const [Y, L] of [[266, 0.78], [292, 0.68]]) { g.fillStyle = css([L, 0.075, 175]); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, Y - K.fbm(x / 60, Y, 3) * 44); g.lineTo(w, h); g.fill(); } }
        K.poly(g, [[0, 342], [w, 336], [w, h], [0, h]], P.s ? one : css([0.34, 0.06, 200]));
        if (!P.s) { g.fillStyle = 'rgba(10,30,40,.35)'; g.beginPath(); g.ellipse(i ? 150 : 158, 347, 110 * (0.5 + 0.5 * Math.min(1, k)), 6, 0, 0, 7); g.fill(); }
        dragoon(g, i ? K.lerp(158, 168, Math.min(1, k)) : 158, 346, 236, { ...Object.fromEntries(Object.keys(STIFF).map((j) => [j, mixin(STIFF[j], THRUST[j], k)])), push: k }, { curve: P.l, one }); if (!P.s) grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
