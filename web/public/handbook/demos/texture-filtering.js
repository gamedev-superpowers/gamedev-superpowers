// The same picture shown 5.5 times as large in three ways, on a screen whose pixels are big enough to count.
(() => {
  const { define, U } = Demo, { clamp } = U;
  const TOP = 28, VIEW = 246, DOT = 2, COLS = 106, ROWS = VIEW / DOT, TW = 48, TH = 40;
  const BIRD = [
    '......kkkkk.....', '.....kBBbbbk....', '....kBBbbbbbk...', '....kbbwwwkwkk..', '....kbwwwwwwkook', '...kkbbwwwwwkkk.',
    '..kbbbbbwwyyyk..', '.kbddbbbyyyyyk..', 'kbddddbbyyyyyk..', 'kddkddbyyyyyYk..', '.kk.kkbyyyyYYk..', '......kyyyYYk...', '.......kkkkk....', '........o.o.....', '.......oo.oo....',
  ];
  const TONE = { k: '#1d2440', b: '#3f83c9', B: '#8cc6ee', d: '#274f8e', w: '#fff6e4', y: '#f7cf5a', Y: '#dd9a3c', o: '#e8713d' };

  function grab(draw) {
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const c = cv.getContext('2d'); draw(c); return c.getImageData(0, 0, TW, TH).data;
  }
  // A bird on a garden wall: outlines, mortar and a fence one texel wide.
  const pixelArt = () => grab((c) => {
    const px = (x, y, color, w = 1, h = 1) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const t = y / 30 * 3, i = Math.floor(t), d = t - i > 0.5 && (x + y) % 2; px(x, y, ['#9ad9e0', '#b9e6d8', '#dcefc4', '#f4f0c0'][Math.min(3, i + (d ? 1 : 0))]); }
    for (const [x, y, w] of [[3, 5, 9], [5, 4, 5], [33, 8, 11], [36, 7, 5]]) px(x, y, '#ffffff', w);
    for (let x = 0; x < TW; x++) { const h = 24 - Math.round(3 * Math.sin(x * 0.35) + 2 * Math.sin(x * 0.8)); px(x, h, '#7cc07a', 1, 12); if (x % 3 === 0) px(x, h + 1, '#a5d98a'); }
    for (let x = 0; x < TW; x += 4) { px(x, 19, '#f6ead6', 1, 9); px(x - 1, 21, '#f6ead6', 3); } px(0, 24, '#f6ead6', TW);
    for (let y = 27; y < TH; y++) for (let x = 0; x < TW; x++) { const r = Math.floor((y - 27) / 4), mortar = (y - 27) % 4 === 3 || (x + r * 4) % 8 === 7; px(x, y, mortar ? '#5f3247' : (y - 27) % 4 === 0 ? '#e08a6b' : U.hash(Math.floor((x + r * 4) / 8), r) > 0.6 ? '#b95a50' : '#cb6a58'); }
    px(0, 27, '#f3b98a', TW);
    BIRD.forEach((row, y) => [...row].forEach((ch, x) => { if (TONE[ch]) px(x + 15, y + 12, TONE[ch]); }));
  });
  // The same size in texels, but soft paint without any outline: stones with moss.
  const painted = () => grab((c) => {
    const im = c.createImageData(TW, TH), soft = (x, y, s, k) => U.vnoise(x / s, y / s, k);
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      let a = 9, b = 9, id = 0;
      for (let j = -1; j < 5; j++) for (let i = -1; i < 6; i++) { const d = Math.hypot((x - (i + (j & 1) * 0.5) * 11 - 6 * U.hash(i, j)) / 1.15, y - j * 10 - 5 * U.hash(i, j, 3)); if (d / 7 < a) { b = a; a = d / 7; id = U.hash(i, j, 5); } else if (d / 7 < b) b = d / 7; }
      const edge = clamp((b - a) * 2.4, 0, 1), up = clamp(0.5 + (soft(x, y - 2, 5, id * 9) - 0.5) + (edge - 0.5) * 0.4, 0, 1), moss = clamp((soft(x, y, 9, 4) - 0.55) * 4, 0, 1) * edge;
      const v = (0.25 + 0.75 * edge) * (0.55 + 0.6 * up), base = [150 + 50 * id, 138 + 30 * id, 128 + 10 * id], k = (y * TW + x) * 4;
      base.forEach((q, n) => { im.data[k + n] = clamp((q + ([92, 128, 62][n] - q) * moss * 0.75) * v, 0, 255); }); im.data[k + 3] = 255;
    }
    c.putImageData(im, 0, 0);
  });
  const PICTURES = ['Pixel art', 'Painted stone'], made = {};
  const picture = (name) => made[name] ||= name === PICTURES[0] ? pixelArt() : painted();
  const screens = [0, 1, 2].map(() => { const cv = document.createElement('canvas'); cv.width = COLS; cv.height = ROWS; return cv; });

  // What a graphics card does for each pixel of the screen. how: 0 nearest, 1 bilinear, 2 nearest up to a whole number, then blend.
  function show(cv, tex, how, zoom, left, top) {
    const c = cv.getContext('2d'), im = c.createImageData(COLS, ROWS), d = im.data, whole = how === 2 ? Math.max(1, Math.floor(zoom)) : 1, step = whole / zoom;
    const axis = (n, from, size) => Array.from({ length: n }, (_, k) => {
      const at = (k + 0.5 - from) * step; // in texels, or in the enlarged picture for the third way
      if (!how) { const i = clamp(Math.floor(at), 0, size - 1); return [i, i, 0]; }
      const i = Math.floor(at - 0.5); return [clamp(Math.floor(i / whole), 0, size - 1), clamp(Math.floor((i + 1) / whole), 0, size - 1), at - 0.5 - i];
    });
    const X = axis(COLS, left, TW), Y = axis(ROWS, top, TH);
    for (let y = 0, o = 0; y < ROWS; y++) {
      const [j0, j1, v] = Y[y];
      for (let x = 0; x < COLS; x++, o += 4) {
        const [i0, i1, u] = X[x], a = (j0 * TW + i0) * 4, b = (j0 * TW + i1) * 4, p = (j1 * TW + i0) * 4, q = (j1 * TW + i1) * 4;
        for (let n = 0; n < 3; n++) d[o + n] = (tex[a + n] * (1 - u) + tex[b + n] * u) * (1 - v) + (tex[p + n] * (1 - u) + tex[q + n] * u) * v;
        d[o + 3] = 255;
      }
    }
    c.putImageData(im, 0, 0);
  }
  define('texture-filtering', {
    h: TOP + VIEW + 28, tip: 'Drag sideways to slide the picture by parts of a pixel',
    hint: 'Each square of the drawing should be 5.5 pixels wide, and a screen has no half pixels. Look at the fence and the mortar on the left: some lines are thicker, and they change while the picture moves. Then try a scale of 5, and the painted stone.',
    params: [{ k: 'zoom', label: 'Scale', min: 1.5, max: 8, step: 0.25, v: 5.5, unit: '×' }, { k: 'pic', label: 'Picture', type: 'select', options: PICTURES, v: PICTURES[0] }, { k: 'drift', label: 'Slow camera', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) { S.t += dt; S.shift = I.mouse.down ? (I.mouse.x - 320) / 26 : null; },
    draw(ctx, S, P, W, H) {
      const z = P.zoom, tex = picture(P.pic), art = P.pic === PICTURES[0], shift = S.shift ?? (P.drift ? Math.sin(S.t * 0.55) * 9 : 0);
      const left = COLS / 2 - 23 * z + shift, top = ROWS / 2 - 22.5 * z, whole = Math.max(1, Math.floor(z));
      const edge = (k) => Math.ceil(left + k * z - 0.5), widths = [...new Set(Array.from({ length: 16 }, (_, k) => edge(k + 16) - edge(k + 15)))].sort(), even = widths.length === 1;
      U.clear(ctx, H);
      U.pair(ctx, H, [
        { label: 'Nearest', good: art && even, verdict: !art ? 'big hard blocks' : even ? 'every square the same' : `squares ${widths.join(' or ')} wide`, caption: art ? (even ? `At ${z}× every square of the drawing gets the same number of pixels.` : `Sharp, but at ${z}× some squares get more pixels than others.`) : 'Soft paint turns into a mosaic that the artist never made.' },
        { label: 'Bilinear', good: !art, verdict: art ? 'the drawing is blurred' : 'soft, as it was painted', caption: art ? 'It blends the four nearest squares, so every outline turns into fog.' : 'Blending hides the squares, which suits a picture without hard edges.' },
        { label: 'Both', good: art, verdict: art ? `edges soft for ${(z / whole).toFixed(1)} px` : 'blocks again', caption: `Enlarged ${whole} times with nearest, and only the rest is blended.` },
      ], (c, w, t, b, i) => { show(screens[i], tex, i, z, left, top); c.imageSmoothingEnabled = false; c.drawImage(screens[i], 0, t, COLS * DOT + 2, ROWS * DOT); });

    },
  });
})();
