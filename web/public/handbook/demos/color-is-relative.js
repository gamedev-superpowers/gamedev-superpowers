// needs: artkit
// One stone idol, pasted twice. Only the rooms around it have a color.
(() => {
  const { U, define, range, select } = ArtKit, { css, mix, poly, spline, circle } = U;
  const STONE = [0.62, 0.012, 80]; // the same in both rooms, whatever the sliders say
  const PLAIN = [0.5, 0, 0];
  const ROOMS = {
    fire: [[0.6, 0.19, 42], [0.5, 0.13, 250]],
    light: [[0.17, 0.02, 280], [0.94, 0.03, 90]],
    moss: [[0.55, 0.15, 142], [0.52, 0.19, 350]],
  };
  // k moves one color of a room from plain gray (0) to its full strength (1); dl shifts only its value.
  const room = (wall, k) => (dl = 0, dc = 1, dh = 0) => css(mix(PLAIN, [U.clamp(wall[0] + dl, 0.03, 0.98), wall[1] * dc, wall[2] + dh], k));

  function chamber(c, x0, w, h, wall, k, side) {
    const C = room(wall, k), cx = w / 2;
    c.save(); c.translate(x0, 0); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.fillStyle = C(); c.fillRect(0, 0, w, h);
    c.fillStyle = C(-0.05); // wide, quiet blocks: the wall right behind the idol has to stay one color
    for (let r = 0; r < 5; r++) { c.fillRect(0, r * 62 + 30, w, 2); for (let q = -1; q < 4; q++) c.fillRect(q * 108 + (r % 2) * 54 + 22, r * 62 - 30, 2, 60); }
    circle(c, cx, 168, 118, C());
    // arch and pillars frame the idol
    c.fillStyle = C(-0.17, 0.8); c.beginPath(); c.rect(0, 0, w, h); c.moveTo(cx + 138, h); c.lineTo(cx + 138, 150); c.arc(cx, 150, 138, 0, Math.PI, true); c.lineTo(cx - 138, h); c.closePath(); c.fill('evenodd');
    c.strokeStyle = C(0.1, 0.9); c.lineWidth = 3; c.beginPath(); c.moveTo(cx - 138, h); c.lineTo(cx - 138, 150); c.arc(cx, 150, 138, Math.PI, 0); c.lineTo(cx + 138, h); c.stroke();
    for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.5) / 9) * Math.PI; U.line(c, cx + Math.cos(a) * 140, 150 + Math.sin(a) * 140, cx + Math.cos(a) * 168, 150 + Math.sin(a) * 168, C(-0.24, 0.8), 2); }
    // floor and plinth
    c.fillStyle = C(-0.1, 0.9); c.fillRect(0, 292, w, h); c.fillStyle = C(0.06); c.fillRect(0, 292, w, 2);
    poly(c, [[cx - 92, 268], [cx + 92, 268], [cx + 104, 300], [cx - 104, 300]], C(-0.2, 0.9)); c.fillStyle = C(-0.13, 0.9); c.fillRect(cx - 98, 260, 196, 10);
    // what fills each room: flames and crystals, in the color of the room
    for (const s of [-1, 1]) { const x = cx + s * 118, hot = [U.clamp(wall[0] + 0.22, 0, 0.97), wall[1] * 0.85, wall[2] + 18];
      if (side) { poly(c, [[x - 15, 316], [x - 20, 268], [x - 6, 232], [x + 3, 262], [x + 2, 316]], css(mix(PLAIN, hot, k))); poly(c, [[x + 1, 316], [x + 5, 256], [x + 17, 280], [x + 18, 316]], C(0.1)); poly(c, [[x - 6, 232], [x + 3, 262], [x - 4, 316], [x - 15, 316]], C(0.03)); }
      else { c.fillStyle = C(-0.27, 0.6); c.fillRect(x - 4, 286, 8, 32); poly(c, [[x - 18, 272], [x + 18, 272], [x + 10, 290], [x - 10, 290]], C(-0.3, 0.6)); spline(c, [[x - 13, 272], [x - 12, 254], [x - 3, 246], [x + 2, 226], [x + 9, 250], [x + 13, 262], [x + 12, 272]], { fill: C(0.1) }); spline(c, [[x - 6, 272], [x - 4, 260], [x + 2, 246], [x + 7, 262], [x + 6, 272]], { fill: css(mix(PLAIN, hot, k)) }); } }
    c.restore();
  }

  function idol(c, x, y) {
    const S = (d) => css([STONE[0] + d, STONE[1], STONE[2]]);
    spline(c, [[x - 62, y + 76], [x - 70, y + 10], [x - 60, y - 62], [x - 30, y - 88], [x + 30, y - 88], [x + 60, y - 62], [x + 70, y + 10], [x + 62, y + 76]], { fill: S(0), tension: 0.7 });
    c.fillStyle = S(0); c.fillRect(x - 62, y + 60, 124, 32);
    for (const s of [-1, 1]) poly(c, [[x + s * 68, y - 24], [x + s * 88, y - 18], [x + s * 86, y + 34], [x + s * 68, y + 30]], S(s < 0 ? 0.03 : -0.06)); // ears
    poly(c, [[x + 62, y + 92], [x + 62, y + 60], [x + 69, y + 6], [x + 58, y - 62], [x + 40, y - 82], [x + 46, y - 30], [x + 48, y + 92]], S(-0.05));
    poly(c, [[x - 52, y - 36], [x + 52, y - 36], [x + 46, y - 20], [x + 12, y - 16], [x - 12, y - 16], [x - 46, y - 20]], S(0.06)); // brow
    for (const s of [-1, 1]) { poly(c, [[x + s * 14, y - 15], [x + s * 46, y - 19], [x + s * 42, y + 2], [x + s * 18, y + 2]], S(-0.24)); circle(c, x + s * 29, y - 6, 4, S(0.1)); }
    poly(c, [[x - 10, y - 16], [x + 10, y - 16], [x + 17, y + 26], [x - 17, y + 26]], S(0.05)); poly(c, [[x + 3, y - 16], [x + 10, y - 16], [x + 17, y + 26], [x + 3, y + 26]], S(-0.06));
    poly(c, [[x - 36, y + 40], [x + 36, y + 40], [x + 32, y + 62], [x - 32, y + 62]], S(-0.24)); for (let i = 0; i < 5; i++) { c.fillStyle = S(0.06); c.fillRect(x - 30 + i * 12.4, y + 42, 10, 8); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) U.line(c, x + s * (48 - i), y + 14 + i * 10, x + s * 60, y + 10 + i * 10, S(-0.12), 2.5);
    c.fillStyle = S(-0.1); c.fillRect(x - 44, y - 64, 88, 3); for (let i = 0; i < 5; i++) circle(c, x - 32 + i * 16, y - 52, 3.5, S(-0.12));
  }

  define('color-is-relative', {
    hint: 'The stone head is the same picture in both rooms, pixel for pixel. Compare the two stones, then join them with a strip or cover the rooms to check. Drag the slider to see how much color the rooms need before the stone seems to change.',
    h: 340, params: [range('d', 'Color of the rooms', 1), select('m', 'Rooms', [['fire', 'Fire and ice'], ['light', 'Dark and bright'], ['moss', 'Moss and rose']]), select('proof', 'Check it', [['no', 'Just look'], ['join', 'Join the stones'], ['cover', 'Cover the rooms']])],
    note: (P) => P.proof === 'cover' ? 'Without the rooms, the two stones are obviously the same gray.' : P.proof === 'join' ? 'One strip in one color. Its two ends still seem to differ.' : P.d < 0.2 ? 'Gray rooms: now the stones look alike.' : { fire: 'Beside fire the gray turns bluish. Beside ice the same gray turns warm.', light: 'In the dark room the stone seems to shine. In the bright one it looks heavy.', moss: 'Beside green the gray blushes. Beside rose it turns greenish.' }[P.m],
    draw(c, S, P, W, h) {
      const code = U.hex(...U.rgb(...STONE));
      ROOMS[P.m].forEach((wall, i) => chamber(c, i * 320, 320, h, wall, P.proof === 'cover' ? 0 : P.d, i));
      if (P.proof === 'cover') { c.fillStyle = css(PLAIN); c.fillRect(0, 0, W, h); }
      idol(c, 160, 168); idol(c, 480, 168);
      if (P.proof === 'join') { c.fillStyle = css(STONE); c.fillRect(160, 192, 320, 14); }
      for (const x of [160, 480]) U.tag(c, `stone ${code}`, x, 306, { align: 'center', size: 13 });
    },
  });
})();
