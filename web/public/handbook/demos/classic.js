// Demos for the classic-era techniques: BSP, PVS, portals, lightmaps, lockstep, lag compensation, fixed point, SDF
(() => {
  const { define, U } = window.Demo; const { C } = U;
  const cross = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
  const segHit = (p, q, a, b) => { const d1 = cross(a[0], a[1], b[0], b[1], p[0], p[1]), d2 = cross(a[0], a[1], b[0], b[1], q[0], q[1]), d3 = cross(p[0], p[1], q[0], q[1], a[0], a[1]), d4 = cross(p[0], p[1], q[0], q[1], b[0], b[1]); return d1 * d2 < 0 && d3 * d4 < 0; };
  const paintOf = (id) => ['#d98a5f', '#e6b566', '#8fb39a', '#7f9cc0', '#b296c9', '#d98fa0'][id % 6];

  // ---------- BSP trees ----------
  const BSP_SEGS = (() => { const s = [], box = (x, y, w, h) => { s.push([x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]); };
    s.push([0, 0, 120, 0], [160, 0, 280, 0], [280, 0, 280, 170], [280, 170, 0, 170], [0, 170, 0, 0]); // outer room with a gap
    for (let gx = 0; gx < 5; gx++) for (let gy = 0; gy < 3; gy++) { if ((gx + gy) % 2) continue; box(22 + gx * 54, 22 + gy * 52, 12 + ((gx * 7 + gy * 3) % 3) * 4, 12); }
    s.push([95, 66, 140, 84], [180, 100, 232, 128], [62, 120, 92, 138], [150, 20, 168, 42], [200, 60, 240, 74]); return s.map((a, id) => ({ a: [a[0], a[1]], b: [a[2], a[3]], id })); })();
  const BSP_E = 1e-6, sideOf = (sp, p) => cross(sp.a[0], sp.a[1], sp.b[0], sp.b[1], p[0], p[1]);
  // keep the part of a convex polygon on one side of the splitter's line (sign +1 = front, -1 = back)
  function clipPoly(poly, sp, sign) {
    const out = [];
    for (let k = 0; k < poly.length; k++) { const p = poly[k], q = poly[(k + 1) % poly.length], a = sign * sideOf(sp, p), b = sign * sideOf(sp, q);
      if (a >= 0) out.push(p); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }
    return out;
  }
  // the splitter's infinite line cut to this node's convex cell: the partition plane drawn on the map
  function planeIn(poly, sp) {
    const dx = sp.b[0] - sp.a[0], dy = sp.b[1] - sp.a[1], L = dx * dx + dy * dy, ts = [], at = (p) => ((p[0] - sp.a[0]) * dx + (p[1] - sp.a[1]) * dy) / L;
    for (let k = 0; k < poly.length; k++) { const p = poly[k], q = poly[(k + 1) % poly.length], a = sideOf(sp, p), b = sideOf(sp, q);
      if (Math.abs(a) < 1e-3) ts.push(at(p)); else if (a * b < 0) { const t = a / (a - b); ts.push(at([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])); } }
    if (ts.length < 2) return null; const lo = Math.min(...ts), hi = Math.max(...ts);
    return hi - lo < 1e-6 ? null : [[sp.a[0] + dx * lo, sp.a[1] + dy * lo], [sp.a[0] + dx * hi, sp.a[1] + dy * hi]];
  }
  // Build once, offline. Each candidate splitter is scored as 8 x (walls it cuts) + |front - back|, the classic
  // trade-off: few splits keep the wall count low, balance keeps the tree shallow.
  function bspBuild(segs, region, depth, stats) {
    if (!segs.length) return null;
    let best = 0, bestScore = Infinity;
    segs.forEach((sp, k) => {
      let splits = 0, front = 0, back = 0;
      for (const s of segs) { if (s === sp) continue; const sa = sideOf(sp, s.a), sb = sideOf(sp, s.b);
        if (Math.abs(sa) < BSP_E && Math.abs(sb) < BSP_E) continue; if (sa >= -BSP_E && sb >= -BSP_E) front++; else if (sa <= BSP_E && sb <= BSP_E) back++; else { splits++; front++; back++; } }
      const score = splits * 8 + Math.abs(front - back); if (score < bestScore) { bestScore = score; best = k; }
    });
    const sp = segs[best], on = [sp], front = [], back = [];
    for (const s of segs) { if (s === sp) continue; const sa = sideOf(sp, s.a), sb = sideOf(sp, s.b);
      if (Math.abs(sa) < BSP_E && Math.abs(sb) < BSP_E) on.push(s); else if (sa >= -BSP_E && sb >= -BSP_E) front.push(s); else if (sa <= BSP_E && sb <= BSP_E) back.push(s);
      else { stats.splits++; const t = sa / (sa - sb), m = [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t], A = { a: s.a, b: m, id: s.id }, B = { a: m, b: s.b, id: s.id }; (sa > 0 ? front : back).push(A); (sa > 0 ? back : front).push(B); } }
    stats.nodes++; stats.depth = Math.max(stats.depth, depth); stats.planes.push({ line: planeIn(region, sp), depth });
    const F = bspBuild(front, clipPoly(region, sp, 1), depth + 1, stats), B = bspBuild(back, clipPoly(region, sp, -1), depth + 1, stats), bb = [1e9, 1e9, -1e9, -1e9];
    for (const s of on) for (const q of [s.a, s.b]) { bb[0] = Math.min(bb[0], q[0]); bb[1] = Math.min(bb[1], q[1]); bb[2] = Math.max(bb[2], q[0]); bb[3] = Math.max(bb[3], q[1]); }
    for (const c of [F, B]) if (c) { bb[0] = Math.min(bb[0], c.bb[0]); bb[1] = Math.min(bb[1], c.bb[1]); bb[2] = Math.max(bb[2], c.bb[2]); bb[3] = Math.max(bb[3], c.bb[3]); }
    return { sp, on, front: F, back: B, bb };
  }
  const BSP = (() => { const stats = { nodes: 0, splits: 0, depth: 0, planes: [] }; const root = bspBuild(BSP_SEGS.slice(), [[0, 0], [280, 0], [280, 170], [0, 170]], 0, stats); return { root, ...stats, walls: BSP_SEGS.length + stats.splits }; })();
  const BSP_WAY = [[40, 95], [170, 95], [268, 95], [268, 152], [150, 152], [10, 152], [10, 95]];
  const BSP_MAP = 160 / 170; // map scale inside each 200 px lane (28 px header, 160 px tall map)
  const bspDist = (p, s) => { const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], t = U.clamp(((p[0] - s.a[0]) * ex + (p[1] - s.a[1]) * ey) / (ex * ex + ey * ey), 0, 1); return Math.hypot(p[0] - s.a[0] - ex * t, p[1] - s.a[1] - ey * t); };
  const bspFree = (from, to) => to[0] > 3 && to[0] < 277 && to[1] > 3 && to[1] < 167 && BSP_SEGS.every((s) => !segHit(from, to, s.a, s.b) && (bspDist(to, s) >= 3 || bspDist(to, s) >= bspDist(from, s)));
  // move with wall sliding: try the full step, then each axis alone
  function bspMove(cam, dx, dy) {
    const p = [cam.x, cam.y];
    for (const [mx, my] of [[dx, dy], [dx, 0], [0, dy]]) { if (!mx && !my) continue; const q = [cam.x + mx, cam.y + my]; if (bspFree(p, q)) { cam.x = q[0]; cam.y = q[1]; return true; } }
    return false;
  }
  const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  define('bsp-trees', {
    h: 400,
    fidelity: 'live-sim',
    tip: 'Drag the hero on the map to move, drag elsewhere to aim. Arrows or WASD walk when the canvas has focus.',
    hint: 'The map is on the left, and what the camera sees is on the right. Top: every wall is sorted by distance and painted back to front, so a far wall can land over a near one at the wrong height. Bottom: the level was cut into a BSP tree before the game started; walking it near to far fills each screen column exactly once (Doom\u2019s solidsegs) and stops as soon as the screen is full. Turn on the walk steps to watch it fill wall by wall.',
    params: [
      { k: 'autoWalk', label: 'Auto-walk', type: 'bool', v: true },
      { k: 'speed', label: 'Auto-walk speed', min: 0, max: 1, step: 0.05, v: 0.4 },
      { k: 'showPlanes', label: 'Show BSP splitting planes', type: 'bool', v: true },
      { k: 'stepAnim', label: 'Animate the near-to-far walk', type: 'bool', v: false },
      { k: 'stepLimit', label: 'BSP walk: stop after N walls', min: 0, max: 60, step: 1, v: 0, fmt: (v) => (v ? String(v) : 'all') },
    ],
    init: () => ({ t: 0, cam: { x: 40, y: 95, ang: 0 }, wp: 1, stuck: 0, wasAuto: true }),
    update(S, dt, P, I) {
      S.t += dt;
      const cam = S.cam, m = I.mouse, lane = Math.floor(m.y / 200), wx = m.x / BSP_MAP, wy = (m.y - lane * 200 - 28) / BSP_MAP;
      const onMap = m.inside && lane >= 0 && lane < 2 && wx >= 0 && wx <= 280 && wy >= 0 && wy <= 170;
      if (m.clicked && onMap) S.drag = Math.hypot(wx - cam.x, wy - cam.y) < 18 ? 'move' : 'aim';
      if (!m.down) S.drag = null;
      if (S.drag && onMap) {
        if (S.drag === 'move') { cam.x = U.clamp(wx, 4, 276); cam.y = U.clamp(wy, 4, 166); } else if (Math.hypot(wx - cam.x, wy - cam.y) > 2) cam.ang = Math.atan2(wy - cam.y, wx - cam.x);
      }
      const k = I.keys, fwd = (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0) - (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0), turn = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
      const auto = P.autoWalk && I.auto && !S.drag && !fwd && !turn;
      if (fwd || turn) { cam.ang += turn * 2.4 * dt; bspMove(cam, Math.cos(cam.ang) * fwd * 70 * dt, Math.sin(cam.ang) * fwd * 70 * dt); }
      else if (auto) {
        if (!S.wasAuto) { // resume from wherever the player left the camera: head for the nearest waypoint in sight
          let bestD = Infinity; BSP_WAY.forEach((w, n) => { const d = Math.hypot(w[0] - cam.x, w[1] - cam.y); if (d < bestD && BSP_SEGS.every((s) => !segHit([cam.x, cam.y], w, s.a, s.b))) { bestD = d; S.wp = n; } });
        }
        const w = BSP_WAY[S.wp % BSP_WAY.length], dx = w[0] - cam.x, dy = w[1] - cam.y, d = Math.hypot(dx, dy);
        if (d < 6) S.wp++;
        const head = Math.atan2(dy, dx), want = head + 0.45 * Math.sin(S.t * 1.1), diff = wrapAngle(want - cam.ang);
        cam.ang += U.clamp(diff, -2.2 * dt, 2.2 * dt);
        const go = 60 * P.speed * dt * Math.max(0, Math.cos(wrapAngle(head - cam.ang)));
        if (go > 0 && !bspMove(cam, (dx / (d || 1)) * go, (dy / (d || 1)) * go)) { S.stuck += dt; if (S.stuck > 0.6) { S.wp++; S.stuck = 0; } } else S.stuck = 0;
      }
      S.wasAuto = auto;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const { x: cx, y: cy, ang } = S.cam, ca = Math.cos(ang), sa = Math.sin(ang), N = 160;
      const proj = (s) => { let f0 = (s.a[0] - cx) * ca + (s.a[1] - cy) * sa, r0 = -(s.a[0] - cx) * sa + (s.a[1] - cy) * ca, f1 = (s.b[0] - cx) * ca + (s.b[1] - cy) * sa, r1 = -(s.b[0] - cx) * sa + (s.b[1] - cy) * ca;
        if (f0 < 1 && f1 < 1) return null; if (f0 < 1) { const u = (1 - f0) / (f1 - f0); r0 += (r1 - r0) * u; f0 = 1; } if (f1 < 1) { const u = (1 - f1) / (f0 - f1); r1 += (r0 - r1) * u; f1 = 1; }
        const c0 = N / 2 + (r0 / f0) * (N / 2), c1 = N / 2 + (r1 / f1) * (N / 2), lo = Math.max(0, Math.ceil(Math.min(c0, c1))), hi = Math.min(N - 1, Math.floor(Math.max(c0, c1))); return lo > hi ? null : { lo, hi }; };
      // ground truth per column: brute-force raycast against every wall (used only to grade the painter)
      const truth = new Array(N).fill(-1);
      for (let c = 0; c < N; c++) { let best = 1e9; const rr = (c + 0.5 - N / 2) / (N / 2), dx = ca - sa * rr, dy = sa + ca * rr; for (const s of BSP_SEGS) { const ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const u = ((s.a[0] - cx) * ey - (s.a[1] - cy) * ex) / den, v = ((s.a[0] - cx) * dy - (s.a[1] - cy) * dx) / den; if (u > 0 && v >= 0 && v <= 1 && u < best) { best = u; truth[c] = s.id; } } }
      // forward distance from the camera to the line of wall s, along the ray of column c: the height that wall really has in that column
      const hitD = (c, s) => { const rr = (c + 0.5 - N / 2) / (N / 2), dx = ca - sa * rr, dy = sa + ca * rr, ex = s.b[0] - s.a[0], ey = s.b[1] - s.a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return 60; const u = ((s.a[0] - cx) * ey - (s.a[1] - cy) * ex) / den; return u > 1 ? u : 60; }, px = (c, s) => Math.min(120, 1800 / hitD(c, s)); // wall height on screen, in pixels
      // painter: sort by midpoint distance, draw everything back to front
      const order = BSP_SEGS.map((s) => ({ s, d: Math.hypot((s.a[0] + s.b[0]) / 2 - cx, (s.a[1] + s.b[1]) / 2 - cy) })).sort((a, b) => b.d - a.d), paint = new Array(N).fill(-1); let pw = 0, pdrawn = 0;
      for (const { s } of order) { const p = proj(s); if (!p) continue; pdrawn++; for (let c = p.lo; c <= p.hi; c++) { paint[c] = s.id; pw += px(c, s); } }
      const wrong = paint.filter((id, c) => id !== truth[c]).length;
      // BSP walk, near side first; each column is claimed by the first wall that reaches it (solidsegs)
      const boxOut = (b) => { const pts = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(([x, y]) => [(x - cx) * ca + (y - cy) * sa, -(x - cx) * sa + (y - cy) * ca]); return pts.every(([f]) => f < 1) || pts.every(([f, r]) => r > f) || pts.every(([f, r]) => r < -f); };
      const walkBsp = (limit) => {
        const out = { cov: new Array(N).fill(-1), seg: new Array(N).fill(null), left: N, visited: 0, skipped: 0, bw: 0, seen: new Set(), last: null };
        const stop = () => !out.left || (limit && out.visited >= limit);
        const walk = (n) => { if (!n || stop()) return; if (boxOut(n.bb)) { out.skipped++; return; } const side = sideOf(n.sp, [cx, cy]) >= 0; walk(side ? n.front : n.back); if (stop()) return;
          for (const s of n.on) { if (stop()) return; out.visited++; out.seen.add(s.id); out.last = s; const p = proj(s); if (!p) continue; for (let c = p.lo; c <= p.hi; c++) if (out.cov[c] < 0) { out.cov[c] = s.id; out.seg[c] = s; out.left--; out.bw += px(c, s); } }
          walk(side ? n.back : n.front); };
        walk(BSP.root); return out;
      };
      const full = walkBsp(0), limit = P.stepAnim ? 1 + (Math.floor(S.t * 2.5) % (full.visited + 4)) : P.stepLimit, stepping = limit > 0 && limit < full.visited, bsp = stepping ? walkBsp(limit) : full;
      const solid = []; for (let c = 0; c < N; c++) { if (bsp.cov[c] < 0) continue; if (solid.length && solid[solid.length - 1][1] === c - 1) solid[solid.length - 1][1] = c; else solid.push([c, c]); }
      U.lanes(ctx, H, [
        { label: `sort the walls, draw all ${pdrawn} of them`, good: false, verdict: `${(pw / Math.max(1, full.bw)).toFixed(1)}× the pixels, ${wrong} wrong columns`, verdictGood: false, caption: 'red-tinted columns are a far wall painted over a near one, drawn at the far wall\u2019s own height: sorting by midpoint fails on long walls' },
        { label: stepping ? `BSP walk, step ${bsp.visited} of ${full.visited}` : 'walk the BSP tree, near to far', good: true,
          verdict: stepping ? `${N - bsp.left}/${N} columns solid, ${solid.length} solidsegs` : `every pixel once, ${full.visited} of ${BSP.walls} walls visited`,
          caption: `built once offline: ${BSP.nodes} nodes, ${BSP.splits} walls split, depth ${BSP.depth} (splitter score = 8 \u00d7 splits + |front \u2212 back|); ${bsp.skipped} subtrees culled by their bounding box this frame` },
      ], (c, w, h, lane) => {
        const top = 28, tall = h - 40, scale = tall / 170, map = 280 * scale, left = map + 2, wide = w - left, step = wide / N, columns = lane ? bsp.cov : paint;
        c.save(); c.beginPath(); c.rect(0, top, map, tall); c.clip();
        U.field(c, 0, top, map, tall, { kind: 'stone', seed: 5 });
        c.translate(0, top); c.scale(scale, scale);
        c.fillStyle = `${C.yellow}33`; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + (ca + sa) * 300, cy + (sa - ca) * 300); c.lineTo(cx + (ca - sa) * 300, cy + (sa + ca) * 300); c.fill();
        if (P.showPlanes) {
          c.lineWidth = 1; c.setLineDash([4, 3]);
          BSP.planes.forEach(({ line, depth }) => { if (!line) return; c.strokeStyle = U.mix(C.info, C.line, U.clamp(depth / (BSP.depth + 1), 0, 0.8)); c.globalAlpha = depth ? 0.75 : 1; c.lineWidth = depth ? 1 : 2; c.beginPath(); c.moveTo(...line[0]); c.lineTo(...line[1]); c.stroke(); });
          c.setLineDash([]); c.globalAlpha = 1; c.lineWidth = 1;
        }
        BSP_SEGS.forEach((seg) => { c.globalAlpha = lane && !bsp.seen.has(seg.id) ? 0.3 : 1; U.pixelLine(c, ...seg.a, ...seg.b, paintOf(seg.id), 4); });
        c.globalAlpha = 1;
        if (lane && stepping && bsp.last) U.pixelLine(c, ...bsp.last.a, ...bsp.last.b, C.ink, 5);
        U.hero(c, cx, cy + 8, { h: 18, color: C.info, face: ca < 0 ? -1 : 1 });
        c.strokeStyle = C.info; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + ca * 14, cy + sa * 14); c.stroke(); c.lineWidth = 1;
        c.restore();
        c.fillStyle = '#24404c'; c.fillRect(left, top, wide, tall / 2);
        c.fillStyle = '#3f4a52'; c.fillRect(left, top + tall / 2, wide, tall / 2);
        for (let k = 0; k < N; k++) {
          if (columns[k] < 0) continue;
          // height comes from the wall this method actually drew in the column, not from the true nearest wall
          const seg = lane ? bsp.seg[k] : BSP_SEGS[columns[k]], distance = Math.max(4, hitD(k, seg)), height = Math.min(tall, (tall * 18) / distance), x = Math.floor(left + k * step), y = top + (tall - height) / 2;
          const bad = !lane && columns[k] !== truth[k], base = U.mix(paintOf(columns[k]), '#24404c', U.clamp(distance / 260, 0, 0.6));
          c.fillStyle = bad ? U.mix(base, C.bad, 0.6) : lane && stepping && bsp.last && columns[k] === bsp.last.id ? U.mix(base, C.ink, 0.45) : base;
          c.fillRect(x, y, Math.ceil(step), height);
        }
        if (lane) { // the solidsegs list: column ranges already owned by a nearer wall
          c.fillStyle = C.bg; c.fillRect(left, top + tall - 5, wide, 5);
          c.fillStyle = C.good; solid.forEach(([a, b]) => c.fillRect(left + a * step, top + tall - 4, (b - a + 1) * step, 3));
        }
      });
    },
  });

  // ---------- shared room grid for PVS and portals ----------
  const GX = 11, GY = 3, CS = 58;
  const GRID = (() => { const r = U.rng(12), doors = new Map(), key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`), seen = new Set([0]), stack = [0];
    const nb = (c) => { const x = c % GX, y = (c / GX) | 0, o = []; if (x > 0) o.push(c - 1); if (x < GX - 1) o.push(c + 1); if (y > 0) o.push(c - GX); if (y < GY - 1) o.push(c + GX); return o; };
    while (stack.length) { const c = stack[stack.length - 1], opts = nb(c).filter((n) => !seen.has(n)); if (!opts.length) { stack.pop(); continue; } const n = opts[(r() * opts.length) | 0]; doors.set(key(c, n), 0.25 + r() * 0.5); seen.add(n); stack.push(n); }
    for (let k = 0; k < 9; k++) { const c = (r() * GX * GY) | 0, o = nb(c), n = o[(r() * o.length) | 0]; if (!doors.has(key(c, n))) doors.set(key(c, n), 0.3 + r() * 0.4); }
    const walls = [], portals = [], DW = 16;
    for (let c = 0; c < GX * GY; c++) { const x = c % GX, y = (c / GX) | 0;
      for (const [n, vert] of [[c + 1, true], [c + GX, false]]) { if ((vert && x === GX - 1) || (!vert && y === GY - 1)) continue; const p0 = vert ? [(x + 1) * CS, y * CS] : [x * CS, (y + 1) * CS], p1 = vert ? [(x + 1) * CS, (y + 1) * CS] : [(x + 1) * CS, (y + 1) * CS], f = doors.get(key(c, n));
        if (f == null) walls.push([p0, p1]); else { const m = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f], d = vert ? [0, DW / 2] : [DW / 2, 0], a = [m[0] - d[0], m[1] - d[1]], b = [m[0] + d[0], m[1] + d[1]]; walls.push([p0, a], [b, p1]); portals.push({ c, n, a, b }); } } }
    walls.push([[0, 0], [GX * CS, 0]], [[GX * CS, 0], [GX * CS, GY * CS]], [[GX * CS, GY * CS], [0, GY * CS]], [[0, GY * CS], [0, 0]]);
    const objs = []; for (let c = 0; c < GX * GY; c++) for (let k = 0; k < 4; k++) objs.push({ c, x: (c % GX) * CS + 10 + r() * (CS - 20), y: ((c / GX) | 0) * CS + 12 + r() * (CS - 22) });
    // camera loop: Euler tour of the door tree
    const adj = {}; portals.forEach((p) => { (adj[p.c] ||= []).push(p); (adj[p.n] ||= []).push({ c: p.n, n: p.c, a: p.a, b: p.b }); });
    const ctr = (c) => [(c % GX) * CS + CS / 2, ((c / GX) | 0) * CS + CS / 2], path = [ctr(0)], vis = new Set([0]);
    const tour = (c) => { for (const p of adj[c] || []) { if (vis.has(p.n)) continue; vis.add(p.n); const m = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2]; path.push(m, ctr(p.n)); tour(p.n); path.push(m, ctr(c)); } }; tour(0);
    const lens = [0]; for (let k = 1; k < path.length; k++) lens.push(lens[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
    return { walls, portals, objs, adj, path, lens, cellOf: (x, y) => U.clamp(Math.floor(y / CS), 0, GY - 1) * GX + U.clamp(Math.floor(x / CS), 0, GX - 1) }; })();
  const gridCam = (t) => { const G = GRID, L = G.lens[G.lens.length - 1], d = (t * 34) % L; let k = 1; while (G.lens[k] < d) k++; const u = (d - G.lens[k - 1]) / (G.lens[k] - G.lens[k - 1] || 1), a = G.path[k - 1], b = G.path[k];
    const d2 = Math.min(L - 0.01, d + 14); let k2 = 1; while (G.lens[k2] < d2) k2++; const u2 = (d2 - G.lens[k2 - 1]) / (G.lens[k2] - G.lens[k2 - 1] || 1), a2 = G.path[k2 - 1], b2 = G.path[k2];
    const x = U.lerp(a[0], b[0], u), y = U.lerp(a[1], b[1], u), lx = U.lerp(a2[0], b2[0], u2), ly = U.lerp(a2[1], b2[1], u2); return { x, y, ang: Math.atan2(ly - y, lx - x) + Math.sin(t * 0.9) * 0.5 }; };
  const relAng = (cam, px, py) => { let a = Math.atan2(py - cam.y, px - cam.x) - cam.ang; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const FOV = Math.PI / 2;
  const inFrustum = (cam, o) => Math.abs(relAng(cam, o.x, o.y)) < FOV / 2;
  const clearRay = (p, q, extra) => { for (const w of GRID.walls) if (segHit(p, q, w[0], w[1])) return false; for (const w of extra || []) if (segHit(p, q, w[0], w[1])) return false; return true; };
  // Top-down rooms. lit = set of rooms the method draws; state per crate: 0 skipped, 1 drawn but hidden, 2 drawn and visible.
  function drawGrid(ctx, top, cam, lit, state, door, wedges = [[-FOV / 2, FOV / 2]]) {
    ctx.save(); ctx.translate(0, top);
    ctx.fillStyle = '#1b262c'; ctx.fillRect(0, 0, U.W, GY * CS);
    ctx.fillStyle = '#34454d'; lit.forEach((c) => ctx.fillRect((c % GX) * CS, ((c / GX) | 0) * CS, CS, CS));
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, GX * CS, GY * CS); ctx.clip();
    ctx.fillStyle = `${C.yellow}2e`;
    wedges.forEach(([from, to]) => { ctx.beginPath(); ctx.moveTo(cam.x, cam.y); ctx.arc(cam.x, cam.y, 700, cam.ang + from, cam.ang + to); ctx.fill(); });
    ctx.restore();
    GRID.walls.forEach(([a, b]) => U.pixelLine(ctx, ...a, ...b, '#a59db3', 4));
    if (door) U.pixelLine(ctx, ...door.a, ...door.b, C.accent, 5);
    GRID.objs.forEach((crate, k) => {
      if (state[k]) return U.prop(ctx, 'crate', crate.x, crate.y + 6, 12, state[k] === 1 ? { alpha: 1 } : {});
      ctx.fillStyle = '#4b5c63'; return ctx.fillRect(crate.x - 3, crate.y - 3, 6, 6);
    });
    GRID.objs.forEach((crate, k) => { if (state[k]) { ctx.strokeStyle = state[k] === 2 ? C.good : C.bad; ctx.lineWidth = 2; ctx.strokeRect(crate.x - 8, crate.y - 8, 16, 16); } });
    ctx.lineWidth = 1;
    U.hero(ctx, cam.x, cam.y + 8, { h: 20, color: C.info, face: Math.cos(cam.ang) < 0 ? -1 : 1 });
    ctx.restore();
  }

  // ---------- Potentially visible sets ----------
  define('potentially-visible-sets', {
    h: 440, hint: 'The camera walks through 33 rooms. Green crates are visible, red ones are drawn for nothing and gray ones are skipped. Lighter rooms are the ones on the list for this room.',
    params: [{ k: 'samples', label: 'Bake samples per room side', min: 2, max: 5, step: 1, v: 4 }],
    init: () => ({ t: 30, key: -1 }),
    update(S, dt, P) { S.t += dt; if (S.key !== P.samples) { S.key = P.samples; const n = GX * GY, t0 = performance.now(), pvs = Array.from({ length: n }, (_, c) => new Set([c])), m = P.samples, pts = (c) => { const o = []; for (let a = 0; a < m; a++) for (let b = 0; b < m; b++) o.push([(c % GX) * CS + 3 + ((a + 0.5) / m) * (CS - 6), ((c / GX) | 0) * CS + 3 + ((b + 0.5) / m) * (CS - 6)]); return o; };
      const P2 = Array.from({ length: n }, (_, c) => pts(c)); let rays = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let ok = false; for (const p of P2[i]) { for (const q of P2[j]) { rays++; if (clearRay(p, q)) { ok = true; break; } } if (ok) break; } if (ok) { pvs[i].add(j); pvs[j].add(i); } }
      S.pvs = pvs; S.bake = performance.now() - t0; S.rays = rays; } },
    draw(ctx, S, P, W, H) {
      const cam = gridCam(S.t), room = GRID.cellOf(cam.x, cam.y), seen = GRID.objs.map((o) => inFrustum(cam, o) && clearRay([cam.x, cam.y], [o.x, o.y]));
      const drawn = [GRID.objs.map((o) => inFrustum(cam, o)), GRID.objs.map((o) => inFrustum(cam, o) && S.pvs[room].has(o.c))], count = drawn.map((list) => list.filter(Boolean).length), visible = seen.filter(Boolean).length;
      const all = Array.from({ length: GX * GY }, (_, c) => c);
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'draw everything inside the view cone', good: false, verdict: `${count[0]} drawn, ${visible} visible`, caption: 'crates many rooms away are drawn even though walls hide them' },
        { label: 'also skip rooms that can never be seen from here', good: true, verdict: `${count[1]} drawn, ${visible} visible`, caption: 'one table lookup per room; it only works for walls that never move' },
      ], (c, w, h, i) => drawGrid(c, 28, cam, i ? [...S.pvs[room]] : all, seen.map((value, k) => (drawn[i][k] ? (value ? 2 : 1) : 0))));
    },
  });

  // ---------- Portal rendering ----------
  function portalWalk(cam, closed) {
    const out = { cells: new Map(), wedges: [] };
    const visit = (c, lo, hi, depth, path) => { if (!out.cells.has(c)) out.cells.set(c, []); out.cells.get(c).push([lo, hi]); if (depth > 12) return;
      for (const p of GRID.adj[c] || []) { if (path.has(p.n) || (closed && closed.has(p))) continue; const dd = Math.hypot((p.a[0] + p.b[0]) / 2 - cam.x, (p.a[1] + p.b[1]) / 2 - cam.y); let l, h;
        if (dd < 9) { l = lo; h = hi; } else { const a1 = relAng(cam, ...p.a), a2 = relAng(cam, ...p.b); if (Math.abs(a1 - a2) > Math.PI) continue; l = Math.max(lo, Math.min(a1, a2)); h = Math.min(hi, Math.max(a1, a2)); }
        if (l >= h) continue; out.wedges.push([l, h, depth]); path.add(p.n); visit(p.n, l, h, depth + 1, path); path.delete(p.n); } };
    visit(GRID.cellOf(cam.x, cam.y), -FOV / 2, FOV / 2, 0, new Set([GRID.cellOf(cam.x, cam.y)])); return out;
  }
  define('portal-rendering', {
    h: 440,
    fidelity: 'live-sim',
    modelNote: 'Live 2D cell-and-portal frustum narrowing through open doorways paired with a live 2D projection and oblique near-plane clip test at a destination portal.',
    tip: 'Drag camera to move, drag map to aim, or drag bottom to tilt portal angle',
    hint: 'Top: the robot sees only what fits through a doorway, and each doorway makes the view narrower. When the door shuts, the rooms behind it drop out at once. Bottom: to show another place inside a portal, a second camera stands behind it. Turn off the cut, and things between that camera and the portal block the view.',
    params: [
      { k: 'walk', label: 'Auto-walk camera', type: 'bool', v: true },
      { k: 'oblique', label: 'Cut at the portal (oblique near plane)', type: 'bool', v: true },
      { k: 'door', label: 'Door cycle', type: 'select', options: ['opens and closes', 'always open', 'always closed'], v: 'opens and closes' },
    ],
    init: () => {
      const n = GX * GY, pvs = Array.from({ length: n }, (_, c) => new Set([c])), pts = (c) => { const o = []; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) o.push([(c % GX) * CS + 3 + ((a + 0.5) / 4) * (CS - 6), ((c / GX) | 0) * CS + 3 + ((b + 0.5) / 4) * (CS - 6)]); return o; }, P2 = Array.from({ length: n }, (_, c) => pts(c));
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let ok = false; for (const p of P2[i]) { for (const q of P2[j]) if (clearRay(p, q)) { ok = true; break; } if (ok) break; } if (ok) { pvs[i].add(j); pvs[j].add(i); } }
      return { t: 30, doorT: 30, pvs, cam: gridCam(30), drag: null, portalYaw: 0.42 };
    },
    update(S, dt, P, I) {
      S.doorT += dt;
      const m = I?.mouse;
      if (m) {
        if (m.clicked) {
          if (m.y < 220) {
            const mx = U.clamp(m.x, 8, GX * CS - 8), my = U.clamp(m.y - 28, 8, GY * CS - 8);
            if (Math.hypot(mx - S.cam.x, my - S.cam.y) < 28) S.drag = 'move';
            else { S.drag = 'aim'; S.cam = { ...S.cam, ang: Math.atan2(my - S.cam.y, mx - S.cam.x) }; }
          } else {
            S.drag = 'portal';
          }
        }
        if (m.down && S.drag) {
          if (S.drag === 'move') {
            S.cam = { ...S.cam, x: U.clamp(m.x, 8, GX * CS - 8), y: U.clamp(m.y - 28, 8, GY * CS - 8) };
          } else if (S.drag === 'aim') {
            const mx = U.clamp(m.x, 8, GX * CS - 8), my = U.clamp(m.y - 28, 8, GY * CS - 8);
            S.cam = { ...S.cam, ang: Math.atan2(my - S.cam.y, mx - S.cam.x) };
          } else if (S.drag === 'portal') {
            S.portalYaw = U.clamp(((m.x - 180) / 150) * 0.62, -0.6, 0.6);
          }
        } else if (!m.down) {
          S.drag = null;
        }
      }
      if (P.walk && (!I || I.auto) && !S.drag) {
        S.t += dt;
        S.cam = gridCam(S.t);
        S.portalYaw = Math.sin(S.t * 0.65) * 0.48;
      }
    },
    draw(ctx, S, P, W, H) {
      const cam = S.cam, room = GRID.cellOf(cam.x, cam.y), door = GRID.adj[GRID.cellOf(GX * CS / 2, 1)][0];
      const shut = P.door === 'always closed' || (P.door === 'opens and closes' && Math.floor(S.doorT / 4) % 2 === 1);
      const closed = shut ? new Set(GRID.adj[door.c].concat(GRID.adj[door.n]).filter((p) => p.a === door.a)) : null, walk = portalWalk(cam, closed);
      const seen = GRID.objs.map((o) => inFrustum(cam, o) && clearRay([cam.x, cam.y], [o.x, o.y], shut ? [[door.a, door.b]] : []));
      const pvsDrawn = GRID.objs.filter((o) => inFrustum(cam, o) && S.pvs[room].has(o.c)).length;
      const portalDrawn = GRID.objs.map((o) => { const angle = relAng(cam, o.x, o.y); return (walk.cells.get(o.c) || []).some(([from, to]) => angle >= from && angle <= to); });
      const count = portalDrawn.filter(Boolean).length, visible = seen.filter(Boolean).length;

      // Oblique near-plane geometry for Lane 1 (destination portal at y = PY, spanning [PX0, PX1])
      const PY = 104, PX0 = 128, PX1 = 236, PMX = (PX0 + PX1) / 2;
      const cx = PMX + Math.sin(S.portalYaw) * 74, cy = 186;
      const lookX = PMX - cx, lookY = PY - cy, lookL = Math.hypot(lookX, lookY) || 1;
      const fx = lookX / lookL, fy = lookY / lookL, rx = -fy, ry = fx;
      const nearDist = 20;
      // Frustum corner rays passing through portal edges (PX0, PY) and (PX1, PY)
      const rayAt = (px) => { const dx = px - cx, dy = PY - cy, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
      const [lRx, lRy] = rayAt(PX0), [rRx, rRy] = rayAt(PX1);
      const slopeL = ((PX0 - cx) * rx + (PY - cy) * ry) / ((PX0 - cx) * fx + (PY - cy) * fy);
      const slopeR = ((PX1 - cx) * rx + (PY - cy) * ry) / ((PX1 - cx) * fx + (PY - cy) * fy);
      const props = [
        // Objects IN FRONT of the destination portal (valid destination-room scenery, y < PY)
        { x: 148, y: 54, w: 18, h: 36, col: C.good, kind: 'crate', behind: false },
        { x: 196, y: 66, w: 18, h: 32, col: C.info, kind: 'chest', behind: false },
        { x: 244, y: 48, w: 16, h: 42, col: C.yellow, kind: 'flag', behind: false },
        // Objects BEHIND the destination portal (between virtual camera and portal plane, y > PY)
        { x: 158, y: 132, w: 20, h: 44, col: C.bad, kind: 'pillar', behind: true },
        { x: 198, y: 126, w: 20, h: 40, col: C.accent, kind: 'crate', behind: true },
        { x: 224, y: 142, w: 18, h: 38, col: C.bad, kind: 'pillar', behind: true },
      ];
      // Evaluate projection & clipping for every prop
      const projected = props.map((o) => {
        const dx = o.x - cx, dy = o.y - cy, z = dx * fx + dy * fy, x = dx * rx + dy * ry;
        const slope = z > 1 ? x / z : 99;
        const u = (slope - slopeL) / (slopeR - slopeL);
        const inView = z >= nearDist && u >= -0.08 && u <= 1.08;
        const clipped = P.oblique && o.behind;
        return { ...o, z, u, inView, visible: inView && !clipped, leaked: inView && !clipped && o.behind };
      });
      const leaks = projected.filter((o) => o.leaked).length;

      U.clear(ctx, H);
      U.lanes(ctx, H, [
        {
          label: `look only through the doorways · door ${shut ? 'shut' : 'open'}`,
          good: true,
          verdict: `${count} drawn, a fixed list draws ${pvsDrawn}`,
          caption: `frustum clipped across ${walk.wedges.length} open doorways this frame; drag the camera or map to test any viewpoint`,
        },
        {
          label: P.oblique ? 'a portal that cuts away what stands before it' : 'a portal without the cut',
          good: P.oblique || leaks === 0,
          verdict: leaks ? `${leaks} ${leaks === 1 ? 'thing blocks' : 'things block'} the view` : 'nothing in the way',
          verdictGood: leaks === 0,
          caption: P.oblique ? 'near plane tilts onto the destination portal plane so behind-portal props are discarded' : 'without an oblique near plane, props between the virtual camera and portal plane draw over the portal view',
        },
      ], (c, w, h, i) => {
        if (i === 0) {
          drawGrid(c, 28, cam, [...walk.cells.keys()], seen.map((value, k) => (portalDrawn[k] ? (value ? 2 : 1) : 0)), shut && door, walk.wedges);
          // Subtle interactive ring around camera
          c.save(); c.translate(0, 28);
          U.circle(c, cam.x, cam.y, 13, null, C.info + '88');
          c.restore();
          U.tag(c, w - 10, h - 20, P.walk && (!S.drag) ? 'auto-walk · drag to take over' : 'manual camera · drag to move/aim', C.info, 'right');
          return;
        }
        // Bottom lane: Left = top-down destination portal diagram; Right = live first-person portal view
        const splitX = 356;
        c.fillStyle = '#151e22'; c.fillRect(0, 28, splitX, h - 40);
        // Destination room (front of portal, y < PY) vs backstage (behind portal, y > PY)
        c.fillStyle = '#1e2e33'; c.fillRect(10, 32, splitX - 20, PY - 32);
        c.fillStyle = '#181920'; c.fillRect(10, PY, splitX - 20, h - 16 - PY);
        U.text(c, 'the other place', 18, 46, C.good + 'cc', 9.5);
        U.text(c, 'in front of the portal', 18, h - 20, C.bad + 'cc', 9.5);

        // Frustum cone clipped to left diagram
        c.save(); c.beginPath(); c.rect(10, 32, splitX - 20, h - 46); c.clip();
        const farL = [cx + lRx * 240, cy + lRy * 240], farR = [cx + rRx * 240, cy + rRy * 240];
        // Near-plane intersection points with frustum rays
        const tNearL = nearDist / (lRx * fx + lRy * fy), tNearR = nearDist / (rRx * fx + rRy * fy);
        const nL = [cx + lRx * tNearL, cy + lRy * tNearL], nR = [cx + rRx * tNearR, cy + rRy * tNearR];

        // Fill valid view frustum in front of portal
        c.fillStyle = C.info + '24';
        c.beginPath(); c.moveTo(PX0, PY); c.lineTo(farL[0], farL[1]); c.lineTo(farR[0], farR[1]); c.lineTo(PX1, PY); c.closePath(); c.fill();

        // Leak region between standard near plane and destination portal plane
        c.fillStyle = P.oblique ? C.good + '12' : C.bad + '36';
        c.beginPath(); c.moveTo(nL[0], nL[1]); c.lineTo(PX0, PY); c.lineTo(PX1, PY); c.lineTo(nR[0], nR[1]); c.closePath(); c.fill();

        // Frustum edge rays
        c.strokeStyle = C.yellow + '99'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(farL[0], farL[1]); c.moveTo(cx, cy); c.lineTo(farR[0], farR[1]); c.stroke();

        // Standard near plane (always faint reference; bright red when oblique is off)
        c.strokeStyle = P.oblique ? C.mute + '66' : C.bad;
        c.lineWidth = P.oblique ? 1 : 2.5;
        c.setLineDash([4, 3]);
        c.beginPath(); c.moveTo(nL[0] - rx * 14, nL[1] - ry * 14); c.lineTo(nR[0] + rx * 14, nR[1] + ry * 14); c.stroke();
        c.setLineDash([]);

        // Flanking walls + glowing portal plane
        U.pixelLine(c, 10, PY, PX0, PY, '#a59db3', 4);
        U.pixelLine(c, PX1, PY, splitX - 10, PY, '#a59db3', 4);
        U.pixelLine(c, PX0, PY, PX1, PY, P.oblique ? C.good : C.info, P.oblique ? 5 : 3);
        U.tag(c, PMX, PY - 10, P.oblique ? 'cut here' : 'the portal', P.oblique ? C.good : C.info);

        // Draw props in top-down diagram
        projected.forEach((o) => {
          const alpha = o.behind && P.oblique ? 0.28 : 1;
          c.globalAlpha = alpha;
          U.shape(c, o.x - 7, o.y - 7, 14, 14, o.col, o.leaked ? C.ink : C.bg);
          if (o.leaked) { c.strokeStyle = C.bad; c.lineWidth = 1.8; c.strokeRect(o.x - 9, o.y - 9, 18, 18); }
          if (o.behind && P.oblique) { U.pixelLine(c, o.x - 6, o.y - 6, o.x + 6, o.y + 6, C.good, 1.5); }
          c.globalAlpha = 1;
        });

        // Virtual camera marker
        U.circle(c, cx, cy, 6, C.info, C.ink);
        U.text(c, 'virtual cam', cx + (cx > 210 ? -8 : 10), cy + 4, C.info, 9.5, cx > 210 ? 'right' : 'left');
        c.restore();

        // Right half: Live first-person portal viewport
        const vx = splitX + 12, vy = 34, vw = w - vx - 12, vh = h - 50;
        c.save(); c.beginPath(); c.rect(vx, vy, vw, vh); c.clip();
        // Destination room backdrop (sky + floor + far wall)
        const horizon = vy + vh * 0.48;
        c.fillStyle = '#1b2c38'; c.fillRect(vx, vy, vw, horizon - vy);
        c.fillStyle = '#293a36'; c.fillRect(vx, horizon, vw, vy + vh - horizon);
        c.fillStyle = '#223740'; c.fillRect(vx, vy + 18, vw, horizon - vy - 18);
        c.strokeStyle = '#3b5861'; c.lineWidth = 1;
        for (let k = 1; k <= 4; k++) { const gy = horizon + (k * k) * 3.8; c.beginPath(); c.moveTo(vx, gy); c.lineTo(vx + vw, gy); c.stroke(); }

        // Render visible objects back-to-front by camera depth z
        projected.filter((o) => o.visible).sort((a, b) => b.z - a.z).forEach((o) => {
          const sx = vx + o.u * vw;
          const scale = 115 / Math.max(18, o.z);
          const bw = o.w * scale, bh = o.h * scale;
          const by = horizon + 36 * scale;
          U.shape(c, sx - bw / 2, by - bh, bw, bh, o.col, o.leaked ? C.ink : C.bg);
          if (o.leaked) {
            c.strokeStyle = C.bad; c.lineWidth = 2; c.strokeRect(sx - bw / 2 - 1, by - bh - 1, bw + 2, bh + 2);
            U.tag(c, U.clamp(sx, vx + 34, vx + vw - 34), Math.max(vy + 16, by - bh - 6), 'LEAK', C.bad);
          }
        });
        c.restore();
        // Portal frame border
        c.strokeStyle = P.oblique ? C.good : C.bad; c.lineWidth = 2.5;
        c.strokeRect(vx + 1, vy + 1, vw - 2, vh - 2);
        U.tag(c, vx + vw - 8, vy + vh - 8, 'seen in the portal', P.oblique ? C.good : C.bad, 'right');
      });
    },
  });

  // ---------- Lightmaps ----------
  const LM_FACES = [{ n: 'floor', w: 6, h: 4 }, { n: 'ceiling', w: 6, h: 4 }, { n: 'window wall', w: 6, h: 2.5 }, { n: 'left wall', w: 4, h: 2.5 }, { n: 'right wall', w: 4, h: 2.5 }, { n: 'back wall', w: 6, h: 2.5 }, { n: 'crate', w: 1, h: 1 }];
  const lmLight = (f, u, v, t) => { const sx = 1.6 + 2.6 * (0.5 + 0.5 * Math.sin(t * 0.4)), g = (x, y, r) => Math.exp(-(x * x + y * y) / (r * r));
    switch (f) { case 0: return 0.12 + 0.95 * g(u * 6 - sx, v * 4 - 1.1, 0.8); case 1: return 0.06 + 0.25 * g(u * 6 - sx, v * 4 - 1.1, 1.8); case 2: return 0.1 + (Math.abs(u * 6 - sx) < 0.8 && v > 0.2 && v < 0.75 ? 0.95 : 0.15 * g(u * 6 - sx, v * 2.5 - 1.2, 1.3)); case 3: return 0.08 + 0.3 * u * v; case 4: return 0.08 + 0.3 * (1 - u) * v; case 5: return 0.05 + 0.12 * v; default: return 0.75; } };
  function lmBuild(res, pad, dilate, t) {
    const N = 64, val = new Float32Array(N * N), id = new Int16Array(N * N).fill(-1), charts = []; let x = pad, y = pad, rowH = 0, ok = true;
    const order = LM_FACES.map((f, k) => ({ k, w: Math.max(1, Math.round(f.w * res)), h: Math.max(1, Math.round(f.h * res)) })).sort((a, b) => b.h - a.h);
    for (const c of order) { if (x + c.w + pad > N) { x = pad; y += rowH + 2 * pad; rowH = 0; } if (y + c.h + pad > N) { ok = false; break; } charts[c.k] = { x, y, w: c.w, h: c.h }; x += c.w + 2 * pad; rowH = Math.max(rowH, c.h); }
    charts.forEach((c, k) => { if (!c) return; for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { const q = (c.y + j) * N + c.x + i; val[q] = lmLight(k, (i + 0.5) / c.w, (j + 0.5) / c.h, t); id[q] = k; } });
    if (dilate) for (let it = 0; it < pad; it++) { const nv = val.slice(), ni = id.slice(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i; if (id[q] >= 0) continue; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const r = b * N + a; if (id[r] >= 0) { nv[q] = val[r]; ni[q] = id[r]; break; } } } val.set(nv); id.set(ni); }
    let used = 0; for (let q = 0; q < N * N; q++) if (id[q] >= 0) used++;
    return { N, val, id, charts, ok, used };
  }
  // First surface of the room (6 x 2.5 x 4 m, window wall at z = 0) hit by a ray from inside it: face, u, v.
  const CRATE = { min: [4.1, 1.6, 1], max: [5, 2.5, 1.9] };
  function roomHit(from, dir) {
    let near = 0, far = 1e9;
    const toward = dir.map((d) => (Math.abs(d) < 1e-6 ? 1e-6 : d));
    for (let axis = 0; axis < 3; axis++) {
      const t0 = (CRATE.min[axis] - from[axis]) / toward[axis], t1 = (CRATE.max[axis] - from[axis]) / toward[axis];
      near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
    }
    const at = (t) => from.map((value, axis) => value + toward[axis] * t);
    if (near < far) {
      const point = at(near), uv = [0, 1, 2].filter((axis) => Math.min(Math.abs(point[axis] - CRATE.min[axis]), Math.abs(point[axis] - CRATE.max[axis])) > 1e-4).map((axis) => (point[axis] - CRATE.min[axis]) / (CRATE.max[axis] - CRATE.min[axis]));
      return { face: 6, u: uv[0] ?? 0.5, v: uv[1] ?? 0.5 };
    }
    const size = [6, 2.5, 4], times = size.map((length, axis) => ((toward[axis] > 0 ? length : 0) - from[axis]) / toward[axis]), axis = times.indexOf(Math.min(...times)), [x, y, z] = at(times[axis]);
    if (axis === 1) return { face: toward[1] > 0 ? 0 : 1, u: x / 6, v: z / 4 };
    if (axis === 0) return { face: toward[0] > 0 ? 4 : 3, u: z / 4, v: y / 2.5 };
    return { face: toward[2] > 0 ? 5 : 2, u: x / 6, v: y / 2.5 };
  }
  const VIEW = { w: 226, h: 85 }, VIEW_HITS = [];
  for (let y = 0; y < VIEW.h; y++) for (let x = 0; x < VIEW.w; x++) VIEW_HITS.push(roomHit([3, 1.15, 3.7], [((x + 0.5) / VIEW.w - 0.5) * 2.3, ((y + 0.5) / VIEW.h - 0.45) * 0.95, -1]));
  define('lightmaps', {
    h: 420, hint: 'The light of the whole room is stored in one small picture, on the left. The sun moves so you can watch it update. Red pixels are more than 3% wrong.',
    params: [{ k: 'res', label: 'Texels per meter', min: 1, max: 5, step: 0.5, v: 2.5 }, { k: 'pad', label: 'Padding (bottom)', min: 0, max: 4, step: 1, v: 2, unit: ' texels' }, { k: 'red', label: 'Mark wrong pixels', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const maps = [lmBuild(P.res, 0, false, S.t), lmBuild(P.res, P.pad, true, S.t)], warm = (value) => U.mix('#2a2540', '#ffd9a0', U.clamp(value, 0, 1));
      const views = maps.map((map) => {
        const image = ctx.createImageData(VIEW.w, VIEW.h), { N, val } = map;
        const sample = (x, y) => { const x0 = U.clamp(Math.floor(x), 0, N - 1), y0 = U.clamp(Math.floor(y), 0, N - 1), x1 = Math.min(N - 1, x0 + 1), y1 = Math.min(N - 1, y0 + 1), fx = U.clamp(x - x0, 0, 1), fy = U.clamp(y - y0, 0, 1); return U.lerp(U.lerp(val[y0 * N + x0], val[y0 * N + x1], fx), U.lerp(val[y1 * N + x0], val[y1 * N + x1], fx), fy); };
        let wrong = 0;
        VIEW_HITS.forEach(({ face, u, v }, k) => {
          const chart = map.charts[face];
          if (!chart) return;
          const x = chart.x + u * chart.w - 0.5, y = chart.y + v * chart.h - 0.5, value = sample(x, y), bleeds = Math.abs(value - sample(U.clamp(x, chart.x, chart.x + chart.w - 1), U.clamp(y, chart.y, chart.y + chart.h - 1))) > 0.03;
          if (bleeds) wrong++;
          const level = Math.sqrt(U.clamp(value, 0, 1)), color = bleeds && P.red ? [255, 125, 102] : [42 + level * 213, 37 + level * 180, 64 + level * 96];
          image.data.set([...color, 255], k * 4);
        });
        const canvas = document.createElement('canvas'); canvas.width = VIEW.w; canvas.height = VIEW.h; canvas.getContext('2d').putImageData(image, 0, 0);
        return { canvas, share: (wrong / VIEW_HITS.length) * 100 };
      });
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'tiles packed with no gap', good: false, verdict: `${views[0].share.toFixed(1)}% of the pixels wrong`, verdictGood: views[0].share < 0.1, caption: 'lines of wrong light appear where surfaces meet' },
        { label: `${P.pad} texels of gap, filled with the edge color`, good: true, verdict: maps[1].ok ? `${views[1].share.toFixed(1)}% of the pixels wrong` : 'does not fit in the texture', verdictGood: maps[1].ok && views[1].share < 0.1, caption: `the gap costs space: ${Math.round((maps[1].used / 4096) * 100)}% of the texture is in use` },
      ], (c, w, h, i) => {
        const map = maps[i], texel = 2.6, top = 28;
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const at = y * 64 + x; c.fillStyle = map.id[at] < 0 ? C.bg2 : warm(Math.sqrt(U.clamp(map.val[at], 0, 1))); c.fillRect(Math.floor(x * texel), Math.floor(top + y * texel), 3, 3); }
        U.blit(c, views[i].canvas, w - VIEW.w * 2, top, VIEW.w * 2, VIEW.h * 2);
      });
    },
  });

  // ---------- Deterministic lockstep ----------
  const LS_N = 90, LS_CMDS = Array.from({ length: 40 }, (_, k) => { const r = U.rng(100 + k); return { tick: k * 22 + 5, x: 30 + r() * 220, y: 20 + r() * 100 }; });
  function lsInit(fixed) { const r = U.rng(3), u = []; for (let k = 0; k < LS_N; k++) { const x = 40 + r() * 200, y = 20 + r() * 100; u.push(fixed ? { id: k, x: Math.round(x * 256), y: Math.round(y * 256), vx: 0, vy: 0 } : { id: k, x, y, vx: 0, vy: 0 }); } return u; }
  function lsStepFloat(u, tick, tgt, order, f32) { const R = f32 ? Math.fround : (x) => x; for (const c of LS_CMDS) if (c.tick === tick) { tgt.x = c.x; tgt.y = c.y; }
    for (const a of order) { a.vx = R(R(a.vx * 0.9) + R((tgt.x - a.x) * 0.004)); a.vy = R(R(a.vy * 0.9) + R((tgt.y - a.y) * 0.004));
      for (const b of u) { if (b === a) continue; const dx = R(a.x - b.x), dy = R(a.y - b.y), d = R(Math.sqrt(R(dx * dx + dy * dy))); if (d > 0 && d < 9) { const k = R(R(9 - d) * 0.3 / d); a.x = R(a.x + R(dx * k)); a.y = R(a.y + R(dy * k)); } }
      a.x = R(a.x + a.vx); a.y = R(a.y + a.vy); } }
  function lsStepFixed(u, tick, tgt) { for (const c of LS_CMDS) if (c.tick === tick) { tgt.x = Math.round(c.x * 256); tgt.y = Math.round(c.y * 256); }
    const order = u.slice().sort((a, b) => a.id - b.id);
    for (const a of order) { a.vx = Math.trunc((a.vx * 230) / 256) + Math.trunc(((tgt.x - a.x) * 1) / 256); a.vy = Math.trunc((a.vy * 230) / 256) + Math.trunc(((tgt.y - a.y) * 1) / 256);
      for (const b of order) { if (b === a) continue; const dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy; if (d2 > 0 && d2 < 2304 * 2304) { const d = Math.floor(Math.sqrt(d2)), k = Math.trunc(((2304 - d) * 77) / 256); a.x += Math.trunc((dx * k) / d); a.y += Math.trunc((dy * k) / d); } }
      a.x += a.vx; a.y += a.vy; } }
  const lsHash = (u, fixed) => { let h = 2166136261; const f = new Float64Array(1), w = new Uint32Array(f.buffer); for (const a of u.slice().sort((p, q) => p.id - q.id)) for (const v of [a.x, a.y]) { if (fixed) h = Math.imul(h ^ (v | 0), 16777619); else { f[0] = v; h = Math.imul(h ^ w[0], 16777619); h = Math.imul(h ^ w[1], 16777619); } } return h >>> 0; };
  define('deterministic-lockstep', {
    h: 400, hint: 'Two computers move the same 90 robots and receive only the orders. Red robots are in the wrong place. Computer 2 rounds numbers a little differently, as real ones do.',
    params: [{ k: 'f32', label: 'Machine 2 rounds to float32 (top)', type: 'bool', v: true }, { k: 'ord', label: 'Machine 2 iterates in another order (top)', type: 'bool', v: true }],
    init: () => ({ t: 0, key: '' }),
    update(S, dt, P) { const key = `${P.f32}|${P.ord}`; if (key !== S.key || S.tick >= 880) { S.key = key; S.tick = 0; S.acc = 0; S.m = [lsInit(false), lsInit(false), lsInit(true), lsInit(true)]; S.tg = [{ x: 140, y: 70 }, { x: 140, y: 70 }, { x: 35840, y: 17920 }, { x: 35840, y: 17920 }]; S.hist = [[], []]; S.first = [null, null]; S.drift = [0, 0]; }
      S.acc += dt; while (S.acc > 1 / 30) { S.acc -= 1 / 30; const tk = S.tick; const o1 = S.m[1].slice(); if (P.ord) o1.reverse();
        lsStepFloat(S.m[0], tk, S.tg[0], S.m[0], false); lsStepFloat(S.m[1], tk, S.tg[1], o1, P.f32); const sh = S.m[3].slice().reverse(); lsStepFixed(S.m[2], tk, S.tg[2]); lsStepFixed(sh, tk, S.tg[3]);
        for (let l = 0; l < 2; l++) { const a = S.m[l * 2], b = S.m[l * 2 + 1], same = lsHash(a, l === 1) === lsHash(b, l === 1); S.hist[l].push(same); if (!same && S.first[l] == null) S.first[l] = tk; let d = 0; for (let k = 0; k < LS_N; k++) d = Math.max(d, Math.hypot(a[k].x - b[k].x, a[k].y - b[k].y) / (l ? 256 : 1)); S.drift[l] = d; }
        S.tick++; } },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.m) return;
      U.lanes(ctx, H, [
        { label: 'floating point, any order', good: false, verdict: S.first[0] == null ? 'in sync' : `out of sync since tick ${S.first[0]}, ${S.drift[0].toFixed(0)} px apart`, verdictGood: S.first[0] == null, caption: 'a rounding difference grows until the two players see different battles' },
        { label: 'whole numbers, same order', good: true, verdict: S.first[1] == null ? `identical for ${S.tick} ticks` : `out of sync since tick ${S.first[1]}`, verdictGood: S.first[1] == null, caption: `only the orders travel, about 8 bytes per tick instead of ${LS_N * 8}` },
      ], (c, w, h, i) => {
        const half = w / 2, unit = i ? 1 / 256 : 1, sx = half / 280, sy = (h - 52) / 140, target = S.tg[i * 2], reference = S.m[i * 2];
        [0, 1].forEach((machine) => {
          const left = machine * half, units = S.m[i * 2 + machine];
          c.save(); c.beginPath(); c.rect(left, 28, half - (machine ? 0 : 2), h - 40); c.clip();
          U.field(c, left, 28, half, h - 40, { kind: 'grass', seed: 3 });
          U.prop(c, 'flag', left + target.x * unit * sx + 8, 34 + target.y * unit * sy, 26, { color: C.accent });
          units.map((robot, k) => ({ x: robot.x * unit, y: robot.y * unit, off: Math.hypot(robot.x - reference[k].x, robot.y - reference[k].y) * unit > 2 })).sort((a, b) => a.y - b.y)
            .forEach((robot) => U.hero(c, left + robot.x * sx, 40 + robot.y * sy, { h: 14, color: robot.off ? C.bad : C.info }));
          U.tag(c, left + 10, 44, `machine ${machine + 1}`, C.ink, 'left');
          c.restore();
        });
      });
    },
  });

  // ---------- Lag compensation ----------
  define('lag-compensation', {
    h: 380, hint: 'A player with lag shoots at a running robot every 0.4 s and always aims well. The outline is what the player sees. Orange marks are hits on a robot that was already safe on its own screen.',
    params: [{ k: 'ping', label: 'Shooter round-trip time', min: 0, max: 300, step: 10, v: 120, unit: ' ms' }, { k: 'max', label: 'Max rewind', min: 0, max: 500, step: 10, v: 300, unit: ' ms' }],
    init: () => ({ t: 0, next: 0.4, shots: [[], []] }),
    update(S, dt, P) { S.t += dt; const X = (t) => { const L = 520, u = ((t * 230) % (2 * L) + 2 * L) % (2 * L); return 60 + (u < L ? u : 2 * L - u); }; S.X = X;
      while (S.t >= S.next) { const fire = S.next, view = fire - P.ping / 2000 - 0.1, aim = X(view), arrive = fire + P.ping / 2000, rew = Math.min(P.max / 1000, P.ping / 1000 + 0.1);
        for (let l = 0; l < 2; l++) { const ex = X(l ? arrive - rew : arrive), hit = Math.abs(ex - aim) < 14, cover = hit && X(arrive) > 300 && X(arrive) < 350; S.shots[l].push({ x: aim, hit, cover, t: fire }); if (S.shots[l].length > 40) S.shots[l].shift(); } S.next += 0.4; } },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.X) return;
      const rewind = Math.min(P.max, P.ping + 100), late = Math.round(((P.ping + 100) / 1000) * 230);
      const rate = S.shots.map((list) => (list.length ? Math.round((list.filter((shot) => shot.hit).length / list.length) * 100) : 0)), behind = S.shots[1].filter((shot) => shot.cover).length;
      U.lanes(ctx, H, [
        { label: 'server checks where the robot is now', good: false, verdict: `${rate[0]}% of perfect shots hit`, verdictGood: rate[0] > 80, caption: `by then the robot is ${late} px further on` },
        { label: `server rewinds ${rewind} ms first`, good: true, verdict: `${rate[1]}% of perfect shots hit`, verdictGood: rate[1] > 80, caption: rewind < P.ping + 100 ? 'the rewind limit is shorter than the delay, so shots miss again' : `what you see is what you hit; ${behind} of the last ${S.shots[1].length} hits landed behind cover` },
      ], (c, w, h, i) => {
        const ground = h - 36, now = S.X(S.t), seen = S.X(S.t - P.ping / 2000 - 0.1), face = S.X(S.t + 0.01) > now ? 1 : -1;
        U.world(c, 0, 28, w, h - 28, { theme: 'desert', line: ground - 28, ground: true, seed: 2 });
        U.wall(c, 300, ground - 62, 50, 62);
        S.shots[i].forEach((shot) => {
          const age = S.t - shot.t, color = shot.cover ? C.accent : shot.hit ? C.good : C.bad;
          if (age > 2.5) return;
          c.fillStyle = color; c.fillRect(shot.x - 3, ground + 10, 6, 6);
          if (age < 0.22) U.burst(c, shot.x, ground - 18, 14 + age * 60, shot.hit ? '#ffffff' : color, 8);
        });
        U.hero(c, now, ground, { h: 34, color: C.violet, face, run: S.t * 12 });
        U.hero(c, seen, ground, { h: 34, ghost: true, color: '#1b2226', face });
      });
    },
  });

  // ---------- Fixed-point math ----------
  const FP_N = 50, FP_TAB = (() => { const t = new Int32Array(4096); for (let k = 0; k < 4096; k++) t[k] = Math.round(Math.sin((k / 4096) * 2 * Math.PI) * 65536); return t; })();
  define('fixed-point-math', {
    tip: 'Tap to restart with both star fields centered there',
    h: 380, hint: 'The top pair uses 64-bit and 32-bit floats. The bottom pair shares an integer lookup table and rounding rule. Red stars are in the wrong place.',
    params: [{ k: 'K', label: 'Chaos K', min: 0.5, max: 3, step: 0.1, v: 1.6 }, { k: 'bits', label: 'Fraction bits (bottom)', min: 6, max: 16, step: 1, v: 16 }],
    init: () => ({ t: 0, key: '' }),
    update(S, dt, P, I) {
      if (I.mouse.clicked) {
        S.key = '';
        S.center = [U.clamp((I.mouse.x % 320) / 320, 0.2, 0.8), U.clamp((I.mouse.y % 190 - 28) / 150, 0.2, 0.8)];
      }
      const key = `${P.K}|${P.bits}`; if (key !== S.key || S.step >= 1000) { S.key = key; S.step = 0; S.acc = 0; const r = U.rng(9); const init = Array.from({ length: FP_N }, () => [(S.center?.[0] ?? 0.5) + (r() - 0.5) * 0.4, (S.center?.[1] ?? 0.5) + (r() - 0.5) * 0.4]);
        S.f = [init.map((p) => p.slice()), init.map((p) => [Math.fround(p[0]), Math.fround(p[1])])]; const q = 1 << (16 - P.bits); S.x = [0, 1].map(() => init.map((p) => [Math.round((p[0] * 65536) / q) * q, Math.round((p[1] * 65536) / q) * q])); }
      S.acc += dt; const k = P.K / (2 * Math.PI), kf = Math.round(k * 65536), q = 1 << (16 - P.bits);
      while (S.acc > 1 / 90 && S.step < 1000) { S.acc -= 1 / 90; S.step++;
        for (const p of S.f[0]) { p[1] = (((p[1] + k * Math.sin(2 * Math.PI * p[0])) % 1) + 1) % 1; p[0] = (((p[0] + p[1]) % 1) + 1) % 1; }
        const R = Math.fround; for (const p of S.f[1]) { p[1] = R((((R(p[1] + R(R(k) * R(Math.sin(R(R(2 * Math.PI) * p[0]))))) % 1) + 1) % 1)); p[0] = R((((R(p[0] + p[1]) % 1) + 1) % 1)); }
        for (const M of S.x) for (const p of M) { const s = FP_TAB[(p[0] >> 4) & 4095], ks = Math.trunc((kf * s) / 65536 / q) * q; p[1] = (p[1] + ks) & 0xffff; p[0] = (p[0] + p[1]) & 0xffff; } } },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.f) return;
      const apart = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); }, sets = [S.f, S.x.map((list) => list.map((p) => [p[0] / 65536, p[1] / 65536]))];
      const error = sets.map(([a, b]) => a.map((p, k) => Math.max(apart(p[0], b[k][0]), apart(p[1], b[k][1])))), worst = error.map((list) => Math.max(...list));
      U.lanes(ctx, H, [
        { label: 'floating point', good: false, verdict: worst[0] > 0.001 ? `stars up to ${(worst[0] * 100).toFixed(0)}% of the sky apart` : `step ${S.step}, still together`, verdictGood: worst[0] <= 0.001, caption: 'an error of 0.0000001 doubles every few steps' },
        { label: `whole numbers with ${P.bits} fraction bits`, good: true, verdict: worst[1] === 0 ? 'every bit the same' : 'different', verdictGood: worst[1] === 0, caption: `the price is range and precision: 16.16 stops at ±32,768${P.bits < 12 ? ' and few bits snap stars to a grid' : ''}` },
      ], (c, w, h, i) => {
        const half = w / 2, top = 28, tall = h - 40;
        sets[i].forEach((stars, machine) => {
          const left = machine * half;
          U.world(c, left, top, half - (machine ? 0 : 2), tall, { theme: 'space', line: tall, sun: false, seed: 9 });
          stars.forEach((p, k) => { const bad = error[i][k] > 0.01, x = Math.round((left + 4 + p[0] * (half - 12)) / 2) * 2, y = Math.round((top + 4 + (1 - p[1]) * (tall - 10)) / 2) * 2; c.fillStyle = bad && machine ? C.bad : C.yellow; c.fillRect(x - 3, y - 1, 8, 4); c.fillRect(x - 1, y - 3, 4, 8); });
          U.tag(c, left + 10, top + 16, `machine ${machine + 1}`, C.ink, 'left');
        });
      });
    },
  });

  // ---------- Signed distance fields ----------
  const SD_SHAPE = (() => { const v = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.17 : 0.42; v.push([0.5 + Math.cos(a) * r, 0.53 + Math.sin(a) * r]); } return v; })();
  const sdTrue = (x, y) => { let d = 1e9, s = 1; const v = SD_SHAPE; for (let i = 0, j = v.length - 1; i < v.length; j = i++) { const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = x - v[i][0], wy = y - v[i][1], t = U.clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by);
      const c1 = y >= v[i][1], c2 = y < v[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } const star = s * Math.sqrt(d), hole = 0.07 - Math.hypot(x - 0.5, y - 0.53); return Math.max(star, hole); };
  function sdTex(n, spread) { const cov = new Float32Array(n * n), sdf = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let c = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (sdTrue((i + (a + 0.5) / 4) / n, (j + (b + 0.5) / 4) / n) < 0) c++; cov[j * n + i] = c / 16;
      const d = sdTrue((i + 0.5) / n, (j + 0.5) / n) * n; sdf[j * n + i] = Math.round(U.clamp(0.5 - d / (2 * spread), 0, 1) * 255) / 255; } return { n, cov, sdf }; }
  const sdSamp = (T, arr, u, v) => { const n = T.n, x = u * n - 0.5, y = v * n - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, g = (i, j) => arr[U.clamp(j, 0, n - 1) * n + U.clamp(i, 0, n - 1)]; return U.lerp(U.lerp(g(x0, y0), g(x0 + 1, y0), fx), U.lerp(g(x0, y0 + 1), g(x0 + 1, y0 + 1), fx), fy); };
  const sdErr = (T, sdf, zoom, spread) => { let bad = 0; const S = 32 * zoom, vw = 150; for (let py = 0; py < vw; py += 2) for (let px = 0; px < vw; px += 2) { const u = 0.5 + (px - vw / 2) / S, v = 0.3 + (py - vw / 2) / S; const ref = sdTrue(u, v) < 0, on = sdf ? (0.5 - sdSamp(T, T.sdf, u, v)) * 2 * spread < 0 : sdSamp(T, T.cov, u, v) > 0.5; if (ref !== on) bad++; } return bad; };
  define('signed-distance-fields', {
    h: 400,
    fidelity: 'live-sim', hint: 'On the left is the stored picture, only 32 pixels wide. On the right is the same star, enlarged.',
    params: [{ k: 'auto', label: 'Sweep the zoom', type: 'bool', v: true }, { k: 'zoom', label: 'Zoom (when not sweeping)', min: 1, max: 16, step: 0.5, v: 8, unit: '×' }, { k: 'spread', label: 'SDF spread', min: 1, max: 8, step: 0.5, v: 3, unit: ' texels' }],
    init: () => ({ t: 0, key: '' }),
    update(S, dt, P) { S.t += dt; if (S.key !== String(P.spread)) { S.key = String(P.spread); S.T = sdTex(32, P.spread); const e = sdErr(S.T, true, 8, P.spread); S.sdfErr8 = e; S.need = null; for (const n of [64, 128, 256]) { const T2 = sdTex(n, P.spread); if (sdErr(T2, false, (8 * 32) / n, P.spread) <= e) { S.need = n; break; } } } },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      if (!S.T) return;
      const zoom = P.auto ? 1 + 7.5 * (1 - Math.cos(S.t * 0.35)) : P.zoom, texture = S.T, errors = [false, true].map((distance) => sdErr(texture, distance, zoom, P.spread));
      const night = [27, 52, 68], gold = [246, 211, 101];
      U.lanes(ctx, H, [
        { label: `store coverage, zoom ${zoom.toFixed(1)}×`, good: false, verdict: `${errors[0]} wrong samples on the edge`, caption: `at 8× it would need a ${S.need ? `${S.need}×${S.need}` : 'larger than 256×256'} texture to look as sharp as the distances` },
        { label: 'store the distance to the edge', good: true, verdict: `${errors[1]} wrong samples on the edge`, caption: 'outlines, glows and soft shadows come almost free from the same texture' },
      ], (c, w, h, i) => {
        const top = 28, tall = h - 40, texel = tall / 32, left = tall + 2, size = 32 * zoom;
        // one offscreen canvas and ImageData per lane, allocated once and reused every frame
        const bufs = (S.bufs ||= []), vw = Math.round(w - left);
        if (!bufs[i] || bufs[i].w !== vw || bufs[i].h !== tall) { const cv = document.createElement('canvas'); cv.width = vw; cv.height = tall; const pen = cv.getContext('2d'); bufs[i] = { w: vw, h: tall, cv, pen, image: pen.createImageData(vw, tall) }; }
        const { cv: view, pen, image } = bufs[i];
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { c.fillStyle = U.mix('#1b3444', '#f6d365', (i ? texture.sdf : texture.cov)[y * 32 + x]); c.fillRect(Math.floor(x * texel), Math.floor(top + y * texel), Math.ceil(texel), Math.ceil(texel)); }
        for (let y = 0, at = 0; y < tall; y++) for (let x = 0; x < view.width; x++, at += 4) {
          const u = 0.5 + (x - view.width / 2) / size, v = 0.5 + (y - tall / 2) / size;
          const inside = u < 0 || v < 0 || u > 1 || v > 1 ? 0 : i ? U.clamp(0.5 - ((0.5 - sdSamp(texture, texture.sdf, u, v)) * 2 * P.spread * size) / 32, 0, 1) : sdSamp(texture, texture.cov, u, v);
          for (let k = 0; k < 3; k++) image.data[at + k] = U.lerp(night[k], gold[k], inside);
          image.data[at + 3] = 255;
        }
        pen.putImageData(image, 0, 0);
        c.drawImage(view, left, top);
      });
    },
  });
})();
