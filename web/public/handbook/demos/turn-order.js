// A paper theatre battle. The turn order hangs on a clothesline: with a timeline, a heavy move really hangs the card further back.
// The rules are plain data and every move keeps what was there before, so a step back restores all of it, the dice too.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 384, TAU = Math.PI * 2;
  const CAST = [
    { name: 'Fox', side: 0, speed: 9, at: 0, x: 170, y: 268 }, { name: 'Bear', side: 0, speed: 4, at: 40, x: 262, y: 290 },
    { name: 'Frog', side: 1, speed: 7, at: 20, x: 386, y: 290 }, { name: 'Boar', side: 1, speed: 5, at: 70, x: 478, y: 268 },
  ];
  const QUICK = { name: 'Quick', cost: 50, hit: 1 }, HP = 7, LINE = 58, NOW = 92, PX = 2.25; // PX: canvas pixels per unit of time
  const BUTTONS = [{ id: 'Quick', x: 118, w: 124, color: '#3f9c8f' }, { id: 'Heavy', x: 256, w: 124, color: '#d8663f' }, { id: 'Back', x: 394, w: 136, color: '#6d5a9c' }];
  const ellipse = (x, y, a, b, r = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, r, 0, TAU); return p; };
  const poly = (...v) => { const p = new Path2D(); for (let i = 0; i < v.length; i += 2) p.lineTo(v[i], v[i + 1]); p.closePath(); return p; };
  const curve = (d) => new Path2D(d);

  // [color, path, 1 when it is part of the cut-out outline]. A face is about 40 wide around 0,0.
  const eyes = (x, y) => [['#2c2330', ellipse(-x, y, 2.4, 3)], ['#2c2330', ellipse(x, y, 2.4, 3)], ['#fff', ellipse(-x + 0.8, y - 1, 0.9, 0.9)], ['#fff', ellipse(x + 0.8, y - 1, 0.9, 0.9)]];
  const FACES = [
    [['#e07a35', poly(-18, -5, -17, -25, -3, -13), 1], ['#e07a35', poly(18, -5, 17, -25, 3, -13), 1], ['#5b3326', poly(-15, -12, -15, -21, -8, -14)], ['#5b3326', poly(15, -12, 15, -21, 8, -14)],
      ['#ee8d42', curve('M-20-4Q0-22 20-4Q14 10 0 17Q-14 10-20-4Z'), 1], ['#fff3df', curve('M-20-4Q-10 2-3 9L0 17Q-14 10-20-4Z')], ['#fff3df', curve('M20-4Q10 2 3 9L0 17Q14 10 20-4Z')], ['#2c2330', ellipse(0, 14, 3.4, 2.6)], ...eyes(8, -1)],
    [['#7b4f36', ellipse(-14, -14, 7, 7), 1], ['#7b4f36', ellipse(14, -14, 7, 7), 1], ['#c48a63', ellipse(-14, -14, 3.6, 3.6)], ['#c48a63', ellipse(14, -14, 3.6, 3.6)],
      ['#8f5e40', ellipse(0, 0, 20, 18), 1], ['#dcb088', ellipse(0, 8, 10, 7.5)], ['#2c2330', ellipse(0, 4.5, 4, 2.8)], ...eyes(8, -4)],
    [['#5f9e48', ellipse(-11, -13, 7.5, 7.5), 1], ['#5f9e48', ellipse(11, -13, 7.5, 7.5), 1], ['#74b655', ellipse(0, 2, 22, 15), 1], ['#fff6da', ellipse(-11, -14, 4.8, 4.8)], ['#fff6da', ellipse(11, -14, 4.8, 4.8)],
      ['#2c2330', ellipse(-10, -14, 2.2, 3)], ['#2c2330', ellipse(10, -14, 2.2, 3)], ['#cfe59a', curve('M-18 5Q0 20 18 5Q0 12-18 5Z')], ['#39602e', curve('M-18 4Q0 14 18 4Q0 11-18 4Z')]],
    [['#8d5470', poly(-19, -4, -20, -22, -5, -14), 1], ['#8d5470', poly(19, -4, 20, -22, 5, -14), 1], ['#a8688a', ellipse(0, 0, 20, 17), 1], ['#fff3df', poly(-14, 12, -12, 0, -8, 11)], ['#fff3df', poly(14, 12, 12, 0, 8, 11)],
      ['#d796b0', ellipse(0, 7, 9.5, 7)], ['#6b3850', ellipse(-3.6, 7, 1.8, 2.8)], ['#6b3850', ellipse(3.6, 7, 1.8, 2.8)], ...eyes(9, -5)],
  ];
  const ROBES = [['#2f8f88', '#f4c95d'], ['#3b6fa5', '#f4c95d'], ['#b5403f', '#f0dcb4'], ['#7c3553', '#f0dcb4']];
  const BODY = curve('M-9-6Q-24 18-27 52Q0 60 27 52Q24 18 9-6Z'), HEM = curve('M-25 41Q0 49 25 41L27 52Q0 60-27 52Z'), ARM = curve('M9 6Q24 12 30 24L23 31Q12 22 6 18Z'), ARM2 = curve('M-9 6Q-24 12-30 24L-23 31Q-12 22-6 18Z');
  function cut(ctx, parts, edge = 5) {
    ctx.lineJoin = 'round'; ctx.lineWidth = edge; ctx.strokeStyle = '#fff8e8';
    for (const [, p, outline] of parts) if (outline) ctx.stroke(p);
    for (const [color, p] of parts) { ctx.fillStyle = color; ctx.fill(p); }
  }
  const FIGURE = ROBES.map(([robe, trim], i) => [[robe, ARM, 1], [robe, ARM2, 1], [robe, BODY, 1], [trim, HEM], [trim, ellipse(0, 12, 3, 3)], [trim, ellipse(0, 24, 3, 3)], [CAST[i].side ? '#d9dfe6' : '#d9dfe6', poly(25, 26, 30, 31, 49, 4, 50, -3, 44, 0), 1], ['#7a4a2b', poly(21, 24, 33, 36, 29, 38, 19, 28)]]);

  // ---- rules: no drawing, no waiting ----
  const fresh = () => ({ units: CAST.map((c, id) => ({ id, hp: HP, time: c.at, seq: id, done: false })), seq: 4, seed: 7, acting: 0, round: 1 });
  const copy = (b) => ({ ...b, units: b.units.map((u) => ({ ...u })) });
  const rank = (rule, b) => (a, z) => rule === 'Timeline' ? a.time - z.time || a.seq - z.seq
    : a.done - z.done || (rule === 'Sides' ? CAST[a.id].side - CAST[z.id].side || a.id - z.id : CAST[z.id].speed - CAST[a.id].speed);
  const line = (b, rule) => b.units.filter((u) => u.hp > 0).sort(rank(rule, b));
  function apply(b, rule, move, victim) {
    const actor = line(b, rule)[0]; if (victim) victim = b.units[victim.id];
    if (victim) victim.hp = Math.max(0, victim.hp - move.hit);
    actor.time += move.cost; actor.seq = b.seq++; actor.done = true;
    if (b.units.every((u) => u.done || u.hp <= 0)) { for (const u of b.units) u.done = false; b.round++; }
    return b;
  }
  const over = (b) => [0, 1].some((side) => !b.units.some((u) => u.hp > 0 && CAST[u.id].side === side));
  const spots = (b, rule) => { // where each card hangs
    const all = line(b, rule), now = all[0]?.time || 0, out = []; let last = -99;
    all.forEach((u, i) => { let x = rule === 'Timeline' ? NOW + (u.time - now) * PX : NOW + i * 74 + (i && u.done && !all[0].done ? 54 : 0); x = Math.max(x, last + 46); last = x; out[u.id] = Math.min(x, 604); });
    return out;
  };

  const heavy = (P) => ({ name: 'Heavy', cost: P.cost, hit: 3 });
  function act(S, P, move) {
    const actor = line(S.b, P.rule)[0], foes = S.b.units.filter((u) => u.hp > 0 && CAST[u.id].side !== CAST[actor.id].side);
    const before = copy(S.b); S.b.seed = (S.b.seed * 16807) % 2147483647;
    const victim = foes[S.b.seed % foes.length];
    S.history.push({ before, mine: CAST[actor.id].side === 0 }); if (S.history.length > 60) S.history.shift();
    apply(S.b, P.rule, move, victim);
    S.anim = { who: actor.id, at: victim.id, t: 0, move, landed: false }; S.wait = 0; S.undo = false;
  }
  function takeBack(S) { if (!S.history.length) return false; const h = S.history.pop(); S.b = h.before; S.anim = null; S.wait = 0; S.rewind = 0.45; return h.mine; }

  // ---- the theatre, painted once ----
  let scene;
  function paint() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
    const layer = (color, draw) => { x.save(); x.shadowColor = '#1b123066'; x.shadowBlur = 14; x.shadowOffsetY = 6; x.fillStyle = color; x.beginPath(); draw(); x.fill(); x.restore(); };
    const sky = x.createLinearGradient(0, 0, 0, 240); sky.addColorStop(0, '#f6c98a'); sky.addColorStop(1, '#fbe6bd'); x.fillStyle = sky; x.fillRect(0, 0, W, H);
    layer('#fff4d2', () => x.arc(324, 158, 46, 0, TAU));
    const hills = (color, base, high, k) => layer(color, () => { x.moveTo(0, H); for (let i = 0; i <= W; i += 8) x.lineTo(i, base - high * (0.5 + 0.5 * Math.sin(i * k + base))); x.lineTo(W, H); });
    hills('#e9a98a', 206, 46, 0.019); hills('#b9809a', 226, 34, 0.025); hills('#7c6795', 242, 24, 0.034);
    for (const [tx, ty, s] of [[132, 232, 1], [218, 236, 0.75], [428, 236, 0.8], [520, 230, 1.05]]) layer('#4f5a80', () => { for (let k = 0; k < 3; k++) { x.moveTo(tx - 20 * s + k * 3 * s, ty - k * 16 * s); x.lineTo(tx, ty - (34 + k * 15) * s); x.lineTo(tx + 20 * s - k * 3 * s, ty - k * 16 * s); } });
    layer('#a8683f', () => x.rect(0, 244, W, 90)); // stage floor
    const wood = x.createLinearGradient(0, 244, 0, 334); wood.addColorStop(0, '#9a5d38'); wood.addColorStop(1, '#cf8c55'); x.fillStyle = wood; x.fillRect(0, 244, W, 90);
    x.strokeStyle = '#6f3f2455'; x.lineWidth = 1.5; for (let i = -9; i <= 9; i++) { x.beginPath(); x.moveTo(320 + i * 40, 244); x.lineTo(320 + i * 62, 334); x.stroke(); }
    layer('#58283a', () => x.rect(0, 326, W, 60)); x.fillStyle = '#e8b75c'; x.fillRect(0, 326, W, 4);
    for (const side of [0, 1]) { x.save(); if (side) { x.translate(W, 0); x.scale(-1, 1); }
      for (let k = 3; k >= 0; k--) layer(['#a3303a', '#b93b43', '#a3303a', '#8a2632'][k], () => { const w = 26 + k * 20; x.moveTo(0, 90); x.lineTo(w, 90); x.quadraticCurveTo(w + 4, 180, w - 20 + k * 2, 236); x.quadraticCurveTo(w - 10, 290, w - 4, 326); x.lineTo(0, 326); });
      layer('#e8b75c', () => x.rect(0, 228, 48, 8)); x.restore(); }
    layer('#f8e9c8', () => x.rect(0, 0, W, 104)); // the strip of paper behind the line
    x.fillStyle = '#b93b43'; for (let i = 0; i < 20; i++) { x.beginPath(); x.moveTo(i * 32, 104); x.lineTo(i * 32 + 32, 104); x.lineTo(i * 32 + 16, 114); x.fill(); }
    return c;
  }

  function card(ctx, id, x, sway, now, alpha = 1, scale = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, LINE - 24); ctx.rotate(sway); ctx.scale(scale, scale);
    if (alpha === 1) { ctx.fillStyle = '#5b3a2a33'; ctx.beginPath(); ctx.roundRect(-20, 4, 44, 56, 6); ctx.fill(); }
    ctx.fillStyle = now ? '#fff0b8' : '#fffdf4'; ctx.strokeStyle = CAST[id].side ? '#c4413f' : '#2f8f88'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-22, 0, 44, 56, 6); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(0, 32); ctx.scale(0.84, 0.84); cut(ctx, FACES[id], 3); ctx.restore();
    ctx.fillStyle = '#c98f4e'; ctx.fillRect(-4, -8, 8, 16); ctx.fillStyle = '#9d6a33'; ctx.fillRect(-4, -1, 8, 2); ctx.restore();
  }

  define('turn-order', {
    h: H,
    hint: 'Pick Quick or Heavy when the fox or the bear is up. The pale cards show where that move would hang you. Change the rule and the cost stops mattering. Step back undoes your last move.',
    play: { controls: 'tap a move, or Q, H and Z', tap: 'steer' },
    params: [
      { k: 'rule', label: 'Turn order', type: 'select', options: ['Timeline', 'Initiative', 'Sides'], v: 'Timeline' },
      { k: 'cost', label: 'Cost of a heavy move', min: 60, max: 200, step: 10, v: 150, unit: '' },
    ],
    init: (P) => ({ t: 0, b: fresh(), rule: P.rule, history: [], anim: null, wait: 0, rewind: 0, undo: false, turns: 0, x: spots(fresh(), P.rule), v: [0, 0, 0, 0], fall: [0, 0, 0, 0], hurt: [0, 0, 0, 0], bits: [], end: 0, hover: null }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (S.rule !== P.rule) { S.rule = P.rule; S.b = fresh(); S.history = []; S.anim = null; S.undo = false; S.wait = S.end = 0; }
      S.hover = m.inside ? BUTTONS.find((b) => m.x > b.x - 6 && m.x < b.x + b.w + 6 && m.y > 332)?.id || null : null;
      let want = m.clicked ? S.hover : null;
      if (I.pressed.has('KeyQ')) want = 'Quick'; if (I.pressed.has('KeyH')) want = 'Heavy'; if (I.pressed.has('KeyZ')) want = 'Back';
      const target = spots(S.b, P.rule);
      for (let i = 0; i < 4; i++) {
        const dead = S.b.units[i].hp <= 0, x = target[i] ?? S.x[i]; S.v[i] += ((x - S.x[i]) * 70 - S.v[i] * 13) * dt; S.x[i] += S.v[i] * dt;
        S.fall[i] += ((dead ? 1 : 0) - S.fall[i]) * Math.min(1, dt * 7); S.hurt[i] = Math.max(0, S.hurt[i] - dt * 2.5);
      }
      for (const b of S.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 320 * dt; b.life -= dt; b.a += b.vx * dt * 0.1; }
      S.bits = S.bits.filter((b) => b.life > 0); S.rewind = Math.max(0, S.rewind - dt);
      if (S.undo && S.rewind <= 0) { if (takeBack(S) || !S.history.length) S.undo = false; return; } // back to the last choice of the player
      if (want === 'Back' && S.history.length) { S.undo = true; S.end = 0; return; }
      if (S.undo) return;
      if (S.anim) {
        const a = S.anim; a.t += dt / (a.move.hit > 1 ? 0.95 : 0.6);
        if (a.t > 0.5 && !a.landed) { a.landed = true; S.hurt[a.at] = 1; const u = CAST[a.at]; for (let k = 0; k < a.move.hit * 7; k++) S.bits.push({ x: u.x, y: u.y - 50, vx: (U.hash(k, S.turns) - 0.5) * 240, vy: -60 - 170 * U.hash(k, S.turns, 3), a: k, life: 0.9, c: ['#f4c95d', '#fff8e8', '#e0574b'][k % 3] }); S.turns++; }
        if (a.t >= 1) S.anim = null; return;
      }
      if (over(S.b)) { S.end += dt; if (S.end > 2.2) { S.b = fresh(); S.history = []; S.end = 0; } return; }
      S.wait += dt; const actor = line(S.b, P.rule)[0];
      if (CAST[actor.id].side === 1) { if (S.wait > 0.55) act(S, P, S.b.seed % 3 === 0 ? heavy(P) : QUICK); return; }
      if (want === 'Quick') act(S, P, QUICK); else if (want === 'Heavy') act(S, P, heavy(P));
      else if (I.auto && S.wait > 1.3) { S.beat = (S.beat || 0) + 1; if (S.beat % 4 === 3) S.undo = true; else act(S, P, S.beat % 4 === 2 ? QUICK : heavy(P)); }
    },
    draw(ctx, S, P, W, H, I) {
      scene ||= paint(); ctx.drawImage(scene, 0, 0, W, H);
      const actor = line(S.b, P.rule)[0], mine = actor && CAST[actor.id].side === 0, choosing = mine && !S.anim && !S.undo && !over(S.b), timeline = P.rule === 'Timeline';
      // the line, with a tick for every 25 units of time
      ctx.fillStyle = '#f4c95d66'; ctx.beginPath(); ctx.roundRect(NOW - 30, 4, 60, 94, 8); ctx.fill();
      ctx.strokeStyle = '#7a5a3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 26); ctx.quadraticCurveTo(W / 2, 36, W, 26); ctx.stroke();
      if (timeline) { ctx.strokeStyle = '#7a5a3c66'; for (let k = 0; k <= 9; k++) { ctx.beginPath(); ctx.moveTo(NOW + k * 25 * PX, 93); ctx.lineTo(NOW + k * 25 * PX, k % 2 ? 97 : 101); ctx.stroke(); } }
      U.text(ctx, 'NOW', 14, 62, '#8a4a2c', 14);
      // where each choice would hang the card
      if (choosing) for (const move of [QUICK, heavy(P)]) {
        const lit = S.hover === move.name || (!S.hover && Math.sin(S.t * 5 + (move.hit > 1 ? 3 : 0)) > 0), b = apply(copy(S.b), P.rule, move, null);
        const x = timeline ? Math.min(604, NOW + move.cost * PX) : Math.min(604, spots(b, P.rule)[actor.id] + 74);
        if (!timeline && move.hit > 1) continue;
        card(ctx, actor.id, x, 0, false, lit ? 0.5 : 0.3);
        U.text(ctx, timeline ? move.name : 'Either way', x, 18, move.hit > 1 ? '#b5482a' : '#22766d', 12, 'center');
      }
      for (const u of line(S.b, P.rule).reverse()) card(ctx, u.id, S.x[u.id], U.clamp(-S.v[u.id] * 0.0005, -0.3, 0.3) + Math.sin(S.t * 1.7 + u.id) * 0.02, u.id === actor?.id, 1, u.id === actor?.id ? 1.12 : 1);
      if (choosing && timeline) for (const move of [QUICK, heavy(P)]) { const x = Math.min(604, NOW + move.cost * PX); ctx.fillStyle = BUTTONS[move.hit > 1 ? 1 : 0].color; ctx.beginPath(); ctx.moveTo(x - 7, 102); ctx.lineTo(x + 7, 102); ctx.lineTo(x, 91); ctx.fill(); }
      // the players, far ones first
      const a = S.anim;
      for (const id of [0, 3, 1, 2]) {
        const c = CAST[id], u = S.b.units[id], dir = c.side ? -1 : 1; let x = c.x, y = c.y, lean = Math.sin(S.t * 2 + id * 2) * 0.025;
        if (a && a.who === id) { const s = Math.sin(Math.PI * U.clamp(a.t, 0, 1)), k = s * s * (3 - 2 * s), to = CAST[a.at]; x += (to.x - dir * 54 - x) * k; y += (to.y - y) * k - (a.move.hit > 1 ? 62 : 12) * Math.sin(Math.PI * 2 * Math.min(0.5, a.t * 0.95)) ** 2; lean += dir * (a.move.hit > 1 ? (a.t < 0.45 ? -0.45 * s : 0.5 * s) : 0.2 * s); }
        x += Math.sin(S.hurt[id] * 26) * 7 * S.hurt[id] + dir * -12 * S.hurt[id];
        if (S.rewind > 0) lean += Math.sin(S.rewind * 40) * 0.05;
        ctx.fillStyle = '#4a241855'; ctx.beginPath(); ctx.ellipse(x, c.y + 8, 32, 7, 0, 0, TAU); ctx.fill();
        if (id === actor?.id && !a && !over(S.b)) { ctx.strokeStyle = '#ffe9a0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, c.y + 8, 38 + 2 * Math.sin(S.t * 6), 10, 0, 0, TAU); ctx.stroke(); }
        ctx.save(); ctx.translate(x, y + 8); ctx.rotate(lean + S.fall[id] * -dir * 1.45); ctx.scale(dir, 1);
        ctx.fillStyle = '#8b5a34'; ctx.fillRect(-2.5, -14, 5, 14); ctx.translate(0, -62); cut(ctx, FIGURE[id]); ctx.scale(dir * 1.25, 1.25); ctx.translate(0, -17); cut(ctx, FACES[id], 4);
        ctx.restore();
        if (u.hp > 0) for (let k = 0; k < HP; k++) { ctx.fillStyle = k < u.hp ? (c.side ? '#d2453f' : '#27877c') : '#4a241866'; ctx.beginPath(); ctx.arc(c.x - 27 + k * 9, c.y + 23, 3.6, 0, TAU); ctx.fill(); }
      }
      for (const b of S.bits) { ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.globalAlpha = Math.min(1, b.life * 2); ctx.fillStyle = b.c; ctx.fillRect(-4, -3, 8, 6); ctx.restore(); }
      if (S.undo || S.rewind > 0) { ctx.fillStyle = '#6d5a9c44'; ctx.fillRect(0, 104, W, 222); ctx.fillStyle = '#fff8e8'; for (let k = 0; k < 2; k++) { const x = 306 + k * 26 - (S.t * 60 % 12); ctx.beginPath(); ctx.moveTo(x - 14, 170); ctx.lineTo(x + 8, 154); ctx.lineTo(x + 8, 186); ctx.fill(); } }
      for (const b of BUTTONS) {
        const on = b.id === 'Back' ? S.history.length > 0 : choosing, hot = S.hover === b.id && on, pushed = (b.id === 'Back' && S.undo) || (a && CAST[a.who].side === 0 && a.move.name === b.id && a.t < 0.4), y = 339 + (pushed ? 3 : hot ? -2 : 0);
        ctx.globalAlpha = on || pushed ? 1 : 0.45; ctx.fillStyle = '#2c121d'; ctx.beginPath(); ctx.roundRect(b.x, 342, b.w, 36, 8); ctx.fill();
        ctx.fillStyle = b.color; ctx.strokeStyle = hot || pushed ? '#fff8e8' : '#fff8e877'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(b.x, y, b.w, 34, 8); ctx.fill(); ctx.stroke();
        U.text(ctx, b.id === 'Back' ? 'Step back' : `${b.id}  ${b.id === 'Quick' ? QUICK.cost : P.cost}`, b.x + b.w / 2, y + 23, '#fff8e8', 15, 'center'); ctx.globalAlpha = 1;
      }
    },
  });
})();
