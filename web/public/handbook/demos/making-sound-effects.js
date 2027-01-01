// A small sound workshop. Four strips of felt are the layers of one hit, made by a real synthesizer in this file.
// Three props on the stage get a door, a punch and a robot's step out of the same four parts.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 430, { clamp, lerp } = U, PI2 = Math.PI * 2;
  const RATE = 22050, LONG = 0.9, N = Math.round(RATE * LONG), COLS = 260;
  const X0 = 150, PX = 520, TOP = 172, ROW = 47, MIX = 366; // the moment of the action, px for one second, rows of felt
  const LAYERS = [['Attack', '#e8573f'], ['Body', '#f0a33a'], ['Tail', '#2f9d92'], ['Low end', '#6a58b0']];
  const STAGE = [{ x: 108, name: 'Door' }, { x: 320, name: 'Punch' }, { x: 532, name: 'Robot step' }];
  const noise = (() => { const r = U.rng(77), a = new Float32Array(N); for (let k = 0; k < N; k++) a[k] = r() * 2 - 1; return a; })();

  // what each layer is made of: partials as [Hz, loudness, decay in s], and noise as [loudness, decay in s, low pass 0..1]
  const RECIPE = [
    [{ hiss: [0.9, 0.012, 0.9], tones: [[1900, 0.4, 0.01]] }, { hiss: [0.9, 0.07, 0.16], tones: [[176, 0.5, 0.09], [312, 0.4, 0.07], [540, 0.25, 0.04]] }, { hiss: [0.5, 0.16, 0.3], tones: [[238, 0.18, 0.2]], rattle: 27 }, { sweep: [120, 0.75, 0.13] }],
    [{ hiss: [1, 0.006, 1], tones: [] }, { hiss: [1.5, 0.045, 0.1], tones: [[210, 0.5, 0.04]] }, { hiss: [0.34, 0.08, 0.5], tones: [] }, { sweep: [170, 0.9, 0.09] }],
    [{ hiss: [0.5, 0.005, 1], tones: [[3150, 0.5, 0.012], [2210, 0.35, 0.016]] }, { hiss: [0.3, 0.03, 0.4], tones: [[421, 0.5, 0.09], [1127, 0.35, 0.06], [1873, 0.2, 0.04]] }, { hiss: [0.05, 0.2, 0.6], tones: [[634, 0.26, 0.24], [1511, 0.14, 0.18], [1523, 0.14, 0.18]] }, { sweep: [95, 0.9, 0.16] }],
  ];
  function cook(kind, layer, P, out) {
    const { hiss, tones = [], sweep, rattle } = RECIPE[kind][layer], long = layer === 2 ? P.tail : 1; out.fill(0);
    if (hiss) { let low = 0; const fade = Math.exp(-1 / (RATE * hiss[1] * long)); let e = hiss[0]; for (let k = 0; k < N; k++) { low += (noise[k] - low) * hiss[2]; out[k] += low * e * (rattle ? 0.35 + 0.65 * Math.abs(Math.cos(k / RATE * rattle)) : 1); e *= fade; } }
    for (const [hz, loud, decay] of tones) { const fade = Math.exp(-1 / (RATE * decay * long)), step = PI2 * hz / RATE; let e = loud; for (let k = 0; k < N; k++) { out[k] += Math.sin(k * step) * e; e *= fade; } }
    if (sweep) { let turn = 0, e = sweep[1]; const fade = Math.exp(-1 / (RATE * sweep[2])); for (let k = 0; k < N; k++) { turn += PI2 * (P.low + (sweep[0] - P.low) * Math.exp(-k / (RATE * 0.045))) / RATE; out[k] += Math.sin(turn) * e; e *= fade; } }
    // a millisecond of fade in, or the speaker clicks; the end fades to silence
    const a = RATE * 0.001, z = RATE * 0.05; for (let k = 0; k < a; k++) out[k] *= k / a; for (let k = 0; k < z; k++) out[N - 1 - k] *= k / z;
    return out;
  }
  const peaks = (wave, out) => { const size = N / COLS; for (let c = 0; c < COLS; c++) { let m = 0; for (let k = Math.floor(c * size); k < (c + 1) * size && k < N; k++) m = Math.max(m, Math.abs(wave[k])); out[c] = m; } return out; };

  function remix(S, P) {
    const key = `${S.kind}|${P.tail}|${P.low}`; if (key !== S.key) { S.key = key; S.wave.forEach((w, k) => peaks(cook(S.kind, k, P, w), S.peak[k])); }
    S.sum.fill(0); S.wave.forEach((w, k) => { if (!S.on[k]) return; const from = Math.round((S.at[k] + P.gap / 1000) * RATE); for (let i = Math.max(0, -from); i + from < N; i++) S.sum[i + from] += w[i]; });
    let first = -1; for (let i = 0; i < N; i++) { S.sum[i] = Math.tanh(S.sum[i] * 0.9); if (first < 0 && Math.abs(S.sum[i]) > 0.05) first = i; }
    peaks(S.sum, S.total); S.late = first < 0 ? null : first / RATE * 1000;
  }

  let audio = null;
  const sound = (S) => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); const b = audio.createBuffer(1, N, RATE); b.copyToChannel(S.sum, 0); const s = audio.createBufferSource(), g = audio.createGain(); g.gain.value = 0.7; s.buffer = b; s.connect(g).connect(audio.destination); s.start(); } catch { audio = null; } };
  // the action takes a moment to arrive; the sound belongs to the instant it lands
  const WIND = 0.28;
  const strike = (S, heard) => { S.clock = heard ? 0 : -WIND; S.hitDone = false; S.loud = heard; };

  let shop = null;
  function paintShop() {
    shop = document.createElement('canvas'); shop.width = W * 2; shop.height = H * 2; const c = shop.getContext('2d'), r = U.rng(12); c.scale(2, 2);
    c.fillStyle = '#e8b04b'; c.fillRect(0, 0, W, 160); c.fillStyle = 'rgba(190,110,30,0.22)'; for (let x = 0; x < W; x += 40) c.fillRect(x, 0, 20, 140);
    c.fillStyle = '#8a4a2b'; c.fillRect(0, 134, W, 30); c.fillStyle = '#b06a3c'; c.fillRect(0, 134, W, 5);
    c.fillStyle = '#f6ead2'; c.fillRect(0, 160, W, H - 160); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(140,100,60,${r() * 0.12})`; c.fillRect(r() * W, 160 + r() * 270, 1 + r() * 2, 1); }
    c.fillStyle = 'rgba(80,40,20,0.28)'; c.fillRect(0, 160, W, 5);
    for (let k = 0; k < 4; k++) { const y = TOP + k * ROW; c.fillStyle = k % 2 ? '#efdfc0' : '#f0e3c8'; c.beginPath(); c.roundRect(X0 - 14, y + 3, W - X0 + 4, ROW - 6, 8); c.fill(); }
    c.fillStyle = '#2b2a3a'; c.beginPath(); c.roundRect(10, MIX, W - 20, 56, 10); c.fill();
  }

  function stage(c, S) {
    STAGE.forEach(({ x }, k) => {
      const on = k === S.kind, t = on ? S.clock : 9, before = clamp((t + WIND) / WIND, 0, 1), after = Math.max(0, t), shake = after < 0.35 && t >= 0 ? Math.sin(after * 70) * Math.exp(-after * 12) * 3 : 0;
      if (on) { const g = c.createRadialGradient(x, 80, 10, x, 90, 104); g.addColorStop(0, 'rgba(255,246,205,0.95)'); g.addColorStop(1, 'rgba(255,240,190,0)'); c.fillStyle = g; c.fillRect(x - 105, 0, 210, 160); }
      c.save(); c.fillStyle = 'rgba(50,20,10,0.35)'; c.beginPath(); c.ellipse(x, 143, 52, 6, 0, 0, PI2); c.fill();
      if (k === 0) {
        const open = t < 0 ? 0.62 * (1 - before * before) : on && t > 0.95 ? clamp((t - 0.95) * 2, 0, 0.62) : on ? 0 : 0.62; c.translate(x + shake, 0);
        c.fillStyle = '#5d2f1d'; c.fillRect(-36, 18, 72, 125); c.fillStyle = '#1e2836'; c.fillRect(-29, 25, 58, 118); const w = 58 * (1 - open);
        c.fillStyle = '#2f9d92'; c.beginPath(); c.moveTo(-29, 25); c.lineTo(-29 + w, 25 - open * 12); c.lineTo(-29 + w, 143 + open * 12 - 2); c.lineTo(-29, 143); c.fill();
        c.fillStyle = '#237b73'; for (const y of [38, 88]) c.fillRect(-29 + w * 0.16, y, w * 0.68, 40); U.circle(c, -29 + w * 0.88, 88, 3.6, '#ffd37a');
      } else if (k === 1) {
        const push = t >= 0 && on ? Math.sin(Math.min(after * 5, 9)) * Math.exp(-after * 2.4) * 0.42 : 0, fist = t < 0 ? lerp(-84, -28, before ** 3) : on ? lerp(-28, -84, clamp((after - 0.08) * 4, 0, 1)) : -84; c.translate(x, 0);
        c.save(); c.translate(14, 2); c.rotate(-push); c.strokeStyle = '#4b3a3a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -4); c.lineTo(0, 24); c.stroke(); const g = c.createLinearGradient(-22, 0, 24, 0); g.addColorStop(0, '#b5352f'); g.addColorStop(0.4, '#ee6a50'); g.addColorStop(1, '#a32d2c'); c.fillStyle = g; c.beginPath(); c.roundRect(-22, 22, 46, 104, 15); c.fill(); c.fillStyle = '#f6ead2'; c.fillRect(-22, 42, 46, 7); c.fillRect(-22, 100, 46, 7); c.restore();
        c.fillStyle = '#5d2f1d'; c.fillRect(-128, 56, 16, 87); c.fillStyle = '#8a4a2b'; c.beginPath(); c.roundRect(-134, 58, 30, 34, 5); c.fill(); c.strokeStyle = '#6d7385'; c.lineWidth = 9; c.beginPath(); c.moveTo(-106, 75); c.lineTo(fist - 10, 75); c.stroke(); c.fillStyle = '#f6ead2'; c.beginPath(); c.roundRect(fist - 22, 63, 11, 24, 3); c.fill(); U.circle(c, fist, 75, 17, '#3455a0'); c.fillStyle = '#5b86dc'; c.beginPath(); c.ellipse(fist - 1, 69, 11, 7, 0, 0, PI2); c.fill(); c.lineCap = 'butt';
      } else {
        const up = t < 0 ? 1 - before ** 2 : on && t > 1 ? clamp((t - 1) * 2, 0, 1) : on ? 0 : 1; c.translate(x - 6 + shake, 0);
        for (const [ox, lift, a, b] of [[24, 0, '#596579', '#7c8aa0'], [-18, up * 30, '#8797ad', '#c4d0de']]) { const y = 124 - lift; c.strokeStyle = a; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(ox * 0.5, 44); c.lineTo(ox - 8 - lift * 0.5, 84 - lift * 0.55); c.lineTo(ox, y - 6); c.stroke(); U.circle(c, ox - 8 - lift * 0.5, 84 - lift * 0.55, 8, '#f0a33a'); c.fillStyle = b; c.beginPath(); c.roundRect(ox - 27, y - 4, 48, 22, [11, 9, 4, 4]); c.fill(); c.fillStyle = a; c.fillRect(ox - 27, y + 13, 48, 5); }
        c.fillStyle = '#c4d0de'; c.beginPath(); c.roundRect(-30, 8, 60, 44, 12); c.fill(); c.fillStyle = '#e8573f'; c.fillRect(-30, 36, 60, 6); U.circle(c, 0, 24, 7, '#2b2a3a'); U.circle(c, 0, 24, 4, '#7fe6ff'); c.lineCap = 'butt';
      }
      c.restore();
      if (on && t >= 0 && after < 0.22) { const u = after / 0.22, [ox, oy] = [[x + 34, 88], [x - 4, 74], [x - 26, 140]][k]; c.strokeStyle = '#fff8e0'; c.lineWidth = 4 * (1 - u) + 0.5; c.beginPath(); for (let q = 0; q < 9; q++) { const a = q / 9 * PI2; c.moveTo(ox + Math.cos(a) * (12 + u * 18), oy + Math.sin(a) * (12 + u * 18)); c.lineTo(ox + Math.cos(a) * (20 + u * 30), oy + Math.sin(a) * (20 + u * 30)); } c.stroke(); }
    });
  }

  const blob = (c, x, y, list, tall, from = 0) => { c.beginPath(); c.moveTo(x, y); const step = LONG * PX / COLS; let end = COLS - 1; while (end > 4 && list[end] < 0.012) end--; for (let k = from; k <= end; k++) c.lineTo(x + k * step, y - 1.5 - Math.min(1, list[k]) * tall); for (let k = end; k >= from; k--) c.lineTo(x + k * step, y + 1.5 + Math.min(1, list[k]) * tall); c.closePath(); };

  define('making-sound-effects', {
    h: H,
    hint: 'Press the door, the punch or the robot to hear it. Press a round button to mute a layer, and drag a strip to move it in time. Add silence in front and the sound comes after the hit.',
    tip: 'Press a prop to hear it, drag a strip',
    params: [
      { k: 'gap', label: 'Silence left in front', min: 0, max: 250, step: 10, v: 0, unit: 'ms' },
      { k: 'tail', label: 'Tail length', min: 0.2, max: 2.5, step: 0.1, v: 1, unit: 'x' },
      { k: 'low', label: 'Low end falls to', min: 30, max: 90, step: 2, v: 44, unit: 'Hz' },
    ],
    init() { return { clock: -WIND, kind: 0, count: 0, on: [true, false, false, false], at: [0, 0.004, 0.02, 0], lit: [1, 0, 0, 0], drag: null, hitDone: false, loud: false, idle: 9, touched: false, key: '', made: '', late: 0, wave: LAYERS.map(() => new Float32Array(N)), peak: LAYERS.map(() => new Float32Array(COLS)), sum: new Float32Array(N), total: new Float32Array(COLS) }; },
    update(S, dt, P, I) {
      const m = I.mouse; S.clock += dt; S.idle += dt; let ring = false;
      if (m.clicked) {
        if (m.y < 160) { S.kind = clamp(Math.floor(m.x / (W / 3)), 0, 2); ring = true; }
        else if (m.y >= TOP && m.y < TOP + ROW * 4) { const k = clamp(Math.floor((m.y - TOP) / ROW), 0, 3); if (m.x < X0 - 16) { S.on[k] = !S.on[k]; ring = true; } else S.drag = { k, x: m.x, from: S.at[k] }; }
        else if (m.y >= MIX) ring = true;
        if (!S.touched) { S.touched = true; if (m.y < TOP || m.x >= X0 - 16) S.on.fill(true); }
      }
      const key = ['Digit1', 'Digit2', 'Digit3'].findIndex((q) => I.pressed.has(q)); if (key >= 0) { S.kind = key; S.touched = true; ring = true; } if (I.pressed.has('Space')) { S.touched = true; ring = true; }
      if (S.drag) { S.at[S.drag.k] = clamp(S.drag.from + (m.x - S.drag.x) / PX, 0, 0.5); if (!m.down) { S.drag = null; ring = true; } }
      if (!S.touched && S.clock > 1.02) {
        // left alone, it builds the hit up, plays it whole, then lends the parts to the next prop
        S.count++; const step = S.count % 4; if (step === 0) S.kind = (S.kind + 1) % 3; const n = [1, 2, 4, 4][step]; for (let k = 0; k < 4; k++) S.on[k] = k < n; strike(S, false);
      } else if (S.touched && S.clock > 1.7 && !S.drag) strike(S, false);
      const made = `${S.kind}|${P.tail}|${P.low}|${P.gap}|${S.on}|${S.at.map((a) => a.toFixed(3))}`; if (made !== S.made) { S.made = made; remix(S, P); }
      if (ring) { strike(S, true); sound(S); }
      const ease = 1 - Math.exp(-dt * 14); for (let k = 0; k < 4; k++) S.lit[k] = lerp(S.lit[k], S.on[k] ? 1 : 0, ease);
    },
    draw(c, S, P) {
      if (!shop) paintShop(); c.drawImage(shop, 0, 0, W, H); stage(c, S); const size = U.phone ? 15 : 13, now = X0 + S.clock * PX, gap = P.gap / 1000 * PX;
      STAGE.forEach(({ x, name }, k) => U.text(c, name, x, 157, k === S.kind ? '#fff3d0' : '#e2b48a', size, 'center'));
      c.save(); c.beginPath(); c.rect(X0 - 14, TOP, W - X0 + 4, ROW * 4); c.clip();
      LAYERS.forEach(([, color], k) => {
        const y = TOP + (k + 0.5) * ROW, x = X0 + S.at[k] * PX + gap, lit = S.lit[k], play = S.on[k] && S.clock >= 0 && now > x ? S.peak[k][Math.min(COLS - 1, Math.floor((now - x) / PX / LONG * COLS))] || 0 : 0, tall = 18 * (1 + play * 0.25);
        c.save(); c.globalAlpha = 0.28 + lit * 0.72; c.fillStyle = 'rgba(70,35,15,0.3)'; blob(c, x + 2, y + 3, S.peak[k], tall); c.fill(); c.fillStyle = lit > 0.5 ? color : '#a89c8a'; blob(c, x, y, S.peak[k], tall); c.fill(); c.lineJoin = 'round'; c.strokeStyle = color; c.lineWidth = 3; c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x + 4, y); c.lineTo(x + 54, y); c.stroke(); c.restore();
      });
      c.restore();
      LAYERS.forEach(([name, color], k) => { const y = TOP + (k + 0.5) * ROW, on = S.on[k]; U.circle(c, 26, y + 2, 15, '#5b3a28'); U.circle(c, 26, y - (on ? 0 : -1), 15, on ? color : '#b7a890'); c.strokeStyle = '#fff'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); if (on) { for (let q = -1; q <= 1; q++) { c.moveTo(26 + q * 6, y - (q ? 3 : 7)); c.lineTo(26 + q * 6, y + (q ? 3 : 7)); } } else { c.moveTo(21, y - 4); c.lineTo(31, y + 6); c.moveTo(31, y - 4); c.lineTo(21, y + 6); } c.stroke(); c.lineCap = 'butt'; U.text(c, name, 48, y + 5, on ? '#4a2a1a' : '#a08c74', size); });
      // the mix, lit up to where the playhead is
      const y = MIX + 28; c.fillStyle = '#5a5873'; blob(c, X0, y, S.total, 23); c.fill(); if (S.clock > 0) { c.save(); c.beginPath(); c.rect(X0, MIX, Math.max(0, now - X0), 56); c.clip(); c.fillStyle = '#ffe9a8'; blob(c, X0, y, S.total, 23); c.fill(); c.restore(); }
      U.text(c, 'The mix', 24, y + 5, '#fff3d0', size);
      c.strokeStyle = '#4a2a1a'; c.lineWidth = 2; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X0, TOP - 2); c.lineTo(X0, MIX - 4); c.stroke(); c.setLineDash([]); c.fillStyle = '#4a2a1a'; c.beginPath(); c.moveTo(X0 - 7, TOP - 7); c.lineTo(X0 + 7, TOP - 7); c.lineTo(X0, TOP + 4); c.fill();
      if (S.clock >= 0 && now < W - 10) { c.fillStyle = '#e8573f'; c.fillRect(now - 1, TOP, 2, MIX + 52 - TOP); U.circle(c, now, TOP, 5, '#e8573f'); }
      const late = S.late; U.text(c, late == null ? 'No sound' : late < 15 ? 'Right on the hit' : `${Math.round(late)} ms after the hit`, W - 24, MIX + 20, late != null && late < 15 ? '#9dffbf' : '#ffb0a0', size, 'right');
    },
  });
})();
