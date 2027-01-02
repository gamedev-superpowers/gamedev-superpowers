// Pixel aspect ratio: a boss with a round eye, seen on a monitor with square pixels and on the television the console was made for.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P;
  const W = 120, H = 100, TALL = 200; // H art pixels always fill TALL, and the width follows from the shape of a pixel
  const DARK = P.hexes(['#150a24', '#241037', '#3a1749', '#5b2358', '#85335f']);
  const RAMPS = { flesh: P.hexes(['#3a1038', '#7a1f4d', '#c03a58', '#ee6d62', '#ffb48a']), white: P.hexes(['#7a5a80', '#b79aa8', '#e6d6cc', '#fbf3df', '#ffffff']), iris: P.hexes(['#0d3a46', '#14707a', '#22b0a2', '#7be8b4', '#dcffd0']), ink: P.hexes(['#12081c', '#12081c']), horn: P.hexes(['#3a2a3c', '#70585a', '#ab9078', '#dcc79c', '#fff2cc']), armor: P.hexes(['#18203e', '#2f4a7c', '#4f86b8', '#94cfe0', '#effcf0']) };

  // art = how wide a circle is drawn against its height: 1 for square pixels, 7:8 for the television
  function scene(art, look) {
    const s = P.sculpt(W, H, [
      ...[[-1, 0], [1, 0]].flatMap(([side]) => [0, 1, 2].map((k) => P.limb('flesh', 60 + side * 26 * art, 50 + k * 9, 4.5, 60 + side * (43 - k * 2) * art, 62 + k * 11, 1.4))),
      ...[-34, -17, 0, 17, 34].map((a) => { const r = (a / 180) * Math.PI, x = Math.sin(r) * art, y = -Math.cos(r); return P.limb('horn', 60 + x * 30, 46 + y * 30, 4.2, 60 + x * 43, 46 + y * 43, 0.8); }),
      P.ball('flesh', 60, 46, 33 * art, 33), P.ball('white', 60, 46, 24 * art, 24), P.ball('iris', 60 + look[0] * art, 46 + look[1], 12.5 * art, 12.5), P.ball('ink', 60 + look[0] * 1.15 * art, 46 + look[1] * 1.15, 6 * art, 6, { level: 0 }), P.dots('white', Math.round(54 + look[0]), Math.round(38 + look[1]), ['.444', '4444', '444.']),
      P.limb('armor', 18, 90, 2.4, 18, 84, 2.6), P.ball('armor', 18, 79, 3.4), P.limb('armor', 23, 86, 0.8, 29, 76, 0.7, { level: 4 }), P.ball('horn', 14.5, 86, 2.6, 3.4)]);
    const levels = P.steps(s, { light: [-0.5, -0.75, 0.5], curve: 1.15, wrap: 0.25 }), cv = A.surface(W, H), c = cv.getContext('2d'), image = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { // the temple
      const pillar = Math.min(Math.abs(x - 6), Math.abs(x - 114), Math.abs(x - 26) + 2, Math.abs(x - 94) + 2), d = P.BAYER[(y & 3) * 4 + (x & 3)] / 16, glow = Math.exp(-((Math.hypot(x - 60, y - 46) / 52) ** 2));
      let v = y > 88 ? 2 + (y === 89 ? 1.4 : 0) - ((x + y * 3) % 24 < 1 ? 1 : 0) - (y > 95 ? 1 : 0) + glow : pillar < 7 ? 1.3 + (pillar < 5 ? 1.1 - (((x - 6) % 20) + 6) * 0.08 : 0) - (y % 22 === 0 ? 1 : 0) : glow * 3.3;
      image.data.set([...DARK[U.clamp(Math.floor(v + (d - 0.5) * 0.7), 0, 4)], 255], (y * W + x) * 4);
    }
    c.putImageData(image, 0, 0); c.drawImage(P.paint(s, levels, RAMPS), 0, 0); return cv;
  }
  const looks = [[0, 0], [-6, 5], [6, 3], [0, -4]], kept = {};
  define('pixel-aspect-ratio', {
    h: 332, fidelity: 'live-sim',
    hint: 'The dashed ring is a true circle. Turn on “Draw for the television”: the artist makes the eye seven pixels wide for every eight high. Now the television is right and the monitor is wrong. One file cannot be round on both.',
    params: [{ k: 'fix', label: 'Draw for the television', type: 'bool', v: false }, { k: 'par', label: 'Pixel width on the TV', min: 1, max: 1.25, step: 0.01, v: 1.14, unit: '×' }, { k: 'ring', label: 'True circle', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, Q, _, h) {
      const art = Q.fix ? 7 / 8 : 1, k = [0, 0, 1, 0, 2, 2, 0, 3][Math.floor(S.t / 0.9) % 8], cv = (kept[[art, k]] ||= scene(art, looks[k])), shape = [art, art * Q.par], round = shape.map((v) => Math.abs(v - 1) < 0.03);
      const say = (v) => (Math.abs(v - 1) < 0.03 ? 'the eye is round' : `the eye is ${Math.round(Math.abs(v - 1) * 100)}% too ${v > 1 ? 'wide' : 'narrow'}`);
      U.clear(ctx, h);
      U.pair(ctx, h, [
        { label: 'monitor: square pixels', good: round[0], verdict: say(shape[0]), caption: Q.fix ? 'made for the television, so a plain emulator squeezes it' : 'what the artist sees in a paint program today' },
        { label: `old TV: pixels ${Q.par.toFixed(2)}× wide`, good: round[1], verdict: say(shape[1]), caption: round[1] ? 'the television stretches the picture back to round' : 'the same file, pulled wide to fill the tube' },
      ], (c, w, top, bottom, i) => {
        const wide = W * (TALL / H) * (i ? Q.par : 1), x = (w - wide) / 2, y = top + 14;
        c.fillStyle = i ? '#3a2c26' : '#1c2126'; c.fillRect(0, top, w, bottom - top);
        if (i) { c.fillStyle = '#6a5040'; c.fillRect(0, bottom - 34, w, 34); c.fillStyle = '#211a1a'; c.beginPath(); c.roundRect(x - 9, y - 9, wide + 18, TALL + 42, 12); c.fill(); c.fillStyle = '#3b3131'; c.fillRect(x, y + TALL + 12, wide * 0.55, 10); for (let b = 0; b < 3; b++) U.circle(c, x + wide - 14 - b * 20, y + TALL + 17, 6, '#544646'); }
        else { c.fillStyle = '#2c343b'; c.fillRect(0, bottom - 26, w, 26); c.fillStyle = '#0c0e10'; c.beginPath(); c.roundRect(x - 7, y - 7, wide + 14, TALL + 14, 4); c.fill(); c.fillRect(w / 2 - 12, y + TALL + 6, 24, 22); c.fillRect(w / 2 - 46, y + TALL + 27, 92, 6); }
        c.save(); if (i) { c.beginPath(); c.roundRect(x, y, wide, TALL, 10); c.clip(); } P.blit(c, cv, x, y, wide, TALL); c.restore();
        if (Q.ring) { const r = 33 * (TALL / H) * 1; c.strokeStyle = C.ink; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.arc(x + wide / 2, y + 46 * (TALL / H), r, 0, 7); c.stroke(); c.setLineDash([]); }
      });
    },
  });
})();
