// One request, answered three times. Everything the words do not name is drawn by lot. Every word that names a property
// takes one thing out of the lottery.
// needs: illus
(() => {
  const { U, define, range, toggle } = ArtKit, { css, mix, lerp } = U;
  const { curve, oval, rect, form, fill, inside, glow, grain, vignette } = Illus;
  const PAL = [[[0.72, 0.1, 75], [0.45, 0.1, 40]], [[0.62, 0.08, 210], [0.33, 0.07, 240]], [[0.66, 0.13, 340], [0.34, 0.12, 300]], [[0.78, 0.08, 135], [0.42, 0.08, 165]], [[0.5, 0.15, 25], [0.22, 0.09, 15]], [[0.9, 0.03, 230], [0.66, 0.05, 250]]];
  // cam 0 low .. 1 high, side of the light -1 | 1, hard 0..1, near 0..1 dark foreground, man: height as a share of the picture, pal
  const lot = (seed) => { const R = U.rng(seed * 7919 + 13); for (let i = 0; i < 4; i++) R(); return { cam: R(), side: R() > 0.5 ? 1 : -1, hard: R() * 0.8, near: R() > 0.6 ? R() : 0, man: 0.14 + R() * 0.5, mx: 0.2 + R() * 0.6, pal: Math.floor(R() * 6) }; };
  function gate(c, w, h, q) {
    const [hi, lo] = PAL[q.pal], stone = mix(lo, [0.45, 0.03, 60], 0.35), dark = mix(lo, [0.1, 0.03, 270], 0.68), lit = mix(hi, [0.95, 0.05, 85], 0.4), G = h * lerp(0.9, 0.55, q.cam), k = h / 170, cx = w * 0.5, tall = lerp(1.22, 0.62, q.cam) * h;
    c.fillStyle = U.grad(c, 0, 0, 0, G, [[0, css(lo)], [1, css(hi)]]); c.fillRect(0, 0, w, h); glow(c, cx + q.side * w * 0.42, h * 0.12, h * 0.9, lit, 0.3 + q.hard * 0.45);
    for (let i = 0; i < 4; i++) { const x = w * (0.08 + i * 0.28), t = G - h * (0.3 + U.hash(i, 2) * 0.24); fill(c, curve([[x - 34 * k, G + 4, 1], [x - 15 * k, t + 14, 1], [x, t, 1], [x + 18 * k, t + 20, 1], [x + 36 * k, G + 4, 1]]), mix(hi, lo, 0.45)); }
    // two stone giants and the door between them. Lines lean together when the camera is low.
    const lean = lerp(0.2, -0.05, q.cam), S = { shade: mix(stone, dark, 0.35 + 0.65 * q.hard), dx: q.side * (5 + q.hard * 9) * k, dy: -2 * k }; const Y = (t) => G - t * tall, X = (x, t) => cx + x * k * (1 - lean * t);
    form(c, curve([[X(-52, 0), Y(0), 1], [X(-52, 0.55), Y(0.55)], [X(0, 0.86), Y(0.84)], [X(52, 0.55), Y(0.55)], [X(52, 0), Y(0), 1]]), mix(stone, hi, 0.12), S); const door = curve([[X(-35, 0), Y(0), 1], [X(-35, 0.5), Y(0.5)], [X(0, 0.73), Y(0.72)], [X(35, 0.5), Y(0.5)], [X(35, 0), Y(0), 1]]); fill(c, door, dark); inside(c, door, () => { fill(c, rect(X(0, 0) - 1.2 * k, 0, 2.4 * k, h), mix(lit, dark, 0.15)); for (const t of [0.18, 0.4]) fill(c, rect(0, Y(t), w, 2 * k), mix(dark, lit, 0.2)); }); glow(c, cx, Y(0.2), 54 * k, lit, 0.55);
    for (const d of [-1, 1]) { const V = (x, t) => [X(d * x, t), Y(t)]; form(c, curve([[...V(56, 0), 1], V(58, 0.3), V(54, 0.62), V(62, 0.72), V(74, 0.74), V(92, 0.72), V(101, 0.6), V(98, 0.3), [...V(102, 0), 1]]), stone, S); form(c, curve([V(66, 0.72), V(66, 0.86), V(78, 0.94), V(90, 0.86), V(90, 0.72), V(78, 0.7)]), stone, S); fill(c, curve([V(70, 0.83), V(78, 0.8), V(86, 0.83), V(78, 0.785)]), dark); form(c, curve([[...V(60, 0.5), 1], V(70, 0.46), V(80, 0.5), [...V(81, 0.02), 1], [...V(74, 0), 1], [...V(67, 0.02), 1]], { t: 0.4 }), mix(stone, hi, 0.2), S); }
    c.fillStyle = U.grad(c, 0, G, 0, h, [[0, css(mix(stone, hi, 0.25))], [1, css(mix(dark, stone, 0.35))]]); c.fillRect(0, G - 1, w, h - G + 2); for (let i = 0; i < 5; i++) { const y = G + (h - G) * ((i + 0.5) / 5) ** 1.6; fill(c, rect(0, y, w, 1 * k), dark, 0.35); } U.poly(c, [[cx - 7 * k, G], [cx + 7 * k, G], [cx + q.side * -26 * k + 24 * k, h], [cx + q.side * -26 * k - 24 * k, h]], css(lit, 0.28));
    const H = q.man * h, mx = w * q.mx, my = Math.min(h * 0.985, G + (h - G) * 0.55 + H * 0.06), m = mix(dark, [0.07, 0.02, 270], 0.5); c.fillStyle = css([0.06, 0.02, 270], 0.5); c.beginPath(); c.ellipse(mx - q.side * H * 0.22, my, H * 0.34, H * 0.035, 0, 0, 7); c.fill();
    form(c, curve([[mx - H * 0.1, my - H * 0.82], [mx + H * 0.1, my - H * 0.82], [mx + H * 0.17, my - H * 0.45], [mx + H * 0.24, my - H * 0.03, 1], [mx, my - H * 0.08], [mx - H * 0.24, my - H * 0.03, 1], [mx - H * 0.17, my - H * 0.45]]), [0.52, 0.18, 28], { shade: [0.3, 0.13, 20], dx: q.side * H * 0.09, dy: 0 }); form(c, oval(mx, my - H * 0.9, H * 0.085, H * 0.1), [0.72, 0.03, 240], { shade: m, dx: q.side * H * 0.05 }); U.line(c, mx + H * 0.23, my, mx + H * 0.2, my - H * 1.12, css(m), Math.max(1, H * 0.03)); U.poly(c, [[mx + H * 0.2, my - H * 1.24], [mx + H * 0.235, my - H * 1.1], [mx + H * 0.165, my - H * 1.1]], css(lit));
    if (q.near > 0.05) { const n = [0.07, 0.025, 275]; fill(c, curve([[-9, h + 9, 1], [-9, h * 0.2], [w * 0.07, h * 0.16], [w * 0.1, h * 0.5], [w * 0.16, h * 0.82], [w * 0.32, h * 0.93], [w * 0.5, h + 9, 1]]), n, 0.6 + q.near * 0.4); fill(c, curve([[w + 9, h + 9, 1], [w + 9, h * 0.44], [w * 0.95, h * 0.5], [w * 0.9, h * 0.84], [w * 0.78, h + 9, 1]]), n, 0.6 + q.near * 0.4); }
    grain(c, w, h, 0.09); vignette(c, w, h, 0.35);
  }
  const WORD = { cam: ['camera at knee height', { cam: 0.04 }], light: ['one hard light from the left', { side: -1, hard: 1 }], near: ['dark foreground', { near: 1 }], small: ['the knight a seventh of the height', { man: 0.145, mx: 0.42 }], color: ['cold blue stone', { pal: 1 }] };
  define('directing-with-words', {
    hint: 'Ask again a few times. The upper row changes everything each time. Below, switch a word off and see what starts to wander.',
    h: 384, fidelity: 'model', modelNote: 'The artist here is a dice roll over seven properties. People and image tools also have habits, and no tool follows every word.',
    params: [range('ask', 'Ask again', 3, 1, 20, 1), toggle('cam', 'Name the camera', true), toggle('light', 'Name the light', true), toggle('near', 'Name the foreground', true), toggle('small', 'Name the size', true), toggle('color', 'Name the color', true)],
    note: (P) => { const off = Object.keys(WORD).filter((k) => !P[k]); return off.length === 5 ? 'Nothing is named, so the lower row is a lottery too.' : off.length ? `Not named, so drawn by lot: ${off.map((k) => ({ cam: 'the camera', light: 'the light', near: 'the foreground', small: 'the size of the knight', color: 'the color' })[k]).join(', ')}.` : 'Five properties are named, so three answers are one picture. Now you can judge it and change one word.'; },
    draw(c, S, P, W, h) {
      c.fillStyle = css([0.2, 0.02, 260]); c.fillRect(0, 0, W, h); const w = 200, t = 126, named = Object.keys(WORD).filter((k) => P[k]);
      [0, 1].forEach((r) => { const y = 32 + r * 186; for (let i = 0; i < 3; i++) { let q = lot(P.ask * 3 + i + r * 400); if (r) for (const k of named) q = { ...q, ...WORD[k][1] }; c.save(); c.translate(12 + i * 208, y); c.beginPath(); c.roundRect(0, 0, w, t, 4); c.clip(); gate(c, w, t, q); c.restore(); } });
      U.text(c, '"Make it more epic."', 14, 21, { size: 15, w: 700 }); const words = named.map((k) => WORD[k][0]), a = words.slice(0, 2).join(', '), b = words.slice(2).join(', '); U.text(c, words.length ? `"${a}${b ? ',' : '."'}` : '"Make it more epic."', 14, 186, { size: 15, w: 700, color: css([0.86, 0.12, 160]) }); if (b) U.text(c, `${b}."`, 14, 206, { size: 15, w: 700, color: css([0.86, 0.12, 160]) });
      U.text(c, 'three answers to each request', W - 14, h - 12, { align: 'right', size: 12.5, color: '#a9a8b4' }); U.text(c, `asked ${P.ask} ${P.ask > 1 ? 'times' : 'time'}`, 14, h - 12, { size: 12.5, color: '#a9a8b4' });
    },
  });
})();
