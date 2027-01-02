// A wanted poster set twice. The second one has its two typefaces swapped: the test for a pair.
// needs: lettering
(() => {
  const { U } = ArtKit, { css } = U, { put, wrap, still, pick, SANS } = Faces, pair = Demo.U.pair, H = 470, store = {};
  Faces.use('Anton', 'Alegreya', 'EB Garamond', 'Work Sans', 'Fredoka');
  const face = (family, head, body) => ({ family, head, body });
  const ANTON = face('Anton', 400, 400), ALE = face('Alegreya', 700, 400), GAR = face('"EB Garamond"', 700, 400), HOST = face(SANS, 750, 450), WORK = face('"Work Sans"', 700, 400), FRED = face('Fredoka', 600, 600);
  const PAIRS = {
    'Heavy poster face + book serif': { a: ANTON, b: ALE, good: true, says: ['Each face has a job: one calls across the street, the other is read up close.', 'Swapped, the poster breaks. You noticed at once, so both faces are needed.'] },
    'Two plain sans faces': { a: HOST, b: WORK, good: false, says: ['Two faces that are almost the same.', 'Swapped, hardly anybody would see it. One of the two is not needed.'] },
    'Two old book serifs': { a: ALE, b: GAR, good: false, says: ['Both come from the same old tradition.', 'Swapped, it looks the same with a small wobble. Keep one.'] },
    'Two loud faces': { a: ANTON, b: FRED, good: false, says: ['Both faces want to be heard first.', 'Swapped, they still argue. Contrast alone is not enough: one of them has to be quiet.'] },
    'One family, two weights': { a: ALE, b: ALE, good: true, says: ['One family: bold for the head, regular for the text.', 'There is nothing to swap, and nothing that can clash. The safest choice.'] },
  };
  function wall(c) { for (let i = 0; i < 6; i++) { const x = i * 54 - 4, L = 0.36 + ((i * 7) % 5) * 0.018; c.fillStyle = css([L, 0.06, 48]); c.fillRect(x, 0, 53, H); c.fillStyle = css([0.24, 0.04, 45]); c.fillRect(x + 52, 0, 2, H); const r = U.rng(i + 3); for (let k = 0; k < 7; k++) { const u = x + 6 + r() * 40, y = r() * H; U.spline(c, [[u, y], [u + 3, y + 40], [u - 2, y + 90]], { close: false, stroke: css([L - 0.06, 0.055, 45], 0.8), lw: 1.3 }); } } }
  function raccoon(c, x, y, s) { // the outlaw, front view, flat ink on paper
    const ink = css([0.27, 0.05, 40]), fur = css([0.63, 0.035, 62]), pale = css([0.93, 0.035, 85]); c.save(); c.translate(x, y); c.scale(s, s);
    U.spline(c, [[-44, 62], [-38, 36], [0, 26], [38, 36], [44, 62]], { fill: css([0.55, 0.15, 32]) }); for (const d of [-1, 1]) { U.circle(c, d * 27, -24, 13, ink); U.circle(c, d * 26, -22, 7, fur); }
    U.spline(c, [[0, -32], [28, -24], [41, 4], [22, 27], [0, 35], [-22, 27], [-41, 4], [-28, -24]], { fill: fur }); for (const d of [-1, 1]) { U.spline(c, [[d * 5, -2], [d * 17, -11], [d * 40, 6], [d * 25, 14], [d * 9, 10]], { fill: ink }); U.spline(c, [[d * 7, -9], [d * 18, -18], [d * 34, -7], [d * 18, -13]], { fill: pale }); U.circle(c, d * 18, 1, 4.6, pale); U.circle(c, d * 17, 1, 2.3, ink); }
    U.spline(c, [[-13, 14], [0, 7], [13, 14], [9, 28], [0, 32], [-9, 28]], { fill: pale }); U.spline(c, [[-6, 14], [0, 12], [6, 14], [0, 20]], { fill: ink }); U.line(c, 0, 20, 0, 25, ink, 1.6); U.spline(c, [[-5, 27], [0, 24], [7, 24]], { close: false, stroke: ink, lw: 1.6 });
    U.spline(c, [[-54, -23], [0, -31], [54, -23], [30, -18], [0, -24], [-30, -18]], { fill: ink }); U.spline(c, [[-27, -25], [-22, -54], [-4, -50], [0, -46], [4, -50], [22, -54], [27, -25]], { fill: ink, tension: 0.35 }); U.poly(c, [[-26, -32], [26, -32], [27, -26], [-27, -26]], css([0.55, 0.15, 32])); c.restore();
  }
  Demo.define('pairing-type', {
    asDrawn: true,
    h: H, hint: 'The right poster uses the same two typefaces with their jobs swapped. Would a player notice? If the two posters look alike, one of the faces is not needed. Step through the pairs and find the two that are worth shipping.',
    params: [pick('p', 'Pair', Object.keys(PAIRS), 'Two plain sans faces')],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const q = PAIRS[P.p];
      pair(ctx, H, [
        { label: 'as you set it', good: q.good, caption: q.says[0] },
        { label: 'the two faces swapped', good: q.good, caption: q.says[1] },
      ], (c, w, top, base, i) => {
        c.save(); c.translate(0, top); still(store, 'wall', 320, H, c, wall); c.restore();
        const [head, body] = i ? [q.b, q.a] : [q.a, q.b], ink = css([0.25, 0.05, 40]), red = css([0.5, 0.16, 30]), cx = w / 2, pw = 240, x = cx - pw / 2, y0 = top + 20, h = base - top - 40;
        c.save(); Faces.cast(c, css([0.15, 0.04, 45], 0.6), 10, 5); U.poly(c, [[x + 2, y0], [x + 90, y0 + 3], [x + pw, y0 - 1], [x + pw - 2, y0 + h * 0.5], [x + pw + 1, y0 + h], [x + 150, y0 + h - 3], [x, y0 + h + 1], [x + 3, y0 + h * 0.4]], css([0.89, 0.06, 84])); c.restore();
        c.fillStyle = U.radial(c, cx, y0 + h / 2, 240, [[0.55, css([0.7, 0.09, 65], 0)], [1, css([0.6, 0.1, 60], 0.5)]]); c.fillRect(x + 3, y0 + 2, pw - 5, h - 4); for (const d of [14, pw - 14]) U.circle(c, x + d, y0 + 13, 3.4, css([0.35, 0.03, 60]));
        const fit = (t, f, room, max) => { c.font = `${f.head} 100px ${f.family}`; return Math.min(max, (room / c.measureText(t).width) * 100); };
        const size = fit('WANTED', head, 196, 62); c.font = `${head.head} ${size}px ${head.family}`; const rise = c.measureText('WANTED').actualBoundingBoxAscent, y = y0 + 26 + rise; put(c, 'WANTED', cx, y, c.font, ink, 'center');
        c.strokeStyle = ink; c.lineWidth = 2; c.strokeRect(cx - 74, y + 14, 148, 124); c.fillStyle = css([0.82, 0.075, 78]); c.fillRect(cx - 73, y + 15, 146, 122); c.save(); c.beginPath(); c.rect(cx - 73, y + 15, 146, 122); c.clip(); raccoon(c, cx, y + 88, 1.02); c.restore();
        const name = fit('Dusty Paws', head, 176, 31), yn = y + 145 + name; put(c, 'Dusty Paws', cx, yn, `${head.head} ${name}px ${head.family}`, red, 'center');
        const f = `${body.body} 14.5px ${body.family}`; let yt = yn + 23; for (const line of wrap(c, 'Took nine pies off the noon train and left a thank-you note. Armed with a spoon.', 192, f)) { put(c, line, cx, yt, f, ink, 'center'); yt += 19; }
        put(c, 'Reward: 30 pies', cx, y0 + h - 17, `${head.head} ${fit('Reward: 30 pies', head, 170, 22)}px ${head.family}`, red, 'center');
      });
    },
  });
})();
