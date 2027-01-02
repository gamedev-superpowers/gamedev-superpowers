// needs: artkit
// One sky, two colors, two routes between them. The wheel shows where each route travels.
(() => {
  const { U, define, range, select } = ArtKit, { css, ok, lerp, mix, circle, poly, spline } = U;
  const H = 360, SKY = 262;
  const turn = (a, b) => ((b - a + 540) % 360) - 180;
  const ends = (P) => [[0.42, 0.16, P.a], [0.86, 0.13, P.b]];
  const byte = (v) => `rgb(${v.map(Math.round).join()})`;
  const ROUTES = {
    srgb: { name: 'sRGB, straight', at: (A, B) => { const p = U.rgb(...A), q = U.rgb(...B); return (t) => p.map((v, i) => lerp(v, q[i], t)); } },
    lab: { name: 'OKLab, straight', at: (A, B) => (t) => U.rgb(...mix(A, B, t)) },
    lch: { name: 'OKLCH, around the wheel', at: (A, B) => (t) => U.rgb(lerp(A[0], B[0], t), lerp(A[1], B[1], t), A[2] + turn(A[2], B[2]) * t) },
    hand: { name: 'a stop placed by hand', at: (A, B) => { const M = [0.66, 0.15, A[2] + turn(A[2], B[2]) * 0.5]; return (t) => U.rgb(...(t < 0.55 ? mix(A, M, t / 0.55) : mix(M, B, (t - 0.55) / 0.45))); } },
  };

  function sky(c, x, w, f) {
    c.save(); c.beginPath(); c.rect(x, 0, w, H); c.clip();
    for (let y = 0; y < SKY; y += 1) { c.fillStyle = byte(f(y / (SKY - 1))); c.fillRect(x, y, w, 1.5); }
    // The clouds take their colors from the same gradient, as real ones take theirs from the sky.
    const at = (t, d) => { const o = U.toOk(...f(t)); return css([U.clamp(o.L + d, 0, 0.98), o.C, o.h]); };
    const bank = (y, amp, seed, t, d) => { c.beginPath(); c.moveTo(-20, H); for (let i = 0; i <= 11; i++) { const px = -20 + i * 62, r = 34 + U.hash(i, seed) * 26; c.arc(px + 30, y + U.hash(i, seed + 3) * amp, r, Math.PI, 0); } c.lineTo(W1, H); c.closePath(); c.fillStyle = U.grad(c, 0, y - 50, 0, y + 70, [[0, at(t, d)], [1, at(Math.max(0, t - 0.3), -0.04)]]); c.fill(); };
    bank(SKY - 2, 16, 1, 0.9, 0.05); bank(SKY + 36, 20, 5, 0.66, 0.02); bank(SKY + 78, 18, 9, 0.3, -0.05);
    c.restore();
  }
  const W1 = 700;

  function airship(c, x, y, s, dark, lit) {
    c.save(); c.translate(x, y); c.scale(s, s);
    poly(c, [[-92, -6], [-128, -34], [-118, 0], [-128, 34], [-92, 8]], dark); // tail
    spline(c, [[-100, 0], [-60, -30], [10, -38], [78, -24], [104, 0], [78, 24], [10, 36], [-60, 28]], { fill: dark, tension: 1 });
    c.save(); c.beginPath(); c.ellipse(2, 0, 103, 37, 0, 0, 7); c.clip(); c.strokeStyle = lit; c.lineWidth = 2.2; for (const k of [-0.62, -0.25, 0.25, 0.62]) { c.beginPath(); c.ellipse(4, k * 8, 102, 36 * Math.abs(k) + 5, 0, k > 0 ? 0 : Math.PI, k > 0 ? Math.PI : Math.PI * 2); c.stroke(); } c.restore();
    c.strokeStyle = lit; c.lineWidth = 3; c.beginPath(); c.ellipse(3, 0, 100, 35, 0, 0.15, 1.5); c.stroke();
    for (const k of [-34, -8, 22, 46]) U.line(c, k, 32, k * 0.72 + 2, 58, dark, 1.6);
    poly(c, [[-38, 56], [46, 56], [58, 62], [38, 78], [-24, 78]], dark); for (let i = 0; i < 4; i++) { c.fillStyle = '#ffe9a8'; c.fillRect(-20 + i * 15, 62, 8, 6); }
    c.restore();
  }

  define('beautiful-gradients', {
    hint: 'Two skies with the same top color and the same bottom color. Look at the middle band. The wheel shows why one goes dull: a straight path crosses the gray center, and a path around it keeps its color. Change the route or the two hues.',
    h: H, params: [select('r', 'Route of the right sky', [['hand', 'With a stop by hand'], ['lch', 'OKLCH, around the wheel'], ['lab', 'OKLab, straight']]), range('a', 'Hue at the top', 264, 0, 360, 1, '°'), range('b', 'Hue at the bottom', 72, 0, 360, 1, '°')],
    note: (P) => { const gap = Math.abs(turn(P.a, P.b)); return gap < 75 ? 'The two hues are neighbors, so even the straight path stays clear of gray. Plain blending is fine here.' : { hand: 'The stop in the middle pulls the path away from gray. Painters of sunsets do the same.', lch: 'The path walks around the wheel and stays vivid. Check that you like the hues it passes.', lab: 'OKLab keeps the lightness even. Between opposite hues it still crosses gray.' }[P.r]; },
    draw(c, S, P, W) {
      const [A, B] = ends(P), L = ROUTES.srgb, R = ROUTES[P.r], fl = L.at(A, B), fr = R.at(A, B);
      sky(c, 0, W / 2, fl); sky(c, W / 2, W / 2, fr);
      const dark = css([0.2, 0.05, P.a + 10]), lit = css([0.72, 0.1, P.b]);
      airship(c, 92, 92, 0.62, dark, lit); airship(c, 548, 92, 0.62, dark, lit);
      c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(W / 2 - 1, 0, 2, H);
      // the wheel: OKLab a and b, gray in the center
      const cx = W / 2, cy = 196, r = 74, k = r / 0.2;
      circle(c, cx, cy, r + 9, '#242326'); if (!S.wheel) { S.wheel = U.surface(r * 2, r * 2); const q = S.wheel.getContext('2d'); for (let j = 0; j < r * 2; j += 2) for (let i = 0; i < r * 2; i += 2) { const a = i + 1 - r, b = r - j - 1, d = Math.hypot(a, b); if (d < r + 1) { q.fillStyle = ok(0.66, d / k, (Math.atan2(b, a) * 180) / Math.PI); q.fillRect(i, j, 2, 2); } } }
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 7); c.clip(); c.drawImage(S.wheel, cx - r, cy - r); c.restore();
      const path = (f, color, dash, lw) => { c.save(); c.beginPath(); for (let i = 0; i <= 40; i++) { const o = U.toOk(...f(i / 40)), px = cx + o.a * k, py = cy - o.b * k; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.lineCap = c.lineJoin = 'round'; c.setLineDash(dash); c.strokeStyle = '#17161a'; c.lineWidth = lw + 3; c.stroke(); c.strokeStyle = color; c.lineWidth = lw; c.stroke(); c.restore(); };
      path(fl, '#d8d8d8', [2, 7], 3); path(fr, '#fff', [], 3.5);
      for (const q of [A, B]) { const o = U.toOk(...U.rgb(...q)); circle(c, cx + o.a * k, cy - o.b * k, 8, css(q), '#fff', 2.5); }
      U.tag(c, L.name, 14, H - 32, { size: 13.5 }); U.tag(c, R.name, W - 14, H - 32, { size: 13.5, align: 'right' });
    },
  });
})();
