// One street, painted once. The key and the contrast only move its values, and the bars below show where they end up.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp } = U;
  const W = D.W, H = 404, PH = 336, FOOT = H - PH, g = (L, a = 1) => U.css([L, 0, 0], a);

  function street(c) {
    c.fillStyle = U.grad(c, 0, 0, 0, 250, [[0, g(0.52)], [1, g(0.74)]]); c.fillRect(0, 0, W, PH);
    c.fillStyle = U.radial(c, 330, 196, 230, [[0, g(0.92, 0.95)], [0.4, g(0.84, 0.6)], [1, g(0.7, 0)]]); c.fillRect(0, 0, W, PH);
    // far roofs and a clock tower in the mist
    c.fillStyle = g(0.69); U.poly(c, [[196, 250], [196, 150], [222, 128], [248, 150], [248, 170], [270, 152], [294, 168], [294, 250]], c.fillStyle); U.poly(c, [[300, 250], [300, 82], [318, 46], [336, 82], [336, 250]], g(0.66)); U.circle(c, 318, 104, 10, g(0.86)); U.line(c, 318, 104, 318, 98, g(0.5), 1.6); U.line(c, 318, 104, 323, 106, g(0.5), 1.6); U.poly(c, [[336, 250], [336, 160], [366, 138], [398, 160], [398, 176], [430, 160], [430, 250]], g(0.7));
    // house fronts that run back to one vanishing point, at (318, 214)
    const VX = 318, VY = 214, back = (x, y, k) => [lerp(x, VX, k), lerp(y, VY, k)];
    const front = (x0, top, k0, k1, L, roof) => { const a = back(x0, top, k0), b = back(x0, top, k1), e = back(x0, PH + 46, k1), f = back(x0, PH + 46, k0); U.poly(c, [a, b, e, f], g(L)); U.poly(c, [back(x0, top - 10, k0), back(x0, top - roof, lerp(k0, k1, 0.5)), back(x0, top - 10, k1), b, a], g(L - 0.09)); };
    const pane = (x0, y0, y1, k0, k1, L, arch) => { const p = [back(x0, y0, k0), back(x0, y0, k1), back(x0, y1, k1), back(x0, y1, k0)]; U.poly(c, p, g(L)); const m = back(x0, y0, (k0 + k1) / 2), n = back(x0, y1, (k0 + k1) / 2); if (!arch) { U.line(c, ...m, ...n, g(0.3), 2); const q = back(x0, (y0 + y1) / 2, k0), r = back(x0, (y0 + y1) / 2, k1); U.line(c, ...q, ...r, g(0.3), 2); } };
    for (const [x0, top, k0, k1, L, roof] of [[-40, 34, 0.56, 0.72, 0.56, 70], [-40, -14, 0.3, 0.56, 0.46, 60], [-40, -60, 0, 0.3, 0.33, 50], [690, 46, 0.58, 0.74, 0.52, 70], [690, 4, 0.31, 0.58, 0.41, 70], [690, -46, 0, 0.31, 0.27, 50]]) front(x0, top, k0, k1, L, roof);
    for (const [x, a, b, k0, k1, L] of [[-40, 70, 130, 0.35, 0.42, 0.3], [-40, 70, 130, 0.46, 0.52, 0.3], [-40, 40, 120, 0.06, 0.15, 0.24], [690, 74, 134, 0.36, 0.43, 0.24], [690, 74, 134, 0.47, 0.53, 0.95], [-40, 180, 236, 0.35, 0.42, 0.28], [690, 40, 116, 0.07, 0.16, 0.18], [690, 176, 300, 0.36, 0.42, 0.2], [-40, 100, 136, 0.6, 0.64, 0.4], [690, 104, 140, 0.63, 0.67, 0.38]]) pane(x, a, b, k0, k1, L);
    // the open door, with light on the stones
    pane(-40, 196, 350, 0.46, 0.53, 0.97, true); const d = back(-40, 350, 0.5); U.poly(c, [[d[0] - 8, d[1]], [d[0] + 8, d[1] - 6], [d[0] + 118, d[1] + 10], [d[0] + 74, d[1] + 40]], g(0.82, 0.55));
    // wet stones
    const road = [back(-40, PH + 46, 0), back(-40, PH + 46, 0.78), back(690, PH + 46, 0.78), back(690, PH + 46, 0)]; c.save(); c.beginPath(); road.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.clip(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = U.grad(c, 0, 244, 0, PH, [[0, g(0.78, 0.95)], [0.4, g(0.55, 0.95)], [1, g(0.34, 0.95)]]); c.fillRect(0, 240, W, PH);
    for (let r = 0; r < 15; r++) { const k = (r / 15) ** 1.9, y = 250 + k * 92, s = 5 + k * 34; for (let i = -24; i < 24; i++) { const x = VX + (i + (r % 2) / 2) * s * 1.35; if (x < -40 || x > W + 40) continue; c.fillStyle = g(U.hash(i, r, 3) > 0.5 ? 0.66 : 0.28, 0.17); c.beginPath(); c.ellipse(x, y, s * 0.56, s * 0.2, 0, 0, 7); c.fill(); } }
    c.fillStyle = U.radial(c, 322, 262, 130, [[0, g(0.93, 0.75)], [1, g(0.9, 0)]]); c.save(); c.translate(322, 0); c.scale(0.45, 1); c.translate(-322, 0); c.fillRect(0, 230, W * 2, PH); c.restore(); U.poly(c, [[d[0] - 8, d[1]], [d[0] + 8, d[1] - 6], [d[0] + 130, d[1] + 16], [d[0] + 80, d[1] + 46]], g(0.88, 0.5)); c.restore();
    // lamp post, the brightest thing
    c.fillStyle = U.radial(c, 476, 92, 110, [[0, g(0.97, 0.85)], [0.25, g(0.86, 0.4)], [1, g(0.8, 0)]]); c.fillRect(360, 0, 240, 210); U.line(c, 476, 112, 476, 306, g(0.13), 6); c.fillStyle = g(0.13); c.beginPath(); c.roundRect(467, 292, 18, 18, 3); c.fill(); U.poly(c, [[462, 74], [490, 74], [485, 112], [467, 112]], g(0.99)); U.poly(c, [[458, 74], [476, 58], [494, 74]], g(0.13)); U.line(c, 462, 74, 467, 112, g(0.13), 2.5); U.line(c, 490, 74, 485, 112, g(0.13), 2.5); U.line(c, 465, 112, 487, 112, g(0.13), 4);
    // somebody with an umbrella, against the light at the end of the street, and a cat who watches
    c.fillStyle = g(0.2, 0.6); c.beginPath(); c.moveTo(310, 290); c.lineTo(326, 290); c.lineTo(352, PH); c.lineTo(296, PH); c.fill();
    U.poly(c, [[306, 290], [303, 250], [309, 226], [325, 226], [332, 250], [329, 290]], g(0.11)); U.circle(c, 317, 216, 8.5, g(0.11)); c.fillStyle = g(0.11); c.fillRect(306, 208, 22, 3.6); c.fillRect(311, 200, 12, 9); c.fillRect(309, 288, 7, 11); c.fillRect(319, 288, 7, 9); U.line(c, 329, 246, 334, 178, g(0.11), 2.6); c.beginPath(); c.moveTo(288, 186); c.quadraticCurveTo(294, 150, 335, 148); c.quadraticCurveTo(376, 150, 382, 186); c.quadraticCurveTo(366, 176, 351, 185); c.quadraticCurveTo(335, 175, 319, 185); c.quadraticCurveTo(304, 176, 288, 186); c.fill();
    c.beginPath(); c.ellipse(560, 306, 15, 20, 0, 0, 7); c.fill(); U.circle(c, 554, 282, 10, g(0.11)); U.poly(c, [[545, 278], [545, 265], [553, 273]], g(0.11)); U.poly(c, [[556, 273], [563, 265], [563, 279]], g(0.11)); c.strokeStyle = g(0.11); c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(572, 320); c.quadraticCurveTo(596, 322, 592, 298); c.stroke(); for (const x of [550, 557]) U.circle(c, x, 282, 1.7, g(0.95));
  }
  let values = null; const HW = W * 2, HH = PH * 2;
  function base() { if (!values) { const s = U.surface(HW, HH), c = s.getContext('2d', { willReadFrequently: true }); c.scale(2, 2); street(c); const d = c.getImageData(0, 0, HW, HH).data; values = new Uint8Array(HW * HH); for (let i = 0; i < values.length; i++) values[i] = d[i * 4]; } return values; }
  const LIGHTNESS = Array.from({ length: 256 }, (_, v) => U.toOk(v, v, v).L);

  // where the tour goes while nobody touches the sliders: key, contrast
  const TOUR = [[22, 90], [84, 34], [20, 30], [70, 100]];
  const name = (k, q) => (k < 0.42 ? (q > 0.6 ? ['Low key, strong contrast', 'Dark, with a few hard lights. Somebody is following the one with the umbrella.'] : ['Low key, soft contrast', 'Dark and close together: heavy, tired, sad.']) : k > 0.6 ? (q > 0.6 ? ['High key, strong contrast', 'Bright, with a few true darks: noon, or a comic.'] : ['High key, soft contrast', 'Bright and close together: mist, a memory, a dream.']) : ['In the middle', 'Neither dark nor bright. An untouched render often sits here, and it feels like nothing.']);

  define('value-key', {
    h: H,
    hint: 'It is the same street in the same paint, and only the values move. Park the sliders in each of the four corners and ask what will happen here next. Watch the bars: they show where most of the picture lives.',
    params: [{ k: 'k', label: 'Key: dark to bright', min: 10, max: 90, step: 1, v: 50, unit: '%' }, { k: 'c', label: 'Contrast', min: 10, max: 100, step: 1, v: 50, unit: '%' }],
    init: () => ({ t: 0, k: 50, c: 50, out: U.surface(HW, HH), key: '', bars: [], image: null }),
    update(S, dt, P, I) { S.t += dt; const free = I.auto && P.k === 50 && P.c === 50, [k, q] = free ? TOUR[Math.floor(S.t / 3.4) % 4] : [P.k, P.c], e = Math.min(1, dt * (free ? 3.2 : 12)); S.k += (k - S.k) * e; S.c += (q - S.c) * e; },
    draw(c, S) {
      const k = S.k / 100, q = S.c / 100, key = `${S.k.toFixed(1)}|${S.c.toFixed(1)}`;
      if (S.key !== key) {
        S.key = key; const v = base(), x = S.out.getContext('2d'); S.image ||= x.createImageData(HW, HH); const px = new Uint32Array(S.image.data.buffer), lut = new Uint32Array(256), at = new Float32Array(256), bars = new Array(24).fill(0);
        // The same toning in every corner, so that only the values change: cool in the darks, warm in the lights.
        for (let i = 0; i < 256; i++) { const L = clamp(k + (LIGHTNESS[i] - 0.52) * lerp(0.2, 1.55, q), 0.1, 0.985), [r, gr, b] = U.rgb(L, 0.022, lerp(285, 85, L)); lut[i] = (255 << 24) | (b << 16) | (gr << 8) | r; at[i] = L; }
        const count = new Uint32Array(256); for (let i = 0; i < v.length; i++) { px[i] = lut[v[i]]; count[v[i]]++; } count.forEach((n, i) => { bars[Math.min(23, Math.floor(at[i] * 24))] += n / v.length; }); x.putImageData(S.image, 0, 0); S.bars = bars;
      }
      c.drawImage(S.out, 0, 0, W, PH); c.fillStyle = D.C.bg; c.fillRect(0, PH, W, FOOT);
      const top = Math.max(...S.bars), bw = (W - 28) / 24; S.bars.forEach((b, i) => { const h = b / top * 34; c.fillStyle = U.css([(i + 0.5) / 24 * 0.9 + 0.08, 0.02, lerp(285, 85, i / 24)]); c.fillRect(14 + i * bw, PH + 42 - h, bw - 2, Math.max(1.5, h)); });
      const [title, line] = name(k, q), dark = Math.round(S.bars.slice(0, 10).reduce((a, b) => a + b, 0) * 100); D.text(c, 'dark', 14, H - 5, D.C.mute, 11); D.text(c, 'light', W - 14, H - 5, D.C.mute, 11, 'right'); D.text(c, `${title}: ${dark}% of the picture is dark`, W / 2, H - 5, D.C.ink, 12, 'center'); D.captions = [{ caption: line }];
    },
  });
})();
