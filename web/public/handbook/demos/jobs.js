// Both searches run on the same fleet. The timelines simulate dispatch and joins
// so pausing and stepping work even on devices with a single core.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const R = 32, cols = 10, rows = 6, budget = 1000 / 60;
  const cell = p => Math.floor(p.y / R) * cols + Math.floor(p.x / R);

  function search(fleet, focus, grid) {
    const bins = Array.from({ length: cols * rows }, () => []);
    if (grid) for (const p of fleet) bins[cell(p)].push(p);
    const links = [], counts = [], neighbors = [];
    let tests = 0;
    for (const p of fleet) {
      const start = tests;
      let hits = 0;
      function visit(list) {
        for (const q of list) {
          if (p === q) continue;
          tests++;
          const near = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 <= R * R;
          if (near) hits++;
          if (p === focus) links.push({ q, near });
        }
      }
      if (grid) {
        const i = cell(p), x = i % cols, y = Math.floor(i / cols);
        for (let v = Math.max(0, y - 1); v <= Math.min(rows - 1, y + 1); v++)
          for (let u = Math.max(0, x - 1); u <= Math.min(cols - 1, x + 1); u++)
            visit(bins[v * cols + u]);
      } else visit(fleet);
      counts.push(tests - start);
      neighbors.push(hits);
    }
    return { links, counts, neighbors, tests };
  }

  // List scheduling. An idle worker takes the next batch, however long the
  // previous one took. Costs in ms are illustrative, never browser timings.
  function schedule(query, workers, batch, grid, overlap) {
    const dispatch = 0.4 + (grid ? query.counts.length * 0.008 : 0);
    const free = Array(workers).fill(dispatch), jobs = [];
    for (let i = 0; i < query.counts.length; i += batch) {
      const lane = free.indexOf(Math.min(...free)), start = free[lane];
      let cost = 0.28;
      for (let j = i; j < Math.min(i + batch, query.counts.length); j++)
        cost += 0.035 + query.counts[j] * 0.002;
      free[lane] += cost;
      jobs.push({ lane, start, end: free[lane] });
    }
    const ui = 3, ready = Math.max(...free);
    const join = dispatch + (overlap ? ui : 0), wait = Math.max(0, ready - join);
    return { ...query, workers, jobs, dispatch, join, wait, total: dispatch + ui + wait };
  }

  function paintSky(c, fleet, focus, result, grid) {
    U.world(c, 0, 0, 320, 192, { theme: 'space', line: 192 });
    if (grid) {
      const id = cell(focus);
      U.gridBg(c, 320, 192, R);
      U.zone(c, (id % cols - 1) * R, (Math.floor(id / cols) - 1) * R, R * 3, R * 3, '', C.good);
    }
    for (const { q, near } of result.links) {
      c.globalAlpha = near ? 0.95 : 0.32;
      U.pixelLine(c, focus.x, focus.y, q.x, q.y, near ? C.yellow : grid ? C.info : C.bad, 1);
    }
    c.globalAlpha = 1;
    for (const p of fleet) {
      if (p === focus) continue;
      const close = Math.hypot(p.x - focus.x, p.y - focus.y) <= R;
      const color = close ? C.yellow : C.info;
      U.pixelLine(c, p.x, p.y, p.x - p.vx * 0.22, p.y - p.vy * 0.22, U.mix(color, C.bg, 0.55));
      if (close) U.glow(c, p.x, p.y, 13, C.yellow, 0.75);
      U.prop(c, 'ship', Math.round(p.x), Math.round(p.y) + (close ? 6 : 4), close ? 12 : 8,
        { rot: Math.round(Math.atan2(p.vy, p.vx) * 4 / Math.PI) * Math.PI / 4, color, alpha: close ? 1 : 0.8 });
    }
    U.glow(c, focus.x, focus.y, 30, C.accent, 0.8);
    U.circle(c, focus.x, focus.y, R, null, C.yellow);
    U.prop(c, 'ship', focus.x, focus.y + 8, 16, { rot: Math.atan2(focus.vy, focus.vx), color: C.accent });
    U.tag(c, 10, 16, result.links.length + ' tested · ' + result.neighbors[fleet.indexOf(focus)] + ' nearby', C.ink, 'left');
  }

  function timeline(c, r, extent, time) {
    const x = t => 48 + Math.round(t * 258 / extent);
    function block(row, start, end, color) {
      if (end > start) {
        c.fillStyle = color;
        c.fillRect(x(start), 26 + row * 15, Math.max(1, x(end) - x(start) - 1), 10);
      }
    }
    for (let i = 0; i <= r.workers; i++) {
      U.text(c, i ? 'CPU ' + i : 'Main', 8, 35 + i * 15, C.mute, 10);
      block(i, 0, extent, C.grid);
    }
    block(0, 0, r.dispatch, C.violet);
    block(0, r.dispatch, r.total, C.blue);
    block(0, r.join, r.join + r.wait, C.bad);
    for (const job of r.jobs) block(job.lane + 1, job.start, job.end, C.teal);
    U.marker(c, x(budget), 21, 99, '16.7 ms', C.yellow);
    U.text(c, '0', 48, 16, C.mute, 10);
    U.text(c, extent.toFixed(0) + ' ms', 306, 16, C.mute, 10, 'right');
    U.marker(c, x(time % 3 / 3 * extent), 23, 99, '', C.ink);
    U.text(c, r.tests.toLocaleString('en-US') + ' tests', 10, 115, C.ink, 12);
    U.text(c, r.wait.toFixed(1) + ' ms waiting', 308, 115, r.wait >= 0.05 ? C.bad : C.good, 12, 'right');
  }

  define('multithreading', {
    h: 372,
    fidelity: 'model',
    modelNote: 'The spatial-grid and all-pairs neighbor counts are computed live each frame, while the multi-core worker Gantt timeline models dispatch, per-test costs, and join stalls on a single JS thread rather than real OS threads.',
    tip: 'Tap a ship to inspect its neighbors. Turn off the grid to isolate the effect of extra workers.',
    hint: 'Yellow lines mark neighbors in range. Both searches count actual distance tests. The timing model charges 2 µs per test, 35 µs per ship and 0.28 ms per job. Purple sets up the work, blue is 3 ms of independent work, pink is waiting and green is worker time. Try tiny batches or one large batch.',
    params: [
      { k: 'n', label: 'Ships', min: 16, max: 160, step: 8, v: 96, reset: true },
      { k: 'workers', label: 'Workers', min: 1, max: 4, step: 1, v: 3 },
      { k: 'batch', label: 'Ships per job', min: 1, max: 96, step: 1, v: 12 },
      { k: 'grid', label: 'Spatial grid', type: 'bool', v: true },
      { k: 'overlap', label: 'Wait late', type: 'bool', v: true },
    ],
    init(P) {
      const random = U.rng(71);
      const fleet = Array.from({ length: P.n }, () => {
        const angle = random() * 2 * Math.PI;
        return { x: 10 + random() * 300, y: 10 + random() * 172, vx: 36 * Math.cos(angle), vy: 36 * Math.sin(angle) };
      });
      Object.assign(fleet[0], { x: 130, y: 84, vx: 17, vy: 11 });
      return { fleet, focus: fleet[0], t: 0 };
    },
    update(s, dt, P, I) {
      s.t += dt;
      for (const p of s.fleet) {
        p.x += dt * p.vx; p.y += dt * p.vy;
        if (p.x < 10 || p.x > 310) { p.vx *= -1; p.x = U.clamp(p.x, 10, 310); }
        if (p.y < 10 || p.y > 182) { p.vy *= -1; p.y = U.clamp(p.y, 10, 182); }
      }
      if (I.mouse.clicked && I.mouse.y >= 28 && I.mouse.y < 220) {
        const distance = p => Math.hypot(p.x - I.mouse.x % 320, p.y - I.mouse.y + 28);
        s.focus = s.fleet.reduce((a, b) => distance(a) < distance(b) ? a : b);
      }
    },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      const all = search(s.fleet, s.focus, false);
      const runs = [schedule(all, 1, P.n, false, false),
        schedule(P.grid ? search(s.fleet, s.focus, true) : all, P.workers, P.batch, P.grid, P.overlap)];
      const extent = Math.ceil(Math.max(22, ...runs.map(r => r.total + 1)));
      U.pair(c, H, runs.map((r, i) => ({
        label: i ? (P.grid ? 'Grid' : 'All pairs') + ' · ' + r.jobs.length + (r.jobs.length === 1 ? ' job' : ' jobs') : 'All pairs · one job, wait now',
        good: r.total <= budget,
        verdict: 'Model · ' + r.total.toFixed(1) + ' ms · ' + (r.total <= budget ? 'within budget' : 'late'),
        caption: i ? 'Each free worker takes another batch. The main thread needs every result before swapping buffers.' :
          'The main thread waits for a single worker to scan every pair before doing its own work.',
      })), (ctx, w, top, bottom, i) => {
        ctx.save(); ctx.translate(0, top);
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, 192); ctx.clip();
        paintSky(ctx, s.fleet, s.focus, runs[i], i && P.grid);
        ctx.restore(); ctx.translate(0, 192);
        timeline(ctx, runs[i], extent, s.t);
        ctx.restore();
      });
    },
  });
})();
