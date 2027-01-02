// Depth in layers. A side-scroller in a mushroom cave, with our robot in the middle. On the left the plants stand apart and only
// their size differs, as in a first draft. On the right the other cues of depth can be switched on and off.
// needs: easel
(() => {
  const { K, U, define, toggle, pair, grain } = window.Easel, { css, grad, mix, radial } = K;
  function mushroom(c, x, y, s, cap, stem, flat, seed) {
    const lean = (K.hash(seed, 1) - 0.5) * 0.24 * s, tx = x + lean, ty = y - s, r = s * (0.40 + K.hash(seed, 2) * 0.16);
    window.Easel.band(c, [[x, y + s * 0.05, s * 0.085], [x + lean * 0.2, y - s * 0.5, s * 0.055], [tx, ty + s * 0.04, s * 0.07]], css(stem)); if (!flat) { c.fillStyle = css([stem[0] * 0.72, stem[1], stem[2]]); c.beginPath(); c.ellipse(tx, ty + 1, r * 0.93, r * 0.20, 0, 0, 7); c.fill(); for (let k = -4; k <= 4; k++) K.line(c, tx + k * r * 0.05, ty + r * 0.05, tx + k * r * 0.2, ty + r * 0.15 * Math.sqrt(1 - (k / 4.7) ** 2), css([stem[0] * 0.95, stem[1], stem[2]]), 1); }
    c.fillStyle = flat ? css(cap) : grad(c, tx - r, ty - r * 0.8, tx + r, ty, [[0, css([Math.min(0.97, cap[0] + 0.12), cap[1], cap[2] + 8])], [0.55, css(cap)], [1, css([cap[0] * 0.72, cap[1], cap[2] - 12])]]); c.beginPath(); c.moveTo(tx - r, ty); c.bezierCurveTo(tx - r * 0.98, ty - r * 0.98, tx + r * 0.98, ty - r * 0.98, tx + r, ty); c.quadraticCurveTo(tx, ty + r * 0.20, tx - r, ty); c.fill();
    if (!flat) for (const [u, v, q] of [[-0.45, 0.28, 0.10], [0.05, 0.50, 0.13], [0.48, 0.24, 0.09], [-0.12, 0.17, 0.06]]) { c.fillStyle = css([0.95, 0.04, 90]); c.beginPath(); c.ellipse(tx + u * r, ty - v * r, q * r, q * r * 0.72, 0, 0, 7); c.fill(); }
  }
  // [place from 0 to 320, height, layer: 0 far, 1 near]. APART leaves a gap between all of them, so that no plant covers another.
  const PLANTS = [[36, 70, 0], [92, 104, 0], [158, 82, 0], [214, 122, 0], [286, 92, 0], [62, 136, 1], [262, 150, 1]], APART = [[28, 46, 0], [96, 84, 1], [232, 96, 1], [300, 34, 0]];
  define('depth-layers', {
    hint: 'Find the robot in both pictures. Then switch the cues off one at a time, and see which ones the cave can do without. No single cue does it all.',
    h: 430, params: [toggle('o', 'Overlap: near covers far', true), toggle('y', 'Far things stand higher', true), toggle('a', 'Far things are paler', true), toggle('f', 'A dark frame in front', true)],
    draw(c, P, H) {
      const n = 1 + ['o', 'y', 'a', 'f'].filter((k) => P[k]).length;
      pair(c, H, [
        { label: 'Only the sizes differ', good: false, verdict: '1 cue of depth', caption: 'Big plants, small plants, all on one line. Is the small one far away or young?' },
        { label: 'Foreground, middle, background', good: n > 3, verdict: `${n} ${n === 1 ? 'cue' : 'cues'} of depth`, caption: !P.a ? 'The far plants are as strong as the near ones, so the robot has to fight for the eye.' : !P.o ? 'The layers stand side by side, and the cave comes apart.' : n === 5 ? 'Each layer has its own range of light and dark, and the robot has his to himself.' : 'The other cues still hold the picture together.' },
      ], (g, w, top, base, i) => {
        const h = base - top, on = (k) => i && P[k], ground = 300, haze = [0.70, 0.085, 190], ridge = [[262, 40, 3], [292, 34, 8]], rise = (k, x) => ridge[k][0] - K.fbm(x / 44, ridge[k][2], ridge[k][2]) * ridge[k][1], rock = [on('a') ? mix([0.3, 0.07, 265], haze, 0.62) : [0.34, 0.08, 265], on('a') ? mix([0.3, 0.08, 268], haze, 0.28) : [0.31, 0.08, 265]], rocks = (k) => { g.fillStyle = css(rock[k]); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, rise(k, x)); g.lineTo(w, h); g.fill(); };
        g.save(); g.translate(0, top); g.fillStyle = on('a') ? grad(g, 0, 0, 0, h, [[0, css([0.34, 0.085, 262])], [0.62, css([0.72, 0.09, 190])], [1, css([0.55, 0.09, 220])]]) : css([0.46, 0.09, 235]); g.fillRect(0, 0, w, h); if (on('a')) { g.fillStyle = radial(g, 176, 190, 190, [[0, css([0.93, 0.08, 165], 0.8)], [1, css([0.8, 0.08, 185], 0)]]); g.fillRect(0, 0, w, h); }
        // roof of the cave
        g.fillStyle = css(on('a') ? [0.30, 0.08, 268] : [0.26, 0.07, 270]); g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= w; x += 5) g.lineTo(x, 22 + Math.max(0, Math.sin(x / 17) * Math.sin(x / 61 + 1)) * 46); g.lineTo(w, 0); g.fill();
        const layer = (k) => { for (const [X, s, l] of on('o') ? PLANTS : APART) if (l === k) { const y = on('y') ? rise(l, X) + 5 : ground, cap0 = [[0.62, 0.17, 20], [0.66, 0.17, 42]][l], cap = on('a') ? mix(cap0, haze, [0.72, 0.30][l]) : cap0, st0 = [0.84, 0.05, 85], st = on('a') ? mix(st0, haze, [0.66, 0.26][l]) : st0; mushroom(g, X, y, s, cap, st, on('a') && l === 0, X); if (on('y')) { g.fillStyle = css(rock[l]); g.beginPath(); g.ellipse(X, y + s * 0.09, s * 0.17, s * 0.075, 0, 0, 7); g.fill(); } } };
        if (on('y')) rocks(0); layer(0); if (on('y')) rocks(1); layer(1);
        // the ground that one can stand on, with the robot and a coin
        K.poly(g, [[0, ground], [w, ground], [w, h], [0, h]], css([0.27, 0.07, 275])); g.fillStyle = css([0.72, 0.15, 150]); g.fillRect(0, ground, w, 6); for (let x = 3; x < w; x += 7) K.poly(g, [[x - 3.5, ground + 5], [x + 3.5, ground + 5], [x, ground + 11 + K.hash(x, 4) * 5]], css([0.72, 0.15, 150])); const gr = K.rng(5); for (let k = 0; k < 26; k++) { g.fillStyle = css([0.34, 0.07, 275]); g.beginPath(); g.ellipse(gr() * w, ground + 20 + gr() * 50, 4 + gr() * 8, 3 + gr() * 4, 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(10,8,30,.4)'; g.beginPath(); g.ellipse(168, ground + 2, 26, 4, 0, 0, 7); g.fill(); U.hero(g, 166, ground, { h: 76, color: '#ff8a3c', face: 1 });
        if (on('f')) { const d = css([0.13, 0.045, 275]); mushroom(g, -12, 360, 236, [0.13, 0.045, 275], [0.13, 0.045, 275], true, 31); mushroom(g, 326, 376, 150, [0.13, 0.045, 275], [0.13, 0.045, 275], true, 12); g.fillStyle = d; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 4) g.lineTo(x, 344 + 16 * Math.sin(x / w * Math.PI) - K.fbm(x / 20, 9, 2) * 14); g.lineTo(w, h); g.fill(); }
        grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
