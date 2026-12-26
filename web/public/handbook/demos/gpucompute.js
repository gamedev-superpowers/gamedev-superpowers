// GPU programming: compute shaders, GPU-driven rendering and a live WebGPU check.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;

  // ---------- Compute shaders: an execution model of warps, shared memory and barriers ----------
  // A 64-thread workgroup runs this kernel, one instruction per warp per issue, on a single-issue scheduler:
  //   v = input[tid];  sh[tid] = v;  barrier();
  //   for (s = 32; s > 0; s >>= 1) { if (tid < s) sh[tid] += sh[tid + s]; barrier(); }
  //   if (tid == 0) atomicAdd(out, sh[0]);
  // Every shared-memory read is checked against the write that should have produced it, so a missing
  // barrier shows up as a real race (the value read is stale or already overwritten), not a scripted error.
  const WG = 64, STRIDES = [32, 16, 8, 4, 2, 1];
  const INPUT = Array.from({ length: WG }, (_, k) => 1 + Math.floor(U.hash(k, 11) * 9));
  const STALE = Array.from({ length: WG }, (_, k) => 1 + Math.floor(U.hash(k, 12) * 9)); // left in shared memory by the previous workgroup
  const EXPECT = INPUT.reduce((a, b) => a + b, 0);
  const REF = (() => { const rows = [INPUT.slice()]; for (const s of STRIDES) { const p = rows[rows.length - 1], n = p.slice(); for (let t = 0; t < s; t++) n[t] = p[t] + p[t + s]; rows.push(n); } return rows; })();
  // the row (0 = store, j = stride step j) that last wrote address x before stride step j+1 reads it
  const wantVer = (x, j) => { for (let r = j; r > 0; r--) if (x < STRIDES[r - 1]) return r; return 0; };
  const LAT = { st: 2, add: 4, bar: 1, skip: 1, atom: 6 };
  function simReduce(warp, barriers, skew, seed, atomics) {
    const W = WG / warp, rnd = U.rng(seed * 977 + skew * 13 + warp * 7), loadLat = Array.from({ length: W }, () => 24 + Math.round(rnd() * skew));
    const prog = atomics ? ['load', 'atomAll'] : ['load', 'st', ...(barriers ? ['bar'] : []), ...STRIDES.flatMap((s) => (barriers ? [s, 'bar'] : [s])), 'atom0'];
    const sh = STALE.slice(), ver = new Array(WG).fill(-1), pending = [], blocks = [], cells = REF.map((row) => row.map(() => null)), atomsDone = [];
    const warps = Array.from({ length: W }, () => ({ pc: 0, busy: 0, wait: -1, reg: [] }));
    let out = 0, outAt = 0, atomFree = 0, atoms = 0, hazards = 0, end = 0;
    for (let c = 0; c < 6000; c++) {
      for (let k = pending.length - 1; k >= 0; k--) { const p = pending[k]; if (p.at > c) continue; sh[p.addr] = p.val; ver[p.addr] = p.row; cells[p.row][p.addr] = { v: p.val, at: p.at, bad: p.val !== REF[p.row][p.addr], race: p.race }; pending.splice(k, 1); }
      const live = warps.filter((w) => w.pc < prog.length);
      if (live.length && live.every((w) => w.wait >= 0)) live.forEach((w) => { blocks.push({ w: warps.indexOf(w), op: 'bar', from: w.wait, to: c + LAT.bar }); w.wait = -1; w.pc++; w.busy = c + LAT.bar; });
      if (!live.length && !pending.length) { end = Math.max(c, atomFree); break; }
      const ready = []; warps.forEach((w, i) => { if (w.pc < prog.length && w.wait < 0 && w.busy <= c) ready.push(i); });
      if (!ready.length) continue;
      const wi = ready[Math.floor(rnd() * ready.length)], w = warps[wi], op = prog[w.pc], lo = wi * warp, hi = lo + warp;
      let dur = LAT.skip, race = false;
      if (op === 'bar') { w.wait = c; continue; }
      if (op === 'load') { for (let t = lo; t < hi; t++) w.reg[t] = INPUT[t]; dur = loadLat[wi]; }
      else if (op === 'st') { for (let t = lo; t < hi; t++) pending.push({ at: c + LAT.st, addr: t, val: w.reg[t], row: 0, race: false }); dur = LAT.st; }
      else if (typeof op === 'number') {
        const j = STRIDES.indexOf(op) + 1;
        for (let t = lo; t < Math.min(hi, op); t++) {
          const r = ver[t] !== wantVer(t, j - 1) || ver[t + op] !== wantVer(t + op, j - 1); // read before its producer landed, or after it was overwritten
          if (r) { hazards++; race = true; }
          pending.push({ at: c + LAT.add, addr: t, val: sh[t] + sh[t + op], row: j, race: r });
        }
        if (lo < op) dur = LAT.add;
      } else if (op === 'atom0') { if (wi === 0) { const start = Math.max(c, atomFree); atomFree = start + LAT.atom; atoms++; out += sh[0]; outAt = atomFree; atomsDone.push({ t: 0, at: atomFree }); dur = atomFree - c; } }
      else if (op === 'atomAll') { for (let t = lo; t < hi; t++) { atomFree = Math.max(c, atomFree) + LAT.atom; atoms++; out += w.reg[t]; atomsDone.push({ t, at: atomFree }); } outAt = atomFree; dur = atomFree - c; }
      blocks.push({ w: wi, op: typeof op === 'number' ? (lo < op ? 'add' : 'skip') : op, from: c, to: c + dur, race });
      w.busy = c + dur; w.pc++;
    }
    return { W, warp, blocks, cells, out, outAt, end, atoms, hazards, atomsDone, atomics, barriers };
  }
  // SIMT branch: which of the 32 lanes take the if
  const laneMask = (taken, layout) => { const order = Array.from({ length: 32 }, (_, k) => k); if (layout === 'scattered') order.sort((a, b) => U.hash(a, 31) - U.hash(b, 31)); const m = new Array(32).fill(false); for (let k = 0; k < taken; k++) m[order[k]] = true; return m; };
  const CS_X0 = 62, CS_CELL = (640 - CS_X0 - 12) / 32, CS_LANE_Y = 36;
  const RED_KEYS = ['warp', 'barriers', 'combine', 'skew', 'seed'], DIV_KEYS = ['taken', 'layout', 'lenA', 'lenB'];
  define('compute-shaders', {
    h: 400,
    fidelity: 'model',
    modelNote: 'Interactive execution model of SIMT warps, shared memory, and workgroup barriers (runs in JS to let you step and inspect each lane; see the WebGPU lesson for a live GPU compute shader).',
    hint: 'Reduction: 64 threads sum 64 numbers in shared memory. A scheduler issues one warp instruction per cycle, and global loads take a different number of cycles per warp. Every shared-memory read is checked against the write that should have produced it, so with barriers off you see the race the scheduler actually produced (pink), and the wrong sum. Divergence: 32 lanes share one program counter, so when they disagree on an if, the warp runs both sides with the other lanes masked off. Click a lane to flip its branch.',
    params: [
      { k: 'mode', label: 'Model', type: 'select', options: ['shared-memory reduction', 'warp divergence'], v: 'shared-memory reduction' },
      { k: 'warp', label: 'Warp width (lanes)', type: 'select', options: ['32', '16', '8', '64'], v: '32' },
      { k: 'barriers', label: 'Barriers between steps', type: 'bool', v: true },
      { k: 'combine', label: 'Write the result with', type: 'select', options: ['1 atomic per group', '64 atomics (one per thread)'], v: '1 atomic per group' },
      { k: 'skew', label: 'Memory latency skew', min: 0, max: 120, step: 4, v: 40, unit: ' cycles' },
      { k: 'seed', label: 'Scheduler seed', min: 1, max: 16, step: 1, v: 1 },
      { k: 'taken', label: 'Lanes taking the if', min: 0, max: 32, step: 1, v: 12 },
      { k: 'layout', label: 'Which lanes', type: 'select', options: ['contiguous', 'scattered'], v: 'scattered' },
      { k: 'lenA', label: 'if-branch length', min: 1, max: 8, step: 1, v: 4, unit: ' instr' },
      { k: 'lenB', label: 'else-branch length', min: 1, max: 8, step: 1, v: 4, unit: ' instr' },
      { k: 'rate', label: 'Cycles per second', min: 10, max: 300, step: 10, v: 70 },
    ],
    visible: (p, P) => (P.mode === 'warp divergence' ? !RED_KEYS.includes(p.k) : !DIV_KEYS.includes(p.k)),
    init: () => ({ t: 0, cursor: 0, key: '', mkey: '' }),
    update(S, dt, P, I) {
      S.t += dt;
      if (P.mode !== 'warp divergence') {
        const key = [P.warp, P.barriers, P.combine, P.skew, P.seed].join('|');
        if (key !== S.key) { S.key = key; const atomics = P.combine !== '1 atomic per group'; S.sim = simReduce(+P.warp, P.barriers, P.skew, P.seed, atomics); S.other = simReduce(+P.warp, true, P.skew, P.seed, !atomics); S.cursor = 0; }
        S.cursor += dt * P.rate; if (S.cursor > S.sim.end + 40) S.cursor = 0;
        return;
      }
      const mkey = `${P.taken}|${P.layout}`;
      if (mkey !== S.mkey) { S.mkey = mkey; S.mask = laneMask(P.taken, P.layout); }
      const m = I.mouse;
      if (m.clicked && m.y >= CS_LANE_Y && m.y <= CS_LANE_Y + 18 && m.x >= CS_X0 && m.x < CS_X0 + 32 * CS_CELL) { const k = Math.floor((m.x - CS_X0) / CS_CELL); S.mask[k] = !S.mask[k]; }
      S.cursor += (dt * P.rate) / 10;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (P.mode === 'warp divergence') return this.drawDivergence(ctx, S, P, H);
      const sim = S.sim; if (!sim) return;
      const cur = S.cursor, done = cur >= sim.outAt, ok = sim.out === EXPECT, warpTone = (w) => (w % 2 ? C.violet : C.info), plural = (n) => (n === 1 ? '' : 's');
      const lanes = [
        { label: `${sim.atomics ? `${WG} threads, no shared memory` : 'shared memory'} · ${sim.W} warp${plural(sim.W)} × ${sim.warp} lanes`, good: done ? ok : null,
          verdict: done ? `sum ${sim.out}${ok ? '' : ` · expected ${EXPECT}`}` : `cycle ${Math.floor(cur)}`,
          caption: sim.atomics ? `Every thread does atomicAdd on one address. The sum is right, but the ${sim.atoms} atomics serialize at ${LAT.atom} cycles each.`
            : sim.barriers ? 'Each barrier holds every warp until all have arrived, so a row only ever reads finished values from the row above.'
              : sim.hazards ? `${sim.hazards} lane reads raced their producer across warps (read too early or after being overwritten, outlined). Which ones depends on scheduling: try other seeds.`
                : sim.W === 1 ? 'One 64-lane warp runs in lockstep, so this model has no cross-warp race. Real code still needs the barrier: since Volta, lanes of one warp may run independently.'
                  : 'No race on this run: the schedule happened to line up. Change the seed or the skew; correctness must not depend on timing.' },
        { label: 'scheduler timeline · one warp issues per cycle', good: null,
          verdict: `${sim.end} cycles · ${sim.atoms} atomic${plural(sim.atoms)}`,
          caption: `The same workgroup with ${sim.atomics ? 'the shared-memory tree and 1 atomic' : `${WG} atomics instead`} (barriers on) takes ${S.other.end} cycles and ${S.other.atoms} atomic${plural(S.other.atoms)} (faint line). Gray blocks are warps waiting at a barrier.` },
      ];
      U.lanes(ctx, H, lanes, (c, w, h, i) => {
        const x0 = 62, x1 = w - 12;
        if (!i) {
          const cw = (x1 - x0) / WG;
          if (sim.atomics) {
            const y = 70, landed = sim.atomsDone.filter((a) => a.at <= cur);
            U.text(c, 'out', 12, y + 14, C.mute, 10, 'left', U.MONO);
            sim.atomsDone.forEach(({ t, at }) => U.shape(c, x0 + t * cw + 0.5, y, Math.max(2, cw - 1), 20, at <= cur ? warpTone(Math.floor(t / sim.warp)) : C.grid));
            U.text(c, `atomicAdd(out, v): ${landed.length} of ${WG} applied, out = ${landed.reduce((a, { t }) => a + INPUT[t], 0)}`, x0, y + 50, C.ink, 12);
            U.text(c, 'one address is one queue: the memory unit applies them one at a time', x0, y + 70, C.mute, 10);
            return;
          }
          const rows = REF.length, rh = (h - 48) / rows;
          REF.forEach((ref, r) => {
            const y = 34 + r * rh, n = r ? STRIDES[r - 1] : WG;
            U.text(c, r ? `s=${STRIDES[r - 1]}` : 'store', 12, y + rh * 0.7, C.mute, 9, 'left', U.MONO);
            for (let t = 0; t < n; t++) {
              const cell = sim.cells[r][t], on = cell && cell.at <= cur, x = x0 + t * cw;
              c.fillStyle = !on ? C.grid : cell.bad ? C.bad : r === rows - 1 ? C.good : warpTone(Math.floor(t / sim.warp));
              c.fillRect(x + 0.5, y + 1, Math.max(1, cw - 1), rh - 3);
              if (on && cell.race) { c.strokeStyle = C.ink; c.lineWidth = 1; c.strokeRect(x + 1, y + 1.5, Math.max(1, cw - 2), rh - 4); }
            }
            const first = sim.cells[r][0];
            if (r && first && first.at <= cur && STRIDES[r - 1] <= 4) U.text(c, String(first.v), x0 + n * cw + 6, y + rh * 0.7, first.bad ? C.bad : C.ink, 10, 'left', U.MONO);
          });
          for (let k = 1; k < sim.W; k++) { c.fillStyle = C.ink + '40'; c.fillRect(x0 + k * sim.warp * cw - 0.5, 32, 1, rows * rh); }
          return;
        }
        // timeline: one row per warp, one block per instruction
        const span = Math.max(sim.end, S.other.end) + 10, X = (cy) => x0 + (cy / span) * (x1 - x0), rowH = Math.min(18, (h - 64) / sim.W);
        const tone = { load: C.blue, st: C.teal, add: C.violet, skip: C.line, bar: C.mute, atom0: C.accent, atomAll: C.accent };
        for (let wi = 0; wi < sim.W; wi++) U.text(c, `warp ${wi}`, 12, 38 + wi * rowH + rowH * 0.6, C.mute, 9, 'left', U.MONO);
        sim.blocks.forEach((b) => {
          if (b.from > cur) return;
          const y = 34 + b.w * rowH, xa = X(b.from), xb = X(Math.min(b.to, cur));
          c.globalAlpha = b.op === 'bar' ? 0.45 : 1; c.fillStyle = tone[b.op]; c.fillRect(xa, y, Math.max(1, xb - xa - 0.5), rowH - 2); c.globalAlpha = 1;
          if (b.race) { c.strokeStyle = C.bad; c.lineWidth = 2; c.strokeRect(xa + 1, y + 1, Math.max(1, xb - xa - 2), rowH - 4); c.lineWidth = 1; }
        });
        const legendY = h - 20;
        [['load', C.blue], ['store', C.teal], ['add', C.violet], [U.phone ? 'wait' : 'barrier wait', C.mute], ['atomic', C.accent], ['race', C.bad]].reduce((x, [name, col]) => { c.fillStyle = col; c.fillRect(x, legendY - 7, 8, 8); U.text(c, name, x + 12, legendY, C.mute, 9); return x + 24 + name.length * (U.phone ? 10 : 6); }, x0);
        c.fillStyle = C.ink; c.fillRect(X(Math.min(cur, span)), 30, 1, sim.W * rowH + 6);
        c.fillStyle = C.ink + '50'; c.fillRect(X(S.other.end), 30, 1, sim.W * rowH + 6);
      });
    },
    drawDivergence(ctx, S, P, H) {
      const mask = S.mask || laneMask(P.taken, P.layout), nIf = mask.filter(Boolean).length, nElse = 32 - nIf;
      const rows = [{ name: 'x<t?', m: mask.map(() => true), head: true }];
      if (nIf) for (let k = 0; k < P.lenA; k++) rows.push({ name: `if ${k + 1}`, m: mask, side: 0, head: !k });
      if (nElse) for (let k = 0; k < P.lenB; k++) rows.push({ name: `else ${k + 1}`, m: mask.map((v) => !v), side: 1, head: !k });
      rows.push({ name: 'join', m: mask.map(() => true), head: true });
      const body = (nIf ? P.lenA : 0) + (nElse ? P.lenB : 0), used = nIf * P.lenA + nElse * P.lenB, util = body ? used / (32 * body) : 1, passes = (nIf ? 1 : 0) + (nElse ? 1 : 0);
      const pc = Math.floor(S.cursor) % (rows.length + 2);
      U.lanes(ctx, H, [
        { label: 'one warp: 32 lanes, one program counter', good: passes < 2, verdict: passes < 2 ? 'uniform branch · 1 pass' : 'divergent · 2 masked passes',
          caption: passes < 2 ? 'Every lane agrees, so the warp runs only the side it needs.' : `The warp runs the if side with ${nElse} lanes masked off, then the else side with ${nIf} masked off. Masked lanes still occupy their issue slot.` },
        { label: 'issue slots used by the branch body', good: util > 0.9, verdict: `${(util * 100).toFixed(0)}% lane utilization`,
          caption: `${body} cycles for the branch where a uniform warp needs ${nIf >= nElse ? P.lenA : P.lenB}. Sorting work so neighbouring lanes agree (by material, by tile) keeps real warps coherent.` },
      ], (c, w, h, i) => {
        const x0 = CS_X0, cw = CS_CELL;
        if (!i) {
          U.text(c, 'lanes', 12, CS_LANE_Y + 13, C.mute, 9, 'left', U.MONO);
          mask.forEach((v, k) => { U.shape(c, x0 + k * cw + 1, CS_LANE_Y, cw - 2, 18, v ? C.info : C.accent); U.text(c, v ? 'A' : 'B', x0 + k * cw + cw / 2, CS_LANE_Y + 13, C.bg, 10, 'center', U.MONO); });
          const top = CS_LANE_Y + 24, rh = Math.min(13, (h - 14 - top) / rows.length);
          rows.forEach((row, r) => {
            const y = top + r * rh, here = r === pc;
            if (rh >= 11 || row.head) U.text(c, row.name, 12, y + rh - 2, here ? C.ink : C.mute, 8, 'left', U.MONO);
            row.m.forEach((on, k) => {
              const x = x0 + k * cw + 1, col = row.side === 0 ? C.info : row.side === 1 ? C.accent : C.ink;
              if (on) { c.globalAlpha = r <= pc ? 1 : 0.3; c.fillStyle = col; c.fillRect(x, y + 1, cw - 2, rh - 2); c.globalAlpha = 1; }
              else { c.strokeStyle = C.line; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 1.5, cw - 3, rh - 3); }
            });
            if (here) { c.fillStyle = C.ink; c.fillRect(x0 - 5, y + 1, 3, rh - 2); }
          });
          return;
        }
        const bx = 150, bw = w - 330, bars = [];
        if (nIf) bars.push([`pass ${bars.length + 1}: if`, nIf, P.lenA, C.info]);
        if (nElse) bars.push([`pass ${bars.length + 1}: else`, nElse, P.lenB, C.accent]);
        bars.forEach(([name, n, len, col], k) => {
          const y = 42 + k * 30; U.text(c, name, 12, y + 12, C.ink, 11);
          c.fillStyle = C.grid; c.fillRect(bx, y, bw, 16); c.fillStyle = col; c.fillRect(bx, y, (bw * n) / 32, 16);
          U.text(c, `${n}/32 lanes × ${len} cycles`, bx + bw + 10, y + 12, C.mute, 10);
        });
        const y = 42 + 2 * 30 + 6; U.text(c, 'utilization', 12, y + 12, C.ink, 11);
        c.fillStyle = C.grid; c.fillRect(bx, y, bw, 16); c.fillStyle = util > 0.9 ? C.good : C.bad; c.fillRect(bx, y, bw * util, 16);
        U.text(c, `${used} of ${32 * body} lane-slots`, bx + bw + 10, y + 12, C.mute, 10);
        U.text(c, 'click a lane above to flip its branch', 12, h - 18, C.mute, 10);
      });
    },
  });

  // ---------- GPU-driven rendering: Hi-Z pyramid and two-phase occlusion culling ----------
  // A 2D top-down world seen by a 1D camera with a 64-texel depth buffer. Each simulated frame:
  //   phase 1: frustum test, then test every object against LAST frame's Hi-Z pyramid; draw the survivors.
  //   build:   a Hi-Z pyramid (max depth per texel, 64 -> 1) from the phase-1 depth buffer.
  //   phase 2: re-test the phase-1 rejects against this new pyramid; draw the ones that pass.
  // The survivors of each phase are appended to one packed instance-ID buffer read by an indirect draw.
  const HZ = 64, HZ_LEVELS = 7, GD_CAM = [320, 214], GD_FRAME = 1 / 30, GD_R = 6;
  const GD_WALLS = [[96, 128, 110, 12], [262, 100, 116, 12], [430, 140, 96, 12], [180, 64, 70, 10], [470, 70, 80, 10]];
  function gdCrowd(n) {
    const pts = [], r = U.rng(16);
    while (pts.length < n) { const x = 14 + r() * 612, y = 36 + r() * 160; if (Math.hypot(x - GD_CAM[0], y - GD_CAM[1]) < 40) continue; if (GD_WALLS.some(([a, b, w, h]) => x > a - 8 && x < a + w + 8 && y > b - 8 && y < b + h + 8)) continue; pts.push([x, y]); }
    return pts;
  }
  // depth-buffer column -> view ray; perspective, so columns are evenly spaced in tan(angle)
  const colRay = (c, yaw, half) => { const rel = Math.atan((((c + 0.5) / HZ) * 2 - 1) * Math.tan(half)); return { a: yaw + rel, cos: Math.cos(rel) }; };
  const toCol = (x, y, yaw, half) => { const dx = x - GD_CAM[0], dy = GD_CAM[1] - y, f = dx * Math.sin(yaw) + dy * Math.cos(yaw), s = dx * Math.cos(yaw) - dy * Math.sin(yaw); return { f, col: f > 0.5 ? ((s / f / Math.tan(half) + 1) / 2) * HZ : NaN }; };
  // forward (view-space) depth where the ray of a column hits an axis-aligned wall or a round enemy
  function hitBox(ray, [x, y, w, h]) { const dx = Math.sin(ray.a), dy = -Math.cos(ray.a), ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9);
    const t1 = (x - GD_CAM[0]) * ix, t2 = (x + w - GD_CAM[0]) * ix, t3 = (y - GD_CAM[1]) * iy, t4 = (y + h - GD_CAM[1]) * iy, tn = Math.max(Math.min(t1, t2), Math.min(t3, t4)), tf = Math.min(Math.max(t1, t2), Math.max(t3, t4));
    return tf >= Math.max(tn, 0) ? Math.max(tn, 0) * ray.cos : Infinity; }
  function hitCircle(ray, [x, y], r) { const dx = Math.sin(ray.a), dy = -Math.cos(ray.a), ox = x - GD_CAM[0], oy = y - GD_CAM[1], b = ox * dx + oy * dy, q = ox * ox + oy * oy - r * r, disc = b * b - q; return disc < 0 || b <= 0 ? Infinity : (b - Math.sqrt(disc)) * ray.cos; }
  function buildHiZ(depth) { const lv = [Float32Array.from(depth)]; for (let k = 1; k < HZ_LEVELS; k++) { const p = lv[k - 1], n = new Float32Array(p.length / 2); for (let i = 0; i < n.length; i++) n[i] = Math.max(p[2 * i], p[2 * i + 1]); lv.push(n); } return lv; }
  // conservative test: pick the level where the object's columns span at most 2 texels, compare its nearest depth with their max depth
  function hizTest(hz, c0, c1, zNear) { let L = 0; while (L < HZ_LEVELS - 1 && (c1 >> L) - (c0 >> L) > 1) L++; return zNear > Math.max(hz[L][c0 >> L], hz[L][c1 >> L]); }
  function gdFrame(S, P, yaw) {
    const half = (P.angle * Math.PI) / 360, rays = Array.from({ length: HZ }, (_, c) => colRay(c, yaw, half));
    const objs = []; // walls first, then enemies; each with its column range and nearest depth
    GD_WALLS.forEach((b) => { let c0 = HZ, c1 = -1, z = Infinity; rays.forEach((ray, c) => { const d = hitBox(ray, b); if (d < Infinity) { c0 = Math.min(c0, c); c1 = Math.max(c1, c); z = Math.min(z, d); } }); objs.push({ c0, c1, z, hit: (ray) => hitBox(ray, b) }); });
    S.pts.forEach((p) => { const { f, col } = toCol(p[0], p[1], yaw, half), r = (GD_R / Math.max(1, f) / Math.tan(half)) * (HZ / 2) + 0.5;
      objs.push({ c0: Math.floor(col - r), c1: Math.floor(col + r), z: f - GD_R, hit: (ray) => hitCircle(ray, p, GD_R) }); });
    const depth = new Float32Array(HZ).fill(Infinity), truth = new Float32Array(HZ).fill(Infinity);
    const raster = (o, buf) => { for (let c = o.c0; c <= o.c1; c++) { const d = o.hit(rays[c]); if (d < buf[c]) buf[c] = d; } };
    const prev = S.hiz, state = [], ids = [[], []];
    objs.forEach((o, k) => {
      if (!(o.c1 >= 0 && o.c0 < HZ && o.z > 0)) { state[k] = 'frustum'; return; }
      o.c0 = U.clamp(o.c0, 0, HZ - 1); o.c1 = U.clamp(o.c1, 0, HZ - 1); raster(o, truth);
      if (P.occlusion && prev && hizTest(prev, o.c0, o.c1, o.z)) { state[k] = 'reject'; return; }
      state[k] = 'p1'; ids[0].push(k); raster(o, depth);
    });
    const hiz1 = buildHiZ(depth);
    objs.forEach((o, k) => {
      if (state[k] !== 'reject') return;
      if (P.twoPhase && !hizTest(hiz1, o.c0, o.c1, o.z)) { state[k] = 'p2'; ids[1].push(k); raster(o, depth); } else state[k] = 'hiz';
    });
    // ground truth: a culled object that owns at least one column of the full depth buffer was visible, so it pops in late
    let popped = 0;
    objs.forEach((o, k) => { if (state[k] !== 'hiz') return; for (let c = o.c0; c <= o.c1; c++) if (o.hit(rays[c]) <= truth[c] + 1e-3) { state[k] = 'popped'; popped++; S.pop[k] = 0.35; break; } });
    S.hiz = buildHiZ(depth); S.state = state; S.ids = ids; S.depth = depth; S.rejected = state.filter((s) => s === 'p2' || s === 'hiz' || s === 'popped').length;
    S.popHist.push(popped); if (S.popHist.length > 30) S.popHist.shift();
  }
  define('gpu-driven-rendering', {
    h: 440,
    fidelity: 'model',
    modelNote: 'A 2D JS model of GPU-driven culling: a 64-texel 1D depth buffer, its Hi-Z max-depth pyramid, the two-phase occlusion tests and the packed indirect-draw buffer are all computed each simulated frame; nothing here runs or is timed on your GPU.',
    tip: 'Drag over the map to aim the camera',
    hint: 'Each simulated frame (30 per second), phase 1 tests every object against last frame’s Hi-Z pyramid. That is cheap but stale: when the camera turns, newly revealed enemies are tested against depths that belonged to other directions, get culled, and pop in a frame late (pink rings). Phase 2 builds a fresh pyramid from what phase 1 drew and re-tests the rejects, which catches them. Survivors are packed into one instance-ID buffer, and the CPU issues one indirect draw per phase without reading any counts back.',
    params: [
      { k: 'count', label: 'Enemies', min: 48, max: 384, step: 24, v: 168, reset: true },
      { k: 'occlusion', label: 'Hi-Z occlusion culling', type: 'bool', v: true },
      { k: 'twoPhase', label: 'Phase 2 (re-test against this frame)', type: 'bool', v: true },
      { k: 'turn', label: 'Camera turn speed', min: 0, max: 4, step: 0.1, v: 1.6 },
      { k: 'angle', label: 'Field of view', min: 30, max: 90, step: 1, v: 64, unit: '°' },
    ],
    init: (P) => ({ t: 0, phase: 0, acc: 0, pts: gdCrowd(P.count), pop: {}, popHist: [] }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down && I.mouse.inside && I.mouse.y < 218) S.aim = Math.atan2(I.mouse.x - GD_CAM[0], Math.max(1, GD_CAM[1] - I.mouse.y));
      else if (I.auto) S.aim = null;
      S.phase += dt * P.turn;
      for (const k in S.pop) if ((S.pop[k] -= dt) <= 0) delete S.pop[k];
      const half = (P.angle * Math.PI) / 360, limit = 1.5 - half;
      S.acc += dt;
      let guard = 0;
      while ((S.acc >= GD_FRAME || !S.state) && guard++ < 4) { S.acc = Math.max(0, S.acc - GD_FRAME); S.yaw = U.clamp(S.aim ?? 0.95 * Math.sin(S.phase * 0.8), -limit, limit); gdFrame(S, P, S.yaw); }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.state) return;
      const yaw = S.yaw, half = (P.angle * Math.PI) / 360, [cx, cy] = GD_CAM, st = S.state, nW = GD_WALLS.length;
      const count = (s) => st.filter((v) => v === s).length, n1 = S.ids[0].length, n2 = S.ids[1].length, pops = S.popHist.reduce((a, b) => a + b, 0);
      U.lanes(ctx, H, [{
        label: P.twoPhase ? 'two-phase occlusion culling' : 'phase 1 only: last frame’s Hi-Z', good: P.occlusion ? pops === 0 : null,
        verdict: `${n1 + n2} drawn · ${count('frustum')} frustum · ${count('hiz') + count('popped')} Hi-Z culled · ${pops} pops/s`,
        caption: !P.occlusion ? 'Occlusion culling is off: everything inside the frustum is drawn, hidden or not.'
          : P.twoPhase ? 'Phase 2 re-tests what phase 1 rejected against a pyramid built this frame, so disoccluded enemies appear on time.'
            : 'Without phase 2, enemies revealed by a fast turn are culled by stale depth and pop in late. Speed up the turn to see more.',
      }], (c, w) => {
        c.save(); c.beginPath(); c.rect(0, 28, w, 190); c.clip();
        U.field(c, 0, 28, w, 190, { kind: 'stone' });
        c.fillStyle = C.bg + '8c'; c.fillRect(0, 28, w, 190);
        // the view: one wedge per depth texel, cut at that texel's final depth
        c.fillStyle = C.yellow + '30';
        for (let k = 0; k < HZ; k++) { const a0 = colRay(k - 0.5, yaw, half).a, a1 = colRay(k + 0.5, yaw, half).a, d = Math.min(420, S.depth[k] / Math.cos((a0 + a1) / 2 - yaw)); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.sin(a0) * d, cy - Math.cos(a0) * d); c.lineTo(cx + Math.sin(a1) * d, cy - Math.cos(a1) * d); c.fill(); }
        S.pts.forEach(([x, y], k) => {
          const s = st[nW + k], col = s === 'p1' ? C.yellow : s === 'p2' ? C.good : s === 'popped' ? C.bad : s === 'hiz' ? C.blue : C.mute;
          U.hero(c, x, y + 6, { kind: 'brute', h: P.count > 240 ? 10 : 13, color: col, alpha: s === 'frustum' ? 0.3 : s === 'hiz' ? 0.55 : 1 });
          if (S.pop[nW + k]) { c.strokeStyle = C.bad; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.stroke(); c.lineWidth = 1; }
        });
        GD_WALLS.forEach((wall, k) => { U.wall(c, ...wall, U.themes.castle.ground[1]); if (st[k] === 'p2') { c.strokeStyle = C.good; c.strokeRect(wall[0] - 1, wall[1] - 1, wall[2] + 2, wall[3] + 2); } });
        U.hero(c, cx, cy + 12, { h: 24, color: C.info, face: yaw > 0 ? 1 : -1 });
        c.restore();
        // Hi-Z pyramid of this frame: level 0 is the 64-texel depth buffer, each level keeps the max (farthest) of two texels
        const px = 12, pw = 300, py = 240, rowH = 11;
        U.text(c, 'Hi-Z pyramid (max depth, near = bright)', px, py - 6, C.ink, 11);
        S.hiz.forEach((lvl, L) => {
          const tw = pw / lvl.length;
          for (let i = 0; i < lvl.length; i++) { const d = lvl[i]; c.fillStyle = d === Infinity ? C.grid : U.mix(C.bg2, C.yellow, U.clamp(1 - d / 260, 0.05, 1)); c.fillRect(px + i * tw + 0.5, py + L * rowH, Math.max(1, tw - 1), rowH - 2); }
          U.text(c, String(lvl.length), px + pw + 6, py + L * rowH + 8, C.mute, 8, 'left', U.MONO);
        });
        // the two indirect argument records and the packed instance-ID buffer they point into
        const bx = 340, by = 240, mono = (t, y, col = C.mute) => U.text(c, t, bx, y, col, 9, 'left', U.MONO);
        U.text(c, 'DrawIndexedIndirect args (indexCount 36)', bx, by - 6, C.ink, 11);
        mono(`cmd[0] instanceCount ${n1} firstInstance 0`, by + 12, C.yellow);
        mono(`cmd[1] instanceCount ${n2} firstInstance ${n1}`, by + 28, P.twoPhase ? C.good : C.mute);
        mono(`CPU-driven: ${n1 + n2} draw calls, culled on CPU`, by + 52);
        mono(`GPU-driven: ${P.twoPhase ? 2 : 1} drawIndirect, 0 readback`, by + 68, C.ink);
        const ids = S.ids[0].concat(S.ids[1]), cell = Math.min(10, 616 / Math.max(1, ids.length)), iy = 340;
        U.text(c, `instance IDs (${ids.length}; walls have a dark bar)`, 12, iy - 6, C.mute, 10);
        ids.forEach((id, j) => { c.fillStyle = j < n1 ? C.yellow : C.good; c.fillRect(12 + j * cell, iy, Math.max(1, cell - 1), 16); if (id < nW) { c.fillStyle = C.bg; c.fillRect(12 + j * cell, iy + 6, Math.max(1, cell - 1), 4); } });
        (U.phone ? [['phase 1', C.yellow], ['phase 2', C.good], ['hidden', C.blue], ['off screen', C.mute], ['popped', C.bad]] : [['phase 1 drawn', C.yellow], ['phase 2 drawn', C.good], ['Hi-Z culled', C.blue], ['frustum culled', C.mute], ['popped: visible but culled', C.bad]])
          .reduce((x, [name, col]) => { c.fillStyle = col; c.fillRect(x, 376, 8, 8); U.text(c, name, x + 12, 384, C.mute, 9); return x + 26 + name.length * (U.phone ? 9.6 : 5.4); }, 12);
        U.text(c, `this frame: phase 1 rejected ${S.rejected}, phase 2 rescued ${count('p2')}`, 12, 408, C.ink, 10);
      });
    },
  });

  // ---------- WebGPU: a live check plus compute particles ----------
  const GPU = { started: false, failed: false };
  const CPU_CAP = 4000, MAX = 400000, GROUP = 64;
  const formatCount = n => n.toLocaleString('en-US');
  function failGPU(reason) {
    console.warn('[webgpu]', reason);
    GPU.failed = true;
  }
  async function startGPU() {
    if (GPU.started) return;
    GPU.started = true;
    if (!navigator.gpu) { GPU.failed = true; return; }
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) { GPU.failed = true; return; }
      GPU.adapter = adapter;
      GPU.info = adapter.info || {};
      const device = await adapter.requestDevice();
      device.lost.then(info => failGPU(info.message));
      device.addEventListener('uncapturederror', e => failGPU(e.error.message));
      const canvas = document.createElement('canvas'), context = canvas.getContext('webgpu');
      canvas.width = 410; canvas.height = 280;
      const format = navigator.gpu.getPreferredCanvasFormat();
      context.configure({ device, format, alphaMode: 'premultiplied' });
      const sim = await gpuSim(device, format);
      Object.assign(GPU, { device, canvas, context, sim });
    } catch (e) { failGPU(e); }
  }
  // Two streams winding into a gravity well. Keep the radial phase and
  // angular offset alongside each position so the same particles can respawn.
  const WGSL = `
struct Particle { pos: vec2f, radius: f32, spread: f32 };
struct Params { time: f32, dt: f32, count: f32, padding: f32, center: vec2f };
@group(0) @binding(0) var<storage, read_write> ps: array<Particle>;
@group(0) @binding(1) var<uniform> u: Params;
@compute @workgroup_size(64)
fn step(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= u32(u.count)) { return; }
  var p = ps[i];
  p.radius = fract(p.radius - u.dt * .085);
  let r = p.radius;
  let a = f32(i % 2u) * 3.141593 + u.time * .62 - r * 6.8 + p.spread;
  let d = (.105 + r * .85) * (1. + p.spread * .14);
  let x = cos(a) * d;
  p.pos = u.center + vec2f(x, sin(a) * d * .83 + x * .24);
  ps[i] = p;
}`;
  const colorVec = hex => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(',');
  // The vertex stage sees the same storage buffer with a read-only binding.
  const WGSL_DRAW = `
struct Particle { pos: vec2f, radius: f32, spread: f32 };
@group(0) @binding(0) var<storage, read> ps: array<Particle>;
struct VOut { @builtin(position) pos: vec4f, @location(0) color: vec4f };
@vertex
fn vs(@builtin(vertex_index) i: u32) -> VOut {
  let p = ps[i];
  var o: VOut;
  o.pos = vec4f(p.pos, 0., 1.);
  let hue = select(vec3f(${colorVec(C.info)}), vec3f(${colorVec(C.accent)}), (i % 2u) == 1u);
  let energy = (.12 + .28 * p.radius) * min(1., 100000. / f32(arrayLength(&ps)));
  o.color = vec4f(hue * hue * energy, energy);
  return o;
}
@fragment
fn fs(v: VOut) -> @location(0) vec4f { return v.color; }`;
  function seedParticles(count) {
    const data = new Float32Array(count * 4), r = U.rng(5);
    for (let i = 0; i < count; i++) {
      data[i * 4 + 2] = r();
      data[i * 4 + 3] = (r() + r() + r() - 1.5) * .72;
    }
    return data;
  }
  async function gpuSim(d, format) {
    const module = d.createShaderModule({ code: WGSL }), draw = d.createShaderModule({ code: WGSL_DRAW });
    const buffer = d.createBuffer({ size: MAX * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    d.queue.writeBuffer(buffer, 0, seedParticles(MAX));
    const uniform = d.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const add = { srcFactor: 'one', dstFactor: 'one', operation: 'add' };
    const [compute, render] = await Promise.all([
      d.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'step' } }),
      d.createRenderPipelineAsync({
        layout: 'auto', vertex: { module: draw, entryPoint: 'vs' },
        fragment: { module: draw, entryPoint: 'fs', targets: [{ format, blend: { color: add, alpha: add } }] },
        primitive: { topology: 'point-list' },
      }),
    ]);
    const cg = d.createBindGroup({ layout: compute.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer } }, { binding: 1, resource: { buffer: uniform } },
    ] });
    return { buffer, uniform, compute, render, cg };
  }
  function gpuFrame(c, S, count, top) {
    const { sim, device, canvas, context } = GPU;
    if (sim.count !== count) {
      sim.count = count;
      sim.rg = device.createBindGroup({ layout: sim.render.getBindGroupLayout(0), entries: [
        { binding: 0, resource: { buffer: sim.buffer, size: count * 16 } },
      ] });
    }
    device.queue.writeBuffer(sim.uniform, 0, new Float32Array([S.t, S.dt, count, 0, S.x, S.y, 0, 0]));
    const enc = device.createCommandEncoder();
    const cp = enc.beginComputePass();
    cp.setPipeline(sim.compute); cp.setBindGroup(0, sim.cg); cp.dispatchWorkgroups(Math.ceil(count / GROUP)); cp.end();
    const rp = enc.beginRenderPass({ colorAttachments: [{
      view: context.getCurrentTexture().createView(), clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'store',
    }] });
    rp.setPipeline(sim.render); rp.setBindGroup(0, sim.rg); rp.draw(count); rp.end();
    device.queue.submit([enc.finish()]);
    U.blit(c, canvas, 0, top, 410, 280);
  }
  function cpuFrame(c, S, top) {
    const p = S.cpu;
    c.globalAlpha = .53;
    for (let arm = 0; arm < 2; arm++) {
      c.fillStyle = arm ? C.accent : C.info;
      for (let i = arm; i < CPU_CAP; i += 2) {
        const k = i * 4, r = p[k + 2] = (p[k + 2] + 1 - S.dt * .085) % 1, spread = p[k + 3];
        const a = arm * Math.PI + S.t * .62 - r * 6.8 + spread, d = (.105 + r * .85) * (1 + spread * .14);
        const x = Math.cos(a) * d, y = Math.sin(a) * d * .83 + x * .24;
        c.fillRect(Math.round((1 + S.x + x) * 205), top + Math.round((1 - S.y - y) * 140), 2, 2);
      }
    }
    c.globalAlpha = 1;
  }
  function capabilities(c, pending) {
    const left = 424, right = 626;
    let y = 53;
    U.text(c, 'this browser reports', left, y, C.ink, 12);
    const line = (k, v, color = C.ink) => {
      y += 23;
      U.text(c, k, left, y, C.mute, 10);
      U.text(c, String(v), right, y, color, 11, 'right');
    };
    line('navigator.gpu', navigator.gpu ? 'present' : 'missing', navigator.gpu ? C.good : C.bad);
    if (GPU.adapter) {
      const L = GPU.adapter.limits, f = GPU.adapter.features;
      line('vendor', GPU.info.vendor || 'hidden');
      line('architecture', GPU.info.architecture || 'hidden');
      line('max workgroup size X', L.maxComputeWorkgroupSizeX);
      line('threads per workgroup', L.maxComputeInvocationsPerWorkgroup);
      line('storage buffer', `${Math.round(L.maxStorageBufferBindingSize / 1048576)} MiB`);
      line('bind groups', L.maxBindGroups);
      line('timestamp-query', f.has('timestamp-query') ? 'yes' : 'no', f.has('timestamp-query') ? C.good : C.mute);
      line('shader-f16', f.has('shader-f16') ? 'yes' : 'no', f.has('shader-f16') ? C.good : C.mute);
    } else {
      line('adapter', pending ? 'requesting…' : 'none', pending ? C.mute : C.bad);
      line('fallback', 'JavaScript', C.accent);
      line('demo particle cap', formatCount(CPU_CAP));
    }
  }
  define('webgpu', {
    h: 320,
    fidelity: 'live-gpu',
    modelNote: 'When navigator.gpu is available, every particle really updates in a WGSL @compute pass and is drawn from the same storage buffer with zero CPU readback; without WebGPU (or with the fallback forced) a capped JavaScript loop stands in.',
    tip: 'Drag to move the center of the spiral',
    hint: 'One WebGPU thread advances each particle. A draw reads the same storage buffer without copying positions to JavaScript. Switch to the CPU to try the fallback. This demo caps the JavaScript loop at 4,000 particles. The panel reports the adapter limits, which can exceed the limits requested by the demo.',
    params: [
      { k: 'count', label: 'Particles', min: 10000, max: MAX, step: 10000, v: 100000 },
      { k: 'cpu', label: 'Force JavaScript fallback', type: 'bool', v: false },
    ],
    init() {
      startGPU();
      return { t: 0, dt: 0, x: 0, y: 0, cpu: seedParticles(CPU_CAP) };
    },
    update(S, dt, P, I) {
      S.t += dt; S.dt = dt;
      const m = I.mouse;
      if (m?.down && m.inside && m.x < 410) {
        S.x = U.clamp(m.x / 205 - 1, -.55, .55);
        S.y = U.clamp(1 - (m.y - 28) / 140, -.55, .55);
      }
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const ready = !!GPU.device && !GPU.failed && !P.cpu, pending = !GPU.device && !GPU.failed;
      const count = ready ? P.count : CPU_CAP;
      const verdict = ready ? `${formatCount(count)} particles · ${formatCount(Math.ceil(count / GROUP))} workgroups` :
        `${formatCount(count)} of ${formatCount(P.count)} particles`;
      U.lanes(ctx, H, [{
        label: ready ? 'WebGPU compute shader' : pending && !P.cpu ? 'JavaScript while WebGPU starts' : 'JavaScript fallback',
        good: ready ? true : null, verdict,
        caption: ready ? 'Groups of 64 threads update the same buffer the draw reads. No particle data comes back to the CPU.' :
          'JavaScript updates a smaller swarm one particle at a time.',
      }], c => {
        c.save(); c.beginPath(); c.rect(0, 28, 410, 280); c.clip();
        U.world(c, 0, 28, 410, 280, { theme: 'space', sun: false, line: 280 });
        const x = (1 + S.x) * 205, y = 28 + (1 - S.y) * 140;
        U.glow(c, x, y, 100, C.violet, .44);
        c.globalCompositeOperation = 'lighter';
        if (ready) gpuFrame(c, S, count, 28);
        else cpuFrame(c, S, 28);
        c.globalCompositeOperation = 'source-over';
        U.glow(c, x, y, 28, C.ink, .8);
        U.planet(c, x, y, 12, C.bg);
        const shipY = 260 + 9 * Math.sin(S.t * 2);
        U.glow(c, 39, shipY - 12, 18, C.accent, .8);
        U.prop(c, 'ship', 54, shipY, 27, { rot: -.36 });
        c.restore();
        capabilities(c, pending);
      });
    },
  });
})();
