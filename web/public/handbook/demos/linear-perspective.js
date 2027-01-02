// Linear perspective. A harbor street through one level camera. A cart that was drawn with another eye height is pasted into it
// on the left. Every line comes from the same division by distance.
// needs: easel
(() => {
  const { K, define, range, toggle, pair, grain, lerp } = window.Easel, { css, grad, mix } = K;
  const WALL = [[0.95, 0.018, 90], [0.88, 0.075, 80], [0.93, 0.03, 60], [0.80, 0.09, 45], [0.95, 0.02, 100]], DOOR = [[0.48, 0.13, 250], [0.50, 0.11, 200], [0.45, 0.14, 262], [0.55, 0.14, 35], [0.42, 0.1, 160]];
  const SEA = [0.84, 0.05, 215]; // the color that distance adds
  define('linear-perspective', {
    hint: 'Follow the red lines of the fruit cart. On the left they meet above the heads, at an eye level that only the cart has. Raise your eye: the heads of the people stay on the horizon only while you are as tall as they are.',
    h: 420, params: [range('e', 'Height of your eye', 1.7, 0.5, 6, 0.1, ' m'), range('o', 'The cart was drawn from', 4, 0.5, 7, 0.1, ' m up'), toggle('l', 'Show the lines', true)],
    draw(c, P, H) {
      const off = Math.abs(P.o - P.e);
      pair(c, H, [
        { label: 'The cart has its own horizon', good: off < 0.35, verdict: off < 0.35 ? 'The same height by chance, so it fits' : `Cart seen from ${P.o.toFixed(1)} m, street from ${P.e.toFixed(1)} m`, caption: off < 0.35 ? 'Two drawings fit when they share one eye height.' : 'You look down into the cart and straight at the people. It slides off the street.' },
        { label: 'One horizon for everything', good: true, verdict: `Everything seen from ${P.e.toFixed(1)} m`, caption: Math.abs(P.e - 1.7) < 0.15 ? 'You are as tall as the people, so all their heads are on the line.' : P.e > 1.7 ? 'You look down, so the heads sink below the line, all in the same proportion.' : 'You are small, so the heads rise above the line.' },
      ], (g, w, top, base, i) => {
        const h = base - top, f = 250, cx = 150, hy = 150, pr = (X, Y, Z, e = P.e) => [cx + (f * X) / Z, hy + (f * (e - Y)) / Z], air = (col, z) => mix(col, SEA, K.clamp((z - 5) / 42) * 0.75);
        const face = (pts, col, z, e) => K.poly(g, pts.map((p) => pr(...p, e)), css(air(col, z)), css(air(col, z)), 0.6);
        g.save(); g.translate(0, top);
        g.fillStyle = grad(g, 0, 0, 0, hy, [[0, css([0.66, 0.115, 240])], [1, css([0.90, 0.045, 210])]]); g.fillRect(0, 0, w, hy); g.fillStyle = css([0.55, 0.10, 232]); g.fillRect(0, hy, w, h); // the sea reaches the horizon
        K.poly(g, [[cx - 13, hy - 1], [cx - 12, hy - 21], [cx + 6, hy - 4], [cx + 6, hy - 1]], css([0.985, 0.01, 90])); K.poly(g, [[cx - 20, hy - 1], [cx + 9, hy - 1], [cx + 4, hy + 4], [cx - 15, hy + 4]], css([0.5, 0.14, 30]));
        face([[-3, 0, 1.4], [3, 0, 1.4], [3, 0, 34], [-3, 0, 34]], [0.83, 0.045, 75], 9);
        for (let z = 30; z > 1.6; z -= z > 12 ? 3 : 1.5) { const a = pr(-3, 0, z), b = pr(3, 0, z); K.line(g, ...a, ...b, css(air([0.72, 0.05, 65], z)), Math.min(1.6, 12 / z)); } for (let x = -2; x <= 2; x++) K.line(g, ...pr(x, 0, 34), ...pr(x, 0, 1.6), css([0.74, 0.05, 65]), 1);
        const ends = [34, 28.5, 24, 19, 15, 11, 7.4, 3.7, 1.2], tall = [[5.2, 6.4, 4.6, 7.0, 5.4, 6.8, 4.8, 6.2], [4.8, 7.2, 5.6, 6.2, 4.6, 7.4, 5.4, 4.4]];
        ends.slice(0, -1).forEach((z1, k) => {
          const z0 = ends[k + 1], zm = (z0 + z1) / 2;
          for (const s of [-1, 1]) {
            const j = (k * 2 + (s > 0 ? 1 : 0)) % 5, T = tall[s > 0 ? 1 : 0][k], X = s * 3, out = s * 6, lit = s < 0, tone = WALL[j], side = lit ? tone : [tone[0] * 0.76, tone[1] + 0.025, 262];
            face([[X, 0, z0], [out, 0, z0], [out, T, z0], [X, T, z0]], [tone[0] * 0.84, tone[1] + 0.015, 262], z0); face([[X, 0, z0], [X, 0, z1], [X, T, z1], [X, T, z0]], side, zm); face([[X, T, z0], [X, T, z1], [out, T, z1], [out, T, z0]], [0.72, 0.11, 45], zm);
            face([[X, T, z0], [X, T, z1], [X, T - 0.25, z1], [X, T - 0.25, z0]], lit ? [0.66, 0.13, 42] : [0.48, 0.10, 38], zm);
            const door = DOOR[j], dk = lit ? door : [door[0] * 0.75, door[1], door[2]], u = (t) => lerp(z0, z1, t); face([[X, 0, u(0.42)], [X, 0, u(0.66)], [X, 2.1, u(0.66)], [X, 2.1, u(0.42)]], dk, zm); for (const y of T > 5.8 ? [2.9, 4.6] : [2.9]) for (const t of [0.16, 0.66]) { face([[X, y, u(t)], [X, y, u(t + 0.2)], [X, y + 1.1, u(t + 0.2)], [X, y + 1.1, u(t)]], [0.36, 0.05, 255], zm); face([[X, y, u(t - 0.09)], [X, y, u(t)], [X, y + 1.1, u(t)], [X, y + 1.1, u(t - 0.09)]], dk, zm); }
            if (k % 3 === (s > 0 ? 1 : 2)) { const A = s * 2.0; face([[X, 2.75, u(0.2)], [X, 2.75, u(0.85)], [A, 2.3, u(0.85)], [A, 2.3, u(0.2)]], lit ? [0.66, 0.19, 30] : [0.56, 0.15, 30], zm); face([[A, 2.3, u(0.2)], [A, 2.3, u(0.85)], [A, 2.1, u(0.85)], [A, 2.1, u(0.2)]], [0.97, 0.02, 90], zm); }
          }
        });
        const person = (x, z, a, b) => { const p = pr(x, 0, z), s = f / z, q = (X, Y) => [p[0] + X * s, p[1] - Y * s], A = (col) => css(air(col, z)); g.fillStyle = css([0.4, 0.05, 260], 0.28); g.beginPath(); g.ellipse(p[0] + 0.35 * s, p[1], 0.5 * s, 0.09 * s, 0, 0, 7); g.fill(); K.poly(g, [q(-0.15, 0), q(-0.02, 0), q(0, 0.75), q(0.03, 0), q(0.16, 0), q(0.17, 0.9), q(-0.17, 0.9)], A(b)); K.spline(g, [q(-0.18, 0.8), q(-0.25, 1.38), q(-0.1, 1.46), q(0.1, 1.46), q(0.25, 1.38), q(0.18, 0.8)], { fill: A(a), tension: 0.3 }); K.circle(g, ...q(0, 1.585), 0.115 * s, A([0.66, 0.08, 50])); K.poly(g, [q(-0.24, 1.63), q(0.24, 1.63), q(0.12, 1.66), q(0.1, 1.74), q(-0.1, 1.74), q(-0.12, 1.66)], A([0.90, 0.07, 88])); };
        person(-0.9, 22, [0.5, 0.15, 30], [0.35, 0.04, 260]); person(0.7, 15, [0.55, 0.12, 250], [0.9, 0.02, 90]); person(-1.5, 10, [0.93, 0.02, 90], [0.4, 0.08, 250]);
        // the cart: in the left picture it keeps its place on the street but not its eye height
        const z0 = 5.2, z1 = 7.0, x0 = 0.55, x1 = 2.05, e = i ? P.e : P.o, lift = i ? 0 : pr(0, 0, z0)[1] - pr(0, 0, z0, e)[1], q = (X, Y, Z) => { const p = pr(X, Y, Z, e); return [p[0], p[1] + lift]; }, quad = (pts, col) => K.poly(g, pts.map((p) => q(...p)), css(col), css(col), 0.6);
        g.fillStyle = css([0.4, 0.05, 260], 0.3); { const p = [[x0, 0, z0], [x1 + 0.5, 0, z0], [x1 + 0.5, 0, z1], [x0, 0, z1]].map((a) => q(...a)); K.poly(g, p, css([0.4, 0.05, 260], 0.3)); }
        const wheel = (X, Z) => { const ring = (R) => Array.from({ length: 28 }, (_, k) => q(X, 0.42 + Math.sin(k / 28 * 6.2832) * R, Z + Math.cos(k / 28 * 6.2832) * R)); K.poly(g, ring(0.42), css([0.35, 0.07, 45])); K.poly(g, ring(0.32), css([0.60, 0.10, 60])); K.poly(g, ring(0.08), css([0.35, 0.07, 45])); };
        quad([[x0, 0.55, z0], [x1, 0.55, z0], [x1, 1.1, z0], [x0, 1.1, z0]], [0.58, 0.13, 160]); quad([[x0, 0.55, z0], [x0, 0.55, z1], [x0, 1.1, z1], [x0, 1.1, z0]], [0.72, 0.13, 155]); wheel(x0 - 0.03, 5.65); wheel(x0 - 0.03, 6.55);
        if (e > 1.1) quad([[x0, 1.1, z0], [x1, 1.1, z0], [x1, 1.1, z1], [x0, 1.1, z1]], [0.45, 0.07, 60]); const s = f / 5.6; for (let b = 2; b >= 0; b--) for (let a = 0; a < 5; a++) { const p = q(x0 + 0.17 + a * 0.29, 1.15, z0 + 0.25 + b * 0.6); K.circle(g, p[0], p[1], 0.16 * s * (5.6 / (z0 + 0.25 + b * 0.6)), css([[0.72, 0.19, 50], [0.63, 0.21, 28], [0.85, 0.16, 95]][(a + b) % 3])); }
        for (const [X, Z] of [[x0, z1], [x1, z1], [x0, z0], [x1, z0]]) K.line(g, ...q(X, 1.1, Z), ...q(X, 2.25, Z), css([0.5, 0.08, 55]), 3); if (e > 2.25) quad([[x0 - 0.15, 2.3, z0 - 0.1], [x1 + 0.15, 2.3, z0 - 0.1], [x1 + 0.15, 2.3, z1], [x0 - 0.15, 2.3, z1]], [0.96, 0.03, 90]); quad([[x0 - 0.15, 2.3, z0 - 0.1], [x1 + 0.15, 2.3, z0 - 0.1], [x1 + 0.15, 2.08, z0 - 0.1], [x0 - 0.15, 2.08, z0 - 0.1]], [0.66, 0.2, 32]); quad([[x0 - 0.15, 2.3, z0 - 0.1], [x0 - 0.15, 2.3, z1], [x0 - 0.15, 2.08, z1], [x0 - 0.15, 2.08, z0 - 0.1]], [0.74, 0.17, 38]);
        if (P.l) {
          const own = hy + lift; K.line(g, 0, hy, w, hy, '#ffffff', 2); if (!i && off >= 0.35) K.line(g, 0, own, w, own, '#ff2f2f', 2, [6, 5]);
          for (const p of [[x0 - 0.15, 2.3, z0 - 0.1], [x0, 1.1, z0], [x0, 0.55, z0], [x1 + 0.15, 2.3, z0 - 0.1]]) K.line(g, ...q(...p), cx, own, '#ff2f2f', 1.7); K.circle(g, cx, own, 5, '#ff2f2f', '#fff', 1.5);
          K.tag(g, i ? 'horizon = your eye' : 'horizon of the street', 6, hy + 13, { size: 11 }); if (!i && off >= 0.35 && own > 14) K.tag(g, 'horizon of the cart', w - 6, own + (own < hy ? -13 : 13), { size: 11, align: 'right', max: w, bg: '#c81f1f' });
        }
        grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
