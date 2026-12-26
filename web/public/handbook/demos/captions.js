// Subtitles and captions. A mouse crosses a kitchen at night and the sound is off. Whatever matters is heard and not
// seen: a cat's bell, a friend, a liar with the same words, footsteps. The switches below the picture are the parts of
// a caption. Each one gives back something that listening would have told you, and without it the mouse gets caught.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const W = U.W, H = 540, FLOOR = 354, PICTURE = 452, SEG = 600, CUP = 122;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const back = (x) => { const u = clamp(x, 0, 1) - 1; return 1 + 2.6 * u * u * u + 1.6 * u * u; };

  // ---------------------------------------------------------------- what is heard
  const PIP = 'Pip', ROOK = 'Rook', other = (side) => (side === 'left' ? 'right' : 'left');
  const SAME = ['Over here! It is safe.', 'Come on, this way!', 'Quick, the cheese is here.'];
  // side = where the sound comes from. safe = what a listener would do. parts = the voice, cut where it takes a breath.
  function makeBeat(kind, side, light, n) {
    if (kind === 'bell') return { kind, light, safe: other(side), long: 4.6, lines: [{ at: 0.5, sound: 1, side, text: 'cat bell jingles' }], missed: `a cat bell on the ${side}` };
    if (kind === 'steps') return { kind, light, safe: 'hide', long: 4.6, lines: [{ at: 0.5, sound: 1, side: 'up', text: 'footsteps, getting closer' }], missed: 'footsteps. A person: hide' };
    if (kind === 'talk') { const text = SAME[n % SAME.length], a = { at: 0.4, who: PIP, side, text }, b = { at: 1.5, who: ROOK, side: other(side), text }; if (n % 2) [a.at, b.at] = [b.at, a.at]; return { kind, light, safe: side, long: 5.4, lines: [a, b], missed: `Pip was on the ${side}. Rook lies` }; }
    const trap = side, parts = ['Listen. I went over this', 'counter last night.', 'Somebody set a trap there,', 'with cheese. So please,', `do not go ${trap}. Go ${other(trap)}.`];
    return { kind: 'speech', light, safe: other(trap), long: 10.4, trap, lines: [{ at: 0.4, who: PIP, side: other(trap), speech: [[parts[0], parts[1]], [parts[2], parts[3]], [parts[4]]], each: 3, text: parts.join(' ') }], missed: `"do not go ${trap}", at the very end` };
  }
  // The parts of a caption that this moment cannot do without.
  const NEEDS = { bell: ['sounds', 'arrows'], steps: ['sounds'], talk: ['arrows', 'names'], speech: ['short'] };
  const SWITCHES = [['sounds', 'Sounds'], ['arrows', 'Arrows'], ['names', 'Names'], ['box', 'Box'], ['short', 'Short']];
  const lacking = (S) => { const list = [...NEEDS[S.beat.kind]]; if (S.beat.light) list.push('box'); return list.filter((k) => !S.on[k]); };

  // ---------------------------------------------------------------- painting: every object is painted once and kept
  const store = new Map(); let sharp = 1;
  function sprite(key, w, h, paint) {
    const id = `${key}@${sharp}`; if (!store.has(id)) { const cv = document.createElement('canvas'); cv.width = Math.ceil(w * sharp); cv.height = Math.ceil(h * sharp); const c = cv.getContext('2d'); if (c) { c.scale(sharp, sharp); paint(c, w, h); } store.set(id, cv); }
    return store.get(id);
  }
  // A shape in the dark with moonlight along its upper edge.
  function solid(c, path, base, edge, { lift = 3, wide = 5, glow = 0.75, side = 0 } = {}) {
    c.save(); c.fillStyle = base; c.fill(path); c.clip(path); c.globalAlpha = glow; c.translate(side, lift); c.strokeStyle = edge; c.lineWidth = wide; c.lineJoin = 'round'; c.stroke(path); c.globalAlpha = glow * 0.35; c.lineWidth = wide * 3; c.stroke(path); c.restore();
  }
  const P = (draw) => { const p = new Path2D(); draw(p); return p; };
  const down = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const across = (c, x0, x1, ...stops) => { const g = c.createLinearGradient(x0, 0, x1, 0); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; };
  const MOON = '#a9d3f5';

  const PROPS = {
    kettle: [190, 190, (c) => {
      solid(c, P((p) => { p.moveTo(140, 92); p.quadraticCurveTo(168, 84, 176, 56); p.lineTo(187, 60); p.quadraticCurveTo(180, 104, 146, 128); p.closePath(); }), '#1c3a4c', MOON);
      c.strokeStyle = '#142636'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.moveTo(46, 76); c.bezierCurveTo(40, 4, 134, 4, 128, 76); c.stroke(); c.strokeStyle = 'rgba(169,211,245,0.5)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(46, 66); c.bezierCurveTo(44, 8, 130, 8, 128, 66); c.stroke();
      solid(c, P((p) => { p.moveTo(26, 176); p.bezierCurveTo(4, 120, 36, 68, 86, 66); p.bezierCurveTo(138, 68, 168, 120, 148, 176); p.quadraticCurveTo(86, 190, 26, 176); }), across(c, 10, 160, '#1c4258', '#2f6b86', '#16354a', '#0f2433'), MOON, { wide: 6 });
      solid(c, P((p) => p.ellipse(86, 66, 34, 9, 0, 0, 7)), '#234e66', MOON, { lift: 2, wide: 3 }); c.fillStyle = '#d9a441'; c.beginPath(); c.arc(86, 54, 8, 0, 7); c.fill(); c.fillStyle = 'rgba(210,235,255,0.35)'; c.beginPath(); c.ellipse(52, 112, 8, 28, 0.35, 0, 7); c.fill();
    }],
    bottle: [70, 250, (c) => {
      const body = P((p) => { p.moveTo(24, 6); p.lineTo(46, 6); p.lineTo(46, 74); p.bezierCurveTo(48, 100, 66, 100, 66, 130); p.lineTo(66, 240); p.quadraticCurveTo(35, 250, 4, 240); p.lineTo(4, 130); p.bezierCurveTo(4, 100, 22, 100, 24, 74); p.closePath(); });
      c.globalAlpha = 0.93; solid(c, body, across(c, 4, 66, '#0e3a35', '#1f7261', '#0f4a42', '#08241f'), '#9ff0d2', { side: 3, lift: 1, wide: 4 }); c.globalAlpha = 1; c.fillStyle = '#5b3a26'; c.fillRect(25, 0, 20, 14); c.fillStyle = '#d8cda8'; c.fillRect(6, 152, 58, 52); c.fillStyle = 'rgba(8,20,30,0.45)'; c.fillRect(6, 152, 58, 52); c.fillStyle = '#6d8a95'; c.fillRect(14, 164, 42, 4); c.fillRect(14, 174, 30, 3); c.fillRect(14, 182, 36, 3); c.fillStyle = 'rgba(200,255,235,0.4)'; c.fillRect(12, 112, 4, 34);
    }],
    jar: [110, 140, (c) => {
      const glass = P((p) => p.roundRect(6, 26, 98, 112, 16)); solid(c, glass, 'rgba(70,120,145,0.30)', MOON, { wide: 4 }); c.save(); c.clip(glass); const dye = ['#b86b3c', '#8c4b33', '#d59a55', '#6d3d2c']; for (let k = 0; k < 60; k++) { c.fillStyle = dye[k % 4]; c.beginPath(); c.arc(14 + U.hash(k, 1, 2) * 84, 72 + U.hash(k, 2, 2) * 66, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(255,230,190,0.16)'; c.beginPath(); c.arc(12 + U.hash(k, 1, 2) * 84, 69 + U.hash(k, 2, 2) * 66, 3, 0, 7); c.fill(); } c.fillStyle = across(c, 6, 104, 'rgba(8,20,34,0.1)', 'rgba(8,20,34,0.7)'); c.fillRect(0, 20, 110, 120); c.restore();
      solid(c, P((p) => p.roundRect(10, 6, 90, 24, 6)), '#9a4a3a', '#ffd0b0', { lift: 2, wide: 3 }); c.fillStyle = 'rgba(220,240,255,0.42)'; c.beginPath(); c.roundRect(15, 40, 6, 78, 3); c.fill();
    }],
    plates: [180, 96, (c) => { for (let k = 0; k < 6; k++) { const y = 84 - k * 12, w = 82 - (k % 2) * 6; solid(c, P((p) => { p.moveTo(90 - w, y - 6); p.quadraticCurveTo(90, y + 18, 90 + w, y - 6); p.quadraticCurveTo(90, y - 14, 90 - w, y - 6); }), ['#27465a', '#345a70', '#5a3d4a'][k % 3], '#d3ecff', { lift: 2, wide: 3 }); } }],
    crock: [130, 250, (c) => {
      const stick = (x, a, len, head) => { c.save(); c.translate(x, 160); c.rotate(a); solid(c, P((p) => { p.rect(-4, -len, 8, len); }), '#6b442c', '#f3c18d', { side: 2, lift: 0, wide: 2 }); solid(c, P(head(len)), '#7d5032', '#f3c18d', { wide: 3 }); c.restore(); };
      stick(46, -0.24, 104, (l) => (p) => p.ellipse(0, -l - 14, 14, 23, 0, 0, 7)); stick(70, 0.06, 120, (l) => (p) => p.roundRect(-13, -l - 34, 26, 42, 8)); stick(86, 0.30, 96, (l) => (p) => p.ellipse(0, -l - 14, 17, 17, 0, 0, 7));
      solid(c, P((p) => { p.moveTo(20, 146); p.lineTo(110, 146); p.quadraticCurveTo(116, 210, 102, 246); p.lineTo(28, 246); p.quadraticCurveTo(14, 210, 20, 146); }), across(c, 14, 116, '#6b5560', '#a88478', '#5a4552', '#2f2632'), '#ffe3cc', { wide: 5 }); c.fillStyle = 'rgba(30,60,90,0.65)'; c.fillRect(17, 180, 96, 10); c.fillRect(18, 196, 94, 4);
    }],
    toaster: [190, 136, (c) => { solid(c, P((p) => p.roundRect(8, 22, 174, 104, 26)), down(c, 20, 130, '#8c5a4c', '#33202c'), '#ffd9c4', { wide: 6 }); c.fillStyle = '#120d16'; c.beginPath(); c.roundRect(36, 24, 116, 9, 4); c.fill(); solid(c, P((p) => p.roundRect(56, 2, 78, 26, 10)), '#b27a44', '#ffe0ad', { lift: 2, wide: 3 }); c.fillStyle = '#ffb15a'; c.beginPath(); c.arc(158, 98, 5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,220,200,0.2)'; c.beginPath(); c.roundRect(20, 46, 9, 58, 4); c.fill(); c.fillStyle = '#120d16'; c.fillRect(20, 126, 24, 9); c.fillRect(146, 126, 24, 9); }],
    apple: [70, 74, (c) => { solid(c, P((p) => { p.moveTo(35, 20); p.bezierCurveTo(10, 4, 0, 34, 10, 56); p.bezierCurveTo(18, 74, 28, 72, 35, 69); p.bezierCurveTo(42, 72, 54, 74, 61, 56); p.bezierCurveTo(70, 34, 60, 4, 35, 20); }), across(c, 0, 70, '#7e2434', '#a83340', '#4a1626'), '#ffb9b0', { wide: 4 }); c.strokeStyle = '#3f2a20'; c.lineWidth = 4; c.beginPath(); c.moveTo(35, 21); c.quadraticCurveTo(35, 10, 42, 3); c.stroke(); }],
    candle: [90, 150, (c) => { solid(c, P((p) => p.ellipse(45, 138, 40, 10, 0, 0, 7)), '#8a6a35', '#ffe2a0', { lift: 2, wide: 3 }); solid(c, P((p) => { p.moveTo(28, 62); p.quadraticCurveTo(45, 54, 62, 62); p.lineTo(62, 136); p.lineTo(28, 136); p.closePath(); }), down(c, 56, 136, '#ffdca0', '#7a4c38'), '#fff3cf', { wide: 4 }); c.fillStyle = '#ffe7b8'; c.beginPath(); c.roundRect(55, 60, 8, 34, 4); c.fill(); c.strokeStyle = '#2a1c18'; c.lineWidth = 3; c.beginPath(); c.moveTo(45, 60); c.lineTo(46, 48); c.stroke(); }],
    grater: [96, 190, (c) => { solid(c, P((p) => { p.moveTo(22, 34); p.lineTo(74, 34); p.lineTo(92, 186); p.lineTo(4, 186); p.closePath(); }), across(c, 4, 92, '#30495a', '#6f93a6', '#334d5e', '#1a2a38'), '#e2f4ff', { wide: 5 }); c.strokeStyle = '#7fa3b8'; c.lineWidth = 7; c.beginPath(); c.arc(48, 32, 20, Math.PI, 0); c.stroke(); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#0c1a26'; c.beginPath(); c.ellipse(48 + (x - 1.5) * (13 + y), 58 + y * 15, 3.6, 2.6, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(220,240,255,0.5)'; c.fillRect(45 + (x - 1.5) * (13 + y), 61 + y * 15, 7, 1.4); } }],
  };
  const SHELF = Object.keys(PROPS);

  function paintWall(c, w, h) {
    c.fillStyle = down(c, 0, h, '#0d2036', '#163b50'); c.fillRect(0, 0, w, h);
    for (let y = 0; y < 7; y++) for (let x = -1; x < 16; x++) { const v = U.hash(x + (y % 2) * 40, y, 3); c.fillStyle = `rgba(${90 + v * 60},${150 + v * 50},${185 + v * 30},${0.05 + v * 0.10})`; c.beginPath(); c.roundRect(x * 60 + (y % 2) * 30 + 2, 170 + y * 30, 56, 26, 4); c.fill(); c.fillStyle = 'rgba(200,230,255,0.07)'; c.fillRect(x * 60 + (y % 2) * 30 + 6, 171 + y * 30, 48, 2); }
    // the window
    const wx = 300, wy = 24, ww = 300, wh = 216; c.fillStyle = down(c, wy, wy + wh, '#1c4f86', '#6fb6d6'); c.fillRect(wx, wy, ww, wh); for (let k = 0; k < 46; k++) { c.fillStyle = `rgba(235,247,255,${0.25 + U.hash(k, 4) * 0.7})`; const r = 0.7 + U.hash(k, 5) * 1.3; c.fillRect(wx + U.hash(k, 6) * ww, wy + U.hash(k, 7) * wh * 0.7, r, r); }
    const g = c.createRadialGradient(wx + 206, wy + 70, 10, wx + 206, wy + 70, 130); g.addColorStop(0, 'rgba(240,250,255,0.75)'); g.addColorStop(0.3, 'rgba(190,225,250,0.28)'); g.addColorStop(1, 'rgba(160,210,250,0)'); c.fillStyle = g; c.fillRect(wx, wy, ww, wh); c.fillStyle = '#f4faff'; c.beginPath(); c.arc(wx + 206, wy + 70, 34, 0, 7); c.fill(); c.fillStyle = 'rgba(150,190,220,0.4)'; for (const [x, y, r] of [[-10, -8, 8], [9, 6, 10], [-4, 14, 5], [14, -14, 4]]) { c.beginPath(); c.arc(wx + 206 + x, wy + 70 + y, r, 0, 7); c.fill(); }
    c.fillStyle = '#123252'; c.beginPath(); c.moveTo(wx, wy + wh); c.lineTo(wx, wy + 166); [[24, 150], [48, 166], [48, 140], [84, 140], [84, 158], [108, 134], [134, 158], [134, 176], [180, 176], [180, 128], [190, 128], [190, 112], [200, 112], [200, 128], [222, 128], [222, 170], [262, 150], [300, 168]].forEach(([x, y]) => c.lineTo(wx + x, wy + y)); c.lineTo(wx + ww, wy + wh); c.fill(); c.fillStyle = '#ffce6e'; for (const [x, y] of [[60, 152], [70, 166], [190, 142], [206, 156], [20, 176], [250, 176]]) c.fillRect(wx + x, wy + y, 6, 8);
    c.strokeStyle = '#0c2033'; c.lineWidth = 15; c.strokeRect(wx, wy, ww, wh); c.lineWidth = 9; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh / 2); c.lineTo(wx + ww, wy + wh / 2); c.stroke(); c.strokeStyle = 'rgba(180,220,250,0.35)'; c.lineWidth = 2; c.strokeRect(wx + 8, wy + 8, ww - 16, wh - 16); c.fillStyle = '#17364e'; c.fillRect(wx - 22, wy + wh + 4, ww + 44, 16); c.fillStyle = 'rgba(190,225,250,0.55)'; c.fillRect(wx - 22, wy + wh + 4, ww + 44, 2.5);
    // curtains
    for (const s of [0, 1]) { const x0 = s ? wx + ww + 16 : wx - 16, dir = s ? -1 : 1; for (let k = 0; k < 5; k++) { c.fillStyle = ['#5a2b45', '#702f4a', '#4a2540', '#7a3850', '#3d2038'][k]; c.beginPath(); c.moveTo(x0 + dir * k * 14 - dir * 12, wy - 24); c.quadraticCurveTo(x0 + dir * k * 15, wy + 80, x0 + dir * (k * 5 - 14), wy + 190 - k * 14); c.lineTo(x0 + dir * (k * 5 + 4), wy + 190 - k * 14); c.quadraticCurveTo(x0 + dir * (k * 15 + 18), wy + 80, x0 + dir * (k * 14 + 6), wy - 24); c.fill(); } }
    // pans on a rail, shelf with cups
    c.fillStyle = '#0a1826'; c.fillRect(676, 44, 214, 7); c.fillStyle = 'rgba(180,220,250,0.4)'; c.fillRect(676, 44, 214, 1.6); [[712, 30, '#6e3d2e'], [776, 38, '#7d4a34'], [846, 26, '#5a3a3a']].forEach(([x, r, dye]) => { c.fillStyle = '#0e1d2b'; c.fillRect(x - 4, 48, 8, 66); solid(c, P((p) => p.arc(x, 112 + r, r, 0, 7)), dye, '#ffcfae', { wide: 4 }); c.strokeStyle = 'rgba(10,20,30,0.5)'; c.lineWidth = 3; c.beginPath(); c.arc(x, 112 + r, r * 0.68, 0, 7); c.stroke(); });
    c.fillStyle = '#0f2538'; c.fillRect(26, 130, 210, 12); c.fillStyle = 'rgba(180,220,250,0.45)'; c.fillRect(26, 130, 210, 2); [[50, '#2f6f7d'], [96, '#a5674a'], [142, '#3f5f8a'], [190, '#7d4660']].forEach(([x, dye], k) => { solid(c, P((p) => { p.moveTo(x - 16, 98 - k % 2 * 8); p.lineTo(x + 16, 98 - k % 2 * 8); p.lineTo(x + 12, 130); p.lineTo(x - 12, 130); p.closePath(); }), dye, '#d6efff', { wide: 3 }); c.strokeStyle = dye; c.lineWidth = 4; c.beginPath(); c.arc(x + 17, 112 - k % 2 * 4, 7, -1.3, 1.3); c.stroke(); });
  }
  function paintCounter(c, w, h) {
    c.fillStyle = down(c, 0, 62, '#6f8fa2', '#2c4a60'); c.fillRect(0, 0, w, 62); for (let k = 0; k < 170; k++) { c.fillStyle = U.hash(k, 8) > 0.5 ? 'rgba(215,238,255,0.10)' : 'rgba(6,18,30,0.12)'; const y = U.hash(k, 9) * 60; c.beginPath(); c.ellipse(U.hash(k, 10) * w, y, 4 + U.hash(k, 11) * 22, 1 + y * 0.03, 0, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(225,243,255,0.55)'; c.fillRect(0, 60, w, 2.5); c.fillStyle = down(c, 62, h, '#16293a', '#0a141f'); c.fillRect(0, 62, w, h - 62); for (let k = 0; k <= 4; k++) { c.fillStyle = 'rgba(4,10,16,0.8)'; c.fillRect(k * w / 4 - 2, 76, 4, h); c.fillStyle = 'rgba(150,190,220,0.10)'; c.fillRect(k * w / 4 + 10, 84, w / 4 - 24, 2); }
  }

  // ---------------------------------------------------------------- the cast
  // A mouse from the side, looking right. run = phase of its legs, scare 0 to 1, coat changes with who it is.
  const COATS = { you: ['#8d93a6', '#5b6076', '#f0a9b4'], pip: ['#c79a6b', '#8b6242', '#f7c0ae'], rook: ['#4a4458', '#2a2636', '#a26a78'] };
  function mouse(c, x, y, size, { dir = 1, run = 0, moving = 0, scare = 0, coat = 'you', t = 0, spin = 0, squash = 0, hat, scarf, look = 0 } = {}) {
    const [fur, shade, skin] = COATS[coat], bob = moving ? Math.abs(Math.sin(run)) * 5 : Math.sin(t * 2.4) * 0.8;
    c.save(); c.translate(x, y - bob); if (spin) { c.translate(0, -34 * size); c.rotate(spin); c.translate(0, 34 * size); } c.scale(dir * size * (1 + squash * 0.2), size * (1 - squash * 0.25)); c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = skin; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-34, -10); c.bezierCurveTo(-62, -4 + Math.sin(t * 3) * 4, -72, -34 - scare * 22, -90, -20 + Math.sin(t * 3 + 1) * 8 - scare * 34); c.stroke();
    const leg = (lx, phase) => { const s = moving ? Math.sin(run + phase) : 0; c.fillStyle = skin; c.beginPath(); c.ellipse(lx + s * 13, -4 - Math.max(0, moving ? Math.cos(run + phase) : 0) * 8, 9, 5, 0, 0, 7); c.fill(); }; leg(-18, 0); leg(18, 2.6);
    const body = P((p) => { p.moveTo(-38, -10); p.bezierCurveTo(-44, -50, -8, -62, 18, -46); p.bezierCurveTo(34, -38, 34, -8, 20, -5); p.bezierCurveTo(0, -1, -32, -1, -38, -10); }); const g = c.createLinearGradient(0, -58, 0, 0); g.addColorStop(0, fur); g.addColorStop(1, shade); solid(c, body, g, '#e3f1ff', { lift: 2.5, wide: 3.5, glow: 0.55 });
    leg(-26, 3.1); leg(24, 5.4);
    c.save(); c.translate(22, -44 + look * 2); c.rotate(-0.08 - scare * 0.2 + look * 0.1); const ear = (ex, ey, r, dark) => { solid(c, P((p) => p.ellipse(ex, ey - scare * 3, r, r * 1.08, 0.1, 0, 7)), dark ? shade : fur, '#e3f1ff', { lift: 2, wide: 3, glow: 0.5 }); c.fillStyle = skin; c.globalAlpha = dark ? 0.55 : 0.9; c.beginPath(); c.ellipse(ex + 1, ey + 1 - scare * 3, r * 0.64, r * 0.72, 0.1, 0, 7); c.fill(); c.globalAlpha = 1; };
    ear(10, -25, 15, true); const g2 = c.createLinearGradient(0, -24, 0, 18); g2.addColorStop(0, fur); g2.addColorStop(1, shade); solid(c, P((p) => { p.moveTo(-18, 2); p.bezierCurveTo(-20, -24, 12, -28, 24, -10); p.quadraticCurveTo(38, -4, 45, 3); p.quadraticCurveTo(38, 13, 18, 14); p.quadraticCurveTo(-14, 18, -18, 2); }), g2, '#e3f1ff', { lift: 2.5, wide: 3, glow: 0.5 }); ear(-10, -24, 18, false);
    c.fillStyle = skin; c.beginPath(); c.arc(45, 2, 4.5, 0, 7); c.fill(); c.strokeStyle = 'rgba(225,240,255,0.55)'; c.lineWidth = 1.2; for (const a of [-0.25, 0.05, 0.35]) { c.beginPath(); c.moveTo(34, 6); c.lineTo(34 + Math.cos(a + 0.2) * 24, 6 + Math.sin(a + 0.2) * 24); c.stroke(); }
    c.fillStyle = '#0c0f18'; c.beginPath(); c.arc(17, -6, 5.2 + scare * 2.2, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(18.8, -8, 1.9 + scare, 0, 7); c.fill(); if (coat === 'rook') { c.strokeStyle = '#17141f'; c.lineWidth = 4; c.beginPath(); c.moveTo(8, -15); c.lineTo(24, -10); c.stroke(); }
    if (hat) { solid(c, P((p) => { p.roundRect(-20, -34, 44, 6, 3); p.rect(-11, -66, 27, 34); }), '#171320', '#cfc0ff', { lift: 2, wide: 3 }); c.fillStyle = '#a53a4a'; c.fillRect(-11, -41, 27, 6); } c.restore();
    if (scarf) { c.fillStyle = C.yellow; c.beginPath(); c.moveTo(6, -36); c.quadraticCurveTo(20, -24, 34, -32); c.lineTo(34, -24); c.quadraticCurveTo(20, -15, 4, -28); c.fill(); c.beginPath(); c.moveTo(10, -29); c.lineTo(-4, -12 + Math.sin(t * 4) * 3); c.lineTo(8, -10 + Math.sin(t * 4) * 3); c.lineTo(20, -25); c.fill(); }
    c.restore();
  }
  // The cat comes in from the left edge; the caller mirrors it for the right. u = how far in, swipe 0 to 1.
  function cat(c, u, swipe, t) {
    c.save(); c.translate(-250 + 268 * back(u), 0); const furry = down(c, 60, 420, '#3b3350', '#120f1c');
    solid(c, P((p) => { p.moveTo(-170, 460); p.bezierCurveTo(-190, 250, -60, 190, 10, 230); p.bezierCurveTo(80, 270, 70, 380, 60, 460); p.closePath(); }), furry, '#b9c8ff', { wide: 7 });
    c.save(); c.translate(6, 190 + Math.sin(t * 2) * 3); c.rotate(0.10); const head = P((p) => { p.moveTo(-88, 6); p.bezierCurveTo(-96, -40, -92, -96, -78, -124); p.quadraticCurveTo(-48, -104, -34, -76); p.quadraticCurveTo(0, -86, 34, -76); p.quadraticCurveTo(48, -104, 78, -124); p.bezierCurveTo(92, -96, 96, -40, 88, 6); p.bezierCurveTo(80, 62, 34, 78, 0, 78); p.bezierCurveTo(-34, 78, -80, 62, -88, 6); }); solid(c, head, down(c, -120, 80, '#4a4066', '#1b1728'), '#c9d6ff', { wide: 7 });
    c.fillStyle = 'rgba(214,130,150,0.35)'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 73, -104); c.lineTo(s * 80, -58); c.lineTo(s * 50, -76); c.fill(); }
    for (const s of [-1, 1]) { const g = c.createRadialGradient(s * 38, -14, 2, s * 38, -14, 54); g.addColorStop(0, 'rgba(190,255,120,0.55)'); g.addColorStop(1, 'rgba(160,255,120,0)'); c.fillStyle = g; c.fillRect(s * 38 - 54, -68, 108, 108); c.fillStyle = '#d6f56a'; c.beginPath(); c.ellipse(s * 38, -14, 23, 19 * clamp(0.75 + swipe * 0.4, 0, 1), s * 0.18, 0, 7); c.fill(); c.fillStyle = '#0a0d08'; c.beginPath(); c.ellipse(s * 38 + 4, -13, 5 + swipe * 7, 17, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 38 - 5, -21, 3.6, 0, 7); c.fill(); }
    c.fillStyle = '#d98a96'; c.beginPath(); c.moveTo(-9, 22); c.lineTo(9, 22); c.lineTo(0, 32); c.fill(); c.strokeStyle = '#0d0a14'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 32); c.quadraticCurveTo(-4, 47, -24, 42); c.moveTo(0, 32); c.quadraticCurveTo(4, 47, 24, 42); c.stroke(); c.fillStyle = '#fff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13 - 4, 44); c.lineTo(s * 13 + 4, 44); c.lineTo(s * 13, 57); c.fill(); } c.strokeStyle = 'rgba(225,235,255,0.6)'; c.lineWidth = 2; for (const s of [-1, 1]) for (const a of [-0.2, 0.05, 0.3]) { c.beginPath(); c.moveTo(s * 30, 32); c.lineTo(s * (30 + 78 * Math.cos(a)), 32 + 78 * Math.sin(a)); c.stroke(); }
    c.restore(); c.fillStyle = '#a53a4a'; c.beginPath(); c.moveTo(-62, 258); c.quadraticCurveTo(6, 300, 66, 252); c.lineTo(66, 268); c.quadraticCurveTo(6, 316, -62, 274); c.fill(); const ring = Math.sin(t * 16) * 0.25; c.save(); c.translate(8, 290); c.rotate(ring); solid(c, P((p) => p.arc(0, 14, 17, 0, 7)), '#e0a83c', '#fff3c4', { wide: 4 }); c.fillStyle = '#4a3210'; c.fillRect(-10, 15, 20, 3); c.beginPath(); c.arc(0, 22, 3.5, 0, 7); c.fill(); c.restore();
    // the paw
    const reach = ease(swipe); c.save(); c.translate(40, 330); c.rotate(-0.75 + reach * 1.0); const long = 158 + reach * 44; solid(c, P((p) => { p.moveTo(-60, -30); p.bezierCurveTo(-10, -62, 50, -44, long * 0.62, -20); p.quadraticCurveTo(long * 0.85, -16, long + 6, -22); p.lineTo(long + 6, 22); p.quadraticCurveTo(long * 0.8, 20, long * 0.6, 24); p.bezierCurveTo(60, 40, 30, 62, -20, 58); p.bezierCurveTo(-90, 50, -96, -10, -60, -30); }), down(c, -44, 44, '#4a4066', '#1b1728'), '#c9d6ff', { wide: 5 }); c.translate(long, 0); for (const k of [-1, 0, 1]) { c.fillStyle = '#f4f6ff'; c.beginPath(); c.moveTo(16, k * 16 - 5); c.lineTo(38, k * 17 + 3); c.lineTo(16, k * 16 + 5); c.fill(); } solid(c, P((p) => { p.moveTo(-14, -26); p.bezierCurveTo(4, -40, 24, -32, 22, -14); p.bezierCurveTo(33, -8, 33, 8, 22, 14); p.bezierCurveTo(24, 32, 4, 40, -14, 26); p.quadraticCurveTo(-24, 0, -14, -26); }), '#f0ecff', '#ffffff', { wide: 3 }); c.strokeStyle = 'rgba(60,48,90,0.7)'; c.lineWidth = 3; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(24, k * 13); c.lineTo(9, k * 11); c.stroke(); } c.restore(); c.restore();
  }
  function mitt(c, x, y, close) {
    c.save(); c.translate(x, y); solid(c, P((p) => p.rect(-34, -420, 68, 330)), '#3e4b6b', '#d6e6ff', { side: 4, wide: 4 }); solid(c, P((p) => p.roundRect(-46, -112, 92, 26, 10)), '#e8dcc0', '#fff', { wide: 3 });
    c.save(); c.translate(40, -48); c.rotate(-0.7 + close * 0.5); solid(c, P((p) => p.roundRect(-15, -12, 34, 70, 17)), '#b04a3c', '#ffd2c0', { wide: 4 }); c.restore(); solid(c, P((p) => { p.moveTo(-42, -90); p.lineTo(42, -90); p.bezierCurveTo(54, -40, 50, 24, 4, 26); p.bezierCurveTo(-46, 26, -54, -40, -42, -90); }), down(c, -90, 26, '#d8604a', '#7e2f30'), '#ffd2c0', { wide: 6 }); c.strokeStyle = 'rgba(70,20,24,0.45)'; c.lineWidth = 2.5; for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(-40, -50 + k * 24); c.lineTo(40, -40 + k * 24); c.moveTo(40, -58 + k * 24); c.lineTo(-40, -32 + k * 24); c.stroke(); } c.restore();
  }
  function cup(c, x, y, tilt, lift, lit) {
    c.save(); c.translate(x + 52, y); c.rotate(tilt); c.translate(-52, -lift); c.strokeStyle = '#7fa9bd'; c.lineWidth = 9; c.beginPath(); c.arc(-56, -46, 17, 1.2, 5.1); c.stroke(); solid(c, P((p) => { p.moveTo(-56, 0); p.bezierCurveTo(-54, -58, -40, -86, -26, -90); p.lineTo(26, -90); p.bezierCurveTo(40, -86, 54, -58, 56, 0); p.quadraticCurveTo(0, 12, -56, 0); }), across(c, -56, 56, '#8fb7c9', '#dceef5', '#7ea6ba', '#44687d'), '#fff', { wide: 5 }); c.fillStyle = 'rgba(40,90,140,0.55)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(-40 + k * 16, -20 + Math.abs(k - 2.5) * 1.2, 4.6, 0, 7); c.fill(); } c.fillRect(-29, -88, 58, 4); if (lit) { c.strokeStyle = C.yellow; c.lineWidth = 3; c.globalAlpha = lit; c.beginPath(); c.moveTo(-56, 0); c.bezierCurveTo(-54, -58, -40, -86, -26, -90); c.lineTo(26, -90); c.bezierCurveTo(40, -86, 54, -58, 56, 0); c.stroke(); } c.restore();
  }
  function trap(c, x, y, snap) { c.save(); c.translate(x, y); solid(c, P((p) => p.roundRect(-52, -12, 104, 13, 3)), '#a87443', '#ffe2b3', { lift: 1.5, wide: 3 }); wedge(c, 14, -15, 0.7); c.strokeStyle = '#dfe9f2'; c.lineWidth = 4; c.lineCap = 'round'; const a = Math.PI + ease(snap) * Math.PI * 0.98; c.beginPath(); c.moveTo(-6, -13); c.lineTo(-6 + Math.cos(a) * 42, -13 - Math.abs(Math.sin(a)) * 42 - 2); c.stroke(); c.fillStyle = '#8b98a5'; c.beginPath(); c.arc(-6, -14, 6, 0, 7); c.fill(); c.restore(); }
  function wedge(c, x, y, s, on = 1) { c.save(); c.translate(x, y); c.scale(s, s); c.globalAlpha *= on ? 1 : 0.28; c.fillStyle = on ? '#ffd257' : '#9fb0bd'; c.beginPath(); c.moveTo(-18, 8); c.lineTo(18, 8); c.lineTo(18, -6); c.lineTo(-18, 2); c.fill(); c.fillStyle = on ? '#ffe798' : '#b9c7d2'; c.beginPath(); c.moveTo(-18, 2); c.lineTo(6, -16); c.lineTo(18, -6); c.fill(); c.fillStyle = on ? '#d79a2a' : '#7d8d99'; for (const [hx, hy, r] of [[2, 4, 2.6], [11, 2, 2], [8, -8, 2.2]]) { c.beginPath(); c.arc(hx, hy, r, 0, 7); c.fill(); } c.restore(); }
  function dome(c, x, y, drop) { const top = lerp(-360, 0, drop); c.save(); c.translate(x, y + top); const p = P((q) => { q.moveTo(-62, 0); q.lineTo(-62, -70); q.bezierCurveTo(-62, -132, 62, -132, 62, -70); q.lineTo(62, 0); q.closePath(); }); c.fillStyle = 'rgba(170,215,240,0.20)'; c.fill(p); c.strokeStyle = 'rgba(225,243,255,0.85)'; c.lineWidth = 4; c.stroke(p); c.fillStyle = 'rgba(240,250,255,0.5)'; c.beginPath(); c.roundRect(-48, -84, 7, 60, 4); c.fill(); c.fillStyle = '#dfeefa'; c.beginPath(); c.arc(0, -122, 10, 0, 7); c.fill(); c.restore(); }

  // ---------------------------------------------------------------- the picture
  function scene(c, S) {
    const cam = S.cam, t = S.t, light = ease(S.light), seg = Math.round(cam / SEG);
    // wall
    const far = -cam * 0.35, wall = sprite('wall', 900, 330, paintWall); for (let k = Math.floor(-far / 900); k * 900 + far < W; k++) c.drawImage(wall, k * 900 + far, 0, 900, 330);
    c.fillStyle = '#163b50'; c.fillRect(0, 328, W, 20);
    // moonbeams and dust
    c.save(); c.globalCompositeOperation = 'lighter'; for (let k = Math.floor(-far / 900) - 1; k * 900 + far < W + 400; k++) { const x = k * 900 + far + 320; for (const s of [0, 1]) { const g = c.createLinearGradient(x + s * 145, 60, x + s * 145 - 130, FLOOR); g.addColorStop(0, 'rgba(150,205,250,0.26)'); g.addColorStop(1, 'rgba(150,205,250,0.02)'); c.fillStyle = g; c.beginPath(); c.moveTo(x + s * 145, 32); c.lineTo(x + s * 145 + 118, 32); c.lineTo(x + s * 145 - 10, FLOOR + 30); c.lineTo(x + s * 145 - 190, FLOOR + 30); c.fill(); } } c.restore();
    if (light > 0.01) { const x = S.beat.lightSide === 'left' ? 120 : 520, g = c.createRadialGradient(x, 230, 30, x, 230, 700); g.addColorStop(0, `rgba(255,255,250,${light})`); g.addColorStop(0.55, `rgba(255,250,232,${0.97 * light})`); g.addColorStop(1, `rgba(240,240,225,${0.85 * light})`); c.fillStyle = g; c.fillRect(0, 0, W, PICTURE); }
    // counter
    const top = sprite('counter', SEG, 190, paintCounter); for (let k = Math.floor(cam / SEG) - 1; k * SEG - cam < W; k++) c.drawImage(top, k * SEG - cam, FLOOR - 40, SEG, 190);
    if (light > 0.01) { c.fillStyle = `rgba(255,252,240,${0.93 * light})`; c.fillRect(0, FLOOR - 40, W, PICTURE - FLOOR + 40); }
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(160,210,250,0.13)'; const pool = S.mx - cam + W / 2; c.beginPath(); c.ellipse(W / 2 - ((cam * 0.4) % 200), FLOOR + 2, 230, 26, 0, 0, 7); c.fill(); void pool; c.restore();
    // things on the counter, the same ones whenever you come back
    for (let k = seg - 1; k <= seg + 1; k++) {
      const random = U.rng(k * 53 + 11), bag = [...SHELF]; for (const spot of [-262, -170, 178, 268]) {
        const name = bag.splice(Math.floor(random() * bag.length), 1)[0], [w, h, paint] = PROPS[name], x = k * SEG - cam + W / 2 + spot + (random() - 0.5) * 20; if (x < -120 || x > W + 120) continue;
        const near = Math.abs(spot) > 200, base = FLOOR - (near ? 14 : 24); shade(c, x, base, w * 0.46, light); c.save(); if (light > 0.02) c.filter = 'none'; c.drawImage(sprite(name, w, h, paint), x - w / 2, base - h + 5, w, h); c.restore();
        if (name === 'candle') { const f = 1 + Math.sin(t * 9 + k) * 0.05 + Math.sin(t * 23) * 0.03, fy = base - h + 40, g = c.createRadialGradient(x, fy, 3, x, fy, 150 * f); g.addColorStop(0, 'rgba(255,190,90,0.60)'); g.addColorStop(0.25, 'rgba(255,150,60,0.20)'); g.addColorStop(1, 'rgba(255,130,50,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - 160, fy - 160, 320, 320); c.restore(); c.fillStyle = '#fff1c0'; c.beginPath(); c.moveTo(x + 1, fy - 30 * f); c.quadraticCurveTo(x + 11, fy - 8, x + 1, fy + 5); c.quadraticCurveTo(x - 9, fy - 8, x + 1, fy - 30 * f); c.fill(); }
      }
    }
    if (light < 0.9) { c.fillStyle = `rgba(205,232,255,${0.5 * (1 - light)})`; for (let k = 0; k < 26; k++) { const x = ((U.hash(k, 30) * 760 + t * (4 + k % 5) - cam * 0.6) % 760 + 760) % 760 - 60, y = 60 + U.hash(k, 31) * 290 + Math.sin(t * 0.6 + k) * 10; c.globalAlpha = 0.25 + 0.5 * U.hash(k, 32); c.beginPath(); c.arc(x, y, 0.8 + U.hash(k, 33) * 1.3, 0, 7); c.fill(); } c.globalAlpha = 1; }
  }
  function shade(c, x, y, w, light = 0) { const g = c.createRadialGradient(x, y, 2, x, y, w * 1.25); g.addColorStop(0, `rgba(4,12,22,${0.62 - 0.2 * light})`); g.addColorStop(1, 'rgba(4,12,22,0)'); c.save(); c.translate(0, y); c.scale(1, 0.2); c.translate(0, -y); c.fillStyle = g; c.fillRect(x - w * 1.3, y - w * 1.3, w * 2.6, w * 2.6); c.restore(); }

  function cast(c, S) {
    const x = S.mx - S.cam + W / 2, y = FLOOR + 14, home = Math.round(S.home / SEG) * SEG - S.cam + W / 2, a = S.phase === 'act' ? S.clock : -1, b = S.beat, wrong = a >= 0 && !S.right, cx = home + CUP, t = S.t;
    const foe = wrong ? S.foe : '', from = S.foeSide === 'left' ? 1 : -1;
    // Pip waits where Pip said
    if (b.kind === 'talk' || b.kind === 'speech') {
      const good = b.safe, px = home + (good === 'left' ? -1 : 1) * 430; mouse(c, px, y - 8, 0.98, { dir: good === 'left' ? 1 : -1, coat: 'pip', scarf: true, t }); if (b.kind === 'talk') { const rx = home + (good === 'left' ? 1 : -1) * lerp(430, 292, foe === 'rook' ? ease(a * 3) : 0); mouse(c, rx, y - 8, 1.22, { dir: good === 'left' ? -1 : 1, coat: 'rook', hat: true, t }); }
    }
    if (b.kind === 'speech') trap(c, home + (b.trap === 'left' ? -205 : 205), y + 2, foe === 'trap' ? (a - 0.36) * 12 : 0);
    if (foe === 'cat') { const u = Math.min(a * 3.2, (S.actLong - a) * 2.6); c.save(); if (from < 0) { c.translate(W, 0); c.scale(-1, 1); } cat(c, clamp(u, 0, 1), clamp((a - 0.42) * 6, 0, 1) * clamp((1.05 - a) * 5, 0, 1), t); c.restore(); }
    const tucked = S.hidden; shade(c, cx, y + 2, 62, S.light); if (tucked > 0.55) { mouseNow(c, S, x, y); cup(c, cx, y + 6, S.tilt, 0, S.mine && S.phase === 'listen' ? 0.5 + 0.3 * Math.sin(t * 4) : 0); } else { cup(c, cx, y + 6, S.tilt, 0, 0); mouseNow(c, S, x, y); }
    if (foe === 'rook' && a > 0.3) dome(c, x, y + 6, back((a - 0.34) * 4) * clamp((S.actLong - a) * 4, 0, 1));
    if (b.kind === 'steps' && a >= 0) { const drop = ease(a * 2.6) * ease((S.actLong - a - 0.1) * 2.4); mitt(c, wrong ? x : cx - 120 + a * 70, lerp(-40, wrong ? y - 34 : y - 60, drop), wrong ? 1 : 0); }
    if (S.stars > 0) for (let k = 0; k < 6; k++) { const q = k / 6 * 6.28 + t * 5, r = 46; c.fillStyle = C.yellow; c.globalAlpha = clamp(S.stars * 2, 0, 1); c.save(); c.translate(x + Math.cos(q) * r, y - 84 * 0.92 + Math.sin(q) * 13); c.beginPath(); for (let j = 0; j < 10; j++) { const w = j * Math.PI / 5 - 1.57, m = j % 2 ? 3.4 : 8; c.lineTo(Math.cos(w) * m, Math.sin(w) * m); } c.fill(); c.restore(); c.globalAlpha = 1; }
  }
  function mouseNow(c, S, x, y) {
    if (S.lift > 2) shade(c, x, y, 40 * clamp(1 - S.lift / 200, 0.2, 1), S.light); else shade(c, x, y, 46, S.light);
    mouse(c, x, y - S.lift, 0.92, { dir: S.dir, run: S.run, moving: S.moving, scare: S.scare, t: S.t, spin: S.spin, squash: S.squash, look: S.phase === 'listen' ? Math.sin(S.t * 1.7) : 0 });
    if (S.phase === 'listen' && !S.intro) { const u = clamp(S.clock / S.beat.long, 0, 1), bx = x - 34, by = y - 112; U.circle(c, bx, by, 19, C.bg + 'd8'); c.strokeStyle = u > 0.7 ? C.bad : C.ink; c.lineWidth = 4; c.beginPath(); c.arc(bx, by, 15, -Math.PI / 2, -Math.PI / 2 + (1 - u) * Math.PI * 2); c.stroke(); c.fillStyle = C.ink; c.font = U.font(19, 750); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('?', bx, by + 7); }
  }
  function front(c, S) {
    // out of focus, close to the eye
    const x = 680 - (((S.cam * 1.5) % 900) + 900) % 900; for (const k of [0, 1]) { const at = x + k * 900; const glass = sprite('near', 190, 330, (q) => { q.filter = 'blur(5px)'; q.fillStyle = 'rgba(6,14,24,0.94)'; q.beginPath(); q.moveTo(26, 330); q.lineTo(16, 120); q.quadraticCurveTo(90, 98, 164, 120); q.lineTo(154, 330); q.fill(); q.strokeStyle = 'rgba(150,200,240,0.5)'; q.lineWidth = 4; q.beginPath(); q.moveTo(18, 122); q.quadraticCurveTo(90, 100, 162, 122); q.stroke(); q.save(); q.translate(110, 130); q.rotate(0.22); q.fillStyle = 'rgba(6,14,24,0.94)'; q.fillRect(-5, -120, 10, 130); q.restore(); }); c.drawImage(glass, at, PICTURE - 250, 190, 330); }
    const g = c.createRadialGradient(W / 2, 240, 200, W / 2, 240, 470); g.addColorStop(0, 'rgba(4,8,16,0)'); g.addColorStop(1, `rgba(4,8,16,${0.62 * (1 - S.light * 0.8)})`); c.fillStyle = g; c.fillRect(0, 0, W, PICTURE);
  }

  // ---------------------------------------------------------------- the captions themselves
  const SIZE = 24, WALL = 15, TIMER = 3; // the wall gets a fixed time, whatever its length
  // What the current switches let through, as rows of text. This is all the visitor gets.
  function captions(S) {
    const rows = [], { on, beat, clock } = S; if (S.phase !== 'listen' || S.intro) return rows;
    for (const line of beat.lines) {
      const age = clock - line.at; if (age < 0) continue; if (line.sound && !on.sounds) continue;
      const name = line.who && on.names ? line.who : '', side = on.arrows ? line.side : '';
      if (line.sound) rows.push({ text: `[${line.text}]`, side, size: SIZE, sound: true });
      else if (!line.speech) rows.push({ name, text: line.text, side, size: SIZE });
      else if (on.short) { const k = Math.min(line.speech.length - 1, Math.floor(age / line.each)); line.speech[k].forEach((text, i) => rows.push({ name: i || k ? '' : name, text, side: i ? '' : side, size: SIZE, group: 1 })); }
      else { const words = line.text.split(' '), out = ['']; for (const w of words) { if ((out[out.length - 1] + ' ' + w).length > 27) out.push(w); else out[out.length - 1] = (out[out.length - 1] + ' ' + w).trim(); } if (age < TIMER) out.forEach((text, i) => rows.push({ name: i ? '' : name, text, side: i ? '' : side, size: WALL, group: 1 })); }
    }
    return rows;
  }
  const DYE = { [PIP]: C.yellow, [ROOK]: C.pink };
  function drawCaptions(c, S) {
    const rows = S.rows, gap = (r) => Math.round(r.size * 1.36), tall = rows.reduce((n, r) => n + gap(r), 0); let y = PICTURE - 11 - tall; if (!rows.length) return;
    const width = (r) => { c.font = U.font(r.size, 650); return c.measureText((r.name ? r.name + ': ' : '') + r.text).width; }, widest = Math.max(...rows.map(width));
    if (S.on.box) { c.fillStyle = 'rgba(12,14,18,0.86)'; const room = rows.some((r) => r.side === 'left' || r.side === 'right') ? 40 : 14; c.beginPath(); c.roundRect(W / 2 - widest / 2 - room, y - 5, widest + room * 2, tall + 10, 8); c.fill(); }
    for (const r of rows) {
      const w = width(r), base = y + gap(r) * 0.76; let x = W / 2 - w / 2; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.save(); if (!S.on.box) { c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 2; c.shadowOffsetY = 1; }
      if (r.name) { c.fillStyle = DYE[r.name]; c.fillText(r.name + ':', x, base); x += c.measureText(r.name + ': ').width; } c.fillStyle = '#fff'; c.fillText(r.text, x, base);
      if (r.side) { const bump = Math.sin(S.t * 6) * 2.5, cy = y + gap(r) / 2, h = r.size * 0.42; c.fillStyle = C.yellow; c.beginPath(); if (r.side === 'left') { const ax = W / 2 - widest / 2 - 14 - bump; c.moveTo(ax, cy - h); c.lineTo(ax - h * 1.5, cy); c.lineTo(ax, cy + h); } else if (r.side === 'right') { const ax = W / 2 + widest / 2 + 14 + bump; c.moveTo(ax, cy - h); c.lineTo(ax + h * 1.5, cy); c.lineTo(ax, cy + h); } else { const ax = W / 2, ay = y - 12 - bump; c.moveTo(ax - h, ay); c.lineTo(ax, ay - h * 1.5); c.lineTo(ax + h, ay); } c.fill(); }
      c.restore(); y += gap(r);
    }
  }
  function chips(c, S) {
    c.fillStyle = C.bg; c.fillRect(0, PICTURE, W, H - PICTURE); c.fillStyle = C.rule; c.fillRect(0, PICTURE, W, 1);
    SWITCHES.forEach(([key, name], k) => {
      const { x, y, w, h } = chipBox(k), on = S.on[key], pop = S.pop[k]; c.save(); c.translate(x + w / 2, y + h / 2); c.scale(1 + pop * 0.07, 1 + pop * 0.07); c.translate(-w / 2, -h / 2); c.fillStyle = on ? C.good : C.bg2; c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); if (!on) { c.strokeStyle = S.want === key ? C.yellow : C.line; c.lineWidth = S.want === key ? 3 : 2; c.beginPath(); c.roundRect(1.5, 1.5, w - 3, h - 3, 13); c.stroke(); }
      const ink = on ? C.bg : C.ink; c.fillStyle = c.strokeStyle = ink; c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.save(); c.translate(w / 2, 24); ICON[key](c, ink, on); c.restore(); c.font = U.font(20, 650); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = ink; c.fillText(name, w / 2, h - 12); c.restore();
    });
  }
  const chipBox = (k) => ({ x: 8 + k * 125.5, y: PICTURE + 8, w: 121, h: 72 });
  const ICON = {
    sounds: (c) => { c.beginPath(); c.arc(0, 0, 9, Math.PI, 0); c.lineTo(12, 8); c.lineTo(-12, 8); c.closePath(); c.fill(); c.beginPath(); c.arc(0, 11, 3, 0, Math.PI); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.arc(0, -1, 18, s > 0 ? -0.7 : Math.PI - 0.7, s > 0 ? 0.5 : Math.PI + 0.7); c.stroke(); } },
    arrows: (c) => { for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 7, -10); c.lineTo(s * 21, 0); c.lineTo(s * 7, 10); c.fill(); } },
    names: (c, ink) => { c.beginPath(); c.arc(-14, -5, 6, 0, 7); c.fill(); c.beginPath(); c.arc(-14, 12, 10.5, Math.PI, 0); c.fill(); c.fillStyle = ink; c.fillRect(2, -7, 20, 4); c.fillRect(2, 1, 14, 4); },
    box: (c, ink, on) => { c.beginPath(); c.roundRect(-24, -12, 48, 24, 5); if (on) { c.fill(); c.fillStyle = C.good; } else { c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]); } c.fillRect(-15, -2, 30, 4); },
    short: (c) => { c.fillRect(-18, -7, 36, 4.5); c.fillRect(-12, 2, 24, 4.5); },
  };

  function overlay(c, S) {
    const x0 = W - 178; c.fillStyle = C.bg + 'b8'; c.beginPath(); c.roundRect(x0 - 10, 10, 178, 38, 19); c.fill(); for (let k = 0; k < GOAL; k++) wedge(c, x0 + 16 + k * 32, 30, 0.68 * (1 + (k === S.crumbs - 1 ? S.yum * 0.5 : 0)), k < S.crumbs);
    if (S.mine && S.phase === 'listen' && !S.intro) for (const s of [-1, 1]) { const x = W / 2 + s * 288 + s * Math.sin(S.t * 4) * 4, hot = S.hover === (s < 0 ? 'left' : 'right'); U.circle(c, x, 262, 27, hot ? C.yellow : C.bg + 'c8'); c.strokeStyle = hot ? C.bg : C.ink; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * 6, 249); c.lineTo(x + s * 8, 262); c.lineTo(x - s * 6, 275); c.stroke(); c.lineCap = 'butt'; }
    if (S.phase === 'act' && !S.right && S.clock > 0.75) { const text = 'Missed: ' + S.beat.missed; c.font = U.font(22, 650); const w = c.measureText(text).width + 36, y = PICTURE - 56; c.fillStyle = C.bg + 'f0'; c.beginPath(); c.roundRect(W / 2 - w / 2, y, w, 42, 10); c.fill(); c.strokeStyle = C.bad; c.lineWidth = 2.5; c.stroke(); c.fillStyle = C.bad; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(text, W / 2, y + 28.5); }
    if (S.won > 0) { c.font = U.font(34, 750); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const text = 'Enough cheese for tonight', w = c.measureText(text).width + 48; c.globalAlpha = clamp(S.won * 2, 0, 1); c.fillStyle = C.bg + 'e6'; c.beginPath(); c.roundRect(W / 2 - w / 2, 150, w, 60, 14); c.fill(); c.fillStyle = C.yellow; c.fillText(text, W / 2, 191); c.globalAlpha = 1; }
    if (S.hand) U.pointer(c, S.hand.x, S.hand.y);
  }

  // ---------------------------------------------------------------- sound, only when somebody asks for it
  const Ear = (() => {
    let audio = null; const wake = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; } return audio; };
    const note = (at, freq, long, loud, pan, type = 'sine', slide = 1) => { const o = audio.createOscillator(), g = audio.createGain(), p = audio.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(freq * slide, at + long); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + long); p.pan.value = pan; o.connect(g).connect(p).connect(audio.destination); o.start(at); o.stop(at + long + 0.02); };
    return { play(line) { if (!wake()) return; const now = audio.currentTime + 0.02, pan = line.side === 'left' ? -0.9 : line.side === 'right' ? 0.9 : 0; if (line.sound && line.side !== 'up') for (let k = 0; k < 9; k++) for (const f of [2350, 3140, 4720]) note(now + k * 0.17 + (k % 2) * 0.03, f * (1 + (k % 3) * 0.02), 0.22, 0.05, pan); else if (line.sound) for (let k = 0; k < 5; k++) note(now + k * 0.5, 95, 0.2, 0.12 + k * 0.07, 0, 'sine', 0.5); else { const deep = line.who === ROOK ? 210 : 620, n = line.text.split(' ').length * 2; for (let k = 0; k < n; k++) note(now + k * 0.145, deep * (1 + 0.35 * U.hash(k, n)), 0.11, 0.05, pan, 'triangle', 0.8 + 0.5 * U.hash(k, 3)); } } };
  })();

  // ---------------------------------------------------------------- the rules
  const GOAL = 5, KINDS = ['bell', 'talk', 'steps', 'bell', 'speech', 'talk'];
  // What plays when nobody does: a thing gets missed, its switch goes on, the same thing gets heard.
  const PLOT = [['bell', 0, 'sounds'], ['bell', 0, 'arrows'], ['bell', 0], ['talk', 0, 'names'], ['talk', 0], ['bell', 1, 'box'], ['bell', 1], ['speech', 0, 'short'], ['speech', 0], ['steps', 1]];
  function next(S) {
    S.n++; const random = U.rng(S.n * 71 + (S.mine ? 9 : 0)); let kind, light; if (S.again) { kind = S.beat.kind; light = S.beat.light; } else if (S.mine) { kind = KINDS[S.step % KINDS.length]; light = S.step > 1 && S.step % 3 === 2 ? 1 : 0; S.step++; } if (!S.mine) { [kind, light] = PLOT[S.step % PLOT.length]; if (S.step % PLOT.length === 0) S.on = blank(); S.step++; }
    S.beat = makeBeat(kind, random() < 0.5 ? 'left' : 'right', light, S.n); S.beat.lightSide = random() < 0.5 ? 'left' : 'right'; S.phase = 'listen'; S.clock = 0; S.choice = ''; S.again = false; S.want = ''; S.heard = 0;
  }
  const blank = () => ({ sounds: false, arrows: false, names: false, box: false, short: false });
  function flip(S, k) { const key = SWITCHES[k][0]; S.on[key] = !S.on[key]; S.pop[k] = 1; if (S.want === key) S.want = ''; }
  function choose(S, choice) {
    if (S.phase !== 'listen' || S.intro) return; const b = S.beat; S.choice = choice; S.right = choice === b.safe; S.phase = 'act'; S.clock = 0; S.yes = false;
    if (S.right) { S.actLong = choice === 'hide' ? 2.3 : 1.35; return; }
    S.foe = b.kind === 'steps' ? 'mitt' : b.kind === 'talk' && (choice === 'left' || choice === 'right') ? 'rook' : b.kind === 'speech' && choice === b.trap ? 'trap' : 'cat';
    S.foeSide = b.kind === 'bell' ? b.lines[0].side : choice === 'left' || choice === 'right' ? choice : 'left'; S.actLong = 2.9;
  }
  function act(S, dt) {
    const a = S.clock, far = S.choice === 'left' ? -1 : S.choice === 'right' ? 1 : 0, home = S.home; S.moving = 0; S.lift = 0; S.spin = 0;
    if (S.right && far) { S.dir = far; S.moving = 1; const u = ease(a / S.actLong); S.mx = home + far * SEG * u; S.cam = home + far * SEG * ease((a - 0.12) / (S.actLong - 0.12)); if (!S.yes && u > 0.45) { S.yes = true; S.crumbs++; S.yum = 1; } if (a >= S.actLong) { S.home = S.mx = S.cam = home + far * SEG; done(S); } return; }
    if (S.choice === 'hide') { const inside = ease(a * 3), out = ease((a - (S.right ? 1.95 : 0.62)) * 4); S.dir = 1; S.moving = inside < 1 || (out > 0 && out < 1) ? 1 : 0; S.hidden = inside > 0.4 && out < 0.5 ? 1 : 0; S.mx = home + CUP * inside * (1 - out); S.tilt = S.right ? 0.5 * Math.sin(clamp(a * 3, 0, 1) * Math.PI) : 0.5 * Math.sin(clamp(a * 3, 0, 1) * Math.PI) + (S.foe === 'cat' ? 0.75 : 0.5) * ease((a - 0.5) * 6) * (1 - ease((a - 1.9) * 2)); if (S.right) { if (!S.yes && a > 1.9) { S.yes = true; S.crumbs++; S.yum = 1; } if (a >= S.actLong) { S.mx = home; S.tilt = 0; S.hidden = 0; done(S); } return; } }
    else if (far) { const go = ease(a / 0.36), backHome = ease((a - (S.foe === 'rook' ? 2.25 : 1.5)) * 2.2); S.dir = backHome > 0.02 ? -far : far; S.moving = go < 1 || (backHome > 0.02 && backHome < 1) ? 1 : 0; S.mx = home + far * 190 * go * (1 - backHome); }
    // caught
    const hit = 0.5; if (a > hit) {
      S.scare = 1; if (!S.yes) { S.yes = true; S.stars = 1.5; S.shake = S.foe === 'mitt' ? 0.4 : 1; }
      if (S.foe === 'cat' && a < 1.3) { const u = (a - hit) / 0.8, away = S.foeSide === 'left' ? 1 : -1; S.lift = Math.sin(u * Math.PI) * 120; S.spin = u * 6.28 * away * 2; if (!far) S.mx = home + away * 60 * Math.sin(u * Math.PI); }
      if (S.foe === 'trap' && a < 1.15) S.lift = Math.sin((a - hit) / 0.65 * Math.PI) * 130; if (S.foe === 'rook' && a < 2.2) S.lift = Math.abs(Math.sin(a * 13)) * 14; if (S.foe === 'mitt') { const u = clamp((a - hit) / 1.5, 0, 1); S.lift = Math.sin(u * Math.PI) ** 0.7 * 210; }
    }
    if (a >= S.actLong) { S.mx = home; S.tilt = 0; S.hidden = 0; S.again = S.mine; S.crumbs = Math.max(0, S.crumbs - 1); done(S); }
  }
  function done(S) { if (S.crumbs >= GOAL) { S.won = 2.6; S.crumbs = GOAL; S.phase = 'won'; S.clock = 0; } else next(S); }

  function selfPlay(S, dt) {
    const step = PLOT[(S.step - 1) % PLOT.length], bot = (S.bot ||= { x: W * 0.62, y: H + 20 }); S.hand = null;
    if (S.phase === 'listen') { const gone = lacking(S), last = S.beat.lines[S.beat.lines.length - 1], ready = S.beat.kind === 'speech' ? 7.6 : last.at + 1.7; if (S.clock > (gone.length ? ready + 0.3 : ready)) choose(S, gone.length ? (S.beat.kind === 'steps' ? 'left' : other(S.beat.safe)) : S.beat.safe); }
    if (S.phase === 'act' && !S.right && step[2]) { const k = SWITCHES.findIndex(([key]) => key === step[2]), b = chipBox(k); S.hand = bot; if (S.clock > 1.2) { S.want = S.on[step[2]] ? '' : step[2]; bot.x = toward(bot.x, b.x + b.w / 2 + 6, 8, dt); bot.y = toward(bot.y, b.y + b.h / 2 + 4, 8, dt); } if (S.clock > 2.2 && !S.on[step[2]]) flip(S, k); }
  }
  function yourTurn(S, I) {
    const m = I.mouse, spot = m.y > PICTURE ? '' : m.x < W * 0.34 ? 'left' : m.x > W * 0.8 ? 'right' : m.x > W * 0.5 && m.y > 200 ? 'hide' : ''; S.hover = m.inside ? spot : '';
    if (m.clicked) { if (m.y > PICTURE) { const k = SWITCHES.findIndex((_, j) => { const b = chipBox(j); return m.x >= b.x - 3 && m.x <= b.x + b.w + 3; }); if (k >= 0) flip(S, k); } else if (spot) choose(S, spot); }
    if (I.pressed.has('ArrowLeft')) choose(S, 'left'); if (I.pressed.has('ArrowRight')) choose(S, 'right'); if (I.pressed.has('ArrowDown') || I.pressed.has('Space')) choose(S, 'hide'); SWITCHES.forEach((_, k) => { if (I.pressed.has('Digit' + (k + 1))) flip(S, k); });
  }

  define('subtitles-and-captions', {
    h: H, fidelity: 'playable',
    modelNote: 'The kitchen is a small game made for this lesson. The two-line limit and the pace of the speech follow the Xbox and BBC guidance named in the sources: no row here is longer than 40 characters and the split speech runs at 160 to 180 words a minute, except its last, shorter part. The wall of text stays for a fixed three seconds, as it would on a timer that ignores the voice.',
    play: { controls: 'run, or hide in the cup', tap: 'Tap' },
    hint: 'The mouse hears things you cannot. A cat bell means run the other way. Pip tells the truth, and Rook says the same words and lies. Footsteps are a person: hide under the cup, which does not fool the cat. Switch on what the captions are missing: sounds, arrows, speaker names, a box behind the text, short parts in place of one wall of text. Five pieces of cheese and you are done. Keys: arrows run, down hides, 1 to 5 flip the switches.',
    params: [
      { k: 'sound', label: 'Play the sound too', type: 'bool', v: false },
      { k: 'pace', label: 'Time to decide', min: 1, max: 2.5, step: 0.25, v: 1, unit: '×' },
    ],
    init() {
      const S = { t: 0, clock: 0, n: 0, step: 0, crumbs: 0, home: 0, mx: 0, cam: 0, dir: 1, run: 0, moving: 0, lift: 0, spin: 0, scare: 0, squash: 0, stars: 0, shake: 0, hidden: 0, tilt: 0, light: 0, yum: 0, won: 0, pop: [0, 0, 0, 0, 0], on: blank(), rows: [], hover: '', mine: false, phase: 'listen', beat: null };
      next(S); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.on = blank(); S.crumbs = 0; S.step = 0; S.bot = S.hand = null; S.again = false; S.mx = S.cam = S.home; S.lift = S.spin = S.tilt = S.hidden = S.won = 0; next(S); }
      S.clock += dt * (S.phase === 'listen' && S.mine ? (S.clock > S.beat.lines[S.beat.lines.length - 1].at + 0.5 && S.beat.kind !== 'speech' ? 1 / P.pace : 1) : 1);
      if (S.mine) { if (I.pressed.size || I.mouse.clicked) I.pinned = true; yourTurn(S, I); } else selfPlay(S, dt);
      S.scare = toward(S.scare, 0, 4, dt); S.stars = Math.max(0, S.stars - dt); S.shake *= Math.exp(-7 * dt); S.yum *= Math.exp(-5 * dt); S.pop = S.pop.map((v) => v * Math.exp(-9 * dt)); if (S.moving) S.run += dt * 24;
      if (S.phase === 'listen') { S.moving = 0; S.lift = 0; S.spin = 0; S.beat.lines.forEach((line, k) => { if (S.clock > line.at && !(S.heard & (1 << k))) { S.heard |= 1 << k; if (P.sound) Ear.play(line); } }); if (S.clock > S.beat.long) choose(S, 'wait'); }
      else if (S.phase === 'act') act(S, dt); else if (S.phase === 'won') { S.moving = 0; S.won -= dt; S.lift = Math.abs(Math.sin(S.t * 7)) * 24; if (S.won <= 0) { S.crumbs = 0; S.lift = 0; if (!S.mine) S.step = 0; next(S); } }
      S.light = toward(S.light, S.beat.light && S.phase === 'listen' && S.clock > 0.15 ? 1 : 0, 5, dt); S.rows = captions(S);
    },
    draw(ctx, S) {
      const scale = Math.min(2.5, Math.max(1, Math.ceil((ctx.getTransform().a || 1) * 4) / 4)); if (scale !== sharp) { sharp = scale; store.clear(); }
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, PICTURE); ctx.clip(); if (S.shake > 0.02) ctx.translate(Math.sin(S.t * 70) * 6 * S.shake, Math.sin(S.t * 91) * 4 * S.shake);
      scene(ctx, S); cast(ctx, S); front(ctx, S); drawCaptions(ctx, S); ctx.restore(); chips(ctx, S); overlay(ctx, S);
      const rows = S.rows, gone = lacking(S), names = { sounds: 'a caption for the sound', arrows: 'an arrow toward it', names: 'the name of who speaks', box: 'a box behind the text', short: 'short parts that follow the voice' }, longest = Math.max(0, ...rows.map((r) => (r.name ? r.name + ': ' : '').length + r.text.length));
      const now = rows.length ? `On screen: ${rows.length} ${rows.length > 1 ? 'lines' : 'line'}, up to ${longest} characters.` : S.phase === 'listen' && S.clock > 0.6 ? 'Something can be heard right now. Nothing on screen says so.' : 'Listen with your eyes.';
      U.captions = [{ color: gone.length ? C.bad : C.good, caption: S.phase === 'act' && !S.right ? `This moment needed ${gone.length ? gone.map((k) => names[k]).join(' and ') : 'a closer look: it was all on screen'}.` : now }];
    },
  });
})();
