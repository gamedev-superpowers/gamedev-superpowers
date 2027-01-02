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

  // ---------- The other three questions, each answered twice side by side ----------
  const SHOWS = ['jumping off', 'who moves first', 'going up', 'against a wall'];
  const SPONGE = { w: 84, h: 40 }, CARRY = { at: 62, wall: 180 }, PUSH = { at: 168, wall: 232 }, UPMAX = 130, LEDGE = { x: 176, up: 212 }, CYCLE = 5;
  // Who moves first: where the duck is after step n, and how long one step takes on the screen.
  const berth = (n) => 118 + 62 * Math.sin(n * 0.35), SLOW = 1.1;
  const lifted = (t) => 50 + 45 * (1 - Math.cos(t * 3.4 + 3.6)); // height of the lift, at most 153 px/s
  const pushed = (t) => 20 + 62 * (1 - Math.cos(t * 2 * Math.PI / CYCLE));
  const pairStart = () => [0, 1].map((i) => ({ x: i ? PUSH.at : 20 + CARRY.at, up: lifted(0), vy: 0, on: true, from: 0, top: 0, stopped: false, crushed: 0 }));

  function pairStep(S, show) {
    const t = S.clock2, next = t + STEP; S.clock2 = next;
    if (show === 'going up') {
      if (next > 4.2) { S.clock2 = 0; S.pair = pairStart(); return; }
      const up = lifted(next), v = (up - lifted(t)) / STEP;
      S.pair.forEach((b, i) => {
        if (b.on === true) {
          b.up = up; // the rider goes along before it does anything of its own
          if (b.jumped == null && t > 1 && v > 150) { b.on = false; b.jumped = v; b.from = up; b.x = 120; b.vy = JUMP + (i ? U.clamp(v, 0, UPMAX) : 0); }
        } else if (!b.on) {
          const before = b.up; b.vy -= G * STEP; b.up += b.vy * STEP; b.x += RUN * STEP; b.top = Math.max(b.top, b.up - b.from);
          if (b.x + BOX / 2 > LEDGE.x && before < LEDGE.up) b.x = LEDGE.x - BOX / 2;
          if (b.vy < 0 && b.x + BOX / 2 > LEDGE.x && b.up <= LEDGE.up && before >= LEDGE.up) { b.up = LEDGE.up; b.on = 'ledge'; }
          else if (b.vy < 0 && b.up <= up) { b.up = up; b.on = true; }
        }
      });
    } else {
      if (next > CYCLE) { S.clock2 = 0; S.pair = pairStart(); return; }
      const x = pushed(next), move = x - pushed(t), [rider, other] = S.pair;
      rider.x += move; // carried
      if (rider.x + BOX / 2 > CARRY.wall) { rider.x = CARRY.wall - BOX / 2; rider.stopped = true; }
      const over = x + SPONGE.w - (other.x - BOX / 2);
      if (over > 0 && !other.crushed) { other.pushed = true; if (other.x + over + BOX / 2 > PUSH.wall) { other.x = PUSH.wall - BOX / 2; other.crushed = next; } else other.x += over; }
    }
  }

  function tiles(c, w, top, base) {
    c.fillStyle = '#8fc7c4'; c.fillRect(0, top, w, base - top);
    c.save(); c.beginPath(); c.rect(0, top, w, base - top); c.clip();
    for (let y = 0; y < 9; y++) for (let x = 0; x < 8; x++) { const r = U.hash(x, y, 9); c.fillStyle = r > 0.9 ? '#f6c9b6' : r > 0.5 ? '#b9e0da' : '#aed9d4'; c.beginPath(); c.roundRect(x * 48 - 14, top + y * 48 - 20, 45, 45, 4); c.fill(); }
    c.restore();
  }
  function ceramic(c, x, y, w, h) { c.fillStyle = '#e4dccd'; c.beginPath(); c.roundRect(x, y, w, h, 7); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(x, y, w, Math.min(h, 14), 6); c.fill(); }
  function sponge(c, x, y) {
    c.fillStyle = '#e0a52a'; c.beginPath(); c.roundRect(x, y, SPONGE.w, SPONGE.h, 7); c.fill(); c.fillStyle = '#ffd057'; c.beginPath(); c.roundRect(x, y, SPONGE.w, SPONGE.h - 7, 7); c.fill();
    for (let k = 0; k < 9; k++) U.circle(c, x + 9 + k * 8.4, y + 10 + U.hash(k, 3) * 17, 1.6 + U.hash(k, 5) * 2, '#d9981f');
  }

  function drawPair(ctx, S, show) {
    U.clear(ctx, H);
    const n = Math.floor(S.slow / SLOW), part = (S.slow % SLOW) / SLOW, [a, b] = S.pair, lag = Math.abs(berth(n) - berth(n - 1));
    const panels = show === 'who moves first' ? [
      { label: 'robot first, then the duck', good: false, verdict: `${Math.round(lag)} px off its mark`, caption: 'The robot can only copy the last move of the duck, so it is always one step behind.' },
      { label: 'duck first, then the robot', good: true, verdict: '0 px off its mark', caption: 'The robot is carried by the move that the duck has just made.' },
    ] : show === 'going up' ? [
      { label: 'forgets the lift', good: false, verdict: a.jumped ? `jumps ${Math.round(a.top)} px high` : 'rides up', caption: 'The same jump as from the floor: the ledge is out of reach.' },
      { label: 'adds the lift', good: true, verdict: b.jumped ? `jumps ${Math.round(b.top)} px high` : 'rides up', caption: `The upward speed goes into the jump, at most ${UPMAX} px/s. On the way down nothing is added.` },
    ] : [
      { label: 'on top: carried', good: true, verdict: a.stopped ? 'stopped by the wall, unhurt' : 'moves along', caption: 'A wall may stop a rider. The sponge slides on underneath.' },
      { label: 'in the way: pushed', good: b.crushed ? false : null, verdict: b.crushed ? 'no room left: crushed' : b.pushed ? 'shoved by the front edge' : 'about to be pushed', caption: 'With a wall behind it there is no room, and your game has to say what happens then.' },
    ];
    U.pair(ctx, H, panels, (c, w, top, base, i) => {
      const robot = S.pair[i], floor = base - 30; tiles(c, w, top, base);
      const hero = (x, y, more) => U.hero(c, x, y, { h: TALL, color: '#74d6a0', face: 1, ...more });
      if (show === 'who moves first') {
        const first = U.clamp(part / 0.28, 0, 1), second = U.clamp((part - 0.33) / 0.28, 0, 1), drawn = part > 0.66, y = base - 74;
        const dx = U.lerp(berth(n - 1), berth(n), i ? first : second), rx = (i ? U.lerp(berth(n - 1), berth(n), second) : U.lerp(berth(n - 2), berth(n - 1), first)) + 42;
        c.fillStyle = '#5fb4c8'; c.fillRect(0, y + 22, w, base - y - 22);
        duck(c, dx, y, 0, 1);
        c.fillStyle = C.bad; c.fillRect(dx + 30, y - 1, 24, 5);
        hero(rx, y); c.fillStyle = '#3f9dbb'; c.fillRect(0, y + 36, w, base - y - 36);
        const who = i ? ['duck', 'robot'] : ['robot', 'duck'];
        who.forEach((name, k) => U.tag(c, w / 2, top + 30 + k * 26, `${k + 1}. the ${name} moves`, (k ? part >= 0.33 && !drawn : part < 0.33) ? C.yellow : C.mute));
        U.tag(c, w / 2, top + 82, '3. the picture is drawn', drawn ? C.ink : C.mute);
        if (drawn) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(dx - 24, y - 62, 150, 112); c.lineWidth = 1; }
      } else if (show === 'going up') {
        const up = lifted(S.clock2), y = floor - up, x = 78;
        c.fillStyle = '#7fb3b4'; c.fillRect(x + 38, y + 8, 8, base - y); ceramic(c, LEDGE.x, floor - LEDGE.up, w - LEDGE.x + 12, 20);
        ceramic(c, -8, floor, w + 16, 50); sponge(c, x, y);
        if (robot.jumped) { c.setLineDash([5, 5]); c.strokeStyle = i ? '#1f8f6a' : '#d8447c'; c.lineWidth = 2; c.beginPath(); c.moveTo(24, floor - robot.from - robot.top); c.lineTo(LEDGE.x - 6, floor - robot.from - robot.top); c.stroke(); c.setLineDash([]); c.lineWidth = 1; }
        hero(robot.x, floor - robot.up, { air: !robot.on });
      } else {
        const x = pushed(S.clock2), y = floor - SPONGE.h; ceramic(c, -8, floor, w + 16, 50);
        sponge(c, x, y);
        if (i) { ceramic(c, PUSH.wall, top - 10, w - PUSH.wall + 12, floor - top + 10); const room = PUSH.wall - x - SPONGE.w; if (robot.crushed) { const since = S.clock2 - robot.crushed; hero(PUSH.wall - Math.max(4, Math.min(room, BOX)) / 2, floor, { sx: U.clamp(room / BOX, 0.2, 1), hurt: true }); if (since < 0.35) U.burst(c, PUSH.wall - 10, floor - 26, 14 + since * 60, '#ffffff', 9, 1); } else hero(robot.x, floor); }
        else { ceramic(c, CARRY.wall, top - 10, w - CARRY.wall + 12, floor - SPONGE.h - 6 - top + 10); hero(robot.x, y); }
      }
    });
  }

  define('moving-platforms', {
    h: H,
    hint: 'The duck carries the robot, and its speed goes into the jump. The pink dots are the same jump without that speed. Then change what to watch: who moves first, a ride upward, and a robot between a platform and a wall.',
    fidelity: 'model', modelNote: 'The rules run as written in the lesson. “Who moves first” shows about one step per second instead of sixty, with a duck that moves up to 22 px in a step, so that the delay of one step can be seen.',
    play: { controls: 'left, right and up, or press beside or above the robot', tap: 'steer' },
    params: [
      { k: 'show', label: 'What to watch', type: 'select', options: SHOWS, v: SHOWS[0] },
      { k: 'keep', label: 'Jump keeps the duck speed', type: 'bool', v: true },
      { k: 'carry', label: 'Duck carries its rider', type: 'bool', v: true },
      { k: 'speed', label: 'Duck speed', min: 60, max: 260, step: 10, v: 170, unit: ' px/s' },
      { k: 'cap', label: 'Most it can add', min: 0, max: 250, step: 10, v: 250, unit: ' px/s' },
    ],
    visible: (p, P) => p.k === 'show' || P.show === SHOWS[0],
    init: (P) => ({ show: P.show, pair: pairStart(), clock2: 0, slow: SLOW * 17, t: 0, left: 0, clock: -0.85, hero: { ...start(), x: 80 }, duck: path(-0.85, P), v: 0, ghost: null, real: null, age: 9, said: 0, from: null, beat: 0, won: 0, bits: [], ring: null, jump: 0, speed: P.speed }),
    update(S, dt, P, I) {
      if (P.show !== S.show) { S.show = P.show; S.pair = pairStart(); S.clock2 = 0; S.slow = SLOW * 17; S.left = 0; }
      if (P.show === 'who moves first') { S.slow += dt; return; }
      if (P.show !== SHOWS[0]) { S.left = Math.min(S.left + dt, 0.1); while (S.left >= STEP) { S.left -= STEP; pairStep(S, P.show); } return; }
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
      if (P.show !== SHOWS[0]) { drawPair(ctx, S, P.show); return; }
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
