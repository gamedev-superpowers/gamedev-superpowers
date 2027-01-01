// A paper notebook with one entry per thing in the game, and three desks that each ask about a different part of it.
// An entry that was never written turns up at the desk anyway, as a gap in the form.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 400, TAU = Math.PI * 2;
  const INK = '#3a2f45', PAPER = '#fffaf0', GOOD = '#1f8a5b', BAD = '#d23a4b', AMBER = '#b5730a';
  const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ITEMS = [
    { name: 'Title art', by: 'Image model', ai: true },
    { name: 'Shop talk', by: 'Live chatbot', ai: true },
    { name: 'Code fix', by: 'Chatbot', ai: true },
    { name: 'Hero', by: 'By hand', ai: false },
  ];
  const DESKS = [
    { ask: 'Store: art, live text?', wants: [0, 1], roof: '#ff7a66', skin: '#7cc6e8' },
    { ask: 'Market: code too?', wants: [0, 1, 2], roof: '#2fb5a0', skin: '#f6b65c' },
    { ask: 'Award: any AI at all?', wants: [0, 1, 2], roof: '#f0b429', skin: '#b79be8' },
  ];
  const DX = (d) => 112 + d * 208, IX = (i) => 107 + i * 142, IY = 300;
  const VISIT = 1.35, ROUND = VISIT * 3 + 1.1, JUDGE = 0.95;
  const START = { 'Every entry': [1, 1, 1, 1], 'Title art forgotten': [0, 1, 1, 1], 'No record': [0, 0, 0, 0] };
  const STORY = ['Every entry', 'Title art forgotten', 'Every entry', 'No record'];

  function box(ctx, x, y, w, h, r, fill, stroke, line = 2) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
  }

  // The little picture of one entry, drawn in a box of 64 by 44 around the origin.
  function picture(ctx, i, t, guard) {
    ctx.save(); ctx.beginPath(); ctx.roundRect(-32, -22, 64, 44, 5); ctx.clip();
    if (i === 0) {
      const g = ctx.createLinearGradient(0, -22, 0, 22); g.addColorStop(0, '#5b3fa0'); g.addColorStop(0.6, '#ff8a6b'); g.addColorStop(1, '#ffd37a');
      ctx.fillStyle = g; ctx.fillRect(-32, -22, 64, 44); U.circle(ctx, 9, 2, 9, '#fff1b8');
      ctx.fillStyle = '#7b3f86'; ctx.beginPath(); ctx.moveTo(-34, 22); ctx.lineTo(-14, -6); ctx.lineTo(4, 14); ctx.lineTo(18, 2); ctx.lineTo(36, 22); ctx.fill();
      ctx.fillStyle = '#4a2767'; ctx.beginPath(); ctx.moveTo(-34, 22); ctx.quadraticCurveTo(0, 6, 34, 22); ctx.fill();
    } else if (i === 1) {
      ctx.fillStyle = '#ffdf9e'; ctx.fillRect(-32, -22, 64, 44); ctx.fillStyle = '#b06a3b'; ctx.fillRect(-32, 12, 64, 10);
      U.circle(ctx, -13, 0, 11, '#e79a72'); ctx.fillStyle = '#5a8f4e'; ctx.fillRect(-25, -14, 24, 6); ctx.fillRect(-20, -20, 14, 8);
      U.circle(ctx, -16, 0, 1.6, INK); U.circle(ctx, -9, 0, 1.6, INK); ctx.fillStyle = INK; ctx.fillRect(-15, 5, 5, 1 + 2 * Math.abs(Math.sin(t * 7)));
      box(ctx, 3, -17, 25, 18, 5, '#fff'); for (let k = 0; k < 3; k++) U.circle(ctx, 9.5 + k * 6, -8 - 2 * Math.max(0, Math.sin(t * 5 - k)), 2, INK);
      if (guard) { ctx.fillStyle = '#fff'; for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(-31 + k * 9.4, 22); ctx.lineTo(-31 + k * 9.4, 10); ctx.lineTo(-28 + k * 9.4, 6); ctx.lineTo(-25 + k * 9.4, 10); ctx.lineTo(-25 + k * 9.4, 22); ctx.fill(); } ctx.fillRect(-32, 13, 64, 3); }
    } else if (i === 2) {
      ctx.fillStyle = '#26304d'; ctx.fillRect(-32, -22, 64, 44);
      [['#ff9f7a', 0, 20], ['#8fe0c0', 7, 30], ['#ffe08a', 7, 18], ['#8fb8ff', 0, 26]].forEach(([c, x, w], k) => box(ctx, -25 + x, -15 + k * 9, w, 4, 2, c));
    } else {
      ctx.fillStyle = '#fdf6e0'; ctx.fillRect(-32, -22, 64, 44); ctx.strokeStyle = '#4d5f96'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.roundRect(-12, -14, 22, 16, 5); ctx.moveTo(-1, -14); ctx.lineTo(0, -19); ctx.roundRect(-8, 3, 15, 11, 3); ctx.moveTo(-5, 14); ctx.lineTo(-6, 20); ctx.moveTo(4, 14); ctx.lineTo(5, 20); ctx.moveTo(7, 6); ctx.lineTo(17, 0); ctx.stroke();
      U.circle(ctx, -6, -6, 1.8, '#4d5f96'); U.circle(ctx, 4, -6, 1.8, '#4d5f96');
    }
    ctx.restore();
  }

  // What a desk says to the record. Honest answers can still be a no: the award takes no AI at all.
  function judge(d, S, P) {
    const wants = DESKS[d].wants, missing = wants.filter((i) => !S.written[i]);
    if (d === 2) return missing.length === wants.length ? { word: 'Prize taken back', color: BAD, mood: -1, prize: true } : { word: 'Do not enter', color: AMBER, mood: 0 };
    if (missing.length) return { word: 'Left out!', color: BAD, mood: -1 };
    if (d === 0 && !P.guard) return { word: 'No guardrails!', color: BAD, mood: -1 };
    return { word: 'Answered', color: GOOD, mood: 1 };
  }

  let room;
  function backdrop() {
    if (room) return room;
    room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2;
    const c = room.getContext('2d'); c.scale(2, 2);
    const wall = c.createLinearGradient(0, 0, 0, 220); wall.addColorStop(0, '#9fd8c6'); wall.addColorStop(1, '#d3efdc'); c.fillStyle = wall; c.fillRect(0, 0, W, 222);
    c.fillStyle = '#ffffff30'; for (let x = 0; x < W; x += 32) c.fillRect(x, 0, 16, 222);
    DESKS.forEach((D, d) => {
      const x = DX(d);
      c.fillStyle = '#2d5a5530'; c.beginPath(); c.roundRect(x - 88, 30, 188, 186, 8); c.fill();
      box(c, x - 92, 24, 184, 192, 8, '#fff3dc'); box(c, x - 92, 150, 184, 66, [0, 0, 8, 8], '#eecb96');
      const hole = c.createLinearGradient(0, 74, 0, 152); hole.addColorStop(0, '#3b3357'); hole.addColorStop(1, '#6b5a8c'); box(c, x - 74, 74, 148, 78, [10, 10, 0, 0], hole);
      for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#fffaf0' : D.roof; c.beginPath(); c.roundRect(x - 100 + k * 25, 10, 25, 36, [k ? 0 : 7, k < 7 ? 0 : 7, 12, 12]); c.fill(); }
      c.fillStyle = '#00000018'; c.fillRect(x - 100, 10, 200, 6);
    });
    const wood = c.createLinearGradient(0, 216, 0, H); wood.addColorStop(0, '#c98a5a'); wood.addColorStop(1, '#a56740'); c.fillStyle = wood; c.fillRect(0, 216, W, H - 216);
    c.fillStyle = '#8a512e40'; for (let k = 0; k < 60; k++) c.fillRect(U.hash(k, 1) * W, 222 + U.hash(k, 2) * 176, 40 + U.hash(k, 3) * 110, 1.2);
    c.fillStyle = '#e6b07e'; c.fillRect(0, 216, W, 4);
    c.fillStyle = '#5a2f1a50'; c.beginPath(); c.roundRect(24, 242, 600, 152, 10); c.fill();
    box(c, 18, 234, 604, 154, 10, '#35508f'); box(c, 26, 238, 588, 144, 6, PAPER);
    c.fillStyle = '#9cc3dd55'; for (let y = 252; y < 380; y += 14) c.fillRect(26, y, 588, 1);
    c.strokeStyle = '#8d93a8'; c.lineWidth = 3; for (let x = 48; x < 610; x += 26) { c.beginPath(); c.moveTo(x, 245); c.lineTo(x, 231); c.stroke(); U.circle(c, x, 246, 3, '#35508f'); }
    return room;
  }

  function clerk(ctx, x, y, D, mood, busy, t, prize) {
    const hop = busy ? Math.abs(Math.sin(t * 6)) * 3 : Math.sin(t * 1.8 + x) * 1.2;
    ctx.save(); ctx.beginPath(); ctx.rect(x - 74, 46, 148, 106); ctx.clip(); ctx.translate(x, y - hop);
    box(ctx, -31, 20, 62, 40, 16, D.roof); box(ctx, -7, 20, 14, 9, 3, '#fff');
    box(ctx, -28, -24, 56, 48, 20, D.skin); box(ctx, -28, 6, 56, 18, [0, 0, 20, 20], '#00000010');
    box(ctx, -30, -28, 60, 13, [12, 12, 2, 2], INK); box(ctx, -34, -17, 68, 5, 2, INK);
    const look = busy ? 2.5 : 0, blink = (t * 0.37 + x) % 1 > 0.96 ? 0.15 : 1;
    for (const s of [-1, 1]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(s * 11, 0, 8, 8 * blink, 0, 0, TAU); ctx.fill(); U.circle(ctx, s * 11, look, 3.6 * blink, INK); }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 14); ctx.quadraticCurveTo(0, 14 + mood * 6, 7, 14); ctx.stroke();
    if (mood < 0) { ctx.beginPath(); ctx.moveTo(-18, -12); ctx.lineTo(-6, -8); ctx.moveTo(18, -12); ctx.lineTo(6, -8); ctx.stroke(); }
    ctx.restore();
    if (prize > 0) { // the cup is handed out, then pulled back behind the counter
      const up = ease(prize / 0.35) * (1 - ease((prize - 0.75) / 0.4));
      ctx.save(); ctx.beginPath(); ctx.rect(x - 74, 46, 148, 106); ctx.clip(); ctx.translate(x + 50, 176 - up * 52); ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-14, -16); ctx.lineTo(14, -16); ctx.quadraticCurveTo(13, 6, 0, 8); ctx.quadraticCurveTo(-13, 6, -14, -16); ctx.fill(); ctx.fillRect(-3, 6, 6, 10); ctx.fillRect(-10, 15, 20, 5);
      ctx.beginPath(); ctx.arc(-14, -8, 6, 0, TAU); ctx.moveTo(20, -8); ctx.arc(14, -8, 6, 0, TAU); ctx.stroke(); ctx.restore();
    }
  }

  define('ai-disclosure-rules', {
    h: H,
    hint: 'Tap an entry in the notebook to forget it or write it down again. Each desk asks about different entries, and a forgotten one comes back as a gap.',
    tip: 'Tap an entry',
    fidelity: 'model',
    modelNote: 'Three simplified desks stand in for real store and award forms. Real forms ask for more and their rules change, so read the official page before you submit.',
    params: [
      { k: 'record', label: 'Record', type: 'select', options: Object.keys(START), v: 'Every entry' },
      { k: 'guard', label: 'Live text has guardrails', type: 'bool', v: true },
    ],
    init: (P) => ({ t: 0, clock: 0, round: 0, pick: P.record, guard: P.guard, own: P.record !== 'Every entry', written: [...START[P.record]], show: [...START[P.record]] }),
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt;
      if (P.record !== S.pick) { S.pick = P.record; S.own = true; S.written = [...START[P.record]]; S.clock = 0; }
      if (P.guard !== S.guard) { S.guard = P.guard; S.own = true; S.clock = 0; }
      S.over = -1;
      if (I.mouse.inside) ITEMS.forEach((_, i) => { if (Math.abs(I.mouse.x - IX(i)) < 68 && I.mouse.y > 238) S.over = i; });
      if (I.mouse.clicked && S.over >= 0) { S.own = true; S.written[S.over] = S.written[S.over] ? 0 : 1; S.clock = 0; }
      if (S.clock > ROUND) { S.clock = 0; S.round++; if (!S.own && I.auto) S.written = [...START[STORY[S.round % STORY.length]]]; }
      S.show = S.show.map((v, i) => v + (S.written[i] - v) * (1 - Math.exp(-10 * dt)));
    },
    draw(ctx, S, P) {
      U.clear(ctx, H); ctx.drawImage(backdrop(), 0, 0, W, H);
      const at = Math.min(2, Math.floor(S.clock / VISIT));
      DESKS.forEach((D, d) => {
        const x = DX(d), age = S.clock - d * VISIT, done = age > JUDGE, r = judge(d, S, P);
        if (d === at) { const g = ctx.createRadialGradient(x, 100, 6, x, 100, 84); g.addColorStop(0, '#fff0b8b0'); g.addColorStop(1, '#fff0b800'); ctx.fillStyle = g; ctx.fillRect(x - 74, 74, 148, 78); }
        clerk(ctx, x, 116, D, done ? r.mood : 0.4, d === at && !done, S.t, done && r.prize ? age - JUDGE : 0);
        box(ctx, x - 88, 42, 176, 27, 8, INK); U.text(ctx, D.ask, x, 60, '#fff', 14, 'center');
        // the form on the counter, with one place per entry this desk asks about
        const n = D.wants.length, gap = 48; box(ctx, x - n * gap / 2 - 5, 150, n * gap + 10, 38, 5, PAPER, '#cdb48a', 1);
        D.wants.forEach((i, k) => {
          const sx = x + (k - (n - 1) / 2) * gap, sy = 169, late = S.written[i] ? 0 : 1, go = ease((age - 0.08 - k * 0.13) / 0.5);
          ctx.strokeStyle = done && late ? BAD : '#c8bda8'; ctx.lineWidth = done && late ? 2.4 : 1.4; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.roundRect(sx - 21, sy - 14.5, 42, 29, 4); ctx.stroke(); ctx.setLineDash([]);
          if (late) { if (done) U.text(ctx, '?', sx, sy + 7, BAD, 20 + 3 * Math.sin(S.t * 6), 'center'); return; }
          if (go <= 0) return;
          const px = U.lerp(IX(i), sx, go), py = U.lerp(IY - 20, sy, go) - Math.sin(go * Math.PI) * 26, s = U.lerp(1.15, 0.64, go);
          ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(go * Math.PI) * 0.25); ctx.scale(s, s); if (go < 1) box(ctx, -32, -18, 68, 46, 6, '#3a2f4540'); box(ctx, -35, -25, 70, 50, 7, '#fff'); picture(ctx, i, S.t, P.guard); ctx.restore();
        });
        if (done) {
          const hit = clamp((age - JUDGE) / 0.18, 0, 1), s = 1.5 - 0.5 * ease(hit);
          ctx.save(); ctx.globalAlpha = hit; ctx.translate(x, 204); ctx.rotate(-0.025); ctx.scale(s, s); box(ctx, -72, -12, 144, 24, 7, r.color, '#fff', 2); U.text(ctx, r.word, 0, 5, '#fff', 14, 'center'); ctx.restore();
        }
      });
      ITEMS.forEach((item, i) => {
        const x = IX(i), v = S.show[i], over = S.over === i;
        ctx.save(); ctx.translate(x, IY); ctx.rotate([-0.03, 0.02, -0.015, 0.03][i] * v); if (over) ctx.scale(1.04, 1.04);
        ctx.strokeStyle = BAD; ctx.lineWidth = 2; ctx.globalAlpha = 1 - v; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.roundRect(-58, -46, 116, 110, 8); ctx.stroke(); ctx.setLineDash([]);
        U.text(ctx, 'Forgotten', 0, 56, BAD, 14, 'center');
        ctx.globalAlpha = 0.16 + 0.84 * v; if (v > 0.5) box(ctx, -56, -43, 118, 110, 7, '#3a2f4530'); box(ctx, -58, -46, 116, 110, 7, '#fff', over ? '#35508f' : '#e3d9c6', over ? 2.5 : 1);
        ctx.save(); ctx.translate(0, -13); ctx.scale(1.5, 1.26); picture(ctx, i, S.t, P.guard); ctx.restore();
        ctx.globalAlpha = v; U.text(ctx, item.name, 0, 36, INK, 14, 'center'); U.text(ctx, item.by, 0, 54, item.ai ? '#a04a8c' : GOOD, 13, 'center');
        ctx.restore();
      });
    },
  });
})();
