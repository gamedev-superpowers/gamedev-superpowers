// A pea shooter against a paper snail. Its shell is armor, its eyes are weak, its skin is plain, and the stone gnome
// takes nothing. Every kind of hit has its own marker, number and sound, and fast hits can be added into one total.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 372, TAU = Math.PI * 2;
  const FLOOR = 292, GUN = [320, 392], FLIGHT = 0.16, BURST = 0.7, GONE = 0.4, MOST = 30;
  const INK = '#22343a', PAPER = '#fffaf0';
  // n is the damage of one pea
  const KINDS = {
    weak: { n: 24, color: '#ffc928', size: 31 },
    normal: { n: 10, color: '#fffaf0', size: 24 },
    armor: { n: 2, color: '#a9cbe8', size: 19 },
    immune: { n: 0, color: '#c9c3bb', size: 19 },
  };
  const PLAIN = { color: '#fffaf0', size: 24 };
  const SHOW = [['normal', 0.9], ['armor', 1.1], ['weak', 1.9], ['immune', 1.4], ['armor', 1.1], ['weak', 1.5]]; // part, seconds
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const oval = (c, x, y, rx, ry, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fillStyle = fill; c.fill(); };
  const paper = (c, draw, drop = 5) => { c.save(); c.shadowColor = '#17303a55'; c.shadowBlur = drop * 2.2; c.shadowOffsetY = drop; draw(); c.restore(); };
  const sheet = (w, h, paint) => { const q = document.createElement('canvas'); q.width = w * 2; q.height = h * 2; const c = q.getContext('2d'); c.scale(2, 2); paint(c); return q; };

  // ---------------------------------------------------------------- cut paper, painted once
  let art = null;
  function cutouts() {
    if (art) return art;
    const garden = sheet(W, H, (c) => {
      const sky = c.createLinearGradient(0, 0, 0, FLOOR); sky.addColorStop(0, '#2f9bab'); sky.addColorStop(1, '#a5dcc0'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      paper(c, () => oval(c, 528, 66, 36, 36, '#ffdf7a'));
      for (const [x, y, s] of [[120, 62, 1], [392, 44, 0.75]]) paper(c, () => { c.beginPath(); c.ellipse(x, y, 42 * s, 15 * s, 0, 0, TAU); c.ellipse(x - 14 * s, y - 12 * s, 20 * s, 16 * s, 0, 0, TAU); c.ellipse(x + 14 * s, y - 9 * s, 16 * s, 13 * s, 0, 0, TAU); c.fillStyle = '#f4fff5'; c.fill(); });
      const layer = (y, tall, color, seed, wide) => paper(c, () => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, y - tall * (0.5 + 0.5 * U.noise1(x / wide, seed))); c.lineTo(W, H); c.fillStyle = color; c.fill(); }, 6);
      layer(212, 60, '#4fae97', 4, 120); layer(252, 52, '#2f8d7f', 9, 90);
      for (const [x, tall, color] of [[36, 120, '#ff7d6b'], [86, 84, '#ffb64d'], [604, 110, '#f58fb8'], [560, 74, '#ff7d6b']]) { paper(c, () => { c.strokeStyle = '#1e6a5c'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, FLOOR); c.quadraticCurveTo(x + 8, FLOOR - tall / 2, x, FLOOR - tall); c.stroke(); oval(c, x + 15, FLOOR - tall * 0.45, 15, 6, '#1e6a5c', -0.5); }); paper(c, () => { for (let i = 0; i < 7; i++) { const a = i * TAU / 7; oval(c, x + Math.cos(a) * 15, FLOOR - tall + Math.sin(a) * 15, 11, 8, color, a); } }, 3); oval(c, x, FLOOR - tall, 9, 9, '#fff0a8'); }
      paper(c, () => { c.beginPath(); c.moveTo(0, H); c.lineTo(0, FLOOR); for (let x = 0; x <= W; x += 10) { c.lineTo(x + 5, FLOOR - 9 - 6 * U.hash(x, 3)); c.lineTo(x + 10, FLOOR); } c.lineTo(W, H); c.fillStyle = '#8bc34f'; c.fill(); }, 4);
      paper(c, () => { c.beginPath(); c.moveTo(0, H); c.lineTo(0, FLOOR + 38); for (let x = 0; x <= W; x += 14) { c.lineTo(x + 7, FLOOR + 24 - 8 * U.hash(x, 5)); c.lineTo(x + 14, FLOOR + 38); } c.lineTo(W, H); c.fillStyle = '#5f9d3e'; c.fill(); }, 5);
    });
    const shell = sheet(190, 190, (c) => {
      c.translate(95, 95); const colors = ['#3e6fae', '#5b93cf', '#3e6fae', '#79b2e2', '#4c82c0'];
      [80, 64, 48, 32, 17].forEach((r, i) => paper(c, () => oval(c, -i * 2.5, i * 3.5, r, r * 0.97, colors[i]), 4));
      c.strokeStyle = '#ffffff55'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 72, 3.6, 5.1); c.stroke();
      for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + 0.2; oval(c, Math.cos(a) * 71, Math.sin(a) * 69, 4, 4, '#dbeeff'); oval(c, Math.cos(a) * 71 + 0.8, Math.sin(a) * 69 + 1, 2.6, 2.6, '#8cb2d8'); }
    });
    const gnome = sheet(100, 150, (c) => {
      c.translate(50, 140); paper(c, () => { c.beginPath(); c.roundRect(-34, -14, 68, 16, 5); c.fillStyle = '#7d807f'; c.fill(); }); paper(c, () => { c.beginPath(); c.moveTo(-28, -12); c.quadraticCurveTo(-34, -58, 0, -64); c.quadraticCurveTo(34, -58, 28, -12); c.fillStyle = '#9a9d9b'; c.fill(); });
      paper(c, () => { c.beginPath(); c.moveTo(-29, -74); c.lineTo(4, -134); c.lineTo(29, -74); c.quadraticCurveTo(0, -64, -29, -74); c.fillStyle = '#858987'; c.fill(); }); paper(c, () => { c.beginPath(); c.moveTo(-24, -66); c.quadraticCurveTo(0, -4, 24, -66); c.fillStyle = '#c3c5c0'; c.fill(); }, 3); oval(c, 0, -62, 8, 7, '#b0b3b0'); oval(c, -11, -68, 3, 3, '#4d5250'); oval(c, 11, -68, 3, 3, '#4d5250');
      for (let i = 0; i < 40; i++) oval(c, -26 + U.hash(i, 1) * 52, -12 - U.hash(i, 2) * 90, 0.9, 0.9, '#5c615f66'); oval(c, -20, -18, 11, 5, '#7fa24f'); oval(c, 20, -8, 14, 5, '#7fa24f');
    });
    return (art = { garden, shell, gnome });
  }

  // ---------------------------------------------------------------- where things are
  const GNOME = 548;
  const snail = (S) => ({ x: 268 + Math.sin(S.walk * 0.42) * 62, flinch: S.flinch });
  const eyes = (S) => { const { x } = snail(S); return [0, 1].map((i) => [x + 106 + i * 34 + Math.sin(S.t * 1.7 + i) * 4 - S.flinch * 18, FLOOR - 128 - i * 10 + Math.cos(S.t * 1.3 + i * 2) * 4 + S.blink * 42]); };
  const spot = (S, part) => { const { x } = snail(S); if (part === 'weak') { const [a, b] = eyes(S); return [(a[0] + b[0]) / 2 - 15, (a[1] + b[1]) / 2 + 2]; } return part === 'armor' ? [x - 12, FLOOR - 92] : part === 'normal' ? [x + 86, FLOOR - 46] : [GNOME, FLOOR - 62]; };
  function struck(S, x, y) {
    const s = snail(S);
    if (Math.abs(x - GNOME) < 36 && y > FLOOR - 132 && y < FLOOR + 8) return 'immune';
    for (const [ex, ey] of eyes(S)) if (Math.hypot(x - ex, y - ey) < 21) return 'weak';
    if (Math.hypot(x - s.x + 12, y - FLOOR + 90) < 80) return 'armor';
    if ((x > s.x - 120 && x < s.x + 128 && y > FLOOR - 32 && y < FLOOR + 8) || Math.hypot((x - s.x - 100) / 32, (y - FLOOR + 44) / 46) < 1) return 'normal';
    return null;
  }

  // Each kind has its own sound: a soft pop, a bright bell, a dull clank, a stone tick.
  let audio = null;
  function sound(S, kind) {
    if (S.t - S.heard < 0.05) return; S.heard = S.t;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); const now = audio.currentTime;
      const note = (type, from, to, long, loud) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + long); g.gain.setValueAtTime(loud, now); g.gain.exponentialRampToValueAtTime(0.0008, now + long); o.connect(g).connect(audio.destination); o.start(now); o.stop(now + long + 0.02); };
      if (kind === 'weak') { note('sine', 1320, 1330, 0.16, 0.09); note('sine', 1980, 1990, 0.22, 0.06); } else if (kind === 'armor') { note('square', 410, 300, 0.07, 0.03); note('triangle', 1130, 980, 0.1, 0.05); } else if (kind === 'immune') note('triangle', 190, 120, 0.06, 0.12); else note('sine', 620, 240, 0.08, 0.12);
    } catch { audio = null; }
  }

  function confirm(S, P, kind, x, y, mine) {
    const look = KINDS[kind], target = kind === 'immune' ? 'gnome' : 'snail', face = P.tell ? kind : 'normal';
    S.mark = { kind: face, t: 0 }; if (mine && P.sound) sound(S, face);
    if (kind !== 'immune') { S.flinch = Math.min(1, S.flinch + look.n / 40); S.ping[kind] = 1; if (kind === 'weak') S.blink = 1; } else S.ping.immune = 1;
    U.fx.add(S.bits, x, y, kind === 'weak' ? 9 : 5, { speed: kind === 'armor' || kind === 'immune' ? 220 : 130, life: 0.4, color: !P.tell ? '#b6e26a' : kind === 'weak' ? '#ffd94a' : kind === 'armor' ? '#dff0ff' : kind === 'immune' ? '#cfcac2' : '#b6e26a', r: 3.5 });
    if (P.numbers === 'None') return;
    const sum = P.numbers === 'Added up'; let n = sum ? S.live.find((q) => q.sum && q.kind === kind && q.target === target && S.t - q.last <= BURST) : null;
    if (!n) { n = { kind, target, sum, total: 0, hits: 0, x: sum ? 0 : x + (Math.random() - 0.5) * 12, y: sum ? 0 : y - 16, off: 0 }; S.live.push(n); if (S.live.length > MOST) S.live.shift(); }
    n.total += look.n; n.hits++; n.last = S.t; n.pop = 1; n.told = P.tell;
  }

  function update(S, dt, P, I) {
    S.t += dt; const { mouse } = I; let fire = false;
    S.walk += dt * (1 - S.flinch * 0.7); S.flinch = Math.max(0, S.flinch - dt * 2.2); S.blink = Math.max(0, S.blink - dt * 2.5);
    if (I.auto) { S.left -= dt; if (S.left <= 0) { S.step = (S.step + 1) % SHOW.length; S.left = SHOW[S.step][1]; } const [x, y] = spot(S, SHOW[S.step][0]); S.aim = [toward(S.aim[0], x, 12, dt), toward(S.aim[1], y, 12, dt)]; fire = S.left < SHOW[S.step][1] - 0.22 && S.left > 0.2; }
    else { if (mouse.inside || mouse.down) S.aim = [clamp(mouse.x, 8, W - 8), clamp(mouse.y, 8, H - 20)]; const step = 230 * dt, k = I.keys; if (k.has('ArrowLeft')) S.aim[0] -= step; if (k.has('ArrowRight')) S.aim[0] += step; if (k.has('ArrowUp')) S.aim[1] -= step; if (k.has('ArrowDown')) S.aim[1] += step; S.aim = [clamp(S.aim[0], 8, W - 8), clamp(S.aim[1], 8, H - 20)]; fire = mouse.down || mouse.clicked || k.has('Space'); }
    S.cool -= dt;
    while (S.cool <= 0) { if (!fire) { S.cool = 0; break; } S.cool += 1 / P.rate; const wide = 5; S.peas.push({ x: S.aim[0] + (Math.random() - 0.5) * wide * 2, y: S.aim[1] + (Math.random() - 0.5) * wide * 2, t: 0, from: S.aim[0], mine: !I.auto }); S.kick = 1; }
    S.kick = Math.max(0, S.kick - dt * 9);
    for (const p of S.peas) { p.t += dt / FLIGHT; if (p.t >= 1) { const kind = struck(S, p.x, p.y); if (kind) confirm(S, P, kind, p.x, p.y, p.mine); } } S.peas = S.peas.filter((p) => p.t < 1);
    if (S.mark) { S.mark.t += dt; if (S.mark.t > 0.18) S.mark = null; } for (const k in S.ping) S.ping[k] = Math.max(0, S.ping[k] - dt * 6);
    for (const n of S.live) { n.pop = Math.max(0, n.pop - dt * 7); n.age = S.t - n.last; if (n.sum) { const [x] = spot(S, n.kind), ty = n.kind === 'immune' ? FLOOR - 150 : n.kind === 'weak' ? FLOOR - 208 : n.kind === 'armor' ? FLOOR - 188 : FLOOR - 104; const tx = n.kind === 'normal' ? x + 72 : n.kind === 'weak' ? x + 22 : x; if (!n.x) { n.x = tx; n.y = ty; } if (n.age < BURST) { n.x = toward(n.x, tx, 14, dt); n.y = toward(n.y, ty, 14, dt); } } }
    S.live = S.live.filter((n) => n.age == null || n.age < (n.sum ? BURST : 0.35) + GONE); U.fx.step(S.bits, dt);
  }

  // ---------------------------------------------------------------- the picture
  function drawSnail(c, S) {
    const { x } = snail(S), f = S.flinch, step = Math.sin(S.walk * 3) * 3, skin = '#f2a65e', hit = S.ping.normal || 0; c.save(); oval(c, x, FLOOR + 6, 128, 9, '#1f4a2c44');
    const E = eyes(S); paper(c, () => { c.strokeStyle = skin; c.lineWidth = 11; c.lineCap = 'round'; E.forEach(([ex, ey], i) => { c.beginPath(); c.moveTo(x + 90 + i * 20 - f * 8, FLOOR - 66); c.quadraticCurveTo(x + 96 + i * 26, FLOOR - 100, ex, ey); c.stroke(); }); }, 3);
    paper(c, () => { c.beginPath(); c.moveTo(x - 126 + step, FLOOR + 5); c.quadraticCurveTo(x - 70, FLOOR - 36, x + 30, FLOOR - 30); c.quadraticCurveTo(x + 62 - f * 6, FLOOR - 40, x + 68 - f * 10, FLOOR - 66); c.quadraticCurveTo(x + 76 - f * 10, FLOOR - 94, x + 106 - f * 10, FLOOR - 88); c.quadraticCurveTo(x + 138 - f * 8, FLOOR - 78, x + 128, FLOOR - 40); c.quadraticCurveTo(x + 124, FLOOR - 8, x + 138 + step, FLOOR + 5); c.closePath(); c.fillStyle = hit > 0.4 ? '#ffe2c0' : skin; c.fill(); });
    c.strokeStyle = '#d67f3b'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 104, FLOOR - 1); c.lineTo(x + 118, FLOOR - 1); c.stroke(); oval(c, x + 104, FLOOR - 50, 9, 6, '#ee7d5b88');
    c.strokeStyle = '#7d3d22'; c.lineWidth = 3.5; c.beginPath(); if (f > 0.25) c.arc(x + 122 - f * 8, FLOOR - 40, 6, 0, TAU); else c.arc(x + 118, FLOOR - 52, 11, 0.5, 1.9); c.stroke();
    E.forEach(([ex, ey]) => { paper(c, () => oval(c, ex, ey, 18, 18, S.blink > 0.5 ? '#ffe27a' : PAPER), 3); c.strokeStyle = '#ffc928'; c.lineWidth = 4; c.beginPath(); c.arc(ex, ey, 16, 0, TAU); c.stroke(); if (S.blink > 0.25) { c.strokeStyle = INK; c.lineWidth = 3.5; c.beginPath(); c.moveTo(ex - 8, ey - 5); c.lineTo(ex + 1, ey); c.lineTo(ex - 8, ey + 5); c.stroke(); } else { const a = Math.atan2(S.aim[1] - ey, S.aim[0] - ex); oval(c, ex + Math.cos(a) * 5, ey + Math.sin(a) * 5, 7, 7, INK); oval(c, ex + Math.cos(a) * 5 - 2, ey + Math.sin(a) * 5 - 3, 2.2, 2.2, '#fff'); } });
    const a = S.ping.armor || 0; c.translate(x - 12 + a * 2.5 * Math.sin(S.t * 90), FLOOR - 92); c.rotate(step * 0.008); c.drawImage(cutouts().shell, -95, -95, 190, 190); if (a > 0) { c.globalAlpha = a * 0.35; oval(c, 0, 0, 79, 77, '#fff'); } c.restore();
  }
  // Shape tells the kind too, so the color is never alone.
  function marker(c, x, y, kind, u) {
    const open = 1 - Math.pow(1 - u, 3), look = KINDS[kind]; c.save(); c.translate(x, y); c.globalAlpha = 1 - u * u; c.lineCap = 'round';
    const both = (paint) => { c.strokeStyle = INK; c.lineWidth = 9; paint(); c.stroke(); c.strokeStyle = look.color; c.lineWidth = 4.5; paint(); c.stroke(); };
    if (kind === 'normal') { const r = 9 + open * 5; both(() => { c.beginPath(); for (let i = 0; i < 4; i++) { const a = TAU / 8 + i * TAU / 4; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + 10), Math.sin(a) * (r + 10)); } }); }
    if (kind === 'weak') { const r = 13 + open * 9; both(() => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = TAU / 16 + i * TAU / 8; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + 14), Math.sin(a) * (r + 14)); } }); }
    if (kind === 'armor') { const s = 17 + open * 3; c.lineJoin = 'round'; both(() => { c.beginPath(); c.moveTo(-s, -s); c.lineTo(s, -s); c.quadraticCurveTo(s, s * 0.7, 0, s * 1.25); c.quadraticCurveTo(-s, s * 0.7, -s, -s); }); }
    if (kind === 'immune') { const r = 19 + open * 2; both(() => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.moveTo(-r * 0.7, -r * 0.7); c.lineTo(r * 0.7, r * 0.7); }); }
    c.restore();
  }
  function number(c, n) {
    const look = n.told ? KINDS[n.kind] : PLAIN, wait = n.sum ? BURST : 0.35, u = clamp((n.age - wait) / GONE, 0, 1), rise = n.sum ? u * 26 : clamp(n.age / (wait + GONE), 0, 1) * 44, s = 1 + n.pop * 0.32, size = look.size * (n.sum ? 1.15 : 0.85);
    c.save(); c.translate(n.x, n.y - rise); c.scale(s, s); c.globalAlpha = 1 - u; c.font = U.font(size, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const words = n.told && n.kind === 'immune' ? 'No effect' : String(n.total), icon = n.told && n.kind !== 'normal' && n.kind !== 'immune', dx = icon ? size * 0.35 : 0;
    c.strokeStyle = INK; c.lineWidth = 7; c.strokeText(words, dx, 0); c.fillStyle = look.color; c.fillText(words, dx, 0);
    if (icon) { const ix = dx - c.measureText(words).width / 2 - size * 0.5, q = size * 0.32; c.beginPath(); if (n.kind === 'weak') for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, r = i % 2 ? q * 0.5 : q * 1.15; c.lineTo(ix + Math.cos(a) * r, Math.sin(a) * r); } else { c.moveTo(ix - q, -q); c.lineTo(ix + q, -q); c.quadraticCurveTo(ix + q, q * 0.7, ix, q * 1.2); c.quadraticCurveTo(ix - q, q * 0.7, ix - q, -q); } c.closePath(); c.lineWidth = 6; c.stroke(); c.fill(); }
    c.restore();
  }
  function gun(c, S) {
    const [x, y] = S.aim, a = Math.atan2(y - GUN[1], x - GUN[0]); c.save(); c.translate(...GUN); c.rotate(a + Math.PI / 2); c.translate(0, S.kick * 9); paper(c, () => { c.beginPath(); c.moveTo(-13, 10); c.lineTo(-10, -66); c.lineTo(10, -66); c.lineTo(13, 10); c.fillStyle = '#3c8f4a'; c.fill(); }); c.fillStyle = '#a5dc6a'; c.beginPath(); c.roundRect(-15, -76, 30, 13, 5); c.fill(); c.fillRect(-7, -58, 4, 56); oval(c, 0, -76, 11, 3.5, '#1d4c2c'); paper(c, () => { oval(c, -22, -12, 20, 9, '#5db053', 0.6); oval(c, 22, -12, 20, 9, '#5db053', -0.6); }, 3); c.restore();
  }

  define('damage-numbers-and-hit-markers', {
    h: H,
    hint: 'Shoot the shell, the eyes, the skin and the stone gnome. Then turn off the different feedback and try to tell which shots were worth it.',
    play: { controls: 'aim with the pointer and hold to shoot', tap: 'steer' },
    params: [
      { k: 'tell', label: 'Tell each kind of hit apart', type: 'bool', v: true },
      { k: 'numbers', label: 'Numbers', type: 'select', options: ['Added up', 'Every hit', 'None'], v: 'Added up' },
      { k: 'rate', label: 'Shots per second', min: 2, max: 24, step: 1, v: 11, unit: '' },
      { k: 'sound', label: 'Hit sounds while you play', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, walk: 0, aim: [320, 200], step: 0, left: SHOW[0][1], cool: 0, kick: 0, peas: [], live: [], bits: [], ping: {}, mark: null, flinch: 0, blink: 0, heard: -1 }),
    update,
    draw(ctx, S) {
      const A = cutouts(); ctx.drawImage(A.garden, 0, 0, W, H); drawSnail(ctx, S);
      oval(ctx, GNOME, FLOOR + 5, 40, 7, '#1f4a2c44'); ctx.drawImage(A.gnome, GNOME - 50, FLOOR - 136, 100, 150);
      for (const p of S.peas) { const u = p.t, x = lerp(GUN[0] + (p.from - GUN[0]) * 0.18, p.x, u), y = lerp(GUN[1] - 70, p.y, u), r = lerp(11, 5, u); oval(ctx, x, y, r + 1.5, r + 1.5, '#2c6b34'); oval(ctx, x, y, r, r, '#a5dc6a'); oval(ctx, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.3, '#e9ffc0'); }
      for (const b of S.bits) { ctx.globalAlpha = clamp(b.life / b.max, 0, 1); oval(ctx, b.x, b.y, b.r, b.r, b.color); } ctx.globalAlpha = 1;
      gun(ctx, S);
      const [x, y] = S.aim; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.stroke(); ctx.strokeStyle = PAPER; ctx.lineWidth = 2.5; ctx.stroke(); oval(ctx, x, y, 2, 2, PAPER);
      if (S.mark) marker(ctx, x, y, S.mark.kind, clamp(S.mark.t / 0.18, 0, 1));
      for (const n of S.live) if (n.age != null) number(ctx, n);
      ctx.lineCap = 'butt'; ctx.textBaseline = 'alphabetic';
    },
  });
})();
