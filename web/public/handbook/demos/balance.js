// Balance. A title screen: a whale on one side, a diver with a lamp on the other. The weight of each part is its area times how
// far its value and color stand out from the water, and the picture rests on a needle under its middle.
// needs: easel
(() => {
  const { K, U, define, range, toggle, grain, lerp, clamp } = window.Easel, { css, grad, radial } = K;
  const WATER = [0.42, 0.085, 215], FLOOR = 318;
  function whale(c, x, y, s) {
    const col = [0.24, 0.055, 245], pale = [0.66, 0.05, 210]; c.save(); c.translate(x, y); c.scale(s, s);
    K.spline(c, [[150, -6], [186, -40], [214, -52], [208, -26], [196, -8], [214, 14], [216, 34], [184, 20], [150, 14]], { fill: css([0.20, 0.05, 245]), tension: 0.45 });
    K.spline(c, [[-168, 8], [-160, -36], [-120, -66], [-56, -76], [20, -58], [96, -26], [158, -8], [160, 12], [100, 26], [40, 48], [-30, 62], [-100, 56], [-150, 38]], { fill: grad(c, 0, -76, 0, 62, [[0, css([0.34, 0.07, 232])], [0.5, css(col)], [1, css([0.19, 0.045, 250])]]), tension: 0.5 });
    K.spline(c, [[-168, 10], [-120, 20], [-60, 26], [0, 30], [46, 44], [-30, 62], [-100, 56], [-150, 38]], { fill: css(pale), tension: 0.5 }); for (let i = 0; i < 9; i++) K.spline(c, [[-152 + i * 4, 18 + i * 4.2], [-90 + i * 3, 27 + i * 3.6], [-20 + i * 3, 34 + i * 2.8], [26 - i * 2, 42 + i * 1.4]], { close: false, stroke: css([0.44, 0.06, 225]), lw: 1.5 });
    K.spline(c, [[-166, 8], [-130, 15], [-98, 12]], { close: false, stroke: css([0.14, 0.04, 250]), lw: 2.6 }); K.spline(c, [[-50, 34], [-28, 36], [-10, 74], [-22, 104], [-40, 84]], { fill: css([0.20, 0.05, 245]), tension: 0.5 }); K.circle(c, -92, 2, 5, css([0.90, 0.04, 90])); K.circle(c, -93, 2, 2.6, '#0a1420');
    const g = K.rng(3); for (let i = 0; i < 22; i++) K.circle(c, -150 + g() * 90, -40 + g() * 40, 1 + g() * 2.4, css([0.60, 0.05, 210], 0.7)); c.restore();
  }
  function diver(c, x, y, s, glow) {
    c.fillStyle = radial(c, x - 22 * s, y + 2 * s, 130 * glow, [[0, css([0.95, 0.12, 92], 0.85)], [0.18, css([0.88, 0.13, 88], 0.42)], [0.55, css([0.75, 0.12, 110], 0.14)], [1, css([0.6, 0.1, 190], 0)]]); c.beginPath(); c.arc(x - 22 * s, y + 2 * s, 130 * glow, 0, 7); c.fill();
    c.save(); c.translate(x, y); c.scale(s, s); const red = css([0.64, 0.21, 33]), dark = css([0.32, 0.09, 25]), limb = (p, r, f) => window.Easel.band(c, p.map(([a, b], i) => [a, b, r[i]]), f);
    limb([[8, 10], [24, 18], [40, 14]], [5.5, 4.5, 3], dark); limb([[8, 7], [26, 8], [42, 2]], [6, 5, 3.4], red); K.poly(c, [[38, 12], [58, 20], [54, 8]], css([0.87, 0.15, 90])); K.poly(c, [[40, 0], [62, 0], [56, -11]], css([0.87, 0.15, 90])); c.fillStyle = css([0.80, 0.12, 85]); c.beginPath(); c.roundRect(-8, -12, 19, 9, 4); c.fill();
    limb([[-9, 0], [0, 3], [11, 8]], [7.5, 9, 7], red); limb([[-6, 2], [-13, 9], [-22, 6]], [4, 3.6, 2.6], red); K.circle(c, -15, -6, 9, css([0.86, 0.12, 82])); K.circle(c, -17, -6, 5.6, css([0.55, 0.10, 205])); K.circle(c, -18.5, -8, 1.8, '#fff'); K.circle(c, -23, 3, 4, '#fffbe0'); for (let i = 0; i < 4; i++) K.circle(c, -10 + Math.sin(i * 2) * 4, -22 - i * 11, 2 + i * 0.7, null, css([0.85, 0.05, 200], 0.8), 1.2); c.restore();
  }
  define('balance', {
    hint: 'Swim the diver in toward the middle and watch the beam. Her size does not change, only her distance from the center. Then make her lamp weaker: value and color are weight too.',
    h: 430, params: [range('x', 'The diver, from the middle to the edge', 0.84), range('l', 'Her lamp', 1), toggle('g', 'Show the needle', true)],
    draw(c, P, H) {
      const W = 640, dx = lerp(W / 2 + 20, W - 48, P.x), dy = 176, s = 1.2;
      c.fillStyle = grad(c, 0, 0, 0, FLOOR, [[0, css([0.68, 0.105, 195])], [0.45, css(WATER)], [1, css([0.24, 0.065, 235])]]); c.fillRect(0, 0, W, FLOOR); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const x = 60 + i * 110; K.poly(c, [[x, -10], [x + 34 + i * 5, -10], [x - 90 + i * 8, FLOOR], [x - 150 + i * 4, FLOOR]], grad(c, 0, 0, 0, FLOOR, [[0, 'rgba(160,240,230,.16)'], [0.8, 'rgba(160,240,230,0)']])); } c.restore();
      for (const [Y, L, sd] of [[272, 0.27, 2], [296, 0.17, 6]]) { c.fillStyle = css([L, 0.055, 230]); c.beginPath(); c.moveTo(0, FLOOR); for (let x = 0; x <= W; x += 5) c.lineTo(x, Y + 14 - K.fbm(x / 70, sd, sd) * 62); c.lineTo(W, FLOOR); c.fill(); }
      const g = K.rng(12); for (let i = 0; i < 46; i++) K.circle(c, g() * W, g() * 300, 0.5 + g() * 1.3, css([0.9, 0.04, 190], 0.3)); whale(c, 186, 146, 0.86); diver(c, dx, dy, s, 0.35 + P.l * 0.65);
      K.text(c, 'DEEP CALL', W / 2, 258, { size: 40, w: 800, align: 'center', color: css([0.97, 0.02, 95]) }); K.text(c, 'Press any button', W / 2, 284, { size: 14, w: 600, align: 'center', color: css([0.88, 0.04, 200]) }); grain(c, W, FLOOR, 0.03);
      // A model of weight: area in px² times the contrast with the water, lightness first, then color. The title sits on the middle and adds to neither side.
      const heavy = (area, L, C) => area * (Math.abs(L - WATER[0]) + 0.6 * Math.abs(C - WATER[1])), A = heavy(20500, 0.27, 0.05), B = heavy(1500, 0.66, 0.2) + heavy(11000 * P.l, 0.80, 0.13) * 0.35, arm = [186 - W / 2, dx - W / 2], tilt = (A * arm[0] + B * arm[1]) / (A * 134), even = Math.abs(tilt) < 0.11;
      c.fillStyle = U.C.bg; c.fillRect(0, FLOOR, W, H - FLOOR);
      if (P.g) {
        const a = clamp(tilt * 0.30, -0.15, 0.15), y = 356, col = even ? U.C.good : U.C.bad; c.save(); c.translate(W / 2, y); c.rotate(a); c.fillStyle = '#d9dcde'; c.fillRect(-300, -3, 600, 6); const ra = Math.sqrt(A) * 0.36, rb = Math.sqrt(B) * 0.36; K.circle(c, arm[0], -3 - ra, ra, css([0.52, 0.08, 235])); K.circle(c, arm[1] * 0.96, -3 - rb, rb, css([0.80, 0.15, 75])); c.restore(); K.poly(c, [[W / 2, y + 4], [W / 2 - 15, y + 30], [W / 2 + 15, y + 30]], col); K.line(c, W / 2, 0, W / 2, FLOOR, 'rgba(255,255,255,.28)', 1, [4, 6]);
        K.text(c, even ? (U.phone ? 'Large and near holds small and far.' : 'The whale is large and near the middle. The diver is small, bright and far out.') : tilt < 0 ? (U.phone ? 'It leans left: nothing answers the whale.' : 'The screen leans to the left: nothing on the right answers the whale.') : (U.phone ? 'It leans right: she is too far out.' : 'The screen leans to the right: the diver is too far out or too bright.'), W / 2, 410, { size: 13, w: 600, align: 'center', color: even ? U.C.good : U.C.bad });
      }
      U.captions = [{ caption: 'Visual weight is a judgment, not a measurement. This beam counts area, contrast and color, which is enough to show why distance helps.' }];
    },
  });
})();
