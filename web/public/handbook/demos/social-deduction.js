// A winter camp at night. Some of the villagers around the fire are wolves in hoods. Everybody points at who they say they
// saw, the wolves point too, and the vote follows the pointing. How much people see decides which side usually wins.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 400, TAU = Math.PI * 2, CX = 320, CY = 226, RX = 236, RY = 100;
  const HOODS = ['#e5533d', '#3f8fd8', '#f0b429', '#4fae6a', '#e88bb5', '#8f6fd6', '#35b5b0', '#f08a3c', '#b9c4cf', '#a8744a'];
  const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  // ---------------------------------------------------------------- rules. A player is {wolf, out: 0 | 'bitten' | 'voted'}
  const pick = (list, random) => list[Math.floor(random() * list.length)];
  const alive = (g) => { const out = []; for (let k = 0; k < g.length; k++) if (!g[k].out) out.push(k); return out; };
  function setup(players, wolves, random) { const g = Array.from({ length: players }, () => ({ wolf: false, out: 0 })); let left = wolves; while (left) { const p = pick(g, random); if (!p.wolf) { p.wolf = true; left--; } } return g; }
  const winner = (g) => { const a = alive(g), w = a.filter((k) => g[k].wolf).length; return !w ? 'camp' : w * 2 >= a.length ? 'wolf' : null; };
  const bite = (g, random) => { const k = pick(alive(g).filter((p) => !g[p].wolf), random); g[k].out = 'bitten'; return k; };
  // A villager notices a wolf with the chance `sight`. Wolves make up a sighting just as often, or silence would give them away.
  function claims(g, sight, random) {
    const a = alive(g), wolves = a.filter((k) => g[k].wolf), crew = a.filter((k) => !g[k].wolf), say = new Array(g.length).fill(-1);
    for (const k of a) if (random() < sight) say[k] = g[k].wolf ? pick(crew, random) : pick(wolves, random);
    return say;
  }
  // You trust your own eyes. Who saw nothing follows one of the others at random, or guesses when nobody speaks.
  function votes(g, say, random) {
    const a = alive(g), vote = new Array(g.length).fill(-1), spoken = a.filter((k) => say[k] >= 0);
    for (const k of a) { const heard = spoken.filter((q) => say[q] !== k && !(g[k].wolf && g[say[q]].wolf)); vote[k] = say[k] >= 0 ? say[k] : heard.length ? say[pick(heard, random)] : pick(a.filter((q) => q !== k), random); }
    return vote;
  }
  function verdict(g, vote, random) { const n = new Array(g.length).fill(0); for (const v of vote) if (v >= 0) n[v]++; const top = Math.max(...n); return pick(n.map((v, k) => (v === top ? k : -1)).filter((k) => k >= 0), random); }
  function whole(players, wolves, sight, random) {
    const g = setup(players, wolves, random);
    for (;;) { bite(g, random); let w = winner(g); if (w) return w; g[verdict(g, votes(g, claims(g, sight, random), random), random)].out = 'voted'; w = winner(g); if (w) return w; }
  }

  // ---------------------------------------------------------------- the camp
  let back, backPixels;
  function paintBack() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2; const g = back.getContext('2d'), random = U.rng(4); g.scale(2, 2);
    const sky = g.createLinearGradient(0, 0, 0, 150); sky.addColorStop(0, '#111a3f'); sky.addColorStop(1, '#3b4a86'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 90; k++) U.circle(g, random() * W, random() * 110, 0.4 + random() * 1, `rgba(255,250,225,${0.3 + random() * 0.6})`);
    const halo = g.createRadialGradient(540, 74, 10, 540, 74, 90); halo.addColorStop(0, 'rgba(240,235,200,0.4)'); halo.addColorStop(1, 'rgba(240,235,200,0)'); g.fillStyle = halo; g.fillRect(440, 0, 200, 180);
    U.circle(g, 540, 74, 23, '#f7efcf'); U.circle(g, 533, 69, 4, '#e2d6b0'); U.circle(g, 547, 82, 5.5, '#e2d6b0');
    for (const [base, size, color, n, snow] of [[128, 50, '#33427a', 26, '#5a6ba3'], [146, 78, '#1f2b59', 17, '#8294c4']]) for (let k = 0; k < n; k++) {
      const x = (k + random() * 0.7) * W / (n - 1) - 10, h = size * (0.7 + random() * 0.6);
      for (let j = 0; j < 4; j++) { const y = base - h * (j * 0.22), w = h * 0.3 * (1 - j * 0.2), top = y - h * 0.42; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x, top); g.lineTo(x + w, y); g.closePath(); g.fillStyle = color; g.fill(); g.beginPath(); g.moveTo(x - w * 0.5, lerp(top, y, 0.5)); g.lineTo(x, top); g.lineTo(x + w * 0.3, lerp(top, y, 0.3)); g.lineTo(x, lerp(top, y, 0.42)); g.closePath(); g.fillStyle = snow; g.fill(); }
    }
    const snow = g.createLinearGradient(0, 130, 0, H); snow.addColorStop(0, '#6f83bd'); snow.addColorStop(1, '#2a3768'); g.fillStyle = snow; g.beginPath(); g.moveTo(0, 142); g.quadraticCurveTo(160, 124, 330, 138); g.quadraticCurveTo(500, 150, 640, 130); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let k = 0; k < 70; k++) { g.beginPath(); g.ellipse(random() * W, 160 + random() * 240, 8 + random() * 26, 1.5, 0, 0, TAU); g.fillStyle = `rgba(190,205,245,${random() * 0.16})`; g.fill(); }
  }
  const seat = (k, n) => { const a = Math.PI / 2 + k / n * TAU; return { x: CX + Math.cos(a) * RX, y: CY + Math.sin(a) * RY + 20, s: 0.94 + Math.sin(a) * 0.14 }; };

  // A hooded villager. look = where the eyes go, up = hood thrown back, which shows the ears.
  function person(ctx, x, y, s, color, o) {
    const { t, k, look = [0, 0], up = 0, ghost = false, glow = 0 } = o; ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const bob = Math.sin(t * 2.2 + k * 1.7) * 1.2;
    if (!ghost) { const dx = x - CX, dy = y - CY - 20, d = Math.hypot(dx, dy * 2) || 1; ctx.save(); ctx.transform(1, 0, dx / d * 1.1, 0.5 * (dy / d + 0.25), 0, 0); ctx.beginPath(); ctx.ellipse(0, 26, 22, 40, 0, 0, TAU); ctx.fillStyle = 'rgba(14,20,52,0.4)'; ctx.fill(); ctx.restore(); ctx.beginPath(); ctx.ellipse(0, 2, 24, 8, 0, 0, TAU); ctx.fillStyle = 'rgba(14,20,52,0.5)'; ctx.fill(); }
    ctx.translate(0, bob * 0.5);
    if (up) for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 5, -58); ctx.lineTo(d * (13 + 4 * up), -60 - 24 * up); ctx.lineTo(d * 20, -48); ctx.closePath(); ctx.fillStyle = '#58607c'; ctx.fill(); ctx.beginPath(); ctx.moveTo(d * 9, -58); ctx.lineTo(d * (13 + 3 * up), -60 - 15 * up); ctx.lineTo(d * 17, -51); ctx.closePath(); ctx.fillStyle = '#e59aa6'; ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(-25, 2); ctx.quadraticCurveTo(-25, -34, -13, -42); ctx.lineTo(13, -42); ctx.quadraticCurveTo(25, -34, 25, 2); ctx.quadraticCurveTo(0, 10, -25, 2); ctx.fillStyle = color; ctx.fill();
    const fold = ctx.createLinearGradient(-25, 0, 25, 0), warm = x < CX ? 1 : 0; fold.addColorStop(warm ? 1 : 0, `rgba(255,214,130,${0.42 + glow * 0.1})`); fold.addColorStop(0.5, 'rgba(0,0,0,0)'); fold.addColorStop(warm ? 0 : 1, 'rgba(18,16,58,0.45)'); ctx.fillStyle = fold; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-22, -42); ctx.quadraticCurveTo(-25, -70, up ? 0 : 3, up ? -66 : -76); ctx.quadraticCurveTo(25, -70, 22, -42); ctx.quadraticCurveTo(0, -26, -22, -42); ctx.fillStyle = up ? '#6d7694' : color; ctx.fill(); ctx.fillStyle = fold; ctx.fill();
    ctx.beginPath(); ctx.ellipse(look[0] * 2, -47, 15, 14, 0, 0, TAU); ctx.fillStyle = up ? '#a9b2cc' : '#ffe0bd'; ctx.fill();
    const ex = look[0] * 5, ey = -48 + look[1] * 3, blink = Math.sin(t * 1.1 + k * 2.3) > 0.985 ? 0.15 : 1;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(ex + d * 5.5, ey, 2.6 + up * 1.2, (3.5 + up) * blink, 0, 0, TAU); ctx.fillStyle = up ? '#ffdd3c' : '#2a1a35'; ctx.fill(); if (up) U.circle(ctx, ex + d * 5.5, ey, 1.4, '#2a1a35'); }
    if (up) { ctx.beginPath(); ctx.ellipse(ex, -40, 6, 4.5, 0, 0, TAU); ctx.fillStyle = '#dfe4f2'; ctx.fill(); ctx.beginPath(); ctx.ellipse(ex, -42.5, 2.6, 1.9, 0, 0, TAU); ctx.fillStyle = '#2a1a35'; ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(ex, -41, 2.6, 0.15, Math.PI - 0.15); ctx.strokeStyle = '#8a4b4b'; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.restore();
  }
  function fire(ctx, t, size) {
    for (const [a, c] of [[0.35, '#6b3f2a'], [-0.35, '#88512f']]) { ctx.save(); ctx.translate(CX, CY + 24); ctx.rotate(a); ctx.beginPath(); ctx.roundRect(-30, -5, 60, 10, 5); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }
    for (const [w, h, c, f] of [[25, 62, '#f2542d', 1], [18, 46, '#ff9a2e', 1.4], [10, 28, '#ffe27a', 1.9]]) { const s = Math.sin(t * 9 * f) * 4, hh = h * size * (1 + 0.08 * Math.sin(t * 13 * f + 1)); ctx.beginPath(); ctx.moveTo(CX - w, CY + 18); ctx.bezierCurveTo(CX - w * 1.1, CY + 18 - hh * 0.5, CX - w * 0.1 + s, CY + 18 - hh * 0.6, CX + s, CY + 18 - hh); ctx.bezierCurveTo(CX + w * 0.3 + s * 0.4, CY + 18 - hh * 0.6, CX + w * 1.1, CY + 18 - hh * 0.5, CX + w, CY + 18); ctx.quadraticCurveTo(CX, CY + 30, CX - w, CY + 18); ctx.fillStyle = c; ctx.fill(); }
    for (let k = 0; k < 7; k++) { const u = (t * 0.5 + k / 7) % 1; U.circle(ctx, CX + Math.sin(k * 5 + u * 5) * 16, CY - 20 - u * 90, 1.6 * (1 - u) + 0.4, `rgba(255,190,90,${1 - u})`); }
  }

  const LONG = { night: 1.15, claim: 2.5, vote: 1.5, reveal: 1.6, end: 2.4 };
  const go = (S, mode) => { S.mode = mode; S.at = 0; };
  const key = (P) => `${P.players}/${P.wolves}/${P.sight}`;
  function fresh(S, P) { S.g = setup(P.players, Math.min(P.wolves, P.players > 4 ? 2 : 1), S.random); S.say = S.g.map(() => -1); S.vote = S.g.map(() => -1); S.gone = S.g.map(() => 0); S.show = S.g.map(() => 0); S.out = -1; S.won = null; S.bitten = -1; go(S, 'night'); }

  define('social-deduction', {
    h: H,
    hint: 'Two villagers are wolves in hoods, and a wolf points at somebody innocent. Tap the one you want to vote out. Then change how much people see, and watch which side wins most of a thousand games.',
    play: { controls: 'tap a villager to vote them out', tap: 'steer' },
    fidelity: 'model', modelNote: 'Real players argue, bluff and read faces. Here a villager who saw the wolf always says so, a wolf invents a sighting just as often, and everybody else follows one of the speakers.',
    params: [
      { k: 'sight', label: 'Chance to see the wolf', min: 0, max: 0.4, step: 0.05, v: 0.2, unit: '' },
      { k: 'players', label: 'Villagers', min: 4, max: 10, step: 1, v: 8, unit: '' },
      { k: 'wolves', label: 'Wolves', min: 1, max: 2, step: 1, v: 2, unit: '' },
    ],
    init(P) { const S = { t: 0, random: U.rng(14), lab: U.rng(3), key: key(P), runs: 0, wins: 0, bar: 0.5 }; fresh(S, P); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.at += dt; const g = S.g, mine = !I.auto;
      if (S.key !== key(P)) { const size = S.g.length !== P.players || S.g.filter((p) => p.wolf).length !== Math.min(P.wolves, P.players > 4 ? 2 : 1); S.key = key(P); S.runs = S.wins = 0; if (size) { fresh(S, P); return; } if (S.mode === 'claim') { S.say = claims(g, P.sight, S.random); S.at = 0; } }
      for (let k = 0; k < 20 && S.runs < 1000; k++) { S.runs++; S.wins += whole(P.players, Math.min(P.wolves, P.players > 4 ? 2 : 1), P.sight, S.lab) === 'camp'; }
      S.bar += (S.wins / S.runs - S.bar) * (1 - Math.exp(-5 * dt));
      g.forEach((p, k) => { S.gone[k] = clamp(S.gone[k] + (p.out ? dt * 1.6 : -1), 0, 1); S.show[k] = clamp(S.show[k] + (p.wolf && (S.out === k || S.won) && (S.mode === 'reveal' || S.mode === 'end') ? dt * 4 : -dt * 4), 0, 1); });
      const next = () => { S.won = winner(g); if (S.won) go(S, 'end'); return S.won; };
      if (S.mode === 'night') {
        if (S.at > 0.5 && S.bitten < 0) S.bitten = bite(g, S.random);
        if (S.at > LONG.night && !next()) { S.say = claims(g, P.sight, S.random); S.vote = g.map(() => -1); go(S, 'claim'); }
      } else if (S.mode === 'claim') {
        let choice = -1;
        if (mine && I.mouse.clicked) { let near = 48; g.forEach((p, k) => { if (p.out) return; const q = seat(k, g.length), d = Math.hypot(I.mouse.x - q.x, (I.mouse.y - q.y + 32) * 0.8); if (d < near) { near = d; choice = k; } }); }
        if (choice >= 0) { S.vote = g.map((p, k) => (p.out || k === choice ? -1 : choice)); S.out = choice; go(S, 'vote'); }
        else if (!mine && S.at > LONG.claim) { S.vote = votes(g, S.say, S.random); S.out = verdict(g, S.vote, S.random); go(S, 'vote'); }
      } else if (S.mode === 'vote') { if (S.at > LONG.vote) { go(S, 'reveal'); } }
      else if (S.mode === 'reveal') { if (S.at > 0.9 && !g[S.out].out) g[S.out].out = 'voted'; if (S.at > LONG.reveal && !next()) { S.out = S.bitten = -1; go(S, 'night'); } }
      else if (S.at > LONG.end) fresh(S, P);
    },
    draw(ctx, S, P, w, h, I) {
      if (!back || backPixels !== 2) { paintBack(); backPixels = 2; }
      const { g, t, mode, at } = S, n = g.length, dark = mode === 'night' ? Math.sin(clamp(at / LONG.night, 0, 1) * Math.PI) : 0;
      ctx.drawImage(back, 0, 0, W, H);
      const r = 300 * (1 - dark * 0.6) * (1 + 0.02 * Math.sin(t * 11)); ctx.save(); ctx.translate(CX, CY + 20); ctx.scale(1, 0.5); const light = ctx.createRadialGradient(0, 0, 10, 0, 0, r); light.addColorStop(0, 'rgba(255,196,96,0.95)'); light.addColorStop(0.45, 'rgba(255,140,70,0.45)'); light.addColorStop(1, 'rgba(255,120,70,0)'); ctx.fillStyle = light; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.restore();

      const seats = g.map((_, k) => seat(k, n)), order = g.map((_, k) => k).sort((a, b) => seats[a].y - seats[b].y), votesFor = (k) => S.vote.filter((v) => v === k).length;
      const hover = mode === 'claim' && !I.auto && I.mouse.inside ? order.filter((k) => !g[k].out && Math.hypot(I.mouse.x - seats[k].x, (I.mouse.y - seats[k].y + 32) * 0.8) < 48).pop() : -1;
      let lit = false;
      for (const k of order) {
        const q = seats[k]; if (!lit && q.y > CY + 24) { fire(ctx, t, 1 - dark * 0.55); lit = true; }
        const points = mode === 'claim' || mode === 'vote' ? (mode === 'claim' ? S.say[k] : S.vote[k]) : -1, aim = points >= 0 ? seats[points] : { x: CX, y: CY + 20 }, d = Math.hypot(aim.x - q.x, aim.y - q.y) || 1, look = [(aim.x - q.x) / d, (aim.y - q.y) / d];
        const gone = ease(S.gone[k]);
        if (gone < 1) { const hop = mode === 'vote' && S.out === k ? Math.abs(Math.sin(t * 12)) * 3 : 0; ctx.globalAlpha = 1 - gone; if (hover === k || (S.out === k && mode !== 'claim')) { ctx.strokeStyle = '#fff3c9'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(q.x, q.y + 2, 33 * q.s, 12 * q.s, 0, 0, TAU); ctx.stroke(); } person(ctx, q.x + (g[k].out === 'voted' ? (q.x - CX) * gone * 0.4 : 0), q.y - hop, q.s, HOODS[k], { t, k, look, up: S.show[k] }); ctx.globalAlpha = 1; }
        if (gone > 0) { ctx.globalAlpha = 0.34 * gone; person(ctx, q.x, q.y - 12 * gone - Math.sin(t * 1.4 + k) * 4, q.s * 0.9, '#cfe0ff', { t, k, look, ghost: true }); ctx.globalAlpha = 1; }
      }
      if (!lit) fire(ctx, t, 1 - dark * 0.55);

      // what people say they saw: an arc in the color of the speaker that lands on the accused
      if (mode === 'claim' || mode === 'vote') {
        const list = mode === 'claim' ? S.say : S.vote;
        list.forEach((to, k) => {
          if (to < 0 || to === k) return; const u = ease((at - (mode === 'claim' ? 0.1 + k * 0.1 : k * 0.05)) / 0.5); if (u <= 0) return;
          const a = seats[k], b = seats[to], spread = (k - n / 2) * 3, x0 = a.x, y0 = a.y - 76 * a.s, x1 = b.x + spread, y1 = b.y - 84 * b.s, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 26 - Math.abs(x0 - x1) * 0.08, at2 = (v) => [(1 - v) ** 2 * x0 + 2 * v * (1 - v) * mx + v * v * x1, (1 - v) ** 2 * y0 + 2 * v * (1 - v) * my + v * v * y1];
          for (const [color, wide] of [['rgba(15,18,48,0.65)', 7], [HOODS[k], 4]]) { ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); for (let j = 1; j <= 14; j++) ctx.lineTo(...at2(u * j / 14)); ctx.stroke(); }
          const [ex, ey] = at2(u), [px, py] = at2(Math.max(0, u - 0.06)), l = Math.hypot(ex - px, ey - py) || 1, c = (ex - px) / l, d = (ey - py) / l;
          ctx.beginPath(); ctx.moveTo(ex + c * 9, ey + d * 9); ctx.lineTo(ex - c * 6 - d * 9, ey - d * 6 + c * 9); ctx.lineTo(ex - c * 6 + d * 9, ey - d * 6 - c * 9); ctx.closePath(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(15,18,48,0.65)'; ctx.stroke(); ctx.fillStyle = HOODS[k]; ctx.fill();
        });
        if (mode === 'claim' && at > 0.4) g.forEach((p, k) => { if (p.out || S.say[k] >= 0) return; const q = seats[k], y = q.y - 92 * q.s; U.circle(ctx, q.x + 20, y + 8, 10, 'rgba(238,243,255,0.9)'); U.text(ctx, '?', q.x + 20, y + 13, '#3b4a86', 14, 'center'); });
        if (mode === 'vote' && at > 0.5) g.forEach((p, k) => { const v = votesFor(k); if (!v) return; const q = seats[k]; U.circle(ctx, q.x, q.y - 88 * q.s, 13, k === S.out ? '#ff5a4e' : '#fff3c9'); U.text(ctx, String(v), q.x, q.y - 88 * q.s + 5, k === S.out ? '#fff' : '#3b2a35', 15, 'center'); });
      }
      if (dark > 0) { ctx.fillStyle = `rgba(8,10,34,${0.62 * dark})`; ctx.fillRect(0, 0, W, H); for (const k of order) if (g[k].wolf && !g[k].out) { const q = seats[k]; for (const d of [-1, 1]) { ctx.globalAlpha = dark; U.circle(ctx, CX + d * 8 + Math.sin(t) * 220, 112, 3.4, '#ffdd3c'); ctx.globalAlpha = 1; } } }

      const wolf = S.out >= 0 && g[S.out].wolf, line = mode === 'night' ? 'Night' : mode === 'claim' ? (I.auto ? 'Who did they see?' : 'Tap who is lying') : mode === 'vote' ? 'The vote' : mode === 'reveal' ? (wolf ? 'It was a wolf' : 'Innocent') : S.won === 'camp' ? 'The camp wins' : 'The wolf wins';
      ctx.font = U.font(18, 700); const wide = ctx.measureText(line).width + 40; ctx.beginPath(); ctx.roundRect(CX - wide / 2, 10, wide, 32, 16); ctx.fillStyle = 'rgba(14,18,48,0.78)'; ctx.fill();
      U.text(ctx, line, CX, 32, mode === 'reveal' ? (wolf ? '#9ff0b0' : '#ff9d92') : mode === 'end' ? (S.won === 'camp' ? '#9ff0b0' : '#ff9d92') : '#fff3c9', 17, 'center');

      const x = 24, y = H - 32, wd = W - 48, cut = x + wd * clamp(S.bar, 0.02, 0.98), pct = Math.round(S.wins / S.runs * 100);
      ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, wd, 22, 11); ctx.clip(); ctx.fillStyle = '#4fae6a'; ctx.fillRect(x, y, cut - x, 22); ctx.fillStyle = '#c8453b'; ctx.fillRect(cut, y, x + wd - cut, 22); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, wd, 7); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(CX - 1, y - 4, 2, 30); ctx.fillStyle = '#fff3c9'; ctx.fillRect(cut - 2, y - 2, 4, 26);
      U.text(ctx, `Camp wins ${pct}%`, x + 12, y + 16, '#fff', 13); U.text(ctx, `Wolves win ${100 - pct}%`, x + wd - 12, y + 16, '#fff', 13, 'right');
    },
  });
})();
