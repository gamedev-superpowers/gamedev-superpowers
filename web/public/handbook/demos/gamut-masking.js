// needs: artkit
// A harbor built from three bought packs. The mask pulls every color of the picture into one part of the wheel.
(() => {
  const { U, define, range } = ArtKit, { css, ok, clamp, poly, spline, circle, grad, line } = U;
  const H = 372, PW = 420, RIM = 0.22; // RIM = the chroma at the edge of the wheel
  // What the packs shipped with. Each is fine alone.
  const SEA = [0.72, 0.13, 205], PALM = [0.68, 0.19, 145], ROOF = [0.62, 0.2, 350];

  function harbor(c, M) {
    const C = (L, k, h) => css(M([L, k, h])), T = (q, d, k = 1) => C(clamp(q[0] + d, 0.05, 0.98), q[1] * k, q[2]);
    c.fillStyle = grad(c, 0, 0, 0, 200, [[0, C(0.8, 0.08, 285)], [1, C(0.95, 0.04, 320)]]); c.fillRect(0, 0, PW, 210);
    for (const [x, y, s] of [[60, 52, 1], [196, 30, 0.7], [310, 66, 0.9]]) { c.fillStyle = C(0.98, 0.012, 320); for (const [a, b, r] of [[-26, 4, 13], [-8, -4, 18], [14, -1, 15], [32, 5, 10]]) circle(c, x + a * s, y + b * s, r * s, c.fillStyle); c.fillRect(x - 36 * s, y + 5 * s, 76 * s, 10 * s); }
    spline(c, [[-10, 180], [60, 140], [130, 158], [210, 118], [320, 74], [430, 60], [430, 240], [-10, 240]], { fill: C(0.78, 0.09, 150), tension: 0.9 }); spline(c, [[130, 214], [190, 160], [270, 122], [350, 104], [430, 96], [430, 250], [130, 250]], { fill: T(PALM, -0.04), tension: 0.9 });
    // the houses of pack one climb the hill
    const house = (x, y, w, h, wall, roof) => { const d = w * 0.3; c.fillStyle = T(wall, 0); c.fillRect(x, y - h, w, h); poly(c, [[x + w, y - h], [x + w + d, y - h + 6], [x + w + d, y], [x + w, y]], T(wall, -0.17)); poly(c, [[x - 4, y - h + 2], [x + w / 2, y - h - w * 0.5], [x + w + 3, y - h + 2]], T(roof, 0)); poly(c, [[x + w / 2, y - h - w * 0.5], [x + w / 2 + d, y - h - w * 0.5 + 5], [x + w + d + 4, y - h + 8], [x + w + 3, y - h + 2]], T(roof, -0.13)); c.fillStyle = C(0.32, 0.06, 285); c.fillRect(x + w * 0.16, y - h * 0.7, w * 0.2, h * 0.27); c.fillRect(x + w * 0.62, y - h * 0.7, w * 0.2, h * 0.27); c.beginPath(); c.roundRect(x + w * 0.38, y - h * 0.38, w * 0.26, h * 0.38, [w * 0.13, w * 0.13, 0, 0]); c.fill(); };
    house(352, 140, 36, 34, [0.9, 0.09, 95], ROOF); house(286, 160, 40, 36, [0.86, 0.09, 330], [0.55, 0.19, 300]); house(364, 190, 44, 42, [0.92, 0.04, 320], [0.66, 0.19, 45]); house(232, 196, 44, 44, [0.9, 0.1, 95], ROOF); house(304, 214, 46, 48, [0.84, 0.1, 205], [0.55, 0.19, 300]);
    // pack two: trees in strong green
    const palm = (x, y, s) => { c.strokeStyle = C(0.45, 0.08, 60); c.lineWidth = s * 0.08; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 0.02, y - s * 0.5, x + s * 0.14, y - s * 0.9); c.stroke(); const tx = x + s * 0.14, ty = y - s * 0.9; [[-0.62, 0.1], [-0.5, -0.24], [-0.16, -0.38], [0.22, -0.36], [0.54, -0.16], [0.6, 0.16], [0.2, 0.3], [-0.28, 0.3]].forEach(([a, b], i) => { c.fillStyle = T(PALM, i > 4 ? -0.16 : i % 2 ? 0.06 : -0.04); c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(tx + a * s * 0.5, ty + b * s * 0.5 - s * 0.17, tx + a * s, ty + b * s); c.quadraticCurveTo(tx + a * s * 0.45, ty + b * s * 0.5 - s * 0.02, tx, ty); c.fill(); }); };
    palm(216, 216, 62); palm(404, 222, 74);
    // the sea and the quay
    c.fillStyle = grad(c, 0, 206, 0, H, [[0, T(SEA, 0.1)], [1, T(SEA, -0.18)]]); c.fillRect(0, 206, PW, H - 206);
    for (let i = 0; i < 26; i++) { const y = 214 + (i / 26) ** 1.5 * 150, x = U.hash(i, 3) * PW; c.fillStyle = T(SEA, i % 3 ? 0.18 : -0.1); c.beginPath(); c.roundRect(x, y, 14 + (y - 200) * 0.28, 1.6 + (y - 200) * 0.012, 2); c.fill(); }
    poly(c, [[222, 214], [430, 210], [430, 248], [206, 244]], C(0.8, 0.05, 75)); poly(c, [[206, 244], [430, 248], [430, 268], [208, 262]], C(0.55, 0.06, 60)); for (let i = 0; i < 6; i++) { c.fillStyle = C(0.36, 0.05, 50); c.fillRect(216 + i * 40, 250, 8, 38 - (i % 2) * 8); }
    // pack three: the boat in front, large and dark
    c.fillStyle = T(SEA, -0.28, 0.8); c.beginPath(); c.ellipse(116, 330, 108, 13, 0, 0, 7); c.fill();
    line(c, 112, 292, 112, 84, C(0.36, 0.06, 50), 6); poly(c, [[118, 92], [204, 262], [118, 274]], C(0.95, 0.03, 90)); poly(c, [[118, 92], [204, 262], [160, 268]], C(0.84, 0.05, 85)); for (const t of [0.42, 0.72]) poly(c, [[118, 92 + t * 182], [118 + 86 * t, 92 + 170 * t], [118 + 86 * (t + 0.11), 92 + 170 * (t + 0.11)], [118, 92 + (t + 0.11) * 182]], C(0.62, 0.22, 28)); poly(c, [[106, 104], [106, 268], [40, 262]], C(0.9, 0.05, 85)); poly(c, [[112, 84], [112, 66], [84, 74]], C(0.62, 0.22, 28));
    poly(c, [[14, 276], [220, 280], [196, 330], [48, 332]], C(0.5, 0.18, 28)); poly(c, [[14, 276], [220, 280], [217, 290], [19, 287]], C(0.95, 0.03, 90)); poly(c, [[19, 287], [217, 290], [212, 300], [25, 298]], C(0.38, 0.15, 28)); circle(c, 60, 309, 6, C(0.88, 0.15, 95)); circle(c, 90, 310, 6, C(0.88, 0.15, 95));
    // a sailor at the tiller, and gulls
    circle(c, 184, 246, 8, C(0.74, 0.08, 60)); poly(c, [[174, 256], [194, 256], [198, 282], [170, 281]], C(0.42, 0.14, 265)); poly(c, [[173, 243], [195, 243], [190, 234], [178, 234]], C(0.9, 0.14, 95));
    c.strokeStyle = C(0.35, 0.04, 285); c.lineWidth = 2.2; for (const [x, y, s] of [[160, 74, 9], [184, 92, 7], [246, 84, 8]]) { c.beginPath(); c.moveTo(x - s, y - 2); c.quadraticCurveTo(x - s * 0.4, y - s * 0.7, x, y); c.quadraticCurveTo(x + s * 0.4, y - s * 0.7, x + s, y - 2); c.stroke(); }
  }

  define('gamut-masking', {
    hint: 'Small picture: the packs as they were bought. Large picture: every color pulled into the ring on the wheel. Drag the ring to another part, or make it bigger until the packs fall apart again. The three chips show what the "green" of the trees really is.',
    h: H, pointer: true, tip: 'Drag the ring on the wheel', params: [range('r', 'Size of the mask', 0.38, 0.1, 1)], init: () => ({ x: 0.1, y: 0.11 }),
    note: (P, S) => { const warm = S.x * (1 - P.r) > 0.02 && S.y > 0; return P.r > 0.8 ? 'With almost the whole wheel open, the picture looks like three games again.' : Math.hypot(S.x, S.y) * (1 - P.r) < 0.03 ? 'The ring sits on gray: a muted picture that leans nowhere.' : `Everything leans the same way, as if one light fell on the whole harbor. ${warm ? 'The trees are olive now, and beside the rest they still read as green.' : 'The chips show what each color turned into.'}`; },
    draw(c, S, P, W, h, I) {
      const cx = 530, cy = 110, R = 92, k = R / RIM;
      if (I.mouse.down && I.mouse.x > PW) { const a = (I.mouse.x - cx) / k, b = (cy - I.mouse.y) / k, d = Math.hypot(a, b), f = Math.min(1, (RIM * (1 - P.r)) / (d || 1)); if (P.r < 1) { S.x = (a * f) / (1 - P.r); S.y = (b * f) / (1 - P.r); } }
      // Shrink the whole wheel into the ring: every color keeps its lightness and its place among the others.
      const ring = [S.x * (1 - P.r), S.y * (1 - P.r)], map = ([L, C, H]) => { const t = (H * Math.PI) / 180, a = ring[0] + C * Math.cos(t) * P.r, b = ring[1] + C * Math.sin(t) * P.r; return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI]; };
      c.save(); c.beginPath(); c.rect(0, 0, PW, H); c.clip(); harbor(c, map); c.restore(); c.fillStyle = '#242326'; c.fillRect(PW, 0, W - PW, H);
      if (!S.wheel) { S.wheel = U.surface(R * 2, R * 2); const q = S.wheel.getContext('2d'); for (let y = 0; y < R * 2; y += 2) for (let x = 0; x < R * 2; x += 2) { const a = x + 1 - R, b = R - y - 1, d = Math.hypot(a, b); q.fillStyle = ok(0.72, Math.min(d, R) / k, (Math.atan2(b, a) * 180) / Math.PI); q.fillRect(x, y, 2, 2); } }
      const disc = (x, y, r, al) => { c.save(); c.globalAlpha = al; c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); c.drawImage(S.wheel, cx - R, cy - R, R * 2, R * 2); c.restore(); };
      const mx = cx + ring[0] * k, my = cy - ring[1] * k; disc(cx, cy, R, 0.26); disc(mx, my, R * P.r, 1); circle(c, cx, cy, R, null, '#6c6a70', 1); circle(c, mx, my, R * P.r, null, '#fff', 3); circle(c, cx, cy, 2.5, '#fff');
      c.save(); c.translate(PW + 14, 222); c.beginPath(); c.roundRect(0, 0, 104, 92, 4); c.clip(); c.scale(104 / PW, 104 / PW); harbor(c, (q) => q); c.restore(); U.text(c, 'as bought', PW + 66, 334, { align: 'center', size: 14 });
      [['trees', PALM], ['sea', SEA], ['roof', ROOF]].forEach(([name, q], i) => { const y = 222 + i * 32; c.fillStyle = css(q); c.fillRect(550, y, 14, 28); c.fillStyle = css(map(q)); c.fillRect(564, y, 24, 28); U.text(c, name, 594, y + 19, { size: 14 }); });
    },
  });
})();
