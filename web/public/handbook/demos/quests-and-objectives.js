// A paper village with three errands: hear the miller out, fetch his hat, chase the rat away. Two quest scrolls follow
// the same hero. One listens for events in a fixed order, the other asks the world what is already true.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 404, GROUND = 214, CARD = 262, TAU = Math.PI * 2;
  const INK = '#43301f', PAPER = '#f6e7c4';
  const ERRANDS = {
    talk: { x: 326, label: 'Hear the miller', short: 'Hear miller' },
    hat: { x: 112, label: 'Fetch his hat', short: 'Fetch hat' },
    rat: { x: 528, label: 'Chase off the rat', short: 'Chase rat' },
  };
  const STEPS = ['talk', 'hat', 'rat'];
  const ORDERS = { 'Hat first': ['hat', 'rat', 'talk'], 'Rat first': ['rat', 'talk', 'hat'], 'As written': ['talk', 'hat', 'rat'] };
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

  // The state quest holds conditions, not events. Each one can be asked at any time.
  const CONDITION = { talk: (w) => w.heard || w.readNote, hat: (w) => w.hat, rat: (w) => w.ratGone };

  const fresh = (S) => Object.assign(S, {
    world: { heard: false, readNote: false, hat: false, ratGone: false },
    line: 0, done: {}, ticks: [{}, {}], x: 226, face: -1, goal: null, act: null, rest: 0.5, queue: 0, end: 0, notes: [], bits: [], since: {},
  });

  function send(S, event, at) {
    // The line of triggers: an event that is not the next one is gone for good.
    const hit = STEPS[S.line] === event;
    if (hit) { S.ticks[0][event] = S.t + 0.5; S.line++; }
    const before = Object.keys(S.done).length;
    for (const id of STEPS) if (!S.done[id] && CONDITION[id](S.world)) { S.done[id] = true; S.ticks[1][id] = S.t + 0.5; }
    const row = (id) => CARD + 53 + STEPS.indexOf(id) * 26, seen = event === 'note' ? 'talk' : event;
    S.notes.push({ t: 0, x: at, tx: 30, ty: row(seen), ok: hit, side: 0 }, { t: 0, x: at, tx: 346, ty: row(seen), ok: Object.keys(S.done).length > before, side: 1 });
  }

  function finish(S, id, P) {
    const w = S.world, x = ERRANDS[id].x;
    if (id === 'hat') { if (w.hat) return; w.hat = true; S.since.hat = S.t; send(S, 'hat', x); }
    if (id === 'rat') { if (w.ratGone) return; w.ratGone = true; S.since.rat = S.t; U.fx.add(S.bits, x + 26, GROUND - 14, 16, { color: '#fff3d0', r: 4, speed: 130, g: 60 }); send(S, 'rat', x); }
    if (id === 'talk') {
      const first = P.gone ? !w.readNote : !w.heard;
      if (P.gone) w.readNote = true; else w.heard = true;
      S.since.talk = S.t; if (first || STEPS[S.line] === 'talk') send(S, P.gone ? 'note' : 'talk', x);
    }
  }

  // ---------------------------------------------------------------- paper
  let scenery = null;
  function paint() {
    const layer = document.createElement('canvas'); layer.width = W * 2; layer.height = H * 2;
    const c = layer.getContext('2d'); c.scale(2, 2);
    const sky = c.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, '#f2a877'); sky.addColorStop(1, '#fbe0a8');
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff2c8'; c.globalAlpha = 0.35; U.circle(c, 470, 74, 58, '#fff2c8'); c.globalAlpha = 1; U.circle(c, 470, 74, 38, '#fff6dc');
    const sheet = (color, base, size, seed, lift = 5) => {
      c.save(); c.shadowColor = 'rgba(70,30,20,0.35)'; c.shadowBlur = 9; c.shadowOffsetY = -lift;
      c.fillStyle = color; c.beginPath(); c.moveTo(-20, H); for (let x = -20; x <= W + 20; x += 8) c.lineTo(x, base + U.noise1(x / 130, seed) * size + U.noise1(x / 47, seed + 4) * size * 0.18); c.lineTo(W + 20, H); c.fill(); c.restore();
    };
    sheet('#e99a72', 124, 44, 3); sheet('#cf7f6c', 152, 34, 8); sheet('#8f9a63', 182, 20, 14);
    for (const [x, s] of [[30, 0.8], [214, 1], [248, 0.7], [418, 0.9], [620, 1]]) { c.fillStyle = '#6c7f4d'; c.beginPath(); c.moveTo(x - 17 * s, 196); c.lineTo(x, 196 - 62 * s); c.lineTo(x + 17 * s, 196); c.fill(); c.fillStyle = '#5b6c42'; c.beginPath(); c.moveTo(x, 196); c.lineTo(x, 196 - 62 * s); c.lineTo(x + 17 * s, 196); c.fill(); }
    c.save(); c.shadowColor = 'rgba(50,30,20,0.4)'; c.shadowBlur = 8; c.shadowOffsetY = -3; c.fillStyle = '#556b3f'; c.fillRect(-10, GROUND - 2, W + 20, H); c.restore();
    c.fillStyle = '#e3c58c'; c.fillRect(0, GROUND + 3, W, 13); c.fillStyle = '#c9a66c'; c.fillRect(0, GROUND + 14, W, 3);
    for (let x = 6; x < W; x += 15) { c.fillStyle = x % 2 ? '#6f8750' : '#7d955a'; c.beginPath(); c.moveTo(x - 4, GROUND + 3); c.lineTo(x, GROUND - 6 - U.hash(x, 1) * 5); c.lineTo(x + 4, GROUND + 3); c.fill(); }
    // tree of the hat
    c.save(); c.shadowColor = 'rgba(50,25,15,0.4)'; c.shadowBlur = 7; c.shadowOffsetX = 3; c.shadowOffsetY = 3;
    c.fillStyle = '#75492f'; c.beginPath(); c.moveTo(60, GROUND + 2); c.lineTo(66, 120); c.lineTo(80, 120); c.lineTo(88, GROUND + 2); c.fill(); c.lineCap = 'round'; c.strokeStyle = '#75492f'; c.lineWidth = 8; c.beginPath(); c.moveTo(76, 152); c.quadraticCurveTo(98, 148, 122, 136); c.stroke();
    for (const [x, y, r, col] of [[46, 112, 34, '#7f9450'], [98, 98, 36, '#8aa056'], [70, 76, 38, '#9cb263']]) U.circle(c, x, y, r, col);
    // mill
    c.fillStyle = '#fbeccb'; c.beginPath(); c.moveTo(338, GROUND + 2); c.lineTo(350, 104); c.lineTo(402, 104); c.lineTo(414, GROUND + 2); c.fill();
    c.fillStyle = '#b8493d'; c.beginPath(); c.moveTo(342, 107); c.lineTo(376, 66); c.lineTo(410, 107); c.fill();
    // cellar
    c.fillStyle = '#9a8f86'; c.beginPath(); c.moveTo(546, GROUND + 2); c.lineTo(546, 168); c.quadraticCurveTo(592, 128, 638, 168); c.lineTo(638, GROUND + 2); c.fill(); c.restore();
    c.fillStyle = '#e6d2a6'; c.beginPath(); c.moveTo(376, 104); c.lineTo(402, 104); c.lineTo(414, GROUND + 2); c.lineTo(376, GROUND + 2); c.fill();
    c.fillStyle = '#7b4a30'; c.beginPath(); c.moveTo(364, GROUND + 2); c.lineTo(364, 178); c.quadraticCurveTo(376, 164, 388, 178); c.lineTo(388, GROUND + 2); c.fill();
    c.fillStyle = '#2e211d'; c.beginPath(); c.moveTo(564, GROUND + 2); c.lineTo(564, 184); c.quadraticCurveTo(592, 158, 620, 184); c.lineTo(620, GROUND + 2); c.fill();
    c.fillStyle = '#7f756d'; for (const [x, y] of [[552, 176], [626, 182], [584, 152], [606, 156]]) c.fillRect(x, y, 9, 5);
    // table under the scrolls
    c.fillStyle = '#6b3f2b'; c.fillRect(0, 240, W, H); for (let y = 240; y < H; y += 28) { c.fillStyle = 'rgba(40,18,8,0.35)'; c.fillRect(0, y, W, 2); c.fillStyle = 'rgba(255,210,150,0.06)'; c.fillRect(0, y + 2, W, 8); }
    for (const x of [14, 328]) {
      c.save(); c.shadowColor = 'rgba(20,8,2,0.6)'; c.shadowBlur = 12; c.shadowOffsetY = 5; c.fillStyle = PAPER; c.beginPath(); c.roundRect(x, CARD - 10, 298, 140, 5); c.fill(); c.restore();
      c.fillStyle = '#e6cf9e'; c.beginPath(); c.roundRect(x - 4, CARD - 14, 306, 12, 6); c.roundRect(x - 4, CARD + 124, 306, 12, 6); c.fill();
      c.fillStyle = 'rgba(120,80,30,0.10)'; for (let k = 0; k < 60; k++) c.fillRect(x + U.hash(k, x) * 290, CARD + U.hash(k, x + 1) * 120, 3, 1);
    }
    return layer;
  }
  function drawHat(c, x, y, tilt = 0) { c.save(); c.translate(x, y); c.rotate(tilt); c.fillStyle = '#3f6f8c'; c.beginPath(); c.ellipse(0, 0, 17, 4.5, 0, 0, TAU); c.fill(); c.beginPath(); c.roundRect(-10, -14, 20, 14, [6, 6, 1, 1]); c.fill(); c.fillStyle = '#f2c14e'; c.fillRect(-10, -5, 20, 3.5); c.restore(); }
  function miller(c, x, y, S) {
    const talk = S.act?.id === 'talk' ? Math.abs(Math.sin(S.t * 14)) * 3 : 0, bob = Math.sin(S.t * 2.6) * 1.2;
    c.save(); c.translate(x, y); c.fillStyle = '#3c3a55'; c.fillRect(-8, -10, 6, 11); c.fillRect(2, -10, 6, 11); c.translate(0, bob);
    c.fillStyle = '#f9f3e6'; c.beginPath(); c.roundRect(-13, -36, 26, 29, 9); c.fill(); c.fillStyle = '#d3b48a'; c.fillRect(-7, -28, 14, 20);
    U.circle(c, 0, -44, 12, '#eeb48c'); c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(0, -37, 9, 4 + talk * 0.5, 0, 0, TAU); c.fill(); if (talk > 1) { c.fillStyle = '#7a3027'; c.fillRect(-3, -38, 6, talk); }
    U.circle(c, -5, -46, 1.7, INK); U.circle(c, 3, -46, 1.7, INK); if (S.world.hat && S.world.heard) drawHat(c, 0, -53); c.restore();
  }
  function rat(c, x, y, S) {
    const gone = S.world.ratGone ? S.t - S.since.rat : -1; if (gone > 1.1) return;
    const run = Math.max(0, gone), hop = gone < 0 ? Math.abs(Math.sin(S.t * 3)) * 3 : Math.abs(Math.sin(run * 16)) * 9;
    c.save(); c.translate(x + run * 90, y - hop); c.scale(gone < 0 ? -1 : 1, 1); c.strokeStyle = '#d98c8c'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-18, -6); c.quadraticCurveTo(-36, -4 + Math.sin(S.t * 6) * 5, -36, -20); c.stroke();
    c.fillStyle = '#6d5f74'; c.beginPath(); c.ellipse(-2, -13, 20, 13, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(8, -24); c.lineTo(31, -13); c.lineTo(8, -4); c.fill(); U.circle(c, 8, -25, 7, '#85758d'); U.circle(c, 8, -25, 3.5, '#d98c8c'); U.circle(c, 17, -16, 2.2, '#ffe36e'); U.circle(c, 31, -13, 2.6, '#d98c8c');
    c.fillStyle = '#544960'; c.fillRect(-12, -3, 7, 4); c.fillRect(6, -3, 7, 4); c.restore();
  }
  function tick(c, x, y, u) { c.strokeStyle = '#2f8a4f'; c.lineWidth = 4; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 6, y); const a = clamp(u * 2, 0, 1), b = clamp(u * 2 - 1, 0, 1); c.lineTo(x - 6 + 5 * a, y + 5 * a); if (b) c.lineTo(x - 1 + 10 * b, y + 5 - 13 * b); c.stroke(); c.lineWidth = 1; }

  function scroll(c, S, side, P) {
    const x = side ? 328 : 14, ticks = S.ticks[side], shown = (id) => ticks[id] != null && S.t > ticks[id];
    const all = STEPS.every(shown), lost = !side && !all && S.since.dead != null && S.t - S.since.dead > 0.7;
    U.text(c, side ? 'Asks the world' : 'Waits for its steps', x + 16, CARD + 22, INK, 16);
    STEPS.forEach((id, k) => {
      const y = CARD + 53 + k * 26, done = shown(id), now = !side && k === S.line && !done, open = side || k <= S.line;
      if (now) { c.fillStyle = lost ? 'rgba(208,66,52,0.20)' : 'rgba(226,160,40,0.28)'; c.beginPath(); c.roundRect(x + 5, y - 13, 192, 25, 6); c.fill(); }
      c.globalAlpha = open ? 1 : 0.4; U.circle(c, x + 20, y, 9, '#fff8e4'); c.lineWidth = 2; U.circle(c, x + 20, y, 9, null, done ? '#2f8a4f' : now ? (lost ? '#c8402f' : '#c98a1e') : '#a58a61');
      if (done) tick(c, x + 20, y, (S.t - ticks[id]) / 0.25);
      const label = U.phone ? ERRANDS[id].short : ERRANDS[id].label; U.text(c, label, x + 38, y + 5, done ? '#2f6f44' : INK, 14); c.globalAlpha = 1;
    });
    if (all || lost) {
      const at = all ? Math.max(...STEPS.map((id) => ticks[id])) + 0.25 : S.since.dead + 0.7, u = clamp((S.t - at) / 0.22, 0, 1); if (u <= 0) return;
      const color = all ? '#2f8a4f' : '#c8402f'; c.save(); c.globalAlpha = u; c.translate(x + 246, CARD + 76); c.rotate(-0.16); c.scale(2 - u, 2 - u); c.strokeStyle = color; c.lineWidth = 3.5; c.beginPath(); c.roundRect(-42, -21, 84, 42, 7); c.stroke(); U.text(c, all ? 'DONE' : 'STUCK', 0, 8, color, 20, 'center'); c.restore(); c.lineWidth = 1;
    }
  }

  define('quests-and-objectives', {
    h: H,
    hint: 'Tap the tree, the mill and the rat in any order. The left quest hears only the step it waits for, the right one checks what is already true.',
    play: { controls: 'tap the tree, the mill or the rat', tap: 'steer' },
    params: [
      { k: 'order', label: 'Hero does', type: 'select', options: Object.keys(ORDERS), v: 'Hat first' },
      { k: 'gone', label: 'The miller has left a note', type: 'bool', v: false },
    ],
    init: (P) => fresh({ t: 0, key: P.order + P.gone }),
    update(S, dt, P, I) {
      S.t += dt; const key = P.order + P.gone; if (key !== S.key) { S.key = key; fresh(S); }
      for (const n of S.notes) n.t += dt; if (S.notes[0]?.t > 1.6) S.notes.shift(); U.fx.step(S.bits, dt);
      const w = S.world, all = w.hat && w.ratGone && (w.heard || w.readNote);
      // Nothing left to do in the world can still reach the step that the line waits for.
      const next = STEPS[S.line], dead = next && ((next === 'hat' && w.hat) || (next === 'rat' && w.ratGone) || (next === 'talk' && P.gone && w.readNote)); S.since.dead = dead ? S.since.dead ?? S.t : undefined;
      if (all) { S.end += dt; if (S.end > 4.5) { fresh(S); return; } }
      const pick = (id) => { S.goal = id; S.act = null; };
      if (!I.auto) {
        if (I.mouse.clicked && I.mouse.y < 245) pick(Object.keys(ERRANDS).reduce((a, b) => (Math.abs(ERRANDS[b].x + 20 - I.mouse.x) < Math.abs(ERRANDS[a].x + 20 - I.mouse.x) ? b : a)));
        // A press also holds an arrow key for demos that steer, and here the press already names the place.
        const dir = I.mouse.down ? 0 : (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0);
        if (dir) { S.goal = null; S.act = null; S.x = clamp(S.x + dir * 190 * dt, 24, W - 24); S.face = dir; S.run = (S.run || 0) + dt * 11; S.moving = true; const near = Object.keys(ERRANDS).find((id) => Math.abs(ERRANDS[id].x - S.x) < 5); if (near && near !== S.last) { S.last = near; S.act = { id: near, t: 0 }; } if (!near) S.last = null; return; }
      } else if (!S.goal && !S.act && !all) { S.rest -= dt; if (S.rest <= 0) { const order = ORDERS[P.order] || ORDERS['Hat first']; pick(order[S.queue++ % 3]); S.rest = 0.35; } }
      S.moving = false;
      if (S.act) { const old = S.act.t; S.act.t += dt; if (old < 0.45 && S.act.t >= 0.45) finish(S, S.act.id, P); if (S.act.t > 0.8) S.act = null; return; }
      if (S.goal) { const d = ERRANDS[S.goal].x - S.x, step = 210 * dt; if (Math.abs(d) <= step) { S.x += d; S.act = { id: S.goal, t: 0 }; S.goal = null; S.face = S.act.id === 'hat' ? -1 : 1; } else { S.face = Math.sign(d); S.x += S.face * step; S.run = (S.run || 0) + dt * 11; S.moving = true; } }
    },
    draw(c, S, P, w, h, I) {
      scenery ||= paint(); c.drawImage(scenery, 0, 0, W, H);
      for (let k = 0; k < 3; k++) { const x = ((S.t * (5 + k * 2) + k * 260) % (W + 140)) - 70, y = 34 + k * 22; c.fillStyle = 'rgba(255,246,224,0.85)'; c.beginPath(); c.roundRect(x - 34, y, 68, 12, 6); c.roundRect(x - 16, y - 8, 34, 16, 8); c.fill(); }
      c.save(); c.translate(376, 100); c.rotate(S.t * 0.55); for (let k = 0; k < 4; k++) { c.rotate(TAU / 4); c.fillStyle = '#7b4a30'; c.fillRect(-2, 0, 4, 66); c.fillStyle = 'rgba(255,248,228,0.95)'; c.fillRect(2, 14, 15, 50); c.fillStyle = 'rgba(160,110,70,0.5)'; for (let y = 22; y < 62; y += 10) c.fillRect(2, y, 15, 1.5); } c.restore(); U.circle(c, 376, 100, 5, '#5a3321');
      if (!S.world.hat) drawHat(c, 118, 128 + Math.sin(S.t * 2) * 1.5, Math.sin(S.t * 2) * 0.1);
      if (P.gone) { c.save(); c.translate(376, 190); c.rotate(0.06); c.fillStyle = '#fffdf2'; c.fillRect(-11, -13, 22, 26); c.fillStyle = '#9a7a52'; for (let k = 0; k < 4; k++) c.fillRect(-7, -6 + k * 5, k === 3 ? 8 : 14, 1.5); U.circle(c, 0, -10, 2.5, '#c8402f'); c.restore(); } else miller(c, 364, GROUND + 4, S);
      rat(c, 566, GROUND + 4, S);
      const swing = S.act ? Math.sin(clamp(S.act.t / 0.8, 0, 1) * Math.PI) : 0, jump = S.act?.id === 'hat' ? swing * 30 : 0, lunge = S.act?.id === 'rat' ? swing * 16 : 0;
      c.fillStyle = 'rgba(50,25,10,0.3)'; c.beginPath(); c.ellipse(S.x + lunge, GROUND + 9, 17, 4, 0, 0, TAU); c.fill();
      U.hero(c, S.x + lunge, GROUND + 8 - jump, { h: 50, color: '#4fa7c4', face: S.face, run: S.moving ? S.run : undefined, air: jump > 4 });
      if (S.world.hat && !(S.world.heard && !P.gone)) drawHat(c, S.x + lunge, GROUND + 8 - jump - 47, S.face * 0.08);
      for (const p of S.bits) { c.globalAlpha = p.life / p.max; U.circle(c, p.x, p.y, p.r * 2, p.color); } c.globalAlpha = 1;
      // places that still have something to do
      if (!I.auto) for (const [id, e] of Object.entries(ERRANDS)) if (!CONDITION[id](S.world) && !S.act) { const y = (id === 'hat' ? 96 : 142) + Math.sin(S.t * 4) * 3, x = id === 'talk' ? 332 : e.x + (id === 'rat' ? 36 : 6); c.fillStyle = '#fff6dc'; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 9, y - 10); c.lineTo(x + 9, y - 10); c.lineTo(x, y + 3); c.closePath(); c.fill(); c.stroke(); c.lineWidth = 1; }
      scroll(c, S, 0, P); scroll(c, S, 1, P);
      // the news of what happened flies to both scrolls
      for (const n of S.notes) {
        const u = clamp(n.t / 0.5, 0, 1), fall = Math.max(0, n.t - 0.5); if (n.ok && u >= 1) continue;
        const e = ease(u), x = lerp(n.x, n.tx + 4, e) + (n.ok ? 0 : fall * 50), y = lerp(150, n.ty, e) - Math.sin(u * Math.PI) * 40 + (n.ok ? 0 : -fall * 120 + fall * fall * 330);
        c.save(); c.globalAlpha = clamp(1.5 - n.t, 0, 1); c.translate(x, y); c.rotate(n.ok ? e * TAU : fall * 7); const r = n.ok || !fall ? '#f2b632' : '#c8402f'; c.fillStyle = r; c.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - TAU / 4, s = k % 2 ? 5 : 11; c.lineTo(Math.cos(a) * s, Math.sin(a) * s); } c.closePath(); c.fill(); c.strokeStyle = 'rgba(70,30,10,0.7)'; c.lineWidth = 1.5; c.stroke(); c.restore(); c.lineWidth = 1;
      }
    },
  });
})();
