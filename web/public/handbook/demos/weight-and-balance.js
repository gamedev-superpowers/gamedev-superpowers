// A smith holds a hammer. The point where the whole weight sits is computed from the parts of the body and the hammer,
// and the share on each foot follows from it, as with a plank on two scales.
// needs: illus
(() => {
  const { U, define, range } = ArtKit, { lerp, clamp, css } = U;
  const { curve, oval, rect, tube, form, fill, ink, glow, grain, vignette, body, cap } = Illus;
  // Share of the weight of a body in each part, and where between its two joints that part balances (Winter, Biomechanics, table 4.1).
  const PARTS = [['neck', 'head', 0.081, 1], ['mid', 'chest', 0.497, 0.5], ['ls', 'le', 0.028, 0.436], ['rs', 're', 0.028, 0.436], ['le', 'lh', 0.022, 0.682], ['re', 'rh', 0.022, 0.682], ['ll', 'lk', 0.1, 0.433], ['rl', 'rk', 0.1, 0.433], ['lk', 'lf', 0.061, 0.606], ['rk', 'rf', 0.061, 0.606]];
  const BODY = 80; // kg

  function pose(x, ground, H, P) {
    const u = H / 7.5, r = P.rest, lean = (-P.lean * Math.PI) / 180, lf = [x - 0.52 * u, ground - 0.26 * u], rf = [x + lerp(0.52, 0.8, r) * u, ground - lerp(0.26, 0.2, r) * u];
    const mid = [x + lerp(0, -0.34, r) * u, ground - 3.78 * u], tilt = r * 0.16, hw = 0.31 * u, hip = (s) => [mid[0] + s * hw * Math.cos(tilt), mid[1] + s * hw * Math.sin(tilt)];
    const ll = hip(-1), rl = hip(1), spine = lean + r * 0.1, chest = [mid[0] + Math.sin(spine) * 2.1 * u, mid[1] - Math.cos(spine) * 2.1 * u], st = lean * 0.75 - r * 0.15, sw = 0.82 * u;
    const ls = [chest[0] - sw * Math.cos(st), chest[1] - sw * Math.sin(st)], rs = [chest[0] + sw * Math.cos(st), chest[1] + sw * Math.sin(st)], neck = [chest[0] + Math.sin(spine * 0.7) * 0.34 * u, chest[1] - 0.34 * u], head = [neck[0] + Math.sin(spine * 0.5) * 0.66 * u, neck[1] - 0.64 * u];
    const out = clamp(P.lean / 16), re = [rs[0] + 0.14 * u, rs[1] + 1.3 * u], rh = [re[0] + 0.1 * u, re[1] + 1.02 * u], le = [ls[0] - lerp(0.2, 0.95, out) * u, ls[1] + lerp(1.3, 0.92, out) * u], lh = [le[0] - lerp(-0.08, 0.72, out) * u, le[1] + lerp(1.05, 0.7, out) * u];
    const lk = [(ll[0] + lf[0]) / 2 - 0.04 * u, (ll[1] + lf[1]) / 2], rk = [(rl[0] + rf[0]) / 2 + lerp(0.05, 0.2, r) * u, (rl[1] + rf[1]) / 2 + 0.06 * r * u];
    const J = { head, neck, chest, mid, ls, rs, le, re, lh, rh, ll, rl, lk, rk, lf, rf };
    let m = 0, cx = 0, cy = 0; const add = (w, px, py) => { m += w; cx += w * px; cy += w * py; };
    for (const [a, b, share, t] of PARTS) add(share * BODY, lerp(J[a][0], J[b][0], t), lerp(J[a][1], J[b][1], t));
    const tool = [rh[0] + 0.05 * u, rh[1] + 1.15 * u]; add(P.load, tool[0], tool[1]);
    const com = [cx / m, cy / m], left = (rf[0] - com[0]) / (rf[0] - lf[0]), edge = [lf[0] - 0.3 * u, rf[0] + 0.3 * u];
    return { J, u, com, left, tool, edge, falls: com[0] < edge[0] ? -1 : com[0] > edge[1] ? 1 : 0, tilt: spine * 0.4 };
  }
  function smith(c, x, ground, H, P, load) {
    const q = pose(x, ground, H, { ...P, load }), { J, u } = q;
    c.fillStyle = css([0.12, 0.04, 30], 0.6); c.beginPath(); c.ellipse(x, ground + 2, 1.9 * u, 0.2 * u, 0, 0, 7); c.fill();
    const k = 0.35 + 0.65 * Math.cbrt(load / 30), [tx, ty] = q.tool, hammer = (d) => { if (load < 1) return; form(d, tube([[J.rh[0] + 0.03 * u, J.rh[1] - 0.35 * u, 0.065 * u], [tx, ty, 0.075 * u]]), [0.55, 0.09, 60], { shade: [0.35, 0.07, 45], dx: -2 }); form(d, rect(tx - 0.72 * u * k, ty - 0.36 * u * k, 1.44 * u * k, 0.72 * u * k, 0.07 * u), [0.62, 0.025, 250], { shade: [0.36, 0.035, 265], dx: -0.2 * u, dy: -0.18 * u, rim: [0.85, 0.12, 60], rimW: 1.6 }); };
    body(c, J, u, { tilt: q.tilt, mass: 1.12, waist: 0.04, behind: hammer, cols: { top: [0.6, 0.05, 75], topS: [0.4, 0.05, 50], legs: [0.36, 0.045, 260], legsS: [0.24, 0.04, 275], belt: [0.33, 0.07, 35], skin: [0.66, 0.085, 48], skinS: [0.45, 0.09, 30] },
      face: { lid: 0.75, browIn: -0.25, jaw: 1.1, hair: cap([0.27, 0.03, 30], [0.17, 0.02, 20]) },
      chest: (d) => form(d, curve([[J.neck[0] - 0.42 * u, J.chest[1] + 0.2 * u], [J.neck[0] + 0.42 * u, J.chest[1] + 0.25 * u], [J.rl[0] + 0.2 * u, J.rl[1]], [J.rl[0] + 0.28 * u, J.rl[1] + 1.1 * u], [J.ll[0] - 0.2 * u, J.ll[1] + 1.1 * u], [J.ll[0] - 0.14 * u, J.ll[1]]], { t: 0.5 }), [0.42, 0.085, 42], { shade: [0.29, 0.07, 32], dx: -0.35 * u, dy: -2 }) });
    return q;
  }
  define('weight-and-balance', {
    hint: 'The dashed line drops from the point where all the weight sits. Make the hammer heavy, then lean him away from it until both feet carry him again.',
    h: 384, fidelity: 'model', modelNote: 'Seen from the front only, with average shares of weight for the parts of a body of 80 kg. A real person also balances forward and back, and can hold a pose for a moment that would fall.',
    params: [range('load', 'Hammer', 24, 0, 40, 1, ' kg'), range('lean', 'Lean away', 11, 0, 20, 1, '°'), range('rest', 'Rest on one leg', 0.6)],
    note: (P) => { const q = pose(0, 0, 300, P); return q.falls ? 'The line lands beside the feet: this pose is falling over.' : `${Math.round(clamp(q.left) * 100)}% of the weight is on his foot at the left. ${P.lean < 3 && P.load > 12 ? 'The body does not react, so the hammer looks like cardboard.' : P.lean > 8 && P.load < 6 ? 'He leans away from nothing, so he looks pushed.' : 'The body answers the weight, so the hammer looks heavy.'}`; },
    draw(c, S, P, W, h) {
      c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.2, 0.045, 300])], [1, css([0.3, 0.08, 35])]]); c.fillRect(0, 0, W, h);
      const G = h - 48, w = W / 2;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) fill(c, rect(i * 76 - (j % 2) * 38 + 2, 8 + j * 60, 72, 56, 5), [0.26 + U.hash(i, j) * 0.035, 0.045, 320], 0.55);
      c.save(); c.filter = `blur(${2 * c.getTransform().a}px)`; form(c, curve([[w - 58, G + 2, 1], [w - 58, G - 120], [w, G - 168], [w + 58, G - 120], [w + 58, G + 2, 1]]), [0.12, 0.04, 30]); fill(c, curve([[w - 40, G, 1], [w - 30, G - 54], [w - 12, G - 40], [w, G - 84], [w + 16, G - 44], [w + 32, G - 62], [w + 42, G, 1]]), [0.78, 0.18, 58]); c.restore();
      glow(c, w, G - 30, 330, [0.7, 0.18, 48], 0.75);
      fill(c, rect(0, G - 2, W, h), [0.25, 0.05, 30]); fill(c, rect(0, G - 2, W, 3), [0.55, 0.12, 48]);
      const two = [{ lean: 0, rest: 0 }, P].map((p, i) => { const x = i ? w + 150 : 150, q = smith(c, x, G, 296, p, P.load); return { ...q, x }; });
      two.forEach((q, i) => {
        const bad = q.falls, share = clamp(q.left), col = css(bad ? [0.72, 0.19, 28] : [0.86, 0.13, 175]);
        U.line(c, q.com[0], q.com[1], q.com[0], G + 6, col, 2.5, [6, 5]); U.circle(c, q.com[0], q.com[1], 8, '#fff', col, 3.5); U.circle(c, q.com[0], q.com[1], 2.5, col);
        for (const [f, v] of [['lf', share], ['rf', 1 - share]]) { const X = q.J[f][0], bw = 46; c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(X - bw / 2, G + 8, bw, 20, 4); c.fill(); c.fillStyle = col; c.globalAlpha = 0.5; c.beginPath(); c.roundRect(X - bw / 2, G + 8, Math.max(3, bw * v), 20, 4); c.fill(); c.globalAlpha = 1; U.text(c, `${Math.round(v * 100)}%`, X, G + 23, { align: 'center', size: 13, w: 700, color: '#fff' }); }
        U.text(c, i ? 'the body answers' : 'upright, like a mannequin', q.x, 24, { align: 'center', size: 13, w: 600, color: '#f3e6d8' });
      });
      grain(c, W, h, 0.07); vignette(c, W, h, 0.4);
    },
  });
})();
