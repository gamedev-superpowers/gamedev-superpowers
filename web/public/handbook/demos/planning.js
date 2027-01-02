// Planning demos: a schedule where cut features move the ship date, and a task list that grows while it is worked off.
(() => {
  const { define, U } = window.Demo; const { C } = U;

  // Estimates in weeks, in the order they get built. Example numbers, chosen for the demo.
  const PLAN = [
    { name: 'Core', weeks: 5, fixed: true, color: C.info }, { name: 'Co-op', weeks: 6, color: C.violet }, { name: 'Levels', weeks: 6, color: C.blue },
    { name: 'Crafting', weeks: 5, color: C.yellow }, { name: 'Boss', weeks: 3, color: C.pink }, { name: 'Photo', weeks: 3, color: C.teal },
    { name: 'Finishing', weeks: 5, fixed: true, color: C.ink },
  ];
  const SPAN = 54, LEFT = 24, SCALE = 592 / SPAN; // weeks across the picture, and pixels per week
  const ROW = 92, TRAY = 214, TALL = 46;

  // Walk the plan in order. A feature cut in week `cut` keeps only the weeks already spent on it, and those are lost.
  function schedule(P, out) {
    let t = 0;
    const blocks = PLAN.map((f, k) => {
      const full = f.weeks * P.slip, len = out.has(k) ? U.clamp(P.cut - t, 0, full) : full, block = { ...f, k, from: t, len, full, gone: out.has(k) };
      t += len;
      return block;
    });
    return { blocks, ship: t, lost: blocks.reduce((sum, b) => sum + (b.gone ? b.len : 0), 0) };
  }
  // What the demo shows until somebody takes over: the whole list, one cut, two cuts, and the same two cuts made too late.
  const TOUR = [{ out: [], cut: 0 }, { out: [1], cut: 0 }, { out: [1, 3], cut: 0 }, { out: [1, 3], cut: 20 }], STAY = 2.8;
  const weeks = (n) => `${n} ${n === 1 ? 'week' : 'weeks'}`;
  const trayX = (blocks, k) => LEFT + blocks.filter((b) => b.gone && b.k < k).reduce((x, b) => x + b.full * SCALE + 8, 0);
  const inside = (m, x, y, w) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + TALL;

  function card(ctx, x, y, w, color, name, faint) {
    ctx.globalAlpha = faint ? 0.45 : 1;
    U.shape(ctx, x + 1, y, w - 2, TALL, color);
    ctx.globalAlpha = 1;
    ctx.font = U.font(12, 600); const room = Math.min(12, (12 * (w - 6)) / ctx.measureText(name).width);
    ctx.font = U.font(room, 600); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = C.bg; ctx.fillText(name, x + w / 2, y + TALL / 2 + 4);
  }

  define('scope-and-cutting', {
    h: 300, tip: 'Drag a feature out of the schedule, or back in',
    fidelity: 'model', modelNote: 'One team builds one feature at a time. The features and their lengths are examples.',
    hint: 'Watch the same two features leave the plan in week 0, and then in week 20, when the time for one of them is already spent. Now drag features down yourself until the game ships before the deadline, and move the week of the cut to the right.',
    params: [
      { k: 'due', label: 'Deadline', min: 16, max: 48, step: 1, v: 30, unit: ' weeks' },
      { k: 'slip', label: 'Real time for each planned week', min: 1, max: 1.6, step: 0.1, v: 1.3, unit: ' weeks' },
      { k: 'cut', label: 'Cuts are made in week', min: 0, max: 40, step: 1, v: 0 },
    ],
    init: () => ({ t: 0, out: new Set(), held: null, was: false, own: false, set: null }),
    update(S, dt, P, I) {
      S.t += dt;
      const now = [P.due, P.slip, P.cut].join(); S.set ??= now;
      if (!S.own && now !== S.set && !S.out.size) S.out = new Set([1, 3]); // so that the slider has a cut to move
      if (I.mouse.down || now !== S.set) S.own = true;
      S.step = S.own ? null : TOUR[Math.floor(S.t / STAY) % TOUR.length];
      if (S.step) S.out = new Set(S.step.out);
      const m = I.mouse, { blocks } = schedule(P, S.out);
      if (m.down && !S.was) {
        const b = blocks.find((x) => !x.fixed && (x.gone ? inside(m, trayX(blocks, x.k), TRAY, x.full * SCALE) : inside(m, LEFT + x.from * SCALE, ROW, x.len * SCALE)));
        if (b) S.held = { k: b.k, dx: m.x - (b.gone ? trayX(blocks, b.k) : LEFT + b.from * SCALE), dy: m.y - (b.gone ? TRAY : ROW), x: m.x, y: m.y };
      }
      if (S.held) { S.held.x = m.x; S.held.y = m.y; }
      if (!m.down && S.held) { if (S.held.y > (ROW + TALL + TRAY) / 2) S.out.add(S.held.k); else S.out.delete(S.held.k); S.held = null; }
      S.was = m.down;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const cut = S.step?.cut ?? P.cut, { blocks, ship, lost } = schedule({ ...P, cut }, S.out), spare = P.due - ship, fits = spare >= 0, n = Math.abs(Math.round(spare));
      const lane = {
        label: `ships in week ${Math.round(ship)}`, good: fits, verdict: fits ? (n ? `${weeks(n)} to spare` : 'just in time') : `${weeks(Math.max(1, n))} late`,
        caption: lost > 0.5 ? `${weeks(Math.round(lost))} went into features that were cut later, and no cut brings them back` : fits ? 'whole features went, and the weeks for finishing stayed in the plan' : 'the blocks do not get shorter: take one out, or move the deadline',
      };
      U.lanes(ctx, H, [lane], (c) => {
        const due = LEFT + P.due * SCALE, end = LEFT + ship * SCALE, base = ROW + TALL + 10;
        c.fillStyle = C.bad + '22'; c.fillRect(due, ROW - 8, LEFT + SPAN * SCALE - due, TALL + 16);
        c.fillStyle = C.ink; c.fillRect(due - 1, 62, 2, base - 62); U.text(c, 'deadline', due, 56, C.ink, 12, 'center');
        for (const b of blocks) {
          if (b.len < 0.05 || S.held?.k === b.k) continue;
          const x = LEFT + b.from * SCALE, w = b.len * SCALE;
          if (!b.gone) { card(c, x, ROW, w, b.color, b.name); continue; }
          c.setLineDash([3, 3]); c.strokeStyle = C.bad; c.strokeRect(x + 1.5, ROW + 0.5, Math.max(1, w - 3), TALL - 1); c.setLineDash([]);
          if (w > 28) U.text(c, 'lost', x + w / 2, ROW + TALL / 2 + 4, C.bad, 11, 'center');
        }
        c.fillStyle = C.line; c.fillRect(LEFT, base, SPAN * SCALE, 1);
        for (let k = 0; k <= SPAN; k += 10) U.text(c, k ? String(k) : 'week 0', LEFT + k * SCALE, base + 16, C.mute, 11, k ? 'center' : 'left');
        c.fillStyle = fits ? C.good : C.bad; c.beginPath(); c.moveTo(end, ROW - 4); c.lineTo(end - 6, ROW - 14); c.lineTo(end + 6, ROW - 14); c.fill();
        U.text(c, S.out.size ? `cut in week ${cut}` : 'nothing is cut', LEFT, TRAY - 10, S.out.size ? C.ink : C.mute, 12);
        if (cut > 0 && S.out.size) { const x = LEFT + cut * SCALE; c.setLineDash([3, 3]); c.strokeStyle = C.yellow; c.beginPath(); c.moveTo(x, ROW - 18); c.lineTo(x, TRAY - 6); c.stroke(); c.setLineDash([]); U.text(c, 'the cut', x, ROW - 24, C.yellow, 12, 'center'); }
        c.setLineDash([3, 3]); c.strokeStyle = C.line; c.strokeRect(LEFT - 8.5, TRAY - 5.5, SPAN * SCALE + 16, TALL + 11); c.setLineDash([]);
        for (const b of blocks) if (b.gone && S.held?.k !== b.k) card(c, trayX(blocks, b.k), TRAY, b.full * SCALE, b.color, b.name, true);
        if (S.held) { const b = blocks[S.held.k]; card(c, S.held.x - S.held.dx, S.held.y - S.held.dy, b.full * SCALE, b.color, b.name); }
      });
    },
  });
})();

(() => {
  const { define, U } = window.Demo; const { C } = U;
  const START = 40, SPEED = 4, LONGEST = 60, STEP = 0.1; // tasks on the first list, tasks finished per week, weeks shown

  // Work through the list week by week. Finished work uncovers more work, and new ideas join until the freeze.
  function project(P) {
    const path = [{ t: 0, done: 0, known: START }];
    let done = 0, known = START, ninety = null, ship = null;
    for (let t = STEP; t <= LONGEST + 1e-6; t += STEP) {
      const work = Math.min(SPEED * STEP, known - done);
      done += work; known += (work * P.found) / 10 + (t <= P.freeze ? P.ideas * STEP : 0);
      path.push({ t, done, known });
      if (ninety == null && done / known >= 0.9) ninety = t;
      if (known - done < 0.05) { ship = t; break; }
    }
    return { path, ninety, ship };
  }

  define('finishing-a-game', {
    h: 310,
    fidelity: 'model', modelNote: `The team finishes ${SPEED} tasks a week from a first list of ${START}. Real projects are less even.`,
    hint: 'The green area is finished work, and the line above it is everything on the list. The game ships where they meet. Freeze the ideas earlier, then lower the work that turns up on the way.',
    params: [
      { k: 'freeze', label: 'No new ideas after week', min: 0, max: 60, step: 1, v: 20 },
      { k: 'ideas', label: 'New ideas', min: 0, max: 3, step: 0.5, v: 1, unit: ' per week' },
      { k: 'found', label: 'Work found per 10 tasks done', min: 0, max: 8, step: 1, v: 6 },
    ],
    init: () => ({ t: 0 }),
    update(S, dt, P) { const { path } = project(P); S.t += dt * 6; if (S.t > path[path.length - 1].t + 18) S.t = 0; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const { path, ninety, ship } = project(P), last = path[path.length - 1], now = path[Math.min(path.length - 1, Math.round(S.t / STEP))];
      const plan = START / SPEED, lane = {
        label: `week ${Math.round(now.t)}: ${now.t === ship ? 100 : Math.floor((100 * now.done) / now.known)}% of the list is done`, good: ship != null, verdict: ship == null ? `not finished after ${LONGEST} weeks` : `ships in week ${Math.round(ship)}`,
        caption: ship == null ? 'work arrives about as fast as it gets done, so the end keeps moving away'
          : ship > plan + 0.5 ? `the first list promised week ${plan}; the list said 90% in week ${Math.round(ninety)}, and ${Math.round(ship) - Math.round(ninety)} more weeks followed` : 'nothing new turned up, so the first list was right: that is the plan most people make',
      };
      U.lanes(ctx, H, [lane], (c) => {
        const x0 = 32, x1 = 612, y0 = 258, y1 = 66, X = (t) => x0 + (t / LONGEST) * (x1 - x0), Y = (n) => y0 - (n / last.known) * (y0 - y1);
        const seen = path.filter((p) => p.t <= now.t + 1e-6);
        c.beginPath(); c.moveTo(X(0), y0); for (const p of seen) c.lineTo(X(p.t), Y(p.done)); c.lineTo(X(now.t), y0); c.fillStyle = C.good + '55'; c.fill();
        c.beginPath(); for (const p of seen) c.lineTo(X(p.t), Y(p.known)); for (const p of [...seen].reverse()) c.lineTo(X(p.t), Y(p.done)); c.fillStyle = C.bad + '30'; c.fill();
        const line = (pts, key, color, wide) => { c.beginPath(); for (const p of pts) c.lineTo(X(p.t), Y(p[key])); c.strokeStyle = color; c.lineWidth = wide; c.stroke(); c.lineWidth = 1; };
        c.globalAlpha = 0.35; line(path, 'known', C.bad, 1.5); line(path, 'done', C.good, 1.5); c.globalAlpha = 1;
        line(seen, 'known', C.bad, 2.5); line(seen, 'done', C.good, 2.5);
        const at = (share) => path[Math.round((path.length - 1) * share)], a = at(0.02), b = at(0.28);
        U.text(c, 'the list', X(a.t), Y(at(0.14).known) - 8, C.bad, 12); U.text(c, 'done', X(b.t) + 8, Y(b.done) + 20, C.good, 12);
        c.fillStyle = C.line; c.fillRect(x0, y0, x1 - x0, 1);
        for (let k = 0; k <= LONGEST; k += 10) U.text(c, k ? String(k) : 'week 0', X(k), y0 + 18, C.mute, 11, k ? 'center' : 'left');
        const mark = (t, label, color, y) => { c.setLineDash([3, 3]); c.strokeStyle = color; c.beginPath(); c.moveTo(X(t), y + 6); c.lineTo(X(t), y0); c.stroke(); c.setLineDash([]); U.text(c, label, X(t), y, color, 12, 'center'); };
        if (P.freeze > 0 && P.ideas > 0 && P.freeze < last.t) mark(P.freeze, 'freeze', C.info, 56);
        if (ninety != null && now.t >= ninety && ship - ninety > 0.5) { c.fillStyle = C.yellow; c.beginPath(); c.arc(X(ninety), Y(path[Math.round(ninety / STEP)].done), 5, 0, 7); c.fill(); U.text(c, '90%', X(ninety) + 9, Y(path[Math.round(ninety / STEP)].done) + 18, C.yellow, 12); }
        if (ship != null && now.t >= ship) { c.fillStyle = C.ink; c.beginPath(); c.arc(X(ship), Y(last.done), 6, 0, 7); c.fill(); }
      });
    },
  });
})();
