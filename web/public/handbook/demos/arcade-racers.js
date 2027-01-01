// A toy race on a beach island. In every hairpin a pale ghost takes the same corner with the brakes, so you see whether
// the drift and its boost beat the careful line. The rival drives with more or less skill to stay in reach.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 380, PX = 5;   // canvas px in a meter
  const TAU = Math.PI * 2, HALF = 27;          // half the width of the road, px
  const TOP = 40, GRIP = 24, SLIDE = 22.9, ACCEL = 15, BRAKE = 30, SCRUB = 13, FULL = 1.5, FADE = 2; // m/s, m/s2, s
  const AFTER = 36;                            // meters past a corner where the two lines are compared

  // The road is a polygon with round corners: [x, y, radius].
  const ROAD = [[62, 316, 116], [62, 72, 116], [226, 72, 170], [320, 118, 125], [414, 72, 170], [578, 72, 116], [578, 316, 116]];
  const path = [];
  (() => {
    const fine = [], n = ROAD.length;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = ROAD[(i + n - 1) % n], [x, y, r] = ROAD[i], [bx, by] = ROAD[(i + 1) % n];
      const a = Math.atan2(ay - y, ax - x), b = Math.atan2(by - y, bx - x);
      let turn = b - a; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const reach = r / Math.tan(Math.abs(turn) / 2), mid = a + turn / 2, far = r / Math.sin(Math.abs(turn) / 2);
      const cx = x + Math.cos(mid) * far, cy = y + Math.sin(mid) * far;
      const from = Math.atan2(y + Math.sin(a) * reach - cy, x + Math.cos(a) * reach - cx), to = Math.atan2(y + Math.sin(b) * reach - cy, x + Math.cos(b) * reach - cx);
      const sweep = Math.atan2(Math.sin(to - from), Math.cos(to - from));
      for (let k = 0; k <= 60; k++) fine.push([cx + Math.cos(from + sweep * k / 60) * r, cy + Math.sin(from + sweep * k / 60) * r]);
    }
    for (let i = 0; i < fine.length; i++) {
      const [x, y] = fine[i], [u, v] = fine[(i + 1) % fine.length], d = Math.hypot(u - x, v - y), steps = Math.max(1, Math.round(d / 2));
      for (let k = 0; k < steps; k++) path.push([x + (u - x) * k / steps, y + (v - y) * k / steps]);
    }
  })();
  const dist = [0]; for (let i = 0; i < path.length; i++) { const a = path[i], b = path[(i + 1) % path.length]; dist.push(dist[i] + Math.hypot(b[0] - a[0], b[1] - a[1]) / PX); }
  const LAP = dist[path.length], wrap = (s) => ((s % LAP) + LAP) % LAP;
  function at(s) {
    s = wrap(s); let lo = 0, hi = path.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dist[m] <= s) lo = m; else hi = m; }
    const a = path[lo], b = path[(lo + 1) % path.length], u = (s - dist[lo]) / (dist[lo + 1] - dist[lo] || 1);
    const p = path[(lo + path.length - 3) % path.length], q = path[(lo + 4) % path.length];
    return { x: U.lerp(a[0], b[0], u), y: U.lerp(a[1], b[1], u), a: Math.atan2(q[1] - p[1], q[0] - p[0]) };
  }
  const near = (x, y) => { let best = 0, d = 1e9; path.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = i; } }); return dist[best]; };
  // The two hairpins: where they start and how long they are, in meters along the lap.
  const CORNERS = [[178, 316, 178, 72], [462, 72, 462, 316]].map(([x, y, u, v]) => { const from = near(x, y); return { from, length: wrap(near(u, v) - from) }; });
  const ahead = (s, corner) => wrap(corner.from - s);
  const inCorner = (s) => CORNERS.findIndex((c) => wrap(s - c.from) < c.length);

  // A car that brakes for the hairpin and never slides. skill moves its speed in the corner.
  function careful(car, dt, skill = 0.5) {
    const grip = GRIP + (skill - 0.5) * 9, top = TOP + (skill - 0.5) * 6;
    let limit = top;
    if (inCorner(car.s) >= 0) limit = grip; else for (const c of CORNERS) limit = Math.min(limit, Math.sqrt(grip * grip + 2 * BRAKE * 0.9 * ahead(car.s, c)));
    car.v = car.v > limit ? Math.max(limit, car.v - BRAKE * dt) : Math.min(limit, car.v + ACCEL * dt);
    car.s += car.v * dt;
    const want = inCorner(car.s) >= 0 ? 9 : 0;
    car.off += (want - car.off) * Math.min(1, dt * 3);
  }

  let island;
  function paint() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); g.scale(2, 2);
    const sea = g.createLinearGradient(0, 0, W, H); sea.addColorStop(0, '#2aa9b5'); sea.addColorStop(1, '#14708f'); g.fillStyle = sea; g.fillRect(0, 0, W, H);
    const trace = () => { g.beginPath(); path.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    const ring = (width, color) => { trace(); g.lineWidth = width; g.strokeStyle = color; g.lineJoin = 'round'; g.stroke(); };
    ring(122, '#6fd3cf66'); ring(104, '#f6dfa4'); trace(); g.fillStyle = '#f6dfa4'; g.fill();
    g.save(); g.translate(0, 0); trace(); g.clip();
    const grass = g.createRadialGradient(320, 210, 20, 320, 210, 290); grass.addColorStop(0, '#a9cf6a'); grass.addColorStop(1, '#79b35c'); g.fillStyle = grass; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 500; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,200,0.14)' : 'rgba(30,90,50,0.14)'; g.beginPath(); g.ellipse(U.hash(k, 1) * W, U.hash(k, 2) * H, 2 + U.hash(k, 3) * 6, 1.5, 0, 0, TAU); g.fill(); }
    g.restore();
    g.save(); g.translate(0, 5); ring(HALF * 2 + 10, 'rgba(70,50,60,0.35)'); g.restore();
    ring(HALF * 2 + 8, '#fff6e2'); g.setLineDash([12, 12]); ring(HALF * 2 + 8, '#f0605a'); g.setLineDash([]);
    ring(HALF * 2, '#5b5468'); ring(HALF * 2 - 10, '#665f74');
    g.setLineDash([14, 16]); ring(2.5, 'rgba(255,246,226,0.55)'); g.setLineDash([]);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 9; j++) { g.fillStyle = (i + j) % 2 ? '#2d2836' : '#fff6e2'; g.fillRect(300 + i * 6, 316 - HALF + j * 6, 6, 6); }
    // palms and rocks, back to front
    for (const [x, y, s] of [[196, 142, 1], [444, 142, 1.05], [152, 196, 0.85], [492, 200, 0.9], [320, 32, 0.8], [180, 262, 0.8], [466, 262, 0.85], [24, 366, 0.8], [616, 362, 0.8], [620, 34, 0.7], [20, 38, 0.7]]) {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.fillStyle = 'rgba(40,50,60,0.28)'; g.beginPath(); g.ellipse(14, 3, 26, 9, 0.2, 0, TAU); g.fill();
      g.strokeStyle = '#8a5a3c'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-4, -18, 4, -34); g.stroke();
      g.strokeStyle = '#b9835a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-2, -2); g.quadraticCurveTo(-6, -18, 2, -33); g.stroke();
      for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.3; g.fillStyle = k % 2 ? '#2f8f62' : '#46ab6c'; g.beginPath(); g.moveTo(4, -36); g.quadraticCurveTo(4 + Math.cos(a) * 18, -50 + Math.sin(a) * 8, 4 + Math.cos(a) * 28, -32 + Math.sin(a) * 14); g.quadraticCurveTo(4 + Math.cos(a) * 14, -38 + Math.sin(a) * 6, 4, -36); g.fill(); }
      g.restore();
    }
    return c;
  }

  // A toy car as a stack of slices, so it has height from every side.
  function car(ctx, x, y, angle, body, { glow = 0, alpha = 1, t = 0 } = {}) {
    ctx.globalAlpha = alpha * 0.3; ctx.fillStyle = '#1c1626'; ctx.save(); ctx.translate(x + 3, y + 5); ctx.rotate(angle); ctx.fillRect(-20, -11, 40, 22); ctx.restore();
    ctx.globalAlpha = alpha;
    const hot = glow >= 1 ? (Math.sin(t * 30) > 0 ? '#fff3b0' : '#ffb13d') : '#5fe3ff';
    for (let k = 0; k < 12; k++) {
      ctx.save(); ctx.translate(x, y - k * 1.25); ctx.rotate(angle);
      if (k < 4) {
        for (const [u, v] of [[-13, -12], [-13, 7], [9, -12], [9, 7]]) {
          ctx.fillStyle = glow > 0.05 && u < 0 ? hot : '#26212f'; ctx.globalAlpha = alpha; ctx.fillRect(u - 4, v, 9, 5);
        }
        ctx.fillStyle = '#39323f'; ctx.fillRect(-16, -7, 32, 14);
      } else if (k < 8) {
        ctx.fillStyle = k === 7 ? body[0] : body[1]; ctx.beginPath(); ctx.roundRect(-20, -10, 40, 20, 5); ctx.fill();
        if (k === 7) { ctx.fillStyle = '#fff6e2'; ctx.fillRect(-20, -2.5, 40, 5); ctx.fillStyle = '#fff3b0'; ctx.fillRect(16, -8, 3, 4); ctx.fillRect(16, 4, 3, 4); }
      } else { ctx.fillStyle = k === 11 ? body[0] : '#2c3c50'; ctx.beginPath(); ctx.roundRect(-11, -8, 17, 16, 4); ctx.fill(); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  const place = (c) => { const p = at(c.s); return { x: p.x - Math.sin(p.a) * c.off, y: p.y + Math.cos(p.a) * c.off, a: p.a }; };

  const start = () => ({ t: 0, me: { s: CORNERS[0].from - 32, v: 36, off: 0 }, rival: { s: CORNERS[0].from - 14, v: 36, off: 0 }, ghost: null, charge: 0, slide: false, boost: 0, yaw: 0, hit: 0, trail: [], sparks: [], last: null, run: null });

  const demo = {
    h: H,
    hint: 'Hold to slide through a hairpin and let go when the wheels turn orange. The pale ghost brakes for the same corner. Set the boost to 0 and see which line wins then.',
    play: { controls: 'hold Space or press to drift', tap: 'Space' },
    params: [
      { k: 'boost', label: 'Boost for a drift', min: 0, max: 16, step: 1, v: 8, unit: ' m/s' },
      { k: 'close', label: 'Rival stays in reach', type: 'bool', v: true },
    ],
    // One lap is driven before the first picture, so the board has a result to show.
    init: (P) => { const S = start(), I = { auto: true, keys: new Set(), mouse: {} }; while (S.me.s < CORNERS[0].from - 32 + LAP) demo.update(S, 1 / 60, P, I); return S; },

    update(S, dt, P, I) {
      S.t += dt; const me = S.me;
      const corner = inCorner(me.s), next = Math.min(...CORNERS.map((c) => ahead(me.s, c)));
      const left = corner >= 0 ? CORNERS[corner].length - wrap(me.s - CORNERS[corner].from) : 0;
      const hold = I.auto ? (S.slide ? left > 3 || corner < 0 && next < 20 : next < 6) : I.mouse.down || I.keys.has('Space');

      // the same corner for both, from the same place and speed
      if (!S.run && corner < 0 && next < 22) { const i = CORNERS.findIndex((c) => ahead(me.s, c) < 22); S.run = { i, end: me.s + ahead(me.s, CORNERS[i]) + CORNERS[i].length + AFTER, t: 0, mine: 0, his: 0, slid: false }; S.ghost = { s: me.s, v: me.v, off: me.off }; }

      if (S.hit > 0) S.hit -= dt;
      const was = S.slide; S.slide = hold && S.hit <= 0;
      if (S.slide) {
        S.charge += dt; if (S.run) S.run.slid = true;
        me.v = me.v > SLIDE ? Math.max(SLIDE, me.v - SCRUB * dt) : Math.min(SLIDE, me.v + ACCEL * dt);
        me.s += me.v * dt;
        // sliding where the road is straight carries the car to the edge
        if (corner < 0 && next > 20) { me.off -= 42 * dt; if (me.off < -24) { S.hit = 0.5; S.charge = 0; me.v *= 0.55; U.fx.add(S.sparks, place(me).x, place(me).y, 14, { color: '#fff3b0', speed: 150 }); } }
        else me.off += ((corner >= 0 && left > 12 ? 13 : -10) - me.off) * Math.min(1, dt * 2.4);
      } else {
        if (was) { if (S.charge >= FULL && P.boost > 0) { S.boost = FADE; S.push = P.boost; } S.charge = 0; }
        careful(me, dt);
        if (S.boost > 0) me.s += S.push * (S.boost / FADE) * dt;
      }
      S.boost = Math.max(0, S.boost - dt);
      S.yaw += ((S.slide ? 0.62 : 0) - S.yaw) * Math.min(1, dt * 9);

      if (S.ghost) careful(S.ghost, dt);
      if (S.run) {
        const r = S.run; r.t += dt;
        if (!r.mine && me.s >= r.end) r.mine = r.t; if (!r.his && S.ghost.s >= r.end) r.his = r.t;
        if (r.mine && r.his) { S.last = { gain: r.his - r.mine, slid: r.slid, age: 0 }; S.run = null; S.ghost = null; }
      }
      if (S.last) S.last.age += dt;

      const gap = S.rival.s - me.s, target = Math.sin(S.t * 0.35) * 12 + 20;
      const want = P.close ? U.clamp(0.5 + 0.6 * U.clamp((target - gap) / 20, -1, 1), 0.1, 1.1) : 0.95;
      careful(S.rival, dt, want); S.rival.off += ((Math.abs(gap) > 11 ? -12 : me.off > 0 ? -16 : 16) - S.rival.off) * Math.min(1, dt * 1.6);

      const p = place(me), a = p.a + S.yaw;
      if (S.slide || S.boost > 0.3) {
        const color = S.boost > 0 ? '#ffd75e' : S.charge >= FULL ? '#ffb13d' : '#3a3344';
        for (const side of [-8, 8]) S.trail.push({ x: p.x - Math.cos(a) * 15 - Math.sin(a) * side, y: p.y - Math.sin(a) * 15 + Math.cos(a) * side, color, age: 0 });
        if (S.slide && U.hash(Math.floor(S.t * 60), 3) < 0.5) U.fx.add(S.sparks, p.x - Math.cos(a) * 16, p.y - Math.sin(a) * 16, 1, { color: S.charge >= FULL ? '#ffb13d' : '#5fe3ff', speed: 90, life: 0.35, g: 120 });
      }
      for (const m of S.trail) m.age += dt; while (S.trail.length && (S.trail[0].age > 3.5 || S.trail.length > 600)) S.trail.shift();
      U.fx.step(S.sparks, dt);
    },

    draw(ctx, S, P) {
      island ||= paint(); ctx.drawImage(island, 0, 0, W, H);
      for (const m of S.trail) { ctx.globalAlpha = 0.6 * (1 - m.age / 3.5); ctx.fillStyle = m.color; ctx.beginPath(); ctx.arc(m.x, m.y, 2.6, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;

      // the board on the grass: what the last corner was worth
      ctx.fillStyle = 'rgba(40,60,50,0.3)'; ctx.beginPath(); ctx.ellipse(324, 272, 92, 8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7b4f38'; ctx.fillRect(256, 240, 8, 32); ctx.fillRect(376, 240, 8, 32);
      ctx.fillStyle = '#5d3a2b'; ctx.beginPath(); ctx.roundRect(222, 168, 196, 84, 8); ctx.fill();
      ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.roundRect(227, 172, 186, 74, 5); ctx.fill();
      const r = S.last, pop = r ? 1 + 0.25 * Math.max(0, 1 - r.age * 4) : 1;
      const gain = r ? r.gain : 0, good = gain > 0.005;
      U.text(ctx, !r ? 'Drift or brake?' : r.slid ? 'Drift' : 'You braked too', 320, 192, '#6d5344', 13, 'center');
      if (r) { ctx.save(); ctx.translate(320, 212); ctx.scale(pop, pop); U.text(ctx, r.slid ? `${Math.abs(gain).toFixed(2)} s ${good ? 'faster' : 'slower'}` : 'Same time', 0, 6, !r.slid ? '#6d5344' : good ? '#1f8a5b' : '#c93a55', 21, 'center'); ctx.restore(); }
      const gap = Math.round(S.rival.s - S.me.s);
      U.text(ctx, `Rival ${Math.abs(gap)} m ${gap >= 0 ? 'ahead' : 'behind'}`, 320, 239, Math.abs(gap) < 45 ? '#6d5344' : '#c93a55', 12.5, 'center');

      const me = place(S.me), list = [[me, () => {
        if (S.boost > 0) { const a = me.a; for (let k = 0; k < 3; k++) { const l = (26 + 22 * U.hash(Math.floor(S.t * 30), k)) * S.boost / FADE; ctx.strokeStyle = ['#ff7a3d', '#ffd75e', '#fff6e2'][k]; ctx.lineWidth = 11 - k * 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(me.x - Math.cos(a) * 20, me.y - 6 - Math.sin(a) * 20); ctx.lineTo(me.x - Math.cos(a) * (20 + l), me.y - 6 - Math.sin(a) * (20 + l)); ctx.stroke(); } ctx.lineCap = 'butt'; }
        if (S.charge > 0.05) U.circle(ctx, me.x - Math.cos(me.a + S.yaw) * 13, me.y - Math.sin(me.a + S.yaw) * 13, 17, S.charge >= FULL ? '#ffb13d66' : '#5fe3ff44');
        car(ctx, me.x, me.y, me.a + S.yaw, ['#ff6a55', '#c93f45'], { glow: S.charge / FULL, t: S.t });
      }]];
      const q = place(S.rival); list.push([q, () => car(ctx, q.x, q.y, q.a, ['#6c7cf0', '#4450b8'])]);
      if (S.ghost) { const g = place(S.ghost); list.push([{ y: -99 }, () => car(ctx, g.x, g.y, g.a, ['#ffffff', '#dfe9f2'], { alpha: 0.5 })]); }
      list.sort((a, b) => a[0].y - b[0].y).forEach(([, draw]) => draw());
      if (S.charge > 0.05) { const u = Math.min(1, S.charge / FULL); ctx.fillStyle = '#2d2836'; ctx.beginPath(); ctx.roundRect(me.x - 24, me.y - 42, 48, 9, 4); ctx.fill(); ctx.fillStyle = u >= 1 ? '#ffb13d' : '#5fe3ff'; ctx.beginPath(); ctx.roundRect(me.x - 22, me.y - 40, 44 * u, 5, 2.5); ctx.fill(); }
      for (const s of S.sparks) { ctx.globalAlpha = s.life / s.max; U.circle(ctx, s.x, s.y, 2.6, s.color); } ctx.globalAlpha = 1;
    },
  };
  define('arcade-racers', demo);
})();
