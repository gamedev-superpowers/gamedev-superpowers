// Demos for the figure lessons.
// needs: artkit
(() => {
  const { U, Kit, define, range, toggle, select } = ArtKit, { clamp, lerp, css, INK } = U;
  const paper = (c, W, h, col = [0.94, 0.018, 85]) => { c.fillStyle = css(col); c.fillRect(0, 0, W, h); };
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
