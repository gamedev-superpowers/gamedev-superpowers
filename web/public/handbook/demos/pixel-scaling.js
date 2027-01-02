// Pixel scaling: one castle room, stretched to the screen by any factor and by a whole one. The picture is sampled as a graphics card does it,
// at the center of every screen pixel, so the uneven columns are real.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P;
  const MAG = 2, OUT = 159, ROWS = 126, W = 200, H = 72, FLOOR = 60; // MAG = how large one screen pixel is drawn here
  const WALL = P.hexes(['#241722', '#3a2430', '#55343a', '#744a42', '#93644c']), RED = P.hexes(['#3d0f24', '#701c2e', '#a52c35', '#d2483f', '#ee7d55']), GOLD = P.hexes(['#5a3420', '#94602a', '#d29a3c', '#f4cd62', '#fff1ae']);
  const RAMPS = { steel: P.hexes(['#1d2238', '#3a4664', '#697c9c', '#a3b6c8', '#e4eef0']), red: RED, gold: GOLD, skin: P.hexes(['#1b1020', '#1b1020']), blue: P.hexes(['#151a3c', '#22356e', '#3160a8', '#4f97cf', '#9bd2e6']) };

  function room() {
    const cv = A.surface(W, H), c = cv.getContext('2d'), put = (x, y, w, h, col) => { c.fillStyle = `rgb(${col})`; c.fillRect(x, y, w, h); };
    for (let y = 0; y < FLOOR; y++) for (let x = 0; x < W; x++) {
      const row = Math.floor(y / 6), off = (row % 2) * 6, lamp = Math.min(...[22, 82, 142, 202].map((l) => Math.hypot(x - l, (y - 22) * 1.1))), brick = A.hash(Math.floor((x + off) / 12), row, 3);
      const v = 2.7 - lamp / 15 + brick * 0.7; put(x, y, 1, 1, WALL[y % 6 === 5 || (x + off) % 12 === 11 ? 0 : U.clamp(Math.floor(v), 1, 4)]);
    }
    for (const x of [22, 82, 142]) { put(x - 1, 24, 3, 7, WALL[0]); put(x - 2, 22, 5, 2, GOLD[1]); put(x - 1, 17, 3, 5, RED[4]); put(x, 15, 1, 6, GOLD[3]); put(x, 19, 1, 3, GOLD[4]); }
    for (const x of [46, 106, 166]) for (let y = 8; y < 40; y++) for (let k = 0; k < 13; k++) { // a banner with a checkerboard, where uneven columns hurt most
      if (y > 33 && Math.abs(k - 6) > 39 - y) continue; const edge = k === 0 || k === 12 || y === 8 || (y > 33 && Math.abs(k - 6) > 38 - y);
      put(x + k, y, 1, 1, edge ? GOLD[3] : y > 14 && y < 28 && k > 1 && k < 11 ? ((k + y) % 2 ? GOLD[4] : RED[1]) : RED[2]); }
    for (let x = 0; x < W; x++) { put(x, FLOOR - 1, 1, 1, WALL[0]); for (let y = FLOOR; y < H; y++) put(x, y, 1, 1, y === FLOOR ? GOLD[2] : y < FLOOR + 5 ? ((x + y * 2) % 4 === 0 ? RED[1] : RED[2]) : (x + (y > 67 ? 8 : 0)) % 16 === 0 || y === 68 ? WALL[0] : WALL[2]); }
    return cv;
  }
  function knight(step) { // 24 x 30, feet at the bottom, walking right
    const a = step * 1.57, s = Math.sin(a) * 3.2, u = Math.abs(Math.cos(a)) * 1, y = 1 - u;
    const k = P.sculpt(26, 32, [
      P.limb('steel', 11, 21, 2.2, 11 - s, 29.5, 1.9), P.limb('steel', 13, 21, 2.3, 13 + s, 29.5, 2),
      P.plate('red', [[6, 11 + y], [3 - s * 0.3, 24 + y], [9, 23 + y], [12, 12 + y]], [-0.5, -0.1, 1]), P.limb('steel', 12, 13 + y, 4.6, 12, 19 + y, 3.6), P.dots('gold', 9, Math.round(19 + y), ['2333321']),
      P.ball('steel', 13, 7 + y, 5.6, 5.8), P.dots('skin', 13, Math.round(6 + y), ['000000', '0.0.0.']), P.limb('red', 11, 1.6 + y, 1.4, 4, 4.5 + y, 2.1),
      P.limb('steel', 18.5, 16 + y, 1, 24.5, 3 + y, 0.9, { level: 4 }), P.limb('gold', 16.6, 14 + y, 1, 20.5, 17 + y, 1, { level: 3 }), P.ball('blue', 9, 17 + y, 4.8, 5.4), P.ball('gold', 9, 17 + y, 1.5)]);
    return P.paint(k, P.steps(k, { wrap: 0.3, curve: 1.2, rim: 'all' }), RAMPS);
  }
  let back, men;
  define('pixel-scaling', {
    h: 358, fidelity: 'live-sim',
    hint: 'The bars show how wide each column of the drawing became on the screen. Look at the checkered banner and at the sword. Try 4× and both sides match. Try 2.5×, where the damage is worst.',
    params: [{ k: 'scale', label: 'Stretch to', min: 1.25, max: 6, step: 0.25, v: 2.5, unit: '×' }, { k: 'grid', label: 'Show column widths', type: 'bool', v: true }],
    init: () => ({ t: 0, scene: A.surface(W, H), views: [A.surface(OUT, ROWS), A.surface(OUT, ROWS)] }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, Q, _, h) {
      back ||= room(); men ||= [0, 1, 2, 3].map(knight);
      const x = 30 + (S.t * 16) % (W - 60), world = S.scene.getContext('2d'), man = men[Math.floor(S.t * 8) % 4];
      world.drawImage(back, 0, 0); world.drawImage(man, Math.round(x) - 13, FLOOR + 3 - 32);
      const source = world.getImageData(0, 0, W, H).data, views = [Q.scale, Math.floor(Q.scale)].map((scale, i) => {
        const v = S.views[i].getContext('2d'), image = v.createImageData(OUT, ROWS), whole = Number.isInteger(scale), wide = OUT / scale, tall = ROWS / scale, widths = new Map();
        const left = U.clamp(whole ? Math.round((x - wide / 2) * scale) / scale : x - wide / 2, 0, W - wide), top = Math.max(0, Math.min(H - tall, FLOOR + 5 - tall * 0.9)), skip = Math.max(0, tall - H);
        for (let ox = 0; ox < OUT; ox++) {
          const sx = Math.floor(left + (ox + 0.5) / scale + 1e-6); widths.set(sx, (widths.get(sx) || 0) + 1);
          for (let oy = 0; oy < ROWS; oy++) { const sy = Math.floor(top + (oy + 0.5) / scale - skip / 2 + 1e-6), to = (oy * OUT + ox) * 4, from = (sy * W + sx) * 4; if (sy >= 0 && sy < H && sx < W) { image.data[to] = source[from]; image.data[to + 1] = source[from + 1]; image.data[to + 2] = source[from + 2]; } image.data[to + 3] = 255; }
        }
        v.putImageData(image, 0, 0);
        const list = [...widths.values()], sizes = [...new Set(list.slice(1, -1))].sort(); return { scale, list, sizes, even: sizes.length === 1 };
      });
      U.clear(ctx, h);
      U.pair(ctx, h, views.map(({ scale, sizes, even }, i) => ({
        label: i ? `whole number, ${scale}×` : `fill the screen, ${scale}×`, good: even, verdict: even ? `every column is ${sizes[0]} px wide` : `columns are ${sizes.join(' or ')} px wide`,
        caption: i ? 'round down and use the room that is left for more of the level, or for a border' : even ? 'a whole number needs no rounding' : 'bricks, checkers and the blade get thick and thin parts, and they swap as the camera moves',
      })), (c, w, top, bottom, i) => {
        c.fillStyle = '#120b12'; c.fillRect(0, top, w, bottom - top); P.blit(c, S.views[i], 1, top, OUT * MAG);
        if (!Q.grid) return;
        const { list, sizes, even } = views[i]; let at = 1; c.fillStyle = C.bg; c.fillRect(0, top + ROWS * MAG, w, 50);
        list.forEach((n, k) => { const wide = n * MAG, edge = k === 0 || k === list.length - 1; c.fillStyle = edge || even || n === sizes[0] ? C.good : C.bad; c.fillRect(at + 0.5, top + ROWS * MAG + 12, wide - 1.5, even || n === sizes[0] || edge ? 12 : 20); at += wide; });
      });
    },
  });
})();
