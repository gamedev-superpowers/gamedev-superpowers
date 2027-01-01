// Floating-point errors. Equal drops fill one tank, and two doors listen to the same total. One asks whether it is exactly 1, the other whether it is close enough.
// The sums are the real ones of this computer, in 64 or in 32 bits, so a drop of 0.25 opens both doors and a drop of 0.1 does not.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 384, TAU = Math.PI * 2;
  const GROUND = 346, DOORS = [108, 532], TANK = { x: 320, w: 104, top: 158, bottom: 322 }, FULL = 186; // FULL: where the line of 1 is
  const WAIT = 3.4; // seconds to look at the result before the tank empties
  const INK = '#2b2350', GOOD = '#3fbf8a', BAD = '#e84a6f', CREAM = '#fff3dc';
  const TOLERANCE = { '0.15': 0.15, '0.01': 0.01, '0.000001': 1e-6, '0': 0 };

  const store = (P) => (P.bits === '32-bit' ? Math.fround : (v) => v);
  const shown = (P, v) => (P.bits === '32-bit' ? String(Number(v.toPrecision(8))) : String(v));
  // How far the next number that can be stored is, just under 1 (or just over it).
  const tick = (P, over) => (P.bits === '32-bit' ? 2 ** -24 : 2 ** -53) * (over ? 2 : 1);
  const level = (v) => lerp(TANK.bottom - 6, FULL, Math.min(v, 1.12));

  const round = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const arch = (c, x, w, h, fill) => { c.beginPath(); c.moveTo(x - w, GROUND); c.lineTo(x - w, GROUND - h + w); c.arc(x, GROUND - h + w, w, Math.PI, 0); c.lineTo(x + w, GROUND); c.fillStyle = fill; c.fill(); };
  const words = (c, label, x, y, size, color, rim, align = 'center') => { c.font = U.font(size, 800); c.textAlign = align; c.textBaseline = 'alphabetic'; if (rim) { c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = rim; c.strokeText(label, x, y); } c.fillStyle = color; c.fillText(label, x, y); };

  let wall;
  function paint() {
    wall = document.createElement('canvas'); wall.width = W * 2; wall.height = H * 2;
    const c = wall.getContext('2d'), random = U.rng(21); c.scale(2, 2);
    c.fillStyle = '#4b3a86'; c.fillRect(0, 0, W, H);
    for (let y = -6, row = 0; y < GROUND; y += 29, row++) for (let x = (row % 2) * -32; x < W; x += 64) {
      round(c, x + 1.5, y + 1.5, 61, 26, 6, ['#58469a', '#5f4ca4', '#523f92', '#6754ad'][Math.floor(random() * 4)]); c.fillStyle = '#8a76cf44'; c.fillRect(x + 7, y + 4, 49, 2.5);
    }
    const glow = c.createRadialGradient(320, 190, 30, 320, 190, 360); glow.addColorStop(0, '#ffcf8a66'); glow.addColorStop(0.5, '#ff9f8a1c'); glow.addColorStop(1, '#1b124499'); c.fillStyle = glow; c.fillRect(0, 0, W, GROUND);
    for (const x of DOORS) { // a passage with daylight behind each door, and a pipe from the tank
      const from = x < 320 ? 320 - TANK.w / 2 : 320 + TANK.w / 2, to = x < 320 ? x + 62 : x - 62;
      for (const [color, width, up] of [[INK, 21, 0], ['#d98b45', 15, 0], ['#ffc27a', 4, -4]]) { c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.moveTo(from, 292 + up); c.lineTo(to, 292 + up); c.stroke(); }
      round(c, (from + to) / 2 - 7, 279, 14, 26, 4, '#b56c37');
      arch(c, x, 70, 196, INK); arch(c, x, 66, 192, '#e8a35c'); arch(c, x, 58, 180, '#8b4f5c');
      for (let k = 0; k < 7; k++) { const a = Math.PI + (k + 0.5) / 7 * Math.PI, y = GROUND - 126; c.strokeStyle = '#b9743f'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + Math.cos(a) * 57, y + Math.sin(a) * 57); c.lineTo(x + Math.cos(a) * 66, y + Math.sin(a) * 66); c.stroke(); }
      const day = c.createLinearGradient(0, 170, 0, GROUND); day.addColorStop(0, '#8fe3ea'); day.addColorStop(0.7, '#fff3c9'); day.addColorStop(0.71, '#8fd07a'); day.addColorStop(1, '#5cb376'); arch(c, x, 52, 174, day);
      U.circle(c, x + 18, 216, 13, '#fffbe6');
    }
    c.fillStyle = '#2f2460'; c.fillRect(0, GROUND, W, H); c.fillStyle = '#7a66bd'; c.fillRect(0, GROUND, W, 7);
    for (let x = 0; x < W; x += 80) { c.fillStyle = '#231a4c'; c.fillRect(x, GROUND + 7, 2, 40); }
  }

  // A door that sleeps, and lifts when its test says yes.
  function door(c, x, open, t, grumpy) {
    c.save(); arch(c, x, 52, 174, 'transparent'); c.clip(); c.translate(0, -open * 168);
    arch(c, x, 52, 174, '#c9584f'); arch(c, x, 46, 167, '#e2735f');
    c.strokeStyle = '#b54a47'; c.lineWidth = 3; c.beginPath(); for (const k of [-24, 0, 24]) { c.moveTo(x + k, 170); c.lineTo(x + k, GROUND); } c.stroke();
    for (const y of [208, 322]) { round(c, x - 52, y, 104, 11, 2, '#ffc061'); for (const k of [-38, 0, 38]) U.circle(c, x + k, y + 5.5, 3, '#b56c37'); }
    const awake = open > 0.02 || grumpy;
    for (const k of [-19, 19]) {
      if (awake) { U.circle(c, x + k, 254, 12, CREAM); U.circle(c, x + k + clamp((320 - x) / 40, -4, 4), 252, 6, INK); if (grumpy) { c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(x + k * 1.75, 236); c.lineTo(x + k * 0.35, 246); c.stroke(); } }
      else { c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(x + k, 249, 10, 0.3, Math.PI - 0.3); c.stroke(); }
    }
    c.strokeStyle = INK; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); if (grumpy) c.arc(x, 300, 15, Math.PI + 0.5, -0.5); else if (open > 0.02) c.arc(x, 274, 15, 0.4, Math.PI - 0.4); else c.ellipse(x, 284, 6, 4 + Math.sin(t * 2) * 2.5, 0, 0, TAU); c.stroke();
    c.restore();
  }

  function test(S, P) {
    const off = Math.abs(S.sum - 1);
    return [S.sum === 1, off <= TOLERANCE[P.close]];
  }
  const empty = (S) => { S.sum = 0; S.n = 0; S.hold = 0; S.drain = 0.6; S.drop = null; S.fall = 0.15; };

  define('floating-point-errors', {
    h: H,
    play: { controls: 'press, or Space, to let a drop fall', tap: 'Space' },
    hint: 'Each drop adds the same amount, and both doors should open at 1. The glass shows how far the total is from 1. Try drops of 0.25 and of 0.1, in 64 and in 32 bits. Then make "close enough" so small that it stops working.',
    params: [
      { k: 'drop', label: 'One drop adds', type: 'select', options: ['0.05', '0.1', '0.2', '0.25'], v: '0.1' },
      { k: 'bits', label: 'Kind of number', type: 'select', options: ['64-bit', '32-bit'], v: '64-bit' },
      { k: 'close', label: 'Close enough means within', type: 'select', options: Object.keys(TOLERANCE), v: '0.000001' },
    ],
    init: (P) => { // the first tank starts almost half full, so the doors answer soon
      const fix = store(P), add = Number(P.drop), n = Math.round(0.4 / add); let sum = 0; for (let k = 0; k < n; k++) sum = fix(sum + fix(add));
      return { t: 0, sum, n, hold: 0, drain: 0, seen: sum, drop: null, fall: 0.05, queue: 0, lens: 0, open: [0, 0], ripple: 0, key: P.drop + P.bits, runs: [0, 0] };
    },
    update(S, dt, P, I) {
      S.t += dt;
      const key = P.drop + P.bits; if (key !== S.key) { S.key = key; empty(S); }
      const add = Number(P.drop), need = Math.round(1 / add), full = S.n >= need, fix = store(P);
      S.drain = Math.max(0, S.drain - dt);
      if (I.auto) { S.fall -= dt; if (!full && !S.drop && !S.drain && S.fall <= 0) { S.drop = { y: 74, v: 160 }; S.fall = 0.02; } }
      else if (I.mouse.clicked || I.pressed.has('Space')) { if (full && S.hold > 0.6) { empty(S); S.queue = 1; } else S.queue = Math.min(S.queue + 1, 4); }
      if (!I.auto && S.queue && !full && !S.drop && !S.drain) { S.drop = { y: 74, v: 160 }; S.queue--; }
      if (full) S.queue = 0;

      if (S.drop) {
        S.drop.v += 3400 * dt; S.drop.y += S.drop.v * dt;
        if (S.drop.y >= level(S.sum) - 4) { S.sum = fix(S.sum + fix(add)); S.n++; S.drop = null; S.ripple = 1; } // the whole lesson is this addition
      }
      S.seen += (S.sum - S.seen) * (1 - Math.exp(-(S.drain ? 9 : 16) * dt)); S.ripple *= Math.exp(-3 * dt);
      if (S.n >= need) { S.hold += dt; if (S.hold > WAIT && I.auto) empty(S); }
      const yes = test(S, P), rate = 1 - Math.exp(-7 * dt);
      S.lens += ((S.n >= need ? 1 : 0) - S.lens) * rate;
      for (let i = 0; i < 2; i++) { S.open[i] += ((yes[i] ? 1 : 0) - S.open[i]) * rate; S.runs[i] = S.open[i] > 0.6 ? Math.min(1, S.runs[i] + dt * 0.5) : S.n < need ? Math.max(0, S.runs[i] - dt * 2.5) : S.runs[i]; }
    },
    draw(ctx, S, P) {
      if (!wall) paint();
      ctx.drawImage(wall, 0, 0, W, H);
      const need = Math.round(1 / Number(P.drop)), full = S.n >= need, yes = test(S, P), off = S.sum - 1;

      DOORS.forEach((x, i) => {
        const side = i ? -1 : 1, out = S.runs[i], stand = x + side * 84;
        const robot = (k, h, alpha) => { ctx.globalAlpha = alpha; U.hero(ctx, k, GROUND + 2, { h, color: i ? '#3fbfb5' : '#f2617a', face: -side, run: out > 0 && out < 1 ? S.t * 16 : undefined }); ctx.globalAlpha = 1; };
        if (out > 0.5) robot(lerp(x + side * 42, x, (out - 0.5) * 2), lerp(56, 40, (out - 0.5) * 2), 1 - clamp((out - 0.8) * 5, 0, 1));
        door(ctx, x, S.open[i], S.t, full && S.hold > 0.25 && !yes[i]);
        if (out <= 0.5) robot(lerp(stand, x + side * 42, out * 2), 56, 1);
        // the question over the door
        const label = i ? 'close to 1?' : 'exactly 1?', lit = full || yes[i], color = !lit ? '#b9a7ef' : yes[i] ? GOOD : BAD;
        round(ctx, x - 66, 104, 132, 34, 10, INK); round(ctx, x - 62, 108, 124, 26, 7, lit ? color : '#3b2f6b'); words(ctx, label, x, 127, 16, lit ? '#ffffff' : CREAM);
        if (lit) words(ctx, yes[i] ? 'true' : 'false', x, 94, 20, yes[i] ? '#8ff0bd' : '#ffa0b6', INK);
      });

      // The tank, the spout and the drop.
      const { x, w, top, bottom } = TANK, l = x - w / 2, y = level(Math.max(0, S.seen));
      round(ctx, l - 8, top - 6, w + 16, GROUND - top + 8, 14, INK); round(ctx, l - 3, bottom, w + 6, GROUND - bottom, 6, '#d98b45'); ctx.fillStyle = '#ffc27a'; ctx.fillRect(l + 3, bottom + 4, w - 6, 4);
      round(ctx, l, top, w, bottom - top, 8, '#332a66');
      ctx.save(); ctx.beginPath(); ctx.roundRect(l, top, w, bottom - top, 8); ctx.clip();
      const wave = (k) => Math.sin(k * 0.09 + S.t * 5) * (1 + S.ripple * 4), brew = ctx.createLinearGradient(0, FULL, 0, bottom); brew.addColorStop(0, '#62f0d2'); brew.addColorStop(1, '#1c9fb8');
      ctx.fillStyle = brew; ctx.beginPath(); ctx.moveTo(l, bottom); for (let k = 0; k <= w; k += 8) ctx.lineTo(l + k, y + wave(k)); ctx.lineTo(l + w, bottom); ctx.fill();
      ctx.strokeStyle = '#d6fff4'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k <= w; k += 8) ctx.lineTo(l + k, y + wave(k)); ctx.stroke();
      for (let k = 0; k < 6; k++) { const up = (S.t * (22 + k * 5) + k * 41) % 150, by = bottom - up; if (by > y + 8) U.circle(ctx, l + 14 + k * 15 + Math.sin(S.t * 2 + k) * 3, by, 2 + k % 3, '#d6fff455'); }
      ctx.restore();
      ctx.fillStyle = '#ffffff2e'; ctx.fillRect(l + 8, top + 8, 9, bottom - top - 18);
      for (let k = 1; k <= need; k++) { const at = level(k / need); ctx.fillStyle = k === need ? '#ffe08a' : '#ffffff77'; ctx.fillRect(l, at - 1, k === need ? w : 12, k === need ? 3 : 2); }
      if (!U.phone || S.lens < 0.1) words(ctx, '1', l - 22, FULL + 7, 20, '#ffe08a', INK);

      round(ctx, x - 64, -10, 128, 40, 12, INK); round(ctx, x - 60, -10, 120, 36, 10, '#d98b45'); round(ctx, x - 17, 20, 34, 36, 8, INK); round(ctx, x - 13, 20, 26, 32, 6, '#ffc27a');
      if (S.drop) { const d = S.drop.y; ctx.fillStyle = '#62f0d2'; ctx.beginPath(); ctx.moveTo(x, d - 16); ctx.quadraticCurveTo(x + 11, d, x + 8, d + 5); ctx.arc(x, d + 4, 8.5, 0.1, Math.PI - 0.1); ctx.quadraticCurveTo(x - 11, d, x, d - 16); ctx.fill(); U.circle(ctx, x - 3, d + 3, 2.2, '#eafffa'); }

      // A glass over the line of 1. Inside it one step is the distance to the next number that can be stored.
      if (S.lens > 0.02) {
        const k = S.lens, r = 62 * k, cy = FULL + 22, over = off > 0, step = tick(P, over), steps = clamp(off / step, -3, 3), gap = 25;
        ctx.strokeStyle = INK; ctx.lineWidth = 17 * k; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + r * 0.72, cy + r * 0.72); ctx.lineTo(x + r * 1.28, cy + r * 1.28); ctx.stroke(); ctx.strokeStyle = '#d98b45'; ctx.lineWidth = 10 * k; ctx.stroke(); ctx.lineCap = 'butt';
        U.circle(ctx, x, cy, r + 7, INK); U.circle(ctx, x, cy, r + 4, '#ffc27a'); U.circle(ctx, x, cy, r, '#241c4d');
        ctx.save(); ctx.beginPath(); ctx.arc(x, cy, r, 0, TAU); ctx.clip();
        const one = cy - (off < 0 ? 16 : off > 0 ? -16 : 0), at = one - steps * gap;
        ctx.fillStyle = '#35c9b4'; ctx.fillRect(x - r, at, r * 2, r * 2 + 40); ctx.fillStyle = '#d6fff4'; ctx.fillRect(x - r, at - 2, r * 2, 4);
        for (let n = -4; n <= 4; n++) { ctx.fillStyle = '#ffffff88'; ctx.fillRect(x - r, one - n * gap - 1, 20, 2); }
        ctx.fillStyle = '#ffe08a'; ctx.fillRect(x - r, one - 2, r * 2, 4);
        words(ctx, '1', x + 2, one + (off > 0 ? 22 : -8), 19, '#ffe08a', INK);
        if (off) { ctx.strokeStyle = BAD; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 30, one); ctx.lineTo(x + 30, at); ctx.stroke(); }
        ctx.restore();
      }

      // What the game wanted, and what it got.
      const exact = off === 0, text = shown(P, S.sum), wide = 214;
      round(ctx, x - wide / 2, GROUND + 2, wide, 32, 10, '#17103a'); round(ctx, x - wide / 2 + 3, GROUND + 5, wide - 6, 26, 8, '#2a2054');
      words(ctx, text, x, GROUND + 24, text.length > 12 ? 17 : 19, !full ? CREAM : exact ? '#8ff0bd' : '#ffa0b6');
      words(ctx, `${Math.min(S.n, need)} × ${P.drop}`, x + 76, 78, 17, CREAM, INK, 'left');
    },
  });
})();
