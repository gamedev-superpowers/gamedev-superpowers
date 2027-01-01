// A pond of players on the night of a bad update. Anger comes from the update and jumps from frog to frog. The studio
// on the stump picks an answer, and every answer plays out on the same pond with the same frogs.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 420, TAU = Math.PI * 2, SHORE = 318, RUN = 7;
  const ACT = 1.8, SHIP = 1.9; // seconds from the update to the answer, and from the answer to the repair
  const ANSWERS = ['Wait', 'Only say sorry', 'Say it, then fix it', 'Ban the angry'];
  const SHORT = ['Wait', 'Say sorry', 'Sorry + fix', 'Ban'];
  const STUMP = { x: 320, y: 172 }, CALM = 0.45;
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
  const tint = (m, k = 1) => mix([116 * k, 196 * k, 92 * k], [236 * k, 72 * k, 74 * k], clamp((m - 0.15) / 0.65, 0, 1));
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

  // Frogs on a loose grid, none under the stump. near = who hears whom.
  const SPOTS = (() => {
    const random = U.rng(8), list = [];
    for (let row = 0; row < 6; row++) for (let i = 0; i < 11; i++) {
      const x = 38 + i * 56 + (row % 2) * 24 + (random() - 0.5) * 14, y = 66 + row * 45 + (random() - 0.5) * 10;
      if (x > W - 24 || Math.hypot((x - STUMP.x) / 82, (y - STUMP.y + 6) / 52) < 1) continue;
      list.push({ x, y, hit: random() < 0.3, thick: 0.6 + random() * 0.8, phase: random() * 9, size: 0.9 + random() * 0.25 });
    }
    for (const a of list) a.near = list.flatMap((b, i) => (b !== a && Math.hypot(a.x - b.x, a.y - b.y) < 66 ? [i] : []));
    return list;
  })();
  const pond = (S, pick) => { S.pick = pick; S.t = 0; S.mood = SPOTS.map(() => 0.05); S.gone = SPOTS.map(() => 0); S.saw = SPOTS.map(() => 0); S.rings = []; S.banT = 0; S.letters = []; S.post = 0; };
  const calm = (S) => S.mood.filter((m, i) => !S.gone[i] && m < CALM).length;

  function react(S, dt, heat) {
    const since = S.t - ACT, fixed = S.pick === 2 && since > SHIP, live = S.t > 0.5 && !fixed, next = S.scratch;
    SPOTS.forEach((f, i) => {
      if (S.gone[i]) return;
      let anger = 0; for (const k of f.near) if (!S.gone[k]) anger += S.mood[k];
      // Everybody is pulled toward a mood: the update itself for those it hit, the neighbors for the others, and what they saw.
      let to = live ? Math.max(f.hit ? 1 : 0, heat * anger / f.near.length * 0.55 / f.thick) : 0;
      if (since > 0 && S.pick === 1) to = since < 1.9 ? to * 0.45 : to + 0.12; // a promise with nothing behind it runs out
      if (since > 0 && S.pick === 2) to *= 0.7;
      if (fixed && f.hit && f.thick < 0.95) to = 0.62; // a repair does not win everybody back
      S.saw[i] = Math.max(0, S.saw[i] - dt * 0.03);
      next[i] = clamp(S.mood[i] + (clamp(to + S.saw[i], 0, 1) - S.mood[i]) * dt * 2.1, 0, 1);
    });
    next.forEach((m, i) => { if (!S.gone[i]) S.mood[i] = m; });
    if (S.pick === 3 && since > 0) {
      S.banT -= dt;
      if (S.banT <= 0) {
        S.banT = 0.3; let worst = -1; S.mood.forEach((m, i) => { if (!S.gone[i] && m > 0.7 && (worst < 0 || m > S.mood[worst])) worst = i; });
        // Whoever sat beside them saw it happen.
        if (worst >= 0) { S.gone[worst] = S.t; S.rings.push({ x: SPOTS[worst].x, y: SPOTS[worst].y, t: 0, big: true }); for (const k of SPOTS[worst].near) S.saw[k] += 0.3; }
      }
    }
  }

  function read(S, dt, shifts) {
    const angry = S.mood.reduce((n, m, i) => n + (!S.gone[i] && m > 0.6), 0) / SPOTS.length;
    S.turn += dt; if (!shifts) S.duty = 0; else if (S.turn > 1.6) { S.turn = 0; S.duty = (S.duty + 1) % 3; }
    S.rest.forEach((e, i) => { S.rest[i] = clamp(e + (i === S.duty ? -(0.05 + angry * 0.42) : 0.16) * dt, 0.03, 1); });
    S.mail -= dt * (0.4 + angry * 9);
    if (S.mail < 0) { S.mail = 1; const mad = SPOTS.filter((_, i) => !S.gone[i] && S.mood[i] > 0.55); if (mad.length) { const f = mad[S.count++ * 7 % mad.length]; S.letters.push({ x: f.x, y: f.y, to: S.duty, t: 0 }); } }
    for (const l of S.letters) l.t += dt * 1.3; S.letters = S.letters.filter((l) => l.t < 1);
  }
  const DESK = (i) => 64 + i * 52;
  const SIGN = (i) => ({ x: 204 + i * 108, y: SHORE + 20, w: 102, h: 62 });

  let water;
  function backdrop() {
    if (water) return water; water = document.createElement('canvas'); water.width = W * 2; water.height = H * 2;
    const c = water.getContext('2d'), random = U.rng(3); c.scale(2, 2);
    const g = c.createLinearGradient(0, 28, 0, SHORE); g.addColorStop(0, '#1d5f6b'); g.addColorStop(1, '#2f8f8a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(190,240,220,${0.04 + random() * 0.07})`; c.beginPath(); c.ellipse(random() * W, 40 + random() * 270, 14 + random() * 40, 1.5 + random() * 2, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#6d4f34'; c.beginPath(); c.moveTo(0, SHORE + 4); for (let x = 0; x <= W; x += 20) c.lineTo(x, SHORE + Math.sin(x * 0.03) * 4); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    c.fillStyle = '#7fae55'; c.beginPath(); c.moveTo(0, SHORE + 9); for (let x = 0; x <= W; x += 20) c.lineTo(x, SHORE + 7 + Math.sin(x * 0.03) * 4); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    for (let i = 0; i < 130; i++) { const x = random() * W, y = SHORE + 20 + random() * 80; c.strokeStyle = random() < 0.5 ? '#93c264' : '#6b9a47'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + random() * 6 - 3, y - 7); c.stroke(); }
    return water;
  }

  function frog(ctx, f, m, t, gone) {
    const s = f.size, bob = Math.sin(t * 1.4 + f.phase) * 1.2;
    ctx.save(); ctx.translate(f.x, f.y + bob); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(8,40,48,0.35)'; ctx.beginPath(); ctx.ellipse(1, 5, 22, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = gone ? '#3e7c62' : '#4fa267'; ctx.beginPath(); ctx.moveTo(0, 2); ctx.ellipse(0, 2, 21, 9, 0, 0.35, TAU - 0.1); ctx.fill();
    ctx.strokeStyle = 'rgba(220,255,200,0.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-18, 1); ctx.lineTo(0, 2); ctx.lineTo(-7, 9); ctx.stroke();
    const sink = gone ? clamp((t - gone) * 3, 0, 1) : 0;
    if (sink < 1) {
      const mad = clamp((m - 0.4) / 0.5, 0, 1), shake = mad * Math.sin(t * 34 + f.phase) * 0.9, hop = mad * Math.abs(Math.sin(t * 6 + f.phase * 3)) * 4, puff = 1 + mad * 0.2 * (0.5 + 0.5 * Math.sin(t * 9 + f.phase));
      ctx.translate(shake, -hop); ctx.scale(1 - sink, 1 - sink);
      ctx.fillStyle = tint(m, 0.72); ctx.beginPath(); ctx.ellipse(-9, 1, 6, 4, 0.4, 0, TAU); ctx.ellipse(9, 1, 6, 4, -0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = tint(m); ctx.beginPath(); ctx.ellipse(0, -7, 12 * puff, 10, 0, 0, TAU); ctx.fill();
      U.circle(ctx, -6, -16, 4.8, tint(m)); U.circle(ctx, 6, -16, 4.8, tint(m));
      ctx.fillStyle = tint(m, 1.22); ctx.beginPath(); ctx.ellipse(0, -4, 8 * puff, 5.5, 0, 0, TAU); ctx.fill();
      U.circle(ctx, -6, -16.5, 3.3, '#fffdf0'); U.circle(ctx, 6, -16.5, 3.3, '#fffdf0'); U.circle(ctx, -5.4, -16, 1.7, '#1c2b2a'); U.circle(ctx, 5.4, -16, 1.7, '#1c2b2a');
      ctx.strokeStyle = '#1c2b2a'; ctx.lineWidth = 1.5; ctx.beginPath();
      if (mad > 0.3) { ctx.moveTo(-10, -21); ctx.lineTo(-3, -18); ctx.moveTo(10, -21); ctx.lineTo(3, -18); ctx.stroke(); ctx.fillStyle = '#7c1f2c'; ctx.beginPath(); ctx.ellipse(0, -7, 4.5, 1.5 + mad * 2.5 * Math.abs(Math.sin(t * 8 + f.phase)), 0, 0, TAU); ctx.fill(); }
      else { ctx.arc(0, -11, 5, 0.5, Math.PI - 0.5); ctx.stroke(); }
    }
    ctx.restore();
  }

  function bubble(ctx, x, y, w, label, color, k) {
    if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.roundRect(-w / 2, -28, w, 26, 9); ctx.fill(); ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(7, -3); ctx.lineTo(0, 7); ctx.fill();
    U.text(ctx, label, 0, -11, color, 12, 'center'); ctx.restore();
  }

  define('community-moderation-and-crisis', {
    h: H,
    hint: 'A bad update turns players red, and anger spreads to the ones beside them. Tap a sign to choose the answer, and compare how many stay calm. Turn the shifts off to see what reading it all does to one person.',
    tip: 'Tap a sign',
    fidelity: 'model', modelNote: 'A toy model of moods that spread between neighbors. Its rules are chosen to show the lesson, and its numbers are not measurements of any community.',
    params: [
      { k: 'answer', label: 'Your answer', type: 'select', options: ANSWERS, v: ANSWERS[2] },
      { k: 'heat', label: 'How anger spreads', min: 0, max: 2, step: 0.1, v: 1, unit: '' },
      { k: 'shifts', label: 'Read in shifts', type: 'bool', v: true },
    ],
    init: (P) => { const S = { time: 0, set: P.answer, heat: P.heat, own: false, scratch: SPOTS.map(() => 0), rest: [1, 0.9, 0.95], duty: 0, turn: 0, mail: 1, count: 0, last: [null, null, null, null] }; pond(S, ANSWERS.indexOf(P.answer)); return S; },
    update(S, dt, P, I) {
      S.time += dt; S.t += dt;
      if (P.answer !== S.set) { S.set = P.answer; S.own = true; pond(S, ANSWERS.indexOf(P.answer)); }
      if (P.heat !== S.heat) { S.heat = P.heat; S.last.fill(null); pond(S, S.pick); }
      if (I.mouse.clicked) ANSWERS.forEach((_, i) => { const s = SIGN(i); if (I.mouse.x > s.x - 3 && I.mouse.x < s.x + s.w + 3 && I.mouse.y > s.y - 8 && I.mouse.y < H) { S.own = true; pond(S, i); } });
      react(S, dt, P.heat); read(S, dt, P.shifts);
      for (const r of S.rings) r.t += dt * 1.4; S.rings = S.rings.filter((r) => r.t < 1);
      if (S.t > RUN - 0.3) S.last[S.pick] = calm(S);
      if (S.t > RUN) pond(S, S.own ? S.pick : (S.pick + 1) % 4);
    },
    draw(ctx, S, P) {
      const t = S.time, since = S.t - ACT, n = calm(S), total = SPOTS.length;
      ctx.drawImage(backdrop(), 0, 0, W, H);
      // the bad update sinks into the pond and colors the water
      const bad = S.pick === 2 ? ease((ACT + SHIP + 1 - S.t) / 1) : 1, seep = ease((S.t - 0.5) / 1.6) * bad;
      if (seep > 0) { const g = ctx.createRadialGradient(STUMP.x, STUMP.y, 20, STUMP.x, STUMP.y, 60 + 330 * seep); g.addColorStop(0, `rgba(150,40,90,${0.6 * seep})`); g.addColorStop(1, 'rgba(150,40,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 28, W, SHORE - 32); }
      for (const r of S.rings) { ctx.globalAlpha = 1 - r.t; ctx.strokeStyle = '#ffe9d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(r.x, r.y, 12 + 54 * r.t, 6 + 32 * r.t, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1;
      let stump = false;
      SPOTS.forEach((f, i) => {
        if (!stump && f.y > STUMP.y) { stump = true; studio(); }
        frog(ctx, f, S.mood[i], S.gone[i] ? S.t : t, S.gone[i]);
      });
      function studio() {
        const { x, y } = STUMP; ctx.fillStyle = 'rgba(8,40,48,0.4)'; ctx.beginPath(); ctx.ellipse(x, y + 20, 56, 15, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#6b4630'; ctx.fillRect(x - 46, y, 92, 18); ctx.beginPath(); ctx.ellipse(x, y + 18, 46, 12, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#d9a873'; ctx.beginPath(); ctx.ellipse(x, y, 46, 13, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#b07f50'; ctx.lineWidth = 1.5; for (const r of [0.35, 0.68]) { ctx.beginPath(); ctx.ellipse(x, y, 46 * r, 13 * r, 0, 0, TAU); ctx.stroke(); }
        U.hero(ctx, x, y + 3, { h: 46, color: C.info, face: 1 });
      }
      const drop = S.t < 0.5 ? S.t / 0.5 : 0;
      if (drop) { ctx.fillStyle = '#a82f6a'; ctx.beginPath(); ctx.arc(STUMP.x + 70, lerp(20, STUMP.y + 10, drop * drop), 11, 0, TAU); ctx.fill(); }
      for (const l of S.letters) { const u = ease(l.t), x = lerp(l.x, DESK(l.to), u), y = lerp(l.y - 16, SHORE + 26, u) - Math.sin(u * Math.PI) * 40; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(l.t * 9) * 0.3); ctx.fillStyle = '#fff3e0'; ctx.fillRect(-8, -5, 16, 11); ctx.strokeStyle = '#d2485a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-8, -5); ctx.lineTo(0, 1); ctx.lineTo(8, -5); ctx.stroke(); ctx.restore(); }
      const pop = (a) => ease((since - a) * 5), by = STUMP.y - 50;
      if (S.t > 0.5 && since < 0) bubble(ctx, STUMP.x, by, 104, 'Bad update', '#a82f6a', ease((S.t - 0.5) * 5));
      else if (S.pick === 0) bubble(ctx, STUMP.x, by, 52, '. . .', '#55606a', pop(0));
      else if (S.pick === 1) bubble(ctx, STUMP.x, by, since > 1.9 ? 76 : 92, since > 1.9 ? 'Sorry...' : 'We are sorry', since > 1.9 ? '#a82f6a' : '#245f68', pop(0));
      else if (S.pick === 2) bubble(ctx, STUMP.x, by, since > SHIP ? 92 : 128, since > SHIP ? 'It is fixed' : 'Sorry. Fix tonight', since > SHIP ? '#2c7a3f' : '#245f68', since > SHIP ? pop(SHIP) : pop(0));
      else bubble(ctx, STUMP.x, by, 74, 'Banned!', '#a82f6a', pop(0));

      // the people who read it
      for (let i = 0; i < 3; i++) {
        const e = S.rest[i], on = i === S.duty, x = DESK(i), low = e < 0.35;
        ctx.fillStyle = 'rgba(40,60,20,0.35)'; ctx.beginPath(); ctx.ellipse(x, SHORE + 72, 18, 4, 0, 0, TAU); ctx.fill();
        U.hero(ctx, x, SHORE + 72, { h: 38, color: low ? '#a88f8f' : on ? C.yellow : C.good, face: 1, lean: low ? 0.35 + Math.sin(t * 3) * 0.05 : 0, sy: low ? 0.86 : 1 });
        ctx.fillStyle = '#33451f'; ctx.fillRect(x - 17, SHORE + 79, 34, 7); ctx.fillStyle = low ? '#f0645f' : '#e9f7c4'; ctx.fillRect(x - 15.5, SHORE + 80.5, 31 * e, 4);
        if (on) { ctx.fillStyle = '#fff3e0'; ctx.fillRect(x + 8, SHORE + 46, 15, 11); ctx.fillStyle = '#d2485a'; ctx.fillRect(x + 10, SHORE + 49, 11, 1.5); ctx.fillRect(x + 10, SHORE + 52, 8, 1.5); }
      }
      // the four answers, each with the calm players its last run ended with
      SHORT.forEach((name, i) => {
        const { x, y, w, h } = SIGN(i), on = i === S.pick, up = on ? -4 : 0;
        ctx.fillStyle = '#5a3b26'; ctx.fillRect(x + w / 2 - 5, y + 40, 10, 42);
        ctx.fillStyle = 'rgba(30,40,10,0.3)'; ctx.beginPath(); ctx.roundRect(x + 2, y + 4 + up, w, h, 8); ctx.fill();
        ctx.fillStyle = on ? '#fff0c2' : '#c99a68'; ctx.beginPath(); ctx.roundRect(x, y + up, w, h, 8); ctx.fill();
        if (on) { ctx.strokeStyle = '#e2763f'; ctx.lineWidth = 3; ctx.stroke(); }
        U.text(ctx, name, x + w / 2, y + 23 + up, '#3b2515', 13, 'center');
        const score = on && S.t <= RUN - 0.3 ? n : S.last[i];
        ctx.fillStyle = 'rgba(60,35,20,0.28)'; ctx.fillRect(x + 11, y + 38 + up, w - 22, 9);
        if (score != null) { const part = score / total; ctx.fillStyle = part > 0.6 ? '#3f9a4a' : '#d2485a'; ctx.fillRect(x + 11, y + 38 + up, (w - 22) * part, 9); }
      });
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, 28);
      U.text(ctx, 'The night of the update', 12, 18, C.ink, 12); U.text(ctx, `${n} of ${total} calm`, W - 12, 18, n > total * 0.6 ? C.good : C.bad, 12, 'right');
    },
  });
})();
