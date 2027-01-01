// needs: artkit
// A jungle temple seen from the side, twice. Everything that matters in play has the same color in both.
(() => {
  const { U, define, range, select } = ArtKit, { css, clamp, lerp, poly, spline, circle, line } = U;
  const H = 372, PW = 318, PH = 306;
  // CIELAB L* of an sRGB color, 0 to 100
  const Lstar = (r, g, b) => { const y = U.luminance(r, g, b), f = y > 0.008856 ? Math.cbrt(y) : 7.787 * y + 16 / 116; return 116 * f - 16; };
  // Held back: lights and darks move toward one quiet middle, and the chroma goes down.
  const MID = 0.4;
  const held = (q, k) => [lerp(q[0], MID + (q[0] - MID) * 0.36, k), q[1] * lerp(1, 0.5, k), q[2]];

  function jungle(c, k) {
    const C = (L, a, h) => css(held([L, a, h], k));
    c.fillStyle = U.grad(c, 0, 0, 0, PH, [[0, C(0.84, 0.13, 175)], [1, C(0.72, 0.15, 150)]]); c.fillRect(0, 0, PW, PH);
    for (const [x, w] of [[24, 16], [88, 22], [190, 18], [268, 26]]) { c.fillStyle = C(0.5, 0.11, 160); c.fillRect(x, 0, w, 250); c.fillStyle = C(0.62, 0.12, 150); c.fillRect(x, 0, w * 0.3, 250); }
    // the temple behind the play field
    c.fillStyle = C(0.7, 0.08, 85); c.fillRect(112, 92, 108, 160); poly(c, [[98, 94], [234, 94], [214, 72], [118, 72]], C(0.8, 0.09, 88)); c.fillStyle = C(0.5, 0.08, 70); for (const y of [118, 150, 182, 214]) c.fillRect(112, y, 108, 3); c.fillStyle = C(0.22, 0.05, 60); c.beginPath(); c.roundRect(142, 150, 48, 102, [24, 24, 0, 0]); c.fill();
    // leaves and flowers: the noise that competes with the game
    const leaf = (x, y, s, a, L, ch, h) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.5, -s * 0.34, s, 0); c.quadraticCurveTo(s * 0.5, s * 0.34, 0, 0); c.fillStyle = C(L, ch, h); c.fill(); c.restore(); };
    for (let i = 0; i < 120; i++) { const t = U.hash(i, 1), top = i < 66, x = U.hash(i, 2) * PW, y = top ? t * 74 : 196 + t * 52, s = 24 + U.hash(i, 3) * 24; if (!top && x > 130 && x < 200) continue; leaf(x, y, s, U.hash(i, 4) * 6.3, [0.34, 0.56, 0.76, 0.9][i % 4], 0.19, [145, 138, 128, 112][i % 4]); }
    for (let i = 0; i < 22; i++) { const x = U.hash(i, 7) * PW, y = i % 2 ? 10 + U.hash(i, 8) * 76 : 200 + U.hash(i, 8) * 42, h = [350, 95, 320, 55][i % 4]; for (let p = 0; p < 5; p++) circle(c, x + Math.cos(p * 1.257) * 4.4, y + Math.sin(p * 1.257) * 4.4, 3.6, C(0.72, 0.22, h)); circle(c, x, y, 2.6, C(0.96, 0.1, 95)); }
    c.strokeStyle = C(0.4, 0.14, 140); c.lineWidth = 3; for (const [x, l] of [[66, 120], [246, 96], [300, 150]]) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 14, l * 0.5, x - 4, l); c.stroke(); }
    // the ground the player walks on keeps a clear edge in both versions
    c.fillStyle = C(0.3, 0.07, 60); c.fillRect(0, 252, PW, 60); c.fillStyle = C(0.24, 0.06, 55); for (let i = 0; i < 9; i++) c.fillRect((i * 41 + 12) % PW, 272 + (i % 3) * 12, 24, 4); c.fillStyle = C(0.6, 0.17, 135); c.fillRect(0, 248, PW, 9); for (let i = 0; i < 40; i++) poly(c, [[i * 8, 250], [i * 8 + 4, 241 + (i % 3) * 2], [i * 8 + 8, 250]], C(0.6, 0.17, 135));
  }

  // Each returns nothing and draws in fixed colors. The boxes below say where to measure.
  const ACTORS = [
    { name: 'player', box: [34, 188, 46, 62], draw(c) { const x = 57, y = 250; poly(c, [[x - 10, y - 38], [x - 30, y - 26], [x - 26, y - 17], [x - 8, y - 26]], css([0.64, 0.22, 28])); poly(c, [[x - 11, y - 40], [x + 11, y - 40], [x + 13, y - 14], [x - 13, y - 14]], css([0.97, 0.015, 90])); c.fillStyle = css([0.95, 0.015, 90]); c.fillRect(x - 10, y - 15, 8, 15); c.fillRect(x + 3, y - 15, 8, 15); poly(c, [[x - 15, y - 42], [x - 15, y - 62], [x - 7, y - 55], [x + 7, y - 55], [x + 15, y - 62], [x + 15, y - 42], [x, y - 34]], css([0.98, 0.012, 90])); circle(c, x - 1, y - 46, 2.4, '#1b1420'); circle(c, x + 8, y - 46, 2.4, '#1b1420'); poly(c, [[x - 12, y - 38], [x + 12, y - 38], [x + 11, y - 31], [x - 11, y - 31]], css([0.64, 0.22, 28])); line(c, x + 12, y - 28, x + 32, y - 40, '#fff', 3.4); } },
    { name: 'enemy', box: [222, 196, 64, 52], draw(c) { const x = 254, y = 250, D = css([0.17, 0.06, 305]), R = css([0.66, 0.24, 25]); for (const s of [-1, 0, 1]) { line(c, x + s * 16, y - 14, x + s * 22 - 4, y, D, 5); } spline(c, [[x - 32, y - 16], [x - 20, y - 44], [x + 8, y - 50], [x + 32, y - 34], [x + 32, y - 12], [x, y - 8]], { fill: D, tension: 0.9 }); poly(c, [[x - 6, y - 48], [x + 2, y - 64], [x + 9, y - 49]], D); poly(c, [[x + 14, y - 46], [x + 25, y - 58], [x + 27, y - 40]], D); poly(c, [[x - 30, y - 30], [x - 46, y - 42], [x - 40, y - 22]], D); circle(c, x - 17, y - 29, 5.5, R); circle(c, x - 18, y - 30, 2, '#fff'); line(c, x - 28, y - 16, x - 12, y - 18, R, 3); } },
    { name: 'coin', box: [146, 104, 28, 28], draw(c) { circle(c, 160, 118, 14, css([0.97, 0.1, 100])); circle(c, 160, 118, 14, null, css([0.8, 0.17, 75]), 3); c.fillStyle = css([0.8, 0.17, 75]); c.fillRect(157.5, 110, 5, 16); } },
  ];

  // Lightness of an actor against the middle lightness of what surrounds it.
  function gaps(k) {
    const s = U.surface(PW, PH), c = s.getContext('2d', { willReadFrequently: true }); jungle(c, k); const back = c.getImageData(0, 0, PW, PH).data; ACTORS.forEach((a) => a.draw(c)); const all = c.getImageData(0, 0, PW, PH).data;
    return ACTORS.map(({ name, box: [x, y, w, h] }) => { const body = [], around = []; for (let j = y - 8; j < y + h + 8; j++) for (let i = x - 8; i < x + w + 8; i++) { if (i < 0 || j < 0 || i >= PW || j >= PH) continue; const at = (j * PW + i) * 4, moved = Math.abs(all[at] - back[at]) + Math.abs(all[at + 1] - back[at + 1]) + Math.abs(all[at + 2] - back[at + 2]) > 6; if (moved) body.push(Lstar(all[at], all[at + 1], all[at + 2])); else if (j < 248) around.push(Lstar(back[at], back[at + 1], back[at + 2])); } const mid = (v) => v.sort((p, q) => p - q)[v.length >> 1]; return { name, gap: Math.abs(mid(body) - mid(around)) }; });
  }

  define('color-value-hierarchy', {
    hint: 'The same level twice. Player, enemy and coin have exactly the same colors in both. Only the background changes. Squint, or switch the view: on the left the leaves win, on the right the three things that matter do. The bars measure how far each one stands apart in lightness.',
    h: H, params: [range('hold', 'Hold the background back (right)', 1), select('view', 'View', [['color', 'Color'], ['gray', 'Gray'], ['squint', 'Squint']])],
    note: (P, S) => { const g = S.right; return !g ? '' : P.hold < 0.35 ? 'The background still uses the whole range from dark to light, so nothing is left for the game.' : `Nothing about the coin changed, and its gap went from ${Math.round(S.left[2].gap)} to ${Math.round(g[2].gap)} L*.`; },
    draw(c, S, P, W) {
      if (!S.left) S.left = gaps(0); if (S.hold !== P.hold) { S.hold = P.hold; S.right = gaps(P.hold); }
      c.fillStyle = '#1a1a1d'; c.fillRect(0, 0, W, H);
      [0, P.hold].forEach((k, i) => {
        const x = i * 322; c.save(); c.translate(x, 0); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); jungle(c, k); ACTORS.forEach((a) => a.draw(c)); c.restore(); if (P.view === 'gray') U.filter(c, x, 0, PW, PH, U.grey); if (P.view === 'squint') U.blur(c, x, 0, PW, PH, 6);
        (i ? S.right : S.left).forEach(({ name, gap }, j) => { const bx = x + 10 + j * 103, good = gap >= 25; U.text(c, name, bx, 330, { size: 14, w: 600 }); U.text(c, String(Math.round(gap)), bx + 92, 330, { size: 14, w: 700, align: 'right', color: good ? U.INK.good : U.INK.bad }); c.fillStyle = '#3a3a40'; c.fillRect(bx, 338, 92, 9); c.fillStyle = good ? U.INK.good : U.INK.bad; c.fillRect(bx, 338, 92 * clamp(gap / 60), 9); });
        U.text(c, i ? 'background held back' : 'everything at full strength', x + PW / 2, 365, { align: 'center', size: 13.5, color: U.INK.mute });
      });
    },
  });
})();
