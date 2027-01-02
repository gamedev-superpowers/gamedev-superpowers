// A potion shop in a game with a written style. The same cauldron is reviewed twice: alone on white, and in its place.
// needs: illus
(() => {
  const { U, define, select } = ArtKit, { css } = U;
  const { curve, oval, rect, tube, form, fill, ink, inside, glow, grain, vignette } = Illus;
  const HOT = [0.8, 0.14, 72];
  // rule: which line of the guide the cauldron breaks
  function cauldron(c, x, y, s, rule) {
    const neon = rule === 'color', photo = rule === 'detail', cart = rule === 'line', lit = rule === 'light', iron = neon ? [0.45, 0.25, 300] : [0.36, 0.05, 45], ironS = neon ? [0.3, 0.22, 290] : [0.24, 0.045, 30], brew = neon ? [0.86, 0.29, 142] : [0.66, 0.11, 130];
    c.save(); c.translate(x, y); c.scale(s, s); if (!lit) { c.fillStyle = css([0.12, 0.03, 30], 0.45); c.beginPath(); c.ellipse(4, 2, 62, 9, 0, 0, 7); c.fill(); }
    const pot = curve([[-44, -74], [44, -74], [56, -42], [44, -10], [20, 0], [-20, 0], [-44, -10], [-56, -42]]), rim = oval(0, -75, 50, 11);
    for (const d of [-1, 1]) form(c, tube([[d * 28, -8, 6], [d * 34, 2, 4]]), ironS);
    form(c, pot, iron, { shade: ironS, dx: lit ? 16 : -16, dy: -10, rim: rule === 'none' || photo || cart ? [0.68, 0.12, 62] : null, rimW: -2.5 });
    if (photo) inside(c, pot, () => { const R = U.rng(3); for (let i = 0; i < 620; i++) { c.fillStyle = css([0.2 + R() * 0.55, 0.05 + R() * 0.05, 40 + R() * 30], 0.75); c.fillRect(-58 + R() * 116, -78 + R() * 80, 1 + R() * 2.4, 1 + R() * 1.6); } for (let i = 0; i < 12; i++) fill(c, oval(-44 + i * 8, -62 + Math.sin(i) * 2, 2.6), [0.8, 0.03, 80]); });
    form(c, rim, iron, { shade: ironS, dx: lit ? 8 : -8, dy: -3 }); fill(c, oval(0, -75, 42, 8), brew); for (const [a, b, r] of [[-18, -77, 6], [4, -80, 8], [22, -76, 5]]) { fill(c, oval(a, b, r), brew); ink(c, oval(a, b, r), [0.9, neon ? 0.2 : 0.08, 125], 1.5); }
    if (neon) glow(c, 0, -80, 95, [0.85, 0.29, 142], 0.85);
    if (cart) for (const p of [pot, rim]) ink(c, p, [0.06, 0.01, 40], 5.5);
    c.restore();
  }
  function shop(c, w, h) {
    c.fillStyle = U.grad(c, 0, 0, w, 0, [[0, css([0.5, 0.085, 50])], [0.55, css([0.4, 0.075, 40])], [1, css([0.27, 0.05, 25])]]); c.fillRect(0, 0, w, h);
    const G = h - 62; for (let i = 0; i < 12; i++) fill(c, rect(i * 42, 0, 1.5, G), [0.27, 0.05, 30], 0.5);
    form(c, curve([[34, 176, 1], [34, 78], [82, 32], [130, 78], [130, 176, 1]]), [0.33, 0.06, 35]); form(c, curve([[42, 170, 1], [42, 82], [82, 42], [122, 82], [122, 170, 1]]), [0.86, 0.12, 82]); inside(c, curve([[42, 170, 1], [42, 82], [82, 42], [122, 82], [122, 170, 1]]), () => { fill(c, oval(64, 92, 17), [0.96, 0.07, 92]); fill(c, curve([[30, 142], [70, 122], [110, 140], [140, 128], [140, 190], [30, 190]]), [0.66, 0.12, 62]); }); U.line(c, 82, 42, 82, 170, css([0.33, 0.06, 35]), 4); U.line(c, 42, 112, 122, 112, css([0.33, 0.06, 35]), 4);
    fill(c, rect(20, 172, 124, 9, 2), [0.42, 0.08, 45]); c.save(); c.globalCompositeOperation = 'screen'; U.poly(c, [[42, 60], [122, 48], [330, G + 60], [140, G + 60]], css([0.72, 0.13, 75], 0.22)); c.restore();
    for (const [y, n] of [[84, 8], [150, 7]]) { fill(c, rect(190, y, 250, 9, 2), [0.45, 0.085, 48]); fill(c, rect(190, y + 9, 250, 5), [0.2, 0.04, 25]); for (let i = 0; i < n; i++) { const x = 202 + i * 31, k = U.hash(i, y), ht = 24 + k * 22, col = [[0.52, 0.12, 35], [0.58, 0.08, 120], [0.66, 0.11, 72], [0.46, 0.05, 190]][Math.floor(k * 3.99)]; if (k > 0.72) { form(c, rect(x, y - ht, 12, ht, 1), col, { shade: [col[0] - 0.13, col[1], col[2] - 8], dx: -4 }); form(c, rect(x + 13, y - ht + 5, 10, ht - 5, 1), [0.5, 0.06, 80], { shade: [0.37, 0.06, 55], dx: -3 }); } else { form(c, curve([[x + 7, y - ht], [x + 15, y - ht], [x + 15, y - ht * 0.66], [x + 23, y - ht * 0.3], [x + 20, y - 1], [x + 2, y - 1], [x - 1, y - ht * 0.3], [x + 7, y - ht * 0.66]]), col, { shade: [col[0] - 0.14, col[1], col[2] - 8], dx: -5, dy: -2 }); fill(c, rect(x + 6, y - ht - 5, 10, 6, 1), [0.55, 0.07, 60]); } } }
    for (let i = 0; i < 6; i++) { const x = 176 + i * 13; ink(c, curve([[x, 0], [x + 1, 14 + (i % 3) * 7]], { close: false }), [0.3, 0.05, 40], 1.2); form(c, curve([[x, 12 + (i % 3) * 7], [x + 7, 26 + (i % 3) * 7], [x + 1, 44 + (i % 3) * 7], [x - 6, 27 + (i % 3) * 7]]), [0.56, 0.08, 125], { shade: [0.4, 0.07, 110], dx: -3 }); }
    form(c, rect(0, G, w, h - G), [0.37, 0.07, 42]); for (let i = 0; i < 4; i++) fill(c, rect(0, G + i * 17, w, 1.5), [0.24, 0.045, 28]); fill(c, curve([[150, G + 3], [330, G + 3], [410, h], [190, h]], { t: 0.2 }), [0.56, 0.11, 62], 0.42);
    form(c, rect(330, G - 54, 130, 60, 3), [0.45, 0.085, 48], { shade: [0.29, 0.06, 33], dx: -50, dy: -7 }); fill(c, rect(322, G - 62, 140, 11, 3), [0.56, 0.1, 55]);
    form(c, curve([[352, G - 62], [356, G - 82], [378, G - 86], [396, G - 80], [400, G - 62]]), [0.6, 0.1, 62], { shade: [0.43, 0.09, 42], dx: -10 }); form(c, rect(412, G - 82, 9, 20, 1), [0.93, 0.04, 88], { shade: [0.75, 0.07, 65], dx: -3 }); fill(c, curve([[416, G - 97], [421, G - 87], [416, G - 82], [411, G - 87]]), [0.92, 0.13, 85]); glow(c, 416, G - 88, 78, HOT, 0.6);
  }
  const RULE = { none: ['follows the guide', 'Warm, handmade, a bit worn'], color: ['breaks the palette', 'Warm colors, nothing near full strength'], line: ['breaks the line rule', 'No outlines: shapes meet in light and dark'], detail: ['breaks the detail rule', 'Detail only where the player looks'], light: ['breaks the light rule', 'The window at the left is the light'] };
  define('art-direction', {
    hint: 'Each of these cauldrons looks fine on the white card. Pick one, then look at the shop and see whether it lives there.',
    h: 372, params: [select('rule', 'Cauldron', [['color', 'The bright one'], ['line', 'The outlined one'], ['detail', 'The detailed one'], ['light', 'Lit from the right'], ['none', 'By the guide']])],
    note: (P) => (P.rule === 'none' ? 'It belongs: same light, same palette, same edges. You see a shop now, and no longer a cauldron.' : `Alone it would pass. In the shop it ${RULE[P.rule][0]}, and that is what you look at.`),
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.19, 0.03, 40]); c.fillRect(0, 0, W, h); const x0 = 184, H = h - 46;
      c.save(); c.translate(x0, 0); c.beginPath(); c.rect(0, 0, W - x0, H); c.clip(); shop(c, W - x0, H); cauldron(c, 238, H - 24, 0.98, P.rule); vignette(c, W - x0, H, 0.5, [0.1, 0.04, 30]); c.restore(); grain(c, W, H, 0.06);
      form(c, rect(12, 14, 160, 196, 8), [0.97, 0.004, 90]); cauldron(c, 92, 166, 1.02, P.rule); U.text(c, 'alone', 92, 198, { align: 'center', size: 13, w: 700, color: '#4a443d' });
      U.text(c, 'the guide', 14, 236, { size: 13, w: 700, color: '#d9b98b' });
      Object.entries({ color: 'warm palette', line: 'no outlines', detail: 'quiet detail', light: 'light from the left' }).forEach(([k, s], i) => { const y = 260 + i * 21, bad = P.rule === k; U.circle(c, 20, y - 4.5, 5, css(bad ? [0.7, 0.2, 30] : [0.78, 0.13, 160])); U.text(c, s, 33, y, { size: 13, w: bad ? 700 : 500, color: bad ? '#ffb39c' : '#eadfce' }); });
      U.text(c, `in the game: ${RULE[P.rule][0]}`, x0 + 8, h - 17, { size: 14, w: 700, color: P.rule === 'none' ? css([0.84, 0.12, 160]) : '#ffb39c' });
    },
  });
})();
