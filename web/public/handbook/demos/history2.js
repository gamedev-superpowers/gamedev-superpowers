// Original scenes. All distances, palettes and timings below are demo choices.
(() => {
  const { define, U } = Demo;
  const { C, clamp } = U;
  const range = (k, label, min, max, v, step = 1) => ({ k, label, min, max, v, step });
  const toggle = (k, label, v) => ({ k, label, type: 'bool', v });
  function buffer(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const g = canvas.getContext('2d'), image = g.createImageData(w, h);
    return {
      pixels: new Uint32Array(image.data.buffer),
      upload() { g.putImageData(image, 0, 0); return canvas; },
      show(c, x, y, scale = 2) {
        this.upload();
        c.imageSmoothingEnabled = false;
        c.drawImage(canvas, x, y, w * scale, h * scale);
      },
    };
  }
  function line(c, x, y, u, v, color, width = 1) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.stroke();
  }
  const rgb = (r, g, b) => 0xff000000 | (b << 16) | (g << 8) | r;
  const colors = [C.bg, C.grid, C.line, C.mute, C.ink, C.info, C.teal, C.accent, C.bad,
    '#673c3a', '#a54f40', '#df8060', '#233145', '#36485c', '#516378', '#778ba0', C.yellow];
  const tables = Array.from({ length: 24 }, (_, i) => colors.map(hex => {
    const fade = 1 - i / 26;
    return rgb(...[1, 3, 5].map((start, k) => Math.floor(parseInt(hex.slice(start, start + 2), 16) * fade + (1 - fade) * [7, 9, 19][k])));
  }));
  // Pattern indices: enamel panels, fired brick and hazard trim. No external textures.
  function panel(u, v, style) {
    const x = Math.floor(u * 24) & 31, y = Math.floor(v * 24) & 31;
    if (y === 0 || x === 0) return 0;
    if (y < 4 || y > 28) return y === 1 || y === 29 ? 15 : 12;
    if (style === 1) {
      const edge = (x + (y & 8)) % 16;
      return !(y % 8) || !edge ? 9 : y % 8 === 1 || edge === 1 ? 11 : 10;
    }
    if (style === 2) return (x + y) & 8 ? 7 : 12;
    if (x < 5 || x > 27) return x === 1 || x === 27 ? 15 : 13;
    if (y < 10) return x < 8 || x > 24 ? 13 : y === 6 || y === 7 ? 4 : 5;
    if (x > 9 && x < 23 && y > 14 && y < 24) return y % 3 ? 12 : 15;
    return y === 10 || x === 5 ? 12 : 14;
  }

  // The relay station. A central staircase and two bypasses around its flanks.
  const rooms = [
    [0, 3, 5, 9, 0, 3.5, 0], [5, 4.5, 6, 7.5, .22, 2.4, 1],
    [6, 4.5, 7, 7.5, .44, 2.4, 1], [7, 4.5, 8, 7.5, .66, 2.4, 1],
    [8, 1, 14, 11, .88, 4.2, 0], [2, 0, 5, 3, .2, 2.5, 1],
    [5, 0, 8, 3, .54, 2.9, 0], [2, 9, 5, 12, .24, 2.4, 0],
    [5, 9, 8, 12, .56, 3.5, 1],
  ].map(([x, y, right, bottom, floor, ceil, style], id) => ({ lo: [x, y], hi: [right, bottom], floor, ceil, style, id }));
  const roomAt = (x, y) => rooms.find(r => x >= r.lo[0] && x < r.hi[0] && y >= r.lo[1] && y < r.hi[1]);

  // Split each edge at every adjoining sector. A null neighbor means solid wall.
  function edges(r) {
    const result = [];
    for (const axis of [0, 1]) for (const sign of [-1, 1]) {
      const along = 1 - axis, d = (sign > 0 ? r.hi : r.lo)[axis];
      const neighbors = rooms.filter(n => (sign > 0 ? n.lo : n.hi)[axis] === d);
      const cuts = new Set([r.lo[along], r.hi[along]]);
      for (const n of neighbors) for (const p of [n.lo, n.hi]) cuts.add(clamp(p[along], r.lo[along], r.hi[along]));
      const ends = [...cuts].sort((a, b) => a - b);
      for (let i = 1; i < ends.length; i++) {
        const a = ends[i - 1], b = ends[i];
        const next = neighbors.find(n => n.lo[along] <= a && n.hi[along] >= b);
        const point = u => axis ? [u, d] : [d, u];
        result.push({ r, axis, sign, d, next, a: point(a), b: point(b) });
      }
    }
    return result;
  }
  for (const r of rooms) r.segs = edges(r);

  // This floor plan admits separating cuts along existing edges. Each leaf is convex.
  function build(list) {
    if (list.length === 1) return { r: list[0] };
    let best;
    for (const axis of [0, 1]) for (const r of list) {
      const d = r.hi[axis], left = list.filter(t => t.hi[axis] <= d), right = list.filter(t => t.lo[axis] >= d);
      const score = Math.max(left.length, right.length);
      if (score < list.length && left.length + right.length === list.length && (!best || score < best.score))
        best = { axis, d, left, right, score };
    }
    return { axis: best.axis, d: best.d, children: [build(best.left), build(best.right)] };
  }
  // Lay the leaves out in map order. Light the path from the root to the current leaf.
  function diagram(c, tree, room) {
    let leaf = 0;
    function draw(node, y) {
      if (node.r) {
        const x = 427 + leaf++ * 23, active = node.r === room;
        U.circle(c, x, y, active ? 4.5 : 3, active ? C.accent : C.mute);
        return { x, active };
      }
      const pair = node.children.map(child => draw(child, y + 10));
      const x = (pair[0].x + pair[1].x) / 2, active = pair.some(child => child.active);
      for (const child of pair)
        line(c, x, y, child.x, y + 10, child.active ? C.accent : C.line, child.active ? 2 : 1);
      c.fillStyle = active ? C.accent : C.line;
      c.fillRect(x - 2, y - 2, 5, 5);
      return { x, active };
    }
    draw(tree, 36);
  }

  const W = 200, H = 140, F = 118;
  function project(tree, eye, dir) {
    const out = [];
    function view(p) {
      const x = p[0] - eye[0], y = p[1] - eye[1];
      return [y * dir[0] - x * dir[1], x * dir[0] + y * dir[1]];
    }
    function visit(node) {
      if (node.children) {
        const side = +(eye[node.axis] >= node.d);
        visit(node.children[side]); visit(node.children[1 - side]);
        return;
      }
      for (const seg of node.r.segs) {
        if ((seg.d - eye[seg.axis]) * seg.sign <= 0) continue;
        const a = view(seg.a), b = view(seg.b);
        if (Math.max(a[1], b[1]) <= 0) continue;
        // Behind-eye endpoints extend to an edge of the view.
        const x = (p, q) => p[1] <= 0 ? (p[0] * q[1] < q[0] * p[1] ? 0 : W)
          : clamp(Math.ceil(W / 2 + F * p[0] / p[1] - .5), 0, W);
        const l = x(a, b), h = x(b, a);
        if (l !== h) out.push({ ...seg, start: Math.min(l, h), end: Math.max(l, h) });
      }
    }
    visit(tree);
    return out;
  }
  // Subtract sealed half-open intervals from a half-open range, merging adjacent solids.
  function clip(solidsegs, start, end, solid) {
    let cursor = start;
    const gaps = [];
    for (const [a, b] of solidsegs) {
      if (a >= end) break;
      if (cursor < a) gaps.push([cursor, a]);
      cursor = Math.max(cursor, b);
    }
    if (cursor < end) gaps.push([cursor, end]);
    if (solid && gaps.length) {
      let i = 0;
      while (i < solidsegs.length && solidsegs[i][1] < start) i++;
      while (i < solidsegs.length && solidsegs[i][0] <= end) {
        const [a, b] = solidsegs.splice(i, 1)[0];
        start = Math.min(start, a); end = Math.max(end, b);
      }
      solidsegs.splice(i, 0, [start, end]);
    }
    return gaps;
  }
  function render(s, P) {
    const eye = [s.x, s.y], dir = [Math.cos(s.a), Math.sin(s.a)], z = roomAt(...eye).floor + 1.14;
    const segs = project(s.tree, eye, dir), count = P.step ? Math.min(segs.length, P.step) : segs.length;
    const solidsegs = [], top = new Int16Array(W), bottom = new Int16Array(W).fill(H);
    const planes = s.planes, pixels = s.frame.pixels;
    // Reuse the small coverage masks, clearing only the rows touched last frame.
    for (const plane of planes.values()) {
      for (const y of plane.used) plane.rows[y].fill(0);
      plane.used.clear();
    }
    pixels.fill(tables[0][0]);
    function mark(height, ceiling, x, a, b) {
      if (b <= a) return;
      const key = ceiling ? -height : height;
      if (!planes.has(key)) planes.set(key, { height, ceiling, rows: [], used: new Set() });
      const { rows, used } = planes.get(key);
      for (let y = a; y < b; y++) {
        (rows[y] ||= new Uint8Array(W))[x] = 1;
        used.add(y);
      }
    }
    const shade = (depth, bias = 0) => tables[P.fade ? Math.min(23, Math.floor(depth * 1.5) + bias) : bias];
    let skipped = 0;
    for (const seg of segs.slice(0, count)) {
      const { r, axis, d, next, start, end } = seg;
      const gaps = clip(solidsegs, start, end, !next);
      seg.visible = gaps.reduce((n, [a, b]) => n + b - a, 0);
      skipped += end - start - seg.visible;
      for (const [a, b] of gaps) for (let x = a; x < b; x++) {
        const k = (x + .5 - W / 2) / F;
        const depth = (d - eye[axis]) / (dir[axis] + (axis ? dir[0] : -dir[1]) * k);
        const u = eye[1 - axis] + depth * (dir[1 - axis] + (axis ? -dir[1] : dir[0]) * k);
        const screen = h => clamp(Math.ceil(H / 2 + (z - h) * F / depth - .5), top[x], bottom[x]);
        const hi = screen(r.ceil), lo = screen(r.floor), map = shade(depth, axis * 3);
        mark(r.ceil, true, x, top[x], hi); mark(r.floor, false, x, lo, bottom[x]);
        function wall(from, to, style) {
          for (let y = from; y < to; y++)
            pixels[y * W + x] = map[panel(u, (y + .5 - H / 2) * depth / F - z, style)];
        }
        if (!next) wall(hi, lo, r.style);
        else {
          const lintel = Math.max(hi, screen(next.ceil)), sill = Math.min(lo, screen(next.floor));
          wall(hi, lintel, r.style); wall(sill, lo, 2);
          top[x] = lintel; bottom[x] = sill;
        }
      }
    }
    // Each visplane can contain disjoint runs. Perspective depth is constant along a row.
    for (const { height, ceiling, rows, used } of planes.values()) for (const y of used) {
      const row = rows[y];
      const depth = (z - height) * F / (y + .5 - H / 2), map = shade(depth, ceiling ? 4 : 1);
      let x = 0;
      while (x < W) {
        while (x < W && !row[x]) x++;
        const k = (x + .5 - W / 2) / F;
        let u = eye[0] + depth * (dir[0] - dir[1] * k), v = eye[1] + depth * (dir[1] + dir[0] * k);
        for (; row[x]; x++, u -= dir[1] * depth / F, v += dir[0] * depth / F) {
          const i = Math.floor(u * 16) & 31, j = Math.floor(v * 16) & 31;
          const texel = ceiling ? (i > 12 && i < 19 && j > 5 && j < 26 ? 5 : i && j ? 13 : 12)
            : !i || !j ? 12 : i === 1 || j === 1 ? 15 : (i ^ j) & 16 ? 14 : 13;
          pixels[y * W + x] = map[texel];
        }
      }
    }
    return { segs, count, skipped, solidsegs };
  }
  const TOUR = 7; // seconds of walking between two slow frames
  define('doom-renderer', {
    h: 320,
    // At most 32 segs face the eye in this plan, before clipping to the field of view.
    params: [range('step', 'Walls drawn (0 = all)', 0, 32, 0), toggle('fade', 'Distance colormap', true)],
    play: { controls: 'WASD or arrows · hold a side to turn', tap: 'steer' },
    hint: 'Watch the frame being built: the nearest wall comes first, and the green line under the picture grows as columns close. A wall behind closed columns is skipped. To do it yourself, set the limit to 1 and raise it one by one. Red shows the current wall on the map and its way through the tree. Set the limit back to 0 to walk.',
    init: () => ({ tree: build(rooms), planes: new Map(), frame: buffer(W, H), x: 1.3, y: 6, a: 0, t: 0, built: 0, rest: 0 }),
    update(s, dt, P, I) {
      if (!I.auto || P.step) { s.built = 0; s.rest = TOUR; }
      if (I.auto) {
        if (P.step) return;
        // Left alone, the view stands still while the frame is built wall by wall. Then the walk goes on for a while.
        if (s.rest <= 0) { s.built += dt * 3.5; if (s.built > (s.total || 21) + 4) { s.built = 0; s.rest = TOUR; } return; }
        s.rest -= dt;
        s.t += dt;
        s.x = 6.6 - 5.3 * Math.cos(s.t * .46); s.y = 6 + .42 * Math.sin(s.t * .78);
        s.a = Math.PI * (1 + Math.tanh(-5 * Math.sin(s.t * .46 + .32))) / 2 + .22 * Math.cos(s.t);
        return;
      }
      const key = code => +I.keys.has(code);
      s.a += 1.95 * dt * (key('ArrowRight') - key('ArrowLeft'));
      const forward = key('KeyW') + key('ArrowUp') - key('KeyS') - key('ArrowDown'), side = key('KeyD') - key('KeyA');
      const dx = Math.cos(s.a), dy = Math.sin(s.a);
      const free = (x, y) => [-.3, .3].every(a => [-.3, .3].every(b => roomAt(x + a, y + b)));
      const x = s.x + (forward * dx - side * dy) * dt * 2.5, y = s.y + (forward * dy + side * dx) * dt * 2.5;
      if (free(x, s.y)) s.x = x;
      if (free(s.x, y)) s.y = y;
    },
    draw(c, s, P, w, h) {
      const slow = s.built > 0, { segs, count, skipped, solidsegs } = render(s, slow ? { ...P, step: 1 + Math.floor(s.built) } : P);
      s.total = segs.length;
      const index = P.step || slow ? count - 1 : Math.floor(s.t * 2) % count, focus = segs[index];
      U.clear(c, h);
      const kind = !focus.visible ? 'hidden' : focus.next ? 'opening' : 'solid';
      U.lanes(c, h, [{ label: `wall ${index + 1} of ${segs.length}, ${kind === 'hidden' ? 'hidden: skipped' : kind === 'opening' ? 'an opening' : 'solid'}`, good: null,
        caption: slow ? 'The walls are drawn from near to far. The green line marks the columns that are closed: nothing behind them is drawn.' : 'The tree finds this order again from every new place. Red follows one branch to a room and a wall, and the bar above the view shows how wide that wall is on the screen.',
        verdict: `${skipped} hidden columns skipped`, verdictGood: true }], () => {
        s.frame.show(c, 0, 28);
        c.fillStyle = C.accent;
        c.fillRect(focus.start * 2, 28, (focus.end - focus.start) * 2, 3);
        diagram(c, s.tree, focus.r);
        c.fillStyle = C.good;
        for (const [a, b] of solidsegs) c.fillRect(a * 2, 304, (b - a) * 2, 4);
        c.save(); c.translate(415, 108); c.scale(15, 15);
        for (const r of rooms) {
          const [x, y] = r.lo;
          c.fillStyle = focus.r === r ? C.accent + '60' : C.grid;
          c.fillRect(x, y, r.hi[0] - x, r.hi[1] - y);
          for (const wall of r.segs) line(c, ...wall.a, ...wall.b, wall.next ? C.line : C.ink, wall.next ? .06 : .14);
        }
        c.fillStyle = C.info + '38'; c.beginPath(); c.moveTo(s.x, s.y);
        c.arc(s.x, s.y, 3.2, s.a - Math.atan(100 / F), s.a + Math.atan(100 / F)); c.fill();
        line(c, ...focus.a, ...focus.b, C.accent, .28);
        U.circle(c, s.x, s.y, .26, C.info);
        line(c, s.x, s.y, s.x + Math.cos(s.a), s.y + Math.sin(s.a), C.info, .15);
        c.restore();
      });
    },
  });


  // An orbit experiment, with a straight reference flight launched alongside the probe.
  define('spacewar-gravity', {
    h: 320, fidelity: 'model',
    modelNote: 'Two test particles use a modern fixed-step integrator. The PDP-1 game had its own arithmetic, controls and collision rules.',
    params: [range('offset', 'Launch height above star', 10, 110, 72), range('speed', 'Launch speed', 95, 200, 140), toggle('both', 'Pull on the gold shot too', false)],
    tip: 'Tap above or below the star to launch from that height', tracks: ['Cyan probe', 'Gold shot'],
    hint: 'The probe and the gold shot begin side by side. Aim close enough to bend the probe into the star, then skim past. Enable gravity for both and compare the work before either object hits the star.',
    init: () => ({ t: 0, count: 0 }),
    update(s, dt, P, I) {
      const settings = [P.offset, P.speed, P.both].join();
      if (s.slider !== P.offset) { s.slider = P.offset; s.offset = P.offset; }
      if (I.mouse.clicked) s.offset = clamp(168 - I.mouse.y, -110, 110);
      if (s.settings !== settings || I.mouse.clicked || s.t > 5) {
        s.settings = settings; s.count = 0; s.t = 0; s.acc = 0;
        s.bodies = [true, P.both].map((pull, i) => I.held?.has(i) && s.bodies ? s.bodies[i] : ({
          x: 48, y: 168 - s.offset + i * 6, vx: P.speed, vy: 0, pull, path: [],
        }));
      }
      const step = 1 / 120;
      s.acc += dt;
      while (s.acc >= step) {
        s.acc -= step; s.t += step;
        for (const [i, b] of s.bodies.entries()) {
          if (b.hit || I.held?.has(i)) continue;
          if (b.pull) {
            const x = 320 - b.x, y = 168 - b.y, d = Math.hypot(x, y);
            if (d < 21) { b.hit = true; continue; }
            const weight = 480000 * step / (d * d * d);
            b.vx += x * weight; b.vy += y * weight; s.count++;
          }
          b.x += b.vx * step; b.y += b.vy * step; b.path.push([b.x, b.y]);
        }
      }
    },
    draw(c, s, P, w, h) {
      U.clear(c, h);
      U.lanes(c, h, [{ label: P.both ? 'Gravity on both paths' : 'Gravity on the cyan probe', verdict: `${s.count} force evaluations`, good: null }], () => {
        U.world(c, 0, 28, w, h - 40, { theme: 'space', line: h, sun: false, seed: 7 });
        U.glow(c, 320, 168, 68, C.accent, .52);
        U.circle(c, 320, 168, 21, C.accent); U.circle(c, 320, 168, 16, C.ink);
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5 + s.t * .3, r = 31 + 4 * Math.sin(i + s.t * 6);
          line(c, 320 + 24 * Math.cos(a), 168 + 24 * Math.sin(a), 320 + r * Math.cos(a), 168 + r * Math.sin(a), C.yellow, 2);
        }
        s.bodies.forEach((b, i) => {
          const color = i ? C.yellow : C.info;
          c.strokeStyle = color; c.lineWidth = i ? 1.5 : 2.5; c.beginPath();
          b.path.forEach(([x, y]) => c.lineTo(x, y)); c.stroke();
          U.glow(c, b.x, b.y, 16, color, .7); U.circle(c, b.x, b.y, i ? 3 : 5, color);
          if (!i && !b.hit) U.arrow(c, b.x, b.y, b.x + b.vx * .22, b.y + b.vy * .22, C.info);
        });
      });
    },
  });


  // A single transformed background, sampled left-to-right with a different step per row.
  define('mode-7', {
    h: 320, fidelity: 'model', modelNote: 'Samples a flat road with floating-point row transforms. The SNES used fixed-point registers and timed transfers.',
    params: [toggle('rows', 'Vary scale by line', true), range('height', 'Camera height', 8, 48, 22)],
    tip: 'Drag sideways to steer the view',
    hint: 'Turn off the line changes. One transform rotates the whole map. Turn them on and distant rows sample much farther across the same map.',
    init: () => ({ t: 0, road: buffer(320, 103), steer: 0 }),
    update(s, dt, P, I) {
      s.t += dt;
      s.steer = I.mouse.inside ? (I.mouse.x - 320) / 600 : .14 * Math.cos(s.t * .93);
    },
    draw(c, s, P, w, h) {
      const distance = s.t * 48, cos = Math.cos(s.steer), sin = Math.sin(s.steer);
      const bend = v => 28 * Math.sin(v / 67);
      const map = s.road.pixels, pal = tables[0];
      for (let y = 0; y < 103; y++) {
        const step = P.rows ? P.height / (y + 6) : P.height / 70;
        const forward = P.rows ? step * 138 : step * (204 - y);
        let u = bend(distance) + sin * forward - 160 * cos * step, v = distance + cos * forward + 160 * sin * step;
        for (let x = 0; x < 320; x++, u += step * cos, v -= step * sin) {
          const a = Math.abs(u - bend(v)), stripe = Math.floor(v / 5) & 1;
          const grass = (Math.floor(u / 11) ^ Math.floor(v / 11)) & 1;
          const color = a > 23 ? (grass ? 6 : 2) : a > 20 ? (stripe ? 4 : 8) : a > 19 ? 0 :
            a > 18 || (a < .5 && stripe) ? 4 : v % 100 < 3 ? ((Math.floor(a) ^ Math.floor(v)) & 1 ? 4 : 0) : 13;
          map[y * 320 + x] = pal[color];
        }
      }
      U.clear(c, h);
      U.lanes(c, h, [{ label: 'Mode 7 · one road map', verdict: P.rows ? 'scale changes at every row' : 'one scale across the screen', good: P.rows }], () => {
        U.world(c, 0, 28, w, 85, { theme: 'dusk', line: 82, camera: s.steer * 400 });
        s.road.show(c, 0, 102);
        c.fillStyle = C.bg; c.fillRect(278, 253, 84, 22);
        c.fillStyle = C.bad; c.fillRect(285, 241, 70, 25); c.fillRect(300, 228, 40, 15);
        c.fillStyle = C.blue; c.fillRect(303, 232, 34, 10);
        c.fillStyle = C.yellow; for (const x of [288, 339]) c.fillRect(x, 250, 13, 6);
        c.fillStyle = C.line; c.fillRect(305, 250, 30, 11);
      });
    },
  });

  // Propagate an angular interval through a chain of convex sectors.
  define('build-portals', {
    h: 306, fidelity: 'model',
    modelNote: 'A plan view clips a cone through a chain of doors. Build also ordered wall groups and clipped individual screen columns in height.',
    params: [range('gap', 'Door width', 0, 154, 56), range('offset', 'Middle door offset', -54, 54, 36), toggle('clip', 'Intersect windows', true)],
    tip: 'Drag the eye up and down',
    hint: 'Move until the last room appears through all three openings. Disable intersection to see the cost of following every open link. Red marks the walls that block the view.',
    init: () => ({ t: 0, y: 150 }),
    update(s, dt, P, I) {
      s.t += dt; s.y = I.mouse.inside ? clamp(I.mouse.y, 58, 260) : 155 + 94 * Math.sin(s.t * 1.3);
    },
    draw(c, s, P, w, h) {
      const eye = 58, left = 16, size = 152;
      let lo = -1.45, hi = 1.45;
      const sectors = [];
      for (let i = 0; i < 4; i++) {
        const x = left + size * i, center = 155 + (i === 1 ? P.offset : 0);
        const a = Math.max(50, center - P.gap / 2), b = Math.min(266, center + P.gap / 2);
        sectors.push({ x, a, b, lo, hi });
        lo = Math.max(lo, (a - s.y) / (x + size - eye)); hi = Math.min(hi, (b - s.y) / (x + size - eye));
      }
      const visits = sectors.filter((v, i) => !i || (P.clip ? v.lo < v.hi : P.gap > 0)).length;
      U.clear(c, h);
      U.lanes(c, h, [{ label: 'Build · linked sectors', good: P.clip, verdict: `${visits} of 4 rooms submitted` }], () => {
        c.save(); c.beginPath(); c.rect(left, 50, size * 4, 216); c.clip();
        for (const [i, r] of sectors.entries()) {
          c.fillStyle = i < visits ? C.grid : C.bg2;
          c.fillRect(r.x, 50, size, 216);
          c.fillStyle = C.line;
          for (let x = r.x; x < r.x + size; x += 19)
            for (let y = 50; y < 266; y += 18) c.fillRect(x, y, 1, 1);
          if (i >= visits) continue;
          const x = Math.max(eye, r.x), end = r.x + size;
          c.fillStyle = C.info + '52'; c.beginPath();
          const point = (u, slope) => c.lineTo(u, s.y + (u - eye) * slope);
          if (P.clip) {
            point(x, r.lo); point(end, r.lo); point(end, r.hi); point(x, r.hi); c.fill();
          } else c.fillRect(x, 50, end - x, 216);
          if (P.clip) for (const slope of [r.lo, r.hi])
            line(c, x, s.y + (x - eye) * slope, end, s.y + (end - eye) * slope, C.info, 2);
        }
        c.restore(); c.lineWidth = 5; c.strokeStyle = C.mute; c.strokeRect(left, 50, size * 4, 216);
        for (const r of sectors.slice(0, -1)) {
          const x = r.x + size;
          line(c, x, 48, x, r.a, C.accent, 7); line(c, x, r.b, x, 268, C.accent, 7);
        }
        U.circle(c, eye, s.y, 8, C.ink); U.circle(c, eye + 3, s.y, 4, C.teal);
      });
    },
  });

  // Project a tilted tiled platform. The same two triangles feed both interpolators.
  function platform(frame, turn, correct, tiles, snap) {
    const size = 160, pixels = frame.pixels;
    pixels.fill(0);
    function vertex(u, v) {
      const z = 1.5 + 5 * v + turn * (u - .5), q = 1 / z;
      const round = x => snap ? Math.round(x) : x;
      return [round(80 + (u - .5) * 230 * q + turn * 18), round(9 + 134 * q), q, u, v];
    }
    function triangle(a, b, d) {
      const cross = (i, j, x, y) => (j[0] - i[0]) * (y - i[1]) - (j[1] - i[1]) * (x - i[0]);
      const area = cross(a, b, ...d);
      if (!area) return;
      const start = axis => Math.max(0, Math.floor(Math.min(a[axis], b[axis], d[axis])));
      const end = axis => Math.ceil(Math.max(a[axis], b[axis], d[axis]));
      const xmax = Math.min(size, end(0)), ymax = Math.min(114, end(1)), xmin = start(0);
      for (let y = start(1); y < ymax; y++) for (let x = xmin; x < xmax; x++) {
        let i = cross(b, d, x + .5, y + .5) / area, j = cross(d, a, x + .5, y + .5) / area, k = 1 - i - j;
        if (Math.min(i, j, k) < -1e-7) continue;
        if (correct) { i *= a[2]; j *= b[2]; k *= d[2]; }
        const uv = n => (i * a[n] + j * b[n] + k * d[n]) / (i + j + k);
        const u = uv(3), v = uv(4);
        const edge = u < .055 || u > .945 || v < .035 || v > .965;
        const ink = edge ? 7 : Math.abs(u - .5) < .014 ? 4 : (Math.floor(u * 8) ^ Math.floor(v * 12)) & 1 ? 6 : 12;
        pixels[y * size + x] = tables[0][ink];
      }
    }
    for (let x = 0; x < tiles; x++) for (let y = 0; y < tiles; y++) {
      const a = vertex(x / tiles, y / tiles), b = vertex((x + 1) / tiles, y / tiles);
      const d = vertex(x / tiles, (y + 1) / tiles), e = vertex((x + 1) / tiles, (y + 1) / tiles);
      triangle(a, b, e); triangle(a, e, d);
    }
  }
  // Two crossing panels under orthographic projection. Both paths use the same
  // fragments, so a wrong color can only come from visibility, not UVs or rounding.
  function panels(s, divisions) {
    const sorted = s.frame.pixels, tested = s.reference.pixels;
    sorted.fill(0); tested.fill(0); s.depth.fill(Infinity);
    const buckets = Array.from({ length: 32 }, () => []);
    const depth = (x, sign) => 128 + sign * (x - 80 - 28 * s.turn);
    for (const sign of [-1, 1]) for (let i = 0; i < divisions; i++) {
      const x0 = 16 + Math.round(i * 128 / divisions), x1 = 16 + Math.round((i + 1) * 128 / divisions);
      const average = (depth(x0, sign) + depth(x1, sign)) / 2;
      buckets[Math.floor(average / 8)].push({ x0, x1, sign });
    }
    for (const bucket of buckets.reverse()) for (const { x0, x1, sign } of bucket) {
      for (let x = x0; x < x1; x++) {
        const z = depth(x + .5, sign), top = Math.round(36 + sign * (x - 80) * .36);
        for (let v = 0; v < 42; v++) {
          const at = (v + top) * 160 + x;
          const trim = v < 3 || v >= 39 || x < 19 || x >= 141;
          const shade = trim ? 0 : (x + v) & 8 ? 5 : 9;
          const color = tables[shade][sign < 0 ? 5 : 7];
          sorted[at] = color;
          if (z <= s.depth[at]) { tested[at] = color; s.depth[at] = z; }
        }
      }
    }
    let wrong = 0;
    for (let i = 0; i < sorted.length; i++) if (sorted[i] !== tested[i]) wrong++;
    return wrong;
  }
  define('playstation-polygons', {
    h: 284,
    params: [{ k: 'mode', label: 'Experiment', type: 'select', options: ['Texture warp', 'Crossing panels'], v: 'Texture warp' },
      range('tiles', 'Divisions per edge', 1, 10, 1), toggle('snap', 'Round left vertices', true)],
    visible: (p, P) => p.k !== 'snap' || P.mode === 'Texture warp',
    tip: 'Move sideways to change the depth',
    hint: 'Watch the checks cross the diagonal. Split the left surface into smaller triangles, then move slowly with rounding on and off. The right side always uses the original two triangles.',
    help(P) {
      return P.mode === 'Crossing panels'
        ? 'Left draws panels from distant buckets to near ones. Right tests depth at each pixel. Move sideways to slide the intersection and compare the errors as you divide each panel into strips.'
        : this.hint;
    },
    init: () => ({ t: 0, frame: buffer(160, 114), reference: buffer(160, 114), depth: new Float64Array(160 * 114) }),
    update(s, dt, P, I) { s.t += dt; s.turn = I.mouse.inside ? (I.mouse.x - 320) / 300 : Math.sin(s.t * 1.3); },
    draw(c, s, P, w, h) {
      U.clear(c, h);
      const crossing = P.mode === 'Crossing panels', wrong = crossing && panels(s, P.tiles);
      U.pair(c, h, crossing ? [
        { label: 'Ordering table', verdict: `${2 * P.tiles} strips · ${wrong} wrong pixels`, good: !wrong },
        { label: 'Per-pixel depth', verdict: 'Nearest surface at each pixel', good: true },
      ] : [
        { label: 'PlayStation · affine', verdict: `${2 * P.tiles ** 2} triangles · ${P.snap ? 'integer' : 'subpixel'} vertices`, good: false },
        { label: 'Perspective correct', verdict: '2 triangles · subpixel vertices', good: true },
      ], (c, width, top, bottom, i) => {
        U.world(c, 0, top, width, bottom - top, { theme: 'space', line: bottom, sun: false });
        if (!crossing) platform(s.frame, s.turn, i === 1, i ? 1 : P.tiles, !i && P.snap);
        (crossing && i ? s.reference : s.frame).show(c, 0, top);
      });
    },
  });

  // A wall divided into independently cached surfaces with coarse light samples.
  const lampRadius = 36;
  function relight(patch, tile, lamp, mip) {
    const stride = 1 << mip, size = 48 / stride;
    // Four samples span three intervals. Adjacent patches share their boundary values.
    const samples = Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (_, j) => {
      const d = Math.hypot(16 * i - lamp, 16 * j - 15);
      return .18 + .82 * Math.max(0, 1 - d / lampRadius);
    }));
    for (let y = 0; y < 48; y += stride) for (let x = 0; x < 48; x += stride) {
      const i = x >> 4, j = y >> 4, u = x % 16 / 16, v = y % 16 / 16;
      const row = k => U.lerp(samples[i][k], samples[i + 1][k], u);
      const light = U.lerp(row(j), row(j + 1), v);
      const edge = (x + ((y >> 3) % 2) * 8) % 16;
      const brick = !edge || !(y % 8) ? 0 : edge === stride || y % 8 === stride ? 4 : tile % 2 ? 7 : 5;
      const shade = Math.round(23 * (1 - light * (.84 + U.hash(x, y) * .16)));
      patch.pixels[(y * size + x) / stride] = tables[shade][brick];
    }
    return patch.upload();
  }
  define('quake-surface-cache', {
    h: 312, fidelity: 'model',
    modelNote: 'Builds and reuses lit wall patches. A short strip of rooms with preset visibility stands in for a compiled 3D level and its PVS.',
    params: [toggle('reuse', 'Reuse lit surfaces', true), toggle('move', 'Moving light', true), range('room', 'Camera room', 1, 5, 2), toggle('coarse', 'Half-size mip', false)],
    tip: 'Point at a wall to move the light',
    hint: 'The lower strip shows all five surfaces. Gray ones are outside the selected room’s candidate set. A surface flashes red when it is rebuilt and turns green when it is reused. Stop the light and try the smaller mip. Switch back to reuse the first copy. Turn caching off to rebuild every frame.',
    init: () => ({ t: 0, cache: [[], []], marks: [], light: 1 }),
    update(s, dt, P, I) {
      s.t += dt;
      if (I.mouse.inside) s.light = clamp(I.mouse.x / 128 - .5, 0, 4);
      else if (P.move) s.light = 2 - 2 * Math.cos(s.t * 1.48);
    },
    draw(c, s, P, w, h) {
      const visible = [[0, 1], [0, 1, 2], [1, 2, 3], [2, 3, 4], [3, 4]][P.room - 1];
      const mip = +P.coarse, size = 48 >> mip, cache = s.cache[mip];
      let builds = 0;
      for (const i of visible) {
        const offset = Math.round((s.light + .5 - i) * 48);
        // Outside the lamp radius the baked patch has just one key, even as the lamp moves.
        const lamp = offset <= -lampRadius || offset >= 48 + lampRadius ? Infinity : offset;
        const patch = cache[i] ||= buffer(size, size);
        if (P.reuse && patch.lamp === lamp) continue;
        patch.image = relight(patch, i, lamp, mip);
        patch.lamp = lamp;
        s.marks[i] = s.t;
        builds++;
      }
      U.clear(c, h);
      U.lanes(c, h, [{ label: `Quake · ${visible.length} walls at ${size} × ${size}`, verdict: `${builds} rebuilt · ${visible.length - builds} reused this frame`, good: P.reuse }], () => {
        c.imageSmoothingEnabled = false;
        for (let i = 0; i < 5; i++) {
          const x = i * 128;
          c.fillStyle = C.grid; c.fillRect(x + 1, 55, 126, 128);
          if (visible.includes(i)) {
            c.drawImage(cache[i].image, x, 55, 128, 128);
            c.fillStyle = s.t - s.marks[i] < .12 ? C.accent : C.good;
            c.fillRect(x + 1, 184, 126, 5);
          }
          c.fillStyle = visible.includes(i) ? C.line : C.grid;
          c.fillRect(x + 3, 218, 122, 63);
          if (visible.includes(i)) {
            c.drawImage(cache[i].image, x + 3, 218, 122, 14);
            c.fillStyle = C.bg;
            if (i > 0) c.fillRect(x - 4, 244, 8, 15);
          }
        }
        U.glow(c, 64 + 128 * s.light, 95, 28, C.yellow, 1);
        U.circle(c, 64 + 128 * s.light, 95, 6, C.ink);
        const camera = (P.room - .5) * 128;
        U.circle(c, camera, 258, 7, C.info);
        U.arrow(c, camera, 254, camera, 234, C.info);
      });
    },
  });
})();
