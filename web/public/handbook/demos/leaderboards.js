// A fairground machine checks score cards before they reach the board: a limit, a replay and a clock.
// Every card carries a real run of a small game, the seed of the day and 40 moves, and the middle machine plays it again.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W;
  const H = 360, SIZE = 2;
  const LANES = 5, ROWS = 40, STEP = 0.25, LENGTH = ROWS * STEP; // a run takes 10 seconds
  const GATE = [104, 232, 360], BELT = 236, CARD = { w: 66, h: 78 }, END = 424, SPEED = 105, GAP = 1.95, DAY = 16; // DAY: cards until the next seed
  const BOARD = { x: 436, y: 12, w: 196, h: 336, top: 82, row: 42, rows: 6 };
  const KINDS = ['number', 'edited', 'slow'], MAX_INT = 2147483647;
  const HONEST = [['Ivy', C.info], ['Max', C.yellow], ['Noa', '#ff9fb8'], ['Lee', '#9fe08f'], ['Kim', '#ffb070'], ['Sol', '#8fc1e8']];
  const FALSE = { number: 'Zed', edited: 'Rex', slow: 'Moe' };
  const ease = (x) => { const t = U.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
  const words = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

  // The game: one row of the field passes at each step, and the cart moves by one lane at most. Same seed, same moves, same score.
  function field(seed) { const r = U.rng(seed); return Array.from({ length: ROWS }, () => Array.from({ length: LANES }, () => { const n = r(); return n < 0.07 ? 30 : n < 0.3 ? 10 : n < 0.42 ? -10 : 0; })); }
  function play(rows, moves, until = ROWS) { let lane = 2, score = 0; for (let k = 0; k < until; k++) { lane = U.clamp(lane + moves[k], 0, LANES - 1); score += rows[k][lane]; } return { lane, score }; }
  function best(rows) { // the most that any player can get from each spot, from the last row back
    const most = Array.from({ length: ROWS + 1 }, () => Array(LANES).fill(0));
    for (let k = ROWS - 1; k >= 0; k--) for (let lane = 0; lane < LANES; lane++) most[k][lane] = Math.max(...[-1, 0, 1].map((m) => { const to = U.clamp(lane + m, 0, LANES - 1); return rows[k][to] + most[k + 1][to]; }));
    return most;
  }
  function run(rows, most, slips) { // a player who sees the best way, and slips now and then
    const moves = []; let lane = 2;
    for (let k = 0; k < ROWS; k++) {
      let pick = 0, top = -Infinity; for (const m of [0, -1, 1]) { const to = U.clamp(lane + m, 0, LANES - 1), v = rows[k][to] + most[k + 1][to]; if (v > top) { top = v; pick = m; } }
      if (Math.random() < slips) pick = Math.floor(Math.random() * 3) - 1;
      moves.push(pick); lane = U.clamp(lane + pick, 0, LANES - 1);
    }
    return moves;
  }

  function newDay(S) { S.day++; S.rows = field(900 + S.day * 17); S.most = best(S.rows); S.limit = S.most[0][2]; S.sent = 0; S.board = []; }
  function card(S, kind) {
    const c = { kind, x: -44, y: 0, turn: 0, gate: 0, hold: 0, fall: 0, fly: 0, marks: [] };
    if (!kind) { const k = S.turnOf++ % HONEST.length; [c.name, c.color] = HONEST[k]; c.moves = run(S.rows, S.most, 0.16 + Math.random() * 0.4); c.claim = play(S.rows, c.moves).score; c.took = LENGTH + 0.2 + Math.random() * 0.9; return c; }
    c.name = FALSE[kind]; c.color = '#e0556b';
    c.moves = run(S.rows, S.most, kind === 'slow' ? 0 : 0.5); c.claim = play(S.rows, c.moves).score; c.took = kind === 'slow' ? LENGTH * 3 : kind === 'number' ? 0.4 : LENGTH + 0.5;
    if (kind === 'number') c.claim = MAX_INT; if (kind === 'edited') c.claim = c.claim === S.limit - 10 ? S.limit : S.limit - 10;
    return c;
  }
  // The three questions. Each one catches a kind of false score that the others let through.
  const CHECK = [(S, c) => c.claim <= S.limit, (S, c) => play(S.rows, c.moves).score === c.claim, (S, c) => c.took >= LENGTH && c.took < LENGTH * 1.25];
  const ON = (P) => [P.limit, P.replay, P.clock];

  function accept(S, c) { // one entry for each player, and whoever got there first wins a tie
    const old = S.board.find((e) => e.name === c.name);
    if (old && old.claim >= c.claim) return;
    if (old) S.board.splice(S.board.indexOf(old), 1);
    S.board.push({ name: c.name, color: c.color, kind: c.kind, claim: c.claim, moves: c.moves, took: c.took, order: S.order++, y: null, glow: 1 });
    S.board.sort((a, b) => b.claim - a.claim || a.order - b.order);
  }

  let back;
  function scenery() {
    if (back) return back;
    back = document.createElement('canvas'); back.width = W * SIZE; back.height = H * SIZE; const g = back.getContext('2d'); g.scale(SIZE, SIZE);
    const box = (x, y, w, h, c, r = 4) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
    for (let k = 0; k < 16; k++) { g.fillStyle = k % 2 ? '#f7dfae' : '#f2cf92'; g.fillRect(k * 40, 0, 40, H); }
    const shade = g.createLinearGradient(0, 0, 0, H); shade.addColorStop(0, '#b5482e00'); shade.addColorStop(1, '#8a3a2e66'); g.fillStyle = shade; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 11; k++) { g.fillStyle = k % 2 ? '#fff6e2' : '#d9503f'; g.beginPath(); g.moveTo(k * 40, 0); g.lineTo(k * 40 + 40, 0); g.lineTo(k * 40 + 40, 12); g.arc(k * 40 + 20, 12, 20, 0, Math.PI); g.fill(); }
    g.fillStyle = '#7c4430'; g.fillRect(0, 306, W, 54); g.fillStyle = '#93563b'; for (let k = 0; k < 9; k++) g.fillRect(k * 76 - 20, 308, 72, 52);
    // the belt
    box(-10, BELT, 450, 20, '#3d3350', 9); box(-10, BELT, 450, 5, '#5f5377', 3);
    for (const x of GATE) { box(x - 54, 50, 8, 252, '#8d5a34', 2); box(x + 46, 50, 8, 252, '#8d5a34', 2); box(x - 52, 50, 2.5, 252, '#c48a52', 1); box(x + 48, 50, 2.5, 252, '#c48a52', 1); }
    // the board
    const { x, y, w, h } = BOARD; box(x + 4, y + 6, w, h, '#00000040', 10); box(x, y, w, h, '#9a6138', 10); box(x + 3, y + 3, w - 6, 4, '#c98d55', 3);
    const slate = g.createLinearGradient(x, y, x + w, y + h); slate.addColorStop(0, '#2f5a50'); slate.addColorStop(1, '#22443f'); g.fillStyle = slate; g.beginPath(); g.roundRect(x + 9, y + 9, w - 18, h - 18, 5); g.fill();
    const r = U.rng(4); g.strokeStyle = '#ffffff08'; g.lineWidth = 9; for (let k = 0; k < 12; k++) { const a = x + 20 + r() * 110, b = y + 30 + r() * 270; g.beginPath(); g.moveTo(a, b); g.lineTo(a + 50, b - 18); g.stroke(); }
    return back;
  }

  function face(ctx, kind, color, x, y, h) { U.hero(ctx, x, y, { h, color, face: 1, kind: kind ? 'brute' : 'robot' }); }
  function mark(ctx, x, y, ok, s = 1) { // a stamp
    U.circle(ctx, x, y, 12 * s, ok ? '#2f9d6a' : '#d23b4b'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.2 * s; ctx.lineCap = 'round'; ctx.beginPath();
    if (ok) { ctx.moveTo(x - 5 * s, y); ctx.lineTo(x - 1 * s, y + 4.5 * s); ctx.lineTo(x + 5.5 * s, y - 4 * s); } else { ctx.moveTo(x - 4 * s, y - 4 * s); ctx.lineTo(x + 4 * s, y + 4 * s); ctx.moveTo(x + 4 * s, y - 4 * s); ctx.lineTo(x - 4 * s, y + 4 * s); } ctx.stroke();
  }
  function ticket(ctx, c) {
    const { w, h } = CARD, long = c.claim > 99999;
    ctx.fillStyle = '#00000030'; ctx.beginPath(); ctx.roundRect(-w / 2 + 3, -h / 2 + 3, w, h, 6); ctx.fill();
    ctx.fillStyle = c.kind ? '#ffdcd8' : '#fffaf0'; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 6); ctx.fill();
    ctx.strokeStyle = c.kind ? '#d23b4b' : '#3f8f84'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 4); ctx.stroke();
    face(ctx, c.kind, c.color, 0, 13, 44);
    if (long) ctx.scale(0.76, 1); // the whole number has to fit on the card
    U.text(ctx, words(c.claim), 0, 31, c.kind ? '#a81f33' : '#2b2638', long ? 11 : 17, 'center');
    if (long) ctx.scale(1 / 0.76, 1);
  }

  function build(P) {
    const S = { t: 0, day: 0, turnOf: 0, order: 0, next: 0, cards: [], caught: [0, 0, 0], extra: 0, cheat: 0, was: ON(P), spin: 0, lamp: [0, 0, 0], ok: [true, true, true] };
    newDay(S);
    for (let k = 0; k < 4; k++) accept(S, card(S, null));
    return S;
  }

  define('leaderboards', {
    h: H,
    tip: 'Tap to send a false score',
    fidelity: 'model', modelNote: 'The game, its replays and its highest possible score are really computed here. The players are simulated, and a replay plays much faster than the run did.',
    hint: 'Red cards are false: a number nobody can reach, a changed score, and a run played in slow motion. Switch on the clock to catch the last one. Then switch the checks off one by one and see which false score gets onto the board.',
    params: [
      { k: 'limit', label: 'Reject the impossible', type: 'bool', v: true },
      { k: 'replay', label: 'Play the replay', type: 'bool', v: true },
      { k: 'clock', label: 'Check the clock', type: 'bool', v: false },
    ],
    init(P) { const S = build(P); for (let k = 0; k < 190; k++) this.update(S, 1 / 30, P, null); return S; }, // the belt is already busy when the demo opens
    update(S, dt, P, I) {
      S.t += dt; const on = ON(P);
      // Entries keep their replay and their time, so a check that is switched on also cleans the old ones.
      on.forEach((now, k) => { if (now && !S.was[k]) { const bad = S.board.filter((e) => !CHECK[k](S, e)); S.caught[k] += bad.length; if (bad.length) { S.lamp[k] = 1; S.ok[k] = false; } S.board = S.board.filter((e) => !bad.includes(e));
        for (const c of S.cards) if (c.gate > k && !c.fall && !CHECK[k](S, c)) { Object.assign(c, { fall: 0.001, fly: 0, bad: true }); S.caught[k]++; } } }); // also the cards that are past this machine
      S.was = on;
      if (I?.mouse.clicked) S.extra = Math.min(3, S.extra + 1);

      S.next -= dt;
      const last = S.cards[S.cards.length - 1], room = !last || last.x > 42 || last.fall || last.fly;
      if (room && (S.next <= 0 || S.extra)) {
        if (S.sent >= DAY) { if (!S.cards.length) { newDay(S); S.flip = 1; } }
        else { const wrong = S.extra > 0 || S.sent % 2 === 1; if (S.extra) S.extra--; S.cards.push(card(S, wrong ? KINDS[S.cheat++ % 3] : null)); S.sent++; S.next = GAP; }
      }
      S.flip = Math.max(0, (S.flip || 0) - dt);
      for (let k = 0; k < 3; k++) S.lamp[k] = Math.max(0, S.lamp[k] - dt * 0.8);
      let moving = false;
      S.cards.forEach((c, i) => {
        if (c.fall) { c.fall += dt; c.y += (60 + c.fall * 520) * dt; c.turn += dt * 2.4; return; }
        if (c.fly) { c.fly += dt * 2.2; if (c.fly >= 1) accept(S, c); return; }
        const gate = GATE[c.gate];
        if (gate && c.x >= gate) {
          const k = c.gate;
          if (!on[k]) { c.gate++; c.hold = 0; }
          else {
            c.hold += dt;
            if (c.hold >= (k === 1 ? 1.35 : 0.45)) {
              const ok = CHECK[k](S, c); S.lamp[k] = 1; S.ok[k] = ok; c.hold = 0; c.gate++;
              if (!ok) { c.fall = 0.001; c.bad = true; S.caught[k]++; }
            }
            return;
          }
        }
        const ahead = S.cards.slice(0, i).reverse().find((o) => !o.fall && !o.fly);
        if (!ahead || ahead.x - c.x > CARD.w + 6) { c.x += SPEED * dt; moving = true; }
        if (c.x >= END) { c.fly = 0.001; c.from = c.x; }
      });
      S.cards = S.cards.filter((c) => c.y < 120 && c.fly < 1);
      if (moving) S.spin += SPEED * dt;
      S.board.forEach((e, i) => { const to = BOARD.top + i * BOARD.row; e.y = e.y === null ? to : e.y + (to - e.y) * (1 - Math.exp(-9 * dt)); e.glow = Math.max(0, e.glow - dt * 0.8); });
    },
    draw(ctx, S, P) {
      ctx.drawImage(scenery(), 0, 0, W, H);
      const on = ON(P), at = (k) => S.cards.find((c) => c.gate === k && !c.fall && !c.fly && c.x >= GATE[k]);
      for (let x = -((-S.spin % 26) + 26) % 26; x < 432; x += 26) if (x > -8) U.circle(ctx, x, BELT + 12, 4, '#8a7ca6');

      // the three machines
      const names = ['Limit', 'Replay', 'Clock'];
      GATE.forEach((x, k) => {
        const live = on[k], glow = S.lamp[k];
        ctx.fillStyle = '#00000030'; ctx.beginPath(); ctx.roundRect(x - 51, 41, 110, 108, 12); ctx.fill();
        ctx.fillStyle = live ? ['#e5a13a', '#3f8f84', '#7a6bc0'][k] : '#a08d7c'; ctx.beginPath(); ctx.roundRect(x - 55, 36, 110, 108, 12); ctx.fill();
        ctx.fillStyle = '#ffffff38'; ctx.beginPath(); ctx.roundRect(x - 48, 39, 96, 4, 2); ctx.fill();
        U.text(ctx, names[k], x - 46, 59, '#fff9ea', 14, 'left');
        U.circle(ctx, x + 42, 54, 8, '#00000045'); U.circle(ctx, x + 42, 54, 6, !live ? '#6e6156' : glow > 0.05 ? (S.ok[k] ? '#7dffb0' : '#ff4f5e') : '#fff3c8');
        ctx.save(); if (!live) ctx.globalAlpha = 0.4;
        const c = at(k);
        if (k === 0) { // a tall bar against the best score this field allows
          ctx.fillStyle = '#5b3417'; ctx.beginPath(); ctx.roundRect(x - 46, 66, 92, 70, 6); ctx.fill();
          const u = c ? U.clamp(c.claim / S.limit, 0, 1.25) * ease(c.hold / 0.3) : 0; ctx.fillStyle = u > 1 ? '#ff4f5e' : '#ffd66b'; ctx.fillRect(x - 38, 132 - 50 * u, 20, 50 * u);
          ctx.fillStyle = '#fff'; ctx.fillRect(x - 42, 81, 28, 3); U.text(ctx, 'most', x + 16, 94, '#f0cf9f', 12, 'center'); U.text(ctx, String(S.limit), x + 16, 117, '#fff', 20, 'center');
        } else if (k === 1) { // the run again, from the seed and the moves
          ctx.fillStyle = '#15282c'; ctx.beginPath(); ctx.roundRect(x - 46, 66, 92, 70, 6); ctx.fill();
          const step = c ? U.clamp((c.hold / 1.15) * ROWS, 0, ROWS) : 0, n = Math.floor(step), now = c ? play(S.rows, c.moves, n) : { lane: 2, score: 0 };
          ctx.save(); ctx.beginPath(); ctx.rect(x - 43, 68, 50, 66); ctx.clip();
          for (let r = n; r < Math.min(ROWS, n + 8); r++) for (let l = 0; l < LANES; l++) { const v = S.rows[r][l]; if (!v) continue; const px = x - 38 + l * 10, py = 120 - (r - step + 1) * 9; if (v < 0) { ctx.fillStyle = '#8a95a0'; ctx.fillRect(px - 3.5, py - 3.5, 7, 7); } else U.circle(ctx, px, py, v > 10 ? 4 : 3, v > 10 ? '#7ef0e0' : '#ffd66b'); }
          ctx.fillStyle = '#ff7a5c'; ctx.beginPath(); ctx.roundRect(x - 43 + now.lane * 10, 120, 10, 8, 2); ctx.fill(); ctx.restore();
          const done = n >= ROWS, tone = done ? (now.score === c.claim ? '#7dffb0' : '#ff7a86') : '#fff'; U.text(ctx, String(now.score), x + 26, 107, tone, 16, 'center');
        } else { // how long the run took on the server's own clock
          U.circle(ctx, x - 17, 101, 30, '#3b3069'); U.circle(ctx, x - 17, 101, 26, '#fffaf0');
          const arc = (a, b, tone) => { ctx.fillStyle = tone; ctx.beginPath(); ctx.moveTo(x - 17, 101); ctx.arc(x - 17, 101, 24, -Math.PI / 2 + a * 6.283, -Math.PI / 2 + b * 6.283); ctx.fill(); };
          arc(LENGTH / 32, (LENGTH * 1.25) / 32, '#58c98d'); const s = c ? c.took * ease(c.hold / 0.35) : 0, a = -Math.PI / 2 + (s / 32) * 6.283;
          ctx.strokeStyle = '#d23b4b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 17, 101); ctx.lineTo(x - 17 + Math.cos(a) * 21, 101 + Math.sin(a) * 21); ctx.stroke(); U.circle(ctx, x - 17, 101, 3.5, '#3b3069');
          if (live) U.text(ctx, `${Math.round(c ? s : LENGTH)} s`, x + 32, 107, '#fff', 16, 'center');
        }
        ctx.restore();
        if (!live) U.tag(ctx, x, 106, 'off', C.mute);
      });

      // the cards: on the belt, falling, or on their way to the board
      for (const c of S.cards) {
        ctx.save();
        if (c.fly) { const u = ease(c.fly), i = S.board.filter((e) => e.claim >= c.claim && e.name !== c.name).length, to = BOARD.top + Math.min(i, BOARD.rows) * BOARD.row; ctx.translate(U.lerp(c.from, BOARD.x + 40, u), U.lerp(BELT - 39, to, u) - Math.sin(Math.PI * u) * 26); ctx.scale(1 - 0.55 * u, 1 - 0.55 * u); }
        else { const hop = c.hold ? Math.sin(Math.min(1, c.hold * 5) * Math.PI) * 4 : 0; ctx.translate(c.x, BELT - 39 + c.y - hop); ctx.rotate(c.turn * 0.3); ctx.globalAlpha = U.clamp((120 - c.y) / 30, 0, 1); }
        ticket(ctx, c); if (c.bad) mark(ctx, 20, -28, false, 1.15); ctx.restore();
      }
      // the bins, in front of what falls into them
      GATE.forEach((x, k) => {
        ctx.fillStyle = '#00000030'; ctx.beginPath(); ctx.ellipse(x, 352, 48, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#4e5f7a'; ctx.beginPath(); ctx.moveTo(x - 46, 306); ctx.lineTo(x + 46, 306); ctx.lineTo(x + 38, 352); ctx.lineTo(x - 38, 352); ctx.fill(); ctx.fillStyle = '#6d81a0'; ctx.beginPath(); ctx.roundRect(x - 50, 301, 100, 9, 4); ctx.fill();
        mark(ctx, x - 14, 332, false, 0.8); U.text(ctx, String(S.caught[k]), x + 4, 339, '#fff', 19, 'left');
      });

      // the board
      const mid = BOARD.x + BOARD.w / 2; U.text(ctx, `Day ${S.day}`, mid, 44, '#fff6dc', 19, 'center');
      ctx.strokeStyle = '#ffffff40'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BOARD.x + 24, 54); ctx.lineTo(BOARD.x + BOARD.w - 24, 54); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.rect(BOARD.x + 9, 56, BOARD.w - 18, BOARD.h - 56); ctx.clip();
      S.board.slice(0, BOARD.rows).forEach((e, i) => {
        const y = e.y ?? BOARD.top, tone = e.kind ? '#ff8d96' : '#f4f1e4';
        if (e.kind || e.glow) { ctx.fillStyle = e.kind ? `rgba(226,60,80,${0.22 + 0.3 * e.glow})` : `rgba(255,255,255,${0.25 * e.glow})`; ctx.beginPath(); ctx.roundRect(BOARD.x + 14, y - 19, BOARD.w - 28, 38, 6); ctx.fill(); }
        U.text(ctx, String(i + 1), BOARD.x + 24, y + 6, tone, 15, 'center'); face(ctx, e.kind, e.color, BOARD.x + 50, y + 17, 33);
        if (e.claim > 99999) U.text(ctx, words(e.claim), BOARD.x + BOARD.w - 20, y + 5, tone, 14, 'right');
        else { U.text(ctx, e.name, BOARD.x + 74, y + 6, tone, 15); U.text(ctx, words(e.claim), BOARD.x + BOARD.w - 22, y + 6, tone, 18, 'right'); }
      });
      ctx.restore();
      if (S.flip) U.tag(ctx, mid, 190, 'New day, new seed', C.yellow);
    },
  });
})();
