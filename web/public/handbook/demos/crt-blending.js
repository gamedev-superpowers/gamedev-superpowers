// CRT blending: a jungle waterfall drawn as stripes one pixel wide, as a sharp display shows it and through the blur of a composite cable.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { A } = P;
  const W = 106, H = 84, K = 3, OW = W * K, OH = H * K, FALL = [40, 74], ROW = 40;
  const ROCK = P.hexes(['#1c1a30', '#3a2d42', '#63483f', '#94704c', '#c9a063']), LEAF = P.hexes(['#0e2a30', '#17503f', '#2f8045', '#73b244', '#cfe06a']), SKY = P.hexes(['#3aa6c8', '#6cc6cf', '#a8e2cf', '#e9f6cf']), POOL = P.hexes(['#1d5f86', '#2c86a4']), FOAM = P.hexes(['#3d97d6', '#7fcdf0', '#f4fdff']);
  const RAMPS = { gold: P.hexes(['#6a3a20', '#b06a24', '#e8a83a', '#ffd95f', '#fff7b8']), rock: ROCK, leaf: LEAF, coat: P.hexes(['#3a1a30', '#8a2a3c', '#d2483f', '#f58a58', '#ffc98c']), skin: P.hexes(['#5a3030', '#a8603f', '#e09a62', '#f9cd93', '#ffe9bf']) };

  function still() { // everything but the falling water
    const cv = A.surface(W, H), c = cv.getContext('2d'), image = c.createImageData(W, H), put = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) image.data.set([...col, 255], (y * W + x) * 4); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const check = (x + y) & 1, v = (y / 26) * 3; put(x, y, SKY[U.clamp(Math.floor(v) + (v % 1 > 0.5 ? check : 0), 0, 3)]); // the sky goes from color to color through a checkerboard
      let cliff = 15 + Math.sin(x * 0.23) * 3 + Math.sin(x * 0.09 + 2) * 3 ; if (x >= 36 && x < 78) cliff = 15;
      if (y > cliff) { const n = A.noise(x * 0.16, y * 0.3, 3) + A.noise(x * 0.5, y * 0.16, 5) * 0.5; put(x, y, ROCK[U.clamp(Math.floor(n * 3.6 - (y - cliff) * 0.012 + (y - cliff < 2 ? 1 : 0)), 0, 4)]); if (y - cliff < 3) put(x, y, LEAF[y - cliff < 1.2 ? 3 : 2]); }
      if (Math.hypot((x - 57) / 15, (y - 52) / 21) < 1 && y > 30) put(x, y, Math.hypot((x - 57) / 13, (y - 53) / 19) < 1 ? ROCK[0] : ROCK[1]); // the cave behind the fall
      if (y > 72) put(x, y, y === 73 ? FOAM[1] : POOL[(x + y * 5) % 11 < 4 ? 1 : 0]);
      if (x < 36 && y > 60 && y <= 72 + Math.sin(x) * 0.6) put(x, y, y < 62 ? LEAF[3] : y < 64 ? LEAF[2] : ROCK[y < 67 ? 2 : 1]);
      if (x < 36 && y >= 61 && y < 72 && x > 5 && x < 30 && check && Math.hypot((x - 17) / 13, (y - 63.5) / 3.4) < 1) put(x, y, ROCK[0]); // a shadow: every second pixel is dark
    }
    c.putImageData(image, 0, 0);
    const s = P.sculpt(W, H, [
      P.limb('rock', 57, 71, 6.5, 57, 67, 5), P.ball('gold', 57, 55, 7, 7), P.limb('gold', 51, 62, 2, 63, 62, 2), P.ball('gold', 57, 62, 4.6, 4.6), P.dots('rock', 53, 53, ['00...00', '00...00', '.......', '.00000.']), ...[-5, 0, 5].map((k) => P.limb('gold', 57 + k * 0.8, 49, 1.5, 57 + k * 1.5, 43 + Math.abs(k) * 0.3, 0.9)),
      P.limb('coat', 15.5, 55, 1.4, 14.5, 61, 1.5), P.limb('coat', 19, 55, 1.4, 20, 61, 1.5), P.limb('coat', 17, 48, 3.2, 17, 54, 2.8), P.limb('skin', 19, 49, 1.2, 24, 47, 1.2), P.ball('skin', 18, 42.5, 3.2), P.ball('rock', 17.5, 40.5, 3.6, 2), P.limb('rock', 12.5, 41.5, 0.9, 23, 41.5, 0.9),
      ...[[92, 30, 1], [100, 46, 0.8], [4, 20, 1]].flatMap(([x, y, k]) => [-2.6, -2, -1.3, -0.6, 0, 0.5].map((a) => P.limb('leaf', x, y, 2.6 * k, x + Math.cos(a) * 15 * k, y + Math.sin(a) * 9 * k + 3, 0.7))),
      ...[[84, 78, 6], [95, 76, 9], [103, 79, 7]].map(([x, y, r]) => P.ball('rock', x, y, r, r * 0.8))]);
    c.drawImage(P.paint(s, P.steps(s, { curve: 1.1, wrap: 0.25 }), RAMPS), 0, 0);
    return c.getImageData(0, 0, W, H).data;
  }
  function water(base, t) { // every second column is water, and the others are left alone
    const d = new Uint8ClampedArray(base), top = 15;
    for (let y = top; y < 73; y++) for (let x = FALL[0]; x < FALL[1]; x++) {
      const near = y > 69 && A.hash(x, Math.floor(t * 8), y) > 0.45, lip = y < top + 2; if (!(x % 2 === 0 || near || lip)) continue;
      d.set(FOAM[near || lip ? 2 : (y - Math.floor(t * 26) + Math.floor(A.hash(x, 1, 2) * 40)) % 13 === 0 ? 0 : 1 ], (y * W + x) * 4);
    }
    return d;
  }
  // A Gaussian along each line, measured in pixels of the console. Between two lines the tube is darker.
  function signal(from, sigma, scan, view) {
    const c = view.getContext('2d'), image = c.createImageData(OW, OH), out = image.data, reach = Math.ceil(sigma * 3) + 1, line = new Float32Array(OW * 3);
    const taps = Array.from({ length: OW }, (_, x) => { const at = (x + 0.5) / K, list = []; let sum = 0; for (let k = Math.floor(at) - reach; k <= Math.floor(at) + reach; k++) { const g = sigma < 0.05 ? (k === Math.floor(at) ? 1 : 0) : Math.exp(-((k + 0.5 - at) ** 2) / (2 * sigma * sigma)); if (g > 0.002) { list.push([U.clamp(k, 0, W - 1), g]); sum += g; } } return list.map(([k, g]) => [k, g / sum]); });
    let contrast = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < OW; x++) { let r = 0, g = 0, b = 0; for (const [k, v] of taps[x]) { const at = (y * W + k) * 4; r += from[at] * v; g += from[at + 1] * v; b += from[at + 2] * v; } line[x * 3] = r; line[x * 3 + 1] = g; line[x * 3 + 2] = b; }
      if (y === ROW) for (let k = FALL[0] + 3; k < FALL[1] - 4; k++) contrast += Math.abs(line[(k * K + 1) * 3] - line[((k + 1) * K + 1) * 3]);
      for (let j = 0; j < K; j++) { const dim = scan && j === K - 1 ? 0.62 : scan ? 1.06 : 1; for (let x = 0; x < OW; x++) { const to = ((y * K + j) * OW + x) * 4; out[to] = line[x * 3] * dim; out[to + 1] = line[x * 3 + 1] * dim; out[to + 2] = line[x * 3 + 2] * dim; out[to + 3] = 255; } }
    }
    c.putImageData(image, 0, 0); return contrast;
  }
  let base;
  define('crt-blending', {
    h: 28 + OH + 28, fidelity: 'model', modelNote: 'The blur of the composite signal is modeled as a Gaussian along each line, with darker gaps between the lines. Real NTSC faults such as dot crawl and color bleeding are left out.',
    hint: 'Look for the golden idol behind the waterfall. Both sides get the same pixels: every second column is water. Lower the blur until the stripes come back. The sky and the shadow under the explorer use a checkerboard in the same way.',
    params: [{ k: 'blur', label: 'Blur of the cable', min: 0, max: 1.6, step: 0.05, v: 0.8, unit: ' px' }, { k: 'scan', label: 'Dark lines of the tube', type: 'bool', v: true }],
    init: () => ({ t: 0, views: [A.surface(OW, OH), A.surface(OW, OH)] }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, Q, _, h) {
      base ||= still();
      const t = Math.floor(S.t * 12) / 12, key = [t, Q.blur, Q.scan].join();
      if (S.key !== key) { S.key = key; const now = water(base, t); S.sharp = signal(now, 0, false, S.views[0]); S.soft = signal(now, Q.blur, Q.scan, S.views[1]); }
      const left = Math.round((S.soft / S.sharp) * 100), good = left < 35;
      U.clear(ctx, h);
      U.pair(ctx, h, [
        { label: 'sharp pixels: a modern screen', good: false, verdict: 'stripes at full strength', caption: 'the waterfall is a fence, and the sky and the shadow are checkered' },
        { label: 'the same pixels on an old TV', good, verdict: `stripes at ${left}% strength`, caption: good ? 'water and cave mix, so you see the idol through the water' : 'too little blur: the pattern still shows' },
      ], (c, w, top, _b, i) => { c.fillStyle = '#000'; c.fillRect(0, top, w, OH); P.blit(c, S.views[i], (w - OW) / 2, top, OW); });
    },
  });
})();
