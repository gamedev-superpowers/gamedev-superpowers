// needs: glow
// Affordances and signifiers: a climber on a sea stack. In every row one hold carries weight (the affordance) and two
// break off. Color and shape can mark the real ones (the signifiers), and a few marks can lie. The panel keeps what the
// climber has learned about each look, and how long every choice took.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 440, PANEL = 146, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const mix = (a, b, u) => a.map((v, k) => lerp(v, b[k], u));
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
  const far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));

  // ---------------------------------------------------------------- the wall
  const LIARS = [2, 5, 8, 10], ROWS = 12, STEP = 0.82, TOP = ROWS * STEP + 1.18, ROUND = 3.3;
  const rough = (x, y) => (U.vnoise(x * 1.3 + 9, y * 1.3 + 4, 3) - 0.5) * 0.34;
  const onWall = (x, y, out = 0) => { const a = x / ROUND; return [Math.sin(a) * (ROUND + out + rough(x, y)), y, Math.cos(a) * (ROUND + out + rough(x, y)) - ROUND]; };
  // Every row: where its three holds are, which one is solid, and which one wears the mark when marks lie. The next row starts from the solid one.
  function route(seed) {
    const random = U.rng(seed), rows = []; let x = 0, last = -1;
    for (let r = 0; r < ROWS; r++) {
      let good = Math.floor(random() * 3); if (good === last && random() < 0.6) good = (good + 1 + Math.floor(random() * 2)) % 3; last = good;
      const mid = clamp(x, -0.62, 0.62), holds = [-1, 0, 1].map((k) => { const hx = mid + k * 0.86 + (random() - 0.5) * 0.16, hy = (r + 1) * STEP + 0.7 + (random() - 0.5) * 0.2 - Math.abs(k) * 0.08; return { x: hx, y: hy, turn: random() * 6.3, size: 0.92 + random() * 0.2, gone: 0, chalk: 0 }; });
      const liar = LIARS.includes(r) ? (good + 1 + Math.floor(random() * 2)) % 3 : good;
      holds.forEach((h, k) => { h.good = k === good; h.trick = k === liar; }); rows.push(holds); x = holds[good].x;
    }
    return rows;
  }

  // ---------------------------------------------------------------- camera
  const LENS = 29.5, SHIFT = [1.55, -0.15, 10.4], AIM = [0.28, 0.35, 0];
  const lookup = (() => { const f = AIM.map((v, k) => v - SHIFT[k]), len = Math.hypot(...f), fwd = f.map((v) => v / len), flat = Math.hypot(fwd[0], fwd[2]), right = [-fwd[2] / flat, 0, fwd[0] / flat], up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]]; return { fwd, right, up, zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  function project(p, eye) { const d = [p[0] - SHIFT[0], p[1] - eye - SHIFT[1], p[2] - SHIFT[2]], dot = (a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2], k = lookup.zoom * VIEW / 2 / dot(lookup.fwd); return [W / 2 + dot(lookup.right) * k, VIEW / 2 - dot(lookup.up) * k, k]; }

  // ---------------------------------------------------------------- shapes
  const TINT = Object.fromEntries(Object.entries({ rock: '#a98a86', rock2: '#7f6472', rock3: '#c7a48f', dark: '#54435a', grass: '#7fae4e', grass2: '#4f8b4a', hold: '#8d7a8e', lip: '#b8a4b2', crack: '#221a2b', jacket: '#1fb8b0', jacket2: '#14857f', pants: '#3a3557', boot: '#2a2236', glove: '#f4ead6', skin: '#f2c29a', helmet: '#ffd23f', helmet2: '#e8a91e', pack: '#e2543f', pack2: '#a83a33', roll: '#f2e3a6', rope: '#ff8fb0', bolt: '#cfd4e6', white: '#ffffff', flag: '#ff5a4e', wood: '#7a5138', hair: '#5c3420' }).map(([k, v]) => [k, light(v)]));
  const ball = (r, n = 8, y = 0, tall = 1) => Array.from({ length: n + 1 }, (_, k) => { const a = -Math.PI / 2 + k / n * Math.PI; return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r * tall]; });
  function wallShape() {
    const s = new Glow.Solid(), nx = 34, step = 0.27, rows = Math.ceil((TOP + 7) / step), at = (i, j) => {
      const y = TOP - j * step, a = (i / nx - 0.5) * Math.PI * 1.12, x = a * ROUND, jag = (U.hash(i, j, 1) - 0.5) * 0.16, big = rough(x, y) + (U.vnoise(x * 0.55 + 3, y * 0.4, 8) - 0.5) * 0.5 * clamp(Math.abs(x) / 2 - 0.55, 0, 1), R = ROUND + big + (Math.abs(x) < 1.75 ? jag * 0.55 : jag * 1.4) - 0.03; return [Math.sin(a) * R + (U.hash(i, j, 2) - 0.5) * 0.08 * (j > 0), y + (j > 0 ? (U.hash(i, j, 3) - 0.5) * 0.12 : 0), Math.cos(a) * R - ROUND]; };
    s.middle = [0, 0, -40];
    for (let j = 0; j < rows; j++) for (let i = 0; i < nx; i++) {
      const y = TOP - j * step, band = U.vnoise(y * 1.1, i * 0.05, 5), tint = mix(mix(TINT.rock2, TINT.rock, band), TINT.rock3, clamp((U.hash(i, j, 6) - 0.55) * 1.2, 0, 1)), tuft = U.vnoise(i * 0.5, j * 0.5, 12) > 0.76, a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), flip = U.hash(i, j, 7) > 0.5;
      s.middle = [a[0], a[1] - 0.0, a[2] - 6]; const paint = (q) => (tuft && q ? TINT.grass2 : tint.map((v) => v * (0.86 + 0.24 * U.hash(i, j, 9 + q))));
      if (flip) s.face([a, b, c], paint(1)).face([a, c, d], paint(0)); else s.face([a, b, d], paint(1)).face([b, c, d], paint(0));
      if (tuft) for (let k = 0; k < 3; k++) { const p = mix(a, c, U.hash(i, j, 20 + k)), t = 0.10 + 0.13 * U.hash(i, j, 30 + k); s.face([[p[0] - 0.03, p[1], p[2]], [p[0] + 0.03, p[1], p[2]], [p[0] + (U.hash(i, k, j) - 0.5) * 0.12, p[1] + t, p[2] + 0.09]], TINT.grass); }
    }
    // the top: grass, a flag pole and a few stones
    s.middle = [0, TOP - 1, -ROUND]; for (let i = 0; i < nx; i++) s.face([at(i, 0), at(i + 1, 0), [0, TOP + 0.14, -ROUND * 0.6]], i % 2 ? TINT.grass : TINT.grass2);
    for (let k = 0; k < 90; k++) { const a = (U.hash(k, 41) - 0.5) * 3, r = ROUND * (0.35 + 0.62 * U.hash(k, 42)), x = Math.sin(a) * r, z = Math.cos(a) * r - ROUND, t = 0.12 + 0.16 * U.hash(k, 43); s.middle = [x, 0, z - 1]; s.face([[x - 0.03, TOP, z], [x + 0.03, TOP, z], [x + (U.hash(k, 44) - 0.5) * 0.14, TOP + t, z]], k % 3 ? TINT.grass : TINT.grass2); }
    s.middle = [0, 0, 0]; s.move(1.0, TOP, -0.75).turned([[0.035, 0], [0.028, 1.5], [0, 1.52]], 8, TINT.wood).move();
    for (const [x, z, r] of [[-1.5, -0.95, 0.24], [-1.85, -0.8, 0.15], [1.45, -0.75, 0.17]]) s.move(x, TOP, z, r * 20).turned([[r * 1.1, -0.05], [r, r * 0.6], [r * 0.55, r], [0, r * 1.05]], 7, TINT.rock3, { smooth: false }).move();
    return s.build();
  }
  // Holds stick out along +z. 0: nothing to tell. 1: a deep lip for the fingers. 2: cracked through.
  function holdShape(kind) {
    const s = new Glow.Solid(), n = 11, ring = (r, z, flat, lift = 0, seed = 1) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU, w = r * (0.88 + 0.24 * U.hash(k, seed, kind)); return [Math.cos(a) * w, Math.sin(a) * w * flat + lift, z]; });
    const layers = kind === 1 ? [ring(0.27, -0.12, 0.72), ring(0.25, 0.10, 0.70), ring(0.235, 0.20, 0.62, 0.03), ring(0.17, 0.235, 0.5, 0.04)] : [ring(0.24, -0.12, 0.74), ring(0.215, 0.07, 0.72), ring(0.15, 0.15, 0.66), ring(0.06, 0.165, 0.6)];
    layers.slice(1).forEach((b, i) => { const a = layers[i]; for (let k = 0; k < n; k++) { const q = (k + 1) % n; s.face([a[k], a[q], b[q], b[k]], i > 1 ? TINT.lip : TINT.hold); } });
    s.middle = [0, 0, -1]; s.face(layers.at(-1), TINT.lip);
    if (kind === 1) { s.middle = [0, 0, -1]; const rim = Array.from({ length: 12 }, (_, k) => { const a = k / 12 * TAU; return [Math.cos(a) * 0.15, 0.075 + Math.sin(a) * 0.052, 0.242]; }); s.face(rim, TINT.crack); s.middle = [0, 0, 0]; }
    if (kind === 2) { const z = (x, y) => 0.176 - (x * x + y * y) * 1.6 + 0.012; s.middle = [0, 0, -1]; for (const line of [[[-0.2, 0.05], [-0.09, 0.0], [-0.02, 0.05], [0.07, -0.02], [0.2, 0.03]], [[-0.02, 0.05], [0.02, 0.15]], [[-0.09, 0.0], [-0.11, -0.12]], [[0.07, -0.02], [0.10, -0.12]]]) line.slice(1).forEach((b, k) => { const a = line[k], w = 0.013, d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / d * w, ny = (b[0] - a[0]) / d * w; s.face([[a[0] + nx, a[1] + ny, z(...a)], [b[0] + nx, b[1] + ny, z(...b)], [b[0] - nx, b[1] - ny, z(...b)], [a[0] - nx, a[1] - ny, z(...a)]], TINT.crack); }); s.middle = [0, 0, 0]; }
    return s.build();
  }
  // A limb is one unit long and lies along y, from 0 to 1.
  const limb = (r0, r1, tint, end) => new Glow.Solid().turned([[0, -r0 * 0.9], [r0 * 0.7, -r0 * 0.65], [r0, 0], [(r0 + r1) / 2, 0.5], [r1, 1], [r1 * 0.7, 1 + r1 * 0.65], [0, 1 + r1 * 0.9]], 12, end ? [tint, tint, tint, tint, end, end] : tint).build();
  function torsoShape() {
    const s = new Glow.Solid(); s.turned([[0, -0.08], [0.15, -0.07], [0.185, 0.05], [0.18, 0.2], [0.21, 0.38], [0.19, 0.5], [0.09, 0.57], [0, 0.58]], 16, [TINT.pants, TINT.pants, TINT.jacket2, TINT.jacket, TINT.jacket, TINT.jacket, TINT.jacket]);
    s.turned([[0.19, 0.03], [0.205, 0.05], [0.205, 0.09], [0.19, 0.11]], 16, TINT.roll);
    s.box(0, 0.3, 0.24, 0.3, 0.4, 0.2, TINT.pack, { bevel: 0.05 }).box(0, 0.24, 0.35, 0.2, 0.16, 0.06, TINT.pack2, { bevel: 0.03 }).box(0, 0.44, 0.35, 0.25, 0.03, 0.02, TINT.roll, { bevel: 0.005 });
    s.tube([[-0.2, 0.55, 0.24, 0.0, 0.0], [-0.2, 0.55, 0.24, 0.075, 0.075], [0.2, 0.55, 0.24, 0.075, 0.075], [0.2, 0.55, 0.24, 0, 0]], 10, () => TINT.roll); return s.build();
  }
  function headShape() { const s = new Glow.Solid(); s.turned(ball(0.155, 9, 0.12, 1.05), 16, TINT.skin).turned([[0.165, 0.08], [0.168, 0.12], [0.16, 0.2]], 16, TINT.hair).turned([[0.205, 0.145], [0.2, 0.17], [0.185, 0.25], [0.13, 0.32], [0.05, 0.35], [0, 0.352]], 18, [TINT.helmet2, TINT.helmet, TINT.helmet, TINT.helmet, TINT.helmet]); for (let k = -1; k <= 1; k++) s.box(k * 0.075, 0.31 - Math.abs(k) * 0.02, 0.05, 0.022, 0.05, 0.2, TINT.helmet2, { bevel: 0.01 }); s.box(0, 0.02, 0.14, 0.1, 0.16, 0.06, TINT.hair, { bevel: 0.03 }); return s.build(); }
  function flagShape() { const g = new T.PlaneGeometry(0.78, 0.44, 14, 5); g.translate(0.39, 0, 0); const n = g.attributes.position.count; g.setAttribute('color', new T.BufferAttribute(new Float32Array(Array.from({ length: n }, () => TINT.flag).flat()), 3)); g.setAttribute('glow', new T.BufferAttribute(new Float32Array(n).fill(0.12), 1)); return g; }

  const SKY_FRAG = `uniform float uTime, uUp;
    float stack(vec2 p, float x, float w, float top, float seed) { float k = (p.y - top) * 3.0; float edge = w * (1.0 + 0.10 * noise(vec2(p.y * 9.0, seed)) - 0.12 * smoothstep(-0.6, 0.0, p.y - top)) + 0.02 * noise(vec2(p.y * 30.0, seed + 4.0)); return smoothstep(0.006, -0.006, abs(p.x - x) - edge) * smoothstep(0.004, -0.004, p.y - top - 0.02 * noise(vec2(p.x * 40.0, seed))); }
    void main() {
      vec2 p = vec2(vAt.x * 1.455, vAt.y); float h = vAt.y + uUp * 0.32, line = 0.30 - uUp * 0.20;
      vec3 low = mix(vec3(1.35, 0.52, 0.20), vec3(1.10, 0.34, 0.26), uUp), mid = mix(vec3(0.80, 0.30, 0.36), vec3(0.42, 0.18, 0.44), uUp), high = mix(vec3(0.17, 0.20, 0.50), vec3(0.028, 0.040, 0.17), uUp);
      vec3 c = mix(low, mid, smoothstep(0.26, 0.60, h)); c = mix(c, high, smoothstep(0.45, 1.15, h));
      vec2 sun = vec2(1.20, line + 0.15); float d = length(p - sun); c += vec3(1.9, 0.95, 0.35) * exp(-d * 5.5) * 0.55 + vec3(6.0, 3.6, 1.6) * smoothstep(0.052, 0.046, d);
      float s = hash(floor(gl_FragCoord.xy / 1.7)); c += step(0.9972, s) * smoothstep(0.75, 1.35, h) * vec3(0.8, 0.85, 1.1) * (0.6 + 0.4 * sin(uTime * 2.0 + s * 4000.0)) * (0.3 + uUp);
      // high clouds, lit from below
      float a = fbm(vec2(p.x * 1.7 - uTime * 0.008, (p.y - line) * 6.0) + 3.0), wisp = smoothstep(0.50, 0.78, a) * smoothstep(line + 0.10, line + 0.35, p.y); c = mix(c, mix(vec3(1.5, 0.55, 0.42), vec3(0.75, 0.32, 0.55), smoothstep(0.3, 1.0, h)), wisp * 0.65);
      // other stacks far away, and the clouds between them
      for (int k = 0; k < 3; k++) {
        float f = float(k), y = line - 0.02 - f * 0.055; vec3 haze = mix(vec3(0.92, 0.36, 0.28), vec3(0.24, 0.12, 0.28), (f + 1.0) / 3.6);
        float rock = k == 0 ? max(stack(p, 0.98, 0.020, y + 0.20, 1.0), stack(p, 1.36, 0.030, y + 0.12, 2.0)) : k == 1 ? max(stack(p, 0.06, 0.050, y + 0.36, 3.0), stack(p, 1.42, 0.022, y + 0.30, 4.0)) : max(stack(p, 0.24, 0.032, y + 0.24, 5.0), stack(p, 1.27, 0.060, y + 0.16, 6.0));
        c = mix(c, haze * (0.75 + 0.5 * smoothstep(0.2, 1.3, p.x)), rock);
        float puff = fbm(vec2(p.x * (3.2 - f * 0.5) + uTime * (0.010 + f * 0.006) + f * 7.0, p.y * 7.0)), sea = smoothstep(y + 0.05 + 0.13 * puff, y - 0.02 + 0.10 * puff, p.y); vec3 foam = mix(vec3(1.20, 0.62, 0.50), vec3(0.42, 0.24, 0.48), clamp((y + 0.10 - p.y) * 4.0, 0.0, 1.0)) * (0.65 + 0.55 * puff) + vec3(0.9, 0.42, 0.12) * exp(-abs(p.x - 1.20) * 3.0) * 0.45;
        c = mix(c, foam * (1.0 - f * 0.14), sea * 0.93);
      }
      gl_FragColor = vec4(c * 0.80, 1.0);
    }`;

  // Holds carry their own color, so that marks can be switched on and off.
  const LOOKS = { none: light('#9b8799', 1.0), good: light('#ff9a1f', 1.15), bad: light('#4aa9b8', 1.0) };
  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'uniform float uGray; vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5); float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); return mix(c, vec3(g), uGray) * (1.0 - dot(q, q) * 0.45); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60), time = { value: 0 }, sky = Glow.cover(SKY_FRAG, { uTime: time, uUp: { value: 0 } });
    scene.add(sky, new T.HemisphereLight(0x9d9cff, 0x8a4a48, 0.85));
    const sun = new T.DirectionalLight(0xffb070, 2.9); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -4.4, right: 4.4, top: 4.4, bottom: -4.4, near: 1, far: 24 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.022; sun.shadow.radius = 3; scene.add(sun, sun.target);
    const put = (geometry, material, parent = scene) => { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; parent.add(mesh); return mesh; };
    const cloth = Glow.clay({ grain: 0.1, rough: 0.8, rim: [0.45, 0.24, 0.16] }), rock = Glow.clay({ grain: 0.34, scale: 5, rim: [0.10, 0.05, 0.07] });
    put(wallShape(), rock);
    const kinds = [0, 1, 2].map(holdShape), holds = Array.from({ length: (ROWS + 1) * 3 }, () => put(kinds[0], Glow.clay({ grain: 0.3, scale: 9, rim: [0.30, 0.17, 0.14], uniforms: { uTint: { value: new T.Vector3(1, 1, 1) } }, color: 'float shade = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = shade < 0.04 ? diffuseColor.rgb : uTint * (0.55 + shade);' })));
    const parts = { torso: put(torsoShape(), cloth), head: put(headShape(), cloth) }, upper = limb(0.085, 0.075, TINT.jacket), lower = limb(0.075, 0.06, TINT.jacket2, TINT.glove), thigh = limb(0.105, 0.09, TINT.pants), shin = limb(0.09, 0.07, TINT.pants, TINT.boot);
    const glove = new Glow.Solid().turned(ball(0.085), 12, TINT.glove).build(), boot = new Glow.Solid().box(0, 0, 0, 0.14, 0.13, 0.26, TINT.boot, { bevel: 0.05 }).box(0, -0.055, 0.0, 0.15, 0.04, 0.27, TINT.roll, { bevel: 0.015 }).build();
    const arms = [0, 1].map(() => [put(upper, cloth), put(lower, cloth), put(glove, cloth)]), legs = [0, 1].map(() => [put(thigh, cloth), put(shin, cloth), put(boot, cloth)]);
    const string = limb(0.022, 0.022, TINT.rope), rope = Array.from({ length: 30 }, () => put(string, cloth)), bolts = Array.from({ length: ROWS + 1 }, () => put(new Glow.Solid().box(0, 0, 0.03, 0.09, 0.09, 0.06, TINT.bolt, { bevel: 0.02 }).build(), Glow.clay({ rough: 0.4, metal: 0.5, grain: 0 })));
    const flag = put(flagShape(), Glow.clay({ grain: 0.05, side: T.DoubleSide, vertex: 'transformed.z += sin(position.x * 7.0 - uTime * 6.0) * 0.09 * position.x * 1.5; transformed.y += sin(position.x * 5.0 - uTime * 5.0) * 0.03 * position.x;', uniforms: { uTime: time } })); flag.position.set(1.02, TOP + 1.27, -0.75);
    const dots = Glow.sprites(1400); scene.add(dots);
    return (stage = { view, scene, camera, time, sky, sun, kinds, holds, parts, arms, legs, rope, bolts, flag, dots });
  }

  // ---------------------------------------------------------------- the climb
  const START = { x: 0, y: 0.62, good: true, gone: 0, chalk: 1, turn: 1, size: 1.1 };
  const grip = (h) => onWall(h.x, h.y - 0.0, 0.24);
  const marked = (S, h) => (S.cue.lies ? h.trick : h.good), markOf = (S, h) => (S.cue.color || S.cue.shape ? (marked(S, h) ? 'marked' : 'plain') : 'same');
  function begin(S, seed) {
    S.rows = route(seed); S.seed = seed; S.row = 0; S.phase = 'ready'; S.clock = 0; S.wait = 0; S.lead = 1; S.on = [START, START]; S.hands = [add(grip(START), [-0.1, 0, 0]), add(grip(START), [0.1, 0, 0])]; S.chest = onWall(0, 0.02, 0.42); S.speed = [0, 0, 0]; S.swing = 0; S.spin = 0; S.sway = 0;
    S.feet = [[-0.25, -1.15], [0.25, -1.15]].map(([x, y]) => ({ at: onWall(x, y, 0.13), from: null, t: 1 })); S.bars = []; S.slips = 0; S.time = 0; S.think = null; S.tally = {}; S.bits = []; S.reach = null; S.done = 0; S.fallen = 0; S.ringAt = null;
  }
  function choose(S, k) {
    if (S.phase !== 'ready' || S.row >= ROWS) return; const hold = S.rows[S.row][k]; if (!hold || hold.gone) return;
    // the hand that is lower goes, so the climber moves hand over hand
    S.lead = 1 - S.lead; S.reach = { hold, k, hand: S.lead, from: [...S.hands[S.lead]] }; S.phase = 'reach'; S.clock = 0; S.bars.push({ key: keyOf(S.cue), sec: S.wait, slip: !hold.good, t: 0 }); S.wait = 0;
  }
  function touch(S) {
    const { hold, hand } = S.reach, key = markOf(S, hold), note = (S.tally[key] ||= { held: 0, tried: 0 }); note.tried++;
    const p = grip(hold); S.puffs.push({ p, t: 0, bad: !hold.good });
    if (hold.good) { note.held++; S.on[hand] = hold; hold.chalk = 1; S.row++; S.phase = 'pull'; S.clock = 0; }
    else { hold.gone = 0.001; S.slips++; S.phase = 'slip'; S.clock = 0; S.speed = [0.3 * Math.sign(hold.x - S.on[1 - hand].x), -3.4, 0]; S.spin = 3.2 * Math.sign(hold.x - S.on[1 - hand].x || 1); S.shake = 1; for (let k = 0; k < 16; k++) S.bits.push({ p: [...p], v: [(U.hash(k, S.t) - 0.5) * 2.4, U.hash(k, S.t, 2) * 1.6, 1.2 + U.hash(k, S.t, 3) * 1.8], size: 0.035 + 0.05 * U.hash(k, S.t, 4), t: 0, turn: k }); }
    S.reach = null;
  }
  const keyOf = (cue) => (!cue.color && !cue.shape ? 'none' : cue.lies ? 'lies' : 'sign');
  function mark(S, k, on = !S.cue[k]) { S.cue[k] = on; S.pop = { k: TOGGLES.findIndex((o) => o.k === k), t: 1 }; S.flash = 1; if (k !== 'lies') S.tally = {}; } // a new look starts with nothing known about it

  // The self-playing climber believes only what has happened so far: it goes for the look that has held most often, and
  // takes longer when the looks tell nothing apart.
  function believe(S) {
    const left = S.rows[S.row].map((h, k) => ({ k, h })).filter(({ h }) => !h.gone), trust = ({ h }) => { const n = S.tally[markOf(S, h)] || { held: 0, tried: 0 }; return (n.held + 0.5) / (n.tried + 1); }, best = Math.max(...left.map(trust)), top = left.filter((o) => trust(o) === best), rest = Math.max(0, ...left.filter((o) => trust(o) < best).map(trust));
    const sure = top.length === 1 ? clamp((best - rest) * 1.5, 0, 1) : 0; return { k: top[Math.floor(S.random() * top.length)].k, wait: left.length === 1 ? 0.4 : 0.38 + (1 - sure) * 0.85 };
  }

  // The self-playing climb: no marks, then marks from row 4, then lies from row 8.
  function act(S, n) { S.act = n; S.cue = { color: false, shape: false, lies: false }; begin(S, 5 + n * 9); S.eye = 0; }
  function direct(S) { if (S.row === 4 && !S.cue.color) { mark(S, 'color', true); mark(S, 'shape', true); S.wait = -0.7; } if (S.row === 8 && !S.cue.lies) { mark(S, 'lies', true); S.wait = -0.35; } }

  const TOGGLES = [{ k: 'color', on: 'Color marks', off: 'No color' }, { k: 'shape', on: 'Shape marks', off: 'No shape' }, { k: 'lies', on: 'Some marks lie', off: 'No lies' }];
  const CHIP = { y: VIEW + 8, w: 202, h: 40, x: (k) => 9 + k * 210 };
  function yourTurn(S, I) {
    const m = I.mouse; [['ArrowLeft', 'Digit1'], ['ArrowUp', 'Digit2'], ['ArrowRight', 'Digit3']].forEach((names, k) => { if (names.some((n) => I.pressed.has(n))) choose(S, k); });
    if (!m.clicked) return;
    if (m.y > VIEW) { const i = TOGGLES.findIndex((_, k) => m.x > CHIP.x(k) - 3 && m.x < CHIP.x(k) + CHIP.w + 3 && m.y < CHIP.y + CHIP.h + 5); if (i >= 0) mark(S, TOGGLES[i].k); return; }
    if (S.phase === 'top') { if (S.clock > 0.8) begin(S, S.seed + 7); return; }
    if (S.row >= ROWS) return;
    let best = -1, near = 74; S.rows[S.row].forEach((h, k) => { if (h.gone) return; const [x, y] = project(grip(h), S.eye), d = Math.hypot(m.x - x, m.y - y); if (d < near) { near = d; best = k; } }); if (best >= 0) choose(S, best);
  }

  // Moves the body: the hands hold, the chest hangs below them on a spring, and the feet step when they fall behind.
  function body(S, dt) {
    const [a, b] = [S.hands[S.lead], S.hands[1 - S.lead]], held = S.phase === 'slip' ? S.hands[1 - S.lead] : null;
    if (S.phase === 'top') {
      const u = ease(S.clock / 0.75), from = S.climbFrom ||= [...S.chest], stand = [0.1, TOP + 0.95, -0.5]; S.chest = mix(from, stand, u); S.chest[1] += Math.sin(u * Math.PI) * 0.35; S.chest[1] += Math.abs(Math.sin(Math.max(0, S.clock - 0.8) * 7)) * 0.10 * clamp(2.2 - S.clock, 0, 1);
      const wave = Math.sin(S.clock * 9) * 0.16; S.hands = [[-0.62 + wave * 0.4, 0.72, 0.05], [0.62 + wave * 0.4, 0.72, 0.05]].map((o, k) => mix(S.hands[k], add(S.chest, o), 1 - Math.exp(-dt * 12))); S.feet.forEach((f, k) => { f.at = mix(f.at, [S.chest[0] + (k ? 0.16 : -0.16), TOP + 0.08 + Math.max(0, S.chest[1] - stand[1]), S.chest[2]], 1 - Math.exp(-dt * 14)); f.t = 1; }); S.sway = toward(S.sway, 0, 6, dt); return;
    }
    S.climbFrom = null; let goal;
    if (held) { S.spin += (-S.swing * 22 - S.spin * 1.7) * dt; S.swing += S.spin * dt; const l = 1.02; goal = [held[0] + Math.sin(S.swing) * l, held[1] - Math.cos(S.swing) * l, held[2] + 0.22]; }
    else { S.swing = toward(S.swing, 0, 7, dt); S.spin = 0; const up = S.phase === 'reach' ? ease(S.clock / 0.16) : 0, lean = S.phase === 'reach' ? grip(S.reach.hold) : a; goal = mix(mix(a, b, 0.42), lean, up * 0.36); goal = [goal[0], goal[1] - 0.58 + up * 0.18, goal[2] + 0.17]; }
    const k = held ? 90 : 120, damp = held ? 12 : 15; S.speed = S.speed.map((v, q) => v + ((goal[q] - S.chest[q]) * k - v * damp) * dt); S.chest = add(S.chest, S.speed, dt);
    S.chest[1] += held ? 0 : Math.sin(S.t * 2.6) * 0.0006; S.sway = toward(S.sway, held ? S.swing * 0.75 : clamp((a[0] - b[0]) * -0.10 - S.speed[0] * 0.06, -0.35, 0.35), 10, dt);
    S.feet.forEach((f, q) => {
      const want = [S.chest[0] + (q ? 0.27 : -0.27) + S.sway * 0.5, S.chest[1] - 1.12 + (q === S.lead ? 0.12 : -0.08)], home = onWall(want[0], want[1], 0.13);
      if (held) { f.at = mix(f.at, [S.chest[0] + (q ? 0.15 : -0.15) - Math.sin(S.sway) * -1.0 + Math.sin(S.t * 11 + q * 2.4) * 0.12, S.chest[1] - 1.18, S.chest[2] + 0.05 + Math.sin(S.t * 13 + q * 3) * 0.12], 1 - Math.exp(-dt * 16)); f.t = 1; f.loose = true; return; }
      if (f.t >= 1 && (f.loose || far(f.at, home) > 0.36)) { f.from = [...f.at]; f.to = home; f.t = 0; f.loose = false; }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt * 6.5); f.at = mix(f.from, f.to, ease(f.t)); f.at[2] += Math.sin(f.t * Math.PI) * 0.12; }
    });
  }

  // ---------------------------------------------------------------- the picture
  const UP = T && new T.Vector3(0, 1, 0), way = T && new T.Vector3();
  function bone(mesh, a, b) { way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = way.length() || 1e-3; mesh.position.set(...a); mesh.quaternion.setFromUnitVectors(UP, way.multiplyScalar(1 / len)); mesh.scale.set(1, len, 1); }
  // Two bones from a to b with the joint pushed toward `pole`.
  function bend(a, b, one, two, pole) { const d = far(a, b) || 1e-3, dir = b.map((v, k) => (v - a[k]) / d), l = Math.min(d, (one + two) * 0.999), x = (one * one - two * two + l * l) / (2 * l), h = Math.sqrt(Math.max(0, one * one - x * x)), side_ = pole.reduce((s, v, k) => s + v * dir[k], 0), out = pole.map((v, k) => v - dir[k] * side_), n = Math.hypot(...out) || 1; return a.map((v, k) => v + dir[k] * x * (d / l) + out[k] / n * h); }

  function render(ctx, S, P) {
    const s = build();
    if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const t = S.t, { dots } = s, jolt = S.shake * 0.035, eye = S.eye + Math.sin(t * 61) * jolt; s.time.value = t; s.sky.material.uniforms.uUp.value = clamp(S.eye / (TOP - 0.6), 0, 1);
    s.camera.position.set(SHIFT[0], SHIFT[1] + eye, SHIFT[2]); s.camera.lookAt(AIM[0], AIM[1] + eye, AIM[2]); s.sun.position.set(7.5, S.eye + 3.2, 6.2); s.sun.target.position.set(0, S.eye + 0.2, -0.3);
    // holds
    const list = [START, ...S.rows.flat()];
    s.holds.forEach((mesh, k) => {
      const h = list[k]; mesh.visible = Boolean(h) && h.gone < 1.6 && Math.abs(h.y - S.eye) < 5; if (!mesh.visible) return;
      const start = h === START, now = !start && S.row < ROWS && S.rows[S.row].includes(h) && S.phase === 'ready', kind = start || !S.cue.shape ? 0 : marked(S, h) ? 1 : 2, tint = start || !S.cue.color ? LOOKS.none : marked(S, h) ? LOOKS.good : LOOKS.bad;
      mesh.geometry = s.kinds[kind]; mesh.material.uniforms.uTint.value.set(...mix(tint, TINT.white, h.chalk * 0.22 + (start ? 0 : S.flash * 0.8))); const g = h.gone, p = onWall(h.x, h.y, 0.02), a = h.x / ROUND;
      mesh.position.set(p[0] + g * 0.2, p[1] - g * g * 6, p[2] + g * 1.6); mesh.rotation.set(g * 7, a, g * 4); mesh.scale.setScalar(h.size * (now ? 1.06 + 0.05 * Math.sin(t * 5) : 1) * (h.chalk && !start ? 1.05 : 1));
    });
    // the climber
    const c = S.chest, tilt = S.sway, sn = Math.sin(tilt), cs = Math.cos(tilt), lay = (x, y, z) => [c[0] + x * cs - y * sn, c[1] + x * sn + y * cs, c[2] + z], face = S.phase === 'top';
    s.parts.torso.position.set(...lay(0, -0.42, 0)); s.parts.torso.rotation.set(face ? 0 : -0.06, face ? Math.PI * ease(S.clock / 0.9) : 0, tilt);
    const target = S.phase === 'reach' ? S.reach.hold : S.peek, look = target ? clamp((target.x - c[0]) * 0.6, -0.7, 0.7) : 0; S.gaze = toward(S.gaze, look, 9, S.dt); s.parts.head.position.set(...lay(0, 0.13, 0.02)); s.parts.head.rotation.set(face ? 0 : 0.42, face ? Math.PI * ease(S.clock / 0.9) : -S.gaze, tilt - S.gaze * 0.18);
    s.arms.forEach(([one, two, glove], k) => { const from = lay(k ? 0.19 : -0.19, 0.03, 0), to = S.hands[k], mid = bend(from, to, 0.46, 0.46, [k ? 0.8 : -0.8, -0.5, 0.55]); bone(one, from, mid); bone(two, mid, to); glove.position.set(...to); });
    s.legs.forEach(([one, two, boot], k) => { const from = lay(k ? 0.1 : -0.1, -0.44, 0), to = S.feet[k].at, mid = bend(from, add(to, [0, 0.08, 0]), 0.40, 0.40, [k ? 0.9 : -0.9, 0.1, 0.5]); bone(one, from, mid); bone(two, mid, add(to, [0, 0.08, 0.02])); boot.position.set(to[0], to[1], to[2] + 0.02); boot.rotation.set(face ? 0 : 0.35, (k ? -0.35 : 0.35), 0); });
    // the rope runs from the harness through a bolt beside every hold that held
    const path = [lay(0, -0.42, 0.12)], done = S.rows.slice(0, S.row).map((r) => r.find((h) => h.good)); s.bolts.forEach((b, k) => { const h = k ? done[k - 1] : START; b.visible = Boolean(h) && k < done.length + 1 && k !== done.length || k === 0; if (h) b.position.set(...onWall(h.x + 0.36, h.y - 0.3, 0.02)); }); for (let k = done.length - 1; k >= 0; k--) { const h = k ? done[k - 1] : START; path.push(onWall(h.x + 0.36, h.y - 0.3, 0.1)); } path.push(onWall(0.42, -4, 0.1));
    let n = 0; for (let k = 1; k < path.length && n < s.rope.length - 2; k++) { const a = path[k - 1], b = path[k], slack = mix(a, b, 0.5); slack[1] -= k === 1 ? 0.22 * (1 - S.shake) : 0.03; slack[2] += 0.05; bone(s.rope[n], a, slack); s.rope[n++].visible = true; bone(s.rope[n], slack, b); s.rope[n++].visible = true; } for (; n < s.rope.length; n++) s.rope[n].visible = false;
    // stones, chalk, birds and clouds that pass
    dots.begin();
    for (const b of S.bits) { const p = b.p; dots.put(p[0], p[1], p[2], b.size, light('#8a6d75'), clamp(2.4 - b.t * 1.6, 0, 1), DOT.square, { solid: 1, turn: b.turn + b.t * 9, tall: 0.7 }); }
    for (const f of S.puffs) for (let k = 0; k < 14; k++) { const a = k * 2.4, u = f.t, r = (1 - Math.exp(-u * 5)) * (f.bad ? 0.5 : 0.28); dots.put(f.p[0] + Math.cos(a) * r, f.p[1] + Math.sin(a) * r * 0.8 - (f.bad ? u * 0.5 : 0), f.p[2] + 0.12 + U.hash(k, 3) * 0.2, 0.07 + u * 0.2, f.bad ? light('#b58f8a', 0.8) : light('#fff2e0', 0.95), clamp(1 - u / 0.7, 0, 1) * 0.5, DOT.puff, { solid: 0.9, turn: k }); }
    for (let k = 0; k < 7; k++) { const u = (t * 0.022 * (1 + k * 0.08) + k / 7) % 1, x = -6 + u * 14, y = S.eye + 1.6 + (k % 4) * 0.35 + Math.sin(t * 0.7 + k) * 0.15 - 0.6, z = -7, flap = Math.sin(t * 7 + k * 2) * 0.5; for (const q of [-1, 1]) dots.put(x + q * 0.09, y + Math.abs(flap) * 0.07, z, 0.11, [0.05, 0.03, 0.08], 0.9, DOT.square, { solid: 1, turn: q * (0.35 + flap), tall: 0.16 }); }
    for (let k = 0; k < 9; k++) { const x = ((U.hash(k, 61) * 16 + t * (0.12 + 0.1 * U.hash(k, 62))) % 16) - 8, y = -1.6 + k * 1.35; for (let q = 0; q < 5; q++) dots.put(x + q * 0.55 - 1, y + Math.sin(q * 2.2 + k) * 0.18, k % 2 ? 2.2 : -3.6, 0.62 + 0.25 * U.hash(k, q), light('#ffb59a', 0.72), 0.13, DOT.puff, { solid: 0.55, turn: q + k }); }
    for (let k = 0; k < 40; k++) { const u = (U.hash(k, 71) + t * 0.05) % 1; dots.put((U.hash(k, 72) - 0.5) * 7 + Math.sin(t * 0.5 + k) * 0.4, S.eye - 3.4 + u * 7, 0.6 + U.hash(k, 73) * 2, 0.016, [2.4, 1.4, 0.7], Math.sin(u * Math.PI) * 0.8, DOT.disc); }
    if (S.phase === 'top' && S.clock > 0.6) { const w = S.clock - 0.6; for (let k = 0; k < 90; k++) { const a = k * 2.4, v = 1 + 2 * U.hash(k, 81), y = 3.4 * U.hash(k, 82) + 1.2; dots.put(0.1 + Math.cos(a) * v * Math.min(w, 1.4) * 0.8, TOP + 0.9 + y * w - 1.6 * w * w, 0.1 + Math.sin(a) * v * 0.5 * w, 0.045, [light('#ffd23f', 1.6), light('#ff6a5e', 1.6), light('#6fd3cf', 1.6), [1.8, 1.8, 1.8]][k % 4], clamp(2.4 - w, 0, 1), DOT.square, { turn: k + w * 6, solid: 0.7 }); } }
    dots.end(); S.gray = toward(S.gray, P.gray ? 1 : 0, 8, S.dt);
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.3, time: t, extra: { uGray: S.gray } });
  }

  function sample(ctx, S, x, y, look, P) {
    const yes = look === 'marked', ink = !S.cue.color || look === 'same' ? '#9b8799' : P.gray ? '#a3a3a3' : yes ? '#ff9a1f' : '#4aa9b8'; ctx.save(); ctx.translate(x, y); ctx.fillStyle = ink; ctx.beginPath(); for (let k = 0; k < 11; k++) { const a = k / 11 * TAU, r = 15 * (0.9 + 0.2 * U.hash(k, 4)); ctx.lineTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 0.8); } ctx.closePath(); ctx.fill();
    if (S.cue.shape && look !== 'same') { if (yes) { ctx.fillStyle = C.bg; ctx.beginPath(); ctx.ellipse(0, -4, 10, 3.4, 0, 0, TAU); ctx.fill(); } else { ctx.strokeStyle = C.bg; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-14, -3); ctx.lineTo(-5, 1); ctx.lineTo(0, -3); ctx.lineTo(6, 2); ctx.lineTo(15, -1); ctx.moveTo(0, -3); ctx.lineTo(2, -11); ctx.moveTo(-5, 1); ctx.lineTo(-7, 9); ctx.stroke(); } } ctx.restore();
  }
  function overlay(ctx, S, P) {
    const n = S.bars.length;
    if (S.phase === 'top') pill(ctx, 12, 12, `Up in ${S.time.toFixed(0)} s, ${S.slips} ${S.slips === 1 ? 'slip' : 'slips'}`, { color: S.slips > 3 ? C.yellow : C.good, size: 18 });
    else pill(ctx, 12, 12, S.phase === 'slip' ? 'It broke off' : S.row ? `${Math.round(S.row / ROWS * 100)}% up, ${S.slips} ${S.slips === 1 ? 'slip' : 'slips'}` : 'Which one holds you?', { color: S.phase === 'slip' ? C.bad : C.info, size: 17 });
    if (S.phase === 'ready' && S.row < ROWS) S.rows[S.row].forEach((h, k) => { if (h.gone) return; const [x, y, size] = project(grip(h), S.eye), aim = S.peek === h; ctx.strokeStyle = aim ? C.ink : C.ink + '66'; ctx.lineWidth = aim ? 3 : 1.8; ctx.setLineDash(aim ? [] : [5, 5]); ctx.beginPath(); ctx.arc(x, y, size * 0.36 + Math.sin(S.t * 5) * 1.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]); });
    ctx.lineWidth = 1; ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    TOGGLES.forEach(({ k, on, off }, i) => { const x = CHIP.x(i), { y, w, h } = CHIP, yes = S.cue[k], pop = S.pop?.k === i ? S.pop.t : 0, tone = k === 'lies' ? C.bad : C.good; ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, y + pop * 2, w, h, 12); ctx.fill(); ctx.strokeStyle = yes ? tone : C.line; ctx.lineWidth = yes ? 1.8 : 1; ctx.stroke(); ctx.fillStyle = yes ? tone : C.line; ctx.beginPath(); ctx.roundRect(x + 12, y + 11 + pop * 2, 32, 18, 9); ctx.fill(); U.circle(ctx, x + (yes ? 35 : 21), y + 20 + pop * 2, 6.5, C.ink); U.text(ctx, yes ? on : off, x + 54, y + 26 + pop * 2, yes ? C.ink : C.mute, 16.5); });
    // what each look has been worth so far
    const top = VIEW + 57, looks = S.cue.color || S.cue.shape ? ['marked', 'plain'] : ['same']; U.text(ctx, S.mine ? 'What you learned' : 'What it learned', 12, top + 12, C.mute, 14.5);
    looks.forEach((look, k) => { const note = S.tally[look], x = 30 + k * 132, y = top + 47; sample(ctx, S, x, y, look, P); U.text(ctx, note ? `${note.held} of ${note.tried}` : 'untried', x + 25, y + 1, note ? C.ink : C.mute, 17); U.text(ctx, note ? 'held' : look === 'same' ? 'all look alike' : '', x + 25, y + 17, C.mute, 14); });
    // how long each choice took
    const x0 = 296, wide = 334, y0 = VIEW + PANEL - 22, tall = 46, most = Math.max(2, ...S.bars.map((b) => b.sec)), bw = Math.min(17, (wide - 20) / Math.max(ROWS, n + 1) - 3); U.text(ctx, 'Seconds to choose', x0, top + 12, C.mute, 14.5); U.text(ctx, 'it broke off', W - 10, top + 12, C.bad, 14.5, 'right'); U.text(ctx, 'it held', W - 100, top + 12, C.good, 14.5, 'right'); ctx.fillStyle = C.line; ctx.fillRect(x0, y0, wide, 1);
    let shift = 0, from = 0; const spot = S.bars.map((b, k) => { if (k && b.key !== S.bars[k - 1].key) shift += 9; return x0 + k * (bw + 3) + shift; });
    S.bars.forEach((b, k) => { if (k === n - 1 || S.bars[k + 1].key !== b.key) { const a = spot[from], z = spot[k] + bw; ctx.fillStyle = C.mute; ctx.fillRect(a, y0 + 3, z - a, 1.5); if (z - a > 26) U.text(ctx, { none: z - a > 58 ? 'no marks' : 'none', sign: 'marks', lies: 'lies' }[b.key], (a + z) / 2, y0 + 17, C.mute, 12.5, 'center'); from = k + 1; } });
    S.bars.forEach((b, k) => { const h = Math.max(3, b.sec / most * tall) * ease(b.t * 5); ctx.fillStyle = b.slip ? C.bad : C.good; ctx.beginPath(); ctx.roundRect(spot[k], y0 - h, bw, h, [3, 3, 0, 0]); ctx.fill(); });
    if (S.phase === 'ready' && S.mine && S.row < ROWS) { const h = clamp(S.wait / most * tall, 0, tall); ctx.fillStyle = C.ink + '55'; ctx.fillRect((n ? spot[n - 1] + bw + 3 : x0), y0 - h, bw, h); }
  }

  const SAY = { none: 'no marks', sign: 'marks you can trust', lies: 'marks that sometimes lie' };
  define('affordances-signifiers-and-mental-models', {
    h: H, fidelity: 'playable',
    modelNote: 'In every row exactly one of three holds carries weight, picked at random. When you play, the times and slips are yours. When the demo plays itself, the climber goes for the look that has held most often so far and waits longer when the looks tell nothing apart. That is a simple model of learning, not a measurement of people.',
    play: { controls: 'tap a hold', tap: 'Tap' },
    hint: 'Climb the rock by tapping one of the three holds above you. One of them carries you and the other two break off. That is the affordance, and it never changes. What changes is the clue: switch on color or shape and the real holds are marked. Nobody tells you what the marks mean, so watch how fast you work it out. Then let some of the marks lie, and see how long you go on trusting them. Without color, a color mark is no clue at all. Keys: left, up and right arrows.',
    params: [{ k: 'gray', label: 'See it without color', type: 'bool', v: false }],
    init() { const S = { t: 0, dt: 0, random: U.rng(3), flash: 0, puffs: [], shake: 0, gaze: 0, gray: 0, eye: 0, mine: false, peek: null }; act(S, 0); for (let k = 0; k < 40; k++) body(S, 1 / 60); return S; },
    update(S, dt, P, I) {
      S.dt = dt; S.t += dt; S.clock += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; if (S.mine) { S.cue = { color: true, shape: true, lies: false }; begin(S, 31); } else act(S, 0); }
      if (S.mine) I.pinned = true; // the time you take is the point, so nobody hurries you
      if (S.phase !== 'top') S.time += dt;
      if (S.mine) { yourTurn(S, I); S.peek = null; if (S.phase === 'ready' && S.row < ROWS && I.mouse.inside) { let near = 74; for (const h of S.rows[S.row]) { if (h.gone) continue; const [x, y] = project(grip(h), S.eye), d = Math.hypot(I.mouse.x - x, I.mouse.y - y); if (d < near) { near = d; S.peek = h; } } } }
      if (S.phase === 'ready') {
        S.wait += dt; if (!S.mine) direct(S); if (S.row >= ROWS) { S.phase = 'top'; S.clock = 0; }
        else if (!S.mine) { S.think ||= believe(S); const { k, wait } = S.think; S.peek = S.rows[S.row][S.wait > wait * 0.6 ? k : Math.floor(S.wait * 4.5) % 3]; if (S.wait > wait) { S.think = null; choose(S, k); } }
      }
      if (S.phase === 'reach') { const { hold, hand, from } = S.reach, u = ease(S.clock / 0.2), to = grip(hold); S.hands[hand] = mix(from, to, u); S.hands[hand][2] += Math.sin(u * Math.PI) * 0.18; if (S.clock > 0.2) touch(S); }
      else if (S.phase === 'pull' && S.clock > 0.26) { S.phase = 'ready'; S.clock = 0; }
      else if (S.phase === 'slip') { const hand = S.lead, flail = add(S.chest, [(hand ? 0.55 : -0.55) + Math.sin(S.t * 15) * 0.12, 0.42 + Math.cos(S.t * 13) * 0.14, 0.28]), back = S.clock > 0.72 ? grip(S.on[hand]) : flail; S.hands[hand] = mix(S.hands[hand], back, 1 - Math.exp(-dt * 13)); if (S.clock > 1.0) { S.phase = 'ready'; S.clock = 0; S.lead = 1 - hand; S.hands[hand] = grip(S.on[hand]); } }
      else if (S.phase === 'top' && S.clock > (S.mine ? 4.5 : 3.0)) { if (S.mine) begin(S, S.seed + 7); else act(S, S.act + 1); }
      if (S.phase !== 'top') body(S, Math.min(dt, 1 / 40)); else body(S, dt);
      S.eye = toward(S.eye, clamp(S.chest[1] + 0.52, 0.4, TOP + 0.35), S.phase === 'slip' ? 2 : 3.2, dt); S.shake = toward(S.shake, 0, 5, dt);
      S.rows.flat().forEach((h) => { if (h.gone) h.gone += dt; }); S.bits.forEach((b) => { b.t += dt; b.v[1] -= 9 * dt; b.p = add(b.p, b.v, dt); }); S.bits = S.bits.filter((b) => b.t < 1.5); S.puffs.forEach((f) => { f.t += dt; }); S.puffs = S.puffs.filter((f) => f.t < 0.7); S.flash = toward(S.flash, 0, 4, dt); S.bars.forEach((b) => { b.t += dt; }); if (S.pop) S.pop.t = Math.max(0, S.pop.t - dt * 5);
    },
    draw(ctx, S, P) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S, P); overlay(ctx, S, P);
      const logs = ['none', 'sign', 'lies'].map((k) => [k, S.bars.filter((b) => b.key === k)]).filter(([, list]) => list.length > 1).map(([k, list]) => { const slips = list.filter((b) => b.slip).length; return `${SAY[k]}: ${(list.reduce((a, b) => a + b.sec, 0) / list.length).toFixed(1)} s a choice, ${slips} ${slips === 1 ? 'slip' : 'slips'} in ${list.length} grabs`; }), key = keyOf(S.cue), blind = P.gray && S.cue.color && !S.cue.shape;
      const now = blind ? 'Without color the marks are still there, and they say nothing. A shape would.' : key === 'none' ? (S.cue.lies ? 'A lie needs a mark that somebody believes. Switch on color or shape.' : 'One hold in each row is real, and nothing tells you which.') : key === 'sign' ? 'The mark means the same thing in every row, so one good grab is enough to trust it.' : 'In four of the twelve rows the mark sits on a hold that breaks.';
      U.captions = [{ color: key === 'sign' ? C.good : C.bad, caption: now }, ...(logs.length > 1 ? [{ color: C.info, caption: `This climb. ${logs.map((l) => l[0].toUpperCase() + l.slice(1)).join('. ')}.` }] : [])];
    },
  });
})();
