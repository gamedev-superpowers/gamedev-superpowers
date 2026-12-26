// Composition and focal points. A yard full of neon has one door that matters. You see it for a blink and then say where
// your eyes went first. The set comes from media/demo-art/studies.py, the neon is drawn below.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, OVER, soft, near, pill } = Levels;
  const W = U.W, VIEW = 400, BAR = 60, H = VIEW + BAR, BACK = -9, LIGHTS = 12, BLINK = 0.45;

  // ---------------------------------------------------------------- the neon: strokes in a square of about 2 by 2
  const ring = (x, y, r, a = 0, b = 6.2832, n = 20, sy = 1) => Array.from({ length: n + 1 }, (_, k) => [x + Math.cos(lerp(a, b, k / n)) * r, y + Math.sin(lerp(a, b, k / n)) * r * sy]);
  function smooth(points, n = 6) { // a curve through the points
    const out = [], at = (i) => points[clamp(i, 0, points.length - 1)];
    for (let i = 0; i < points.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
    return [...out, points.at(-1)];
  }
  const PINK = '#ff2f7d', CYAN = '#28d9ff', GOLD = '#ffb02e', GREEN = '#4dff9a', RED = '#ff3b30', VIOLET = '#a45bff', WHITE = '#dff3ff';
  const NEON = [
    { name: 'fish', color: CYAN, strokes: [[smooth([[0.55, 0], [0.2, 0.42], [-0.35, 0.44], [-0.95, 0.02], [-0.35, -0.42], [0.2, -0.40], [0.55, 0], [1.0, 0.46], [0.88, 0], [1.0, -0.46], [0.55, 0]])], [ring(-0.55, 0.12, 0.08), PINK], [smooth([[-0.2, 0.3], [-0.05, 0], [-0.2, -0.28]]), PINK], [smooth([[0.1, 0.28], [0.24, 0], [0.1, -0.26]]), PINK]] },
    { name: 'cat', color: PINK, strokes: [[smooth([[-0.62, 0.2], [-0.66, 0.86], [-0.28, 0.58], [0.28, 0.58], [0.66, 0.86], [0.62, 0.2], [0.42, -0.42], [0, -0.6], [-0.42, -0.42], [-0.62, 0.2]])], [ring(-0.27, 0.12, 0.10, 0, 6.2832, 14, 1.4), GOLD], [ring(0.27, 0.12, 0.10, 0, 6.2832, 14, 1.4), GOLD], [[[-0.10, -0.14], [0.10, -0.14], [0, -0.25], [-0.10, -0.14]], WHITE], [[[-0.42, -0.12], [-0.98, 0]], WHITE], [[[-0.42, -0.24], [-0.96, -0.32]], WHITE], [[[0.42, -0.12], [0.98, 0]], WHITE], [[[0.42, -0.24], [0.96, -0.32]], WHITE]] },
    { name: 'glass', color: GREEN, strokes: [[[[-0.75, 0.75], [0.75, 0.75], [0, -0.08], [-0.75, 0.75]]], [[[0, -0.08], [0, -0.78]]], [[[-0.42, -0.8], [0.42, -0.8]]], [ring(0.24, 0.5, 0.13), RED], [[[-0.1, 0.24], [0.62, 1.0]], GOLD]] },
    { name: 'bolt', color: GOLD, strokes: [[[[0.18, 1], [-0.52, -0.02], [-0.06, 0.02], [-0.24, -1], [0.54, 0.18], [0.06, 0.16], [0.42, 1], [0.18, 1]]]] },
    { name: 'heart', color: RED, strokes: [0.95, 0.62].map((s, k) => [smooth([[0, 0.5], [0.42, 0.86], [0.92, 0.5], [0.72, -0.1], [0, -0.82], [-0.72, -0.1], [-0.92, 0.5], [-0.42, 0.86], [0, 0.5]].map(([x, y]) => [x * s, y * s])), k ? PINK : RED]) },
    { name: 'arrow', color: VIOLET, strokes: [[smooth([[-0.9, 0.75], [0.1, 0.8], [0.55, 0.45], [0.5, -0.35]])], [[[0.12, -0.28], [0.5, -0.85], [0.88, -0.28], [0.12, -0.28]], GOLD], [smooth([[-0.9, 0.48], [0.02, 0.52], [0.28, 0.32], [0.24, -0.35]])]] },
    { name: 'bowl', color: GOLD, strokes: [[smooth([[-0.85, 0.05], [-0.66, -0.5], [-0.3, -0.78], [0.3, -0.78], [0.66, -0.5], [0.85, 0.05]])], [[[-0.92, 0.06], [0.92, 0.06]]], [[[0.05, 0.1], [0.9, 0.86]], RED], [[[0.24, 0.1], [1.0, 0.7]], RED], ...[-0.55, -0.25].map((x) => [smooth([[x, 0.2], [x + 0.1, 0.4], [x - 0.08, 0.6], [x + 0.06, 0.86]]), WHITE])] },
    { name: 'star', color: WHITE, strokes: [[Array.from({ length: 11 }, (_, k) => { const a = Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.4 : 0.98; return [Math.cos(a) * r, Math.sin(a) * r]; }), CYAN], [ring(0, 0, 0.2), PINK]] },
  ];
  function neon({ strokes, color }) {
    const place = [], tone = [], index = [], more = [], N = 6;
    strokes.forEach(([points, own], s) => {
      const c = new T.Color(own || color), start = place.length / 3;
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        for (let k = 0; k < N; k++) { const q = (k / N) * 6.2832, r = 0.040; place.push(p[0] + side[0] * Math.cos(q) * r, p[1] + side[1] * Math.cos(q) * r, Math.sin(q) * r + 0.10); tone.push(c.r, c.g, c.b); more.push(s); }
        if (i) for (let k = 0; k < N; k++) { const o = start + (i - 1) * N, e = (k + 1) % N; index.push(o + k, o + e, o + N + e, o + k, o + N + e, o + N + k); }
      });
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(place, 3)); geo.setAttribute('paint', new T.Float32BufferAttribute(tone, 3)); geo.setAttribute('more', new T.Float32BufferAttribute(more, 1)); geo.setIndex(index); return geo;
  }

  // ---------------------------------------------------------------- shaders
  const LIGHT = `${NOISE} uniform float uTime; uniform vec4 uLamp[${LIGHTS}]; uniform vec3 uTone[${LIGHTS}]; uniform vec4 uCone;
    const vec3 HAZE = vec3(0.017, 0.016, 0.040);
    vec3 lit(vec3 p, vec3 N, float wrap) { vec3 sum = vec3(0.0); for (int k = 0; k < ${LIGHTS}; k++) { if (uLamp[k].w < 0.004) continue; vec3 q = uLamp[k].xyz - p; float d2 = dot(q, q); sum += uTone[k] * uLamp[k].w * max(dot(N, q) / sqrt(d2) * (1.0 - wrap) + wrap, 0.0) / (0.35 + d2 * 0.85); }
      vec3 q = uCone.xyz - p; float d2 = dot(q, q), down = q.y / sqrt(d2); sum += vec3(1.0, 0.66, 0.30) * uCone.w * smoothstep(0.35, 0.80, down) * max(dot(N, q) / sqrt(d2) * 0.75 + 0.25, 0.0) * 9.0 / (0.7 + d2); return sum; }`;
  const SURFACE = `${LIGHT} ${BUMP}
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    float bricks(vec2 p, out float id) { vec2 q = p / vec2(0.30, 0.10); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0); vec2 f = fract(q), e = min(f, 1.0 - f) * vec2(0.30, 0.10); id = hash(vec2(floor(q.x), row)); return smoothstep(0.003, 0.012, min(e.x, e.y)); }
    void main() {
      if (vAt.y < -0.02) discard;
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; if (dot(N, V) < 0.0 && abs(vKind - 4.0) > 0.5) N = -N; vec3 face = N;
      float ao = clamp(vLight, 0.0, 1.0), kind = floor(vKind + 0.5), gloss = 0.25, metal = 0.0, own = 0.0;
      vec2 p = abs(N.x) > 0.6 ? vAt.zy : abs(N.y) > 0.6 ? vAt.xz : vAt.xy;
      if (kind == 7.0) { float id, m = bricks(p, id), s = cloudy(p * 0.7 + 3.0), bare = smoothstep(0.44, 0.50, s + 0.05 * noise(p * 9.0)) * step(3.45, vAt.y) + step(vAt.y, 3.45); base = mix(base * (0.72 + 0.5 * cloudy(p * 1.6)), vec3(0.24, 0.12, 0.085) * (0.6 + 0.8 * id) * mix(0.5, 1.0, m), bare); N = bump(vAt, N, bare * m * 0.012 + s * 0.05, smoothstep(22.0, 8.0, distance(cameraPosition, vAt))); base *= 0.55 + 0.45 * smoothstep(0.1, 0.5, noise(p * vec2(3.0, 0.35) + 5.0)); }
      else if (kind == 1.0) { metal = 0.6; gloss = 0.7; } else if (kind == 5.0) { base *= 0.7 + 0.6 * cloudy(p * 3.0); } else if (kind == 2.0) own = 1.0; else if (kind == 8.0) gloss = 1.2;
      else base *= 0.8 + 0.4 * noise(vOwn.xz * vec2(7.0, 24.0) + vOwn.y * 5.0);
      if (vTint.x < 0.999) base = mix(base, base * vTint * 1.7, 0.8);
      vec3 light = mix(vec3(0.016, 0.014, 0.034), vec3(0.040, 0.050, 0.105), N.y * 0.5 + 0.5) * (0.4 + 0.6 * ao) + lit(vAt, N, 0.22) * mix(0.35, 1.0, ao) * 1.5;
      vec3 c = base * light, R = reflect(-V, N);
      // shine: each light once more, seen in the wet surface
      for (int k = 0; k < ${LIGHTS}; k++) { if (uLamp[k].w < 0.004) continue; vec3 q = uLamp[k].xyz - vAt; float d2 = dot(q, q); c += mix(vec3(0.06), base * 1.6, metal) * uTone[k] * uLamp[k].w * pow(max(dot(R, q / sqrt(d2)), 0.0), 22.0) * gloss * 5.0 / (0.6 + d2 * 0.4); }
      if (kind == 8.0) { vec2 room = floor(vec2(p.x / 2.5 + 40.0, vAt.y / 2.85)); float h = hash(room + floor(vAt.x * 0.2) * 7.0); float on = step(0.80, h); c += on * vec3(0.95, 0.62, 0.30) * 0.13 * (0.55 + 0.45 * smoothstep(0.35, 0.65, noise(p * vec2(9.0, 0.7)))) + (1.0 - on) * vec3(0.004, 0.006, 0.014); }
      if (own > 0.5) c += vPaint * vPaint * 5.5 * vTint.y;
      float far = distance(cameraPosition, vAt); gl_FragColor = vec4(mix(HAZE, c, exp(-far * 0.028)), 1.0);
    }`;
  const TUBE_VERTEX = 'attribute vec3 paint; attribute float more; varying vec3 vPaint, vAt, vNormal; varying float vMore; void main() { vPaint = paint; vMore = more; vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const TUBE = 'uniform float uOn, uBeat; varying vec3 vPaint, vAt; varying float vMore; void main() { if (vAt.y < 0.0) discard; float k = uOn * (vMore > 0.5 && vMore < 3.5 ? uBeat : 1.0); gl_FragColor = vec4(mix(vec3(0.05, 0.055, 0.07) + vPaint * 0.02, mix(vPaint, vec3(1.0), 0.07) * 4.4, k), 1.0); }';
  const FLOOR = `${LIGHT} uniform sampler2D uMirror; uniform vec2 uSize; varying vec3 vAt;
    vec2 drops(vec2 p) { vec2 n = vec2(0.0); for (float k = 0.0; k < 2.0; k++) { vec2 g = p * (2.3 + k * 1.1) + k * 7.3, i = floor(g), f = fract(g) - 0.5; float h = hash(i + k * 31.0), t = fract(uTime * 0.9 + h), r = length(f - (vec2(hash(i + 3.0), hash(i + 9.0)) - 0.5) * 0.5); vec2 d = normalize(f + 1e-4); n += d * sin((r - t * 0.45) * 60.0) * smoothstep(0.07, 0.0, abs(r - t * 0.45)) * (1.0 - t); } return n; }
    void main() {
      vec2 p = vAt.xz; vec3 V = cameraPosition - vAt; float far = length(V); V /= far; float wet = smoothstep(0.42, 0.56, cloudy(p * 0.42 + 2.0)), near = smoothstep(16.0, 5.0, far);
      vec2 cell = p / vec2(0.62, 0.42); float row = floor(cell.y); cell.x += 0.5 * mod(row, 2.0); vec2 f = fract(cell), e = min(f, 1.0 - f) * vec2(0.62, 0.42); float seam = smoothstep(0.0, 0.03, min(e.x, e.y)), id = hash(vec2(floor(cell.x), row));
      vec2 N = drops(p) * 0.10 * near * (0.3 + wet) + (1.0 - wet) * (vec2(noise(p * 7.0), noise(p * 7.0 + 9.0)) - 0.5) * 0.10 + (1.0 - wet) * (vec2(id, fract(id * 7.0)) - 0.5) * 0.05;
      vec2 at = gl_FragCoord.xy / uSize; at.y = 0.5 + (at.y - 0.5) / 1.7; float spread = mix(0.085, 0.022, wet) * (0.6 + 3.0 / far); vec3 mirror = vec3(0.0); float j = hash(gl_FragCoord.xy);
      for (float k = 0.0; k < 16.0; k++) { vec2 o = vec2((fract(j * 7.0 + k * 0.618) - 0.5) * 0.12, 0.25 - (k + j) / 16.0) * spread * 3.0; mirror += min(texture2D(uMirror, clamp(at + N * vec2(0.5, 0.8) + o, 0.003, 0.997)).rgb, 3.0); }
      float fres = 0.05 + 0.95 * pow(1.0 - max(V.y, 0.0), 3.2); vec3 c = mirror * 1.5 / 16.0 * mix(0.55, 1.0, wet) * fres * mix(0.75, 1.0, seam);
      c += vec3(0.085, 0.085, 0.115) * (0.6 + 0.6 * id) * mix(0.35, 1.0, seam) * mix(1.0, 0.45, wet) * (lit(vAt, vec3(0.0, 1.0, 0.0), 0.12) * 1.5 + vec3(0.03, 0.035, 0.07));
      gl_FragColor = vec4(mix(HAZE, c, exp(-far * 0.028)), 1.0);
    }`;
  const RAIN_VERTEX = `${LIGHT} varying vec2 vUv; varying vec3 vTone; void main() { vUv = uv; vec3 s = instanceMatrix[3].xyz; vec3 p = vec3((s.x - 0.5) * 15.0, 0.0, lerp0(s.z)); float fall = 9.0; p.y = mod(s.y * 11.0 - uTime * (9.0 + 3.0 * s.x), 11.0); p.x += p.y * 0.05; vec4 q = viewMatrix * vec4(p, 1.0); float l = 0.22 + 0.16 * s.x; q.xy += vec2(position.x * 0.0035 + position.y * 0.05 * l, position.y * l); vTone = vec3(0.10, 0.12, 0.20) + lit(p, vec3(0.0, 0.0, 1.0), 0.8) * 1.6; gl_Position = projectionMatrix * q; }`.replace('void main', `float lerp0(float v) { return mix(3.0, ${BACK.toFixed(1)}, v); } void main`);
  const RAIN = 'varying vec2 vUv; varying vec3 vTone; void main() { float a = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.6, vUv.y); gl_FragColor = vec4(vTone * 0.30 * a, 0.0); }';

  // ---------------------------------------------------------------- the yard, built once
  const DOORS = [-5.6, -2.8, 0, 2.8, 5.6];
  // Where a sign can hang: place, turn, size.
  const HOOKS = [[-5.0, 5.2, -8.3, 0, 1.1], [-1.75, 4.5, -8.3, 0, 0.95], [1.55, 5.6, -8.3, 0, 1.15], [4.8, 4.6, -8.3, 0, 1.0], [-6.7, 2.9, -5.6, 0.75, 0.9], [6.7, 3.1, -5.8, -0.75, 0.95], [-6.5, 6.3, -4.9, 0.8, 0.9], [6.6, 6.4, -5.1, -0.8, 0.9]];
  const LOOK_W = 160, LOOK_H = 100;
  let stage = null;
  function build(art) {
    const film = Levels.studio({ shadow: 0 }), eye = Levels.studio({ shadow: 0, samples: 0 }), dummy = new T.Object3D(), scene = new T.Scene();
    const u = { uTime: { value: 0 }, uWind: { value: 1 }, uLamp: { value: new Float32Array(LIGHTS * 4) }, uTone: { value: new Float32Array(LIGHTS * 3) }, uCone: { value: new Float32Array(4) }, uMirror: { value: null }, uSize: { value: new T.Vector2() } };
    const stone = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, side: T.DoubleSide, uniforms: u }), add = (m) => { m.frustumCulled = false; scene.add(m); return m; };
    const put = (m, i, x, y, z, turn = 0, sx = 1, sy = sx) => { dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.set(sx, sy, Math.abs(sx)); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.instanceMatrix.needsUpdate = true; };
    const many = (part, n, tone = [1, 1, 1]) => { const m = add(new T.InstancedMesh(art[part].geo, stone, n)); for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color(...tone)); return m; };
    const face = many('face', 1), side = many('side', 2), washing = many('washing', 1); put(face, 0, 0, 0, BACK); put(washing, 0, 0, 0, BACK); put(side, 0, -7.6, 0, BACK); put(side, 1, 7.6, 0, BACK, 0, -1, 1);
    const moon = many('moon', 1), shutters = many('shutter', 4), lamp = many('lamp', 1), gate = many('gate', 1), bulbs = many('bulb', 30), heaps = many('heap', 3), cans = many('can', 3);
    const wire = add(new T.InstancedMesh(Levels.dress(new T.CylinderGeometry(0.010, 0.010, 1, 5), '#1c1e28'), stone, 28));
    const signs = NEON.map((n) => {
      const on = { uOn: { value: 1 }, uBeat: { value: 1 } }, m = add(new T.Mesh(neon(n), new T.ShaderMaterial({ vertexShader: TUBE_VERTEX, fragmentShader: TUBE, uniforms: on })));
      const board = add(new T.Mesh(Levels.dress(new T.BoxGeometry(2.3, 2.3, 0.07), '#1a1d2a'), stone)); return { ...n, m, on, board, tone: new T.Color(n.color), lit: 1 };
    });
    const floor = add(new T.Mesh(new T.PlaneGeometry(16, 18).rotateX(-Math.PI / 2), new T.ShaderMaterial({ vertexShader: 'varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: FLOOR, uniforms: u }))); floor.position.z = -1;
    const rain = add(new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: RAIN_VERTEX, fragmentShader: RAIN, uniforms: u, ...OVER }), 500)); for (let k = 0; k < 500; k++) { dummy.position.set(U.hash(k, 1), U.hash(k, 2), U.hash(k, 3)); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); rain.setMatrixAt(k, dummy.matrix); } rain.renderOrder = 5;
    return { film, eye, scene, u, put, moon, shutters, lamp, gate, bulbs, wire, heaps, cans, signs, floor, rain, dummy, mirrored: film.target(true), gauge: new T.WebGLRenderTarget(LOOK_W, LOOK_H, { depthBuffer: false }), bytes: new Uint8Array(LOOK_W * LOOK_H * 4) };
  }
  const art = () => Levels.load('alley'), camera = new T.PerspectiveCamera(50, W / VIEW, 0.2, 40), mirror = new T.PerspectiveCamera(50, W / VIEW, 0.2, 40);
  const EYE = [0, 2.1, 4.1], LOOK = [0, 2.0, BACK];
  function aim(S) {
    const sway = Math.sin(S.t * 0.5) * 0.03; camera.position.set(EYE[0] + S.step + sway, EYE[1] + 0.02 * Math.sin(S.t * 0.9), EYE[2]); camera.lookAt(...LOOK); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    mirror.position.set(camera.position.x, -camera.position.y, camera.position.z); mirror.up.set(0, -1, 0); mirror.lookAt(LOOK[0], -LOOK[1], LOOK[2]); mirror.updateMatrixWorld(); mirror.projectionMatrix.copy(camera.projectionMatrix); mirror.projectionMatrix.elements[0] *= -1; mirror.projectionMatrix.elements[5] /= 1.7; mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
  }
  const screen = (x, y, z) => GL.toScreen([x, y, z], camera, 0, 0, W, VIEW) || [-99, -99];

  // A new yard: the door and the signs change places.
  function shuffle(S) {
    const r = U.rng(++S.seed * 7919), pick = (list) => list.splice(Math.floor(r() * list.length), 1)[0]; let door; do door = Math.floor(r() * 5); while (door === S.door); S.door = door;
    const hooks = HOOKS.map((_, k) => k); S.hooks = NEON.map(() => pick(hooks)); S.clutter = [0, 1, 2, 3, 4].filter((k) => k !== door).sort(() => r() - 0.5); S.beat = NEON.map(() => 0.6 + r());
  }
  function pose(G, S) {
    const { u, put } = G, lamp = u.uLamp.value, tone = u.uTone.value, x = DOORS[S.door], light = (k, px, py, pz, power, c) => { lamp.set([px, py, pz, power], k * 4); tone.set(c, k * 3); };
    u.uTime.value = S.t; let n = 0; DOORS.forEach((dx, k) => { if (k !== S.door) { put(G.shutters, n, dx, 0, BACK); n++; } });
    put(G.moon, 0, x, 0, BACK); G.lamp.visible = S.lamp > 0.01; put(G.lamp, 0, x, 3.02, BACK + 0.08); G.lamp.instanceColor.array[1] = S.lamp; G.lamp.instanceColor.needsUpdate = true;
    u.uCone.value.set([x, 3.0, BACK + 0.9, S.lamp * 1.15]); light(8, x, 2.7, BACK + 1.0, S.lamp * 0.9, [1, 0.62, 0.28]);
    G.gate.visible = S.gate > 0.01; const v = 0.50, a = Math.atan2(EYE[0] - x, EYE[2] - BACK); put(G.gate, 0, lerp(EYE[0], x, v), -4.4 * (1 - soft(S.gate)), lerp(EYE[2], BACK, v), a);
    S.clutter.slice(0, 3).forEach((d, k) => put(G.heaps, k, DOORS[d] - 0.5, 0, BACK + 0.95, k)); S.clutter.slice(1).forEach((d, k) => put(G.cans, k, DOORS[d] + 0.95, 0, BACK + 0.7, k));
    G.signs.forEach((s, i) => {
      const [hx, hy, hz, turn, size] = HOOKS[S.hooks[i]], beat = Math.sin(S.t * 3.1 * S.beat[i] + i * 2) > -0.2 ? 1 : 0.15, buzz = 0.93 + 0.07 * Math.sin(S.t * 41 + i * 5) * Math.sin(S.t * 13 + i);
      s.lit = S.lit[i]; s.on.uOn.value = s.lit * buzz; s.on.uBeat.value = beat; s.m.position.set(hx, hy, hz); s.m.rotation.y = turn; s.m.scale.setScalar(size); s.board.position.set(hx, hy, hz); s.board.rotation.y = turn; s.board.scale.setScalar(size * 0.96);
      light(i, hx + Math.sin(turn) * 0.7, hy, hz + Math.cos(turn) * 0.7, s.lit * buzz * 1.75, [s.tone.r, s.tone.g, s.tone.b]);
    });
    // two strings of bulbs from over your head to the door
    G.bulbs.visible = G.wire.visible = S.lines > 0.01; const at = (k, v) => [lerp(k ? 2.9 : -2.9, x + (k ? 0.95 : -0.95), v), lerp(4.6, 2.95, v) - 2.2 * v * (1 - v) * (1 - v * 0.4), lerp(2.2, BACK + 0.25, v)];
    if (S.lines > 0.01) {
      const p = new T.Vector3(), q = new T.Vector3(), up = new T.Vector3(0, 1, 0);
      for (let k = 0; k < 2; k++) { for (let i = 0; i < 15; i++) { const [bx, by, bz] = at(k, (i + 0.5) / 15); put(G.bulbs, k * 15 + i, bx, by - 0.02, bz, 0, 1.15); G.bulbs.instanceColor.array[(k * 15 + i) * 3 + 1] = S.lines * (0.75 + 0.25 * soft(Math.sin(S.t * 3 - i * 0.55) * 2)); }
        for (let i = 0; i < 14; i++) { p.set(...at(k, i / 14)); q.set(...at(k, (i + 1) / 14)); const d = q.clone().sub(p); G.dummy.position.copy(p).add(q).multiplyScalar(0.5); G.dummy.quaternion.setFromUnitVectors(up, d.clone().normalize()); G.dummy.scale.set(1, d.length(), 1); G.dummy.updateMatrix(); G.wire.setMatrixAt(k * 14 + i, G.dummy.matrix); } }
      G.bulbs.instanceColor.needsUpdate = G.wire.instanceMatrix.needsUpdate = true;
    }
    [0.3, 0.6, 0.88].forEach((v, k) => { const a = at(0, v), b = at(1, v); light(9 + k, (a[0] + b[0]) / 2, a[1] - 0.2, a[2], S.lines * 0.55, [1, 0.6, 0.27]); });
  }
  function render(ctx, G, S) {
    const { u, film } = G, r = GL.get(), auto = r.autoClear; r.autoClear = true;
    const reflect = (w, h) => { film.size(G.mirrored, w, h); G.floor.visible = G.rain.visible = false; u.uMirror.value = null; r.setRenderTarget(G.mirrored); r.setClearColor('#050510'); r.render(G.scene, mirror); G.floor.visible = G.rain.visible = true; u.uMirror.value = G.mirrored.texture; };
    if (S.measure) { S.measure = false; u.uSize.value.set(LOOK_W, LOOK_H); reflect(LOOK_W, LOOK_H); G.eye.develop(r, G.scene, camera, LOOK_W, LOOK_H, G.gauge, { glow: 0.5, light: 1.55 }); r.readRenderTargetPixels(G.gauge, 0, 0, LOOK_W, LOOK_H, G.bytes); S.guess = loudest(G.bytes); }
    const [pw, ph] = film.pixels(ctx, W, VIEW); u.uSize.value.set(pw, ph); reflect(Math.ceil(pw / 2), Math.ceil(ph / 2)); r.autoClear = auto;
    film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { glow: 0.62, cut: 0.85, light: 1.55, edge: 0.7 });
  }

  // The page's own guess: the spot that differs most from what is around it, in brightness and in color.
  function loudest(bytes) {
    const w = LOOK_W / 2, h = LOOK_H / 2, maps = [0, 1, 2].map(() => new Float32Array(w * h)), sums = new Float32Array((w + 1) * (h + 1)), total = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let r = 0, g = 0, b = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((LOOK_H - 1 - y * 2 - j) * LOOK_W + x * 2 + i) * 4; r += bytes[k]; g += bytes[k + 1]; b += bytes[k + 2]; } const at = y * w + x; r /= 1020; g /= 1020; b /= 1020; maps[0][at] = r * 0.3 + g * 0.59 + b * 0.11; maps[1][at] = (r - g) * 0.5; maps[2][at] = (b - (r + g) / 2) * 0.5; }
    const fill = (map) => { for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += map[y * w + x]; sums[(y + 1) * (w + 1) + x + 1] = sums[y * (w + 1) + x + 1] + row; } }, mean = (x, y, r) => { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); return (sums[y1 * (w + 1) + x1] - sums[y0 * (w + 1) + x1] - sums[y1 * (w + 1) + x0] + sums[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
    maps.forEach((map, m) => { fill(map); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = mean(x, y, 2) - mean(x, y, 11); total[y * w + x] += m ? Math.abs(d) * 0.8 : d > 0 ? d : -0.3 * d; } });
    fill(total); let best = -1, spot = [w / 2, h / 2]; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const v = mean(x, y, 2) * (1 - 0.35 * Math.hypot((x / w - 0.5) * 1.5, y / h - 0.5)); if (v > best) { best = v; spot = [x + 0.5, y + 0.5]; } }
    return [(spot[0] / w) * W, (spot[1] / h) * VIEW];
  }

  // ---------------------------------------------------------------- play
  const TOOLS = [['dim', 'Signs', (S) => (S.dim ? 'off' : 'on')], ['lamp', 'Door lamp', (S) => (S.want.lamp ? 'on' : 'off')], ['lines', 'Lights to it', (S) => (S.want.lines ? 'on' : 'off')], ['gate', 'Gate', (S) => (S.want.gate ? 'on' : 'off')]];
  const button = (k) => [8 + k * 125.2, VIEW + 7, 118, BAR - 14];
  const START = 'shut', TOUR = [[], ['lamp'], ['lamp', 'dim'], ['lamp', 'dim', 'lines', 'gate']];
  function init() { const S = { t: 0, dt: 0.016, seed: 1, step: 0, off: new Set(), dim: false, want: { lamp: false, lines: false, gate: false }, lit: NEON.map(() => 1), lamp: 0, lines: 0, gate: 0, open: 0, phase: START, clock: 0, log: [], tour: 0, mine: false, last: -99 }; shuffle(S); return S; }
  const say = (S) => { const [dx, dy] = screen(DOORS[S.door], 1.35, BACK); return [dx, dy]; };
  // What a point on the picture belongs to: the door, or the nearest sign that is lit.
  function under(S, x, y) {
    const [dx, dy] = say(S); if (Math.hypot(x - dx, (y - dy) * 0.8) < 58) return 'door'; let best = null, reach = 62;
    NEON.forEach((n, i) => { if (S.dim || S.off.has(n.name)) return; const [sx, sy] = screen(...HOOKS[S.hooks[i]]), d = Math.hypot(sx - x, sy - y); if (d < reach) { reach = d; best = n.name; } }); return best;
  }
  function blink(S) { S.phase = 'wait'; S.clock = 0; S.look = null; }
  function answer(S, x, y, own) { const what = under(S, x, y); S.look = { x, y, what, own }; S.log.push(what === 'door'); if (S.log.length > 8) S.log.shift(); S.phase = 'see'; S.clock = 0; }
  function use(S, key) { if (key === 'dim') { S.dim = !S.dim; S.off.clear(); } else S.want[key] = !S.want[key]; }
  function update(S, dt, P, I) {
    S.t += dt; S.dt = dt; S.clock += dt; const m = I.mouse;
    if (!I.auto) { if (!S.mine) { const fresh = init(); Object.assign(S, fresh, { t: S.t, seed: 40 + Math.floor(S.t * 10) % 50, mine: true, new: true }); shuffle(S); } S.last = S.t; } else if (S.mine && S.t - S.last > 25) Object.assign(S, init(), { t: S.t });
    S.step = near(S.step, P.step, 6, dt); S.lit = S.lit.map((v, i) => near(v, S.dim || S.off.has(NEON[i].name) ? 0 : 1, 9, dt));
    for (const k of ['lamp', 'lines', 'gate']) S[k] = near(S[k], S.want[k] ? 1 : 0, 7, dt);
    const click = S.mine && m.clicked && !S.new, bar = click && m.y > VIEW ? [0, 1, 2, 3, 4].find((k) => { const [x, , w] = button(k); return m.x >= x - 3 && m.x <= x + w + 3; }) : -1; S.new = false;
    const space = S.mine && (I.pressed.has('Space') || I.pressed.has('Enter')); S.hand = null;
    if (S.mine) ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((key, k) => { if (I.pressed.has(key)) use(S, TOOLS[k][0]); });
    if (bar >= 0 && bar < 4) use(S, TOOLS[bar][0]);
    const again = bar === 4 || space, ready = S.mine ? S.clock > 0.25 && (again || (click && m.y < VIEW)) : S.clock > 1.3;
    if (S.phase === 'shut') { S.open = near(S.open, 0, 14, dt); if (ready) { S.phase = 'blink'; S.clock = 0; S.measure = true; } }
    else if (S.phase === 'wait') { S.open = near(S.open, 0, 14, dt); if (S.open < 0.02 && S.clock > 0.45) { shuffle(S); S.phase = S.mine ? 'blink' : 'shut'; S.clock = 0; S.measure = true; } }
    else if (S.phase === 'blink') { S.open = clamp(Math.min(S.clock / 0.09, (BLINK + 0.18 - S.clock) / 0.09), 0, 1); if (S.clock > BLINK + 0.2) { S.phase = 'ask'; S.clock = 0; } }
    else if (S.phase === 'ask') { S.open = 0; if (!S.mine) { if (S.clock > 0.9 && S.guess) answer(S, ...S.guess, false); } else if (click && m.y < VIEW) answer(S, m.x, m.y, true); else if (space && S.clock > 0.3 && S.guess) answer(S, W / 2, VIEW / 2, true); }
    else if (S.phase === 'see') {
      S.open = near(S.open, 1, 9, dt);
      if (S.mine) { if (again && S.clock > 0.4) blink(S); else if (click && m.y < VIEW) { let hit = null, reach = 46; NEON.forEach((n, i) => { const [sx, sy] = screen(...HOOKS[S.hooks[i]]), d = Math.hypot(sx - m.x, sy - m.y); if (d < reach) { reach = d; hit = n.name; } }); if (hit) { if (S.dim) { S.dim = false; NEON.forEach((n) => S.off.add(n.name)); } if (!S.off.delete(hit)) S.off.add(hit); } } }
      else {
        // the page plays: it changes one thing at a time and blinks again
        const next = TOUR[(S.tour + 1) % TOUR.length], now = TOUR[S.tour % TOUR.length], change = next.length ? next.filter((k) => !now.includes(k)) : now, v = S.clock - 2.6;
        if (v > 0 && S.done !== S.tour) { const k = Math.min(change.length - 1, Math.floor(v / 1.1)), index = TOOLS.findIndex(([key]) => key === change[k]), [x, y, w, h] = button(index), u = soft((v - k * 1.1) / 0.5); S.hand = [lerp(S.at?.[0] ?? W / 2, x + w * 0.6, u), lerp(S.at?.[1] ?? VIEW - 60, y + h * 0.6, u)]; if ((v - k * 1.1) > 0.6 && S.used !== k) { S.used = k; use(S, change[k]); S.at = [x + w * 0.6, y + h * 0.6]; } if (v > change.length * 1.1 + 0.3) { S.done = S.tour; S.wait = S.clock; } }
        if (S.done === S.tour && S.clock > S.wait + 0.5) { S.tour++; S.used = null; S.at = null; blink(S); }
      }
    }
  }

  // ---------------------------------------------------------------- picture
  function lids(ctx, open) {
    const shut = 1 - open; if (shut < 0.005) return; const y = VIEW * 0.55;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip();
    for (const [top, k] of [[true, 0], [false, 0], [true, 1], [false, 1]]) {
      const s = top ? -1 : 1, away = open * VIEW * 0.75, edge = y + s * (away * 0.55 - 6 - k * 7), mid = y + s * (away * 1.25 - 6 - k * 7) + 26 * shut, far = top ? -10 : VIEW + 10;
      ctx.beginPath(); ctx.moveTo(-10, far); ctx.lineTo(-10, edge); ctx.quadraticCurveTo(W / 2, mid * 2 - edge, W + 10, edge); ctx.lineTo(W + 10, far); ctx.closePath();
      const g = ctx.createLinearGradient(0, top ? 0 : VIEW, 0, y); g.addColorStop(0, '#1d1220'); g.addColorStop(1, '#0a070d'); ctx.fillStyle = g; ctx.globalAlpha = k ? 1 : 0.55; ctx.fill();
    }
    if (shut > 0.97) { ctx.strokeStyle = '#3a2438'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, y); ctx.quadraticCurveTo(W / 2, y + 52, W + 10, y); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  const words = { door: 'the door', fish: 'the fish', cat: 'the cat', glass: 'the glass', bolt: 'the bolt', heart: 'the heart', arrow: 'the arrow', bowl: 'the noodles', star: 'the star' };
  function draw(ctx, S, P, w, h, I) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); const set = art();
    if (!set || !GL.ok()) { U.text(ctx, GL.ok() ? 'The signs are warming up' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    stage ||= build(set); aim(S); pose(stage, S); if (S.open > 0.001 || S.measure) render(ctx, stage, S); lids(ctx, S.open);
    const big = (line, y, color = C.ink, size = 24) => { ctx.font = U.font(size, 600); ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(line, W / 2, y); };
    if (S.phase === 'shut' && S.open < 0.05) { big('One of the doors has a moon on it.', 132); big(S.mine ? 'Tap to open your eyes for a blink.' : 'Eyes open for a blink', 166, C.yellow, 20); }
    if (S.phase === 'ask' && S.clock > 0.08) { big(S.mine ? 'What did you see first? Tap there.' : 'What was seen first?', 142); }
    const see = S.phase === 'see' && S.open > 0.5, look = S.look;
    if (see) {
      const [dx, dy] = say(S), good = look.what === 'door', color = good ? C.good : C.bad; ctx.globalAlpha = soft(S.clock * 3);
      ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -S.t * 14; U.circle(ctx, dx, dy, 46 + 2 * Math.sin(S.t * 3), null, C.good); ctx.setLineDash([]);
      if (!good) { ctx.lineWidth = 4; U.circle(ctx, look.x, look.y, 19, '#10111260', color); U.circle(ctx, look.x, look.y, 4.5, color); pill(ctx, 'first look', clamp(look.x, 60, W - 60), look.y + (Math.abs(look.x - dx) < 130 && Math.abs(look.y + 26 - dy + 80) < 30 ? -52 : 26), C.ink, { align: 'center', dot: false, size: 14 }); }
      else { ctx.lineWidth = 4; U.circle(ctx, look.x, look.y, 19, null, color); U.circle(ctx, look.x, look.y, 4.5, color); }
      if (!good) pill(ctx, 'the moon door', clamp(dx, 70, W - 70), dy - 80, C.good, { align: 'center', dot: false, size: 14 }); ctx.globalAlpha = 1;
      const what = words[look.what] || 'a wall'; pill(ctx, look.own ? `You looked at ${what}` : `The page’s guess: ${what}`, 12, 12, color, { size: 15 });
    }
    if (S.log.length && S.phase !== 'blink') S.log.forEach((ok, k) => { const x = W - 20 - (S.log.length - 1 - k) * 17; U.circle(ctx, x, 25, 8, '#101112c0'); U.circle(ctx, x, 25, 5.4, ok ? C.good : C.bad); });
    // the tools
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, BAR);
    TOOLS.forEach(([key, name, state], k) => { const [x, y, bw, bh] = button(k), on = key === 'dim' ? !S.dim : S.want[key], hot = I?.mouse?.inside && I.mouse.y > VIEW && I.mouse.x > x && I.mouse.x < x + bw; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 12); ctx.fillStyle = hot ? '#2a2d30' : C.bg2; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = on ? C.yellow : C.line; ctx.stroke(); U.circle(ctx, x + 18, y + bh / 2, 5, on ? C.yellow : null, on ? null : C.mute); U.text(ctx, name, x + 31, y + 20, C.ink, 13.5); U.text(ctx, state(S), x + 31, y + 37, on ? C.yellow : C.mute, 12.5); });
    { const [x, y, bw, bh] = button(4), live = S.mine && (S.phase === 'see' || S.phase === 'shut'); ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 12); ctx.fillStyle = live ? C.good : C.bg2; ctx.fill(); ctx.font = U.font(16, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = live ? C.bg : C.mute; ctx.fillText('Blink', x + bw / 2, y + bh / 2 + 1); ctx.textBaseline = 'alphabetic'; }
    if (S.hand) U.pointer(ctx, ...S.hand);
    const hits = S.log.filter(Boolean).length; U.captions = [{ color: C.ink, caption: S.log.length ? `${hits} of the last ${S.log.length} first looks went to the door. Turn the other signs off before you make the door brighter, then blink again.` : 'The yard changes with every blink, so you cannot know where the door is.' }];
  }

  define('composition-and-focal-point', {
    h: H, fidelity: 'playable', play: { controls: 'blink, then tap what you saw first', tap: 'Tap' },
    params: [{ k: 'step', label: 'Step to the side', min: -2.4, max: 2.4, step: 0.1, v: 0, unit: ' m' }],
    hint: 'You get one blink at a yard where a single door matters. Tap what your eyes landed on. Then change the picture and blink again: the door and the signs trade places each time, so only the composition can help you. Try the lamp over the door by itself, and then turn off what competes with it. Tap a sign to switch only that one. The bulbs are leading lines and the gate is a frame. Both are aimed at somebody who stands in the middle, so step to the side and see what is left of them.',
    modelNote: 'When you play, the only measurement is your own tap, and a tap is what you remember, not a recording of your eyes. When the page plays by itself, it guesses: it picks the spot that differs most from its surroundings in brightness and color, with a small bonus for the middle. The weights are ours. A real check is a new player and a screenshot.',
    init, update, draw,
  });
})();
