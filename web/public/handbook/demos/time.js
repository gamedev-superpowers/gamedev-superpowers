(() => {
  const { U, define } = window.Demo; const { C } = U;
  const FPS = [30, 60, 144], RATECOL = [C.bad, C.blue, C.violet];

  // ---------- Delta time ----------
  // a race: three machines at different frame rates run the same movement code; dots are the rendered frames
  define('delta-time', {
    tip: 'Drag across the track to scrub all six races',
    h: 340, hint: 'Three machines run the same code at 30, 60 and 144 fps. Same code, same distance: who arrives when?',
    params: [{ k: 'mode', label: 'Code', type: 'select', options: ['movement', 'lerp smoothing'], v: 'movement', reset: true }, { k: 'speed', label: 'Speed', min: 100, max: 400, step: 10, v: 200, unit: ' px/s', reset: true }, { k:'blend', label:'Blend at 60 fps', min:5, max:25, step:1, v:10, unit:'%', reset:true }],
    visible(param,p) { return param.k === 'mode' || param.k === (p.mode === 'movement' ? 'speed' : 'blend'); },
    X0: 70, X1: 560,
    init(P) { return { t: 0, hold: 0, rows: [0, 1].map(() => FPS.map((f) => ({ f, acc: 0, x: this.X0, dots: [this.X0], done: null }))) }; },
    update(S, dt, P, I) {
      if (I.mouse.down || I.mouse.clicked) {
        Object.assign(S, this.init(P));
        const duration = P.mode === 'movement' ? 2.1 * (this.X1 - this.X0) / P.speed : 5;
        dt = duration * U.clamp((I.mouse.x - this.X0) / (this.X1 - this.X0), 0, 1);
      }
      if (S.hold > 0) { S.hold -= dt; if (S.hold <= 0) Object.assign(S, this.init(P)); return; }
      S.t += dt; const D = this.X1 - this.X0, k = P.blend / 100, rate = -Math.log(1 - k) * 60;
      S.rows.forEach((lane, i) => lane.forEach((r) => {
        r.acc += dt; const step = 1 / r.f;
        while (r.acc >= step && r.done == null) {
          r.acc -= step;
          if (P.mode === 'movement') r.x += i ? P.speed * step : P.speed / 60;
          else r.x = U.lerp(r.x, this.X1, i ? 1 - Math.exp(-rate * step) : k);
          r.x = Math.min(r.x, this.X1); if (r.dots.length < 800) r.dots.push(r.x);
          if (r.x >= this.X1 - 0.5) r.done = S.t - r.acc;
        }
      }));
      const all = S.rows.flat(); if (all.every((r) => r.done != null) || S.t > (P.mode === 'movement' ? (D / P.speed) * 2.1 : 5)) S.hold = 2;
    },
    draw(ctx, S, P, W, H) {
      const movement = P.mode === 'movement', finished = S.hold > 0;
      const spread = S.rows.map((lane) => (lane.some((r) => r.done == null) ? null : Math.max(...lane.map((r) => r.done)) / Math.min(...lane.map((r) => r.done))));
      const fair = spread.map((value) => value != null && value < 1.06);
      const verdict = (i) => (!finished ? '' : fair[i] ? 'everyone arrives together' : spread[i] == null ? 'the slow machine is still running' : `slowest takes ${spread[i].toFixed(1)}× as long`);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: movement ? 'x += speed / 60' : `move ${P.blend}% of the way each frame`, good: false, verdict: verdict(0), verdictGood: fair[0], caption: 'the step is per frame, so more frames means more speed' },
        { label: movement ? 'x += speed × dt' : 'x = lerp(x, target, 1 − exp(−rate × dt))', good: true, verdict: verdict(1), verdictGood: fair[1], caption: 'the step is scaled by the time the frame took' },
      ], (c, w, h, i) => {
        const top = 28, track = (h - 40) / 3;
        S.rows[i].forEach((r, k) => {
          const y = top + k * track;
          c.fillStyle = k % 2 ? '#a5563f' : '#b5624a'; c.fillRect(0, y, w, track);
          c.fillStyle = '#e9c9a4'; c.fillRect(0, y, w, 2);
          for (let n = 0; n < 2 * Math.floor(track / 6); n++) { c.fillStyle = (n + (n >> 1)) % 2 ? '#1b2226' : '#f8f6ea'; c.fillRect(this.X1 + 10 + (n % 2) * 6, y + 2 + (n >> 1) * 6, 6, 6); }
          const feet = y + track - 7, running = r.done == null && S.t > 0;
          c.fillStyle = C.ink + '77';
          for (const dot of r.dots) c.fillRect(dot, feet + 2, 1, 2);
          U.shadow(c, r.x, feet, 0, 20);
          U.hero(c, r.x, feet, { color: RATECOL[k], h: 26, ...(running && { run: r.x * 0.12, lean: 0.12 }) });
          U.text(c, `${r.f} fps`, 12, y + track / 2 + 5, '#fff3e0', 11.5);
          U.text(c, `${(r.done ?? S.t).toFixed(1)} s`, w - 10, y + track / 2 + 5, r.done == null ? '#f0c9a8' : '#fff3e0', 11.5, 'right');
        });
      });
    },
  });

  // ---------- Frame budget ----------
  const PARTS = [['input', C.teal], ['update', C.blue], ['physics', C.violet], ['render', C.accent]];
  define('frame-budget', {
    tip: 'Tap to inject an update spike',
    h: 340, fidelity: 'model',
    modelNote: 'Costs come from the sliders. The model waits for whole refresh intervals with one frame in flight.',
    hint: 'Double-buffered VSync in slow motion. Each bar is the work of one frame, with ±10% variation. A frame over the budget waits for the next refresh, so the screen repeats the old image and the run stutters.',
    params: [{ k: 'hz', label: 'Target', type: 'select', options: ['60 Hz (16.7 ms)', '90 Hz (11.1 ms)', '120 Hz (8.3 ms)'], v: '90 Hz (11.1 ms)', reset:true },
      { k: 'input', label: 'Input', min: 0, max: 4, step: 0.1, v: 0.4, unit: ' ms' }, { k: 'update', label: 'Update', min: 0, max: 12, step: 0.1, v: 3.5, unit: ' ms' },
      { k: 'physics', label: 'Physics', min: 0, max: 12, step: 0.1, v: 2.5, unit: ' ms' }, { k: 'render', label: 'Render', min: 0, max: 12, step: 0.1, v: 4, unit: ' ms' },
      { k: 'spike', label: 'Spike chance', min: 0, max: 0.2, step: 0.01, v: 0.05 }, { k: 'spikeMs', label: 'Spike size', min: 0, max: 20, step: 0.5, v: 6, unit: ' ms' }],
    init: () => ({ frames: [], acc: 0, rnd: U.rng(7), seen: [], x: 0, shown:0, remaining:0 }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) S.inject = true;
      S.acc += dt;
      const budget = 1000 / parseInt(P.hz, 10);
      while (S.acc >= 1/30) {
        S.acc -= 1/30;
        if (!S.remaining) {
          const parts = PARTS.map(([k]) => P[k] * (0.9 + S.rnd() * 0.2));
          if (S.rnd() < P.spike || S.inject) parts[1] += P.spikeMs;
          S.inject = false;
          const tot = parts.reduce((a,b)=>a+b,0);
          S.remaining = Math.max(1,Math.ceil(tot/budget));
          S.target = S.x + 1;
          S.frames.push({parts,tot,miss:tot>budget});
          if (S.frames.length>80) S.frames.shift();
        }
        if (--S.remaining === 0) S.shown = S.target;
        S.seen.push({x:++S.x,shown:S.shown,miss:S.remaining>0});
        if (S.seen.length>80) S.seen.shift();
      }
    },
    draw(ctx, S, P, W, H) {
      const budget = 1000 / parseInt(P.hz, 10), missed = S.frames.filter((f) => f.miss).length, repeats = S.seen.filter((f) => f.miss).length;
      const mean = S.frames.reduce((sum, f) => sum + f.tot, 0) / Math.max(1, S.frames.length), step = 7;
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'work per frame', verdict: `${missed} of ${S.frames.length} over budget`, verdictGood: !missed, caption: `average ${mean.toFixed(1)} ms against a budget of ${budget.toFixed(1)} ms` },
        { label: 'what the player sees', verdict: `${repeats} repeated images`, verdictGood: !repeats, caption: 'pink marks are refreshes that showed the previous image again' },
      ], (c, w, h, i) => {
        if (i === 0) {
          const base = h - 14, limit = Math.max(budget * 1.5, ...S.frames.map((f) => f.tot)), scale = (base - 52) / limit;
          PARTS.forEach(([name, color], k) => { c.fillStyle = color; c.fillRect(12 + k * 74, 35, 8, 8); U.text(c, name, 24 + k * 74, 43, C.mute, 10); });
          S.frames.forEach((f, k) => {
            let y = base;
            f.parts.forEach((ms, part) => { c.fillStyle = PARTS[part][1]; c.globalAlpha = f.miss ? 1 : 0.6; y -= ms * scale; c.fillRect(12 + k * step, y, step - 1, ms * scale); });
          });
          c.globalAlpha = 1;
          const line = base - budget * scale;
          c.fillStyle = C.ink; for (let x = 12; x < 572; x += 8) c.fillRect(x, line, 4, 1);
          U.text(c, `${budget.toFixed(1)} ms`, w - 12, line + 4, C.ink, 11, 'right');
          return;
        }
        const last = S.seen[S.seen.length - 1] || { shown: 0, miss: false }, ground = h - 34, x = 470;
        U.world(c, 0, 28, w, h - 28, { theme: 'city', line: ground - 28, camera: last.shown * step, ground: true });
        S.seen.forEach((f) => { const at = x - (last.shown - f.shown) * step; if (f.miss) { c.fillStyle = C.bad; c.fillRect(at - 3, ground + 8, 6, 6); } else { c.fillStyle = '#6d6584'; c.fillRect(at - 1, ground + 10, 2, 2); } });
        U.hero(c, x, ground, { h: 34, run: last.shown * 0.5, lean: 0.1, color: last.miss ? C.bad : C.good });
        if (last.miss) U.tag(c, x, ground - 48, 'same image again', C.bad);
      });
    },
  });

  // ---------- Time slicing ----------
  define('time-slicing', {
    tip: 'Hold to move an alarm and wake nearby guards early',
    h: 360, fidelity: 'model',
    modelNote: 'The scheduler counts actual visits. Times use the selected cost per visit.',
    hint: 'Both groups do the same amount of thinking. A robot turns red on the frame it decides what to do. On top they all decide together and the frame goes over 2 ms. Below, each bucket waits for its own frame.',
    params: [{ k: 'n', label: 'Agents', min: 10, max: 200, step: 10, v: 90, reset: true }, { k: 'b', label: 'Buckets', min: 1, max: 16, step: 1, v: 6, reset: true }, { k: 'cost', label: 'Cost per decision', min: 5, max: 200, step: 5, v: 40, unit: ' µs', reset: true }],
    init: (P) => ({
      frame: 0, acc: 0, t: 0, hist: [[], []],
      agents: Array.from({ length: P.n }, (_, i) => {
        const a = U.hash(i, 3) * Math.PI * 2, sp = 14 + U.hash(i, 4) * 18;
        return { x: 12 + U.hash(i, 1) * 376, y: 22 + U.hash(i, 2) * 90, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, flash: [0, 0], b: i % P.b };
      }),
    }),
    update(S, dt, P, I) {
      S.alarm = I.mouse.down ? [U.clamp(I.mouse.x, 0, 400), U.clamp(I.mouse.y % 180 - 28, 0, 140)] : null;
      S.t += dt; S.acc += dt;
      S.agents.forEach((a) => {
        a.flash[0] = Math.max(0, a.flash[0] - dt); a.flash[1] = Math.max(0, a.flash[1] - dt);
        a.x += a.vx * dt; a.y += a.vy * dt;
        if ((a.x < 10 && a.vx < 0) || (a.x > 390 && a.vx > 0)) a.vx *= -1;
        if ((a.y < 20 && a.vy < 0) || (a.y > 116 && a.vy > 0)) a.vy *= -1;
      });
      if (S.acc < 1 / 12) return; S.acc -= 1 / 12; S.frame++;
      const b = P.b, f = S.frame; let c0 = 0, c1 = 0;
      S.agents.forEach((a, i) => {
        const urgent = S.alarm && Math.hypot(a.x - S.alarm[0], a.y - S.alarm[1]) < 42;
        if (urgent || f % b === 0) { a.flash[0] = 0.2; c0++; }
        if (urgent || i % b === f % b) { a.flash[1] = 0.2; c1++; }
      });
      S.hist[0].push((c0 * P.cost) / 1000); S.hist[1].push((c1 * P.cost) / 1000);
      S.hist.forEach((h) => h.length > 60 && h.shift());
    },
    draw(ctx, S, P, W, H) {
      const peak = S.hist.map((history) => Math.max(0, ...history)), ok = peak.map((ms) => ms <= 2);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: `everyone thinks every ${P.b} frames, together`, good: false, verdict: `peak ${peak[0].toFixed(2)} ms`, verdictGood: ok[0], caption: `${P.n} scheduled together, plus urgent visits between batches` },
        { label: `${P.b} buckets, one per frame`, good: true, verdict: `peak ${peak[1].toFixed(2)} ms`, verdictGood: ok[1], caption: `${Math.ceil(P.n / P.b)} routine slots per bucket at most, plus urgent guards` },
      ], (c, w, h, i) => {
        const view = 400, base = h - 14, left = view + 16, room = w - left - 12;
        U.field(c, 0, 28, view, h - 40, { kind: 'grass', seed: 4 });
        if (S.alarm) U.circle(c, S.alarm[0], S.alarm[1] + 28, 42, C.bad + '44', C.bad);
        [...S.agents].sort((a, b) => a.y - b.y).forEach((a) => U.hero(c, a.x, 28 + a.y, { h: 15, face: Math.sign(a.vx), run: S.t * 9 + a.x, color: a.flash[i] > 0.1 ? C.accent : '#dfe6d8' }));
        const max = Math.max(2.6, (P.n * P.cost) / 1000), scale = (base - 52) / max, step = room / 60;
        S.hist[i].forEach((ms, k) => { c.fillStyle = ms > 2 ? C.bad : C.good; c.fillRect(left + k * step, base - ms * scale, step - 1, ms * scale); });
        c.fillStyle = C.line; c.fillRect(left, base, room, 1);
        c.fillStyle = C.ink; for (let x = left; x < w - 12; x += 8) c.fillRect(x, base - 2 * scale, 4, 1);
        U.tag(c, w - 12, base - 2 * scale - 1, '2 ms budget', C.ink, 'right');
      });
    },
  });

  // ---------- Fixed timestep ----------
  define('fixed-timestep', {
    tip: 'Tap to stall the next render for 100 ms',
    h: 340, hint: 'The robot jumps with the same impulse every time, so every jump should end at the dashed line. Dots are simulation steps. Lower the render frame rate and watch the top robot jump over the line.',
    params: [{ k: 'fps', label: 'Render frame rate', min: 10, max: 144, step: 1, v: 24, unit: ' fps', reset:true }, { k: 'jit', label: 'Frame time jitter', reset:true, type: 'bool', v: true },
      { k: 'hz', label: 'Physics rate', min: 20, max: 120, step: 1, v: 60, unit: ' Hz', reset:true }, { k: 'interp', label: 'Interpolate rendering', type: 'bool', v: true }],
    init: P => ({ t: 0, wait: 0, next: 1 / P.fps, rnd: U.rng(3), b: [0, 1].map(() => ({ y: 0, v: 0, prev: 0, acc: 0, apex: [], top: 0, ry: 0, pts: [] })) }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) S.next += 0.1;
      S.wait += dt;
      while (S.wait + 1e-10 >= S.next) {
        const fdt = S.next;
        S.t += fdt;
        S.wait -= fdt;
        S.next = (P.jit ? 0.5 + S.rnd() : 1) / P.fps;
        const G = -1800, JV = 520;
        const step = (b, h) => { b.y += b.v * h; b.v += G * h; b.top = Math.max(b.top, b.y); if (b.y <= 0) { if (b.top > 5) { b.apex.push(b.top); if (b.apex.length > 8) b.apex.shift(); } b.y = 0; b.v = JV; b.top = 0; } };
        const a = S.b[0]; step(a, fdt); a.ry = a.y; a.pts.push([S.t, a.y]);
        const r = S.b[1], h = 1 / P.hz; r.acc += fdt; while (r.acc >= h) { r.prev = r.y; step(r, h); r.acc -= h; r.pts.push([S.t - r.acc, r.y]); }
        r.ry = P.interp ? U.lerp(r.prev, r.y, r.acc / h) : r.y;
      }
      S.b.forEach((b) => { while (b.pts.length && b.pts[0][0] < S.t - 3.2) b.pts.shift(); });
    },
    draw(ctx, S, P, W, H) {
      // the height this jump has at the fixed rate, which is the one a designer would have tuned
      let ideal = 0; for (let v = 520; v > 0; v -= 1800 / P.hz) ideal += v / P.hz;
      const miss = S.b.map((b) => (b.apex.length ? Math.max(...b.apex.map((y) => Math.abs(y - ideal))) : null)), steady = miss.map((value) => value != null && value < 1.5);
      const verdict = (i) => (miss[i] == null ? '' : steady[i] ? 'every jump reaches the line' : `jumps miss the line by up to ${miss[i].toFixed(0)} px`);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'one physics step per rendered frame', good: false, verdict: verdict(0), verdictGood: steady[0], caption: 'a longer frame is a longer step, so the same jump goes higher' },
        { label: `fixed ${P.hz} Hz step${P.interp ? ', interpolated' : ''}`, good: true, verdict: verdict(1), verdictGood: steady[1], caption: P.interp ? 'rendering blends the last two physics states' : 'rendering holds the last physics state until the next tick' },
      ], (c, w, h, i) => {
        const b = S.b[i], ground = h - 30, scale = (ground - 66) / Math.max(ideal, ...S.b.flatMap(body => [...body.apex, body.top])), x0 = 110, at = (t) => w - 12 - ((S.t - t) / 3.2) * (w - 12 - x0);
        U.world(c, 0, 28, w, h - 28, { theme: i ? 'dusk' : 'desert', line: ground - 28, ground: true, sun: false });
        c.fillStyle = C.ink; for (let x = 12; x < w - 12; x += 10) c.fillRect(x, ground - ideal * scale - 34, 5, 1);
        U.trail(c, b.pts.filter(([t]) => at(t) > x0).map(([t, y]) => [at(t), ground - y * scale - 34]), i ? '#1f4a45' : '#8f3b33');
        U.shadow(c, 56, ground, b.ry * scale, 24);
        U.hero(c, 56, ground - b.ry * scale, { h: 34, color: i ? C.good : C.bad, air: b.ry > 4 });
      });
    },
  });
})();
