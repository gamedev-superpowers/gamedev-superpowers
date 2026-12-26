// Lighting for readability and mood. A dragon that keeps one pose, and a lantern you carry around it. The light alone decides
// whether it is a monster, a face you can read or a hole in the dark. Every other light has one job, and the page measures
// how much of the outline stands clear of what is behind it. The set comes from media/demo-art/studies.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, near, pill } = Levels;
  const W = U.W, VIEW = 400, BAR = 60, H = VIEW + BAR, EYE_W = 112, EYE_H = 70;
  const FACE = [0, 3.3, 1.15], MOON = [-4.6, 11.0, -8.2], WAY = [6.1, 0, -7.4]; // the head, the hole in the roof and the way out, in metres
  const CLEAR = 0.07; // how different, from 0 to 1 on screen, the two sides of the outline must be to count as clear

  // ---------------------------------------------------------------- shaders
  const SURFACE = `${NOISE} ${BUMP} varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    uniform vec2 uGate; uniform float uFlat, uTime, uFill, uMoonOn, uBounce, uWayOn, uWide; uniform vec3 uLamp, uLampTone, uMoon, uWay, uSkin; uniform highp sampler2D uDark, uMoonDark; uniform mat4 uDarkView, uMoonView; uniform float uDarkSize;
    float open(highp sampler2D map, mat4 view, vec3 p, vec3 N, float bias) { vec4 q = view * vec4(p + N * 0.05, 1.0); if (q.w <= 0.0) return 1.0; vec3 s = q.xyz / q.w * 0.5 + 0.5; if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
      float sum = 0.0, turn = hash(gl_FragCoord.xy) * 6.2832; mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)); vec2 tap[6] = vec2[6](vec2(-0.9, -0.3), vec2(0.4, -0.8), vec2(0.9, 0.4), vec2(-0.3, 0.9), vec2(0.1, 0.1), vec2(-0.4, -0.1)); for (int k = 0; k < 6; k++) sum += step(s.z - bias, texture2D(map, s.xy + spin * tap[k] * 2.2 / uDarkSize).r); return sum / 6.0; }
    vec4 scales(vec3 p) { vec3 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z), c = i + g; vec3 o = vec3(hash3(c), hash3(c + 17.3), hash3(c + 41.7)) * 0.75; float d = dot(g + o - f, g + o - f); if (d < a) { b = a; a = d; id = hash3(c + 5.1); } else if (d < b) b = d; } return vec4(sqrt(a), sqrt(b), id, 0.0); }
    void main() {
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; float back = dot(N, V) < 0.0 ? -1.0 : 1.0; N *= back; float kind = floor(vKind + 0.5), ao = clamp(vLight, 0.0, 1.0), gloss = 0.06, hard = 24.0, thin = 0.0, skin = step(1.5, vTint.x), fuzz = 0.0;
      if (kind == 20.0) { // the floor
        vec2 p = vAt.xz + 0.12 * vec2(noise(vAt.xz * 0.9), noise(vAt.zx * 0.9 + 4.0)); float row = floor(p.y / 1.15); p.x += hash(vec2(row, 1.0)) * 3.0; vec2 c = vec2(floor(p.x / 1.5), row), f = vec2(fract(p.x / 1.5) * 1.5, fract(p.y / 1.15) * 1.15), e = min(f, vec2(1.5, 1.15) - f); float m = smoothstep(0.0, 0.06, min(e.x, e.y)), n = cloudy(vAt.xz * 2.2);
        base = mix(vec3(0.20, 0.19, 0.20), vec3(0.31, 0.29, 0.27), hash(c)) * (0.65 + 0.6 * n) * mix(0.45, 1.0, m); N = bump(vAt, N, m * 0.03 + n * 0.03, 1.0); ao = mix(0.25, 1.0, smoothstep(0.75, 1.25, length((vAt.xz - vec2(0.2, -1.5)) / vec2(4.6, 4.2)))); gloss = 0.10; }
      else if (kind == 21.0) { // the wall of the round hall, open at the stairs
        if (dot(vAt.xz, uGate) > 0.0 && abs(vAt.x * uGate.y - vAt.z * uGate.x) < 1.25 && vAt.y < 4.3) discard; float a = atan(vAt.x, vAt.z) * 12.3; vec2 p = vec2(a, vAt.y); float row = floor(p.y / 0.62); p.x += mod(row, 2.0) * 0.62; vec2 c = vec2(floor(p.x / 1.24), row), f = vec2(fract(p.x / 1.24) * 1.24, fract(p.y / 0.62) * 0.62), e = min(f, vec2(1.24, 0.62) - f); float m = smoothstep(0.0, 0.05, min(e.x, e.y)), n = cloudy(p * 1.8);
        base = mix(vec3(0.24, 0.22, 0.215), vec3(0.34, 0.31, 0.28), hash(c)) * (0.6 + 0.7 * n) * mix(0.5, 1.0, m); N = bump(vAt, N, m * 0.05 + n * 0.05, 1.0); ao = smoothstep(-0.6, 1.8, vAt.y); }
      else if (kind == 5.0) { float n = cloudy(vOwn.xy * 3.0 + vOwn.z * 2.0); base *= 0.55 + 0.8 * n; N = bump(vAt, N, n * 0.05, 1.0); }
      else if (kind == 1.0) { gloss = 0.9; hard = 38.0; base *= 0.75; if (vPaint.b < 0.03 && vPaint.g < 0.35) { vec4 s = scales(vAt * vec3(7.0, 3.0, 7.0)); float m = smoothstep(0.02, 0.22, s.y - s.x); base *= mix(0.30, 1.0, m) * (0.75 + 0.6 * s.z); N = normalize(N + 0.5 * (vec3(hash(vec2(s.z, 1.0)), 0.5, hash(vec2(s.z, 2.0))) - 0.5)); } }
      else if (kind == 4.0) { thin = vPaint.r > 0.4 && skin > 0.5 ? 1.0 : 0.25; float n = noise(vOwn.xz * 4.0 + vOwn.y * 3.0); base *= 0.7 + 0.5 * n; if (skin > 0.5) base = mix(base, base * uSkin * 1.6, 0.35); }
      else if (skin > 0.5 && vPaint.g > vPaint.r * 1.05) { // scales
        base *= uSkin; vec3 at = vOwn * vec3(8.5, 7.0, 8.5) * uWide; float fine = 1.0 - smoothstep(0.10, 0.42, length(fwidth(at))); vec4 s = scales(at); float d = s.y - s.x, m = mix(0.75, smoothstep(0.02, 0.30, d), fine); base *= (0.70 + 0.55 * s.z) * mix(0.42, 1.0, m); N = bump(vAt, N, (m * 0.030 - s.x * 0.022) * fine, 0.75); gloss = 0.30 * m; hard = 18.0; fuzz = 1.0; }
      else if (skin > 0.5 && kind == 0.0) { float n = noise(vOwn.xy * 22.0) * 0.5 + noise(vOwn.xz * vec2(50.0, 9.0)) * 0.5; base *= 0.7 + 0.45 * n; gloss = 0.16; }
      bool eye = kind == 8.0; if (eye) { vec3 d = normalize(vOwn); float r = length(d.xy), slit = abs(d.x) / (0.24 * sqrt(max(0.0, 1.0 - d.y * d.y / 0.36)) + 0.001); float ring = 0.5 + 0.5 * sin(atan(d.y, d.x) * 40.0 + noise(d.xy * 30.0) * 5.0); base = mix(vec3(1.0, 0.72, 0.10), vec3(0.72, 0.20, 0.02), smoothstep(0.15, 0.66, r)) * (0.75 + 0.35 * ring); base *= smoothstep(0.85, 1.15, slit); base = mix(base, vec3(0.10, 0.03, 0.01), smoothstep(0.62, 0.70, r)); if (d.z < 0.0) base = vec3(0.05); gloss = 2.4; hard = 190.0; ao = max(ao, 0.6); }
      vec3 light = vec3(0.0), shine = vec3(0.0);
      // the lantern
      vec3 L = uLamp - vAt; float d2 = dot(L, L); L /= sqrt(d2); float nl = dot(N, L), lit = open(uDark, uDarkView, vAt, N * sign(nl), 0.0007), wrap = fuzz > 0.5 ? 0.08 : 0.0; vec3 lamp = uLampTone * 25.0 / (3.0 + d2);
      light += lamp * lit * max((nl + wrap) / (1.0 + wrap), 0.0); light += lamp * open(uDark, uDarkView, vAt, vec3(0.0), 0.004) * thin * max(-nl, 0.0) * vec3(1.0, 0.42, 0.22) * 0.9; shine += lamp * lit * step(0.0, nl) * pow(max(dot(N, normalize(L + V)), 0.0), hard);
      // the moon, through a hole in the roof
      vec3 m = normalize(uMoon - vec3(0.0, 2.2, -0.6)), q = vAt - uMoon; float off = length(q - m * dot(q, m)), beam = smoothstep(4.6, 3.4, off + 0.35 * noise(vAt.xz * 1.3)), ml = dot(N, m), mo = beam * open(uMoonDark, uMoonView, vAt, N * sign(ml), 0.0025); vec3 moon = vec3(0.46, 0.66, 1.0) * 4.6 * uMoonOn;
      light += moon * mo * max(ml, 0.0) + moon * mo * thin * max(-ml, 0.0) * vec3(0.7, 0.35, 0.35) * 0.6; shine += moon * mo * step(0.0, ml) * pow(max(dot(N, normalize(m + V)), 0.0), hard);
      // the air, the gold below and the way out
      light += vec3(0.30, 0.40, 0.62) * uFill * (0.65 + 0.35 * N.y) * ao;
      float over = exp(-max(vAt.y - 0.4, 0.0) * 0.42) * smoothstep(6.0, 3.0, length(vAt.xz - vec2(0.0, -1.0))); if (kind != 1.0 || vPaint.b > 0.2) light += vec3(1.0, 0.56, 0.16) * uBounce * over * pow(0.5 - 0.5 * N.y, 1.3) * mix(ao, 1.0, 0.35);
      vec3 D = uWay + vec3(0.0, 2.2, 0.0) - vAt; float e2 = dot(D, D); D /= sqrt(e2); light += vec3(1.0, 0.80, 0.52) * uWayOn * 9.0 * max(dot(N, D), 0.0) / (1.5 + e2) * mix(ao, 1.0, 0.3);
      vec3 c = base * light + shine * gloss * (kind == 1.0 ? base * 2.2 : vec3(1.0)) * mix(ao, 1.0, 0.5);
      if (kind == 1.0) c += base * (uFill * vec3(0.3, 0.4, 0.6) * 0.5 + lamp * 0.05) * (0.4 + 0.6 * pow(1.0 - max(dot(N, V), 0.0), 3.0));
      if (kind == 2.0) c = vPaint * uLampTone * 5.0; if (kind == 22.0) { float up = vOwn.y; c = mix(vec3(1.0, 0.72, 0.40), vec3(1.0, 0.93, 0.78), smoothstep(-0.8, 1.6, up)) * uWayOn * 1.15 + vec3(0.004, 0.005, 0.008); }
      gl_FragColor = vec4(c, 1.0);
    }`;
  const BEAM_V = 'varying vec3 vAt, vN; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }';
  const BEAM_F = `${NOISE} uniform float uTime, uShow; varying vec3 vAt, vN; void main() { vec3 V = normalize(cameraPosition - vAt); float edge = pow(abs(dot(normalize(vN), V)), 2.4), n = noise3(vAt * vec3(0.9, 0.35, 0.9) + vec3(0.0, uTime * 0.12, uTime * 0.07)); gl_FragColor = vec4(vec3(0.30, 0.46, 0.80) * edge * (0.45 + 0.75 * n) * smoothstep(0.0, 2.5, vAt.y) * 0.105 * uShow, 0.0); }`;

  // ---------------------------------------------------------------- the hall, built once
  const SKINS = { green: [1, 1, 1], black: [0.13, 0.115, 0.15], pale: [2.5, 1.95, 2.0] };
  let stage = null;
  function build(art) {
    const film = Levels.studio({ shadow: matchMedia('(pointer: coarse)').matches ? 768 : 1536 }), scene = new T.Scene(), dragon = new T.Group(), gauge = film.target(true);
    const moonDark = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: true }); moonDark.depthTexture = new T.DepthTexture(1024, 1024, T.UnsignedIntType);
    const u = { uTime: { value: 0 }, uWind: { value: 0 }, uFlat: { value: 0 }, uFill: { value: 0 }, uMoonOn: { value: 0 }, uBounce: { value: 0 }, uWayOn: { value: 0 }, uWide: { value: 1 }, uLamp: { value: new T.Vector3() }, uLampTone: { value: new T.Vector3() }, uMoon: { value: new T.Vector3(...MOON) }, uWay: { value: new T.Vector3(WAY[0] * 0.86, 0, WAY[2] * 0.86) }, uSkin: { value: new T.Vector3(1, 1, 1) }, uGate: { value: new T.Vector2(WAY[0], WAY[2]).normalize() }, uDark: { value: null }, uMoonDark: { value: null }, uDarkView: { value: new T.Matrix4() }, uMoonView: { value: new T.Matrix4() }, uDarkSize: { value: film.shadowSize } };
    const skin = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, side: T.DoubleSide, uniforms: u }), add = (m, to = scene) => { m.frustumCulled = false; to.add(m); return m; }, one = (part, to) => add(new T.Mesh(art[part].geo, skin), to);
    const many = (part, spots) => { const m = add(new T.InstancedMesh(art[part].geo, skin, spots.length)), o = new T.Object3D(); spots.forEach(([x, y, z, a, s = 1, sy = s], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.set(s, sy, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); return m; };
    const beast = (part) => { const m = new T.InstancedMesh(art[part].geo, skin, 1), g = new T.Group(); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, new T.Color(2, 1, 1)); add(m, g); g.position.set(...art[part].joint); dragon.add(g); return g; };
    const G = { film, scene, dragon, u, gauge, moonDark, bytes: new Uint8Array(EYE_W * EYE_H * 4), mask: new Uint8Array(EYE_W * EYE_H * 4), page: new T.WebGLRenderTarget(EYE_W, EYE_H, { depthBuffer: true }) }; scene.add(dragon);
    for (const part of ['head', 'body', 'wings', 'eyeL', 'eyeR', 'lidL', 'lidR']) G[part] = beast(part);
    G.gold = one('gold'); G.knight = one('knight'); G.knight.position.set(-2.35, 0, 3.0); G.knight.rotation.y = 2.75; G.knight.scale.setScalar(0.92); G.lantern = one('lantern');
    G.floor = add(new T.Mesh(Levels.dress(new T.CircleGeometry(16, 48).rotateX(-Math.PI / 2), '#ffffff', 20), skin)); G.wall = add(new T.Mesh(Levels.dress(new T.CylinderGeometry(12.3, 12.3, 13, 72, 1, true).translate(0, 6.4, 0), '#ffffff', 21), skin));
    const aim = Math.atan2(-WAY[0], -WAY[2]), posts = []; for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI * 2 + 0.12; posts.push([Math.sin(a) * 11.6, k === 7 ? -3.2 : 0, Math.cos(a) * 11.6, a, 1.0]); } G.posts = many('pillar', posts); G.rubble = many('rubble', [[-5.6, 0, -5.2, 0.4, 1.2], [4.8, 0, 3.9, 2.4, 0.8], [-6.6, 0, 2.6, 4.0, 1.0]]);
    G.door = one('door'); G.door.position.set(WAY[0] * 1.22, 0, WAY[2] * 1.22); G.door.rotation.y = aim; G.out = add(new T.Mesh(Levels.dress(new T.PlaneGeometry(6.5, 6.4), '#ffffff', 22), skin)); G.out.position.set(WAY[0] * 1.58, 3.1, WAY[2] * 1.58); G.out.rotation.y = aim;
    const from = new T.Vector3(...MOON), to = new T.Vector3(0, 2.2, -0.6), way = to.clone().sub(from), long = way.length() * 2.2, cone = new T.CylinderGeometry(3.0, 5.1, long, 40, 1, true).translate(0, -long / 2, 0); G.beam = add(new T.Mesh(cone, new T.ShaderMaterial({ vertexShader: BEAM_V, fragmentShader: BEAM_F, uniforms: { uTime: u.uTime, uShow: u.uMoonOn }, side: T.DoubleSide, ...Levels.OVER }))); G.beam.position.copy(from); G.beam.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), way.normalize());
    G.moon = new T.OrthographicCamera(-5.5, 5.5, 5.5, -5.5, 0.5, 24); G.moon.position.copy(from); G.moon.lookAt(to); G.moon.updateMatrixWorld(); G.moon.updateProjectionMatrix(); u.uMoonView.value.multiplyMatrices(G.moon.projectionMatrix, G.moon.matrixWorldInverse); G.lamp = new T.PerspectiveCamera(118, 1, 0.35, 26);
    return G;
  }
  const art = () => Levels.load('den'), camera = new T.PerspectiveCamera(37, W / VIEW, 0.3, 60);
  function look(S) { const a = (S.walk * Math.PI) / 180, r = 10.2, back = Math.sin(a / 2) ** 2; camera.position.set(Math.sin(a) * r, 2.35 + 2.2 * back, -0.8 + Math.cos(a) * r); camera.lookAt(0, 2.72 - 0.4 * back, -0.8 * back); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); }
  const project = (p) => GL.toScreen(p, camera, 0, 0, W, VIEW) || [-99, -99];
  // The lantern stays under the finger. Near the face it hangs in front of it, and the farther out, the farther behind.
  function carry(x, y) {
    const [fx, fy] = project(FACE), dx = (x - fx) / 290, dy = (y - fy) / (y > fy ? 430 : 190), r = Math.min(1.12, Math.hypot(dx, dy)), ahead = 4.6 * Math.cos(r * Math.PI * 0.66), eye = camera.position, way = new T.Vector3((x / W) * 2 - 1, 1 - (y / VIEW) * 2, 0.5).unproject(camera).sub(eye).normalize(), front = new T.Vector3(...FACE).sub(eye), axis = new T.Vector3(0, 0, -1).transformDirection(camera.matrixWorld), depth = (front.dot(axis) - ahead) / way.dot(axis), p = way.multiplyScalar(Math.max(2.2, depth)).add(eye);
    p.y = clamp(p.y, 0.55, 8.5); const far = Math.hypot(p.x, p.z); if (far > 9) { p.x *= 9 / far; p.z *= 9 / far; } return [p.x, p.y, p.z];
  }

  // ---------------------------------------------------------------- the lights and what they do
  const LAMPS = [['lamp', 'Lantern', 'key'], ['fill', 'Night air', 'fill'], ['moon', 'Moon', 'rim'], ['gold', 'Gold', 'bounce'], ['way', 'Stairs', 'way out']];
  const card = (k) => (k < 5 ? [6 + k * 88, VIEW + 6, 84, BAR - 12] : [446, VIEW + 6, 188, BAR - 12]);
  // The page's own tour: from this second on, these lights are lit and the lantern goes there.
  const TOUR = [[0, { on: { lamp: 1, fill: 1 }, at: [250, 352], walk: 0 }], [4.5, { at: [222, 62] }], [9, { at: [560, 60] }], [12, { on: { fill: 1 } }], [15.5, { on: { fill: 1, moon: 1 } }], [19, { on: { lamp: 1, fill: 1, moon: 1, gold: 1 }, at: [222, 62] }], [23, { on: { lamp: 1, fill: 1, moon: 1, gold: 1, way: 1 } }], [27, { walk: 150, at: [330, 60], on: { fill: 1, moon: 1, gold: 1, way: 1 } }], [35, { walk: 0, on: { lamp: 1, fill: 1, moon: 1, gold: 1, way: 1 }, at: [222, 62] }], [41, null]];
  function init() { const S = { t: 0, clock: 0, step: -1, mine: false, last: -99, on: { lamp: true, fill: true, moon: false, gold: false, way: false }, glow: { lamp: 1, fill: 1, moon: 0, gold: 0, way: 0 }, walk: 0, walkTo: 0, spot: [250, 352], hand: null, lamp: [-1, 1, 4], measured: -9, clear: 0, ratio: 1, blink: 0, gaze: [0, 0] }; look(S); S.lamp = carry(...S.spot); return S; }
  const angles = (S) => { const d = S.lamp.map((v, i) => v - FACE[i]), l = Math.hypot(...d), c = camera.position, e = [c.x - FACE[0], c.y - FACE[1], c.z - FACE[2]], m = Math.hypot(...e); return { up: (Math.asin(d[1] / l) * 180) / Math.PI, front: (Math.acos(clamp(d.reduce((s, v, i) => s + v * e[i], 0) / l / m, -1, 1)) * 180) / Math.PI }; };
  function verdict(S) {
    if (!S.on.lamp) return S.on.moon ? (S.walk > 95 ? [C.yellow, 'From this side the moon is the key'] : [C.info, 'Moon behind: an edge, but no face']) : [C.bad, S.on.fill ? 'Even light: all there, no shape' : 'No light, no dragon'];
    if (S.walk > 95) return [C.yellow, S.on.moon ? 'From this side the moon is the key' : 'Its back']; const { up, front } = angles(S);
    return front > 104 ? [C.info, 'From behind: a shape without a face'] : up < -14 ? [C.bad, 'From below: a monster'] : front < 24 ? [C.mute, 'From the front: flat'] : up > 58 ? [C.yellow, 'From above: stern'] : [C.good, 'High and to the side: a face you can read'];
  }
  const job = (S, k) => (k === 2 && S.walk > 95 ? 'key from here' : k === 0 && angles(S).front > 104 ? 'rim from here' : LAMPS[k][2]);
  function update(S, dt, P, I) {
    S.t += dt; const m = I.mouse;
    if (!I.auto) { if (!S.mine) { S.mine = true; S.hand = null; } S.last = S.t; } else if (S.mine && S.t - S.last > 22) { S.mine = false; S.clock = 0; S.step = -1; }
    if (S.mine) {
      if (m.clicked) { S.held = null; if (m.y > VIEW) { const k = [0, 1, 2, 3, 4, 5].findIndex((i) => { const [x, , w] = card(i); return m.x >= x && m.x <= x + w; }); if (k === 5) S.held = 'walk'; else if (k >= 0) S.on[LAMPS[k][0]] = !S.on[LAMPS[k][0]]; } else S.held = 'lamp'; }
      if (!m.down) S.held = null; if (S.held === 'walk') { const [x, , w] = card(5); S.walkTo = clamp((m.x - x - 14) / (w - 28), 0, 1) * 180; } if (S.held === 'lamp') { S.spot = [clamp(m.x, 8, W - 8), clamp(m.y, 14, VIEW - 14)]; S.on.lamp = true; }
      const go = (a, b) => (I.keys.has(b) ? 1 : 0) - (I.keys.has(a) ? 1 : 0); S.spot[0] = clamp(S.spot[0] + go('ArrowLeft', 'ArrowRight') * 260 * dt, 8, W - 8); S.spot[1] = clamp(S.spot[1] + go('ArrowUp', 'ArrowDown') * 220 * dt, 14, VIEW - 14);
    } else {
      S.clock += dt; const next = TOUR[S.step + 1]; if (next && S.clock >= next[0]) { if (!next[1]) { S.clock = 0; S.step = -1; } else { S.step++; const { on, at, walk } = next[1]; if (on) for (const [k] of LAMPS) S.on[k] = !!on[k]; if (at) S.goal = at; if (walk != null) S.walkTo = walk; } }
      S.goal ||= S.spot; S.spot = S.spot.map((v, i) => near(v, S.goal[i], 1.5, dt)); S.hand = S.on.lamp && S.walk < 60 ? S.spot : null;
    }
    S.walk = near(S.walk, S.walkTo, S.mine ? 9 : 1.1, dt); look(S); for (const [k] of LAMPS) S.glow[k] = near(S.glow[k], S.on[k] ? 1 : 0, 7, dt);
    const want = carry(...S.spot); S.lamp = S.lamp.map((v, i) => near(v, want[i], 11, dt)); S.flame = 1 + 0.05 * Math.sin(S.t * 13) * Math.sin(S.t * 7.1) + 0.03 * Math.sin(S.t * 29);
    const d = S.lamp.map((v, i) => v - FACE[i]), awake = S.on.lamp ? 1 : 0; S.gaze[0] = near(S.gaze[0], awake * clamp(Math.atan2(d[0], Math.max(0.6, d[2] + 1.5)), -0.5, 0.5), 5, dt); S.gaze[1] = near(S.gaze[1], awake * clamp(-Math.atan2(d[1], Math.hypot(d[0], d[2]) + 0.8), -0.32, 0.36), 5, dt); const b = S.t % 5.3; S.blink = b < 0.28 ? Math.sin((b / 0.28) * Math.PI) : 0;
  }

  // ---------------------------------------------------------------- picture
  function pose(G, S, P) {
    const { u } = G, g = S.glow; u.uTime.value = S.t; u.uFill.value = g.fill * P.fill; u.uMoonOn.value = g.moon; u.uWayOn.value = g.way; u.uLamp.value.set(...S.lamp); u.uLampTone.value.set(1, 0.66, 0.34).multiplyScalar(g.lamp * S.flame * P.lamp); u.uSkin.value.set(...SKINS[P.skin]);
    const over = [0, 0.5, -0.4].reduce((s, v, i) => s + (S.lamp[i] - v) ** 2, 0); u.uBounce.value = g.gold * (g.lamp * P.lamp * 34 / (6 + over) + g.moon * 1.0 + g.fill * P.fill * 0.35);
    const breath = Math.sin(S.t * 1.1); G.body.scale.set(1 + 0.004 * breath, 1 + 0.006 * breath, 1); for (const e of [G.eyeL, G.eyeR]) e.rotation.set(S.gaze[1], S.gaze[0], 0, 'YXZ'); for (const l of [G.lidL, G.lidR]) l.rotation.x = -0.74 + S.blink * 1.6 + S.gaze[1] * 0.4; G.lidL.rotation.z = -0.24; G.lidR.rotation.z = 0.24;
    G.lantern.position.set(...S.lamp); G.lantern.rotation.set(0.05 * Math.sin(S.t * 2.1), S.t * 0.3, 0.07 * Math.sin(S.t * 1.7)); G.lantern.scale.setScalar(clamp(camera.position.distanceTo(G.lantern.position) / 9, 0.55, 0.9)); G.lantern.visible = g.lamp > 0.05 && camera.position.distanceTo(G.lantern.position) > 3;
    G.lamp.position.set(...S.lamp); G.lamp.lookAt(0, 2.6, 0.2); G.lamp.updateMatrixWorld(); G.lamp.updateProjectionMatrix(); u.uDarkView.value.multiplyMatrices(G.lamp.projectionMatrix, G.lamp.matrixWorldInverse);
  }
  function cast(G, r, S) {
    const { u, film } = G, hide = [G.floor, G.wall, G.out, G.beam, G.lantern], was = hide.map((m) => m.visible); hide.forEach((m) => (m.visible = false)); u.uFlat.value = 1; u.uDark.value = u.uMoonDark.value = null; const draw = (to, eye) => { r.setRenderTarget(to); r.clear(); r.render(G.scene, eye); };
    if (S.glow.lamp > 0.02) draw(film.shadow, G.lamp); if (!G.cast) { draw(G.moonDark, G.moon); G.cast = true; } u.uFlat.value = 0; u.uDark.value = film.shadow.depthTexture; u.uMoonDark.value = G.moonDark.depthTexture; hide.forEach((m, i) => (m.visible = was[i]));
  }
  const LOOK = { glow: 0.42, cut: 0.95, light: 1.25, edge: 0.75 };
  // Looks along the outline of the dragon in a small copy of the picture: are both sides different enough?
  function judge(G, r, S) {
    const { u, film } = G, lantern = G.lantern.visible, rest = G.scene.children.filter((m) => m !== G.dragon && m.visible); G.lantern.visible = false; film.eye ||= Levels.studio({ shadow: 0, samples: 0 }); film.eye.develop(r, G.scene, camera, EYE_W, EYE_H, G.page, { ...LOOK, edge: 0 }); r.readRenderTargetPixels(G.page, 0, 0, EYE_W, EYE_H, G.bytes);
    rest.forEach((m) => (m.visible = false)); u.uFlat.value = 1; r.setClearColor('#000000'); r.setRenderTarget(G.page); r.clear(); r.render(G.scene, camera); r.readRenderTargetPixels(G.page, 0, 0, EYE_W, EYE_H, G.mask); u.uFlat.value = 0; rest.forEach((m) => (m.visible = true)); G.lantern.visible = lantern;
    const gray = (i) => (G.bytes[i * 4] * 0.3 + G.bytes[i * 4 + 1] * 0.59 + G.bytes[i * 4 + 2] * 0.11) / 255, on = (i) => G.mask[i * 4] > 127; let edge = 0, clear = 0; const inside = [];
    for (let y = 2; y < EYE_H - 2; y++) for (let x = 2; x < EYE_W - 2; x++) { const i = y * EYE_W + x; if (!on(i)) continue; inside.push(gray(i)); for (const s of [1, -1, EYE_W, -EYE_W]) if (!on(i + s)) { edge++; if (Math.abs(gray(i) - gray(i + s * 2)) > CLEAR || Math.abs(gray(i - s) - gray(i + s)) > CLEAR) clear++; } }
    inside.sort((a, b) => a - b); const mean = (a) => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), n = inside.length >> 2; S.clear = edge ? clear / edge : 0; S.ratio = (mean(inside.slice(-n)) + 0.01) / (mean(inside.slice(0, n)) + 0.01);
  }
  function draw(ctx, S, P, w, h) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); const parts = art();
    if (!parts || !GL.ok()) { U.text(ctx, GL.ok() ? 'Somebody is looking for the matches' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    const G = (stage ||= build(parts)), r = GL.get(), auto = r.autoClear; pose(G, S, P); r.autoClear = true; r.setClearColor('#020307'); cast(G, r, S); if (Math.abs(S.t - S.measured) > 0.3) { S.measured = S.t; judge(G, r, S); r.setClearColor('#020307'); } r.autoClear = auto;
    G.film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { ...LOOK, gray: P.gray ? 1 : 0 });
    // dust in the light of the lantern
    if (S.glow.lamp > 0.1) { const [x, y] = project(S.lamp); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; for (let k = 0; k < 34; k++) { const a = U.hash(k, 1) * 6.28 + S.t * (0.10 + 0.15 * U.hash(k, 2)), q = 26 + U.hash(k, 3) * 120, f = (1 - q / 150) * (0.5 + 0.5 * Math.sin(S.t * 1.3 + k * 2)); U.circle(ctx, x + Math.cos(a) * q, y + Math.sin(a * 0.8) * q * 0.7 - 6, 0.9, P.gray ? `rgba(200,200,200,${0.5 * f * S.glow.lamp})` : `rgba(255,190,110,${0.6 * f * S.glow.lamp})`); } ctx.restore(); }
    const [tone, words] = verdict(S); pill(ctx, words, 12, 12, tone, { size: 15 }); const c = Math.round(S.clear * 100); pill(ctx, `${c}% of its outline stands clear`, W - 12, 12, c >= 70 ? C.good : c >= 45 ? C.yellow : C.bad, { align: 'right', size: 14 });
    // a switch for every light, and the walk
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, BAR); LAMPS.forEach(([key, name], k) => { const [x, y, cw, ch] = card(k), on = S.on[key]; ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 11); ctx.fillStyle = on ? '#33302a' : C.bg2; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = on ? C.yellow : C.line; ctx.stroke(); U.text(ctx, name, x + cw / 2, y + 20, on ? C.ink : C.mute, 13.5, 'center'); U.text(ctx, on ? job(S, k) : 'off', x + cw / 2, y + 36, on ? C.yellow : C.mute, 11.5, 'center'); });
    const [x, y, cw, ch] = card(5), tx = x + 14, tw = cw - 28; ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 11); ctx.fillStyle = C.bg2; ctx.fill(); ctx.strokeStyle = S.held === 'walk' ? C.ink : C.line; ctx.stroke(); U.text(ctx, 'Walk around it', tx, y + 19, C.ink, 13.5); U.text(ctx, `${Math.round(S.walk)}°`, x + cw - 14, y + 19, C.mute, 13, 'right'); ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(tx, y + ch - 15, tw, 4, 2); ctx.fill(); U.circle(ctx, tx + (S.walk / 180) * tw, y + ch - 13, 7, C.ink, C.bg);
    if (S.hand) U.pointer(ctx, S.hand[0] + 4, S.hand[1] + 8);
    U.captions = [{ color: tone, caption: `The brightest quarter of the dragon is ${S.ratio < 10 ? S.ratio.toFixed(1) : Math.round(S.ratio)} times as bright on screen as the darkest quarter. Its pose never changes. Only its eyes follow the lantern.` }];
  }

  define('lighting-for-readability-and-mood', {
    h: H, fidelity: 'playable', play: { controls: 'carry the lantern', tap: 'Tap' },
    params: [{ k: 'fill', label: 'How bright the night air is', min: 0, max: 3, step: 0.05, v: 0.2 }, { k: 'lamp', label: 'How bright the lantern is', min: 0.3, max: 2.5, step: 0.05, v: 1 }, { k: 'skin', label: 'Dragon', type: 'select', options: ['green', 'black', 'pale'], v: 'green' }, { k: 'gray', label: 'Look in grayscale', type: 'bool', v: false }],
    hint: 'Drag the lantern. Under the chin it makes a monster. High and to one side you can read the face, and the dragon has not changed at all. Then put the lantern out and light one lamp at a time: the air fills the shadows, the moon draws the edge, the gold throws light up from below, the stairs show the way out. When it looks right, walk around it: from behind, the moon is no longer a rim but the main light. Try the black dragon last.',
    modelNote: 'The words monster and stern are ours, and so are the angles where they change. The outline is measured in a small gray copy of the picture: a point counts as clear when the two sides differ by more than 7% of full white. Bounced light is one soft light from the gold that grows with what falls on it, not traced light. Real films and games bend these jobs all the time.',
    init, update, draw,
  });
})();
