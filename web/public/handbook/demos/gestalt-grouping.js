// Grouping. A merchant's shelf: which price belongs to the shield? Nothing but the distance between goods and tags decides it.
// needs: easel
(() => {
  const { K, define, range, toggle, pair, grain, lerp } = window.Easel, { css, grad, radial } = K;
  const INK = css([0.24, 0.05, 45]);
  const GOODS = {
    shield(c) { K.spline(c, [[0, -32], [26, -24], [25, 4], [14, 24], [0, 34], [-14, 24], [-25, 4], [-26, -24]], { fill: css([0.78, 0.11, 85]), stroke: INK, lw: 2, tension: 0.35 }); K.spline(c, [[0, -24], [18, -18], [18, 3], [10, 18], [0, 25], [-10, 18], [-18, 3], [-18, -18]], { fill: css([0.48, 0.14, 262]), tension: 0.35 }); K.poly(c, [[0, -20], [6, -4], [0, 18], [-6, -4]], css([0.93, 0.05, 92])); },
    potion(c) { K.circle(c, 0, 12, 21, css([0.90, 0.03, 200]), INK, 2); c.save(); c.beginPath(); c.arc(0, 12, 18, 0, 7); c.clip(); c.fillStyle = css([0.62, 0.22, 350]); c.fillRect(-20, 6, 40, 40); K.circle(c, -6, 18, 3, css([0.82, 0.12, 350])); K.circle(c, 5, 13, 2, css([0.82, 0.12, 350])); c.restore(); c.fillStyle = css([0.90, 0.03, 200]); c.fillRect(-7, -22, 14, 16); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-7, -22, 14, 16); c.fillStyle = css([0.55, 0.09, 55]); c.fillRect(-6, -33, 12, 11); K.line(c, -12, 4, -8, -2, '#fff', 3); },
    boots(c) { for (const [x, L] of [[-12, 0.44], [10, 0.54]]) { K.spline(c, [[x - 11, -28], [x + 8, -28], [x + 8, 6], [x + 22, 16], [x + 22, 26], [x - 12, 26], [x - 9, 2]], { fill: css([L, 0.10, 50]), stroke: INK, lw: 2, tension: 0.32 }); c.fillStyle = css([0.90, 0.04, 85]); c.fillRect(x - 12, -32, 21, 9); c.fillStyle = INK; c.fillRect(x - 12, 24, 34, 4); } },
    helmet(c) { K.spline(c, [[-25, 24], [-26, -4], [-16, -26], [0, -32], [16, -26], [26, -4], [25, 24], [10, 26], [8, 4], [-8, 4], [-10, 26]], { fill: css([0.76, 0.03, 250]), stroke: INK, lw: 2, tension: 0.35 }); K.poly(c, [[-3, -33], [3, -33], [3, 14], [0, 20], [-3, 14]], css([0.80, 0.13, 85])); for (const f of [-1, 1]) K.spline(c, [[f * 24, -10], [f * 40, -16], [f * 42, -36], [f * 33, -24], [f * 21, -22]], { fill: css([0.95, 0.03, 90]), stroke: INK, lw: 2 }); },
    book(c) { K.poly(c, [[-24, -26], [18, -30], [26, 22], [-16, 28]], css([0.52, 0.17, 28]), INK, 2); K.poly(c, [[-16, 28], [26, 22], [26, 27], [-14, 34]], css([0.95, 0.03, 90]), INK, 1.5); K.poly(c, [[1, -18], [9, 0], [3, 16], [-7, 0]], css([0.85, 0.14, 88])); },
    bomb(c) { K.circle(c, 0, 10, 23, css([0.30, 0.03, 265]), INK, 2); c.fillStyle = css([0.42, 0.03, 260]); c.fillRect(-7, -19, 14, 9); K.spline(c, [[0, -18], [4, -30], [15, -33]], { close: false, stroke: css([0.80, 0.08, 80]), lw: 3 }); c.fillStyle = radial(c, 16, -34, 14, [[0, '#fff8d0'], [0.35, css([0.85, 0.17, 75])], [1, css([0.8, 0.17, 60], 0)]]); c.beginPath(); c.arc(16, -34, 14, 0, 7); c.fill(); K.circle(c, -8, 2, 5, css([0.62, 0.03, 250])); },
  };
  const ROWS = [[['shield', 240], ['potion', 35], ['boots', 90]], [['helmet', 180], ['book', 60], ['bomb', 15]]];
  define('gestalt-grouping', {
    hint: 'Ask yourself what the shield costs, and then the helmet. On the left each tag hangs halfway between two goods. Slide the tags on the right, and see at which distance the question disappears.',
    h: 440, params: [range('d', 'Move each tag to its goods', 1), toggle('b', 'Put each pair in one box'), toggle('k', 'Color the tags by row')],
    draw(c, P, H) {
      const near = P.d > 0.55;
      pair(c, H, [
        { label: 'Tags halfway between the goods', good: false, verdict: 'Shield: 240 or 15?', caption: 'The upper row of tags could belong to the goods above or below it.' },
        { label: 'Tags near their goods', good: near || P.b, verdict: P.b ? 'One box, one offer' : near ? 'Shield: 240. No need to ask' : 'Still a question', caption: P.b ? 'A box makes a pair at any distance, and it also adds six more edges to look at.' : near ? 'The gap inside a pair is much smaller than the gap to the next pair.' : P.k ? 'The color helps only after you have worked out what it stands for.' : 'The distances above and below the tag are about the same.' },
      ], (g, w, top, base, i) => {
        const h = base - top, d = i ? P.d : 0; g.save(); g.translate(0, top); g.fillStyle = grad(g, 0, 0, 0, h, [[0, css([0.43, 0.075, 175])], [1, css([0.30, 0.06, 190])]]); g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = css([0.40, 0.07, 176], 0.5); g.fillRect(x, 0, 16, h); } g.fillStyle = radial(g, w / 2, -20, 330, [[0, css([0.93, 0.11, 85], 0.5)], [1, css([0.8, 0.1, 80], 0)]]); g.fillRect(0, 0, w, h);
        // tags hang above and below the goods: a row of prices starts the board, as in a real cluttered stall
        const gy = [112, 282], half = [[29, 199], [199, 369]], close = [[168, 168], [338, 338]];
        ROWS.forEach((row, r) => row.forEach(([name, price], k) => {
          const x = 58 + k * 102, y = gy[r]; if (i && P.b) { g.fillStyle = css([0.90, 0.045, 85]); g.strokeStyle = css([0.55, 0.09, 60]); g.lineWidth = 2.5; g.beginPath(); g.roundRect(x - 47, y - 46, 94, lerp(half[r][1], close[r][0] - 1, d) + 15 - y + 46, 7); g.fill(); g.stroke(); }
          g.fillStyle = 'rgba(0,15,20,.35)'; g.beginPath(); g.ellipse(x + 3, y + 35, 30, 5, 0, 0, 7); g.fill(); g.save(); g.translate(x, y); GOODS[name](g); g.restore();
          const ty = lerp(half[r][1], close[r][0], d), col = i && P.k ? [[0.90, 0.11, 200], [0.90, 0.13, 100]][r] : [0.96, 0.03, 90]; g.save(); g.translate(x, ty - 4); g.fillStyle = 'rgba(0,15,20,.35)'; g.beginPath(); g.roundRect(-25, -10, 53, 24, 3); g.fill(); g.fillStyle = css(col); g.beginPath(); g.roundRect(-27, -13, 54, 24, 3); g.fill(); K.circle(g, -15, -1, 6, css([0.80, 0.15, 85]), css([0.58, 0.12, 65]), 1.5); K.text(g, String(price), 8, 4, { size: 15, w: 800, align: 'center', color: INK }); g.restore();
        }));
        if (!i || d < 0.45) ['15', '60', '180'].forEach((t, k) => { const a = i ? 1 - d / 0.45 : 1; g.save(); g.globalAlpha = a; g.translate(58 + k * 102, half[0][0] - 2); g.fillStyle = css([0.96, 0.03, 90]); g.beginPath(); g.roundRect(-27, -13, 54, 24, 3); g.fill(); K.circle(g, -15, -1, 6, css([0.80, 0.15, 85]), css([0.58, 0.12, 65]), 1.5); K.text(g, t, 8, 4, { size: 15, w: 800, align: 'center', color: INK }); g.restore(); });
        grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
