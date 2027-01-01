// A mouse fights a kettle on a dinner table. The eye follows the fight and sees sharply only near the point it looks
// at, so the same health bar gets missed in a corner and noticed beside the mouse. Every part of the HUD can be dragged.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, VIEW = 344, FOOT = 40, H = VIEW + FOOT, TAU = Math.PI * 2;
  const TABLE = 236, FLOOR = 276, KETTLE = 424, MOUSE = 262, SHARP = 84, LOW = 15, NEED = 0.3;
  const INK = '#2a1a2e', CREAM = '#fff3d8', RED = '#f0485a', GREEN = '#8fe08a', MISS = '#ff8fa8';
  const PLACES = ['In the corners', 'By the fight', 'Your own'];
  const SIZE = { health: [132, 30], tea: [66, 36], goal: [134, 30], coins: [84, 30] };
  const CORNER = { health: [102, 314], tea: [575, 312], goal: [103, 31], coins: [566, 31] };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const rr = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const oval = (c, x, y, rx, ry, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fillStyle = fill; c.fill(); };
  const sheet = (w, h) => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q; };

  let room = null;
  function kitchen() {
    if (room) return room;
    room = sheet(W * 2, VIEW * 2); const c = room.getContext('2d'); c.scale(2, 2);
    const wall = c.createLinearGradient(0, 0, 0, TABLE); wall.addColorStop(0, '#243a5e'); wall.addColorStop(1, '#4d6a8c'); c.fillStyle = wall; c.fillRect(0, 0, W, VIEW);
    for (let y = 0; y < TABLE; y += 30) for (let x = (y / 30 % 2) * 24 - 24; x < W; x += 48) rr(c, x + 1.5, y + 1.5, 45, 27, 3, `rgba(255,255,255,${0.025 + 0.05 * U.hash(x, y)})`);
    rr(c, 244, 26, 152, 128, 8, '#e5d0a6'); const sky = c.createLinearGradient(0, 30, 0, 150); sky.addColorStop(0, '#14204a'); sky.addColorStop(1, '#5a5c9c'); rr(c, 253, 35, 134, 110, 4, sky); oval(c, 354, 66, 17, 17, '#fff0c0'); oval(c, 347, 61, 15, 15, '#1d2853');
    for (let i = 0; i < 16; i++) oval(c, 260 + U.hash(i, 1) * 120, 42 + U.hash(i, 2) * 80, 1.1, 1.1, '#fff'); rr(c, 317, 35, 6, 110, 0, '#e5d0a6'); rr(c, 253, 86, 134, 6, 0, '#e5d0a6'); rr(c, 234, 150, 172, 10, 4, '#f5e5c0');
    const lamp = c.createRadialGradient(330, 190, 10, 330, 190, 330); lamp.addColorStop(0, '#ffcf8066'); lamp.addColorStop(1, '#ffcf8000'); c.fillStyle = lamp; c.fillRect(0, 0, W, VIEW);
    // things at the back of the table
    rr(c, 70, 138, 58, 102, 10, '#a8d4d655'); rr(c, 74, 176, 50, 62, 8, '#e39a45'); rr(c, 66, 130, 66, 14, 4, '#c8573f'); rr(c, 76, 190, 46, 30, 3, CREAM); oval(c, 99, 205, 9, 8, '#e39a45');
    oval(c, 552, 212, 34, 32, '#d85b45'); oval(c, 540, 200, 8, 11, '#ffffff44', 0.5); rr(c, 550, 172, 4, 14, 2, '#5b3a2c'); oval(c, 563, 174, 11, 5, '#6fae54', -0.4);
    // gingham cloth in perspective
    c.fillStyle = '#f6ead2'; c.fillRect(0, TABLE, W, VIEW - TABLE);
    const vx = 320, vy = TABLE - 170, at = (i, y) => vx + i * 40 * (y - vy) / 170;
    for (let i = -14; i < 14; i += 2) { c.beginPath(); c.moveTo(at(i, TABLE), TABLE); c.lineTo(at(i + 1, TABLE), TABLE); c.lineTo(at(i + 1, VIEW), VIEW); c.lineTo(at(i, VIEW), VIEW); c.fillStyle = '#d9556255'; c.fill(); }
    for (let k = 0, y = TABLE; y < VIEW; k++) { const tall = 11 + k * 3.2; if (k % 2) { c.fillStyle = '#d9556255'; c.fillRect(0, y, W, tall); } y += tall; }
    const edge = c.createLinearGradient(0, TABLE, 0, TABLE + 26); edge.addColorStop(0, '#2a1a2e66'); edge.addColorStop(1, '#2a1a2e00'); c.fillStyle = edge; c.fillRect(0, TABLE, W, 26);
    return room;
  }

  // ---------------------------------------------------------------- the fight
  // One swing of the kettle: lean back, slam, rest. The mouse answers after it.
  const SWING = 2.1, HIT = 0.95, STAB = 1.55;
  function newRound(S) { S.hp = 42; S.clock = 0.1; S.did = 0; S.low = false; S.seen = 0; S.found = false; S.drink = 0; S.flat = 0; S.ending = 0; S.round++; }
  const lean = (S) => { const t = S.clock; if (S.flat || S.drink > 0) return 0; return t < 0.7 ? -ease(t / 0.7) : t < HIT ? lerp(-1, 1.25, ease((t - 0.7) / (HIT - 0.7))) : 1.25 * (1 - ease((t - HIT) / 0.45)); };
  const stab = (S) => (S.flat || S.drink > 0 ? 0 : Math.max(0, 1 - Math.abs(S.clock - STAB) / 0.22));
  const mouseAt = (S) => [MOUSE - S.push * 30 + stab(S) * 62, FLOOR - Math.sin(Math.min(1, S.push) * Math.PI) * 14];

  function home(S, k, place, now) {
    if (place === 1 && k === 'health') { const [x, y] = mouseAt(S); return [x - 4, y - 104]; }
    if (place === 1 && k === 'tea') { const [x] = mouseAt(S); return [x - 84, FLOOR - 42]; }
    return CORNER[k];
  }

  function update(S, dt, P, I) {
    S.t += dt; S.clock += dt;
    if (S.place0 !== P.place) { S.place0 = P.place; S.mine = {}; if (P.place !== 'Both in turn') S.place = P.place === PLACES[0] ? 0 : 1; }
    // drag
    const { mouse } = I;
    if (mouse.clicked) { let best = null, far = 1e9; for (const k in SIZE) { const [x, y] = S.at[k], [w, h] = SIZE[k], dx = Math.max(0, Math.abs(mouse.x - x) - w / 2), dy = Math.max(0, Math.abs(mouse.y - y) - h / 2), d = Math.hypot(dx, dy); if (d < 18 && d < far) { far = d; best = k; } } if (best) S.grab = { k: best, dx: S.at[best][0] - mouse.x, dy: S.at[best][1] - mouse.y }; }
    if (!mouse.down) S.grab = null;
    if (S.grab) { const { k, dx, dy } = S.grab, [w, h] = SIZE[k]; S.mine[k] = [clamp(mouse.x + dx, w / 2 + 6, W - w / 2 - 6), clamp(mouse.y + dy, h / 2 + 6, VIEW - h / 2 - 6)]; S.until[k] = S.t + 3; }
    const group = S.mine.health ? 2 : S.place;
    for (const k in SIZE) { const goal = S.mine[k] || home(S, k, S.place), fast = S.grab?.k === k ? 60 : 11; S.at[k] = [toward(S.at[k][0], goal[0], fast, dt), toward(S.at[k][1], goal[1], fast, dt)]; }
    // the fight
    S.push = Math.max(0, S.push - dt * 2.4); S.shake = Math.max(0, S.shake - dt * 3.5); S.bump = Math.max(0, S.bump - dt * 4);
    if (S.drink > 0) { S.drink -= dt; if (S.drink < 0.45) S.hp = Math.min(100, S.hp + dt * 190); if (S.drink <= 0) { S.ending = 0.9; S.drink = 0; } }
    else if (S.ending > 0) { S.ending -= dt; if (S.ending <= 0) { if (P.place === 'Both in turn' && !S.mine.health) S.place = 1 - S.place; newRound(S); } }
    else if (S.flat) { S.flat += dt; if (S.flat > 1.3) { S.flat = 1.3; S.ending = 0.5; } }
    else {
      if (S.did === 0 && S.clock >= HIT) { S.did = 1; S.hp = Math.max(0, S.hp - 30); S.until.health = S.t + 4; S.push = 1; S.shake = 1; U.fx.add(S.bits, mouseAt(S)[0] + 14, FLOOR - 40, 16, { speed: 210, life: 0.5, color: '#fff3b0', r: 4 });
        if (S.hp <= 0) { S.flat = 0.001; S.score[S.lowIn].push(0); } else if (S.hp <= LOW) { S.low = true; S.lowIn = group; S.seen = 0; } }
      if (S.did === 1 && S.clock >= STAB) { S.did = 2; S.bump = 1; S.coins += 5; S.until.coins = S.t + 1.6; U.fx.add(S.bits, KETTLE - 52, FLOOR - 50, 10, { speed: 170, life: 0.45, color: '#ffd45e', r: 4 }); }
      if (S.clock > SWING) { S.clock -= SWING; S.did = 0; }
    }
    // where the eye goes: to whatever moves most in the fight
    const [mx, my] = mouseAt(S), l = lean(S), t = S.clock, look = S.flat || S.drink > 0 ? [mx, my - 36] : t < 0.7 ? [KETTLE - 50, FLOOR - 92] : t < 1.35 ? [mx + 20, my - 46] : t < 1.8 ? [KETTLE - 70, FLOOR - 52] : [MOUSE + 70, FLOOR - 62];
    S.eye = [toward(S.eye[0], look[0], 11, dt), toward(S.eye[1], look[1], 11, dt)];
    // Low health counts as noticed once the bar has been near the sharp spot for NEED seconds.
    if (S.low && !S.flat && !S.found) { S.lowIn = group; const [x, y] = S.at.health, dx = Math.max(0, Math.abs(S.eye[0] - x) - SIZE.health[0] * 0.3), near = Math.hypot(dx, S.eye[1] - y) < SHARP; if (near) S.seen += dt; if (S.seen > NEED && S.clock > STAB + 0.2) { S.found = true; S.low = false; S.score[S.lowIn].push(1); S.drink = 1; S.until.tea = S.t + 2; } }
    if (S.flat) S.low = false;
    for (const q of S.score) if (q.length > 6) q.shift();
    // what has nothing to say fades: quick in, slow out
    for (const k in SIZE) { const need = !P.fade || S.t < S.until[k] || (k === 'health' && S.hp <= 45) || (k === 'tea' && S.hp <= LOW) || S.grab?.k === k || (mouse.inside && !I.auto && Math.abs(mouse.x - S.at[k][0]) < 60 && Math.abs(mouse.y - S.at[k][1]) < 30); S.alpha[k] = clamp(S.alpha[k] + (need ? dt / 0.1 : -dt / 0.8), 0, 1); }
    U.fx.step(S.bits, dt); for (const p of S.steam) { p.y -= 34 * dt; p.x += Math.sin(S.t * 2 + p.s) * 10 * dt; p.life -= dt; } if (S.steam.length < 16 && Math.random() < dt * 8) S.steam.push({ x: KETTLE - 74 + lean(S) * -24, y: FLOOR - 92, s: Math.random() * 9, life: 1.3 }); S.steam = S.steam.filter((p) => p.life > 0);
  }

  // ---------------------------------------------------------------- the picture
  function kettle(c, S) {
    const l = lean(S), b = S.bump; oval(c, KETTLE, FLOOR + 6, 74, 11, '#2a1a2e44');
    c.save(); c.translate(KETTLE - Math.max(0, l) * 56 + b * 12, FLOOR + 4 - Math.max(0, l) * 5); c.rotate(-l * 0.24 + b * 0.1); c.scale(1 + b * 0.08, 1 - b * 0.08);
    c.strokeStyle = '#33263a'; c.lineWidth = 11; c.lineCap = 'round'; c.beginPath(); c.arc(4, -98, 42, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); c.strokeStyle = '#6b4a4a'; c.lineWidth = 4; c.stroke();
    const spout = c.createLinearGradient(-90, 0, -40, 0); spout.addColorStop(0, '#e2703f'); spout.addColorStop(1, '#b8442f'); c.beginPath(); c.moveTo(-46, -30); c.quadraticCurveTo(-76, -44, -84, -90); c.lineTo(-64, -94); c.quadraticCurveTo(-58, -66, -36, -68); c.fillStyle = spout; c.fill(); oval(c, -74, -92, 11, 5, '#5a2230', -0.2);
    const metal = c.createRadialGradient(-22, -78, 6, 0, -44, 82); metal.addColorStop(0, '#ffc07e'); metal.addColorStop(0.35, '#ee7a42'); metal.addColorStop(1, '#a33426'); c.beginPath(); c.moveTo(-54, -4); c.quadraticCurveTo(-74, -62, -38, -94); c.lineTo(40, -94); c.quadraticCurveTo(76, -62, 56, -4); c.quadraticCurveTo(0, 8, -54, -4); c.fillStyle = metal; c.fill();
    rr(c, -42, -102, 86, 11, 5, '#8d2c27'); oval(c, 1, -109, 9, 9, '#f6c65c'); rr(c, -54, -12, 110, 8, 4, '#7a2425');
    const mad = l < -0.1 ? 1 : 0.5; for (const s of [-1, 1]) { const x = -16 + s * 18; oval(c, x, -56, 11, 13, CREAM); oval(c, x - 4, -54, 5, 6.5, INK); c.strokeStyle = '#5a1d22'; c.lineWidth = 6; c.beginPath(); c.moveTo(x - 12, -72 + (s < 0 ? -4 : 6) * mad); c.lineTo(x + 12, -72 + (s < 0 ? 6 : -4) * mad); c.stroke(); }
    c.beginPath(); c.moveTo(-36, -28); c.quadraticCurveTo(-16, -40 - mad * 4, 6, -28); c.quadraticCurveTo(-16, -18 + mad * 5, -36, -28); c.fillStyle = '#5a1d22'; c.fill(); for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-30 + i * 8, -31); c.lineTo(-23 + i * 8, -32); c.lineTo(-26 + i * 8, -25); c.fillStyle = CREAM; c.fill(); }
    c.restore();
  }
  function mouse(c, S) {
    const [x, y] = mouseAt(S), flat = S.flat ? ease(S.flat * 4) : 0, weak = S.hp <= LOW && !S.flat, st = stab(S), bob = Math.sin(S.t * (weak ? 9 : 4)) * 1.5;
    oval(c, x, FLOOR + 5, 32, 7, '#2a1a2e44'); c.save(); c.translate(x, y + 4); c.rotate(-flat * 1.45 - S.push * 0.3 + st * 0.16);
    c.strokeStyle = '#d98f95'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-16, -8); c.quadraticCurveTo(-42, -4, -44, -24 + bob * 2); c.stroke();
    for (const s of [-9, 9]) oval(c, s, -3, 10, 5, '#d98f95'); oval(c, 0, -22, 21, 21, '#8d8fa6'); oval(c, 4, -18, 13, 15, '#d9d7e2');
    c.beginPath(); c.moveTo(-16, -36); c.lineTo(14, -38); c.lineTo(-6 + bob, -2); c.lineTo(-34 + bob, -8); c.fillStyle = '#3e9a8e'; c.fill();
    c.save(); c.translate(0, -46 + bob); for (const s of [-1, 1]) { oval(c, s * 17 - 2, -17, 13, 13, '#8d8fa6'); oval(c, s * 17 - 2, -16, 8, 8, '#eeb0b4'); } oval(c, 0, 0, 22, 19, '#a3a5bb'); oval(c, 14, 6, 13, 9, '#c9c8d8'); oval(c, 26, 4, 4, 3.5, '#e77d86');
    if (S.flat || S.push > 0.55) { c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(3, -7); c.lineTo(10, 0); c.moveTo(10, -7); c.lineTo(3, 0); c.stroke(); } else { oval(c, 7, -4, 4, 5, INK); oval(c, 8.5, -6, 1.4, 1.6, '#fff'); }
    c.restore();
    c.save(); c.translate(16 + st * 12, -24); c.rotate(-0.5 + st * 0.6 + (weak ? 0.5 : 0)); rr(c, 0, -2, 52, 4, 2, '#eef3f6'); oval(c, 4, 0, 5, 8, '#f0c04e'); c.restore(); oval(c, 17 + st * 12, -24, 6, 6, '#a3a5bb');
    if (S.drink > 0) cup(c, 27, -44, 0.9); c.restore();
    if (weak) for (let i = 0; i < 2; i++) { const u = (S.t * 1.1 + i / 2) % 1; c.globalAlpha = 1 - u; oval(c, x - 24 - u * 12, y - 62 + u * u * 30, 3, 5, '#c5ecff'); c.globalAlpha = 1; }
  }
  function cup(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = CREAM; c.lineWidth = 3; c.beginPath(); c.arc(9, 0, 5, -1.4, 1.4); c.stroke(); c.beginPath(); c.moveTo(-10, -8); c.lineTo(10, -8); c.quadraticCurveTo(8, 9, 0, 9); c.quadraticCurveTo(-8, 9, -10, -8); c.fillStyle = CREAM; c.fill(); oval(c, 0, -8, 10, 3, '#7ac27a'); c.restore(); }

  function widget(c, k, S) {
    const [x, y] = S.at[k], [w, h] = SIZE[k], low = S.hp <= LOW; if (S.alpha[k] <= 0) return;
    c.save(); c.globalAlpha = S.alpha[k]; c.translate(x, y); if (S.grab?.k === k) c.scale(1.08, 1.08); else if (k === 'health' && low && !S.flat) { const q = 1 + 0.05 * Math.sin(S.t * 12); c.scale(q, q); }
    rr(c, -w / 2, -h / 2, w, h, h / 2, '#2a1a2eee'); c.strokeStyle = k === 'health' && low ? '#ffb0a0' : '#ffffff40'; c.lineWidth = 2; c.stroke();
    c.textBaseline = 'alphabetic';
    if (k === 'health') { c.fillStyle = RED; c.beginPath(); c.moveTo(-50, 9); c.bezierCurveTo(-66, -2, -57, -13, -50, -5); c.bezierCurveTo(-43, -13, -34, -2, -50, 9); c.fill(); rr(c, -34, -7, 90, 14, 7, '#5b3550'); if (S.hp > 0) { c.save(); c.beginPath(); c.roundRect(-34, -7, 90, 14, 7); c.clip(); c.fillStyle = low ? '#ff5a3c' : '#6fd08a'; c.fillRect(-34, -7, 90 * S.hp / 100, 14); c.fillStyle = '#ffffff55'; c.fillRect(-34, -5, 90 * S.hp / 100, 3); c.restore(); } }
    if (k === 'tea') { cup(c, -14, 1, 0.95); U.text(c, 'Tea', 2, 5, CREAM, 13); }
    if (k === 'goal') { rr(c, -56, -9, 3, 19, 1, CREAM); c.beginPath(); c.moveTo(-53, -9); c.lineTo(-38, -4); c.lineTo(-53, 1); c.fillStyle = '#f0c04e'; c.fill(); U.text(c, 'Find the cheese', -32, 5, CREAM, 12); }
    if (k === 'coins') { oval(c, -24, 0, 9, 9, '#c98a25'); oval(c, -25, -1, 7.5, 7.5, '#ffd45e'); U.text(c, String(S.coins), -8, 5, CREAM, 14); }
    c.restore();
  }
  function scene(c, S) {
    c.save(); c.beginPath(); c.rect(0, 0, W, VIEW); c.clip(); const q = S.shake * 5; c.drawImage(kitchen(), 0, 0, W, VIEW);
    c.save(); c.translate(Math.sin(S.t * 80) * q, Math.cos(S.t * 67) * q * 0.6); kettle(c, S); mouse(c, S);
    for (const p of S.steam) { c.globalAlpha = Math.min(0.4, p.life * 0.4); oval(c, p.x, p.y, 18 - p.life * 8, 16 - p.life * 7, '#fff'); } c.globalAlpha = 1;
    for (const b of S.bits) { c.globalAlpha = clamp(b.life / b.max, 0, 1); oval(c, b.x, b.y, b.r, b.r, b.color); } c.globalAlpha = 1; c.restore();
    for (const k in SIZE) widget(c, k, S); c.restore();
  }
  // Blur without canvas filters, which Safari lacks: draw it small, then large again, with a hole where the eye looks.
  let small, tiny, veil;
  function blur(ctx, S) {
    small ||= sheet(160, 86); tiny ||= sheet(80, 43); veil ||= sheet(W, VIEW);
    const a = small.getContext('2d'), b = tiny.getContext('2d'), v = veil.getContext('2d'); a.setTransform(1, 0, 0, 1, 0, 0); a.scale(160 / W, 86 / VIEW); scene(a, S); b.imageSmoothingQuality = v.imageSmoothingQuality = 'high'; b.drawImage(small, 0, 0, 80, 43);
    v.globalCompositeOperation = 'source-over'; v.globalAlpha = 1; v.drawImage(tiny, 0, 0, W, VIEW); v.globalAlpha = 0.5; for (const [x, y] of [[-4, 0], [4, 0], [0, 4]]) { v.globalAlpha *= 0.75; v.drawImage(tiny, x, y, W, VIEW); } v.globalAlpha = 1; v.fillStyle = '#16122a59'; v.fillRect(0, 0, W, VIEW);
    v.globalCompositeOperation = 'destination-out'; const [x, y] = S.eye, g = v.createRadialGradient(x, y, SHARP * 0.72, x, y, SHARP * 1.3); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000'); v.fillStyle = g; v.fillRect(0, 0, W, VIEW);
    ctx.drawImage(veil, 0, 0, W, VIEW);
    ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 7]); ctx.beginPath(); ctx.arc(x, y, SHARP, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }

  define('hud-design', {
    h: H, fidelity: 'model', modelNote: 'One point of view follows the fight by a fixed rule, and low health counts as noticed when the bar stays near it for 0.3 seconds. Real eyes jump, glance aside and also catch movement at the edge.',
    hint: 'The bright circle is what the eye sees sharply. Drag the health bar around and see where low health gets noticed in time for a cup of tea.',
    tip: 'Drag any part of the HUD',
    params: [
      { k: 'place', label: 'Health and tea', type: 'select', options: ['Both in turn', PLACES[0], PLACES[1]], v: 'Both in turn' },
      { k: 'fade', label: 'Hide what can wait', type: 'bool', v: false },
      { k: 'eye', label: 'Show what the eye sees', type: 'bool', v: true },
    ],
    init: (P) => { const S = { t: 0, place0: P.place, place: P.place === PLACES[1] ? 1 : 0, mine: {}, at: {}, alpha: {}, until: {}, grab: null, round: 0, push: 0, shake: 0, bump: 0, coins: 40, eye: [340, 200], lowIn: 0, score: [[], [], []], bits: [], steam: [] }; newRound(S); for (const k in SIZE) { S.at[k] = home(S, k, S.place).slice(); S.alpha[k] = 1; S.until[k] = 2; } return S; },
    update,
    draw(ctx, S, P) {
      scene(ctx, S); if (P.eye) blur(ctx, S);
      if (S.drink > 0 || S.flat) { const [x] = mouseAt(S), good = S.drink > 0; rr(ctx, x - 48, FLOOR + 22, 96, 26, 13, good ? GREEN : MISS); U.text(ctx, good ? 'Noticed!' : 'Missed it', x, FLOOR + 40, INK, 13, 'center'); }
      ctx.fillStyle = INK; ctx.fillRect(0, VIEW, W, FOOT); const now = S.mine.health ? 2 : S.place;
      PLACES.forEach((name, i) => { const x = 14 + i * 212, list = S.score[i]; if (i === now) rr(ctx, x - 6, VIEW + 6, 200, FOOT - 12, 9, '#4a3350'); U.text(ctx, U.phone ? ['Corners', 'By fight', 'Yours'][i] : name, x + 4, VIEW + 25, i === now ? CREAM : '#a995ae', 12);
        for (let k = 0; k < 6; k++) { const dx = x + 110 + k * 14, good = list[k]; if (good == null) oval(ctx, dx, VIEW + 20, 2, 2, '#7a6380'); else { ctx.strokeStyle = good ? GREEN : MISS; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); if (good) { ctx.moveTo(dx - 4, VIEW + 20); ctx.lineTo(dx - 1, VIEW + 24); ctx.lineTo(dx + 5, VIEW + 16); } else { ctx.moveTo(dx - 4, VIEW + 16); ctx.lineTo(dx + 4, VIEW + 24); ctx.moveTo(dx + 4, VIEW + 16); ctx.lineTo(dx - 4, VIEW + 24); } ctx.stroke(); } } });
      ctx.lineCap = 'butt';
    },
  });
})();
