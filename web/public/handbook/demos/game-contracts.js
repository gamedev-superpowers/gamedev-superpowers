// Three friends build a game in a toy theatre, and the pink one, who paints, leaves. Two lines on a sheet of paper
// decide whether the painted pieces stay on the stage and how large a slice of the cake goes out of the door.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 410, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const pop = (x) => { const u = clamp(x, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
  const PLAN = 24; // months to finish the game
  const BUILD = 1.5, LEAVE = 1.3, FINISH = 0.7, SHOW = 2.6, LOOP = BUILD + LEAVE + FINISH + SHOW;
  const SIGNED = ['One by one', 'Nothing', 'The art', 'The shares', 'Both'], ORDER = [[false, false], [true, true], [true, false], [false, true]];
  const PINK = '#ff6f9f', BLUE = '#5bb8f5', GOLD = '#ffc145', FLOOR = 318;
  const STAGE = { x: 58, y: 66, w: 312, h: 224 }, CAKE = { x: 512, y: 150, r: 88 }, PAPER = { x: 418, y: 256, w: 206, h: 138 };

  // ------------------------------------------------ the pieces of the game, in the order they get made
  const path = (draw) => { const p = new Path2D(); draw(p); return p; };
  const PIECES = [
    { at: [176, 226], color: '#ff8a4c', body: path((p) => { p.moveTo(-26, 34); p.lineTo(-26, -8); p.lineTo(-24, -36); p.lineTo(-10, -20); p.lineTo(10, -20); p.lineTo(24, -36); p.lineTo(26, -8); p.lineTo(26, 34); p.closePath(); }), face: true },
    { at: [214, 178], color: '#7fd3e6', body: path((p) => p.rect(-156, -112, 312, 224)), back: true },
    { at: [284, 196], color: '#b99cf0', body: path((p) => { p.moveTo(-36, 64); p.lineTo(-36, -38); p.lineTo(-24, -38); p.lineTo(-24, -28); p.lineTo(-8, -28); p.lineTo(-8, -38); p.lineTo(8, -38); p.lineTo(8, -28); p.lineTo(24, -28); p.lineTo(24, -38); p.lineTo(36, -38); p.lineTo(36, 64); p.closePath(); }), door: true },
    { at: [214, 264], color: '#6fbf73', body: path((p) => { p.moveTo(-156, 26); p.lineTo(-156, -12); p.quadraticCurveTo(-90, -40, -20, -8); p.quadraticCurveTo(60, -36, 156, -14); p.lineTo(156, 26); p.closePath(); }) },
    { at: [112, 206], color: '#3f9d6a', body: path((p) => { p.moveTo(-6, 44); p.lineTo(-6, 20); p.lineTo(-26, 20); p.lineTo(-10, -6); p.lineTo(-20, -6); p.lineTo(0, -44); p.lineTo(20, -6); p.lineTo(10, -6); p.lineTo(26, 20); p.lineTo(6, 20); p.lineTo(6, 44); p.closePath(); }) },
    { at: [232, 106], color: '#ffe27a', body: path((p) => p.arc(0, 0, 21, 0, TAU)) },
  ];
  const BACK_TO_FRONT = [1, 5, 2, 4, 3, 0];
  const madeBy = (i, months) => (i + 0.5) / PIECES.length * PLAN <= months || i === 0;

  function piece(ctx, p, x, y, size, t, hop = 0) {
    ctx.save(); ctx.translate(x, y - hop); ctx.scale(size, size);
    if (!p.back) { ctx.save(); ctx.translate(5, 6); ctx.fillStyle = 'rgba(40,16,40,.22)'; ctx.fill(p.body); ctx.restore(); }
    ctx.fillStyle = p.color; ctx.fill(p.body); if (!p.back) { ctx.strokeStyle = '#fff6e2'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke(p.body); }
    if (p.back) { ctx.fillStyle = 'rgba(255,255,255,.75)'; for (const [cx, cy] of [[-95, -66], [92, -52]]) for (const [dx, r] of [[-17, 10], [0, 15], [17, 10]]) U.circle(ctx, cx + dx + Math.sin(t * 0.7 + cx) * 5, cy, r, 'rgba(255,255,255,.8)'); }
    if (p.door) { ctx.fillStyle = '#6b4fa8'; ctx.beginPath(); ctx.arc(0, 30, 11, Math.PI, 0); ctx.lineTo(11, 64); ctx.lineTo(-11, 64); ctx.fill(); ctx.fillRect(-20, -14, 8, 13); ctx.fillRect(12, -14, 8, 13); }
    if (p.face) { U.circle(ctx, -10, -2, 3.6, '#3a1c2c'); U.circle(ctx, 10, -2, 3.6, '#3a1c2c'); ctx.fillStyle = '#fff6e2'; ctx.beginPath(); ctx.ellipse(0, 20, 13, 11, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#3a1c2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-3, 5, 3, 0, Math.PI); ctx.moveTo(6, 5); ctx.arc(3, 5, 3, 0, Math.PI); ctx.stroke(); }
    ctx.restore();
  }

  // ------------------------------------------------ the room, painted once
  let room = null, drapes = null;
  const canvas = (paint) => { const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2); paint(x); return c; };
  function paintRoom() {
    room = canvas((c) => {
      const g = c.createRadialGradient(240, 130, 40, 320, 190, 460); g.addColorStop(0, '#39727a'); g.addColorStop(1, '#173a48'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.035)'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, FLOOR);
      const f = c.createLinearGradient(0, FLOOR, 0, H); f.addColorStop(0, '#a8673f'); f.addColorStop(1, '#7c452c'); c.fillStyle = f; c.fillRect(0, FLOOR, W, H - FLOOR);
      c.fillStyle = 'rgba(60,25,18,.35)'; for (const y of [FLOOR, 340, 368]) c.fillRect(0, y, W, 1.5); for (let k = 0; k < 14; k++) c.fillRect(U.hash(k, 3) * W, [FLOOR, 340, 368][k % 3], 1.5, 26);
      const { x, y, w, h } = STAGE; c.fillStyle = 'rgba(10,20,30,.3)'; c.fillRect(x - 24, y - 20, w + 62, h + 56);
      c.fillStyle = '#8f2f45'; c.fillRect(x - 30, y - 30, w + 60, h + 60); c.fillStyle = '#b53e55'; c.fillRect(x - 24, y - 24, w + 48, h + 48); c.fillStyle = '#e7b95c'; c.fillRect(x - 5, y - 5, w + 10, h + 10);
      c.fillStyle = '#d9b98c'; c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(120,80,45,.3)'; c.lineWidth = 1; for (let k = 1; k < 7; k++) { c.beginPath(); c.moveTo(x, y + k * 32); c.lineTo(x + w, y + k * 32); c.stroke(); }
      c.fillStyle = 'rgba(8,16,24,.3)'; c.beginPath(); c.ellipse(CAKE.x, 236, 76, 9, 0, 0, TAU); c.fill();
      c.fillStyle = '#e9f3f1'; c.fillRect(CAKE.x - 8, 186, 16, 44); c.beginPath(); c.ellipse(CAKE.x, 232, 44, 8, 0, 0, TAU); c.fill(); c.fillStyle = '#b9cfd0'; c.beginPath(); c.ellipse(CAKE.x, 180, 106, 37, 0, 0, TAU); c.fill(); c.fillStyle = '#f5fbf8'; c.beginPath(); c.ellipse(CAKE.x, 175, 106, 37, 0, 0, TAU); c.fill();
    });
    drapes = canvas((c) => {
      const { x, y, w, h } = STAGE;
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(2 * x + w, 0); c.scale(-1, 1); } for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#c93f58' : '#e0536a'; c.beginPath(); c.moveTo(x + k * 9, y); c.quadraticCurveTo(x + k * 9 + 4, y + h * 0.6, x + k * 4, y + h); c.lineTo(x + k * 4 + 7, y + h); c.quadraticCurveTo(x + k * 9 + 16, y + h * 0.5, x + k * 9 + 11, y); c.fill(); } c.restore(); }
      for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#c93f58' : '#e0536a'; c.beginPath(); c.moveTo(x + k * 39, y); c.quadraticCurveTo(x + k * 39 + 19.5, y + 36, x + (k + 1) * 39, y); c.fill(); }
    });
  }

  // ------------------------------------------------ the deal
  const share = (S, P) => (!S.sign[1] ? 1 / 3 : P.leave < P.cliff ? 0 : Math.min(1, P.leave / P.vest) / 3);
  const begin = (S) => { S.t = 0; S.told = false; S.fx.length = 0; };
  const rows = [[PAPER.y + 36, 48], [PAPER.y + 84, 48]];
  function update(S, dt, P, I) {
    S.clock += dt; S.t += dt;
    if (S.choice !== P.signed) { S.choice = P.signed; S.own = P.signed !== SIGNED[0]; if (S.own) S.sign = [P.signed === 'The art' || P.signed === 'Both', P.signed === 'The shares' || P.signed === 'Both']; else S.sign = [...ORDER[S.round % 4]]; begin(S); }
    if (S.leave !== P.leave) { S.leave = P.leave; begin(S); }
    const { x, y } = I.mouse; S.over = -1;
    if (I.mouse.inside && x > PAPER.x) rows.forEach(([top, h], i) => { if (y > top && y < top + h) S.over = i; });
    if (I.mouse.clicked && S.over >= 0) { S.own = true; S.sign[S.over] = !S.sign[S.over]; S.ink[S.over] = 0; S.t = Math.min(S.t, BUILD * 0.8); S.told = false; S.fx.length = 0; }
    if (S.t > LOOP) { S.round++; if (!S.own) { S.sign = [...ORDER[S.round % 4]]; S.ink = [0, 0]; } begin(S); }
    S.ink = S.ink.map((v) => Math.min(1, v + dt * 2.5));
    const gone = ease((S.t - BUILD) / LEAVE), want = S.t > BUILD ? share(S, P) : 1 / 3; S.slice += (want - S.slice) * (1 - Math.exp(-dt * 7)); S.out += ((gone > 0.3 ? 1 : 0) - S.out) * (1 - Math.exp(-dt * 6));
    if (!S.told && S.t > BUILD + LEAVE + FINISH) { S.told = true; if (S.sign[0]) for (const color of ['#ffe27a', '#ff8fb0', '#8fe3ff', '#a8f0a0']) U.fx.add(S.fx, 214, 200, 14, { color, speed: 330, spread: 2.2, life: 1.5, r: 3.4, g: 260 }); }
    U.fx.step(S.fx, dt);
  }

  // A wedge of a round cake seen from above and in front. Angles run clockwise from the right.
  const FLAT = 0.36, TALL = 42;
  function wedge(ctx, a, b, color, side, push) {
    if (b - a < 0.01) return; const m = (a + b) / 2, r = CAKE.r, x = CAKE.x + Math.cos(m) * push, y = CAKE.y - 18 + Math.sin(m) * push * FLAT, P = (q) => [x + Math.cos(q) * r, y + Math.sin(q) * r * FLAT];
    for (const q of [a, b]) { const [px, py] = P(q); ctx.fillStyle = '#f7dfae'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(px, py); ctx.lineTo(px, py + TALL); ctx.lineTo(x, y + TALL); ctx.fill(); ctx.fillStyle = '#e88a9b'; ctx.beginPath(); ctx.moveTo(x, y + 18); ctx.lineTo(px, py + 18); ctx.lineTo(px, py + 24); ctx.lineTo(x, y + 24); ctx.fill(); }
    const from = Math.max(a, 0), to = Math.min(b, Math.PI); if (to > from) { ctx.fillStyle = side; ctx.beginPath(); ctx.ellipse(x, y, r, r * FLAT, 0, from, to); ctx.ellipse(x, y + TALL, r, r * FLAT, 0, to, from, true); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 18, r, r * FLAT, 0, from, to); ctx.ellipse(x, y + 24, r, r * FLAT, 0, to, from, true); ctx.fill(); }
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, r, r * FLAT, 0, a, b); ctx.closePath(); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
  }
  function cake(ctx, S) {
    const s = S.slice, left = Math.PI * 0.72, a = left - s * TAU / 2, b = left + s * TAU / 2, rest = (TAU - (b - a)) / 2, push = S.out * 22 * (s > 0.005 ? 1 : 0);
    // Farthest first. The pink slice faces the front left, so it comes last.
    wedge(ctx, b, b + rest, BLUE, '#3a8fc8', 0); wedge(ctx, b + rest - TAU, a, GOLD, '#d9962a', 0); wedge(ctx, a, b, PINK, '#d2487a', push);
    const say = (m, v, d) => U.text(ctx, `${Math.round(v * 100)}%`, CAKE.x + Math.cos(m) * d, CAKE.y - 13 + Math.sin(m) * d * FLAT, '#2c1a2b', 15, 'center'), other = (1 - s) / 2;
    say(b + rest / 2, other, 52); say(a - rest / 2, other, 52); if (s > 0.07) say(left, s, 56 + push); else U.text(ctx, `${Math.round(s * 100)}%`, CAKE.x - 76, CAKE.y + 92, '#ffd0de', 15, 'center');
    U.text(ctx, 'The money', CAKE.x, 62, '#fff6e2', 16, 'center');
  }

  function paper(ctx, S) {
    const { x, y, w, h } = PAPER; ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-0.015); ctx.translate(-x - w / 2, -y - h / 2);
    ctx.fillStyle = 'rgba(30,10,10,.35)'; ctx.fillRect(x + 5, y + 7, w, h); ctx.fillStyle = '#fff8e6'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#f1e3c2'; ctx.fillRect(x, y, w, 30);
    U.text(ctx, 'Our contract', x + 14, y + 21, '#5b3a2e', 15);
    ['The art is ours', 'Shares are earned'].forEach((label, i) => {
      const top = rows[i][0], on = S.sign[i]; if (S.over === i) { ctx.fillStyle = 'rgba(91,58,46,.1)'; ctx.fillRect(x + 4, top, w - 8, rows[i][1]); }
      ctx.lineWidth = 2; ctx.strokeStyle = on ? '#1f8f63' : '#b79c86'; ctx.strokeRect(x + 14, top + 13, 21, 21); U.text(ctx, label, x + 46, top + 29, on ? '#3b2430' : '#a08a7a', 14.5);
      if (on) { const u = S.ink[i]; ctx.save(); ctx.beginPath(); ctx.rect(x + 10, top + 4, 38 * u, 40); ctx.clip(); ctx.strokeStyle = '#1f8f63'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 18, top + 23); ctx.lineTo(x + 24, top + 30); ctx.lineTo(x + 38, top + 10); ctx.stroke(); ctx.restore(); }
      else { ctx.fillStyle = '#c9b39d'; ctx.fillRect(x + 46, top + 24, 122, 1.5); }
    });
    ctx.restore();
  }

  function draw(ctx, S, P) {
    if (!room) paintRoom(); ctx.drawImage(room, 0, 0, W, H);
    const t = S.t, months = t < BUILD ? P.leave * t / BUILD : t < BUILD + LEAVE ? P.leave : lerp(P.leave, PLAN, clamp((t - BUILD - LEAVE) / FINISH, 0, 1));
    const walk = clamp((t - BUILD - LEAVE * 0.45) / (LEAVE * 0.9), 0, 1), px = lerp(84, -70, walk), end = t > BUILD + LEAVE + FINISH, keep = S.sign[0], show = t - BUILD - LEAVE - FINISH;
    const pulled = keep ? 0 : ease((t - BUILD) / (LEAVE * 0.5));
    ctx.save(); ctx.beginPath(); ctx.rect(STAGE.x, STAGE.y, STAGE.w, STAGE.h); ctx.clip();
    const flying = [];
    for (const i of BACK_TO_FRONT) {
      const p = PIECES[i], [x, y] = p.at, hers = madeBy(i, P.leave), due = (i + 0.5) / PIECES.length * PLAN, shown = pop((months - Math.min(due, hers ? P.leave * 0.6 : due)) / 2.4);
      if (hers && pulled > 0) {
        ctx.save(); ctx.translate(x, y); ctx.globalAlpha = pulled; ctx.strokeStyle = '#7b4a33'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 6]); if (!p.back) { ctx.fillStyle = 'rgba(217,185,140,.9)'; ctx.fill(p.body); ctx.stroke(p.body); } ctx.restore();
        if (pulled < 1) flying.push([p, lerp(x, px + 30, pulled), lerp(y, 360, pulled), Math.max(0.05, 1 - pulled)]);
      } else if (shown > 0) piece(ctx, p, x, y, shown, S.clock, p.face ? Math.abs(Math.sin(S.clock * (end && keep ? 7 : 3.2))) * (end && keep ? 22 : 5) : 0);
    }
    ctx.restore(); ctx.drawImage(drapes, 0, 0, W, H);
    if (end && !keep) { const u = ease(show * 4); ctx.save(); ctx.translate(214, 190); for (const s of [-1, 1]) { ctx.save(); ctx.rotate(s * 0.5); ctx.beginPath(); ctx.rect(-175, -13, 350 * u, 26); ctx.clip(); ctx.fillStyle = '#ffd23f'; ctx.fillRect(-175, -13, 350, 26); ctx.fillStyle = '#2b2230'; for (let k = -10; k < 11; k++) { ctx.beginPath(); ctx.moveTo(k * 34, 13); ctx.lineTo(k * 34 + 15, 13); ctx.lineTo(k * 34 + 31, -13); ctx.lineTo(k * 34 + 16, -13); ctx.fill(); } ctx.restore(); } ctx.restore(); }
    // the board over the stage
    const board = end ? (keep ? 'On sale' : 'Cannot be sold') : `Month ${Math.round(months)}`, sway = Math.sin(S.clock * 2) * 1.2; ctx.fillStyle = '#2b2230'; ctx.fillRect(124, 15 + sway, 180, 34); ctx.strokeStyle = end ? (keep ? '#74e0a6' : '#ff7fa6') : '#e7b95c'; ctx.lineWidth = 3; ctx.strokeRect(124, 15 + sway, 180, 34); U.text(ctx, board, 214, 38 + sway, end ? (keep ? '#8ff0bb' : '#ff9dbb') : '#fff1c9', 17, 'center');
    cake(ctx, S); paper(ctx, S);
    // the three friends
    const bob = (k) => (end && keep ? Math.abs(Math.sin(S.clock * 7 + k)) * 10 : 0);
    for (const [x, color, k] of [[210, BLUE, 0], [318, GOLD, 1]]) { ctx.fillStyle = 'rgba(40,15,15,.3)'; ctx.beginPath(); ctx.ellipse(x, 395, 24, 5, 0, 0, TAU); ctx.fill(); U.hero(ctx, x, 396 - bob(k), { h: 66, color, face: walk > 0 && !end ? -1 : 1, air: bob(k) > 2 }); }
    if (px > -65) {
      ctx.fillStyle = 'rgba(40,15,15,.3)'; ctx.beginPath(); ctx.ellipse(px, 395, 24, 5, 0, 0, TAU); ctx.fill(); U.hero(ctx, px, 396, { h: 66, color: PINK, face: t > BUILD ? -1 : 1, run: walk * 22 });
      if (t > BUILD) { const k = pop((t - BUILD) * 5), bx = px + 34; ctx.fillStyle = '#c98b52'; ctx.fillRect(bx - 20 * k, 394 - 34 * k, 40 * k, 34 * k); ctx.fillStyle = '#e2aa6c'; ctx.fillRect(bx - 23 * k, 394 - 38 * k, 46 * k, 8 * k); if (pulled > 0.5) { ctx.save(); ctx.translate(bx, 394 - 42 * k); ctx.scale(0.5, 0.5); piece(ctx, PIECES[0], 0, -14, 1, 0); ctx.restore(); } }
    }
    for (const [p, x, y, size] of flying) piece(ctx, p, x, y, size, S.clock);
    for (const q of S.fx) { ctx.globalAlpha = clamp(q.life / q.max * 2, 0, 1); ctx.fillStyle = q.color; ctx.fillRect(q.x - q.r, q.y - q.r * 0.6, q.r * 2, q.r * 1.3); } ctx.globalAlpha = 1;
  }

  define('game-contracts', {
    h: H,
    hint: 'The pink painter leaves halfway. Tap the two lines of the contract and watch what stays on the stage, and how large a slice leaves with them.',
    tip: 'Tap a line of the contract',
    fidelity: 'model', modelNote: 'A toy version of two clauses, with equal thirds and a share earned evenly month by month. Who owns unsigned work depends on the country and on the facts. This is not legal advice.',
    params: [
      { k: 'signed', label: 'They signed', type: 'select', options: SIGNED, v: SIGNED[0] },
      { k: 'leave', label: 'The painter leaves after', min: 1, max: 24, step: 1, v: 12, unit: ' months' },
      { k: 'vest', label: 'Full share earned in', min: 6, max: 48, step: 6, v: 24, unit: ' months' },
      { k: 'cliff', label: 'No share before', min: 0, max: 12, step: 1, v: 0, unit: ' months' },
    ],
    init: () => ({ t: 0, clock: 0, round: 0, sign: [false, false], ink: [1, 1], own: false, choice: null, leave: null, slice: 1 / 3, out: 0, over: -1, told: false, fx: [] }),
    update, draw,
  });
})();
