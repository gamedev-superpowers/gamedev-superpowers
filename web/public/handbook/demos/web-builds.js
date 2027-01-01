// Web builds. Two puppet theaters in a park open the same game for the same crowd over the same connection.
// One curtain waits for the whole download, the other for the first part only, and the rest of its set arrives while the show runs.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 408, HALF = W / 2;
  const INK = '#21404a', CROWD = 20, START = 1.5; // START: seconds the browser needs to start the game once its files are there
  const STAGE = { x: 62, y: 66, w: 196, h: 118 };
  const SHIRTS = ['#ef6f5e', '#f4b63f', '#4f9fc4', '#8b6fc0', '#e889a8', '#3f9d80'], HAIR = ['#4b2e2a', '#7a4a2b', '#2b2a3a', '#c98a3c', '#a5452f'], SKIN = ['#f2c39b', '#c98a5f', '#8d5a3c', '#e0a97c'];

  const need = (P, i) => (i ? Math.min(P.first, P.all) : P.all); // MB before the curtain opens
  const ready = (P, i) => (need(P, i) * 8) / P.speed + START;     // seconds until it does
  // How long each visitor waits. Patience halves the crowd again and again, and the same people stand on both sides.
  const people = Array.from({ length: CROWD }, (_, k) => {
    const order = ((k * 7) % CROWD + 0.5) / CROWD, row = Math.floor(k / 5), col = k % 5;
    return { halves: -Math.log2(order), x: 56 + col * 50 + (row % 2) * 14 - 7 + U.hash(k, 1) * 8, y: 252 + row * 27, shirt: SHIRTS[(k * 5 + row) % 6], hair: HAIR[Math.floor(U.hash(k, 2) * 5)], skin: SKIN[Math.floor(U.hash(k, 3) * 4)], tuft: U.hash(k, 4), seed: U.hash(k, 5) * 6 };
  });
  const leaves = (p, P) => p.halves * P.half;
  const here = (S, P, i) => people.filter((p) => leaves(p, P) > Math.min(S.sec, ready(P, i))).length;
  // Long downloads are shown faster, so that the slow curtain always opens about 5.6 s into the show.
  const haste = (P) => ready(P, 0) / 5.6;

  let back;
  function backdrop() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const c = back.getContext('2d'); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, 220); sky.addColorStop(0, '#8fd6dc'); sky.addColorStop(1, '#e2f5dc');
    c.fillStyle = sky; c.fillRect(0, 0, W, 230);
    c.fillStyle = '#ffffffb0'; for (const [x, y, r] of [[20, 40, 16], [42, 34, 21], [66, 42, 14], [318, 26, 15], [338, 20, 19], [360, 28, 13], [600, 48, 17], [622, 42, 20]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    for (const [tint, base, wave] of [['#8fc9a3', 168, 17], ['#6db58c', 190, 12]]) { c.fillStyle = tint; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, base + Math.sin(x / 61 + wave) * wave + Math.sin(x / 23) * 4); c.lineTo(W, H); c.fill(); }
    const lawn = c.createLinearGradient(0, 200, 0, H); lawn.addColorStop(0, '#9bd27b'); lawn.addColorStop(1, '#5fae6a');
    c.fillStyle = lawn; c.fillRect(0, 206, W, H - 206);
    for (let i = 0; i < 170; i++) { const x = U.hash(i, 8) * W, y = 212 + U.hash(i, 9) * 180; c.strokeStyle = 'rgba(50,120,80,.3)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y - 5); c.moveTo(x + 3, y); c.lineTo(x + 6, y - 4); c.stroke(); }
    c.fillStyle = 'rgba(33,64,74,.14)'; c.fillRect(HALF - 1, 0, 2, H);
  }

  // The game on the stage. got is the part of the whole download that has arrived, and the set grows with it.
  function show(ctx, S, got, t) {
    const { x, y, w, h } = STAGE, ground = y + h - 20, run = t * 62;
    ctx.fillStyle = '#ffd9a0'; ctx.fillRect(x, y, w, h);
    const fresh = (from) => U.clamp((got - from) / 0.1, 0, 1), rise = (k) => 1 - (1 - k) ** 3;
    const sun = rise(fresh(0.3)); if (sun) U.circle(ctx, x + 152, y + 84 - sun * 50, 19, '#fff3cf');
    const hills = rise(fresh(0.45)); if (hills) for (let i = -1; i < 4; i++) { ctx.fillStyle = '#eb9a78'; ctx.beginPath(); ctx.arc(x + i * 84 - (run * 0.2) % 84 + 40, ground + 24 + (1 - hills) * 60, 52, 0, 7); ctx.fill(); }
    const wood = rise(fresh(0.65)); if (wood) for (let i = 0; i < 5; i++) { const a = x + i * 62 - (run * 0.55) % 62; ctx.fillStyle = '#7c4b4b'; ctx.fillRect(a - 2, ground - 20 * wood, 5, 20 * wood); ctx.fillStyle = '#4c9a82'; ctx.beginPath(); ctx.moveTo(a - 15, ground - 12 * wood); ctx.lineTo(a, ground - 54 * wood); ctx.lineTo(a + 15, ground - 12 * wood); ctx.fill(); }
    ctx.fillStyle = '#5b3c5c'; ctx.fillRect(x, ground, w, 20); ctx.fillStyle = '#7fc77a'; ctx.fillRect(x, ground, w, 5);
    const beat = (run / 98) % 1, jump = Math.max(0, Math.sin((beat - 0.08) * Math.PI * 2)) * 34;
    const block = x + 72 + (0.33 - beat) * 98;
    for (const b of [block - 98, block, block + 98, block + 196]) { ctx.fillStyle = '#b9534f'; ctx.fillRect(b - 7, ground - 14, 14, 14); ctx.fillStyle = '#e07a62'; ctx.fillRect(b - 7, ground - 14, 14, 4); if (got > 0.85) U.circle(ctx, b, ground - 52 + Math.sin(S.t * 5) * 2, 5, '#f4b63f', '#9a5f1f'); }
    U.hero(ctx, x + 72, ground - jump, { h: 32, color: '#4f9fc4', face: 1, run: t * 11, air: jump > 3 });
  }

  function theater(ctx, S, P, i) {
    const { x, y, w, h } = STAGE, got = Math.min(P.all, (S.sec * P.speed) / 8), first = need(P, i), open = S.open[i];
    ctx.fillStyle = 'rgba(25,70,60,.25)'; ctx.beginPath(); ctx.ellipse(160, y + h + 40, 132, 10, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#a84e48'; ctx.beginPath(); ctx.roundRect(x - 20, y - 14, w + 40, h + 54, 8); ctx.fill();
    ctx.fillStyle = '#c9665a'; ctx.fillRect(x - 20, y + h + 8, w + 40, 4);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (open > 0) show(ctx, S, got / P.all, S.played[i]);
    // The curtain, in folds that narrow as it opens.
    const ease = open * open * (3 - 2 * open), cover = (w / 2) * (1 - ease * 0.9);
    for (const side of [0, 1]) for (let k = 0; k < 6; k++) {
      const fold = cover / 6, a = side ? x + w - (k + 1) * fold : x + k * fold;
      const tint = ctx.createLinearGradient(a, 0, a + fold, 0); tint.addColorStop(0, '#8e2f4a'); tint.addColorStop(0.5, '#d75a63'); tint.addColorStop(1, '#8e2f4a');
      ctx.fillStyle = tint; ctx.fillRect(a, y, fold + 0.6, h + Math.sin(S.t * 2 + k) * 2);
    }
    if (open < 0.05) { // the clock of the visitors, on the closed curtain
      const turn = Math.min(1, S.sec / ready(P, i));
      U.circle(ctx, 160, y + 62, 33, '#fff4dc'); ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#f4b63f'; ctx.beginPath(); ctx.arc(160, y + 62, 28, -1.571, -1.571 + turn * 6.283); ctx.stroke();
      U.text(ctx, `${Math.round(S.sec)} s`, 160, y + 68, INK, S.sec < 99.5 ? 19 : 15, 'center');
    }
    ctx.restore();
    // Awning and sign.
    for (let k = 0; k < 9; k++) { const a = x - 24 + (k * (w + 48)) / 9, wide = (w + 48) / 9; ctx.fillStyle = k % 2 ? '#fff4dc' : '#ef6f5e'; ctx.beginPath(); ctx.moveTo(a + (160 - a) * 0.1, y - 26); ctx.lineTo(a + wide + (160 - a - wide) * 0.1, y - 26); ctx.lineTo(a + wide, y); ctx.arc(a + wide / 2, y, wide / 2, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = i ? '#2f8f74' : '#a84e48'; ctx.beginPath(); ctx.roundRect(52, 10, 216, 32, 10); ctx.fill();
    U.text(ctx, i ? `First ${first} MB, then open` : `All ${first} MB, then open`, 160, 31, '#fff9ea', 15, 'center');
    // The download. Yellow is what the curtain waits for, blue is what arrives behind the show.
    const by = y + h + 16, scale = w / P.all;
    ctx.fillStyle = '#5b2a35'; ctx.beginPath(); ctx.roundRect(x, by, w, 15, 7.5); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = '#7fd0e0'; ctx.fillRect(x, by, got * scale, 15); ctx.fillStyle = '#f9c74f'; ctx.fillRect(x, by, Math.min(got, first) * scale, 15); ctx.restore();
    if (i && first < P.all) { ctx.fillStyle = '#fff4dc'; ctx.fillRect(x + first * scale - 1.5, by - 4, 3, 23); }
  }

  function visitor(ctx, S, P, p, i) {
    const opens = ready(P, i), gone = leaves(p, P), left = gone <= opens && S.sec > gone ? (S.sec - gone) / haste(P) : 0; // seconds of the show since this one left
    const way = i ? 1 : -1, happy = S.open[i] > 0.5 && !left, bored = !happy && S.sec > gone * 0.7 && gone <= opens;
    const x = p.x + way * left * 95, step = left ? Math.abs(Math.sin(left * 13 + p.seed)) * 5 : 0;
    if (x < -30 || x > HALF + 30) return;
    const hop = happy ? Math.max(0, Math.sin(S.t * 8 + p.seed)) * 6 : 0, lean = bored && !left ? Math.sin(S.t * 9 + p.seed) * 0.12 : left ? way * 0.1 : 0;
    ctx.fillStyle = 'rgba(25,80,60,.28)'; ctx.beginPath(); ctx.ellipse(x, p.y + 25, 17, 5, 0, 0, 7); ctx.fill();
    ctx.save(); ctx.translate(x, p.y - hop - step + 25); ctx.rotate(lean);
    if (happy) { ctx.strokeStyle = p.skin; ctx.lineWidth = 5; ctx.lineCap = 'round'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 12, -14); ctx.lineTo(s * 18, -29 - hop); ctx.stroke(); } }
    ctx.fillStyle = p.shirt; ctx.beginPath(); ctx.moveTo(-15, 0); ctx.quadraticCurveTo(-16, -21, 0, -22); ctx.quadraticCurveTo(16, -21, 15, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(-5, -15, 6, 4, -0.5, 0, 7); ctx.fill();
    U.circle(ctx, 0, -29, 11, p.skin);
    const turned = left || bored ? way * 4 : 0; // the back of the head, or the side of it
    ctx.fillStyle = p.hair; ctx.beginPath(); ctx.arc(-turned, -31, 11.5, 0, 7); ctx.fill();
    if (turned) { U.circle(ctx, turned * 0.9, -28, 8, p.skin); U.circle(ctx, turned * 1.8, -29, 1.6, INK); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(turned * 1.7, -22.5, 2.6, 3.5, 5.9); ctx.stroke(); }
    else if (p.tuft > 0.6) { U.circle(ctx, -9, -39, 5, p.hair); U.circle(ctx, 9, -39, 5, p.hair); } else if (p.tuft < 0.25) { ctx.fillStyle = p.shirt; ctx.beginPath(); ctx.arc(0, -33, 12, Math.PI, 0); ctx.fill(); }
    ctx.restore();
  }

  define('web-builds', {
    h: H,
    tip: 'Tap to send in a new crowd',
    fidelity: 'model',
    modelNote: 'The download times follow from size and speed. How fast visitors give up is a setting here, not a measured number, and starting the game is taken as 1.5 seconds. Measure both on your own page.',
    hint: 'The same crowd waits for the same game. On the left everything must arrive first. On the right the show starts after the first part, and the rest arrives while it runs. Make the connection slower or the first part bigger, and count who stays.',
    params: [
      { k: 'speed', label: 'Connection', min: 2, max: 50, step: 1, v: 10, unit: ' Mbit/s' },
      { k: 'all', label: 'Whole game', min: 10, max: 120, step: 5, v: 40, unit: ' MB' },
      { k: 'first', label: 'Loaded first on the right', min: 1, max: 40, step: 1, v: 4, unit: ' MB' },
      { k: 'half', label: 'Half give up within', min: 4, max: 60, step: 2, v: 14, unit: ' s' },
    ],
    init: () => ({ t: 0, sec: 0, open: [0, 0], played: [0, 0], over: 0 }),
    update(S, dt, P, I) {
      S.t += dt; S.sec += dt * haste(P);
      for (const i of [0, 1]) if (S.sec >= ready(P, i)) { S.open[i] = Math.min(1, S.open[i] + dt * 2.2); S.played[i] += dt; } else { S.open[i] = Math.max(0, S.open[i] - dt * 4); S.played[i] = 0; }
      if (S.sec >= ready(P, 0)) S.over += dt; else S.over = 0;
      if (S.over > 3.6 || I.mouse.clicked || I.pressed.has('Space')) Object.assign(S, { sec: 0, over: 0, open: [0, 0], played: [0, 0] });
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!back) backdrop();
      ctx.drawImage(back, 0, 0, W, H);
      for (const i of [0, 1]) {
        ctx.save(); ctx.translate(i * HALF, 0); ctx.beginPath(); ctx.rect(0, 0, HALF, H); ctx.clip();
        theater(ctx, S, P, i);
        for (const p of people) visitor(ctx, S, P, p, i);
        const n = here(S, P, i), share = n / CROWD;
        ctx.fillStyle = '#fff9ea'; ctx.beginPath(); ctx.roundRect(54, H - 41, 212, 34, 17); ctx.fill();
        ctx.fillStyle = share > 0.6 ? '#bfe8b0' : share > 0.3 ? '#ffdf9a' : '#ffbcae'; ctx.beginPath(); if (n) ctx.roundRect(54, H - 41, Math.max(34, 212 * share), 34, 17); ctx.fill();
        U.text(ctx, S.open[i] > 0.5 ? `${n} of ${CROWD} play` : `${n} of ${CROWD} still wait`, 160, H - 18, INK, 17, 'center');
        ctx.restore();
      }
    },
  });
})();
