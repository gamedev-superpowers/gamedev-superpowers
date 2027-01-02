// needs: artkit
// Two places painted with the same five color codes. The scene decides what the color means.
(() => {
  const { U, define, range } = ArtKit, { css, clamp, circle, poly, grad, radial, line } = U;
  const H = 372, PW = 318, PH = 332;
  // dark shapes, walls and water, lit surfaces, the light, its core
  const five = (P) => [[P.v * 0.24 + 0.03, P.c * 0.35, P.h], [P.v * 0.54 + 0.05, P.c * 0.6, P.h], [P.v * 0.8 + 0.07, P.c * 0.85, P.h], [clamp(P.v + 0.14, 0, 0.9), P.c, P.h], [clamp(P.v + 0.36, 0, 0.97), P.c * 0.35, P.h + 25]];

  function person(c, x, y, s, col, o = {}) { // small silhouette: head, coat, legs
    c.fillStyle = col; circle(c, x + (o.lean || 0) * s, y - s * 0.89, s * 0.1, col); c.beginPath(); c.moveTo(x - s * 0.09 + (o.lean || 0) * s * 0.8, y - s * 0.78); c.quadraticCurveTo(x + (o.lean || 0) * s * 0.8, y - s * 0.84, x + s * 0.1 + (o.lean || 0) * s * 0.8, y - s * 0.78); c.lineTo(x + s * (o.coat || 0.17), y - s * 0.26); c.lineTo(x - s * (o.coat || 0.17), y - s * 0.26); c.closePath(); c.fill();
    line(c, x - s * 0.06, y - s * 0.3, x - s * (o.stride || 0.07), y, col, s * 0.09); line(c, x + s * 0.06, y - s * 0.3, x + s * (o.stride || 0.07), y, col, s * 0.09);
  }

  function festival(c, q) {
    const [D, M, L, G, K] = q, C = (x, a = 1) => css(x, a), mid = (a, b, t) => css(U.mix(a, b, t));
    c.fillStyle = grad(c, 0, 0, 0, 220, [[0, C(D)], [1, C(M)]]); c.fillRect(0, 0, PW, 226);
    for (const [x, w, h] of [[-10, 74, 78], [58, 60, 54], [206, 58, 62], [258, 80, 92]]) { c.fillStyle = mid(D, M, 0.45); c.fillRect(x + 8, 222 - h, w - 16, h); poly(c, [[x - 6, 224 - h], [x + 10, 208 - h], [x + w - 10, 208 - h], [x + w + 6, 224 - h]], mid(D, M, 0.2)); for (let i = 0; i < 3; i++) { c.fillStyle = C(G, 0.85); c.fillRect(x + 15 + i * ((w - 26) / 3), 236 - h, 7, 11); } }
    c.fillStyle = grad(c, 0, 222, 0, PH, [[0, C(M)], [1, C(D)]]); c.fillRect(0, 222, PW, PH - 222);
    const lamp = (x, y, r, wet) => { c.fillStyle = radial(c, x, y, r * 4, [[0, C(G, 0.5)], [1, C(G, 0)]]); c.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); if (!wet) line(c, x, y - r * 1.5, x, y - r * 0.9, C(D), 2); c.fillStyle = radial(c, x, y + r * 0.15, r * 1.05, [[0, C(K)], [0.55, C(G)], [1, C(L)]]); c.beginPath(); c.ellipse(x, y, r * 1.04, r * 0.9, 0, 0, 7); c.fill(); c.strokeStyle = C(M, 0.5); c.lineWidth = 1; for (const k of [0.35, 0.75]) { c.beginPath(); c.ellipse(x, y, r * k, r * 0.9, 0, 0, 7); c.stroke(); } c.fillStyle = C(D); c.fillRect(x - r * 0.4, y - r, r * 0.8, r * 0.18); c.fillRect(x - r * 0.4, y + r * 0.82, r * 0.8, r * 0.18); };
    for (const [y0, y1, sag] of [[44, 66, 40], [18, 20, 46]]) { c.strokeStyle = C(D); c.lineWidth = 1.6; c.beginPath(); c.moveTo(-5, y0); c.quadraticCurveTo(PW / 2, y0 + sag * 2, PW + 5, y1); c.stroke(); for (let i = 0; i < 7; i++) { const t = (i + 0.5 + (sag > 42 ? 0.3 : 0)) / 7.4, x = PW * t, y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (y0 + sag * 2) + t * t * y1; lamp(x, y + (sag > 42 ? 13 : 19), sag > 42 ? 9 : 13); } }
    // bridge with two people, close together, and its mirror image
    c.fillStyle = C(D); c.beginPath(); c.moveTo(0, 262); c.quadraticCurveTo(PW / 2, 196, PW, 262); c.lineTo(PW, 288); c.quadraticCurveTo(PW / 2, 216, 0, 288); c.fill(); c.strokeStyle = C(L); c.lineWidth = 2; c.beginPath(); c.moveTo(0, 262); c.quadraticCurveTo(PW / 2, 196, PW, 262); c.stroke();
    c.fillStyle = radial(c, 160, 176, 74, [[0, C(G, 0.75)], [1, C(G, 0)]]); c.fillRect(80, 100, 160, 120);
    person(c, 149, 230, 74, C(D), { lean: 0.05, coat: 0.15 }); person(c, 172, 230, 66, C(D), { lean: -0.06, coat: 0.24, stride: 0.04 });
    c.strokeStyle = C(D); c.lineWidth = 2.2; for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, y = (1 - t) ** 2 * 262 + 2 * t * (1 - t) * 196 + t * t * 262; c.beginPath(); c.moveTo(PW * t, y); c.lineTo(PW * t, y - 20); c.stroke(); } c.beginPath(); c.moveTo(0, 242); c.quadraticCurveTo(PW / 2, 176, PW, 242); c.stroke();
    for (const [x, y, r] of [[52, 306, 11], [118, 296, 8], [226, 300, 9], [280, 314, 12], [172, 318, 10]]) { c.fillStyle = C(G, 0.35); for (let i = 0; i < 4; i++) c.fillRect(x - r + i * 1.5, y + r + 2 + i * 3.4, r * 2 - i * 3, 1.8); lamp(x, y, r, true); }
  }

  function alarm(c, q, t) {
    const [D, M, L, G, K] = q, C = (x, a = 1) => css(x, a), mid = (a, b, u) => css(U.mix(a, b, u)), vx = 176, vy = 148;
    const at = (x, y, k) => [vx + (x - vx) * k, vy + (y - vy) * k], far = 0.26;
    const quad = (a, b, col) => poly(c, [a, b, at(...b, far), at(...a, far)], col);
    quad([0, 0], [PW, 0], mid(D, M, 0.25)); quad([0, PH], [PW, PH], mid(M, L, 0.55)); quad([0, 0], [0, PH], mid(M, L, 0.25)); quad([PW, 0], [PW, PH], mid(M, L, 0.1));
    const [ax, ay] = at(0, 0, far), [bx, by] = at(PW, PH, far); c.fillStyle = C(L); c.fillRect(ax, ay, bx - ax, by - ay); c.fillStyle = mid(L, G, 0.55); c.fillRect(ax + 14, ay + 18, bx - ax - 28, by - ay - 18); line(c, (ax + bx) / 2, ay + 18, (ax + bx) / 2, by, C(D), 2);
    for (const k of [0.4, 0.62, 0.95]) { const p = [at(0, 0, k), at(PW, 0, k), at(PW, PH, k), at(0, PH, k)]; poly(c, p, null, C(D), 7 * k); } // ribs of the corridor
    for (const y of [26, 48]) { const a = at(0, y, 1), b = at(0, y, far); line(c, ...a, ...b, C(D), 5); line(c, a[0], a[1] - 2, ...b, C(L), 1.4); }
    for (let i = 0; i < 7; i++) { const k = far + (1 - far) * (i / 7) ** 1.6; line(c, ...at(0, PH, k), ...at(PW, PH, k), C(M), 1.5); }
    // the lamp sweeps, and throws the shadow of something large on the left wall
    const a = Math.sin(t * 1.5) * 0.35 + 0.62, lx = 196, ly = 46; for (const s of [0, Math.PI]) { const g = a + s; poly(c, [[lx, ly], [lx + Math.cos(g - 0.17) * 340, ly + Math.sin(g - 0.17) * 340], [lx + Math.cos(g + 0.17) * 340, ly + Math.sin(g + 0.17) * 340]], C(G, 0.34)); }
    c.fillStyle = radial(c, lx, ly, 92, [[0, C(G, 0.9)], [0.3, C(G, 0.4)], [1, C(G, 0)]]); c.fillRect(lx - 92, ly - 92, 184, 184); c.fillStyle = C(D); c.fillRect(lx - 14, ly - 19, 28, 9); c.fillStyle = C(G); c.beginPath(); c.roundRect(lx - 10, ly - 11, 20, 20, 8); c.fill(); circle(c, lx, ly, 5, C(K));
    U.spline(c, [[0, 330], [2, 120], [20, 84], [34, 50], [44, 88], [60, 92], [70, 62], [80, 104], [92, 142], [112, 170], [94, 168], [104, 198], [84, 184], [78, 238], [70, 290], [36, 322]], { fill: C(D, 0.94), tension: 0.7 }); circle(c, 42, 116, 4.5, C(K)); circle(c, 64, 118, 4.5, C(K));
    c.fillStyle = C(D, 0.5); c.beginPath(); c.ellipse(222, 296, 36, 6, 0, 0, 7); c.fill(); person(c, 222, 296, 96, C(D), { lean: 0.09, coat: 0.14, stride: 0.17 }); line(c, 216, 222, 196, 244, C(D), 7); line(c, 232, 222, 250, 238, C(D), 7); line(c, 250, 238, 262, 224, C(D), 6);
  }

  define('color-and-emotion', {
    hint: 'Both pictures use the same five color codes. Name the feeling of each. Then turn the hue: red, green or blue, the two scenes keep their different meanings. Value and chroma change how strong both of them feel.',
    h: H, params: [range('h', 'Hue', 27, 0, 360, 1, '°'), range('v', 'Value', 0.55, 0.2, 0.85), range('c', 'Chroma', 0.2, 0, 0.24, 0.005)], init: () => ({ t: 0 }), update(S, dt) { S.t += dt; },
    note: (P) => P.c < 0.05 ? 'Almost no chroma: both scenes go quiet. They still tell different stories.' : P.v > 0.7 ? 'Light and airy: the danger on the right loses most of its force.' : P.v < 0.34 ? 'Darker: both scenes grow heavier.' : 'One set of colors, two meanings. Color sets how strong a scene feels, and the scene says what it is about.',
    draw(c, S, P, W) {
      const q = five(P); c.fillStyle = '#19181c'; c.fillRect(0, 0, W, H);
      [festival, alarm].forEach((f, i) => { c.save(); c.translate(i * 322, 0); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); f(c, q, S.t); c.restore(); });
      q.forEach((x, i) => { c.fillStyle = css(x); c.fillRect(W / 2 - 75 + i * 30, 341, 30, 22); });
      U.text(c, 'a festival', 14, 357, { size: 14.5, w: 600 }); U.text(c, 'an alarm', W - 14, 357, { size: 14.5, w: 600, align: 'right' });
    },
  });
})();
