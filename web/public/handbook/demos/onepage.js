// needs: glow
// One-page designs: the design of one level, written out in full and drawn on one sheet. The visitor answers questions
// from both, and the clock shows what each form costs. The words of the document fly up and become the drawing.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light } = Glow;
  const W = U.W, VIEW = 470, PANEL = 108, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const back = (x) => { const u = clamp(x, 0, 1) - 1; return 1 + u * u * (2.4 * u + 1.4); };

  // ---------------------------------------------------------------- the design, twice
  // Every sentence of the document. A name in front marks the sentence that answers a question.
  const TEXT = [
    [['', 'The player arrives by boat on the south shore, at dusk, with nothing in hand.'], ['', 'The mood is quiet mischief and never danger.'], ['', 'The first obstacle is the old bridge, which leads from the landing over the river to the meadow and takes twenty seconds to cross.'], ['', 'A troll sleeps under it.'], ['troll', 'The troll is not a boss and cannot be fought, but running on the planks wakes it.'], ['', 'A troll that is awake carries the player back to the boat.']],
    [['', 'North of the meadow stands the windmill, which is climbed on the inside.'], ['', 'The climb takes forty seconds and teaches the player to watch the turning sails.'], ['key', 'The red key hangs at the top of the mill.'], ['gate', 'The red key opens the castle gate, and nothing else does.']],
    [['', 'Behind the gate there is a yard, and in the yard there is a cat.'], ['', 'The cat is very large and sits on the stairs.'], ['cat', 'It moves aside when it is given a fish.'], ['fish', 'Fish are caught at the landing with bare hands, so a player who hurried past the river has to walk back for one.']],
    [['', 'The tower stairs take thirty seconds.'], ['', 'The pie cools on the sill of the highest window.'], ['bells', 'Taking the pie rings the bells, and the stairs are closed from then on.'], ['rope', 'The way out is a rope from the window down to the boat.'], ['', 'A first visit to the level should last four minutes.']],
  ];
  const WORDS = TEXT.flat().reduce((n, [, line]) => n + line.split(' ').length, 0);
  // Where the same facts stand on the page: a place on the sheet, the note beside it, and where the note goes.
  const NOTES = {
    fish: { at: [-2.45, 0.36, 0.72], note: 'fish here', shift: [4, -26] },
    troll: { at: [-1.22, 0.12, 0.98], note: 'running wakes it', shift: [16, 24] },
    key: { at: [0.14, 1.28, -0.95], note: 'red key', shift: [38, -26] },
    gate: { at: [0.98, 0.42, 0.42], note: 'red key opens it', shift: [-24, 48] },
    cat: { at: [2.0, 0.55, 1.1], note: 'wants a fish', shift: [14, 40] },
    bells: { at: [2.03, 1.2, -0.46], note: 'taking it rings the bells', shift: [-64, -114] },
    rope: { at: [-2.12, 0.55, 1.52], note: 'way out', shift: [44, 74] },
  };
  const ASK = { troll: 'What wakes the troll?', key: 'Where is the red key?', gate: 'What opens the castle gate?', cat: 'What does the cat want?', fish: 'Where do you get a fish?', bells: 'What rings the bells?', rope: 'How do you get out?', drop: 'What if you drop the pie?', two: 'Can two people play it?' };
  const ALSO = { gate: ['key'], key: [], fish: [], cat: [] };
  // Document and page take turns, and the last question of each has no answer. The second visit swaps the questions.
  const ROUNDS = [['cat', 'troll', 'key', 'rope', 'drop', 'two'], ['bells', 'fish', 'gate', 'cat', 'two', 'drop']];
  const missing = (q) => q === 'drop' || q === 'two', onPage = (round) => round % 2 === 1;

  // ---------------------------------------------------------------- the document on paper
  const LEFT = 28, WIDE = W - 2 * LEFT, SIZE = 16.6, STEP = 21, RES = 3;
  let words = [];
  function paintText(cv) {
    cv.width = W * RES; cv.height = VIEW * RES; const ctx = cv.getContext('2d'); ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.clearRect(0, 0, W, VIEW); ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'alphabetic'; words = [];
    const put = (word, x, y, tag, size) => { const w = ctx.measureText(word).width; ctx.fillText(word, x, y); words.push({ x, y: y - size * 0.95, w, h: size * 1.3, tag }); return w; };
    ctx.font = U.font(21, 650); let x = LEFT, y = 36; for (const word of ['The', 'Pie', 'Level:', 'design', 'document']) x += put(word, x, y, -1, 21) + 6;
    ctx.font = U.font(SIZE, 500); const space = ctx.measureText(' ').width; y += 27; let n = 0;
    for (const part of TEXT) { x = LEFT; for (const [, line] of part) { for (const word of line.split(' ')) { const w = ctx.measureText(word).width; if (x + w > LEFT + WIDE) { x = LEFT; y += STEP; } put(word, x, y, n, SIZE); x += w + space; } n++; } y += STEP + 1; }
  }
  const NAMES = TEXT.flat().map(([name]) => name);
  // The boxes of one sentence, a box for each line it runs over.
  function boxes(n) { const list = []; for (const w of words) if (w.tag === n) { const last = list.at(-1); if (last && last.y === w.y) last.w = w.x + w.w - last.x; else list.push({ x: w.x, y: w.y, w: w.w, h: w.h }); } return list; }
  const sentenceAt = (m) => { let best = -1, near = 14; for (const w of words) { if (w.tag < 0) continue; const dx = Math.max(w.x - m.x, 0, m.x - w.x - w.w), dy = Math.max(w.y - m.y, 0, m.y - w.y - w.h), d = Math.hypot(dx, dy); if (d < near) { near = d; best = w.tag; } } return best; };

  // ---------------------------------------------------------------- the drawing
  const INK = '#2c2a3a', sx = (x) => (x + 3.2) * 100, sz = (z) => (z + 2.35) * 100;
  const ROAD = [[-2.35, 1.45], [-2.2, 1.0], [-1.75, 0.72], [-0.75, 0.66], [-0.3, 0.3], [-0.38, -0.5], [-0.3, -0.62], [0.1, 0.1], [0.6, 0.62], [1.05, 0.75], [1.45, 0.85], [1.9, 0.3], [2.1, -0.2]];
  function alongRoad(u) { const v = clamp(u, 0, 0.9999) * (ROAD.length - 1), k = Math.floor(v), f = v - k, p = (i) => ROAD[clamp(i, 0, ROAD.length - 1)], mix = (q) => { const [a, b, c, d] = [p(k - 1)[q], p(k)[q], p(k + 1)[q], p(k + 2)[q]]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); }; return [mix(0), mix(1)]; }
  function paintMap(cv) {
    cv.width = W * RES; cv.height = VIEW * RES; const ctx = cv.getContext('2d'); ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.lineCap = ctx.lineJoin = 'round';
    const blob = (points, color, alpha = 1) => { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath(); points.forEach(([x, z], k) => { const [a, b] = points[(k + 1) % points.length], mx = (sx(x) + sx(a)) / 2, my = (sz(z) + sz(b)) / 2; if (k) ctx.quadraticCurveTo(sx(x), sz(z), mx, my); else ctx.moveTo(mx, my); }); const [x, z] = points[0], [a, b] = points[1]; ctx.quadraticCurveTo(sx(x), sz(z), (sx(x) + sx(a)) / 2, (sz(z) + sz(b)) / 2); ctx.fill(); ctx.globalAlpha = 1; };
    const hatch = (x0, z0, x1, z1, color, gap, test) => { ctx.strokeStyle = color; ctx.lineWidth = 1.1; ctx.globalAlpha = 0.5; for (let s = x0 - (z1 - z0); s < x1; s += gap) { ctx.beginPath(); let on = false; for (let k = 0; k <= 40; k++) { const z = z0 + (z1 - z0) * k / 40, x = s + (z - z0) * 0.8; if (x > x0 && x < x1 && test(x, z)) { if (on) ctx.lineTo(sx(x), sz(z)); else ctx.moveTo(sx(x), sz(z)); on = true; } else on = false; } ctx.stroke(); } ctx.globalAlpha = 1; };
    blob([[-1.8, -2.1], [2.6, -2.15], [2.95, -0.5], [2.9, 1.9], [0.6, 2.05], [-1.0, 1.9], [-0.95, 0.2], [-1.2, -1.0]], '#bfe0a2'); blob([[-3.0, -2.1], [-1.95, -2.1], [-1.75, 0.2], [-1.7, 1.2], [-2.3, 1.45], [-3.0, 1.35]], '#c9e3a6');
    hatch(-3, -2.1, 2.9, 2, '#7fb765', 0.085, (x, z) => Math.abs(x + 1.4 - 0.16 * Math.sin(z * 1.3)) > 0.5 && !(x < -1 && z > 1.3) && U.vnoise(x * 1.7, z * 1.7, 3) > 0.42);
    const river = []; for (let k = 0; k <= 24; k++) river.push(-2.12 + k / 24 * 4.2); ctx.fillStyle = '#7cc7e8'; ctx.beginPath(); river.forEach((z, k) => { const x = -1.4 + 0.16 * Math.sin(z * 1.3) - 0.33; if (k) ctx.lineTo(sx(x), sz(z)); else ctx.moveTo(sx(x), sz(z)); }); ctx.lineTo(sx(-0.6), sz(2.1)); [...river].reverse().forEach((z) => ctx.lineTo(sx(-1.4 + 0.16 * Math.sin(z * 1.3) + 0.33), sz(z))); ctx.fill();
    blob([[-3.02, 1.42], [-2.2, 1.55], [-1.5, 1.2], [-0.9, 1.75], [-0.7, 2.12], [-3.02, 2.12]], '#7cc7e8');
    ctx.strokeStyle = '#f4fbff'; ctx.lineWidth = 2; for (let k = 0; k < 46; k++) { const low = k > 20, z = low ? 1.6 + 0.45 * U.hash(k, 2) : -2.0 + 3.6 * U.hash(k, 2), x = low ? -2.95 + 2.1 * U.hash(k, 1) : -1.4 + 0.16 * Math.sin(z * 1.3) + (U.hash(k, 1) - 0.5) * 0.46; ctx.beginPath(); ctx.arc(sx(x), sz(z), 5, Math.PI * 1.15, Math.PI * 1.85); ctx.arc(sx(x) + 9, sz(z), 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    blob([[0.95, -1.6], [2.8, -1.65], [2.85, 1.55], [1.0, 1.5]], '#e7d3b0'); hatch(1, -1.6, 2.8, 1.5, '#c5a678', 0.1, (x, z) => x > 1.08 && x < 2.72 && z > -1.45 && z < 1.38);
    ctx.setLineDash([9, 8]); ctx.strokeStyle = '#d8402f'; ctx.lineWidth = 4.5; ctx.beginPath(); for (let k = 0; k <= 120; k++) { const [x, z] = alongRoad(k / 120); if (k) ctx.lineTo(sx(x), sz(z)); else ctx.moveTo(sx(x), sz(z)); } ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'center'; for (const [x, z, label] of [[-1.72, 0.36, '20 s'], [0.13, -0.42, '40 s'], [2.52, 0.1, '30 s']]) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.roundRect(sx(x) - 21, sz(z) - 13, 42, 24, 12); ctx.fill(); ctx.fillStyle = '#d8402f'; ctx.font = U.font(17, 700); ctx.fillText(label, sx(x), sz(z) + 5); }
    ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.font = U.font(27, 700); ctx.fillText('The Pie Level', sx(0.42), sz(1.9)); ctx.font = U.font(15.5, 600); ctx.fillText('v3, Dec 22, Mo', sx(0.44), sz(2.12));
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(8, 9, W - 16, VIEW - 18);
  }
  // A paper figure: its picture, and a white rim around it as if cut out with scissors.
  function figure(w, h, paint) {
    const pad = 9, make = () => { const cv = document.createElement('canvas'); cv.width = (w + pad * 2) * RES; cv.height = (h + pad) * RES; const ctx = cv.getContext('2d'); ctx.lineCap = ctx.lineJoin = 'round'; return [cv, ctx]; }, [art, a] = make(), [cut, c] = make(), [shape, s] = make();
    a.setTransform(RES, 0, 0, RES, pad * RES, pad * RES); paint(a, w, h); s.drawImage(art, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#fffdf6'; s.fillRect(0, 0, shape.width, shape.height);
    for (let k = 0; k < 28; k++) c.drawImage(shape, Math.cos(k / 28 * TAU) * 5 * RES, Math.sin(k / 28 * TAU) * 5 * RES); const rim = document.createElement('canvas'); rim.width = cut.width; rim.height = cut.height; rim.getContext('2d').drawImage(cut, 0, 0); c.drawImage(art, 0, 0);
    const tex = (cv) => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }; return { w: (w + pad * 2) / 100, h: (h + pad) / 100, front: tex(cut), rim: tex(rim) };
  }
  const poly = (ctx, points, color) => { ctx.fillStyle = color; ctx.beginPath(); points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
  const oval = (ctx, x, y, rx, ry, color, turn = 0) => { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, turn, 0, TAU); ctx.fill(); };
  const stroke = (ctx, points, color, wide) => { ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.beginPath(); points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  const bricks = (ctx, x, y, w, h, color) => { ctx.strokeStyle = color; ctx.lineWidth = 1.6; for (let k = 0; k < w * h / 260; k++) { const bx = x + U.hash(k, w) * (w - 14), by = y + 6 + Math.floor(U.hash(k, h) * (h - 10) / 9) * 9; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 9, by); ctx.stroke(); } };
  const keyShape = (ctx, x, y, s, color) => { ctx.strokeStyle = color; ctx.lineWidth = 5.4 * s; ctx.beginPath(); ctx.arc(x, y, 8.5 * s, 0, TAU); ctx.stroke(); stroke(ctx, [[x, y + 9 * s], [x, y + 36 * s], [x + 9 * s, y + 36 * s]], color, 5.4 * s); stroke(ctx, [[x, y + 26 * s], [x + 8 * s, y + 26 * s]], color, 5.4 * s); };
  const ART = {
    boat: [92, 92, (c) => { stroke(c, [[46, 6], [46, 66]], '#7a4a2e', 5); poly(c, [[50, 8], [84, 54], [50, 54]], '#fff3d6'); poly(c, [[42, 16], [18, 54], [42, 54]], '#f2674f'); poly(c, [[4, 62], [88, 62], [72, 92], [20, 92]], '#a9613a'); stroke(c, [[8, 72], [82, 72]], '#7a4a2e', 3); }],
    wave: [150, 24, (c) => { c.fillStyle = '#4fa9d6'; c.beginPath(); c.moveTo(0, 24); for (let k = 0; k < 5; k++) { c.quadraticCurveTo(k * 30 + 4, 2, k * 30 + 18, 4); c.quadraticCurveTo(k * 30 + 26, 8, k * 30 + 30, 16); } c.lineTo(150, 24); c.fill(); }],
    bridge: [128, 62, (c) => { c.fillStyle = '#b9774a'; c.beginPath(); c.moveTo(0, 62); c.lineTo(0, 34); c.quadraticCurveTo(64, 2, 128, 34); c.lineTo(128, 62); c.lineTo(108, 62); c.quadraticCurveTo(64, 16, 20, 62); c.fill(); for (let k = 0; k < 9; k++) { const x = 8 + k * 14, y = 31 - 14 * (1 - ((x - 64) / 64) ** 2); stroke(c, [[x, y + 6], [x, y - 12]], '#8a5231', 4); } c.strokeStyle = '#8a5231'; c.lineWidth = 4; c.beginPath(); c.moveTo(4, 20); c.quadraticCurveTo(64, -10, 124, 20); c.stroke(); }],
    troll: [70, 46, (c) => { oval(c, 35, 36, 33, 30, '#5c9a63'); poly(c, [[4, 24], [2, 2], [18, 14]], '#5c9a63'); poly(c, [[66, 24], [68, 2], [52, 14]], '#5c9a63'); for (const x of [22, 48]) { c.strokeStyle = INK; c.lineWidth = 3.2; c.beginPath(); c.arc(x, 25, 6, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); } oval(c, 35, 33, 9, 6.5, '#7fbd80'); poly(c, [[24, 46], [28, 38], [32, 46]], '#fff6da'); poly(c, [[40, 46], [44, 38], [48, 46]], '#fff6da'); for (let k = 0; k < 6; k++) stroke(c, [[24 + k * 4, 9], [20 + k * 6, 1]], '#3d6e4a', 3); }],
    mill: [96, 150, (c) => { poly(c, [[24, 42], [72, 42], [86, 150], [10, 150]], '#f6e3bd'); bricks(c, 24, 50, 50, 94, '#d8bd8c'); poly(c, [[16, 46], [80, 46], [48, 4]], '#d9583f'); c.fillStyle = '#8a5231'; c.beginPath(); c.roundRect(37, 112, 23, 38, [11, 11, 0, 0]); c.fill(); oval(c, 48, 78, 9, 10, '#5b86a8'); }],
    sails: [132, 132, (c) => { c.translate(66, 66); for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); stroke(c, [[0, 0], [0, -62]], '#7a4a2e', 5); c.fillStyle = '#fffaf0'; c.fillRect(3, -62, 19, 44); c.strokeStyle = '#c9a77c'; c.lineWidth = 2; for (let q = 0; q < 5; q++) { c.beginPath(); c.moveTo(3, -60 + q * 10); c.lineTo(22, -60 + q * 10); c.stroke(); } c.strokeRect(3, -62, 19, 44); } oval(c, 0, 0, 7, 7, '#d9583f'); }],
    key: [32, 52, (c) => keyShape(c, 15, 13, 1, '#e0342b')],
    wall: [104, 92, (c) => { for (let k = 0; k < 5; k++) c.fillStyle = '#c3bccf', c.fillRect(k * 22, 0, 15, 20); c.fillRect(0, 14, 104, 78); bricks(c, 0, 20, 104, 68, '#a39bb4'); }],
    gate: [112, 118, (c) => { c.fillStyle = '#b1a8c2'; for (const x of [0, 82]) { c.fillRect(x, 12, 30, 106); for (const q of [0, 11, 22]) c.fillRect(x + q, 2, 8, 14); } c.fillRect(20, 26, 72, 92); bricks(c, 0, 22, 112, 92, '#8f85a4'); c.fillStyle = '#6d4530'; c.beginPath(); c.roundRect(32, 44, 48, 74, [24, 24, 0, 0]); c.fill(); for (const x of [44, 56, 68]) stroke(c, [[x, 48], [x, 118]], '#4b2d20', 3); c.fillStyle = '#e0342b'; c.beginPath(); c.roundRect(44, 78, 24, 21, 5); c.fill(); c.strokeStyle = '#e0342b'; c.lineWidth = 4.5; c.beginPath(); c.arc(56, 78, 8, Math.PI, TAU); c.stroke(); oval(c, 56, 87, 3, 4, '#fff'); }],
    tower: [104, 232, (c) => { c.fillStyle = '#cfc7dc'; c.fillRect(16, 72, 72, 160); bricks(c, 16, 80, 72, 150, '#a79fb9'); c.fillStyle = '#b1a8c2'; c.fillRect(8, 60, 88, 18); poly(c, [[4, 62], [100, 62], [52, 0]], '#4c78b8'); c.fillStyle = '#3a3550'; c.beginPath(); c.roundRect(33, 88, 38, 50, [19, 19, 3, 3]); c.fill(); c.fillStyle = '#ffd36b'; c.beginPath(); c.roundRect(37, 92, 30, 44, [15, 15, 2, 2]); c.fill(); c.fillStyle = '#8a5231'; c.fillRect(25, 134, 54, 8); c.fillStyle = '#3a3550'; c.beginPath(); c.roundRect(42, 180, 20, 52, [10, 10, 0, 0]); c.fill(); }],
    pie: [60, 40, (c) => { oval(c, 30, 21, 26, 14, '#e9a54b'); poly(c, [[3, 22], [57, 22], [48, 39], [12, 39]], '#c9762f'); for (let k = 0; k < 7; k++) oval(c, 6 + k * 8, 22, 5, 4.5, '#f4c06c'); for (const x of [20, 30, 40]) stroke(c, [[x - 2, 15], [x + 2, 11]], '#8f4a1d', 3); }],
    bell: [34, 38, (c) => { c.fillStyle = '#f2b93b'; c.beginPath(); c.moveTo(3, 29); c.quadraticCurveTo(8, 24, 8, 14); c.quadraticCurveTo(17, -6, 26, 14); c.quadraticCurveTo(26, 24, 31, 29); c.fill(); oval(c, 17, 33, 4.5, 4.5, '#b57b17'); }],
    cat: [96, 92, (c) => { c.strokeStyle = '#ee8a35'; c.lineWidth = 12; c.beginPath(); c.moveTo(80, 84); c.quadraticCurveTo(98, 70, 88, 46); c.stroke(); oval(c, 46, 68, 35, 26, '#ee8a35'); c.fillStyle = '#ee8a35'; c.fillRect(12, 70, 68, 22); poly(c, [[18, 34], [16, 4], [38, 18]], '#ee8a35'); poly(c, [[74, 34], [76, 4], [54, 18]], '#ee8a35'); oval(c, 46, 36, 31, 25, '#ee8a35'); for (const q of [-1, 0, 1]) stroke(c, [[46 + q * 8, 13], [46 + q * 7, 22]], '#c5611a', 4); for (const x of [33, 59]) { oval(c, x, 35, 5.5, 7, INK); oval(c, x + 1.5, 32.5, 1.8, 2.2, '#fff'); } poly(c, [[42, 44], [50, 44], [46, 49]], '#e4626a'); oval(c, 46, 74, 15, 15, '#ffdcae'); for (const q of [-1, 1]) for (const y of [45, 50]) stroke(c, [[46 + q * 16, y], [46 + q * 36, y + (y - 47) * 1.5]], '#fff', 1.6); }],
    fish: [62, 34, (c) => { oval(c, 26, 17, 24, 13, '#4d8fe0'); poly(c, [[46, 17], [61, 3], [61, 31]], '#4d8fe0'); oval(c, 14, 13, 3.6, 3.6, '#fff'); oval(c, 13.4, 13.4, 1.8, 1.8, INK); for (const x of [26, 34]) { c.strokeStyle = '#2f66ab'; c.lineWidth = 2.6; c.beginPath(); c.arc(x - 5, 17, 8, -0.9, 0.9); c.stroke(); } }],
    tree: [52, 82, (c) => { stroke(c, [[26, 82], [26, 56]], '#8a5231', 8); oval(c, 26, 36, 23, 32, '#55a35a'); oval(c, 19, 28, 11, 17, '#74c06f'); }],
    pine: [54, 96, (c) => { stroke(c, [[27, 96], [27, 80]], '#8a5231', 8); for (let k = 0; k < 3; k++) poly(c, [[27, k * 21], [50 - (2 - k) * 6, 40 + k * 22], [4 + (2 - k) * 6, 40 + k * 22]], ['#6bbf86', '#4da06c', '#3a8558'][k]); }],
    hills: [330, 74, (c) => { c.fillStyle = '#8fc6a4'; c.beginPath(); c.moveTo(0, 74); c.quadraticCurveTo(60, -20, 140, 50); c.quadraticCurveTo(220, -28, 330, 74); c.fill(); }],
    hero: [34, 52, (c) => { poly(c, [[17, 14], [32, 46], [2, 46]], '#d8402f'); oval(c, 17, 14, 9.5, 10, '#f5c9a2'); poly(c, [[5, 12], [29, 12], [17, -2]], '#d8402f'); for (const x of [13, 21]) oval(c, x, 15, 1.6, 2.2, INK); stroke(c, [[11, 46], [11, 51]], INK, 4); stroke(c, [[23, 46], [23, 51]], INK, 4); }],
  };
  // [figure, x, z, size, moment it stands up, height above the sheet]
  const CAST = [['hills', 1.2, -2.12, 1.05, 0.05], ['hills', -2.0, -2.16, 0.7, 0], ['pine', -2.75, -1.3, 1.0, 0.1], ['pine', -2.35, -1.7, 0.85, 0.14], ['tree', -2.55, -0.35, 0.9, 0.18], ['pine', -2.9, -0.55, 0.9, 0.12], ['tree', 0.45, -1.45, 0.95, 0.2], ['tree', 0.62, -0.95, 0.75, 0.26], ['pine', -0.95, -1.75, 0.9, 0.1], ['boat', -2.45, 1.72, 0.95, 0.12], ['wave', -2.3, 1.86, 0.92, 0.16], ['wave', -1.35, 1.92, 0.6, 0.2], ['fish', -2.6, 0.8, 0.9, 0.3, 0.05], ['bridge', -1.24, 0.74, 1.15, 0.24], ['troll', -1.22, 0.98, 0.82, 0.38], ['mill', -0.38, -1.08, 1.05, 0.3], ['wall', 1.62, 0.3, 0.92, 0.36], ['wall', 2.48, 0.3, 0.92, 0.42], ['gate', 1.0, 0.4, 1.0, 0.4], ['tower', 2.1, -0.6, 1.05, 0.44], ['tree', 2.75, -1.2, 0.95, 0.4], ['cat', 2.0, 0.98, 0.92, 0.54]];
  const TOP = [2.1, 1.3, -0.5], DOWN = [-2.42, 0.62, 1.72], rope = (u) => [lerp(TOP[0], DOWN[0], u), lerp(TOP[1], DOWN[1], u) - Math.sin(u * Math.PI) * 0.35, lerp(TOP[2], DOWN[2], u)];

  // The words, each a small picture of itself. They leave the sheet, turn, and arrive where the drawing stands up.
  const WORD_VERT = `uniform float uFold, uTime; varying vec2 vAt; varying float vAlpha, vGo; varying vec3 vTint;
    void main() {
      vec4 r = instanceMatrix[0], to = instanceMatrix[1], k = instanceMatrix[2]; float u = clamp((uFold - to.w * 0.55) / 0.45, 0.0, 1.0); u = u * u * (3.0 - 2.0 * u); float arc = sin(u * 3.14159);
      vec3 from = vec3((r.x + r.z * 0.5) / 100.0 - 3.2, 0.02, (r.y + r.w * 0.5) / 100.0 - 2.35), p = mix(from, to.xyz, u); p.y += arc * (0.7 + k.w * 1.1); p.x += arc * sin(k.w * 40.0) * 0.8; p.z += arc * cos(k.w * 31.0) * 0.5;
      vec2 q = position.xy * r.zw / 100.0 * mix(1.0, 0.45, u); float turn = arc * (k.w - 0.5) * 7.0, tilt = arc * 1.2; q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q; p += vec3(q.x, q.y * sin(tilt), -q.y * cos(tilt));
      vAt = vec2((r.x + (position.x + 0.5) * r.z) / ${W}.0, 1.0 - (r.y + (0.5 - position.y) * r.w) / ${VIEW}.0); vAlpha = 1.0 - smoothstep(0.86, 1.0, u); vGo = smoothstep(0.0, 0.3, u); vTint = k.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const WORD_FRAG = 'uniform sampler2D uText; varying vec2 vAt; varying float vAlpha, vGo; varying vec3 vTint; void main() { float a = pow(texture2D(uText, vAt).a, 0.6) * vAlpha; if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.016, 0.015, 0.03), vTint, vGo) * a, a); }';

  const LENS = 28, HIGH = VIEW / 200 / Math.tan(LENS / 2 * Math.PI / 180);
  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float gray = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(gray), c, 1.28), 0.0) * (1.0 - dot(q, q) * 0.4); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 30); camera.up.set(0, 0, -1);
    scene.add(new T.HemisphereLight(0xe8efff, 0xc9a37c, 1.35)); const lamp = new T.DirectionalLight(0xffe2b8, 2.5); lamp.position.set(-4.2, 7.5, 3.4); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 }); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.012; lamp.shadow.radius = 3; scene.add(lamp);
    const put = (geometry, material, parent = scene) => { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    const desk = new Glow.Solid(), wood = light('#5d4638'), wood2 = light('#523c31'); for (let k = -6; k < 7; k++) desk.box(0, -0.1, k * 1.05, 22, 0.16, 1.04, k % 2 ? wood : wood2, { bevel: 0.01 }); put(desk.build(), Glow.clay({ grain: 0.4, scale: 3, rim: [0, 0, 0], rough: 0.6 }));
    const things = new Glow.Solid(), rodAt = (x, z, turn, color) => { things.move(x, 0.055, z, turn).box(0, 0, 0, 1.7, 0.1, 0.1, color, { bevel: 0.03 }).box(0.9, 0, 0, 0.14, 0.07, 0.07, light('#f3d6a8'), { bevel: 0.02 }).box(0.99, 0, 0, 0.06, 0.03, 0.03, light('#2c2a3a'), { bevel: 0.01 }).box(-0.88, 0, 0, 0.1, 0.1, 0.1, light('#f08aa0'), { bevel: 0.03 }).move(); };
    rodAt(-0.6, 2.72, 0.07, light('#f2b632')); rodAt(3.75, 1.2, 1.35, light('#3f8fd0')); things.move(3.95, 0, -1.6).turned([[0.42, -0.02], [0.46, 0.05], [0.46, 0.72], [0.4, 0.72], [0.4, 0.6], [0, 0.6]], 28, [light('#e8543f'), light('#e8543f'), light('#fff2df'), light('#c7b5a0'), light('#4a2618'), light('#4a2618')]).move(); put(things.build(), Glow.clay({ grain: 0.08, scale: 12, rough: 0.5, rim: [0.1, 0.08, 0.06] }));
    const paper = new Glow.Solid(); paper.box(0, 0.0, 0, 6.28, 0.016, 4.6, light('#fffaf0'), { bevel: 0 }); paper.move(0.05, -0.012, 0.03, 0.02).box(0, 0, 0, 6.26, 0.014, 4.58, light('#f1e9da'), { bevel: 0 }).move(); put(paper.build(), Glow.clay({ grain: 0.05, scale: 30, rim: [0, 0, 0] }));
    const plane = (w, h) => new T.PlaneGeometry(w, h), textCanvas = document.createElement('canvas'), mapCanvas = document.createElement('canvas'); paintText(textCanvas); paintMap(mapCanvas);
    const text = new T.CanvasTexture(textCanvas), map = new T.CanvasTexture(mapCanvas); map.colorSpace = T.SRGBColorSpace; text.anisotropy = map.anisotropy = 8;
    const sheet = put(plane(6.4, 4.7), new T.MeshStandardMaterial({ map, transparent: true, roughness: 0.95, opacity: 0 })); sheet.rotation.x = -Math.PI / 2; sheet.position.y = 0.012; sheet.castShadow = false; sheet.renderOrder = 1;
    const ink = new T.InstancedMesh(plane(1, 1), new T.ShaderMaterial({ vertexShader: WORD_VERT, fragmentShader: WORD_FRAG, uniforms: { uFold: { value: 0 }, uText: { value: text } }, transparent: true, premultipliedAlpha: true, depthWrite: false, side: T.DoubleSide }), 320); ink.frustumCulled = false; ink.renderOrder = 5; scene.add(ink);
    const colors = ['#e0342b', '#4d8fe0', '#55a35a', '#ee8a35', '#a39bb4', '#4c78b8', '#d9583f', '#b9774a'].map((c) => light(c)), aim = CAST.flatMap((c) => (c[0] === 'hills' || c[0] === 'wave' ? [c] : [c, c]));
    const send = () => { ink.count = Math.min(words.length, 320); for (let k = 0; k < ink.count; k++) { const w = words[k], c = aim[Math.floor(U.hash(k, 7) * aim.length)], [, , tall] = ART[c[0]] && [0, 0, ART[c[0]][1] / 100 * c[3]]; ink.instanceMatrix.array.set([w.x, w.y, w.w, w.h, c[1] + (U.hash(k, 8) - 0.5) * ART[c[0]][0] / 130 * c[3], tall * U.hash(k, 9), c[2] + 0.03, c[4] * 1.1 + 0.25 * U.hash(k, 10), ...colors[k % colors.length], U.hash(k, 11), 0, 0, 0, 1], k * 16); } ink.instanceMatrix.needsUpdate = true; }; send();
    Promise.all([500, 600, 650, 700].map((n) => document.fonts.load(U.font(20, n)))).then(() => { paintText(textCanvas); paintMap(mapCanvas); text.needsUpdate = map.needsUpdate = true; send(); }).catch(() => {});
    // the figures: a printed front, and two white sheets behind it for thickness
    const print = Object.fromEntries(Object.entries(ART).map(([name, [w, h, paint]]) => [name, figure(w, h, paint)])), matte = (map) => new T.MeshStandardMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, roughness: 0.95, side: T.DoubleSide }), looks = Object.fromEntries(Object.entries(print).map(([name, p]) => [name, [matte(p.front), matte(p.rim)]]));
    const stand = (name, size, parent = scene, middle = false) => { const p = print[name], hinge = new T.Object3D(), shape = plane(p.w * size, p.h * size); parent.add(hinge); [0, 1, 2].forEach((k) => { const m = put(shape, looks[name][k ? 1 : 0], hinge); m.position.set(0, middle ? 0 : p.h * size / 2, -k * 0.016); if (k === 1) m.castShadow = false; }); return hinge; };
    const cast = CAST.map(([name, x, z, size, at]) => { const hinge = stand(name, size); hinge.position.set(x, 0.015, z); return { name, hinge, at, x, z }; }), sails = stand('sails', 0.95, cast.find((c) => c.name === 'mill').hinge, true); sails.position.set(0, 1.12, 0.07);
    const mill = cast.find((c) => c.name === 'mill').hinge, tower = cast.find((c) => c.name === 'tower').hinge, key = stand('key', 0.92, mill), pie = stand('pie', 0.85, tower), bells = [-1, 1].map((q) => { const b = stand('bell', 0.72, tower); b.position.set(q * 0.4, 1.42, 0.07); return b; }); key.position.set(0.5, 0.92, 0.12); pie.position.set(0, 0.93, 0.1);
    const hero = stand('hero', 0.72), line = Glow.lines(40, W, VIEW); line.material.fragmentShader = 'varying vec4 vTint; varying float vSide; void main() { float a = smoothstep(1.0, 0.6, abs(vSide)) * vTint.a; gl_FragColor = vec4(vTint.rgb * a, a); }'; scene.add(line);
    return (stage = { view, scene, camera, sheet, ink, cast, sails, key, pie, bells, hero, line });
  }
  function aimCamera(s, f, t) { const u = ease(f), sway = Math.sin(t * 0.3) * 0.1 * u; s.camera.position.set(sway, lerp(HIGH, 7.1, u), lerp(0, 6.6, u)); s.camera.lookAt(sway * 0.4, lerp(0, 0.3, u), lerp(0, -0.02, u)); s.camera.updateMatrixWorld(); }

  function render(ctx, S) {
    const s = build(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const f = S.fold, t = S.t; aimCamera(s, f, t); s.sheet.material.opacity = ease((f - 0.15) / 0.5); s.sheet.visible = f > 0.15; s.ink.material.uniforms.uFold.value = f; s.ink.visible = f < 1;
    for (const { name, hinge, at, x } of s.cast) { const u = back((f - 0.3 - at * 0.6) / 0.36); hinge.visible = f > 0.3 + at * 0.6; hinge.rotation.x = -(1 - u) * Math.PI * 0.5; hinge.rotation.z = name === 'boat' ? Math.sin(t * 1.1) * 0.05 : name === 'tree' || name === 'pine' ? Math.sin(t * 0.9 + x * 3) * 0.02 : 0; hinge.scale.set(1, name === 'troll' || name === 'cat' ? 1 + Math.sin(t * 1.8 + x) * 0.025 : 1, 1); if (name === 'wave') hinge.position.x = x + Math.sin(t * 0.9 + x) * 0.05; }
    s.sails.rotation.z = -t * 0.8; s.key.rotation.z = Math.sin(t * 1.7) * 0.1; const ring = S.heroAt > 0.72 ? Math.sin(t * 16) * 0.4 : 0; s.bells.forEach((b, k) => { b.rotation.z = ring * (k ? 1 : -1); });
    // the way through the level, and out of it
    const u = S.heroAt, walk = clamp(u / 0.7, 0, 1), slide = clamp((u - 0.76) / 0.2, 0, 1), up = ease((u - 0.68) / 0.06); s.hero.visible = f > 0.95;
    if (slide > 0) { const p = rope(ease(slide)); s.hero.position.set(p[0], p[1] - 0.36, p[2] + 0.08); s.hero.rotation.z = -0.35 * Math.sin(slide * Math.PI); } else { const [x, z] = alongRoad(walk), over = clamp(1 - Math.abs(x + 1.25) / 0.6, 0, 1), hop = Math.abs(Math.sin(u * 190)) * 0.05; s.hero.position.set(x, 0.02 + hop + (z > 0.4 && x < -0.6 ? ease(over) * 0.42 : 0) + up * 1.0, z + 0.12); s.hero.rotation.z = Math.sin(u * 190) * 0.08; } s.pie.visible = u < 0.76 || f < 0.95;
    s.line.begin(); const drop = clamp((f - 0.8) / 0.2, 0, 1); for (let k = 0; k < 24; k++) if (k / 24 < drop) s.line.put(rope(k / 24), rope((k + 1) / 24), 2.4, light('#8a5231'), 1); s.line.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.1, expose: 1.2, time: t });
  }

  // ---------------------------------------------------------------- the questions
  const NO = { x: W - 158, y: VIEW + 9, w: 148, h: 42 }, inside = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  const asked = (S) => ROUNDS[S.set][S.round], page = (S) => onPage(S.round), mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0), times = (S, side) => S.times.filter((_, k) => onPage(k) === side);
  function start(S, set) { S.set = set; S.round = 0; S.times = []; S.phase = 'turn'; S.clock = 0; S.read = 0; S.wrong = null; S.added = []; }
  function answer(S, name) {
    const q = asked(S); if (S.phase !== 'ask') return;
    if (name === q || ALSO[q]?.includes(name) || (name === 'none' && missing(q))) { S.times.push(S.clock); S.phase = 'right'; S.wait = 0; if (missing(q)) S.added.push(q); } else S.wrong = { name, t: 0 };
  }
  // Where the notes stand on the canvas, measured with the camera of this frame.
  function tags(ctx, S) {
    if (!stage || S.fold < 1) return []; ctx.font = U.font(16, 600);
    const list = Object.entries(NOTES).map(([name, n]) => ({ name, note: n.note, at: GL.toScreen(n.at, stage.camera, 0, 0, W, VIEW), shift: n.shift })); for (const q of S.added) if (q === 'drop') list.push({ name: 'open', note: '? dropped pie', at: GL.toScreen([2.35, 1.1, -0.5], stage.camera, 0, 0, W, VIEW), shift: [20, 22], open: true }); else list.push({ name: 'open', note: '? two players', at: GL.toScreen([0.4, 0, 1.55], stage.camera, 0, 0, W, VIEW), shift: [-104, 0], open: true });
    return list.map((q) => { const w = ctx.measureText(q.note).width + 20, x = clamp(q.at[0] + q.shift[0] - w / 2, 6, W - w - 6), y = clamp(q.at[1] + q.shift[1] - 14, 6, VIEW - 34); return { ...q, box: { x, y, w, h: 28 } }; });
  }
  const tagAt = (S, m) => { let best = '', near = 34; for (const q of S.tags) { const b = q.box, d = Math.min(Math.hypot(Math.max(b.x - m.x, 0, m.x - b.x - b.w), Math.max(b.y - m.y, 0, m.y - b.y - b.h)), Math.hypot(q.at[0] - m.x, q.at[1] - m.y)); if (d < near) { near = d; best = q.name; } } return best; };

  function overlay(ctx, S, I) {
    const q = S.phase === 'end' ? '' : asked(S), late = S.phase === 'ask' && S.clock > 45, m = I?.mouse, mine = S.mine && m?.inside && S.phase === 'ask';
    if (S.fold === 0) {
      const mark = (n, color, alpha) => { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = alpha; ctx.fillStyle = color; for (const b of boxes(n)) { ctx.beginPath(); ctx.roundRect(b.x - 4, b.y, b.w + 8, b.h, 5); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
      const over = mine ? sentenceAt(m) : -1; if (over >= 0) mark(over, C.yellow, 0.75);
      if (S.phase === 'right' && !missing(q)) NAMES.forEach((name, n) => { if (name === q) mark(n, C.good, 0.9); }); else if (late) NAMES.forEach((name, n) => { if (name === q) mark(n, C.good, 0.35 + 0.3 * Math.sin(S.t * 5)); });
      if (S.wrong) mark(Number(S.wrong.name.slice(1)), C.bad, 0.8 * (1 - S.wrong.t / 0.7));
      if (!S.mine && S.phase === 'ask') { const w = words.filter((x) => x.tag >= 0)[Math.floor(S.read)]; if (w) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.roundRect(w.x - 3, w.y, w.w + 6, w.h, 5); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } }
    }
    S.tags = tags(ctx, S); const pick = mine ? tagAt(S, m) : ''; ctx.globalAlpha = clamp(S.shown * 4, 0, 1);
    for (const g of S.tags) {
      const hit = S.phase === 'right' && g.name === q, wrong = S.wrong?.name === g.name, fill = hit ? C.good : wrong ? C.bad : g.open ? C.yellow : pick === g.name ? C.yellow : '#fffdf6', { x, y, w, h } = g.box, shake = wrong ? Math.sin(S.wrong.t * 50) * 4 : 0;
      ctx.strokeStyle = '#2c2a3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(clamp(g.at[0], x + 8, x + w - 8), clamp(g.at[1], y, y + h)); ctx.lineTo(...g.at); ctx.stroke(); U.circle(ctx, ...g.at, 4, '#2c2a3a'); ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x + shake, y, w, h, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2c2a3a'; ctx.font = U.font(16, 600); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(g.note, x + 10 + shake, y + 19.5);
      if (late && g.name === q) { ctx.strokeStyle = C.good; ctx.lineWidth = 3; ctx.stroke(); }
    }
    ctx.globalAlpha = 1; ctx.lineWidth = 1; ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    const doc = times(S, false), one = times(S, true);
    if (S.phase === 'end') {
      const top = Math.max(mean(doc), mean(one), 1); U.text(ctx, 'Seconds to an answer', 14, VIEW + 27, C.ink, 18); [['Document', doc, C.yellow], ['One page', one, C.good]].forEach(([name, list, color], k) => { const y = VIEW + 40 + k * 32; U.text(ctx, name, 14, y + 18, C.mute, 15.5); ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(96, y, Math.max(6, 300 * mean(list) / top * ease(S.wait * 1.4)), 24, 5); ctx.fill(); U.text(ctx, `${mean(list).toFixed(1)} s`, 104 + Math.max(6, 300 * mean(list) / top * ease(S.wait * 1.4)), y + 18, color, 17); });
      const b = { ...NO, y: VIEW + 34, h: 50 }; ctx.fillStyle = C.good; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 12); ctx.fill(); U.text(ctx, 'New questions', b.x + b.w / 2, b.y + 31, C.bg, 17, 'center'); return;
    }
    const ready = S.phase === 'ask' || S.phase === 'right', good = S.phase === 'right'; U.text(ctx, ready ? (good ? (missing(q) ? 'Right. Nobody decided that.' : 'Found it.') : ASK[q]) : page(S) ? 'The same design on one page' : 'A question about this level', 14, VIEW + 37, good ? C.good : ready ? C.ink : C.mute, 22);
    const on = mine && inside(m, NO), no = S.wrong?.name === 'none'; ctx.fillStyle = good && missing(q) ? C.good : on ? C.bg2 : C.bg; ctx.beginPath(); ctx.roundRect(NO.x, NO.y, NO.w, NO.h, 11); ctx.fill(); ctx.strokeStyle = no ? C.bad : ready ? C.ink : C.line; ctx.lineWidth = no ? 3 : 1.4; ctx.stroke(); U.text(ctx, 'It is not in here', NO.x + NO.w / 2, NO.y + 27, good && missing(q) ? C.bg : no ? C.bad : ready ? C.ink : C.mute, 16, 'center');
    ['Document', 'One page'].forEach((name, side) => { const x = 12 + side * 318, color = side ? C.good : C.yellow; U.text(ctx, name, x, VIEW + 85, page(S) === Boolean(side) ? C.ink : C.mute, 15.5); for (let k = 0; k < 3; k++) { const round = k * 2 + side, bx = x + 86 + k * 70, now = round === S.round && ready, v = S.times[round] ?? (now ? S.clock : null); ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(bx, VIEW + 64, 64, 32, 8); ctx.fill(); if (now) { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); } if (v != null) U.text(ctx, `${v.toFixed(1)} s`, bx + 32, VIEW + 85.5, color, 16, 'center'); } }); ctx.lineWidth = 1;
  }

  define('one-page-design-docs', {
    h: H, fidelity: 'playable',
    modelNote: `The level and both versions of its design are made up for this demo. The document has ${WORDS} words and the page holds the same answers. Your times are real, but three questions each are not a study, and you learn the level as you go. When the demo plays itself, its reader skims about 22 words a second, and looks at three notes on the page before it answers. Those numbers are made up.`,
    play: { controls: 'tap the answer', tap: 'Tap' },
    hint: 'A teammate asks a question about a level. Tap the sentence that answers it. Then the words fold up into one page, and you answer the next question from the drawing: tap the note, or the thing beside it. Two of the six questions have no answer, because nobody decided it. Then tap "It is not in here". Compare how sure you feel in the document and on the page. At the end you see your average time for each.',
    watch: 'The same level, written down twice. In the document, somebody has to search 239 words to find out what the cat wants. On one page the answer sits beside the cat. Compare the times at the bottom. Two of the six questions have no answer at all, and the page is where you notice.',
    params: [],
    init() { const S = { t: 0, fold: 0, heroAt: 0, shown: 0, mine: false, tags: [], set: 0, wait: 0 }; start(S, 0); return S; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse; if (S.mine === I.auto) { S.mine = !I.auto; start(S, 0); }
      const want = S.phase === 'end' ? 1 : page(S) ? 1 : 0; S.fold = clamp(S.fold + Math.sign(want - S.fold) * dt / 2.3, 0, 1); if (Math.abs(S.fold - want) < dt / 2) S.fold = want; S.shown = S.fold === 1 ? S.shown + dt : 0; S.heroAt = S.fold === 1 ? (S.heroAt + dt / 16) % 1 : 0;
      if (S.wrong && (S.wrong.t += dt) > 0.7) S.wrong = null;
      if (S.phase === 'turn' && S.fold === want) { S.phase = 'ask'; S.clock = 0; S.read = 0; }
      else if (S.phase === 'ask') {
        S.clock += dt; const q = asked(S);
        if (S.mine) { I.pinned = true; if (m.clicked) { if (inside(m, NO)) answer(S, 'none'); else if (m.y < VIEW) { if (page(S)) { const name = tagAt(S, m); if (name) answer(S, name); } else { const n = sentenceAt(m); if (n >= 0) answer(S, NAMES[n] && (NAMES[n] === q || ALSO[q]?.includes(NAMES[n])) ? NAMES[n] : `s${n}`); } } } }
        else if (page(S)) { if (S.clock > (missing(q) ? 2.2 : 1.5)) answer(S, missing(q) ? 'none' : q); }
        else { S.read += dt * 22; const list = words.filter((w) => w.tag >= 0), w = list[Math.floor(S.read)]; if (!w) answer(S, missing(q) ? 'none' : q); else if (NAMES[w.tag] === q && list[Math.floor(S.read) + 1]?.tag !== w.tag) answer(S, q); }
      } else if (S.phase === 'right') { S.wait += dt; if (S.wait > (missing(asked(S)) ? 1.7 : 1.1)) { if (S.round === 5) { S.phase = 'end'; S.wait = 0; } else { S.round++; S.phase = 'turn'; } } }
      else if (S.phase === 'end') { S.wait += dt; if (S.mine) { I.pinned = true; if (m.clicked && S.wait > 0.5 && inside(m, { ...NO, y: VIEW + 34, h: 50 })) start(S, 1 - S.set); } else if (S.wait > 5) start(S, 1 - S.set); }
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); overlay(ctx, S, I);
      const doc = mean(times(S, false)), one = mean(times(S, true));
      U.captions = S.phase === 'end' ? [{ color: C.ink, caption: `The same level and the same facts. An answer took ${doc.toFixed(1)} s in the document and ${one.toFixed(1)} s on the page.` }, { color: C.yellow, caption: 'The page also shows what nobody has decided. Those cases are on it now as open questions.' }] : [S.fold > 0.5 ? { color: C.good, caption: 'One page: a drawing in the middle, with each note beside the thing it describes.' } : { color: C.yellow, caption: `The document: ${WORDS} words, complete and in order.` }];
    },
  });
})();
