// needs: clayworks
// Projectiles and ballistics: five penguins in top hats slide over a frozen lake, and you throw snowballs. A ball needs time,
// so aim where the bird will be. Every dot behind a ball is one step of its flight. A ball that is tested only at its dots
// jumps through a pane of ice, and one that tests the whole way does not. At full speed the shot is a line and lands at once.
(() => {
  const { U, GL, Glow, Works, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { TAU, ease, toward, V, Clay, orb, egg, stick, melt, mesh, inside, slab, say } = Works;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 372, PANEL = 236, H = VIEW + PANEL;

  // ---------------------------------------------------------------- the lake, in meters: x to the right, y up, and -z away from you
  const HAND = [-1.22, 1.62, -0.45], PULL = 9.8, STEP = 1 / 60, BALL = 0.11, FENCE = { z: -11.2, top: 1.75, thick: 0.05, panes: [[-4.7, -2.5], [-1.1, 1.1], [2.5, 4.7]] };
  const FASTEST = 100; // from here on the shot is a line, tested once
  const BIRDS = [{ z: -7.6, wide: 5.6, speed: 3.4, at: 0.2 }, { z: -9.6, wide: 6.4, speed: 5.2, at: 0.62 }, { z: -13.4, wide: 7.6, speed: 4.4, at: 0.45 }, { z: -15.6, wide: 8.6, speed: 6.6, at: 0.9 }, { z: -19.5, wide: 10.5, speed: 7.6, at: 0.1 }];
  // Where a bird is at time t: it slides from one side to the other and back.
  function birdAt(b, t) { const lap = 4 * b.wide, s = (b.at * lap + b.speed * t) % lap, right = s < 2 * b.wide; return { x: right ? s - b.wide : 3 * b.wide - s, way: right ? 1 : -1 }; }
  const BODY = [[0, 0.40, 0.52], [0.42, 0.98, 0.34]]; // two balls: the belly, and the head with its hat [ahead, up, size]
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a);
  // How close the way from a to b comes to p. Without a sweep only b is looked at.
  function apart(a, b, p, sweep) { if (!sweep) return len(sub(b, p)); const d = sub(b, a), q = sub(p, a), k = clamp((d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1), 0, 1); return Math.hypot(q[0] - d[0] * k, q[1] - d[1] * k, q[2] - d[2] * k); }
  // What the way from a to b hits: a pane of ice, a bird or the ground. down = birds and panes that are out for now.
  function touch(a, b, t, sweep, down) {
    const list = [], near = (z) => Math.abs(z - a[2]);
    for (let k = 0; k < FENCE.panes.length; k++) {
      if (down.panes[k] > t) continue; const [x0, x1] = FENCE.panes[k], cross = (a[2] - FENCE.z) * (b[2] - FENCE.z) <= 0 && a[2] !== b[2], u = cross ? (FENCE.z - a[2]) / (b[2] - a[2]) : 1, x = lerp(a[0], b[0], sweep ? u : 1), y = lerp(a[1], b[1], sweep ? u : 1);
      if ((sweep ? cross : Math.abs(b[2] - FENCE.z) < FENCE.thick + BALL) && x > x0 - BALL && x < x1 + BALL && y < FENCE.top + BALL && y > 0) list.push([near(FENCE.z), { what: 'pane', k, at: [x, y, FENCE.z] }]);
      else if (!sweep && cross && lerp(a[0], b[0], u) > x0 && lerp(a[0], b[0], u) < x1 && lerp(a[1], b[1], u) < FENCE.top) list.push([1e9, { what: 'through', k, at: [lerp(a[0], b[0], u), lerp(a[1], b[1], u), FENCE.z] }]);
    }
    for (let k = 0; k < BIRDS.length; k++) { if (down.birds[k] > t) continue; const bird = birdAt(BIRDS[k], t); for (const [ahead, up, size] of BODY) { const p = [bird.x + ahead * bird.way, up, BIRDS[k].z]; if (apart(a, b, p, sweep) < size + BALL) { list.push([near(BIRDS[k].z), { what: 'bird', k, hat: up > 0.6, at: p }]); break; } } }
    if (b[1] < BALL) list.push([1e8, { what: 'ice', at: [b[0], 0.02, b[2]] }]);
    list.sort((p, q) => p[0] - q[0]); return list[0]?.[1] || null;
  }
  // rule: speed in m/s, drop (gravity), sweep
  const throwBall = (dir, t, rule) => ({ p: [...HAND], v: dir.map((q) => q * rule.speed), t, born: t, path: [[...HAND]] });
  function fly(ball, rule, down) { const a = ball.p; ball.t += STEP; if (rule.drop) ball.v[1] -= PULL * STEP; ball.p = a.map((v, k) => v + ball.v[k] * STEP); ball.path.push(ball.p); return touch(a, ball.p, ball.t, rule.sweep, down) || (ball.p[2] < -30 ? { what: 'gone', at: ball.p } : null); }
  // Where to aim: the first moment at which a ball thrown now can be where the bird will be. Without gravity this is the
  // quadratic equation of the lesson. With it, the moment is looked for step by step and then narrowed down.
  function lead(k, t, rule) {
    const up = 0.62, there = (dt) => { const b = birdAt(BIRDS[k], t + dt); return [b.x + 0.15 * b.way - HAND[0], up - HAND[1] + (rule.drop ? PULL * dt * (dt + STEP) / 2 : 0), BIRDS[k].z - HAND[2]]; };
    if (rule.speed >= FASTEST) { const d = there(0); d[1] = up - HAND[1]; return { t: 0, dir: d.map((v) => v / len(d)) }; }
    const short = (dt) => len(there(dt)) - rule.speed * dt; let hi = 0; while (hi < 4 && short(hi) > 0) hi += 0.02; if (hi >= 4) return null; let lo = hi - 0.02; for (let q = 0; q < 12; q++) { const mid = (lo + hi) / 2; if (short(mid) > 0) lo = mid; else hi = mid; } const d = there(hi); return { t: hi, dir: d.map((v) => v / len(d)) };
  }
  const straight = (k, t) => { const b = birdAt(BIRDS[k], t), d = [b.x + 0.15 * b.way - HAND[0], 0.62 - HAND[1], BIRDS[k].z - HAND[2]]; return d.map((v) => v / len(d)); };
  const nudge = (dir, size, random) => { const d = dir.map((v, k) => v + (k < 2 ? (random() + random() - 1) * size : 0)); return d.map((v) => v / len(d)); };
  const THROWS = 40, tables = new Map();
  // Forty throws without a picture: straight at the bird, at the place where it will be, and there with a small error.
  function table(rule) {
    const key = [rule.speed, rule.drop, rule.sweep].join(' '); if (tables.has(key)) return tables.get(key); const none = { birds: [], panes: [9e9, 9e9, 9e9] }, random = U.rng(4), hits = [0, 0, 0];
    for (let n = 0; n < THROWS; n++) { const k = n % BIRDS.length, t = 3 + n * 1.37, best = lead(k, t, rule); [straight(k, t), best?.dir, best && nudge(best.dir, 0.075, random)].forEach((dir, way) => { if (!dir) return; let end; if (rule.speed >= FASTEST) end = shoot(dir, t, none); else { const ball = throwBall(dir, t, rule); while (!(end = fly(ball, rule, none)) || end.what === 'through'); } if (end.what === 'bird') hits[way]++; }); }
    tables.set(key, hits); return hits;
  }
  // Hitscan: one long line, now.
  const shoot = (dir, t, down) => { const k = Math.min(40, dir[1] < 0 ? (HAND[1] - BALL * 0.9) / -dir[1] : 40), end = HAND.map((v, q) => v + dir[q] * k); return touch(HAND, end, t, true, down) || { what: 'gone', at: end }; };

  // ---------------------------------------------------------------- the lake
  const EYE = [0, 2.35, 3.5], AIM = [0, 1.05, -8], LENS = 40, ME = [-1.72, 0, -0.05];
  const SKY = `uniform float uTime; float ridge(float x, float s, float k) { return noise(vec2(x * k + s, s)) * 0.6 + noise(vec2(x * k * 2.3 + s, s + 4.0)) * 0.28 + noise(vec2(x * k * 6.0, s)) * 0.12; }
    // a curtain of light: a wavy lower edge, and rays that fade upwards
    vec3 curtain(vec2 p, float s, float low, float tall, vec3 foot, vec3 top) { float bend = noise(vec2(p.x * 2.1 + s + uTime * 0.03, s)), edge = low + 0.20 * (bend - 0.5), h = (p.y - edge) / tall; float rays = 0.35 + 0.65 * noise(vec2((p.x + bend * 0.25) * 38.0 + s, uTime * 0.25)); float a = smoothstep(-0.05, 0.05, h) * exp(-max(h, 0.0) * 2.6) * rays * smoothstep(0.15, 0.5, noise(vec2(p.x * 1.4 - uTime * 0.02, s + 9.0))); return a * mix(foot, top, smoothstep(0.05, 0.9, h)); }
    void main() { vec2 p = vAt; float up = clamp((p.y - 0.655) / 0.345, 0.0, 1.0); vec3 c = mix(vec3(0.05, 0.24, 0.36), vec3(0.03, 0.09, 0.26), smoothstep(0.0, 0.6, up)); c = mix(c, vec3(0.012, 0.03, 0.12), smoothstep(0.4, 1.1, up));
      vec2 g = p * vec2(172.0, 100.0), cell = floor(g); float star = hash(cell); c += vec3(1.6, 1.8, 2.2) * step(0.985, star) * smoothstep(0.32, 0.0, length(fract(g) - 0.5)) * (0.5 + 0.5 * sin(uTime * 2.0 + star * 900.0));
      c += curtain(p, 3.0, 0.76, 0.17, vec3(0.25, 2.3, 1.15), vec3(0.55, 0.35, 1.7)) + curtain(p, 17.0, 0.83, 0.20, vec3(0.15, 1.7, 1.25), vec3(1.3, 0.25, 1.3)) * 0.8;
      vec2 q = (p - vec2(0.80, 0.90)) * vec2(1.72, 1.0); float r = length(q); c += vec3(0.5, 0.6, 0.7) * exp(-r * 14.0); c = mix(c, vec3(3.0, 2.9, 2.5), smoothstep(0.036, 0.032, r));
      for (int k = 0; k < 2; k++) { float f = float(k), size = mix(0.17, 0.10, f), s = mix(3.0, 11.0, f), w = mix(3.4, 6.5, f), h = 0.655 + size * ridge(p.x, s, w); float lit = ridge(p.x + 0.006, s, w) - ridge(p.x - 0.006, s, w), face = noise(vec2(p.x * 26.0 + p.y * 40.0, p.y * 30.0 + f)) - 0.5; vec3 m = mix(mix(vec3(0.05, 0.13, 0.28), vec3(0.03, 0.10, 0.22), f), vec3(0.13, 0.42, 0.55), smoothstep(0.04, -0.05, lit + face * 0.04)); m = mix(m, vec3(0.06, 0.28, 0.40), (1.0 - f) * 0.3 + 0.3 * smoothstep(0.06, 0.0, p.y - 0.655)); c = mix(c, m, smoothstep(0.003, -0.003, p.y - h)); }
      gl_FragColor = vec4(c, 1.0); }`;
  const FLAT = 'varying vec3 vSpot; varying vec4 vClip; void main() { vSpot = (modelMatrix * vec4(position, 1.0)).xyz; vClip = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); gl_Position = vClip; }';
  const ICE = () => `${Glow.NOISE} varying vec3 vSpot; varying vec4 vClip; uniform sampler2D uMirror; uniform vec4 uBird[5]; uniform vec4 uBall;
    float cracks(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(hash(i + g), hash(i + g + 31.7)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
    void main() {
      vec2 p = vSpot.xz; vec3 see = normalize(cameraPosition - vSpot); vec2 bent = p + 0.5 * vec2(fbm(p * 0.7), fbm(p * 0.7 + 7.0)), deep = bent + see.xz / see.y * 0.16; float far = length(p - cameraPosition.xz);
      vec3 c = mix(vec3(0.010, 0.10, 0.20), vec3(0.03, 0.27, 0.38), noise(p * 0.45)); c += vec3(0.20, 0.42, 0.48) * 0.35 * smoothstep(0.10, 0.0, cracks(deep * 0.55)); float line = smoothstep(0.030 + far * 0.0025, 0.0, cracks(bent * 0.42 + 3.0)); c = mix(c, vec3(0.75, 0.93, 1.0), line * 0.75);
      float bubble = smoothstep(0.80, 0.88, noise(p * 9.0)) * smoothstep(0.55, 0.7, noise(p * 0.8)); c += vec3(0.3, 0.45, 0.5) * bubble * 0.5; float scratch = smoothstep(0.62, 0.80, noise(vec2(p.x * 0.6, p.y * 24.0))) * 0.10; c += scratch;
      vec2 at = vClip.xy / vClip.w * 0.5 + 0.5; at.y = 1.0 - at.y; vec2 rough = 0.012 * (vec2(noise(p * 3.0), noise(p * 3.0 + 9.0)) - 0.5); vec3 m = vec3(0.0); for (int k = 0; k < 5; k++) { float s = float(k) - 2.0; m += texture2D(uMirror, clamp(at + rough + vec2(0.0, s * 0.005), 0.002, 0.998)).rgb * (3.0 - abs(s)); } m /= 9.0; c = mix(c, m, 0.30 + 0.62 * pow(1.0 - max(see.y, 0.0), 4.0));
      for (int k = 0; k < 5; k++) { vec2 e = (p - uBird[k].xy) * vec2(1.0, 1.7); c *= 1.0 - 0.5 * smoothstep(0.85, 0.15, length(e)); } c *= 1.0 - 0.6 * uBall.w * smoothstep(0.20, 0.05, length(p - uBall.xy));
      float snow = smoothstep(0.63, 0.70, fbm(p * vec2(0.42, 0.7) + 2.0) + 0.05 * noise(p * 7.0)); float bank = smoothstep(-19.8, -23.0, p.y + 1.4 * noise(p * 0.5)); snow = max(snow * 0.7, bank); vec3 white = mix(vec3(0.20, 0.38, 0.58), vec3(0.50, 0.82, 0.88), 0.45 + 0.55 * noise(p * 1.3 + 4.0)); c = mix(c, white, snow); c = mix(c, vec3(0.06, 0.28, 0.40), smoothstep(20.0, 60.0, far) * 0.8);
      gl_FragColor = vec4(c, 1.0); }`;

  // A penguin on its belly. It looks along +z.
  function penguin(shapes, scarf) {
    const root = new T.Group(), spin = new T.Group(); root.add(spin); const { coat, gloss, felt } = shapes; spin.add(mesh(shapes.body, coat), mesh(shapes.face, gloss)); const band = mesh(new Clay().at(0, 0.60, 0.40, 0.75).pot([[0.20, -0.05], [0.265, -0.04], [0.275, 0.03], [0.21, 0.05]], scarf).at(0.17, 0.42, 0.55, 0.2, 0, 0.3).pad(0, 0, 0, 0.12, 0.30, 0.05, 0.02, scarf).build(), felt); spin.add(band);
    const wings = [1, -1].map((s) => { const w = mesh(shapes.wing, coat); w.position.set(s * 0.29, 0.46, 0.16); w.scale.x = s; spin.add(w); return w; }), hat = mesh(shapes.hat, felt); root.add(hat); return { root, spin, wings, hat };
  }
  function shapesOf() {
    const black = light('#1d2433'), blue = light('#2f4266'), white = light('#fbf6ee'), orange = light('#ff8a1f'), sun = light('#ffcf4a'), ink = light('#0c0d12'), red = light('#d8322d'), hat = light('#241d2b');
    const body = Works.skin((x, y, z) => { let d = egg(x, y, z, 0, 0.36, -0.04, 0.34, 0.32, 0.62); d = melt(d, stick(x, y, z, [0, 0.44, 0.28], [0, 0.74, 0.50], 0.23, 0.225), 0.16); d = melt(d, stick(x, y, z, [0, 0.30, -0.58], [0, 0.30, -0.78], 0.10, 0.03), 0.12); return d; }, [-0.5, -0.05, -0.92], [0.5, 1.08, 0.82], 0.042, (x, y, z) => { const ax = Math.abs(x); if (z > 0.30 && y > 0.58) { const cheek = Math.hypot(ax - 0.17, (y - 0.70) * 1.1, z - 0.62); if (cheek < 0.13) return cheek > 0.098 ? sun : white; return black; } if (y < 0.27 + 0.10 * clamp(z, -0.5, 0.5) || (z > 0.34 && y < 0.58)) return white; return y > 0.58 ? blue : black; });
    const face = new Clay(); face.at(0, 0.72, 0.70, Math.PI / 2 + 0.1).pot([[0.085, 0], [0.06, 0.08], [0, 0.21]], [orange, sun]); face.at(); for (const s of [-1, 1]) face.ball(s * 0.115, 0.80, 0.675, 0.046, 0.055, 0.03, light('#ffffff')).ball(s * 0.112, 0.80, 0.702, 0.026, 0.034, 0.016, ink); for (const s of [-1, 1]) { face.ball(s * 0.15, 0.24, -0.72, 0.10, 0.035, 0.15, orange); for (const k of [-1, 0, 1]) face.ball(s * 0.15 + k * 0.065, 0.24, -0.86, 0.035, 0.028, 0.06, orange); }
    const wing = new Clay().at(0.16, -0.02, -0.18, 0, -0.55).ball(0, 0, 0, 0.12, 0.04, 0.34, black).build(), top = new Clay().pot([[0, 0], [0.25, 0], [0.265, 0.015], [0.25, 0.03], [0.155, 0.035]], hat).pot([[0.158, 0.03], [0.162, 0.10]], red).pot([[0.155, 0.10], [0.175, 0.34], [0.165, 0.355], [0, 0.36]], hat).build();
    return { body, face: face.build(), wing, hat: top, coat: Glow.clay({ rough: 0.42, grain: 0.08, scale: 10, rim: [0.25, 0.75, 0.70] }), gloss: Glow.clay({ rough: 0.25, grain: 0.03, rim: [0.10, 0.22, 0.2] }), felt: Glow.clay({ rough: 0.8, grain: 0.12, scale: 14, rim: [0.25, 0.65, 0.62], side: T.DoubleSide }) };
  }

  let stage = null;
  const open = window.Demo.art.inParts(function* () {
    if (!T) return null; const view = Glow.view({ shadows: true }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.2, 160); camera.position.set(...EYE); camera.lookAt(...AIM); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); const time = { value: 0 }; scene.add(Glow.cover(SKY, { uTime: time }));
    const sun = new T.DirectionalLight(0x8ff5ea, 4.2); sun.position.set(7, 6.5, -13); sun.target.position.set(0, 0, -7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 34 }); const front = new T.DirectionalLight(0xffdcb8, 2.7); front.position.set(-3, 5, 7); scene.add(sun, sun.target, front, new T.HemisphereLight(0x8fe8d8, 0x3a6f9a, 1.25));
    // the mirror sees the lake from below. Its picture is upside down, so that faces keep their front side
    const mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }), back = new T.PerspectiveCamera(LENS, W / VIEW, 0.2, 160), down = new T.Matrix4().makeScale(1, -1, 1); back.matrixAutoUpdate = back.matrixWorldAutoUpdate = false; back.matrixWorld.copy(down).multiply(camera.matrixWorld); back.matrixWorldInverse.copy(back.matrixWorld).invert(); back.projectionMatrix.copy(camera.projectionMatrix).multiply(down); back.projectionMatrixInverse.copy(back.projectionMatrix).invert();
    const flat = new T.PlaneGeometry(220, 120); flat.rotateX(-Math.PI / 2); flat.translate(0, 0, -52); const lake = new T.Mesh(flat, new T.ShaderMaterial({ vertexShader: FLAT, fragmentShader: ICE(), uniforms: { uMirror: { value: mirror.texture }, uBird: { value: new Float32Array(20) }, uBall: { value: [0, 0, 0, 0] } } })); lake.frustumCulled = false; scene.add(lake);
    yield; const frost = Glow.clay({ rough: 0.7, grain: 0.12, scale: 5, rim: [0.12, 0.34, 0.36] }), icy = new Glow.Solid(), random = U.rng(9), pale = [light('#3f8fb4'), light('#7cc4d8'), light('#2c6f9c')];
    for (const [x, z, r, h] of [[-13.5, -27, 3.0, 3.6], [-8.4, -31, 2.0, 2.2], [2.2, -34, 2.6, 2.4], [10.5, -28, 2.4, 3.2], [16.5, -30, 3.4, 4.6], [-19, -31, 3.6, 5.0]]) { const lumps = Array.from({ length: 60 }, () => 0.7 + random() * 0.55); icy.turned([[r, -0.2], [r * 0.86, h * 0.30], [r * 0.55, h * 0.62], [r * 0.30, h * 0.86], [0.01, h]], 7, pale, { x, z, smooth: false, wobble: (k, i) => lumps[k + i * 7] }); } const bergs = mesh(icy.build(), frost); bergs.castShadow = false; scene.add(bergs);
    yield; const snow = light('#dcecff'), shade = light('#a9cdee'), fort = new Clay(); for (let row = 0; row < 2; row++) for (let k = -7; k < 8; k++) { const x = (k + (row % 2) * 0.5) * 0.58, curve = 0.05 * x * x; fort.at(x, 0.15 + row * 0.29, -1.25 + curve, 0, -0.1 * x).pad(0, 0, 0, 0.55, 0.29, 0.34, 0.07, k % 3 ? snow : shade); } for (const [x, y, z] of [[0, 0, 0], [0.24, 0, 0.02], [-0.24, 0, 0.01], [0.12, 0, 0.2], [-0.12, 0, 0.2], [0.12, 0.19, 0.08], [-0.12, 0.19, 0.08], [0, 0.36, 0.1]]) fort.at(1.25, 0.70, -1.2).ball(x, y, z, 0.125, 0.125, 0.125, snow); fort.at(0, -0.12, 1.2).ball(0, 0, 0, 4.6, 0.30, 2.6, snow); scene.add(mesh(fort.build(), frost));
    yield; const wood = [light('#a8683a'), light('#7f4a28')], posts = new Clay(); for (const [x0, x1] of FENCE.panes) { const mid = (x0 + x1) / 2, wide = x1 - x0; for (const x of [x0, x1]) posts.at(x, FENCE.top / 2 + 0.04, FENCE.z).pad(0, 0, 0, 0.13, FENCE.top + 0.16, 0.13, 0.03, wood[0]).at(x, FENCE.top + 0.17, FENCE.z).ball(0, 0, 0, 0.12, 0.07, 0.12, snow); posts.at(mid, FENCE.top + 0.02, FENCE.z).pad(0, 0, 0, wide, 0.11, 0.11, 0.03, wood[1]).at(mid, FENCE.top + 0.10, FENCE.z).pad(0, 0, 0, wide - 0.1, 0.08, 0.13, 0.035, snow).at(mid, 0.10, FENCE.z).pad(0, 0, 0, wide, 0.12, 0.11, 0.03, wood[1]); } scene.add(mesh(posts.build(), Glow.clay({ rough: 0.8, grain: 0.3, scale: 9, rim: [0.16, 0.36, 0.34] })));
    const rime = GL.canvasTex(256, 192, (c, w, h) => { c.fillStyle = 'rgba(170,240,250,0.26)'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.75)'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 7; for (const x of [40, 74, 170]) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 60, 0); c.stroke(); } });
    const panes = FENCE.panes.map(([x0, x1]) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, FENCE.top), new T.MeshStandardMaterial({ map: rime, transparent: true, roughness: 0.15, emissive: 0x3a6a78, emissiveIntensity: 0.35, depthWrite: false, side: T.DoubleSide })); m.position.set((x0 + x1) / 2, FENCE.top / 2 + 0.04, FENCE.z); m.renderOrder = 4; scene.add(m); return m; });
    yield; const shapes = shapesOf(); yield; const birds = ['#ff5a4e', '#ffc93c', '#7fd36b', '#c58bff', '#ff8fc0'].map((c) => { const b = penguin(shapes, light(c)); scene.add(b.root); b.root.scale.setScalar(1.18); return b; });
    yield; const hero = Works.robot(); scene.add(hero.root, hero.cape); const ball = mesh(new Clay().ball(0, 0, 0, BALL * 1.15, BALL * 1.15, BALL * 1.15, snow).build(), frost), load = mesh(ball.geometry, frost); scene.add(ball); hero.root.add(load);
    const lines = Glow.lines(60, W, VIEW), dots = Glow.sprites(520); scene.add(lines, dots); return (stage = { view, scene, camera, back, mirror, lake, time, panes, birds, robot: hero, ball, load, lines, dots });
  });
  const project = (p) => { const q = V(...p).project(stage.camera); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * VIEW, q.z]; };
  // The pointer names a direction. The ball starts beside the eye, so both lines are made to meet at the depth of the bird that is meant.
  function toward3(x, y, z) { const d = V(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(stage.camera).sub(stage.camera.position), k = (z - EYE[2]) / Math.min(-1e-3, d.z), p = [EYE[0] + d.x * k, EYE[1] + d.y * k, z], q = sub(p, HAND); return q.map((v) => v / len(q)); }
  const onScreen = (dir, z) => { const k = (z - HAND[2]) / dir[2]; return project(HAND.map((v, q) => v + dir[q] * k)); };

  // ---------------------------------------------------------------- the picture
  function render(ctx, S) {
    const s = open(); if (!s) { Works.lost(ctx, H); return; }
    const t = S.t, dt = S.lag, u = s.lake.material.uniforms; S.lag = 0; s.time.value = t;
    s.birds.forEach((b, k) => {
      const q = birdAt(BIRDS[k], t), hit = S.hit[k], since = t - hit, out = since < REST;
      b.root.position.set(q.x, 0.02 * Math.sin(t * 9 + k) + 0.02 + (out ? Math.max(0, Math.sin(Math.min(1, since / 0.45) * Math.PI)) * 0.55 : 0), BIRDS[k].z); b.face = toward(b.face ?? q.way, q.way, 7, Math.min(dt, 0.1)); b.root.rotation.y = b.face * Math.PI / 2;
      b.spin.rotation.set(-0.06 + 0.03 * Math.sin(t * 5 + k), out ? 15 * (1 - Math.exp(-since * 1.5)) : 0, out && since < 0.5 ? Math.sin(since * 12) * 0.5 : 0.04 * Math.sin(t * 7 + k * 2)); b.wings.forEach((w, i) => { w.rotation.set(0, 0, (i ? -1 : 1) * (out ? 0.6 * Math.sin(t * 34) : 0.12 * Math.sin(t * 6 + k))); });
      const fly = S.hats[k]; if (out && fly) { b.root.worldToLocal(tmp.set(...fly.p)); b.hat.position.copy(tmp); b.hat.rotation.set(fly.r * 1.3, fly.r, fly.r * 0.7); b.hat.visible = since < REST - 0.5; } else { const drop = clamp((since - REST) / 0.4, 0, 1); b.hat.visible = true; b.hat.position.set(0, 0.935 + (1 - ease(drop)) * 2.2, 0.50); b.hat.rotation.set(-0.16, 0, 0.06 * Math.sin(t * 5 + k)); }
      u.uBird.value.set([q.x, BIRDS[k].z, 0, 0], k * 4);
    });
    s.panes.forEach((m, k) => { const back = S.down.panes[k] - t; m.visible = back < 0.35; m.scale.y = back > 0 ? 1 - back / 0.35 : 1; m.position.y = 0.04 + FENCE.top / 2 * m.scale.y; });
    const b = S.ball; s.ball.visible = !!b; u.uBall.value = b ? [b.p[0], b.p[2], 0, 1] : [0, 0, 0, 0]; if (b) s.ball.position.set(...b.p);
    // the robot: it leans the way it aims, and its right arm follows the ball
    const r = s.robot, since = t - S.threw, u0 = clamp(since / 0.42, 0, 1), dir = S.dir, side = clamp(dir[0] * 1.2, -0.7, 0.7), swing = since < 0.42; r.root.position.set(ME[0], 0.30 + (swing ? 0.12 * Math.sin(u0 * Math.PI) : 0), ME[2]); r.root.rotation.y = Math.PI - side; r.root.scale.setScalar(1.12); const ready = clamp((since - 0.55) / 0.3, 0, 1), cheer = t - S.scored < 1;
    const hand = swing ? [lerp(-0.42, 0.12, ease(u0)), lerp(1.45, 0.62, ease(u0)), lerp(0.05, 0.62, Math.sin(u0 * Math.PI))] : [lerp(0.12, -0.46, ease(ready)), lerp(0.62, 1.32, ease(ready)), lerp(0.4, -0.16, ease(ready))]; r.pose({ hands: [cheer ? [0.42, 1.45, 0] : [0.40, lerp(0.95, 0.7, u0), lerp(0.42, -0.1, swing ? u0 : 0)], hand], feet: [[0.17, 0, 0.12], [-0.17, 0, -0.14]], turn: swing ? lerp(0.7, -0.5, ease(u0 * 1.4)) * -1 : -0.35 * ready, lean: swing ? 0.22 * Math.sin(u0 * Math.PI) : -0.06, look: [0.05, side * -0.3 + (swing ? 0 : 0.25 * ready), 0], hop: cheer ? Math.abs(Math.sin(t * 9)) * 0.12 : 0, eyes: cheer ? 'glad' : 'open' }); s.load.visible = ready > 0.3; s.load.position.set(hand[0], hand[1] + 0.14, hand[2]); r.swing(dt, V(3.2 + 1.8 * Math.sin(t * 1.7), 1 + Math.sin(t * 2.9), 2.4), 0.32);
    const { lines, dots } = s; lines.begin(); dots.begin(); S.bits.draw(dots);
    for (const w of S.paths) { const fade = clamp(1 - (t - w.end) / 2.2, 0, 1) || 0, a = w.end ? fade : 1; if (w.line) lines.put(w.path[0], w.path[1], 5, [2.6, 0.9, 0.5], (t - w.end < 0.12 ? 1 : 0.5) * a); else w.path.forEach((p, k) => { if (k > 1) dots.put(p[0], p[1], p[2], 0.055, [1.0, 0.25, 0.10], 0.95 * a, DOT.disc, { solid: 1 }); }); if (w.jump) { const e = w.jump; for (const p of e) dots.put(p[0], p[1], p[2], 0.28, [2.4, 0.3, 0.5], a, DOT.ring); lines.put(e[0], e[1], 3, [2.2, 0.3, 0.5], a); } }
    for (let k = 0; k < 90; k++) { const v = 0.4 + U.hash(k, 1), y = 5 - ((t * 0.55 * v + U.hash(k, 2) * 5) % 5), x = -8 + 16 * U.hash(k, 3) + 0.5 * Math.sin(t * v + k), z = 0.5 - 14 * U.hash(k, 4); dots.put(x, y, z, 0.022, [1.3, 1.25, 1.3], 0.7, DOT.disc); } lines.end(); dots.end();
    const { r: gpu } = s.view, k = Math.min(ctx.getTransform().a || 1, 2) * 0.6, pw = Math.round(W * k), ph = Math.round(VIEW * k); if (s.mirror.width !== pw || s.mirror.height !== ph) s.mirror.setSize(pw, ph); s.lake.visible = false; gpu.toneMapping = T.NoToneMapping; gpu.shadowMap.enabled = true; gpu.shadowMap.type = T.PCFShadowMap; gpu.setRenderTarget(s.mirror); gpu.render(s.scene, s.back); gpu.setRenderTarget(null); s.lake.visible = true; gpu.shadowMap.autoUpdate = false;
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.34, expose: 0.62, time: t }); gpu.shadowMap.autoUpdate = true;
  }
  const tmp = T && V();

  // ---------------------------------------------------------------- what is drawn over it, and the panel
  function aids(ctx, S) {
    if (S.help) BIRDS.forEach((b, k) => { // for the bird next to the pointer: where it will be when a ball gets there
      if (k !== S.near || S.down.birds[k] > S.t) return; const best = lead(k, S.t, S.rule); if (!best) return; const [x, y] = onScreen(best.dir, b.z), q = birdAt(b, S.t), [bx, by] = project([q.x + 0.15 * q.way, 0.62, b.z]); ctx.lineWidth = 3; ctx.strokeStyle = C.yellow; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); U.circle(ctx, x, y, 13, C.yellow + '55', C.yellow); U.circle(ctx, x, y, 3, C.yellow); if (best.t > 0 && !S.notes.length) { ctx.globalAlpha = 1; pill(ctx, clamp(x, 60, W - 60), Math.max(8, y - 50), `${best.t.toFixed(1)} s`, { align: 'center', size: 17, ink: C.yellow }); } });
    const [x, y] = S.spot; for (const [color, w] of [[C.bg + 'cc', 6], ['#ffffff', 2.6]]) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), n = Math.sin(a); ctx.moveTo(x + c * 7, y + n * 7); ctx.lineTo(x + c * 18, y + n * 18); } ctx.stroke(); } ctx.lineCap = 'butt';
    for (const n of S.notes) { const p = project(n.at), nx = clamp(p[0], 90, W - 90), ny = clamp(p[1] - 26 - 18 * ease(n.t * 4), 84, VIEW - 30); ctx.globalAlpha = clamp((1.6 - n.t) * 4, 0, 1); pill(ctx, nx, ny - 20, n.text, { align: 'center', size: 19, ink: n.tone }); ctx.globalAlpha = 1; }
  }
  const MAP = [10, VIEW + 10, 206, 216], SPEED = [240, VIEW + 36, 376, 26], KEYS = [{ k: 'drop', box: [230, VIEW + 74, 170, 36], name: 'Balls drop' }, { k: 'help', box: [408, VIEW + 74, 222, 36], name: 'Show the lead' }, { k: 'sweep', box: [230, VIEW + 115, 400, 36], name: 'Test the whole path' }];
  function map(ctx, S) {
    const [x, y, w, h] = MAP, k = 9.4, X = (v) => x + w / 2 + v * k, Y = (v) => y + h - 16 + v * k; slab(ctx, MAP, '#123038'); ctx.save(); ctx.beginPath(); ctx.roundRect(...MAP, 9); ctx.clip(); ctx.lineWidth = 4; ctx.strokeStyle = '#a9e6f5'; FENCE.panes.forEach(([a, b], q) => { ctx.globalAlpha = S.down.panes[q] > S.t ? 0.2 : 1; ctx.beginPath(); ctx.moveTo(X(a), Y(FENCE.z)); ctx.lineTo(X(b), Y(FENCE.z)); ctx.stroke(); }); ctx.globalAlpha = 1;
    const last = S.paths.at(-1); if (last?.plan) { const { was, will } = last.plan; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.strokeStyle = C.mute; ctx.beginPath(); ctx.moveTo(X(HAND[0]), Y(HAND[2])); ctx.lineTo(X(was[0]), Y(was[2])); ctx.lineTo(X(will[0]), Y(will[2])); ctx.stroke(); ctx.setLineDash([]); U.circle(ctx, X(was[0]), Y(was[2]), 6, null, C.mute); }
    BIRDS.forEach((b, q) => { const p = birdAt(b, S.t), out = S.t - S.hit[q] < REST, px = X(p.x), py = Y(b.z); ctx.fillStyle = out ? C.mute : C.ink; ctx.beginPath(); ctx.ellipse(px, py, 8, 5, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(px + p.way * 7, py - 3); ctx.lineTo(px + p.way * 14, py); ctx.lineTo(px + p.way * 7, py + 3); ctx.fill(); });
    if (last) { ctx.fillStyle = ctx.strokeStyle = C.accent; if (last.line) { ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(X(last.path[0][0]), Y(last.path[0][2])); ctx.lineTo(X(last.path[1][0]), Y(last.path[1][2])); ctx.stroke(); } else for (const p of last.path) U.circle(ctx, X(p[0]), Y(p[2]), 2.3, C.accent); } U.circle(ctx, X(HAND[0]), Y(HAND[2]), 6, '#46a6ee'); ctx.restore(); say(ctx, 'from above', x + w - 12, y + h - 12, { size: 16, color: C.mute, align: 'right' });
  }
  function panel(ctx, S) {
    map(ctx, S); const fast = S.rule.speed >= FASTEST; say(ctx, 'Ball speed', 230, VIEW + 28, { size: 18.5 }); say(ctx, fast ? 'instant: a line, no ball' : `${S.rule.speed} m/s`, 630, VIEW + 28, { size: 18.5, color: C.yellow, align: 'right' }); Works.slider(ctx, SPEED, (S.rule.speed - 12) / (FASTEST - 12), { hover: S.over === 'speed' });
    for (const { k, box, name } of KEYS) { slab(ctx, box, S.over === k ? C.grid : C.bg2); Works.knob(ctx, box[0] + 9, box[1] + 7, S.knob[k]); say(ctx, name, box[0] + 57, box[1] + 25, { size: 18.5, room: box[2] - 64 }); if (k === 'sweep') say(ctx, S.rule.sweep || fast ? 'ice stops it' : 'it can jump over ice', box[0] + box[2] - 12, box[1] + 25, { size: 16, align: 'right', color: S.rule.sweep || fast ? C.good : C.bad }); }
    const n = table(S.rule); [['At the bird', n[0]], ['Where it will be', n[1]], ['There, a little off', n[2]]].forEach(([name, v], k) => { const y = VIEW + 157 + k * 25; say(ctx, name, 230, y + 17, { size: 17.5, color: k === 1 ? C.ink : C.mute }); slab(ctx, [386, y + 3, 150, 17], C.grid, 5); S.bar[k] = toward(S.bar[k], v / THROWS, 0.35, 0.3); slab(ctx, [386, y + 3, Math.max(8, 150 * S.bar[k]), 17], v > THROWS * 0.7 ? C.good : v > THROWS * 0.4 ? C.yellow : C.bad, 5); say(ctx, `${v} of ${THROWS}`, 630, y + 17, { size: 17.5, align: 'right' }); });
  }

  // ---------------------------------------------------------------- running it
  const REST = 3.2, TOUR = [
    { speed: 24, way: 'straight', text: 'Aim at the bird, and the ball comes too late' }, { speed: 24, way: 'lead', text: 'Aim where the bird will be' }, { speed: 70, way: 'lead', text: 'A faster ball needs less lead' },
    { speed: FASTEST, way: 'lead', text: 'Instant: a line that hits now' }, { speed: 50, sweep: false, way: 'pane', text: 'Tested only at the dots, it jumps over the ice' }, { speed: 50, way: 'pane', text: 'Test the whole path, and the ice stops it' },
  ];
  const setup = (q) => ({ speed: q.speed, drop: true, sweep: q.sweep ?? true });
  const say2 = (S, text, tone, at) => { S.notes = [{ text, tone, at, t: 0 }]; };
  function hurl(S, dir, plan) {
    if (S.ball) { S.paths.at(-1).end = S.t; S.ball = null; } S.threw = S.t; S.dir = dir; S.tries++; const w = { path: [], plan, end: 0, birds: null }; S.paths.push(w); if (S.paths.length > 3) S.paths.shift();
    if (S.rule.speed >= FASTEST) { const end = shoot(dir, S.t, S.down); w.line = true; w.path = [[...HAND], end.at]; w.end = S.t; landed(S, end, w); return; } S.ball = throwBall(dir, S.t, S.rule); w.path = S.ball.path; S.over2 = 0;
  }
  // How a throw would end. The robot that shows the demo does not waste a ball on the ice in between.
  function ends(S, dir) { if (S.rule.speed >= FASTEST) return shoot(dir, S.t, S.down).what; const ball = throwBall(dir, S.t, S.rule); let end; while (!(end = fly(ball, S.rule, S.down))); return end.what; }
  // Tells the thrower what went wrong: the ball was behind the bird, ahead of it, or too low.
  function verdict(S, w, end) { const plan = w.plan; if (!plan || plan.k == null) return null; const z = BIRDS[plan.k].z, n = w.path.findIndex((p) => p[2] <= z); if (n < 0) return ['It fell short', end.at]; const ball = w.path[n], bird = birdAt(BIRDS[plan.k], w.born + n * STEP), off = (ball[0] - bird.x - 0.15 * bird.way) * bird.way; return [Math.abs(off) > 0.55 ? `${Math.abs(off).toFixed(1)} m ${off < 0 ? 'behind' : 'ahead'}` : ball[1] > 0.8 ? 'Too high' : 'Too low', [bird.x, 1, z]]; }
  function landed(S, end, w) {
    const { at } = end, puff = (n, tint, size, up = 2) => S.bits.add(n, at, () => ({ v: [(Math.random() - 0.5) * 3.4, Math.random() * up + 0.5, (Math.random() - 0.3) * 3], long: 0.5 + Math.random() * 0.5, size: size * (0.5 + Math.random()), tint, kind: 'disc', fall: 6 }));
    if (end.what === 'bird') { S.hit[end.k] = S.t; S.down.birds[end.k] = S.t + REST + 0.3; const q = birdAt(BIRDS[end.k], S.t); S.hats[end.k] = { p: [q.x + 0.5 * q.way, 1.15, BIRDS[end.k].z], v: [w.path.length > 1 ? S.dir[0] * 3 + q.way * 1.5 : 0, 5.2, -2.6], r: 0 }; puff(26, [1.2, 1.25, 1.35], 0.07, 3); S.scored = S.t; S.score++; say2(S, end.hat ? 'Hat!' : 'Bump!', C.good, [at[0], 1.7, at[2]]); }
    if (end.what === 'pane') { S.down.panes[end.k] = S.t + 2.6; const [x0, x1] = FENCE.panes[end.k]; S.bits.add(46, at, () => ({ at: [lerp(x0, x1, Math.random()), Math.random() * FENCE.top, FENCE.z], v: [(Math.random() - 0.5) * 2.4, Math.random() * 2.4, -1.4 - Math.random() * 2], long: 0.9 + Math.random() * 0.6, size: 0.04 + Math.random() * 0.07, tint: [0.75, 1.25, 1.4], spin: 9 })); puff(10, [1.2, 1.25, 1.35], 0.06); say2(S, 'The ice stops it', C.info, [at[0], 1.9, at[2]]); }
    if (end.what === 'ice' || end.what === 'gone') { if (end.what === 'ice') puff(14, [1.2, 1.25, 1.35], 0.06, 1.6); const v = !w.jump && verdict(S, w, end); if (v) say2(S, v[0], C.bad, v[1]); }
  }
  // The bird the pointer is closest to.
  function nearest(S, x, y) { let best = null, least = 1e9; BIRDS.forEach((b, k) => { if (S.down.birds[k] > S.t) return; const q = birdAt(b, S.t), aim = lead(k, S.t, S.rule), p = project([q.x, 0.6, b.z]), a = Math.hypot(p[0] - x, p[1] - y); let d = a; if (aim) { const o = onScreen(aim.dir, b.z); d = Math.min(a, Math.hypot(o[0] - x, o[1] - y)); } if (d < least) { least = d; best = k; } }); return best; }
  const planFor = (S, k) => { const b = birdAt(BIRDS[k], S.t), best = lead(k, S.t, S.rule), w = birdAt(BIRDS[k], S.t + (best?.t || 0)); return { k, was: [b.x, 0.6, BIRDS[k].z], will: [w.x, 0.6, BIRDS[k].z] }; };

  define('projectiles-and-ballistics', {
    h: H, params: [],
    hint: 'Press where you want to throw. The ball takes time and drops on the way, so aim ahead of the penguin and a little above it. Show the lead draws the right spot for the bird next to your pointer. Drag the speed up and the lead shrinks, until the shot is instant. Switch off Test the whole path and throw a fast ball at the ice.',
    watch: 'A robot throws snowballs at penguins in top hats. First it aims at a bird and misses, then it aims where the bird will be. The dots are the steps of the flight. A fast ball that is tested only at its dots jumps over a pane of ice.',
    modelNote: 'Speeds, sizes and distances are made up for this lake, and air does not slow the ball. The lead is searched for step by step, because gravity is part of it. Without gravity it is the quadratic equation of the lesson. The bars count 40 throws each at the five birds, with no ice in the way. The last one adds a random error of up to 4 degrees.',
    play: { controls: 'press ahead of a penguin to throw', tap: 'Throw' },
    init() { return { t: 3, lag: 0, rule: setup(TOUR[0]), help: true, near: 1, spot: [330, 150], dir: [0, 0, -1], ball: null, over2: 0, paths: [], bits: T ? Works.bits(320) : null, hit: BIRDS.map(() => -9), hats: BIRDS.map(() => null), down: { birds: BIRDS.map(() => 0), panes: [0, 0, 0] }, notes: [], threw: -9, scored: -9, score: 0, tries: 0, step: 0, count: 0, wait: 0.5, mine: false, slide: false, over: null, knob: { drop: 1, help: 1, sweep: 1 }, bar: [0.2, 1, 0.8] }; },
    update(S, dt, P, I) {
      if (!T) return; const m = I.mouse; S.t += dt; S.lag += dt; if (!stage) return;
      const key = m.inside && KEYS.find((q) => inside(q.box, m))?.k, near = inside([SPEED[0] - 14, SPEED[1] - 28, SPEED[2] + 28, SPEED[3] + 32], m); S.over = !m.inside ? null : key || (near ? 'speed' : null);
      if (m.clicked && !I.auto) { if (key === 'help') S.help = !S.help; else if (key) S.rule = { ...S.rule, [key]: !S.rule[key] }; else if (near) S.slide = true; if (key || near) S.mine = true; } if (!m.down) S.slide = false; if (S.slide) S.rule = { ...S.rule, speed: Math.round((12 + clamp((m.x - SPEED[0]) / SPEED[2], 0, 1) * (FASTEST - 12)) / 2) * 2 };
      for (const k of ['drop', 'help', 'sweep']) S.knob[k] = toward(S.knob[k], (k === 'help' ? S.help : S.rule[k]) ? 1 : 0, 16, dt);

      if (I.auto) {
        const q = S.mine ? { way: 'lead' } : TOUR[S.step]; S.text = S.mine ? null : q.text; S.wait -= dt;
        // look for a bird that will not turn round while the ball is in the air, and move the crosshair there
        if (S.pick == null) { for (let n = 1; n <= BIRDS.length && S.pick == null; n++) { const b = ((S.last ?? 0) + n) % BIRDS.length; if (q.way === 'straight' && BIRDS[b].z < -10) continue; const now = birdAt(BIRDS[b], S.t + 0.3), then = birdAt(BIRDS[b], S.t + 1.6); if (now.way === then.way && Math.abs(then.x) < BIRDS[b].wide - 0.6 && S.down.birds[b] < S.t) S.pick = b; } }
        let dir = null; if (q.way === 'pane') { const [a, b] = FENCE.panes[S.count % 3], d = [(a + b) / 2 - HAND[0], 1.05 - HAND[1], FENCE.z - HAND[2]]; dir = d.map((v) => v / len(d)); } else if (S.pick != null) dir = q.way === 'lead' ? lead(S.pick, S.t, S.rule)?.dir : straight(S.pick, S.t);
        if (S.pick != null) S.near = S.pick; if (dir) { const p = onScreen(dir, q.way === 'pane' ? FENCE.z : BIRDS[S.pick].z), pace = S.wait < 0.25 ? 40 : 7; S.spot = S.spot.map((v, k) => toward(v, p[k], pace, dt)); const set = S.wait <= 0 && Math.hypot(p[0] - S.spot[0], p[1] - S.spot[1]) < 7; if (set && q.way !== 'pane' && ends(S, dir) !== (q.way === 'lead' ? 'bird' : 'ice')) { S.last = S.pick; S.pick = null; } else if (set) { hurl(S, dir, q.way === 'pane' ? null : planFor(S, S.pick)); S.paths.at(-1).born = S.t; S.last = S.pick; S.pick = null; S.wait = 1.75; if (++S.count % 3 === 0 && !S.mine) S.next = 1.7; } }
        if (S.next > 0 && (S.next -= dt) <= 0) { S.step = (S.step + 1) % TOUR.length; S.rule = setup(TOUR[S.step]); S.pick = null; S.wait = 0.7; }
      } else {
        S.text = null; S.mine = true; if (m.inside && m.y < VIEW && !S.slide) S.spot = [m.x, m.y]; const go = (a, b) => (I.keys.has(b) ? 1 : 0) - (I.keys.has(a) ? 1 : 0); S.spot = [clamp(S.spot[0] + go('ArrowLeft', 'ArrowRight') * 260 * dt, 8, W - 8), clamp(S.spot[1] + go('ArrowUp', 'ArrowDown') * 260 * dt, 8, VIEW - 8)]; S.near = nearest(S, ...S.spot) ?? S.near;
        if ((m.clicked && m.y < VIEW || I.pressed.has('Space')) && S.t - S.threw > 0.16) { hurl(S, toward3(...S.spot, BIRDS[S.near].z), planFor(S, S.near)); S.paths.at(-1).born = S.t; }
      }

      if (S.ball) { const w = S.paths.at(-1); S.over2 += dt; while (S.ball && S.over2 >= STEP) { S.over2 -= STEP; const from = S.ball.p, end = fly(S.ball, S.rule, S.down); if (end?.what === 'through') { w.jump = [from, S.ball.p]; say2(S, 'Jumped over the ice', C.bad, [end.at[0], 1.9, end.at[2]]); } else if (end) { w.end = S.t; S.ball = null; landed(S, end, w); } } }
      S.hats.forEach((h, k) => { if (!h || S.t - S.hit[k] > REST) return; h.v[1] -= 9 * dt; h.p = h.p.map((v, q) => v + h.v[q] * dt); if (h.p[1] < 0.05) { h.p[1] = 0.05; h.v = [h.v[0] * 0.95, 0, h.v[2] * 0.95]; } else h.r += dt * 9; });
      S.bits.step(dt); for (const n of S.notes) n.t += dt; S.notes = S.notes.filter((n) => n.t < 1.6);
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); if (!stage) return; aids(ctx, S); panel(ctx, S);
      if (S.text) pill(ctx, 12, 12, S.text, { size: 18 }); else if (!I.auto) pill(ctx, 12, 12, `${S.score} of ${S.tries} on the hat`, { size: 18, color: C.good });
    },
  });
})();
