// needs: glow
// What the coin slot asked for: a sun fires at three hundred players at once. You draw how hard it fires over two
// minutes, and every player who is hit drops a coin under the moment it happened. Then you play it yourself.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill, DOT } = Glow;
  const W = U.W, VIEW = 366, PANEL = 236, H = VIEW + PANEL, TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the game
  // Ships circle on one ring and can only turn round. Shots leave the sun in rings of a few and cross the orbit once.
  const LONG = 120, CELLS = 60, CROWD = 300, ORBIT = 4, CORE = 1.25, SPIN = 1.25, WIDE = 0.15, TICK = 1 / 20;
  const REST = 0.05;
  const level = (ramp, t) => { const x = clamp(t / LONG * CELLS - 0.5, 0, CELLS - 1), i = Math.floor(x); return lerp(ramp[i], ramp[Math.min(CELLS - 1, i + 1)], x - i); };
  const RAMPS = [
    { name: 'Straight up', at: (t) => 0.1 + 0.9 * t / 100 },
    { name: 'With rests', at: (t) => { const wave = Math.floor(t / 20), u = t % 20; return u > 14.5 ? 0 : 0.18 + wave * 0.165 + 0.1 * u / 14.5; } },
    { name: 'A ceiling', at: (t) => { const u = t % 20; return u > 14.5 ? 0 : Math.min(0.46, 0.18 + Math.floor(t / 20) * 0.165 + 0.1 * u / 14.5); } },
    { name: 'A wall', at: (t) => (t < 28 ? 0.12 : 1) },
  ];
  const draw = ({ at }) => Float32Array.from({ length: CELLS }, (_, i) => clamp(at((i + 0.5) / CELLS * LONG), 0, 1));

  function volleys(ramp) {
    const list = [], random = U.rng(11); let t = 1.2, turn = 0;
    while (t < LONG) {
      const d = level(ramp, t); if (d < REST) { t += 0.25; continue; }
      const n = 2 + Math.round(d * 5), speed = 1.9 + 4.6 * d; turn += 0.35 + random() * 0.9;
      list.push({ t, n, speed, a: turn % TAU, cross: t + (ORBIT - CORE) / speed, power: d });
      t += lerp(1.5, 0.42, d);
    }
    return list;
  }
  const KINDS = [{ name: 'new', color: '#ffd24a' }, { name: 'regular', color: '#4fd8d0' }, { name: 'skilled', color: '#c9a6ff' }];
  const people = () => { const random = U.rng(5); return Array.from({ length: CROWD }, (_, i) => { const u = (i + 0.5) / CROWD, skill = u < 0.45 ? 0.30 * u / 0.45 : u < 0.8 ? 0.34 + 0.32 * (u - 0.45) / 0.35 : 0.72 + 0.28 * (u - 0.8) / 0.2; return { skill, kind: skill < 0.32 ? 0 : skill < 0.7 ? 1 : 2, start: random() * TAU, dir: random() < 0.5 ? 1 : -1, seed: Math.floor(random() * 1e6), lane: (random() - 0.5) * 0.62 }; }); };
  const PEOPLE = people();
  // How close a ship comes to a ring of shots when both reach the orbit.
  const miss = (shot, a) => { const step = TAU / shot.n; return Math.abs(((a - shot.a) % step + step * 1.5) % step - step / 2); };

  // One player, start to finish: they see a shot late, sometimes miss it, and tire while nothing lets up.
  function play(p, ramp, shots) {
    const random = U.rng(p.seed), late = lerp(0.60, 0.17, p.skill), sharp = lerp(0.11, 0.62, p.skill), sloppy = lerp(0.13, 0.02, p.skill);
    let a = p.start, dir = p.dir, first = 0, tired = 0, wait = 0; const turns = [[0, a, dir]];
    for (let t = 0; t < LONG; t += TICK) {
      const d = level(ramp, t); tired = clamp(tired + (d < REST ? -0.14 : d * 0.030 * (1.35 - p.skill * 0.7)) * TICK, 0, 1);
      while (first < shots.length && shots[first].cross < t) { const s = shots[first++], when = a - dir * SPIN * (t - s.cross); if (miss(s, when) < WIDE) return { turns, end: s.cross, a: when }; }
      a += dir * SPIN * TICK; wait -= TICK;
      if (wait > 0 || random() > sharp * (1 - 0.75 * tired)) continue;
      let ahead = 9, other = 9;
      for (let k = first; k < shots.length && shots[k].t + late < t; k++) { const s = shots[k], dt = s.cross - t; if (dt > 1.6) break; const blur = WIDE + 0.05 + (random() - 0.35) * sloppy; if (miss(s, a + dir * SPIN * dt) < blur) ahead = Math.min(ahead, dt); if (miss(s, a - dir * SPIN * dt) < blur) other = Math.min(other, dt); }
      if (ahead < 9 && other > ahead) { dir = -dir; wait = 0.14; turns.push([t, a, dir]); }
    }
    return { turns, end: Infinity, a };
  }
  // Where a player's ship was at any moment, from the turns it took.
  function where(run, t) { let k = run.at || 0; const { turns } = run; if (turns[k][0] > t) k = 0; while (k + 1 < turns.length && turns[k + 1][0] <= t) k++; run.at = k; return [turns[k][1] + turns[k][2] * SPIN * (t - turns[k][0]), turns[k][2]]; }

  function restart(S) { S.shots = volleys(S.ramp); S.runs = []; S.now = 0; S.report = null; }
  // A few players at a time, so the page never waits.
  function study(S) {
    const stop = performance.now() + 5; while (S.runs.length < CROWD && performance.now() < stop) S.runs.push(play(PEOPLE[S.runs.length], S.ramp, S.shots));
    if (S.runs.length === CROWD && !S.report) {
      const ends = KINDS.map((_, k) => S.runs.filter((_, i) => PEOPLE[i].kind === k).map((r) => r.end).sort((a, b) => a - b)), mid = ends.map((e) => e[Math.floor(e.length / 2)]), all = S.runs.map((r) => r.end).sort((a, b) => a - b), left = all.filter((e) => e === Infinity).length;
      const mean = all.reduce((a, e) => a + Math.min(e, LONG), 0) / CROWD, spread = Math.min(all[Math.floor(CROWD * 0.8)], LONG) - all[Math.floor(CROWD * 0.2)];
      S.report = { mid, left, mean, spread, hour: Math.round(3600 / (mean + 4)), all };
    }
  }

  // ---------------------------------------------------------------- the picture
  const STRETCH = 1.36, LENS = 31, EYE = [0, 9.4, 10.6], LOOK = [0, 0.05, 0.25];
  const basis = (() => { const f = LOOK.map((v, k) => v - EYE[k]), len = Math.hypot(...f), [, fy, fz] = f.map((v) => v / len); return { fy, fz, zoom: 1 / Math.tan(LENS / 2 * Math.PI / 180) }; })();
  const project = ([x, y, z]) => { const dy = y - EYE[1], dz = z - EYE[2], depth = dy * basis.fy + dz * basis.fz, up = -dy * basis.fz + dz * basis.fy, k = basis.zoom * VIEW / 2 / depth; return [W / 2 + x * k, VIEW / 2 - up * k]; };
  const spot = (a, r, y = 0) => [Math.cos(a) * r * STRETCH, y, Math.sin(a) * r];

  const SKY = `uniform float uTime, uHeat;
    void main() {
      vec2 p = vec2(vAt.x * 1.75, vAt.y); float veil = fbm(p * 2.1 + vec2(uTime * 0.008, 4.0)), wisp = fbm(p * 5.0 + veil * 2.4 - uTime * 0.01);
      vec3 c = mix(vec3(0.010, 0.008, 0.040), vec3(0.030, 0.012, 0.075), vAt.y) + mix(vec3(0.030, 0.050, 0.170), vec3(0.210, 0.020, 0.060), uHeat) * smoothstep(0.42, 0.95, veil * 0.7 + wisp * 0.4) + vec3(0.02, 0.09, 0.10) * smoothstep(0.55, 0.9, fbm(p * 3.0 + 9.0)) * (1.0 - uHeat);
      vec2 g = floor(gl_FragCoord.xy / 1.7); float s = hash(g); c += step(0.9972, s) * vec3(0.5, 0.6, 0.85) * (0.55 + 0.45 * sin(uTime * 1.7 + s * 4000.0)) * 0.7;
      gl_FragColor = vec4(c, 1.0);
    }`;
  // The sun is one drawing: rays, a disc and a face that sleeps, smiles or shouts with the line you drew.
  const SUN = `varying vec2 vAt; uniform float uTime, uAnger, uFire, uSleep; uniform vec2 uLook; ${Glow.NOISE}
    float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
    void main() {
      vec2 p = vAt; float r = length(p), a = atan(p.y, p.x), awake = 1.0 - uSleep, px = 0.012;
      float n = a * 16.0 / 6.28318 + uTime * 0.18, tip = abs(fract(n) - 0.5) * 2.0, tall = mod(floor(n + 0.0), 2.0), wob = 0.05 * sin(uTime * (3.0 + uAnger * 9.0) + floor(n) * 2.1);
      float edge = 1.02 + (0.20 + 0.22 * tall + 0.18 * uAnger + 0.20 * uFire + wob) * (1.0 - tip) * (0.55 + 0.45 * awake);
      float ray = smoothstep(edge + px, edge - px, r), disc = smoothstep(1.0 + px, 1.0 - px, r);
      vec3 warm = mix(vec3(1.00, 0.50, 0.07), vec3(1.0, 0.115, 0.030), uAnger), dark = vec3(0.17, 0.018, 0.02);
      float boil = fbm(p * 3.2 + vec2(uTime * 0.12, -uTime * 0.2)) - 0.5;
      vec3 c = warm * (1.15 + boil * 0.9 + 0.35 * (1.0 - r)) * mix(0.55, 1.0, awake);
      c = mix(warm * 1.5 * mix(0.45, 1.0, awake), c, disc); c = mix(c, dark, disc * smoothstep(0.945, 0.965, r) * 0.55);
      for (float s = -1.0; s < 2.0; s += 2.0) {
        vec2 o = vec2(s * 0.37, 0.15), e = (p - o) / vec2(0.215, 0.25); float outer = s * e.x * 0.5 + 0.5, lid = mix(1.2, mix(0.10, 0.95, outer), uAnger), open = smoothstep(0.05, -0.05, length(e) - 1.0) * smoothstep(0.05, -0.05, e.y - lid) * awake;
        float rim = smoothstep(0.05, -0.05, length((p - o) / vec2(0.255, 0.29)) - 1.0) * smoothstep(0.05, -0.05, e.y - lid - 0.14) * awake; c = mix(c, dark, rim);
        c = mix(c, vec3(1.35, 1.25, 1.05), open); vec2 q = p - o - uLook * vec2(0.085, 0.10); c = mix(c, vec3(0.03, 0.01, 0.03), open * smoothstep(0.115 + px, 0.115 - px, length(q))); c = mix(c, vec3(1.6), open * smoothstep(0.04, 0.02, length(q - vec2(-0.035, 0.045))));
        float shut = abs(length((p - o - vec2(0.0, 0.10)) / vec2(1.0, 0.8)) - 0.20); c = mix(c, dark, uSleep * smoothstep(0.034, 0.018, shut) * step(p.y, o.y + 0.02));
        float brow = seg(p, vec2(s * 0.13, 0.50 - 0.20 * uAnger), vec2(s * 0.62, 0.50 + 0.12 * uAnger)); c = mix(c, dark, smoothstep(0.052, 0.036, brow) * (0.25 + 0.75 * uAnger) * awake);
        c += vec3(0.30, 0.02, 0.05) * smoothstep(0.22, 0.0, length(p - vec2(s * 0.62, -0.18))) * (1.0 - uAnger);
      }
      float x = p.x, bend = mix(0.9, -1.0, smoothstep(0.25, 0.65, uAnger)), line = abs(p.y + 0.40 - bend * (x * x - 0.05)); c = mix(c, dark, smoothstep(0.038, 0.022, line) * step(abs(x), 0.30) * awake * (1.0 - smoothstep(0.1, 0.3, uFire)));
      float yawn = uSleep * (0.5 + 0.5 * sin(uTime * 1.6)), hole = max(uFire * 1.0, yawn * 0.25), m = length((p - vec2(0.0, -0.46)) / vec2(0.10 + 0.20 * hole, 0.02 + 0.27 * hole)); c = mix(c, dark, smoothstep(1.08, 0.98, m) * step(0.02, hole)); c = mix(c, vec3(3.2, 1.6, 0.5), smoothstep(0.75, 0.2, m) * uFire);
      float halo = exp(-max(r - 1.0, 0.0) * 3.2) * (0.30 + 0.35 * uAnger + 0.4 * uFire) * (0.35 + 0.65 * awake) * smoothstep(2.0, 1.3, r);
      gl_FragColor = vec4(c * 1.15 * ray + warm * halo * (1.0 - ray), ray);
    }`;

  function dart() { const s = new Glow.Solid(), a = [0.24, 0, 0], b = [-0.13, 0, 0.11], c = [-0.13, 0, -0.11], d = [-0.07, 0.07, 0], e = [-0.07, -0.05, 0]; s.face([a, b, d], [1, 1, 1], 0.9).face([a, d, c], [1, 1, 1], 0.9).face([b, c, d], [1, 1, 1], 0.4).face([a, e, b], [1, 1, 1], 0.4).face([a, c, e], [1, 1, 1], 0.4); return s.build(); }
  function rocket() {
    const s = new Glow.Solid(), white = light('#fff6e6'), red = light('#ff4a3d'), dark = light('#22304e');
    s.tube([[-0.42, 0, 0, 0.09, 0.09], [-0.36, 0, 0, 0.15, 0.15], [-0.1, 0, 0, 0.21, 0.21], [0.14, 0, 0, 0.19, 0.19], [0.32, 0, 0, 0.11, 0.11], [0.48, 0, 0, 0.01, 0.01]], 14, (h, j) => (j > 2 ? red : j < 1 ? dark : white));
    for (const [y, z] of [[0, 1], [0, -1], [1, 0]]) { s.middle = [-0.3, y * 0.1, z * 0.1]; for (const o of [0.02, -0.02]) s.face([[-0.12, y * 0.17 + (y ? 0 : o), z * 0.17 + (y ? o : 0)], [-0.36, y * 0.12, z * 0.12], [-0.54, y * 0.36, z * 0.36], [-0.40, y * 0.36, z * 0.36]], red, 0.2); }
    s.middle = [0, 0, 0]; s.move(0.06, 0.13, 0).turned([[0.11, 0], [0.10, 0.06], [0.06, 0.10], [0, 0.115]], 12, light('#58d8ff'), { glow: 0.7 }).move(); return s.build();
  }

  let stage;
  function open() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return c * (1.0 - dot(q, q) * 0.8); }' }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(LENS, W / VIEW, 0.5, 60); camera.position.set(...EYE); camera.lookAt(...LOOK);
    const time = { value: 0 }, sky = Glow.cover(SKY, { uTime: time, uHeat: { value: 0 } }); scene.add(sky, new T.HemisphereLight(0x8fa8ff, 0x30204a, 1.3));
    const lamp = new T.PointLight(0xffa24a, 40, 14, 1.3); lamp.position.set(0, 0.6, 0); scene.add(lamp);
    const sun = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SUN, uniforms: { uTime: time, uAnger: { value: 0 }, uFire: { value: 0 }, uSleep: { value: 0 }, uLook: { value: new T.Vector2() } }, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    sun.position.set(0, 0.25, 0); sun.quaternion.copy(camera.quaternion); sun.renderOrder = 5; scene.add(sun);
    const ships = new T.InstancedMesh(dart(), Glow.clay({ grain: 0, rough: 0.5, side: T.DoubleSide }), CROWD); ships.frustumCulled = false; ships.setColorAt(0, new T.Color(1, 1, 1)); scene.add(ships);
    const me = new T.Mesh(rocket(), Glow.clay({ grain: 0, rough: 0.45, rim: [0.4, 0.4, 0.5] })); scene.add(me);
    const lines = Glow.lines(2600, W, VIEW), dots = Glow.sprites(1800); scene.add(lines, dots);
    return (stage = { view, scene, camera, time, sky, sun, lamp, ships, me, lines, dots });
  }
  const TINT = KINDS.map(({ color }) => light(color, 1.5)), HOT = [3.6, 1.5, 0.35], RED = [3.4, 0.35, 0.35], WHITE = [2.4, 2.4, 2.6], RINGS = [0.16, 0.22, 0.55];
  const tmp = T && { m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), p: new T.Vector3(), s: new T.Vector3(1, 1, 1) };

  function render(ctx, S) {
    const s = open(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { dots, lines } = s, now = S.now, t = S.t; s.time.value = t; dots.begin(); lines.begin();
    const u = s.sun.material.uniforms; u.uAnger.value = S.anger; u.uFire.value = S.fire; u.uSleep.value = S.sleep; u.uLook.value.set(S.eye[0], S.eye[1]); s.sky.material.uniforms.uHeat.value = S.anger * 0.8; s.sun.scale.setScalar(CORE * 1.72 * (1 + S.fire * 0.07 + Math.sin(t * 1.6) * 0.02)); s.lamp.intensity = lerp(16, 34 + S.fire * 40, 1 - S.sleep);
    if (S.sleep > 0.3) for (let k = 0; k < 3; k++) { const v = (t * 0.4 + k / 3) % 1; S.zs = S.zs || []; S.zs[k] = [...project([0.9 + v * 1.2, 1.0 + v * 1.4, 0]), v]; }

    // the orbit, and where the next shots will cross it
    for (let k = 0; k < 96; k++) lines.put(spot(k / 96 * TAU, ORBIT), spot((k + 1) / 96 * TAU, ORBIT), 1.2, RINGS, 0.8);
    for (const v of S.shots) {
      if (v.t > now) break; const r = CORE + v.speed * (now - v.t); if (r > 9.5) continue;
      const near = clamp(1 - (v.cross - now) / 1.1, 0, 1), fade = clamp((9.5 - r) / 3, 0, 1), tint = HOT.map((c, i) => lerp(c, RED[i], v.power));
      for (let k = 0; k < v.n; k++) {
        const a = v.a + k / v.n * TAU, at = spot(a, r, 0.05), tail = spot(a, Math.max(CORE * 0.9, r - 0.6 - v.speed * 0.16), 0.05);
        dots.put(...at, 0.19, [4.2, 2.8, 1.6], fade, DOT.disc); dots.put(...at, 0.52, tint, 0.6 * fade); lines.put(at, tail, 13, tint, 0.8 * fade, 0); lines.put(at, tail, 5, [4, 2.6, 1.2], 0.9 * fade, 0);
        if (now < v.cross && near > 0) for (let j = 0; j < 4; j++) lines.put(spot(a + (j / 2 - 1) * WIDE, ORBIT), spot(a + ((j + 1) / 2 - 1) * WIDE, ORBIT), 3 + 5 * near, RED, near * 0.9);
      }
    }

    let n = 0; S.alive = 0;
    S.runs.forEach((run, i) => {
      const p = PEOPLE[i], r = ORBIT + p.lane, age = now - run.end;
      if (age < 0) {
        S.alive++; const [a, dir] = where(run, now), at = spot(a, r), tip = spot(a + dir * 0.04, r), since = Math.min(0.30, SPIN * (now - run.turns[run.at][0]) + 0.05), dim = S.me ? 0.5 : 1;
        tmp.q.setFromEuler(tmp.e.set(0, -Math.atan2(tip[2] - at[2], tip[0] - at[0]), 0)); tmp.m.compose(tmp.p.set(...at), tmp.q, tmp.s); s.ships.setMatrixAt(n, tmp.m); s.ships.instanceColor.array.set(TINT[p.kind].map((v) => v * 0.8 * dim), n * 3); n++;
        for (let k = 0; k < 3; k++) lines.put(spot(a - dir * since * k / 3, r), spot(a - dir * since * (k + 1) / 3, r), 3.4, TINT[p.kind], (0.6 - k * 0.2) * dim, k < 2 ? (0.4 - k * 0.2) / (0.6 - k * 0.2) : 0);
      } else if (age < 0.6) { const at = spot(run.a, r), v = age / 0.6; dots.put(...at, 0.12 + v * 0.55, TINT[p.kind], (1 - v) ** 2, DOT.ring); for (let k = 0; k < 6; k++) { const a = U.hash(k, i) * TAU, q = v * (0.4 + U.hash(k, i, 2) * 0.7); dots.put(at[0] + Math.cos(a) * q, at[1] + Math.sin(a * 3) * q * 0.4, at[2] + Math.sin(a) * q, 0.05, TINT[p.kind], 1 - v, DOT.disc); } }
    });
    s.ships.count = n; s.ships.instanceMatrix.needsUpdate = true; s.ships.instanceColor.needsUpdate = true;

    const { me } = S; s.me.visible = Boolean(me && !me.end);
    if (me) {
      const at = spot(me.a, ORBIT, 0.12), tip = spot(me.a + me.dir * 0.04, ORBIT, 0.12);
      if (!me.end) { s.me.position.set(...at); s.me.rotation.set(me.dir * 0.3, -Math.atan2(tip[2] - at[2], tip[0] - at[0]), 0, 'YXZ'); s.me.scale.setScalar(1.05 * (1 + S.flip * 0.25)); for (let k = 0; k < 14; k++) { const v = k / 14, b = me.path[Math.max(0, me.path.length - 1 - k * 2)]; if (b === undefined) break; dots.put(...spot(b, ORBIT, 0.10), 0.15 * (1 - v), k < 3 ? HOT : [0.6, 1.0, 2.2], (1 - v) * 0.7, DOT.glow); } dots.put(...at, 0.9, WHITE, 0.14); dots.put(...at, 0.60 + 0.05 * Math.sin(t * 6), WHITE, 0.5, DOT.ring); }
      else if (now - me.end < 1.1) { const v = (now - me.end) / 1.1; dots.put(...at, 0.3 + v * 2.4, HOT, (1 - v) ** 2, DOT.ring); dots.put(...at, 1.4 * (1 - v), HOT, 1 - v); for (let k = 0; k < 40; k++) { const a = U.hash(k, 3) * TAU, q = v * (0.6 + U.hash(k, 4) * 2.2); dots.put(at[0] + Math.cos(a) * q, 0.1 + Math.sin(a * 5) * q * 0.5, at[2] + Math.sin(a) * q, 0.08 * (1 - v * 0.5), k % 2 ? HOT : WHITE, 1 - v, DOT.disc); } }
    }
    dots.end(); lines.end(); s.camera.position.set(EYE[0] + Math.sin(t * 77) * S.shake, EYE[1] + Math.sin(t * 91) * S.shake, EYE[2]);
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.46, time: t });
    if (S.sleep > 0.3 && S.zs) S.zs.forEach(([x, y, v]) => { ctx.globalAlpha = Math.sin(v * Math.PI) * S.sleep; U.text(ctx, 'z', x, y, C.ink, 14 + v * 14); ctx.globalAlpha = 1; });
  }

  // ---------------------------------------------------------------- the panel: the line you draw and the coins under it
  const LEFT = 14, WIDTH = W - 28, TOP = VIEW + 56, TALL = 74, BASE = VIEW + 199, PILE = 60, BIN = 3, X = (t) => LEFT + clamp(t / LONG, 0, 1) * WIDTH;
  const CHIPS = RAMPS.map((r, k) => ({ x: 12 + k * 156, y: VIEW + 10, w: 148, h: 34, ramp: r })), GOAL = { new: [20, 40], skilled: [70, 110] };
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const heat = (v) => { const c = v < 0.5 ? [lerp(79, 255, v * 2), lerp(216, 210, v * 2), lerp(208, 74, v * 2)] : [255, lerp(210, 74, v * 2 - 1), lerp(74, 88, v * 2 - 1)]; return `rgb(${c.map(Math.round)})`; };
  function verdict(S) {
    const r = S.report; if (!r) return ['Three hundred players try it', C.mute];
    const [fresh, , best] = r.mid; if (r.left > CROWD * 0.08) return [`${r.left} of ${CROWD} never leave`, C.bad]; if (fresh < 14) return ['New players get almost nothing', C.bad]; if (r.spread < 20) return ['Everybody hits the same wall', C.bad]; if (fresh > 40) return ['Too easy for too long', C.yellow]; if (fresh < 20) return ['Hard on new players', C.yellow]; if (best < 70) return ['Skill buys little extra time', C.yellow]; return ['A fair run for one coin', C.good];
  }
  function coin(ctx, x, y, color, r = 6.2) { ctx.fillStyle = '#00000066'; ctx.beginPath(); ctx.ellipse(x, y + 1.6, r, r * 0.40, 0, 0, TAU); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.40, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffffff70'; ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - 0.4, r * 0.5, r * 0.14, 0, 0, TAU); ctx.fill(); }
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); ctx.fillStyle = C.rule; ctx.fillRect(0, VIEW, W, 1);
    CHIPS.forEach(({ x, y, w, h, ramp }) => { const on = S.pick === ramp; ctx.beginPath(); ctx.roundRect(x, y, w, h, 17); ctx.fillStyle = on ? C.ink : C.bg2; ctx.fill(); if (!on) { ctx.strokeStyle = C.line; ctx.stroke(); } U.text(ctx, ramp.name, x + w / 2, y + 23, on ? C.bg : C.ink, 16, 'center'); });
    // the line
    ctx.beginPath(); ctx.roundRect(LEFT - 4, TOP - 4, WIDTH + 8, TALL + 8, 8); ctx.fillStyle = C.bg2; ctx.fill(); const cw = WIDTH / CELLS;
    for (let k = 1; k < 4; k++) { ctx.fillStyle = C.grid; ctx.fillRect(X(k * 30), TOP - 2, 1, TALL + 4); }
    S.ramp.forEach((v, i) => { const x = LEFT + i * cw, h = v < REST ? 2 : 4 + v * (TALL - 4), past = (i + 1) / CELLS * LONG <= S.now; ctx.globalAlpha = past ? 0.95 : 0.45; ctx.fillStyle = v < REST ? C.line : heat(v); ctx.fillRect(x + 0.75, TOP + TALL - h, cw - 1.5, h); ctx.globalAlpha = 1; });
    if (S.brush) { const y = TOP + (1 - S.brush[1]) * TALL; U.circle(ctx, S.brush[0], y, 9, null, C.ink); }
    U.text(ctx, S.painted ? 'How hard it fires' : 'How hard it fires. Draw your own', LEFT + 6, TOP + 14, C.ink, 14);
    // the coins
    ctx.fillStyle = C.line; ctx.fillRect(LEFT, BASE + 3, WIDTH, 1);
    if (S.stacks) {
      const step = Math.min(3.4, PILE / Math.max(...S.stacks.high, 1)), slot = (k) => [LEFT + (S.stacks.bin[k] + 0.5) * WIDTH / (LONG / BIN), BASE - S.stacks.nth[k] * step];
      S.stacks.high.forEach((n, b) => { if (n) { ctx.fillStyle = '#ffffff12'; ctx.fillRect(LEFT + b * WIDTH / 40 + 1.5, BASE + 2 - n * step, WIDTH / 40 - 3, n * step); } });
      const fly = [];
      for (const k of S.stacks.order) { const run = S.runs[k], age = S.now - run.end; if (age < 0) break; const [x, y] = slot(k), color = KINDS[PEOPLE[k].kind].color; if (age > 0.75) coin(ctx, x, y, color); else fly.push([k, x, y, age / 0.75, color]); }
      for (const [k, x, y, v, color] of fly) { const [x0, y0] = project(spot(S.runs[k].a, ORBIT)), w = v * v; ctx.save(); ctx.translate(lerp(x0, x, ease(v)), lerp(y0, y, w) - Math.sin(v * Math.PI) * 26); ctx.scale(1, 0.55 + 0.45 * Math.cos(v * 16) ** 2 + 0.6 * (1 - v)); coin(ctx, 0, 0, color, 7 - v * 0.8); ctx.restore(); }
      if (S.me?.end) { const x = X(S.me.end), y = BASE - 8 - (S.stacks.high[Math.floor(S.me.end / BIN)] || 0) * step; ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.lineTo(x - 6, y - 3); ctx.lineTo(x + 6, y - 3); ctx.fill(); U.text(ctx, 'you', clamp(x, 28, W - 28), y - 7, C.ink, 14, 'center'); }
    }
    // how long a run should last, and how long it does
    if (S.report) for (const [k, name, [a, b]] of [[0, 'new players', GOAL.new], [2, 'skilled players', GOAL.skilled]]) {
      const mid = S.report.mid[k], fits = mid >= a && mid <= b, color = KINDS[k].color, y = BASE + 7; ctx.globalAlpha = fits ? 1 : 0.4; ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(X(a), y, X(b) - X(a), 4, 2); ctx.fill(); ctx.globalAlpha = 1; U.text(ctx, name, (X(a) + X(b)) / 2, y + 18, fits ? color : C.mute, 14, 'center');
      const x = X(mid); ctx.save(); ctx.translate(x, y + 2); ctx.rotate(Math.PI / 4); ctx.fillStyle = color; ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.fillRect(-5, -5, 10, 10); ctx.strokeRect(-5, -5, 10, 10); ctx.restore(); ctx.lineWidth = 1;
    }
    const x = X(S.now); ctx.fillStyle = C.ink; ctx.fillRect(x - 1, TOP - 6, 2, BASE - TOP + 10); ctx.beginPath(); ctx.moveTo(x - 5, TOP - 8); ctx.lineTo(x + 5, TOP - 8); ctx.lineTo(x, TOP - 1); ctx.fill();
  }
  function overlay(ctx, S) {
    const { me, report } = S, [text, color] = verdict(S), behind = me && report ? report.all.filter((e) => e < (me.end || S.now)).length : 0;
    if (me && !me.end) { pill(ctx, 12, 12, `${clock(S.now)}, ahead of ${behind}`, { size: 18, color: C.good }); const [x, y] = project(spot(me.a, ORBIT)); if (S.now < 4) pill(ctx, clamp(x, 40, W - 40), y - 52, 'you', { size: 16, align: 'center' }); }
    else if (me) { pill(ctx, W / 2, 82, `You lasted ${Math.round(me.end)} s, longer than ${behind} of ${CROWD}`, { size: 20, align: 'center', color: behind > 150 ? C.good : C.yellow }); if (S.now - me.end > 0.9) pill(ctx, W / 2, VIEW - 50, 'Tap for another coin', { size: 19, align: 'center', fill: C.ink, ink: C.bg }); }
    else { pill(ctx, 12, 12, text, { size: 18, color }); if (report) pill(ctx, W - 12, 12, `${report.hour} coins an hour`, { size: 16, align: 'right' }); }
  }

  function begin(S) { S.me = { a: Math.PI / 2, dir: 1, path: [], next: 0 }; S.now = 0; }
  function choose(S, ramp) { S.pick = ramp; S.ramp = draw(ramp); restart(S); }
  function paint(S, m) {
    const i = clamp((m.x - LEFT) / WIDTH * CELLS, 0, CELLS - 0.001), v = clamp(1 - (m.y - TOP) / TALL, 0, 1), from = S.brush ? [S.brush[2], S.brush[1]] : [i, v], a = Math.floor(Math.min(i, from[0])), b = Math.floor(Math.max(i, from[0]));
    for (let k = a; k <= b; k++) S.ramp[k] = b === a ? v : lerp(from[0] < i ? from[1] : v, from[0] < i ? v : from[1], (k - a) / (b - a));
    S.brush = [m.x, v, i]; S.pick = null; S.painted = true; const now = S.now; restart(S); S.now = S.me ? 0 : now;
  }

  define('arcade-grammar-and-constraints', {
    h: H, fidelity: 'playable',
    modelNote: 'The three hundred players are simple programs that play this game for real. They see a shot late, sometimes overlook it, and tire while nothing lets up. New and skilled ones differ in how late and how often. Those habits are invented, so read the shape of the result and not the seconds. Runs last about a third as long as the example in the lesson, so that you can watch. Coins an hour counts the average run plus four seconds to change places.',
    play: { controls: 'tap to turn round', tap: 'Space' },
    hint: 'Every light is a player of the same game. They circle the sun and can only turn round. When one is hit, a coin drops under that moment: yellow for new players, blue for regulars, violet for skilled ones. The colored bars show how long a run should last, and the diamonds how long the middle player of that group really lasts. Draw on the line to change how hard the sun fires, or pick one of the four shapes. A line that touches the floor is a rest. Then tap the sky and play it yourself. Space turns round too.',
    watch: 'Every light is a player of the same game. The sun fires harder and harder, and each hit drops a coin under that moment: yellow for new players, violet for skilled ones. New players last 24 seconds and skilled ones 62, so with this climb skill buys little extra time.',
    params: [],
    init() { const S = { t: 0, now: 0, tour: 0, anger: 0, fire: 0, sleep: 0, eye: [0, 0], shake: 0, flip: 0, mine: false, me: null, brush: null, painted: false }; choose(S, RAMPS[0]); return S; },
    update(S, dt, P, I) {
      const m = I.mouse, field = m.y < VIEW; S.t += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.me = null; S.brush = null; if (S.mine) { if (!m.clicked) begin(S); } else choose(S, RAMPS[S.tour = 0]); }
      if (S.mine) {
        I.pinned = !(S.me ? S.me.end && S.now - S.me.end > 25 : performance.now() - (I.lastInput || 0) > 45000);
        const chip = m.clicked && !field ? CHIPS.find((c) => m.x > c.x && m.x < c.x + c.w && m.y > c.y - 4 && m.y < c.y + c.h + 4) : null, tap = m.clicked ? field : I.pressed.has('Space') || I.pressed.has('ArrowLeft') || I.pressed.has('ArrowRight');
        if (chip) { S.me = null; choose(S, chip.ramp); }
        if (m.clicked && !field && !chip) S.painting = true;
        if (S.painting && m.down) { if (S.me?.end) S.me = null; paint(S, m); } else { if (S.painting && S.me) begin(S); S.painting = false; S.brush = null; }
        if (tap && !S.painting) { if (!S.me || (S.me.end && S.now - S.me.end > 0.9)) begin(S); else if (!S.me.end) { S.me.dir *= -1; S.flip = 1; } }
      }
      study(S);
      if (S.report && !S.report.stacks) { const order = S.runs.map((_, i) => i).filter((i) => S.runs[i].end < LONG).sort((a, b) => S.runs[a].end - S.runs[b].end), bin = [], nth = [], high = Array(LONG / BIN).fill(0); for (const i of order) { bin[i] = Math.min(LONG / BIN - 1, Math.floor(S.runs[i].end / BIN)); nth[i] = high[bin[i]]++; } S.report.stacks = S.stacks = { order, bin, nth, high }; }
      const before = S.now, held = S.painting && !S.me; if (!held) S.now += dt * (S.me ? 1 : 2);
      const { me } = S;
      if (me && !me.end) {
        me.a += me.dir * SPIN * (S.now - before); me.path.push(me.a); if (me.path.length > 40) me.path.shift();
        while (me.next < S.shots.length && S.shots[me.next].cross <= S.now) { const s = S.shots[me.next++]; if (s.cross > before && miss(s, me.a) < WIDE * 0.92) { me.end = S.now; S.shake = 0.16; } }
        if (S.now >= LONG) me.end = LONG;
      } else if (S.now > LONG || (S.report && !me && S.now > Math.min(LONG, S.report.all.at(-1 - S.report.left) ?? LONG) + 6)) { if (S.mine) S.now = me ? S.now : 0; else { S.tour = (S.tour + 1) % RAMPS.length; choose(S, RAMPS[S.tour]); } }
      const d = level(S.ramp, Math.min(S.now, LONG - 1)), last = S.shots.filter((v) => v.t <= S.now).at(-1);
      S.anger = toward(S.anger, d, 3, dt); S.sleep = toward(S.sleep, d < REST ? 1 : 0, d < REST ? 2.5 : 7, dt); S.fire = last ? clamp(1 - (S.now - last.t) / 0.32, 0, 1) : 0; S.shake = toward(S.shake, 0, 7, dt); S.flip = toward(S.flip, 0, 9, dt);
      const look = me && !me.end ? spot(me.a, 1) : [Math.sin(S.t * 0.8), 0, Math.cos(S.t * 0.53)]; S.eye = [toward(S.eye[0], clamp(look[0], -1, 1), 8, dt), toward(S.eye[1], clamp(-look[2], -1, 1), 8, dt)];
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); panel(ctx, S); overlay(ctx, S);
      const r = S.report; if (!r) return;
      const [fresh, , best] = r.mid, long = (v) => (v === Infinity ? 'have not stopped after two minutes' : `last ${Math.round(v)} seconds`), [, color] = verdict(S);
      const why = r.left > CROWD * 0.08 ? 'The line stops rising, so whoever can live with the top level stays, and the next coin waits.' : r.spread < 20 ? 'One sudden step ends almost every run at the same place, whatever the player can do.' : fresh < 14 ? 'Whoever loses that fast does not pay again.' : !S.ramp.some((v) => v < REST) ? 'A climb without a rest wears everybody down.' : best >= 70 ? 'A rest gives players time to recover, so the same climb lasts longer for those who learn it.' : 'The rests help, but the climb between them is still steep.';
      U.captions = [{ color, caption: `New players ${long(fresh)}, skilled ones ${long(best)}. ${why}` }];
    },
  });
})();
