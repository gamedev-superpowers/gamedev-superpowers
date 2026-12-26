// Skill ratings and matchmaking: quick-draw duels in a woodblock print. Whoever taps first after the signal wins, and a
// rating system watches. The mountain is what it believes about you: its peak stands at the likeliest rank, and it is
// wide while the system is unsure. It learns only who won, never how fast you were.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U;
  const W = U.W, VIEW = 470, PANEL = 104, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const INK = '#15213b', PAPER = '#f3e7cd', CREAM = '#fff8e6', RED = '#d63f2a', OCHRE = '#dca545', SOFT = '#6d6656';

  // ---------------------------------------------------------------- the rating: TrueSkill for one winner and one loser
  const MU = 25, SIGMA = MU / 3, BETA = SIGMA / 2, TAU2 = (SIGMA / 100) ** 2, TOP = 50;
  const pdf = (x) => Math.exp(-x * x / 2) / Math.sqrt(TAU);
  function cdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = pdf(x) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - d : d; }
  // The rivals have fought for years, so their ranks are certain and only yours moves.
  function learn(you, rival, won) {
    const s2 = you.sigma ** 2 + TAU2, c = Math.sqrt(2 * BETA * BETA + s2), t = (won ? 1 : -1) * (you.mu - rival) / c, v = pdf(t) / Math.max(1e-6, cdf(t)), w = v * (v + t);
    return { mu: clamp(you.mu + (won ? 1 : -1) * s2 / c * v, 1, TOP - 1), sigma: Math.sqrt(s2 * (1 - s2 / (c * c) * w)) };
  }
  const chance = (you, rival) => cdf((you.mu - rival) / Math.sqrt(2 * BETA * BETA + you.sigma ** 2));
  // One rank is 8.4 ms of reaction time, so that the scatter of a person's reactions matches BETA.
  const PACE = 8.4, msOf = (rank) => 505 - rank * PACE, rankOf = (ms) => clamp((505 - ms) / PACE, 0, TOP);
  const bell = (random) => { let s = -6; for (let k = 0; k < 12; k++) s += random(); return s; };

  const KINDS = ['Turtle', 'Toad', 'Badger', 'Rabbit', 'Monkey', 'Fox', 'Hawk'], BAND = TOP / KINDS.length;
  const kindOf = (rank) => clamp(Math.floor(rank / BAND), 0, KINDS.length - 1);
  const an = (rank) => `a ${KINDS[kindOf(rank)].toLowerCase()}`;
  const LEFT = 34, SPAN = W - LEFT * 2, X = (rank) => LEFT + rank / TOP * SPAN;

  // ---------------------------------------------------------------- paper and wood
  const cache = {};
  function sheet(name, ctx, w, h, paint) {
    const d = Math.min(3, ctx.getTransform().a || 1), key = `${name}:${w}:${h}`, pw = Math.round(w * d), ph = Math.round(h * d);
    if (!cache[key] || cache[key].width !== pw) { const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; const c = cv.getContext('2d'); c.scale(pw / w, ph / h); paint(c, w, h); cache[key] = cv; }
    return cache[key];
  }
  function grain(c, w, h) {
    const random = U.rng(11); c.lineWidth = 0.8;
    for (let y = -10; y < h + 10; y += 2.6) { c.strokeStyle = `rgba(30,24,40,${0.03 + random() * 0.07})`; c.beginPath(); for (let x = 0; x <= w; x += 16) { const knot = 13 * Math.exp(-(((x - w * 0.3) / 90) ** 2) - ((y - h * 0.35) / 30) ** 2) * Math.sign(y - h * 0.35) + 10 * Math.exp(-(((x - w * 0.8) / 120) ** 2) - ((y - h * 0.62) / 26) ** 2) * Math.sign(y - h * 0.62); c.lineTo(x, y + knot + U.noise1(x * 0.006 + y * 0.02, 4) * 6); } c.stroke(); }
    for (let k = 0; k < w * h / 60; k++) { c.fillStyle = random() < 0.5 ? 'rgba(255,250,235,0.10)' : 'rgba(40,30,20,0.05)'; c.fillRect(random() * w, random() * h, 0.6 + random() * 2.4, 0.7); }
  }
  function sky(c, w, h) {
    const g = c.createLinearGradient(0, 0, 0, BASE); for (const [at, tint] of [[0, '#143259'], [0.16, '#25598c'], [0.40, '#7fb0b8'], [0.66, '#e6d9b4'], [0.86, '#f2b98a'], [1, '#ee9a70']]) g.addColorStop(at, tint);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  function ground(c, w, h) {
    const g = c.createLinearGradient(0, SHORE, 0, h); for (const [at, tint] of [[0, '#c9a14e'], [0.35, '#a9853d'], [1, '#54502f']]) g.addColorStop(at, tint);
    c.fillStyle = g; c.beginPath(); c.moveTo(0, SHORE + 6); for (let x = 0; x <= w; x += 20) c.lineTo(x, SHORE + 3 + Math.sin(x * 0.017) * 3); c.lineTo(w, h); c.lineTo(0, h); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); for (let x = 0; x <= w; x += 20) c.lineTo(x, SHORE + 3 + Math.sin(x * 0.017) * 3); c.stroke();
    const random = U.rng(5); for (let k = 0; k < 220; k++) { const x = random() * w, y = SHORE + 14 + random() * (h - SHORE), l = 4 + random() * 9; c.strokeStyle = random() < 0.5 ? 'rgba(60,50,24,0.5)' : 'rgba(255,232,160,0.45)'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 1, y - l * 0.6, x + 3 + random() * 4, y - l); c.stroke(); }
  }

  // ---------------------------------------------------------------- the mountain
  const BASE = 288, SHORE = 320, ROCK = 1180;
  const highOf = (sigma) => ROCK * 0.39894 / sigma;
  function ridge(c, you, stretch = 1) { const tall = highOf(you.sigma) * stretch; c.beginPath(); c.moveTo(-20, BASE + 14); for (let x = -20; x <= W + 20; x += 3) { const z = ((x - LEFT) / SPAN * TOP - you.mu) / you.sigma, rough = Math.abs(z) < 3 ? U.noise1(x * 0.11, 8) * 1.6 : 0; c.lineTo(x, BASE + 6 - tall * Math.exp(-z * z / 2) + rough); } c.lineTo(W + 20, BASE + 14); c.closePath(); }
  function mountain(c, you, shake) {
    const tall = highOf(you.sigma), top = BASE + 6 - tall, px = X(you.mu), wide = you.sigma / TOP * SPAN;
    c.save(); c.translate(shake, 0); ridge(c, you); c.save(); c.clip();
    const g = c.createLinearGradient(0, top, 0, BASE + 6); for (const [at, tint] of [[0, '#17365f'], [0.45, '#2a6090'], [0.8, '#6f9ba0'], [1, '#d8cfa9']]) g.addColorStop(at, tint);
    c.fillStyle = g; c.fillRect(-20, top - 4, W + 40, tall + 20);
    // ridges run from the peak to the foot
    for (let k = -7; k <= 7; k++) {
      const f = (k + (U.hash(k, 2) - 0.5) * 0.5) / 7.6; c.strokeStyle = k < 1 ? 'rgba(16,28,56,0.55)' : 'rgba(16,28,56,0.32)'; c.lineWidth = 1.5; c.beginPath();
      for (let z = 0.12 + U.hash(k, 5) * 0.4; z < 2.3; z += 0.1) c.lineTo(px + f * z * wide * (1 + U.noise1(z * 3, k) * 0.10), BASE + 6 - tall * Math.exp(-z * z / 2)); c.stroke();
    }
    c.fillStyle = 'rgba(12,24,52,0.20)'; c.beginPath(); c.moveTo(px, top - 6); for (let z = 0; z < 3; z += 0.1) c.lineTo(px + z * wide * 0.16 + U.noise1(z * 4, 3) * 5, BASE + 6 - tall * Math.exp(-z * z / 2)); c.lineTo(W + 20, BASE + 14); c.lineTo(W + 20, top - 6); c.fill();
    // snow lies on every mountain that is high enough
    const snow = clamp((tall - 74) / 60, 0, 1); if (snow > 0) {
      const line = top + tall * (0.12 + 0.16 * snow); c.fillStyle = CREAM; c.beginPath(); c.moveTo(-20, top - 9); c.lineTo(W + 20, top - 9); for (let x = W + 20, k = 0; x >= -20; x -= Math.max(3, wide * 0.10), k++) c.lineTo(x, line + (k % 2 ? 1 : -1) * tall * 0.035 + U.hash(k, 9) * tall * 0.06 - Math.abs(x - px) * 0.10); c.fill();
      c.fillStyle = 'rgba(70,110,150,0.28)'; c.beginPath(); c.moveTo(px, top - 6); for (let y = top; y < line + 30; y += 6) c.lineTo(px + (y - top) * 0.10 + U.noise1(y * 0.1, 6) * 4, y); c.lineTo(px + 300, line + 40); c.lineTo(px + 300, top - 6); c.fill();
    }
    c.restore(); ridge(c, you); c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke(); c.restore();
  }
  // A long flat cloud with round ends.
  function cloud(c, x, y, w, h, tint) { c.fillStyle = tint; c.beginPath(); c.roundRect(x, y, w, h, h / 2); c.roundRect(x + w * 0.22, y - h * 0.72, w * 0.5, h, h / 2); c.roundRect(x + w * 0.36, y + h * 0.7, w * 0.46, h * 0.8, h * 0.4); c.fill(); }

  // ---------------------------------------------------------------- the fighters, drawn facing right with their feet at (0, 0)
  const line = (c, fill, width = 2) => { if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = INK; c.lineWidth = width; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
  const oval = (c, x, y, rx, ry, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); };
  const eye = (c, x, y, r = 2.6, shut) => { if (shut) { c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); c.stroke(); } else { oval(c, x, y, r * 1.25, r * 1.25); c.fillStyle = CREAM; c.fill(); oval(c, x + 0.8, y, r * 0.75, r * 0.75); c.fillStyle = INK; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x - r * 1.5, y - r * 1.7); c.lineTo(x + r * 1.7, y - r * 0.8); c.stroke(); } };
  const band = (c, x, y, w, tint, wind) => { c.beginPath(); c.moveTo(x - w, y - 3); c.lineTo(x + w, y - 4); c.lineTo(x + w, y + 1.5); c.lineTo(x - w, y + 2.5); c.closePath(); line(c, tint, 1.5); for (const k of [0, 1]) { c.beginPath(); c.moveTo(x - w, y - 1); c.quadraticCurveTo(x - w - 9, y - 6 + k * 5 + wind * 3, x - w - 18 - wind * 5, y - 2 + k * 6 - wind * 4); c.lineTo(x - w - 16 - wind * 5, y + 3 + k * 6 - wind * 4); c.quadraticCurveTo(x - w - 8, y + k * 5, x - w, y + 2); c.closePath(); line(c, tint, 1.3); } };
  const HEADS = [
    (c, s) => { c.beginPath(); c.moveTo(-14, 16); c.quadraticCurveTo(-16, -2, -4, -10); c.quadraticCurveTo(12, -17, 20, -4); c.quadraticCurveTo(23, 3, 17, 7); c.quadraticCurveTo(4, 9, 4, 18); c.closePath(); line(c, '#7fa05a'); c.beginPath(); c.moveTo(19, 2); c.quadraticCurveTo(11, 4, 7, 2); c.stroke(); for (const [x, y] of [[-6, 0], [-8, 8], [0, 9]]) { oval(c, x, y, 2.6, 2); c.fillStyle = '#4e7040'; c.fill(); } eye(c, 9, -4, 2.6, s); },
    (c, s) => { c.beginPath(); c.moveTo(-15, 14); c.quadraticCurveTo(-20, -4, -4, -9); c.quadraticCurveTo(12, -12, 21, 0); c.quadraticCurveTo(22, 11, 6, 14); c.closePath(); line(c, '#a68b4c'); c.beginPath(); c.moveTo(20, 2); c.quadraticCurveTo(8, 8, -4, 4); c.stroke(); for (const [x, y] of [[-10, -1], [-7, 7], [-13, 6]]) { oval(c, x, y, 2.4, 2); line(c, '#c9b06b', 1); } oval(c, 6, -11, 7, 7); line(c, '#c9b06b'); eye(c, 7, -11, 3, s); },
    (c, s) => { oval(c, -8, -12, 5, 5); line(c, '#4c4650'); c.beginPath(); c.moveTo(-14, 12); c.quadraticCurveTo(-18, -8, 0, -13); c.quadraticCurveTo(11, -12, 14, -2); c.quadraticCurveTo(26, 0, 24, 6); c.quadraticCurveTo(14, 13, 2, 14); c.closePath(); line(c, '#b9ad98'); c.beginPath(); c.moveTo(-6, -4); c.quadraticCurveTo(4, -10, 14, -1); c.quadraticCurveTo(8, 6, -4, 4); c.closePath(); c.fillStyle = '#3b3440'; c.fill(); oval(c, 23.5, 3, 2.8, 2.4); c.fillStyle = INK; c.fill(); eye(c, 6, -2, 2.4, s); },
    (c, s, w) => { for (const [k, tint] of [[0, '#d9cdb8'], [1, CREAM]]) { c.save(); c.translate(-5 + k * 4, -10); c.rotate(-0.75 - w * 0.25 + k * 0.2); c.beginPath(); c.moveTo(-4, 2); c.quadraticCurveTo(-8, -22, 0, -34); c.quadraticCurveTo(8, -22, 4, 2); c.closePath(); line(c, tint); if (k) { c.beginPath(); c.moveTo(0, -3); c.quadraticCurveTo(-3, -18, 0, -27); c.quadraticCurveTo(3, -18, 0, -3); c.fillStyle = '#e8a08c'; c.fill(); } c.restore(); } c.beginPath(); c.moveTo(-13, 12); c.quadraticCurveTo(-17, -9, 0, -12); c.quadraticCurveTo(16, -12, 20, 0); c.quadraticCurveTo(20, 9, 8, 13); c.closePath(); line(c, CREAM); oval(c, 19.5, -1, 2, 1.7); c.fillStyle = '#d9705c'; c.fill(); eye(c, 8, -3, 2.7, s); },
    (c, s) => { oval(c, -7, -1, 5.5, 6); line(c, '#e0937a'); c.beginPath(); c.moveTo(-13, 13); c.quadraticCurveTo(-20, -12, 1, -16); c.quadraticCurveTo(15, -16, 16, -4); c.quadraticCurveTo(24, 2, 19, 10); c.quadraticCurveTo(8, 16, -2, 14); c.closePath(); line(c, '#8b6238'); c.beginPath(); c.moveTo(3, -9); c.quadraticCurveTo(13, -12, 15, -3); c.quadraticCurveTo(23, 2, 18, 9); c.quadraticCurveTo(8, 13, 4, 6); c.quadraticCurveTo(0, -2, 3, -9); line(c, '#e8866a', 1.5); c.beginPath(); c.moveTo(18, 5); c.quadraticCurveTo(12, 8, 8, 5); c.stroke(); eye(c, 9.5, -3, 2.3, s); },
    (c, s) => { for (const k of [0, 1]) { c.beginPath(); c.moveTo(-11 + k * 9, -7); c.lineTo(-10 + k * 9, -27 + k * 2); c.lineTo(3 + k * 7, -10); c.closePath(); line(c, k ? '#e2782f' : '#a34d1c'); } c.beginPath(); c.moveTo(-14, 13); c.quadraticCurveTo(-17, -9, 2, -12); c.quadraticCurveTo(12, -10, 30, 3); c.quadraticCurveTo(20, 11, 4, 14); c.closePath(); line(c, '#e2782f'); c.beginPath(); c.moveTo(28, 4); c.quadraticCurveTo(14, 2, 4, 5); c.quadraticCurveTo(-4, 8, -8, 13); c.lineTo(4, 13); c.quadraticCurveTo(20, 10, 28, 4); c.fillStyle = CREAM; c.fill(); oval(c, 29.5, 2.6, 2.4, 2); c.fillStyle = INK; c.fill(); eye(c, 9, -3, 2.4, s); },
    (c, s) => { c.beginPath(); c.moveTo(-14, 14); c.quadraticCurveTo(-24, -4, -16, -14); c.lineTo(-9, -12); c.quadraticCurveTo(4, -20, 14, -8); c.quadraticCurveTo(18, 4, 6, 13); c.closePath(); line(c, '#6b4a36'); c.beginPath(); c.moveTo(4, -10); c.quadraticCurveTo(14, -10, 14, -4); c.quadraticCurveTo(14, 8, 5, 12); c.quadraticCurveTo(0, 2, 4, -10); c.fillStyle = CREAM; c.fill(); c.beginPath(); c.moveTo(12, -7); c.quadraticCurveTo(27, -7, 25, 8); c.quadraticCurveTo(20, 2, 13, 3); c.closePath(); line(c, OCHRE); eye(c, 8.5, -4, 2.8, s); },
  ];
  const ROBES = [['#5d7d6d', '#3d5a50'], ['#c7913c', '#8f6020'], ['#4f5b86', '#343d63'], ['#c4574a', '#8d352c'], ['#3f8583', '#275a5a'], ['#6b4a7e', '#46305a'], ['#2f3b57', '#1c2540']];
  function you(c, shut, wind, cut) {
    c.beginPath(); c.moveTo(-10, 14); c.quadraticCurveTo(-13, -4, 1, -8); c.quadraticCurveTo(13, -6, 14, 3); c.quadraticCurveTo(13, 12, 4, 14); c.closePath(); line(c, '#ecc39a'); if (shut) eye(c, 8, 3, 2.2, true);
    // a straw hat. The one who loses goes home with half of it
    c.save(); c.rotate(0.10); c.beginPath(); c.moveTo(-31, 4); c.quadraticCurveTo(-12, -9, 1, -25); c.quadraticCurveTo(14, -9, 35, 4); c.quadraticCurveTo(2, 10, -31, 4); c.closePath(); if (cut) { c.save(); c.clip(); c.beginPath(); c.moveTo(-40, -2); c.lineTo(44, -12); c.lineTo(44, 20); c.lineTo(-40, 20); c.closePath(); line(c, '#e5c172'); c.restore(); } else { line(c, '#e5c172'); c.lineWidth = 1; for (const x of [-20, -9, 2, 13, 24]) { c.beginPath(); c.moveTo(1, -23); c.lineTo(x, 5); c.stroke(); } } c.restore();
    if (cut) { c.save(); c.translate(-14 - cut * 22, -18 + cut * cut * 98); c.rotate(-cut * 5); c.beginPath(); c.moveTo(-14, 4); c.lineTo(0, -16); c.lineTo(16, 1); c.closePath(); line(c, '#e5c172'); c.restore(); }
  }
  function fighter(c, f, t, wind) {
    c.save(); c.translate(f.x, f.y); c.scale(f.dir * 1.13, 1.13);
    const down = f.kneel, low = f.crouch * 13 + down * 27, hip = [0 - f.lean * 6, -42 + low], neck = [hip[0] + 6 + f.lean * 24 + down * 9, hip[1] - 38 + f.crouch * 3 + down * 5], mine = f.kind < 0, [robe, shade] = mine ? ['#f0e3c4', '#c9b78f'] : ROBES[f.kind], walk = Math.sin(f.walk) * f.stride;
    const flap = wind * (6 + 3 * Math.sin(t * 9 + f.x)) + Math.abs(f.rush) * 16;
    // a shadow printed in one flat color
    c.save(); c.globalAlpha *= 0.35; oval(c, 0, 2, 42, 6); c.fillStyle = INK; c.fill(); c.restore();
    c.save(); c.translate(hip[0] + 6, hip[1] - 5); c.rotate(-0.24 - f.lean * 0.3); c.beginPath(); c.roundRect(-52, -3, 50, 6, 3); line(c, '#26304c', 1.6); c.restore();
    for (const side of [-1, 1]) {
      const foot = side * (15 + f.crouch * 15 + Math.abs(f.rush) * 16) * (1 - down * 0.45) + walk * side * 13, up = Math.max(0, Math.cos(f.walk + (side > 0 ? 0 : Math.PI))) * f.stride * 6;
      c.beginPath(); c.moveTo(hip[0] - 9, hip[1] - 3); c.quadraticCurveTo(lerp(hip[0], foot, 0.5) - 13, hip[1] * 0.5, foot - 9, -4 - up); c.lineTo(foot + 8, -4 - up); c.quadraticCurveTo(lerp(hip[0], foot, 0.62) + 12 + f.crouch * 7, hip[1] * 0.55, hip[0] + 10, hip[1] - 3); c.closePath(); line(c, mine ? (side < 0 ? '#1d2c50' : '#2b4a7c') : side < 0 ? '#2b2a3a' : '#454358');
      c.beginPath(); c.roundRect(foot - 8, -5 - up, 19, 5.5, 2.5); line(c, mine ? '#ecc39a' : '#57503f', 1.6);
    }
    // the turtle needs no robe
    if (f.kind === 0) { oval(c, neck[0] - 17, (neck[1] + hip[1]) / 2 + 2, 21, 29, 0.25 + f.lean * 0.5); line(c, '#6b5a35', 2.4); c.save(); c.clip(); c.lineWidth = 1.6; for (let k = -2; k < 3; k++) { c.beginPath(); c.moveTo(neck[0] - 42, neck[1] + 18 + k * 15); c.lineTo(neck[0] + 8, neck[1] + 8 + k * 15); c.moveTo(neck[0] - 18 + k * 13, neck[1] - 20); c.lineTo(neck[0] - 20 + k * 13, neck[1] + 60); c.stroke(); } c.restore(); }
    c.beginPath(); c.moveTo(neck[0] - 7, neck[1] + 2); c.quadraticCurveTo(neck[0] - 19, neck[1] + 12, hip[0] - 17 - flap * 0.5, hip[1] + 3); c.quadraticCurveTo(hip[0] - 21 - flap, hip[1] + 13, hip[0] - 19 - flap, hip[1] + 17 - flap * 0.35); c.quadraticCurveTo(hip[0] - 3, hip[1] + 11, hip[0] + 13, hip[1] + 15); c.quadraticCurveTo(hip[0] + 14, hip[1] - 12, neck[0] + 9, neck[1] + 4); c.closePath(); line(c, robe);
    c.save(); c.clip(); c.fillStyle = shade; const kind = f.kind; for (let k = -4; k < 7; k++) { if (mine || kind === 3) { c.fillRect(hip[0] - 40, hip[1] - 38 + k * 11, 70, mine ? 1.6 : 4); } else if (kind % 2) { for (let j = -3; j < 5; j++) { oval(c, hip[0] + k * 10 + (j % 2) * 5, hip[1] - 14 + j * 9, 2.4, 2.4); c.fill(); } } else { c.save(); c.translate(hip[0] + k * 9, hip[1]); c.rotate(0.5); c.fillRect(-1.6, -60, 3.2, 120); c.restore(); } } c.restore();
    c.beginPath(); c.moveTo(hip[0] - 14, hip[1] - 7); c.lineTo(hip[0] + 13, hip[1] - 6); c.lineTo(hip[0] + 13, hip[1] + 1); c.lineTo(hip[0] - 15, hip[1] + 1); c.closePath(); line(c, mine ? RED : INK, 1.6);
    if (mine) { c.beginPath(); c.moveTo(neck[0] - 6, neck[1] - 4); c.quadraticCurveTo(neck[0] - 20, neck[1] - 6 - flap * 0.4, neck[0] - 34 - flap * 1.6, neck[1] + 5 - flap * 0.9 + Math.sin(t * 7) * 3 * wind); c.lineTo(neck[0] - 30 - flap * 1.5, neck[1] + 14 - flap * 0.8 + Math.sin(t * 7 + 1) * 3 * wind); c.quadraticCurveTo(neck[0] - 16, neck[1] + 5, neck[0] - 4, neck[1] + 6); c.closePath(); line(c, RED); }
    c.save(); c.translate(neck[0] + 5, neck[1] - 11); c.rotate(f.lean * 0.25 + down * 0.5); mine ? you(c, down > 0.5, wind, f.cut) : HEADS[f.kind](c, down > 0.5, wind); if (!mine && f.kind !== 3 && f.kind !== 5 && f.kind !== 1) band(c, -1, -9, 13, RED, wind); c.restore();
    if (mine) { c.beginPath(); c.roundRect(neck[0] - 9, neck[1] - 2, 19, 8, 4); line(c, RED, 1.8); }
    // arm and sword
    const reach = f.blade, hand = [lerp(hip[0] + 15, neck[0] + 35, reach), lerp(hip[1] - 7, neck[1] + 13, reach) + down * 6];
    if (reach > 0.05) { c.save(); c.translate(hand[0], hand[1]); c.rotate(lerp(-2.7, f.aim, reach)); c.beginPath(); c.moveTo(2, -2.2); c.quadraticCurveTo(38, -5.5, 70, 3); c.quadraticCurveTo(38, 1, 2, 2.2); c.closePath(); line(c, CREAM, 1.4); c.fillStyle = OCHRE; c.fillRect(-1, -5, 3.4, 10); c.beginPath(); c.roundRect(-15, -2.6, 14, 5.2, 2); line(c, '#26304c', 1.3); c.restore(); }
    else { c.save(); c.translate(hip[0] + 7, hip[1] - 7); c.rotate(-0.24 - f.lean * 0.3); c.fillStyle = OCHRE; c.fillRect(-1, -5, 3.4, 10); c.beginPath(); c.roundRect(2, -2.8, 18, 5.6, 2); line(c, '#26304c', 1.4); c.restore(); }
    c.beginPath(); c.moveTo(neck[0] - 5, neck[1] + 6); c.quadraticCurveTo(neck[0] + 6 + reach * 8, neck[1] + 28 - reach * 14, hand[0] - 3, hand[1] - 6); c.lineTo(hand[0] - 1, hand[1] + 5); c.quadraticCurveTo(neck[0] - 4, neck[1] + 36 - reach * 12, neck[0] - 9, neck[1] + 13); c.closePath(); line(c, robe); oval(c, hand[0], hand[1], 4.4, 4.2); line(c, mine ? '#ecc39a' : '#a08a68', 1.5);
    c.restore();
  }

  // ---------------------------------------------------------------- the duel
  const NEAR = 164, FAR = W - 164, FEET = 447;
  const rest = (kind, x, dir) => ({ kind, x, y: FEET, dir, crouch: 0, lean: 0, blade: 0, aim: -0.4, kneel: 0, walk: 0, stride: 0, rush: 0, cut: 0 });
  function queue(S, P) { while (S.waiting.length < P.crowd) S.waiting.push({ rank: clamp(MU + bell(S.random) * SIGMA, 2, TOP - 2), born: S.t }); while (S.waiting.length > P.crowd) S.waiting.pop(); }
  function call(S, P) {
    queue(S, P); const list = S.waiting, near = list.reduce((a, b) => (Math.abs(b.rank - S.mind.mu) < Math.abs(a.rank - S.mind.mu) ? b : a)), pick = P.meet === 'anyone' ? list[Math.floor(S.random() * list.length)] : near;
    S.waiting = list.filter((p) => p !== pick); S.rank = pick.rank; S.odds = chance(S.mind, pick.rank);
    const side = S.me.x < W / 2 ? 1 : -1; S.gone = S.foe; S.foe = rest(kindOf(pick.rank), W / 2 + side * (W / 2 + 70), -side); S.me.dir = side; S.foeMs = Math.max(125, msOf(pick.rank) + bell(S.random) * 33); S.botMs = Math.max(125, msOf(S.truth) + bell(S.random) * 33);
    S.phase = 'enter'; S.clock = 0; S.hold = 1.0 + S.random() * 1.7; S.myMs = null; S.early = false; S.won = null; S.shownAt = 0; S.done = false;
  }
  function strike(S, won) { S.won = won; S.phase = 'cut'; S.clock = 0; S.flash = 1; const mid = W / 2; S.from = [S.me.x, S.foe.x]; S.slash = { x: mid, tilt: (S.random() - 0.5) * 0.3 - 0.25 }; }
  function score(S) {
    S.old = [{ ...S.mind }, ...S.old].slice(0, 3); S.mind = learn(S.mind, S.rank, S.won); S.duels.push({ rank: S.rank, won: S.won, ms: S.early ? null : S.myMs, foe: S.foeMs, early: S.early, odds: S.odds });
    S.shake = 1;
  }
  const times = (S) => S.duels.filter((d) => d.ms != null).map((d) => d.ms), average = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
  const BOTS = [33, 15, 38, 24], TURNS = 12;
  function fresh(mine = false, old = {}) {
    const n = old.n ?? 0, S = { n: n + 1, t: old.t || 0, mine, random: U.rng(n * 77 + 5 + (mine ? Math.floor(Math.random() * 1e6) : 0)), truth: BOTS[n % BOTS.length], mind: { mu: MU, sigma: SIGMA }, show: old.show || { mu: MU, sigma: SIGMA }, old: [], duels: [], waiting: [], me: rest(-1, NEAR, 1), foe: null, gone: null, phase: 'enter', clock: 0, wind: 1, shake: 0, flash: 0, missed: 0, petals: Array.from({ length: 26 }, (_, k) => ({ x: U.hash(k, 1) * W, y: U.hash(k, 2) * VIEW, r: 2.4 + U.hash(k, 3) * 2.6, v: 0.6 + U.hash(k, 4) })) };
    return S;
  }

  function update(S, dt, P, I) {
    if (!I.auto && !S.mine) Object.assign(S, fresh(true, S), { n: S.n });
    S.t += dt; S.clock += dt;
    if (!S.foe) call(S, P);
    queue(S, P);
    const tap = S.mine && I.pressed.has('Space'), { me, foe } = S, now = performance.now();
    if (S.phase === 'enter') {
      const u = clamp(S.clock / 0.75, 0, 1), side = -foe.dir; foe.x = lerp(W / 2 + side * (W / 2 + 70), side > 0 ? FAR : NEAR, ease(u)); foe.stride = u < 1 ? 1 : 0; foe.walk = S.clock * 15;
      for (const f of [me, foe]) { f.kneel = toward(f.kneel, 0, 9, dt); f.blade = toward(f.blade, 0, 12, dt); f.crouch = toward(f.crouch, u >= 1 ? 0.3 : 0, 6, dt); f.lean = toward(f.lean, 0, 8, dt); f.rush = 0; } me.cut = 0;
      if (S.clock > 1.15) { S.phase = 'still'; S.clock = 0; }
    } else if (S.phase === 'still') {
      for (const f of [me, foe]) { f.crouch = toward(f.crouch, 1, 4, dt); f.lean = toward(f.lean, 0.28, 4, dt); }
      if (tap) { S.early = true; S.myMs = null; me.blade = 0.2; strike(S, false); }
      else if (S.clock > S.hold) { S.phase = 'signal'; S.clock = 0; S.shownAt = 0; S.at = now; }
    } else if (S.phase === 'signal') {
      // With a person playing, the time is taken from the tap itself and not from the frame that noticed it.
      const live = S.mine && I.lastInput > S.at, since = S.mine && S.shownAt ? now - S.shownAt : S.clock * 1000;
      if (S.mine ? tap : since >= S.botMs) { S.myMs = S.mine ? clamp(live && S.shownAt ? I.lastInput - S.shownAt : since, 1, 2000) : S.botMs; S.missed = 0; strike(S, S.myMs < S.foeMs); }
      else if (since >= S.foeMs) strike(S, false);
    } else if (S.phase === 'cut') {
      if (S.myMs == null && !S.early) { if (S.mine ? tap : true) S.myMs = S.mine ? (I.lastInput > S.at ? I.lastInput : now) - S.shownAt : S.botMs; }
      const go = clamp((S.clock - 0.02) / 0.10, 0, 1), rest2 = clamp((S.clock - 0.40) / 0.22, 0, 1), dir = me.dir, half = 0.74 * ease(go) + 0.26 * (1 - (1 - rest2) ** 3);
      me.x = lerp(S.from[0], dir > 0 ? FAR : NEAR, half); foe.x = lerp(S.from[1], dir > 0 ? NEAR : FAR, half);
      const rush = S.clock < 0.44 ? 1 : 1 - rest2; for (const f of [me, foe]) { f.rush = rush; f.lean = lerp(0.35, 0.9, rush); f.crouch = 0.75; f.blade = 1; f.aim = lerp(0.35, -0.25, rush); f.y = FEET - rush * 26; }
      if (S.clock > 1.0) { const lost = S.won ? foe : me, u = S.clock - 1.0; lost.kneel = ease(u / 0.22); lost.blade = 1 - ease(u / 0.2); lost.lean = lerp(0.35, 0.1, ease(u / 0.2)); if (lost === me) me.cut = clamp(u / 0.55, 0.001, 1); }
      if (S.clock > 1.12 && !S.done) { S.done = true; score(S); if (S.mine && S.myMs == null && !S.early) S.missed++; }
      if (S.clock > (S.mine ? 2.35 : 2.0)) {
        if (S.mine ? S.missed > 2 : S.duels.length >= TURNS && S.clock < 4.5) { if (S.mine) { Object.assign(S, fresh(false, S)); return; } }
        else if (!S.mine && S.duels.length >= TURNS) { Object.assign(S, fresh(false, S)); return; }
        else call(S, P);
      }
    }
    if (S.gone) { const g = S.gone; g.kneel = toward(g.kneel, 0, 12, dt); g.blade = toward(g.blade, 0, 12, dt); g.crouch = toward(g.crouch, 0, 9, dt); g.lean = toward(g.lean, 0, 9, dt); g.dir = g.x < W / 2 ? -1 : 1; g.walk += dt * 16; g.stride = 1; g.x += g.dir * 300 * dt; if (Math.abs(g.x - W / 2) > W / 2 + 80) S.gone = null; }
    const calm = S.phase === 'still' ? 0.06 : 1; S.wind = toward(S.wind, calm, S.phase === 'still' ? 5 : 9, dt);
    S.show.mu = toward(S.show.mu, S.mind.mu, 3.4, dt); S.show.sigma = 1 / toward(1 / S.show.sigma, 1 / S.mind.sigma, 3.4, dt);
    S.shake = toward(S.shake, 0, 3, dt); S.flash = toward(S.flash, 0, 5, dt);
    for (const p of S.petals) { p.x -= (26 + 40 * p.v) * S.wind * dt; p.y += (10 + 14 * p.v) * S.wind * dt + Math.sin(S.t * 2 + p.v * 9) * 0.2 * S.wind; if (p.x < -10 || p.y > VIEW + 8) { p.x = W + 10 + p.v * 60; p.y = p.v * 260 - 40; } }
  }

  // ---------------------------------------------------------------- the print
  function flag(c, x, top, label, tint, ink = CREAM) {
    c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, BASE + 12); c.lineTo(x, top); c.stroke(); c.font = U.font(15, 600); const w = c.measureText(label).width + 16, left = x + w > W - 6 ? x - w : x;
    c.beginPath(); c.rect(left, top, w, 24); line(c, tint, 1.8); c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(label, left + 8, top + 17);
  }
  function lantern(c, x, y, tint, big) { const r = big ? 6 : 3.7; oval(c, x, y, r, r * 1.2); c.fillStyle = tint; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
  function plaque(c, x, y, text, tint, ink) { c.font = U.font(22, 600); const w = c.measureText(text).width + 22; const left = clamp(x - w / 2, 8, W - 8 - w); c.beginPath(); c.roundRect(left, y, w, 34, 3); line(c, tint, 2.2); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(text, left + w / 2, y + 25); }

  function print(ctx, S, P) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip();
    const t = S.t, still = S.phase === 'cut' && S.clock < 0.40;
    if (still) { freeze(ctx, S); ctx.restore(); return; }
    ctx.drawImage(sheet('sky', ctx, W, VIEW, sky), 0, 0, W, VIEW);
    U.circle(ctx, 548, 84, 43, RED); cloud(ctx, 470 + Math.sin(t * 0.07) * 12, 98, 150, 11, '#f3e7cdd0'); cloud(ctx, 60 + Math.sin(t * 0.05 + 2) * 16, 62, 190, 12, '#f3e7cd9c'); cloud(ctx, 250 + Math.sin(t * 0.06 + 4) * 14, 132, 120, 9, '#f3e7cd80');
    // what it believed before, as ranges further away
    S.old.slice().reverse().forEach((mind, k, all) => { ctx.globalAlpha = 0.20 + 0.10 * (k + 3 - all.length); ridge(ctx, mind); ctx.fillStyle = k % 2 ? '#4f8199' : '#7aa3a6'; ctx.fill(); }); ctx.globalAlpha = 1;
    mountain(ctx, S.show, Math.sin(t * 60) * S.shake * 1.6);
    // the shore with every rank on it
    const g = ctx.createLinearGradient(0, BASE - 8, 0, SHORE + 8); g.addColorStop(0, '#f3e7cd00'); g.addColorStop(0.3, '#f3e7cde8'); g.addColorStop(1, '#f3e7cd'); ctx.fillStyle = g; ctx.fillRect(0, BASE - 8, W, SHORE - BASE + 16);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(LEFT, BASE + 11); ctx.lineTo(W - LEFT, BASE + 11); ctx.stroke();
    KINDS.forEach((name, k) => { const on = kindOf(S.mind.mu) === k; ctx.font = U.font(15.5, on ? 700 : 500); ctx.fillStyle = on ? RED : INK; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(name, X((k + 0.5) * BAND), SHORE - 3); ctx.fillStyle = INK; ctx.fillRect(X(k * BAND) - 0.8, BASE + 7, 1.6, 9); }); ctx.fillRect(X(TOP) - 0.8, BASE + 7, 1.6, 9);
    for (const p of S.waiting) lantern(ctx, X(p.rank), BASE + 11, CREAM);
    const list = times(S), truth = S.mine ? (list.length > 4 ? rankOf(average(list)) : null) : S.truth;
    if (S.phase !== 'cut' || S.clock < 1.1) lantern(ctx, X(S.rank), BASE + 11, RED, true);
    if (truth != null) flag(ctx, X(truth), 200, S.mine ? 'your real speed' : 'real skill', RED);
    ctx.drawImage(sheet('ground', ctx, W, VIEW, ground), 0, 0, W, VIEW);
    grass(ctx, S, 0);
    if (S.gone) fighter(ctx, S.gone, t, S.wind);
    fighter(ctx, S.foe, t, S.wind); fighter(ctx, S.me, t + 3, S.wind);
    grass(ctx, S, 1);
    for (const p of S.petals) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.x * 0.05 + p.v * 6); oval(ctx, 0, 0, p.r * 1.5, p.r * 0.8); ctx.fillStyle = '#f6c9bd'; ctx.fill(); ctx.restore(); }
    if (S.phase === 'still') { ctx.fillStyle = 'rgba(16,26,52,0.26)'; ctx.globalAlpha = ease(S.clock * 2.5); ctx.fillRect(0, 0, W, VIEW); ctx.globalAlpha = 1; }
    if (S.phase === 'signal') signal(ctx, S);
    if (S.phase === 'cut' && S.clock > 0.55) {
      const mine = S.early ? 'too early' : S.myMs == null ? 'no tap' : `${Math.round(S.myMs)} ms`, side = S.me.dir; plaque(ctx, W / 2 + side * 56, 366, mine, S.won ? RED : CREAM, S.won ? CREAM : INK); if (!S.early) plaque(ctx, W / 2 - side * 56, 366, `${Math.round(S.foeMs)} ms`, S.won ? CREAM : RED, S.won ? INK : CREAM);
    }
    if (S.flash > 0.02 && S.phase === 'cut') { ctx.globalAlpha = S.flash * 0.7; ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, VIEW); ctx.globalAlpha = 1; }
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(sheet('grain', ctx, W, VIEW, grain), 0, 0, W, VIEW); ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
  // Tall grass in front and behind, bent by the wind. It stands still before the signal.
  function grass(c, S, front) {
    c.lineCap = 'round';
    for (let k = 0; k < 74; k++) {
      const x = (k + U.hash(k, front)) / 74 * (W + 40) - 20, edge = front ? 1 - 0.75 * Math.exp(-(((x - W / 2) / 250) ** 6)) : 1, tall = (front ? 48 : 22) * (0.55 + U.hash(k, front, 2) * 0.7) * edge, y = front ? VIEW + 6 : SHORE + 30 + U.hash(k, 3) * 26, bend = -(0.16 + 0.34 * S.wind * (0.7 + 0.3 * Math.sin(S.t * 3.2 + x * 0.03))) * tall;
      c.strokeStyle = front ? (k % 3 ? '#2f3a2c' : '#5d5426') : k % 2 ? '#8b7434' : '#6d6330'; c.lineWidth = front ? 2.4 : 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + bend * 0.2, y - tall * 0.6, x + bend, y - tall); c.stroke();
      if (k % 3 === 0) { c.save(); c.translate(x + bend, y - tall); c.rotate(bend / tall - 0.4); oval(c, 0, -6, 2.6, 9); c.fillStyle = front ? '#f0dcae' : '#e8cf94'; c.fill(); c.restore(); }
    }
  }
  function signal(c, S) {
    if (S.mine && !S.shownAt) S.shownAt = performance.now();
    const u = Math.min(1, S.clock / 0.09), x = W / 2, y = 178, r = 92 * (0.75 + 0.25 * u);
    c.fillStyle = CREAM; c.beginPath(); for (let k = 0; k < 40; k++) { const a = k / 40 * TAU, q = r * (k % 2 ? 1.42 : 1.05); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); line(c, CREAM, 4);
    c.fillStyle = RED; c.beginPath(); c.moveTo(x - 19, y - 70); c.quadraticCurveTo(x, y - 82, x + 23, y - 72); c.lineTo(x + 9, y + 24); c.quadraticCurveTo(x, y + 30, x - 8, y + 23); c.closePath(); c.fill(); oval(c, x, y + 53, 16, 15); c.fill();
  }
  // The moment of the cut: two shapes on bare paper.
  function freeze(c, S) {
    c.fillStyle = S.won ? RED : PAPER; c.fillRect(0, 0, W, VIEW); const dark = S.won ? '#4d120c' : '#c9b78f'; c.strokeStyle = dark; c.lineCap = 'round';
    for (let k = 0; k < 46; k++) { const y = U.hash(k, S.duels.length) * VIEW, x = U.hash(k, S.duels.length, 2) * W, l = 60 + U.hash(k, 4) * 260; c.globalAlpha = 0.5; c.lineWidth = 1 + U.hash(k, 6) * 3; c.beginPath(); c.moveTo(x - l / 2, y); c.lineTo(x + l / 2, y); c.stroke(); } c.globalAlpha = 1;
    fighter(c, S.foe, S.t, 1); fighter(c, S.me, S.t, 1);
    const u = clamp(S.clock / 0.10, 0, 1), fade = 1 - 0.8 * clamp((S.clock - 0.2) / 0.2, 0, 1), { x, tilt } = S.slash; c.save(); c.translate(x, FEET - 92); c.rotate(tilt); c.beginPath(); c.moveTo(-430 * u, 0); c.quadraticCurveTo(0, -13 * fade - 1, 430 * u, 0); c.quadraticCurveTo(0, 13 * fade + 1, -430 * u, 0); c.fillStyle = CREAM; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); c.restore();
    c.globalCompositeOperation = 'multiply'; c.drawImage(sheet('grain', c, W, VIEW, grain), 0, 0, W, VIEW); c.globalCompositeOperation = 'source-over';
  }

  function panel(ctx, S) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = INK; ctx.fillRect(0, VIEW, W, 3);
    const { mu, sigma } = S.mind, n = S.duels.length, y = VIEW;
    const word = (text, x, dy, tint, size, weight = 600, align = 'left') => { ctx.font = U.font(size, weight); ctx.fillStyle = tint; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y + dy); return ctx.measureText(text).width; };
    word(S.mine ? 'It thinks you are' : 'It thinks the straw hat is', 18, 31, SOFT, 15.5, 500); word(n ? an(mu) : 'anybody', 18, 65, INK, 31, 700); word(`rank ${Math.round(mu)}, give or take ${Math.round(2 * sigma)}`, 18, 90, SOFT, 15.5, 500);
    // every duel so far
    const list = S.duels.slice(-12), x0 = 304; word(n ? `${n} ${n === 1 ? 'duel' : 'duels'}, ${S.duels.filter((d) => d.won).length} won` : 'No duels yet', x0, 31, SOFT, 15.5, 500);
    for (let k = 0; k < 12; k++) { const d = list[k], cx = x0 + 10 + (k % 6) * 25, cy = y + 53 + Math.floor(k / 6) * 26; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, TAU); if (!d) { ctx.strokeStyle = '#cbbb96'; ctx.lineWidth = 1.5; ctx.stroke(); continue; } line(ctx, d.won ? RED : CREAM, 2); if (!d.won) { ctx.beginPath(); ctx.moveTo(cx - 4, cy - 4); ctx.lineTo(cx + 4, cy + 4); ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx - 4, cy + 4); ctx.stroke(); } }
    const close = S.duels.filter((d) => d.odds > 0.3 && d.odds < 0.7).length; word('Fair matches', W - 18, 31, SOFT, 15.5, 500, 'right'); word(n ? `${Math.round(close / n * 100)}%` : '-', W - 18, 65, INK, 31, 700, 'right'); word('neither side above 70%', W - 18, 90, SOFT, 14, 500, 'right');
  }

  function reading(S, P) {
    const n = S.duels.length, last = S.duels.at(-1), list = times(S), { mu, sigma } = S.mind;
    if (!n) return S.mine ? 'The mountain is low and wide: you could be anybody. Wait for the red mark, then tap before your rival does.' : 'The mountain shows what the rating believes about the straw hat. It is low and wide, because nothing is known yet.';
    const foe = KINDS[kindOf(last.rank)].toLowerCase(), odd = last.won ? last.odds : 1 - last.odds;
    if (last.early) return 'You drew before the signal, and that counts as a loss.';
    if (S.mine && list.length > 4 && n % 3 === 2) { const real = rankOf(average(list)); return `Your average is ${Math.round(average(list))} ms, which would be rank ${Math.round(real)}. The rating says ${Math.round(mu)}, and it only ever saw who won.`; }
    if (odd < 0.35) return `A surprise: a ${foe} at rank ${Math.round(last.rank)} was expected to ${last.won ? 'win' : 'lose'}. A surprising result moves the mountain further.`;
    if (odd > 0.8) return `Everybody expected that result, so the mountain hardly moves. ${P.meet === 'anyone' ? 'Meeting anyone gives many duels like this.' : ''}`;
    if (sigma > 3.2) return `The same rock on a narrower foot: each duel makes the rating surer and the mountain higher. A careful leaderboard would show ${Math.max(0, Math.round(mu - 3 * sigma))} so far, the guess minus three times the doubt.`;
    return `The rating is fairly sure now, so each result moves it less. A careful leaderboard would show ${Math.max(0, Math.round(mu - 3 * sigma))}, the guess minus three times the doubt.`;
  }

  define('skill-based-matchmaking', {
    h: H,
    params: [
      { k: 'meet', label: 'Who you meet', type: 'select', options: ['the closest rival', 'anyone'], v: 'the closest rival' },
      { k: 'crowd', label: 'Rivals waiting', min: 1, max: 60, step: 1, v: 30 },
    ],
    play: { controls: 'tap when the red mark appears', tap: 'Space' },
    hint: 'Whoever draws first after the signal wins. The mountain is the bell curve of a rating system: the peak is its best guess of your rank, and a wide foot means doubt. The lights on the shore are rivals waiting for a match. Meet anyone, or leave only two rivals waiting, and fair matches become rare.',
    modelNote: 'The rating is TrueSkill for two players with its published starting values, except that the ranks of the rivals are treated as known. The animals, and the scale that turns 8.4 ms of reaction time into one rank, are made up for this demo. A screen and a touch panel add some delay to your times. A match counts as fair when the rating gave neither side more than a 70% chance.',
    init: () => fresh(),
    update,
    draw(ctx, S, P) { print(ctx, S, P); panel(ctx, S); U.captions = [{ color: '#f3a77c', caption: reading(S, P) }]; },
  });
})();
