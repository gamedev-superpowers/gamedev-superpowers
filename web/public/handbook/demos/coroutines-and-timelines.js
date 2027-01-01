// Two desert gates run the same short scene: hold the player, open, wait, shut, let the player go.
// A cannonball breaks the door in the middle, and only the script that cleans up gives the player back.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, W = U.W, H = 430, TAU = Math.PI * 2;
  const TOP = 28, FLOOR = 244, PAGE = 262, GATE = 206, INK = '#3b2430', STYLES = ['Coroutine', 'State and timer'];
  const HOLD = 0.35, SWING = 0.7, FALL = 0.45;                                  // seconds

  // ---- the same scene written twice, and both really run
  // yield gives back control for some seconds. A script that cleans up also wakes when the door is gone.
  function* scene(v, wait) {
    try {
      v.line = 0; v.locked = true; yield HOLD; if (v.cleans && !v.door) return;
      v.line = 1; while (v.door.open < 1) { v.door.open = Math.min(1, v.door.open + v.dt / SWING); yield 0; if (v.cleans && !v.door) return; }
      v.line = 2; yield (v.sleep = wait); if (v.cleans && !v.door) return;
      v.line = 3; while (v.door.open > 0) { v.door.open = Math.max(0, v.door.open - v.dt / SWING); yield 0; if (v.cleans && !v.door) return; }
      v.line = 4; if (!v.cleans) v.locked = false;
    } finally { if (v.cleans) { v.line = 4; v.locked = false; } }
  }
  function resume(v, dt, wait) {
    v.run ||= scene(v, wait); v.timer -= dt; if (v.timer > 0 && !(v.cleans && !v.door)) return;
    const step = v.run.next(); if (step.done) v.done = true; else v.timer = step.value;
  }
  function byHand(v, dt, wait) {
    if (v.cleans && !v.door) { v.line = 5; v.locked = false; v.done = true; return; }
    if (v.state === 0) { v.line = 0; v.locked = true; v.clock += dt; if (v.clock >= HOLD) { v.state = 1; v.clock = 0; } }
    else if (v.state === 1) { v.line = 1; v.door.open = Math.min(1, v.door.open + dt / SWING); if (v.door.open === 1) { v.state = 2; v.timer = v.sleep = wait; } }
    else if (v.state === 2) { v.line = 2; v.timer -= dt; if (v.timer <= 0) v.state = 3; }
    else if (v.state === 3) { v.line = 3; v.door.open = Math.max(0, v.door.open - dt / SWING); if (v.door.open === 0) v.state = 4; }
    else { v.line = 4; v.locked = false; v.done = true; }
  }
  const LINES = {
    Coroutine: [['hold player', 'open door', 'wait', 'shut door', 'free player'], ['hold player', 'open door', 'wait, or door gone', 'shut door', 'finally: free player']],
    'State and timer': [['if 0: hold player', 'if 1: open door', 'if 2: count down', 'if 3: shut door', 'if 4: free player'], ['if 0: hold player', 'if 1: open door', 'if 2: count down', 'if 3: shut door', 'if 4: free player', 'if door gone: free player']],
  };
  const fresh = (cleans) => ({ cleans, door: { open: 0 }, line: -1, locked: false, timer: 0, clock: 0, state: 0, sleep: 1, run: null, done: false, error: false, held: 0, x: 22, walk: 0, dim: 0, bits: [], free: 0 });
  const restart = (S) => { S.views = [fresh(false), fresh(true)]; S.t = 0; S.drop = -1; S.broken = false; S.end = 0; };

  function smash(S) {
    S.broken = true; S.shake = 1; const random = U.rng(7);
    for (const v of S.views) { v.door = null; v.bits = Array.from({ length: 17 }, (_, i) => ({ x: GATE - 26 + random() * 52, y: FLOOR - random() * 82, vx: (random() - 0.5) * 300, vy: -90 - random() * 260, a: random() * 6, w: (random() - 0.5) * 16, l: 14 + random() * 22, h: 6 + random() * 4, c: i % 3 })); v.puff = 1; }
  }

  let gate = null;
  function stone() {
    if (gate) return gate; gate = document.createElement('canvas'); gate.width = 640; gate.height = 560; const g = gate.getContext('2d'); g.scale(2, 2); g.translate(GATE, FLOOR);
    const random = U.rng(3), sand = g.createLinearGradient(-90, 0, 90, 0); sand.addColorStop(0, '#f6cf92'); sand.addColorStop(0.6, '#e0a466'); sand.addColorStop(1, '#b8743f');
    for (const s of [-1, 1]) {
      g.fillStyle = sand; g.fillRect(s * 74 - 19, -150, 38, 150); g.fillStyle = '#c98950'; g.fillRect(s * 74 - 22, -154, 44, 8);
      const dome = g.createRadialGradient(s * 74 - 7, -172, 2, s * 74, -160, 30); dome.addColorStop(0, '#a5f0df'); dome.addColorStop(1, '#1f8f8c'); g.fillStyle = dome; g.beginPath(); g.moveTo(s * 74 - 20, -154); g.bezierCurveTo(s * 74 - 26, -178, s * 74 - 6, -184, s * 74, -200); g.bezierCurveTo(s * 74 + 6, -184, s * 74 + 26, -178, s * 74 + 20, -154); g.fill();
      g.fillStyle = '#5a2f3a'; g.beginPath(); g.roundRect(s * 74 - 6, -126, 12, 24, [6, 6, 0, 0]); g.fill();
    }
    g.fillStyle = sand; g.fillRect(-56, -124, 112, 124); g.fillStyle = '#f9dca8'; for (let i = 0; i < 6; i++) g.fillRect(-56 + i * 20, -134, 12, 12); g.fillRect(-56, -124, 112, 4);
    g.strokeStyle = 'rgba(110,55,35,0.25)'; g.lineWidth = 1.5; for (let i = 0; i < 26; i++) { const x = -88 + random() * 160, y = -14 - random() * 104; g.strokeRect(x, y, 16, 8); }
    g.fillStyle = '#1f8f8c'; g.beginPath(); g.moveTo(-41, 0); g.lineTo(-41, -62); g.arc(0, -62, 41, Math.PI, 0); g.lineTo(41, 0); g.fill(); g.fillStyle = '#f6d9a0'; for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) / 9 * Math.PI; U.circle(g, Math.cos(a) * 37, -62 + Math.sin(a) * 37, 2.2, '#ffe9b8'); }
    const hall = g.createLinearGradient(0, -95, 0, 0); hall.addColorStop(0, '#4b2340'); hall.addColorStop(1, '#ffb44f'); g.fillStyle = hall; g.beginPath(); g.moveTo(-33, 0); g.lineTo(-33, -62); g.arc(0, -62, 33, Math.PI, 0); g.lineTo(33, 0); g.fill();
    // what waits behind the door
    g.fillStyle = '#ffdc6a'; for (let i = 0; i < 20; i++) U.circle(g, (random() - 0.5) * 48, -3 - random() * 15 * (1 - Math.abs(i / 10 - 1)), 4, i % 2 ? '#ffe590' : '#f2b73a');
    return gate;
  }

  function door(ctx, open) {
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(GATE + s * 33, FLOOR); ctx.scale(-s * lerp(1, 0.14, open * open * (3 - 2 * open)), 1);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.arc(33, -62, 33, Math.PI, Math.PI * 1.5); ctx.lineTo(33, 0); ctx.closePath(); ctx.fillStyle = '#8e4a35'; ctx.fill(); ctx.save(); ctx.clip();
      ctx.fillStyle = '#a95d3f'; for (let i = 0; i < 3; i++) ctx.fillRect(i * 11 + 1, -100, 8, 100); ctx.fillStyle = '#2d6a70'; ctx.fillRect(0, -24, 33, 6); ctx.fillRect(0, -66, 33, 6); ctx.restore();
      U.circle(ctx, 27, -42, 3, '#ffd56a'); ctx.restore();
    }
  }
  function padlock(ctx, x, y, shut, pop) {
    ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop); ctx.strokeStyle = '#f4f0e0'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(0, shut ? -6 : -12, 8, Math.PI, 0); ctx.lineTo(8, 0); if (shut) { ctx.moveTo(-8, -6); ctx.lineTo(-8, 0); } ctx.stroke();
    ctx.fillStyle = shut ? '#e8484f' : '#35a877'; ctx.beginPath(); ctx.roundRect(-14, -3, 28, 22, 5); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(-11, -1, 22, 3); ctx.fillStyle = INK; U.circle(ctx, 0, 6, 3.2, INK); ctx.fillRect(-1.4, 6, 2.8, 8); ctx.restore();
  }

  function page(ctx, S, v, P, w) {
    const lines = LINES[P.how][v.cleans ? 1 : 0], tall = lines.length > 5 ? 21 : 25, x = 14, many = P.how !== 'Coroutine';
    ctx.fillStyle = '#6b3b38'; ctx.fillRect(0, FLOOR + 6, w, H - FLOOR); ctx.fillStyle = 'rgba(30,8,20,0.35)'; ctx.fillRect(x + 3, PAGE - 2, w - 28, 136);
    ctx.fillStyle = '#fbeccb'; ctx.fillRect(x, PAGE - 6, w - 28, 138); ctx.fillStyle = '#e7cb97'; ctx.fillRect(x - 5, PAGE - 9, w - 18, 7); ctx.fillRect(x - 5, PAGE + 126, w - 18, 7);
    lines.forEach((label, i) => {
      const y = PAGE + 1 + i * tall, now = v.line === i && !(v.done && !v.error && S.end > 0.8), bad = now && v.error;
      if (now) {
        ctx.fillStyle = bad ? '#f6a9a0' : i >= 4 ? '#a5dfbd' : '#ffd98a'; ctx.fillRect(x + 5, y, w - 38, tall - 2);
        if (i === 2 && !v.done) { ctx.fillStyle = '#f2b347'; ctx.fillRect(x + 5, y, (w - 38) * clamp(1 - v.timer / v.sleep, 0, 1), tall - 2); }
        ctx.fillStyle = bad ? '#c2303a' : INK; ctx.beginPath(); ctx.moveTo(x + 9, y + tall / 2 - 7); ctx.lineTo(x + 19, y + tall / 2 - 1); ctx.lineTo(x + 9, y + tall / 2 + 5); ctx.fill();
      // By hand, every test runs on every frame, whether or not it is its turn.
      } else if (many && !v.done && v.line >= 0) { ctx.strokeStyle = '#b98a5a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x + 14, y + tall / 2 - 1, 3 + Math.sin(S.t * 14 - i) * 1.2, 0, TAU); ctx.stroke(); }
      U.text(ctx, label, x + 28, y + tall / 2 + 4, bad ? '#8f1c28' : INK, 13, 'left', U.MONO);
      if (bad) U.text(ctx, 'no door!', w - 26, y + tall / 2 + 4, '#8f1c28', 13, 'right');
    });
  }

  define('coroutines-and-timelines', {
    h: H,
    hint: 'Follow the marked line down both pages. Tap a gate to drop a cannonball on it at any moment. The left script was waiting to shut a door that no longer exists, so it never lets the player go.',
    tip: 'Tap a gate to break the door',
    params: [
      { k: 'how', label: 'Written as', type: 'select', options: STYLES, v: 'Coroutine' },
      { k: 'broken', label: 'Break the door halfway', type: 'bool', v: true },
      { k: 'wait', label: 'Time to wait', min: 0.5, max: 5, step: 0.5, v: 2, unit: 's' },
    ],
    init: (P) => { const S = { shake: 0, mode: P.how, wind: 0 }; restart(S); return S; },
    update(S, dt, P, I) {
      if (S.mode !== P.how || S.wait !== P.wait) { S.mode = P.how; S.wait = P.wait; restart(S); }
      S.t += dt; S.wind += dt; S.shake = Math.max(0, S.shake - dt * 3);
      if (I.mouse.clicked || I.pressed.has('Space')) { if (S.broken) restart(S); else if (S.drop < 0) S.drop = 0; }
      const begin = 0.7, half = begin + HOLD + SWING + P.wait * 0.5;
      if (P.broken && !S.broken && S.drop < 0 && S.t > half - FALL && S.t < half + 0.2) S.drop = 0;
      if (S.drop >= 0) { S.drop += dt; if (S.drop >= FALL && !S.broken) smash(S); }
      for (const v of S.views) {
        v.dt = dt; if (v.locked) v.held += dt; v.dim = lerp(v.dim, v.locked ? 1 : 0, 1 - Math.exp(-dt * 8)); v.puff = Math.max(0, (v.puff || 0) - dt * 1.4); v.free = v.locked ? 0 : v.free + dt;
        if (S.t > begin && !v.done && !v.error) { try { (P.how === 'Coroutine' ? resume : byHand)(v, dt, P.wait); } catch { v.error = true; } }     // the script asked a door that is gone
        const goal = S.t < begin ? 106 : v.locked ? v.x : v.done ? 284 : v.x, step = clamp(goal - v.x, -110 * dt, 150 * dt); v.x += step; v.walk = Math.abs(step) > 0.05 ? v.walk + dt * 1.9 : 0;
        for (const b of v.bits) { b.vy += 760 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; if (b.y > FLOOR - 4) { b.y = FLOOR - 4; b.vy *= -0.3; b.vx *= 0.6; b.w *= 0.5; if (Math.abs(b.vy) < 30) { b.vy = 0; b.w = 0; b.a = lerp(b.a, Math.round(b.a / Math.PI) * Math.PI, 0.2); } } b.x = clamp(b.x, 8, 312); }
      }
      if (S.views.every((v) => v.done || v.error)) S.end += dt; if (S.end > (S.broken ? 4 : 1.8)) restart(S);
    },
    draw(ctx, S, P) {
      const [a, b] = S.views, say = (v) => (v.locked ? `player held ${v.held.toFixed(1)} s` : v.done ? 'player is free' : 'ready');
      U.pair(ctx, H, [
        { label: U.phone ? 'No cleanup' : 'Script without cleanup', good: false, verdict: say(a), verdictGood: a.locked ? (a.error ? false : null) : a.done ? true : null, caption: 'The script stops at the missing door, and the last line never runs.' },
        { label: U.phone ? 'Cleans up' : 'Script that cleans up', good: true, verdict: say(b), verdictGood: b.locked ? null : b.done ? true : null, caption: 'The script notices the door is gone and still frees the player.' },
      ], (c, w, top, bottom, i) => {
        const v = S.views[i], kick = S.shake * Math.sin(S.wind * 70) * 4;
        c.save(); c.translate(kick, 0); U.world(c, -6, TOP, w + 12, FLOOR + 10 - TOP, { theme: 'desert', line: FLOOR - TOP, ground: true });
        c.fillStyle = '#e9b673'; c.fillRect(-6, FLOOR, w + 12, 12); c.fillStyle = '#ffe0a4'; c.fillRect(-6, FLOOR, w + 12, 3);
        c.drawImage(stone(), 0, 0, 320, 280); if (v.door) door(c, v.door.open);
        // the scene steals the light and the camera while it holds the player
        if (v.dim > 0.01) { const g = c.createRadialGradient(GATE - 20, FLOOR - 50, 60, GATE - 20, FLOOR - 50, 210); g.addColorStop(0, 'rgba(36,12,48,0)'); g.addColorStop(0.55, `rgba(36,12,48,${0.55 * v.dim})`); g.addColorStop(1, `rgba(36,12,48,${0.85 * v.dim})`); c.fillStyle = g; c.fillRect(-6, TOP, w + 12, FLOOR + 12 - TOP); c.fillStyle = '#140b18'; c.fillRect(-6, TOP, w + 12, 15 * v.dim); }
        for (const p of v.bits) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = ['#a95d3f', '#8e4a35', '#2d6a70'][p.c]; c.fillRect(-p.l / 2, -p.h / 2, p.l, p.h); c.fillStyle = 'rgba(255,230,180,0.3)'; c.fillRect(-p.l / 2, -p.h / 2, p.l, 2); c.restore(); }
        if (v.puff > 0) for (let k = 0; k < 9; k++) { const q = 1 - v.puff, n = k / 9 * TAU; U.circle(c, GATE + Math.cos(n) * (20 + q * 62), FLOOR - 30 + Math.sin(n) * (14 + q * 34), 17 * (0.5 + q), `rgba(255,232,190,${v.puff * 0.6})`); }
        if (S.drop >= 0 && !S.broken) { const u = S.drop / FALL, y = lerp(TOP - 20, FLOOR - 50, u * u); c.fillStyle = 'rgba(255,240,210,0.35)'; c.fillRect(GATE - 9, y - 54, 18, 50); U.circle(c, GATE, y, 17, '#2d2a3a'); U.circle(c, GATE - 5, y - 6, 5, '#77738c'); }
        const stuck = v.error ? Math.sin(S.wind * 30) * 2 * (Math.sin(S.wind * 3) > 0 ? 1 : 0) : 0, glad = v.done && !v.locked && v.walk === 0 ? Math.abs(Math.sin(v.free * 7)) * 9 : 0;
        U.hero(c, v.x + stuck, FLOOR + 1 - glad, { h: 58, color: '#57d3c5', face: 1, run: v.walk || undefined, lean: stuck * 0.05, hurt: v.error });
        if (v.locked || (v.done && v.free < 1.6)) padlock(c, v.x + stuck, FLOOR - 88 - (v.locked ? 0 : v.free * 14) - glad, v.locked, v.locked ? 1 + 0.12 * (v.error ? Math.sin(S.wind * 6) : 0) : clamp(1.6 - v.free, 0, 1));
        c.restore(); page(c, S, v, P, w);
      });
    },
  });
})();
