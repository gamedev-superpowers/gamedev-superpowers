// needs: glow, robot
// Ledge grabs on a chest of drawers. Pull a drawer out and its edge is a ledge. The robot wants to light the moon on top,
// and asks every edge the questions a game asks: can the hands reach it, does the body fit below it, does it fit above it.
// A stair of drawers lets him stand, a small step only lets him hang, and drawers that are flush leave nothing to hold.
(() => {
  const { U, GL, Glow, Robot, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const { V, soft, ball, pipe, ease, toward, Poses, pose, mixPose } = Robot;
  const W = U.W, VIEW = 520, H = 626, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the chest. x is how far out, y is up. One unit is about one arm span
  const TALL = [1.5, 1.5, 0.95, 1.5, 0.95], N = TALL.length, FEET = 0.6, GAP = 0.05, LONGEST = 3.1, WIDE = 1.5;
  const EDGE = []; TALL.reduce((y, h) => { EDGE.push({ low: y, top: y + h }); return y + h + GAP; }, FEET); EDGE.push({ low: EDGE[N - 1].top + GAP, top: EDGE[N - 1].top + 0.36 });
  const LID = 0.15, ROOF = EDGE[N].top; // the top of the chest is the last edge, and nobody can move it
  // Sizes of the robot, in the same units
  const BODY = 0.62, STAND = 1.42, ARMS = 1.3, FINGERS = 0.12, JUMP = 0.85, HOP = 1.3, OUT = 0.33, DEEP = 0.12;

  // ---------------------------------------------------------------- the questions. d = how far each drawer is out
  const outOf = (S, k) => (k < 0 ? -9 : k >= N ? LID : S.d[k]);
  function above(S, k) { let most = -9; for (let j = k + 1; j <= N && EDGE[j].low < EDGE[k].top + STAND; j++) most = Math.max(most, outOf(S, j)); return most; }
  const handsFit = (S, k) => k === N || (S.d[k] >= 0.2 && S.d[k] - outOf(S, k + 1) >= FINGERS);
  const standFits = (S, k) => k === N || S.d[k] - Math.max(0, above(S, k)) >= BODY;
  const hangFits = (S, k) => { for (let j = k - 1; j >= 0 && EDGE[j].top > EDGE[k].top - ARMS + 0.03; j--) if (S.d[j] > outOf(S, k) + 0.04) return false; return true; };
  const answer = (S, k) => (!handsFit(S, k) ? 'none' : standFits(S, k) ? 'stand' : hangFits(S, k) ? 'hang' : 'none');
  // The best edge he can go to from where he is, or the reason there is none.
  function choose(S, P) {
    const { k, state } = S.bot, from = state === 'hang' ? EDGE[k].top - ARMS : state === 'floor' ? 0 : EDGE[k].top - DEEP, rise = state === 'hang' ? HOP : JUMP, most = from + rise + ARMS;
    if (state === 'hang' && (standFits(S, k) || !P.stand)) return { j: k, how: 'climb', snap: 0 };
    let why = null;
    for (let j = N; j > k; j--) {
      const snap = Math.max(0, EDGE[j].top - most); if (snap > P.reach) continue;
      if (!handsFit(S, j)) { why = { j, text: S.d[j] < 0.2 ? 'Nothing to grab' : 'No room for hands' }; continue; }
      let clear = true; for (let m = Math.max(0, k + 1); m < j; m++) if (S.d[m] > outOf(S, j) + 0.05) clear = false;
      if (k >= 0 && outOf(S, j) > S.d[k] + 0.1) clear = false;
      if (!clear) { why = { j, text: 'Something is in the way' }; continue; }
      const step = EDGE[j].top - (state === 'hang' ? EDGE[k].top : from) < 1.25, fits = standFits(S, j) || !P.stand;
      if (fits && (step || hangFits(S, j) || !P.hang)) return { j, how: step ? 'step' : 'jump', snap };
      if (hangFits(S, j) || !P.hang) return { j, how: 'jump', snap };
      why = { j, text: 'No room to hang' };
    }
    return why ? { j: -1, why } : { j: -1, why: { j: Math.min(k + 1, N), text: 'Too high' } };
  }

  // ---------------------------------------------------------------- shapes
  const DYE = ['#e4572e', '#f3a712', '#f7d046', '#4fb286', '#3c91c9', '#8a5bb5'].map((c) => light(c)), CREAM = light('#fff3dc'), SIDE = light('#c48f62'), PINE = light('#d9a066'), DARKWOOD = light('#8a5530'), BRASS = light('#e6b450'), SHADE = light('#3a2418');
  const CLOTH = ['#ef6f6c', '#ffd166', '#4fc3a8', '#f7f3e8', '#7c83db', '#ff9f68', '#9bd1e5', '#d86a9a'].map((c) => light(c));
  function drawerShape(k) {
    const s = new Glow.Solid(), h = TALL[k], dye = DYE[k], random = U.rng(40 + k), pale = dye.map((v) => lerp(v, 1, 0.35));
    soft(s, [-0.09, h / 2, 0], [0.18, h, WIDE * 2 - 0.16], 0.05, dye, { seg: 16, rings: 8 }); soft(s, [0.01, h / 2, 0], [0.04, h - 0.34, WIDE * 2 - 0.56], 0.02, pale, { seg: 12, rings: 6 });
    for (const z of [-0.72, 0.72]) { ball(s, [0.13, h / 2, z], 0.13, BRASS, { seg: 16, rings: 10 }); pipe(s, [[0, h / 2, z], [0.1, h / 2, z]], 0.06, BRASS, { n: 10 }); }
    for (const z of [-1, 1]) soft(s, [-1.55, h * 0.42, z * (WIDE - 0.17)], [2.8, h * 0.84, 0.1], 0.03, PINE, { seg: 12, rings: 6 }); soft(s, [-1.55, 0.06, 0], [2.8, 0.1, WIDE * 2 - 0.3], 0.03, PINE, { seg: 8, rings: 4 });
    // what is inside: socks, shirts and a ball or two, a little over the side
    for (let q = 0; q < 26; q++) { const x = -0.42 - random() * 2.2, z = (random() - 0.5) * 2.2, y = h - 0.26 + random() * 0.12; const tone = CLOTH[Math.floor(random() * CLOTH.length)]; if (random() < 0.14) ball(s, [x, y, z], 0.2, tone, { seg: 14, rings: 10 }); else soft(s, [x, y, z], [0.4 + random() * 0.4, 0.22, 0.32 + random() * 0.4], 0.11, tone, { seg: 14, rings: 8, turn: [(random() - 0.5) * 0.5, random() * 3, (random() - 0.5) * 0.5] }); }
    soft(s, [-1.5, h - 0.5, 0], [2.6, 0.4, WIDE * 2 - 0.4], 0.1, CLOTH[k % CLOTH.length], { seg: 12, rings: 6 }); return s;
  }
  // one thing that hangs out of a drawer
  function hanging(s, x, y, z, tone, stripes, long) { for (let q = 0; q < 6; q++) soft(s, [x + 0.03 + 0.03 * Math.sin(q), y - q * long / 6, z], [0.12, long / 6 + 0.05, 0.34 - 0.01 * q], 0.05, q % 2 && stripes ? stripes : tone, { seg: 12, rings: 6 }); ball(s, [x + 0.08, y - long, z + 0.08], [0.09, 0.1, 0.22], tone, { seg: 14, rings: 8 }); }
  const shapes = {
    chest() {
      const s = new Glow.Solid(), top = ROOF; for (const z of [-1, 1]) soft(s, [-1.55, (top + FEET) / 2 - 0.12, z * (WIDE + 0.07)], [3.1, top - FEET + 0.1, 0.16], 0.05, SIDE, { seg: 12, rings: 6 });
      soft(s, [-3.02, (top + FEET) / 2, 0], [0.12, top - FEET, WIDE * 2], 0.03, SHADE, { seg: 8, rings: 4 }); soft(s, [-1.5, top - 0.1, 0], [3.42, 0.22, WIDE * 2 + 0.44], 0.09, PINE, { seg: 24, rings: 10 }); soft(s, [-1.55, FEET - 0.06, 0], [3.2, 0.2, WIDE * 2 + 0.3], 0.06, PINE, { seg: 16, rings: 8 });
      for (const x of [-2.8, -0.2]) for (const z of [-1.3, 1.3]) { pipe(s, [[x, 0.05, z], [x, 0.55, z]], [0.13, 0.2], PINE, { n: 16 }); ball(s, [x, 0.12, z], [0.17, 0.13, 0.17], DARKWOOD, { seg: 14, rings: 8 }); }
      // stickers on the side
      const flat = (x, y, tone, n, r1, r2, spin = 0) => { const p = Array.from({ length: n * 2 }, (_, q) => { const a = q / (n * 2) * TAU + spin, r = q % 2 ? r2 : r1; return [x + Math.sin(a) * r, y + Math.cos(a) * r, WIDE + 0.158]; }); s.middle = [x, y, 0]; for (let q = 0; q < p.length; q++) s.face([[x, y, WIDE + 0.158], p[q], p[(q + 1) % p.length]], tone); s.middle = [0, 0, 0]; };
      flat(-0.75, 6.75, DYE[2], 5, 0.42, 0.2, 0.2); flat(-2.2, 6.2, DYE[0], 5, 0.3, 0.14, -0.3); flat(-1.1, 5.35, DYE[4], 12, 0.36, 0.3); flat(-1.1, 5.35, CREAM, 12, 0.18, 0.16); flat(-2.1, 4.2, DYE[3], 6, 0.42, 0.24, 0.3); flat(-2.1, 4.2, DYE[1], 12, 0.13, 0.13); flat(-0.9, 2.9, DYE[5], 5, 0.38, 0.18, 0.5); flat(-2.3, 1.9, DYE[2], 12, 0.3, 0.26);
      return s;
    },
    moon: () => { const s = new Glow.Solid(), craters = [[0.5, 0.6, 0.62, 0.34], [-0.55, 0.1, 0.8, 0.28], [0.25, -0.5, 0.82, 0.24], [0.9, -0.05, 0.35, 0.26], [-0.2, 0.75, 0.6, 0.18]]; return ball(s, [0, 0, 0], 0.85, CREAM, { seg: 48, rings: 32, glow: 1, paint: (_, n) => { let v = 1; for (const [x, y, z, r] of craters) { const l = Math.hypot(x, y, z), far = Math.hypot(n[0] - x / l, n[1] - y / l, n[2] - z / l); if (far < r) v = Math.min(v, 0.62 + 0.3 * (far / r) ** 3); } return [1.0 * v, 0.9 * v, 0.62 * v]; } }); },
    stand: () => { const s = new Glow.Solid(); pipe(s, [[0, -0.06, 0], [0, 0.1, 0]], [0.62, 0.55], DARKWOOD, { n: 28 }); pipe(s, Array.from({ length: 15 }, (_, k) => { const a = -2.0 + k / 14 * 2.2; return [Math.cos(a) * 0.98, 1.12 + Math.sin(a) * 0.98, 0]; }), 0.07, BRASS, { n: 10 }); soft(s, [0.62, 0.16, 0], [0.3, 0.12, 0.3], 0.05, light('#e4572e'), { seg: 14, rings: 8 }); return s; },
    teddy() {
      const s = new Glow.Solid(), fur = light('#b9783f'), pale = light('#e6bd86'); ball(s, [0, 1.35, 0], [1.25, 1.4, 1.1], fur, { seg: 32, rings: 20 }); ball(s, [0, 1.3, 0.42], [0.85, 1.0, 0.78], pale, { seg: 24, rings: 14 });
      for (const k of [-1, 1]) { ball(s, [k * 0.95, 0.45, 0.95], [0.5, 0.48, 0.85], fur, { seg: 20, rings: 12 }); ball(s, [k * 0.98, 0.5, 1.7], [0.42, 0.46, 0.18], pale, { seg: 20, rings: 12 }); ball(s, [k * 1.2, 1.7, 0.4], [0.36, 0.8, 0.42], fur, { seg: 18, rings: 12, turn: [-0.5, 0, k * 0.5] }); }
      soft(s, [0, 2.62, 0.72], [0.3, 0.2, 0.2], 0.08, DYE[0], { seg: 12, rings: 8 }); for (const k of [-1, 1]) ball(s, [k * 0.38, 2.62, 0.7], [0.34, 0.24, 0.14], DYE[0], { seg: 16, rings: 10 }); return s;
    },
    teddyHead() { const s = new Glow.Solid(), fur = light('#b9783f'), pale = light('#e6bd86'), ink = light('#1c1210'); ball(s, [0, 0.75, 0], [1.05, 0.95, 0.92], fur, { seg: 32, rings: 20 }); ball(s, [0, 0.52, 0.72], [0.48, 0.38, 0.38], pale, { seg: 20, rings: 12 }); ball(s, [0, 0.68, 1.06], [0.15, 0.11, 0.09], ink, { seg: 12, rings: 8 }); for (const k of [-1, 1]) { ball(s, [k * 0.8, 1.5, -0.05], [0.38, 0.38, 0.2], fur, { seg: 20, rings: 12 }); ball(s, [k * 0.8, 1.5, 0.1], [0.23, 0.23, 0.12], pale, { seg: 16, rings: 10 }); ball(s, [k * 0.4, 0.92, 0.82], 0.105, ink, { seg: 12, rings: 8 }); ball(s, [k * 0.4 + 0.03, 0.96, 0.91], 0.03, CREAM, { seg: 8, rings: 6, glow: 0.8 }); } return s; },
    toys() {
      const s = new Glow.Solid(); [[3.9, 0.35, -2.1, 0, 0.3], [4.75, 0.35, -2.3, 4, -0.2], [4.3, 1.05, -2.2, 2, 0.1]].forEach(([x, y, z, k, a]) => soft(s, [x, y, z], [0.7, 0.7, 0.7], 0.08, DYE[k], { seg: 16, rings: 8, turn: [0, a, 0] }));
      ball(s, [7.6, 0.5, 1.9], 0.5, CREAM, { seg: 28, rings: 18, paint: (_, n) => [DYE[0], CREAM, DYE[4], CREAM, DYE[2], CREAM][Math.floor((Math.atan2(n[0], n[1]) / TAU + 0.5) * 5.999)] }); pipe(s, Array.from({ length: 25 }, (_, k) => { const a = k / 24 * TAU; return [2.2 + Math.cos(a) * 3.6, 0.03, 1.1 + Math.sin(a) * 2.3]; }), 0.12, DYE[1], { n: 8, caps: false }); return s;
    },
    rug: () => { const s = new Glow.Solid(); for (const [r, y, tone] of [[1, 0.015, DYE[4]], [0.8, 0.02, CREAM], [0.62, 0.025, DYE[0]], [0.36, 0.03, DYE[2]]]) { const p = Array.from({ length: 40 }, (_, k) => { const a = k / 40 * TAU; return [2.2 + Math.cos(a) * 3.55 * r, y, 1.1 + Math.sin(a) * 2.25 * r]; }); s.middle = [2.2, -3, 1.1]; s.face(p, tone); } s.middle = [0, 0, 0]; return s; },
    frame() { const s = new Glow.Solid(); for (const x of [-1, 0, 1]) soft(s, [x * 1.75, 0, 0], [0.2, 5.0, 0.24], 0.05, CREAM, { seg: 12, rings: 6 }); for (const y of [-2.5, 0, 2.5]) soft(s, [0, y, 0], [3.7, y ? 0.24 : 0.14, 0.26], 0.05, CREAM, { seg: 12, rings: 6 }); soft(s, [0, -2.72, 0.25], [4.3, 0.18, 0.7], 0.06, CREAM, { seg: 12, rings: 6 }); for (const k of [-1, 1]) for (let q = 0; q < 6; q++) pipe(s, Array.from({ length: 9 }, (_, u) => [k * (2.0 + q * 0.17 - (u / 8) ** 0.5 * 0.0 + 0.03 * Math.sin(u + q)), 2.95 - u * 0.86, 0.32 + 0.1 * (q % 2)]), 0.115, light('#c4557a'), { n: 8 }); pipe(s, [[-3.2, 3.0, 0.35], [3.2, 3.0, 0.35]], 0.07, BRASS, { n: 10 }); return s; },
  };
  const PLACE = 'varying vec3 vAt3; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt3 = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  // Wallpaper. When the moon is lit, it throws slow stars over the wall.
  const STAR = 'float star(vec2 p, float r) { float k = abs(fract(atan(p.x, p.y) * 0.795775) - 0.5) * 2.0; return length(p) - r * mix(0.42, 1.0, k * k * 0.6 + k * 0.4); }';
  const WALL = `uniform float uLit, uTime; varying vec3 vAt3; ${STAR}
    void main() {
      vec2 p = vAt3.xy; float stripe = smoothstep(-0.03, 0.03, sin(p.x * 3.1416 * 0.72)); vec3 c = mix(vec3(0.085, 0.135, 0.26), vec3(0.105, 0.165, 0.31), stripe); c *= 0.94 + 0.12 * noise(p * 9.0);
      vec2 g = p * 0.72, i = floor(g), f = fract(g) - 0.5; float d = star(f, 0.17); c = mix(c, vec3(0.26, 0.33, 0.50), smoothstep(0.012, -0.004, d) * step(0.5, fract((i.x + i.y) * 0.5 + 0.25) ) * 0.8);
      if (p.y < 1.1) { float plank = abs(fract(p.x * 0.8) - 0.5); c = vec3(0.30, 0.30, 0.34) * (0.86 + 0.14 * smoothstep(0.0, 0.05, plank)); c *= 1.0 - 0.5 * smoothstep(0.96, 1.02, p.y) * smoothstep(1.1, 1.04, p.y); }
      float shade = 0.42 + 0.30 * exp(-dot(p - vec2(4.8, 7.0), p - vec2(4.8, 7.0)) * 0.035); vec3 night = c * shade;
      vec2 m = p - vec2(-1.3, ${(ROOF + 1.1).toFixed(2)}); float r = length(m), lamp = 2.4 / (1.0 + r * r * 0.060); vec3 warm = mix(c * vec3(1.9, 1.15, 0.7), vec3(0.40, 0.21, 0.13) * (0.75 + 1.6 * c.b), 0.6) * lamp;
      float a = atan(m.y, m.x) + uTime * 0.05, ring = log(max(r, 0.3)) * 2.6; vec2 q = vec2(a * 2.5465, ring), qi = floor(q), qf = fract(q) - 0.5; float t = star(qf + (vec2(hash(mod(qi, 16.0)), hash(mod(qi, 16.0) + 7.0)) - 0.5) * 0.4, 0.17 + 0.1 * hash(mod(qi, 16.0) + 3.0)); warm += vec3(1.0, 0.72, 0.30) * smoothstep(0.03, -0.03, t) * lamp * 0.42 * smoothstep(1.2, 2.4, r);
      gl_FragColor = vec4(mix(night, warm, uLit), 1.0);
    }`;
  const NIGHT = `uniform float uTime; varying vec3 vAt3; void main() { vec2 p = vAt3.xy - vec2(5.6, 6.7); vec3 c = mix(vec3(0.10, 0.17, 0.38), vec3(0.020, 0.040, 0.13), clamp(p.y * 0.2 + 0.5, 0.0, 1.0)); vec2 g = floor(vAt3.xy * 4.0); c += step(0.95, hash(g)) * smoothstep(0.4, 0.0, length(fract(vAt3.xy * 4.0) - 0.5)) * (0.6 + 0.4 * sin(uTime * 2.0 + hash(g + 3.0) * 30.0)); float hill = p.y + 1.5 - 0.5 * noise(vec2(p.x * 1.1, 1.0)); c = mix(vec3(0.012, 0.022, 0.05), c, smoothstep(0.0, 0.05, hill)); vec2 w = floor(p * vec2(6.0, 7.0)); c += vec3(0.9, 0.5, 0.16) * step(hill, -0.12) * step(0.90, hash(w + 11.0)) * step(0.3, fract(p.x * 6.0)) * step(0.4, fract(p.y * 7.0)); gl_FragColor = vec4(c, 1.0); }`;

  // ---------------------------------------------------------------- the room
  let stage = null;
  const EYE = [6.9, 5.5, 15.2], AIM = [1.98, 4.32, 0], ROBOT_Z = 0.92;
  function open() {
    if (stage || !T) return stage;
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.45, 0.5); float g = dot(c, vec3(0.3, 0.6, 0.1)); return max(mix(vec3(g), c, 1.10), 0.0) * (1.0 - dot(q, q) * 0.7); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(33.5, W / VIEW, 1, 60), time = { value: 0 }, lit = { value: 0 }; camera.position.set(...EYE); camera.lookAt(...AIM); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    const sky = new T.HemisphereLight(0x8fa8ff, 0x54403a, 1.15), key = new T.DirectionalLight(0xb9ccff, 2.4), front = new T.DirectionalLight(0xffc9a0, 0.6); key.position.set(9, 14, 9); key.target.position.set(0, 4, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 40 }); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.03; front.position.set(-3, 5, 12);
    const lamp = new T.PointLight(0xffc873, 0, 26, 1.3); lamp.position.set(-0.9, ROOF + 1.7, 1.6); scene.add(sky, key, key.target, front, lamp);
    const paint = Glow.clay({ rough: 0.5, grain: 0.10, scale: 5, rim: [0.08, 0.1, 0.2] }), fluff = Glow.clay({ rough: 0.95, grain: 0.35, scale: 12, rim: [0.14, 0.14, 0.24] }), glowing = Glow.clay({ rough: 0.8, grain: 0.12, scale: 4, rim: [0.1, 0.1, 0.2] });
    const add = (shape, material, to = scene, cast = true) => { const m = new T.Mesh(shape.build(), material); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; to.add(m); return m; };
    add(shapes.chest(), paint); add(shapes.toys(), paint); add(shapes.rug(), fluff, scene, false); const drawers = TALL.map((_, k) => { const s = drawerShape(k); if (k === 1) hanging(s, -0.02, TALL[k] - 0.05, -0.2, CLOTH[0], CLOTH[3], 0.85); if (k === 4) hanging(s, -0.02, TALL[k] - 0.05, 0.25, CLOTH[2], CLOTH[1], 0.55); const m = add(s, paint); m.position.set(0, EDGE[k].low, 0); return m; });
    const moon = add(shapes.moon(), glowing, scene, false); moon.position.set(-1.3, ROOF + 1.12, 0); add(shapes.stand(), paint).position.set(-1.3, ROOF + 0.04, 0);
    const teddy = new T.Group(); teddy.position.set(6.1, 0, -1.9); teddy.rotation.y = -0.5; scene.add(teddy); add(shapes.teddy(), fluff, teddy); const face = add(shapes.teddyHead(), fluff, teddy); face.position.set(0, 2.55, 0.05);
    const frame = add(shapes.frame(), paint); frame.position.set(5.6, 6.7, -3.35);
    const plane = (w, h, code, at) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ vertexShader: PLACE, fragmentShader: Glow.NOISE + code, uniforms: { uTime: time, uLit: lit } })); m.position.set(...at); m.frustumCulled = false; scene.add(m); return m; }; plane(40, 22, WALL, [0, 9, -3.6]); plane(3.6, 5.0, NIGHT, [5.6, 6.7, -3.5]);
    const ground = new T.Mesh(new T.PlaneGeometry(44, 26).rotateX(-Math.PI / 2), Glow.clay({ rough: 0.55, grain: 0.25, scale: 1.4, color: 'float plank = floor(vSpot.z * 1.1); float seam = smoothstep(0.0, 0.05, abs(fract(vSpot.z * 1.1) - 0.0)); diffuseColor.rgb = vec3(0.34, 0.17, 0.085) * (0.8 + 0.35 * fract(sin(plank * 12.9) * 437.5)) * (0.55 + 0.45 * seam);' })); { const n = ground.geometry.attributes.position.count; ground.geometry.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1)); ground.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); } ground.position.set(0, 0, 6); ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);
    const robot = Robot.make({ size: 1 }); scene.add(robot.group, robot.cape.mesh); const dots = Glow.sprites(320); scene.add(dots);
    return (stage = { view, scene, camera, time, lit, sky, key, lamp, drawers, moon, glowing, face, robot, dots });
  }
  const spot = T && V();
  const project = (x, y, z = ROBOT_Z) => { spot.set(x, y, z).project(stage.camera); return [(spot.x * 0.5 + 0.5) * W, (0.5 - spot.y * 0.5) * VIEW]; };
  // How far out a drawer has to be for its front to lie under the pointer.
  const outAt = (px, k) => { const y = EDGE[k].top - 0.3, a = project(0, y, 0)[0], b = project(LONGEST, y, 0)[0]; let lo = 0, hi = LONGEST; if (px <= a) return 0; if (px >= b) return LONGEST; for (let q = 0; q < 18; q++) { const mid = (lo + hi) / 2; if (project(mid, y, 0)[0] < px) lo = mid; else hi = mid; } return lo; };
  const drawerAt = (S, m) => { for (let k = N - 1; k >= 0; k--) { const x1 = project(S.d[k] + 0.25, EDGE[k].low, 0)[0] + 26, y0 = project(S.d[k], EDGE[k].top + 0.02, 0)[1], y1 = project(S.d[k], EDGE[k].low - 0.05, 0)[1] + (k ? 0 : 60); if (m.y >= y0 && m.y < y1 && m.x < x1 && m.x > project(-0.4, EDGE[k].low, 0)[0] - 10) return k; } return -1; };

  // ---------------------------------------------------------------- the robot
  // state: floor, stand (in drawer k), hang (from edge k), move (a planned path), fall, clip, top, glide
  const feetOn = (k) => EDGE[k].top - (k === N ? 0 : DEEP);
  const spotOn = (S, k) => (k === N ? -0.25 : clamp(Math.max(0, above(S, k)) + BODY / 2 + 0.02, 0, S.d[k] - 0.26));
  const newBot = () => ({ state: 'floor', k: -1, x: 4.2, y: 0, vx: 0, vy: 0, t: 0, wait: 0.5, plan: null, skip: Array(N + 1).fill(0), yaw: 0.6 });
  const say = (S, text, tone, x, y, long = 1.7) => { S.note = { text, tone, x, y, t: 0, long }; };
  function drop(S, P, push = 0.4) { const b = S.bot; if (b.k >= 0) b.skip[b.k] = P.wait; b.state = 'fall'; b.vy = 0; b.vx = push; b.t = 0; b.plan = null; }
  function hangOn(S, k, from) { const b = S.bot; b.state = 'hang'; b.k = k; b.t = 0; b.wait = 0.38; b.snap = from; }
  function think(S, P) {
    const b = S.bot, c = choose(S, P); S.sees = c;
    if (c.j < 0) { b.stuck = (b.stuck || 0) + 1; if (b.stuck % 3 === 1) { const at = Math.min(c.why.j, N); say(S, c.why.text, C.bad, outOf(S, at) + 0.5, EDGE[at].top + 0.1, 1.9); } b.wait = 0.75; return; }
    b.stuck = 0; const { j } = c; b.t = 0;
    if (c.how === 'climb') { b.state = 'climb'; return; }
    if (b.state === 'floor') { const x = outOf(S, j) + OUT + 0.14; let near = x; for (let q = 0; q < j; q++) near = Math.max(near, S.d[q] + 0.4); if (Math.abs(b.x - near) > 0.06) { b.walk = near; return; } }
    if (c.how === 'step') { b.state = 'climb'; b.k = j; b.low = b.y; b.from = b.x; b.step = true; return; }
    const from = b.state === 'hang' ? HOP : JUMP; b.plan = { j, x0: b.x, y0: b.y, snap: c.snap, high: from, hop: b.state === 'hang' }; b.state = 'move';
  }
  function live(S, P, dt) {
    const b = S.bot; b.t += dt; for (let k = 0; k <= N; k++) b.skip[k] = Math.max(0, b.skip[k] - dt); b.look = null;
    if (b.state === 'floor') {
      b.k = -1; b.y = 0; let min = -9; for (let k = 0; k < 1; k++) min = Math.max(min, S.d[k] + 0.34); if (b.x < min) b.x = min;
      if (b.walk !== undefined && b.walk !== null) { const go = b.walk - b.x, by = Math.min(Math.abs(go), 3.4 * dt); b.x += Math.sign(go) * by; b.pace = (b.pace || 0) + by * 4.4; b.dir = Math.sign(go); if (Math.abs(go) < 0.05) { b.walk = null; b.wait = 0.12; } return; }
      if ((b.wait -= dt) <= 0) think(S, P); return;
    }
    if (b.state === 'stand') {
      b.y = toward(b.y, feetOn(b.k), 18, dt); const roof = Math.max(0, above(S, b.k)), room = S.d[b.k] - roof;
      if (b.k < N && room < BODY - 0.16) { if (!P.stand) { b.state = 'clip'; b.t = 0; say(S, 'Inside the drawer above', C.bad, b.x + 0.4, b.y + 1.9); } else { say(S, 'Pushed off', C.yellow, b.x + 0.5, b.y + 1.5, 1.1); drop(S, P, 2.0); } return; }
      b.x = toward(b.x, spotOn(S, b.k), 9, dt); if ((b.wait -= dt) <= 0) think(S, P); return;
    }
    if (b.state === 'clip') { // no room was checked, so he stands inside the next drawer until something gives
      b.x = toward(b.x, S.d[b.k] - 0.34, 20, dt) + 0.03 * Math.sin(b.t * 70); b.y = feetOn(b.k); S.rattle[Math.min(N - 1, b.k + 1)] = 1; if (S.random() < dt * 14) S.bits.push(sock(S, S.d[b.k + 1] ?? 0, EDGE[Math.min(N, b.k + 1)].top)); if (b.t > 1.5) drop(S, P, 2.6); return;
    }
    if (b.state === 'hang') {
      const d = outOf(S, b.k); if (!handsFit(S, b.k)) { say(S, 'No room for hands', C.bad, d + 0.6, EDGE[b.k].top + 0.2, 1.2); drop(S, P, 0.6); return; }
      b.x = toward(b.x, d + OUT, 30, dt); b.y = toward(b.y, EDGE[b.k].top - ARMS, 30, dt); b.inside = !hangFits(S, b.k); if ((b.wait -= dt) <= 0) think(S, P); return;
    }
    if (b.state === 'move') {
      const p = b.plan, x1 = outOf(S, p.j) + OUT, y1 = EDGE[p.j].top - ARMS, time = p.hop ? 0.46 : 0.42, top = p.y0 + p.high, u = b.t / time; if (!handsFit(S, p.j)) { drop(S, P, 0.5); return; }
      if (p.snap > 0) { // jump as high as he can, and let the snap do the rest
        if (u < 1) { b.x = lerp(p.x0, x1, ease(u)); b.y = lerp(p.y0, top, 1 - (1 - u) ** 2); } else { const v = (b.t - time) / 0.09; b.x = x1; b.y = lerp(top, y1, clamp(v, 0, 1)); if (!p.told) { p.told = true; if (p.snap > 0.12) say(S, `Snapped ${p.snap.toFixed(1)} up`, p.snap > 0.4 ? C.bad : C.yellow, x1 + 0.4, y1 + 1.0, 1.2); } if (v >= 1) hangOn(S, p.j, p.snap); }
      } else { const peak = Math.max(y1, p.y0) + 0.22, rise = Math.sqrt(peak - p.y0), fall = Math.sqrt(peak - y1), v = clamp(u, 0, 1) * (rise + fall); b.x = lerp(p.x0, x1, ease(u * 1.15)); b.y = peak - (v - rise) ** 2; if (u >= 1) hangOn(S, p.j, 0); }
      return;
    }
    if (b.state === 'climb') {
      const d = outOf(S, b.k), long = b.step ? 0.5 : 0.62, u = clamp(b.t / long, 0, 1), y0 = b.step ? b.low : EDGE[b.k].top - ARMS, x0 = b.step ? b.from : d + OUT; if (!handsFit(S, b.k)) { b.step = false; drop(S, P, 0.6); return; }
      b.y = lerp(y0, feetOn(b.k), ease(u * 1.35)); b.x = lerp(lerp(x0, d + OUT * (b.step ? 0.6 : 1), ease(u * 2.4)), spotOn(S, b.k), ease((u - 0.42) / 0.58)); if (u < 1) return;
      b.step = false; b.t = 0; if (b.k === N) { b.state = 'top'; b.pace = 0; return; } b.state = 'stand'; b.wait = 0.32; return;
    }
    if (b.state === 'top') {
      if (b.x > -0.62) { const go = 1.9 * dt; b.x -= go; b.pace += go * 4.4; b.t = 0; b.dir = -1; return; }
      if (b.t > 0.22 && !S.lit) { S.lit = true; S.litAt = S.t; S.moons++; const used = S.d.filter((v) => v > 0.2).length; S.used = used; S.best = Math.min(S.best, used); for (let k = 0; k < 40; k++) { const a = S.random() * TAU, v = 1 + 3 * S.random(); S.bits.push({ kind: 'spark', x: -1.3, y: ROOF + 1.1, z: 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, long: 1 + S.random() }); } }
      if (b.t > 2.2) { b.state = 'glide'; b.t = 0; b.x0 = b.x; b.vy = 2.6; b.vx = 0; } return;
    }
    if (b.state === 'glide') { b.vy = Math.max(b.vy - 9 * dt, b.t < 0.5 ? -9 : -3.3); b.vx = toward(b.vx, b.x < 4.1 ? 3.6 : 0, 3, dt); b.x += b.vx * dt; b.y += b.vy * dt; const wall = Math.max(0, ...S.d.filter((_, k) => EDGE[k].low < b.y + 1.4 && EDGE[k].top > b.y)); if (b.y < ROOF - 0.1 && b.x < wall + 0.4) b.x = wall + 0.4; if (b.y <= 0) { b.state = 'floor'; b.y = 0; b.wait = 0.9; S.lit = false; S.laps++; S.land = 1; if (S.auto) shuffle(S); } return; }
    if (b.state === 'fall') {
      const was = b.y; b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.exp(-dt * 2);
      for (let k = N; k >= 0; k--) { const d = outOf(S, k), hands = b.y + ARMS; if (b.skip[k] <= 0 && handsFit(S, k) && (hangFits(S, k) || !P.hang) && Math.abs(b.x - d - OUT) < 0.36 && hands < EDGE[k].top + 0.02 && hands > EDGE[k].top - 0.12 - P.reach && b.vy < 0) { if (b.k === k) { S.again++; say(S, 'Caught the same edge', C.bad, b.x + 0.4, b.y + 1.7, 1.3); } hangOn(S, k, 0); return; } }
      for (let k = N - 1; k >= 0; k--) { const d = S.d[k], top = feetOn(k); if (was >= top && b.y < top && b.x < d + 0.06 && d > 0.25) { if (standFits(S, k) && b.x > above(S, k)) { b.state = 'stand'; b.k = k; b.y = top; b.wait = 0.7; S.land = 1; return; } b.x = d + 0.3; b.vx = 1.2; } }
      const wall = Math.max(0, ...S.d.filter((_, k) => EDGE[k].low < b.y + 1.3 && EDGE[k].top > b.y + 0.05)); if (b.x < wall + 0.3) b.x = wall + 0.3; if (b.y <= 0) { b.y = 0; b.state = 'floor'; b.k = -1; b.wait = 0.8; b.walk = null; S.land = 1; }
    }
  }
  const sock = (S, x, y) => ({ kind: 'sock', x: x + 0.1, y, z: (S.random() - 0.3) * 1.6, vx: 1 + 3 * S.random(), vy: 2 + 3 * S.random(), t: 0, long: 1.6, tone: Math.floor(S.random() * CLOTH.length), a: S.random() * 6 });

  // ---------------------------------------------------------------- the drawers move by themselves until somebody pulls one
  const SETS = [
    { d: [3.0, 2.3, 1.6, 0.95, 0.8] }, // a stair, with one edge that only takes hands
    { d: [2.9, 2.15, 1.5, 1.9, 0.1], fix: { k: 3, d: 0.8 } }, // one drawer sticks out over the way up
    { d: [1.8, 1.55, 1.3, 0.6, 0.1] }, // small steps: he hangs most of the way
    { d: [2.8, 1.6, 1.6, 0.8, 0.1], fix: { k: 1, d: 2.1 } }, // two flush fronts
  ];
  function shuffle(S) { S.set = (S.set + 1) % SETS.length; S.want = [...SETS[S.set].d]; S.fixed = 0; }

  // ---------------------------------------------------------------- one picture
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); return; }
    const b = S.bot, lit = S.glow; s.camera.lookAt(AIM[0], AIM[1] + 0.95 * ease((b.y - 4.4) / 2.4), AIM[2]); s.camera.updateMatrixWorld(); s.time.value = S.t; s.lit.value = lit; s.sky.intensity = lerp(1.15, 0.75, lit); s.key.intensity = lerp(2.3, 0.9, lit); s.lamp.intensity = lit * 95; s.glowing.uniforms.uShine.value = 0.16 + lit * 0.75; s.moon.rotation.y = S.t * 0.12;
    s.drawers.forEach((m, k) => { m.position.x = S.d[k] + (S.rattle[k] > 0.05 ? 0.05 * S.rattle[k] * Math.sin(S.t * 80) : 0); });
    s.face.rotation.set(clamp(-(b.y - 2) * 0.055, -0.45, 0.15), clamp((b.x - 6.2) * 0.10, -0.6, 0.6) + 0.1, 0.05 * Math.sin(S.t));
    // the robot
    const r = s.robot, wallward = -Math.PI / 2, hanging = b.state === 'hang' || (b.state === 'move' && b.t > 0.2), climbing = b.state === 'climb'; let want, face = 'open', yaw = wallward, rate = 20, wind = [0, 0, 0.4], pull = 9; const x = b.x, y = b.y;
    r.group.position.set(x, y + 0.02 - S.land * 0.0, ROBOT_Z); r.group.scale.set(1 + S.land * 0.12, 1 - S.land * 0.16, 1 + S.land * 0.12);
    if (b.state === 'floor' && b.walk != null) { yaw = b.dir < 0 ? wallward : Math.PI / 2; want = Poses.run(b.pace); } else if (b.state === 'top' && b.t === 0) want = Poses.run(b.pace);
    else if (b.state === 'top') { yaw = b.t > 0.4 ? 0.5 : wallward; face = b.t > 0.3 ? 'happy' : 'open'; const up = b.t > 0.4 ? 0.12 * Math.abs(Math.sin(b.t * 9)) : 0; r.group.position.y += up; want = b.t < 0.4 ? pose({ lean: 0.35, hands: [[0.2, 0.42, 0.5], [-0.36, 0.5, 0]] }) : pose({ look: [-0.2, 0, 0], hands: [[0.42, 1.12, 0.05], [-0.42, 1.12, 0.05]], feet: [[0.15, 0.05, 0], [-0.15, 0.05, 0]] }); }
    else if (b.state === 'glide') { yaw = Math.PI / 2 - 0.5; face = 'happy'; want = pose({ lean: 0.1, look: [0.2, 0, 0], hands: [[0.5, 1.12, -0.1], [-0.5, 1.12, -0.1]], feet: [[0.14, 0.1, 0.12], [-0.14, 0.06, -0.08]], toes: [-0.5, -0.5] }); wind = [-b.vx * 1.5, 20, 0]; }
    else if (b.state === 'fall') { want = pose({ look: [-0.3, 0, 0], hands: [[0.42, 1.2, 0.2], [-0.42, 1.2, 0.2]], feet: [[0.15, 0.2, 0.15], [-0.15, 0.12, -0.05]], toes: [-0.4, -0.4] }); wind = [0, 9, 0]; face = b.vx > 1 ? 'hurt' : 'open'; }
    else if (b.state === 'move' && b.t <= 0.2) want = Poses.air(1);
    else if (b.state === 'clip') { face = 'hurt'; want = pose({ look: [0.2, 0.3 * Math.sin(b.t * 40), 0], hands: [[0.4, 0.95, 0.15], [-0.4, 0.95, 0.15]] }); }
    else if (hanging) { want = Poses.hang(ARMS, b.state === 'hang' ? Math.sin(S.t * 2.2) * 0.6 : 0); face = b.inside ? 'hurt' : 'open'; }
    else if (climbing) { const u = clamp(b.t / (b.step ? 0.5 : 0.62), 0, 1); want = mixPose(b.step ? Poses.stand() : Poses.hang(ARMS), pose({ sink: 0.12, lean: 0.75, look: [-0.7, 0, 0], hands: [[0.27, 0.4, 0.25], [-0.27, 0.4, 0.25]], feet: [[0.13, 0.2, 0.18], [-0.13, 0.02, -0.12]] }), ease(u * 2.2)); want = mixPose(want, Poses.stand(), ease((u - 0.7) / 0.3)); rate = 40; }
    else { const stuck = b.stuck > 0; yaw = stuck ? wallward + 0.55 : wallward; want = Poses.stand(S.t); if (stuck) want = pose({ look: [-0.5, 0.3 * Math.sin(S.t * 1.7), 0], hands: [[0.3, 1.12 + 0.03 * Math.sin(S.t * 14), 0.05], [-0.36, 0.42, 0.06]] }); }
    b.yaw = toward(b.yaw, yaw, 12, S.lag || 0.016); r.turnTo(b.yaw); r.set(want, S.lag, { face, rate });
    if (b.state === 'hang' || climbing || (b.state === 'move' && b.t > 0.3)) { // the hands hold the real edge
      const k = b.state === 'move' ? b.plan.j : b.k, u = climbing ? ease((b.t / (b.step ? 0.5 : 0.62) - 0.62) / 0.25) : 0, d = outOf(S, k), p = { ...r.pose }; p.hands = [-0.23, 0.23].map((z, i) => { const at = r.place(d - 0.05, EDGE[k].top + 0.05, ROBOT_Z + z), now = r.pose.hands[i], far = Math.hypot(at[0], at[1] - 0.66, at[2]); return u >= 1 || far > 0.75 ? now : at.map((v, q) => lerp(v, now[q], u)); }); r.set(p, 0, { face });
    }
    r.dress(S.lag, { wind, pull }); S.lag = 0;
    s.dots.begin(); if (lit > 0.02) { s.dots.put(-1.3, ROOF + 1.12, 0.9, 3.6, light('#ffcf7a'), 0.4 * lit); }
    for (const e of S.bits) { const a = 1 - e.t / e.long; if (e.kind === 'sock') s.dots.put(e.x, e.y, e.z + 1, 0.16, CLOTH[e.tone].map((v) => v * 0.8), Math.min(1, a * 3), DOT.square, { solid: 1, turn: e.a + e.t * 6, tall: 0.6 }); else s.dots.put(e.x, e.y, e.z, 0.12, light('#ffd98a', 2), a); }
    for (let k = 0; k < 26; k++) { const u = (S.t * 0.02 + U.hash(k, 2)) % 1; s.dots.put(-5 + 13 * U.hash(k, 1) + Math.sin(S.t * 0.3 + k), 1 + 9 * u, -1 + 4 * U.hash(k, 3), 0.035, lit > 0.5 ? light('#ffd98a') : light('#9fb8ff'), 0.6 * Math.sin(u * Math.PI)); }
    s.dots.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.4, expose: 1.12, time: S.t });
  }

  // ---------------------------------------------------------------- what the game sees
  const TONE = { stand: C.good, hang: C.yellow, none: C.bad };
  function badge(ctx, x, y, kind, r = 13) {
    ctx.save(); ctx.translate(x, y); ctx.scale(r / 13, r / 13); ctx.fillStyle = C.bg; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.fillStyle = TONE[kind]; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, 7); ctx.fill(); ctx.strokeStyle = C.bg; ctx.lineWidth = 3.2; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
    if (kind === 'stand') { ctx.moveTo(-5.5, 1); ctx.lineTo(0, -5); ctx.lineTo(5.5, 1); ctx.moveTo(0, -4); ctx.lineTo(0, 6); } else if (kind === 'hang') { ctx.moveTo(-6, -5.5); ctx.lineTo(6, -5.5); ctx.moveTo(-3, -5); ctx.lineTo(-3, 5.5); ctx.moveTo(3, -5); ctx.lineTo(3, 5.5); } else { ctx.moveTo(-4.5, -4.5); ctx.lineTo(4.5, 4.5); ctx.moveTo(4.5, -4.5); ctx.lineTo(-4.5, 4.5); } ctx.stroke(); ctx.restore();
  }
  function box(ctx, x0, y0, x1, y1, tone, alpha) { const p = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => project(x, y)); ctx.globalAlpha = 0.10 * alpha; ctx.fillStyle = tone; ctx.beginPath(); p.forEach((q, k) => ctx[k ? 'lineTo' : 'moveTo'](...q)); ctx.closePath(); ctx.fill(); ctx.globalAlpha = alpha; ctx.strokeStyle = tone; ctx.lineWidth = 2.5; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  function probes(ctx, S) {
    const b = S.bot, j = b.state === 'move' ? b.plan.j : b.state === 'climb' || b.state === 'hang' ? b.k : S.sees?.j >= 0 ? S.sees.j : S.sees?.why?.j ?? -1; if (j < 0 || j > N || ['fall', 'glide', 'top'].includes(b.state)) return;
    const d = outOf(S, j), top = EDGE[j].top, stand = standFits(S, j), hang = hangFits(S, j), hands = handsFit(S, j);
    box(ctx, d - BODY, top + 0.02, d, top + STAND, stand ? C.good : C.bad, 0.9); if (!stand || b.state === 'hang' || b.state === 'move') box(ctx, d + 0.04, top - ARMS, d + 0.04 + BODY, top, hang && hands ? C.yellow : C.bad, 0.9);
    const chest = project(b.x, clamp(b.y + 0.7, top - 1.2, top - 0.2)), wall = project(d, clamp(b.y + 0.7, top - 1.2, top - 0.2)), over = project(d - 0.1, top + 0.75), edge = project(d - 0.1, top + 0.05); ctx.lineWidth = 3; if (Math.abs(chest[0] - wall[0]) > 14) U.arrow(ctx, ...chest, ...wall, C.ink, 2.5); U.arrow(ctx, ...over, ...edge, C.ink, 2.5);
  }
  const BUTTON = [484, VIEW + 14, 144, 78];
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); const y = VIEW + 40;
    [['stand', 'Can stand', 'climb up'], ['hang', 'Can hang', 'hands only'], ['none', 'No room', 'do not grab']].forEach(([k, name, then], i) => { const x = 30 + i * 150; badge(ctx, x, y - 1, k, 15); U.text(ctx, name, x + 24, y + 2, C.ink, 16.5); U.text(ctx, then, x + 24, y + 23, TONE[k], 15); });
    const [bx, by, bw, bh] = BUTTON, can = ['hang', 'stand', 'climb'].includes(S.bot.state); ctx.fillStyle = S.press > 0 ? C.accent : can ? C.grid : C.bg2; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill(); ctx.strokeStyle = can ? C.accent : C.line; ctx.lineWidth = 2; ctx.stroke(); U.text(ctx, 'Let go', bx + bw / 2, by + 47, can ? C.ink : C.mute, 22, 'center');
  }

  define('ledge-grabs-and-climbing', {
    h: H, fidelity: 'playable',
    hint: 'Drag the drawers in and out. Every edge says what the robot can do there. Get him to the moon with as few open drawers as you can. Let him go while he hangs, then set the wait to zero and do it again. Switch a room test off to see what it was for.',
    modelNote: 'The tests are the ones from the lesson: is there an edge in reach, is there room for a hanging body, is there room for a standing one. The sizes are made up. One unit is a little less than the height of the robot. He goes for the highest edge he can use, without a player. A real game waits for one.',
    params: [
      { k: 'reach', label: 'Snap: how far above the hands counts', min: 0, max: 1.6, step: 0.05, v: 0.3 },
      { k: 'wait', label: 'Ignore a ledge after letting go', min: 0, max: 0.6, step: 0.05, v: 0.3, unit: ' s' },
      { k: 'stand', label: 'Test the room to stand', type: 'bool', v: true },
      { k: 'hang', label: 'Test the room to hang', type: 'bool', v: true },
    ],
    play: { controls: 'drag a drawer, or press ↓ to let go', tap: 'Tap' },
    init() { open(); const S = { t: 0, lag: 0, random: U.rng(5), d: [...SETS[0].d], want: [...SETS[0].d], set: 0, fixed: 0, bot: newBot(), sees: null, lit: false, glow: 0, moons: 0, best: 9, laps: 0, again: 0, rattle: Array(N).fill(0), bits: [], land: 0, note: null, drag: -1, hover: -1, press: 0, auto: true }; Object.assign(S.bot, { state: 'stand', k: 1, x: 1.25, y: feetOn(1), yaw: -Math.PI / 2, wait: 0.25 }); return S; },
    update(S, dt, P, I) {
      const m = I.mouse, b = S.bot; S.t += dt; S.lag += dt; if (S.auto && !I.auto) { S.auto = false; S.want = null; } if (!S.auto && I.auto) { S.auto = true; S.drag = -1; S.want = [...SETS[S.set].d]; S.fixed = 0; }
      if (!stage) return; const on = m.x >= BUTTON[0] && m.x < BUTTON[0] + BUTTON[2] && m.y >= BUTTON[1] && m.y < BUTTON[1] + BUTTON[3]; S.hover = m.inside && m.y < VIEW ? drawerAt(S, m) : -1;
      if (!I.auto && m.clicked && S.hover >= 0) { S.drag = S.hover; S.off = S.d[S.drag] - outAt(m.x, S.drag); } if (!m.down) S.drag = -1;
      if (S.drag >= 0) S.d[S.drag] = toward(S.d[S.drag], clamp(outAt(m.x, S.drag) + S.off, 0, LONGEST), 26, dt);
      S.press = Math.max(0, S.press - dt * 4); if (!I.auto && ((m.clicked && on) || I.pressed.has('ArrowDown') || I.pressed.has('KeyS')) && ['hang', 'stand', 'climb'].includes(b.state)) { S.press = 1; if (b.state === 'stand') b.x = S.d[b.k] + OUT; b.step = false; drop(S, P, 0.1); }
      if (S.want) { S.want.forEach((v, k) => { S.d[k] = Math.abs(v - S.d[k]) < 0.004 ? v : toward(S.d[k], v, 5, dt); }); const fix = SETS[S.set].fix; if (fix && !S.fixed && b.stuck > 2) { S.want[fix.k] = fix.d; S.fixed = 1; } else if (S.auto && b.stuck > 7) shuffle(S); }
      live(S, P, dt); S.glow = toward(S.glow, S.lit ? 1 : 0, S.lit ? 5 : 2.2, dt); S.land = toward(S.land, 0, 9, dt); S.rattle = S.rattle.map((v) => v * Math.exp(-dt * 6)); if (S.note && (S.note.t += dt) > S.note.long) S.note = null;
      for (const e of S.bits) { e.t += dt; e.vy -= (e.kind === 'sock' ? 9 : 1.5) * dt; e.x += e.vx * dt; e.y = Math.max(0.05, e.y + e.vy * dt); } S.bits = S.bits.filter((e) => e.t < e.long);
    },
    draw(ctx, S) {
      render(ctx, S); if (!stage) { ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); return; }
      if (S.hover >= 0 || S.drag >= 0) { const k = S.drag >= 0 ? S.drag : S.hover, p = [[S.d[k] + 0.02, EDGE[k].low, -WIDE], [S.d[k] + 0.02, EDGE[k].low, WIDE], [S.d[k] + 0.02, EDGE[k].top, WIDE], [S.d[k] + 0.02, EDGE[k].top, -WIDE]].map((q) => project(...q)); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath(); p.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...q)); ctx.closePath(); ctx.stroke(); }
      probes(ctx, S); for (let k = 0; k < N; k++) if (S.d[k] >= 0.2) badge(ctx, ...project(S.d[k], EDGE[k].top, WIDE - 0.05), answer(S, k), 11);
      if (S.moons) pill(ctx, W - 12, 12, S.best < 9 && !S.auto ? `Moon lit with ${S.used} drawers` : 'Moon lit', { size: 19, align: 'right', ink: '#ffe2a0' });
      if (S.note) { const n = S.note, [x, y] = project(n.x, n.y); ctx.globalAlpha = clamp((n.long - n.t) * 4, 0, 1) * clamp(n.t * 8, 0, 1); pill(ctx, clamp(x, 20, W - 270), clamp(y - 18, 52, VIEW - 60), n.text, { size: 20, ink: n.tone }); ctx.globalAlpha = 1; }
      panel(ctx, S);
    },
  });
})();
