// needs: artkit
// A reef painted twice with the same lightness in every shape. Only hue and chroma differ, and the pearls never change.
(() => {
  const { U, define, range, toggle, select } = ArtKit, { rgb, clamp, poly, spline, circle, line } = U;
  const H = 380, PW = 318, PH = 322;
  const VIVID = 0.1; // OKLab chroma from which a pixel counts as vivid here
  // Hues of the reef as steps from the key hue, and the one hue kept for the pearls.
  const SCHEMES = { near: { bg: [0, -28, 26, 12], signal: 180 }, opposite: { bg: [0, 0, 6, -6], signal: 180 }, split: { bg: [0, 0, 150, -12], signal: 205 }, triad: { bg: [0, 0, 120, -10], signal: 240 } };
  const LOUD = [235, 330, 140, 60, 300, 100, 20]; // what a reef looks like when every asset asks for attention
  const most = new Map(); // the strongest chroma the screen has for a lightness and a hue
  const top = (L, h) => { const k = `${L.toFixed(3)}|${Math.round(h)}`; if (!most.has(k)) most.set(k, U.toOk(...rgb(L, 0.4, h)).C); return most.get(k); };
  const byte = (q) => `rgb(${q.join()})`;

  // col(lightness, which part, lit: 1 in the light .. -1 in shadow) gives every color, so both reefs share each lightness.
  function reef(c, col) {
    for (let y = 0; y < 236; y += 4) { c.fillStyle = col(0.74 - y * 0.0013, 0, 0); c.fillRect(0, y, PW, 4.5); }
    spline(c, [[-20, 330], [-20, 128], [30, 104], [66, 140], [98, 132], [126, 190], [180, 214], [240, 176], [268, 118], [306, 96], [340, 120], [340, 330]], { fill: col(0.6, 0, -0.3), tension: 0.8 });
    spline(c, [[-20, 330], [-20, 196], [44, 176], [92, 222], [166, 242], [226, 222], [276, 180], [340, 176], [340, 330]], { fill: col(0.52, 3, -0.5), tension: 0.8 });
    const fan = (x, y, s, part, L, a0) => { for (let i = 0; i < 9; i++) { const a = a0 + (i - 4) * 0.24, n = 1 - Math.abs(i - 4) * 0.09; c.strokeStyle = col(L + (i < 4 ? 0.07 : -0.05), part, i < 4 ? 0.7 : -0.7); c.lineCap = 'round'; c.lineWidth = s * 0.075; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * s * 0.35, y + Math.sin(a) * s * 0.6, x + Math.cos(a) * s * n, y + Math.sin(a) * s * n); c.stroke(); for (const t of [0.55, 0.78]) { c.lineWidth = s * 0.045; c.beginPath(); c.moveTo(x + Math.cos(a) * s * n * t, y + Math.sin(a) * s * n * t); c.lineTo(x + Math.cos(a + 0.22) * s * n * (t + 0.2), y + Math.sin(a + 0.22) * s * n * (t + 0.2)); c.stroke(); } } };
    const brain = (x, y, r, part, L) => { c.fillStyle = col(L, part, 0.2); c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.fill(); c.fillStyle = col(L - 0.1, part, -0.8); c.beginPath(); c.arc(x, y, r, -1.1, 0); c.quadraticCurveTo(x + r * 0.5, y - r * 0.3, x + r * 0.45, y - r * 0.89); c.fill(); c.strokeStyle = col(L - 0.08, part, -0.5); c.lineWidth = r * 0.07; for (let i = 1; i < 4; i++) { c.beginPath(); for (let k = 0; k <= 16; k++) { const a = Math.PI + (k / 16) * Math.PI, q = r * (i / 4) + Math.sin(k * 1.9 + i) * r * 0.05; if (k) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); } };
    const tubes = (x, y, s, part, L) => [[-0.5, 0.7], [-0.16, 1], [0.2, 0.82], [0.52, 0.55]].forEach(([d, h]) => { c.fillStyle = col(L, part, 0.5); c.beginPath(); c.roundRect(x + d * s - s * 0.15, y - s * h, s * 0.3, s * h, s * 0.1); c.fill(); c.fillStyle = col(L - 0.1, part, -0.8); c.fillRect(x + d * s + s * 0.03, y - s * h + s * 0.08, s * 0.12, s * h - s * 0.08); c.fillStyle = col(L - 0.22, part, -1); c.beginPath(); c.ellipse(x + d * s, y - s * h + s * 0.05, s * 0.12, s * 0.05, 0, 0, 7); c.fill(); });
    const weed = (x, y, s, part, L) => { for (let i = 0; i < 4; i++) { const w = x + i * s * 0.11, h = s * (0.7 + U.hash(i, Math.round(x)) * 0.4); c.strokeStyle = col(L + (i % 2) * 0.08, part, i % 2 ? 0.6 : -0.6); c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(w, y); c.bezierCurveTo(w - s * 0.14, y - h * 0.35, w + s * 0.16, y - h * 0.66, w - s * 0.03, y - h); c.stroke(); } };
    weed(12, 226, 88, 2, 0.5); fan(276, 214, 78, 1, 0.6, -1.66); tubes(54, 244, 62, 3, 0.64); fan(112, 262, 58, 4, 0.58, -1.5); brain(214, 262, 36, 5, 0.64); weed(296, 262, 74, 2, 0.48);
    spline(c, [[-20, 340], [-20, 258], [60, 250], [150, 266], [240, 256], [340, 262], [340, 340]], { fill: col(0.72, 6, 0.5), tension: 0.8 }); for (let i = 0; i < 16; i++) { c.fillStyle = col(0.66, 6, -0.3); c.beginPath(); c.ellipse(U.hash(i, 1) * PW, 272 + U.hash(i, 2) * 46, 9 + U.hash(i, 3) * 12, 1.8, 0, 0, 7); c.fill(); }
    brain(30, 300, 30, 1, 0.52); fan(292, 322, 72, 5, 0.46, -1.7); tubes(252, 326, 36, 4, 0.5); weed(6, 330, 62, 2, 0.4);
    for (const [x, y, s, part] of [[92, 74, 12, 4], [112, 88, 10, 4], [78, 92, 9, 4], [226, 62, 13, 5], [250, 76, 10, 5]]) { c.fillStyle = col(0.56, part, 0.2); c.beginPath(); c.ellipse(x, y, s, s * 0.5, 0, 0, 7); c.fill(); poly(c, [[x + s * 0.8, y], [x + s * 1.6, y - s * 0.5], [x + s * 1.6, y + s * 0.5]], col(0.5, part, -0.4)); circle(c, x - s * 0.5, y - s * 0.08, s * 0.1, col(0.2, part, 0)); }
  }
  const PEARLS = [[154, 246], [74, 286], [204, 302]];
  function diver(c) { // near-black and near-white: value separates the player, not color
    c.save(); c.translate(164, 138); c.rotate(-0.16); const D = '#17202c', G = '#33465c'; poly(c, [[-50, 8], [-82, 0], [-88, 10], [-52, 16]], D); poly(c, [[-48, 16], [-78, 22], [-80, 32], [-46, 24]], G); c.fillStyle = D; c.beginPath(); c.roundRect(-52, -2, 64, 24, 12); c.fill(); c.fillStyle = G; c.beginPath(); c.roundRect(-40, -12, 40, 14, 7); c.fill(); circle(c, 22, 6, 16, '#e9eef2'); circle(c, 26, 6, 10.5, D); c.fillStyle = '#9fd6ea'; c.beginPath(); c.ellipse(29, 2, 4.5, 2.6, -0.5, 0, 7); c.fill(); line(c, 4, 18, 26, 34, D, 8); circle(c, 30, 36, 5, '#e9eef2'); c.restore(); for (const [x, y, r] of [[196, 104, 4], [204, 90, 5.5], [198, 74, 3.5]]) circle(c, x, y, r, null, '#eef6fa', 1.6);
  }
  function pearl(c, x, y, q, shade) { poly(c, [[x - 15, y + 8], [x - 11, y - 3], [x, y - 8], [x + 11, y - 3], [x + 15, y + 8]], shade); c.fillStyle = shade; c.beginPath(); c.ellipse(x, y + 8, 15, 5, 0, 0, 7); c.fill(); circle(c, x, y, 9.5, q); }

  define('color-harmony-and-saturation-budgets', {
    hint: 'One reef, two palettes, three pearls to find. Every shape has the same lightness on both sides, so only hue and saturation do the work. Raise the saturation of the right reef and the pearls have to fight for your eye. In gray both reefs are the same picture.',
    h: H, params: [range('sat', 'Saturation of the reef (right)', 42, 0, 95, 1, '%'), range('key', 'Key hue', 215, 0, 355, 5, '°'), select('scheme', 'Harmony', [['near', 'Neighbors and one opposite'], ['opposite', 'Two opposites'], ['split', 'Split complementary'], ['triad', 'Triad']]), toggle('mono', 'Gray')],
    note: (P, S) => P.mono ? 'The pearls have the lightness of the sand, so in gray they nearly vanish. A pickup that matters needs a difference in lightness or shape too.' : S.vivid && S.vivid[1] > 25 ? `${S.vivid[1]}% of the right reef is vivid now. The reef is spending the budget of the pearls.` : 'The quiet reef keeps its hues, only weaker. The one vivid color on the screen is the pearl.',
    draw(c, S, P, W) {
      const scheme = SCHEMES[P.scheme], memo = [new Map(), new Map()], turn = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
      const paint = (i) => (L, part, lit) => { const id = `${L}|${part}|${lit}`, m = memo[i]; if (!m.has(id)) { let hue = LOUD[part], s = 0.95; if (i) { hue = turn(P.key + scheme.bg[part % 4], lit > 0 ? 75 : 265, Math.abs(lit) * 0.22); s = P.sat / 100; } m.set(id, byte(rgb(L, top(L, (hue + 720) % 360) * s, hue))); } return m.get(id); };
      const hue = P.key + scheme.signal, pearlCol = byte(rgb(0.72, 0.4, hue)), shade = byte(rgb(0.5, 0.03, P.key));
      c.fillStyle = '#17191c'; c.fillRect(0, 0, W, H); S.vivid = [];
      [0, 1].forEach((i) => {
        const key = JSON.stringify([i, i ? [P.sat, P.key, P.scheme] : 0]), s = U.surface(PW, PH), q = s.getContext('2d', { willReadFrequently: true }); S.known = S.known || {};
        if (S.known[key] === undefined) { reef(q, paint(i)); const d = q.getImageData(0, 0, PW, PH).data; let n = 0, all = 0; for (let k = 0; k < d.length; k += 28) { all++; if (U.toOk(d[k], d[k + 1], d[k + 2]).C >= VIVID) n++; } S.known[key] = Math.round((100 * n) / all); } S.vivid[i] = S.known[key];
        const x = i * 322; c.save(); c.translate(x, 0); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); reef(c, paint(i)); PEARLS.forEach(([a, b]) => pearl(c, a, b, pearlCol, shade)); diver(c); c.restore(); if (P.mono) U.filter(c, x, 0, PW, PH, U.grey);
        U.text(c, i ? `reef at ${P.sat}%` : 'everything vivid', x + 12, 344, { size: 14.5, w: 600 }); U.text(c, `${S.vivid[i]}% of it vivid`, x + PW - 12, 344, { size: 13.5, align: 'right', color: S.vivid[i] > 25 ? U.INK.bad : U.INK.good }); c.fillStyle = '#35383d'; c.fillRect(x + 12, 354, PW - 24, 10); c.fillStyle = S.vivid[i] > 25 ? U.INK.bad : U.INK.good; c.fillRect(x + 12, 354, (PW - 24) * clamp(S.vivid[i] / 100), 10);
      });
    },
  });
})();
