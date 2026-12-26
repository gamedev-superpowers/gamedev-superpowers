// Demos for the drawing and figure lessons.
// needs: artkit
(() => {
  const { U, Kit, define, range, toggle, select } = ArtKit, { clamp, lerp, css, INK } = U;
  const paper = (c, W, h, col = [0.94, 0.018, 85]) => { c.fillStyle = css(col); c.fillRect(0, 0, W, h); };
  // A brush line: width follows pressure, with optional hand tremble.
  function stroke(c, pts, { w = 3, vary = 1, wob = 0, seed = 1, color = '#24201e', scratch = 0 } = {}) {
    const P = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 14; k++) { const t = k / 14, q = (n) => 0.5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * t * t * t); P.push([q(0), q(1)]); } } P.push(pts[pts.length - 1]);
    for (let pass = 0; pass <= scratch; pass++) { const L = [], R = [], n = P.length; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, u = i / (n - 1), j = wob * (U.noise(i * 0.28, pass * 9 + 1, seed) - 0.5) * 11 + pass * (U.noise(i * 0.1, pass * 5, seed + 4) - 0.5) * 9, r = (w / 2) * lerp(1, 0.18 + 1.35 * Math.sin(Math.PI * clamp(u * 0.96 + 0.02)) ** 0.8, vary); const x = p[0] + Math.cos(an) * j, y = p[1] + Math.sin(an) * j; L.push([x + Math.cos(an) * r, y + Math.sin(an) * r]); R.unshift([x - Math.cos(an) * r, y - Math.sin(an) * r]); }); U.poly(c, [...L, ...R], color); }
  }
  const BIRD = [[[88, 118], [104, 88], [138, 76], [168, 92], [176, 118], [168, 146]], [[88, 118], [66, 124], [88, 132]], [[88, 132], [96, 170], [130, 212], [190, 222], [240, 196]], [[168, 146], [206, 142], [244, 160], [292, 214]], [[240, 196], [268, 214], [292, 214]], [[150, 156], [188, 166], [226, 190], [178, 196], [150, 156]], [[150, 218], [146, 262]], [[176, 222], [174, 262]], [[134, 264], [146, 260], [160, 266]], [[162, 264], [174, 260], [188, 266]]];
  define('line-quality', {
    hint: 'Compare the three versions of the same drawing. Then set weight to zero and wobble to maximum, and see the character of the artist change.',
    h: 330, params: [range('w', 'Weight', 0.5), range('v', 'Weight variation', 0.9), range('b', 'Wobble', 0)],
    note: (P) => P.b > 0.7 && P.w < 0.15 ? 'Thin and trembling: anxious, tender, a sick bird in a notebook.' : P.b > 0.5 ? 'The line hesitates, so the bird does too.' : P.v > 0.6 && P.w > 0.5 ? 'Fat in the belly, thin at the tips. Confident and heavy.' : P.v < 0.2 ? 'One width everywhere, like a technical drawing. Clean and mute.' : 'Left: scratchy. Middle: even. Right: yours.',
    draw(c, S, P, W, h) { paper(c, W, h); const go = (x, o) => { c.save(); c.translate(x, 22); c.scale(0.72, 0.95); BIRD.forEach((q, i) => stroke(c, q, { ...o, seed: i + 1 })); U.circle(c, 122, 110, 4.5, '#24201e'); c.restore(); }; go(-40, { w: 1.5, vary: 0.2, wob: 0.7, scratch: 3 }); go(172, { w: 3.2, vary: 0 }); go(388, { w: 1.2 + P.w * 13, vary: P.v, wob: P.b * 1.3 }); ['Scratchy', 'Even', 'Yours'].forEach((t, i) => U.text(c, t, 90 + i * 214, 315, { align: 'center', color: '#444', w: 600 })); } });



  define('gesture', {
    hint: 'Slide from stiff to pushed. The same body, the same time. Watch the red curve, and pick the point where it feels alive and not yet broken.',
    h: 360, params: [range('t', 'Stiff to pushed', 0), toggle('l', 'Line of action', true)],
    note: (P) => P.t < 0.2 ? 'Anatomically correct, and nobody is home.' : P.t < 0.75 ? 'One curve runs from foot to hand. Now something is happening.' : P.t < 1.02 ? 'Pushed. Real people do this less, and readers believe it more.' : 'Past the limit. The curve still flows, but the body has broken.',
    draw(c, S, P, W, h) { paper(c, W, h); const k = P.t * 1.15, pose = Kit.lerpPose(Kit.POSE.stiff, Kit.POSE.reach, k), T = Kit.figure(c, 300, 326, 285, pose, { cols: { top: css([0.55, 0.13, 30]), legs: css([0.32, 0.05, 270]) } }); if (P.l) { const f = T('lf'), hd = T('rh'), hip = [(T('ll')[0] + T('rl')[0]) / 2, (T('ll')[1] + T('rl')[1]) / 2], nk = T('neck'); const q = P.t < 0.15 ? [[300, 322], hip, nk, [300, 44]] : [f, hip, nk, hd]; U.spline(c, q, { close: false, stroke: INK.mark, lw: 5 }); } } });

  define('straights-against-curves', {
    hint: 'Move from sausage to designed. Then switch on the guides to see which side is straight and where the high points fall.',
    h: 350, params: [range('t', 'Sausage to designed', 0), toggle('g', 'Guides')],
    note: (P) => P.t < 0.3 ? 'Both sides bulge at the same height. A string of sausages.' : P.t > 0.75 ? 'One side runs straight while the other curves, and the high points never sit opposite each other.' : 'One side is starting to hold still.',
    draw(c, S, P, W, h) { paper(c, W, h); const t = P.t, cx = 250, sk = css([0.76, 0.08, 55]), Ls = [[-34, 24], [-50, 70], [-34, 128], [-26, 150], [-45, 200], [-28, 256], [-20, 288]], Rs = Ls.map(([x, y]) => [-x, y]), Ld = [[-36, 22], [-41, 70], [-37, 128], [-33, 152], [-27, 200], [-19, 256], [-16, 288]], Rd = [[36, 24], [57, 62], [44, 122], [26, 158], [50, 188], [26, 244], [15, 288]], m = (a, b) => a.map((p, i) => [cx + lerp(p[0], b[i][0], t) * 1.15, 14 + lerp(p[1], b[i][1], t)]), L = m(Ls, Ld), R = m(Rs, Rd); U.spline(c, [...L, [cx - 24, 322], [cx + lerp(30, 66, t), 326], [cx + lerp(30, 24, t), 308], ...R.slice().reverse()], { fill: sk, stroke: css([0.42, 0.08, 40]), lw: 3, tension: 0.5 });
      // the same rule in an object
      const q = 480, a = lerp(0, 1, t), Lb = [[-30, 60], [-55, 120], [-55, 200], [-34, 300]], Lb2 = [[-26, 60], [-30, 120], [-36, 200], [-42, 300]], Rb = [[34, 300], [55, 200], [55, 120], [30, 60]], Rb2 = [[42, 300], [66, 236], [38, 150], [30, 60]], mm = (u, v) => u.map((p, i) => [q + lerp(p[0], v[i][0], a), 10 + lerp(p[1], v[i][1], a)]); U.spline(c, [...mm(Lb, Lb2), ...mm(Rb, Rb2)], { fill: css([0.52, 0.09, 215]), stroke: css([0.3, 0.06, 225]), lw: 3, tension: 0.42 });
      if (P.g) { U.line(c, L[0][0] - 8, L[0][1], L[6][0] - 8, L[6][1], INK.mark, 3); [[R, 1], [L, -1], [R, 4], [L, 4]].forEach(([s, i]) => { const p = s[Math.abs(i)]; U.circle(c, ...p, 7, INK.mark); }); U.line(c, ...L[1], ...R[1], INK.mark, 1.5, [5, 5]); U.line(c, ...L[4], ...R[4], INK.mark, 1.5, [5, 5]); U.line(c, q - 44, 70, q - 52, 308, INK.mark, 3); } } });

  // Fox from few shapes; detail adds, exaggeration pushes what is most fox-like.
  define('simplification', {
    hint: 'Slide detail down and stop at the last point where you recognize the animal. Then slide exaggeration up and find where it becomes more of itself.',
    h: 350, params: [range('d', 'Detail', 1), range('e', 'Exaggeration', 0)],
    note: (P) => P.e > 0.75 ? 'Ears, tail and snout have taken over. It is more fox than a fox.' : P.d < 0.12 ? 'Three shapes. Still a fox, thanks to the ears and the tail.' : P.d < 0.5 ? 'Most of the detail is gone and nothing is missing.' : 'All the detail: whiskers, fur, toes. Which of these did you need?',
    draw(c, S, P, W, h) {
      paper(c, W, h, [0.9, 0.035, 130]); const e = P.e, d = P.d, o = css([0.66, 0.17, 48]), dk = css([0.3, 0.05, 40]), w = css([0.96, 0.015, 80]), sh = css([0.55, 0.15, 42]);
      const tail = [[400, 280], [470, 262], [520 + e * 40, 200 - e * 40], [512 + e * 40, 120 - e * 60], [470 + e * 10, 100 - e * 50], [452, 170], [420, 214], [368, 246]]; U.spline(c, tail, { fill: o }); U.spline(c, [[520 + e * 40, 172 - e * 40], [512 + e * 40, 120 - e * 60], [470 + e * 10, 100 - e * 50], [458, 150 - e * 20]], { fill: w });
      U.spline(c, [[258, 300], [250, 220], [288, 176], [350, 186], [400, 240], [410, 300]], { fill: o }); if (d > 0.25) { U.spline(c, [[258, 300], [254, 226], [286, 200], [306, 240], [300, 300]], { fill: w }); for (const x of [272, 318]) { c.fillStyle = dk; c.beginPath(); c.roundRect(x - 11, 262, 22, 42, 9); c.fill(); } }
      const hx = 268, hy = 150, r = lerp(62, 56, e), ear = lerp(56, 112, e), sn = lerp(56, 92, e); for (const s of [-1, 1]) { U.poly(c, [[hx + s * r * 0.95, hy - 14], [hx + s * (r * 0.86 + e * 12), hy - 24 - ear], [hx + s * r * 0.16, hy - 44]], o); if (d > 0.4) U.poly(c, [[hx + s * r * 0.8, hy - 26], [hx + s * (r * 0.8 + e * 9), hy - 18 - ear * 0.86], [hx + s * r * 0.34, hy - 44]], dk); }
      U.spline(c, [[hx - r, hy - 26], [hx, hy - 52], [hx + r, hy - 26], [hx + r * 0.72, hy + 16], [hx + 8, hy + sn], [hx - 8, hy + sn], [hx - r * 0.72, hy + 16]], { fill: o, tension: 0.4 }); if (d > 0.15) for (const s of [-1, 1]) U.spline(c, [[hx + s * r * 0.98, hy - 6], [hx + s * r * 0.64, hy + 22], [hx + s * 7, hy + sn - 6], [hx + s * 10, hy + 14], [hx + s * r * 0.5, hy - 4]], { fill: w, tension: 0.4 });
      U.circle(c, hx, hy + sn - 3, 8, dk); if (d > 0.08) for (const s of [-1, 1]) { c.fillStyle = dk; c.beginPath(); c.ellipse(hx + s * 24, hy - 4, 5 + e * 2, 7 + e * 3, 0, 0, 7); c.fill(); }
      const R = U.rng(4), n = Math.max(0, (d - 0.5) * 2); for (let i = 0; i < 240 * n; i++) { const a = R(), x = 262 + a * 132, y = 196 + R() * 98, L = 6 + R() * 8; U.line(c, x, y, x + L * 0.6, y + L, i % 3 ? sh : css([0.78, 0.12, 60]), 1.4); } if (n > 0.2) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) U.line(c, hx + s * 14, hy + sn - 14 + i * 4, hx + s * (56 + i * 5), hy + sn - 24 + i * 11, dk, 1.1); for (const x of [272, 318]) for (const k of [-4, 4]) U.line(c, x + k, 296, x + k, 303, '#c9b8a6', 1.6); for (let i = 0; i < 60 * n; i++) { const t = R(); U.line(c, 440 + t * 70, 235 - t * 110 + R() * 30, 448 + t * 74, 224 - t * 116 + R() * 30, sh, 1.4); } for (let i = 0; i < 90 * n; i++) { const x = R() * W, y = 306 + R() * 40; U.line(c, x, y, x + 3, y - 8, css([0.55, 0.1, 140]), 1.4); } }
    } });


  // ---------- Form ----------
  const shadeBy = (base, L = [-0.5, 0.75, -0.55], amb = 0.32) => (n, yaw = 0) => { const cy = Math.cos(yaw), sy = Math.sin(yaw), x = n[0] * cy - n[2] * sy, z = n[0] * sy + n[2] * cy, d = clamp((x * L[0] + n[1] * L[1] + z * L[2]) / 1.06); return css([lerp(base[0] * 0.48, base[0] * 1.14, amb + (1 - amb) * d), base[1], base[2] + (1 - d) * 12]); };
  define('build-from-primitives', {
    hint: 'Switch between the finished object and the solids underneath. Then turn it, and see that only the solids need to be understood.',
    h: 360, params: [select('v', 'View', [['f', 'Finished'], ['s', 'Solids']], 's'), range('y', 'Turn', 0.6, -1.4, 1.4)],
    note: (P) => P.v === 's' ? 'Two boxes and four cylinders. You can draw each of these from any side.' : 'The same solids with a skin of detail. Turn it: the detail just follows.',
    draw(c, S, P, W, h) {
      paper(c, W, h, [0.86, 0.03, 220]); const cam = { yaw: P.y, pitch: 0.36, dist: 9, f: 620, cx: 320, cy: 196, y: 0.75 }, fin = P.v === 'f', wire = fin ? null : '#2b2b33', B = (p, s, col) => { const sh = shadeBy(col); Kit.box(c, cam, p, s, (n) => sh(n, P.y), { stroke: wire, lw: 1.6 }); };
      const sd = Kit.project([0.4, 0, 0.3], cam); c.save(); c.filter = 'blur(10px)'; c.fillStyle = 'rgba(40,40,70,.35)'; c.beginPath(); c.ellipse(sd[0], sd[1] + 8, 195, 40, 0, 0, 7); c.fill(); c.restore();
      const body = fin ? [0.62, 0.17, 35] : [0.75, 0.03, 60], win = fin ? [0.78, 0.06, 220] : [0.8, 0.03, 200], wh = fin ? [0.28, 0.02, 270] : [0.6, 0.03, 280];
      const wheel = (x, z) => { const s = Math.sign(z), N = 26, R = 0.42, ring = (zz, r) => Array.from({ length: N }, (_, i) => Kit.project([x + Math.cos((i / N) * 6.2832) * r, 0.42 + Math.sin((i / N) * 6.2832) * r, zz], cam)); U.poly(c, ring(z - s * 0.28, R), css(wh), wire, 1.5); U.poly(c, ring(z, R), css([wh[0] + 0.06, wh[1], wh[2]]), wire, 1.5); if (fin) U.poly(c, ring(z + s * 0.01, R * 0.5), css([0.88, 0.02, 90])); };
      const parts = [{ z: -0.86, x: 0, f: () => { wheel(-1.1, -0.88); wheel(1.1, -0.88); } }, { z: 0.86, x: 0, f: () => { wheel(-1.1, 0.88); wheel(1.1, 0.88); } }], side = Math.cos(P.y) >= 0; (side ? parts[1] : parts[0]).f(); B([0, 0.82, 0], [3.5, 0.72, 1.7], body); B([-0.35, 1.52, 0], [2.0, 0.72, 1.5], fin ? body : win);
      if (fin) { const quad = (p, col) => { const q = p.map((v) => Kit.project(v, cam)); const area = q.reduce((s, a, i) => { const n = q[(i + 1) % 4]; return s + a[0] * n[1] - n[0] * a[1]; }, 0); if (area < 0) U.poly(c, q, css(col)); }; for (const z of [-0.755, 0.755]) { const F = z < 0 ? 1 : -1, X = (a, b) => (F > 0 ? [a, b] : [b, a]); for (const [a, b] of [[-1.22, -0.4], [-0.3, 0.52]]) { const [p, q] = X(a, b); quad([[p, 1.24, z], [q, 1.24, z], [q, 1.76, z], [p, 1.76, z]], win); } const [p, q] = X(-1.75, 1.75); quad([[p, 0.74, z * 1.128], [q, 0.74, z * 1.128], [q, 0.82, z * 1.128], [p, 0.82, z * 1.128]], [0.93, 0.03, 90]); } quad([[0.655, 1.24, -0.62], [0.655, 1.24, 0.62], [0.655, 1.78, 0.62], [0.655, 1.78, -0.62]], win); quad([[-1.355, 1.24, 0.62], [-1.355, 1.24, -0.62], [-1.355, 1.78, -0.62], [-1.355, 1.78, 0.62]], win); for (const z of [-0.6, 0.6]) quad([[1.755, 0.8, z - 0.16], [1.755, 0.8, z + 0.16], [1.755, 1.04, z + 0.16], [1.755, 1.04, z - 0.16]], [0.97, 0.08, 95]); }
      (side ? parts[0] : parts[1]).f();
    } });

  define('linear-perspective', {
    hint: 'Drag the horizon and the two vanishing points. Pull them close and the box explodes. Push them apart and it calms down.',
    h: 370, pointer: true, params: [range('s', 'Vanishing points apart', 0.75), toggle('l', 'Construction lines', true)], init: () => ({ y: 120 }),
    note: (P, S) => `Drag up and down to move the horizon. ${P.s < 0.35 ? 'Too close together: corners sharper than any real box can have.' : S.y > 230 ? 'The horizon is below the box, so you are small and looking up.' : S.y < 100 ? 'You are looking down on it.' : 'Every edge that goes back in space runs to one of two points on the horizon.'}`,
    draw(c, S, P, W, h, I) { if (I.mouse.down) S.y = clamp(I.mouse.y, 30, 340); paper(c, W, h, [0.92, 0.02, 90]); const hy = S.y, spread = lerp(110, 780, P.s), A = [310 - spread * 0.9, hy], B = [310 + spread, hy], x = 310, y1 = 145, y2 = 262, at = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)], w1 = clamp(104 / (x - A[0]), 0, 0.75), w2 = clamp(132 / (B[0] - x), 0, 0.75); const cross = (p, q, r, s) => { const d = (p[0] - q[0]) * (r[1] - s[1]) - (p[1] - q[1]) * (r[0] - s[0]), a = p[0] * q[1] - p[1] * q[0], b = r[0] * s[1] - r[1] * s[0]; return [(a * (r[0] - s[0]) - (p[0] - q[0]) * b) / d, (a * (r[1] - s[1]) - (p[1] - q[1]) * b) / d]; }; const T = [x, y1], Bt = [x, y2], lt = at(T, A, w1), lb = at(Bt, A, w1), rt = at(T, B, w2), rb = at(Bt, B, w2), bt = cross(lt, B, rt, A), bb = cross(lb, B, rb, A); U.line(c, 0, hy, W, hy, css([0.5, 0.12, 240]), 2); if (P.l) for (const p of [T, Bt, lt, lb, rt, rb]) for (const V of p === lt || p === lb ? [B] : p === rt || p === rb ? [A] : [A, B]) U.line(c, ...p, ...V, 'rgba(230,80,40,.5)', 1.2); const e = '#2b2622'; if (hy < y1) U.poly(c, [T, lt, bt, rt], css([0.86, 0.09, 75]), e, 2); if (hy > y2) U.poly(c, [Bt, lb, bb, rb], css([0.42, 0.08, 35]), e, 2); U.poly(c, [T, lt, lb, Bt], css([0.74, 0.11, 60]), e, 2); U.poly(c, [T, rt, rb, Bt], css([0.56, 0.11, 42]), e, 2); for (const V of [A, B]) U.circle(c, clamp(V[0], 8, W - 8), V[1], 7, INK.mark); U.tag(c, 'horizon: your eye level', 12, clamp(hy - 16, 14, h - 14)); } });

  define('ellipses', {
    hint: 'Raise and lower your eye and watch both rims open and close. Then switch on the wrong axis and see the cylinder shear.',
    h: 350, params: [range('e', 'Eye height', 0.35, -0.6, 1), toggle('w', 'Wrong axis'), toggle('a', 'Show axes')],
    note: (P) => P.w ? 'The long axis no longer sits at a right angle to the cup. It shears, like a badly pasted sticker.' : Math.abs(P.e - 0.02) < 0.06 ? 'Rim at eye level: the ellipse closes to a line.' : P.e > 0 ? 'You look into it. The bottom ellipse is always rounder than the top one, because it is further below your eye.' : 'Now you are below the rim and it curves the other way.',
    draw(c, S, P, W, h) { paper(c, W, h, [0.88, 0.03, 75]); const go = (x, tilt, H, r) => { c.save(); c.translate(x, 178); c.rotate(tilt); const o1 = P.e * 0.42, o2 = P.e * 0.42 + 0.16, sk = P.w ? 0.42 : 0, top = -H / 2, bot = H / 2; const g = U.grad(c, -r, 0, r, 0, [[0, css([0.7, 0.06, 215])], [0.3, css([0.86, 0.045, 210])], [1, css([0.46, 0.07, 225])]]); const El = (y, k, f, s, a0 = 0, a1 = 7) => { c.beginPath(); c.ellipse(0, y, r, Math.abs(r * k), sk, a0, a1); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = 2; c.stroke(); } }; El(bot, o2, g); c.fillStyle = g; c.fillRect(-r, top, r * 2, H); if (P.e > 0) El(top, o1, css([0.38, 0.05, 225]), css([0.93, 0.03, 210])); else El(top, o1, g, css([0.8, 0.045, 210])); if (P.a) { U.line(c, 0, top - 40, 0, bot + 34, INK.mark, 2.5); U.line(c, -Math.cos(sk) * r * 1.2, top - Math.sin(sk) * r * 1.2, Math.cos(sk) * r * 1.2, top + Math.sin(sk) * r * 1.2, INK.mark, 2.5); } c.restore(); }; go(180, 0, 190, 78); go(450, 0.62, 200, 58); } });

  define('foreshortening', {
    hint: 'Rotate the arm toward you. Watch its length on screen shrink and the overlaps take over. Then switch overlaps off.',
    h: 360, params: [range('a', 'Rotate the arm toward you', 0, 0, 1), toggle('o', 'Overlaps', true)],
    note: (P) => P.a < 0.2 ? 'Seen from the side the arm has its full length.' : !P.o && P.a > 0.5 ? 'Same shapes, no overlaps. The depth has collapsed into a pile of circles.' : P.a > 0.75 ? 'The arm is a third of its length now, and the fist is bigger than the shoulder. Only overlap tells you why.' : 'Shorter on screen. Forms begin to cover each other.',
    draw(c, S, P, W, h) { paper(c, W, h, [0.9, 0.025, 210]); const a = P.a * 1.36, z = (d) => 620 / (6.2 - d * Math.sin(a)), X = (d) => 190 + d * Math.cos(a) * z(d), Y = (d) => 160 + d * Math.sin(a) * 14, sk = [0.76, 0.085, 55], line = css([0.38, 0.07, 40]); const sh = (r, x, y) => U.radial(c, x - r * 0.35, y - r * 0.4, r * 1.7, [[0, css([0.86, 0.06, 65])], [0.55, css(sk)], [1, css([0.52, 0.1, 40])]]); U.spline(c, [[60, 370], [70, 210], [110, 110], [180, 98], [234, 130], [246, 250], [244, 370]], { fill: css([0.5, 0.1, 245]) });
      const segs = [[0, 0.46], [0.5, 0.42], [1.0, 0.37], [1.45, 0.34], [1.6, 0.35], [2.0, 0.33], [2.5, 0.26], [2.95, 0.22], [3.3, 0.33]]; const it = segs.map(([d, r], i) => [X(d), Y(d), r * z(d), i]); for (let i = 0; i < it.length - 1; i++) { const p = it[i], q = it[i + 1]; if (P.o) { Kit.limb(c, p, q, p[2], q[2], i < 2 ? css([0.55, 0.1, 245]) : css([0.7 + i * 0.012, 0.085, 52])); } } for (const p of it) { if (P.o) { if (P.a > 0.3 || p[3] === 8) U.circle(c, p[0], p[1], p[2], p[3] < 3 ? css([0.55 + p[3] * 0.025, 0.1, 245]) : sh(p[2], p[0], p[1]), P.a > 0.3 ? (p[3] < 3 ? css([0.36, 0.09, 250]) : line) : null, 1.8); } else U.circle(c, p[0], p[1], p[2], p[3] < 3 ? 'rgba(80,120,190,.28)' : 'rgba(220,150,100,.3)', line, 1.2); } const f = it[8]; for (let i = 0; i < 4; i++) { const u = lerp(-0.62, 0.62, i / 3), r = f[2]; c.fillStyle = css([0.8, 0.075, 58]); c.strokeStyle = line; c.lineWidth = 1.8; c.beginPath(); c.roundRect(f[0] + lerp(r * 0.35, u * r - r * 0.24, P.a), f[1] + lerp(u * r - r * 0.22, -r * 0.5, P.a), r * lerp(0.62, 0.46, P.a), r * lerp(0.44, 0.9, P.a), r * 0.2); c.fill(); if (P.o) c.stroke(); } } });

  define('cross-contours', {
    hint: 'Turn the lines from straight to wrapped. The outline never moves. Then tilt the form and see the curves flip direction at eye level.',
    h: 340, params: [range('w', 'Straight to wrapped', 0), range('t', 'Tilt', 0.4, -1, 1)],
    note: (P) => P.w < 0.2 ? 'Straight stripes on a flat cut-out.' : Math.abs(P.t) < 0.12 ? 'At eye level the curves go flat. Above it they arch up, below it they sag.' : 'Same outline, but now it has a belly. Each line travels over the surface.',
    draw(c, S, P, W, h) { paper(c, W, h, [0.93, 0.02, 95]); const prof = (t) => 34 + 74 * Math.sin(Math.PI * clamp(t * 1.02)) ** 0.8 * (0.72 + 0.5 * t), pts = [], N = 40; for (let i = 0; i <= N; i++) pts.push([320 - prof(i / N), 40 + i * 6.6]); for (let i = N; i >= 0; i--) pts.push([320 + prof(i / N), 40 + i * 6.6]); U.poly(c, pts, css([0.84, 0.085, 65])); c.save(); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.clip(); for (let i = -4; i < 24; i++) { const t = i / 19, r = prof(clamp(t)), y = 40 + t * 264, view = clamp((t - 0.5) * 0.7 + P.t * 0.55, -0.9, 0.9), b = r * view * P.w; c.strokeStyle = css([0.42, 0.12, 35]); c.lineWidth = 2.4; c.beginPath(); for (let k = 0; k <= 30; k++) { const a = (k / 30) * Math.PI, x = 320 - Math.cos(a) * r, yy = y + Math.sin(a) * b; k ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); } for (let k = -2; k <= 2; k++) { c.beginPath(); for (let i = 0; i <= N; i++) { const t = i / N, r = prof(t), y = 40 + t * 264, x = 320 + lerp(k * 40, Math.sin((k / 3) * 1.4) * r, P.w); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.globalAlpha = 0.45; c.stroke(); c.globalAlpha = 1; } c.restore(); U.poly(c, pts, null, css([0.32, 0.08, 35]), 3.5); } });

  define('lens-and-field-of-view', {
    hint: 'The slider moves the camera back and narrows the view at once, so the head stays the same size. Only the perspective changes. Film makers call it a dolly zoom.',
    h: 370, params: [range('d', 'Close and wide to far and narrow', 0, 0, 1)],
    note: (P, S) => `Field of view about ${Math.round(S.fov)}°. ${P.d < 0.25 ? 'The nose grows, the ears hide, the room stretches. A selfie.' : P.d > 0.75 ? 'Flat, calm and flattering, and the trees have moved up right behind. A portrait lens.' : 'Close to how you see someone across a table.'}`,
    draw(c, S, P, W, h) {
      const D = 2.1 * 14 ** P.d, f = 165 * D; S.fov = (2 * Math.atan(320 / f) * 180) / Math.PI; const cam = { yaw: 0.0, pitch: 0, dist: D, f, cx: 320, cy: 178, y: 0 }, pr = (p) => Kit.project(p, cam);
      const hz = pr([0, 0, 200])[1]; c.fillStyle = css([0.82, 0.055, 230]); c.fillRect(0, 0, W, h); c.fillStyle = css([0.68, 0.08, 130]); c.fillRect(0, hz, W, h); for (let z = 36; z > 1; z -= 4) for (const s of [-1, 1]) for (const k of [2.6, 5.6]) { const p = pr([s * k, -1.6, z]), t = pr([s * k, 2.6, z]); if (p && t) Kit.conifer(c, p[0], p[1], p[1] - t[1], css(U.mix([0.4, 0.09, 150], [0.75, 0.05, 210], clamp(z / 42)))); }
      const pathPts = [pr([-0.9, -1.6, 60]), pr([0.9, -1.6, 60]), pr([0.9, -1.6, 1.6]), pr([-0.9, -1.6, 1.6])]; U.poly(c, pathPts, css([0.86, 0.04, 80]));
      // head as stacked ellipsoids, far to near
      const E = (x, y, z, rx, ry, col, o = {}) => { const p = pr([x, y, z]), k = f / p[2]; c.fillStyle = col; c.beginPath(); c.ellipse(p[0], p[1], rx * k, ry * k, o.rot || 0, 0, 7); c.fill(); }, sk = css([0.78, 0.08, 58]), sd = css([0.66, 0.09, 48]), hr = css([0.33, 0.06, 40]); E(0, -1.55, 0.45, 1.2, 0.55, css([0.52, 0.12, 30])); E(0, -1.05, 0.35, 0.34, 0.5, sd); E(0, 0.18, 0.55, 0.82, 0.88, hr); for (const s of [-1, 1]) E(s * 0.77, -0.02, 0.4, 0.13, 0.22, sd); E(0, 0.06, 0.1, 0.72, 0.84, sk); E(0, -0.3, -0.12, 0.52, 0.52, sk); E(0, 0.72, 0.12, 0.62, 0.3, hr); for (const s of [-1, 1]) { E(s * 0.27, 0.06, -0.42, 0.125, 0.075, '#fff'); E(s * 0.265, 0.055, -0.46, 0.062, 0.066, css([0.36, 0.06, 160])); E(s * 0.27, 0.24, -0.45, 0.15, 0.03, hr); } E(0, -0.12, -0.55, 0.085, 0.2, css([0.8, 0.075, 58])); E(0, -0.22, -0.78, 0.13, 0.1, css([0.76, 0.1, 48])); E(0, -0.5, -0.48, 0.2, 0.045, css([0.56, 0.12, 25])); E(0, -0.64, -0.4, 0.17, 0.08, css([0.81, 0.075, 58]));
    } });

  // ---------- Figure ----------
  define('figure-proportions', {
    hint: 'Slide the number of heads and call out an age or a genre at every stop. Then turn on the guides and find the halfway mark.',
    h: 370, params: [range('n', 'Heads tall', 7.5, 2, 9, 0.1), toggle('g', 'Guides', true)],
    note: (P) => P.n < 3.4 ? 'A toddler, or a chibi mascot.' : P.n < 5 ? 'A small child, or a cozy cartoon.' : P.n < 6.6 ? 'About ten to twelve years old.' : P.n < 7.8 ? 'An average adult.' : P.n < 8.4 ? 'The ideal figure of drawing manuals.' : 'Heroes and fashion sketches.',
    draw(c, S, P, W, h) {
      paper(c, W, h, [0.92, 0.02, 90]); const n = P.n, H = lerp(195, 330, clamp((n - 2) / 5.5)), top = 352 - H, hd = H / n, kid = clamp((6.8 - n) / 4.4), Y = (t) => top + H * t, leg = lerp(0.5, 0.33, kid), x = 300, b = H - hd, sw = lerp(hd * 0.98, hd * 0.42, kid), r = lerp(hd * 0.24, hd * 0.16, kid), sk = css([0.76, 0.08, 55]), tp = css([0.58, 0.12, 215]), lg = css([0.35, 0.05, 265]);
      const cr = 352 - H * leg, sh = top + hd * 1.32, hip = lerp(sw * 0.62, sw * 0.8, kid); for (const s of [-1, 1]) { Kit.limb(c, [x + s * hip * 0.55, cr - r * 0.4], [x + s * hip * 0.62, (cr + 340) / 2], r * 1.15, r * 0.8, lg); Kit.limb(c, [x + s * hip * 0.62, (cr + 340) / 2], [x + s * hip * 0.66, 340], r * 0.82, r * 0.5, lg); c.fillStyle = '#26262c'; c.beginPath(); c.ellipse(x + s * hip * 0.8, 346, r * 1.05, r * 0.45, 0, 0, 7); c.fill(); const hand = cr + (cr - sh) * lerp(0.12, -0.02, kid); Kit.limb(c, [x + s * sw * 0.95, sh + r * 0.5], [x + s * sw * 1.12, (sh + hand) / 2], r * 0.78, r * 0.58, tp); Kit.limb(c, [x + s * sw * 1.12, (sh + hand) / 2], [x + s * sw * 1.14, hand], r * 0.58, r * 0.4, sk); U.circle(c, x + s * sw * 1.14, hand + r * 0.2, r * 0.5, sk); }
      c.fillStyle = sk; c.fillRect(x - hd * 0.16, top + hd * 0.85, hd * 0.32, hd * 0.5); U.spline(c, [[x - sw, sh], [x, sh - r * 0.6], [x + sw, sh], [x + hip * 0.95, (sh + cr) / 2 + b * 0.02], [x + hip * 1.1, cr], [x, cr + r * 0.6], [x - hip * 1.1, cr], [x - hip * 0.95, (sh + cr) / 2 + b * 0.02]], { fill: tp, tension: 0.4 }); Kit.face(c, x, top + hd / 2, hd, { eyeY: lerp(0.5, 0.58, kid), wide: kid * 0.9, noseY: lerp(0.72, 0.76, kid), mouth: 0.35 });
      if (P.g) { for (let i = 0; i <= Math.floor(n + 0.01); i++) { U.line(c, 120, top + i * hd, 480, top + i * hd, 'rgba(230,80,40,.55)', 1.1); if (i < n) U.text(c, String(i + 1), 108, top + (i + 0.5) * hd + 4, { align: 'right', color: '#7a3a24', size: 13, w: 650 }); } U.line(c, 120, Y(0.5), 505, Y(0.5), css([0.45, 0.15, 260]), 2.5); U.text(c, 'halfway', 512, Y(0.5) + 5, { color: css([0.45, 0.15, 260]), w: 650, size: 14 }); }
    } });

  define('head-construction', {
    hint: 'Slide the eye line up to where most people draw it, then back to the middle. Watch the brain come back.',
    h: 370, params: [range('e', 'Eye line', 0.34, 0.3, 0.6, 0.005), toggle('g', 'Guides')],
    note: (P) => P.e < 0.43 ? 'Eyes too high: the forehead vanished, and the brain with it. Nearly all beginners draw this.' : P.e > 0.54 ? 'Low eyes and a large skull: a child, or something cute.' : 'Halfway. It feels too low while you draw it, and it is right.',
    draw(c, S, P, W, h) { paper(c, W, h, [0.6, 0.03, 220]); Kit.face(c, 300, 180, 290, { eyeY: P.e, noseY: lerp(P.e, 1, 0.45), mouthY: lerp(P.e, 1, 0.66), guides: P.g }); } });

  define('weight-and-balance', {
    hint: 'Slide from even to relaxed. Watch the two bars for shoulders and hips tilt in opposite directions, and the plumb line find the foot.',
    h: 370, params: [range('t', 'Even to relaxed', 0), toggle('g', 'Guides', true)],
    note: (P) => P.t < 0.2 ? 'Weight on both feet, all bars level. A guard, or a mannequin.' : P.t > 0.7 ? 'Weight on one leg. Hips tilt one way, shoulders the other, and the head stays over the foot that carries.' : 'The weight is moving to one side.',
    draw(c, S, P, W, h) { paper(c, W, h, [0.92, 0.02, 90]); const T = Kit.figure(c, 310, 340, 320, Kit.lerpPose(Kit.POSE.stiff, Kit.POSE.contra, P.t), { cols: { top: css([0.7, 0.1, 80]), legs: css([0.38, 0.06, 250]) } }); if (P.g) { const bar = (a, b, k) => { const p = T(a), q = T(b), dx = q[0] - p[0], dy = q[1] - p[1]; U.line(c, p[0] - dx * k, p[1] - dy * k, q[0] + dx * k, q[1] + dy * k, INK.mark, 5); }; bar('ls', 'rs', 0.35); bar('ll', 'rl', 0.8); const nk = T('neck'); U.line(c, nk[0], nk[1], nk[0], 344, css([0.45, 0.15, 260]), 2.5, [7, 6]); U.circle(c, nk[0], 346, 6, css([0.45, 0.15, 260])); } } });

  define('facial-expression', {
    hint: 'Set the mouth to a smile and move only the brows. Count how many different people you meet.',
    h: 360, params: [range('m', 'Mouth', 0.6, -1, 1), range('b', 'Brow angle: angry to worried', 0, -1, 1), range('y', 'Brow height', 0, -1, 1), range('l', 'Eyelids', 1, 0.1, 1.3), range('o', 'Mouth open', 0)],
    note: (P) => { const { m, b, y, l, o } = P; return `Reads as: ${m > 0.25 ? (b < -0.4 ? 'a villain with a plan' : b > 0.4 ? 'smiling, but hurt' : l < 0.45 ? 'smug, or half asleep' : y > 0.5 ? 'delighted' : 'friendly') : m < -0.25 ? (b < -0.4 ? 'furious' : b > 0.4 ? 'about to cry' : l < 0.5 ? 'fed up' : 'disappointed') : b < -0.4 ? 'determined or cross' : b > 0.4 ? 'worried' : y > 0.5 && o > 0.4 ? 'shocked' : y > 0.5 ? 'surprised' : l < 0.45 ? 'bored' : 'nothing much'}.`; },
    draw(c, S, P, W, h) { paper(c, W, h, [0.72, 0.07, 190]); Kit.face(c, 320, 176, 285, { mouth: P.m, brow: P.b, browY: P.y, lid: Math.min(1, P.l), wide: clamp(P.l - 1) * 2 + P.o * Math.max(0, P.y) * 0.8, open: P.o }); } });

  define('character-design', {
    hint: 'Press through the steps: shape, proportion, value, color, accent. Notice how early you know who this is, and how little the later steps change it.',
    h: 370, params: [range('s', 'Step', 1, 1, 5, 1)],
    note: (P) => ['1. Shape. A big box and a thin wedge. You already know who carries whom.', '2. Proportion. Tiny head and huge arms, against long legs and a big hat.', '3. Value. Dark clothes with one light area each, near the face.', '4. Color. Two families: earth for one, night for the other.', '5. Accent. One small hot spot each. Nothing else was needed.'][P.s - 1],
    draw(c, S, P, W, h) {
      paper(c, W, h, [0.88, 0.025, 85]); const s = P.s, g = (a, col) => css(s < 3 ? [0.28, 0, 0] : s < 4 ? [a, 0, 0] : col); c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(210, 346, 130, 10, 0, 0, 7); c.ellipse(465, 346, 60, 8, 0, 0, 7); c.fill();
      if (s === 1) { c.fillStyle = css([0.28, 0, 0]); c.beginPath(); c.roundRect(105, 96, 210, 246, 26); c.fill(); U.poly(c, [[465, 40], [512, 342], [418, 342]], css([0.28, 0, 0])); return; }
      const coat = g(0.36, [0.42, 0.09, 50]), sk = g(0.76, [0.76, 0.08, 55]), leg = g(0.24, [0.27, 0.035, 60]), sh = g(0.62, [0.68, 0.06, 85]); for (const d of [-1, 1]) { c.fillStyle = leg; c.beginPath(); c.roundRect(210 + d * 42 - 27, 262, 54, 80, 10); c.fill(); } U.spline(c, [[108, 122], [210, 88], [312, 122], [300, 210], [282, 288], [210, 296], [138, 288], [120, 210]], { fill: coat, tension: 0.35 }); for (const d of [-1, 1]) { Kit.limb(c, [210 + d * 96, 136], [210 + d * 128, 212], 32, 29, coat); Kit.limb(c, [210 + d * 128, 212], [210 + d * 112, 272], 28, 24, s >= 3 ? sk : coat); U.circle(c, 210 + d * 110, 286, 27, sk); } if (s >= 3) U.poly(c, [[178, 98], [242, 98], [224, 190], [196, 190]], sh); c.fillStyle = sk; c.beginPath(); c.roundRect(184, 56, 52, 56, 17); c.fill(); c.fillStyle = s >= 3 ? leg : coat; c.beginPath(); c.roundRect(182, 84, 56, 34, 14); c.fill(); if (s >= 3) { U.circle(c, 200, 76, 3, '#1c1c1c'); U.circle(c, 220, 76, 3, '#1c1c1c'); }
      const rb = g(0.22, [0.27, 0.085, 285]), rl = g(0.46, [0.44, 0.1, 290]), sk2 = g(0.84, [0.84, 0.04, 65]); for (const d of [-1, 1]) Kit.limb(c, [465 + d * 9, 220], [465 + d * 11, 338], 9, 5, s >= 3 ? g(0.15, [0.18, 0.04, 285]) : rb); U.poly(c, [[465, 108], [500, 262], [486, 270], [465, 262], [444, 270], [430, 262]], rb); if (s >= 3) U.poly(c, [[465, 114], [474, 190], [465, 206], [456, 190]], rl); Kit.limb(c, [456, 136], [424, 196], 8, 5, rb); Kit.limb(c, [474, 136], [514, 170], 8, 5, rb); Kit.limb(c, [514, 170], [522, 124], 5, 4, rb); U.circle(c, 522, 120, 6, sk2); U.circle(c, 423, 200, 6, sk2); c.fillStyle = sk2; c.beginPath(); c.ellipse(465, 88, 15, 21, 0, 0, 7); c.fill(); U.poly(c, [[415, 78], [515, 78], [482, 66], [486, 28], [508, 4], [462, 18], [448, 66]], rb); if (s >= 3) { U.circle(c, 459, 90, 2.4, '#1c1c1c'); U.circle(c, 471, 90, 2.4, '#1c1c1c'); }
      if (s >= 5) { c.fillStyle = css([0.68, 0.2, 38]); c.beginPath(); c.roundRect(176, 104, 68, 15, 7); c.fill(); U.poly(c, [[232, 112], [262, 154], [240, 160], [222, 116]], css([0.68, 0.2, 38])); c.save(); c.shadowColor = css([0.88, 0.17, 165]); c.shadowBlur = 22; U.circle(c, 522, 100, 10, css([0.9, 0.16, 165])); c.restore(); }
    } });

  // A cloth of points and links (Verlet integration). It settles while you watch.
  const CLOTH = { nx: 38, ny: 26, rest: 10.4 };
  const hang = (pinned) => {
    const { nx, ny, rest } = CLOTH, mid = Math.floor(nx / 2);
    const pins = { two: [0, nx - 1], one: [mid], three: [0, mid, nx - 1], shelf: Array.from({ length: nx }, (_, i) => i) }[pinned];
    const pts = [], links = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1) - 0.5, x = pinned === 'one' ? u * (40 + j * 9) : u * 300;
      const z = Math.sin(i * 1.05) * 9 * (pinned === 'shelf' ? 1 : 0.7) + (U.hash(i, j) - 0.5) * 3;
      pts.push({ x, y: j * rest, z, ox: x, oy: j * rest, oz: z, fixed: j === 0 && pins.includes(i) });
    }
    const link = (a, b, length, soft) => links.push({ a: pts[a], b: pts[b], length, soft });
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * nx + i;
      if (i < nx - 1) link(a, a + 1, rest);
      if (j < ny - 1) link(a, a + nx, rest);
      if (i < nx - 1 && j < ny - 1) { link(a, a + nx + 1, rest * 1.414); link(a + 1, a + nx, rest * 1.414); }
      if (i < nx - 2) link(a, a + 2, rest * 1.9, true);
      if (j < ny - 2) link(a, a + 2 * nx, rest * 1.95, true);
    }
    return { pts, links, pins: pinned === 'shelf' ? [] : pins, steps: 0 };
  };
  const settle = (S) => {
    for (const p of S.pts) if (!p.fixed) {
      const { x, y, z } = p;
      p.x += (x - p.ox) * 0.965; p.y += (y - p.oy) * 0.965 + 0.12; p.z += (z - p.oz) * 0.965;
      p.ox = x; p.oy = y; p.oz = z;
    }
    for (let pass = 0; pass < 6; pass++) for (const { a, b, length, soft } of S.links) {
      const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, now = Math.sqrt(x * x + y * y + z * z) || 1;
      if (soft && now > length) continue;
      const m = ((now - length) / now) * (soft ? 0.12 : 0.5), ma = a.fixed ? 0 : b.fixed ? 2 * m : m, mb = b.fixed ? 0 : a.fixed ? 2 * m : m;
      a.x += x * ma; a.y += y * ma; a.z += z * ma; b.x -= x * mb; b.y -= y * mb; b.z -= z * mb;
    }
    S.steps++;
  };
  define('drapery', {
    hint: 'Pin the cloth at different points and watch where the lines gather. All of them point back to a pin.',
    h: 360, warm: 0, params: [{ ...select('p', 'Pinned at', [['two', 'Two corners'], ['one', 'One point'], ['three', 'Three points'], ['shelf', 'Over an edge']]), reset: true }],
    note: (P) => ({ two: 'Swags hang between two pins, deepest in the middle.', one: 'Everything radiates from the single pin. Cones and pipes.', three: 'Two sets of swags that meet at the middle pin.', shelf: 'No pins, but the edge does the same work: folds fall straight from it.' })[P.p],
    init: (P) => hang(P.p),
    update(S) { for (let k = 0; k < 3 && S.steps < 280; k++) settle(S); },
    draw(c, S, P, W, h) {
      paper(c, W, h, [0.34, 0.03, 250]);
      if (P.p === 'shelf') { c.fillStyle = css([0.5, 0.05, 60]); c.fillRect(120, 22, 400, 18); }
      const { nx, ny } = CLOTH, at = (p) => [320 + p.x * 1.02 + p.z * 0.22, 40 + p.y * 1.05 + p.z * 0.1], quads = [];
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = S.pts[j * nx + i], b = S.pts[j * nx + i + 1], d = S.pts[(j + 1) * nx + i], e = S.pts[(j + 1) * nx + i + 1];
        const ux = b.x - a.x + e.x - d.x, uy = b.y - a.y + e.y - d.y, uz = b.z - a.z + e.z - d.z, vx = d.x - a.x + e.x - b.x, vy = d.y - a.y + e.y - b.y, vz = d.z - a.z + e.z - b.z;
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], size = Math.hypot(...n) || 1, side = n[2] < 0 ? -1 : 1;
        quads.push([a.z + e.z, [a, b, e, d], ((n[0] * -0.72 + n[1] * -0.25 + n[2] * 0.62) * side) / size]);
      }
      quads.sort((p, q) => p[0] - q[0]);
      for (const [, corners, light] of quads) { const col = css(U.mix([0.3, 0.12, 20], [0.8, 0.13, 42], clamp(light * 1.15))); U.poly(c, corners.map(at), col, col, 1); }
      for (const i of S.pins) U.circle(c, ...at(S.pts[i]), 6, INK.mark, '#fff', 2);
    } });
})();
