// Demos for the art, 2D art, retro, 3D art, audio, multiplayer and VR lessons added in the artnet2 round.
// Audio demos synthesize their sounds with WebAudio. Sound starts only after the visitor turns it on
// (a checkbox or select is a user gesture), and every note is scheduled from update(), so a paused or
// scrolled-away demo falls silent within a fraction of a second.
(() => {
  const { U, define } = window.Demo; const { C } = U;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, step, v, unit });
  const toggle = (k, label, v) => ({ k, label, type: 'bool', v });
  const pick = (k, label, options, v) => ({ k, label, type: 'select', options, v });

  // ---------- color helpers ----------
  const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb2hex = (c) => '#' + c.map((v) => Math.round(U.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  function hsl2rgb(h, s, l) { h = ((h % 360) + 360) % 360 / 360; const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; }
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  function lab(rgb) { const [r, g, b] = rgb.map(lin), X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116); return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; }
  const Lstar = (rgb) => lab(rgb)[0];
  const gray = (rgb) => { const v = Lstar(rgb) / 100, y = v > 0.08 ? ((v + 0.16) / 1.16) ** 3 : v / 9.033, s = y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055; return [s * 255, s * 255, s * 255]; };

  // ---------- audio helpers ----------
  const AU = {
    get() {
      try {
        if (!AU.ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; AU.ac = new A(); AU.out = AU.ac.createGain(); AU.out.gain.value = 0.55; AU.out.connect(AU.ac.destination); }
        if (AU.ac.state === 'suspended') AU.ac.resume().catch(() => {});
        return AU.ac;
      } catch (e) { return null; }
    },
    noiseBuf(ac) { if (!AU._n) { const n = ac.sampleRate, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; AU._n = b; } return AU._n; },
    // filtered noise burst: footsteps, impacts, hats
    hit(ac, dest, t, { dur = 0.08, freq = 1800, q = 1.2, gain = 0.4, type = 'bandpass', rate = 1, attack = 0.002 } = {}) {
      const s = ac.createBufferSource(); s.buffer = AU.noiseBuf(ac); s.playbackRate.value = rate;
      const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      s.connect(f).connect(g).connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
    },
    // pitched note with a simple envelope
    tone(ac, dest, t, freq, dur, { type = 'triangle', gain = 0.15, attack = 0.005, glide = 0 } = {}) {
      const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (glide) o.frequency.exponentialRampToValueAtTime(freq * glide, t + dur);
      const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
      o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
    },
    // steps a clock in audio time and calls fn(time, index) for every step that falls in the next `ahead` seconds
    sequence(S, ac, step, fn, ahead = 0.15) {
      const now = ac.currentTime;
      if (S.sqT == null || S.sqT < now - 0.25) { S.sqT = now + 0.05; S.sqI = S.sqI || 0; }
      while (S.sqT < now + ahead) { fn(S.sqT, S.sqI++); S.sqT += step; }
    },
    bus(S, key) { const ac = AU.get(); if (!ac) return null; if (!S[key]) { S[key] = ac.createGain(); S[key].connect(AU.out); } return S[key]; },
    drop(S, ...keys) { keys.forEach((k) => { try { S[k]?.disconnect(); } catch (e) { /* gone */ } S[k] = null; }); },
  };

  // a small offscreen canvas reused by key
  const pads = {};
  function pad(key, w, h) { let c = pads[key]; if (!c || c.width !== w || c.height !== h) { c = pads[key] = document.createElement('canvas'); c.width = w; c.height = h; } return c; }
  function blitPad(ctx, cv, x, y, w, h) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(cv, x, y, w, h); ctx.restore(); }

  // =====================================================================================
  // ART: shape language
  // =====================================================================================
  // radius of a shape family at angle a: s = 0 circle, 1 square, 2 pointed star with n points
  function shapeR(a, s, n) {
    const circle = 1, square = 0.86 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const seg = (2 * Math.PI) / n, local = ((((a + Math.PI / 2) % seg) + seg) % seg) - seg / 2, star = (Math.cos(Math.PI / n) / Math.cos(local)) * (1.05 - 0.35 * Math.abs(Math.cos((local / seg) * Math.PI)) ** 0.5) * 1.05;
    return s <= 1 ? U.lerp(circle, square, s) : U.lerp(square, star, s - 1);
  }
  function shapePoly(cx, cy, r, s, n, sy = 1) { const pts = []; for (let k = 0; k < 96; k++) { const a = (k / 96) * Math.PI * 2, rr = r * shapeR(a, s, n); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * sy]); } return pts; }
  function sharpest(pts) { let m = 0; for (let k = 0; k < pts.length; k++) { const a = pts[(k + pts.length - 1) % pts.length], b = pts[k], c = pts[(k + 1) % pts.length];
    const t1 = Math.atan2(b[1] - a[1], b[0] - a[0]), t2 = Math.atan2(c[1] - b[1], c[0] - b[0]); let d = Math.abs(t2 - t1); if (d > Math.PI) d = 2 * Math.PI - d; m = Math.max(m, (d * 180) / Math.PI); } return m; }
  function fillPoly(ctx, pts, fill, stroke) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } }
  function creature(ctx, x, ground, size, s, n, color, t) {
    const bob = Math.sin(t * 3) * 0.04, body = shapePoly(x, ground - size * (0.62 + bob / 2), size * 0.55, s, n, 1 - bob), head = shapePoly(x, ground - size * (1.38 + bob), size * 0.36, s, Math.max(3, n), 1);
    ctx.fillStyle = '#00000030'; ctx.beginPath(); ctx.ellipse(x, ground, size * 0.5, size * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    fillPoly(ctx, body, color, U.mix(color, '#1b2226', 0.45)); fillPoly(ctx, head, U.mix(color, '#ffffff', 0.15), U.mix(color, '#1b2226', 0.45));
    const ey = ground - size * (1.38 + bob), slant = U.clamp(s - 1, 0, 1);
    [-1, 1].forEach((side) => {
      const ex = x + side * size * 0.13; ctx.fillStyle = '#1b2226';
      ctx.beginPath(); ctx.ellipse(ex, ey, size * 0.05, size * (0.07 - slant * 0.03), 0, 0, Math.PI * 2); ctx.fill();
      if (slant > 0.2) { ctx.strokeStyle = '#1b2226'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ex - side * size * 0.08, ey - size * 0.12); ctx.lineTo(ex + side * size * 0.06, ey - size * (0.12 - 0.06 * slant)); ctx.stroke(); }
    });
    return [...body, ...head];
  }
  const reading = (deg) => (deg < 30 ? 'soft and friendly' : deg < 105 ? 'solid and dependable' : 'sharp and dangerous');
  define('shape-language', {
    h: 300, fidelity: 'model', modelNote: 'The shapes are generated by blending a circle, a square and a star; the sharpest-corner measure is computed live from the outline.',  tip: 'Move the pointer across the right panel to reshape the character',
    hint: 'Left: the three classic shape families, with no detail at all. Right: one character whose outline moves from round to square to pointed. The header measures its sharpest corner, which is what the eye reads first.',
    params: [{ ...range('shape', 'Shape', 0, 2, 0.4, 0.05), fmt: (v) => (v < 0.5 ? 'round' : v < 1.5 ? 'square' : 'pointed') + ` (${v.toFixed(2)})` }, range('points', 'Points on the pointed shape', 3, 7, 3, 1)],
    init: () => ({ t: 0, s: null }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (!I.auto && m.inside && m.x > 330) S.s = U.clamp(((m.x - 340) / 280) * 2, 0, 2);
      else if (I.auto) S.s = null;
    },
    draw(ctx, S, P, W, H) {
      const s = S.s ?? P.shape, n = P.points;
      const probe = shapePoly(0, 0, 50, s, n), deg = sharpest(probe);
      U.clear(ctx, H);
      U.pair(ctx, H, [
        { label: 'three shape families', good: null, verdict: 'round · square · pointed', caption: 'circles read as safe, squares as sturdy, points as a threat, before any color or face is drawn' },
        { label: 'your character', good: null, verdict: `sharpest corner ${Math.round(deg)}°: ${reading(deg)}`, caption: `move the pointer across the right panel: one outline, three personalities` },
      ], (c, w, top, bottom, i) => {
        const g = c.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, '#24434a'); g.addColorStop(1, '#3d6a63'); c.fillStyle = g; c.fillRect(0, top, w, bottom - top);
        c.fillStyle = '#2c4f45'; c.fillRect(0, bottom - 46, w, 46); c.fillStyle = '#5c8a5e'; c.fillRect(0, bottom - 46, w, 3);
        const ground = bottom - 30;
        if (i === 0) [[0, C.good], [1, C.blue], [2, C.bad]].forEach(([shape, color], k) => creature(c, 58 + k * 102, ground, 62, shape, 3, color, S.t + k));
        else {
          const color = s < 1 ? rgb2hex(hex2rgb(C.good).map((v, k) => U.lerp(v, hex2rgb(C.blue)[k], s))) : rgb2hex(hex2rgb(C.blue).map((v, k) => U.lerp(v, hex2rgb(C.bad)[k], s - 1)));
          creature(c, w / 2, ground, 92, s, n, color, S.t);
          const bx = 40, bw = w - 80, by = top + 14; c.fillStyle = C.grid; c.fillRect(bx, by, bw, 4); c.fillStyle = C.ink; c.fillRect(bx + (s / 2) * bw - 2, by - 3, 4, 10);
        }
      });
    },
  });

  // =====================================================================================
  // ART: color and value hierarchy
  // =====================================================================================
  const SCN = { w: 160, h: 108 };
  function hierScene(S, hold, mono) {
    const cv = pad('hier' + hold.toFixed(2) + mono, SCN.w, SCN.h), c = cv.getContext('2d'), { w, h } = SCN;
    const bg = (hue, sat, l) => { const s2 = sat * (1 - 0.8 * hold), l2 = 0.46 + (l - 0.46) * (1 - 0.65 * hold); return hsl2rgb(hue, s2, l2); };
    const put = (rgb, x, y, ww, hh) => { c.fillStyle = rgb2hex(rgb); c.fillRect(Math.round(x), Math.round(y), ww, hh); };
    for (let y = 0; y < 62; y++) put(bg(190 - y * 0.6, 0.75, 0.82 - y * 0.004), 0, y, w, 1);
    for (let x = 0; x < w; x++) { const hh = 40 + Math.sin(x * 0.07) * 6 + Math.sin(x * 0.19 + 1) * 3; put(bg(150, 0.6, 0.62), x, hh, 1, 70 - hh); }
    for (let k = 0; k < 11; k++) { const tx = ((k * 37) % 170) - 6, th = 22 + ((k * 13) % 14), hue = [95, 330, 45, 120][k % 4];
      put(bg(28, 0.5, 0.3), tx + 4, 74 - th * 0.3, 3, th * 0.3 + 2);
      for (let r = 0; r < th * 0.75; r++) { const ww = Math.round(2 + (r / (th * 0.75)) * 10); put(bg(hue, 0.95, 0.55 + ((r + k) % 3) * 0.08), tx + 5 - ww / 2 + 1, 74 - th + r, ww, 1); } }
    for (let y = 72; y < h; y++) put(bg(80, 0.85, 0.5 + ((y * 7) % 5) * 0.04), 0, y, w, 1);
    for (let k = 0; k < 40; k++) put(bg([60, 300, 20][k % 3], 1, 0.6), (k * 29) % w, 74 + ((k * 17) % 30), 2, 1);
    const base = c.getImageData(0, 0, w, h).data;
    // actors keep their saturation and are designed to contrast
    const px = 30 + ((Math.sin(S.t * 0.6) + 1) / 2) * 90, actors = [
      { name: 'player', x: px, y: 84, w: 8, h: 12, rgb: hsl2rgb(195, 0.85, 0.6), dark: hsl2rgb(215, 0.7, 0.22) },
      { name: 'enemy', x: 124, y: 88 + Math.round(Math.abs(Math.sin(S.t * 3)) * -3), w: 10, h: 8, rgb: hsl2rgb(5, 0.9, 0.52), dark: hsl2rgb(350, 0.8, 0.2) },
      { name: 'coin', x: 70, y: 66, w: Math.max(1, Math.round(5 * Math.abs(Math.cos(S.t * 3)))), h: 6, rgb: hsl2rgb(48, 1, 0.62), dark: hsl2rgb(30, 0.9, 0.3) },
    ];
    for (const a of actors) {
      let sum = 0, n = 0; for (let y = Math.max(0, a.y - 6); y < Math.min(h, a.y + a.h + 6); y++) for (let x = Math.max(0, Math.round(a.x) - 6); x < Math.min(w, Math.round(a.x) + a.w + 6); x++) { const i = (y * w + x) * 4; sum += Lstar([base[i], base[i + 1], base[i + 2]]); n++; }
      a.dL = Math.abs(Lstar(a.rgb) - sum / n);
      put(a.dark, a.x - 1, a.y - 1, a.w + 2, a.h + 2); put(a.rgb, a.x, a.y, a.w, a.h);
      if (a.name === 'player') { put([250, 250, 240], a.x + 2, a.y + 2, 4, 3); put(a.dark, a.x + 3, a.y + 3, 1, 1); put(a.dark, a.x + 5, a.y + 3, 1, 1); }
      if (a.name === 'enemy') { put([255, 245, 230], a.x + 2, a.y + 2, 2, 2); put([255, 245, 230], a.x + 6, a.y + 2, 2, 2); }
    }
    let m = 0, m2 = 0, cnt = 0; for (let i = 0; i < base.length; i += 16) { const L = Lstar([base[i], base[i + 1], base[i + 2]]); m += L; m2 += L * L; cnt++; }
    const spread = Math.sqrt(Math.max(0, m2 / cnt - (m / cnt) ** 2));
    if (mono) { const img = c.getImageData(0, 0, w, h), d = img.data; for (let i = 0; i < d.length; i += 4) { const g2 = gray([d[i], d[i + 1], d[i + 2]]); d[i] = d[i + 1] = d[i + 2] = g2[0]; } c.putImageData(img, 0, 0); }
    return { cv, actors, spread };
  }
  define('color-value-hierarchy', {
    h: 300, fidelity: 'live-sim', hint: 'The same level twice. On the left the background is as saturated and contrasty as the characters. On the right it is held back: less saturation and a narrower range of light and dark. The header measures how far the faintest character stands apart from what is behind it, in lightness (ΔL*).',
    params: [range('hold', 'Hold the background back', 0, 1, 0.75, 0.05), toggle('mono', 'Grayscale view', false)],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const scenes = [hierScene(S, 0, P.mono), hierScene(S, P.hold, P.mono)];
      const weak = scenes.map((sc) => sc.actors.reduce((a, b) => (a.dL < b.dL ? a : b)));
      U.clear(ctx, H);
      U.pair(ctx, H, scenes.map((sc, i) => ({
        label: i ? 'background held back' : 'everything at full strength', good: weak[i].dL >= 20,
        verdict: `faintest: ${weak[i].name}, ΔL* ${Math.round(weak[i].dL)}`,
        caption: i ? `background lightness spread ${sc.spread.toFixed(0)}: the eye goes to the characters first` : `background lightness spread ${sc.spread.toFixed(0)}: leaves and flowers compete with the characters`,
      })), (c, w, top, bottom, i) => blitPad(c, scenes[i].cv, 0, top, w, bottom - top));
    },
  });

  // =====================================================================================
  // ART: timing and spacing
  // =====================================================================================
  const EASE = { 'ease in and out': (u) => u * u * (3 - 2 * u), 'ease out (fast start)': (u) => 1 - (1 - u) ** 3, 'ease in (slow start)': (u) => u ** 3 };
  define('timing-and-spacing', {
    h: 320, fidelity: 'live-sim', hint: 'A ball swings from one post to the other in one second, on the number of drawings you pick. The ghosts are every drawing; the ticks under the arc are the spacing chart an animator draws on the key pose. Even ticks move like a machine; ticks bunched at the ends slow into each pose.',
    params: [range('frames', 'Drawings per swing (timing)', 3, 24, 12, 1), pick('ease', 'Spacing (bottom)', Object.keys(EASE), 'ease in and out'), range('hold', 'Hold on each pose', 0, 0.6, 0.25, 0.05, ' s')],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const n = P.frames, cyc = 1 + P.hold, ph = S.t % (2 * cyc), back = ph >= cyc, local = ph % cyc, u = Math.min(1, local / 1), k = Math.min(n - 1, Math.floor(u * n));
      const easeFns = [(x) => x, EASE[P.ease]];
      const gaps = easeFns.map((f) => { const xs = []; for (let j = 0; j < n; j++) xs.push(f(j / (n - 1))); const d = xs.slice(1).map((x, j) => x - xs[j]); return [Math.min(...d), Math.max(...d)]; });
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `even spacing, ${n} drawings`, good: false, verdict: `every gap ${Math.round(gaps[0][0] * 440)} px: mechanical`, caption: `${n} drawings in 1 s is ${n >= 24 ? 'on ones' : `one drawing held for ${(24 / n).toFixed(1)} frames at 24 fps`}` },
        { label: `${P.ease}, ${n} drawings`, good: true, verdict: `gaps from ${Math.round(gaps[1][0] * 440)} to ${Math.round(gaps[1][1] * 440)} px`, caption: 'same drawings, same second: only where they sit along the path changed' },
      ], (c, w, h, i) => {
        const f = easeFns[i], cx = w / 2, piv = 40, R = 300, a0 = -0.78, a1 = 0.78, pos = (v) => { const a = U.lerp(a0, a1, v); return [cx + Math.sin(a) * R * 0.75, piv + Math.cos(a) * (h - 92) * 0.9 + 30]; };
        U.world(c, 0, 28, w, h - 40, { theme: 'dusk', line: h - 60, sun: false });
        c.fillStyle = '#ffffff20'; for (let j = 0; j <= 40; j++) { const p = pos(j / 40); c.fillRect(p[0], p[1], 2, 2); }
        for (let j = 0; j < n; j++) { const p = pos(f(j / (n - 1))); U.circle(c, p[0], p[1], 9, '#ffffff22'); }
        const v = f((back ? n - 1 - k : k) / (n - 1)), p = pos(v);
        c.strokeStyle = '#1b2226'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, 30); c.lineTo(p[0], p[1]); c.stroke();
        U.circle(c, p[0], p[1], 11, i ? C.good : C.bad, '#1b2226');
        const ty = h - 22, x0 = pos(0)[0], x1 = pos(1)[0]; c.fillStyle = C.line; c.fillRect(x0, ty, x1 - x0, 1);
        for (let j = 0; j < n; j++) { const x = pos(f(j / (n - 1)))[0]; c.fillStyle = (back ? n - 1 - k : k) === j ? C.ink : C.mute; c.fillRect(Math.round(x), ty - 5, 2, 10); }
      });
    },
  });

  // =====================================================================================
  // AUDIO: variation against repetition (footsteps)
  // =====================================================================================
  const SURF = [['grass', '#5f8f4e', { freq: 900, q: 0.7, dur: 0.13, gain: 0.32 }], ['stone', '#8d8f93', { freq: 2600, q: 2.2, dur: 0.06, gain: 0.42 }], ['wood', '#a8743f', { freq: 520, q: 4, dur: 0.1, gain: 0.45 }]];
  const VAR = [1, 0.88, 1.13, 0.94, 1.07, 0.82, 1.2, 1.01];
  const snd = () => toggle('sound', 'Sound on', false);
  function playStep(ac, dest, t, surf, variant, semis, gainDb) {
    const s = SURF[surf][2], k = VAR[variant % VAR.length], rate = 2 ** (semis / 12), g = s.gain * 10 ** (gainDb / 20);
    AU.hit(ac, dest, t, { freq: s.freq * k * rate, q: s.q, dur: s.dur * (2 - k) * 0.9, gain: g, rate });
    if (surf === 2) AU.tone(ac, dest, t, 170 * k * rate, 0.07, { type: 'sine', gain: g * 0.5 });
    if (surf === 1) AU.hit(ac, dest, t + 0.012 * k, { freq: 5200 * k, q: 5, dur: 0.025, gain: g * 0.4 });
  }
  define('sound-variation', {
    h: 330, fidelity: 'live-sim', modelNote: 'Footsteps are synthesized from filtered noise rather than recorded samples; the selection logic (surface switch, no-repeat random pick, pitch and volume spread) is the real thing.',
    hint: 'A robot walks over grass, stone and wood. Top: one footstep sound for every step on every surface. Bottom: the surface picks a set of sounds, each step picks one it did not just play, and nudges pitch and volume a little. Each mark under the path is one step: its color is the sound chosen, its height the pitch. Turn the sound on and pick a lane to hear.',
    params: [snd(), pick('listen', 'Listen to', ['one sound', 'variations'], 'variations'), range('variants', 'Sounds per surface', 2, 8, 6), range('pitch', 'Pitch spread', 0, 4, 1.5, 0.5, ' semitones')],
    init: () => ({ t: 0, next: 0.3, n: 0, steps: [[], []], rng: U.rng(7) }),
    update(S, dt, P) {
      S.t += dt;
      while (S.t >= S.next) {
        const x = (S.next * 88) % 640, surf = Math.min(2, Math.floor(x / 214)), r = S.rng;
        const prev = S.steps[1][S.steps[1].length - 1];
        let v = Math.floor(r() * P.variants); if (prev && prev.surf === surf && v === prev.v && P.variants > 1) v = (v + 1 + Math.floor(r() * (P.variants - 1))) % P.variants;
        const semis = (r() * 2 - 1) * P.pitch, gdb = (r() * 2 - 1) * 1.5;
        S.steps[0].push({ x, surf: 0, v: 0, semis: 0, at: S.next }); S.steps[1].push({ x, surf, v, semis, at: S.next });
        S.steps.forEach((l) => { if (l.length > 40) l.shift(); });
        if (P.sound) { const ac = AU.get(), bus = AU.bus(S, 'bus'); if (ac && bus) { const one = P.listen === 'one sound'; playStep(ac, bus, ac.currentTime + 0.02, one ? 0 : surf, one ? 0 : v, one ? 0 : semis, one ? 0 : gdb); } }
        else AU.drop(S, 'bus');
        S.next += 0.36 + (S.n++ % 2) * 0.04;
      }
    },
    draw(ctx, S, P, W, H) {
      const last = S.steps.map((l) => l.slice(-16)), runs = last.map((l) => { let best = 1, cur = 1; for (let k = 1; k < l.length; k++) { cur = l[k].v === l[k - 1].v && l[k].surf === l[k - 1].surf && Math.abs(l[k].semis - l[k - 1].semis) < 0.05 ? cur + 1 : 1; best = Math.max(best, cur); } return best; });
      const distinct = last.map((l) => new Set(l.map((s) => `${s.surf}-${s.v}`)).size);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'one footstep sound everywhere', good: false, verdict: `the same sound ${runs[0]} times in a row`, caption: 'after a few steps the ear hears a loop, not a walk; the floor changes and the sound does not' },
        { label: `${P.variants} sounds per surface, ±${P.pitch} semitones`, good: runs[1] <= 2, verdict: `${distinct[1]} different sounds in the last 16 steps`, caption: 'no sound repeats back to back, and grass, stone and wood each answer with their own set' },
      ], (c, w, h, i) => {
        const gy = h - 46;
        c.fillStyle = '#1f2c33'; c.fillRect(0, 28, w, h - 40);
        SURF.forEach((s, k) => { c.fillStyle = i ? s[1] : '#6b6f68'; c.fillRect(k * 214, gy, 214, 8); });
        const rx = (S.t * 88) % 640, bob = Math.abs(Math.sin(S.t * Math.PI / 0.38)) * 3;
        c.fillStyle = C.ink; c.fillRect(rx - 7, gy - 30 - bob, 14, 18); c.fillStyle = C.accent; c.fillRect(rx - 4, gy - 26 - bob, 8, 4); c.fillStyle = C.ink; c.fillRect(rx - 6, gy - 12, 4, 12 - bob / 2); c.fillRect(rx + 2, gy - 12 + bob / 2, 4, 12 - bob / 2);
        S.steps[i].forEach((s) => { const age = S.t - s.at; if (age > 7) return; const hh = 10 + (s.semis + 4) * 3; c.globalAlpha = U.clamp(1 - age / 7, 0.15, 1); c.fillStyle = i ? `hsl(${(s.v * 47 + s.surf * 120) % 360},60%,62%)` : C.bad; c.fillRect(s.x - 3, gy + 12, 6, hh); c.globalAlpha = 1; });
        if (P.sound && (P.listen === 'one sound') === (i === 0)) U.tag(c, w - 40, 46, '♪ on', C.accent);
      });
    },
  });

  // =====================================================================================
  // AUDIO: mixing, ducking and sidechain
  // =====================================================================================
  const LINES = [[0.8, 2.7], [4.1, 6.1]], BOOMS = [3.3, 6.7], LOOP = 8;
  const voiceOn = (t) => LINES.some(([a, b]) => t >= a && t < b);
  define('audio-ducking', {
    h: 340, fidelity: 'live-sim', modelNote: 'Music and the voice are synthesized; the ducking is a real envelope with attack and release that drives the music bus gain.',
    hint: 'Eight seconds of a level: music plays, a character speaks two lines and two explosions go off. The yellow line is the music level, the blue band is the voice. Top: everything at its authored volume. Bottom: while the voice plays, the music bus is pulled down (ducked) and eased back after the line ends. Turn the sound on and switch lanes to hear the words come forward.',
    params: [snd(), pick('listen', 'Listen to', ['no ducking', 'ducking'], 'ducking'), range('depth', 'Duck depth', 0, 18, 9, 1, ' dB'), range('release', 'Release', 50, 1500, 450, 50, ' ms')],
    init: () => ({ t: 0, g: 1, hist: [] }),
    update(S, dt, P) {
      S.t += dt; const lt = S.t % LOOP, on = voiceOn(lt), target = on ? 10 ** (-P.depth / 20) : 1, tau = on ? 0.06 : P.release / 1000 / 3;
      S.g += (target - S.g) * (1 - Math.exp(-dt / tau));
      S.hist.push({ t: S.t, on, g: S.g, boom: BOOMS.some((b) => Math.abs(lt - b) < dt / 2 + 1e-6) }); while (S.hist.length && S.t - S.hist[0].t > 6) S.hist.shift();
      if (!P.sound) { AU.drop(S, 'mus', 'vox'); return; }
      const ac = AU.get(), mus = AU.bus(S, 'mus'), vox = AU.bus(S, 'vox'); if (!ac || !mus) return;
      mus.gain.setTargetAtTime(P.listen === 'ducking' ? S.g : 1, ac.currentTime, 0.01);
      const notes = [220, 277.2, 329.6, 415.3, 440, 329.6, 277.2, 246.9];
      AU.sequence(S, ac, 0.18, (time, k) => {
        AU.tone(ac, mus, time, notes[k % 8], 0.5, { type: 'sawtooth', gain: 0.07 }); if (k % 4 === 0) AU.tone(ac, mus, time, 110, 0.7, { type: 'triangle', gain: 0.16 });
        const lt2 = (S.t + (time - ac.currentTime)) % LOOP;
        if (voiceOn(lt2)) [0, 0.09].forEach((o, j) => { const f = (k + j) % 3 === 0 ? 700 : (k + j) % 3 === 1 ? 1150 : 480, src = ac.createOscillator(), bp = ac.createBiquadFilter(), g = ac.createGain(); src.type = 'sawtooth'; src.frequency.value = 150 + ((k * 7 + j * 3) % 5) * 9; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 5; g.gain.setValueAtTime(0, time + o); g.gain.linearRampToValueAtTime(0.5, time + o + 0.015); g.gain.exponentialRampToValueAtTime(0.001, time + o + 0.08); src.connect(bp).connect(g).connect(vox); src.start(time + o); src.stop(time + o + 0.1); });
        if (BOOMS.some((b) => lt2 >= b && lt2 < b + 0.18)) AU.hit(ac, mus, time, { freq: 120, q: 0.6, dur: 0.6, gain: 0.7, type: 'lowpass' });
      });
    },
    draw(ctx, S, P, W, H) {
      const db = (g) => 20 * Math.log10(Math.max(g, 1e-4)), duckDb = db(Math.min(...S.hist.filter((h) => h.on).map((h) => h.g).concat([1]))), voiceDb = -3, musDb = -6;
      const snr = [voiceDb - musDb, voiceDb - (musDb + duckDb)];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'music at full level under the voice', good: snr[0] >= 6, verdict: `voice only ${snr[0].toFixed(0)} dB above the music`, caption: 'the line plays, but the words sit inside the music and players miss them' },
        { label: `music ducked ${P.depth} dB, released over ${P.release} ms`, good: snr[1] >= 6, verdict: `voice ${snr[1].toFixed(0)} dB above the music`, caption: P.release < 150 ? 'a very short release pumps: the music jumps back between words' : 'the music steps back for the line and returns once it ends' },
      ], (c, w, h, i) => {
        const top = 40, bot = h - 22, Y = (d) => top + ((0 - d) / 24) * (bot - top), X = (t) => w - 20 - (S.t - t) * ((w - 40) / 6);
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        [0, -6, -12, -18].forEach((d) => { c.fillStyle = C.grid; c.fillRect(20, Y(d), w - 40, 1); });
        S.hist.forEach((p) => { if (p.on) { c.fillStyle = C.info + '55'; c.fillRect(X(p.t), Y(voiceDb) - 4, 2.5, 8); } if (p.boom) { c.fillStyle = C.bad; c.fillRect(X(p.t) - 1, Y(0), 3, Y(-18) - Y(0)); } });
        c.strokeStyle = C.yellow; c.lineWidth = 2; c.beginPath(); S.hist.forEach((p, k) => { const y = Y(musDb + (i ? db(p.g) : 0)); k ? c.lineTo(X(p.t), y) : c.moveTo(X(p.t), y); }); c.stroke();
        if (P.sound && (P.listen === 'ducking') === (i === 1)) U.tag(c, w - 40, 46, '♪ on', C.accent);
      });
    },
  });

  // =====================================================================================
  // AUDIO: HRTF and spatial audio
  // =====================================================================================
  define('hrtf-spatial-audio', {
    h: 340, fidelity: 'model', tip: 'Point anywhere around the heads to place the sound',
    modelNote: 'The time difference uses the Woodworth spherical-head formula. The spectra are a simplified head-shadow and pinna model for the picture; the sound you hear uses the browser\'s real HRTF panner (Web Audio PannerNode with panningModel HRTF) against its equal-power panner.',
    hint: 'A sound circles the listener, seen from above (nose up). Left: plain stereo panning sets only left and right volume. Right: a head-related transfer function (HRTF) also delays the far ear and shapes the spectrum the way the head and outer ear do. The faint dot is the mirror position behind (or in front of) the listener. Headphones on, sound on, then switch panners.',
    params: [snd(), pick('model', 'Hear', ['stereo pan', 'HRTF'], 'HRTF'), range('speed', 'Orbit speed', 0, 60, 25, 5, '°/s')],
    init: () => ({ t: 0, az: 30 }),
    update(S, dt, P, I) {
      S.t += dt; const m = I?.mouse;
      if (m?.inside && !I.auto) { const pw = 320, cx = (m.x % pw) - pw / 2, cy = m.y - 170; S.az = (Math.atan2(cx, -cy) * 180) / Math.PI; } else S.az += P.speed * dt;
      if (!P.sound) { AU.drop(S, 'bus', 'pan'); S.panModel = null; return; }
      const ac = AU.get(), bus = AU.bus(S, 'bus'); if (!ac || !bus) return;
      const model = P.model === 'HRTF' ? 'HRTF' : 'equalpower';
      if (!S.pan || S.panModel !== model) { AU.drop(S, 'pan'); S.pan = ac.createPanner(); S.pan.panningModel = model; S.pan.distanceModel = 'inverse'; S.pan.refDistance = 2; S.pan.connect(bus); S.panModel = model; }
      const a = (S.az * Math.PI) / 180, x = Math.sin(a) * 2, z = -Math.cos(a) * 2;
      if (S.pan.positionX) { S.pan.positionX.value = x; S.pan.positionY.value = 0; S.pan.positionZ.value = z; } else S.pan.setPosition(x, 0, z);
      AU.sequence(S, ac, 0.3, (time, k) => { AU.hit(ac, S.pan, time, { freq: 3000, q: 0.5, dur: 0.09, gain: 0.6, type: 'highpass' }); if (k % 2) AU.tone(ac, S.pan, time, 660, 0.12, { type: 'square', gain: 0.05 }); });
    },
    draw(ctx, S, P, W, H) {
      const a = (((S.az % 360) + 540) % 360) - 180, rad = (a * Math.PI) / 180, lat = Math.asin(Math.sin(rad)), itd = (0.0875 / 343) * (lat + Math.sin(lat)) * 1000;
      const pan = Math.sin(rad), mirror = 180 - a, shadow = 10 * Math.abs(Math.sin(rad)), front = Math.cos(rad) > 0;
      U.clear(ctx, H);
      U.pair(ctx, H, [
        { label: 'stereo pan', good: false, verdict: `pan ${pan >= 0 ? 'R' : 'L'} ${Math.abs(pan).toFixed(2)}: the mirror point gets the same`, caption: 'left and right volume only: a sound in front and one behind are the same pair of numbers' },
        { label: 'HRTF', good: true, verdict: `far ear ${Math.abs(itd).toFixed(2)} ms later, ${shadow.toFixed(0)} dB darker`, caption: `delay and head shadow place it left or right; the outer-ear notch says ${front ? 'front' : 'behind'}` },
      ], (c, w, top, bottom, i) => {
        const cx = w / 2, cy = 170, R = 92;
        c.fillStyle = '#1b2529'; c.fillRect(0, top, w, bottom - top);
        c.strokeStyle = C.grid; c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
        const pos = (deg) => [cx + Math.sin((deg * Math.PI) / 180) * R, cy - Math.cos((deg * Math.PI) / 180) * R];
        const [sx, sy] = pos(a), [mx, my] = pos(mirror);
        U.circle(c, mx, my, 7, null, C.mute); c.setLineDash([3, 3]); c.strokeStyle = C.mute; c.beginPath(); c.moveTo(sx, sy); c.lineTo(mx, my); c.stroke(); c.setLineDash([]);
        U.circle(c, sx, sy, 9, C.accent); for (let k = 1; k <= 3; k++) { const ph = (S.t * 1.5 + k / 3) % 1; c.strokeStyle = `rgba(255,180,84,${1 - ph})`; c.beginPath(); c.arc(sx, sy, 9 + ph * 22, 0, Math.PI * 2); c.stroke(); }
        U.circle(c, cx, cy, 20, '#d9c3a5', '#7a6a55'); c.fillStyle = '#d9c3a5'; c.beginPath(); c.moveTo(cx - 6, cy - 18); c.lineTo(cx, cy - 28); c.lineTo(cx + 6, cy - 18); c.fill();
        const near = pan >= 0 ? 1 : -1, earC = (side) => (i ? (side === near ? C.good : C.bad) : U.clamp(side * pan, -1, 1) > 0 ? C.good : C.bad);
        [-1, 1].forEach((side) => { c.fillStyle = earC(side); c.fillRect(cx + side * 21 - 3, cy - 6, 6, 12); });
        const gx = 24, gy = bottom - 52, gw = w - 48, gh = 40;
        c.fillStyle = C.grid; c.fillRect(gx, gy + gh, gw, 1);
        const spec = (deg, ear) => (f) => { const r2 = (deg * Math.PI) / 180, s = Math.sin(r2) * ear, fr = Math.cos(r2) > 0; if (!i) return 0.7 * (0.5 + 0.5 * s); let v = 0.75 - (f > 0.3 && s < 0 ? Math.abs(s) * 0.35 * (f - 0.3) / 0.7 : 0); v -= (fr ? 0.3 : 0.12) * Math.exp(-(((f - (fr ? 0.62 : 0.45)) / 0.05) ** 2)); if (!fr) v -= 0.18 * U.clamp((f - 0.5) / 0.5, 0, 1); return v; };
        [[a, C.accent], [mirror, C.mute]].forEach(([deg, col]) => { c.strokeStyle = col; c.lineWidth = deg === a ? 2 : 1; c.beginPath(); for (let k = 0; k <= 60; k++) { const f = k / 60, v = (spec(deg, 1)(f) + spec(deg, -1)(f)) / 2; const x = gx + f * gw, y = gy + gh - v * gh; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); });
        c.lineWidth = 1;
        if (P.sound && (P.model === 'HRTF') === (i === 1)) U.tag(c, w - 36, top + 18, '♪ on', C.accent);
      });
    },
  });

  // =====================================================================================
  // AUDIO: latency and buffer size
  // =====================================================================================
  define('audio-latency', {
    h: 360, fidelity: 'model', play: { controls: 'Space or tap to hit the drum', tap: 'Space' },
    modelNote: 'The mixer\'s work per callback is a model (a steady load plus rare scheduling spikes). The latency arithmetic (buffers × frames ÷ sample rate) is exact, and the sound you hear is delayed by that amount on top of your device\'s own output latency.',
    hint: 'The audio device asks the mixer for a block of samples every buffer period. Top: each bar is one callback; its height is how long the mixer took, and the line is the deadline. A bar over the line is an underrun, heard as a click. Bottom: a drum hit; the gap between the press and the sound is the latency the buffers add. Small buffers answer fast and click; big ones are safe and late.',
    params: [snd(), pick('frames', 'Buffer size (frames)', ['64', '128', '256', '512', '1024', '2048'], '256'), range('count', 'Buffers in the queue', 2, 4, 3), range('load', 'Mixer load', 10, 90, 45, 5, '%')],
    init: () => ({ t: 0, cbT: 0, cbs: [], under: [], taps: [], nextTap: 0.5, rng: U.rng(11) }),
    update(S, dt, P, I) {
      S.t += dt; const fr = +P.frames, period = fr / 48000, lat = (P.count * fr) / 48000;
      while (S.cbT < S.t) { const spike = S.rng() < 0.04 ? 1 + S.rng() * 4 : 0, cost = period * (P.load / 100) * (0.85 + S.rng() * 0.3) + spike / 1000 + 0.0002; const bad = cost > period * (P.count - 1);
        S.cbs.push({ t: S.cbT, cost, period, bad }); if (bad) { S.under.push(S.cbT); if (P.sound) { const ac = AU.get(), bus = AU.bus(S, 'bus'); if (ac && bus) AU.tone(ac, bus, ac.currentTime + 0.01, 3000, 0.012, { type: 'square', gain: 0.25 }); } }
        S.cbT += period; }
      while (S.cbs.length && S.t - S.cbs[0].t > 0.5) S.cbs.shift(); while (S.under.length && S.t - S.under[0] > 10) S.under.shift();
      const hit = I?.auto ? S.t >= S.nextTap : I?.pressed?.has('Space') || I?.mouse?.clicked;
      if (hit) { S.nextTap = S.t + 0.9; S.taps.push({ t: S.t, lat }); if (P.sound) { const ac = AU.get(), bus = AU.bus(S, 'bus'); if (ac && bus) { const at = ac.currentTime + 0.005 + lat; AU.tone(ac, bus, at, 90, 0.35, { type: 'sine', gain: 0.6, glide: 0.5 }); AU.hit(ac, bus, at, { freq: 1800, q: 0.8, dur: 0.05, gain: 0.25 }); } } }
      if (!P.sound) AU.drop(S, 'bus');
      while (S.taps.length > 4) S.taps.shift();
    },
    draw(ctx, S, P, W, H) {
      const fr = +P.frames, period = (fr / 48000) * 1000, lat = P.count * period, n = S.under.length;
      const ac = P.sound ? AU.ac : null, dev = ac ? ((ac.baseLatency || 0) + (ac.outputLatency || 0)) * 1000 : 0;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${fr} frames at 48 kHz: a callback every ${period.toFixed(1)} ms`, good: n === 0, verdict: n ? `${n} underrun${n > 1 ? 's' : ''} in the last 10 s` : 'no underruns in 10 s', caption: `the mixer may run late by up to ${((P.count - 1) * period).toFixed(1)} ms before the device runs dry` },
        { label: `${P.count} buffers queued`, good: lat <= 20, verdict: `${lat.toFixed(1)} ms from press to sound`, caption: dev ? `your browser adds about ${dev.toFixed(0)} ms of its own on top` : 'a drummer notices a delay of about 10 ms; most players notice past 30–40 ms' },
      ], (c, w, h, i) => {
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        if (i === 0) {
          const base = h - 24, span = 500, X = (t) => w - 16 - ((S.t - t) * 1000 / span) * (w - 32), sc = 10, dl = base - (P.count - 1) * period * sc;
          c.fillStyle = C.bad; c.fillRect(16, Math.max(34, dl), w - 32, 1);
          S.cbs.forEach((b) => { const x0 = X(b.t), x1 = X(b.t + b.period); c.fillStyle = b.bad ? C.bad : C.info; const hh = Math.min(base - 34, b.cost * 1000 * sc); c.fillRect(x0, base - hh, Math.max(1, x1 - x0 - 1), hh); });
          return;
        }
        const y = h / 2 + 8, X = (ms) => 40 + (ms / 120) * (w - 80);
        U.strip(c, 40, y + 22, w - 80, { from: 0, to: 0.12, tick: 0.01 });
        const tap = S.taps[S.taps.length - 1];
        if (tap) { const age = (S.t - tap.t) * 1000; c.fillStyle = C.ink; c.fillRect(X(0) - 1, y - 30, 2, 40); U.text(c, 'press', X(0), y - 34, C.ink, 10, 'center');
          c.fillStyle = C.info + '40'; c.fillRect(X(0), y - 8, X(Math.min(lat, 120)) - X(0), 16);
          for (let k = 0; k < P.count; k++) { c.strokeStyle = C.info; c.strokeRect(X(k * period) + 0.5, y - 8 + 0.5, X(period) - X(0) - 1, 15); }
          if (age >= lat) { const r = 6 + Math.min(16, (age - lat) / 6); U.circle(c, X(Math.min(lat, 120)), y, r, null, C.accent); U.text(c, 'sound', X(Math.min(lat, 120)), y - 34, C.accent, 10, 'center'); } }
      });
    },
  });

  // =====================================================================================
  // NET: authority models
  // =====================================================================================
  define('authority-models', {
    h: 340, fidelity: 'model', modelNote: 'A slowed-down message diagram: each client\'s request takes its one-way latency to reach the server. Times are real milliseconds, played at a quarter speed so the messages can be seen.',
    hint: 'Players A and B both reach a coin at almost the same moment, each on their own screen. Top: each client decides for itself and tells the others. Bottom: each client asks, and the server alone decides who got it. Dots are messages, slowed down four times so you can watch them. Turn on the cheat to have B claim the coin from across the map.',
    params: [range('latA', 'A one-way latency', 10, 150, 80, 5, ' ms'), range('latB', 'B one-way latency', 10, 150, 20, 5, ' ms'), range('gap', 'B touches later by', 0, 100, 30, 5, ' ms'), toggle('cheat', 'B cheats', false)],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt * 0.25; },
    draw(ctx, S, P, W, H) {
      const T = (S.t % 1) * 1000, tA = 300, tB = 300 + P.gap, arA = tA + P.latA, arB = tB + P.latB, bValid = !P.cheat;
      const srvWinner = !bValid ? 'A' : arA <= arB ? 'A' : 'B', back = { A: P.latA, B: P.latB };
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'each client decides', good: false, verdict: T > Math.max(arA, arB) ? 'coin counted twice: A 1, B 1' : 'waiting…', caption: P.cheat ? 'B grabbed the coin from 40 m away and nobody checked' : 'both screens showed a pickup, both told the others, and nobody can say who was right' },
        { label: 'the server decides', good: true, verdict: T > Math.min(arA, bValid ? arB : 1e9) ? `one coin: ${srvWinner} gets it` : 'waiting…', caption: !bValid ? 'the server checks the distance and throws B\'s claim away' : srvWinner === 'B' && tA < tB ? `A touched first, but B's request arrived ${arA - arB} ms sooner: first to arrive wins unless the server rewinds` : 'the first request to arrive wins; the loser sees the coin vanish' },
      ], (c, w, h, i) => {
        const decision = srvWinner === 'A' ? arA : arB;
        U.world(c, 0, 28, w, h-28, {theme:'dusk', line:98, ground:true});
        U.shape(c, 242, 38, 156, 108, C.bg, C.line);
        U.text(c, i ? 'Server validation' : 'Pickup reports', 320, 58, C.ink, 13, 'center');
        for (const [j,k] of ['A','B'].entries()) {
          const dir = j ? -1 : 1, col = j ? C.pink : C.blue;
          const touch = j ? tB : tA, arrival = touch + back[k], far = j && P.cheat;
          const coin = j ? 500 : 140, u = far ? 0 : Math.min(1,T/touch);
          const done = i ? T >= decision + back[k] : T >= touch;
          const won = done && (!i || k === srvWinner);
          U.hero(c, coin-dir*(104-82*u),126,{h:58,color:col,face:dir,run:u<1?u*12:0});
          if (!done) U.prop(c,'coin',coin,116,29);
          U.tag(c, j?520:120,53,k+'  ·  '+(won?'+1 coin':done?'missed':T>=touch?'claim sent':back[k]+' ms'),col);
          const y=81+j*24, edge=j?398:242;
          U.text(c,k+'   '+(T<arrival?'…':arrival+' ms'),256,y,col,13);
          U.text(c,T<arrival?'':i && far?'too far':i && k!==srvWinner?'late':'+1',384,y,
            i && k!==srvWinner?C.bad:C.good,13,'right');
          const travel=(start,a,b,color)=>{
            const t=(T-start)/back[k];
            if(t>=0 && t<1) U.circle(c,U.lerp(a,b,t),91,6,color);
          };
          travel(touch,coin,edge,col);
          if(i) travel(decision,edge,coin,C.good);
        }
        U.text(c,Math.floor(T)+' ms',320,133,C.mute,12,'center');
      });
    },
  });

  // =====================================================================================
  // NET: tick rate and bandwidth budget
  // =====================================================================================
  define('tick-rate-bandwidth', {
    h: 380, fidelity: 'live-sim',
    hint: 'Top: an enemy strafes back and forth. The faint outline is where the server has it now; the solid one is what you see, blended between snapshots two ticks in the past, the usual safety margin against a late packet. Dots are the snapshots that arrived. Bottom: the bytes it costs to send every player to every client at that rate, at five rates. White marks the budget and teal marks packet headers.',
    params: [pick('tick', 'Server tick and send rate', ['10', '20', '30', '64', '128'], '30'), range('players', 'Players', 2, 100, 16), range('bytes', 'Bytes per player per snapshot', 6, 64, 20, 2), range('budget', 'Budget per client', 64, 2000, 512, 32, ' kbit/s')],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const hz = +P.tick, step = 1 / hz, delay = 2 * step, pos = (t) => 320 + 130 * Math.sin(t * 1.6), vmax = (130 * 1.6) / 40;
      const pkt = 28 + 12 + P.players * P.bytes, down = (hz * pkt * 8) / 1000, up = (down * P.players) / 1000;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${hz} snapshots a second, drawn ${Math.round(delay * 1000)} ms in the past`, good: delay <= 0.1, verdict: `up to ${(vmax * delay).toFixed(2)} m behind where it is`, caption: 'a slower tick means older snapshots to blend between, so the target you aim at lags further' },
        { label: `${P.players} players × ${P.bytes} bytes + 40 bytes of headers`, good: down <= P.budget, verdict: `${down.toFixed(0)} kbit/s per client, server sends ${up.toFixed(1)} Mbit/s`, caption: down > P.budget ? 'over budget: lower the rate for far players, send less per player, or send only what changed' : 'fits: the cost grows with tick rate × players, and the server pays it once per client' },
      ], (c, w, h, i) => {
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        if (i === 0) {
          const gy=143;
          U.world(c,0,28,w,h-28,{theme:'city',line:gy-28,ground:true});
          const t = S.t, shown = t - delay, k0 = Math.floor(shown / step), u = shown / step - k0, x = U.lerp(pos(k0 * step), pos((k0 + 1) * step), u);
          for (let k = Math.floor(t / step); k > Math.floor((t - 1.2) / step); k--) { const sx = pos(k * step); c.globalAlpha = U.clamp(1 - (t - k * step) / 1.2, 0.1, 1); U.circle(c, sx, gy - 6, 2.5, C.info); c.globalAlpha = 1; }
          const pose={h:74,face:Math.cos(t*1.6)>0?1:-1,run:t*10};
          U.hero(c,x,gy,{...pose,color:C.bad});
          U.hero(c,pos(t),gy,{...pose,ghost:true,color:C.ink});
          U.tag(c,82,58,'Server · now',C.ink);
          U.tag(c,550,58,'View · −'+Math.round(delay*1000)+' ms',C.bad);
          if(Math.abs(x-pos(t))>3) U.arrow(c,x,gy+14,pos(t),gy+14,C.yellow,2);
          return;
        }
        const stride=pkt*8/1000, scale=390/Math.max(P.budget,128*stride);
        [10,20,30,64,128].forEach((rate,k)=>{
          const y=39+k*27, cost=rate*stride, active=rate===hz;
          const color=cost>P.budget?C.bad:C.good;
          if(active) U.shape(c,10,y-4,620,25,'#34454b');
          U.text(c,rate+' Hz',80,y+13,active?C.ink:C.mute,13,'right');
          U.shape(c,98,y,390,16,C.bg);
          c.fillStyle=color; c.fillRect(98,y,cost*scale,16);
          c.fillStyle=C.info; c.fillRect(98,y,rate*.32*scale,16);
          U.text(c,cost.toFixed(1)+' kbit/s',616,y+13,color,13,'right');
        });
        c.fillStyle=C.ink; c.fillRect(98+P.budget*scale,33,2,135);
      });
    },
  });

  // =====================================================================================
  // NET: snapshot compression (quantization and delta against the acked baseline)
  // =====================================================================================
  define('snapshot-delta-compression', {
    h: 360, fidelity: 'live-sim',
    hint: 'Sixty-four crates in a 64 m world; a different subset moves in each burst. Every 33 ms the server writes a snapshot of all of them. Gray: 32-bit floats for position and rotation. Blue: the same values quantized to the precision you choose. Green: only the crates that changed since the last snapshot the client confirmed. Packet loss makes that baseline older, so more crates count as changed.',
    params: [range('moving', 'Crates moving', 0, 100, 20, 5, '%'), pick('prec', 'Position precision', ['0.5 mm', '1 mm', '2 mm', '5 mm', '10 mm'], '1 mm'), range('loss', 'Packet loss', 0, 40, 5, 1, '%')],
    init: () => { const rng = U.rng(5), cubes = []; for (let k = 0; k < 64; k++) cubes.push({ x: (k % 8) * 8 + 4, y: Math.floor(k / 8) * 8 + 4, z: 0.5, a: rng() * 6.28, vx: rng() * 2 - 1, vy: rng() * 2 - 1, w: rng() * 2 - 1, r: rng() });
      return { t: 0, acc: 0, seq: 0, cubes, snaps: {}, acks: [], acked: -1, rng: U.rng(9), last: null }; },
    update(S, dt, P) {
      S.t += dt; S.acc += dt; const prec = parseFloat(P.prec) / 1000, pb = Math.ceil(Math.log2(64 / prec)), mv = P.moving / 100;
      while (S.acc >= 1 / 30) { S.acc -= 1 / 30;
        S.cubes.forEach((q) => {
          // Stagger short bursts so older baselines include more movers.
          if ((q.r + Math.floor(S.seq / 9) * .037) % 1 >= mv) return;
          q.x += q.vx * 0.06; q.y += q.vy * 0.06; q.a += q.w * 0.05; q.z = 0.5 + 0.3 * Math.abs(Math.sin(S.t * 3 + q.r * 9)); if (q.x < 1 || q.x > 63) q.vx *= -1; if (q.y < 1 || q.y > 63) q.vy *= -1; });
        const snap = S.cubes.map((q) => [Math.round(q.x / prec), Math.round(q.y / prec), Math.round(q.z / prec), Math.round((((q.a % 6.2832) + 6.2832) % 6.2832) / 6.2832 * 511)].join(','));
        S.acks = S.acks.filter((a) => { if (a.at <= S.seq) { S.acked = Math.max(S.acked, a.seq); return false; } return true; });
        const base = S.snaps[S.acked], changed = snap.map((s, k) => !base || base[k] !== s);
        const nc = changed.filter(Boolean).length, raw = 4 + 64 * 28, quant = 4 + Math.ceil((64 * (3 * pb + 29)) / 8), delta = !base ? quant : 4 + 2 + Math.ceil((64 + nc * (3 * pb + 29)) / 8);
        S.snaps[S.seq] = snap; delete S.snaps[S.seq - 90];
        if (S.rng() >= P.loss / 100) S.acks.push({ seq: S.seq, at: S.seq + 4 });
        S.last = { changed, nc, pb, raw, quant, delta, age: base ? S.seq - S.acked : null }; S.seq++; }
    },
    draw(ctx, S, P, W, H) {
      const L = S.last || {changed:Array(64).fill(true),nc:64,pb:16,raw:1796,quant:620,delta:620,age:null};
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${L.nc} of 64 crates changed since the confirmed snapshot`, good: null, verdict: L.age == null ? 'no baseline yet: full snapshot' : `baseline is ${L.age} packets old`, caption: `${L.pb} bits per axis for ${P.prec} over 64 m; rotation as 29 bits (smallest three)` },
        {label:'Current packet',verdict:L.delta+' B of '+L.raw+' B',caption:'The delta includes a baseline ID and one change bit per crate. When everything moves the mask adds overhead.'},
      ], (c,w,h,i)=>{
        U.gridBg(c,w,h,24);
        if(!i){
          S.cubes.forEach((q,k)=>{
            const color=L.changed[k]?C.good:'#75918c';
            c.save(); c.translate(22+q.x*3.8,59+q.y*1.55);
            c.rotate(q.a); U.shape(c,-7,-7,14,14,color);
            c.strokeStyle=C.bg; c.strokeRect(-5,-5,10,10);
            c.beginPath(); c.moveTo(-5,-5); c.lineTo(5,5); c.stroke(); c.restore();
            U.shape(c,332+(k%16)*17,65+Math.floor(k/16)*17,14,14,L.changed[k]?C.good:C.line);
          });
          U.text(c,'Server positions',20,48,C.ink,12);
          U.text(c,'64-bit change mask',332,51,C.ink,14);
          U.text(c,L.nc+' sent   ·   '+(64-L.nc)+' reused',332,151,C.good,14);
          return;
        }
        [['Float32',L.raw,C.mute],['Quantized',L.quant,C.blue],['Delta',L.delta,C.good]].forEach(([label,n,col],k)=>{
          const y=44+43*k;
          U.text(c,label,20,y+17,col,14);
          U.shape(c,119,y,413,24,C.grid);
          c.fillStyle=col; c.fillRect(119,y,413*n/L.raw,24);
          U.text(c,n+' B',615,y+17,col,14,'right');
        });
      });
    },
  });

  // =====================================================================================
  // NET: rollback netcode (real rollback on a tiny deterministic fighting game)
  // =====================================================================================
  // state: [x1, cd1, hp1, x2, cd2, hp2, hit1, hit2]; input bits: 1 left, 2 right, 4 attack. Integers only.
  function fstep(s0, a, b) {
    const s = s0.slice();
    [a, b].forEach((inp, p) => { const o = p * 3, dir = (inp & 2 ? 1 : 0) - (inp & 1 ? 1 : 0); if (s[o + 1] < 18) s[o] += dir * 3; s[o] = Math.max(40, Math.min(600, s[o]));
      if (s[o + 1] > 0) s[o + 1]--; else if (inp & 4) s[o + 1] = 30; if (s[o + 1] === 0) s[6 + p] = 0; });
    if (s[3] - s[0] < 36) { const m = (s[0] + s[3]) >> 1; s[0] = m - 18; s[3] = m + 18; }
    [0, 1].forEach((p) => { const o = p * 3, e = (1 - p) * 3, act = s[o + 1] >= 20 && s[o + 1] <= 24; if (act && !s[6 + p] && s[3] - s[0] < 76) { s[6 + p] = 1; s[e + 2] = s[e + 2] > 1 ? s[e + 2] - 1 : 10; s[e] += p ? -14 : 14; } });
    return s;
  }
  const F0 = [220, 0, 10, 420, 0, 10, 0, 0];
  const pattern = (f, seed, len) => { const seg = Math.floor(f / len), h = U.hash(seg, seed), opts = seed === 31 ? [0, 1, 1, 2, 4, 5, 5, 6, 0, 1] : [0, 2, 2, 1, 4, 6, 6, 5, 0, 2]; return opts[Math.floor(h * opts.length)] | (U.hash(seg, seed + 9) < 0.45 && f % len < 3 ? 4 : 0); };
  const remoteIn = (f) => pattern(f, 31, 14);
  define('rollback-netcode', {
    h: 400, fidelity: 'live-sim', play: { controls: '← → move, Space attacks', tap: 'Space' },
    hint: 'Two copies of a tiny fighting game, both online against the same remote player. You are blue, the remote player is pink. Top: delay-based netcode waits until the remote input has arrived, so your own button also waits. Bottom: rollback netcode runs your input at once, guesses that the remote player keeps doing what they did last, and when the real input arrives and differs, rewinds to that frame and re-simulates to the present. The dashed outline is where the remote player really is; a pink box and line flash where a wrong guess was corrected; the strip below marks re-simulated frames.',
    params: [range('lat', 'One-way latency', 0, 200, 80, 5, ' ms'), range('delay', 'Rollback input delay', 0, 4, 2, 1, ' frames')],
    init: () => ({ acc: 0, F: 0, cur: F0.slice(), states: {}, used: {}, known: -1, truth: F0.slice(), dly: F0.slice(), localIn: {}, resim: [], rolls: [], snaps: [], presses: [], hashOk: true, lastCheck: -1 }),
    update(S, dt, P, I) {
      S.acc += Math.min(dt, 0.1);
      const D = Math.round(P.lat / (1000 / 60)), k = P.delay;
      while (S.acc >= 1 / 60) { S.acc -= 1 / 60; const F = S.F;
        let inp = 0; if (I && !I.auto) { if (I.keys.has('ArrowLeft')) inp |= 1; if (I.keys.has('ArrowRight')) inp |= 2; if (I.keys.has('Space') || I.pressed.has('Space') || I.mouse?.down) inp |= 4; } else inp = pattern(F, 77, 20);
        S.localIn[F] = inp; if ((inp & 4) && !(S.localIn[F - 1] & 4)) S.presses.push(F);
        const loc = (g) => S.localIn[g - k] || 0;
        // rollback: newest remote input that has arrived
        const newest = F + k - D; let from = Infinity;
        for (let f = S.known + 1; f <= newest; f++) { if (S.used[f] !== undefined && S.used[f] !== remoteIn(f) && f < F) from = Math.min(from, f); }
        if (newest > S.known) S.known = newest;
        const guess = (g) => (g <= S.known ? remoteIn(g) : remoteIn(S.known));
        let n = 0, before = S.cur[3];
        if (from < F && S.states[from]) { let s = S.states[from]; for (let g = from; g < F; g++) { S.states[g] = s; S.used[g] = guess(g); s = fstep(s, loc(g), S.used[g]); n++; } S.cur = s; S.snaps.push({ F, px: Math.abs(S.cur[3] - before), from: before, to: S.cur[3] }); }
        S.states[F] = S.cur; S.used[F] = guess(F); S.cur = fstep(S.cur, loc(F), S.used[F]);
        S.truth = fstep(S.truth, loc(F), remoteIn(F));
        S.dly = fstep(S.dly, S.localIn[F - D] || 0, remoteIn(F));
        S.resim.push(n); if (S.resim.length > 120) S.resim.shift(); if (n) S.rolls.push({ F, n }); S.rolls = S.rolls.filter((r) => F - r.F < 180); S.snaps = S.snaps.filter((r) => F - r.F < 180); S.presses = S.presses.filter((p) => F - p < 60);
        // check: the state at the last fully confirmed frame equals the no-latency truth
        delete S.states[F - 240]; delete S.used[F - 240]; delete S.localIn[F - 240];
        S.F++; }
      // keep a truth history to compare confirmed frames
      S.th = S.th || {}; S.th[S.F] = S.truth; delete S.th[S.F - 240];
      const c = Math.min(S.known, S.F - 1); if (S.states[c + 1] && S.th[c + 1]) S.hashOk = S.states[c + 1].join() === S.th[c + 1].join();
    },
    draw(ctx, S, P, W, H) {
      const D = Math.round(P.lat / (1000 / 60)), pred = Math.max(0, D - P.delay), rolls = S.rolls.length, deep = S.rolls.reduce((a, r) => Math.max(a, r.n), 0), snap = S.snaps.reduce((a, r) => Math.max(a, r.px), 0);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `delay-based: wait ${D} frames for the remote input`, good: D <= 2, verdict: `your input shows ${D} frames (${Math.round(D * 16.7)} ms) late`, caption: 'always correct, never rewinds, but every button press feels heavy' },
        { label: `rollback: ${P.delay} frame${P.delay === 1 ? '' : 's'} of input delay, up to ${pred} frames guessed`, good: S.hashOk, verdict: `${(rolls / 3).toFixed(1)} rollbacks/s, deepest ${deep}, ${S.hashOk ? 'state matches' : 'state differs!'}`, caption: pred === 0 ? 'the input delay covers the whole trip: nothing to guess, nothing to roll back' : `a wrong guess moves the remote player by up to ${snap} px when it is corrected` },
      ], (c, w, h, i) => {
        const gy = h - 46, st = i ? S.cur : S.dly;
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40); c.fillStyle = '#2a3a40'; c.fillRect(20, gy, w - 40, 4);
        const fighter = (x, cd, col, face, ghost) => { const act = cd >= 20 && cd <= 24;
          if (ghost) { U.hero(c, x, gy, { h: 54, color: col, face, ghost: true }); return; }
          if (act) { c.fillStyle = col; c.fillRect(face > 0 ? x + 8 : x - 38, gy - 34, 30, 7); }
          U.hero(c, x, gy, { h: 54, color: col, face, flash: cd >= 25 && cd <= 27 }); };
        fighter(st[0], st[1], C.blue, 1); fighter(st[3], st[4], C.pink, -1);
        if (i && Math.abs(S.truth[3] - st[3]) > 1) fighter(S.truth[3], 0, C.pink, -1, true);
        // each correction: where the guess had the remote player, fading, with a line to where the rollback put them
        if (i) S.snaps.forEach((r) => { const age = S.F - r.F; if (age > 24 || r.px < 2) return; c.globalAlpha = 1 - age / 24; c.strokeStyle = C.bad; c.lineWidth = 2; c.strokeRect(r.from - 11, gy - 54, 22, 54);
          c.beginPath(); c.moveTo(r.from, gy - 62); c.lineTo(r.to, gy - 62); c.stroke(); c.fillStyle = C.bad; c.fillRect(r.to - 2, gy - 65, 4, 6); c.globalAlpha = 1; c.lineWidth = 1; });
        [0, 1].forEach((p) => { for (let q = 0; q < 10; q++) { c.fillStyle = q < st[p * 3 + 2] ? (p ? C.pink : C.blue) : C.grid; c.fillRect(p ? w - 30 - q * 9 : 30 + q * 9, 38, 7, 5); } });
        const sy = h - 30, cw = (w - 40) / 120;
        if (i) S.resim.forEach((n, j) => { c.fillStyle = n ? C.accent : C.grid; c.fillRect(20 + j * cw, sy - Math.min(14, n * 2), Math.max(1, cw - 1), Math.max(2, Math.min(14, n * 2))); });
        else { for (let j = 0; j < 120; j++) { c.fillStyle = C.grid; c.fillRect(20 + j * cw, sy - 2, Math.max(1, cw - 1), 2); } }
        S.presses.forEach((p) => { const age = S.F - p, lag = i ? P.delay : D; c.fillStyle = C.ink; c.fillRect(20 + (119 - age) * cw, sy - 18, 2, 18); if (age >= lag) { c.fillStyle = C.good; c.fillRect(20 + (119 - age + lag) * cw, sy - 18, 2, 18); } });
      });
    },
  });

  // =====================================================================================
  // NET: NAT traversal (hole punching, with a relay fallback)
  // =====================================================================================
  const NATS = ['full cone', 'restricted', 'port-restricted', 'symmetric'];
  function punch(ta, tb) { const a = NATS.indexOf(ta), b = NATS.indexOf(tb), pass = (dst, src) => dst === 3 ? false : dst === 0 || dst === 1 ? true : src !== 3; const toB = pass(b, a), toA = pass(a, b); return { toB, toA, ok: toB || toA }; }
  define('nat-traversal', {
    h: 380, fidelity: 'model', modelNote: 'A rule model of NAT mapping and filtering behaviour (endpoint-independent or endpoint-dependent mapping; address and port filtering) as described in RFC 4787 and RFC 5128, not real sockets. Addresses come from the documentation ranges.',
    hint: 'Two players sit behind home routers that translate addresses (NAT). 1: each asks a public server what address the internet sees for it. 2: the server tells each one the other\'s public address. 3: both send to each other at the same time, so each router sees outgoing traffic first and lets the reply in. A symmetric NAT picks a new port for every destination, so the address the server saw is wrong for the peer. When no packet gets through, the game falls back to a relay.',
    params: [pick('a', 'Router A', NATS, 'port-restricted'), pick('b', 'Router B', NATS, 'symmetric')],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const r = punch(P.a, P.b), ph = U.beat(S.t, [['ask', 1.6], ['swap', 1.2], ['punch', 1.8], ['result', 2.2]]);
      const symA = P.a === 'symmetric', symB = P.b === 'symmetric';
      U.clear(ctx, H);
      U.lanes(ctx, H, [{ label: ['1 · ask the server who we are', '2 · swap public addresses', '3 · both send at once', r.ok ? 'direct connection' : 'hole punch failed: relay'][ph.i], good: ph.i < 3 ? null : r.ok, verdict: ph.i < 3 ? `${P.a} ↔ ${P.b}` : r.ok ? 'peer to peer, one hop' : 'through a relay server', caption: r.ok ? (symA || symB ? 'one side is symmetric, but the other side\'s filter only checks the address, so its packet still gets in and the reply follows' : 'each router saw an outgoing packet to the peer first, so it let the peer\'s packet in') : 'neither router accepts the other\'s first packet: the port the server saw is not the port used toward the peer' }], (c, w, h) => {
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        const y = 200, N = { A: [60, y], NA: [170, y], NB: [470, y], B: [580, y], S: [320, 76], R: [320, 301] };
        U.gridBg(c,w,h,28);
        const route=(points,on,color)=>{
          c.strokeStyle=on?color:C.line; c.lineWidth=on?3:2;
          c.beginPath(); points.forEach(p=>c.lineTo(...p)); c.stroke(); c.lineWidth=1;
        };
        route([N.A,N.NA],true,C.blue);
        route([N.B,N.NB],true,C.pink);
        route([N.NA,N.S,N.NB],ph.i<2,C.info);
        route([N.NA,N.NB],ph.i===2,C.yellow);
        route([N.NA,N.R,N.NB],false,C.accent);
        const box=([x,y],label,col,sub)=>{
          const client=label.startsWith('player'), router=label.startsWith('router');
          U.shape(c,x-45,y-32,90,64,C.bg,col);
          if(client) U.hero(c,x,y+8,{h:37,color:col,face:x<320?1:-1});
          else {
            for(let j=0;j<(router?1:3);j++){
              U.shape(c,x-22,y-17+j*9,44,7,col);
              U.circle(c,x+15,y-14+j*9,2,C.bg);
            }
            if(router) for(const dx of [-18,17]){
              c.fillStyle=col; c.fillRect(x+dx,y-26,2,11);
            }
          }
          U.text(c,label,x,y+24,col,12,'center');
          if(sub) U.text(c,sub,x,y+(router?51:-44),C.ink,11,'center');
        };
        U.tag(c,320,150,ph.i<2?'Discovering endpoints':ph.i===2?'Testing direct path':r.ok?'Direct path open':'Direct path blocked',ph.i<3?C.ink:r.ok?C.good:C.bad);
        ['Discover','Exchange','Punch','Connect'].forEach((label,k)=>{
          const col=k===ph.i?C.yellow:C.mute;
          U.text(c,label,80+k*160,356,col,12,'center');
          c.fillStyle=col; c.fillRect(8+k*160,361,144*(k===ph.i?ph.u:1),3);
        });
        if (ph.i === 3) { if (r.ok) { c.strokeStyle = C.good; c.lineWidth = 4; c.beginPath(); c.moveTo(...N.A); c.lineTo(...N.NA); c.lineTo(...N.NB); c.lineTo(...N.B); c.stroke(); c.lineWidth = 1; }
          else { c.strokeStyle = C.accent; c.lineWidth = 4; c.beginPath(); c.moveTo(...N.A); c.lineTo(...N.NA); c.lineTo(...N.R); c.lineTo(...N.NB); c.lineTo(...N.B); c.stroke(); c.lineWidth = 1; } }
        box(N.A, 'player A', C.blue, '10.0.0.2:5000'); box(N.B, 'player B', C.pink, '192.168.1.20:5000'); box(N.NA, 'router A', C.blue, ph.i ? '203.0.113.7:40001' : ''); box(N.NB, 'router B', C.pink, ph.i ? '198.51.100.9:52000' : ''); box(N.S, 'STUN server', C.mute); box(N.R, 'relay', ph.i === 3 && !r.ok ? C.accent : C.mute);
        const dot = (path, u, col, blocked) => { const seg = path.length - 1, k = Math.min(seg - 1, Math.floor(u * seg)), v = u * seg - k, p = [U.lerp(path[k][0], path[k + 1][0], v), U.lerp(path[k][1], path[k + 1][1], v)]; U.circle(c, p[0], p[1], 5, col); if (blocked) { c.strokeStyle = C.bad; c.lineWidth = 2; c.beginPath(); c.moveTo(p[0] - 6, p[1] - 6); c.lineTo(p[0] + 6, p[1] + 6); c.moveTo(p[0] + 6, p[1] - 6); c.lineTo(p[0] - 6, p[1] + 6); c.stroke(); c.lineWidth = 1; } };
        if (ph.i === 0) { dot([N.A, N.NA, N.S], ph.u, C.blue); dot([N.B, N.NB, N.S], ph.u, C.pink); }
        if (ph.i === 1) { dot([N.S, N.NA, N.A], ph.u, C.pink); dot([N.S, N.NB, N.B], ph.u, C.blue); }
        if(ph.i===2){
          for(const [a,b,pass,col,sym,port] of [[N.NA,N.NB,r.toB,C.blue,symA,40002],[N.NB,N.NA,r.toA,C.pink,symB,52001]]){
            const dir=a===N.NA?1:-1;
            dot([[a[0]+dir*48,y-dir*9],[b[0]-dir*48,y-dir*9]],Math.min(1,ph.u*1.5),col,!pass&&ph.u>=2/3);
            if(sym) U.tag(c,a[0],y-51,'New port '+port,C.accent);
          }
        }
        if(ph.i===3) dot(r.ok?[N.NA,N.NB]:[N.NA,N.R,N.NB],ph.u*3%1,r.ok?C.good:C.accent);
      });
    },
  });

  // =====================================================================================
  // VR: motion-to-photon latency and pose prediction
  // =====================================================================================
  const yawAt = (t) => 28 * Math.sin(t * 1.25) + 9 * Math.sin(t * 3.4 + 1) + (t % 7 > 5.6 ? 22 * Math.sin(((t % 7) - 5.6) / 1.4 * Math.PI) : 0);
  define('motion-to-photon', {
    h: 360, fidelity: 'live-sim',
    hint: 'A player turns their head. Each window is what the headset shows; the flagpole should stay on the dashed reference line. The view is stabilized to isolate pose error. Top: the image was drawn for the head pose read one latency ago, so the world slides with every turn and snaps back when the head stops. Bottom: the same latency, but the renderer predicts where the head will be when the photons leave the screen. The plot shows the error over the last two seconds.',
    params: [range('lat', 'Motion-to-photon latency', 5, 80, 45, 1, ' ms'), toggle('predict', 'Predict the pose (bottom)', true)],
    init: () => ({ t: 0, hist: [] }),
    update(S, dt, P) {
      S.t += dt; const L = P.lat / 1000, t = S.t, real = yawAt(t), old = yawAt(t - L), vel = (yawAt(t - L) - yawAt(t - L - 0.011)) / 0.011, pred = P.predict ? old + vel * L : old;
      S.hist.push({ t, e: [real - old, real - pred] }); while (S.hist.length && t - S.hist[0].t > 2) S.hist.shift();
    },
    draw(ctx, S, P, W, H) {
      const peak = [0, 1].map((k) => S.hist.reduce((a, h) => Math.max(a, Math.abs(h.e[k])), 0)), now = S.hist[S.hist.length - 1] || { e: [0, 0] };
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `pose read ${P.lat} ms before the photons`, good: peak[0] < 1, verdict: `world slips up to ${peak[0].toFixed(1)}°`, caption: 'past about 20 ms the world visibly swims as you turn; it is one of the fastest routes to nausea' },
        { label: P.predict ? `same ${P.lat} ms, pose predicted ahead` : 'no prediction', good: peak[1] < 1, verdict: `world slips up to ${peak[1].toFixed(1)}°`, caption: P.predict ? 'prediction is nearly perfect while the turn is steady; the error left is at starts and reversals, so it only works when the latency is already small' : 'turn prediction on to see how much of the slip it removes' },
      ], (c, w, h, i) => {
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        const vx = 20, vw = 380, vy = 36, vh = h - 56, err = now.e[i], ppd = 9;
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
        U.world(c,vx,vy,vw,vh,{theme:'dusk',line:94,ground:true,camera:-err*ppd});
        for(let k=-3;k<=3;k++){
          const x=vx+vw/2+k*89+err*ppd;
          U.prop(c,k?'rock':'flag',k?x:x+27,vy+94,k?35:80);
        }
        const ref=vx+vw/2;
        c.fillStyle=C.ink;
        for(let y=vy+4;y<vy+vh;y+=9)c.fillRect(ref-1,y,2,5);
        U.tag(c,80,54,'Reference',C.ink);
        c.restore(); c.strokeStyle = C.line; c.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);
        const gx = 420, gw = w - gx - 16, my = vy + vh / 2, sc = (vh / 2 - 21) / 9;
        c.fillStyle = C.grid; c.fillRect(gx, my, gw, 1); c.fillStyle = C.good + '30'; c.fillRect(gx, my - sc, gw, sc * 2);
        c.strokeStyle = i ? C.good : C.bad; c.lineWidth = 2; c.beginPath(); S.hist.forEach((p, k) => { const x = gx + ((p.t - S.t + 2) / 2) * gw, y = my - U.clamp(p.e[i], -9, 9) * sc; k ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); c.lineWidth = 1;
        U.text(c,'Slip   '+err.toFixed(2)+'°',gx,47,i?C.good:C.bad,14);
        U.text(c,'−2 s',gx,155,C.mute,11);
        U.text(c,'Now',gx+gw,155,C.mute,11,'right');
        U.text(c, '±1°', gx + gw - 2, my - sc - 4, C.good, 9, 'right');
      });
    },
  });

  // =====================================================================================
  // VR: UI size and distance (angular size, pixels per degree)
  // =====================================================================================
  define('vr-ui', {
    h: 340, fidelity: 'live-sim',
    hint: 'Top: seen from the side, a label floats in front of the player. What matters is the angle it covers, not its size in meters. The dim band is the middle distance that is too far to touch and awkwardly near for a pointer. Below, the menu title uses the estimated pixel count for its font size, enlarged for inspection. The preview caps at 128 pixels. Icons and map stay fixed for reference.',
    params: [range('dist', 'Panel distance', 0.3, 5, 1.2, 0.1, ' m'), range('size', 'Text height', 5, 120, 24, 1, ' mm'), range('ppd', 'Headset pixels per degree', 10, 40, 20, 1)],
    init: () => ({}),
    update() {},
    draw(ctx, S, P, W, H) {
      const ang = (2 * Math.atan(P.size / 1000 / 2 / P.dist) * 180) / Math.PI, px = ang * P.ppd, mid = P.dist > 0.5 && P.dist < 0.8;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${P.size} mm text at ${P.dist.toFixed(1)} m`, good: !mid, verdict: `${ang.toFixed(2)}° tall${mid ? ', in the awkward middle band' : ''}`, caption: 'twice as far needs twice as large: keep the angle, not the size' },
        { label: `${P.ppd} pixels per degree`, good: px >= 14, verdict: `${px.toFixed(1)} px tall on the display`, caption: px < 10 ? 'under about 10 px the letters merge and the player leans in to read' : 'readable; thin fonts and small sizes need more pixels than bold ones' },
      ], (c, w, h, i) => {
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        if(!i){
          U.world(c,0,28,w,h-28,{theme:'night',line:102,ground:true});
          const X=m=>54+m*108, x=X(P.dist);
          U.hero(c,40,130,{h:71,color:C.blue});
          U.shape(c,35,68,27,16,C.bg,C.info);
          c.fillStyle=C.accent+'33'; c.fillRect(X(.5),30,32,100);
          const half=P.size*.054;
          c.fillStyle=C.info+'66'; c.beginPath(); c.moveTo(60,76);
          c.lineTo(x,76-half); c.lineTo(x,76+half); c.fill();
          U.shape(c,x-4,44,8,72,C.bg,C.info);
          c.fillStyle=C.yellow; c.fillRect(x-4,76-half,8,2*half);
          U.tag(c,x,42,P.dist.toFixed(1)+' m',C.yellow);
          for(let k=0;k<=5;k++) U.text(c,k+' m',X(k),150,C.ink,12,'center');
          return;
        }
        // Render the whole label at headset resolution before scaling the inspection window.
        const em=Math.min(128,Math.max(1,Math.round(px)));
        const cv=pad('vrui',em*10,em*2), g=cv.getContext('2d');
        g.fillStyle='#183137'; g.fillRect(0,0,cv.width,cv.height);
        g.font='bold '+em+'px sans-serif'; g.textBaseline='middle'; g.textAlign='center';
        g.fillStyle=C.ink; g.fillText('Inventory · Map',5*em,em);
        U.shape(c,18,38,410,118,'#183137',C.info);
        c.imageSmoothingEnabled=false;
        c.drawImage(cv,22,40,400,80);
        for(let k=0;k<6;k++){
          U.shape(c,40+k*63,110,50,37,C.bg,C.line);
          U.prop(c,k%2?'rock':'coin',65+k*63,142,26);
        }
        U.shape(c,445,38,176,118,C.grid,C.line);
        for(let j=0;j<7;j++) for(let k=0;k<11;k++){
          const land=Math.sin(j*.9)+Math.cos(k*.8)>-.5;
          c.fillStyle=land?'#577957':'#345267'; c.fillRect(451+k*15,44+j*15,15,15);
        }
        U.prop(c,'flag',533,108,44);
      });
    },
  });

  // =====================================================================================
  // VR: frame budget
  // =====================================================================================
  // cost model shared by update (which simulates refreshes) and draw
  function vrCost(P) {
    const hz = +P.hz, budget = 1000 / hz, calls = 700, cpu = 2.2 + calls * (P.stereo === 'single-pass' ? 0.006 : 0.012), fov = { off: 1, low: 0.85, high: 0.68 }[P.fov], ms = { 1: 1, 2: 1.18, 4: 1.45 }[P.msaa];
    const gpu = 1.0 + 6.2 * P.scale * P.scale * ms * fov; return { hz, budget, cpu, gpu, frame: Math.max(cpu, gpu) };
  }
  const VR_SLOW = 0.22; // seconds of demo time per refresh: the timeline runs in slow motion
  define('vr-frame-budget', {
    h: 380, fidelity: 'model', modelNote: 'Costs are a model of a mobile-class headset (a fixed CPU cost per draw call and a GPU cost proportional to shaded pixels, with ±6% frame-to-frame jitter), not measurements. The budget arithmetic (1000 ms ÷ refresh rate) and what happens on a miss are real. The timeline runs in slow motion.',
    hint: 'Top: the CPU and GPU time of one frame against the time between two refreshes. Bottom: refreshes scrolling past in slow motion. A green block is a new frame; when a frame is late the headset shows the previous one again, warped to the new head pose (red). The coin above the timeline moves only when a new frame arrives, so every red block is a visible hitch. Change refresh rate, resolution and the other settings and watch the frame fit or miss.',
    params: [pick('hz', 'Refresh rate', ['72', '90', '120'], '90'), range('scale', 'Render resolution', 0.6, 1.5, 1.1, 0.05, '×'), pick('msaa', 'MSAA', ['1', '2', '4'], '4'), pick('stereo', 'Stereo', ['multi-pass', 'single-pass'], 'multi-pass'), pick('fov', 'Foveation', ['off', 'low', 'high'], 'off')],
    init: () => ({ acc: 0, rng: U.rng(3), slots: [], carry: 0, n: 0, ballAt: 0 }),
    update(S, dt, P) {
      S.acc += Math.min(dt, 0.1);
      while (S.acc >= VR_SLOW) { S.acc -= VR_SLOW; const { budget, frame } = vrCost(P), need = frame * (0.94 + S.rng() * 0.12);
        let fresh; if (S.carry > 0) { fresh = 0; S.carry -= budget; } else { fresh = 1; S.carry = need + 0.8 - budget; }
        S.n++; if (fresh) S.ballAt = S.n; S.slots.push(fresh); if (S.slots.length > 40) S.slots.shift(); }
    },
    draw(ctx, S, P, W, H) {
      const { hz, budget, cpu, gpu, frame } = vrCost(P), recent = S.slots.slice(-hz / 6 | 0), fresh = recent.filter(Boolean).length;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${hz} Hz: ${budget.toFixed(1)} ms per frame`, good: frame <= budget - 0.8, verdict: `CPU ${cpu.toFixed(1)} ms, GPU ${gpu.toFixed(1)} ms`, caption: frame > budget - 0.8 ? `${gpu > cpu ? 'GPU' : 'CPU'} bound: lower resolution, MSAA or add foveation${P.stereo === 'multi-pass' ? ', or draw both eyes in one pass' : ''}` : 'fits with room for the compositor and a spike' },
        { label: 'refreshes, slow motion', good: !recent.length || fresh === recent.length, verdict: recent.length ? `${fresh} of the last ${recent.length} refreshes are new frames` : 'starting', caption: 'a late frame is not shown late: the old one is warped again, and the coin hitches' },
      ], (c, w, h, i) => {
        c.fillStyle = '#1b2529'; c.fillRect(0, 28, w, h - 40);
        if (i === 0) { const x0 = 90, max = Math.max(budget * 1.6, frame * 1.1), X = (v) => x0 + (v / max) * (w - x0 - 30);
          [['CPU', cpu, 60], ['GPU', gpu, 104]].forEach(([n, v, y]) => { U.text(c, n, 50, y + 15, C.mute, 11); c.fillStyle = C.grid; c.fillRect(x0, y, w - x0 - 30, 22); c.fillStyle = v <= budget - 0.8 ? C.good : C.bad; c.fillRect(x0, y, X(v) - x0, 22); });
          c.fillStyle = C.ink; c.fillRect(X(budget), 48, 2, 88); U.text(c, 'vsync', X(budget), 44, C.ink, 10, 'center'); c.fillStyle = C.accent + '55'; c.fillRect(X(budget - 0.8), 52, X(budget) - X(budget - 0.8), 82);
          U.text(c,'Compositor reserve   0.8 ms',22,160,C.accent,13);
          const spare=budget-frame-.8;
          U.text(c,Math.abs(spare).toFixed(2)+' ms '+(spare<0?'over':'free'),610,160,spare<0?C.bad:C.good,14,'right');
          return;
        }
        U.world(c,0,28,w,102,{theme:'city',line:85,ground:true});
        const x=n=>320-255*Math.cos(n*.14);
        U.prop(c,'coin',x(S.ballAt),106,47);
        c.strokeStyle=C.ink; c.lineWidth=2; c.beginPath(); c.arc(x(S.n),83,24,0,Math.PI*2); c.stroke();
        U.tag(c,83,47,'Ring · ideal',C.ink);
        U.tag(c,543,47,S.ballAt===S.n?'New frame':'Reprojected',S.ballAt===S.n?C.good:C.accent);
        const count=Math.floor(hz/6), stride=608/count;
        for(let k=0;k<count;k++){
          const f=recent[k+recent.length-count], x=16+k*stride;
          U.shape(c,x,135,stride-3,32,f==null?C.grid:f?C.good:C.accent);
          if(f!=null) U.text(c,f?'●':'↻',x+stride/2,156,C.bg,16,'center');
        }
      });
    },
  });
})();
