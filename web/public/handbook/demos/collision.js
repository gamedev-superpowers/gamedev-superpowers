(() => {
  const { U, define } = window.Demo; const { C } = U;

  // ---------- Tunneling ----------
  const sweepAABB = (x0, y0, dx, dy, minX, minY, maxX, maxY) => {
    let t0 = 0, t1 = 1, nx = 0, ny = 0;
    const slab = (p, d, lo, hi, ax) => {
      if (Math.abs(d) < 1e-8) return p >= lo && p <= hi;
      let a = (lo - p) / d, b = (hi - p) / d, s = -1;
      if (a > b) { [a, b] = [b, a]; s = 1; }
      if (a > t0) { t0 = a; nx = ax === 0 ? s : 0; ny = ax === 1 ? s : 0; }
      t1 = Math.min(t1, b);
      return t0 <= t1;
    };
    if (!slab(x0, dx, minX, maxX, 0) || !slab(y0, dy, minY, maxY, 1)) return null;
    if (t0 < 0 || t0 > 1) return null;
    return { t: t0, x: x0 + dx * t0, y: y0 + dy * t0, nx, ny };
  };
  define('tunneling', {
    h: 360,
    fidelity: 'live-sim',
    modelNote: 'Live fixed-timestep 2D collision simulation comparing discrete end-of-step AABB overlap against swept Minkowski-expanded-box continuous collision detection with exact time-of-impact t ∈ [0, 1].',
    tip: 'Click or drag anywhere to aim and fire',
    hint: 'Shown at ¼ speed. Click or drag anywhere to aim and fire. Each glowing square is one physics step. When displacement per step (v·dt) exceeds wall thickness, discrete overlap skips right over the wall while swept CCD computes exact time-of-impact t and stops flush on the surface.',
    params: [
      { k: 'speed', label: 'Bullet speed', min: 150, max: 3000, step: 50, v: 1500, unit: ' px/s' },
      { k: 'wall', label: 'Wall thickness', min: 2, max: 40, step: 1, v: 6, unit: ' px' },
      { k: 'fps', label: 'Physics rate', min: 10, max: 120, step: 2, v: 30, unit: ' Hz' },
    ],
    WX: 380, OX: 54, OY: 96, R: 4, GROUND: 142, WTOP: 36,
    makeShot(ang) {
      return {
        b: [0, 1].map(() => ({ x: this.OX, y: this.OY, vx: Math.cos(ang), vy: Math.sin(ang), dots: [[this.OX, this.OY]], hit: null, toi: null, nx: -1, out: false, sparks: [] })),
        acc: 0, hold: 0, ang,
      };
    },
    init() { return { ...this.makeShot(0), aim: 0, shotIdx: 0, dragging: false }; },
    update(S, dt, P, I) {
      const m = I?.mouse, LH = 180;
      if (m && m.inside) {
        const ly = m.y % LH;
        S.aim = U.clamp(Math.atan2(ly - this.OY, Math.max(18, m.x - this.OX)), -0.28, 0.24);
        if (m.clicked) {
          S.dragging = true;
          Object.assign(S, this.makeShot(S.aim));
        }
      }
      if (m && !m.down && S.dragging) {
        S.dragging = false;
        Object.assign(S, this.makeShot(S.aim));
      }
      S.b.forEach((b) => U.fx.step(b.sparks, dt));
      if (S.hold > 0) {
        S.hold -= dt;
        if (S.hold <= 0 && (!I || I.auto)) {
          const angles = [0, -0.14, 0.11, -0.06];
          S.shotIdx = (S.shotIdx + 1) % angles.length;
          S.aim = angles[S.shotIdx];
          Object.assign(S, this.makeShot(S.aim));
        }
        return;
      }
      S.acc += dt * 0.25;
      const h = 1 / P.fps, wx = this.WX, r = this.R, wTop = this.WTOP, gnd = this.GROUND;
      while (S.acc >= h) {
        S.acc -= h;
        S.b.forEach((b, i) => {
          if (b.hit != null || b.out) return;
          const x0 = b.x, y0 = b.y;
          const dx = b.vx * P.speed * h, dy = b.vy * P.speed * h;
          let x1 = x0 + dx, y1 = y0 + dy;
          if (i === 0) {
            // Discrete step: only tests AABB overlap at the end of the step
            if (y1 < wTop + r) { y1 = wTop + r; b.vy = Math.abs(b.vy); }
            if (y1 > gnd - r) { y1 = gnd - r; b.vy = -Math.abs(b.vy); }
            const hit = x1 + r >= wx && x1 - r <= wx + P.wall && y1 + r >= wTop && y1 - r <= gnd;
            b.x = x1; b.y = y1;
            b.dots.push([b.x, b.y]);
            if (hit) {
              b.hit = [b.x, b.y];
              U.fx.add(b.sparks, b.x, b.y, 16, { speed: 180, dir: Math.PI, spread: 1.9, life: 0.55, color: C.accent, r: 2.2 });
            }
          } else {
            // Swept continuous collision detection (CCD): exact time-of-impact t in [0, 1]
            const res = sweepAABB(x0, y0, dx, dy, wx - r, wTop - r, wx + P.wall + r, gnd + r);
            if (res) {
              b.x = res.x; b.y = res.y;
              b.toi = res.t; b.nx = res.nx;
              b.hit = [res.x, res.y];
              b.dots.push([b.x, b.y]);
              U.fx.add(b.sparks, res.x, res.y, 18, { speed: 190, dir: Math.atan2(res.ny, res.nx), spread: 1.6, life: 0.6, color: C.good, r: 2.2 });
            } else {
              if (y1 < wTop + r) { y1 = wTop + r; b.vy = Math.abs(b.vy); }
              if (y1 > gnd - r) { y1 = gnd - r; b.vy = -Math.abs(b.vy); }
              b.x = x1; b.y = y1;
              b.dots.push([b.x, b.y]);
            }
          }
          if (b.x > 610) b.out = true;
        });
      }
      if (S.b.every((b) => b.hit != null || b.out)) S.hold = 1.5;
    },
    draw(ctx, S, P, W, H, I) {
      U.clear(ctx, H);
      const step = P.speed / P.fps, stopped = S.b.map((b) => b.hit != null);
      const v0 = S.b[0].hit != null ? 'stopped inside wall ✓' : S.b[0].out ? `tunneled! (${step.toFixed(0)} px > ${P.wall} px) ✗` : `v·dt = ${step.toFixed(0)} px`;
      const v1 = S.b[1].hit != null ? `stopped flush · TOI t = ${S.b[1].toi.toFixed(2)} ✓` : S.b[1].out ? 'missed wall' : 'sweeping ray…';
      const lanes = [
        {
          label: 'discrete step overlap (test endpoint only)',
          good: false,
          verdict: v0,
          verdictGood: stopped[0],
          caption: step > P.wall + 8 ? `moves ${step.toFixed(0)} px per step against a ${P.wall} px wall: it lands on both sides and never touches` : 'slow enough that one step lands inside the wall',
        },
        {
          label: 'swept continuous collision (CCD)',
          good: true,
          verdict: v1,
          verdictGood: stopped[1] || !S.b[1].out,
          caption: 'sweeps the full segment against the Minkowski-expanded wall to find exact time-of-impact t and stop flush',
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const b = S.b[i], ground = this.GROUND, wall = this.WX, r = this.R;
        const through = b.out && b.hit == null, color = through ? C.bad : i ? C.good : C.accent;
        U.world(ctx, 0, 0, w, h, { theme: 'night', line: ground, ground: true });
        U.wall(ctx, wall, this.WTOP, Math.max(3, P.wall), ground - this.WTOP);
        if (i) {
          // Subtle Minkowski-expanded surface line showing flush contact plane (wall - r)
          ctx.strokeStyle = C.good + '55'; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(wall - r, this.WTOP); ctx.lineTo(wall - r, ground); ctx.stroke();
          ctx.setLineDash([]);
        }
        U.prop(ctx, 'heart', 572, ground, 22, { alpha: through ? 0.25 : 1 });
        U.hero(ctx, 26, ground, { h: 52, color: C.accent });

        // Aiming barrel + live trajectory preview while hovering/dragging
        const barrelAng = I?.mouse?.inside ? S.aim : S.ang;
        ctx.save(); ctx.translate(38, this.OY); ctx.rotate(barrelAng);
        ctx.fillStyle = C.ink; ctx.fillRect(0, -4, 20, 8);
        ctx.fillStyle = C.mute; ctx.fillRect(0, 4, 6, 6);
        ctx.restore();
        if (I?.mouse?.inside) {
          ctx.strokeStyle = C.ink + '44'; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(this.OX, this.OY); ctx.lineTo(this.OX + Math.cos(S.aim) * 340, this.OY + Math.sin(S.aim) * 340); ctx.stroke();
          ctx.setLineDash([]);
        }

        // Swept capsule ribbon in CCD lane
        if (i && b.dots.length > 1) {
          ctx.lineCap = 'round';
          for (let k = 1; k < b.dots.length; k++) {
            ctx.strokeStyle = C.good + (k % 2 ? '66' : '40');
            ctx.lineWidth = r * 2 + 2;
            ctx.beginPath(); ctx.moveTo(b.dots[k - 1][0], b.dots[k - 1][1]); ctx.lineTo(b.dots[k][0], b.dots[k][1]); ctx.stroke();
          }
          ctx.lineCap = 'butt'; ctx.lineWidth = 1;
        }
        // Discrete connector line in lane 0 to show the skipped jump
        if (!i && b.dots.length > 1) {
          ctx.strokeStyle = (through ? C.bad : C.accent) + '66'; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(b.dots[0][0], b.dots[0][1]);
          for (let k = 1; k < b.dots.length; k++) ctx.lineTo(b.dots[k][0], b.dots[k][1]);
          ctx.stroke(); ctx.setLineDash([]);
        }

        b.dots.forEach(([x, y], k) => {
          const last = k === b.dots.length - 1;
          ctx.fillStyle = last ? color : C.ink;
          ctx.globalAlpha = last ? 1 : 0.55;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
          ctx.globalAlpha = 1;
          if (last) U.glow(ctx, x, y, 26, color, 0.8);
        });
        U.fx.draw(ctx, b.sparks);

        // Exact TOI readout & normal arrow at flush contact
        if (i && b.hit != null && b.toi != null) {
          U.arrow(ctx, b.hit[0], b.hit[1], b.hit[0] + b.nx * 24, b.hit[1], C.good, 2);
          U.tag(ctx, U.clamp(b.hit[0] - 48, 66, w - 70), U.clamp(b.hit[1] - 24, 44, h - 22), `TOI t = ${b.toi.toFixed(2)}`, C.good);
        }

        // Displacement bracket for the step that crosses/approaches the wall
        if (b.dots.length > 1) {
          const [p0, p1] = b.dots.slice(-2);
          const span = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          if (span > 16 && !(i && b.hit != null)) {
            const by = Math.max(46, Math.min(p0[1], p1[1]) - 22);
            ctx.fillStyle = color;
            ctx.fillRect(p0[0], by, p1[0] - p0[0], 2); ctx.fillRect(p0[0], by, 2, 8); ctx.fillRect(p1[0] - 2, by, 2, 8);
            U.tag(ctx, U.clamp((p0[0] + p1[0]) / 2, 76, 550), by - 10, `v·dt = ${step.toFixed(0)} px vs ${P.wall} px wall`, color);
          }
        }
      });
    },
  });

  // ---------- Spatial partitioning ----------
  define('spatial-partitioning', {
    h: 340, tip: 'Point at a firefly', hint: 'Move the pointer over a picture to choose a firefly. The lines show which others it must be compared with.',
    params: [{ k: 'n', label: 'Objects', min: 20, max: 800, step: 10, v: 200, reset: true }, { k: 'cell', label: 'Cell size', min: 10, max: 80, step: 2, v: 26, unit: ' px' }],
    init: (P) => { const r = U.rng(5); return { o: Array.from({ length: P.n }, () => ({ x: r() * 380, y: r() * 120, vx: (r() - 0.5) * 40, vy: (r() - 0.5) * 30 })) }; },
    update(S, dt) { S.o.forEach((o) => { o.x += o.vx * dt; o.y += o.vy * dt; if (o.x < 0 || o.x > 380) o.vx *= -1; if (o.y < 0 || o.y > 120) o.vy *= -1; }); },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const n = S.o.length, brute = (n * (n - 1)) / 2, cell = P.cell, field = { x: 0, y: 28, w: 394, h: 122 };
      const cellOf = (o) => [Math.floor(o.x / cell), Math.floor(o.y / cell)], grid = new Map();
      S.o.forEach((o) => { const key = cellOf(o).join(); grid.set(key, (grid.get(key) || 0) + 1); });
      let checks = -n;
      S.o.forEach((o) => { const [cx, cy] = cellOf(o); for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) checks += grid.get(`${cx + dx},${cy + dy}`) || 0; });
      checks = Math.round(checks / 2);

      const mouse = window.Demo._mouse;
      let picked = 0;
      if (mouse?.inside && mouse.x < 410) {
        const y = (mouse.y % (H / 2)) - field.y, distance = (o) => Math.hypot(o.x + 7 - mouse.x, o.y - y);
        S.o.forEach((o, k) => { if (distance(o) < distance(S.o[picked])) picked = k; });
      }
      const focus = S.o[picked], home = cellOf(focus);
      const lanes = [
        { label: 'compare with everyone', good: false, verdict: `${brute.toLocaleString('en')} checks`, caption: 'twice the fireflies, four times the work' },
        { label: 'compare with the cells around you', good: true, verdict: `${checks.toLocaleString('en')} checks`, caption: `${(brute / Math.max(1, checks)).toFixed(0)} times fewer checks; cells that are too big or too small both waste work` },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        U.world(ctx, 0, 0, 408, h, { theme: 'night', line: h - 22, ground: true, seed: 6 });
        ctx.save(); ctx.translate(7, field.y);
        if (i) {
          ctx.fillStyle = C.ink + '1c';
          for (let x = 0; x <= field.w; x += cell) ctx.fillRect(x, 0, 1, field.h);
          for (let y = 0; y <= field.h; y += cell) ctx.fillRect(0, y, field.w, 1);
          ctx.beginPath(); ctx.rect(-7, 0, 408, field.h); ctx.clip();
          ctx.fillStyle = C.accent + '30';
          ctx.fillRect((home[0] - 1) * cell, (home[1] - 1) * cell, cell * 3, cell * 3);
        }
        let tested = 0;
        S.o.forEach((o, k) => {
          const [cx, cy] = cellOf(o), near = !i || (Math.abs(cx - home[0]) <= 1 && Math.abs(cy - home[1]) <= 1);
          if (k !== picked && near) {
            tested++;
            ctx.strokeStyle = i ? C.good : C.bad + '26';
            ctx.beginPath(); ctx.moveTo(focus.x, focus.y); ctx.lineTo(o.x, o.y); ctx.stroke();
          }
          ctx.fillStyle = k === picked ? C.accent : near && i ? C.good : C.yellow;
          ctx.globalAlpha = near ? 1 : 0.7;
          ctx.fillRect(o.x - 2, o.y - 2, 4, 4);
        });
        ctx.globalAlpha = 1;
        U.glow(ctx, focus.x, focus.y, 24, C.accent, 0.9);
        ctx.fillStyle = C.accent; ctx.fillRect(focus.x - 4, focus.y - 4, 8, 8);
        ctx.restore();

        const left = 432, color = i ? C.good : C.bad;
        ctx.fillStyle = C.bg; ctx.fillRect(408, 0, w - 408, h);
        U.text(ctx, 'checks for this firefly', left, 74, C.mute, 11);
        U.text(ctx, `${tested}`, left, 108, color, 30, 'left', U.MONO);
      });
    },
  });

  // ---------- Raycasting ----------
  const SHAPES = [{ t: 'c', x: 290, y: 60, r: 22 }, { t: 'b', x: 400, y: 70, w: 50, h: 60 }, { t: 'c', x: 540, y: 80, r: 30 }, { t: 'b', x: 240, y: 112, w: 110, h: 18 }, { t: 'c', x: 470, y: 40, r: 13 }];
  function rayHit(o, d, s) {
    if (s.t === 'c') { const fx = o[0] - s.x, fy = o[1] - s.y, b = fx * d[0] + fy * d[1], c = fx * fx + fy * fy - s.r * s.r, disc = b * b - c; if (disc < 0) return null; let t = -b - Math.sqrt(disc); if (t < 0) t = -b + Math.sqrt(disc); if (t < 0) return null; const px = o[0] + d[0] * t, py = o[1] + d[1] * t, inside = c < 0; return { t, p: [px, py], n: [((px - s.x) / s.r) * (inside ? -1 : 1), ((py - s.y) / s.r) * (inside ? -1 : 1)] }; }
    let tmin = -1e9, tmax = 1e9, n = [0, 0];
    for (const [a, lo, hi, nn] of [[0, s.x, s.x + s.w, [-1, 0]], [1, s.y, s.y + s.h, [0, -1]]]) {
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo || o[a] > hi) return null; continue; }
      let t1 = (lo - o[a]) / d[a], t2 = (hi - o[a]) / d[a], s1 = nn; if (t1 > t2) { [t1, t2] = [t2, t1]; s1 = nn.map((x) => -x); }
      if (t1 > tmin) { tmin = t1; n = s1; } tmax = Math.min(tmax, t2);
    }
    if (tmin > tmax || tmax < 0 || tmin < 0) return null; return { t: tmin, p: [o[0] + d[0] * tmin, o[1] + d[1] * tmin], n };
  }
  define('raycasting', {
    h: 340, tip: 'Move the pointer to aim', hint: 'Move the mouse over either lane to aim. The ray starts inside the shooter’s own collider, as it does in most games.',
    params: [{ k: 'max', label: 'Max distance', min: 20, max: 150, step: 5, v: 110, unit: ' units (1 = 5 px)' }, { k: 'all', label: 'Show every hit along the ray', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const mouse = window.Demo._mouse, origin = [80, 88], reach = P.max * 5;
      const aim = mouse?.inside ? Math.atan2((mouse.y % (H / 2)) - origin[1], mouse.x - origin[0]) : Math.sin(S.t * 0.6) * 0.35 - 0.05;
      const dir = [Math.cos(aim), Math.sin(aim)], at = (t) => [origin[0] + dir[0] * t, origin[1] + dir[1] * t];
      const cast = (masked) => {
        const hits = SHAPES.map((shape) => rayHit(origin, dir, shape)).filter((hit) => hit && hit.t <= reach);
        const own = !masked && rayHit(origin, dir, { t: 'c', x: origin[0], y: origin[1], r: 22 });
        if (own) hits.push({ ...own, self: true });
        return hits.sort((a, b) => a.t - b.t);
      };
      const results = [cast(false), cast(true)], first = results.map(([hit]) => hit);
      const verdict = (hit) => (!hit ? 'no hit in range' : hit.self ? 'hit itself at distance 0 ✗' : `hit at ${(hit.t / 5).toFixed(1)} units ✓`);
      const lanes = [
        { label: 'raycast against everything', good: false, verdict: verdict(first[0]), verdictGood: first[0] && !first[0].self, caption: 'the closest hit is the ship’s own collider, every time' },
        { label: 'layer mask: ignore the "player" layer', good: true, verdict: verdict(first[1]), verdictGood: Boolean(first[1]), caption: 'the green arrow is the surface normal: decals and sparks face along it' },
      ];
      const colors = [C.teal, C.violet, C.bad, C.blue, C.yellow];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        U.world(ctx, 0, 0, w, h, { theme: 'space', line: h * 1.2, seed: 4, sun: false });
        SHAPES.forEach((shape, k) => (shape.t === 'c' ? U.planet(ctx, shape.x, shape.y, shape.r, colors[k]) : U.wall(ctx, shape.x, shape.y, shape.w, shape.h, colors[k])));
        const hit = first[i], end = hit ? hit.p : at(reach);
        ctx.fillStyle = C.ink + '55';
        for (let t = hit ? hit.t : 0; t < reach; t += 12) { const [x, y] = at(t); ctx.fillRect(x - 1, y - 1, 3, 3); }
        if (hit && !hit.self) { U.pixelLine(ctx, ...at(24), ...end, C.bad, 4); U.pixelLine(ctx, ...at(24), ...end, C.yellow, 2); }
        if (P.all) results[i].slice(1).forEach(({ p }) => { ctx.strokeStyle = C.ink; ctx.strokeRect(p[0] - 4, p[1] - 4, 8, 8); });

        ctx.save(); ctx.translate(...origin); ctx.rotate(aim);
        U.prop(ctx, 'ship', 0, 18, 36);
        ctx.restore();
        ctx.strokeStyle = i ? C.mute : C.bad; ctx.setLineDash([4, 4]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(...origin, 22, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
        U.text(ctx, i ? 'layer: player' : 'own collider', origin[0], origin[1] + 42, i ? C.mute : C.bad, 10, 'center');
        if (!hit) return;
        U.glow(ctx, ...hit.p, 28, hit.self ? C.bad : C.yellow, 0.9);
        ctx.fillStyle = hit.self ? C.bad : C.ink; ctx.fillRect(hit.p[0] - 4, hit.p[1] - 4, 8, 8);
        if (hit.self) U.tag(ctx, hit.p[0] + 52, hit.p[1] - 22, 'hit: self', C.bad);
        else U.arrow(ctx, ...hit.p, hit.p[0] + hit.n[0] * 34, hit.p[1] + hit.n[1] * 34, C.good, 3);
      });
    },
  });

  // ---------- Hitbox and hurtbox ----------
  define('hitbox-hurtbox', {
    h: 360, play: { controls: 'Space or tap to swing', tap: 'Space' }, hint: 'Shown at half speed. Separate hurtboxes (green), active hitboxes (pink) and pushboxes (cyan) keep spacing fair and make startup/recovery punishable.',
    params: [{ k: 'su', label: 'Startup', min: 1, max: 20, step: 1, v: 6, unit: ' f' }, { k: 'ac', label: 'Active', min: 1, max: 15, step: 1, v: 3, unit: ' f' }, { k: 're', label: 'Recovery', min: 1, max: 30, step: 1, v: 12, unit: ' f' }],
    init: () => ({ acc: 0, f: 0, per: [0, 0], last: [null, null], hitThis: false, flash: [0, 0], pops: [[], []], sparks: [[], []], rec: [1, 1] }),
    update(S, dt, P, I) {
      S.acc += dt * 0.5;
      S.flash = S.flash.map((x) => Math.max(0, x - dt));
      S.rec = S.rec.map((x) => Math.min(1, x + dt * 2.5));
      S.sparks.forEach((sp) => U.fx.step(sp, dt));
      const total = P.su + P.ac + P.re + 20;
      if (!I.auto && (I.pressed.has('Space') || I.mouse.clicked) && S.f >= P.su + P.ac + P.re) {
        S.last = S.per.slice(); S.per = [0, 0]; S.hitThis = false; S.pops = [[], []]; S.f = 0;
      }
      while (S.acc >= 1 / 60) {
        S.acc -= 1 / 60;
        if (I.auto || S.f < total - 1) S.f = (S.f + 1) % total;
        if (S.f === 0) { S.last = S.per.slice(); S.per = [0, 0]; S.hitThis = false; S.pops = [[], []]; }
        const reach = this.reach(S.f, P), tip = 178 + reach;
        if (tip >= 256) {
          S.per[0]++; S.flash[0] = 0.08; S.rec[0] = 0; S.pops[0].push(S.f);
          if (S.per[0] <= 6) U.fx.add(S.sparks[0], 260, 74, 4, { speed: 140, dir: -0.4, spread: 1.6, life: 0.35, color: C.bad });
        }
        const active = S.f >= P.su && S.f < P.su + P.ac;
        if (active && !S.hitThis && tip + 10 >= 264) {
          S.hitThis = true; S.per[1]++; S.flash[1] = 0.22; S.rec[1] = 0; S.pops[1].push(S.f);
          U.fx.add(S.sparks[1], 266, 74, 14, { speed: 220, dir: -0.5, spread: 1.8, life: 0.4, color: C.accent });
        }
      }
    },
    reach(f, P) {
      if (f < P.su) return (f / P.su) * 76;
      if (f < P.su + P.ac) return 92;
      if (f < P.su + P.ac + P.re) return 92 * (1 - (f - P.su - P.ac) / P.re);
      return 0;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const reach = this.reach(S.f, P), total = P.su + P.ac + P.re;
      const phase = S.f < P.su ? 'startup' : S.f < P.su + P.ac ? 'active' : S.f < total ? 'recovery' : 'idle';
      const hits = (i) => S.per[i] || S.last[i];
      const verdict = (n) => (n == null ? null : `${n} hit${n === 1 ? '' : 's'} (−${n * 10} HP) ${n === 1 ? '✓' : '✗'}`);
      const lanes = [
        { label: 'damage whenever the sprites overlap', good: false, verdict: verdict(hits(0)), verdictGood: hits(0) === 1, caption: 'wind-up and retracting blade both deal damage, again on every overlapping frame' },
        { label: 'hitbox on active frames, one hit per swing', good: true, verdict: verdict(hits(1)), verdictGood: hits(1) === 1, caption: 'the pink hitbox exists only while active; the green hurtbox is smaller than the sprite' },
      ];
      const box = (ctx, x, y, width, height, color, fill = '22') => {
        ctx.fillStyle = color + fill; ctx.fillRect(x, y, width, height);
        ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(x, y, width, height); ctx.lineWidth = 1;
      };
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const ground = 126, blade = ground - 28;
        U.world(ctx, 0, 0, w, h, { theme: 'desert', line: ground, ground: true, seed: 5 });
        const attacker = 150 + (phase === 'active' ? 12 : phase === 'startup' ? -6 : 0), defender = 284 + (1 - S.rec[i]) * 16;
        U.shadow(ctx, defender, ground, 0, 48);
        U.hero(ctx, defender, ground, { kind: 'brute', h: 62, color: C.violet, face: -1, lean: (1 - S.rec[i]) * 0.25, flash: S.flash[i] > 0 });
        U.shadow(ctx, attacker, ground, 0, 30);
        U.hero(ctx, attacker, ground, { h: 48, color: C.accent, lean: { active: 0.22, startup: -0.18 }[phase] ?? 0.06 });
        U.blade(ctx, attacker + 10, blade + 8, 0, reach + 20);
        U.fx.draw(ctx, S.sparks[i]);
        if (i) {
          box(ctx, attacker - 10, ground - 38, 20, 38, C.info, '1a');
          box(ctx, defender - 12, ground - 42, 24, 42, C.info, '1a');
          box(ctx, defender - 18, ground - 52, 36, 52, C.good);
          if (phase === 'active') box(ctx, attacker + 18, blade - 6, reach + 12, 26, C.bad, '55');
        } else {
          box(ctx, attacker - 18, ground - 52, 40 + reach, 52, C.bad);
          box(ctx, defender - 28, ground - 64, 56, 64, C.bad);
        }

        const hp = Math.max(0, 100 - S.per[i] * 10);
        U.panel(ctx, 392, 40, 232, 38);
        U.text(ctx, 'brute HP', 402, 56, C.mute, 10);
        U.text(ctx, `${hp}`, 614, 56, hp > 80 ? C.good : C.bad, 11, 'right');
        U.bar(ctx, 402, 62, 212, 8, hp / 100, hp > 80 ? C.good : C.bad);

        const left = 132, frame = Math.min(16, 480 / total), top = 140;
        U.panel(ctx, 12, 134, w - 24, 24);
        U.text(ctx, `${phase}`, 22, 150, { startup: C.yellow, active: C.bad, recovery: C.blue }[phase] || C.mute, 11);
        [[0, P.su, C.yellow], [P.su, P.ac, C.bad], [P.su + P.ac, P.re, C.blue]].forEach(([from, count, color]) => {
          ctx.fillStyle = color;
          for (let k = 0; k < count; k++) ctx.fillRect(left + (from + k) * frame, top, frame - 2, 10);
        });
        ctx.fillStyle = C.ink;
        S.pops[i].forEach((f) => ctx.fillRect(left + f * frame + 2, top + 12, frame - 6, 3));
        if (S.f < total) ctx.fillRect(left + S.f * frame, top - 4, 3, 18);
      });
    },
  });
})();
