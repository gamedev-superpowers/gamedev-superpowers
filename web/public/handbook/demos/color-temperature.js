// needs: artkit
// A ranger in front of a wall of the same lightness. Only the temperature of the wall moves.
(() => {
  const { U, define, range, toggle } = ArtKit, { css, lerp, poly, spline, circle } = U;
  const H = 366, PW = 318, L0 = 0.66; // wall and ranger share this lightness
  const WARM = 62, COOL = 242;
  const wallOf = (t) => { const k = lerp(-1, 1, t); return [L0, 0.062 * Math.abs(k), k > 0 ? WARM : COOL]; };

  function wall(c, w, q) {
    const C = (d, k = 1) => css([q[0] + d, q[1] * k, q[2]]);
    c.fillStyle = C(0); c.fillRect(0, 0, w, 330);
    for (let r = 0; r < 9; r++) for (let i = -1; i < 6; i++) { const x = i * 66 + (r % 2) * 33 + U.hash(i, r) * 6, y = r * 38, d = (U.hash(i, r, 3) - 0.5) * 0.035; c.fillStyle = C(d); c.beginPath(); c.roundRect(x + 1.5, y + 1.5, 62, 35, 4); c.fill(); }
    c.strokeStyle = C(-0.05); c.lineWidth = 1; for (let i = 0; i < 7; i++) { const x = U.hash(i, 8) * w, y = U.hash(i, 9) * 320; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9, y + 7); c.lineTo(x + 6, y + 16); c.stroke(); }
  }
  // Every large shape of the ranger sits close to L0. Only eyes, hair and folds are darker.
  function ranger(c, x) {
    const K = (d, C = 0.075, h = 58) => css([L0 + d, C, h]), cloth = [0.075, 52], skin = [0.085, 60];
    c.save(); c.translate(x, 0);
    spline(c, [[-122, 350], [-112, 268], [-74, 232], [0, 216], [74, 232], [112, 268], [122, 350]], { fill: K(0, ...cloth), close: false, tension: 0.8 });
    poly(c, [[20, 226], [74, 234], [112, 268], [122, 350], [50, 350]], K(-0.06, ...cloth)); // shoulder in shade
    poly(c, [[-50, 246], [-44, 350], [-34, 350], [-38, 244]], K(-0.09, ...cloth)); poly(c, [[62, 250], [72, 350], [80, 350], [74, 252]], K(-0.11, ...cloth));
    // hood
    spline(c, [[-70, 236], [-84, 168], [-70, 92], [-24, 46], [14, 40], [58, 74], [82, 140], [76, 212], [62, 240], [0, 256]], { fill: K(0.01, ...cloth), tension: 0.8 });
    spline(c, [[14, 40], [58, 74], [82, 140], [76, 212], [62, 240], [44, 236], [60, 168], [46, 96]], { fill: K(-0.07, ...cloth), tension: 0.8 });
    spline(c, [[-48, 212], [-56, 158], [-42, 104], [0, 82], [42, 104], [54, 158], [46, 212], [0, 236]], { fill: K(-0.34, 0.045, 45), tension: 0.8 });
    // face
    spline(c, [[-39, 150], [-34, 116], [0, 104], [34, 116], [39, 150], [33, 188], [14, 212], [0, 217], [-14, 212], [-33, 188]], { fill: K(0.02, ...skin), tension: 0.9 });
    spline(c, [[8, 105], [34, 116], [39, 150], [33, 188], [14, 212], [2, 217], [14, 190], [20, 150]], { fill: K(-0.06, 0.09, 52), tension: 0.8 });
    spline(c, [[-38, 142], [-36, 108], [0, 94], [36, 108], [38, 142], [24, 124], [6, 118], [-10, 128], [-22, 126]], { fill: K(-0.36, 0.05, 45), tension: 0.7 }); // hair
    for (const s of [-1, 1]) { c.fillStyle = '#f3ece2'; c.beginPath(); c.ellipse(s * 17, 158, 8, 5, 0, 0, 7); c.fill(); circle(c, s * 17 + 1, 158, 4, '#33241f'); U.line(c, s * 8, 146 + (s < 0 ? 2 : 1), s * 27, 144, K(-0.36, 0.05, 45), 3.2); U.line(c, s * 9, 153.5, s * 25, 153, K(-0.34, 0.05, 45), 2); }
    c.strokeStyle = K(-0.14, 0.09, 48); c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(3, 160); c.quadraticCurveTo(8, 176, 1, 179); c.stroke(); c.beginPath(); c.moveTo(-9, 194); c.quadraticCurveTo(1, 198, 11, 193); c.stroke();
    // scarf and clasp
    spline(c, [[-66, 226], [-30, 218], [0, 226], [34, 218], [66, 226], [58, 252], [0, 266], [-58, 252]], { fill: K(0.03, 0.1, 42), tension: 0.8 }); spline(c, [[10, 228], [34, 218], [66, 226], [58, 252], [0, 266]], { fill: K(-0.05, 0.1, 38), tension: 0.8 });
    poly(c, [[-22, 258], [2, 264], [-8, 322], [-20, 312], [-34, 318]], K(0.0, 0.1, 42)); circle(c, -8, 258, 9, K(0.2, 0.06, 88)); circle(c, -8, 258, 5, K(-0.02, 0.07, 70));
    c.restore();
  }

  define('color-temperature', {
    hint: 'The ranger never changes, and the wall always has the same lightness. Move the wall from warm to cool and watch the cloak come free of the stones. Then look in gray: there the separation is gone.',
    h: H, params: [range('t', 'Wall: cool to warm', 0.06), toggle('g', 'Look in gray')],
    note: (P) => P.g ? 'Cloak and wall have the same lightness, so in gray they melt together in both pictures. Temperature was doing all the work.' : P.t < 0.35 ? 'A cool wall behind warm cloth and skin. No outline and no change of lightness.' : P.t > 0.65 ? 'Warm on warm at the same lightness: the cloak sinks into the wall again.' : 'A plain gray wall already looks cool beside the cloak. A small step is enough.',
    draw(c, S, P, W) {
      c.fillStyle = '#1c1b1f'; c.fillRect(0, 0, W, H);
      [0.9, P.t].forEach((t, i) => { const x = i * 322; c.save(); c.translate(x, 0); c.beginPath(); c.rect(0, 0, PW, 330); c.clip(); wall(c, PW, wallOf(t)); ranger(c, PW / 2); c.restore(); if (P.g) U.filter(c, x, 0, PW, 330, U.grey);
        U.text(c, i ? (t < 0.42 ? 'warm on cool' : t > 0.58 ? 'warm on warm' : 'warm on gray') : 'warm on warm', x + PW / 2, 354, { align: 'center', size: 14.5, w: 600 }); });
    },
  });
})();
