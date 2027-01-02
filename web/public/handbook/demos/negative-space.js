// Negative space. Store art for a game about a courier on a glacier. The courier never changes. Only what stands around her does.
// needs: easel
(() => {
  const { K, define, range, toggle, pair, grain } = window.Easel, { css, grad } = K;
  const SNOW = [0.955, 0.016, 220], SKY = [0.80, 0.055, 225];
  function courier(c, x, y, s, flat) {
    c.save(); c.translate(x, y); c.scale(s, s); const f = (col) => flat || css(col), red = [0.60, 0.215, 28], deep = [0.44, 0.17, 24];
    K.spline(c, [[-6, -96], [26, -92], [74, -104], [120, -86], [150, -96], [136, -76], [104, -70], [64, -82], [18, -76], [-4, -80]], { fill: f(deep), tension: 0.5 });
    window.Easel.band(c, [[6, -34, 8], [14, -16, 6.5], [20, 0, 5]], f([0.25, 0.04, 260])); window.Easel.band(c, [[-6, -34, 8], [-14, -17, 6.5], [-24, -2, 5]], f([0.32, 0.045, 255])); K.poly(c, [[-31, 1], [-16, 1], [-18, -7], [-27, -7]], f([0.25, 0.04, 260])); K.poly(c, [[13, 2], [29, 2], [26, -6], [16, -6]], f([0.2, 0.04, 260]));
    c.fillStyle = f([0.62, 0.10, 65]); c.beginPath(); c.roundRect(10, -88, 27, 40, 6); c.fill(); c.fillStyle = f([0.78, 0.09, 75]); c.beginPath(); c.roundRect(9, -96, 29, 11, 5); c.fill();
    K.spline(c, [[-12, -92], [10, -92], [22, -58], [26, -24], [0, -30], [-20, -24], [-18, -58]], { fill: f(red), tension: 0.38 }); K.spline(c, [[2, -92], [10, -92], [22, -58], [26, -24], [8, -28], [8, -60]], { fill: f(deep), tension: 0.38 });
    K.line(c, -40, 2, -28, -88, f([0.35, 0.06, 50]), 3.4); window.Easel.band(c, [[-8, -78, 6], [-20, -66, 5], [-30, -62, 4]], f(red)); K.spline(c, [[-16, -98], [-14, -116], [0, -124], [13, -114], [12, -94], [-2, -88]], { fill: f(red), tension: 0.5 }); K.spline(c, [[-16, -98], [-15, -109], [-7, -112], [-4, -102], [-8, -94]], { fill: f([0.82, 0.07, 60]), tension: 0.5 }); K.poly(c, [[2, -122], [17, -130], [12, -112]], f(deep)); c.restore();
  }
  const conifer = (c, x, y, s, col) => K.poly(c, [[x, y - s], [x + s * 0.2, y - s * 0.55], [x + s * 0.11, y - s * 0.55], [x + s * 0.28, y - s * 0.12], [x + s * 0.04, y - s * 0.12], [x + s * 0.04, y], [x - s * 0.04, y], [x - s * 0.04, y - s * 0.12], [x - s * 0.28, y - s * 0.12], [x - s * 0.11, y - s * 0.55], [x - s * 0.2, y - s * 0.55]], css(col));
  // Everything that somebody added because a corner looked empty, in the order it was added.
  const EXTRAS = [
    (c) => { for (const [x, y, s] of [[22, 250, 150], [64, 262, 110], [300, 258, 130]]) conifer(c, x, y, s, [0.42, 0.07, 190]); },
    (c) => { K.circle(c, 268, 50, 27, css([0.93, 0.11, 88])); for (const [x, y] of [[60, 44], [96, 36], [128, 52]]) K.circle(c, x, y, 17, css([0.985, 0.01, 220])); },
    (c) => { K.poly(c, [[196, 250], [196, 212], [222, 190], [248, 212], [248, 250]], css([0.48, 0.10, 45])); K.poly(c, [[188, 216], [222, 184], [256, 216]], css([0.97, 0.01, 220])); c.fillStyle = css([0.87, 0.15, 85]); c.fillRect(212, 220, 16, 16); },
    (c) => { for (const [x, y, s] of [[262, 296, 1], [292, 316, 1.2]]) { K.spline(c, [[x - 22 * s, y], [x - 16 * s, y - 20 * s], [x + 8 * s, y - 22 * s], [x + 22 * s, y - 32 * s], [x + 28 * s, y - 20 * s], [x + 18 * s, y - 12 * s], [x + 16 * s, y]], { fill: css([0.50, 0.035, 250]), tension: 0.4 }); K.circle(c, x + 21 * s, y - 24 * s, 2, css([0.9, 0.18, 90])); } },
    (c) => { const g = K.rng(9); for (let i = 0; i < 60; i++) K.circle(c, g() * 320, g() * 360, 1 + g() * 2.6, 'rgba(255,255,255,.95)'); },
    (c) => { c.save(); c.translate(52, 124); c.rotate(-0.16); K.circle(c, 0, 0, 34, css([0.84, 0.17, 92])); K.text(c, 'NEW', 0, -2, { align: 'center', size: 15, w: 800, color: '#3a2200' }); K.text(c, '40 quests', 0, 13, { align: 'center', size: 11, w: 700, color: '#3a2200' }); c.restore(); },
    (c) => { c.fillStyle = css([0.62, 0.2, 330]); c.beginPath(); c.roundRect(204, 120, 106, 26, 4); c.fill(); K.text(c, 'Open world!', 257, 138, { align: 'center', size: 13, w: 800, color: '#fff' }); },
  ];
  define('negative-space', {
    hint: 'Nothing about the courier changes. Add things to your picture one by one and say when she stops being the subject. Then show the empty part as a shape: it is the largest thing you designed.',
    h: 440, params: [range('n', 'Things added to fill the corners', 0, 0, 7, 1), range('x', 'Where she stands', 0.72, 0.18, 0.82), toggle('e', 'Show the empty part as a shape')],
    draw(c, P, H) {
      const middle = Math.abs(P.x - 0.5) < 0.08, n = Math.round(P.n);
      pair(c, H, [
        { label: 'Every corner filled', good: false, verdict: '7 things ask for your eye', caption: 'Each addition was fine by itself. Together they hide her.' },
        { label: 'Empty on purpose', good: n < 2 && !middle, verdict: n ? `${n} ${n === 1 ? 'thing' : 'things'} beside her` : middle ? 'The same gap on both sides' : 'Alone with a long way to go', caption: n > 1 ? 'The long way ahead of her is gone, and with it the story.' : middle ? 'With equal gaps the space has no direction. She could be standing still.' : 'The space in front of her is the road, and it makes her small and stubborn.' },
      ], (g, w, top, base, i) => {
        const h = base - top, k = i ? n : 7, x = w * (i ? P.x : 0.56), y = 300, ridge = (q) => 236 - K.fbm(q / 95, 3, 7) * 60 + q * 0.06; g.save(); g.translate(0, top);
        if (P.e) {
          const s = window.Easel.sheet(g, w, h, (q) => { q.fillStyle = css([0.62, 0.15, 255]); q.fillRect(0, 0, w, h); if (k) { const o = window.Easel.sheet(q, w, h, (r) => EXTRAS.slice(0, k).forEach((f) => f(r))), r = o.getContext('2d'); r.globalCompositeOperation = 'source-in'; r.fillStyle = '#fff'; r.fillRect(0, 0, w, h); q.drawImage(o, 0, 0, w, h); } courier(q, x, y, 1.0, '#ffffff'); }); g.drawImage(s, 0, 0, w, h);
        } else {
          g.fillStyle = grad(g, 0, 0, 0, 250, [[0, css([0.66, 0.085, 235])], [1, css([0.90, 0.035, 205])]]); g.fillRect(0, 0, w, h); g.beginPath(); g.moveTo(0, h); for (let q = 0; q <= w; q += 4) g.lineTo(q, ridge(q) - 40 + Math.sin(q / 23) * 5); g.lineTo(w, h); g.fillStyle = css(K.mix(SKY, SNOW, 0.45)); g.fill(); g.beginPath(); g.moveTo(0, h); for (let q = 0; q <= w; q += 4) g.lineTo(q, 270 + Math.sin(q / 90 + 1) * 12); g.lineTo(w, h); g.fillStyle = grad(g, 0, 250, 0, h, [[0, css(SNOW)], [1, css([0.86, 0.045, 230])]]); g.fill();
          EXTRAS.slice(0, k).forEach((f) => f(g)); g.fillStyle = css([0.62, 0.08, 245], 0.45); g.beginPath(); g.ellipse(x + 34, y + 4, 62, 5, 0.02, 0, 7); g.fill(); for (let q = 0; q < 9; q++) { g.fillStyle = css([0.72, 0.06, 240], 0.8 - q * 0.07); g.beginPath(); g.ellipse(x + 44 + q * 22, y + 6 + (q % 2) * 5 + q * 1.6, 5.5, 2.4, 0, 0, 7); g.fill(); } courier(g, x, y, 1.0); grain(g, w, h, 0.03);
        }
        K.text(g, 'LAST LETTER', 20, h - 18, { size: 21, w: 800, color: P.e ? '#fff' : css([0.30, 0.06, 245]) }); g.restore();
      });
    },
  });
})();
