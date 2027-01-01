// A robot goes down a ten room dungeon until it dies, and every run leaves a stone on the hill.
// What survives a death is switched between nothing, new kinds of reward and raw power, and two flags show how far good and bad picks get.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 400, ROOMS = 10, FLOOR = 216, PAPER = '#fff3d6', DARK = '#221b3a';
  // tag: what a reward belongs with. needs: it does little until something with that tag is held.
  const REWARDS = [
    { id: 'blade', name: 'Blade', does: '+4 hit', tag: 'hit', color: '#8fc1e8', get: (b) => { b.hit += 4; } },
    { id: 'heart', name: 'Heart', does: '+22 health', tag: 'life', color: '#f08a9a', get: (b) => { b.max += 22; b.hp += 22; } },
    { id: 'shield', name: 'Shield', does: 'Blocks 2', tag: 'block', color: '#9db4c4', get: (b) => { b.block += 2; } },
    { id: 'ember', name: 'Ember', does: '+1 burn', tag: 'fire', color: '#ff9a52', get: (b) => { b.burn += 1; } },
    { id: 'echo', name: 'Echo', does: 'Hits once more', tag: 'hit', color: '#b79cf0', get: (b) => { b.times += 1; } },
    { id: 'oil', name: 'Oil', does: 'Burn ×2', tag: 'fire', needs: 'burn', color: '#d98a3c', get: (b) => { b.oil *= 2; } },
    { id: 'thorns', name: 'Thorns', does: 'Blocks hit back', tag: 'block', needs: 'block', color: '#7dbb6e', get: (b) => { b.thorns += 2; } },
    { id: 'fang', name: 'Fang', does: 'Hits heal 2', tag: 'hit', color: '#e0607a', get: (b) => { b.fang += 2; } },
    { id: 'bellows', name: 'Bellows', does: '+2 burn', tag: 'fire', color: '#ffc14d', get: (b) => { b.burn += 2; } },
  ];
  const START = 5, MODES = ['Nothing', 'New options', 'Raw power'];
  const foeOf = (room) => { const boss = room % 5 === 0; return { boss, max: Math.round(20 * 1.33 ** (room - 1) * (boss ? 1.5 : 1)), bite: Math.round(4 + room * 1.5 + (boss ? 3 : 0)) }; };
  // Everything a run starts with. Runs already lost are the only thing that can change it.
  function newBody(mode, lost) { const kept = mode === 'Raw power' ? lost : 0; return { hit: 6 + kept * 2.5, max: 60 + kept * 14, hp: 60 + kept * 14, block: 0, burn: 0, oil: 1, times: 1, thorns: 0, fang: 0, held: [] }; }
  const poolOf = (mode, lost) => REWARDS.slice(0, mode === 'New options' ? Math.min(REWARDS.length, START + lost) : START);
  // One exchange of blows. Burn piles up on the foe and bites once each round.
  function round(b, f) {
    f.fire = (f.fire || 0) + b.burn; f.hp -= b.hit * b.times + f.fire * b.oil; b.hp = Math.min(b.max, b.hp + b.fang * b.times);
    if (f.hp > 0) { b.hp -= Math.max(1, f.bite - b.block); f.hp -= b.thorns * b.block; }
  }
  function fight(b, room) { const f = foeOf(room); f.hp = f.max; for (let n = 0; n < 60 && f.hp > 0 && b.hp > 0; n++) round(b, f); return b.hp > 0; }
  const rest = (b) => { b.hp = Math.min(b.max, b.hp + b.max * 0.3); };
  const take = (b, c) => { c.get(b); b.held.push(c); };
  const reachOf = (b, room) => { const c = { ...b }; let n = room; while (n <= ROOMS && fight(c, n)) { rest(c); n++; } return n + Math.max(0, c.hp) / 1000; };
  const clicks = (b, c) => b.held.some((h) => h.tag === c.tag) && (!c.needs || b[c.needs] > 0);
  function offer(b, pool, r) { // the first of the three fits something already held, when there is one
    const left = pool.slice(), pull = (from) => { const c = from[Math.floor(r() * from.length)]; left.splice(left.indexOf(c), 1); return c; };
    const fits = left.filter((c) => clicks(b, c)); const out = [pull(fits.length ? fits : left)]; while (out.length < 3) out.push(pull(left)); return out;
  }
  // The pick that carries this body furthest (or least far), looking a little past the next room.
  function judge(b, cards, room, sign) { let best = 0, top = -Infinity; cards.forEach((c, k) => { const copy = { ...b, held: b.held.slice() }; take(copy, c); const v = sign * (reachOf(copy, room) + (c.needs && !b[c.needs] ? -1 : 0) + (copy.hit * copy.times + copy.burn * copy.oil * 4 + copy.block * 2) / 400); if (v > top) { top = v; best = k; } }); return best; }
  function whole(mode, lost, r, sign) { const b = newBody(mode, lost), pool = poolOf(mode, lost); for (let room = 1; room <= ROOMS; room++) { if (!fight(b, room)) return room - 1; rest(b); if (room < ROOMS) { const cards = offer(b, pool, r); take(b, cards[judge(b, cards, room + 1, sign)]); } } return ROOMS; }
  const average = (mode, lost, sign) => { const r = U.rng(40 + lost); let sum = 0; for (let n = 0; n < 24; n++) sum += whole(mode, lost, r, sign); return sum / 24; };

  function begin(S) {
    const lost = S.stones.length + S.gone;
    Object.assign(S, { lost, body: newBody(S.mode, lost), pool: poolOf(S.mode, lost), room: 1, phase: 'walk', clock: 0, cards: null, good: average(S.mode, lost, 1), bad: average(S.mode, lost, -1), swing: 9, bitten: 9, r: U.rng(900 + lost * 7), x: 60 });
    arrive(S);
  }
  function arrive(S) { S.foe = foeOf(S.room); S.foe.hp = S.foe.max; S.phase = 'walk'; S.clock = 0; }
  function bury(S, rooms) { S.stones.push({ rooms, held: S.body.held.slice(-3).map((c) => c.color), age: 0 }); if (S.stones.length > 14) { S.stones.shift(); S.gone++; } }
  function reset(S, P) {
    Object.assign(S, { mode: P.keeps, stones: [], gone: 0, puffs: [], t: S.t || 0 });
    const r = U.rng(21); // nine runs by a player who picks well two times out of three
    for (let lost = 0; lost < P.runs; lost++) S.stones.push({ rooms: whole(S.mode, lost, r, r() < 0.67 ? 1 : -1), held: [], age: 9 });
    S.past = P.runs; begin(S);
  }

  const box = (k) => ({ x: 92 + k * 156, y: 76, w: 144, h: 134 });
  function symbol(c, id, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = DARK; c.fillStyle = PAPER; c.lineWidth = 2.5;
    const path = (p, fill, close = true) => { c.beginPath(); for (let k = 0; k < p.length; k += 2) c.lineTo(p[k], p[k + 1]); if (close) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.stroke(); };
    const flame = (k, fill) => { c.beginPath(); c.moveTo(0, -15 * k); c.bezierCurveTo(13 * k, -2 * k, 13 * k, 13 * k, 0, 13 * k); c.bezierCurveTo(-13 * k, 13 * k, -11 * k, 0, -5 * k, -4 * k); c.bezierCurveTo(-3 * k, -7 * k, 0, -9 * k, 0, -15 * k); c.fillStyle = fill; c.fill(); if (k === 1) c.stroke(); };
    if (id === 'blade' || id === 'echo') for (const o of id === 'echo' ? [-6, 6] : [0]) { c.save(); c.translate(o, 0); c.rotate(0.6); path([-3.5, 5, -3.5, -12, 0, -17, 3.5, -12, 3.5, 5], '#eef6fb'); path([-8, 5, 8, 5, 8, 8, -8, 8], '#ffd166'); path([-2, 8, 2, 8, 2, 15, -2, 15], '#8a5a34'); c.restore(); }
    if (id === 'heart') { c.beginPath(); c.moveTo(0, 13); c.bezierCurveTo(-24, -3, -11, -18, 0, -7); c.bezierCurveTo(11, -18, 24, -3, 0, 13); c.fillStyle = '#ff5f78'; c.fill(); c.stroke(); }
    if (id === 'shield') { path([-12, -12, 0, -15, 12, -12, 11, 3, 0, 15, -11, 3], '#dfeaf0'); path([0, -15, 12, -12, 11, 3, 0, 15], '#a9c3d2'); }
    if (id === 'ember') { flame(1, '#ff7a3c'); flame(0.55, '#ffe08a'); }
    if (id === 'bellows') { c.translate(-4, 0); flame(1, '#ffb13c'); flame(0.55, '#fff3c4'); c.translate(13, 5); c.scale(0.6, 0.6); flame(1, '#ff7a3c'); }
    if (id === 'oil') { path([-9, -5, 9, -5, 11, 14, -11, 14], '#e9a84a'); path([-4, -13, 4, -13, 4, -5, -4, -5], '#8a5a34'); path([-6, 3, 6, 3, 6, 9, -6, 9], '#fff3c4'); }
    if (id === 'thorns') { const p = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, d = k % 2 ? 8 : 16; p.push(Math.cos(a) * d, Math.sin(a) * d); } path(p, '#8fd07e'); }
    if (id === 'fang') { path([-10, -11, 10, -11, 6, 4, 2, 14, -3, 3], PAPER); c.fillStyle = '#e0607a'; c.beginPath(); c.arc(7, 10, 4, 0, 7); c.fill(); }
    c.restore();
  }

  let hill = null;
  function graveyard() {
    if (hill) return hill;
    hill = document.createElement('canvas'); hill.width = W * 2; hill.height = (H - 250) * 2; const c = hill.getContext('2d'); c.scale(2, 2);
    const g = c.createLinearGradient(0, 0, 0, 150); g.addColorStop(0, '#3a2f63'); g.addColorStop(1, '#8a5a86'); c.fillStyle = g; c.fillRect(0, 0, W, 150);
    const r = U.rng(3); for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(255,240,210,${0.2 + r() * 0.6})`; c.fillRect(r() * W, r() * 80, 1.4, 1.4); }
    for (const [y, color, seed] of [[92, '#5d4478', 4], [112, '#43365f', 5], [128, '#2d2748', 6]]) { c.fillStyle = color; c.beginPath(); c.moveTo(0, 150); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + U.noise1(x / 90, seed) * (seed < 6 ? 12 : 2)); c.lineTo(W, 150); c.fill(); }
    return hill;
  }

  define('roguelite-runs', {
    h: H,
    fidelity: 'model', modelNote: 'Fights are short sums, and the earlier runs are played by a simple picker. The flags are the average of 24 runs with the best and the worst picks.',
    tip: 'Tap a reward to take it',
    hint: 'Pick a reward after each room. Then change what stays after a death. The two flags show how far good and bad picks get: when they meet, your choices no longer matter.',
    params: [
      { k: 'keeps', label: 'What survives a death', type: 'select', options: MODES, v: 'New options' },
      { k: 'runs', label: 'Runs already played', min: 0, max: 12, step: 1, v: 9 },
    ],
    init(P) { const S = {}; reset(S, P); S.clock = 0.4; return S; },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; S.swing += dt; S.bitten += dt;
      if (S.mode !== P.keeps || S.past !== P.runs) reset(S, P);
      for (const s of S.stones) s.age += dt;
      U.fx.step(S.puffs, dt);
      if (S.phase === 'walk') { if (S.clock > 0.6) { S.phase = 'fight'; S.clock = 0.2; } }
      else if (S.phase === 'fight') {
        if (S.clock > 0.34) {
          S.clock = 0; const hp = S.body.hp; round(S.body, S.foe); S.swing = 0; if (S.body.hp < hp) S.bitten = -0.12;
          U.fx.add(S.puffs, 430, FLOOR - 36, 6, { color: S.body.burn ? '#ff9a52' : '#fff3d6', speed: 130, g: 200, r: 2.5 });
          if (S.foe.hp <= 0) { S.phase = 'won'; U.fx.add(S.puffs, 440, FLOOR - 30, 22, { color: '#b79cf0', speed: 190, g: 260, life: 0.7, r: 3 }); }
          if (S.body.hp <= 0) { S.phase = 'dead'; bury(S, S.room - 1); U.fx.add(S.puffs, 330, FLOOR - 24, 24, { color: '#6fd3cf', speed: 190, g: 260, life: 0.8, r: 3 }); }
        }
      } else if (S.phase === 'won') {
        if (S.clock > 0.35) { rest(S.body); S.clock = 0; if (S.room === ROOMS) { S.phase = 'crown'; bury(S, ROOMS); } else { S.phase = 'choose'; S.cards = offer(S.body, S.pool, S.r); S.best = judge(S.body, S.cards, S.room + 1, 1); } }
      } else if (S.phase === 'choose') {
        let pick = -1;
        if (I.auto) { if (S.clock > 1.5) pick = S.best; }
        else for (let k = 0; k < 3; k++) { const b = box(k); if ((I.mouse.clicked && I.mouse.x >= b.x - 6 && I.mouse.x < b.x + b.w + 6 && I.mouse.y > b.y - 12 && I.mouse.y < b.y + b.h + 20) || I.pressed.has(`Digit${k + 1}`)) pick = k; }
        if (pick >= 0) { take(S.body, S.cards[pick]); S.cards = null; S.room++; arrive(S); }
      } else if (S.clock > (S.phase === 'crown' ? 2 : 1.4)) begin(S);
    },
    draw(ctx, S, P, w, h, I) {
      U.world(ctx, 0, 0, W, 250, { theme: 'castle', line: FLOOR, ground: true, camera: S.room * 90 + (S.phase === 'walk' ? Math.min(1, S.clock / 0.6) * 90 : 90), sun: false });
      U.glow?.(ctx, 330, FLOOR - 40, 190, '#ffb15a', 0.28);
      const b = S.body, walk = S.phase === 'walk' ? U.clamp(S.clock / 0.6, 0, 1) : 1, lunge = S.phase === 'fight' ? Math.exp(-S.swing * 9) * 34 : 0;
      // What was kept as power makes the robot itself bigger.
      const size = 56 + (S.mode === 'Raw power' ? Math.min(34, S.lost * 2.8) : 0), hx = U.lerp(70, 300, walk) + lunge;
      if (S.phase !== 'dead') {
        if (b.burn) U.glow?.(ctx, hx, FLOOR - 30, 50, '#ff8a3c', 0.5);
        U.hero(ctx, hx, FLOOR, { h: size, color: '#6fd3cf', face: 1, run: S.phase === 'walk' ? S.clock * 14 : 0, hurt: S.bitten < 0 });
        bar(ctx, hx - 42, FLOOR - size - 14, 84, b.hp / b.max, '#74d6a0');
      } else { U.prop(ctx, 'heart', 300, FLOOR - 4 - S.clock * 50, 26); }
      const f = S.foe;
      if (f.hp > 0) {
        const fx = U.lerp(560, 430, walk) + Math.exp(-S.swing * 9) * 10, high = f.boss ? 104 : 46 + S.room * 4;
        U.hero(ctx, fx, FLOOR, { kind: 'brute', h: high, color: f.boss ? '#e0607a' : '#b79cf0', face: -1, hurt: S.swing < 0.1 }); bar(ctx, fx - 42, FLOOR - high - 14, 84, f.hp / f.max, '#ff86b2');
        if (f.fire) for (let k = 0; k < Math.min(6, f.fire); k++) { const u = (S.t * 1.6 + k / 6) % 1; ctx.globalAlpha = 1 - u; U.circle(ctx, fx - 20 + k * 8, FLOOR - 10 - u * high * 0.8, 5 * (1 - u) + 1, k % 2 ? '#ffc14d' : '#ff7a3c'); ctx.globalAlpha = 1; }
      }
      for (const p of S.puffs) { ctx.globalAlpha = U.clamp(p.life / p.max, 0, 1); U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1;
      // The road of ten rooms, with one flag for good picks and one for bad ones.
      ctx.fillStyle = 'rgba(28,22,48,0.86)'; ctx.fillRect(0, 0, W, 62);
      const X = (room) => 176 + (room / ROOMS) * 430, Y = 42;
      U.text(ctx, `Run ${S.lost + 1}`, 18, 38, PAPER, 21);
      ctx.fillStyle = '#5a4c80'; ctx.fillRect(X(0), Y - 2, X(ROOMS) - X(0), 4);
      for (let k = 1; k <= ROOMS; k++) U.circle(ctx, X(k), Y, k % 5 ? 5 : 8, k < S.room || S.phase === 'crown' ? '#6fd3cf' : k === S.room ? PAPER : '#5a4c80');
      const meet = Math.abs(S.good - S.bad) < 1.1;
      [[S.bad, '#ff86b2', 'Bad picks', 'right'], [S.good, '#74d6a0', 'Good picks', 'left']].forEach(([v, color, name, side]) => {
        const x = X(v), d = side === 'left' ? 1 : -1; ctx.fillStyle = color; ctx.fillRect(x - 1, 8, 2.5, Y - 8); ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x + d * 15, 14); ctx.lineTo(x, 21); ctx.fill();
        const out = side === 'left' && x > W - 110; if (!(out && meet)) U.text(ctx, meet && side === 'right' && S.good > 8 ? 'Any picks' : name, out ? x - 8 : x + d * (U.phone ? 24 : 19), 19, color, 12, out ? 'right' : side);
      });
      ctx.drawImage(graveyard(), 0, 250, W, H - 250);
      const ground = H - 20;
      S.stones.forEach((s, k) => {
        const x = 34 + k * 42, rise = U.clamp(s.age * 3, 0, 1), tall = (20 + s.rooms * 7) * (1 - (1 - rise) ** 3), last = k === S.stones.length - 1 && s.age < 3, won = s.rooms === ROOMS;
        ctx.save(); ctx.beginPath(); ctx.rect(x - 20, 250, 42, ground - 250 + 3); ctx.clip();
        ctx.fillStyle = 'rgba(16,10,34,0.4)'; ctx.beginPath(); ctx.roundRect(x - 12, ground - tall + 2, 31, tall + 20, [15, 15, 0, 0]); ctx.fill();
        ctx.fillStyle = last ? '#fff3d6' : won ? '#ffd166' : '#bcb2d6'; ctx.beginPath(); ctx.roundRect(x - 15, ground - tall, 30, tall + 20, [15, 15, 0, 0]); ctx.fill();
        ctx.fillStyle = 'rgba(50,34,80,0.22)'; ctx.beginPath(); ctx.roundRect(x + 7, ground - tall + 7, 8, tall + 20, [8, 8, 0, 0]); ctx.fill(); ctx.restore();
        U.text(ctx, String(s.rooms), x - 1, ground - tall + 21, DARK, 14, 'center');
        s.held.forEach((color, j) => { if (tall > 42 + j * 9) U.circle(ctx, x - 1, ground - tall + 31 + j * 9, 3, color); });
      });
      const now = 34 + S.stones.length * 42;
      if (now < W - 10) { const bob = Math.sin(S.t * 4) * 3; ctx.fillStyle = '#6fd3cf'; ctx.beginPath(); ctx.moveTo(now - 7, ground - 26 + bob); ctx.lineTo(now + 7, ground - 26 + bob); ctx.lineTo(now, ground - 15 + bob); ctx.fill(); }
      U.text(ctx, 'Rooms cleared in each run', 16, 270, '#e6dcf4', 12);
      const kept = S.mode === 'Nothing' ? 'Kept: nothing' : S.mode === 'New options' ? `Kept: ${S.pool.length - START} new rewards` : `Kept: +${Math.round(S.lost * 2.5)} hit, +${S.lost * 14} health`;
      U.text(ctx, kept, W - 16, 270, S.mode === 'Nothing' ? '#e6dcf4' : '#ffd166', 12, 'right');
      // What this run has picked up, and will lose.
      if (S.phase !== 'choose') b.held.forEach((c, k) => { const x = 24 + (k % 9) * 27; U.circle(ctx, x, 82, 12, c.color); symbol(ctx, c.id, x, 82, 0.5); });
      if (S.phase === 'choose') {
        ctx.fillStyle = 'rgba(24,16,44,0.55)'; ctx.fillRect(0, 62, W, 188);
        S.cards.forEach((c, k) => {
          const q = box(k), u = U.clamp(S.clock * 5 - k * 0.5, 0, 1), chosen = I?.auto && k === S.best && S.clock > 1.05, fits = clicks(b, c), fresh = REWARDS.indexOf(c) >= START;
          ctx.save(); ctx.globalAlpha = u; ctx.translate(q.x + q.w / 2, q.y + q.h / 2 + (1 - u) ** 2 * 50 + 4); if (chosen) ctx.scale(1.07, 1.07);
          ctx.fillStyle = 'rgba(12,6,28,0.5)'; ctx.beginPath(); ctx.roundRect(-q.w / 2 + 3, -q.h / 2 + 6, q.w, q.h, 10); ctx.fill();
          ctx.fillStyle = chosen ? '#ffe28a' : PAPER; ctx.beginPath(); ctx.roundRect(-q.w / 2, -q.h / 2, q.w, q.h, 10); ctx.fill();
          ctx.fillStyle = c.color; ctx.beginPath(); ctx.roundRect(-q.w / 2 + 6, -q.h / 2 + 6, q.w - 12, 68, 7); ctx.fill(); U.circle(ctx, 0, -27, 27, 'rgba(255,255,255,0.3)');
          symbol(ctx, c.id, 0, -27, 1.35); U.text(ctx, c.name, 0, 29, DARK, 16, 'center'); U.text(ctx, c.does, 0, 50, '#5d4a78', 13, 'center');
          if (fits || fresh) { const label = fits ? 'Fits!' : 'New'; ctx.fillStyle = fits ? '#2f9c72' : '#7a4fc0'; ctx.beginPath(); ctx.roundRect(q.w / 2 - 50, -q.h / 2 - 8, 52, 22, 11); ctx.fill(); U.text(ctx, label, q.w / 2 - 24, -q.h / 2 + 7, '#fff', 12, 'center'); }
          ctx.restore();
        });
      }
      if (S.phase === 'dead' || S.phase === 'crown') { const u = U.clamp(S.clock * 5, 0, 1), y = 138; ctx.globalAlpha = u; ctx.fillStyle = 'rgba(28,22,48,0.9)'; ctx.beginPath(); ctx.roundRect(72, y - 28, 256, 44, 10); ctx.fill(); U.text(ctx, S.phase === 'crown' ? 'You got out!' : `Fell in room ${S.room}`, 200, y + 1, S.phase === 'crown' ? '#ffd166' : '#ff9db5', 20, 'center'); ctx.globalAlpha = 1; }
    },
  });
  function bar(ctx, x, y, w, part, color) { ctx.fillStyle = DARK; ctx.fillRect(x - 2, y - 2, w + 4, 11); ctx.fillStyle = color; ctx.fillRect(x, y, w * U.clamp(part, 0, 1), 7); }
})();
