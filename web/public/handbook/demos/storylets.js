// Storylets as a deck of foil cards on a table. Every card is a small scene with the conditions under which it may
// happen and the effects it leaves behind. Four coins at the top are the state of the world. Turn a coin and cards wake
// up or go dark. Nothing links one card to the next, so nobody drew the order you see.
(() => {
  const { U, GL, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, H = 600, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the world and the ten storylets
  const START = { night: 1, storm: 0, gold: 0, debt: 0 };
  const test = (fact, want, mark) => ({ fact, want, mark, ok: (w) => (fact === 'gold' ? (mark[0] === '≥' ? w.gold >= want : w.gold <= want) : w[fact] === want) });
  const NIGHT = test('night', 1, 'moon'), DAY = test('night', 0, 'sun'), STORM = test('storm', 1, 'bolt'), CALM = test('storm', 0, 'wave');
  const debt = (n) => test('debt', n, `knot${n}`), rich = (n) => test('gold', n, `≥${n}`), poor = (n) => test('gold', n, `≤${n}`);
  const DECK = [
    { name: 'A plain day', when: [], weight: 1, say: 'Bread costs a coin. The gulls argue. Nothing else happens.', effect: { gold: -1 }, filler: true },
    { name: 'The stranger', when: [NIGHT, debt(0)], weight: 3, once: true, say: 'Someone lends you two coins. No paper. Just a smile.', effect: { gold: 2, debt: 1 } },
    { name: 'The collector', when: [debt(1), poor(2)], weight: 3, once: true, say: 'A tall hat asks for its money. You turn out your pockets.', effect: { gold: -2, debt: 2 } },
    { name: 'The cut rope', when: [debt(2), STORM], weight: 3, once: true, say: 'Your boat is gone. The rope was cut, not torn.', effect: { debt: 3 } },
    { name: 'The reckoning', when: [debt(3), rich(3)], weight: 4, once: true, say: 'Three coins on the scale. It tips. You are free.', effect: { gold: -3, debt: 0 } },
    { name: 'Night fishing', when: [NIGHT, CALM], weight: 2, say: 'The fish come to your lantern, and so does one coin.', effect: { gold: 1 } },
    { name: 'The wreck', when: [NIGHT, STORM], weight: 2, once: true, say: 'A ship breaks on the rocks. Two coins wash ashore.', effect: { gold: 2 } },
    { name: 'The lamp', when: [NIGHT, STORM, poor(0)], weight: 2, once: true, say: 'Wet and broke, you knock. The keeper lets you sleep by the lamp.', effect: { storm: 0 } },
    { name: 'The whale', when: [DAY, CALM], weight: 2, once: true, say: 'It breathes beside your boat. Then the wind turns.', effect: { storm: 1 } },
    { name: 'After the rain', when: [DAY, STORM], weight: 2, say: 'The clouds tear open. The whole town smells of wet stone.', effect: { storm: 0, gold: 1 } },
  ];
  const HOW = ['You pick', 'Weighted draw', 'Most tests wins'];
  const testsOf = (card, P) => (P.order ? card.when : card.when.filter((c) => c.fact !== 'debt'));
  const allowed = (S, P, i) => !S.used.has(i) && (P.filler || !DECK[i].filler) && testsOf(DECK[i], P).every((c) => c.ok(S.world));
  const openCards = (S, P) => DECK.map((_, i) => i).filter((i) => allowed(S, P, i));

  // ---------------------------------------------------------------- the pictures, painted once in three depths
  const INK = '#0b0e2a', DEEP = '#15204f', FOAM = '#d5f0e4', CORAL = '#e4573f', ROSE = '#f29a76', SAND = '#f6dfb0', GOLD = '#ffcc58', RAIN = '#3a4a78', LEAF = '#2f8f6b', PLUM = '#4a2358';
  const CW = 100, CH = 152.6;
  function painter(g) {
    const line = (w = 1.1, color = GOLD) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(); };
    const fill = (color) => { g.fillStyle = color; g.fill(); };
    const poly = (points, close = true) => { g.beginPath(); points.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
    const disc = (x, y, r, color, edge) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (color) fill(color); if (edge) line(edge); };
    const p = {
      g, line, fill, poly, disc,
      sky(...colors) { const s = g.createLinearGradient(0, 0, 0, CH); colors.forEach((c, k) => s.addColorStop(k / (colors.length - 1), c)); g.fillStyle = s; g.fillRect(-20, -20, CW + 40, CH + 40); },
      rays(x, y, r0, r1, n, color = GOLD, w = 1) { for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * TAU, far = k % 2 ? r1 : r1 * 0.74, half = w / 2; poly([[x + Math.cos(a - half / r0) * r0, y + Math.sin(a - half / r0) * r0], [x + Math.cos(a) * far, y + Math.sin(a) * far], [x + Math.cos(a + half / r0) * r0, y + Math.sin(a + half / r0) * r0]]); fill(color); } },
      stars(n, seed, y1 = 90) { for (let k = 0; k < n; k++) { const x = U.hash(k, 1, seed) * CW, y = 6 + U.hash(k, 2, seed) * y1, r = 0.7 + 1.9 * U.hash(k, 3, seed) ** 3; poly([[x, y - r * 1.7], [x + r * 0.3, y - r * 0.3], [x + r * 1.7, y], [x + r * 0.3, y + r * 0.3], [x, y + r * 1.7], [x - r * 0.3, y + r * 0.3], [x - r * 1.7, y], [x - r * 0.3, y - r * 0.3]]); fill(k % 3 ? SAND : GOLD); } },
      moon(x, y, r) { g.beginPath(); g.arc(x, y, r, 0.35 * Math.PI, 1.75 * Math.PI); g.arc(x + r * 0.42, y - r * 0.30, r * 0.80, 1.80 * Math.PI, 0.28 * Math.PI, true); g.closePath(); fill(SAND); line(1); },
      // rows of scallops, like the sea on an old print
      waves(y, rows, tall, base, top, wide = 14) { for (let j = 0; j < rows; j++) { const yy = y + j * tall, shift = (j % 2) * wide / 2; for (let x = -wide * 1.5 + shift; x < CW + wide; x += wide) { g.beginPath(); g.moveTo(x, CH + 20); g.lineTo(x, yy + tall); g.quadraticCurveTo(x, yy, x + wide / 2, yy); g.quadraticCurveTo(x + wide, yy, x + wide, yy + tall); g.lineTo(x + wide, CH + 20); fill(j % 2 ? base : top); g.beginPath(); for (const k of [1, 0.62]) { g.moveTo(x + wide / 2 * (1 - k), yy + tall); g.quadraticCurveTo(x + wide / 2 * (1 - k), yy + tall * (1 - k), x + wide / 2, yy + tall * (1 - k)); g.quadraticCurveTo(x + wide / 2 * (1 + k), yy + tall * (1 - k), x + wide / 2 * (1 + k), yy + tall); } line(0.7); } } },
      boat(x, y, s, sail = CORAL, turn = 0) { g.save(); g.translate(x, y); g.rotate(turn); g.scale(s, s); g.beginPath(); g.moveTo(-14, 0); g.quadraticCurveTo(-10, 8, 0, 8); g.quadraticCurveTo(10, 8, 15, -1); g.closePath(); fill('#6b3226'); line(1); if (sail) { g.beginPath(); g.moveTo(1, -24); g.quadraticCurveTo(14, -12, 11, -3); g.lineTo(1, -3); g.closePath(); fill(sail); line(0.9); poly([[-1, -21], [-1, -3], [-9, -3]]); fill(SAND); line(0.9); g.beginPath(); g.moveTo(0, -27); g.lineTo(0, 1); line(1.2); } g.restore(); },
      cloud(x, y, s, color = RAIN) { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-20, 6); g.arc(-13, 1, 7, Math.PI * 0.8, Math.PI * 1.6); g.arc(-3, -5, 9, Math.PI * 1.1, Math.PI * 1.8); g.arc(9, -1, 7, Math.PI * 1.3, Math.PI * 2.1); g.arc(16, 4, 4, Math.PI * 1.4, Math.PI * 0.5); g.closePath(); fill(color); line(1); g.beginPath(); g.arc(-3, -3, 5, Math.PI, Math.PI * 1.9); g.moveTo(5, 1); g.arc(9, 1, 4, Math.PI, Math.PI * 1.8); line(0.8); g.restore(); },
      rain(seed, n = 26, slant = 5) { g.beginPath(); for (let k = 0; k < n; k++) { const x = U.hash(k, 5, seed) * 110, y = U.hash(k, 6, seed) * 110; g.moveTo(x, y); g.lineTo(x - slant, y + 11); } line(0.7, '#a9c4e6'); },
      bolt(x, y, s) { poly([[x, y], [x + 9 * s, y], [x + 4 * s, y + 13 * s], [x + 11 * s, y + 13 * s], [x - 3 * s, y + 36 * s], [x + 1 * s, y + 18 * s], [x - 6 * s, y + 18 * s]]); fill(SAND); line(0.9); },
      coin(x, y, r, turn = 1) { g.save(); g.translate(x, y); g.scale(turn, 1); disc(0, 0, r, GOLD); disc(0, 0, r * 0.92, '#b9762a'); disc(0, 0, r * 0.78, GOLD); p.rays(0, 0, r * 0.22, r * 0.62, 8, '#b9762a', r * 0.2); disc(0, 0, r * 0.2, '#b9762a'); g.restore(); },
      eye(x, y, r, color = SAND) { g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - r, x + r, y); g.quadraticCurveTo(x, y + r, x - r, y); fill(color); line(0.8); disc(x, y, r * 0.42, INK); },
      rope(points, w = 5) { g.lineCap = 'round'; for (const [size, color] of [[w + 1.6, GOLD], [w, '#c89a5e']]) { g.beginPath(); g.moveTo(...points[0]); for (let k = 1; k < points.length - 1; k += 2) g.quadraticCurveTo(...points[k], ...points[k + 1]); line(size, color); } g.setLineDash([1.4, 3]); g.beginPath(); g.moveTo(...points[0]); for (let k = 1; k < points.length - 1; k += 2) g.quadraticCurveTo(...points[k], ...points[k + 1]); line(w * 0.7, '#8a5f33'); g.setLineDash([]); g.lineCap = 'butt'; },
    };
    return p;
  }

  const ART = [
    // a plain day
    [(p) => { p.sky('#2b8f9a', '#8ccfbd', SAND, ROSE); p.rays(50, 82, 19, 74, 28, '#f7b98a', 3); p.disc(50, 82, 18, CORAL, 1.2); p.disc(50, 82, 13, null, 0.8); },
      (p) => { p.waves(84, 6, 9, '#2a8b91', '#3aa39f', 20); p.boat(66, 92, 0.75, SAND); p.g.beginPath(); for (const [x, y] of [[26, 34], [38, 26], [70, 38]]) { p.g.moveTo(x - 8, y - 2); p.g.quadraticCurveTo(x - 4, y - 6, x, y); p.g.quadraticCurveTo(x + 4, y - 6, x + 8, y - 2); } p.line(1.6, FOAM); },
      (p) => { for (const [x, y] of [[14, 98], [30, 108]]) { p.poly([[x - 5, CH], [x - 4, y], [x + 4, y], [x + 5, CH]]); p.fill('#5a3328'); p.line(1); p.disc(x, y, 5.5, '#7a4a35', 1); } p.rope([[14, 104], [22, 120], [30, 113]], 3); p.g.beginPath(); p.g.ellipse(76, 124, 19, 10, -0.12, 0, TAU); p.fill('#c9803f'); p.line(1.3); p.g.beginPath(); for (const k of [-9, 0, 9]) { p.g.moveTo(74 + k, 117); p.g.lineTo(79 + k, 127); } p.line(1.6, SAND); }],
    // the stranger
    [(p) => { p.sky(INK, DEEP, PLUM); p.stars(26, 3); p.disc(50, 44, 33, '#24346e', 1); p.rays(50, 44, 34, 52, 36, GOLD, 1.2); p.disc(50, 44, 27, SAND, 1); },
      (p) => { const { g } = p; g.beginPath(); g.moveTo(50, 20); g.quadraticCurveTo(70, 26, 70, 54); g.quadraticCurveTo(92, 72, 94, CH + 5); g.lineTo(6, CH + 5); g.quadraticCurveTo(8, 72, 30, 54); g.quadraticCurveTo(30, 26, 50, 20); p.fill('#1c2350'); p.line(1.4); g.beginPath(); g.moveTo(50, 29); g.quadraticCurveTo(63, 34, 62, 54); g.quadraticCurveTo(50, 66, 38, 54); g.quadraticCurveTo(37, 34, 50, 29); p.fill('#060817'); p.line(1); p.disc(44.5, 47, 2.3, GOLD); p.disc(55.5, 47, 2.3, GOLD); g.beginPath(); g.arc(50, 51, 6, 0.25 * Math.PI, 0.75 * Math.PI); p.line(1.2); g.beginPath(); for (const x of [30, 40, 60, 70]) { g.moveTo(50 + (x - 50) * 0.7, 72); g.quadraticCurveTo(x, 100, 50 + (x - 50) * 1.6, 150); } p.line(0.8); },
      (p) => { p.rays(34, 106, 13, 24, 16, SAND, 1.6); p.coin(34, 106, 13); p.rays(66, 98, 13, 24, 16, SAND, 1.6); p.coin(66, 98, 13); }],
    // the collector
    [(p) => { p.sky('#5d1330', '#b43a35', ROSE); p.rays(50, 58, 20, 110, 24, '#d9593f', 5); p.disc(50, 58, 30, '#f2b36c', 1.2); },
      (p) => { const { g } = p; p.poly([[33, 78], [67, 78], [84, CH + 5], [16, CH + 5]]); p.fill('#141433'); p.line(1.3); p.poly([[50, 82], [40, 78], [46, 108]]); p.fill(SAND); p.line(0.7); p.poly([[50, 82], [60, 78], [54, 108]]); p.fill(SAND); p.line(0.7); p.poly([[47, 84], [53, 84], [55, 112], [50, 118], [45, 112]]); p.fill(CORAL); p.line(0.8); g.beginPath(); g.moveTo(39, 48); g.lineTo(61, 48); g.quadraticCurveTo(62, 72, 50, 80); g.quadraticCurveTo(38, 72, 39, 48); p.fill('#e9c39a'); p.line(1); p.disc(56, 58, 5, '#fff6dd', 1.3); p.disc(56, 58, 1.6, INK); p.disc(44.5, 58, 1.6, INK); g.beginPath(); g.moveTo(61, 59); g.quadraticCurveTo(66, 74, 60, 86); p.line(0.8); g.beginPath(); g.moveTo(44, 71); g.lineTo(55, 69); p.line(1.3, INK); p.poly([[36, 46], [34, 8], [66, 8], [64, 46]]); p.fill('#141433'); p.line(1.3); p.poly([[35.6, 38], [35, 30], [65, 30], [64.4, 38]]); p.fill(CORAL); g.beginPath(); g.ellipse(50, 47, 25, 4.5, 0, 0, TAU); p.fill('#141433'); p.line(1.3); },
      (p) => { const { g } = p; g.save(); g.translate(26, 116); g.rotate(-0.4); p.disc(0, -10, 8, null, 3.4); p.disc(0, -10, 8, null, 1); g.beginPath(); g.moveTo(0, -2); g.lineTo(0, 24); g.moveTo(0, 17); g.lineTo(7, 17); g.moveTo(0, 23); g.lineTo(9, 23); p.line(3.4); g.restore(); p.poly([[60, 106], [88, 101], [92, 128], [64, 133]]); p.fill(SAND); p.line(1.2); g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(65 + k, 111.5 + k * 5); g.lineTo(84 + k * 0.8, 108 + k * 5); } p.line(1, '#7a4a35'); }],
    // the cut rope
    [(p) => { p.sky('#0c1230', '#22305f', '#3f6a7a'); p.rain(4, 34, 9); p.bolt(62, 22, 1.25); p.cloud(30, 24, 1.3); p.cloud(76, 18, 1.1, '#2a3766'); },
      (p) => { p.boat(66, 70, 0.8, null, 0.35); const { g } = p; g.beginPath(); g.moveTo(-5, 84); g.bezierCurveTo(8, 50, 34, 44, 40, 66); g.bezierCurveTo(30, 60, 26, 72, 36, 80); g.bezierCurveTo(50, 94, 80, 72, 106, 82); g.lineTo(106, CH + 9); g.lineTo(-5, CH + 9); g.closePath(); p.fill('#1d5f75'); p.line(1.4); for (const [x, y, r] of [[40, 66, 3], [35, 70, 2.4], [43, 72, 2], [31, 60, 2.4]]) p.disc(x, y, r, FOAM, 0.6); g.beginPath(); g.moveTo(2, 90); g.bezierCurveTo(12, 64, 26, 56, 32, 66); g.moveTo(8, 98); g.bezierCurveTo(18, 74, 26, 70, 30, 76); p.line(0.9); p.waves(98, 4, 9, '#17506a', '#1d5f75', 22); },
      (p) => { p.rope([[-6, 128], [18, 104], [36, 116]], 6.5); p.rope([[106, 100], [84, 130], [64, 112]], 6.5); const { g } = p; g.beginPath(); for (const [x, y, d] of [[37, 116, 1], [63, 112, -1]]) for (let k = -3; k <= 3; k++) { g.moveTo(x - d * 2, y); g.lineTo(x + d * (6 + (k % 2) * 2), y + k * 2.2); } p.line(1.1, SAND); }],
    // the reckoning
    [(p) => { p.sky('#0f3a4a', '#1f7a80', '#9ad0b0'); p.rays(50, 52, 12, 100, 32, '#2f9a94', 4); p.disc(50, 52, 34, '#f7d998', 1.3); p.disc(50, 52, 29, null, 0.8); },
      (p) => { const { g } = p; g.save(); g.translate(50, 40); g.rotate(0.14); p.poly([[-38, -1.6], [38, -1.6], [38, 1.6], [-38, 1.6]]); p.fill(GOLD); p.line(1, '#8a5520'); g.restore(); p.poly([[48, 28], [52, 28], [53.5, 122], [46.5, 122]]); p.fill(GOLD); p.line(0.8, '#8a5520'); p.disc(50, 27, 5, CORAL, 1.4); for (const [x, y] of [[12.5, 35], [87.5, 45]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 14, y + 40); g.moveTo(x, y); g.lineTo(x + 14, y + 40); p.line(0.9); g.beginPath(); g.moveTo(x - 16, y + 40); g.quadraticCurveTo(x, y + 60, x + 16, y + 40); g.closePath(); p.fill('#a8602c'); p.line(1.3); } p.rope([[4, 72], [12, 60], [18, 68], [12, 78], [8, 68]], 3); p.poly([[32, 122], [68, 122], [74, 132], [26, 132]]); p.fill('#a8602c'); p.line(1.3); },
      (p) => { p.coin(80, 80, 7); p.coin(93, 80, 7); p.coin(87, 70, 7); }],
    // night fishing
    [(p) => { p.sky(INK, '#17265c', '#24507a', '#0f3350'); p.stars(30, 8, 60); p.moon(24, 26, 13); },
      (p) => { const { g } = p; p.waves(72, 9, 9.5, '#123f5c', '#18506c', 25); p.boat(56, 70, 1.05, null); g.beginPath(); g.moveTo(48, 70); g.quadraticCurveTo(46, 54, 53, 52); g.quadraticCurveTo(61, 54, 60, 70); p.fill('#2b2350'); p.line(1); p.disc(53.5, 48, 5, '#e9c39a', 0.9); g.beginPath(); g.moveTo(45, 47); g.lineTo(62, 45); g.lineTo(54, 38); g.closePath(); p.fill(SAND); p.line(0.9); g.beginPath(); g.moveTo(58, 60); g.lineTo(84, 40); p.line(1.5); g.beginPath(); g.moveTo(84, 40); g.lineTo(84, 112); p.line(0.6); p.rays(36, 62, 5, 15, 12, SAND, 1.4); p.disc(36, 62, 5, '#ffb347', 1.2); },
      (p) => { const { g } = p; for (const [x, y, s, c] of [[26, 104, 1, CORAL], [50, 118, 1.25, ROSE], [72, 104, 0.9, SAND], [30, 128, 0.8, SAND]]) { g.save(); g.translate(x, y); g.scale(s, s); g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(0, -8, 9, 0); g.lineTo(15, -5); g.lineTo(13, 0); g.lineTo(15, 5); g.lineTo(9, 0); g.quadraticCurveTo(0, 8, -10, 0); p.fill(c); p.line(0.9); p.disc(-5, -1, 1.1, INK); g.beginPath(); g.arc(-4, 0, 5, -0.8, 0.8); g.moveTo(3, -3); g.arc(0, 0, 4, -0.7, 0.7); p.line(0.7); g.restore(); } g.beginPath(); g.arc(81, 113, 3, 0, Math.PI); p.line(1.4); }],
    // the wreck
    [(p) => { p.sky('#08111f', '#153a45', '#3b7a6c'); p.rain(9, 34, 12); p.cloud(70, 22, 1.4, '#22404f'); p.cloud(24, 30, 1.1, '#1a3140'); p.bolt(22, 36, 0.8); },
      (p) => { const { g } = p; g.save(); g.translate(50, 84); g.rotate(-0.34); g.beginPath(); g.moveTo(-34, -6); g.lineTo(34, -14); g.quadraticCurveTo(30, 16, 8, 20); g.lineTo(2, 10); g.lineTo(-4, 21); g.quadraticCurveTo(-28, 18, -34, -6); p.fill('#5b2f27'); p.line(1.4); g.beginPath(); for (const k of [0, 6, 12]) { g.moveTo(-31 + k * 0.5, k - 1); g.lineTo(32 - k * 0.6, k - 7); } p.line(0.8); g.beginPath(); g.moveTo(-10, -8); g.lineTo(-14, -62); p.line(3, '#7a4a35'); p.line(1); g.beginPath(); g.moveTo(14, -11); g.lineTo(18, -34); g.lineTo(26, -30); p.line(3, '#7a4a35'); p.line(1); g.beginPath(); g.moveTo(-13, -56); g.quadraticCurveTo(12, -46, 14, -20); g.lineTo(4, -26); g.lineTo(2, -17); g.lineTo(-10, -22); g.closePath(); p.fill(SAND); p.line(1.1); g.restore(); p.poly([[-4, 112], [8, 90], [16, 100], [26, 84], [36, 112]]); p.fill('#1b2b3c'); p.line(1.2); p.poly([[70, 114], [80, 94], [90, 102], [106, 86], [106, 116]]); p.fill('#1b2b3c'); p.line(1.2); p.waves(104, 5, 9, '#1b5f66', '#267a78', 20); },
      (p) => { p.poly([[56, 118], [80, 114], [82, 130], [58, 134]]); p.fill('#8a4f2b'); p.line(1.3); p.poly([[56, 118], [59, 109], [79, 106], [80, 114]]); p.fill('#a8602c'); p.line(1.2); p.disc(69, 122, 2.6, SAND, 1); p.coin(34, 122, 7); p.coin(22, 130, 7, 0.7); }],
    // the lamp
    [(p) => { p.sky('#0a0f2c', '#1d2c62', '#31557d'); p.poly([[50, 40], [-20, 8], [-20, 66]]); p.fill('#f5d98a'); p.poly([[50, 40], [120, 14], [120, 72]]); p.fill('#f5d98a'); p.rays(50, 40, 12, 36, 20, SAND, 2); p.rain(12, 26, 7); },
      (p) => { const { g } = p; p.poly([[41, 54], [59, 54], [66, 118], [34, 118]]); p.fill('#f3ead4'); p.line(1.4); for (const [a, b] of [[66, 78], [90, 102]]) { const w = (y) => 9 + (y - 54) * 0.109; p.poly([[50 - w(a), a], [50 + w(a), a], [50 + w(b), b], [50 - w(b), b]]); p.fill(CORAL); p.line(0.8); } p.poly([[37, 50], [63, 50], [61, 55], [39, 55]]); p.fill('#26305e'); p.line(1.1); p.poly([[42, 32], [58, 32], [58, 50], [42, 50]]); p.fill('#fff3c4'); p.line(1.2); g.beginPath(); g.moveTo(50, 32); g.lineTo(50, 50); p.line(0.9); g.beginPath(); g.moveTo(39, 32); g.quadraticCurveTo(50, 16, 61, 32); g.closePath(); p.fill(CORAL); p.line(1.2); p.disc(50, 20, 2, GOLD); g.beginPath(); g.moveTo(46, 118); g.lineTo(46, 108); g.arc(50, 108, 4, Math.PI, 0); g.lineTo(54, 118); p.fill('#ffbe55'); p.line(1); p.poly([[8, 122], [22, 112], [78, 112], [94, 124]]); p.fill('#22324f'); p.line(1.2); },
      (p) => { p.waves(116, 4, 9, '#164a66', '#1e6078', 18); }],
    // the whale
    [(p) => { p.sky('#1c7f94', '#7fcbbd', SAND); p.rays(76, 30, 11, 34, 18, '#f7b98a', 2.4); p.disc(76, 30, 10, CORAL, 1.1); p.cloud(26, 50, 0.8, '#eaf6e6'); },
      (p) => { const { g } = p; g.beginPath(); g.moveTo(8, 112); g.bezierCurveTo(8, 60, 44, 44, 66, 62); g.bezierCurveTo(82, 76, 82, 100, 74, 118); g.closePath(); p.fill('#1b2f63'); p.line(1.5); g.beginPath(); g.moveTo(20, 118); g.bezierCurveTo(20, 84, 48, 78, 72, 86); g.lineTo(76, 118); g.closePath(); p.fill('#d9ece2'); p.line(1); g.beginPath(); for (let k = 0; k < 6; k++) { g.moveTo(30 + k * 8, 118); g.quadraticCurveTo(30 + k * 8, 98 - k, 38 + k * 7, 87); } p.line(0.8, '#7fa9b0'); p.eye(63, 76, 4.4); g.beginPath(); g.moveTo(26, 88); g.quadraticCurveTo(6, 82, 0, 68); g.quadraticCurveTo(20, 68, 32, 78); p.fill('#24407a'); p.line(1.2); g.beginPath(); for (const k of [-3, -1.6, 0, 1.6, 3]) { g.moveTo(48, 52); g.bezierCurveTo(48 + k, 34, 48 + k * 3.4, 26, 48 + k * 5.4, 34 + Math.abs(k) * 2); } p.line(1.7, '#f4fff8'); },
      (p) => { p.waves(104, 5, 9.5, '#1f7f8e', '#2b979c', 20); p.boat(80, 110, 0.62, CORAL, -0.1); }],
    // after the rain
    [(p) => { p.sky('#3b6ea8', '#8fd0d6', '#f7e6b8'); ['#e4573f', '#f29a50', '#f7d35c', '#57b98a', '#3a86b4', '#6d4a9a'].forEach((c, k) => { p.g.beginPath(); p.g.arc(50, 92, 48 - k * 4.6, Math.PI, 0); p.line(4.8, c); }); p.g.beginPath(); for (const r of [50.5, 22.6]) { p.g.moveTo(50 - r, 92); p.g.arc(50, 92, r, Math.PI, 0); } p.line(1.1); p.cloud(16, 34, 1, '#f4fbf4'); p.cloud(84, 26, 0.9, '#dcebf2'); },
      (p) => { const { g } = p; g.beginPath(); g.moveTo(-5, 104); g.quadraticCurveTo(24, 78, 52, 96); g.quadraticCurveTo(76, 80, 106, 98); g.lineTo(106, CH + 5); g.lineTo(-5, CH + 5); p.fill(LEAF); p.line(1.3); [[14, 84, CORAL], [28, 78, '#f29a50'], [42, 84, '#3a86b4'], [66, 80, '#8a4a7a'], [81, 82, CORAL]].forEach(([x, y, c]) => { p.poly([[x - 6, y + 24], [x - 6, y + 6], [x + 6, y + 6], [x + 6, y + 24]]); p.fill(SAND); p.line(0.9); p.poly([[x - 8, y + 7], [x, y - 5], [x + 8, y + 7]]); p.fill(c); p.line(1); p.poly([[x - 2, y + 24], [x - 2, y + 16], [x + 2, y + 16], [x + 2, y + 24]]); p.fill('#5a3328'); }); },
      (p) => { p.waves(108, 5, 9, '#2f8fa0', '#46a9b0', 22); p.coin(78, 124, 7); }],
  ];
  function glyph(p, mark, x, y, r) {
    const { g } = p;
    if (mark === 'sun') { p.rays(x, y, r * 0.52, r, 10, GOLD, r * 0.24); p.disc(x, y, r * 0.44, GOLD); }
    else if (mark === 'moon') { g.beginPath(); g.arc(x - r * 0.1, y, r * 0.78, 0.3 * Math.PI, 1.7 * Math.PI); g.arc(x + r * 0.26, y, r * 0.66, 1.62 * Math.PI, 0.38 * Math.PI, true); g.closePath(); p.fill(SAND); }
    else if (mark === 'bolt') p.bolt(x - r * 0.12, y - r * 0.9, r * 0.05), 0;
    else if (mark === 'wave') { g.lineCap = 'round'; for (const k of [-0.38, 0.05, 0.48]) { g.beginPath(); g.moveTo(x - r * 0.8, y + k * r); g.quadraticCurveTo(x - r * 0.4, y + (k - 0.42) * r, x, y + k * r); g.quadraticCurveTo(x + r * 0.4, y + (k + 0.42) * r, x + r * 0.8, y + k * r); p.line(r * 0.17, '#9fe3dc'); } g.lineCap = 'butt'; }
    else if (mark.startsWith('knot')) { const n = +mark[4]; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r * 0.92, y); g.lineTo(x + r * 0.92, y); p.line(r * 0.2, '#c89a5e'); for (let k = 0; k < 3; k++) p.disc(x + (k - 1) * r * 0.56, y, r * 0.27, k < n ? CORAL : '#2a1838', k < n ? 0.8 : 0.5); g.lineCap = 'butt'; }
  }

  const CELL_W = 384, CELL_H = 586, UNIT = CELL_W / CW, BACK = 0, DISC = (k) => 1 + k; // cells of the fourth row
  function paintAtlas() {
    const sheet = document.createElement('canvas'); sheet.width = CELL_W * 10; sheet.height = CELL_H * 4;
    const g = sheet.getContext('2d'), p = painter(g);
    const cell = (col, row, paint) => { g.save(); g.beginPath(); g.rect(col * CELL_W, row * CELL_H, CELL_W, CELL_H); g.clip(); g.translate(col * CELL_W, row * CELL_H); g.scale(UNIT, UNIT); g.lineJoin = 'round'; paint(); g.restore(); };
    ART.forEach((layers, col) => layers.forEach((paint, row) => cell(col, row, () => {
      paint(p);
      if (row < 2) return;
      // the frame and the name belong to the front
      g.fillStyle = INK; g.beginPath(); g.rect(0, 0, CW, CH); g.roundRect(5, 5, CW - 10, CH - 27, 4); g.fill('evenodd');
      g.beginPath(); g.roundRect(5, 5, CW - 10, CH - 27, 4); p.line(1.4); g.beginPath(); g.roundRect(2.4, 2.4, CW - 4.8, CH - 4.8, 5); p.line(0.9);
      for (const x of [5, CW - 5]) p.disc(x, CH - 22, 2.4, GOLD);
      g.fillStyle = GOLD; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 12; do g.font = U.font(size -= 0.25, 700); while (g.measureText(DECK[col].name).width > CW - 13); g.fillText(DECK[col].name, CW / 2, CH - 11.6);
    })));
    cell(BACK, 3, () => { g.fillStyle = '#131a48'; g.fillRect(0, 0, CW, CH); for (let y = 0; y < 13; y++) for (let x = 0; x < 9; x++) { g.beginPath(); for (const r of [6.2, 4.2, 2.2]) { g.moveTo(x * 12.5 + (y % 2) * 6.25 + r, y * 12.5); g.arc(x * 12.5 + (y % 2) * 6.25, y * 12.5, r, 0, TAU); } p.line(0.5, '#3c4a93'); } p.disc(50, CH / 2, 30, '#131a48', 1.4); p.rays(50, CH / 2, 9, 28, 16, GOLD, 4); p.disc(50, CH / 2, 9, CORAL, 1.4); p.eye(50, CH / 2, 6); g.beginPath(); g.roundRect(5, 5, CW - 10, CH - 10, 5); p.line(1.6); });
    ['sun', 'moon', 'wave', 'bolt', 'coin', 'knot0', 'knot1', 'knot2', 'knot3'].forEach((mark, k) => cell(DISC(k), 3, () => {
      const tint = { sun: '#b8472f', moon: '#1c2760', wave: '#176a74', bolt: '#3a3f6e', coin: '#7a4414' }[mark] || '#472050';
      p.disc(50, 50, 49, GOLD); p.disc(50, 50, 44, '#8a5520'); p.disc(50, 50, 42, tint, 1.6); for (let n = 0; n < 40; n++) { const a = n / 40 * TAU; p.disc(50 + Math.cos(a) * 46.5, 50 + Math.sin(a) * 46.5, 1.1, '#8a5520'); }
      if (mark === 'coin') { p.coin(50, 50, 33); return; }
      g.save(); g.translate(50, 50); g.scale(2, 2); glyph(p, mark, 0, 0, mark.startsWith('knot') ? 19 : 16); g.restore();
    }));
    const texture = new T.CanvasTexture(sheet); texture.minFilter = T.LinearMipmapLinearFilter; texture.magFilter = T.LinearFilter; texture.flipY = false; texture.generateMipmaps = true;
    return texture;
  }

  // ---------------------------------------------------------------- shaders: everything is placed in canvas pixels
  const NOISE = `
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    uniform float uTime, uDim, uGlow; uniform vec3 uLight; uniform vec2 uCanvas;
    vec3 candle(vec3 p, out vec3 L) { vec3 d = uLight - p; float far = length(d); L = d / far; return vec3(1.0, 0.66, 0.36) * uGlow * 2.7 / (1.0 + far * far / 95000.0); }
    vec3 finish(vec3 c) { c = max(c, 0.0); c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) + (hash(gl_FragCoord.xy) - 0.5) / 255.0; }`;
  const TABLE_VERT = `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const TABLE_FRAG = `${NOISE}
    varying vec2 vUv;
    void main() {
      vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uCanvas; vec3 L, light = candle(vec3(p, 0.0), L);
      float nap = noise(p * vec2(0.9, 0.16)) * 0.5 + noise(p * vec2(0.25, 1.1) + 9.0) * 0.5, fold = noise(p * 0.006 + 3.0) * 0.6 + noise(p * 0.017) * 0.4;
      vec3 cloth = mix(vec3(0.012, 0.034, 0.060), vec3(0.030, 0.078, 0.100), fold) * (0.6 + 0.8 * nap);
      vec2 q = p - vec2(320.0, 296.0); float r = length(q), a = atan(q.y, q.x), thread = 0.0;
      for (int k = 0; k < 4; k++) { float ring = k == 0 ? 262.0 : k == 1 ? 270.0 : k == 2 ? 318.0 : 322.0; thread += smoothstep(1.6, 0.5, abs(r - ring)); }
      float petal = abs(sin(a * 12.0)) * 40.0 + 272.0; thread += smoothstep(2.2, 0.6, abs(r - petal)) * step(270.0, r); float stitch = 0.55 + 0.45 * sin(a * 700.0);
      vec3 c = cloth * (light * (0.35 + 0.65 * L.z) + vec3(0.08, 0.11, 0.24)) + vec3(0.95, 0.62, 0.25) * min(thread, 1.0) * stitch * light * 0.28;
      c *= mix(1.0, 0.32, uDim) * (1.0 - 0.45 * pow(length((vUv - 0.5) * vec2(1.0, 1.1)) * 1.3, 2.5));
      gl_FragColor = vec4(finish(c), 1.0);
    }`;
  const CARD_VERT = `
    attribute vec4 aSpot, aTurn, aLook, aSize; uniform vec2 uCanvas; uniform float uShadow;
    varying vec2 vUv; varying vec3 vWorld, vNormal, vEye; varying vec4 vLook; varying float vSide, vRound;
    void main() {
      vec2 size = aSize.xy * aSpot.w; vec3 p = vec3(position.xy * size * (1.0 + uShadow * 0.22), 0.0);
      float cx = cos(aTurn.x), sx = sin(aTurn.x), cy = cos(aTurn.y), sy = sin(aTurn.y), cz = cos(aTurn.z), sz = sin(aTurn.z);
      mat3 turn = mat3(cz, sz, 0, -sz, cz, 0, 0, 0, 1) * mat3(1, 0, 0, 0, cx, sx, 0, -sx, cx) * mat3(cy, 0, -sy, 0, 1, 0, sy, 0, cy);
      p = turn * p + vec3(aSpot.xy, aSpot.z * (1.0 - uShadow)); if (uShadow > 0.5) p.xy += vec2(-5.0, 9.0) * (0.4 + aSpot.z * 0.018);
      vec3 eye = vec3(uCanvas * 0.5, 1100.0); vNormal = turn * vec3(0, 0, 1); vEye = (eye - p) * turn; vWorld = p; vUv = position.xy * (1.0 + uShadow * 0.22) + 0.5; vLook = aLook; vSide = sign(dot(vNormal, eye - p)); vRound = aSize.z;
      float w = (1100.0 - p.z) / 1100.0; vec2 s = (p.xy - uCanvas * 0.5) / (uCanvas * 0.5); gl_Position = vec4(s.x, -s.y, 0.0, w);
    }`;
  const CARD_FRAG = `${NOISE}
    uniform sampler2D uSheet; uniform float uShadow;
    varying vec2 vUv; varying vec3 vWorld, vNormal, vEye; varying vec4 vLook; varying float vSide, vRound;
    vec4 art(vec2 uv, float col, float row) { vec2 q = clamp(uv, 0.002, 0.998); return textureGrad(uSheet, (vec2(col, row) + q) / vec2(10.0, 4.0), dFdx(vUv) / vec2(10.0, 4.0), dFdy(vUv) / vec2(10.0, 4.0)); }
    float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    vec3 lin(vec3 c) { return c * c; }
    void main() {
      float open = vLook.x, hot = vLook.w, d = vRound > 0.5 ? length(vUv - 0.5) - 0.5 : box((vUv - 0.5) * vec2(1.0, 1.526), vec2(0.5, 0.763), 0.055);
      if (uShadow > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, smoothstep(0.09, -0.10, d) * 0.62); return; }
      float aa = fwidth(d), cover = smoothstep(aa * 0.7, -aa * 0.7, d); if (cover < 0.01) discard;
      vec3 E = normalize(vEye); vec2 uv = vUv, lean = E.xy / max(E.z, 0.35); vec3 c; float sky = 0.0;
      if (vRound > 0.5) c = lin(art(vec2(uv.x, uv.y / 1.526), vLook.y, 3.0).rgb);
      else if (vSide < 0.0) c = lin(art(vec2(1.0 - uv.x, uv.y), 0.0, 3.0).rgb);
      else {
        // three sheets behind one another: what lies deeper slides more when the card leans
        vec4 back = art(uv - lean * 0.13, vLook.y, 0.0), mid = art(uv - lean * 0.055, vLook.y, 1.0), front = art(uv, vLook.y, 2.0);
        c = mix(mix(back.rgb, mid.rgb / max(mid.a, 0.01), mid.a), front.rgb / max(front.a, 0.01), front.a); sky = (1.0 - mid.a) * (1.0 - front.a); c = lin(c);
      }
      vec3 metal = lin(vec3(1.0, 0.80, 0.345)); float gold = smoothstep(0.20, 0.04, distance(c, metal));
      vec3 N = normalize(vNormal * vSide), V = normalize(vec3(uCanvas * 0.5, 1100.0) - vWorld), L, light = candle(vWorld, L); light += vec3(0.16, 0.19, 0.34);
      vec3 rough = normalize(N + vec3(noise(vUv * 90.0) - 0.5, noise(vUv * 90.0 + 40.0) - 0.5, 0.0) * 0.22 * gold), half1 = normalize(L + V);
      float shine = pow(max(dot(rough, half1), 0.0), 26.0), soft = pow(max(dot(N, half1), 0.0), 7.0);
      vec3 matte = c * light * (0.30 + 0.85 * max(dot(N, L), 0.0)), sheen = metal * (0.24 + 0.55 * soft + 2.6 * shine) * light;
      vec3 lit = mix(matte + vec3(0.7) * shine * 0.10, sheen, gold);
      // foil: the angle picks the color, as in a grating
      float ring = length((vUv - vec2(0.5, 0.42)) * vec2(1.0, 1.526)), h = dot(lean, vec2(1.5, 1.1)) + dot(vUv, vec2(0.55, 0.85)) + uTime * 0.06, fan = 0.5 + 0.5 * sin(atan(vUv.y - 0.42, vUv.x - 0.5) * 24.0 + ring * 8.0);
      vec3 rainbow = 0.5 + 0.5 * cos(6.283 * (h * 1.4 + ring * 0.5 + vec3(0.0, 0.33, 0.67))); float band = pow(0.5 + 0.5 * sin(h * 6.0 + uTime * 0.5), 3.0), foil = vRound > 0.5 ? 0.0 : (0.30 + 0.70 * sky) * step(0.0, vSide);
      vec2 grain = vUv * vec2(46.0, 70.0); float speck = hash(floor(grain)); float star = step(0.93, speck) * smoothstep(0.5, 0.1, length(fract(grain) - 0.5)) * pow(0.5 + 0.5 * sin(speck * 900.0 + h * 26.0), 14.0);
      vec3 awake = lit * 1.25 + c * 0.16 + rainbow * foil * (0.10 + 0.50 * band * (0.45 + 0.55 * fan)) * (0.35 + c) * (0.6 + 0.4 * uGlow) + (rainbow * 0.5 + 0.5) * star * foil * 1.6;
      float grey = dot(lit, vec3(0.3, 0.5, 0.2)); vec3 asleep = mix(vec3(grey), lit, 0.30) * vec3(0.30, 0.36, 0.58) * 0.62;
      if (vSide < 0.0) asleep = lit * 0.45;
      vec3 result = mix(asleep, awake, vRound > 0.5 ? 1.0 : open);
      result += (metal * 1.6 + 0.2) * hot * smoothstep(-0.05, 0.0, d) * 1.4;
      result *= mix(1.0, vLook.z, uDim);
      gl_FragColor = vec4(finish(result), cover);
    }`;
  const SPARK_VERT = `attribute vec4 aSpot, aLook; uniform vec2 uCanvas; varying vec2 vUv; varying vec4 vTint; void main() { vUv = position.xy * 2.0; vTint = aLook; vec2 p = aSpot.xy + position.xy * aSpot.w * 2.0, s = (p - uCanvas * 0.5) / (uCanvas * 0.5); gl_Position = vec4(s.x, -s.y, 0.0, 1.0); }`;
  const SPARK_FRAG = `varying vec2 vUv; varying vec4 vTint; void main() { float r = length(vUv), d = 1.0 - min(1.0, r); gl_FragColor = vec4((vTint.rgb * d * d * d + smoothstep(0.30, 0.10, r) * 0.8) * vTint.a, 0.0); }`;

  // ---------------------------------------------------------------- stage: built once for the page
  const ITEMS = 24, SPARKS = 420;
  let stage;
  function open() {
    if (stage) return stage;
    if (!T || !GL.ok()) return null;
    const v = (value) => ({ value }), shared = { uTime: v(0), uDim: v(0), uGlow: v(1), uLight: v(new T.Vector3(320, -40, 210)), uCanvas: v(new T.Vector2(W, H)), uSheet: v(paintAtlas()) };
    // the names are painted into the pictures, so paint again if the font came late
    const type = U.font(12, 700); if (!document.fonts.check(type)) document.fonts.load(type).then(() => { shared.uSheet.value.dispose(); shared.uSheet.value = paintAtlas(); });
    const each = (size, count) => Object.assign(new T.BufferAttribute(new Float32Array(count * size), size), { isInstancedBufferAttribute: true, meshPerAttribute: 1 });
    const buffers = { aSpot: each(4, ITEMS), aTurn: each(4, ITEMS), aLook: each(4, ITEMS), aSize: each(4, ITEMS) }, lights = { aSpot: each(4, SPARKS), aLook: each(4, SPARKS) };
    const many = (attributes) => { const base = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = base.index; g.setAttribute('position', base.attributes.position); for (const [name, attribute] of Object.entries(attributes)) g.setAttribute(name, attribute); return g; };
    const flat = { depthTest: false, depthWrite: false, side: T.DoubleSide };
    const mesh = (geometry, vertexShader, fragmentShader, more) => { const scene = new T.Scene(), m = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, uShadow: v(0) }, ...flat, ...more })); m.frustumCulled = false; scene.add(m); return { scene, m }; };
    const table = mesh(new T.PlaneGeometry(2, 2), TABLE_VERT, TABLE_FRAG), cards = mesh(many(buffers), CARD_VERT, CARD_FRAG, { transparent: true }), sparks = mesh(many(lights), SPARK_VERT, SPARK_FRAG, { transparent: true, premultipliedAlpha: true });
    return (stage = { shared, buffers, lights, table, cards, sparks, camera: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sharp: 2, slow: 0, last: 0 });
  }

  // ---------------------------------------------------------------- places on the table
  const CARD = [113, 172.4], COIN = 74, ROWS = [203, 385];
  const homeOf = (i) => [71 + (i % 5) * 124.5, ROWS[i < 5 ? 0 : 1]];
  const COINS = ['night', 'storm', 'gold', 'debt'], coinAt = (k) => [44 + k * 156, 52];
  const faceOf = (world, k) => (k === 0 ? (world.night ? 1 : 0) : k === 1 ? (world.storm ? 3 : 2) : k === 2 ? 4 : 5 + world.debt);
  const spell = (world, k) => (k === 0 ? (world.night ? 'Night' : 'Day') : k === 1 ? (world.storm ? 'Storm' : 'Calm') : k === 2 ? `${world.gold} gold` : world.debt ? `Debt ${world.debt}` : 'No debt');
  function screen(x, y, z) { const w = (1100 - z) / 1100; return [W / 2 + (x - W / 2) / w, H / 2 + (y - H / 2) / w]; }

  // ---------------------------------------------------------------- the game
  const say = (S, words, color = C.ink) => { S.words = words; S.tone = color; S.saidAt = S.t; };
  function deal(S) {
    S.world = { ...START }; S.used = new Set(); S.draws = 0; S.phase = 'deal'; S.clock = 0; S.card = -1; S.told = false;
    S.cards.forEach((c, i) => { Object.assign(c, { x: W / 2 + i, y: H + 160 + i * 3, z: 30 + i, s: 1, rx: 0, ry: Math.PI, rz: (U.hash(i, 3) - 0.5) * 1.6, open: 0, hot: 0, due: 0.05 * i }); });
    say(S, '');
  }
  function setFact(S, k, value) { const fact = COINS[k]; if (S.world[fact] === value) return; S.world[fact] = value; S.coins[k].spin += Math.PI * 2; S.coins[k].face = null; S.coins[k].pulse = 1; }
  function turnCoin(S, k) { const w = S.world; setFact(S, k, k < 2 ? 1 - w[COINS[k]] : k === 2 ? (w.gold + 1) % 6 : (w.debt + 1) % 4); say(S, ''); S.told = false; }
  function choose(S, P, wish) {
    const list = openCards(S, P);
    if (!list.length) return -1;
    if (P.how === HOW[0]) return wish ?? list[Math.floor(S.random() * list.length)];
    if (P.how === HOW[1]) { let r = S.random() * list.reduce((a, i) => a + DECK[i].weight, 0); for (const i of list) { r -= DECK[i].weight; if (r <= 0) return i; } return list[0]; }
    const most = Math.max(...list.map((i) => testsOf(DECK[i], P).length)), best = list.filter((i) => testsOf(DECK[i], P).length === most);
    return best[Math.floor(S.random() * best.length)];
  }
  function draw(S, P, wish) {
    const i = choose(S, P, wish);
    if (i < 0) return;
    S.card = i; S.clock = 0; S.phase = P.how === HOW[0] ? 'play' : 'spin'; S.paid = false; S.broke = (DECK[i].effect.gold || 0) < 0 && !S.world.gold; S.list = openCards(S, P); say(S, '');
    S.odd = !P.order && DECK[i].when.some((c) => c.fact === 'debt' && !c.ok(S.world)); // only possible when nothing checks the number
  }
  function pay(S) {
    const { effect, once } = DECK[S.card], at = S.cards[S.card];
    COINS.forEach((fact, k) => { if (!(fact in effect)) return; const value = fact === 'gold' ? clamp(S.world.gold + effect.gold, 0, 5) : effect[fact]; if (value !== S.world[fact]) { const [x, y] = coinAt(k); S.flights.push({ from: screen(at.x, at.y, at.z), to: [x, y], t: 0, k, value }); } });
    S.flights.push({ from: screen(at.x, at.y, at.z), to: coinAt(0), t: -0.15, k: 0, value: 1 - S.world.night, soft: true });
    if (once) S.used.add(S.card);
  }
  function why(S, P, i) {
    if (S.used.has(i)) return `${DECK[i].name} has happened. It happens once.`;
    if (DECK[i].filler) return 'The fallback is off, so this card stays shut.';
    const c = testsOf(DECK[i], P).find((q) => !q.ok(S.world)), w = S.world;
    S.coins[COINS.indexOf(c.fact)].pulse = 1;
    const need = { sun: 'day', moon: 'night', bolt: 'a storm', wave: 'calm water' }[c.mark] || (c.fact === 'debt' ? (c.want ? `debt at ${c.want}` : 'no debt') : c.want ? `${c.mark[0] === '≥' ? 'at least' : 'at most'} ${c.want} gold` : 'an empty purse');
    return `Shut: it needs ${need}. Now: ${spell(w, COINS.indexOf(c.fact)).toLowerCase()}.`;
  }

  const over = (S, x, y) => { for (let i = 0; i < 10; i++) { const [hx, hy] = homeOf(i); if (Math.abs(x - hx) < CARD[0] / 2 + 3 && Math.abs(y - hy) < CARD[1] / 2 + 3) return i; } return -1; };
  const overCoin = (x, y) => (y < 104 ? clamp(Math.floor((x - 4) / 156), 0, 3) : -1);

  function yourTurn(S, P, I) {
    const m = I.mouse, list = openCards(S, P);
    S.hand = null; S.hover = m.inside ? over(S, m.x, m.y) : S.keyed ?? -1;
    if (S.phase === 'play' && S.clock > 0.7 && (m.clicked || I.pressed.has('Space'))) { S.clock = Math.max(S.clock, 3.2); return; }
    if (S.phase !== 'idle') return;
    if (m.clicked) {
      const coin = overCoin(m.x, m.y), i = over(S, m.x, m.y);
      if (coin >= 0) turnCoin(S, coin);
      else if (i >= 0 && P.how === HOW[0]) { if (allowed(S, P, i)) draw(S, P, i); else { say(S, why(S, P, i), C.bad); S.cards[i].shake = 1; } }
      else if (i >= 0) { if (list.length && allowed(S, P, i)) draw(S, P); else if (i >= 0) { say(S, why(S, P, i), C.bad); S.cards[i].shake = 1; } }
    }
    ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((code, k) => { if (I.pressed.has(code)) turnCoin(S, k); });
    const step = (I.pressed.has('ArrowRight') || I.pressed.has('ArrowDown') ? 1 : 0) - (I.pressed.has('ArrowLeft') || I.pressed.has('ArrowUp') ? 1 : 0);
    if (step && list.length) S.keyed = list[(list.indexOf(S.keyed) + step + list.length) % list.length];
    if (I.pressed.has('Space')) draw(S, P, list.includes(S.keyed) ? S.keyed : undefined);
  }
  // The hand that plays when nobody else does: it turns a coin now and then, and draws.
  function selfPlay(S, P, dt) {
    S.keyed = null; S.hover = -1;
    if (S.phase !== 'idle') { if (S.hand) S.hand.y = toward(S.hand.y, H + 60, 3, dt); return; }
    S.hand ||= { x: W * 0.6, y: H + 40 };
    const list = openCards(S, P);
    if (!S.plan) { const coin = !list.length || S.draws % 2 === 1 ? (S.world.debt === 2 && !S.world.storm ? 1 : Math.floor(S.random() * 2)) : -1, most = Math.max(...list.map((i) => DECK[i].weight)), best = list.filter((i) => DECK[i].weight === most); S.plan = coin >= 0 && S.turned !== S.draws ? { coin } : { card: P.how === HOW[0] ? best[Math.floor(S.random() * best.length)] : choose(S, P) }; S.clock = 0; }
    const p = S.plan;
    if (p.coin === undefined && !list.includes(p.card)) { S.plan = null; return; }
    const [x, y] = p.coin !== undefined ? coinAt(p.coin) : homeOf(p.card); S.hand.x = toward(S.hand.x, x + 8, 6, dt); S.hand.y = toward(S.hand.y, y + 14, 6, dt);
    if (p.card >= 0 && S.clock > 0.4) S.hover = p.card;
    if (S.clock > (p.coin !== undefined ? 1.1 : 1.5)) { S.plan = null; S.clock = 0; if (p.coin !== undefined) { turnCoin(S, p.coin); S.turned = list.length || openCards(S, P).length ? S.draws : -1; } else draw(S, P, p.card); }
  }

  function advance(S, P, dt, playing) {
    if (S.phase === 'deal' && S.clock > 1.3) { S.phase = 'idle'; S.clock = 0; }
    if (S.phase === 'spin') { const n = S.list.length, u = clamp(S.clock / (n > 1 ? 1.5 : 0.4), 0, 1), stop = S.list.indexOf(S.card), laps = n * Math.max(1, Math.round(9 / n)) + stop; S.lit = S.list[Math.floor(laps * (1 - (1 - u) ** 2.2) + 1e-6) % n]; if (u >= 1) { S.phase = 'play'; S.clock = 0; } }
    if (S.phase === 'play') { if (!S.paid && S.clock > (playing ? 0.9 : 1.5)) { S.paid = true; pay(S); } if (S.clock > (playing ? 4.6 : 3.6)) { if (!S.paid) pay(S); S.phase = 'back'; S.clock = 0; S.draws++; } }
    if (S.phase === 'back' && S.clock > 0.6 && !S.flights.length) { S.phase = 'idle'; S.clock = 0; S.card = -1; S.plan = null; S.told = false; }
    if (S.phase === 'idle' && !openCards(S, P).length && !S.told) { S.told = true; say(S, 'No card may happen now. The player gets an empty screen.', C.bad); }
    if (S.phase === 'idle' && !playing && S.draws >= 11 && !S.plan) deal(S);
    for (const f of S.flights) { f.t += dt; if (f.t > 0.75) { setFact(S, f.k, f.value); f.done = true; } }
    S.flights = S.flights.filter((f) => !f.done);
  }

  function settle(S, P, dt) {
    const focus = S.phase === 'play' ? S.card : -1;
    S.dim = toward(S.dim, focus >= 0 ? 1 : 0, 6, dt);
    S.cards.forEach((c, i) => {
      c.due -= dt; if (c.due > 0) return;
      const [hx, hy] = homeOf(i), awake = allowed(S, P, i), used = S.used.has(i) && focus !== i, big = focus === i, lit = S.phase === 'spin' && S.lit === i, hover = S.hover === i && S.phase === 'idle';
      const float = awake ? Math.sin(S.t * 1.4 + i * 1.3) : 0, lean = S.lean, shake = (c.shake = Math.max(0, (c.shake || 0) - dt * 2.6)) * Math.sin(S.t * 46) * 5;
      const goal = big ? { x: 178, y: 306, z: 150, s: 1.92, rx: Math.sin(S.t * 1.1) * 0.13 + lean[1] * 0.35, ry: Math.sin(S.t * 0.83) * 0.30 + lean[0] * 0.5, rz: -0.03 }
        : { x: hx + shake, y: hy - (awake ? 3 : 0), z: awake ? 14 + float * 4 + (hover || lit ? 40 : 0) : 1, s: used ? 0.94 : 1, rx: awake ? float * 0.06 + (hover ? 0.12 : 0) - lean[1] * 0.25 : 0, ry: used ? Math.PI : awake ? Math.cos(S.t * 1.1 + i) * 0.14 + lean[0] * 0.25 : 0, rz: (U.hash(i, 9) - 0.5) * (awake ? 0.02 : 0.05) };
      const rate = big || S.phase === 'back' ? 7 : 8;
      for (const key of ['x', 'y', 'z', 's', 'rx', 'ry', 'rz']) c[key] = toward(c[key], goal[key], rate, dt);
      c.open = toward(c.open, awake || big ? 1 : 0, 7, dt); c.hot = toward(c.hot, lit || hover ? 1 : 0, 14, dt);
    });
    S.coins.forEach((c, k) => { c.ry = toward(c.ry, c.spin, 6, dt); c.pulse = Math.max(0, c.pulse - dt * 1.2); if (c.face === null) { if (c.spin - c.ry < Math.PI) c.face = c.shown = faceOf(S.world, k); } else c.shown = c.face = faceOf(S.world, k); });
  }

  // ---------------------------------------------------------------- the picture
  function render(ctx, S) {
    const s = open();
    if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, H - 20, C.bad, 14, 'center'); return; }
    const r = GL.get(), now = performance.now(), gap = now - s.last, { shared, buffers, lights } = s; s.last = now;
    // A slow computer gets a softer picture instead of a slower one.
    if (gap < 200) s.slow = toward(s.slow, gap > 21 ? 1 : 0, 1, 0.02);
    if (s.slow > 0.75 && s.sharp > 0.9) { s.sharp *= 0.8; s.slow = 0; }
    const flicker = 1 + 0.05 * Math.sin(S.t * 11) * Math.sin(S.t * 4.3) + 0.04 * Math.sin(S.t * 2.1);
    shared.uTime.value = S.t; shared.uDim.value = S.dim; shared.uGlow.value = flicker; shared.uLight.value.set(330 + Math.sin(S.t * 0.9) * 26 + S.lean[0] * 160, 60 + Math.sin(S.t * 1.3) * 12 + S.lean[1] * 120, 230);
    let n = 0;
    const put = (x, y, z, scale, rx, ry, rz, look, w, h, round) => { buffers.aSpot.array.set([x, y, z, scale], n * 4); buffers.aTurn.array.set([rx, ry, rz, 0], n * 4); buffers.aLook.array.set(look, n * 4); buffers.aSize.array.set([w, h, round, 0], n * 4); n++; };
    S.coins.forEach((c, k) => { const [x, y] = coinAt(k); put(x, y, 10 + Math.sin(clamp((c.spin - c.ry) / TAU, 0, 1) * Math.PI) * 60, 1 + c.pulse * 0.10 * Math.sin(c.pulse * 9), 0.06 * Math.sin(S.t + k), c.ry + 0.16 * Math.sin(S.t * 0.8 + k * 2), 0, [1, DISC(c.shown), 1, c.pulse * 0.8], COIN, COIN, 1); });
    S.cards.map((c, i) => [c, i]).sort((a, b) => a[0].z - b[0].z).forEach(([c, i]) => put(c.x, c.y, c.z, c.s, c.rx, c.ry, c.rz, [c.open, i, i === S.card ? 1 : 0.15, c.hot], ...CARD, 0));
    for (const b of Object.values(buffers)) b.needsUpdate = true;
    s.cards.m.geometry.instanceCount = n;
    let q = 0;
    const spark = (x, y, size, tint, alpha) => { if (q < SPARKS && alpha > 0.01) { lights.aSpot.array.set([x, y, 0, size], q * 4); lights.aLook.array.set([...tint, alpha], q * 4); q++; } };
    for (const f of S.flights) if (f.t > 0) for (let k = 0; k < 26; k++) { const u = ease(clamp((f.t - k * 0.010) / 0.75, 0, 1)), arc = Math.sin(u * Math.PI), jx = (U.hash(k, 1, f.k) - 0.5) * 34 * arc, jy = (U.hash(k, 2, f.k) - 0.5) * 34 * arc; spark(lerp(f.from[0], f.to[0], u) + jx, lerp(f.from[1], f.to[1], u) - arc * 60 + jy, f.soft ? 9 : 14, f.soft ? [0.35, 0.45, 0.9] : [1, 0.62, 0.22], 0.8 * (1 - k / 30)); }
    S.coins.forEach((c, k) => { if (c.pulse > 0) { const [x, y] = coinAt(k); spark(x, y, 80, [1, 0.6, 0.25], c.pulse * 0.6); } });
    for (let k = 0; k < 46; k++) { const age = (S.t * 0.045 + U.hash(k, 21)) % 1; spark(U.hash(k, 22) * W + Math.sin(S.t * 0.4 + k) * 20, H * (1.05 - age * 1.1), 2.2 + 2 * U.hash(k, 23), [1, 0.7, 0.4], 0.32 * Math.sin(age * Math.PI)); }
    lights.aSpot.needsUpdate = lights.aLook.needsUpdate = true; s.sparks.m.geometry.instanceCount = q;
    const d = Math.min(ctx.getTransform().a || 1, s.sharp), pw = Math.round(W * d), ph = Math.round(H * d);
    r.setSize(pw, ph, false); r.setViewport(0, 0, pw, ph); r.setClearColor(0x000000, 1); r.autoClear = false; r.clear();
    r.render(s.table.scene, s.camera); s.cards.m.material.uniforms.uShadow.value = 1; r.render(s.cards.scene, s.camera); s.cards.m.material.uniforms.uShadow.value = 0; r.render(s.cards.scene, s.camera); r.render(s.sparks.scene, s.camera); r.autoClear = true;
    ctx.drawImage(r.domElement, 0, 0, W, H);
  }

  // ---------------------------------------------------------------- words and marks on top
  function write(ctx, words, x, y, size, color, align = 'left', weight = 600) { ctx.font = U.font(size, weight); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(words, x, y); }
  function wrap(ctx, words, x, y, size, room, step, color) { ctx.font = U.font(size, 500); let line = ''; for (const word of words.split(' ')) { if (ctx.measureText(`${line} ${word}`).width > room && line) { write(ctx, line, x, y, size, color, 'left', 500); y += step; line = word; } else line = line ? `${line} ${word}` : word; } write(ctx, line, x, y, size, color, 'left', 500); return y + step; }
  function mark(ctx, c, x, y, r, good) {
    U.circle(ctx, x, y, r, c.fact === 'debt' ? '#5a2468' : C.bg + 'f0'); ctx.lineWidth = 2; U.circle(ctx, x, y, r, null, good ? C.good : C.bad); ctx.lineWidth = 1;
    if (c.fact === 'gold') { write(ctx, c.want ? c.mark : '0', x, y + r * 0.40, r * 1.05, GOLD, 'center', 700); return; }
    if (c.fact === 'debt') { write(ctx, String(c.want), x, y + r * 0.42, r * 1.2, SAND, 'center', 700); return; }
    glyph(painter(ctx), c.mark, x, y, r * 0.72); ctx.lineWidth = 1;
  }
  function overlay(ctx, S, P) {
    const quiet = 1 - S.dim;
    COINS.forEach((_, k) => { const [x, y] = coinAt(k), words = spell(S.world, k); ctx.shadowColor = C.bg; ctx.shadowBlur = 8; write(ctx, words, x + 43, y + 7, 20, C.ink); ctx.shadowBlur = 0; });
    ctx.globalAlpha = quiet;
    if (quiet > 0.05 && S.phase !== 'deal') S.cards.forEach((c, i) => {
      if (S.used.has(i) || (S.card === i && S.phase === 'back')) return;
      const tests = testsOf(DECK[i], P), n = tests.length; if (c.due > 0) return;
      tests.forEach((t, k) => { const [x, y] = screen(c.x + (k - (n - 1) / 2) * 32, c.y + 47, c.z); mark(ctx, t, x, y, 13.5, t.ok(S.world)); });
      if (allowed(S, P, i) && P.how !== HOW[0]) { const list = openCards(S, P), total = list.reduce((a, j) => a + DECK[j].weight, 0), [x, y] = screen(c.x, c.y - 66, c.z), words = P.how === HOW[1] ? `${Math.round(DECK[i].weight / total * 100)}%` : `${n} test${n === 1 ? '' : 's'}`; ctx.font = U.font(16, 700); const w = ctx.measureText(words).width + 16; ctx.fillStyle = C.bg + 'e0'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 14, w, 24, 12); ctx.fill(); write(ctx, words, x, y + 4, 16, C.ink, 'center', 700); }
    });
    ctx.globalAlpha = 1;
    if (S.card >= 0 && S.phase === 'play') {
      const card = DECK[S.card], show = ease((S.clock - 0.25) * 3), x = 318; ctx.globalAlpha = show; ctx.save(); ctx.translate((1 - show) * 24, 0);
      ctx.fillStyle = C.bg + 'c4'; ctx.beginPath(); ctx.roundRect(x - 16, 150, 324, S.odd ? 352 : 300, 14); ctx.fill();
      write(ctx, card.name, x, 190, 32, GOLD, 'left', 700);
      let y = wrap(ctx, card.say, x, 226, 21, 300, 28, C.ink) + 8;
      const lines = Object.entries(card.effect).map(([fact, v]) => (fact === 'gold' && S.broke ? 'no coin to spend' : fact === 'gold' ? `${v > 0 ? '+' : '−'}${Math.abs(v)} gold` : fact === 'storm' ? (v ? 'a storm comes' : 'the sea calms') : `debt is now ${v}`)); lines.push('half a day passes');
      for (const words of lines) { ctx.font = U.font(18, 600); const w = ctx.measureText(words).width + 26; ctx.fillStyle = C.bg + 'b8'; ctx.beginPath(); ctx.roundRect(x, y - 4, w, 31, 15.5); ctx.fill(); write(ctx, words, x + 13, y + 18, 18, words[0] === 'h' ? C.mute : C.good); y += 37; }
      if (S.odd) { write(ctx, 'Out of order: nothing checked', x, y + 26, 19, C.bad); write(ctx, 'where the debt story is.', x, y + 51, 19, C.bad); }
      ctx.restore(); ctx.globalAlpha = 1;
    } else if (S.phase !== 'deal') {
      const n = openCards(S, P).length, words = S.words || (S.phase === 'spin' ? 'The deck decides' : `${n} of 10 cards may happen now`);
      ctx.shadowColor = C.bg; ctx.shadowBlur = 8; ctx.font = U.font(21, 600); const size = Math.min(21, 21 * 612 / ctx.measureText(words).width); write(ctx, words, W / 2, 509, size, S.words ? S.tone : C.ink, 'center'); ctx.shadowBlur = 0;
    }
    if (S.hand && S.hand.y < H + 30) U.pointer(ctx, S.hand.x, S.hand.y);
    U.captions = [{ color: C.ink, caption: ['You choose from every card that may happen.', 'The game draws one of the cards that may happen. A higher weight comes up more often.', 'The game takes the card with the most passed tests. The plain day only wins when nothing else fits.'][HOW.indexOf(P.how)] }, P.order ? { color: C.good, caption: 'The four debt cards check one number and then change it, so they arrive in order.' } : { color: C.bad, caption: 'The debt cards no longer check the number, so the story can end before it begins.' }];
  }

  define('storylets', {
    h: H, fidelity: 'playable',
    play: { controls: 'turn a coin, then pick a lit card', tap: 'Tap' },
    hint: 'Each card is a storylet: a small scene, the conditions under which it may happen (the round marks) and what it changes. The four coins are the state of the world. Turn one and see which cards wake up. No card names the next one. Switch the plain day off to see the deck run dry, or let the debt cards ignore their number and meet the ending first.',
    modelNote: 'Ten cards written for this page. Each one also lets half a day pass. A shipped game has hundreds of them, and tools that tell writers why a card stayed shut.',
    params: [
      { k: 'how', label: 'Who chooses', type: 'select', options: HOW, v: HOW[0] },
      { k: 'filler', label: 'Fallback card', type: 'bool', v: true },
      { k: 'order', label: 'Debt cards check the debt number', type: 'bool', v: true },
    ],
    init() {
      const S = { t: 0, dim: 0, hover: -1, lean: [0, 0], flights: [], random: U.rng(12), cards: DECK.map(() => ({})), coins: COINS.map((_, k) => ({ ry: 0, spin: 0, pulse: 0, face: faceOf(START, k), shown: faceOf(START, k) })) };
      deal(S);
      return S;
    },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt;
      const m = I.mouse, near = !I.auto && m.inside; S.lean = S.lean.map((v, k) => toward(v, near ? (k ? m.y / H : m.x / W) - 0.5 : 0, 6, dt));
      if (S.asked !== `${P.filler}${P.order}${P.how}`) { S.asked = `${P.filler}${P.order}${P.how}`; S.plan = null; S.told = false; if (S.phase === 'idle') say(S, ''); }
      if (!I.auto) { S.quiet = S.t + 8; yourTurn(S, P, I); } else if (S.t > (S.quiet || 0)) selfPlay(S, P, dt); // time to read before the hand returns
      advance(S, P, dt, !I.auto);
      settle(S, P, dt);
    },
    draw(ctx, S, P) { render(ctx, S); if (stage) overlay(ctx, S, P); },
  });
})();
