// An item card for a looter: four text levels, with the ratio between them in the visitor's hand.
// needs: lettering
(() => {
  const { U } = ArtKit, { css, lerp } = U, { put, wrap, box, still, slide, flag, SANS } = Faces, pair = Demo.U.pair, H = 436, BASE = 13, store = {};
  const INK = css([0.96, 0.015, 90]), SOFT = css([0.74, 0.04, 300]), GOLD = css([0.86, 0.14, 85]);
  function forge(c) { // a storm blade over the anvil
    const w = 320, h = 150; c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.2, 0.07, 300])], [1, css([0.34, 0.12, 310])]]); c.fillRect(0, 0, w, h);
    c.fillStyle = U.radial(c, 160, 76, 150, [[0, css([0.82, 0.14, 210], 0.75)], [0.4, css([0.55, 0.16, 285], 0.4)], [1, css([0.3, 0.1, 300], 0)]]); c.fillRect(0, 0, w, h);
    c.save(); c.translate(160, 78); c.rotate(-0.42);
    const edge = [[-122, 0], [-98, -13], [52, -15], [52, 15], [-98, 13]]; U.poly(c, edge, css([0.9, 0.04, 220])); U.poly(c, [[-122, 0], [52, 0], [52, 15], [-98, 13]], css([0.62, 0.09, 245])); U.poly(c, [[-92, -2.5], [46, -3.5], [46, 3.5], [-92, 2.5]], css([0.35, 0.09, 275]));
    for (let i = 0; i < 6; i++) { const x = -74 + i * 20; U.poly(c, [[x, -2], [x + 7, -2], [x + 4, 2], [x - 3, 2]], css([0.93, 0.11, 195])); }
    U.spline(c, [[52, -30], [64, -24], [68, 0], [64, 24], [52, 30], [56, 0]], { fill: GOLD, tension: 0.6 }); U.poly(c, [[66, -6], [106, -6], [106, 6], [66, 6]], css([0.33, 0.08, 20])); for (let i = 0; i < 4; i++) U.line(c, 71 + i * 9, -6, 76 + i * 9, 6, css([0.52, 0.1, 30]), 2.4); U.circle(c, 113, 0, 9, GOLD); U.circle(c, 113, 0, 4.5, css([0.75, 0.15, 205]));
    c.restore();
    const r = U.rng(8); for (let k = 0; k < 4; k++) { let x = 96 + k * 42, y = 2 + r() * 10; const p = [[x, y]]; for (let i = 0; i < 6; i++) { x += (r() - 0.5) * 26; y += 9 + r() * 9; p.push([x, y]); } U.poly(c, p, null, css([0.95, 0.07, 200], 0.75), 1.5, true); }
    c.fillStyle = U.grad(c, 0, 100, 0, h, [[0, css([0.22, 0.06, 300], 0)], [1, css([0.22, 0.06, 300])]]); c.fillRect(0, 100, w, 50);
  }
  Demo.define('type-hierarchy', {
    asDrawn: true,
    h: H, hint: 'The same card twice. On the left the four text sizes are almost equal, so a player has to read all of it. On the right every size is the one below it times the ratio. Squint with the switch: what you can still read is what a player gets in half a second.',
    params: [slide('r', 'Ratio on the right', 1.5, 1, 1.75, 0.01), flag('blur', 'Squint')],
    init: () => ({}), update() {},
    draw(ctx, S, P) {
      const ratios = [1.07, P.r], sizes = ratios.map((r) => [0, 1, 2, 3].map((k) => BASE * r ** k)), list = (s) => `${s.map((q) => Math.round(q)).join(', ')} px`, good = P.r >= 1.2;
      pair(ctx, H, [
        { label: 'ratio 1.07', good: false, verdict: list(sizes[0]), caption: 'Four sizes, and none of them wins. You have to read everything to find the name.' },
        { label: `ratio ${P.r.toFixed(2)}`, good, verdict: list(sizes[1]), caption: P.r < 1.2 ? 'The steps are too small to look like a decision.' : P.r < 1.38 ? 'Calm and clear. It fits a menu that people study for a while.' : P.r < 1.62 ? 'Damage first, then the name, then the rest. It reads in one look.' : 'The number shouts. Fine for loot on the ground, tiring in a list of forty.' },
      ], (c, w, top, base, i) => {
        const s = sizes[i], font = (k, wt) => `${wt} ${s[k]}px ${SANS}`; c.fillStyle = css([0.22, 0.06, 300]); c.fillRect(0, top, w, base - top);
        c.save(); c.translate(0, top); still(store, 'forge', 320, 150, c, forge); c.restore();
        const x = 24; let y = top + 150 + s[2] * 0.72 + 8;
        put(c, 'Stormcaller', x, y, font(2, 700), INK, 'left', s[2] > 24 ? -s[2] * 0.02 : 0); y += s[1] * 0.9 + 9; put(c, 'Legendary longsword', x, y, font(1, 500), GOLD);
        y += s[3] * 0.72 + 20; const n = put(c, '148', x, y, font(3, 750), INK, 'left', s[3] > 30 ? -s[3] * 0.02 : 0); put(c, 'damage', x + n + 8, y, font(0, 500), SOFT);
        y += 26; for (const line of wrap(c, 'Every fifth hit calls lightning on the nearest enemy.', w - 48, `450 ${BASE}px ${SANS}`)) { put(c, line, x, y, `450 ${BASE}px ${SANS}`, INK); y += BASE * 1.4; }
        y += 7; put(c, 'Needs level 32', x, y, `450 ${BASE}px ${SANS}`, SOFT); put(c, '2,400 gold', w - 24, y, `450 ${BASE}px ${SANS}`, SOFT, 'right');
        if (P.blur) U.blur(c, 0, top, w, base - top, 2.6);
      });
    },
  });
})();
