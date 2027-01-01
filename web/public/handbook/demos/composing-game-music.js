// A paper theater where a band of animals plays one short tune for a village, for danger and for a win.
// The lanterns are the notes of the tune, and every bead below is one time the player hears it.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 420, TAU = Math.PI * 2;
  const STAGE = 338, INK = '#2c2233';

  // The tune in scale steps, one per eighth note. null holds the note before it.
  const TUNE = [2, 4, 7, 6, 5, 4, 2, 1, 0, 1, 2, 4, 2, 1, 0, null];
  const BASS = [0, 0, 3, 4];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
  // root = semitones from middle C, bpm = beats a minute, band = who plays
  const MOODS = [
    { name: 'Village', key: 'C major', root: 0, scale: MAJOR, bpm: 92, band: [0, 1], sky: [255, 226, 178], low: [247, 187, 150], hill: [[150, 188, 142], [104, 156, 118], [70, 120, 98]], lamp: [255, 246, 208], curtain: [196, 84, 78] },
    { name: 'Danger', key: 'A minor', root: -3, scale: MINOR, bpm: 138, band: [2, 3], sky: [70, 46, 92], low: [196, 74, 78], hill: [[104, 56, 96], [70, 40, 78], [44, 28, 58]], lamp: [255, 120, 96], curtain: [104, 34, 62] },
    { name: 'Win', key: 'D major', root: 2, scale: MAJOR, bpm: 120, band: [0, 3, 4], sky: [92, 186, 198], low: [255, 226, 140], hill: [[126, 196, 158], [70, 162, 148], [34, 116, 124]], lamp: [255, 214, 84], curtain: [232, 150, 48] },
  ];
  const pitch = (mood, step) => mood.root + mood.scale[step % 7] + 12 * Math.floor(step / 7);
  const beatOf = (mood, P) => 30 / (mood.bpm * P.tempo / 100);      // seconds in an eighth note
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  let ac = null, out = null, hiss = null;
  const wake = () => {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0.3; out.connect(ac.destination);
        hiss = ac.createBuffer(1, ac.sampleRate * 0.15, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
      }
      if (ac.state === 'suspended') ac.resume();
    } catch { ac = null; }
  };
  function tone(semi, long, type, level, soft) {
    if (!ac) return; const now = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = type; o.frequency.value = 261.63 * 2 ** (semi / 12); f.frequency.value = soft ? 1400 : 2600;
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(level, now + (soft ? 0.025 : 0.01)); g.gain.exponentialRampToValueAtTime(0.0006, now + long);
    o.connect(f).connect(g).connect(out); o.start(now); o.stop(now + long + 0.02);
  }
  function drum(level) {
    if (!ac) return; const now = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain(), o = ac.createOscillator(), k = ac.createGain();
    s.buffer = hiss; g.gain.value = level * 0.4; s.connect(g).connect(out); s.start(now);
    o.frequency.setValueAtTime(120, now); o.frequency.exponentialRampToValueAtTime(45, now + 0.14); k.gain.setValueAtTime(level, now); k.gain.exponentialRampToValueAtTime(0.001, now + 0.2); o.connect(k).connect(out); o.start(now); o.stop(now + 0.22);
  }

  // Where things are
  const noteX = (i) => 62 + i * 34.6;
  const noteY = (semi) => 162 - semi * 6.4;
  const SIGNS = [0, 1, 2].map((i) => ({ x: 150 + i * 116, y: 11, w: 108, h: 40 }));
  const BELL = { x: 580, y: 31, r: 22 };
  const inBox = (m, b) => m.x > b.x && m.x < b.x + b.w && m.y > b.y - 6 && m.y < b.y + b.h + 6;

  function playStep(S, P) {
    const mood = MOODS[S.mood], i = S.step, d = beatOf(mood, P), note = TUNE[i];
    const says = (k) => { S.hop[k] = 1; };
    if (!S.resting && note != null) {
      S.lit[i] = 1; S.sing = 1;
      const semi = pitch(mood, note), long = i === 14 ? d * 2.4 : d * 1.5;
      if (S.mood === 0) { says(0); if (S.sound) tone(semi + 12, long * 1.3, 'triangle', 0.5, true); }
      if (S.mood === 1) { says(2); if (S.sound) tone(semi - 12, long, 'sawtooth', 0.34, true); }
      if (S.mood === 2) { says(4); says(0); if (S.sound) { tone(semi, long, 'square', 0.2); tone(semi + 12, long, 'triangle', 0.3); } }
    }
    const root = pitch(mood, BASS[i >> 2]), third = pitch(mood, BASS[i >> 2] + 2), fifth = pitch(mood, BASS[i >> 2] + 4);
    if (S.mood === 0 && i % 2 === 0) { says(1); if (S.sound) tone([root, fifth][(i >> 1) % 2] - 12, 0.5, 'triangle', 0.32, true); }
    if (S.mood === 1) { if (i % 2 === 0 || i % 8 === 7) { says(3); if (S.sound) drum(0.8); } if (S.sound) tone(root - 24, d * 0.9, 'sawtooth', 0.3, true); }
    if (S.mood === 2 && i % 4 !== 1) { says(3); if (S.sound) { drum(0.5); if (i % 4 === 0) [root, third, fifth].forEach((n) => tone(n - 12, 0.5, 'sawtooth', 0.11, true)); } }
  }

  // ---- drawing: cut paper, every sheet with a soft shadow under it
  const paper = (c, on, lift = 5) => { c.shadowColor = on ? 'rgba(25,12,35,0.35)' : 'transparent'; c.shadowBlur = on ? 9 : 0; c.shadowOffsetY = on ? lift : 0; };
  function hills(ctx, pal) {
    pal.forEach((col, k) => {
      const base = 236 + k * 30; ctx.fillStyle = css(col); paper(ctx, true, -3);
      ctx.beginPath(); ctx.moveTo(0, STAGE);
      for (let x = 0; x <= W; x += 16) ctx.lineTo(x, base + Math.sin(x * (0.011 + k * 0.004) + k * 2.1) * (20 - k * 3) + Math.sin(x * 0.03 + k) * 4);
      ctx.lineTo(W, STAGE); ctx.fill();
    });
    paper(ctx, false);
  }
  const HOUSES = [[70, 246, 34, '#f3e3c8', '#c4564e'], [112, 252, 27, '#f0cfa8', '#7d5a78'], [498, 246, 30, '#f3e3c8', '#4f7f8c'], [536, 240, 40, '#f6dcb4', '#c4564e'], [584, 250, 26, '#f0cfa8', '#7d5a78']];
  function village(ctx, S, mood) {
    const dark = S.w[1];
    for (const [x, y, s, wall, roof] of HOUSES) {
      paper(ctx, true, 3); ctx.fillStyle = wall; ctx.fillRect(x - s / 2, y - s * 0.3, s, s);
      ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - s * 0.72, y - s * 0.25); ctx.lineTo(x, y - s * 1.05); ctx.lineTo(x + s * 0.72, y - s * 0.25); ctx.fill(); paper(ctx, false);
      if (dark > 0.02) { ctx.fillStyle = `rgba(40,20,60,${0.55 * dark})`; ctx.fillRect(x - s / 2, y - s * 0.3, s, s); ctx.beginPath(); ctx.moveTo(x - s * 0.72, y - s * 0.25); ctx.lineTo(x, y - s * 1.05); ctx.lineTo(x + s * 0.72, y - s * 0.25); ctx.fill(); }
      ctx.fillStyle = css(mix([255, 210, 110], [255, 110, 80], dark)); ctx.fillRect(x - s * 0.14, y, s * 0.28, s * 0.32);
    }
  }
  function sun(ctx, S) {
    // A sun for the village, a red eye of a moon for danger, a burst for the win.
    const [a, b, c] = S.w, x = 320, y = 196 + 10 * b;
    if (c > 0.02) { ctx.save(); ctx.translate(x, y); ctx.rotate(S.t * 0.12); ctx.fillStyle = `rgba(255,248,205,${0.45 * c})`; for (let i = 0; i < 14; i++) { ctx.rotate(TAU / 14); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-38, -420); ctx.lineTo(38, -420); ctx.fill(); } ctx.restore(); }
    paper(ctx, true, 4); U.circle(ctx, x, y, 46, css([a * 255 + b * 232 + c * 255, a * 246 + b * 82 + c * 220, a * 214 + b * 74 + c * 96])); paper(ctx, false);
  }

  function musician(ctx, S, k, on) {
    const x = 128 + k * 96, hop = S.hop[k], up = on * (Math.sin(hop * Math.PI) * 11), squash = 1 - 0.1 * hop * on, y = STAGE + 2 + (1 - on) * 26;
    const fur = ['#f2c14e', '#e8794a', '#7f8bd6', '#9a6a4c', '#f08aa4'][k], dark = ['#c48d22', '#b34f28', '#525cab', '#6d4630', '#c25a78'][k];
    ctx.save(); ctx.globalAlpha = lerp(0.5, 1, on); ctx.translate(x, y - up); ctx.scale(2 - squash, squash); paper(ctx, true, 4);
    const oval = (ox, oy, rx, ry, col, turn = 0) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(ox, oy, rx, ry, turn, 0, TAU); ctx.fill(); };
    if (k === 0) { oval(0, -50, 7, 11, dark, 0.5); oval(-8, -50, 6, 10, dark, -0.3); }                          // bird crest
    if (k === 1) for (const s of [-1, 1]) { ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(s * 20, -38); ctx.lineTo(s * 19, -66); ctx.lineTo(s * 3, -50); ctx.fill(); }   // fox ears
    if (k === 2) for (const s of [-1, 1]) oval(s * 19, -46, 10, 10, dark);                                      // mouse ears
    if (k === 3) for (const s of [-1, 1]) oval(s * 17, -50, 8, 8, dark);                                        // bear ears
    if (k === 4) for (const s of [-1, 1]) oval(s * 8, -66, 6, 20, fur, s * 0.18);                               // rabbit ears
    oval(0, -14, 24, 24, fur); oval(0, -36, 23, 20, fur); paper(ctx, false); oval(0, -10, 14, 15, 'rgba(255,245,225,0.55)');
    const shut = on < 0.5 || hop > 0.45; ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { if (shut) { ctx.beginPath(); ctx.arc(s * 8, -38, 3.4, Math.PI, TAU); ctx.stroke(); } else U.circle(ctx, s * 8, -39, 2.6, INK); }
    paper(ctx, true, 2);
    if (k === 0) { ctx.save(); ctx.translate(2, -27); ctx.rotate(0.35); ctx.fillStyle = '#8fd3c8'; ctx.fillRect(-4, -4, 40, 7); ctx.fillStyle = INK; for (let i = 0; i < 4; i++) ctx.fillRect(10 + i * 6, -2, 2.5, 2.5); ctx.restore(); }   // flute
    if (k === 1) { oval(8, -12, 15, 12, '#a5622f', -0.4); U.circle(ctx, 8, -12, 4, '#4b2716'); ctx.save(); ctx.translate(8, -12); ctx.rotate(-0.55); ctx.fillStyle = '#6b3a1c'; ctx.fillRect(12, -3, 27, 6); ctx.restore(); }   // lute
    if (k === 2) { oval(4, -4, 15, 15, '#8c3f2b'); oval(4, -21, 11, 10, '#8c3f2b'); ctx.fillStyle = '#4b2116'; ctx.fillRect(1, -60, 6, 40); ctx.save(); ctx.translate(4, -12); ctx.rotate(-0.12); ctx.fillStyle = '#f3e3c8'; ctx.fillRect(-26 + hop * 16, -2, 46, 3); ctx.restore(); }   // cello
    if (k === 3) { ctx.fillStyle = '#d9483f'; ctx.fillRect(-20, -20, 40, 22); oval(0, -20, 20, 6, '#fff1d6'); ctx.strokeStyle = '#f2dfb8'; ctx.lineWidth = 3; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 24, -28); ctx.lineTo(s * 7, -38 + hop * 16); ctx.stroke(); } }   // drum
    if (k === 4) { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(4, -30); ctx.lineTo(30, -35); ctx.lineTo(42, -47); ctx.lineTo(42, -14); ctx.lineTo(30, -25); ctx.lineTo(4, -25); ctx.fill(); }   // trumpet
    ctx.restore();
  }

  define('composing-game-music', {
    h: H,
    hint: 'Tap Village, Danger or Win to hear the same tune in another key, speed and band. Then look at the beads: each one is a time the player hears it. Let the tune rest and half of them go.',
    tip: 'Tap a mood to hear it',
    params: [
      { k: 'minutes', label: 'Time in this place', min: 1, max: 40, step: 1, v: 10, unit: 'min' },
      { k: 'rest', label: 'Rest the tune every other loop', type: 'bool', v: false },
      { k: 'tempo', label: 'Tempo', min: 50, max: 160, step: 5, v: 100, unit: '%' },
    ],
    init: () => ({ t: 0, mood: 0, step: -1, clock: 0, pass: 0, resting: false, sound: false, chosen: false, w: [1, 0, 0], lit: new Float32Array(16), y: Float32Array.from(TUNE, (n) => noteY(pitch(MOODS[0], n ?? 0))), hop: [0, 0, 0, 0, 0], on: [1, 1, 0, 0, 0], sing: 0, beads: 0, bird: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.clicked) {
        const hit = SIGNS.findIndex((b) => inBox(I.mouse, b));
        if (hit >= 0) { S.mood = hit; S.chosen = true; S.sound = true; S.step = -1; S.clock = 0; S.pass = 0; S.resting = false; wake(); }
        else { S.sound = !S.sound; if (S.sound) wake(); }
      }
      S.clock -= dt;
      if (S.clock <= 0) {
        S.step++;
        if (S.step > 15) { S.step = 0; S.pass++; if (!S.chosen && (!P.rest || S.pass % 2 === 0)) S.mood = (S.mood + 1) % 3; }
        S.resting = P.rest && S.pass % 2 === 1;
        S.clock = Math.max(0, S.clock + beatOf(MOODS[S.mood], P)); playStep(S, P);
      }
      const go = 1 - Math.exp(-dt * 7), mood = MOODS[S.mood];
      S.w = S.w.map((v, i) => lerp(v, i === S.mood ? 1 : 0, go));
      S.on = S.on.map((v, k) => lerp(v, mood.band.includes(k) && !(S.resting && (k === 0 || k === 2 || k === 4)) ? 1 : 0, go));
      S.hop = S.hop.map((v) => Math.max(0, v - dt * 4.5));
      for (let i = 0; i < 16; i++) { S.lit[i] = Math.max(0, S.lit[i] - dt * 1.3); if (TUNE[i] != null) S.y[i] = lerp(S.y[i], noteY(pitch(mood, TUNE[i])), go); }
      const loop = 16 * beatOf(mood, P), heard = Math.max(1, Math.floor(P.minutes * 60 / loop / (P.rest ? 2 : 1)));
      S.heard = heard; S.beads = lerp(S.beads, heard, 1 - Math.exp(-dt * 5));
    },
    draw(ctx, S, P) {
      const blend = (pick) => MOODS.reduce((c, m, i) => c.map((v, k) => v + pick(m)[k] * S.w[i]), [0, 0, 0]), mood = MOODS[S.mood];
      const sky = ctx.createLinearGradient(0, 40, 0, 300); sky.addColorStop(0, css(blend((m) => m.sky))); sky.addColorStop(1, css(blend((m) => m.low)));
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      sun(ctx, S); hills(ctx, [0, 1, 2].map((k) => blend((m) => m.hill[k])).slice(0, 2)); village(ctx, S, mood);
      ctx.fillStyle = css(blend((m) => m.hill[2])); paper(ctx, true, -3); ctx.beginPath(); ctx.ellipse(320, STAGE + 30, 420, 64, 0, 0, TAU); ctx.fill(); paper(ctx, false);

      // the tune on its string
      const lamp = blend((m) => m.lamp), quiet = S.resting ? 0.3 : 1, hang = blend((m) => m.curtain);
      ctx.strokeStyle = 'rgba(44,34,51,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(18, 76);
      for (let i = 0; i < 15; i++) { ctx.quadraticCurveTo(noteX(i) - 17, (S.y[i] - 22 + (i ? S.y[i - 1] - 22 : 76)) / 2 + 6, noteX(i), S.y[i] - 15); }
      ctx.quadraticCurveTo(noteX(14) + 28, S.y[14], W - 18, 76); ctx.stroke();
      for (let i = 0; i < 15; i++) {
        const x = noteX(i), y = S.y[i], lit = S.lit[i], r = 11 + lit * 6;
        ctx.globalAlpha = quiet;
        if (lit > 0.02) { const g = ctx.createRadialGradient(x, y, 2, x, y, 40); g.addColorStop(0, css(lamp, lit)); g.addColorStop(1, css(lamp, 0)); ctx.fillStyle = g; ctx.fillRect(x - 40, y - 40, 80, 80); }
        ctx.fillStyle = 'rgba(25,12,35,0.16)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 4, r, r + 1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = css(mix(hang, lamp, 0.25 + 0.75 * lit)); ctx.beginPath(); ctx.ellipse(x, y, r * 0.92, r, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = INK; ctx.fillRect(x - 5, y - r - 2, 10, 4); ctx.fillRect(x - 4, y + r - 2, 8, 3);
        ctx.strokeStyle = 'rgba(44,34,51,0.28)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(x, y, r * 0.4, r, 0, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
      }

      for (let k = 0; k < 5; k++) musician(ctx, S, k, S.on[k]);

      // curtains and stage
      const cur = blend((m) => m.curtain);
      for (const s of [0, 1]) for (let k = 0; k < 3; k++) { paper(ctx, true, 2); ctx.fillStyle = css(mix(cur, [30, 12, 30], 0.1 + k * 0.12)); const x = s ? W - 8 - (2 - k) * 9 : 8 + (2 - k) * 9; ctx.beginPath(); ctx.ellipse(x, 176, 10, 190, 0, 0, TAU); ctx.fill(); } paper(ctx, false);
      paper(ctx, true, 4); ctx.fillStyle = css(mix(cur, [30, 12, 30], 0.3)); ctx.fillRect(0, 0, W, 31); for (let i = 0; i < 11; i++) { ctx.beginPath(); ctx.arc(29 + i * 58.2, 29, 29, 0, Math.PI); ctx.fill(); } paper(ctx, false);

      // mood signs
      MOODS.forEach((m, i) => {
        const b = SIGNS[i], on = S.w[i]; paper(ctx, true, 3); ctx.fillStyle = css(mix([236, 214, 184], [255, 250, 232], on)); ctx.beginPath(); ctx.roundRect(b.x, b.y + on * 4, b.w, b.h, 8); ctx.fill(); paper(ctx, false);
        U.text(ctx, m.name, b.x + b.w / 2, b.y + on * 4 + 18, INK, 14, 'center'); U.text(ctx, U.phone ? m.key : `${m.key}, ${Math.round(m.bpm * P.tempo / 100)} bpm`, b.x + b.w / 2, b.y + on * 4 + 33, '#6d5570', 11, 'center');
      });
      paper(ctx, true, 3); U.circle(ctx, BELL.x, BELL.y, BELL.r, S.sound ? '#fffae8' : '#d9c3a8'); paper(ctx, false);
      ctx.fillStyle = ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(569, 27); ctx.lineTo(574, 27); ctx.lineTo(581, 20); ctx.lineTo(581, 42); ctx.lineTo(574, 35); ctx.lineTo(569, 35); ctx.fill();
      ctx.beginPath(); if (S.sound) { ctx.arc(581, 31, 7, -0.9, 0.9); ctx.moveTo(589.5, 22); ctx.arc(581, 31, 12, -0.85, 0.85); } else { ctx.moveTo(585, 26); ctx.lineTo(594, 36); ctx.moveTo(594, 26); ctx.lineTo(585, 36); } ctx.stroke();

      // the floor of the stage, where the beads collect
      paper(ctx, true, -3); ctx.fillStyle = '#3a2a3f'; ctx.fillRect(0, STAGE, W, H - STAGE); paper(ctx, false); ctx.fillStyle = '#5a4058'; ctx.fillRect(0, STAGE, W, 4);
      const n = Math.round(S.beads), rows = [2, 3, 4, 5, 6, 7, 8].find((k) => Math.floor(600 * k / 48) * k >= n) || 9, gap = 48 / rows, per = Math.floor(600 / gap), size = gap * 0.36;
      for (let pass = 0; pass < 2; pass++) { ctx.fillStyle = pass ? css(mix(lamp, [255, 255, 255], 0.25)) : css(mix(cur, lamp, 0.35)); ctx.beginPath(); for (let i = 0; i < Math.min(n, per * rows); i++) { const x = 20 + gap / 2 + (i % per) * gap, y = 367 + gap / 2 + Math.floor(i / per) * gap, r = pass ? size * 0.35 : size, o = pass ? -size * 0.3 : 0; ctx.moveTo(x + o + r, y + o); ctx.arc(x + o, y + o, r, 0, TAU); } ctx.fill(); }
      U.text(ctx, `${P.minutes} min here: tune heard ${S.heard ?? 1} times`, 20, 360, '#fff1d6', 13);
      U.text(ctx, S.resting ? 'the tune rests' : '', W - 20, 360, '#f2e3a6', 12, 'right');
    },
  });
})();
