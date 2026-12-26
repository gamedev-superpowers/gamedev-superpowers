// needs: glow
// Learning from postmortems: every bottle on this sea is one of the 155 postmortems of a real study. You guess how many
// of them name a problem, and the bottles that do sail to one side. Then the camera goes under the water, to the games
// that sank and sent no bottle, and shows how far each number could be off once they count too.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { pill, light, DOT } = Glow;
  const W = U.W, VIEW = 408, PANEL = 158, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the numbers
  // Shares given in the text of Washburn et al. 2016, "What Went Right and What Went Wrong".
  const BOTTLES = 155, MOST = 3;
  const TOPICS = [
    { name: 'Schedule', side: 'went wrong', share: 0.25, claim: 'say the schedule went wrong', ask: 'How many say the schedule went wrong?' },
    { name: 'Obstacles', side: 'got in the way', share: 0.37, claim: 'say they hit obstacles', ask: 'How many hit obstacles, like a team of strangers?' },
    { name: 'Process', side: 'went wrong', share: 0.24, claim: 'say their process went wrong', ask: 'How many say the way they worked went wrong?' },
    { name: 'Design', side: 'went wrong', share: 0.22, claim: 'say the design went wrong', ask: 'How many say the game design went wrong?' },
    { name: 'Design', side: 'went right', share: 0.50, claim: 'say the design went right', ask: 'And how many say the game design went right?' },
  ];
  // If `lost` silent games stand behind each bottle, none or all of them may have had the problem.
  const range = (share, lost) => [share / (1 + lost), (share + lost) / (1 + lost)];
  const percent = (v) => `${Math.round(v * 100)}%`;
  // Which bottle says what is not in the study, so it is drawn at random with the right totals.
  const SAYS = TOPICS.map(({ share }, k) => {
    const random = U.rng(41 + k * 7), order = Array.from({ length: BOTTLES }, (_, i) => i).sort(() => random() - 0.5), says = Array(BOTTLES).fill(false);
    order.slice(0, Math.round(share * BOTTLES)).forEach((i) => { says[i] = true; });
    return says;
  });

  // ---------------------------------------------------------------- the camera
  const LENS = 40, NEAR = 0.4, FLOOR = -9;
  const STOPS = [
    { at: 0, eye: [0, 5.2, 10.4], look: [0, 0.35, -6] },
    { at: 0.36, eye: [0, 0.55, 10.4], look: [0, 0.45, -6] },
    { at: 0.62, eye: [0, -0.03, 10.4], look: [0, -0.25, -6] },
    { at: 0.76, eye: [0, -0.7, 10.4], look: [0, -1.2, -6] },
    { at: 1, eye: [0, -4.5, 10.2], look: [0, -5.25, -4] },
  ];
  function lens(dive) {
    const k = Math.max(1, STOPS.findIndex((s) => dive <= s.at)), a = STOPS[k - 1], b = STOPS[k], u = ease((dive - a.at) / (b.at - a.at)), mix = (p, q) => p.map((v, j) => lerp(v, q[j], u));
    return { eye: mix(a.eye, b.eye), look: mix(a.look, b.look) };
  }
  const ZOOM = 1 / Math.tan(LENS / 2 * Math.PI / 180), WIDE = W / VIEW;
  // Every place of the raft is chosen on the screen, so that one percent of the width is one percent of the bottles.
  const BERTHS = (() => {
    const { eye, look } = STOPS[0], f = look.map((v, k) => v - eye[k]), len = Math.hypot(...f), fy = f[1] / len, fz = f[2] / len;
    return Array.from({ length: BOTTLES }, (_, i) => {
      const x = ((i + 0.5) / BOTTLES * 2 - 1) * WIDE / ZOOM, deep = (i * 0.6180339) % 1, y = lerp(-0.88, 0.30, deep) / ZOOM, down = fy - y * fz, away = -fz - y * fy, k = -eye[1] / down;
      return { x: x * k, z: eye[2] - away * k, size: 0.80 * Math.pow(k / 10, 0.6) };
    });
  })();

  // ---------------------------------------------------------------- light and water
  const SEA = `${Glow.NOISE}
    uniform float uTime, uBeam; uniform vec3 uEye, uLook, uTorch;
    const vec4 WAVES[4] = vec4[4](vec4(0.30, 0.52, 0.9, 0.105), vec4(-0.62, 0.45, 1.25, 0.06), vec4(1.1, 0.35, 1.6, 0.04), vec4(-0.5, 1.7, 2.1, 0.026));
    float wave(vec2 p) { float h = 0.0; for (int k = 0; k < 4; k++) h += WAVES[k].w * sin(dot(p, WAVES[k].xy) + uTime * WAVES[k].z); return h; }
    vec2 slope(vec2 p) { vec2 s = vec2(0.0); for (int k = 0; k < 4; k++) s += WAVES[k].xy * WAVES[k].w * cos(dot(p, WAVES[k].xy) + uTime * WAVES[k].z); return s; }
    vec3 sky(vec3 d) {
      float up = max(d.y, 0.0), side = d.x * 0.9;
      vec3 c = mix(vec3(0.62, 0.19, 0.17), vec3(0.15, 0.075, 0.27), smoothstep(0.0, 0.15, up)); c = mix(c, vec3(0.012, 0.024, 0.10), smoothstep(0.08, 0.50, up));
      float sun = exp(-side * side * 9.0 - up * 15.0); c += vec3(1.9, 0.72, 0.20) * sun;
      vec2 q = vec2(d.x / (up + 0.13), 1.0 / (up + 0.13)); float puff = fbm(q * vec2(0.8, 1.5) + vec2(uTime * 0.012, 3.0));
      c = mix(c, mix(vec3(0.10, 0.06, 0.16), vec3(1.1, 0.30, 0.20), exp(-up * 7.0) * (0.35 + 0.65 * exp(-side * side * 3.0))), smoothstep(0.52, 0.74, puff) * smoothstep(0.015, 0.09, up) * 0.8);
      return c;
    }
    vec3 stars(vec3 d) { vec2 p = d.xy / max(-d.z, 0.2) * 95.0, i = floor(p); float h = hash(i), r = length(fract(p) - 0.5 - 0.3 * (vec2(hash(i + 7.0), hash(i + 3.0)) - 0.5)); return vec3(0.9, 0.95, 1.2) * step(0.955, h) * smoothstep(0.17, 0.0, r) * (0.45 + 0.55 * sin(uTime * (1.0 + h * 2.0) + h * 90.0)) * smoothstep(0.12, 0.42, d.y) * 1.3; }
    vec3 haze(vec3 d) { return sky(vec3(d.x, 0.05, d.z)) * 0.36 + vec3(0.0, 0.012, 0.03); } // the sea far away
    // How far the lens point of this pixel is above the water. Below zero, everything is seen through the sea.
    float lens(vec3 way) { vec3 near = uEye + way * (${NEAR.toFixed(2)} / dot(way, uLook)); return near.y - wave(near.xz); }
    vec3 deep(vec3 way) { float up = way.y * 0.5 + 0.5, ray = fbm(vec2(way.x / (abs(way.y) + 0.6) * 5.0, uTime * 0.06)) ; return mix(vec3(0.002, 0.012, 0.030), vec3(0.02, 0.17, 0.24), pow(up, 3.0) * 1.9) * (0.72 + 0.56 * ray * smoothstep(0.1, 0.7, up)); }
    vec3 through(vec3 c, vec3 at) {
      vec3 way = at - uEye; float far = length(way); way /= far; float over = lens(way);
      if (over < 0.0) { float beam = pow(fbm(vec2(way.x / (1.25 - way.y) * 11.0 - way.y * 2.5, uTime * 0.07)), 2.6) * smoothstep(-0.45, 0.35, way.y); c = c * exp(-far * vec3(0.13, 0.052, 0.045)) + (deep(way) + vec3(0.05, 0.26, 0.28) * beam) * (1.0 - exp(-far * 0.075)) + vec3(1.0, 0.8, 0.45) * uBeam * 0.045 * smoothstep(0.962, 1.0, dot(way, uTorch)); }
      return c + vec3(0.7, 0.9, 1.0) * smoothstep(0.0035, 0.0, abs(over)) * 0.22;
    }`;
  const SKY = 'uniform mat4 uTurn; void main() { vec3 d = normalize((uTurn * vec4((vAt * 2.0 - 1.0) * uSpread, -1.0, 0.0)).xyz); vec3 c = d.y > 0.0 ? sky(d) + stars(d) : haze(d); gl_FragColor = vec4(through(c, uEye + d * 90.0), 1.0); }';
  const WATER_VERT = `varying vec3 vSpot; ${SEA} void main() { vec2 q = position.xy; vec2 p = sign(q) * pow(abs(q), vec2(2.5)) * 118.0 + vec2(uEye.x, uEye.z - 3.0); vSpot = vec3(p.x, wave(p), p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0); }`;
  const WATER_FRAG = `varying vec3 vSpot; ${SEA}
    void main() {
      vec3 way = vSpot - uEye; float far = length(way); way /= far;
      vec2 s = slope(vSpot.xz), p = vSpot.xz; float fine = exp(-far * 0.045);
      vec2 a = p * 2.3 + vec2(uTime * 0.35, uTime * 0.2), b = p * 5.1 - vec2(uTime * 0.3, uTime * 0.5); const float e = 0.08;
      s += fine * 0.10 * (vec2(noise(a + vec2(e, 0.0)) - noise(a), noise(a + vec2(0.0, e)) - noise(a)) + 0.6 * vec2(noise(b + vec2(e, 0.0)) - noise(b), noise(b + vec2(0.0, e)) - noise(b))) / e;
      vec3 N = normalize(vec3(-s.x, 1.0, -s.y)), c;
      if (way.y < 0.0 || lens(way) > 0.0) {
        float face = max(dot(N, -way), 0.0), F = 0.02 + 0.98 * pow(1.0 - face, 5.0); vec3 R = reflect(way, N); R.y = abs(R.y) + 0.01;
        c = mix(vec3(0.004, 0.030, 0.052) + vec3(0.01, 0.07, 0.075) * smoothstep(-0.1, 0.22, vSpot.y), sky(normalize(R)), F);
        c = mix(c, haze(way), smoothstep(26.0, 105.0, far));
      } else {
        vec3 down = -N, R = refract(way, down, 1.33); float face = max(dot(down, -way), 0.0), F = 0.02 + 0.98 * pow(1.0 - face, 5.0);
        c = dot(R, R) < 0.01 ? deep(vec3(way.x, -way.y, way.z)) * 1.7 : mix((sky(R) * 1.1 + vec3(0.05, 0.20, 0.24)), deep(vec3(way.x, -way.y, way.z)), F);
      }
      gl_FragColor = vec4(through(c, vSpot), 1.0);
    }`;
  // Bottles ride the waves in the vertex shader. Their matrix holds the place (x, z, turn, size), how brightly the letter glows, and a seed.
  const FLOAT = `attribute vec3 color; varying vec3 vSpot, vNormal2, vPaint; varying vec2 vSay; varying float vTall; ${SEA}
    void main() {
      vec4 aBerth = instanceMatrix[0]; vec2 aSay = instanceMatrix[1].xy;
      float rock = sin(uTime * 1.3 + aSay.y * 40.0) * 0.12, lean = 1.12 + rock; vec3 p = position * aBerth.w, n = normal; float cl = cos(lean), sl = sin(lean), ct = cos(aBerth.z), st = sin(aBerth.z);
      p = vec3(p.x * cl + p.y * sl, p.y * cl - p.x * sl, p.z); n = vec3(n.x * cl + n.y * sl, n.y * cl - n.x * sl, n.z);
      p = vec3(p.x * ct + p.z * st, p.y, p.z * ct - p.x * st); n = vec3(n.x * ct + n.z * st, n.y, n.z * ct - n.x * st);
      vec2 s = slope(aBerth.xy); p.y += dot(p.xz, s); vSpot = vec3(aBerth.x + p.x, wave(aBerth.xy) + p.y + 0.09 * aBerth.w, aBerth.y + p.z);
      vNormal2 = normalize(n); vPaint = color; vSay = aSay; vTall = position.y; gl_Position = projectionMatrix * viewMatrix * vec4(vSpot, 1.0);
    }`;
  const LETTER = `varying vec3 vSpot, vNormal2, vPaint; varying vec2 vSay; varying float vTall; ${SEA} uniform vec3 uLit;
    void main() { float sun = max(dot(vNormal2, normalize(vec3(0.0, 0.35, -1.0))), 0.0), top = vNormal2.y * 0.5 + 0.5; vec3 c = vPaint * (vec3(0.16, 0.17, 0.34) * top + vec3(1.0, 0.42, 0.20) * sun * 0.7 + 0.04); c = mix(c, vPaint * uLit * (0.35 + 0.55 * top), vSay.x); gl_FragColor = vec4(through(c, vSpot), 1.0); }`;
  const GLASS = `varying vec3 vSpot, vNormal2, vPaint; varying vec2 vSay; varying float vTall; ${SEA} uniform vec3 uLit;
    void main() {
      vec3 way = normalize(vSpot - uEye), N = normalize(vNormal2); if (dot(N, way) > 0.0) N = -N; float edge = pow(1.0 - max(dot(N, -way), 0.0), 2.2); vec3 R = reflect(way, N);
      vec3 shine = R.y > 0.0 ? sky(R) : vec3(0.01, 0.05, 0.07); float glint = pow(max(dot(R, normalize(vec3(-0.35, 0.5, -1.0))), 0.0), 60.0);
      vec3 tint = mix(vec3(0.10, 0.34, 0.26), vec3(0.12, 0.27, 0.40), step(0.5, fract(vSay.y * 7.0))), c = shine * (0.10 + 0.9 * edge) + vec3(2.4, 1.7, 1.2) * glint + tint * 0.16 * (0.4 + edge) + uLit * vSay.x * (0.05 + 0.5 * edge);
      float a = 0.16 + 0.62 * edge; gl_FragColor = vec4(through(c, vSpot), a);
    }`;
  const SOLID = `attribute float glow; attribute vec3 color; varying vec3 vSpot, vNormal2, vPaint; ${SEA} void main() { vec4 p = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
      #endif
      vSpot = p.xyz; vNormal2 = normalize(n); vPaint = color; gl_Position = projectionMatrix * viewMatrix * p; }`;
  // Everything on the ground: light from above, moving caustics, and a skin of green on what faces up.
  const SUNK = `varying vec3 vSpot, vNormal2, vPaint; ${SEA}
    float web(vec2 p) { float a = noise(p + vec2(uTime * 0.23, 0.0)), b = noise(p * 1.3 - vec2(0.0, uTime * 0.19) + 9.0); return pow(1.0 - abs(a - b) * 1.6, 9.0); }
    void main() {
      float top = max(vNormal2.y, 0.0), skin = fbm(vSpot.xz * 1.7 + vSpot.y), side = vNormal2.y * 0.5 + 0.5; vec3 base = mix(vPaint, vec3(0.10, 0.26, 0.15), smoothstep(0.35, 0.75, skin) * smoothstep(0.1, 0.9, top) * 0.65) * (0.75 + 0.5 * skin);
      vec3 c = base * (vec3(0.10, 0.22, 0.30) * side + vec3(0.62, 0.90, 0.80) * top * (0.18 + 1.6 * web(vSpot.xz * 0.9)) + vec3(0.34, 0.36, 0.34) * max(dot(vNormal2, vec3(0.5, 0.2, 0.84)), 0.0));
      vec3 lit = vSpot - uEye; float d = length(lit); lit /= d; c += mix(vPaint, base, 0.45) * vec3(2.6, 1.9, 1.05) * uBeam * smoothstep(0.962, 0.990, dot(lit, uTorch)) * (0.25 + max(dot(vNormal2, -lit), 0.0)) * 2.5 / (1.0 + d * d * 0.012);
      gl_FragColor = vec4(through(c * 1.7, vSpot), 1.0);
    }`;

  // ---------------------------------------------------------------- shapes
  function bottleShapes() {
    const glass = new Glow.Solid(), inside = new Glow.Solid(), pale = light('#ffeecb'), cork = light('#a98a5e');
    glass.turned([[0, -0.52], [0.17, -0.52], [0.215, -0.47], [0.22, -0.1], [0.215, 0.16], [0.14, 0.31], [0.078, 0.40], [0.072, 0.60], [0.095, 0.62], [0.095, 0.66]], 14, [1, 1, 1]);
    inside.turned([[0, -0.40], [0.105, -0.40], [0.11, -0.38], [0.11, 0.17], [0.105, 0.19], [0.05, 0.17]], 10, pale).turned([[0.119, -0.14], [0.119, -0.09]], 10, light('#c9502f')).turned([[0.066, 0.56], [0.075, 0.72], [0, 0.73]], 8, cork);
    return [glass.build(), inside.build()];
  }
  // Three wrecks: a hull with a snapped mast, a bow that broke off, and bare ribs.
  function wreckShapes() {
    const wood = light('#8a6a48'), dark = light('#54402f'), pale = light('#b39a76');
    const hull = (s, from, to) => {
      const ring = (u) => { const w = 0.62 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 1.02), 2.6)), 0.6), keel = -0.42 + 0.30 * Math.pow(Math.abs(u), 3); return { x: u * 1.9, w, keel, rim: 0.30 + 0.26 * u * u }; };
      const n = 9; for (let k = 0; k < n; k++) for (const z of [1, -1]) {
        const a = ring(lerp(from, to, k / n)), b = ring(lerp(from, to, (k + 1) / n)), rows = 4; if (k === 4 && z > 0) continue;
        for (let r = 0; r < rows; r++) { const at = (q, v) => { const u = v / rows; return [q.x, lerp(q.keel, q.rim, u), z * q.w * Math.pow(u, 0.55)]; }, tint = r % 2 ? wood : dark; for (const side of [1, -1]) { s.middle = [(a.x + b.x) / 2, 0, side * z * 20 ? (side > 0 ? 0 : z * 20) : 0]; s.face([at(a, r), at(b, r), at(b, r + 1), at(a, r + 1)], tint); } }
      }
      s.middle = [0, 0, 0];
    };
    const one = new Glow.Solid(); hull(one, -1, 1); one.box(-0.55, 0.12, 0, 1.0, 0.05, 0.9, pale, { bevel: 0.01 }).box(0.75, 0.16, 0, 0.8, 0.05, 0.8, pale, { bevel: 0.01 }).box(-1.35, 0.55, 0, 0.7, 0.45, 0.62, wood, { bevel: 0.03, top: 0.9 }).box(0.1, 0.72, 0, 0.12, 1.3, 0.12, dark, { bevel: 0.02 });
    one.move(0.1, 1.33, 0); one.tube([[0, 0, 0, 0.055, 0.055], [0.9, -0.55, 0.35, 0.04, 0.04], [1.5, -0.95, 0.6, 0.02, 0.02]], 5, () => dark); one.move();
    const two = new Glow.Solid(); hull(two, -0.05, 1); two.box(0.9, 0.18, 0, 0.9, 0.05, 0.7, pale, { bevel: 0.01 }); two.tube([[1.6, 0.42, 0, 0.05, 0.05], [2.6, 0.95, 0, 0.025, 0.025]], 5, () => dark);
    const three = new Glow.Solid(); three.box(0, -0.36, 0, 3.3, 0.12, 0.12, dark, { bevel: 0.02 }); for (let k = 0; k < 9; k++) { const u = (k / 8 * 2 - 1) * 0.88, w = 0.62 * Math.sqrt(1 - u * u * 0.8); if (k === 5) continue; for (const z of [1, -1]) { const tall = 0.45 + 0.4 * U.hash(k, z + 2); for (let q = 0; q < 6; q++) {
        const p = (v, x, d) => [u * 1.8 + x * 0.05, -0.38 + v * tall + d * 0.02, z * (w * Math.pow(v, 0.5) + d * 0.045)], a = q / 6, b = (q + 1) / 6, ring = (v) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, d]) => p(v, x, d)), A = ring(a), B = ring(b); three.middle = p((a + b) / 2, 0, 0);
        for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; three.face([A[e], A[f], B[f], B[e]], q > 3 ? wood : dark); } if (q === 5) three.face(B, pale);
      } three.middle = [0, 0, 0]; } }
    return [one, two, three].map((s) => s.build());
  }
  const ground = (x, z) => FLOOR + 0.55 * U.noise1(x * 0.21 + 3, 4) + 0.5 * U.noise1(z * 0.19 + x * 0.07, 9) + 0.12 * U.noise1(x * 0.9 + z * 0.5, 2);
  // Where the wrecks lie. The first 155 are spread as wide as all of them, so the field gets denser and not larger.
  const GRAVES = Array.from({ length: BOTTLES * MOST }, (_, i) => {
    const r = (s) => U.hash(i, 77, s), a = ((i * 0.7548777) % 1 - 0.5), b = (i * 0.5698403) % 1, z = 5.2 - Math.pow(b, 1.12) * 46, x = a * (15 + (5.2 - z) * 1.15) + (r(1) - 0.5) * 0.8;
    return { x, z, y: ground(x, z) + 0.16 + r(2) * 0.12, turn: r(3) * TAU, roll: (r(4) - 0.5) * 1.3, pitch: (r(5) - 0.5) * 0.45, size: 0.56 + 0.34 * r(6), kind: Math.floor(r(7) * 3), pace: 0.45 + 0.35 * r(8) };
  });

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; c = pow(c, vec3(1.08)) * 1.05; return c * (1.0 - dot(q, q) * 0.55); }' });
    if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, WIDE, NEAR, 120), uniforms = { uTime: { value: 0 }, uEye: { value: new T.Vector3() }, uLook: { value: new T.Vector3() }, uLit: { value: new T.Vector3() }, uTorch: { value: new T.Vector3(0, 0, -1) }, uBeam: { value: 0 }, uTurn: { value: camera.matrixWorld }, uSpread: { value: new T.Vector2(WIDE / ZOOM, 1 / ZOOM) } };
    const mesh = (geometry, vertexShader, fragmentShader, more = {}) => { const m = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: T.DoubleSide, ...more })); m.frustumCulled = false; scene.add(m); return m; };
    const back = Glow.cover(SKY, uniforms); back.material.fragmentShader = `varying vec2 vAt; uniform vec2 uSpread; ${SEA} ${SKY}`; scene.add(back);
    mesh(new T.PlaneGeometry(2, 2, 190, 190), WATER_VERT, WATER_FRAG);
    const sand = new T.PlaneGeometry(90, 66, 90, 66); sand.rotateX(-Math.PI / 2); sand.translate(0, 0, -20); { const p = sand.attributes.position, paint = light('#c8b48a'); for (let k = 0; k < p.count; k++) p.setY(k, ground(p.getX(k), p.getZ(k))); sand.computeVertexNormals(); sand.setAttribute('color', new T.BufferAttribute(Float32Array.from({ length: p.count * 3 }, (_, k) => paint[k % 3]), 3)); sand.setAttribute('glow', new T.BufferAttribute(new Float32Array(p.count), 1)); }
    mesh(sand, SOLID, SUNK);
    const wrecks = wreckShapes().map((geometry, kind) => { const m = new T.InstancedMesh(geometry, new T.ShaderMaterial({ vertexShader: SOLID, fragmentShader: SUNK, uniforms, side: T.DoubleSide }), GRAVES.filter((g) => g.kind === kind).length); m.frustumCulled = false; scene.add(m); return m; });
    const raft = bottleShapes().map((shape, k) => { const m = new T.InstancedMesh(shape, new T.ShaderMaterial({ vertexShader: FLOAT, fragmentShader: k ? LETTER : GLASS, uniforms, side: T.DoubleSide, transparent: !k, depthWrite: !!k }), BOTTLES); m.frustumCulled = false; m.renderOrder = k ? 0 : 5; scene.add(m); return m; });
    raft[1].instanceMatrix = raft[0].instanceMatrix;
    const dots = Glow.sprites(900); scene.add(dots);
    return (stage = { view, scene, camera, uniforms, wrecks, raft: raft[0].instanceMatrix, dots });
  }

  const m4 = T && new T.Matrix4(), quat = T && new T.Quaternion(), turn = T && new T.Euler(), va = T && new T.Vector3(), vb = T && new T.Vector3();
  const AMBER = light('#ffb347', 1.5), GREEN = light('#5cf2a8', 1.35), BUBBLE = [0.35, 0.75, 0.8], FISH = [0.45, 0.8, 0.85];
  const sway = (x, z, t) => 0.105 * Math.sin(x * 0.30 + z * 0.52 + t * 0.9) + 0.06 * Math.sin(-x * 0.62 + z * 0.45 + t * 1.25) + 0.04 * Math.sin(x * 1.1 + z * 0.35 + t * 1.6);
  function render(ctx, S) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg2; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'WebGL is not available in this browser', W / 2, VIEW / 2, C.bad, 14, 'center'); return; }
    const { eye, look } = lens(S.dive), { uniforms, dots } = s, t = S.t;
    s.camera.position.set(...eye); s.camera.lookAt(...look); s.camera.updateMatrixWorld();
    uniforms.uTime.value = t; uniforms.uEye.value.set(...eye); s.camera.getWorldDirection(uniforms.uLook.value);
    uniforms.uTorch.value.set((S.torch.x / W * 2 - 1) * WIDE / ZOOM, (1 - S.torch.y / VIEW * 2) / ZOOM, -1).transformDirection(s.camera.matrixWorld); uniforms.uBeam.value = ease((S.dive - 0.7) / 0.25);
    const tone = S.truth > 0.5 ? GREEN : AMBER, low = eye[1] < 0.1; uniforms.uLit.value.set(...tone);
    dots.begin();
    S.fleet.forEach((b, i) => {
      s.raft.array.set([b.x, b.z, b.turn, b.size, b.lit, i / BOTTLES], i * 16);
      if (b.lit > 0.02) { const y = sway(b.x, b.z, t); if (!low) dots.put(b.x, y + 0.1, b.z, 1.15 * b.size, tone, 0.05 * b.lit, DOT.glow); dots.put(b.x, y - 0.02, b.z + 0.1, 1.5 * b.size, tone, 0.035 * b.lit, DOT.glow, { tall: 0.4 }); }
    });
    s.raft.needsUpdate = true;
    const counts = [0, 0, 0];
    if (S.dive > 0.3) GRAVES.forEach((g, i) => {
      const fall = S.falls[i], k = 1 - Math.pow(1 - fall, 1.7); if (fall <= 0) return;
      const y = lerp(-0.6, g.y, k), roll = g.roll * k + (1 - k) * Math.sin(t * 0.9 + i) * 0.4;
      s.wrecks[g.kind].setMatrixAt(counts[g.kind]++, m4.compose(va.set(g.x + (1 - k) * Math.sin(t * 0.7 + i) * 0.5, y, g.z), quat.setFromEuler(turn.set(roll, g.turn, g.pitch + (1 - k) * 0.7)), vb.setScalar(g.size * Math.min(1, fall * 6))));
      if (fall < 1 && g.z > -14) for (let q = 0; q < 2; q++) dots.put(g.x + Math.sin(q * 9 + i) * 0.4, Math.min(-0.1, y + 0.5 + ((t * 1.3 + q * 0.37 + i) % 1) * 1.8), g.z, 0.04, BUBBLE, 0.7, DOT.ring);
    });
    s.wrecks.forEach((m, k) => { m.count = counts[k]; m.instanceMatrix.needsUpdate = true; });
    if (S.dive > 0.5) {
      for (let q = 0; q < 70; q++) { const a = t * 0.16 + q * 0.09 + Math.sin(q) * 0.08, r = 5.5 + 1.1 * Math.sin(q * 2.4), x = Math.cos(a) * r * 1.2, z = -5 + Math.sin(a) * r, y = -4.6 + 0.55 * Math.sin(q * 1.7 + t * 0.5) + Math.sin(a) * 0.4; dots.put(x, y, z, 0.075, FISH, 0.6, DOT.disc, { solid: 0.8, tall: 0.32, turn: Math.sin(t * 8 + q) * 0.1 }); }
      for (let q = 0; q < 90; q++) dots.put((U.hash(q, 1) - 0.5) * 16, -0.6 - ((U.hash(q, 2) * 8 + t * 0.12) % 8), 8 - U.hash(q, 3) * 14, 0.018, FISH, 0.35, DOT.disc);
    }
    dots.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.5, expose: 1.05, time: t });
  }

  // ---------------------------------------------------------------- the panel
  const CARD = { w: 120, h: 86, y: VIEW + 10 }, cardX = (k) => 12 + k * (CARD.w + 4), ROW = VIEW + 104;
  const TRACK = { x: 134, w: 240, y: ROW + 26 }, DIVE = { x: 444, y: ROW + 2, w: 184, h: 44 };
  const inBox = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  function box(ctx, x, y, w, h, fill, edge) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); if (edge) { ctx.lineWidth = 1.5; ctx.strokeStyle = edge; ctx.stroke(); ctx.lineWidth = 1; } }
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    const under = S.dive > 0.62;
    TOPICS.forEach((topic, k) => {
      const x = cardX(k), y = CARD.y, on = k === S.topic, guess = S.guess[k], known = guess != null && !(on && S.phase !== 'shown'), left = x + 10, wide = CARD.w - 20, line = y + 71;
      box(ctx, x, y, CARD.w, CARD.h, on ? '#26292c' : C.bg2, on ? C.ink : null);
      U.text(ctx, topic.name, left, y + 20, on ? C.ink : C.mute, 15.5); U.text(ctx, topic.side, left, y + 36, topic.side === 'went right' ? C.good : C.mute, 12);
      ctx.fillStyle = C.line; ctx.fillRect(left, line, wide, 6);
      if (!known) { U.text(ctx, 'your guess?', left, y + 58, on ? C.yellow : C.mute, 13.5); return; }
      if (under) { const [a, b] = range(topic.share, S.sunk); ctx.fillStyle = C.bad; ctx.fillRect(left + a * wide, line, Math.max(3, (b - a) * wide), 6); U.text(ctx, S.sunk < 0.05 ? percent(topic.share) : `${Math.round(a * 100)} to ${Math.round(b * 100)}%`, left, y + 59, C.bad, 15.5); ctx.fillStyle = C.good; ctx.fillRect(left + topic.share * wide - 1.5, line - 3, 3, 12); }
      else { ctx.fillStyle = C.good; ctx.fillRect(left, line, topic.share * wide, 6); U.text(ctx, percent(topic.share), left, y + 60, C.good, 18); U.text(ctx, `you ${percent(guess)}`, x + CARD.w - 10, y + 59, C.yellow, 12.5, 'right'); ctx.fillStyle = C.yellow; ctx.fillRect(left + guess * wide - 1.5, line - 3, 3, 12); }
    });
    const can = under, ink = can ? C.ink : C.mute; ctx.globalAlpha = can ? 1 : 0.45;
    U.text(ctx, 'Sunk games', 12, ROW + 22, ink, 15); U.text(ctx, 'for each bottle', 12, ROW + 40, C.mute, 13);
    ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(TRACK.x, TRACK.y - 3, TRACK.w, 6, 3); ctx.fill(); ctx.fillStyle = C.bad; ctx.beginPath(); ctx.roundRect(TRACK.x, TRACK.y - 3, TRACK.w * S.lost / MOST, 6, 3); ctx.fill();
    U.circle(ctx, TRACK.x + TRACK.w * S.lost / MOST, TRACK.y, 11, C.ink); U.text(ctx, S.lost.toFixed(1).replace('.0', ''), TRACK.x + TRACK.w + 20, TRACK.y + 6, ink, 17); ctx.globalAlpha = 1;
    const call = !under && S.guess.some((g) => g != null) && S.phase === 'shown'; box(ctx, DIVE.x, DIVE.y, DIVE.w, DIVE.h, call ? C.good : C.bg2, call ? null : C.line);
    U.text(ctx, S.down ? 'Back to the bottles' : 'Look under the sea', DIVE.x + DIVE.w / 2, DIVE.y + 28, call ? C.bg : C.ink, 15.5, 'center');
  }
  function flagLine(ctx, share, color, label, y) {
    const x = share * W; ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, VIEW); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    ctx.font = U.font(16, 600); const half = (ctx.measureText(label).width + 24) / 2; pill(ctx, clamp(x, half + 6, W - half - 6), y, label, { align: 'center', size: 16, ink: color, fill: C.bg + 'e0' });
  }
  function overlay(ctx, S) {
    const topic = TOPICS[S.topic], above = 1 - ease((S.dive - 0.1) / 0.2), below = ease((S.dive - 0.72) / 0.2);
    if (above > 0.01) {
      ctx.globalAlpha = above; pill(ctx, 12, 12, topic.ask, { size: 17 });
      if (S.phase === 'aim' && S.hold != null) flagLine(ctx, S.hold, C.yellow, `${Math.round(S.hold * 100)} in 100`, 74);
      if (S.phase !== 'aim') {
        const guess = S.guess[S.topic], near = Math.abs(guess - topic.share) < 0.24; flagLine(ctx, guess, C.yellow, `You: ${percent(guess)}`, 58);
        if (S.phase === 'shown') flagLine(ctx, topic.share, C.good, `${Math.round(topic.share * BOTTLES)} of 155 say so`, near ? 98 : 58);
      }
      ctx.globalAlpha = 1;
    }
    if (below > 0.01) { ctx.globalAlpha = below; pill(ctx, 12, 12, 'These sank. No bottle came from any of them', { size: 17 }); if (S.sunk > 0.05) pill(ctx, 12, 50, `${Math.round(S.lost * BOTTLES)} wrecks, if ${S.lost.toFixed(1).replace('.0', '')} sank for each bottle`, { size: 15, ink: C.bad }); ctx.globalAlpha = 1; }
    if (!S.mine && S.hand) { const { x, y, down } = S.hand; ctx.save(); ctx.translate(x, y); ctx.scale(down ? 0.88 : 1, down ? 0.88 : 1); if (down) { ctx.strokeStyle = C.ink + '90'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.stroke(); } ctx.fillStyle = C.ink; ctx.strokeStyle = C.bg; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 20); ctx.lineTo(5, 15.5); ctx.lineTo(8.5, 23); ctx.lineTo(12, 21.5); ctx.lineTo(8.6, 14.2); ctx.lineTo(15, 14); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); ctx.lineWidth = 1; }
  }

  // ---------------------------------------------------------------- running it
  function pick(S, k) { S.topic = k; S.hold = null; S.truth = 0; if (S.guess[k] != null) { S.phase = 'sort'; S.clock = 1.2; } else { S.phase = 'aim'; S.clock = 0; } }
  function answer(S, share) { S.guess[S.topic] = clamp(share, 0, 1); S.hold = null; S.phase = 'sort'; S.clock = 0; }
  // Bottles that name the problem take the places on the left, each the one nearest to where it was.
  function assign(S) {
    const says = SAYS[S.topic], order = S.fleet.map((b, i) => ({ i, first: says[i] ? 0 : 1, at: b.slot })).sort((a, b) => a.first - b.first || a.at - b.at); order.forEach(({ i }, slot) => { S.fleet[i].slot = slot; });
    S.sorted = S.topic;
  }
  // Autoplay: [seconds, what the hand does].
  const press = (b) => ({ to: [b.x + b.w / 2, b.y + b.h / 2] });
  const card = (k) => ({ x: cardX(k), y: CARD.y, w: CARD.w, h: CARD.h });
  const guessing = (from, to) => ({ drag: [[from * W, 300], [to * W, 262]], sea: true });
  const SHOW = [[1.2, null], [2.2, guessing(0.12, 0.62)], [5.4, null], [0.9, press(card(1)), (S) => pick(S, 1)], [2.0, guessing(0.2, 0.15)], [5.0, null], [0.9, press(card(4)), (S) => pick(S, 4)], [2.0, guessing(0.1, 0.30)], [5.0, null],
    [1.0, press(DIVE), (S) => { S.down = true; }], [6.6, null], [2.2, { lost: [1, 3] }], [4.2, null], [1.8, { lost: [3, 0.4] }], [2.6, null], [1.4, { lost: [0.4, 1] }], [1.6, null], [0.9, press(DIVE), (S) => { S.down = false; }], [5.0, null]];
  function autoplay(S, dt) {
    const act = SHOW[S.step], [long, move, then] = act; S.beat += dt; const u = clamp(S.beat / long, 0, 1), go = (to, k) => { S.hand.x = toward(S.hand.x, to[0], k, dt); S.hand.y = toward(S.hand.y, to[1], k, dt); };
    S.hand.down = false;
    if (move?.to) { go(move.to, 7); S.hand.down = u > 0.8; }
    if (move?.drag) { const [a, b] = move.drag; if (u < 0.35) go(a, 9); else { const v = ease((u - 0.35) / 0.6), wobble = Math.sin(v * 7) * 0.03 * (1 - v); S.hand.x = lerp(a[0], b[0], v) + wobble * W; S.hand.y = lerp(a[1], b[1], v); S.hand.down = true; S.hold = S.hand.x / W; } }
    if (move?.lost) { const v = ease((u - 0.25) / 0.7), x = (n) => TRACK.x + TRACK.w * n / MOST; if (u < 0.25) go([x(S.lost), TRACK.y], 12); else { S.lost = lerp(move.lost[0], move.lost[1], v); S.hand.x = x(S.lost); S.hand.y = TRACK.y; S.hand.down = true; } }
    if (u >= 1) { if (move?.drag) answer(S, S.hold); then?.(S); S.beat = 0; S.step++; if (S.step >= SHOW.length) return true; }
    return false;
  }

  define('learning-from-postmortems', {
    h: H, fidelity: 'playable',
    modelNote: 'The five percentages are from the text of "What Went Right and What Went Wrong", a 2016 study of 155 postmortems. Which bottle says what is made up, only the totals are real. How many games sink without a postmortem is not known, so you set that number yourself. The pink range is arithmetic: the lower end is when none of the sunk games had the problem, the upper end when all of them did.',
    play: { controls: 'drag across the picture', tap: 'Tap' },
    hint: 'Each bottle is one published postmortem. Drag across the sea until the lit part is your guess, and let go: the bottles that name the problem sail to the left. Pick another card for the next question. Then look under the sea. The sunk games wrote nothing, and dragging their number shows how little the percentages say about the odds of your own project. Keys: left and right set a guess, Space confirms, down and up move through the water.',
    watch: 'Each bottle is one published postmortem, 155 in all. First comes a guess, then the bottles that name the problem light up. Make your own guess before they do: how many teams say the schedule went wrong?',
    params: [],
    init: () => ({
      t: 0, topic: 0, phase: 'aim', clock: 0, hold: null, truth: 0, guess: TOPICS.map(() => null), dive: 0, down: false, torch: { x: W / 2, y: 280 }, lost: 1, sunk: 1, falls: GRAVES.map((_, i) => (i < BOTTLES ? 1 : 0)), grab: null, mine: false, step: 0, beat: 0, hand: { x: 90, y: 330, down: false }, sorted: null,
      fleet: BERTHS.map((b, i) => ({ ...b, slot: i, turn: U.hash(i, 5) * TAU, spin: (U.hash(i, 6) - 0.5) * 0.1, lit: 0, wait: U.hash(i, 9) })),
    }),
    update(S, dt, P, I) {
      S.t += dt; S.clock += dt;
      if (S.mine === I.auto) { const { t, fleet, dive, falls } = S; Object.assign(S, this.init(P), { t, fleet, dive, falls, mine: !I.auto }); }
      if (S.mine) {
        I.pinned = true; const m = I.mouse;
        if (m.clicked) {
          const k = TOPICS.findIndex((_, j) => inBox(m, card(j)));
          if (m.y < VIEW) S.grab = S.down ? null : 'sea'; else if (k >= 0) { S.down = false; pick(S, k); } else if (inBox(m, DIVE)) S.down = !S.down; else if (S.down && Math.abs(m.y - TRACK.y) < 26 && m.x > TRACK.x - 20 && m.x < TRACK.x + TRACK.w + 20) S.grab = 'lost';
          if (S.grab === 'sea' && S.phase === 'shown') { const next = S.guess.findIndex((g) => g == null); if (next >= 0) { pick(S, next); S.grab = null; } }
        }
        if (S.grab === 'sea' && S.phase === 'aim') { if (m.down) S.hold = clamp(m.x / W, 0, 1); else if (S.hold != null) answer(S, S.hold); }
        if (S.grab === 'lost') S.lost = Math.round(clamp((m.x - TRACK.x) / TRACK.w, 0, 1) * MOST * 10) / 10;
        if (!m.down) S.grab = null;
        const side = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0);
        if (side && S.down) S.lost = clamp(S.lost + side * dt * 1.2, 0, MOST); else if (side && S.phase === 'aim') S.hold = clamp((S.hold ?? 0.5) + side * dt * 0.35, 0, 1);
        if (I.pressed.has('Space') || I.pressed.has('Enter')) { if (S.phase === 'aim' && S.hold != null) answer(S, S.hold); else if (S.phase === 'shown' && !S.down) pick(S, (S.topic + 1) % TOPICS.length); }
        if (I.pressed.has('ArrowDown')) S.down = true; if (I.pressed.has('ArrowUp')) S.down = false;
      } else if (autoplay(S, dt)) { const { t, fleet, dive, falls } = S; Object.assign(S, this.init(P), { t, fleet, dive, falls }); }

      if (S.phase === 'sort') { S.truth = S.clock > 0.7 ? 1 : 0; if (S.clock > 1.7 && S.sorted !== S.topic) assign(S); if (S.clock > 3.4) S.phase = 'shown'; }
      const says = SAYS[S.topic];
      S.fleet.forEach((b, i) => {
        const home = BERTHS[b.slot], dx = home.x - b.x, dz = home.z - b.z, far = Math.hypot(dx, dz), pace = Math.min(far * 2.2, 7.5) * dt; if (far > 1e-3) { b.x += dx / far * Math.min(far, pace); b.z += dz / far * Math.min(far, pace); }
        b.size = toward(b.size, home.size, 2, dt); b.turn += b.spin * dt + Math.min(far, 2) * dt * 0.35;
        let want = 0; if (S.phase === 'aim') want = S.hold != null && (b.slot + 0.5) / BOTTLES < S.hold ? 1 : 0; else if (S.clock > 0.7) want = says[i] && (S.phase === 'shown' || S.clock > 0.7 + b.wait * 0.8) ? 1 : 0;
        b.lit = toward(b.lit, want, want ? 10 : 7, dt);
      });
      const aim = S.mine ? (I.mouse.inside && I.mouse.y < VIEW ? I.mouse : null) : { x: W / 2 + Math.sin(S.t * 0.7) * 210, y: 285 + Math.sin(S.t * 1.1) * 45 }; if (aim) { S.torch.x = toward(S.torch.x, aim.x, 7, dt); S.torch.y = toward(S.torch.y, aim.y, 7, dt); }
      const speed = S.dive > 0.42 && S.dive < 0.76 ? 0.12 : 0.30; S.dive = clamp(S.dive + (S.down ? 1 : -1.5) * dt * speed, 0, 1); S.sunk = toward(S.sunk, S.lost, 6, dt);
      GRAVES.forEach((g, i) => { S.falls[i] = clamp(S.falls[i] + (i < Math.round(S.lost * BOTTLES) ? g.pace : -3) * dt, 0, 1); });
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
      render(ctx, S); overlay(ctx, S); panel(ctx, S);
      const { share, claim } = TOPICS[S.topic], done = S.guess.filter((g) => g != null).length, [a, b] = range(share, S.lost);
      const text = S.dive > 0.62 ? `${percent(share)} of the postmortems ${claim}. If ${S.lost === 1 ? '1 game' : `${S.lost.toFixed(1).replace('.0', '')} games`} sank in silence for each one, the share among all of them is anywhere from ${percent(a)} to ${percent(b)}. Take the list as questions for your own plan, not as odds.`
        : S.phase === 'shown' ? (S.topic === 4 ? 'Half name design as something that went right, and 22% as something that went wrong. The same thing can be on both lists.' : `${percent(share)} of the 155 postmortems ${claim}. A bottle can name several problems, so the cards do not add up to 100%.`)
          : done ? 'Guess before you look. A number you were wrong about is one you remember.' : 'Each bottle is one published postmortem. Drag across the sea until the lit part is your guess.';
      U.captions = [{ color: S.dive > 0.62 ? C.bad : S.phase === 'shown' ? C.good : C.yellow, caption: text }];
    },
  });
})();
