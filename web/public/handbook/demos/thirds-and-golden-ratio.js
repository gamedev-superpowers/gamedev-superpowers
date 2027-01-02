// The rule of thirds, tested. One slider places the subject of two key shots at once: a boss who faces us in a symmetrical hall,
// and a glider that crosses a canyon. No single place is right for both.
// needs: easel
(() => {
  const { K, define, range, select, pair, grain } = window.Easel, { css, grad, radial, mix } = K;
  function owl(c, x, y, s) { // the boss, seen from the front
    c.save(); c.translate(x, y); c.scale(s, s); const d = [0.24, 0.07, 20], m = [0.40, 0.13, 26], go = [0.84, 0.14, 82];
    for (const f of [-1, 1]) { K.spline(c, [[f * 30, -50], [f * 76, -70], [f * 92, -20], [f * 84, 44], [f * 62, 84], [f * 34, 60]], { fill: css(d), tension: 0.45 }); for (let k = 0; k < 4; k++) K.spline(c, [[f * (46 + k * 11), 10 - k * 14], [f * (54 + k * 11), 44 - k * 9], [f * (50 + k * 10), 74 - k * 12]], { close: false, stroke: css(m), lw: 3 }); }
    K.spline(c, [[0, -96], [42, -84], [52, -20], [46, 50], [0, 92], [-46, 50], [-52, -20], [-42, -84]], { fill: css(m), tension: 0.5 }); for (let r = 0; r < 4; r++) for (let k = -2 + r * 0.5; k <= 2 - r * 0.5; k++) K.poly(c, [[k * 17 - 8, 4 + r * 19], [k * 17 + 8, 4 + r * 19], [k * 17, 19 + r * 19]], css(go)); for (const f of [-1, 1]) { K.poly(c, [[f * 12, -84], [f * 52, -118], [f * 46, -66]], css(d)); K.circle(c, f * 20, -52, 21, css([0.93, 0.05, 88])); K.circle(c, f * 20, -52, 14, css([0.72, 0.20, 42])); K.circle(c, f * 20, -52, 6.5, '#140608'); K.circle(c, f * 20 - 4, -57, 3, '#fff'); } K.poly(c, [[-8, -42], [8, -42], [0, -20]], css(go)); K.poly(c, [[-30, -92], [-20, -122], [-9, -102], [0, -132], [9, -102], [20, -122], [30, -92], [0, -84]], css(go)); K.circle(c, 0, -104, 4, css([0.6, 0.2, 20])); c.restore();
  }
  function hall(c, w, h, x) {
    const m = w / 2; c.fillStyle = grad(c, 0, 0, 0, h, [[0, css([0.17, 0.045, 15])], [1, css([0.34, 0.09, 28])]]); c.fillRect(0, 0, w, h); c.fillStyle = radial(c, m, 130, 190, [[0, css([0.80, 0.15, 65], 0.9)], [0.5, css([0.58, 0.15, 42], 0.45)], [1, css([0.4, 0.12, 30], 0)]]); c.fillRect(0, 0, w, h); K.circle(c, m, 118, 84, null, css([0.86, 0.13, 82]), 4); K.circle(c, m, 118, 74, null, css([0.72, 0.14, 65]), 1.5); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; K.line(c, m + Math.cos(a) * 74, 118 + Math.sin(a) * 74, m + Math.cos(a) * 84, 118 + Math.sin(a) * 84, css([0.86, 0.13, 82]), 3); }
    K.poly(c, [[m - 60, 262], [m + 60, 262], [w + 90, h], [-90, h]], css([0.42, 0.11, 30])); K.poly(c, [[m - 26, 262], [m + 26, 262], [m + 92, h], [m - 92, h]], css([0.60, 0.19, 28])); for (let k = 0; k < 4; k++) { c.fillStyle = css([0.30 + k * 0.05, 0.08, 28]); c.fillRect(m - 74 + k * 7, 262 - k * 9, 148 - k * 14, 9); }
    for (let k = 3; k >= 0; k--) for (const f of [-1, 1]) { const q = 64 + (3 - k) * 32 + (3 - k) ** 2 * 3, X = m + f * q, W = 11 + (3 - k) * 5, col = mix([0.22, 0.05, 18], [0.50, 0.12, 38], k / 3); c.fillStyle = f < 0 ? grad(c, X - W, 0, X + W, 0, [[0, css(col)], [0.7, css(col)], [1, css([col[0] + 0.16, col[1], col[2] + 14])]]) : grad(c, X - W, 0, X + W, 0, [[0, css([col[0] + 0.16, col[1], col[2] + 14])], [0.3, css(col)], [1, css(col)]]); c.fillRect(X - W, 0, W * 2, 266 + (3 - k) * 20); c.fillStyle = css(col); c.fillRect(X - W * 1.3, 256 + (3 - k) * 20, W * 2.6, 12); } owl(c, x, 168, 0.92);
  }
  function canyon(c, w, h, x) {
    c.fillStyle = grad(c, 0, 0, 0, 260, [[0, css([0.72, 0.10, 220])], [1, css([0.95, 0.045, 150])]]); c.fillRect(0, 0, w, h); K.circle(c, 262, 72, 24, css([0.985, 0.04, 100])); for (const [Y, L, C, hu, s, sd] of [[214, 0.82, 0.055, 75, 60, 2], [262, 0.72, 0.10, 58, 82, 5], [318, 0.56, 0.125, 46, 92, 9]]) { c.fillStyle = css([L, C, hu]); c.beginPath(); c.moveTo(0, h); for (let q = 0; q <= w; q += 2) { const n = K.fbm(q / 62, sd, sd, 3); c.lineTo(q, Y - Math.round(n * 7) / 7 * s); } c.lineTo(w, h); c.fill(); c.fillStyle = css([L - 0.07, C, hu - 6], 0.6); for (let k = 0; k < 3; k++) c.fillRect(0, Y + 10 + k * 17, w, 3); }
    const y = 128; c.save(); c.translate(x, y); c.rotate(-0.08); K.poly(c, [[-46, 4], [14, -22], [58, -6], [6, 2]], css([0.66, 0.20, 32])); K.poly(c, [[-46, 4], [14, -22], [18, -16], [-20, 3]], css([0.95, 0.03, 90])); K.poly(c, [[-46, 4], [6, 2], [58, -6], [8, 12]], css([0.46, 0.15, 28])); K.line(c, 6, 0, -6, 24, css([0.3, 0.05, 260]), 1.6); K.line(c, 6, 0, 22, 24, css([0.3, 0.05, 260]), 1.6); K.line(c, -6, 24, 22, 24, css([0.3, 0.05, 260]), 2); window.Easel.band(c, [[18, 20, 5], [-2, 17, 5.5], [-30, 12, 3.4]], css([0.28, 0.06, 262])); K.circle(c, 25, 18, 6, css([0.90, 0.13, 88])); c.restore(); for (let k = 0; k < 3; k++) K.line(c, x - 60 - k * 12, y + 10 - k * 9, x - 96 - k * 16, y + 13 - k * 9, 'rgba(255,255,255,.7)', 2);
  }
  define('thirds-and-golden-ratio', {
    hint: 'The boss and the glider start on the left third, where a grid would put both. Move them to the middle and ask again. The glider needs room in front of it, and the boss needs the middle of his hall.',
    h: 430, params: [range('x', 'Place of the subject', 0.333, 0.12, 0.88, 0.001), select('g', 'Grid', [['t', 'Thirds'], ['p', 'Golden ratio'], ['n', 'None']])],
    draw(c, P, H) {
      const x = P.x, third = Math.min(Math.abs(x - 1 / 3), Math.abs(x - 2 / 3)) < 0.015, where = Math.abs(x - 0.5) < 0.025 ? 'in the middle' : third ? 'on a third' : Math.min(Math.abs(x - 0.382), Math.abs(x - 0.618)) < 0.012 ? 'on the golden section' : 'off every grid', mid = Math.abs(x - 0.5) < 0.05, room = x < 0.44;
      pair(c, H, [
        { label: 'He faces you', good: mid, verdict: `${mid ? 'Works' : 'Looks misplaced'}, ${where}`, caption: mid ? 'The hall, the ring and the carpet all agree with him.' : 'Everything in the hall points to the middle, and nobody is there.' },
        { label: 'It crosses the picture', good: room, verdict: `${room ? 'Works' : mid ? 'Less space ahead' : 'About to leave'}, ${where}`, caption: room ? 'The empty part lies in front of it, so it has somewhere to go.' : 'There is more room behind it than ahead.' },
      ], (g, w, top, base, i) => {
        const h = base - top; g.save(); g.translate(0, top); (i ? canyon : hall)(g, w, h, x * w); grain(g, w, h, 0.03); for (const t of { t: [1 / 3, 2 / 3], p: [0.382, 0.618], n: [] }[P.g]) { for (const [col, lw] of [['rgba(10,20,30,.5)', 3], ['rgba(255,255,255,.85)', 1.2]]) { K.line(g, t * w, 0, t * w, h, col, lw); K.line(g, 0, t * h, w, t * h, col, lw); } } g.restore();
      });
    },
  });
})();
