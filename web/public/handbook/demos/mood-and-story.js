// The mess room of a ship. Nobody is in it. Each step adds one trace of what happened, or changes only the light.
// needs: illus
(() => {
  const { U, define, range, select } = ArtKit, { css, mix } = U;
  const { curve, oval, rect, tube, form, fill, ink, inside, glow, grain, vignette, sky } = Illus;
  // Every mood has its own wall, its own light and its own darkness. The objects stay where they are.
  const MOOD = {
    calm: { wall: [0.72, 0.035, 200], low: [0.56, 0.045, 215], floor: [0.5, 0.04, 235], lamp: [0.95, 0.07, 90], a: 0.75, tint: [0.8, 0.06, 80], k: 0, out: [0.3, 0.07, 255] },
    lonely: { wall: [0.43, 0.05, 245], low: [0.31, 0.05, 255], floor: [0.26, 0.045, 262], lamp: [0.78, 0.06, 225], a: 0.35, tint: [0.28, 0.08, 255], k: 0.42, out: [0.2, 0.06, 262] },
    threat: { wall: [0.33, 0.07, 20], low: [0.2, 0.06, 15], floor: [0.17, 0.05, 10], lamp: [0.66, 0.23, 27], a: 0.95, tint: [0.2, 0.1, 18], k: 0.5, out: [0.1, 0.05, 300] },
  };
  function mess(c, w, h, n, m) {
    const t = (col) => mix(col, m.tint, m.k), F = (p, col, a) => fill(c, p, t(col), a), O = (p, a, b, o) => form(c, p, t(a), { shade: t(b), ...o }), G = h * 0.66;
    sky(c, w, G, [[0, m.low], [0.5, m.wall], [1, m.low]]); c.fillStyle = U.grad(c, 0, G, 0, h, [[0, css(m.floor)], [1, css(mix(m.floor, [0.05, 0.02, 260], 0.55))]]); c.fillRect(0, G, w, h - G);
    for (let i = 0; i < 7; i++) { U.line(c, i * 104 + 18, 0, i * 104 + 18, G, css(m.low), 2); for (const y of [16, G - 16]) F(oval(i * 104 + 28, y, 2), m.low); } fill(c, rect(0, G - 8, w, 8), m.low); for (let i = -4; i < 12; i++) U.line(c, 320 + (i - 4) * 62, G, 320 + (i - 4) * 150, h, css(mix(m.floor, [0.05, 0.02, 260], 0.35)), 1.5);
    // the window: black space and a planet
    form(c, rect(206, 34, 228, 92, 46), mix(m.low, [0.9, 0.02, 220], 0.25), { shade: m.low, dx: -3, dy: -4 }); const win = rect(216, 43, 208, 74, 37); fill(c, win, m.out); inside(c, win, () => { const R = U.rng(6); for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.7})`; const s = 0.6 + R(); c.fillRect(216 + R() * 208, 43 + R() * 74, s, s); } form(c, oval(384, 126, 54), t([0.7, 0.12, 60]), { shade: t([0.35, 0.1, 30]), dx: -13, dy: -9, soft: 5 }); });
    // the door at the right: shut, or open on a dark corridor
    const open = n >= 3; form(c, rect(520, 44, 96, G - 44, [14, 14, 0, 0]), mix(m.low, [0.9, 0.02, 220], 0.16), { shade: m.low, dx: -4, dy: -3 }); fill(c, rect(530, 54, 76, G - 54, [9, 9, 0, 0]), open ? [0.06, 0.02, 265] : mix(m.wall, [0.9, 0.02, 220], 0.15)); if (open) { c.save(); c.globalAlpha = 0.9; form(c, rect(590, 54, 16, G - 54), m.wall, { shade: m.low, dx: -6 }); c.restore(); } else { U.line(c, 568, 54, 568, G, css(m.low), 2.5); F(rect(576, 130, 9, 22, 3), [0.72, 0.13, 150]); }
    // a lamp over the table, the only thing that lights the room
    U.line(c, 300, 0, 300, 24, css(m.low), 3); form(c, curve([[262, 42, 1], [280, 22], [320, 22], [338, 42, 1]]), mix(m.low, [0.9, 0.02, 220], 0.3), { shade: m.low, dx: -8 }); c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = U.grad(c, 0, 40, 0, h, [[0, css(m.lamp, 0.42 * m.a)], [1, css(m.lamp, 0.02)]]); c.beginPath(); c.moveTo(266, 42); c.lineTo(334, 42); c.lineTo(520, h); c.lineTo(80, h); c.fill(); c.restore();
    const steel = [0.78, 0.02, 220], steelS = [0.52, 0.035, 245], seat = [0.66, 0.14, 50], seatS = [0.46, 0.12, 35];
    c.fillStyle = 'rgba(5,6,18,.42)'; c.beginPath(); c.ellipse(306, h - 34, 178, 17, 0, 0, 7); c.fill();
    const chair = (d, lie) => { O(tube([[0, 0, 4], [0, 36, 4]]), steelS, [0.35, 0.03, 250], { dx: -2 }); O(rect(-20, 33, 40, 7, 3), steel, steelS, { dx: -3, dy: -2 }); O(rect(-26, -8, 52, 11, 5), seat, seatS, { dx: -6, dy: -4 }); O(rect(d * 21 - 5, -60, 11, 56, 5), seat, seatS, { dx: lie ? 3 : -4, dy: -5 }); };
    c.save(); c.translate(152, h - 76); chair(-1); c.restore();
    if (n >= 1) { c.fillStyle = 'rgba(5,6,18,.45)'; c.beginPath(); c.ellipse(468, h - 20, 58, 8, 0, 0, 7); c.fill(); c.save(); c.translate(452, h - 47); c.rotate(1.53); chair(1, true); c.restore(); } else { c.save(); c.translate(456, h - 76); chair(1); c.restore(); }
    O(tube([[306, h - 116, 11], [306, h - 44, 11]]), steelS, [0.33, 0.035, 250], { dx: -6 }); O(rect(262, h - 46, 88, 10, 5), steel, steelS, { dx: -9, dy: -3 }); O(rect(176, h - 130, 260, 16, 8), [0.9, 0.015, 210], [0.6, 0.035, 240], { dx: -12, dy: -7 });
    const T = h - 130, plate = (x) => { F(oval(x, T - 1, 27, 5), [0.95, 0.01, 90]); F(oval(x, T - 2.5, 18, 3), [0.8, 0.02, 220]); }, mug = (col, s) => { ink(c, curve([[9, -14], [18, -12], [16, -4], [9, -4]], { close: false }), t(col), 3.5); O(rect(-10, -20, 20, 20, 3), col, s, { dx: -6 }); };
    plate(240); F(curve([[228, T - 3], [233, T - 13], [246, T - 13], [253, T - 3]]), [0.68, 0.12, 62]); c.save(); c.translate(198, T); mug([0.6, 0.11, 195], [0.42, 0.09, 210]); c.restore(); plate(372); F(curve([[358, T - 3], [363, T - 14], [379, T - 12], [386, T - 3]]), [0.68, 0.12, 62]);
    if (n >= 2) { F(curve([[402, T + 1], [414, T - 2], [436, T], [435, T + 7], [430, T + 26], [427, T + 7]]), [0.4, 0.09, 45]); c.save(); c.translate(404, T - 9); c.rotate(-1.62); mug([0.63, 0.18, 30], [0.46, 0.16, 24]); c.restore(); F(oval(432, h - 24, 17, 3.5), [0.34, 0.08, 45]); } else { c.save(); c.translate(412, T); mug([0.63, 0.18, 30], [0.46, 0.16, 24]); c.restore(); }
    if (n < 2 || n >= 2) for (const x of [198]) for (let i = 0; i < 2; i++) ink(c, curve([[x - 3 + i * 6, T - 25], [x - 7 + i * 7, T - 36], [x + i * 6, T - 46], [x - 5 + i * 8, T - 58]], { close: false }), [0.97, 0.01, 210], 1.8, 0.5);
    // the detail that does not fit: a small thing of a child, in the one color nothing else has
    if (n >= 4) { const bx = 548, by = G + 22; c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(bx, by + 1, 19, 4, 0, 0, 7); c.fill(); const fur = [0.84, 0.15, 88], furS = [0.64, 0.14, 65]; for (const [x, y, r] of [[-9, -40, 5], [9, -40, 5]]) form(c, oval(bx + x, by + y, r), fur, { shade: furS, dx: -2 }); form(c, oval(bx, by - 11, 13, 13), fur, { shade: furS, dx: -5, dy: -3 }); form(c, oval(bx, by - 31, 12, 11), fur, { shade: furS, dx: -5, dy: -3 }); for (const d of [-1, 1]) { form(c, oval(bx + d * 11, by - 3, 6, 4.5), fur, { shade: furS, dx: -2 }); form(c, oval(bx + d * 13, by - 16, 4, 7, d * -0.5), fur, { shade: furS, dx: -2 }); fill(c, oval(bx + d * 4.5, by - 33, 1.5), [0.15, 0.02, 50]); } fill(c, oval(bx, by - 28, 2.2, 1.6), [0.2, 0.04, 40]); }
    glow(c, 300, 44, 190, m.lamp, 0.5 * m.a); if (m === MOOD.threat) { const s = rect(478, 52, 20, 11, 4); fill(c, s, [0.72, 0.24, 27]); glow(c, 488, 57, 130, [0.66, 0.25, 27], 0.9); }
    grain(c, w, h, 0.07); vignette(c, w, h, m === MOOD.calm ? 0.25 : 0.62);
  }
  const TOLD = ['Two plates, two mugs, two chairs. These are objects, and nothing has happened.', 'A chair lies on the floor. Somebody got up in a hurry.', 'The mug is on its side and the coffee still drips. It was only a moment ago.', 'The door stands open on a dark corridor. Now you know where they went.', 'A toy in the doorway. There was a child here, and the story is no longer about coffee.'];
  define('mood-and-story', {
    hint: 'Add one trace at a time and say aloud what happened here. Then keep the traces and change only the light.',
    h: 372, params: [{ ...range('n', 'Traces', 4, 0, 4, 1) }, select('mood', 'Light', [['lonely', 'Cold and low'], ['calm', 'Warm and even'], ['threat', 'Red alarm']])],
    note: (P) => `${TOLD[P.n]} ${P.n === 0 ? 'The light gives a feeling, but no event.' : { calm: 'The even light works against it: it looks like an accident.', lonely: 'The cold light makes it feel over.', threat: 'The red light makes it feel as if it is still going on.' }[P.mood]}`,
    draw(c, S, P, W, h) { mess(c, W, h, P.n, MOOD[P.mood]); },
  });
})();
