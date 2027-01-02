// Four marks for one game about a fox with a lantern, shown large, at the size of a library list, and in one color.
// needs: lettering
(() => {
  const { U, Kit } = ArtKit, { css } = U, { put, box, slide, flag, SANS } = Faces, W = 640, H = 420;
  Faces.use('Anton');
  const RED = css([0.66, 0.2, 38]), CREAM = css([0.96, 0.03, 88]), NIGHT = css([0.24, 0.06, 275]), GOLD = css([0.85, 0.15, 85]);
  // Every mark is drawn in a box of 100 units around 0, 0. With `one` it uses that single color, and `hole` is the color behind it.
  const head = (c, col) => U.poly(c, [[-40, -42], [-18, -22], [0, -26], [18, -22], [40, -42], [41, -2], [22, 20], [0, 44], [-22, 20], [-41, -2]], col);
  const MARKS = [
    { name: 'The whole story', draw(c, one, hole) { // badge with scene, rays and lettering
      if (!one) { U.circle(c, 0, 0, 48, U.grad(c, 0, -48, 0, 48, [[0, css([0.42, 0.14, 290])], [0.55, css([0.66, 0.19, 15])], [1, css([0.85, 0.15, 75])]])); } else U.circle(c, 0, 0, 47, null, one, 1.6);
      const k = one || NIGHT; for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; U.line(c, Math.cos(a) * 17, -14 + Math.sin(a) * 17, Math.cos(a) * 27, -14 + Math.sin(a) * 27, one || css([0.95, 0.1, 90]), 0.9); } U.circle(c, 0, -14, 12, one ? null : css([0.96, 0.08, 95]), one, 1.2);
      for (const [x, s] of [[-32, 30], [-22, 40], [24, 38], [34, 28]]) Kit.conifer(c, x, 22, s, k);
      U.spline(c, [[-7, 22], [-9, 8], [-3, 0], [7, 2], [10, 22]], { fill: one || RED }); U.poly(c, [[-8, 3], [-9, -9], [-2, -4], [5, -10], [6, 2], [-1, 9]], one || RED); U.spline(c, [[9, 20], [20, 16], [22, 6], [15, 8]], { fill: one || RED }); U.line(c, -8, 12, -15, 9, k, 1.3); U.circle(c, -16, 13, 2.4, one || GOLD);
      c.fillStyle = k; c.fillRect(-42, 22, 84, 2); put(c, 'THE LANTERN FOX', 0, 33, `700 7.2px ${SANS}`, k, 'center', 0.1); put(c, 'A TALE OF THE NORTHERN WOODS', 0, 40, `600 3.3px ${SANS}`, k, 'center', 0); } },
    { name: 'Fine lines', draw(c, one) { const k = one || css([0.8, 0.1, 200]), L = (...p) => U.poly(c, p, null, k, 1.3, true); // geometric wire fox
      for (const d of [-1, 1]) { L([0, 44], [d * 22, 20], [d * 41, -2], [d * 40, -42], [d * 18, -22], [0, -26]); L([d * 40, -42], [d * 27, -8], [0, 44]); L([d * 18, -22], [d * 27, -8], [d * 41, -2]); L([0, -26], [d * 12, 4], [d * 27, -8]); L([d * 12, 4], [0, 44]); L([d * 12, 4], [0, 14], [0, -26]); L([d * 36, -32], [d * 24, -18], [d * 33, -6]); L([d * 22, 20], [d * 18, 6]); } U.circle(c, 0, 0, 47, null, k, 0.9); } },
    { name: 'One strong shape', draw(c, one, hole) { head(c, one || RED); for (const d of [-1, 1]) { U.poly(c, [[d * 41, -2], [d * 22, 20], [0, 44], [d * 6, 22], [d * 14, 8]], one ? hole : CREAM); U.poly(c, [[d * 9, 0], [d * 25, -10], [d * 20, 3]], one ? hole : NIGHT); } U.poly(c, [[-7, 33], [7, 33], [0, 44]], one || NIGHT); } },
    { name: 'Two ideas in one', draw(c, one, hole) { // the lantern is the fox: ears, glass, and the flame as its blaze
      head(c, one || GOLD); U.spline(c, [[0, -20], [11, 2], [9, 18], [0, 26], [-9, 18], [-11, 2]], { fill: hole, tension: 0.7 }); U.spline(c, [[0, 2], [5, 12], [0, 21], [-5, 12]], { fill: one || RED, tension: 0.7 }); for (const d of [-1, 1]) U.poly(c, [[d * 16, -6], [d * 31, -14], [d * 26, 0]], hole); } },
  ];
  Demo.define('logos', {
    h: H, hint: 'Four marks for the same game. Lower the size and watch the top row: which one can you still name? The list below shows each mark at a real 16 pixels, enlarged so that you can see what is left of it. Then take the color away.',
    params: [slide('s', 'Size', 120, 16, 124, 1, ' px'), flag('o', 'One color')],
    init: () => ({}), update() {},
    draw(c, S, P) {
      const back = css([0.24, 0.022, 260]), row = css([0.3, 0.025, 260]), one = P.o ? '#f4f1e8' : null, { C } = Demo.U; c.fillStyle = back; c.fillRect(0, 0, W, H);
      MARKS.forEach((m, i) => {
        const x = 82 + i * 159; box(c, x - 74, 14, 148, 164, 10, row); { const s = U.surface(384, 384), q = s.getContext('2d'); q.translate(192, 192); q.scale((3 * P.s) / 100, (3 * P.s) / 100); m.draw(q, one, row); c.drawImage(s, x - 64, 22, 128, 128); } // on a sheet of its own, so a phone does not enlarge the words of the badge
        put(c, m.name, x, 167, `600 13px ${SANS}`, '#e9e6df', 'center');
      });
      put(c, 'In the library, 16 pixels wide, enlarged 4 times', 20, 208, `550 13px ${SANS}`, '#b9bcc4');
      MARKS.forEach((m, i) => {
        const x = 8 + (i % 2) * 316, y = 220 + Math.floor(i / 2) * 96; box(c, x, y, 308, 86, 8, row);
        const big = U.surface(128, 128), b = big.getContext('2d'); b.fillStyle = row; b.fillRect(0, 0, 128, 128); b.translate(64, 64); b.scale(1.24, 1.24); m.draw(b, one, row);
        const s = U.surface(16, 16), q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; const half = U.surface(32, 32), hq = half.getContext('2d'); hq.imageSmoothingQuality = 'high'; hq.drawImage(big, 0, 0, 32, 32); q.drawImage(half, 0, 0, 16, 16);
        c.imageSmoothingEnabled = false; c.drawImage(s, x + 12, y + 11, 64, 64); c.imageSmoothingEnabled = true;
        put(c, 'Lantern Fox', x + 92, y + 40, `650 16px ${SANS}`, '#f4f1e8'); put(c, ['a smudge with a sky', 'the lines are gone', 'still a fox', 'still a fox with a flame'][i], x + 92, y + 61, `500 13.5px ${SANS}`, i < 2 ? C.bad : C.good);
      });
      Demo.U.captions = [{ caption: P.s < 34 ? 'At this size only big shapes and hard contrast are left. The story has to fit in them.' : P.o ? 'One color is the honest test. A mark that needs its gradient is a picture, not a mark.' : 'The first one explains the most and survives the least. Keep that drawing for the key art.' }];
    },
  });
})();
