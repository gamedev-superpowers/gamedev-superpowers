// One innkeeper says one line with one mouth. Only the brows and the lids differ between the two portraits.
// needs: illus
(() => {
  const { U, define, range, select } = ArtKit, { lerp, css } = U;
  const { curve, oval, rect, form, fill, ink, inside, glow, grain, face } = Illus;

  // What the brows, lids and cheeks do. The mouth is not part of it: that is the point.
  const EYES = {
    glad: { browIn: 0.1, browOut: 0.12, lid: 0.74, cheek: 1, look: 0 },
    sad: { browIn: 1.5, browOut: -0.85, lid: 0.7, cheek: 0.1, look: 0 },
    scheme: { browIn: -1, browOut: 0.5, lid: 0.62, cheek: 0.35, look: -0.7 },
    fear: { browIn: 0.95, browOut: 0.75, lid: 1.3, cheek: 0, look: 0.1 },
  };
  const READS = { glad: 'a smile you can trust', sad: 'brave, and close to tears', scheme: 'do not drink what they pour', fear: 'somebody stands behind you' };
  const HAIR = [0.42, 0.13, 38], LIT = [0.6, 0.15, 48], DARK = [0.27, 0.08, 28];

  const back = (c) => { form(c, curve([[-0.02, -0.66], [0.15, -0.72], [0.28, -0.63], [0.27, -0.5], [0.1, -0.44], [-0.06, -0.5]]), HAIR, { shade: DARK, dx: -0.03, dy: -0.025 }); fill(c, curve([[-0.3, -0.45], [-0.43, -0.2], [-0.41, 0.1], [-0.35, 0.25], [-0.25, 0.1], [0.25, 0.1], [0.37, 0.26], [0.42, 0.08], [0.43, -0.22], [0.3, -0.46]]), DARK); };
  const front = (c) => {
    form(c, curve([[-0.37, 0.05, 1], [-0.43, -0.16], [-0.37, -0.42], [-0.16, -0.575], [0.12, -0.585], [0.35, -0.44], [0.42, -0.18], [0.37, 0.06, 1], [0.335, -0.1], [0.27, -0.25], [0.1, -0.33], [-0.1, -0.395], [-0.2, -0.27], [-0.3, -0.19], [-0.335, -0.06]]), HAIR, { shade: DARK, dx: -0.045, dy: -0.02 });
    for (const [a, b, d] of [[-0.35, -0.2, -0.28], [-0.27, -0.33, -0.2], [-0.13, -0.47, 0.03]]) ink(c, curve([[a, b], [(a + d) / 2 - 0.01, b - 0.095], [d, b - 0.14]], { close: false }), LIT, 0.014, 0.9);
    for (const [x, y] of [[0.16, -0.48], [0.25, -0.38]]) ink(c, curve([[x - 0.12, y - 0.03], [x, y + 0.02], [x + 0.06, y + 0.12]], { close: false }), HAIR, 0.01, 0.8);
  };
  function room(c, w, h) {
    c.fillStyle = U.grad(c, 0, 0, w, h, [[0, css([0.33, 0.055, 195])], [1, css([0.17, 0.045, 245])]]); c.fillRect(0, 0, w, h);
    c.save(); c.filter = `blur(${3 * c.getTransform().a}px)`;
    for (let i = 0; i < 3; i++) fill(c, rect(-20, 62 + i * 66, w + 40, 7), [0.2, 0.05, 50]);
    for (let i = 0; i < 15; i++) { const x = (i * 53) % w, y = 62 + (i % 3) * 66, t = 20 + U.hash(i, 2) * 20; fill(c, rect(x, y - t, 11 + U.hash(i, 5) * 8, t, 4), [[0.36, 0.07, 165], [0.42, 0.09, 55], [0.3, 0.06, 20]][i % 3]); }
    c.restore();
    glow(c, 34, 40, 130, [0.82, 0.14, 70], 0.75); fill(c, oval(34, 40, 9, 12), [0.96, 0.08, 90]);
  }
  function keeper(c, w, h, o) {
    room(c, w, h);
    const x = w / 2, y = h * 0.52, s = h * 0.66;
    form(c, curve([[x - s * 0.13, y + s * 0.3], [x + s * 0.13, y + s * 0.3], [x + s * 0.16, y + s * 0.7], [x - s * 0.16, y + s * 0.7]]), [0.66, 0.09, 40], { shade: [0.48, 0.09, 28], dx: -s * 0.12, dy: s * 0.06 });
    form(c, curve([[x - s * 0.15, y + s * 0.53], [x - s * 0.42, y + s * 0.62], [x - s * 0.64, y + s * 0.78], [x - s * 0.72, y + s * 1.1], [x + s * 0.72, y + s * 1.1], [x + s * 0.64, y + s * 0.78], [x + s * 0.42, y + s * 0.62], [x + s * 0.15, y + s * 0.53], [x, y + s * 0.72]]), [0.5, 0.085, 165], { shade: [0.33, 0.065, 180], dx: -s * 0.2, dy: -2, soft: 4 });
    form(c, curve([[x - s * 0.19, y + s * 0.5], [x, y + s * 0.68], [x + s * 0.19, y + s * 0.5], [x + s * 0.24, y + s * 0.6], [x + s * 0.03, y + s * 0.82], [x - s * 0.03, y + s * 0.82], [x - s * 0.24, y + s * 0.6]]), [0.9, 0.035, 85], { shade: [0.68, 0.045, 60], dx: -s * 0.07, dy: -2 });
    face(c, x, y, s, { ...o, hairCol: [0.33, 0.1, 35], iris: [0.6, 0.11, 155], jaw: 0.94, back, hair: front });
  }

  define('facial-expression', {
    hint: 'Both portraits have exactly the same mouth. Change the eyes on the right and read the line again, then cover the mouths with your hand.',
    h: 340, params: [select('eyes', 'Eyes on the right', [['glad', 'Glad'], ['sad', 'Worried'], ['scheme', 'Scheming'], ['fear', 'Afraid']], 'scheme'), range('much', 'How strong', 0.8), range('mouth', 'Smile, both', 0.75, -1, 1)],
    note: (P) => (P.much < 0.12 ? 'The eyes say nothing now, so the two faces are the same, and both look polite.' : P.mouth < -0.25 ? 'The same mouth turned down on both sides. The eyes still decide what kind of bad news it is.' : `Same mouth, same line. On the right the eyes make it: ${READS[P.eyes]}.`),
    draw(c, S, P, W, h) {
      const H = h - 74, w = W / 2 - 3, a = EYES[P.eyes], k = P.much, zero = { browIn: 0, browOut: 0, lid: 0.86, cheek: 0, look: 0 };
      c.fillStyle = css([0.14, 0.025, 240]); c.fillRect(0, 0, W, h);
      [zero, Object.fromEntries(Object.keys(zero).map((q) => [q, lerp(zero[q], a[q], k)]))].forEach((o, i) => { c.save(); c.translate(i * (w + 6), 0); c.beginPath(); c.rect(0, 0, w, H); c.clip(); keeper(c, w, H, { ...o, smile: P.mouth }); c.restore(); });
      grain(c, W, H, 0.06);
      form(c, rect(14, H - 14, W - 28, 78, 8), [0.95, 0.025, 88], { line: [0.55, 0.1, 62], lw: 3 });
      fill(c, rect(30, H - 25, 96, 24, 5), [0.55, 0.1, 62]); U.text(c, 'Innkeeper', 78, H - 8, { align: 'center', size: 14, w: 700, color: '#fff' });
      U.text(c, '"Of course there is a room for you. Upstairs, at the end."', 34, H + 24, { size: 16, w: 600, color: '#2b2622' });
      U.text(c, 'only the mouth moves', 34, H + 49, { size: 13, w: 600, color: '#7a6a5c' }); U.text(c, 'the eyes move too', W - 34, H + 49, { align: 'right', size: 13, w: 600, color: '#7a6a5c' });
    },
  });
})();
