// Placement and paths: rule-based scattering on a streamed hillside, and splines walked by distance.
(() => {
  const { U, define } = window.Demo;
  const { C, mix, clamp, lerp } = U;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });
  const flag = (k, label, v = false) => ({ k, label, type: 'bool', v });
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const snap = x => Math.round(x / 2) * 2;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const { sin, cos, hypot, round, floor, abs, min, max, PI } = Math;
  const rgb = color => [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));

  // Pair of views with a measured result on the right of each header, as in the sibling chapter.
  function compare(c, H, views, draw) {
    U.pair(c, H, views, draw);
    views.forEach((v, i) => v.result && U.text(c, v.result, (i + 1) * 320 - 12, 18, v.good ? C.good : C.bad, 12, 'right'));
  }

  // ===================================================================================
  // Procedural scattering: one hillside, 4 x 3 streamed tiles of 80 px, a road, a cliff and a pond.
  // ===================================================================================
  const MW = 320, MH = 240, TILE = 80, TX = 4, GW = MW / 2, GH = MH / 2;
  const TREE_R = 14, BUSH_R = 7, NAMES = 'ABCDEFGHIJKL';
  const ORDER_A = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const ORDER_B = [1, 5, 2, 0, 4, 6, 9, 3, 8, 10, 7, 11];
  const STEP = 0.22, HOLD = 3.4, CYCLE = 12 * STEP + HOLD;
  const roadY = x => 168 + 24 * sin(x / 52 - 0.5) + 6 * sin(x / 21);
  const cliffY = x => 74 + 14 * sin(x / 44 + 0.6) + 6 * sin(x / 17 + 2);
  const pond = [62, 216, 22];
  function heightAt(x, y) {
    const crag = hypot((x - 244) / 1.15, y - 110);
    return 0.5 * (1 - y / MH) + 0.32 * smooth(cliffY(x) + 9, cliffY(x) - 9, y)
      + 0.34 * clamp(1 - crag / 26, 0, 1) + 0.07 * U.vnoise(x / 34, y / 34, 11);
  }

  // Bridson: a background grid of r / sqrt 2 cells, an active list, 30 tries in the r..2r annulus.
  function poisson(r, x0, y0, x1, y1, seed) {
    const rng = U.rng(seed), cell = r / Math.SQRT2, gw = Math.ceil((x1 - x0) / cell), gh = Math.ceil((y1 - y0) / cell);
    const grid = new Int32Array(gw * gh).fill(-1), pts = [], active = [];
    const add = (x, y) => { grid[floor((y - y0) / cell) * gw + floor((x - x0) / cell)] = pts.length; active.push(pts.length); pts.push({ x, y }); };
    const free = (x, y) => {
      const gx = floor((x - x0) / cell), gy = floor((y - y0) / cell);
      for (let j = max(0, gy - 2); j <= min(gh - 1, gy + 2); j++) for (let i = max(0, gx - 2); i <= min(gw - 1, gx + 2); i++) {
        const k = grid[j * gw + i];
        if (k >= 0 && (pts[k].x - x) ** 2 + (pts[k].y - y) ** 2 < r * r) return false;
      }
      return true;
    };
    add(lerp(x0, x1, rng()), lerp(y0, y1, rng()));
    while (active.length) {
      const a = floor(rng() * active.length), p = pts[active[a]];
      let found = false;
      for (let k = 0; k < 30 && !found; k++) {
        const ang = rng() * 2 * PI, d = r * (1 + rng());
        const x = p.x + cos(ang) * d, y = p.y + sin(ang) * d;
        if (x >= x0 && x < x1 && y >= y0 && y < y1 && free(x, y)) { add(x, y); found = true; }
      }
      if (!found) active[a] = active[active.length - 1], active.pop();
    }
    // Rank by farthest-point order: every prefix of the ranks is itself evenly spread,
    // so any density threshold keeps a blue-noise subset.
    const n = pts.length, near = new Float64Array(n).fill(Infinity), used = new Uint8Array(n);
    for (let k = 0, cur = floor(rng() * n); k < n; k++) {
      used[cur] = 1; pts[cur].rank = (k + 0.5) / n; pts[cur].id = cur;
      let best = -1, far = -1;
      for (let j = 0; j < n; j++) {
        if (used[j]) continue;
        const d = (pts[j].x - pts[cur].x) ** 2 + (pts[j].y - pts[cur].y) ** 2;
        if (d < near[j]) near[j] = d;
        if (near[j] > far) { far = near[j]; best = j; }
      }
      cur = best;
    }
    return pts;
  }

  // Top-down crowns lit from the upper left, plus a soft drop shadow.
  const leafTints = ['#3f7d4a', '#2f6b4f', '#4f8a56', '#3a7560'];
  function crown(r, tint) {
    const size = 2 * r + 2, img = canvas(size, size), c = img.getContext('2d'), o = r + 1;
    const light = mix(tint, C.good, 0.55), mid = mix(tint, C.bg, 0.25), dark = mix(tint, C.bg, 0.55);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - o, dy = y + 0.5 - o, d = hypot(dx, dy);
      if (d > r + 0.2) continue;
      const v = (dx + dy) / (2 * r) + (U.hash(x, y, r) - 0.5) * 0.35;
      c.fillStyle = d > r - 0.9 ? dark : v < -0.42 ? light : v < 0.1 ? tint : v < 0.45 ? mid : dark;
      c.fillRect(x, y, 1, 1);
    }
    return img;
  }
  function blob(r, color) {
    const size = 2 * r + 2, img = canvas(size, size), c = img.getContext('2d'), o = r + 1;
    c.fillStyle = color;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (hypot(x + 0.5 - o, (y + 0.5 - o) * 1.3) <= r) c.fillRect(x, y, 1, 1);
    return img;
  }

  let hill = null;
  function buildHill() {
    const height = new Float32Array(GW * GH), slope = new Float32Array(GW * GH), road = new Float32Array(GW * GH), water = new Float32Array(GW * GH);
    const tree = new Float32Array(GW * GH), bush = new Float32Array(GW * GH);
    const path = [];
    for (let x = -12; x <= MW + 12; x += 2) path.push([x, roadY(x)]);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const x = i * 2 + 1, y = j * 2 + 1, k = j * GW + i;
      height[k] = heightAt(x, y);
      slope[k] = hypot(heightAt(x + 1.5, y) - heightAt(x - 1.5, y), heightAt(x, y + 1.5) - heightAt(x, y - 1.5)) / 3 * 100;
      let d = Infinity;
      for (const [px, py] of path) if (abs(px - x) < 40) d = min(d, hypot(px - x, py - y));
      road[k] = d;
      water[k] = pond[2] + 3 * U.noise1(Math.atan2(y - pond[1], x - pond[0]) * 2.5, 9) - hypot(x - pond[0], (y - pond[1]) * 1.25);
      // density = slope mask * road mask * water mask * low-frequency groves
      const mask = (1 - smooth(0.55, 1.0, slope[k])) * smooth(9, 15, d) * smooth(-2, 4, -water[k]);
      const grove = U.vnoise(x / 64, y / 64, 5);
      tree[k] = mask * (0.18 + 0.82 * smooth(0.28, 0.62, grove));
      bush[k] = mask * (0.25 + 0.5 * (1 - smooth(0.2, 0.7, grove)));
    }
    const at = (f, x, y) => f[clamp(floor(y / 2), 0, GH - 1) * GW + clamp(floor(x / 2), 0, GW - 1)];

    // Terrain: hill-shaded grass, rock on steep ground, a dirt road and a pond.
    const terrain = canvas(GW, GH), tc = terrain.getContext('2d'), img = tc.createImageData(GW, GH);
    const grass = ['#3f6b45', '#4f7f4a', '#5c8f52', '#6f9f58', '#86ad62'].map(rgb), rock = ['#4a585c', '#6d7c7e', '#8a9897', '#a8b4b1'].map(rgb);
    const dirt = ['#5b4238', '#765646', '#8f6c52', '#a5835f'].map(rgb), deep = rgb(mix(C.blue, C.bg, 0.55)), shoal = rgb(mix(C.teal, C.blue, 0.4)), foam = rgb(C.ink);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const k = j * GW + i, x = i * 2 + 1, y = j * 2 + 1;
      const hx = (height[j * GW + min(GW - 1, i + 1)] - height[j * GW + max(0, i - 1)]) * 60;
      const hy = (height[min(GH - 1, j + 1) * GW + i] - height[max(0, j - 1) * GW + i]) * 60;
      const lit = clamp(0.55 - 0.7 * hx - 1.0 * hy + (U.hash(i, j, 3) - 0.5) * 0.16, 0, 0.999);
      let col;
      if (water[k] > 0) col = water[k] < 1.5 ? foam : water[k] < 5 ? shoal : deep;
      else if (road[k] < 7) col = road[k] > 5.6 ? dirt[0] : abs(road[k] - 2.6) < 0.8 ? dirt[1] : dirt[2 + (U.hash(i, j, 8) > 0.8 ? 1 : 0)];
      else if (slope[k] > 0.8) {
        // A rock face seen from above: a pale lip, streaked middle and a dark foot.
        const above = j > 0 && slope[k - GW] > 0.8, below = j < GH - 1 && slope[k + GW] > 0.8;
        col = !above ? rock[3] : !below ? rock[0] : rock[clamp(round(lit * 2.4) + (U.hash(i, 0, 21) > 0.62 ? 0 : 1) - (U.hash(i, j, 5) > 0.9 ? 1 : 0), 0, 3)];
      }
      else {
        const foot = [1, 2, 3].some(n => j >= n && slope[k - n * GW] > 0.8);
        col = grass[clamp(floor(lit * 4.2 + (U.vnoise(x / 18, y / 18, 2) - 0.5) * 0.9) - (road[k] < 9 || foot ? 1 : 0) - (foot ? 1 : 0), 0, 4)];
      }
      img.data.set(col, k * 4); img.data[k * 4 + 3] = 255;
    }
    tc.putImageData(img, 0, 0);

    // Debug view: the density both layers multiply together, green where trees may grow.
    const heat = canvas(GW, GH), hc = heat.getContext('2d'), himg = hc.createImageData(GW, GH), bad = rgb(C.bad), good = rgb(C.good), dim = rgb(C.bg);
    for (let k = 0; k < GW * GH; k++) {
      const d = tree[k], col = d < 0.04 ? bad : good.map((v, n) => round(lerp(dim[n], v, 0.3 + 0.7 * d)));
      himg.data.set(col, k * 4); himg.data[k * 4 + 3] = d < 0.04 ? 150 : 120;
    }
    hc.putImageData(himg, 0, 0);

    // World-anchored blue noise with fixed ids and ranks, a margin of r past the map edges.
    const trees = poisson(TREE_R, -TREE_R, -TREE_R, MW + TREE_R, MH + TREE_R, 91).filter(p => p.x >= 0 && p.x < MW && p.y >= 0 && p.y < MH);
    const bushes = poisson(BUSH_R, -BUSH_R, -BUSH_R, MW + BUSH_R, MH + BUSH_R, 57).filter(p => p.x >= 0 && p.x < MW && p.y >= 0 && p.y < MH);
    for (const p of trees) p.d = at(tree, p.x, p.y);
    for (const p of bushes) p.d = at(bush, p.x, p.y);
    const crowns = [3, 4, 5].map(r => leafTints.map(t => crown(r, t)));
    const shadows = [3, 4, 5].map(r => blob(r, '#0a1412'));
    const shrubs = [blob(2, '#6f9f58'), blob(2, '#86ad62'), blob(2, '#5c8f52')];
    const flower = blob(1, C.yellow);
    const misplaced = (x, y) => at(road, x, y) < 8 || at(slope, x, y) > 0.8 || at(water, x, y) > -1;
    hill = { terrain, heat, trees, bushes, crowns, shadows, shrubs, flower, misplaced, cache: new Map() };
    return hill;
  }

  const tileOf = (x, y) => floor(y / TILE) * TX + floor(x / TILE);
  const look = (id, n) => ({ v: floor(U.hash(id, n, 7) * 4), s: U.hash(id, n, 13) < 0.25 ? 0 : U.hash(id, n, 13) < 0.8 ? 1 : 2, f: U.hash(id, n, 17) });
  // Right: keep a point if density > rank, then let bushes avoid kept trees. Order cannot matter.
  // Left: the same number per tile, drawn from one shared random stream in visit order.
  function scatter(g, density, order) {
    const key = density + '|' + order;
    if (g.cache.has(key)) return g.cache.get(key);
    const trees = g.trees.filter(p => density * p.d > p.rank).map(p => ({ x: p.x, y: p.y, tile: tileOf(p.x, p.y), ...look(p.id, 1) }));
    const bushes = g.bushes.filter(p => density * p.d > p.rank && trees.every(t => (t.x - p.x) ** 2 + (t.y - p.y) ** 2 > (TREE_R * 0.75) ** 2))
      .map(p => ({ x: p.x, y: p.y, tile: tileOf(p.x, p.y), ...look(p.id, 2) }));
    const count = (list, t) => list.reduce((n, p) => n + (p.tile === t), 0);
    const rng = U.rng(2024), lt = [], lb = [];
    for (const t of order ? ORDER_B : ORDER_A) {
      const ox = t % TX * TILE, oy = floor(t / TX) * TILE;
      for (let k = count(trees, t); k > 0; k--) lt.push({ x: ox + rng() * TILE, y: oy + rng() * TILE, tile: t, v: floor(rng() * 4), s: rng() < 0.25 ? 0 : rng() < 0.75 ? 1 : 2, f: rng() });
      for (let k = count(bushes, t); k > 0; k--) lb.push({ x: ox + rng() * TILE, y: oy + rng() * TILE, tile: t, v: 0, s: 0, f: rng() });
    }
    for (const p of lt) p.bad = g.misplaced(p.x, p.y);
    // Pairs whose trunks stand closer than half the spacing read as one clump.
    const clumps = list => { const out = []; for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) if (hypot(list[a].x - list[b].x, list[a].y - list[b].y) < TREE_R * 0.5) out.push([list[a], list[b]]); return out; };
    const out = [{ trees: lt, bushes: lb }, { trees, bushes }];
    out.forEach(o => { o.clumps = clumps(o.trees); o.trees.sort((a, b) => a.y - b.y); o.keys = new Set(o.trees.map(p => p.x.toFixed(2) + ',' + p.y.toFixed(2))); });
    g.cache.set(key, out);
    return out;
  }
  const changed = (a, b) => a.trees.filter(p => !b.keys.has(p.x.toFixed(2) + ',' + p.y.toFixed(2)));

  function drawForest(ctx, g, set, shown, bad, top, t) {
    ctx.fillStyle = 'rgba(8, 14, 16, 0.35)';
    for (const p of set.trees) if (shown.has(p.tile)) {
      const r = [3, 4, 5][p.s];
      U.blit(ctx, g.shadows[p.s], snap(p.x) - 2 * r + 2, snap(p.y) + top - 2 * r + 4, 4 * r + 4, 4 * r + 4);
    }
    for (const p of set.bushes) if (shown.has(p.tile)) {
      U.blit(ctx, g.shrubs[floor(p.f * 3)], snap(p.x) - 3, snap(p.y) + top - 3, 10, 10);
      if (p.f > 0.8) U.blit(ctx, g.flower, snap(p.x), snap(p.y) + top - 2, 6, 6);
    }
    for (const p of set.trees) if (shown.has(p.tile)) {
      const r = [3, 4, 5][p.s], x = snap(p.x) - 2 * r - 2, y = snap(p.y) + top - 2 * r - 2;
      U.blit(ctx, g.crowns[p.s][p.v], x, y, 4 * r + 4, 4 * r + 4);
    }
    if (bad) for (const [a, b] of set.clumps) if (shown.has(a.tile) && shown.has(b.tile)) {
      ctx.strokeStyle = C.bad; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc((a.x + b.x) / 2, (a.y + b.y) / 2 + top, 12, 0, 2 * PI); ctx.stroke();
    }
    if (bad) for (const p of set.trees) if (shown.has(p.tile) && p.bad) {
      const r = [3, 4, 5][p.s] * 2 + 4 + (sin(t * 6) > 0 ? 1 : 0);
      ctx.strokeStyle = C.bad; ctx.lineWidth = 2;
      ctx.strokeRect(snap(p.x) - r, snap(p.y) + top - r, 2 * r, 2 * r);
    }
  }

  define('procedural-scattering', {
    h: 296,
    fidelity: 'live-sim',
    params: [range('density', 'Tree density', 0.2, 1, 0.8, 0.05), flag('order', 'Stream tile B first'), flag('mask', 'Density mask + candidates')],
    hint: 'Both forests get the same number of trees per tile. Stream tile B first: the left forest re-rolls, the right one stays put. Raise the density: the right side only adds trees.',
    init(P) {
      const g = hill || buildHill();
      return { t: 0, key: P.density + '|' + P.order, flash: null, g };
    },
    update(s, dt, P) {
      s.t += dt;
      const key = P.density + '|' + P.order;
      if (key !== s.key) {
        const [od, oo] = s.key.split('|'), before = scatter(s.g, +od, oo === 'true'), after = scatter(s.g, P.density, P.order);
        const what = oo === String(P.order) ? (P.density > +od ? 'more density' : 'less density') : 'new visit order';
        s.flash = { t: s.t, what, moved: [0, 1].map(i => changed(before[i], after[i])), added: [0, 1].map(i => changed(after[i], before[i]).length), fresh: changed(after[1], before[1]), old: [0, 1].map(i => before[i].trees.length) };
        s.t = 12 * STEP;
        s.key = key;
      }
      if (s.flash && s.t - s.flash.t > 2.6) s.flash = null;
    },
    draw(c, s, P, W, H) {
      const g = s.g, sets = scatter(g, P.density, P.order), other = scatter(g, P.density, !P.order);
      const order = P.order ? ORDER_B : ORDER_A, phase = s.t % CYCLE, n = min(12, floor(phase / STEP) + 1), shown = new Set(order.slice(0, n));
      const bad = sets[0].trees.filter(p => p.bad).length;
      const reroll = sets.map((set, i) => round(100 * changed(set, other[i]).length / max(1, set.trees.length)));
      const f = s.flash;
      const views = [
        { label: 'random, shared stream', good: false, result: `${bad} misplaced`,
          verdict: f ? `${f.what}: ${f.moved[0].length} of ${f.old[0]} trees moved` : `${sets[0].clumps.length} clumps · visit order moves ${reroll[0]}%`,
          caption: 'clumps, bald patches, trees on the road and the cliff, and a different forest for each path through the world' },
        { label: 'blue noise + masks', good: true, result: `${sets[1].trees.filter(p => g.misplaced(p.x, p.y)).length} misplaced`,
          verdict: f ? (f.what === 'new visit order' ? `${f.what}: 0 of ${f.old[1]} trees moved` : f.what === 'more density' ? `${f.what}: +${f.added[1]} trees, 0 moved` : `${f.what}: ${f.moved[1].length} removed, 0 moved`) : `${sets[1].clumps.length} clumps · visit order moves ${reroll[1]}%`,
          caption: 'even spacing, nothing on the road or rock, and the same forest from any direction' },
      ];
      compare(c, H, views, (ctx, w, top, base, i) => {
        const set = sets[i];
        U.blit(ctx, g.terrain, 0, top, MW, MH);
        if (P.mask) U.blit(ctx, g.heat, 0, top, MW, MH);
        if (P.mask && i) {
          ctx.fillStyle = C.ink;
          for (const p of g.trees) if (shown.has(tileOf(p.x, p.y))) ctx.fillRect(snap(p.x) - 1, snap(p.y) + top - 1, 2, 2);
        }
        drawForest(ctx, g, set, shown, !i, top, s.t);
        // Fog over tiles that have not streamed in yet.
        for (let t = 0; t < 12; t++) if (!shown.has(t)) {
          ctx.fillStyle = 'rgba(13, 20, 19, 0.62)';
          ctx.fillRect(t % TX * TILE, top + floor(t / TX) * TILE, TILE, TILE);
        }
        // Tile seams and names.
        ctx.fillStyle = 'rgba(243, 239, 224, 0.22)';
        for (let x = TILE; x < MW; x += TILE) for (let y = 0; y < MH; y += 6) ctx.fillRect(x - 1, top + y, 2, 3);
        for (let y = TILE; y < MH; y += TILE) for (let x = 0; x < MW; x += 6) ctx.fillRect(x, top + y - 1, 3, 2);
        for (let t = 0; t < 12; t++) {
          const x = t % TX * TILE, y = top + floor(t / TX) * TILE, first = t === order[0];
          U.shape(ctx, x + 3, y + 3, 13, 13, first ? C.accent : C.bg);
          U.text(ctx, NAMES[t], x + 9.5, y + 13.5, first ? C.bg : C.mute, 9, 'center');
        }
        // The tile streaming now, and on the right the margin of r it reads from its neighbors.
        if (n <= 12 && phase < 12 * STEP + 0.4) {
          const t = order[n - 1], x = t % TX * TILE, y = top + floor(t / TX) * TILE;
          if (i) {
            ctx.strokeStyle = C.info; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
            ctx.strokeRect(x - TREE_R + 0.5, y - TREE_R + 0.5, TILE + 2 * TREE_R - 1, TILE + 2 * TREE_R - 1);
            ctx.setLineDash([]);
          }
          ctx.strokeStyle = C.accent; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
        }
        // The player who triggers streaming stands in the first tile.
        const t0 = order[0];
        U.hero(ctx, t0 % TX * TILE + 56, top + floor(t0 / TX) * TILE + 66, { h: 18, color: C.accent });
        // After a change, ring what moved (left) or what was added (right).
        if (f && s.t - f.t < 2.6) {
          ctx.globalAlpha = 1 - (s.t - f.t) / 2.6;
          ctx.lineWidth = 2;
          if (!i) for (const p of f.moved[0]) {
            ctx.strokeStyle = C.bad; const x = snap(p.x), y = snap(p.y) + top;
            ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
          }
          else for (const p of f.fresh) { ctx.strokeStyle = C.good; ctx.strokeRect(snap(p.x) - 9, snap(p.y) + top - 9, 18, 18); }
          ctx.globalAlpha = 1;
        }
      });
    },
  });
  // ===================================================================================
  // Splines: one closed rail loop through uneven points, built two ways.
  // ===================================================================================
  const M = 10, SEG = 32, TRACK_TOP = 36, TRACK_BOTTOM = 262;
  const START = [[30, 70], [150, 222], [166, 218], [296, 70], [236, 50], [160, 96], [84, 50]];
  const CALM = [206, 186], GHOST = 2;

  // Catmull-Rom piece P1 -> P2 as Bezier handles, knot gaps |Pi+1 - Pi|^alpha (0 uniform, 0.5 centripetal).
  function piece(P0, P1, P2, P3, alpha) {
    const gap = (p, q) => max(1e-3, hypot(q[0] - p[0], q[1] - p[1]) ** alpha);
    const t1 = gap(P0, P1), t2 = t1 + gap(P1, P2), t3 = t2 + gap(P2, P3);
    const m1 = [0, 1].map(k => (t2 - t1) * ((P1[k] - P0[k]) / t1 - (P2[k] - P0[k]) / t2 + (P2[k] - P1[k]) / (t2 - t1)));
    const m2 = [0, 1].map(k => (t2 - t1) * ((P2[k] - P1[k]) / (t2 - t1) - (P3[k] - P1[k]) / (t3 - t1) + (P3[k] - P2[k]) / (t3 - t2)));
    return [P1, [P1[0] + m1[0] / 3, P1[1] + m1[1] / 3], [P2[0] - m2[0] / 3, P2[1] - m2[1] / 3], P2];
  }
  const bez = (b, t) => { const u = 1 - t; return [0, 1].map(k => u * u * u * b[0][k] + 3 * u * u * t * b[1][k] + 3 * u * t * t * b[2][k] + t * t * t * b[3][k]); };
  const vel = (b, t) => { const u = 1 - t; return [0, 1].map(k => 3 * u * u * (b[1][k] - b[0][k]) + 6 * u * t * (b[2][k] - b[1][k]) + 3 * t * t * (b[3][k] - b[2][k])); };
  const acc = (b, t) => [0, 1].map(k => 6 * (1 - t) * (b[2][k] - 2 * b[1][k] + b[0][k]) + 6 * t * (b[3][k] - 2 * b[2][k] + b[1][k]));
  const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };

  // Per piece: a table of cumulative arc length at SEG + 1 samples, and loops found inside the piece.
  function track(pts, alpha) {
    const n = pts.length, segs = [];
    let total = 0, loops = 0;
    const knots = [];
    for (let i = 0; i < n; i++) {
      const b = piece(pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n], alpha);
      const table = new Float64Array(SEG + 1), line = [b[0]];
      for (let k = 1; k <= SEG; k++) { const p = bez(b, k / SEG); table[k] = table[k - 1] + hypot(p[0] - line[k - 1][0], p[1] - line[k - 1][1]); line.push(p); }
      for (let x = 0; x < SEG; x++) for (let y = x + 2; y < SEG; y++) if (crosses(line[x], line[x + 1], line[y], line[y + 1])) { loops++; knots.push(line.slice(x, y + 2)); }
      segs.push({ b, table, start: total, len: table[SEG] });
      total += table[SEG];
    }
    return { segs, total, loops, knots };
  }
  // Distance -> (piece, t): binary search on the piece starts, then on the table, then a lerp in the cell.
  function walk(tr, s) {
    s = ((s % tr.total) + tr.total) % tr.total;
    let lo = 0, hi = tr.segs.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (tr.segs[mid].start <= s) lo = mid; else hi = mid - 1; }
    const seg = tr.segs[lo], d = s - seg.start, tb = seg.table;
    let a = 1, z = SEG;
    while (a < z) { const mid = (a + z) >> 1; if (tb[mid] < d) a = mid + 1; else z = mid; }
    const f = clamp((d - tb[a - 1]) / max(1e-9, tb[a] - tb[a - 1]), 0, 1);
    return { seg, t: (a - 1 + f) / SEG };
  }
  const unit = v => { const l = hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

  // Wrong: uniform pieces sampled by t, oriented by the Frenet frame (normal toward the bend).
  // Right: centripetal pieces sampled every 2 px of distance, frame carried by double reflection.
  function build(pts) {
    const L = track(pts, 0), R = track(pts, 0.5);
    const left = [];
    let flips = 0, lastSign = 0;
    const swaps = [];
    for (const seg of L.segs) for (let k = 0; k < SEG; k++) {
      const t = k / SEG, p = bez(seg.b, t), v = vel(seg.b, t), a = acc(seg.b, t), T = unit(v);
      const bend = v[0] * a[1] - v[1] * a[0], sign = bend < 0 ? -1 : 1;
      if (lastSign && sign !== lastSign) { flips++; swaps.push(p); }
      lastSign = sign;
      left.push({ x: p[0], y: p[1], tx: T[0], ty: T[1], nx: -T[1] * sign, ny: T[0] * sign, s: seg.start + seg.table[k], speed: hypot(v[0], v[1]), k: bend / max(1e-6, hypot(v[0], v[1]) ** 3) });
    }
    if (left[0].nx * left[left.length - 1].nx + left[0].ny * left[left.length - 1].ny < 0) flips++;
    const right = [], count = max(8, round(R.total / 2));
    let r = null, prev = null;
    for (let k = 0; k < count; k++) {
      const { seg, t } = walk(R, k * R.total / count), p = bez(seg.b, t), v = vel(seg.b, t), a = acc(seg.b, t), T = unit(v);
      if (!r) r = [-T[1], T[0]];
      else {
        // Double reflection (Wang et al. 2008), here in the plane with up = +z.
        const v1 = [p[0] - prev.x, p[1] - prev.y], c1 = v1[0] ** 2 + v1[1] ** 2 || 1e-9;
        const rL = [r[0] - 2 / c1 * (v1[0] * r[0] + v1[1] * r[1]) * v1[0], r[1] - 2 / c1 * (v1[0] * r[0] + v1[1] * r[1]) * v1[1]];
        const tL = [prev.tx - 2 / c1 * (v1[0] * prev.tx + v1[1] * prev.ty) * v1[0], prev.ty - 2 / c1 * (v1[0] * prev.tx + v1[1] * prev.ty) * v1[1]];
        const v2 = [T[0] - tL[0], T[1] - tL[1]], c2 = v2[0] ** 2 + v2[1] ** 2;
        r = c2 < 1e-12 ? rL : [rL[0] - 2 / c2 * (v2[0] * rL[0] + v2[1] * rL[1]) * v2[0], rL[1] - 2 / c2 * (v2[0] * rL[0] + v2[1] * rL[1]) * v2[1]];
        r = unit(r);
      }
      const bend = v[0] * a[1] - v[1] * a[0];
      prev = { x: p[0], y: p[1], tx: T[0], ty: T[1], nx: r[0], ny: r[1], s: k * R.total / count, k: bend / max(1e-6, hypot(v[0], v[1]) ** 3) };
      right.push(prev);
    }
    const speeds = left.map(q => q.speed);
    return { L, R, left, right, flips, swaps, spread: [Math.min(...speeds), Math.max(...speeds)] };
  }

  const gravel = '#5d5750', gravelLit = '#7a7268', steel = '#c9cdbf', steelDark = '#6d7c7e', wood = '#8b5c3a', woodDark = '#5b3b26';
  function rails(ctx, list, ties, top) {
    const at = (q, o) => [q.x + q.nx * o, q.y + q.ny * o + top];
    for (let k = 0; k < list.length; k++) {
      const a = list[k], b = list[(k + 1) % list.length];
      ctx.fillStyle = k % 3 ? gravel : gravelLit;
      ctx.beginPath(); ctx.moveTo(...at(a, 9)); ctx.lineTo(...at(b, 9)); ctx.lineTo(...at(b, -9)); ctx.lineTo(...at(a, -9)); ctx.closePath(); ctx.fill();
    }
    for (const q of ties) {
      U.pixelLine(ctx, ...at(q, 7), ...at(q, -7), woodDark, 2);
      U.pixelLine(ctx, q.x - q.tx * 2 + q.nx * 7, q.y - q.ty * 2 + q.ny * 7 + top, q.x - q.tx * 2 - q.nx * 7, q.y - q.ty * 2 - q.ny * 7 + top, wood, 2);
    }
    for (let k = 0; k < list.length; k++) {
      const a = list[k], b = list[(k + 1) % list.length];
      U.pixelLine(ctx, ...at(a, 4), ...at(b, 4), steel, 2);
      U.pixelLine(ctx, ...at(a, -4), ...at(b, -4), steelDark, 2);
      U.pixelLine(ctx, ...at(a, 9), ...at(b, 9), C.accent, 2);
    }
  }
  // Top-down mine cart, its lamp on the frame's normal side: a flipped frame mirrors it.
  const CART = ['.kkkkkkkkkk.', 'kbbbbbbbbbbk', 'kbddddddddbk', 'kbdyyoydydbk', 'kbdoyyyyddbk', 'kbddddddddbk', 'kbbbbbbbbbbk', '.kk.kkkk.kk.'];
  let cartImage = null;
  function cart(ctx, x, y, tx, ty, nx, ny) {
    if (!cartImage) {
      cartImage = canvas(14, 10);
      const c = cartImage.getContext('2d'), cols = { k: '#1b2226', b: '#b9834f', d: '#4d3226', y: C.yellow, o: C.accent };
      CART.forEach((row, j) => [...row].forEach((ch, i) => { if (cols[ch]) { c.fillStyle = cols[ch]; c.fillRect(i + 1, j + 1, 1, 1); } }));
      c.fillStyle = C.yellow; c.fillRect(11, 8, 3, 2);
      c.fillStyle = '#fff3cf'; c.fillRect(12, 8, 1, 1);
    }
    ctx.save();
    ctx.transform(tx, ty, nx, ny, x, y);
    U.blit(ctx, cartImage, -14, -10, 28, 20);
    ctx.restore();
  }

  // A x3 lens on the shortest gap between control points, where the two curves differ most.
  function lens(ctx, list, pts, k0, knots, good, t) {
    const n = pts.length, a = pts[k0], b = pts[(k0 + 1) % n], Z = clamp(70 / max(1, hypot(b[0] - a[0], b[1] - a[1])), 1.5, 3), bw = 100, bh = 74, bx = 8, by = TRACK_BOTTOM - bh - 2;
    let cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    const knot = knots.find(k => k.some(p => hypot(p[0] - cx, p[1] - cy) < 40));
    if (knot) {
      const xs = knot.map(p => p[0]), ys = knot.map(p => p[1]);
      cx = (cx + (Math.min(...xs) + Math.max(...xs)) / 2) / 2; cy = (cy + (Math.min(...ys) + Math.max(...ys)) / 2) / 2;
    }
    const at = (x, y) => [bx + bw / 2 + (x - cx) * Z, by + bh / 2 + (y - cy) * Z];
    ctx.strokeStyle = C.ink + '66'; ctx.lineWidth = 1; ctx.setLineDash([2, 2]);
    ctx.strokeRect(cx - bw / 2 / Z + 0.5, cy - bh / 2 / Z + 0.5, bw / Z, bh / Z);
    ctx.beginPath(); ctx.moveTo(cx - bw / 2 / Z, cy + bh / 2 / Z); ctx.lineTo(bx + bw, by); ctx.stroke(); ctx.setLineDash([]);
    U.shape(ctx, bx - 2, by - 2, bw + 4, bh + 4, C.bg, C.line);
    ctx.save(); ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    ctx.fillStyle = C.bg2; ctx.fillRect(bx, by, bw, bh);
    U.curve(ctx, [...list, list[0]].map(q => at(q.x, q.y)), good ? C.good : C.ink, 2);
    for (const knot of knots) U.curve(ctx, knot.map(p => at(...p)), C.bad, 4);
    // the tangents both pieces leave the two points with
    for (const p of [a, b]) { const [x, y] = at(...p); ctx.fillStyle = C.bg; ctx.fillRect(x - 5, y - 5, 10, 10); ctx.fillStyle = C.ink; ctx.fillRect(x - 3, y - 3, 6, 6); }
    ctx.restore();
    U.text(ctx, `×${Z.toFixed(1)}`, bx + bw - 4, by + bh - 4, C.mute, 9, 'right');
    if (knots.length) U.text(ctx, 'loop', bx + 6, by + 12, sin(t * 6) > -0.5 ? C.bad : C.ink, 10);
  }

  define('splines', {
    h: 344, fidelity: 'live-sim', tip: 'Drag a white control point',
    params: [range('speed', 'Cart speed', 2, 12, 6, 0.5, ' m/s'), flag('frames', 'Show frames'), flag('comb', 'Curvature comb')],
    hint: 'Drag the white points. Pull two of them close: the uniform curve loops, the centripetal one only tightens. The ties on the right are 1 m apart, and the cart there keeps one speed.',
    init: () => ({ t: 0, focus: GHOST - 1, pts: START.map(p => [...p]), ver: 1, built: 0, drag: null, user: false, uL: 0, dR: 0 }),
    update(s, dt, P, I) {
      s.t += dt;
      const m = I.mouse;
      if (m.inside && m.x >= 0) {
        const x = m.x % 320, y = m.y;
        let best = null, bd = 14;
        s.pts.forEach((p, k) => { const d = hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = k; } });
        s.hover = best;
        if (m.clicked && best != null) { s.drag = best; s.user = true; }
        if (s.drag != null) {
          // The lens follows the shorter gap next to the point being dragged.
          const n = s.pts.length, p = s.pts[s.drag], prev = s.pts[(s.drag + n - 1) % n], next = s.pts[(s.drag + 1) % n];
          s.focus = hypot(p[0] - prev[0], p[1] - prev[1]) < hypot(p[0] - next[0], p[1] - next[1]) ? (s.drag + n - 1) % n : s.drag;
        }
        if (s.drag != null && m.down) { s.pts[s.drag] = [clamp(snap(x), 10, 310), clamp(snap(y), TRACK_TOP + 8, TRACK_BOTTOM - 4)]; s.ver++; }
      } else s.hover = null;
      if (!m.down) s.drag = null;
      if (!s.user && I.auto) {
        // Nobody has touched it yet: a ghost hand pulls one point in and out of the tight corner.
        const f = smooth(0.5, 0.95, (1 - cos(s.t * 0.5)) / 2);
        s.pts[GHOST] = [snap(lerp(START[GHOST][0], CALM[0], f)), snap(lerp(START[GHOST][1], CALM[1], f))];
        s.ver++;
      }
      if (s.built !== s.ver) { s.c = build(s.pts); s.built = s.ver; }
      const px = P.speed * M;
      s.uL += dt * px / (s.c.L.total / s.pts.length);
      s.dR += dt * px;
    },
    draw(c, s, P, W, H) {
      if (s.built !== s.ver) { s.c = build(s.pts); s.built = s.ver; }
      const cv = s.c, n = s.pts.length, rate = P.speed * M / (cv.L.total / n);
      const [lo, hi] = cv.spread.map(v => v * rate / M);
      const views = [
        { label: 'uniform · step t · Frenet', good: false, result: `${cv.L.loops} loop${cv.L.loops === 1 ? '' : 's'} · ${cv.flips} flips`,
          verdict: `speed ${lo.toFixed(1)} to ${hi.toFixed(1)} m/s · ties every 1/8 t`,
          caption: 'the cart rushes through long gaps and crawls through short ones, the tight corner loops, and the rails cross where the bend changes side' },
        { label: 'centripetal · arc length · RMF', good: true, result: `${cv.R.loops} loops · 0 flips`,
          verdict: `speed ${P.speed.toFixed(1)} m/s · ties every 1 m`,
          caption: 'one speed all the way round, no loop in any piece, and the frame never swaps sides' },
      ];
      compare(c, H, views, (ctx, w, top, base, i) => {
        const list = i ? cv.right : cv.left, tr = i ? cv.R : cv.L;
        // The ground and track only change when a point moves: paint them once per edit.
        s.layers ??= [null, null];
        if (!s.layers[i] || s.layers[i].ver !== s.built) {
          const image = s.layers[i]?.image || canvas(320, H), g = image.getContext('2d');
          g.clearRect(0, 0, 320, H);
          U.field(g, 0, top, w, base - top, { kind: 'grass', seed: 12 });
          const ties = i ? cv.right.filter((q, k) => k % (M / 2) === 0) : cv.left.filter((q, k) => k % (SEG / 8) === 0);
          rails(g, list, ties, 0);
          if (!i) for (const [x, y] of cv.swaps) {
            g.fillStyle = C.bg; g.fillRect(snap(x) - 5, snap(y) - 5, 10, 10);
            g.fillStyle = C.bad; g.fillRect(snap(x) - 3, snap(y) - 3, 6, 6);
          }
          s.layers[i] = { ver: s.built, image };
        }
        ctx.drawImage(s.layers[i].image, 0, 0);
        if (!i) {
          // Ring each loop inside a piece, and mark where the Frenet normal jumps sides.
          const pulse = sin(s.t * 6) > 0 ? 2 : 0;
          ctx.strokeStyle = C.bad; ctx.lineWidth = 2;
          for (const knot of tr.knots) {
            const xs = knot.map(p => p[0]), ys = knot.map(p => p[1]);
            const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
            const r = max(14, hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 8) + pulse;
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * PI); ctx.stroke();
            U.curve(ctx, knot, C.bad, 2);
          }
        }
        if (P.comb) {
          ctx.strokeStyle = C.info; ctx.lineWidth = 1; ctx.beginPath();
          list.forEach((q, k) => { if (k % 2) return; const len = clamp(q.k * 900, -40, 40); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x + q.ty * len, q.y - q.tx * len); });
          ctx.stroke();
        }
        if (P.frames) list.forEach((q, k) => {
          if (k % (i ? 12 : 8)) return;
          U.arrow(ctx, q.x, q.y, q.x + q.nx * 16, q.y + q.ny * 16, C.violet, 2);
        });
        // Cart: the left one steps t at a fixed rate, the right one walks a distance through the table.
        let q;
        if (i) { const { seg, t } = walk(tr, s.dR), p = bez(seg.b, t); q = cv.right[floor(((s.dR % tr.total) + tr.total) % tr.total / tr.total * cv.right.length) % cv.right.length]; q = { ...q, x: p[0], y: p[1] }; }
        else {
          const u = ((s.uL % n) + n) % n, seg = tr.segs[floor(u)], t = u - floor(u), p = bez(seg.b, t), v = vel(seg.b, t), a = acc(seg.b, t), T = unit(v), sign = v[0] * a[1] - v[1] * a[0] < 0 ? -1 : 1;
          const k = floor(t * SEG);
          q = { x: p[0], y: p[1], tx: T[0], ty: T[1], nx: -T[1] * sign, ny: T[0] * sign, s: seg.start + lerp(seg.table[k], seg.table[min(SEG, k + 1)], t * SEG - k), speed: hypot(v[0], v[1]) * rate / M };
        }
        U.shadow(ctx, q.x, q.y + 6, 0, 22);
        cart(ctx, q.x, q.y, q.tx, q.ty, q.nx, q.ny);
        lens(ctx, list, s.pts, s.focus, tr.knots, i, s.t);
        // Control points.
        s.pts.forEach(([x, y], k) => {
          const hot = k === s.drag || k === s.hover;
          ctx.fillStyle = C.bg; ctx.fillRect(x - 5, y - 5, 10, 10);
          ctx.fillStyle = hot ? C.accent : C.ink; ctx.fillRect(x - 3, y - 3, 6, 6);
        });
        if (!s.user) U.pointer(ctx, s.pts[GHOST][0] + 2, s.pts[GHOST][1] + 2);
        // Speed along the loop, measured where the cart is.
        const y0 = TRACK_BOTTOM + 6, y1 = base - 6, x0 = 44, x1 = 308, top3 = P.speed * 3;
        ctx.fillStyle = C.bg2; ctx.fillRect(0, y0 - 4, w, base - y0 + 4);
        U.text(ctx, 'speed', 10, y0 + 12, C.mute, 9);
        U.text(ctx, 'm/s', 10, y0 + 24, C.mute, 9);
        const yOf = v => y1 - clamp(v / top3, 0, 1) * (y1 - y0 - 4);
        const curve = i ? [[x0, yOf(P.speed)], [x1, yOf(P.speed)]] : cv.left.map(e => [x0 + e.s / tr.total * (x1 - x0), yOf(e.speed * rate / M)]);
        U.area(ctx, curve, y1, i ? C.good : C.bad, { step: 2, edge: 2 });
        ctx.fillStyle = C.ink + '55';
        for (let x = x0; x < x1; x += 6) ctx.fillRect(x, round(yOf(P.speed)), 3, 1);
        const sNow = i ? ((s.dR % tr.total) + tr.total) % tr.total : q.s;
        U.tick(ctx, x0 + sNow / tr.total * (x1 - x0), yOf(i ? P.speed : q.speed), null, C.ink, true);
      });
    },
  });
})();
