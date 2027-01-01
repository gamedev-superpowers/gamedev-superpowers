// A robot rides a rubber duck across a bath and jumps for the shelf. The duck carries it and its speed goes into the jump.
// The pink dots are the same jump without that speed, simulated with the same step.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 380, STEP = 1 / 60, G = 1100, JUMP = 440, RUN = 95, BOX = 24, TALL = 44, WATER = 292;
  const RIM = { x: 0, w: 96, y: 236 }, SHELF = { x: 542, w: 98, y: 236 }, DECK = 84, LOW = 104, HIGH = 352, LIFT = 0.1, HOP = 2 * JUMP / G; // HOP: seconds in the air

  // The left end of the deck and its height, at a time in seconds.
  const path = (t, P) => ({ x: (LOW + HIGH) / 2 - Math.cos(t * P.speed / ((HIGH - LOW) / 2)) * (HIGH - LOW) / 2, y: 246 + Math.sin(t * 2.6) * 4 });

  let bath = null;
  function paint() {
    bath = document.createElement('canvas'); bath.width = W * 2; bath.height = H * 2;
    const c = bath.getContext('2d'); c.scale(2, 2);
    c.fillStyle = '#8fc7c4'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 14; x++) {
      const r = U.hash(x, y, 4); c.fillStyle = r > 0.86 ? '#f6c9b6' : r > 0.5 ? '#b9e0da' : '#aed9d4';
      c.beginPath(); c.roundRect(x * 48 - 14, y * 48 - 20, 45, 45, 4); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.30)'; c.fillRect(x * 48 - 10, y * 48 - 17, 37, 2);
    }
    c.fillStyle = '#e9fbff'; c.strokeStyle = '#fffaf0'; c.lineWidth = 9; c.beginPath(); c.arc(318, 88, 54, 0, 7); c.fill(); c.stroke();
    const sky = c.createLinearGradient(0, 34, 0, 142); sky.addColorStop(0, '#f8b98f'); sky.addColorStop(1, '#fde6bd'); c.fillStyle = sky; c.beginPath(); c.arc(318, 88, 49, 0, 7); c.fill();
    c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(334, 98, 15, 0, 7); c.fill();
    c.fillStyle = '#fffaf0'; c.fillRect(315, 38, 5, 100); c.fillRect(268, 86, 100, 5);
    const shade = c.createLinearGradient(0, 0, 0, H); shade.addColorStop(0, 'rgba(20,70,90,0)'); shade.addColorStop(1, 'rgba(20,70,90,0.28)'); c.fillStyle = shade; c.fillRect(0, 0, W, H);
    for (const r of [RIM, SHELF]) {
      const x = r === RIM ? -20 : r.x, w = r.w + 20;
      c.fillStyle = 'rgba(20,60,80,0.18)'; c.beginPath(); c.roundRect(x - 6, r.y + 8, w + 12, H, 14); c.fill();
      c.fillStyle = '#e4dccd'; c.beginPath(); c.roundRect(x, r.y + 6, w, H, 10); c.fill();
      c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(x - 2, r.y, w + 4, 20, 9); c.fill();
      c.fillStyle = 'rgba(150,120,100,0.20)'; c.fillRect(x + 2, r.y + 19, w - 4, 4);
    }
    // soap on the shelf, a bottle on the rim
    c.fillStyle = '#f2a0ae'; c.beginPath(); c.roundRect(594, 218, 38, 18, 8); c.fill(); c.fillStyle = '#fbc7cf'; c.beginPath(); c.roundRect(597, 220, 32, 6, 3); c.fill();
    c.fillStyle = '#e2725b'; c.beginPath(); c.roundRect(6, 190, 24, 46, 6); c.fill(); c.fillStyle = '#fff4dc'; c.fillRect(6, 206, 24, 16); c.fillStyle = '#47606b'; c.fillRect(13, 180, 10, 11);
  }

  const start = () => ({ x: 62, feet: RIM.y, vx: 0, vy: 0, on: 'rim', lift: 0, liftTime: 0, face: 1, run: 0, state: 'go', wait: 0, squash: 0 });

  // Where a body lands: the top it reaches from above, or null.
  function landing(b, before, tops) {
    for (const s of tops) if (b.x + BOX / 2 - 4 > s.x && b.x - BOX / 2 + 4 < s.x + s.w && before <= s.was + 0.01 && b.feet >= s.y) return s;
    return null;
  }

  // The flight of a jump with a given sideways speed, as points, and whether it reaches the shelf. It may come down on the duck again.
  function flight(S, P, b, vx, vy) {
    const f = { x: b.x, feet: b.feet }, points = [];
    for (let k = 0; k < 120; k++) {
      const before = f.feet; f.x += vx * STEP; vy += G * STEP; f.feet += vy * STEP;
      if (f.x + BOX / 2 > SHELF.x && f.feet > SHELF.y + 0.01 && before > SHELF.y + 0.01) f.x = SHELF.x - BOX / 2;
      if (k % 3 === 0) points.push([f.x, f.feet]);
      if (landing(f, before, [{ ...SHELF, was: SHELF.y }])) return { points, made: true };
      const now = path(S.clock + k * STEP, P), old = path(S.clock + (k - 1) * STEP, P);
      if (f.feet > WATER + 12 || landing(f, before, [{ x: now.x, w: DECK, y: now.y, was: old.y }])) return { points, made: false };
    }
    return { points, made: false };
  }

  function jump(S, P, dir) {
    const b = S.hero, kept = b.liftTime > 0 ? b.lift : 0, vx = dir * RUN;
    b.vy = -JUMP; b.vx = vx + (P.keep ? U.clamp(kept, -P.cap, P.cap) : 0);
    if (Math.abs(kept) > 5) { S.ghost = flight(S, P, b, P.keep ? vx : vx + U.clamp(kept, -P.cap, P.cap), -JUMP); S.real = []; S.age = 0; S.said = Math.round(P.keep ? U.clamp(kept, -P.cap, P.cap) : 0); S.from = { x: b.x, y: b.feet }; }
    b.on = null; b.liftTime = 0; b.squash = 1; b.state = 'fly';
  }

  function step(S, P, ask, auto) {
    const b = S.hero, old = path(S.clock, P); S.clock += STEP;
    const now = path(S.clock, P), v = (now.x - old.x) / STEP, rider = b.on === 'duck';
    S.duck = now; S.v = v;
    if (b.state === 'wet') { b.wait += STEP; b.feet += 26 * STEP; if (b.wait > 1.3) { S.hero = start(); } return; }
    // The duck moves first and takes its rider along by the same amount. Then the rider walks.
    if (rider) {
      if (P.carry) b.x += now.x - old.x;
      b.feet = now.y; b.lift = v; b.liftTime = LIFT;
    } else b.liftTime -= STEP;

    let dir = ask.dir, wants = ask.jump;
    if (auto) {
      dir = 0; wants = false;
      if (b.on === 'rim') {
        if (b.x < 82) dir = 1;
        else { const meet = b.x + RUN * HOP - path(S.clock + HOP, P).x; if (meet > 22 && meet < DECK - 12) { dir = 1; wants = true; } }
      } else if (rider) {
        b.wait += STEP;
        const middle = now.x + DECK - 18; if (P.carry && Math.abs(middle - b.x) > 4) dir = Math.sign(middle - b.x);
        // It always plans with the boost, so that without it the same jump shows what is missing.
        if (v > 20 && flight(S, P, b, RUN + U.clamp(v, -P.cap, P.cap), -JUMP).made && now.x > 250) { wants = true; dir = 1; }
        else if (v > 0 && now.x > HIGH - 8) { wants = true; dir = 1; }
      } else if (b.on === 'shelf') { b.wait += STEP; if (b.wait > 1.5) { S.hero = start(); return; } if (b.x < 572) dir = 1; }
      else if (b.state === 'fly') dir = Math.sign(b.vx);
    }
    const before = b.feet;
    if (wants && b.on) { jump(S, P, dir); b.wait = 0; }
    if (b.on) {
      b.x += dir * RUN * STEP; b.run = dir ? b.run + STEP * 7 : 0;
      const s = b.on === 'rim' ? RIM : b.on === 'shelf' ? SHELF : { x: now.x, w: DECK };
      if (b.x + BOX / 2 - 4 < s.x || b.x - BOX / 2 + 4 > s.x + s.w) { b.on = null; b.vy = 0; b.vx = 0; b.state = 'fly'; }
    } else {
      b.x += b.vx * STEP; b.vy += G * STEP; b.feet += b.vy * STEP;
      if (!auto && dir) b.vx = U.clamp(b.vx + dir * 260 * STEP, Math.min(b.vx, -RUN), Math.max(b.vx, RUN));
      const wall = b.feet > SHELF.y + 0.01 && before > SHELF.y + 0.01;
      if (wall && b.x + BOX / 2 > SHELF.x) { b.x = SHELF.x - BOX / 2; b.vx = 0; }
      if (wall && b.x - BOX / 2 < RIM.w) { b.x = RIM.w + BOX / 2; b.vx = 0; }
      if (S.real && S.age < 2 && S.real.length < 60 && S.beat++ % 3 === 0) S.real.push([b.x, b.feet]);
      const s = landing(b, before, [{ ...RIM, was: RIM.y, name: 'rim' }, { ...SHELF, was: SHELF.y, name: 'shelf' }, { x: now.x, w: DECK, y: now.y, was: old.y, name: 'duck' }]);
      if (s && b.vy >= 0) { b.on = s.name; b.feet = s.y; b.vy = 0; b.vx = 0; b.squash = 1; b.wait = 0; b.state = 'go'; if (s.name === 'shelf') { S.won++; U.fx.add(S.bits, b.x, b.feet, 18, { speed: 170, spread: 3, life: 0.8, color: '#ffd166', r: 4, g: 260 }); } }
      else if (b.feet > WATER + 12) { b.state = 'wet'; b.wait = 0; S.ring = { x: b.x, age: 0 }; U.fx.add(S.bits, b.x, WATER, 26, { speed: 230, spread: 1.6, life: 0.8, color: '#eafcff', r: 4, g: 520 }); }
    }
    b.x = U.clamp(b.x, 14, W - 14);
    if (dir) b.face = dir;
  }

  function duck(ctx, x, y, tilt, face) {
    ctx.save(); ctx.translate(x + DECK / 2, y); ctx.rotate(tilt); ctx.scale(face, 1);
    ctx.fillStyle = '#d9921c'; ctx.beginPath(); ctx.moveTo(-54, -6); ctx.bezierCurveTo(-50, 60, 46, 62, 52, 12); ctx.bezierCurveTo(50, 2, 44, 0, 40, 0); ctx.lineTo(-38, 0); ctx.bezierCurveTo(-46, 0, -50, -4, -54, -6); ctx.fill();
    ctx.fillStyle = '#ffc93c'; ctx.beginPath(); ctx.moveTo(-58, -12); ctx.bezierCurveTo(-52, 46, 42, 50, 52, 10); ctx.bezierCurveTo(50, 2, 44, 0, 40, 0); ctx.lineTo(-38, 0); ctx.bezierCurveTo(-46, 0, -52, -4, -58, -12); ctx.fill();
    U.circle(ctx, 56, -14, 21, '#ffc93c'); U.circle(ctx, 50, -21, 9, '#ffdd74');
    ctx.fillStyle = '#f0703a'; ctx.beginPath(); ctx.moveTo(72, -18); ctx.quadraticCurveTo(92, -16, 90, -9); ctx.quadraticCurveTo(80, -3, 72, -7); ctx.fill();
    U.circle(ctx, 62, -19, 3.6, '#3a2a22'); U.circle(ctx, 63, -20.3, 1.2, '#ffffff');
    ctx.fillStyle = '#f0ad25'; ctx.beginPath(); ctx.moveTo(-30, 12); ctx.bezierCurveTo(-26, 34, 14, 36, 24, 14); ctx.bezierCurveTo(6, 20, -12, 18, -30, 12); ctx.fill();
    ctx.fillStyle = '#ffe48f'; ctx.fillRect(-36, 0, 74, 3);
    ctx.restore();
  }

  function water(ctx, t, y, color, a, k) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(RIM.w, H);
    for (let x = RIM.w; x <= SHELF.x; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.045 + t * a + k) * 3.5);
    ctx.lineTo(SHELF.x, H); ctx.fill();
  }

  function dots(ctx, points, color, size) {
    points.forEach(([x, y]) => { if (y < WATER + 10) { U.circle(ctx, x, y - 3, size + 1.5, '#ffffff'); U.circle(ctx, x, y - 3, size, color); } });
  }

  define('moving-platforms', {
    h: H,
    hint: 'Jump from the duck near the far side. Its speed is added to the jump, which is enough to reach the shelf. Switch that off, or let the duck slide out from under the robot.',
    play: { controls: 'left, right and up, or press beside or above the robot', tap: 'steer' },
    params: [
      { k: 'keep', label: 'Jump keeps the duck speed', type: 'bool', v: true },
      { k: 'carry', label: 'Duck carries its rider', type: 'bool', v: true },
      { k: 'speed', label: 'Duck speed', min: 60, max: 260, step: 10, v: 170, unit: ' px/s' },
      { k: 'cap', label: 'Most it can add', min: 0, max: 250, step: 10, v: 250, unit: ' px/s' },
    ],
    init: (P) => ({ t: 0, left: 0, clock: -0.85, hero: { ...start(), x: 80 }, duck: path(-0.85, P), v: 0, ghost: null, real: null, age: 9, said: 0, from: null, beat: 0, won: 0, bits: [], ring: null, jump: 0, speed: P.speed }),
    update(S, dt, P, I) {
      S.t += dt; S.left = Math.min(S.left + dt, 0.1); S.age += dt; S.jump -= dt;
      // The path is a function of time, so a new speed keeps the phase instead of moving the duck in one frame.
      if (S.speed !== P.speed) { S.clock *= S.speed / P.speed; S.speed = P.speed; }
      let dir = 0;
      if (!I.auto) {
        if (I.mouse.down) {
          const dx = I.mouse.x - S.hero.x;
          if (Math.abs(dx) > 16) dir = Math.sign(dx);
          if (I.mouse.y < S.hero.feet - TALL - 4) S.jump = 0.1;
        } else {
          dir = (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0);
          if (['ArrowUp', 'KeyW', 'Space'].some((k) => I.pressed.has(k))) S.jump = 0.1;
        }
      }
      while (S.left >= STEP) { S.left -= STEP; step(S, P, { dir, jump: S.jump > 0 }, I.auto); if (!S.hero.on) S.jump = 0; }
      S.hero.squash = Math.max(0, S.hero.squash - dt * 5);
      if (S.ring) { S.ring.age += dt; if (S.ring.age > 1.2) S.ring = null; }
      U.fx.step(S.bits, dt);
    },
    draw(ctx, S, P) {
      if (!bath) paint();
      ctx.drawImage(bath, 0, 0, W, H);
      const b = S.hero, d = S.duck;
      water(ctx, S.t, WATER - 7, '#5fb4c8', 1.3, 2);
      if (S.age < 3.2 && S.ghost) {
        ctx.globalAlpha = U.clamp((3.2 - S.age) * 2, 0, 1);
        const shown = S.ghost.points.slice(0, Math.ceil(S.age * 20) + 1);
        dots(ctx, shown, P.keep ? '#d8447c' : '#1f8f6a', 3); dots(ctx, S.real, P.keep ? '#1f8f6a' : '#d8447c', 4);
        ctx.globalAlpha = 1;
      }
      if (b.state !== 'wet') { ctx.fillStyle = 'rgba(40,60,60,0.25)'; if (b.on) { ctx.beginPath(); ctx.ellipse(b.x, b.feet + 2, 15, 3, 0, 0, 7); ctx.fill(); } }
      const press = b.squash * 0.15, robot = () => U.hero(ctx, b.x, b.feet, { h: TALL, color: '#74d6a0', face: b.face, run: b.on && b.run ? b.run : undefined, air: !b.on, sx: 1 + press, sy: 1 - press });
      duck(ctx, d.x, d.y, Math.sin(S.t * 2.6) * 0.015, 1);
      robot();
      water(ctx, S.t, WATER + 2, 'rgba(66,154,184,0.86)', 1.9, 0);
      water(ctx, S.t, WATER + 26, 'rgba(38,116,152,0.55)', 1.1, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let k = 0; k < 9; k++) { const x = d.x + DECK / 2 - Math.sign(S.v) * (54 + k * 9), r = 7 - k * 0.6; if (x > RIM.w + r && x < SHELF.x - r) U.circle(ctx, x, WATER + 3 + Math.sin(S.t * 5 + k) * 2, r * U.clamp(Math.abs(S.v) / 120, 0.2, 1), 'rgba(255,255,255,0.8)'); }
      if (S.ring) { ctx.globalAlpha = 1 - S.ring.age / 1.2; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(S.ring.x, WATER + 6, 14 + S.ring.age * 46, 4 + S.ring.age * 7, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
      for (const p of S.bits) { ctx.globalAlpha = p.life / p.max; U.circle(ctx, p.x, p.y, p.r, p.color); } ctx.globalAlpha = 1; ctx.lineWidth = 1;
      if (Math.abs(S.v) > 15) { const x = d.x + DECK / 2; const way = Math.sign(S.v), tip = x + S.v * 0.45, y = WATER + 46; ctx.fillStyle = '#fff3c4'; ctx.fillRect(Math.min(x, tip), y - 2.5, Math.abs(tip - x), 5); ctx.beginPath(); ctx.moveTo(tip + way * 12, y); ctx.lineTo(tip, y - 8); ctx.lineTo(tip, y + 8); ctx.fill(); }
      U.text(ctx, `Duck ${Math.round(Math.abs(S.v))} px/s`, d.x + DECK / 2, WATER + 68, '#ffffff', 13, 'center');
      if (S.age < 3.2 && S.from) {
        const x = U.clamp(S.from.x - 40, 90, 420), y = S.from.y - 118;
        U.tag(ctx, x, y, P.keep ? `Jump + ${Math.abs(S.said)} px/s` : 'Jump + 0 px/s', P.keep ? C.good : C.bad);
      }
      U.tag(ctx, 12, 22, 'Keeps the speed', C.good, 'left'); U.tag(ctx, U.phone ? 190 : 136, 22, 'Loses the speed', C.bad, 'left');
    },
  });
})();
