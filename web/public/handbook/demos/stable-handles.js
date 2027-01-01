// Stable handles. A toy shelf of numbered lockers in space: the game's objects live in slots, and a missile remembers only the slot.
// The drone it chases is shot first, and a friend moves into the same slot. The generation stamped on the slot tells the missile.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400;
  const SLOTS = 5, SHELF = 316, WIDE = 112, LEFT = (W - SLOTS * WIDE) / 2;
  const RED = '#ff6f61', FRIEND = '#57d8c4', GOLD = '#ffd470', INK = '#1d1838';
  const FLIGHT = 205; // speed of a missile, in pixels for each second
  const slotX = (i) => LEFT + (i + 0.5) * WIDE;

  // The table of the lesson: spawn takes a free slot, destroy raises its generation, get compares the two.
  function spawn(S, object) {
    const i = S.free.pop();
    if (i == null) return null;
    Object.assign(S.slots[i], { object, alive: true, flash: 1 });
    object.slot = i; object.born = 0;
    return { index: i, generation: S.slots[i].generation };
  }
  function destroy(S, i) {
    const s = S.slots[i];
    if (!s.alive) return;
    s.alive = false; s.generation++; s.flash = 1; S.free.push(i);
  }
  function get(S, handle, check) {
    const s = S.slots[handle.index];
    if (!s.alive || (check && s.generation !== handle.generation)) return null;
    return s.object;
  }

  const craft = (kind, x, y, seed) => ({ kind, x, y, hx: x, hy: y, seed, born: 1 });

  function start(S) {
    S.slots = Array.from({ length: SLOTS }, () => ({ object: null, alive: false, generation: 0, flash: 0 }));
    S.free = [4, 3, 2, 1, 0];
    S.shots = []; S.bursts = []; S.next = null; S.stage = 0; S.clock = 0;
    spawn(S, craft('friend', 92, 208, 1)); spawn(S, craft('drone', 250, 82, 2)); spawn(S, craft('drone', 452, 104, 3)); spawn(S, craft('friend', 575, 226, 4));
  }

  function boom(S, x, y, color, size = 1) {
    S.bursts.push({ x, y, color, size, t: 0 });
    for (let i = 0; i < 16 * size; i++) { const a = S.rand() * 6.28, v = 40 + S.rand() * 130 * size; S.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + S.rand() * 0.5, color: S.rand() > 0.4 ? color : GOLD }); }
  }

  function launch(S, i, P) {
    const s = S.slots[i], both = P.kind === 'One of each';
    for (const check of [false, true]) if (both || check === (P.kind === 'Slot and number')) S.shots.push({ x: 320, y: 270, check, angle: -Math.PI / 2 + (both ? (check ? 0.55 : -0.55) : 0), handle: { index: i, generation: s.generation }, first: s.object, trail: [], lost: false, t: 0, empty: 0 });
  }
  const say = (S, text, x, y, good) => { S.notes = S.notes.filter((n) => Math.hypot(n.x - x, n.y - y) > 60); S.notes.push({ text, x, y, color: good ? '#9df0b4' : '#ffb0a5', t: 0 }); };

  // A friend takes the place of whatever was shot, in the slot that was freed last.
  function replace(S, i) {
    const o = S.slots[i].object;
    boom(S, o.x, o.y, o.kind === 'drone' ? RED : FRIEND, 1.2);
    destroy(S, i);
    S.queue = 0.75;
    // The place farthest from everybody else, so that no two ships overlap.
    let spot = [350, 150], best = -1;
    for (let k = 0; k < 12; k++) {
      const x = 90 + S.rand() * 460, y = 70 + S.rand() * 130, gap = Math.min(...S.slots.map((s) => (s.object ? Math.hypot(s.object.x - x, s.object.y - y) : 999)), 170);
      if (gap > best) { best = gap; spot = [x, y]; }
    }
    S.next = craft('friend', ...spot, S.rand() * 9);
  }

  function craftArt(ctx, o, t) {
    const pop = 1 + Math.max(0, 0.35 - o.born) * 1.6, grow = Math.min(1, o.born * 5) * pop, tint = o.kind === 'drone' ? RED : FRIEND;
    ctx.save(); ctx.translate(o.x, o.y); ctx.scale(grow, grow); ctx.rotate(Math.sin(t * 1.7 + o.seed) * 0.08);
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    if (o.kind === 'drone') {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#b53c50'; ctx.beginPath(); ctx.moveTo(s * 14, -6); ctx.lineTo(s * 42, -18); ctx.lineTo(s * 34, 4); ctx.lineTo(s * 42, 20); ctx.lineTo(s * 14, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = tint; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffa491'; ctx.beginPath(); ctx.ellipse(-6, -11, 9, 5, -0.5, 0, 7); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 4, 11, 0, 7); ctx.fill();
      ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(Math.sin(t * 1.3 + o.seed) * 4, 4, 5, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#ffb45e'; ctx.beginPath(); ctx.moveTo(-10, 20); ctx.lineTo(0, 34 + Math.sin(t * 30) * 5); ctx.lineTo(10, 20); ctx.fill();
      ctx.fillStyle = '#2f9f9a'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 15, -2); ctx.lineTo(s * 33, 20); ctx.lineTo(s * 13, 20); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(0, -31); ctx.quadraticCurveTo(22, -10, 15, 21); ctx.lineTo(-15, 21); ctx.quadraticCurveTo(-22, -10, 0, -31); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff6df'; ctx.beginPath(); ctx.arc(0, -3, 10, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 4, -4, 1.8, 0, 7); ctx.fill(); }
      ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, -2, 4, 0.5, 2.6); ctx.stroke();
    }
    ctx.restore();
  }

  function missileArt(ctx, m, t) {
    ctx.lineCap = 'round';
    for (let i = 1; i < m.trail.length; i++) { const k = i / m.trail.length; ctx.strokeStyle = m.lost ? `rgba(190,190,220,${k * 0.5})` : `rgba(255,190,110,${k * 0.8})`; ctx.lineWidth = k * 9; ctx.beginPath(); ctx.moveTo(...m.trail[i - 1]); ctx.lineTo(...m.trail[i]); ctx.stroke(); }
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.angle); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
    if (!m.lost) { ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(-15, -5); ctx.lineTo(-27 - Math.sin(t * 40) * 4, 0); ctx.lineTo(-15, 5); ctx.fill(); }
    ctx.fillStyle = m.check ? '#2f9a66' : '#b53c50'; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-21, -16); ctx.lineTo(-17, 0); ctx.lineTo(-21, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = m.check ? '#7be8a4' : '#ff8d80'; ctx.beginPath(); ctx.moveTo(-15, -7); ctx.lineTo(6, -7); ctx.quadraticCurveTo(20, -4, 21, 0); ctx.quadraticCurveTo(20, 4, 6, 7); ctx.lineTo(-15, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  let back;
  function backdrop() {
    back = document.createElement('canvas'); back.width = W * 2; back.height = H * 2;
    const c = back.getContext('2d'); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, SHELF); sky.addColorStop(0, '#2b2358'); sky.addColorStop(0.6, '#54397f'); sky.addColorStop(1, '#a3558a');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,240,220,${0.25 + U.hash(i, 3) * 0.6})`; c.beginPath(); c.arc(U.hash(i, 1) * W, U.hash(i, 2) * 260, 0.5 + U.hash(i, 4) * 1.3, 0, 7); c.fill(); }
    const ball = c.createRadialGradient(478, 20, 10, 510, 50, 95); ball.addColorStop(0, '#ffcf9b'); ball.addColorStop(0.6, '#ee8f86'); ball.addColorStop(1, '#a04f86');
    c.fillStyle = ball; c.beginPath(); c.arc(530, 40, 62, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,225,190,.55)'; c.lineWidth = 6; c.beginPath(); c.ellipse(530, 40, 100, 20, -0.25, -0.35, 3.5); c.stroke();
    const wood = c.createLinearGradient(0, SHELF - 30, 0, H); wood.addColorStop(0, '#332a63'); wood.addColorStop(1, '#1f1942');
    c.fillStyle = wood; c.fillRect(0, SHELF - 18, W, H); c.fillStyle = '#6b58a8'; c.fillRect(0, SHELF - 18, W, 4);
  }

  function slotArt(ctx, S, i, aimed) {
    const s = S.slots[i], x = LEFT + i * WIDE + 5, y = SHELF, w = WIDE - 10, h = 76, o = s.alive ? s.object : null;
    ctx.fillStyle = s.flash > 0.5 ? '#f7e3ff' : s.flash > 0 ? '#8f7bd0' : '#4b3f86'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.fillStyle = '#15112e'; ctx.beginPath(); ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 8); ctx.fill();
    if (aimed) { ctx.strokeStyle = aimed; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.stroke(); }
    if (o) { ctx.save(); ctx.translate(x + 30, y + 37); ctx.scale(0.5, 0.5); craftArt(ctx, { ...o, x: 0, y: 0 }, S.t); ctx.restore(); }
    U.text(ctx, `slot ${i}`, x + w - 12, y + 24, '#b9addf', 11.5, 'right');
    U.text(ctx, `#${s.generation}`, x + w - 12, y + 54, s.flash > 0 ? '#ffffff' : GOLD, 24 + s.flash * 6, 'right');
  }

  define('stable-handles', {
    h: H,
    tip: 'Tap a ship: a missile, then a swap',
    hint: 'Two missiles chase a red drone. It dies on the way, and a friend moves into its slot. The red missile remembers only the slot. The green one also remembers the number on it. Tap a ship to fire at it, and tap it again to swap it on the way.',
    params: [
      { k: 'kind', label: 'Missile remembers', type: 'select', options: ['One of each', 'Slot only', 'Slot and number'], v: 'One of each' },
      { k: 'lost', label: 'When the target is gone', type: 'select', options: ['New drone', 'Fizzle', 'Fly on'], v: 'New drone' },
    ],
    init() { const S = { t: 0, rand: U.rng(3), bits: [], queue: 0, next: null, notes: [] }; start(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt;
      for (const s of S.slots) { s.flash = Math.max(0, s.flash - dt * 1.6); if (s.object) s.object.born += dt; }
      S.slots.forEach(({ object: o, alive }) => { if (alive) { o.x = o.hx + Math.sin(S.t * 0.9 + o.seed * 2) * 16; o.y = o.hy + Math.cos(S.t * 1.2 + o.seed) * 9; } });

      if (I.auto) { // one story: launch, the target dies, a friend takes the slot, the missile arrives
        if (S.stage === 0 && S.clock > 0.3) { launch(S, 1, P); S.stage = 1; S.clock = 0; }
        else if (S.stage === 1 && S.clock > 0.75) { const m = S.shots[0]; if (m && S.slots[m.handle.index].alive) replace(S, m.handle.index); S.stage = 2; S.clock = 0; }
        else if (S.stage === 2 && !S.shots.length && S.clock > 2) { S.stage = 3; S.clock = 0; }
        else if (S.stage === 3 && S.clock > 1.4) start(S);
      } else if (I.mouse.clicked) {
        let best = -1, near = 48;
        S.slots.forEach((s, i) => { if (!s.alive) return; const d = Math.hypot(s.object.x - I.mouse.x, s.object.y - I.mouse.y); if (d < near) { near = d; best = i; } });
        if (I.mouse.y > SHELF) { const i = Math.floor((I.mouse.x - LEFT) / WIDE); if (S.slots[i]?.alive) best = i; }
        if (best >= 0) {
          if (S.shots.some((m) => !m.lost && m.handle.index === best)) { if (!S.next) replace(S, best); }
          else if (S.shots.length < 6) launch(S, best, P);
        }
      } else if (!S.shots.length && !S.next && !S.slots.some((s) => s.alive && s.object.kind === 'drone')) { S.idle = (S.idle || 0) + dt; if (S.idle > 1.5) { S.idle = 0; start(S); } }

      if (S.next && (S.queue -= dt) < 0) { spawn(S, S.next); S.next = null; }

      for (const m of S.shots) {
        m.t += dt;
        let target = m.lost ? null : get(S, m.handle, m.check);
        // With no check, an empty slot still holds the old object, so the missile goes on to where the drone was.
        const ghost = !m.lost && !target && !m.check ? S.slots[m.handle.index].object : null;
        if (!target && !ghost && !m.lost) {
          say(S, 'number changed!', m.x + 60, m.y - 48, true);
          const other = S.slots.findIndex((s) => s.alive && s.object.kind === 'drone');
          if (P.lost === 'New drone' && other >= 0) { m.handle = { index: other, generation: S.slots[other].generation }; m.first = S.slots[other].object; target = m.first; }
          else { m.lost = true; m.t = 0; }
        }
        if (target && target !== m.first && !m.fooled) { m.fooled = true; say(S, 'same slot, new target', m.x - 70, m.y - 44, false); }
        if (ghost && (m.empty += dt) > 1.8) { m.lost = true; m.t = 0; }
        const to = target || ghost;
        if (to) {
          const turn = Math.atan2(to.y - m.y, to.x - m.x) - m.angle;
          m.angle += U.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -(2.6 + m.t) * dt, (2.6 + m.t) * dt);
          if (target && target.born > 0.3 && Math.hypot(target.x - m.x, target.y - m.y) < 27) {
            m.dead = true; const friend = target.kind === 'friend';
            boom(S, target.x, target.y, friend ? FRIEND : RED, 1.5); destroy(S, m.handle.index);
            say(S, friend ? 'hit a friend!' : 'hit a drone', target.x, target.y - 34, !friend);
          }
        }
        const pace = m.lost && P.lost !== 'Fly on' ? Math.max(0, 1 - m.t) : ghost ? 0.4 : 1;
        m.x += Math.cos(m.angle) * FLIGHT * pace * dt; m.y += Math.sin(m.angle) * FLIGHT * pace * dt;
        m.trail.push([m.x, m.y]); if (m.trail.length > 26) m.trail.shift();
        if (m.lost && P.lost !== 'Fly on' && m.t > 0.9) { m.dead = true; boom(S, m.x, m.y, '#c9c3e6', 0.5); }
        if (m.x < -60 || m.x > W + 60 || m.y < -60 || m.y > SHELF - 10 || m.t > 14) m.dead = true;
      }
      S.shots = S.shots.filter((m) => !m.dead);
      for (const b of S.bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2 * dt; b.vy *= 1 - 2 * dt; }
      S.bits = S.bits.filter((b) => b.life > 0);
      for (const b of S.bursts) b.t += dt; S.bursts = S.bursts.filter((b) => b.t < 0.5);
      for (const n of S.notes) n.t += dt; S.notes = S.notes.filter((n) => n.t < 1.5);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!back) backdrop();
      ctx.drawImage(back, 0, 0, W, H);

      const aimed = {};
      for (const m of S.shots) {
        if (m.lost) continue;
        const s = S.slots[m.handle.index], stale = s.generation !== m.handle.generation, tint = stale ? RED : GOLD;
        aimed[m.handle.index] = tint;
        const o = s.object, x = slotX(m.handle.index);
        ctx.strokeStyle = tint; ctx.lineWidth = 2; ctx.setLineDash([3, 7]); ctx.lineDashOffset = -S.t * 30; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, SHELF); ctx.lineTo(o.x, o.y + 30); ctx.stroke(); ctx.setLineDash([]);
        const r = 40 + Math.sin(S.t * 7) * 2; ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(o.x, o.y, r, S.t + k * 1.571, S.t + k * 1.571 + 0.8); ctx.stroke(); }
      }
      // The launcher, a small moon in front of the shelf.
      ctx.fillStyle = '#7566b5'; ctx.beginPath(); ctx.ellipse(320, SHELF - 16, 54, 24, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#a597e0'; ctx.beginPath(); ctx.roundRect(309, SHELF - 54, 22, 24, 6); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(320, SHELF - 53, 9, 3.5, 0, 0, 7); ctx.fill();

      for (const s of S.slots) if (s.alive) craftArt(ctx, s.object, S.t);
      for (const m of S.shots) missileArt(ctx, m, S.t);
      for (const b of S.bursts) { const k = b.t / 0.5; ctx.strokeStyle = b.color; ctx.globalAlpha = 1 - k; ctx.lineWidth = 10 * (1 - k); ctx.beginPath(); ctx.arc(b.x, b.y, 12 + 50 * b.size * Math.sqrt(k), 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
      for (const b of S.bits) { ctx.fillStyle = b.color; const r = 5 * Math.min(1, b.life * 2); ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 7); ctx.fill(); }
      for (let i = 0; i < SLOTS; i++) slotArt(ctx, S, i, aimed[i]);

      // What each missile remembers, on a ticket beside it.
      for (const m of S.shots) {
        if (m.lost) continue;
        const stale = S.slots[m.handle.index].generation !== m.handle.generation, wide = m.check ? 92 : 54, x = U.clamp(m.check ? m.x + 24 : m.x - 24 - wide, 6, W - wide - 8), y = U.clamp(m.y + 20, 6, SHELF - 46);
        ctx.fillStyle = 'rgba(20,12,45,.35)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 3, wide, 24, 5); ctx.fill();
        ctx.fillStyle = '#fff3da'; ctx.beginPath(); ctx.roundRect(x, y, wide, 24, 5); ctx.fill();
        U.text(ctx, `slot ${m.handle.index}`, x + 8, y + 17, INK, 13);
        if (m.check) U.text(ctx, `#${m.handle.generation}`, x + wide - 7, y + 17, stale ? '#d23c3c' : '#8a5a00', 14, 'right');
        
      }
      for (const n of S.notes) {
        ctx.font = U.font(15, 700); const w = ctx.measureText(n.text).width + 22, x = U.clamp(n.x - w / 2, 6, W - w - 6), y = U.clamp(n.y - 20 - Math.min(0.3, n.t) * 40, 6, 250);
        ctx.globalAlpha = Math.min(1, (1.5 - n.t) * 4); ctx.fillStyle = n.color; ctx.beginPath(); ctx.roundRect(x, y, w, 26, 13); ctx.fill();
        ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.fillText(n.text, x + w / 2, y + 18.5); ctx.globalAlpha = 1;
      }
    },
  });
})();
