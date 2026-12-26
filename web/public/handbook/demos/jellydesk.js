// needs: glow
// Unity's bet: build one game and send it to many machines. A jelly ball rolls round a tiny planet on a computer, a small
// console and a phone at the same time. Packs from a store add to all three, and each machine has its own budget.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 338, H = VIEW + 236, TAU = Math.PI * 2, R = 6;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the budgets: megabytes of textures, thousands of triangles
  const PACKS = [{ k: 'forest', name: 'Forest', mb: 22, tris: 40 }, { k: 'castle', name: 'Castle', mb: 64, tris: 12 }, { k: 'night', name: 'Lanterns', mb: 8, tris: 20 }, { k: 'ducks', name: 'Ducks', mb: 32, tris: 18 }];
  const START = { mb: 24, tris: 6 };
  const MACHINES = [{ name: 'Computer', mb: 512, tris: 200 }, { name: 'Console', mb: 88, tris: 60 }, { name: 'Phone', mb: 64, tris: 30 }];
  const LEVELS = ['full', 'half', 'quarter'];
  function need(S, k) {
    const { tex, detail } = S.set[k], on = PACKS.filter((p) => S.packs[p.k]), sum = (w) => START[w] + on.reduce((a, p) => a + p[w], 0), mb = sum('mb') / 4 ** tex, tris = sum('tris') / 2 ** detail, limit = MACHINES[k];
    return { mb, tris, full: mb > limit.mb, slow: tris > limit.tris, fps: Math.min(60, Math.round(60 * limit.tris / tris)) };
  }

  // ---------------------------------------------------------------- the small planet. It turns under the ball, so the ball stays on top
  const v3 = (...a) => new T.Vector3(...a), UP = T && v3(0, 1, 0), HALF_JELLY = 0.55;
  function scatter(n, seed, gap, away = []) {
    const random = U.rng(seed), list = [];
    for (let tries = 0; list.length < n && tries < 4000; tries++) { const y = random() * 2 - 1, a = random() * TAU, r = Math.sqrt(1 - y * y), d = v3(Math.cos(a) * r, y, Math.sin(a) * r); if (d.y < 0.985 && [...list, ...away].every((q) => (q.d || q).distanceTo(d) > (q.gap || gap))) list.push(Object.assign(d, { turn: random() * TAU, size: 0.8 + random() * 0.45 })); }
    return list;
  }
  let map;
  const places = () => (map ||= (() => { const castle = [{ d: v3(0.45, 0.62, -0.64).normalize(), gap: 0.42 }, { d: v3(-0.5, -0.5, 0.7).normalize(), gap: 0.42 }], forest = scatter(64, 4, 0.25, castle), night = scatter(24, 9, 0.42, castle), rocks = scatter(26, 21, 0.3, castle), stars = scatter(14, 33, 0.5, castle), ducks = scatter(16, 50, 0.4, castle); return { castle: castle.map(({ d }, k) => Object.assign(d, { turn: k * 2 + 0.4, size: 1 })), forest, night, rocks, stars, ducks }; })());
  // The castle lands where the player can see it, and the trees there make room.
  function found(S) {
    const at = places(), g = S.game, spot = v3(-0.36, 0.86, -0.42).normalize().applyQuaternion(tmp.q.copy(g.turn).invert()); at.castle[0].copy(spot); at.moved = (at.moved || 0) + 1;
    for (const k of ['forest', 'night', 'rocks']) for (const d of at[k]) { d.full ??= d.size; d.size = at.castle.some((c) => c.distanceTo(d) < 0.38) ? 0 : d.full; }
  }
  const SOLID = { forest: 0.34, castle: 1.35, night: 0.16, rocks: 0.3 };

  function play(S, dt) {
    const at = places(), g = S.game, here = tmp.a.copy(UP).applyQuaternion(tmp.q.copy(g.turn).invert());
    const want = S.steer, slow = 1 - Math.exp(-3.2 * dt); g.v[0] += (want[0] * 4.6 - g.v[0]) * slow; g.v[1] += (want[1] * 4.6 - g.v[1]) * slow;
    for (const [k, reach] of Object.entries(SOLID)) {
      if (k !== 'rocks' && !S.packs[k]) continue;
      for (const d of at[k]) { if (!d.size || d.dot(here) < 0.93) continue; const p = tmp.b.copy(d).applyQuaternion(g.turn).multiplyScalar(R), gap = Math.hypot(p.x, p.z), room = reach * d.size + HALF_JELLY; if (gap < room && gap > 1e-4) { const nx = -p.x / gap, nz = -p.z / gap, into = g.v[0] * nx + g.v[1] * nz; if (into < 0) { g.v[0] -= nx * into * 1.75; g.v[1] -= nz * into * 1.75; g.squash = Math.min(0.45, 0.12 - into * 0.07); g.hit = [nx, nz]; } g.v[0] += nx * (room - gap) * 12; g.v[1] += nz * (room - gap) * 12; } }
    }
    const fast = Math.hypot(...g.v); if (fast > 1e-4) { tmp.q.setFromAxisAngle(tmp.b.set(-g.v[1] / fast, 0, g.v[0] / fast), fast * dt / R); g.turn.premultiply(tmp.q).normalize(); tmp.q.setFromAxisAngle(tmp.b.set(g.v[1] / fast, 0, -g.v[0] / fast), fast * dt / HALF_JELLY); g.roll.premultiply(tmp.q).normalize(); }
    g.squash = toward(g.squash, 0, 5, dt); g.way = fast > 0.4 ? Math.atan2(g.v[0], g.v[1]) : g.way;
    at.stars.forEach((d, k) => { const b = S.stars[k]; b.t += dt; if (b.t > 0 && d.dot(here) > 0.9935) { b.t = -9; S.got++; for (let q = 0; q < 14; q++) S.bits.push({ t: 0, a: q / 14 * TAU, v: 1.5 + U.hash(q, S.got) * 2 }); } });
    // ducks walk after the ball and keep a little room
    if (S.packs.ducks) S.ducks.forEach((d, k) => { const push = tmp.b.copy(here).sub(d); const far = push.length(); push.multiplyScalar(far > 0.24 + (k % 4) * 0.09 ? 1 / far : far < 0.2 ? -1 / far : 0); for (const o of S.ducks) if (o !== d) { const q = o.distanceTo(d); if (q < 0.15 && q > 1e-4) push.addScaledVector(tmp.c.copy(d).sub(o), 1.6 / q); } const go = Math.min(1, push.length()); d.walk = toward(d.walk || 0, go, 6, dt); d.addScaledVector(push, dt * 0.42).normalize(); if (go > 0.2) d.head = push.clone().normalize(); d.step = (d.step || k) + dt * 13 * d.walk; });
    S.bits.forEach((b) => { b.t += dt; }); S.bits = S.bits.filter((b) => b.t < 0.7);
  }
  const tmp = T && { a: v3(), b: v3(), c: v3(), p: v3(), s: v3(), q: new T.Quaternion(), r: new T.Quaternion(), m: new T.Matrix4() };

  // ---------------------------------------------------------------- the game's own look. Its textures are painted by the shader, in squares as coarse as the setting asks
  const VERT = `uniform float uTime, uSquash; uniform vec2 uHit; varying vec3 vW, vN, vO, vON, vC; varying float vGlow; attribute float glow;
    void main() {
      vec3 p = position, n = normal; mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      #ifdef JELLY
        p *= 1.0 + 0.035 * sin(uTime * 9.0 + position.y * 7.0) + 0.02 * sin(uTime * 13.0 + position.x * 9.0);
      #endif
      vO = position; vON = normal; vC = color; vGlow = glow; vec4 w = m * vec4(p, 1.0); vN = normalize(mat3(m) * n);
      #ifdef JELLY
        w.y = ${R.toFixed(1)} + (w.y - ${R.toFixed(1)}) * (1.0 + uSquash * 0.5); vec2 h = uHit; float along = dot(w.xz, h); w.xz -= h * along * uSquash;
      #endif
      vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `${Glow?.NOISE} uniform float uTexels, uNight; uniform vec3 uLamps[12]; uniform int uKind; varying vec3 vW, vN, vO, vON, vC; varying float vGlow;
    vec3 paint(vec3 c, vec2 uv, vec3 o) {
      if (uKind == 0) { float n = noise(uv * 0.9), f = noise(uv * 5.0); c = mix(vec3(0.10, 0.42, 0.10), vec3(0.30, 0.62, 0.12), n); c *= 0.75 + 0.5 * f; c = mix(c, vec3(0.62, 0.42, 0.20) * (0.8 + 0.4 * f), smoothstep(0.62, 0.68, noise(uv * 0.55 + 7.0))); vec2 g = floor(uv * 1.5), q = fract(uv * 1.5) - 0.5 - (vec2(hash(g), hash(g + 9.0)) - 0.5) * 0.6; float d = length(q); if (hash(g + 3.0) > 0.45) { c = mix(c, hash(g + 5.0) > 0.5 ? vec3(1.0, 0.95, 0.9) : vec3(1.0, 0.42, 0.55), step(d, 0.15)); c = mix(c, vec3(1.0, 0.7, 0.1), step(d, 0.06)); } }
      if (uKind == 1) { c *= 0.7 + 0.6 * step(0.5, noise(uv * 6.0)); vec2 g = floor(uv * 3.2); if (o.y > 0.75 && hash(g) > 0.72) c = mix(c, vec3(1.0, 0.16, 0.10), step(length(fract(uv * 3.2) - 0.5), 0.28)); }
      if (uKind == 2 && c.b > c.r * 0.75) { vec2 b = uv * vec2(3.2, 5.0); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b); c *= (0.78 + 0.4 * hash(floor(b))) * (1.0 - 0.55 * step(0.86, max(f.x, f.y))); }
      if (uKind == 3) { if (c.g > 0.5 && c.b < 0.4) c *= 0.88 + 0.24 * step(0.5, noise(uv * 9.0)); vec2 e = vec2(o.z - 0.30, o.y - 0.66); if (abs(o.x) > 0.06) { if (length(e) < 0.085) c = vec3(1.0); if (length(e - vec2(0.015, 0.0)) < 0.052) c = vec3(0.01); } if (o.z < 0.12 && o.y > 0.26 && o.y < 0.42 && fract(uv.x * 6.0) < 0.3) c *= 0.55; }
      return c;
    }
    void main() {
      vec3 n = normalize(vN), a = abs(vON); vec2 uv = a.x > a.y && a.x > a.z ? vO.zy : a.y > a.z ? vO.xz : vO.xy; vec3 cell = (floor(vO * uTexels) + 0.5) / uTexels; uv = (floor(uv * uTexels) + 0.5) / uTexels;
      vec3 c = paint(vC, uv, cell); vec3 sun = normalize(vec3(-0.5, 0.75, 0.45)); float lit = max(dot(n, sun), 0.0);
      vec3 day = vec3(0.34, 0.40, 0.55) + vec3(1.15, 0.95, 0.70) * lit, dark = vec3(0.12, 0.14, 0.28) + vec3(0.18, 0.21, 0.36) * lit; vec3 l = mix(day, dark, uNight);
      if (uNight > 0.01) for (int k = 0; k < 12; k++) { vec3 d = uLamps[k] - vW; float q = dot(d, d); l += vec3(1.7, 0.85, 0.28) * uNight * (0.4 + 0.6 * max(dot(n, normalize(d)), 0.0)) / (0.35 + q * 1.3); }
      if (uKind == 0) l *= 1.0 - 0.6 * smoothstep(0.75, 0.25, length(vW.xz)) * step(0.0, vW.y); vec3 see = normalize(cameraPosition - vW); float edge = pow(1.0 - max(dot(n, see), 0.0), 3.0);
      c = c * l + c * vGlow * (1.0 + 2.0 * uNight);
      #ifdef JELLY
        float shine = pow(max(dot(reflect(-sun, n), see), 0.0), 50.0); c = c * 0.75 + vC * (0.25 + 0.9 * edge) * mix(1.0, 0.7, uNight) + vec3(1.2) * shine; float bub = step(0.55, noise(vO.xy * 9.0 + 3.0)) * step(0.5, noise(vO.yz * 9.0)); c += vC * 0.35 * bub;
      #endif
      vec3 air = mix(vec3(0.62, 0.80, 1.0), vec3(0.05, 0.06, 0.17), uNight); gl_FragColor = vec4(mix(c, air, edge * (uKind == 0 ? 0.55 : 0.18)), 1.0);
    }`;
  const L = (hex, p) => light(hex, p);
  function gameScene() {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(46, 1, 0.1, 80), shared = { uTime: { value: 0 }, uTexels: { value: 48 }, uNight: { value: 0 }, uSquash: { value: 0 }, uHit: { value: new T.Vector2(1, 0) }, uLamps: { value: Array.from({ length: 12 }, () => v3(0, -99, 0)) } }, planet = new T.Group(); scene.add(planet);
    scene.add(Glow.cover('uniform float uNight, uTime; void main() { vec3 day = mix(vec3(0.75, 0.90, 1.0), vec3(0.16, 0.45, 0.95), vAt.y), dark = mix(vec3(0.13, 0.10, 0.28), vec3(0.015, 0.02, 0.07), vAt.y); vec3 c = mix(day, dark, uNight); vec2 p = vAt * vec2(3.0, 5.0) + vec2(uTime * 0.03, 0.0); c = mix(c, vec3(1.0), (1.0 - uNight) * 0.75 * smoothstep(0.52, 0.66, fbm(p))); vec2 g = floor(vAt * 46.0); c += uNight * vec3(1.0, 0.95, 0.8) * step(0.955, hash(g)) * step(length(fract(vAt * 46.0) - 0.5), 0.22); gl_FragColor = vec4(c, 1.0); }', shared));
    const mat = (kind, defines = {}) => new T.ShaderMaterial({ vertexColors: true, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...shared, uKind: { value: kind } }, defines }), solid = (paint) => { const s = new Glow.Solid(); paint(s); return s.build(); };
    const many = (kind, geometry, n, holder = planet) => { const m = new T.InstancedMesh(geometry, mat(kind), n); m.frustumCulled = false; holder.add(m); return m; };
    const ball = new T.IcosahedronGeometry(R, 24); ball.setAttribute('color', new T.BufferAttribute(new Float32Array(ball.attributes.position.count * 3).fill(1), 3)); ball.setAttribute('glow', new T.BufferAttribute(new Float32Array(ball.attributes.position.count), 1)); planet.add(new T.Mesh(ball, mat(0)));
    const green = [L('#1f8a4c'), L('#3fb04a'), L('#6fcf4f')];
    const sets = {
      forest: many(1, solid((s) => { s.turned([[0.13, -0.1], [0.09, 0.6]], 7, L('#8a5a34')); s.turned([[0.14, 0.42], [0.46, 0.62], [0.52, 0.86], [0.34, 1.06]], 11, green[0], { wobble: (k) => 1 + 0.08 * Math.sin(k * 2.4) }); s.turned([[0.34, 1.0], [0.4, 1.18], [0.24, 1.44], [0, 1.54]], 11, green[1], { wobble: (k) => 1 + 0.08 * Math.sin(k * 3.1) }); }), 64),
      castle: many(2, solid((s) => { const wall = L('#b9b6cc'), roof = L('#e0533f'); s.turned([[1.7, -0.5], [1.55, 0.1], [1.4, 0.16]], 20, L('#7f7a96')); for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) { s.turned([[0.36, 0], [0.31, 1.5], [0.4, 1.55], [0.4, 1.72]], 12, wall, { x, z }); s.turned([[0.47, 1.7], [0, 2.4]], 12, roof, { x, z }); s.box(x, 2.5, z, 0.03, 0.4, 0.03, L('#6a5038'), { bevel: 0 }); s.box(x + 0.16, 2.6, z, 0.3, 0.18, 0.02, L('#ffc93c'), { bevel: 0 }); } for (const q of [-1, 1]) { s.box(0, 0.5, q * 0.85, 1.5, 1.05, 0.24, wall, { bevel: 0 }); s.box(q * 0.85, 0.5, 0, 0.24, 1.05, 1.5, wall, { bevel: 0 }); } s.turned([[0.5, 0], [0.45, 2.3], [0.58, 2.38], [0.58, 2.6]], 14, wall); s.turned([[0.66, 2.58], [0, 3.6]], 14, roof); s.box(0, 0.38, 0.99, 0.44, 0.7, 0.06, L('#7a4a28'), { bevel: 0 }); for (const a of [0, 1.57, 3.14, 4.71]) { s.move(0, 0, 0, a); s.box(0, 1.7, 0.45, 0.17, 0.32, 0.08, L('#ffd76a'), { bevel: 0, glow: 0.8 }); } s.move(); }), 2),
      night: many(4, solid((s) => { s.box(0, 0.42, 0, 0.08, 0.9, 0.08, L('#5a3a2a'), { bevel: 0 }); s.turned([[0.1, 0.8], [0.2, 0.9], [0.2, 1.12], [0.1, 1.2]], 8, L('#ffb648'), { glow: 1.4 }); s.turned([[0.24, 1.18], [0, 1.36]], 8, L('#8a3a3a')); }), 24),
      rocks: many(4, solid((s) => { s.turned([[0.36, -0.1], [0.34, 0.12], [0.2, 0.3], [0, 0.34]], 7, L('#a7a2b8'), { smooth: false }); }), 26),
      stars: many(4, solid((s) => { const p = (k, r) => [Math.sin(k * TAU / 10) * r, 0.62 + Math.cos(k * TAU / 10) * r, 0]; for (let k = 0; k < 10; k++) for (const q of [-0.09, 0.09]) { s.middle = [0, 0.62, 0]; s.face([p(k, k % 2 ? 0.13 : 0.3), p(k + 1, k % 2 ? 0.3 : 0.13), [0, 0.62, q]], L('#ffd23c'), 0.8); } }), 14),
      ducks: many(3, solid((s) => { const y = L('#ffd83a'); s.tube([[-0.36, 0.38, 0, 0.02, 0.02], [-0.26, 0.32, 0, 0.12, 0.13], [0, 0.26, 0, 0.2, 0.22], [0.2, 0.27, 0, 0.17, 0.18], [0.3, 0.3, 0, 0.02, 0.02]], 10, () => y); const d = s.data.position, n = s.data.normal; for (const l of [d, n]) for (let k = 0; k < l.length; k += 3) { const x = l[k]; l[k] = l[k + 2]; l[k + 2] = x; } s.turned([[0.02, 0.42], [0.17, 0.5], [0.2, 0.62], [0.15, 0.76], [0, 0.82]], 12, y, { z: 0.22 }); s.box(0, 0.58, 0.46, 0.17, 0.07, 0.17, L('#ff8a2a'), { bevel: 0.02 }); for (const q of [-1, 1]) s.box(q * 0.09, 0.04, 0.04, 0.09, 0.06, 0.18, L('#ff8a2a'), { bevel: 0 }); }), 16),
    };
    const jelly = new T.Mesh(new T.SphereGeometry(HALF_JELLY, 40, 28), mat(4, { JELLY: 1 })), tint = L('#ff6a2c'), n = jelly.geometry.attributes.position.count; jelly.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).map((_, k) => tint[k % 3]), 3)); jelly.geometry.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1)); jelly.position.y = R + HALF_JELLY; scene.add(jelly);
    const face = new T.Mesh(solid((s) => { for (const q of [-1, 1]) { s.turned([[0, 0.02], [0.13, 0.06], [0.16, 0.18], [0.12, 0.29], [0, 0.33]], 12, L('#ffffff'), { x: q * 0.19, z: 0.42, glow: 0.2 }); s.turned([[0, 0.08], [0.075, 0.12], [0.085, 0.18], [0.07, 0.23], [0, 0.26]], 10, L('#1a0f1e'), { x: q * 0.18, z: 0.53 }); } }), mat(4)); face.position.y = R + HALF_JELLY; scene.add(face);
    const dots = Glow.sprites(120); scene.add(dots);
    return { scene, camera, shared, planet, sets, jelly, face, dots };
  }
  // A thing that stands on the planet at direction d.
  function stand(d, turn, size, lift = 0, ahead) { if (ahead) { const z = tmp.c.copy(ahead).addScaledVector(d, -ahead.dot(d)).normalize(), x = tmp.s.crossVectors(d, z); tmp.m.makeBasis(x, d, z); tmp.q.setFromRotationMatrix(tmp.m); } else tmp.q.setFromUnitVectors(UP, d).multiply(tmp.r.setFromAxisAngle(UP, turn)); return tmp.m.compose(tmp.p.copy(d).multiplyScalar(R + lift), tmp.q, tmp.s.set(size, size, size)); }

  // ---------------------------------------------------------------- the desk with the three machines
  const SCREENS = [{ x: -4.45, y: 2.95, z: 0.64, w: 3.65, h: 3.15, px: 600, tilt: 0 }, { x: 0.05, y: 3.0, z: 0.13, w: 4.2, h: 2.85, px: 680, tilt: 0 }, { x: 4.5, y: 2.72, z: 0.42, w: 2.5, h: 4.1, px: 440, tilt: -0.08 }];
  const SCREEN = `uniform sampler2D uPicture; uniform float uLines, uOff, uTime; varying vec2 vAt; ${Glow?.NOISE} void main() { vec2 p = vAt; vec3 c = texture2D(uPicture, p).rgb; float s = 0.5 + 0.5 * sin(p.y * uLines * 6.2832); float g = dot(c, vec3(0.3, 0.55, 0.15)); c = max(mix(vec3(g), c, 1.25), 0.0) * 0.62; c *= mix(1.0, 0.78 + 0.32 * s, step(1.0, uLines)); c += vec3(0.05, 0.06, 0.08) * smoothstep(0.25, 0.0, abs(p.x + p.y * 0.35 - 0.95)); vec3 dead = vec3(0.012, 0.02, 0.06) * (1.0 + 0.6 * noise(vec2(p.y * 60.0 + uTime * 9.0, uTime))); gl_FragColor = vec4(mix(c * 1.05, dead, uOff), 1.0); }`;
  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ shadows: true }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, W / VIEW, 5, 60), game = gameScene(); camera.position.set(0, 4.7, 16.6); camera.lookAt(0, 2.05, 0); camera.updateMatrixWorld();
    scene.add(new T.HemisphereLight(0x9fb4e8, 0x6a4428, 0.75)); const sun = new T.DirectionalLight(0xffdcae, 2.4); sun.position.set(-7, 11, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 8, bottom: -6, near: 2, far: 32 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04; sun.shadow.radius = 5; scene.add(sun);
    const add = (s, options) => { const m = new T.Mesh(s.build(), Glow.clay(options)); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }, solid = () => new Glow.Solid();
    const room = solid(); room.box(0, 3, -3.2, 40, 16, 0.4, L('#3d6f78'), { bevel: 0 }); add(room, { grain: 0.12, scale: 1.5, rim: [0, 0, 0], color: 'diffuseColor.rgb *= 0.86 + 0.14 * step(0.5, fract(vSpot.x * 0.62)); diffuseColor.rgb *= 1.0 - 0.3 * smoothstep(3.0, 6.5, abs(vSpot.x));' });
    const desk = solid(); desk.box(0, -0.25, 0.6, 26, 0.5, 7.2, L('#b8763e'), { bevel: 0.08 }); add(desk, { rough: 0.62, grain: 0.1, rim: [0, 0, 0], color: 'float g = noise2(vec2(vSpot.x * 0.7, vSpot.z * 9.0)) + 0.5 * noise2(vec2(vSpot.x * 1.7, vSpot.z * 30.0)); diffuseColor.rgb *= 0.72 + 0.36 * g; diffuseColor.rgb *= 1.0 - 0.5 * step(0.985, fract(vSpot.z * 0.55));' });
    // a round all-in-one computer, keyboard and mouse
    const pc = solid(), [a, b, c] = SCREENS; pc.box(a.x, a.y - 0.12, -0.1, 4.15, 3.95, 1.35, L('#f1ead9'), { bevel: 0.28 }); pc.box(a.x, a.y - 0.05, -0.95, 3.3, 3.2, 1.0, L('#ef7f45'), { bevel: 0.4 }); pc.box(a.x, a.y, 0.56, 3.82, 3.32, 0.08, L('#2b2830'), { bevel: 0.05 }); pc.box(a.x, 0.32, -0.1, 1.5, 0.55, 1.2, L('#d9cfb9'), { bevel: 0.1 }); pc.box(a.x, 0.06, 0.0, 2.3, 0.12, 1.7, L('#f1ead9'), { bevel: 0.05 }); pc.box(a.x + 1.3, a.y - 1.8, 0.6, 0.18, 0.1, 0.06, L('#7dff9a'), { bevel: 0.02, glow: 2 });
    pc.box(a.x - 0.2, 0.09, 2.15, 3.0, 0.16, 1.0, L('#f1ead9'), { bevel: 0.05 }); for (let r = 0; r < 4; r++) for (let k = 0; k < 13; k++) pc.box(a.x - 1.54 + k * 0.223, 0.2, 1.81 + r * 0.225, 0.18, 0.08, 0.18, L(r === 3 && k > 3 && k < 9 ? '#ef7f45' : '#ffffff'), { bevel: 0.03 }); pc.box(a.x + 1.75, 0.12, 2.2, 0.34, 0.2, 0.52, L('#ffffff'), { bevel: 0.09 }); add(pc, { rough: 0.5, grain: 0.05 });
    const tv = solid(); tv.box(b.x, b.y, -0.05, 4.42, 3.07, 0.3, L('#17181d'), { bevel: 0.07 }); tv.box(b.x, 0.8, -0.1, 0.5, 1.4, 0.16, L('#17181d'), { bevel: 0.03 }); tv.box(b.x, 0.12, 0, 1.9, 0.09, 0.9, L('#22242b'), { bevel: 0.03 }); tv.box(1.75, 0.55, 1.15, 0.42, 1.1, 1.0, L('#f4f7fa'), { bevel: 0.05 }); tv.box(1.75, 0.55, 1.66, 0.05, 0.75, 0.03, L('#58d4ff'), { bevel: 0, glow: 3 }); tv.box(1.75, 0.03, 1.15, 0.75, 0.08, 1.2, L('#c4ccd6'), { bevel: 0.02 });
    tv.box(-0.35, 0.16, 1.75, 1.25, 0.2, 0.62, L('#f4f7fa'), { bevel: 0.09 }); for (const q of [-1, 1]) tv.turned([[0.13, 0.25], [0.12, 0.33], [0, 0.35]], 12, L('#aeb8c6'), { x: -0.35 + q * 0.36, z: 1.75 }); tv.box(-0.35, 0.275, 1.7, 0.16, 0.05, 0.08, L('#58d4ff'), { bevel: 0, glow: 1 }); add(tv, { rough: 0.35, grain: 0.03 });
    const phone = solid(); phone.box(0, 0, -0.1, c.w + 0.16, c.h + 0.44, 0.18, L('#1b1c22'), { bevel: 0.08 }); phone.box(0, 0, -0.11, c.w + 0.22, c.h + 0.4, 0.12, L('#cfd6de'), { bevel: 0.05 }); phone.turned([[0.12, -0.01], [0.12, 0.012], [0.09, 0.015]], 16, L('#3a3d47')); const handset = add(phone, { rough: 0.25, grain: 0.02 }); handset.position.set(c.x, c.y - 0.02, c.z - 0.02); handset.rotation.x = c.tilt;
    const prop = solid(); prop.box(c.x, 0.3, 0.35, 1.5, 0.5, 0.9, L('#e2a04a'), { bevel: 0.1 }); prop.turned([[0.36, 0], [0.4, 0.75], [0.35, 0.75], [0.33, 0.55], [0, 0.55]], 18, [L('#e2453c'), L('#e2453c'), L('#e2453c'), L('#3a1d10')], { x: 2.85, z: 2.5 }); prop.box(-1.95, 0.03, 2.3, 0.62, 0.05, 0.62, L('#ffe066'), { bevel: 0.01 }); prop.turned([[0.3, 0], [0.36, 0.5], [0.3, 0.52]], 12, L('#d8734a'), { x: -6.55, z: -0.6 }); for (let k = 0; k < 9; k++) { const q = k * 2.4; prop.middle = [-6.55, 0.4, -0.6]; prop.face([[-6.55, 0.5, -0.6], [-6.55 + Math.cos(q) * 0.42 - Math.sin(q) * 0.12, 1.2 + (k % 3) * 0.2, -0.6 + Math.sin(q) * 0.42], [-6.55 + Math.cos(q) * 0.75, 1.0 + (k % 3) * 0.45, -0.6 + Math.sin(q) * 0.7], [-6.55 + Math.cos(q) * 0.42 + Math.sin(q) * 0.12, 1.2 + (k % 3) * 0.2, -0.6 + Math.sin(q) * 0.42]], L(k % 2 ? '#4fb06a' : '#3a9058')); } add(prop, { rough: 0.6 });
    const screens = SCREENS.map((s, k) => { const pw = s.px, ph = Math.round(pw * s.h / s.w), target = new T.WebGLRenderTarget(pw, ph, { type: T.HalfFloatType, samples: 4 }), uniforms = { uPicture: { value: target.texture }, uLines: { value: k === 1 ? 70 : 0 }, uOff: { value: 0 }, uTime: game.shared.uTime }, mesh = new T.Mesh(new T.PlaneGeometry(s.w, s.h), new T.ShaderMaterial({ uniforms, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SCREEN })); mesh.position.set(s.x, s.y, s.z); mesh.rotation.x = s.tilt; scene.add(mesh); return { target, uniforms, mesh, next: 0, fresh: false }; });
    return (stage = { view, scene, camera, game, screens });
  }
  function film(S) {
    const { view: { r }, game: g, screens } = stage, at = places(), { sets, shared } = g; shared.uTime.value = S.t; shared.uNight.value = S.dusk; shared.uSquash.value = S.game.squash; shared.uHit.value.set(...S.game.hit);
    g.planet.quaternion.copy(S.game.turn); g.jelly.quaternion.copy(S.game.roll); g.face.rotation.set(0, S.game.look, 0); g.face.position.y = R + HALF_JELLY + 0.04 + 0.03 * Math.sin(S.t * 9); g.planet.updateMatrixWorld();
    if (g.moved !== at.moved) { g.moved = at.moved; for (const k of ['castle', 'forest', 'night', 'rocks']) at[k].forEach((d, i) => sets[k].setMatrixAt(i, stand(d, d.turn, Math.max(0.001, d.size)))); }
    const lamps = at.night.filter((d) => d.size).map((d) => tmp.b.copy(d).applyQuaternion(S.game.turn).multiplyScalar(R + 1).clone()).sort((p, q) => q.y - p.y);
    at.stars.forEach((d, k) => { const v = ease(S.stars[k].t * 2); sets.stars.setMatrixAt(k, stand(d, S.t * 2 + k, Math.max(0.001, v * 1.15), 0.08 * Math.sin(S.t * 3 + k))); }); S.ducks.forEach((d, k) => sets.ducks.setMatrixAt(k, stand(d, 0, 1.15 + (k === 0 ? 0.4 : 0), Math.abs(Math.sin(d.step || 0)) * 0.09 * (d.walk || 0), d.head || HEAD0(d))));
    for (const k of ['stars', 'ducks', 'castle', 'forest', 'night', 'rocks']) sets[k].instanceMatrix.needsUpdate = true;
    g.dots.begin(); for (const b of S.bits) { const v = b.t / 0.7; g.dots.put(Math.cos(b.a) * b.v * b.t, R + 0.7 + 1.6 * v - 2.2 * v * v, Math.sin(b.a) * b.v * b.t, 0.09, [3, 2, 0.5], 1 - v, DOT.disc); } g.dots.end();
    r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = false; r.autoClear = true;
    SCREENS.forEach((s, k) => {
      const out = screens[k], q = need(S, k), set = S.set[k]; out.uniforms.uOff.value = q.full ? 1 : 0; if (q.full) return;
      if (S.t < out.next && out.owner === S) return; out.next = q.slow ? S.t + 1 / Math.max(4, q.fps * 0.42) : 0; out.owner = S;
      shared.uTexels.value = [48, 7, 3][set.tex]; shared.uLamps.value.forEach((v, i) => { const l = lamps[i]; if (l) v.copy(l); });
      for (const name of ['forest', 'castle', 'night', 'ducks']) { sets[name].visible = S.pop[name] > 0.01; const n = at[name].length; sets[name].count = name === 'castle' ? n : Math.ceil(n / 2 ** set.detail); }
      const tall = s.h > s.w; g.camera.fov = tall ? 58 : 46; g.camera.aspect = s.w / s.h; g.camera.position.set(0, R + 5.3, tall ? 6.9 : 6.0); g.camera.lookAt(0, R + 0.8, -1.1); g.camera.updateProjectionMatrix(); r.setRenderTarget(out.target); r.render(g.scene, g.camera);
    });
    r.setRenderTarget(null);
  }
  const HEAD0 = (d) => tmp.a.set(d.z, 0.1, -d.x);
  const boxOf = (k) => { const s = SCREENS[k], on = (x, y) => { tmp.p.set(s.x + x * s.w / 2, s.y + y * s.h / 2, s.z).project(stage.camera); return [(tmp.p.x + 1) * W / 2, (1 - tmp.p.y) * VIEW / 2]; }, [x0, y0] = on(-1, 1), [x1, y1] = on(1, -1); return [x0, y0, x1 - x0, y1 - y0]; };

  // ---------------------------------------------------------------- the store and the three settings cards
  const SW = (W - 24 - 24) / 4, STORE = PACKS.map((p, k) => ({ p, x: 12 + k * (SW + 8), y: VIEW + 10, w: SW, h: 58 })), MW = (W - 24 - 16) / 3, CARD = MACHINES.map((_, k) => ({ x: 12 + k * (MW + 8), y: VIEW + 78, w: MW, h: 148 }));
  const KNOBS = CARD.flatMap((c, k) => ['tex', 'detail'].map((name, j) => ({ k, name, x: c.x + 8 + j * ((MW - 24) / 2 + 8), y: c.y + 92, w: (MW - 24) / 2, h: 48 })));
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    for (const { p, x, y, w, h } of STORE) { const on = S.packs[p.k]; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = on ? '#2c2a24' : C.bg2; ctx.fill(); ctx.strokeStyle = on ? C.yellow : C.line; ctx.lineWidth = on ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1; U.text(ctx, p.name, x + 12, y + 25, C.ink, 18); U.text(ctx, on ? 'in the game' : `${p.mb} MB, ${p.tris}k tris`, x + 12, y + 46, on ? C.yellow : C.mute, 15); ctx.strokeStyle = on ? C.yellow : C.mute; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + w - 24, y + 19); ctx.lineTo(x + w - 12, y + 19); if (!on) { ctx.moveTo(x + w - 18, y + 13); ctx.lineTo(x + w - 18, y + 25); } ctx.stroke(); ctx.lineWidth = 1; }
    CARD.forEach(({ x, y, w, h }, k) => {
      const q = need(S, k), m = MACHINES[k], bad = q.full || q.slow, show = S.meter[k]; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fillStyle = C.bg2; ctx.fill(); ctx.strokeStyle = bad ? C.bad : C.line; ctx.lineWidth = bad ? 2 : 1; ctx.stroke(); ctx.lineWidth = 1;
      U.text(ctx, m.name, x + 10, y + 23, C.ink, 18); U.text(ctx, q.full ? 'crashed' : `${q.fps} fps`, x + w - 10, y + 23, bad ? C.bad : C.good, 16, 'right');
      [['Memory', show.mb, m.mb, q.full, `${Math.round(q.mb)} of ${m.mb} MB`], ['Drawing', show.tris, m.tris, q.slow, `${Math.round(q.tris)}k of ${m.tris}k`]].forEach(([name, v, max, over, text], j) => { const by = y + 48 + j * 28, full = w - 20, at = max / Math.max(max, v) * full; U.text(ctx, name, x + 10, by, C.mute, 14.5); U.text(ctx, text, x + w - 10, by, over ? C.bad : C.ink, 14.5, 'right'); ctx.fillStyle = C.grid; ctx.fillRect(x + 10, by + 5, full, 7); ctx.fillStyle = over ? C.bad : C.info; ctx.fillRect(x + 10, by + 5, Math.min(1, v / max) * full, 7); if (over) { ctx.fillStyle = C.ink; ctx.fillRect(x + 9 + at, by + 2, 2.5, 13); } });
    });
    for (const { k, name, x, y, w, h } of KNOBS) { const level = S.set[k][name], q = need(S, k), wanted = name === 'tex' ? q.full : q.slow; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fillStyle = level ? '#24323a' : C.bg; ctx.fill(); ctx.strokeStyle = wanted ? C.bad : level ? C.info : C.line; ctx.lineWidth = wanted ? 1.5 + 0.8 * Math.sin(S.t * 6) : 1; ctx.stroke(); ctx.lineWidth = 1; U.text(ctx, name === 'tex' ? 'Textures' : 'Detail', x + w / 2, y + 20, C.mute, 15, 'center'); U.text(ctx, LEVELS[level], x + w / 2, y + 39, level ? C.info : C.ink, 16.5, 'center'); }
  }
  function overlay(ctx, S) {
    MACHINES.forEach((_, k) => { const q = need(S, k), [x, y, w, h] = boxOf(k), cx = x + w / 2, cy = y + h / 2; if (q.full) { ctx.strokeStyle = C.bad; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy - 16, 20, 0, TAU); ctx.moveTo(cx - 8, cy - 7); ctx.quadraticCurveTo(cx, cy - 15, cx + 8, cy - 7); ctx.stroke(); ctx.lineWidth = 1; U.circle(ctx, cx - 7, cy - 21, 2.6, C.bad); U.circle(ctx, cx + 7, cy - 21, 2.6, C.bad); U.text(ctx, k === 2 ? 'No memory' : 'Out of memory', cx, cy + 28, C.ink, 16, 'center'); } else if (q.slow && Math.floor(S.t * 2) % 2) pill(ctx, cx, y + h - 34, `${q.fps} fps`, { size: 15, align: 'center', color: C.bad }); });
    const good = MACHINES.filter((_, k) => { const q = need(S, k); return !q.full && !q.slow; }).length, all = good === 3; pill(ctx, W - 12, VIEW - 44, `Runs well on ${good} of 3`, { size: 17, align: 'right', color: all ? C.good : C.bad, fill: `${C.bg}e0` });
    if (S.stick) { const [x, y] = S.stick, [a, b] = S.steer; ctx.strokeStyle = '#ffffffb0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; U.circle(ctx, x + a * 34, y + b * 34, 15, '#ffffffd0'); }
  }
  function captionOf(S) {
    const q = MACHINES.map((_, k) => need(S, k)), full = q.findIndex((v) => v.full), slow = q.findIndex((v) => v.slow), n = PACKS.filter((p) => S.packs[p.k]).length, changed = S.set.some((s) => s.tex || s.detail);
    if (full >= 0) return [C.bad, `The ${MACHINES[full].name.toLowerCase()} ran out of memory first. ${full === 1 ? 'It has 88 MB, as much as Unity had on the Wii. ' : ''}Smaller textures need a quarter of the space each step.`];
    if (slow >= 0) return [C.bad, `The ${MACHINES[slow].name.toLowerCase()} has room for it and cannot draw it in time. The other machines play the same game smoothly.`];
    if (n && changed) return [C.good, 'One project, three machines. Only the settings differ: look closely at each picture to see what was given up.'];
    if (n) return [C.good, 'Somebody else made this pack. You added it in one tap, and it fits everywhere.'];
    return [C.mute, 'One small game, built once and running on three machines. Now add something from the store.'];
  }

  // ---------------------------------------------------------------- nobody plays: packs arrive, machines fail, settings help
  const TOUR = [[3.5, (S) => { S.packs.forest = true; }], [4.5, (S) => { S.set[2].detail = 1; }], [3.5, (S) => { S.packs.castle = true; found(S); }], [4.5, (S) => { S.set[1].tex = 1; }], [2.2, (S) => { S.set[2].tex = 1; }], [5, (S) => { S.packs.night = true; }], [3.5, (S) => { S.set[1].detail = 1; }], [1.8, (S) => { S.set[2].detail = 2; }], [5, (S) => { S.packs.ducks = true; }], [9, (S) => { fresh(S); }]];
  function fresh(S) { S.packs = {}; S.set = MACHINES.map(() => ({ tex: 0, detail: 0 })); }

  define('unity-engine-history', {
    h: H, fidelity: 'playable',
    modelNote: 'All three screens show one running game, drawn again for each machine with its own settings. The 88 MB are what Unity had to fit in on the Wii. The other limits, the packs and their sizes are made up, and a real console keeps much more than textures in memory. That a texture with half as many pixels on each side needs a quarter of the space is real.',
    play: { controls: 'drag to roll the ball', tap: 'Space' },
    hint: 'Drag anywhere on the desk to roll the jelly ball on all three machines. Tap a pack to put it in the game. When a machine crashes or stutters, tap Textures or Detail on its card. Can you get all four packs running on all three?',
    watch: 'One small game runs on a computer, a console and a phone. Then packs from the store go in, and the smaller machines run out of memory, or of time to draw. Watch which limit breaks first, and which setting brings the machine back.',
    params: [],
    init() {
      const S = { t: 0, dusk: 0, got: 0, bits: [], mine: false, stick: null, steer: [0, -0.6], step: 0, left: TOUR[0][0], pop: { forest: 0, castle: 0, night: 0, ducks: 0 }, meter: MACHINES.map(() => ({ mb: 0, tris: 0 })) }; fresh(S); if (!T) return S;
      S.game = { turn: new T.Quaternion(), roll: new T.Quaternion(), v: [0, 0], squash: 0, hit: [1, 0], way: Math.PI, look: Math.PI * 0.8 }; S.ducks = places().ducks.map((d) => d.clone()); S.stars = places().stars.map(() => ({ t: 1 })); found(S); return S;
    },
    update(S, dt, P, I) {
      if (!T) return; const m = I.mouse; S.t += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.stick = null; S.steer = [0, 0]; if (S.mine) { if (m.y > VIEW || !m.clicked) S.keep = true; } else { fresh(S); S.step = 0; S.left = TOUR[0][0]; } }
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput; const inside = (b) => m.x > b.x && m.x < b.x + b.w && m.y > b.y && m.y < b.y + b.h;
        if (m.clicked) { const shop = STORE.find(inside), knob = KNOBS.find(inside); if (shop) { S.packs[shop.p.k] = !S.packs[shop.p.k]; if (shop.p.k === 'castle' && S.packs.castle) found(S); } else if (knob) { const s = S.set[knob.k]; s[knob.name] = (s[knob.name] + 1) % 3; } else if (m.y < VIEW) S.stick = [m.x, m.y]; }
        if (!m.down) S.stick = null; const key = (a) => (I.keys.has(a) ? 1 : 0), x = key('ArrowRight') - key('ArrowLeft'), y = key('ArrowDown') - key('ArrowUp'); S.steer = [x, y];
        if (S.stick) { const dx = m.x - S.stick[0], dy = m.y - S.stick[1], d = Math.max(34, Math.hypot(dx, dy)); S.steer = [dx / d, dy / d]; }
      } else { S.left -= dt; if (S.left <= 0) { TOUR[S.step][1](S); S.step = (S.step + 1) % TOUR.length; S.left = TOUR[S.step][0]; } const a = S.t * 0.85; S.steer = [Math.cos(a) * 0.62, Math.sin(a) * 0.62]; }
      const n = Math.max(1, Math.ceil(dt * 60)); for (let k = 0; k < n; k++) play(S, dt / n);
      const g = S.game, aim = Math.atan2(Math.sin(g.way), Math.cos(g.way)) * 0.62, turn = ((aim - g.look + Math.PI) % TAU + TAU) % TAU - Math.PI; g.look += turn * (1 - Math.exp(-7 * dt)); S.dusk = toward(S.dusk, S.packs.night ? 1 : 0, 2.5, dt); for (const k of Object.keys(S.pop)) S.pop[k] = S.packs[k] ? 1 : 0; S.meter.forEach((v, k) => { const q = need(S, k); v.mb = toward(v.mb, q.mb, 9, dt); v.tris = toward(v.tris, q.tris, 9, dt); });
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); const s = open(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); panel(ctx, S); return; }
      film(S); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.22, time: S.t }); overlay(ctx, S); panel(ctx, S); const [color, caption] = captionOf(S); U.captions = [{ color, caption }];
    },
  });
})();
