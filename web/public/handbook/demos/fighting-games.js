// Two shadow puppets fight with real frame counts: strike, block and throw, each at its own distance. They learn which plan
// pays. Take the throw away and both learn to hold back, so nobody scores any more.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 384, FLOOR = 300, M = 92;   // M = canvas px in a meter
  const TAU = Math.PI * 2, INK = '#2b1410';
  // frames at 60 fps, reach in meters
  const MOVES = { strike: { startup: 6, active: 3, recovery: 18, block: 16, hit: 22 }, throw: { startup: 8, active: 2, recovery: 30, reach: 0.9 } };
  const length = (m) => MOVES[m].startup + MOVES[m].active + MOVES[m].recovery;
  const PLANS = ['strike', 'block', 'throw'];
  const BEATS = { strike: 'throw', block: 'strike', throw: 'block' };
  const WORTH = { strike: 1, throw: 1, block: 0.35 };       // a block only wins the next turn, not a point
  const BUTTONS = [['block', 'Back + block', 'ArrowLeft'], ['walk', 'Step in', 'ArrowRight'], ['strike', 'Strike', 'KeyA'], ['throw', 'Throw', 'KeyS']];
  const BW = 152, BX = (i) => 10 + i * 156, BY = 334, BH = 44;
  const TINT = ['#e0562f', '#1f8f86'];
  const NODE = { strike: [320, 34], throw: [380, 96], block: [260, 96] };

  const fighter = (x, face) => ({ x, face, move: null, f: 0, stun: 0, kind: '', guard: false, walk: 0, hit: false, stride: 0, plan: 'strike', timer: 0, back: 0, log: { strike: 0, block: 0, throw: 0 }, points: 0, pop: 0, air: 0, from: 0 });
  const odds = (f, P) => { const list = PLANS.map((p) => (p === 'throw' && !P.throws ? 0 : Math.exp(f.log[p]) + 0.25)); const sum = list.reduce((a, b) => a + b, 0); return list.map((v) => v / sum); };

  function choose(f, P, rnd) {
    const o = odds(f, P); let r = rnd(), k = 0; while (k < 2 && (r -= o[k]) > 0) k++;
    f.plan = P.throws || k < 2 ? PLANS[k] : 'block'; f.timer = f.plan === 'block' ? 42 : 80;
  }
  // After an exchange a puppet thinks about what every plan would have earned against what it just met.
  function learn(f, met) { for (const p of PLANS) { const pay = BEATS[p] === met ? WORTH[p] : BEATS[met] === p ? -WORTH[met] : 0; f.log[p] = U.clamp(f.log[p] * 0.9 + pay * 0.7, -2.6, 2.6); } }

  function think(f, o, P, rnd) {
    const gap = Math.abs(o.x - f.x), input = { walk: 0, guard: false, act: null };
    if (f.back > 0) { f.back--; input.walk = gap < 2.5 ? -1 : 0; input.guard = true; return input; }
    if (--f.timer < 0) { if (o.plan === 'block' && o.guard) learn(f, 'block'); choose(f, P, rnd); }
    if (f.plan === 'block') {
      input.guard = true;
      const late = o.move && o.f > MOVES[o.move].startup + MOVES[o.move].active && !o.hit;
      if (late && gap < P.reach - 0.05) input.act = 'strike'; else if (gap > 2.3) { input.walk = 1; input.guard = false; }
      return input;
    }
    const reach = f.plan === 'strike' ? P.reach - 0.06 : 0.84;
    if (gap > reach) input.walk = 1; else { input.act = f.plan; f.timer = Math.min(f.timer, 12); }
    return input;
  }

  function step(S, P, human) {
    S.frame++;
    if (S.stop > 0) { S.stop--; return; }
    const [a, b] = S.men;
    S.men.forEach((f, i) => {
      const o = S.men[1 - i]; f.face = o.x > f.x ? 1 : -1; f.guard = false; f.walk = 0;
      if (f.air > 0) { f.air--; }
      if (f.stun > 0) { f.stun--; f.guard = f.kind === 'block'; return; }
      if (f.move) { if (++f.f > length(f.move)) { f.move = null; if (S.auto || i) f.back = Math.max(f.back, 14); } return; }
      const go = i === 0 && human ? human : think(f, o, P, S.rnd);
      if (go.act && (go.act !== 'throw' || P.throws)) { f.move = go.act; f.f = 1; f.hit = false; return; }
      f.guard = go.guard; f.walk = go.walk;
      const danger = go.guard && o.move === 'strike' && Math.abs(o.x - f.x) < P.reach + 0.4;
      if (!danger) { f.x += f.walk * f.face * (f.walk > 0 ? 2.3 : 1.7) / 60; f.stride += f.walk * 0.16; }
    });
    const gap = Math.abs(a.x - b.x);
    const active = (f) => f.move && !f.hit && f.f > MOVES[f.move].startup && f.f <= MOVES[f.move].startup + MOVES[f.move].active;
    // strikes first: a strike stops a throw that comes out on the same frame
    for (const kind of ['strike', 'throw']) {
      const landed = S.men.map((f, i) => f.move === kind && active(f) && gap <= (kind === 'strike' ? P.reach : MOVES.throw.reach) && (kind === 'strike' ? !S.men[1 - i].air : !S.men[1 - i].stun));
      if (kind === 'throw' && landed[0] && landed[1]) { a.stun = b.stun = 20; a.kind = b.kind = 'block'; a.move = b.move = null; a.x -= a.face * 0.5; b.x -= b.face * 0.5; for (const f of S.men) { f.back = 12 + Math.floor(S.rnd() * 30); f.timer = 0; } continue; }
      landed.forEach((yes, i) => {
        if (!yes) return;
        const f = S.men[i], o = S.men[1 - i], met = o.move || (o.guard ? 'block' : o.plan); f.hit = true;
        const blocked = kind === 'strike' && o.guard;
        if (kind === 'strike') {
          o.stun = MOVES.strike[blocked ? 'block' : 'hit']; o.kind = blocked ? 'block' : 'hit'; o.x += f.face * (blocked ? 0.22 : 0.4);
          const lead = o.stun - (length('strike') - f.f); S.first = { who: lead > 0 ? i : 1 - i, by: Math.abs(lead), age: 0 };
        } else { o.stun = 62; o.kind = 'thrown'; o.air = 40; o.from = o.x; o.x = U.clamp(f.x + f.face * 2.3, 0.7, 6.3); S.first = null; }
        o.move = null;
        if (!blocked) { f.points++; f.pop = 1; S.since = 0; }
        S.link = { win: blocked ? 'block' : kind, lose: blocked ? 'strike' : met === kind ? null : met, age: 0 };
        S.flash = { x: (f.x * 0.25 + o.x * 0.75) * M, blocked, age: 0 }; if (kind === 'throw') S.flash.x = o.from * M;
        S.stop = 5;
        learn(f, met); learn(o, kind);
        if (S.auto || i === 0) { o.back = 8 + Math.floor(S.rnd() * 22); o.timer = 0; } if (S.auto || i === 1) { f.back = 8 + Math.floor(S.rnd() * 22); f.timer = 0; }
      });
    }
    a.x = U.clamp(a.x, 0.7, 6.3); b.x = U.clamp(b.x, 0.7, 6.3);
    const d = b.x - a.x; if (Math.abs(d) < 0.62 && !a.air && !b.air) { const s = (d < 0 ? -1 : 1) * (0.62 - Math.abs(d)) / 2; a.x -= s; b.x += s; }
  }

  let cloth;
  function paint() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
    const light = g.createRadialGradient(320, 190, 20, 320, 190, 380); light.addColorStop(0, '#ffeebb'); light.addColorStop(0.45, '#f7c36c'); light.addColorStop(0.85, '#c8662f'); light.addColorStop(1, '#8a3a22');
    g.fillStyle = light; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(110,50,20,${0.02 + 0.04 * U.hash(y, 1)})`; g.fillRect(0, y, W, 1); }
    for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(255,240,200,${0.05 * U.hash(x, 2)})`; g.fillRect(x, 0, 1, H); }
    // cut paper hills, a gate and trees, pale because they hang further from the cloth
    g.fillStyle = 'rgba(150,66,34,0.28)'; g.beginPath(); g.moveTo(0, FLOOR); for (let x = 0; x <= W; x += 8) g.lineTo(x, 226 - 34 * Math.sin(x / 92) - 16 * Math.sin(x / 37 + 1)); g.lineTo(W, FLOOR); g.fill();
    g.fillStyle = 'rgba(110,42,26,0.42)';
    for (const x of [64, 576]) { g.fillRect(x - 4, 130, 8, 170); for (let k = 0; k < 4; k++) { const y = 138 + k * 32, w = 26 + k * 9; g.beginPath(); g.moveTo(x, y - 30); g.quadraticCurveTo(x + w * 0.4, y - 4, x + w, y + 4); g.quadraticCurveTo(x, y + 12, x - w, y + 4); g.quadraticCurveTo(x - w * 0.4, y - 4, x, y - 30); g.fill(); } }
    g.fillStyle = INK; g.beginPath(); g.moveTo(0, FLOOR + 2); for (let x = 0; x <= W; x += 10) g.lineTo(x, FLOOR + 2 + 2 * Math.sin(x / 23)); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    for (let k = 0; k < 42; k++) { const x = U.hash(k, 6) * W; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x, FLOOR + 3); g.quadraticCurveTo(x + 2, FLOOR - 5, x + 7 * (U.hash(k, 7) - 0.3), FLOOR - 7 - 6 * U.hash(k, 8)); g.stroke(); }
    const edge = g.createLinearGradient(0, 0, 0, 24); edge.addColorStop(0, '#2b1410'); edge.addColorStop(1, '#2b141000'); g.fillStyle = edge; g.fillRect(0, 0, W, 24);
    return c;
  }

  const line = (g, pts, w, color = INK) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const bend = (x, y, u, v, l, side) => { const dx = u - x, dy = v - y, d = Math.min(Math.hypot(dx, dy), l * 1.98) || 1, h = Math.sqrt(Math.max(0, l * l - d * d / 4)); return [x + dx / 2 - dy / d * h * side, y + dy / 2 + dx / d * h * side]; };

  function puppet(g, f, i, t, reach) {
    let x = f.x * M, y = FLOOR, turn = 0;
    if (f.kind === 'thrown' && f.air > 0) { const u = 1 - f.air / 40; x = U.lerp(f.from * M, f.x * M, u); y -= Math.sin(u * Math.PI) * 92; turn = -TAU * 0.75 * u * f.face; }
    else if (f.kind === 'thrown' && f.stun > 0) turn = -Math.PI / 2 * f.face * Math.min(1, f.stun / 12);
    // how far the move is out, 0 to 1
    let out = 0; if (f.move) { const m = MOVES[f.move]; out = f.f <= m.startup ? (f.f / m.startup) ** 2 : f.f <= m.startup + m.active + 3 ? 1 : 1 - (f.f - m.startup - m.active - 3) / (m.recovery - 3); }
    const hurt = f.kind === 'hit' && f.stun > 0 ? f.stun / 22 : 0, strike = f.move === 'strike' ? out : 0, grab = f.move === 'throw' ? out : 0, guard = f.guard ? 1 : 0;
    g.save(); g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = 'rgba(70,28,18,0.6)'; g.lineWidth = 3; if (!turn) { g.beginPath(); g.moveTo(x, y - 60); g.lineTo(x - f.face * 8, H); g.stroke(); }
    g.translate(x, y); if (turn) { g.translate(0, -50); g.rotate(turn); g.translate(0, 50); } g.scale(f.face, 1);
    const bob = Math.sin(t * 4 + i) * 1.5, lean = strike * 26 + grab * 18 - hurt * 20 - guard * 7, hx = lean * 0.45, hy = -62 + bob + strike * 7, sx = lean, sy = hy - 46;
    const s = Math.sin(f.stride * 1.6), lift = Math.max(0, Math.cos(f.stride * 1.6)) * (f.walk ? 9 : 0);
    const foot = [[24 + strike * 26 + (f.walk ? s * 13 : 0), -2 - lift], [-22 - (f.walk ? s * 13 : 0), -2]];
    foot.forEach(([u, v], k) => { line(g, [[hx, hy], bend(hx, hy, u, v, 34, -1), [u, v], [u + 10, v]], k ? 9 : 11); });
    // tail or cape, then the robe with its cut-out light
    g.fillStyle = INK;
    if (i === 0) { g.beginPath(); g.moveTo(hx - 6, hy + 2); g.quadraticCurveTo(-46, hy + 14, -56, hy - 26 + Math.sin(t * 3) * 6); g.quadraticCurveTo(-34, hy - 12, hx - 4, hy - 12); g.fill(); }
    else { g.beginPath(); g.moveTo(sx - 4, sy); g.quadraticCurveTo(-40, hy - 20, -38 + Math.sin(t * 3) * 5, hy + 30); g.lineTo(hx, hy + 4); g.fill(); }
    g.beginPath(); g.moveTo(sx - 15, sy - 4); g.quadraticCurveTo(sx + 4, sy - 12, sx + 17, sy - 2); g.lineTo(hx + 15, hy + 2); g.lineTo(hx + 20, hy + 20); g.quadraticCurveTo(hx, hy + 12, hx - 20, hy + 20); g.lineTo(hx - 13, hy); g.closePath(); g.fill();
    g.fillStyle = TINT[i]; for (let k = 0; k < 3; k++) { const u = k / 2.4, cx = U.lerp(sx, hx, u), cy = U.lerp(sy + 8, hy, u); g.beginPath(); g.moveTo(cx, cy - 5); g.lineTo(cx + 6, cy); g.lineTo(cx, cy + 5); g.lineTo(cx - 6, cy); g.fill(); }
    // head: a fox or a ram
    g.save(); g.translate(sx + 4 - hurt * 6, sy - 24); g.rotate(-hurt * 0.5 + strike * 0.1); g.fillStyle = INK;
    if (i === 0) { g.beginPath(); g.moveTo(-15, 10); g.lineTo(-17, -24); g.lineTo(-4, -12); g.lineTo(7, -25); g.lineTo(10, -6); g.lineTo(32, 6); g.quadraticCurveTo(14, 16, -2, 18); g.fill(); }
    else { g.beginPath(); g.moveTo(-14, 10); g.quadraticCurveTo(-18, -14, 4, -14); g.quadraticCurveTo(24, -6, 28, 8); g.quadraticCurveTo(16, 18, -2, 18); g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.beginPath(); g.arc(-9, -6, 13, -0.9, 3.9, true); g.stroke(); }
    g.fillStyle = '#ffe9ad'; g.beginPath(); g.ellipse(9, 0, 4.5, 2.6, 0.3, 0, TAU); g.fill(); g.restore();
    // arms and staff. The tip of the staff ends at the reach of the strike.
    const tip = reach * M, hand = grab > 0.02 ? [sx + U.lerp(18, 62 - sx * 0.3, grab), sy + 12] : [U.lerp(sx + 24, tip - 78, strike), U.lerp(sy + 24, sy + 12, strike)];
    if (guard) { hand[0] = sx + 27; hand[1] = sy + 16; }
    const angle = guard ? -Math.PI / 2 + 0.12 : U.lerp(-1.05, 0, strike) - hurt * 0.7;
    if (grab < 0.1) {
      const c = Math.cos(angle), q = Math.sin(angle);
      line(g, [[hand[0] - c * 52, hand[1] - q * 52], [hand[0] + c * 72, hand[1] + q * 72]], 5);
      U.circle(g, hand[0] + c * 72, hand[1] + q * 72, 6, INK); U.circle(g, hand[0] + c * 72, hand[1] + q * 72, 2.5, TINT[i]);
    }
    for (const [o, w] of [[-4, 7], [3, 8]]) { const h = [hand[0] + o * (grab > 0.02 ? 0 : Math.cos(angle) * 4), hand[1] + o * (grab > 0.02 ? 2.6 : Math.sin(angle) * 4)]; line(g, [[sx + o, sy + 3], bend(sx + o, sy + 3, h[0], h[1], Math.max(25, Math.hypot(h[0] - sx, h[1] - sy) / 1.9), 1), h], w); if (grab > 0.02) { line(g, [h, [h[0] + 10, h[1] - 5]], 3); line(g, [h, [h[0] + 11, h[1] + 4]], 3); } }
    g.restore();
    return x;
  }

  function icon(g, kind, x, y, s, color) {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = color; g.lineWidth = 3.4; g.lineCap = g.lineJoin = 'round';
    if (kind === 'strike') { line(g, [[-10, 8], [9, -7]], 4, color); U.circle(g, 9, -7, 4, color); line(g, [[2, -11], [0, -15]], 2, color); line(g, [[13, 1], [17, 3]], 2, color); }
    else if (kind === 'block') { g.beginPath(); g.moveTo(-9, -9); g.quadraticCurveTo(0, -9, 0, -12); g.quadraticCurveTo(0, -9, 9, -9); g.quadraticCurveTo(10, 6, 0, 12); g.quadraticCurveTo(-10, 6, -9, -9); g.fill(); }
    else { for (let k = -1.5; k <= 1.5; k++) line(g, [[k * 4.6, 0], [k * 5.4, -10 + Math.abs(k) * 1.5]], 3.6, color); line(g, [[-8, 4], [-12, -2]], 3.4, color); g.beginPath(); g.roundRect(-9, -2, 18, 13, 5); g.fill(); }
    g.restore();
  }

  define('fighting-games', {
    h: H,
    hint: 'Block stops a strike, a throw beats a block, a strike stops a throw. The circles grow with the plans the right puppet trusts. Turn throws off and watch how long nobody scores.',
    play: { controls: 'arrow keys, A to strike, S to throw, or the buttons', tap: 'steer' },
    params: [
      { k: 'throws', label: 'Throws allowed', type: 'bool', v: true },
      { k: 'reach', label: 'Reach of a strike', min: 1, max: 2.4, step: 0.1, v: 1.6, unit: ' m' },
      { k: 'speed', label: 'Speed of the fight', min: 0.2, max: 1, step: 0.1, v: 0.6, unit: 'x' },
    ],
    init: () => ({ t: 0, frame: 0, acc: 0, stop: 0, auto: true, rnd: U.rng(5), men: [fighter(2.2, 1), fighter(4.8, -1)], since: 0, link: null, flash: null, first: null, tap: null, held: null, size: [0.33, 0.33, 0.33] }),

    update(S, dt, P, I) {
      S.t += dt; S.since += dt; S.auto = I.auto;
      const m = I.mouse, over = m.y > BY - 6 ? BUTTONS.findIndex((_, i) => m.x >= BX(i) && m.x < BX(i) + BW) : -1;
      const on = (i) => m.down && over === i || I.keys.has(BUTTONS[i][2]) || (i === 2 && I.keys.has('Space'));
      if (m.clicked && over >= 2) S.tap = BUTTONS[over][0];
      if (I.pressed.has('KeyA') || I.pressed.has('Space')) S.tap = 'strike'; if (I.pressed.has('KeyS')) S.tap = 'throw';
      if (S.tap) S.tapAge = 0; S.tapAge = (S.tapAge || 0) + dt;
      const a = S.men[0];
      S.acc = Math.min(S.acc + dt * 60 * P.speed, 8);
      while (S.acc >= 1) {
        S.acc--;
        const human = I.auto ? null : { walk: on(0) ? -1 : on(1) ? 1 : 0, guard: on(0), act: S.tap };
        const free = !a.move && !a.stun && !S.stop;
        step(S, P, human); if (free) S.tap = null;
      }
      if (S.tapAge > 0.35) S.tap = null;    // a press waits a moment, so an early one still counts
      S.held = I.auto ? [a.guard, a.walk > 0, a.move === 'strike', a.move === 'throw'] : [on(0), on(1), on(2) || a.move === 'strike', on(3) || a.move === 'throw'];
      for (const o of [S.link, S.flash, S.first]) if (o) o.age += dt;
      for (const f of S.men) f.pop = Math.max(0, f.pop - dt * 2.5);
      odds(S.men[1], P).forEach((v, k) => { S.size[k] += (v - S.size[k]) * Math.min(1, dt * 4); });
    },

    draw(ctx, S, P) {
      cloth ||= paint(); ctx.drawImage(cloth, 0, 0, W, H);
      ctx.fillStyle = `rgba(70,20,8,${0.05 + 0.05 * U.noise1(S.t * 5, 3)})`; ctx.fillRect(0, 0, W, H);

      // the triangle: who beats whom
      for (const p of PLANS) {
        const q = BEATS[p], [x, y] = NODE[p], [u, v] = NODE[q], lit = S.link && S.link.win === p && S.link.lose === q && S.link.age < 1.1, gone = !P.throws && (p === 'throw' || q === 'throw');
        const d = Math.hypot(u - x, v - y), ax = (u - x) / d, ay = (v - y) / d, r1 = 16 + 15 * S.size[PLANS.indexOf(p)], r2 = 21 + 15 * S.size[PLANS.indexOf(q)];
        ctx.globalAlpha = gone ? 0.18 : lit ? 1 : 0.5; U.arrow(ctx, x + ax * r1, y + ay * r1, u - ax * r2, v - ay * r2, lit ? '#b3261e' : INK, lit ? 6 : 3); ctx.globalAlpha = 1;
      }
      PLANS.forEach((p, k) => { const [x, y] = NODE[p], r = 13 + 15 * S.size[k], gone = p === 'throw' && !P.throws; ctx.globalAlpha = gone ? 0.25 : 1; U.circle(ctx, x, y, r, INK); icon(ctx, p, x, y, r / 21, '#ffe2a0'); ctx.globalAlpha = 1; });

      S.men.forEach((f, i) => {
        const x = i ? W - 34 : 34; ctx.save(); ctx.translate(x, 50); ctx.scale(1 + f.pop * 0.5, 1 + f.pop * 0.5);
        U.text(ctx, String(f.points), 0, 12, INK, 34, i ? 'right' : 'left'); ctx.restore();
      });
      const xs = [puppet(ctx, S.men[1], 1, S.t, P.reach)]; xs.unshift(puppet(ctx, S.men[0], 0, S.t, P.reach));

      // the reach of the left puppet, on the ground
      const x0 = S.men[0].x * M, face = S.men[0].face, gap = Math.abs(S.men[0].x - S.men[1].x);
      for (const [reach, label, color, show] of [[P.reach, 'strike', '#ff9a6b', true], [0.9, 'throw', '#ffe2a0', P.throws]]) {
        if (!show) continue; const near = gap <= reach, y = label === 'strike' ? FLOOR + 9 : FLOOR + 21;
        ctx.globalAlpha = near ? 1 : 0.45; ctx.fillStyle = color; ctx.fillRect(Math.min(x0, x0 + face * reach * M), y - 2, reach * M, 4); ctx.fillRect(x0 + face * reach * M - 1.5, y - 6, 3, 12);
        U.text(ctx, label, x0 + face * (reach * M + 7), y + 4, color, 11, face > 0 ? 'left' : 'right'); ctx.globalAlpha = 1;
      }

      if (S.flash && S.flash.age < 0.3) {
        const u = S.flash.age / 0.3, n = S.flash.blocked ? 6 : 11, r = (S.flash.blocked ? 30 : 58) * (0.4 + u * 0.6);
        ctx.save(); ctx.translate(U.clamp(S.flash.x, 20, W - 20), FLOOR - 92); ctx.globalAlpha = 1 - u; ctx.strokeStyle = S.flash.blocked ? '#fff3cf' : '#b3261e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let k = 0; k < n; k++) { const a = k / n * TAU + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke(); } ctx.restore();
      }
      if (S.first && S.first.by && S.first.age < 1) U.tag(ctx, U.clamp(xs[S.first.who], 70, W - 70), FLOOR - 164, `First by ${S.first.by} frames`, '#ffe2a0');
      if (S.since > 6) U.tag(ctx, 320, 74, `No point for ${Math.floor(S.since)} s`, C.bad);

      BUTTONS.forEach(([k, label], i) => {
        const on = S.held?.[i], off = k === 'throw' && !P.throws; ctx.globalAlpha = off ? 0.35 : 1;
        ctx.fillStyle = on ? '#ffcf70' : '#5a2c1d'; ctx.beginPath(); ctx.roundRect(BX(i), BY + (on ? 2 : 0), BW, BH - 2, 9); ctx.fill();
        ctx.strokeStyle = on ? '#fff0c2' : '#8d4a2e'; ctx.lineWidth = 1.5; ctx.stroke();
        U.text(ctx, label, BX(i) + BW / 2, BY + 26 + (on ? 2 : 0), on ? INK : '#ffe2a0', 13.5, 'center'); ctx.globalAlpha = 1;
      });
    },
  });
})();
