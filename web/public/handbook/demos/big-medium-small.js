// Big, medium, small. A mech boss from the same eleven parts twice. On the left all parts have about the same size. On the right one
// part leads, a few support it and the small ones gather at the joints. The squares under each mech are its parts, sorted.
// needs: easel
(() => {
  const { K, define, range, select, pair, grain, lerp } = window.Easel, { css, grad } = K;
  const HULL = [0.70, 0.155, 52], DARK = [0.34, 0.045, 255], BONE = [0.92, 0.035, 88], LINE = css([0.17, 0.04, 265]);
  // Every part: even [x, y, w, h], then with a clear order of sizes. The areas add up to about the same.
  const PARTS = [
    { k: 'torso', a: [160, 138, 62, 58], b: [150, 122, 138, 112], col: HULL }, { k: 'head', a: [160, 80, 54, 46], b: [166, 56, 34, 24], col: BONE }, { k: 'hip', a: [160, 192, 56, 40], b: [152, 190, 60, 24], col: DARK },
    { k: 'armL', a: [98, 132, 48, 58], b: [56, 98, 26, 40], col: DARK }, { k: 'fistL', a: [90, 192, 50, 52], b: [48, 150, 34, 54], col: HULL }, { k: 'armR', a: [222, 132, 48, 58], b: [248, 106, 48, 46], col: DARK }, { k: 'fistR', a: [230, 192, 50, 52], b: [258, 186, 84, 104], col: HULL },
    { k: 'thighL', a: [130, 238, 46, 46], b: [122, 222, 26, 42], col: DARK }, { k: 'thighR', a: [190, 238, 46, 46], b: [184, 222, 26, 42], col: DARK }, { k: 'footL', a: [124, 288, 54, 42], b: [110, 278, 52, 62], col: HULL }, { k: 'footR', a: [196, 288, 54, 42], b: [194, 278, 52, 62], col: HULL },
  ];
  function plate(c, x, y, w, h, col) {
    const k = Math.min(w, h) * 0.2, L = x - w / 2, T = y - h / 2, R = x + w / 2, B = y + h / 2, pts = [[L + k, T], [R - k, T], [R, T + k], [R, B - k], [R - k, B], [L + k, B], [L, B - k], [L, T + k]]; K.poly(c, pts, css(col), LINE, 2.4); K.poly(c, [[L + k, T], [R - k, T], [R, T + k], [L, T + k]], css([Math.min(0.97, col[0] + 0.12), col[1] * 0.85, col[2] + 6])); K.poly(c, [[L, B - k], [R, B - k], [R - k, B], [L + k, B]], css([col[0] * 0.74, col[1], col[2] - 10])); K.poly(c, [[R, T + k], [R, B - k], [R - w * 0.16, B - k], [R - w * 0.16, T + k]], css([col[0] * 0.86, col[1], col[2] - 6])); K.poly(c, pts, null, LINE, 2.4);
  }
  const bolt = (c, x, y, r) => { K.circle(c, x, y, r, css([0.80, 0.03, 90]), LINE, 1); K.circle(c, x - r * 0.25, y - r * 0.25, r * 0.35, '#fff'); };
  const vent = (c, x, y, w) => { for (let k = 0; k < 4; k++) { c.fillStyle = css([0.20, 0.04, 262]); c.fillRect(x - w / 2, y + k * 4.4, w, 2.4); } };
  function mech(c, t, spread) {
    const P = Object.fromEntries(PARTS.map((p) => [p.k, [...p.a.map((v, i) => lerp(v, p.b[i], t)), p.col]])), rod = (a, b, r) => { K.line(c, a[0], a[1], b[0], b[1], LINE, r + 4); K.line(c, a[0], a[1], b[0], b[1], css([0.60, 0.03, 250]), r); }, draw = (k) => plate(c, ...P[k]);
    for (const [a, b, r] of [['torso', 'hip', 15], ['hip', 'thighL', 11], ['hip', 'thighR', 11], ['thighL', 'footL', 10], ['thighR', 'footR', 10], ['torso', 'armL', 13], ['armL', 'fistL', 10], ['torso', 'armR', 18], ['armR', 'fistR', 14], ['torso', 'head', 10]]) rod(P[a], P[b], r);
    for (const k of ['hip', 'thighL', 'thighR', 'footL', 'footR', 'armL', 'fistL', 'head', 'torso', 'armR', 'fistR']) draw(k);
    // what makes it a machine: an eye, a cockpit, a cannon in the big fist
    const H = P.head, T = P.torso, F = P.fistR; c.fillStyle = LINE; c.beginPath(); c.roundRect(H[0] - H[2] * 0.36, H[1] - H[3] * 0.14, H[2] * 0.72, H[3] * 0.34, 3); c.fill(); K.circle(c, H[0] - H[2] * 0.10, H[1] + H[3] * 0.03, Math.min(H[2], H[3]) * 0.15, css([0.88, 0.17, 185])); K.circle(c, T[0] - T[2] * 0.12, T[1] - T[3] * 0.02, T[3] * 0.25, css(DARK), LINE, 2.4); K.circle(c, T[0] - T[2] * 0.12, T[1] - T[3] * 0.02, T[3] * 0.17, css([0.80, 0.15, 185]), LINE, 1.6); K.circle(c, T[0] - T[2] * 0.12 - T[3] * 0.06, T[1] - T[3] * 0.08, T[3] * 0.045, '#fff'); K.circle(c, F[0], F[1] + F[3] * 0.10, F[2] * 0.30, css(DARK), LINE, 2.4); K.circle(c, F[0], F[1] + F[3] * 0.10, F[2] * 0.19, css([0.14, 0.03, 265]));
    // the same number of bolts and vents, spread over everything or gathered where parts meet
    const joints = [[P.torso[0] + P.torso[2] * 0.33, P.torso[1] - P.torso[3] * 0.24], [P.armR[0], P.armR[1]], [P.fistR[0], P.fistR[1] - P.fistR[3] * 0.34], [P.hip[0], P.hip[1]]];
    if (spread) { PARTS.forEach((p) => { const q = P[p.k]; for (const u of [-0.3, 0, 0.3]) for (const s of [-0.28, 0.3]) bolt(c, q[0] + u * q[2], q[1] + s * q[3], 2.6); if (q[2] > 40 && p.k !== 'torso' && p.k !== 'head') vent(c, q[0], q[1] - 8, q[2] * 0.4); }); }
    else { joints.forEach(([x, y], j) => { vent(c, x, y - 9, j === 3 ? 30 : 22); for (let k = 0; k < 4; k++) bolt(c, x - 10.5 + k * 7, y + 14, 2.2); }); }
    return PARTS.map((p) => P[p.k][2] * P[p.k][3]).sort((a, b) => b - a);
  }
  define('big-medium-small', {
    hint: 'Make the sizes more different and watch the squares below. Somewhere on the way the heap of boxes gets a fist that you are afraid of. Then spread the bolts evenly and see the noise come back.',
    h: 460, params: [range('v', 'Difference between the sizes', 1), select('d', 'Bolts and vents', [['j', 'Gathered at the joints'], ['e', 'Spread evenly']])],
    draw(c, P, H) {
      pair(c, H, [
        { label: 'All medium', good: false, verdict: 'Eleven parts, one size', caption: 'No part leads, so you cannot say what this boss does.' },
        { label: 'Big, medium, small', good: P.v > 0.6 && P.d === 'j', verdict: P.v < 0.3 ? 'Still one size' : P.d === 'e' ? 'The bolts spoil the calm areas' : P.v < 0.6 ? 'An order begins' : 'Chest and cannon lead', caption: P.d === 'e' ? 'The plates have no rest left, so the details fight the shape.' : 'You see the cannon first, and the tiny head makes the chest look huge.' },
      ], (g, w, top, base, i) => {
        const h = base - top; g.save(); g.translate(0, top); g.fillStyle = grad(g, 0, 0, 0, h, [[0, css([0.52, 0.075, 195])], [0.8, css([0.82, 0.05, 165])]]); g.fillRect(0, 0, w, h); for (const [x, y, r] of [[40, 300, 70], [282, 306, 84], [160, 316, 60]]) { g.fillStyle = css([0.66, 0.06, 185]); g.fillRect(x - r * 0.5, y - r * 2.2, r * 0.5, r * 2.3); g.fillRect(x + r * 0.05, y - r * 1.5, r * 0.45, r * 1.6); } K.poly(g, [[0, 308], [w, 302], [w, h], [0, h]], css([0.38, 0.055, 220])); g.fillStyle = 'rgba(8,18,30,.4)'; g.beginPath(); g.ellipse(160, 312, 104, 8, 0, 0, 7); g.fill();
        const list = mech(g, i ? P.v : 0, i ? P.d === 'e' : true), k = 0.33; let x = 12; for (const a of list) { const s = Math.sqrt(a) * k; g.fillStyle = css(HULL); g.fillRect(x, h - 10 - s, s, s); x += s + 4; } grain(g, w, h, 0.03); g.restore();
      });
    },
  });
})();
