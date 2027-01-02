// A boss gate that "looks off". Four steps lead from the facts in the picture to the change that fixes it.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const W = D.W, H = 384, TOP = 30, STEPS = ['1. Describe', '2. Analyze', '3. Interpret', '4. Judge', 'After the fix'];
  const SAY = [
    { head: 'What is there?', line: 'Only what you can point at. No opinion yet.' },
    { head: 'How is it arranged?', line: 'Same gaps, same sizes. The brightest spot is in a corner.' },
    { head: 'What does that do to you?', line: 'It feels calm and friendly, like a pet in its basket.' },
    { head: 'Does that serve the goal?', line: 'No. The goal is fear. So: sharper, uneven, light on the boss.' },
    { head: 'Goal: the player should be afraid', line: 'Points, uneven gaps, and the light is on its eyes.' },
  ];
  // f runs from the picture as it was (0) to the picture after the fix (1).
  const mixed = (a, b, f) => css(U.mix(a, b, f));
  function pillar(c, x, w, f, k, near) {
    const col = mixed(near ? [0.38, 0.05, 130] : [0.55, 0.06, 130], near ? [0.13, 0.03, 290] : [0.27, 0.06, 320], f), lit = mixed(near ? [0.46, 0.055, 125] : [0.63, 0.06, 125], near ? [0.19, 0.05, 330] : [0.38, 0.1, 340], f), tall = lerp(190, [236, 168, 262, 204, 246][k], f), y = 322;
    const lean = f * [14, -8, -4, 9, -15][k], top = y - tall, sharp = f * 52;
    c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2 + lean * 0.7, top + w * 0.42 + sharp * 0.5); c.bezierCurveTo(x - w / 2 + lean * 0.8, lerp(top - w * 0.24, top + 10, f), x + lean - w * lerp(0.28, 0.06, f), top - sharp * 0.7, x + lean, top - sharp * 0.8 + (1 - f) * -w * 0.02); c.bezierCurveTo(x + lean + w * lerp(0.28, 0.1, f), top - sharp * 0.6, x + w / 2 + lean * 0.8, lerp(top - w * 0.24, top + 24, f), x + w / 2 + lean * 0.7, top + w * 0.42 + sharp * 0.7); c.lineTo(x + w / 2, y); c.closePath(); c.fillStyle = col; c.fill();
    c.save(); c.clip(); c.fillStyle = lit; c.fillRect(x - w / 2 - 20, 0, w * 0.34 + 20 + lean * 0.5, H); c.restore();
  }
  function boss(c, f, t) {
    const X = 330, Y = 322, breathe = Math.sin(t * 1.7) * 2, skin = [lerp(0.68, 0.27, f), lerp(0.13, 0.08, f), lerp(138, 318, f)], low = [lerp(0.82, 0.34, f), lerp(0.1, 0.11, f), lerp(118, 345, f)];
    const q = (a, b) => [X + lerp(a[0], b[0], f), Y + lerp(a[1], b[1], f) - breathe * (Math.abs(a[1]) / 130)];
    // crest: round warts turn into spines
    for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5, a = [u * 176, -124 + u * u * 190]; const p = q(a, [u * 214 + 14, -126 + Math.abs(u) * 96 - [0, 16, -4, 26, 6, 18, -6][i]]), r = 13, tip = [p[0] + u * 88 * f, p[1] - 62 * f * [0.6, 1.1, 0.8, 1.35, 0.7, 1.15, 0.5][i]]; c.fillStyle = css([skin[0] - 0.08, skin[1], skin[2]]); c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill(); if (f > 0.02) U.poly(c, [[p[0] - r, p[1] + 3], tip, [p[0] + r, p[1] + 3]], css([skin[0] - 0.06, skin[1], skin[2]])); }
    const body = [q([-120, -4], [-150, -2]), q([-130, -50], [-128, -66]), q([-92, -104], [-96, -92]), q([-40, -132], [-46, -134]), q([0, -136], [6, -142]), q([40, -132], [60, -126]), q([92, -104], [102, -92]), q([130, -50], [134, -58]), q([120, -4], [156, -2])];
    U.spline(c, body, { fill: U.grad(c, X - 130, Y - 130, X + 130, Y, [[0, css([skin[0] + 0.07, skin[1], skin[2]])], [0.6, css(skin)], [1, css([skin[0] - 0.1, skin[1], skin[2]])]]), tension: lerp(0.52, 0.22, f) });
    U.spline(c, [q([-82, -4], [-76, -2]), q([-76, -44], [-60, -34]), q([0, -62], [0, -44]), q([76, -44], [66, -34]), q([82, -4], [80, -2])], { fill: css(low), tension: lerp(0.5, 0.2, f) });
    // legs
    for (const s of [-1, 1]) { const foot = [q([s * 104, -2], [s * 142, 0]), q([s * 78, -18], [s * 104, -44]), q([s * 110, -44], [s * 128, -84]), q([s * 146, -20], [s * 176, -6]), q([s * 140, 2], [s * 190, 4])]; U.spline(c, foot, { fill: css([skin[0] - (s > 0 ? 0.1 : 0.02), skin[1], skin[2]]), tension: lerp(0.5, 0.2, f) }); for (let k = -1; k <= 1; k++) { const p = q([s * 124 + k * 15, 1], [s * 168 + k * 17, 2]); if (f > 0.05) U.poly(c, [[p[0] - 6, p[1] - 5], [p[0] + s * 12 * f, p[1] + 9 * f], [p[0] + 6, p[1] - 5]], css([0.86, 0.04, 80])); else U.circle(c, p[0], p[1] - 1, 7, css([skin[0] - 0.03, skin[1], skin[2]])); } }
    // mouth
    const m = [q([-62, -70], [-88, -58]), q([0, -50], [0, -76]), q([62, -70], [92, -58])], open = f * 30; c.beginPath(); c.moveTo(...m[0]); c.quadraticCurveTo(m[1][0], m[1][1] * 2 - (m[0][1] + m[2][1]) / 2 - 0, ...m[2]); c.quadraticCurveTo(X, m[0][1] + open * 1.9 + (1 - f) * 34, ...m[0]); c.fillStyle = mixed([0.5, 0.12, 25], [0.15, 0.06, 15], f); c.fill();
    if (f > 0.05) { c.save(); c.clip(); for (let i = 0; i < 9; i++) { const u = i / 8, x = lerp(m[0][0] + 6, m[2][0] - 6, u), up = lerp(m[0][1], m[2][1], u) - 16 * Math.sin(u * 3.14) * 1.2; U.poly(c, [[x - 9, up - 8], [x + 9, up - 8], [x + (i % 2) * 3, up + (i % 3 ? 20 : 31) * f]], css([0.93, 0.035, 85])); } c.restore(); }
    // eyes: round and apart, then narrow and glowing
    for (const s of [-1, 1]) { const p = q([s * 52, -116], [s * 44, -104]), R = lerp(24, 20, f); if (f > 0.1) { c.fillStyle = U.radial(c, p[0], p[1], 78, [[0, css([0.85, 0.17, 80], 0.6 * f)], [1, css([0.8, 0.17, 70], 0)]]); c.fillRect(p[0] - 80, p[1] - 80, 160, 160); } U.circle(c, p[0], p[1], R + 6 * (1 - f), css([skin[0] + 0.02, skin[1], skin[2]])); c.save(); c.beginPath(); for (let k = 0; k <= 40; k++) { const a = (k / 40) * Math.PI * 2, u = Math.cos(a) * s, v = Math.sin(a); c.lineTo(p[0] + Math.cos(a) * R, p[1] + lerp(v * R, v < 0 ? -2 - 10 * (u + 0.2) * (1 - u * u * 0.3) : v * R * 0.62 - 3 * u, f)); } c.closePath(); c.fillStyle = mixed([0.98, 0.01, 95], [0.92, 0.17, 98], f); c.fill(); c.clip(); c.fillStyle = '#16121c'; c.beginPath(); c.ellipse(p[0] - s * 2, p[1] - 1, lerp(11, 3.6, f), lerp(12, 16, f), 0, 0, 7); c.fill(); if (f < 0.6) { c.globalAlpha = 1 - f / 0.6; U.circle(c, p[0] - 6, p[1] - 6, 4, '#fff'); } c.restore(); }
  }
  function scene(c, f, t) {
    const back = U.radial(c, lerp(560, 330, f), lerp(70, 196, f), 420, [[0, mixed([0.95, 0.06, 105], [0.63, 0.19, 35], f)], [lerp(0.25, 0.42, f), mixed([0.84, 0.075, 120], [0.37, 0.13, 20], f)], [1, mixed([0.7, 0.07, 140], [0.13, 0.05, 320], f)]]); c.fillStyle = back; c.fillRect(0, 0, W, H);
    U.circle(c, 560, 76, lerp(27, 1, f), css([0.99, 0.03, 100], 1 - f));
    const xs = [90, 205, 320, 435, 550].map((x, k) => lerp(x, [56, 158, 348, 524, 598][k], f)); xs.forEach((x, k) => pillar(c, x, lerp(64, [70, 40, 46, 84, 44][k], f), f, k, false));
    c.fillStyle = mixed([0.6, 0.07, 128], [0.2, 0.05, 330], f); c.beginPath(); c.moveTo(0, 314); c.quadraticCurveTo(320, 302, W, 314); c.lineTo(W, H); c.lineTo(0, H); c.fill(); c.fillStyle = css([0.1, 0.04, 320], 0.3 + f * 0.25); c.beginPath(); c.ellipse(334, 324, 176, 11, 0, 0, 7); c.fill();
    boss(c, f, t);
    for (const [x, w, k] of [[-6, 76, 1], [648, 84, 3]]) pillar(c, x, w, f, k, true);
    // the player, for scale
    c.save(); c.translate(128, 344); U.line(c, 14, -14, 30, -32, css([0.93, 0.02, 230]), 3.2); c.fillStyle = mixed([0.42, 0.1, 255], [0.62, 0.11, 235], f); c.beginPath(); c.roundRect(-8, -24, 17, 24, 6); c.fill(); U.circle(c, 1, -31, 8, css([0.84, 0.07, 65])); c.fillStyle = mixed([0.32, 0.06, 40], [0.5, 0.1, 40], f); c.beginPath(); c.arc(1, -33, 8.4, Math.PI, 0); c.fill(); c.restore();
  }
  function pins(c, step, a) {
    c.save(); c.globalAlpha = a; const pin = (x, y, s, o = {}) => U.tag(c, s, x, y, { align: 'center', size: 12.5, ...o });
    if (step === 0) { pin(330, 156, 'round head, round eyes'); pin(330, 300, 'a mouth that curves up'); pin(205, 116, 'round pillars'); pin(556, 122, 'a bright sun'); pin(140, 372, 'a small player'); }
    if (step === 1) { const xs = [90, 205, 320, 435, 550]; for (let i = 0; i < 4; i++) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(xs[i], 106); c.lineTo(xs[i], 118); c.moveTo(xs[i], 112); c.lineTo(xs[i + 1], 112); c.moveTo(xs[i + 1], 106); c.lineTo(xs[i + 1], 118); c.stroke(); U.text(c, 'same', (xs[i] + xs[i + 1]) / 2, 102, { align: 'center', size: 13, color: '#1d2a20', w: 700 }); } c.setLineDash([7, 6]); U.circle(c, 560, 76, 40, null, '#1d2a20', 2.5); c.setLineDash([]); pin(540, 142, 'brightest, and not the boss'); pin(330, 340, 'every edge is a soft curve'); }
    if (step === 2) { pin(330, 150, 'calm'); pin(214, 250, 'friendly'); pin(470, 250, 'slow'); }
    if (step === 3) { pin(330, 150, 'round → pointed'); pin(214, 100, 'even gaps → uneven'); pin(540, 142, 'light → on the eyes'); }
    c.restore();
  }

  define('describe-before-you-judge', {
    h: H,
    hint: 'The note said "the boss looks off". Say what is there before you agree. Then go through the steps one by one. The fix at the end changes only what the first two steps found.',
    params: [{ k: 's', label: 'Step', type: 'select', options: STEPS, v: STEPS[0] }],
    init: () => ({ t: 0, f: 0, step: 0, a: 0, last: '' }),
    update(S, dt, P, I) {
      S.t += dt; const want = STEPS.indexOf(P.s); if (S.last !== P.s) { S.last = P.s; S.hold = S.t; }
      const now = I.auto && !want && S.t - S.hold > 0 ? Math.floor((S.t - S.hold) / 3.6) % 5 : want;
      if (now !== S.step) { S.step = now; S.a = 0; } S.a = Math.min(1, S.a + dt * 3); const to = S.step === 4 ? 1 : 0; S.f += clamp(to - S.f, -dt * 1.6, dt * 1.1);
    },
    draw(c, S) {
      const f = U.smooth(0, 1, S.f), say = SAY[S.step]; scene(c, f, S.t); if (S.step < 4 && S.f < 0.05) pins(c, S.step, S.a);
      c.fillStyle = D.C.bg; c.fillRect(0, 0, W, TOP + 22); D.text(c, `${S.step < 4 ? `${STEPS[S.step]}: ` : ''}${say.head}`, 14, 21, D.C.ink, 14); D.text(c, say.line, 14, 41, S.step === 4 ? D.C.good : D.C.mute, 12.5);
      STEPS.forEach((_, i) => D.circle(c, W - 20 - (4 - i) * 16, 18, 4, i === S.step ? D.C.ink : D.C.line)); D.captions = [];
    },
  });
})();
