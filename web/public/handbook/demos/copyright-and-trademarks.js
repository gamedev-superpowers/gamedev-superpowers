// A sorting office for the parts of a small game. Each part rides in with its license on a tag, and one small rule
// decides which of three boxes it belongs in. Skip the check and the wrong parts come back as letters.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 404, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const INK = '#33314f', RED = '#e5484d', BELT = 222, MID = 250, GAP = 188, CARD = 58;
  const BOXES = [
    { name: 'Use it', x: 112, color: '#4db37e', dark: '#2f8a5d' },
    { name: 'Keep its notice', x: 320, color: '#f0b429', dark: '#c48a12' },
    { name: 'Stop', x: 528, color: '#ef6a7a', dark: '#c4475a' },
  ];
  const USE = 0, NOTICE = 1, STOP = 2;

  // ------------------------------------------------ the parts: how each looks, and the rule for it
  const line = (c, color, w, draw) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); draw(c); c.stroke(); };
  const fill = (c, color, draw) => { c.fillStyle = color; c.beginPath(); draw(c); c.fill(); };
  const face = (c, color, ears) => {
    fill(c, color, () => { c.moveTo(-26, 30); c.lineTo(-26, -6); if (ears) { c.lineTo(-24, -32); c.lineTo(-9, -18); c.lineTo(9, -18); c.lineTo(24, -32); } else { c.bezierCurveTo(-26, -38, 26, -38, 26, -6); } c.lineTo(26, -6); c.lineTo(26, 30); c.closePath(); });
    U.circle(c, -10, 0, 4, INK); U.circle(c, 10, 0, 4, INK); line(c, INK, 2.5, () => c.arc(0, 8, 6, 0.3, Math.PI - 0.3));
  };
  const note = (c, color) => { line(c, color, 5, () => { c.moveTo(-10, 20); c.lineTo(-10, -22); c.lineTo(20, -28); c.lineTo(20, 13); }); fill(c, color, () => { c.ellipse(-18, 21, 10, 7.5, -0.3, 0, TAU); c.moveTo(22, 14); c.ellipse(12, 14, 10, 7.5, -0.3, 0, TAU); }); };
  const code = (c, color, mark) => { fill(c, color, () => c.rect(-32, -26, 64, 52)); fill(c, 'rgba(255,255,255,.25)', () => c.rect(-32, -26, 64, 11)); line(c, '#fff', 4.5, () => { c.moveTo(-12, -6); c.lineTo(-21, 4); c.lineTo(-12, 14); c.moveTo(12, -6); c.lineTo(21, 4); c.lineTo(12, 14); if (mark) { c.moveTo(4, -8); c.lineTo(-4, 16); } }); };
  const letters = (c, text, color, size) => { c.fillStyle = color; c.font = U.font(size, 800); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(text, 0, size * 0.34); };
  const PARTS = [
    { name: 'Your own cat', tag: 'You drew it', rule: () => [USE, 'It is yours'], draw: (c) => face(c, '#ff9a4d', true) },
    { name: 'Code library', tag: 'MIT license', rule: () => [NOTICE, 'Ship its notice'], draw: (c) => code(c, '#5a7be0', true) },
    { name: 'A famous hero', tag: 'Somebody else\'s', rule: () => [STOP, 'Not your hero'], draw: (c) => { face(c, '#7bc6f2', false); fill(c, RED, () => { c.rect(-28, -24, 56, 9); c.moveTo(-28, -20); c.lineTo(-42, -28); c.lineTo(-40, -12); }); } },
    { name: 'Match three', tag: 'A way to play', rule: () => [USE, 'Ideas are free'], draw: (c) => { ['#ef6a7a', '#4db37e', '#f0b429', '#5a7be0', '#ef6a7a', '#4db37e', '#ef6a7a', '#f0b429', '#5a7be0'].forEach((k, i) => fill(c, k, () => c.arc((i % 3 - 1) * 23, (Math.floor(i / 3) - 1) * 21, 8.5, 0, TAU))); line(c, INK, 3, () => c.ellipse(-23, 0, 13, 35, 0, 0, TAU)); } },
    { name: 'A song', tag: 'No selling (NC)', rule: (P) => (P.sold ? [STOP, 'You sell the game'] : [NOTICE, 'Free game: name them']), draw: (c) => note(c, '#a05ad0') },
    { name: 'A font', tag: 'Open Font License', rule: () => [NOTICE, 'Ship its notice'], draw: (c) => letters(c, 'Aa', '#33314f', 50) },
    { name: 'The title', tag: 'Sounds like a rival', rule: () => [STOP, 'Buyers mix them up'], draw: (c) => { for (const [y, t, k] of [[-14, 'TRIBO', '#33314f'], [16, 'TRIBOH', RED]]) { c.save(); c.translate(0, y); letters(c, t, k, 20); c.restore(); } } },
    { name: 'Physics code', tag: 'GPL license', rule: (P) => (P.open ? [NOTICE, 'Your source is open'] : [STOP, 'It wants your source']), draw: (c) => code(c, '#2fa39a', false) },
    { name: 'Door sound', tag: 'Public domain (CC0)', rule: () => [USE, 'No conditions'], draw: (c) => { fill(c, INK, () => { c.moveTo(-28, -9); c.lineTo(-14, -9); c.lineTo(3, -24); c.lineTo(3, 24); c.lineTo(-14, 9); c.lineTo(-28, 9); }); line(c, '#ef6a7a', 4.5, () => { c.arc(6, 0, 12, -0.8, 0.8); c.moveTo(21, -17); c.arc(6, 0, 23, -0.85, 0.85); }); } },
    { name: 'Font on your PC', tag: 'License not read', rule: () => [STOP, 'Read it first'], draw: (c) => { letters(c, 'Gg', '#8a7f74', 46); } },
  ];

  // ------------------------------------------------ the office, painted once
  let room = null;
  function paintRoom() {
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; const c = room.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, '#f9e6bf'); g.addColorStop(1, '#f3d197'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let k = -1; k < 24; k++) { c.fillStyle = ['#ef6a7a', '#fff8e8', '#5a7be0', '#fff8e8'][((k % 4) + 4) % 4]; c.beginPath(); c.moveTo(k * 30, 0); c.lineTo(k * 30 + 30, 0); c.lineTo(k * 30 + 20, 13); c.lineTo(k * 30 - 10, 13); c.fill(); }
    c.fillStyle = 'rgba(160,104,48,.13)'; for (let y = 0; y < 4; y++) for (let x = 0; x < 14; x++) { c.fillRect(8 + x * 46, 26 + y * 44, 40, 38); }
    c.fillStyle = '#d99f5f'; c.fillRect(0, BELT + 30, W, H); c.fillStyle = '#c98b4b'; c.fillRect(0, BELT + 30, W, 8);
  }

  const init = () => ({ t: 0, at: 0, phase: 'ride', u: 0, aim: 0, from: [MID, 150], bins: [[], [], []], sign: null, letter: 0, bump: [0, 0, 0], roll: 0, wrong: false, drag: false, held: [0, 0], seen: 0 });
  const part = (S, k = 0) => PARTS[(S.at + k) % PARTS.length];
  const go = (S, phase) => { S.phase = phase; S.u = 0; };
  function send(S, box, from) { S.aim = box; S.from = from || [MID, BELT - CARD - 4]; go(S, 'fly'); }

  function update(S, dt, P, I) {
    S.t += dt; S.u += dt; S.letter = Math.max(0, S.letter - dt); S.bump = S.bump.map((b) => Math.max(0, b - dt * 3)); S.seen += dt;
    const { x, y, down, clicked } = I.mouse, [right, why] = part(S).rule(P), ready = S.phase === 'look';
    if (S.phase === 'ride') { S.roll += dt * GAP / 0.55; if (S.u >= 0.55) go(S, 'look'); }
    if (ready && !P.check) { if (S.u > 0.25) send(S, USE); }
    else if (ready) {
      if (clicked && y > 284) send(S, x < 216 ? 0 : x < 424 ? 1 : 2);
      else if (clicked && Math.abs(x - MID) < CARD + 10 && y < BELT + 20) S.drag = true;
      else if (I.pressed.has('ArrowLeft')) send(S, 0); else if (I.pressed.has('ArrowDown')) send(S, 1); else if (I.pressed.has('ArrowRight')) send(S, 2);
      else if (I.auto && S.u > 0.95) send(S, right);
      if (S.drag) { S.held = [x, y]; if (!down) { S.drag = false; if (y > 262) send(S, x < 216 ? 0 : x < 424 ? 1 : 2, [x, y]); } }
    } else S.drag = false;
    if (S.phase === 'fly' && S.u > 0.42) {
      S.bump[S.aim] = 1;
      if (P.check && S.aim !== right) { S.from = [BOXES[S.aim].x, 300]; S.aim = right; S.wrong = true; go(S, 'back'); return; }
      const bin = S.bins[S.aim]; bin.push(part(S)); if (bin.length > 4) bin.shift();
      const bad = S.aim !== right; S.sign = { why, box: right, bad }; S.seen = 0; S.wrong = false; if (bad) S.letter = 1.5;
      S.at = (S.at + 1) % PARTS.length; go(S, bad ? 'wait' : 'ride');
    }
    if (S.phase === 'back' && S.u > 0.75) { S.bump[S.aim] = 1; const bin = S.bins[S.aim]; bin.push(part(S)); if (bin.length > 4) bin.shift(); S.sign = { why, box: right, bad: false }; S.seen = 0; S.wrong = false; S.at = (S.at + 1) % PARTS.length; go(S, 'ride'); }
    if (S.phase === 'wait' && S.u > 1) go(S, 'ride');
  }

  function card(ctx, p, x, y, size, tilt = 0, tag = true) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(size, size);
    ctx.fillStyle = 'rgba(70,40,20,.25)'; ctx.fillRect(-CARD + 5, -CARD + 7, CARD * 2, CARD * 2); ctx.fillStyle = '#fffdf6'; ctx.fillRect(-CARD, -CARD, CARD * 2, CARD * 2); ctx.fillStyle = '#eee3cf'; ctx.fillRect(-CARD, CARD - 26, CARD * 2, 26);
    ctx.save(); ctx.translate(0, -14); p.draw(ctx); ctx.restore();
    if (tag) U.text(ctx, p.name, 0, CARD - 8, INK, 13, 'center'); ctx.restore();
  }
  function icon(ctx, p, x, y, size) { ctx.save(); ctx.translate(x, y); ctx.scale(size, size); ctx.fillStyle = '#fffdf6'; ctx.fillRect(-42, -42, 84, 84); ctx.strokeStyle = 'rgba(70,40,20,.3)'; ctx.lineWidth = 3; ctx.strokeRect(-42, -42, 84, 84); p.draw(ctx); ctx.restore(); }

  function draw(ctx, S, P) {
    if (!room) paintRoom(); ctx.drawImage(room, 0, 0, W, H);
    const riding = S.phase === 'ride' ? 1 - ease(S.u / 0.55) : 0, cy = BELT - CARD - 4, next = S.phase === 'ride' || S.phase === 'look' ? 0 : 1;
    // the belt
    ctx.fillStyle = 'rgba(70,40,20,.25)'; ctx.fillRect(0, BELT + 24, W, 12); ctx.fillStyle = '#3d3b5c'; ctx.fillRect(0, BELT - 4, 402, 28); ctx.fillStyle = '#56547c'; ctx.fillRect(0, BELT - 4, 402, 7); U.circle(ctx, 402, BELT + 10, 14, '#3d3b5c');
    for (let x = (S.roll % 40) - 40; x < 400; x += 40) { U.circle(ctx, x + 12, BELT + 11, 7, '#8f8cb8'); U.circle(ctx, x + 12, BELT + 11, 2.5, '#3d3b5c'); }
    for (let k = 2; k >= next; k--) { if (k === 0 && S.drag) continue; const x = MID - (k - next + (next ? 1 : 0)) * GAP - riding * GAP; if (x > -70) { ctx.globalAlpha = k ? 0.85 : 1; card(ctx, part(S, k), x, cy, 1, 0); ctx.globalAlpha = 1; } }
    // the tag and the lens, over the part that is looked at
    if (S.phase === 'look' || S.phase === 'ride') {
      const p = part(S), in_ = S.phase === 'look' ? ease(S.u * 6) : 0, y = lerp(-30, 48, in_);
      if (in_ > 0 && P.check) { ctx.strokeStyle = '#8a5a36'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(MID, y + 15); ctx.lineTo(MID, cy - CARD); ctx.stroke(); ctx.font = U.font(15, 600); const w = ctx.measureText(p.tag).width + 34; ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(MID - w / 2, y - 15); ctx.lineTo(MID + w / 2, y - 15); ctx.lineTo(MID + w / 2, y + 15); ctx.lineTo(MID - w / 2, y + 15); ctx.closePath(); ctx.fill(); U.text(ctx, p.tag, MID, y + 5.5, '#fff4d8', 14.5, 'center');
        if (!S.drag) { const a = S.u * 5, lx = MID + Math.cos(a) * 20 + 14, ly = cy - 10 + Math.sin(a) * 15; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.strokeStyle = '#8a5a36'; ctx.beginPath(); ctx.moveTo(lx + 17, ly + 17); ctx.lineTo(lx + 36, ly + 36); ctx.stroke(); ctx.lineWidth = 5; U.circle(ctx, lx, ly, 23, 'rgba(190,232,255,.28)', INK); } }
    }
    // what was decided, on the wall at the end of the belt
    if (S.sign) { const b = BOXES[S.sign.box], k = Math.min(1, S.seen * 5), pop = 1 + 0.25 * (1 - k); ctx.save(); ctx.translate(522, 116); ctx.scale(pop, pop); ctx.rotate(-0.035); ctx.globalAlpha = k; ctx.fillStyle = 'rgba(70,40,20,.2)'; ctx.fillRect(-97, -42, 200, 92); ctx.fillStyle = '#fffdf6'; ctx.fillRect(-102, -47, 200, 92); ctx.lineWidth = 4; ctx.strokeStyle = b.dark; ctx.strokeRect(-95, -40, 186, 78); U.text(ctx, b.name.toUpperCase(), -2, -6, b.dark, 19, 'center'); U.text(ctx, S.sign.why, -2, 21, INK, 14, 'center'); ctx.restore(); ctx.globalAlpha = 1; }
    // the boxes
    BOXES.forEach((b, i) => {
      const closed = !P.check && i; ctx.globalAlpha = closed ? 0.4 : 1; const dy = Math.sin(S.bump[i] * Math.PI) * 5, x = b.x, y = 318 + dy, shake = S.letter > 0 && !i ? Math.sin(S.t * 50) * 2.5 * S.letter : 0;
      ctx.save(); ctx.translate(shake, 0); ctx.fillStyle = 'rgba(70,40,20,.25)'; ctx.fillRect(x - 92, 384, 196, 12); ctx.fillStyle = b.dark; ctx.fillRect(x - 94, y - 22, 188, 40);
      S.bins[i].forEach((p, k) => icon(ctx, p, x - 64 + k * 43, y - 12, 0.44)); ctx.fillStyle = b.color; ctx.fillRect(x - 98, y, 196, 72 - dy); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x - 98, y, 196, 6);
      const hot = S.drag && S.held[1] > 262 && (S.held[0] < 216 ? 0 : S.held[0] < 424 ? 1 : 2) === i; if (hot) { ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeRect(x - 96, y + 2, 192, 68); }
      U.text(ctx, P.check || i ? b.name : 'Ship it all', x, y + 44, i === 1 ? '#3d2a00' : '#fff', 19, 'center'); ctx.restore(); ctx.globalAlpha = 1;
    });
    if (S.letter > 0) { const k = 1.5 - S.letter, u = ease(k * 2.6), x = lerp(112, 128, u), y = lerp(310, 236, u); ctx.save(); ctx.translate(x, y); ctx.rotate(-0.1 + Math.sin(k * 14) * 0.05 * (1.5 - k)); ctx.fillStyle = 'rgba(70,40,20,.3)'; ctx.fillRect(-72, -41, 150, 92); ctx.fillStyle = '#fff'; ctx.fillRect(-77, -47, 150, 92); ctx.lineWidth = 3; ctx.strokeStyle = RED; ctx.strokeRect(-77, -47, 150, 92); ctx.beginPath(); ctx.moveTo(-77, -47); ctx.lineTo(-2, 4); ctx.lineTo(73, -47); ctx.stroke(); U.circle(ctx, -2, 2, 15, RED); U.text(ctx, '!', -2, 9, '#fff', 20, 'center'); U.text(ctx, S.sign?.box === STOP ? 'Take it down' : 'Notice missing', -2, 36, RED, 14, 'center'); ctx.restore(); }
    // the part in the air
    if (S.drag) card(ctx, part(S), S.held[0], S.held[1], 0.9, 0.05);
    else if (S.phase === 'fly' || S.phase === 'back') { const back = S.phase === 'back', u = clamp(S.u / (back ? 0.75 : 0.42), 0, 1), e = ease(u), x = lerp(S.from[0], BOXES[S.aim].x, e), y = lerp(S.from[1], 300, u * u) - Math.sin(u * Math.PI) * (back ? 130 : 30); card(ctx, part(S), x, y, back ? 0.42 + Math.sin(u * Math.PI) * 0.4 : lerp(1, 0.42, e), (back ? 6.28 : 0.35) * e, !back); if (back) { ctx.globalAlpha = 1 - u; U.text(ctx, 'Not there', S.from[0], 268 - u * 20, RED, 20, 'center'); ctx.globalAlpha = 1; } }
  }

  define('copyright-and-trademarks', {
    h: H,
    hint: 'Read the tag and send each part to its box. Then sell the game, open its source or skip the check, and see which parts change their box.',
    tip: 'Tap a box, or drag the part into it',
    fidelity: 'model', modelNote: 'One short rule for each part. Real licenses have versions and details, a real name needs a search, and the law differs by country. This is not legal advice.',
    params: [
      { k: 'check', label: 'Check every part', type: 'bool', v: true },
      { k: 'sold', label: 'You sell the game', type: 'bool', v: true },
      { k: 'open', label: 'You share your source code', type: 'bool', v: false },
    ],
    init, update, draw,
  });
})();
