(() => {
  const { U, define } = window.Demo; const { C } = U;

  // ---------- Chunk streaming ----------
  const CK = 22, KW = 28, KH = 7, ckey = (x, y) => y * 100 + x;
  let map = null;
  const terrain = () => (map ??= U.biomes(document.createElement('canvas'), (KW * CK) / 2, (KH * CK) / 2, (x, y) => U.vnoise(x / 35, y / 35, 3) * 0.7 + U.vnoise(x / 9, y / 9, 4) * 0.3));
  define('chunk-streaming', {
    h: 440, play: { controls: 'arrow keys or hold a side to walk', tap: 'steer' }, hint: 'A world cut into squares. Each one takes time to load, and only a few load at once.',
    params: [{ k: 'load', label: 'Load radius', min: 1, max: 3, step: 1, v: 2, unit: ' chunks' }, { k: 'hyst', label: 'Extra unload distance (bottom)', min: 0, max: 3, step: 1, v: 1, unit: ' chunks' },
      { k: 'io', label: 'Loads at once', min: 1, max: 8, step: 1, v: 3 }, { k: 'lt', label: 'Time per load', min: 0.05, max: 1.5, step: 0.05, v: 0.3, unit: ' s' }],
    init: () => ({ t: 0, x: 14 * CK, y: 3.5 * CK, dir: [1, 0], L: [0, 1].map(() => { const ch = new Map(); for (let y = 0; y < KH; y++) for (let x = 11; x <= 17; x++) ch.set(ckey(x, y), { s: 'loaded', p: 1 }); return { ch, q: [], gone: new Map(), reloads: [], loads: [], hist: [], flash: new Map() }; }) }),
    update(S, dt, P, I) {
      S.t += dt; const px = S.x, py = S.y;
      if (I.auto) { const ph = S.t % 16; if (ph < 5) { S.x = 14 * CK + 9 * Math.sin(S.t * 4); S.y = 3.5 * CK + 6 * Math.sin(S.t * 1.3); } else { const u = ph - 5; S.x = 14 * CK + 9 + 250 * Math.sin(u * 0.19); S.y = 3.5 * CK + 50 * Math.sin(u * 0.38); } }
      else { S.x += ((I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0)) * 150 * dt; S.y += ((I.keys.has('ArrowDown') ? 1 : 0) - (I.keys.has('ArrowUp') ? 1 : 0)) * 150 * dt; }
      S.x = U.clamp(S.x, 4, KW * CK - 4); S.y = U.clamp(S.y, 4, KH * CK - 4);
      const vx = S.x - px, vy = S.y - py, vl = Math.hypot(vx, vy); if (vl > 0.3) { const k = Math.min(1, dt * 6); S.dir = [U.lerp(S.dir[0], vx / vl, k), U.lerp(S.dir[1], vy / vl, k)]; const l = Math.hypot(...S.dir) || 1; S.dir = [S.dir[0] / l, S.dir[1] / l]; }
      const pcx = Math.floor(S.x / CK), pcy = Math.floor(S.y / CK), cheb = (cx, cy) => Math.max(Math.abs(cx - pcx), Math.abs(cy - pcy));
      S.L.forEach((L, i) => {
        const lr = P.load, ur = i ? P.load + P.hyst : P.load;
        for (let dy = -lr; dy <= lr; dy++) for (let dx = -lr; dx <= lr; dx++) { const cx = pcx + dx, cy = pcy + dy; if (cx < 0 || cy < 0 || cx >= KW || cy >= KH) continue; const k = ckey(cx, cy); if (!L.ch.has(k) && !L.q.includes(k)) L.q.push(k); }
        L.q = L.q.filter((k) => cheb(k % 100, (k / 100) | 0) <= lr);
        if (i) { const pr = (k) => { const cx = (k % 100) + 0.5, cy = ((k / 100) | 0) + 0.5, dx = cx - S.x / CK, dy = cy - S.y / CK, d = Math.hypot(dx, dy) || 1; return d - ((dx * S.dir[0] + dy * S.dir[1]) / d > 0.4 ? 1.2 : 0); }; L.q.sort((a, b) => pr(a) - pr(b)); }
        let busy = 0; for (const c of L.ch.values()) if (c.s === 'loading') busy++;
        while (busy < P.io && L.q.length) { const k = L.q.shift(); L.ch.set(k, { s: 'loading', p: 0 }); L.loads.push(S.t); busy++; if (S.t - (L.gone.get(k) ?? -9) < 2) { L.reloads.push(S.t); L.flash.set(k, S.t); } }
        for (const [k, c] of L.ch) { if (cheb(k % 100, (k / 100) | 0) > ur) { L.ch.delete(k); L.gone.set(k, S.t); } else if (c.s === 'loading') { c.p += dt / P.lt; if (c.p >= 1) c.s = 'loaded'; } }
        let miss = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const cx = pcx + dx, cy = pcy + dy; if (cx < 0 || cy < 0 || cx >= KW || cy >= KH) continue; const c = L.ch.get(ckey(cx, cy)); if (!c || c.s !== 'loaded') miss++; }
        L.hist.push([S.t, dt, miss > 0]); L.miss = miss;
        const old = (a) => a.filter((t) => S.t - t < 5); L.loads = old(L.loads); L.reloads = old(L.reloads); L.hist = L.hist.filter((h) => S.t - h[0] < 5);
      });
    },
    draw(ctx, S, P, W, H) {
      const image = terrain(), ox = 12, oy = 30, width = KW * CK, height = KH * CK, pcx = Math.floor(S.x / CK), pcy = Math.floor(S.y / CK);
      const stats = S.L.map((L) => {
        const total = L.hist.reduce((sum, e) => sum + e[1], 0) || 1, holes = Math.round((L.hist.reduce((sum, e) => sum + (e[2] ? e[1] : 0), 0) / total) * 100);
        return { holes, reloads: L.reloads.length, resident: [...L.ch.values()].filter((c) => c.s === 'loaded').length, good: L.reloads.length <= 2 && holes <= 12 };
      });
      const verdict = (s) => `${s.reloads} squares loaded twice${s.holes ? `, gaps ${s.holes}% of the time` : ''}`;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'load and drop at the same distance', good: stats[0].good, verdict: verdict(stats[0]), caption: 'near a border the same land is loaded and dropped again and again (pink flash)' },
        { label: 'keep the old land a little longer', good: stats[1].good, verdict: verdict(stats[1]), caption: 'land is only dropped outside the pink square, and the land ahead comes first' },
      ], (ctx, w, h, i) => {
        const L = S.L[i], at = (k) => [ox + (k % 100) * CK, oy + Math.floor(k / 100) * CK];
        ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, width, height); ctx.clip();
        ctx.fillStyle = C.bg; ctx.fillRect(ox, oy, width, height);
        for (let y = 0; y < KH; y++) for (let x = 0; x < KW; x++) { ctx.fillStyle = C.grid; ctx.fillRect(ox + x * CK + CK / 2 - 1, oy + y * CK + CK / 2 - 1, 2, 2); }
        ctx.imageSmoothingEnabled = false;
        for (const [k, chunk] of L.ch) {
          const [x, y] = at(k), cx = k % 100, cy = Math.floor(k / 100), ready = chunk.s === 'loaded' ? 1 : Math.min(1, chunk.p);
          if (ready < 1) { U.shape(ctx, x + 1, y + 1, CK - 2, CK - 2, C.bg2, C.yellow); }
          const part = Math.round(CK * ready / 2) * 2;
          if (part) ctx.drawImage(image, (cx * CK) / 2, (cy * CK + CK - part) / 2, CK / 2, part / 2, x, y + CK - part, CK, part);
          if (ready === 1 && U.hash(cx, cy, 8) > 0.62) {
            const v = U.vnoise(cx * 11 / 35, cy * 11 / 35, 3); if (v > 0.45 && v < 0.75) U.prop(ctx, 'tree', x + CK / 2, y + CK - 3, 18);
          }
          const flash = L.flash.get(k);
          if (flash != null && S.t - flash < 0.8) { ctx.globalAlpha = 0.75 * (1 - (S.t - flash) / 0.8); ctx.fillStyle = C.bad; ctx.fillRect(x, y, CK, CK); ctx.globalAlpha = 1; }
        }
        ctx.imageSmoothingEnabled = true;
        L.q.slice(0, P.io * 3).forEach((k, n) => { const [x, y] = at(k); U.text(ctx, String(n + 1), x + CK / 2, y + CK / 2 + 4, C.yellow, 11, 'center', U.MONO); });
        const ring = (r, color) => {
          const x0 = ox + (pcx - r) * CK, y0 = oy + (pcy - r) * CK, size = (2 * r + 1) * CK;
          ctx.fillStyle = color;
          for (let d = 0; d < size; d += 8) { ctx.fillRect(x0 + d, y0, 4, 2); ctx.fillRect(x0 + d, y0 + size - 2, 4, 2); ctx.fillRect(x0, y0 + d, 2, 4); ctx.fillRect(x0 + size - 2, y0 + d, 2, 4); }
        };
        ring(P.load, C.ink); if (i && P.hyst) ring(P.load + P.hyst, C.bad);
        const x = ox + S.x, y = oy + S.y + 10;
        U.shadow(ctx, x, y - 1, 0, 18);
        U.hero(ctx, x, y, { h: 24, color: L.miss ? C.bad : C.accent, face: S.dir[0] < 0 ? -1 : 1, run: S.t * 14, hurt: L.miss > 0 });
        ctx.restore();
        if (L.miss) U.tag(ctx, x, y - 34, 'gap!', C.bad);
      });
    },
  });

  // ---------- Steering behaviors ----------
  const ROCKS = [[200, 70, 18], [250, 125, 22], [330, 60, 16], [380, 115, 20], [440, 80, 14], [300, 160, 12]];
  // RESPONSE, 1/s: below 4 * top speed / slowing radius (4 * 120 / 50) a robot overshoots the flag and circles it.
  const RESPONSE = 10, APART = 120;
  define('steering-behaviors', {
    h: 440, tip: 'Move the pointer to carry the flag', hint: 'Robots walk to the flag. Follow the first robot below: the white line is the speed it wants, the yellow line is the small push that turns its real speed toward it. Inside the dotted ring it wants less and less, so it brakes.',
    params: [{ k: 'n', label: 'Units', min: 1, max: 40, step: 1, v: 16, reset: true }, { k: 'force', label: 'Max force', min: 50, max: 1500, step: 25, v: 450, unit: ' px/s²' },
      { k: 'slow', label: 'Arrive: slowing radius', min: 0, max: 10, step: 0.5, v: 5, unit: ' unit widths' }, { k: 'sep', label: 'Separation radius', min: 0, max: 5, step: 0.25, v: 2.25, unit: ' unit widths' },
      { k: 'avoid', label: 'Obstacle avoidance', type: 'bool', v: true }, { k: 'show', label: 'Show forces', type: 'bool', v: true }],
    init: (P) => ({ t: 0, side: 0, tg: [560, 100], next: 0, u: [0, 1].map(() => Array.from({ length: P.n }, (_, i) => ({ x: 40 + (i % 4) * 14, y: 70 + Math.floor(i / 4) * 14, vx: 0, vy: 0, f: [0, 0], des: [0, 0], trail: [], stuck: 0, lx: 0, ly: 0 }))) }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, UW = 10, MS = 120, LH = 220;
      if (m.inside) S.tg = [U.clamp(m.x, 20, 620), U.clamp(m.y % LH, 40, 180)]; else if (S.t > S.next) { S.next = S.t + 6; S.side ^= 1; S.tg = S.side ? [585, 60 + ((S.t * 37) % 90)] : [45, 70 + ((S.t * 53) % 90)]; }
      S.u.forEach((us, i) => us.forEach((u, j) => {
        const dx = S.tg[0] - u.x, dy = S.tg[1] - u.y, d = Math.hypot(dx, dy) || 1e-6; u.f = [0, 0]; u.des = [0, 0];
        if (i === 0) { if (d > 3) { u.vx = (dx / d) * MS; u.vy = (dy / d) * MS; } else u.vx = u.vy = 0; }
        else {
          const sr = P.slow * UW, sp = sr > 0 && d < sr ? MS * (d / sr) : MS; u.des = [(dx / d) * sp, (dy / d) * sp]; let fx = (u.des[0] - u.vx) * RESPONSE, fy = (u.des[1] - u.vy) * RESPONSE;
          const R = P.sep * UW; us.forEach((o) => { if (o === u) return; const ox = u.x - o.x, oy = u.y - o.y, od = Math.hypot(ox, oy); if (od > 0 && od < R) { fx += (ox / od) * (R - od) * APART; fy += (oy / od) * (R - od) * APART; } });
          if (P.avoid) { const v = Math.hypot(u.vx, u.vy) || 1, hx = u.vx / v, hy = u.vy / v, look = 30 + v * 0.5;
            for (const [rx, ry, rr] of ROCKS) { const ox = rx - u.x, oy = ry - u.y, ahead = ox * hx + oy * hy, side = ox * -hy + oy * hx; if (ahead > 0 && ahead < look + rr && Math.abs(side) < rr + 8) { const push = (1 - ahead / (look + rr)) * 2400, s = side > 0 ? -1 : 1; fx += -hy * push * s; fy += hx * push * s; } } }
          u.f = [fx, fy]; const fl = Math.hypot(fx, fy); if (fl > P.force) { fx = (fx / fl) * P.force; fy = (fy / fl) * P.force; }
          u.vx += fx * dt; u.vy += fy * dt; const vl = Math.hypot(u.vx, u.vy); if (vl > MS) { u.vx = (u.vx / vl) * MS; u.vy = (u.vy / vl) * MS; }
        }
        u.x += u.vx * dt; u.y += u.vy * dt;
        for (const [rx, ry, rr] of ROCKS) { const ox = u.x - rx, oy = u.y - ry, od = Math.hypot(ox, oy), min = rr + 5; if (od < min) { u.x = rx + (ox / (od || 1)) * min; u.y = ry + (oy / (od || 1)) * min; u.hit = S.t; } }
        u.x = U.clamp(u.x, 16, 624); u.y = U.clamp(u.y, 32, 190);
        if (j === 0 || S.t % 0.1 < dt) { u.trail.push([u.x, u.y]); if (u.trail.length > 30) u.trail.shift(); }
        const moved = Math.hypot(u.x - u.lx, u.y - u.ly); u.lx = u.x; u.ly = u.y; u.stuck = S.t - u.hit < 0.1 && d > 25 && moved < MS * dt * 0.25 ? u.stuck + dt : 0;
      }));
    },
    draw(ctx, S, P, W, H) {
      const stats = S.u.map((units) => ({ stacked: units.filter((a) => units.some((b) => b !== a && Math.hypot(a.x - b.x, a.y - b.y) < 7)).length, stuck: units.filter((u) => u.stuck > 0.4).length }));
      const say = (s) => [s.stuck ? `${s.stuck} stuck on rocks` : null, s.stacked ? `${s.stacked} stacked` : null].filter(Boolean).join(', ');
      const calm = !stats[1].stuck && stats[1].stacked < 3;
      U.lanes(ctx, H, [
        { label: 'straight to the flag', good: false, verdict: say(stats[0]) || 'instant turns', caption: 'every robot points its speed at the flag, scrapes along the rocks and ends up on top of its friends' },
        { label: 'small pushes added together', good: calm, verdict: say(stats[1]) || 'nobody stuck', caption: 'one push to the flag, one away from rocks, one away from friends; inside the dotted ring they brake' },
      ], (ctx, w, h, i) => {
        const color = i ? C.accent : C.bad, [tx, ty] = S.tg;
        U.field(ctx, 0, 0, w, h, { seed: 3 });
        for (const u of S.u[i]) U.trail(ctx, u.trail, U.mix('#4f7f4a', C.bg, 0.25), 2);
        if (i && P.slow) for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; ctx.fillStyle = C.ink; ctx.fillRect(tx + Math.cos(a) * P.slow * 10, ty + Math.sin(a) * P.slow * 10, 2, 2); }
        const things = [
          ...ROCKS.map(([x, y, r]) => ({ y: y + r, paint: () => { U.shadow(ctx, x, y + r * 0.7, 0, r * 2.6); U.prop(ctx, 'rock', x, y + r * 0.8, r * 1.7); } })),
          { y: ty, paint: () => { U.shadow(ctx, tx, ty); U.prop(ctx, 'flag', tx + 8, ty, 34, { color: C.accent }); } },
          ...S.u[i].map((u, k) => ({ y: u.y, paint: () => {
            const speed = Math.hypot(u.vx, u.vy);
            U.shadow(ctx, u.x, u.y + 5, 0, 14);
            U.hero(ctx, u.x, u.y + 6, { h: 19, color, face: u.vx < 0 ? -1 : 1, run: speed > 12 ? S.t * 16 + k : null, hurt: u.stuck > 0.4 });
          } })),
        ];
        things.sort((a, b) => a.y - b.y).forEach((thing) => thing.paint());
        const first = S.u[i][0];
        if (P.show && first) {
          const at = (vx, vy, k) => [first.x + vx * k, first.y - 4 + vy * k];
          if (i) {
            U.pixelLine(ctx, first.x, first.y - 4, ...at(...first.des, 0.35), C.ink, 2);
            const size = Math.hypot(...first.f), k = size > 5 ? Math.min(40, size * 0.06) / size : 0;
            if (k) U.pixelLine(ctx, first.x, first.y - 4, ...at(...first.f, k), C.yellow, 4);
          } else U.pixelLine(ctx, first.x, first.y - 4, ...at(first.vx, first.vy, 0.35), C.ink, 2);
        }
      });
    },
  });

  // ---------- Particle system ----------
  define('particle-system', {
    h: 300, tip: 'Move the pointer to move the fire', hint: 'Move the pointer to move the fire. The squares in the ground are the particles: lit ones are in use.',
    params: [{ k: 'rate', label: 'Emission rate', min: 0, max: 800, step: 10, v: 150, unit: ' /s' }, { k: 'life', label: 'Lifetime', min: 0.2, max: 3, step: 0.1, v: 1.2, unit: ' s' },
      { k: 'spread', label: 'Spread', min: 0, max: 180, step: 1, v: 25, unit: '°' }, { k: 'speed', label: 'Initial speed', min: 0, max: 400, step: 10, v: 200, unit: ' px/s' },
      { k: 'grav', label: 'Gravity', min: -400, max: 800, step: 10, v: 250, unit: ' px/s²' }, { k: 'drag', label: 'Drag', min: 0, max: 5, step: 0.1, v: 0.6 }, { k: 'pool', label: 'Pool size', min: 50, max: 1500, step: 50, v: 300, reset: true }],
    init: (P) => ({ t: 0, acc: 0, ex: 212, ey: 242, pool: Array.from({ length: P.pool }, () => ({ on: false })), starved: 0 }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse; if (m.inside) { S.ex = m.x; S.ey = m.y; } else { S.ex = 212 + Math.sin(S.t * 0.7) * 140; S.ey = 242; }
      S.acc += P.rate * dt; let free = 0;
      while (S.acc >= 1) { S.acc -= 1; const p = S.pool.find((q, i) => !q.on && i >= free); if (!p) { S.starved++; continue; }
        const a = -Math.PI / 2 + ((Math.random() - 0.5) * P.spread * Math.PI) / 180, v = P.speed * (0.7 + Math.random() * 0.6);
        Object.assign(p, { on: true, x: S.ex, y: S.ey, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: P.life * (0.7 + Math.random() * 0.6) }); }
      S.pool.forEach((p) => { if (!p.on) return; p.age += dt; if (p.age >= p.life) { p.on = false; return; } p.vy += P.grav * dt; const k = Math.exp(-P.drag * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; });
    },
    draw(ctx, S, P, W, H) {
      const alive = S.pool.filter((p) => p.on).length, need = Math.round(P.rate * P.life * 1.3);
      U.lanes(ctx, H, [{ label: `a fire made of ${S.pool.length} particles`, good: null, verdict: S.starved ? `ran out ${S.starved} times` : `${alive} in use`, verdictGood: !S.starved,
        caption: S.starved ? `this fire needs about ${need}: raise the pool or lower the rate` : 'a particle that dies goes back to the pool and is used again, so nothing new is created' }], (ctx, w, h) => {
        const ground = h - 46, flicker = Math.sin(S.t * 13) * 5;
        U.world(ctx, 0, 0, w, h, { theme: 'night', line: ground, ground: true, seed: 7 });
        U.glow(ctx, S.ex, S.ey - 16, 150 + flicker, '#ff9d42', P.rate ? 0.4 : 0);
        U.hero(ctx, S.ex - 64, ground, { h: 34, color: C.info }); U.hero(ctx, S.ex + 60, ground, { h: 30, color: C.pink, face: -1 });
        const ramp = [[0.14, '#fff3cf'], [0.32, C.yellow], [0.52, '#ff9d42'], [0.72, '#e0562f'], [2, '#6b5a5c']];
        for (const p of S.pool) {
          if (!p.on) continue;
          const u = p.age / p.life, size = Math.round(U.lerp(4, 1.5, u)) * 2;
          ctx.globalAlpha = u > 0.72 ? (1 - u) / 0.28 * 0.7 : 1;
          ctx.fillStyle = ramp.find(([end]) => u < end)[1];
          ctx.fillRect(Math.round(p.x / 2) * 2 - size / 2, Math.round(p.y / 2) * 2 - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
        U.pixelLine(ctx, S.ex - 14, S.ey + 10, S.ex + 14, S.ey + 2, '#5b3a2b', 6); U.pixelLine(ctx, S.ex - 14, S.ey + 2, S.ex + 14, S.ey + 10, '#7a4d34', 6);

        const cols = 100, cell = (w - 40) / cols;
        S.pool.slice(0, cols * 4).forEach((p, k) => {
          ctx.fillStyle = p.on ? ramp.find(([end]) => p.age / p.life < end)[1] : C.bg + '88';
          ctx.fillRect(20 + (k % cols) * cell, ground + 9 + Math.floor(k / cols) * 6, cell - 2, 4);
        });
      });
    },
  });

  // ---------- Finite state machine ----------
  const STATES = { Idle: [52, 84], Run: [134, 46], Jump: [222, 46], Fall: [222, 122], Attack: [134, 122] };
  const TABLE = { Idle: { move: 'Run', jump: 'Jump', attack: 'Attack' }, Run: { stop: 'Idle', jump: 'Jump', attack: 'Attack' }, Jump: { apex: 'Fall' }, Fall: { land: 'Idle' }, Attack: { done: 'Idle' } };
  define('state-machine', {
    h: 400, play: { controls: '← → to run, Space or tap to jump, X to attack', tap: 'Space' }, hint: 'Both robots get the same inputs. Take over and try to attack in the air.',
    params: [{ k: 'iv', label: 'Event interval', min: 0.3, max: 2, step: 0.1, v: 0.7, unit: ' s' }],
    init: () => ({
      s: 'Idle', t: 0, next: 0.4, k: 0, log: [], edge: null, et: 0, st: 0,
      flags: { run: false, jump: false, atk: false, jt: 0, at: 0, bugs: 0, lastBug: '' },
      hero: [{ x: 470, y: 0, run: 0 }, { x: 470, y: 0, run: 0 }],
    }),
    update(S, dt, P, I) {
      S.t += dt; S.et -= dt; S.st += dt;
      // Boolean flag timers (naive lane)
      if (S.flags.jump) { S.flags.jt += dt; if (S.flags.jt > 0.85) { S.flags.jump = false; S.flags.jt = 0; } }
      if (S.flags.atk) { S.flags.at += dt; if (S.flags.at > 0.45) { S.flags.atk = false; S.flags.at = 0; } }
      const fire = (ev) => {
        // Naive boolean logic: each input blindly flips its own flag
        const f = S.flags;
        if (ev === 'move') f.run = true;
        if (ev === 'stop') f.run = false;
        if (ev === 'jump') { f.jump = true; f.jt = 0; }
        if (ev === 'attack') { f.atk = true; f.at = 0; }
        if (f.jump && f.atk) { f.bugs++; f.lastBug = 'isJumping && isAttacking!'; }
        else if (ev === 'jump' && S.s === 'Fall') { f.bugs++; f.lastBug = 'air-jumped while falling!'; }
        // Clean FSM table lookup
        const to = TABLE[S.s][ev];
        S.log.unshift({ ev, from: S.s, to }); S.log.length = Math.min(S.log.length, 5);
        if (to) { S.edge = [S.s, to]; S.et = 0.5; S.s = to; S.st = 0; }
      };
      if (S.s === 'Jump' && S.st > 0.42) fire('apex');
      if (S.s === 'Fall' && S.st > 0.42) fire('land');
      if (S.s === 'Attack' && S.st > 0.4) fire('done');
      if (I.auto) {
        const script = ['move', 'jump', 'attack', 'jump', 'move', 'attack', 'jump', 'stop', 'move', 'attack'];
        if (S.t > S.next) { S.next = S.t + P.iv; fire(script[S.k++ % script.length]); }
      } else {
        if (I.pressed.has('ArrowLeft') || I.pressed.has('ArrowRight')) fire('move');
        if (I.pressed.has('Space')) fire('jump');
        if (I.pressed.has('KeyX')) fire('attack');
        if (S.s === 'Run' && !I.keys.has('ArrowLeft') && !I.keys.has('ArrowRight')) fire('stop');
      }
      // Animate both miniature heroes
      const h0 = S.hero[0], h1 = S.hero[1];
      if (S.flags.run) h0.run += dt * 16;
      h0.y = S.flags.jump ? Math.sin(U.clamp(S.flags.jt / 0.85, 0, 1) * Math.PI) * 38 : 0;
      if (S.s === 'Run') h1.run += dt * 16;
      h1.y = S.s === 'Jump' ? Math.sin(U.clamp(S.st / 0.42, 0, 1) * Math.PI * 0.5) * 38
        : S.s === 'Fall' ? Math.cos(U.clamp(S.st / 0.42, 0, 1) * Math.PI * 0.5) * 38 : 0;
    },
    draw(ctx, S, P, W, H) {
      const f = S.flags, illegal = f.jump && f.atk;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'three separate switches', good: false, verdict: `${f.bugs} impossible ${f.bugs === 1 ? 'mix' : 'mixes'}`, caption: 'nothing stops jumping and attacking at the same time' },
        { label: 'one state at a time', good: true, verdict: 'never in two states', caption: 'only the lines on the map can happen, so every other button press is ignored' },
      ], (ctx, w, h, i) => {
        const ground = h - 36, left = 428, cx = 532, y = ground - S.hero[i].y, running = i ? S.s === 'Run' : f.run, attacking = i ? S.s === 'Attack' : f.atk, air = S.hero[i].y > 1;
        ctx.save(); ctx.translate(left, 0);
        U.world(ctx, 0, 0, w - left, h, { theme: 'dusk', line: ground, ground: true, camera: running ? S.hero[i].run * 6 : 0, seed: 5 });
        ctx.restore();
        const glitch = !i && illegal, jitter = glitch ? Math.sin(S.t * 70) * 5 : 0, since = i ? S.st : f.at, u = U.clamp(since / 0.4, 0, 1);
        const body = { h: 44, color: i ? C.good : glitch ? C.bad : C.accent, run: running ? S.hero[i].run : null, air, lean: attacking ? 0.25 : running ? 0.1 : 0 };
        U.shadow(ctx, cx, ground, S.hero[i].y, 30);
        if (glitch) { U.hero(ctx, cx - 9 + jitter, y, { ...body, alpha: 0.5, color: C.info }); U.hero(ctx, cx + 9 - jitter, y, { ...body, alpha: 0.5, color: C.pink }); }
        U.hero(ctx, cx + jitter, y, { ...body, hurt: glitch });
        if (attacking) {
          const angle = -1.5 + Math.min(1, u * 2) * 2;
          U.blade(ctx, cx + 14 + jitter, y - 18, angle, 44);
          if (!glitch && u > 0.2 && u < 0.7) for (let k = 0; k < 7; k++) { const a = -1.3 + k * 0.26; ctx.fillStyle = C.ink; ctx.fillRect(cx + 14 + Math.cos(a) * 44, y - 18 + Math.sin(a) * 44, 4, 4); }
        }
        U.tag(ctx, cx, Math.max(48, y - 54), glitch ? 'glitch!' : i ? S.s : [f.jump && 'jump', f.atk && 'attack', f.run && 'run'].filter(Boolean).join(' + ') || 'idle', glitch ? C.bad : i ? C.good : C.ink);
        if (!i) {
          [['running', f.run], ['jumping', f.jump], ['attacking', f.atk]].forEach(([name, on], k) => {
            const x = 20 + k * 134, tone = on ? (illegal && k ? C.bad : C.accent) : C.line;
            U.shape(ctx, x, 78, 122, 46, on ? U.mix(tone, C.bg, 0.72) : C.bg2, tone);
            U.text(ctx, name, x + 12, 105, C.ink, 12);
            ctx.fillStyle = C.bg; ctx.fillRect(x + 84, 94, 28, 14); ctx.fillStyle = on ? tone : C.line; ctx.fillRect(x + (on ? 99 : 86), 96, 11, 10);
          });
          return;
        }
        const place = ([x, y]) => [x * 1.75 - 29, y];
        for (const [from, events] of Object.entries(TABLE)) for (const to of Object.values(events)) {
          const [x1, y1] = place(STATES[from]), [x2, y2] = place(STATES[to]), hot = S.et > 0 && S.edge?.[0] === from && S.edge[1] === to;
          const a = Math.atan2(y2 - y1, x2 - x1), px = -Math.sin(a) * 6, py = Math.cos(a) * 6, reach = Math.abs(Math.cos(a)) > 0.8 ? 32 : 24;
          const ax = x1 + Math.cos(a) * reach + px, ay = y1 + 12 + Math.sin(a) * reach * 0.8 + py, bx = x2 - Math.cos(a) * reach + px, by = y2 + 12 - Math.sin(a) * reach * 0.8 + py;
          U.pixelLine(ctx, ax, ay, bx, by, hot ? C.good : C.line, hot ? 4 : 2);
          ctx.fillStyle = hot ? C.good : C.line; ctx.fillRect(bx - 4, by - 4, 8, 8);
        }
        for (const [name, spot] of Object.entries(STATES)) {
          const [x, sy] = place(spot);
          const on = name === S.s;
          U.shape(ctx, x - 29, sy - 2, 58, 28, on ? C.good : C.bg2, on ? C.ink : C.line);
          U.text(ctx, name, x, sy + 17, on ? C.bg : C.ink, 11, 'center');
        }
      });
    },
  });

  // ---------- A* pathfinding ----------
  const GW = 33, GH = 7, CS = 17, X0 = 38, Y0 = 26, START = [1, 3], GOAL = [31, 3];
  function search(walls, h8, weight, useH) {
    const key = (x, y) => y * GW + x, g = new Map([[key(...START), 0]]), parent = new Map(), open = [START], closed = new Set(), order = [];
    const hf = (x, y) => { if (!useH) return 0; const dx = Math.abs(x - GOAL[0]), dy = Math.abs(y - GOAL[1]); return h8 ? Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy) : dx + dy; };
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) { const a = open[i], b = open[bi], fa = g.get(key(...a)) + weight * hf(...a), fb = g.get(key(...b)) + weight * hf(...b); if (fa < fb - 1e-9 || (Math.abs(fa - fb) < 1e-9 && hf(...a) < hf(...b))) bi = i; }
      const cur = open.splice(bi, 1)[0], ck = key(...cur); if (closed.has(ck)) continue; closed.add(ck); order.push(cur);
      if (cur[0] === GOAL[0] && cur[1] === GOAL[1]) { const path = [cur]; let k = ck; while (parent.has(k)) { k = parent.get(k); path.push([k % GW, Math.floor(k / GW)]); } return { order, path, cost: g.get(ck) }; }
      const dirs = h8 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of dirs) { const nx = cur[0] + dx, ny = cur[1] + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH || walls.has(key(nx, ny))) continue; if (dx && dy && (walls.has(key(cur[0] + dx, cur[1])) || walls.has(key(cur[0], cur[1] + dy)))) continue;
        const ng = g.get(ck) + (dx && dy ? Math.SQRT2 : 1), nk = key(nx, ny); if (!g.has(nk) || ng < g.get(nk)) { g.set(nk, ng); parent.set(nk, ck); open.push([nx, ny]); } }
    }
    return { order, path: null };
  }
  define('pathfinding', {
    h: 340, tip: 'Click the map to add or remove walls', hint: 'Click cells in either lane to add or remove walls. Both sides have the same map, the same start and the same chest. Shaded cells were explored.',
    params: [{ k: 'w', label: 'Heuristic weight', min: 0, max: 3, step: 0.1, v: 1, reset: true }, { k: 'd8', label: '8-way movement (octile)', type: 'bool', v: false, reset: true }, { k: 'sp', label: 'Animation speed', min: 10, max: 400, step: 10, v: 70, unit: ' nodes/s' }],
    init(P) { if (!this.walls) { this.walls = new Set(); for (let y = 0; y < 6; y++) this.walls.add(y * GW + 12); for (let y = 1; y < 7; y++) this.walls.add(y * GW + 21); }
      return { r: [search(this.walls, P.d8, 1, false), search(this.walls, P.d8, P.w, true)], n: 0, hold: 0 }; },
    update(S, dt, P, I) {
      if (I.mouse.clicked) { const cx = Math.floor((I.mouse.x - X0) / CS), cy = Math.floor(((I.mouse.y % 170) - Y0) / CS); if (cx >= 0 && cy >= 0 && cx < GW && cy < GH && !(cx === START[0] && cy === START[1]) && !(cx === GOAL[0] && cy === GOAL[1])) { const k = cy * GW + cx; this.walls.has(k) ? this.walls.delete(k) : this.walls.add(k); Object.assign(S, this.init(P)); return; } }
      const max = Math.max(...S.r.map((r) => r.order.length)); if (S.n < max) S.n += P.sp * dt; else { S.hold += dt; if (S.hold > 2.2) { S.n = 0; S.hold = 0; } }
    },
    draw(ctx, S, P, W, H) {
      const done = (i) => Math.floor(S.n) >= S.r[i].order.length, best = S.r[0].cost;
      const verdict = (i) => {
        const r = S.r[i];
        if (!r.path) return done(i) ? 'no path' : '';
        if (!done(i)) return `exploring… ${Math.floor(S.n)}`;
        return `explored ${r.order.length} cells${r.cost > best + 1e-6 ? ` · path ${Math.round((r.cost / best - 1) * 100)}% longer` : ''}`;
      };
      const good = S.r[1].path && S.r[1].cost <= best + 1e-6 && S.r[1].order.length < S.r[0].order.length;
      U.lanes(ctx, H, [
        { label: 'Dijkstra: search in every direction', good: false, verdict: verdict(0), verdictGood: false, caption: 'it finds the shortest path, but it also looks behind the start' },
        { label: 'A*: search toward the chest', good: true, verdict: verdict(1), verdictGood: good, caption: P.w > 1 ? 'it trusts the direction too much: faster, but the path may be longer' : P.w < 1 ? 'it trusts the direction less, so it looks more like Dijkstra' : 'the same shortest path with fewer squares' },
      ], (ctx, w, h, i) => {
        const r = S.r[i], n = Math.min(Math.floor(S.n), r.order.length), tone = i ? C.info : C.bad, center = ([x, y]) => [X0 + (x + 0.5) * CS, Y0 + (y + 0.5) * CS];
        U.field(ctx, 0, 0, w, h, { seed: 8 });
        for (let k = 0; k < n; k++) {
          const [x, y] = r.order[k], fresh = n - k < 14 && n < r.order.length;
          ctx.globalAlpha = fresh ? 0.95 : 0.6; ctx.fillStyle = fresh ? C.yellow : tone;
          ctx.fillRect(X0 + x * CS + 2, Y0 + y * CS + 2, CS - 3, CS - 3);
        }
        ctx.globalAlpha = 1;
        for (const k of this.walls) { const x = X0 + (k % GW) * CS, y = Y0 + Math.floor(k / GW) * CS; U.wall(ctx, x, y - 4, CS, CS + 4); }
        const [gx, gy] = center(GOAL), walk = r.path && n >= r.order.length ? U.clamp((S.hold || 0) / 1.9, 0, 1) : 0, path = r.path ? [...r.path].reverse() : [START];
        if (r.path && n >= r.order.length) U.curve(ctx, path.map(center), C.ink, 4);
        U.prop(ctx, walk >= 1 ? 'chestOpen' : 'chest', gx, gy + 8, 18);
        const at = walk * (path.length - 1), from = center(path[Math.floor(at)]), to = center(path[Math.min(path.length - 1, Math.floor(at) + 1)]);
        const x = U.lerp(from[0], to[0], at % 1), y = U.lerp(from[1], to[1], at % 1) + 8;
        U.shadow(ctx, x, y - 1, 0, 16);
        U.hero(ctx, x, y, { h: 22, color: C.accent, run: walk > 0 && walk < 1 ? S.hold * 20 : null, face: to[0] < from[0] ? -1 : 1 });
      });
    },
  });

  // ---------- Object pooling ----------
  define('object-pooling', {
    tip: 'Hold to fire a 400-shot-per-second burst',
    h: 340, fidelity: 'model',
    modelNote: 'Tracks real bullet allocations versus a fixed pool, but the 11 ms baseline and 110 ms GC pause spikes on the frame-time graph are modeled rather than measured from the browser’s garbage collector.',
    hint: 'The same bullets both ways. Top allocates a new object per shot; the garbage piles up until the collector pauses the game.',
    params: [{ k: 'rate', label: 'Fire rate', min: 10, max: 400, step: 10, v: 120, unit: ' /s' }, { k: 'pool', label: 'Pool size', min: 20, max: 400, step: 10, v: 150, reset: true }],
    init: (P) => ({ t: 0, acc: 0, b: [[], Array.from({ length: P.pool }, () => ({ on: false }))], garbage: 0, gc: 0, gcs: 0, allocs: 0, miss: 0, ft: [[], []], peak: [0, 0], rnd: U.rng(4) }),
    update(S, dt, P, I) {
      S.t += dt; S.acc += (I.mouse.down ? 400 : P.rate) * dt; const gy = 92 + Math.sin(S.t * 2.2) * 34; let spike = 0;
      while (S.acc >= 1) { S.acc -= 1;
        S.b[0].push({ x: 70, y: gy, on: true }); S.allocs++;
        const p = S.b[1].find((q) => !q.on); if (p) Object.assign(p, { on: true, x: 70, y: gy }); else S.miss++; }
      if (S.gc > 0) S.gc -= dt; else {
        S.b[0].forEach((b) => (b.x += 520 * dt)); const before = S.b[0].length; S.b[0] = S.b[0].filter((b) => b.x < 400); S.garbage += before - S.b[0].length;
        if (S.garbage > 400) { S.gc = 0.12; spike = 110; S.garbage = 0; S.gcs++; }
      }
      S.b[1].forEach((b) => { if (b.on) { b.x += 520 * dt; if (b.x >= 400) b.on = false; } });
      S.ft[0].push(11 + spike + S.rnd() * 1.5); S.ft[1].push(11 + S.rnd() * 1.5); S.ft.forEach((f, i) => { S.peak[i] = Math.max(S.peak[i], f[f.length - 1]); if (f.length > 300) f.shift(); });
    },
    draw(ctx, S, P, W, H) {
      const peak = S.peak;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'a new bullet for every shot', good: false, verdict: S.gcs ? `worst frame ${peak[0].toFixed(0)} ms` : 'memory is filling up', verdictGood: false, caption: `${S.allocs.toLocaleString('en')} bullets created, and the game stops when the old ones are cleaned` },
        { label: `${P.pool} bullets, used again and again`, good: !S.miss, verdict: S.miss ? `ran out ${S.miss} times` : `worst frame ${peak[1].toFixed(0)} ms`, verdictGood: !S.miss, caption: S.miss ? 'there are too few bullets for this weapon' : 'green squares are flying, dark ones are waiting for the next shot' },
      ], (ctx, w, h, i) => {
        const scene = 420, frozen = !i && S.gc > 0, color = i ? C.good : C.bad;
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, scene, h); ctx.clip();
        U.world(ctx, 0, 0, scene, h, { theme: 'space', line: h, sun: false, seed: 9 });
        U.planet(ctx, 338, 58, 22, C.violet);
        for (let k = 0; k < 5; k++) { const x = 440 - ((S.t * (40 + k * 14) + k * 97) % 480); U.prop(ctx, 'rock', x, 52 + k * 19, 12 + (k % 3) * 5, { rot: S.t * (k % 2 ? 1 : -1) }); }
        for (const b of S.b[i]) { if (!b.on) continue; const y = Math.round(b.y * 0.8 / 2) * 2; ctx.fillStyle = color; ctx.fillRect(b.x, y, 10, 4); ctx.fillStyle = C.ink; ctx.fillRect(b.x + 6, y, 4, 4); }
        const shipY = (92 + Math.sin(S.t * 2.2) * 34) * 0.8 + 2;
        ctx.fillStyle = C.accent; ctx.fillRect(18 - (S.t * 30 % 2 | 0) * 4, shipY - 3, 14, 6);
        U.prop(ctx, 'ship', 50, shipY + 17, 34);
        if (!i) {
          for (let k = 0; k < 60; k++) { ctx.fillStyle = k < (S.garbage / 400) * 60 ? (S.garbage > 300 ? C.bad : C.accent) : C.grid; ctx.fillRect(14 + k * 6.6, h - 33, 5.6, 8); }
          U.text(ctx, `garbage ${S.garbage}/400`, 14, h - 39, C.mute, 10);
        } else S.b[1].slice(0, 240).forEach((b, k) => { ctx.fillStyle = b.on ? C.good : C.grid; ctx.fillRect(14 + (k % 60) * 6.6, h - 42 + Math.floor(k / 60) * 6, 5.6, 5); });
        if (frozen) { ctx.globalAlpha = 0.6; ctx.fillStyle = C.bg; ctx.fillRect(0, 0, scene, h); ctx.globalAlpha = 1; U.tag(ctx, scene / 2, h / 2, 'GC pause: game frozen', C.bad); }
        ctx.restore();
        const left = scene + 16, span = w - left - 14, base = h - 28, Y = (ms) => base - (Math.min(ms, 130) / 130) * (base - 52), list = S.ft[i];
        U.text(ctx, 'ms per frame', left, 44, C.mute, 10);
        list.forEach((ms, k) => { const x = left + (k / 300) * span, slow = ms > 16.7; ctx.fillStyle = slow ? C.bad : color; ctx.globalAlpha = slow ? 1 : 0.7; ctx.fillRect(x, Y(ms), 2, base - Y(ms)); });
        ctx.globalAlpha = 1;
        ctx.fillStyle = C.accent; for (let x = 0; x < span; x += 8) ctx.fillRect(left + x, Y(16.7), 4, 2);
        U.text(ctx, '16.7', left + span, Y(16.7) - 5, C.accent, 10, 'right');
      });
    },
  });

  // ---------- Seeded noise ----------
  define('seeded-noise', {
    h: 360, tip: 'Drag the map to explore', hint: 'Drag the map to explore. Change the seed for another world, then change it back: the first world returns exactly.',
    params: [
      { k: 'seed', label: 'Seed', min: 1, max: 999, step: 1, v: 42 },
      { k: 'oct', label: 'Octaves', min: 1, max: 6, step: 1, v: 4 },
      { k: 'freq', label: 'Base frequency', min: 0.5, max: 6, step: 0.25, v: 2.25 },
      { k: 'pers', label: 'Persistence (amp ×)', min: 0.2, max: 0.8, step: 0.05, v: 0.5 },
      { k: 'lac', label: 'Lacunarity (freq ×)', min: 1.5, max: 3, step: 0.1, v: 2 },
      { k: 'pan', label: 'Scroll world', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, ox: 0, oy: 0, drag: null, key: '', img: null, white: null }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse;
      if (m.down && m.inside) {
        if (S.drag) { S.ox -= (m.x - S.drag[0]) * 0.004; S.oy -= (m.y - S.drag[1]) * 0.004; }
        S.drag = [m.x, m.y];
      } else {
        S.drag = null;
        if (P.pan) S.ox += dt * 0.12;
      }
    },
    draw(ctx, S, P, W, H) {
      const fbm = (x, y) => {
        let amplitude = 1, frequency = P.freq, sum = 0, total = 0;
        for (let o = 0; o < P.oct; o++) { sum += amplitude * U.vnoise(x * frequency, y * frequency, P.seed * 31 + o); total += amplitude; amplitude *= P.pers; frequency *= P.lac; }
        return sum / total;
      };
      const ox = Math.round(S.ox * 80) / 80, oy = Math.round(S.oy * 80) / 80, key = `${P.seed}|${P.oct}|${P.freq}|${P.pers}|${P.lac}|${ox}|${oy}`;
      S.img ??= document.createElement('canvas');
      if (S.key !== key) { S.key = key; U.biomes(S.img, 151, 68, (x, y) => fbm(ox + x / 151, oy + y / 100)); }
      U.clear(ctx, H);
      U.captions = [
        { color: C.bad, caption: 'random numbers have no shape, and they are different every time' },
        { color: C.good, caption: 'noise from a seed makes land and sea, and one small number stores the whole world' },
        { color: C.ink, caption: 'the dashed line is the piece of land shown from the side' },
      ];
      U.text(ctx, 'plain random', 14, 22, C.bad, 12);
      const roll = Math.floor(S.t * 6), tones = [C.bg2, C.line, C.mute, C.ink];
      for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) { ctx.fillStyle = tones[Math.floor(U.hash(x + roll * 17, y, 1) * 4)]; ctx.fillRect(14 + x * 8, 30 + y * 8, 8, 8); }
      U.text(ctx, 'seed', 14, 262, C.mute, 12);
      U.text(ctx, `${P.seed}`, 14, 296, C.accent, 30, 'left', U.MONO);

      const left = 170, top = 30, width = 453, height = 204, base = H - 2;
      U.text(ctx, 'noise from a seed', left, 22, C.good, 12);
      U.blit(ctx, S.img, left, top, width, height);
      ctx.fillStyle = C.ink; for (let x = 0; x < width; x += 10) ctx.fillRect(left + x, top + height / 2 - 1, 6, 2);
      ctx.save(); ctx.translate(left, 0);
      U.world(ctx, 0, 244, width, H - 244, { theme: 'dusk', line: H - 244, seed: 3, camera: S.ox * 400 });
      const surface = (u) => base - 6 - (fbm(ox + u, oy + 0.34) - 0.2) * 130, rock = U.themes.dusk.ground;
      for (let x = 0; x < width; x += 4) {
        const y = Math.round(surface(x / width) / 4) * 4;
        ctx.fillStyle = rock[2]; ctx.fillRect(x, y, 4, H - y); ctx.fillStyle = rock[4]; ctx.fillRect(x, y + 18, 4, Math.max(0, H - y - 18));
        ctx.fillStyle = rock[0]; ctx.fillRect(x, y, 4, 4);
      }
      U.hero(ctx, width / 2, Math.round(surface(0.5) / 4) * 4, { h: 28, color: C.accent, run: P.pan ? S.t * 14 : null });
      ctx.restore();
    },
  });
})();
