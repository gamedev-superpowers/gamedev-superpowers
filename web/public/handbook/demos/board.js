// needs: glow
// Balancing with player data: a thousand wooden players climb a staircase of five monsters, each with a card. Whoever
// loses lies down on that step, so the board is the data. The crown has the best win rate because only players who
// passed three monsters are offered it, and the board shows that: nobody who holds one lies on the lower steps.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 372, PANEL = 244, H = VIEW + PANEL, TAU = Math.PI * 2;
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the game. The board and the numbers use the same runs
  const PLAYERS = 1000, CROWN = 5, FIGHTS = [1.42, 1.40, 1.34, 1.26, 1.20], LATE = 3, UNIT = 0.21, WON = FIGHTS.length;
  // num is printed on the card. A card at its fair number neither helps nor hurts next to the others.
  const CARDS = [
    { name: 'Axe', num: 8, fair: 5, look: 0.1, color: '#ff4b3a' },
    { name: 'Boots', num: 5, fair: 5, look: 1.75, color: '#4fa8ff' },
    { name: 'Shield', num: 5, fair: 5, look: 0.45, color: '#5fd38a' },
    { name: 'Potion', num: 4, fair: 4, look: 0.3, color: '#b783ff' },
    { name: 'Spoon', num: 1, fair: 5, look: -0.35, color: '#ff9ecb' },
    { name: 'Crown', num: 6, fair: 6, look: 0.35, color: '#ffc93c' },
  ];
  const sure = (x) => 1 / (1 + Math.exp(-x));
  const gain = (nums, c) => nums[c] - CARDS[c].fair;
  const want = (nums, c) => CARDS[c].look + 0.52 * gain(nums, c);

  function play(random, nums) {
    const deck = [0, 1, 2, 3, 4], offer = [];
    for (let k = 0; k < 3; k++) offer.push(deck.splice(Math.floor(random() * deck.length), 1)[0]);
    const pull = offer.map((c) => Math.exp(want(nums, c)));
    let r = random() * (pull[0] + pull[1] + pull[2]), at = 0; while (at < 2 && (r -= pull[at]) > 0) at++;
    const run = { card: offer[at], offer, sawCrown: false, crown: false, stop: WON };
    let power = (random() + random() - 1) * 0.5 + gain(nums, run.card) * UNIT;
    for (let k = 0; k < WON; k++) {
      if (k === LATE) { run.sawCrown = true; run.crown = random() < sure(want(nums, CROWN)); if (run.crown) power += gain(nums, CROWN) * UNIT; }
      if (random() > sure(FIGHTS[k] + power)) { run.stop = k; break; }
    }
    return run;
  }
  const holds = (run, c) => (c === CROWN ? run.crown : run.card === c), offered = (run, c) => (c === CROWN ? run.sawCrown : run.offer.includes(c));
  const blank = () => ({ runs: 0, wins: 0, cards: CARDS.map(() => ({ seen: 0, took: 0, won: 0, wonWithout: 0 })) });
  function tally(sum, run) {
    const won = run.stop === WON; sum.runs++; sum.wins += won;
    sum.cards.forEach((s, c) => { if (!offered(run, c)) return; s.seen++; if (holds(run, c)) { s.took++; s.won += won; } else s.wonWithout += won; });
  }
  const read = (s) => { const passed = s.seen - s.took; return { pick: s.took / (s.seen || 1), win: s.won / (s.took || 1), without: s.wonWithout / (passed || 1), n: s.took, passed }; };
  // Wilson interval: the range a share of wins may really have after n games.
  function range(p, n) { if (!n) return [0, 1]; const z = 1.96, d = 1 + z * z / n, m = p + z * z / (2 * n), s = z * Math.sqrt((p * (1 - p) + z * z / (4 * n)) / n); return [(m - s) / d, (m + s) / d]; }
  // What no real team has: the truth. A card is fair within one point of the number that makes it even with the rest.
  function truth(nums) {
    const random = U.rng(99), sum = blank(); for (let k = 0; k < 6000; k++) tally(sum, play(random, nums));
    return sum.cards.map((s, c) => (gain(nums, c) > 1 ? 'strong' : gain(nums, c) < -1 ? 'weak' : read(s).pick < 0.1 ? 'unused' : 'fine'));
  }

  // ---------------------------------------------------------------- tokens: flat shapes cut out of wood
  // Records a drawn outline as points, counterclockwise and without doubles.
  function outline(draw, smooth) {
    let list = [], x = 0, y = 0; const put = (a, b) => { if (!list.length || Math.hypot(a - x, b - y) > 1e-4) list.push([a, b]); x = a; y = b; }, curve = (n, f) => { for (let k = 1; k <= n; k++) put(...f(k / n)); };
    draw({
      moveTo: put, lineTo: put, closePath() {},
      quadraticCurveTo(a, b, c, d) { const p = x, q = y; curve(smooth, (t) => [(1 - t) ** 2 * p + 2 * t * (1 - t) * a + t * t * c, (1 - t) ** 2 * q + 2 * t * (1 - t) * b + t * t * d]); },
      bezierCurveTo(a, b, c, d, e, f) { const p = x, q = y; curve(smooth + 2, (t) => { const u = 1 - t, w = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3]; return [w[0] * p + w[1] * a + w[2] * c + w[3] * e, w[0] * q + w[1] * b + w[2] * d + w[3] * f]; }); },
      arc(a, b, r, from, to, r2 = r) { const n = Math.max(6, Math.round(smooth * 2 * Math.abs(to - from) / Math.PI)); for (let k = 0; k <= n; k++) { const q = from + (to - from) * k / n; put(a + Math.cos(q) * r, b + Math.sin(q) * r2); } },
    });
    if (Math.hypot(list[0][0] - x, list[0][1] - y) < 1e-4) list.pop();
    const area = list.reduce((sum, [p, q], k) => { const [r, t] = list[(k + 1) % list.length]; return sum + p * t - r * q; }, 0);
    return area < 0 ? list.reverse() : list;
  }
  // Cuts a flat outline into triangles by taking off one corner after another.
  function triangles(list) {
    const left = list.map((_, k) => k), out = [], cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let guard = 0; left.length > 3 && guard < 4000; guard++) {
      const n = left.length, k = left.findIndex((_, i) => { const [a, b, c] = [left[(i + n - 1) % n], left[i], left[(i + 1) % n]].map((v) => list[v]); return cross(a, b, c) > 1e-9 && !left.some((v) => { const p = list[v]; return p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0; }); });
      const i = k < 0 ? 0 : k; out.push([left[(i + n - 1) % n], left[i], left[(i + 1) % n]]); left.splice(i, 1);
    }
    return [...out, left];
  }
  function token(layers) {
    const all = { position: [], normal: [], color: [], glow: [] };
    for (const { draw, deep = 0.2, z = 0, color, edge = 0.025, glow = 0, smooth = 6 } of layers) {
      const list = outline(draw, smooth), n = list.length, tint = light(color), put = (x, y, h, a, b, c) => { all.position.push(x, y, h + z); all.normal.push(a, b, c); all.color.push(...tint); all.glow.push(glow); };
      const side = list.map((p, k) => { const q = list[(k + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, (p[0] - q[0]) / l]; });
      const corner = list.map((_, k) => { const a = side[(k + n - 1) % n], b = side[k], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1, far = Math.min(1.8, 2 / l); return [x / l, y / l, far, a[0] * b[0] + a[1] * b[1]]; });
      const inner = list.map((p, k) => [p[0] - corner[k][0] * edge * corner[k][2], p[1] - corner[k][1] * edge * corner[k][2]]), h = deep / 2, low = h - edge;
      for (const [a, b, c] of triangles(inner)) { for (const k of [a, b, c]) put(inner[k][0], inner[k][1], h, 0, 0, 1); if (z <= 0) for (const k of [c, b, a]) put(inner[k][0], inner[k][1], -h, 0, 0, -1); }
      for (let k = 0; k < n; k++) {
        const m = (k + 1) % n, bend = (q) => (corner[q][3] > 0.5 ? corner[q] : side[k]), A = bend(k), B = bend(m), p = list[k], q = list[m], s = Math.SQRT1_2;
        const quad = (rows) => { const [a, b, c, d] = rows; for (const v of [a, b, c, a, c, d]) put(...v); };
        quad([[p[0], p[1], -low, A[0], A[1], 0], [q[0], q[1], -low, B[0], B[1], 0], [q[0], q[1], low, B[0], B[1], 0], [p[0], p[1], low, A[0], A[1], 0]]);
        quad([[p[0], p[1], low, A[0] * s, A[1] * s, s], [q[0], q[1], low, B[0] * s, B[1] * s, s], [...inner[m], h, B[0] * s, B[1] * s, s], [...inner[k], h, A[0] * s, A[1] * s, s]]);
        if (z <= 0) quad([[...inner[k], -h, A[0] * s, A[1] * s, -s], [...inner[m], -h, B[0] * s, B[1] * s, -s], [q[0], q[1], -low, B[0] * s, B[1] * s, -s], [p[0], p[1], -low, A[0] * s, A[1] * s, -s]]);
      }
    }
    const g = new T.BufferGeometry(); for (const [name, list] of Object.entries(all)) g.setAttribute(name, new T.BufferAttribute(new Float32Array(list), name === 'glow' ? 1 : 3));
    return g;
  }
  const disc = (x, y, r, ry = r) => (s) => s.arc(x, y, r, 0, TAU, ry);
  const MAN = (s) => {
    s.moveTo(-0.40, 0); s.lineTo(-0.13, 0); s.quadraticCurveTo(-0.08, 0.20, 0, 0.21); s.quadraticCurveTo(0.08, 0.20, 0.13, 0); s.lineTo(0.40, 0); s.quadraticCurveTo(0.36, 0.26, 0.22, 0.42);
    s.quadraticCurveTo(0.50, 0.44, 0.51, 0.55); s.quadraticCurveTo(0.50, 0.68, 0.17, 0.70); s.arc(0, 0.82, 0.185, -0.7, Math.PI + 0.7); s.quadraticCurveTo(-0.50, 0.68, -0.51, 0.55); s.quadraticCurveTo(-0.50, 0.44, -0.22, 0.42); s.quadraticCurveTo(-0.36, 0.26, -0.40, 0);
  };
  const HAT = (s) => { s.moveTo(-0.19, 0.93); s.lineTo(-0.26, 1.24); s.lineTo(-0.11, 1.10); s.lineTo(0, 1.30); s.lineTo(0.11, 1.10); s.lineTo(0.26, 1.24); s.lineTo(0.19, 0.93); s.closePath(); };
  const poly = (...p) => (s) => { s.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) s.lineTo(p[k], p[k + 1]); s.closePath(); };
  const eyes = (x, y, r, z, white = '#fff8ea') => [-1, 1].flatMap((d) => [{ draw: disc(d * x, y, r), deep: 0.05, z, color: white, edge: 0.01 }, { draw: disc(d * x * 0.88, y - r * 0.12, r * 0.52), deep: 0.05, z: z + 0.025, color: '#1c1420', edge: 0.01 }]);
  const teeth = (x, y, n, w, h, z) => Array.from({ length: n }, (_, k) => { const a = x + (k - (n - 1) / 2) * w; return { draw: poly(a - w * 0.42, y, a + w * 0.42, y, a, y - h), deep: 0.05, z, color: '#fff8ea', edge: 0.006 }; });
  const MONSTERS = [
    () => token([{ draw: (s) => { s.moveTo(-0.62, 0); s.bezierCurveTo(-0.72, 0.30, -0.46, 0.78, 0, 0.82); s.bezierCurveTo(0.46, 0.78, 0.72, 0.30, 0.62, 0); s.closePath(); }, deep: 0.34, color: '#67c23f', edge: 0.06 }, ...eyes(0.21, 0.46, 0.13, 0.18), { draw: disc(0, 0.22, 0.17, 0.07), deep: 0.04, z: 0.17, color: '#1d4a1a', edge: 0.01 }, { draw: disc(-0.30, 0.66, 0.07, 0.04), deep: 0.04, z: 0.17, color: '#d6ff9e', edge: 0.01 }]),
    () => token([{ draw: (s) => { s.moveTo(0, 0.95); s.lineTo(0.16, 1.12); s.lineTo(0.27, 0.86); s.quadraticCurveTo(0.66, 1.10, 1.05, 0.96); s.quadraticCurveTo(0.90, 0.70, 0.96, 0.44); s.quadraticCurveTo(0.76, 0.56, 0.62, 0.36); s.quadraticCurveTo(0.46, 0.50, 0.30, 0.34); s.quadraticCurveTo(0, 0.08, -0.30, 0.34); s.quadraticCurveTo(-0.46, 0.50, -0.62, 0.36); s.quadraticCurveTo(-0.76, 0.56, -0.96, 0.44); s.quadraticCurveTo(-0.90, 0.70, -1.05, 0.96); s.quadraticCurveTo(-0.66, 1.10, -0.27, 0.86); s.lineTo(-0.16, 1.12); s.closePath(); }, deep: 0.26, color: '#6a4bb8', edge: 0.045 }, ...eyes(0.14, 0.70, 0.105, 0.14, '#ffe89a'), ...teeth(0, 0.50, 2, 0.17, 0.12, 0.14), { draw: poly(-0.05, 0.02, 0.05, 0.02, 0.05, 0.3, -0.05, 0.3), deep: 0.10, color: '#3d2a1c' }, { draw: disc(0, 0.03, 0.30, 0.05), deep: 0.30, color: '#3d2a1c' }]),
    () => token([{ draw: (s) => { s.moveTo(-0.26, 0); s.quadraticCurveTo(-0.16, 0.30, -0.24, 0.55); s.lineTo(0.24, 0.55); s.quadraticCurveTo(0.16, 0.30, 0.26, 0); s.closePath(); }, deep: 0.26, color: '#ffe9c9', edge: 0.05 }, { draw: (s) => { s.moveTo(-0.72, 0.52); s.bezierCurveTo(-0.74, 1.22, 0.74, 1.22, 0.72, 0.52); s.quadraticCurveTo(0, 0.38, -0.72, 0.52); }, deep: 0.38, color: '#e8443c', edge: 0.06 }, { draw: disc(-0.34, 0.76, 0.13, 0.12), deep: 0.05, z: 0.19, color: '#fff4e0', edge: 0.01 }, { draw: disc(0.08, 0.90, 0.10, 0.09), deep: 0.05, z: 0.19, color: '#fff4e0', edge: 0.01 }, { draw: disc(0.42, 0.68, 0.11, 0.10), deep: 0.05, z: 0.19, color: '#fff4e0', edge: 0.01 }, ...eyes(0.10, 0.34, 0.065, 0.14), { draw: poly(-0.20, 0.45, -0.03, 0.40, -0.03, 0.44, -0.20, 0.49), deep: 0.05, z: 0.15, color: '#3a1512', edge: 0.005 }, { draw: poly(0.20, 0.45, 0.03, 0.40, 0.03, 0.44, 0.20, 0.49), deep: 0.05, z: 0.15, color: '#3a1512', edge: 0.005 }]),
    () => token([{ draw: (s) => { s.moveTo(-0.26, 0); s.lineTo(0.26, 0); s.quadraticCurveTo(0.29, 0.22, 0.44, 0.34); s.bezierCurveTo(0.78, 0.80, 0.36, 1.16, 0, 1.16); s.bezierCurveTo(-0.36, 1.16, -0.78, 0.80, -0.44, 0.34); s.quadraticCurveTo(-0.29, 0.22, -0.26, 0); }, deep: 0.34, color: '#efe6d2', edge: 0.06 }, ...[-1, 1].flatMap((d) => [{ draw: disc(d * 0.22, 0.62, 0.15, 0.17), deep: 0.05, z: 0.17, color: '#241a2c', edge: 0.01 }, { draw: disc(d * 0.21, 0.60, 0.055), deep: 0.05, z: 0.20, color: '#7dfcff', edge: 0.01, glow: 2.2 }]), { draw: poly(-0.06, 0.38, 0.06, 0.38, 0, 0.48), deep: 0.05, z: 0.17, color: '#241a2c', edge: 0.005 }, ...[-0.15, 0, 0.15].map((x) => ({ draw: poly(x - 0.014, 0.03, x + 0.014, 0.03, x + 0.014, 0.22, x - 0.014, 0.22), deep: 0.05, z: 0.17, color: '#241a2c', edge: 0.004 }))]),
    () => token([...[-1, 1].map((d) => ({ draw: (s) => { s.moveTo(d * 0.2, 0.5); s.quadraticCurveTo(d * 0.7, 1.55, d * 1.45, 1.42); s.quadraticCurveTo(d * 1.18, 1.10, d * 1.28, 0.78); s.quadraticCurveTo(d * 1.02, 0.86, d * 0.92, 0.50); s.quadraticCurveTo(d * 0.62, 0.60, d * 0.5, 0.25); s.closePath(); }, deep: 0.14, z: -0.16, color: '#b3261f', edge: 0.03 })), { draw: (s) => { s.moveTo(-0.50, 0); s.bezierCurveTo(-0.62, 0.40, -0.40, 0.62, -0.38, 0.84); s.lineTo(-0.48, 1.38); s.lineTo(-0.20, 1.12); s.quadraticCurveTo(0, 1.18, 0.20, 1.12); s.lineTo(0.48, 1.38); s.lineTo(0.38, 0.84); s.bezierCurveTo(0.40, 0.62, 0.62, 0.40, 0.50, 0); s.closePath(); }, deep: 0.40, color: '#ee4a36', edge: 0.07 }, { draw: disc(0, 0.26, 0.26, 0.22), deep: 0.05, z: 0.20, color: '#ffc163', edge: 0.015 }, ...eyes(0.18, 0.86, 0.105, 0.21, '#fff2a0'), { draw: disc(-0.08, 0.66, 0.03), deep: 0.04, z: 0.21, color: '#5e120e', edge: 0.006 }, { draw: disc(0.08, 0.66, 0.03), deep: 0.04, z: 0.21, color: '#5e120e', edge: 0.006 }, ...teeth(0, 0.57, 4, 0.11, 0.09, 0.21)]),
  ];

  // ---------------------------------------------------------------- the board
  const STEPS = 7, DEEP = 1.46, RISE = 0.50, HIGH = (k) => k * RISE, WIDE = (k) => 6.55 - k * 0.33, BACK = (k) => 4.6 - k * DEEP; // half width and front edge of step k. Step 0 is the table
  const PAINT = ['#0', '#5d8f45', '#4d5f96', '#3f8a86', '#67528c', '#96463a', '#d8a63c'];
  const SIZE = 0.37;
  // Places on a step, spread evenly and clear of the monster.
  const PLACES = Array.from({ length: STEPS }, (_, k) => {
    const list = [], wide = k ? WIDE(k) - 0.28 : 7.4; let q = k * 97 + 1;
    while (list.length < PLAYERS) { q++; const x = ((q * 0.7548776662) % 1 * 2 - 1) * wide, z = (q * 0.5698402910) % 1; if (k > 0 && k < 6 && Math.abs(x) < 0.98 && z > 0.40) continue; if (k === 6 && Math.abs(x) < 0.55 && z > 0.55) continue; list.push(k ? [x, HIGH(k), BACK(k) - 0.18 - z * (DEEP - 0.42)] : [x + (U.hash(q, 1) - 0.5) * 0.2, 0, 5.35 - z * 1.75 + (U.hash(q, 2) - 0.5) * 0.2]); }
    return list;
  });

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: `vec3 grade(vec3 c, vec2 at) {
      // a lens for small things: only the middle of the board is sharp
      float off = smoothstep(0.36, 0.66, abs(at.y - 0.52)); vec3 soft = vec3(0.0); float n = 0.0;
      for (int k = 0; k < 14; k++) { float a = float(k) * 2.39996, r = sqrt(float(k) + 0.5) * 0.0021 * off; soft += min(texture2D(uImage, at + vec2(cos(a), sin(a) * 1.72) * r).rgb, vec3(3.0)); n += 1.0; }
      c = mix(c, (soft / n + texture2D(uBloom, at).rgb * uGlow) * uExpose, step(0.001, off));
      vec2 q = at - 0.5; return pow(c, vec3(1.02, 1.0, 1.0)) * (1.0 - dot(q, q) * 0.95); }` });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(25, W / VIEW, 1, 80); camera.position.set(0, 15.2, 18.4); camera.lookAt(0, 1.05, -0.95);
    scene.add(Glow.cover('void main() { vec3 c = mix(vec3(0.10, 0.045, 0.022), vec3(0.020, 0.016, 0.026), smoothstep(0.55, 1.0, vAt.y + 0.25 * abs(vAt.x - 0.35))); gl_FragColor = vec4(c, 1.0); }'));
    scene.add(new T.HemisphereLight(0xffe6c8, 0x4a3328, 1.05));
    const lamp = new T.DirectionalLight(0xffe3b8, 3.0); lamp.position.set(-6.5, 12, 6.5); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); Object.assign(lamp.shadow.camera, { left: -8.5, right: 8.5, top: 7.5, bottom: -7, near: 2, far: 30 }); lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.02; lamp.shadow.radius = 4; scene.add(lamp);
    const cool = new T.DirectionalLight(0x8fb4ff, 0.7); cool.position.set(8, 5, -5); scene.add(cool);
    const add = (geometry, options) => { const mesh = new T.Mesh(geometry, Glow.clay({ rim: [0.10, 0.07, 0.05], ...options })); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh; };
    const GRAIN = 'float ring = noise2(vec2(vSpot.x * 0.55 + noise2(vSpot.xz * 0.5) * 1.1, (vSpot.z + vSpot.y) * 5.5)); diffuseColor.rgb *= 0.74 + 0.5 * ring; diffuseColor.rgb *= 0.92 + 0.16 * noise2(vec2(vSpot.x * 2.0, (vSpot.z + vSpot.y) * 34.0));';
    const table = new Glow.Solid(); table.box(0, -0.5, 0, 46, 1, 34, light('#5a3420'), { bevel: 0.02 });
    add(table.build(), { grain: 0.05, rough: 0.55, color: GRAIN + ' float plank = abs(fract(vSpot.z / 3.4 + 0.12) - 0.5); diffuseColor.rgb *= 1.0 - 0.6 * smoothstep(0.012, 0.0, plank);' });
    const stairs = new Glow.Solid();
    for (let k = 1; k < STEPS; k++) {
      const front = BACK(k), back = BACK(STEPS - 1) - DEEP - 0.35, w = WIDE(k) * 2, d = front - back;
      stairs.box(0, HIGH(k) - RISE / 2, back + d / 2, w, RISE, d, light('#a8713f'), { bevel: 0.05, roof: light('#c08a52') });
      const tint = light(PAINT[k]), edge = light('#f0dcb4'), top = HIGH(k), z0 = front - 0.12, z1 = front - DEEP + 0.08, x = WIDE(k) - 0.14;
      for (const [p, q, y, t] of [[0, 0, 0.004, edge], [0.045, 0.045, 0.008, tint]]) { stairs.middle = [0, -9, 0]; stairs.face([[-x + p, top + y, z0 - q], [x - p, top + y, z0 - q], [x - p, top + y, z1 + q], [-x + p, top + y, z1 + q]], t); stairs.middle = [0, 0, 0]; }
    }
    add(stairs.build(), { grain: 0.10, scale: 5, rough: 0.62, color: GRAIN.replaceAll('0.5 * ring', '0.36 * ring').replace('0.74', '0.82') });

    // things left on the table
    const things = new Glow.Solid(), pip = (x, y, z, axis) => { const a = [0, 1, 2].filter((v) => v !== axis), list = Array.from({ length: 10 }, (_, k) => { const p = [x, y, z], q = k / 10 * TAU; p[a[0]] += Math.cos(q) * 0.075; p[a[1]] += Math.sin(q) * 0.075; return p; }); things.face(list, light('#221620')); };
    for (const [x, z, turn, tint, top] of [[-7.35, 3.2, 0.5, '#f7ecd6', 5], [-8.15, 2.1, -0.25, '#e2503f', 3]]) {
      things.move(x, 0, z, turn).box(0, 0.42, 0, 0.84, 0.84, 0.84, light(tint), { bevel: 0.10 }); things.middle = [0, 0.42, 0];
      const spots = { 3: [[-1, -1], [0, 0], [1, 1]], 5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]] };
      for (const [a, b] of spots[top]) pip(a * 0.22, 0.845, b * 0.22, 1); for (const [a, b] of [[-1, 0], [1, 0]]) pip(a * 0.2, 0.42 + b * 0.2, 0.425, 2); pip(0.425, 0.42, 0, 0); things.middle = [0, 0, 0];
    }
    things.move(8.1, 0, 1.2).turned([[0, 0.02], [0.82, 0.02], [0.92, 0.15], [0.95, 1.5], [0.86, 1.54], [0.80, 1.5], [0.78, 1.28], [0, 1.28]], 40, [...Array(6).fill(light('#3f7d8c')), light('#2a130a'), light('#2a130a')]);
    for (let k = 0; k < 9; k++) things.move(-7.9, 0.035 + k * 0.07, -1.6, 0.25 + (U.hash(k, 3) - 0.5) * 0.12).box(0, 0, 0, 1.5, 0.06, 2.1, k % 2 ? light('#f4e6c8') : light('#ddc9a4'), { bevel: 0.012, roof: k === 8 ? light('#27456b') : undefined });
    things.move(-7.9, 0.66, -1.6, 0.25); things.middle = [0, -9, 0]; things.face([[-0.6, 0, -0.9], [0.6, 0, -0.9], [0.6, 0, 0.9], [-0.6, 0, 0.9]], light('#e8b84a')).face([[-0.54, 0.004, -0.84], [0.54, 0.004, -0.84], [0.54, 0.004, 0.84], [-0.54, 0.004, 0.84]], light('#27456b')).face([[0, 0.008, -0.42], [0.3, 0.008, 0], [0, 0.008, 0.42], [-0.3, 0.008, 0]], light('#e8b84a')); things.middle = [0, 0, 0];
    add(things.move().build(), { grain: 0.06, rough: 0.5 });

    const monsters = MONSTERS.map((make, k) => { const root = new T.Group(), mesh = add(make(), { grain: 0.10, scale: 7, rough: 0.55, rim: [0.22, 0.15, 0.10] }); root.add(mesh); root.position.set(0, HIGH(k + 1), BACK(k + 1) - 1.0); root.scale.setScalar(k === 4 ? 1.06 : 0.98); scene.add(root); return root; });
    // the prize
    const cup = new Glow.Solid(), gold = light('#ffc33f'); cup.turned([[0, 0], [0.36, 0], [0.36, 0.10], [0.12, 0.18], [0.09, 0.42], [0.30, 0.56], [0.44, 0.86], [0.46, 1.04], [0.40, 1.04], [0.34, 0.80], [0, 0.6]], 32, gold);
    for (const d of [-1, 1]) for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.42; cup.box(d * (0.46 + Math.cos(a) * 0.17), 0.78 + Math.sin(a) * 0.19, 0, 0.09, 0.09, 0.08, gold, { bevel: 0.03 }); }
    const prize = add(cup.build(), { grain: 0.02, rough: 0.28, metal: 0.55, rim: [0.8, 0.5, 0.15] }); prize.position.set(0, HIGH(6), BACK(6) - 1.05);

    const crowd = (geometry, options) => { const g = geometry, mesh = new T.InstancedMesh(g, Glow.clay(options), PLAYERS); const Each = mesh.instanceMatrix.constructor; g.setAttribute('glow', new Each(new Float32Array(PLAYERS), 1)); mesh.instanceColor = new Each(new Float32Array(PLAYERS * 3), 3); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
    const men = crowd(token([{ draw: MAN, deep: 0.30, color: '#ffffff', edge: 0.05, smooth: 3 }]), { grain: 0, rough: 0.5, rim: [0.16, 0.12, 0.08], color: 'diffuseColor.rgb *= 0.90 + 0.2 * noise2(vec2(vOwn.x * 3.0, vOwn.y * 16.0));' });
    const hats = crowd(token([{ draw: HAT, deep: 0.34, color: '#ffffff', edge: 0.03, smooth: 2 }]), { grain: 0, rough: 0.3, metal: 0.4, rim: [0.7, 0.45, 0.1] });
    const dots = Glow.sprites(500); scene.add(dots);
    return (stage = { view, scene, camera, monsters, prize, men, hats, dots });
  }

  // ---------------------------------------------------------------- one batch of a thousand
  const HOP = 0.46, LEG = 0.80, SPREAD = 2.9, LAST = SPREAD + LEG * 6 + 0.9;
  const WOOD = light('#d9c19a'), PALE = light('#efe3cc'), GOLD = light('#ffc93c');
  const TINTS = CARDS.map(({ color }) => light(color));
  function batch(S) {
    const random = U.rng(S.seed++ * 7919 + 5);
    S.men = Array.from({ length: PLAYERS }, (_, i) => ({ ...play(random, S.nums), i, wait: Math.pow(i / PLAYERS, 0.85) * SPREAD, pace: 0.94 + 0.12 * random(), turn: (random() - 0.5) * 0.5, roll: (random() - 0.5) * 1.1, side: random() < 0.5 ? -1 : 1, lit: 0, tint: [...WOOD], size: 1, counted: false }));
    S.clock = 0; S.phase = 'gather'; S.live = blank();
  }
  const pathOf = (man, k) => PLACES[k][man.i];
  // Where somebody is at a moment of the climb: place, how far they have tipped over, and how many steps they are up.
  function place(man, clock) {
    const t = (clock - man.wait) / man.pace;
    if (t <= 0) { const p = pathOf(man, 0); return { x: p[0], y: 0, z: p[2], tip: 0, step: 0, fight: 0 }; }
    const leg = Math.min(Math.floor(t / LEG), Math.min(man.stop, 5)), u = t - leg * LEG, a = pathOf(man, leg), b = pathOf(man, leg + 1), go = clamp(u / HOP, 0, 1), lift = Math.abs(Math.sin(go * Math.PI * 2)) * 0.26 + Math.sin(go * Math.PI) * 0.34;
    const lost = leg === man.stop && u > HOP + 0.14, tip = lost ? clamp((u - HOP - 0.14) / 0.22, 0, 1) : 0, over = tip >= 1 ? Math.max(0, Math.sin(clamp((u - HOP - 0.36) / 0.16, 0, 1) * Math.PI)) * 0.10 : 0;
    const e = go * go * (3 - 2 * go);
    return { x: lerp(a[0], b[0], e), y: lerp(a[1], b[1], clamp(go * 1.6, 0, 1)) + (go < 1 ? lift : 0), z: lerp(a[2], b[2], e), tip: tip * tip - over, step: go > 0.5 ? leg + 1 : leg, fight: go >= 1 && !lost && leg < 5 && u < LEG ? 1 : 0, over: lost && tip >= 1 || (leg === 5 && go >= 1) };
  }

  const matrix = T && new T.Matrix4(), quat = T && new T.Quaternion(), euler = T && new T.Euler(0, 0, 0, 'YXZ'), at3 = T && new T.Vector3(), one = T && new T.Vector3();
  function render(ctx, S) {
    const s = open();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { men, hats, dots } = s, t = S.t;
    dots.begin();
    let crowns = 0;
    const crownPicked = S.pick === CROWN;
    for (const man of S.men) {
      const p = man.at, i = man.i, joy = man.stop === WON && p.step === 6 && p.over ? Math.abs(Math.sin(t * 6 + i)) * (0.05 + 0.22 * S.cheer) : 0;
      const shake = p.fight ? Math.sin(t * 46 + i) * 0.16 : 0, size = SIZE * man.size * S.grow;
      at3.set(p.x, p.y + joy + p.tip * 0.055, p.z); euler.set(-p.tip * Math.PI / 2 * 0.97, man.turn * (1 - p.tip * 0.2) + p.tip * man.roll * 0.4, shake); quat.setFromEuler(euler); one.setScalar(Math.max(size, 1e-4)); matrix.compose(at3, quat, one);
      men.setMatrixAt(i, matrix); men.instanceColor.array.set(man.tint, i * 3); men.geometry.attributes.glow.array[i] = man.lit * 0.34;
      if (man.crown && p.step >= 4) { hats.setMatrixAt(crowns, matrix); hats.instanceColor.array.set(GOLD.map((v) => v * (0.35 + 0.65 * (S.pick < 0 || crownPicked ? 1 : 0.4))), crowns * 3); hats.geometry.attributes.glow.array[crowns] = crownPicked ? 0.6 : 0.12; crowns++; }
    }
    hats.count = crowns;
    for (const mesh of [men, hats]) { mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = mesh.geometry.attributes.glow.needsUpdate = true; }
    s.monsters.forEach((m, k) => { const hit = S.hits[k]; m.rotation.z = Math.sin(t * 34 + k) * 0.10 * hit + Math.sin(t * 1.7 + k) * 0.015; m.rotation.x = -0.12 * hit; m.position.y = HIGH(k + 1) + Math.abs(Math.sin(t * 13 + k)) * 0.12 * hit; });
    s.prize.rotation.y = t * 0.6; dots.put(0, HIGH(6) + 0.9, BACK(6) - 0.8, 1.5, [1.0, 0.62, 0.16], 0.20 + 0.25 * S.cheer);
    for (const f of S.bits) { const u = f.t / f.long; dots.put(f.x, f.y, f.z, f.size, f.tint, 1 - u * u, f.kind, { solid: 1, turn: f.turn + f.t * 5, tall: 0.6 }); }
    dots.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.30, time: t, expose: 0.98 });
  }

  // ---------------------------------------------------------------- the cards and their numbers
  const ICONS = [
    (c, a, b) => { c.save(); c.rotate(0.55); c.fillStyle = b; c.beginPath(); c.roundRect(-2.6, -19, 5.2, 41, 2.4); c.fill(); c.fillStyle = a; c.beginPath(); c.moveTo(1, -16); c.quadraticCurveTo(10, -16, 15, -22); c.quadraticCurveTo(24, -8, 15, 6); c.quadraticCurveTo(10, 0, 1, 0); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-1, -14); c.lineTo(-9, -8); c.lineTo(-1, -3); c.closePath(); c.fill(); c.restore(); },
    (c, a, b) => { for (const x of [-11, 8]) { c.fillStyle = a; c.beginPath(); c.moveTo(x - 6, -18); c.lineTo(x + 5, -18); c.lineTo(x + 5, 4); c.quadraticCurveTo(x + 14, 6, x + 14, 14); c.lineTo(x - 6, 14); c.closePath(); c.fill(); c.fillStyle = b; c.fillRect(x - 6, 14, 21, 4.5); c.fillRect(x - 7.5, -20, 14, 6); } },
    (c, a, b) => { const path = (k) => { c.beginPath(); c.moveTo(0, -21 * k); c.quadraticCurveTo(10 * k, -14 * k, 18 * k, -15 * k); c.quadraticCurveTo(20 * k, 10 * k, 0, 22 * k); c.quadraticCurveTo(-20 * k, 10 * k, -18 * k, -15 * k); c.quadraticCurveTo(-10 * k, -14 * k, 0, -21 * k); }; c.fillStyle = b; path(1); c.fill(); c.fillStyle = a; path(0.80); c.fill(); c.fillStyle = b; c.fillRect(-2.2, -14, 4.4, 30); c.fillRect(-13, -5, 26, 4.4); },
    (c, a, b) => { c.fillStyle = b; c.beginPath(); c.moveTo(-5, -20); c.lineTo(5, -20); c.lineTo(5, -8); c.bezierCurveTo(24, 0, 17, 21, 0, 21); c.bezierCurveTo(-17, 21, -24, 0, -5, -8); c.closePath(); c.fill(); c.fillStyle = a; c.beginPath(); c.moveTo(-13, 5); c.quadraticCurveTo(-6, 1, 0, 5); c.quadraticCurveTo(7, 9, 13, 4); c.bezierCurveTo(14, 14, 8, 18, 0, 18); c.bezierCurveTo(-8, 18, -14, 14, -13, 5); c.fill(); c.fillStyle = '#c99a62'; c.beginPath(); c.roundRect(-6.5, -25, 13, 7, 2); c.fill(); U.circle(c, 4, 0, 2, a); },
    (c, a, b) => { c.save(); c.rotate(0.6); c.fillStyle = b; c.beginPath(); c.roundRect(-2.3, -4, 4.6, 29, 2.3); c.fill(); c.beginPath(); c.ellipse(0, -13, 8.5, 12.5, 0, 0, TAU); c.fill(); c.fillStyle = a; c.beginPath(); c.ellipse(0.8, -12.5, 5.6, 9.4, 0, 0, TAU); c.fill(); c.restore(); },
    (c, a, b) => { c.fillStyle = a; c.beginPath(); c.moveTo(-17, 13); c.lineTo(-22, -12); c.lineTo(-9, -2); c.lineTo(0, -19); c.lineTo(9, -2); c.lineTo(22, -12); c.lineTo(17, 13); c.closePath(); c.fill(); c.fillStyle = b; c.fillRect(-17, 10, 34, 7); for (const [x, y] of [[-22, -13], [0, -20], [22, -13]]) U.circle(c, x, y, 3.2, b); U.circle(c, 0, 4, 3, b); },
  ];
  const PALER = { '#ff4b3a': '#ffd2c4', '#4fa8ff': '#d3e8ff', '#5fd38a': '#d4f5df', '#b783ff': '#e9dbff', '#ff9ecb': '#fff0f7', '#ffc93c': '#fff0c0' }, DEEPER = { '#ff4b3a': '#7c2218', '#4fa8ff': '#1d4a80', '#5fd38a': '#1e6540', '#b783ff': '#4b2a86', '#ff9ecb': '#8a3560', '#ffc93c': '#80560c' };
  const CW = 98, CH = 134, CY = VIEW + 10, cardX = (c) => 12 + c * (CW + 5.6), ROW = CY + CH + 10, TALL = 80;
  const SPOTS = { less: [12, ROW, 48, TALL], more: [116, ROW, 48, TALL], go: [494, ROW, 134, TALL], lens: [172, ROW, 314, TALL] };
  const inside = (m, [x, y, w, h]) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const box = (ctx, x, y, w, h, fill, r = 10, stroke) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); ctx.lineWidth = 1; } };

  function barsOf(S) {
    const card = CARDS[S.pick], r = read(S.sum.cards[S.pick]);
    return S.lens ? [['Took it', r.win, r.n, card.color], ['Passed it up', r.without, r.passed, C.ink]] : [[`With ${card.name.toLowerCase()}`, r.win, r.n, card.color], ['All players', S.sum.wins / (S.sum.runs || 1), S.sum.runs, C.mute]];
  }
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    CARDS.forEach((card, c) => {
      const r = read(S.sum.cards[c]), on = S.pick === c, x = cardX(c), y = CY - S.raise[c] * 7, hot = S.hover === `card${c}`;
      box(ctx, x, y, CW, CH, on ? '#fff6e2' : hot ? '#f3e6cc' : '#e4d6bb', 9, on ? card.color : null);
      box(ctx, x + 5, y + 5, CW - 10, 54, DEEPER[card.color], 6);
      ctx.save(); ctx.beginPath(); ctx.roundRect(x + 5, y + 5, CW - 10, 54, 6); ctx.clip(); ctx.globalAlpha = 0.28; ctx.strokeStyle = card.color; ctx.lineWidth = 5;
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + S.t * 0.05; ctx.beginPath(); ctx.moveTo(x + CW / 2 + Math.cos(a) * 24, y + 32 + Math.sin(a) * 24); ctx.lineTo(x + CW / 2 + Math.cos(a) * 70, y + 32 + Math.sin(a) * 70); ctx.stroke(); }
      ctx.lineWidth = 1; ctx.globalAlpha = 1; ctx.translate(x + CW / 2 + 8, y + 33); ctx.scale(1.02, 1.02); ICONS[c](ctx, card.color, PALER[card.color]); ctx.restore();
      U.circle(ctx, x + 17, y + 18, 13, card.color); U.circle(ctx, x + 17, y + 18, 10.5, '#1d1518'); U.text(ctx, String(S.nums[c]), x + 17, y + 23.5, '#fff6e2', 15.5, 'center');
      const ink = '#2b2024', soft = '#6e5d55', ready = S.sum.runs > 0, old = S.stale || S.fresh ? 0.4 : 1;
      U.text(ctx, card.name, x + 8, y + 78, ink, 17);
      ctx.globalAlpha = old; U.text(ctx, 'pick', x + 8, y + 101, soft, 14.5); U.text(ctx, ready ? pct(r.pick) : '-', x + CW - 7, y + 101, r.pick < 0.1 && ready ? '#b3203f' : ink, 17, 'right');
      U.text(ctx, 'win', x + 8, y + 124, soft, 14.5); U.text(ctx, ready && r.n ? pct(r.win) : '-', x + CW - 7, y + 124, ink, 17, 'right'); ctx.globalAlpha = 1;
    });
    const c = S.pick, card = CARDS[c];
    for (const [k, sign] of [['less', '-'], ['more', '+']]) { const [x, y, w, h] = SPOTS[k], can = k === 'less' ? S.nums[c] > 1 : S.nums[c] < 9; box(ctx, x, y, w, h, S.hover === k && can ? C.line : C.grid, 10); ctx.fillStyle = can ? C.ink : C.line; ctx.fillRect(x + w / 2 - 9, y + h / 2 - 1.75, 18, 3.5); if (sign === '+') ctx.fillRect(x + w / 2 - 1.75, y + h / 2 - 9, 3.5, 18); }
    U.text(ctx, String(S.nums[c]), 88, ROW + 44, card.color, 30, 'center'); U.text(ctx, card.name, 88, ROW + 66, C.mute, 15, 'center');

    const [bx, by, bw, bh] = SPOTS.lens; box(ctx, bx, by, bw, bh, C.bg2, 10);
    const rows = barsOf(S);
    const gx = bx + 112, gw = bw - 112 - 58, ready = S.sum.runs > 0; ctx.globalAlpha = S.stale || S.fresh ? 0.4 : 1;
    rows.forEach(([name, value, n, tint], k) => {
      const y = by + 24 + k * 31; U.text(ctx, name, bx + 12, y + 5, C.ink, 15.5);
      box(ctx, gx, y - 7, gw, 14, C.grid, 4); if (!ready || !n) return;
      box(ctx, gx, y - 7, Math.max(4, gw * S.bars[k]), 14, tint, 4);
      const [lo, hi] = range(value, n); ctx.fillStyle = C.bg; ctx.fillRect(gx + gw * lo, y - 1.6, gw * (S.bars[k] - lo > 0 ? S.bars[k] - lo : 0), 3.2); ctx.fillStyle = C.ink; ctx.fillRect(gx + gw * S.bars[k], y - 1.6, gw * Math.max(0, hi - S.bars[k]), 3.2); ctx.fillRect(gx + gw * hi - 1, y - 5, 2, 10); ctx.fillStyle = C.bg; ctx.fillRect(gx + gw * lo - 1, y - 5, 2, 10);
      U.text(ctx, pct(value), bx + bw - 12, y + 6, C.ink, 17, 'right');
    });
    ctx.globalAlpha = 1; const [px, py, pw, ph] = SPOTS.go, busy = S.phase === 'run' && !S.stale;
    box(ctx, px, py, pw, ph, busy ? C.grid : S.hover === 'go' ? '#ffe9a8' : C.yellow, 10); const ink = busy ? C.mute : '#1d1a10';
    if (busy) { U.text(ctx, `${S.live.runs}`, px + pw / 2, py + 40, C.ink, 25, 'center'); U.text(ctx, 'runs over', px + pw / 2, py + 62, C.mute, 14.5, 'center'); }
    else { U.text(ctx, 'Play 1,000', px + pw / 2, py + 37, ink, 18, 'center'); U.text(ctx, S.stale || !ready ? 'runs' : 'more runs', px + pw / 2, py + 59, ink, 18, 'center'); }
  }

  const LENS = [W - 12, 12, 34];
  function overlay(ctx, S) {
    const right = S.truth.filter((v) => v === 'fine').length, all = right === CARDS.length;
    pill(ctx, 12, 12, all ? 'All 6 cards are fair' : `${right} of 6 cards are fair`, { size: 17, color: all ? C.good : C.yellow });
    const text = 'Only runs offered it', on = S.lens; ctx.font = U.font(16, 600); const w = ctx.measureText(text).width + 74, x = LENS[0] - w; S.lensSpot = [x, LENS[1], w, LENS[2]];
    box(ctx, x, LENS[1], w, LENS[2], on ? '#fff6e2' : S.hover === 'lens' ? C.line : C.bg + 'dd', 17); box(ctx, x + 10, LENS[1] + 7, 36, 20, on ? '#1f9d5c' : C.line, 10); U.circle(ctx, x + 20 + 16 * S.knob, LENS[1] + 17, 7.5, '#ffffff');
    ctx.fillStyle = on ? '#2b2024' : C.ink; ctx.font = U.font(16, 600); ctx.textAlign = 'left'; ctx.fillText(text, x + 56, LENS[1] + 23);
  }
  function pointer(ctx, S) {
    if (!S.auto || S.hand.show < 0.02) return;
    const { x, y, press } = S.hand; ctx.save(); ctx.globalAlpha = S.hand.show; ctx.translate(x, y); if (press > 0) { ctx.globalAlpha *= press; ctx.lineWidth = 3; U.circle(ctx, 0, 0, 10 + 22 * (1 - press), null, C.ink); ctx.globalAlpha = S.hand.show; }
    ctx.scale(1.5, 1.5); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 15); ctx.lineTo(3.6, 11.8); ctx.lineTo(6, 17); ctx.lineTo(8.6, 15.8); ctx.lineTo(6.2, 10.8); ctx.lineTo(11, 10.6); ctx.closePath(); ctx.fillStyle = C.ink; ctx.fill(); ctx.strokeStyle = C.bg; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
  }

  // What the numbers say about the chosen card, in the words of somebody who has to decide.
  function reading(S) {
    if (!S.sum.runs) return 'A thousand players are about to climb. Each takes one card at the bottom. Whoever passes three monsters is offered the crown.';
    const c = S.pick, { name } = CARDS[c], r = read(S.sum.cards[c]), mid = S.sum.wins / S.sum.runs, gap = r.win - r.without, few = Math.min(r.n, r.passed) < 60;
    if (S.stale) return 'You changed a card, so these numbers are old. Play another 1,000 runs to see what it did.';
    if (S.fresh) return 'The next thousand are climbing with the new cards.';
    const then = S.before && Math.abs(read(S.before.cards[c]).win - r.win) > 0.05 ? ` Before the change it was ${pct(read(S.before.cards[c]).win)}.` : '';
    if (r.pick < 0.1) return `${name}: ${r.n} of the ${r.passed + r.n} players who were offered it took it. A card nobody picks is hardly in the game, and ${r.n} runs say little about its strength.`;
    if (!S.lens) return c === CROWN ? `${name}: ${pct(r.win)} of its runs win, more than any other card.${then} But look at the board: nobody with a crown lies on the three lower steps, because only players who passed them were offered one.`
      : r.win > mid + 0.07 ? `${name}: its players win ${pct(r.win)} of their runs, and all players ${pct(mid)}. They lie on every step, so they started level with the others.`
        : `${name}: picked ${pct(r.pick)} of the time, and its players win about as often as the rest.${r.pick > 0.5 ? ' People like it. That does not make it too strong.' : ''}`;
    if (few) return `${name}: too few runs to compare. The thin line shows how far off the number may be.`;
    const rival = c !== CROWN && gap < -0.05 && gain(S.nums, c) >= -1 ? CARDS.findIndex((_, k) => k !== c && k !== CROWN && gain(S.nums, k) > 1) : -1;
    if (rival >= 0) return `${name}: those who passed it up win more, ${pct(r.without)} against ${pct(r.win)}. Many of them took the ${CARDS[rival].name.toLowerCase()} instead. One card that is too strong makes the others look weak.`;
    return Math.abs(gap) < 0.075 ? `Among players who were offered the ${name.toLowerCase()}, those who took it win ${pct(r.win)} and those who passed it up ${pct(r.without)}. It makes little difference.`
      : `Among players who were offered the ${name.toLowerCase()}, those who took it win ${pct(r.win)} and those who passed it up only ${pct(r.without)}. ${gap > 0 ? 'The card itself is strong.' : 'The card itself is weak.'}`.replace(gap > 0 ? '' : 'only ', '');
  }

  // ---------------------------------------------------------------- running it
  function choose(S, c) { S.pick = c; S.bars = [0, 0]; }
  function change(S, by) { const c = S.pick, v = clamp(S.nums[c] + by, 1, 9); if (v === S.nums[c]) return; S.nums[c] = v; S.stale = true; S.truth = truth(S.nums); S.raise[c] = 1.6; }
  function start(S) { if (S.phase === 'run' && !S.stale) return; S.fresh ||= S.stale; S.stale = false; batch(S); S.shrink = true; S.grow = 0; S.cheer = 0; }
  const TOUR = [['go', 0.4], ['wait'], ['card5', 1.0], ['', 3.4], ['less', 0.6], ['less', 0.5], ['go', 0.8], ['wait'], ['', 3.0], ['lens', 0.8], ['', 4.0], ['card0', 0.8], ['', 3.2], ['less', 0.6], ['less', 0.4], ['card5', 0.6], ['more', 0.6], ['more', 0.4], ['card4', 0.6], ['more', 0.5], ['more', 0.3], ['more', 0.3], ['go', 0.7], ['wait'], ['', 3.4], ['lens', 0.6], ['card1', 0.8], ['', 4.5], ['end']];
  const spotOf = (S, name) => { const at = name.startsWith('card') ? [cardX(+name.slice(4)), CY, CW, CH] : name === 'lens' ? S.lensSpot || [450, 12, 170, 34] : SPOTS[name]; return at && [at[0] + at[2] * 0.55, at[1] + at[3] * 0.62]; };
  function act(S, name) {
    if (name.startsWith('card')) choose(S, +name.slice(4));
    else if (name === 'less') change(S, -1); else if (name === 'more') change(S, 1); else if (name === 'go') start(S); else if (name === 'lens') { S.lens = !S.lens; S.bars = [0, 0]; }
  }
  function tour(S, dt) {
    const [name, hold] = TOUR[S.stop], h = S.hand; S.wait += dt; h.press = Math.max(0, h.press - dt * 2.4);
    h.show = toward(h.show, name && name !== 'wait' ? 1 : 0, 8, dt);
    if (name === 'wait') { if (S.phase === 'rest') { S.stop++; S.wait = 0; } return; }
    if (name === 'end') { Object.assign(S, fresh(S)); return; }
    if (!name) { if (S.wait > hold) { S.stop++; S.wait = 0; } return; }
    const [x, y] = spotOf(S, name); h.x = toward(h.x, x, 9, dt); h.y = toward(h.y, y, 9, dt);
    if (S.wait > hold + 0.35) { h.x = x; h.y = y; h.press = 1; act(S, name); S.stop++; S.wait = 0; }
  }
  function yourTurn(S, I) {
    const m = I.mouse, names = ['less', 'more', 'go', ...CARDS.map((_, c) => `card${c}`)];
    const over = names.find((n) => inside(m, n.startsWith('card') ? [cardX(+n.slice(4)), CY, CW, CH] : SPOTS[n])) || (S.lensSpot && inside(m, S.lensSpot) ? 'lens' : '');
    S.hover = m.inside ? over : '';
    if (m.clicked && over) act(S, over);
    if (I.pressed.has('ArrowRight')) choose(S, (S.pick + 1) % 6); if (I.pressed.has('ArrowLeft')) choose(S, (S.pick + 5) % 6);
    if (I.pressed.has('ArrowUp')) change(S, 1); if (I.pressed.has('ArrowDown')) change(S, -1); if (I.pressed.has('Space')) start(S); if (I.pressed.has('KeyL')) act(S, 'lens');
  }
  function fresh(old = {}) {
    const S = { t: old.t || 0, dt: 0, seed: old.seed || 1, nums: CARDS.map(({ num }) => num), pick: 0, lens: false, sum: blank(), stale: false, fresh: false, before: null, hits: [0, 0, 0, 0, 0], bits: [], cheer: 0, grow: 1, raise: CARDS.map(() => 0), bars: [0, 0], knob: 0, hover: '', auto: true, stop: 0, wait: 0, hand: { x: 420, y: 300, show: 0, press: 0 } };
    S.truth = truth(S.nums); batch(S); S.phase = 'ready'; return S;
  }

  function update(S, dt, P, I) {
    S.t += dt; S.dt = dt;
    if (S.auto && !I.auto) { S.auto = false; }
    // Whoever has touched the board keeps it: it does not go back to playing itself until a restart.
    S.auto ? tour(S, dt) : yourTurn(S, I);
    if (S.phase === 'gather') { S.grow = Math.min(1, S.grow + dt * 3); if (S.grow >= 1) S.phase = 'run'; }
    if (S.phase === 'run') S.clock += dt;
    const fights = [0, 0, 0, 0, 0], c = S.pick;
    for (const man of S.men) {
      const p = man.at = place(man, S.phase === 'ready' ? 0 : S.clock);
      if (p.fight) fights[p.step - 1]++;
      if (p.over && !man.counted) { man.counted = true; tally(S.live, man); }
      const seen = offered(man, c) && (c !== CROWN || p.step > LATE), has = holds(man, c) && (c !== CROWN || p.step > LATE), known = S.phase !== 'ready';
      const show = known && has, tint = show ? TINTS[c] : S.lens && seen && known ? PALE : WOOD; man.lit = toward(man.lit, show ? 1 : 0, 9, dt);
      for (let k = 0; k < 3; k++) man.tint[k] = toward(man.tint[k], tint[k], 9, dt);
      man.size = toward(man.size, S.lens && known && S.phase === 'rest' && !seen ? 0 : 1, 7, dt);
    }
    fights.forEach((n, k) => { S.hits[k] = toward(S.hits[k], n ? Math.min(1, 0.4 + n / 60) : 0, 10, dt); });
    if (S.phase === 'run' && S.clock > LAST) {
      S.phase = 'rest'; if (S.fresh) { S.before = S.sum; S.sum = blank(); S.fresh = false; } for (const man of S.men) tally(S.sum, man);
      if (S.truth.every((v) => v === 'fine')) { S.cheer = 1; for (let k = 0; k < 220; k++) S.bits.push({ x: (Math.random() - 0.5) * 9, y: 5 + Math.random() * 4, z: -2 - Math.random() * 4, vx: (Math.random() - 0.5) * 1.5, vy: -0.8 - Math.random(), vz: Math.random() * 1.5, t: 0, long: 4 + Math.random() * 2, size: 0.07, tint: TINTS[k % 6], kind: DOT.square, turn: Math.random() * 6 }); }
    }
    S.bits = S.bits.filter((f) => { f.t += dt; f.x += (f.vx + Math.sin(f.t * 4 + f.turn) * 0.7) * dt; f.y += f.vy * dt; f.z += f.vz * dt; return f.t < f.long; });
    S.bars = barsOf(S).map(([, value], k) => toward(S.bars[k], value, 12, dt));
    S.raise = S.raise.map((v, k) => toward(v, k === c ? 1 : 0, 12, dt)); S.knob = toward(S.knob, S.lens ? 1 : 0, 14, dt);
  }

  define('metrics-driven-balance', {
    h: H,
    params: [],
    play: { controls: 'change a card, then play 1,000 runs' },
    hint: 'Each wooden figure is one run of a small card game. It takes one card at the bottom and lies down on the step where it loses. Tap a card to light up everybody who holds it. Two of the six cards need a change. The one with the best win rate is not one of them.',
    watch: 'A thousand players climb, each with one card, and lie down where they lose. The crown wins 71% of its runs, more than any other card. But only players who passed three monsters were offered one, so the number says as much about those players as about the crown.',
    modelNote: 'The game and its players are made up, and 1,000 of their runs are played in this tab each time you ask. Players choose from three cards by how good a card looks and how strong it is, and strength moves the chance to win each fight. The count of fair cards is worked out from the rules of the game itself. A real team never has such a count and has to argue from the bars. The thin line in a bar is the 95% Wilson interval.',
    init: () => fresh(),
    update,
    draw(ctx, S) {
      render(ctx, S); overlay(ctx, S); panel(ctx, S); pointer(ctx, S);
      U.captions = [{ color: S.pick >= 0 && !S.stale ? CARDS[S.pick].color : C.yellow, caption: reading(S) }];
    },
  });
})();
