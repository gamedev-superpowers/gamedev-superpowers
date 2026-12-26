// needs: glow
// Designing puzzles: three small rooms, and above each one its whole space of positions. A solver walks every move the
// rules allow, each position becomes a star and each move a line, so a good room, a noisy room and a room with a way
// around its idea have different skies. Room 1 teaches the plate, room 2 the wells, and room 3 only combines them.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, H = 530, VIEW = 500, SKY = 232; // the camera is set for VIEW, the rest is more cloud below
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- rules
  // . floor   T tree   @ start   o block   x extra block   p plate   D gate, open while the plate is covered   * exit
  // a b the two wells   g a glass wall on a bridge
  const ROOMS = [
    { name: 'The plate', idea: 'A block on the plate opens the gate', sentence: 'walk around the tree and push the block onto the plate', map: ['.T..  ', '....  ', '..@.D*', '.o.p  '] },
    { name: 'The wells', idea: 'Wells keep your direction', sentence: 'enter the well moving down, because the other end only has floor below it', map: ['... b.T', 'a.. ..*', '... ...', '.@T .T.'] },
    { name: 'Both together', idea: 'Both ideas, and nothing new', sentence: 'send the block up the well onto the plate, follow it, and push it back', map: [' .a ..D*', '... ..  ', 'x.og.p  ', '@.. .b  '] },
  ];
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const KEYS = [['ArrowRight', 'KeyD'], ['ArrowDown', 'KeyS'], ['ArrowLeft', 'KeyA'], ['ArrowUp', 'KeyW']];

  function build(map, { glass, extra }) {
    const w = map[0].length, h = map.length, kind = [], room = { w, h, kind, wells: [], plate: -1, exit: 0, start: 0, blocks: [] };
    map.join('').split('').forEach((c, k) => {
      kind[k] = c === 'g' ? (glass ? 'g' : '=') : '@ox'.includes(c) ? '.' : c;
      if (c === 'a') room.wells[0] = k; else if (c === 'b') room.wells[1] = k; else if (c === 'p') room.plate = k; else if (c === '*') room.exit = k;
      else if (c === '@') room.start = k; else if (c === 'o' || (c === 'x' && extra)) room.blocks.push(k);
    });
    return room;
  }
  // Where something that leaves cell `from` lands. A well sends it one cell past the other well, in the same direction.
  function land(room, from, dir) {
    const next = (k) => { const x = k % room.w + DIRS[dir][0], y = Math.floor(k / room.w) + DIRS[dir][1]; return x < 0 || y < 0 || x >= room.w || y >= room.h ? -1 : y * room.w + x; };
    let at = next(from); const via = room.wells.indexOf(at);
    if (via >= 0) at = next(room.wells[1 - via]);
    return { at, via, free: at >= 0 && !' Tgab'.includes(room.kind[at]) };
  }
  function move(room, state, dir) {
    const me = land(room, state.at, dir);
    if (!me.free || (room.kind[me.at] === 'D' && !state.blocks.includes(room.plate))) return null;
    const which = state.blocks.indexOf(me.at);
    if (which < 0) return { at: me.at, blocks: state.blocks, me };
    const it = land(room, me.at, dir);
    if (!it.free || state.blocks.includes(it.at) || 'D*'.includes(room.kind[it.at])) return null;
    return { at: me.at, blocks: state.blocks.map((b, k) => (k === which ? it.at : b)).sort((a, b) => a - b), me, it, pushed: me.at };
  }

  // Every position the rules can reach, breadth first, and how far each is from the exit.
  function solve(room) {
    const states = [{ at: room.start, blocks: [...room.blocks].sort((a, b) => a - b) }], name = (s) => `${s.at}:${s.blocks}`, seen = new Map([[name(states[0]), 0]]);
    const depth = [0], next = [], edges = [], back = [[]];
    for (let i = 0; i < states.length; i++) {
      next.push([-1, -1, -1, -1]);
      if (states[i].at === room.exit) continue;
      for (let dir = 0; dir < 4; dir++) {
        const s = move(room, states[i], dir);
        if (!s) continue;
        let j = seen.get(name(s));
        if (j === undefined) { j = states.length; seen.set(name(s), j); states.push({ at: s.at, blocks: s.blocks }); depth.push(depth[i] + 1); back.push([]); }
        next[i][dir] = j; edges.push([i, j]); back[j].push([i, dir, s.it?.via >= 0, s.pushed >= 0]);
      }
    }
    const far = (skipTrick) => {
      const left = states.map((s) => (s.at === room.exit ? 0 : -1)), queue = states.flatMap((s, i) => (s.at === room.exit ? [i] : []));
      for (let k = 0; k < queue.length; k++) for (const [i, , trick] of back[queue[k]]) if (left[i] < 0 && !(skipTrick && trick)) { left[i] = left[queue[k]] + 1; queue.push(i); }
      return left;
    };
    const left = far(false), plain = room.wells.length && room.blocks.length ? far(true) : left;
    return { room, states, depth, next, edges, back, left, around: plain[0], plain, moves: left[0], dead: left.filter((v) => v < 0).length, deepest: Math.max(...depth), farthest: Math.max(...left) };
  }
  // The moves of a shortest way out. `left` says how many are still needed from each position.
  function route(graph, from, left = graph.left) {
    const dirs = [], ids = [from];
    while (left[from] > 0) { const dir = graph.next[from].findIndex((j) => j >= 0 && left[j] === left[from] - 1 && (left !== graph.plain || graph.back[j].some(([i, d, trick]) => i === from && graph.next[from][d] === j && !trick))); if (dir < 0) break; dirs.push(dir); from = graph.next[from][dir]; ids.push(from); }
    return { dirs, ids };
  }

  // A place for each star: distances on the picture should match numbers of moves. First from a few pivots, then by nudging.
  function chart(graph) {
    const n = graph.states.length, near = Array.from({ length: n }, () => []), random = U.rng(n * 31 + 7);
    graph.edges.forEach(([a, b]) => { near[a].push(b); near[b].push(a); });
    const steps = (from) => { const d = new Float32Array(n).fill(-1), queue = [from]; d[from] = 0; for (let k = 0; k < queue.length; k++) for (const j of near[queue[k]]) if (d[j] < 0) { d[j] = d[queue[k]] + 1; queue.push(j); } return d; };
    const count = Math.min(n, 26), pivots = [], close = new Float32Array(n).fill(1e9);
    for (let k = 0, at = 0; k < count; k++) { const d = steps(at); pivots.push([at, d]); let best = -1; for (let i = 0; i < n; i++) { close[i] = Math.min(close[i], d[i]); if (close[i] > best) { best = close[i]; at = i; } } }
    const centered = pivots.map(([, d]) => { const sq = d.map((v) => v * v), mean = sq.reduce((a, b) => a + b) / n; return sq.map((v) => mean - v); });
    for (let i = 0; i < n; i++) { const mean = centered.reduce((a, c) => a + c[i], 0) / count; centered.forEach((c) => { c[i] -= mean; }); }
    const pos = Array.from({ length: n }, () => [0, 0, 0]), found = [];
    for (let axis = 0; axis < 3; axis++) {
      let v = Array.from({ length: count }, () => random() - 0.5), size = 1;
      for (let round = 0; round < 40; round++) {
        for (const q of found) { const d = v.reduce((a, x, k) => a + x * q[k], 0); v = v.map((x, k) => x - d * q[k]); }
        const u = new Float32Array(n); centered.forEach((c, k) => { for (let i = 0; i < n; i++) u[i] += c[i] * v[k]; });
        v = centered.map((c) => { let sum = 0; for (let i = 0; i < n; i++) sum += c[i] * u[i]; return sum; });
        size = Math.hypot(...v) || 1; v = v.map((x) => x / size);
      }
      found.push(v); const scale = 0.7 / Math.sqrt(Math.sqrt(size) || 1);
      for (let i = 0; i < n; i++) pos[i][axis] = centered.reduce((a, c, k) => a + c[i] * v[k], 0) * scale + (random() - 0.5) * 0.3;
    }
    const pull = (a, b, want, much) => { const d = pos[a].map((x, k) => pos[b][k] - x), len = Math.hypot(...d) || 1e-3, by = (len - want) / len * much; for (let k = 0; k < 3; k++) { pos[a][k] += d[k] * by; pos[b][k] -= d[k] * by; } };
    for (let round = 0; round < 60; round++) {
      const cool = 1 - round / 60;
      for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const [p, d] = pivots[Math.floor(random() * count)]; if (p !== i) pull(i, p, d[i], Math.min(0.5, 1.6 / (d[i] * d[i])) * (0.15 + 0.85 * cool)); }
      for (const [a, b] of graph.edges) pull(a, b, 1, 0.24);
    }
    const middle = [0, 1, 2].map((k) => (Math.min(...pos.map((p) => p[k])) + Math.max(...pos.map((p) => p[k]))) / 2), reach = [0, 1, 2].map((k) => Math.max(...pos.map((p) => Math.abs(p[k] - middle[k]))) || 1);
    // the longest side lies across the sky, stretched, because the sky is wide
    const order = [0, 1, 2].sort((a, b) => reach[b] - reach[a]), wide = [3.9 / reach[order[0]], 1.3 / reach[order[1]]], tall = Math.min(wide[1], 0.6), flip = pos[0][order[0]] > middle[order[0]] ? -1 : 1, scale = [Math.min(wide[0], tall * 1.75) * flip, tall, tall];
    return pos.map((p) => order.map((k, i) => (p[k] - middle[k]) * scale[i]));
  }

  const cache = new Map();
  function open(index, glass, extra) {
    const key = `${index}${glass}${extra}`;
    if (!cache.has(key)) { const graph = solve(build(ROOMS[index].map, { glass, extra })); graph.stars = chart(graph); graph.index = index; graph.glass = glass; graph.extra = extra; cache.set(key, graph); }
    return cache.get(key);
  }

  // ---------------------------------------------------------------- camera, shared by the picture and the pointer
  const LENS = 31, EYE = [0, 9.9, 9.5], LOOK = [0, 0, -2.15];
  const axis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), fwd = f.map((v) => v / len), right = [1, 0, 0], up = [0, -fwd[2], fwd[1]]; return { fwd, right, up: up[1] < 0 ? up.map((v) => -v) : up, zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  const project = (p) => { const d = p.map((v, k) => v - EYE[k]), dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], k = axis.zoom * VIEW / 2 / dot(axis.fwd); return [W / 2 + dot(axis.right) * k, VIEW / 2 - dot(axis.up) * k]; };
  const FAR = 14.5, HIGH = 1.78;
  // The sky chart stands square to the camera and turns round its own upright axis.
  function skyPoint([x, y, z], turn, tilt = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), X = c * x + s * z, Z = c * z - s * x, Y = y * Math.cos(tilt) - Z * Math.sin(tilt), D = FAR - (Z * Math.cos(tilt) + y * Math.sin(tilt));
    return EYE.map((v, k) => v + axis.fwd[k] * D + axis.right[k] * X + axis.up[k] * (HIGH + Y));
  }
  const cellAt = (room, k) => [k % room.w - (room.w - 1) / 2, Math.floor(k / room.w) - (room.h - 1) / 2];

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ stone: '#8d93b8', pale: '#a9add0', dark: '#4b4f7c', rock: '#3d3f6b', deep: '#2a2b52', moss: '#4f8f86', leaf: '#2f7f86', leaf2: '#3fa08f', trunk: '#4a3550', cloak: '#c8453c', cloak2: '#93283a', trim: '#ffcf7a', skin: '#171326', brass: '#d9a04a', gold: '#ffc44d', well: '#3fe0d0', block: '#c9b58f', block2: '#a98d68', white: '#f7f0e0' }).map(([k, v]) => [k, light(v)]));

  function islandShape(room) {
    const s = new Glow.Solid(), ragged = (k, i) => 0.86 + 0.3 * U.hash(k, i, 9);
    room.kind.forEach((kind, k) => {
      if (kind === ' ') return;
      const [x, z] = cellAt(room, k), r = (n) => U.hash(k, room.w, n), gap = kind === 'g' || kind === '=', well = 'ab'.includes(kind);
      const tint = [0, 1, 2].map((q) => lerp(TINT.stone[q], TINT.pale[q], r(1)) * (0.82 + 0.3 * r(2)) * ((k % room.w + Math.floor(k / room.w)) % 2 ? 1 : 0.86));
      if (gap) { s.box(x, -0.10, z, 1.1, 0.16, 0.62, tint, { bevel: 0.04 }).box(x, -0.22, z - 0.2, 1.1, 0.14, 0.1, TINT.dark).box(x, -0.22, z + 0.2, 1.1, 0.14, 0.1, TINT.dark); return; }
      if (well) {
        s.move(x, 0, z).turned([[0.29, -0.6], [0.29, -0.02], [0.32, 0.055], [0.41, 0.055], [0.44, 0.0], [0.44, -0.3]], 20, TINT.pale, { smooth: false }).move();
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.box(x + a * 0.37, -0.16, z + b * 0.37, 0.22, 0.3, 0.22, tint);
        s.box(x, -0.2, z, 0.96, 0.26, 0.96, TINT.dark);
      } else s.box(x, -0.16 + r(3) * 0.015, z, 0.965, 0.32, 0.965, tint, { bevel: 0.045 });
      const edge = [0, 1, 2, 3].filter((d) => { const X = k % room.w + DIRS[d][0], Y = Math.floor(k / room.w) + DIRS[d][1]; return X < 0 || Y < 0 || X >= room.w || Y >= room.h || room.kind[Y * room.w + X] === ' '; }).length, drop = (edge ? 0.55 : 1.25) + r(4) * 0.75;
      s.move(x, 0, z).turned([[0.02, -0.32 - drop], [0.26, -0.32 - drop * 0.55], [0.56, -0.5], [0.60, -0.32], [0.5, -0.3]], 7, [TINT.deep, TINT.rock, TINT.rock, TINT.moss], { smooth: false, wobble: (a, b) => ragged(a + k * 7, b) }).move();
      if (kind === '.' && r(5) > 0.62) for (let q = 0; q < 5; q++) { const a = U.hash(k, q, 11) * 6.28, d = 0.34 + 0.1 * U.hash(k, q, 12), X = x + clamp(Math.cos(a) * d * 1.5, -0.43, 0.43), Z = z + clamp(Math.sin(a) * d * 1.5, -0.43, 0.43), t = 0.10 + 0.12 * U.hash(k, q, 13); s.middle = [X, 0, Z]; s.face([[X - 0.022, 0, Z], [X + 0.022, 0, Z], [X + 0.03, t, Z + 0.02]], TINT.leaf2, 0.35).face([[X, 0, Z - 0.022], [X, 0, Z + 0.022], [X - 0.03, t * 0.8, Z]], TINT.leaf2, 0.2); s.middle = [0, 0, 0]; }
      if (kind === 'T') {
        s.move(x, 0, z, r(6) * 6).turned([[0.11, 0], [0.07, 0.12], [0.055, 0.45]], 6, TINT.trunk, { smooth: false });
        [[0, 0.62, 0, 0.36], [0.17, 0.86, 0.08, 0.26], [-0.13, 0.95, -0.06, 0.23], [0.02, 1.16, 0, 0.17]].forEach(([a, y, b, size], q) => { s.move(x + a, y, z + b, q * 1.3).turned([[0, -size * 0.8], [size * 0.75, -size * 0.55], [size, 0], [size * 0.66, size * 0.62], [0, size * 0.86]], 7, [TINT.leaf, TINT.leaf, TINT.leaf2, TINT.leaf2], { smooth: false, wobble: (m, n) => 0.86 + 0.28 * U.hash(m + q * 9, n, k) }); });
        s.move();
      }
      if (kind === 'D') for (const side of [-1, 1]) s.box(x, 0.38, z + side * 0.42, 0.24, 0.78, 0.15, TINT.pale, { top: 0.85 }).box(x, 0.82, z + side * 0.42, 0.3, 0.1, 0.21, TINT.brass, { bevel: 0.03 }).box(x, 0.04, z + side * 0.42, 0.32, 0.12, 0.2, TINT.dark);
      if (kind === '*') s.move(x, 0, z).turned([[0.36, 0], [0.34, 0.07], [0.27, 0.09], [0.24, 0.13], [0, 0.13]], 10, [TINT.pale, TINT.brass, TINT.pale, TINT.pale], { smooth: false }).move();
    });
    return s.build();
  }
  function blockShape() {
    const s = new Glow.Solid(), size = 0.74, y = size / 2; // the rune on top is the mark of the plate
    s.box(0, y, 0, size, size, size, TINT.block, { bevel: 0.06, roof: TINT.block2 });
    for (let k = 0; k < 4; k++) { const c = [[1, 0], [0, 1], [-1, 0], [0, -1]][k], at = (u, v, o) => [c[0] * (size / 2 + o) - c[1] * u, y + v, c[1] * (size / 2 + o) + c[0] * u]; s.middle = [0, y, 0]; for (const [a, b, d, e] of [[-0.2, 0.17, 0.2, 0.2], [-0.2, -0.2, 0.2, -0.17], [-0.2, -0.17, -0.17, 0.17], [0.17, -0.17, 0.2, 0.17]]) s.face([at(a, b, 0.003), at(d, b, 0.003), at(d, e, 0.003), at(a, e, 0.003)], TINT.gold, 0.9); }
    s.middle = [0, 0, 0]; rune(s, size + 0.004, 0.23, 1);
    return s.build();
  }
  function rune(s, y, r, power) {
    s.middle = [0, y - 1, 0];
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.2832, b = (k + 1) / 24 * 6.2832, at = (q, rad) => [Math.cos(q) * rad, y, Math.sin(q) * rad]; s.face([at(a, r), at(b, r), at(b, r * 0.8), at(a, r * 0.8)], TINT.gold, power); }
    s.face([[0.32 * r, y, 0], [0, y, 0.32 * r], [-0.32 * r, y, 0], [0, y, -0.32 * r]], TINT.gold, power); s.middle = [0, 0, 0];
  }
  function plateShape() {
    const s = new Glow.Solid(); s.turned([[0.42, -0.05], [0.41, 0.045], [0.37, 0.06], [0, 0.06]], 24, [TINT.brass, TINT.brass, TINT.dark], { smooth: false }); rune(s, 0.066, 0.30, 1); return s.build();
  }
  function barShape() { const s = new Glow.Solid(); for (let k = -2; k <= 2; k++) s.box(0, 0.36, k * 0.135, 0.045, 0.72, 0.045, TINT.gold, { glow: 1, bevel: 0.01 }); return s.build(); }
  function starShape() {
    const s = new Glow.Solid(), rim = Array.from({ length: 10 }, (_, k) => { const a = k / 10 * 6.2832 + Math.PI / 2, r = k % 2 ? 0.115 : 0.26; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
    for (const z of [0.09, -0.09]) for (let k = 0; k < 10; k++) s.face([rim[k], rim[(k + 1) % 10], [0, 0, z]], TINT.gold, 1);
    return s.build();
  }
  // The walker: a red cloak, a dark face with two lights, and a lantern on a stick.
  function walkerShape() {
    const s = new Glow.Solid(), pleat = (k, i) => (i < 3 ? 1 + 0.10 * (3 - i) / 3 * (k % 2 ? 1 : -1) : 1);
    s.turned([[0.275, 0.02], [0.25, 0.14], [0.205, 0.30], [0.15, 0.44], [0.115, 0.50]], 16, [TINT.trim, TINT.cloak2, TINT.cloak, TINT.cloak], { wobble: pleat, smooth: false });
    s.move(0, 0, 0).turned([[0.12, 0.46], [0.185, 0.52], [0.215, 0.62], [0.195, 0.73], [0.12, 0.83], [0.035, 0.93], [0, 0.95]], 14, [TINT.cloak2, TINT.cloak, TINT.cloak, TINT.cloak, TINT.cloak2, TINT.cloak2], { smooth: true });
    // the opening of the hood looks along +x
    const oval = (rad, out, tint, glow, y = 0.635, z = 0, tall = 1.05) => { s.middle = [-1, y, z]; s.face(Array.from({ length: 14 }, (_, k) => { const a = k / 14 * 6.2832; return [out - 0.35 * (Math.cos(a) * rad) ** 2, y + Math.sin(a) * rad * tall, z + Math.cos(a) * rad]; }), tint, glow); s.middle = [0, 0, 0]; };
    oval(0.158, 0.212, TINT.trim, 0); oval(0.135, 0.224, TINT.skin, 0); oval(0.024, 0.232, TINT.white, 3.2, 0.65, 0.052, 1.7); oval(0.024, 0.232, TINT.white, 3.2, 0.65, -0.052, 1.7);
    s.box(0.13, 0.36, 0.2, 0.035, 0.62, 0.035, TINT.trunk, { bevel: 0.008 }).box(0.2, 0.66, 0.2, 0.18, 0.03, 0.03, TINT.trunk, { bevel: 0.008 });
    s.box(0.28, 0.62, 0.2, 0.09, 0.02, 0.09, TINT.brass, { bevel: 0.006 }).box(0.28, 0.55, 0.2, 0.07, 0.11, 0.07, TINT.trim, { glow: 5, bevel: 0.01 }).box(0.28, 0.485, 0.2, 0.09, 0.02, 0.09, TINT.brass, { bevel: 0.006 });
    return s.build();
  }

  const SKY_FRAG = `uniform float uTime, uGood, uBad;
    void main() {
      vec2 p = vec2(vAt.x * 1.28, vAt.y); float h = vAt.y;
      vec3 c = mix(vec3(0.060, 0.050, 0.150), vec3(0.006, 0.010, 0.042), smoothstep(0.15, 1.0, h));
      float veil = fbm(p * vec2(2.2, 3.4) + vec2(uTime * 0.006, 3.0)), wisp = fbm(p * vec2(5.0, 8.0) + veil * 2.0 - uTime * 0.01);
      c += vec3(0.090, 0.045, 0.170) * smoothstep(0.42, 0.85, veil) * smoothstep(0.25, 0.75, h) * (0.5 + wisp);
      c += vec3(0.010, 0.070, 0.095) * smoothstep(0.45, 0.8, fbm(p * 2.6 + 9.0)) * smoothstep(0.3, 0.9, h);
      vec2 g = floor(gl_FragCoord.xy / 1.6); float s = hash(g); c += step(0.9975, s) * vec3(0.5, 0.6, 0.8) * (0.6 + 0.4 * sin(uTime * 1.5 + s * 5000.0)) * smoothstep(0.35, 0.7, h) * 0.55;
      // a sea of cloud far below the island
      float deep = 1.0 - h; vec2 q = vec2((vAt.x - 0.5) / (0.35 + deep * 0.9), 1.0 / (0.22 + deep)) * 3.0; float cloud = fbm(q + vec2(uTime * 0.022, uTime * 0.012)), top = fbm(q * 2.3 + cloud * 1.6 - uTime * 0.015);
      vec3 sea = mix(vec3(0.030, 0.032, 0.110), vec3(0.155, 0.190, 0.420), smoothstep(0.32, 0.78, cloud * 0.6 + top * 0.5)); sea += vec3(0.20, 0.13, 0.12) * smoothstep(0.62, 0.85, top) * 0.5;
      c = mix(c, sea * 0.55, smoothstep(0.62, 0.20, h)); c *= 0.62;
      c += vec3(0.07, 0.04, 0.005) * uGood * smoothstep(1.0, 0.3, length((vAt - vec2(0.5, 0.76)) * vec2(1.3, 2.2))) + vec3(0.07, 0.004, 0.02) * uBad * smoothstep(1.1, 0.2, length((vAt - vec2(0.5, 0.76)) * vec2(1.1, 2.0)));
      gl_FragColor = vec4(c, 1.0);
    }`;
  const PANE_FRAG = `varying vec3 vNormal, vSpot; uniform float uTime, uHit;
    void main() { vec3 V = normalize(cameraPosition - vSpot); float rim = pow(1.0 - abs(dot(normalize(vNormal), V)), 2.0), band = smoothstep(0.93, 1.0, sin((vSpot.y * 1.2 + vSpot.z) * 7.0 - uTime * 0.7)), sweep = smoothstep(0.55, 1.0, sin((vSpot.y + vSpot.z * 0.6) * 3.2 + 1.0));
      vec3 c = vec3(0.20, 0.52, 0.72) * (0.20 + rim * 0.75) + vec3(0.8, 0.95, 1.0) * (band * 0.35 + sweep * 0.10) + vec3(1.0, 0.25, 0.3) * uHit; gl_FragColor = vec4(c, 0.16 + 0.2 * rim); }`;
  const WELL_FRAG = `varying vec2 vUv2; uniform float uTime, uStir;
    ${Glow.NOISE}
    void main() { vec2 p = vUv2 * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard; float a = atan(p.y, p.x), swirl = noise(vec2(a * 0.955 * 2.0 + r * 5.0 - uTime * 1.2, r * 5.0 + uTime * 0.8)), arm = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uTime * (2.6 + uStir * 6.0));
      vec3 c = mix(vec3(0.01, 0.10, 0.16), vec3(0.10, 0.95, 0.85), arm * smoothstep(0.1, 1.0, r) * (0.5 + swirl)) + vec3(0.6, 1.5, 1.3) * smoothstep(0.35, 0.0, r) * (0.25 + uStir) + vec3(0.1, 0.8, 0.75) * smoothstep(0.75, 1.0, r) * 0.7; gl_FragColor = vec4(c * (0.8 + uStir), 1.0); }`;

  let stage;
  function build3d() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.48); float g = dot(c, vec3(0.3, 0.6, 0.1)); return mix(vec3(g), c, 1.12) * (1.0 - dot(q, q) * 0.75); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60); camera.setViewOffset(W, VIEW, 0, 0, W, H); camera.position.set(...EYE); camera.lookAt(...LOOK);
    const time = { value: 0 }, sky = Glow.cover(SKY_FRAG, { uTime: time, uGood: { value: 0 }, uBad: { value: 0 } });
    scene.add(sky, new T.HemisphereLight(0x6f86ff, 0x3a2050, 0.42));
    const moon = new T.DirectionalLight(0xa9bcff, 1.15); moon.position.set(-4.5, 8, 2.5); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -5.5, right: 5.5, top: 4.5, bottom: -4.5, near: 1, far: 18 }); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03; moon.shadow.radius = 3; scene.add(moon);
    const lamp = new T.PointLight(0xffa24a, 4, 5.5, 1.5), wells = [0, 1].map(() => new T.PointLight(0x35e6d2, 1.6, 2.6, 1.6)), goal = new T.PointLight(0xffc860, 2.2, 3.2, 1.6); scene.add(lamp, ...wells, goal);
    const solid = (geometry, options, caster = true) => { const mesh = new T.Mesh(geometry, Glow.clay(options)); mesh.castShadow = caster; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
    const island = solid(new T.BufferGeometry(), { grain: 0.34, scale: 7 }), blocks = [0, 1].map(() => solid(blockShape(), { grain: 0.3, scale: 0.01, rim: [0.2, 0.15, 0.1] })), plate = solid(plateShape(), { rough: 0.5, metal: 0.3 }), bars = solid(barShape(), {}, false), star = solid(starShape(), { shine: 2.2 }, false);
    const walker = new T.Group(), body = new T.Mesh(walkerShape(), Glow.clay({ grain: 0.1, rim: [0.35, 0.16, 0.14] })); body.castShadow = true; walker.add(body); scene.add(walker);
    const plain = 'varying vec3 vNormal, vSpot; void main() { vNormal = normal; vSpot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }';
    const pane = new T.Mesh(new T.BoxGeometry(0.42, 0.92, 0.84), new T.ShaderMaterial({ vertexShader: plain, fragmentShader: PANE_FRAG, uniforms: { uTime: time, uHit: { value: 0 } }, transparent: true, premultipliedAlpha: true, depthWrite: false })); pane.renderOrder = 5; scene.add(pane);
    const frame = solid([[-1, -1], [1, -1], [-1, 1], [1, 1]].reduce((g, [a, b]) => g.box(a * 0.22, 0.46, b * 0.43, 0.05, 0.96, 0.05, TINT.brass, { bevel: 0.012 }).box(a * 0.22, 0.93, 0, 0.05, 0.05, 0.86, TINT.brass, { bevel: 0.012 }).box(0, 0.93, b * 0.43, 0.44, 0.05, 0.05, TINT.brass, { bevel: 0.012 }), new Glow.Solid().box(0, 0.02, 0, 0.54, 0.08, 0.96, TINT.brass, { bevel: 0.02 })).build(), { rough: 0.4, metal: 0.5 });
    const disc = new T.CircleGeometry(0.3, 24); disc.rotateX(-Math.PI / 2);
    const pools = [0, 1].map(() => { const mesh = new T.Mesh(disc, new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv2; void main() { vUv2 = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: WELL_FRAG, uniforms: { uTime: time, uStir: { value: 0 } } })); scene.add(mesh); return mesh; });
    const lines = Glow.lines(2600, W, H), dots = Glow.sprites(1500); scene.add(lines, dots);
    return (stage = { view, scene, camera, time, sky, lamp, wells, goal, island, blocks, plate, bars, star, walker, body, pane, frame, pools, lines, dots, shown: null });
  }

  // ---------------------------------------------------------------- playing
  const STEP = 0.21;
  function deal(S, index, { glass = true, extra = false } = {}) {
    const from = S.graph;
    S.graph = open(index, glass, extra); S.bloom = from && from.index === index ? 0.35 : 0; S.clock = 0; S.queue = []; S.won = 0;
    if (from && from.index === index && from.glass && !glass) S.shatter = 0.001;
    stand(S, 0); S.path = [0]; S.face = 1;
  }
  // Puts everything where position `id` has it.
  function stand(S, id) {
    const { states } = S.graph;
    S.id = id; S.step = null; S.me = { from: states[id].at, at: states[id].at, via: -1 };
    S.stones = states[id].blocks.map((at) => ({ from: at, at, via: -1 }));
    
  }
  function go(S, dir) {
    const { graph } = S, { room } = graph, to = graph.next[S.id][dir];
    S.face = dir;
    if (to < 0) {
      const me = land(room, graph.states[S.id].at, dir); S.bump = 0.001; S.bumpDir = dir;
      // a well that refuses shows where it would have put you
      if (me.via >= 0) { const [x, z] = cellAt(room, room.wells[1 - me.via]); S.refused = { x: x + DIRS[dir][0], z: z + DIRS[dir][1], t: 0 }; }
      const [x, y] = [graph.states[S.id].at % room.w + DIRS[dir][0] * 2, Math.floor(graph.states[S.id].at / room.w) + DIRS[dir][1] * 2]; if (room.kind[y * room.w + x] === 'g' || (me.at >= 0 && room.kind[me.at] === 'g')) S.knock = 1;
      return false;
    }
    const s = move(room, graph.states[S.id], dir);
    S.me = { from: S.me.at, at: s.at, via: s.me.via }; S.stones.forEach((b) => { b.from = b.at; b.via = -1; });
    if (s.it) { const b = S.stones.find((o) => o.at === s.pushed); b.at = s.it.at; b.via = s.it.via; }
    S.step = { t: 0, long: s.me.via >= 0 || s.it?.via >= 0 ? STEP * 2.1 : STEP }; S.id = to; S.path.push(to);
    return true;
  }
  function undo(S) { if (S.path.length < 2) return; S.path.pop(); const id = S.path.at(-1); S.queue = []; S.won = 0; stand(S, id); S.back = 1; }

  // The self-playing visit: the three rooms in order, then the two ways to spoil the third.
  const ACTS = [{ room: 0 }, { room: 1 }, { room: 2 }, { room: 2, extra: true, look: 5 }, { room: 2, glass: false }];
  function act(S, P, n) {
    S.act = n % ACTS.length; const { room, extra = false, glass = true } = ACTS[S.act];
    deal(S, room, { extra: extra || P.extra, glass: glass && P.glass });
    S.plan = route(S.graph, 0, S.graph.around > 0 && room === 2 ? S.graph.plain : S.graph.left).dirs;
  }

  const BUTTONS = [{ x: W - 96, y: H - 34, r: 23, name: 'undo' }, { x: W - 38, y: H - 34, r: 23, name: 'again' }];
  const TABS = [0, 1, 2].map((k) => ({ x: W - 122 + k * 43, y: 29, r: 18, room: k }));
  const over = (m, { x, y, r }, extra = 10) => Math.hypot(m.x - x, m.y - y) < r + extra;

  function yourTurn(S, P, I) {
    const m = I.mouse, { graph } = S, { room } = graph;
    KEYS.forEach((names, dir) => { if (names.some((k) => I.pressed.has(k))) S.queue.push(dir); });
    if (I.pressed.has('KeyZ') || I.pressed.has('Backspace')) undo(S);
    if (I.pressed.has('KeyR')) deal(S, graph.index, graph);
    if (m.clicked) {
      const tab = TABS.find((t) => over(m, t, 4)), button = BUTTONS.find((b) => over(m, b, 8));
      S.touch = null;
      if (tab) deal(S, tab.room, { glass: P.glass, extra: P.extra }); else if (button) { if (button.name === 'undo') undo(S); else deal(S, graph.index, graph); }
      else S.touch = { x: m.x, y: m.y, x0: m.x, y0: m.y, sky: m.y < SKY, far: 0 };
    }
    if (!S.touch) return;
    const dx = m.x - S.touch.x, dy = m.y - S.touch.y; S.touch.far = Math.max(S.touch.far, Math.hypot(m.x - S.touch.x0, m.y - S.touch.y0));
    if (m.down) {
      if (S.touch.sky) { S.spin += dx * 0.008; S.tilt = clamp(S.tilt + dy * 0.006, -1, 1); S.touch.x = m.x; S.touch.y = m.y; }
      else if (Math.hypot(dx, dy) > (S.touch.far > 40 ? 48 : 26)) { S.queue.push(Math.abs(dx) > Math.abs(dy) * 1.1 ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3); S.touch.x = m.x; S.touch.y = m.y; }
      return;
    }
    const { sky, far, x0, y0 } = S.touch; S.touch = null;
    if (far > 12) return;
    const nearest = (points, limit) => points.reduce((best, [x, y, id]) => { const d = Math.hypot(x - x0, y - y0); return d < best[1] ? [id, d] : best; }, [-1, limit])[0];
    if (sky) {
      // a tap on a star puts the room in that position
      const id = nearest(graph.stars.map((p, k) => [...project(skyPoint(p, S.turn, S.tilt)), k]), 26);
      if (id >= 0) { stand(S, id); S.path = [id]; S.queue = []; S.won = 0; S.warp = 1; S.clock = 9; }
      return;
    }
    const cell = nearest(room.kind.map((_, k) => { const [x, z] = cellAt(room, k); return [...project([x, 0, z]), k]; }), 42);
    if (cell >= 0) walk(S, cell);
  }
  // Walks to a tapped cell without moving any block. A neighboring cell is a step, and that may push.
  function walk(S, cell) {
    const { graph } = S, { states, next } = graph, from = S.id, same = String(states[from].blocks), trace = new Map([[from, null]]), queue = [from], w = graph.room.w;
    const beside = DIRS.findIndex(([x, y]) => states[from].at % w + x === cell % w && Math.floor(states[from].at / w) + y === Math.floor(cell / w));
    if (beside >= 0) { S.queue = [beside]; return; }
    for (let k = 0; k < queue.length; k++) {
      if (states[queue[k]].at === cell) { const dirs = []; for (let at = queue[k]; trace.get(at); at = trace.get(at)[0]) dirs.unshift(trace.get(at)[1]); S.queue = dirs; return; }
      next[queue[k]].forEach((j, dir) => { if (j >= 0 && !trace.has(j) && String(states[j].blocks) === same) { trace.set(j, [queue[k], dir]); queue.push(j); } });
    }
  }

  // Where a moving thing is: [x, height, z, size]. Through a well it sinks at one end and rises from the other.
  function placeOf(room, thing, u, hop) {
    const a = cellAt(room, thing.from), b = cellAt(room, thing.at);
    if (thing.via < 0) return [lerp(a[0], b[0], ease(u)), Math.sin(u * Math.PI) * hop, lerp(a[1], b[1], ease(u)), 1];
    const inn = cellAt(room, room.wells[thing.via]), out = cellAt(room, room.wells[1 - thing.via]);
    if (u < 0.5) { const v = ease(u / 0.42); return [lerp(a[0], inn[0], Math.min(1, v * 1.4)), Math.sin(Math.min(1, v * 1.4) * Math.PI) * 0.25 - Math.max(0, v - 0.6) * 2.2, lerp(a[1], inn[1], Math.min(1, v * 1.4)), 1 - 0.75 * ease((v - 0.55) / 0.45)]; }
    const v = ease((u - 0.55) / 0.45); return [lerp(out[0], b[0], ease((v - 0.3) / 0.7)), -0.9 * (1 - ease(v / 0.4)) + Math.sin(clamp((v - 0.25) / 0.75, 0, 1) * Math.PI) * 0.4, lerp(out[1], b[1], ease((v - 0.3) / 0.7)), 0.25 + 0.75 * ease(v / 0.45)];
  }

  // ---------------------------------------------------------------- the picture
  const COLD = light('#6a5cff'), COOL = light('#46c8ff'), WARM = light('#ffd469', 1.5), LOST = light('#ff3d78'), GOLD = light('#ffc44d', 3), WHITE = light('#fff3d6', 3), PINK = light('#ff5f9c', 3), TEAL = light('#3fe0d0', 1.6), AMBER = light('#ffa040', 2);
  const mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));
  // The color of a star says how many moves are left: violet far away, gold near the exit, red when there is no way out.
  function starTint(graph, i) { const left = graph.left[i]; if (left < 0) return LOST; const u = 1 - left / graph.farthest; return u < 0.55 ? mix(COLD, COOL, u / 0.55) : mix(COOL, WARM, (u - 0.55) / 0.45); }

  function render(ctx, S, P) {
    const s = build3d();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, H / 2, C.bad, 12, 'center'); return; }
    const { graph } = S, { room, states, stars, depth } = graph, t = S.t, u = S.step ? clamp(S.step.t / S.step.long, 0, 1) : 1;
    if (s.shown !== graph) { s.shown = graph; s.island.geometry.dispose(); s.island.geometry = islandShape(room); }
    s.time.value = t; s.sky.material.uniforms.uGood.value = S.good; s.sky.material.uniforms.uBad.value = S.lost;
    const { dots, lines } = s; dots.begin(); lines.begin();

    // the room
    const place = (mesh, k, y = 0) => { const [x, z] = cellAt(room, k); mesh.position.set(x, y, z); };
    const covered = states[S.id].blocks.includes(room.plate) && u > 0.6; S.open = toward(S.open, covered ? 1 : 0, 10, S.dt);
    s.plate.visible = s.bars.visible = room.plate >= 0;
    if (room.plate >= 0) { place(s.plate, room.plate, -S.open * 0.035); s.plate.material.uniforms.uShine.value = 0.7 + S.open * 2.6; place(s.bars, room.kind.indexOf('D'), -0.74 * S.open); s.bars.material.uniforms.uShine.value = 1.7 * (1 - S.open * 0.6); s.bars.visible = S.open < 0.97; }
    const [gx, gz] = cellAt(room, room.exit), taken = S.won > 0.12;
    s.star.visible = !taken; s.star.position.set(gx, 0.56 + Math.sin(t * 2) * 0.05, gz); s.star.rotation.y = Math.sin(t * 1.3) * 0.7; s.goal.position.set(gx, 0.8, gz); s.goal.intensity = taken ? 0.6 : 2.2;
    if (!taken) { dots.put(gx, 0.56, gz, 0.75, GOLD, 0.22); for (let k = 0; k < 6; k++) { const a = (t * 0.35 + k / 6) % 1, q = k * 2.4 + t * 0.6; dots.put(gx + Math.cos(q) * 0.3, 0.1 + a * 1.1, gz + Math.sin(q) * 0.3, 0.025, GOLD, Math.sin(a * Math.PI) * 0.8, DOT.disc); } }
    [0, 1].forEach((k) => {
      const has = room.wells.length > 0; s.pools[k].visible = s.wells[k].visible = has; if (!has) return;
      place(s.pools[k], room.wells[k], -0.09); const [x, z] = cellAt(room, room.wells[k]); s.wells[k].position.set(x, 0.35, z); s.wells[k].intensity = 1.5 + S.stir * 3; s.pools[k].material.uniforms.uStir.value = S.stir;
      for (let q = 0; q < 7; q++) { const a = (t * (0.45 + S.stir) + q / 7 + k * 0.5) % 1, b = q * 2.4 + a * 3; dots.put(x + Math.cos(b) * 0.24 * (1 - a * 0.5), a * 0.75, z + Math.sin(b) * 0.24 * (1 - a * 0.5), 0.022, TEAL, Math.sin(a * Math.PI) * 0.75, DOT.disc); }
      dots.put(x, 0.02, z, 0.7, TEAL, 0.16 + S.stir * 0.3);
    });
    const gap = room.kind.indexOf('g'); s.pane.visible = s.frame.visible = gap >= 0;
    if (gap >= 0) { place(s.pane, gap, 0.45); place(s.frame, gap); S.knock = toward(S.knock, 0, 5, S.dt); s.pane.material.uniforms.uHit.value = S.knock; }
    if (S.shatter > 0 && S.shatter < 1.3) { const [x, z] = cellAt(room, room.kind.indexOf('=')); for (let k = 0; k < 60; k++) { const a = U.hash(k, 1), b = U.hash(k, 2), v = S.shatter; dots.put(x + (U.hash(k, 3) - 0.5) * 2.2 * v, a * 0.9 + (0.6 + b) * v - 3.2 * v * v, z + (U.hash(k, 4) - 0.5) * (0.9 + v), 0.03 + 0.03 * b, [0.7, 1.3, 1.6], 1 - v / 1.3, DOT.square, { turn: k + v * 9 * (a - 0.5), tall: 0.5 + b }); } }
    room.kind.forEach((kind, k) => { if (kind !== 'T') return; const [x, z] = cellAt(room, k); for (let q = 0; q < 4; q++) { const a = t * (0.4 + q * 0.13) + q * 2 + k; dots.put(x + Math.cos(a) * 0.42, 0.75 + Math.sin(a * 1.7) * 0.3, z + Math.sin(a) * 0.42, 0.022, [1.6, 1.9, 0.6], 0.5 + 0.5 * Math.sin(a * 3), DOT.disc); } });

    // blocks and walker
    s.blocks.forEach((mesh, k) => { const b = S.stones[k]; mesh.visible = Boolean(b); if (!b) return; const [x, y, z, size] = placeOf(room, b, u, 0); mesh.position.set(x, y + (b.at === room.plate && u > 0.6 ? 0.03 : 0.0), z); mesh.scale.setScalar(size * (1 - 0.06 * S.warp)); const on = b.at === room.plate && u > 0.6; mesh.material.uniforms.uShine.value = on ? 3.2 : 0.8 + 0.3 * Math.sin(t * 2 + k); if (on) dots.put(x, 0.8, z, 0.7, GOLD, 0.25); });
    const [x, y, z, size] = placeOf(room, S.me, u, 0.17), yaw = [-0.62, -Math.PI / 2, 0.62 - Math.PI, Math.PI / 2][S.face], turn = ((yaw - S.yaw + Math.PI * 5) % (Math.PI * 2)) - Math.PI; S.yaw += turn * (1 - Math.exp(-18 * S.dt));
    const bump = S.bump > 0 ? Math.sin(clamp(S.bump / 0.22, 0, 1) * Math.PI) * 0.14 : 0, joy = S.won > 0.1 ? Math.abs(Math.sin(S.won * 7)) * 0.24 * clamp(2 - S.won, 0, 1) : 0, squash = S.step ? Math.sin(u * Math.PI) * 0.10 : Math.sin(t * 2.6) * 0.015;
    const mx = x + DIRS[S.bumpDir][0] * bump, mz = z + DIRS[S.bumpDir][1] * bump;
    s.walker.position.set(mx, y + joy, mz); s.walker.rotation.set(0, S.yaw, 0); s.walker.scale.set(1.15 * size * (1 - squash * 0.6), 1.15 * size * (1 + squash), 1.15 * size * (1 - squash * 0.6)); s.body.rotation.z = S.step && S.me.via < 0 ? -0.16 * Math.sin(u * Math.PI) : 0;
    const lx = mx + Math.cos(S.yaw) * 0.28 + Math.sin(S.yaw) * 0.2, lz = mz - Math.sin(S.yaw) * 0.28 + Math.cos(S.yaw) * 0.2, flame = 0.92 + 0.08 * Math.sin(t * 17) * Math.sin(t * 6.1);
    s.lamp.position.set(lx + 0.25, y + 1.05, lz + 0.35); s.lamp.intensity = 3.4 * flame * size; dots.put(lx, y + joy + 0.55 * size, lz, 0.34, AMBER, 0.5 * flame * size);
    if (S.refused) { const v = S.refused.t; dots.put(S.refused.x, 0.06, S.refused.z, 0.36 + v * 0.15, light('#ff4a5e', 2), 1 - v, DOT.ring); }

    // the sky: one star for each position
    const seen = S.bloom * (graph.deepest + 2), at = stars.map((p) => skyPoint(p, S.turn, S.tilt)), faint = graph.states.length > 200 ? 0.75 : 1;
    for (const [a, b] of graph.edges) { const late = seen - Math.max(depth[a], depth[b]); if (late <= 0) continue; const tint = mix(starTint(graph, a), starTint(graph, b), 0.5), gone = graph.left[b] < 0; lines.put(at[a], late < 1 ? mix(at[a], at[b], late) : at[b], 0.7, tint, (gone ? 0.13 : 0.30) * faint); }
    states.forEach((_, i) => { const late = seen - depth[i]; if (late <= 0) return; const [px, py, pz] = at[i], tint = starTint(graph, i), exit = graph.left[i] === 0, pop = 1 + Math.exp(-late * 2.5) * 1.6, dim = graph.left[i] < 0 ? 0.55 : 1, blink = 0.82 + 0.18 * Math.sin(t * 1.7 + i * 2.7); dots.put(px, py, pz, (exit ? 0.085 : 0.042) * pop, exit ? GOLD : tint.map((v) => v * 1.5), dim * blink, DOT.disc); dots.put(px, py, pz, (exit ? 0.34 : 0.15) * pop, exit ? GOLD : tint, 0.32 * dim * blink); });
    const ribbon = (ids, tint, width, alpha, upto = 1e9) => { for (let k = 0; k < ids.length - 1 && k < upto; k++) { const part = Math.min(1, upto - k); lines.put(at[ids[k]], part < 1 ? mix(at[ids[k]], at[ids[k + 1]], part) : at[ids[k + 1]], width, tint, alpha); } };
    if (S.answer.length && seen > graph.deepest) { ribbon(S.answer, graph.around > 0 && graph.index === 2 ? PINK : GOLD, 3.2, 0.5 + 0.2 * Math.sin(t * 4), S.reveal); }
    if (S.path.length > 1) ribbon(S.path, S.won ? GOLD : WHITE, 3.4, 0.75, S.path.length - 2 + u);
    if (seen > 1) {
      const from = S.path.length > 1 && u < 1 ? at[S.path.at(-2)] : at[S.id], here = mix(from, at[S.id], ease(u)), ring = (t * 0.9) % 1; S.here = here;
      dots.put(...here, 0.10, WHITE, 1, DOT.disc); dots.put(...here, 0.42, AMBER, 0.75); dots.put(...here, 0.12 + ring * 0.24, WHITE, (1 - ring) * 0.55, DOT.ring);
    }
    // the star of the exit rises to its place in the sky
    if (S.won > 0.12) { const v = ease((S.won - 0.12) / 1.0), to = at[S.id], p = mix([gx, 0.6, gz], to, v); p[1] += Math.sin(v * Math.PI) * 0.7; dots.put(...p, 0.16 + 0.1 * (1 - v), WHITE, 1, DOT.disc); dots.put(...p, 0.8 - v * 0.2, GOLD, 0.8); for (let k = 1; k < 12; k++) { const w = Math.max(0, v - k * 0.025), q = mix([gx, 0.6, gz], to, w); q[1] += Math.sin(w * Math.PI) * 0.7; dots.put(...q, 0.09 * (1 - k / 12), GOLD, (1 - k / 12) * (1 - v) * 1.5, DOT.disc); } if (S.won > 1.1) { const w = S.won - 1.1; dots.put(...to, 0.2 + w * 0.9, GOLD, Math.max(0, 1 - w * 1.2), DOT.ring); } }
    // mist under the island
    for (let k = 0; k < 14; k++) { const a = (U.hash(k, 5) + t * 0.006 * (1 + U.hash(k, 6))) % 1; dots.put((a - 0.5) * 15, -2.6 - U.hash(k, 7) * 1.2, (U.hash(k, 8) - 0.4) * 4.5, 1.3 + U.hash(k, 9), [0.16, 0.19, 0.42], 0.20 * Math.sin(a * Math.PI), DOT.puff, { solid: 0.5, turn: k }); }
    dots.end(); lines.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, H], { glow: 0.42, time: t });
  }

  function overlay(ctx, S) {
    const { graph } = S, spoiled = graph.around > 0 && graph.index === 2, name = graph.extra ? `One extra block: ${graph.states.length} stars, not ${open(graph.index, graph.glass, false).states.length}` : spoiled ? 'No glass: a way around the idea' : ROOMS[graph.index].idea;
    const mood = S.stuck ? ['No way out from here. Undo', C.bad] : S.won > 0.3 ? spoiled && !S.usedTrick ? [`Out in ${S.path.length - 1}, and no well used`, C.bad] : [`Out in ${S.path.length - 1}. Shortest: ${graph.moves}`, C.good] : [name, graph.extra || spoiled ? C.yellow : C.info];
    pill(ctx, 12, 12, mood[0], { color: mood[1], size: 17 });
    TABS.forEach((tab) => { const on = tab.room === graph.index; U.circle(ctx, tab.x, tab.y, tab.r, on ? C.ink : C.bg + 'cc'); U.text(ctx, String(tab.room + 1), tab.x, tab.y + 6, on ? C.bg : C.ink, 17, 'center'); });
    if (S.mine) BUTTONS.forEach(({ x, y, r, name: kind }) => {
      U.circle(ctx, x, y, r, C.bg + 'cc'); ctx.strokeStyle = kind === 'undo' && S.stuck ? C.bad : C.ink; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath();
      if (kind === 'undo') { ctx.arc(x, y + 1, 9, Math.PI * 1.05, Math.PI * 2.45); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - 14, y - 3); ctx.lineTo(x - 3, y - 3); ctx.lineTo(x - 9, y + 5); ctx.fill(); }
      else { ctx.arc(x, y, 9, -Math.PI * 0.35, Math.PI * 1.35); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + 1, y - 14); ctx.lineTo(x + 11, y - 9); ctx.lineTo(x + 2, y - 3); ctx.fill(); }
      ctx.lineCap = 'butt'; ctx.lineWidth = 1;
    });
  }

  define('puzzle-design', {
    h: H, fidelity: 'playable',
    modelNote: 'The page solves each room by trying every move from every position, so the numbers of stars, dead ends and moves are exact for these rooms. Where a star sits is only a drawing: near means few moves apart. The three rooms were picked by a search program from thousands of random ones.',
    play: { controls: 'swipe or arrow keys', tap: 'Tap' },
    hint: 'Walk to the gold star. Room 1 teaches one idea, room 2 another, and room 3 needs both and adds nothing new. Each star in the sky is one position the room can be in and each line is one move: gold is close to the exit, violet is far, red can no longer reach it. Tap a star to put the room in that position, and drag the sky to turn it. Then spoil room 3: add a block nobody needs, or take out the glass wall. Keys: arrows or WASD walk, Z takes a move back, R starts the room again.',
    params: [
      { k: 'extra', label: 'Add a block nobody needs', type: 'bool', v: false },
      { k: 'glass', label: 'Glass wall in room 3', type: 'bool', v: true },
      { k: 'answer', label: 'Draw the shortest way', type: 'bool', v: false },
    ],
    init(P) {
      const S = { t: 0, dt: 0, turn: 0, spin: 0, tilt: 0.12, face: 0, yaw: 0, bump: 0, bumpDir: 0, open: 0, stir: 0, good: 0, lost: 0, warp: 0, knock: 0, shatter: 0, mine: false, answer: [], reveal: 0, was: `${P.extra}${P.glass}` };
      act(S, P, P.extra ? 3 : P.glass ? 0 : 4); S.bloom = 0.25;
      return S;
    },
    update(S, dt, P, I) {
      S.dt = dt; S.t += dt; S.clock += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; if (S.mine) { deal(S, S.graph.index, { glass: P.glass, extra: P.extra }); S.bloom = 1; } else act(S, P, 0); }
      if (S.mine) I.pinned = true; // a puzzle needs time to think, so nobody takes it back from you
      const now = `${P.extra}${P.glass}`;
      if (now !== S.was) { const glass = P.glass !== S.was.endsWith('true'); S.was = now; if (S.mine) deal(S, glass || S.graph.index === 2 ? 2 : S.graph.index, P); else act(S, P, P.extra ? 3 : P.glass ? 2 : 4); }
      S.bloom = Math.min(1.2, S.bloom + dt * (S.graph.index === 2 ? 0.62 : 0.85));
      if (S.mine) yourTurn(S, P, I);
      if (S.step) { S.step.t += dt * (S.queue.length > 2 ? 1.5 : 1); if (S.step.t >= S.step.long) S.step = null; }
      const { graph } = S, done = graph.states[S.id].at === graph.room.exit;
      if (S.mine) { if (!S.step && !done && S.queue.length) { if (!go(S, S.queue.shift())) S.queue = []; } if (S.queue.length > 24) S.queue.length = 24; }
      else {
        const { look } = ACTS[S.act], begin = 1.5;
        if (look) { if (S.clock > look) act(S, P, S.act + 1); }
        else if (!done && !S.step && S.clock > begin + S.path.length * 0.33 && S.plan.length) go(S, S.plan.shift());
      }
      if (done && !S.step) { S.won += dt; if (S.won > (S.mine ? 3.4 : 2.9)) { if (S.mine) deal(S, (graph.index + 1) % 3, { glass: P.glass, extra: P.extra }); else act(S, P, S.act + 1); } }
      S.stuck = !done && !S.step && graph.left[S.id] < 0;
      // a solution of room 3 that never sends the block through a well misses the idea
      S.usedTrick = S.path.slice(1).some((id, k) => graph.back[id].some(([from, , trick]) => from === S.path[k] && trick));
      const spoiled = graph.index === 2 && graph.around > 0, show = P.answer || (spoiled && !S.won) || (graph.extra && !S.mine);
      S.answer = show && !done ? route(graph, S.id, spoiled ? graph.plain : graph.left).ids : []; S.reveal = show && !done ? S.reveal + dt * 12 : 0;
      if (S.bump > 0) { S.bump += dt; if (S.bump > 0.22) S.bump = 0; }
      if (S.refused) { S.refused.t += dt * 1.4; if (S.refused.t > 1) S.refused = null; }
      if (S.shatter > 0) S.shatter += dt;
      const through = S.step && (S.me.via >= 0 || S.stones.some((b) => b.via >= 0));
      S.stir = toward(S.stir, through ? 1 : 0, through ? 16 : 4, dt); S.good = toward(S.good, S.won > 0.9 ? 1 : 0, 3, dt); S.lost = toward(S.lost, S.stuck ? 1 : 0, 5, dt); S.warp = toward(S.warp, 0, 6, dt);
      if (!S.touch?.sky) S.spin = toward(S.spin, S.mine ? S.spin : 0, 1, dt);
      S.turn = Math.sin(S.t * 0.16) * 0.42 + S.spin;
    },
    draw(ctx, S, P) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S, P); overlay(ctx, S);
      const { graph } = S, room = ROOMS[graph.index], n = graph.states.length, base = open(graph.index, graph.glass, false), spoiled = graph.index === 2 && graph.around > 0;
      const size = `${n} stars, one for each position this room can be in. ${graph.dead ? `From ${graph.dead} of them, in red, nobody gets out.` : 'From every one of them you can still get out.'}`;
      const caption = S.won > 0.3 ? `The room in one sentence: ${spoiled && !S.usedTrick ? 'push the block across the bridge. The wells were never needed, so this room teaches nothing about them.' : `${room.sentence}.`}` : graph.extra ? `The extra block makes ${n} positions out of ${base.states.length}, and the shortest way out is ${graph.moves === base.moves ? `the same ${graph.moves} moves` : `${graph.moves} moves instead of ${base.moves}`}. It only takes room in your head.` : spoiled ? `Without the glass the shortest way takes ${graph.around} moves and skips the idea of the room.` : size;
      U.captions = [{ color: S.stuck || spoiled ? C.bad : S.won > 0.3 ? C.good : C.info, caption }];
    },
  });
})();
