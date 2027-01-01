// Closest point. A confetti bomb rolls over a playroom floor, and a thread runs from it to the nearest spot of every toy.
// The blast is measured to that spot, as in Quake III, or to the middle of the toy, which lets long toys get away.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 360, TAU = Math.PI * 2;
  const FUSE = 1.5, GONE = 0.35, FIRST = 1.33; // seconds between two bangs, and how long the bomb is away after one
  const INK = '#3a2a3f', HIT = '#e8433f', WRONG = '#b0578f';

  // A stick with thickness runs from -half to half along its own x. A box has half sizes w and h.
  const TOYS = [
    { kind: 'stick', x: 178, y: 92, angle: 0.09, half: 118, r: 25, paint: croc },
    { kind: 'stick', x: 492, y: 82, angle: 0.24, half: 96, r: 9, paint: pencil },
    { kind: 'box', x: 492, y: 258, angle: -0.26, w: 76, h: 37, paint: bus },
    { kind: 'circle', x: 150, y: 262, angle: 0, r: 46, paint: drum },
  ];
  const STOPS = [[352, 132], [388, 226], [256, 232], [36, 168], [300, 160], [604, 178]];

  // The nearest spot of a toy, and how far it is. 0 inside the toy.
  function closest(toy, p, stop) {
    const c = Math.cos(toy.angle), s = Math.sin(toy.angle), dx = p.x - toy.x, dy = p.y - toy.y;
    const x = dx * c + dy * s, y = dy * c - dx * s; // the toy's own axes
    let qx = 0, qy = 0;
    if (toy.kind === 'box') { qx = stop ? clamp(x, -toy.w, toy.w) : x; qy = stop ? clamp(y, -toy.h, toy.h) : y; }
    else {
      if (toy.kind === 'stick') { const len = toy.half * 2; let t = ((x + toy.half) * len) / (len * len); if (stop) t = clamp(t, 0, 1); qx = -toy.half + len * t; }
      const ox = x - qx, oy = y - qy, far = Math.hypot(ox, oy), k = far > toy.r ? toy.r / far : 1;
      qx += ox * k; qy += oy * k;
    }
    return { x: toy.x + qx * c - qy * s, y: toy.y + qx * s + qy * c, d: Math.hypot(x - qx, y - qy) };
  }
  const damage = (d, reach) => Math.round(100 * Math.max(0, 1 - d / reach));

  const oval = (c, x, y, rx, ry, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, TAU); c.fillStyle = fill; c.fill(); };
  const round = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  function eye(c, x, y, r, dizzy) {
    oval(c, x, y, r, r, '#fff');
    if (!dizzy) return oval(c, x + r * 0.25, y, r * 0.55, r * 0.55, INK);
    c.strokeStyle = INK; c.lineWidth = 2; c.beginPath();
    c.moveTo(x - r * 0.5, y - r * 0.5); c.lineTo(x + r * 0.5, y + r * 0.5); c.moveTo(x + r * 0.5, y - r * 0.5); c.lineTo(x - r * 0.5, y + r * 0.5); c.stroke();
  }

  function croc(c, toy, hurt, flat) {
    const { half, r } = toy, body = flat || '#63b56a';
    for (const [x, y] of [[-46, -1], [-46, 1], [34, -1], [34, 1]]) oval(c, x, y * 25, 15, 11, flat || '#4f9f5b', y * 0.5);
    round(c, -half - r, -r, half * 2 + r * 2, r * 2, r, body);
    if (flat) return;
    round(c, -half - r + 5, -r + 4, half * 2 + r * 2 - 10, 15, 8, '#85cf83');
    for (let k = 0; k < 8; k++) { c.fillStyle = '#3f8a51'; c.beginPath(); c.moveTo(-122 + k * 23, 8); c.lineTo(-112 + k * 23, -9); c.lineTo(-102 + k * 23, 8); c.fill(); }
    c.strokeStyle = '#3f8a51'; c.lineWidth = 2; c.beginPath(); c.moveTo(84, 11); c.quadraticCurveTo(112, 17, 136, 8); c.stroke();
    eye(c, 80, -13, 8, hurt); eye(c, 80, 12, 8, hurt);
    oval(c, 133, -5, 2.5, 2.5, '#3f8a51'); oval(c, 133, 4, 2.5, 2.5, '#3f8a51');
  }
  function pencil(c, toy, hurt, flat) {
    const { half, r } = toy;
    if (flat) return round(c, -half - r, -r, half * 2 + r * 2, r * 2, r, flat);
    round(c, -half - r, -r, 26, r * 2, 7, '#f08aa0'); c.fillStyle = '#c9ced6'; c.fillRect(-half + 9, -r, 12, r * 2);
    c.fillStyle = '#ffb52e'; c.fillRect(-half + 21, -r, half * 2 - 42, r * 2);
    c.fillStyle = '#ffd169'; c.fillRect(-half + 21, -r, half * 2 - 42, 6); c.fillStyle = '#e3911b'; c.fillRect(-half + 21, r - 5, half * 2 - 42, 5);
    c.fillStyle = '#f5d9ae'; c.beginPath(); c.moveTo(half - 21, -r); c.lineTo(half + r, 0); c.lineTo(half - 21, r); c.fill();
    c.fillStyle = INK; c.beginPath(); c.moveTo(half - 2, -3.5); c.lineTo(half + r, 0); c.lineTo(half - 2, 3.5); c.fill();
  }
  function bus(c, toy, hurt, flat) {
    const { w, h } = toy;
    for (const x of [-46, 46]) for (const y of [-h, h]) round(c, x - 13, y - 5, 26, 10, 4, flat || INK);
    round(c, -w, -h, w * 2, h * 2, 11, flat || '#e9584e');
    if (flat) return;
    round(c, -w + 5, -h + 4, w * 2 - 10, h * 2 - 14, 8, '#f87e6b');
    round(c, w - 31, -h + 9, 18, h * 2 - 24, 5, '#bfe9f2');
    for (const x of [-60, -32, -4]) round(c, x, -h + 11, 20, h * 2 - 28, 5, '#ffd9b8');
    oval(c, w - 4, -h + 13, 4, 6, '#fff3b0'); oval(c, w - 4, h - 13, 4, 6, '#fff3b0');
    eye(c, w - 22, -11, 6.5, hurt); eye(c, w - 22, 8, 6.5, hurt);
  }
  function drum(c, toy, hurt, flat) {
    const { r } = toy;
    oval(c, 0, 0, r, r, flat || '#3f7fbf');
    if (flat) return;
    for (let k = 0; k < 10; k++) oval(c, Math.cos(k / 10 * TAU) * (r - 5), Math.sin(k / 10 * TAU) * (r - 5), 3, 3, '#ffd169');
    oval(c, 0, 0, r - 10, r - 10, '#fdf0dc'); oval(c, -5, -6, r - 20, r - 21, '#fffaf0');
    eye(c, -12, -5, 7.5, hurt); eye(c, 12, -5, 7.5, hurt);
    c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); if (hurt) c.arc(0, 16, 6, 0, TAU); else c.arc(0, 6, 9, 0.3, Math.PI - 0.3); c.stroke();
  }

  let floor;
  function paintFloor() {
    floor = document.createElement('canvas'); floor.width = W * 2; floor.height = H * 2;
    const c = floor.getContext('2d'), random = U.rng(4); c.scale(2, 2);
    c.fillStyle = '#d9a872'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 40) for (let x = -random() * 160; x < W; x += 170) {
      c.fillStyle = ['#e0b27d', '#d9a872', '#e6bb88', '#d3a06a'][Math.floor(random() * 4)]; c.fillRect(x, y, 168.5, 38.5);
      c.strokeStyle = '#b97f4a33'; c.lineWidth = 1;
      for (let k = 0; k < 3; k++) { const at = y + 8 + k * 11 + random() * 4; c.beginPath(); c.moveTo(x + 8, at); c.bezierCurveTo(x + 50, at - 4, x + 110, at + 4, x + 160, at); c.stroke(); }
    }
    oval(c, 322, 186, 236, 148, '#00000018'); // a rug
    oval(c, 322, 182, 234, 146, '#7fc4bd'); oval(c, 322, 182, 220, 134, '#f6ead2'); oval(c, 322, 182, 206, 122, '#9ad3c6'); oval(c, 322, 182, 150, 86, '#a9dccf');
    const light = c.createRadialGradient(220, 60, 60, 320, 180, 430); light.addColorStop(0, '#fff3d044'); light.addColorStop(1, '#4b234a44');
    c.fillStyle = light; c.fillRect(0, 0, W, H);
  }

  const PAPER = ['#ff5f57', '#ffd34d', '#42b8c9', '#ffffff', '#a86bd1', '#56c271'];
  function bang(S, P) {
    S.boom = { x: S.x, y: S.y, t: 0, reach: P.reach };
    for (let k = 0; k < 46; k++) { const a = S.random() * TAU, v = P.reach * (0.8 + S.random() * 3.4); S.paper.push({ x: S.x, y: S.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, spin: S.random() * 9, color: PAPER[k % 6] }); }
    TOYS.forEach((toy, i) => {
      const near = closest(toy, S, P.ends), mid = Math.hypot(S.x - toy.x, S.y - toy.y), o = S.toys[i];
      o.near = damage(near.d, P.reach); o.mid = damage(mid, P.reach); o.pin = near; o.t = 0;
      const got = P.to === 'Middle' ? o.mid : o.near, a = Math.atan2(toy.y - S.y, toy.x - S.x);
      o.got = got; if (!got) return;
      o.vx += Math.cos(a) * got * 5; o.vy += Math.sin(a) * got * 5;
      o.spin += clamp(((near.x - toy.x) * Math.sin(a) - (near.y - toy.y) * Math.cos(a)) * got * 0.0007, -5, 5);
    });
  }

  define('closest-point', {
    h: H,
    play: { controls: 'drag the bomb', tap: 'steer' },
    hint: 'Drag the bomb around the toys. The thread always ends at the nearest spot. Then measure to the middle, and put the bomb beside the nose of the crocodile.',
    params: [
      { k: 'to', label: 'Measure the blast to', type: 'select', options: ['Nearest spot', 'Middle'], v: 'Nearest spot' },
      { k: 'ends', label: 'Stop at ends and edges', type: 'bool', v: true },
      { k: 'reach', label: 'Blast reach', min: 40, max: 180, step: 10, v: 90, unit: 'px' },
    ],
    init: () => ({ t: 0, x: 300, y: 60, fuse: FIRST, step: 0, from: [300, 190], boom: null, paper: [], random: U.rng(8), toys: TOYS.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, t: 9, got: 0, near: 0, mid: 0, pin: null })) }),
    update(S, dt, P, I) {
      S.t += dt; S.fuse -= dt;
      if (I.auto) {
        const to = STOPS[S.step % STOPS.length], u = clamp(1 - (S.fuse - 0.45) / (FUSE - 0.45 - GONE), 0, 1), k = u * u * (3 - 2 * u);
        S.x = lerp(S.from[0], to[0], k); S.y = lerp(S.from[1], to[1], k) - Math.sin(u * Math.PI) * 10;
      } else if (I.mouse.down) { const k = 1 - Math.exp(-22 * dt); S.x += (clamp(I.mouse.x, 12, W - 12) - S.x) * k; S.y += (clamp(I.mouse.y, 12, H - 12) - S.y) * k; }
      if (S.fuse <= 0) { bang(S, P); S.fuse += FUSE; S.step++; S.from = [S.x, S.y]; }
      if (S.boom && (S.boom.t += dt) > 0.7) S.boom = null;
      for (const p of S.paper) { p.t += dt; const drag = Math.exp(-5 * dt); p.vx *= drag; p.vy *= drag; p.x += p.vx * dt; p.y += p.vy * dt; }
      S.paper = S.paper.filter((p) => p.t < 1.3);
      for (const o of S.toys) {
        o.t += dt;
        o.vx += (-210 * o.x - 17 * o.vx) * dt; o.vy += (-210 * o.y - 17 * o.vy) * dt; o.spin += (-190 * o.turn - 11 * o.spin) * dt;
        o.x += o.vx * dt; o.y += o.vy * dt; o.turn += o.spin * dt;
      }
    },
    draw(ctx, S, P) {
      if (!floor) paintFloor();
      ctx.drawImage(floor, 0, 0, W, H);
      const middle = P.to === 'Middle', here = FUSE - S.fuse > GONE || !S.step;
      const spots = TOYS.map((toy) => closest(toy, S, P.ends));
      const goal = (i) => (middle ? { x: TOYS[i].x, y: TOYS[i].y, d: Math.hypot(S.x - TOYS[i].x, S.y - TOYS[i].y) } : spots[i]);

      if (here) { U.circle(ctx, S.x, S.y, P.reach, '#ff8f3a2e'); ctx.lineWidth = 2; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -S.t * 16; U.circle(ctx, S.x, S.y, P.reach, null, '#ffffffcc'); ctx.setLineDash([]); }
      if (!P.ends) { // the line of a stick goes on forever
        ctx.strokeStyle = `${INK}77`; ctx.lineWidth = 2; ctx.setLineDash([4, 7]); ctx.beginPath();
        for (const toy of TOYS) if (toy.kind === 'stick') { const c = Math.cos(toy.angle) * 900, s = Math.sin(toy.angle) * 900; ctx.moveTo(toy.x - c, toy.y - s); ctx.lineTo(toy.x + c, toy.y + s); }
        ctx.stroke(); ctx.setLineDash([]);
      }

      TOYS.forEach((toy, i) => {
        const o = S.toys[i];
        for (const shade of ['#3a1e3b44', null]) {
          ctx.save(); ctx.translate(toy.x + o.x + (shade ? 5 : 0), toy.y + o.y + (shade ? 8 : 0)); ctx.rotate(toy.angle + o.turn);
          toy.paint(ctx, toy, o.got > 0 && o.t < 0.8, shade); ctx.restore();
        }
      });

      let first = 0; TOYS.forEach((_, i) => { if (goal(i).d < goal(first).d) first = i; });
      if (here) TOYS.forEach((toy, i) => {
        const q = goal(i), hit = q.d < P.reach;
        ctx.strokeStyle = hit ? HIT : '#fffdf2'; ctx.lineWidth = i === first ? 4 : 2; ctx.globalAlpha = hit || i === first ? 1 : 0.65;
        const sag = clamp(q.d * 0.05, 0, 12);
        ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.quadraticCurveTo((S.x + q.x) / 2, (S.y + q.y) / 2 + sag, q.x, q.y); ctx.stroke(); ctx.globalAlpha = 1;
        U.circle(ctx, q.x + 1, q.y + 3, 7, '#3a1e3b55'); U.circle(ctx, q.x, q.y, i === first ? 8 : 6, hit ? HIT : '#fffdf2'); U.circle(ctx, q.x - 2, q.y - 2, 2.2, '#ffffffcc');
      });

      if (!here && S.boom) TOYS.forEach((toy, i) => { // the threads that counted stay until the next bomb
        const o = S.toys[i]; if (!o.got) return;
        const q = middle ? toy : o.pin;
        ctx.strokeStyle = HIT; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(S.boom.x, S.boom.y); ctx.lineTo(q.x, q.y); ctx.stroke(); U.circle(ctx, q.x, q.y, 8, HIT); U.circle(ctx, q.x - 2, q.y - 2, 2.2, '#ffffffcc');
      });
      if (S.boom) { const u = S.boom.t / 0.7, r = S.boom.reach * (1 - (1 - Math.min(1, u * 2.4)) ** 3); ctx.globalAlpha = (1 - u) * 0.85; U.circle(ctx, S.boom.x, S.boom.y, r, '#ffd34d77'); ctx.lineWidth = 7 * (1 - u) + 1; U.circle(ctx, S.boom.x, S.boom.y, r, null, '#fff7d6'); ctx.globalAlpha = 1; }
      for (const p of S.paper) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin + p.t * 6); ctx.globalAlpha = clamp((1.3 - p.t) * 2.5, 0, 1); ctx.fillStyle = p.color; ctx.fillRect(-4, -3 * Math.cos(p.t * 11 + p.spin), 8, 6 * Math.cos(p.t * 11 + p.spin)); ctx.restore(); }

      if (here) {
        const born = S.step ? clamp((FUSE - S.fuse - GONE) * 6, 0, 1) : 1, k = born * (1 + 0.07 * Math.sin(S.t * (S.fuse < 0.45 ? 40 : 12)) * (S.fuse < 0.45 ? 1.6 : 0.6));
        ctx.save(); ctx.translate(S.x, S.y); oval(ctx, 4, 9, 17 * k, 15 * k, '#3a1e3b55'); ctx.scale(k, k);
        ctx.strokeStyle = '#f5d9ae'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(8, -12); ctx.quadraticCurveTo(13, -25, 22, -22); ctx.stroke();
        for (let n = 0; n < 6; n++) { const a = n / 6 * TAU + S.t * 9, r = 5 + 4 * Math.abs(Math.sin(S.t * 23 + n * 2)); ctx.strokeStyle = n % 2 ? '#fff3b0' : '#ff8f3a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(22, -22); ctx.lineTo(22 + Math.cos(a) * r, -22 + Math.sin(a) * r); ctx.stroke(); }
        oval(ctx, 0, 0, 17, 17, '#2d2b4f'); oval(ctx, -3, -4, 12, 11, '#45437a'); oval(ctx, -7, -9, 4, 2.6, '#a7a4e0', -0.6);
        eye(ctx, -5, 1, 4.5); eye(ctx, 6, 1, 4.5); ctx.restore();
      }

      const number = (label, x, y, size, color) => { ctx.font = U.font(size, 800); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.28; ctx.strokeStyle = '#fffdf2'; ctx.strokeText(label, x, y); ctx.fillStyle = color; ctx.fillText(label, x, y); };
      TOYS.forEach((toy, i) => {
        const o = S.toys[i]; if (o.t > 1.05 || !(o.near || o.mid)) return;
        const pop = 1 + 0.5 * Math.max(0, 1 - o.t * 7), up = Math.min(1, o.t * 3) * 16;
        ctx.globalAlpha = clamp((1.05 - o.t) * 4, 0, 1);
        const x = clamp(o.pin.x, 30, W - 30), y = clamp(o.pin.y - 8, 52, H - 4);
        if (!middle) { number(`-${o.near}`, x, y - up, 28 * pop, HIT); if (o.mid < o.near) number(`middle: ${o.mid ? `-${o.mid}` : 'miss'}`, toy.x, toy.y + 5, 14, WRONG); }
        else { number(o.mid ? `-${o.mid}` : 'miss', toy.x, toy.y + 8 - up * 0.4, (o.mid ? 28 : 22) * pop, o.mid ? HIT : WRONG); }
        ctx.globalAlpha = 1;
      });
    },
  });
})();
