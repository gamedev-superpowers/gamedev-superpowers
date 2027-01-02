// Three cards on a felt table. One is lifted, and its shadow has to say how high.
// needs: lettering
(() => {
  const { U } = ArtKit, { css, lerp } = U, { put, box, still, slide, flag, SANS } = Faces, pair = Demo.U.pair, H = 420, store = {}, CW = 104, CH = 150;
  Faces.use('Cinzel');
  const GOLD = css([0.8, 0.11, 85]);
  const FACES = [
    { name: 'TIDE', bg: [[0.36, 0.09, 235], [0.62, 0.1, 205]], art(c) { for (let i = 0; i < 4; i++) { const y = 18 + i * 11; U.spline(c, [[-50, y], [-26, y - 9], [-4, y], [16, y - 10], [36, y], [60, y - 7], [60, 70], [-50, 70]], { fill: css([0.72 - i * 0.1, 0.1, 210 + i * 7]) }); } U.circle(c, 14, -22, 13, css([0.95, 0.04, 100])); } },
    { name: 'THORN', bg: [[0.34, 0.07, 150], [0.58, 0.11, 130]], art(c) { U.spline(c, [[-6, 60], [-16, 30], [8, 10], [-8, -14], [6, -36]], { close: false, stroke: css([0.24, 0.05, 155]), lw: 7 }); for (const [x, y, d] of [[-13, 30, -1], [5, 16, 1], [-4, -6, -1], [2, -24, 1]]) U.poly(c, [[x, y - 6], [x + d * 19, y - 11], [x, y + 5]], css([0.24, 0.05, 155])); U.spline(c, [[6, -50], [18, -38], [6, -26], [-7, -38]], { fill: css([0.64, 0.21, 15]) }); } },
    { name: 'EMBER', bg: [[0.3, 0.1, 20], [0.68, 0.17, 50]], art(c) { U.spline(c, [[0, -44], [14, -18], [27, 4], [18, 32], [0, 42], [-18, 32], [-26, 6], [-9, -14]], { fill: css([0.66, 0.21, 35]) }); U.spline(c, [[2, -20], [14, 6], [10, 30], [0, 37], [-11, 28], [-12, 8]], { fill: css([0.82, 0.17, 72]) }); U.spline(c, [[1, 8], [7, 22], [0, 34], [-7, 22]], { fill: css([0.97, 0.08, 98]) }); } },
  ];
  const felt = (c) => { c.fillStyle = U.radial(c, 160, 130, 290, [[0, css([0.56, 0.1, 168])], [1, css([0.36, 0.075, 178])]]); c.fillRect(0, 0, 320, H); const r = U.rng(2); for (let i = 0; i < 2600; i++) { c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,20,15,.05)'; c.fillRect(r() * 320, r() * H, 1.6, 1.1); } c.strokeStyle = css([0.72, 0.09, 150], 0.5); c.lineWidth = 2; c.beginPath(); c.roundRect(20, 20, 280, 250, 20); c.stroke(); };
  function card(c, k) {
    const f = FACES[k], x = -CW / 2, y = -CH / 2; box(c, x, y, CW, CH, 9, css([0.94, 0.035, 88])); c.save(); c.beginPath(); c.roundRect(x + 6, y + 6, CW - 12, CH - 34, 5); c.clip(); c.fillStyle = U.grad(c, 0, y, 0, y + CH, [[0, css(f.bg[0])], [1, css(f.bg[1])]]); c.fillRect(x, y, CW, CH); c.translate(0, -8); f.art(c); c.restore(); box(c, x + 6, y + 6, CW - 12, CH - 34, 5, null, GOLD, 1.5); put(c, f.name, 0, y + CH - 11, '700 13px Cinzel', css([0.32, 0.06, 40]), 'center', 1);
  }
  // The same table from the side: the height of the card, and how far the light leaks under it.
  function side(c, z, tint) {
    const y = 346, lift = 4 + z * 30, soft = tint ? 4 + z * 34 : 8, half = 52; box(c, 20, 284, 280, 72, 12, css([0.25, 0.05, 178], 0.75)); put(c, 'from the side', 32, 303, `600 12px ${SANS}`, css([0.86, 0.04, 165]));
    c.fillStyle = css([0.52, 0.09, 168]); c.fillRect(32, y, 256, 4); const dark = tint ? css(tint, 0.95 - z * 0.35) : 'rgba(0,0,0,.9)', none = tint ? css(tint, 0) : 'rgba(0,0,0,0)', a = 176 - half - soft, b = 176 + half + soft, e = (soft * 2) / (b - a);
    c.fillStyle = U.grad(c, a, 0, b, 0, [[0, none], [e, dark], [1 - e, dark], [1, none]]); c.fillRect(a, y, b - a, 4); box(c, 176 - half, y - lift - 4, half * 2, 5, 2, css([0.94, 0.035, 88]));
    for (const d of [-1, 1]) U.line(c, 176 + d * half, y - lift, 176 + d * (half + soft), y, css([0.95, 0.09, 95], 0.5), 1.2, [3, 4]);
  }
  Demo.define('depth-and-shadows', {
    h: H, hint: 'Lift the middle card. On the right its shadow gets wider, softer and fainter, and slides further down, so you can see how high it is. On the left every card has the same black shadow, and the lifted one is only bigger.',
    params: [slide('z', 'Lift the card', 0.75, 0, 1, 0.01), flag('t', 'Tint the shadow', true)],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const tint = P.t ? [0.2, 0.06, 178] : [0, 0, 0];
      pair(ctx, H, [
        { label: 'default shadow', good: false, verdict: 'black, 55%, the same for all', caption: 'One shadow for every height. It reads as a dirty edge and not as air under the card.' },
        { label: 'shadow from the height', good: true, verdict: `two layers, blur ${Math.round(lerp(3, 9, P.z))} and ${Math.round(lerp(8, 44, P.z))} px`, caption: P.z < 0.12 ? 'Resting: thin, dark and close to the card.' : P.z > 0.75 ? 'High up: wide, soft and faint.' : 'A tight layer where card and table are close, and a wide one that says how high.' },
      ], (c, w, top, base, i) => {
        c.save(); c.translate(0, top); still(store, 'felt', 320, H, c, felt);
        const lay = (k, x, y, a, z) => {
          // The shadow is drawn first and in the direction of the one light, whatever the turn of the card.
          const grow = 1 + z * 0.13, cast = (alpha, blur, dy, dx = 0) => { const far = 4000, s = c.getTransform().a; c.save(); c.shadowColor = i ? css(tint, alpha) : `rgba(0,0,0,${alpha})`; c.shadowBlur = blur * s; c.shadowOffsetX = (far + dx) * s; c.shadowOffsetY = dy * s; c.translate(x - far, y); c.rotate(a); c.scale(grow, grow); box(c, -CW / 2, -CH / 2, CW, CH, 9, '#000'); c.restore(); };
          if (i) { cast(lerp(0.5, 0.3, z), lerp(3, 9, z), lerp(1.5, 11, z)); cast(lerp(0.3, 0.42, z), lerp(8, 44, z), lerp(3, 30, z)); } else cast(0.55, 8, 5, 5);
          c.save(); c.translate(x, y - z * 12); c.rotate(a); c.scale(grow, grow); card(c, k); c.restore();
        };
        lay(0, 96, 142, -0.14, 0); lay(1, 226, 148, 0.12, 0); lay(2, 162, 146, -0.02, P.z);
        side(c, P.z, i ? tint : null); c.restore();
      });
    },
  });
})();
