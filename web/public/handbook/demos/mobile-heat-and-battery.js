// Two phones under a heat camera, twenty minutes of play in a few seconds. Left: as fast as it can, until the phone slows itself down.
// Right: the game limits itself. Each phone warms by its power and cools through its case; the picture around them is a heat equation on a grid.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 390, TAU = Math.PI * 2;
  const GW = 80, GH = 33, CELL = 8, TOP = 0; // the heat grid, 8 canvas units a cell
  const BODY = { w: 262, h: 152, y: 46 }, BX = [30, 348], SCR = { x: 32, y: 15, w: 214, h: 122 };
  const END = 20, RATE = 1.6; // minutes of play, and minutes in one second
  const HOT = 45, CALM = 42.5; // degrees where the phone takes its speed away and gives it back
  const LOSS = 7, TAU_MIN = 4.5; // degrees for every watt once it has settled, and minutes it takes to get most of the way
  const SIZES = [1, 0.85, 0.72, 0.6, 0.5];
  const SAMPLES = 200;

  // ---- phones ----
  const phone = (room) => ({ T: room, slow: false, notch: 0, over: 0, under: 0, fps: 60, size: 1, log: new Float32Array(SAMPLES).fill(-1), road: 0, show: 9, air: 0, picture: null });
  function step(p, min, P, i) {
    const cap = i ? (p.notch >= SIZES.length ? Math.min(30, P.cap) : P.cap) : 60; p.size = SIZES[Math.min(p.notch, SIZES.length - 1)];
    const work = p.size * p.size, clock = p.slow ? 0.5 : 1; // a pixel costs the same wherever it is, so the work follows the area
    p.fps = Math.min(cap, (60 * clock) / work);
    const watts = 1 + 4 * (p.fps / 60) * work * (p.slow ? 0.5 : 1); // a slower chip also runs at a lower voltage
    const loss = p.air ? LOSS * 0.45 : LOSS, settle = P.room + watts * loss;
    const before = p.T; p.T += (settle - p.T) * (1 - Math.exp(-min / (TAU_MIN * (loss / LOSS))));
    if (p.T > HOT) p.slow = true; else if (p.T < CALM) p.slow = false;
    if (!i || !P.adapt) { p.notch = 0; return; }
    p.over = p.T > 41.5 && p.T > before ? p.over + min : 0; p.under = p.T < 38 ? p.under + min : 0;
    if (p.over > 0.5) { p.notch = Math.min(SIZES.length, p.notch + 1); p.over = 0; } // warm and still rising: one notch. Much slower on the way back
    if (p.under > 3) { p.notch = Math.max(0, p.notch - 1); p.under = 0; }
  }

  // ---- heat camera ----
  const RAMP = [[18, 10, 8, 38], [25, 38, 14, 92], [30, 104, 22, 128], [35, 190, 42, 104], [39, 238, 92, 48], [43, 255, 168, 44], [47, 255, 238, 130], [54, 255, 255, 240]];
  const LUT = new Uint8ClampedArray(256 * 3);
  for (let n = 0; n < 256; n++) {
    const t = 18 + n * 36 / 255; let k = 0; while (k < RAMP.length - 2 && t > RAMP[k + 1][0]) k++;
    const a = RAMP[k], b = RAMP[k + 1], f = U.clamp((t - a[0]) / (b[0] - a[0]), 0, 1); for (let c = 0; c < 3; c++) LUT[n * 3 + c] = U.lerp(a[c + 1], b[c + 1], f);
  }
  const heat = (t) => { const n = U.clamp(Math.round((t - 18) * 255 / 36), 0, 255) * 3; return `rgb(${LUT[n]},${LUT[n + 1]},${LUT[n + 2]})`; };
  // What each cell is made of: 0 table, 1 and 2 a phone, 3 a hand. Hands come from below and hold the outer sides.
  const MADE = new Uint8Array(GW * GH), CHIP = new Float32Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const px = (x + 0.5) * CELL, py = (y + 0.5) * CELL, n = y * GW + x;
    for (let i = 0; i < 2; i++) for (const side of [0, 1]) {
      const hx = BX[i] + (side ? BODY.w + 4 : -4), dir = side ? 1 : -1, v = (py - 128) / 135;
      if (v > 0 && Math.abs(px - (hx + dir * 4 - dir * v * 6)) < 13 + v * 5) MADE[n] = 3;
    }
    for (let i = 0; i < 2; i++) if (px > BX[i] && px < BX[i] + BODY.w && py > BODY.y && py < BODY.y + BODY.h) { MADE[n] = 1 + i; const d = Math.hypot(px - BX[i] - 40, py - BODY.y - 22); CHIP[n] = 7 * Math.exp(-d * d / 5200) - 3; }
  }
  function spread(S, P) {
    const a = S.grid, b = S.spare;
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const n = y * GW + x, t = a[n], made = MADE[n];
      const around = a[x ? n - 1 : n] + a[x < GW - 1 ? n + 1 : n] + a[y ? n - GW : n] + a[y < GH - 1 ? n + GW : n] - 4 * t;
      const pull = made === 3 ? 0.3 * (33 - t) : made ? 0.25 * (S.p[made - 1].T + CHIP[n] - t) : 0.03 * (Math.min(P.room, 30) - 3 - t);
      b[n] = t + 0.2 * around + pull;
    }
    S.grid = b; S.spare = a;
  }

  // ---- the game on the phones: a kart on a coast road ----
  function game(p, t) {
    p.picture ||= document.createElement('canvas'); const w = Math.round(SCR.w * 1.5 * p.size), h = Math.round(SCR.h * 1.5 * p.size);
    if (p.picture.width !== w) { p.picture.width = w; p.picture.height = h; }
    const c = p.picture.getContext('2d'); c.setTransform(w / 214, 0, 0, h / 122, 0, 0);
    c.fillStyle = '#7fd0ee'; c.fillRect(0, 0, 214, 52); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(168, 22, 11, 0, TAU); c.fill();
    c.fillStyle = '#2f9fc4'; c.fillRect(0, 44, 214, 12); c.fillStyle = '#5a9a72'; c.beginPath(); c.moveTo(0, 54); c.lineTo(0, 30); c.lineTo(34, 24); c.lineTo(66, 42); c.lineTo(92, 54); c.fill();
    const bend = Math.sin(p.road * 0.13) * 46, mid = (z) => 107 + bend * (1 - z) * (1 - z), half = (z) => 7 + z * 82;
    // grass, curb and road one after the other: at a low resolution the soft edge of a row would show the color below it
    for (let part = 0; part < 3; part++) for (let y = 54; y < 122; y += 2) {
      const z = (y - 53) / 69, far = Math.floor(6 / z * 0.5 + p.road * 2) % 2, x = mid(z), r = half(z);
      if (part === 0) { c.fillStyle = far ? '#8fd06a' : '#7cc05a'; c.fillRect(0, y, 214, 3); }
      else if (part === 1) { c.fillStyle = far ? '#fff' : '#f0564a'; c.fillRect(x - r * 1.12, y, r * 2.24, 3); }
      else { c.fillStyle = far ? '#6a6f80' : '#636878'; c.fillRect(x - r, y, r * 2, 3); if (far) { c.fillStyle = '#ffe9a0'; c.fillRect(x - r * 0.03, y, r * 0.06 + 0.5, 2); } }
    }
    for (let i = 5; i >= 0; i--) {
      const u = ((i - (p.road * 0.7) % 1) / 6 + 1) % 1, z = (1 - u) ** 3, y = 54 + z * 68, side = i % 2 ? 1 : -1, x = mid(z) + side * half(z) * 1.5, s = 4 + z * 46;
      c.fillStyle = '#9a6a42'; c.fillRect(x - s * 0.06, y - s, s * 0.12, s); c.fillStyle = '#2f9a5c'; for (const a of [-0.9, -0.3, 0.3, 0.9]) { c.beginPath(); c.ellipse(x + Math.sin(a) * s * 0.3, y - s + Math.abs(a) * s * 0.08, s * 0.34, s * 0.09, a, 0, TAU); c.fill(); }
    }
    const kx = 107 - bend * 0.35, lean = Math.cos(p.road * 0.13) * 0.06, hop = Math.sin(t * 20) * 0.5;
    c.save(); c.translate(kx, 110 + hop); c.rotate(lean); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 5, 24, 5, 0, 0, TAU); c.fill();
    c.fillStyle = '#22242e'; c.fillRect(-23, -9, 9, 14); c.fillRect(14, -9, 9, 14); c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(-16, -13, 32, 15, 5); c.fill(); c.fillStyle = '#e8663c'; c.fillRect(-18, -18, 36, 5);
    c.fillStyle = '#f4f1ff'; c.beginPath(); c.arc(0, -23, 8, 0, TAU); c.fill(); c.fillStyle = '#3c65c8'; c.fillRect(-8, -24, 16, 4); c.restore();
  }

  function fan(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y); U.circle(ctx, 0, 0, 34, 'rgba(160,225,255,0.25)'); ctx.strokeStyle = '#dff6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.stroke();
    ctx.rotate(t * 17); ctx.fillStyle = '#bfeaff'; for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.ellipse(15, 4, 14, 7, 0.35, 0, TAU); ctx.fill(); } U.circle(ctx, 0, 0, 6, '#3a6f95'); ctx.restore();
  }

  define('mobile-heat-and-battery', {
    h: H,
    hint: 'The left phone runs flat out, gets hot and loses its speed. The right one holds a limit and watches its heat. Hold a phone to cool it with a fan, or change the limit.',
    tip: 'Hold a phone to cool it',
    fidelity: 'model', modelNote: 'One simple phone with made-up power and heat values. Real phones differ a lot, so measure yours for twenty minutes, unplugged.',
    params: [
      { k: 'cap', label: 'Right phone limit', min: 20, max: 60, step: 5, v: 40, unit: 'fps' },
      { k: 'adapt', label: 'Lower resolution when warm', type: 'bool', v: true },
      { k: 'room', label: 'Room', min: 15, max: 38, step: 1, v: 25, unit: '°C' },
    ],
    init: (P) => { const S = { t: 0, min: 0, rest: 0, p: [phone(P.room), phone(P.room)], grid: new Float32Array(GW * GH), spare: new Float32Array(GW * GH) }; for (let n = 0; n < GW * GH; n++) S.grid[n] = MADE[n] === 3 ? 32 : P.room - 2; for (let i = 0; i < 25; i++) spread(S, P); return S; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse; S.fan = m.down && m.y < 230 ? { x: m.x, y: m.y, i: m.x < W / 2 ? 0 : 1 } : null;
      if (S.min >= END) {
        S.rest += dt; if (S.rest > 2.2) { S.min = 0; S.rest = 0; S.p = S.p.map((p) => Object.assign(phone(P.room), { road: p.road, picture: p.picture })); }
      } else {
        const min = Math.min(dt * RATE, END - S.min); S.min += min;
        S.p.forEach((p, i) => { p.air = S.fan?.i === i; step(p, min, P, i); p.log[Math.min(SAMPLES - 1, Math.floor(S.min / END * SAMPLES))] = p.fps; });
      }
      for (const p of S.p) { p.road += dt * 5; p.show += dt; }
      spread(S, P);
    },
    draw(ctx, S, P) {
      S.view ||= (() => { const c = document.createElement('canvas'); c.width = GW; c.height = GH; return { c, x: c.getContext('2d'), d: new ImageData(GW, GH) }; })();
      const d = S.view.d.data; for (let n = 0; n < GW * GH; n++) { const k = U.clamp(Math.round((S.grid[n] - 18) * 255 / 36), 0, 255) * 3; d[n * 4] = LUT[k]; d[n * 4 + 1] = LUT[k + 1]; d[n * 4 + 2] = LUT[k + 2]; d[n * 4 + 3] = 255; }
      S.view.x.putImageData(S.view.d, 0, 0); ctx.fillStyle = '#0b0820'; ctx.fillRect(0, 0, W, H); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(S.view.c, 0, TOP, GW * CELL, GH * CELL);

      S.p.forEach((p, i) => {
        const x = BX[i], y = BODY.y; if (p.show >= 1 / p.fps - 0.002 || !p.picture) { game(p, S.t); p.show = 0; }
        ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, BODY.w, BODY.h, 20); ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.roundRect(x + SCR.x, y + SCR.y, SCR.w, SCR.h, 8); ctx.clip(); ctx.imageSmoothingEnabled = p.size === 1; ctx.drawImage(p.picture, x + SCR.x, y + SCR.y, SCR.w, SCR.h); ctx.restore(); ctx.imageSmoothingEnabled = true;
        ctx.strokeStyle = '#0b0820'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x + SCR.x, y + SCR.y, SCR.w, SCR.h, 8); ctx.stroke();
        U.text(ctx, i ? 'With a limit' : 'Flat out', x + 6, 32, '#fff', 15);
        U.text(ctx, `${Math.round(p.T)}°C`, x + BODY.w - 6, 32, heat(Math.max(38, p.T)), 16, 'right');
        const words = `${Math.round(p.fps)} fps`; ctx.font = U.font(19, 700); const w = ctx.measureText(words).width + 22;
        ctx.fillStyle = p.slow ? '#c2264a' : 'rgba(14,10,38,0.85)'; ctx.beginPath(); ctx.roundRect(x + SCR.x + 7, y + SCR.y + 7, w, 29, 7); ctx.fill(); U.text(ctx, words, x + SCR.x + 18, y + SCR.y + 28, '#fff', 18);
      });
      if (S.fan) fan(ctx, S.fan.x, S.fan.y, S.t);

      // frame rate over the twenty minutes
      const gx = 52, gw = 566, gy = 282, gh = 76, Y = (f) => gy + gh - f / 60 * gh;
      const shade = ctx.createLinearGradient(0, 236, 0, 264); shade.addColorStop(0, 'rgba(11,8,32,0)'); shade.addColorStop(1, '#0b0820'); ctx.fillStyle = shade; ctx.fillRect(0, 236, W, 29);
      for (const f of [30, 60]) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(gx, Y(f), gw, 1); U.text(ctx, String(f), gx - 10, Y(f) + 5, '#c9bfe6', 13, 'right'); }
      ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(gx, gy + gh, gw, 2);
      for (const [f, word] of [[0, 'Start'], [0.5, '10 min'], [1, '20 min']]) U.text(ctx, word, gx + gw * f, gy + gh + 20, '#c9bfe6', 13, f === 0 ? 'left' : f === 1 ? 'right' : 'center');
      const colors = ['#ff7a4a', '#6fe3d2'];
      S.p.forEach((p, i) => {
        ctx.beginPath(); let last = 0, open = false; for (let n = 0; n < SAMPLES; n++) if (p.log[n] >= 0) { const x = gx + gw * n / (SAMPLES - 1); if (open) ctx.lineTo(x, Y(p.log[n])); else ctx.moveTo(x, Y(p.log[n])); open = true; last = n; }
        ctx.strokeStyle = colors[i]; ctx.lineWidth = 4; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); if (open) U.circle(ctx, gx + gw * last / (SAMPLES - 1), Y(p.log[last]), 6, colors[i]);
        ctx.fillStyle = colors[i]; ctx.beginPath(); ctx.roundRect(BX[i] + 6, 37, 34, 4, 2); ctx.fill();
      });
    },
  });
})();
