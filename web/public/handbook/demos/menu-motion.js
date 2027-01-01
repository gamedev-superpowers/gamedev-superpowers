// Two hat machines get the same presses. One sleeps until its slide has ended, the other takes
// every press at once and lets the picture catch up. The stacks of hats show how many presses were heard.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 400, VIEW = W / 2, TAU = Math.PI * 2;
  const MOST = 8, ROWS = 4;
  const SCREEN = { x: 136, y: 58, w: 164, h: 196 };
  const HATS = ['#ef6f5c', '#f4c04e', '#57b894', '#6a8fe0', '#c77bd0', '#f08fb0', '#4fb6c9', '#f29a4a'];
  const INK = '#2f2340';
  // One press each: open the wardrobe, open the hats, put one on, which also leads back home.
  const SCREENS = [{ name: 'Home', color: '#ffd9a0', rows: ['Wardrobe', 'Map', 'Friends', 'Sound'] }, { name: 'Wardrobe', color: '#b9e6d3', rows: ['Hats', 'Boots', 'Capes', 'Belts'] }, { name: 'Hats', color: '#cfc4f5', rows: ['Put it on', 'Color', 'Size', 'Sell'] }];
  const rounded = (ctx, x, y, w, h, r, fill, stroke, lw = 3) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };

  function hat(ctx, x, y, color, tilt = 0, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s); ctx.lineJoin = 'round';
    rounded(ctx, -15, -18, 30, 17, 4, color, INK, 2.5); ctx.fillStyle = 'rgba(30,15,50,0.22)'; ctx.fillRect(4, -17, 9.5, 15); ctx.fillStyle = '#fff3dc'; ctx.fillRect(-13.8, -7.5, 27.6, 4); rounded(ctx, -25, -4, 50, 6, 3, color, INK, 2.5);
    ctx.restore();
  }

  const machine = (waits) => ({ waits, at: 0, pos: 0, clock: 9, hats: 0, lost: 0, heard: 0, drop: 9, bump: 9, sad: 9 });
  const wholeTime = (P) => P.time + (ROWS - 1) * P.stagger / 1000; // seconds until the last row has arrived
  function press(S, P, m) {
    if (m.waits && m.clock < wholeTime(P)) { m.lost++; m.sad = 0; return false; }
    m.heard++; m.bump = 0;
    if (m.at === 2) { m.hats++; m.drop = 0; }
    m.at = (m.at + 1) % 3; m.clock = 0; m.from = m.pos;
    return true;
  }
  function step(m, dt, P) {
    m.clock += dt; m.drop += dt; m.bump += dt; m.sad += dt;
    const k = clamp(m.clock / P.time, 0, 1);
    m.pos = lerp(m.from ?? 0, m.at, 1 - (1 - k) ** 3); // a new press starts from where the picture is now
  }
  const fresh = (S) => Object.assign(S, { pair: [machine(true), machine(false)], presses: 0, end: 0, next: 0.25, drops: [] });

  let back = null;
  function backdrop() {
    if (back) return back;
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2; const c = back.getContext('2d'); c.scale(2, 2);
    for (let i = 0; i < 2; i++) {
      c.save(); c.translate(i * VIEW, 0); c.beginPath(); c.rect(0, 0, VIEW, H); c.clip();
      const sky = c.createLinearGradient(0, 0, 0, 290); sky.addColorStop(0, i ? '#3f8f9b' : '#7b5a9c'); sky.addColorStop(1, i ? '#f6d79b' : '#f2a88e'); c.fillStyle = sky; c.fillRect(0, 0, VIEW, H);
      c.globalAlpha = 0.16; c.fillStyle = '#fff3d0'; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; c.beginPath(); c.moveTo(66, 250); c.lineTo(66 + Math.cos(a) * 500, 250 + Math.sin(a) * 500); c.lineTo(66 + Math.cos(a + 0.22) * 500, 250 + Math.sin(a + 0.22) * 500); c.fill(); } c.globalAlpha = 1;
      c.fillStyle = i ? '#2f6470' : '#553c70'; c.fillRect(0, 286, VIEW, 120); c.fillStyle = i ? '#3d7c86' : '#6c4d88'; c.fillRect(0, 286, VIEW, 7);
      c.fillStyle = 'rgba(25,10,45,0.3)'; c.beginPath(); c.ellipse(218, 330, 96, 9, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(66, 331, 42, 6, 0, 0, TAU); c.fill();
      const { x, y, w, h } = SCREEN; rounded(c, x - 14, y - 14, w + 28, 284, 22, i ? '#f6efe0' : '#e9dfea', INK, 3.5); rounded(c, x - 6, y - 6, w + 12, h + 12, 12, INK);
      c.fillStyle = 'rgba(60,30,80,0.12)'; c.fillRect(x - 12, y + 262, w + 24, 6);
      for (let k = 0; k < 4; k++) { c.fillStyle = 'rgba(60,30,80,0.35)'; rounded(c, x + 106 + k * 12, y + 222, 5, 26, 2.5, 'rgba(60,30,80,0.35)'); }
      c.restore();
    }
    return back;
  }

  function face(ctx, m, P, now) {
    const { x, y, w, h } = SCREEN, asleep = m.waits && m.clock < wholeTime(P);
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 7); ctx.clip();
    SCREENS.forEach(({ name, color, rows }, i) => {
      const off = i - m.pos; if (Math.abs(off) >= 1 && i !== m.at) return;
      ctx.save(); if (P.calm) ctx.globalAlpha = clamp(1 - Math.abs(off), 0, 1); else ctx.translate(off * w, 0);
      ctx.fillStyle = color; ctx.fillRect(x - 1, y, w + 2, h); ctx.fillStyle = 'rgba(47,35,64,0.12)'; ctx.fillRect(x, y, w, 36); U.text(ctx, name, x + 12, y + 24, INK, 16);
      rows.forEach((row, k) => {
        const a = i === m.at && !P.calm ? clamp((m.clock - k * P.stagger / 1000) / Math.min(0.1, P.time), 0, 1) : 1, top = y + 45 + k * 37 + (1 - a) * 14, live = k === 0;
        ctx.globalAlpha *= a; rounded(ctx, x + 9, top, w - 18, 30, 7, live ? INK : 'rgba(255,255,255,0.55)'); U.text(ctx, row, x + 20, top + 20.5, live ? '#fff6e0' : '#6b5b7c', 14); if (a) ctx.globalAlpha /= a;
      });
      ctx.restore();
    });
    if (asleep) { ctx.fillStyle = 'rgba(40,20,60,0.34)'; ctx.fillRect(x, y, w, h); }
    ctx.restore();
    // the button of the machine
    const down = Math.max(0, 1 - Math.min(m.bump, m.sad) * 7) * 5, bx = x + 42, by = y + 234;
    U.circle(ctx, bx, by + 6, 23, INK); ctx.lineWidth = 3; U.circle(ctx, bx, by - 3 + down, 21, asleep ? '#9a8ba6' : '#ef5f58', INK); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(bx - 6, by - 11 + down, 8, 4, -0.5, 0, TAU); ctx.fill();
  }

  define('menu-motion', {
    h: H,
    hint: 'Press fast and watch both stacks of hats. The left menu ignores every press while it moves, and the right one is live at once. Make the slide longer, then very short.',
    play: { controls: 'Space or tap, as fast as you like', tap: 'Space' },
    params: [
      { k: 'time', label: 'Length of the slide', min: 0.05, max: 1, step: 0.05, v: 0.45, unit: 's' },
      { k: 'stagger', label: 'Gap between rows', min: 0, max: 150, step: 10, v: 20, unit: 'ms' },
      { k: 'speed', label: 'Presses a second', min: 1, max: 8, step: 0.5, v: 4, unit: '' },
      { k: 'calm', label: 'Reduced motion: fade', type: 'bool', v: false },
    ],
    init() { const S = { t: 0 }; fresh(S); S.auto = true; return S; },
    update(S, dt, P, I) {
      S.t += dt; if (S.auto !== I.auto) { fresh(S); S.auto = I.auto; }
      for (const m of S.pair) step(m, dt, P);
      for (const d of S.drops) { d.t += dt; if (d.lost) { d.y += d.vy * dt; d.vy += 620 * dt; d.x += d.vx * dt; } }
      S.drops = S.drops.filter((d) => d.t < 0.9);
      if (S.end) { S.end += dt; if (S.end > 2) fresh(S); return; }
      S.next -= dt; let hit = I.pressed.has('Space') || I.pressed.has('Enter') || I.mouse.clicked;
      if (I.auto && S.next <= 0) { hit = true; S.next = 1 / P.speed; }
      if (hit) {
        S.presses++;
        S.pair.forEach((m, i) => { const lost = !press(S, P, m); S.drops.push({ i, lost, t: 0, x: SCREEN.x + 42, y: SCREEN.y + 224, vx: -50 + (S.presses * 37 % 60), vy: -230 }); });
        if (S.pair.some((m) => m.hats >= MOST)) S.end = 0.001;
      }
    },
    draw(ctx, S, P) {
      U.clear?.(ctx, H); ctx.drawImage(backdrop(), 0, 0, W, H);
      U.pair(ctx, H, S.pair.map((m, i) => ({ label: i ? 'Moves, but listens' : 'Waits for the motion', good: !!i, verdict: `${m.lost} of ${S.presses} presses lost`, verdictGood: m.lost ? false : true })), (c, w, top, bottom, i) => {
        const m = S.pair[i], won = S.end && m.hats >= MOST, hop = won ? Math.abs(Math.sin(S.end * 8)) * 10 : 0, squash = m.drop < 0.35 ? Math.sin(clamp((m.drop - 0.18) / 0.17, 0, 1) * Math.PI) * 4 : 0;
        c.drawImage(backdrop(), i * VIEW * 2, top * 2, VIEW * 2, (bottom - top) * 2, 0, top, VIEW, bottom - top);
        face(c, m, P, S.t);
        U.hero(c, 66, 330 - hop, { h: 92, color: i ? '#63d6b0' : '#f58aa8', face: 1 });
        for (let k = 0; k < m.hats; k++) {
          const last = k === m.hats - 1, fall = last ? clamp(m.drop / 0.2, 0, 1) : 1, sway = Math.sin(S.t * 2.4 + k * 0.25) * k * 0.9;
          hat(c, 66 + sway, 252 - hop - k * 18.5 - (1 - fall * fall) * 90 + squash, HATS[k % HATS.length], Math.sin(S.t * 2.4 + k * 0.25) * 0.02 * k);
        }
        for (const d of S.drops) if (d.i === i) {
          c.globalAlpha = clamp(1 - d.t / 0.9, 0, 1); c.lineWidth = 4;
          if (d.lost) { c.strokeStyle = '#ffffff'; c.beginPath(); for (const s of [1, -1]) { c.moveTo(d.x - 9 * s, d.y - 9); c.lineTo(d.x + 9 * s, d.y + 9); } c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4.5; c.strokeStyle = '#ff7f9b'; c.stroke(); }
          else U.circle(c, d.x, SCREEN.y + 231, 22 + d.t * 60, null, '#fff6d8');
          c.globalAlpha = 1;
        }
      });
    },
  });
})();
