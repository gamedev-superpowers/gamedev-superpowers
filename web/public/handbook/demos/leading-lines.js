// Leading lines. The first view of a reactor hall, as its player sees it. The same pipes, rails, lamps and door on both sides.
// Only the place where the lines meet is different.
// needs: easel
(() => {
  const { K, define, range, toggle, squint, pair, grain, lerp } = window.Easel, { css, grad, radial, mix } = K;
  const STEEL = [0.30, 0.045, 200], HAZE = [0.62, 0.075, 180], PIPE = [0.66, 0.19, 42];
  define('leading-lines', {
    hint: 'The green door is the goal, and it has the same place and the same light in both pictures. Let the pipes and the rails run past it, then bring them back. Notice how far your eye travels before you find the door.',
    h: 430, params: [range('t', 'The lines meet at the door', 1), toggle('f', 'Show where the lines go'), range('q', 'Squint', 0)],
    draw(c, P, H) {
      pair(c, H, [
        { label: 'The lines run past the goal', good: false, verdict: 'They meet in the empty corner', caption: 'The door is lit, and still the eye slides along the pipes and out on the right.' },
        { label: 'The lines arrive at the goal', good: P.t > 0.7, verdict: P.t > 0.7 ? 'They meet at the door' : P.t < 0.3 ? 'They meet in the empty corner' : 'They meet on a blank wall', caption: P.t > 0.7 ? 'Pipes, rails and lamps all hand you over to the door.' : 'Somebody has to walk there to find out that there is nothing.' },
      ], (g, w, top, base, i) => {
        const h = base - top, t = i ? P.t : 0, door = [96, 176], V = [lerp(296, door[0], t), lerp(132, door[1] - 10, t)], to = (p, k) => [lerp(p[0], V[0], k), lerp(p[1], V[1], k)], wall = 0.80;
        g.save(); g.translate(0, top); g.fillStyle = css(STEEL); g.fillRect(0, 0, w, h);
        // the far wall is the same picture on both sides, the floor and the ceiling run to V
        const back = [[0, 96], [w, 96], [w, 212], [0, 212]]; g.fillStyle = grad(g, 0, 0, 0, 96, [[0, css([0.18, 0.035, 215])], [1, css([0.38, 0.055, 195])]]); g.fillRect(0, 0, w, 96); g.fillStyle = grad(g, 0, 212, 0, h, [[0, css([0.52, 0.07, 185])], [1, css([0.24, 0.04, 205])]]); g.fillRect(0, 212, w, h - 212); K.poly(g, back, css([0.50, 0.065, 185]));
        for (let x = -12; x < w; x += 42) { g.fillStyle = css([0.46, 0.06, 188]); g.fillRect(x, 96, 3, 116); } g.fillStyle = css([0.40, 0.055, 192]); g.fillRect(0, 205, w, 7);
        // floor plates: their seams are lines too
        for (let k = -7; k < 12; k++) K.line(g, ...to([k * 62 - 20, h + 30], 0), ...to([k * 62 - 20, h + 30], 0.985), css([0.22, 0.04, 205], 0.75), 1.5); g.fillStyle = css([0.50, 0.065, 185]); g.save(); g.beginPath(); g.rect(0, 96, w, 110); g.clip(); K.poly(g, back, css([0.50, 0.065, 185])); for (let x = -12; x < w; x += 42) { g.fillStyle = css([0.46, 0.06, 188]); g.fillRect(x, 96, 3, 116); } g.restore();
        // the door
        g.fillStyle = radial(g, door[0], door[1], 96, [[0, css([0.85, 0.17, 150], 0.6)], [0.4, css([0.75, 0.15, 155], 0.22)], [1, css([0.7, 0.12, 160], 0)]]); g.fillRect(0, 80, 220, 190); K.poly(g, [[74, 212], [74, 152], [84, 140], [110, 140], [120, 152], [120, 212]], css([0.20, 0.035, 205])); K.poly(g, [[81, 212], [81, 156], [88, 147], [106, 147], [113, 156], [113, 212]], css([0.88, 0.16, 150])); g.fillStyle = css([0.35, 0.07, 160]); g.fillRect(96, 147, 2, 65); for (const y of [166, 190]) g.fillRect(81, y, 32, 2); K.poly(g, [[81, 212], [113, 212], [128, 238], [70, 238]], css([0.85, 0.15, 150], 0.3));
        // ribs and lamps under the ceiling
        for (let k = 5; k >= 0; k--) { const d = 1 - 0.62 ** k, col = mix([0.20, 0.035, 210], HAZE, d * 0.55); for (const X of [-40, w + 60]) { const a = to([X, -40], d), b = to([X, h + 30], d); K.line(g, ...a, ...b, css(col), 17 * (1 - d)); } const a = to([60, -46], d * 0.98), b = to([270, -46], d * 0.98); K.poly(g, [a, b, [b[0], b[1] + 9 * (1 - d)], [a[0], a[1] + 9 * (1 - d)]], css([0.97, 0.06, 100])); }
        // pipes along the right wall and the left wall, painted as long wedges with a light side
        const pipe = (p, r, col) => { const end = 0.985 - t * 27 / Math.hypot(p[0] - V[0], p[1] - V[1]), e = to(p, 0.985), a = Math.atan2(e[1] - p[1], e[0] - p[0]), n = [-Math.sin(a), Math.cos(a)], q = (k, u) => { const m = to(p, k), R = r * (1 - k) + 0.6; return [m[0] + n[0] * u * R, m[1] + n[1] * u * R]; }; for (const [u0, u1, L] of [[-1, 1, 0], [-0.75, -0.1, 0.13], [0.45, 1, -0.16]]) K.poly(g, [q(0, u0), q(end, u0), q(end, u1), q(0, u1)], css([col[0] + L, col[1], col[2]])); for (let k = 0; k < 6; k++) { const d = 1 - 0.66 ** (k + 0.45); if (d < end) K.poly(g, [q(d, -1.35), q(d + 0.045 * (1 - d), -1.35), q(d + 0.045 * (1 - d), 1.35), q(d, 1.35)], css([0.40, 0.11, 35])); } };
        pipe([w + 90, 40], 24, PIPE); pipe([w + 90, 116], 15, [0.84, 0.15, 88]); pipe([w + 90, h - 96], 30, PIPE); pipe([-70, 60], 20, PIPE); pipe([-70, h - 120], 24, [0.84, 0.15, 88]);
        // rails of the walkway
        for (const X of [66, 262]) { K.poly(g, [[X - 8, h + 6], to([X - 1, h + 6], 0.97), to([X + 1, h + 6], 0.97), [X + 8, h + 6]], css([0.93, 0.05, 95])); }
        // the player, small in the door's picture and dark against the floor
        const x = 164, y = 318; g.fillStyle = 'rgba(0,10,15,.45)'; g.beginPath(); g.ellipse(x, y + 1, 26, 6, 0, 0, 7); g.fill(); const suit = css([0.30, 0.06, 255]), dim = css([0.22, 0.05, 260]), band = window.Easel.band; band(g, [[x - 6, y - 34, 7], [x - 8, y - 17, 5.4], [x - 8, y - 3, 4.2]], dim); band(g, [[x + 6, y - 34, 7], [x + 9, y - 18, 5.4], [x + 8, y - 6, 4.2]], suit); for (const [a, b] of [[x - 9, y - 2], [x + 9, y - 5]]) { g.fillStyle = css([0.16, 0.03, 260]); g.beginPath(); g.ellipse(a, b, 6, 3.6, 0, 0, 7); g.fill(); } band(g, [[x - 13, y - 57, 5], [x - 18, y - 44, 4.2], [x - 15, y - 31, 3.4]], dim); band(g, [[x + 13, y - 57, 5], [x + 18, y - 44, 4.2], [x + 17, y - 31, 3.4]], suit); K.spline(g, [[x - 13, y - 62], [x + 13, y - 62], [x + 14, y - 46], [x + 11, y - 31], [x - 11, y - 31], [x - 14, y - 46]], { fill: css([0.70, 0.18, 48]), tension: 0.3 }); for (const Y of [y - 52, y - 41]) { g.fillStyle = css([0.95, 0.07, 105]); g.fillRect(x - 12.5, Y, 25, 3); } K.circle(g, x, y - 70, 9, css([0.58, 0.07, 50])); K.spline(g, [[x - 13, y - 70], [x - 10, y - 81], [x, y - 86], [x + 10, y - 81], [x + 13, y - 70], [x, y - 67]], { fill: css([0.95, 0.03, 95]), tension: 0.45 }); g.fillStyle = css([0.80, 0.04, 90]); g.fillRect(x - 1.6, y - 85, 3.2, 16);
        grain(g, w, h, 0.03); if (P.q) squint(g, 0, 0, w, h, P.q * 8);
        if (P.f) { for (const p of [[w - 6, 62], [w - 6, h - 90], [6, 76], [10, h - 126], [214, h - 20]]) { const e = to(p, 0.86); K.line(g, ...p, ...e, '#14202a', 5); K.arrow(g, ...p, ...e, '#fff', 2.4); } K.circle(g, V[0], V[1], 13, null, '#14202a', 5); K.circle(g, V[0], V[1], 13, null, '#fff', 2.5); }
        g.restore();
      });
    },
  });
})();
