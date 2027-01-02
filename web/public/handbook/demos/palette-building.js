// needs: artkit
// A ruin with a sleeping guardian, painted from a ramp of seven values and one accent.
(() => {
  const { U, Kit, define, range } = ArtKit, { css, mix, poly, spline, circle, grad } = U;
  const H = 400, PH = 318;
  const STEPS = [
    ['Values first', 'The mood in words: old, quiet, still alive. Everything stays gray while the lights and darks are placed.'],
    ['One hue', 'One hue over everything. That alone sets a mood, but the range is narrow and the picture looks foggy.'],
    ['A wide ramp', 'Seven values, from near-black to near-white. Now there is depth, and it looks like one color with a brightness slider.'],
    ['Shift the hue', 'The darks lean one way and the lights the other. The light feels warmer, and nothing was added.'],
    ['One accent', 'One color from the far side of the wheel, on the few things that matter: the eye, the rune and the scarf of the player.'],
    ['Test it', 'In gray on the real scene: the layers must stay apart. They do, because the ramp was built in values.'],
  ];

  function ruin(c, w, r, acc) {
    const C = (i, a = 1) => css(r[i], a), M = (i, j, t) => css(mix(r[i], r[j], t)), glow = (x, y, rad, a) => { c.fillStyle = U.radial(c, x, y, rad, [[0, css(acc, a)], [1, css(acc, 0)]]); c.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    c.fillStyle = grad(c, 0, 0, 0, PH, [[0, M(5, 6, 0.35)], [0.6, C(6)], [1, C(5)]]); c.fillRect(0, 0, w, PH);
    // far: a row of broken arches in the haze
    c.fillStyle = M(4, 5, 0.55); c.beginPath(); c.rect(0, 40, w, 210); for (const [x, y] of [[70, 110], [176, 92], [284, 84], [392, 90], [500, 104], [600, 120]]) { c.moveTo(x + 38, 250); c.lineTo(x + 38, y + 30); c.arc(x, y + 30, 38, 0, Math.PI, true); c.lineTo(x - 38, 250); c.closePath(); } c.fill('evenodd');
    spline(c, [[0, 40], [60, 52], [130, 30], [210, 48], [300, 62], [380, 34], [460, 50], [560, 26], [640, 46], [640, -20], [0, -20]], { fill: M(5, 6, 0.35), tension: 0.9 });
    // light falls in from the upper left
    for (const [x, k, a] of [[120, 70, 0.3], [250, 46, 0.22], [350, 80, 0.26]]) poly(c, [[x, 0], [x + k, 0], [x + k + 190, PH], [x + 120, PH]], C(6, a));
    spline(c, [[-10, 236], [90, 214], [200, 232], [330, 222], [450, 236], [560, 218], [650, 232], [650, 330], [-10, 330]], { fill: C(4), tension: 0.9 });
    // the guardian: seated, knees apart, moss on the shoulders
    const gx = 350, B = (d) => (d > 0 ? M(3, 4, d) : M(3, 2, -d));
    spline(c, [[gx - 118, 282], [gx - 128, 196], [gx - 104, 136], [gx - 52, 112], [gx + 52, 112], [gx + 104, 136], [gx + 130, 196], [gx + 120, 282]], { fill: B(0), tension: 0.8 });
    poly(c, [[gx + 30, 112], [gx + 104, 136], [gx + 130, 196], [gx + 120, 286], [gx + 52, 286], [gx + 40, 180]], B(-0.62));
    poly(c, [[gx - 40, 128], [gx + 40, 128], [gx + 30, 210], [gx - 30, 210]], B(-0.35)); // chest
    c.beginPath(); c.moveTo(gx - 46, 120); c.lineTo(gx - 46, 72); c.quadraticCurveTo(gx - 42, 36, gx, 34); c.quadraticCurveTo(gx + 42, 36, gx + 46, 72); c.lineTo(gx + 46, 120); c.closePath(); c.fillStyle = B(0.3); c.fill();
    c.beginPath(); c.moveTo(gx + 12, 35); c.quadraticCurveTo(gx + 43, 38, gx + 46, 72); c.lineTo(gx + 46, 120); c.lineTo(gx + 22, 120); c.closePath(); c.fillStyle = B(-0.5); c.fill();
    c.fillStyle = C(1); c.fillRect(gx - 34, 76, 68, 18); c.fillStyle = B(-0.45); c.fillRect(gx - 46, 104, 92, 3);
    for (const s of [-1, 1]) { const d = s > 0 ? -0.62 : 0.14; spline(c, [[gx + s * 74, 138], [gx + s * 128, 142], [gx + s * 142, 200], [gx + s * 128, 236], [gx + s * 90, 232], [gx + s * 82, 180]], { fill: B(d), tension: 0.8 }); poly(c, [[gx + s * 88, 226], [gx + s * 134, 230], [gx + s * 128, 290], [gx + s * 82, 290]], B(d - 0.2)); poly(c, [[gx + s * 24, 232], [gx + s * 86, 226], [gx + s * 96, 292], [gx + s * 30, 292]], B(d + 0.12)); c.strokeStyle = C(1, 0.55); c.lineWidth = 2; c.beginPath(); c.moveTo(gx + s * 84, 180); c.lineTo(gx + s * 90, 230); c.lineTo(gx + s * 84, 288); c.stroke(); }
    for (const [x, y, k] of [[gx - 108, 140, 1], [gx - 76, 126, 0.8], [gx + 96, 138, 0.9], [gx - 20, 36, 0.6], [gx - 60, 228, 0.7]]) for (let i = 0; i < 7; i++) circle(c, x + (i - 3) * 8 * k, y + Math.abs(i - 3) * 2.4 * k, (9 - Math.abs(i - 3)) * k, i < 4 ? M(4, 5, 0.1) : M(2, 3, 0.4));
    // eye and rune carry the accent
    glow(gx - 4, 85, 46, 0.5); circle(c, gx - 4, 85, 7.5, css(acc)); circle(c, gx - 6, 83, 2.6, css(mix(acc, r[6], 0.75))); c.strokeStyle = css(acc); c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(gx, 146); c.lineTo(gx + 13, 166); c.lineTo(gx, 190); c.lineTo(gx - 13, 166); c.closePath(); c.stroke();
    // middle: pillars and the floor
    for (const [x, k, top] of [[52, 46, 0], [574, 54, 0]]) { c.fillStyle = C(2); c.fillRect(x, top, k, 290); c.fillStyle = M(2, 3, 0.75); c.fillRect(x, top, k * 0.24, 290); c.fillStyle = C(1); c.fillRect(x + k * 0.74, top, k * 0.26, 290); for (const y of [66, 148, 222]) { c.fillStyle = C(1, 0.7); c.fillRect(x, y, k, 3); } c.fillStyle = C(2); c.fillRect(x - 10, 268, k + 20, 24); }
    spline(c, [[-10, 284], [110, 276], [240, 288], [380, 282], [520, 290], [650, 280], [650, 340], [-10, 340]], { fill: C(2), tension: 0.9 }); spline(c, [[-10, 284], [110, 276], [240, 288], [380, 282], [520, 290], [650, 280], [650, 284], [520, 294], [380, 287], [240, 293], [110, 281], [-10, 289]], { fill: C(4), tension: 0.9 });
    // the player, small against the guardian
    const px = 190, py = 292; c.fillStyle = C(0); poly(c, [[px - 8, py - 26], [px + 7, py - 26], [px + 10, py - 8], [px - 11, py - 8]], C(0)); c.fillRect(px - 7, py - 9, 5, 11); c.fillRect(px + 2, py - 9, 5, 11); circle(c, px, py - 33, 7, C(0)); poly(c, [[px - 7, py - 29], [px + 7, py - 29], [px + 6, py - 23], [px - 8, py - 23]], css(acc)); poly(c, [[px - 6, py - 28], [px - 26, py - 22], [px - 24, py - 16], [px - 5, py - 23]], css(acc));
    // near: leaves and a broken edge, almost black
    const fern = (x, y, s, dir) => { for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + dir * (k * 0.34 - 0.3), ex = x + Math.cos(a) * s, ey = y + Math.sin(a) * s * 0.9 + k * 5; c.strokeStyle = c.fillStyle = k % 2 ? C(0) : M(0, 1, 0.5); c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (ex - x) * 0.3, ey - s * 0.12, ex, ey); c.stroke(); for (let i = 2; i < 10; i++) { const t = i / 10, u = 1 - t, qx = u * u * x + 2 * u * t * (x + (ex - x) * 0.3) + t * t * ex, qy = u * u * y + 2 * u * t * (ey - s * 0.12) + t * t * ey, l = s * 0.2 * (1 - t * 0.75); for (const q of [-1, 1]) { c.beginPath(); c.ellipse(qx + q * l * 0.42 * Math.sin(-a), qy + q * l * 0.42 * Math.cos(a) + 1, l * 0.55, l * 0.17, a + q * 1.05, 0, 7); c.fill(); } } } };
    spline(c, [[-10, 306], [70, 298], [150, 312], [300, 316], [460, 310], [560, 296], [650, 302], [650, 340], [-10, 340]], { fill: C(0), tension: 0.9 }); fern(34, 316, 92, 1); fern(604, 314, 100, -1); fern(520, 322, 54, 1); fern(108, 322, 50, -1);
  }

  define('palette-building', {
    hint: 'One scene, six steps. Start at step 1 and go up: gray values, one hue, a wide ramp, a shift of hue, one accent, and a test. Then change the hue and check that the method still holds.',
    h: H, params: [range('s', 'Step', 5, 1, 6, 1), range('h', 'Leading hue', 168, 0, 360, 1, '°')],
    note: (P) => `${P.s}. ${STEPS[P.s - 1][1]}`,
    draw(c, S, P, W) {
      const s = P.s, r = Kit.ramp(P.h, 7, { shift: s >= 4 ? 44 : 0, C: s < 2 ? 0 : 0.08, lo: s === 2 ? 0.4 : 0.15, hi: s === 2 ? 0.76 : 0.95 }), acc = s >= 5 ? [0.74, 0.17, (P.h + 232) % 360] : s === 2 ? r[6] : r[5];
      c.save(); c.beginPath(); c.rect(0, 0, W, PH); c.clip(); ruin(c, W, r, acc); c.restore();
      c.fillStyle = '#1d1d20'; c.fillRect(0, PH, W, H - PH);
      if (s === 6) { U.filter(c, 320, 0, 320, PH, U.grey); c.fillStyle = '#fff'; c.fillRect(319, 0, 2, PH); }
      const names = ['leaves', 'shade', 'stone', 'body', 'moss', 'haze', 'light']; r.forEach((q, i) => { c.fillStyle = css(q); c.fillRect(14 + i * 68, PH + 12, 68, 36); if (s === 6) { c.fillStyle = css([q[0], 0, 0]); c.fillRect(14 + i * 68, PH + 34, 68, 14); } U.text(c, names[i], 48 + i * 68, PH + 67, { align: 'center', size: 13.5, color: U.INK.mute }); });
      c.globalAlpha = s >= 5 ? 1 : 0.25; c.fillStyle = s >= 5 ? css(acc) : '#77777c'; c.fillRect(526, PH + 12, 100, 36); if (s === 6) { c.fillStyle = css([acc[0], 0, 0]); c.fillRect(526, PH + 34, 100, 14); } c.globalAlpha = 1; U.text(c, 'accent', 576, PH + 67, { align: 'center', size: 13.5, color: U.INK.mute });
      U.tag(c, `${s}. ${STEPS[s - 1][0]}`, 12, 22, { size: 14.5 });
    },
  });
})();
