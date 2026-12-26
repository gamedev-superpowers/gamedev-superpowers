// Rigid-body solvers compared: one circus poster, three rings, and in every ring the same act with another solver under it.
// The five solvers are written from the published equations. Each gets the same number of passes over the constraints in a frame.
(() => {
  const { U, define } = window.Demo;
  const { clamp, lerp } = U;

  // ---------------------------------------------------------------- the physics: boxes in meters, y up
  const GRAVITY = -10, SLOP = 0.005, REACH = 0.05, FRICTION = 0.6, FRAME = 1 / 60;
  const box = (x, y, hw, hh, mass, more) => {
    const im = mass ? 1 / mass : 0;
    return { x, y, a: 0, c: 1, s: 0, vx: 0, vy: 0, w: 0, hw, hh, mass, im, ii: mass ? 3 / (mass * (hw * hw + hh * hh)) : 0, dx: 0, dy: 0, ...more };
  };
  const turn = (b) => { b.c = Math.cos(b.a); b.s = Math.sin(b.a); };
  const corners = (b) => [[-b.hw, -b.hh], [b.hw, -b.hh], [b.hw, b.hh], [-b.hw, b.hh]].map(([x, y]) => [b.x + b.c * x - b.s * y, b.y + b.s * x + b.c * y]);
  const radius = (b, x, y) => Math.abs(x * b.c + y * b.s) * b.hw + Math.abs(-x * b.s + y * b.c) * b.hh;

  // Box against box: the axis with the least overlap, then the touching edge clipped to at most two points.
  function touch(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    let best = -Infinity, nx = 0, ny = 0, owner = 0, face = 0;
    for (let k = 0; k < 4; k++) {
      const o = k < 2 ? a : b, x = k % 2 ? -o.s : o.c, y = k % 2 ? o.c : o.s, d = dx * x + dy * y;
      const gap = Math.abs(d) - radius(a, x, y) - radius(b, x, y);
      if (gap > REACH) return null;
      if (gap > best + (k === 2 ? 0.002 : 1e-6)) { best = gap; const sign = d < 0 ? -1 : 1; nx = x * sign; ny = y * sign; owner = k < 2 ? 0 : 1; face = k; }
    }
    const ref = owner ? b : a, other = owner ? a : b, fx = owner ? -nx : nx, fy = owner ? -ny : ny;
    const points = corners(other).map(([x, y], id) => ({ x, y, id, d: (x - other.x) * fx + (y - other.y) * fy })).sort((p, q) => p.d - q.d).slice(0, 2);
    const tx = -fy, ty = fx, side = face % 2 ? ref.hw : ref.hh, off = ref.x * fx + ref.y * fy + (face % 2 ? ref.hh : ref.hw), mid = ref.x * tx + ref.y * ty;
    const [p, q] = points, pt = p.x * tx + p.y * ty - mid, qt = q.x * tx + q.y * ty - mid, out = [];
    for (const [m, n, mt, nt] of [[p, q, pt, qt], [q, p, qt, pt]]) {
      let x = m.x, y = m.y;
      if (Math.abs(mt) > side) { const goal = clamp(mt, -side, side), span = nt - mt; if (Math.abs(span) < 1e-9) continue; const u = (goal - mt) / span; if (u < 0 || u > 1) continue; x += (n.x - m.x) * u; y += (n.y - m.y) * u; }
      const gap = x * fx + y * fy - off; if (gap > REACH) continue;
      // Both anchors sit at the middle of the gap, as the solver will only follow how that gap changes.
      const cx = x - fx * gap / 2, cy = y - fy * gap / 2;
      out.push({ gap, id: owner * 8 + m.id, x: cx, y: cy });
    }
    return out.length ? { nx, ny, points: out } : null;
  }

  function newWorld(kind) { return { kind, bodies: [], joints: [], old: new Map(), points: [], hold: null, skip: null, t: 0, press: 0 }; }

  // Contacts are collected once a frame. Every solver below starts from the same list.
  function collect(w) {
    const list = [], bs = w.bodies, now = new Map();
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j]; if (!a.im && !b.im) continue; if (a.team && a.team === b.team) continue;
      const far = Math.hypot(a.hw, a.hh) + Math.hypot(b.hw, b.hh) + REACH; if (a.im && b.im && Math.hypot(a.x - b.x, a.y - b.y) > far) continue;
      const m = touch(a, b); if (!m) continue;
      for (const p of m.points) {
        const rax = p.x - a.x, ray = p.y - a.y, rbx = p.x - b.x, rby = p.y - b.y, { nx, ny } = m, tx = ny, ty = -nx;
        const ran = rax * ny - ray * nx, rbn = rbx * ny - rby * nx, rat = rax * ty - ray * tx, rbt = rbx * ty - rby * tx, k = a.im + b.im;
        const key = `${i},${j},${p.id}`, was = w.old.get(key);
        const c = { a, b, nx, ny, tx, ty, la: [a.c * rax + a.s * ray, -a.s * rax + a.c * ray], lb: [b.c * rbx + b.s * rby, -b.s * rbx + b.c * rby], rax, ray, rbx, rby, base: p.gap - (b.x - a.x + rbx - rax) * nx - (b.y - a.y + rby - ray) * ny, gap: p.gap,
          mn: 1 / (k + a.ii * ran * ran + b.ii * rbn * rbn), mt: 1 / (k + a.ii * rat * rat + b.ii * rbt * rbt), pn: was ? was.pn : 0, pt: was ? was.pt : 0, ground: !a.im || !b.im };
        list.push(c); now.set(key, c);
      }
    }
    w.old = now; w.points = list;
  }
  const push = (c, px, py) => { const { a, b } = c; a.vx -= a.im * px; a.vy -= a.im * py; a.w -= a.ii * (c.rax * py - c.ray * px); b.vx += b.im * px; b.vy += b.im * py; b.w += b.ii * (c.rbx * py - c.rby * px); };
  const arms = (c) => { const { a, b, la, lb } = c; c.rax = a.c * la[0] - a.s * la[1]; c.ray = a.s * la[0] + a.c * la[1]; c.rbx = b.c * lb[0] - b.s * lb[1]; c.rby = b.s * lb[0] + b.c * lb[1]; };
  const gapOf = (c) => { const { a, b } = c, ax = a.c * c.la[0] - a.s * c.la[1], ay = a.s * c.la[0] + a.c * c.la[1], bx = b.c * c.lb[0] - b.s * c.lb[1], by = b.s * c.lb[0] + b.c * c.lb[1]; return c.base + (b.x - a.x + bx - ax) * c.nx + (b.y - a.y + by - ay) * c.ny; };
  const force = (w, h) => { for (const b of w.bodies) if (b.im) { b.vy += h * GRAVITY; b.vx *= 1 / (1 + h * 0.05); b.w *= 1 / (1 + h * 0.1); } if (w.hold) { const { b, lx, ly, x, y } = w.hold, rx = b.c * lx - b.s * ly, ry = b.s * lx + b.c * ly, k = 90, d = 14; b.vx += h * ((x - b.x - rx) * k - b.vx * d); b.vy += h * ((y - b.y - ry) * k - b.vy * d - GRAVITY * 0.9); b.w *= Math.exp(-6 * h); } };
  const move = (w, h) => { for (const b of w.bodies) if (b.im) { b.x += h * b.vx; b.y += h * b.vy; b.a += h * b.w; turn(b); } };

  const soft = (hertz, zeta, h) => { const o = 2 * Math.PI * hertz, a1 = 2 * zeta + h * o, a2 = h * o * a1, a3 = 1 / (1 + a2); return { rate: o / a1, mass: a2 * a3, keep: a3 }; };
  const HARD = { rate: 0, mass: 1, keep: 0 };
  // One pass over every joint and contact, on the velocities. `bias` is how the overlap is pushed out.
  function velocities(w, h, how) {
    const inv = 1 / h;
    for (const j of w.joints) {
      const { a, b } = j; arms(j); const cx = b.x + j.rbx - a.x - j.rax, cy = b.y + j.rby - a.y - j.ray, q = how === 'soft' ? j.soft : HARD, rate = how === 'baumgarte' ? 0.2 * inv : q.rate;
      const vx = b.vx - b.w * j.rby - a.vx + a.w * j.ray + rate * cx, vy = b.vy + b.w * j.rbx - a.vy - a.w * j.rax + rate * cy;
      const k11 = a.im + b.im + a.ii * j.ray * j.ray + b.ii * j.rby * j.rby, k22 = a.im + b.im + a.ii * j.rax * j.rax + b.ii * j.rbx * j.rbx, k12 = -a.ii * j.rax * j.ray - b.ii * j.rbx * j.rby, det = 1 / (k11 * k22 - k12 * k12);
      const px = -q.mass * det * (k22 * vx - k12 * vy) - q.keep * j.px, py = -q.mass * det * (k11 * vy - k12 * vx) - q.keep * j.py; j.px += px; j.py += py; push(j, px, py);
    }
    for (const c of w.points) {
      const { a, b } = c, gap = gapOf(c); let bias = 0, q = HARD;
      if (gap > 0) bias = gap * inv; else if (how === 'baumgarte') bias = 0.2 * inv * Math.min(0, gap + SLOP); else if (how === 'soft') { q = c.ground ? w.softGround : w.softPair; bias = Math.max(q.rate * Math.min(0, gap + SLOP), -4); }
      const vn = (b.vx - b.w * c.rby - a.vx + a.w * c.ray) * c.nx + (b.vy + b.w * c.rbx - a.vy - a.w * c.rax) * c.ny;
      const next = Math.max(0, c.pn - c.mn * q.mass * (vn + bias) - q.keep * c.pn), p = next - c.pn; c.pn = next; push(c, p * c.nx, p * c.ny);
    }
    for (const c of w.points) {
      const { a, b } = c, vt = (b.vx - b.w * c.rby - a.vx + a.w * c.ray) * c.tx + (b.vy + b.w * c.rbx - a.vy - a.w * c.rax) * c.ty, top = FRICTION * c.pn;
      const next = clamp(c.pt - c.mt * vt, -top, top), p = next - c.pt; c.pt = next; push(c, p * c.tx, p * c.ty);
    }
  }
  const warm = (w) => { for (const j of w.joints) push(j, j.px, j.py); for (const c of w.points) push(c, c.pn * c.nx + c.pt * c.tx, c.pn * c.ny + c.pt * c.ty); };

  // Moves two points together or apart by turning and shifting the bodies. Returns the multiplier.
  function shift(c, nx, ny, size) {
    const { a, b } = c, ra = c.rax * ny - c.ray * nx, rb = c.rbx * ny - c.rby * nx, k = a.im + b.im + a.ii * ra * ra + b.ii * rb * rb; if (!k) return 0;
    const l = -size / k; a.x -= a.im * l * nx; a.y -= a.im * l * ny; a.a -= a.ii * ra * l; b.x += b.im * l * nx; b.y += b.im * l * ny; b.a += b.ii * rb * l; turn(a); turn(b); return l;
  }
  const pull = (j) => { arms(j); const cx = j.b.x + j.rbx - j.a.x - j.rax, cy = j.b.y + j.rby - j.a.y - j.ray, size = Math.hypot(cx, cy); return size > 1e-9 ? shift(j, cx / size, cy / size, size) : 0; };
  // The separate position pass of Box2D 1 and 2: push a fifth of the overlap out, touch no velocity.
  function positions(w) {
    for (const j of w.joints) pull(j);
    for (const c of w.points) { arms(c); const fix = clamp(0.2 * (gapOf(c) + SLOP), -0.2, 0); if (fix < 0) shift(c, c.nx, c.ny, fix); }
  }

  const SOLVERS = {
    'PGS + Baumgarte': { year: 'Box2D-Lite, 2006', does: 'pushes overlap out with speed', step(w, n) {
      force(w, FRAME); warm(w); for (let k = 0; k < n; k++) velocities(w, FRAME, 'baumgarte'); move(w, FRAME);
    } },
    'PGS + position pass': { year: 'Box2D 1.0, 2007', does: 'moves bodies apart afterwards', step(w, n) {
      const after = Math.max(1, Math.round(n / 3)); force(w, FRAME); warm(w); for (let k = 0; k < n - after; k++) velocities(w, FRAME); move(w, FRAME); for (let k = 0; k < after; k++) positions(w);
    } },
    'TGS + position pass': { year: 'Solver2D, 2024', does: 'small steps, then moves apart', step(w, n) {
      const subs = n / 2, h = FRAME / subs; for (let k = 0; k < subs; k++) { force(w, h); for (const j of w.joints) arms(j); warm(w); velocities(w, h); move(w, h); positions(w); }
    } },
    'Soft step': { year: 'Box2D 3.0, 2024', does: 'small steps and a damped spring', step(w, n) {
      const subs = n / 2, h = FRAME / subs, hertz = Math.min(30, 0.25 / h); w.softPair = soft(hertz, 10, h); w.softGround = soft(hertz * 2, 10, h); for (const j of w.joints) j.soft = soft(2 * hertz, 2, h);
      for (let k = 0; k < subs; k++) { force(w, h); for (const j of w.joints) arms(j); warm(w); velocities(w, h, 'soft'); move(w, h); velocities(w, h); }
    } },
    XPBD: { year: 'rigid bodies, 2020', does: 'fixes positions, reads speed back', step(w, n) {
      const subs = n / 2, h = FRAME / subs;
      for (let k = 0; k < subs; k++) {
        force(w, h); for (const b of w.bodies) { b.ox = b.x; b.oy = b.y; b.oa = b.a; } move(w, h);
        for (const j of w.joints) pull(j);
        w.points.reverse(); // the sweep changes direction every substep, or a pile always leans the same way
        for (const c of w.points) {
          c.pn = 0; const gap = gapOf(c); if (gap >= 0) continue; const { a, b } = c; arms(c); c.pn = shift(c, c.nx, c.ny, gap); arms(c);
          const was = (o, l) => { const s = Math.sin(o.oa), q = Math.cos(o.oa); return [o.ox + q * l[0] - s * l[1], o.oy + s * l[0] + q * l[1]]; }, pa = was(a, c.la), pb = was(b, c.lb);
          const slip = ((b.x + c.rbx - pb[0]) - (a.x + c.rax - pa[0])) * c.tx + ((b.y + c.rby - pb[1]) - (a.y + c.ray - pa[1])) * c.ty;
          const need = Math.abs(slip) * c.mt; if (need > 0) shift(c, c.tx, c.ty, slip * Math.min(1, FRICTION * c.pn / need));
        }
        for (const b of w.bodies) if (b.im) { b.vx = (b.x - b.ox) / h; b.vy = (b.y - b.oy) / h; b.w = (b.a - b.oa) / h; }
        // The velocity pass: a contact that pushed keeps none of the speed that pushing gave it.
        for (const c of w.points) {
          if (!c.pn) continue; const { a, b } = c; arms(c); const vn = (b.vx - b.w * c.rby - a.vx + a.w * c.ray) * c.nx + (b.vy + b.w * c.rbx - a.vy - a.w * c.rax) * c.ny; push(c, -c.mn * vn * c.nx, -c.mn * vn * c.ny);
          const vt = (b.vx - b.w * c.rby - a.vx + a.w * c.ray) * c.tx + (b.vy + b.w * c.rbx - a.vy - a.w * c.rax) * c.ty, top = FRICTION * c.pn / h, p = clamp(-c.mt * vt, -top, top); push(c, p * c.tx, p * c.ty);
        }
      }
    } },
  };
  function frame(w, loops) { collect(w); for (const j of w.joints) arms(j); SOLVERS[w.kind].step(w, loops); w.t += FRAME; }
  window.Demo.Boxes = { box, newWorld, collect, force, move, push, gapOf, FRAME, SLOP, FRICTION };

  // ---------------------------------------------------------------- the three acts
  const NAMES = Object.keys(SOLVERS), HALF = 1.62, PIVOT = 5, LINK = 0.29, LINKS = 6;
  const LOAD = [1, 5, 10, 20, 50, 100, 200], CLOWNS = [2, 3, 4, 5, 6, 7, 8], LOOPS = [4, 8, 16, 32];
  const ACTS = [
    { name: 'Heavy on light', sub: 'an elephant on mice', short: 'elephant on mice', knob: 'The elephant weighs', unit: (v) => `${v} ${v > 1 ? 'mice' : 'mouse'}`, steps: LOAD, start: 4 },
    { name: 'Long chain', sub: 'six acrobats, one elephant', short: 'six acrobats', knob: 'The elephant weighs', unit: (v) => `${v} acrobat${v > 1 ? 's' : ''}`, steps: LOAD, start: 4 },
    { name: 'Overlap', sub: 'they all start in one car', short: 'all in one car', knob: 'Clowns in the car', unit: (v) => `${v}`, steps: CLOWNS, start: 4 },
  ];
  function stage(kind, act, value) {
    const w = newWorld(kind), add = (b) => { w.bodies.push(b); return b; };
    add(box(0, -0.5, 12, 0.5, 0, { who: 'floor' }));
    if (act === 0) {
      for (let r = 0; r < 4; r++) for (let i = 0; i < 2; i++) add(box((i - 0.5) * 0.9, 0.27 + r * 0.54, 0.29, 0.27, 1, { who: 'mouse', look: r * 2 + i }));
      w.star = add(box(0, 2.16 + 0.55, 0.8, 0.55, value, { who: 'elephant' }));
    } else if (act === 1) {
      let last = add(box(0, PIVOT, 0.08, 0.08, 0, { who: 'bar', team: 1 })), foot = 0;
      const tie = (a, b, down, up) => w.joints.push({ a, b, la: [0, -down], lb: [0, up], px: 0, py: 0 });
      for (let i = 0; i < LINKS; i++) { const b = add(box(0, PIVOT - LINK - i * 2 * LINK, 0.2, LINK, 1, { who: 'acrobat', look: i, team: 1 })); tie(last, b, foot, LINK); last = b; foot = LINK; }
      w.star = add(box(0, PIVOT - LINKS * 2 * LINK - 0.46, 0.68, 0.46, value, { who: 'elephant', team: 1, vx: 1.2 })); tie(last, w.star, LINK, 0.46);
    } else for (let i = 0; i < value; i++) add(box((i % 2 ? 1 : -1) * 0.03 * (1 + i * 0.2), 0.42 + i * 0.03, 0.2, 0.28, 1, { who: 'clown', look: i }));
    w.act = act; w.value = value; w.low = 1; w.fast = 0; w.out = 0; w.fell = false; w.stretch = 0; w.pop = 0;
    return w;
  }
  const ends = (j) => { const { a, b, la, lb } = j; return [a.x + a.c * la[0] - a.s * la[1], a.y + a.s * la[0] + a.c * la[1], b.x + b.c * lb[0] - b.s * lb[1], b.y + b.s * lb[0] + b.c * lb[1]]; };
  function judge(w) {
    const { star, act } = w;
    for (const b of w.bodies) if (b.im && (!Number.isFinite(b.x + b.y + b.a) || Math.abs(b.x) > 60 || Math.abs(b.y) > 60)) { b.x = clamp(b.x || 60, -60, 60); b.y = clamp(b.y || 60, 1, 60); b.a = b.a || 0; b.vx = b.vy = b.w = 0; turn(b); }
    if (act === 0) { w.low = lerp(w.low, clamp((star.y - 0.55) / 2.16, 0, 1.2), 0.2); if (star.y - 0.55 < 1.5 || Math.abs(star.a) > 0.5) w.fell = true; }
    else if (act === 1) { const far = w.joints.reduce((sum, j) => { const [x0, y0, x1, y1] = ends(j); return sum + Math.hypot(x1 - x0, y1 - y0); }, 0) / (LINKS * 2 * LINK); w.stretch = lerp(w.stretch, far, 0.12); if (star.y < 0.56) w.fell = true; }
    else { for (const b of w.bodies) if (b.im) w.fast = Math.max(w.fast, Math.hypot(b.vx, b.vy)); w.out = w.bodies.filter((b) => b.im && Math.abs(b.x) > HALF).length; w.fell = w.out > 0; }
  }
  function result(w) {
    if (w.act === 0) return w.fell ? ['Collapsed', 'the mice ran out of push'] : [`${Math.round(clamp(w.low, 0, 1) * 100)}%`, 'of the height is left'];
    if (w.act === 1) return w.fell ? ['Touched down', 'the chain gave too much'] : [`+${w.stretch < 0.0995 ? (w.stretch * 100).toFixed(1) : Math.round(w.stretch * 100)}%`, 'longer than it should be'];
    return [`${w.fast < 9.95 ? w.fast.toFixed(1) : Math.round(w.fast)} m/s`, w.out ? `${w.out} of ${w.value} left the ring` : 'everyone still in the ring'];
  }

  // ---------------------------------------------------------------- the poster: four inks on cream paper
  const PAPER = '#f4e7c9', INK = '#1f2a55', RED = '#e4422d', SUN = '#f7b52b', SEA = '#2f9c95', ROSE = '#f3a58b', MILK = '#fff8e6', GREY = '#a9b0bd';
  const W = U.W, H = 620, TOP = 58, RINGS = 372, RW = W / 3, FLOOR = TOP + RINGS - 34, PX = 65, PLATE = TOP + RINGS, TAU = Math.PI * 2;
  const X = (x) => RW / 2 + x * PX, Y = (y) => FLOOR - y * PX;
  const TICKETS = ACTS.map((_, k) => ({ x: 12 + k * 208, y: 498, w: 200, h: 48 }));
  const KNOBS = [{ x: 14, y: 556, w: 300, h: 54 }, { x: 326, y: 556, w: 300, h: 54 }];
  const names = [0, 1, 2].map((k) => ({ x: k * RW + 6, y: PLATE + 2, w: RW - 12, h: 58 }));
  const inside = (b, m) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;

  // Letters as on a wood type poster: squeezed or stretched until the line is full.
  function wood(ctx, text, x, y, size, room, color, align = 'center', weight = 800, stretch = 1.12) {
    ctx.save(); ctx.font = U.font(size, weight); const wide = ctx.measureText(text).width, k = Math.min(stretch, room / wide);
    ctx.translate(x, y); ctx.scale(k, 1); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, 0, 0); ctx.restore(); return wide * k;
  }
  function blob(ctx, path, fill, line = INK, width = 2) { ctx.beginPath(); path(ctx); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.stroke(); } }
  const dot = (ctx, x, y, r, fill, line = INK, width = 2) => blob(ctx, (c) => c.arc(x, y, r, 0, TAU), fill, line, width);
  function star(ctx, x, y, r, fill, line, turnBy = 0) { blob(ctx, (c) => { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + turnBy + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }, fill, line, 1.6); }

  let print = null;
  function poster(scale) {
    const type = document.fonts?.check(U.font(42, 800)) ?? true; // the title is set again once the typeface has arrived
    if (print && print.scale === scale && print.type === type) return print.canvas;
    const canvas = document.createElement('canvas'); canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
    const c = canvas.getContext('2d'); c.scale(scale, scale); c.fillStyle = PAPER; c.fillRect(0, 0, W, H);
    const random = U.rng(7);
    for (let k = 0; k < 3; k++) {
      c.save(); c.translate(k * RW, TOP); c.beginPath(); c.rect(5, 0, RW - 10, RINGS); c.clip();
      c.fillStyle = [SUN, ROSE, SUN][k]; c.fillRect(0, 0, RW, RINGS);
      // rays from the middle of the ring, printed a little out of register
      c.fillStyle = PAPER; for (let a = 0; a < 26; a += 2) { const q = (a / 26) * TAU + 0.1, r = 520; c.beginPath(); c.moveTo(RW / 2 + 2, FLOOR - TOP - 110); c.arc(RW / 2 + 2, FLOOR - TOP - 110, r, q, q + TAU / 26); c.fill(); }
      // halftone: the dots grow toward the top and the edges
      c.globalCompositeOperation = 'multiply'; c.fillStyle = [RED, RED, RED][k]; c.globalAlpha = 0.5;
      for (let y = 0; y < RINGS / 5; y++) for (let x = 0; x < RW / 5 + 1; x++) { const px = x * 5 + (y % 2) * 2.5, py = y * 5, d = Math.hypot((px - RW / 2) / 118, (py - 215) / 215), r = clamp((d - 0.72) * 4.4, 0, 2.7); if (r > 0.25) { c.beginPath(); c.arc(px, py, r, 0, TAU); c.fill(); } }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      // the ring: sawdust, and a curb of painted blocks
      c.fillStyle = '#eecb84'; c.beginPath(); c.ellipse(RW / 2, FLOOR - TOP + 34, 128, 34, 0, Math.PI, TAU); c.fill(); c.fillRect(0, FLOOR - TOP, RW, 40);
      c.fillStyle = '#d9a95a'; for (let i = 0; i < 90; i++) c.fillRect(random() * RW, FLOOR - TOP + 2 + random() * 14, 1.6 + random() * 2, 1);
      for (let i = 0; i < 9; i++) { const x = 5 + i * (RW - 10) / 9; blob(c, (q) => q.roundRect(x + 0.5, FLOOR - TOP + 17, (RW - 10) / 9 - 1, 16, 3), i % 2 ? PAPER : RED, INK, 1.6); if (i % 2) star(c, x + (RW - 10) / 18, FLOOR - TOP + 25, 4.6, SUN, null); }
      // the tent above
      const n = 8, wide = (RW - 10) / n;
      for (let i = 0; i < n; i++) { const x = 5 + i * wide; blob(c, (q) => { q.moveTo(x, 0); q.lineTo(x + wide, 0); q.lineTo(x + wide, 14); q.arc(x + wide / 2, 14, wide / 2, 0, Math.PI); q.closePath(); }, i % 2 ? MILK : [RED, SEA, INK][k], INK, 1.6); }
      c.restore();
      blob(c, (q) => q.rect(k * RW + 5, TOP, RW - 10, RINGS), null, INK, 3);
    }
    star(c, 26, 30, 13, RED, INK); star(c, W - 26, 30, 13, RED, INK);
    wood(c, 'ONE ACT, THREE SOLVERS', W / 2 + 2, 45, 42, 540, SUN, 'center', 800, 1.4); wood(c, 'ONE ACT, THREE SOLVERS', W / 2, 43, 42, 540, RED, 'center', 800, 1.4);
    // paper grain and missing specks of ink
    for (let i = 0; i < 2600; i++) { c.fillStyle = i % 3 ? 'rgba(255,248,230,0.5)' : 'rgba(120,90,50,0.16)'; c.fillRect(random() * W, random() * H, 0.6 + random() * 1.1, 0.6 + random()); }
    print = { canvas, scale, type }; return canvas;
  }

  // ---------------------------------------------------------------- the company. Everyone is drawn around the middle of their box, y down
  const eye = (ctx, x, y, r, mood) => { if (mood > 1) { ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x - r, y + r); ctx.stroke(); } else { dot(ctx, x, y, r * (mood ? 1.35 : 1), mood ? MILK : INK, INK, 1.4); if (mood) dot(ctx, x, y, r * 0.5, INK, null); } };
  function mouse(ctx, b, mood) {
    const w = b.hw * PX, h = b.hh * PX, coat = [GREY, '#c9b49b', MILK, '#8f97ab'][b.look % 4];
    ctx.strokeStyle = ROSE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w - 3, h - 5); ctx.quadraticCurveTo(w + 12, h - 2, w + 8, h - 16); ctx.stroke();
    for (const s of [-1, 1]) { dot(ctx, s * (w - 1), -h + 6, 9, coat); dot(ctx, s * (w - 1), -h + 6, 5, ROSE, null); }
    blob(ctx, (c) => c.roundRect(-w, -h, w * 2, h * 2, 9), coat);
    blob(ctx, (c) => c.roundRect(-w + 1, h * 0.34, w * 2 - 2, h * 0.66 - 1, [2, 2, 8, 8]), b.look % 3 === 0 ? RED : b.look % 3 === 1 ? SEA : SUN, null);
    ctx.fillStyle = MILK; for (let x = -w + 6; x < w - 4; x += 9) ctx.fillRect(x, h * 0.34, 3.6, h * 0.64);
    eye(ctx, -7, -4, 2.6, mood); ctx.save(); ctx.scale(-1, 1); eye(ctx, -7, -4, 2.6, mood); ctx.restore(); ctx.lineWidth = 1.1; for (const q of [-1, 1]) for (const d of [-2, 1.5]) { ctx.beginPath(); ctx.moveTo(q * 5, 2 + d * 0.4); ctx.lineTo(q * 14, 1 + d * 1.6); ctx.stroke(); } dot(ctx, 0, 1.6, 3.4, ROSE, INK, 1.4);
    if (mood) { ctx.fillStyle = SEA; ctx.beginPath(); ctx.ellipse(w - 7, -4, 1.6, 2.8, 0.3, 0, TAU); ctx.fill(); }
  }
  function elephant(ctx, b, text, wave, mood, facing) {
    const w = b.hw * PX, h = b.hh * PX; ctx.save(); ctx.scale(facing, 1); const skin = '#8fa3c4';
    for (const x of [-w + 4, -w * 0.32, w * 0.16]) blob(ctx, (c) => c.roundRect(x, h * 0.2, w * 0.34, h * 0.8, [2, 2, 5, 5]), skin);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-w + 3, -h * 0.2); ctx.quadraticCurveTo(-w - 10, 0, -w - 5 + wave * 3, h * 0.35); ctx.stroke();
    blob(ctx, (c) => c.roundRect(-w, -h, w * 1.66, h * 1.5, [h * 0.72, h * 0.5, h * 0.3, h * 0.4]), skin);
    // trunk, raised and curled
    const tx = w * 0.86, ty = h * 0.02, curl = wave * 6; ctx.lineCap = 'round';
    for (const [line, width] of [[INK, 15], [skin, 11]]) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(tx - 6, ty); ctx.bezierCurveTo(tx + 22, ty + 20, tx + 26, ty - 22 + curl, tx + 10, ty - 36 + curl); ctx.stroke(); }
    ctx.lineCap = 'butt';
    dot(ctx, w * 0.62, -h * 0.28, h * 0.62, skin); blob(ctx, (c) => c.ellipse(w * 0.34, -h * 0.26, h * 0.42, h * 0.56, 0.12 + wave * 0.08, 0, TAU), '#b7c4dc'); blob(ctx, (c) => c.ellipse(w * 0.34, -h * 0.24, h * 0.26, h * 0.37, 0.12 + wave * 0.08, 0, TAU), ROSE, null);
    eye(ctx, w * 0.76, -h * 0.4, 2.6, mood);
    blob(ctx, (c) => { c.moveTo(w * 0.72, h * 0.1); c.quadraticCurveTo(w * 0.98, h * 0.42, w * 1.1, h * 0.16); c.quadraticCurveTo(w * 0.96, h * 0.2, w * 0.86, h * 0.04); }, MILK, INK, 1.6);
    dot(ctx, w * 0.6, -h * 0.98, 7, SUN); dot(ctx, w * 0.6, -h * 0.84, 5, RED, INK, 1.6);
    // the blanket carries the weight in figures
    blob(ctx, (c) => c.roundRect(-w * 0.74, -h - 1, w * 0.8, h * 1.12, [6, 6, 10, 10]), RED); blob(ctx, (c) => c.rect(-w * 0.74, h * 0.0, w * 0.8, 5), SUN, INK, 1.2); ctx.restore();
    wood(ctx, `×${text}`, -w * 0.34 * facing, -h * 0.22, 23, w * 0.68, MILK);
  }
  function acrobat(ctx, w, b, j) {
    const [hx, hy] = ends(j), up = [X(hx), Y(hy)], at = (x, y) => [X(b.x + b.c * x - b.s * y), Y(b.y + b.s * x + b.c * y)], suit = [RED, SEA, SUN][b.look % 3], skin = ['#f6d2ad', '#c98d5e', '#8a5a3c'][(b.look * 2 + 1) % 3];
    const [lx, ly] = at(-0.13, 0.04), [rx, ry] = at(0.13, 0.04), [hipX, hipY] = at(0, -0.1), [cx, cy] = at(0, 0.17), [kx, ky] = at(b.look % 2 ? 0.05 : -0.05, -0.22), [fx, fy] = at(0, -LINK);
    ctx.lineCap = ctx.lineJoin = 'round'; const limb = (points, width, color) => { for (const [c, more] of [[INK, 3.6], [color, 0]]) { ctx.strokeStyle = c; ctx.lineWidth = width + more; ctx.beginPath(); ctx.moveTo(...points[0]); for (const p of points.slice(1)) ctx.lineTo(...p); ctx.stroke(); } };
    limb([[hipX, hipY], [kx, ky], [fx, fy]], 7, suit); limb([[lx, ly], up], 4, skin); limb([[rx, ry], up], 4, skin);
    blob(ctx, (c) => { c.moveTo(lx, ly); c.lineTo(rx, ry); c.lineTo(hipX, hipY); c.closePath(); }, suit, INK, 7); blob(ctx, (c) => { c.moveTo(lx, ly); c.lineTo(rx, ry); c.lineTo(hipX, hipY); c.closePath(); }, suit, suit, 3.4); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    const [bx, by] = at(0, 0.0); star(ctx, bx, by, 4.5, MILK, null, -b.a);
    dot(ctx, cx, cy, 8.4, skin, INK, 2); const pain = w.stretch > 0.08; ctx.save(); ctx.translate(cx, cy); ctx.rotate(-b.a); blob(ctx, (c) => c.arc(0, -1, 8.4, Math.PI, TAU), [INK, '#7a4a2a', RED][b.look % 3], null); eye(ctx, -3.2, 1.6, 1.5, pain ? 2 : 0); ctx.scale(-1, 1); eye(ctx, -3.2, 1.6, 1.5, pain ? 2 : 0); ctx.restore();
  }
  function clown(ctx, b, quick) {
    const w = b.hw * PX, h = b.hh * PX, hair = [SEA, RED, SUN, INK][b.look % 4], suit = [SUN, SEA, RED, ROSE][b.look % 4];
    blob(ctx, (c) => c.roundRect(-w, 1, w * 2, h - 1, [8, 8, 4, 4]), suit); for (const [x, y] of [[-6, 9], [5, 12]]) dot(ctx, x, y, 2.4, MILK, null);
    for (const s of [-1, 1]) dot(ctx, s * (w - 3), -h * 0.38, 5.5, hair, INK, 1.6);
    dot(ctx, 0, -h * 0.4, 10, MILK); eye(ctx, -4, -h * 0.5, 1.7, quick ? 1 : 0); eye(ctx, 4, -h * 0.5, 1.7, quick ? 1 : 0); dot(ctx, 0, -h * 0.34, 3, RED, INK, 1.2); ctx.strokeStyle = RED; ctx.lineWidth = 1.8; ctx.beginPath(); if (quick) ctx.arc(0, -h * 0.08, 2.4, 0, TAU); else ctx.arc(0, -h * 0.36, 6, 0.4, Math.PI - 0.4); ctx.stroke();
    blob(ctx, (c) => { c.moveTo(-5, -h * 0.4 - 9); c.lineTo(5, -h * 0.4 - 9); c.lineTo(1, -h - 5); c.closePath(); }, hair, INK, 1.5);
  }
  function car(ctx, jolt) {
    const x = X(0), y = Y(0) + 6 - jolt * 5; blob(ctx, (c) => { c.moveTo(x - 60, y - 8); c.lineTo(x - 58, y - 32); c.lineTo(x - 30, y - 36); c.lineTo(x - 24, y - 56); c.lineTo(x + 26, y - 56); c.lineTo(x + 34, y - 34); c.lineTo(x + 62, y - 28); c.lineTo(x + 62, y - 8); c.closePath(); }, RED); blob(ctx, (c) => c.rect(x - 20, y - 51, 40, 16), '#bfe0da');
    ctx.fillStyle = SUN; ctx.fillRect(x - 58, y - 20, 119, 5); dot(ctx, x + 57, y - 25, 4, SUN); for (const s of [-36, 38]) { dot(ctx, x + s, y - 5, 11, INK); dot(ctx, x + s, y - 5, 4.5, PAPER, null); }
  }

  function ring(ctx, S, k) {
    const w = S.worlds[k], sway = Math.sin(S.t * 2.2), value = w.value;
    ctx.save(); ctx.translate(k * RW, 0); ctx.beginPath(); ctx.rect(6.5, TOP + 1.5, RW - 13, RINGS - 3); ctx.clip();
    if (w.act === 1) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(-0.3), TOP); ctx.lineTo(X(0), Y(PIVOT)); ctx.lineTo(X(0.3), TOP); ctx.stroke(); dot(ctx, X(0), Y(PIVOT), 5, SUN); }
    if (w.act === 2) car(ctx, w.t < 0.4 ? Math.abs(Math.sin(w.t * 24)) * (1 - w.t / 0.4) : 0);
    // a slab of shade under everyone, overprinted
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#c99a5a88'; for (const b of w.bodies) if (b.im && b.y < 5) { ctx.beginPath(); ctx.ellipse(X(b.x), FLOOR + 3, b.hw * PX * 1.15, 4.5, 0, 0, TAU); ctx.fill(); } ctx.globalCompositeOperation = 'source-over';
    if (w.act === 1) for (const j of w.joints) if (j.b.who === 'acrobat') acrobat(ctx, w, j.b, j);
    if (w.act === 1) { const [x0, y0, x1, y1] = ends(w.joints[LINKS]); for (const [c, q] of [[INK, 6], [SUN, 3]]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.beginPath(); ctx.moveTo(X(x0), Y(y0)); ctx.lineTo(X(x1), Y(y1)); ctx.stroke(); } }
    const mood = w.act === 0 ? (value >= 100 ? 2 : value >= 20 ? 1 : 0) : 0;
    for (const b of w.bodies) {
      if (!b.im || b.who === 'acrobat') continue; const speed = Math.hypot(b.vx, b.vy);
      if (speed > 7) { ctx.strokeStyle = INK; ctx.lineWidth = 2; const x = X(b.x), y = Y(b.y), q = Math.min(46, speed * 2.4) / speed; for (const s of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(x - b.vx * q * 0.6 + s, y + b.vy * q * 0.6 + s); ctx.lineTo(x - b.vx * q + s, y + b.vy * q + s); ctx.stroke(); } }
      ctx.save(); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(-b.a);
      if (b.who === 'mouse') mouse(ctx, b, w.fell ? 2 : mood); else if (b.who === 'elephant') elephant(ctx, b, value, sway, w.fell ? 2 : 0, w.act === 1 ? -1 : 1); else clown(ctx, b, speed > 3);
      ctx.restore();
    }
    if (w.hold) { const { b, lx, ly, x, y } = w.hold; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(X(b.x + b.c * lx - b.s * ly), Y(b.y + b.s * lx + b.c * ly)); ctx.lineTo(X(x), Y(y)); ctx.stroke(); ctx.setLineDash([]); dot(ctx, X(x), Y(y), 6, MILK); }
    if (w.act === 2 && w.t < 0.5) { ctx.save(); ctx.globalAlpha = clamp((0.5 - w.t) * 5, 0, 1); star(ctx, X(0), Y(2.1), 58, SUN, INK, 0.2); wood(ctx, 'HONK', X(0), Y(2.1) + 7, 19, 54, RED); ctx.restore(); }
    if (w.fell && w.act < 2) { const u = clamp((w.t - w.since) * 5, 0, 1); ctx.save(); ctx.translate(RW / 2, TOP + 74); ctx.rotate(-0.12); ctx.scale(lerp(1.7, 1, u), lerp(1.7, 1, u)); ctx.globalAlpha = u; blob(ctx, (c) => c.roundRect(-52, -19, 104, 38, 5), PAPER, RED, 4); wood(ctx, w.act ? 'DROPPED' : 'FLOP', 0, 9, 25, 88, RED); ctx.restore(); }
    ctx.restore();
  }

  function draw(ctx, S) {
    const scale = Math.max(1, ctx.getTransform().a || 1); ctx.drawImage(poster(scale), 0, 0, W, H);
    for (let k = 0; k < 3; k++) {
      ring(ctx, S, k); const w = S.worlds[k], [big, small] = result(w), x = k * RW + RW / 2, good = !w.fell;
      wood(ctx, w.kind, x - 8, PLATE + 21, 18, RW - 52, INK); ctx.fillStyle = INK; const nx = (k + 1) * RW - 20; ctx.beginPath(); ctx.moveTo(nx - 6, PLATE + 12); ctx.lineTo(nx + 6, PLATE + 12); ctx.lineTo(nx, PLATE + 20); ctx.fill();
      wood(ctx, big, x, PLATE + 45, 25, RW - 30, good ? '#1d7a74' : RED); wood(ctx, small, x, PLATE + 61, 14, RW - 20, INK, 'center', 600, 1);
    }
    TICKETS.forEach((t, k) => {
      const on = S.act === k; blob(ctx, (c) => { const { x, y, w, h } = t; c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h / 2 - 7); c.arc(x + w, y + h / 2, 7, -Math.PI / 2, Math.PI / 2, true); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.lineTo(x, y + h / 2 + 7); c.arc(x, y + h / 2, 7, Math.PI / 2, -Math.PI / 2, true); c.closePath(); }, on ? RED : MILK, INK, 2.4);
      wood(ctx, ACTS[k].name, t.x + t.w / 2, t.y + 22, 19, t.w - 28, on ? MILK : INK); wood(ctx, on ? (U.phone ? 'run it again' : 'tap to run it again') : U.phone ? ACTS[k].short : ACTS[k].sub, t.x + t.w / 2, t.y + 39, 14, t.w - 26, on ? MILK : INK, 'center', 600, 1);
    });
    const act = ACTS[S.act];
    knob(ctx, KNOBS[0], act.knob, act.unit(act.steps[S.value[S.act]]), S.value[S.act], act.steps.length); knob(ctx, KNOBS[1], 'Passes over the contacts', `${LOOPS[S.loops]} per frame`, S.loops, LOOPS.length);
    U.captions = [{ color: U.C.yellow, caption: says(S) }];
  }
  const slot = (b, n, i) => b.x + 10 + (b.w - 20) * i / (n - 1);
  function knob(ctx, b, name, value, at, n) {
    ctx.font = U.font(16, 600); ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.fillText(name, b.x, b.y + 16); ctx.textAlign = 'right'; ctx.font = U.font(16, 800); ctx.fillStyle = RED; ctx.fillText(value, b.x + b.w, b.y + 16);
    const y = b.y + 38; blob(ctx, (c) => c.roundRect(b.x, y - 5, b.w, 10, 5), MILK, INK, 2); blob(ctx, (c) => c.roundRect(b.x, y - 5, slot(b, n, at) - b.x, 10, 5), SUN, INK, 2); for (let i = 0; i < n; i++) dot(ctx, slot(b, n, i), y, 2, INK, null); dot(ctx, slot(b, n, at), y, 12, RED, INK, 2.4); star(ctx, slot(b, n, at), y, 7, SUN, null);
  }
  function says(S) {
    const ok = S.worlds.filter((w) => !w.fell).length, which = S.worlds.filter((w) => !w.fell).map((w) => w.kind).join(' and ');
    if (S.act === 2) return 'All the clowns start inside each other. Turning the overlap into speed throws them out. Moving them apart, or capping that speed, lets them step out.';
    if (S.act === 1) return ok === 3 ? 'Every pass can only hand the pull on to the next acrobat. The arms show how much is still missing.' : ok ? `The chain holds only with ${which}. Give all three more passes and look again.` : 'Too heavy for all three at this number of passes.';
    return ok === 3 ? 'All three hold. Make the elephant heavier.' : ok ? `Still standing: ${which}. Every ring made the same number of passes.` : 'Too heavy for all three at this number of passes. Raise it and look again.';
  }

  // ---------------------------------------------------------------- the show
  function restage(S) { const act = ACTS[S.act]; S.worlds = S.kinds.map((kind) => stage(kind, S.act, act.steps[S.value[S.act]])); S.left = 0; }
  const TOUR = [[0, 1, 1, 3.5], [0, 3, 1, 4.5], [0, 4, 1, 4.5], [0, 5, 1, 4.5], [0, 5, 2, 4.5], [1, 3, 1, 5], [1, 5, 1, 6], [1, 5, 3, 5], [2, 0, 1, 3], [2, 3, 1, 4], [2, 6, 1, 4.5]];
  const USUAL = ['PGS + Baumgarte', 'Soft step', 'XPBD'], GENTLE = ['PGS + Baumgarte', 'TGS + position pass', 'XPBD'];
  function tour(S) { const [act, value, loops, long] = TOUR[S.stop % TOUR.length]; S.stop++; S.act = act; S.kinds = [...(act === 2 ? GENTLE : USUAL)]; S.value[act] = value; S.loops = loops; restage(S); S.wait = long; }

  define('solver-comparison', {
    h: H,
    params: [],
    play: { controls: 'grab anyone in a ring, change the weight', tap: 'Pointer' },
    hint: 'Three rings run the same act at the same moment, each on another solver. Pick an act, make the elephant heavier and watch which ring gives up first. Grab anybody and pull: all three rings feel the same hand. Tap a solver’s name to put another one in that ring. Then raise the number of passes, which is what a more expensive setting buys.',
    modelNote: 'Five solvers written for this page from the published equations, running live in 2D at 60 frames per second. A pass is one walk over all joints and contacts, on speeds or on positions; reusing last frame’s forces is not counted. Soft step, TGS and XPBD spend two passes per substep. XPBD follows the paper, which puts no limit on how fast an overlap is pushed out. Engines add limits, sleeping and block solvers, so their numbers differ.',
    init() { const S = { t: 0, act: 0, value: ACTS.map((a) => a.start), loops: 1, kinds: [...USUAL], stop: 0, wait: 0, mine: false, bank: 0, left: 0, drag: null, worlds: [] }; tour(S); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.drag = null; for (const w of S.worlds) w.hold = null; if (!S.mine) { S.stop = 0; tour(S); } }
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput;
        if (m.clicked) {
          const act = TICKETS.findIndex((t) => inside(t, m)), name = names.findIndex((n) => inside(n, m)), knobAt = KNOBS.findIndex((b) => inside({ x: b.x - 12, y: b.y, w: b.w + 24, h: b.h + 10 }, m));
          if (act >= 0) { S.act = act; restage(S); }
          else if (name >= 0) { let i = NAMES.indexOf(S.kinds[name]); do i = (i + 1) % NAMES.length; while (S.kinds.includes(NAMES[i])); S.kinds[name] = NAMES[i]; restage(S); }
          else if (knobAt >= 0) S.drag = { knob: knobAt };
          else if (m.y > TOP && m.y < PLATE) {
            const k = clamp(Math.floor(m.x / RW), 0, 2), x = (m.x - k * RW - RW / 2) / PX, y = (FLOOR - m.y) / PX; let best = -1, near = 0.35;
            S.worlds[k].bodies.forEach((b, i) => { if (!b.im) return; const dx = x - b.x, dy = y - b.y, lx = b.c * dx + b.s * dy, ly = -b.s * dx + b.c * dy, d = Math.hypot(Math.max(0, Math.abs(lx) - b.hw), Math.max(0, Math.abs(ly) - b.hh)); if (d < near) { near = d; best = i; S.grip = [clamp(lx, -b.hw, b.hw), clamp(ly, -b.hh, b.hh)]; } });
            if (best >= 0) { S.drag = { ring: k }; for (const w of S.worlds) w.hold = { b: w.bodies[best], lx: S.grip[0], ly: S.grip[1], x, y }; }
          }
        }
        if (!m.down && S.drag) { S.drag = null; for (const w of S.worlds) w.hold = null; }
        if (S.drag?.ring != null) for (const w of S.worlds) { w.hold.x = clamp((m.x - S.drag.ring * RW - RW / 2) / PX, -HALF, HALF); w.hold.y = clamp((FLOOR - m.y) / PX, 0.1, 5.4); }
        if (S.drag?.knob != null) { const b = KNOBS[S.drag.knob], n = S.drag.knob ? LOOPS.length : ACTS[S.act].steps.length, i = clamp(Math.round((m.x - b.x - 10) / (b.w - 20) * (n - 1)), 0, n - 1); if (S.drag.knob ? i !== S.loops : i !== S.value[S.act]) { if (S.drag.knob) S.loops = i; else S.value[S.act] = i; restage(S); } }
        const side = (I.pressed.has('ArrowRight') ? 1 : 0) - (I.pressed.has('ArrowLeft') ? 1 : 0), up = (I.pressed.has('ArrowUp') ? 1 : 0) - (I.pressed.has('ArrowDown') ? 1 : 0);
        if (side) { S.value[S.act] = clamp(S.value[S.act] + side, 0, ACTS[S.act].steps.length - 1); restage(S); } if (up) { S.loops = clamp(S.loops + up, 0, LOOPS.length - 1); restage(S); } if (I.pressed.has('Space')) restage(S);
      } else { S.wait -= dt; if (S.wait <= 0) tour(S); }
      S.bank = Math.min(S.bank + dt, 0.05);
      while (S.bank >= FRAME - 1e-9) { S.bank -= FRAME; for (const w of S.worlds) { const was = w.fell; frame(w, LOOPS[S.loops]); judge(w); if (w.fell && !was) w.since = w.t; } }
    },
    draw,
  });
})();
