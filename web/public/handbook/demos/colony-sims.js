// A cut-open cabin in the snow with three people nobody commands. You mark a job, and each of them decides with the rule
// of the lesson: hunger first, then sleep, then your order. The bubble says which line of the rule won, or only "?".
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 400, TAU = Math.PI * 2, INK = '#3b2a3a';
  const UP = 196, DOWN = 334, LEFT = 70, RIGHT = 574, LADDER = 322, HOUR = 1.2; // one game hour in seconds
  const JOBS = [
    { id: 'roof', name: 'Fix the roof', x: 500, floor: 0, bx: 500, by: 128 },
    { id: 'stove', name: 'Light the stove', x: 226, floor: 1, bx: 200, by: 296 },
    { id: 'plant', name: 'Water the plants', x: 520, floor: 1, bx: 526, by: 304 },
  ];
  const BEDS = [104, 176, 248], TABLE = [388, 414, 440];
  const WHO = [
    { name: 'Ada', coat: '#e4574f', dark: '#a8353c', skin: '#f2c19a', hair: '#5b3324', food: 0.75, rest: 0.13, x: 300, floor: 1, sad: [] },
    { name: 'Bo', coat: '#3f9e8f', dark: '#256b66', skin: '#a9694a', hair: '#241a22', food: 0.16, rest: 0.8, x: 262, floor: 1, sad: [] },
    { name: 'Cleo', coat: '#f0b13c', dark: '#b57a1e', skin: '#e8a982', hair: '#d9d3e8', food: 0.7, rest: 0.66, x: 420, floor: 0, sad: [['lost a friend', -15, 11], ['slept on the floor', -6, 9], ['cold feet', -11, 4]] },
  ];
  const fresh = () => ({ t: 0, tick: 0, hour: 0, jobs: JOBS.map((j, i) => ({ ...j, work: 0, open: i === 1, glow: i === 1 ? 1 : 0, good: 0 })), people: WHO.map((w, i) => ({ ...w, i, sad: w.sad.map((v) => [...v]), job: null, why: '', face: 1, run: 0, climb: 0, busy: false, shown: 0, asleep: false, bed: -1, mood: mood(w), sulk: 0 })), pick: 0, puffs: [], next: 9 });
  const mood = (p) => clamp(50 + p.sad.reduce((a, v) => a + v[1], 0) + (p.food > 0.25 ? 6 : -8) + (p.rest > 0.2 ? 6 : -6), 0, 100);

  function decide(S, p, P) {
    const say = (job, why, icon) => { if (p.job !== job || p.why !== why) p.shown = 0; p.job = job; p.why = why; p.icon = icon; };
    if (p.sulk > 0) return say('sulk', p.sad[0] ? `Sad: ${p.sad[0][0]}` : 'Needs a moment', 'sad');
    if (p.job === 'eat' && p.food < 0.9) return; if (p.job === 'sleep' && p.rest < 0.9) return;
    if (p.job === 'sleep') { if (p.bed < 0) { p.sad = p.sad.filter((v) => v[0] !== 'slept on the floor'); p.sad.push(['slept on the floor', -6, 16]); } p.bed = -1; }
    if (p.food < 0.25) return say('eat', 'Hungry', 'food');
    if (p.rest < 0.2) { const taken = S.people.map((o) => o.bed); p.bed = BEDS.findIndex((_, i) => i < P.beds && !taken.includes(i)); return say('sleep', p.bed < 0 ? 'Exhausted, no bed free' : 'Exhausted', 'sleep'); }
    let best = null, far = 1e9;
    S.jobs.forEach((j, i) => { if (!j.open || S.people.some((o) => o !== p && o.job === j.id)) return; const d = Math.abs(j.x - p.x) + (j.floor !== p.floor ? 260 : 0); if (d < far) { far = d; best = i; } });
    if (best != null) return say(S.jobs[best].id, 'On it: your order', 'work');
    say('idle', 'Nothing marked', 'idle');
  }
  function goal(S, p) {
    if (p.job === 'eat') return [TABLE[p.i], 1]; if (p.job === 'sleep') return p.bed < 0 ? [286, 0] : [BEDS[p.bed], 0];
    if (p.job === 'sulk') return [560, 0]; const j = S.jobs.find((v) => v.id === p.job); return j ? [j.x, j.floor] : [[150, 300, 420][p.i] + Math.sin(S.t * 0.4 + p.i * 2) * 40, p.i === 2 ? 0 : 1];
  }

  function update(S, dt, P, I) {
    S.t += dt; S.tick -= dt; S.hour += dt / HOUR;
    for (const j of S.jobs) { j.glow = Math.max(0, j.glow - dt); j.good = Math.max(0, j.good - dt); }
    if (I.mouse.clicked) {
      const { x, y } = I.mouse, man = S.people.find((p) => Math.abs(p.x - x) < 24 && y < feet(p) + 8 && y > feet(p) - 62), job = S.jobs.find((j) => Math.hypot(j.bx - x, j.by - y) < 42);
      if (job && !(man && Math.abs(man.x - x) < 12 && y > feet(man) - 50)) { job.open = !job.open; job.work = 0; job.glow = 1; S.tick = 0; } else if (man) S.pick = man.i;
    }
    if (I.auto && S.t > S.next) { S.next = S.t + 7; const shut = S.jobs.filter((j) => !j.open); if (shut.length) { const j = shut[Math.floor(S.t / 7) % shut.length]; j.open = true; j.glow = 1; } }
    if (I.auto) S.pick = Math.floor(S.t / 5) % 3;
    const think = S.tick <= 0; if (think) S.tick = 0.5;
    for (const p of S.people) {
      const pace = 0.016 * P.needs; p.food = clamp(p.food - dt * pace * 1.25, 0, 1); p.rest = clamp(p.rest - dt * pace, 0, 1); p.shown += dt; if (p.bed >= P.beds) p.bed = -1;
      p.sad.forEach((v) => { v[2] -= dt / HOUR; }); p.sad = p.sad.filter((v) => v[2] > 0); p.mood = lerp(p.mood, mood(p), Math.min(1, dt * 3));
      // The lesson rolls once an hour. Here the first roll below 30 always breaks, so that the visitor gets to see it.
      if (p.mood < 31 && p.sulk <= 0 && p.job !== 'sleep' && p.job !== 'eat') p.sulk = 5; p.sulk -= dt; if (think) decide(S, p, P);
      const [gx, gf] = goal(S, p); p.busy = p.asleep = false;
      const walk = (to) => { const d = to - p.x, v = 78 * dt * (p.job === 'sleep' ? 0.7 : 1); if (Math.abs(d) < 2) { p.run = 0; return true; } p.face = Math.sign(d); p.x += clamp(d, -v, v); p.run += dt * 10; return false; };
      if (p.floor !== gf && !(p.climb > 0)) { if (walk(LADDER)) p.climb = 0.001; } else if (p.climb > 0) { p.climb += dt * 1.5; p.run += dt * 9; if (p.climb >= 1) { p.climb = 0; p.floor = 1 - p.floor; } } else if (walk(gx)) {
        if (p.job === 'eat') { p.busy = true; p.food = Math.min(1, p.food + dt * 0.3); } if (p.job === 'sleep') { p.asleep = true; p.rest = Math.min(1, p.rest + dt * (p.bed < 0 ? 0.1 : 0.17)); }
        const j = S.jobs.find((v) => v.id === p.job); if (j && j.open) { p.busy = true; p.face = j.bx < p.x ? -1 : 1; j.work += dt / 2.6; if (j.work >= 1) { j.open = false; j.work = 0; j.good = 2; p.job = null; for (let i = 0; i < 12; i++) S.puffs.push({ x: j.bx, y: j.by, a: i / 12 * TAU, t: 0 }); } }
      }
    }
    for (const q of S.puffs) q.t += dt; S.puffs = S.puffs.filter((q) => q.t < 0.9);
  }
  const feet = (p) => { const y = [UP, DOWN]; if (p.climb > 0) return lerp(y[p.floor], y[1 - p.floor], p.climb); return y[p.floor]; };

  // ---------------------------------------------------------------- the picture
  const box = (g, x, y, w, h, fill, r = 0) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const poly = (g, fill, ...p) => { g.fillStyle = fill; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); };
  let scene;
  function house(ctx) {
    if (!scene) {
      scene = document.createElement('canvas'); scene.width = W * 2; scene.height = H * 2; const g = scene.getContext('2d'); g.scale(2, 2);
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#25305c'); sky.addColorStop(0.7, '#6f78a8'); sky.addColorStop(1, '#c6c4da'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      U.circle(g, 588, 46, 19, '#fbf0d2'); U.circle(g, 580, 41, 17, '#35406c');
      for (const [y, c, s] of [[250, '#4f5a8b', 1], [292, '#424d7c', 5]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, y + U.noise1(x / 70, s) * 46); g.lineTo(W, H); g.fill(); }
      for (const [x, s] of [[20, 1.1], [622, 1.2], [596, 0.8]]) for (let k = 0; k < 4; k++) { poly(g, '#2c4a5e', [x - 26 * s + k * 5, 344 - k * 24 * s], [x, 344 - k * 24 * s - 40 * s], [x + 26 * s - k * 5, 344 - k * 24 * s]); poly(g, '#dfe7f5', [x - 9 * s, 344 - k * 24 * s - 26 * s], [x, 344 - k * 24 * s - 40 * s], [x + 9 * s, 344 - k * 24 * s - 26 * s]); }
      g.fillStyle = '#eef1fa'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 10) g.lineTo(x, 342 + U.noise1(x / 60, 9) * 9); g.lineTo(W, H); g.fill(); box(g, 0, 352, W, 60, '#dfe4f2');
      // walls, seen from the cut side
      box(g, LEFT - 20, 84, RIGHT - LEFT + 40, 262, '#4a2d2b', 3); box(g, LEFT - 8, 92, RIGHT - LEFT + 16, UP - 92, '#d79a6a'); box(g, LEFT - 8, UP + 12, RIGHT - LEFT + 16, DOWN - UP - 12, '#c9815a');
      for (let y = 92; y < DOWN; y += 15) { g.fillStyle = 'rgba(90,40,30,.16)'; g.fillRect(LEFT - 8, y, RIGHT - LEFT + 16, 2); }
      for (const [y, h] of [[92, 30], [UP + 12, 26]]) { const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, 'rgba(60,20,30,.42)'); s.addColorStop(1, 'rgba(60,20,30,0)'); g.fillStyle = s; g.fillRect(LEFT - 8, y, RIGHT - LEFT + 16, h); }
      for (const y of [UP, DOWN]) { box(g, LEFT - 12, y, RIGHT - LEFT + 24, 12, '#6e4230'); box(g, LEFT - 12, y, RIGHT - LEFT + 24, 4, '#a96d48'); }
      poly(g, '#3b2431', [LEFT - 46, 92], [LADDER, 20], [RIGHT + 46, 92]); poly(g, '#f4f6fd', [LEFT - 52, 88], [LADDER, 10], [RIGHT + 52, 88], [RIGHT + 40, 74], [LADDER, 2], [LEFT - 40, 74]); g.fillStyle = '#f4f6fd'; for (let x = LEFT - 44; x < RIGHT + 50; x += 17) { g.beginPath(); g.ellipse(x, 88, 11, 5 + U.hash(x, 1) * 7, 0, 0, TAU); g.fill(); }
      box(g, 186, 20, 24, 42, '#7d4a44', 2); box(g, 182, 16, 32, 9, '#f4f6fd', 4);
      for (const x of [384, 446]) { box(g, x - 3, 110, 42, 42, '#6e4230', 3); box(g, x, 113, 36, 36, '#3c4d86'); g.fillStyle = '#6e4230'; g.fillRect(x + 16, 113, 3, 36); g.fillRect(x, 129, 36, 3); box(g, x - 3, 148, 42, 5, '#f4f6fd', 2); }
      for (let y = UP - 6; y < DOWN; y += 15) box(g, LADDER - 13, y, 26, 4, '#8a5738'); for (const x of [-15, 11]) box(g, LADDER + x, UP - 24, 5, DOWN - UP + 24, '#6e4230', 2);
      for (const [x, c] of [[346, '#7aa7a0'], [362, '#d8665a'], [378, '#e9c15c'], [394, '#7aa7a0'], [412, '#e6ded0']]) box(g, x, 230, 12, 15, c, 2); box(g, 340, 245, 92, 5, '#6e4230');
      box(g, 366, 300, 98, 6, '#8a5738', 2); box(g, 373, 306, 6, 28, '#6e4230'); box(g, 451, 306, 6, 28, '#6e4230');
    }
    ctx.drawImage(scene, 0, 0, W, H);
  }
  function person(ctx, p, t, sleeping) {
    const y = feet(p), walk = p.run > 0 ? Math.sin(p.run) : 0, bob = p.run > 0 ? Math.abs(Math.cos(p.run)) * 2 : Math.sin(t * 2 + p.i) * 0.7;
    ctx.save(); ctx.translate(p.x, y);
    if (sleeping) { ctx.translate(-4, p.bed < 0 ? -7 : -23); ctx.rotate(-Math.PI / 2); ctx.translate(0, 22); }
    else { ctx.fillStyle = 'rgba(50,20,30,.3)'; ctx.beginPath(); ctx.ellipse(0, 1, 13, 3, 0, 0, TAU); ctx.fill(); }
    ctx.scale(p.face, 1); const arm = p.busy ? Math.sin(t * 13) * 0.7 - 1.2 : walk * 0.7;
    box(ctx, -7 + walk * 4, -11, 6, 11, '#40324d', 2); box(ctx, 1 - walk * 4, -11, 6, 11, '#40324d', 2); ctx.translate(0, -bob);
    box(ctx, -10, -32, 20, 24, p.dark, 7); box(ctx, -10, -32, 16, 23, p.coat, 7); box(ctx, -10, -33, 20, 6, '#fff1dc', 3);
    U.circle(ctx, 0, -43, 11, p.skin); ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(-1, -45, 11.6, Math.PI * 0.95, TAU * 0.98); ctx.quadraticCurveTo(2, -48, -12, -42); ctx.fill(); if (p.i === 0) U.circle(ctx, -9, -52, 5, p.hair); if (p.i === 1) box(ctx, -11, -56, 21, 9, '#2b5f63', 4); if (p.i === 2) box(ctx, -13, -48, 6, 17, p.hair, 3);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; if (sleeping) { ctx.beginPath(); ctx.moveTo(1, -42); ctx.lineTo(4, -42); ctx.moveTo(7, -42); ctx.lineTo(10, -42); ctx.stroke(); } else { U.circle(ctx, 3, -43, 1.6, INK); U.circle(ctx, 8, -43, 1.6, INK); ctx.beginPath(); const m = p.mood < 34 ? 1 : p.mood > 48 ? -1 : 0; ctx.moveTo(3, -37 + m); ctx.quadraticCurveTo(5.5, -37 - m * 2, 8, -37 + m); ctx.stroke(); if (p.rest < 0.25) { ctx.strokeStyle = 'rgba(80,50,110,.5)'; ctx.beginPath(); ctx.moveTo(1.5, -40.4); ctx.lineTo(9.5, -40.4); ctx.stroke(); } }
    ctx.translate(2, -27); ctx.rotate(arm); box(ctx, -3, 0, 6, 15, p.dark, 3); U.circle(ctx, 0, 15, 3.3, p.skin); ctx.restore();
  }
  function icon(ctx, kind, x, y) {
    if (kind === 'food') { ctx.fillStyle = '#c9702f'; ctx.beginPath(); ctx.ellipse(x - 1, y - 1, 7, 5, -0.5, 0, TAU); ctx.fill(); box(ctx, x + 3, y + 2, 7, 3, '#efe2cf', 1); } else if (kind === 'sleep') { U.circle(ctx, x, y, 7, '#5a63b8'); U.circle(ctx, x + 3, y - 2, 6, '#fffaf0'); } else if (kind === 'work') { ctx.strokeStyle = '#2f8f6b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x - 1, y + 5); ctx.lineTo(x + 7, y - 5); ctx.stroke(); } else if (kind === 'sad') { ctx.fillStyle = '#4f8fd0'; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.quadraticCurveTo(x + 9, y + 6, x, y + 7); ctx.quadraticCurveTo(x - 9, y + 6, x, y - 8); ctx.fill(); } else for (const d of [-5, 0, 5]) U.circle(ctx, x + d, y, 1.9, '#8b7c8c');
  }
  function bubble(ctx, p, tell, top) {
    const open = tell ? clamp((p.shown - 0.45) * 5, 0, 1) : 0, size = U.phone ? 12 : 12.5; ctx.font = U.font(size * 1.06, 600); const label = p.why, w = lerp(26, ctx.measureText(label).width + 34, open), x = clamp(p.x - w / 2, 8, W - w - 8), y = top;
    box(ctx, x + 2, y + 3, w, 25, 'rgba(40,20,40,.35)', 12); box(ctx, x, y, w, 25, '#fffaf0', 12); poly(ctx, '#fffaf0', [p.x - 5, y + 23], [p.x + 5, y + 23], [p.x, y + 31]);
    if (open < 0.5) return U.text(ctx, '?', x + w / 2, y + 18, '#d3493c', 16, 'center'); icon(ctx, p.icon, x + 15, y + 12.5); if (open > 0.95) U.text(ctx, label, x + 27, y + 17, p.icon === 'work' ? '#1f7a58' : INK, size);
  }

  define('colony-sims', {
    h: H, tip: 'Tap a job to mark it',
    hint: 'Tap the stove, the plants or the roof to ask for work. Nobody has to obey. Read the bubbles, then turn them off and try to guess why your order is left lying.',
    params: [
      { k: 'why', label: 'Say the reason', type: 'bool', v: true },
      { k: 'beds', label: 'Beds', min: 0, max: 3, step: 1, v: 2, unit: '' },
      { k: 'needs', label: 'Needs grow', min: 0.5, max: 4, step: 0.5, v: 1.5, unit: 'x' },
    ],
    init: fresh, update,
    draw(ctx, S, P) {
      house(ctx); const t = S.t, [roof, stove, plant] = S.jobs;
      // the three jobs, broken or done
      if (roof.open) { poly(ctx, '#26325f', [482, 92], [518, 92], [512, 104], [502, 99], [492, 107]); for (let i = 0; i < 7; i++) { const u = (t * 0.55 + i / 7) % 1; U.circle(ctx, 490 + (i * 13) % 24 + Math.sin(t * 2 + i) * 4, 100 + u * 92, 2, '#fff'); } ctx.fillStyle = '#f4f6fd'; ctx.beginPath(); ctx.ellipse(502, UP, 24, 7, 0, Math.PI, TAU); ctx.fill(); } else { ctx.save(); ctx.translate(500, 97); ctx.rotate(-0.06); box(ctx, -24, -5, 48, 11, '#b27a4d', 2); for (const d of [-18, 18]) U.circle(ctx, d, 0, 1.6, '#4a2d2b'); ctx.restore(); }
      if (!stove.open) { const g = ctx.createRadialGradient(184, 310, 0, 184, 310, 150); g.addColorStop(0, `rgba(255,170,70,${0.42 + Math.sin(t * 9) * 0.03})`); g.addColorStop(1, 'rgba(255,170,70,0)'); ctx.fillStyle = g; ctx.fillRect(LEFT - 8, UP + 12, 300, DOWN - UP - 12); for (let i = 0; i < 4; i++) { const u = (t * 0.25 + i / 4) % 1; ctx.globalAlpha = 0.5 * (1 - u); U.circle(ctx, 198 + u * 30, 12 - u * 24, 6 + u * 10, '#dfe3f2'); } ctx.globalAlpha = 1; } else { ctx.fillStyle = 'rgba(50,70,150,.2)'; ctx.fillRect(LEFT - 8, UP + 12, RIGHT - LEFT + 16, DOWN - UP - 12); }
      box(ctx, 178, UP + 12, 11, 74, '#3f3946'); box(ctx, 156, 284, 56, 42, '#4d4656', 5); box(ctx, 152, 280, 64, 7, '#6a6275', 3); box(ctx, 160, 326, 6, 8, '#3f3946'); box(ctx, 202, 326, 6, 8, '#3f3946'); box(ctx, 167, 294, 34, 23, '#241c28', 4); if (!stove.open) { const f = Math.sin(t * 12) * 3; poly(ctx, '#ff7a2f', [171, 316], [178, 300 - f], [184, 308], [190, 298 + f], [197, 316]); poly(ctx, '#ffe07a', [178, 316], [184, 307 + f * 0.5], [190, 316]); }
      box(ctx, 496, 316, 62, 18, '#8a5738', 3); box(ctx, 499, 312, 56, 6, '#4a2f28', 2); for (let i = 0; i < 4; i++) { const x = 506 + i * 14, dry = plant.open, sway = Math.sin(t * 1.6 + i) * 2, c = dry ? '#b09a58' : '#4fae62'; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 312); ctx.quadraticCurveTo(x, 298, x + (dry ? 9 : sway), dry ? 302 : 290); ctx.stroke(); U.circle(ctx, x + (dry ? 10 : sway), dry ? 304 : 288, 5, c); if (!dry) U.circle(ctx, x + sway, 288, 2.6, '#ff8c7a'); }
      BEDS.forEach((x, i) => { if (i >= P.beds) return; box(ctx, x - 31, UP - 17, 62, 12, '#8a5738', 3); box(ctx, x - 33, UP - 30, 6, 30, '#6e4230', 2); box(ctx, x + 28, UP - 20, 5, 20, '#6e4230', 2); box(ctx, x - 27, UP - 23, 56, 9, '#f5ead8', 4); });
      for (let i = 0; i < 3; i++) { box(ctx, TABLE[i] - 8, 294, 16, 6, '#e9e2d6', 3); }
      for (const p of S.people) { person(ctx, p, t, p.asleep); if (p.asleep) { if (p.bed >= 0) box(ctx, BEDS[p.bed] - 10, UP - 31, 39, 15, ['#6f86c9', '#c9708a', '#7fae7a'][p.bed], 6); for (let k = 0; k < 2; k++) { const u = (t * 0.5 + k / 2) % 1; ctx.globalAlpha = 1 - u; U.text(ctx, 'z', p.x - 30 - u * 8, feet(p) - 30 - u * 22, '#fff', 13 + u * 5, 'center'); ctx.globalAlpha = 1; } } }
      for (const j of S.jobs) {
        if (!j.open) { if (j.good > 0) { ctx.globalAlpha = Math.min(1, j.good); U.circle(ctx, j.bx, j.by - 30, 13, '#2f9f74'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(j.bx - 6, j.by - 30); ctx.lineTo(j.bx - 1, j.by - 25); ctx.lineTo(j.bx + 7, j.by - 35); ctx.stroke(); ctx.globalAlpha = 1; } continue; }
        const x = j.bx + (j.id === 'stove' ? -74 : 42), y = j.by + (j.id === 'roof' ? 36 : -12) + Math.sin(t * 4) * 3, px = clamp(x, 92, 560); ctx.lineWidth = 4; if (j.glow) { ctx.globalAlpha = j.glow; U.circle(ctx, px, y, 18 + (1 - j.glow) * 40, null, '#ffd24a'); ctx.globalAlpha = 1; }
        U.circle(ctx, px + 1, y + 3, 17, 'rgba(40,20,40,.35)'); U.circle(ctx, px, y, 17, '#ffd24a'); box(ctx, px - 2.5, y - 10, 5, 12, INK, 2); U.circle(ctx, px, y + 7, 3, INK); if (j.work > 0) { ctx.strokeStyle = '#2f9f74'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(px, y, 17, -Math.PI / 2, -Math.PI / 2 + TAU * j.work); ctx.stroke(); }
      }
      // Bubbles on one floor step up when they would cover each other.
      const tops = []; for (const p of [...S.people].sort((a, b) => a.x - b.x)) { let y = feet(p) - (p.asleep ? 66 : 92); for (const [x, q] of tops) if (Math.abs(x - p.x) < 130 && Math.abs(q - y) < 29) y = q - 29; tops.push([p.x, y]); bubble(ctx, p, P.why, y); }
      for (const q of S.puffs) { ctx.globalAlpha = 1 - q.t / 0.9; U.circle(ctx, q.x + Math.cos(q.a) * q.t * 60, q.y + Math.sin(q.a) * q.t * 60, 4, '#ffe27a'); ctx.globalAlpha = 1; }
      for (let i = 0; i < 46; i++) { const u = (t * (0.05 + (i % 5) * 0.012) + i * 0.137) % 1, x = (i * 97 + Math.sin(t + i) * 12) % W, y = u * H; if (x > LEFT - 20 && x < RIGHT + 20 && y > 76 - Math.max(0, 70 - Math.abs(x - LADDER) * 0.28) && y < 346) continue; U.circle(ctx, x, y, 1.3 + (i % 3) * 0.6, '#fff'); }
      // the panel of one person: what they need, and what weighs on them
      S.people.forEach((p, i) => {
        const x = 14 + i * 206, y = 358, on = i === S.pick; box(ctx, x + 2, y + 3, 200, 36, 'rgba(50,40,80,.3)', 9); box(ctx, x, y, 200, 36, on ? '#fffaf0' : '#efe9f2', 9); U.circle(ctx, x + 19, y + 18, 12, p.coat); U.circle(ctx, x + 19, y + 17, 7.5, p.skin); ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(x + 19, y + 15, 8, Math.PI, TAU); ctx.fill();
        U.text(ctx, p.name, x + 38, y + 23, INK, 13);
        [['food', p.food, 0.25, '#e08a3c'], ['sleep', p.rest, 0.2, '#6a74cf'], ['sad', p.mood / 100, 0.31, '#4f9fd8']].forEach(([kind, v, line, c], k) => { const bx = x + 80 + k * 39, bad = v < line; ctx.save(); ctx.translate(bx + 15, y + 11); ctx.scale(0.72, 0.72); icon(ctx, kind, 0, 0); ctx.restore(); box(ctx, bx, y + 22, 32, 7, '#d4cbdb', 3.5); box(ctx, bx, y + 22, Math.max(4, 32 * v), 7, bad ? '#dd3f3f' : c, 3.5); });
      });
    },
  });
})();
