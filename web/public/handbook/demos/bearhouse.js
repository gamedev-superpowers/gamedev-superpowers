// Scale, proportion and consistency. A bear comes home to a cottage built with a tape measure. It gets stuck in the door,
// and the game camera has no room behind it. You decide how much bigger than real things are, for everything or one by one.
// The set comes from media/demo-art/studies.py, where all furniture has its real size.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, soft, near, pill } = Levels;
  const W = U.W, VIEW = 400, BAR = 62, H = VIEW + BAR;
  const BODY = { wide: 0.90, tall: 1.80 }, BOOM = 3.2, ROOM = [4.8, 2.4, 3.7]; // the bear's collision capsule, the camera's distance and the real room, in metres
  const LOW = 0.6, HIGH = 1.9, FIT = 0.12; // the range of the sliders, and how far a thing may stray from the rest

  // ---------------------------------------------------------------- shaders
  const LIGHT = `const vec3 SUN = normalize(vec3(-0.42, 0.78, 0.50)), DAY = vec3(1.0, 0.86, 0.66) * 2.5; uniform float uFlat, uTime, uInside; uniform vec3 uRoom, uFire; const vec3 MIST = vec3(0.56, 0.66, 0.60);
    float corner(vec3 p) { vec3 q = vec3(uRoom.x * 0.5 - abs(p.x), p.y, p.z + uRoom.z * 0.5); if (q.x < -0.02 || q.z < -0.02 || p.z > uRoom.z * 0.5 + 0.02) return 1.0; vec3 s = smoothstep(vec3(-0.12), vec3(0.75), q); return 0.35 + 0.65 * s.x * s.z * (0.55 + 0.45 * s.y); }`;
  const SURFACE = `${NOISE} ${SHADOW} ${BUMP} ${LIGHT} varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    float plank(vec2 p, float wide, out float id) { float row = floor(p.y / wide), x = p.x / 1.7 + hash(vec2(row, 3.0)) * 9.0; id = hash(vec2(floor(x), row)); vec2 f = vec2(fract(x) * 1.7, fract(p.y / wide) * wide), e = min(f, vec2(1.7, wide) - f); return smoothstep(0.0, 0.010, min(e.x, e.y)); }
    float grain(vec2 p) { return noise(p * vec2(3.0, 42.0)) * 0.6 + noise(p * vec2(7.0, 110.0)) * 0.4; }
    void main() {
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; if (dot(N, V) < 0.0) N = -N; float kind = floor(vKind + 0.5), ao = clamp(vLight, 0.0, 1.0) * corner(vAt), gloss = 0.04, id = 0.0, haze = 0.0, bh = 0.0; vec3 glow = vec3(0.0);
      if (kind == 10.0) { // a wall: boards below, plaster above
        vec2 p = abs(N.x) > 0.5 ? vAt.zy : vAt.xy; float dado = uRoom.y * 0.36, low = step(vAt.y, dado), m = plank(p.yx, 0.15, id); base = mix(vec3(0.72, 0.62, 0.47) * (0.90 + 0.2 * cloudy(p * 1.7)), vec3(0.16, 0.30, 0.26) * (0.8 + 0.35 * id) * mix(0.45, 1.0, m), low); float rail = smoothstep(0.05, 0.04, abs(vAt.y - dado)); base = mix(base, vec3(0.42, 0.26, 0.14), rail); if (abs(N.y) > 0.5) base = vec3(0.42, 0.26, 0.14); }
      else if (kind == 11.0) { float m = plank(vAt.xz, 0.19, id); base = mix(vec3(0.40, 0.235, 0.12), vec3(0.52, 0.33, 0.18), id) * (0.75 + 0.45 * grain(vAt.xz)) * mix(0.4, 1.0, m); gloss = 0.16; }
      else if (kind == 12.0) { vec2 p = vAt.xz; float far = length(p); base = mix(vec3(0.085, 0.17, 0.045), vec3(0.19, 0.28, 0.075), cloudy(p * 0.5)) * (0.6 + 0.8 * noise(p * vec2(46.0, 13.0))); vec2 g = floor(p * 5.0), f = fract(p * 5.0) - 0.5 - (vec2(hash(g), hash(g + 7.0)) - 0.5) * 0.6; if (hash(g + 3.0) > 0.86) base = mix(vec3(0.95, 0.90, 0.80), vec3(0.85, 0.35, 0.22), step(0.6, hash(g + 5.0))) * smoothstep(0.17, 0.10, length(f)) + base * smoothstep(0.10, 0.17, length(f)); float way = smoothstep(0.75, 0.55, abs(p.x + uRoom.x * 0.30 + 0.35 * sin(p.y * 0.8))) * step(p.y, -uRoom.z * 0.5); base = mix(base, vec3(0.52, 0.44, 0.32) * (0.8 + 0.4 * noise(p * 7.0)), way); haze = smoothstep(5.0, 15.0, far); }
      else if (kind == 13.0) { base = vec3(0.70, 0.58, 0.42) * (0.75 + 0.3 * grain(vAt.zx)); }
      else if (kind == 0.0) { if (vPaint.r > vPaint.g * 1.25 && vPaint.b < vPaint.g) base *= 0.72 + 0.5 * grain(vOwn.yz + vOwn.xx * 0.7); else base *= 0.92 + 0.16 * noise(vOwn.xy * 30.0); }
      else if (kind == 4.0) base *= 0.88 + 0.24 * noise(vOwn.xz * 55.0 + vOwn.y * 40.0); else if (kind == 5.0) { float s = cloudy(vOwn.xy * 3.0 + vOwn.z); base *= 0.6 + 0.8 * s; bh = s * 0.04; } else if (kind == 1.0) gloss = 0.5;
      // Keep bump() in uniform control flow so HLSL does not flatten every surface branch around it.
      vec3 bn = bump(vAt, N, bh, 1.0); if (kind == 5.0) N = bn;
      bool fur = kind == 0.0 && vTint.x > 1.5; if (fur) { base = vPaint * (0.82 + 0.36 * noise(vOwn.xz * 60.0 + vOwn.y * vec2(21.0, 13.0))); }
      float on = sunlit(vAt, N), nl = max(dot(N, SUN), 0.0); if (uInside > 0.5) on *= 0.42;
      vec3 q = uFire - vAt; float d2 = dot(q, q); vec3 fire = vec3(1.0, 0.48, 0.16) * (0.9 + 0.1 * sin(uTime * 11.0) * sin(uTime * 7.3)) * 1.9 * max(dot(N, normalize(q)) * 0.7 + 0.3, 0.0) / (0.5 + d2);
      vec3 light = mix(vec3(0.30, 0.22, 0.17), vec3(0.42, 0.50, 0.60), N.y * 0.5 + 0.5) * ao * 0.95 + DAY * on * nl * mix(ao, 1.0, 0.6) + fire * ao; vec3 c = base * light + DAY * on * gloss * pow(max(dot(N, normalize(SUN + V)), 0.0), 30.0);
      if (fur) c += base * pow(1.0 - max(dot(N, V), 0.0), 2.5) * (0.5 + DAY * on * 0.5);
      if (kind == 2.0) c = vPaint * 3.0; if (kind == 8.0) c = vec3(0.86, 0.96, 0.92) * 1.15;
      float far = distance(cameraPosition, vAt); if (uInside > 0.5) haze = smoothstep(7.0, 20.0, length(vAt.xz)); gl_FragColor = vec4(mix(c, MIST, haze), 1.0);
    }`;
  const SHELL_V = 'varying vec3 vN, vE; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vE = cameraPosition - p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
  const SHELL_F = 'uniform vec3 uTone; uniform float uShow; varying vec3 vN, vE; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(uTone * (0.10 + 0.95 * pow(f, 2.2)) * uShow, 0.10 * uShow); }';

  // ---------------------------------------------------------------- the cottage, built once
  let stage = null;
  function build(art) {
    const film = Levels.studio({ shadow: matchMedia('(pointer: coarse)').matches ? 1024 : 2048 }), small = Levels.studio({ shadow: 0, samples: 0 }), scene = new T.Scene(), dummy = new T.Object3D();
    const u = { uTime: { value: 0 }, uWind: { value: 0 }, uFlat: { value: 0 }, uInside: { value: 0 }, uRoom: { value: new T.Vector3() }, uFire: { value: new T.Vector3() }, uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: film.shadowSize } };
    const skin = new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, side: T.DoubleSide, uniforms: u }), add = (m, to = scene) => { m.frustumCulled = false; to.add(m); return m; }, one = (part, to) => add(new T.Mesh(art[part].geo, skin), to);
    const box = (kind, n) => add(new T.InstancedMesh(Levels.dress(new T.BoxGeometry(1, 1, 1), '#ffffff', kind), skin, n));
    const G = { film, small, view: small.target(false), copy: small.pass('uniform sampler2D uColor; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(uColor, vUv).rgb, 1.0); }', { uColor: { value: null } }), u, scene, dummy, back: box(10, 3), left: box(10, 1), front: box(10, 2), floor: box(11, 1), beams: box(13, 5), ceiling: box(13, 1) }; G.grass = add(new T.Mesh(Levels.dress(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), '#ffffff', 12), skin));
    for (const part of ['chair', 'table', 'bed', 'door', 'frame', 'pane', 'hearth', 'shelf', 'rug']) G[part] = one(part); G.pane2 = one('pane');
    const pines = add(new T.InstancedMesh(art.pine.geo, skin, 26)); for (let k = 0; k < 26; k++) { const a = Math.PI * (0.98 + 1.04 * (k / 25)), r = 7.2 + U.hash(k, 1) * 5.5; dummy.position.set(Math.cos(a) * r * 1.05, -0.1, Math.sin(a) * r * 0.9); dummy.rotation.set(0, k * 2.1, 0); dummy.scale.setScalar(0.9 + U.hash(k, 2) * 0.7); dummy.updateMatrix(); pines.setMatrixAt(k, dummy.matrix); }
    // the bear: every limb turns around its own joint
    const bear = new T.Group(), hips = new T.Group(); scene.add(bear); bear.add(hips); const limb = (part, side = 1) => { const m = new T.InstancedMesh(art[part].geo, skin, 1), g = new T.Group(), [x, y, z] = art[part].joint; m.setMatrixAt(0, new T.Matrix4().makeScale(side, 1, 1)); m.setColorAt(0, new T.Color(2, 1, 1)); add(m, g); g.position.set(x * side, y, z); hips.add(g); return g; };
    Object.assign(G, { bear, hips, torso: limb('torso'), head: limb('head'), arms: [limb('arm', 1), limb('arm', -1)], legs: [limb('leg', 1), limb('leg', -1)] });
    const pts = [], R = BODY.wide / 2; for (let k = 0; k <= 10; k++) pts.push([Math.sin((k / 10) * Math.PI / 2) * R, R - Math.cos((k / 10) * Math.PI / 2) * R]); for (let k = 0; k <= 10; k++) pts.push([Math.cos((k / 10) * Math.PI / 2) * R, BODY.tall - R + Math.sin((k / 10) * Math.PI / 2) * R]);
    const place = [], normal = [], index = [], N = 28; pts.forEach(([r, y], j) => { for (let k = 0; k <= N; k++) { const a = (k / N) * 6.2832, up = j <= 10 ? (y - R) / R : (y - BODY.tall + R) / R; place.push(Math.cos(a) * r, y, Math.sin(a) * r); normal.push(Math.cos(a) * Math.sqrt(Math.max(0, 1 - up * up)), up, Math.sin(a) * Math.sqrt(Math.max(0, 1 - up * up))); if (j && k < N) { const o = j * (N + 1) + k; index.push(o, o - N - 1, o - N, o, o - N, o + 1); } } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(place, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); geo.setIndex(index); G.shellTone = { uTone: { value: new T.Color(C.info) }, uShow: { value: 0 } }; G.shell = add(new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: SHELL_V, fragmentShader: SHELL_F, uniforms: G.shellTone, side: T.DoubleSide, ...Levels.OVER }))); G.shell.renderOrder = 4;
    const lamp = new T.OrthographicCamera(-8, 8, 6.5, -6.5, 1, 40); lamp.position.set(-0.42, 0.78, 0.50).multiplyScalar(18); lamp.lookAt(0, 0, 0); lamp.updateMatrixWorld(); lamp.updateProjectionMatrix(); u.uShadowView.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse); G.lamp = lamp;
    return G;
  }
  const art = () => Levels.load('cottage'), camera = new T.PerspectiveCamera(30, W / VIEW, 1, 60), game = new T.PerspectiveCamera(60, 1.6, 0.12, 60);
  camera.updateProjectionMatrix();
  const frame = (k) => { const v = Math.max(0, k - 1.4) * 0.7 + 1.12; camera.position.set(0.55, 1.2 + 4.3 * v, 11.2 * v); camera.lookAt(0.55, 1.42 + Math.max(0, k - 1.4), 0); camera.updateMatrixWorld(); };
  const screen = (x, y, z) => GL.toScreen([x, y, z], camera, 0, 0, W, VIEW) || [-99, -99];

  // ---------------------------------------------------------------- where everything stands for the sizes chosen now
  const KEYS = ['room', 'door', 'chair', 'table', 'bed'];
  function plan(S) { // widths grow faster than heights at the door: people walk through it, and a tall one looks like a gate
    const k = S.k, w = ROOM[0] * k.room, h = ROOM[1] * k.room, d = ROOM[2] * k.room, dw = 0.80 * k.door, dh = 2.0 * (1 + (k.door - 1) * 0.35), tx = 0.52 * k.room, tz = 0.32 * k.room;
    return { w, h, d, dw, dh, door: [-0.30 * w, -d / 2], table: [tx, tz], chair: [tx - 0.40 * k.table - 0.20 * k.chair, tz], bed: [w / 2 - 0.62 * k.bed - 0.12, -d / 2 + 1.12 * k.bed], hearth: [-w / 2 + 0.07, 0.16 * d] };
  }
  const size = (S, key) => { const p = S.p, k = S.k[key], cm = (v) => Math.round(v * 100); return key === 'room' ? `ceiling ${cm(p.h)} cm` : key === 'door' ? `${cm(p.dw)} × ${cm(p.dh)} cm` : key === 'chair' ? `seat ${cm(0.45 * k)} cm` : key === 'table' ? `top ${cm(0.75 * k)} cm` : `${cm(1.0 * k)} × ${cm(2.0 * k)} cm`; };
  const odd = (S, key) => { const r = S.k[key] / S.k.room; return key === 'room' ? 0 : r < 1 - FIT ? -1 : r > 1 + FIT ? 1 : 0; };
  const NAMES = { door: 'door', chair: 'chair', table: 'table', bed: 'bed' };
  function verdict(S) {
    const b = S.bear, wide = Math.round(S.p.dw * 100); if (b.does === 'stuck') return S.p.dh < BODY.tall + 0.05 ? [C.bad, 'Its head hits the frame'] : [C.bad, `Stuck: the door is ${wide} cm, its capsule ${BODY.wide * 100}`];
    if (b.broke) return [C.bad, 'Crack. Next to the rest, that chair is a toy']; const wrong = KEYS.filter((k) => odd(S, k)); if (wrong.length) { const k = wrong[0]; return [C.bad, odd(S, k) < 0 ? `The ${NAMES[k]} looks like a toy` : `The ${NAMES[k]} looks like a giant’s`]; }
    if (S.k.room < 1.2) return [C.yellow, 'Real sizes, and it feels cramped']; if (S.k.room > 1.68) return [C.yellow, 'Now the bear looks like a cub']; return [C.good, 'Just right'];
  }

  // ---------------------------------------------------------------- the bear's day
  function init() { const S = { t: 0, k: { room: 1, door: 1, chair: 1, table: 1, bed: 1 }, mine: false, last: -99, tour: 0, clock: 0, bear: { x: 0, z: 0, turn: 0, y: 0, sit: 0, lie: 0, step: 0, go: 0, eat: 0, does: 'come', t: 0, broke: false, shell: 0, say: null }, boom: BOOM, fill: 0, look: [0, 2, 9], eye: [0, 2, 9], hand: null }; S.p = plan(S); S.bear.x = S.p.door[0]; S.bear.z = S.p.door[1] - 1.9; return S; }
  const turnTo = (a, b, rate, dt) => { let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * (1 - Math.exp(-rate * dt)); };
  function live(S, dt) {
    const b = S.bear, p = S.p, walk = (x, z, speed = 1.25) => { const dx = x - b.x, dz = z - b.z, l = Math.hypot(dx, dz), s = Math.min(l, speed * dt); if (l > 0.02) { b.x += (dx / l) * s; b.z += (dz / l) * s; b.turn = turnTo(b.turn, Math.atan2(dx, dz), 8, dt); b.go = near(b.go, 1, 10, dt); b.step += s * 5.2; } return l < 0.05; }, next = (does) => { b.does = does; b.t = 0; };
    const fits = p.dw >= BODY.wide + 0.02 && p.dh >= BODY.tall + 0.05, still = () => (b.go = near(b.go, 0, 10, dt)), seat = 0.475 * S.k.chair, top = 0.56 * S.k.bed; b.t += dt; let sit = 0, lie = 0, eat = 0;
    const at = b.does;
    if (at === 'come') { if (walk(p.door[0], p.door[1] - 0.62)) next(fits ? 'enter' : 'stuck'); }
    else if (at === 'stuck') { still(); b.turn = turnTo(b.turn, 0, 8, dt); const push = Math.max(0, Math.sin(b.t * 2.6)) ** 0.6; b.x = near(b.x, p.door[0], 6, dt); b.z = p.door[1] - 0.62 + push * 0.42; b.step += dt * 7 * push; b.go = 0.35 * push; if (fits && b.t > 0.5) next('enter'); }
    else if (at === 'enter') { if (walk(p.door[0], p.door[1] + 0.85)) next('seat'); }
    else if (at === 'seat') { if (walk(p.chair[0] - 0.02, p.chair[1] - 0.66 * S.k.chair - 0.25)) next('turn'); }
    else if (at === 'turn') { if (walk(p.chair[0] + 0.05, p.chair[1], 0.8) || b.t > 1.2) next('sit'); }
    else if (at === 'sit') { still(); b.turn = turnTo(b.turn, Math.PI / 2, 7, dt); b.x = near(b.x, p.chair[0] + 0.02 * S.k.chair, 6, dt); b.z = near(b.z, p.chair[1], 6, dt); sit = 1; const toy = odd(S, 'chair') < 0; if (!b.broke && toy && b.t > 0.75) { b.broke = true; b.t = 0.8; } if (b.broke && !toy) { b.broke = false; b.t = 0; } if (b.t > 1.2 && !b.broke) eat = 1; if (b.t > (b.broke ? 4.5 : 6.2)) { b.broke = false; next('rise'); } }
    else if (at === 'rise') { still(); if (b.t > 0.5) next('tobed'); }
    else if (at === 'tobed') { const front = p.table[1] + 0.62 * S.k.table + 0.55; b.leg ??= 0; const way = [[p.chair[0], front], [p.bed[0] - 0.2, front], [p.bed[0], p.bed[1] + 1.05 * S.k.bed + 0.45]]; if (walk(...way[b.leg], 1.5)) b.leg++; if (b.leg >= way.length) { b.leg = 0; next('lie'); } }
    else if (at === 'lie') { still(); b.turn = turnTo(b.turn, 0, 9, dt); lie = b.t > 0.4 ? 1 : 0; b.x = near(b.x, p.bed[0], 5, dt); b.z = near(b.z, lie ? p.bed[1] + Math.min(0.98 * S.k.bed, 1.02) : p.bed[1] + 1.05 * S.k.bed + 0.45, 4, dt); if (b.t > 5) next('wake'); }
    else if (at === 'wake') { still(); b.z = near(b.z, p.bed[1] + 1.05 * S.k.bed + 0.45, 4, dt); if (b.t > 0.8) next('leave'); }
    else if (at === 'leave') { const front = p.table[1] + 0.62 * S.k.table + 0.55; b.leg ??= 0; const way = [[p.bed[0] - 0.4, front], [p.chair[0] - 0.55, front], [p.door[0], p.door[1] + 0.9], [p.door[0], p.door[1] - 1.9]]; if (walk(...way[b.leg], 1.6)) b.leg++; if (b.leg >= way.length) { b.leg = 0; S.home = (S.home || 0) + 1; next('come'); } }
    b.sit = near(b.sit, sit, 7, dt); b.lie = near(b.lie, lie, 5, dt); b.eat = near(b.eat, eat, 6, dt); b.fall = near(b.fall || 0, b.broke ? 1 : 0, 16, dt); b.y = b.sit * lerp(seat - 0.45, -0.38, b.fall) + b.lie * (top + 0.26); b.shell = near(b.shell, at === 'stuck' || (at === 'come' && b.z > p.door[1] - 1.3) || (at === 'enter' && b.z < p.door[1] + 0.5) ? 1 : 0, 6, dt);
  }
  // The game camera wants to be BOOM metres behind the bear. A wall or the ceiling pushes it closer.
  function follow(S, P, dt) {
    const b = S.bear, p = S.p, dir = [Math.sin(b.turn), Math.cos(b.turn)], head = [b.x, 1.5 + b.y * 0.8, b.z], want = [head[0] - dir[0] * BOOM, head[1] + 0.75, head[2] - dir[1] * BOOM]; let t = 1; const inside = b.z > p.door[1], room = 0.22;
    if (inside) { const hit = (from, to, wall) => (to - from ? (wall - from) / (to - from) : 9); for (const [i, wall, sign] of [[0, p.w / 2 - room, 1], [0, -p.w / 2 + room + (Math.abs(b.z - p.hearth[1]) < 1.0 * S.k.room ? 0.72 * S.k.room : 0), -1], [2, p.d / 2 - room, 1], [2, -p.d / 2 + room, -1], [1, p.h - room, 1]]) { if ((want[i] - wall) * sign <= 0) continue; const v = clamp(hit(head[i], want[i], wall), 0.12, 1), x = head[0] + (want[0] - head[0]) * v; if (i === 2 && sign < 0 && Math.abs(x - p.door[0]) < p.dw / 2 - 0.05) continue; t = Math.min(t, v); } }
    S.boomTo = t * BOOM; S.boom = near(S.boom, S.boomTo, S.boomTo < S.boom ? 14 : 4, dt); const v = S.boom / BOOM; S.eye = head.map((h, i) => near(S.eye[i], h + (want[i] - h) * v, 10, dt)); S.look = [head[0] + dir[0] * 1.2, head[1] - 0.35, head[2] + dir[1] * 1.2].map((h, i) => near(S.look[i], h, 9, dt)); S.fov = P.fov; S.fill = clamp(BODY.tall / (2 * Math.max(0.4, S.boom) * Math.tan((P.fov * Math.PI) / 360)), 0, 1.5);
  }
  const set = (S, key, v) => { v = clamp(v, LOW, HIGH); if (key === 'room') { const r = v / S.k.room; for (const k of KEYS) S.k[k] = clamp(S.k[k] * r, LOW, HIGH); S.k.room = v; } else S.k[key] = v; };
  const card = (k) => (k ? [154 + (k - 1) * 121, VIEW + 6, 117, BAR - 12] : [6, VIEW + 6, 144, BAR - 12]), track = (k) => [card(k)[0] + 12, card(k)[2] - 24], toX = (k, v) => track(k)[0] + ((v - LOW) / (HIGH - LOW)) * track(k)[1];
  function grab(S, x, y) { // a thing in the picture that you can take hold of
    const p = S.p, k = S.k, list = [['door', screen(p.door[0], p.dh / 2, p.door[1])], ['chair', screen(p.chair[0], 0.5 * k.chair, p.chair[1])], ['table', screen(p.table[0], 0.6 * k.table, p.table[1])], ['bed', screen(p.bed[0], 0.5 * k.bed, p.bed[1])]]; let best = null, reach = 44; for (const [key, [a, b]] of list) { const d = Math.hypot(a - x, b - y); if (d < reach) { reach = d; best = key; } } return best;
  }
  // The page's own day: what it changes, and what has to happen before it goes on.
  const TOUR = [{ when: (S) => S.bear.does === 'stuck' && S.bear.t > 3.6, key: 'room', to: 1.4 }, { when: (S) => S.bear.does === 'lie' && S.bear.t > 1, key: 'chair', to: 1.0 }, { when: (S) => S.bear.broke && S.bear.t > 3.2, key: 'chair', to: 1.4 }, { when: (S) => S.bear.does === 'leave' && S.home > 1 && S.bear.leg > 2, key: 'room', to: 1.0 }];
  function update(S, dt, P, I) {
    S.t += dt; const m = I.mouse;
    if (!I.auto) { if (!S.mine) { S.mine = true; S.move = null; S.hand = null; } S.last = S.t; } else if (S.mine && S.t - S.last > 25) { const eye = S.eye; Object.assign(S, init(), { t: S.t, eye }); }
    if (S.mine) {
      if (m.clicked) { const k = m.y > VIEW ? clamp(Math.floor((m.x - 31) / 121), 0, 4) : -1; S.held = k >= 0 ? { key: KEYS[k], card: k } : (() => { const key = grab(S, m.x, m.y); return key ? { key, y: m.y, from: S.k[key] } : null; })(); }
      if (!m.down) S.held = null; if (S.held) { S.pick = S.held.key; if (S.held.card != null) { const [x, w] = track(S.held.card); let v = LOW + clamp((m.x - x) / w, 0, 1) * (HIGH - LOW); if (Math.abs(v - S.k.room) < 0.05 && S.held.key !== 'room') v = S.k.room; set(S, S.held.key, v); } else set(S, S.held.key, S.held.from * Math.exp((S.held.y - m.y) / 130)); }
      const step = (I.keys.has('ArrowRight') ? 1 : 0) - (I.keys.has('ArrowLeft') ? 1 : 0); S.pick ||= 'room'; if (step) set(S, S.pick, S.k[S.pick] + step * 0.5 * dt); if (I.pressed.has('ArrowDown') || I.pressed.has('ArrowUp')) S.pick = KEYS[(KEYS.indexOf(S.pick) + (I.pressed.has('ArrowDown') ? 1 : 4)) % 5];
    } else {
      const act = TOUR[S.tour]; if (!S.move && act.when(S)) S.move = { t: 0, from: S.k[act.key], key: act.key, to: act.to };
      if (S.move) { const mv = S.move, k = KEYS.indexOf(mv.key); mv.t += dt; const u = soft((mv.t - 0.7) / 1.1); set(S, mv.key, lerp(mv.from, mv.to, u)); S.hand = [toX(k, S.k[mv.key]) + (1 - soft(mv.t / 0.5)) * 40, VIEW + 40 - (1 - soft(mv.t / 0.5)) * 60]; if (mv.t > 2.2) { S.move = null; S.hand = null; S.tour = (S.tour + 1) % TOUR.length; if (!S.tour) S.home = 0; } }
    }
    S.p = plan(S); frame(S.k.room); live(S, dt); follow(S, P, dt);
  }

  // ---------------------------------------------------------------- picture
  function pose(G, S, P) {
    const { u, dummy } = G, p = S.p, k = S.k, b = S.bear, wall = 0.14, block = (m, i, x, y, z, sx, sy, sz) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.instanceMatrix.needsUpdate = true; };
    u.uTime.value = S.t; u.uRoom.value.set(p.w, p.h, p.d); const zb = -p.d / 2 - wall / 2, x0 = -p.w / 2, x1 = p.w / 2, a = p.door[0] - p.dw / 2, c = p.door[0] + p.dw / 2;
    block(G.back, 0, (x0 + a) / 2, p.h / 2, zb, a - x0, p.h, wall); block(G.back, 1, (c + x1) / 2, p.h / 2, zb, x1 - c, p.h, wall); block(G.back, 2, p.door[0], (p.dh + p.h) / 2, zb, p.dw, Math.max(0.01, p.h - p.dh), wall);
    block(G.left, 0, x0 - wall / 2, p.h / 2, 0, wall, p.h, p.d + wall * 2); block(G.front, 0, 0, p.h / 2, p.d / 2 + wall / 2, p.w, p.h, wall); block(G.front, 1, x1 + wall / 2, p.h / 2, 0, wall, p.h, p.d + wall * 2); block(G.floor, 0, 0, -0.06, 0, p.w + wall * 2, 0.13, p.d + wall * 2); block(G.ceiling, 0, 0, p.h + 0.05, 0, p.w, 0.06, p.d);
    for (let i = 0; i < 5; i++) block(G.beams, i, lerp(x0 + 0.1, x1 - 0.1, i / 4), p.h - 0.02, 0, 0.09 * k.room, 0.13 * k.room, p.d + 0.3); G.grass.position.y = -0.12;
    const put = (m, x, y, z, turn, sx, sy = sx, sz = sx) => { m.position.set(x, y, z); m.rotation.set(0, turn, 0); m.scale.set(sx, sy, sz); }, open = b.does === 'come' ? soft((b.z - p.door[1] + 1.7) / 0.7) : b.does === 'stuck' || b.does === 'enter' || b.does === 'leave' ? 1 : 0; S.open = near(S.open || 0, open, 6, 0.016);
    put(G.frame, p.door[0], 0, zb, 0, k.door, p.dh / 2.0, 1); put(G.door, p.door[0] - 0.40 * k.door, 0, zb + 0.05, -1.75 * S.open, k.door, p.dh / 2.0, 1); put(G.pane, 0.12 * p.w, 0.60 * p.h, -p.d / 2 + 0.02, 0, k.room); put(G.pane2, 0, 0.60 * p.h, p.d / 2 - 0.02, Math.PI, k.room); put(G.shelf, -0.07 * p.w, 0.66 * p.h, -p.d / 2 + 0.01, 0, k.room * 0.72); put(G.hearth, ...[p.hearth[0], 0, p.hearth[1]], Math.PI / 2, k.room * 0.86, p.h / 3.12, k.room * 0.86); put(G.rug, p.w * 0.02, 0.01, p.d * 0.25, 0, k.room); u.uFire.value.set(p.hearth[0] + 0.55 * k.room, 0.35 * k.room, p.hearth[1]);
    put(G.table, p.table[0], 0, p.table[1], Math.PI / 2, k.table); put(G.bed, p.bed[0], 0, p.bed[1], 0, k.bed); put(G.chair, p.chair[0], 0, p.chair[1], Math.PI / 2, k.chair * (1 + 0.35 * b.fall), k.chair * (1 - 0.72 * b.fall), k.chair * (1 + 0.35 * b.fall)); G.chair.rotation.z = 0.12 * b.fall;
    // the bear
    const sw = Math.sin(b.step) * b.go, up = 1 - b.sit - b.lie, bump = b.does === 'stuck' ? Math.max(0, Math.sin(b.t * 2.6)) ** 3 : 0; G.bear.position.set(b.x, Math.max(-0.4, b.y) + Math.abs(sw) * 0.035 * up, b.z); G.bear.rotation.set(-Math.PI / 2 * b.lie, b.turn, 0, 'YXZ'); G.hips.rotation.set(0.05 * b.go - 0.10 * bump, 0, 0.055 * sw); G.hips.scale.set(1 + 0.03 * bump, 1 - 0.02 * bump, 1);
    G.legs[0].rotation.set(sw * 0.6 - 1.42 * b.sit, 0, 0.12 * b.sit); G.legs[1].rotation.set(-sw * 0.6 - 1.42 * b.sit, 0, -0.12 * b.sit); const spoon = b.eat * (0.5 + 0.5 * Math.sin(S.t * 3.2)), breath = b.lie * Math.sin(S.t * 1.8) * 0.04;
    G.arms[0].rotation.set(-sw * 0.55 - b.sit * 0.55 - b.eat * (0.35 + 0.75 * spoon) - 0.5 * bump, 0, -0.35 * b.eat * spoon - 0.5 * bump + breath); G.arms[1].rotation.set(sw * 0.55 - b.sit * 0.75 - 0.5 * bump, 0, 0.5 * bump - breath); G.head.rotation.set(0.10 * b.sit + 0.16 * spoon + 0.18 * bump - 0.25 * b.fall, 0.12 * Math.sin(S.t * 0.7) * up, 0.05 * sw + 0.16 * b.fall * Math.sin(S.t * 6)); G.torso.scale.set(1 + breath, 1, 1 + breath);
    G.shell.position.set(b.x, 0, b.z); G.shellTone.uShow.value = P.capsule ? b.shell : 0; G.shell.visible = P.capsule && b.shell > 0.01; G.shellTone.uTone.value.set(b.does === 'stuck' ? C.bad : C.info);
  }
  const INSET = [W - 226, 10, 216, 135];
  function render(ctx, G, S) {
    const { u, film, small } = G, r = GL.get(), auto = r.autoClear; r.autoClear = true; r.setClearColor('#c0cbbf'); const inner = [G.front, G.pane2, G.ceiling, G.beams], show = (list, v) => list.forEach((m) => (m.visible = v)), shell = G.shell.visible;
    show(inner, false); u.uFlat.value = 1; u.uShadow.value = null; G.grass.visible = G.shell.visible = false; r.setRenderTarget(film.shadow); r.clear(); r.render(G.scene, G.lamp); u.uFlat.value = 0; u.uShadow.value = film.shadow.depthTexture; G.grass.visible = true; G.shell.visible = shell; r.autoClear = auto;
    film.shoot(ctx, G.scene, camera, 0, 0, W, VIEW, { glow: 0.30, cut: 1.05, light: 0.92, edge: 0.55 });
    // the same moment through the game camera
    show(inner, true); u.uInside.value = S.bear.z > S.p.door[1] ? 1 : 0; G.shell.visible = false; game.position.set(...S.eye); game.lookAt(...S.look); game.fov = S.fov || 60; game.updateMatrixWorld(); game.updateProjectionMatrix(); const [x, y, w, h] = INSET; ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.clip(); const [pw, ph] = film.pixels(ctx, w, h), page = r.domElement; small.size(G.view, pw, ph); small.develop(r, G.scene, game, pw, ph, G.view, { glow: 0.25, cut: 1.05, light: 1.1, edge: 0.4 }); G.copy.uniforms.uColor.value = G.view.texture; r.setViewport(0, 0, pw, ph); small.draw(r, G.copy, null); r.setViewport(0, 0, page.width, page.height); ctx.drawImage(page, 0, page.height - ph, pw, ph, x, y, w, h); ctx.restore(); u.uInside.value = 0; show(inner, false); G.shell.visible = shell;
  }
  function draw(ctx, S, P, w, h, I) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h); const parts = art();
    if (!parts || !GL.ok()) { U.text(ctx, GL.ok() ? 'The porridge is still too hot' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    stage ||= build(parts); pose(stage, S, P); render(ctx, stage, S);
    const [ix, iy, iw, ih] = INSET, tight = S.boom < BOOM * 0.55; ctx.lineWidth = 2.5; ctx.strokeStyle = tight ? C.bad : '#f6f4ecb0'; ctx.beginPath(); ctx.roundRect(ix, iy, iw, ih, 9); ctx.stroke(); pill(ctx, tight ? `Wall: camera only ${S.boom.toFixed(1)} m behind` : `Game camera, ${S.boom.toFixed(1)} m behind`, ix + iw, iy + ih + 5, tight ? C.bad : C.ink, { align: 'right', dot: false, size: 13 });
    const [tone, words] = verdict(S); pill(ctx, words, 12, 12, tone, { size: 15 });
    const tag = (key, x, y, z) => { const o = odd(S, key); if (!o) return; const [sx, sy] = screen(x, y, z); pill(ctx, o < 0 ? 'toy' : 'giant', sx, sy - 26, C.bad, { align: 'center', dot: false, size: 13 }); }, p = S.p, k = S.k; tag('door', p.door[0], p.dh, p.door[1]); tag('chair', p.chair[0], k.chair * 1.05, p.chair[1]); tag('table', p.table[0], k.table * 1.1, p.table[1]); tag('bed', p.bed[0], k.bed * 0.9, p.bed[1]);
    if (S.bear.lie > 0.8) for (let n = 0; n < 3; n++) { const v = (S.t * 0.4 + n / 3) % 1, [zx, zy] = screen(p.bed[0], k.bed * 0.9, p.bed[1] - k.bed * 0.7); ctx.globalAlpha = Math.sin(v * Math.PI); U.text(ctx, 'z', zx + 12 + v * 22, zy - v * 34, C.ink, 13 + v * 9); ctx.globalAlpha = 1; }
    // a card for every size
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, BAR);
    KEYS.forEach((key, i) => { const [x, y, cw, ch] = card(i), o = odd(S, key), color = o ? C.bad : key === 'room' ? (k.room < 1.2 || k.room > 1.68 ? C.yellow : C.good) : C.good, hot = S.held?.key === key || (!S.mine && S.move?.key === key); ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 11); ctx.fillStyle = hot ? '#2a2d30' : C.bg2; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = hot ? C.ink : o ? C.bad : C.line; ctx.stroke();
      U.text(ctx, key === 'room' ? 'Everything' : key[0].toUpperCase() + key.slice(1), x + 10, y + 16, C.ink, 12.5); U.text(ctx, `×${k[key].toFixed(2)}`, x + cw - 10, y + 16, color, 12.5, 'right'); U.text(ctx, size(S, key), x + 10, y + 31, C.mute, 11.5); const [tx, tw] = track(i), ty = y + ch - 9; ctx.fillStyle = C.line; ctx.beginPath(); ctx.roundRect(tx, ty - 2, tw, 4, 2); ctx.fill(); if (key !== 'room') { ctx.fillStyle = C.ink; ctx.fillRect(toX(i, k.room) - 1, ty - 6, 2, 12); } U.circle(ctx, toX(i, k[key]), ty, 6.5, color, C.bg); });
    if (S.hand) U.pointer(ctx, ...S.hand);
    U.captions = [{ color: tone, caption: `The ceiling is ${Math.round(S.p.h * 100)} cm, against 240 in a real room. The bear stays ${BODY.tall * 100} cm tall and fills ${Math.round(Math.min(1, S.fill) * 100)}% of the height of the game picture.` }];
  }

  define('scale-proportion-and-consistency', {
    h: H, fidelity: 'playable', play: { controls: 'resize the furniture', tap: 'Tap' },
    params: [{ k: 'fov', label: 'Field of view of the game camera', min: 40, max: 85, step: 1, v: 60, unit: '°' }, { k: 'capsule', label: 'Show the collision capsule', type: 'bool', v: true }],
    hint: 'This cottage was measured with a tape and it is still wrong: the bear sticks in the door, and in the small picture the walls push the game camera into its back. Drag “Everything” to the right until it fits. Then move one thing back to its real size, or drag the chair or the bed up and down in the picture. Nothing about a real-size chair is wrong except that everything around it is bigger. The white mark on each slider is the size that matches the rest.',
    modelNote: 'The capsule is 90 cm wide and the camera wants to be 3.2 m behind the bear. Both numbers are ours. The door grows more in width than in height, so that it stays close to the 110 to 140 by 210 to 230 cm that a UE5 guide starts from for a 180 cm character. When a thing counts as a toy, at 12% off the rest, and when a room counts as cramped are also our choices. Look through your own camera before you trust any table.',
    init, update, draw,
  });
})();
