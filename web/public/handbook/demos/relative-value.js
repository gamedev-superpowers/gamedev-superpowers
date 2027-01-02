// One crystal in a cave that runs from daylight to darkness. Its pixels never change, only what lies around it.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const W = D.W, H = 372, FLOOR = 262, MID = 176;
  const SPOTS = [92, 548];
  const TONE = (L) => css([L, 0.02 + 0.045 * U.smooth(0.05, 0.4, L) * (1 - U.smooth(0.6, 0.97, L)), lerp(262, 205, L)]);
  // lightness of the cave at x, from the mouth on the left to the dark end
  const around = (x, d, v) => lerp(v, lerp(0.93, 0.15, U.smooth(0.08, 0.95, x / W)), d);

  function cave(c, d, v) {
    const shift = (x, k) => TONE(clamp(around(x, d, v) + k * d, 0.05, 0.97));
    for (let x = 0; x < W; x += 2) { c.fillStyle = shift(x, 0); c.fillRect(x, 0, 3, H); }
    // daylight in the mouth of the cave, with a tree and a hill outside
    c.save(); c.globalAlpha = d; c.fillStyle = css([0.985, 0.012, 200]); U.spline(c, [[-30, 300], [-30, 40], [26, 62], [58, 130], [52, 214], [30, 268]], { fill: c.fillStyle });
    c.fillStyle = css([0.84, 0.045, 190]); c.beginPath(); c.moveTo(-5, 232); c.quadraticCurveTo(20, 206, 52, 226); c.lineTo(40, 262); c.lineTo(-5, 290); c.fill(); c.restore();
    // layers of rock, each a step darker than the one behind it; the last ones frame the picture
    const edge = (x, seed, f, rough) => U.fbm(x / f, 0, seed, 3) - 0.5 + rough * (Math.abs(((x / 37 + seed * 0.37) % 2) - 1) - 0.5);
    const rock = (top, low, k, seed, amp) => { for (let x = 0; x < W; x += 1) { const a = top + amp * edge(x, seed, 92, 0.22), b = low + amp * 0.8 * edge(x, seed + 4, 110, 0.16); c.fillStyle = shift(x, k); c.fillRect(x, 0, 2, a); c.fillRect(x, b, 2, H - b); c.fillStyle = shift(x, k + 0.045); c.fillRect(x, b, 2, 2.5); } };
    const spike = (x, y, w, len, k) => { U.poly(c, [[x - w, y], [x + w, y], [x + 1, y + len], [x - 1, y + len]], shift(x, k)); U.poly(c, [[x - w, y], [x - w * 0.35, y], [x - 0.5, y + len]], shift(x, k + 0.05)); };
    rock(74, 232, -0.05, 5, 74);
    for (let i = 0; i < 13; i++) { const x = 78 + i * 46 + U.hash(i, 2) * 22; spike(x, 52, 5 + U.hash(i, 3) * 5, 30 + U.hash(i, 5) * 48, -0.07); spike(x + 18, 262, 6 + U.hash(i, 8) * 6, -16 - U.hash(i, 9) * 30, -0.08); }
    rock(48, 254, -0.1, 11, 62);
    for (let i = 0; i < 9; i++) { const x = 34 + i * 74 + U.hash(i, 12) * 30; spike(x, 26, 10 + U.hash(i, 13) * 8, 46 + U.hash(i, 15) * 44, -0.14); }
    rock(25, 318, -0.15, 23, 50);
    for (const x of SPOTS) { const y = FLOOR; U.poly(c, [[x - 42, y], [x + 42, y], [x + 34, y + 20], [x + 46, H], [x - 46, H], [x - 34, y + 20]], shift(x, -0.16)); U.poly(c, [[x - 42, y], [x - 8, y], [x - 8, H], [x - 46, H], [x - 34, y + 20]], shift(x, -0.1)); c.fillStyle = shift(x, 0.035); c.beginPath(); c.ellipse(x, y, 42, 9, 0, 0, 7); c.fill(); c.fillStyle = shift(x, -0.1); c.beginPath(); c.ellipse(x + 4, y + 1, 21, 4.5, 0, 0, 7); c.fill(); }
  }

  // The same four flat colors every time. No glow is painted around it.
  function crystal(c, x, y, v) {
    const f = (k, C) => css([clamp(v + k, 0, 0.97), C, 88]);
    for (const [dx, tip, w, low] of [[-25, -12, 9, 44], [24, 2, 8, 46]]) { const a = Math.sign(dx) * 7; U.poly(c, [[x + dx + a, y + tip], [x + dx + a + w, y + tip + 15], [x + dx * 0.5 + w, y + low], [x + dx * 0.5 - w, y + low], [x + dx + a - w, y + tip + 15]], f(0.045, 0.1)); U.poly(c, [[x + dx + a, y + tip], [x + dx + a + w, y + tip + 15], [x + dx * 0.5 + w, y + low], [x + dx * 0.5 + 1, y + low], [x + dx + a + 1, y + tip + 17]], f(-0.06, 0.115)); }
    U.poly(c, [[x, y - 70], [x + 27, y - 26], [x + 19, y + 40], [x, y + 54], [x - 19, y + 40], [x - 27, y - 26]], f(0, 0.11));
    U.poly(c, [[x, y - 70], [x - 27, y - 26], [x - 19, y + 40], [x - 7, y + 46], [x - 9, y - 22]], f(0.045, 0.1));
    U.poly(c, [[x, y - 70], [x + 27, y - 26], [x + 19, y + 40], [x + 10, y + 47], [x + 12, y - 20]], f(-0.06, 0.115));
    U.poly(c, [[x, y - 70], [x - 9, y - 22], [x + 12, y - 20]], f(0.075, 0.085));
  }

  define('relative-value', {
    h: H, tip: 'Move the pointer to carry the crystal',
    hint: 'Follow the crystal in the middle. Its colors are the same four all the way, and no glow is painted. Carry it from the daylight into the dark, and then join the two at the ends with a strip to check.',
    params: [
      { k: 'bg', label: 'Daylight against darkness', min: 10, max: 100, step: 5, v: 100, unit: '%' },
      { k: 'v', label: 'Lightness of the crystal', min: 40, max: 85, step: 1, v: 74, unit: '%' },
      { k: 'br', label: 'Join them with a strip', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, x: W / 2, key: '', bed: null }),
    update(S, dt, P, I) { S.t += dt; const to = I.mouse.inside ? clamp(I.mouse.x, 164, 476) : W / 2 - Math.cos(S.t * 0.55) * 156; S.x += (to - S.x) * Math.min(1, dt * 7); },
    draw(c, S, P) {
      const v = P.v / 100, key = `${P.bg}|${P.v}`;
      if (S.key !== key) { S.key = key; S.bed ||= U.surface(W * 2, H * 2); const b = S.bed.getContext('2d'); b.setTransform(2, 0, 0, 2, 0, 0); cave(b, P.bg / 100, v); }
      c.drawImage(S.bed, 0, 0, W, H);
      if (P.br) { c.fillStyle = css([v, 0.11, 88]); c.fillRect(SPOTS[0], MID + 2, SPOTS[1] - SPOTS[0], 26); }
      for (const x of SPOTS) crystal(c, x, MID + 27, v);
      crystal(c, S.x, MID - 8 + Math.sin(S.t * 2.2) * 5, v);
      const here = Math.round(around(S.x, P.bg / 100, v) * 100);
      c.fillStyle = D.C.bg; c.fillRect(0, H - 34, W, 34);
      D.text(c, `Crystal: ${P.v}% everywhere`, 14, H - 12, D.C.ink, 13);
      D.text(c, `Cave behind it: ${here}%`, W - 14, H - 12, D.C.ink, 13, 'right');
      D.captions = [{ caption: P.br ? 'One strip, one color, from end to end. It still seems to get brighter on its way into the dark.' : P.bg < 20 ? 'With nearly the same gray all around, the crystal looks the same everywhere, and nowhere does it glow.' : here < 40 ? 'In the dark the crystal seems to give light. Nothing was added to it.' : here > 75 ? 'In the daylight the same crystal is a dull stone.' : 'Halfway. The crystal stays the same, and the cave around it gets darker.' }];
    },
  });
})();
