// Local tile constraints, parallel rewriting and a global reachability check.
(() => {
  const { U, define } = window.Demo;
  const { C } = U;
  const range = (k, label, min, max, v, step = 1) => ({ k, label, min, max, v, step, reset: true });
  const seed = range('seed', 'Seed', 1, 999, 46);

  // Four corner bits, clockwise from NW. Facing two-bit coastlines must agree.
  const edge = (t, d) => [(t & 1) + (t >> 1 & 1) * 2, (t >> 1 & 3),
    (t >> 3 & 1) + (t >> 2 & 1) * 2, (t & 1) + (t >> 3 & 1) * 2][d];
  const masks = Array.from({ length: 4 }, (_, d) => Array.from({ length: 4 }, (_, e) => {
    let mask = 0;
    for (let t = 0; t < 16; t++) if (edge(t, d) === e) mask |= 1 << t;
    return mask;
  }));
  const neighbors = [-10, 1, 10, -1];
  function adjacent(i, d) {
    if ((d === 1 && i % 10 === 9) || (d === 3 && i % 10 === 0)) return -1;
    const n = i + neighbors[d];
    return n < 0 || n >= 80 ? -1 : n;
  }
  function count(mask) {
    let n = 0;
    for (; mask; mask &= mask - 1) n++;
    return n;
  }
  function collapse(s, index) {
    // This set contains every combination of corners, so it always has a completion.
    const bits = s.cells;
    if (index == null) {
      let best = Infinity;
      bits.forEach((mask, i) => {
        const n = count(mask);
        if (n < 2) return;
        const score = n + s.random();
        if (score < best) { index = i; best = score; }
      });
    }
    if (index == null) return;
    let pick = Math.floor(s.random() * count(bits[index]));
    for (let t = 0; t < 16; t++) if ((bits[index] & (1 << t)) && pick-- === 0) { bits[index] = 1 << t; break; }
    s.last = index;
    const q = [index];
    for (let j = 0; j < q.length; j++) {
      const a = q[j];
      for (let d = 0; d < 4; d++) {
        const b = adjacent(a, d);
        if (b < 0) continue;
        let allowed = 0;
        for (let e = 0; e < 4; e++) if (bits[a] & masks[d][e]) allowed |= masks[d ^ 2][e];
        const narrowed = allowed & bits[b];
        if (narrowed !== bits[b]) { bits[b] = narrowed; q.push(b); }
      }
    }
    s.done = bits.filter(mask => count(mask) === 1).length;
    s.errors = brokenSeams(bits).length;
  }
  const sea = U.mix(C.blue, C.bg, 0.52), shoal = U.mix(C.teal, C.blue, 0.45);
  const grass = U.mix(C.good, C.teal, 0.32), forest = U.mix(C.good, C.bg, 0.43);
  function shore(t) {
    const img = document.createElement('canvas'); img.width = img.height = 16;
    const c = img.getContext('2d');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const a = U.lerp(t & 1, t >> 1 & 1, x / 15), b = U.lerp(t >> 3 & 1, t >> 2 & 1, x / 15);
      const v = U.lerp(a, b, y / 15);
      c.fillStyle = v < 0.32 ? sea : v < 0.43 ? shoal : v < 0.46 ? C.ink : v < 0.58 ? C.yellow : v < 0.73 ? grass : forest;
      c.fillRect(x, y, 1, 1);
    }
    return img;
  }
  const shores = Array.from({ length: 16 }, (_, t) => shore(t));
  function brokenSeams(cells) {
    const breaks = [];
    cells.forEach((mask, i) => {
      if (count(mask) !== 1) return;
      for (const d of [1, 2]) {
        const b = adjacent(i, d);
        if (b >= 0 && count(cells[b]) === 1 && edge(Math.log2(mask), d) !== edge(Math.log2(cells[b]), d ^ 2)) breaks.push([i, d]);
      }
    });
    return breaks;
  }
  function wave(P, round = 0, start = 44) {
    const random = U.rng(P.seed + round), plain = Array.from({ length: 80 }, () => 1 << Math.floor(random() * 16));
    const s = { t: 0, acc: 0, round, random, plain, breaks: brokenSeams(plain), cells: Array(80).fill(65535) };
    collapse(s, start);
    return s;
  }
  define('wave-function-collapse', {
    h: 312, tip: 'Click a square to start the next island there',
    hint: 'Each dot is a possible tile. Choose a square with the fewest dots, then rule out every neighbor whose coast would break at the seam.',
    params: [seed, range('speed', 'Choices per second', 4, 60, 24)],
    init: P => wave(P),
    update(s, dt, P, I) {
      const m = I.mouse;
      if (m.clicked && m.y >= 28 && m.y < 284) Object.assign(s, wave(P, s.round + 1, Math.floor(m.x % 320 / 32) + 10 * Math.floor((m.y - 28) / 32)));
      if (s.done === 80) {
        s.t += dt;
        if (s.t > 2.2) Object.assign(s, wave(P, s.round + 1));
      } else {
        s.acc += dt * P.speed;
        while (s.acc >= 1 && s.done < 80) { s.acc--; collapse(s); }
      }
    },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      U.pair(c, H, [
        { label: 'choose independently', good: false, verdict: `${s.breaks.length} broken seams`, caption: 'pink marks show where the water hits a straight cut' },
        { label: 'collapse and propagate', good: true, verdict: `${s.done}/80 set · ${s.errors} broken seams`, caption: 'one choice narrows the options on all four sides' },
      ], (ctx, w, top, base, i) => {
        (i ? s.cells : s.plain).forEach((mask, j) => {
          const x = j % 10 * 32, y = top + Math.floor(j / 10) * 32, n = count(mask);
          if (n === 1) {
            U.blit(ctx, shores[Math.log2(mask)], x, y, 32, 32);
            if (mask === 32768 || (mask === 1 && U.hash(j, 2) < 0.4)) {
              if (mask === 32768) U.prop(ctx, 'tree', x + 16, y + 27, 24);
              else { ctx.fillStyle = shoal; ctx.fillRect(x + 7, y + 12, 8, 2); ctx.fillRect(x + 18, y + 17, 6, 2); }
            }
          } else {
            ctx.fillStyle = n === 16 ? C.bg2 : C.grid; ctx.fillRect(x, y, 31, 31);
            ctx.fillStyle = n === 16 ? C.line : C.accent;
            for (let k = 0; k < 16; k++) if (mask & (1 << k)) ctx.fillRect(x + 6 + k % 4 * 6, y + 6 + Math.floor(k / 4) * 6, 3, 3);
          }
        });
        // Dress only resolved land where four tiles meet.
        const map = i ? s.cells : s.plain;
        for (let j = 11; j < 80; j++) {
          if (j % 10 === 0 || U.hash(j, 8) > 0.42) continue;
          if (![j, j - 1, j - 10, j - 11].every(k => count(map[k]) === 1)) continue;
          if (!(Math.log2(map[j]) & 1) || !(Math.log2(map[j - 1]) & 2)) continue;
          const x = j % 10 * 32, y = top + Math.floor(j / 10) * 32;
          U.shadow(ctx, x, y + 3, 0, 13);
          U.prop(ctx, 'tree', x, y + 4, 20);
        }
        if (!i) {
          ctx.fillStyle = C.bad;
          for (const [j, d] of s.breaks) ctx.fillRect(j % 10 * 32 + (d === 1 ? 30 : 10), top + Math.floor(j / 10) * 32 + (d === 1 ? 10 : 30), d === 1 ? 4 : 12, d === 1 ? 12 : 4);
        } else if (s.done < 80) {
          ctx.strokeStyle = C.ink; ctx.lineWidth = 2;
          ctx.strokeRect(s.last % 10 * 32 + 1, top + Math.floor(s.last / 10) * 32 + 1, 30, 30);
        }
      });
    },
  });

  // A generation replaces every F in the old word simultaneously. The stack
  // restores distance along the branch as well as position and heading.
  function plant(P, generation) {
    let word = 'F';
    for (let j = 0; j < generation; j++) word = word.replaceAll('F', 'F[+FF][-FF]');
    const random = U.rng(P.seed), lines = [], stack = [];
    let x = 0, y = 0, angle = -Math.PI / 2, distance = 0, radius = 0, height = 0, reach = 0;
    for (const ch of word) {
      if (ch === '[') stack.push([x, y, angle, distance]);
      if (ch === ']') [x, y, angle, distance] = stack.pop();
      if (ch === '+' || ch === '-') angle += (ch === '+' ? 1 : -1) * (P.angle + (random() - 0.5) * P.jitter * 2) * Math.PI / 180;
      if (ch !== 'F') continue;
      const depth = stack.length, len = 0.74 ** depth;
      const tx = x + Math.cos(angle) * len, ty = y + Math.sin(angle) * len;
      lines.push({ x, y, tx, ty, depth, distance, bud: random() });
      distance += len;
      radius = Math.max(radius, Math.abs(tx)); height = Math.max(height, -ty); reach = Math.max(reach, distance);
      x = tx; y = ty;
    }
    lines.sort((a, b) => a.distance - b.distance);
    return { lines, reach, radius, height, next: 0 };
  }
  const bark = U.mix(C.accent, C.bg, 0.48), rose = U.mix(C.bad, C.violet, 0.54);
  function grow(scene, tree, n, cx, ground, width, height, progress) {
    // Branches stay put. Only stamp the next set of strokes on the cached tree.
    const scale = Math.min(width / (2 * tree.radius || 1), height / tree.height);
    const at = v => 2 * Math.round(v * scale / 2);
    const x = width / 2 + 12, y = height + 12;
    tree.image ??= Object.assign(document.createElement('canvas'), { width: width + 24, height: height + 24 });
    const ctx = tree.image.getContext('2d');
    if (progress < tree.progress) { ctx.clearRect(0, 0, tree.image.width, tree.image.height); tree.next = 0; }
    tree.progress = progress;
    while (tree.next < tree.lines.length && tree.lines[tree.next].distance < progress * tree.reach) {
      const line = tree.lines[tree.next++];
      const thick = line.depth === 0 ? 6 : line.depth === 1 ? 4 : 2;
      const px = x + at(line.tx), py = y + at(line.ty);
      U.pixelLine(ctx, x + at(line.x), y + at(line.y), px, py, line.depth === 0 ? bark : line.depth === 1 ? C.accent : rose, thick);
      if (line.depth < n || line.bud <= 0.22) continue;
      const b = line.bud, r = b > 0.75 ? 6 : 4;
      ctx.fillStyle = rose; ctx.fillRect(px - r, py - 2, 2 * r, 6);
      ctx.fillStyle = C.pink; ctx.fillRect(px - r + 2, py - 4, 2 * r - 2, 6);
      if (b > 0.6) { ctx.fillStyle = C.ink; ctx.fillRect(px, py - 4, 4, 2); }
    }
    U.blit(scene, tree.image, cx - x, ground - y, tree.image.width, tree.image.height);
  }
  define('l-systems', {
    h: 330, hint: 'Every F becomes five strokes. Brackets save and restore the branch point. Widen the turn angle to spread all three crowns.',
    params: [range('rounds', 'Final generation', 3, 5, 4), range('angle', 'Turn angle', 12, 42, 25),
      range('jitter', 'Angle variation', 0, 16, 9), seed],
    init: P => ({ t: 0, trees: [1, 2, P.rounds].map(n => plant(P, n)) }),
    update(s, dt) { s.t = (s.t + dt) % 6; },
    draw(c, s, P, W, H) {
      const total = s.trees[2].lines.length;
      U.clear(c, H);
      U.lanes(c, H, [{ label: 'F → F[+FF][−FF]', verdict: `${P.rounds} rounds · ${total.toLocaleString('en-US')} strokes`, good: true,
        caption: 'the same rule replaces each stroke with a stem and two side branches, multiplying the work by five' }], (ctx, w, h) => {
        const ground = 278;
        U.world(ctx, 0, 28, w, h - 28, { theme: 'night', seed: 8, ground: true, line: ground - 28, sun: false });
        U.planet(ctx, 130, 88, 30, C.ink);
        U.glow(ctx, 130, 88, 88, C.ink, 0.24);
        for (const [x, size] of [[14, 12], [108, 10], [282, 12], [604, 16]]) U.prop(ctx, 'rock', x, ground, size);
        s.trees.forEach((tree, j) => {
          const n = [1, 2, P.rounds][j], x = [68, 220, 462][j], p = U.clamp((s.t - j * 0.16) / [0.46, 0.88, 2.0][j], 0.001, 1);
          grow(ctx, tree, n, x, ground, [104, 148, 300][j], [68, 128, 222][j], p);
          U.text(ctx, `${tree.lines.length.toLocaleString('en-US')} strokes`, x, 304, C.ink, 11, 'center');
        });
        if (s.t > 2.4) for (let j = 0; j < 22; j++) {
          const t = (s.t - 2.4) * 0.48 - U.hash(j, 1);
          if (t < 0 || t > 1) continue;
          ctx.fillStyle = j % 3 === 0 ? C.ink : C.pink;
          ctx.fillRect(346 + Math.round(194 * U.hash(j, 2) + t * 50 + Math.sin(t * 12 + j) * 10), Math.round(130 + t * 145), 5, 3);
        }
      });
    },
  });

  const cols = 40, rows = 30, size = cols * rows, steps = [-1, 1, -cols, cols];
  function flood(floor, start) {
    const dist = new Int16Array(size).fill(-1), prev = new Int16Array(size).fill(-1), queue = [start];
    dist[start] = 0;
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      for (const d of steps) {
        const b = a + d;
        if (!floor[b] || dist[b] >= 0) continue;
        dist[b] = dist[a] + 1; prev[b] = a; queue.push(b);
      }
    }
    return { floor, dist, prev, queue };
  }
  function caves(P, turn = 0) {
    const random = U.rng(P.seed + turn), inner = j => j % cols > 0 && j % cols < cols - 1 && j >= cols && j < size - cols;
    let cells = Uint8Array.from({ length: size }, (_, j) => inner(j) && random() * 100 >= P.walls ? 1 : 0);
    for (let pass = 0; pass < P.smooth; pass++) cells = cells.map((_, j) => {
      if (!inner(j)) return 0;
      let open = 0;
      for (const d of [-cols, 0, cols]) open += cells[j + d - 1] + cells[j + d] + cells[j + d + 1];
      return Number(open >= 5);
    });
    // The entrance and treasure vault are fixed. Find the nearest pair of
    // reachable cells on either side, then dig a single connecting passage.
    const start = cols * 15 + 4, end = cols * 14 + 35;
    for (const j of [start, end]) for (let y = -2; y <= 2; y++) cells.fill(1, j + y * cols - 2, j + y * cols + 3);
    const first = flood(cells, start), fixed = cells.slice(), cuts = [];
    if (first.dist[end] < 0) {
      const other = flood(cells, end);
      let a, b, best = Infinity;
      for (const i of first.queue) for (const j of other.queue) {
        const d = Math.abs(i % cols - j % cols) + Math.abs(Math.floor(i / cols) - Math.floor(j / cols));
        if (d < best) { best = d; a = i; b = j; }
      }
      while (a !== b) {
        a += a % cols !== b % cols ? Math.sign(b % cols - a % cols) : cols * Math.sign(b - a);
        if (!fixed[a]) cuts.push(a);
        fixed[a] = 1;
      }
    }
    const second = flood(fixed, start), path = [];
    for (let i = end; i !== -1; i = second.prev[i]) path.push(i);
    path.reverse();
    return { t: 0, turn, start, end, cuts, path, maps: [first, second] };
  }
  const rock = U.themes.castle.ground, reached = U.mix(C.info, C.bg, 0.55), lost = U.mix(C.bad, C.bg, 0.52);
  define('dungeon-generation', {
    h: 296, tip: 'Click to carve another cave',
    hint: 'The blue flood can move only up, down, left or right. The second map joins the entrance to the treasure and tests the route again.',
    params: [seed, range('walls', 'Initial walls (%)', 38, 56, 47), range('smooth', 'Smoothing passes', 1, 6, 4)],
    init: P => caves(P),
    update(s, dt, P, I) {
      s.t += dt;
      if (I.mouse.clicked || s.t > 6) Object.assign(s, caves(P, s.turn + 1));
    },
    draw(c, s, P, W, H) {
      const dist = s.path.length - 1, ok = s.maps[0].dist[s.end] >= 0;
      U.clear(c, H);
      U.pair(c, H, [
        { label: 'carve the cave', good: ok, verdict: ok ? `already connected · ${dist} steps` : 'treasure unreachable',
          caption: 'the flood stops at solid rock, leaving isolated pockets in pink' },
        { label: 'check and repair', good: true, verdict: `${s.cuts.length} walls dug · ${dist} steps to treasure`,
          caption: 'the yellow path is the shortest walk after the repair' },
      ], (ctx, w, top, bottom, i) => {
        const map = s.maps[i], at = j => [j % cols * 8 + 4, top + Math.floor(j / cols) * 8 + 4];
        ctx.fillStyle = rock[4]; ctx.fillRect(0, top, w, 240);
        const limit = Math.floor(s.t * dist / 1.75);
        map.floor.forEach((open, j) => {
          const [x, y] = at(j), d = map.dist[j];
          if (open) {
            ctx.fillStyle = d < 0 ? lost : d > limit ? rock[2] : d === limit ? C.info : reached;
            ctx.fillRect(x - 4, y - 4, 8, 8);
            if (U.hash(j, 1) < 0.13) { ctx.fillStyle = C.bg2; ctx.fillRect(x - 2, y, 3, 2); }
          } else if (map.floor[j + cols]) {
            ctx.fillStyle = rock[1]; ctx.fillRect(x - 4, y - 4, 8, 3);
            ctx.fillStyle = rock[3]; ctx.fillRect(x - 4, y - 1, 8, 5);
          }
        });
        const walk = i || ok ? U.clamp(Math.floor((s.t - 1.65) * dist / 2.5), 0, dist) : 0;
        if (i) for (const j of s.cuts) { const [x, y] = at(j); ctx.fillStyle = C.accent; ctx.fillRect(x - 4, y - 4, 8, 8); }
        if (i || ok) U.trail(ctx, s.path.slice(0, walk + 1).map(at), C.yellow);
        const [ex, ey] = at(s.end), [x, y] = at(s.path[walk]);
        if (walk > 2) U.prop(ctx, 'doorOpen', at(s.start)[0], at(s.start)[1] + 8, 22);
        U.glow(ctx, ex, ey, 34, ok || i ? C.yellow : C.bad, 0.7);
        U.prop(ctx, walk === dist ? 'chestOpen' : 'chest', ex, ey + 8, 20);
        U.hero(ctx, x - (walk === dist ? 16 : 0), y + 8, { h: 24, color: C.accent, run: walk > 0 && walk < dist ? s.t * 21 : null });
      });
    },
  });
})();
