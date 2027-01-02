// A team screen from a monster game: one copy lets every edge drift, the other hangs them all on a few lines.
// needs: lettering
(() => {
  const { U } = ArtKit, { css } = U, { put, box, slide, flag, SANS } = Faces, pair = Demo.U.pair, H = 430;
  const C = { page: css([0.27, 0.07, 285]), card: css([0.35, 0.085, 288]), text: css([0.97, 0.015, 90]), soft: css([0.8, 0.05, 290]), bar: css([0.24, 0.06, 285]), hp: css([0.82, 0.17, 135]), low: css([0.74, 0.18, 45]), line: css([0.9, 0.17, 95]) };
  const TEAM = [
    { name: 'Mossel', kind: 'Water, level 24', hp: 0.86, draw(c) { U.spline(c, [[-17, 12], [-19, -4], [-8, -17], [8, -17], [19, -4], [17, 12]], { fill: css([0.68, 0.13, 220]) }); for (const d of [-1, 0, 1]) U.line(c, d * 4, 6, d * 11, -13, css([0.52, 0.12, 235]), 2); eyes(c, 0, 1, 6); } },
    { name: 'Cinderling', kind: 'Fire, level 31', hp: 0.34, draw(c) { U.spline(c, [[0, -23], [8, -9], [17, -8], [15, 10], [0, 16], [-15, 10], [-17, -2], [-8, -8]], { fill: css([0.68, 0.19, 42]) }); U.spline(c, [[0, -7], [9, 4], [6, 13], [-6, 13], [-9, 4]], { fill: css([0.87, 0.15, 85]) }); eyes(c, 0, 3, 5); } },
    { name: 'Quillbert', kind: 'Forest, level 19', hp: 0.62, draw(c) { for (let i = -3; i <= 3; i++) { c.save(); c.rotate(i * 0.38); U.poly(c, [[-4, -8], [0, -25], [4, -8]], css([0.47, 0.1, 150])); c.restore(); } U.spline(c, [[-15, 13], [-16, -3], [0, -14], [16, -3], [15, 13]], { fill: css([0.78, 0.12, 125]) }); eyes(c, 0, 0, 6); U.circle(c, 0, 7, 2.4, '#33261f'); } },
    { name: 'Boulderm', kind: 'Stone, level 27', hp: 1, draw(c) { U.poly(c, [[-18, 14], [-20, -2], [-10, -16], [7, -18], [19, -7], [18, 14]], css([0.66, 0.03, 70])); U.poly(c, [[-10, -16], [7, -18], [3, -7], [-9, -5]], css([0.78, 0.03, 80])); eyes(c, 1, 2, 7); U.line(c, -5, 9, 7, 9, '#33261f', 2); } },
  ];
  const eyes = (c, x, y, d) => { for (const s of [-1, 1]) { U.circle(c, x + s * d, y, 3.4, '#fff'); U.circle(c, x + s * d + 0.6, y + 0.4, 1.8, '#241c2b'); } };

  Demo.define('grids-and-alignment', {
    h: H, hint: 'Both screens hold the same four monsters. Every left edge gets a yellow line, so you can count what your eye only feels. Turn the lines off and lower the drift to 2 or 3 pixels: you can no longer point at the mistake, and the left screen still looks cheap.',
    params: [slide('d', 'Drift on the left', 7, 0, 14, 0.5, ' px'), flag('g', 'Draw a line down every left edge', true)],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const edges = [[], []];
      const screen = (c, w, top, base, i) => {
        const R = U.rng(12), off = () => { const r = (R() - 0.5) * 2; return i ? 0 : Math.round(r * P.d * 2) / 2; }, left = (x) => { edges[i].push(x); return x; };
        c.fillStyle = C.page; c.fillRect(0, top, w, base - top);
        const x0 = 18, text = 92, wide = w - 36, tall = 64, gap = 10;
        put(c, 'Your team', left(x0 + off()), top + 37, `750 21px ${SANS}`, C.text); put(c, '4 of 6', w - 18 + off(), top + 37, `550 13px ${SANS}`, C.soft, 'right');
        TEAM.forEach((m, k) => {
          const y = top + 54 + k * (tall + gap) + off(), x = left(x0 + off()); box(c, x, y, wide + off(), tall, 9, C.card);
          const px = x0 + 37 + off(); c.fillStyle = css([0.44, 0.09, 290]); c.beginPath(); c.arc(px, y + tall / 2, 25, 0, 7); c.fill(); c.save(); c.translate(px, y + tall / 2 + 2); m.draw(c); c.restore();
          put(c, m.name, left(text + off()), y + 23 + off() * 0.4, `700 15.5px ${SANS}`, C.text); put(c, m.kind, left(text + off()), y + 40 + off() * 0.3, `500 12.5px ${SANS}`, C.soft);
          const bx = left(text + off()), bw = w - 32 - text + off(); box(c, bx, y + 48, bw, 7, 3.5, C.bar); box(c, bx, y + 48, bw * m.hp, 7, 3.5, m.hp < 0.4 ? C.low : C.hp);
        });
        edges[i].sort((a, b) => a - b); edges[i] = edges[i].filter((x, k, all) => !k || x - all[k - 1] > 0.4);
        if (P.g) for (const x of edges[i]) { c.fillStyle = C.line; c.globalAlpha = 0.8; c.fillRect(x - 0.5, top + 8, 1, base - top - 16); c.globalAlpha = 1; }
      };
      // The count is needed for the strip under the picture, so the edges are collected before anything is shown.
      const dry = U.surface(1, 1).getContext('2d'); screen(dry, 320, 28, H - 28, 0); screen(dry, 320, 28, H - 28, 1);
      const n = edges.map((e) => e.length); edges[0] = []; edges[1] = [];
      pair(ctx, H, [
        { label: 'placed by feel', good: n[0] <= 2, verdict: `${n[0]} different left edges`, caption: P.d === 0 ? 'No drift: now both screens are the same.' : P.d <= 3 ? `Nothing is off by more than ${P.d} px. Something feels wrong, and it is hard to say what.` : 'Every edge starts somewhere else, so nothing looks like a list.' },
        { label: 'hung on lines', good: true, verdict: `${n[1]} different left edges`, caption: 'Cards share one line. Names, details and bars share the other.' },
      ], screen);
    },
  });
})();
