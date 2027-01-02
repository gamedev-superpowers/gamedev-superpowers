// A boss beetle seen from above. Without references it is the beetle everybody draws. Each reference answers one
// question, and changes only that part of the design.
// needs: illus
(() => {
  const { U, define, toggle } = ArtKit, { css, mix } = U;
  const { curve, oval, rect, tube, form, fill, ink, inside, glow, grain, vignette } = Illus;
  function beetle(c, x, y, s, r) {
    c.save(); c.translate(x, y); c.scale(s, s);
    const base = r.color ? [0.28, 0.08, 262] : [0.58, 0.2, 28], low = r.color ? [0.17, 0.06, 270] : [0.44, 0.17, 24], head = r.color ? [0.22, 0.06, 265] : [0.22, 0.02, 30], headS = r.color ? [0.13, 0.04, 270] : [0.14, 0.015, 30], leg = r.color ? [0.25, 0.06, 262] : [0.2, 0.02, 30], mark = r.color ? [0.84, 0.17, 88] : [0.17, 0.02, 30], rim = r.light ? [0.82, 0.17, 55] : null;
    // The forge is at the lower right, so the shadow side is at the upper left.
    const put = (p, a, b, k = 1, o = {}) => form(c, p, r.light ? mix(a, [0.5, 0.16, 45], 0.12) : a, r.light ? { shade: mix(b, [0.12, 0.05, 280], 0.5), dx: 7 * k, dy: 8 * k, rim, rimW: 2.2, ...o } : { shade: null, ...o });
    c.fillStyle = css([0.06, 0.03, 290], r.light ? 0.6 : 0.3); c.beginPath(); c.ellipse(r.light ? -16 : 0, r.light ? -4 : 8, r.shape ? 84 : 78, r.shape ? 112 : 84, 0, 0, 7); c.fill();
    if (r.shape) {
      for (const d of [-1, 1]) for (const [a, b, e, f, g, h] of [[40, -42, 92, -82, 120, -122], [46, 0, 106, -8, 138, 22], [40, 42, 88, 82, 104, 132]]) { put(tube([[d * a, b, 9], [d * e, f, 7.5]]), leg, headS, 0.4); put(tube([[d * e, f, 7], [d * g, h, 3.5]]), leg, headS, 0.35); put(tube([[d * g, h, 3], [d * (g + 9), h + (h < 0 ? -11 : 10), 1.6]]), leg, headS, 0.2); for (const t of [0.35, 0.65]) fill(c, curve([[d * (e + (g - e) * t), f + (h - f) * t - 3, 1], [d * (e + (g - e) * t + 9), f + (h - f) * t - 5, 1], [d * (e + (g - e) * t), f + (h - f) * t + 4, 1]], { t: 0 }), leg); }
      for (const d of [-1, 1]) put(curve([[d * 12, -92, 1], [d * 34, -98], [d * 56, -122], [d * 60, -154], [d * 42, -186, 1], [d * 46, -158], [d * 38, -148], [d * 26, -152, 1], [d * 34, -136], [d * 28, -118], [d * 10, -106]]), head, headS, 0.55);
      put(curve([[-36, -82], [-34, -104], [0, -112], [34, -104], [36, -82], [0, -74]]), head, headS, 0.8); for (const d of [-1, 1]) put(oval(d * 34, -94, 6.5), mark, mix(mark, low, 0.5), 0.3);
      put(curve([[-52, -74], [0, -82], [52, -74], [60, -44], [44, -26], [0, -20], [-44, -26], [-60, -44]]), base, low, 1);
      for (const d of [-1, 1]) put(curve([[d * 1.5, -20, 1], [d * 44, -24], [d * 58, 14], [d * 50, 68], [d * 26, 104], [d * 1.5, 116, 1]]), base, low, 1.1);
    } else {
      for (const d of [-1, 1]) for (const a of [-44, 0, 44]) ink(c, curve([[d * 52, a * 0.8], [d * 84, a * 1.25 - 8], [d * 96, a * 1.5 + 8]], { close: false }), leg, 7);
      for (const d of [-1, 1]) { ink(c, curve([[d * 8, -84], [d * 22, -104], [d * 36, -108]], { close: false }), leg, 4); fill(c, oval(d * 37, -108, 5), leg); }
      put(oval(0, -66, 34, 28), head, headS, 0.8); for (const d of [-1, 1]) { fill(c, oval(d * 14, -76, 8), [0.97, 0, 0]); fill(c, oval(d * 14, -78, 4), [0.1, 0, 0]); } put(oval(0, 8, 70, 72), base, low, 1.2); ink(c, curve([[0, -62], [0, 80]], { close: false, t: 0 }), head, 4);
    }
    const shell = r.shape ? curve([[0, -22, 1], [44, -24], [58, 14], [50, 68], [26, 104], [0, 116], [-26, 104], [-50, 68], [-58, 14], [-44, -24]]) : oval(0, 8, 70, 72);
    // markings: round dots from memory, or the broken bands of a poison frog
    inside(c, shell, () => { if (r.color) for (const d of [-1, 1]) for (const [a, b, w, q] of [[30, -4, 19, 8], [24, 26, 12, 10], [42, 44, 15, 8], [20, 66, 15, 9], [30, 92, 10, 6]]) fill(c, curve([[d * (a - w), b - q * 0.3], [d * a, b - q], [d * (a + w), b + q * 0.4], [d * (a + w * 0.3), b + q], [d * (a - w * 0.5), b + q * 0.6]]), r.light ? mix(mark, [0.5, 0.16, 45], d < 0 ? 0.38 : 0.08) : mark); else for (const d of [-1, 1]) for (const [a, b, q] of [[30, -24, 12], [40, 16, 11], [22, 48, 11]]) fill(c, oval(d * a, b, q), mark); });
    if (r.surface) {
      inside(c, shell, () => { const R = U.rng(8); for (const t of r.shape ? [12, 46, 78] : [-20, 14, 46]) { ink(c, curve([[-70, t - 9], [0, t + 5], [70, t - 9]], { close: false }), low, 4.5); ink(c, curve([[-70, t - 5.5], [0, t + 8.5], [70, t - 5.5]], { close: false }), mix(base, [0.9, 0.03, 80], 0.45), 1.6); for (const d of [-1, 1]) for (const a of [14, 38]) { fill(c, oval(d * a, t - 4 - a * 0.13, 3.2), mix(base, [0.85, 0.05, 80], 0.55)); fill(c, oval(d * a + 1, t - 3 - a * 0.13, 1.7), low); } } for (let i = 0; i < 46; i++) { const a = -62 + R() * 124, b = -30 + R() * 150; if (U.noise(a / 20, b / 20, 4) > 0.5) fill(c, oval(a, b, 1 + R() * 4, 1 + R() * 2.5, R() * 3), [0.5, 0.11, 48], 0.75); } for (let i = 0; i < 9; i++) { const a = -50 + R() * 100, b = -20 + R() * 110; U.line(c, a, b, a + 8 + R() * 9, b - 5 - R() * 5, css([0.84, 0.03, 80], 0.55), 1.2); } });
      if (r.shape) { ink(c, curve([[-50, -50], [0, -42], [50, -50]], { close: false }), low, 4); for (const a of [-40, -20, 0, 20, 40]) fill(c, oval(a, -62 + Math.abs(a) * 0.08, 3), mix(base, [0.85, 0.05, 80], 0.55)); ink(c, curve([[0, -20], [0, 114]], { close: false, t: 0 }), low, 3.5); }
    } else if (r.shape) ink(c, curve([[0, -20], [0, 114]], { close: false, t: 0 }), low, 3);
    c.restore();
  }
  // The four studies: each shows only what it was collected for.
  const CARD = {
    shape: ['outline of a stag beetle', (c) => { fill(c, rect(-60, -40, 120, 80), [0.9, 0.02, 90]); c.scale(0.235, 0.235); c.translate(0, 26); const k = [0.25, 0.02, 60]; for (const d of [-1, 1]) { fill(c, curve([[d * 12, -92, 1], [d * 34, -98], [d * 56, -122], [d * 60, -154], [d * 42, -186, 1], [d * 46, -158], [d * 26, -152, 1], [d * 28, -118], [d * 10, -106]]), k); for (const [a, b, e, f, g, h] of [[40, -42, 92, -82, 120, -122], [46, 0, 106, -8, 138, 22], [40, 42, 88, 82, 104, 132]]) fill(c, tube([[d * a, b, 9], [d * e, f, 7], [d * g, h, 3]]), k); } fill(c, curve([[-36, -104], [36, -104], [60, -44], [46, -24], [58, 14], [50, 68], [26, 104], [0, 116], [-26, 104], [-50, 68], [-58, 14], [-46, -24], [-60, -44]]), k); }],
    surface: ['plates of old armor', (c) => { fill(c, rect(-60, -40, 120, 80), [0.42, 0.02, 250]); for (let i = 0; i < 3; i++) { form(c, curve([[-50 + i * 4, 32 - i * 20], [-46 + i * 7, 2 - i * 17], [0, -16 - i * 9], [46 - i * 7, 2 - i * 17], [50 - i * 4, 32 - i * 20], [0, 18 - i * 15]]), [0.66, 0.02, 240], { shade: [0.43, 0.03, 260], dx: -9, dy: -5, line: [0.25, 0.02, 260], lw: 1.2 }); for (const a of [-32, -11, 11, 32]) fill(c, oval(a, 9 - i * 16 + Math.abs(a) * 0.14, 2.2), [0.86, 0.02, 230]); } for (const [a, b, q] of [[-32, 18, 7], [20, 22, 9], [30, -2, 5]]) fill(c, oval(a, b, q, q * 0.5, 0.4), [0.5, 0.12, 48], 0.85); }],
    color: ['skin of a poison frog', (c) => { fill(c, rect(-60, -40, 120, 80), [0.27, 0.08, 262]); for (const [a, b, w, q] of [[-42, -22, 15, 9], [-10, -28, 13, 8], [26, -24, 19, 9], [-24, 0, 21, 9], [16, 4, 13, 10], [46, 2, 12, 9], [-44, 24, 14, 9], [-6, 28, 19, 8], [34, 28, 14, 8]]) fill(c, curve([[a - w, b - q * 0.3], [a, b - q], [a + w, b + q * 0.4], [a + w * 0.3, b + q], [a - w * 0.5, b + q * 0.6]]), [0.84, 0.17, 88]); ink(c, curve([[-60, -34], [0, -38], [60, -32]], { close: false }), [0.6, 0.1, 235], 2.5, 0.7); }],
    light: ['a forge at night', (c) => { fill(c, rect(-60, -40, 120, 80), [0.15, 0.05, 285]); glow(c, 42, 24, 84, [0.76, 0.19, 50], 1); form(c, rect(-16, -18, 24, 58, 2), [0.28, 0.06, 300], { shade: [0.13, 0.04, 285], dx: 8, dy: 3, rim: [0.84, 0.17, 55], rimW: 2.4 }); fill(c, curve([[28, 40, 1], [33, 20], [39, 28], [44, 6], [50, 26], [55, 18], [60, 40, 1]]), [0.93, 0.15, 80]); }],
  };
  const KEYS = ['shape', 'surface', 'color', 'light'];
  define('studying-references', {
    hint: 'Switch one reference off and see which part of the boss turns into a guess again.',
    h: 374, params: [toggle('shape', 'Shape', true), toggle('surface', 'Surface', true), toggle('color', 'Color', true), toggle('light', 'Light', true)],
    note: (P) => { const n = KEYS.filter((k) => P[k]).length; return n === 0 ? 'No references: a red ball with black dots. It is the sign for a beetle, and everybody has drawn it.' : n === 4 ? 'Four sources, one question each. The result looks like none of them, and nothing in it is a guess.' : `${n} of 4 questions answered. Still from memory: ${KEYS.filter((k) => !P[k]).join(', ')}.`; },
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.24, 0.03, 290]); c.fillRect(0, 0, W, h); const X = 262;
      c.save(); c.beginPath(); c.rect(X, 0, W - X, h); c.clip(); c.fillStyle = css([0.34, 0.03, 300]); c.fillRect(X, 0, W, h); for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) fill(c, rect(X + i * 62 - (j % 2) * 30 + 2, j * 58 - 8, 58, 54, 4), [0.37 + U.hash(i, j, 2) * 0.05, 0.035, 300 + U.hash(i, j) * 20]);
      if (P.light) { c.fillStyle = css([0.1, 0.05, 285], 0.62); c.fillRect(X, 0, W, h); glow(c, W - 24, h - 18, 360, [0.72, 0.19, 48], 0.85); }
      beetle(c, X + 189, h / 2 + 22, 1.02, P); if (P.light) { glow(c, W - 24, h - 18, 210, [0.75, 0.19, 50], 0.35); vignette(c, W, h, 0.3); } c.restore();
      KEYS.forEach((k, i) => { const x = 68 + (i % 2) * 125, y = 56 + (i > 1 ? 1 : 0) * 184, on = P[k]; c.save(); c.translate(x, y + 4); c.rotate([-0.03, 0.025, 0.02, -0.02][i]); fill(c, rect(-57, -46, 117, 150), [0.1, 0.03, 290], 0.5); fill(c, rect(-60, -50, 117, 150), [0.95, 0.012, 85]); c.save(); c.translate(-1.5, 0); c.scale(0.9, 0.9); c.beginPath(); c.rect(-60, -46, 120, 92); c.clip(); c.scale(1, 1.15); CARD[k][1](c); c.restore(); if (!on) { c.fillStyle = 'rgba(240,236,228,.84)'; c.fillRect(-56, -42, 109, 84); } U.text(c, { shape: 'Shape', surface: 'Surface', color: 'Color', light: 'Light' }[k], -52, 61, { size: 14, w: 700, color: on ? '#2b2530' : '#a39c94' }); const words = CARD[k][0].split(' '), cut = Math.ceil(words.length / 2); [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].forEach((s, j) => U.text(c, on ? s : j ? '' : 'from memory', -52, 77 + j * 15, { size: 12, color: on ? '#6b6168' : '#b5563c' })); c.restore(); });
      fill(c, rect(X - 2, 0, 4, h), [0.16, 0.03, 290]); grain(c, W, h, 0.06);
    },
  });
})();
