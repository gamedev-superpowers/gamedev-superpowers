// A see-through gamepad on a table, its two motors turning. Three game events each play their own short pattern
// through the lesson's mixer, and paper strips draw what the code asked for and what the hands get.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, { clamp } = U, PI2 = Math.PI * 2;
  const STEP = 1 / 120, KEPT = 300; // two and a half seconds of paper
  // low motor, high motor, seconds: the starting values of the lesson
  const PATTERNS = { land: [0.4, 0, 0.12], hurt: [0.8, 0.3, 0.25], ready: [0, 0.6, 0.1] }, BUZZ = [0.7, 0.7, 0.7];
  const KINDS = ['land', 'hurt', 'ready'];
  // when the event touches the robot, in seconds after its button
  const TOUCH = { land: 0.62, hurt: 0.42, ready: 0.35 };
  const BUTTONS = [[252, 258, '#7be0a4', 'Land'], [320, 258, '#ff8a80', 'Hurt'], [388, 258, '#ffd868', 'Ready']];
  const LOW = '#ffb35c', HIGH = '#7fe6ff';

  let audio = null;
  const wake = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; } };
  const hum = (freq, loud, long, type) => {
    if (!audio || loud < 0.01) return;
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud * 0.25, t + 0.02); g.gain.setValueAtTime(loud * 0.25, t + long); g.gain.linearRampToValueAtTime(0.0001, t + long + 0.05);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long + 0.07);
  };
  const feel = (low, high, long, hand) => {
    if (!hand || (low < 0.01 && high < 0.01)) return;
    hum(62, low, long, 'sawtooth'); hum(190, high * 0.6, long, 'triangle');
    try {
      for (const pad of navigator.getGamepads?.() || []) pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: long * 1000, strongMagnitude: low, weakMagnitude: high })?.catch?.(() => {});
      navigator.vibrate?.(Math.round(long * 1000));
    } catch { /* a page inside a frame may not be allowed to */ }
  };

  const shell = (c) => {
    c.beginPath(); c.moveTo(218, 196);
    c.bezierCurveTo(250, 188, 390, 188, 422, 196); c.bezierCurveTo(478, 200, 504, 244, 518, 306);
    c.bezierCurveTo(530, 362, 500, 388, 470, 372); c.bezierCurveTo(440, 356, 424, 330, 392, 328);
    c.lineTo(248, 328); c.bezierCurveTo(216, 330, 200, 356, 170, 372);
    c.bezierCurveTo(140, 388, 110, 362, 122, 306); c.bezierCurveTo(136, 244, 162, 200, 218, 196); c.closePath();
  };

  let table = null;
  const paintTable = () => {
    table = document.createElement('canvas'); table.width = W * 2; table.height = H * 2;
    const c = table.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a2347'); g.addColorStop(0.42, '#5a3157'); g.addColorStop(0.44, '#c96f5b'); g.addColorStop(1, '#e79a6b');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    const r = U.rng(4); c.lineWidth = 1;
    for (let k = 0; k < 26; k++) { const y = 178 + k * k * 0.34 + r() * 5; c.strokeStyle = `rgba(110,40,40,${0.06 + r() * 0.08})`; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(200, y + r() * 8 - 4, 420, y + r() * 8 - 4, W, y); c.stroke(); }
    // the television and its foot
    c.fillStyle = 'rgba(70,20,40,0.35)'; c.beginPath(); c.ellipse(320, 184, 200, 9, 0, 0, PI2); c.fill();
    c.fillStyle = '#1b1526'; c.beginPath(); c.roundRect(122, 6, 396, 174, 16); c.fill();
    c.strokeStyle = '#6c5480'; c.lineWidth = 2; c.stroke();
  };

  const act = (S, kind, hand) => { S.act = { kind, t: 0, hand, done: false }; S.down[KINDS.indexOf(kind)] = 1; };

  function mix(S, P) {
    let low = 0, high = 0;
    for (const p of S.active) { low = Math.max(low, p.low); high = Math.max(high, p.high); p.left -= STEP; }
    for (let k = S.active.length - 1; k >= 0; k--) if (S.active[k].left <= 0) S.active.splice(k, 1);
    low *= P.strength; high *= P.strength;
    const spin = P.spin / 1000;
    // a light weight is up to speed in about half the time of the heavy one
    S.low += (low - S.low) * (1 - Math.exp(-STEP / spin)); S.high += (high - S.high) * (1 - Math.exp(-STEP / (spin * 0.5)));
    S.head = (S.head + 1) % KEPT; const at = S.head;
    S.tape[0][at] = low; S.tape[1][at] = S.low; S.tape[2][at] = high; S.tape[3][at] = S.high;
    S.turn[0] += S.low * 34 * STEP; S.turn[1] += S.high * 70 * STEP;
  }

  function strip(c, S, side) {
    // newest paper at the pad, oldest at the edge of the picture
    const x0 = side ? 500 : 140, x1 = side ? W : 0, y = 300, half = 30, n = 150;
    c.fillStyle = 'rgba(70,20,40,0.25)'; c.fillRect(Math.min(x0, x1), y - half + 6, 140, half * 2);
    c.fillStyle = '#fff6e3'; c.fillRect(Math.min(x0, x1), y - half, 140, half * 2);
    c.fillStyle = '#d9c3a8'; for (let k = 0; k < 20; k++) { const u = (k * 15 + (S.ticks % 30) / 2) % 150 / 150, x = x0 + (x1 - x0) * u; c.beginPath(); c.arc(x, y - half + 5, 1.6, 0, PI2); c.arc(x, y + half - 5, 1.6, 0, PI2); c.fill(); }
    const asked = S.tape[side ? 2 : 0], felt = S.tape[side ? 3 : 1];
    const at = (k) => (S.head - k * 2 + KEPT * 2) % KEPT, X = (k) => x0 + (x1 - x0) * (k / n);
    c.fillStyle = side ? '#bfeaf2' : '#ffdfb0'; c.beginPath(); c.moveTo(X(0), y);
    for (let k = 0; k < n; k++) c.lineTo(X(k), y - asked[at(k)] * 26);
    for (let k = n - 1; k >= 0; k--) c.lineTo(X(k), y + asked[at(k)] * 26);
    c.fill();
    // the wave is tied to the paper, so it moves with it
    c.strokeStyle = side ? '#1686a3' : '#c4570f'; c.lineWidth = side ? 1.3 : 2; c.lineJoin = 'round'; c.beginPath();
    for (let k = 0; k < n; k++) { const phase = S.ticks - k * 2, v = felt[at(k)] * 26 * Math.sin(phase * (side ? 0.95 : 0.62)); k ? c.lineTo(X(k), y + v) : c.moveTo(X(k), y + v); }
    c.stroke();
  }

  function motor(c, x, y, r, turn, level, color) {
    c.save(); c.translate(x, y);
    if (level > 0.02) { const g = c.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.3); g.addColorStop(0, color); g.addColorStop(1, color + '00'); c.globalAlpha = clamp(level * 1.1, 0, 0.85); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r * 2.3, 0, PI2); c.fill(); c.globalAlpha = 1; }
    c.fillStyle = '#2a1f45'; c.beginPath(); c.arc(0, 0, r + 4, 0, PI2); c.fill();
    const m = c.createLinearGradient(-r, -r, r, r); m.addColorStop(0, '#f4eefc'); m.addColorStop(0.5, '#a79fc0'); m.addColorStop(1, '#6b6288'); c.fillStyle = m; c.beginPath(); c.arc(0, 0, r, 0, PI2); c.fill();
    c.fillStyle = '#4a4068'; c.beginPath(); c.arc(0, 0, r * 0.82, 0, PI2); c.fill();
    c.rotate(turn);
    const blur = level > 0.12 ? 3 : 0; // the weight is off center: that is what shakes the pad
    for (let k = blur; k >= 0; k--) { c.globalAlpha = k ? 0.22 : 1; c.fillStyle = color; c.beginPath(); c.arc(0, 0, r * 0.76, -k * 0.5, Math.PI - k * 0.5); c.closePath(); c.fill(); }
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * 0.18, 0, PI2); c.fill(); c.restore();
  }

  function screen(c, S) {
    c.save(); c.beginPath(); c.roundRect(130, 14, 380, 158, 10); c.clip();
    U.world(c, 130, 14, 380, 158, { theme: 'dusk', line: 128, ground: true });
    const a = S.act, floor = 142, t = a ? a.t : 0, u = a ? t / TOUCH[a.kind] : 0;
    let y = floor, sx = 1, sy = 1, hurt = false, x = 300, air = false;
    const after = a ? Math.max(0, t - TOUCH[a.kind]) : 9;
    if (a?.kind === 'land') {
      if (u < 1) { y = floor - 84 * 4 * u * (1 - u); air = true; sy = 1.08; sx = 0.94; } else { const k = Math.exp(-after * 9) * Math.cos(after * 26); sy = 1 - 0.34 * k; sx = 1 + 0.3 * k; }
    }
    if (a?.kind === 'hurt') {
      const rx = u < 1 ? 520 - 200 * u : 320 + after * 150, ry = u < 1 ? 62 + 46 * u * u : 108 - after * 190 + after * after * 420;
      if (after > 0) { const k = Math.exp(-after * 5); x -= 26 * Math.min(1, after * 9) * k; hurt = after < 0.35; }
      if (ry < 200) U.prop(c, 'rock', rx, ry + 12, 26, { rot: t * 7 });
    }
    U.shadow(c, x, floor, floor - y, 30);
    if (a?.kind === 'ready') {
      const glow = u < 1 ? u : Math.exp(-after * 1.6), g = c.createRadialGradient(x, floor - 26, 4, x, floor - 26, 54);
      g.addColorStop(0, `rgba(255,226,120,${0.9 * glow})`); g.addColorStop(1, 'rgba(255,226,120,0)'); c.fillStyle = g; c.fillRect(x - 60, floor - 90, 120, 120);
      for (let k = 0; k < 8; k++) { const q = k / 8 * PI2, r = u < 1 ? 62 * (1 - u) + 12 : 20 + after * 120, o = u < 1 ? u : Math.max(0, 1 - after * 2); c.globalAlpha = o; U.circle(c, x + Math.cos(q + t * 2) * r, floor - 28 + Math.sin(q + t * 2) * r, 3, '#fff3b8'); } c.globalAlpha = 1;
    }
    U.hero(c, x, y, { h: 54, color: '#6fd3cf', face: 1, hurt, air, sx, sy });
    for (const p of S.bits) { c.globalAlpha = clamp(p.life / p.max, 0, 1); U.circle(c, p.x, p.y, p.r, p.color); } c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,0.05)'; c.beginPath(); c.moveTo(130, 14); c.lineTo(300, 14); c.lineTo(190, 172); c.lineTo(130, 172); c.fill();
    c.restore();
  }

  function icon(c, k, x, y) {
    c.fillStyle = c.strokeStyle = '#33204d'; c.lineWidth = 3.4; c.lineCap = c.lineJoin = 'round'; c.beginPath();
    if (k === 0) { c.moveTo(x, y - 9); c.lineTo(x, y + 3); c.moveTo(x - 5, y - 2); c.lineTo(x, y + 4); c.lineTo(x + 5, y - 2); c.moveTo(x - 9, y + 10); c.lineTo(x + 9, y + 10); c.stroke(); }
    if (k === 1) { for (let q = 0; q < 16; q++) { const r = q % 2 ? 5 : 12, a = q / 16 * PI2; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }
    if (k === 2) { c.moveTo(x + 3, y - 12); c.lineTo(x - 7, y + 2); c.lineTo(x, y + 2); c.lineTo(x - 3, y + 12); c.lineTo(x + 7, y - 3); c.lineTo(x, y - 3); c.closePath(); c.fill(); }
    c.lineCap = 'butt';
  }

  function pad(c, S) {
    const shake = (S.low * 3.2), fine = S.high * 1.5;
    c.save(); c.fillStyle = 'rgba(70,20,40,0.34)'; c.translate(0, 12); shell(c); c.fill(); c.restore();
    c.save(); c.translate(Math.sin(S.turn[0]) * shake + Math.sin(S.turn[1]) * fine, Math.cos(S.turn[0]) * shake * 0.7 + Math.cos(S.turn[1]) * fine);
    c.translate(320, 290); c.rotate(Math.sin(S.turn[0]) * S.low * 0.008); c.translate(-320, -290);
    const g = c.createLinearGradient(0, 190, 0, 380); g.addColorStop(0, '#b9a2ff'); g.addColorStop(0.5, '#8a6ae8'); g.addColorStop(1, '#6443c4');
    shell(c); c.fillStyle = g; c.fill(); c.save(); c.clip();
    // the board that shows through the plastic
    c.fillStyle = 'rgba(52,190,150,0.34)'; c.beginPath(); c.roundRect(196, 212, 248, 100, 14); c.fill();
    c.strokeStyle = 'rgba(255,226,150,0.4)'; c.lineWidth = 1.5; c.beginPath();
    for (let k = 0; k < 4; k++) { c.moveTo(210 + k * 6, 300 - k * 5); c.lineTo(186 - k * 2, 322); c.moveTo(430 - k * 6, 300 - k * 5); c.lineTo(454 + k * 2, 322); } c.stroke();
    c.restore();
    motor(c, 168, 326, 27, S.turn[0], S.low, LOW); motor(c, 472, 326, 18, S.turn[1], S.high, HIGH);
    // light on the top edge of the plastic
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(142, 262); c.bezierCurveTo(160, 214, 186, 204, 222, 202); c.bezierCurveTo(260, 195, 380, 195, 418, 202); c.stroke(); c.lineCap = 'butt';
    shell(c); c.strokeStyle = '#4a2f9c'; c.lineWidth = 2; c.stroke();
    for (const x of [194, 446]) { U.circle(c, x, 240, 21, '#3a2670'); U.circle(c, x, 236, 16, '#54399a'); U.circle(c, x, 234, 11, '#6a4cb8'); }
    BUTTONS.forEach(([x, y, color, name], k) => {
      const d = S.down[k] * 4; U.circle(c, x, y + 4, 24, '#33204d'); U.circle(c, x, y - 2 + d, 23, color);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(x, y - 13 + d, 14, 6, 0, 0, PI2); c.fill(); icon(c, k, x, y - 1 + d);
      U.text(c, name, x, 303, '#fff', U.phone ? 14 : 13, 'center');
    });
    c.restore();
  }

  define('controller-rumble', {
    h: H,
    hint: 'Press Land, Hurt or Ready and watch the two motors. Turn off the separate patterns, and every event feels the same. Raise the spin up time until the short pulses hardly arrive. A connected gamepad or a phone may shake too.',
    tip: 'Press a button on the pad',
    params: [
      { k: 'each', label: 'One pattern for each event', type: 'bool', v: true },
      { k: 'strength', label: 'Player strength setting', min: 0, max: 1, step: 0.05, v: 1, unit: '' },
      { k: 'spin', label: 'Motor spin up', min: 10, max: 200, step: 5, v: 30, unit: 'ms' },
    ],
    init: () => ({ t: 0, rest: 0.1, next: 0, act: null, active: [], bits: [], down: [0, 0, 0], low: 0, high: 0, turn: [0, 2], spare: 0, ticks: 0, head: 0, tape: [0, 1, 2, 3].map(() => new Float32Array(KEPT)) }),
    update(S, dt, P, I) {
      S.t += dt;
      const k = I.mouse.clicked ? BUTTONS.findIndex(([x, y]) => Math.hypot(I.mouse.x - x, I.mouse.y - y) < 33) : ['Digit1', 'Digit2', 'Digit3'].findIndex((key) => I.pressed.has(key));
      if (k >= 0) { wake(); act(S, KINDS[k], true); S.rest = 5; S.next = k + 1; }
      // the pad goes back to playing itself when nobody has pressed anything for a while
      S.rest -= dt; if (S.rest <= 0) { act(S, KINDS[S.next % 3], false); S.next++; S.rest = 1.3; }
      for (let q = 0; q < 3; q++) S.down[q] = Math.max(0, S.down[q] - dt * 4);
      const a = S.act;
      if (a) {
        a.t += dt;
        if (!a.done && a.t >= TOUCH[a.kind]) {
          a.done = true; const [low, high, left] = P.each ? PATTERNS[a.kind] : BUZZ;
          S.active.push({ low, high, left }); feel(low * P.strength, high * P.strength, left, a.hand);
          if (a.kind === 'land') for (const s of [-1, 1]) U.fx.add(S.bits, 300 + s * 12, 142, 9, { speed: 110, dir: s > 0 ? -0.35 : Math.PI + 0.35, spread: 0.8, color: '#ffe3c0', r: 3.2, g: 90, life: 0.5 });
          if (a.kind === 'hurt') U.fx.add(S.bits, 314, 112, 14, { speed: 190, color: '#ff8a80', r: 3, life: 0.45 });
        }
      }
      U.fx.step(S.bits, dt);
      S.spare = Math.min(S.spare + dt, 0.1); while (S.spare >= STEP) { S.spare -= STEP; S.ticks++; mix(S, P); }
    },
    draw(ctx, S, P) {
      if (!table) paintTable();
      ctx.drawImage(table, 0, 0, W, H);
      screen(ctx, S); strip(ctx, S, 0); strip(ctx, S, 1); pad(ctx, S);
      const size = U.phone ? 14 : 13;
      U.text(ctx, U.phone ? 'Heavy' : 'Heavy motor', 12, 262, '#4a1f2c', size); U.text(ctx, U.phone ? 'Light' : 'Light motor', W - 12, 262, '#4a1f2c', size, 'right');
      // what the pale and the dark shapes on the paper are
      U.text(ctx, 'Asked for', 290, 366, '#4a1f2c', size); U.text(ctx, 'and felt', 290, 384, '#4a1f2c', size);
      ctx.fillStyle = '#ffdfb0'; ctx.fillRect(252, 355, 26, 13); ctx.strokeStyle = '#a3430a'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 0; x <= 26; x++) ctx.lineTo(252 + x, 380 + Math.sin(x * 0.95) * 5); ctx.stroke();
    },
  });
})();
