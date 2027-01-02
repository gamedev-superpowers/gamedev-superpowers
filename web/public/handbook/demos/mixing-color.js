// needs: artkit
// A berry bush out of focus, blurred once on the numbers in the file and once on light.
(() => {
  const { U, define, range, select } = ArtKit, { clamp, lerp, css, circle } = U;
  const H = 384, PW = 318, PH = 264, RW = 318, RH = 264;
  // berry, leaf
  const PAIRS = { red: [[0.58, 0.225, 27], [0.62, 0.19, 143]], blue: [[0.5, 0.2, 262], [0.86, 0.17, 95]], pink: [[0.6, 0.24, 355], [0.78, 0.13, 200]] };
  const css8 = (v) => `rgb(${v.map((x) => Math.round(x)).join()})`;
  const light = (q) => q.map((v) => U.toLinear(v / 255)), bytes = (q) => q.map((v) => U.toGamma(clamp(v)) * 255);
  // Kubelka-Munk mixing on three channels: absorption and scattering add up, not light.
  const paint = (a, b, t) => bytes(light(a).map((v, i) => { const f = (R) => { R = clamp(R, 0.045, 0.985); return (1 - R) ** 2 / (2 * R); }, k = lerp(f(v), f(light(b)[i]), t); return 1 + k - Math.sqrt(k * k + 2 * k); }));

  function bush(pair) {
    const s = U.surface(RW, RH), c = s.getContext('2d', { willReadFrequently: true }), [B, G] = pair, R = U.rng(11);
    c.fillStyle = css([G[0] - 0.02, G[1], G[2]]); c.fillRect(0, 0, RW, RH);
    const leaf = (x, y, r, a, d) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(-r * 0.1, -r * 0.62, r, 0); c.quadraticCurveTo(-r * 0.1, r * 0.62, -r, 0); c.fillStyle = css([G[0] + d, G[1], G[2] - d * 60]); c.fill(); c.strokeStyle = css([G[0] + d + 0.07, G[1] * 0.9, G[2]]); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-r, 0); c.lineTo(r * 0.9, 0); c.stroke(); c.restore(); };
    for (let i = 0; i < 90; i++) leaf(R() * RW, R() * RH, 26 + R() * 22, R() * 6.3, (R() - 0.5) * 0.13);
    const berry = (x, y, r) => { circle(c, x, y, r, css(B)); c.fillStyle = css([B[0] - 0.05, B[1], B[2]]); c.beginPath(); c.arc(x, y, r, 0.1, Math.PI * 0.95); c.quadraticCurveTo(x, y + r * 0.5, x + r, y + r * 0.1); c.fill(); circle(c, x - r * 0.34, y - r * 0.38, r * 0.17, css([0.93, 0.03, B[2]])); };
    for (const [x, y, r] of [[92, 78, 40], [150, 122, 46], [70, 158, 44], [132, 206, 38], [232, 62, 34], [268, 128, 40], [222, 184, 44], [292, 214, 30], [26, 40, 24], [24, 232, 30], [186, 30, 20]]) berry(x, y, r);
    return s;
  }
  // Three box blurs in a row come very close to a Gaussian. `linear` decides what is averaged: light, or the stored numbers.
  const LIN = Float32Array.from({ length: 256 }, (_, i) => U.toLinear(i / 255));
  function blurred(src, radius, linear) {
    const im = src.getContext('2d').getImageData(0, 0, RW, RH), d = im.data, r = Math.round(radius), n = RW * RH;
    if (r > 0) for (let ch = 0; ch < 3; ch++) {
      let a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = linear ? LIN[d[i * 4 + ch]] : d[i * 4 + ch] / 255;
      const pass = (from, to, len, lines, step, jump) => { for (let l = 0; l < lines; l++) { const o = l * jump, at = (i) => from[o + clamp(i, 0, len - 1) * step]; let sum = 0; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < len; i++) { to[o + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } };
      for (let k = 0; k < 3; k++) { pass(a, b, RW, RH, 1, RW); pass(b, a, RH, RW, RW, 1); }
      for (let i = 0; i < n; i++) d[i * 4 + ch] = Math.round((linear ? U.toGamma(a[i]) : a[i]) * 255);
    }
    const s = U.surface(RW, RH); s.getContext('2d').putImageData(im, 0, 0); return s;
  }

  define('mixing-color', {
    fidelity: 'model', modelNote: 'The blur and the two screen mixtures are the real calculation. The paint is estimated from red, green and blue only. Real pigments are measured at many wavelengths.',
    hint: 'The same bush, blurred by the same amount. Only the math differs. Look at the rims, where berry and leaf mix: on the left they turn dark and dirty, on the right they stay bright. Below are the same two colors mixed half and half.',
    h: H, params: [range('r', 'Blur', 7, 0, 14, 1, ' px'), select('p', 'Berries and leaves', [['red', 'Red on green'], ['blue', 'Blue on yellow'], ['pink', 'Pink on cyan']])],
    note: (P) => P.r < 1 ? 'Without a blur nothing is mixed, so both pictures are equal.' : { red: 'Averaging the stored numbers loses light, so every rim gets a dark seam.', blue: 'In light, blue and yellow meet in a pale gray. As paint they make green.', pink: 'The seam is weaker here, because both colors are already light.' }[P.p],
    draw(c, S, P, W) {
      const pair = PAIRS[P.p], [a, b] = pair.map((q) => U.rgb(...q));
      if (S.pair !== P.p) { S.pair = P.p; S.src = bush(pair); S.key = ''; }
      if (S.key !== P.r) { S.key = P.r; S.out = [false, true].map((l) => blurred(S.src, P.r, l)); }
      c.fillStyle = '#1d1c20'; c.fillRect(0, 0, W, H);
      S.out.forEach((im, i) => {
        const x = i * 322; c.imageSmoothingQuality = 'high'; c.drawImage(im, x, 0, PW, PH);
        // the same rim, enlarged
        const mx = x + 258, my = 204, r = 50; c.save(); c.beginPath(); c.arc(mx, my, r, 0, 7); c.clip(); c.drawImage(im, 183, 48, 32, 32, mx - r, my - r, r * 2, r * 2); c.restore(); circle(c, mx, my, r, null, '#fff', 3); circle(c, x + 199, 64, 16, null, '#fff', 2.5); U.line(c, x + 206, 79, x + 237, 158, '#fff', 2);
        U.tag(c, i ? 'averages the light' : 'averages the numbers', x + 12, 22, { size: 14 });
      });
      const mix = [['numbers', a.map((v, i) => (v + b[i]) / 2)], ['light', bytes(light(a).map((v, i) => (v + light(b)[i]) / 2))], ['paint', paint(a, b, 0.5)]];
      mix.forEach(([name, q], i) => {
        const x = 14 + i * 213, y = 318; circle(c, x + 34, y - 11, 19, css8(a)); circle(c, x + 34, y + 21, 19, css8(b));
        U.text(c, '=', x + 66, y + 11, { size: 20, w: 700 }); c.fillStyle = css8(q); c.beginPath(); c.roundRect(x + 88, y - 31, 84, 50, 6); c.fill(); U.text(c, name, x + 130, y + 40, { align: 'center', size: 14, w: 600 });
      });
    },
  });
})();
