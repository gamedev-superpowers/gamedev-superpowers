// needs: glow
// Meaningful choices: three spells against a wave of mushrooms, in a hall whose stained glass is a map of the choice.
// Each pane is one situation (how many come, how tough they are) and has the color of the spell that clears it soonest.
// Three spells that do the same make gray glass, one that is always best makes one color, and prices make a picture.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 474, PANEL = 118, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));

  // ---------------------------------------------------------------- the choice
  const MANY = 10, TOUGH = 7, LATE = 8; // a wave that lasts longer than LATE beats reaches the mage
  const SPELLS = [{ name: 'Fire', color: '#ff7a3a' }, { name: 'Lance', color: '#49c0ff' }, { name: 'Chain', color: '#b685ff' }];
  // Each spell: damage, how many it hits, and the beats one cast takes.
  const SETS = [
    { name: 'Same', set: () => SPELLS.map(() => ({ hit: 3, of: 99, beats: 2 })) },
    { name: 'One best', set: () => [{ hit: 7, of: 99, beats: 1 }, { hit: 6, of: 1, beats: 1 }, { hit: 1, of: 4, beats: 1 }] },
    { name: 'A price', set: (P) => [{ hit: P.fire, of: 99, beats: 4 }, { hit: P.lance, of: 1, beats: 1 }, { hit: P.chain, of: 4, beats: 1 }] },
  ];
  // One cast on the list of health left. It takes the healthiest first. The fight and the map use this same function.
  function strike(spell, health) {
    const order = health.map((h, k) => k).filter((k) => health[k] > 0).sort((a, b) => health[b] - health[a] || a - b).slice(0, spell.of);
    order.forEach((k) => { health[k] -= spell.hit; }); return order;
  }
  function beatsFor(spell, many, tough) { const health = Array(many).fill(tough); let beats = 0; while (health.some((h) => h > 0)) { strike(spell, health); beats += spell.beats; } return beats; }
  function mapOf(set) {
    const panes = [], wins = [0, 0, 0]; let ties = 0;
    for (let tough = 1; tough <= TOUGH; tough++) for (let many = 1; many <= MANY; many++) {
      const beats = set.map((s) => beatsFor(s, many, tough)), least = Math.min(...beats), best = [0, 1, 2].filter((k) => beats[k] === least);
      if (best.length === 1) wins[best[0]]++; else ties++;
      panes.push({ many, tough, beats, least, best });
    }
    return { panes, wins, ties };
  }
  const paneAt = (map, many, tough) => map.panes[(tough - 1) * MANY + many - 1];

  // ---------------------------------------------------------------- the hall and its window
  const WALL = -6, WIDE = 10.2, LOW = 0.95, TALL = 4.75, PEAK = 2.55, SUN = [0.10, -0.60, 1];
  const LENS = 38, EYE = [0, 4.7, 10.6], LOOK = [0, 2.72, -3];
  const axis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), fwd = f.map((v) => v / len); return { fwd, up: [0, -fwd[2], fwd[1]], zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  const project = (p) => { const d = p.map((v, k) => v - EYE[k]), dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], k = axis.zoom * VIEW / 2 / dot(axis.fwd); return [W / 2 + d[0] * k, VIEW / 2 - dot(axis.up) * k, k]; };
  // The middle of a pane, moved a little so that the glass looks cut by hand. The shader does the same.
  const fract = (x) => x - Math.floor(x);
  const nudge = (i, j) => [fract(Math.sin(i * 12.99 + j * 78.23) * 437.5), fract(Math.sin(i * 39.35 + j * 11.14) * 289.7)];
  const middle = (i, j) => { const [a, b] = nudge(i, j); return [i + 0.5 + (a - 0.5) * 0.5, j + 0.5 + (b - 0.5) * 0.5]; };
  const paneSpot = (many, tough) => { const [x, y] = middle(many - 1, tough - 1); return [(x / MANY - 0.5) * WIDE, LOW + y / TOUGH * TALL, WALL + 0.1]; };
  const SPOTS = Array.from({ length: MANY * TOUGH }, (_, k) => project(paneSpot(k % MANY + 1, Math.floor(k / MANY) + 1)));

  const GLASS = `uniform sampler2D uMap; uniform float uTime;
    vec2 nudge(vec2 c) { return fract(sin(vec2(dot(c, vec2(12.99, 78.23)), dot(c, vec2(39.35, 11.14)))) * vec2(437.5, 289.7)); }
    // color of the glass at a place on the wall, 0 outside
    vec3 soft(vec2 q) { vec2 uv = vec2(q.x / ${WIDE.toFixed(2)} + 0.5, (q.y - ${LOW.toFixed(2)}) / ${TALL.toFixed(2)}); float in_ = smoothstep(-0.04, 0.04, uv.x) * smoothstep(1.04, 0.96, uv.x) * smoothstep(-0.05, 0.05, uv.y) * smoothstep(1.12, 0.98, uv.y); return texture2D(uMap, clamp(uv, 0.01, 0.99)).rgb * in_; }`;
  const WINDOW_FRAG = `varying vec2 vPlace; uniform vec2 uPick; uniform float uPulse;
    ${Glow.NOISE} ${GLASS}
    void main() {
      vec2 g = vec2((vPlace.x / ${WIDE.toFixed(2)} + 0.5) * ${MANY}.0, (vPlace.y - ${LOW.toFixed(2)}) / ${TALL.toFixed(2)} * ${TOUGH}.0), cell = floor(g), best = vec2(0.0); float d1 = 9.0, d2 = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = cell + vec2(x, y); if (c.y < 7.0 && (c.x < 0.0 || c.x > 9.0 || c.y < 0.0)) continue; vec2 m = c + 0.5 + (nudge(c) - 0.5) * 0.5 - g; m.x *= 1.05; float d = length(m); if (d < d1) { d2 = d1; d1 = d; best = c; } else if (d < d2) d2 = d; }
      bool top = best.y > 6.5; float u = vPlace.x / ${WIDE.toFixed(2)} * 2.0, v = (vPlace.y - ${(LOW + TALL).toFixed(2)}) / ${PEAK.toFixed(2)};
      float arch = v > 0.0 ? 1.0 - max(length(vec2(u + 1.0, v * 1.732)), length(vec2(u - 1.0, v * 1.732))) / 2.0 : 1.0; if (arch < 0.0) discard;
      float h = hash(best + 3.0); vec3 c = top ? mix(mix(vec3(0.05, 0.16, 0.30), vec3(0.04, 0.26, 0.26), step(0.5, h)), vec3(0.85, 0.52, 0.16), step(0.78, h)) * 0.55 : texture2D(uMap, (best + 0.5) / vec2(${MANY}.0, ${TOUGH}.0)).rgb;
      float ripple = noise(vPlace * 5.0 + h * 30.0) * 0.5 + noise(vPlace * 17.0) * 0.25, sun = exp(-length((vPlace - vec2(1.0, 5.2)) * vec2(0.24, 0.30)) * 1.0);
      c *= (0.50 + ripple * 0.75 + (h - 0.5) * 0.45) * (0.55 + 1.35 * sun) * (0.93 + 0.07 * sin(uTime * 0.7 + h * 20.0));
      float lead = smoothstep(0.035, 0.085, d2 - d1), rim = smoothstep(0.0, 0.02, arch) * smoothstep(4.98 / 5.0, 4.93 / 5.0, abs(u)); if (!top && v > -0.012) lead *= smoothstep(-0.004, -0.03, v); if (top) lead *= smoothstep(0.004, 0.03, v);
      if (!top && distance(best, uPick) < 0.1) { float edge = smoothstep(0.30, 0.08, d2 - d1); c = c * (1.25 + 0.35 * uPulse) + vec3(2.2, 2.0, 1.6) * edge * (0.45 + 0.55 * uPulse); }
      gl_FragColor = vec4(mix(vec3(0.006, 0.006, 0.010), c * 1.7, lead * rim), 1.0);
    }`;
  // The floor is lit by the scene, so that shadows fall on it. This adds the tiles, the colors that fall through the glass, and the mirror image of the window.
  const FLOOR_COLOR = `
      vec2 p = vSpot.xz * 0.82, tile = floor(p), q = fract(p); float seam = smoothstep(0.0, 0.035, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y))), h = hash2(tile), odd = mod(tile.x + tile.y, 2.0);
      vec3 stone = mix(vec3(0.050, 0.050, 0.075), vec3(0.105, 0.100, 0.135), odd) * (0.75 + 0.35 * h) * (0.8 + 0.4 * noise2(vSpot.xz * 5.0)); stone *= 0.45 + 0.55 * seam;
      float t = vSpot.z - ${WALL.toFixed(1)}; vec2 from = vec2(vSpot.x - ${SUN[0].toFixed(2)} * t, ${(-SUN[1]).toFixed(2)} * t); vec3 pool = soft(from) * exp(-t * 0.055);
      vec3 V = normalize(cameraPosition - vSpot), N = normalize(vec3((h - 0.5) * 0.02 + (noise2(vSpot.xz * 6.0) - 0.5) * 0.035, 1.0, (hash2(tile + 7.0) - 0.5) * 0.03)), R = reflect(-V, N); float k = (${WALL.toFixed(1)} - vSpot.z) / min(R.z, -0.01); vec3 seen = soft(vSpot.xy + R.xy * k); float shine = 0.10 + 0.90 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
      diffuseColor.rgb = stone * (vec3(0.5) + pool * 6.0); vec3 mirrored = seen * shine * seam * 0.85 + pool * 0.02;`;
  const RAY_FRAG = `varying vec3 vSpot; ${Glow.NOISE} ${GLASS}
    void main() { float t = vSpot.z - ${WALL.toFixed(1)}; vec2 from = vec2(vSpot.x - ${SUN[0].toFixed(2)} * t, vSpot.y + ${(-SUN[1]).toFixed(2)} * t); float dust = fbm(vec2(vSpot.x * 0.7 + uTime * 0.03, vSpot.y * 0.5 - t * 0.6 - uTime * 0.05)), beam = 0.55 + 0.9 * smoothstep(0.35, 0.7, noise(vec2(from.x * 2.1, 3.0)));
      gl_FragColor = vec4(soft(from) * dust * beam * 0.050 * exp(-t * 0.14), 0.0); }`;
  const PLACE = 'varying vec3 vSpot; varying vec2 vPlace; void main() { vSpot = (modelMatrix * vec4(position, 1.0)).xyz; vPlace = vSpot.xy; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }';

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ wall: '#6a6782', wall2: '#535069', trim: '#8f8aa8', dark: '#2c2a3d', stem: '#f3e2c4', stem2: '#d8bd93', gill: '#c99a72', soft: '#ffc04a', soft2: '#ff9a2e', mid: '#e8483f', mid2: '#b92b38', hard: '#6d3fa8', hard2: '#472a7a', spot: '#fff4e0', iron: '#8b93a8', ink: '#1a1422', robe: '#4fb3b8', robe2: '#2c7f8c', hat: '#46a3b4', gold: '#ffc863', wood: '#6b4630', wax: '#fff0d0', skin: '#ffd9b8' }).map(([k, v]) => [k, light(v)]));
  function hallShape() {
    const s = new Glow.Solid();
    const open = (x, y) => { const u = Math.abs(x) / (WIDE / 2 + 0.25), v = (y - LOW - TALL) / PEAK; return y > LOW - 0.25 && (v < 0 ? u < 1 : Math.hypot(u + 1, v * 1.732) < 2); };
    for (let row = 0; row < 17; row++) for (let k = -9; k <= 9; k++) { const x = (k + (row % 2) * 0.5) * 1.15, y = 0.3 + row * 0.6; if (open(x, y) && open(x - 0.5, y) && open(x + 0.5, y)) continue; const r = U.hash(k, row, 4); s.box(x, y, WALL - 0.32 + r * 0.06, 1.13, 0.58, 0.5, mix(TINT.wall, TINT.wall2, r), { bevel: 0.04 }); }
    // the frame of the window
    const edge = [[-WIDE / 2, LOW]]; for (let k = 0; k <= 12; k++) { const a = Math.PI - k / 12 * (Math.PI / 3); edge.push([(1 + 2 * Math.cos(a)) * WIDE / 2, LOW + TALL + Math.sin(a) * 2 / 1.732 * PEAK]); }
    const all = [...edge, ...edge.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
    all.slice(1).forEach((b, k) => { const a = all[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len], out = 0.3; s.middle = [(a[0] + b[0]) / 2 + n[0] * 0.1, (a[1] + b[1]) / 2 + n[1] * 0.1, WALL]; const p = (q, o, z) => [q[0] + n[0] * o, q[1] + n[1] * o, WALL + z]; s.face([p(a, 0, 0.34), p(b, 0, 0.34), p(b, out, 0.34), p(a, out, 0.34)], TINT.trim).face([p(a, 0, 0.34), p(b, 0, 0.34), p(b, 0, 0), p(a, 0, 0)], TINT.wall).face([p(a, out, 0.34), p(b, out, 0.34), p(b, out, 0), p(a, out, 0)], TINT.wall2); }); s.middle = [0, 0, 0];
    s.box(0, LOW - 0.17, WALL + 0.2, WIDE + 1.1, 0.34, 0.75, TINT.trim, { bevel: 0.06 });
    for (const side of [-1, 1]) for (const z of [-4.1, -0.2]) {
      s.move(side * 7.0, 0, z).turned([[0.95, 0], [0.95, 0.3], [0.78, 0.4], [0.62, 0.62], [0.55, 0.8], [0.52, 7.4], [0.8, 7.9], [1.0, 8.2], [1.0, 9.4]], 14, [TINT.trim, TINT.trim, TINT.wall, TINT.wall, TINT.wall], { smooth: false }).move();
      for (let k = 0; k < 4; k++) s.move(side * (5.75 - 0.16 * (k % 2)), 0, z + 0.9 + k * 0.42).turned([[0.13, 0], [0.12, 0.35 + 0.3 * U.hash(k, side + 2, z + 9)], [0, 0.35 + 0.3 * U.hash(k, side + 2, z + 9)]], 9, TINT.wax, { smooth: false, glow: 0.12 }).move();
    }
    // the round step the mage stands on
    s.move(2.95, 0, 3.0).turned([[1.5, 0], [1.5, 0.12], [1.42, 0.16], [1.15, 0.16], [1.15, 0.28], [1.08, 0.32], [0, 0.32]], 40, [TINT.trim, TINT.wall, TINT.trim, TINT.trim, TINT.wall, TINT.trim], { smooth: false }).move();
    return s.build();
  }
  const FLAMES = [-1, 1].flatMap((side) => [-4.1, -0.2].flatMap((z) => [0, 1, 2, 3].map((k) => [side * (5.75 - 0.16 * (k % 2)), 0.47 + 0.3 * U.hash(k, side + 2, z + 9), z + 0.9 + k * 0.42])));
  // A mushroom looks along +x. The tougher kinds have darker caps, and the toughest wear iron.
  function shroom(kind) {
    const s = new Glow.Solid(), [cap, cap2] = [[TINT.soft, TINT.soft2], [TINT.mid, TINT.mid2], [TINT.hard, TINT.hard2]][kind];
    s.turned([[0.0, 0.05], [0.25, 0.05], [0.31, 0.16], [0.28, 0.36], [0.22, 0.52], [0.2, 0.6]], 18, [TINT.stem2, TINT.stem2, TINT.stem, TINT.stem, TINT.stem]);
    s.turned([[0.16, 0.56], [0.52, 0.50]], 20, TINT.gill, { smooth: false }).turned([[0.52, 0.50], [0.575, 0.56], [0.55, 0.70], [0.42, 0.87], [0.22, 0.97], [0, 1.0]], 20, [cap2, cap2, cap, cap, cap, cap]);
    const onCap = (a, r) => { const size = 0.055 + 0.045 * U.hash(Math.round(a * 9), 2); s.middle = [0, 0.4, 0]; s.face(Array.from({ length: 9 }, (_, k) => { const q = k / 9 * TAU, x = Math.cos(a) * r + Math.cos(q) * size, z = Math.sin(a) * r + Math.sin(q) * size, R = Math.hypot(x, z); return [x * 1.01, Math.max(0.55, 0.995 - 1.28 * R * R) + 0.016, z * 1.01]; }), TINT.spot); s.middle = [0, 0, 0]; };
    if (kind < 2) for (const [a, r] of [[0.2, 0.36], [1.3, 0.3], [2.4, 0.38], [3.6, 0.3], [4.7, 0.37], [5.6, 0.22], [2.9, 0.1]]) onCap(a, r);
    else { s.turned([[0.585, 0.53], [0.60, 0.57], [0.575, 0.66], [0.54, 0.68]], 20, TINT.iron, { smooth: false }); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; s.move(Math.cos(a) * 0.36, 0.80, Math.sin(a) * 0.36, -a).turned([[0.07, -0.02], [0, 0.2]], 5, TINT.iron, { smooth: false }).move(); } }
    const oval = (y, z, a, b, x, tint, glow = 0) => { s.middle = [-1, y, z]; s.face(Array.from({ length: 12 }, (_, k) => { const q = k / 12 * TAU, dz = z + Math.cos(q) * a; return [x - dz * dz * 1.7, y + Math.sin(q) * b, dz]; }), tint, glow); s.middle = [0, 0, 0]; };
    for (const side of [1, -1]) { oval(0.36, side * 0.10, 0.042, 0.065, 0.31, TINT.ink); oval(0.385, side * 0.10 + 0.014, 0.015, 0.02, 0.318, TINT.spot, 0.5); s.middle = [-1, 0.45, 0]; s.face([[0.30, 0.42, side * 0.05], [0.30, 0.445, side * 0.05], [0.27, 0.495, side * 0.165], [0.27, 0.465, side * 0.165]], TINT.ink); s.middle = [0, 0, 0]; }
    oval(0.245, 0, 0.05, 0.022, 0.325, TINT.ink);
    for (const side of [1, -1]) s.box(0.05, 0.05, side * 0.15, 0.24, 0.1, 0.16, TINT.stem2, { bevel: 0.04 });
    return s.build();
  }
  function mageShape() {
    const s = new Glow.Solid(), fold = (k, i) => (i < 3 ? 1 + 0.07 * (k % 2 ? 1 : -1) : 1);
    s.turned([[0.52, 0.0], [0.5, 0.05], [0.42, 0.4], [0.3, 0.85], [0.24, 1.05]], 20, [TINT.gold, TINT.robe2, TINT.robe, TINT.robe, TINT.robe], { wobble: fold, smooth: false });
    s.turned([[0.1, 1.0], [0.21, 1.08], [0.235, 1.24], [0.18, 1.4], [0.05, 1.46]], 16, TINT.skin);
    s.turned([[0.2, 1.31], [0.56, 1.29], [0.58, 1.32], [0.24, 1.38]], 22, [TINT.robe2, TINT.hat, TINT.hat], { smooth: false }).turned([[0.255, 1.36], [0.25, 1.46]], 20, TINT.gold).turned([[0.25, 1.45], [0.18, 1.74], [0.11, 2.0]], 16, TINT.hat);
    s.move(-0.06, 0, 0.03).turned([[0.12, 1.96], [0.07, 2.16], [0, 2.3]], 12, TINT.hat).move();
    s.box(0.12, 0.92, 0.34, 0.5, 0.14, 0.15, TINT.robe, { bevel: 0.05 }).box(0.40, 0.92, 0.34, 0.1, 0.11, 0.11, TINT.skin, { bevel: 0.04 }).box(0.02, 0.8, -0.33, 0.17, 0.42, 0.15, TINT.robe, { bevel: 0.05 });
    s.box(0.42, 0.95, 0.36, 0.055, 1.9, 0.055, TINT.wood, { bevel: 0.015 }); for (const [a, b] of [[0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]]) s.box(0.42 + a, 1.94, 0.36 + b, 0.035, 0.22, 0.035, TINT.gold, { bevel: 0.01 });
    return s.build();
  }

  const HERE = [2.95, 3.0], GEM = [HERE[0] + 0.08, 2.1, HERE[1] - 0.52]; // where the light of the staff is
  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.55); float g = dot(c, vec3(0.3, 0.6, 0.1)); return max(mix(vec3(g), c, 1.04), 0.0) * (1.0 - dot(q, q) * 0.9); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 1, 60); camera.position.set(...EYE); camera.lookAt(...LOOK);
    const data = new Float32Array(MANY * TOUGH * 4), map = new T.DataTexture(data, MANY, TOUGH, T.RGBAFormat, T.FloatType); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true;
    const shared = { uMap: { value: map }, uTime: { value: 0 }, uPick: { value: new T.Vector2(-5, -5) }, uPulse: { value: 0 } };
    const sheet = (geometry, fragmentShader, more = {}) => { const mesh = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader: PLACE, fragmentShader, uniforms: shared, ...more })); mesh.frustumCulled = false; scene.add(mesh); return mesh; };
    const pane = new T.PlaneGeometry(WIDE, TALL + PEAK); pane.translate(0, LOW + (TALL + PEAK) / 2, WALL + 0.02); sheet(pane, WINDOW_FRAG);
    const ground = new T.PlaneGeometry(24, 22); ground.rotateX(-Math.PI / 2); ground.translate(0, 0, 4);
    const tiles = new T.MeshStandardMaterial({ roughness: 1 }); tiles.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, shared); shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSpot; ${Glow.NOISE.replaceAll('hash', 'hash2').replaceAll('noise(', 'noise2(')} ${GLASS}`).replace('#include <color_fragment>', FLOOR_COLOR).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mirrored;');
    };
    const floor = new T.Mesh(ground, tiles); floor.receiveShadow = true; scene.add(floor);
    for (let k = 0; k < 15; k++) { const g = new T.PlaneGeometry(WIDE + 3, 8.5); g.translate(0, 4.2, WALL + 0.35 + k * 0.62); sheet(g, RAY_FRAG, { transparent: true, premultipliedAlpha: true, depthWrite: false }).renderOrder = 4 + k * 0.01; }
    scene.add(new T.HemisphereLight(0x8f9cff, 0x3a2a40, 0.55));
    const sun = new T.DirectionalLight(0xffffff, 3); sun.position.set(-SUN[0] * 11, -SUN[1] * 11 + 0.5, WALL - 4); sun.target.position.set(0, 0, 0.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 24 }); sun.shadow.bias = -0.001; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4; scene.add(sun, sun.target);
    const front = new T.DirectionalLight(0xffc9a0, 0.75); front.position.set(3, 5, 9); scene.add(front);
    const flash = new T.PointLight(0xffffff, 0, 9, 1.5), gem = new T.PointLight(0xffffff, 3, 4.5, 1.6), left = new T.PointLight(0xffa050, 7, 6, 1.6), right = left.clone(); left.position.set(-5.3, 1.3, 1.4); right.position.set(5.3, 1.3, 1.4); scene.add(flash, gem, left, right);
    const stone = Glow.clay({ grain: 0.4, scale: 3, rim: [0.02, 0.02, 0.05] }), hall = new T.Mesh(hallShape(), stone); hall.receiveShadow = true; scene.add(hall);
    const kinds = [0, 1, 2].map(shroom), foes = Array.from({ length: MANY }, () => { const mesh = new T.Mesh(kinds[0], Glow.clay({ grain: 0.08, rough: 0.62, rim: [0.22, 0.2, 0.3], uniforms: { uHurt: { value: new T.Vector3() } }, color: 'diffuseColor.rgb += uHurt;' })); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; });
    const mage = new T.Mesh(mageShape(), Glow.clay({ grain: 0.12, rim: [0.25, 0.25, 0.4] })); mage.castShadow = true; scene.add(mage);
    const dots = Glow.sprites(1600), lines = Glow.lines(300, W, VIEW); scene.add(lines, dots);
    return (stage = { view, scene, camera, map, data, shared, sun, flash, gem, left, right, kinds, foes, mage, dots, lines });
  }

  // ---------------------------------------------------------------- playing
  const BEAT = 0.36, WALK = 0.9;
  // Places for a wave of any size: rows of up to four.
  function ranks(many, size) {
    const rows = many <= 3 ? [many] : many <= 7 ? [Math.ceil(many / 2), Math.floor(many / 2)] : [4, 3, many - 7], list = [];
    rows.forEach((n, r) => { for (let k = 0; k < n; k++) list.push([(k - (n - 1) / 2) * (1.25 + size * 0.45) + (U.hash(k, r, many) - 0.5) * 0.25, -0.75 - r * (0.95 + size * 0.3) + (U.hash(k, r, many + 40) - 0.5) * 0.25]); });
    return list;
  }
  const sizeOf = (tough) => 0.62 + 0.095 * tough;
  function wave(S, many, tough) {
    const at = ranks(many, sizeOf(tough));
    Object.assign(S, { many, tough, phase: 'walk', clock: 0, spell: -1, beat: 0, casts: [], result: null, kind: tough < 3 ? 0 : tough < 5 ? 1 : 2 });
    S.health = Array(many).fill(tough); S.men = at.map(([x, z], k) => ({ x, z, out: 0, hurt: 0, jolt: 0, seed: U.hash(k, many, tough) }));
  }
  function someWave(S) { let many, tough; do { many = 1 + Math.floor(S.random() * MANY); tough = 1 + Math.floor(S.random() * TOUGH); } while (Math.abs(many - S.many) + Math.abs(tough - S.tough) < 4); wave(S, many, tough); }
  function cast(S, k) { if (S.phase === 'walk' && S.clock < 0.35) return; if (S.phase !== 'think' && S.phase !== 'walk') return; S.phase = 'fight'; S.clock = 0; S.spell = k; S.beat = 0; S.next = S.set[k].beats; S.tap = { k, t: 1 }; S.charge = 0; }
  const nearness = (S) => clamp(S.beat / (LATE + 1), 0, 1);
  const placeOf = (S, m) => [lerp(m.x, m.x * 0.6, nearness(S)), 0, m.z + 2.4 * nearness(S)];
  function land(S) {
    const spell = S.set[S.spell], hit = strike(spell, S.health), spots = hit.map((k) => { const p = placeOf(S, S.men[k]); return [p[0], 0.55 * sizeOf(S.tough), p[2]]; });
    hit.forEach((k) => { const m = S.men[k]; m.hurt = 1; m.jolt = 1; if (S.health[k] <= 0) m.out = 0.001; });
    S.casts.push({ t: 0, k: S.spell, spots, middle: [0, 1, 2].map((q) => spots.reduce((a, p) => a + p[q], 0) / spots.length), seed: S.t }); S.kick = 1;
  }
  function finish(S) {
    const pane = paneAt(S.map, S.many, S.tough); S.phase = 'end'; S.clock = 0; S.result = { pane, beats: pane.beats[S.spell], held: pane.beats[S.spell] <= LATE, best: pane.best.includes(S.spell), tie: pane.best.length > 1 };
    S.marks.push({ many: S.many, tough: S.tough, k: S.spell, t: 0 }); if (S.marks.length > 14) S.marks.shift();
    S.picks[S.spell]++; S.count++; if (S.result.held) S.held++;
  }
  function choose(S, P, which) { S.version = which; S.set = SETS[which].set(P); S.map = mapOf(S.set); S.marks = []; S.picks = [0, 0, 0]; S.count = S.held = 0; S.turn = 0.001; }

  // The self-playing visit: [version, how many, how tough, spell]
  const SHOW = [[2, 9, 4, 0], [2, 2, 7, 1], [2, 5, 1, 2], [2, 8, 6, 1], [1, 9, 4, 0], [1, 5, 1, 0], [1, 2, 7, 0], [0, 6, 3, 2], [0, 6, 3, 0]];
  function act(S, P, n) { S.act = n % SHOW.length; const [v, many, tough] = SHOW[S.act]; if (v !== S.version) choose(S, P, v); wave(S, many, tough); }

  const CARD = { y: VIEW + 9, w: 202, h: PANEL - 18, x: (k) => 9 + k * 210 };
  const TAB = { y: 12, h: 34, w: 94, x: (k) => W - 12 - 3 * 94 + k * 94 };
  const inside = (m, x, y, w, h, more = 0) => m.x > x - more && m.x < x + w + more && m.y > y - more && m.y < y + h + more;
  function yourTurn(S, P, I) {
    const m = I.mouse;
    [0, 1, 2].forEach((k) => { if (I.pressed.has(`Digit${k + 1}`)) cast(S, k); });
    if (!m.clicked) return;
    const card = [0, 1, 2].find((k) => inside(m, CARD.x(k), CARD.y, CARD.w, CARD.h, 3)), tab = [0, 1, 2].find((k) => inside(m, TAB.x(k), TAB.y, TAB.w, TAB.h, 4));
    if (tab !== undefined) { if (tab !== S.version) { choose(S, P, tab); wave(S, S.many, S.tough); } return; }
    if (card !== undefined) { if (S.phase === 'end' && S.clock > 0.5) someWave(S); else cast(S, card); return; }
    let best = -1, near = 30; SPOTS.forEach(([x, y], k) => { const d = Math.hypot(m.x - x, m.y - y); if (d < near) { near = d; best = k; } });
    if (best >= 0) wave(S, best % MANY + 1, Math.floor(best / MANY) + 1);
  }

  // ---------------------------------------------------------------- the picture
  const GLOW = SPELLS.map(({ color }) => light(color, 2.6)), PALE = SPELLS.map(({ color }) => light(color)), PANE = ['#ff5a12', '#0a86ee', '#5a2af0'].map((c) => light(c, 0.95)), WHITE = [2.4, 2.3, 2.2], SMOKE = light('#4a4358', 0.6);
  function paneTint({ best }) { const c = [0, 1, 2].map((q) => best.reduce((a, k) => a + PANE[k][q], 0) / best.length); return best.length === 3 ? c.map((v) => lerp(v, 0.30, 0.86) * 0.5) : c; }

  function effects(S, s) {
    const { dots, lines } = s, t = S.t;
    for (const c of S.casts) {
      const u = c.t, tint = GLOW[c.k];
      if (S.version === 0 || c.k === 0) {
        // a burst that covers everybody
        const [x, , z] = c.middle, grow = 1 - Math.exp(-u * 7), wide = 0.8 + Math.min(2.8, 0.5 + Math.max(...c.spots.map((p) => Math.abs(p[0] - x))));
        for (let k = 0; k < 42; k++) { const a = k * 2.4 + c.seed, r = Math.sqrt(U.hash(k, 1)) * wide * grow, rise = U.hash(k, 2) * 1.5 * grow + u * 0.9; dots.put(x + Math.cos(a) * r, 0.25 + rise, z + Math.sin(a) * r * 0.6, (0.42 + 0.3 * U.hash(k, 3)) * (0.5 + grow), u < 0.1 ? mix(WHITE, tint, u / 0.1) : mix(tint, SMOKE, clamp((u - 0.18) / 0.3, 0, 1)), clamp(1 - u / 0.75, 0, 1) * 0.42, DOT.puff, { solid: clamp(0.5 + u, 0, 1), turn: k + u * 2 }); }
        for (let k = 0; k < 46; k++) { const a = k * 1.7 + c.seed, v = 2 + 4 * U.hash(k, 5); dots.put(x + Math.cos(a) * v * u, 0.4 + (3.2 * U.hash(k, 6) + 1.5) * u - 5 * u * u, z + Math.sin(a) * v * u * 0.7, 0.045, tint, 1 - u / 0.8, DOT.disc); }
        dots.put(x, 0.8, z, 3.2, tint, Math.exp(-u * 9) * 0.5);
      } else if (c.k === 1) {
        const [x, y, z] = c.spots[0], flight = clamp(u / 0.10, 0, 1);
        for (let k = 0; k < 30; k++) { const a = k * 2.4, v = 1 + 2.5 * U.hash(k, 7), w = Math.max(0, u - 0.06); dots.put(x + Math.cos(a) * v * w, y + 0.1 + (2.6 * U.hash(k, 8)) * w - 4 * w * w, z + Math.sin(a) * v * w, 0.07 * (0.6 + U.hash(k, 9)), k % 3 ? tint : WHITE, clamp(1 - w / 0.7, 0, 1), DOT.square, { turn: a + w * 5, tall: 2.2 }); }
        for (let k = 0; k < 6; k++) lines.put(mix(GEM, [x, y, z], Math.max(0, flight - 0.35) + k * 0.001), [lerp(GEM[0], x, flight), lerp(GEM[1], y, flight), lerp(GEM[2], z, flight)], 7 - k, k ? tint : WHITE, Math.exp(-u * 9));
        dots.put(x, y, z, 1.3, tint, Math.exp(-u * 8)); dots.put(x, 0.4, z, 0.4 + u * 2.2, tint, clamp(0.8 - u * 2.2, 0, 1), DOT.ring);
      } else {
        const path = [GEM, ...c.spots.map((p) => [p[0], p[1] + 0.2, p[2]])], beat = Math.floor(t * 26), fade = clamp(1 - u / 0.42, 0, 1);
        path.slice(1).forEach((b, j) => { const a = path[j], n = 9; for (let copy = 0; copy < 2; copy++) { let from = a; for (let k = 1; k <= n; k++) { const v = k / n, wild = Math.sin(v * Math.PI) * (copy ? 0.75 : 0.42), to = k === n ? b : [lerp(a[0], b[0], v) + (U.hash(k + copy * 20, j, beat) - 0.5) * wild, lerp(a[1], b[1], v) + (U.hash(k + copy * 20, j + 9, beat) - 0.3) * wild, lerp(a[2], b[2], v)]; lines.put(from, to, copy ? 1.4 : 5, copy ? tint : mix(WHITE, tint, 0.5), fade * (copy ? 0.6 : 1)); from = to; } } dots.put(...b, 0.9, tint, fade * 0.8); for (let k = 0; k < 6; k++) { const q = U.hash(k, j, beat) * TAU; dots.put(b[0] + Math.cos(q) * 0.35, b[1] + Math.sin(q) * 0.35, b[2], 0.05, WHITE, fade, DOT.disc); } });
      }
    }
    // charging: light gathers at the staff while a cast takes its beats
    if (S.phase === 'fight' && S.spell >= 0) { const need = S.set[S.spell].beats, u = clamp(1 - (S.next - S.beat) / need, 0, 1), tint = GLOW[S.spell]; for (let k = 0; k < 14; k++) { const v = (u * need * 0.7 + k / 14) % 1, a = k * 2.4 + t * 3, r = (1 - v) * 0.8; dots.put(GEM[0] + Math.cos(a) * r, GEM[1] + Math.sin(a) * r, GEM[2] + 0.1, 0.04, tint, v, DOT.disc); } dots.put(...GEM, 0.3 + u * 0.55, tint, 0.9); }
  }

  // New rules sweep over the glass from the middle.
  function stain(S, dt) { S.map.panes.forEach((pane, k) => { const wait = Math.hypot(pane.many - 5.5, pane.tough - 4) * 0.09, to = paneTint(pane), spark = S.turn < wait + 0.25 ? 0.5 : 0; if (!S.glass[k]) S.glass[k] = to; else if (S.turn > wait) S.glass[k] = S.glass[k].map((v, q) => toward(v, to[q] + spark, 9, dt)); }); }
  function render(ctx, S) {
    const s = build();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const t = S.t, { dots, lines } = s;
    const sum = [0, 1, 2].map((q) => S.glass.reduce((a, c) => a + c[q], 0) / S.glass.length); S.glass.forEach((c, k) => s.data.set([...c, 1], k * 4)); s.map.needsUpdate = true;
    s.shared.uTime.value = t; s.shared.uPick.value.set(S.many - 1, S.tough - 1); s.shared.uPulse.value = 0.5 + 0.5 * Math.sin(t * 5);
    const top = Math.max(...sum, 0.05); s.sun.color.setRGB(...sum.map((v) => lerp(v / top, 1, 0.25))); s.sun.intensity = 1.2 + top * 5.5;
    dots.begin(); lines.begin();
    const size = sizeOf(S.tough), march = S.phase === 'walk' ? 1 : S.phase === 'fight' ? 0.7 : S.result && !S.result.held ? 1 : 0;
    s.foes.forEach((mesh, k) => {
      const m = S.men[k]; mesh.visible = Boolean(m) && m.out < 0.4; if (!mesh.visible) return;
      mesh.geometry = s.kinds[S.kind];
      const [x, , z] = placeOf(S, m), into = S.phase === 'walk' ? 1 - ease(S.clock / WALK - m.seed * 0.15) : 0, step = t * 9 + m.seed * 20, rush = S.phase === 'end' && !S.result.held ? ease(S.clock / 0.7) : 0, hop = Math.abs(Math.sin(step)) * 0.13 * march, squash = m.out ? clamp(m.out / 0.22, 0, 1) : 0, idle = Math.sin(t * 3 + m.seed * 9) * 0.03;
      mesh.position.set(lerp(x, x * 0.4, rush), hop + m.jolt * 0.12, z - into * 3.6 + rush * 1.2 - m.jolt * 0.3); mesh.rotation.set(0, -Math.PI / 2 + Math.sin(step) * 0.12 * march, Math.sin(step) * 0.07 * march + m.jolt * 0.35);
      const grow = 1 - into * 0.35; mesh.scale.set(size * grow * (1 + squash * 0.7 - idle), size * grow * (1 - squash * 0.85 + idle), size * grow * (1 + squash * 0.7 - idle));
      const tint = S.spell >= 0 ? PALE[S.spell] : [1, 1, 1]; mesh.material.uniforms.uHurt.value.set(...tint.map((v) => v * m.hurt * 1.1));
    });
    S.men.forEach((m, k) => { if (!m.out || m.out > 0.9) return; const [x, , z] = placeOf(S, m), tint = light(['#ffc04a', '#ff6a5e', '#a86bff'][S.kind], 1.3); for (let q = 0; q < 12; q++) { const a = q * 2.4 + m.seed * 9, u = m.out; dots.put(x + Math.cos(a) * u * 1.1, 0.3 + u * (1.1 + U.hash(q, k)) - u * u * 0.9, z + Math.sin(a) * u * 0.8, 0.12 * size * (1 + u * 1.6), tint, 0.75 * (1 - u / 0.9), DOT.puff, { solid: 0.6, turn: q + u * 3 }); } });
    // the mage
    const act_ = S.phase === 'fight' ? 1 : 0, need = act_ ? clamp(1 - (S.next - S.beat) / S.set[S.spell].beats, 0, 1) : 0, bonk = S.phase === 'end' && !S.result.held ? ease((S.clock - 0.5) / 0.25) : 0;
    s.mage.position.set(HERE[0], 0.32 + Math.sin(t * 2.2) * 0.015 + S.kick * 0.05, HERE[1] + S.kick * 0.10 + bonk * 0.3); s.mage.rotation.set(bonk * 0.55, Math.PI / 2 + 0.55 + Math.sin(t * 0.8) * 0.04, -need * 0.06 + S.kick * 0.10); s.mage.scale.setScalar(0.92);
    const aura = S.spell >= 0 ? GLOW[S.spell] : [1.4, 1.35, 1.2]; dots.put(...GEM, 0.30, aura, 0.7); dots.put(...GEM, 0.10, WHITE, 1, DOT.disc); s.gem.position.set(...GEM); s.gem.color.setRGB(...aura.map((v) => Math.min(1, v / 2.6))); s.gem.intensity = 3 + need * 6;
    const last = S.casts.at(-1); if (last) { s.flash.position.set(last.middle[0], 1.6, last.middle[2] + 0.6); s.flash.color.setRGB(...PALE[last.k]); s.flash.intensity = 15 * Math.exp(-last.t * 7); } else s.flash.intensity = 0;
    effects(S, s);
    FLAMES.forEach(([x, y, z], k) => { const f = 0.85 + 0.15 * Math.sin(t * 13 + k * 3) * Math.sin(t * 7 + k); dots.put(x, y, z, 0.10, [3.2, 1.7, 0.5], f, DOT.glow, { tall: 1.7 }); dots.put(x, y, z, 0.42, [1.6, 0.6, 0.15], 0.34 * f); }); s.left.intensity = 6.5 + Math.sin(t * 11) * 0.6; s.right.intensity = 6.5 + Math.sin(t * 9 + 2) * 0.6;
    for (let k = 0; k < 90; k++) { const x = (U.hash(k, 31) - 0.5) * 10, y = (U.hash(k, 32) * 5 + t * 0.06 * (0.5 + U.hash(k, 34))) % 5, z = -5 + U.hash(k, 33) * 8, a = z - WALL, q = [clamp(Math.floor(((x - SUN[0] * a) / WIDE + 0.5) * MANY), 0, 9), clamp(Math.floor((y - SUN[1] * a - LOW) / TALL * TOUGH), 0, 6)], i = (q[1] * MANY + q[0]) * 4; dots.put(x + Math.sin(t * 0.3 + k) * 0.3, y, z, 0.018, [s.data[i] * 2.5, s.data[i + 1] * 2.5, s.data[i + 2] * 2.5], 0.45 + 0.45 * Math.sin(t + k), DOT.disc); }
    dots.end(); lines.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.5, time: t, expose: 1.12 });
  }

  function icon(ctx, k, x, y, r, color) {
    U.circle(ctx, x, y, r, color); ctx.save(); ctx.translate(x, y); ctx.scale(r / 16, r / 16); ctx.fillStyle = C.bg; ctx.beginPath();
    if (k === 0) { ctx.moveTo(0, -11); ctx.bezierCurveTo(3, -5, 8, -2, 7, 4); ctx.bezierCurveTo(6, 9, 2, 10, 0, 10); ctx.bezierCurveTo(-5, 10, -8, 6, -7, 1); ctx.bezierCurveTo(-6, -2, -3, -3, -3, -6); ctx.bezierCurveTo(-1, -5, 1, -7, 0, -11); }
    else if (k === 1) { ctx.moveTo(9, -9); ctx.lineTo(3, 3); ctx.lineTo(-9, 9); ctx.lineTo(-3, -3); }
    else { ctx.moveTo(3, -11); ctx.lineTo(-7, 2); ctx.lineTo(-1, 2); ctx.lineTo(-3, 11); ctx.lineTo(7, -3); ctx.lineTo(1, -3); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  const rate = (n) => `${n} beat${n > 1 ? 's' : ''}`;
  function overlay(ctx, S, P) {
    pill(ctx, 12, 12, `${S.many} ${S.many > 1 ? 'come' : 'comes'}, ${S.tough} health${S.many > 1 ? ' each' : ''}`, { size: 17 });
    ctx.fillStyle = C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(TAB.x(0) - 3, TAB.y - 3, TAB.w * 3 + 6, TAB.h + 6, 20); ctx.fill();
    SETS.forEach(({ name }, k) => { const on = S.version === k; if (on) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(TAB.x(k), TAB.y, TAB.w, TAB.h, 17); ctx.fill(); } U.text(ctx, name, TAB.x(k) + TAB.w / 2, TAB.y + 23, on ? C.bg : C.ink, 16, 'center'); });
    const r = S.result;
    if (r) { const other = r.pane.best[0]; pill(ctx, 12, 50, !r.held ? `Too slow: ${rate(r.beats)}` : r.pane.best.length === 3 ? 'Any of them does this' : r.best ? `Held in ${rate(r.beats)}. None is faster` : `Held in ${rate(r.beats)}. ${SPELLS[other].name}: ${r.pane.least}`, { color: !r.held ? C.bad : r.best ? C.good : C.yellow, size: 17 }); }
    // the two axes of the window, and where the last fights were
    const [lx, ly] = project([-WIDE / 2, LOW - 0.17, WALL + 0.6]), [rx] = project([WIDE / 2, LOW - 0.17, WALL + 0.6]); U.text(ctx, '1', lx + 14, ly + 5, C.ink, 14, 'center'); U.text(ctx, 'how many come', (lx + rx) / 2, ly + 5, C.ink, 14, 'center'); U.text(ctx, '10', rx - 14, ly + 5, C.ink, 14, 'center');
    const [vx, vy] = project([-WIDE / 2 - 0.35, LOW + TALL / 2, WALL + 0.35]); ctx.save(); ctx.translate(vx, vy); ctx.rotate(-Math.PI / 2); U.text(ctx, 'how tough', 0, 0, C.ink, 14, 'center'); ctx.restore();
    S.marks.forEach((m) => { const [x, y] = SPOTS[(m.tough - 1) * MANY + m.many - 1], pop = 1 + Math.max(0, 0.4 - m.t) * 3; U.circle(ctx, x, y, 11.5 * pop, C.bg); icon(ctx, m.k, x, y, 9.5 * pop, SPELLS[m.k].color); });
    S.men.forEach((m, k) => { if (S.phase === 'end' || S.health[k] <= 0 || S.health[k] === S.tough) return; const [x, , z] = placeOf(S, m), [px, py] = project([x, sizeOf(S.tough) * 1.12, z]); ctx.fillStyle = C.bg + 'cc'; ctx.beginPath(); ctx.roundRect(px - 17, py - 9, 34, 7, 3.5); ctx.fill(); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(px - 16, py - 8, 32 * S.health[k] / S.tough, 5, 2.5); ctx.fill(); });

    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    SPELLS.forEach(({ name, color }, k) => {
      const x = CARD.x(k), { y, w, h } = CARD, spell = S.set[k], on = S.spell === k && S.phase !== 'walk', press = S.tap?.k === k ? S.tap.t : 0, ready = S.phase === 'think' || S.phase === 'walk';
      ctx.save(); ctx.globalAlpha = ready || on || S.phase === 'end' ? 1 : 0.45; ctx.translate(0, press * 3);
      ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); if (on) { ctx.fillStyle = color + '33'; ctx.fill(); } ctx.strokeStyle = on ? color : ready ? color + 'aa' : C.line; ctx.lineWidth = on ? 2.5 : 1.2; ctx.stroke();
      icon(ctx, k, x + 25, y + 26, 16, color); U.text(ctx, name, x + 49, y + 32, C.ink, 19);
      if (P.blind) { U.text(ctx, 'does something', x + 13, y + 61, C.mute, 15); U.text(ctx, '?', x + w - 14, y + 34, C.mute, 22, 'right'); }
      else { U.text(ctx, `${spell.hit} to ${spell.of > 9 ? 'everyone' : spell.of > 1 ? `${spell.of} of them` : 'one'}`, x + 13, y + 61, C.ink, 15.5); for (let b = 0; b < spell.beats; b++) { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(x + w - 19 - b * 11, y + 17, 7, 17, 3); ctx.fill(); } }
      const pane = S.result?.pane, best = pane?.best.includes(k); U.text(ctx, pane ? (pane.beats[k] > LATE ? `${rate(pane.beats[k])}, too slow` : rate(pane.beats[k])) : P.blind ? '' : `${rate(spell.beats)} a cast`, x + 13, y + 85, pane ? (best ? C.good : pane.beats[k] > LATE ? C.bad : C.mute) : C.mute, 15.5);
      ctx.restore();
    });
  }

  define('agency-and-meaningful-choices', {
    h: H, fidelity: 'playable',
    modelNote: 'The spells and their numbers are made up for this demo. The window is worked out, not drawn: for each of its 70 panes the page fights that wave with every spell and gives the pane the color of the one that needs the fewest beats. A pane between two colors is a tie. Real choices have more sides than speed.',
    play: { controls: 'pick a spell', tap: 'Tap' },
    hint: 'Mushrooms come in waves. Pick the spell that clears them in the fewest beats, before eight beats are over. The window is a map of the choice: every pane is one situation, further right means more of them, higher means tougher, and the color is the best spell there. Tap a pane to meet that wave. Then switch the tabs: three spells that do the same turn the glass gray, and one spell that is best everywhere turns it into one color, so there is nothing left to choose. Under "A price" the sliders change the spells, and the borders in the glass move. Keys: 1, 2 and 3 cast.',
    params: [
      { k: 'fire', label: 'Fire: damage to everyone', min: 1, max: 7, step: 1, v: 4 },
      { k: 'lance', label: 'Lance: damage to one', min: 1, max: 7, step: 1, v: 6 },
      { k: 'chain', label: 'Chain: damage to four', min: 1, max: 7, step: 1, v: 1 },
      { k: 'blind', label: 'Hide what the spells do', type: 'bool', v: false },
    ],
    init(P) {
      const S = { t: 0, dt: 0, random: U.rng(11), version: -1, casts: [], marks: [], kick: 0, mine: false, glass: [], many: 0, tough: 0, was: `${P.fire}${P.lance}${P.chain}` };
      act(S, P, 0); S.turn = 9; stain(S, 0); return S;
    },
    update(S, dt, P, I) {
      S.dt = dt; S.t += dt; S.clock += dt; S.turn += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; if (S.mine) { choose(S, P, 2); S.turn = 9; wave(S, 7, 2); } else act(S, P, 0); }
      if (S.mine) I.pinned = true; // reading three spells takes longer than three seconds
      const now = `${P.fire}${P.lance}${P.chain}`; if (now !== S.was) { S.was = now; choose(S, P, 2); wave(S, S.many, S.tough); }
      if (S.mine) yourTurn(S, P, I);
      if (S.phase === 'walk' && S.clock > WALK + 0.15) { S.phase = 'think'; S.clock = 0; }
      if (S.phase === 'think' && !S.mine && S.clock > 0.75) cast(S, SHOW[S.act][3]);
      if (S.phase === 'fight') {
        // a long fight is shown faster, and the beats are counted the same
        const long = beatsFor(S.set[S.spell], S.many, S.tough); S.beat += dt / BEAT * Math.max(1, Math.min(long, LATE + 1) / 7) * (long < 3 ? 0.75 : 1);
        while (S.phase === 'fight' && S.beat >= S.next) { if (S.next > LATE) { finish(S); break; } land(S); S.next += S.set[S.spell].beats; if (S.health.every((h) => h <= 0)) finish(S); }
      }
      if (S.phase === 'end' && S.clock > (S.mine ? 2.4 : 2.0)) { if (S.mine) someWave(S); else act(S, P, S.act + 1); }
      stain(S, dt);
      S.casts.forEach((c) => { c.t += dt; }); S.casts = S.casts.filter((c) => c.t < 0.85);
      S.men.forEach((m) => { m.hurt = toward(m.hurt, 0, 9, dt); m.jolt = toward(m.jolt, 0, 7, dt); if (m.out) m.out += dt; });
      S.marks.forEach((m) => { m.t += dt; }); S.kick = toward(S.kick, 0, 8, dt); if (S.tap) S.tap.t = Math.max(0, S.tap.t - dt * 5);
    },
    draw(ctx, S, P) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); overlay(ctx, S, P);
      const { wins, ties } = S.map, total = MANY * TOUGH, top = wins.indexOf(Math.max(...wins)), alone = wins.filter((v) => v > 0).length;
      const caption = S.version === 0 ? 'Three names for one spell. Whatever you pick, the same thing happens, so the whole window is gray.'
        : wins[top] + ties >= total * 0.98 ? `${SPELLS[top].name} is never beaten in any of the ${total} situations. The other two are decoration.`
        : `Fire is the fastest in ${wins[0]} of ${total} situations, Lance in ${wins[1]} and Chain in ${wins[2]}${ties ? `, and ${ties} are a tie` : ''}. ${alone < 3 ? 'One of the three is never worth a pick.' : 'So you have to look at who is coming.'}`;
      U.captions = [{ color: S.version === 2 ? C.good : C.bad, caption }];
    },
  });
})();
