// An apothecary's shelf used as a menu. Every move of the cursor goes into two mixes at once: one loud click for all,
// and a small set of quiet sounds. A cat listens to each of them.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 430, { clamp, lerp } = U, PI2 = Math.PI * 2;
  const COLS = 9, ROWS = 2, CX = 46, CY = 34, CW = 61, CH = 74;
  const GOODS = ['flask', 'coin', 'key', 'heart', 'shield', 'flask', 'chest', 'flag', 'rock', 'barrel', 'flask', 'crate', 'coin', 'tree', 'key', 'flask', 'heart', 'shield'];
  const TINTS = { 0: '#8fd0ff', 5: '#ffb36b', 10: '#c9a2ff', 15: '#86e0a0' };
  const SMALL = { key: 0.42, rock: 0.78, chest: 0.85 }; // wide things, sized to fit a box
  const LOCKED = 8, EAR = 520, SPEED = 92; // where a sound is heard, and how fast it floats away in px/s
  const LANES = [{ y: 206, name: 'One loud click', color: '#ff8b73' }, { y: 318, name: 'A small quiet set', color: '#ffe08a' }], LANE = 102;
  // gain in dB, pitch in semitones, gap in seconds. The set starts from the lesson's table.
  const SET = { move: { clips: 3, gain: -14 }, confirm: { clips: 1, gain: -8 }, error: { clips: 1, gain: -10, gap: 0.3 } };
  const LOUD = { gain: -3 }, MUSIC = -13;

  let audio = null, out = null;
  const wake = () => { try { if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); out = audio.createGain(); out.gain.value = 0.5; out.connect(audio.destination); } if (audio.state === 'suspended') audio.resume(); } catch { audio = null; } };
  const tone = (freq, db, long, type, late = 0, slide = 1, soft = 0.002) => {
    if (!audio) return; const t = audio.currentTime + late, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * slide, t + long);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(10 ** (db / 20), t + soft); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long + 0.02);
  };
  const sing = (lane, kind, clip, semis, db) => {
    const p = 2 ** (semis / 12);
    if (!lane) return tone(1750, db, 0.09, 'square', 0, 0.8);
    if (kind === 'move') tone([880, 990, 1110][clip] * p, db, 0.05, 'sine', 0, 0.9);
    if (kind === 'confirm') { tone(660, db, 0.12, 'triangle'); tone(990, db, 0.24, 'triangle', 0.07); }
    if (kind === 'error') { tone(233, db, 0.12, 'triangle'); tone(185, db, 0.18, 'triangle', 0.09); }
  };

  // the music as the ear gets it, in dB: slow chords with a pulse
  const music = (t) => MUSIC + 2.6 * Math.sin(t * 1.3) + 1.6 * Math.sin(t * 4.1 + 1) + 0.8 * Math.sin(t * 9.3);
  const high = (db) => clamp((db + 26) / 26, 0, 1) * 82;

  let room = null;
  function paintRoom() {
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; const c = room.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#163b3a'; c.fillRect(0, 0, W, H);
    const wood = (x, y, w, h, a, b) => { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.roundRect(x, y, w, h, 7); c.fill(); };
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.roundRect(26, 20, 596, 182, 10); c.fill();
    wood(22, 10, 596, 186, '#a9683c', '#70391f'); wood(CX - 10, CY - 10, COLS * CW + 20, ROWS * CH + 16, '#4a2417', '#5c2f1c');
    const r = U.rng(2); for (let k = 0; k < 18; k++) { c.strokeStyle = `rgba(60,20,8,${0.1 + r() * 0.16})`; const y = 13 + r() * 9; c.beginPath(); c.moveTo(30 + r() * 300, y); c.lineTo(340 + r() * 270, y + r() * 3); c.stroke(); }
    for (let k = 0; k < COLS * ROWS; k++) {
      const x = CX + (k % COLS) * CW, y = CY + Math.floor(k / COLS) * CH, g = c.createLinearGradient(0, y, 0, y + CH); g.addColorStop(0, '#2b130e'); g.addColorStop(1, '#6b3a24');
      c.fillStyle = g; c.beginPath(); c.roundRect(x + 3, y + 3, CW - 6, CH - 8, 5); c.fill();
      c.fillStyle = '#b97846'; c.fillRect(x + 1, y + CH - 9, CW - 2, 6); c.fillStyle = '#e0a56c'; c.fillRect(x + 1, y + CH - 9, CW - 2, 1.5);
    }
    LANES.forEach(({ y }, k) => { const g = c.createLinearGradient(0, y, 0, y + LANE); g.addColorStop(0, k ? '#12524f' : '#3f2440'); g.addColorStop(1, k ? '#0d3b40' : '#2b1a33'); c.fillStyle = g; c.beginPath(); c.roundRect(8, y, W - 16, LANE, 12); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(578, y + LANE - 13, 50, 7, 0, 0, PI2); c.fill();
      c.fillStyle = k ? '#d9745f' : '#4fa39b'; c.beginPath(); c.roundRect(530, y + LANE - 27, 96, 17, 9); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.roundRect(536, y + LANE - 26, 84, 4, 2); c.fill(); });
  }

  function cat(c, x, y, mood, t, coat) {
    const dark = '#2a1a20'; c.save(); c.translate(x, y); c.lineCap = c.lineJoin = 'round';
    if (mood < 0.35) {
      const b = Math.sin(t * 1.8) * 1.2; c.fillStyle = coat; c.beginPath(); c.ellipse(4, -15 - b / 2, 34, 17 + b, 0, 0, PI2); c.fill();
      c.strokeStyle = coat; c.lineWidth = 9; c.beginPath(); c.moveTo(34, -10); c.quadraticCurveTo(24, 2, -2, -3); c.stroke();
      c.beginPath(); c.arc(-22, -15, 14, 0, PI2); c.fill(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-22 + s * 13, -20); c.lineTo(-22 + s * 11, -36); c.lineTo(-22 + s * 2, -27); c.fill(); }
      c.strokeStyle = dark; c.lineWidth = 2; for (const s of [-1, 1]) { c.beginPath(); c.arc(-22 + s * 6, -16, 3.2, 0.2, Math.PI - 0.2); c.stroke(); }
      for (let k = 0; k < 2; k++) { const u = (t * 0.4 + k * 0.5) % 1; c.globalAlpha = Math.sin(u * Math.PI); U.text(c, 'z', -18 + u * 18, -40 - u * 20, '#fff', 13 + u * 6); } c.globalAlpha = 1;
    } else {
      const mad = clamp((mood - 0.6) * 4, 0, 1), j = mad * Math.sin(t * 46) * 1.1; c.translate(j, 0); c.fillStyle = coat; c.strokeStyle = coat;
      c.lineWidth = 8 + mad * 5; c.beginPath(); c.moveTo(20, -6); c.bezierCurveTo(44, -8, 40, -34 - mad * 14, 34 - mad * 2, -44 - mad * 14); c.stroke();
      c.beginPath(); for (let k = 0; k <= 32; k++) { const a = Math.PI + k / 32 * Math.PI, r = 1 + (k % 2 ? mad * 0.16 : 0); c.lineTo(Math.cos(a) * 24 * r, -3 + Math.sin(a) * 40 * r); } c.fill();
      c.beginPath(); c.arc(0, -46, 17, 0, PI2); c.fill();
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 16, -50); c.lineTo(s * lerp(15, 27, mad), lerp(-72, -56, mad)); c.lineTo(s * 4, -61); c.fill(); }
      const r = lerp(4, 5.4, mad); for (const s of [-1, 1]) { U.circle(c, s * 7, -47, r, '#fdf7c8'); U.circle(c, s * 7 - 1.5, -47, lerp(2.6, 1.6, mad), dark); }
      c.strokeStyle = dark; c.lineWidth = 2.2; if (mad > 0.3) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 13, -56); c.lineTo(s * 4, -52); c.stroke(); }
      c.beginPath(); mad > 0.3 ? c.arc(0, -34, 3.6, Math.PI, 0) : c.arc(0, -39, 3, 0, Math.PI); c.stroke();
    }
    c.restore();
  }

  function emit(S, lane, kind, P) {
    const s = S.ears[lane]; let db = LOUD.gain, clip = 0, semis = 0;
    if (lane) {
      const one = SET[kind], gap = one.gap ?? (kind === 'move' ? P.gap / 1000 : 0);
      if (S.t - s.last[kind] < gap) return; s.last[kind] = S.t; db = one.gain;
      if (kind === 'move') { clip = (s.clip + 1 + Math.floor(Math.random() * (one.clips - 1))) % one.clips; s.clip = clip; semis = (Math.random() * 2 - 1) * P.pitch; }
    }
    s.notes.push({ t: S.t, kind, clip, semis, db }); if (s.notes.length > 160) s.notes.shift();
    const same = s.was && s.was.clip === clip && Math.abs(s.was.semis - semis) < 0.05 && s.was.kind === kind; s.was = { clip, semis, kind };
    const over = db - (music(S.t) - (lane && P.duck ? 6 : 0)); // the cat minds what sticks out of the music, and what repeats itself
    s.mood = clamp(s.mood + Math.max(0, over - 6) * 0.008 + (same && kind === 'move' ? 0.035 : 0.004), 0, 1);
    if (S.hear === lane) sing(lane, kind, clip, semis, db);
  }
  const play = (S, kind, P) => { S.pop.push({ x: CX + (S.at % COLS + 0.5) * CW, y: CY + (Math.floor(S.at / COLS) + 0.45) * CH, t: 0, kind }); if (S.pop.length > 12) S.pop.shift(); emit(S, 0, kind, P); emit(S, 1, kind, P); };
  const choose = (S, P) => { S.press = 1; play(S, S.at === LOCKED ? 'error' : 'confirm', P); };

  function symbol(c, n, x, y, lane) {
    const r = n.kind === 'move' ? (lane ? 4.5 : 7) : 9; c.fillStyle = !lane ? '#ff8b73' : n.kind === 'confirm' ? '#8ff0ae' : n.kind === 'error' ? '#ff9ac0' : ['#ffe08a', '#ffc76b', '#fff3c4'][n.clip];
    c.beginPath();
    if (!lane) for (let k = 0; k < 12; k++) { const a = k / 12 * PI2, q = k % 2 ? r * 0.55 : r * 1.25; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    else if (n.kind === 'error') { c.moveTo(x - r, y - r * 0.7); c.lineTo(x + r, y - r * 0.7); c.lineTo(x, y + r); }
    else if (n.kind === 'confirm') { c.moveTo(x - r, y + r * 0.7); c.lineTo(x + r, y + r * 0.7); c.lineTo(x, y - r); }
    else if (n.clip === 1) c.rect(x - 4, y - 4, 8, 8); else if (n.clip === 2) { c.moveTo(x, y - 6); c.lineTo(x + 5.5, y); c.lineTo(x, y + 6); c.lineTo(x - 5.5, y); } else c.arc(x, y, r, 0, PI2);
    c.closePath(); c.fill();
  }

  function lane(c, S, P, k) {
    const { y, name } = LANES[k], base = y + LANE - 8, s = S.ears[k], duck = k && P.duck ? 6 : 0;
    c.save(); c.beginPath(); c.roundRect(8, y, EAR - 2, LANE, 12); c.clip();
    for (let layer = 0; layer < 2; layer++) {
      c.fillStyle = k ? ['#1f7d78', '#2a9c90'][layer] : ['#6a3d6b', '#855087'][layer]; c.beginPath(); c.moveTo(8, base + 8);
      for (let x = 8; x <= EAR + 6; x += 6) c.lineTo(x, base - high(music(S.t - (EAR - x) / SPEED + layer * 0.5) - duck - layer * 4)); c.lineTo(EAR + 6, base + 8); c.fill();
    }
    for (const n of s.notes) {
      const age = S.t - n.t, x = EAR - 8 - age * SPEED; if (x < -10) continue;
      const grow = Math.min(1, age * 14 + 0.3), top = base - high(n.db) * grow - n.semis * 4;
      c.strokeStyle = !k ? '#ff8b73' : 'rgba(255,240,200,0.75)'; c.lineWidth = k ? 2 : 4; c.beginPath(); c.moveTo(x, base + 6); c.lineTo(x, top); c.stroke(); symbol(c, n, x, top, k);
    }
    c.restore();
    cat(c, 578, y + LANE - 25, s.mood, S.t + k * 3, k ? '#f0a35a' : '#d9d3dc');
    const on = S.hear === k, size = U.phone ? 14 : 13; c.font = U.font(size * 1.06, 600); const wide = c.measureText(name).width + 44;
    c.fillStyle = on ? '#fff3d6' : 'rgba(8,18,22,0.78)'; c.beginPath(); c.roundRect(14, y + 6, wide, 26, 13); c.fill(); const ink = on ? '#3a1d14' : '#fff3d6';
    c.fillStyle = c.strokeStyle = ink; c.beginPath(); c.moveTo(24, y + 16); c.lineTo(28, y + 16); c.lineTo(33, y + 11); c.lineTo(33, y + 27); c.lineTo(28, y + 22); c.lineTo(24, y + 22); c.fill(); c.lineWidth = 1.8;
    if (on) { c.beginPath(); c.arc(33, y + 19, 6, -0.9, 0.9); c.stroke(); } else { c.beginPath(); c.moveTo(36, y + 16); c.lineTo(42, y + 22); c.moveTo(42, y + 16); c.lineTo(36, y + 22); c.stroke(); }
    U.text(c, name, 47, y + 24, ink, size);
  }

  define('interface-sounds', {
    h: H,
    hint: 'Move across the shelf and press an item. The same moves go into both mixes, and the hills are the music. Press the name of a mix to hear it. Watch which sounds stick out, and which cat can sleep.',
    tip: 'Move over the shelf, press a name to hear it',
    fidelity: 'model', modelNote: 'The cat is a simple meter, not a study of hearing. It gets upset by sounds far above the music and by the same sound twice in a row.',
    params: [
      { k: 'speed', label: 'Cursor moves per second', min: 2, max: 20, step: 1, v: 8, unit: '' },
      { k: 'pitch', label: 'Random pitch in the set', min: 0, max: 3, step: 0.1, v: 0.5, unit: 'semitones' },
      { k: 'gap', label: 'Shortest gap in the set', min: 0, max: 300, step: 10, v: 50, unit: 'ms' },
      { k: 'duck', label: 'The set turns the music down', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, at: 0, next: 0.1, steps: 0, hear: -1, press: 0, idle: 9, was: false, chord: 0, pop: [], cx: CX, cy: CY, ears: [0, 1].map(() => ({ notes: [], mood: 0.2, clip: 0, was: null, last: { move: -9, confirm: -9, error: -9 } })) }),
    update(S, dt, P, I) {
      S.t += dt; S.idle += dt; S.press = Math.max(0, S.press - dt * 5); const m = I.mouse;
      for (const p of S.pop) p.t += dt; while (S.pop[0]?.t > 0.6) S.pop.shift();
      const col = Math.floor((m.x - CX) / CW), row = Math.floor((m.y - CY) / CH), over = m.inside && col >= 0 && col < COLS && row >= 0 && row < ROWS, cell = row * COLS + col;
      const lane = m.clicked ? LANES.findIndex((l) => m.x < EAR + 110 && m.y >= l.y && m.y < l.y + LANE) : -1;
      if (lane >= 0) { S.hear = S.hear === lane ? -1 : lane; if (S.hear >= 0) { wake(); S.chord = 0; } }
      // a mouse left lying on the shelf does not count as using it
      if (over && (m.clicked || cell !== S.pointed)) { S.idle = 0; if (cell !== S.at) { S.at = cell; play(S, 'move', P); } if (m.clicked) choose(S, P); }
      S.pointed = over ? cell : -1;
      const dx = I.pressed.has('ArrowRight') - I.pressed.has('ArrowLeft'), dy = I.pressed.has('ArrowDown') - I.pressed.has('ArrowUp');
      if (dx || dy) { S.idle = 0; S.at = (S.at + dx + dy * COLS + COLS * ROWS) % (COLS * ROWS); play(S, 'move', P); }
      if (I.pressed.has('Enter') || I.pressed.has('Space')) { S.idle = 0; choose(S, P); }
      if (S.idle > 2) {
        S.next -= dt;
        if (S.next <= 0) { S.steps++; S.next += 1 / P.speed; if (S.next < 0) S.next = 0; if (S.steps % 13 === 0) { choose(S, P); S.next = 0.45; } else { S.at = (S.at + 1) % (COLS * ROWS); play(S, 'move', P); if (S.at === LOCKED && S.steps > 18) { choose(S, P); S.next = 0.45; } } }
      }
      const ease = 1 - Math.exp(-dt * 34); S.cx = lerp(S.cx, CX + (S.at % COLS) * CW, ease); S.cy = lerp(S.cy, CY + Math.floor(S.at / COLS) * CH, ease);
      for (const s of S.ears) s.mood = Math.max(0, s.mood - dt * 0.16);
      if (S.hear >= 0) { S.chord -= dt; if (S.chord <= 0) { S.chord = 1.2; S.bar = ((S.bar ?? -1) + 1) % 4; const down = S.hear && P.duck ? 6 : 0; [1, 1.5, 2, 2.5].forEach((q, k) => tone([196, 147, 165, 131][S.bar] * q, MUSIC - 5 - down, 1.5, 'triangle', k * 0.3, 1, 0.04)); } }
    },
    draw(ctx, S, P) {
      if (!room) paintRoom(); ctx.drawImage(room, 0, 0, W, H);
      const glow = ctx.createRadialGradient(S.cx + CW / 2, S.cy + CH / 2, 6, S.cx + CW / 2, S.cy + CH / 2, 70); glow.addColorStop(0, 'rgba(255,214,130,0.75)'); glow.addColorStop(1, 'rgba(255,214,130,0)');
      ctx.save(); ctx.beginPath(); ctx.rect(CX, CY, COLS * CW, ROWS * CH); ctx.clip(); ctx.fillStyle = glow; ctx.fillRect(S.cx - 50, S.cy - 50, 170, 180); ctx.restore();
      for (let k = 0; k < COLS * ROWS; k++) { const on = k === S.at, x = CX + (k % COLS + 0.5) * CW, y = CY + (Math.floor(k / COLS) + 1) * CH - 9; U.prop(ctx, GOODS[k], x, y - (on ? 3 - S.press * 3 : 0), ((on ? 46 : 40) - (on ? S.press * 6 : 0)) * (SMALL[GOODS[k]] || 1), TINTS[k] ? { color: TINTS[k] } : {});
        if (k === LOCKED) { ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y - 21, 7, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.roundRect(x - 11, y - 21, 22, 17, 3); ctx.fill(); U.circle(ctx, x, y - 13, 2.8, '#5a2e1a'); } }
      ctx.strokeStyle = '#fff0c0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(S.cx + 2, S.cy + 2, CW - 4, CH - 6, 8); ctx.stroke();
      for (const p of S.pop) { const u = p.t / 0.6; ctx.globalAlpha = (1 - u) * (p.kind === 'move' ? 0.5 : 0.95); ctx.strokeStyle = p.kind === 'error' ? '#ff9ac0' : p.kind === 'confirm' ? '#8ff0ae' : '#ffe08a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, 16 + u * (p.kind === 'move' ? 18 : 44), 0, PI2); ctx.stroke(); } ctx.globalAlpha = 1;
      lane(ctx, S, P, 0); lane(ctx, S, P, 1);
    },
  });
})();
