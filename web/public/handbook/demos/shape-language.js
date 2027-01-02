// A golem at a dungeon door. All parts are made by one function that goes from circle to square to spike.
// Colors, size, eyes and pose stay the same. The second slider lets the parts disagree.
// needs: illus
(() => {
  const { U, define, range, toggle } = ArtKit, { css, mix, lerp, clamp } = U;
  const { curve, oval, rect, form, fill, glow, grain, vignette } = Illus;
  // Outline of one part. kind 0 circle .. 1 square .. 2 spike, which points along `dir`.
  function part(x, y, rx, ry, kind, dir = -Math.PI / 2) {
    const n = 72, pts = [], up = clamp(kind - 1), sq = clamp(kind);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, e = lerp(2, 9, sq), cx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / e), cy = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (2 / e); const b = a - dir, t = ((b + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI, k = (Math.PI * 2) / 3, m = (((t + k / 2) % k) + k) % k - k / 2, r = Math.min(1.5, (0.58 / Math.cos(Math.PI / 3 - Math.abs(m)))) ; pts.push([x + lerp(cx, Math.cos(a) * r, up) * rx, y + lerp(cy, Math.sin(a) * r, up) * ry]); }
    return curve(pts, { t: 0.5 });
  }
  function golem(c, x, G, s, kind, mixed, seed = 2, one) {
    const k = (i) => clamp(lerp(kind, [2, 0, 1, 2, 0, 1, 0, 2, 1][(i + seed) % 9], mixed), 0, 2), col = [0.62, 0.075, 175], sh = [0.42, 0.07, 195], put = (p, a = col, b = sh, d = 9) => (one ? fill(c, p, one) : form(c, p, a, { shade: b, dx: -d * s, dy: -d * 0.5 * s })), U2 = (v) => v * s, sp = clamp(kind - 1) * (1 - mixed);
    if (!one) { c.fillStyle = css([0.1, 0.03, 290], 0.55); c.beginPath(); c.ellipse(x, G + 1, U2(66), U2(9), 0, 0, 7); c.fill(); }
    for (const d of [-1, 1]) put(part(x + d * U2(27), G - U2(13), U2(19), U2(15), k(0), -Math.PI / 2), mix(col, sh, 0.4), sh, 5);
    for (const d of [-1, 1]) { put(part(x + d * U2(58), G - U2(78), U2(15), U2(29), k(1), Math.PI / 2 - d * 0.25)); put(part(x + d * U2(63), G - U2(44), U2(18), U2(18), k(2), Math.PI / 2), mix(col, [0.8, 0.06, 150], 0.35), sh, 6); }
    put(part(x, G - U2(66), U2(48), U2(48 + 6 * sp), k(3), Math.PI / 2), col, sh, 16); for (const d of [-1, 1]) put(part(x + d * U2(49), G - U2(106), U2(21), U2(19 + 8 * sp), k(4), -Math.PI / 2 + d * 0.55), mix(col, [0.8, 0.06, 150], 0.35), sh, 7);
    for (const d of [-1, 1]) put(part(x + d * U2(25), G - U2(168), U2(11), U2(13 + 13 * sp), k(5), -Math.PI / 2 + d * 0.3), mix(col, sh, 0.4), sh, 4); put(part(x, G - U2(138), U2(37), U2(31), k(6), Math.PI / 2), col, sh, 12);
    if (one) return; for (const d of [-1, 1]) { fill(c, oval(x + d * U2(13), G - U2(139), U2(7.5)), [0.96, 0.09, 95]); fill(c, oval(x + d * U2(13), G - U2(138), U2(3.3)), [0.2, 0.05, 200]); } glow(c, x, G - U2(139), U2(42), [0.9, 0.1, 95], 0.3);
    put(part(x, G - U2(72), U2(14), U2(14), k(7), Math.PI / 2), [0.8, 0.14, 75], [0.6, 0.13, 55], 4);
  }
  function door(c, x, w, h, G, warm) { c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.24, 0.045, 300])], [1, css([0.33, 0.06, 320])]]); c.fillRect(x, 0, w, h); for (let j = 0; j < 7; j++) for (let i = -1; i < 7; i++) fill(c, rect(x + i * 58 + (j % 2) * 29, j * 42 + 2, 55, 38, 5), [0.29 + U.hash(i, j, 3) * 0.035, 0.05, 308]); const m = x + w / 2, top = 46; form(c, curve([[m - 92, G, 1], [m - 92, top + 60], [m, top - 18], [m + 92, top + 60], [m + 92, G, 1]]), [0.4, 0.055, 310], { shade: [0.25, 0.05, 300], dx: -8, dy: -4 }); fill(c, curve([[m - 76, G, 1], [m - 76, top + 62], [m, top + 2], [m + 76, top + 62], [m + 76, G, 1]]), warm); glow(c, m, G - 90, 150, [0.72, 0.13, 50], 0.42); fill(c, rect(x, G, w, h - G), [0.27, 0.045, 300]); fill(c, rect(x, G, w, 3), [0.45, 0.07, 320]); }
  const SAYS = (k) => (k < 0.45 ? 'Most people call this one harmless. They would walk up to it.' : k < 0.8 ? 'Soft corners: a friendly guard.' : k < 1.35 ? 'Flat sides: heavy, steady, a guard you can trust to stand there.' : k < 1.7 ? 'The corners close to points, and it starts to look dangerous.' : 'Points everywhere: you would keep your distance.');
  define('shape-language', {
    hint: 'Slide from round to pointed. The eyes, the colors and the size never change, and still you would treat each golem in another way. Then let the parts disagree.',
    h: 372, params: [{ ...range('shape', 'Shape', 2, 0, 2, 0.05), fmt: (v) => (v < 0.5 ? 'round' : v < 1.5 ? 'square' : 'pointed') }, range('mix', 'Parts disagree', 0), toggle('flat', 'Silhouette')],
    note: (P) => (P.mix > 0.6 ? 'A circle here, a spike there: no part agrees with the next, and you cannot tell what it wants.' : SAYS(P.shape)),
    draw(c, S, P, W, h) {
      const G = h - 76, one = P.flat ? [0.13, 0.04, 290] : null; door(c, 0, W / 2, h, G, [0.52, 0.12, 48]); door(c, W / 2, W / 2, h, G, [0.52, 0.12, 48]);
      golem(c, 160, G + 8, 1.17, 0, 0, 2, one); golem(c, W / 2 + 160, G + 8, 1.17, P.shape, P.mix, 2, one); vignette(c, W, h, 0.35); grain(c, W, h, 0.07);
      fill(c, rect(0, h - 56, W, 56), [0.17, 0.03, 300]); fill(c, rect(W / 2 - 2, 0, 4, h), [0.13, 0.03, 300]); U.text(c, 'the round one', 16, h - 22, { size: 14, w: 700 }); U.text(c, 'yours', W / 2 + 16, h - 22, { size: 14, w: 700 }); for (const [x, k, m] of [[276, 0, 0], [596, P.shape, P.mix]]) golem(c, x, h - 7, 0.235, k, m, 2, [0.92, 0.05, 90]);
    },
  });
})();
