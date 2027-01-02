// Creative craft & ideation chapter: interactive toys and models for human game-development creativity.
(() => {
  const { define, U } = window.Demo; const { C } = U;

  // ---------- 1. Creative constraints: blank page vs 1-button playable toy ----------
  const PALETTES = {
    '4-color GameBoy': ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
    '4-color Sunset': ['#1a1423', '#683b68', '#d96b43', '#f4d35e'],
    '2-color 1-Bit': ['#111217', '#111217', C.ink, C.ink],
  };
  // The toy's arena inside its lane: the player's centre stays between the ceiling and floor bands.
  const ARENA = { ceiling: 46, floor: 160, rows: [58, 103, 148], gap: 120 };
  define('creative-constraints', {
    h: 380,
    play: { controls: 'Space or tap', tap: 'Space' }, hint: 'Top: every open choice multiplies the options and the designer keeps walking between them. Bottom: one button, one rule and four colors are already a toy you can play.',
    params: [
      { k: 'rule', label: '1-button rule', type: 'select', options: ['Gravity flip', 'Flap impulse', 'Wall-bounce dash'], v: 'Gravity flip' },
      { k: 'pal', label: 'Palette limit', type: 'select', options: Object.keys(PALETTES), v: '4-color Sunset' },
      { k: 'opts', label: 'Top: open choices', min: 3, max: 12, step: 1, v: 8 },
    ],
    init: () => ({
      t: 0, px: 110, py: ARENA.floor, vy: 0, dir: 1, grav: 1, coins: [], spawned: 0, score: 0, sparks: [], cd: 0,
      wand: { x: 160, y: 80, vx: 30, vy: 20, picks: 0 },
    }),
    update(S, dt, P, I) {
      S.t += dt; S.cd = Math.max(0, S.cd - dt);
      const last = S.coins[S.coins.length - 1];
      if (!last || last.x < U.W - ARENA.gap) {
        S.spawned++;
        S.coins.push({ x: U.W + 16, y: ARENA.rows[Math.floor(U.hash(S.spawned, 7) * ARENA.rows.length)] });
      }
      const next = S.coins.find((coin) => coin.x > S.px - 6);
      let act = false;
      if (!I.auto) act = I.pressed.has('Space') || I.mouse.clicked;
      else if (next && S.cd <= 0) {
        if (P.rule === 'Gravity flip') act = (S.grav > 0 && S.py > next.y + 12) || (S.grav < 0 && S.py < next.y - 12);
        else if (P.rule === 'Flap impulse') act = S.py > next.y + 8 && S.vy > -20;
        else act = Math.abs(S.py - next.y) > 28 && S.cd <= 0;
      }
      if (act) {
        S.cd = 0.24;
        if (P.rule === 'Gravity flip') { S.grav *= -1; S.vy = S.grav * 50; }
        else if (P.rule === 'Flap impulse') { S.vy = -195; }
        else { S.dir *= -1; S.vy = S.dir * 165; }
        U.fx.add(S.sparks, S.px, S.py, 7, { speed: 90, spread: 3.1, life: 0.3, color: C.accent });
      }
      if (P.rule === 'Gravity flip') { S.vy += S.grav * 460 * dt; }
      else if (P.rule === 'Flap impulse') { S.vy += 460 * dt; }
      else { S.vy += (S.dir * 130 - S.vy) * Math.min(1, dt * 4); }
      S.py = U.clamp(S.py + S.vy * dt, ARENA.ceiling, ARENA.floor);
      if (S.py === ARENA.ceiling || S.py === ARENA.floor) S.vy = 0;
      // Move coins left and check collection
      for (let k = S.coins.length - 1; k >= 0; k--) {
        const c = S.coins[k]; c.x -= 130 * dt;
        if (Math.hypot(c.x - S.px, c.y - S.py) < 18) {
          S.score++; U.fx.add(S.sparks, c.x, c.y, 12, { speed: 140, spread: 6.2, life: 0.4, color: C.good }); S.coins.splice(k, 1);
        } else if (c.x < -16) S.coins.splice(k, 1);
      }
      U.fx.step(S.sparks, dt);
      // Top lane indecisive cursor wandering across unconstrained options
      S.wand.x = 320 + Math.sin(S.t * 1.9) * 210 + Math.cos(S.t * 4.3) * 45;
      S.wand.y = 94 + Math.cos(S.t * 2.4) * 34;
    },
    draw(ctx, S, P, W, H) {
      const [dark, deep, warm, light] = PALETTES[P.pal];
      const IDEAS = ['sword', 'ship', 'tree', 'door', 'key', 'flask', 'shield', 'chest', 'bolt', 'heart', 'crate', 'flag'];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${P.opts} open choices`, good: false, verdict: `${Math.pow(3, P.opts).toLocaleString('en-US')} possible games, none started`, caption: 'with no limits, every choice opens more choices and nothing gets tested' },
        { label: 'one button, one rule, four colors', good: true, verdict: `playable now, score ${S.score}`, caption: `${P.rule.toLowerCase()} is the whole game, so every press tests the idea` },
      ], (c, w, h, i) => {
        if (i === 0) {
          const ground = h - 34, gap = (w - 80) / Math.max(1, P.opts - 1), walk = 40 + (0.5 + 0.5 * Math.sin(S.t * 0.9) * Math.cos(S.t * 0.37)) * (w - 80), near = Math.round((walk - 40) / gap);
          U.world(c, 0, 28, w, h - 28, { theme: 'lab', line: ground - 28, ground: true });
          for (let k = 0; k < P.opts; k++) {
            const x = 40 + k * gap, on = k === near;
            U.prop(c, IDEAS[k], x, 92 + Math.sin(S.t * 2 + k) * 3, 26, { alpha: on ? 1 : 0.45 });
            U.text(c, '?', x, 58 + Math.sin(S.t * 2 + k) * 3, on ? C.accent : C.mute, 13, 'center', U.MONO);
          }
          U.shadow(c, walk, ground, 0, 22);
          U.hero(c, walk, ground, { h: 34, color: C.bad, run: S.t * 10, face: Math.cos(S.t * 0.9) >= 0 ? 1 : -1 });
          return;
        }
        const top = 28, bottom = h - 12, step = (x) => Math.round(x / 2) * 2;
        c.fillStyle = dark; c.fillRect(0, top, w, bottom - top);
        U.planet(c, w * 0.78, top + 48, 26, light);
        c.fillStyle = deep;
        const shift = (S.t * 36) % 128;
        for (let x = -shift; x < w; x += 4) { const peak = 10 + Math.abs(((x + shift) % 128) - 64) * 0.35; c.fillRect(step(x), bottom - 6 - peak, 4, peak); }
        c.fillStyle = warm; c.fillRect(0, top, w, 6); c.fillRect(0, bottom - 6, w, 6);
        S.coins.forEach((coin) => { c.fillStyle = light; c.fillRect(step(coin.x) - 6, step(coin.y) - 8, 12, 16); c.fillRect(step(coin.x) - 8, step(coin.y) - 6, 16, 12); c.fillStyle = warm; c.fillRect(step(coin.x) - 2, step(coin.y) - 4, 4, 8); });
        S.sparks.forEach((spark) => { c.fillStyle = light; c.fillRect(step(spark.x) - 2, step(spark.y) - 2, 4, 4); });
        const x = step(S.px), y = step(S.py);
        for (let k = 1; k <= 3; k++) { c.globalAlpha = 0.4 - k * 0.1; c.fillStyle = warm; c.fillRect(x - 10 - k * 10, y - 8, 8, 16); }
        c.globalAlpha = 1;
        c.fillStyle = light; c.fillRect(x - 12, y - 12, 24, 24); c.fillStyle = warm; c.fillRect(x - 10, y - 10, 20, 20);
        c.fillStyle = dark; c.fillRect(x + 1, y - 4, 4, 6); c.fillRect(x + 7, y - 4, 3, 6);
      });
    },
  });

  // ---------- 2. Rapid graybox prototyping: the same four weeks, art first or gray boxes first ----------
  const DAYS = 20, TESTERS = 5, FUN = 4;
  const VIEW = 480, HERO_X = 190, FLOOR = 162;
  const GRAY = { back: '#1c2725', line: '#24312e', block: '#66746f', edge: '#93a29c', hero: '#b9c4bf' };
  const ROPE = 78, ARC = 0.85, SWING = 2 * ROPE * Math.sin(ARC);
  // x of every repeat of a world object that is inside the view
  const repeats = (camera, every, offset = 0, margin = 80) => {
    const list = [];
    for (let k = Math.floor((camera - offset - margin) / every); k * every + offset - camera < VIEW + margin; k++) list.push(k * every + offset - camera);
    return list;
  };
  // One entry per idea: how many testers want another go, and how the toy moves after `t` seconds.
  const LOOPS = [
    { name: 'walk to the flag', again: 1, at: (t) => ({ camera: t * 55 }) },
    { name: 'push the crate', again: 2, at: (t) => ({ camera: t * 34, crate: true }) },
    { name: 'jump the gaps', again: 3, gaps: true, at(t) {
      const camera = t * 125, gap = repeats(camera, 170, 60).find((x) => x + 78 > HERO_X && x - 34 < HERO_X), p = gap == null ? null : (HERO_X - gap + 34) / 112;
      return { camera, lift: p == null ? 0 : 200 * p * (1 - p), air: p != null };
    } },
    { name: 'swing across', again: 5, spikes: true, at(t) {
      const turn = t / 1.15, k = Math.floor(turn), angle = -ARC * Math.cos(Math.PI * (turn - k)), camera = (turn - 0.5) * SWING - HERO_X, anchor = k * SWING - camera;
      return { camera, anchor, angle, x: anchor + ROPE * Math.sin(angle), hand: 48 + ROPE * Math.cos(angle) };
    } },
  ];
  const ART_FIRST = LOOPS[0];

  // Draws one toy twice with the same movement: plain boxes, and finished art over the part that is already painted.
  function drawLoop(c, loop, t, painted) {
    const pose = loop.at(t), { camera, x = HERO_X, lift = 0 } = pose;
    const paint = (art) => {
      const box = (bx, by, w, h) => { c.fillStyle = GRAY.block; c.fillRect(bx, by, w, h); c.fillStyle = GRAY.edge; c.fillRect(bx, by, w, 3); };
      const land = (bx, w) => (art ? U.platform(c, bx, FLOOR, w, 40) : box(bx, FLOOR, w, 40));
      if (art) U.world(c, 0, 28, VIEW, 160, { theme: 'snow', line: FLOOR - 28, camera, seed: 2 });
      else {
        c.fillStyle = GRAY.back; c.fillRect(0, 28, VIEW, 160);
        c.fillStyle = GRAY.line; repeats(camera * 0.5, 40).forEach((gx) => c.fillRect(Math.round(gx), 28, 1, 160)); for (let y = 42; y < 188; y += 40) c.fillRect(0, y, VIEW, 1);
      }
      if (loop.gaps) repeats(camera, 170, 120, 170).forEach((bx) => land(bx - 16, 126)); else land(-4, VIEW + 8);
      if (loop.spikes) repeats(camera, 44).forEach((sx) => { if (art) U.prop(c, 'spikes', sx, FLOOR, 12); else box(sx - 12, FLOOR - 9, 24, 9); });
      if (loop === ART_FIRST) repeats(camera, 260, 150).forEach((fx) => { if (art) { U.prop(c, 'tree', fx - 90, FLOOR, 54); U.prop(c, 'flag', fx, FLOOR, 40, { color: C.accent }); } else { box(fx - 2, FLOOR - 40, 4, 40); box(fx, FLOOR - 40, 22, 14); } });
      if (pose.anchor != null) {
        repeats(camera, SWING).forEach((ax) => { if (art) U.prop(c, 'crate', ax, 54, 18); else box(ax - 9, 36, 18, 18); });
        U.pixelLine(c, pose.anchor, 52, x, pose.hand, art ? '#f0dba8' : GRAY.edge, 2);
      }
      if (pose.crate) { if (art) U.prop(c, 'crate', x + 31, FLOOR, 34); else box(x + 14, FLOOR - 34, 34, 34); }
      const feet = pose.hand != null ? pose.hand + 26 : FLOOR - lift;
      if (pose.hand == null) U.shadow(c, x, FLOOR, lift, 22);
      U.hero(c, x, feet, { h: 34, color: art ? C.accent : GRAY.hero, air: pose.air || pose.hand != null, lean: pose.angle != null ? -pose.angle * 0.5 : pose.crate ? 0.14 : 0, ...(pose.hand == null && !pose.air && { run: t * (pose.crate ? 6 : 10) }) });
    };
    c.save(); c.beginPath(); c.rect(0, 28, VIEW, 160); c.clip();
    if (painted < 1) paint(false);
    if (painted > 0) {
      const edge = Math.round(painted * VIEW / 4) * 4;
      c.save(); c.beginPath(); c.rect(0, 28, edge, 160); c.clip(); paint(true); c.restore();
      if (painted < 1) { c.fillStyle = C.ink; c.fillRect(edge - 2, 28, 2, 160); }
    }
    c.restore();
  }

  define('rapid-prototyping', {
    h: 400, fidelity: 'model',
    modelNote: 'A 20-day production-schedule model with four pre-scored prototypes comparing upfront art investment against fast graybox iteration.',
    hint: 'One made-up project with four weeks of work, one square per day. Top: the first idea gets its art before anybody plays it. Bottom: every idea is tried as gray boxes first, and only the one that testers want to play again gets art. Make the prototypes slower and the best idea is never reached.',
    params: [
      { k: 'days', label: 'Days per gray prototype', min: 1, max: 6, step: 1, v: 2, unit: ' d' },
      { k: 'polish', label: 'Days of art before testing', min: 5, max: 18, step: 1, v: 14, unit: ' d' },
    ],
    init: () => ({ t: 1.4 }),
    update(S, dt) { S.t = (S.t + dt) % (DAYS + 4); },
    plan(P, day) {
      const tries = Math.min(LOOPS.length, Math.floor(DAYS / P.days)), keeper = tries === LOOPS.length ? tries - 1 : -1;
      const index = Math.min(tries - 1, Math.floor(day / P.days)), tested = Math.min(tries, Math.floor(day / P.days + 0.45));
      return { index, tested, found: keeper >= 0 && tested > keeper, paintFrom: keeper >= 0 ? tries * P.days : DAYS + 1 };
    },
    draw(ctx, S, P, W, H) {
      const day = Math.min(DAYS, S.t), plan = this.plan(P, day), seen = LOOPS.slice(0, plan.tested), best = Math.max(0, ...seen.map((loop) => loop.again)), played = day >= P.polish;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `${P.polish} days of art, then the first test`, good: false, verdict: played ? `${ART_FIRST.again} of ${TESTERS} testers want another go` : 'nobody has played it yet', caption: 'it looks finished, so nobody wants to throw it away, and it is still only walking' },
        { label: `a new gray prototype every ${P.days === 1 ? 'day' : `${P.days} days`}`, good: true, verdict: plan.tested ? `${plan.tested} tried, the best gets ${best} of ${TESTERS}` : 'building the first one', verdictGood: best >= FUN, caption: plan.found || plan.paintFrom <= DAYS ? 'gray boxes are cheap to drop, so art waits for the idea that testers want to play again' : 'too slow: the weeks run out before a good idea turns up' },
      ], (c, w, h, i) => {
        const loop = i ? LOOPS[plan.index] : ART_FIRST, tested = i ? plan.tested > plan.index : played;
        const painted = i ? U.clamp((day - plan.paintFrom) / Math.max(1, DAYS - plan.paintFrom), 0, 1) : U.clamp(day / P.polish, 0, 1), dropped = i && tested && loop.again < FUN;
        drawLoop(c, loop, S.t, painted);
        if (dropped) { c.fillStyle = C.bg + '99'; c.fillRect(0, 28, VIEW, 160); }
        if (i) U.tag(c, 12, 180, `idea ${plan.index + 1}: ${loop.name}`, C.ink, 'left');
        if (dropped) U.tag(c, VIEW / 2, 112, 'dropped', C.bad);
        else if (i && tested && painted < 0.12) U.tag(c, VIEW / 2, 180, 'testers ask for more: keep it', C.good);

        c.fillStyle = C.bg; c.fillRect(VIEW, 28, W - VIEW, 160);
        for (let d = 0; d < DAYS; d++) {
          const drop = i && Math.floor(d / P.days) < LOOPS.length && d < plan.paintFrom;
          c.fillStyle = d >= day ? C.grid : i ? (d >= plan.paintFrom ? C.good : drop ? GRAY.edge : C.bad) : d < P.polish ? C.violet : C.bad;
          c.fillRect(496 + (d % 5) * 26, 42 + Math.floor(d / 5) * 13, 22, 9);
        }
        for (let k = 0; k < TESTERS; k++) {
          const x = 508 + k * 26, keen = tested && k < loop.again, hop = keen ? Math.abs(Math.sin(S.t * 7 + k)) * 6 : 0;
          if (tested) { if (keen) U.prop(c, 'heart', x, 128 - hop, 12); else U.text(c, 'z', x + 4, 128 + Math.sin(S.t * 2 + k) * 2, C.mute, 11, 'center', U.MONO); }
          U.hero(c, x, 162 - hop, { h: 24, color: keen ? C.good : tested ? C.bad : C.line, alpha: tested ? 1 : 0.6 });
        }
        c.fillStyle = C.line; c.fillRect(496, 163, 130, 2);
      });
    },
  });

  // ---------- 3. Combinatorial ideation: three known games and three rules, all nine mixes run ----------
  const STAGE = { w: 388, top: 28, floor: 268, ceil: 60, bottom: 308 };
  const BASES = [
    { name: 'runner', theme: 'desert', act: 'jump' },
    { name: 'shooter', theme: 'space', act: 'shot' },
    { name: 'bricks', theme: 'city', act: 'bounce' },
  ];
  const RULES = [
    { name: 'gravity flips', color: C.info, say: ['you flip to the ceiling instead of jumping', 'shots fall up, then down, so you aim in arcs', 'the ball curves, up and then down'] },
    { name: 'acts cost size', color: C.pink, say: ['every jump shrinks you and hearts restore you', 'every shot shrinks the ship and hits restore it', 'every bounce shrinks the paddle and bricks restore it'] },
    { name: 'echo of you', color: C.violet, say: ['your echo runs behind and smashes what you jumped', 'your echo fires your old shots again', 'an echo of the ball breaks bricks too'] },
  ];
  const ECHO = 0.65;
  const GRID = { x: 460, y: 92, w: 56, h: 68, gap: 4 };
  const square = (row, col) => [GRID.x + col * (GRID.w + GRID.gap), GRID.y + row * (GRID.h + GRID.gap), GRID.w, GRID.h];

  define('combinatorial-ideation', {
    h: 320, fidelity: 'model',
    modelNote: 'An interactive design-space matrix running nine automated micro-prototypes to show how pairing one familiar genre with one rule twist yields readable novelty.',
    tip: 'Click a square to run that mix',
    hint: 'Rows are games you already know. Columns are one new rule. Each square is a different game, and all nine really run from the same six parts. Set the rules at once to 0 for a copy of a known game, or to 3 to see why one surprise is enough.',
    params: [{ k: 'rules', label: 'New rules at once', min: 0, max: 3, step: 1, v: 1, reset: true }],
    init() {
      const S = { clock: 0, row: 0, col: 0 };
      this.begin(S);
      return S;
    },
    begin(S) {
      S.g = { t: 0, x: 150, y: STAGE.floor, vy: 0, side: 1, size: 1, past: [], things: [], shots: [], sparks: [], reload: 0.3, spawned: 0, ball: { x: 190, y: 200, vx: 130, vy: -210 } };
      if (S.row === 1) Object.assign(S.g, { x: 54, y: 160 });
      if (S.row === 2) for (let k = 0; k < 24; k++) S.g.things.push({ x: 40 + (k % 8) * 44, y: 62 + Math.floor(k / 8) * 20, color: [C.bad, C.accent, C.teal][Math.floor(k / 8)] });
    },
    rules: (S, P) => RULES.map((_, k) => (k - S.col + 3) % 3 < P.rules),
    update(S, dt, P, I) {
      S.clock += dt;
      if (I.mouse.clicked) for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const [x, y, w, h] = square(row, col);
        if (I.mouse.x >= x && I.mouse.x < x + w && I.mouse.y >= y && I.mouse.y < y + h) { S.row = row; S.col = col; S.clock = -4; this.begin(S); }
      }
      if (S.clock > 6) { S.clock = 0; if (S.row === 2) S.col = (S.col + 1) % 3; S.row = (S.row + 1) % 3; this.begin(S); }
      const g = S.g, [flip, shrink, echo] = this.rules(S, P);
      g.t += dt; g.reload -= dt;
      [this.runner, this.shooter, this.bricks][S.row](g, dt, flip, shrink);
      g.past.push({ t: g.t, x: g.x, y: g.y, side: g.side, ball: { ...g.ball } });
      while (g.past.length > 1 && g.past[1].t <= g.t - ECHO) g.past.shift();
      if (echo) this.echo(g, S.row);
      g.things = g.things.filter((thing) => {
        if (thing.hit) U.fx.add(g.sparks, thing.x, thing.y - (S.row ? 0 : 14), 10, { speed: 150, spread: 6.2, life: 0.4, color: thing.color || C.accent });
        return !thing.hit && thing.x > -30;
      });
      U.fx.step(g.sparks, dt);
    },
    runner(g, dt, flip, shrink) {
      const speed = 150, x = g.spawned * 150 + 260 - g.t * speed;
      if (x < STAGE.w + 20) {
        const up = flip && g.spawned % 2;
        g.things.push({ x, y: up ? STAGE.ceil + 28 : STAGE.floor, up, kind: 'crate' });
        if (shrink && g.spawned % 3 === 2) g.things.push({ x: x + 75, y: flip && !up ? STAGE.ceil + 20 : STAGE.floor - (flip ? 4 : 8), kind: 'heart' });
        g.spawned++;
      }
      g.things.forEach((thing) => { thing.x -= speed * dt; });
      const ground = g.side > 0 ? STAGE.floor : STAGE.ceil, grounded = g.y === ground;
      const block = g.things.find((thing) => thing.kind === 'crate' && thing.x > g.x && thing.x - g.x < (flip ? 92 : 58) && Boolean(thing.up) === g.side < 0);
      if (grounded && block) {
        if (flip) { g.side *= -1; g.y += g.side * 36 * g.size; } else g.vy = -430; // y is where the feet are, and they change sides
        if (shrink) g.size = Math.max(0.45, g.size * 0.82);
      }
      g.vy += g.side * 1150 * dt;
      g.y += g.vy * dt;
      const rest = g.side > 0 ? STAGE.floor : STAGE.ceil;
      if ((g.y - rest) * g.side >= 0) { g.y = rest; g.vy = 0; }
      g.things.forEach((thing) => { if (thing.kind === 'heart' && Math.abs(thing.x - g.x) < 14) { thing.hit = true; thing.color = C.pink; g.size = 1; } });
    },
    shooter(g, dt, flip, shrink) {
      if (g.t > g.spawned * 0.85) { g.things.push({ x: STAGE.w + 20, y: 80 + U.hash(g.spawned, 4) * 180, kind: 'rock' }); g.spawned++; }
      g.things.forEach((thing) => { thing.x -= 75 * dt; });
      const target = g.things.find((thing) => thing.x > 120 && !thing.aimed) || g.things[0];
      if (target) g.y += U.clamp(target.y - g.y, -170 * dt, 170 * dt);
      const pull = flip ? (Math.floor(g.t / 1.4) % 2 ? -1 : 1) * 420 : 0, wait = target ? (target.x - g.x - 20) / 335 : 0;
      if (g.reload <= 0 && target && !target.aimed && Math.abs(target.y - g.y) < 70) {
        g.reload = 0.5; target.aimed = true;
        g.shots.push({ x: g.x + 20, y: g.y, vy: (target.y - g.y) / wait - 0.5 * pull * wait, pull });
        if (shrink) g.size = Math.max(0.45, g.size * 0.8);
      }
      g.shots.forEach((shot) => {
        if (shot.wait > 0) { shot.wait -= dt; return; }
        shot.x += 260 * dt; shot.vy += shot.pull * dt; shot.y += shot.vy * dt;
        const rock = g.things.find((thing) => !thing.hit && Math.hypot(thing.x - shot.x, thing.y - shot.y) < 17);
        if (rock) { rock.hit = true; shot.gone = true; if (shrink) g.size = Math.min(1, g.size * 1.22); }
      });
      g.shots = g.shots.filter((shot) => !shot.gone && shot.x < STAGE.w + 10 && shot.y > 20 && shot.y < 320);
    },
    bricks(g, dt, flip, shrink) {
      const ball = g.ball, hits = [];
      g.y = 290;
      if (flip) ball.vy += (Math.floor(g.t / 1.1) % 2 ? -1 : 1) * 300 * dt;
      ball.vy = U.clamp(ball.vy, -300, 300);
      if (Math.abs(ball.vy) < 60 && !flip) ball.vy = 60 * (Math.sign(ball.vy) || 1);
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.x < 8 || ball.x > STAGE.w - 8) { ball.x = U.clamp(ball.x, 8, STAGE.w - 8); ball.vx *= -1; }
      if (ball.y < 40) { ball.y = 40; ball.vy = Math.abs(ball.vy); }
      g.x += U.clamp(ball.x - g.x, -260 * dt, 260 * dt);
      if (ball.y > 280 && ball.vy > 0) {
        ball.y = 280; ball.vy = -230; ball.vx = U.clamp(ball.vx + (U.hash(Math.floor(g.t * 60), 1) - 0.5) * 120, -190, 190);
        if (shrink) g.size = Math.max(0.4, g.size * 0.82);
      }
      g.things.forEach((brick) => { if (!brick.hit && Math.abs(brick.x - ball.x) < 25 && Math.abs(brick.y - ball.y) < 13) { brick.hit = true; hits.push(brick); } });
      if (hits.length) { ball.vy = Math.abs(ball.vy) * (ball.y > hits[0].y ? 1 : -1); if (shrink) g.size = Math.min(1, g.size * 1.15); }
    },
    // the echo plays your last moves again, half a second late
    echo(g, row) {
      const old = g.past[0];
      if (g.t < ECHO) return;
      if (row === 0) g.things.forEach((thing) => { if (thing.kind === 'crate' && thing.x < g.x - 58 && thing.x > g.x - 84) thing.hit = true; });
      if (row === 1) g.shots.filter((shot) => !shot.copied && !shot.echo).forEach((shot) => { shot.copied = true; g.shots.push({ ...shot, x: g.x + 20, y: old.y, vy: shot.vy, echo: true, wait: ECHO }); });
      if (row === 2) g.things.forEach((brick) => { if (Math.abs(brick.x - old.ball.x) < 25 && Math.abs(brick.y - old.ball.y) < 13) brick.hit = true; });
    },
    draw(ctx, S, P, W, H) {
      const g = S.g, base = BASES[S.row], on = this.rules(S, P), active = RULES.filter((_, k) => on[k]), one = P.rules === 1;
      const verdict = ['nothing new, it exists already', 'one new rule, easy to read', 'two new rules, harder to read', 'three new rules, hard to follow'][P.rules];
      const ballOrShip = (c, x, y, ghost) => {
        if (S.row === 1) return U.prop(c, 'ship', x, y + 15 * g.size, 30 * g.size, { alpha: ghost ? 0.4 : 1 });
        c.fillStyle = ghost ? C.violet : C.ink; c.fillRect(Math.round(x) - 5, Math.round(y) - 5, 10, 10);
      };
      const runner = (c, x, y, side, ghost) => { c.save(); c.translate(x, y); c.scale(1, side); U.hero(c, 0, 0, { h: 36 * g.size, color: ghost ? C.violet : C.accent, ghost, air: g.vy !== 0 && !ghost, ...((ghost || g.vy === 0) && { run: g.t * 11 }) }); c.restore(); };
      U.clear(ctx, H);
      U.lanes(ctx, H, [{ label: [base.name, ...active.map(({ name }) => name)].join(' + '), good: one, verdict, caption: active.length === 1 ? active[0].say[S.row] : active.length ? 'each rule is simple, but together you cannot tell what caused what' : `a ${base.name === 'bricks' ? 'brick breaker' : base.name} that players have seen many times` }], (c) => {
        c.save(); c.beginPath(); c.rect(0, STAGE.top, STAGE.w, STAGE.bottom - STAGE.top); c.clip();
        U.world(c, 0, STAGE.top, STAGE.w, 280, { theme: base.theme, line: S.row === 2 ? 280 : STAGE.floor - STAGE.top, camera: S.row ? 0 : g.t * 150, ground: S.row === 0, seed: 5 });
        if (S.row === 0 && on[0]) U.wall(c, 0, STAGE.top, STAGE.w, STAGE.ceil - STAGE.top, '#5b8583');
        const old = g.past[0], ghost = on[2] && old && g.t >= ECHO;
        g.things.forEach((thing) => {
          if (thing.kind) U.prop(c, thing.kind, thing.x, thing.y + (thing.kind === 'rock' ? 12 : 0), thing.kind === 'heart' ? 16 : thing.kind === 'rock' ? 24 : 28);
          else U.wall(c, thing.x - 20, thing.y - 8, 40, 16, thing.color);
        });
        g.shots.forEach((shot) => { if (shot.wait > 0) return; c.fillStyle = shot.echo ? C.violet : C.yellow; c.fillRect(Math.round(shot.x) - 6, Math.round(shot.y) - 2, 12, 4); });
        if (S.row === 0) { if (ghost) runner(c, g.x - 70, old.y, old.side, true); runner(c, g.x, g.y, g.side); }
        if (S.row === 1) { if (ghost) ballOrShip(c, g.x - 18, old.y, true); ballOrShip(c, g.x, g.y); }
        if (S.row === 2) {
          const half = 34 * g.size;
          if (ghost) ballOrShip(c, old.ball.x, old.ball.y, true);
          ballOrShip(c, g.ball.x, g.ball.y);
          c.fillStyle = on[1] ? C.pink : C.accent; c.fillRect(Math.round(g.x - half), 286, Math.round(half * 2), 10);
        }
        if (on[0] && S.row) { const up = Math.floor(g.t / (S.row === 1 ? 1.4 : 1.1)) % 2; U.arrow(c, STAGE.w - 22, up ? 190 : 150, STAGE.w - 22, up ? 150 : 190, C.info, 3); }
        U.fx.draw(c, g.sparks);
        c.restore();
        this.matrix(c, S, on);
      });
    },
    matrix(c, S, on) {
      const baseIcon = (row, x, y) => {
        if (row === 0) U.hero(c, x, y + 11, { h: 22, color: C.accent });
        if (row === 1) U.prop(c, 'ship', x, y + 9, 18);
        if (row === 2) { U.wall(c, x - 12, y - 10, 24, 8, C.bad); c.fillStyle = C.ink; c.fillRect(x - 2, y + 1, 4, 4); c.fillStyle = C.accent; c.fillRect(x - 9, y + 8, 18, 4); }
      };
      const ruleIcon = (col, x, y) => {
        if (col === 0) { U.arrow(c, x - 5, y + 9, x - 5, y - 9, C.info, 2); U.arrow(c, x + 5, y - 9, x + 5, y + 9, C.info, 2); }
        if (col === 1) { U.prop(c, 'heart', x - 4, y + 8, 15); U.prop(c, 'heart', x + 9, y + 8, 8); }
        if (col === 2) { U.hero(c, x - 5, y + 11, { h: 22, color: C.violet, ghost: true }); U.hero(c, x + 5, y + 11, { h: 22, color: C.violet }); }
      };
      const mouse = window.Demo._mouse;
      RULES.forEach(({ name, color }, col) => {
        const [x, , w] = square(0, col), [first, ...rest] = name.split(' ');
        U.text(c, first, x + w / 2, 60, on[col] ? color : C.mute, 10.5, 'center'); U.text(c, rest.join(' '), x + w / 2, 74, on[col] ? color : C.mute, 10.5, 'center');
      });
      BASES.forEach(({ name }, row) => {
        U.text(c, name, GRID.x - 8, square(row, 0)[1] + GRID.h / 2 + 4, row === S.row ? C.ink : C.mute, 10.5, 'right');
        RULES.forEach(({ color }, col) => {
          const [x, y, w, h] = square(row, col), live = row === S.row && on[col], hover = mouse?.inside && mouse.x >= x && mouse.x < x + w && mouse.y >= y && mouse.y < y + h;
          U.shape(c, x, y, w, h, live ? U.mix(color, C.bg, 0.65) : hover ? C.line : C.bg2, live ? color : C.grid);
          baseIcon(row, x + w / 2, y + 19); ruleIcon(col, x + w / 2, y + 48);
        });
      });
    },
  });

  // ---------- 4. Emergent play systems: scripted trigger vs live elemental chemistry ----------
  const CW = 96, CH = 26; // high-res cellular alchemy grid filling the bottom lane
  // Cell values: 0 air, 1 wood, 2 water, 3 metal, 4 fire, 5 spark, 6 steam, 7 stone. Colors are [body, exposed top].
  const ELEMENTS = { 1: ['#a06a40', '#c48a56'], 2: ['#3f8fae', '#a9dcec'], 3: ['#8a9ba0', '#c9d4d2'], 5: ['#fff3b0', '#fff3b0'], 6: ['#8fa5b0', '#8fa5b0'], 7: ['#3b4456', '#5b667a'] };
  const BRUSHES = ['Fire', 'Water', 'Wood', 'Spark'];
  define('emergent-play-systems', {
    h: 400,
    tip: 'Drag in the bottom room to paint', hint: 'Top: the door only answers to one key, so nothing else in the room matters. Bottom: wood burns, water boils into steam, and water and metal carry sparks. Drag in the bottom room to paint an element.',
    params: [
      { k: 'brush', label: 'Paint brush (bottom)', type: 'select', options: BRUSHES, v: 'Fire' },
      { k: 'wind', label: 'Wind direction', min: -1, max: 1, step: 1, v: 1 },
    ],
    makeGrid() {
      const g = new Uint8Array(CW * CH);
      const set = (x, y, v) => { if (x >= 0 && x < CW && y >= 0 && y < CH) g[y * CW + x] = v; };
      const box = (x0, y0, x1, y1, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, v); };
      // Stone cavern floor & side ledges
      box(0, 23, 95, 25, 7);
      box(0, 17, 13, 22, 7);
      box(77, 18, 95, 22, 7);
      // Overhead stone aqueduct spout feeding the central waterfall
      box(43, 0, 52, 2, 7); box(44, 3, 45, 5, 7); box(50, 3, 51, 5, 7);
      // Left tiered wooden scaffold & bridge spanning toward the basin
      box(14, 17, 36, 18, 1); // main deck
      box(16, 19, 17, 22, 1); box(26, 19, 27, 22, 1); box(34, 19, 35, 22, 1); // support pilings
      box(6, 12, 20, 16, 1); // wooden watch-crates on left stone ledge
      box(22, 11, 33, 12, 1); box(23, 13, 24, 16, 1); box(31, 13, 32, 16, 1); // upper wooden gantry
      // Deep central water basin + active waterfall stream
      box(37, 17, 63, 22, 2);
      box(46, 3, 49, 16, 2);
      // Hanging iron chain & metal conduit dipping into water and leading to right wooden fortress
      box(59, 12, 60, 17, 3);
      box(60, 12, 75, 13, 3);
      box(74, 14, 75, 17, 3);
      // Right wooden supply stack / fortress
      box(76, 12, 91, 17, 1);
      box(79, 8, 88, 11, 1);
      // Initial blaze on the left scaffold so frame 1 is immediately vibrant
      box(9, 11, 13, 12, 4);
      set(18, 16, 4); set(19, 16, 4);
      return g;
    },
    init() { return { t: 0, acc: 0, grid: this.makeGrid(), rxns: 14, cycle: 0 }; },
    update(S, dt, P, I) {
      S.t += dt; S.acc += dt;
      // Human painting in bottom lane
      const m = I.mouse;
      if (m.down && m.inside && m.y > 200) {
        const ox = 0, oy = 200 + 28, cw = 640 / CW, ch = 160 / CH;
        const gx = Math.floor((m.x - ox) / cw), gy = Math.floor((m.y - oy) / ch);
        const val = { Fire: 4, Water: 2, Wood: 1, Spark: 5 }[P.brush];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx, ny = gy + dy;
          if (nx >= 0 && nx < CW && ny >= 0 && ny < CH && S.grid[ny * CW + nx] !== 7) S.grid[ny * CW + nx] = val;
        }
      }
      // Periodic waterfall inflow, electric spark strikes & reset during autoplay
      if (I.auto) {
        S.cycle += dt;
        if ((S.cycle > 1.8 && S.cycle - dt <= 1.8) || (S.cycle > 4.6 && S.cycle - dt <= 4.6)) {
          S.grid[18 * CW + 48] = 5; S.grid[18 * CW + 49] = 5;
        }
        if (S.cycle > 9.5) { S.cycle = 0; S.grid = this.makeGrid(); }
      }
      if (S.acc < 0.065) return;
      S.acc = 0;
      const g = S.grid, n = g.slice(), idx = (x, y) => y * CW + x, tick = Math.floor(S.t * 18);
      // Keep the aqueduct waterfall flowing gently
      for (let x = 46; x <= 49; x++) if (g[idx(x, 3)] === 0 && U.hash(x, tick, 11) < 0.55) n[idx(x, 3)] = 2;
      const neigh = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let y = CH - 1; y >= 0; y--) for (let x = 0; x < CW; x++) {
        const v = g[idx(x, y)];
        if (v === 4) { // fire spreads to wood, boils water into rising steam, drifts with wind
          if (U.hash(x + tick, y, 3) < 0.16) n[idx(x, y)] = 0;
          else if (y > 1 && g[idx(x, y - 1)] === 0 && U.hash(x, y, tick) < 0.28) n[idx(x, y - 1)] = 4;
          for (const [dx, dy] of neigh) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= CW || ny < 0 || ny >= CH) continue;
            const nv = g[idx(nx, ny)];
            if (nv === 1 && U.hash(nx, ny, tick + 5) < 0.36) { n[idx(nx, ny)] = 4; S.rxns++; }
            if (nv === 2) { n[idx(nx, ny)] = 6; n[idx(x, y)] = 6; S.rxns++; }
          }
          const wx = x + P.wind;
          if (wx >= 0 && wx < CW && g[idx(wx, y)] === 0 && U.hash(x, y, tick + 13) < 0.16) n[idx(wx, y)] = 4;
        } else if (v === 5) { // spark races through water & metal and ignites wood
          n[idx(x, y)] = g[idx(x, y)] === 5 ? (y >= 17 && x >= 37 && x <= 63 ? 2 : (x >= 59 && x <= 75 && y >= 12 && y <= 17 ? 3 : 0)) : 0;
          for (const [dx, dy] of neigh) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= CW || ny < 0 || ny >= CH) continue;
            const nv = g[idx(nx, ny)];
            if ((nv === 2 || nv === 3) && U.hash(nx, ny, tick + 2) < 0.72) { n[idx(nx, ny)] = 5; S.rxns++; }
            if (nv === 1) { n[idx(nx, ny)] = 4; S.rxns++; }
          }
        } else if (v === 6) { // steam rises & billows gently
          n[idx(x, y)] = 0;
          const sx = U.clamp(x + P.wind + (U.hash(x, y, tick) < 0.33 ? -1 : U.hash(x, y, tick) > 0.66 ? 1 : 0), 0, CW - 1);
          if (y > 1 && g[idx(sx, y - 1)] === 0 && U.hash(x, y, tick + 9) < 0.88) n[idx(sx, y - 1)] = 6;
        } else if (v === 2) { // water falls & levels
          if (y < CH - 1 && g[idx(x, y + 1)] === 0) { n[idx(x, y)] = 0; n[idx(x, y + 1)] = 2; }
          else if (y < CH - 1) {
            const d = ((x + tick) & 1) ? 1 : -1;
            if (x + d >= 0 && x + d < CW && g[idx(x + d, y + 1)] === 0) { n[idx(x, y)] = 0; n[idx(x + d, y + 1)] = 2; }
            else if (x + d >= 0 && x + d < CW && g[idx(x + d, y)] === 0 && y >= 16) { n[idx(x, y)] = 0; n[idx(x + d, y)] = 2; }
          }
        }
      }
      S.grid = n;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'scripted: only the key opens the door', good: false, verdict: '1 solution', caption: 'fire, water and metal are scenery; nobody wrote a reaction for them' },
        { label: 'rules: every material reacts', good: true, verdict: `${S.rxns} reactions so far`, caption: 'wood burns, water turns to steam, water and metal carry sparks' },
      ], (c, w, h, i) => {
        if (i === 0) {
          const ground = h - 34, tries = [[130, 'chest'], [270, 'flask'], [410, 'crate']], leg = (S.t * 0.5) % 4, stop = Math.min(3, Math.floor(leg)), part = leg - stop;
          const spots = [40, ...tries.map(([x]) => x - 30), 520], x = U.lerp(spots[stop], spots[stop + 1], Math.min(1, part * 1.6)), resting = part * 1.6 >= 1;
          U.world(c, 0, 28, w, h - 28, { theme: 'castle', line: ground - 28, ground: true });
          U.torch(c, 130, ground, S.t, 1.6); U.prop(c, 'flask', 270, ground, 32); U.prop(c, 'crate', 410, ground, 34); U.prop(c, 'door', 570, ground, 72);
          U.shadow(c, x, ground, 0, 22);
          U.hero(c, x, ground, { h: 34, color: C.bad, ...(!resting && { run: S.t * 11 }) });
          if (resting) U.tag(c, x, ground - 48, stop < 3 ? 'nothing happens' : 'needs the key', C.bad);
          return;
        }
        const top = 28, cw = w / CW, ch = (h - 40) / CH, fires = [], sparks = [], flicker = Math.floor(S.t * 10);
        c.fillStyle = '#141b24'; c.fillRect(0, top, w, h - 40);
        c.fillStyle = '#1b2530'; for (let k = 0; k < 5; k++) c.fillRect(40 + k * 128, top, 48, h - 40);
        for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
          const value = S.grid[y * CW + x];
          if (!value) continue;
          const open = y > 0 && S.grid[(y - 1) * CW + x] === 0;
          c.fillStyle = value === 4 ? ['#ffe9a8', '#ffb454', '#e8703a'][(x * 3 + y + flicker) % 3] : value === 2 ? (open ? '#a9dcec' : '#3f8fae') : open && value !== 6 ? ELEMENTS[value][1] : ELEMENTS[value][0];
          c.fillRect(Math.floor(x * cw), Math.floor(top + y * ch), Math.ceil(cw), Math.ceil(ch));
          if (value === 4 && (x + y) % 5 === 0) fires.push([x, y]);
          if (value === 5 && (x + y) % 3 === 0) sparks.push([x, y]);
        }
        fires.forEach(([x, y]) => U.glow(c, x * cw, top + y * ch, 30, '#ff9d42', 0.22));
        sparks.forEach(([x, y]) => U.glow(c, x * cw, top + y * ch, 20, '#fff3b0', 0.4));
      });
    },
  });

  // ---------- 5. Playtesting & killing your darlings ----------
  define('playtesting-and-kill-your-darlings', {
    h: 400, fidelity: 'model',
    modelNote: 'Models new-player navigation with probabilistic attraction toward a dead-end side room versus a lit exit rather than simulating real player vision.',
    tip: 'Click the bottom room to place a signpost', hint: 'New players look for the exit. Top: a shiny side room the designer loves pulls them away. Bottom: the side room is cut and the exit is lit. Click the bottom room to place a signpost.',
    params: [
      { k: 'cut', label: 'Bottom: cut the side room', type: 'bool', v: true },
      { k: 'cue', label: 'Bottom: light the real exit', type: 'bool', v: true },
      { k: 'n', label: 'Playtesters', min: 10, max: 40, step: 5, v: 25, reset: true },
    ],
    init(P) {
      const make = () => Array.from({ length: P.n }, (_, k) => ({
        x: 42, y: 74 + (U.hash(k, 1) - 0.5) * 44, vx: 65, vy: 0, state: 'go', wait: 0, seed: k, enters: k * 0.3,
      }));
      return { t: 0, testers: [make(), make()], heat: [new Float32Array(30), new Float32Array(30)], done: [0, 0], stuck: [0, 0], beacon: null };
    },
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.clicked && I.mouse.y > 200) {
        S.beacon = [U.clamp(I.mouse.x, 80, 560), U.clamp(I.mouse.y - 200, 42, 150)];
      }
      S.testers.forEach((list, i) => {
        const hasDarling = i === 0 || !P.cut;
        const hasCue = i === 1 && P.cue;
        list.forEach((p) => {
          if (S.t < p.enters) return;
          if (p.state === 'done') {
            p.wait += dt;
            if (p.wait > 1.2) { p.x = 42; p.y = 74 + (U.hash(p.seed + Math.floor(S.t), 5) - 0.5) * 44; p.state = 'go'; p.wait = 0; }
            return;
          }
          // Target: without visual cue or with shiny darling trap, many testers veer into the dead-end room at (290, 48)
          const fooled = hasDarling && p.x > 130 && p.x < 340 && U.hash(p.seed, 11) < (hasCue ? 0.18 : 0.68);
          let tx = 580, ty = 128;
          if (fooled) { tx = 290; ty = 48; }
          else if (i === 1 && S.beacon && p.x < S.beacon[0]) { tx = S.beacon[0]; ty = S.beacon[1]; }
          else if (!hasCue && p.x > 360 && p.x < 480 && U.hash(p.seed, 19) < 0.4) { tx = 430; ty = 64; } // wall confusion
          const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
          const sp = fooled && d < 28 ? 14 : 95;
          p.vx = U.lerp(p.vx, (dx / d) * sp + (U.hash(p.seed, Math.floor(S.t * 4)) - 0.5) * 30, Math.min(1, dt * 5));
          p.vy = U.lerp(p.vy, (dy / d) * sp + (U.hash(p.seed + 7, Math.floor(S.t * 4)) - 0.5) * 30, Math.min(1, dt * 5));
          p.x = U.clamp(p.x + p.vx * dt, 24, 595); p.y = U.clamp(p.y + p.vy * dt, 34, 152);
          // Record confusion heat where testers stall
          if (Math.hypot(p.vx, p.vy) < 35) {
            const bin = U.clamp(Math.floor((p.x / 640) * 30), 0, 29);
            S.heat[i][bin] = Math.min(1, S.heat[i][bin] + dt * 0.45);
            if (p.wait < 2.2) p.wait += dt;
            else { S.stuck[i]++; p.x = 42; p.wait = 0; }
          }
          if (Math.hypot(p.x - 580, p.y - 128) < 22) { S.done[i]++; p.state = 'done'; p.wait = 0; }
        });
      });
    },
    draw(ctx, S, P, W, H) {
      const total = [0, 1].map((i) => S.done[i] + S.stuck[i]), rate = total.map((count, i) => (count ? Math.round((S.done[i] / count) * 100) : null));
      const verdict = (i) => (rate[i] == null ? 'playtest running' : `${rate[i]}% find the exit`);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'keep the side room the designer loves', good: false, verdict: verdict(0), verdictGood: rate[0] >= 75, caption: 'the exit is obvious to the designer, but new players follow the shiny thing' },
        { label: `watch, then fix${P.cut ? ': side room cut' : ''}${P.cue ? ', exit lit' : ''}`, good: true, verdict: verdict(1), verdictGood: rate[1] >= 75, caption: 'watch in silence, find where players stop, and fix that spot' },
      ], (c, w, h, i) => {
        const lure = i === 0 || !P.cut, lit = i === 1 && P.cue;
        U.field(c, 0, 28, w, h - 40, { kind: 'stone', seed: 7 });
        U.wall(c, 0, 28, w, 14); U.wall(c, 0, h - 26, w, 14);
        U.wall(c, 226, 42, 10, 34); U.wall(c, 344, 42, 10, 34);
        if (lure) { U.glow(c, 290, 62, 56, C.yellow, 0.6); U.prop(c, 'chest', 290, 74, 24); }
        [[120, 'crate', 30], [152, 'crate', 24], [470, 'rock', 22]].forEach(([x, name, size]) => U.prop(c, name, x, 156, size));
        [[186, 62], [400, 62], [500, 62]].forEach(([x, y]) => U.torch(c, x, y, S.t, 1));
        if (lit) U.glow(c, 590, 128, 70, C.good, 0.8);
        U.prop(c, 'doorOpen', 600, 146, 40);
        if (i === 1 && S.beacon) { U.glow(c, S.beacon[0], S.beacon[1] - 10, 36, C.accent, 0.5); U.prop(c, 'flag', S.beacon[0], S.beacon[1], 26, { color: C.accent }); }
        S.testers[i].filter((tester) => S.t >= tester.enters).sort((a, b) => a.y - b.y).forEach((tester) => {
          const lost = tester.state !== 'done' && Math.hypot(tester.vx, tester.vy) < 35;
          U.hero(c, tester.x, tester.y + 8, { h: 18, color: lost ? C.bad : C.info, face: tester.vx < 0 ? -1 : 1, ...(!lost && { run: S.t * 11 + tester.seed }) });
        });
      });
    },
  });
})();
