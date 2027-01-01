// State sync with a priority accumulator: two packet schedulers for the same 30 Hz link.
// Left sends the highest current priority each tick (ties by index); right banks each robot's
// priority every tick and spends the highest banks, resetting only the robots that were sent.
(() => {
  const { U, define } = Demo;
  const { C, clamp, mix } = U;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });

  const H = 404;
  const TICK_HZ = 30, TICK = 1 / TICK_HZ;
  const HEADER_BYTES = 36; // 28 bytes IPv4/UDP header + 8 bytes game header (sequence, count)
  const UPDATE_BYTES = 12; // 2-byte id, four 16-bit values (x, y, vx, vy), 2 flag bytes
  const HERO_BYTES = UPDATE_BYTES; // the hero is always in the packet, like Fiedler's player cube
  const ARENA_W = 8, ARENA_H = 6; // metres
  const ARENA_X = 8, ARENA_Y = 34, ARENA_W_PX = 304, ARENA_H_PX = 228; // 38 px per metre
  const PX = ARENA_W_PX / ARENA_W;
  const BAR_BASE = 334, BAR_MAX = 34, BAR_FULL_S = 1.5, STALE_S = 1;
  const P_HOT = 10, P_COLD = 1;

  function make(p) {
    const n = p.drones;
    const r = U.rng(1337 + n);
    const cols = Math.ceil(Math.sqrt(n * ARENA_W / ARENA_H)), rows = Math.ceil(n / cols);
    const bots = [];
    for (let i = 0; i < n; i++) {
      const cx = i % cols, cy = Math.floor(i / cols);
      const x = clamp(((cx + 0.5) / cols) * ARENA_W + (r() - 0.5) * 0.35, 0.35, ARENA_W - 0.35);
      const y = clamp(((cy + 0.5) / rows) * ARENA_H + (r() - 0.5) * 0.35, 0.35, ARENA_H - 0.35);
      // Send each robot toward its nearest wall first, so every trajectory bounces within the first second:
      // that is where straight-line extrapolation splits from the truth, and the two panels differ at once.
      const walls = [[-1, 0, x - 0.3], [1, 0, ARENA_W - 0.3 - x], [0, -1, y - 0.3], [0, 1, ARENA_H - 0.3 - y]].sort((a, b) => a[2] - b[2]);
      const w = walls[0], ang = (r() - 0.5) * 1.1, ca = Math.cos(ang), sa = Math.sin(ang);
      const dx = w[0] * ca - w[1] * sa, dy = w[0] * sa + w[1] * ca, speed = 0.5 + r() * 0.6;
      bots.push({ x, y, vx: dx * speed, vy: dy * speed, hot: false, pr: P_COLD });
    }
    const side = () => ({
      acc: new Float64Array(n),
      cl: bots.map((b) => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, t: 0 })),
    });
    return {
      t: 0, carry: 0, bots, sides: [side(), side()], hero: { x: ARENA_W / 2, y: ARENA_H / 2, face: 1 },
      slots: 0, hot: 0, tick: 0, order0: bots.map((_, i) => i), order1: bots.map((_, i) => i), stats: null,
    };
  }

  function steer(s, p, I) {
    const m = I.mouse;
    if (m.inside) {
      // The pointer steers the same hero in both panels: use its position inside whichever panel it is over.
      const left = m.x < U.W / 2;
      const nx = clamp((m.x - (left ? 0 : U.W / 2)) / (U.W / 2), 0, 1);
      const ny = clamp((m.y - ARENA_Y) / ARENA_H_PX, 0, 1);
      const x = 0.4 + nx * (ARENA_W - 0.8), y = 0.4 + ny * (ARENA_H - 0.8);
      s.hero.face = x >= s.hero.x ? 1 : -1;
      s.hero.x = x; s.hero.y = y;
    } else {
      const x = ARENA_W / 2 + 2.15 * Math.sin(s.t * 0.52), y = ARENA_H / 2 + 1.5 * Math.sin(s.t * 0.79 + 0.65);
      s.hero.face = Math.cos(s.t * 0.52) >= 0 ? 1 : -1;
      s.hero.x = x; s.hero.y = y;
    }
  }

  function deliver(side, order, count, s, bots, resetBank) {
    for (let k = 0; k < count; k++) {
      const i = order[k], b = bots[i], c = side.cl[i];
      c.x = b.x; c.y = b.y; c.vx = b.vx; c.vy = b.vy; c.t = s.t;
      if (resetBank) side.acc[i] = 0;
    }
  }

  function sendTick(s, p) {
    const bytesPerTick = Math.floor((p.budget * 1000) / 8 / TICK_HZ);
    const slots = Math.max(0, Math.floor((bytesPerTick - HEADER_BYTES - HERO_BYTES) / UPDATE_BYTES));
    s.slots = slots;
    const bots = s.bots, n = bots.length, hx = s.hero.x, hy = s.hero.y, r2 = p.reach * p.reach;
    let hot = 0;
    for (let i = 0; i < n; i++) {
      const b = bots[i], dx = b.x - hx, dy = b.y - hy;
      b.hot = dx * dx + dy * dy <= r2;
      b.pr = b.hot ? P_HOT : P_COLD;
      if (b.hot) hot++;
    }
    s.hot = hot;
    s.tick++;
    const cap = Math.min(slots, n);
    // Left: highest current priority every tick; ties fall to the lowest index, every tick.
    const o0 = s.order0;
    o0.sort((a, b) => bots[b].pr - bots[a].pr || a - b);
    deliver(s.sides[0], o0, cap, s, bots, false);
    // Right: bank this tick's priority, send the largest banks, reset only what was sent.
    const S1 = s.sides[1], acc = S1.acc;
    for (let i = 0; i < n; i++) acc[i] += bots[i].pr;
    const o1 = s.order1;
    o1.sort((a, b) => acc[b] - acc[a] || a - b);
    deliver(S1, o1, cap, s, bots, true);
  }

  function measure(s, k) {
    const side = s.sides[k], bots = s.bots, t = s.t;
    let maxAge = 0, stale = 0, maxErr = 0, sumAge = 0;
    for (let i = 0; i < bots.length; i++) {
      const c = side.cl[i], b = bots[i], age = Math.max(0, t - c.t);
      const ex = c.x + c.vx * age - b.x, ey = c.y + c.vy * age - b.y;
      const err = Math.hypot(ex, ey);
      if (age > maxAge) maxAge = age;
      if (age > STALE_S) stale++;
      if (err > maxErr) maxErr = err;
      sumAge += age;
    }
    return { maxAge, stale, maxErr, avgAge: sumAge / bots.length };
  }

  const px = (v) => ARENA_X + v * PX, py = (v) => ARENA_Y + v * PX;

  define('state-sync-priority', {
    h: H, fidelity: 'live-sim',
    modelNote: 'Runs the two schedulers, the 12-byte update budget (36-byte header, 30 packets per second), the priority accumulators and the extrapolating clients live. Robot motion is a simple 2D bouncing model and packets arrive with no latency or loss, so only which state updates fit in each packet is tested.',
    tip: 'Move the pointer to steer the hero in both arenas',
    hint: 'The same 72 robots and the same link, with two ways to fill each 30 Hz packet. The hero you steer is always sent; robots inside the view circle have priority 10, the rest priority 1. Left: every tick sends the highest current priority, so lower-priority robots can wait forever. Right: every robot banks its priority each tick and the biggest banks take the slots; a robot that is sent resets to zero. Solid robots are the server truth; outlines show where each client draws them, extrapolating from the last update it received. The bars count the time since each client last heard about that robot: full bar is 1.5 s, and a robot over 1 s old counts as stale.',
    params: [
      range('budget', 'Link budget', 24, 256, 96, 8, ' kbit/s'),
      range('drones', 'Robots', 24, 96, 72, 4),
      range('reach', 'View radius', 1.2, 4.5, 2.35, 0.05, ' m'),
    ],
    init: make,
    update(s, dt, p, I) {
      if (s.bots.length !== p.drones) Object.assign(s, make(p));
      s.t += dt;
      steer(s, p, I);
      for (const b of s.bots) {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 0.3) { b.x = 0.3; b.vx = Math.abs(b.vx); }
        if (b.x > ARENA_W - 0.3) { b.x = ARENA_W - 0.3; b.vx = -Math.abs(b.vx); }
        if (b.y < 0.3) { b.y = 0.3; b.vy = Math.abs(b.vy); }
        if (b.y > ARENA_H - 0.3) { b.y = ARENA_H - 0.3; b.vy = -Math.abs(b.vy); }
      }
      s.carry += dt;
      while (s.carry >= TICK - 1e-9) { s.carry -= TICK; sendTick(s, p); }
    },
    draw(c, s, p, w, h, I) {
      U.clear(c, H);
      const m = [measure(s, 0), measure(s, 1)];
      const fmtAge = (v) => (v >= 100 ? '99+' : v.toFixed(1));
      const panels = m.map((st, k) => {
        const good = st.stale === 0;
        const verdict = good
          ? `all fresh · error ${st.maxErr < 0.01 ? '0.00' : st.maxErr.toFixed(2)} m`
          : `${st.stale} stale · oldest ${fmtAge(st.maxAge)} s`;
        return {
          label: k ? 'Priority accumulator' : 'Top priority each tick', good, verdict,
          caption: k
            ? 'every robot is served in proportion to its priority: in-view robots almost every tick, the rest after a bounded wait, then its bank resets'
            : 'while higher-priority robots fill the packet, lower-priority robots are never picked, so their clients keep extrapolating an old update',
        };
      });
      U.pair(c, H, panels, (c, pw, top, bottom, k) => {
        const side = s.sides[k], bots = s.bots, n = bots.length;
        // arena
        c.fillStyle = C.bg2; c.fillRect(ARENA_X, ARENA_Y, ARENA_W_PX, ARENA_H_PX);
        c.save(); c.beginPath(); c.rect(ARENA_X, ARENA_Y, ARENA_W_PX, ARENA_H_PX); c.clip();
        c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
        for (let gx = 1; gx < ARENA_W; gx++) { const x = Math.round(ARENA_X + gx * PX) + 0.5; c.moveTo(x, ARENA_Y); c.lineTo(x, ARENA_Y + ARENA_H_PX); }
        for (let gy = 1; gy < ARENA_H; gy++) { const y = Math.round(ARENA_Y + gy * PX) + 0.5; c.moveTo(ARENA_X, y); c.lineTo(ARENA_X + ARENA_W_PX, y); }
        c.stroke();
        const hxp = px(s.hero.x), hyp = py(s.hero.y), rp = p.reach * PX;
        U.circle(c, hxp, hyp, rp, C.accent + '12');
        c.strokeStyle = C.accent + '50'; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.arc(hxp, hyp, rp, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        // clients (outlines) behind server truth (solid robots)
        for (let i = 0; i < n; i++) {
          const b = bots[i], cl = side.cl[i], age = Math.max(0, s.t - cl.t);
          const gx = px(cl.x + cl.vx * age), gy = py(cl.y + cl.vy * age);
          const sx = px(b.x), sy = py(b.y);
          const drift = Math.hypot(gx - sx, gy - sy);
          if (drift < 2.5) continue;
          const stale = age > STALE_S, gc = stale ? C.bad : C.ink;
          c.globalAlpha = stale ? 0.55 : 0.4;
          c.strokeStyle = gc; c.lineWidth = 1; c.beginPath(); c.moveTo(sx, sy); c.lineTo(gx, gy); c.stroke();
          c.globalAlpha = 1;
          U.hero(c, gx, gy + 7, { h: 20, color: gc, ghost: true, face: b.vx >= 0 ? 1 : -1 });
        }
        for (let i = 0; i < n; i++) {
          const b = bots[i], sx = px(b.x), sy = py(b.y);
          U.hero(c, sx, sy + 7, { h: 20, color: b.hot ? C.accent : C.blue, face: b.vx >= 0 ? 1 : -1 });
        }
        c.restore();
        c.strokeStyle = C.line; c.lineWidth = 1; c.strokeRect(ARENA_X + 0.5, ARENA_Y + 0.5, ARENA_W_PX - 1, ARENA_H_PX - 1);
        // hero + spotlight on top, clipped to the arena
        c.save(); c.beginPath(); c.rect(ARENA_X, ARENA_Y, ARENA_W_PX, ARENA_H_PX); c.clip();
        U.glow(c, hxp, hyp - 1, 20, C.yellow, 0.4);
        U.hero(c, hxp, hyp + 9, { h: 27, color: C.yellow, face: s.hero.face });
        c.restore();

        // legend line: priorities and slots
        const ly = ARENA_Y + ARENA_H_PX + 17;
        const hotLabel = `${s.hot} in view · ${P_HOT}×`, coldLabel = `${n - s.hot} background · ${P_COLD}×`;
        c.fillStyle = C.accent; c.fillRect(ARENA_X, ly - 8, 7, 7);
        U.text(c, hotLabel, ARENA_X + 11, ly, C.accent, 10);
        const lx = ARENA_X + 11 + c.measureText(hotLabel).width + 10;
        c.fillStyle = C.blue; c.fillRect(lx, ly - 8, 7, 7);
        U.text(c, coldLabel, lx + 11, ly, C.blue, 10);
        U.text(c, `hero + ${Math.min(s.slots, n)} slots`, ARENA_X + ARENA_W_PX, ly, C.mute, 10, 'right');

        // time-since-last-update bars, one per robot in arena order
        const slot = ARENA_W_PX / n, bw = Math.max(2, Math.round(slot * 0.68));
        c.fillStyle = C.rule; c.fillRect(ARENA_X, BAR_BASE + 1, ARENA_W_PX, 1);
        c.fillStyle = C.rule; c.fillRect(ARENA_X, Math.round(BAR_BASE - BAR_MAX * STALE_S / BAR_FULL_S), ARENA_W_PX, 1);
        for (let i = 0; i < n; i++) {
          const age = Math.max(0, s.t - side.cl[i].t);
          const frac = clamp(age / BAR_FULL_S, 0, 1), bh = Math.max(1, Math.round(frac * BAR_MAX));
          const col = age <= 0.5 ? mix(C.info, C.yellow, age / 0.5) : mix(C.yellow, C.bad, clamp((age - 0.5) / 0.5, 0, 1));
          const bx = ARENA_X + i * slot + (slot - bw) / 2;
          c.fillStyle = col; c.fillRect(Math.round(bx), BAR_BASE - bh, bw, bh);
        }
        U.text(c, U.phone ? 'since last update' : 'time since that client\'s last update · 1.5 s bar', ARENA_X, BAR_BASE + 19, C.mute, 10);
        U.text(c, '1 s = stale', ARENA_X + ARENA_W_PX, BAR_BASE + 19, C.mute, 10, 'right');
      });
      s.stats = m;
    },
  });
})();
