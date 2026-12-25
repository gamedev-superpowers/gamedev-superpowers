// Demos for the composition lessons.
// needs: artkit
(() => {
  const { U, Kit, define, range, toggle, select } = ArtKit, { clamp, lerp, css, INK } = U;


  define('visual-hierarchy', {
    asDrawn: true,
    hint: 'Slide hierarchy from flat to strong. Say what you read first at each stop. At zero you have to read everything to find out what it is about.',
    h: 400, params: [range('g', 'Hierarchy', 0)],
    note: (P) => P.g < 0.25 ? 'Five lines, all equally loud. You must read all of it to learn what it is.' : P.g > 0.75 ? 'Title, then date, then the rest. You could read this from a moving tram.' : 'An order begins to appear.',
    draw(c, S, P, W, h) { c.fillStyle = INK.bg; c.fillRect(0, 0, W, h); c.save(); c.translate(180, 12); c.beginPath(); c.rect(0, 0, 280, h - 24); c.clip(); Kit.poster(c, 280, h - 24, { hierarchy: P.g }); c.restore(); } });

  define('balance', {
    hint: 'Drag the shapes around. The needle shows the measured center of weight. Find three different arrangements that balance, and pick the one you would hang on your wall.',
    h: 350, pointer: true, params: [toggle('g', 'Show the center of weight', true)],
    init: () => ({ s: [{ x: 210, y: 170, r: 74, L: 0.32, C: 0.07, h: 265, k: 0 }, { x: 330, y: 90, r: 30, L: 0.62, C: 0.2, h: 32, k: 1 }, { x: 120, y: 90, r: 20, L: 0.8, C: 0.14, h: 80, k: 2 }, { x: 300, y: 220, r: 40, L: 0.72, C: 0.05, h: 200, k: 1 }], on: null }),
    note: (P, S) => Math.abs(S.off) < 0.045 ? 'Balanced. Is it also interesting? Small things far out can hold big things near the middle.' : `Leaning ${S.off < 0 ? 'left' : 'right'}. Drag a shape to answer it.`,
    draw(c, S, P, W, h, I) {
      const m = I.mouse; if (m.clicked) S.on = [...S.s].reverse().find((q) => Math.hypot(q.x - m.x, q.y - m.y) < q.r * 1.15) || null; if (!m.down) S.on = null; if (S.on) { S.on.x = clamp(m.x, 20, W - 20); S.on.y = clamp(m.y, 16, 276); }
      c.fillStyle = css([0.93, 0.025, 85]); c.fillRect(0, 0, W, 292); c.fillStyle = INK.bg; c.fillRect(0, 292, W, 58); let t = 0, mx = 0;
      for (const q of S.s) { const w = q.r * q.r * (0.93 - q.L + q.C * 1.6); t += w; mx += w * (q.x - W / 2); const col = css([q.L, q.C, q.h]); if (q.k === 0) { c.save(); c.translate(q.x, q.y); c.rotate(-0.2); c.fillStyle = col; c.fillRect(-q.r, -q.r * 0.8, q.r * 2, q.r * 1.6); c.restore(); } else if (q.k === 1) U.circle(c, q.x, q.y, q.r, col); else U.poly(c, [[q.x, q.y - q.r * 1.3], [q.x + q.r * 1.3, q.y + q.r], [q.x - q.r * 1.3, q.y + q.r]], col); }
      S.off = mx / t / (W / 2); const a = clamp(S.off * 0.9, -0.35, 0.35); if (P.g) { c.save(); c.translate(W / 2, 318); c.rotate(a); c.fillStyle = '#d8d8d8'; c.fillRect(-230, -3, 460, 6); U.circle(c, S.off * 230, -10, 8, INK.mark); c.restore(); U.poly(c, [[W / 2, 321], [W / 2 - 13, 344], [W / 2 + 13, 344]], '#d8d8d8'); U.line(c, W / 2, 0, W / 2, 292, 'rgba(0,0,0,.18)', 1, [4, 5]); }
    } });

  define('thirds-and-golden-ratio', {
    hint: 'Drag the subject anywhere and compare with the grid overlays. Find a spot off every grid that still works, and ask what makes it work.',
    h: 350, pointer: true, params: [select('g', 'Overlay', [['t', 'Thirds'], ['p', 'Golden ratio'], ['c', 'Center lines'], ['n', 'None']])], init: () => ({ x: 0.66 }),
    note: (P, S) => { const n = Math.min(Math.abs(S.x - 1 / 3), Math.abs(S.x - 2 / 3)), g = Math.min(Math.abs(S.x - 0.382), Math.abs(S.x - 0.618)), d = Math.abs(S.x - 0.5); return `${d < 0.03 ? 'Dead center: calm, formal, a portrait of a house.' : n < 0.02 ? 'On a third.' : g < 0.02 ? 'On the golden section. It is 5 percent away from the third. Can you feel that?' : S.x < 0.15 || S.x > 0.85 ? 'Close to the edge: tense, lonely, about to leave.' : 'On no famous line at all. Does it work anyway?'} Drag the house.`; },
    draw(c, S, P, W, h, I) { if (I.mouse.down) S.x = clamp(I.mouse.x / W, 0.05, 0.95); Kit.landscape(c, W, h, { pal: 'moss', seed: 22, fx: S.x, person: true, vary: 0.6 }); const q = { t: [1 / 3, 2 / 3], p: [0.382, 0.618], c: [0.5], n: [] }[P.g]; for (const t of q) { U.line(c, t * W, 0, t * W, h, 'rgba(255,255,255,.85)', 1.3); U.line(c, 0, t * h, W, t * h, 'rgba(255,255,255,.85)', 1.3); } } });

  define('leading-lines', {
    hint: 'Bend the lines toward the subject and away from it. When they point elsewhere, notice how your eye leaves even though the subject is still bright.',
    h: 340, params: [range('t', 'Lines: away to toward', 0.1), toggle('f', 'Show the flow')],
    note: (P) => P.t < 0.35 ? 'Path, fence and wires all leave on the right. So do you.' : P.t > 0.75 ? 'Path, fence and wires deliver you to the door.' : 'The lines have not made up their mind.',
    draw(c, S, P, W, h) {
      c.fillStyle = U.grad(c, 0, 0, 0, 170, [[0, css([0.72, 0.07, 245])], [1, css([0.93, 0.05, 80])]]); c.fillRect(0, 0, W, h); c.fillStyle = U.grad(c, 0, 150, 0, h, [[0, css([0.72, 0.07, 125])], [1, css([0.5, 0.1, 140])]]); c.fillRect(0, 150, W, h);
      const T = [lerp(655, 212, P.t), lerp(168, 158, P.t)], hx = 200, hy = 160;
      const q = (x, y, w0, w1, col) => { const n = 24, a = [], b = [], c0 = [lerp(300, 330, P.t), 235]; for (let i = 0; i <= n; i++) { const t = i / n, X = (1 - t) ** 2 * x + 2 * t * (1 - t) * c0[0] + t * t * T[0], Y = (1 - t) ** 2 * y + 2 * t * (1 - t) * c0[1] + t * t * T[1], w = lerp(w0, w1, t ** 0.7); a.push([X - w, Y]); b.unshift([X + w, Y]); } U.poly(c, [...a, ...b], col); };
      q(330, 345, 95, 3, css([0.86, 0.05, 75]));
      for (const off of [-1, 1]) for (let i = 0; i < 9; i++) { const t = (i / 9) ** 0.72, bx = 330 + off * 150, X = lerp(bx, T[0] + off * 6, t), Y = lerp(345, T[1], t), s = lerp(66, 5, t); U.line(c, X, Y, X, Y - s, css([0.35, 0.05, 50]), lerp(7, 1.2, t)); if (i) { const p = ((i - 1) / 9) ** 0.72; U.line(c, lerp(bx, T[0] + off * 6, p), lerp(345, T[1], p) - lerp(66, 5, p) * 0.75, X, Y - s * 0.75, css([0.35, 0.05, 50]), lerp(5, 1, t)); } }
      for (let i = 0; i < 3; i++) U.line(c, 640 - P.t * 0, lerp(60 - i * 18, 4 + i * 17, P.t), lerp(0, hx + 16, P.t), lerp(6 + i * 14, hy - 44, P.t), css([0.3, 0.03, 270]), 1.6);
      U.poly(c, [[hx - 26, hy], [hx - 26, hy - 28], [hx, hy - 50], [hx + 26, hy - 28], [hx + 26, hy]], css([0.96, 0.02, 90])); U.poly(c, [[hx - 34, hy - 23], [hx, hy - 55], [hx + 34, hy - 23], [hx + 26, hy - 23], [hx, hy - 45], [hx - 26, hy - 23]], css([0.5, 0.17, 30])); c.fillStyle = css([0.45, 0.14, 30]); c.fillRect(hx + 3, hy - 19, 11, 19);
      if (P.f) { U.arrow(c, 330, 320, lerp(480, 262, P.t), lerp(205, 210, P.t), INK.mark, 4); U.arrow(c, lerp(470, 262, P.t), lerp(202, 205, P.t), T[0] - (P.t < 0.5 ? 25 : -14), T[1] + 8, INK.mark, 4); }
    } });


  define('negative-space', {
    hint: 'Slide the amount of space around the object. Name the price of the product at each stop. Same object, different shop.',
    h: 380, params: [range('s', 'Space around it', 0)],
    note: (P) => P.s < 0.2 ? 'A discount leaflet. You would guess 9.99.' : P.s < 0.55 ? 'A decent shop. Perhaps 40.' : P.s < 0.85 ? 'A design store. 120, and it comes in a box.' : 'A museum. There is no price tag and you are afraid to ask.',
    draw(c, S, P, W, h) { const s = P.s, z = lerp(1.62, 0.55, s); c.fillStyle = css([lerp(0.9, 0.93, s), lerp(0.09, 0.012, s), 88]); c.fillRect(0, 0, W, h); if (s < 0.5) { c.globalAlpha = clamp(1 - s * 2.4); const R = U.rng(3); ['NEW!', '-40%', 'TODAY', '2 for 1'].forEach((t, i) => { const x = [90, 548, 96, 540][i], y = [70, 84, 300, 292][i]; c.save(); c.translate(x, y); c.rotate((R() - 0.5) * 0.5); U.circle(c, 0, 0, 56, css([[0.58, 0.22, 28], [0.5, 0.17, 262], [0.55, 0.15, 145], [0.6, 0.22, 350]][i])); U.text(c, t, 0, 8, { align: 'center', size: 25, w: 800, color: '#fff', display: true }); c.restore(); }); c.globalAlpha = 1; }
      const x = lerp(320, 420, s), y = lerp(200, 218, s), g = css([0.42, 0.085, 200]), g2 = css([0.3, 0.07, 205]), g3 = css([0.62, 0.09, 195]); c.save(); c.translate(x, y); c.scale(z, z); c.save(); c.filter = `blur(${7 * z * c.getTransform().a / z * 0.6}px)`; c.fillStyle = 'rgba(60,40,20,.35)'; c.beginPath(); c.ellipse(12, 100, 66, 11, 0, 0, 7); c.fill(); c.restore(); U.spline(c, [[-17, -96], [-15, -58], [-52, -6], [-54, 50], [-32, 98], [32, 98], [54, 50], [52, -6], [15, -58], [17, -96]], { fill: U.grad(c, -55, 0, 55, 0, [[0, g], [0.28, g3], [0.5, g], [1, g2]]), tension: 0.45 }); c.fillStyle = g2; c.beginPath(); c.ellipse(0, -96, 18, 5, 0, 0, 7); c.fill(); c.restore(); } });

  define('rhythm-and-variation', {
    hint: 'Move from even to varied spacing. Even looks planted, varied looks grown. Then push it too far and it turns to noise.',
    h: 320, params: [range('v', 'Variation', 0)],
    note: (P) => P.v < 0.15 ? 'A plantation. Or a barcode.' : P.v < 0.75 ? 'A forest edge: groups, gaps, one tall one. You could follow it with your finger.' : 'Now nothing repeats any more, so there is no rhythm to vary.',
    draw(c, S, P, W, h) { const R = U.rng(21), n = 13, v = P.v; c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.86, 0.05, 210])], [1, css([0.95, 0.035, 90])]]); c.fillRect(0, 0, W, h); const good = [40, 78, 98, 190, 232, 246, 268, 292, 392, 470, 494, 580, 604], sz = [0.7, 1.05, 0.6, 0.5, 1, 1.75, 1.2, 0.65, 0.42, 0.85, 1.25, 0.95, 0.5]; const a = clamp(v / 0.6), b = clamp((v - 0.65) / 0.35); for (let i = 0; i < n; i++) { const ev = 44 + i * 46, x = lerp(lerp(ev, good[i], a), R() * W, b), s = 118 * lerp(lerp(1, sz[i], a), 0.3 + R() * 2.4, b), lean = b * (R() - 0.5) * 1.6; c.save(); c.translate(x, 285 + b * (R() - 0.5) * 120); c.rotate(lean); Kit.conifer(c, 0, 0, s, css([lerp(0.36, 0.3 + R() * 0.4, b), 0.07, lerp(165, 165 + (R() - 0.5) * 300, b)])); c.restore(); } c.fillStyle = css([0.3, 0.055, 160]); c.fillRect(0, 283, W, h); } });

  define('gestalt-grouping', {
    hint: 'Use the switches to make the same dots form rows, columns or two teams. You will see the groups before you can decide to.',
    h: 330, params: [select('p', 'Proximity', [['n', 'even'], ['r', 'rows'], ['c', 'columns']]), toggle('s', 'Similarity: two colors'), toggle('b', 'Common region: boxes'), toggle('l', 'Connection: lines')],
    note: (P) => P.l ? 'Lines beat everything. Connected things are one thing.' : P.b ? 'A box makes a group, even against distance and color.' : P.s ? 'Two teams, although nobody moved.' : P.p === 'n' ? 'One field of dots. Now give your eye a reason.' : `You see ${P.p === 'r' ? 'rows' : 'columns'}. Only the gaps changed.`,
    draw(c, S, P, W, h) { c.fillStyle = css([0.95, 0.01, 90]); c.fillRect(0, 0, W, h); const gx = P.p === 'c' ? 88 : P.p === 'r' ? 50 : 62, gy = P.p === 'r' ? 66 : P.p === 'c' ? 36 : 50, nx = 7, ny = 5, x0 = W / 2 - ((nx - 1) * gx) / 2, y0 = h / 2 - ((ny - 1) * gy) / 2; if (P.b) for (const [a, b] of [[0, 2], [3, 6]]) { c.fillStyle = css([0.87, 0.03, 230]); c.beginPath(); c.roundRect(x0 + a * gx - 22, y0 - 22, (b - a) * gx + 44, (ny - 1) * gy + 44, 10); c.fill(); } if (P.l) for (let j = 0; j < ny; j++) for (const [a, b] of [[0, 1], [2, 4], [5, 6]]) U.line(c, x0 + a * gx, y0 + j * gy, x0 + b * gx, y0 + j * gy, css([0.4, 0.03, 250]), 4); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) U.circle(c, x0 + i * gx, y0 + j * gy, 13, P.s && (i + j * 2) % 5 < 2 ? css([0.65, 0.19, 35]) : css([0.4, 0.05, 250])); } });

  define('big-medium-small', {
    hint: 'Slide variety up. The total area stays about the same. Stop when it starts to look like something someone designed.',
    h: 340, params: [range('v', 'Variety of sizes', 0)],
    note: (P) => P.v < 0.2 ? 'Three equal parts: a snowman without a carrot. No one leads.' : P.v > 0.6 ? 'One big, one medium, one small. A ratio you can feel: roughly 6 to 3 to 1.' : 'Getting there. Keep going until "nearly the same" is gone.',
    draw(c, S, P, W, h) { const t = P.v, A = 3 * 58 * 58, w = [lerp(1, 2.05, t), lerp(1, 0.72, t), lerp(1, 0.17, t)], sm = w[0] + w[1] + w[2], r = w.map((q) => Math.sqrt((A * q) / sm)); c.fillStyle = css([0.92, 0.03, 90]); c.fillRect(0, 0, W, h);
      // left: abstract, right: a plant pot, tree and stone built from the same three sizes
      U.circle(c, 120, 190 - (r[0] - 58) * 0.5, r[0], css([0.33, 0.07, 265])); U.circle(c, 120 + r[0] * 0.7 + r[1] * 0.75, 190 + r[0] * 0.55, r[1], css([0.63, 0.19, 35])); U.circle(c, 120 + r[0] * 0.55 + r[2], 190 - r[0] * 1.02 - r[2] * 0.5, r[2], css([0.8, 0.13, 80]));
      const bx = 480, by = 306; c.fillStyle = css([0.72, 0.05, 90]); c.fillRect(330, by, 310, h); const f = (R, dx, dy, col) => U.spline(c, Kit.blobPts(bx + dx, by + dy, R, R * 0.92, 0.25, 26).map(([x, y], i) => [x + Math.sin(i * 2.4) * R * 0.05, y + Math.cos(i * 1.7) * R * 0.05]), { fill: col }); c.fillStyle = css([0.38, 0.06, 45]); c.fillRect(bx - 9, by - 100, 18, 102); const gr = css([0.48, 0.1, 145]), gl = css([0.6, 0.12, 130]), gd = css([0.4, 0.09, 155]); f(r[0], -14, -120 - r[0] * 0.3, gr); f(r[1], r[0] * 0.72, -92 - r[1] * 0.4, gd); f(r[2], -r[0] * 0.75, -78 - r[2] * 0.3, gl); } });

  define('depth-layers', {
    hint: 'Turn on the cues one by one. The first few do nearly everything. Then turn off overlap alone and see how much goes.',
    h: 340, params: [toggle('o', 'Overlap'), toggle('s', 'Size gets smaller'), toggle('y', 'Higher on the picture'), toggle('a', 'Air: paler with distance'), toggle('f', 'Dark foreground frame')],
    note: (P) => { const n = ['o', 's', 'y', 'a', 'f'].filter((k) => P[k]).length; return n === 0 ? 'Four trees in a police line-up. All at one distance.' : n < 3 ? 'Depth appears with the very first cues.' : !P.o ? 'Everything is on except overlap. Notice how the layers come loose.' : n === 5 ? 'All five. The picture has a near, a middle and a far.' : 'Each cue confirms the others.'; },
    draw(c, S, P, W, h) { c.fillStyle = U.grad(c, 0, 0, 0, h, [[0, css([0.8, 0.055, 230])], [0.6, css([0.94, 0.04, 90])]]); c.fillRect(0, 0, W, h); const far = [0.8, 0.04, 215], near = [0.35, 0.08, 155], N = 4; for (let i = 0; i < N; i++) { const d = i / (N - 1), col = P.a ? U.mix(far, near, d ** 1.15) : [0.5, 0.08, 155], y = P.y ? lerp(176, 312, d) : 300, s = P.s ? lerp(66, 250, d ** 1.3) : 130; c.fillStyle = css(P.a ? U.mix(col, [0.9, 0.05, 110], 0.35) : [0.7, 0.07, 120]); if (P.y) { c.beginPath(); c.moveTo(0, y - 6); for (let x = 0; x <= W; x += 8) c.lineTo(x, y - 6 + Math.sin(x / 80 + i * 2) * 5); c.lineTo(W, h); c.lineTo(0, h); c.fill(); } else if (!i) c.fillRect(0, 294, W, h); const xs = P.o ? [[330, 372, 420, 280], [250, 300, 455], [180, 400], [115]][i] : P.s ? [[600], [500], [350], [140]][i] : [[560], [400], [240], [80]][i]; for (const x of xs) Kit.conifer(c, x, y, s, css(col)); } if (P.f) { c.fillStyle = css([0.15, 0.035, 200]); c.fillRect(-10, 0, 46, h); U.spline(c, [[-20, 0], [270, -20], [210, 34], [120, 40], [60, 92], [30, 160], [-20, 200]], { fill: css([0.15, 0.035, 200]) }); U.spline(c, [[0, h + 20], [0, 306], [120, 318], [300, 332], [W, 322], [W, h + 20]], { fill: css([0.15, 0.035, 200]) }); } } });

  define('framing-and-crop', {
    hint: 'Move and resize the frame on the same scene. Find a lonely picture, a cozy one and a threatening one.',
    h: 380, pointer: true, params: [range('z', 'Size of the frame', 0.5, 0.14, 0.95)], init: () => ({ x: 0.6, y: 0.68 }),
    note: (P, S) => `Drag the frame. ${P.z > 0.75 ? 'Wide: the person is small and the place is the subject.' : P.z < 0.28 ? 'Tight: no world, only this. Cozy or trapped, depending on what you cut.' : S.x > 0.6 ? 'The figure has room on one side. Is it walking in or leaving?' : 'You have left out the subject. What is the picture about now?'}`,
    draw(c, S, P, W, h, I) { if (I.mouse.down && I.mouse.x < 300) { S.x = clamp(I.mouse.x / 300); S.y = clamp((I.mouse.y - 90) / 200); } if (!S.img || S.k !== c.getTransform().a) { S.k = c.getTransform().a; const s = U.surface(1500, 1000), q = s.getContext('2d'); Kit.landscape(q, 1500, 1000, { pal: 'dusk', seed: 31, person: true, fx: 0.68 }); S.img = s; } c.fillStyle = INK.bg; c.fillRect(0, 0, W, h); const fw = P.z, fh = P.z, x = clamp(S.x - fw / 2, 0, 1 - fw), y = clamp(S.y - fh / 2, 0, 1 - fh); c.imageSmoothingQuality = 'high'; c.drawImage(S.img, 0, 90, 300, 200); c.fillStyle = 'rgba(20,20,20,.6)'; c.beginPath(); c.rect(0, 90, 300, 200); c.rect(x * 300, 90 + y * 200, fw * 300, fh * 200); c.fill('evenodd'); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(x * 300, 90 + y * 200, fw * 300, fh * 200); c.drawImage(S.img, x * 1500, y * 1000, fw * 1500, fh * 1000, 316, 82, 324, 216); } });
})();
