// A desk from above with eight things on it and one button. The robot looks around, every thing in reach gets its score, and the
// arm goes to the lowest one. The loop is the one of the lesson: reach, view cone, wall, angle times distance, and a bonus for the current choice.
(() => {
  const { U, define } = window.Demo;
  const { clamp } = U, W = U.W, H = 392, EYE = { x: 320, y: 336 }, TAU = Math.PI * 2, DEG = 180 / Math.PI;
  const WALL = { x0: 343, x1: 400, y: 184 }; // a row of standing books
  // hw and hh: half sizes, because distance is measured to the nearest point and not to the middle
  const THINGS = [
    { id: 'cup', verb: 'Drink', x: 232, y: 166, hw: 15, hh: 15 }, { id: 'key', verb: 'Take', x: 298, y: 146, hw: 13, hh: 17 }, { id: 'apple', verb: 'Eat', x: 412, y: 316, hw: 15, hh: 15 }, { id: 'lamp', verb: 'Light', x: 452, y: 122, hw: 22, hh: 22 },
    { id: 'jar', verb: 'Open', x: 377, y: 104, hw: 17, hh: 17 }, { id: 'book', verb: 'Read', x: 540, y: 222, hw: 36, hh: 27 }, { id: 'bell', verb: 'Ring', x: 118, y: 232, hw: 18, hh: 18 }, { id: 'radio', verb: 'Listen', x: 118, y: 84, hw: 38, hh: 22 },
  ];
  const near = (o) => ({ x: clamp(EYE.x, o.x - o.hw, o.x + o.hw), y: clamp(EYE.y, o.y - o.hh, o.y + o.hh) });
  const walled = (x, y) => { if (y > WALL.y) return false; const cx = EYE.x + (x - EYE.x) * (WALL.y - EYE.y) / (y - EYE.y); return cx > WALL.x0 && cx < WALL.x1; };
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function crosshair(o, look) { // does the line of sight cross the box?
    const dx = Math.cos(look), dy = Math.sin(look); let t0 = 0, t1 = 1e9;
    for (const [p, d, c, h] of [[EYE.x, dx, o.x, o.hw], [EYE.y, dy, o.y, o.hh]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p - c) > h) return 0; continue; } const a = (c - h - p) / d, b = (c + h - p) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    return t0 < t1 ? t0 : 0;
  }
  function choose(S, P) {
    let best = null, low = Infinity, hit = null, close = P.reach;
    for (const o of THINGS) {
      const n = near(o), d = Math.hypot(n.x - EYE.x, n.y - EYE.y), m = S.marks[o.id], angle = Math.abs(turn(Math.atan2(n.y - EYE.y, n.x - EYE.x) - S.look)) * DEG; m.score = null; m.why = '';
      if (d > P.reach) { m.why = 'far'; continue; }
      if (P.rule === 'Distance only') m.score = d;
      else { if (angle > P.cone) { m.why = 'side'; continue; } if (walled(n.x, n.y)) { m.why = 'wall'; continue; } m.score = angle * d / 100; const t = crosshair(o, S.look); if (t && t < close) { close = t; hit = o; } }
      const score = P.keep && o === S.now ? m.score * 0.8 : m.score; if (score < low) { low = score; best = o; }
    }
    return hit || best;
  }

  let desk = null;
  function paint() {
    desk = document.createElement('canvas'); desk.width = W * 2; desk.height = H * 2; const c = desk.getContext('2d'); c.scale(2, 2); const r = U.rng(6);
    for (let k = 0; k < 6; k++) { const y = k * 68 - 4; c.fillStyle = ['#c98a55', '#c28049', '#cf925d', '#bf7d48', '#ca8b53', '#c4834d'][k]; c.fillRect(0, y, W, 68); for (let n = 0; n < 16; n++) { c.strokeStyle = `rgba(110,58,28,${0.06 + r() * 0.1})`; c.lineWidth = 0.8 + r() * 1.6; const gy = y + r() * 66, w = r() * 5; c.beginPath(); c.moveTo(-5, gy); c.bezierCurveTo(W * 0.3, gy - w, W * 0.6, gy + w, W + 5, gy - w * 0.4); c.stroke(); } c.fillStyle = 'rgba(88,42,22,.5)'; c.fillRect(0, y + 66.5, W, 1.5); }
    c.fillStyle = 'rgba(70,30,20,.25)'; c.beginPath(); c.roundRect(186, 72, 300, 190, 10); c.fill(); c.fillStyle = '#3f7d78'; c.beginPath(); c.roundRect(182, 66, 300, 190, 10); c.fill(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath(); c.roundRect(189, 73, 286, 176, 6); c.stroke(); c.setLineDash([]);
    c.save(); c.translate(560, 330); c.rotate(-0.16); c.fillStyle = 'rgba(70,30,20,.25)'; c.fillRect(-45, -30, 94, 66); c.fillStyle = '#fff6df'; c.fillRect(-48, -34, 94, 66); c.fillStyle = '#b9cbd6'; for (let k = 0; k < 5; k++) c.fillRect(-38, -24 + k * 11, 74 - (k % 3) * 14, 2.5); c.restore();
    c.save(); c.translate(84, 334); c.rotate(0.35); c.fillStyle = 'rgba(70,30,20,.28)'; c.fillRect(-48, 4, 100, 7); c.fillStyle = '#f3b53f'; c.fillRect(-50, -4, 84, 9); c.fillStyle = '#e99a2e'; c.fillRect(-50, 1, 84, 4); c.fillStyle = '#f3d9b0'; c.beginPath(); c.moveTo(34, -4); c.lineTo(50, 0.5); c.lineTo(34, 5); c.fill(); c.fillStyle = '#e9798a'; c.fillRect(-60, -4, 10, 9); c.restore();
  }
  const round = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const SHAPES = { // the silhouette, drawn bigger in one color for the shadow and the outline
    cup: (c) => { c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.roundRect(10, -5, 18, 10, 5); }, key: (c) => { c.beginPath(); c.arc(0, -11, 9.5, 0, TAU); c.rect(-3, -4, 6, 25); c.rect(0, 11, 10, 9); }, apple: (c) => { c.beginPath(); c.arc(0, 0, 16, 0, TAU); },
    lamp: (c) => { c.beginPath(); c.arc(0, 0, 24, 0, TAU); }, jar: (c) => { c.beginPath(); c.arc(0, 0, 18, 0, TAU); }, book: (c) => { c.beginPath(); c.roundRect(-38, -28, 76, 56, 5); }, bell: (c) => { c.beginPath(); c.arc(0, 0, 19, 0, TAU); }, radio: (c) => { c.beginPath(); c.roundRect(-40, -23, 80, 46, 9); },
  };
  const ART = {
    cup(c) { round(c, 10, -5, 18, 10, 5, '#e8f1f2'); round(c, 13, -2, 11, 4, 2, '#9a5f3a'); U.circle(c, 0, 0, 16, '#f7fbfb'); U.circle(c, 0, 0, 12.5, '#5d3422'); U.circle(c, -3, -3, 6, '#7c4930'); },
    key(c) { c.fillStyle = '#ffce4f'; c.beginPath(); c.arc(0, -11, 9.5, 0, TAU); c.arc(0, -11, 4, 0, TAU, true); c.fill(); c.fillRect(-3, -3, 6, 24); c.fillRect(2, 11, 8, 3.5); c.fillRect(2, 17, 6, 3.5); c.fillStyle = '#fff0a8'; c.fillRect(-3, -2, 2, 22); },
    apple(c) { U.circle(c, 0, 0, 16, '#d9404a'); U.circle(c, -4, -5, 8, '#ef6c66'); U.circle(c, -6, -7, 3, '#ffc2b0'); c.fillStyle = '#6b3d22'; c.fillRect(-1.5, -6, 3, 8); c.fillStyle = '#74b74c'; c.beginPath(); c.ellipse(7, -6, 7, 3.6, -0.5, 0, TAU); c.fill(); },
    lamp(c, m) { U.circle(c, 0, 0, 24, m.on ? '#ffb13d' : '#3b6fb5'); U.circle(c, 0, 0, 19, m.on ? '#ffd877' : '#5089cf'); U.circle(c, 0, 0, 9, m.on ? '#fffbe2' : '#2f588f'); U.circle(c, -8, -10, 4, 'rgba(255,255,255,.5)'); },
    jar(c) { U.circle(c, 0, 0, 18, '#d7eef2'); [['#ff7d93', -5, -5], ['#ffd35c', 6, -4], ['#7ad6a4', -4, 6], ['#9f8cff', 6, 6], ['#ff9f45', 0, 0]].forEach(([f, x, y]) => U.circle(c, x, y, 5, f)); c.lineWidth = 2.5; U.circle(c, 0, 0, 16.5, null, 'rgba(255,255,255,.85)'); },
    book(c, m) { round(c, -38, -28, 76, 56, 5, '#8a3f74'); round(c, -35, -25, 70, 50, 3, '#fff7e4'); c.fillStyle = '#d9c9ab'; c.fillRect(-1, -25, 2, 50); c.fillStyle = '#a99c8b'; for (const s of [-30, 6]) for (let k = 0; k < 5; k++) c.fillRect(s, -18 + k * 8, 24 - (k * 7 % 3) * 4, 2); if (m.use > 0) { c.fillStyle = '#fffdf4'; c.beginPath(); const q = Math.cos(m.use * 3.1); c.moveTo(0, -25); c.lineTo(q * 34, -29); c.lineTo(q * 34, 21); c.lineTo(0, 25); c.fill(); } },
    bell(c) { U.circle(c, 0, 0, 19, '#c98d22'); U.circle(c, -1, -1, 15.5, '#f0bd45'); U.circle(c, -4, -5, 8, '#ffe08a'); U.circle(c, 0, 0, 4.5, '#8a5a17'); },
    radio(c) { round(c, -40, -23, 80, 46, 9, '#b9503c'); round(c, -37, -20, 74, 40, 7, '#dd6a4c'); round(c, -30, -13, 32, 26, 5, '#5f2a26'); c.fillStyle = '#c98a72'; for (let k = 0; k < 4; k++) c.fillRect(-26, -9 + k * 6, 24, 2); U.circle(c, 20, -4, 8.5, '#fff0d0'); c.fillStyle = '#5f2a26'; c.fillRect(19, -11, 2, 7); round(c, 9, 10, 22, 4, 2, '#5f2a26'); },
  };
  const byId = Object.fromEntries(THINGS.map((o) => [o.id, o])), aim = (o) => Math.atan2(o.y - EYE.y, o.x - EYE.x);
  // Where two things have the same score: a view that is off by the same share of both distances.
  const between = (a, b) => { const p = near(a), q = near(b), u = Math.atan2(p.y - EYE.y, p.x - EYE.x), v = Math.atan2(q.y - EYE.y, q.x - EYE.x), d = Math.hypot(p.x - EYE.x, p.y - EYE.y), e = Math.hypot(q.x - EYE.x, q.y - EYE.y); return u + (v - u) * e / (d + e); };
  // the look, how long, and whether the button is pressed. Between the cup and the key is where a prompt flickers.
  const TOUR = [[aim(byId.lamp), 1, 0], [between(byId.cup, byId.key), 3.8, 0], [aim(byId.key), 1.5, 1], [aim(byId.jar), 2, 0], [aim(byId.lamp), 1.6, 1], [aim(byId.book), 1.8, 1], [aim(byId.bell), 2, 1]];

  define('interaction-prompts', {
    h: H,
    hint: 'Look around the desk. The lowest score wins, and the button says what it will do. Choose by distance only and the apple always wins. Turn off the last switch and look between the cup and the key.',
    play: { controls: 'point to look, Space or a tap on the thing to use it', tap: 'steer' },
    params: [
      { k: 'rule', label: 'Choose by', type: 'select', options: ['Angle x distance', 'Distance only'], v: 'Angle x distance' },
      { k: 'cone', label: 'View cone, each side', min: 10, max: 90, step: 5, v: 35, unit: '°' },
      { k: 'reach', label: 'Reach', min: 120, max: 340, step: 10, v: 260, unit: '' },
      { k: 'keep', label: 'Keep the current choice', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, look: aim(byId.lamp), want: aim(byId.lamp), leg: 0, legT: 0, pressed: false, now: null, age: 0, flips: [], arm: { x: EYE.x + 24, y: EYE.y - 30 }, marks: Object.fromEntries(THINGS.map((o) => [o.id, { score: null, why: '', use: 0, on: false }])), fx: [], device: 'pad' }),
    update(S, dt, P, I) {
      S.t += dt; S.legT += dt; S.age += dt; let use = false; const m = I.mouse;
      if (I.auto) {
        const leg = TOUR[S.leg]; S.want = leg[0]; if (leg[2] && !S.pressed && S.legT > leg[1] - 0.7) { S.pressed = true; use = true; } if (S.legT > leg[1]) { S.leg = (S.leg + 1) % TOUR.length; S.legT = 0; S.pressed = false; }
      } else {
        // the page also holds arrow keys for a finger that steers, so the pointer goes first
        const point = m.clicked || m.down; if (point) S.device = 'hand'; else if (I.keys.size) S.device = 'keys'; const side = point ? 0 : (I.keys.has('ArrowRight') || I.keys.has('KeyD')) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA'));
        if (side) S.want += side * dt * 1.8; else if ((m.down || (m.inside && (m.x !== S.mx || m.y !== S.my))) && Math.hypot(m.x - EYE.x, m.y - EYE.y) > 14) S.want = Math.atan2(m.y - EYE.y, m.x - EYE.x);
        S.mx = m.x; S.my = m.y; use = I.pressed.has('Space') || I.pressed.has('KeyE') || (m.clicked && S.now && Math.abs(m.x - S.now.x) < S.now.hw + 18 && Math.abs(m.y - S.now.y) < S.now.hh + 46);
      }
      // a head is never quite still: 0.8 degrees of sway, as with a stick or a hand on the mouse
      const sway = U.noise1(S.t * 5, 3) * 0.8 / DEG; S.steady = (S.steady ?? S.look) + turn(S.want - (S.steady ?? S.look)) * Math.min(1, dt * 7); S.look = S.steady + sway;
      const before = S.now; if (use && before) { const k = S.marks[before.id]; k.use = 1; k.on = !k.on; for (let n = 0; n < 12; n++) { const a = n / 12 * TAU; S.fx.push({ x: before.x, y: before.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, age: 0, c: n % 3 }); } }
      S.now = choose(S, P); if (S.now !== before) { S.age = 0; if (S.now && before) S.flips.push(S.t); } while (S.flips.length && S.flips[0] < S.t - 3) S.flips.shift();
      for (const o of THINGS) S.marks[o.id].use = Math.max(0, S.marks[o.id].use - dt * 1.4); for (const p of S.fx) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; } while (S.fx.length && S.fx[0].age > 0.5) S.fx.shift();
      let hx = EYE.x + Math.cos(S.look + 0.75) * 44, hy = EYE.y + Math.sin(S.look + 0.75) * 44; if (S.now) { const n = near(S.now), d = Math.hypot(n.x - EYE.x, n.y - EYE.y), f = S.marks[S.now.id].use > 0 ? 1 : Math.max(0.35, 1 - 48 / d); hx = EYE.x + (n.x - EYE.x) * f; hy = EYE.y + (n.y - EYE.y) * f; }
      const q = Math.min(1, dt * 13); S.arm.x += (hx - S.arm.x) * q; S.arm.y += (hy - S.arm.y) * q;
    },
    draw(ctx, S, P) {
      U.clear(ctx, H); if (!desk) paint(); ctx.drawImage(desk, 0, 0, W, H); const plain = P.rule === 'Distance only', half = plain ? Math.PI : P.cone / DEG, lit = S.marks.lamp.on;
      // what can be chosen is lit, and the rest of the desk lies in the dark
      const fan = new Path2D(); if (plain) fan.arc(EYE.x, EYE.y, P.reach, 0, TAU); else { fan.moveTo(EYE.x, EYE.y); fan.arc(EYE.x, EYE.y, P.reach, S.look - half, S.look + half); fan.closePath(); }
      const dark = new Path2D(); dark.rect(0, 0, W, H); dark.addPath(fan); ctx.fillStyle = lit ? 'rgba(48,24,52,.2)' : 'rgba(40,22,56,.38)'; ctx.fill(dark, 'evenodd');
      const beam = ctx.createRadialGradient(EYE.x, EYE.y, 20, EYE.x, EYE.y, P.reach); beam.addColorStop(0, 'rgba(255,240,180,.42)'); beam.addColorStop(1, 'rgba(255,240,180,.08)'); ctx.fillStyle = beam; ctx.fill(fan); ctx.strokeStyle = 'rgba(255,245,205,.75)'; ctx.lineWidth = 2; ctx.stroke(fan);
      if (lit) U.glow(ctx, byId.lamp.x, byId.lamp.y, 120, '#ffcf6b', 0.6);
      for (const o of THINGS) {
        const m = S.marks[o.id], chosen = o === S.now, pop = 1 + Math.sin(m.use * Math.PI) * 0.22 + (chosen ? 0.06 : 0), out = m.score == null; ctx.save(); ctx.translate(o.x, o.y);
        ctx.save(); ctx.translate(5, 7); ctx.scale(pop, pop); ctx.fillStyle = 'rgba(50,20,24,.35)'; SHAPES[o.id](ctx); ctx.fill(); ctx.restore(); ctx.scale(pop, pop); if (o.id === 'bell' && m.use) ctx.rotate(Math.sin(m.use * 30) * 0.2);
        if (chosen) { ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 15; SHAPES[o.id](ctx); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.stroke(); }
        ART[o.id](ctx, m); if (out) { ctx.fillStyle = 'rgba(52,30,66,.45)'; SHAPES[o.id](ctx); ctx.fill(); } ctx.restore();
      }
      // the standing books block the sight
      ctx.fillStyle = 'rgba(40,16,24,.35)'; ctx.fillRect(WALL.x0 + 4, WALL.y - 4, WALL.x1 - WALL.x0, 20); ['#e7a83b', '#5b8fd1', '#d9566a', '#6fb583', '#8d6cc4'].forEach((c, k) => { const w = (WALL.x1 - WALL.x0) / 5; round(ctx, WALL.x0 + k * w, WALL.y - 9, w - 0.8, 19, 2, c); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(WALL.x0 + k * w + 2.5, WALL.y - 5, w - 6, 2.5); });
      if (S.marks.jar.why === 'wall') { const f = (WALL.y + 10 - EYE.y) / (byId.jar.y - EYE.y), x = EYE.x + (byId.jar.x - EYE.x) * f, y = WALL.y + 12; ctx.strokeStyle = '#ff8a86'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(EYE.x, EYE.y - 20); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke(); }
      // line of sight, arm and head
      const lx = Math.cos(S.look), ly = Math.sin(S.look), far = Math.min(P.reach, 300); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.setLineDash([2, 7]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(EYE.x + lx * 30, EYE.y + ly * 30); ctx.lineTo(EYE.x + lx * far, EYE.y + ly * far); ctx.stroke(); ctx.setLineDash([]);
      const sx = EYE.x + Math.cos(S.look + 1.35) * 30, sy = EYE.y + Math.sin(S.look + 1.35) * 30, ex = (sx + S.arm.x) / 2 + 16, ey = (sy + S.arm.y) / 2 + 10;
      for (const [w, c, o] of [[15, 'rgba(50,20,24,.28)', 6], [14, '#2c3350', 0], [9, '#dfe6ee', 0]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(sx + o, sy + o); ctx.quadraticCurveTo(ex + o, ey + o, S.arm.x + o, S.arm.y + o); ctx.stroke(); } U.circle(ctx, S.arm.x, S.arm.y, 11, '#2c3350'); U.circle(ctx, S.arm.x, S.arm.y, 8, '#ff7a5c');
      ctx.save(); ctx.translate(EYE.x, EYE.y); ctx.fillStyle = 'rgba(50,20,24,.35)'; ctx.beginPath(); ctx.ellipse(6, 12, 46, 36, 0, 0, TAU); ctx.fill(); ctx.rotate(S.look + Math.PI / 2); round(ctx, -42, -6, 84, 36, 17, '#2c3350'); round(ctx, -38, -2, 76, 28, 13, '#ff7a5c'); round(ctx, -29, -27, 58, 52, 14, '#2c3350'); round(ctx, -25, -23, 50, 44, 11, '#f2f5f7'); round(ctx, -25, 8, 50, 13, 8, '#cfd8e2'); round(ctx, -20, -27, 40, 10, 4, '#22304a'); round(ctx, -14, -26, 10, 7, 2, '#7ff0e6'); round(ctx, 4, -26, 10, 7, 2, '#7ff0e6'); U.circle(ctx, 0, 2, 6, '#2c3350'); U.circle(ctx, 0, 2, 4, '#ffce4f'); ctx.restore();
      // the score of every thing that could be chosen
      for (const o of THINGS) { const m = S.marks[o.id]; if (m.score == null) continue; const chosen = o === S.now, big = U.phone ? 1.35 : 1, w = 38 * big, h = 21 * big, x = o.x, y = o.y + o.hh + 15 * big; round(ctx, x - w / 2, y - h / 2, w, h, h / 2, chosen ? '#fff' : 'rgba(38,24,54,.86)'); U.text(ctx, m.score.toFixed(plain ? 0 : 1), x, y + 5 * big, chosen ? '#2b1d3d' : '#ffe9b8', 13, 'center'); }
      // the prompt says what the button will do, with the picture of the device in use
      if (S.now) { const o = S.now, big = U.phone ? 1.3 : 1, grow = 0.75 + 0.25 * Math.min(1, S.age * 8), key = S.device === 'keys' ? 58 * big : 28; ctx.font = U.font(16, 700); const tw = ctx.measureText(o.verb).width * big * 1.06, w = key + tw + 32, y = o.y - o.hh - 32; ctx.save(); ctx.translate(clamp(o.x, w / 2 + 6, W - w / 2 - 6), Math.max(26, y)); ctx.scale(grow, grow); round(ctx, -w / 2, -19, w, 38, 19, '#251a38'); ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(7, 18); ctx.lineTo(0, 27); ctx.fill(); const gx = -w / 2 + 7 + key / 2;
        if (S.device === 'keys') { round(ctx, gx - key / 2, -12, key, 25, 6, '#b8c2cf'); round(ctx, gx - key / 2, -13, key, 22, 6, '#fff'); U.text(ctx, 'Space', gx, 3, '#251a38', 13, 'center'); } else if (S.device === 'hand') { U.circle(ctx, gx, 0, 13, 'rgba(255,255,255,.3)'); U.circle(ctx, gx, 0, 7, '#fff'); } else { U.circle(ctx, gx, 1.5, 13, '#2c8a58'); U.circle(ctx, gx, 0, 13, '#5fd08c'); U.text(ctx, 'A', gx, 5.5, '#123a27', 15, 'center'); }
        U.text(ctx, o.verb, gx + key / 2 + 9, 6, '#fff', 16); ctx.restore(); }
      for (const p of S.fx) { ctx.globalAlpha = 1 - p.age / 0.5; U.circle(ctx, p.x, p.y, 4, ['#fff', '#ffd35c', '#7ff0e6'][p.c]); } ctx.globalAlpha = 1;
      // a sticky note counts how often the prompt changed its mind
      const n = S.flips.length, bad = n > 3; ctx.save(); ctx.translate(572, 62); ctx.rotate(0.05 + (bad ? Math.sin(S.t * 30) * 0.02 : 0)); ctx.fillStyle = 'rgba(50,20,24,.3)'; ctx.fillRect(-48, -38, 104, 84); ctx.fillStyle = bad ? '#ff9d8f' : '#ffe77d'; ctx.fillRect(-52, -42, 104, 84); ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(-52, -42, 104, 14); U.text(ctx, String(n), 0, 10, '#4a2a2f', 30, 'center'); U.text(ctx, 'changes in 3 s', 0, 30, '#4a2a2f', 11.5, 'center'); ctx.restore();
    },
  });
})();
