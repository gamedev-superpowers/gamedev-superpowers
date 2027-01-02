// Demos for the architecture and systems design chapters
(() => {
  const { define, U } = window.Demo; const { C } = U;
  const box = (ctx, x, y, w, h, label, stroke = C.line, fill = C.bg2, color = C.ink, size = 10) => {
    U.shape(ctx, x, y, w, h, fill, stroke);
    U.text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, color, size, 'center');
  };

  // ---------- ECS: entities are columns of data, systems are loops over the columns that have what they need ----------
  const KINDS = [['position', C.info], ['speed', C.violet], ['health', C.good], ['burning', C.yellow]];
  const SYSTEMS = [['Move', [0, 1]], ['Burn', [2, 3]], ['Draw', [0]]];
  const ecsWorld = () => [[1, 1, 1, 0], [1, 1, 1, 0], [1, 0, 1, 0], [1, 0, 1, 0], [1, 1, 0, 0], [1, 0, 0, 0]].map((has, id) => has.map((on, k) => (on ? ecsData(k, id) : null)));
  const ecsData = (kind, id) => [{ x: 0 }, { v: [26, -18, 20, 30, 34, 16][id] }, { left: 100 }, { time: 6 }][kind];
  const ECS_SHOW = [[2.5, 3, 1], [7.5, 2, 3], [12.5, 0, 1], [16.5, 1, 3]]; // what the demo changes by itself: seconds, entity, component
  define('entity-component-system', {
    h: 400, fidelity: 'model', tip: 'Tap a cell to add or remove that data',
    modelNote: 'The three systems really run over this table, and they do so on every frame. The bright outline walks through them slowly so that you can follow. What each storage does to memory is in the lesson about data-oriented design.',
    hint: 'Every column is one thing in the game, and all it has is a number and some data. A system walks along the table and works on each column that has the data it needs. Tap the empty “speed” cell of the crate: nobody changed the code, and now it moves.',
    params: [{ k: 'pace', label: 'Walk through the systems', min: 0.5, max: 3, step: 0.25, v: 1, unit: '×' }],
    init: () => ({ t: 0, walk: 0, E: ecsWorld(), flash: [], mine: false }),
    cell: (id, k) => [104 + id * 88, 184 + k * 34, 82, 28],
    swap(S, id, k) { S.E[id][k] = S.E[id][k] ? null : ecsData(k, id); S.flash.push({ id, k, t: S.t }); },
    update(S, dt, P, I) {
      const before = S.t % 21; S.t += dt; S.walk += dt * P.pace; const now = S.t % 21;
      if (I.mouse.clicked) for (let id = 0; id < 6; id++) for (let k = 0; k < 4; k++) { const [x, y, w, h] = this.cell(id, k); if (I.mouse.x >= x && I.mouse.x < x + w + 6 && I.mouse.y >= y - 3 && I.mouse.y < y + h + 3) { S.mine = true; this.swap(S, id, k); } }
      if (!S.mine) { if (now < before) S.E = ecsWorld(); ECS_SHOW.forEach(([at, id, k]) => { if (before < at && now >= at) this.swap(S, id, k); }); }
      S.flash = S.flash.filter((f) => S.t - f.t < 1.4);
      // the systems: each asks only whether the data is there
      for (const [pos, speed] of S.E) if (pos && speed) { pos.x += speed.v * dt; if (Math.abs(pos.x) > 24) { pos.x = 24 * Math.sign(pos.x); speed.v *= -1; } }
      for (const thing of S.E) { const [, , health, fire] = thing; if (health && fire) { health.left = Math.max(0, health.left - 14 * dt); fire.time -= dt; if (fire.time <= 0) thing[3] = null; } }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const each = 2.4, turn = Math.floor(S.walk / each) % SYSTEMS.length, along = Math.min(5, Math.floor((S.walk % each) / 0.34)), [name, needs] = SYSTEMS[turn];
      const fits = S.E.map((thing) => needs.every((k) => thing[k])), many = fits.filter(Boolean).length;
      U.lanes(ctx, H, [{ label: 'six things, and the data they have', good: null, verdict: `${name} works on ${many} of 6`, caption: `${name} needs ${needs.map((k) => KINDS[k][0]).join(' and ')}. It does not know what a robot or a crate is.` }], (c, w, h) => {
        const ground = 156;
        U.world(c, 0, 28, w, 142, { theme: 'dusk', line: ground - 28, ground: true });
        S.E.forEach(([pos, speed, health, fire], id) => {
          const [x0, , cw] = this.cell(id, 0), middle = x0 + cw / 2;
          if (pos) {
            const x = middle + pos.x, dead = health && health.left <= 0, run = speed ? { run: S.t * 11 } : {};
            U.shadow(c, x, ground, 0, 30);
            if (id === 0) U.hero(c, x, ground, { h: 46, color: dead ? C.mute : C.info, face: speed && speed.v < 0 ? -1 : 1, hurt: !!fire || dead, ...run });
            else if (id === 1) U.hero(c, x, ground, { h: 50, kind: 'brute', color: dead ? C.mute : C.bad, face: speed && speed.v < 0 ? -1 : 1, hurt: !!fire || dead, ...run });
            else U.prop(c, ['', '', 'tree', 'crate', 'ship', 'rock'][id], x, ground - (id === 4 ? 14 : 0), [0, 0, 72, 34, 34, 26][id]);
            if (health) { c.fillStyle = C.bg; c.fillRect(x - 18, ground - 84, 36, 6); c.fillStyle = health.left > 35 ? C.good : C.bad; c.fillRect(x - 17, ground - 83, 0.34 * health.left, 4); }
            if (fire && health) for (let k = 0; k < 14; k++) { const u = (S.t * 1.6 + U.hash(k, id)) % 1; c.fillStyle = u < 0.35 ? '#fff3cf' : u < 0.7 ? C.yellow : '#e0562f'; c.globalAlpha = 1 - u * 0.7; c.fillRect(Math.round((x + (U.hash(id, k) - 0.5) * 30 * (1 - u * 0.5)) / 2) * 2, Math.round((ground - 6 - u * 46) / 2) * 2, 4, 4); c.globalAlpha = 1; }
          }
          U.tag(c, middle, 46, `#${id}`, C.ink);
        });
        c.fillStyle = C.bg; c.fillRect(0, 170, w, h - 170);
        KINDS.forEach(([label, color], k) => {
          const on = needs.includes(k), [, y, , ch] = this.cell(0, k);
          U.text(c, label, 92, y + 18, on ? color : C.mute, 12, 'right');
          S.E.forEach((thing, id) => {
            const [x, , cw] = this.cell(id, k), d = thing[k], lit = on && fits[id], flash = S.flash.find((f) => f.id === id && f.k === k);
            U.shape(c, x, y, cw, ch, d ? U.mix(color, C.bg, lit ? 0.5 : 0.78) : C.bg2, flash ? C.ink : lit && d ? color : C.line);
            if (d) U.text(c, [d.x != null && `x ${Math.round(d.x)}`, d.v != null && (d.v > 0 ? `→ ${d.v}` : `← ${-d.v}`), d.left != null && Math.ceil(d.left), d.time != null && `${Math.ceil(d.time)} s`][k], x + cw / 2, y + 18, lit || !on ? C.ink : C.mute, 11, 'center');
          });
        });
        // the loop, slowed down: one column after the other
        const [x, y, cw] = this.cell(along, 0); c.strokeStyle = fits[along] ? C.ink : C.mute; c.lineWidth = 2; if (!fits[along]) c.setLineDash([4, 4]); c.strokeRect(x - 2, y - 4, cw + 4, 4 * 34 + 2); c.setLineDash([]); c.lineWidth = 1;
        U.text(c, 'systems', 92, 348, C.mute, 12, 'right');
        SYSTEMS.forEach(([label, want], k) => {
          const on = k === turn, sx = 104 + k * 176;
          U.shape(c, sx, 330, 170, 28, on ? U.mix(C.ink, C.bg, 0.75) : C.bg2, on ? C.ink : C.line);
          U.text(c, U.phone ? label : `${label}: ${want.map((q) => KINDS[q][0]).join(' + ')}`, sx + 85, 348, on ? C.ink : C.mute, 11.5, 'center');
        });
      });
    },
  });


  // ---------- Component composition vs inheritance ----------
  const TRAITS = ['renders', 'collides', 'damageable', 'flies'], TC = [C.blue, C.teal, C.bad, C.violet];
  const COMBOS = [[1, 1, 0, 0], [1, 1, 1, 0], [1, 0, 0, 0], [1, 1, 1, 1], [0, 1, 0, 0], [1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1], [0, 0, 1, 0], [1, 0, 1, 1], [0, 1, 0, 1], [0, 1, 1, 1], [0, 0, 0, 1], [0, 0, 1, 1]];
  const NAMES = ['Wall', 'Enemy', 'Decal', 'Dragon', 'Trigger', 'Bird', 'Barrel', 'Ghost', 'Drone', 'Shield', 'Bat', 'Kite', 'Mine', 'Wisp', 'Spirit'];
  const PORTRAITS = {
    Enemy: (ctx, x, y, size) => U.hero(ctx, x, y, { kind: 'brute', h: size, color: C.violet }),
    Dragon: (ctx, x, y, size) => U.hero(ctx, x, y, { kind: 'brute', h: size, color: C.bad }),
    Wall: (ctx, x, y, size) => U.wall(ctx, x - size / 2, y - size * 0.8, size, size * 0.8),
    Ghost: (ctx, x, y, size) => U.hero(ctx, x, y, { h: size, color: C.ink, ghost: true }),
    Decal: 'flag', Trigger: 'spikes', Barrel: 'crate', Bird: 'ship', Drone: 'ship', Shield: 'shield', Bat: 'ship', Kite: 'flag', Mine: 'rock', Wisp: 'bolt', Spirit: 'flask',
  };
  function portrait(ctx, name, x, y, size) {
    const look = PORTRAITS[name];
    if (typeof look === 'function') look(ctx, x, y, size);
    else U.prop(ctx, look, x, y, look === 'spikes' || look === 'ship' ? size * 0.5 : size * 0.8);
  }
  define('component-composition', {
    h: 458,
    fidelity: 'model',
    modelNote: 'A diagram of code structure: it counts abilities written twice in an inheritance tree versus shared parts in a component list; nothing is executed or timed.', hint: 'Choose one ability to follow it in both pictures.',
    params: [{ k: 'auto', label: 'Grow the set every 2 s', type: 'bool', v: true }, { k: 'n', label: 'Starting object types', min: 2, max: 15, step: 1, v: 6 }, { k: 'focus', type: 'select', label: 'Highlight ability', options: ['All',...TRAITS], v:'All' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); const n = P.auto ? P.n + (Math.floor(S.t / 2) % (16-P.n)) : P.n, combos = COMBOS.slice(0, n);
      // trie in trait order
      const nodes = [{ depth: -1, kids: {}, trait: null, x: 0 }]; let dup = 0; const occ = [0, 0, 0, 0];
      combos.forEach((c, ci) => { let cur = nodes[0]; for (let t = 0; t < 4; t++) { if (!c[t]) continue; if (!cur.kids[t]) { const nd = { depth: t, trait: t, kids: {}, parent: cur, objs: [] }; cur.kids[t] = nd; nodes.push(nd); occ[t]++; } cur = cur.kids[t]; } (cur.objs ||= []).push(NAMES[ci]); });
      occ.forEach((o) => { dup += Math.max(0, o - 1); }); const focus = TRAITS.indexOf(P.focus);
      const copies=focus<0?dup:Math.max(0,occ[focus]-1);
      const users=focus<0?n:combos.filter(c=>c[focus]).length;
      U.lanes(ctx, H, [
        { label: 'a family tree', good: !copies, verdict: `${copies} abilities written twice`, caption: 'pink boxes repeat code that already exists on another branch' },
        { label: 'a list of parts', good: true, verdict: `${users} objects share ${focus < 0 ? occ.filter(Boolean).length : Number(!!users)} parts`, caption: 'a new creature is a new list, not new code' },
      ], (ctx, w, h, i) => {
        if (!i) {
          // layout leaves left to right
          let leaf = 0; const place = (nd) => { const ks = Object.values(nd.kids); if (!ks.length) { nd.x = leaf++; return nd.x; } const xs = ks.map(place); nd.x = (Math.min(...xs) + Math.max(...xs)) / 2; return nd.x; }; place(nodes[0]);
          const sx = (x) => (leaf === 1 ? w / 2 : 44 + (x / (leaf - 1)) * (w - 88)), sy = (d) => 38 + (d + 1) * 35, seen = [0, 0, 0, 0];
          const bw = Math.min(68, leaf > 1 ? Math.floor((w - 88) / (leaf - 1)) - 6 : 68);
          nodes.forEach((nd) => { if (nd.parent) { ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(sx(nd.parent.x), sy(nd.parent.depth) + 8); ctx.lineTo(sx(nd.x), sy(nd.depth) - 8); ctx.stroke(); } });
          nodes.forEach((nd) => { if (nd.trait == null) { box(ctx, sx(nd.x) - 30, sy(-1) - 7, 60, 18, 'object'); return; } ctx.globalAlpha = focus < 0 || focus === nd.trait ? 1 : 0.28; const first = !seen[nd.trait]++; box(ctx, sx(nd.x) - bw / 2, sy(nd.depth) - 9, bw, 18, TRAITS[nd.trait], first ? (nd.trait === 2 ? C.accent : TC[nd.trait]) : C.bad, first ? C.bg2 : U.mix(C.bad, C.bg, 0.8), first ? C.ink : C.bad, bw < 64 ? 8 : 9);
            if (nd.objs && nd.objs.length) { const hasKids = Object.keys(nd.kids).length > 0; portrait(ctx, nd.objs[0], hasKids ? sx(nd.x) + bw / 2 + 11 : sx(nd.x), hasKids ? sy(nd.depth) + 7 : sy(nd.depth) + 27, hasKids ? 14 : 16); } ctx.globalAlpha = 1; });
        } else {
          const cw = (w - 114) / n;
          TRAITS.forEach((t, k) => U.text(ctx, t, 92, 50 + k * 26, TC[k], 10, 'right'));
          combos.forEach((c, ci) => { const x = 100 + ci * cw; c.forEach((on, k) => { if (on) { ctx.globalAlpha=focus<0||focus===k?1:.2; ctx.fillStyle = TC[k] + '55'; ctx.strokeStyle = TC[k]; ctx.beginPath(); ctx.roundRect(x + 3, 40 + k * 26, cw - 6, 16, 4); ctx.fill(); ctx.stroke(); ctx.globalAlpha=1; } }); });
          combos.forEach((_, k) => portrait(ctx, NAMES[k], 100 + (k + 0.5) * cw, 200, Math.min(40, cw - 4)));
        }
      });
    },
  });

  // ---------- Event bus ----------
  const SYS = ['UI', 'Audio', 'Trophies', 'Analytics', 'Save', 'Music'];
  function curve(ctx, x1, y1, x2, y2, col, lw = 1.2) {
    const mx = (x1 + x2) / 2;
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.bezierCurveTo(mx, y1, mx, y2, x2, y2); ctx.stroke(); ctx.lineWidth = 1;
  }
  function curvePt(x1, y1, x2, y2, u) {
    const mx = (x1 + x2) / 2, t = 1 - u;
    return [t ** 3 * x1 + 3 * t * t * u * mx + 3 * t * u * u * mx + u ** 3 * x2, t ** 3 * y1 + 3 * t * t * u * y1 + 3 * t * u * u * y2 + u ** 3 * y2];
  }
  define('event-bus', {
    h: 460,
    fidelity: 'model',
    modelNote: 'An animated model of three ways to pass on news (direct calls, an event heard at once, an event that waits). The order of the calls is real, the time they take is not.', hint: 'The robot is knocked out, and other systems have to know. Raise the number of systems: only the first robot needs a new line of code for each one. Then watch when the news arrives.',
    params: [{ k: 'n', label: 'Systems that want to know', min: 1, max: 6, step: 1, v: 6 }, { k: 'rate', label: 'Events per second', min: 0.2, max: 2, step: 0.1, v: 0.4 }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const period = 1 / P.rate, phase = (S.t % period) / period, calls = (n) => `the robot’s code makes ${n} call${n === 1 ? '' : 's'}`;
      const lanes = [
        { label: 'the robot calls each system', good: P.n === 1, verdict: calls(P.n), caption: 'every new system means another line in the code of the robot' },
        { label: 'one announcement, heard at once', good: true, verdict: calls(1), caption: 'the systems signed up by themselves. They run right away, in the middle of what the robot was doing' },
        { label: 'one announcement that waits in line', good: true, verdict: calls(1), caption: 'the systems run at the end of the frame, when nothing else is half done' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const direct = i === 0, queued = i === 2, color = direct && P.n > 1 ? C.bad : C.good, middle = h / 2 + 2;
        const hub = direct ? [104, middle] : [268, middle], start = [0.08, 0.2, 0.62][i], speed = 6;
        const spots = SYS.map((_, k) => [342 + (k % 3) * 98, middle - 22 + Math.floor(k / 3) * 44]).slice(0, P.n);
        const dead = phase > 0.04 && phase < 0.9, reached = (phase - start) * speed > 1 && phase < 0.9;

        spots.forEach(([x, y]) => curve(ctx, ...hub, x, y, reached ? color : C.line, 2));
        if (!direct) curve(ctx, 104, middle, 180, middle, C.accent, 2);
        const pulse = (from, to, u, tint) => {
          if (u < 0 || u > 1) return;
          const [x, y] = curvePt(...from, ...to, u);
          U.glow(ctx, x, y, 14, tint, 0.9);
          ctx.fillStyle = tint; ctx.fillRect(x - 4, y - 4, 8, 8);
        };
        spots.forEach((spot) => pulse(hub, spot, (phase - start) * speed, color));
        if (!direct) pulse([104, middle], [180, middle], (phase - 0.08) * 9, C.accent);

        U.hero(ctx, 62, middle + 26, { h: 44, color: C.accent, hurt: dead });
        if (!direct) box(ctx, 180, middle - 16, 88, 32, queued ? 'event queue' : 'event bus', C.info, C.bg, C.info, 11);
        if (queued && phase > 0.2 && phase < 0.62) U.text(ctx, 'waits for the end of the frame', 224, middle + 36, C.accent, 11, 'center');
        spots.forEach(([x, y], k) => box(ctx, x, y - 13, 88, 26, SYS[k], reached ? color : C.line, reached ? U.mix(color, C.bg, 0.75) : C.bg2, C.ink, 10.5));
      });
    },
  });


  // ---------- Command pattern: replay ----------
  const RDT = 1 / 60, KICKS = [[30, -1], [95, 1], [160, -1], [240, 1], [330, -1], [420, 1], [500, -1]];
  function simRun(steps, mode, jitter, seed) {
    const r = U.rng(seed), r2 = U.rng((seed * 7 + 13) >>> 0), b = { x: 300, y: 60, vx: 90, vy: 0 }, out = []; let t = 0, k = 0;
    const kick = (dir, rnd) => { b.vx += dir * (80 + rnd() * 120); b.vy -= 160 + rnd() * 80; };
    while (out.length < steps) {
      const dt = mode ? RDT * (1 + (r2() - 0.5) * 2 * jitter) : RDT; t += dt;
      while (k < KICKS.length && (mode ? t >= KICKS[k][0] * RDT : out.length >= KICKS[k][0])) { kick(KICKS[k][1], mode ? Math.random : r); k++; }
      b.vy += 600 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 0.3 * dt;
      if (b.y > 120) { b.y = 120; b.vy *= -0.8; } if (b.y < 40) { b.y = 40; b.vy *= -0.5; } if (b.x < 24 || b.x > 612) { b.vx *= -1; b.x = U.clamp(b.x, 24, 612); }
      out.push([b.x, b.y]);
    }
    return out;
  }
  define('command-pattern', {
    h: 400, hint: 'Seven button presses were recorded. Both robots get the same seven again. The white outline is the first run, so watch which robot stays inside it.',
    params: [{ k: 'jit', label: 'Frame-time jitter during replay', min: 0, max: 0.6, step: 0.05, v: 0.25 }],
    init: () => ({ t: 0, key: '' }),
    update(S, dt, P) { S.t += dt; const key = String(P.jit); if (key !== S.key || S.t > 10) { S.key = key; S.t = 0; S.orig = simRun(600, 0, 0, 77); S.rep = [simRun(600, 1, P.jit, 5 + ((Math.random() * 1000) | 0)), simRun(600, 0, 0, 77)]; } },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const now = Math.min(599, Math.floor((S.t / 10) * 600));
      const error = S.rep.map((run) => Math.hypot(run[now][0] - S.orig[now][0], run[now][1] - S.orig[now][1]));
      const lanes = [
        { label: 'same buttons, new frame times, new luck', good: false, verdict: `${Math.round(error[0])} px off`, caption: 'tiny differences in time and luck grow into another story' },
        { label: 'same buttons, same step, same luck', good: true, verdict: `${error[1].toFixed(1)} px off`, caption: 'the same button on the same step gives the same jump: that makes replays and undo possible' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const ground = 148, top = ground - 120, color = i ? C.good : C.bad, run = S.rep[i];
        U.world(ctx, 0, 0, w, h, { theme: 'dusk', line: ground, ground: true, seed: 4 });
        const spot = ([x, y]) => [x, top + y];
        U.trail(ctx, S.orig.slice(Math.max(0, now - 90), now).map(spot).map(([x, y]) => [x, y - 14]), C.ink + '77', 6);
        U.trail(ctx, run.slice(Math.max(0, now - 90), now).map(spot).map(([x, y]) => [x, y - 14]), color, 5);
        const [gx, gy] = spot(S.orig[now]), [x, y] = spot(run[now]), previous = run[Math.max(0, now - 1)];
        U.shadow(ctx, x, ground, ground - y, 22);
        U.hero(ctx, x, y, { h: 32, color, face: x >= previous[0] ? 1 : -1, air: ground - y > 4 });
        U.hero(ctx, gx, gy, { h: 32, color: C.ink, ghost: true });
        if (error[i] > 40) U.tag(ctx, U.clamp(gx, 50, w - 50), Math.max(44, gy - 42), 'original', C.ink);

        ctx.fillStyle = C.bg; ctx.fillRect(0, 158, w, h - 158);
        KICKS.forEach(([tick, dir]) => {
          const at = 14 + (tick / 600) * (w - 64), done = tick <= now;
          U.shape(ctx, at, 161, 34, 17, done ? (i ? C.good : C.bad) : C.bg2, C.line);
          U.text(ctx, dir < 0 ? '←' : '→', at + 17, 174, done ? C.bg : C.mute, 11, 'center');
        });
        ctx.fillStyle = C.ink; ctx.fillRect(14 + (now / 600) * (w - 64), 158, 2, 23);
      });
    },
  });

  // ---------- Service locator / dependency injection ----------
  const CLS = ['Player', 'Enemy', 'Inventory', 'Shop', 'Quest', 'Settings', 'Pause', 'Respawn', 'Profile', 'Lobby', 'Crafting', 'Mail'];
  const USES = CLS.map((_, k) => [k % 2 === 0 || k === 7, k % 3 !== 2, k % 4 === 1 || k > 8]);
  define('service-locator-and-dependency-injection', {
    h: 440, hint: 'Every few seconds the game moves to another platform. Pink robots are files you must open and change.',
    params: [{ k: 'svc', label: 'Swap which service', type: 'select', options: ['Save', 'Audio', 'Analytics'], v: 'Save' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); const si = ['Save', 'Audio', 'Analytics'].indexOf(P.svc), touched = USES.filter((u) => u[si]).length, flash = (S.t % 4) < 1.8;
      U.lanes(ctx, H, [
        { label: 'everyone calls the service directly', good: false, verdict: `new ${P.svc.toLowerCase()} service: ${touched} files to change`, caption: 'each file knows exactly which service it uses, so all of them must change' },
        { label: 'one file hands out the services', good: true, verdict: `new ${P.svc.toLowerCase()} service: 1 file to change`, caption: 'the other files only ask for a service, and the red robot chooses which one they get' },
      ], (ctx, w, h, i) => {
        const top = 40, ground = h - 40, spots = [190, 320, 450], icons = ['chest', 'speaker', 'screen'], tone = i ? C.good : C.bad;
        CLS.forEach((_, k) => {
          const x = 45 + k * 50, uses = USES[k][si], hot = uses && flash;
          if (uses) { ctx.strokeStyle = flash ? tone : C.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(spots[si], top + 46); ctx.bezierCurveTo(spots[si], top + 90, x, ground - 74, x, ground - 32); ctx.stroke(); ctx.lineWidth = 1; }
          U.shadow(ctx, x, ground, 0, 18);
          U.hero(ctx, x, ground, { h: 28, color: hot && !i ? C.bad : uses ? C.info : '#5d6f72', hurt: hot && !i });
        });
        spots.forEach((x, k) => {
          const hot = k === si && flash;
          U.shape(ctx, x - 24, top, 48, 46, hot ? U.mix(tone, C.bg, 0.65) : C.bg2, k === si ? tone : C.line);
          U.prop(ctx, icons[k], x, top + 37, 28);
        });
        if (!i) return;
        U.shape(ctx, 24, top, 48, 46, flash ? U.mix(C.accent, C.bg, 0.6) : C.bg2, C.accent);
        U.hero(ctx, 48, top + 40, { h: 32, color: C.accent });
        curve(ctx, 72, top + 23, spots[si] - 24, top + 23, C.accent, 2);
      });
    },
  });

  // ---------- Update order ----------
  define('update-order-and-tick-groups', {
    h: 380, hint: 'A robot swings a sword. The small picture enlarges the hand.',
    params: [{ k: 'speed', label: 'Swing speed', min: 1, max: 8, step: 0.5, v: 4.5, unit: ' rad/s' }, { k: 'fps', label: 'Frame rate', min: 24, max: 144, step: 1, v: 45, unit: ' fps' }],
    init: () => ({ t: 0, acc: 0, a: 0, prev: 0, trail: [] }),
    update(S, dt, P) {
      S.acc += dt; const fdt = 1 / P.fps;
      while (S.acc >= fdt) { S.acc -= fdt; S.prev = S.a; S.a += P.speed * fdt; S.trail.push(S.a); if (S.trail.length > 7) S.trail.shift(); }
      S.t += dt;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const radius = 48, lag = (radius * P.speed) / P.fps, zoom = 4;
      const lanes = [
        { label: 'sword updates before the hand', good: false, verdict: `${lag.toFixed(1)} px apart`, caption: 'the sword uses the position the hand had one frame ago' },
        { label: 'sword updates after the hand', good: true, verdict: 'always together', caption: 'first the thing that moves, then the things it carries' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const center = [128, 104], ground = 146, color = i ? C.good : C.bad, swordAngle = i ? S.a : S.prev;
        const at = (angle, r) => [center[0] + Math.cos(angle) * r, center[1] + Math.sin(angle) * r];
        const hand = at(S.a, radius), hilt = at(swordAngle, radius);
        const arm = () => {
          U.pixelLine(ctx, ...center, ...hand, C.mute, 5);
          U.blade(ctx, ...hilt, swordAngle, 54, { color: U.mix(color, '#ffffff', 0.4) });
          ctx.fillStyle = C.accent; ctx.fillRect(hand[0] - 5, hand[1] - 5, 10, 10);
          ctx.fillStyle = color; ctx.fillRect(hilt[0] - 2, hilt[1] - 2, 4, 4);
        };
        U.world(ctx, 0, 0, 262, h, { theme: 'castle', line: ground, ground: true });
        U.torch(ctx, 80, 92, S.t);
        S.trail.forEach((angle, k) => { ctx.globalAlpha = (k / S.trail.length) * 0.35; U.pixelLine(ctx, ...at(angle, radius + 12), ...at(angle, radius + 50), C.ink, 4); });
        ctx.globalAlpha = 1;
        U.hero(ctx, center[0], ground, { h: 58, color: C.accent, face: Math.cos(S.a) >= 0 ? 1 : -1 });
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 262, h); ctx.clip(); arm(); ctx.restore();

        const lens = { x: 280, y: 40, size: 122 };
        ctx.save();
        ctx.beginPath(); ctx.rect(lens.x, lens.y, lens.size, lens.size); ctx.clip();
        ctx.fillStyle = C.bg2; ctx.fillRect(lens.x, lens.y, lens.size, lens.size);
        ctx.translate(lens.x + lens.size / 2, lens.y + lens.size / 2); ctx.scale(zoom, zoom); ctx.translate(-hand[0], -hand[1]);
        arm();
        ctx.restore();
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(lens.x, lens.y, lens.size, lens.size); ctx.lineWidth = 1;

        const order = i ? ['input', 'move', 'hand', 'sword', 'camera', 'draw'] : ['input', 'sword', 'move', 'hand', 'camera', 'draw'];
        const active = Math.floor(S.t * 3) % order.length;
        order.forEach((step, k) => {
          const x = 424 + (k % 3) * 68, y = 60 + Math.floor(k / 3) * 46, key = step === 'sword' ? color : step === 'hand' ? C.accent : C.line;
          box(ctx, x, y, 60, 30, step, key, k === active ? U.mix(key, C.bg, 0.45) : C.bg2, C.ink, 11);
          if (k % 3 < 2) { ctx.fillStyle = C.line; ctx.fillRect(x + 61, y + 14, 6, 3); }
        });
      });
    },
  });

  // ---------- Data-driven design ----------
  define('data-driven-design', {
    h: 420, hint: 'A designer makes the same changes in both rows until every enemy reaches the green band. Only the time spent waiting is different.',
    params: [{ k: 'build', label: 'Rebuild + restart', min: 10, max: 300, step: 10, v: 90, unit: ' s' }, { k: 'hot', label: 'Hot reload', min: 0.5, max: 10, step: 0.5, v: 2, unit: ' s' }, { k: 'n', label: 'Tweaks', min: 5, max: 60, step: 5, v: 30 }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const think = 20, per = [think + P.build, think + P.hot], total = per.map((s) => (P.n * s) / 60), clock = ((S.t % 12) / 12) * total[0] * 60 * 1.05;
      const random = U.rng(8), start = Array.from({ length: 10 }, () => 2 + random() * 10), target = 6;
      const timeToKill = (k, steps) => start[k] + (target - start[k]) * (1 - 0.82 ** steps);
      const lanes = [
        { label: 'numbers inside the code', good: false, verdict: `${total[0].toFixed(0)} min for ${P.n} changes`, caption: `${((P.n * P.build) / 60).toFixed(0)} of those minutes are spent waiting for the game to build` },
        { label: 'numbers in a data file', good: true, verdict: `${total[1].toFixed(0)} min for ${P.n} changes`, caption: 'the game reads the new number while it runs, so you can try more ideas' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const done = Math.min(P.n, Math.floor(clock / per[i])), ground = h - 34, view = 392, y = (v) => ground - 34 - (v / 13) * 92;
        U.world(ctx, 0, 0, view, h, { theme: 'lab', line: ground, ground: true });
        ctx.fillStyle = C.good + '40'; ctx.fillRect(0, y(6.6), view, y(5.4) - y(6.6));
        U.text(ctx, 'target', 10, 44, C.good, 10);
        for (let k = 0; k < 10; k++) {
          const v = timeToKill(k, (done * 10) / P.n), x = 28 + k * 37, balanced = Math.abs(v - target) < 0.6, color = balanced ? C.good : C.bad;
          U.hero(ctx, x, ground, { kind: 'brute', h: 30, color });
          ctx.fillStyle = C.bg; ctx.fillRect(x - 7, y(v) - 2, 14, ground - 34 - y(v) + 2);
          ctx.fillStyle = color; ctx.fillRect(x - 5, y(v), 10, ground - 34 - y(v));
        }
        const left = view + 14, columns = 10, cell = (w - left - 12) / columns, phase = (clock % per[i]) / per[i];
        ctx.fillStyle = C.bg; ctx.fillRect(view, 0, w - view, h);
        U.text(ctx, `${(Math.min(clock, P.n * per[i]) / 60).toFixed(0)} min`, left, 58, C.ink, 18, 'left', U.MONO);
        U.text(ctx, `change ${done} of ${P.n}`, w - 12, 56, C.mute, 10, 'right');
        for (let k = 0; k < P.n; k++) {
          const x = left + (k % columns) * cell, top = 70 + Math.floor(k / columns) * 18, fill = k < done ? 1 : k === done ? phase : 0, thinking = think / per[i];
          ctx.fillStyle = C.bg2; ctx.fillRect(x, top, cell - 3, 14);
          ctx.fillStyle = C.info; ctx.fillRect(x, top, (cell - 3) * Math.min(fill, thinking), 14);
          ctx.fillStyle = i ? C.good : C.bad; ctx.fillRect(x + (cell - 3) * thinking, top, (cell - 3) * Math.max(0, fill - thinking), 14);
        }
        U.text(ctx, 'thinking', left, h - 28, C.info, 10);
        U.text(ctx, 'waiting', left + 56, h - 28, i ? C.good : C.bad, 10);
      });
    },
  });

  // ---------- Economy sinks and faucets ----------
  define('economy-sinks-and-faucets', {
    h: 420, hint: 'Average gold per player over 100 hours. Prices are assumed to follow the gold that players hold.',
    params: [{ k: 'grow', label: 'Income growth per hour', min: 0, max: 8, step: 0.5, v: 3, unit: ' %' }, { k: 'share', label: 'Scaled sink (bottom)', min: 50, max: 100, step: 1, v: 95, unit: ' % of income' }, { k: 'cos', label: 'Cosmetic sink (bottom)', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const hours = 100, now = Math.min(hours, ((S.t % 12) / 10) * hours), hour = Math.round(now);
      const run = (scaled) => {
        let gold = 300;
        const points = [gold];
        for (let t = 1; t <= hours; t++) {
          const income = 50 * (1 + P.grow / 100) ** t;
          const sink = scaled ? income * (P.share / 100) + (P.cos ? Math.max(0, gold - 300) * 0.2 : 0) : 40;
          gold = Math.max(0, gold + income - sink);
          points.push(gold);
        }
        return points;
      };
      const runs = [run(false), run(true)], prices = runs.map((r) => r[hour] / r[1]), final = runs.map((r) => r[hours] / r[1]), top = Math.max(...runs[0]) * 1.05;
      const lanes = [
        { label: 'repairs always cost the same', good: false, verdict: `prices ×${final[0].toFixed(0)} by hour 100`, caption: 'players earn more every level, so gold piles up and prices explode' },
        { label: 'costs grow with income', good: true, verdict: `prices ×${final[1].toFixed(1)} by hour 100`, verdictGood: final[1] < 5, caption: 'what players earn also leaves the game, so a potion stays affordable' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const points = runs[i], ground = h - 40, color = i ? C.good : C.bad, view = 360;
        U.world(ctx, 0, 0, view, h, { theme: 'cavern', line: ground, ground: true, seed: 3 });
        const coins = Math.min(260, Math.round((points[hour] / 300) * 5)), pile = 250;
        for (let k = 0, row = 0, width = Math.max(3, Math.ceil(Math.sqrt(coins * 2.6))); k < coins; row++, width = Math.max(1, width - 1)) {
          for (let c = 0; c < width && k < coins; c++, k++) U.prop(ctx, 'coin', pile + (c - (width - 1) / 2) * 9 + (U.hash(k, row) - 0.5) * 4, ground - row * 6, 12);
        }
        U.hero(ctx, 70, ground, { h: 40, color: C.info, hurt: prices[i] > 4, face: 1 });
        U.tag(ctx, 78, ground - 54, prices[i] > 4 ? `potion: ${Math.round(5 * prices[i])} gold?!` : `potion: ${Math.round(5 * prices[i])} gold`, prices[i] > 4 ? C.bad : C.good);
        U.prop(ctx, 'flask', 116, ground, 22);

        const left = view + 14, width = w - left - 14, base = h - 40, height = base - 70;
        ctx.fillStyle = C.bg; ctx.fillRect(view, 0, w - view, h);
        U.text(ctx, 'gold per player', left, 52, C.mute, 10);
        U.text(ctx, Math.round(points[hour]).toLocaleString('en'), w - 14, 54, color, 16, 'right', U.MONO);
        ctx.fillStyle = C.line; ctx.fillRect(left, base, width, 2);
        ctx.fillStyle = color;
        for (let t = 0; t <= hour; t++) { const size = (points[t] / top) * height; ctx.fillRect(left + (t / hours) * (width - 3), base - Math.max(2, size), 3, Math.max(2, size)); }
        U.text(ctx, `hour ${hour}`, left, base + 14, C.mute, 10);
      });
    },
  });

  // ---------- Progression curves ----------
  define('progression-curves', {
    h: 470, hint: 'Hours spent on each level from 1 to 50. Every curve is scaled so level 10 takes one hour, so you can compare the shapes.',
    params: [{ k: 'p', label: 'Polynomial exponent', min: 1.2, max: 3, step: 0.1, v: 1.8 }, { k: 'g', label: 'Exponential growth', min: 1.02, max: 1.2, step: 0.01, v: 1.12, unit: '× per level' }, { k: 'inc', label: 'Income growth', min: 0, max: 10, step: 0.5, v: 5, unit: ' % per level' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const levels = Array.from({ length: 50 }, (_, k) => k + 1), income = (l) => 100 * (1 + P.inc / 100) ** (l - 1);
      const costs = [(l) => 100 * l, (l) => 100 * l ** P.p, (l) => 100 * P.g ** l];
      const results = costs.map((cost) => {
        const scale = income(10) / cost(10), time = levels.map((l) => (scale * cost(l)) / income(l));
        return { time, total: time.reduce((a, b) => a + b, 0), ratio: time[49] / time[9] };
      });
      const names = ['linear: 100 × level', `polynomial: 100 × level^${P.p}`, `exponential: 100 × ${P.g}^level`];
      const captions = ['income outgrows cost: late levels fly by and stop feeling earned', 'cost grows a bit faster than income: each level takes a similar, slowly rising time', 'cost doubles every few levels: a wall at the end (good for prestige, bad for the main path)'];
      const lanes = results.map(({ total, ratio }, k) => {
        const good = ratio >= 1 && ratio <= 4;
        return { label: names[k], good, verdict: `${total.toFixed(0)} hours to level 50`, caption: captions[k] };
      });
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const { time } = results[i], base = h - 32, width = w / 50, highest = Math.max(...time), progress = (S.t * 6) % 50, level = Math.floor(progress);
        U.world(ctx, 0, 0, w, h, { theme: ['desert', 'dusk', 'snow'][i], line: base, seed: i + 2 });
        const top = (k) => base - Math.max(4, (time[k] / highest) * (base - 62));
        time.forEach((_, k) => { const y = Math.round(top(k) / 2) * 2; U.platform(ctx, k * width, y, width + 1, h - y, { open: true }); if (k > level) { ctx.fillStyle = C.bg + '59'; ctx.fillRect(k * width, y, width, h - y); } });
        const next = Math.min(49, level + 1), climb = U.lerp(top(level), top(next), progress - level), x = (progress + 0.5) * width;
        U.hero(ctx, x, climb, { h: 26, color: C.accent, run: S.t * 16 });
        const hours = time[level];
        U.tag(ctx, U.clamp(x, 66, w - 66), Math.max(44, climb - 38), `level ${level + 1}: ${hours < 1 ? `${(hours * 60).toFixed(0)} min` : `${hours.toFixed(1)} h`}`, C.ink);
      });
    },
  });

  // ---------- Loot tables and pity (PRD) ----------
  const prdC = (p) => { let lo = 0, hi = p; for (let it = 0; it < 60; it++) { const c = (lo + hi) / 2; let e = 0, miss = 1; for (let n = 1; n < 1000; n++) { const q = Math.min(1, c * n); e += n * miss * q; miss *= 1 - q; if (miss < 1e-12) break; } (1 / e > p ? (hi = c) : (lo = c)); } return (lo + hi) / 2; };
  define('loot-tables-and-pity', {
    h: 440, hint: '10,000 players open 40 chests each. Every block counts players by the longest run of misses they had in those 40 tries. Both rows give out about the same number of drops. The second one starts with a low chance that grows after every miss and goes back down after a drop, as in Warcraft III and Dota 2.',
    params: [{ k: 'p', label: 'Drop chance', min: 5, max: 50, step: 1, v: 25, unit: ' %' }, { k: 'bad', label: 'Count as “brutal” from', min: 5, max: 25, step: 1, v: 10, unit: ' misses in a row' }],
    init: () => ({ t: 0, key: '' }),
    update(S, dt, P) { S.t += dt; const key = `${P.p}`; if (key !== S.key) { S.key = key; S.c = prdC(P.p / 100); S.res = null; S.done = 0; }
      if (!S.res) S.res = [0, 1].map(() => ({ hist: new Array(60).fill(0), hits: 0, tries: 0 }));
      const r = U.rng((S.done + 11) * 977), p = P.p / 100, batch = 600;
      for (let k = 0; k < batch && S.done < 10000; k++, S.done++) for (let m = 0; m < 2; m++) { let streak = 0, best = 0, n = 0, hits = 0; for (let a = 0; a < 40; a++) { n++; const q = m ? Math.min(1, S.c * n) : p; if (r() < q) { hits++; n = 0; streak = 0; } else { streak++; best = Math.max(best, streak); } } const R = S.res[m]; R.hist[Math.min(59, best)]++; R.hits += hits; R.tries += 40; }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.res) return;
      const stats = S.res.map((r) => ({ rate: (r.hits / Math.max(1, r.tries)) * 100, unlucky: (r.hist.slice(P.bad).reduce((a, b) => a + b, 0) / Math.max(1, S.done)) * 100 }));
      const lanes = [
        { label: `${P.p}% chance every time`, good: false, verdict: `${stats[0].unlucky.toFixed(0)}% of players miss ${P.bad} in a row`, caption: `${stats[0].rate.toFixed(1)}% of all tries drop something, but over 40 tries many players meet a very long dry streak` },
        { label: 'the chance grows after every miss', good: true, verdict: `${stats[1].unlucky.toFixed(0)}% of players miss ${P.bad} in a row`, caption: `${stats[1].rate.toFixed(1)}% of all tries drop something, almost the same, without the terrible streaks` },
      ];
      const bins = 30, peak = Math.max(1, ...S.res.flatMap((r) => r.hist.slice(0, bins)));
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const base = h - 38, left = 150, width = (w - left - 14) / bins, block = 6;
        const tries = Array.from({ length: 12 }, (_, k) => U.hash(k, Math.floor(S.t / 3), 70 + i) < (i ? Math.min(1, S.c * (k + 1)) : P.p / 100));
        const step = Math.floor((S.t % 3) * 5), drop = tries.indexOf(true), open = drop >= 0 && step >= drop;
        U.world(ctx, 0, 0, 132, h, { theme: 'castle', line: base, ground: true });
        if (open) U.glow(ctx, 66, base - 18, 60, C.yellow, 0.9);
        U.prop(ctx, open ? 'chestOpen' : 'chest', 66 + (open ? 0 : Math.sin(S.t * 40) * 1.5), base, 36);
        U.tag(ctx, 66, base - 56, open ? 'drop!' : `miss ×${Math.min(step, 11) + 1}`, open ? C.yellow : C.mute);

        for (let k = 0; k < bins; k++) {
          const count = S.res[i].hist[k] + (k === bins - 1 ? S.res[i].hist.slice(bins).reduce((a, b) => a + b, 0) : 0);
          ctx.fillStyle = k >= P.bad ? C.bad : i ? C.good : C.accent;
          const blocks = Math.ceil((count / peak) * ((base - 46) / block));
          for (let b = 0; b < blocks; b++) ctx.fillRect(left + k * width + 1, base - (b + 1) * block, width - 3, block - 2);
          if (k % 5 === 0) U.text(ctx, `${k}`, left + (k + 0.5) * width, base + 14, C.mute, 10, 'center');
        }
        ctx.fillStyle = C.line; ctx.fillRect(left, base, w - left - 14, 2);
        ctx.fillStyle = C.bad; ctx.fillRect(left + P.bad * width - 1, 46, 2, base - 46);
        U.text(ctx, 'longest losing streak in 40 tries', w - 14, 64, C.mute, 10, 'right');
        U.text(ctx, `${S.done.toLocaleString('en')} players`, w - 14, 48, C.ink, 11, 'right');
      });
    },
  });

  // ---------- Damage formulas ----------
  define('damage-formulas', {
    h: 470, hint: 'Armor slowly rises from 0 to 300 and back. Blue is a small hit of 10, red is a big hit of 100. The height shows how much of each hit gets through.',
    params: [{ k: 'k', label: 'K (armor for 50% reduction)', min: 25, max: 300, step: 5, v: 100 }, { k: 'sub', label: 'Subtraction: armor per point', min: 2, max: 30, step: 1, v: 10 }, { k: 'pct', label: 'Linear: % per armor', min: 0.1, max: 1, step: 0.05, v: 0.4, unit: ' %' }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const armor = Math.round((0.5 - 0.5 * Math.cos(S.t * 0.5)) * 300), hits = [[100, C.accent], [10, C.info]];
      const formulas = [(hit, a) => Math.max(0, hit - a / P.sub), (hit, a) => hit * Math.max(0, 1 - (a * P.pct) / 100), (hit, a) => hit * (P.k / (P.k + a))];
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'hit minus armor', good: false, caption: `small hits do nothing from ${10 * P.sub} armor on` },
        { label: 'a fixed percentage per point', good: false, caption: `at ${Math.round(100 / P.pct)} armor nothing can hurt you` },
        { label: 'K ÷ (K + armor)', good: true, caption: 'never immune, and every point of armor is worth the same extra health' },
      ].map((lane, i) => { const [big, small] = hits.map(([hit]) => Math.round(formulas[i](hit, armor))); return { ...lane, verdict: `${armor} armor: 10 becomes ${small}, 100 becomes ${big}`, verdictGood: i === 2 || small > 0 ? lane.good || null : false }; }), (c, w, h, i) => {
        const view = 300, ground = h - 32, left = view + 20, right = w - 20, top = 42, base = h - 24, beat = (S.t * 1.2) % 2, turn = beat < 1 ? 1 : 0, u = beat % 1;
        U.world(c, 0, 28, view, h - 28, { theme: 'castle', line: ground - 28, ground: true, seed: 4 });
        [[70, 34, 'robot', C.info], [140, 60, 'brute', C.accent]].forEach(([x, size, kind, color], k) => {
          const active = k === (turn ? 0 : 1), lunge = active ? Math.sin(Math.PI * U.clamp(u * 2, 0, 1)) * 12 : 0;
          U.shadow(c, x + lunge, ground, 0, size * 0.6); U.hero(c, x + lunge, ground, { h: size, kind, color, lean: lunge * 0.02 });
        });
        const hit = hits[turn][0], through = formulas[i](hit, armor) / hit, landed = u > 0.45;
        U.shadow(c, 246, ground, 0, 26); U.hero(c, 246, ground, { h: 44, color: C.good, face: -1, hurt: landed && through > 0.02 });
        U.prop(c, 'shield', 222, ground - 6, 14 + armor * 0.06);
        if (u > 0.15 && u < 0.45) U.burst(c, U.lerp(160, 222, (u - 0.15) / 0.3), ground - 22, turn ? 5 : 11, hits[turn][1]);
        c.fillStyle = C.bg2; c.fillRect(view, 28, w - view, h - 40);
        const X = (a) => left + (a / 300) * (right - left), Y = (share) => base - share * (base - top);
        hits.forEach(([size, color]) => U.area(c, Array.from({ length: 61 }, (_, k) => [X(k * 5), Y(formulas[i](size, k * 5) / size)]), base, color, { alpha: 0.22 }));
        c.fillStyle = C.ink; c.fillRect(Math.round(X(armor)), top - 6, 2, base - top + 6);
      });
    },
  });

  // ---------- Stat modifiers ----------
  define('stat-modifiers', {
    h: 420, hint: 'The same bonuses come and go in both lanes. The dashed line is the base speed, and the thin green line on top is the speed the hero should have. Watch the two lines drift apart. Turn the rounding off: the top still ends wrong, because the bonuses leave in another order than they came.',
    params: [{ k: 'round', label: 'Round stored value to 2 decimals (top)', type: 'bool', v: true }, { k: 'speed', label: 'Playback speed', min: 1, max: 8, step: 1, v: 6, unit: '×' }],
    init: () => { const r = U.rng(21), mods = []; for (let k = 0; k < 40; k++) { const t0 = r() * 50, dur = 2 + r() * 8, mult = r() < 0.6; mods.push({ t0, t1: t0 + dur, mult, v: mult ? (r() < 0.5 ? 0.7 + r() * 0.25 : 1.1 + r() * 0.4) : (r() < 0.5 ? -1 : 1) * (0.25 + r() * 1.25) }); } return { t: 0, mods }; },
    update(S, dt, P) { S.t += dt * P.speed; if (S.t > 80) S.t = 0; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const base = 5, step = 0.25, end = 60, round = (v) => (P.round ? Math.round(v * 100) / 100 : v);
      const events = S.mods.flatMap((mod) => [[mod.t0, mod, 1], [mod.t1, mod, -1]]).sort((a, b) => a[0] - b[0]);
      const series = [[], []];
      let current = base, next = 0;
      for (let t = 0; t <= end; t += step) {
        for (; next < events.length && events[next][0] <= t; next++) {
          const [, mod, sign] = events[next];
          current = round(mod.mult ? (sign > 0 ? current * mod.v : current / mod.v) : Math.max(0.5, current + sign * mod.v));
        }
        const active = S.mods.filter((mod) => mod.t0 <= t && t < mod.t1);
        const flat = active.filter((mod) => !mod.mult).reduce((sum, mod) => sum + mod.v, 0), factor = active.filter((mod) => mod.mult).reduce((product, mod) => product * mod.v, 1);
        series[0].push(current);
        series[1].push(Math.max(0.5, base + flat) * factor);
      }
      const now = Math.min(end, S.t), index = Math.min(series[0].length - 1, Math.floor(now / step)), over = now >= end, final = series[0][series[0].length - 1];
      const highest = Math.max(...series.flat()) * 1.05, active = S.mods.filter((mod) => mod.t0 <= now && now < mod.t1);
      const lanes = [
        { label: 'change the number directly', good: false, verdict: over ? `ends at ${final.toFixed(2)}, not 5` : `${series[0][index].toFixed(2)}, should be ${series[1][index].toFixed(2)}`, caption: '(5 + 1) × 1.5 = 9. Take the 1 away first and divide after: 8 ÷ 1.5 = 5.33, and the base is gone' },
        { label: 'keep a list and add it up again', good: true, verdict: over ? 'ends at 5.00' : `now ${series[1][index].toFixed(2)}`, caption: 'the speed always comes from the base and the bonuses active now' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const values = series[i], color = i ? C.good : C.bad, view = 226, ground = h - 46;
        const frac = over ? S.t - end : now - index * step;
        const distance = values.slice(0, index).reduce((sum, v) => sum + v * step * 14, 0) + values[index] * frac * 14;
        U.world(ctx, 0, 0, view, h, { theme: 'dusk', line: ground, camera: distance, ground: true, seed: 8 });
        U.hero(ctx, 92, ground, { h: 42, color, run: distance * 0.12, lean: U.clamp((values[index] - base) * 0.04, -0.15, 0.3) });
        active.slice(0, 5).forEach((mod, k) => {
          const positive = mod.mult ? mod.v >= 1 : mod.v >= 0;
          U.tag(ctx, 40 + (k % 3) * 60, 50 + Math.floor(k / 3) * 22, mod.mult ? `×${mod.v.toFixed(2)}` : `${mod.v >= 0 ? '+' : ''}${mod.v.toFixed(1)}`, positive ? C.info : C.bad);
        });

        const left = view + 16, width = w - left - 14, bottom = h - 36, y = (v) => bottom - (v / highest) * (bottom - 50);
        ctx.fillStyle = C.bg; ctx.fillRect(view, 0, w - view, h);
        ctx.fillStyle = C.accent;
        for (let x = left; x < w - 14; x += 10) ctx.fillRect(x, y(base), 5, 2);
        U.text(ctx, 'base 5.00', w - 14, y(base) - 6, C.accent, 10, 'right');
        for (let k = 0; k <= index; k++) {
          const x = left + (k / (values.length - 1)) * width;
          ctx.fillStyle = color + '38'; ctx.fillRect(x, y(values[k]), width / values.length + 0.5, bottom - y(values[k]));
          ctx.fillStyle = color; ctx.fillRect(x, y(values[k]) - 1, width / values.length + 1, 3);
          if (!i) { ctx.fillStyle = C.good; ctx.fillRect(x, y(series[1][k]) - 1, width / values.length + 1, 2); }
        }
        ctx.fillStyle = C.line; ctx.fillRect(left, bottom, width, 2);
      });
    },
  });

  // ---------- Balancing with simulation ----------
  define('balancing-with-simulation', {
    h: 440, hint: 'Each pillar is the true win rate of a unit, and the green band is fair. The white bar is what the test measured, and after every round the designer corrects each unit by that bar. Above, the bars jump around the pillars, so fair units get changed too. Raise the number of playtest games and the bars settle down.',
    params: [{ k: 'games', label: 'Playtest games per unit (top)', min: 5, max: 200, step: 5, v: 20 }, { k: 'lr', label: 'Nudge size', min: 0.1, max: 1, step: 0.05, v: 0.5 }],
    init: () => ({ t: 0, it: 0, key: '' }),
    update(S, dt, P) {
      S.t += dt; const key = `${P.games}|${P.lr}`;
      if (key !== S.key || S.it > 30) { S.key = key; S.it = 0; S.acc = 0; const r = U.rng(31); const pw = Array.from({ length: 8 }, () => (r() - 0.5) * 2.4); S.p = [pw.slice(), pw.slice()]; S.r = U.rng(5); S.est = null; }
      S.acc -= dt; if (S.acc > 0) return; S.acc = 0.9; S.it++;
      if (S.est) S.p.forEach((p, m) => S.est[m].forEach((e, k) => { p[k] -= (e - 0.5) * P.lr * 4; }));
      S.est = S.p.map((p, m) => { const games = m ? 10000 : P.games; return this.wr(p).map((w) => { let wins = 0; for (let g = 0; g < games; g++) if (S.r() < w) wins++; return wins / games; }); });
    },
    wr(p) { return p.map((pi, i) => { let s = 0; for (let j = 0; j < 8; j++) { if (j === i) continue; const rps = j === (i + 1) % 8 ? 0.8 : j === (i + 7) % 8 ? -0.8 : 0; s += 1 / (1 + Math.exp(-(pi - p[j] + rps))); } return s / 7; }); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.p) return;
      const names = ['Knight', 'Archer', 'Mage', 'Rogue', 'Golem', 'Healer', 'Lancer', 'Bomber'];
      const colors = [C.blue, C.good, C.violet, C.mute, C.accent, C.pink, C.teal, C.bad];
      const fair = S.p.map((p) => this.wr(p).filter((w) => Math.abs(w - 0.5) <= 0.05).length), verdict = (m) => `round ${S.it}: ${fair[m]} of 8 fair`, slack = 100 / Math.sqrt(P.games);
      const lanes = [
        { label: `tuned after ${P.games} matches`, good: false, verdict: verdict(0), verdictGood: fair[0] === 8, caption: `in ${P.games} games a fair unit can measure anywhere from ${Math.max(0, Math.round(50 - slack))}% to ${Math.min(100, Math.round(50 + slack))}%, so the designer chases luck` },
        { label: 'tuned after 10,000 simulated matches', good: true, verdict: verdict(1), verdictGood: fair[1] === 8, caption: 'what the simulation measures is what is there, so every correction helps; playtests are then spent on feel' },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const rates = this.wr(S.p[i]), base = h - 38, column = w / 8, y = (v) => base - ((U.clamp(v, 0.2, 0.8) - 0.2) / 0.6) * 92 - 4;
        U.world(ctx, 0, 0, w, h, { theme: 'castle', line: base });
        ctx.fillStyle = C.good + '4d'; ctx.fillRect(0, y(0.55), w, y(0.45) - y(0.55));
        rates.forEach((rate, k) => {
          const x = (k + 0.5) * column, balanced = Math.abs(rate - 0.5) <= 0.05, top = y(rate);
          U.wall(ctx, x - 24, top, 48, h - top, balanced ? C.good : C.bad);
          U.hero(ctx, x, top, names[k] === 'Golem' ? { kind: 'brute', h: 34, color: colors[k] } : { h: 30, color: colors[k] });
          ctx.fillStyle = C.bg; ctx.fillRect(x - 33, y(S.est[i][k]) - 3, 66, 6); ctx.fillStyle = C.ink; ctx.fillRect(x - 32, y(S.est[i][k]) - 2, 64, 4);
          U.panel(ctx, x - 22, base - 2, 44, 16);
          U.text(ctx, `${(rate * 100).toFixed(0)}%`, x, base + 10, balanced ? C.good : C.bad, 11, 'center');
        });
        ctx.fillStyle = C.ink; ctx.fillRect(14, 42, 20, 4); U.tag(ctx, 40, 46, i ? 'measured in 10,000 matches' : `measured in ${P.games} matches`, C.ink, 'left');
      });
    },
  });
})();
