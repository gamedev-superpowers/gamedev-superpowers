// A night festival. A rabbit drums to a radio whose sound arrives late, so every hit lands after its lantern has passed.
// The game measures the delay from a few taps, takes it off, and the same taps turn into hits.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, { clamp, lerp } = U, PI2 = Math.PI * 2;
  const BEAT = 0.5, SPEED = 300, RING = 210, ROPE = 88; // seconds, px/s, px, px
  const RULE = { x: 320, y: 352, px: 1000 }; // px for one second of error
  const EAR = { x: 112, y: 176 }, RADIO = { x: 548, y: 214 };

  let audio = null, zero = 0; // zero: the audio time at which the song began
  const wake = (song) => { try { if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); zero = audio.currentTime - song; } if (audio.state === 'suspended') audio.resume(); } catch { audio = null; } };
  const knock = (at, freq, loud, long) => { const t = Math.max(at, audio.currentTime), o = audio.createOscillator(), g = audio.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + long); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0001, t + long); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long); };

  let night = null;
  function paintNight() {
    night = document.createElement('canvas'); night.width = W * 2; night.height = H * 2; const c = night.getContext('2d'), r = U.rng(8); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, 260); g.addColorStop(0, '#1a1440'); g.addColorStop(0.6, '#4a2b6b'); g.addColorStop(1, '#b0476f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(255,240,210,${0.2 + r() * 0.6})`; c.beginPath(); c.arc(r() * W, r() * 150, 0.5 + r(), 0, PI2); c.fill(); }
    const halo = c.createRadialGradient(430, 120, 30, 430, 120, 130); halo.addColorStop(0, 'rgba(255,225,170,0.5)'); halo.addColorStop(1, 'rgba(255,225,170,0)'); c.fillStyle = halo; c.fillRect(280, 0, 300, 260);
    c.fillStyle = '#ffe9c2'; c.beginPath(); c.arc(430, 120, 46, 0, PI2); c.fill(); c.fillStyle = '#f5d3a0'; for (const [x, y, q] of [[415, 108, 9], [445, 130, 12], [440, 98, 5]]) { c.beginPath(); c.arc(x, y, q, 0, PI2); c.fill(); }
    // cut paper hills, each with the shadow of the sheet in front
    [['#7a3468', 176, 20, 0.011], ['#542758', 204, 14, 0.017], ['#331a45', 232, 7, 0.024]].forEach(([color, y, high, wide], k) => { c.save(); c.shadowColor = 'rgba(10,0,30,0.5)'; c.shadowBlur = 24; c.shadowOffsetY = -6; c.fillStyle = color; c.beginPath(); c.moveTo(-20, H); for (let x = -20; x <= W + 20; x += 10) c.lineTo(x, y + Math.sin(x * wide + k * 2) * high); c.lineTo(W + 20, H); c.fill(); c.restore(); });
    // the wooden ruler
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 6; const w = c.createLinearGradient(0, 282, 0, 392); w.addColorStop(0, '#f7dfb4'); w.addColorStop(1, '#e0b57c'); c.fillStyle = w; c.beginPath(); c.roundRect(20, 274, 600, 116, 12); c.fill(); c.restore();
    c.strokeStyle = 'rgba(90,45,20,0.7)'; c.lineWidth = 1.5; for (let ms = -275; ms <= 275; ms += 25) { const x = RULE.x + ms, big = ms % 100 === 0; c.beginPath(); c.moveTo(x, RULE.y); c.lineTo(x, RULE.y + (big ? 11 : 6)); c.stroke(); }
    c.beginPath(); c.moveTo(36, RULE.y); c.lineTo(604, RULE.y); c.stroke();
  }

  function lantern(c, x, y, state, life) {
    c.save(); c.translate(x, y); if (state) c.globalAlpha = clamp(life * 2.2, 0, 1); if (state === 'off') { c.translate(0, (1 - life) * (1 - life) * 90); c.rotate((1 - life) * 0.9); } if (state === 'hit') c.scale(1 + (1 - life) * 0.9, 1 + (1 - life) * 0.9); else c.rotate(Math.sin(x * 0.03) * 0.08);
    if (state !== 'off') { const g = c.createRadialGradient(0, 22, 4, 0, 22, 42); g.addColorStop(0, state ? 'rgba(160,255,190,0.9)' : 'rgba(255,170,80,0.65)'); g.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = g; c.fillRect(-44, -22, 88, 88); }
    c.strokeStyle = '#f5d9a8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 8); c.stroke();
    const g = c.createLinearGradient(-16, 0, 16, 0), [a, b] = state === 'hit' ? ['#3fbf78', '#c9ffd8'] : state === 'off' ? ['#5c4868', '#8a7596'] : ['#d8342f', '#ffb45e']; g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, a); c.fillStyle = g; c.beginPath(); c.ellipse(0, 23, 17, 15, 0, 0, PI2); c.fill();
    c.strokeStyle = 'rgba(90,10,30,0.4)'; c.lineWidth = 1; for (const q of [6, 12]) { c.beginPath(); c.ellipse(0, 23, q, 15, 0, 0, PI2); c.stroke(); } c.fillStyle = '#3a1a38'; c.fillRect(-8, 6, 16, 4); c.fillRect(-8, 36, 16, 4); c.restore();
  }

  function drummer(c, S) {
    const hit = S.swing, hear = S.ear; c.save(); c.translate(128, 262);
    c.fillStyle = 'rgba(10,0,25,0.4)'; c.beginPath(); c.ellipse(38, 0, 84, 7, 0, 0, PI2); c.fill();
    // ears stand up when the sound gets there
    for (const s of [-1, 1]) { c.save(); c.translate(-14 + s * 9, -84); c.rotate(s * 0.16 - 0.1 - hear * 0.1); c.fillStyle = '#f4ead8'; c.beginPath(); c.ellipse(0, -20 - hear * 3, 8, 25 + hear * 4, 0, 0, PI2); c.fill(); c.fillStyle = '#f2a7b0'; c.beginPath(); c.ellipse(0, -18 - hear * 3, 3.6, 17 + hear * 3, 0, 0, PI2); c.fill(); c.restore(); }
    c.fillStyle = '#3f6fc4'; c.beginPath(); c.moveTo(-38, 0); c.quadraticCurveTo(-38, -56, -12, -56); c.quadraticCurveTo(14, -56, 16, 0); c.fill(); c.fillStyle = '#ffd37a'; c.fillRect(-35, -25, 48, 7);
    c.fillStyle = '#fff6e6'; c.beginPath(); c.ellipse(-12, -70, 25, 22, 0, 0, PI2); c.fill();
    c.fillStyle = '#e8504a'; c.beginPath(); c.roundRect(-36, -86, 48, 7, 3); c.fill(); U.circle(c, -2, -71, 3.2, '#2b1738'); U.circle(c, -18, -71, 3.2, '#2b1738'); c.fillStyle = '#f2a7b0'; c.beginPath(); c.arc(-9, -64, 3, 0, PI2); c.fill();
    // the drum under the ring
    const b = 1 - S.thump * 0.08; c.save(); c.translate(82, 0); c.scale(2 - b, b); const g = c.createLinearGradient(-36, 0, 36, 0); g.addColorStop(0, '#7c1f2c'); g.addColorStop(0.4, '#e2483f'); g.addColorStop(1, '#8c2331'); c.fillStyle = g; c.beginPath(); c.moveTo(-34, -46); c.quadraticCurveTo(-46, -24, -32, 0); c.lineTo(32, 0); c.quadraticCurveTo(46, -24, 34, -46); c.fill(); c.fillStyle = '#ffd37a'; for (let k = -2; k <= 2; k++) { U.circle(c, k * 14, -35 + Math.abs(k), 2.4, '#ffd37a'); U.circle(c, k * 14, -7 + Math.abs(k), 2.4, '#ffd37a'); }
    c.fillStyle = '#fff1d2'; c.beginPath(); c.ellipse(0, -46, 35, 10, 0, 0, PI2); c.fill(); c.strokeStyle = '#d9a35d'; c.lineWidth = 2.5; c.stroke(); c.restore();
    const a = lerp(0.22, -1.05, 1 - hit); c.save(); c.translate(8, -42); c.rotate(a); c.strokeStyle = '#3f6fc4'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(20, 0); c.stroke(); c.strokeStyle = '#e9c48d'; c.lineWidth = 5; c.beginPath(); c.moveTo(22, 0); c.lineTo(58, -4); c.stroke(); U.circle(c, 24, 0, 7, '#fff6e6'); U.circle(c, 60, -4, 6, '#c9854a'); c.restore(); c.restore();
  }

  function radio(c, S) {
    const u = Math.max(0, 1 - (S.song % BEAT) * 7); c.save(); c.translate(RADIO.x, RADIO.y + 44); c.scale(1 + u * 0.05, 1 - u * 0.04); c.translate(0, -44);
    c.fillStyle = 'rgba(10,0,25,0.4)'; c.beginPath(); c.ellipse(0, 45, 54, 6, 0, 0, PI2); c.fill(); c.strokeStyle = '#ffd37a'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, -30); c.lineTo(52, -62); c.stroke();
    const g = c.createLinearGradient(0, -32, 0, 44); g.addColorStop(0, '#5fd0c0'); g.addColorStop(1, '#23837f'); c.fillStyle = g; c.beginPath(); c.roundRect(-50, -32, 100, 76, 14); c.fill(); U.circle(c, -16, 8, 26, '#16474d'); U.circle(c, -16, 8, 20 + u * 3, '#f5d9a8'); U.circle(c, -16, 8, 8 + u * 3, '#c97c4a'); c.fillStyle = '#fff1d2'; c.beginPath(); c.roundRect(18, -18, 24, 15, 3); c.fill(); U.circle(c, 30, 14, 8, '#ffd37a'); U.circle(c, 30, 31, 5, '#e8504a'); c.restore();
  }

  const clear = (S) => { S.raw = []; S.found = 0; };
  // at: the song time of the tap itself, not of the frame that noticed it
  function press(S, P, at = S.song) {
    const beat = Math.max(0, Math.round((at - S.offset) / BEAT)), raw = at - beat * BEAT, error = raw - S.offset, hit = Math.abs(error) * 1000 <= P.window;
    S.swing = S.thump = 1;
    if (!S.notes.has(beat)) { S.notes.set(beat, { hit, t: S.song, x: RING + (beat * BEAT - (S.song - S.offset)) * SPEED }); S.say = { text: hit ? 'Hit' : error > 0 ? 'Late' : 'Early', ms: Math.round(Math.abs(error) * 1000), hit, t: 0 }; if (hit) U.fx.add(S.bits, RING, ROPE + 24, 16, { speed: 210, color: '#ffe08a', r: 3, life: 0.6, g: 260 }); }
    S.raw.push({ e: raw, t: 0 }); if (S.raw.length > 26) S.raw.shift();
    // the middle tap, not the mean, so one slip does not count; every later tap makes it surer
    if (S.raw.length >= S.need) { if (!S.found) S.flash = 1; const list = S.raw.map((p) => p.e).sort((a, b) => a - b), n = list.length; S.found = (list[(n - 1) >> 1] + list[n >> 1]) / 2; }
  }

  define('rhythm-game-timing', {
    h: H,
    hint: 'Tap the drum to the radio. Its sound arrives late, so the first taps miss. After a few taps the game knows the delay and takes it off. Watch the same taps slide into the green.',
    play: { controls: 'Space, or tap the drum to the beat', tap: 'Space' },
    fidelity: 'model', modelNote: 'The delay is added on purpose, and the rabbit taps with a small random error. When you play, the delay of your own speakers counts too.',
    params: [
      { k: 'fix', label: 'Correct for the delay', type: 'bool', v: true },
      { k: 'delay', label: 'Sound arrives late by', min: 0, max: 200, step: 10, v: 140, unit: 'ms' },
      { k: 'window', label: 'Still counts as a hit', min: 20, max: 180, step: 5, v: 60, unit: 'ms' },
    ],
    init: (P) => ({ song: 0.15, offset: 0, found: 0, need: 4, raw: [], notes: new Map(), bits: [], say: null, swing: 0, thump: 0, ear: 0, flash: 0, idle: 9, tapped: 0, heard: -1, sent: 0, slip: 0, seed: U.rng(5), delay: P.delay, since: 0 }),
    update(S, dt, P, I) {
      S.song += dt; S.idle += dt; S.since += dt;
      const mine = I.pressed.has('Space') || I.pressed.has('Enter') || I.mouse.clicked;
      if (mine) { if (S.idle > 4) { clear(S); S.need = 6; } S.idle = 0; wake(S.song); }
      // the song is the clock: follow the audio, and only start again from here after a pause
      if (audio && audio.state === 'running') { const gap = audio.currentTime - zero - S.song; if (Math.abs(gap) > 0.12) zero = audio.currentTime - S.song; else S.song += Math.max(gap * 0.1, -dt * 0.5); }
      if (P.delay !== S.delay) { S.delay = P.delay; clear(S); S.since = 0; }
      const late = P.delay / 1000, human = S.idle > 4;
      if (audio && !human) { S.sent = Math.max(S.sent, Math.ceil((S.song - late) / BEAT)); while (S.sent * BEAT + late < S.song + 0.12) { knock(zero + S.sent * BEAT + late, S.sent % 4 ? 620 : 930, 0.22, 0.09); S.sent++; } }
      const heard = Math.floor((S.song - late) / BEAT); if (heard > S.heard) { S.heard = heard; S.ear = 1; }
      if (human) {
        // he knows the beat and taps to what he hears, give or take his own small error
        const due = S.tapped * BEAT + late + S.slip; if (S.need > 4) { S.need = 4; clear(S); S.since = 0; }
        if (S.song >= due) { press(S, P, due); S.tapped = Math.max(S.tapped + 1, Math.ceil((S.song - late - 0.1) / BEAT)); S.slip = (S.seed() + S.seed() + S.seed() - 1.5) * 0.034; }
        if (S.since > 9.5) { S.since = 0; clear(S); }
      } else S.tapped = Math.ceil((S.song - late + 0.1) / BEAT);
      if (mine) { press(S, P); if (audio) knock(audio.currentTime, 150, 0.35, 0.16); }
      S.offset += ((P.fix ? S.found : 0) - S.offset) * (1 - Math.exp(-dt * 9));
      const fall = (v, speed) => Math.max(0, v - dt * speed); S.swing = fall(S.swing, 5); S.thump = fall(S.thump, 6); S.ear = fall(S.ear, 4); S.flash = fall(S.flash, 0.7); if (S.say) S.say.t += dt; for (const p of S.raw) p.t += dt;
      for (const [beat, n] of S.notes) if (S.song - n.t > 2) S.notes.delete(beat);
      U.fx.step(S.bits, dt);
    },
    draw(c, S, P) {
      if (!night) paintNight(); c.drawImage(night, 0, 0, W, H);
      const t = S.song - S.offset, late = P.delay / 1000, size = U.phone ? 15 : 13;
      c.strokeStyle = '#f5d9a8'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, ROPE); c.lineTo(W, ROPE); c.stroke();
      // the stretch of rope where a tap still counts
      const half = P.window / 1000 * SPEED; c.fillStyle = 'rgba(116,214,160,0.3)'; c.beginPath(); c.roundRect(RING - half, ROPE - 9, half * 2, 62, 8); c.fill(); c.strokeStyle = '#8ff0ae'; c.lineWidth = 3; c.beginPath(); c.arc(RING, ROPE + 23, 25, 0, PI2); c.stroke();
      for (let b = Math.max(0, Math.floor((t - 0.9) / BEAT)); b * BEAT < t + 1.55; b++) { const n = S.notes.get(b); if (n) { const life = 1 - (S.song - n.t) / 0.7; if (life > 0) lantern(c, n.x, ROPE, n.hit ? 'hit' : 'off', life); } else lantern(c, RING + (b * BEAT - t) * SPEED, ROPE); }
      radio(c, S);
      // the sound on its way from the radio to the ears: it needs exactly the delay
      for (let b = Math.max(0, S.heard - 1); b * BEAT <= S.song; b++) { const u = late ? (S.song - b * BEAT) / late : 1, done = S.song - b * BEAT - late; if (done > 0.16) continue; const v = Math.min(1, u), x = lerp(RADIO.x - 56, EAR.x + 48, v), y = lerp(RADIO.y, EAR.y, v) - Math.sin(v * Math.PI) * 18; c.globalAlpha = done > 0 ? 1 - done / 0.16 : 1; c.strokeStyle = '#8ff3e6'; c.lineWidth = 4; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(x + k * 13 + 16, y, 16 + k * 3, Math.PI - 0.75, Math.PI + 0.75); c.stroke(); } c.globalAlpha = 1; c.lineCap = 'butt'; }
      drummer(c, S); for (const p of S.bits) { c.globalAlpha = clamp(p.life / p.max, 0, 1); U.circle(c, p.x, p.y, p.r, p.color); } c.globalAlpha = 1;
      if (S.say && S.say.t < 0.75) { const u = S.say.t / 0.75, text = S.say.hit ? 'Hit' : `${S.say.text} ${S.say.ms} ms`; c.globalAlpha = Math.min(1, (1 - u) * 3); c.font = U.font(23, 750); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = '#1a1030'; const y = 48 - u * 10; c.strokeText(text, RING, y); c.fillStyle = S.say.hit ? '#9dffbf' : '#ffb0a0'; c.fillText(text, RING, y); c.globalAlpha = 1; }
      // the ruler: every tap is a bead, placed by how early or late the game thinks it was
      const X = (e) => clamp(RULE.x + e * RULE.px, 34, 606); c.fillStyle = 'rgba(50,160,95,0.34)'; c.fillRect(X(-P.window / 1000), 282, P.window / 500 * RULE.px, RULE.y - 282); c.fillStyle = '#237a48'; c.fillRect(RULE.x - 1, 282, 2, RULE.y - 282);
      const bins = {}; S.raw.forEach((p, k) => { const e = p.e - S.offset, x = X(e), bin = Math.round(p.e * 1000 / 13), up = bins[bin] = (bins[bin] || 0) + 1, good = Math.abs(e) * 1000 <= P.window, drop = Math.max(0, 1 - p.t * 5); c.globalAlpha = S.raw.length - k > 20 ? 0.4 : 1; const y = Math.max(286, RULE.y - 7 - (up - 1) * 12) - drop * drop * 40; U.circle(c, x, y + 1.5, 6.5, 'rgba(80,30,20,0.35)'); U.circle(c, x, y, 6.5, good ? '#2fa865' : '#d9433f'); U.circle(c, x - 2, y - 2, 2, 'rgba(255,255,255,0.7)'); }); c.globalAlpha = 1;
      U.text(c, 'Early', 36, 380, '#5a2d14', size); U.text(c, 'Late', 604, 380, '#5a2d14', size, 'right'); U.text(c, 'On the beat', 320, 380, '#1c6b3c', size, 'center');
      if (S.found) { const text = `Delay ${Math.round(S.found * 1000)} ms`; U.text(c, text, 604, 298, '#5a2d14', size + S.flash * 2, 'right'); } else U.text(c, `Measuring ${Math.min(S.raw.length, S.need)} of ${S.need}`, 604, 298, '#5a2d14', size, 'right');
    },
  });
})();
