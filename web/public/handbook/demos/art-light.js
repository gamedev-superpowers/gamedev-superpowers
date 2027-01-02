// Demos for the lessons on painted light.
// needs: artkit
(() => {
  const { U, Kit, define, range, toggle, select } = ArtKit, { clamp, lerp, css, INK } = U;
  // Same camera as Kit.sphere: world point -> screen, for labels.
  const seen = (w, h) => (p) => { const a = -0.15, cp = Math.cos(a), sp = Math.sin(a), d = [p[0], p[1] - 1.95, p[2] + 6.4], f = d[1] * sp + d[2] * cp, v = (2.75 * (d[1] * cp - d[2] * sp)) / f, u = (2.75 * d[0]) / f; return [((u / (w / h) + 1) / 2) * w, ((1 - v) / 2) * h]; };
  const dir = (a, e) => { const A = (a * Math.PI) / 180, E = (e * Math.PI) / 180; return [Math.sin(A) * Math.cos(E), Math.sin(E), -Math.cos(A) * Math.cos(E)]; };

  define('cast-shadows', {
    hint: 'Slide the shadow away from the ball and see it take off. Put it back, then turn off the contact shadow and watch the ball become a sticker.',
    h: 330, params: [range('g', 'Height above the ground', 0), toggle('ct', 'Contact shadow', true), range('s', 'Shadow softness', 0.3)],
    note: (P) => P.g > 0.1 ? 'Same ball, same place on the screen. The gap to its shadow says how high it floats.' : P.ct ? 'The thin dark line where they touch glues the ball to the ground.' : 'Without that line it is a sticker. It could be anywhere.',
    draw(c, S, P, W, h) {
      c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.86, 0.025, 235])], [0.42, css([0.9, 0.02, 80])], [0.43, css([0.78, 0.035, 75])], [1, css([0.85, 0.035, 75])]]); c.fillRect(0, 0, W, h); const x = 300, y = 165, r = 78, by = y + r + P.g * 66, bx = x + 48 + P.g * 60, bl = (3 + P.s * 20) * (1 + P.g), k = c.getTransform().a;
      c.save(); c.filter = `blur(${bl * k}px)`; c.fillStyle = css([0.4, 0.05, 280], 0.6 - 0.22 * P.g); c.beginPath(); c.ellipse(bx, by, r * 1.12, r * 0.27, 0.04, 0, 7); c.fill(); c.restore();
      if (P.ct) { c.save(); c.globalAlpha = clamp(1 - P.g * 6); c.filter = `blur(${3.5 * k}px)`; c.fillStyle = css([0.2, 0.05, 285], 0.95); c.beginPath(); c.ellipse(x + 4, y + r - 3, r * 0.52, 8, 0, 0, 7); c.fill(); c.restore(); }
      c.fillStyle = U.radial(c, x - 30, y - 36, 150, [[0, css([0.9, 0.09, 70])], [0.35, css([0.72, 0.16, 45])], [0.72, css([0.46, 0.13, 25])], [1, css([0.56, 0.11, 40])]]); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } });

  define('key-to-fill-ratio', {
    hint: 'Begin with the key alone. Bring the fill up slowly and stop just before it gets boring. Then add the rim and see the edge separate.',
    h: 350, params: [range('k', 'Key', 0.85), range('f', 'Fill', 0), range('r', 'Rim', 0)],
    note: (P) => { const a = P.k + P.f + 0.03, b = P.f + 0.03, q = a / b; return `Lit side to shadow side: about ${q > 20 ? 'more than 20' : q.toFixed(1)} to 1. ${q > 12 ? 'Hard drama. Half the subject is missing.' : q > 3.5 ? 'Cinema territory: form and mood together.' : q > 1.8 ? 'Friendly, like television.' : 'Flat, like a passport photo.'}${P.r > 0.3 ? ' The rim cuts it loose from the background.' : ''}`; },
    draw(c, S, P, W, h) { Kit.sphere(c, 0, 0, W, h, { az: -58, el: 38, key: P.k, amb: P.f * 0.95 + 0.02, bounce: 0.15 * P.k + P.f * 0.2, rim: P.r * 1.6, rimAz: 145, base: [0.55, 0.09, 30], ground: [0.32, 0.02, 280], back: [0.16, 0.02, 280], ambCol: [0.86, 0.03, 250], spec: 0.3 }); } });

  const DIRS = [['f', 'Front', 0, 25, 'Flat and honest. Flash photo, catalog, passport.'], ['tq', 'Three-quarter', -48, 38, 'The portrait default. The ball looks roundest here.'], ['s', 'Side', -90, 18, 'Half and half. Conflict, texture, drama.'], ['t', 'Top', -10, 82, 'Eyes in shadow. Interrogation, noon, judgment.'], ['u', 'Below', -20, -38, 'Campfire, horror, theater. We almost never see it outdoors.'], ['b', 'Behind', 160, 22, 'Silhouette and glow. Mystery, or a hero entrance.']];
  define('light-direction', {
    hint: 'Walk the light through the presets and give each an emotion before you read its label. Then find the angle where the ball looks roundest.',
    h: 350, params: [select('d', 'Preset', [...DIRS.map((q) => [q[0], q[1]]), ['x', 'Free']], 'f'), range('az', 'Free: angle', -48, -180, 180, 1, '°'), range('el', 'Free: height', 38, -45, 85, 1, '°')],
    note: (P) => P.d === 'x' ? 'Find the angle where the ball looks roundest. It is usually between 30 and 60 degrees off your own line of sight.' : DIRS.find((q) => q[0] === P.d)[4],
    draw(c, S, P, W, h) {
      const q = DIRS.find((z) => z[0] === P.d) || [0, 0, P.az, P.el], L = dir(q[2], q[3]); Kit.sphere(c, 0, 0, 390, h, { az: q[2], el: q[3], soft: 0.25, amb: 0.1, bounce: 0.2, rim: q[2] > 120 ? 1 : 0, rimAz: q[2], base: [0.8, 0.03, 70], ground: [0.45, 0.03, 260], back: [0.25, 0.03, 265] });
      // planar head: every plane has one normal, so light direction reads at once
      c.fillStyle = css([0.25, 0.03, 265]); c.fillRect(390, 0, 250, h); const X = 515, Y = 172, s = 118, V = { a: [0, -1.22, 0.1], b: [-0.55, -1.05, 0.25], c: [0.55, -1.05, 0.25], d: [-0.74, -0.45, 0.45], e: [0.74, -0.45, 0.45], f: [-0.36, -0.42, -0.42], g: [0.36, -0.42, -0.42], h: [0, -0.32, -0.42], i: [-0.17, 0.28, -0.5], j: [0.17, 0.28, -0.5], k: [0, 0.2, -0.95], l: [-0.66, 0.22, 0.2], m: [0.66, 0.22, 0.2], n: [-0.3, 0.98, -0.3], o: [0.3, 0.98, -0.3], p: [0, 1.06, -0.36], q: [-0.52, 0.72, 0.25], r: [0.52, 0.72, 0.25], s: [-0.4, -0.12, -0.24], t: [0.4, -0.12, -0.24], u: [-0.26, 0.6, -0.48], v: [0.26, 0.6, -0.48] };
      const F = ['a b f h', 'a h g c', 'b d f', 'c g e', 'f s i h', 'h j t g', 'h i k', 'h k j', 'i j k', 'd l s f', 'e g t m', 's l u i', 't j v m', 'i u v j', 'u n p o v', 'l q n u', 'm v o r'];
      for (const f of F) { const pts = f.split(' ').map((k) => V[k]), [a, b, d] = pts, e1 = b.map((z, i) => z - a[i]), e2 = d.map((z, i) => z - a[i]); let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const m = Math.hypot(...n) || 1; n = n.map((z) => z / m); if (n[2] > 0) n = n.map((z) => -z); const lit = clamp(n[0] * L[0] - n[1] * L[1] + n[2] * L[2]), v = U.toGamma(clamp(0.045 + lit * 0.72)); const col = css([0.15 + v * 0.78, 0.05, 55]); U.poly(c, pts.map((z) => [X + z[0] * s, Y + z[1] * s]), col, col, 0.8); }
    } });

  const SKY = { blue: [[0.82, 0.09, 250], 'Clear sky'], grey: [[0.86, 0, 0], 'Neutral'], violet: [[0.72, 0.12, 300], 'Dusk'], green: [[0.8, 0.1, 150], 'Forest'], warm: [[0.82, 0.1, 60], 'Warm'] };
  define('warm-light-cool-shadow', {
    hint: 'Change the color of the sky lamp and look only in the shadow. The lit side hardly moves. Then set both lamps neutral and feel how lifeless it gets.',
    h: 340, params: [select('s', 'Sky lamp', Object.entries(SKY).map(([k, v]) => [k, v[1]])), select('k', 'Sun', [['warm', 'Warm'], ['grey', 'Neutral'], ['cool', 'Cool']])],
    note: (P) => P.s === 'grey' && P.k === 'grey' ? 'Both neutral: correct values and no air in it at all.' : P.s === 'warm' && P.k === 'warm' ? 'Warm on warm: the temperature contrast is gone and it turns to toffee.' : P.k === 'cool' ? 'Cool light, and by comparison the shadows look warmer. Moonlight and shop windows do this.' : 'Look into the shadow on the ground. That color is the sky, not the ground.',
    draw(c, S, P, W, h) { Kit.sphere(c, 0, 0, W, h, { az: -60, el: 34, soft: 0.22, amb: 0.34, bounce: 0.28, base: [0.86, 0.02, 80], ground: [0.84, 0.015, 80], ambCol: SKY[P.s][0], keyCol: { warm: [0.93, 0.09, 72], grey: [0.93, 0, 0], cool: [0.93, 0.06, 235] }[P.k], back: U.mix(SKY[P.s][0], [0.6, 0, 0], 0.25), spec: 0.15 }); } });

})();
