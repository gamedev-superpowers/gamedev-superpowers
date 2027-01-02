// Sub-pixel animation: an airship drifts slower than one pixel per frame. Above it waits and hops. Below, the pixels of its edges
// take in-between colors by how much of the ship covers them, so it glides although no pixel ever moves.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { A } = P;
  const PX = 7, W = 92, H = 25, SHIP = 46;
  const SKY = P.hexes(['#12263a', '#173349', '#1f4559', '#2c5b69', '#3d7478']), CLOUD = P.hexes(['#54869b', '#86b2c0', '#c3dcdc', '#f4f5e6']);
  const RAMPS = { hull: P.hexes(['#4a1830', '#87263c', '#c73f42', '#ef7350', '#ffb27a']), band: P.hexes(['#6b4a3a', '#a97f54', '#e0bd80', '#f7e3b0', '#fff6d8']), wood: P.hexes(['#2c1a24', '#5a3330', '#8d5a3f', '#bd8452', '#dfae70']), glass: P.hexes(['#3a2a30', '#ffd76a', '#ffe79a', '#fff6cf', '#ffffff']) };
  const linear = (c) => c.map((v) => A.toLinear(v / 255)), bytes = (c) => c.map((v) => Math.round(A.toGamma(v) * 255));

  let back, ships;
  function sky() { // the background of both lanes, as linear light
    const out = [], puff = [[8, 24, 9], [17, 26, 7], [1, 26, 8], [70, 25, 8], [79, 24, 9.5], [90, 26, 9], [60, 27, 5]], far = [[30, 6, 5], [37, 7, 4], [25, 8, 3.4], [66, 4, 3.6], [72, 5, 3]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = P.BAYER[(y & 3) * 4 + (x & 3)] / 16;
      let c = SKY[U.clamp(Math.floor((y / H) * 4.6 + d * 0.8), 0, 4)];
      if (A.hash(x, y, 9) > 0.988 && y < 10 && x % 3 === 0) c = CLOUD[2];
      for (const [cx, cy, r] of far) if (Math.hypot(x - cx, (y - cy) * 1.7) < r && y <= cy + 1) c = SKY[4];
      for (const [cx, cy, r] of puff) { const k = Math.hypot(x - cx, y - cy) / r; if (k < 1) c = CLOUD[U.clamp(Math.floor((1 - ((x - cx) * 0.55 + (y - cy) * 1.15) / r) * 1.45), 0, 3)]; }
      out.push(linear(c));
    }
    return out;
  }
  function ship(turn) { // one drawing of the ship per position of its propeller
    const s = P.sculpt(SHIP, H, [
      P.plate('hull', [[2, 3], [12, 8], [12, 14], [2, 19], [5, 11]], [-0.1, -0.3, 1]), P.limb('wood', 1, 11 - [5, 2, 4][turn], 1, 1, 11 + [5, 2, 4][turn], 1),
      P.ball('hull', 25, 10.5, 19, 8.6), { ...P.ball('band', 25, 10.5, 19, 8.6), at: (x, y) => (Math.abs(x - 25 - ((y - 10.5) ** 2) * 0.03) < 3 ? P.ball('band', 25, 10.5, 19, 8.6).at(x, y) : null) },
      P.limb('wood', 17, 18.5, 0.6, 19, 21, 0.6), P.limb('wood', 32, 18.5, 0.6, 30, 21, 0.6),
      P.plate('wood', [[15, 20], [35, 20], [32, 24.9], [18, 24.9]], [-0.2, -0.5, 1]), P.dots('glass', 19, 21, ['11.11.11', '12.12.12']), P.dots('band', 15, 20, ['33333333333333333222'])]);
    const level = P.steps(s, { curve: 1.25, wrap: 0.25 });
    return Array.from(level, (v, at) => (v < 0 ? null : linear(RAMPS[s.mat[at]][v])));
  }

  define('subpixel-animation', {
    h: 2 * (40 + H * PX), fidelity: 'live-sim',
    hint: 'Both airships fly at the same speed. Follow the nose: the upper one stands still and then hops a whole pixel. Then raise the speed and find where the hops stop bothering you. That is where this technique stops being worth the work.',
    params: [{ k: 'speed', label: 'Speed', min: 1, max: 30, step: 1, v: 3, unit: ' px/s' }, { k: 'shades', label: 'In-between colors', min: 0, max: 7, step: 1, v: 3 }],
    init: () => ({ x: 14, turn: 0, pad: A.surface(W, H) }),
    update(S, dt, Q) { S.x += dt * Q.speed; if (S.x > W + 2) S.x = -SHIP; S.turn += dt * 14; },
    draw(ctx, S, Q, _, h) {
      back ||= sky(); ships ||= [0, 1, 2].map(ship);
      const stops = Q.shades + 1, sprite = ships[Math.floor(S.turn) % 3], ms = Math.round(1000 / Q.speed);
      U.clear(ctx, h);
      U.lanes(ctx, h, [
        { label: 'whole pixels only', good: false, verdict: `a hop every ${ms} ms`, caption: 'between two hops nothing changes, so slow motion looks broken' },
        { label: Q.shades ? `${Q.shades} in-between ${Q.shades > 1 ? 'colors' : 'color'}` : 'no in-between color', good: Q.shades > 0, verdict: Q.shades ? `a small step every ${Math.round(ms / stops)} ms` : `a hop every ${ms} ms`, caption: 'each pixel on an edge shows how much of it the ship covers' },
      ], (c, w, _h, i) => {
        const n = i ? stops : 1, at = Math.floor(S.x * n) / n, whole = Math.floor(at), part = at - whole, g = S.pad.getContext('2d'), image = g.createImageData(W, H);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const under = back[y * W + x], k = x - whole, a = (k >= 0 && k < SHIP && sprite[y * SHIP + k]) || under, b = (k > 0 && k <= SHIP && sprite[y * SHIP + k - 1]) || under, to = (y * W + x) * 4;
          image.data.set(bytes(part ? a.map((v, j) => v * (1 - part) + b[j] * part) : a), to); image.data[to + 3] = 255; // the share of light, so mixed in linear light
        }
        g.putImageData(image, 0, 0);
        c.fillStyle = `rgb(${SKY[0]})`; c.fillRect(0, 28, w, H * PX); P.blit(c, S.pad, -2, 28, W * PX);
      });
    },
  });
})();
