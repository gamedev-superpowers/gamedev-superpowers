// needs: glow
// Fixed time, variable scope: a comet passes a tiny planet on day 14, and somebody wants to ride it. You choose which
// part of the rocket to build next. Every part takes longer than planned, by an amount nobody knows until it is done.
// With the date fixed, parts stay behind. With the list fixed, the comet does not wait.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { pill, light, DOT } = Glow;
  const W = U.W, VIEW = 408, PANEL = 170, H = VIEW + PANEL, TAU = Math.PI * 2, DATE = 14, PACE = 1.15;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the plan
  // Planned days add up to exactly 14, and the musts are 8 of them. How long a part really takes is its plan times a
  // factor from 0.9 to 2.4. The middle, 1.65, is the overrun of the theses in Buehler et al. 1994: 55.5 days against 33.9.
  const TINTS = [C.yellow, C.info, C.violet], LOW = 0.9, HIGH = 2.4;
  const PARTS = [
    { name: 'Engine', kind: 0, plan: 2 }, { name: 'Tank', kind: 0, plan: 2 }, { name: 'Cabin', kind: 0, plan: 2 }, { name: 'Test', kind: 0, plan: 2 },
    { name: 'Fins', kind: 1, plan: 2 }, { name: 'Window', kind: 1, plan: 2 }, { name: 'Paint', kind: 2, plan: 1 }, { name: 'Horn', kind: 2, plan: 1 },
  ];
  const [ENGINE, TANK, CABIN, TEST, FINS, WINDOW, PAINT, HORN] = PARTS.map((_, k) => k);
  const roll = (random) => PARTS.map((p) => p.plan * lerp(LOW, HIGH, random()));
  // How many of 4,000 such plans get these parts done by the date.
  function odds(list) { const random = U.rng(9); let made = 0; for (let k = 0; k < 4000; k++) { const days = roll(random); if (list.reduce((sum, i) => sum + days[i], 0) <= DATE) made++; } return made / 4000; }
  const MUSTS = PARTS.flatMap((p, k) => (p.kind ? [] : [k])), ALL = PARTS.map((_, k) => k), CHANCE = { musts: odds(MUSTS), all: odds(ALL) };
  const times = (v) => (v < 0.005 ? 'fewer than 1 in 100' : `${Math.round(v * 100)} in 100`);

  // ---------------------------------------------------------------- where the comet is on each day
  const LENS = 40, WIDE = W / VIEW, ZOOM = 1 / Math.tan(LENS / 2 * Math.PI / 180), HOME = [1.3, 7.2, -7];
  function cometAt(day) {
    const u = (day - DATE) / DATE;
    if (u < 0) { const k = -u, e = Math.pow(k, 1.25); return [HOME[0] - 21 * e, HOME[1] + 2.6 * Math.sin(k * 2.4), HOME[2] - 27 * k]; }
    return [HOME[0] + 26 * u + 5 * u * u, HOME[1] + 8 * u, HOME[2] - 34 * u];
  }

  // ---------------------------------------------------------------- the sky
  const SKY = `uniform mat4 uTurn; uniform vec2 uSpread; uniform vec4 uHead, uTail; uniform float uTime;
    void main() {
      vec2 at = vAt * 2.0 - 1.0; vec3 d = normalize((uTurn * vec4(at * uSpread, -1.0, 0.0)).xyz); vec2 p = at * vec2(${WIDE.toFixed(4)}, 1.0);
      vec2 q = vec2(atan(d.x, -d.z), d.y) * 2.2; float mist = fbm(q * 1.5 + 4.0), more = fbm(q * 2.7 - 2.0);
      vec3 c = mix(vec3(0.010, 0.014, 0.045), vec3(0.030, 0.022, 0.085), smoothstep(0.8, -0.2, d.y));
      c += vec3(0.17, 0.035, 0.15) * pow(mist, 4.0) * smoothstep(0.35, 0.8, more) * 1.7 + vec3(0.01, 0.10, 0.15) * pow(more, 4.0) * smoothstep(0.3, 0.75, mist) * 2.0;
      for (int k = 0; k < 2; k++) { vec2 g = q * (k == 0 ? 26.0 : 58.0), i = floor(g); float h = hash(i + float(k) * 9.0); vec2 o = 0.5 + 0.3 * (vec2(hash(i + 3.0), hash(i + 8.0)) - 0.5); float r = length(fract(g) - o); c += mix(vec3(1.0, 0.75, 0.55), vec3(0.6, 0.8, 1.3), fract(h * 57.0)) * step(k == 0 ? 0.93 : 0.9, h) * smoothstep(k == 0 ? 0.13 : 0.16, 0.0, r) * (0.6 + 0.4 * sin(uTime * 1.7 + h * 200.0)) * (k == 0 ? 1.5 : 0.55); }
      if (uHead.w > 0.001) {
        vec2 v = p - uHead.xy; float big = uHead.z, len = length(uTail.xy); vec2 dir = uTail.xy / max(len, 1e-4), over = vec2(-dir.y, dir.x);
        float along = dot(v, dir) / len, across = dot(v, over) / len, r = length(v) / big, on = smoothstep(-0.02, 0.05, along);
        float bend = across + 0.20 * along * along, wide = 0.025 + 0.20 * along, streak = 0.45 + 0.9 * fbm(vec2(bend / wide * 2.2 + 5.0, along * 3.0 - uTime * 0.45));
        c += vec3(1.25, 0.86, 0.52) * exp(-bend * bend / (wide * wide) * 2.2) * on * exp(-along * 2.1) * streak * uHead.w * 1.1;
        float thin = across - 0.13 * along, slim = 0.012 + 0.055 * along, wisp = 0.4 + 1.1 * fbm(vec2(thin / slim * 1.6, along * 7.0 - uTime * 1.3));
        c += vec3(0.22, 0.75, 1.7) * exp(-thin * thin / (slim * slim) * 1.6) * on * exp(-along * 1.5) * wisp * uHead.w * 0.95;
        c += vec3(0.65, 1.0, 1.15) * (0.055 / (r * r + 0.012) * smoothstep(5.0, 0.0, r)) * uHead.w * uTail.z + vec3(0.25, 0.55, 0.60) * exp(-r * 1.1) * uHead.w * 0.45;
      }
      gl_FragColor = vec4(c, 1.0);
    }`;

  // ---------------------------------------------------------------- shapes
  const R = 7.4, TINT = Object.fromEntries(Object.entries({ steel: '#cfd6df', steel2: '#8b95a3', dark: '#3b4250', brass: '#e0a83e', red: '#e2503c', white: '#fbf6ea', wood: '#8a5c3a', wood2: '#5f3e2a', wall: '#f2dfbd', roof: '#c8513f', leaf: '#3f9e6b', leaf2: '#65bd5c', leaf3: '#2c7a63', trunk: '#6b4a34', rock: '#8d93a8', skin: '#ffd0a6', ink: '#1b1a22', beam: '#d8603f', suit: '#f4f1ea', suit2: '#f0a33c', lamp: '#ffcf7a' }).map(([k, v]) => [k, light(v)]));
  const disc = (s, at, u, v, r, tint, n = 14, glow = 0) => s.face(Array.from({ length: n }, (_, k) => { const a = k / n * TAU; return at.map((c, j) => c + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * r); }), tint, glow);
  function ball(s, x, y, z, r, tint, n = 10, squash = 1, glow = 0) { s.turned(Array.from({ length: 7 }, (_, k) => { const a = -Math.PI / 2 + k / 6 * Math.PI; return [Math.cos(a) * r, y + Math.sin(a) * r * squash]; }), n, tint, { x, z, glow }); }
  // [lowest, highest] point of each part that stands in the rocket.
  const SPAN = { [ENGINE]: [0.18, 0.98], [TANK]: [0.94, 2.06], [CABIN]: [2.0, 3.55], [FINS]: [0.0, 1.35], [WINDOW]: [2.12, 2.72], [HORN]: [1.55, 2.2] };
  function rocketShapes() {
    const make = {};
    make[ENGINE] = new Glow.Solid().turned([[0.40, 0.20], [0.36, 0.32], [0.24, 0.46], [0.26, 0.50]], 20, [TINT.dark, TINT.dark, TINT.steel2]).turned([[0.30, 0.48], [0.50, 0.54], [0.57, 0.80], [0.59, 0.96]], 24, TINT.steel);
    for (let k = 0; k < 8; k++) make[ENGINE].move(0, 0, 0, k / 8 * TAU).box(0.54, 0.74, 0, 0.07, 0.24, 0.07, TINT.brass, { bevel: 0.02 });
    make[TANK] = new Glow.Solid().turned([[0.59, 0.95], [0.665, 1.0], [0.665, 1.06], [0.63, 1.09], [0.66, 1.35], [0.66, 1.65], [0.625, 1.93], [0.655, 1.96], [0.655, 2.02], [0.60, 2.05]], 28, [TINT.brass, TINT.brass, TINT.brass, TINT.steel, TINT.steel, TINT.steel, TINT.steel, TINT.brass, TINT.brass, TINT.brass]);
    for (const a of [0.5, 2.2, 3.9]) make[TANK].move(0, 0, 0, a).box(0.68, 1.5, 0, 0.07, 0.8, 0.10, TINT.steel2, { bevel: 0.03 });
    make[CABIN] = new Glow.Solid().turned([[0.60, 2.03], [0.605, 2.35], [0.55, 2.66], [0.43, 2.95], [0.26, 3.18], [0.09, 3.33], [0.05, 3.36]], 28, TINT.steel).turned([[0.03, 3.32], [0.03, 3.50]], 8, TINT.steel2); ball(make[CABIN], 0, 3.51, 0, 0.05, TINT.red, 8);
    make[FINS] = new Glow.Solid();
    for (let k = 0; k < 4; k++) { const s = make[FINS].move(0, 0, 0, k / 4 * TAU + Math.PI / 4), e = 0.035, side = (z) => [[0.5, 1.30, z], [0.80, 0.80, z], [1.12, 0.22, z], [1.14, 0.02, z], [1.0, 0.02, z], [0.84, 0.32, z], [0.50, 0.60, z]], a = side(e), b = side(-e); s.middle = [0.8, 0.6, 0]; s.face([a[0], a[1], a[5], a[6]], TINT.red).face([a[1], a[2], a[3], a[4], a[5]], TINT.red).face([b[0], b[1], b[5], b[6]], TINT.red).face([b[1], b[2], b[3], b[4], b[5]], TINT.red); a.forEach((p, i) => { const j = (i + 1) % a.length; s.middle = [0.82, 0.5, 0]; s.face([p, a[j], b[j], b[i]], TINT.red); }); s.middle = [0, 0, 0]; ball(s, 1.07, 0.05, 0, 0.075, TINT.dark, 8, 0.7); }
    make[WINDOW] = new Glow.Solid(); { const s = make[WINDOW], u = [1, 0, 0], v = [0, 0.955, -0.295], at = (q) => [0, 2.42 + q * 0.29, 0.575 + q * 0.955]; for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, b = (k + 1) / 20 * TAU, p = (t, r, q) => at(q).map((c, j) => c + (u[j] * Math.cos(t) + v[j] * Math.sin(t)) * r); s.middle = at(-1); s.face([p(a, 0.21, 0.075), p(b, 0.21, 0.075), p(b, 0.29, 0.06), p(a, 0.29, 0.06)], TINT.brass); s.middle = at(0); s.face([p(a, 0.29, 0.06), p(b, 0.29, 0.06), p(b, 0.30, -0.08), p(a, 0.30, -0.08)], TINT.brass); } s.middle = at(-1); disc(s, at(0.055), u, v, 0.215, light('#7fd0ff'), 20, 0.5); s.middle = [0, 0, 0]; }
    make[HORN] = new Glow.Solid(); make[HORN].move(0.62, 1.92, 0.22, -0.35).tube([[0, 0, 0, 0.05, 0.05], [0.16, 0.0, 0, 0.05, 0.05], [0.30, 0.02, 0, 0.07, 0.07], [0.42, 0.04, 0, 0.13, 0.13], [0.50, 0.05, 0, 0.22, 0.22], [0.505, 0.05, 0, 0.20, 0.20], [0.40, 0.04, 0, 0.09, 0.09]], 14, (_, j) => (j > 4 ? TINT.wood2 : TINT.brass)); ball(make[HORN], -0.05, 0, 0, 0.10, TINT.ink, 10);
    return make;
  }
  // The planet's people and things. Everything that stands on it is placed by an angle from the top.
  function onto(s, tilt, turn, draw) {
    const at = s.data.position.length, spot = [Math.sin(tilt) * Math.cos(turn), Math.cos(tilt), Math.sin(tilt) * Math.sin(turn)]; s.move(); draw(s);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...spot)), v = new T.Vector3();
    for (let k = at; k < s.data.position.length; k += 3) { v.fromArray(s.data.position, k).applyQuaternion(q); v.x += spot[0] * R; v.y += (spot[1] - 1) * R; v.z += spot[2] * R; v.toArray(s.data.position, k); v.fromArray(s.data.normal, k).applyQuaternion(q).toArray(s.data.normal, k); }
  }
  const HOUSES = [[0.43, 2.82, 0.95, 1.05], [0.44, 0.16, 0.85, -0.9], [0.62, 1.75, 0.6, 0.35]];
  function town() {
    const s = new Glow.Solid(), random = U.rng(4);
    const house = (w, turn) => (o) => { o.move(0, 0, 0, turn); o.box(0, w * 0.36, 0, w, w * 0.75, w * 0.8, TINT.wall, { bevel: 0.03 }); o.middle = [0, w * 0.8, 0]; const e = w * 0.62, f = w * 0.52, h = w * 0.70, t = w * 1.28; for (const z of [1, -1]) o.face([[-e, h, f * z], [e, h, f * z], [e, t, 0], [-e, t, 0]], TINT.roof); for (const x of [1, -1]) o.face([[x * w * 0.5, h, f * 0.8], [x * w * 0.5, h, -f * 0.8], [x * w * 0.5, t * 0.97, 0]], TINT.wall); o.middle = [0, 0, 0]; o.box(w * 0.24, t * 0.98, -w * 0.16, w * 0.16, w * 0.4, w * 0.16, TINT.rock, { bevel: 0.02 }); o.box(-w * 0.18, w * 0.25, w * 0.41, w * 0.24, w * 0.5, 0.04, TINT.wood2, { bevel: 0.01 }); };
    for (const [tilt, turn, w, spin] of HOUSES) onto(s, tilt, turn, house(w, spin));
    const pine = (h) => (o) => { o.turned([[0.07 * h, -0.1], [0.05 * h, 0.4 * h]], 6, TINT.trunk); for (let k = 0; k < 3; k++) o.turned([[0, 0.30 * h + k * 0.32 * h], [(0.42 - k * 0.1) * h, 0.30 * h + k * 0.32 * h], [0, 0.85 * h + k * 0.34 * h]], 7, k % 2 ? TINT.leaf : TINT.leaf3, { smooth: false }); };
    const puff = (h) => (o) => { o.turned([[0.07 * h, -0.1], [0.05 * h, 0.6 * h]], 6, TINT.trunk); ball(o, 0, 0.95 * h, 0, 0.42 * h, TINT.leaf2, 9, 0.9); ball(o, 0.22 * h, 0.78 * h, 0.1 * h, 0.27 * h, TINT.leaf, 8, 0.9); };
    const rock = (h) => (o) => o.turned([[h, -0.1], [h * 0.9, h * 0.5], [h * 0.5, h * 0.95], [0, h]], 6, TINT.rock, { smooth: false, wobble: (k, i) => 0.75 + 0.5 * U.hash(k, i, h * 99) });
    for (let k = 0, made = 0; made < 74 && k < 900; k++) { const tilt = 0.27 + random() * 1.15, turn = random() * TAU, h = 0.6 + random() * 0.7, front = Math.sin(turn) > 0.35 && tilt < 0.62; if (front || HOUSES.some(([a, b]) => Math.hypot(tilt * Math.cos(turn) - a * Math.cos(b), tilt * Math.sin(turn) - a * Math.sin(b)) < 0.17)) continue; onto(s, tilt, turn, made % 7 === 0 ? rock(0.22 * h) : made % 3 ? pine(h) : puff(h)); made++; }
    // the pad and the tower
    onto(s, 0, 0, (o) => { o.turned([[1.5, -0.12], [1.5, 0.03], [1.42, 0.06], [0.62, 0.06], [0.55, -0.02], [0, -0.02]], 32, [TINT.rock, TINT.rock, TINT.steel2, TINT.dark, TINT.dark]); for (let k = 0; k < 12; k++) { o.move(0, 0, 0, k / 12 * TAU); o.box(1.24, 0.065, 0, 0.18, 0.02, 0.12, k % 2 ? TINT.brass : TINT.dark, { bevel: 0.005 }); }
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) o.move(-1.55 + a * 0.2, 0, -0.25 + b * 0.2).box(0, 1.85, 0, 0.055, 3.7, 0.055, TINT.beam, { bevel: 0.01 });
      for (let k = 0; k < 9; k++) { const y = 0.25 + k * 0.42; o.move(-1.55, y, -0.25); for (const q of [-0.2, 0.2]) o.box(0, 0, q, 0.42, 0.04, 0.04, TINT.beam, { bevel: 0.008 }).box(q, 0, 0, 0.04, 0.04, 0.42, TINT.beam, { bevel: 0.008 }); }
      o.move(-1.15, 2.05, -0.2, 0.05).box(0, 0, 0, 0.95, 0.06, 0.28, TINT.beam, { bevel: 0.01 }); o.move(-1.55, 3.78, -0.25).box(0, 0, 0, 0.55, 0.06, 0.55, TINT.dark, { bevel: 0.01 }); });
    return s;
  }
  function windows() { const s = new Glow.Solid(); for (const [tilt, turn, w, spin] of HOUSES) onto(s, tilt, turn, (o) => { o.move(0, 0, 0, spin); o.box(w * 0.2, w * 0.42, w * 0.41, w * 0.26, w * 0.24, 0.04, TINT.lamp, { bevel: 0.01, glow: 1 }); o.box(w * 0.51, w * 0.42, 0, 0.03, w * 0.24, w * 0.24, TINT.lamp, { bevel: 0.01, glow: 1 }); }); return s; }
  function pilot() {
    const body = new Glow.Solid(), arm = new Glow.Solid(), glass = new Glow.Solid(), tool = new Glow.Solid();
    for (const x of [0.075, -0.075]) body.box(x, 0.07, 0.015, 0.12, 0.14, 0.17, TINT.suit2, { bevel: 0.04 }); body.turned([[0.09, 0.10], [0.165, 0.14], [0.165, 0.30], [0.12, 0.38]], 14, TINT.suit).turned([[0.168, 0.20], [0.176, 0.21], [0.176, 0.245], [0.168, 0.255]], 14, TINT.suit2).box(0, 0.27, -0.17, 0.22, 0.24, 0.12, TINT.steel2, { bevel: 0.04 }).turned([[0.13, 0.37], [0.155, 0.385], [0.13, 0.405]], 14, TINT.suit2);
    ball(body, 0, 0.545, 0, 0.145, TINT.skin, 14); body.middle = [0, 0.545, 0]; for (const x of [0.055, -0.055]) { disc(body, [x, 0.56, 0.143], [1, 0, 0], [0, 1.4, 0], 0.019, TINT.ink, 8); } disc(body, [0, 0.505, 0.143], [1, 0, 0], [0, 0.5, 0], 0.03, light('#c4553f'), 8); body.middle = [0, 0, 0];
    arm.turned([[0, -0.20], [0.05, -0.18], [0.05, -0.02], [0, 0.02]], 9, [TINT.suit2, TINT.suit, TINT.suit]); ball(glass, 0, 0.55, 0, 0.205, [1, 1, 1], 18); tool.box(0, -0.18, 0.12, 0.03, 0.03, 0.26, TINT.wood, { bevel: 0.006 }).box(0, -0.18, 0.25, 0.07, 0.13, 0.07, TINT.steel2, { bevel: 0.012 });
    return { body, arm, glass, tool };
  }
  function rockShape() { const s = new Glow.Solid(), n = 18; s.turned(Array.from({ length: 11 }, (_, k) => { const a = -Math.PI / 2 + k / 10 * Math.PI; return [Math.cos(a) * 1.25, Math.sin(a) * 1.0]; }), n, light('#8fa6bd'), { smooth: false, wobble: (k, i) => 0.86 + 0.28 * U.vnoise(k * 0.9, i * 0.8, 5) }); return s; }

  // Built up to uFill, the rest is a drawing of light.
  const MADE = `if (vOwn.y > uFill) discard; float hot = smoothstep(0.07, 0.0, uFill - vOwn.y) * step(uFill, uTop - 0.001);
    float a = atan(vOwn.z, vOwn.x), coat = smoothstep(uPaint + 0.02, uPaint - 0.02, vOwn.y) * uCoat; vec2 tile = vec2(floor(a / 6.2832 * 12.0), floor(vOwn.y / 0.345)); vec3 dye = vOwn.y > 2.76 || vOwn.y < 1.0 ? vec3(0.72, 0.07, 0.045) : (mod(tile.x + tile.y, 2.0) < 0.5 ? vec3(0.72, 0.07, 0.045) : vec3(0.92, 0.88, 0.78));
    diffuseColor.rgb = mix(diffuseColor.rgb, dye, coat); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 4.0, 5.0), hot);`;
  const GHOST_VERT = 'attribute float glow; varying vec3 vOwn, vNormal2, vWay; void main() { vOwn = position; vec4 p = modelMatrix * vec4(position, 1.0); vNormal2 = normalize(mat3(modelMatrix) * normal); vWay = normalize(p.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * p; }';
  const GHOST_FRAG = `uniform float uFill, uOn, uTime; varying vec3 vOwn, vNormal2, vWay;
    void main() { if (vOwn.y < uFill) discard; float a = atan(vOwn.z, vOwn.x) / 6.2832 * 16.0, y = vOwn.y * 8.0; vec2 g = abs(fract(vec2(a, y)) - 0.5) / fwidth(vec2(a, y)); float net = 1.0 - clamp(min(0.5 / max(fwidth(a), 0.001) - g.x, 0.5 / max(fwidth(y), 0.001) - g.y), 0.0, 1.0), rim = pow(1.0 - abs(dot(vNormal2, vWay)), 2.0);
      float v = (net * 0.30 + rim * 0.55 + 0.03) * mix(0.30, 1.0 + 0.3 * sin(uTime * 6.0), uOn); gl_FragColor = vec4(vec3(0.22, 0.75, 1.0) * v, 0.0); }`;
  const AIR = 'varying vec3 vNormal2, vWay; void main() { float e = 1.0 - abs(dot(normalize(vNormal2), normalize(vWay))); gl_FragColor = vec4(vec3(0.16, 0.42, 0.75) * pow(1.0 - e, 2.2) * 1.5, 0.0); }';

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return pow(c, vec3(1.08)) * (1.0 - dot(q, q) * 0.5); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, WIDE, 0.2, 140), time = { value: 0 }, v4 = () => ({ value: { x: 0, y: 0, z: 1, w: 0, set(...v) { [this.x, this.y, this.z, this.w] = v; } } });
    const heavens = { uTurn: { value: camera.matrixWorld }, uSpread: { value: new T.Vector2(WIDE / ZOOM, 1 / ZOOM) }, uHead: v4(), uTail: v4(), uTime: time }; scene.add(Glow.cover(SKY, heavens));
    const ambient = new T.HemisphereLight(0x8fb4ff, 0x40325a, 0.9), sun = new T.DirectionalLight(0xfff0d8, 3.2), fire = new T.PointLight(0xffa24a, 0, 14, 1.6), ice = new T.DirectionalLight(0x9fe4ff, 0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 34 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; scene.add(ambient, sun, sun.target, fire, ice);
    const rim = [0.10, 0.20, 0.38], solid = (shape, options = {}, parent = scene) => { const mesh = new T.Mesh(shape.build ? shape.build() : shape, Glow.clay({ grain: 0.12, scale: 5, rim, ...options })); mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    const globe = new T.SphereGeometry(R, 96, 72); { const n = globe.attributes.position.count; globe.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); globe.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1)); }
    const land = solid(globe, { grain: 0.1, color: `float patchy = noise2(vSpot.xz * 0.9 + vSpot.y * 0.7), fine = noise2(vSpot.xz * 9.0 + vSpot.y * 6.0); vec3 grass = mix(vec3(0.055, 0.26, 0.15), vec3(0.17, 0.42, 0.13), smoothstep(0.25, 0.8, patchy * 0.75 + fine * 0.25)); float path = smoothstep(0.34, 0.16, abs(vSpot.x + 0.75 * sin(vSpot.z * 0.8 - 0.6)) + fine * 0.12) * step(1.2, vSpot.z); diffuseColor.rgb = mix(grass, vec3(0.45, 0.33, 0.20) * (0.8 + 0.4 * fine), max(path, smoothstep(2.1, 1.5, length(vSpot.xz) + fine * 0.4)) * step(-3.0, vSpot.y));` }); land.position.y = -R;
    solid(town()); const lit = solid(windows(), { grain: 0 });
    const air = new T.Mesh(new T.SphereGeometry(R * 1.13, 64, 48), new T.ShaderMaterial({ vertexShader: GHOST_VERT.replace('attribute float glow; ', '').replace('varying vec3 vOwn,', 'varying vec3 vOwn2,').replace('vOwn = position;', 'vOwn2 = position;'), fragmentShader: AIR, transparent: true, premultipliedAlpha: true, depthWrite: false, side: 1 })); air.position.y = -R; scene.add(air);
    const rocket = new T.Group(), parts = {}; scene.add(rocket);
    for (const [k, shape] of Object.entries(rocketShapes())) {
      const [low, top] = SPAN[k], uniforms = { uFill: { value: low }, uTop: { value: top }, uPaint: { value: 0 }, uCoat: { value: +k === TANK || +k === CABIN || +k === ENGINE ? 1 : 0 } }, mesh = solid(shape, { rough: 0.38, metal: 0.25, grain: 0.05, color: MADE, uniforms, side: 2 }, rocket);
      const ghost = new T.Mesh(mesh.geometry, new T.ShaderMaterial({ vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG, uniforms: { uFill: uniforms.uFill, uOn: { value: 0 }, uTime: time }, transparent: true, premultipliedAlpha: true, depthWrite: false, side: 2 })); ghost.renderOrder = 4; rocket.add(ghost); parts[k] = { mesh, ghost, uniforms, low, top };
    }
    const lamp = solid(new Glow.Solid().turned([[0.10, 3.80], [0.13, 3.86], [0.10, 4.02], [0, 4.06]], 12, [1, 1, 1], { x: -1.55, z: -0.25, glow: 1 }), { grain: 0 });
    const shapes = pilot(), who = new T.Group(), body = solid(shapes.body, { grain: 0.04 }, who), arms = [1, -1].map((side) => { const g = new T.Group(); g.position.set(side * 0.18, 0.33, 0); solid(shapes.arm, { grain: 0.04 }, g); who.add(g); return g; }), tool = solid(shapes.tool, {}, arms[0]), brolly = solid(new Glow.Solid().turned([[0.62, 0.98], [0.50, 1.16], [0.28, 1.29], [0, 1.34]], 12, TINT.red, { smooth: false }).turned([[0.018, 0.35], [0.018, 1.4]], 6, TINT.wood), { side: 2 }, who);
    const dome = solid(shapes.glass, { grain: 0, transparent: true, opacity: 0.22, rough: 0.05, rim: [0.5, 0.75, 1.0], depthWrite: false }, who); dome.castShadow = false; scene.add(who);
    const core = solid(rockShape(), { rough: 0.5, grain: 0.5, scale: 3, rim: [0.3, 0.7, 0.9], color: 'float frost = smoothstep(0.45, 0.62, noise2(vOwn.xz * 2.4 + vOwn.y * 2.0)); diffuseColor.rgb = mix(diffuseColor.rgb * 0.55, vec3(0.75, 0.95, 1.05), frost * 0.8);' }); core.castShadow = false; core.frustumCulled = false;
    const flag = solid(new Glow.Solid().turned([[0.018, 0], [0.018, 0.75]], 6, TINT.steel2).box(0.2, 0.6, 0, 0.38, 0.24, 0.02, TINT.red, { bevel: 0.004 }), {}, scene);
    const dots = Glow.sprites(1200); scene.add(dots);
    return (stage = { view, scene, camera, time, heavens, ambient, sun, fire, ice, lit, rocket, parts, lamp, who, body, arms, tool, brolly, core, flag, dots });
  }

  // ---------------------------------------------------------------- the flight
  // Where the rocket is `t` seconds after ignition: { at, tilt, size }.
  const FLIGHT = 5.2;
  function flightOf(S) {
    const t = S.clock, wobble = S.done[FINS] ? 0 : 0.16;
    if (S.phase !== 'fly') return { at: [0, 0, 0], lean: 0, roll: 0, size: 1 };
    if (S.result === 'stuck') return { at: [0, 0, 0], lean: 0, roll: 0, size: 1 };
    if (S.result === 'burst') { const u = Math.min(t, 2.3), a = Math.max(0, u - 0.9); return { at: [Math.sin(a * 5) * a * 0.9, 1.25 * u * u * (u < 1.6 ? 1 : 1 - (u - 1.6) * 0.25), 0], lean: -a * a * 3.1, roll: a * 4, size: 1 }; }
    const u = clamp(t / FLIGHT, 0, 1), k = u * u * (1.7 - 0.7 * u), goal = S.result === 'caught' ? S.meet : [3.5, 11, -14], a = [0, 0, 0], b = [0, 6.5, 0], c = [goal[0] * 0.8, goal[1] + (S.result === 'caught' ? 2.6 : -1), goal[2] * 0.75], d = [goal[0], goal[1] + (S.result === 'caught' ? 0.52 : 0), goal[2]], v = 1 - k;
    const at = [0, 1, 2].map((j) => v * v * v * a[j] + 3 * v * v * k * b[j] + 3 * v * k * k * c[j] + k * k * k * d[j]), land = S.result === 'caught' ? ease((u - 0.72) / 0.28) : 0, dx = 3 * v * v * (b[0] - a[0]) + 6 * v * k * (c[0] - b[0]) + 3 * k * k * (d[0] - c[0]), dy = 3 * v * v * (b[1] - a[1]) + 6 * v * k * (c[1] - b[1]) + 3 * k * k * (d[1] - c[1]);
    const drift = S.result === 'late' ? Math.max(0, t - FLIGHT * 0.8) : 0;
    return { at, lean: lerp(-Math.atan2(dx, Math.max(dy, 0.4)), 0, land) + Math.sin(t * 7) * wobble * (1 - land) * Math.min(1, t) - drift * 0.5, roll: t * 0.5 + Math.sin(t * 5) * wobble, size: lerp(1, S.result === 'caught' ? 0.34 : 0.6, ease(k)) };
  }
  function cameraOf(S, f) {
    const t = S.t, still = { eye: [Math.sin(t * 0.13) * 0.5 + S.look * 1.6, 3.1 + Math.sin(t * 0.17) * 0.1, 12.6], at: [0, 2.75, 0] };
    if (S.phase !== 'fly' || S.result === 'stuck') return still;
    if (S.result === 'burst') return { eye: [0, 3.6, 12.6], at: [0, 3.7, 0] };
    const rise = { eye: [f.at[0] * 0.5, Math.max(3.3, f.at[1] * 0.72 + 1.6), lerp(12.6, 9.5, ease(S.clock / 3))], at: [f.at[0] * 0.8, Math.max(3.15, f.at[1] + 1.2), f.at[2] * 0.6] }; if (S.result === 'late') return rise;
    const near = { eye: [S.meet[0] + 1.9, S.meet[1] + 1.35, S.meet[2] + 5.2], at: [S.meet[0] - 0.55, S.meet[1] + 0.95, S.meet[2]] }, u = ease((S.clock - 2.4) / 2.8), mix = (a, b) => a.map((v, k) => lerp(v, b[k], u)); return { eye: mix(rise.eye, near.eye), at: mix(rise.at, near.at) };
  }
  const SMOKE = [0.62, 0.60, 0.68], FLAME = [3.4, 1.5, 0.35], CORE = [3.6, 3.0, 1.9], SPARK = [3.0, 1.9, 0.6], CONFETTI = ['#ff6b5b', '#ffd166', '#5fb2ff', '#c3aef0', '#74d6a0'].map((c) => light(c, 1.3));
  const va = T && new T.Vector3(), vb = T && new T.Vector3();
  function puffs(S, x, y, z, n, o) { for (let k = 0; k < n; k++) { if (S.air.length > 620) S.air.shift(); const a = S.random() * TAU, v = o.speed * (0.4 + 0.6 * S.random()); S.air.push({ x, y, z, vx: Math.cos(a) * v * (o.flat ?? 1), vy: (o.up ?? 0) * (0.5 + 0.5 * S.random()) + (o.flat ? 0 : Math.sin(a * 3) * v * 0.6), vz: Math.sin(a) * v, t: 0, life: o.life * (0.6 + 0.6 * S.random()), size: o.size * (0.6 + 0.7 * S.random()), kind: o.kind, tint: o.tint?.[Math.floor(S.random() * o.tint.length)], g: o.g || 0 }); } }

  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg2; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'WebGL is not available in this browser', W / 2, VIEW / 2, C.bad, 14, 'center'); return; }
    const t = S.t, f = flightOf(S), cam = cameraOf(S, f), shake = S.phase === 'fly' && S.result !== 'stuck' ? Math.exp(-Math.max(0, S.clock - 0.6) * 1.3) * 0.05 : 0;
    s.time.value = t; s.camera.position.set(cam.eye[0] + Math.sin(t * 61) * shake, cam.eye[1] + Math.sin(t * 53) * shake, cam.eye[2]); s.camera.lookAt(...cam.at); s.camera.updateMatrixWorld();
    // the comet
    const day = S.phase === 'fly' && S.result === 'caught' ? DATE : S.sky, p = S.phase === 'fly' && S.result === 'caught' ? S.meet : cometAt(day), project = (q) => { va.set(...q).project(s.camera); return [va.x * WIDE, va.y, va.z]; }, deep = vb.set(...p).applyMatrix4(s.camera.matrixWorldInverse).z * -1;
    const head = project(p), tail = project([p[0] - 6.5, p[1] + 2.9, p[2] - 5.5]), shown = deep > 0.5 ? 1 : 0; s.heavens.uHead.value.set(head[0], head[1], 0.62 * ZOOM / Math.max(deep, 0.6), shown * lerp(0.55, 1.0, ease((day + 2) / 14))); s.heavens.uTail.value.set(tail[0] - head[0], tail[1] - head[1], deep < 9 ? 0.12 + 0.88 * ease((deep - 6) / 3) : 1, 0);
    s.core.visible = deep < 26; s.core.position.set(...p); s.core.scale.setScalar(0.62); s.core.rotation.set(0.3, 0.7, 0.2);
    // a day is one turn of the sun
    const turn = S.turn * TAU, high = Math.sin(turn) * 0.5 + 0.5, dayK = S.phase === 'fly' ? 0.35 : 0.30 + 0.70 * ease(high); s.sun.position.set(Math.cos(turn) * 9, 5.5 + 5 * high, 7 + 2 * Math.sin(turn)); if (S.phase === 'fly') { s.sun.position.set(6, 8 + f.at[1], 8); s.sun.target.position.set(0, f.at[1] * 0.9, f.at[2]); } else s.sun.target.position.set(0, 0.5, 0); s.sun.target.updateMatrixWorld();
    s.sun.intensity = 3.3 * dayK; s.ambient.intensity = 0.55 + 0.5 * dayK; s.lit.material.uniforms.uShine.value = 3.2 * (1 - dayK) + 0.2; s.ice.position.set(...p); s.ice.intensity = 1.3 * ease((day - 4) / 10) * clamp(1 - (day - DATE) / 9, 0, 1);
    // the rocket
    const coat = S.made[PAINT] * 3.7; s.rocket.position.set(f.at[0], f.at[1] + 0.06, f.at[2]); s.rocket.rotation.set(0, 0, f.lean); s.rocket.scale.setScalar(f.size); s.rocket.visible = !(S.phase === 'fly' && S.result === 'burst' && S.clock > 2.3);
    for (const [k, part] of Object.entries(s.parts)) { const made = S.made[k], full = S.done[k], fly = S.phase === 'fly'; part.uniforms.uFill.value = full ? 9 : lerp(part.low, part.top, made); part.uniforms.uPaint.value = coat; part.mesh.visible = full || (made > 0 && (!fly || S.result === 'stuck')); part.mesh.castShadow = full; part.ghost.visible = !full && !(fly && S.clock > 0.1 && S.result !== 'stuck'); part.ghost.material.uniforms.uOn.value = S.work === +k ? 1 : 0; }
    const passed = S.done[TEST], tone = passed ? [0.25, 2.4, 0.9] : S.work === TEST ? [2.4, 1.6, 0.3] : [0.9, 0.12, 0.08]; s.lamp.material.color.setRGB(...tone.map((v) => v * 0.6)); s.lamp.material.uniforms.uShine.value = 1.4;
    s.dots.begin(); const { dots } = s; dots.put(-1.55, 3.95, -0.2, 0.5, tone, 0.35, DOT.glow);
    // the pilot
    const ride = S.phase === 'fly' && S.result !== 'stuck', home = ride && S.result === 'caught' && S.clock > FLIGHT + 0.3, out = ride && S.result === 'burst' && S.clock > 2.3; s.who.visible = !ride || home || out; s.flag.visible = home; s.who.scale.setScalar(home ? 0.62 : 1.55); s.tool.visible = S.phase === 'build' && S.work != null;
    if (home) { const q = S.clock - FLIGHT - 0.3; s.who.position.set(p[0] - 0.42, p[1] + 0.44 + Math.abs(Math.sin(q * 5)) * 0.12 * Math.exp(-q * 0.3), p[2] + 0.35); s.who.rotation.set(0, 0.35, 0); s.arms[0].rotation.set(0, 0, 2.5 + Math.sin(q * 9) * 0.4); s.arms[1].rotation.set(0, 0, -2.5 - Math.sin(q * 9) * 0.4); s.flag.position.set(p[0] - 0.66, p[1] + 0.26, p[2] + 0.2); s.flag.scale.setScalar(0.8 * ease(q * 2.5)); s.flag.rotation.set(0, Math.sin(t * 3) * 0.2, 0.12); }
    else if (out) { const q = S.clock - 2.3; s.who.position.set(1.2 + Math.sin(q * 1.6) * 0.5, Math.max(0.02, 5.4 - q * 1.6), 1.4); s.who.rotation.set(0, 0, Math.sin(q * 1.6) * 0.25); s.arms.forEach((a, k) => a.rotation.set(0, 0, k ? -2.7 : 2.7)); }
    else { const hop = S.work != null ? Math.abs(Math.sin(t * 7)) * 0.05 : 0; s.who.position.set(S.who.x, 0.05 + hop - 0.02 * S.who.x * S.who.x, S.who.z); s.who.rotation.set(0, S.who.turn, 0); if (S.work != null) { s.arms[0].rotation.set(-1.7 + Math.sin(t * 14) * 0.7, 0, 0.15); s.arms[1].rotation.set(-0.7, 0, -0.2); } else { const up = S.phase === 'fly' ? 1 : 0; s.arms[0].rotation.set(0, 0, 0.35 + up * 0.5); s.arms[1].rotation.set(0, 0, -0.35 - up * 0.5); } }
    if (S.work === TEST && S.phase === 'build' && S.done[ENGINE]) { const k = 0.5 + 0.5 * Math.sin(t * 40); dots.put(0, 0.22, 0, 0.5, FLAME, 0.5 + 0.3 * k, DOT.glow); dots.put(0, 0.15, 0, 0.2, CORE, 0.9, DOT.glow); }
    // fire and smoke
    const burn = ride && s.rocket.visible && (S.result !== 'late' || S.clock < FLIGHT) && (S.result !== 'caught' || S.clock < FLIGHT);
    s.fire.intensity = 0;
    if (burn) { const sin = Math.sin(f.lean), cos = Math.cos(f.lean); for (let k = 0; k < 13; k++) { const d = (0.02 + k * 0.105) * f.size, r = (0.34 - k * 0.018) * f.size * (0.9 + 0.2 * U.noise1(t * 22 + k, 3)); dots.put(f.at[0] + sin * d, f.at[1] + 0.28 * f.size - cos * d, f.at[2], r, k < 4 ? CORE : FLAME, 0.75 - k * 0.045, DOT.glow); } dots.put(f.at[0], f.at[1], f.at[2] + 0.1, 1.7 * f.size, FLAME, 0.22, DOT.glow); s.fire.position.set(f.at[0], f.at[1] - 0.2, f.at[2] + 0.9); s.fire.intensity = 34 * f.size * (0.8 + 0.3 * U.noise1(t * 18, 7)); }
    if (home) { s.fire.position.set(p[0] - 0.2, p[1] + 1.1, p[2] + 1.6); s.fire.intensity = 9; } s.brolly.visible = out;
    for (const a of S.air) { const u = a.t / a.life; if (a.kind === 'smoke') { const warm = Math.exp(-a.t * 5) * 1.6, near = clamp(1.4 - Math.hypot(a.x - f.at[0], a.y - f.at[1]) * 0.3, 0, 1) * (burn ? 0.7 : 0); dots.put(a.x, a.y, a.z, a.size * (0.45 + 1.5 * Math.sqrt(u)), SMOKE.map((v, k) => v * (0.32 + 0.5 * dayK) + [1.9, 0.75, 0.18][k] * (warm + near * 0.4)), (1 - u) * 0.62 * Math.min(1, a.t * 9), DOT.puff, { solid: 1, turn: a.life * 9 + a.t * 0.4 }); } else if (a.kind === 'spark') dots.put(a.x, a.y, a.z, 0.035, SPARK, 1 - u, DOT.disc); else dots.put(a.x, a.y, a.z, a.size, a.tint, clamp((1 - u) * 3, 0, 1), DOT.square, { solid: 1, turn: a.t * 7 + a.life * 9, tall: Math.abs(Math.sin(a.t * 9 + a.life * 20)) * 0.6 + 0.2 }); }
    if (deep < 12) for (let k = 0; k < 40; k++) { const u = (U.hash(k, 3) + t * 0.22) % 1, a = U.hash(k, 4) * TAU; dots.put(p[0] - u * 5 + Math.cos(a) * (0.6 + u), p[1] + u * 2.2 + Math.sin(a) * (0.5 + u * 0.7), p[2] - u * 3, 0.022, [0.8, 1.5, 1.8], (1 - u) * 0.8, DOT.disc); }
    dots.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.55, expose: 1.02, time: t });
  }

  // ---------------------------------------------------------------- words and panel
  const box = (ctx, b, fill, edge) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); if (edge) { ctx.lineWidth = 1.5; ctx.strokeStyle = edge; ctx.stroke(); ctx.lineWidth = 1; } };
  const inBox = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  const CARDS = PARTS.map((_, k) => ({ x: k < 4 ? 72 + k * 140 : [72, 212, 352, 492][k - 4], y: VIEW + (k < 4 ? 8 : 62), w: 136, h: 50 }));
  const MODES = [{ k: 'date', x: 12, y: VIEW + 122, w: 124, h: 40, label: 'Fix the date' }, { k: 'list', x: 140, y: VIEW + 122, w: 124, h: 40, label: 'Fix the list' }], GO = { x: 492, y: VIEW + 122, w: 136, h: 40 };
  const kindOf = (S, k) => (S.every ? 0 : PARTS[k].kind), needed = (S) => ALL.filter((k) => S.mode === 'list' || kindOf(S, k) === 0), ready = (S) => needed(S).every((k) => S.done[k]);
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    CARDS.forEach((b, k) => {
      const { name, plan } = PARTS[k], kind = kindOf(S, k), on = S.work === k, done = S.done[k], spent = S.spent[k], over = spent > plan, left = S.phase !== 'build' && !done, wide = b.w - 20, unit = wide / (plan * HIGH);
      ctx.globalAlpha = left ? 0.45 : 1; box(ctx, b, on ? '#2b2f33' : S.hover === k && !done ? '#232629' : C.bg2, on ? C.ink : null);
      U.circle(ctx, b.x + 14, b.y + 16, 4.5, TINTS[kind]); U.text(ctx, name, b.x + 23, b.y + 21, done ? C.good : C.ink, 15);
      U.text(ctx, left ? 'out' : over ? `+${(spent - plan).toFixed(1)}` : done ? 'on time' : spent ? spent.toFixed(1) : `${plan} day${plan > 1 ? 's' : ''}`, b.x + b.w - 10, b.y + 21, left ? C.mute : over ? C.bad : done ? C.good : C.mute, 12, 'right');
      ctx.fillStyle = C.line; ctx.fillRect(b.x + 10, b.y + 34, plan * unit, 6); ctx.fillStyle = done ? C.good : C.info; ctx.fillRect(b.x + 10, b.y + 34, Math.min(spent, plan) * unit, 6); if (over) { ctx.fillStyle = C.bad; ctx.fillRect(b.x + 10 + plan * unit, b.y + 34, (spent - plan) * unit, 6); } ctx.fillStyle = C.mute; ctx.fillRect(b.x + 9 + plan * unit, b.y + 31, 2, 12); ctx.globalAlpha = 1;
    });
    U.text(ctx, 'Must', 12, VIEW + 38, TINTS[0], 14.5); if (S.every) U.text(ctx, 'Must', 12, VIEW + 92, TINTS[0], 14.5); else { U.text(ctx, 'Should', 12, VIEW + 84, TINTS[1], 14.5); U.text(ctx, 'Could', 12, VIEW + 103, TINTS[2], 14.5); }
    for (const m of MODES) { const on = S.mode === m.k; box(ctx, m, on ? C.ink : C.bg2, on ? null : C.line); U.text(ctx, m.label, m.x + m.w / 2, m.y + 25, on ? C.bg : C.ink, 14.5, 'center'); }
    // every launch so far, on the day it happened
    const shown = S.log.slice(-6); if (!shown.length) U.text(ctx, 'Your launches', 376, VIEW + 147, C.mute, 13.5, 'center');
    shown.forEach((r, k) => { const x = 314 + k * 29, won = r.result === 'caught'; U.circle(ctx, x, VIEW + 134, 9, won ? C.good : C.bg2, won ? null : C.bad); ctx.lineWidth = 2; ctx.strokeStyle = won ? C.bg : C.bad; ctx.beginPath(); if (won) { ctx.moveTo(x - 4, VIEW + 134); ctx.lineTo(x - 1, VIEW + 137.5); ctx.lineTo(x + 4.5, VIEW + 130.5); } else { ctx.moveTo(x - 3.5, VIEW + 130.5); ctx.lineTo(x + 3.5, VIEW + 137.5); ctx.moveTo(x + 3.5, VIEW + 130.5); ctx.lineTo(x - 3.5, VIEW + 137.5); } ctx.stroke(); ctx.lineWidth = 1; U.text(ctx, String(Math.round(r.day)), x, VIEW + 159, C.mute, 12.5, 'center'); }); if (shown.length) U.text(ctx, 'day', 284, VIEW + 159, C.mute, 12.5, 'center');
    const end = S.phase === 'fly' && S.clock > 1.5, can = end || (S.phase === 'build' && S.mode === 'date' && ready(S)); box(ctx, GO, can ? C.good : C.bg2, can ? null : C.line); U.text(ctx, end ? 'Plan again' : 'Launch now', GO.x + GO.w / 2, GO.y + 25, can ? C.bg : C.mute, 15, 'center');
  }
  const WORDS = {
    caught: (S) => { const n = ALL.filter((k) => !S.done[k]).length; return n ? `Caught it, with ${n} part${n > 1 ? 's' : ''} left behind` : 'Caught it, with everything on board'; },
    late: (S) => { const n = Math.round(S.day - DATE); return `Everything is on board. The comet left ${n} day${n === 1 ? '' : 's'} ago`; },
    stuck: (S) => { const n = needed(S).filter((k) => !S.done[k] && k !== TEST).map((k) => PARTS[k].name.toLowerCase()); return S.every && !MUSTS.some((k) => !S.done[k]) ? `No ${n[0]}, and somebody called it a must` : `No ${n.slice(0, 2).join(' and no ')}. The comet goes by`; },
    burst: () => 'Nobody tested it',
  };
  function overlay(ctx, S) {
    const shown = Math.min(S.day, 99), late = S.day > DATE + 0.05;
    const w = pill(ctx, 12, 12, `Day ${Math.floor(shown + 0.01)}`, { size: 17, ink: late ? C.bad : C.ink });
    for (let k = 0; k < DATE; k++) { const x = 28 + w + k * 15, u = clamp(S.day - k, 0, 1); ctx.fillStyle = C.bg + 'b0'; ctx.beginPath(); ctx.roundRect(x, 21, 12, 13, 3); ctx.fill(); if (u > 0) { ctx.fillStyle = late ? C.bad : C.yellow; ctx.beginPath(); ctx.roundRect(x, 21 + 13 * (1 - u), 12, 13 * u, 3); ctx.fill(); } }
    if (S.phase === 'build') { if (late) pill(ctx, 34 + w + DATE * 15, 13, 'The comet has gone', { size: 14, ink: C.bad }); if (S.mine && S.work == null) pill(ctx, W / 2, VIEW - 106, S.day ? 'What next?' : 'Pick the first part to build', { align: 'center', size: 17, ink: C.yellow }); }
    if (S.phase === 'fly' && S.clock > (S.result === 'caught' ? FLIGHT : S.result === 'stuck' ? 0.4 : S.result === 'burst' ? 2.4 : 2.6)) pill(ctx, W / 2, 56, WORDS[S.result](S), { align: 'center', size: 18, ink: S.result === 'caught' ? C.good : C.bad, fill: C.bg + 'e6' });
    if (S.toot > 0) { const s = stage, k = 1 - S.toot; if (s) { const f = flightOf(S); va.set(f.at[0] + 1.2 * f.size, f.at[1] + 2 * f.size, f.at[2]).project(s.camera); ctx.globalAlpha = S.toot; pill(ctx, (va.x * 0.5 + 0.5) * W + 14, (0.5 - va.y * 0.5) * VIEW - 20 - k * 20, 'Toot!', { size: 16, ink: C.bg, fill: C.yellow }); ctx.globalAlpha = 1; } }
    if (!S.mine && S.hand) { const { x, y, down } = S.hand; ctx.save(); ctx.translate(x, y); if (down) { ctx.strokeStyle = C.ink + '90'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke(); } ctx.fillStyle = C.ink; ctx.strokeStyle = C.bg; ctx.lineWidth = 1.5; ctx.beginPath(); for (const [a, b] of [[0, 0], [0, 20], [5, 15.5], [8.5, 23], [12, 21.5], [8.6, 14.2], [15, 14]]) ctx.lineTo(a, b); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.lineWidth = 1; }
  }

  // ---------------------------------------------------------------- running it
  function plan(S, mode = S.mode) { S.run++; const real = roll(U.rng(100 + S.run * 17 + S.seed)); Object.assign(S, { mode, real, spent: ALL.map(() => 0), made: ALL.map(() => 0), done: ALL.map(() => false), day: 0, sky: 0, turn: 0.15, work: mode === 'list' ? 0 : null, phase: 'build', clock: 0, result: null, air: [], toot: 0, wait: 0, step: 0, meet: cometAt(DATE) }); }
  function launch(S) {
    const flies = [ENGINE, TANK, CABIN].every((k) => S.done[k]); S.result = S.day > DATE + 0.2 ? 'late' : !flies || !needed(S).filter((k) => k !== TEST).every((k) => S.done[k]) ? 'stuck' : !S.done[TEST] ? 'burst' : 'caught';
    S.phase = 'fly'; S.clock = 0; S.work = null; S.log.push({ result: S.result, day: S.day, mode: S.mode });
  }
  // Autoplay: the wrong order first, then the musts first, then the fixed list.
  const SHOW = [{ mode: 'date', order: [PAINT, HORN, WINDOW, ENGINE, TANK, CABIN, TEST, FINS] }, { mode: 'date', order: [ENGINE, TANK, CABIN, TEST, FINS, WINDOW, PAINT, HORN] }, { mode: 'list', order: ALL }];
  function autoplay(S, dt) {
    const act = SHOW[S.act % SHOW.length], go = (b) => { S.hand.x = toward(S.hand.x, b.x + b.w * 0.6, 9, dt); S.hand.y = toward(S.hand.y, b.y + b.h * 0.6, 9, dt); }; S.hand.down = false;
    if (S.phase === 'build' && S.mode !== act.mode) { const b = MODES.find((m) => m.k === act.mode); go(b); S.wait += dt; S.hand.down = S.wait > 0.7; if (S.wait > 0.85) plan(S, act.mode); return; }
    if (S.phase === 'build' && S.mode === 'date' && S.work == null) { const next = act.order.find((k) => !S.done[k]); if (next == null) return; go(CARDS[next]); S.wait += dt; S.hand.down = S.wait > 0.45; if (S.wait > 0.6) { S.work = next; S.wait = 0; } }
    if (S.phase === 'fly' && S.clock > (S.result === 'caught' ? FLIGHT + 3.6 : S.result === 'stuck' ? 4.6 : 6.4)) { go(GO); S.wait += dt; S.hand.down = S.wait > 0.5; if (S.wait > 0.65) { S.act++; S.wait = 0; plan(S); } }
  }

  define('fixed-time-variable-scope', {
    h: H, fidelity: 'playable',
    modelNote: `A part takes its planned days times a random factor from 0.9 to 2.4. The middle, 1.65, is close to what a 1994 study of students measured for their theses: 34 days predicted, 56 needed. Real parts depend on one another and on who builds them, and these do not. By this model, building the four musts first makes the date ${times(CHANCE.musts)} times, and the whole list ${times(CHANCE.all)}. The first times you get are picked so that the musts fit. The rocket, and a rocket without a test always failing, are made up.`,
    play: { controls: 'pick what to build next', tap: 'Tap' },
    hint: 'Tap a part to build it. The gray mark on its bar is the plan, and pink is the time past it. You can change to another part at any moment, but half a part flies nowhere. On day 14 the comet is overhead and the rocket leaves with what is finished. Then fix the list instead, and see on what day it is complete. Keys: 1 to 8 pick a part, Space launches, D and L fix the date or the list.',
    params: [{ k: 'every', label: 'Call everything a must', type: 'bool', v: false, reset: true }],
    init(P) {
      const S = { t: 0, seed: 0, run: 2, act: 0, mode: 'date', every: P.every, log: [], mine: false, hover: null, look: 0, random: U.rng(5), who: { x: 1.5, z: 1.5, turn: -0.6 }, hand: { x: 330, y: VIEW + 100, down: false } };
      plan(S); return S;
    },
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt; const m = I.mouse;
      if (S.mine === I.auto) { const { t, look } = S; Object.assign(S, this.init(P), { t, look, mine: !I.auto, seed: I.auto ? 0 : 437 }); plan(S, 'date'); }
      if (S.mine) {
        I.pinned = true; const at = m.inside ? CARDS.findIndex((b) => inBox(m, b)) : -1; S.hover = at < 0 ? null : at; S.look = toward(S.look, m.inside && m.y < VIEW ? m.x / W * 2 - 1 : 0, 3, dt);
        let pick = m.clicked && at >= 0 ? at : null; for (let k = 0; k < 8; k++) if (I.pressed.has(`Digit${k + 1}`)) pick = k;
        if (pick != null && S.phase === 'build' && S.mode === 'date' && !S.done[pick]) S.work = pick;
        const mode = m.clicked ? MODES.find((b) => inBox(m, b))?.k : I.pressed.has('KeyD') ? 'date' : I.pressed.has('KeyL') ? 'list' : null; if (mode) plan(S, mode);
        else if ((m.clicked && inBox(m, GO)) || I.pressed.has('Space')) { if (S.phase === 'fly' && S.clock > 1.5) plan(S); else if (S.phase === 'build' && S.mode === 'date' && ready(S)) launch(S); }
      } else { S.look = toward(S.look, 0, 2, dt); autoplay(S, dt); }

      if (S.phase === 'build' && S.work != null) {
        const k = S.work, days = Math.min(dt / PACE, S.mode === 'date' ? Math.max(0, DATE - S.day) : 9); S.day += days; S.turn += days; S.spent[k] = Math.min(S.real[k], S.spent[k] + days); S.made[k] = clamp(S.spent[k] / S.real[k], 0, 1);
        const span = SPAN[k] || (k === PAINT ? [0.2, 3.5] : [0.2, 0.3]); if (S.random() < dt * 14) { const a = S.random() * TAU; puffs(S, Math.cos(a) * 0.6, lerp(span[0], span[1], S.made[k]) + 0.06, Math.sin(a) * 0.6, 3, { speed: 1.1, up: 1.2, life: 0.45, size: 1, kind: 'spark', g: 5 }); }
        if (k === TEST && S.done[ENGINE] && S.random() < dt * 16) puffs(S, 0, 0.12, 0, 1, { speed: 1.5, flat: 1, up: 0.3, life: 1.1, size: 0.3, kind: 'smoke' });
        if (S.spent[k] >= S.real[k]) { S.done[k] = true; S.made[k] = 1; S.work = S.mode === 'list' ? ALL.find((j) => !S.done[j]) ?? null : null; if (k === HORN) S.toot = 1; }
        if (S.mode === 'date' ? S.day >= DATE - 1e-6 : S.work == null) launch(S);
      }
      S.sky = S.phase === 'fly' && S.result === 'stuck' ? toward(S.sky, DATE + 7, 0.55, dt) : S.phase === 'fly' ? S.sky + dt * 0.12 : toward(S.sky, S.day, 9, dt); S.toot = Math.max(0, S.toot - dt * 0.8);
      const spot = S.work == null ? [1.55, 1.7, -0.45] : [[1.05, 1.0, -2.3], [1.1, 0.9, -2.3], [1.0, 1.1, -2.4], [-1.0, 1.35, 2.4], [-1.15, 1.0, 2.2], [0.75, 1.25, -2.7], [-0.95, 1.1, 2.3], [1.2, 0.8, -2.2]][S.work]; S.who.x = toward(S.who.x, spot[0], 5, dt); S.who.z = toward(S.who.z, Math.max(spot[1], 1.35 - Math.abs(S.who.x) * 0.5), 5, dt); S.who.turn = toward(S.who.turn, spot[2] * 0.75, 6, dt);

      if (S.phase === 'fly' && S.result !== 'stuck') {
        const f = flightOf(S), on = S.clock < FLIGHT && !(S.result === 'burst' && S.clock > 2.3);
        if (on && S.clock < 1.7) puffs(S, 0, 0.12, 0, 5, { speed: 4.6, flat: 1, up: 0.5, life: 2.6, size: 0.62, kind: 'smoke' }); if (on && S.random() < dt * 60) puffs(S, f.at[0], f.at[1] - 0.5 * f.size, f.at[2], 1, { speed: 0.35, up: -0.7, life: 2.2, size: 0.34 * f.size, kind: 'smoke' });
        if (S.done[HORN] && S.clock > 1.4 && S.clock - dt <= 1.4) S.toot = 1;
        if (S.result === 'burst' && S.clock > 2.3 && S.clock - dt <= 2.3) { puffs(S, f.at[0], f.at[1] + 1.5, 0, 60, { speed: 3.2, life: 1.8, size: 0.7, kind: 'smoke' }); puffs(S, f.at[0], f.at[1] + 1.5, 0, 150, { speed: 5.5, up: 3, life: 3.2, size: 0.07, kind: 'paper', tint: CONFETTI, g: 2.4 }); }
        if (S.result === 'caught' && S.clock > FLIGHT + 0.3 && S.clock - dt <= FLIGHT + 0.3) puffs(S, S.meet[0], S.meet[1] + 1.2, S.meet[2] + 0.3, 110, { speed: 2.2, up: 2.0, life: 3.4, size: 0.03, kind: 'paper', tint: CONFETTI, g: 0.7 });
      }
      for (const a of S.air) { a.t += dt; const drag = Math.exp(-dt * (a.kind === 'smoke' ? 1.9 : 0.9)); a.vx *= drag; a.vz *= drag; a.vy = a.vy * drag - a.g * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; if (a.kind === 'smoke' && a.y < 1) a.y = Math.max(a.y, Math.sqrt(Math.max(0, R * R - a.x * a.x - a.z * a.z)) - R + 0.1); } S.air = S.air.filter((a) => a.t < a.life);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); overlay(ctx, S); panel(ctx, S);
      const end = S.phase === 'fly', over = ALL.reduce((sum, k) => sum + Math.max(0, S.spent[k] - PARTS[k].plan), 0);
      const tight = end && !S.every && (S.result === 'burst' || S.result === 'stuck') && ALL.every((k) => MUSTS.includes(k) || !S.spent[k]);
      const text = tight ? 'Bad luck: even the musts did not fit in 14 days. On a real team, that is the day to make a must smaller.' : end ? { caught: 'The date held and the list gave way. What stayed behind was worth less than the ride.', late: `The plan said 14 days for the whole list, and it took ${Math.round(S.day)}. A list that may not shrink pushes the date.`, stuck: S.every ? 'When everything is a must, nothing can be left behind, so the plan has no way to shrink.' : 'The time went into parts that could have waited. Finish the musts first, then widen.', burst: 'The test was a must too. Cutting it saves days on paper only.' }[S.result]
        : S.mode === 'list' ? 'The list may not change, so only the date can move. Watch the comet.' : S.day === 0 ? 'All eight parts add up to 14 days on paper, and the comet is overhead on day 14. The four musts are 8 of those days.' : over > 0.3 ? `${over.toFixed(1)} days over the plan so far. The date stays, so something on the list has to go.` : 'Nobody knows how long a part really takes until it is done.';
      U.captions = [{ color: end ? (S.result === 'caught' ? C.good : C.bad) : C.yellow, caption: text }];
    },
  });
})();
