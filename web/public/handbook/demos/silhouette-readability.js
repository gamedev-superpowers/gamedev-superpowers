// A swordsman winds up for a blow in an arena, twice. How much of the arm and the sword one can see is counted in the
// pixels of the sprite, at the size it has in the game.
// needs: illus
(() => {
  const { U, define, range, toggle } = ArtKit, { css, lerp, clamp } = U;
  const { curve, oval, rect, form, fill, glow, grain, vignette, body, tube, picture } = Illus;
  // part: all | body | arm. swing 0 = the sword in front of the body, 1 = far away from it.
  function fighter(c, x, G, H, swing, one, part = 'all') {
    const u = H / 6.9, a = lerp(1.95, -0.85, swing), b = lerp(3.05, -1.25, swing), hy = G - 0.46 * H, sy = G - H + 1.48 * u, rs = [x + 0.72 * u, sy], re = [rs[0] + Math.cos(a) * 1.12 * u, rs[1] + Math.sin(a) * 1.12 * u], rh = [re[0] + Math.cos(b) * 0.95 * u, re[1] + Math.sin(b) * 0.95 * u], sa = lerp(1.35, -1.95, swing), tip = [rh[0] + Math.cos(sa) * 3.3 * u, rh[1] + Math.sin(sa) * 3.3 * u];
    const J = { head: [x - 0.06 * u, G - H + 0.5 * u], neck: [x, G - H + 1.18 * u], ls: [x - 0.72 * u, sy], rs, le: [x - 1.2 * u, sy + 1.02 * u], re, lh: [x - 0.72 * u, sy + 1.75 * u], rh, ll: [x - 0.3 * u, hy], rl: [x + 0.3 * u, hy], lk: [x - 0.78 * u, hy + 1.55 * u], rk: [x + 0.66 * u, hy + 1.6 * u], lf: [x - 1.05 * u, G - 0.26 * u], rf: [x + 0.9 * u, G - 0.26 * u] };
    const sword = (d) => { const nx = Math.cos(sa + Math.PI / 2), ny = Math.sin(sa + Math.PI / 2), at = (t, w) => [rh[0] + (tip[0] - rh[0]) * t + nx * w * u, rh[1] + (tip[1] - rh[1]) * t + ny * w * u], blade = curve([[...at(0.1, -0.13), 1], [...at(0.9, -0.11), 1], [...at(1, 0), 1], [...at(0.9, 0.11), 1], [...at(0.1, 0.13), 1]], { t: 0 }), guard = tube([[...at(0.1, -0.42), 0.075 * u], [...at(0.1, 0.42), 0.075 * u]]); if (one) { fill(d, blade, one); fill(d, guard, one); } else { form(d, blade, [0.95, 0.02, 220], { shade: [0.66, 0.04, 240], dx: -0.09 * u, dy: 0 }); form(d, guard, [0.78, 0.12, 82]); } };
    if (part === 'arm') { fill(c, tube([[...rs, 0.25 * u], [...re, 0.17 * u], [...rh, 0.13 * u]]), one); sword(c); return; }
    if (part === 'body') { c.save(); const away = { ...J, re: [rs[0], rs[1] + 0.1], rh: [rs[0], rs[1] + 0.2] }; body(c, away, u, { fill: one }); c.restore(); return; }
    form(c, curve([[x - 0.5 * u, sy - 0.2 * u], [x + 0.5 * u, sy - 0.2 * u], [x + 0.3 * u, hy + 0.9 * u], [x - 0.6 * u, hy + 1.6 * u, 1], [x - 1.0 * u, hy + 1.1 * u, 1], [x - 0.8 * u, sy + 1 * u]]), one || [0.5, 0.17, 25], one ? {} : { shade: [0.34, 0.14, 20], dx: -0.2 * u });
    if (swing > 0.5) sword(c); body(c, J, u, { fill: one, armFront: true, cols: { top: [0.62, 0.035, 245], topS: [0.4, 0.045, 262], legs: [0.38, 0.05, 270], legsS: [0.25, 0.04, 280], belt: [0.36, 0.08, 35], skin: [0.74, 0.08, 52], skinS: [0.54, 0.1, 32] }, face: { look: 0.9, browIn: -0.7, lid: 0.7, smile: -0.25, hair: Illus.cap([0.85, 0.07, 88], [0.62, 0.09, 65]) } }); if (swing <= 0.5) sword(c);
  }
  const kept = new Map();
  function seen(swing, size) { const key = `${swing.toFixed(2)}|${size}`; if (kept.has(key)) return kept.get(key); const n = Math.round(size * 2.2), draw = (part) => picture(n, n, (c) => fighter(c, n / 2, n * 0.82, size, swing, [0, 0, 0], part)).getContext('2d').getImageData(0, 0, n, n).data, b = draw('body'), a = draw('arm'); let all = 0, free = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > 127) { all++; if (b[i] < 127) free++; } const v = free / Math.max(1, all); kept.set(key, v); return v; }
  define('silhouette-readability', {
    hint: 'Lower the arm with the slider and look at the small copy. That is the size players see, and there a pose is only an outline.',
    h: 372, params: [range('swing', 'Arm away from the body', 90, 0, 100, 5, '%'), range('size', 'Size in game', 40, 16, 64, 4, ' px'), toggle('detail', 'Show the costume')],
    note: (P) => { const v = seen(P.swing / 100, P.size); return `${Math.round(v * 100)}% of the arm and the sword stands free of the body. ${v > 0.7 ? 'You see the blow coming before you see who strikes.' : v > 0.4 ? 'Something sticks out, and it takes a moment to see what it is.' : 'The attack hides in front of his chest. Turn the costume on: detail does not rescue it at this size.'}`; },
    draw(c, S, P, W, h) {
      const w = W / 2, G = h - 82;
      [0, P.swing / 100].forEach((swing, i) => {
        c.save(); c.translate(i * w, 0); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.fillStyle = U.grad(c, 0, 0, 0, G, [[0, css([0.5, 0.11, 30])], [1, css([0.87, 0.12, 78])]]); c.fillRect(0, 0, w, h); glow(c, 160, 190, 230, [0.92, 0.12, 85], 0.5);
        for (let r = 0; r < 3; r++) { const y = 92 + r * 30; fill(c, curve([[-9, y + 14], [w / 2, y], [w + 9, y + 14], [w + 9, h], [-9, h]]), [0.66 + r * 0.05, 0.11, 46 + r * 8]); for (let k = 0; k < 26; k++) fill(c, oval(k * 12.6 + (r % 2) * 6, y + 8 + Math.abs(k - 13) * 0.55, 4, 5.5), [0.6 + r * 0.05, 0.11, 42 + r * 8]); } fill(c, rect(0, 176, w, 16), [0.63, 0.1, 50]); fill(c, rect(0, 192, w, h), [0.82, 0.09, 78]); fill(c, curve([[-9, G - 6], [w + 9, G - 10], [w + 9, h], [-9, h]], { t: 0 }), [0.77, 0.1, 72]);
        const one = P.detail ? null : [0.17, 0.05, 20]; c.fillStyle = css([0.4, 0.1, 40], 0.5); c.beginPath(); c.ellipse(126, G + 2, 62, 8, 0, 0, 7); c.fill(); fighter(c, 126, G, 196, swing, one); const z = P.size, n = Math.round(z * 2.2), q = picture(n, n, (d) => fighter(d, n / 2, n * 0.82, z, swing, one)); c.fillStyle = css([0.4, 0.1, 40], 0.5); c.beginPath(); c.ellipse(268, G + 1, z * 0.3, 3, 0, 0, 7); c.fill(); c.imageSmoothingEnabled = false; c.drawImage(q, 268 - n / 2, Math.round(G - n * 0.82)); c.imageSmoothingEnabled = true; U.tag(c, `${z} px`, 268, G + 18, { align: 'center', size: 12 });
        const v = seen(swing, z); fill(c, rect(0, h - 46, w, 46), [0.18, 0.045, 25]); U.text(c, i ? 'yours' : 'arm in front of the body', 14, h - 18, { size: 13, w: 700 }); U.text(c, `${Math.round(v * 100)}% free`, w - 14, h - 18, { align: 'right', size: 14, w: 700, color: css(v > 0.55 ? [0.84, 0.13, 160] : [0.76, 0.15, 35]) }); c.restore();
      });
      fill(c, rect(w - 2, 0, 4, h), [0.13, 0.04, 25]); grain(c, W, h, 0.07); vignette(c, W, h, 0.25, [0.2, 0.08, 20]); void clamp;
    },
  });
})();
