// needs: glow, robot
// Wall jumps in a well with walls made of piano keys. Every landing plays its key, a slide plays all of them, and the
// string behind the key swings. A cat sleeps on the piano, with a bell on its collar. The light that follows the robot is
// yellow while the game steers for you and blue while you do. The two small drawings are the same rules, run ahead.
(() => {
  const { U, GL, Glow, Robot, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const { V, soft, ball, pipe, ease, toward, Sound } = Robot;
  const W = U.W, VIEW = 440, H = 580, STEP = 1 / 60, SIZE = 0.95;

  // ---------------------------------------------------------------- the rules. Pixels of a 320 x 180 screen, and seconds
  const HALF = 25, BODY = 4, TOP = 360, BELL = 372; // half the width of the well, half the robot, the last key, the bell
  const RUN = 90, ACCEL = 650, EASE_OFF = 260, JUMP = 105, HOLD = 0.2, GRAVITY = 900, FALL = 160, SLIDE_TIME = 1.2, BUFFER = 0.08, GRACE = 0.1;
  const approach = (v, to, by) => (v < to ? Math.min(v + by, to) : Math.max(v - by, to));
  const newBody = (x = 0, y = 0) => ({ x, y, vx: 0, vy: 0, floor: y <= 0, side: 0, hold: 0, buffer: 0, grace: 0, last: 0, lock: 0, lockWay: 0, slide: SLIDE_TIME, sliding: false });
  const gapTo = (b, side) => HALF - BODY - side * b.x;
  // input = { dir, press, held }. `say` hears what happened: jump, wall, land, miss
  function step(b, input, P, say = () => {}) {
    const dt = STEP; let dir = input.dir;
    if (b.lock > 0) { b.lock -= dt; dir = b.lockWay; }
    const near = [1, -1].map((s) => [gapTo(b, s), s]).sort((p, q) => p[0] - q[0])[0], close = near[0] <= P.reach + 0.01;
    if (close) { b.last = near[1]; b.grace = GRACE; } else b.grace -= dt;
    if (input.press) b.buffer = BUFFER; else if (b.buffer > 0 && (b.buffer -= dt) <= 0 && !b.floor) say('miss', near[0]);
    if (b.buffer > 0) {
      if (b.floor) { b.vy = JUMP; b.hold = HOLD; b.floor = false; b.buffer = 0; b.grace = 0; say('jump'); }
      else if (b.grace > 0) {
        const away = -b.last, gap = gapTo(b, b.last); b.vx = away * P.push; b.vy = JUMP; b.hold = HOLD; b.buffer = 0; b.grace = 0; b.slide = SLIDE_TIME;
        if (input.dir) { b.lock = P.lock; b.lockWay = away; dir = P.lock > 0 ? away : dir; } say('wall', gap);
      }
    }
    const over = Math.abs(b.vx) > RUN && Math.sign(b.vx) === dir; b.vx = approach(b.vx, dir * RUN, (over ? EASE_OFF : ACCEL) * dt * (b.floor ? 1.5 : 1));
    if (b.hold > 0) { b.hold -= dt; if (input.held) b.vy = JUMP; else b.hold = 0; }
    b.sliding = false; let limit = FALL;
    if (!b.floor && b.vy <= 0 && dir && gapTo(b, dir) < 0.01) { b.slide = Math.max(0, b.slide - dt); limit = lerp(FALL, P.slide, b.slide / SLIDE_TIME); b.sliding = limit < FALL - 1; }
    if (!b.floor && b.hold <= 0) b.vy = approach(b.vy, -limit, GRAVITY * (Math.abs(b.vy) < 40 && input.held ? 0.5 : 1) * dt);
    b.x += b.vx * dt; b.y += b.vy * dt; const was = b.side; b.side = 0;
    for (const s of [1, -1]) if (gapTo(b, s) <= 0) { b.x = s * (HALF - BODY); if (b.vx * s > 0) b.vx = 0; b.side = s; if (was !== s) say('touch', s); }
    if (b.y <= 0) { if (!b.floor) say('land'); b.y = 0; b.vy = 0; b.floor = true; b.slide = SLIDE_TIME; } else b.floor = false;
  }
  // One jump, run ahead. same: he keeps holding toward the wall he left. Otherwise he holds away from it.
  function ahead(P, same) {
    const b = newBody(HALF - BODY, 100), path = [[b.x, 0, true]]; b.last = 1;
    for (let k = 0; k < 150; k++) {
      step(b, { dir: same ? 1 : k === 0 ? 1 : -1, press: k === 0, held: true }, P); path.push([b.x, b.y - 100, b.lock > 0]);
      if (k > 2 && b.side) return { path, gain: b.y - 100, back: b.side === 1 };
    }
    return { path, gain: b.y - 100, back: false };
  }

  // ---------------------------------------------------------------- the piano: white keys from C two octaves below the middle
  const ROWS = 36, BACK = -5, FRONT = 1, BLACK_AFTER = [1, 1, 0, 1, 1, 1, 0], SEMI = [0, 2, 4, 5, 7, 9, 11];
  const pitch = (row) => 65.41 * 2 ** (Math.floor(row / 7) + SEMI[row % 7] / 12);
  const rowOf = (y) => clamp(Math.round(y / 10 - 0.1), 0, ROWS - 1);
  function strike(S, side, row, much, quiet) {
    const k = S.keys[side > 0 ? 0 : 1][row]; if (!k) return; k.to = much; k.lit = Math.max(k.lit, much); S.strings.push({ row, t: 0, much }); if (S.strings.length > 12) S.strings.shift();
    const f = pitch(row); if (S.mine && S.sound) Sound.tone(f, { loud: 0.26 * much, long: 2.2 * (200 / f) ** 0.35, pan: side * 0.5, parts: [[1, 1, 1], [2, 0.42, 0.7], [3, 0.2, 0.5], [4.01, 0.12, 0.35], [6.02, 0.05, 0.2]] });
    if (!quiet) { S.notes.push({ x: side * (HALF - 3), y: row * 10 + 8, t: 0, way: -side, kind: S.count++ % 3 }); }
  }

  // ---------------------------------------------------------------- shapes
  const IVORY = light('#f4ecd8'), EBONY = light('#1a1518'), LACQUER = light('#1a0d0e'), WOOD = light('#4f2115'), GOLD = light('#e2a83c'), FELT = light('#a3182a'), WAX = light('#f3e6c8'), FUR = light('#2b2a3a'), FUR2 = light('#4a4860'), PINK = light('#e88a94');
  const shapes = {
    white: () => soft(new Glow.Solid(), [0.25, 0, (FRONT + BACK) / 2], [0.5, 0.95, FRONT - BACK], 0.06, IVORY, { seg: 16, rings: 8 }),
    black: () => soft(new Glow.Solid(), [0.06, 0, (BACK - 1.0) / 2], [0.62, 0.54, -1.0 - BACK], 0.09, EBONY, { seg: 16, rings: 8 }),
    casing() { // one side, eight keys tall
      const s = new Glow.Solid(); soft(s, [0.95, 4, 0.4], [0.86, 8, 1.7], 0.12, WOOD, { seg: 16, rings: 8 }); soft(s, [3.4, 4, 0.2], [4.2, 8, 1.4], 0.05, LACQUER, { seg: 8, rings: 6 });
      for (const x of [1.44, 1.62]) pipe(s, [[x, 0, 0.98], [x, 8, 0.98]], x < 1.5 ? 0.055 : 0.025, GOLD, { n: 8 });
      soft(s, [3.35, 4, 0.92], [3.0, 7.1, 0.12], 0.05, light('#2a1213'), { seg: 8, rings: 6 });
      const curl = (x, y, size, way, turn) => { const p = []; for (let k = 0; k <= 26; k++) { const u = k / 26, a = turn + way * u * 7.2, r = size * (1 - u * 0.86); p.push([x + Math.cos(a) * r, y + Math.sin(a) * r, 1.02]); } pipe(s, p, (u) => 0.055 * (1.1 - u * 0.6), GOLD, { n: 6 }); ball(s, [p[26][0], p[26][1], 1.03], 0.085, GOLD, { seg: 10, rings: 6 }); };
      for (const [y, m] of [[1.45, 1], [6.55, -1]]) { curl(2.75, y, 0.72, m, m * 1.57); curl(3.95, y + m * 0.25, 0.55, -m, -m * 1.57); pipe(s, [[2.3, y - m * 0.7, 1.02], [2.6, y - m * 0.95, 1.02], [3.4, y - m * 0.85, 1.02], [4.4, y - m * 1.0, 1.02]], (u) => 0.05 * (1 - u * 0.5), GOLD, { n: 6 }); }
      // a candle on a bracket
      pipe(s, [[2.55, 2.9, 1.0], [2.55, 2.75, 1.45], [2.55, 3.0, 1.85], [2.55, 3.35, 1.9]], 0.06, GOLD, { n: 8 }); ball(s, [2.55, 2.95, 1.0], [0.2, 0.28, 0.08], GOLD, { seg: 16, rings: 8 }); pipe(s, [[2.55, 3.32, 1.9], [2.55, 3.4, 1.9]], [0.2, 0.34], GOLD, { n: 18 });
      pipe(s, [[2.55, 3.4, 1.9], [2.55, 4.15, 1.9]], [0.17, 0.15], WAX, { n: 14 }); pipe(s, [[2.41, 4.1, 1.95], [2.39, 3.8, 1.97]], 0.045, WAX, { n: 8 }); return s;
    },
    cushion() { const s = new Glow.Solid(); soft(s, [0, -0.62, -1.6], [5.2, 1.24, 6.0], 0.3, FELT, { seg: 32, rings: 12 }); for (const x of [-1.6, 0, 1.6]) for (const z of [0.4, -1.4]) ball(s, [x, -0.02, z], [0.12, 0.05, 0.12], GOLD, { seg: 12, rings: 6 }); pipe(s, [[-2.6, -0.3, 1.36], [2.6, -0.3, 1.36]], 0.07, GOLD, { n: 8 }); soft(s, [0, -3.4, 0.4], [14, 4.4, 1.6], 0.2, WOOD, { seg: 8, rings: 6 }); return s; },
    lid() { const s = new Glow.Solid(); for (const k of [-1, 1]) { soft(s, [k * 4.9, 36.1, -1.6], [4.7, 0.5, 6.2], 0.18, WOOD, { seg: 16, rings: 8 }); pipe(s, [[k * 2.6, 36.3, 1.5], [k * 7.2, 36.3, 1.5]], 0.07, GOLD, { n: 8 }); } return s; },
    catHead() {
      const s = new Glow.Solid(), tone = ([, , z], n) => { const m = 0.5 + 0.5 * n[1]; return FUR.map((v, k) => lerp(v, FUR2[k], m * 0.9)); }; ball(s, [0, 0, 0], [2.5, 2.05, 1.9], FUR, { seg: 40, rings: 24, paint: tone });
      for (const k of [-1, 1]) { ball(s, [k * 1.3, -0.55, 0.7], [1.0, 0.85, 1.0], FUR, { seg: 24, rings: 14, paint: tone }); pipe(s, [[k * 1.35, 1.15, 0], [k * 1.75, 2.0, 0.05], [k * 2.0, 2.95, 0.1]], (u) => 0.85 * (1 - u) + 0.05, FUR2, { n: 16 }); pipe(s, [[k * 1.4, 1.3, 0.45], [k * 1.74, 2.0, 0.42], [k * 1.93, 2.55, 0.3]], (u) => 0.5 * (1 - u) + 0.03, PINK, { n: 12 }); ball(s, [k * 0.42, -0.72, 1.62], [0.52, 0.42, 0.4], light('#d9d2e2'), { seg: 20, rings: 12 }); }
      ball(s, [0, -0.4, 1.95], [0.24, 0.16, 0.16], PINK, { seg: 14, rings: 8 }); return s;
    },
    eye: () => ball(new Glow.Solid(), [0, 0, 0], [0.56, 0.52, 0.2], light('#ffd23c'), { seg: 28, rings: 14, glow: 1.1 }),
    pupil: () => ball(new Glow.Solid(), [0, 0, 0], [0.2, 0.42, 0.1], light('#08060a'), { seg: 18, rings: 12 }),
    lidOf: () => ball(new Glow.Solid(), [0, 0, 0], [0.64, 0.6, 0.27], FUR, { seg: 24, rings: 14 }),
    paw() { const s = new Glow.Solid(); pipe(s, [[0, 6, -1.6], [0, 3, -0.9], [0, 1.0, -0.1], [0, 0.3, 0]], (u) => lerp(1.0, 0.72, u), FUR, { n: 20 }); ball(s, [0, 0.15, 0.1], [0.88, 0.68, 0.85], light('#d9d2e2'), { seg: 24, rings: 14 }); for (const x of [-0.5, 0, 0.5]) ball(s, [x, -0.12, 0.72], [0.28, 0.3, 0.3], light('#d9d2e2'), { seg: 14, rings: 8 }); return s; },
    collar() { const s = new Glow.Solid(), p = []; for (let k = 0; k <= 30; k++) { const a = k / 30 * Math.PI; p.push([Math.cos(a) * 1.85, -Math.sin(a) * 0.55, 0.25 + Math.sin(a) * 1.3]); } pipe(s, p, 0.15, light('#c22334'), { n: 10 }); return s; },
    bell() { const s = new Glow.Solid(); ball(s, [0, -0.5, 0], [0.5, 0.48, 0.5], GOLD, { seg: 28, rings: 16, glow: 0.12 }); pipe(s, [[-0.5, -0.5, 0], [0.5, -0.5, 0]], 0.02, GOLD); soft(s, [0, -0.62, 0.46], [0.6, 0.07, 0.12], 0.03, EBONY, { seg: 10, rings: 6 }); ball(s, [0, -0.78, 0.36], 0.11, EBONY, { seg: 10, rings: 6 }); pipe(s, [[0, -0.05, 0], [0, 0.12, 0]], 0.09, GOLD, { n: 10 }); return s; },
  };
  const BOARD = `uniform vec3 uSpot; uniform float uTime; varying vec3 vAt3;
    void main() {
      vec2 p = vAt3.xy; float grain = noise(vec2(p.x * 7.0 + noise(p * 0.7) * 1.4, p.y * 0.35)) * 0.6 + noise(vec2(p.x * 26.0, p.y * 0.9)) * 0.4;
      vec3 c = mix(vec3(0.20, 0.060, 0.018), vec3(0.62, 0.27, 0.075), grain); c *= 0.75 + 0.25 * smoothstep(0.0, 0.06, abs(fract(p.x * 0.62 + 0.5) - 0.5) - 0.012);
      float row = p.y + 0.1, d = abs(fract(row + 0.5) - 0.5); vec3 wire = vec3(1.0, 0.72, 0.34) * (0.35 + 0.65 * noise(vec2(p.x * 1.3 + floor(row) * 3.1, uTime * 0.1)));
      float shade = smoothstep(0.0, 0.16, abs(fract(row + 0.38) - 0.5) - 0.0); c *= 0.80 + 0.2 * shade; c = mix(c, wire, smoothstep(0.035, 0.012, d) * 0.8);
      float hold = smoothstep(0.24, 0.20, abs(abs(p.x) - 3.05)); c = mix(c, vec3(0.85, 0.47, 0.11) * (0.45 + 0.35 * noise(p * 3.0)), hold);
      float away = length(p - uSpot.xy); c *= 0.16 + 0.95 * exp(-away * away * 0.055); c *= smoothstep(4.6, 1.6, abs(p.x)) * 0.8 + 0.2;
      gl_FragColor = vec4(c, 1.0);
    }`;
  const SKY = `uniform float uTime; varying vec3 vAt3;
    void main() { vec2 p = vAt3.xy - vec2(0.0, 36.0); vec3 c = mix(vec3(0.030, 0.050, 0.13), vec3(0.006, 0.010, 0.040), clamp(p.y / 14.0, 0.0, 1.0));
      vec2 m = p - vec2(-6.6, 8.2); float r = length(m); c += vec3(0.95, 0.93, 0.80) * smoothstep(2.05, 1.98, r) * (0.75 + 0.35 * noise(m * 1.4)); c += vec3(0.22, 0.30, 0.52) * exp(-r * 0.33);
      vec2 g = floor(p * 3.0); float s = step(0.965, hash(g)); c += s * vec3(0.8, 0.9, 1.0) * smoothstep(0.35, 0.0, length(fract(p * 3.0) - 0.5)) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(g + 4.0) * 40.0)); gl_FragColor = vec4(c, 1.0); }`;
  const PLACE = 'varying vec3 vAt3; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt3 = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';

  // ---------------------------------------------------------------- the set
  let stage = null;
  const SEEN = 16; // rows of keys that exist at once
  function open() {
    if (stage || !T) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.5); float g = dot(c, vec3(0.3, 0.6, 0.1)); return max(mix(vec3(g), c, 1.12), 0.0) * (1.0 - dot(q, q) * 0.85); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(50, W / VIEW, 0.5, 60), time = { value: 0 }, spot = { value: V() };
    scene.add(new T.HemisphereLight(0x9fb4ff, 0x7a3a1c, 0.75)); const sun = new T.DirectionalLight(0xffe0b4, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 34 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
    const lamp = new T.PointLight(0xffb060, 0, 9, 1.6), moon = new T.PointLight(0x8fb0ff, 60, 22, 1.6); moon.position.set(-3, 43, 5); scene.add(lamp, moon);
    const flames = [0, 1, 2].map(() => { const q = new T.PointLight(0xff9a3c, 7, 8, 1.7); scene.add(q); return q; });
    const ivory = Glow.clay({ rough: 0.22, grain: 0.05, scale: 3, rim: [0.05, 0.05, 0.08] }), ebony = Glow.clay({ rough: 0.24, grain: 0.05, rim: [0.18, 0.12, 0.1] }), wood = Glow.clay({ rough: 0.36, grain: 0.42, scale: 2.4, rim: [0.1, 0.05, 0.03] }), fur = Glow.clay({ rough: 0.95, grain: 0.5, scale: 9, rim: [0.22, 0.28, 0.6] }), shiny = Glow.clay({ rough: 0.25, metal: 0.25, grain: 0.05, rim: [0.5, 0.3, 0.1] });
    const put = (name, material, to = scene, cast = true) => { const m = new T.Mesh(shapes[name]().build(), material); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; };
    const many = (name, material, n) => { const m = new T.InstancedMesh(shapes[name]().build(), material, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.setColorAt(0, new T.Color(1, 1, 1)); scene.add(m); return m; };
    const whites = many('white', ivory, SEEN * 2), blacks = many('black', ebony, SEEN * 2), casing = shapes.casing().build(), sides = [];
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) { const m = new T.Mesh(casing, wood); m.frustumCulled = false; m.receiveShadow = true; const root = new T.Group(); root.add(m); root.scale.x = s; scene.add(root); sides.push({ root, s, k }); }
    // a mirrored copy has its faces the wrong way round, so it gets a geometry of its own
    const mirror = casing.clone(); { const p = mirror.attributes.position.array, n = mirror.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i]; } for (const { array, itemSize } of Object.values(mirror.attributes)) for (let i = 0; i < array.length; i += itemSize * 3) for (let q = 0; q < itemSize; q++) { const b = i + itemSize + q, c = i + itemSize * 2 + q; [array[b], array[c]] = [array[c], array[b]]; } }
    for (const d of sides) if (d.s < 0) { d.root.scale.x = 1; d.root.children[0].geometry = mirror; }
    const board = new T.Mesh(new T.PlaneGeometry(9, 38), new T.ShaderMaterial({ vertexShader: PLACE, fragmentShader: Glow.NOISE + BOARD, uniforms: { uSpot: spot, uTime: time } })); board.position.set(0, 17, BACK - 0.1); board.frustumCulled = false; scene.add(board);
    const sky = new T.Mesh(new T.PlaneGeometry(60, 34), new T.ShaderMaterial({ vertexShader: PLACE, fragmentShader: Glow.NOISE + SKY, uniforms: { uTime: time } })); sky.position.set(0, 50, -14); sky.frustumCulled = false; scene.add(sky);
    put('cushion', Glow.clay({ rough: 0.9, grain: 0.35, scale: 14, rim: [0.2, 0.05, 0.05] })); put('lid', wood);
    const cat = new T.Group(), head = new T.Group(); cat.add(head); scene.add(cat); put('catHead', fur, head); const eyes = [-1, 1].map((k) => { const e = put('eye', shiny, head, false), p = put('pupil', ebony, head, false), l = put('lidOf', fur, head, false); e.position.set(k * 0.95, 0.35, 1.62); e.rotation.y = k * 0.35; return { k, e, p, l }; });
    put('collar', fur, cat).position.set(0, -1.15, 0.2); const bell = put('bell', shiny, cat); bell.position.set(0, -1.75, 1.45); const paws = [-1, 1].map(() => put('paw', fur));
    const robot = Robot.make({ size: SIZE }); scene.add(robot.group, robot.cape.mesh);
    const lines = Glow.lines(700, W, VIEW), dots = Glow.sprites(260); scene.add(lines, dots);
    return (stage = { view, scene, camera, time, spot, sun, lamp, flames, whites, blacks, sides, cat, head, eyes, bell, paws, robot, lines, dots });
  }
  const project = (x, y, z = 0) => { const q = V(x, y, z).project(stage.camera); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * VIEW]; };

  // ---------------------------------------------------------------- one picture
  const matrix = T && new T.Matrix4(), tint = T && new T.Color(), BLUE = light('#59c8ff', 1.5), YELLOW = light('#ffc62e', 1.9), WARM = light('#ffb054', 2);
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); return; }
    const b = S.body, x = b.x / 10, y = b.y / 10, cy = S.cam; s.time.value = S.t; s.spot.value.set(x * 0.7, y + 1, 0);
    s.camera.position.set(x * 0.16, cy + 0.25, 8.3); s.camera.lookAt(x * 0.10, cy + 0.35, 0); s.sun.position.set(-4, cy + 9, 11); s.sun.target.position.set(0, cy, -1.5); s.sun.target.updateMatrixWorld();
    // keys, pressed at the front end because that is where he lands
    const first = clamp(Math.floor(cy) - SEEN / 2 + 1, 0, ROWS - SEEN); let n = 0, m = 0;
    for (const [i, side] of [[0, 1], [1, -1]]) for (let row = first; row < first + SEEN; row++) {
      const k = S.keys[i][row], a = side * k.down * 0.034, turn = side > 0 ? 0 : Math.PI;
      // the left wall is the right wall turned half way round, so its keys have to be moved back to the same depth
      matrix.makeRotationY(turn + a); const z = side > 0 ? 0 : FRONT + BACK; matrix.setPosition(side * (HALF / 10 + k.down * 0.09), row + 0.5, z);
      s.whites.setMatrixAt(n, matrix); const g = k.lit; s.whites.setColorAt(n, tint.setRGB(0.80 + g * 0.9, 0.78 - g * 0.12, 0.76 - g * 0.56)); n++;
      if (BLACK_AFTER[row % 7]) { matrix.makeRotationY(0); matrix.setPosition(side * (HALF / 10 - 0.02), row + 1.0, 0); s.blacks.setMatrixAt(m, matrix); s.blacks.setColorAt(m, tint.setRGB(1, 1, 1)); m++; }
    }
    s.whites.count = n; s.blacks.count = m; for (const q of [s.whites, s.blacks]) { q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; }
    const block = Math.floor(cy / 8); s.dots.begin(); s.lines.begin();
    s.sides.forEach(({ root, s: side, k }) => { const at = (block + k - 1) * 8 - 4; root.position.set(side * 2.55, at, 0); root.visible = at + 8 <= ROWS + 0.5; if (!root.visible) return; const fx = side * (2.55 + 2.55), fy = at + 4.42, live = 0.86 + 0.14 * Math.sin(S.t * 11 + k * 2 + side) * Math.sin(S.t * 5.3 + k); s.dots.put(fx, fy + 0.05, 2.0, 1.7, WARM, 0.42 * live); s.dots.put(fx, fy, 2.0, 0.13, light('#fff0b8', 3), 1, DOT.disc, { tall: 2.1 * live }); s.dots.put(fx, fy - 0.1, 2.02, 0.1, light('#ff8a2a', 3), 1, DOT.disc, { tall: 1.5 }); });
    s.flames.forEach((q, k) => { const at = (block + k - 1) * 8 - 4 + 4.5; q.position.set((k % 2 ? 1 : -1) * 4.6, at, 2.6); q.intensity = at < ROWS ? 7 + Math.sin(S.t * 12 + k) : 0; });
    // strings
    for (const q of S.strings) { const a = Math.exp(-q.t * 1.9) * q.much, wave = 0.24 * a, list = []; for (let k = 0; k <= 22; k++) { const u = k / 22; list.push([-2.9 + 5.8 * u, q.row - 0.1 + wave * (Math.sin(Math.PI * u) * Math.cos(q.t * 47) + 0.35 * Math.sin(3 * Math.PI * u) * Math.cos(q.t * 101)), BACK + 0.25]); } for (let k = 0; k < 22; k++) s.lines.put(list[k], list[k + 1], 2.6, WARM, Math.min(1, a * 1.3)); }
    // where he has been: yellow while the game steers
    for (let k = 1; k < S.trail.length; k++) { const p = S.trail[k - 1], q = S.trail[k], a = 1 - (S.t - q.t) / 2.2; if (a > 0 && !q.cut) s.lines.put([p.x, p.y, -0.35], [q.x, q.y, -0.35], 11, q.lock ? YELLOW : BLUE, a * 0.16); }
    for (const e of S.bits) { const a = 1 - e.t / e.long; s.dots.put(e.x, e.y, e.z, e.r, e.tint, a, DOT.glow); }
    // the light of the last key
    const hot = S.last; s.lamp.intensity = hot ? 9 * Math.exp(-hot.t * 3) * hot.much : 0; if (hot) { s.lamp.position.set(hot.side * 1.7, hot.row + 0.6, 1.4); s.dots.put(hot.side * 2.35, hot.row + 0.5, 1.0, 1.3, WARM, 0.35 * Math.exp(-hot.t * 4)); }
    if (S.ready && !b.floor) s.dots.put(S.ready * 2.42, y + 0.65, 0.6, 0.9, WARM, 0.22);
    // the cat
    const wake = S.wake, look = [clamp(x / 5, -0.4, 0.4), clamp((y - 39) / 14, -1, 0)]; s.cat.visible = cy > 26; s.cat.position.set(0, 39.6 + 0.05 * Math.sin(S.t * 1.3), -1.2); s.head.rotation.set(0.34 - look[1] * 0.15, look[0] * 0.5, 0.04 * Math.sin(S.t * 0.8));
    for (const { k, e, p, l } of s.eyes) { p.position.set(k * 0.95 + look[0] * 0.4 + k * 0.03, 0.30 + look[1] * 0.14, 1.80); p.scale.x = lerp(0.6, 1.7, S.excite); l.position.set(k * 0.95, lerp(0.42, 1.05, wake), lerp(1.66, 1.35, wake)); l.rotation.y = k * 0.35; e.visible = true; }
    s.bell.rotation.z = S.ring * 0.7 * Math.sin(S.t * 17); s.bell.rotation.x = 0.1;
    s.paws.forEach((q, k) => { const side = k ? 1 : -1, home = [side * 3.5, 36.75, 1.1], u = k ? S.swat : 0; q.visible = cy > 26; q.position.set(lerp(home[0], x + 0.1, u), lerp(home[1], S.swatY, u), lerp(home[2], 0.5, u)); q.rotation.set(0, 0, lerp(side * 0.12, 0.1, u)); });
    if (cy > 26) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { const wy = 38.95 + k * 0.16, z = 0.9; s.lines.put([side * 0.75, wy, z], [side * (3.3 + 0.1 * k), wy + (k - 1) * 0.55 + 0.05 * Math.sin(S.t * 2 + k), z + 0.2], 1.5, light('#cfd8ff', 0.6), 0.7, 0.2); }
    // the robot
    const air = !b.floor, wall = b.sliding || (air && b.side && b.vy < 0); s.robot.group.position.set(x, y + 0.02, 0); s.robot.group.scale.set(SIZE * (1 + S.squash * 0.16), SIZE * (1 - S.squash * 0.2), SIZE * (1 + S.squash * 0.16)); s.robot.turnTo(S.yaw);
    let want; if (S.mood === 'fall') want = Robot.pose({ lean: 0.5, look: [-0.4, 0, 0], hands: [[0.5, 1.05, 0.1 + 0.1 * Math.sin(S.t * 19)], [-0.5, 1.05, 0.1 - 0.1 * Math.sin(S.t * 19)]], feet: [[0.2, 0.25, 0.2], [-0.2, 0.2, -0.1]], toes: [-0.4, -0.4] });
    else if (S.mood === 'ring') want = Robot.pose({ look: [-0.5, 0, 0], hands: [[0.5, 1.3, 0.05], [-0.5, 1.3, 0.05]], feet: [[0.14, -0.02, 0.05], [-0.14, 0.02, -0.08]], toes: [-0.6, -0.6] });
    else if (wall) want = Robot.pose({ lean: -0.05, look: [0.25, 0, 0], hands: [[0.27, 1.02, 0.42], [-0.3, 0.62, 0.42]], feet: [[0.12, 0.26, 0.34], [-0.12, 0.06, 0.3]], toes: [1.2, 1.2] });
    else if (air) want = Robot.Poses.air(clamp(b.vy / 90, -1, 1)); else want = Math.abs(b.vx) > 12 ? Robot.Poses.run(b.x * 0.42) : Robot.Poses.stand(S.t);
    s.robot.set(want, S.lag, { face: S.mood === 'fall' ? 'hurt' : S.mood === 'ring' ? 'happy' : 'open', rate: 26 }); s.robot.dress(S.lag, { wind: [-b.vx * 0.09, -b.vy * 0.06, 0.6], pull: 11 });
    s.lines.end(); s.dots.end(); S.lag = 0;
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.42, expose: 0.98, time: S.t });
  }
  function drawTrail(ctx, S) {
    ctx.save(); ctx.lineCap = 'round'; const b = S.body, end = S.trail.length, at = S.trail.map((q) => (S.t - q.t < 2.2 && Math.hypot(q.x - b.x / 10, q.y - b.y / 10 - 0.6) > 0.95 ? project(q.x, q.y, 0) : null));
    for (const [wide, dark] of [[8, true], [4.5, false]]) for (let k = 1; k < end; k++) { const q = S.trail[k]; if (!at[k - 1] || !at[k]) continue; ctx.globalAlpha = clamp((1 - (S.t - q.t) / 2.2) * 2, 0, 1) * (dark ? 0.35 : 1); ctx.strokeStyle = dark ? '#140a08' : q.lock ? '#ffc62e' : '#59c8ff'; ctx.lineWidth = wide; ctx.beginPath(); ctx.moveTo(...at[k - 1]); ctx.lineTo(...at[k]); ctx.stroke(); }
    ctx.restore();
  }
  // A note drawn by hand, because not every phone has one in its font
  function drawNote(ctx, x, y, r, kind, a) {
    ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(-0.12); ctx.fillStyle = ctx.strokeStyle = '#ffe2a0'; ctx.lineWidth = r * 0.34; ctx.lineCap = 'round'; const head = (px) => { ctx.beginPath(); ctx.ellipse(px, 0, r, r * 0.74, -0.4, 0, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(px + r * 0.86, -r * 0.2); ctx.lineTo(px + r * 0.86, -r * 3.2); ctx.stroke(); };
    head(0); if (kind === 1) { head(r * 2.9); ctx.lineWidth = r * 0.7; ctx.beginPath(); ctx.moveTo(r * 0.86, -r * 3.1); ctx.lineTo(r * 3.76, -r * 3.1); ctx.stroke(); } else if (kind === 2) { ctx.beginPath(); ctx.moveTo(r * 0.86, -r * 3.2); ctx.quadraticCurveTo(r * 1.2, -r * 2.2, r * 2.1, -r * 1.7); ctx.stroke(); } ctx.restore();
  }

  // ---------------------------------------------------------------- the two small drawings
  const CARD = { y: VIEW + 10, h: H - VIEW - 20, w: 308 };
  function card(ctx, x, title, plan, both) {
    const { y, h, w } = CARD, good = plan.gain > 0.5, far = !both && !plan.back, tone = good ? C.good : C.bad; if (far) both = true; ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    const k = 1.62, mid = x + 66, zero = y + 82; ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, 128, h, 12); ctx.clip();
    for (const side of both ? [1, -1] : [1]) { ctx.fillStyle = '#e9e1cc'; const wx = mid + side * HALF * k; ctx.fillRect(side > 0 ? wx : wx - 14, y, 14, h); ctx.fillStyle = C.bg2; for (let q = 0; q < 9; q++) ctx.fillRect(side > 0 ? wx : wx - 14, y + 6 + q * 16.2, 14, 1.6); }
    const at = ([px, py]) => [mid + (px + BODY * Math.sign(px) * Math.min(1, Math.abs(px) / 21)) * k, zero - py * k]; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let q = 1; q < plan.path.length; q++) { ctx.strokeStyle = plan.path[q][2] ? '#ffc62e' : '#59c8ff'; ctx.beginPath(); ctx.moveTo(...at(plan.path[q - 1])); ctx.lineTo(...at(plan.path[q])); ctx.stroke(); }
    const end = at(plan.path.at(-1)); U.circle(ctx, ...at(plan.path[0]), 5, C.mute); U.circle(ctx, ...end, 6, tone); ctx.restore();
    if (far) { U.text(ctx, title[0], x + 142, y + 30, C.ink, 17); U.text(ctx, title[1], x + 142, y + 51, C.mute, 15); U.text(ctx, 'never', x + 142, y + 86, C.yellow, 28); U.text(ctx, 'he flies across', x + 142, y + 107, C.yellow, 15); return; }
    U.text(ctx, title[0], x + 142, y + 30, C.ink, 17); U.text(ctx, title[1], x + 142, y + 51, C.mute, 15); U.text(ctx, `${plan.gain > 0 ? '+' : '−'}${Math.abs(Math.round(plan.gain))} px`, x + 142, y + 86, tone, 28); U.text(ctx, good ? 'higher each jump' : 'lower each jump', x + 142, y + 107, tone, 15);
  }
  function verdict(S) { const one = S.one.back && S.one.gain > 0.5, two = S.two.gain > 0.5; return one ? [C.yellow, 'One wall is already a ladder'] : two ? [C.good, 'It takes two walls to climb'] : [C.bad, 'These walls lead nowhere']; }

  // ---------------------------------------------------------------- the robot plays by itself. He holds toward the wall, as people do
  function bot(S) {
    const b = S.body, B = S.bot; if (b.floor) { B.to ||= 1; B.wait = 0; return { dir: B.to, press: Math.abs(b.x - B.to * (HALF - BODY)) < 26, held: true }; }
    if (B.since < 9) { B.since++; return { dir: B.from, press: false, held: true }; }
    const gap = gapTo(b, B.to), dir = B.to; const early = B.n % 4 === 3 && gap <= S.P.reach && gap > 0.4; let press = false;
    if (gap < 0.01) B.wait++; if (early || (gap < 0.01 && b.vy < 0 && B.wait > (B.n % 5 === 2 ? 26 : 7))) { press = true; B.wait = 0; B.since = 0; B.n++; B.from = B.to; if (b.y > 120 && B.tries > 0) { if (--B.tries === 0) S.note = { text: S.one.gain > 0.5 ? 'one wall: higher every time' : 'one wall: lower every time', tone: S.one.gain > 0.5 ? C.good : C.bad, x: b.x, y: b.y, t: -0.8 }; } else B.to = -B.to; }
    return { dir, press, held: true };
  }
  const newBot = () => ({ to: 1, from: 1, since: 99, wait: 0, n: 0, tries: 3 });
  const burst = (S, x, y, n, tintOf, force) => { for (let k = 0; k < n; k++) { const a = S.random() * 6.28, v = force * (0.3 + 0.7 * S.random()); S.bits.push({ x, y, z: 0.4 + S.random() * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, long: 0.5 + S.random() * 0.5, r: 0.05 + 0.07 * S.random(), tint: tintOf }); } };

  define('wall-jumps', {
    h: H, fidelity: 'playable',
    hint: 'Steer toward a wall and jump off it, up to the bell. With the mouse or a finger, the side you press is the side he steers to, and the press is the jump. Try to climb a single wall while you hold toward it. Then take the steering lock away and try again.',
    modelNote: 'Speeds, gravity, reach, lock and slide start with the numbers of Celeste, in pixels of its 320 × 180 screen. The forgiven time after leaving a wall, 0.1 s, is a choice made here. The keys are tuned like the white keys of a piano. The well, the cat and the bell are made up.',
    params: [
      { k: 'reach', label: 'Reach: how far from the wall still counts', min: 0, max: 8, step: 1, v: 2, unit: ' px' },
      { k: 'push', label: 'Sideways push', min: 40, max: 200, step: 5, v: 130, unit: ' px/s' },
      { k: 'lock', label: 'Steering lock after the jump', min: 0, max: 0.4, step: 0.02, v: 0.16, unit: ' s' },
      { k: 'slide', label: 'Slide speed at first', min: 20, max: 160, step: 10, v: 20, unit: ' px/s' },
      { k: 'sound', label: 'Sound while you play', type: 'bool', v: true },
    ],
    play: { controls: '← → to steer and Space to jump, or tap a side', tap: 'Tap' },
    init(P) {
      const S = { t: 0, acc: 0, lag: 0, random: U.rng(7), P, body: newBody(-6, 0), bot: newBot(), keys: [0, 1].map(() => Array.from({ length: ROWS }, () => ({ down: 0, to: 0, lit: 0 }))), strings: [], notes: [], trail: [], bits: [], count: 0, cam: 3.0, yaw: 1.2, squash: 0, mood: 'play', wake: 0, excite: 0, ring: 0, swat: 0, swatY: 37, best: 0, bells: 0, last: null, ready: 0, touch: 0, note: null, mine: false, sound: P.sound, row: -1 };
      // begin with a robot on his way up, so that the first picture shows a climb
      S.body = newBody(-(HALF - BODY), 62); S.body.vy = 1; S.bot.to = -1; S.bot.n = 1; for (let k = 0; k < 46; k++) tick(S, bot(S)); S.lag = 0; S.cam = S.body.y / 10 + 1; return S;
    },
    update(S, dt, P, I) {
      S.P = P; S.sound = P.sound; S.t += dt; S.lag += dt; const m = I.mouse, b = S.body, mark = `${P.reach}|${P.push}|${P.lock}|${P.slide}`; if (S.mark !== mark) { S.mark = mark; S.one = ahead(P, true); S.two = ahead(P, false); }
      if (I.auto === S.mine) { S.mine = !I.auto; S.bot = newBot(); S.bot.to = b.x > 0 ? 1 : -1; S.bot.from = S.bot.to; S.bot.tries = 0; S.touch = 0; S.press = false; } if (S.mine && (m.clicked || I.pressed.size)) Sound.wake();
      const k = I.keys, dir = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0); if (dir) S.touch = 0;
      if (S.mine) { if (m.clicked && m.y < VIEW) { S.press = true; S.touch = m.x < W / 2 ? -1 : 1; } if (m.down && m.y < VIEW) S.touch = m.x < W / 2 ? -1 : 1; if (['Space', 'ArrowUp', 'KeyW', 'KeyX'].some((q) => I.pressed.has(q))) S.press = true; }
      const held = k.has('Space') || k.has('ArrowUp') || k.has('KeyW') || k.has('KeyX') || (m.down && S.touch !== 0);
      S.acc = Math.min(S.acc + dt, 0.1); while (S.acc >= STEP - 1e-6) { S.acc -= STEP; tick(S, S.mine ? { dir: dir || S.touch, press: S.press, held: held || S.press } : bot(S)); S.press = false; }
      for (const list of S.keys) for (const q of list) { q.down = toward(q.down, q.to, q.to > q.down ? 40 : 9, dt); q.to = toward(q.to, 0, 7, dt); q.lit *= Math.exp(-dt * 2.4); }
      for (const q of S.strings) q.t += dt; S.strings = S.strings.filter((q) => q.t < 2.2); for (const q of S.notes) q.t += dt; S.notes = S.notes.filter((q) => q.t < 1.3); if (S.last) S.last.t += dt; if (S.note && (S.note.t += dt) > 1.4) S.note = null;
      for (const e of S.bits) { e.t += dt; e.vy -= 5 * dt; e.x += e.vx * dt; e.y += e.vy * dt; } S.bits = S.bits.filter((e) => e.t < e.long); S.squash = toward(S.squash, 0, 10, dt); S.ring *= Math.exp(-dt * 1.3);
      const face = S.mood === 'ring' ? 0 : b.sliding || b.side ? (b.side || b.last) * 1.45 : Math.abs(b.vx) > 8 ? Math.sign(b.vx) * 1.2 : S.yaw; S.yaw = toward(S.yaw, face, 15, dt); const high = clamp((b.y - 250) / 90, 0, 1); S.wake = toward(S.wake, high > 0.1 ? 1 : 0, 4, dt); S.excite = toward(S.excite, high, 5, dt);
      S.cam = toward(S.cam, Math.max(3.0, b.y / 10 + 0.9 + clamp(b.vy / 160, -1, 0.5) * 0.8), S.mood === 'fall' ? 9 : 5.5, dt);
    },
    draw(ctx, S) {
      render(ctx, S); S.one ||= ahead(S.P, true); S.two ||= ahead(S.P, false); if (stage) drawTrail(ctx, S);
      if (stage) for (const n of S.notes) { const [x, y] = project(n.x / 10 + n.way * n.t * 0.7, n.y / 10 + n.t * 1.7, 0.6); drawNote(ctx, x, y, 7.5, n.kind, clamp((1.3 - n.t) * 2, 0, 1)); }
      ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); if (!stage) return;
      const b = S.body, [hx, hy] = project(b.x / 10, b.y / 10 + 0.65, 0.3);
      if (S.input && S.mood === 'play' && !b.floor) { // which way he holds, and whether the game listens
        const { dir } = S.input, off = b.lock > 0; if (dir) { const x = hx + dir * 58, tone = off ? '#8a8f94' : '#ffffff'; ctx.save(); ctx.translate(x, hy); ctx.scale(dir, 1); ctx.globalAlpha = 0.95; ctx.fillStyle = C.bg + 'cc'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.fillStyle = tone; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -8); ctx.lineTo(-5, 8); ctx.closePath(); ctx.fill(); if (off) { ctx.strokeStyle = '#ffc62e'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.moveTo(-10, 10); ctx.lineTo(10, -10); ctx.stroke(); } ctx.restore(); }
      }
      const [tone, text] = verdict(S); pill(ctx, 12, 12, text, { size: 20, color: tone }); if (S.bells) pill(ctx, W - 12, 12, `Bell ×${S.bells}`, { size: 20, align: 'right', ink: '#ffe2a0' });
      if (S.note) { const [x, y] = project(S.note.x / 10, S.note.y / 10 - 0.75, 0.4); ctx.globalAlpha = clamp((1.4 - S.note.t) * 3, 0, 1); pill(ctx, clamp(x, 110, W - 110), clamp(y, 60, VIEW - 46), S.note.text, { align: 'center', size: 19, ink: S.note.tone }); ctx.globalAlpha = 1; }
      card(ctx, 8, ['Back to one wall', 'holding toward it'], S.one, false); card(ctx, 324, ['Across the well', 'holding away'], S.two, true);
      U.captions = [{ color: '#ffc62e', caption: 'yellow: the game holds the direction for you' }, { color: '#59c8ff', caption: 'blue: you steer' }];
    },
  });

  // ---------------------------------------------------------------- one step of the game
  function tick(S, input) {
    const b = S.body, P = S.P; S.input = input;
    if (S.mood === 'ring') { S.clock += STEP; b.y += (BELL - 16 - b.y) * 0.1; b.x *= 0.9; const u = S.clock; S.swat = ease((u - 0.75) / 0.16); S.swatY = lerp(39.5, 36.9, ease((u - 0.8) / 0.14)); if (u > 0.93) { S.mood = 'fall'; b.vy = -230; b.vx = 0; S.squash = 1; if (S.mine && S.sound) Sound.hiss({ loud: 0.5, long: 0.12, low: 200, high: 900 }); } return; }
    if (S.mood === 'fall') {
      S.swat = toward(S.swat, 0, 6, STEP); b.vy = Math.max(-330, b.vy - 500 * STEP); b.y += b.vy * STEP; b.x = 9 * Math.sin(b.y * 0.045); const row = rowOf(b.y); if (row !== S.row) { S.row = row; const side = row % 2 ? 1 : -1; strike(S, side, row, 0.4, row % 3); S.last = { side, row, t: 0, much: 0.4 }; }
      if (b.y <= 0) { Object.assign(b, newBody(b.x, 0)); S.mood = 'play'; S.squash = 1.6; burst(S, b.x / 10, 0.1, 16, light('#ffd27a'), 4); S.bot = newBot(); S.trail = []; if (S.mine && S.sound) Sound.hiss({ loud: 0.4, long: 0.25, low: 90, high: 400 }); } return;
    }
    step(b, input, P, (what, gap) => {
      if (what === 'wall') { const row = rowOf(b.y); strike(S, b.last, row, 1); S.last = { side: b.last, row, t: 0, much: 1 }; S.squash = -0.7; burst(S, b.last * 2.4, b.y / 10 + 0.3, 9, light('#ffd27a', 1.5), 3); if (gap > 0.3) S.note = { text: `${gap.toFixed(0) < 1 ? '<1' : gap.toFixed(0)} px away: counts`, tone: C.good, x: b.x, y: b.y, t: 0 }; }
      if (what === 'touch') { const row = rowOf(b.y); strike(S, gap, row, 0.5, true); S.last = { side: gap, row, t: 0, much: 0.5 }; S.squash = 0.6; S.row = row; }
      if (what === 'miss' && S.mine) S.note = { text: `${Math.round(gap)} px away: too far`, tone: C.bad, x: b.x, y: b.y, t: 0 };
      if (what === 'jump' || what === 'land') S.squash = what === 'land' ? 1 : -0.6;
    });
    if (b.sliding) { const row = rowOf(b.y); if (row !== S.row) { S.row = row; strike(S, b.side || b.last, row, 0.32, true); } if (S.random() < 0.3) S.bits.push({ x: (b.side || b.last) * 2.4, y: b.y / 10 + 0.2, z: 0.5, vx: 0, vy: 1, t: 0, long: 0.4, r: 0.05, tint: light('#fff0d0') }); }
    S.ready = [1, -1].find((s) => gapTo(b, s) <= P.reach + 0.01) || 0;
    const at = { x: b.x / 10, y: b.y / 10 + 0.55, t: S.t, lock: b.lock > 0 }; S.trail.push(at); if (S.trail.length > 130) S.trail.shift(); S.best = Math.max(S.best, b.y);
    if (b.y > BELL - 22 && Math.abs(b.x) < 16) { S.mood = 'ring'; S.clock = 0; S.ring = 1; S.bells++; b.lock = 0; b.side = 0; b.sliding = false; burst(S, 0, 37.3, 26, light('#ffe08a', 1.6), 5); if (S.mine && S.sound) for (const [f, w] of [[1568, 0], [2093, 0.09], [2637, 0.18]]) Sound.tone(f, { loud: 0.2, long: 1.4, wait: w, parts: [[1, 1, 1], [2.76, 0.4, 0.6], [5.4, 0.2, 0.3]] }); }
    if (b.y > BELL + 6) { b.y = BELL + 6; b.vy = Math.min(b.vy, 0); }
  }
})();
