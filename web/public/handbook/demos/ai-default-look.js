// A card for a wandering crow with a sword. Left: every question got the answer that most pictures give.
// Right: the same crow, where each question was decided. None of the two was made by a model.
// needs: illus
(() => {
  const { U, define, toggle } = ArtKit, { css, mix, lerp } = U;
  const { curve, oval, rect, tube, form, fill, ink, inside, glow, grain, vignette } = Illus;
  function crow(c, x, y, s, o) {
    c.save(); c.translate(x, y); c.scale(s, s); const teal = !o.color, cloak = teal ? [0.42, 0.09, 215] : [0.27, 0.035, 285], cloakS = teal ? [0.25, 0.08, 230] : [0.15, 0.03, 290], straw = teal ? [0.74, 0.15, 60] : [0.72, 0.09, 88], strawS = teal ? [0.55, 0.15, 45] : [0.42, 0.07, 70], skin = [0.22, 0.03, 265], skinS = [0.12, 0.02, 270], rim = teal ? [0.85, 0.16, 62] : [0.88, 0.05, 100];
    // By default light comes from all sides, so there is no shadow side. One light makes one.
    const F = (p, a, b, k = 1) => form(c, p, a, o.light ? { shade: b, dx: -13 * k, dy: -5 * k } : { shade: mix(a, b, 0.45), dx: 0, dy: -5 * k, rim, rimW: 2 });
    form(c, tube([[30, -6, 3.4], [88, -104, 2.2]]), o.light ? [0.5, 0.02, 240] : [0.9, 0.03, 220]); F(curve([[22, 2, 1], [28, -7, 1], [40, 1, 1], [34, 9, 1]], { t: 0 }), straw, strawS, 0.3); 
    F(curve([[-20, -52], [20, -52], [44, -14], [57, 50], [72, 108, 1], [36, 98], [18, 112, 1], [-6, 99], [-32, 113, 1], [-48, 98], [-76, 108, 1], [-56, 48], [-42, -14]]), cloak, cloakS, 1.5);
    const body = curve([[-20, -52], [20, -52], [44, -14], [57, 50], [72, 108, 1], [36, 98], [18, 112, 1], [-6, 99], [-32, 113, 1], [-48, 98], [-76, 108, 1], [-56, 48], [-42, -14]]);
    inside(c, body, () => { if (!o.detail) { for (let j = 0; j < 12; j++) for (let i = -6; i < 7; i++) { const a = i * 13 + (j % 2) * 6.5, b = -44 + j * 13.5; c.strokeStyle = css(rim, 0.75); c.lineWidth = 1.3; c.beginPath(); c.arc(a, b, 5.5, 0, 7); c.stroke(); c.beginPath(); c.arc(a, b, 2.2, 0, 7); c.stroke(); U.line(c, a - 6, b + 7, a + 6, b + 7, css(teal ? [0.75, 0.1, 190] : [0.6, 0.06, 60], 0.7), 1); } } else { for (const [a, b, d] of [[-24, -20, -34], [4, -26, 6], [26, -14, 40]]) ink(c, curve([[a, b], [(a + d) / 2, 40], [d, 106]], { close: false }), cloakS, 2.2, 0.9); } });
    F(curve([[-25, -50], [0, -38], [25, -50], [30, -36], [0, -20], [-30, -36]]), teal ? [0.7, 0.16, 50] : [0.52, 0.19, 27], teal ? [0.5, 0.15, 38] : [0.34, 0.15, 20], 0.7);
    F(curve([[-20, -62], [-16, -86], [4, -94], [22, -84], [25, -66], [14, -48], [-10, -46]]), skin, skinS, 0.7); F(curve([[15, -77, 1], [34, -74], [62, -57, 1], [34, -58], [15, -60, 1]]), o.detail ? [0.63, 0.05, 80] : [0.38, 0.04, 250], o.detail ? [0.36, 0.05, 60] : [0.24, 0.03, 260], 0.5); U.line(c, 17, -67, 58, -58, css(skinS), 1.3); fill(c, oval(8, -74, 4.4), [0.9, 0.15, 85]); fill(c, oval(9, -74, 2), [0.1, 0.01, 50]);
    F(curve([[-52, -74, 1], [-16, -94], [2, -116], [20, -94], [54, -76, 1], [0, -82]]), straw, strawS, 1); const hat = curve([[-52, -74, 1], [-16, -94], [2, -116], [20, -94], [54, -76, 1], [0, -82]]); inside(c, hat, () => { for (let i = 0; i < 9; i++) U.line(c, 2, -117, -54 + i * 13.5, -70, css(strawS, 0.6), 1.1); });
    if (!o.detail) for (const [a, b] of [[-40, -66], [42, -66], [-58, 92], [58, 92], [-36, 18], [38, 18]]) { fill(c, oval(a, b, 4), rim); U.line(c, a, b, a, b + 15, css(rim), 1.5); } else { U.line(c, 42, -72, 42, -56, css([0.52, 0.19, 27]), 2); fill(c, oval(42, -54, 3), [0.52, 0.19, 27]); }
    c.restore();
  }
  function card(c, w, h, o) {
    const teal = !o.color, sky = teal ? [[0.27, 0.08, 225], [0.56, 0.1, 200]] : [[0.88, 0.035, 98], [0.8, 0.05, 92]], x = o.place ? w * 0.7 : w / 2, y = o.place ? h * 0.63 : h * 0.55, s = (o.place ? 0.76 : 1.08) * (h / 290);
    c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css(sky[0])], [1, css(sky[1])]]); c.fillRect(0, 0, w, h);
    if (!o.light) { glow(c, x, y - 48 * s, h * 0.62, teal ? [0.85, 0.16, 62] : [0.99, 0.05, 90], teal ? 1 : 0.8); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; U.poly(c, [[x, y - 48 * s], [x + Math.cos(a) * 330, y - 48 * s + Math.sin(a) * 330], [x + Math.cos(a + 0.1) * 330, y - 48 * s + Math.sin(a + 0.1) * 330]], css(teal ? [0.9, 0.13, 70] : [0.98, 0.04, 95], 0.13)); } }
    const far = teal ? [0.38, 0.09, 215] : [0.72, 0.045, 100], near = teal ? [0.2, 0.06, 230] : [0.33, 0.04, 285];
    if (o.place) { fill(c, oval(w * 0.24, h * 0.3, h * 0.115), teal ? [0.8, 0.15, 60] : [0.6, 0.19, 30]); fill(c, curve([[-9, h * 0.68], [w * 0.3, h * 0.62], [w * 0.6, h * 0.7], [w + 9, h * 0.64], [w + 9, h + 9], [-9, h + 9]]), far); } else for (const d of [-1, 1]) for (let i = 0; i < 3; i++) { const a = x + d * (w * 0.2 + i * 28); fill(c, curve([[a - 30, h, 1], [a - 9, h * (0.52 - i * 0.1), 1], [a, h * (0.45 - i * 0.1), 1], [a + 11, h * (0.53 - i * 0.1), 1], [a + 30, h, 1]], { t: 0.3 }), mix(far, near, i * 0.35)); }
    if (!o.detail) { const R = U.rng(7); for (let i = 0; i < 90; i++) { const a = R() * w, b = R() * h, z = 0.7 + R() * 2.4; glow(c, a, b, z * 4, teal ? [0.9, 0.15, 65] : [0.7, 0.13, 40], 0.5); fill(c, oval(a, b, z), teal ? [0.94, 0.11, 75] : [0.6, 0.15, 35]); } for (let i = 0; i < 5; i++) ink(c, curve([[w * R(), h * R()], [w * R(), h * R()], [w * R(), h * R()]], { close: false }), teal ? [0.8, 0.1, 190] : [0.65, 0.06, 95], 1.3, 0.6); } else for (const [a, b, z] of [[0.1, 0.5, 0.17], [0.19, 0.58, 0.1]]) { ink(c, curve([[w * a, h * (b + z + 0.2)], [w * (a + 0.02), h * (b + z * 0.4)], [w * (a - 0.02), h * (b - z * 0.3)]], { close: false }), near, 2.2, 0.75); for (const d of [-1, 1]) ink(c, curve([[w * a, h * (b + 0.05)], [w * (a + d * 0.05), h * (b - 0.03)]], { close: false }), near, 1.5, 0.75); }
    const gy = y + 108 * s; fill(c, curve([[-9, gy - 8], [w * 0.35, gy + 4], [w * 0.7, gy - 7], [w + 9, gy + 1], [w + 9, h + 9], [-9, h + 9]]), near); if (o.light) U.poly(c, [[x - 50 * s, gy - 3], [x + 52 * s, gy - 3], [x + 200 * s, h + 20], [x + 90 * s, h + 20]], css([0.1, 0.03, 280], 0.5));
    crow(c, x, y, s, o); grain(c, w, h, o.detail ? 0.1 : 0.04); if (!o.light) vignette(c, w, h, 0.55);
  }
  define('ai-default-look', {
    hint: 'Switch the decisions on the right off, one at a time. Each time the card moves a step closer to the one on the left.',
    h: 372, fidelity: 'model', modelNote: 'Both cards are drawn by hand in code. The left one collects habits that many generated pictures share, and plenty of pictures by people share them too.',
    params: [toggle('place', 'Decide the place', true), toggle('light', 'Decide the light', true), toggle('detail', 'Decide where detail goes', true), toggle('color', 'Decide the colors', true)],
    note: (P) => { const n = [P.place, P.light, P.detail, P.color].filter(Boolean).length; return n === 4 ? 'Empty space on purpose, one light, detail at the head, two colors. You may like the left one better, but you can say why the right one looks as it does.' : n === 0 ? 'No decision left. Polished, and it could be the card of any game.' : `Nobody decided ${[['place', 'the place'], ['light', 'the light'], ['detail', 'where the detail goes'], ['color', 'the colors']].filter(([k]) => !P[k]).map(([, t]) => t).join(', ')}. The usual answer filled the gap.`; },
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.17, 0.015, 270]); c.fillRect(0, 0, W, h); const w = 302, H = h - 54; void rect; void lerp;
      [{}, P].forEach((o, i) => { c.save(); c.translate(12 + i * 314, 12); c.beginPath(); c.roundRect(0, 0, w, H, 8); c.clip(); card(c, w, H, o); c.restore(); });
      U.text(c, 'nothing decided', 18, h - 16, { size: 14, w: 700 }); U.text(c, `${[P.place, P.light, P.detail, P.color].filter(Boolean).length} decisions`, 332, h - 16, { size: 14, w: 700 });
    },
  });
})();
