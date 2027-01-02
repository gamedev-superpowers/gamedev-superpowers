// A side-scroller with more than a kilometer in it. Every layer is painted in the same stone and the same green. The air in
// front of it does the rest: a share of 1 - exp(-density * distance) of each color is replaced by the color of the air,
// mixed in linear light. Left of the line there is no air.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp } = U;
  const H = 420, W = 640, WIDE = 820, PLAY = 15;
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  const hex = (s) => { const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => lin(v / 255)); };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), css = (c, a = 1) => `rgba(${c.map((v) => Math.round(gam(clamp(v, 0, 1)) * 255)).join()},${a})`;
  const TIMES = { Noon: { air: '#bfe0ea', high: '#6fb1d8', sun: null }, Sunset: { air: '#f5b98a', high: '#8a7fb5', sun: '#fff0c8' }, Rain: { air: '#a7b2b6', high: '#8b979e', sun: null } };
  // The same paint for all layers: [in the light, in the shade].
  const PAINT = { stone: ['#d3b88c', '#5d5650'], leaf: ['#5f9140', '#1c4430'], dark: ['#3b3a3c', '#1d1f24'], water: ['#eaf6f4', '#b9d8dc'], grass: ['#8fc04a', '#3f7a3a'] };
  const share = (a, far) => 1 - Math.exp(-a * 0.0042 * far);

  // ---- shapes; p(name, t) is the paint after the air, t from shade (0) to light (1) ----
  const poly = (c, pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  // A block lit from the right: light front, dark left side.
  function tower(c, p, x, y, w, h, { side = 0.3, lines = 0, taper = 0.06 } = {}) {
    const t = w * taper; poly(c, [[x, y], [x + t, y - h], [x + w - t, y - h], [x + w, y]], p('stone', 0.86)); poly(c, [[x, y], [x + t, y - h], [x + t + w * side, y - h], [x + w * side, y]], p('stone', 0.12));
    for (let i = 1; i <= lines; i++) { const yy = y - (h * i) / (lines + 1); c.fillStyle = p('stone', 0.45); c.fillRect(x + w * side * 0.9, yy, w * (1 - side) * 0.96, Math.max(1, h * 0.008)); }
  }
  function crown(c, x, y, r, p, rng) { for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { const a = rng() * 6.283, d = Math.sqrt(rng()) * r * 0.8; U.circle(c, x + Math.cos(a) * d + k * r * 0.12, y + Math.sin(a) * d * 0.62 - k * r * 0.18, r * (0.44 - k * 0.1), p('leaf', [0.05, 0.45, 0.95][k])); } }
  function tree(c, x, y, s, p, rng) { c.strokeStyle = p('dark', 0.4); c.lineWidth = s * 0.07; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.1, y - s * 0.4, x + s * 0.02, y - s * 0.7); c.stroke(); crown(c, x + s * 0.03, y - s * 0.82, s * 0.38, p, rng); }
  function vines(c, x, y, w, p, rng, long) { for (let i = 0; i < w / 5; i++) { const X = x + rng() * w, l = long * (0.3 + rng() * 0.7); c.strokeStyle = p('leaf', rng()); c.lineWidth = 1.6; c.beginPath(); c.moveTo(X, y - 1); c.quadraticCurveTo(X + 3, y + l * 0.5, X - 1, y + l); c.stroke(); } }
  const LAYERS = [
    { far: 1400, move: 0.04, draw(c, p, rng) { for (let i = 0; i < 13; i++) { const x = i * 66 - 20 + rng() * 26, h = 110 + rng() * 120, w = 34 + rng() * 34; poly(c, [[x - w * 0.15, 330], [x + w * 0.08, 330 - h * 0.7], [x + w * 0.3, 330 - h], [x + w * 0.62, 330 - h * 0.97], [x + w * 0.95, 330 - h * 0.62], [x + w * 1.1, 330]], p('stone', 0.8)); poly(c, [[x - w * 0.15, 330], [x + w * 0.08, 330 - h * 0.7], [x + w * 0.3, 330 - h], [x + w * 0.42, 330 - h * 0.6], [x + w * 0.3, 330]], p('stone', 0.1)); for (let k = 0; k < 5; k++) U.circle(c, x + w * (0.3 + rng() * 0.4), 332 - h - rng() * 3, w * 0.13, p('leaf', rng())); } } },
    { far: 600, move: 0.09, draw(c, p) { // a guardian as tall as a tower, hands on its sword
      const x = 470, y = 352, s = 1.12, q = (pts, name, t) => poly(c, pts.map(([a, b]) => [x + a * s, y + b * s]), p(name, t));
      q([[-62, 20], [-50, -122], [-34, -158], [34, -158], [50, -122], [64, 20]], 'stone', 0.8); q([[-62, 20], [-50, -122], [-34, -158], [-6, -158], [-14, -100], [-20, 20]], 'stone', 0.1);
      q([[-74, -112], [-62, -154], [-34, -166], [-30, -128], [-58, -92]], 'stone', 0.2); q([[74, -112], [62, -154], [34, -166], [30, -128], [58, -92]], 'stone', 1);
      q([[-58, -98], [-74, -112], [-40, -70], [-8, -72], [-8, -86], [-34, -86]], 'stone', 0.25); q([[58, -98], [74, -112], [40, -70], [8, -72], [8, -86], [34, -86]], 'stone', 0.95);
      q([[-20, -160], [-24, -192], [-14, -210], [14, -210], [24, -192], [20, -160]], 'stone', 0.85); q([[-20, -160], [-24, -192], [-14, -210], [-3, -210], [-5, -160]], 'stone', 0.12); q([[-26, -196], [-10, -236], [-4, -208], [4, -208], [10, -236], [26, -196]], 'stone', 0.55); q([[-16, -188], [16, -188], [15, -182], [3, -181], [2, -168], [-2, -168], [-3, -181], [-15, -182]], 'dark', 0.1);
      q([[-5, -74], [5, -74], [6, 20], [-6, 20]], 'stone', 0.55); q([[-22, -66], [22, -66], [22, -60], [-22, -60]], 'stone', 0.4); const rng = U.rng(4); for (const [a, b, r] of [[-60, -150, 13], [52, -158, 11], [66, -116, 9], [-40, 2, 20], [40, 6, 22]]) crown(c, x + a * s, y + b * s, r, p, rng);
      for (const [a, h] of [[40, 150], [96, 96], [215, 128], [700, 140], [760, 90]]) tower(c, p, a, 350, 42, h, { side: 0.4, lines: 2, taper: 0.1 }); } },
    { far: 220, move: 0.18, draw(c, p, rng) { // a broken aqueduct and a waterfall
      c.fillStyle = p('stone', 0.84); c.fillRect(-10, 196, 420, 20); c.fillStyle = p('stone', 0.3); c.fillRect(-10, 214, 420, 4);
      for (let i = 0; i < 6; i++) { const x = -20 + i * 72; c.fillStyle = p('stone', 0.84); c.beginPath(); c.moveTo(x, 214); c.lineTo(x + 72, 214); c.lineTo(x + 72, 262); c.arc(x + 36, 262, 25, 0, Math.PI, true); c.lineTo(x, 262); c.fill(); tower(c, p, x - 11, 424, 22, 164, { side: 0.36, lines: 3, taper: 0 }); c.strokeStyle = p('stone', 0.15); c.lineWidth = 3; c.beginPath(); c.arc(x + 36, 262, 25, Math.PI, Math.PI * 1.55); c.stroke(); }
      poly(c, [[400, 196], [424, 204], [412, 218], [432, 232], [404, 240]], p('stone', 0.6)); vines(c, 0, 218, 400, p, rng, 34); crown(c, 96, 190, 17, p, rng); crown(c, 300, 190, 22, p, rng);
      poly(c, [[560, 424], [566, 246], [600, 214], [690, 206], [840, 232], [840, 424]], p('stone', 0.75)); poly(c, [[560, 424], [566, 246], [600, 214], [616, 260], [606, 424]], p('stone', 0.1)); for (let i = 0; i < 7; i++) { c.fillStyle = p('water', i % 2 ? 1 : 0.2); c.fillRect(664 + i * 5, 208, 5, 216); } for (let i = 0; i < 9; i++) crown(c, 590 + i * 30, 212 + (i % 3) * 5, 15, p, rng); } },
    { far: 70, move: 0.36, draw(c, p, rng) { // temples with windows
      for (const [x, w, h, n] of [[10, 74, 170, 2], [300, 92, 128, 3], [640, 110, 196, 3]]) { tower(c, p, x, 420, w, h, { side: 0.28, lines: 4, taper: 0.03 }); tower(c, p, x + w * 0.16, 420 - h, w * 0.68, 26, { side: 0.28 }); poly(c, [[x + w * 0.08, 394 - h], [x + w * 0.5, 364 - h], [x + w * 0.92, 394 - h]], p('stone', 0.55)); for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { c.fillStyle = p('dark', 0); c.beginPath(); const a = x + w * (0.4 + (i * 0.56) / n), b = 420 - h * (0.78 - k * 0.38); c.roundRect(a, b, 10, 24, [5, 5, 0, 0]); c.fill(); } vines(c, x + 4, 421 - h, w - 8, p, rng, 54); }
      for (const [x, s] of [[130, 120], [214, 88], [440, 100], [540, 132], [790, 120]]) tree(c, x, 424, s, p, rng); } },
    { far: PLAY, move: 1, draw(c, p, rng) { // where the game is played
      for (const [x, y, w] of [[-20, 346, 250], [330, 318, 130], [560, 346, 300]]) {
        c.fillStyle = p('stone', 0.8); c.beginPath(); c.roundRect(x, y, w, 120, 6); c.fill(); c.fillStyle = p('stone', 0.05); c.fillRect(x, y + 34, w, 90);
        for (let i = 0; i < w / 34; i++) { c.fillStyle = p('stone', 0.55 + 0.4 * rng()); c.beginPath(); c.roundRect(x + 2 + i * 34, y + 12, 31, 20, 3); c.fill(); }
        c.fillStyle = p('grass', 0.15); c.beginPath(); c.roundRect(x - 4, y - 4, w + 8, 15, 6); c.fill(); c.fillStyle = p('grass', 1); c.beginPath(); c.roundRect(x - 4, y - 6, w + 8, 9, 5); c.fill();
        for (let i = 0; i < w / 7; i++) { const X = x + rng() * w; poly(c, [[X - 2, y - 3], [X + rng() * 6 - 3, y - 10 - rng() * 5], [X + 2, y - 3]], p('grass', rng())); } vines(c, x + 4, y + 9, w - 8, p, rng, 26);
      } } },
    { far: 3, move: 1.5, draw(c, p) { const leafy = (x, y, a, s) => { c.save(); c.translate(x, y); c.rotate(a); for (let i = 0; i < 9; i++) for (const d of [-1, 1]) { const t = i / 9; c.fillStyle = p('dark', 0.1 + 0.25 * t); c.beginPath(); c.ellipse(s * t, d * s * 0.13 * (1 - t * 0.5), s * 0.16 * (1 - t * 0.55), s * 0.042, d * 0.75, 0, 7); c.fill(); } c.restore(); }; leafy(-16, 430, -1.15, 170); leafy(-30, 400, -0.6, 150); leafy(660, 440, -2.1, 190); leafy(690, 400, -2.6, 150); leafy(-20, -12, 0.55, 130); leafy(30, -26, 1.0, 110); } },
  ];
  function paint(time, a) {
    const air = hex(TIMES[time].air);
    return LAYERS.map((layer, i) => {
      const cv = document.createElement('canvas'), k = 1.5; cv.width = WIDE * k; cv.height = H * k; const c = cv.getContext('2d'); c.scale(k, k); const s = share(a, layer.far), dim = time === 'Rain' ? 0.62 : 1, warm = time === 'Sunset' ? [1.05, 0.72, 0.52] : [1, 1, 1];
      layer.draw(c, (name, t) => css(mix(mix(hex(PAINT[name][1]), hex(PAINT[name][0]).map((v, n) => v * warm[n]), t).map((v) => v * dim), air, s)), U.rng(31 + i * 7)); return cv;
    });
  }
  const kept = new Map(), layers = (time, a) => { const key = `${time}${a}`; if (!kept.has(key)) { if (kept.size > 8) kept.delete(kept.keys().next().value); kept.set(key, paint(time, a)); } return kept.get(key); };
  function picture(c, P, S, a) {
    const T = TIMES[P.p], g = c.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, T.high); g.addColorStop(1, T.air); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (T.sun) { const s = c.createRadialGradient(300, 200, 10, 300, 200, 210); s.addColorStop(0, '#fff2cfee'); s.addColorStop(0.12, '#ffe2a8aa'); s.addColorStop(1, '#ffd69a00'); c.fillStyle = s; c.fillRect(0, 0, W, H); U.circle(c, 300, 200, 20, '#fff6dd'); }
    layers(P.p, a).forEach((cv, i) => { c.drawImage(cv, -20 - S.pan * LAYERS[i].move, 0, WIDE, H); if (LAYERS[i].far === PLAY) U.hero(c, 375 - S.pan, 313, { h: 54, face: 1 }); });
  }
  define('atmospheric-perspective', {
    h: H,
    params: [{ k: 'a', label: 'Air', min: 0, max: 2, step: 0.05, v: 0.75 }, { k: 'x', label: 'Line between the two', min: 0, max: 100, step: 1, v: 38, unit: '%' }, { k: 'p', label: 'Weather', type: 'select', options: Object.keys(TIMES), v: 'Noon' }, { k: 'v', label: 'Gray, to check the values', type: 'bool', v: false }],
    hint: 'Left of the line there is no air, and the statue is as strong as the ledge you can stand on. Move the line across. Then turn up the air until the far layers are gone: that is too much.',
    init: () => ({ t: 0, pan: 0 }), update(S, dt) { S.t += dt; S.pan = 34 * Math.sin(S.t * 0.25); },
    draw(ctx, S, P) {
      const line = (P.x / 100) * W; if (P.v) ctx.filter = 'grayscale(1)'; picture(ctx, P, S, P.a);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, line, H); ctx.clip(); picture(ctx, P, S, 0); ctx.restore(); ctx.filter = 'none';
      if (line > 1 && line < W - 1) { ctx.fillStyle = '#ffffff'; ctx.fillRect(line - 1, 0, 2, H); }
      if (line > 90) U.tag(ctx, line - 10, 22, 'No air', C.bad, 'right'); if (line < 560) U.tag(ctx, line + 10, 22, 'With air', C.good, 'left');
      // one stone at five distances
      const far = [PLAY, 70, 220, 600, 1400], air = hex(TIMES[P.p].air), x0 = W - 5 * 52 - 10, y0 = H - 46; U.shape(ctx, x0 - 8, y0 - 8, 5 * 52 + 10, 48, C.bg); far.forEach((d, i) => { ctx.fillStyle = css(mix(hex(PAINT.stone[1]), air, share(P.a, d))); ctx.fillRect(x0 + i * 52, y0, 46, 18); U.text(ctx, d < 1000 ? `${d} m` : '1.4 km', x0 + 23 + i * 52, y0 + 33, C.mute, 10.5, 'center'); });
      U.captions = [{ caption: `The dark side of the stones has one color on the palette. At 1.4 km, ${Math.round(share(P.a, 1400) * 100)}% of what you see is air.${P.v ? '' : ' Turn on gray to see the steps without the colors.'}` }];
    },
  });
})();
