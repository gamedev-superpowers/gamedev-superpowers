// Nix, the ferryman of the dead, says the same two words on five tapes, each directed another way.
// Letters and waveforms come from one delivery curve: height is pitch, size is loudness. Names decide if the game finds the tape.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 420, TAU = Math.PI * 2;
  const SHELF = 272, INK = '#22172e';

  // syl = [letters, vowel formants in Hz]. A direction gives each syllable: start s, length s, pitch from, pitch to (semitones), loudness 0 to 1.
  const AGAIN = [['You', 320, 900], ['a', 620, 1200], ['gain.', 530, 1840]];
  const DOOR = [["Door's", 500, 950], ['o', 450, 850], ['pen.', 530, 1700]];
  const WAIT = [['Not', 650, 1100], ['y', 300, 2200], ['et.', 530, 1840]];
  const TAKES = [
    { how: 'Angry', color: '#ff6b57', face: 'angry', syl: [[0, 0.22, 4, 6, 1], [0.3, 0.1, 3, 3, 0.8], [0.42, 0.36, 7, -1, 1]] },
    { how: 'Cheerful', color: '#ffc94d', face: 'happy', syl: [[0, 0.3, 6, 11, 0.8], [0.34, 0.12, 7, 8, 0.6], [0.48, 0.44, 12, 7, 0.85]] },
    { how: 'Scared', color: '#7fd4e8', face: 'scared', shake: 1, syl: [[0, 0.16, 10, 12, 0.45], [0.36, 0.1, 9, 10, 0.3], [0.48, 0.5, 13, 12, 0.5]] },
    { how: 'Tired, fond', color: '#c9a2ff', face: 'fond', syl: [[0, 0.46, 2, -1, 0.5], [0.62, 0.16, -2, -3, 0.35], [0.8, 0.6, 0, -6, 0.5]] },
    { how: 'Flat', color: '#a9b0a4', face: 'flat', syl: [[0, 0.2, 0, 0, 0.5], [0.24, 0.12, 0, 0, 0.5], [0.38, 0.26, 0, 0, 0.5]] },
  ];
  const MESSY = [['final_v2', DOOR], ['nix new', AGAIN], ['take good', WAIT], ['final_FINAL', AGAIN], ['audio 7', DOOR]];
  const SCENES = {
    'Third death': { wants: 3, sky: ['#1c1440', '#5b3a86', '#d27b9a'], note: 'tired, fond' },
    'Ambush': { wants: 2, sky: ['#0e2030', '#1f5261', '#7fa98b'], note: 'scared' },
    'Stolen boat': { wants: 0, sky: ['#2a0f1f', '#8a2f33', '#f0a05a'], note: 'angry' },
  };
  const long = (take) => { const s = take.syl[2]; return s[0] + s[1]; };
  function voiceAt(take, t) {
    for (let i = 0; i < 3; i++) { const [at, len, a, b, loud] = take.syl[i], u = (t - at) / len; if (u >= 0 && u < 1) return { i, loud: loud * Math.min(1, u * 9, (1 - u) * 5), pitch: lerp(a, b, u) + (take.shake ? Math.sin(t * 52) * 0.8 : 0) }; }
    return { i: -1, loud: 0, pitch: 0 };
  }

  let ac = null;
  const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; } };
  // A saw wave through two vowel filters, so the direction can be heard without a recording.
  function speak(take, line) {
    if (!ac) return; const now = ac.currentTime + 0.03, o = ac.createOscillator(), g = ac.createGain(), end = long(take); o.type = 'sawtooth'; g.gain.value = 0;
    const filters = [1, 2].map((k) => { const f = ac.createBiquadFilter(), v = ac.createGain(); f.type = 'bandpass'; f.Q.value = 7; v.gain.value = k === 1 ? 1 : 0.6; o.connect(f).connect(v).connect(g); return f; });
    g.connect(ac.destination);
    for (let t = 0; t <= end; t += 0.012) { const v = voiceAt(take, t); g.gain.linearRampToValueAtTime(v.loud * 0.42, now + t); if (v.i >= 0) { o.frequency.setValueAtTime(125 * 2 ** (v.pitch / 12), now + t); filters.forEach((f, k) => f.frequency.setTargetAtTime(line[v.i][k + 1], now + t, 0.02)); } }
    g.gain.linearRampToValueAtTime(0, now + end + 0.04); o.start(now); o.stop(now + end + 0.1);
  }

  const tape = (k) => ({ x: 14 + k * 123.5, y: SHELF + 36, w: 118, h: 86 });
  const soft = (c, on, y = 5) => { c.shadowColor = on ? 'rgba(10,4,20,0.5)' : 'transparent'; c.shadowBlur = on ? 10 : 0; c.shadowOffsetY = on ? y : 0; };

  function start(S, k, P, sound) {
    S.k = k; S.at = 0; S.line = P.ids ? AGAIN : MESSY[k][1]; S.wait = 0; S.push[k] = 1;
    if (sound) speak(TAKES[k], S.line);
  }

  const cache = {};
  function backdrop(name) {
    if (cache[name]) return cache[name];
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
    const { sky } = SCENES[name], s = g.createLinearGradient(0, 0, 0, 232); sky.forEach((v, i) => s.addColorStop(i / 2, v)); g.fillStyle = s; g.fillRect(0, 0, W, 240);
    const random = U.rng(4); for (let i = 0; i < 50; i++) U.circle(g, random() * W, random() * 110, random() * 1.3 + 0.3, 'rgba(255,240,220,0.7)');
    const moon = g.createRadialGradient(330, 92, 10, 330, 92, 120); moon.addColorStop(0, 'rgba(255,236,200,0.5)'); moon.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = moon; g.fillRect(200, 0, 260, 220); U.circle(g, 330, 92, 34, '#ffeccb'); U.circle(g, 320, 84, 6, '#f0d5b0'); U.circle(g, 342, 102, 4, '#f0d5b0');
    for (let k = 0; k < 2; k++) { g.fillStyle = k ? 'rgba(25,14,42,0.85)' : 'rgba(40,24,66,0.55)'; g.beginPath(); g.moveTo(0, 240); for (let x = 0; x <= W; x += 20) g.lineTo(x, 196 - k * -14 - Math.abs(Math.sin(x * 0.013 + k * 2) * 60) * (k ? 0.5 : 1) * (Math.abs(x - 330) / 330)); g.lineTo(W, 240); g.fill(); }
    const river = g.createLinearGradient(0, 214, 0, SHELF); river.addColorStop(0, sky[2]); river.addColorStop(0.35, sky[1]); river.addColorStop(1, sky[0]); g.fillStyle = river; g.fillRect(0, 214, W, SHELF - 214);
    // the jetty
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#7a4f3a' : '#8a5b42'; g.fillRect(i * 22, 232, 21, 15); } g.fillStyle = '#4a2c28'; g.fillRect(0, 247, 198, 5); g.fillRect(30, 250, 10, 24); g.fillRect(160, 250, 10, 24);
    // the shelf of the sound library
    const wood = g.createLinearGradient(0, SHELF, 0, H); wood.addColorStop(0, '#6b3f34'); wood.addColorStop(1, '#3d2126'); g.fillStyle = wood; g.fillRect(0, SHELF, W, H - SHELF);
    g.strokeStyle = 'rgba(25,8,14,0.25)'; g.lineWidth = 1.4; for (let i = 0; i < 14; i++) { g.beginPath(); const y = SHELF + 8 + i * 11; g.moveTo(0, y); g.bezierCurveTo(200, y + random() * 12 - 6, 420, y + random() * 12 - 6, W, y); g.stroke(); }
    g.fillStyle = '#a5684c'; g.fillRect(0, SHELF, W, 4); return (cache[name] = c);
  }

  function nix(ctx, S, v, face) {
    const x = 432, y = 238 + Math.sin(S.t * 1.3) * 3, open = v.loud, lean = face === 'angry' ? -10 : face === 'scared' ? 12 : face === 'happy' ? Math.sin(S.t * 9) * 4 : -2;
    const jit = face === 'scared' ? Math.sin(S.t * 46) * 1.5 : 0, drop = face === 'fond' ? 6 : face === 'flat' ? 3 : 0;
    // boat
    soft(ctx, true); ctx.fillStyle = '#3c2338'; ctx.beginPath(); ctx.moveTo(x - 122, y - 16); ctx.quadraticCurveTo(x - 70, y + 24, x, y + 22); ctx.quadraticCurveTo(x + 84, y + 24, x + 126, y - 26); ctx.quadraticCurveTo(x + 60, y + 4, x, y + 2); ctx.quadraticCurveTo(x - 70, y + 4, x - 122, y - 16); ctx.fill(); soft(ctx, false);
    ctx.strokeStyle = '#a06a72'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 122, y - 16); ctx.quadraticCurveTo(x - 70, y + 4, x, y + 2); ctx.quadraticCurveTo(x + 60, y + 4, x + 126, y - 26); ctx.stroke();
    // lantern pole
    ctx.strokeStyle = '#c99a6a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 84, y + 2); ctx.lineTo(x + 78, y - 126); ctx.lineTo(x + 56, y - 132); ctx.stroke();
    const lx = x + 56 + Math.sin(S.t * 1.7) * 3, ly = y - 112, g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 70); g.addColorStop(0, 'rgba(255,214,120,0.85)'); g.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = g; ctx.fillRect(lx - 70, ly - 70, 140, 140);
    ctx.fillStyle = '#ffe6a0'; ctx.beginPath(); ctx.roundRect(lx - 8, ly - 11, 16, 22, 5); ctx.fill(); ctx.fillStyle = '#573348'; ctx.fillRect(lx - 10, ly - 15, 20, 5); ctx.fillRect(lx - 10, ly + 10, 20, 4);
    // cloak
    ctx.save(); ctx.translate(x + jit, y + 4); soft(ctx, true); const body = ctx.createLinearGradient(-50, -150, 50, 0); body.addColorStop(0, '#7d5cae'); body.addColorStop(1, '#35225c'); ctx.fillStyle = body;
    ctx.beginPath(); ctx.moveTo(-50, 0); ctx.bezierCurveTo(-54, -60, -50 + lean, -100 + drop, -26 + lean, -130 + drop); ctx.quadraticCurveTo(lean + 4, -164 + drop, 24 + lean, -132 + drop); ctx.bezierCurveTo(50 + lean, -98, 50, -50, 52, 0); ctx.quadraticCurveTo(0, 10, -50, 0); ctx.fill(); soft(ctx, false);
    ctx.translate(lean - 6, -98 + drop); ctx.fillStyle = '#1a1030'; ctx.beginPath(); ctx.ellipse(0, 0, 28, 31, 0, 0, TAU); ctx.fill();
    const col = '#ffe9b8'; ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const ex = s * 11 - 3; ctx.beginPath();
      if (face === 'happy') { ctx.arc(ex, -3, 5, Math.PI, TAU); ctx.stroke(); }
      else if (face === 'fond') { ctx.arc(ex, -7, 5.5, 0.15, Math.PI - 0.15); ctx.stroke(); }
      else if (face === 'flat') { ctx.moveTo(ex - 5, -5); ctx.lineTo(ex + 5, -5); ctx.stroke(); }
      else { ctx.ellipse(ex, -5, face === 'scared' ? 6 : 4.5, face === 'scared' ? 8 : 5, 0, 0, TAU); ctx.fill(); }
      if (face === 'angry') { ctx.beginPath(); ctx.moveTo(ex + s * 7, -17); ctx.lineTo(ex - s * 5, -10); ctx.stroke(); }
      if (face === 'scared') { U.circle(ctx, ex, -5, 2, '#1a1030'); ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(ex + s * 6, -16); ctx.lineTo(ex - s * 4, -20); ctx.stroke(); }
      ctx.fillStyle = col;
    }
    ctx.beginPath(); if (open > 0.04) { ctx.ellipse(-3, 13, 5 + open * 4, 2 + open * 9, 0, 0, TAU); ctx.fill(); } else if (face === 'happy' || face === 'fond') { ctx.arc(-3, 8, 6, 0.5, Math.PI - 0.5); ctx.stroke(); } else { ctx.moveTo(-8, 13); ctx.lineTo(2, 13); ctx.stroke(); }
    ctx.restore();
    // hand on the oar
    ctx.strokeStyle = '#c99a6a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 46, y - 92); ctx.lineTo(x - 72, y + 30); ctx.stroke(); U.circle(ctx, x - 55, y - 50, 8, '#6a4b9a');
  }

  // The line in the air. Every letter stands at the pitch and the size its syllable was spoken with.
  function words(ctx, S, take) {
    const sizes = take.syl.map((s) => 17 + s[4] * 23); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const widths = S.line.map((s, i) => { ctx.font = U.font(sizes[i], 700); return ctx.measureText(s[0]).width; }), total = widths[0] + 10 + widths[1] + widths[2];
    const left = 196 - total / 2, w = total + 44; soft(ctx, true); ctx.fillStyle = '#fff6e4'; ctx.beginPath(); ctx.roundRect(left - 22, 44, w, 96, 20); ctx.moveTo(left + total + 4, 104); ctx.lineTo(372, 134); ctx.lineTo(left + total - 24, 130); ctx.closePath(); ctx.fill(); soft(ctx, false);
    let x = left;
    S.line.forEach((s, i) => {
      const [at, len, a, b, loud] = take.syl[i], on = S.at >= at, live = S.at >= at && S.at < at + len; ctx.font = U.font(sizes[i], 700);
      [...s[0]].forEach((ch, n, all) => {
        const p = lerp(a, b, all.length > 1 ? n / (all.length - 1) : 0.5), shake = take.shake && live ? Math.sin(S.t * 60 + n * 2) * 1.5 : 0, pop = live ? 1 + 0.12 * loud : 1;
        ctx.fillStyle = on ? INK : 'rgba(34,23,46,0.2)'; ctx.save(); ctx.translate(x, 110 - p * 2.8 + shake); ctx.scale(pop, pop); ctx.fillText(ch, 0, 0); ctx.restore(); x += ctx.measureText(ch).width;
      });
      if (!i) x += 10;
    });
  }

  function cassette(ctx, S, P, k, fits) {
    const b = tape(k), take = TAKES[k], on = S.k === k, lift = S.push[k] * 8 + (on ? 6 : 0), y = b.y - lift; soft(ctx, true, on ? 9 : 4);
    ctx.fillStyle = on ? '#fff3dc' : '#e2cdb6'; ctx.beginPath(); ctx.roundRect(b.x, y, b.w, b.h, 9); ctx.fill(); soft(ctx, false);
    ctx.fillStyle = P.ids ? take.color : '#b9a995'; ctx.beginPath(); ctx.roundRect(b.x + 6, y + 6, b.w - 12, 22, 5); ctx.fill();
    U.text(ctx, P.ids ? `nix_0041_t${k + 1}` : MESSY[k][0], b.x + b.w / 2, y + 21.5, INK, 12, 'center', U.MONO);
    ctx.fillStyle = '#2f2036'; ctx.beginPath(); ctx.roundRect(b.x + 6, y + 31, b.w - 12, 31, 6); ctx.fill();
    // its waveform, from the same curve the voice uses; drawn to the longest take so lengths compare
    const scale = (b.w - 24) / 1.45, px = b.x + 12; ctx.fillStyle = P.ids ? take.color : '#d9c8b0';
    for (let i = 0; i < 31; i++) { const t = i * 3 / scale, v = voiceAt(take, t), h = Math.max(1.4, v.loud * 25 * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.4 + k)))); ctx.globalAlpha = on && t <= S.at ? 1 : 0.55; ctx.fillRect(px + i * 3, y + 46.5 - h / 2, 2, h); } ctx.globalAlpha = 1;
    if (on && S.at < 1.45) { ctx.fillStyle = '#fff'; ctx.fillRect(px + S.at * scale, y + 33, 2, 27); }
    U.text(ctx, P.ids ? take.how : 'which line?', b.x + b.w / 2, y + 78, P.ids ? INK : '#8a7264', 13, 'center');
    if (P.ids && fits) { soft(ctx, true, 2); U.circle(ctx, b.x + b.w - 8, y + b.h - 2, 11, '#2f9e6e'); soft(ctx, false); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(b.x + b.w - 13, y + b.h - 2); ctx.lineTo(b.x + b.w - 9, y + b.h + 2); ctx.lineTo(b.x + b.w - 3, y + b.h - 6); ctx.stroke(); }
  }

  define('recording-voices', {
    h: H,
    hint: 'Tap a tape to hear it in the scene. Higher letters are higher in pitch, bigger ones are louder. Change the scene and another take fits. Then drop the line IDs and try to find the same words.',
    tip: 'Tap a tape to hear it',
    fidelity: 'model', modelNote: 'The voice is a simple synthesizer that follows a pitch and loudness curve drawn by hand for each direction. A real actor changes far more than that, and which take fits is the choice of whoever directs.',
    params: [
      { k: 'scene', label: 'Scene', type: 'select', options: Object.keys(SCENES), v: 'Third death' },
      { k: 'ids', label: 'Name files by line ID', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, k: 0, at: 0, wait: 0, line: AGAIN, push: [1, 0, 0, 0, 0], ids: true, scene: 'Third death', turn: 0 }),
    update(S, dt, P, I) {
      S.t += dt; S.at += dt; S.push = S.push.map((v) => Math.max(0, v - dt * 4));
      if (S.ids !== P.ids || S.scene !== P.scene) { S.ids = P.ids; S.scene = P.scene; start(S, P.ids ? SCENES[P.scene].wants : 0, P, !!ac); }
      if (I.mouse.clicked) { const k = [0, 1, 2, 3, 4].findIndex((n) => { const b = tape(n); return I.mouse.x >= b.x - 2 && I.mouse.x <= b.x + b.w + 3 && I.mouse.y > b.y - 16; }); wake(); S.held = true; start(S, k < 0 ? S.k : k, P, true); }
      // Left alone: a take that misses the scene, then the one that fits, then the next wrong one.
      if (!S.held && S.at > (P.ids && S.k === SCENES[P.scene].wants ? 3 : 2.1)) {
        const wants = SCENES[P.scene].wants; if (P.ids && S.k !== wants) start(S, wants, P); else { S.turn = (S.turn + 1) % 5; if (P.ids && S.turn === wants) S.turn = (S.turn + 1) % 5; start(S, S.turn, P); }
      }
    },
    draw(ctx, S, P) {
      const scene = SCENES[P.scene], take = TAKES[S.k], v = voiceAt(take, S.at), done = S.at > long(take), fits = P.ids && S.k === scene.wants, right = S.line === AGAIN;
      ctx.drawImage(backdrop(P.scene), 0, 0, W, H);
      ctx.fillStyle = 'rgba(255,230,200,0.22)'; for (let i = 0; i < 16; i++) { const y = 220 + i * 3.2; ctx.fillRect(330 + Math.sin(S.t * 1.4 + i * 1.9) * (10 + i * 2) - 16, y, 32 - i, 1.6); }
      nix(ctx, S, v, take.face);
      // The player's robot answers the delivery: it relaxes when the take fits and recoils when it does not.
      const back = !done || fits ? 0 : 1; S.back = lerp(S.back ?? 0, back, 0.12);
      const hop = done && fits ? Math.abs(Math.sin(S.t * 7)) * 7 : 0; U.hero(ctx, 92 - S.back * 20, 232 - hop, { h: 62, color: '#ffb35c', face: 1, lean: -0.22 * S.back, hurt: P.scene === 'Third death' && S.back > 0.5 });
      if (done && !fits) { ctx.font = U.font(26, 800); ctx.textAlign = 'center'; ctx.fillStyle = '#fff6e4'; ctx.fillText('?', 96 - S.back * 20, 164); }
      words(ctx, S, take);
      // what the script says
      soft(ctx, true, 3); ctx.fillStyle = '#f7e3b2'; ctx.beginPath(); ctx.roundRect(14, 10, 262, 25, 5); ctx.fill(); soft(ctx, false); U.text(ctx, 'nix_0041', 24, 27, '#8a4b3c', 13, 'left', U.MONO); U.text(ctx, `"You again."  ${scene.note}`, 104, 27, INK, 13);
      const said = !done ? null : !right ? 'wrong line' : !P.ids ? 'right words, by luck' : fits ? 'fits the scene' : 'wrong mood';
      if (said) { const good = said === 'fits the scene', w = said.length * 7.4 + 24; soft(ctx, true, 3); ctx.fillStyle = good ? '#2f9e6e' : !right ? '#c23f4e' : '#8d5a3a'; ctx.beginPath(); ctx.roundRect(W - 14 - w, 10, w, 25, 12); ctx.fill(); soft(ctx, false); U.text(ctx, said, W - 14 - w / 2, 27, '#fff', 13, 'center'); }
      U.text(ctx, P.ids ? 'Five takes of line 0041' : 'The game asks for nix_0041. Not found.', 14, SHELF + 20, P.ids ? '#f4d9b8' : '#ffb3a6', 13);
      for (let k = 0; k < 5; k++) cassette(ctx, S, P, k, k === scene.wants);
    },
  });
})();
