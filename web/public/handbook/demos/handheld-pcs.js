// A PC game on a handheld, on an evening train. The game draws into its own 1280 by 800 picture, so the letters are as small as
// they would be, and a lens shows their pixels. The picture is drawn anew only as often as the frame rate says.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const SW = 1280, SH = 800, SX = 128, SY = 104, K = 0.3; // K: canvas units for one pixel of the handheld
  const R = 60, ZOOM = 1.3;
  const DESK = { text: 12, cap: 'None', quality: 'High', pad: false };
  const LOOK = { Low: { scale: 0.25, joules: 0.1, flies: 0 }, Medium: { scale: 0.5, joules: 0.2, flies: 14 }, High: { scale: 1, joules: 0.36, flies: 40 } };
  const WATTS = 5, GPU = 15, CELL = 40; // the rest of the machine, the most the graphics chip may draw, and the battery in watt hours
  const ITEMS = [['Oak Bow', '#c98a4b', 12], ['Frost Blade', '#7cc8f0', 31], ['Sun Shield', '#f5c64a', 24], ['Moss Cloak', '#7fbf6a', 9], ['Ember Ring', '#f0705a', 17], ['Iron Boots', '#a9b3c4', 14], ['Owl Mask', '#c3aef0', 8], ['Sea Charm', '#4fc3a8', 11], ['Old Lantern', '#ffdf8a', 5], ['Silver Key', '#e6edf2', 1]];

  function power(set) {
    const look = LOOK[set.quality], cap = set.cap === 'None' ? 60 : Number(set.cap), fps = Math.min(cap, GPU / look.joules);
    return { fps, hours: CELL / (WATTS + fps * look.joules) };
  }

  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let picture = null, world = null, back = null;

  function render(S, set) {
    picture ||= sheet(SW, SH); world ||= sheet(SW, SH);
    const c = picture.getContext('2d'), look = LOOK[set.quality], q = look.scale, v = world.getContext('2d'), t = S.t;
    v.setTransform(2 * q, 0, 0, 2 * q, 0, 0);
    U.world(v, 0, 0, 640, 400, { theme: 'castle', line: 320, camera: t * 70, ground: true });
    for (let i = 0; i < 4; i++) U.prop(v, 'tree', 740 - ((t * 70 + i * 230) % 920), 320, 120);
    U.hero(v, 130, 320, { h: 84, color: C.accent, run: t * 9 });
    for (let i = 0; i < look.flies; i++) U.glow(v, (U.hash(i, 1) * 640 - t * 40 * (0.5 + U.hash(i, 3)) + 6400) % 640, 130 + U.hash(i, 2) * 180 + Math.sin(t * 2 + i) * 9, 9, '#ffdf8a', 0.9);
    c.imageSmoothingEnabled = false; c.drawImage(world, 0, 0, SW * q, SH * q, 0, 0, SW, SH);

    const px = set.text, x = 560, w = 680, row = Math.max(50, px * 1.9), font = (n) => { c.font = U.font(n, 600); };
    c.fillStyle = 'rgba(24,18,38,0.93)'; c.beginPath(); c.roundRect(x, 40, w, 720, 18); c.fill();
    c.strokeStyle = '#d9a75e'; c.lineWidth = 5; c.stroke();
    c.textBaseline = 'middle'; c.textAlign = 'left'; font(px * 1.3); c.fillStyle = '#ffdf9e'; c.fillText('Backpack', x + 30, 84);
    const foot = Math.max(70, px * 2.3), rows = Math.min(ITEMS.length, Math.floor((760 - foot - 124) / row)), pick = Math.floor(t / 1.1) % rows;
    font(px);
    for (let i = 0; i < rows; i++) {
      const y = 124 + i * row, [name, color, n] = ITEMS[i], m = y + row / 2;
      c.fillStyle = i === pick ? '#5b4480' : i % 2 ? '#2b2140' : '#33284b'; c.fillRect(x + 18, y + 2, w - 36, row - 4);
      c.fillStyle = color; c.beginPath(); c.roundRect(x + 30, m - 16, 32, 32, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 36, m - 12, 20, 5);
      c.fillStyle = '#f6f0ff'; c.textAlign = 'left'; c.fillText(name, x + 82, m); c.textAlign = 'right'; c.fillStyle = '#9fe6bd'; c.fillText(`+${n} power`, x + w - 36, m);
    }
    const by = 760 - foot / 2, r = Math.max(20, px * 0.85); c.textAlign = 'center';
    if (set.pad) { c.fillStyle = '#4fbf7d'; c.beginPath(); c.arc(x + 60, by, r, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillText('A', x + 60, by + 1); }
    else { c.fillStyle = '#e9e6f2'; c.beginPath(); c.roundRect(x + 60 - r, by - r, r * 2, r * 2, 6); c.fill(); c.fillStyle = '#2b2140'; c.fillText('E', x + 60, by + 1); }
    c.textAlign = 'left'; c.fillStyle = '#f6f0ff'; c.fillText('Wear it', x + 78 + r, by);
    c.textBaseline = 'alphabetic'; const box = c.measureText('x'); S.letter = Math.round(box.actualBoundingBoxAscent + box.actualBoundingBoxDescent);
  }

  const round = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };

  // carriage and machine, painted once. The window stays open for the hills behind it.
  function carriage() {
    if (back) return back;
    back = sheet(W * 2, H * 2); const c = back.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#7b3f3a'); g.addColorStop(1, '#4c2533'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(14, 74, 612, 190, 22); c.fill(); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#e0a765'; c.lineWidth = 7; c.beginPath(); c.roundRect(14, 74, 612, 190, 22); c.stroke(); c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.roundRect(18.5, 78.5, 603, 181, 18); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(320, 384, 300, 24, 0, 0, TAU); c.fill();
    for (const s of [1, -1]) { // sleeves and palms behind the machine
      c.save(); c.translate(320, 0); c.scale(s, 1);
      c.fillStyle = '#2f7f86'; c.beginPath(); c.moveTo(-330, 300); c.quadraticCurveTo(-270, 300, -262, 345); c.lineTo(-215, 410); c.lineTo(-330, 410); c.fill();
      c.fillStyle = '#c98461'; c.beginPath(); c.moveTo(-300, 210); c.quadraticCurveTo(-322, 260, -292, 330); c.quadraticCurveTo(-250, 390, -190, 372); c.lineTo(-200, 250); c.fill();
      c.restore();
    }
    const b = c.createLinearGradient(0, 88, 0, 366); b.addColorStop(0, '#4a4f5f'); b.addColorStop(0.12, '#343846'); b.addColorStop(1, '#22252f');
    c.beginPath(); c.moveTo(70, 90); c.lineTo(570, 90); c.quadraticCurveTo(614, 92, 616, 150); c.lineTo(612, 300); c.quadraticCurveTo(600, 366, 556, 364); c.lineTo(84, 364); c.quadraticCurveTo(40, 366, 28, 300); c.lineTo(24, 150); c.quadraticCurveTo(26, 92, 70, 90); c.closePath(); c.fillStyle = b; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; c.stroke();
    round(c, SX - 9, SY - 9, SW * K + 18, SH * K + 18, 8, '#0b0c10');
    for (const x of [82, 558]) { U.circle(c, x, 140, 24, '#171921'); U.circle(c, x, 138, 17, '#4d5263'); U.circle(c, x, 136, 11, '#616779'); round(c, x - 27, 252, 54, 54, 9, '#191b23'); c.strokeStyle = '#4d5263'; c.lineWidth = 1.5; c.stroke(); }
    c.fillStyle = '#12141a'; c.fillRect(60, 200, 44, 14); c.fillRect(75, 185, 14, 44);
    for (const [x, y, f, n] of [[558, 190, '#e6c34a', 'Y'], [576, 207, '#dd5b5b', 'B'], [540, 207, '#5b8fdd', 'X'], [558, 224, '#4fbf7d', 'A']]) { U.circle(c, x, y, 10, '#12141a'); c.fillStyle = f; c.font = U.font(12, 800); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + 0.5); }
    for (const s of [1, -1]) { c.save(); c.translate(320, 0); c.scale(s, 1); c.strokeStyle = '#dc9870'; c.lineCap = 'round'; c.lineWidth = 27; c.beginPath(); c.moveTo(-298, 296); c.quadraticCurveTo(-284, 244, -250, 226); c.stroke(); c.fillStyle = '#f0b892'; c.beginPath(); c.ellipse(-250, 224, 8, 6, -0.5, 0, TAU); c.fill(); c.restore(); }
    return back;
  }

  function outside(ctx, t) {
    const g = ctx.createLinearGradient(0, 74, 0, 264); g.addColorStop(0, '#f07a5a'); g.addColorStop(0.6, '#ffc46b'); g.addColorStop(1, '#ffe3a1'); ctx.fillStyle = g; ctx.fillRect(10, 70, 620, 198);
    U.circle(ctx, 320, 96, 30, '#fff0c2');
    for (const [speed, high, color, seed] of [[14, 60, '#c8605f', 1], [45, 36, '#8a3f58', 2]]) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(10, 268);
      for (let x = 10; x <= 630; x += 10) ctx.lineTo(x, 190 + seed * 14 - high * (0.6 + 0.5 * U.noise1((x + t * speed) / 90, seed)));
      ctx.lineTo(630, 268); ctx.fill();
    }
    const pole = 680 - ((t * 420) % 1100); ctx.fillStyle = '#4c2533'; ctx.fillRect(pole, 70, 9, 200);
  }

  define('handheld-pcs', {
    h: H,
    hint: 'Drag the lens over the menu to see the letters. Then change the text, the frame rate and the quality, and watch the battery. Each cell is one hour of play.',
    tip: 'Drag the lens',
    fidelity: 'model', modelNote: 'The letters are measured. The battery is a simple model: 40 watt hours, 5 watts for the machine, and a made-up cost for each frame.',
    params: [
      { k: 'text', label: 'Text size', min: 10, max: 36, step: 1, v: 26, unit: 'px' },
      { k: 'cap', label: 'Frame rate limit', type: 'select', options: ['30', '40', '60', 'None'], v: '40' },
      { k: 'quality', label: 'Quality', type: 'select', options: ['Low', 'Medium', 'High'], v: 'Medium' },
      { k: 'pad', label: 'Controller prompts', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, tour: 0, since: 9, lens: { x: 332, y: 200 }, hours: 2, letter: 0, sig: '', own: false, set: { ...DESK }, out: power(DESK) }),
    update(S, dt, P, I) {
      S.t += dt; S.tour += dt; const m = I.mouse, sig = `${P.text}${P.cap}${P.quality}${P.pad}`;
      if (S.sig && sig !== S.sig) S.own = true; S.sig = sig; // somebody is at the sliders: show what they set, and nothing else
      if (!I.auto) S.own = true;
      const desk = !S.own && S.tour % 9 < 2.3, want = desk ? DESK : P; S.desk = desk;
      if (S.set.cap !== want.cap || S.set.quality !== want.quality || S.set.pad !== want.pad) S.since = 9;
      S.set.cap = want.cap; S.set.quality = want.quality; S.set.pad = want.pad; S.set.text += (want.text - S.set.text) * Math.min(1, dt * 9); if (Math.abs(S.set.text - want.text) < 0.3) S.set.text = want.text;
      S.out = power(S.set); S.hours += (S.out.hours - S.hours) * Math.min(1, dt * 6); S.since += dt;
      const goal = m.down ? m : I.auto ? { x: 332 + Math.sin(S.t * 0.9) * 8, y: 212 + Math.sin(S.t * 0.6) * 46 } : S.lens, e = Math.min(1, dt * (m.down ? 20 : 4));
      S.lens.x += (U.clamp(goal.x, SX, SX + SW * K) - S.lens.x) * e; S.lens.y += (U.clamp(goal.y, SY, SY + SH * K) - S.lens.y) * e;
    },
    draw(ctx, S) {
      if (S.since >= 1 / S.out.fps - 0.002 || !picture) { render(S, S.set); S.since = 0; }
      outside(ctx, S.t); ctx.drawImage(carriage(), 0, 0, W, H);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(picture, SX, SY, SW * K, SH * K);

      // the battery: one cell for every hour
      round(ctx, 22, 16, 236, 42, 9, '#2a1520'); round(ctx, 259, 28, 7, 18, 3, '#2a1520');
      const color = S.hours < 2.5 ? '#ff7a6b' : S.hours < 4 ? '#ffd35c' : '#74d6a0';
      for (let i = 0; i < 8; i++) { const f = U.clamp(S.hours - i, 0, 1); round(ctx, 28 + i * 28.2, 22, 25, 30, 4, 'rgba(255,255,255,0.10)'); if (f > 0.03) round(ctx, 28 + i * 28.2, 22, 25 * f, 30, Math.min(4, 12 * f), color); }
      U.text(ctx, `${S.hours.toFixed(1)} hours`, 278, 44, '#fff', 20);
      U.text(ctx, S.desk ? 'Desktop settings' : S.own ? 'Your settings' : 'Handheld settings', 618, 31, S.desk ? '#ffb7a8' : '#a9f0cf', 14, 'right');
      U.text(ctx, `${Math.round(S.out.fps)} fps`, 618, 54, '#fff', 16, 'right');

      const { x, y } = S.lens, px = (x - SX) / K, py = (y - SY) / K;
      ctx.fillStyle = 'rgba(10,5,15,0.3)'; ctx.beginPath(); ctx.arc(x + 4, y + 7, R + 6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 15; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + R * 0.74, y + R * 0.74); ctx.lineTo(x + R * 1.35, y + R * 1.35); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.clip(); ctx.fillStyle = '#0b0c10'; ctx.fillRect(x - R, y - R, R * 2, R * 2);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(picture, x - px * ZOOM, y - py * ZOOM, SW * ZOOM, SH * ZOOM); ctx.imageSmoothingEnabled = true;
      ctx.restore();
      ctx.strokeStyle = '#e0a765'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R - 7, 3.5, 4.5); ctx.stroke();
      const ok = S.letter >= 9, words = ok ? `Letters ${S.letter} px` : `Letters ${S.letter} px, needs 9`;
      ctx.font = U.font(15, 700); const w = ctx.measureText(words).width + 26;
      round(ctx, 320 - w / 2, 367, w, 28, 8, ok ? '#1f7a55' : '#b02f4e'); U.text(ctx, words, 320, 386, '#fff', 14, 'center');
    },
  });
})();
