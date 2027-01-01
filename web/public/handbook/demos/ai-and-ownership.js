// A cat puts your picture on its copier. Parts a person drew stay out of the copy, generated parts come through,
// and a generated part that somebody drew on loses only what was drawn.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 410, TAU = Math.PI * 2;
  const INK = '#2a1840', HOLE = '#f4eefb', MARK = '#8a3fd1';
  const HAND = 'By hand', PART = 'Part by hand', GEN = 'Generated', WAYS = [HAND, PART, GEN];
  const TINT = { [HAND]: '#1f7d5a', [PART]: '#a8620a', [GEN]: '#c2356f' };
  const PW = 270, PH = 200, AX = 24, BX = 346, PY = 62, CY = 300;
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const NAMES = ['sky', 'castle', 'dragon', 'hero'], LABEL = ['Sky', 'Castle', 'Dragon', 'Hero'];
  const STORY = [[GEN, PART, GEN, HAND], [GEN, GEN, GEN, GEN], [GEN, PART, PART, HAND], [HAND, HAND, HAND, HAND]];
  const BEAT = 4.3, SCAN = 1.9;

  // One shape in one of three looks: inked by a person, airbrushed by a tool, or cut out of the copy.
  function put(c, look, path, top, bottom, y0 = 0, y1 = PH) {
    c.beginPath(); path(c);
    if (look === 'hole') { c.fillStyle = HOLE; c.fill(); c.strokeStyle = MARK; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]); return; }
    if (look === 'ink') { c.fillStyle = top; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); return; }
    const g = c.createLinearGradient(0, y0, 40, y1); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fill();
  }
  const round = (x, y, r, ry = r) => (c) => c.ellipse(x, y, r, ry, 0, 0, TAU);
  const poly = (...p) => (c) => { c.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) c.lineTo(p[k], p[k + 1]); c.closePath(); };
  const star = (x, y, r) => (c) => { for (let k = 0; k < 8; k++) { const a = k * TAU / 8 - TAU / 4, q = k % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); };
  // base: what the tool made. extra: what a person adds to it. A part made by hand has both, in ink.
  const ART = [
    { base(c, look) {
      put(c, look, (q) => q.rect(0, 0, PW, PH), look === 'ink' ? '#4a62b8' : '#4b2a8c', '#ff9ab0');
      if (look === 'hole') { c.strokeStyle = '#d9c8ef'; c.lineWidth = 2; c.beginPath(); for (let x = -PH; x < PW; x += 16) { c.moveTo(x, PH); c.lineTo(x + PH, 0); } c.stroke(); return; }
      if (look === 'ink') { for (const [x, y, r] of [[40, 110, 24], [66, 116, 18], [228, 92, 20]]) put(c, 'ink', round(x, y, r * 1.4, r * 0.6), '#8fa5e8'); return; }
      for (const [x, y, r] of [[40, 100, 60], [150, 130, 70], [240, 88, 52], [110, 40, 46]]) { const g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, '#ffd0ef70'); g.addColorStop(1, '#ffd0ef00'); c.fillStyle = g; c.fillRect(0, 0, PW, PH); }
    }, extra(c, look) {
      put(c, look, (q) => { q.arc(226, 40, 23, 0.9, 5.0); q.quadraticCurveTo(208, 42, 240, 58); q.closePath(); }, '#ffe58a');
      for (const [x, y, r] of [[24, 30, 11], [160, 24, 9], [188, 74, 8]]) put(c, look, star(x, y, r), '#fff6c9');
    } },
    { base(c, look) {
      put(c, look, (q) => { q.moveTo(0, 204); q.lineTo(0, 172); q.quadraticCurveTo(70, 150, 140, 166); q.quadraticCurveTo(210, 146, 270, 168); q.lineTo(270, 204); q.closePath(); }, look === 'ink' ? '#4f9a62' : '#3e7f8c', '#2b3f78', 150);
      put(c, look, poly(150, 166, 150, 112, 172, 112, 172, 128, 212, 128, 212, 100, 236, 100, 236, 164), look === 'ink' ? '#e6d9c4' : '#d9c6ea', '#7d6ab0', 100, 170);
      if (look !== 'hole') for (const [x, y] of [[161, 126], [224, 116]]) put(c, look, round(x, y, 3.5, 6), look === 'ink' ? '#4a3560' : '#ffd98a', '#ff9f6b', y - 6, y + 6);
    }, extra(c, look) {
      put(c, look, poly(145, 113, 161, 82, 177, 113), '#ef5b4c'); put(c, look, poly(207, 101, 224, 66, 241, 101), '#ef5b4c');
      put(c, look, poly(224, 66, 224, 50, 244, 57, 225, 63), '#ffd34d');
      put(c, look, (q) => { q.moveTo(181, 165); q.lineTo(181, 148); q.arc(192, 148, 11, Math.PI, 0); q.lineTo(203, 165); q.closePath(); }, '#8a5630');
    } },
    { base(c, look) {
      put(c, look, (q) => { q.moveTo(52, 62); q.quadraticCurveTo(30, 82, 20, 60); q.quadraticCurveTo(36, 62, 46, 44); q.quadraticCurveTo(74, 30, 100, 44); q.quadraticCurveTo(106, 26, 124, 28); q.quadraticCurveTo(146, 32, 146, 46); q.quadraticCurveTo(130, 54, 118, 52); q.quadraticCurveTo(108, 80, 78, 76); q.quadraticCurveTo(62, 74, 52, 62); q.closePath(); }, look === 'ink' ? '#63c26b' : '#a6f5dc', '#3f9fd0', 28, 78);
      if (look !== 'hole') U.circle(c, 126, 38, 3.2, INK);
    }, extra(c, look) {
      put(c, look, (q) => { q.moveTo(70, 50); q.lineTo(48, 8); q.quadraticCurveTo(66, 14, 74, 12); q.quadraticCurveTo(84, 18, 98, 14); q.quadraticCurveTo(90, 30, 94, 48); q.closePath(); }, '#ffb347');
      put(c, look, poly(147, 42, 172, 34, 165, 46, 176, 54, 147, 50), '#ff6b4a');
    } },
    { base(c, look) {
      put(c, look, (q) => q.roundRect(58, 140, 34, 38, 10), look === 'ink' ? '#5fa8e6' : '#9fd0ff', '#5a5fc0', 130, 180);
      put(c, look, (q) => q.roundRect(50, 104, 50, 40, 15), look === 'ink' ? '#fff0d8' : '#ffe3ee', '#c48ad8', 100, 146);
      if (look !== 'hole') { U.circle(c, 66, 124, 4, INK); U.circle(c, 86, 124, 4, INK); }
      put(c, look, (q) => q.roundRect(60, 174, 11, 14, 3), look === 'ink' ? '#3c5f9a' : '#7f86d8', '#4b3f90', 170, 190); put(c, look, (q) => q.roundRect(79, 174, 11, 14, 3), look === 'ink' ? '#3c5f9a' : '#7f86d8', '#4b3f90', 170, 190);
    }, extra(c, look) {
      put(c, look, (q) => { q.moveTo(60, 144); q.quadraticCurveTo(28, 152, 22, 182); q.quadraticCurveTo(40, 176, 60, 176); q.closePath(); }, '#ef5b4c');
      put(c, look, poly(97, 158, 124, 112, 132, 108, 131, 118, 103, 163), '#e9f3ff'); put(c, look, poly(92, 150, 97, 146, 112, 160, 107, 165), '#ffd34d');
      put(c, look, (q) => { q.moveTo(75, 105); q.quadraticCurveTo(66, 84, 44, 88); q.quadraticCurveTo(58, 94, 62, 106); q.closePath(); }, '#ffb347');
    } },
  ];
  const sheet = () => { const s = document.createElement('canvas'); s.width = PW * 2; s.height = PH * 2; return s; };
  function paint(art, ways, copy) {
    const c = art.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0); c.lineJoin = 'round';
    ART.forEach((part, i) => {
      const way = ways[i];
      part.base(c, way !== HAND ? 'soft' : copy ? 'hole' : 'ink');
      if (way !== GEN) part.extra(c, copy ? 'hole' : 'ink');
    });
  }
  let room;
  function backdrop() {
    if (room) return room;
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; const c = room.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#2b1b4d'; c.fillRect(0, 0, W, H);
    for (let r = 0; r < 20; r++) for (let k = -1; k < 15; k++) { c.fillStyle = ['#3a2564', '#402a6e', '#35215c'][Math.floor(U.hash(k, r) * 3)]; c.beginPath(); c.roundRect(k * 46 + (r % 2) * 23 + 1.5, r * 15 + 1.5, 43, 12, 2); c.fill(); }
    for (const [x, color] of [[159, '#3fe0ff'], [481, '#ff5fb0']]) { const g = c.createRadialGradient(x, 150, 20, x, 150, 230); g.addColorStop(0, color + '66'); g.addColorStop(1, color + '00'); c.fillStyle = g; c.fillRect(0, 0, W, 290); }
    const desk = c.createLinearGradient(0, 284, 0, H); desk.addColorStop(0, '#5b4a86'); desk.addColorStop(1, '#3a2d60'); c.fillStyle = desk; c.fillRect(0, 284, W, H - 284); c.fillStyle = '#8f7cc4'; c.fillRect(0, 284, W, 3);
    return room;
  }
  function cat(ctx, x, y, joy, look, t) {
    ctx.fillStyle = '#1c1430'; ctx.strokeStyle = '#ff9fd0'; ctx.lineWidth = 1.5; const ear = Math.sin(t * 3) > 0.93 ? 4 : 0;
    ctx.beginPath(); ctx.moveTo(x - 40, y + 40); ctx.lineTo(x - 40, y - 6); ctx.lineTo(x - 37 - ear, y - 32); ctx.lineTo(x - 14, y - 16); ctx.lineTo(x + 14, y - 16); ctx.lineTo(x + 37, y - 32); ctx.lineTo(x + 40, y - 6); ctx.lineTo(x + 40, y + 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const s of [-1, 1]) { ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.ellipse(x + s * 17, y + 1, 9, 5.5 + joy * 3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(x + s * 17 + look * 5, y + 1, 2.8, 5 + joy * 2.5, 0, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#ff9fd0'; ctx.beginPath(); ctx.moveTo(x - 4, y + 9); ctx.lineTo(x + 4, y + 9); ctx.lineTo(x, y + 13); ctx.fill();
  }
  function badge(ctx, x, y, share) { // full, half or empty, for how much of the part is yours
    U.circle(ctx, x, y, 14, '#e3daf0'); ctx.save(); ctx.beginPath(); ctx.rect(x - 15, y + 15 - 30 * share, 30, 30 * share); ctx.clip(); U.circle(ctx, x, y, 14, share > 0.9 ? '#1f7d5a' : '#dd8b1c'); ctx.restore();
    ctx.strokeStyle = share ? '#fff' : '#a799bd'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(x, y, 6, 0.75, TAU - 0.75); ctx.stroke();
    if (!share) { ctx.strokeStyle = '#c2356f'; ctx.beginPath(); ctx.moveTo(x - 9, y + 9); ctx.lineTo(x + 9, y - 9); ctx.stroke(); }
  }

  define('ai-and-ownership', {
    h: H,
    hint: 'Tap a card to change how that part was made, and watch what the cat gets on its copy. The holes are what you could stop it from taking.',
    tip: 'Tap a card',
    fidelity: 'model',
    modelNote: 'A simple reading of the US Copyright Office report of January 2025. Real cases are decided one by one, other countries differ, and this is not legal advice.',
    params: NAMES.map((k, i) => ({ k, label: LABEL[i], type: 'select', options: WAYS, v: STORY[0][i] })),
    init: (P) => { const ways = NAMES.map((k) => P[k]); return { t: 0, clock: 0, beat: 0, own: false, set: [...ways], ways, drawn: '', a: sheet(), b: sheet(), over: -1, joy: 0.5, pop: [0, 0, 0, 0] }; },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; S.pop = S.pop.map((v) => Math.max(0, v - dt * 4));
      const change = (i, way) => { if (S.ways[i] !== way) { S.ways[i] = way; S.pop[i] = 1; } S.clock = 0; };
      NAMES.forEach((k, i) => { if (P[k] !== S.set[i]) { S.set[i] = P[k]; S.own = true; change(i, P[k]); } });
      S.over = I.mouse.inside && I.mouse.y > CY - 8 ? clamp(Math.floor((I.mouse.x - 12) / 154), 0, 3) : -1;
      if (I.mouse.clicked) { S.own = true; if (S.over >= 0) change(S.over, WAYS[(WAYS.indexOf(S.ways[S.over]) + 1) % 3]); }
      if (!S.own && I.auto && S.clock > BEAT) { S.beat++; STORY[S.beat % STORY.length].forEach((way, i) => change(i, way)); }
      const got = S.ways.reduce((n, way) => n + (way === GEN ? 1 : way === PART ? 0.5 : 0), 0) / 4;
      S.joy += ((S.clock > SCAN ? got : 0.5) - S.joy) * (1 - Math.exp(-6 * dt));
    },
    draw(ctx, S) {
      const key = S.ways.join(); if (key !== S.drawn) { S.drawn = key; paint(S.a, S.ways, false); paint(S.b, S.ways, true); }
      U.clear(ctx, H); ctx.drawImage(backdrop(), 0, 0, W, H);
      const k = ease((S.clock - 0.25) / (SCAN - 0.25)), scanning = k > 0 && k < 1;
      U.text(ctx, 'Your picture', AX, 44, '#bdf3ff', 17); U.text(ctx, "The cat's copy", BX, 44, '#ffc4e2', 17);
      cat(ctx, 574, 42, S.joy, scanning ? k * 2 - 1.6 : -0.7, S.t);
      for (const [x, color] of [[AX, '#3fe0ff'], [BX, '#ff5fb0']]) { ctx.fillStyle = '#12082a80'; ctx.fillRect(x - 2, PY + 2, PW + 14, PH + 14); ctx.fillStyle = color; ctx.fillRect(x - 7, PY - 7, PW + 14, PH + 14); ctx.fillStyle = '#fff'; ctx.fillRect(x - 4, PY - 4, PW + 8, PH + 8); }
      ctx.drawImage(S.a, AX, PY, PW, PH);
      ctx.fillStyle = '#cfc2e6'; ctx.fillRect(BX, PY, PW, PH);
      if (k > 0) ctx.drawImage(S.b, 0, 0, PW * 2 * k, PH * 2, BX, PY, PW * k, PH);
      for (const s of [-1, 1]) { ctx.fillStyle = '#1c1430'; ctx.strokeStyle = '#ff9fd0'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(574 + s * 27 - 10, PY - 13, 20, 20, 9); ctx.fill(); ctx.stroke(); }
      if (scanning) for (const x of [AX + PW * k, BX + PW * k]) { const g = ctx.createLinearGradient(x - 34, 0, x, 0); g.addColorStop(0, '#9ffcff00'); g.addColorStop(1, '#9ffcffb0'); ctx.fillStyle = g; const from = Math.max(x - 34, x < 320 ? AX : BX); ctx.fillRect(from, PY, x - from, PH); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1.5, PY - 5, 3, PH + 10); }
      S.ways.forEach((way, i) => {
        const x = 17 + i * 154, over = S.over === i, lift = Math.sin(S.pop[i] * Math.PI) * 7 + (over ? 3 : 0), y = CY - lift;
        ctx.fillStyle = '#12082a66'; ctx.beginPath(); ctx.roundRect(x + 3, CY + 5, 144, 96, 12); ctx.fill();
        ctx.fillStyle = '#fffaf2'; ctx.beginPath(); ctx.roundRect(x, y, 144, 96, 12); ctx.fill(); ctx.strokeStyle = TINT[way]; ctx.lineWidth = over ? 5 : 3; ctx.stroke();
        // a close look at the part, cut from the picture itself
        const tw = U.phone ? 62 : 74, mx = x + (U.phone ? 107 : 114), [sx, sy] = [[178, 2], [140, 78], [44, 6], [24, 86]][i];
        ctx.save(); ctx.beginPath(); ctx.roundRect(x + 9, y + 9, tw, 48, 6); ctx.clip(); const cw = i === 0 ? 72 : 104, ch = cw * 48 / tw; ctx.drawImage(S.a, sx * 2, sy * 2, cw * 2, ch * 2, x + 9, y + 9, tw, 48); ctx.restore();
        badge(ctx, mx, y + 24, way === HAND ? 1 : way === PART ? 0.5 : 0); U.text(ctx, LABEL[i], mx, y + 54, INK, 13, 'center');
        ctx.fillStyle = TINT[way]; ctx.beginPath(); ctx.roundRect(x + 9, y + 64, 126, 24, 7); ctx.fill(); U.text(ctx, way, x + 72, y + 81, '#fff', 14, 'center');
      });
    },
  });
})();
