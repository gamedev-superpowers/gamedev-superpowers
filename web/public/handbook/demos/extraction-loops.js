// A swamp at night: the robot walks deeper for a fatter bag and has to carry it back to the boat past whatever lives in the reeds.
// The glowing curve in the mud is the average result of turning back at each depth: survival * bag - (1 - survival) * kit.
(() => {
  const { U, define } = window.Demo;
  const { lerp, clamp } = U, W = U.W, H = 384, GROUND = 246, DEEP = 1400, HOME = 96, SPEED = 150; // DEEP: canvas units of swamp
  const KITS = { 'Free kit': { cost: 0, guard: 1, color: '#9fb0a8' }, 'Good kit': { cost: 1000, guard: 0.62, color: '#6fd3cf' }, 'Best kit': { cost: 3000, guard: 0.45, color: '#ffc857' } };
  const FINDS = (() => { const r = U.rng(8), out = []; for (let k = 0; k < 11; k++) { const x = 170 + k * 118 + r() * 30; out.push({ x, worth: Math.round((90 + 520 * (x / DEEP) ** 1.3) / 10) * 10, kind: k % 3 === 2 ? 'chest' : k % 3 ? 'crate' : 'barrel' }); } return out; })();
  // Chance of an attack for each unit walked. It grows with the depth, and the kit lowers it.
  const danger = (x, P) => P.danger * KITS[P.kit].guard * (0.0001 + 0.0017 * clamp(x / DEEP, 0, 1) ** 1.8);
  function risk(from, P) { let sum = 0; const n = 24, h = from / n; for (let k = 0; k < n; k++) sum += danger((k + 0.5) * h, P) * h; return sum; }
  const back = (x, P) => Math.exp(-risk(x, P));
  const worth = (x) => { let sum = 0; for (const f of FINDS) if (f.x <= x) sum += f.worth; return sum; };
  const loss = (P) => KITS[P.kit].cost * (P.insured ? 0.5 : 1);
  const mean = (x, P) => { const p = Math.exp(-2 * risk(x, P)); return p * worth(x) - (1 - p) * loss(P); };
  const coins = (n) => Math.round(n).toLocaleString('en-US');

  let sky = null;
  function backdrop() {
    sky = document.createElement('canvas'); sky.width = W * 2; sky.height = H * 2; const c = sky.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, GROUND + 20); g.addColorStop(0, '#0d2034'); g.addColorStop(0.55, '#1c5058'); g.addColorStop(1, '#5c9a7c'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const m = c.createRadialGradient(388, 92, 10, 388, 92, 150); m.addColorStop(0, 'rgba(240,250,205,.5)'); m.addColorStop(1, 'rgba(240,250,205,0)'); c.fillStyle = m; c.fillRect(0, 0, W, H);
    U.circle(c, 388, 92, 34, '#f4f6d2'); U.circle(c, 378, 84, 7, '#dfe5b8'); U.circle(c, 399, 104, 5, '#dfe5b8'); U.circle(c, 401, 80, 3.5, '#dfe5b8');
    const r = U.rng(2); for (let k = 0; k < 46; k++) U.circle(c, r() * W, r() * 130, 0.6 + r() * 0.9, 'rgba(235,250,230,.7)');
  }
  // one crooked swamp tree with hanging moss
  function tree(ctx, x, base, h, color, lean) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - h * 0.1, base); ctx.quadraticCurveTo(x - h * 0.02, base - h * 0.3, x + lean - 4, base - h); ctx.lineTo(x + lean + 4, base - h); ctx.quadraticCurveTo(x + h * 0.05, base - h * 0.3, x + h * 0.12, base); ctx.fill();
    for (let k = 0; k < 4; k++) { const bx = x + lean + (k - 1.5) * h * 0.17, by = base - h * (0.96 + 0.07 * (k % 2)); ctx.beginPath(); ctx.ellipse(bx, by, h * 0.16, h * 0.085, 0, 0, 7); ctx.fill(); ctx.fillRect(bx - 1.5, by, 2.5, h * (0.16 + 0.07 * ((k * 7) % 3))); ctx.fillRect(bx + 6, by, 2, h * 0.14); }
  }
  function beast(ctx, x, y, rise, bite, t) { // a grinning thing that is mostly mouth
    ctx.save(); ctx.translate(x, y + (1 - rise) * 130); const open = 26 * (1 - bite);
    ctx.fillStyle = '#173f3a'; ctx.beginPath(); ctx.ellipse(0, 0, 76, 62, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#25615a'; ctx.beginPath(); ctx.ellipse(-4, -16 - open, 70, 44, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#4a1326'; ctx.beginPath(); ctx.ellipse(-4, -6, 56, 10 + open, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f6f1d4'; for (let k = -4; k <= 4; k++) { const tx = -4 + k * 11.5, c = Math.sqrt(1 - (k / 5) ** 2) * (10 + open); ctx.beginPath(); ctx.moveTo(tx - 6, -6 - c); ctx.lineTo(tx + 6, -6 - c); ctx.lineTo(tx, 6 - c); ctx.fill(); ctx.beginPath(); ctx.moveTo(tx - 6, -6 + c); ctx.lineTo(tx + 6, -6 + c); ctx.lineTo(tx, -18 + c); ctx.fill(); }
    for (const s of [-1, 1]) { U.circle(ctx, s * 30 - 4, -52 - open, 15, '#25615a'); U.circle(ctx, s * 30 - 4, -54 - open, 10, '#ffe66b'); U.circle(ctx, s * 30 - 4 + Math.sin(t * 9) * 1.5, -53 - open, 4, '#1b1420'); }
    ctx.restore();
  }

  const raid = (S, P) => { S.x = HOME - 30; S.dir = 1; S.bag = 0; S.got = new Set(); S.mode = 'walk'; S.at = 0; S.step = 0; S.raids++; S.plan = S.raids % 3 === 2 ? 1.5 : 1; S.best = peak(P); S.pop.length = 0; };
  const peak = (P) => { let best = 0, top = -1e9; for (const f of FINDS) { const v = mean(f.x, P); if (v > top) { top = v; best = f.x; } } return best; };

  define('extraction-loops', {
    h: H,
    hint: 'Turn back to carry the bag home. Every find is worth more, and the way home gets longer. The curve in the mud shows what turning back at each depth earns on average.',
    play: { controls: 'Space, or tap, to turn back or go on', tap: 'Space' },
    fidelity: 'model', modelNote: 'One swamp with our own prices and dangers. A real raid has other players in it, and they wait where you must pass.',
    params: [
      { k: 'kit', label: 'Take with you', type: 'select', options: ['Free kit', 'Good kit', 'Best kit'], v: 'Good kit' },
      { k: 'danger', label: 'Danger', min: 0.25, max: 4, step: 0.25, v: 1, unit: 'x' },
      { k: 'insured', label: 'Insurance pays half', type: 'bool', v: false },
    ],
    init(P) { const S = { rand: U.rng(21), t: 0, raids: 0, stash: 3000, pop: [], cam: 0, last: 0, results: [] }; raid(S, P); S.x = 300; for (const f of FINDS) if (f.x <= S.x) { S.got.add(f); S.bag += f.worth; } S.cam = 120; return S; },
    update(S, dt, P, I) {
      S.t += dt; S.at += dt; const act = I.pressed.has('Space') || (I.mouse.clicked && !I.pressed.size);
      const key = P.kit + P.danger + P.insured; if (S.key !== key) { S.key = key; S.best = peak(P); S.curve = null; }
      for (const p of S.pop) p.age += dt; while (S.pop.length && S.pop[0].age > 1.1) S.pop.shift();
      if (S.mode === 'walk') {
        if (!I.auto && act) { S.dir = -S.dir; S.turn = 1; }
        if (I.auto && S.dir > 0 && S.x > Math.min(DEEP - 90, S.best * S.plan) + 8) { S.dir = -1; S.turn = 1; }
        if (S.x > DEEP && S.dir > 0) S.dir = -1;
        S.turn = Math.max(0, (S.turn || 0) - dt * 3);
        const go = SPEED * (S.dir < 0 ? 1.25 : 1) * dt; S.x += S.dir * go; S.step += go * 0.11;
        for (const f of FINDS) if (!S.got.has(f) && S.x >= f.x) { S.got.add(f); S.bag += f.worth; S.pop.push({ x: f.x, text: `+${f.worth}`, age: 0 }); }
        if (S.rand() < 1 - Math.exp(-danger(S.x, P) * go)) { S.mode = 'lost'; S.at = 0; }
        else if (S.x <= HOME && S.dir < 0) { S.x = HOME; S.mode = 'home'; S.at = 0; S.last = S.bag; S.stash += S.bag; S.results.push(S.bag); }
      } else if (S.at > (S.mode === 'home' ? 2 : 2.5)) { if (S.mode === 'lost') S.results.push(-loss(P)); if (S.results.length > 9) S.results.shift(); S.stash = Math.max(0, S.stash); raid(S, P); S.cam = -10; }
      if (S.mode === 'lost' && !S.paid && S.at > 0.5) { S.paid = 1; S.last = -loss(P); S.stash = Math.max(0, S.stash - loss(P)); } if (S.mode !== 'lost') S.paid = 0;
      S.cam += (clamp(S.x - 250 + S.dir * 40, -10, DEEP - 440) - S.cam) * Math.min(1, dt * 3.5);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H); if (!sky) backdrop(); ctx.drawImage(sky, 0, 0, W, H); const cam = S.cam, t = S.t, kit = KITS[P.kit];
      for (let layer = 0; layer < 2; layer++) { const f = [0.25, 0.55][layer], gap = [92, 150][layer], first = Math.floor(cam * f / gap) - 1; for (let k = first; k < first + 10; k++) { const r = U.hash(k, layer, 3), x = k * gap + r * 50 - cam * f; if (x > W + 60) break; tree(ctx, x, GROUND + 4, [120, 185][layer] * (0.75 + r * 0.4), ['#2c6a66', '#174547'][layer], (r - 0.5) * 30); } ctx.fillStyle = ['rgba(150,215,180,.16)', 'rgba(140,210,175,.14)'][layer]; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(((k * 230 + t * (9 + layer * 6) - cam * f) % 920 + 920) % 920 - 140, GROUND - 16 - layer * 8, 150, 17, 0, 0, 7); ctx.fill(); } }
      // the deeper, the more eyes
      for (let k = 0; k < 26; k++) { const wx = 230 + k * 48, x = wx - cam; if (x < -20 || x > W + 20 || U.hash(k, 1) > 0.25 + wx / DEEP) continue; const y = GROUND - 30 - U.hash(k, 2) * 62, blink = Math.sin(t * 0.9 + k * 2.1) > 0.9 ? 0.15 : 1, near = clamp(1.3 - Math.abs(wx - S.x) / 260, 0.35, 1); ctx.fillStyle = `rgba(255,214,84,${near})`; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 5.5, y, 3.2, 3.8 * blink, 0, 0, 7); ctx.fill(); } }
      // ground
      ctx.fillStyle = '#12302f'; ctx.fillRect(0, GROUND, W, H - GROUND); ctx.fillStyle = '#3f8360'; ctx.fillRect(0, GROUND - 2, W, 6); ctx.fillStyle = '#255748'; ctx.fillRect(0, GROUND + 4, W, 5);
      if (HOME - cam > -60) { const x = HOME - cam - 24, bob = Math.sin(t * 1.7) * 2.5; ctx.fillStyle = '#4aa3a8'; ctx.fillRect(-20, GROUND - 2, Math.max(0, x + 34), 14); ctx.save(); ctx.translate(x - 26, GROUND - 2 + bob); ctx.fillStyle = '#c9553e'; ctx.beginPath(); ctx.moveTo(-50, -18); ctx.lineTo(46, -18); ctx.quadraticCurveTo(40, 8, 20, 9); ctx.lineTo(-38, 9); ctx.fill(); ctx.fillStyle = '#f1e3b6'; ctx.fillRect(-50, -22, 98, 5); ctx.fillStyle = '#6b4128'; ctx.fillRect(-8, -66, 4, 46); ctx.restore(); U.glow(ctx, x - 32, GROUND - 68 + bob, 62, '#ffd27a', 0.6); U.circle(ctx, x - 32, GROUND - 68 + bob, 6, '#fff0b8'); ctx.fillStyle = '#7d5638'; ctx.fillRect(x + 12, GROUND - 5, 46, 6); }
      for (const f of FINDS) { const x = f.x - cam; if (x < -40 || x > W + 40) continue; if (!S.got.has(f)) { U.glow(ctx, x, GROUND - 16, 34, '#ffd27a', 0.3 + 0.1 * Math.sin(t * 3 + f.x)); U.prop(ctx, f.kind, x, GROUND, 30); } }
      const x = S.x - cam, lost = S.mode === 'lost', jump = S.mode === 'home' ? Math.abs(Math.sin(S.at * 7)) * 12 * Math.max(0, 1 - S.at / 1.6) : 0, eaten = lost && S.at > 0.42, size = 11 + Math.sqrt(S.bag) * 0.42, sag = Math.sin(S.step * 2) * 1.5;
      if (!eaten) {
        U.glow(ctx, x + S.dir * 16, GROUND - 32, 74, '#ffe3a0', 0.42); U.hero(ctx, x, GROUND - jump, { h: 50, color: kit.color, face: S.dir, run: S.mode === 'walk' ? S.step : undefined });
        if (S.bag) { const bx = x - S.dir * (11 + size * 0.5), by = GROUND - 24 - size * 0.3 - jump + sag; ctx.fillStyle = '#6e4526'; ctx.beginPath(); ctx.ellipse(bx, by, size, size * 0.95, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#b57a41'; ctx.beginPath(); ctx.ellipse(bx - 1, by - 2, size * 0.88, size * 0.8, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#6e4526'; ctx.fillRect(bx - 5, by - size - 2, 10, 5); U.circle(ctx, bx, by, size * 0.34, '#ffd65c'); }
      }
      if (lost) { const rise = S.at < 0.35 ? S.at / 0.35 : S.at < 1.5 ? 1 : Math.max(0, 1 - (S.at - 1.5) / 0.6); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, GROUND); ctx.clip(); beast(ctx, x, GROUND - 24, rise, clamp((S.at - 0.3) / 0.14, 0, 1), t); ctx.restore(); }
      ctx.fillStyle = '#1b4a40'; for (let k = Math.floor(cam / 15) - 1, e = k + 46; k < e; k++) { const r = U.hash(k, 9); if (r < 0.45 || k * 15 < 130) continue; const gx = k * 15 - cam * 1, lean = Math.sin(t * 1.4 + k) * 2; ctx.beginPath(); ctx.moveTo(gx - 3, GROUND + 2); ctx.lineTo(gx + lean, GROUND - 8 - r * 18); ctx.lineTo(gx + 3, GROUND + 2); ctx.fill(); }
      for (const p of S.pop) { ctx.globalAlpha = clamp(2 - p.age * 1.9, 0, 1); U.text(ctx, p.text, p.x - cam, GROUND - 74 - p.age * 28, '#ffe08a', 17, 'center'); ctx.globalAlpha = 1; }
      // the two numbers of the bet
      const p = S.mode === 'home' ? 1 : lost ? 0 : back(S.x, P), plate = (px, w, a, b, color) => { ctx.fillStyle = 'rgba(9,24,32,.82)'; ctx.beginPath(); ctx.roundRect(px, 12, w, 50, 12); ctx.fill(); U.text(ctx, a, px + 14, 30, '#b9d3c6', 12); U.text(ctx, b, px + 14, 54, color, 21); };
      plate(12, 136, 'In the bag', lost && S.at > 0.45 ? '0' : coins(S.bag), '#ffe08a'); plate(156, 152, 'Gets home', `${Math.round(p * 100)}%`, p > 0.75 ? '#8ce8a8' : p > 0.5 ? '#ffd06b' : '#ff8f7a'); plate(W - 148, 136, U.phone ? 'Stash' : 'Stash at home', coins(S.stash), '#fff');
      if (S.mode !== 'walk' && S.at > 0.45) { const pop = Math.min(1, (S.at - 0.45) * 5); ctx.save(); ctx.translate(W / 2, 118); ctx.scale(pop, pop); ctx.font = U.font(27, 700); const word = S.mode === 'home' ? `Home with ${coins(S.last)}` : S.last ? `Lost the bag and ${coins(-S.last)}` : 'Lost the bag'; const w = ctx.measureText(word).width * (U.phone ? 1.25 : 1) + 40; ctx.fillStyle = S.mode === 'home' ? '#2f8f63' : '#a8324a'; ctx.beginPath(); ctx.roundRect(-w / 2, -27, w, 46, 14); ctx.fill(); U.text(ctx, word, 0, 5, '#fff', 25, 'center'); ctx.restore(); }
      // average result of turning back at each depth, and where the robot is on it
      if (!S.curve) { S.curve = []; for (let k = 0; k <= 130; k++) S.curve.push(mean(k / 130 * DEEP, P)); S.high = Math.max(400, ...S.curve); S.low = Math.min(-400, ...S.curve); }
      const top = GROUND + 42, bottom = H - 14, X = (d) => 20 + d / DEEP * (W - 40), Y = (v) => lerp(bottom, top, (v - S.low) / (S.high - S.low)), zero = Y(0);
      ctx.strokeStyle = 'rgba(190,230,205,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(20, zero); ctx.lineTo(W - 20, zero); ctx.stroke(); ctx.setLineDash([]);
      for (let pass = 0; pass < 2; pass++) { ctx.save(); ctx.beginPath(); ctx.rect(0, pass ? zero : GROUND, W, pass ? H - zero : zero - GROUND); ctx.clip(); ctx.beginPath(); S.curve.forEach((v, k) => ctx.lineTo(X(k / 130 * DEEP), Y(v))); ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = pass ? 'rgba(255,110,100,.2)' : 'rgba(140,255,180,.2)'; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = pass ? '#ff8f7a' : '#8ce8a8'; ctx.stroke(); ctx.restore(); }
      const bx = X(S.best), by = Y(mean(S.best, P)); ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(bx, by - 5); ctx.lineTo(bx - 6, by - 15); ctx.lineTo(bx + 6, by - 15); ctx.fill();
      const at = clamp(S.x, 0, DEEP); U.circle(ctx, X(at), Y(S.curve[Math.round(at / DEEP * 130)]), 7, kit.color, '#fff');
      U.text(ctx, U.phone ? 'Average if you turn here' : 'Average if you turn back here', 20, GROUND + 27, '#d5ecd9', 12);
    },
  });
})();
