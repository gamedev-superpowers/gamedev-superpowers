// You are shut in a locker and something walks outside. Its noises come from where it really is, so listening pays, and a
// hidden gauge calls it off before you are worn out. Plain view and noises without a source each break the wait.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 400, SCENE = 322, FLOOR = 282;
  const PACE = 3;                 // the gauge rates of the lesson, sped up
  const METER = 52;               // canvas px a meter takes right outside the door
  const FAR = 24, VIEW = 5.5;     // meters
  const LOOK = 2.2;               // seconds of open door it takes to slip out
  const HIST = 170;
  const LEAF = { x: 52, y: 8, w: 536, h: 314 };

  const sheet = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); paint(g); return c; };
  let hall, leaf;

  function paintHall(g) {
    const wall = g.createLinearGradient(0, 0, 0, FLOOR - 26);
    wall.addColorStop(0, '#1d3a3a'); wall.addColorStop(0.5, '#3f6c62'); wall.addColorStop(1, '#22423f');
    g.fillStyle = wall; g.fillRect(0, 0, W, SCENE);
    for (let row = 0; row < 7; row++) for (let col = -1; col < 15; col++) {
      const x = col * 46 + (row % 2) * 23, y = 92 + row * 24;
      g.fillStyle = `rgba(${U.hash(col, row, 4) > 0.5 ? '210,255,230' : '0,20,24'},${0.03 + 0.07 * U.hash(col, row, 2)})`;
      g.fillRect(x + 1, y + 1, 44, 22);
      g.fillStyle = 'rgba(0,16,18,0.45)'; g.fillRect(x, y + 23, 46, 1); g.fillRect(x + 45, y, 1, 24);
    }
    for (const [y, r] of [[40, 9], [62, 6]]) {
      const pipe = g.createLinearGradient(0, y - r, 0, y + r);
      pipe.addColorStop(0, '#6d8f84'); pipe.addColorStop(0.35, '#3d5d57'); pipe.addColorStop(1, '#0d1c1e');
      g.fillStyle = pipe; g.fillRect(0, y - r, W, r * 2);
      g.fillStyle = '#16292b'; for (let x = 70; x < W; x += 150) g.fillRect(x, y - r - 2, 10, r * 2 + 4);
    }
    g.fillStyle = '#0a1517'; g.fillRect(270, 8, 100, 24);
    g.fillStyle = '#55766e'; for (let x = 274; x < 368; x += 9) g.fillRect(x, 10, 4, 20);
    // the way out
    g.fillStyle = '#10201f'; g.fillRect(448, 108, 92, 150);
    const way = g.createLinearGradient(452, 0, 536, 0); way.addColorStop(0, '#2c5148'); way.addColorStop(1, '#47776a');
    g.fillStyle = way; g.fillRect(454, 114, 80, 144);
    g.fillStyle = '#9ff5c0'; g.fillRect(470, 88, 48, 15);
    g.fillStyle = '#0c2a1d'; g.font = U.font(11.5, 700); g.textAlign = 'center'; g.fillText('EXIT', 494, 99.5);
    g.fillStyle = '#c8d9c4'; g.fillRect(460, 186, 12, 4);
    const green = g.createRadialGradient(494, 96, 4, 494, 96, 110); green.addColorStop(0, '#7dffb055'); green.addColorStop(1, '#7dffb000');
    g.fillStyle = green; g.fillRect(380, 0, 230, 210);
    const ground = g.createLinearGradient(0, 258, 0, SCENE); ground.addColorStop(0, '#0d1b1d'); ground.addColorStop(0.25, '#2d4a47'); ground.addColorStop(1, '#101c1f');
    g.fillStyle = ground; g.fillRect(0, 258, W, SCENE - 258);
    const shine = g.createRadialGradient(250, 290, 5, 250, 290, 190); shine.addColorStop(0, '#d9ffe04a'); shine.addColorStop(1, '#d9ffe000');
    g.fillStyle = shine; g.fillRect(0, 258, W, 64);
    const lamp = g.createRadialGradient(250, 60, 8, 250, 110, 300); lamp.addColorStop(0, '#f2ffdcb0'); lamp.addColorStop(0.3, '#cdf5cf45'); lamp.addColorStop(1, '#cdf5cf00');
    g.fillStyle = lamp; g.fillRect(0, 0, W, SCENE);
    g.fillStyle = '#f6ffe2'; g.fillRect(190, 72, 120, 6);
  }

  function paintLeaf(g) {
    const { w, h } = LEAF;
    const metal = g.createLinearGradient(0, 0, w, h);
    metal.addColorStop(0, '#2a2733'); metal.addColorStop(0.5, '#1d1b25'); metal.addColorStop(1, '#121119');
    g.fillStyle = metal; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 240; k++) { g.fillStyle = `rgba(${k % 3 ? '0,0,0' : '170,150,190'},${0.05 + 0.1 * U.hash(k, 1)})`; g.fillRect(U.hash(k, 2) * w, U.hash(k, 3) * h, 1 + U.hash(k, 4) * 26, 1); }
    g.strokeStyle = '#3b3747'; g.lineWidth = 3; g.strokeRect(14, 12, w - 28, h - 24);
    for (let k = 0; k < 7; k++) {
      const y = 46 + k * 27;
      g.fillStyle = '#08070c'; g.fillRect(56, y - 5, w - 112, 26);
      g.clearRect(60, y, w - 120, 16);
      g.fillStyle = '#b9dcc2'; g.fillRect(60, y + 16, w - 120, 1.5);
      g.fillStyle = 'rgba(160,215,180,0.16)'; g.fillRect(56, y + 18, w - 112, 5);
    }
    g.fillStyle = '#4b4658'; for (const [x, y] of [[26, 24], [w - 26, 24], [26, h - 24], [w - 26, h - 24]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    g.fillStyle = '#6a6279'; g.fillRect(w - 44, 250, 12, 34); g.fillStyle = '#9b92ab'; g.fillRect(w - 44, 250, 3, 34);
  }

  const limb = (g, points, width) => { g.lineWidth = width; g.beginPath(); points.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

  // Feet at (x, y). step = stride phase in radians, lit = it stands in full light and every detail shows.
  function monster(g, x, y, h, step, face, { lit = false, ghost = false, t = 0 } = {}) {
    g.save(); g.translate(x, y); g.scale(face * h / 200, h / 200);
    const skin = ghost ? '#ff5a4e' : lit ? '#8d7f96' : '#07060b', dark = ghost ? '#ff5a4e' : lit ? '#5f5369' : '#07060b';
    g.lineCap = g.lineJoin = 'round';
    const leg = (p, color) => { const s = Math.sin(p), lift = Math.max(0, Math.cos(p)) * 16; g.strokeStyle = color; limb(g, [[0, -98], [12 + s * 20, -54 - lift * 0.5], [s * 32, -3 - lift], [s * 32 + 15, -2 - lift]], 9); };
    const arm = (p, color) => { const s = Math.sin(p); g.strokeStyle = color; limb(g, [[14, -156], [s * 15 - 8, -108], [s * 24 + 14, -58]], 7); for (const f of [-7, 0, 7]) limb(g, [[s * 24 + 14, -58], [s * 24 + 16 + f, -36]], 2.6); };
    leg(step + Math.PI, dark); arm(step, dark);
    g.fillStyle = skin; g.beginPath(); g.moveTo(-10, -94); g.quadraticCurveTo(-32, -150, 6, -170); g.quadraticCurveTo(34, -168, 24, -136); g.quadraticCurveTo(12, -116, 12, -94); g.fill();
    if (lit) { g.strokeStyle = '#4d4358'; for (let k = 0; k < 4; k++) limb(g, [[2, -144 + k * 11], [20 - k * 2, -142 + k * 11]], 2); }
    leg(step, skin); arm(step + Math.PI, skin);
    const nod = Math.sin(t * 1.7) * 3;
    g.fillStyle = skin; g.beginPath(); g.ellipse(34, -174 + nod, 24, 16, 0.3, 0, 7); g.fill();
    if (!ghost) {
      g.fillStyle = lit ? '#f6f0d8' : '#ffdf9a'; g.beginPath(); g.ellipse(38, -179 + nod, 4.5, 3.4, 0, 0, 7); g.ellipse(51, -174 + nod, 3.4, 3, 0, 0, 7); g.fill();
      if (lit) { g.strokeStyle = '#2b2233'; limb(g, [[32, -164 + nod], [42, -161 + nod], [54, -165 + nod]], 2); }
    }
    g.restore();
  }

  const heading = (S) => (S.goal > S.x ? 1 : -1);

  define('horror-and-dread', {
    h: H,
    hint: 'Hold to open the door and slip out while the thing is far away. The rings show where a noise came from. Then pick random noises and try to trust them, or turn off the breaks and watch the gauge.',
    play: { controls: 'hold Space or press to open the door', tap: 'Space' },
    fidelity: 'model',
    modelNote: 'The gauge uses the rates from the lesson, three times as fast. It measures how close the monster is, not what you feel.',
    params: [
      { k: 'kind', label: 'The monster', type: 'select', options: ['Heard first', 'In plain view', 'Random noises'], v: 'Heard first' },
      { k: 'breaks', label: 'Send it away at the peak', type: 'bool', v: true },
      { k: 'xray', label: 'Show where it is', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, x: -9, goal: 3, rest: 0, wait: 0, stride: 0, pressure: 0.35, rings: [], hist: new Float32Array(HIST), marks: new Uint8Array(HIST), n: 0, tick: 0,
      door: 0, clear: 0, lunge: 0, spotted: 0, out: 0, caught: 0, won: 0, shake: 0, noise: 1, heard: 9, quiet: 0, rnd: U.rng(7) }),

    update(S, dt, P, I) {
      S.t += dt;
      const open = P.kind === 'In plain view', random = P.kind === 'Random noises';
      const near = Math.abs(S.x) < 12, seen = Math.abs(S.x) < VIEW;
      if (S.kind !== P.kind) { if (S.kind) { S.rest = S.lunge = 0; S.x = U.clamp(S.x, -8, 8); S.goal = 0; S.pressure = Math.min(S.pressure, 0.5); } S.kind = P.kind; }
      if (!P.breaks && S.rest > 0) { S.rest = 0; S.goal = 0; }
      let rate = 0;
      if (near) rate += 0.03; if (seen) rate += 0.05; if (!near && !seen) rate -= 0.05;
      S.pressure = U.clamp(S.pressure + rate * PACE * dt, 0, 1);

      let mark = 0;
      if (S.lunge > 0) {
        S.lunge += dt;
        if (S.lunge > 1.1) { S.lunge = 0; S.caught++; S.door = 0; S.clear = 0; S.rest = 20 / PACE; S.goal = FAR * (S.x < 0 ? -1 : 1); S.x = S.goal * 0.45; }
      } else if (S.rest > 0) {
        if (Math.abs(S.x) > FAR - 1) S.rest -= dt;
        if (S.rest <= 0) S.goal = -Math.sign(S.x) * 2;
      } else if (P.breaks && S.pressure >= 1) {
        S.rest = 40 / PACE / 3; S.goal = FAR * (S.rnd() < 0.5 ? -1 : 1); mark = 1;
      } else if (Math.abs(S.goal - S.x) < 0.2 && (S.wait -= dt) < 0) {
        S.goal = open ? (S.x < 0 ? 2.5 : -2.5) : (S.rnd() * 2 - 1) * 10;
        S.wait = open ? 1.2 : 0.4 + S.rnd() * 1.2;
      }

      const before = S.stride, away = S.goal - S.x, speed = Math.abs(S.goal) > 15 || Math.abs(S.x) > 12 ? 8 : open ? 2 : 3.6;
      if (!S.lunge && Math.abs(away) > 0.1) { const go = Math.sign(away) * Math.min(Math.abs(away), speed * dt); S.x += go; S.stride += Math.abs(go) * 1.9; }
      const noise = (x) => { const loud = 1 / (1 + Math.abs(x) / 7); S.rings.push({ x, age: 0, loud }); S.shake = Math.max(S.shake, loud > 0.5 ? loud : 0); S.heard = Math.abs(x); S.quiet = 0; };
      S.quiet += dt;
      if (random) { if ((S.noise -= dt) < 0) { S.noise = 0.3 + S.rnd() * 1.1; noise((S.rnd() * 2 - 1) * 22); } }
      else if (Math.floor(S.stride / Math.PI) !== Math.floor(before / Math.PI)) noise(S.x);
      for (const r of S.rings) r.age += dt;
      while (S.rings.length && S.rings[0].age > 1.3) S.rings.shift();
      S.shake = Math.max(0, S.shake - dt * 4);

      const hold = I.auto ? (S.door > 0.1 ? !(S.heard < 7 && S.quiet < 0.4) : S.heard > 12 && S.t > 2) : I.mouse.down || I.keys.has('Space');
      if (S.won > 0) { S.won -= dt; if (S.won <= 0) { S.door = 0; S.clear = 0; } }
      else if (!S.lunge) {
        S.door = U.clamp(S.door + (hold ? 2.6 : -5) * dt, 0, 1);
        S.spotted = S.door > 0.5 && seen ? S.spotted + dt : 0;
        if (S.spotted > 0.3) { S.lunge = 0.001; S.spotted = 0; S.pressure = 1; }
        S.clear = S.door > 0.7 && !seen ? S.clear + dt : Math.max(0, S.clear - dt * 2);
        if (S.clear > LOOK) { S.out++; S.won = 1.2; S.clear = LOOK; }
      }

      if (mark) S.pending = 1;
      if ((S.tick += dt) > 0.08) { S.tick = 0; S.hist[S.n % HIST] = S.pressure; S.marks[S.n % HIST] = S.pending || 0; S.pending = 0; S.n++; }
    },

    draw(ctx, S, P) {
      hall ||= sheet(W, SCENE, paintHall); leaf ||= sheet(LEAF.w, LEAF.h, paintLeaf);
      const open = P.kind === 'In plain view', t = S.t;
      ctx.fillStyle = '#08070c'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, SCENE); ctx.clip();
      const jolt = Math.sin(t * 70) * S.shake * 2.5;
      ctx.drawImage(hall, 0, 0, W, SCENE);
      const flicker = open ? 0 : 0.2 + 0.28 * Math.max(0, U.noise1(t * 3.1, 2)) + (Math.abs(S.x) < 9 ? 0.16 * U.hash(Math.floor(t * 12), 1) : 0);
      ctx.fillStyle = `rgba(3,8,14,${flicker})`; ctx.fillRect(0, 0, W, SCENE);

      const mx = W / 2 + S.x * METER, face = heading(S);
      if (Math.abs(S.x) < 9 && !S.lunge) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(mx, FLOOR + 8, 54, 8, 0, 0, 7); ctx.fill();
        monster(ctx, mx, FLOOR + 8, 236, S.stride, face, { lit: open, t });
      }
      if (S.won > 0) { ctx.fillStyle = `rgba(125,255,176,${0.28 * Math.min(1, S.won)})`; ctx.fillRect(0, 0, W, SCENE); }

      // inside of the locker, then its door, which turns on the left edge
      ctx.fillStyle = '#0c0a11'; ctx.fillRect(0, 0, LEAF.x, SCENE); ctx.fillRect(W - LEAF.x, 0, LEAF.x, SCENE); ctx.fillRect(0, 0, W, LEAF.y);
      const swing = 1 - 0.86 * (1 - (1 - S.door) ** 2);
      const rim = ctx.createLinearGradient(W - LEAF.x - 2, 0, W, 0); rim.addColorStop(0, `rgba(150,205,175,${0.08 + 0.4 * S.door})`); rim.addColorStop(1, 'rgba(20,16,28,0)');
      ctx.fillStyle = rim; ctx.fillRect(W - LEAF.x, LEAF.y, LEAF.x, SCENE);
      ctx.drawImage(leaf, LEAF.x + jolt, LEAF.y + Math.abs(jolt) * 0.4, LEAF.w * swing, LEAF.h);
      if (S.door > 0.02) { ctx.fillStyle = '#8fb8a4'; ctx.fillRect(LEAF.x + LEAF.w * swing - 2, LEAF.y, 3, LEAF.h); }

      if (S.lunge) {
        const u = Math.min(1, S.lunge / 0.35), e = u * u, y = U.lerp(150, 158, e), s = U.lerp(0.25, 1.9, e), jx = W / 2 + Math.sin(t * 50) * 4 * u;
        ctx.save(); ctx.translate(jx, y); ctx.scale(s, s);
        ctx.fillStyle = '#07060b'; ctx.beginPath(); ctx.ellipse(0, 0, 118, 104, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffdf9a'; ctx.beginPath(); ctx.ellipse(-40, -30, 17, 12, 0.3, 0, 7); ctx.ellipse(40, -30, 17, 12, -0.3, 0, 7); ctx.fill();
        ctx.fillStyle = '#07060b'; ctx.beginPath(); ctx.arc(-38, -29, 4, 0, 7); ctx.arc(38, -29, 4, 0, 7); ctx.fill();
        ctx.fillStyle = '#7c1f2b'; ctx.beginPath(); ctx.ellipse(0, 36, 50, 14 + 18 * u, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#f4ead0'; for (let k = -4; k <= 4; k++) { const top = 36 - (14 + 18 * u) * Math.sqrt(1 - (k / 5) ** 2); ctx.beginPath(); ctx.moveTo(k * 10 - 5, top); ctx.lineTo(k * 10 + 5, top); ctx.lineTo(k * 10, top + 17); ctx.fill(); }
        ctx.restore();
      }

      // a noise, drawn where it came from, or at the edge on that side
      for (const r of S.rings) {
        const x = W / 2 + U.clamp(r.x * METER, -W / 2 + 14, W / 2 - 14), a = (1 - r.age / 1.3) * (0.25 + 0.75 * r.loud);
        for (let k = 0; k < 3; k++) { const q = r.age - k * 0.14; if (q < 0) continue; ctx.strokeStyle = `rgba(255,122,96,${a * (1 - k * 0.25)})`; ctx.lineWidth = 1 + 4 * r.loud; ctx.beginPath(); ctx.arc(x, FLOOR - 4, 10 + q * 150 * (0.25 + r.loud), 0, Math.PI * 2); ctx.stroke(); }
      }
      if (P.xray && !S.lunge) {
        const gx = U.clamp(mx, 40, W - 40);
        ctx.globalAlpha = 0.6; monster(ctx, gx, FLOOR + 8, Math.abs(S.x) > 5.5 ? 130 : 236, S.stride, face, { ghost: true, t }); ctx.globalAlpha = 1;
        U.tag(ctx, gx, 126, `${Math.round(Math.abs(S.x))} m`, C.accent);
      }
      if (S.clear > 0.05 && !S.lunge) {
        const u = Math.min(1, S.clear / LOOK);
        ctx.lineCap = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(6,20,16,0.8)'; ctx.beginPath(); ctx.arc(494, 156, 26, 0, 7); ctx.stroke();
        ctx.strokeStyle = C.good; ctx.beginPath(); ctx.arc(494, 156, 26, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); ctx.stroke(); ctx.lineCap = 'butt';
      }
      ctx.restore();

      // the hidden gauge over time
      ctx.fillStyle = '#0e0c14'; ctx.fillRect(0, SCENE, W, H - SCENE); ctx.fillStyle = '#2c2838'; ctx.fillRect(0, SCENE, W, 1);
      const x0 = 14, w = W - 28, top = SCENE + 28, base = H - 8, Y = (v) => base - v * (base - top), count = Math.min(S.n, HIST);
      ctx.strokeStyle = '#4a4459'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x0, top); ctx.lineTo(x0 + w, top); ctx.stroke(); ctx.setLineDash([]);
      if (count > 1) {
        const X = (k) => x0 + w - (count - 1 - k) * (w / (HIST - 1)), at = (k) => (S.n - count + k) % HIST;
        ctx.beginPath(); for (let k = 0; k < count; k++) ctx.lineTo(X(k), Y(S.hist[at(k)]));
        ctx.strokeStyle = S.pressure > 0.98 ? C.accent : '#ff9a78'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
        ctx.lineTo(X(count - 1), base); ctx.lineTo(X(0), base); ctx.fillStyle = 'rgba(255,110,90,0.16)'; ctx.fill();
        for (let k = 0; k < count; k++) if (S.marks[at(k)]) U.circle(ctx, X(k), top, 5, C.good);
      }
      U.text(ctx, U.phone ? 'Menace' : 'Hidden menace gauge', 14, SCENE + 18, C.ink, 12);
      const state = S.lunge ? 'Caught' : S.won > 0 ? 'You got out' : S.rest > 0 ? 'Sent away' : !P.breaks && S.pressure >= 1 ? 'No break' : '';
      U.text(ctx, state, W / 2, SCENE + 18, state === 'Caught' || state === 'No break' ? C.bad : C.good, 12, 'center');
      U.text(ctx, `Out ${S.out}   Caught ${S.caught}`, W - 14, SCENE + 18, C.ink, 12, 'right');
    },
  });
})();
