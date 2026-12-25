// needs: glow
// Our robot in 3D, for demos in which he has to climb, swim or swing. A pose names the places of his hands and feet,
// and the elbows and knees follow. His cape is a small cloth that hangs in the world. He stands on y = 0, looks along
// +z and is 1.6 units tall. The other makers here (soft boxes, balls, pipes) and the small synthesizer are for the sets.
(() => {
  const { U, GL, Glow } = window.Demo;
  const { T } = GL;
  const { light, clay, Solid } = Glow;
  const { clamp, lerp } = U;
  const TAU = Math.PI * 2;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- shapes
  // A box with round edges. With r equal to half of a side it is a pill, or a ball.
  function soft(solid, [x, y, z], [w, h, d], r, tint, { seg = 24, rings = 12, glow = 0, paint, turn } = {}) {
    const half = [w / 2 - Math.min(r, w / 2), h / 2 - Math.min(r, h / 2), d / 2 - Math.min(r, d / 2)], round = [Math.min(r, w / 2), Math.min(r, h / 2), Math.min(r, d / 2)], spin = turn && new T.Euler(...turn);
    const at = (i, j) => {
      const t = Math.PI * j / rings, a = TAU * (i + 0.5) / seg, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
      const p = V(...n.map((v, k) => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v)) * half[k] + round[k] * v)), m = V(...n.map((v, k) => v / Math.max(round[k], 1e-3))).normalize();
      if (spin) { p.applyEuler(spin); m.applyEuler(spin); }
      return [[p.x + x, p.y + y, p.z + z], m.toArray()];
    };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), e = at(i, j + 1);
      for (const q of j === 0 ? [a, c, e] : j === rings - 1 ? [a, b, c] : [a, b, c, a, c, e]) solid.push(q[0], q[1], paint ? paint(q[0], q[1]) : tint, glow);
    }
    return solid;
  }
  const ball = (solid, at, r, tint, o) => { const s = Array.isArray(r) ? r : [r, r, r]; return soft(solid, at, s.map((v) => v * 2), 1e9, tint, o); };
  // A round pipe through a list of points, with a radius for each end or a function of the way along it.
  function pipe(solid, points, r, tint, { n = 10, glow = 0, caps = true } = {}) {
    const p = points.map((q) => V(...q)), size = typeof r === 'function' ? r : (u) => (Array.isArray(r) ? lerp(r[0], r[1], u) : r), loops = [];
    let side = null;
    p.forEach((q, k) => {
      const way = (p[k + 1] || q).clone().sub(p[k - 1] || q).normalize();
      side = side ? side.sub(way.clone().multiplyScalar(side.dot(way))) : V().crossVectors(way, Math.abs(way.y) > 0.9 ? V(1) : V(0, 1));
      if (side.lengthSq() < 1e-9) side = V().crossVectors(way, V(0, 0, 1)); side.normalize();
      const up = V().crossVectors(way, side), u = k / (p.length - 1);
      loops.push(Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU, m = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); return [q.clone().addScaledVector(m, size(u)).toArray(), m.toArray()]; }));
    });
    const paint = (k) => (typeof tint === 'function' ? tint(k / (p.length - 1)) : tint);
    for (let k = 0; k + 1 < loops.length; k++) for (let i = 0; i < n; i++) { const a = loops[k][i], b = loops[k][i + 1], c = loops[k + 1][i + 1], d = loops[k + 1][i]; for (const q of [a, b, c, a, c, d]) solid.push(q[0], q[1], paint(k), glow); }
    if (caps) for (const [loop, k, s] of [[loops[0], 0, -1], [loops.at(-1), p.length - 1, 1]]) { const way = (s < 0 ? p[0].clone().sub(p[1]) : p[k].clone().sub(p[k - 1])).normalize().toArray(); for (let i = 1; i + 1 < n; i++) for (const q of s < 0 ? [loop[0], loop[i + 1], loop[i]] : [loop[0], loop[i], loop[i + 1]]) solid.push(q[0], way, paint(k), glow); }
    return solid;
  }

  // ---------------------------------------------------------------- the parts of the robot
  const WHITE = light('#f1efe8'), JOINT = light('#4d565f'), VISOR = light('#14181f'), RED = light('#d42a22'), CREAM = light('#ffe9ae'), LINING = light('#ff6a45'), EYE = light('#e9fbff');
  const ARM = 0.15, FOREARM = 0.17, THIGH = 0.16, SHIN = 0.17, HIPS = 0.36, SHOULDER = [0.27, 0.31, 0], HIP = 0.13, NECK = 0.45;
  const PARTS = (tint) => ({
    chest() {
      const s = new Solid(); soft(s, [0, 0.23, 0], [0.5, 0.44, 0.36], 0.12, tint);
      pipe(s, [[0, 0.24, 0.17], [0, 0.24, 0.195]], 0.118, RED, { n: 24 });
      const bolt = [[0.25, 1], [-0.42, 0.4], [-0.02, 0.4], [-0.25, 0], [0.42, 0.6], [0.02, 0.6]].map(([x, y]) => [x * 0.19, 0.24 + (y - 0.5) * 0.2, 0.2]); s.middle = [0, 0.24, 0];
      s.face([0, 1, 2, 5].map((k) => bolt[k]), CREAM, 0.6); s.face([2, 3, 4, 5].map((k) => bolt[k]), CREAM, 0.6); s.middle = [0, 0, 0];
      pipe(s, [[-0.21, 0.42, -0.15], [0.21, 0.42, -0.15]], 0.05, RED); for (const k of [-1, 1]) pipe(s, [[k * 0.2, 0.42, -0.15], [k * 0.19, 0.45, 0], [k * 0.13, 0.42, 0.13]], 0.042, RED);
      return s;
    },
    head() {
      const s = new Solid(); soft(s, [0, 0.31, 0], [0.82, 0.62, 0.62], 0.115, WHITE, { seg: 32, rings: 16 }); soft(s, [0, 0.315, 0.3], [0.68, 0.47, 0.11], 0.055, VISOR, { seg: 32 });
      for (const k of [-1, 1]) { pipe(s, [[k * 0.38, 0.31, 0], [k * 0.47, 0.31, 0]], [0.115, 0.1], tint, { n: 18 }); }
      pipe(s, [[0.14, 0.6, -0.08], [0.16, 0.76, -0.08]], 0.02, JOINT, { n: 6 }); return s;
    },
    tip: () => ball(new Solid(), [0.16, 0.79, -0.08], 0.055, light('#8ff2ff'), { glow: 1.2, seg: 12, rings: 8 }),
    eyes: () => { const s = new Solid(); for (const k of [-1, 1]) soft(s, [k * 0.15, 0, 0], [0.125, 0.24, 0.03], 0.02, EYE, { glow: 1.5, seg: 16, rings: 6 }); return s; },
    crosses: () => { const s = new Solid(); for (const k of [-1, 1]) for (const a of [-1, 1]) pipe(s, [[k * 0.15 - 0.07, -0.07 * a, 0.01], [k * 0.15 + 0.07, 0.07 * a, 0.01]], 0.022, EYE, { glow: 1.5, n: 6 }); return s; },
    smiles: () => { const s = new Solid(); for (const k of [-1, 1]) pipe(s, Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (0.08 + 0.84 * i / 8); return [k * 0.15 + Math.cos(a) * 0.075, Math.sin(a) * 0.09 - 0.04, 0.01]; }), 0.024, EYE, { glow: 1.5, n: 6 }); return s; },
    arm: () => { const s = ball(new Solid(), [0, 0, 0], 0.09, JOINT, { seg: 14, rings: 8 }); pipe(s, [[0, 0, 0], [0, -ARM, 0]], 0.075, tint, { n: 14 }); return ball(s, [0, -ARM, 0], 0.076, tint, { seg: 14, rings: 8 }); },
    forearm: () => { const s = new Solid(); pipe(s, [[0, 0, 0], [0, -FOREARM * 0.66, 0]], [0.07, 0.088], tint, { n: 14 }); ball(s, [0, -FOREARM, 0], 0.098, WHITE, { seg: 16, rings: 10 }); return ball(s, [0.07, -FOREARM * 0.8, 0.05], 0.042, WHITE, { seg: 10, rings: 6 }); },
    thigh: () => { const s = ball(new Solid(), [0, 0, 0], 0.1, JOINT, { seg: 14, rings: 8 }); pipe(s, [[0, 0, 0], [0, -THIGH, 0]], 0.09, tint, { n: 14 }); return ball(s, [0, -THIGH, 0], 0.09, tint, { seg: 14, rings: 8 }); },
    shin: () => pipe(new Solid(), [[0, 0, 0], [0, -SHIN + 0.03, 0]], 0.085, tint, { n: 14 }),
    foot: () => { const s = soft(new Solid(), [0, 0.03, 0.05], [0.22, 0.15, 0.35], 0.065, WHITE); return soft(s, [0, -0.04, 0.05], [0.225, 0.035, 0.36], 0.015, JOINT, { rings: 6 }); },
  });

  // ---------------------------------------------------------------- poses
  // hands and feet are places seen from the feet of the robot: [right of him is negative x, up, forward].
  // lean tips his body forward, roll sideways, and twist turns it. look = [down, to his left, tilt].
  const POSE = { sink: 0, lean: 0, roll: 0, twist: 0, look: [0, 0, 0], hands: [[0.36, 0.42, 0.06], [-0.36, 0.42, 0.06]], feet: [[HIP, 0.05, 0], [-HIP, 0.05, 0]], toes: [0, 0] };
  const pose = (o) => ({ ...POSE, ...o });
  const Poses = {
    stand: (t = 0) => pose({ sink: 0.008 * Math.sin(t * 2.4), hands: [1, -1].map((s) => [s * 0.37, 0.41 + 0.008 * Math.sin(t * 2.4), 0.06]) }),
    // cycle: two steps for one turn
    run(cycle, much = 1) {
      const leg = (a) => { const s = Math.sin(a), c = Math.cos(a); return [0.26 * c * much, 0.05 + Math.max(0, -s) * 0.2 * much]; }, one = leg(cycle), two = leg(cycle + Math.PI);
      return pose({
        sink: -0.05 * Math.abs(Math.sin(cycle)) * much, lean: 0.2 * much, twist: 0.12 * Math.cos(cycle) * much, look: [-0.12 * much, 0, 0], toes: [-Math.max(0, -Math.sin(cycle)) * 0.8 * much, -Math.max(0, Math.sin(cycle)) * 0.8 * much],
        feet: [[HIP * 0.8, one[1], one[0]], [-HIP * 0.8, two[1], two[0]]], hands: [[0.33, 0.52, -0.24 * Math.cos(cycle) * much + 0.1], [-0.33, 0.52, 0.24 * Math.cos(cycle) * much + 0.1]],
      });
    },
    // up: 1 while he rises, -1 while he falls
    air(up) { const u = clamp(up * 0.5 + 0.5, 0, 1); return pose({ lean: lerp(-0.02, 0.16, u), look: [lerp(0.18, -0.22, u), 0, 0], hands: [[lerp(0.46, 0.31, u), lerp(0.94, 0.92, u), lerp(0.02, 0.22, u)], [lerp(-0.46, -0.38, u), lerp(0.88, 0.44, u), lerp(0.05, -0.18, u)]], feet: [[HIP, lerp(0.12, 0.2, u), lerp(0.12, 0.17, u)], [-HIP, lerp(0.05, 0.05, u), lerp(-0.12, -0.18, u)]], toes: [-0.2, -0.7] }); },
    // hands on an edge at height `top`, a little ahead of him. kick lets the legs walk up the wall
    hang: (top, kick = 0) => pose({ lean: -0.08, look: [-0.35, 0, 0], hands: [[0.23, top, 0.3], [-0.23, top, 0.3]], feet: [[0.1, 0.07 + 0.08 * Math.max(0, Math.sin(kick)), 0.1], [-0.1, 0.07 + 0.08 * Math.max(0, -Math.sin(kick)), 0.1]], toes: [-0.5, -0.5] }),
    // face down in the water, arms and legs in turn
    swim(cycle, much = 1) { const arm = (a) => [Math.sin(a) * 0.5 + 0.55, Math.cos(a) * 0.34 * much]; const one = arm(cycle), two = arm(cycle + Math.PI); return pose({ lean: 0, look: [-0.75, 0, 0], hands: [[0.32, 0.36 + one[0], one[1] + 0.04], [-0.32, 0.36 + two[0], two[1] + 0.04]], feet: [[HIP, 0.02, 0.13 * Math.sin(cycle * 2) * much], [-HIP, 0.02, -0.13 * Math.sin(cycle * 2) * much]], toes: [0.9, 0.9] }); },
  };
  const mixPose = (a, b, u) => {
    const mix = (x, y) => (Array.isArray(x) ? x.map((v, k) => mix(v, y[k])) : lerp(x, y, u));
    return Object.fromEntries(Object.keys(POSE).map((k) => [k, mix(a[k], b[k])]));
  };

  // ---------------------------------------------------------------- the cape
  const COLS = 6, ROWS = 8, DROP = 0.72;
  function makeCape(size) {
    const pts = Array.from({ length: COLS * ROWS }, () => ({ p: V(), q: V() })), links = [], home = (i, j) => { const u = j / (ROWS - 1), s = i / (COLS - 1) * 2 - 1; return [s * (0.2 + 0.24 * u), 0.42 - DROP * u, -0.2 - 0.05 * u]; };
    const link = (a, b, soft = 1) => { const [ai, aj] = a, [bi, bj] = b; if (bi < 0 || bi >= COLS || bj >= ROWS) return; const p = home(...a), q = home(...b); links.push([aj * COLS + ai, bj * COLS + bi, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * size, soft]); };
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { link([i, j], [i + 1, j]); link([i, j], [i, j + 1]); link([i, j], [i + 1, j + 1], 0.4); link([i, j], [i - 1, j + 1], 0.4); link([i, j], [i, j + 2], 0.3); }
    const g = new T.BufferGeometry(), index = [], n = COLS * ROWS; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1));
    for (let j = 0; j + 1 < ROWS; j++) for (let i = 0; i + 1 < COLS; i++) { const a = j * COLS + i; index.push(a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS); } g.setIndex(index);
    const material = clay({ rough: 0.75, grain: 0.05, side: T.DoubleSide, rim: [0.1, 0.02, 0.01], color: `diffuseColor.rgb = gl_FrontFacing ? vec3(${LINING.map((v) => v.toFixed(3))}) : vec3(${RED.map((v) => v.toFixed(3))});` });
    const mesh = new T.Mesh(g, material); mesh.frustumCulled = false; mesh.castShadow = true;
    const spot = V(), back = new T.Matrix4(); let fresh = true, left = 0;
    // chest: the matrix his shoulders move with. wind and pull are in world units
    function step(chest, dt, { wind = [0, 0, 0], pull = 9, drag = 0.035 } = {}) {
      if (!fresh && spot.set(0, 0.42, -0.2).applyMatrix4(chest).distanceTo(pts[COLS >> 1].p) > size * 1.6) fresh = true;
      if (fresh) { pts.forEach((o, k) => { o.p.set(...home(k % COLS, Math.floor(k / COLS))).applyMatrix4(chest); o.q.copy(o.p); }); fresh = false; }
      left = Math.min(left + dt, 0.05); const h = 1 / 60;
      back.copy(chest).invert();
      do {
        const go = left >= h; if (go) left -= h;
        pts.forEach((o, k) => {
          const j = Math.floor(k / COLS); if (j === 0) { o.p.set(...home(k % COLS, 0)).applyMatrix4(chest); o.q.copy(o.p); return; } if (!go) return;
          const x = o.p.x, y = o.p.y, z = o.p.z, keep = 1 - drag, flap = (0.6 + 0.4 * Math.sin(performance.now() * 0.011 + k * 0.9)) * h * h;
          o.p.x += (x - o.q.x) * keep + wind[0] * flap; o.p.y += (y - o.q.y) * keep + wind[1] * flap - pull * h * h; o.p.z += (z - o.q.z) * keep + wind[2] * flap; o.q.set(x, y, z);
        });
        for (let k = 0; k < 5; k++) for (const [a, b, rest, much] of links) {
          const p = pts[a].p, q = pts[b].p, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l = Math.hypot(dx, dy, dz) || 1e-6, f = (l - rest) / l * much, u = a < COLS ? 0 : b < COLS ? 1 : 0.5;
          p.x += dx * f * u; p.y += dy * f * u; p.z += dz * f * u; q.x -= dx * f * (1 - u); q.y -= dy * f * (1 - u); q.z -= dz * f * (1 - u);
        }
        // his back keeps the cloth out
        for (let k = COLS; k < pts.length; k++) { spot.copy(pts[k].p).applyMatrix4(back); if (Math.abs(spot.x) < 0.36 && spot.y > -0.5 && spot.y < 0.5 && spot.z > -0.21 && spot.z < 0.25) { spot.z = -0.21; pts[k].p.copy(spot.applyMatrix4(chest)); } }
      } while (left >= h);
      const at = g.attributes.position; pts.forEach((o, k) => at.setXYZ(k, o.p.x, o.p.y, o.p.z)); at.needsUpdate = true; g.computeVertexNormals();
    }
    return { mesh, step, reset: () => { fresh = true; } };
  }

  // ---------------------------------------------------------------- the whole robot
  // make({ tint, size, material }): add .group and .cape to a scene. Every frame: move .group, set() a pose, then dress().
  function make({ tint = '#3aa2cc', size = 1, rough = 0.42, rim = [0.16, 0.2, 0.3], extra = {} } = {}) {
    const shapes = PARTS(light(tint)), material = clay({ rough, grain: 0.02, rim, ...extra }), group = new T.Group(), body = new T.Group(), head = new T.Group(); group.scale.setScalar(size);
    const mesh = (name, to) => { const m = new T.Mesh(shapes[name]().build(), material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
    group.add(body); mesh('chest', body); head.position.y = NECK; body.add(head); mesh('head', head); mesh('tip', head);
    const faces = { open: mesh('eyes', head), hurt: mesh('crosses', head), happy: mesh('smiles', head) }; for (const f of Object.values(faces)) { f.position.set(0, 0.315, 0.36); f.castShadow = false; }
    const arms = [1, -1].map((s) => ({ s, upper: mesh('arm', group), lower: mesh('forearm', group) })), legs = [1, -1].map((s) => ({ s, upper: mesh('thigh', group), lower: mesh('shin', group), foot: mesh('foot', group) }));
    const cape = makeCape(size), chest = new T.Matrix4(), DOWN = V(0, -1, 0), a = V(), b = V(), c = V(), d = V(), pole = V(), turn = new T.Quaternion();
    let blink = 2, now = null;
    // Two bones from a to b. The joint bends toward `pole`, and a place out of reach stretches them a little.
    function bones(upper, lower, l1, l2, way) {
      d.copy(b).sub(a); const reach = l1 + l2, far = Math.max(d.length(), 0.03), grow = Math.max(1, far / reach / 0.995), p = l1 * grow, q = l2 * grow; d.divideScalar(far);
      const along = clamp((p * p + far * far - q * q) / (2 * far), -p, p), out = Math.sqrt(Math.max(0, p * p - along * along)); pole.copy(way).addScaledVector(d, -way.dot(d)); if (pole.lengthSq() < 1e-6) pole.set(1, 0, 0); pole.normalize();
      c.copy(a).addScaledVector(d, along).addScaledVector(pole, out);
      upper.position.copy(a); upper.quaternion.setFromUnitVectors(DOWN, d.copy(c).sub(a).normalize()); upper.scale.set(1, grow, 1);
      lower.position.copy(c); lower.quaternion.setFromUnitVectors(DOWN, d.copy(b).sub(c).normalize()); lower.scale.set(1, grow, 1);
    }
    const elbow = V(), knee = V(0, 0.1, 1);
    function apply(p) {
      now = p; body.position.set(0, HIPS - p.sink, 0); body.rotation.set(p.lean, p.twist, p.roll, 'YXZ'); head.rotation.set(...p.look, 'YXZ'); body.updateMatrix();
      arms.forEach(({ s, upper, lower }, k) => { a.set(s * SHOULDER[0], SHOULDER[1], 0).applyMatrix4(body.matrix); b.set(...p.hands[k]); bones(upper, lower, ARM, FOREARM, elbow.set(s * 0.8, -0.4, -0.7)); });
      legs.forEach(({ s, upper, lower, foot }, k) => { a.set(s * HIP, 0, 0).applyMatrix4(body.matrix); b.set(...p.feet[k]); bones(upper, lower, THIGH, SHIN, knee); foot.position.copy(b); foot.rotation.set(-p.toes[k], 0, 0); });
    }
    return {
      group, cape, head, body, material, size,
      get pose() { return now; },
      // face: open, happy or hurt. ease: how fast he moves into the pose, 0 for at once
      set(p, dt = 0, { face = 'open', rate = 16 } = {}) {
        apply(now && dt && rate ? mixPose(now, p, 1 - Math.exp(-rate * dt)) : p);
        blink -= dt; if (blink < 0) blink = 2 + Math.random() * 3; for (const [name, f] of Object.entries(faces)) f.visible = name === face; faces.open.scale.y = blink < 0.12 ? 0.12 : 1;
      },
      // A place in the world as a place for a hand or a foot.
      place(x, y, z) { group.updateMatrixWorld(); const q = group.worldToLocal(V(x, y, z)); return q.toArray(); },
      hand(k, out = V()) { group.updateMatrixWorld(); return out.set(0, -FOREARM, 0).applyMatrix4(arms[k].lower.matrixWorld); },
      dress(dt, o) { group.updateMatrixWorld(); chest.copy(body.matrixWorld); cape.step(chest, dt, o); },
      turnTo(yaw) { group.quaternion.copy(turn.setFromAxisAngle(V(0, 1, 0), yaw)); },
    };
  }

  // ---------------------------------------------------------------- sound: a few plain voices, silent until somebody plays
  let audio = null, bus = null;
  const Sound = {
    wake() { try { if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); bus = audio.createDynamicsCompressor(); const all = audio.createGain(); all.gain.value = 0.5; bus.connect(all).connect(audio.destination); } if (audio.state === 'suspended') audio.resume(); } catch { audio = null; } },
    get ready() { return audio?.state === 'running'; },
    // parts: [multiple of the pitch, loudness, share of the length]
    tone(freq, { loud = 0.2, long = 0.5, type = 'sine', slide = 1, pan = 0, wait = 0, attack = 0.004, parts = [[1, 1, 1]] } = {}) {
      if (!Sound.ready) return; const at = audio.currentTime + wait, side = audio.createStereoPanner(); side.pan.value = clamp(pan, -1, 1); side.connect(bus);
      for (const [k, much, share] of parts) { const o = audio.createOscillator(), g = audio.createGain(), end = at + long * share; o.type = type; o.frequency.setValueAtTime(freq * k, at); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * k * slide, end); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(loud * much, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, end); o.connect(g).connect(side); o.start(at); o.stop(end + 0.02); }
    },
    hiss({ loud = 0.2, long = 0.2, low = 400, high = 2000, pan = 0, wait = 0 } = {}) {
      if (!Sound.ready) return; const at = audio.currentTime + wait, n = Math.floor(audio.sampleRate * long), buffer = audio.createBuffer(1, n, audio.sampleRate), data = buffer.getChannelData(0); for (let k = 0; k < n; k++) data[k] = (Math.random() * 2 - 1) * (1 - k / n) ** 2;
      const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(), side = audio.createStereoPanner(); s.buffer = buffer; f.type = 'bandpass'; f.frequency.setValueAtTime(high, at); f.frequency.exponentialRampToValueAtTime(low, at + long); f.Q.value = 0.8; g.gain.value = loud; side.pan.value = clamp(pan, -1, 1); s.connect(f).connect(g).connect(side).connect(bus); s.start(at);
    },
  };

  window.Demo.Robot = { make, Poses, pose, mixPose, soft, ball, pipe, Sound, V, ease, toward };
})();
