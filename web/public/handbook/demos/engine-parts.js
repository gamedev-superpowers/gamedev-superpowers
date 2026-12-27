// What a game engine does. A game runs on a machine whose parts can be pulled out one at a time, while the loop goes on.
// Two cartridges fit the same machine: a forklift and a dragon push the same boxes. Without a cartridge only gray boxes are
// left, because that is all the engine knows. The models come from media/demo-art/engines.py.
// needs: levels, crates
(() => {
  const { U, GL, Levels, Crates, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, OVER, near, pill } = Levels;
  const W = U.W, VIEW = 344, RACK = 146, H = VIEW + RACK, CELL = W / 7, TAU = Math.PI * 2;
  const PAD = [3.7, 0.9, 1.45], ARENA = [6.3, 3.9], ACT = [582, 286, 40];

  // ---------------------------------------------------------------- the parts of the machine, in the order in which the loop calls them
  const PARTS = [
    { k: 'input', name: 'Input', hue: '#6fb8ff', cell: 0 }, { k: 'forklift', name: 'Forklift', cart: true, cell: 1 }, { k: 'dragon', name: 'Dragon', cart: true, cell: 2 }, { k: 'collision', name: 'Collision', hue: '#ff6fa0', cell: 3 },
    { k: 'physics', name: 'Physics', hue: '#ff9a3c', cell: 4 }, { k: 'audio', name: 'Audio', hue: '#ffe27a', cell: 5 }, { k: 'rendering', name: 'Rendering', hue: '#4fe0c0', cell: 6 },
  ];

  // ---------------------------------------------------------------- shaders
  // Split by surface role so HLSL never flattens gradient ops across unrelated branches in one uber-shader.
  const ROOM = `vec3 room(vec3 r) { float up = r.y * 0.5 + 0.5; vec3 c = mix(uGround * 0.5, uSky * 1.5, smoothstep(0.35, 0.8, up)); c += uSunTone * 0.55 * smoothstep(0.80, 0.98, dot(r, uSun)); c += vec3(1.0, 0.85, 0.6) * 0.7 * smoothstep(0.86, 0.94, r.y) * smoothstep(0.35, 0.5, fract(r.x * 2.0)); return c; }`;
  const STAGE_HEAD = `${NOISE} ${SHADOW} varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    uniform float uFlat, uTime, uYard; uniform vec3 uSun, uSunTone, uSky, uGround, uFire;
    ${ROOM}`;
  const STAGE_LIT = `float nl = dot(N, uSun), lit = sunlit(vAt, N * sign(nl)); vec3 light = uSunTone * lit * max(nl, 0.0), shine = uSunTone * lit * pow(max(dot(N, normalize(uSun + V)), 0.0), hard) * step(0.0, nl);
      light += mix(uGround, uSky, N.y * 0.5 + 0.5) * ao; float edge = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 F = uFire - vAt; float fd = dot(F, F); light += vec3(1.0, 0.42, 0.10) * 14.0 * step(0.0, uFire.y) * max(dot(N, F / sqrt(fd)), 0.0) / (1.0 + fd);
      vec3 c = base * light + shine * gloss * 0.8; vec3 seen = room(reflect(-V, N)) * mix(0.35, 1.0, ao); c = mix(c, seen * mix(vec3(1.0), base * 1.8, 0.7), mirror) + seen * edge * gloss * 0.25; gl_FragColor = vec4(c, 1.0);`;
  const STAGE_F = `${BUMP} ${STAGE_HEAD}
    void main() {
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      float kind = floor(vKind + 0.5);
      if (kind == 2.0) { gl_FragColor = vec4(vPaint * mix(1.6, 2.6, uYard * 0.3), 1.0); return; }
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint * vTint; if (dot(N, V) < 0.0) N = -N; float ao = mix(0.22, 1.0, clamp(vLight, 0.0, 1.0)), gloss = 0.05, hard = 20.0, mirror = 0.0, bh = 0.0;
      if (kind == 7.0) { vec3 q = vOwn; ao = mix(0.55, 1.0, ao); float g = noise(vec2(q.x * 3.0 + q.z * 3.0, q.y * 46.0 + q.x * 2.0 + q.z * 2.0)) * 0.6 + noise(vec2(q.x * 9.0 - q.z * 7.0, q.y * 90.0)) * 0.4; base *= 0.66 + 0.62 * g; gloss = 0.10; }
      else if (kind == 5.0) { float n = cloudy(vAt.xy * 2.6 + vAt.z * 1.7); base *= 0.62 + 0.72 * n; bh = n * 0.03; }
      else if (kind == 1.0) { float n = noise(vOwn.xz * 7.0 + vOwn.y * 5.0); base *= 0.92 + 0.12 * n; gloss = 0.75; hard = 70.0; mirror = 0.20; }
      else if (kind == 4.0) { base *= 0.85 + 0.25 * noise(vOwn.xy * 30.0 + vOwn.z * 20.0); }
      else if (kind == 3.0) { base *= 0.75 + 0.6 * noise(vAt.xy * 5.0); }
      else if (kind == 0.0) { gloss = 0.22; hard = 28.0; base *= 0.94 + 0.10 * noise(vOwn.xz * 12.0 + vOwn.y * 9.0); }
      vec3 bn = bump(vAt, N, bh, 1.0); if (kind == 5.0) N = bn;
      ${STAGE_LIT}
    }`;
  const BOX_F = `${STAGE_HEAD}
    void main() {
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint * vTint; if (dot(N, V) < 0.0) N = -N; float kind = floor(vKind + 0.5), ao = mix(0.22, 1.0, clamp(vLight, 0.0, 1.0)), gloss = 0.05, hard = 20.0, mirror = 0.0;
      if (kind == 23.0) { vec3 q = floor(vOwn * 4.4444 + 0.001 * vNormal + 64.0); base = mix(vec3(0.40, 0.42, 0.44), vec3(0.60, 0.62, 0.64), mod(q.x + q.y + q.z, 2.0)) * vTint; }
      else if (kind == 7.0) { vec3 q = vOwn; ao = mix(0.55, 1.0, ao); float g = noise(vec2(q.x * 3.0 + q.z * 3.0, q.y * 46.0 + q.x * 2.0 + q.z * 2.0)) * 0.6 + noise(vec2(q.x * 9.0 - q.z * 7.0, q.y * 90.0)) * 0.4; base *= 0.66 + 0.62 * g; gloss = 0.10; }
      else if (kind == 1.0) { float n = noise(vOwn.xz * 7.0 + vOwn.y * 5.0); base *= 0.92 + 0.12 * n; gloss = 0.75; hard = 70.0; mirror = 0.20; }
      else if (kind == 0.0) { gloss = 0.22; hard = 28.0; base *= 0.94 + 0.10 * noise(vOwn.xz * 12.0 + vOwn.y * 9.0); }
      ${STAGE_LIT}
    }`;
  const floorShader = (body, withBump = false) => `${withBump ? BUMP : ''} ${STAGE_HEAD}
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint * vTint; if (dot(N, V) < 0.0) N = -N; float ao = mix(0.22, 1.0, clamp(vLight, 0.0, 1.0)), gloss = 0.05, hard = 20.0, mirror = 0.0;
      { ${body} }
      ${STAGE_LIT}
    }`;
  const FLOOR_F = {
    forklift: floorShader(`vec2 p = vAt.xz; float n = cloudy(p * 1.3), fine = noise(p * 34.0); base = vec3(0.170, 0.190, 0.200) * (0.55 + 0.9 * n) * (0.94 + 0.12 * fine); vec2 s = abs(fract(p / 4.0 + 0.5) - 0.5) * 4.0; float joint = smoothstep(0.0, 0.035, min(s.x, s.y)); base *= mix(0.45, 1.0, joint);
      vec2 q = abs(p - vec2(${PAD[0].toFixed(2)}, ${PAD[1].toFixed(2)})); float d = max(q.x, q.y) - ${PAD[2].toFixed(2)}, wear = smoothstep(0.25, 0.55, noise(p * 9.0) * 0.6 + n * 0.6), line = smoothstep(0.0, 0.02, 0.075 - abs(d)), stripe = step(0.5, fract((p.x + p.y) * 2.2)); base = mix(base, mix(vec3(0.95, 0.60, 0.04), vec3(0.04), stripe * step(-0.075, d) * 0.0), line * wear * 0.95); base = mix(base, base * vec3(1.35, 1.12, 0.55), step(d, -0.08) * 0.55);
      float lane = smoothstep(0.02, 0.0, abs(abs(p.x + 0.2) - 6.0) - 0.05) * step(-3.0, p.y); base = mix(base, vec3(0.80, 0.78, 0.70), lane * wear * 0.7); gloss = 0.30 * smoothstep(0.35, 0.75, n); hard = 60.0; mirror = 0.05 + 0.20 * smoothstep(0.42, 0.66, n); N = bump(vAt, N, joint * 0.01 + fine * 0.002, 1.0); ao = smoothstep(-0.3, 1.6, vAt.z + 3.6);`, true),
    dragon: floorShader(`vec2 p = vAt.xz + 0.10 * vec2(noise(vAt.xz * 1.3), noise(vAt.zx * 1.3 + 4.0)); float row = floor(p.y / 0.92); p.x += hash(vec2(row, 1.0)) * 3.0; vec2 c = vec2(floor(p.x / 1.25), row), f = vec2(fract(p.x / 1.25) * 1.25, fract(p.y / 0.92) * 0.92), e = min(f, vec2(1.25, 0.92) - f); float m = smoothstep(0.02, 0.09, min(e.x, e.y)), n = cloudy(vAt.xz * 2.2), moss = smoothstep(0.50, 0.68, cloudy(vAt.xz * 0.6 + 9.0) + (1.0 - m) * 0.20);
      base = mix(vec3(0.24, 0.215, 0.19), vec3(0.38, 0.33, 0.27), hash(c)) * (0.60 + 0.7 * n); base = mix(vec3(0.10, 0.12, 0.05), base, m); base = mix(base, vec3(0.16, 0.24, 0.07) * (0.6 + 0.8 * noise(vAt.xz * 26.0)), moss * 0.8); N = bump(vAt, N, m * 0.035 + n * 0.02, 1.0); ao = smoothstep(-0.4, 1.8, vAt.z + 3.9);`, true),
    none: floorShader(`vec2 g = abs(fract(vAt.xz) - 0.5), w = fwidth(vAt.xz); vec2 l = smoothstep(w * 1.6, vec2(0.0), 0.5 - g); base = mix(vec3(0.075, 0.080, 0.088), vec3(0.22, 0.24, 0.26), max(l.x, l.y)); float far = smoothstep(9.0, 4.5, length(vAt.xz * vec2(0.8, 1.0))); base *= far;`),
  };
  const RACK_F = `${NOISE} varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    uniform vec3 uSun, uSunTone, uSky, uGround; uniform vec4 uTubes[7];
    ${ROOM}
    void main() {
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint * vTint; if (dot(N, V) < 0.0) N = -N; float kind = floor(vKind + 0.5), ao = mix(0.22, 1.0, clamp(vLight, 0.0, 1.0)), gloss = 0.22, hard = 28.0, mirror = 0.0;
      if (kind == 1.0) { base *= 0.92 + 0.12 * noise(vOwn.xz * 7.0 + vOwn.y * 5.0); gloss = 0.75; hard = 70.0; mirror = 0.20 + 0.14 * step(vPaint.b, vPaint.r * 0.45); }
      else { base *= 0.94 + 0.10 * noise(vOwn.xz * 12.0 + vOwn.y * 9.0); }
      float nl = dot(N, uSun); vec3 light = uSunTone * max(nl, 0.0), shine = uSunTone * pow(max(dot(N, normalize(uSun + V)), 0.0), hard) * step(0.0, nl);
      light += mix(uGround, uSky, N.y * 0.5 + 0.5) * ao; float edge = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      for (int k = 0; k < 7; k++) { vec3 L = vec3(float(k) * 2.0 - 6.0, 0.95, 0.35) - vAt; float d = dot(L, L); L /= sqrt(d); vec3 tone = uTubes[k].rgb * uTubes[k].a; light += tone * 1.6 * max(dot(N, L), 0.0) / (0.35 + d); shine += tone * 2.6 * pow(max(dot(N, normalize(L + V)), 0.0), 34.0) / (0.5 + d); }
      vec3 c = base * light + shine * gloss * 0.8; vec3 seen = room(reflect(-V, N)) * mix(0.35, 1.0, ao); c = mix(c, seen * mix(vec3(1.0), base * 1.8, 0.7), mirror) + seen * edge * gloss * 0.25; gl_FragColor = vec4(c, 1.0);
    }`;
  const GLASS_V = 'varying vec3 vN, vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }';
  const GLASS_F = 'uniform vec3 uTone; uniform float uOn; varying vec3 vN, vAt; void main() { vec3 N = normalize(vN); float f = pow(1.0 - abs(N.z), 2.2), streak = smoothstep(0.10, 0.0, abs(N.x + 0.52)) * smoothstep(-0.2, 0.3, N.y + 0.4) * 0.5; vec3 c = vec3(0.55, 0.66, 0.70) * (f * 0.55 + streak) + uTone * uOn * (0.10 + f * 0.9); gl_FragColor = vec4(c, 0.05 + f * 0.25); }';
  const SIGN_F = 'uniform sampler2D uArt; uniform vec3 uTone; uniform float uOn; varying vec2 vUv; void main() { float a = texture2D(uArt, vUv).r; vec3 c = mix(vec3(0.16, 0.17, 0.18), uTone * 1.15 + 0.25 * uOn, uOn) * a; gl_FragColor = vec4(c * (0.6 + 1.5 * uOn), a * (1.0 - 0.5 * uOn)); }';
  const LABEL_F = 'uniform sampler2D uArt; uniform float uOn; varying vec2 vUv; void main() { vec3 c = pow(texture2D(uArt, vUv).rgb, vec3(2.2)); gl_FragColor = vec4(c * mix(0.45, 1.15, uOn), 1.0); }';
  // One puff per copy. The columns of its matrix hold: place and size, color and alpha, and whether it adds light.
  const PUFF_V = 'varying vec4 vDust; varying float vFire; varying vec2 vUv; void main() { vec4 a = instanceMatrix[0]; vDust = instanceMatrix[1]; vFire = instanceMatrix[2].x; vUv = position.xy; vec4 p = viewMatrix * vec4(a.xyz, 1.0); p.xy += position.xy * a.w; gl_Position = projectionMatrix * p; }';
  const PUFF_F = 'varying vec4 vDust; varying float vFire; varying vec2 vUv; void main() { float r = length(vUv) * 2.0, a = smoothstep(1.0, 0.0, r) * vDust.a; gl_FragColor = vec4(vDust.rgb * a, a * (1.0 - vFire)); }';

  function dome() { // the glass: a strip rolled around its outline
    const line = [[0.50, 0.33], [0.55, 0.45], [0.565, 0.80], [0.56, 1.10], [0.50, 1.38], [0.34, 1.58], [0.12, 1.68]], geo = new T.PlaneGeometry(1, 1, 40, line.length - 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const [r, y] = line[Math.round((p.getY(i) + 0.5) * (line.length - 1))], a = p.getX(i) * TAU; p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r); } geo.computeVertexNormals(); return geo;
  }
  // The sign in each tube, drawn as a bent neon wire.
  function sign(k) {
    return GL.canvasTex(256, 256, (c) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); const wire = (path) => { for (const [w, tone] of [[26, '#3a3a3a'], [14, '#fff']]) { c.strokeStyle = tone; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); path(c); c.stroke(); } };
      if (k === 'input') wire((g) => { const a = 34, b = 90, m = 128; g.moveTo(m - a, m - b); [[a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a], [-a, -b]].forEach(([x, y]) => g.lineTo(m + x, m + y)); });
      if (k === 'collision') wire((g) => { g.rect(40, 40, 112, 112); g.rect(104, 104, 112, 112); });
      if (k === 'physics') wire((g) => { g.moveTo(128, 34); g.lineTo(128, 190); g.moveTo(76, 142); g.lineTo(128, 194); g.lineTo(180, 142); g.moveTo(56, 226); g.lineTo(200, 226); });
      if (k === 'audio') wire((g) => { g.moveTo(44, 100); g.lineTo(80, 100); g.lineTo(126, 58); g.lineTo(126, 198); g.lineTo(80, 156); g.lineTo(44, 156); g.closePath(); g.moveTo(160, 96); g.arc(126, 128, 47, -0.75, 0.75); g.moveTo(190, 66); g.arc(126, 128, 90, -0.76, 0.76); });
      if (k === 'rendering') wire((g) => { g.roundRect(34, 54, 188, 148, 18); g.moveTo(58, 178); g.lineTo(104, 120); g.lineTo(136, 156); g.lineTo(160, 132); g.lineTo(198, 178); g.moveTo(180, 96); g.arc(166, 96, 14, 0, TAU); });
    }, { srgb: false });
  }

  // ---------------------------------------------------------------- the scene, built once
  const camera = new T.PerspectiveCamera(35, W / VIEW, 0.5, 60), eye = new T.OrthographicCamera(-7, 7, 7 * RACK / W, -7 * RACK / W, 0.1, 40);
  let stage = null;
  function build(art) {
    const phone = matchMedia('(pointer: coarse)').matches, film = Levels.studio({ shadow: phone ? 1024 : 2048 }), bench = Levels.studio({ shadow: 0 }), scene = new T.Scene(), rack = new T.Scene();
    const shared = () => ({ uTime: { value: 0 }, uWind: { value: 1 }, uFlat: { value: 0 }, uYard: { value: 0 }, uMachine: { value: 0 }, uSun: { value: new T.Vector3() }, uSunTone: { value: new T.Vector3() }, uSky: { value: new T.Vector3() }, uGround: { value: new T.Vector3() }, uFire: { value: new T.Vector3(0, -9, 0) }, uTubes: { value: PARTS.map(() => new T.Quaternion()) }, uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: film.shadowSize } });
    const u = shared(), ru = shared(), mat = (fragmentShader, uniforms = u) => new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, side: T.DoubleSide, uniforms });
    const skin = mat(STAGE_F), boxMat = mat(BOX_F), metal = mat(RACK_F, ru);
    const add = (m, to) => { m.frustumCulled = false; to.add(m); return m; }, one = (part, to, m = skin) => add(new T.Mesh(art[part].geo, m), to), joint = (part, to) => { const g = new T.Group(); g.position.set(...art[part].joint); one(part, g); to.add(g); return g; };
    const G = { film, bench, scene, rack, u, ru, skin };
    // two vehicles for one body
    G.truck = new T.Group(); one('truck', G.truck); G.driver = joint('driver', G.truck); G.forks = joint('forks', G.truck);
    G.wheels = [[-0.52, 0.52], [0.52, 0.52], [-0.52, -0.66], [0.52, -0.66]].map(([x, z]) => { const g = new T.Group(), r = new T.Group(); g.position.set(x, 0.285, -z); g.add(r); one('wheel', r); g.scale.x = Math.sign(x); G.truck.add(g); return { g, r, front: z > 0 }; }); scene.add(G.truck);
    G.beast = new T.Group(); G.dbody = new T.Group(); G.beast.add(G.dbody); one('dragon', G.dbody); G.tail = joint('tail', G.dbody); G.dhead = joint('dhead', G.dbody); G.jaw = new T.Group(); const a = art.jaw.joint, b = art.dhead.joint; G.jaw.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); one('jaw', G.jaw); G.dhead.add(G.jaw);
    G.wings = [1, -1].map((s) => { const m = new T.Group(), g = joint('dwing', m); m.scale.x = s; G.dbody.add(m); return g; }); G.legs = [[-0.40, 0.42], [0.40, 0.42], [-0.44, -0.46], [0.44, -0.46]].map(([x, z]) => { const g = new T.Group(); g.position.set(x, 0.62, -z); one('dleg', g); G.beast.add(g); return g; }); scene.add(G.beast);
    // the boxes, in three looks
    const many = (geo, n) => { const m = add(new T.InstancedMesh(geo, boxMat, n), scene); for (let i = 0; i < n; i++) m.setColorAt(i, new T.Color().setScalar(0.82 + 0.34 * U.hash(i, 4))); return m; };
    G.crates = many(art.crate.geo, 12); G.chests = many(art.chest.geo, 12); G.cubes = many(Levels.dress(new T.BoxGeometry(0.9, 0.9, 0.9), '#ffffff', 23), 13);
    // the two places, and nothing
    G.depot = new T.Group(); one('hall', G.depot); for (const x of [-4.2, 0, 4.2]) one('lamp', G.depot).position.set(x, 4.0, -1.9);
    G.yard = new T.Group(); one('yard', G.yard); G.torches = [[-2.6, 2.5, -4.72], [2.6, 2.5, -4.72]]; for (const [x, y, z] of G.torches) one('torch', G.yard).position.set(x, y, z); for (const x of [-3.8, 3.8]) one('banner', G.yard).position.set(x, 4.35, -4.70);
    const floor = (which) => add(new T.Mesh(Levels.dress(new T.PlaneGeometry(26, 18).rotateX(-Math.PI / 2).translate(0, 0, 1.5), '#ffffff', 0), mat(FLOOR_F[which])), scene); G.floors = { forklift: floor('forklift'), dragon: floor('dragon'), none: floor('none') }; scene.add(G.depot, G.yard);
    // smoke and fire
    G.cloud = add(new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ vertexShader: PUFF_V, fragmentShader: PUFF_F, ...OVER }), 270), scene); G.cloud.renderOrder = 5;
    // the sun of each place
    G.sun = new T.OrthographicCamera(-9, 9, 8, -8, 1, 34); u.uShadow.value = film.shadow.depthTexture;
    // pictures on the cartridges: the models themselves
    const label = (part) => { const t = film.target(true), cam = new T.PerspectiveCamera(25, 1.16, 0.1, 40); cam.position.set(3.9, 2.7, -5.4); cam.lookAt(0, 0.98, 0.02); cam.updateMatrixWorld(); return { t, cam, part }; }; G.labels = [label('forklift'), label('dragon')];
    // the machine
    one('rack', rack, metal); G.slots = PARTS.map((p) => {
      const g = new T.Group(); g.position.set(p.cell * 2 - 6, 0, 0); rack.add(g); const slot = { p, g, tone: new T.Color(p.hue || '#ffd58a') };
      if (p.cart) { one('cart', g, metal); slot.on = { value: 0 }; slot.label = new T.Mesh(new T.PlaneGeometry(1.06, 0.90), new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: LABEL_F, uniforms: { uArt: { value: null }, uOn: slot.on } })); slot.label.position.set(0, 0.80, 0.235); g.add(slot.label); return slot; }
      one('tube', g, metal); slot.on = { value: 1 }; const tone = { value: slot.tone };
       const shell = new T.Mesh(dome(), new T.ShaderMaterial({ vertexShader: GLASS_V, fragmentShader: GLASS_F, uniforms: { uTone: tone, uOn: slot.on }, ...OVER })); shell.renderOrder = 3; g.add(shell);
      const plate = new T.Mesh(new T.PlaneGeometry(0.86, 0.86), new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SIGN_F, uniforms: { uArt: { value: sign(p.k) }, uTone: tone, uOn: slot.on }, ...OVER })); plate.position.set(0, 0.92, 0.1); plate.renderOrder = 2; g.add(plate); return slot;
    });
    ru.uMachine.value = 1; ru.uSun.value.set(-0.35, 0.75, 0.55).normalize(); ru.uSunTone.value.set(0.55, 0.52, 0.50); ru.uSky.value.set(0.30, 0.36, 0.42); ru.uGround.value.set(0.12, 0.09, 0.08);
    eye.position.set(0, 4.35, 12.0); eye.lookAt(0, 0.34, 0); eye.updateMatrixWorld();
    return G;
  }
  const art = () => Levels.load('depot');
  const PLACES = {
    forklift: { sun: [-0.42, 0.80, 0.52], tone: [2.15, 1.72, 1.20], sky: [0.56, 0.68, 0.86], ground: [0.44, 0.36, 0.29], back: '#0b0e10' },
    dragon: { sun: [0.62, 0.62, 0.50], tone: [2.55, 1.68, 0.90], sky: [0.44, 0.56, 0.86], ground: [0.42, 0.34, 0.24], back: '#0b0e10' },
    none: { sun: [-0.30, 0.85, 0.45], tone: [1.5, 1.5, 1.5], sky: [0.42, 0.44, 0.47], ground: [0.18, 0.18, 0.19], back: '#08090a' },
  };

  // ---------------------------------------------------------------- the engine
  const STACK = []; for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) STACK.push([-2.9 + (k + r / 2) * 0.96, 0.455 + r * 0.905, -0.9]); for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) STACK.push([1.15 + (r % 2 ? 0.04 : 0), 0.455 + r * 0.905, -2.3 + k * 0.96]); STACK.push([3.7, 0.455, 0.9], [0.2, 0.455, 2.6]);
  const ahead = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];
  function fresh(S, above = 0) { // the level: where everything starts
    S.boxes.forEach((b, i) => { b.p = STACK[i].map((v, c) => v + (c === 1 ? above + (above ? i * 0.35 : 0) : 0)); b.q = [0, 0, 0, 1]; b.v.fill(0); b.w.fill(0); b.still = 0; b.axes = Crates.axes(b.q); });
    const c = S.car; c.p = [-5.0, 0.62 + above, 1.9]; c.v.fill(0); c.w.fill(0); c.still = 0; S.yaw = -1.25; S.carry = null; S.lift = S.liftTo = 0;
  }
  function init() {
    const world = new Crates.World({ rounds: 10 }), S = { t: 0, clock: 0, step: -1, mine: false, last: -99, world, on: { input: true, forklift: true, dragon: false, collision: true, physics: true, audio: true, rendering: true }, pop: {}, flare: {}, yaw: 0, speed: 0, roll: 0, lift: 0, liftTo: 0, roar: 0, gait: 0, rings: [], puffs: [], shake: 0, count: { missed: 0, touched: 0, thrown: 0 }, past: 0, cost: {}, look: 0, pulse: 0, goal: null };
    for (const p of PARTS) { S.pop[p.k] = p.k === 'dragon' ? 1 : 0; S.flare[p.k] = 0; }
    const wall = (p, half) => world.add({ p, half, friction: 0.3 }); S.floor = world.add({ p: [0, -1, 0], half: [9, 1, 7], friction: 0.8 }); wall([-ARENA[0] - 1, 3, 0], [1, 6, 7]); wall([ARENA[0] + 1, 3, 0], [1, 6, 7]); wall([0, 3, -ARENA[1] - 0.6], [9, 6, 1]); wall([0, 3, ARENA[1] + 1], [9, 6, 1]);
    S.boxes = STACK.map((p) => world.add({ p, half: [0.45, 0.45, 0.45], mass: 22, friction: 0.55, restitution: 0.12, box: true })); S.car = world.add({ half: [0.60, 0.60, 0.98], mass: 320, friction: 0 }); const y = S.car.invI[1]; S.car.invI = [0, y * 0.6, 0]; fresh(S); return S;
  }
  const game = (S) => (S.on.forklift ? 'forklift' : S.on.dragon ? 'dragon' : 'none');
  const puff = (S, p, v, life, size, tone, a, fire = 0, grow = 1) => { if (S.puffs.length < 250) S.puffs.push({ p: [...p], v: [...v], life, max: life, size, tone, a, fire, grow }); };
  function pull(S, k) {
    const { on } = S;
    if (k === 'forklift' || k === 'dragon') { const was = on[k]; on.forklift = on.dragon = false; on[k] = !was; S.carry = null; S.lift = S.liftTo = S.roar = 0; S.flare[k] = 1; S.count.thrown = 0; S.swap = 1; }
    else { on[k] = !on[k]; S.flare[k] = on[k] ? 1.6 : 0; }
    for (const b of S.boxes) b.still = 0; S.car.still = 0; S.latest = on[k] ? null : k; if (k === 'physics' || k === 'collision') S.count.touched = 0; if (k === 'audio') S.count.missed = 0;
    if (k === 'collision') { if (on.collision) { if (S.car.p[1] < 0.3 || S.boxes.some((b) => b.p[1] < 0.2)) fresh(S, 6); } else S.world.old.clear(); }
    if (k === 'rendering') { if (on.rendering) S.jump = S.past; S.past = 0; S.still = null; }
  }

  // ---------------------------------------------------------------- sound, only when somebody asks for it
  const Thud = (() => {
    let audio = null; return (speed, hue) => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch { return; } const now = audio.currentTime, o = audio.createOscillator(), g = audio.createGain(), loud = clamp(speed / 7, 0.05, 0.6); o.type = 'triangle'; o.frequency.setValueAtTime(hue, now); o.frequency.exponentialRampToValueAtTime(48, now + 0.13); g.gain.setValueAtTime(loud, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24); o.connect(g).connect(audio.destination); o.start(now); o.stop(now + 0.26); };
  })();

  // ---------------------------------------------------------------- the page plays by itself: seconds, then what it does
  const TOUR = [[5.6, 'physics'], [10.6, 'physics'], [14.5, 'collision'], [18.2, 'collision'], [22.5, 'dragon'], [31.5, 'rendering'], [35.5, 'rendering'], [39.5, 'dragon'], [44, 'forklift'], [47, null]];
  const spot = (k) => { const c = PARTS.find((p) => p.k === k).cell; return [(c + 0.5) * CELL, VIEW + 46]; };
  function drive(S, dt) { // where the page would steer: at the thickest pile, then out again
    const c = S.car.p; S.turnIn = (S.turnIn || 0) - dt; if (!S.goal || S.turnIn < 0 || Math.hypot(S.goal[0] - c[0], S.goal[1] - c[2]) < 0.9) { S.out = !S.out; S.turnIn = 4.2; if (S.out) { const live = S.boxes.filter((b) => b.p[1] > -0.5); if (live.length) { const best = live.map((b) => [b, live.filter((o) => Math.hypot(o.p[0] - b.p[0], o.p[2] - b.p[2]) < 1.5).length + b.p[1]]).sort((a, b) => b[1] - a[1])[0][0], d = Math.hypot(best.p[0] - c[0], best.p[2] - c[2]) || 1, over = 1 + 1.5 / d; S.goal = [clamp(c[0] + (best.p[0] - c[0]) * over, -5, 5), clamp(c[2] + (best.p[2] - c[2]) * over, -2.7, 2.7)]; } } else S.goal = [c[0] > 0 ? -4.9 : 4.9, c[2] > 0 ? -1.7 : 2.2]; }
    return { to: S.goal, act: S.on.dragon && S.roar <= 0 && S.boxes.some((b) => { const f = ahead(S.yaw), d = [b.p[0] - c[0], b.p[2] - c[2]], l = Math.hypot(...d); return l < 3.4 && (d[0] * f[0] + d[1] * f[2]) / l > 0.9; }) };
  }
  // A ray from the pointer to the floor.
  function ground(x, y) { const d = new T.Vector3((x / W) * 2 - 1, 1 - (y / VIEW) * 2, 0.5).unproject(camera).sub(camera.position).normalize(), k = d.y < -0.02 ? -camera.position.y / d.y : 40; return [clamp(camera.position.x + d.x * k, -6, 6), clamp(camera.position.z + d.z * k, -4, 4)]; }

  function update(S, dt, P, I) {
    S.t += dt; const m = I.mouse, { on } = S;
    if (!I.auto) { S.mine = true; S.last = S.t; } else if (S.mine && S.t - S.last > 16) { S.mine = false; S.clock = 0; S.step = -1; S.goal = null; for (const p of PARTS) if (on[p.k] !== (p.k !== 'dragon')) pull(S, p.k); fresh(S); }
    // the hand
    if (S.mine) { S.hand = null; if (m.clicked && m.y > VIEW) { pull(S, PARTS[clamp(Math.floor(m.x / CELL), 0, 6)].k); S.held = false; } else if (m.clicked) S.held = Math.hypot(m.x - ACT[0], m.y - ACT[1]) < ACT[2] + 8 ? 'act' : 'drive'; if (!m.down) S.held = false; }
    else { S.clock += dt; const next = TOUR[S.step + 1]; if (next[1] === null) { if (S.clock > next[0]) { S.clock = 0; S.step = -1; } } else { const lead = clamp((S.clock - next[0] + 1.1) / 1.0, 0, 1), to = spot(next[1]); S.hand = lead > 0 ? [lerp(330, to[0], Levels.soft(lead)), lerp(VIEW + 160, to[1], Levels.soft(lead))] : null; if (S.clock > next[0]) { pull(S, next[1]); S.step++; } } }
    // INPUT: what the player asks for
    let t0 = performance.now(); let ask = { to: null, x: 0, z: 0, act: false };
    if (S.mine) { const go = (a, b) => (I.keys.has(b) ? 1 : 0) - (I.keys.has(a) ? 1 : 0); ask = { to: S.held === 'drive' ? ground(m.x, m.y) : null, x: go('ArrowLeft', 'ArrowRight'), z: go('ArrowUp', 'ArrowDown'), act: I.pressed.has('Space') || (m.clicked && S.held === 'act') }; } else if (!S.mine) { ask = { x: 0, z: 0, ...drive(S, dt) }; }
    if (ask.to || ask.x || ask.z || ask.act) S.flare.input = Math.max(S.flare.input, 0.55); if (!on.input) ask = { to: null, x: 0, z: 0, act: false }; S.cost.input = performance.now() - t0;
    // GAME CODE: what the buttons mean in this game
    t0 = performance.now(); const which = game(S), c = S.car, fall = c.p[1] < 0.3; let want = 0, turn = 0;
    if (which !== 'none' && !fall) {
      let dir = ask.to ? [ask.to[0] - c.p[0], ask.to[1] - c.p[2]] : [ask.x, ask.z], l = Math.hypot(...dir); const top = which === 'forklift' ? 4.3 : 4.9;
      if (l > (ask.to ? 0.5 : 0.1)) { const goal = Math.atan2(-dir[0], -dir[1]); let d = goal - S.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); turn = clamp(d * 5, -2.9, 2.9); want = top * Math.max(0.12, Math.cos(d)) * (ask.to ? clamp(l / 1.6, 0.3, 1) : 1); S.flare[which] = Math.max(S.flare[which], 0.4); }
      if (which === 'forklift') {
        if (ask.act) { if (S.carry) S.liftTo = -1; else { const f = ahead(S.yaw), near1 = S.boxes.map((b) => { const d = [b.p[0] - c.p[0], b.p[2] - c.p[2]], fwd = d[0] * f[0] + d[1] * f[2], side = Math.abs(d[0] * f[2] - d[1] * f[0]); return [b, fwd, side]; }).filter(([b, fwd, side]) => b.p[1] < 0.9 && b.p[1] > 0 && fwd > 1.0 && fwd < 2.3 && side < 0.6).sort((a, b) => a[1] - b[1])[0]; S.carry = near1 ? near1[0] : null; S.liftTo = near1 ? 1 : 0; S.hop = near1 ? 0 : 0.35; } S.flare.forklift = 1; }
        S.lift = clamp(S.lift + clamp(S.liftTo - S.lift, -1.3 * dt, 1.3 * dt), 0, 1.05);
        if (S.carry) { const f = ahead(S.yaw), b = S.carry, goal = [c.p[0] + f[0] * 1.52, 0.50 + S.lift, c.p[2] + f[2] * 1.52], off = goal.map((v, i) => v - b.p[i]); b.still = 0; const l2 = Math.hypot(...off); if ((S.liftTo < 0 && (S.lift < 0.02 || off[1] < -0.12)) || l2 > 1.1) { S.carry = null; S.liftTo = 0; } else { for (let i = 0; i < 3; i++) b.v[i] = clamp(off[i] * 11, -6, 6) + c.v[i] * (i === 1 ? 0 : 1); let a = Math.atan2(b.axes[2][0], b.axes[2][2]) - S.yaw; a = a - Math.round(a / (Math.PI / 2)) * (Math.PI / 2); b.w = [b.axes[1][2] * -6, c.w[1] - a * 7, b.axes[1][0] * 6]; } }
      } else {
        S.roar = Math.max(0, S.roar - dt); if (ask.act && S.roar <= 0) { S.roar = 1.0; S.blown = false; S.flare.dragon = 1; }
        if (S.roar > 0 && S.roar < 0.8) { const f = ahead(S.yaw), mouth = [c.p[0] + f[0] * 1.35, c.p[1] + 0.98, c.p[2] + f[2] * 1.35]; if (S.roar > 0.25) for (let k = 0; k < 4; k++) { const s = 5.5 + Math.random() * 3, a = (Math.random() - 0.5) * 0.5; puff(S, mouth, [(f[0] * Math.cos(a) - f[2] * Math.sin(a)) * s, -1.6 + Math.random() * 1.6, (f[2] * Math.cos(a) + f[0] * Math.sin(a)) * s], 0.35 + Math.random() * 0.3, 0.5, Math.random() < 0.4 ? [2.4, 1.3, 0.35] : [2.2, 0.55, 0.10], 0.5, 1, 2.0); } if (!S.blown && S.roar < 0.62) { S.blown = true; S.shake = 0.6; for (const b of S.boxes) { const d = [b.p[0] - c.p[0], b.p[2] - c.p[2]], l3 = Math.hypot(...d), cos = (d[0] * f[0] + d[1] * f[2]) / l3; if (l3 < 5 && cos > 0.80 && b.p[1] > 0) { const k = (1.25 - l3 / 6) * 9; b.still = 0; b.v[0] += f[0] * k; b.v[2] += f[2] * k; b.v[1] += 2.2 + Math.random() * 2; b.w = [f[2] * k * 0.6, (Math.random() - 0.5) * 5, -f[0] * k * 0.6]; S.count.thrown++; } } } }
      }
    }
    if (which !== 'none' && !fall) { c.still = 0; const f = ahead(S.yaw), k = 1 - Math.exp(-dt * (want ? 6 : 9)); c.v[0] += (f[0] * want - c.v[0]) * k; c.v[2] += (f[2] * want - c.v[2]) * k; c.w[1] += (turn - c.w[1]) * (1 - Math.exp(-dt * 12)); } S.steer = near(S.steer || 0, turn, 8, dt); S.cost.game = performance.now() - t0;
    // COLLISION and PHYSICS
    S.world.steps = Math.max(1, Math.ceil(dt * 120)); S.world.took = [0, 0]; const before = [...c.p]; S.world.step(dt, { collide: on.collision, answer: on.physics }); [S.cost.collision, S.cost.physics] = S.world.took;
    if (!on.physics) { if (which !== 'none') { c.p[0] = clamp(c.p[0] + c.v[0] * dt, -5.6, 5.6); c.p[2] = clamp(c.p[2] + c.v[2] * dt, -3.4, 3.4); S.yaw += c.w[1] * dt; const h = S.yaw / 2; c.q = [0, Math.sin(h), 0, Math.cos(h)]; c.axes = Crates.axes(c.q); } } else S.yaw = Math.atan2(c.axes[2][0], c.axes[2][2]);
    for (const b of S.boxes) if (b.p[1] < -14) { b.p[1] = -14; b.v.fill(0); } if (c.p[1] < -14) { c.p[1] = -14; c.v.fill(0); }
    const real = S.world.hits.filter((h) => h.speed > 0.5 && (h.a.box || h.b.box) && h.b !== S.carry && h.a !== S.carry);
    // AUDIO: every new touch is a thud
    t0 = performance.now(); for (const h of real) { S.flare.collision = 1; if (on.physics) S.flare.physics = 1; S.count.touched++; if (on.audio) { S.flare.audio = 1; if (S.rings.length < 24) S.rings.push({ p: h.p, t: 0, loud: clamp(h.speed / 6, 0.25, 1) }); if (P.sound && S.mine) Thud(h.speed, 110 + 60 * U.hash(h.b.id, 2)); } else S.count.missed++; if (on.physics && h.p[1] < 0.3) for (let k = 0; k < 3; k++) puff(S, h.p, [(Math.random() - 0.5) * 2.4, 0.4 + Math.random() * 0.5, (Math.random() - 0.5) * 2.4], 0.7, 0.42, which === 'none' ? [0.25, 0.26, 0.28] : [0.62, 0.56, 0.48], 0.24, 0, 1.6); } S.cost.audio = performance.now() - t0;
    // what moves only for the eye
    const pace = Math.hypot(c.p[0] - before[0], c.p[2] - before[2]) / Math.max(dt, 1e-4); S.speed = near(S.speed, pace < 12 ? pace : 0, 14, dt); S.roll += S.speed * dt / 0.275; S.gait += S.speed * dt * 2.4; S.shake = Math.max(0, S.shake - dt * 1.8); S.hop = Math.max(0, (S.hop || 0) - dt); S.swap = Math.max(0, (S.swap || 0) - dt * 2.2);
    for (const r of S.rings) r.t += dt; S.rings = S.rings.filter((r) => r.t < 0.55); for (const q of S.puffs) { q.life -= dt; for (let i = 0; i < 3; i++) { q.p[i] += q.v[i] * dt; q.v[i] *= 1 - 2.6 * dt; } if (q.fire) q.v[1] += 2.5 * dt; } S.puffs = S.puffs.filter((q) => q.life > 0);
    S.pulse = (S.pulse + dt / 1.5) % 1; for (const p of PARTS) { S.flare[p.k] = near(S.flare[p.k], 0, 4, dt); S.pop[p.k] = near(S.pop[p.k], on[p.k] ? 0 : 1, 9, dt); } if (!on.rendering) S.past += dt; S.jump = S.jump && S.t - (S.jumpAt ||= S.t) < 3.5 ? S.jump : (S.jumpAt = 0);
  }

  // ---------------------------------------------------------------- picture
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
  function pose(G, S) {
    const { u } = G, which = game(S), c = S.car, place = PLACES[which]; u.uTime.value = S.t; u.uYard.value = which === 'dragon' ? 1 : 0; u.uSun.value.set(...place.sun).normalize(); u.uSunTone.value.set(...place.tone); u.uSky.value.set(...place.sky); u.uGround.value.set(...place.ground);
    for (const k of ['forklift', 'dragon', 'none']) G.floors[k].visible = which === k; G.depot.visible = which === 'forklift'; G.yard.visible = which === 'dragon'; G.crates.visible = which === 'forklift'; G.chests.visible = which === 'dragon'; G.cubes.visible = which === 'none'; G.truck.visible = which === 'forklift'; G.beast.visible = which === 'dragon';
    const set = which === 'forklift' ? G.crates : which === 'dragon' ? G.chests : G.cubes; S.boxes.forEach((b, i) => set.setMatrixAt(i, M.compose(V.set(...b.p), Q.set(...b.q), ONE))); if (which === 'none') set.setMatrixAt(12, M.compose(V.set(...c.p), Q.set(...c.q), new T.Vector3(1.2 / 0.9, 1.2 / 0.9, 1.96 / 0.9))); set.instanceMatrix.needsUpdate = true;
    const body = which === 'forklift' ? G.truck : G.beast; body.position.set(c.p[0], c.p[1] - 0.61, c.p[2]); body.rotation.set(0, S.yaw, 0);
    if (which === 'forklift') { const f = S.lift + (S.hop > 0 ? Math.sin((S.hop / 0.35) * Math.PI) * 0.16 : 0); G.forks.position.y = f; G.driver.rotation.set(-0.10 * Math.min(1, S.speed / 4), clamp(S.steer * 0.22, -0.6, 0.6), 0.03 * Math.sin(S.t * 9) * Math.min(1, S.speed)); for (const w of G.wheels) { w.r.rotation.x = -S.roll; w.g.rotation.y = w.front ? 0 : clamp(-S.steer * 0.16, -0.5, 0.5); } }
    if (which === 'dragon') { const go = Math.min(1, S.speed / 2.5), roar = S.roar > 0 ? Math.sin(clamp((1 - S.roar) / 0.95, 0, 1) * Math.PI) : 0, back = S.roar > 0.72 ? (1 - S.roar) / 0.28 : S.roar > 0 ? -1 : 0; G.legs.forEach((l, i) => { l.rotation.x = Math.sin(S.gait + (i % 3 ? Math.PI : 0)) * 0.55 * go; l.position.y = 0.62 + Math.max(0, Math.cos(S.gait + (i % 3 ? Math.PI : 0))) * 0.09 * go; }); G.dbody.position.y = Math.abs(Math.sin(S.gait)) * 0.07 * go + 0.012 * Math.sin(S.t * 2.2); G.dbody.rotation.z = Math.sin(S.gait) * 0.05 * go; G.dhead.rotation.set(roar * -0.16 * back + 0.03 * Math.sin(S.t * 1.7), clamp(S.steer * 0.2, -0.5, 0.5), 0); G.jaw.rotation.x = -0.05 - 0.62 * roar; G.tail.rotation.y = 0.32 * Math.sin(S.t * 2.6) - clamp(S.steer * 0.15, -0.4, 0.4); G.wings.forEach((w) => { w.rotation.z = 0.12 * Math.sin(S.t * 2.2) + 0.25 * go * Math.sin(S.gait) + roar * 0.7; w.rotation.y = 0.25 - roar * 0.3; }); }
    const f = ahead(S.yaw); if (which === 'dragon' && S.roar > 0.1 && S.roar < 0.85) u.uFire.value.set(c.p[0] + f[0] * 2.4, 1.3, c.p[2] + f[2] * 2.4); else u.uFire.value.set(0, -9, 0);
    // dust, then fire
    const raw = G.cloud.instanceMatrix.array; let k = 0; const give = (p, tone, alpha, size, fire) => { if (k >= 270) return; raw.set([...p, size, ...tone, alpha, fire], k * 16); k++; }; for (const q of S.puffs) { const life = q.life / q.max; give(q.p, q.tone, q.a * life, q.size * (1 + (1 - life) * q.grow), q.fire); } if (which === 'dragon') for (const [x, y, z] of G.torches) for (let i = 0; i < 9; i++) { const p = (S.t * 1.7 + i / 9 + x) % 1; give([x + Math.sin(S.t * 7 + i * 2) * 0.05 * p, y + 0.36 + p * 0.55, z], [2.2, 0.85 - 0.4 * p, 0.12], 0.55 * (1 - p), 0.42 * (1 - p * 0.6), 1); }
    G.cloud.count = k; G.cloud.instanceMatrix.needsUpdate = true;
    const sway = S.shake * S.shake * 0.25, lean = clamp(c.p[1] > -1 ? c.p[0] * 0.12 : 0, -0.8, 0.8); S.look = near(S.look, lean, 2, 0.016); camera.position.set(S.look + sway * Math.sin(S.t * 71), 6.3 + sway * Math.sin(S.t * 57), 11.9); camera.lookAt(S.look * 0.6, 0.75, -0.55); camera.updateMatrixWorld();
  }
  function shadow(G, r, dark, hide) { const { u } = G, was = hide.map((m) => m.visible); hide.forEach((m) => (m.visible = false)); G.sun.position.copy(u.uSun.value).multiplyScalar(17).add(V.set(0, 0, -0.4)); G.sun.lookAt(0, 0, -0.4); G.sun.updateMatrixWorld(); u.uShadowView.value.multiplyMatrices(G.sun.projectionMatrix, G.sun.matrixWorldInverse); u.uShadow.value = null; u.uFlat.value = 1; r.setRenderTarget(dark); r.clear(); r.render(G.scene, G.sun); u.uFlat.value = 0; u.uShadow.value = dark.depthTexture; hide.forEach((m, i) => (m.visible = was[i])); }
  const flats = (G) => [...Object.values(G.floors), G.depot, G.yard, G.cloud];
  function stampOne(G, r, l) { // photographs one vehicle for its cartridge
    const S = init();
    S.on.forklift = l.part === 'forklift'; S.on.dragon = !S.on.forklift; S.car.p = [0, 0.61, 0]; S.yaw = 0;
    S.boxes.forEach((b, i) => { b.p = [i % 2 ? -1.9 : 9, 0.45, i % 2 && i < 3 ? 0.7 : 40]; });
    pose(G, S); l.t.setSize(300, 258); const was = G.depot.visible; G.depot.visible = G.yard.visible = false;
    r.setClearColor(l.part === 'forklift' ? '#2f8f9f' : '#7a3f8f');
    G.film.develop(r, G.scene, l.cam, 300, 258, l.t, { before: (r2, dark) => { r2.setRenderTarget(dark); shadow(G, r2, dark, flats(G)); }, glow: 0.2, light: 1.15, edge: 0.6 });
    G.depot.visible = was; G.slots.find((s) => s.p.k === l.part).label.material.uniforms.uArt.value = l.t.texture;
  }
  function stamp(G, r) { for (const l of G.labels) stampOne(G, r, l); }
  function bench(G, S, ctx, r) {
    G.slots.forEach((s, i) => {
      const { p } = s, out = S.pop[p.k], turn = G.ru.uTubes.value[i], pass = Math.exp(-((((S.pulse * 7 - 0.5 - p.cell + 10.5) % 7) - 3.5) ** 2) * 2.2), on = (1 - out) * (0.62 + 0.38 * Math.min(1.3, S.flare[p.k]) * 1.6 + 0.30 * pass);
      if (p.cart) { s.g.position.set(p.cell * 2 - 6, -0.30 + out * 0.62, out * 0.1); s.g.rotation.set(-0.10 * out, 0, 0); s.on.value = 1 - out; turn.set(1.0, 0.78, 0.45, on * 0.28); }
      else { s.g.position.set(p.cell * 2 - 6, out * 0.52, 0); s.g.rotation.z = out * 0.16; s.on.value = on; turn.set(s.tone.r, s.tone.g, s.tone.b, on); }
    });
    r.setClearColor('#0c1012'); G.bench.shoot(ctx, G.rack, eye, 0, VIEW, W, RACK, { glow: 0.55, cut: 0.75, light: 1.2, edge: 0.2 });
    for (const p of PARTS) { const x = (p.cell + 0.5) * CELL, out = S.pop[p.k] > 0.5; ctx.textBaseline = 'middle'; U.text(ctx, p.name, x, VIEW + 116, out ? C.mute : C.ink, 14, 'center'); ctx.textBaseline = 'alphabetic'; }
    for (const [a, b, name] of [[0, 1, 'engine'], [1, 3, 'game code'], [3, 7, 'engine']]) { const x0 = a * CELL + 9, x1 = b * CELL - 9, mid = (x0 + x1) / 2, tone = name === 'engine' ? '#7fb3b8' : '#e9c07a'; ctx.font = U.font(12.5, 600); const half = ctx.measureText(name).width / 2 + 7; ctx.strokeStyle = tone; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, VIEW + 129); ctx.lineTo(x0, VIEW + 135); ctx.lineTo(mid - half, VIEW + 135); ctx.moveTo(mid + half, VIEW + 135); ctx.lineTo(x1, VIEW + 135); ctx.lineTo(x1, VIEW + 129); ctx.stroke(); ctx.globalAlpha = 1; U.text(ctx, name, mid, VIEW + 139, tone, 12, 'center'); }
  }
  const MISSING = {
    input: () => [C.blue, 'Nobody hears the buttons'], physics: (S) => [C.yellow, `${S.count.touched} ${S.count.touched === 1 ? 'touch' : 'touches'} found, and nothing answers`], collision: (S) => { const n = S.boxes.filter((b) => b.p[1] < -0.6).length; return [C.bad, n ? `Nothing can touch: ${n} boxes went through the floor` : 'Nothing can touch anything']; },
    audio: (S) => [C.yellow, `${S.count.missed} ${S.count.missed === 1 ? 'thud' : 'thuds'} nobody heard`], rendering: (S) => [C.teal, `This picture is ${S.past.toFixed(1)} s old. The game goes on`],
  };
  function words(S) {
    const { on } = S, out = Object.keys(MISSING).filter((k) => !on[k]), first = out.includes(S.latest) ? S.latest : out.at(-1); if (!on.rendering) return MISSING.rendering(S); if (first) return MISSING[first](S); if (game(S) === 'none') return [C.mute, '13 boxes and a floor. The engine knows no more'];
    if (S.jump) return [C.teal, `${S.jump.toFixed(1)} s went by without a picture`]; return on.forklift ? [C.good, `Crates on the pad: ${S.boxes.filter((b) => Math.abs(b.p[0] - PAD[0]) < PAD[2] && Math.abs(b.p[2] - PAD[1]) < PAD[2] && b.p[1] > 0).length}`] : [C.good, `Chests thrown: ${S.count.thrown}`];
  }
  function show(G, S, ctx, r) {
    const which = game(S); r.setClearColor(PLACES[which].back); const t0 = performance.now();
    G.film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { before: (r2, dark) => shadow(G, r2, dark, flats(G)), glow: 0.35, cut: 1.05, light: which === 'none' ? 1.0 : 1.08, edge: 0.7 }); S.cost.rendering = performance.now() - t0; S.flare.rendering = Math.max(S.flare.rendering, 0.12);
    // sound, as something to see
    for (const g of S.rings) { const at2 = GL.toScreen(g.p, camera, 0, 0, W, VIEW); if (!at2) continue; const k = g.t / 0.55; ctx.lineWidth = 2.4 * (1 - k); ctx.strokeStyle = `rgba(255,226,122,${0.9 * (1 - k)})`; for (const s of [0.55, 1]) { ctx.beginPath(); ctx.arc(at2[0], at2[1], 6 + 46 * g.loud * k * s, 0, TAU); ctx.stroke(); } }
    // the button is part of the game: no cartridge, no button
    if (which !== 'none') { const [x, y, q] = ACT, busy = which === 'forklift' ? !!S.carry : S.roar > 0; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fillStyle = busy ? '#ff5a4ee0' : '#101112c8'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = C.ink; ctx.stroke(); U.text(ctx, which === 'forklift' ? (S.carry ? 'Drop' : 'Lift') : 'Roar', x, y + 6, C.ink, 16, 'center'); }
    if (S.swap > 0) { ctx.fillStyle = `rgba(255,255,255,${0.75 * S.swap ** 2})`; ctx.fillRect(0, 0, W, VIEW); }
  }
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); const parts = art(); if (!parts || !GL.ok()) { U.text(ctx, GL.ok() ? 'Unpacking the machine' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    const r = GL.get(), auto = r.autoClear; r.autoClear = true; if (!stage) { stage = build(parts); }
    if (!stage.stamped) {
      if (!window.Demo.art.patient()) { stage.stamped = true; stamp(stage, r); }
      else if (stage.seen && !stage.stamping) {
        // Photograph the two cartridge labels after initial shaders compile, pausing on the GPU fence between them
        // so the first live drawImage does not flush three shadow maps and four bloom chains synchronously.
        stage.stamping = true;
        window.Demo.art.later((async () => {
          const gl = r.getContext();
          await window.Demo.art.quiet(gl);
          for (const l of stage.labels) {
            GL.now(() => stampOne(stage, r, l));
            await window.Demo.art.quiet(gl);
          }
          stage.stamped = true;
        })());
      }
      stage.seen = true;
    }
    const G = stage; pose(G, S);
    if (S.on.rendering || !S.still) { show(G, S, ctx, r); if (!S.on.rendering) { const a = ctx.getTransform().a, s = (S.still = document.createElement('canvas')); s.width = Math.round(W * a); s.height = Math.round(VIEW * a); s.getContext('2d').drawImage(ctx.canvas, 0, 0, s.width, s.height, 0, 0, s.width, s.height); } } else { ctx.drawImage(S.still, 0, 0, W, VIEW); ctx.fillStyle = '#10111240'; ctx.fillRect(0, 0, W, VIEW); }
    bench(G, S, ctx, r); r.autoClear = auto; const [tone, say] = words(S); pill(ctx, say, 12, 12, tone, { size: 15.5 }); if (S.hand) U.pointer?.(ctx, ...S.hand);
    const s = (S.mean ||= {}); for (const k of ['input', 'game', 'collision', 'physics', 'rendering']) s[k] = lerp(s[k] ?? S.cost[k] ?? 0, S.cost[k] ?? 0, 0.02); const ms = (k) => `${(s[k] || 0).toFixed(2)} ms`;
    U.captions = [{ color: tone, caption: `Work for each picture on this device, on average: game code ${ms('game')}, collision ${ms('collision')}, physics ${ms('physics')}, and ${ms('rendering')} to tell the graphics card what to draw.` }];
  }

  define('what-a-game-engine-does', {
    h: H, fidelity: 'playable', play: { controls: 'drive into the boxes, pull a part', tap: 'Tap' },
    params: [{ k: 'sound', label: 'Play the thuds out loud', type: 'bool', v: false }],
    hint: 'Hold the picture to drive toward your finger, or use the arrow keys. The round button, or Space, lifts a crate or roars. Then tap a part of the machine to pull it out while the game runs, and tap it again to put it back. The loop never stops, so you see what that one part did. Swap the cartridge: every tube stays where it is, and a forklift game becomes a dragon game. Pull the cartridge out and look at what the engine knows without a game.',
    modelNote: 'The parts are real and really stop: collision and physics are a small engine written for this page. The light that runs along the machine is slowed down, because the loop goes round about 60 times a second. The page keeps its own controls and these words working when a part is out. An engine also has parts you cannot see here, such as loading files, scenes, scripting and an editor.',
    init, update, draw,
  });
})();
