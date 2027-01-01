// A toy theatre where things of different weight drop on a small knight. One health, drawn as a bar, as hearts or as a
// number, with or without the pale second layer that stays behind and shows how much the last hit cost.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 372, TAU = Math.PI * 2;
  const FLOOR = 268, KX = 320, HEAD = 158, MAX = 100, LOW = 0.25, FLY = 0.5;
  const INK = '#3a1620', CREAM = '#fff1d2', PALE = '#ffd98a', RED = '#e8394a', HOT = '#ff5a3c';
  // what hangs on the ropes: cost is health lost, a negative cost heals
  const THINGS = [
    { name: 'Pebble', x: 92, cost: 6, r: 11 }, { name: 'Boot', x: 190, cost: 18, r: 19 },
    { name: 'Anvil', x: 450, cost: 38, r: 27 }, { name: 'Apple', x: 548, cost: -30, r: 18 },
  ];
  const HANG = 92;
  const SHOW = [[0.4, 0], [1.3, 2], [2.6, 1], [2, 1], [2.4, 3], [2, 2], [2.4, 0], [1.8, 1]]; // seconds to wait, thing

  const path = (c, points, fill, close = true) => { c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); c.fillStyle = fill; c.fill(); };
  const round = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const oval = (c, x, y, rx, ry, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fillStyle = fill; c.fill(); };

  let stage = null;
  function theatre() {
    if (stage) return stage;
    stage = document.createElement('canvas'); stage.width = W * 2; stage.height = H * 2;
    const c = stage.getContext('2d'); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, FLOOR); sky.addColorStop(0, '#3f7f9c'); sky.addColorStop(0.6, '#8cc3b4'); sky.addColorStop(1, '#f3dfa6'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
    const sun = c.createRadialGradient(KX, 178, 10, KX, 178, 190); sun.addColorStop(0, '#fff6d5ee'); sun.addColorStop(0.35, '#fff0c066'); sun.addColorStop(1, '#fff0c000'); c.fillStyle = sun; c.fillRect(0, 0, W, FLOOR);
    const hills = (y, tall, color, seed) => { const p = [[0, FLOOR]]; for (let x = 0; x <= W; x += 8) p.push([x, y - tall * (0.5 + 0.5 * U.noise1(x / 105, seed))]); p.push([W, FLOOR]); c.save(); c.shadowColor = '#1c3a4455'; c.shadowBlur = 10; c.shadowOffsetY = -3; path(c, p, color); c.restore(); };
    hills(222, 46, '#6fa68f', 3); hills(250, 40, '#4c8a72', 8);
    for (const x of [118, 158, 486, 530]) { const h = 54 + (x % 7) * 5; round(c, x - 3, 250 - h * 0.35, 6, h * 0.5, 2, '#5b3a2c'); path(c, [[x - 20, 240 - h * 0.1], [x, 240 - h], [x + 20, 240 - h * 0.1]], '#2f6a58'); path(c, [[x, 240 - h], [x + 20, 240 - h * 0.1], [x, 240 - h * 0.1]], '#00000022'); }
    const wood = c.createLinearGradient(0, FLOOR - 12, 0, H); wood.addColorStop(0, '#c98549'); wood.addColorStop(0.3, '#9a5a30'); wood.addColorStop(1, '#4a2420'); c.fillStyle = wood; c.fillRect(0, FLOOR - 12, W, H);
    c.strokeStyle = '#4a242055'; c.lineWidth = 1.5; for (let i = -9; i <= 9; i++) { c.beginPath(); c.moveTo(KX + i * 42, FLOOR - 12); c.lineTo(KX + i * 66, FLOOR + 24); c.stroke(); }
    round(c, -10, FLOOR + 24, W + 20, H, 0, '#5c1f2a'); round(c, -10, FLOOR + 24, W + 20, 4, 0, '#e0a94c');
    for (const side of [0, 1]) { // folds of the curtains
      c.save(); if (side) { c.translate(W, 0); c.scale(-1, 1); }
      for (let i = 3; i >= 0; i--) { const x = i * 13, g = c.createLinearGradient(x - 8, 0, x + 20, 0); g.addColorStop(0, '#7c1526'); g.addColorStop(0.5, '#d33a45'); g.addColorStop(1, '#6a1022'); c.beginPath(); c.moveTo(x - 14, 0); c.lineTo(x + 24, 0); c.quadraticCurveTo(x + 18, 150, x * 0.62 + 12, 205); c.quadraticCurveTo(x * 0.8 + 16, 240, x + 16, FLOOR + 16); c.lineTo(x - 14, FLOOR + 16); c.fillStyle = g; c.fill(); }
      round(c, -4, 198, 42, 9, 4, '#e9b957'); c.restore();
    }
    for (let i = 0; i < 9; i++) { const x = i * 80, g = c.createLinearGradient(0, 0, 0, 46); g.addColorStop(0, '#7c1526'); g.addColorStop(1, '#d8404a'); c.beginPath(); c.moveTo(x - 42, -2); c.lineTo(x + 42, -2); c.quadraticCurveTo(x + 36, 42, x, 44); c.quadraticCurveTo(x - 36, 42, x - 42, -2); c.fillStyle = g; c.fill(); c.strokeStyle = '#e9b957'; c.lineWidth = 3; c.stroke(); }
    return stage;
  }

  function thing(c, k, x, y, turn = 0, size = 1) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(size, size);
    if (k === 0) { oval(c, 0, 0, 12, 10, '#6f7c86'); oval(c, -2, -2.5, 8, 5, '#a9b6bd'); }
    if (k === 1) { c.beginPath(); c.moveTo(-12, -20); c.lineTo(5, -20); c.lineTo(6, 1); c.quadraticCurveTo(24, 3, 23, 15); c.lineTo(-13, 15); c.closePath(); c.fillStyle = '#8a4b26'; c.fill(); round(c, -14, 13, 38, 6, 2, '#3a1d18'); round(c, -14, -23, 21, 7, 3, '#c98549'); c.strokeStyle = CREAM; c.lineWidth = 2; for (const q of [-9, -2]) { c.beginPath(); c.moveTo(0, q); c.lineTo(8, q - 1); c.stroke(); } }
    if (k === 2) { const g = c.createLinearGradient(0, -20, 0, 22); g.addColorStop(0, '#8693a3'); g.addColorStop(0.4, '#475263'); g.addColorStop(1, '#252c3a'); path(c, [[-38, -18], [30, -18], [30, -4], [12, 1], [10, 10], [22, 20], [-20, 20], [-9, 10], [-11, 1], [-24, -6]], g); round(c, -37, -19, 67, 4, 2, '#b9c6d2'); }
    if (k === 3) { oval(c, -6, 1, 12, 14, '#c9252f'); oval(c, 6, 1, 12, 14, '#e23b3b'); oval(c, -8, -4, 3.5, 5, '#ff9c8a', 0.4); c.strokeStyle = '#5b3a2c'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -10); c.quadraticCurveTo(1, -17, 4, -20); c.stroke(); oval(c, 9, -17, 7, 3.5, '#63a84a', -0.4); }
    c.restore();
  }

  function knight(c, S, low) {
    const hp = S.hp / MAX, down = S.out > 0 ? clamp(S.out * 4, 0, 1) : 0, breathe = Math.sin(S.t * (low ? 9 : 3)) * (low ? 0.025 : 0.012);
    const sq = 1 - S.squash * 0.42 + breathe, wide = 1 + S.squash * 0.3 - breathe;
    oval(c, KX, FLOOR + 3, 52 * wide, 9, '#3a162055');
    c.save(); c.translate(KX + S.shake * Math.sin(S.t * 70) * 5, FLOOR + 1); c.rotate(-down * 1.35 + S.lean); c.translate(0, down * -30); c.scale(wide, sq);
    for (const s of [-1, 1]) round(c, s * 17 - 12, -13, 24, 14, 6, '#3f4b5d');
    // shield arm, body, sword arm
    const coat = c.createLinearGradient(-30, 0, 30, 0); coat.addColorStop(0, '#2c6fa8'); coat.addColorStop(0.5, '#4fa3d6'); coat.addColorStop(1, '#22527f');
    c.beginPath(); c.moveTo(-24, -56); c.lineTo(24, -56); c.quadraticCurveTo(38, -22, 32, -8); c.lineTo(-32, -8); c.quadraticCurveTo(-38, -22, -24, -56); c.fillStyle = coat; c.fill();
    round(c, -34, -23, 68, 7, 3, '#6b3a22'); round(c, -7, -25, 14, 11, 3, '#f0c04e');
    c.save(); c.translate(36, -36); c.rotate(0.35 + S.squash * 0.9 + (low ? 0.5 : 0)); round(c, -3, -54, 7, 44, 3, '#dfe9ef'); round(c, -10, -14, 21, 5, 2, '#f0c04e'); oval(c, 0, -4, 8, 8, '#7d8a9c'); c.restore();
    c.save(); c.translate(-36, -30); c.beginPath(); c.moveTo(-17, -20); c.lineTo(17, -20); c.quadraticCurveTo(18, 12, 0, 22); c.quadraticCurveTo(-18, 12, -17, -20); c.fillStyle = '#d33a45'; c.fill(); c.strokeStyle = '#f0c04e'; c.lineWidth = 3; c.stroke(); round(c, -2.5, -17, 5, 32, 1, CREAM); round(c, -13, -8, 26, 5, 1, CREAM); c.restore();
    // helmet
    const metal = c.createLinearGradient(-34, -110, 34, -50); metal.addColorStop(0, '#f0f6f8'); metal.addColorStop(0.5, '#a9b8c5'); metal.addColorStop(1, '#5e6c80');
    c.beginPath(); c.moveTo(-35, -56); c.quadraticCurveTo(-40, -112, 0, -113); c.quadraticCurveTo(40, -112, 35, -56); c.quadraticCurveTo(0, -46, -35, -56); c.fillStyle = metal; c.fill();
    c.beginPath(); c.moveTo(0, -111); c.quadraticCurveTo(-8, -134, -36, -126); c.quadraticCurveTo(-30, -112, -6, -106); c.fillStyle = RED; c.fill();
    round(c, -27, -90, 54, 23, 9, '#251722'); c.strokeStyle = '#5e6c80'; c.lineWidth = 2; for (const x of [-10, 0, 10]) { c.beginPath(); c.moveTo(x, -62); c.lineTo(x, -55); c.stroke(); }
    const look = S.fly ? clamp((S.fly.x - KX) / 90, -1, 1) * 4 : Math.sin(S.t * 0.9) * 2, hurt = S.squash > 0.15 || S.out > 0;
    for (const s of [-1, 1]) {
      const x = s * 12 + look * (hurt ? 0 : 1);
      if (hurt) { c.strokeStyle = CREAM; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 4, -83); c.lineTo(x + 4, -75); c.moveTo(x + 4, -83); c.lineTo(x - 4, -75); c.stroke(); }
      else { oval(c, x, -79, 5.5, low ? 5 : 7.5, CREAM); oval(c, x + look * 0.4, -79, 2.4, 3.4, '#251722'); }
    }
    if (hp < 0.8) { c.strokeStyle = '#4a5668'; c.lineWidth = 2; c.beginPath(); c.moveTo(20, -108); c.lineTo(13, -101); c.lineTo(19, -97); c.lineTo(14, -92); c.stroke(); }
    if (hp < 0.5) { c.save(); c.translate(-15, -98); c.rotate(-0.5); round(c, -13, -4, 26, 8, 2, CREAM); round(c, -4, -10, 8, 20, 2, '#f7dcb2'); c.restore(); }
    c.restore();
    if (low && !S.out) for (let i = 0; i < 3; i++) { const u = (S.t * 0.9 + i / 3) % 1, s = i % 2 ? 1 : -1; c.globalAlpha = 1 - u; oval(c, KX + s * (42 + u * 16), HEAD + 20 + u * u * 46, 3, 5, '#bfeaff'); c.globalAlpha = 1; }
    if (S.out > 0.3) for (let i = 0; i < 4; i++) { const a = S.t * 3 + i * TAU / 4; star(c, KX - 92 + Math.cos(a) * 30, FLOOR - 62 + Math.sin(a) * 8, 7, '#ffe27a'); }
  }
  function star(c, x, y, r, fill) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fillStyle = fill; c.fill(); }
  function heart(c, x, y, s) { c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.15, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9); }

  // The same two layers fill every shape: the health now, and behind it the chunk that just went.
  function meter(c, S, P, low) {
    const beat = low && !S.out ? 1 + 0.035 * Math.max(0, Math.sin(S.t * 9)) : 1, front = S.hp / MAX, back = P.trace ? S.back : front;
    const y = 332, w = 470, x = KX - w / 2, h = 30, main = low ? HOT : RED, kick = S.shake * 5 * Math.sin(S.t * 60);
    c.save(); c.translate(KX, y + kick); c.scale(beat, beat); c.translate(-KX, -y);
    if (P.kind === 'Number') {
      const lost = Math.round((back - front) * MAX); round(c, KX - 92, y - 27, 184, 54, 27, INK);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = U.font(42, 800); c.fillStyle = low ? HOT : CREAM; c.fillText(String(Math.ceil(S.hp)), KX - (lost ? 34 : 0), y + 15);
      if (lost) { c.font = U.font(30, 800); c.fillStyle = PALE; c.fillText(`-${lost}`, KX + 42, y + 11); }
      c.restore(); return;
    }
    const shape = () => { c.beginPath(); if (P.kind === 'Hearts') for (let i = 0; i < 10; i++) heart(c, x + (i + 0.5) * w / 10, y + 1, 18); else c.roundRect(x, y - h / 2, w, h, 9); };
    c.lineJoin = 'round'; shape(); c.strokeStyle = INK; c.lineWidth = 11; c.stroke(); c.fillStyle = '#45202b'; c.fill();
    c.save(); shape(); c.clip();
    c.fillStyle = PALE; c.fillRect(x, y - 24, w * back, 48); c.fillStyle = main; c.fillRect(x, y - 24, w * front, 48);
    c.fillStyle = '#ffffff44'; c.fillRect(x, y - (P.kind === 'Hearts' ? 12 : 11), w * front, 6);
    if (P.ticks && P.kind === 'Bar') for (let q = 10; q < MAX; q += 10) { const big = q === 50; c.fillStyle = INK; c.fillRect(x + w * q / MAX - 1.25, y - h / 2, 2.5, big ? h : h * 0.55); }
    c.restore(); c.restore();
  }

  function drop(S, k) { if (S.fly || S.out) return; S.fly = { k, t: 0, x: THINGS[k].x, y: HANG }; S.gone[k] = 1; }
  function land(S, P) {
    const { k } = S.fly, { cost } = THINGS[k]; S.fly = null; S.last = k;
    if (cost < 0) { S.hp = Math.min(MAX, S.hp - cost); S.back = Math.max(S.back, S.hp / MAX); for (let i = 0; i < 14; i++) S.bits.push({ x: KX + (Math.random() - 0.5) * 70, y: FLOOR - 20 - Math.random() * 70, vx: 0, vy: -50 - Math.random() * 50, life: 0.9, max: 0.9, color: '#b9ff9a', r: 4, g: 0 }); return; }
    S.hp = Math.max(0, S.hp - cost); S.wait = P.hold; S.shake = Math.min(1, cost / 30); S.hit = cost / 38; S.vs += 5 + cost * 0.28;
    U.fx.add(S.bits, KX, HEAD - 8, 5 + cost / 2, { speed: 90 + cost * 5, life: 0.5, color: '#fff1b8', r: 3 });
    S.rest = { k, x: KX, y: HEAD, vx: 70 + cost, vy: -190, a: 0, life: 1 };
    if (S.hp <= 0) S.out = 0.001;
  }

  define('health-bars', {
    h: H,
    hint: 'Tap a thing on a rope to drop it on the knight. Look at the bar and guess how much it cost. Then turn off the pale trace and try again.',
    tip: 'Tap a thing on a rope',
    params: [
      { k: 'trace', label: 'Show what was just lost', type: 'bool', v: true },
      { k: 'kind', label: 'Shape', type: 'select', options: ['Bar', 'Hearts', 'Number'], v: 'Bar' },
      { k: 'hold', label: 'Wait before it drains', min: 0, max: 1.5, step: 0.1, v: 0.7, unit: 's' },
      { k: 'ticks', label: 'Cut the bar into tens', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, hp: MAX, back: 1, wait: 0, fly: null, rest: null, gone: [0, 0, 0, 0], squash: 0, vs: 0, shake: 0, hit: 0, lean: 0, out: 0, bits: [], step: 0, clock: SHOW[0][0], over: -1 }),
    update(S, dt, P, I) {
      S.t += dt;
      const { mouse } = I; S.over = -1;
      THINGS.forEach((q, k) => { if (Math.hypot(mouse.x - q.x, mouse.y - HANG) < 44 && mouse.inside) S.over = k; });
      if (mouse.clicked) { const k = THINGS.findIndex((q) => Math.abs(mouse.x - q.x) < 48 && mouse.y < 160); if (k >= 0) drop(S, k); }
      ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((key, k) => { if (I.pressed.has(key)) drop(S, k); });
      if (I.auto && !S.fly && !S.out) { S.clock -= dt; if (S.clock <= 0) { drop(S, SHOW[S.step % SHOW.length][1]); S.step++; S.clock = SHOW[S.step % SHOW.length][0]; } }
      if (S.fly) { const f = S.fly, from = THINGS[f.k]; f.t += dt; const u = clamp(f.t / FLY, 0, 1); f.x = lerp(from.x, KX, u); f.y = lerp(HANG, HEAD - 12, u * u) - 46 * 4 * u * (1 - u) * 0.6; if (u >= 1) land(S, P); }
      S.gone = S.gone.map((g, k) => (S.fly?.k === k ? 1 : Math.max(0, g - dt * 1.6)));
      if (S.rest) { const r = S.rest; r.vy += 620 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += dt * 4; r.life -= dt; if (r.y > FLOOR - 8) { r.y = FLOOR - 8; r.vy *= -0.35; r.vx *= 0.6; } if (r.life <= 0) S.rest = null; }
      // the squash is a spring, so a heavy thing makes the knight wobble longer
      S.vs += (-S.squash * 260 - S.vs * 11) * Math.min(dt, 0.03); S.squash = clamp(S.squash + S.vs * Math.min(dt, 0.03), -0.25, 0.9);
      S.shake = Math.max(0, S.shake - dt * 3); S.hit = Math.max(0, S.hit - dt * 2);
      // the back layer: wait, then drain at a steady speed
      const front = S.hp / MAX; S.wait -= dt; if (S.wait <= 0) S.back = Math.max(front, S.back - 0.6 * dt); S.back = Math.max(S.back, front);
      if (S.out) { S.out += dt; if (S.out > 2) { S.out = 0; S.hp = MAX; S.back = 1; S.vs = 3; S.step = 0; S.clock = 0.9; U.fx.add(S.bits, KX, FLOOR - 50, 30, { speed: 160, life: 0.8, color: '#b9ff9a', r: 4, g: 60 }); } }
      U.fx.step(S.bits, dt);
    },
    draw(ctx, S, P) {
      const low = S.hp / MAX <= LOW; ctx.drawImage(theatre(), 0, 0, W, H);
      THINGS.forEach((q, k) => {
        const sway = Math.sin(S.t * 1.4 + k * 1.7) * 0.06, up = S.gone[k], y = HANG - 120 * U.clamp(up * 1.2, 0, 1), big = S.over === k ? 1.15 : 1;
        ctx.strokeStyle = '#f4dca0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q.x, -5); ctx.lineTo(q.x + sway * 60, Math.max(-4, y - 16)); ctx.stroke();
        if (S.fly?.k !== k && up < 0.9) { thing(ctx, k, q.x + sway * 80, y, sway * 2, big); if (up < 0.1) { ctx.globalAlpha = 1; round(ctx, q.x - 34, y + 31, 68, 20, 10, '#3a1620cc'); U.text(ctx, q.name, q.x, y + 45, CREAM, 12, 'center'); } }
      });
      if (S.rest) { ctx.globalAlpha = U.clamp(S.rest.life * 3, 0, 1); thing(ctx, S.rest.k, S.rest.x, S.rest.y, S.rest.a * 0.6, 0.9); ctx.globalAlpha = 1; }
      knight(ctx, S, low);
      if (S.fly) { const f = S.fly; thing(ctx, f.k, f.x, f.y, f.t * 5, 1.1); }
      if (S.hit > 0) { const r = 20 + (1 - S.hit) * 70; ctx.globalAlpha = S.hit; ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 7 * S.hit; ctx.beginPath(); ctx.arc(KX, HEAD - 6, r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
      for (const b of S.bits) { ctx.globalAlpha = clamp(b.life / b.max, 0, 1); star(ctx, b.x, b.y, b.r + 2, b.color); } ctx.globalAlpha = 1;
      if (low) { const a = 0.20 + 0.14 * Math.sin(S.t * 9), g = ctx.createRadialGradient(KX, 180, 190, KX, 180, 400); g.addColorStop(0, '#ff2a2a00'); g.addColorStop(1, '#ff1a2a'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      meter(ctx, S, P, low);
    },
  });
})();
