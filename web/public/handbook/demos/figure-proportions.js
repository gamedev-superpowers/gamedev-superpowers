// A character select screen. One number, the count of heads, turns the same scout from mascot to hero.
// The sprite on the right is the same drawing made small, so its face has as many pixels as it really gets.
// needs: illus
(() => {
  const { U, define, range } = ArtKit, { lerp, clamp, css } = U;
  const { curve, oval, rect, fill, form, ink, glow, grain, picture, body, cap } = Illus;
  // Width of the shoulders in heads, and where the legs begin, by the number of heads (Loomis, Figure Drawing, pages 28 and 29).
  const at = (n, list) => { let i = 0; while (i < list.length - 2 && n > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return lerp(p, q, clamp((n - a) / (b - a))); };
  const shoulders = (n) => at(n, [[2, 0.95], [4, 1.35], [6, 1.7], [7.5, 2], [8, 2.3], [9, 2.67]]);
  const crotch = (n) => at(n, [[2, 0.24], [4, 0.38], [6, 0.46], [7.5, 0.5], [9, 0.52]]);
  const WHO = [[2.2, 'a mascot'], [3.4, 'a cartoon child'], [4.5, 'a baby of one year'], [5.5, 'a child of three'], [6.5, 'a child of five'], [7.25, 'a child of ten, or a short adult'], [7.75, 'an average adult'], [8.3, 'an ideal adult'], [8.8, 'a fashion figure'], [99, 'a hero']];

  function scout(c, x, ground, H, n, o = {}) {
    const u = H / n, top = ground - H, neck = top + u * 1.16, sw = shoulders(n) * u * 0.5 - 0.2 * u, hipY = ground - crotch(n) * H, hw = lerp(0.24, 0.3, clamp((n - 3) / 5)) * u, kneeY = lerp(hipY, ground, 0.52), sy = top + u * lerp(1.22, 1.42, clamp((n - 3) / 5)), wrist = hipY + 0.06 * u, el = lerp(sy, wrist, 0.5), m = lerp(0.8, 1.02, clamp((n - 2.5) / 6));
    const J = { head: [x, top + u * 0.5], neck: [x, neck], ls: [x - sw, sy], rs: [x + sw, sy], le: [x - sw - 0.16 * u, el], re: [x + sw + 0.16 * u, el], lh: [x - sw - 0.12 * u, wrist], rh: [x + sw + 0.12 * u, wrist], ll: [x - hw, hipY - 0.16 * u], rl: [x + hw, hipY - 0.16 * u], lk: [x - hw - 0.06 * u, kneeY], rk: [x + hw + 0.06 * u, kneeY], lf: [x - hw - 0.1 * u, ground - 0.26 * u], rf: [x + hw + 0.1 * u, ground - 0.26 * u] };
    body(c, J, u, { mass: m, waist: 0.12, cols: { top: [0.6, 0.11, 168], topS: [0.42, 0.09, 182], legs: [0.45, 0.06, 70], legsS: [0.31, 0.05, 50], belt: [0.4, 0.09, 40], hair: [0.35, 0.08, 45] },
      face: { lid: 0.95, smile: 0.35, hair: cap([0.36, 0.09, 45], [0.24, 0.06, 35]) },
      chest: (q) => form(q, curve([[x - 0.3 * u, neck - 0.1 * u], [x, neck + 0.02 * u], [x + 0.3 * u, neck - 0.1 * u], [x + 0.4 * u, neck + 0.16 * u], [x + 0.05 * u, neck + 0.36 * u], [x - 0.4 * u, neck + 0.18 * u]]), [0.72, 0.17, 52], { shade: [0.55, 0.16, 38], dx: -0.14 * u, dy: -0.05 * u }), ...o });
    return { u, hipY };
  }
  define('figure-proportions', {
    hint: 'Move the count of heads and watch the age change. Then look at the sprite: a big head is what gives a small character a face.',
    h: 372, params: [range('n', 'Heads tall', 7.5, 2, 9, 0.5), range('px', 'Sprite height', 48, 24, 96, 8, ' px')],
    note: (P) => `${P.n} heads tall: ${WHO.find(([k]) => P.n < k)[1]}. In a sprite of ${P.px} px the head gets ${Math.round(P.px / P.n)} px${P.px / P.n < 9 ? ', too few for a face that moves' : ', enough for eyes and a mouth'}.`,
    draw(c, S, P, W, h) {
      c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.9, 0.05, 88])], [0.75, css([0.84, 0.085, 68])], [1, css([0.76, 0.1, 55])]]); c.fillRect(0, 0, W, h);
      const G = h - 34, H = 302, cx = 196, n = P.n;
      fill(c, oval(cx, G - 160, 138), [0.95, 0.045, 92]); fill(c, curve([[-20, G - 14], [90, G - 40], [200, G - 18], [330, G - 46], [460, G - 20], [460, h + 20], [-20, h + 20]]), [0.72, 0.1, 60]); fill(c, oval(cx, G + 2, 108, 10), [0.55, 0.1, 45], 0.55);
      const u = H / n, top = G - H;
      for (let i = 0; i <= Math.ceil(n); i++) { const y = top + Math.min(i, n) * u, last = i >= n; U.line(c, 40, y, 352, y, css(last ? [0.4, 0.1, 35] : [0.55, 0.12, 35], last ? 0.9 : 0.45), last ? 2 : 1); if (i < n) { const b = Math.min(n, i + 1); U.text(c, b - i < 1 ? '½' : String(i + 1), 28, top + ((i + b) / 2) * u + 5, { align: 'center', size: 14, w: 700, color: css([0.4, 0.1, 35]) }); } }
      const r = scout(c, cx, G, H, n); void r;
      const my = top + H / 2; U.line(c, 40, my, 352, my, css([0.38, 0.13, 265]), 2.5, [7, 5]); U.tag(c, 'middle', 352, my - 15, { size: 12, align: 'right' });
      // the same drawing at the size of a sprite, then made larger so that its pixels show
      const X = 384, w = W - X - 14, T = 20, B = G + 16; c.save(); c.beginPath(); c.roundRect(X, T, w, B - T, 10); c.clip(); c.fillStyle = U.grad(c, 0, T, 0, B, [[0, css([0.24, 0.05, 260])], [1, css([0.33, 0.06, 200])]]); c.fillRect(X, T, w, B - T); glow(c, X + w / 2, 190, 150, [0.7, 0.1, 190], 0.4);
      const z = 230 / P.px, pw = Math.ceil(P.px * 0.9), sprite = picture(pw, P.px + 2, (q) => scout(q, pw / 2, P.px + 1, P.px, n)), zx = X + w / 2 - (pw * z) / 2 - 20, floor = B - 30;
      fill(c, rect(X, floor, w, 60), [0.2, 0.04, 250]); fill(c, rect(X, floor, w, 3), [0.55, 0.09, 180]);
      c.imageSmoothingEnabled = false; c.drawImage(sprite, zx, floor - (P.px + 1) * z, pw * z, (P.px + 2) * z); c.drawImage(sprite, X + w - 12 - pw, floor - P.px - 1); c.imageSmoothingEnabled = true; c.restore();
      const hy = floor - 230, hh = 230 / n, bx = X + 14; for (const y of [hy, hy + hh]) U.line(c, bx - 4, y, bx + 8, y, '#ffd9a0', 2); U.line(c, bx, hy, bx, hy + hh, '#ffd9a0', 2); U.tag(c, `head: ${Math.round(P.px / n)} px`, X + 8, T + 15, { size: 13, bg: 'rgba(0,0,0,.35)' });
      grain(c, W, h, 0.05);
    },
  });
})();
