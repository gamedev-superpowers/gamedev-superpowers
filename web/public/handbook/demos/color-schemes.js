// needs: artkit
// One walking machine, painted twice with the same hues from the wheel. Only strength and lead differ.
(() => {
  const { U, Kit, define, range, select } = ArtKit, { css, mix, ok, poly, circle, lerp, clamp, grad } = U;
  const H = 384, PW = 318, FLOOR = 306;
  const NAMES = [['complementary', 'Complementary'], ['analogous', 'Analogous'], ['split', 'Split complementary'], ['triadic', 'Triadic'], ['tetradic', 'Tetradic'], ['mono', 'Monochromatic']];
  // parts: body, armor, accent, joints. t = 0: one hue leads. t = 1: every hue at full strength.
  function paintOf(scheme, h0, t) {
    const o = Kit.SCHEMES[scheme], hue = (i) => (h0 + o[i % o.length] + 360) % 360;
    const lead = [[0.6, 0.09, hue(0)], [0.84, 0.03, hue(0)], [0.72, 0.17, hue(1)], [0.34, 0.03, hue(0)], [0.5, 0.075, hue(o.length > 2 ? 2 : 0)], [0.55, 0.06, hue(o.length > 3 ? 3 : 0)]];
    const loud = [[0.62, 0.22, hue(0)], [0.66, 0.22, hue(1)], [0.68, 0.22, hue(1)], [0.5, 0.2, hue(2)], [0.66, 0.22, hue(2)], [0.66, 0.22, hue(3)]];
    return lead.map((q, i) => mix(q, loud[i], t));
  }
  function mech(c, x, y, s, P) {
    const [body, armor, accent, joint, second, third] = P, T = (q, d) => css([clamp(q[0] + d, 0.04, 0.97), q[1], q[2]]);
    c.save(); c.translate(x, y); c.scale(s, s);
    // A plate has a lit upper left part and a shaded right part. `cut` is where the shade begins.
    const plate = (pts, q, cut = 0.58) => { poly(c, pts, T(q, 0)); c.save(); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.clip(); const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), a = Math.min(...xs), b = Math.max(...xs), t = Math.min(...ys), u = Math.max(...ys); poly(c, [[lerp(a, b, cut), t - 2], [b + 2, t - 2], [b + 2, u + 2], [lerp(a, b, cut - 0.22), u + 2]], T(q, -0.1)); c.fillStyle = T(q, 0.1); c.fillRect(a, t, b - a, Math.min(5, (u - t) * 0.12)); c.restore(); };
    const limb = (x1, y1, x2, y2, w) => { U.line(c, x1, y1, x2, y2, T(joint, -0.03), w); U.line(c, x1 - w * 0.2, y1, x2 - w * 0.2, y2, T(joint, 0.07), w * 0.25); };
    c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.ellipse(0, 2, 118, 13, 0, 0, 7); c.fill();
    for (const k of [1, -1]) { // legs: hip, knee pointing back, foot
      limb(k * 30, -118, k * 62, -78, 17); limb(k * 62, -78, k * 50, -20, 14); circle(c, k * 62, -78, 12, T(joint, 0.08)); circle(c, k * 62, -78, 5, T(joint, -0.1));
      plate([[k * 62 - 15, -72], [k * 62 + 13, -74], [k * 52 + 15, -24], [k * 52 - 13, -24]], second); plate([[k * 50 - 28, 0], [k * 50 - 20, -20], [k * 50 + 18, -20], [k * 50 + 30, 0]], armor);
      plate([[k * 34 - 16, -122], [k * 34 + 16, -122], [k * 54 + 14, -86], [k * 54 - 14, -90]], body);
    }
    plate([[-36, -132], [36, -132], [26, -108], [-26, -108]], joint);
    // arms: a cannon on the left of the picture, a claw on the right
    limb(-74, -178, -112, -142, 15); limb(74, -178, 110, -146, 15);
    plate([[-132, -152], [-96, -152], [-98, -74], [-130, -74]], body); c.fillStyle = T(joint, -0.1); c.fillRect(-124, -74, 20, 16); c.fillStyle = T(accent, 0); c.fillRect(-131, -98, 34, 8);
    plate([[96, -152], [126, -152], [124, -108], [100, -108]], third); poly(c, [[102, -108], [96, -84], [106, -70], [108, -88], [112, -108]], T(joint, 0.05)); poly(c, [[112, -108], [120, -88], [116, -68], [130, -84], [124, -108]], T(joint, -0.02));
    // torso and shoulders
    plate([[-62, -206], [62, -206], [50, -140], [20, -126], [-20, -126], [-50, -140]], body); plate([[-30, -200], [30, -200], [20, -150], [-20, -150]], armor, 0.6);
    circle(c, 0, -174, 14, T(joint, -0.12)); circle(c, 0, -174, 10, T(accent, 0.08)); circle(c, -3, -177, 3.5, T(accent, 0.24));
    for (const k of [-1, 1]) { plate([[k * 82 - 32, -218], [k * 82 + 32, -218], [k * 82 + 36, -184], [k * 82 + 20, -166], [k * 82 - 24, -166], [k * 82 - 34, -190]], armor); c.fillStyle = T(accent, 0); c.fillRect(k * 82 - 26, -200, 52, 7); }
    // head with a visor, antenna and back pack
    U.line(c, 24, -238, 38, -276, T(joint, 0.05), 3); circle(c, 38, -277, 4, T(accent, 0.05));
    plate([[-30, -208], [-34, -232], [-18, -250], [20, -250], [34, -232], [30, -208]], second); poly(c, [[-28, -236], [28, -236], [24, -222], [-24, -222]], '#121216'); poly(c, [[-22, -233], [22, -233], [19, -226], [-19, -226]], T(accent, 0.1));
    c.restore();
  }

  define('color-schemes', {
    hint: 'The same machine twice, in the same hues from the same scheme. On the left every color is at full strength. On the right one leads and the others support it. Change the scheme: does the left one ever look planned?',
    h: H, params: [select('s', 'Scheme', NAMES), range('h', 'Leading hue', 235, 0, 360, 1, '°'), range('t', 'Strength of the partners (right)', 0, 0, 1)],
    note: (P) => P.t > 0.6 ? 'Full strength everywhere again. The hues still follow the scheme, and nobody leads.' : { complementary: 'Opposite hues: the most tension. It works while one of them stays small.', analogous: 'Neighbors: calm and easy to unify. Without an outsider, nothing stands out much.', split: 'The two hues beside the opposite: tension with more variety.', triadic: 'Three hues far apart. Lively, and the hardest to keep in order.', tetradic: 'Four hues. Two of them have to stay almost gray.', mono: 'One hue. Only value separates the parts, so the values have to be good.' }[P.s],
    draw(c, S, P, W) {
      c.fillStyle = '#1b1b1f'; c.fillRect(0, 0, W, H);
      [1, P.t].forEach((t, i) => {
        const x = i * 322, cols = paintOf(P.s, P.h, t); c.save(); c.beginPath(); c.rect(x, 0, PW, 346); c.clip(); c.translate(x, 0);
        c.fillStyle = grad(c, 0, 0, 0, FLOOR, [[0, '#2b2b31'], [1, '#56555d']]); c.fillRect(0, 0, PW, FLOOR); c.fillStyle = '#3b3b41'; for (const q of [18, 92, 218, 292]) c.fillRect(q, 0, 10, FLOOR); c.fillStyle = '#303036'; c.fillRect(0, 54, PW, 8); c.fillRect(0, 168, PW, 6);
        poly(c, [[100, 0], [218, 0], [300, FLOOR], [18, FLOOR]], 'rgba(255,255,255,.06)'); c.fillStyle = grad(c, 0, FLOOR, 0, 346, [[0, '#6b6a72'], [1, '#39383e']]); c.fillRect(0, FLOOR, PW, 46); for (let k = 0; k < 14; k++) poly(c, [[k * 26 - 14, 340], [k * 26 - 2, 340], [k * 26 + 6, 346], [k * 26 - 6, 346]], '#1f1f23');
        mech(c, PW / 2, FLOOR + 12, 1, cols); c.restore();
        U.text(c, i ? 'one hue leads' : 'all equally loud', x + (i ? PW - 14 : 14), 371, { size: 14.5, w: 600, align: i ? 'right' : 'left' });
      });
      const cx = W / 2, cy = 334, r = 36; circle(c, cx, cy, r + 13, '#1b1b1f'); for (let a = 0; a < 360; a += 4) { c.beginPath(); c.arc(cx, cy, r, ((-a - 2.6) * Math.PI) / 180, ((-a + 2.6) * Math.PI) / 180); c.lineWidth = 12; c.strokeStyle = ok(0.7, 0.14, a); c.stroke(); }
      Kit.SCHEMES[P.s].forEach((o, i) => { const a = (-(P.h + o) * Math.PI) / 180, px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; U.line(c, cx, cy, px, py, '#fff', 2); circle(c, px, py, i ? 5 : 8, '#fff', '#1b1b1f', 1.5); });
    },
  });
})();
