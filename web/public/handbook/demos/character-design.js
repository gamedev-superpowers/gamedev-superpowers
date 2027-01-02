// Three characters, each from one sentence. The slider moves them from one shared body in three costumes to three shapes.
// The overlap under each group is measured from the silhouettes themselves.
// needs: illus
(() => {
  const { U, define, range, select } = ArtKit, { lerp, css } = U;
  const { curve, oval, rect, tube, form, fill, ink, inside, glow, grain, picture, body, cap } = Illus;
  // Every body is given by: height, heads tall, half the shoulders and hips in heads, where the legs begin, thickness.
  const SAME = { tall: 1, n: 6, sh: 0.72, hip: 0.3, leg: 0.48, mass: 1, waist: 0.1, arm: 0.1 };
  const CAST = [
    { line: 'a tidy, nervous giant', far: { tall: 1.24, n: 8.6, sh: 1.7, hip: 0.5, leg: 0.34, mass: 1.95, waist: -0.35, arm: 0.5 } },
    { line: 'a thief who hums', far: { tall: 1.06, n: 7.4, sh: 0.5, hip: 0.2, leg: 0.58, mass: 0.62, waist: 0.16, arm: 0.12 } },
    { line: 'a healer who bites', far: { tall: 0.68, n: 2.7, sh: 0.5, hip: 0.25, leg: 0.24, mass: 1.12, waist: -0.28, arm: 0.12 } },
  ];
  const LOOK = [
    { top: [0.66, 0.06, 245], topS: [0.48, 0.07, 262], legs: [0.34, 0.05, 265], legsS: [0.24, 0.04, 275], boot: [0.27, 0.04, 260], bootS: [0.18, 0.03, 260], belt: [0.34, 0.06, 262], skin: [0.8, 0.07, 55], skinS: [0.6, 0.09, 35] },
    { top: [0.42, 0.09, 320], topS: [0.28, 0.075, 312], legs: [0.28, 0.05, 300], legsS: [0.2, 0.04, 295], boot: [0.25, 0.04, 320], bootS: [0.16, 0.03, 310], belt: [0.6, 0.12, 75], skin: [0.7, 0.08, 60], skinS: [0.48, 0.09, 40] },
    { top: [0.9, 0.035, 90], topS: [0.72, 0.05, 65], legs: [0.5, 0.08, 150], legsS: [0.35, 0.06, 160], boot: [0.42, 0.09, 45], bootS: [0.29, 0.07, 35], belt: [0.55, 0.15, 30], skin: [0.68, 0.085, 48], skinS: [0.47, 0.09, 30] },
  ];
  const ACC = [0.74, 0.17, 55];
  function member(c, x, ground, H0, i, push, one) {
    const q = Object.fromEntries(Object.keys(SAME).map((k) => [k, lerp(SAME[k], CAST[i].far[k], push)])), H = H0 * q.tall, u = H / q.n, top = ground - H, neck = top + 1.12 * u, hipY = ground - q.leg * H, sy = top + u * lerp(1.36, [1.5, 1.42, 1.18][i], push), sw = q.sh * u, hw = q.hip * u, wrist = hipY + lerp(0.1, [0.55, 0.0, 0.0][i], push) * u, el = lerp(sy, wrist, 0.5);
    const J = { head: [x, top + u * 0.5], neck: [x, neck], ls: [x - sw, sy], rs: [x + sw, sy], le: [x - sw - q.arm * 1.5 * u, el], re: [x + sw + q.arm * 1.5 * u, el], lh: [x - sw - q.arm * u, wrist], rh: [x + sw + q.arm * u, wrist], ll: [x - hw, hipY - 0.15 * u], rl: [x + hw, hipY - 0.15 * u], lk: [x - hw * 1.15, lerp(hipY, ground, 0.5)], rk: [x + hw * 1.15, lerp(hipY, ground, 0.5)], lf: [x - hw * 1.25, ground - 0.26 * u], rf: [x + hw * 1.25, ground - 0.26 * u] };
    const put = (d, p, a, b, o) => (one ? fill(d, p, one) : form(d, p, a, { shade: b, dx: -0.16 * u, dy: -0.05 * u, ...o })), L = LOOK[i];
    const extra = {
      behind: (d) => { if (i === 1) put(d, curve([[x - 0.3 * u, neck - 0.1 * u], [x + 0.3 * u, neck - 0.1 * u], [x + sw + lerp(0.3, 0.9, push) * u, hipY + lerp(0.2, 1.2, push) * u, 1], [x + 0.2 * u, hipY + lerp(0.1, 0.5, push) * u], [x - sw - lerp(0.3, 0.9, push) * u, hipY + lerp(0.2, 1.2, push) * u, 1]]), L.topS, [0.2, 0.05, 305]); },
      chest: (d) => {
        if (i === 0) { for (const s of [-1, 1]) form(d, curve([[x, neck + 0.28 * u, 1], [x + s * 0.34 * u, neck + 0.12 * u], [x + s * 0.34 * u, neck + 0.44 * u]], { t: 0.3 }), ACC, { shade: [0.56, 0.16, 40], dx: -0.05 * u, dy: 0 }); fill(d, oval(x, neck + 0.28 * u, 0.08 * u), [0.56, 0.16, 40]); for (let k = 0; k < 3; k++) fill(d, oval(x, neck + (0.75 + k * 0.45) * u, 0.055 * u), [0.92, 0.03, 90]); }
        if (i === 2) { inside(d, curve([[x - sw - 0.3 * u, sy], [x + sw + 0.3 * u, sy], [x + hw + 0.5 * u, hipY + 0.5 * u], [x - hw - 0.5 * u, hipY + 0.5 * u]], { t: 0.3 }), () => { fill(d, rect(x - 0.07 * u, neck + 0.3 * u, 0.14 * u, 0.42 * u), [0.58, 0.19, 28]); fill(d, rect(x - 0.21 * u, neck + 0.44 * u, 0.42 * u, 0.14 * u), [0.58, 0.19, 28]); }); }
      },
      hat: (d, hx, hy, k) => {
        if (i === 1) { const t = lerp(0.1, 0.62, push); put(d, curve([[hx - 0.42 * k, hy + 0.3 * k], [hx - 0.47 * k, hy - 0.15 * k], [hx - 0.2 * k, hy - 0.55 * k], [hx + 0.15 * k, hy - (0.55 + t) * k, 1], [hx + 0.34 * k, hy - 0.45 * k], [hx + 0.47 * k, hy - 0.1 * k], [hx + 0.42 * k, hy + 0.3 * k], [hx + 0.3 * k, hy + 0.5 * k], [hx + 0.3 * k, hy - 0.06 * k], [hx, hy - 0.3 * k], [hx - 0.3 * k, hy - 0.06 * k], [hx - 0.3 * k, hy + 0.5 * k]]), L.top, L.topS); if (!one) form(d, oval(hx + 0.15 * k, hy - (0.55 + t) * k, 0.1 * k), ACC, { shade: [0.56, 0.16, 40], dx: -0.04 * k, dy: -0.03 * k }); else fill(d, oval(hx + 0.15 * k, hy - (0.55 + t) * k, 0.1 * k), one); }
        if (i === 2) { const r = lerp(0.48, 0.8, push); put(d, curve([[hx - r * k, hy - 0.2 * k], [hx - r * 0.72 * k, hy - 0.56 * k], [hx, hy - lerp(0.62, 0.8, push) * k], [hx + r * 0.72 * k, hy - 0.56 * k], [hx + r * k, hy - 0.2 * k], [hx, hy - 0.11 * k]]), [0.62, 0.17, 30], [0.46, 0.15, 22], { dx: -0.16 * k }); if (!one) for (const [a, b, z] of [[-0.3, -0.45, 0.09], [0.08, -0.6, 0.075], [0.28, -0.35, 0.06], [-0.02, -0.32, 0.05]]) fill(d, oval(hx + a * k * (r / 0.6), hy + b * k, z * k, z * 0.75 * k), [0.95, 0.025, 85]); }
      },
    };
    body(c, J, u, { ...extra, fill: one, mass: q.mass, waist: q.waist, cols: L, face: [{ browIn: 0.9, browOut: -0.3, lid: 1, smile: -0.15, hair: cap([0.32, 0.05, 60], [0.22, 0.04, 50]) }, { browIn: -0.4, browOut: 0.5, lid: 0.6, smile: 0.7, look: 0.7 }, { browIn: -0.3, lid: 0.95, smile: 0.9, open: 0.35, hairCol: [0.85, 0.02, 80] }][i] });
    if (i === 0) { const [hx, hy] = J.rh; put(c, rect(hx - 0.02 * u, hy + 0.0 * u, 0.36 * u, 0.3 * u, 0.06 * u), [0.95, 0.02, 90], [0.75, 0.04, 70]); }
    if (i === 1) { const [hx, hy] = J.lh; put(c, curve([[hx - 0.05 * u, hy + 0.1 * u], [hx - 0.55 * u, hy - 0.5 * u, 1], [hx + 0.07 * u, hy + 0.02 * u]], { t: 0 }), [0.85, 0.02, 230], [0.6, 0.03, 250]); }
    void ink; void tube;
  }
  const kept = new Map();
  // How much of two silhouettes lies on top of each other, feet on the same spot, as a mean over the three pairs.
  function overlap(push) {
    const key = push.toFixed(2); if (kept.has(key)) return kept.get(key);
    const A = [0, 1, 2].map((i) => picture(80, 80, (c) => member(c, 40, 78, 54, i, push, [0, 0, 0])).getContext('2d').getImageData(0, 0, 80, 80).data);
    let sum = 0; for (const [a, b] of [[0, 1], [1, 2], [0, 2]]) { let both = 0, any = 0; for (let p = 3; p < A[0].length; p += 4) { const x = A[a][p] > 127, y = A[b][p] > 127; if (x && y) both++; if (x || y) any++; } sum += both / any; }
    kept.set(key, sum / 3); return sum / 3;
  }
  define('character-design', {
    hint: 'Switch to silhouettes and try to name the three on the left. Then move the slider down until the right group gets hard to tell apart as well.',
    h: 372, params: [range('push', 'Push the shapes', 0.9), select('look', 'Look', [['color', 'Color'], ['shape', 'Silhouettes'], ['gray', 'Gray values']])],
    note: (P) => `On the left one body wears three costumes, and the outlines share ${Math.round(overlap(0) * 100)}% of their area. On the right they share ${Math.round(overlap(P.push) * 100)}%. ${P.push < 0.35 ? 'Costume alone does not make a character.' : 'You would know each of them by the shadow.'}`,
    draw(c, S, P, W, h) {
      const w = W / 2;
      [0, P.push].forEach((push, k) => {
        c.save(); c.translate(k * w, 0); c.beginPath(); c.rect(0, 0, w - 2, h); c.clip();
        c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.82, 0.07, 190])], [0.62, css([0.92, 0.06, 105])], [1, css([0.9, 0.07, 90])]]); c.fillRect(0, 0, w, h);
        fill(c, curve([[-20, 190], [60, 160], [150, 184], [250, 150], [350, 180], [350, 300], [-20, 300]]), [0.76, 0.08, 165]); fill(c, curve([[-20, 236], [90, 214], [200, 238], [350, 208], [350, 340], [-20, 340]]), [0.67, 0.1, 150]);
        const G = h - 96; fill(c, rect(0, G - 12, w, h), [0.84, 0.08, 88]); fill(c, rect(0, G - 12, w, 3), [0.7, 0.1, 75]);
        const xs = [k ? lerp(66, 80, push) : 62, k ? lerp(166, 182, push) : 160, k ? lerp(262, 268, push) : 258]; xs.forEach((x, i) => { fill(c, oval(x, G + 2, lerp(28, [56, 24, 30][i], push), 6), [0.6, 0.09, 65], 0.6); member(c, x, G, 196, i, push, P.look === 'shape' ? [0.2, 0.05, 255] : null); });
        fill(c, rect(0, h - 74, w, 80), [0.22, 0.045, 255]);
        xs.forEach((x, i) => member(c, x, h - 26, 36, i, push, [0.93, 0.03, 95]));
        U.text(c, k ? 'three shapes' : 'one body, three costumes', 12, h - 8, { size: 13, w: 700 }); U.text(c, `${Math.round(overlap(push) * 100)}% shared`, w - 14, h - 8, { align: 'right', size: 13, w: 700, color: css(overlap(push) > 0.6 ? [0.78, 0.13, 35] : [0.84, 0.13, 165]) });
        c.restore();
      });
      if (P.look === 'gray') U.filter(c, 0, 0, W, h, U.grey);
      fill(c, rect(w - 2, 0, 4, h), [0.16, 0.03, 255]); grain(c, W, h, 0.05); void glow;
    },
  });
})();
