// The same archer in front of the same wall. The wall is a height map with a light on it, built from three sizes of
// variation, and the two contrast numbers are measured on its pixels.
// needs: illus
(() => {
  const { U, define, range, toggle } = ArtKit, { lerp, clamp, css } = U;
  const { curve, form, fill, glow, vignette, body, ink, oval } = Illus;
  const WW = 318, kept = new Map();
  // stone: a height 0..1 and the number of its block, for the point (x, y) of the wall.
  function stone(x, y) {
    const bh = 42, j = Math.floor(y / bh), off = U.hash(j, 7) * 70; let X = x + off, i = 0, left = 0, w = 0;
    for (;;) { w = 46 + U.hash(i, j, 4) * 42; if (X < left + w) break; left += w; i++; }
    const wob = (U.noise(x / 9, y / 9, 3) - 0.5) * 4, d = Math.min(X - left, left + w - X, y - j * bh, j * bh + bh - y) + wob;
    return [clamp((d - 1.5) / 5), i * 31 + j * 7];
  }
  function wall(h, con, large, fine) {
    const key = [h, con, large, fine].map((v) => v.toFixed(2)).join(); if (kept.has(key)) return kept.get(key);
    const s = U.surface(WW, h), q = s.getContext('2d', { willReadFrequently: true }), im = q.createImageData(WW, h), L = new Float32Array(WW * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < WW; x++) {
      const [a, id] = stone(x, y), b = stone(x - 2, y - 2)[0], crack = U.noise(x / 5 + id, y / 7, 8) > 0.83 ? -0.1 : 0;
      const mid = (a - 1) * 0.3 + (a - b) * 0.22 + (U.hash(id, 1) - 0.5) * 0.16 + crack;
      const big = (U.fbm(x / 95, y / 80, 21, 3) - 0.5) * 0.5 - clamp((y / h - 0.55) * 1.2) * 0.14, small = (U.hash(x, y, 5) - 0.5) * 0.34;
      const v = clamp(0.46 + mid * con + big * large * 0.55 + small * fine * lerp(0.35, 1, con), 0.04, 0.98); L[y * WW + x] = v;
      const moss = large * clamp((U.fbm(x / 60, y / 50, 40, 3) - 0.52) * 5) * 0.5, c = U.rgb(v, lerp(0.028, 0.05, moss), lerp(262, 165, moss)), k = (y * WW + x) * 4; im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = 255;
    }
    q.putImageData(im, 0, 0);
    // the loudest step inside the wall: the light and the dark end of its pixels, without the last 3% on each side
    const all = Float32Array.from(L).sort(), ends = [all[Math.floor(all.length * 0.03)], all[Math.floor(all.length * 0.97)]].map((v) => U.rgb(v, 0.03, 262)), out = { s, loud: U.contrast(...ends), mean: U.rgb(all[all.length >> 1], 0.03, 262) };
    if (kept.size > 30) kept.delete(kept.keys().next().value); kept.set(key, out); return out;
  }
  const TUNIC = [0.74, 0.12, 78];
  function archer(c, x, G, H) {
    const u = H / 7, hy = G - 0.48 * H, sy = G - H + 1.42 * u, J = { head: [x + 0.12 * u, G - H + 0.5 * u], neck: [x + 0.04 * u, G - H + 1.15 * u], ls: [x - 0.72 * u, sy], rs: [x + 0.66 * u, sy - 0.02 * u], le: [x - 1.75 * u, sy + 0.1 * u], re: [x + 1.55 * u, sy + 0.1 * u], lh: [x - 0.5 * u, sy - 0.05 * u], rh: [x + 2.45 * u, sy - 0.04 * u], ll: [x - 0.3 * u, hy], rl: [x + 0.3 * u, hy], lk: [x - 0.72 * u, hy + 1.6 * u], rk: [x + 0.72 * u, hy + 1.55 * u], lf: [x - 0.98 * u, G - 0.26 * u], rf: [x + 0.95 * u, G - 0.26 * u] };
    const bow = [x + 2.72 * u, sy - 0.02 * u];
    form(c, curve([[x - 0.35 * u, sy - 0.4 * u], [x + 0.35 * u, sy - 0.35 * u], [x + 0.2 * u, hy + 1.2 * u], [x - 1.5 * u, hy + 1.9 * u, 1], [x - 0.95 * u, hy]]), [0.52, 0.16, 28], { shade: [0.36, 0.13, 22], dx: -0.25 * u });
    body(c, J, u, { cols: { top: TUNIC, topS: [0.56, 0.12, 58], legs: [0.5, 0.06, 65], legsS: [0.35, 0.05, 45], skin: [0.8, 0.07, 58], skinS: [0.6, 0.09, 35], belt: [0.36, 0.08, 35] }, face: { look: 1, browIn: -0.5, lid: 0.7, smile: -0.1 },
      hat: (d, hx, hy2, k) => form(d, curve([[hx - 0.44 * k, hy2 + 0.35 * k], [hx - 0.5 * k, hy2 - 0.2 * k], [hx - 0.2 * k, hy2 - 0.62 * k], [hx + 0.22 * k, hy2 - 0.62 * k], [hx + 0.48 * k, hy2 - 0.2 * k], [hx + 0.42 * k, hy2 + 0.3 * k], [hx + 0.3 * k, hy2 - 0.05 * k], [hx, hy2 - 0.27 * k], [hx - 0.27 * k, hy2 - 0.05 * k], [hx - 0.25 * k, hy2 + 0.52 * k]]), [0.52, 0.16, 28], { shade: [0.36, 0.13, 22], dx: -0.14 * k }) });
    ink(c, curve([[bow[0] - 0.5 * u, bow[1] - 1.75 * u], [bow[0], bow[1] - 0.9 * u], [bow[0] + 0.12 * u, bow[1]], [bow[0], bow[1] + 0.9 * u], [bow[0] - 0.5 * u, bow[1] + 1.75 * u]], { close: false }), [0.42, 0.1, 45], 0.15 * u);
    U.poly(c, [[bow[0] - 0.5 * u, bow[1] - 1.75 * u], [x - 0.3 * u, sy - 0.05 * u], [bow[0] - 0.5 * u, bow[1] + 1.75 * u]], null, '#f4ead2', 1.2, true); U.line(c, x - 0.3 * u, sy - 0.05 * u, bow[0] + 0.6 * u, bow[1], '#f4ead2', 2);
  }
  define('texture-and-detail', {
    hint: 'Squint, or switch the blur on. What is left of the wall then is its large variation, and the archer has to win against it.',
    h: 366, params: [range('con', 'Wall contrast', 0.22), range('large', 'Large variation', 0.8), range('fine', 'Fine grain', 0.15), toggle('squint', 'Squint')],
    note: (P) => (P.con > 0.65 ? 'The gaps between the stones shout louder than the archer.' : P.large < 0.2 && P.fine > 0.5 ? 'Only grain: up close it is noise, and from a distance the wall turns flat.' : P.large < 0.2 ? 'Calm, but empty. Large patches of light, damp and moss would give this wall a past.' : 'Large soft patches tell you the wall is old. The stones are still there, and they whisper.'),
    draw(c, S, P, W, h) {
      const w = W / 2, H = h - 34, G = H - 24; c.fillStyle = css([0.17, 0.03, 265]); c.fillRect(0, 0, W, h);
      [[1, 0.08, 1], [P.con, P.large, P.fine]].forEach((o, i) => {
        const q = wall(H, ...o); c.save(); c.translate(i * (w + 1), 0); c.beginPath(); c.rect(0, 0, w - 1, H); c.clip();
        c.drawImage(q.s, 0, 0, w, H); glow(c, 40, 60, 230, [0.72, 0.1, 75], 0.28);
        fill(c, curve([[-9, G + 2], [w / 2, G - 1], [w + 9, G + 2], [w + 9, h], [-9, h]], { t: 0.3 }), [0.2, 0.035, 265]); fill(c, oval(132, G + 4, 62, 7), [0.1, 0.03, 265], 0.6);
        archer(c, 128, G + 4, 226); vignette(c, w, H, 0.45);
        if (P.squint) U.blur(c, 0, 0, w - 1, H, 5);
        c.restore();
        const hero = U.contrast(U.rgb(...TUNIC), q.mean), ok = hero > q.loud;
        U.text(c, i ? 'yours' : Demo.U.phone ? 'photo' : 'photo texture', i * w + 12, h - 12, { size: 13, w: 700 }); U.text(c, `${ok ? 'the archer' : 'the wall'} wins${Demo.U.phone ? '' : ' in contrast'}, ${(ok ? hero : q.loud).toFixed(1)} to ${(ok ? q.loud : hero).toFixed(1)}`, i * w + w - 12, h - 12, { align: 'right', size: 12, w: 600, color: css(ok ? [0.84, 0.13, 165] : [0.78, 0.14, 35]) });
      });
    },
  });
})();
