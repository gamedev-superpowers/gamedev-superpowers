// Six tries at drawing the same ship. In both rows the student starts with the same mistakes. Below, each try ends with
// a look at the reference, and the largest difference is the only aim of the next one.
// needs: illus
(() => {
  const { U, define, range, toggle } = ArtKit, { css, lerp } = U;
  const { curve, oval, rect, form, fill, ink, inside, glow, grain } = Illus;
  // What can be wrong with the ship: how far off at the first try, and where on the ship one sees it.
  const AIM = [
    { k: 'mast', name: 'the mast is too short', e: -0.34, at: [-4, -104] }, { k: 'hull', name: 'the hull is too long', e: 0.3, at: [66, 8] }, { k: 'sail', name: 'the sail hangs flat', e: -0.75, at: [38, -56] },
    { k: 'bow', name: 'the bow is too low', e: -0.62, at: [66, -14] }, { k: 'value', name: 'the shadows are too weak', e: -0.7, at: [-26, 12] },
  ];
  const SIZE = { mast: 3, hull: 2.6, sail: 1, bow: 1.05, value: 0.85 }; // how much an error of 1 disturbs the picture
  const tries = (look) => { let e = Object.fromEntries(AIM.map((a) => [a.k, a.e])); const out = []; for (let i = 0; i < 6; i++) { const shown = Object.fromEntries(AIM.map((a, j) => [a.k, e[a.k] + (U.hash(i, j, look ? 3 : 9) - 0.5) * 0.1 * Math.min(1, Math.abs(e[a.k]) * 3)])), worst = [...AIM].sort((a, b) => Math.abs(shown[b.k]) * SIZE[b.k] - Math.abs(shown[a.k]) * SIZE[a.k])[0]; out.push({ e: shown, worst, sum: AIM.reduce((s, a) => s + Math.abs(shown[a.k]) * SIZE[a.k], 0) }); if (look) e = { ...e, [worst.k]: e[worst.k] * 0.08 }; } return out; };
  const ROWS = [tries(false), tries(true)];
  function ship(c, x, y, s, e = {}, o = {}) {
    const q = { mast: 0, hull: 0, sail: 0, bow: 0, value: 0, ...e }; c.save(); c.translate(x, y); c.scale(s, s);
    const L = 58 * (1 + q.hull), M = 118 * (1 + q.mast), B = 26 * (1 + q.bow), G = 20 * (1 + q.sail), v = 1 + q.value, dim = (a, b) => [lerp(a[0], b[0], v), lerp(a[1], b[1], v), b[2]];
    const hull = curve([[-L - 8, -20, 1], [-L * 0.5, -5], [L * 0.45, -6], [L + 12, -B, 1], [L * 0.86, 12], [L * 0.45, 30], [-L * 0.55, 30], [-L * 0.9, 12]]), main = curve([[3, -M + 8, 1], [26 + G * 0.6, -M * 0.68], [44 + G, -M * 0.33], [48, -19, 1], [26, -15 - G * 0.15], [3, -17, 1]]), jib = curve([[-3, -M + 20, 1], [-24 + G * 0.35, -M * 0.52], [-L - 2, -23, 1], [-26, -15], [-4, -18, 1]]);
    if (o.line) { for (const p of [hull, main, jib]) ink(c, p, o.line, 2.6 / s); ink(c, curve([[0, -12], [0, -M]], { close: false, t: 0 }), o.line, 2.6 / s); c.restore(); return; }
    const wood = [0.52, 0.11, 42], cloth = [0.94, 0.035, 88];
    fill(c, rect(-2.5, -M, 5, M - 6, 2), [0.36, 0.07, 45]); form(c, jib, cloth, { shade: dim(cloth, [0.74, 0.06, 65]), dx: -9, dy: -3 }); form(c, main, cloth, { shade: dim(cloth, [0.7, 0.07, 55]), dx: -15, dy: -4 }); inside(c, main, () => { for (const t of [0.3, 0.55]) fill(c, rect(0, -M * (1 - t), 90, 9), [0.6, 0.18, 30]); fill(c, curve([[30 + G, -M], [60 + G, -M * 0.5], [60, 0], [30 + G * 0.5, -16], [32 + G, -M * 0.4]]), [0.45, 0.1, 40], 0.3 * v); });
    form(c, hull, wood, { shade: dim(wood, [0.29, 0.08, 30]), dx: -8, dy: -13 }); inside(c, hull, () => ink(c, curve([[-L - 8, -12], [-L * 0.4, 3], [L * 0.45, 2], [L + 12, -B + 9]], { close: false }), [0.82, 0.13, 82], 4)); fill(c, curve([[0, -M, 1], [-24, -M - 2], [-15, -M + 5], [-25, -M + 12], [0, -M + 11, 1]]), [0.6, 0.18, 30]); c.restore();
  }
  const sea = (c, x, y, w, h, calm) => { c.save(); c.beginPath(); c.roundRect(x, y, w, h, 5); c.clip(); c.fillStyle = css(calm ? [0.9, 0.03, 88] : [0.83, 0.06, 200]); c.fillRect(x, y, w, h); return () => c.restore(); };
  define('practice-that-works', {
    hint: 'Step through the tries. In the lower row the red line of the reference shows the largest difference, and the next try has only that one aim.',
    h: 384, fidelity: 'model', modelNote: 'The student is made up. The rows show what the method does with a mistake. They are no measurement of how fast people learn.',
    params: [range('n', 'Try', 2, 1, 6, 1), toggle('look', 'Compare after each try', true)],
    note: (P) => { const q = ROWS[+P.look][P.n - 1]; return P.look ? (P.n === 6 ? 'Six short tries, five aims. What is left is small, and the next target can be a harder ship.' : `Largest difference in try ${P.n}: ${q.worst.name}. That is the whole aim of try ${P.n + 1}.`) : `Try ${P.n} without a look at the reference: ${q.worst.name}, as it was before. Drawing it again makes the habit stronger.`; },
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.3, 0.05, 50]); c.fillRect(0, 0, W, h); for (let i = 0; i < 7; i++) fill(c, rect(0, i * 56, W, 54), [0.31 + U.hash(i, 3) * 0.03, 0.055, 48]);
      const big = [[14, 'the reference'], [326, `try ${P.n}`]], q = ROWS[+P.look][P.n - 1], T = 12, BH = 190, BW = 300;
      big.forEach(([x, t], i) => { const end = sea(c, x, T, BW, BH, i); if (!i) { fill(c, oval(x + 236, T + 44, 21), [0.96, 0.07, 92]); for (let k = 0; k < 4; k++) fill(c, curve([[x - 9, T + 152 + k * 11], [x + 80, T + 146 + k * 11], [x + 170, T + 155 + k * 11], [x + BW + 9, T + 147 + k * 11], [x + BW + 9, T + 220], [x - 9, T + 220]]), [0.6 - k * 0.06, 0.09, 222 + k * 5]); } ship(c, x + 140, T + 146, 1.05, i ? q.e : {}); if (!i) fill(c, curve([[x - 9, T + 176], [x + 120, T + 168], [x + BW + 9, T + 177], [x + BW + 9, T + 220], [x - 9, T + 220]]), [0.42, 0.09, 240]); if (i && P.look) { ship(c, x + 140, T + 146, 1.05, {}, { line: [0.58, 0.22, 28] }); const a = q.worst.at; if (P.n < 6) { c.strokeStyle = css([0.5, 0.2, 262]); c.lineWidth = 4; c.beginPath(); c.arc(x + 140 + a[0] * 1.05, T + 146 + a[1] * 1.05, 25, 0, 7); c.stroke(); } } end(); U.tag(c, t, x + 8, T + 18, { size: 13 }); });
      [['again and again', false], ['compare, then one aim', true]].forEach(([t, look], r) => { const y = 226 + r * 80; if (!look) U.text(c, 'and again', 16, y + 40, { size: 13, w: 700, color: '#f0ddc8' }); U.text(c, look ? 'compare,' : 'again', 16, y + 22, { size: 13, w: 700, color: look ? css([0.86, 0.12, 160]) : '#f0ddc8' }); if (look) U.text(c, 'then one aim', 16, y + 40, { size: 13, w: 700, color: css([0.86, 0.12, 160]) }); ROWS[+look].forEach((a, i) => { const x = 138 + i * 82, end = sea(c, x, y, 76, 66, true); ship(c, x + 37, y + 50, 0.345, a.e); ship(c, x + 37, y + 50, 0.345, {}, { line: [0.58, 0.22, 28] }); end(); if (look === P.look && i === P.n - 1) { c.strokeStyle = css([0.84, 0.15, 85]); c.lineWidth = 3.5; c.strokeRect(x - 1, y - 1, 78, 68); } }); });
      grain(c, W, h, 0.06); void glow;
    },
  });
})();
