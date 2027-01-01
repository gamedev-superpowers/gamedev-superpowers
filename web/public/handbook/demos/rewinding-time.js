// A toy tower on a nursery table. A ball knocks it down and a strip of film brings it back.
// The physics only runs forward: going back reads recorded states, and every column of the film is the real size of one.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U, W = U.W, H = 430, TAU = Math.PI * 2;
  const FLOOR = 300, G = 900, DT = 1 / 60, WINDOW = 720;                       // px, px/s², s, ticks in the film (12 s)
  const FILM = { x: 20, y: 352, w: 600, h: 48 };
  const ALL = 6, SCALE = [32, 32, 1000, 8, 8, 512];                            // x, y, angle, and their speeds, each kept as a 16 bit whole number
  const INK = '#33243d';

  // ---- convex shapes that fall, turn, rub and stack (sequential impulses)
  const box = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const round = (r) => Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * r, Math.sin(i / 12 * TAU) * r]);
  function make(id, kind, x, y, w, h, color) {
    const poly = kind === 'ball' ? round(w / 2) : kind === 'roof' ? [[0, -h * 0.6], [w / 2, h * 0.4], [-w / 2, h * 0.4]] : box(w, h);
    const m = w * h * (kind === 'ball' ? 2.6 : 1), I = m * (w * w + h * h) / 12;
    return { id, kind, w, h, color, poly, im: 1 / m, ii: 1 / I, s: [x, y, 0, 0, 0, 0], v: poly.map(() => [0, 0]), far: Math.hypot(w, h) / 2 + 1, last: null };
  }
  const still = (x, y, w, h) => { const b = make(-1, 'wall', x, y, w, h); b.im = b.ii = 0; place(b); b.far = 1e4; return b; };
  function place(b) { const [x, y, a] = b.s, c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < b.poly.length; i++) { const [px, py] = b.poly[i]; b.v[i][0] = x + px * c - py * s; b.v[i][1] = y + px * s + py * c; } }
  const WALLS = [still(W / 2, FLOOR + 60, 2000, 120), still(-50, 0, 100, 2000), still(W + 50, 0, 100, 2000)];

  function widest(A, B) {
    let best = -1e9, edge = 0;
    for (let i = 0, n = A.v.length; i < n; i++) {
      const p = A.v[i], q = A.v[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l; let low = 1e9;
      for (const v of B.v) low = Math.min(low, (v[0] - p[0]) * nx + (v[1] - p[1]) * ny);
      if (low > best) { best = low; edge = i; }
    }
    return [best, edge];
  }
  function touch(A, B, out) {
    const reach = A.far + B.far; if (A.im && B.im && (Math.abs(A.s[0] - B.s[0]) > reach || Math.abs(A.s[1] - B.s[1]) > reach)) return;
    const [da, ea] = widest(A, B); if (da > 0) return; const [db, eb] = widest(B, A); if (db > 0) return;
    const flip = db > da + 0.1, R = flip ? B : A, O = flip ? A : B, e = flip ? eb : ea, n = R.v.length, p = R.v[e], q = R.v[(e + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, nx = ty, ny = -tx;
    let inc = 0, face = 1e9; for (let i = 0, m = O.v.length; i < m; i++) { const u = O.v[i], w = O.v[(i + 1) % m], k = Math.hypot(w[0] - u[0], w[1] - u[1]), d = ((w[1] - u[1]) * nx - (w[0] - u[0]) * ny) / k; if (d < face) { face = d; inc = i; } }
    let a = O.v[inc], b = O.v[(inc + 1) % O.v.length];
    const cut = (u, w, side) => { const du = side(u), dw = side(w); return du >= 0 ? u : dw <= 0 ? u : [u[0] + (w[0] - u[0]) * du / (du - dw), u[1] + (w[1] - u[1]) * du / (du - dw)]; };
    const from = (v) => (v[0] - p[0]) * tx + (v[1] - p[1]) * ty, to = (v) => l - from(v);
    const a1 = cut(cut(a, b, from), b, to), b1 = cut(cut(b, a, from), a, to);
    for (const [k, c] of [[0, a1], [1, b1]]) {
      const gap = (c[0] - p[0]) * nx + (c[1] - p[1]) * ny; if (gap > 0) continue; const s = flip ? -1 : 1;
      const ax = c[0] - A.s[0], ay = c[1] - A.s[1], bx = c[0] - B.s[0], by = c[1] - B.s[1], ux = nx * s, uy = ny * s, im = A.im + B.im;
      const an = ax * uy - ay * ux, bn = bx * uy - by * ux, at = ax * ux + ay * uy, bt = bx * ux + by * uy;
      out.push({ A, B, ax, ay, bx, by, nx: ux, ny: uy, gap, mn: 1 / (im + an * an * A.ii + bn * bn * B.ii), mt: 1 / (im + at * at * A.ii + bt * bt * B.ii), jn: 0, jt: 0, key: (A.id + 9) * 4096 + (B.id + 9) * 32 + k + (flip ? 2 : 0) });
    }
  }
  function push(c, jx, jy) { const a = c.A, b = c.B; a.s[3] -= jx * a.im; a.s[4] -= jy * a.im; a.s[5] -= (c.ax * jy - c.ay * jx) * a.ii; b.s[3] += jx * b.im; b.s[4] += jy * b.im; b.s[5] += (c.bx * jy - c.by * jx) * b.ii; }

  function simulate(S) {
    const list = S.bodies, hits = []; for (const b of list) place(b);
    for (let i = 0; i < list.length; i++) { for (const w of WALLS) touch(w, list[i], hits); for (let j = i + 1; j < list.length; j++) touch(list[i], list[j], hits); }
    // A quiet tower sleeps, so nothing in it changes, until a ball touches it.
    if (!S.awake && hits.some((c) => c.A.im && c.B.im && (c.A.kind === 'ball') !== (c.B.kind === 'ball'))) { S.awake = true; S.calm = 0; S.thud = 1; }
    const moves = (b) => b.im && (S.awake || b.kind === 'ball'), live = hits.filter((c) => moves(c.A) || moves(c.B));
    for (const b of list) if (moves(b)) b.s[4] += G * DT;
    for (const c of live) { const old = S.warm.get(c.key); if (old) { c.jn = old[0]; c.jt = old[1]; push(c, c.nx * c.jn - c.ny * c.jt, c.ny * c.jn + c.nx * c.jt); } }
    for (let n = 0; n < 12; n++) for (const c of live) {
      const a = c.A.s, b = c.B.s; let vx = b[3] - b[5] * c.by - a[3] + a[5] * c.ay, vy = b[4] + b[5] * c.bx - a[4] - a[5] * c.ax;
      const tx = -c.ny, ty = c.nx, jt = clamp(c.jt - (vx * tx + vy * ty) * c.mt, -0.55 * c.jn, 0.55 * c.jn), d = jt - c.jt; c.jt = jt; push(c, tx * d, ty * d);
      vx = b[3] - b[5] * c.by - a[3] + a[5] * c.ay; vy = b[4] + b[5] * c.bx - a[4] - a[5] * c.ax;
      const jn = Math.max(0, c.jn + (Math.max(0, -c.gap - 0.4) * 9 - (vx * c.nx + vy * c.ny)) * c.mn), e = jn - c.jn; c.jn = jn; push(c, c.nx * e, c.ny * e);
    }
    S.warm.clear(); for (const c of live) S.warm.set(c.key, [c.jn, c.jt]);
    let fastest = 0;
    for (const b of list) { if (!moves(b)) { b.s[3] = b.s[4] = b.s[5] = 0; continue; } b.s[5] *= 0.992; b.s[3] *= 0.999; if (b.kind === 'ball') { b.s[5] *= 0.985; } b.s[0] += b.s[3] * DT; b.s[1] += b.s[4] * DT; b.s[2] += b.s[5] * DT; if (b.kind !== 'ball') fastest = Math.max(fastest, Math.hypot(b.s[3], b.s[4]) + Math.abs(b.s[5]) * 14); }
    S.calm = fastest < 24 ? S.calm + 1 : 0;
    if (S.awake && S.calm > 10) { S.awake = false; for (const b of list) b.s[3] = b.s[4] = b.s[5] = 0; }
    // A ball lives for 4 seconds. Its death is recorded too, so going back brings it alive again.
    S.bodies = list.filter((b) => b.kind !== 'ball' || S.tick - b.born < 240);
  }

  // ---- the past
  const whole = (b) => b.s.map((v, i) => clamp(Math.round(v * SCALE[i]), -32768, 32767));
  const sizeOf = (n) => 4 + n * 2 * ALL;                                       // a 4 byte list of who is alive, then 12 bytes each
  function record(S, P) {
    const key = !P.changes || S.tick - S.keyAt >= P.every * 60 || S.keyAt < 0, now = new Map(); let bytes = 4;
    if (key) { S.keyAt = S.tick; S.key = now; }
    for (const b of S.bodies) {
      const full = whole(b), base = !key && S.key.get(b.id);
      if (!base) { now.set(b.id, full); bytes += 2 * ALL; continue; }
      const diff = []; let mask = 0; for (let i = 0; i < ALL; i++) if (full[i] !== base[i]) { mask |= 1 << i; diff.push(full[i]); }
      now.set(b.id, mask ? { mask, diff } : null); if (mask) bytes += 2 + 2 * diff.length;       // id, mask, the fields that changed
    }
    S.past.push({ tick: S.tick, key: S.keyAt, isKey: key, now, bytes, full: sizeOf(S.bodies.length), balls: S.bodies.filter((b) => b.kind === 'ball') }); S.bytes += bytes;
    // Drop the oldest key and everything that leans on it. The newest key always stays.
    while ((S.bytes > P.memory * 1000 || S.past.length > WINDOW) && S.past[0].key !== S.keyAt) { const old = S.past[0].key; let n = 0; while (S.past[n].key === old) S.bytes -= S.past[n++].bytes; S.past.splice(0, n); }
  }
  const first = (S) => S.past[0].tick, last = (S) => S.past[S.past.length - 1].tick;
  // Two reads at most: the key, then the changes. fn gets the id and its six numbers.
  function read(S, tick, fn) {
    const r = S.past[clamp(tick - first(S), 0, S.past.length - 1)], k = S.past[r.key - first(S)]; if (!k) return r;
    for (const [id, v] of r.now) { const s = Array.isArray(v) ? v.slice() : k.now.get(id).slice(); if (v && v.mask) { let n = 0; for (let i = 0; i < ALL; i++) if (v.mask & (1 << i)) s[i] = v.diff[n++]; } fn(id, s, r); }
    return r;
  }
  function seek(S, tick) {
    const next = []; const r = read(S, tick, (id, s, rec) => { const b = S.blocks[id] || rec.balls.find((o) => o.id === id); for (let i = 0; i < ALL; i++) b.s[i] = s[i] / SCALE[i]; place(b); next.push(b); });
    S.bodies = next; S.tick = r.tick;
  }
  function grab(S) { if (S.back) return; S.back = true; S.trail = new Map(); for (let t = first(S); t <= last(S); t += 4) read(S, t, (id, s) => { if (!S.trail.has(id)) S.trail.set(id, []); S.trail.get(id).push(s[0] / 32, s[1] / 32); }); }
  function letGo(S) {
    if (!S.back) return; S.back = false; S.warm.clear(); S.calm = 0; S.awake = S.bodies.some((b) => b.kind !== 'ball' && (b.s[3] || b.s[4] || b.s[5]));
    while (S.past.length > 1 && last(S) > S.tick) S.bytes -= S.past.pop().bytes;      // the old future is gone
    const end = S.past[S.past.length - 1]; S.keyAt = end.key; S.key = S.past[end.key - first(S)].now;
  }
  function tower(S) {
    const list = [], C = ['#e8574f', '#f4b73f', '#4fa9a0', '#5b83cf', '#ef8f5a']; let y = FLOOR;
    const row = (h, items) => { for (const [x, w, c, kind] of items) list.push(make(list.length, kind || 'block', 410 + x, y - h * (kind === 'roof' ? 0.4 : 0.5), w, h, C[c])); y -= h; };
    row(46, [[-58, 20, 0], [0, 20, 3], [58, 20, 0]]); row(14, [[0, 152, 1]]); row(40, [[-44, 20, 2], [0, 34, 4], [44, 20, 2]]); row(13, [[0, 122, 3]]); row(34, [[-26, 18, 1], [26, 18, 1]]); row(12, [[0, 84, 0]]); row(26, [[0, 30, 2]]); row(32, [[0, 54, 0, 'roof']]);
    S.blocks = list; S.bodies = [...list]; S.past = []; S.bytes = 0; S.keyAt = -1; S.key = null; S.awake = false; S.calm = 0; S.warm = new Map(); S.back = false; S.tick = 0; S.edge = 0;
  }
  function toss(S, x, y) {
    if (S.back || S.bodies.filter((b) => b.kind === 'ball').length > 3) return;
    const b = make(S.balls++, 'ball', 84, 236, 32, 32, ['#ff6f61', '#7f6be0', '#2fa58c'][S.balls % 3]), T = 0.5; b.born = S.tick; b.s[3] = clamp((x - 84) / T, -900, 1300); b.s[4] = clamp((y - 236) / T - G * T / 2, -1100, 500); b.s[5] = 6; place(b); S.bodies.push(b); S.swing = 1;
  }

  const tickX = (S, t) => FILM.x + FILM.w - (S.edge - t) / WINDOW * FILM.w, xTick = (S, x) => Math.round(S.edge - (FILM.x + FILM.w - x) / FILM.w * WINDOW);

  let room = null;
  function nursery() {
    if (room) return room; room = document.createElement('canvas'); room.width = W * 2; room.height = H * 2; const g = room.getContext('2d'); g.scale(2, 2);
    const wall = g.createLinearGradient(0, 0, 0, FLOOR); wall.addColorStop(0, '#bfe0d6'); wall.addColorStop(1, '#f7eccb'); g.fillStyle = wall; g.fillRect(0, 0, W, FLOOR); g.fillStyle = 'rgba(255,255,255,0.2)'; for (let x = 0; x < W; x += 44) g.fillRect(x, 0, 22, FLOOR);
    g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(96, 26, 150, 142, 10); g.fill(); const sky = g.createLinearGradient(0, 34, 0, 160); sky.addColorStop(0, '#7cc4e0'); sky.addColorStop(1, '#d9f0e4'); g.fillStyle = sky; g.fillRect(105, 35, 132, 124); g.fillStyle = '#fff'; for (const [x, y, r] of [[140, 84, 13], [156, 78, 16], [174, 86, 12]]) U.circle(g, x, y, r, '#fff'); g.save(); g.beginPath(); g.rect(105, 35, 132, 124); g.clip(); g.fillStyle = '#8cc59a'; g.beginPath(); g.ellipse(150, 172, 110, 44, 0, 0, TAU); g.fill(); g.restore(); g.fillStyle = '#fffaf0'; g.fillRect(168, 35, 6, 124); g.fillRect(105, 94, 132, 6); g.fillStyle = '#e3d2ae'; g.fillRect(90, 166, 162, 8);
    g.fillStyle = 'rgba(255,246,200,0.34)'; g.beginPath(); g.moveTo(190, 174); g.lineTo(250, 174); g.lineTo(560, FLOOR); g.lineTo(330, FLOOR); g.fill();
    const wood = g.createLinearGradient(0, FLOOR, 0, H); wood.addColorStop(0, '#d99a5f'); wood.addColorStop(0.1, '#c38049'); wood.addColorStop(1, '#8a5233'); g.fillStyle = wood; g.fillRect(0, FLOOR, W, H - FLOOR); g.fillStyle = '#f0bd84'; g.fillRect(0, FLOOR, W, 4);
    g.strokeStyle = 'rgba(80,36,20,0.2)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, FLOOR + 14 + i * 13); g.bezierCurveTo(200, FLOOR + 6 + i * 14, 430, FLOOR + 24 + i * 12, W, FLOOR + 12 + i * 13); g.stroke(); }
    return room;
  }
  function toy(ctx, b) {
    const [x, y, a] = b.s; ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (b.kind === 'ball') { const r = b.w / 2, s = ctx.createRadialGradient(-5, -6, 2, 0, 0, r + 2); U.circle(ctx, 0, 0, r, b.color); ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.ellipse(0, 0, r, 4.5, 0, 0, TAU); ctx.fill(); ctx.rotate(-a); s.addColorStop(0, 'rgba(255,255,255,0.55)'); s.addColorStop(0.5, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(50,10,50,0.35)'); U.circle(ctx, 0, 0, r, s); ctx.restore(); return; }
    ctx.lineJoin = 'round'; ctx.beginPath(); b.poly.forEach(([px, py], i) => (i ? ctx.lineTo(px * 0.97, py * 0.97) : ctx.moveTo(px * 0.97, py * 0.97))); ctx.closePath(); ctx.fillStyle = b.color; ctx.fill(); ctx.strokeStyle = 'rgba(51,20,50,0.42)'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(-b.w / 2, -b.h * 0.6, b.w, 5); ctx.fillStyle = 'rgba(60,15,50,0.18)'; ctx.fillRect(-b.w / 2, b.h * 0.4 - 1, b.w, b.h); ctx.fillRect(b.w / 2 - 4, -b.h, 4, b.h * 2);
    if (b.h > 24 && b.kind === 'block' && b.w > 28) U.circle(ctx, 0, 0, 8, 'rgba(255,250,235,0.75)'); ctx.restore();
  }

  define('rewinding-time', {
    h: H,
    hint: 'Tap the room to throw a ball. Then drag the film to the left and let go to play on from there. Turn off the changes: the same memory now reaches back only a few seconds.',
    tip: 'Tap to throw, drag the film back',
    params: [
      { k: 'changes', label: 'Store only changes', type: 'bool', v: true },
      { k: 'memory', label: 'Memory for the past', min: 10, max: 80, step: 5, v: 40, unit: 'KB' },
      { k: 'every', label: 'Full copy every', min: 0.5, max: 4, step: 0.5, v: 1, unit: 's' },
    ],
    init: (P) => { const S = { t: 0, rest: 0, balls: 100, swing: 0, thud: 0, drag: false, throws: 0, wait: 1.6, mode: P.changes }; tower(S); record(S, P); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.swing = Math.max(0, S.swing - dt * 3.5); S.thud = Math.max(0, S.thud - dt * 4);
      const m = I.mouse, keys = I.keys.has('ArrowLeft') || I.keys.has('KeyR');
      if (S.mode !== P.changes) { S.mode = P.changes; S.mine = S.drag = S.short = false; S.hold = 0; tower(S); record(S, P); S.wait = 1; S.auto = null; }
      if (m.clicked) { S.mine = true; if (m.y > FLOOR + 14) S.drag = true; else { if (S.back) letGo(S); toss(S, m.x, m.y); } }
      if (S.drag) { grab(S); seek(S, clamp(xTick(S, m.x), first(S), last(S))); if (!m.down) { S.drag = false; letGo(S); } }
      else if (keys) { S.mine = true; grab(S); seek(S, Math.max(first(S), S.tick - 2)); } else if (S.mine && S.back) letGo(S);
      if (I.pressed.has('Space')) { S.mine = true; toss(S, 400, 190); }
      // Left alone: throw, let it fall and settle, rewind as far as the memory goes, and throw again somewhere else.
      if (!S.mine) {
        if (S.back) { const to = Math.max(first(S), S.thrown - 24); S.hold = S.tick <= to ? (S.hold || 0) + dt : 0; if (S.tick > to) seek(S, Math.max(to, S.tick - 2)); else if (S.hold > 0.7) { S.short = S.tick > S.thrown; letGo(S); S.wait = S.short ? 2.5 : 0.5; S.auto = null; S.hold = 0; } }
        else if (S.auto == null) { S.wait -= dt; if (S.wait <= 0) { if (S.short) { tower(S); record(S, P); S.short = false; S.wait = 1; } else { S.thrown = S.tick; toss(S, 400, [196, 120, 262][S.throws++ % 3]); S.auto = 4.6; } } }
        else { S.auto -= dt; if (S.auto <= 0) grab(S); }
      }
      if (!S.back) { S.rest = Math.min(S.rest + dt, 0.05); while (S.rest >= DT) { S.rest -= DT; S.tick++; simulate(S); record(S, P); } }
      S.edge = Math.abs(S.edge - last(S)) < 3 ? last(S) : S.drag ? S.edge : lerp(S.edge, last(S), 1 - Math.exp(-dt * 9));
      S.tint = lerp(S.tint || 0, S.back ? 1 : 0, 1 - Math.exp(-dt * 12));
    },
    draw(ctx, S, P) {
      ctx.drawImage(nursery(), 0, 0, W, H);
      const q = S.tint || 0; if (q > 0.01) { ctx.fillStyle = `rgba(88,58,168,${0.34 * q})`; ctx.fillRect(0, 0, W, FLOOR); }
      if (S.back && S.trail) { ctx.lineJoin = 'round'; for (const [id, p] of S.trail) { ctx.strokeStyle = id >= 100 ? 'rgba(255,255,255,0.75)' : 'rgba(255,236,190,0.3)'; ctx.lineWidth = id >= 100 ? 3 : 1.6; ctx.setLineDash(id >= 100 ? [2, 7] : []); ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke(); } ctx.setLineDash([]); }
      ctx.fillStyle = 'rgba(80,35,25,0.28)'; for (const b of S.bodies) { const high = clamp((FLOOR - b.s[1]) / 260, 0, 1), r = b.w * 0.55 * (1 - high * 0.5); ctx.globalAlpha = 1 - high; ctx.beginPath(); ctx.ellipse(b.s[0] + 6, FLOOR + 5, r, 4, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
      U.hero(ctx, 56, FLOOR + 2, { h: 66, color: '#ffb35c', face: 1, lean: S.swing * 0.35 - q * 0.15 });
      for (const b of S.bodies) toy(ctx, b);
      if (q > 0.05) { ctx.globalAlpha = q; ctx.fillStyle = '#fff'; for (let k = 0; k < 2; k++) { const x = 566 + k * 26 - (S.t * 2 % 1) * 5; ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x + 24, 25); ctx.lineTo(x + 24, 55); ctx.fill(); } ctx.globalAlpha = 1; }

      // the film: one column for every few ticks, as tall as the bytes it took
      const F = FILM, reach = (S.past.length - 1) / 60; ctx.fillStyle = 'rgba(60,20,20,0.35)'; ctx.beginPath(); ctx.roundRect(F.x - 12, F.y - 9, F.w + 24, F.h + 24, 8); ctx.fill(); ctx.fillStyle = '#2b2032'; ctx.beginPath(); ctx.roundRect(F.x - 12, F.y - 13, F.w + 24, F.h + 26, 8); ctx.fill();
      ctx.fillStyle = '#f7ecd6'; for (let x = F.x - 4; x < F.x + F.w; x += 16) { ctx.fillRect(x, F.y - 9, 8, 5); ctx.fillRect(x, F.y + F.h + 4, 8, 5); }
      ctx.fillStyle = '#3f3148'; ctx.fillRect(F.x, F.y, F.w, F.h); ctx.save(); ctx.beginPath(); ctx.rect(F.x, F.y, F.w, F.h); ctx.clip();
      const x0 = tickX(S, first(S)), x1 = tickX(S, last(S)), tall = F.h - 4; ctx.fillStyle = '#766089'; ctx.fillRect(x0, F.y + 4, x1 - x0 + 1, tall);
      const STEP = 5; for (let i = 0; i < S.past.length; i += STEP) { let sum = 0, n = 0, key = false; for (let j = i; j < Math.min(i + STEP, S.past.length); j++) { const r = S.past[j]; sum += r.bytes / r.full; key ||= r.isKey && P.changes; n++; } const r = S.past[i], h = Math.max(2, clamp(key ? 1 : sum / n, 0, 1) * tall); ctx.fillStyle = key ? '#ffe08a' : r.tick > S.tick ? '#a88fc4' : P.changes ? '#58cdb9' : '#ff8d78'; ctx.fillRect(tickX(S, r.tick), F.y + F.h - h, key ? 2.6 : 3.6, h); }
      ctx.restore();
      const px = clamp(tickX(S, S.tick), F.x, F.x + F.w); ctx.fillStyle = '#fff'; ctx.fillRect(px - 1.5, F.y - 12, 3, F.h + 24); U.circle(ctx, px, F.y + F.h / 2, 15, 'rgba(40,15,40,0.35)'); U.circle(ctx, px, F.y + F.h / 2 - 2, 14, '#fff8ea'); ctx.fillStyle = INK; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(px + s * 9, F.y + F.h / 2 - 2); ctx.lineTo(px + s * 3, F.y + F.h / 2 - 7); ctx.lineTo(px + s * 3, F.y + F.h / 2 + 3); ctx.fill(); }
      U.text(ctx, `${Math.round(S.bytes / 1000)} of ${P.memory} KB reach back ${reach.toFixed(1)} s`, 14, FLOOR + 27, '#fff3dc', 14);
      if (!U.phone) U.text(ctx, P.changes ? 'yellow: full copy' : 'every frame in full', W - 14, FLOOR + 27, P.changes ? '#ffe9ae' : '#ffc9b8', 12.5, 'right');
    },
  });
})();
