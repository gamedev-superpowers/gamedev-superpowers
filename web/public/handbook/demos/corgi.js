// needs: glow
// Camera mistakes: a corgi runs one lap of a palace, and a bee carries the camera. Six rules keep the camera unnoticed. Switch
// one off and the lap is run again out of sight to count what that costs, while you watch it go wrong in the picture.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { pill } = Glow;
  const W = U.W, VIEW = 372, PANEL = 206, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

  // ---------------------------------------------------------------- the palace, seen from above: x to the right, z down, in meters
  const HIGH = 2, EDGE = -2, LAND = -5.3;
  // Things that block the view: [x0, x1, z0, z1, top, what]
  const BLOCKS = [
    [-17, -16, -13, 13, 4.2, 'wall'], [-17, 14, -13, -12, 4.2, 'wall'], [13, 14, -13, 11, 4.2, 'wall'],
    [4.6, 5.4, -12, -10, 4.2, 'wall'], [5.4, 13, -12, -10, 4.2, 'wall'], [5, 9, -6, 5, 4.2, 'wall'],
    [-16, -14.7, -3.3, -2.7, 4.2, 'wall'], [-11.9, 5, -3.3, -2.7, 4.2, 'wall'],
    [EDGE, 13, 5, 10, HIGH, 'terrace'], [-16, 13, 12, 13, 1.5, 'hedge'],
    [-10.9, -8.1, 4.8, 7.6, 2.3, 'hedge'], [-12, -7.4, 0.5, 1.3, 2.0, 'hedge'],
  ];
  const POST = 0.24, POSTS = [];
  for (const x of [-10, -7, -4, -1, 2]) POSTS.push([x, -7.5]);
  for (let x = -13; x <= 3; x += 3.2) POSTS.push([x, -10.8], [x, -4.4]);
  const WAY = [[-12, -8.2], [-10, -6.3], [-7, -8.7], [-4, -6.3], [-1, -8.7], [2, -6.6], [5, -7.6], [9, -8.1], [10.8, -7], [11.1, -4], [11, 1], [11, 5], [9.8, 7.3], [6, 7.6], [2, 7.5], [-2, 7.5], [-5.3, 7.6], [-8.6, 9.6], [-12.2, 8.8], [-13.4, 5.6], [-11.6, 3.0], [-8.4, 2.9], [-5.9, 1.9], [-6.2, -0.3], [-9, -1.1], [-12, -0.9], [-13.3, -2.6], [-14, -5], [-13.6, -7.4]];
  const groundAt = (x, z) => (x > 9 && z > -1 && z < 5 ? HIGH * ease((z + 1) / 5.6) : x > EDGE && z >= 5 && z < 10 ? HIGH : 0);
  const PACE = 5.2, STEP = 0.1;
  const TRACK = (() => {
    const fine = [], n = WAY.length;
    for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map((q) => WAY[(i + q + n) % n]), u = k / 40;
      fine.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3)));
    }
    const list = []; let gone = 0, next = 0;
    fine.forEach((p, k) => { const q = fine[(k + 1) % fine.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]); while (next < gone + len) { const u = (next - gone) / len; list.push({ x: lerp(p[0], q[0], u), z: lerp(p[1], q[1], u) }); next += STEP; } gone += len; });
    list.forEach((p, k) => { const a = list[(k + list.length - 3) % list.length], b = list[(k + 3) % list.length]; p.way = Math.atan2(b.z - a.z, b.x - a.x); p.y = groundAt(p.x, p.z); });
    const from = list.findIndex((p) => p.z > 6 && p.z < 9 && p.x < EDGE + 0.1), to = list.findIndex((p, k) => k > from && p.x < LAND);
    for (let k = from; k <= to; k++) { const u = (k - from) / (to - from); list[k].y = HIGH * (1 - u * u) + 1.9 * u * (1 - u); list[k].air = u; }
    return { list, from: from * STEP, to: to * STEP, long: list.length * STEP };
  })();
  function onTrack(s) {
    const { list, long } = TRACK, at = (((s % long) + long) % long) / STEP, k = Math.floor(at) % list.length, a = list[k], b = list[(k + 1) % list.length], u = at - Math.floor(at);
    return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), z: lerp(a.z, b.z, u), way: a.way + wrap(b.way - a.way) * u, air: a.air };
  }

  // ---------------------------------------------------------------- how far you can see from a point before something is in the way
  function reach(from, dir, most, { walls = true, posts = false, pad = 0.2 } = {}) {
    let best = most;
    if (walls) for (const [x0, x1, z0, z1, top] of BLOCKS) {
      let near = -1e9, far = 1e9;
      for (const [o, d, a, b] of [[from[0], dir[0], x0 - pad, x1 + pad], [from[1], dir[1], -1, top + pad * 0.5], [from[2], dir[2], z0 - pad, z1 + pad]]) {
        if (Math.abs(d) < 1e-6) { if (o < a || o > b) near = 1e9; continue; }
        const p = (a - o) / d, q = (b - o) / d; near = Math.max(near, Math.min(p, q)); far = Math.min(far, Math.max(p, q));
      }
      if (near < far && near > 0 && near < best) best = near;
    }
    if (posts) for (const [x, z] of POSTS) {
      const ox = from[0] - x, oz = from[2] - z, a = dir[0] ** 2 + dir[2] ** 2, b = ox * dir[0] + oz * dir[2], c = ox * ox + oz * oz - (POST + pad * 0.6) ** 2, q = b * b - a * c;
      if (q > 0) { const t = (-b - Math.sqrt(q)) / a; if (t > 0 && t < best) best = t; }
    }
    return best;
  }
  const back = (yaw, pitch) => [-Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.sin(yaw) * Math.cos(pitch)];

  // ---------------------------------------------------------------- the camera, and its six rules
  const FAR = 4.4, LEVEL = 0.25, DOWN = 0.66, WAIT = 0.8, FEEL = [-0.75, -0.38, 0.38, 0.75];
  const RULES = [
    { k: 'feel', name: 'Feel for walls', show: (n) => (n.wall ? `jumps ${n.wall}×` : 'no jumps') },
    { k: 'posts', name: 'Let posts pass', show: (n) => (n.post ? `jumps ${n.post}×` : 'no jumps') },
    { k: 'hand', name: 'Your hand wins', show: (n) => (n.fight > 0.15 ? `fights you ${n.fight.toFixed(1)} s` : 'never fights') },
    { k: 'follow', name: 'Follow the run', show: (n) => (n.blind > 0.3 ? `runs blind ${n.blind.toFixed(1)} s` : 'sees ahead') },
    { k: 'edge', name: 'Look over the edge', show: (n) => (n.unseen ? 'landing hidden' : 'landing seen') },
    { k: 'still', name: 'Hold it still', show: (n) => (n.sway > 1 ? `sways ${n.sway.toFixed(0)} cm` : 'steady') },
  ];
  const all = (v) => Object.fromEntries(RULES.map((r) => [r.k, v]));
  const fault = { feel: (n) => n.wall, posts: (n) => n.post, hand: (n) => n.fight > 0.15, follow: (n) => n.blind > 0.3, edge: (n) => n.unseen, still: (n) => n.sway > 1 };
  const zero = () => ({ wall: 0, post: 0, fight: 0, blind: 0, unseen: 0, sway: 0 });
  const newRig = (s) => ({ yaw: onTrack(s).way, pitch: LEVEL, dist: FAR, idle: 9, shift: [0, 0], feel: [], up: 0, turned: 0, last: '' });

  // One step of the camera behind the dog at distance s along the track. push is the player's stick, from -1 to 1.
  function stepRig(rig, s, push, on, dt, note = () => {}) {
    const dog = onTrack(s), eye = [dog.x, dog.y + 0.62, dog.z], was = rig.dist, before = rig.yaw;
    rig.idle = push ? 0 : rig.idle + dt;
    const spin = push * 2.3; rig.yaw += spin * dt;
    let turn = 0;
    if (!push && rig.idle > WAIT) rig.rest = rig.yaw;
    if (on.follow) turn += clamp(wrap(dog.way - rig.yaw) * 2.1, -2.2, 2.2) * (on.hand ? ease((rig.idle - WAIT) / 0.6) : 1.5);
    else if (!on.hand && rig.idle < WAIT) turn += clamp(wrap((rig.rest ?? rig.yaw) - rig.yaw) * 4, -2.1, 2.1);
    rig.feel = [];
    if (on.feel) {
      let away = 0;
      for (const a of FEEL) { const d = reach(eye, back(rig.yaw + a, rig.pitch), FAR); rig.feel.push([a, d]); away += Math.sign(a) * (1 - d / FAR) * (Math.abs(a) < 0.5 ? 2.6 : 1.1); }
      turn -= away * (on.hand && rig.idle < WAIT ? 0 : 1);
    }
    rig.yaw += turn * dt;
    if (push && turn * push < -0.3) note('fight', dt);

    // near a drop it rises and looks down, until the dog has landed and the terrace is behind
    const ahead = s % TRACK.long, near = on.edge && ahead > TRACK.from - 6 && ahead < TRACK.to + 4.4;
    rig.pitch = toward(rig.pitch, near ? DOWN : LEVEL, near ? 3.2 : 2.2, dt);

    const way = back(rig.yaw, rig.pitch), wall = reach(eye, way, FAR), post = on.posts ? FAR : reach(eye, way, FAR, { walls: false, posts: true });
    if (on.feel) { const room = Math.min(wall, ...rig.feel.filter(([a]) => Math.abs(a) < 0.5).map(([, d]) => lerp(d, FAR, 0.55))); rig.free = toward(rig.free ?? FAR, Math.max(1.1, room), room < (rig.free ?? FAR) ? 9 : 1.8, dt); } else rig.free = Math.max(0.7, wall);
    rig.dist = Math.min(rig.free, Math.max(0.7, post));
    rig.hit = post < Math.min(wall, FAR - 0.01) ? 'post' : wall < FAR - 0.01 ? 'wall' : '';
    if (rig.dist < was - 0.45) note(rig.hit === 'post' ? 'post' : 'wall', 1);

    // a post may pass in front, but the bee does not fly through one
    let sx = 0, sz = 0; const bx = eye[0] + way[0] * rig.dist, bz = eye[2] + way[2] * rig.dist;
    for (const [x, z] of POSTS) { const dx = bx - x, dz = bz - z, d = Math.hypot(dx, dz) || 1, need = POST + 0.42; if (d < need) { sx += dx / d * (need - d); sz += dz / d * (need - d); } }
    rig.shift = [toward(rig.shift[0], sx, 12, dt), toward(rig.shift[1], sz, 12, dt)];
    const beat = s * 4.1, sway = on.still ? 0 : 1; rig.up = toward(rig.up, sway, 6, dt);
    rig.roll = 0.05 * Math.sin(beat) * rig.up;
    rig.eye = eye; rig.at = [bx + rig.shift[0], eye[1] + way[1] * rig.dist + 0.12 * Math.abs(Math.sin(beat)) * rig.up, bz + rig.shift[1]];
    if (Math.cos(wrap(dog.way - rig.yaw)) < -0.1 && rig.idle > WAIT + 1) note('blind', dt);
    if (rig.up > 0.5) note('sway', 0);
    if (ahead >= TRACK.from - 0.8 && ahead < TRACK.from - 0.8 + PACE * dt + 1e-6) {
      const to = [LAND, 0.1, 7.6].map((v, k) => v - rig.at[k]), len = Math.hypot(...to);
      if (reach(rig.at, to.map((v) => v / len), len, { pad: 0 }) < len - 0.05) note('unseen', 1);
    }
    rig.speed = wrap(rig.yaw - before) / dt;
    return dog;
  }

  // ---------------------------------------------------------------- six peacocks on the walls, and when to look for them
  const BIRDS = [[-8, 4.2, -12.3], [13.4, 4.2, -8], [6, 4.2, 4.5], [1.5, 0.35, 0.8], [-9.5, 2.3, 6.2], [-16.4, 4.2, 3]];
  // Where the self-playing hand pushes the camera: [from, to, which way], in meters along the track.
  const HAND = [[8, 11, -1], [27, 29.5, 1], [41.5, 44.5, 1], [63, 66, -1], [81, 84, 1]];
  const handAt = (s) => { const at = s % TRACK.long; return HAND.find(([a, b]) => at >= a && at < b)?.[2] || 0; };
  const known = {};
  // Runs one whole lap without drawing it, with the same pushes every time.
  function lap(on) {
    const key = RULES.map((r) => +on[r.k]).join('');
    if (known[key]) return known[key];
    const n = zero(), rig = newRig(TRACK.long - 12), dt = 1 / 60;
    for (let s = TRACK.long - 12; s < TRACK.long * 2; s += PACE * dt) { const live = s >= TRACK.long; stepRig(rig, s, handAt(s), on, dt, (k, v) => { if (live) n[k] = k === 'sway' ? 12 : n[k] + v; }); }
    return (known[key] = n);
  }

  // ---------------------------------------------------------------- shapes from a distance function, so that a body has no seams
  const ball = (p, x, y, z, r) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) - r;
  function stick(p, a, b, ra, rb) { const d = b.map((v, k) => v - a[k]), q = p.map((v, k) => v - a[k]), u = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), 0, 1); return Math.hypot(q[0] - d[0] * u, q[1] - d[1] * u, q[2] - d[2] * u) - lerp(ra, rb, u); }
  const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  // Surface nets: one vertex in every cell the surface crosses, one square for every edge it crosses.
  function skin(shape, lo, hi, step, paint) {
    const n = lo.map((v, k) => Math.ceil((hi[k] - v) / step) + 1), at = (i, j, k) => i + n[0] * (j + n[1] * k), field = new Float32Array(n[0] * n[1] * n[2]), cell = new Int32Array(field.length).fill(-1), spots = [], index = [];
    for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) field[at(i, j, k)] = shape([lo[0] + i * step, lo[1] + j * step, lo[2] + k * step]);
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]);
    for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      const v = corners.map(([a, b, c]) => field[at(i + a, j + b, k + c)]), sum = [0, 0, 0]; let hits = 0;
      for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { const b = a | bit; if (b === a || (v[a] < 0) === (v[b] < 0)) continue; const u = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) sum[q] += lerp(corners[a][q], corners[b][q], u); hits++; }
      if (hits) { cell[at(i, j, k)] = spots.length; spots.push([i, j, k].map((c, q) => lo[q] + (c + sum[q] / hits) * step)); }
    }
    for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
      const here = field[at(i, j, k)] < 0;
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((d, axis) => {
        if (here === field[at(i + d[0], j + d[1], k + d[2])] < 0) return;
        const u = [0, 0, 0], v = [0, 0, 0]; u[(axis + 1) % 3] = 1; v[(axis + 2) % 3] = 1;
        const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => cell[at(i - u[0] * a - v[0] * b, j - u[1] * a - v[1] * b, k - u[2] * a - v[2] * b)]);
        index.push(...(here ? [q[0], q[1], q[2], q[0], q[2], q[3]] : [q[0], q[2], q[1], q[0], q[3], q[2]]));
      });
    }
    const e = step * 0.4, normal = spots.map((p) => { const g = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return shape(a) - shape(b); }), len = Math.hypot(...g) || 1; return g.map((v) => v / len); });
    const geometry = new T.BufferGeometry(), put = (name, list, size) => geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(list), size));
    put('position', spots.flat(), 3); put('normal', normal.flat(), 3); put('color', spots.flatMap((p, k) => paint(p, normal[k])), 3); put('glow', spots.map(() => 0), 1);
    geometry.setIndex(index); return geometry;
  }

  // ---------------------------------------------------------------- the scene
  const light = T && Glow.light, tint = T && Object.fromEntries(Object.entries({ fox: '#f0924a', deep: '#dd742c', milk: '#fff3e0', ink: '#231a1c', pink: '#f08f8f', plaster: '#f0a59d', trim: '#fff0dc', gold: '#e0a63c', leaf: '#4f9a4a', lawn: '#74b04e', stone: '#f3dcc4', blue: '#1f5fc0', teal: '#1f9c9a', red: '#d8383c', honey: '#ffc02e', night: '#2a2430' }).map(([k, v]) => [k, light(v)]));
  const mixed = (a, b, u) => a.map((v, k) => lerp(v, b[k], clamp(u, 0, 1)));
  const SHELLS = 14;
  // Fur, leaves and grass: the same skin drawn many times, each a little further out, with most of it cut away.
  function fluffy(geometry, long, fine, comb, { sway = 'vec3(0.0)', shells = SHELLS } = {}) {
    const uniforms = { uLong: { value: long }, uFine: { value: fine }, uComb: { value: new T.Vector3(...comb) }, uTime: { value: 0 }, uRun: { value: 0 } };
    const material = Glow.clay({ grain: 0.1, scale: 9, rough: 1, shine: 0, rim: [0.34, 0.24, 0.16], uniforms,
      vertex: `float layer = float(gl_InstanceID) / ${shells.toFixed(1)}; vGlow = layer; transformed += (normal + uComb * layer * layer) * layer * uLong; transformed += ${sway};`,
      color: `{ vec3 c = vOwn * uFine, id = floor(c); float tall = 0.35 + 0.65 * hash2(id.xy + id.z * 17.3); vec3 off = vec3(hash2(id.yz + id.x * 3.1), hash2(id.zx + id.y * 5.7), hash2(id.xy + id.z * 7.9)) - 0.5;
        if (vGlow > 0.01 && length(fract(c) - 0.5 - off * 0.5) > 0.62 * (1.0 - vGlow / tall)) discard; diffuseColor.rgb *= mix(0.55, 1.18, vGlow) * (0.86 + 0.28 * hash2(id.xz + id.y)); }` });
    const mesh = new T.InstancedMesh(geometry, material, shells), one = new T.Matrix4(); for (let k = 0; k < shells; k++) mesh.setMatrixAt(k, one);
    mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
  }
  const WIGGLE = 'vec3(0.0, sin(uRun + 0.6) * 0.035, sin(uRun * 0.5) * 0.085) * smoothstep(0.15, -0.6, position.x)';
  function* corgi() {
    const body = (p) => { let d = stick(p, [-0.36, 0.42, 0], [0.3, 0.43, 0], 0.235, 0.215); d = melt(d, ball([p[0], p[1], p[2] * 0.92], -0.42, 0.42, 0, 0.255), 0.12); for (const z of [-0.12, 0.12]) d = melt(d, ball(p, -0.5, 0.34, z, 0.15), 0.08); d = melt(d, stick(p, [0.32, 0.44, 0], [0.47, 0.64, 0], 0.19, 0.15), 0.14); return melt(d, ball(p, -0.66, 0.6, 0, 0.07), 0.1); };
    const coat = (p) => { const heart = 0.27 - Math.abs(p[2]) * 0.55 + (Math.abs(p[2]) > 0.02 ? 0.05 : 0), pants = (-0.44 - p[0]) * 9 + (heart + 0.24 - p[1]) * 5, belly = (0.27 - p[1]) * 9, bib = (p[0] - 0.36) * 7 - (p[1] - 0.52) * 4; return mixed(mixed(tint.fox, tint.deep, (p[1] - 0.6) * 5), tint.milk, Math.max(pants, belly, bib)); };
    const face = (p) => { let d = ball(p, 0, 0, 0, 0.175); d = melt(d, stick(p, [0.1, -0.04, 0], [0.29, -0.07, 0], 0.095, 0.055), 0.07); for (const s of [-1, 1]) { d = melt(d, ball(p, 0.03, -0.06, s * 0.1, 0.1), 0.05); const q = [(p[0] + 0.03) * 1.9, p[1], p[2]]; d = melt(d, stick(q, [0, 0.12, s * 0.105], [-0.02, 0.37, s * 0.185], 0.088, 0.024), 0.04); } return d; };
    const mask = (p, n) => { if (p[1] > 0.14 && n[0] > 0.45) return tint.pink; const blaze = (0.045 - Math.abs(p[2])) * 30 * (p[0] > 0.03 ? 1 : 0), snout = (p[0] - 0.13) * 14, cheek = (-0.06 - p[1]) * 14; return mixed(mixed(tint.fox, tint.deep, (p[1] - 0.18) * 7), tint.milk, Math.max(blaze, snout, cheek)); };
    const root = new T.Group(), torso = new T.Group(), head = new T.Group(); root.add(torso); torso.add(head); head.position.set(0.54, 0.79, 0); head.scale.setScalar(1.32);
    const bodySkin = skin(body, [-0.85, 0.05, -0.42], [0.75, 0.98, 0.42], 0.035, coat); yield; const headSkin = skin(face, [-0.25, -0.25, -0.32], [0.42, 0.46, 0.32], 0.022, mask);
    yield; const furs = [fluffy(bodySkin, 0.075, 34, [-0.9, -0.45, 0], { sway: WIGGLE }), fluffy(headSkin, 0.03, 48, [-0.9, 0.1, 0])]; torso.add(furs[0]); head.add(furs[1]);
    yield; const bits = new Glow.Solid(), orb = (x, y, z, r, c, g = 0) => { bits.move(x, y, z).turned([[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]], 10, c, { glow: g }); };
    orb(0.345, -0.045, 0, 0.034, tint.ink); for (const s of [-1, 1]) { orb(0.148, 0.045, s * 0.088, 0.036, tint.ink); orb(0.176, 0.06, s * 0.094, 0.011, [1, 1, 1], 1); } bits.move(0.25, -0.15, 0).box(0, 0, 0, 0.12, 0.025, 0.07, tint.pink, { bevel: 0.012 });
    const shiny = Glow.clay({ rough: 0.35, grain: 0.05 }), face2 = new T.Mesh(bits.build(), shiny); head.add(face2);
    yield; const paw = (p) => melt(stick(p, [0, 0.02, 0], [0.01, -0.22, 0], 0.085, 0.06), ball(p, 0.045, -0.25, 0, 0.062), 0.05), pawSkin = skin(paw, [-0.16, -0.36, -0.14], [0.18, 0.16, 0.14], 0.028, (p) => mixed(tint.milk, tint.fox, (p[1] + 0.02) * 9)), cloth = Glow.clay({ grain: 0.16, scale: 14, rim: [0.16, 0.1, 0.07] });
    yield; const legs = [[0.3, 0.13], [0.3, -0.13], [-0.42, 0.14], [-0.42, -0.14]].map(([x, z]) => { const leg = new T.Mesh(pawSkin, cloth); leg.position.set(x, 0.32, z); torso.add(leg); return leg; });
    root.traverse((q) => { if (q.isMesh) q.castShadow = true; }); return { root, torso, head, legs, furs };
  }

  const SKY = `varying vec3 vWay; uniform float uTime; ${T ? Glow.NOISE : ''}
    void main() { vec3 d = normalize(vWay); float up = d.y; vec3 c = mix(vec3(1.0, 0.72, 0.50), vec3(0.42, 0.66, 0.86), smoothstep(-0.02, 0.5, up)); vec2 at = d.xz / (max(up, 0.0) + 0.22);
      float puff = fbm(at * 1.5 + uTime * 0.012), lit = fbm(at * 1.5 + vec2(0.12, -0.1) + uTime * 0.012); c = mix(c, mix(vec3(0.98, 0.62, 0.55), vec3(1.25, 1.1, 0.95), smoothstep(-0.12, 0.12, puff - lit + 0.03)), smoothstep(0.5, 0.68, puff) * smoothstep(0.0, 0.12, up));
      float a = atan(d.z, d.x), ridge = 0.05 + 0.035 * sin(a * 5.0) + 0.02 * sin(a * 13.0 + 1.0), far = 0.11 + 0.03 * sin(a * 3.0 + 2.0); c = mix(c, vec3(0.62, 0.55, 0.62), smoothstep(0.004, -0.004, up - far)); c = mix(c, vec3(0.36, 0.47, 0.36), smoothstep(0.004, -0.004, up - ridge)); gl_FragColor = vec4(c, 1.0); }`;

  let stage;
  const open = Demo.art.inParts(function* () {
    if (!T) return null;
    const view = Glow.view({ shadows: true }), map = Glow.view({ shadows: true, levels: 3, samples: 2 }); if (!view) return null;
    yield; const scene = new T.Scene(), camera = new T.PerspectiveCamera(56, W / VIEW, 0.07, 160), above = new T.PerspectiveCamera(30, 1.2, 1, 90), time = { value: 0 };
    const dome = new T.Mesh(new T.SphereGeometry(120, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uTime: time }, vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKY })); scene.add(dome);
    const sun = new T.DirectionalLight(0xffdcae, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
    scene.add(sun, sun.target, new T.HemisphereLight(0xbfd8ff, 0xf0b8a0, 2.1));

    // soft dark places where things meet the floor, painted once from above
    const SPAN = 34, spot = document.createElement('canvas'); spot.width = spot.height = 512;
    { const c = spot.getContext('2d'), at = (v) => (v / SPAN + 0.5) * 512; c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 512); c.filter = 'blur(7px)'; c.fillStyle = 'rgba(70,30,60,0.75)'; for (const [x0, x1, z0, z1] of BLOCKS) c.fillRect(at(x0), at(z0), at(x1) - at(x0), at(z1) - at(z0)); for (const [x, z] of POSTS) { c.beginPath(); c.arc(at(x), at(z), 7, 0, TAU); c.fill(); } }
    const shade = new T.CanvasTexture(spot); shade.flipY = false;

    // floors
    yield; const S = Glow.Solid, floor = new S(), flat = (x0, x1, z0, z1, y, c) => floor.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], c);
    floor.middle = [0, -5, 0]; flat(-16, 13, -12, -3, 0, tint.trim); flat(9, 13, -3, -1, 0, tint.trim); flat(-2, 5, -3, 5, 0, tint.trim); flat(-2, 13, 5, 10, HIGH, tint.trim);
    for (let k = 0; k < 12; k++) { const a = -1 + k * 0.5, b = a + 0.5; floor.face([[9, groundAt(10, a), a], [13, groundAt(10, a), a], [13, groundAt(10, b - 0.001), b], [9, groundAt(10, b - 0.001), b]], tint.trim); }
    const marble = Glow.clay({ rough: 0.28, grain: 0.05, uniforms: { uSpan: { value: SPAN } }, color: `{ vec2 q = vSpot.xz; vec2 f = floor(q * 0.8); float odd = mod(f.x + f.y, 2.0), vein = smoothstep(0.06, 0.0, abs(fbm(q * 1.4 + f * 7.0) - 0.5)); diffuseColor.rgb = mix(vec3(0.93, 0.80, 0.66), vec3(0.24, 0.52, 0.48), odd); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.72, 0.5, 0.42), vec3(0.6, 0.8, 0.74), odd), vein * 0.45); vec2 line = abs(fract(q * 0.8) - 0.5); diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.485, 0.497, max(line.x, line.y)); diffuseColor.rgb *= texture2D(map2, q / uSpan + 0.5).rgb; }` });
    const inner = marble.onBeforeCompile; marble.onBeforeCompile = (shader) => { inner(shader); shader.uniforms.map2 = { value: shade }; shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D map2;'); };
    const ground = new T.Mesh(floor.build(), marble); ground.receiveShadow = true; scene.add(ground);

    // walls with a plinth, a cornice and arches
    yield; const house = new S(); const arch = (x, z, dx, dz, wide, tall, foot, c, out) => { const pts = []; for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; pts.push([x + dx * Math.cos(a) * wide + dz * out, foot + tall + Math.sin(a) * wide, z + dz * Math.cos(a) * wide - dx * out]); } pts.push([x - dx * wide + dz * out, foot, z - dz * wide - dx * out], [x + dx * wide + dz * out, foot, z + dz * wide - dx * out]); const was = house.middle; house.middle = [x - dz * 5, foot, z + dx * 5]; house.face(pts, c); house.middle = was; };
    for (const [x0, x1, z0, z1, top, what] of BLOCKS) {
      if (what === 'hedge') continue; const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
      if (what === 'terrace') { house.box(x, HIGH / 2 - 0.03, z, w, HIGH - 0.02, d, tint.plaster, { bevel: 0 }); house.box(x0 + 0.1, HIGH - 0.09, z, 0.34, 0.2, d, tint.trim, { bevel: 0.03 }); for (let k = 0; k < 3; k++) arch(x0, z0 + 0.9 + k * 1.6, 0, -1, 0.5, 0.7, 0.05, tint.night, 0.02); for (let k = 0; k < 4; k++) arch(-1.1 + k * 1.75, z0, 1, 0, 0.5, 0.7, 0.05, tint.night, 0.02); continue; }
      house.box(x, top / 2, z, w, top, d, tint.plaster, { bevel: 0.02 }); house.box(x, top + 0.06, z, w + 0.26, 0.2, d + 0.26, tint.trim, { bevel: 0.05 }); house.box(x, top - 0.28, z, w + 0.1, 0.1, d + 0.1, tint.gold, { bevel: 0.02 }); house.box(x, 0.2, z, w + 0.12, 0.42, d + 0.12, tint.trim, { bevel: 0.04 });
      const row = (long, dx, dz, sx, sz) => { const n = Math.floor(long / 2.6); for (let k = 0; k < n; k++) { const at = (k + 0.5) / n * long - long / 2, ax = sx + Math.abs(dx) * at, az = sz + Math.abs(dz) * at; arch(ax, az, dx, dz, 0.68, 1.55, 0.7, tint.trim, 0.012); arch(ax, az, dx, dz, 0.55, 1.5, 0.82, mixed(tint.plaster, tint.red, 0.35), 0.024); } };
      if (w > 2.4) { row(w, 1, 0, x, z0); row(w, -1, 0, x, z1); } if (d > 2.4) { row(d, 0, -1, x0, z); row(d, 0, 1, x1, z); }
    }
    house.box(-13.3, 3.7, -3, 2.9, 1, 0.55, tint.plaster); house.box(-13.3, 3.12, -3, 2.9, 0.18, 0.72, tint.gold); // over the door
    for (let k = 0; k < 24; k++) { const x = EDGE + 0.5 + k * 0.63; if (x < 12.8) house.move(x, HIGH, 9.8).turned([[0.09, 0], [0.05, 0.12], [0.11, 0.3], [0.05, 0.5], [0.09, 0.6]], 8, tint.trim); } house.move().box(5.5, HIGH + 0.68, 9.8, 15, 0.14, 0.3, tint.trim);
    yield; const walls = new T.Mesh(house.build(), Glow.clay({ grain: 0.13, scale: 2.2, rim: [0.1, 0.06, 0.05] })); walls.castShadow = walls.receiveShadow = true; scene.add(walls);

    // posts, and arches along the sides of the hall
    yield; const post = new S(); for (const [x, z] of POSTS) { post.move(x, 0, z).turned([[0.36, 0], [0.36, 0.12], [0.3, 0.2], [0.26, 0.28], [0.25, 1.4], [0.205, 3.2], [0.23, 3.24], [0.2, 3.3], [0.3, 3.46], [0.36, 3.5], [0.36, 3.62], [0, 3.62]], 18, [tint.gold, tint.trim, tint.trim, tint.trim, tint.trim, tint.trim, tint.gold, tint.gold, tint.gold, tint.trim, tint.trim]); if (z === -7.5) post.move(x, 3.62, z).turned([[0.16, 0], [0.34, 0.2], [0.36, 0.4], [0.2, 0.62], [0, 0.7]], 14, tint.gold); }
    post.move(); for (const z of [-10.8, -4.4]) post.box(-5, 3.76, z, 17, 0.26, 0.5, tint.trim, { bevel: 0.05 });
    yield; const pillars = new T.Mesh(post.build(), Glow.clay({ rough: 0.5, grain: 0.08, scale: 3, rim: [0.12, 0.08, 0.06] })); pillars.castShadow = pillars.receiveShadow = true; scene.add(pillars);

    // lawn, hedges and orange trees
    yield; const green = new S(); const sheet = (x0, x1, z0, z1, y, step) => { for (let x = x0; x < x1 - 1e-6; x += step) for (let z = z0; z < z1 - 1e-6; z += step) { const a = Math.min(x1, x + step), b = Math.min(z1, z + step); green.middle = [x, y - 9, z]; green.face([[x, y, z], [a, y, z], [a, y, b], [x, y, b]], mixed(tint.lawn, tint.leaf, U.hash(Math.round(x * 3), Math.round(z * 3)) * 0.5)); } green.middle = [0, 0, 0]; };
    sheet(-16, -2, -2.7, 12, 0, 1); for (const [x0, x1, z0, z1, top, what] of BLOCKS) if (what === 'hedge') green.box((x0 + x1) / 2, top / 2, (z0 + z1) / 2, x1 - x0 - 0.1, top - 0.05, z1 - z0 - 0.1, tint.leaf, { bevel: 0.18 });
    const TREES = [[-15.1, 10.6, 0], [-3, 10.9, 0], [-3.1, -1.6, 0], [12.2, -9.2, 0], [12.2, 9.1, HIGH], [4.2, 4.1, 0], [-15.2, 1, 0], [4.1, -11, 0]], fruit = new S();
    for (const [x, z, y] of TREES) { green.move(x, y + 1.75, z).turned([[0, -0.62], [0.45, -0.48], [0.68, 0], [0.48, 0.48], [0, 0.66]], 12, tint.leaf); fruit.move(x, y, z).turned([[0.3, 0], [0.4, 0.5], [0.44, 0.56], [0.3, 0.56], [0.06, 0.5], [0.05, 1.3]], 12, [tint.red, tint.red, tint.trim, tint.night, tint.deep]); for (let k = 0; k < 9; k++) { const a = k * 2.4, h = 0.5 - k * 0.12, r = Math.sqrt(1 - h * h) * 0.72; fruit.move(x + Math.cos(a) * r, y + 1.75 + h * 0.66, z + Math.sin(a) * r).turned([[0, -0.09], [0.08, -0.04], [0.08, 0.04], [0, 0.09]], 8, light('#ff8a1c')); } }
    green.move(-9.5, 2.3, 6.2).turned([[0.9, 0], [0.7, 0.3], [0, 0.34]], 14, tint.leaf);
    for (let k = 0; k < 60; k++) { const x = -15.5 + U.hash(k, 1) * 13, z = -2 + U.hash(k, 2) * 13.5; if (BLOCKS.some(([a, b, c, d]) => x > a - 0.2 && x < b + 0.2 && z > c - 0.2 && z < d + 0.2) || TRACK.list.some((p) => Math.hypot(p.x - x, p.z - z) < 0.6)) continue; fruit.move(x, 0.1, z).turned([[0.01, 0], [0.05, 0.03], [0, 0.05]], 6, [tint.gold, k % 3 ? tint.milk : tint.pink]); }
    yield; const cushion = LAND; fruit.move(cushion - 0.1, 0, 7.6).turned([[0.5, 0.02], [0.95, 0.1], [1.0, 0.2], [0.9, 0.3], [0.3, 0.36], [0, 0.32]], 20, [tint.red, tint.gold, tint.red, tint.red, tint.gold]);
    yield; const plants = fluffy(green.build(), 0.13, 9.5, [0.35, 0.15, 0.2], { shells: 8 }); scene.add(plants);
    const pots = new T.Mesh(fruit.build(), Glow.clay({ rough: 0.6, grain: 0.1 })); pots.castShadow = pots.receiveShadow = true; scene.add(pots);
    yield; const bulk = new T.Mesh(plants.geometry, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); bulk.castShadow = true; scene.add(bulk);

    const land = new T.Mesh(new T.PlaneGeometry(220, 220), Glow.clay({ grain: 0.2, scale: 0.6 })); { const n = land.geometry.attributes.position.count; land.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(Array.from({ length: n }, () => light('#8fae72')).flat()), 3)); land.geometry.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1)); } land.rotation.x = -Math.PI / 2; land.position.y = -0.06; land.receiveShadow = true; scene.add(land);

    // the pool
    const pool = new T.Mesh(new T.PlaneGeometry(5, 4.6), new T.ShaderMaterial({ uniforms: { uTime: time }, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vAt; uniform float uTime; ${Glow.NOISE} void main() { vec2 q = vAt * 2.2 + vec2(noise(vAt * 2.0 + uTime * 0.5), noise(vAt * 2.0 - uTime * 0.4)); float w = 1e3; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = floor(q) + vec2(x, y); vec2 p = c + 0.5 + 0.4 * sin(uTime * 0.9 + 6.28 * vec2(hash(c), hash(c + 9.0))); w = min(w, length(q - p)); } gl_FragColor = vec4(mix(vec3(0.05, 0.42, 0.5), vec3(0.85, 1.1, 1.0), pow(clamp(w, 0.0, 1.0), 5.0)), 1.0); }` })); pool.rotation.x = -Math.PI / 2; pool.position.set(1.5, 0.12, 1.2); scene.add(pool);
    const rimStone = new S(); for (const [x, z, w, d] of [[1.5, -1.25, 5.6, 0.3], [1.5, 3.65, 5.6, 0.3], [-1.15, 1.2, 0.3, 5], [4.15, 1.2, 0.3, 5]]) rimStone.box(x, 0.14, z, w, 0.28, d, tint.trim, { bevel: 0.06 }); const edgeStone = new T.Mesh(rimStone.build(), Glow.clay({ rough: 0.5, grain: 0.08 })); edgeStone.castShadow = edgeStone.receiveShadow = true; scene.add(edgeStone);

    // peacocks: the tail is a fan of a dozen feathers that opens when you look
    yield; const plume = GL.canvasTex(96, 384, (c) => { c.clearRect(0, 0, 96, 384); const g = c.createLinearGradient(0, 384, 0, 0); g.addColorStop(0, '#0e6b5c'); g.addColorStop(1, '#2fae6c'); c.strokeStyle = g; c.lineWidth = 3; for (let y = 60; y < 380; y += 7) for (const s of [-1, 1]) { const w = 44 * Math.min(1, (400 - y) / 260 + 0.25); c.beginPath(); c.moveTo(48, y + 14); c.quadraticCurveTo(48 + s * w * 0.6, y, 48 + s * w, y - 14); c.stroke(); } for (const [r, col, dy] of [[45, '#2fae6c', 0], [35, '#c98a2a', 2], [27, '#1fb7b4', 4], [17, '#1b2c9c', 8]]) { c.fillStyle = col; c.beginPath(); c.ellipse(48, 50 + dy, r * 0.92, r * 1.05, 0, 0, TAU); c.fill(); } c.strokeStyle = '#f4e3b0'; c.lineWidth = 3; c.beginPath(); c.moveTo(48, 380); c.lineTo(48, 74); c.stroke(); });
    const featherShape = new T.PlaneGeometry(0.42, 1.6); featherShape.translate(0, 0.8, 0); const featherLook = new T.MeshStandardMaterial({ map: plume, side: T.DoubleSide, alphaTest: 0.35, roughness: 0.55, emissive: 0x0c3a34, emissiveIntensity: 0.6 });
    yield; const birdShape = skin((p) => { let d = stick(p, [-0.12, 0.34, 0], [0.12, 0.42, 0], 0.17, 0.15); d = melt(d, stick(p, [0.14, 0.46, 0], [0.24, 0.86, 0], 0.09, 0.05), 0.1); return melt(d, ball(p, 0.27, 0.92, 0, 0.075), 0.05); }, [-0.4, 0.08, -0.26], [0.46, 1.08, 0.26], 0.04, (p) => mixed(tint.blue, tint.teal, (0.4 - p[1]) * 4 - p[0]));
    yield; const silk = Glow.clay({ rough: 0.35, grain: 0.12, rim: [0.1, 0.4, 0.6] }), birds = BIRDS.map(([x, y, z], k) => {
      const root = new T.Group(); root.position.set(x, y, z); const near = TRACK.list.reduce((a, p) => { const d = Math.hypot(p.x - x, p.z - z); return d < a[0] ? [d, p] : a; }, [99, null])[1]; root.rotation.y = -Math.atan2(near.z - z, near.x - x); root.scale.setScalar(1.15);
      const bits = new S(); bits.move(0.35, 0.91, 0).box(0.02, 0, 0, 0.1, 0.03, 0.03, tint.gold, { bevel: 0.01 }); for (const s of [-1, 1]) { bits.move(0.31, 0.94, s * 0.06).box(0, 0, 0, 0.03, 0.03, 0.02, tint.milk, { bevel: 0.005 }); bits.move(0, 0.1, s * 0.07).box(0, 0, 0, 0.03, 0.24, 0.03, tint.gold, { bevel: 0.005 }); } for (let q = 0; q < 4; q++) bits.move(0.2 + q * 0.03, 1.05 + 0.02 * q, 0).box(0, 0, 0, 0.012, 0.14, 0.012, tint.teal, { bevel: 0.002 });
      const fan = Array.from({ length: 15 }, (_, q) => { const f = new T.Mesh(featherShape, featherLook); f.position.set(-0.2 - q % 2 * 0.012, 0.42, 0); f.castShadow = true; root.add(f); return f; });
      for (const g of [birdShape, bits.build()]) { const m = new T.Mesh(g, silk); m.castShadow = true; root.add(m); } root.userData = { fan, turn: root.rotation.y }; scene.add(root); return root;
    });

    // the butterfly the dog runs after
    // one wing, as a fan of triangles from its root: a big upper lobe and a small lower one
    const rim = [[0, 0], [0.04, 0.16], [0.14, 0.27], [0.27, 0.31], [0.33, 0.25], [0.31, 0.14], [0.22, 0.05], [0.13, 0.01], [0.22, -0.04], [0.23, -0.13], [0.17, -0.2], [0.09, -0.19], [0.03, -0.09]], wing = new T.BufferGeometry(), corners = rim.slice(1, -1).flatMap((q, k) => [[0, 0], q, rim[k + 2]]);
    wing.setAttribute('position', new T.BufferAttribute(new Float32Array(corners.flatMap((q) => [...q, 0])), 3)); wing.computeVertexNormals();
    const wingLook = new T.MeshStandardMaterial({ color: 0x3f8cff, emissive: 0x2a6cff, emissiveIntensity: 0.9, side: T.DoubleSide }), moth = new T.Group(), wings = [1, -1].map((s) => { const m = new T.Mesh(wing, wingLook); m.scale.x = s; moth.add(m); m.castShadow = true; return m; }); moth.scale.setScalar(0.8); { const trunk = new T.Mesh(new T.BoxGeometry(0.03, 0.3, 0.03), new T.MeshStandardMaterial({ color: 0x1a1420 })); moth.add(trunk); } scene.add(moth);

    // the bee that films all this, seen only from above
    yield; const bee = new T.Group(), fuzz = fluffy(skin((p) => ball([p[0] * 0.78, p[1], p[2]], 0, 0, 0, 0.3), [-0.5, -0.4, -0.4], [0.5, 0.4, 0.4], 0.05, (p) => (Math.sin(p[0] * 17 + 0.6) > 0 ? tint.honey : tint.night)), 0.05, 26, [-0.4, 0, 0], { shells: 8 }); bee.add(fuzz);
    yield; const kit = new S(); kit.box(0.5, 0.12, 0, 0.42, 0.34, 0.26, tint.night); kit.box(0.76, 0.12, 0, 0.16, 0.2, 0.2, tint.stone); for (const x of [0.4, 0.68]) kit.box(x, 0.42, 0, 0.27, 0.27, 0.1, tint.red, { bevel: 0.08 }); const gear = new T.Mesh(kit.build(), Glow.clay({ rough: 0.4, grain: 0.05 })); gear.castShadow = true; bee.add(gear);
    const beeWings = [1, -1].map((s) => { const m = new T.Mesh(new T.CircleGeometry(0.3, 16), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: T.DoubleSide, depthWrite: false })); m.scale.set(0.6, 1.2, 1); m.position.set(-0.05, 0.32, s * 0.3); m.rotation.x = Math.PI / 2; bee.add(m); return m; }); bee.scale.setScalar(1.35); scene.add(bee);
    yield; const dog = yield* corgi(); scene.add(dog.root); const lines = Glow.lines(40, 232, 182), dots = Glow.sprites(160); scene.add(lines, dots);
    return (stage = { view, map, scene, camera, above, time, sun, dome, plants, birds, moth, wings, bee, beeWings, fuzz, dog, lines, dots, small: document.createElement('canvas') });
  });

  // ---------------------------------------------------------------- posing
  function poseDog(rig, S, t) {
    const p = onTrack(S.s), run = S.s * 4.1, g = [Math.sin(run), Math.sin(run + 0.5), Math.sin(run + Math.PI), Math.sin(run + Math.PI + 0.5)], air = p.air != null && p.air < 1, hop = air ? 0 : 0.07 * Math.abs(Math.sin(run + 0.4)), next = onTrack(S.s + 0.6), bend = clamp(wrap(next.way - p.way) * 0.9, -0.5, 0.5);
    rig.root.position.set(p.x, p.y + hop, p.z); rig.root.rotation.set(0, -p.way, 0); rig.root.scale.setScalar(1.15);
    const tilt = air ? lerp(0.35, -0.5, p.air) : Math.atan2(next.y - p.y, 0.6) * (p.y > 0 && p.y < HIGH ? 1 : 0) + 0.09 * Math.sin(run + 0.9); rig.torso.rotation.set(-bend * 0.5, 0, tilt); rig.torso.position.y = 0;
    rig.legs.forEach((leg, k) => { leg.rotation.z = air ? (k < 2 ? 1.1 : -1.1) : g[k] * 0.95; leg.position.y = 0.32 + (air ? 0 : Math.max(0, Math.cos(run + (k > 1 ? Math.PI : 0))) * 0.05); });
    rig.head.rotation.set(0, -bend * 0.8, -tilt * 0.7 + 0.06 * Math.sin(run + 2)); rig.head.position.y = 0.79 + 0.015 * Math.sin(run); rig.furs[0].material.uniforms.uRun.value = run * 2;
    const q = onTrack(S.s + 2.3); return { p, moth: [q.x + 0.25 * Math.sin(t * 3.1), q.y + 1.15 + 0.22 * Math.sin(t * 4.7) + (q.air > 0 && q.air < 1 ? 0.4 : 0), q.z + 0.25 * Math.cos(t * 2.6), q.way] };
  }

  const inView = T && new T.Vector3();
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const t = S.t, rig = S.rig; s.time.value = t; const { p, moth } = poseDog(s.dog, S, t);
    s.moth.position.set(...moth.slice(0, 3)); s.moth.rotation.set(-0.5, Math.PI / 2 - moth[3], 0, 'YXZ'); const flap = Math.sin(t * 26) * 0.95; s.wings[0].rotation.y = -flap; s.wings[1].rotation.y = flap;
    s.sun.position.set(p.x - 9, p.y + 11, p.z + 7.5); s.sun.target.position.set(p.x, p.y, p.z);
    s.birds.forEach((b, k) => { const open2 = ease(S.birds[k].open); b.userData.fan.forEach((f, q) => { const u = q / 14 * 2 - 1; f.rotation.set(0, Math.PI / 2, 0); f.rotation.order = 'YXZ'; f.rotation.z = lerp(u * 0.12, u * 1.62, open2); f.rotation.x = lerp(1.95, 0.16, open2) + 0.03 * Math.sin(t * 9 + q) * open2; const g = lerp(0.8, 1.05, open2); f.scale.set(g, g, g); }); b.rotation.z = 0.03 * Math.sin(t * 2 + k); });
    s.camera.position.set(...rig.at); s.camera.lookAt(rig.eye[0], rig.eye[1] + 0.35, rig.eye[2]); s.camera.rotateZ(rig.roll); s.dome.position.copy(s.camera.position); s.camera.updateMatrixWorld();
    s.bee.visible = false; s.lines.visible = false; s.dots.begin(); for (const e of S.bits) s.dots.put(...e.at, e.size, e.tint, Math.min(1, (1 - e.t / e.long) * 2), e.kind, { solid: 1, turn: e.t * 6 + e.at[0] }); s.dots.end();
    const close = Math.min(1, rig.dist / 1.4); s.dog.furs.forEach((f) => { f.count = close < 0.9 ? 6 : SHELLS; });
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.2, expose: 0.78, time: t });

    // the same moment from above, with the bee and what it feels for. A small picture, so every second frame is enough
    const [mx, my, mw, mh] = MAP, sharp = Math.min(2, ctx.getTransform().a || 1), small = s.small, sm = small.getContext('2d'); s.odd = !s.odd;
    const copy = () => { ctx.save(); ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.clip(); ctx.drawImage(small, mx, my, mw, mh); ctx.restore(); };
    if (s.odd && small.width === Math.round(mw * sharp) && Math.abs(t - s.drawn) < 0.1) { copy(); return; } s.drawn = t; if (small.width !== Math.round(mw * sharp)) { small.width = Math.round(mw * sharp); small.height = Math.round(mh * sharp); } s.bee.visible = s.lines.visible = true; s.bee.position.set(rig.at[0], rig.at[1] + 0.1 + 0.05 * Math.sin(t * 7), rig.at[2]); s.bee.rotation.y = -rig.yaw; s.beeWings.forEach((q, k) => { q.rotation.x = Math.PI / 2 + (k ? 1 : -1) * (0.3 + 0.5 * Math.sin(t * 60)); });
    const mid = [lerp(p.x, rig.at[0], 0.4), p.y, lerp(p.z, rig.at[2], 0.4)]; S.mid = S.mid ? S.mid.map((v, k) => toward(v, mid[k], 5, S.lag)) : mid; s.above.position.set(S.mid[0], S.mid[1] + 21, S.mid[2] + 6.5); s.above.lookAt(...S.mid); s.above.updateMatrixWorld();
    const l = s.lines; l.begin(); const from = rig.eye, end = (a, d) => { const v = back(a, rig.pitch); return from.map((q, k) => q + v[k] * d); };
    for (const [a, d] of rig.feel) l.put(from, end(rig.yaw + a, d), 2, d < FAR - 0.05 ? [2.2, 0.35, 0.5] : [0.3, 1.9, 0.9], 0.8, 0.9);
    l.put(from, [rig.at[0], rig.at[1], rig.at[2]], 3, rig.hit === 'post' && !S.on.posts ? [2.4, 0.3, 0.4] : [2, 1.9, 1.5], 0.9); if (rig.hit && !S.on.feel) l.put([rig.at[0], rig.at[1], rig.at[2]], end(rig.yaw, FAR), 2, [2.4, 0.3, 0.4], 0.55); l.end();
    const auto = s.view.r.shadowMap.autoUpdate; s.view.r.shadowMap.autoUpdate = false; sm.setTransform(sharp, 0, 0, sharp, 0, 0); s.map.draw(sm, s.scene, s.above, [0, 0, mw, mh], { glow: 0.2, expose: 0.8, time: t }); copy(); s.view.r.shadowMap.autoUpdate = auto; S.lag = 0;
  }

  // ---------------------------------------------------------------- the panel: from above, and six rules with what one lap costs
  const MAP = [12, VIEW + 12, 232, PANEL - 24], ROW = (k) => [256, VIEW + 10 + k * 31, W - 256 - 12, 29], inside = ([x, y, w, h], m) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  function panel(ctx, S) {
    const n = lap(S.on);
    RULES.forEach((r, k) => {
      const [x, y, w, h] = ROW(k), on = S.on[r.k], bad = fault[r.k](n), hot = S.hot[r.k] || 0; ctx.fillStyle = S.hover === k ? C.grid : C.bg2; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
      if (hot > 0) { ctx.globalAlpha = Math.min(1, hot) * 0.35; ctx.fillStyle = C.bad; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.fillStyle = on ? C.good : C.line; ctx.beginPath(); ctx.roundRect(x + 9, y + 6, 31, 17, 9); ctx.fill(); U.circle(ctx, x + 17.5 + (on ? 14 : 0), y + 14.5, 6.4, C.ink);
      U.text(ctx, r.name, x + 50, y + 20, on ? C.ink : C.mute, 14.5); U.text(ctx, r.show(n), x + w - 11, y + 20, bad ? C.bad : C.good, 14.5, 'right');
    });
  }

  const TOUR = [all(true), all(false), { ...all(true), posts: false }, { ...all(true), hand: false }, { ...all(true), follow: false }];
  const SAY = { wall: 'It hit a wall and jumped at you', post: 'A post made it jump', fight: 'You push, it pushes back', blind: 'Where is it running to?', unseen: 'What is down there?', sway: '' };
  const OF = { wall: 'feel', post: 'posts', fight: 'hand', blind: 'follow', unseen: 'edge', sway: 'still' };
  const START = 1;

  define('camera-mistakes', {
    h: H, params: [],
    hint: 'Drag the picture, or use the left and right arrow keys, to turn the camera. Hold a peacock in view and it opens its tail. Tap a rule to switch it off. The words beside each rule are counted over one whole lap, run out of sight with the same pushes of the camera every time.',
    modelNote: 'The rules follow John Nesky’s talk. The distances, speeds and delays are chosen for this palace, and the six rules are far from his whole list. A count of a jump means the camera moved closer by more than 45 cm in one frame.',
    play: { controls: 'drag to look for peacocks', tap: 'Look' },
    init() { const on = all(true), rig = newRig(START); stepRig(rig, START, 0, on, 1 / 60); return { t: 0, lag: 0, s: START, rig, on, tour: 0, laps: 0, hot: {}, note: null, bits: [], birds: BIRDS.map(() => ({ open: 0, look: 0, seen: false })), hover: -1, push: 0, flash: 0 }; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt; S.lag += dt; S.hover = m.inside ? RULES.findIndex((_, k) => inside(ROW(k), m)) : -1;
      if (m.clicked && !I.auto) { if (S.hover >= 0) { const k = RULES[S.hover].k; S.on = { ...S.on, [k]: !S.on[k] }; S.mine = true; S.note = null; } else if (m.y < VIEW) { S.drag = m.x; S.mine = true; } }
      if (!m.down) S.drag = null;
      let push = 0;
      if (I.auto) push = handAt(S.s); else { if (S.drag != null) { push = clamp((m.x - S.drag) / 14, -1, 1); S.drag = toward(S.drag, m.x, 9, dt); if (Math.abs(push) < 0.12) push = 0; } if (I.keys.has('ArrowLeft') || I.keys.has('KeyA')) push = -1; if (I.keys.has('ArrowRight') || I.keys.has('KeyD')) push = 1; }
      if (S.wasAuto === false && I.auto) S.mine = false; S.wasAuto = I.auto; S.push = toward(S.push, push, 14, dt);
      const was = Math.floor(S.s / TRACK.long), say = (k, v) => { if (k === 'sway') return; S.hot[OF[k]] = 1.6; if (k === 'fight' || k === 'blind') { S[k] = (S[k] || 0) + v; if (S[k] < 0.35) return; } S.note = { text: SAY[k], t: 0 }; };
      S.s += PACE * dt; stepRig(S.rig, S.s, push, S.on, Math.max(dt, 1e-4), say); for (const k of ['fight', 'blind']) S[k] = Math.max(0, (S[k] || 0) - dt * 0.4); if (!S.on.still) S.hot.still = 0.6;
      if (Math.floor(S.s / TRACK.long) !== was && I.auto && !S.mine) { S.tour = (S.tour + 1) % TOUR.length; S.on = TOUR[S.tour]; S.note = null; }
      for (const k of Object.keys(S.hot)) S.hot[k] -= dt; if (S.note && (S.note.t += dt) > 1.7) S.note = null;

      // a peacock opens when it stays in the picture for a moment
      const { at, eye } = S.rig, look = [eye[0] - at[0], eye[1] + 0.35 - at[1], eye[2] - at[2]], ll = Math.hypot(...look);
      S.birds.forEach((b, k) => {
        const q = BIRDS[k], to = [q[0] - at[0], q[1] + 0.8 - at[1], q[2] - at[2]], len = Math.hypot(...to), cos = (to[0] * look[0] + to[1] * look[1] + to[2] * look[2]) / len / ll, sees = len < 14 && cos > 0.82 && reach(at, to.map((v) => v / len), len - 0.8, { pad: 0 }) > len - 0.9;
        b.look = sees ? b.look + dt : Math.max(0, b.look - dt); if (b.look > 0.45 && !b.seen) { b.seen = true; b.rest = 0; S.flash = 1; for (let i = 0; i < 26; i++) S.bits.push({ at: [q[0], q[1] + 0.9, q[2]], v: [(Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4], t: 0, long: 1 + Math.random(), size: 0.05 + Math.random() * 0.05, tint: [tint?.gold, tint?.teal, tint?.blue][i % 3] || [1, 1, 1], kind: 2 }); }
        b.open = clamp(b.open + (b.seen ? dt * 1.8 : -dt), 0, 1);
      });
      if (S.birds.every((b) => b.seen) && (S.done = (S.done || 0) + dt) > 6) { S.done = 0; S.birds.forEach((b) => { b.seen = false; b.look = 0; }); }
      for (const e of S.bits) { e.t += dt; e.v[1] -= 4 * dt; e.at = e.at.map((v, k) => v + e.v[k] * dt); } S.bits = S.bits.filter((e) => e.t < e.long);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); panel(ctx, S); if (!stage) return;
      const off = RULES.filter((r) => !S.on[r.k]), text = off.length === 0 ? 'Nobody notices this camera' : off.length === 6 ? 'Every rule off' : off.length === 1 ? `Off: ${off[0].name.toLowerCase()}` : `${off.length} rules off`;
      pill(ctx, 12, 12, text, { size: 16, color: off.length ? C.bad : C.good }); const seen = S.birds.filter((b) => b.seen).length; pill(ctx, W - 12, 12, `Peacocks ${seen} of 6`, { size: 16, align: 'right', color: seen ? C.teal : C.line });
      if (S.note) { ctx.globalAlpha = Math.min(1, (1.7 - S.note.t) * 4); pill(ctx, W / 2, 58, S.note.text, { size: 18, align: 'center', color: C.bad }); ctx.globalAlpha = 1; }
      if (Math.abs(S.push) > 0.08) { const x = W / 2, y = VIEW - 34; ctx.globalAlpha = Math.min(1, Math.abs(S.push) * 3); ctx.fillStyle = C.bg + 'cc'; ctx.beginPath(); ctx.roundRect(x - 46, y - 20, 92, 40, 20); ctx.fill(); ctx.fillStyle = C.line; ctx.fillRect(x - 30, y - 1.5, 60, 3); U.circle(ctx, x + S.push * 28, y, 12, C.ink); if (S.hot.hand > 0) { U.arrow(ctx, x + S.push * 28, y - 30, x - S.push * 24, y - 30, C.bad, 3); } ctx.globalAlpha = 1; }
    },
  });
})();
