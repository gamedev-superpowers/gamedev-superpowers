// A screenshot, four comments on it, and what the maker does with each. The ring is placed by a measurement:
// the spot of the picture that differs most from what is around it, in lightness and color.
// needs: illus
(() => {
  const { U, define, select, toggle } = ArtKit, { css, mix } = U;
  const { curve, oval, rect, tube, form, fill, ink, glow, grain, vignette, picture } = Illus;
  const PW = 312, PH = 236;
  function alley(c, o = {}) {
    const night = o.sky ? [0.36, 0.14, 310] : [0.3, 0.06, 245], far = o.sky ? [0.28, 0.1, 305] : [0.25, 0.05, 250], wall = o.odd ? [0.27, 0.07, 150] : [0.21, 0.045, 255], lamp = o.fix ? [0.6, 0.07, 75] : [0.95, 0.14, 82], power = o.fix ? 0.16 : 1;
    c.fillStyle = U.grad(c, 0, 0, 0, PH, [[0, css(far)], [0.7, css(night)], [1, css([0.17, 0.04, 255])]]); c.fillRect(0, 0, PW, PH);
    for (let i = 0; i < 8; i++) { const x = i * 44 - 14, t = 48 + U.hash(i, 8) * 42; fill(c, curve([[x, PH, 1], [x, t, 1], [x + 20, t - 20, 1], [x + 41, t, 1], [x + 41, PH, 1]]), mix(far, wall, 0.45)); }
    form(c, curve([[-5, 240, 1], [-5, 20, 1], [62, 42, 1], [62, 240, 1]]), wall, { shade: mix(wall, [0.1, 0.03, 255], 0.5), dx: 6, dy: 2 }); form(c, curve([[250, 240, 1], [250, 52, 1], [318, 26, 1], [318, 240, 1]]), wall, { shade: mix(wall, [0.1, 0.03, 255], 0.5), dx: -6, dy: 2 }); for (const [x, y] of [[10, 74], [32, 80], [270, 86], [292, 80], [270, 130], [12, 124]]) fill(c, rect(x, y, 14, 22, 2), o.fix ? [0.26, 0.05, 250] : [0.36, 0.05, 240]);
    fill(c, curve([[-9, 190], [90, 184], [230, 184], [320, 190], [320, 245], [-9, 245]], { t: 0.2 }), [0.25, 0.04, 250]); for (let i = 0; i < 26; i++) fill(c, oval(U.hash(i, 2) * PW, 194 + U.hash(i, 3) * 44, 8 + U.hash(i, 4) * 7, 2.2), [0.31, 0.04, 245], 0.6);
    // the lamp: the only warm thing in the picture, until the maker hears about it
    form(c, rect(83, 74, 6, 122, 2), [0.2, 0.03, 260], { shade: [0.12, 0.02, 260], dx: -2 }); ink(c, curve([[86, 76], [88, 58], [104, 55]], { close: false }), [0.16, 0.03, 260], 4); form(c, curve([[95, 62, 1], [113, 62, 1], [110, 84, 1], [98, 84, 1]]), lamp); glow(c, 104, 74, 104, [0.85, 0.15, 72], 0.85 * power); if (!o.fix) { c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = css([0.55, 0.11, 70], 0.45); c.beginPath(); c.ellipse(104, 200, 58, 11, 0, 0, 7); c.fill(); c.restore(); }
    // the boy with his kite, who should be the first thing seen
    const coat = o.fix ? [0.64, 0.2, 32] : o.odd ? [0.38, 0.09, 110] : [0.36, 0.045, 245], coatS = o.fix ? [0.45, 0.17, 24] : mix(coat, [0.15, 0.03, 250], 0.5), skin = o.fix ? [0.82, 0.08, 60] : [0.5, 0.05, 50]; if (o.fix) { glow(c, 214, 158, 92, [0.72, 0.1, 75], 0.6); fill(c, oval(212, 206, 42, 8), [0.6, 0.1, 70], 0.5); }
    fill(c, oval(210, 209, 24, 4), [0.1, 0.03, 255], 0.7); for (const d of [-1, 1]) form(c, tube([[210 + d * 7, 178, 7], [210 + d * 9, 204, 5]]), [0.24, 0.04, 260], { shade: [0.15, 0.03, 260], dx: -3 }); form(c, curve([[202, 138], [218, 138], [229, 164], [231, 187, 1], [210, 192], [190, 187, 1], [192, 162]]), coat, { shade: coatS, dx: -8, dy: -2 }); form(c, oval(210, 126, 14, 15), skin, { shade: mix(skin, [0.25, 0.06, 30], 0.5), dx: -5, dy: -2 }); form(c, curve([[195, 126, 1], [196, 112], [210, 106], [224, 112], [226, 127, 1], [218, 118], [204, 119]]), [0.22, 0.04, 40]); form(c, tube([[226, 150, 6], [238, 164, 5], [242, 178, 4]]), coat, { shade: coatS, dx: -2 });
    const kite = o.fix ? [0.85, 0.15, 88] : [0.42, 0.05, 235]; form(c, curve([[241, 176, 1], [258, 184, 1], [252, 210, 1], [236, 197, 1]]), kite, { shade: mix(kite, [0.3, 0.08, 50], 0.4), dx: -6 }); grain(c, PW, PH, 0.07); vignette(c, PW, PH, 0.5);
  }
  // Where the picture differs most from its surroundings: a small mean against a large one, in OKLab.
  const kept = new Map();
  function shot(key, o) {
    if (kept.has(key)) return kept.get(key); const n = 78, m = 59, im = picture(n, m, (q) => { q.scale(n / PW, m / PH); alley(q, o); }).getContext('2d').getImageData(0, 0, n, m).data, lab = Array.from({ length: n * m }, (_, i) => { const v = U.toOk(im[i * 4], im[i * 4 + 1], im[i * 4 + 2]); return [v.L, v.a * 1.6, v.b * 1.6]; });
    const mean = (x, y, r) => { const s = [0, 0, 0]; let k = 0; for (let j = Math.max(0, y - r); j <= Math.min(m - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(n - 1, x + r); i++) { const v = lab[j * n + i]; s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; k++; } return s.map((v) => v / k); };
    let best = -1, at = [0, 0]; for (let y = 4; y < m - 4; y += 2) for (let x = 4; x < n - 4; x += 2) { const a = mean(x, y, 2), b = mean(x, y, 13), d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (d > best) { best = d; at = [x, y]; } } const out = [(at[0] / n) * PW, (at[1] / m) * PH]; kept.set(key, out); return out;
  }
  const SAY = {
    good: { lines: ['"My eye goes to the lamp first. I think you want the boy.', 'The lamp is the only warm spot."'], has: [1, 1, 1], o: { fix: true }, did: 'moved the light to the boy' },
    weird: { lines: ['"The colors are weird."'], has: [0, 0, 0], o: { odd: true }, did: 'tried other colors' },
    cure: { lines: ['"Make the sky purple."'], has: [1, 0, 0], o: { sky: true }, did: 'made the sky purple' },
    nice: { lines: ['"Looks great, I love it!"'], has: [0, 0, 0], o: {}, did: 'changed nothing' },
  };
  define('giving-critique', {
    hint: 'Read each comment and see what the maker can do with it. The ring marks the strongest contrast, measured on the picture.',
    h: 384, params: [select('say', 'Comment', [['weird', 'The colors are weird'], ['cure', 'Make the sky purple'], ['nice', 'Looks great'], ['good', 'My eye goes to the lamp']], 'good'), toggle('ring', 'Mark the strongest contrast', true)],
    note: (P) => ({ good: 'A place, an effect and a cause. The maker found the cure alone, and the eye lands on the boy now.', weird: 'No place and no cause. The maker guesses, and the lamp still wins.', cure: 'A cure without a problem. The maker obeyed, and the lamp still wins.', nice: 'Kind, and no help. The lamp still wins.' })[P.say],
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.15, 0.02, 255]); c.fillRect(0, 0, W, h); const q = SAY[P.say];
      [[4, 'the screenshot', {}, 'base'], [324, `the maker ${q.did}`, q.o, P.say]].forEach(([x, t, o, key]) => { c.save(); c.translate(x, 4); c.beginPath(); c.rect(0, 0, PW, PH); c.clip(); alley(c, o); if (P.ring) { const [a, b] = shot(key, o); c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([7, 5]); c.beginPath(); c.arc(a, b, 31, 0, 7); c.stroke(); c.setLineDash([]); } c.restore(); U.text(c, t, x + 6, PH + 24, { size: 13, w: 700 }); });
      fill(c, rect(14, h - 108, W - 28, 96, 10), [0.94, 0.012, 85]); fill(c, curve([[60, h - 107, 1], [82, h - 107, 1], [64, h - 121, 1]], { t: 0 }), [0.94, 0.012, 85]); q.lines.forEach((s, i) => U.text(c, s, 32, h - 80 + i * 21 + (q.lines.length < 2 ? 9 : 0), { size: 16, w: 600, color: '#26262c' }));
      ['a place', 'an effect', 'a cause'].forEach((s, i) => { const x = 40 + i * 118, on = q.has[i]; U.circle(c, x, h - 31, 7, css(on ? [0.6, 0.13, 160] : [0.8, 0.01, 85])); if (on) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 3.5, h - 31); c.lineTo(x - 1, h - 28); c.lineTo(x + 4, h - 34); c.stroke(); } U.text(c, s, x + 13, h - 26, { size: 13, w: 600, color: on ? '#26262c' : '#9a948c' }); });
    },
  });
})();
