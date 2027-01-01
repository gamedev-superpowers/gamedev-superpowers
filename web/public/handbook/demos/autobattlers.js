// A felt table with wooden toys. You place four of them, then you can only watch. Afterwards the toys stand on blocks as
// high as the damage they did, so the low block names the toy to move. Without that recap the next try is a guess.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 400, TAU = Math.PI * 2, COLS = 8, ROWS = 4, TICK = 0.1;
  const CW = 66, CH = 58, LEFT = (W - COLS * CW) / 2, TOP = 96, cx = (c) => LEFT + (c + 0.5) * CW, cy = (r) => TOP + (r + 0.78) * CH;
  // wait = seconds between hits, reach in tiles
  const KINDS = {
    Guard: { hp: 130, hit: 8, wait: 0.9, reach: 1, color: '#5b8fd9' },
    Hammer: { hp: 95, hit: 17, wait: 1.2, reach: 1, color: '#e0873a' },
    Archer: { hp: 38, hit: 12, wait: 0.8, reach: 4, color: '#58a964' },
    Wizard: { hp: 42, hit: 21, wait: 1.6, reach: 3, color: '#9a6bd0' },
  };
  const NAMES = Object.keys(KINDS), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

  // ---------------------------------------------------------------- the fight: a seed and two boards decide everything
  const unit = (kind, team, c, r) => ({ kind, team, c, r, hp: KINDS[kind].hp, cool: 0.3, done: 0, out: 0, x: cx(c), y: cy(r), swing: 0, hurt: 0, aim: null });
  const begin = (mine, foes, seed) => ({ us: [...mine.map((p, k) => unit(NAMES[k], 0, p.c, p.r)), ...foes.map((p, k) => unit(NAMES[k], 1, p.c, p.r))], t: 0, random: U.rng(seed), hits: [], won: null });
  const far = (a, b) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r));
  function tick(f) {
    f.t += TICK; f.hits.length = 0; const { us } = f;
    for (const u of us) {
      if (u.hp <= 0) continue; u.cool -= TICK; if (u.cool > 1e-9) continue;
      let goal = null, near = 1e9; for (const e of us) if (e.team !== u.team && e.hp > 0) { const d = far(u, e) + Math.hypot(u.c - e.c, u.r - e.r) * 0.01; if (d < near) { near = d; goal = e; } }
      if (!goal) break; const k = KINDS[u.kind];
      if (far(u, goal) <= k.reach) { const deal = Math.min(goal.hp, Math.round(k.hit * (0.8 + f.random() * 0.4))); goal.hp -= deal; u.done += deal; u.cool = k.wait; if (goal.hp <= 0) goal.out = f.t; f.hits.push({ from: u, to: goal, deal }); continue; }
      let best = null, low = Math.hypot(u.c - goal.c, u.r - goal.r);
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) { const c = u.c + dc, r = u.r + dr; if (c < 0 || r < 0 || c >= COLS || r >= ROWS || us.some((o) => o.hp > 0 && o.c === c && o.r === r)) continue; const d = Math.hypot(c - goal.c, r - goal.r); if (d < low - 1e-6) { low = d; best = [c, r]; } }
      if (best) { [u.c, u.r] = best; u.cool = 0.35; } else u.cool = 0.1;
    }
    const left = [0, 0]; for (const u of us) if (u.hp > 0) left[u.team]++;
    if (!left[0] || !left[1] || f.t > 40) f.won = left[0] > 0 && !left[1]; return f;
  }
  function run(mine, foes, seed) { const f = begin(mine, foes, seed); while (f.won === null) tick(f); return f; }
  const weakest = (f) => { let k = 0; for (let j = 1; j < 4; j++) if (f.us[j].done < f.us[k].done) k = j; return k; };
  const score = (f) => (f.won ? 1000 : 0) + f.us.reduce((n, u) => n + (u.team ? -u.hp : u.hp), 0);
  const moved = (mine, k, c, r) => { const next = mine.map((p) => ({ ...p })), other = next.find((p) => p.c === c && p.r === r); if (other) { other.c = next[k].c; other.r = next[k].r; } next[k] = { c, r }; return next; };
  // Every tile for one toy, played through. This is what the demo does when it reads the recap.
  function bestFor(mine, foes, seed, k) { let best = null, top = -1e9; for (let c = 0; c < 4; c++) for (let r = 0; r < ROWS; r++) { if (c === mine[k].c && r === mine[k].r) continue; const s = score(run(moved(mine, k, c, r), foes, seed)); if (s > top) { top = s; best = { k, c, r, win: s > 500 }; } } return best; }
  // A board that loses, with one toy that did least and wins the same fight from another tile.
  function puzzle(random) {
    for (let guard = 0; ; guard++) {
      const spot = (from) => { const list = []; while (list.length < 4) { const p = { c: from + Math.floor(random() * 4), r: Math.floor(random() * ROWS) }; if (!list.some((q) => q.c === p.c && q.r === p.r)) list.push(p); } return list; };
      const mine = spot(0), foes = spot(4), seed = Math.floor(random() * 1e6), f = run(mine, foes, seed); if (guard > 60) return { mine, foes, seed };
      if (f.won || f.t > 9) continue; const fix = bestFor(mine, foes, seed, weakest(f)); if (fix.win) return { mine, foes, seed };
    }
  }

  // ---------------------------------------------------------------- toys
  let table;
  function paintTable() {
    table = document.createElement('canvas'); table.width = W * 2; table.height = H * 2; const g = table.getContext('2d'), r = U.rng(2); g.scale(2, 2);
    g.fillStyle = '#7c4a2c'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(${r() < 0.5 ? '40,18,8' : '230,160,100'},${r() * 0.1})`; g.fillRect(0, y, W, 2); } for (const y of [66, 200, 334]) { g.fillStyle = 'rgba(40,18,8,0.5)'; g.fillRect(0, y, W, 2); }
    const x = LEFT - 16, y = TOP - 16, w = COLS * CW + 32, h = ROWS * CH + 32; g.fillStyle = 'rgba(30,12,6,0.45)'; g.beginPath(); g.roundRect(x + 4, y + 10, w, h, 18); g.fill();
    g.fillStyle = '#eadbb8'; g.beginPath(); g.roundRect(x, y, w, h, 16); g.fill(); g.setLineDash([7, 5]); g.strokeStyle = '#b99a66'; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 6, y + 6, w - 12, h - 12, 11); g.stroke(); g.setLineDash([]);
    for (let c = 0; c < COLS; c++) for (let q = 0; q < ROWS; q++) { const mine = c < 4, a = (c + q) % 2; g.fillStyle = mine ? (a ? '#3f9a8a' : '#4aa896') : (a ? '#c9595a' : '#d66a66'); g.beginPath(); g.roundRect(LEFT + c * CW + 1.5, TOP + q * CH + 1.5, CW - 3, CH - 3, 7); g.fill(); }
    for (let k = 0; k < 5000; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.09)'; g.fillRect(LEFT + r() * COLS * CW, TOP + r() * ROWS * CH, 2.5, 0.8); }
    const lamp = g.createRadialGradient(280, 150, 60, 320, 200, 430); lamp.addColorStop(0, 'rgba(255,225,160,0.25)'); lamp.addColorStop(0.5, 'rgba(0,0,0,0)'); lamp.addColorStop(1, 'rgba(30,8,20,0.6)'); g.fillStyle = lamp; g.fillRect(0, 0, W, H);
  }
  const shade = (ctx, x, w) => { const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, 'rgba(255,240,200,0.4)'); g.addColorStop(0.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,10,40,0.42)'); return g; };
  // A turned wooden figure standing on (0, 0) that looks to the right.
  function toy(ctx, x, y, kind, team, o = {}) {
    const { s = 1, tilt = 0, swing = 0, hurt = 0, lift = 0, alpha = 1 } = o, color = KINDS[kind].color, big = kind === 'Hammer' ? 1.14 : 1, wood = '#f3cfa0';
    ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); ctx.beginPath(); ctx.ellipse(5, 2, 20 * s, 7 * s, 0, 0, TAU); ctx.fillStyle = `rgba(30,12,20,${0.4 - lift * 0.01})`; ctx.fill(); ctx.translate(0, -lift); ctx.scale((team ? -1 : 1) * s * big, s * big); ctx.rotate(tilt + swing * 0.3);
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 6.5, 0, 0, TAU); ctx.fillStyle = team ? '#8f2c3a' : '#1f6a68'; ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -3, 17, 6.5, 0, 0, TAU); ctx.fillStyle = team ? '#e8636a' : '#58cdbb'; ctx.fill();
    if (kind === 'Archer' && !hurt) { ctx.strokeStyle = '#7a4522'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.arc(8, -20, 15, -1.25, 1.25); ctx.stroke(); ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(12.7, -34); ctx.lineTo(12.7 - swing * 9, -20); ctx.lineTo(12.7, -6); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-12, -4); ctx.bezierCurveTo(-13, -18, -8, -22, -6, -29); ctx.lineTo(6, -29); ctx.bezierCurveTo(8, -22, 13, -18, 12, -4); ctx.quadraticCurveTo(0, 1, -12, -4); ctx.fillStyle = hurt ? '#fff6e6' : color; ctx.fill(); ctx.fillStyle = shade(ctx, 0, 13); ctx.fill();
    U.circle(ctx, 0, -36, 10.5, hurt ? '#fff6e6' : wood); U.circle(ctx, 0, -36, 10.5, shade(ctx, 0, 11)); U.circle(ctx, 3, -37, 1.7, '#3a1d22'); U.circle(ctx, 8, -37, 1.5, '#3a1d22');
    if (kind === 'Guard') { ctx.beginPath(); ctx.arc(0, -38, 11, Math.PI, TAU); ctx.fillStyle = '#9fb4c8'; ctx.fill(); ctx.fillRect(-1.5, -54, 3, 7); ctx.save(); ctx.translate(11 + swing * 5, -17); ctx.beginPath(); ctx.moveTo(-9, -11); ctx.lineTo(9, -11); ctx.quadraticCurveTo(9, 6, 0, 13); ctx.quadraticCurveTo(-9, 6, -9, -11); ctx.fillStyle = '#ffe08a'; ctx.fill(); ctx.strokeStyle = '#a5692a'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }
    if (kind === 'Hammer') { ctx.fillStyle = '#7a3b24'; ctx.beginPath(); ctx.arc(2, -33, 8, 0, Math.PI); ctx.fill(); ctx.save(); ctx.translate(9, -18); ctx.rotate(-0.25 + swing * 1.5); ctx.fillStyle = '#8a5a34'; ctx.fillRect(-2, -32, 4, 36); ctx.fillStyle = '#6c7787'; ctx.beginPath(); ctx.roundRect(-11, -40, 22, 13, 3); ctx.fill(); ctx.fillStyle = '#aab6c4'; ctx.fillRect(-11, -40, 22, 4); ctx.restore(); }
    if (kind === 'Archer') { ctx.beginPath(); ctx.moveTo(-12, -40); ctx.quadraticCurveTo(0, -56, 15, -39); ctx.closePath(); ctx.fillStyle = '#3d8549'; ctx.fill(); ctx.strokeStyle = '#ff7c5c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-5, -45); ctx.lineTo(-14, -56); ctx.stroke(); }
    if (kind === 'Wizard') { ctx.beginPath(); ctx.moveTo(-14, -41); ctx.quadraticCurveTo(-3, -49, -5, -66); ctx.quadraticCurveTo(7, -53, 14, -41); ctx.quadraticCurveTo(0, -36, -14, -41); ctx.fillStyle = '#6d43a8'; ctx.fill(); U.circle(ctx, 2, -49, 2.4, '#ffe08a'); ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, -2); ctx.lineTo(15 + swing * 5, -33); ctx.stroke(); U.circle(ctx, 15 + swing * 5, -36, 5 + swing * 3, '#ffd24a'); }
    ctx.restore();
  }
  const GO = [W / 2 - 70, 350, 140, 42];
  function button(ctx, label, live) { const [x, y, w, h] = GO; ctx.beginPath(); ctx.roundRect(x, y + 4, w, h, 12); ctx.fillStyle = live ? '#a13d2a' : '#4a2a1c'; ctx.fill(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fillStyle = live ? '#ff7d4d' : '#6b4630'; ctx.fill(); U.text(ctx, label, x + w / 2, y + 27, live ? '#3a1410' : '#c29f83', 15, 'center'); }
  const place = (S) => { S.mode = 'place'; S.at = 0; S.grab = null; S.fight = begin(S.mine, S.foes, S.seed); S.shots = []; S.step = 0; };

  define('autobattlers', {
    h: H,
    hint: 'Drag your toys on the green half, press Fight, and only watch. The blocks at the end show who did the work. Move the toy on the lowest block and run the same fight again.',
    fidelity: 'model', modelNote: 'These fights are chosen so that moving the toy with the least damage can win them. In a real game a low block can also belong to a shield that did its job.',
    play: { controls: 'drag a toy, then press Fight', tap: 'steer' },
    params: [
      { k: 'recap', label: 'Show the recap', type: 'bool', v: true },
      { k: 'speed', label: 'Fight speed', min: 0.5, max: 4, step: 0.5, v: 1.5, unit: 'x' },
    ],
    init() { const S = { t: 0, random: U.rng(6), tries: 1, plan: null }; Object.assign(S, puzzle(S.random)); place(S); S.at = 0.9; return S; },
    update(S, dt, P, I) {
      S.t += dt; S.at += dt; const m = I.mouse, hit = m.clicked && m.x > GO[0] - 4 && m.x < GO[0] + GO[2] + 4 && m.y > GO[1] - 4, f = S.fight;
      for (const u of f.us) { const x = cx(u.c), y = cy(u.r), k = 1 - Math.exp(-11 * dt * (S.mode === 'fight' ? Math.max(1, P.speed) : 1)); u.x += (x - u.x) * k; u.y += (y - u.y) * k; u.swing = Math.max(0, u.swing - dt * 5); u.hurt = Math.max(0, u.hurt - dt); if (u.hp <= 0) u.fall = Math.min(1, (u.fall || 0) + dt * 4); }
      for (const s of S.shots) s.t += dt; S.shots = S.shots.filter((s) => s.t < 0.75);
      const start = () => { const old = f.us; S.fight = begin(S.mine, S.foes, S.seed); S.fight.us.forEach((u, k) => { u.x = old[k].x; u.y = old[k].y; }); S.mode = 'fight'; S.at = 0; S.step = 0; S.grab = null; S.plan = null; };
      if (S.mode === 'place') {
        if (!I.auto) {
          if (m.clicked && !hit) { let near = 40; for (let k = 0; k < 4; k++) { const d = Math.hypot(m.x - f.us[k].x, m.y - f.us[k].y + 22); if (d < near) { near = d; S.grab = k; } } }
          if (S.grab !== null && S.grab !== undefined) { const u = f.us[S.grab]; u.x = m.x; u.y = m.y + 20; if (!m.down) { S.mine = moved(S.mine, S.grab, clamp(Math.floor((m.x - LEFT) / CW), 0, 3), clamp(Math.floor((m.y + 12 - TOP) / CH), 0, ROWS - 1)); S.mine.forEach((p, k) => { f.us[k].c = p.c; f.us[k].r = p.r; }); S.grab = null; } }
          if (hit || I.pressed.has('Enter')) start();
        } else {
          S.grab = null; if (S.plan) { const p = S.plan, u = f.us[p.k], q = ease((S.at - 0.4) / 0.8); u.x = lerp(cx(S.mine[p.k].c), cx(p.c), q); u.y = lerp(cy(S.mine[p.k].r), cy(p.r), q); S.hand = q; if (S.at > 1.3) { S.mine = moved(S.mine, p.k, p.c, p.r); S.mine.forEach((g, k) => { f.us[k].c = g.c; f.us[k].r = g.r; }); S.plan = null; } }
          else if (S.at > 1.5) start();
        }
      } else if (S.mode === 'fight') {
        if (S.at > 0.25) S.step += dt * P.speed;
        while (S.step >= TICK && f.won === null) { S.step -= TICK; tick(f); for (const h of f.hits) { h.from.swing = 1; h.to.hurt = 0.1; S.shots.push({ kind: h.from.kind, x0: h.from.x, y0: h.from.y - 24, x1: h.to.x, y1: h.to.y - 24, deal: h.deal, t: 0, team: h.from.team }); } }
        if (f.won !== null) { S.mode = 'after'; S.at = 0; }
      } else if (I.auto ? S.at > 3.4 : S.at > 0.5 && (m.clicked || I.pressed.has('Enter'))) {
        if (f.won) { Object.assign(S, puzzle(S.random)); S.tries = 1; S.plan = null; }
        else { S.tries++; S.plan = null; if (I.auto) { const k = Math.floor(S.random() * 4); S.plan = P.recap ? bestFor(S.mine, S.foes, S.seed, weakest(f)) : { k, c: Math.floor(S.random() * 4), r: Math.floor(S.random() * ROWS) }; } }
        place(S);
      }
    },
    draw(ctx, S, P, w, h, I) {
      if (!table) paintTable(); const { t, fight: f, mode, at } = S; ctx.drawImage(table, 0, 0, W, H);
      const held = mode === 'place' ? (I.auto ? (S.plan && at > 0.3 ? S.plan.k : -1) : S.grab ?? -1) : -1;
      if (held >= 0) { const u = f.us[held], c = clamp(Math.floor(u.x / CW - LEFT / CW), 0, 3), r = clamp(Math.floor((u.y - 8 - TOP) / CH), 0, ROWS - 1); ctx.beginPath(); ctx.roundRect(LEFT + c * CW + 3, TOP + r * CH + 3, CW - 6, CH - 6, 7); ctx.fillStyle = 'rgba(255,246,205,0.45)'; ctx.fill(); ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; ctx.stroke(); }
      for (const u of [...f.us].sort((a, b) => (a === f.us[held]) - (b === f.us[held]) || (a.hp > 0) - (b.hp > 0) || a.y - b.y)) {
        const k = f.us.indexOf(u), down = u.fall || 0, up = held === k ? 12 : 0;
        toy(ctx, u.x, u.y, u.kind, u.team, { tilt: -down * 1.45 + (mode === 'place' ? Math.sin(t * 2 + k) * 0.03 : 0), swing: u.swing, hurt: u.hurt > 0 ? 1 : 0, lift: up, alpha: 1 - down * 0.45 });
        if (u.hp > 0 && mode !== 'place') { const full = u.hp / KINDS[u.kind].hp; ctx.fillStyle = '#2c1420'; ctx.fillRect(u.x - 17, u.y + 5, 34, 6); ctx.fillStyle = u.team ? '#ffb1a0' : '#b6ffcb'; ctx.fillRect(u.x - 16, u.y + 6, 32 * full, 4); }
      }
      for (const s of S.shots) {
        const q = s.t / 0.16; if (q < 1 && (s.kind === 'Archer' || s.kind === 'Wizard')) { const x = lerp(s.x0, s.x1, q), y = lerp(s.y0, s.y1, q) - Math.sin(q * Math.PI) * 14, a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0); if (s.kind === 'Wizard') { U.circle(ctx, x, y, 10, 'rgba(255,210,74,0.4)'); U.circle(ctx, x, y, 6, '#ffe88a'); } else { ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * 16, y - Math.sin(a) * 16); ctx.lineTo(x, y); ctx.stroke(); } }
        else { ctx.globalAlpha = clamp((0.75 - s.t) * 3, 0, 1); if (s.t < 0.3) { ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3; for (let k = 0; k < 6; k++) { const a = k * 1.047 + s.deal, d = 6 + s.t * 50; ctx.beginPath(); ctx.moveTo(s.x1 + Math.cos(a) * d, s.y1 + Math.sin(a) * d); ctx.lineTo(s.x1 + Math.cos(a) * (d + 6), s.y1 + Math.sin(a) * (d + 6)); ctx.stroke(); } } ctx.strokeStyle = '#3a1420'; ctx.lineWidth = 3.5; ctx.font = U.font(15, 700); ctx.textAlign = 'center'; const y = s.y1 - 22 - s.t * 34; ctx.strokeText(String(s.deal), s.x1, y); ctx.fillStyle = s.team ? '#ffc0b2' : '#fff3c4'; ctx.fillText(String(s.deal), s.x1, y); ctx.globalAlpha = 1; }
      }
      const after = mode === 'after' ? ease(at / 0.4) : 0;
      if (after && P.recap) {
        ctx.fillStyle = `rgba(36,14,26,${0.74 * after})`; ctx.fillRect(0, 0, W, H); const most = Math.max(1, ...f.us.slice(0, 4).map((u) => u.done)), low = weakest(f), base = 312;
        for (let k = 0; k < 4; k++) {
          const u = f.us[k], x = 128 + k * 128, rise = ease((at - 0.25) / 0.6), tall = (10 + 138 * u.done / most) * rise, y = base - tall, bad = k === low, tone = bad ? '#d9534f' : KINDS[u.kind].color;
          ctx.beginPath(); ctx.ellipse(x + 8, base + 4, 54, 11, 0, 0, TAU); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.fillStyle = tone; ctx.beginPath(); ctx.roundRect(x - 43, y, 86, tall + 6, 5); ctx.fill(); ctx.fillStyle = shade(ctx, x, 46); ctx.fill(); ctx.fillStyle = 'rgba(255,245,215,0.45)'; ctx.fillRect(x - 43, y, 86, 5);
          if (tall > 34) U.text(ctx, String(Math.round(u.done * rise)), x, y + 31, '#fff8e4', 21, 'center'); else U.text(ctx, String(Math.round(u.done * rise)), x + 32, y - 8, '#fff8e4', 19, 'center');
          const hop = bad && at > 1 ? 0 : f.won ? Math.abs(Math.sin(t * 5 + k)) * 7 : 0; toy(ctx, x - (tall > 34 ? 0 : 10), y + 3, u.kind, 0, { s: 1.15, lift: hop, tilt: bad && at > 1 ? Math.sin(t * 7) * 0.06 : 0 });
          U.text(ctx, u.hp > 0 ? 'Still up' : `Out at ${u.out.toFixed(1)} s`, x, base + 27, bad ? '#ffb3a8' : '#f0d9c0', 13, 'center');
          if (bad && at > 1 && !f.won) { const ay = y - 92 + Math.sin(t * 6) * 4; ctx.beginPath(); const ax = tall > 34 ? x : x - 10; ctx.moveTo(ax - 14, ay); ctx.lineTo(ax + 14, ay); ctx.lineTo(ax, ay + 17); ctx.closePath(); ctx.fillStyle = '#ffdf6b'; ctx.fill(); }
        }
      }
      const line = mode === 'place' ? `Try ${S.tries}` : mode === 'fight' ? 'Hands off' : f.won ? 'You won' : 'You lost'; ctx.font = U.font(20, 700); const wide = ctx.measureText(line).width + 52;
      ctx.beginPath(); ctx.roundRect(W / 2 - wide / 2, 20, wide, 38, 19); ctx.fillStyle = mode === 'after' ? (f.won ? '#4aa896' : '#c9484a') : '#f4e4bf'; ctx.fill(); U.text(ctx, line, W / 2, 46, mode === 'after' ? '#fff8e4' : '#5a2c20', 19, 'center'); if (after && P.recap) U.text(ctx, 'Damage done', W / 2, 78, '#f0d9c0', 13, 'center');
      button(ctx, mode === 'after' ? (f.won ? 'Next fight' : 'Try again') : 'Fight', mode !== 'fight');
    },
  });
})();
