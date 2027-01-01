// One painting pulled apart into the stages it was made in, and five visitors who each ask to see something else.
// Every kept part of the pile answers one of them. The last one asks for proof that something never happened.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 420, TAU = Math.PI * 2;
  const INK = '#33261f', GOOD = '#2c8a57', BAD = '#c8404a';
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const PW = 200, PH = 150, STAGES = 5;
  const PARTS = [{ k: 'sketch', ask: 'Sketch?' }, { k: 'layers', ask: 'Layers?' }, { k: 'dates', ask: 'Dates?' }, { k: 'names', ask: 'Who?' }];
  const NEED = [0, 1, 1, 1, -1]; // which part each sheet belongs to. The finished picture is always there
  const SKIN = ['#e88f6a', '#6aa9c9', '#e0b04c', '#9c83c9', '#7fae6b'];

  // The stages of one picture, each painted from the same shapes: a lighthouse on a rock.
  const SHAPES = {
    hill: (c) => { c.moveTo(0, 112); c.quadraticCurveTo(38, 84, 78, 104); c.quadraticCurveTo(120, 86, 150, 108); c.quadraticCurveTo(178, 98, 200, 110); c.lineTo(200, 150); c.lineTo(0, 150); c.closePath(); },
    rock: (c) => { c.moveTo(84, 150); c.quadraticCurveTo(92, 112, 120, 106); c.lineTo(160, 104); c.quadraticCurveTo(186, 116, 194, 150); c.closePath(); },
    tower: (c) => { c.moveTo(126, 108); c.lineTo(131, 48); c.lineTo(149, 48); c.lineTo(154, 108); c.closePath(); },
    top: (c) => { c.moveTo(127, 48); c.lineTo(153, 48); c.lineTo(153, 44); c.lineTo(149, 44); c.lineTo(149, 32); c.lineTo(140, 21); c.lineTo(131, 32); c.lineTo(131, 44); c.lineTo(127, 44); c.closePath(); },
    boat: (c) => { c.moveTo(30, 122); c.lineTo(66, 122); c.quadraticCurveTo(60, 134, 48, 134); c.quadraticCurveTo(36, 134, 30, 122); c.moveTo(48, 118); c.lineTo(48, 90); c.lineTo(66, 116); c.closePath(); },
  };
  const fill = (c, name, color) => { c.beginPath(); SHAPES[name](c); c.fillStyle = color; c.fill(); };
  const line = (c, name, dx = 0, dy = 0) => { c.save(); c.translate(dx, dy); c.beginPath(); SHAPES[name](c); c.stroke(); c.restore(); };
  const clipTo = (c, name, paint) => { c.save(); c.beginPath(); SHAPES[name](c); c.clip(); paint(); c.restore(); };
  function stage(n) {
    const art = document.createElement('canvas'); art.width = PW * 2; art.height = PH * 2;
    const c = art.getContext('2d'); c.scale(2, 2); c.lineJoin = c.lineCap = 'round';
    c.fillStyle = n === 0 ? '#f0e2c4' : '#fffaf0'; c.fillRect(0, 0, PW, PH);
    if (n === 0) { // loose pencil with its construction lines
      c.strokeStyle = '#6a5a5055'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 50); c.lineTo(200, 50); c.moveTo(0, 100); c.lineTo(200, 100); c.moveTo(67, 0); c.lineTo(67, 150); c.moveTo(140, 0); c.lineTo(140, 150); c.moveTo(20, 150); c.lineTo(140, 20); c.lineTo(200, 120); c.stroke();
      c.strokeStyle = '#54463fb0'; for (let k = 0; k < 4; k++) for (const s in SHAPES) line(c, s, (U.hash(k, s.length) - 0.5) * 5, (U.hash(k, s.length, 2) - 0.5) * 5);
      c.beginPath(); c.arc(52, 38, 17, 0, TAU); c.moveTo(72, 38); c.arc(53, 39, 19, 0, TAU); c.stroke();
    }
    if (n === 1) { c.strokeStyle = '#2b3350'; c.lineWidth = 2; for (const s in SHAPES) line(c, s); c.beginPath(); c.arc(52, 38, 17, 0, TAU); c.stroke(); }
    if (n >= 2) {
      const sky = c.createLinearGradient(0, 0, 0, 110);
      if (n === 2) { sky.addColorStop(0, '#f2a679'); sky.addColorStop(1, '#f2a679'); } else { sky.addColorStop(0, '#3f4f93'); sky.addColorStop(0.55, '#e9857a'); sky.addColorStop(1, '#ffd08a'); }
      c.fillStyle = sky; c.fillRect(0, 0, PW, PH); U.circle(c, 52, 38, 17, '#fff0c0');
      fill(c, 'hill', '#3b7f8f'); fill(c, 'rock', '#6b5560'); fill(c, 'tower', '#fff4e6'); fill(c, 'top', '#d8484c'); fill(c, 'boat', '#fbe7c4');
      clipTo(c, 'tower', () => { c.fillStyle = '#d8484c'; c.fillRect(120, 62, 40, 11); c.fillRect(120, 86, 40, 11); });
    }
    if (n >= 3) { // shadow falls to the right, away from the sun
      clipTo(c, 'tower', () => { c.fillStyle = '#3a2f6a66'; c.fillRect(143, 40, 20, 80); });
      clipTo(c, 'rock', () => { c.fillStyle = '#2a204a66'; c.beginPath(); c.moveTo(144, 100); c.lineTo(200, 100); c.lineTo(200, 150); c.lineTo(128, 150); c.fill(); });
      clipTo(c, 'hill', () => { c.fillStyle = '#1f3f6a44'; for (let k = 0; k < 5; k++) c.fillRect(0, 116 + k * 8, 200, 3); });
      c.fillStyle = '#ffffff38'; for (const [x, y, w] of [[10, 62, 56], [84, 30, 34], [156, 66, 40]]) { c.beginPath(); c.ellipse(x + w / 2, y, w / 2, 4, 0, 0, TAU); c.fill(); }
    }
    if (n >= 4) { // light and brush marks
      let g = c.createRadialGradient(52, 38, 8, 52, 38, 74); g.addColorStop(0, '#fff2bcc0'); g.addColorStop(1, '#fff2bc00'); c.fillStyle = g; c.fillRect(0, 0, PW, PH);
      g = c.createLinearGradient(140, 38, 20, 62); g.addColorStop(0, '#fffbd8d0'); g.addColorStop(1, '#fffbd800'); c.fillStyle = g; c.beginPath(); c.moveTo(138, 36); c.lineTo(0, 42); c.lineTo(0, 78); c.closePath(); c.fill(); U.circle(c, 140, 38, 5, '#fffbe0');
      c.lineWidth = 1.5; for (let k = 0; k < 190; k++) { const x = U.hash(k, 5) * 200, y = U.hash(k, 6) * 150; c.strokeStyle = k % 2 ? '#ffffff22' : '#2a1f5018'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 7, y - 2); c.stroke(); }
      c.strokeStyle = '#ffe3a0c0'; for (let k = 0; k < 9; k++) { const y = 118 + k * 3.4, w = 15 - k; c.beginPath(); c.moveTo(52 - w + (k % 3) * 3, y); c.lineTo(52 + w, y); c.stroke(); }
      fill(c, 'boat', '#fbe7c4e0');
    }
    return art;
  }
  let sheets, room;
  function backdrop() {
    if (room) return room;
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; const c = room.getContext('2d'); c.scale(2, 2);
    const wall = c.createLinearGradient(0, 0, W, 260); wall.addColorStop(0, '#f3d9b0'); wall.addColorStop(1, '#d99f7c'); c.fillStyle = wall; c.fillRect(0, 0, W, 300);
    c.fillStyle = '#fff3cf55'; c.beginPath(); c.moveTo(40, 0); c.lineTo(200, 0); c.lineTo(420, 290); c.lineTo(200, 290); c.fill(); c.beginPath(); c.moveTo(230, 0); c.lineTo(290, 0); c.lineTo(530, 290); c.lineTo(450, 290); c.fill();
    const floor = c.createLinearGradient(0, 262, 0, H); floor.addColorStop(0, '#a8644a'); floor.addColorStop(1, '#713e36'); c.fillStyle = floor; c.fillRect(0, 264, W, H - 264);
    c.fillStyle = '#fff1d6'; c.fillRect(0, 256, W, 9); c.fillStyle = '#5a2f2a40'; c.fillRect(0, 265, W, 5);
    c.strokeStyle = '#5a2f2a50'; c.lineWidth = 1.4; for (let k = -8; k <= 8; k++) { c.beginPath(); c.moveTo(320 + k * 48, 266); c.lineTo(320 + k * 110, H); c.stroke(); }
    return room;
  }
  // Places the sheets in perspective along the wall. They close to one picture when nothing is pulled out.
  const SX = (S, n) => lerp(244, 24 + n * 92, S.open), SY = (n) => 84 - n * 5;
  function sheet(ctx, S, n, t) {
    const part = NEED[n], v = part < 0 ? 1 : S.show[part], x = SX(S, n), y = SY(n) + (1 - v) * 26, last = n === STAGES - 1;
    const turn = last ? lerp(1, 0.92, S.open) : lerp(1, 0.62, S.open), lean = last ? 0.02 * S.open : -0.16 * S.open;
    ctx.save(); ctx.translate(x, y + Math.sin(t * 1.3 + n) * 1.5 * S.open); ctx.transform(turn, lean * turn, 0, 1, 0, 0);
    if (v < 0.98) { ctx.globalAlpha = 1 - v; ctx.fillStyle = '#7a3f3026'; ctx.fillRect(0, 0, PW, PH); ctx.strokeStyle = BAD; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]); ctx.strokeRect(0, 0, PW, PH); ctx.setLineDash([]); }
    if (v > 0.02) {
      ctx.globalAlpha = v; ctx.fillStyle = '#4a201c38'; ctx.fillRect(8, 9, PW + 4, PH + 4);
      ctx.fillStyle = last ? '#6b4226' : '#fff'; const m = last ? 8 : 4; ctx.fillRect(-m, -m, PW + 2 * m, PH + 2 * m); if (last) { ctx.fillStyle = '#d6a45c'; ctx.fillRect(-4, -4, PW + 8, PH + 8); }
      ctx.drawImage(sheets[n], 0, 0, PW, PH);
    }
    ctx.restore();
    const d = S.show[2] * v; // a date tag on a string below each stage
    if (d > 0.02 && S.open > 0.3) {
      const tx = x + (last ? 96 : 42), ty = y + PH + (last ? 20 : -2), sway = Math.sin(t * 2 + n) * 0.08;
      ctx.save(); ctx.globalAlpha = d * clamp((S.open - 0.3) * 2, 0, 1); ctx.translate(tx, ty); ctx.rotate(sway); ctx.strokeStyle = '#6b4226'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 2); ctx.stroke();
      ctx.fillStyle = '#4a201c30'; ctx.fillRect(-27, 4, 58, 23); ctx.fillStyle = '#fff6dd'; ctx.beginPath(); ctx.roundRect(-29, 1, 58, 23, 4); ctx.fill(); U.text(ctx, 'Day ' + (n + 1), 0, 17, INK, 13, 'center'); ctx.restore();
    }
  }
  const VX = (i) => 68 + i * 126;
  function visitor(ctx, S, i, t) {
    const x = VX(i), last = i === 4, happy = last ? 0 : S.show[i], bob = Math.sin(t * 2.2 + i * 1.7) * 2 - happy * Math.abs(Math.sin(t * 4 + i)) * 3, y = 372 + bob;
    ctx.fillStyle = '#3a181830'; ctx.beginPath(); ctx.ellipse(x, 417, 40, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = SKIN[i]; ctx.beginPath(); ctx.roundRect(x - 29, y - 21, 58, 90, 28); ctx.fill(); ctx.fillStyle = '#ffffff30'; ctx.beginPath(); ctx.ellipse(x - 13, y - 10, 9, 5, -0.5, 0, TAU); ctx.fill();
    for (const s of [-1, 1]) { U.circle(ctx, x + s * 10, y + 2, 6.5, '#fff'); U.circle(ctx, x + s * 10, y + (last || happy < 0.5 ? 0 : -1.5), 3, INK); }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 7, y + 16); ctx.quadraticCurveTo(x, y + 16 + (happy * 2 - (last ? 0.2 : 1)) * 5, x + 7, y + 16); ctx.stroke();
    // bubble: the question, then what the pile can answer
    const ok = !last && happy > 0.5, color = ok ? GOOD : last ? '#8a5a12' : BAD, by = 312, over = S.over === i, pop = last ? 1 : 1 + 0.12 * Math.sin(Math.PI * clamp(Math.abs(happy - S.have[i]), 0, 1));
    ctx.save(); ctx.translate(x, by); ctx.scale(pop, pop); ctx.fillStyle = '#3a181830'; ctx.beginPath(); ctx.roundRect(-55, -19, 114, 40, 13); ctx.fill();
    ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = color; ctx.lineWidth = over ? 4 : 2.5; ctx.beginPath(); ctx.roundRect(-58, -22, 116, 40, 13); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.moveTo(-8, 16); ctx.lineTo(0, 27); ctx.lineTo(8, 16); ctx.fill();
    U.circle(ctx, -38, -2, 12, color); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; if (ok) { ctx.beginPath(); ctx.moveTo(-44, -2); ctx.lineTo(-39.5, 3); ctx.lineTo(-32, -7); ctx.stroke(); } else U.text(ctx, '?', -38, 4, '#fff', 16, 'center');
    U.text(ctx, last ? (U.phone ? 'No AI?' : 'Never AI?') : PARTS[i].ask, 16, 3, INK, 14, 'center'); ctx.restore();
  }

  define('proof-of-work', {
    h: H,
    hint: 'Tap a visitor to take that part of the pile away or put it back. The last visitor asks for proof of something that did not happen, and no pile can show that.',
    tip: 'Tap a visitor',
    fidelity: 'model',
    modelNote: 'Each visitor asks for one thing and accepts it. Real people doubt more than that, and sketches, dates and names can all be faked.',
    params: [
      { k: 'sketch', label: 'Keep the sketch', type: 'bool', v: true },
      { k: 'layers', label: 'Keep the layers', type: 'bool', v: true },
      { k: 'dates', label: 'Keep the dates', type: 'bool', v: true },
      { k: 'names', label: 'Keep the credits', type: 'bool', v: true },
    ],
    init: (P) => { const have = PARTS.map((p) => +P[p.k]); return { t: 0, open: 0, own: false, have, set: [...have], show: [...have], over: -1 }; },
    update(S, dt, P, I) {
      S.t += dt;
      PARTS.forEach((p, i) => { if (+P[p.k] !== S.set[i]) { S.set[i] = S.have[i] = +P[p.k]; S.own = true; } });
      S.over = -1; if (I.mouse.inside && I.mouse.y > 284) PARTS.forEach((_, i) => { if (Math.abs(I.mouse.x - VX(i)) < 60) S.over = i; });
      if (I.mouse.clicked) { if (!S.own && S.t > 0) S.have = [...S.set]; S.own = true; if (S.over >= 0) S.have[S.over] = 1 - S.have[S.over]; }
      if (!S.own && I.auto) { // parts go missing one by one, then come back together
        const u = S.t % 12; S.have = S.set.map((v, i) => (u > 4 + i * 0.9 && u < 9.5 ? 0 : v));
      }
      const pile = S.have[0] || S.have[1]; S.open += ((pile || S.have[2] ? 1 : 0.55) * ease(S.t / 1.2) - S.open) * (1 - Math.exp(-6 * dt));
      S.show = S.show.map((v, i) => v + (S.have[i] - v) * (1 - Math.exp(-9 * dt)));
    },
    draw(ctx, S) {
      sheets ||= Array.from({ length: STAGES }, (_, n) => stage(n));
      U.clear(ctx, H); ctx.drawImage(backdrop(), 0, 0, W, H);
      for (let n = 0; n < STAGES; n++) sheet(ctx, S, n, S.t);
      const nx = SX(S, 4) + 4, v = S.show[3]; // the name plate sits on the frame
      ctx.save(); ctx.translate(nx + 92, 50); ctx.globalAlpha = v; ctx.fillStyle = '#4a201c38'; ctx.fillRect(-66, -11, 136, 26); ctx.fillStyle = '#e4b95f'; ctx.beginPath(); ctx.roundRect(-68, -14, 136, 26, 4); ctx.fill(); ctx.strokeStyle = '#a8792c'; ctx.lineWidth = 1.5; ctx.stroke(); U.text(ctx, 'Painted by Ana', 0, 4, INK, 14, 'center'); ctx.restore();
      const n = S.have.filter(Boolean).length; U.text(ctx, `${n} of 5 questions answered`, 24, 38, INK, 17);
      for (let i = 0; i < 5; i++) visitor(ctx, S, i, S.t);
    },
  });
})();
