// needs: glow
// XPBD rigid bodies: a walking machine on a beach, with twelve of Theo Jansen's legs. Its 74 stiff parts hang together only
// because every joint is pulled shut again in every substep, by shifting and turning the two parts it holds.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const W = U.W, VIEW = 408, H = 604, TAU = Math.PI * 2;
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const ground = (x) => 0.13 * Math.sin(x * 0.52) + 0.06 * Math.sin(x * 1.27 + 1.3);

  // ---------------------------------------------------------------- the machine: Theo Jansen's leg, in meters
  const UNIT = 0.02, L = Object.fromEntries(Object.entries({ a: 38, l: 7.8, b: 41.5, c: 39.3, d: 40.1, e: 55.8, f: 39.4, g: 36.7, h: 65.7, i: 49, j: 50, k: 61.9, m: 15 }).map(([k, v]) => [k, v * UNIT]));
  const GRAVITY = -9.8, FRICTION = 0.9, FRAME = 1 / 60;
  // Where two circles meet: the point r from p and s from q, on the left of the way from p to q (or on the right).
  function meet(p, r, q, s, left) { const dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy), u = (r * r - s * s + d * d) / (2 * d), v = Math.sqrt(Math.max(0, r * r - u * u)) * (left ? 1 : -1); return [p[0] + (dx * u - dy * v) / d, p[1] + (dy * u + dx * v) / d]; }
  // The corners of one leg for a crank angle. side -1 is the leg on the left, 1 its mirror image.
  function pose(angle, side) {
    const pin = [Math.cos(angle) * L.m * side, Math.sin(angle) * L.m], P = [-L.a, -L.l], B = meet(P, L.b, pin, L.j, true), C = meet(P, L.c, pin, L.k, false), D = meet(P, L.d, B, L.e, true), F = meet(D, L.f, C, L.g, false), foot = meet(F, L.h, C, L.i, false);
    return Object.fromEntries(Object.entries({ pin, P, B, C, D, F, foot }).map(([k, [x, y]]) => [k, [x * -side, y]]));
  }
  const body = (points, mass, more) => { const x = points.reduce((s, p) => s + p[0], 0) / points.length, y = points.reduce((s, p) => s + p[1], 0) / points.length, r2 = points.reduce((s, p) => s + (p[0] - x) ** 2 + (p[1] - y) ** 2, 0) / points.length; return { x, y, a: 0, c: 1, s: 0, vx: 0, vy: 0, w: 0, px: 0, py: 0, pa: 0, im: 1 / mass, ii: 1 / (mass * Math.max(r2, 0.004)), mass, shape: points.map((p) => [p[0] - x, p[1] - y]), ...more }; };
  const own = (b, p) => { const dx = p[0] - b.x, dy = p[1] - b.y; return [b.c * dx + b.s * dy, -b.s * dx + b.c * dy]; };
  const world = (b, l) => [b.x + b.c * l[0] - b.s * l[1], b.y + b.s * l[0] + b.c * l[1]];
  const turn = (b) => { b.c = Math.cos(b.a); b.s = Math.sin(b.a); };
  const ROWS = 6;
  function build(ground) {
    const w = { bodies: [], joints: [], feet: [], t: 0, angle: 0, drive: 0, hold: null }, add = (b) => { w.bodies.push(b); return b; }, pin = (a, b, p) => { w.joints.push({ a, b, la: own(a, p), lb: own(b, p), force: 0, gap: 0 }); };
    const P = [L.a, -L.l], frame = add(body([[-L.a, -L.l], [L.a, -L.l], [L.a * 0.8, 0.34], [-L.a * 0.8, 0.34]], 14, { who: 'frame' })), crank = add(body([[-L.m, 0], [L.m, 0]], 4, { who: 'crank' })); crank.x = crank.y = 0; crank.shape = [[0, 0]]; w.frame = frame; w.crank = crank; pin(frame, crank, [0, 0]);

    for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) {
      const angle = r * Math.PI / 3, q = pose(side < 0 ? angle : Math.PI - angle, 1), at = (k) => [q[k][0] * side * -1, q[k][1]], rod = (a, b) => add(body([at(a), at(b)], 1, { who: 'rod', row: r, side }));
      const tri = add(body([at('P'), at('B'), at('D')], 1.6, { who: 'tri', row: r, side })), leg = add(body([at('C'), at('F'), at('foot')], 1.6, { who: 'leg', row: r, side })), j = rod('pin', 'B'), k = rod('pin', 'C'), c = rod('P', 'C'), f = rod('D', 'F');
      pin(frame, tri, at('P')); pin(frame, c, at('P')); pin(crank, j, at('pin')); pin(crank, k, at('pin')); pin(j, tri, at('B')); pin(tri, f, at('D')); pin(f, leg, at('F')); pin(c, leg, at('C')); pin(k, leg, at('C')); w.feet.push({ b: leg, l: leg.shape[2], load: 0, down: false }); for (const l of [leg.shape[0], leg.shape[1]]) w.feet.push({ b: leg, l, load: 0, knee: true }); w.feet.push({ b: tri, l: tri.shape[2], load: 0, knee: true });
    }
    for (const l of frame.shape) w.feet.push({ b: frame, l, load: 0, knee: true });
    let low = 9; for (const f of w.feet) { const p = world(f.b, f.l); low = Math.min(low, p[1] - ground(p[0])); } for (const b of w.bodies) b.y -= low - 0.002; return w;
  }
  // The heart of the method: move two points together by shifting and turning both bodies, each by its share.
  function correct(a, ra, b, rb, nx, ny, size, soft, turns) {
    const ca = ra[0] * ny - ra[1] * nx, cb = rb[0] * ny - rb[1] * nx, k = a.im + b.im + (turns ? a.ii * ca * ca + b.ii * cb * cb : 0), l = -size / (k + soft);
    a.x += a.im * l * nx; a.y += a.im * l * ny; b.x -= b.im * l * nx; b.y -= b.im * l * ny; if (turns) { a.a += a.ii * ca * l; b.a -= b.ii * cb * l; turn(a); turn(b); } return l;
  }
  const arm = (b, l) => [b.c * l[0] - b.s * l[1], b.s * l[0] + b.c * l[1]];
  const EARTH = { im: 0, ii: 0, x: 0, y: 0, a: 0, c: 1, s: 0 };
  function step(w, set, ground) {
    const h = FRAME / set.subs, soft = set.soft / (h * h), worst = { gap: 0, force: 0 }; for (const j of w.joints) { j.force *= 0.8; j.gap = 0; } for (const f of w.feet) f.load *= 0.8;
    for (let s = 0; s < set.subs; s++) {
      for (const b of w.bodies) { b.px = b.x; b.py = b.y; b.pa = b.a; b.vy += h * GRAVITY; b.x += h * b.vx; b.y += h * b.vy; b.a += h * b.w; turn(b); }
      if (w.hold) { const b = w.hold.b, r = arm(b, w.hold.l), dx = b.x + r[0] - w.hold.x, dy = b.y + r[1] - w.hold.y, d = Math.hypot(dx, dy); if (d > 1e-6) correct(b, r, EARTH, [0, 0], dx / d, dy / d, Math.min(d, 0.6), 0.00012 / (h * h), true); }
      // the motor asks the crank for an angle, a little further every substep
      { w.drive += set.speed * h; const a = w.crank, b = w.frame, off = a.a - b.a - w.drive, l = clamp(-off, -0.4, 0.4) / (a.ii + b.ii + 1e-7 / (h * h)); a.a += a.ii * l; b.a -= b.ii * l; turn(a); turn(b); if (Math.abs(off) > 0.5) w.drive = a.a - b.a; }
      for (const j of w.joints) { const ra = arm(j.a, j.la), rb = arm(j.b, j.lb), dx = j.a.x + ra[0] - j.b.x - rb[0], dy = j.a.y + ra[1] - j.b.y - rb[1], d = Math.hypot(dx, dy); if (d < 1e-9) continue; const l = correct(j.a, ra, j.b, rb, dx / d, dy / d, d, soft, set.turns); j.force = Math.max(j.force, Math.abs(l) / (h * h)); }
      for (const f of w.feet) {
        const r = arm(f.b, f.l), x = f.b.x + r[0], y = f.b.y + r[1], g = ground(x); f.hit = 0; if (y >= g) continue; const slope = (ground(x + 0.02) - ground(x - 0.02)) / 0.04, m = Math.hypot(1, slope), nx = -slope / m, ny = 1 / m, l = correct(f.b, r, EARTH, [0, 0], nx, ny, (y - g) * ny, 0, true); f.hit = Math.abs(l); f.load = Math.max(f.load, f.hit / (h * h));
        const q = arm(f.b, f.l), c0 = Math.cos(f.b.pa), s0 = Math.sin(f.b.pa), ox = f.b.px + c0 * f.l[0] - s0 * f.l[1], oy = f.b.py + s0 * f.l[0] + c0 * f.l[1], slip = (f.b.x + q[0] - ox) * ny - (f.b.y + q[1] - oy) * nx, cr = q[0] * -nx - q[1] * ny, k = f.b.im + f.b.ii * cr * cr, need = Math.abs(slip) / k, part = Math.min(1, FRICTION * f.hit / Math.max(need, 1e-12)); correct(f.b, q, EARTH, [0, 0], ny, -nx, slip * part, 0, true);
      }
      for (const b of w.bodies) { b.vx = clamp((b.x - b.px) / h, -12, 12) * (1 - 0.3 * h); b.vy = clamp((b.y - b.py) / h, -12, 12) * (1 - 0.3 * h); b.w = clamp((b.a - b.pa) / h, -30, 30) * (1 - 0.6 * h); }
      for (const f of w.feet) if (f.hit) { const r = arm(f.b, f.l), vy = f.b.vy + f.b.w * r[0]; if (vy > 0) { const p = -vy / (f.b.im + f.b.ii * r[0] * r[0]); f.b.vy += f.b.im * p; f.b.w += f.b.ii * r[0] * p; } }
    }
    for (const j of w.joints) { const p = world(j.a, j.la), q = world(j.b, j.lb); j.gap = Math.hypot(p[0] - q[0], p[1] - q[1]); worst.gap = Math.max(worst.gap, j.gap); worst.force = Math.max(worst.force, j.force); } w.t += FRAME; w.gap = worst.gap; w.force = worst.force; return w;
  }
  function load(w, cargo) { const f = w.frame; f.own ||= 1 / f.ii; const total = 14 + cargo; f.im = 1 / total; f.ii = 1 / (f.own + cargo * 0.35); f.cargo = cargo; }

  // ---------------------------------------------------------------- shapes
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), SEA = light('#5f7f96'), BELLY = light('#e9eef0'), INK = light('#1c2730'), TUBE = light('#f0dba4'), WHITE = [1, 1, 1];
  const spot = (z) => (z - 2.5) * 0.46;
  function blob(solid, x, y, z, rx, ry, rz, tint, glow = 0) { const ball = new T.SphereGeometry(1, 16, 10).toNonIndexed().attributes.position, n = V(); for (let i = 0; i < ball.count; i++) { const at = [ball.getX(i), ball.getY(i), ball.getZ(i)]; n.set(at[0] / rx, at[1] / ry, at[2] / rz).normalize(); solid.push([x + at[0] * rx, y + at[1] * ry, z + at[2] * rz], n.toArray(), tint, glow); } return solid; }
  // A skin over rings along the x axis: ring(u) gives [x, y, half height, half width].
  function loft(solid, ring, steps, around, paint) {
    const at = (j, k) => { const [x, y, h, w] = ring(j / steps), a = k / around * TAU; return [x, y + Math.cos(a) * h, Math.sin(a) * w]; }, normal = (j, k) => { const p = at(Math.max(0, j - 1), k), q = at(Math.min(steps, j + 1), k), a = at(j, k - 1), b = at(j, k + 1), u = V(q[0] - p[0], q[1] - p[1], q[2] - p[2]), v = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const n = v.cross(u).normalize(), [, y] = ring(j / steps), c = at(j, k); if (n.y * (c[1] - y) + n.z * c[2] < 0) n.negate(); return n.toArray(); };
    for (let j = 0; j < steps; j++) for (let k = 0; k < around; k++) for (const [p, q] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const tint = paint((j + p) / steps, (k + q) / around); solid.push(at(j + p, k + q), normal(j + p, k + q), tint, 0.04); }
    return solid;
  }
  function whaleShape() {
    const s = new Glow.Solid(), fat = (u) => Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), 0.62)), 0.62);
    loft(s, (u) => { const r = Math.max(0.015, fat(1 - u) * (u < 0.32 ? lerp(0.28, 1, Math.pow(u / 0.32, 1.3)) : 1)); return [lerp(-2.05, 1.75, u), 0.62 + 0.75 * Math.pow(Math.max(0, 0.34 - u) / 0.34, 1.7), 0.68 * r, 0.74 * r]; }, 40, 28, (u, v) => { const low = Math.cos(v * TAU), groove = u > 0.55 && Math.floor(v * 56) % 2 === 0; return low < -0.22 ? (groove ? light('#b9c8cf') : BELLY) : low < -0.12 ? light('#8aa3b1') : SEA; });
    for (const e of [-1, 1]) { for (let k = 0; k < 7; k++) { const u = k / 6; blob(s, -2.02 - u * 0.34, 1.36 + 0.05 * Math.sin(u * 3), e * (0.05 + u * 0.62), lerp(0.24, 0.07, u), 0.045, 0.12, SEA); } for (let k = 0; k < 8; k++) { const u = k / 7; blob(s, 0.62 - u * 0.55, 0.34 - u * 0.16, e * (0.62 + u * 0.55), lerp(0.24, 0.09, u), 0.05, 0.14, light('#54728a')); } blob(s, 1.06, 0.72, e * 0.625, 0.135, 0.15, 0.085, WHITE, 0.1); blob(s, 1.085, 0.715, e * 0.68, 0.085, 0.105, 0.05, INK); blob(s, 1.115, 0.765, e * 0.722, 0.026, 0.03, 0.014, WHITE, 0.6); for (let k = 0; k < 13; k++) { const u = k / 12; blob(s, lerp(1.6, 0.98, u), 0.40 + 0.07 * Math.pow(u * 1.5 - 0.6, 2), e * lerp(0.30, 0.685, Math.sqrt(u)), 0.036, 0.017, 0.028, INK); } blob(s, 0.86, 0.555, e * 0.70, 0.095, 0.055, 0.035, light('#ff9d95'), 0.1); }
    for (const [x, z] of [[0.5, 0.2], [0.1, -0.16], [-0.3, 0.22], [0.75, -0.24]]) blob(s, x, 1.255 - Math.abs(z) * 0.18 - Math.abs(x) * 0.03, z, 0.06, 0.03, 0.06, light('#e8e2cf')); return s.build();
  }

  // ---------------------------------------------------------------- a bright morning on the beach
  let stage = null;
  const open = Demo.art.inParts(function* () {
    if (!T) return null; const view = Glow.view({ shadows: true, levels: 5, grade: 'vec3 grade(vec3 c, vec2 at) { return max(mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 1.22), 0.0); }' }); if (!view) return null;
    yield; const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, W / VIEW, 0.1, 140), time = { value: 0 }, place = { value: 0 }; scene.fog = new T.Fog(new T.Color().setRGB(1.35, 1.42, 1.45), 10, 46);
    const sky = Glow.cover(`uniform float uTime, uX; void main() { float y = vAt.y; vec3 c = mix(vec3(1.35, 1.48, 1.55), vec3(0.16, 0.48, 0.95), smoothstep(0.42, 1.0, y)); float cloud = smoothstep(0.50, 0.80, fbm(vec2(vAt.x * 2.4 + uX * 0.012 + uTime * 0.006, y * 6.5))); c = mix(c, vec3(1.65, 1.62, 1.56), cloud * 0.85 * smoothstep(0.44, 0.62, y)); c += vec3(1.3, 1.15, 0.85) * exp(-length((vAt - vec2(0.2, 0.93)) * vec2(1.5, 1.0)) * 5.0); gl_FragColor = vec4(c, 1.0); }`, { uTime: time, uX: place }); scene.add(sky);
    scene.add(new T.HemisphereLight(0xdcefff, 0xf2dcb4, 1.9)); const sun = new T.DirectionalLight(0xfff0d2, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 1, far: 26 }); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3; scene.add(sun, sun.target);
    // the sea behind, with slow lines of foam
    const sea = new T.Mesh(new T.PlaneGeometry(150, 60, 1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uTime: time, uX: place }, vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }', fragmentShader: `uniform float uTime; varying vec3 vP; ${Glow.NOISE} void main() { float d = -6.4 - vP.z, reach = 0.55 * sin(uTime * 0.5) + 0.6 * (noise(vec2(vP.x * 0.35, uTime * 0.2)) - 0.5); float deep = clamp((d + reach) / 22.0, 0.0, 1.0); vec3 c = mix(vec3(0.50, 0.86, 0.88), vec3(0.17, 0.52, 0.74), sqrt(deep)); float swell = noise(vec2(vP.x * 0.5, vP.z * 2.4 + uTime * 0.7)) * 0.5 + noise(vec2(vP.x * 1.7 + 4.0, vP.z * 6.0 + uTime)) * 0.5; c += 0.22 * (swell - 0.45); for (int k = 0; k < 3; k++) { float line = float(k) * 2.6 + 0.35 - mod(uTime * 0.3, 2.6); float e = d + reach + line * -1.0 + 0.5 * (noise(vec2(vP.x * 0.8 + float(k) * 9.0, uTime * 0.25)) - 0.5); float foam = smoothstep(0.34, 0.0, abs(e)) * smoothstep(0.28, 0.6, noise(vec2(vP.x * 5.0, vP.z * 6.0 - uTime)) + 0.25); c = mix(c, vec3(1.45), foam * 0.9); } float glint = pow(noise(vec2(vP.x * 9.0, vP.z * 22.0 + uTime * 2.0)), 9.0); c += glint * 1.8 * smoothstep(3.0, 14.0, d); c = mix(c, vec3(1.42, 1.48, 1.5), smoothstep(12.0, 48.0, d)); gl_FragColor = vec4(c, smoothstep(-0.05, 0.4, d + reach)); }`, transparent: true, depthWrite: false })); sea.renderOrder = 1; scene.add(sea);
    yield; const cols = 110, rows = 34, sandShape = new T.PlaneGeometry(26, 15, cols, rows).rotateX(-Math.PI / 2), n = sandShape.attributes.position.count; sandShape.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); sandShape.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1));
    yield; const sand = new T.Mesh(sandShape, Glow.clay({ rough: 0.95, grain: 0.09, scale: 21, rim: [0, 0, 0], color: 'float wet = smoothstep(-3.3, -6.2, vSpot.z + 0.5 * sin(vSpot.x * 0.6)); float rip = sin(vSpot.x * 17.0 + 3.0 * noise2(vSpot.xz * 1.6) + vSpot.z * 3.0); diffuseColor.rgb = mix(vec3(0.90, 0.66, 0.38), vec3(0.42, 0.33, 0.24), wet) * (1.0 + 0.07 * rip * (1.0 - wet)) * (0.86 + 0.28 * noise2(vSpot.xz * 0.9));' })); sand.receiveShadow = true; sand.frustumCulled = false; scene.add(sand);
    // tubes and joints
    yield; const instanced = (shape, count, material) => { const m = shape.attributes.position.count; shape.setAttribute('color', new T.BufferAttribute(new Float32Array(m * 3).fill(1), 3)); shape.setAttribute('glow', new T.BufferAttribute(new Float32Array(m).fill(0.05), 1)); const mesh = new T.InstancedMesh(shape, material, count); mesh.setColorAt(count - 1, new T.Color(1, 1, 1)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); let k = 0; mesh.begin = () => { k = 0; }; mesh.end = () => { mesh.count = k; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; }; mesh.next = () => k++; return mesh; };
    yield; const plastic = () => Glow.clay({ rough: 0.42, grain: 0.05, scale: 30, rim: [0.22, 0.22, 0.2] }), tubes = instanced(new T.CylinderGeometry(1, 1, 1, 9, 1), 420, plastic()), knots = instanced(new T.SphereGeometry(1, 10, 8), 420, plastic());
    yield; const prints = instanced(new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2), 90, new T.MeshBasicMaterial({ color: 0x6b4f2c, transparent: true, opacity: 0.3, depthWrite: false })); prints.castShadow = prints.receiveShadow = false;
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), up = V(0, 1, 0), way = V(), mid = V(), size = V(), tint = new T.Color();
    tubes.put = (a, b, r, rgb) => { way.subVectors(b, a); const long = way.length(); if (long < 1e-5) return; q4.setFromUnitVectors(up, way.divideScalar(long)); mid.addVectors(a, b).multiplyScalar(0.5); m4.compose(mid, q4, size.set(r, long, r)); const k = tubes.next(); tubes.setMatrixAt(k, m4); tubes.setColorAt(k, tint.setRGB(...rgb)); };
    knots.put = (p, r, rgb) => { m4.compose(p, q4.identity(), size.set(r, r, r)); const k = knots.next(); knots.setMatrixAt(k, m4); knots.setColorAt(k, tint.setRGB(...rgb)); };
    prints.put = (x, z, r) => { q4.setFromAxisAngle(V(0, 0, 1), Math.atan((ground(x + 0.05) - ground(x - 0.05)) / 0.1)); m4.compose(mid.set(x, ground(x) + 0.012, z), q4, size.set(r, 1, r * 0.8)); prints.setMatrixAt(prints.next(), m4); };
    yield; const whale = new T.Mesh(whaleShape(), Glow.clay({ rough: 0.5, grain: 0.08, scale: 7, rim: [0.2, 0.26, 0.3] })); whale.castShadow = whale.receiveShadow = true; scene.add(whale);
    yield; const cloth = new T.PlaneGeometry(1.05, 0.95, 10, 10).translate(0, 0.52, 0), cn = cloth.attributes.position.count, tones = new Float32Array(cn * 3); for (let i = 0; i < cn; i++) { const x = cloth.attributes.position.getX(i); tones.set(light(Math.round((x + 0.5) * 10) % 5 === 0 ? '#ff7d4f' : '#fffdf4'), i * 3); } cloth.setAttribute('color', new T.BufferAttribute(tones, 3)); cloth.setAttribute('glow', new T.BufferAttribute(new Float32Array(cn).fill(0.28), 1));
    const sails = Array.from({ length: 5 }, (_, k) => { const phase = { value: k * 1.3 }, m = new T.Mesh(cloth, Glow.clay({ rough: 0.9, grain: 0.03, rim: [0.1, 0.1, 0.1], side: T.DoubleSide, uniforms: { uTime: time, uPhase: phase }, vertex: 'transformed.z += (position.x + 0.5) * 0.16 * sin(uTime * 4.0 + position.x * 5.0 + position.y * 2.0 + uPhase); transformed.x = transformed.x * (1.0 - 0.72 * position.y) - 0.25 * position.y * position.y;' })); m.castShadow = true; scene.add(m); return m; });
    yield; const dots = Glow.sprites(320), lines = Glow.lines(160, W, VIEW); scene.add(dots, lines); return (stage = { view, scene, camera, time, place, sun, sea, sand, tubes, knots, prints, whale, sails, dots, lines, cam: 0 });
  });
  const at = V(), project = (x, y, z) => { at.set(x, y, z).project(stage.camera); return [(at.x + 1) * W / 2, (1 - at.y) * VIEW / 2]; };
  // A calm tube has the color of straw. The harder its joints pull, the redder it gets.
  const HOT = [light('#f0dba4'), light('#ffb02e'), light('#f4502a'), light('#c4123c')], heat = (v) => { const u = clamp(v, 0, 1) * 2.999, k = Math.floor(u), f = u - k; return HOT[k].map((c, e) => lerp(c, HOT[k + 1][e], f)); };

  function picture(ctx, S) {
    const s = stage, w = S.w, f = w.frame, x = S.eye, low = S.ease; s.time.value = S.t; s.place.value = x;
    s.camera.position.set(x + lerp(3.0, 4.2, S.big), lerp(1.5, 1.9, S.big), lerp(8.6, 10.2, S.big)); s.camera.lookAt(x + 0.15, lerp(1.45, 2.0, S.big) + low, 0); s.sun.position.set(x - 5.5, 9, -4.5); s.sun.target.position.set(x, 0.6, 0); s.sun.target.updateMatrixWorld(); s.sea.position.set(x, -0.12, -6.4 - 30 + 1.2);
    const snap = Math.round(x / 0.25) * 0.25, p = s.sand.geometry.attributes.position, n = s.sand.geometry.attributes.normal; if (s.snap !== snap) { s.snap = snap; for (let i = 0; i < p.count; i++) { const col = i % 111, row = Math.floor(i / 111), gx = snap - 13 + col * 26 / 110, z = -8.5 + row * 15 / 34, side = clamp((Math.abs(z) - 1.9) / 2.5, 0, 1), flat = clamp((z + 7.5) / 4, 0, 1), y = ground(gx) * flat + side * flat * 0.16 * Math.sin(gx * 0.8 + z * 1.1) - (1 - flat) * 0.16; p.setXYZ(i, gx, y, z); } p.needsUpdate = true; s.sand.geometry.computeVertexNormals(); n.needsUpdate = true; }
    const { tubes, knots, lines, dots, prints } = s; tubes.begin(); knots.begin(); lines.begin(); dots.begin(); prints.begin(); const weight = (100 + (f.cargo || 0)) * 9.8, force = new Map(); for (const j of w.joints) for (const b of [j.a, j.b]) force.set(b, Math.max(force.get(b) || 0, j.force));
    const pt = (b, l, z) => { const [a, c] = world(b, l); return V(a, c, z); }, tint = (b) => heat(Math.pow((force.get(b) || 0) / weight, 0.6) * 1.05 - 0.12);
    for (const b of w.bodies) { if (b.row == null) continue; const z = spot(b.row) + (b.who === 'rod' ? 0.05 : -0.03), c = tint(b), m = b.shape.length; for (let k = 0; k < (m === 2 ? 1 : 3); k++) tubes.put(pt(b, b.shape[k], z), pt(b, b.shape[(k + 1) % m], z), b.who === 'rod' ? 0.024 : 0.03, c); if (b.who === 'leg') knots.put(pt(b, b.shape[2], z), 0.062, light('#3a4148')); }
    const steel = light('#7f98a6'), dark = light('#51626d'); for (const z of [spot(0) - 0.22, spot(5) + 0.22]) { const q = f.shape.map((l) => pt(f, l, z)); for (let k = 0; k < 4; k++) tubes.put(q[k], q[(k + 1) % 4], 0.04, steel); tubes.put(q[0], q[2], 0.024, steel); tubes.put(q[1], q[3], 0.024, steel); } for (const l of [...f.shape, own(f, world(w.crank, [0, 0]))]) tubes.put(pt(f, l, spot(0) - 0.24), pt(f, l, spot(5) + 0.24), 0.034, steel);
    for (const j of w.joints) { const row = j.b.row ?? j.a.row; if (row == null) continue; const z = spot(row), a = pt(j.a, j.la, z), b = pt(j.b, j.lb, z); knots.put(b, 0.044, dark); if (j.a === w.crank) tubes.put(pt(w.crank, [0, 0], z), a, 0.03, light('#e8663c')); if (j.gap > 0.02) { lines.put(a.toArray(), b.toArray(), 3.5, [2.4, 0.15, 0.3], 0.9); knots.put(a, 0.05, light('#ff2f55')); } }
    for (const q of S.prints) prints.put(q.x, q.z, 0.085); for (const q of S.dust) { const u = q.t / q.long; dots.put(q.x, q.y, q.z, q.size * (0.6 + u * 1.8), q.water ? [1.5, 1.6, 1.65] : [1.05, 0.86, 0.6], (1 - u) * (q.water ? 0.8 : 0.42), DOT.puff, { solid: 1, turn: q.turn }); }
    const cargo = f.cargo || 0, [tx, ty] = world(f, [0, f.shape[2][1]]); s.whale.visible = S.grow > 0.02; if (s.whale.visible) { const k = S.grow; s.whale.scale.setScalar(k); s.whale.rotation.set(0, 0, f.a + Math.sin(S.t * 1.4) * 0.015); s.whale.position.set(tx, ty + 0.02 + S.drop, 0); } s.sails.forEach((m, k) => { m.visible = !cargo && S.grow < 0.05; m.position.set(tx, ty, lerp(spot(0), spot(5), k / 4)); m.rotation.set(0, 0, f.a); });
    if (w.hold) { const [hx, hy] = world(w.hold.b, w.hold.l); lines.put([hx, hy, S.gripZ], [w.hold.x, w.hold.y, S.gripZ], 3, [0.2, 0.3, 0.4], 0.8); knots.put(V(w.hold.x, w.hold.y, S.gripZ), 0.07, light('#2d6f8f')); }
    tubes.end(); knots.end(); lines.end(); dots.end(); prints.end(); s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.10, expose: 0.6, time: S.t });
  }

  // ---------------------------------------------------------------- the panel
  const NIGHT = '#1b2a34', FOAM = '#f3f6f4', HAZE = '#a9bcc6', STRAW = '#f2cf7a', CORAL = '#ff7f66', MINT = '#7fdcc0', EDGE = '#3d525f';
  const SUBS = [1, 2, 4, 8, 20], CARGO = [0, 100, 760], SOFT = [0, 1e-5, 1e-4], BAR = { x: 18, y: VIEW + 12, w: 290, h: 52 }, R1 = 480, R2 = 540;
  const KEYS = [...['No whale', '100 rods', '760 rods'].map((name, v) => ({ k: 'cargo', v, name, x: 72 + v * 92, y: R1, w: 88, h: 50 })), ...['Steel', 'Bamboo', 'Rubber'].map((name, v) => ({ k: 'soft', v, name, x: 72 + v * 92, y: R2, w: 88, h: 50 })), { k: 'turns', x: 356, y: R1, w: 272, h: 50 }, { k: 'again', x: 356, y: R2, w: 272, h: 50 }];
  const inside = (b, m) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h, say = (ctx, text, x, y, tint, size, align = 'left', weight = 600) => { ctx.font = U.font(size, weight); ctx.fillStyle = tint; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); };
  function panel(ctx, S) {
    ctx.fillStyle = NIGHT; ctx.fillRect(0, VIEW, W, H - VIEW); say(ctx, 'Substeps in a frame', BAR.x, BAR.y + 16, FOAM, 16); say(ctx, String(SUBS[S.subs]), BAR.x + BAR.w, BAR.y + 17, STRAW, 20, 'right', 750); const y = BAR.y + 39, X = (k) => BAR.x + 10 + (BAR.w - 20) * k / 4; ctx.fillStyle = EDGE; ctx.beginPath(); ctx.roundRect(BAR.x, y - 3, BAR.w, 6, 3); ctx.fill(); ctx.fillStyle = STRAW; ctx.beginPath(); ctx.roundRect(BAR.x, y - 3, X(S.subs) - BAR.x, 6, 3); ctx.fill(); for (let k = 0; k < 5; k++) U.circle(ctx, X(k), y, 3.4, k <= S.subs ? STRAW : EDGE); U.circle(ctx, X(S.subs), y, 11, FOAM);
    const mm = S.gapShown * 1000, tone = mm < 12 ? MINT : mm < 60 ? STRAW : CORAL; say(ctx, mm < 0.95 ? 'under 1 mm' : mm > 995 ? `${(mm / 1000).toFixed(1)} m` : `${Math.round(mm)} mm`, 356, VIEW + 38, tone, 24, 'left', 750); say(ctx, 'the loosest joint', 356, VIEW + 59, HAZE, 14); const kn = S.forceShown / 1000; say(ctx, kn > 99 ? 'over 99 kN' : `${kn.toFixed(1)} kN`, 508, VIEW + 38, FOAM, 24, 'left', 750); say(ctx, 'the hardest pull', 508, VIEW + 59, HAZE, 14);
    say(ctx, 'Load', 16, R1 + 31, HAZE, 15); say(ctx, 'Joints', 16, R2 + 31, HAZE, 15);
    for (const b of KEYS) { const on = b.k === 'cargo' ? S.cargo === b.v : b.k === 'soft' ? S.soft === b.v : b.k === 'turns' ? S.turns : false; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fillStyle = on ? '#2f4c5b' : '#22343f'; ctx.fill(); ctx.strokeStyle = on ? (b.k === 'turns' ? MINT : STRAW) : EDGE; ctx.lineWidth = 1.5; ctx.stroke(); if (b.name) say(ctx, b.name, b.x + b.w / 2, b.y + 31, on ? FOAM : HAZE, 15.5, 'center'); if (b.k === 'again') say(ctx, 'Stand it up again', b.x + b.w / 2, b.y + 31, S.fallen > 0.8 ? STRAW : FOAM, 17, 'center'); if (b.k === 'turns') { ctx.beginPath(); ctx.roundRect(b.x + 14, b.y + 15, 38, 20, 10); ctx.fillStyle = on ? MINT : EDGE; ctx.fill(); U.circle(ctx, b.x + (on ? 42 : 24), b.y + 25, 7.5, FOAM); say(ctx, 'Joints also turn parts', b.x + 64, b.y + 31, FOAM, 17); } }
    const rods = CARGO[S.cargo]; U.captions = [{ color: S.fallen > 0.8 ? U.C.bad : tone === MINT ? U.C.good : U.C.yellow, caption: !S.turns ? 'Now a joint only shifts its two parts and never turns them. A pull at the end of a rod has to turn it, so nothing fits any more.' : S.fallen > 0.8 ? `Too few chances to close every joint. ${S.soft ? 'Soft joints give way under this load.' : 'More substeps would hold it.'}` : S.soft ? 'A softer joint gives a set distance for every newton, and gives the same with 8 or with 20 substeps.' : rods ? `The whale is as heavy as ${rods} rods, and one joint after another passes its weight down to the sand.` : 'Every joint is closed once in every substep. The color of a rod is the force in its joints, read from those corrections.' }];
  }

  // ---------------------------------------------------------------- the show
  function fresh(S) { const x = S.w ? S.w.frame.x : 0; S.w = build((v) => ground(v + x)); for (const b of S.w.bodies) b.x += x; S.fallen = 0; S.drop = CARGO[S.cargo] ? 0.7 : 0; load(S.w, CARGO[S.cargo]); }
  const TOUR = [[4, (S) => { S.cargo = 0; S.subs = 4; S.soft = 0; S.turns = true; fresh(S); }], [3.5, (S) => setLoad(S, 1)], [5.5, (S) => setLoad(S, 2)], [3.5, (S) => { S.subs = 2; }], [3.5, (S) => { S.subs = 0; }], [4, (S) => { S.subs = 4; S.cargo = 1; S.soft = 2; fresh(S); }], [4, (S) => { S.soft = 0; S.turns = false; fresh(S); }]];
  function setLoad(S, k) { S.cargo = k; if (S.fallen > 0.4) { fresh(S); return; } S.drop = k ? 1.1 : 0; load(S.w, CARGO[k]); }

  define('xpbd-rigid-bodies', {
    h: H,
    params: [],
    play: { controls: 'pull a leg, load the whale', tap: 'Pointer' },
    hint: 'Nothing here plays an animation: a motor turns one crank, and 108 joints and the sand do the rest. Give it a whale to carry, then take substeps away and watch the joints come apart. Pull at any rod with the pointer. The color of a rod shows the force in its joints. Turn off “Joints also turn parts” to see why a pull away from the middle has to turn a body as well as shift it.',
    modelNote: 'The extended position-based method for rigid bodies, live at 60 frames per second, one pass over the joints in each substep. Every part moves in its own flat slice, so a part has one angle and not three. The leg is Theo Jansen’s, with his published lengths. A rod weighs 1 kg, and the whale’s weight sits in the middle of the frame. Rods pass through each other.',
    init() { const S = { t: 0, w: null, subs: 4, cargo: 0, soft: 0, turns: true, stop: 0, left: 0, mine: false, drag: null, bank: 0, eye: 0, ease: 0, big: 0, grow: 0, drop: 0, fallen: 0, gapShown: 0, forceShown: 0, prints: [], dust: [], gripZ: 0 }; fresh(S); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.drag = null; S.w.hold = null; if (!S.mine) { S.stop = 0; S.left = 0; } else if (S.fallen > 0.4 || !S.turns) { S.turns = true; S.subs = 4; S.soft = 0; fresh(S); } }
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput;
        if (m.clicked) {
          const b = KEYS.find((q) => inside(q, m));
          if (b?.k === 'cargo') setLoad(S, b.v); else if (b?.k === 'soft') { S.soft = b.v; if (S.fallen > 0.4) fresh(S); } else if (b?.k === 'turns') { S.turns = !S.turns; if (S.turns) fresh(S); } else if (b) fresh(S); else if (inside({ x: 0, y: BAR.y, w: 330, h: 62 }, m)) S.drag = 'subs';
          else if (m.y < VIEW && T && open()) { let near = 46, best = null; for (const q of S.w.bodies) { const z = q.row == null ? 0 : spot(q.row); for (const l of [...q.shape, [0, 0]]) { const [wx, wy] = world(q, l), [px, py] = project(wx, wy, z), d = Math.hypot(px - m.x, py - m.y) - z * 2; if (d < near) { near = d; best = { b: q, l, x: wx, y: wy }; S.gripZ = z; } } } S.w.hold = best; if (best) S.drag = 'part'; }
        }
        if (!m.down) { S.drag = null; S.w.hold = null; } if (S.drag === 'subs') S.subs = clamp(Math.round((m.x - BAR.x - 10) / (BAR.w - 20) * 4), 0, 4);
        if (S.drag === 'part' && stage && S.w.hold) { const c = stage.camera, d = V(m.x / W * 2 - 1, 1 - m.y / VIEW * 2, 0.5).unproject(c).sub(c.position), k = (S.gripZ - c.position.z) / d.z; S.w.hold.x = c.position.x + d.x * k; S.w.hold.y = Math.max(ground(S.w.hold.x), c.position.y + d.y * k); }
        if (I.pressed.has('ArrowRight')) S.subs = Math.min(4, S.subs + 1); if (I.pressed.has('ArrowLeft')) S.subs = Math.max(0, S.subs - 1); if (I.pressed.has('ArrowUp')) setLoad(S, Math.min(2, S.cargo + 1)); if (I.pressed.has('ArrowDown')) setLoad(S, Math.max(0, S.cargo - 1)); if (I.pressed.has('Space')) fresh(S);
      } else { S.left -= dt; if (S.left <= 0) { TOUR[S.stop][1](S); S.left = TOUR[S.stop][0]; S.stop = (S.stop + 1) % TOUR.length; } }
      const w = S.w; S.bank = Math.min(S.bank + dt, 2 * FRAME);
      while (S.bank >= FRAME - 1e-6) { S.bank -= FRAME; step(w, { subs: SUBS[S.subs], soft: SOFT[S.soft], turns: S.turns, speed: -2.2 }, ground); for (const f of w.feet) { if (f.knee) continue; const down = f.load > 6; if (down && !f.down) { const [x, y] = world(f.b, f.l), z = spot(f.b.row) - 0.03; S.prints.push({ x, z }); if (S.prints.length > 88) S.prints.shift(); for (let k = 0; k < 3; k++) S.dust.push({ x: x + (U.hash(k, S.dust.length) - 0.5) * 0.1, y: y + 0.03, z, vx: (U.hash(k, S.dust.length, 1) - 0.6) * 0.7, vy: 0.3 + U.hash(k, S.dust.length, 2) * 0.4, t: 0, long: 0.6, size: 0.07, turn: k }); } f.down = down; } }
      const rods = CARGO[S.cargo], f = w.frame; S.grow = toward(S.grow, Math.cbrt(rods / 760), 8, dt); S.drop = toward(S.drop, 0, 9, dt); S.big = toward(S.big, S.cargo === 2 ? 1 : S.cargo ? 0.25 : 0, 3, dt); if (Number.isFinite(f.x)) S.eye = toward(S.eye, f.x, 5, dt); else fresh(S); S.ease = toward(S.ease, ground(S.eye), 2, dt);
      if (S.grow > 0.4 && Math.sin(S.t * 1.1) > 0.35 && S.dust.length < 220) { const [x, y] = world(f, [0, f.shape[2][1]]), k = S.grow, r = U.hash(Math.floor(S.t * 200), 3); S.dust.push({ x: x + 0.75 * k, y: y + 1.27 * k, z: 0, vx: (r - 0.5) * 0.9, vy: 2.6 * Math.sqrt(k), t: 0, long: 0.9, size: 0.06 * k, water: true, turn: r * 6 }); }
      for (const d of S.dust) { d.t += dt; d.vy -= (d.water ? 5 : 1.2) * dt; d.x += d.vx * dt; d.y += d.vy * dt; } S.dust = S.dust.filter((d) => d.t < d.long).slice(-260); S.fallen = f.y - ground(f.x) < 1.15 || Math.cos(f.a) < 0.4 ? S.fallen + dt : 0; S.gapShown = toward(S.gapShown, w.gap || 0, 5, dt); S.forceShown = toward(S.forceShown, w.force || 0, 4, dt);
    },
    draw(ctx, S) {
      if (!open()) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); panel(ctx, S); return; }
      picture(ctx, S); const n = SUBS[S.subs], text = !S.turns ? 'Parts are shifted, never turned' : S.fallen > 0.8 ? `Collapsed with ${n} substep${n > 1 ? 's' : ''}` : `${CARGO[S.cargo] ? `Carrying ${CARGO[S.cargo]} times a rod` : 'Walking'}, ${n} substep${n > 1 ? 's' : ''}`; pill(ctx, 12, 12, text, { size: 16, fill: '#1b2a34d9', color: S.fallen > 0.8 || !S.turns ? CORAL : S.gapShown < 0.012 ? MINT : STRAW }); panel(ctx, S);
    },
  });
})();
