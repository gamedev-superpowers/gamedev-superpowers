// needs: clayworks
// Lock-on targeting: scarecrows have stolen the robot's cape and throw it to each other. Whoever wears it is the one you
// mean, so you see at once whether the game understood you. Three rules can be changed: who a press picks, who a flick
// goes to, and what happens when a stack of corn hides the target.
(() => {
  const { U, GL, Glow, Works, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { TAU, ease, toward, wrap, V, Clay, mesh, inside, slab, say } = Works;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 372, PANEL = 236, H = VIEW + PANEL;

  // ---------------------------------------------------------------- the field, in meters. A place is [x, z]
  const POSTS = [[5.0, 2.2], [-4.4, 4.2], [-4.6, -3.8], [3.2, -5.2], [0.6, 6.6]]; // stacks of corn
  const CROWS = [[3.4, 0.2, 0.26], [4.2, 1.3, -0.2], [5.2, 2.4, 0.19], [6.2, 3.4, -0.15], [7.0, 4.3, 0.13], [7.9, 5.1, -0.12], [8.8, 0.9, 0.11]]; // how far out, where it starts, how fast it goes round
  const LENS = 42, WIDE = Math.tan(LENS / 2 * Math.PI / 180) * W / VIEW, BACK = 4.4, SIDE = 1.05, UP = 2.45, REACH = 13, PATIENCE = 1.5, TURN = 2.8;
  function crowAt(k, t) {
    const [far, a0, w] = CROWS[k], a = a0 + w * t + 0.35 * Math.sin(t * 0.31 + k * 2), r = far + 0.9 * Math.sin(t * 0.23 + k * 1.7); let x = Math.sin(a) * r, z = Math.cos(a) * r;
    for (const [px, pz] of POSTS) { const d = Math.hypot(x - px, z - pz); if (d < 1.35) { const u = 1.35 / (d || 1); x = px + (x - px) * u; z = pz + (z - pz) * u; } } return [x, z];
  }
  const far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), bearing = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
  const camera = (me, yaw) => ({ yaw, at: [me[0] - Math.sin(yaw) * BACK - Math.cos(yaw) * SIDE, me[1] - Math.cos(yaw) * BACK + Math.sin(yaw) * SIDE] });
  // Where a place is on the screen. x and y run from -1 to 1.
  function see(cam, q) { const a = wrap(bearing(cam.at, q) - cam.yaw), ahead = Math.abs(a) < 1.3, d = far(cam.at, q) * Math.cos(a), x = ahead ? -Math.tan(a) / WIDE : -Math.sign(a) * 9; return { x, y: 0.6 / Math.max(d, 0.5), on: ahead && Math.abs(x) < 0.93 && d > 1 }; }
  const hidden = (cam, q) => POSTS.some(([px, pz]) => { const dx = q[0] - cam.at[0], dz = q[1] - cam.at[1], u = ((px - cam.at[0]) * dx + (pz - cam.at[1]) * dz) / (dx * dx + dz * dz); return u > 0.05 && u < 1 && Math.hypot(cam.at[0] + dx * u - px, cam.at[1] + dz * u - pz) < 0.4; });

  // ---------------------------------------------------------------- the rules
  // Who a press picks. stick = the way the player pushes.
  const SCORE = {
    near: (q, me) => -far(me, q),
    middle: (q, me, cam) => -Math.abs(see(cam, q).x),
    mix: (q, me, cam, stick) => 12 * Math.cos(wrap(bearing(me, q) - stick)) + 0.45 * Math.cos(wrap(bearing(me, q) - cam.yaw)) - 0.2 * far(me, q) / REACH,
  };
  function pick(rule, crows, me, cam, stick) {
    let best = null, top = -Infinity;
    crows.forEach((q, k) => { if (far(me, q) > REACH || (rule !== 'near' && (!see(cam, q).on || hidden(cam, q)))) return; const score = SCORE[rule](q, me, cam, stick); if (score > top) { top = score; best = k; } });
    return best;
  }
  // Who a flick goes to. way = its direction on the screen. A stick only gives a direction. A mouse also gives a place, `to`.
  function flick(rule, crows, me, cam, from, way, to) {
    if (rule === 'list') { const list = crows.map((q, k) => k).sort((a, b) => far(me, crows[a]) - far(me, crows[b])); return list[(list.indexOf(from) + 1) % list.length]; }
    const here = see(cam, crows[from]); let best = null, least = Infinity;
    crows.forEach((q, k) => { const s = see(cam, q); if (k === from || !s.on || hidden(cam, q)) return; const x = s.x - here.x, y = s.y - here.y, long = Math.hypot(x, y) || 1e-6, along = (x * way[0] + y * way[1]) / long; if (along < 0.3) return; const cost = to ? Math.hypot(s.x - to[0], (s.y - to[1]) * 0.4) : long * (1 + 3 * (1 - along)); if (cost < least) { least = cost; best = k; } });
    return best;
  }
  // Forty made-up tries for every rule. The player looks and pushes roughly at the one they mean.
  const TRIES = 40;
  const tally = (() => {
    let kept = null;
    return () => {
      if (kept) return kept; const random = U.rng(5), off = () => (random() + random() + random() - 1.5) * 1.63, wins = { near: 0, middle: 0, mix: 0, list: 0, way: 0, drop: 0, wait: 0 }, N = 400; let flicks = 0;
      for (let n = 0; n < N; n++) {
        const t = random() * 500, crows = CROWS.map((_, k) => crowAt(k, t)), a = random() * TAU, r = random() * 2.5, me = [Math.sin(a) * r, Math.cos(a) * r], clear = (cam, q) => see(cam, q).on && !hidden(cam, q); let who, cam, left = 40;
        do { who = Math.floor(random() * CROWS.length); cam = camera(me, bearing(me, crows[who]) + off() * 0.3); } while (!clear(cam, crows[who]) && left--);
        const stick = bearing(me, crows[who]) + off() * 0.16; for (const rule in SCORE) if (pick(rule, crows, me, cam, stick) === who) wins[rule]++;
        cam = camera(me, bearing(me, crows[who])); const others = crows.map((_, k) => k).filter((k) => k !== who && clear(cam, crows[k])); if (!others.length) continue; flicks++; const next = others[Math.floor(random() * others.length)], p = see(cam, crows[who]), q = see(cam, crows[next]), turn = Math.atan2(q.y - p.y, q.x - p.x) + off() * 0.25; for (const rule of ['list', 'way']) if (flick(rule, crows, me, cam, who, [Math.cos(turn), Math.sin(turn)]) === next) wins[rule]++;
      }
      for (const rule of ['drop', 'wait']) for (let n = 0; n < 200; n++) { const k = n % CROWS.length, me = [Math.sin(n) * 2, Math.cos(n * 1.7) * 2]; let dark = 0, ok = true; for (let s = 0; s < 300 && ok; s++) { const q = crowAt(k, n * 7.3 + s / 30); dark = hidden(camera(me, bearing(me, q)), q) ? dark + 1 / 30 : 0; ok = dark <= (rule === 'wait' ? PATIENCE : 0); } if (ok) wins[rule]++; }
      for (const key in wins) wins[key] = Math.round(wins[key] / (key === 'list' || key === 'way' ? flicks : key === 'drop' || key === 'wait' ? 200 : N) * TRIES); return (kept = wins);
    };
  })();

  // ---------------------------------------------------------------- the night
  const MOON = 2.5, SUNWARD = [Math.sin(MOON), Math.cos(MOON)];
  const NIGHT = `uniform vec3 uAhead; uniform vec3 uRight; uniform vec3 uTop; uniform float uTime;
    vec3 night(vec3 d) {
      vec2 h = normalize(d.xz); float az = atan(d.x, d.z), up = d.y, off = abs(atan(sin(az - ${MOON.toFixed(2)}), cos(az - ${MOON.toFixed(2)}))), warm = exp(-off * off * 1.1);
      vec3 c = mix(mix(vec3(0.09, 0.07, 0.24), vec3(0.95, 0.30, 0.14), warm), vec3(0.07, 0.06, 0.22), smoothstep(0.0, 0.26, up)); c = mix(c, vec3(0.012, 0.016, 0.07), smoothstep(0.18, 0.75, up));
      vec3 m = vec3(${(SUNWARD[0] * 0.9943).toFixed(4)}, 0.107, ${(SUNWARD[1] * 0.9943).toFixed(4)}); float r = length(d - m), face = noise(d.xz * 11.0 + d.y * 13.0); c += vec3(1.3, 0.55, 0.2) * exp(-r * 6.0) * 0.8; c = mix(c, vec3(2.9, 2.05, 1.05) * (0.72 + 0.4 * smoothstep(0.35, 0.65, face)), smoothstep(0.128, 0.122, r));
      vec2 g = vec2(az * 26.0, up * 26.0), cell = floor(g); float star = hash(cell); c += vec3(1.5, 1.5, 1.9) * step(0.90, star) * smoothstep(0.10, 0.0, length(fract(g) - 0.5 - 0.3 * vec2(hash(cell + 3.0) - 0.5, hash(cell + 8.0) - 0.5))) * smoothstep(0.10, 0.4, up) * smoothstep(0.15, 0.3, r);
      float cloud = smoothstep(0.54, 0.80, fbm(vec2(h.x * 2.2 + uTime * 0.012, h.y * 2.2 + up * 15.0))); c = mix(c, mix(vec3(0.10, 0.07, 0.20), vec3(1.0, 0.36, 0.20), warm), cloud * 0.75 * smoothstep(0.55, 0.15, up));
      float hill = 0.035 + 0.05 * noise(h * 2.4 + 7.0) + 0.012 * noise(h * 24.0 + 40.0); c = mix(c, mix(vec3(0.045, 0.035, 0.11), vec3(0.24, 0.09, 0.09), warm), smoothstep(0.004, -0.004, up - hill)); return c; }`;
  const SKY = `${NIGHT} void main() { vec2 p = vAt * 2.0 - 1.0; gl_FragColor = vec4(night(normalize(uAhead + uRight * p.x + uTop * p.y)), 1.0); }`;
  const FLAT = 'varying vec3 vSpot; void main() { vSpot = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }';
  const THINGS = CROWS.length + POSTS.length + 1;
  const EARTH = () => `${Glow.NOISE} varying vec3 vSpot; uniform vec4 uLamp[${CROWS.length}]; uniform vec4 uThing[${THINGS}];
    void main() {
      vec2 p = vSpot.xz; float away = length(p - cameraPosition.xz), row = sin(p.x * 5.6 + 0.8 * noise(p * 0.5)), stub = noise(p * vec2(9.0, 5.0)), fine = noise(p * 26.0);
      vec3 c = mix(vec3(0.085, 0.055, 0.075), vec3(0.30, 0.19, 0.13), smoothstep(-0.3, 0.9, row + stub - 0.4)); c = mix(c, vec3(0.62, 0.42, 0.20), smoothstep(0.55, 0.85, fine * 0.6 + stub * 0.5) * smoothstep(-0.2, 0.8, row) * 0.8); c *= 0.75 + 0.5 * noise(p * 0.6);
      float shade = 1.0; vec2 away2 = vec2(${(-SUNWARD[0]).toFixed(4)}, ${(-SUNWARD[1]).toFixed(4)}); for (int k = 0; k < ${THINGS}; k++) { vec4 q = uThing[k]; vec2 d = p - q.xy; float u = clamp(dot(d, away2), 0.0, q.w); shade *= 1.0 - (0.72 - 0.35 * u / max(q.w, 0.1)) * smoothstep(q.z * (1.0 + 0.25 * u), q.z * 0.45, length(d - away2 * u)); }
      vec3 lit = vec3(0.80, 0.42, 0.40) * shade + vec3(0.13, 0.14, 0.40); for (int k = 0; k < ${CROWS.length}; k++) { vec4 q = uLamp[k]; float r = length(p - q.xy); lit += vec3(5.0, 1.8, 0.35) * q.z * exp(-r * r * 0.42); } c *= lit;
      c = mix(c, vec3(0.07, 0.05, 0.15), smoothstep(12.0, 46.0, away) * 0.85); float mist = smoothstep(0.45, 0.85, fbm(p * 0.22)) * smoothstep(5.0, 15.0, away); c += vec3(0.13, 0.09, 0.17) * mist; gl_FragColor = vec4(c, 1.0); }`;

  // ---------------------------------------------------------------- a scarecrow. It looks along +z, and hops on one leg
  const HEAD = 1.80, RIBS = 8, SIZE = 0.40;
  function pumpkinAt(a, b, lift = 0) { const rib = 1 + 0.075 * Math.abs(Math.cos(a * RIBS / 2)) - 0.05, r = SIZE * rib + lift, dent = 1 - 0.25 * Math.pow(Math.abs(Math.sin(b)), 7); return [Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r * 0.80 * dent, Math.cos(a) * Math.cos(b) * r]; }
  function carved(kind) {
    const s = new Clay(), piece = (nu, nv, at) => s.sheet(nu, nv, (u, v) => { const [a, b] = at(u, v), p = pumpkinAt(a, b, 0.006); return [p, [Math.sin(a), Math.sin(b), Math.cos(a)]]; }, [1, 1, 1]), tooth = (u, n) => Math.abs(((u * n) % 1) - 0.5) * 2;
    for (const side of [-1, 1]) piece(8, 6, (u, v) => { const w = kind === 1 ? 0.19 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) : 0.21 * (1 - v), lean = kind === 2 ? side * (u - 0.5) * 0.16 : 0; return [side * 0.40 + (u - 0.5) * 2 * w + side * v * (kind === 1 ? 0 : -0.05), 0.10 + v * 0.42 + lean]; });
    piece(4, 3, (u, v) => [(u - 0.5) * 0.18 * (1 - v), -0.06 + v * 0.13]); piece(28, 4, (u, v) => { const a = (u - 0.5) * 1.55, curve = (kind === 1 ? 0.18 : 0.42) * (a * a) * 1.5, low = -0.62 + curve + 0.10 * tooth(u, 4), high = -0.26 + curve * 0.75 - 0.10 * tooth(u + 0.125, 4), pinch = Math.min(1, Math.min(u, 1 - u) * 7); return [a, lerp((low + high) / 2, lerp(low, high, v), pinch)]; }); return s.build();
  }
  function crowParts() {
    const random = U.rng(8), wood = light('#8a5a34'), straw = [light('#f0c060'), light('#d99c3a'), light('#ffdc8a')], orange = light('#ff8420'), deep = light('#d4540f'), stalk = light('#7a8a3a');
    const pumpkin = new Clay().sheet(64, 18, (u, v) => { const a = -u * TAU, b = (v - 0.5) * Math.PI * 0.998, p = pumpkinAt(a, b), e = 0.01, q = pumpkinAt(a + e, b), n = V(q[2] - p[2], 0, -(q[0] - p[0])).normalize(); return [p, [n.x * Math.cos(b), Math.sin(b), n.z * Math.cos(b)]]; }, (x, y, z) => { const a = Math.atan2(x, z), k = Math.abs(Math.cos(a * RIBS / 2)); return Works.mixed(deep, orange, 0.25 + k); }).tube([[0, 0.24, 0], [0.01, 0.36, 0], [0.08, 0.45, 0.02]], (u) => 0.055 - 0.02 * u, stalk, { steps: 5 }).build();
    const frame = new Clay().tube([[0, 0.02, 0], [0, 1.45, 0]], 0.05, wood).tube([[-0.72, 1.22, 0], [0.72, 1.28, 0]], 0.036, wood); const tuft = (x, y, z, way, n, long) => { for (let k = 0; k < n; k++) { const e = [way[0] + (random() - 0.5) * 0.9, way[1] + (random() - 0.5) * 0.9, way[2] + (random() - 0.5) * 0.9], l = long * (0.6 + 0.6 * random()) / Math.hypot(...e); frame.tube([[x, y, z], [x + e[0] * l, y + e[1] * l, z + e[2] * l]], 0.011, straw[k % 3], { sides: 4 }); } };
    tuft(-0.68, 1.22, 0, [-1, -0.2, 0.1], 12, 0.26); tuft(0.68, 1.27, 0, [1, -0.2, 0.1], 12, 0.26); tuft(0, 1.40, 0, [0, 0.4, 0], 10, 0.2); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; tuft(Math.sin(a) * 0.25, 0.60, Math.cos(a) * 0.25, [Math.sin(a) * 0.4, -1, Math.cos(a) * 0.4], 2, 0.24); }
    const coat = (one, two, patch) => { const plaid = (x, y, z) => { const a = Math.atan2(x, z) * 5, s = (Math.sin(a) > 0.55 ? 1 : 0) + (Math.sin(y * 26) > 0.55 ? 1 : 0); return Works.mixed(one, two, s * 0.5); }, rings = Array.from({ length: 13 }, (_, k) => { const u = k / 12; return [0.33 - 0.10 * ease(u * 1.4) - (u > 0.86 ? (u - 0.86) * 0.9 : 0), 0.55 + 0.86 * u]; }); const s = new Clay().pot(rings, plaid, { n: 44 }); for (const side of [-1, 1]) s.at(side * 0.14, 1.22, 0, 0, 0, -side * (Math.PI / 2 - 0.05)).pot([[0.15, 0], [0.13, 0.16], [0.12, 0.34], [0.15, 0.50]], plaid, { n: 22 }); return s.at(0.12, 0.86, 0.265, -0.12, 0.35).pad(0, 0, 0, 0.17, 0.16, 0.02, 0.01, patch).at().build(); };
    const brim = light('#dda94a'), band = light('#a8332a'), witch = light('#33244f'), hats = [new Clay().pot([[0, 0], [0.52, -0.03], [0.56, 0.0], [0.52, 0.03], [0.26, 0.06], [0.25, 0.12]], brim).pot([[0.258, 0.08], [0.252, 0.15]], band).pot([[0.25, 0.14], [0.22, 0.27], [0.10, 0.31], [0, 0.30]], brim).build(), new Clay().pot([[0, 0], [0.50, -0.02], [0.53, 0.01], [0.48, 0.03], [0.25, 0.05]], witch).pot([[0.255, 0.05], [0.235, 0.13]], light('#ff9b2e')).at(0, 0.02, 0).tube([[0, 0.08, 0], [0.02, 0.34, 0], [0.12, 0.58, -0.05], [0.28, 0.66, -0.08]], (u) => 0.23 * (1 - u) + 0.012, witch, { sides: 18 }).build(), null];
    return { pumpkin, frame: frame.build(), coat, hats, faces: [0, 1, 2].map(carved), straw, rough: Glow.clay({ rough: 0.85, grain: 0.22, scale: 12, rim: [0.42, 0.18, 0.10], side: T.DoubleSide }), leafy: Glow.clay({ rough: 0.9, grain: 0.2, scale: 10, rim: [0.10, 0.05, 0.08], side: T.DoubleSide }), skin: Glow.clay({ rough: 0.45, grain: 0.08, scale: 7, rim: [0.6, 0.22, 0.05] }) };
  }

  let stage = null;
  const open = window.Demo.art.inParts(function* () {
    if (!T) return null; const view = Glow.view({ shadows: true }); if (!view) return null;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(LENS, W / VIEW, 0.2, 160), sky = { uAhead: { value: V(0, 0, 1) }, uRight: { value: V(1, 0, 0) }, uTop: { value: V(0, 1, 0) }, uTime: { value: 0 } }; scene.add(Glow.cover(SKY, sky));
    const moon = new T.DirectionalLight(0xffa468, 2.9); moon.position.set(SUNWARD[0] * 14, 8, SUNWARD[1] * 14); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03; Object.assign(moon.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 32 }); const front = new T.DirectionalLight(0x8fa6ff, 0.95), lamp = new T.PointLight(0xff9a3c, 0, 7, 1.6); scene.add(moon, front, front.target, lamp, new T.HemisphereLight(0x7a84ee, 0x4a2a3a, 0.95));
    const flat = new T.PlaneGeometry(240, 240); flat.rotateX(-Math.PI / 2); const earth = new T.Mesh(flat, new T.ShaderMaterial({ vertexShader: FLAT, fragmentShader: EARTH(), uniforms: { uLamp: { value: new Float32Array(CROWS.length * 4) }, uThing: { value: new Float32Array(THINGS * 4) } } })); scene.add(earth);
    yield; const parts = crowParts(), random = U.rng(3), leaf = [light('#c9a24a'), light('#a57f34'), light('#e2c06a')];
    // a stack of corn: stalks that lean together, tied with a rope
    const stack = new Clay(); for (let k = 0; k < 46; k++) { const a = k / 46 * TAU * 3, r = 0.45 + 0.28 * random(), b = a + 0.5 + random() * 0.4, tip = 0.16 + 0.24 * random(), tall = 2.25 + 0.45 * random(); stack.tube([[Math.sin(a) * r, 0, Math.cos(a) * r], [Math.sin(a) * 0.20, 1.35, Math.cos(a) * 0.20], [Math.sin(b) * tip, tall, Math.cos(b) * tip]], (u) => 0.06 - 0.035 * u, leaf[k % 3], { sides: 5, steps: 6, flat: 1.7 }); } stack.tube(Array.from({ length: 9 }, (_, k) => [Math.sin(k / 8 * TAU) * 0.29, 1.35, Math.cos(k / 8 * TAU) * 0.29]), 0.04, light('#8a4b2a')); const corn = stack.build(), stacks = POSTS.map(([x, z], k) => { const m = mesh(corn, parts.leafy); m.position.set(x, 0, z); m.rotation.y = k * 1.9; scene.add(m); return m; });
    yield; const plant = new Clay().tube([[0, 0, 0], [0.03, 2.3, 0]], 0.03, leaf[1], { sides: 5 }); for (let k = 0; k < 7; k++) { const a = k * 2.4, y = 0.5 + k * 0.26, l = 0.75 - k * 0.05; plant.tube([[0, y, 0], [Math.sin(a) * l * 0.5, y + 0.28, Math.cos(a) * l * 0.5], [Math.sin(a) * l, y - 0.08, Math.cos(a) * l]], (u) => 0.05 * (1 - u) + 0.008, leaf[k % 3], { sides: 4, steps: 4 }); } plant.tube([[0.03, 2.3, 0], [0.06, 2.62, 0]], (u) => 0.05 * (1 - u) + 0.01, leaf[2], { sides: 5 });
    const field = new T.InstancedMesh(plant.build(), parts.leafy, 330), m4 = new T.Matrix4(), turn = new T.Quaternion(); for (let k = 0; k < 330; k++) { const a = k / 330 * TAU, r = 13.2 + (k % 3) * 0.9 + random() * 0.5, s = 0.85 + 0.35 * random(); field.setMatrixAt(k, m4.compose(V(Math.sin(a) * r, 0, Math.cos(a) * r), turn.setFromEuler(new T.Euler((random() - 0.5) * 0.12, random() * 6, (random() - 0.5) * 0.12)), V(s, s, s))); } field.frustumCulled = false; scene.add(field);
    const patch = new Clay(); for (let k = 0; k < 26; k++) { const a = random() * TAU, r = 9.6 + random() * 3, s = 0.35 + 0.5 * random(); patch.at(Math.sin(a) * r, 0.30 * s, Math.cos(a) * r, 0, random() * 6, (random() - 0.5) * 0.5, s).sheet(32, 10, (u, v) => { const q = -u * TAU, b = (v - 0.5) * Math.PI * 0.998, p = pumpkinAt(q, b); return [p, [Math.sin(q) * Math.cos(b), Math.sin(b), Math.cos(q) * Math.cos(b)]]; }, light(k % 3 ? '#d8681c' : '#a88f4a')).tube([[0, 0.24, 0], [0.05, 0.40, 0]], 0.04, leaf[1], { sides: 5 }); } scene.add(mesh(patch.build(), parts.skin));
    yield; const coats = [['#3d6db0', '#e6d6a8', '#d8433a'], ['#7a4a9c', '#d8b0f0', '#ffcc55'], ['#3f8a5a', '#e8e0b0', '#c0508a'], ['#a8443a', '#f0c080', '#4a78b8'], ['#c08a30', '#6a3a20', '#5a9a6a'], ['#4a5a78', '#c8d4e8', '#e08a3a'], ['#2f7f8a', '#f0d890', '#a84a9a']];
    const crows = CROWS.map((_, k) => { const root = new T.Group(), lean = new T.Group(), head = new T.Group(), glow = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }), hat = parts.hats[k % 3]; head.add(mesh(parts.pumpkin, parts.skin), mesh(parts.faces[k % 3], glow, false)); if (hat) { const h = mesh(hat, parts.rough); h.position.set(0, 0.235, -0.03); h.rotation.set(-0.14, 0, k % 2 ? 0.12 : -0.12); head.add(h); } lean.add(mesh(parts.frame, parts.rough), mesh(parts.coat(...coats[k].map(light)), parts.rough), head); root.add(lean); scene.add(root); return { root, lean, head, glow, lit: 0.4 }; });
    yield; const hero = Works.robot({ cape: false }), silk = Glow.clay({ rough: 0.7, grain: 0.08, rim: [0.5, 0.08, 0.05], side: T.DoubleSide }), red = light('#ee2c28'), dark = light('#a81a1c'), cape = Works.cloth(0.62, 1.0, 8, 11, silk).paint((u, v) => Works.mixed(red, dark, v * 0.7 + Math.abs(u - 0.5) * 0.4)); scene.add(hero.root, cape);
    const toy = new Clay().tube([[0, -0.15, 0], [0, 0.78, 0]], 0.035, light('#ffd34d')).at(0, 0.86, 0, Math.PI / 2, 0, 0).pot([[0, -0.30], [0.19, -0.30], [0.21, -0.27], [0.21, -0.20], [0.15, -0.18], [0.17, -0.12], [0.14, -0.06], [0.17, 0], [0.14, 0.06], [0.17, 0.12], [0.15, 0.18], [0.21, 0.20], [0.21, 0.27], [0.19, 0.30], [0, 0.30]], [light('#ff4a3d'), light('#ff4a3d'), light('#ff4a3d'), light('#ff4a3d'), light('#ffd34d'), light('#ffd34d'), light('#ffd34d'), light('#ffd34d'), light('#ffd34d'), light('#ffd34d'), light('#ffd34d'), light('#ff4a3d')]).build(), hammer = mesh(toy, parts.skin); hero.root.add(hammer);
    const lines = Glow.lines(40, W, VIEW), dots = Glow.sprites(420); scene.add(lines, dots); return (stage = { view, scene, cam, sky, earth, stacks, crows, hero, cape, hammer, front, lamp, lines, dots, straw: parts.straw });
  });

  // ---------------------------------------------------------------- the picture
  const spot = T && V(), left = T && V(), right = T && V();
  const project = (x, y, z) => { spot.set(x, y, z).project(stage.cam); return [(spot.x * 0.5 + 0.5) * W, (0.5 - spot.y * 0.5) * VIEW, spot.z < 1]; };
  function aimCamera(S) { const { cam, sky, front } = stage, c = S.cam, f = [Math.sin(c.yaw), Math.cos(c.yaw)]; cam.position.set(c.at[0], UP, c.at[1]); cam.lookAt(c.at[0] + f[0] * 8, 0.95, c.at[1] + f[1] * 8); cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, k = Math.tan(LENS / 2 * Math.PI / 180); sky.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(k * W / VIEW); sky.uTop.value.set(e[4], e[5], e[6]).multiplyScalar(k); sky.uAhead.value.set(-e[8], -e[9], -e[10]); front.position.set(c.at[0], 5, c.at[1]); front.target.position.set(c.at[0] + f[0] * 8, 0, c.at[1] + f[1] * 8); }
  function render(ctx, S) {
    const s = open(); if (!s) { Works.lost(ctx, H); return; } const { t } = S, dt = S.lag; S.lag = 0; s.sky.uTime.value = t; aimCamera(S);
    const lamps = s.earth.material.uniforms.uLamp.value, things = s.earth.material.uniforms.uThing.value;
    s.crows.forEach((c, k) => {
      const [x, z] = S.crows[k], beat = t * (4.4 + k * 0.2) + k, hop = Math.abs(Math.sin(beat)) * 0.16, since = t - S.hit[k], out = since < DAZED, wants = S.lock === k ? 1 : S.lock == null && S.maybe === k ? 0.6 : 0.16; c.lit = toward(c.lit, wants, 14, Math.min(dt, 0.1)); const flicker = c.lit * (0.92 + 0.08 * Math.sin(t * 17 + k * 5) * Math.sin(t * 7.3 + k));
      const old = S.was[k] || [x, z], move = bearing(old, [x, z]), watch = bearing([x, z], S.me); if (dt > 0) S.was[k] = [x, z]; S.turn[k] = S.turn[k] + wrap((S.lock === k || S.thief === k || far([x, z], S.me) < 5 ? watch : move) - S.turn[k]) * (1 - Math.exp(-5 * Math.min(dt, 0.1))); c.root.position.set(x, out ? 0 : hop, z); c.root.rotation.y = S.turn[k];
      const near = far(S.cam.at, [x, z]) < 2.9; S.sink[k] = toward(S.sink[k], near && S.lock !== k ? 1 : 0, 9, Math.min(dt, 0.1)); c.root.position.y -= 2.6 * S.sink[k];
      const shake = out ? Math.exp(-since * 2) : 0; c.lean.rotation.set(out ? -0.45 * shake * Math.cos(since * 13) : 0.05, 0, out ? 0.2 * shake * Math.sin(since * 17) : 0.10 * Math.sin(beat)); const fly = out ? clamp(since / 0.9, 0, 1) : 1; c.head.position.set(0, HEAD + (out ? Math.sin(fly * Math.PI) * 1.15 : 0.02 * Math.cos(beat * 2)), 0.02); c.head.rotation.set(out ? -fly * TAU : 0.06, out ? ease(fly) * TAU * 2 : 0.10 * Math.sin(beat * 0.5), 0);
      c.glow.color.setRGB(0.25 + 5.2 * flicker, 0.06 + 2.1 * flicker, 0.01 + 0.35 * flicker); lamps.set([x, z, flicker * flicker * 0.9, 0], k * 4); things.set([x, z, 0.42, 1.7], k * 4);
    });
    const shown = S.lock ?? S.maybe; if (shown != null) { const [x, z] = S.crows[shown], a = S.turn[shown]; s.lamp.position.set(x + Math.sin(a) * 0.8, 1.7, z + Math.cos(a) * 0.8); s.lamp.intensity = 15 * s.crows[shown].lit; } else s.lamp.intensity = 0;
    // a stack that stands between the camera and the robot ducks
    s.stacks.forEach((m, k) => { const p = POSTS[k], ahead = (p[0] - S.cam.at[0]) * Math.sin(S.cam.yaw) + (p[1] - S.cam.at[1]) * Math.cos(S.cam.yaw), low = far(S.cam.at, p) < 1.5 || (ahead > 0 && ahead < BACK && Math.abs((p[0] - S.cam.at[0]) * Math.cos(S.cam.yaw) - (p[1] - S.cam.at[1]) * Math.sin(S.cam.yaw)) < 1.5); S.duck[k] = toward(S.duck[k], low ? 0.12 : 1, 8, Math.min(dt, 0.1)); m.scale.set(1 + 0.3 * (1 - S.duck[k]), S.duck[k], 1 + 0.3 * (1 - S.duck[k])); things.set([...p, 0.75, 1.9 * S.duck[k]], (CROWS.length + k) * 4); });
    // the robot
    const r = s.hero, sw = clamp((t - S.swung) / 0.45, 0, 1), busy = sw < 1, run = S.speed, beat = S.steps; things.set([...S.me, 0.36, 1.2], (THINGS - 1) * 4); r.root.position.set(S.me[0], 0, S.me[1]); r.root.rotation.y = S.face; const look = clamp(wrap(S.stick - S.face), -0.9, 0.9), up = busy ? (sw < 0.35 ? ease(sw / 0.35) : 1 - ease((sw - 0.35) / 0.25)) : 0, down = busy ? ease((sw - 0.35) / 0.25) * (1 - ease((sw - 0.75) / 0.25)) : 0;
    const hand = [-0.34 + 0.26 * Math.max(up, down), 0.66 + 0.5 * up - 0.14 * down + 0.03 * Math.sin(beat * 2), 0.12 - 0.15 * up + 0.38 * down]; r.pose({ hands: [[0.38 - 0.3 * Math.max(up, down), 0.5 + 0.6 * up, 0.14 - run * 0.3 * Math.sin(beat) + 0.3 * down], hand], feet: [[0.13, Math.max(0, Math.cos(beat)) * 0.16 * run, Math.sin(beat) * 0.3 * run], [-0.13, Math.max(0, -Math.cos(beat)) * 0.16 * run, -Math.sin(beat) * 0.3 * run]], hop: Math.abs(Math.sin(beat)) * 0.06 * run + 0.35 * up, lean: 0.22 * run - 0.25 * up + 0.4 * down, look: [0, look * 0.7, 0], eyes: t - S.sad < 1.2 ? 'hurt' : t - S.joy < 1.2 ? 'glad' : 'angry' }); s.hammer.position.set(...hand); s.hammer.rotation.set(up + down > 0 ? -0.9 - 0.5 * up + 2.4 * down : 2.55 + 0.1 * Math.sin(beat), 0, 0.25 * (1 - Math.max(up, down)));
    // the cape hangs on the thief, or flies to the next one
    const u = clamp((t - S.thrown) / 0.8, 0, 1), neck = (k, side, out) => { const [x, z] = S.crows[k], a = S.turn[k], b = side * 0.27; return out.set(x + Math.cos(a) * b - Math.sin(a) * 0.17, 1.42 + s.crows[k].root.position.y, z - Math.sin(a) * b - Math.cos(a) * 0.17); }; for (const [side, out] of [[1, left], [-1, right]]) { neck(S.thief, side, out); if (u < 1) { neck(S.before, side, spot); out.lerp(spot, 1 - ease(u)); out.y += Math.sin(u * Math.PI) * 1.5; out.x += side * 0.2 * Math.sin(u * 14); } } if (dt > 0) s.cape.step(dt, left, right, V(1.6 + 1.2 * Math.sin(t * 1.9), 0.8 + 0.6 * Math.sin(t * 3.1), 1.0 * Math.cos(t * 1.3)), (p) => { const [x, z] = S.crows[S.thief], d = Math.hypot(p.x - x, p.z - z); if (u >= 1 && d < 0.36 && p.y > 0.5) { p.x = x + (p.x - x) / (d || 1) * 0.36; p.z = z + (p.z - z) / (d || 1) * 0.36; } p.y = Math.max(p.y, 0.04); });
    const { lines, dots } = s; lines.begin(); dots.begin(); S.bits.draw(dots); if (S.lock == null) { const a = S.stick, dx = Math.sin(a), dz = Math.cos(a), tip = [S.me[0] + dx * 2.1, 0.06, S.me[1] + dz * 2.1]; lines.put([S.me[0] + dx * 0.8, 0.06, S.me[1] + dz * 0.8], tip, 5, [1.8, 1.3, 0.35], 1); for (const q of [-1, 1]) lines.put(tip, [tip[0] - Math.sin(a + q * 0.6) * 0.38, 0.06, tip[2] - Math.cos(a + q * 0.6) * 0.38], 5, [1.8, 1.3, 0.35], 1); }
    for (let k = 0; k < 46; k++) { const a = U.hash(k, 1) * TAU + t * 0.03, r2 = 2 + 9 * U.hash(k, 2), blink = Math.max(0, Math.sin(t * (0.8 + U.hash(k, 3)) + k * 3)); dots.put(Math.sin(a) * r2, 0.4 + 1.6 * U.hash(k, 4) + 0.2 * Math.sin(t + k), Math.cos(a) * r2, 0.045, [1.6, 1.5, 0.4], blink * 0.8, DOT.glow); } lines.end(); dots.end();
    s.view.draw(ctx, s.scene, s.cam, [0, 0, W, VIEW], { glow: 0.5, expose: 0.95, time: t });
  }
  function aids(ctx, S) {
    const ring = (x, y, r, color) => { for (const [c, w] of [[C.bg + 'cc', 6], [color, 3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x, y, r, k * Math.PI / 2 + 0.35, k * Math.PI / 2 + 1.22); ctx.stroke(); } } ctx.lineCap = 'butt'; };
    if (S.lock != null) { const [x, z] = S.crows[S.lock], p = project(x, HEAD + 0.05, z); if (p[2]) ring(p[0], p[1], clamp(300 / far(S.cam.at, [x, z]), 22, 60) + 14 * (1 - ease((S.t - S.locked) * 5)), S.dark > 0 ? C.yellow : '#ffffff'); }
    const t = see(S.cam, S.crows[S.thief]); if (!t.on) { const side = t.x > 0 ? 1 : -1, x = W / 2 + side * (W / 2 - 24), y = 176 + 5 * Math.sin(S.t * 6); U.circle(ctx, x, y, 19, C.bg + 'cc'); ctx.fillStyle = C.accent; ctx.beginPath(); ctx.moveTo(x + side * 11, y); ctx.lineTo(x - side * 7, y - 10); ctx.lineTo(x - side * 7, y + 10); ctx.fill(); }
    const [x, y] = S.spot; for (const [color, w] of [[C.bg + 'cc', 6], ['#ffffff', 2.6]]) { ctx.lineWidth = w; ctx.strokeStyle = color; ctx.beginPath(); ctx.arc(x, y, 9 + 4 * Math.max(0, 1 - (S.t - S.pressed) * 5), 0, TAU); ctx.stroke(); } U.circle(ctx, x, y, 2.5, '#ffffff');
    if (S.swipe && S.t - S.swipe.t < 0.6) { const a = 1 - (S.t - S.swipe.t) / 0.6, [x0, y0, x1, y1] = S.swipe.line; ctx.globalAlpha = a; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.lineCap = 'butt'; ctx.globalAlpha = 1; }
    for (const n of S.notes) { const p = n.k == null ? [W / 2, 120] : project(S.crows[n.k][0], 2.5, S.crows[n.k][1]); ctx.globalAlpha = clamp((1.5 - n.t) * 4, 0, 1); pill(ctx, clamp(p[0] || 0, 100, W - 100), clamp(p[1], 56, 250) - 12 * ease(n.t * 4), n.text, { align: 'center', size: 19, ink: n.tone }); ctx.globalAlpha = 1; }
  }
  const MAP = [10, VIEW + 10, 206, 216], ROWS = [
    { key: 'pick', name: 'A press picks', list: [['near', 'Nearest'], ['middle', 'Middle'], ['mix', 'A mix']] }, { key: 'flick', name: 'A flick goes', list: [['list', 'By a list'], ['way', 'That way']] }, { key: 'hide', name: 'Behind the corn', list: [['drop', 'Let go'], ['wait', 'Hold on']] },
  ].map((row, j) => ({ ...row, y: VIEW + 8 + j * 76, list: row.list.map(([id, name], k, all) => { const w = (400 - 8 * (all.length - 1)) / all.length; return { id, name, box: [230 + k * (w + 8), VIEW + 33 + j * 76, w, 42] }; }) }));
  function map(ctx, S) {
    const [x, y, w, h] = MAP, k = 9.6, X = (p) => x + w / 2 - ((p[0] - S.me[0] * 0.5) * Math.cos(S.cam.yaw) - (p[1] - S.me[1] * 0.5) * Math.sin(S.cam.yaw)) * k, Y = (p) => y + h / 2 + 10 - ((p[0] - S.me[0] * 0.5) * Math.sin(S.cam.yaw) + (p[1] - S.me[1] * 0.5) * Math.cos(S.cam.yaw)) * k; slab(ctx, MAP, '#2a1c33'); ctx.save(); ctx.beginPath(); ctx.roundRect(...MAP, 9); ctx.clip();
    const c = [X(S.cam.at), Y(S.cam.at)], a = Math.atan(WIDE); ctx.fillStyle = '#ffffff1c'; ctx.beginPath(); ctx.moveTo(...c); ctx.lineTo(c[0] - Math.sin(a) * 260, c[1] - Math.cos(a) * 260); ctx.lineTo(c[0] + Math.sin(a) * 260, c[1] - Math.cos(a) * 260); ctx.fill(); for (const p of POSTS) U.circle(ctx, X(p), Y(p), 6.5, '#8f7434');
    const me = [X(S.me), Y(S.me)], on = S.lock ?? S.maybe; if (S.lock == null) { const s = wrap(S.stick - S.cam.yaw); ctx.strokeStyle = C.yellow; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(...me); ctx.lineTo(me[0] - Math.sin(s) * 24, me[1] - Math.cos(s) * 24); ctx.stroke(); } if (on != null) { ctx.strokeStyle = S.lock == null ? '#ffffff66' : '#ffffff'; ctx.lineWidth = 2; if (S.lock == null) ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(...me); ctx.lineTo(X(S.crows[on]), Y(S.crows[on])); ctx.stroke(); ctx.setLineDash([]); }
    S.crows.forEach((q, n) => { const p = [X(q), Y(q)]; if (n === S.thief) { ctx.fillStyle = C.accent; ctx.beginPath(); ctx.moveTo(p[0] - 3, p[1]); ctx.lineTo(p[0] - 9, p[1] + 14); ctx.lineTo(p[0] + 9, p[1] + 14); ctx.lineTo(p[0] + 3, p[1]); ctx.fill(); } U.circle(ctx, ...p, 7, n === on ? '#ffc23d' : '#d8681c'); }); U.circle(ctx, ...me, 6.5, '#46a6ee'); ctx.restore();
  }
  function panel(ctx, S) {
    map(ctx, S); const n = tally(); for (const row of ROWS) { say(ctx, row.name, 230, row.y + 18, { size: 17.5, color: C.mute }); if (row.key === 'pick') say(ctx, `right in ${TRIES} tries`, 630, row.y + 18, { size: 16, color: C.mute, align: 'right' });
      for (const o of row.list) { const on = S.rule[row.key] === o.id, u = n[o.id] / TRIES, tone = u > 0.65 ? C.good : u > 0.5 ? C.yellow : C.bad; slab(ctx, o.box, on ? U.mix(C.grid, tone, 0.32) : S.over === o.id ? C.grid : C.bg2); if (on) { ctx.strokeStyle = tone; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(o.box[0] + 1, o.box[1] + 1, o.box[2] - 2, o.box[3] - 2, 9); ctx.stroke(); } say(ctx, o.name, o.box[0] + 12, o.box[1] + 27, { size: 18.5, color: on ? C.ink : C.mute }); say(ctx, `${n[o.id]}`, o.box[0] + o.box[2] - 12, o.box[1] + 27, { size: 18.5, color: tone, align: 'right' }); } }
  }

  // ---------------------------------------------------------------- running it
  const DAZED = 2.6, GOOD = { pick: 'mix', flick: 'way', hide: 'wait' }, TOUR = [
    { rule: { ...GOOD, pick: 'near' }, text: 'You mean the one with the cape. It takes the nearest' }, { rule: { ...GOOD, pick: 'middle' }, text: 'Middle of the screen: right if you aim the camera' }, { rule: GOOD, text: 'A mix: where you push, where you look, how near' },
    { rule: { ...GOOD, flick: 'list' }, flick: true, text: 'By a list, a flick goes anywhere' }, { rule: GOOD, flick: true, text: 'By direction, it goes the way you flick' },
  ];
  // The first picture: the thief is in view, somebody else is nearer, and the moon is behind them.
  function start() {
    const me = [0, 0]; for (let t = 6; t < 400; t += 0.5) { const yaw = MOON + 0.30, cam = camera(me, yaw), crows = CROWS.map((_, k) => crowAt(k, t)), seen = crows.map((_, k) => k).filter((k) => see(cam, crows[k]).on && !hidden(cam, crows[k])), near = pick('near', crows, me, cam, 0), who = seen.find((k) => k !== near && see(cam, crows[k]).x > 0.25 && far(me, crows[k]) < 7 && seen.every((j) => j === k || Math.abs(see(cam, crows[j]).x - see(cam, crows[k]).x) > 0.25)); if (who != null && seen.includes(near) && seen.length > 2 && Math.abs(see(cam, crows[near]).x) < 0.35 && crows.every((q) => far(cam.at, q) > 3)) return { me, t, yaw, who }; }
    return { me, t: 6, yaw: MOON + 0.3, who: 3 };
  }
  const note = (S, text, tone, k = null) => { S.notes = [{ text, tone, k, t: 0 }]; };
  // The way the player pushes: from the robot to the scarecrow under the pointer, or else to the place on the ground there.
  function stickOf(S, [x, y]) {
    let on = null, least = 1; S.crows.forEach((q, k) => { if (!see(S.cam, q).on || hidden(S.cam, q)) return; const top = project(q[0], HEAD + 0.5, q[1]), foot = project(q[0], 0, q[1]), off = Math.abs(x - top[0]) / ((foot[1] - top[1]) * 0.26); if (off < least && y > top[1] && y < foot[1]) { least = off; on = k; } }); if (on != null) return bearing(S.me, S.crows[on]);
    const a = Math.atan((x / W * 2 - 1) * WIDE), slope = Math.atan2(UP - 0.95, 8) + Math.atan((y / VIEW * 2 - 1) * Math.tan(LENS / 2 * Math.PI / 180)), d = slope > 0.10 ? Math.min(24, UP / Math.tan(slope) / Math.cos(a)) : 24, way = S.cam.yaw - a; return bearing(S.me, [S.cam.at[0] + Math.sin(way) * d, S.cam.at[1] + Math.cos(way) * d]);
  }
  function letGo(S) { S.lock = null; S.dark = 0; S.busy = false; }
  function take(S, k) { S.lock = k; S.locked = S.t; S.dark = 0; S.busy = true; const ok = k === S.thief; S.tries++; if (ok) S.right++; else { note(S, 'Not that one!', C.bad, k); S.sad = S.t; } S.log.push(ok); if (S.log.length > 9) S.log.shift(); }
  function press(S) {
    S.pressed = S.t; if (S.lock == null) { const k = S.maybe; if (k == null) note(S, 'Nobody in sight', C.mute); else take(S, k); return; }
    const [x, z] = S.crows[S.lock], p = project(x, HEAD, z), way = [S.spot[0] - p[0], S.spot[1] - p[1]], long = Math.hypot(...way); if (long < 34) { letGo(S); return; } S.swipe = { t: S.t, line: [p[0], p[1], ...S.spot] }; const k = flick(S.rule.flick, S.crows, S.me, S.cam, S.lock, [way[0] / long, way[1] / long], [S.spot[0] / W * 2 - 1, see(S.cam, S.crows[S.lock]).y]); if (k == null) note(S, 'Nobody that way', C.mute); else take(S, k);
  }
  // The thief throws the cape to somebody the player can see.
  function pass(S) { const free = S.crows.map((_, k) => k).filter((k) => k !== S.thief && S.t - S.hit[k] > DAZED), seen = free.filter((k) => see(S.cam, S.crows[k]).on && !hidden(S.cam, S.crows[k])), list = seen.length ? seen : free; S.before = S.thief; S.thief = list[Math.floor(S.random() * list.length)] ?? S.thief; S.thrown = S.t; }

  define('lock-on-targeting', {
    h: H, params: [],
    hint: 'Get your cape back. Point at the scarecrow that wears it and press. Its pumpkin lights up, and the robot runs over to bonk it. While you are locked on, press on one side of the pumpkin to flick to the next one that way. Press the pumpkin itself to let go. Point near the edge to turn the camera. Then change the three rules and feel them misread you.',
    watch: 'A robot hunts for its cape in a field of scarecrows. The lit pumpkin is the one the game has picked. Watch it pick the nearest one, then the one in the middle, then the one that was meant.',
    modelNote: 'The numbers come from made-up players, not from people. 400 tries, shown as 40, for a press and nearly as many for a flick. They look within about 25 degrees and push within about 13 degrees of the scarecrow they mean. For the corn, a lock counts when it lasts ten seconds. A mix weighs the push 12, the view 0.45 and the distance 0.2, set by hand for this field. Your own game needs its own weights.',
    play: { controls: 'point at the cape and press', tap: 'Lock on' },
    init() { const { me, t, yaw, who } = start(); return { t, lag: 0, random: U.rng(21), me, face: 0, stick: 0, cam: camera(me, yaw), spin: 0, speed: 0, steps: 0, clock: CROWS.map(() => t), crows: CROWS.map((_, k) => crowAt(k, t)), was: [], turn: CROWS.map(() => 0), duck: POSTS.map(() => 1), sink: CROWS.map(() => 0), rule: { ...TOUR[0].rule }, lock: null, maybe: null, locked: -9, dark: 0, busy: false, thief: who, before: who, thrown: -9, hit: CROWS.map(() => -9), swung: -9, struck: true, spot: [360, 170], pressed: -9, notes: [], bits: T ? Works.bits(220) : null, sad: -9, joy: -9, tries: 0, right: 0, log: [], step: 0, count: 0, wait: 1.1, mine: false, over: null }; },
    update(S, dt, P, I) {
      if (!T) return; const m = I.mouse; S.t += dt; S.lag += dt; if (!stage) return; const t = S.t;
      CROWS.forEach((_, k) => { if (t - S.hit[k] > DAZED) S.clock[k] += dt; S.crows[k] = crowAt(k, S.clock[k]); }); aimCamera(S);
      const option = m.inside && ROWS.flatMap((row) => row.list.map((o) => ({ ...o, key: row.key }))).find((o) => inside(o.box, m)); S.over = option?.id ?? null; if (option && m.clicked && !I.auto) { S.rule = { ...S.rule, [option.key]: option.id }; if (option.key === 'pick') letGo(S); S.mine = true; }

      let go = false; if (I.auto) {
        const q = S.mine ? null : TOUR[S.step], p = project(S.crows[S.thief][0], HEAD - 0.1, S.crows[S.thief][1]), v = see(S.cam, S.crows[S.thief]), flicking = S.lock != null && !S.busy, goal = !v.on ? [v.x > 0 ? W - 30 : 30, 185] : [p[0], p[1]]; S.text = q?.text; S.spot = S.spot.map((a, k) => toward(a, clamp(goal[k], 16, (k ? VIEW : W) - 16), 6, dt)); S.wait -= dt;
        if (S.wait <= 0 && v.on && !S.busy && t - S.thrown > 1.0 && Math.hypot(S.spot[0] - goal[0], S.spot[1] - goal[1]) < 16) {
          if (flicking && !(q?.flick || S.mine)) { letGo(S); S.wait = 0.9; } else { go = true; S.wait = 1.3; if (!S.mine && ++S.count >= (q.flick ? 4 : 3)) { S.count = 0; S.next = 2.6; } }
        }
        if (S.lock != null && !S.busy && !S.mine && !v.on && t - S.swung > 1.1) { letGo(S); S.wait = 0.5; }
        if (S.next > 0 && (S.next -= dt) <= 0) { S.step = (S.step + 1) % TOUR.length; S.rule = { ...TOUR[S.step].rule }; letGo(S); S.wait = 1.2; }
      } else { S.text = null; S.mine = true; S.next = 0; if (m.inside && m.y < VIEW) S.spot = [m.x, m.y]; const key = (a, b) => (I.keys.has(b) ? 1 : 0) - (I.keys.has(a) ? 1 : 0); S.spot = [clamp(S.spot[0] + key('ArrowLeft', 'ArrowRight') * 320 * dt, 8, W - 8), clamp(S.spot[1] + key('ArrowUp', 'ArrowDown') * 320 * dt, 8, VIEW - 8)]; go = (m.clicked && m.inside && m.y < VIEW) || I.pressed.has('Space'); }
      S.stick = stickOf(S, S.spot); S.maybe = pick(S.rule.pick, S.crows, S.me, S.cam, S.stick); if (go) press(S);

      // the lock: it is lost when the target is too far, or hidden for longer than the rule allows
      if (S.lock != null) { const q = S.crows[S.lock]; S.dark = hidden(S.cam, q) ? S.dark + dt : 0; if (S.dark > (S.rule.hide === 'wait' ? PATIENCE : 0) || far(S.me, q) > REACH + 2) { note(S, 'Lost it behind the corn', C.bad, S.lock); S.sad = t; letGo(S); } }
      // the robot runs to its target and swings once
      let speed = 0; if (S.lock != null) { const q = S.crows[S.lock], d = far(S.me, q), a = bearing(S.me, q); S.face += wrap(a - S.face) * (1 - Math.exp(-10 * dt)); if (S.busy && d > 1.3 && t - S.swung > 0.45) { speed = Math.min(1, (t - S.locked) * 4); const v = Math.min(d - 1.2, 5.6 * speed * dt); S.me = [S.me[0] + Math.sin(a) * v, S.me[1] + Math.cos(a) * v]; } else if (S.busy && t - S.swung > 0.6) { S.swung = t; S.struck = false; } }
      else { S.face += wrap(S.stick - S.face) * (1 - Math.exp(-7 * dt)); const home = Math.hypot(...S.me); if (home > 2.2) { speed = 0.7; const v = 2.6 * dt / home; S.me = S.me.map((p) => p * (1 - v)); } }
      for (const p of POSTS) { const d = far(p, S.me); if (d < 1.0) S.me = [p[0] + (S.me[0] - p[0]) / (d || 1), p[1] + (S.me[1] - p[1]) / (d || 1)]; } S.speed = toward(S.speed, speed, 12, dt); S.steps += dt * 13 * Math.max(S.speed, 0.12);
      if (!S.struck && t - S.swung > 0.24) { S.struck = true; const k = S.lock; if (k != null) { S.busy = false; S.hit[k] = t; const [x, z] = S.crows[k]; S.bits.add(34, [x, 1.5, z], () => ({ v: [(Math.random() - 0.5) * 5, 1 + Math.random() * 4, (Math.random() - 0.5) * 5], long: 0.8 + Math.random() * 0.8, size: 0.022, tall: 5, tint: stage.straw[Math.floor(Math.random() * 3)], spin: 9, fall: 7 })); S.bits.add(8, [x, 1.75, z], () => ({ v: [(Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3], long: 0.35, size: 0.12, tint: [2.2, 1.1, 0.3], kind: 'glow', solid: 0 })); if (k === S.thief && t - S.thrown > 0.8) { S.joy = t; note(S, 'Bonk!', C.good, k); pass(S); } } }
      // the camera turns to the target, or with the pointer near the edge. It never turns faster than TURN
      const side = S.spot[0] / W * 2 - 1, wish = S.lock != null ? clamp(wrap(bearing(S.me, S.crows[S.lock]) - S.cam.yaw) * 4, -TURN, TURN) : -Math.sign(side) * clamp((Math.abs(side) - 0.55) / 0.4, 0, 1) * 1.7; S.spin = toward(S.spin, wish, 9, dt); S.cam = camera(S.me, S.cam.yaw + S.spin * dt);
      S.bits.step(dt); for (const n of S.notes) n.t += dt; S.notes = S.notes.filter((n) => n.t < 1.5);
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); if (!stage) return; aids(ctx, S); panel(ctx, S);
      if (S.text) pill(ctx, 12, 12, S.text, { size: 18 }); else if (!I.auto) pill(ctx, 12, 12, S.tries ? `${S.right} of ${S.tries} were the one you meant` : 'Whoever wears the red cape is the one you mean', { size: 18, color: S.tries ? C.good : C.accent });
    },
  });
})();
