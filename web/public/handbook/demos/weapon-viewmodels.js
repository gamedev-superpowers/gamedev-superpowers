// First-person weapons. A rubber duck launcher in a tiled bathroom, seen by one player through two sets of rules:
// left, the gun is a plain object in front of the world's camera; right, it has its own lens, its own depth, and sway.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 400, RAD = Math.PI / 180, EYE = 1.5, ROOM = 5.6, BODY = 0.62; // meters
  const GUN_FOV = 54, SHRINK = 0.08;            // the gun is drawn at 8% of its size, 8% as far from the eye
  const HIP = [0.17, -0.24, -0.66], MUZZLE = [0.17, -0.205, -1.26]; // in camera space, where forward is -z
  const SWAY = 0.2, MAX_SWAY = 0.075, TURN = 2.1, WALK = 2.6;
  const A = 2.3, GAP = 0.8, HALF = 0.42;       // the tour is a square of side 2A, and each side ends this far from a pillar
  const LEG = 4.6, WALKED = 1.9, STOOD = 3.5;   // seconds of one side of the tour

  const spin = (x, z, n) => { for (let i = 0; i < n; i++) [x, z] = [z, -x]; return [x, z]; };
  const PILLARS = [0, 1, 2, 3].map((n) => spin(A, -A - GAP - HALF, n));
  const ease = (u) => { u = U.clamp(u, 0, 1); return u * u * (3 - 2 * u); };

  function tour(t) { // where the player is, and where they look
    const n = Math.floor(t / LEG) % 4, u = t % LEG, [x, z] = spin(A, U.lerp(A, -A, ease(u / WALKED)), n);
    const glance = u > WALKED && u < STOOD ? Math.sin((u - WALKED) / (STOOD - WALKED) * Math.PI * 2) * 0.16 : 0;
    return [x, z, (n + ease((u - STOOD) / 0.85)) * Math.PI / 2 + glance];
  }

  // How far a ray goes before it meets a pillar or a wall of the room.
  function ray(o, d) {
    let best = Infinity;
    const slab = (x0, x1, z0, z1, inside) => {
      let near = -Infinity, far = Infinity;
      for (const [p, v, a, b] of [[o[0], d[0], x0, x1], [o[2], d[2], z0, z1]]) {
        if (Math.abs(v) < 1e-7) { if (p < a || p > b) return; continue; }
        const t0 = (a - p) / v, t1 = (b - p) / v;
        near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
      }
      if (near > far || far < 0) return;
      best = Math.min(best, inside ? far : Math.max(0, near));
    };
    for (const [x, z] of PILLARS) slab(x - HALF, x + HALF, z - HALF, z + HALF);
    slab(-ROOM, ROOM, -ROOM, ROOM, true);
    if (d[1] < -1e-5) best = Math.min(best, -o[1] / d[1]);
    return best;
  }

  let view;
  function build() {
    const scene = new T.Scene(); scene.background = new T.Color('#ffd9c9');
    const sun = new T.DirectionalLight('#fff1d8', 1.9); sun.position.set(3, 7, 4);
    scene.add(sun, new T.HemisphereLight('#fff6ee', '#d99aa6', 2));
    const tex = (w, h, paint) => new T.MeshLambertMaterial({ map: GL.canvasTex(w, h, paint) });
    const tiles = tex(1024, 320, (c, w, h) => {
      c.fillStyle = '#fff4e4'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < 10; y++) for (let x = 0; x < 32; x++) {
        const low = y > 4, n = U.hash(x, y, 3);
        c.fillStyle = y === 4 ? (x % 2 ? '#ff9d7a' : '#ffd36b') : low ? ['#4fb3b0', '#58bdb7', '#47a8a8'][(n * 3) | 0] : ['#fbe3d6', '#fde9dc', '#f8dccf'][(n * 3) | 0];
        c.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29);
        c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(x * 32 + 4, y * 32 + 4, 10, 3);
      }
    });
    const checker = tex(704, 704, (c) => { for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { c.fillStyle = (x + y) % 2 ? '#f7ead9' : '#e58d86'; c.fillRect(x * 64, y * 64, 64, 64); c.fillStyle = 'rgba(90,30,50,.12)'; c.fillRect(x * 64, y * 64, 64, 1.5); c.fillRect(x * 64, y * 64, 1.5, 64); } });
    D.place(scene, new T.PlaneGeometry(ROOM * 2, ROOM * 2).rotateX(-Math.PI / 2), 0, 0, 0, 1, 0, checker);
    for (let n = 0; n < 4; n++) { const [x, z] = spin(0, -ROOM, n); D.place(scene, new T.PlaneGeometry(ROOM * 2, 3.5), x, 1.75, z, 1, n * Math.PI / 2, tiles); }

    const smooth = new T.MeshLambertMaterial({ vertexColors: true });
    const ball = new T.SphereGeometry(1, 18, 12), tube = new T.CylinderGeometry(1, 1, 1, 20), horn = new T.CylinderGeometry(0.55, 1, 1, 20, 1, true);
    const b = new D.Batch();
    PILLARS.forEach(([x, z], n) => {
      const paint = ['#f2707a', '#f2b13f', '#5d9fd6', '#9a7fd1'][n];
      for (let k = 0; k < 8; k++) b.box(k % 2 ? '#fff3e2' : paint, x, 0.22 + k * 0.44, z, HALF * 2, 0.44, HALF * 2);
      b.box('#fff3e2', x, 0.06, z, HALF * 2.25, 0.12, HALF * 2.25);
    });
    // A bath in the middle of the tour, to have something to look past.
    b.box('#ffffff', 0, 0.36, 0, 1.9, 0.6, 1.1).box('#7fd3e0', 0, 0.665, 0, 1.66, 0.02, 0.86);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('#e9b44c', sx * 0.78, 0.05, sz * 0.4, 0.14, 0.12, 0.14);
    b.build(scene);

    const duckling = (m, x, y, z, s) => { // looks along -z
      m.add(ball, '#ffd23e', x, y, z, s, s * 0.78, s * 1.2).add(ball, '#ffd23e', x, y + s * 1.05, z - s * 0.5, s * 0.66);
      m.add(ball, '#f4702c', x, y + s * 0.95, z - s * 1.16, s * 0.34, s * 0.15, s * 0.34).add(ball, '#ffd23e', x, y + s * 0.3, z + s * 1.1, s * 0.4, s * 0.3, s * 0.5);
      for (const e of [-1, 1]) m.add(ball, '#2b2233', x + e * s * 0.44, y + s * 1.24, z - s * 0.92, s * 0.13);
    };
    const g = new D.Batch(), along = tube.clone().rotateX(Math.PI / 2), bell = horn.clone().rotateX(Math.PI / 2);
    g.add(along, '#58c7ae', 0, 0, 0.02, 0.07, 0.075, 0.42).add(ball, '#58c7ae', 0, 0, 0.23, 0.07, 0.075, 0.06);
    g.add(along, '#ffc93f', 0, 0.035, -0.32, 0.042, 0.042, 0.4).add(along, '#f2707a', 0, 0.035, -0.22, 0.054, 0.054, 0.04).add(along, '#f2707a', 0, 0.035, -0.42, 0.054, 0.054, 0.04);
    g.add(bell.clone().rotateY(Math.PI), '#ff8a3c', 0, 0.035, -0.54, 0.088, 0.088, 0.12).add(along, '#5c2b2b', 0, 0.035, -0.5, 0.05, 0.05, 0.02);
    g.add(ball, '#ff9fc0', 0, 0.035, 0.1, 0.066, 0.078, 0.07);
    duckling(g, 0, 0.125, -0.06, 0.05);
    for (const [x, y, z, ex, ey, ez] of [[0.01, -0.11, 0.1, 0.16, -0.3, 0.5], [-0.03, -0.05, -0.2, -0.24, -0.34, 0.3]]) { // mittens on striped sleeves
      g.add(ball, '#d9414f', x, y, z, 0.062, 0.066, 0.075).add(ball, '#d9414f', x + (x < 0 ? 0.045 : -0.05), y + 0.055, z - 0.01, 0.024, 0.034, 0.03);
      for (let k = 1; k < 9; k++) { const u = k / 8; g.add(ball, k % 2 ? '#fff3e2' : '#3c6fa8', U.lerp(x, ex, u), U.lerp(y, ey, u), U.lerp(z, ez, u), 0.055 + u * 0.02); }
    }
    const gun = g.build(scene, smooth); gun.matrixAutoUpdate = false; gun.frustumCulled = false;
    smooth.side = T.DoubleSide;

    const duck = new D.Batch(); duckling(duck, 0, 0.07, 0, 0.085);
    const duckGeo = duck.geometry(), ducks = Array.from({ length: 6 }, () => D.place(scene, duckGeo, 0, -9, 0, 1, 0, smooth));
    const shadows = ducks.map(() => D.shadow(scene, 0, 0, 0.3, 0.3, 0.02));
    for (const [x, z] of PILLARS) D.shadow(scene, x, z, 1.9, 1.9, 0.012);
    D.shadow(scene, 0, 0, 2.9, 2, 0.012);
    const film = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 n,e; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec3 n,e; void main(){
        float rim=1.-max(dot(normalize(n),normalize(e)),0.);
        vec3 tint=mix(vec3(1.,.55,.8),vec3(.35,.85,1.),.5+.5*sin(n.y*5.+n.x*4.));
        float shine=smoothstep(.93,.97,dot(normalize(n),normalize(vec3(-.5,.6,.65))));
        gl_FragColor=vec4(mix(tint,vec3(1.),shine),.16+.75*pow(rim,2.2)+shine);
        #include <colorspace_fragment>
      }`,
    });
    const bubbleGeo = new T.SphereGeometry(1, 24, 16), bubbles = Array.from({ length: 12 }, () => D.place(scene, bubbleGeo, 0, -9, 0, 0.2, 0, film));
    const drops = Array.from({ length: 14 }, () => D.place(scene, bubbleGeo, 0, -9, 0, 0.03, 0, film));
    const cam = new T.PerspectiveCamera(90, 1, 0.008, 40); cam.rotation.order = 'YXZ';
    return { scene, cam, gun, ducks, shadows, bubbles, drops, m: new T.Matrix4(), v: new T.Vector3() };
  }

  // The lens and the depth of the gun as one scale in camera space: x and y undo the world's wide view, and everything moves toward the eye.
  function rules(P, own) {
    const k = own && P.lens ? Math.tan(P.fov * RAD / 2) / Math.tan(GUN_FOV * RAD / 2) : 1, s = own && P.depth ? SHRINK : 1;
    return [k * s, k * s, s];
  }
  const axes = (yaw) => ({ f: [-Math.sin(yaw), -Math.cos(yaw)], r: [Math.cos(yaw), -Math.sin(yaw)] });
  function offset(S, P, own) {
    if (!own || !P.move) return [0, 0, S.kick];
    const bob = Math.min(1, S.pace);
    return [S.sway + Math.sin(S.steps * 4.2) * 0.017 * bob, Math.sin(S.t * 1.5) * 0.004 - Math.abs(Math.cos(S.steps * 4.2)) * 0.022 * bob, S.kick];
  }
  function muzzle(S, P, own) { // in the world
    const q = rules(P, own), o = offset(S, P, own), [x, y, z] = MUZZLE.map((v, i) => (v + o[i]) * q[i]), { f, r } = axes(S.yaw);
    return [S.x + r[0] * x - f[0] * z, EYE + y, S.z + r[1] * x - f[1] * z];
  }
  function buried(S, P, own) { // meters of barrel behind a surface
    const m = muzzle(S, P, own), o = [S.x, EYE, S.z], d = m.map((v, i) => v - o[i]), far = Math.hypot(...d);
    return Math.max(0, far - ray(o, d.map((v) => v / far)));
  }

  function fire(S, P) {
    const { f } = axes(S.yaw), o = [S.x, EYE, S.z], d = [f[0], 0, f[1]];
    let far = ray(o, d), hit = null;
    for (const b of S.bubbles) {
      if (b.gone > 0) continue;
      const t = (b.x - o[0]) * d[0] + (b.z - o[2]) * d[2], miss = Math.hypot(o[0] + d[0] * t - b.x, b.y - EYE, o[2] + d[2] * t - b.z);
      if (t > 0 && miss < b.r + 0.07 && t < far) { far = t; hit = b; }
    }
    const to = [S.x + d[0] * (far - 0.1), EYE, S.z + d[2] * (far - 0.1)];
    S.ducks[S.next++ % S.ducks.length] = { from: [muzzle(S, P, false), muzzle(S, P, true)], to, d, t: 0, time: Math.max(0.05, far / 16), hit, yaw: S.yaw, y: 0, v: null, age: 0 };
    S.kick = 0.11; S.wait = 0.28;
  }

  define('weapon-viewmodels', {
    h: H,
    play: { controls: 'arrow keys and Space, or drag to walk and turn, tap to shoot', tap: 'steer' },
    hint: 'Walk up to a pillar. On the left the launcher sinks into it, on the right it stays in front. Then widen the world view: only the left gun gets stretched. Switch off one rule at a time to see what it was doing.',
    params: [
      { k: 'fov', label: 'World field of view', min: 50, max: 120, step: 5, v: 95, unit: '°' },
      { k: 'lens', label: 'Gun has its own field of view', type: 'bool', v: true },
      { k: 'depth', label: 'World cannot cover the gun', type: 'bool', v: true },
      { k: 'move', label: 'Sway and bob', type: 'bool', v: true },
    ],
    init: () => {
      const rng = U.rng(8), bubbles = [0, 1, 2, 3].map((n) => { const [x, z] = spin(A, -0.9, n); return { x, z, y: EYE, r: 0.26, gone: 0, set: true }; });
      while (bubbles.length < 12) bubbles.push({ x: (rng() * 2 - 1) * 4.8, z: (rng() * 2 - 1) * 4.8, y: 0.8 + rng() * 1.7, r: 0.1 + rng() * 0.16, gone: 0 });
      return { t: 0, x: A, z: A, yaw: 0, lag: [0, -1], sway: 0, steps: 0, pace: 0, kick: 0, wait: 0, leg: 0, tour: true, fired: -1, next: 0, grip: null, bubbles, ducks: Array(6).fill(null), drops: [], rng };
    },
    update(S, dt, P, I) {
      if (!T) return;
      S.t += dt; S.wait -= dt; S.kick *= Math.exp(-11 * dt);
      const x0 = S.x, z0 = S.z;
      if (I.auto) {
        if (!S.tour) { // back to the nearest spot of the tour
          let near = Infinity;
          for (let t = 0; t < LEG * 4; t += 0.1) { const [x, z] = tour(t), far = Math.hypot(x - S.x, z - S.z); if (far < near) { near = far; S.leg = t; } }
          S.tour = true; S.fired = Math.floor(S.leg / LEG); S.back = { x: S.x, z: S.z, yaw: S.yaw, left: 1 };
        }
        const b = S.back; if (b?.left > 0) b.left -= dt; else S.leg += dt;
        const n = Math.floor(S.leg / LEG), u = S.leg % LEG, [x, z, yaw] = tour(S.leg), k = b ? ease(b.left) : 0;
        S.x = k ? U.lerp(x, b.x, k) : x; S.z = k ? U.lerp(z, b.z, k) : z;
        S.yaw = yaw + (k ? Math.atan2(Math.sin(b.yaw - yaw), Math.cos(b.yaw - yaw)) * k : 0);
        if (u > 0.45 && S.fired !== n) { S.fired = n; fire(S, P); }
      } else {
        S.tour = false;
        const on = (...keys) => !I.mouse.down && keys.some((k) => I.keys.has(k)); // a held finger also counts as an arrow key
        let turn = on('ArrowLeft', 'KeyA') - on('ArrowRight', 'KeyD'), walk = on('ArrowUp', 'KeyW') - on('ArrowDown', 'KeyS');
        if (I.mouse.down) {
          S.grip ||= { x: I.mouse.x, y: I.mouse.y };
          const dead = (v) => Math.sign(v) * U.clamp((Math.abs(v) - 8) / 70, 0, 1);
          turn -= dead(I.mouse.x - S.grip.x); walk -= dead(I.mouse.y - S.grip.y);
        } else S.grip = null;
        S.yaw += U.clamp(turn, -1, 1) * TURN * dt;
        const { f } = axes(S.yaw), go = U.clamp(walk, -1, 1) * WALK * dt;
        S.x = U.clamp(S.x + f[0] * go, BODY - ROOM, ROOM - BODY); S.z = U.clamp(S.z + f[1] * go, BODY - ROOM, ROOM - BODY);
        for (const [px, pz] of [...PILLARS, [0, 0]]) { // pushed out of the boxes along the shorter way
          const hx = (px || pz ? HALF : 0.95) + BODY, hz = (px || pz ? HALF : 0.55) + BODY, dx = S.x - px, dz = S.z - pz;
          if (Math.abs(dx) < hx && Math.abs(dz) < hz) { if (hx - Math.abs(dx) < hz - Math.abs(dz)) S.x = px + Math.sign(dx || 1) * hx; else S.z = pz + Math.sign(dz || 1) * hz; }
        }
        if ((I.pressed.has('Space') || I.mouse.clicked) && S.wait <= 0) fire(S, P);
      }
      const moved = Math.hypot(S.x - x0, S.z - z0);
      S.steps += moved; S.pace += ((dt > 0 ? moved / dt / 2 : 0) - S.pace) * (1 - Math.exp(-9 * dt));

      // The lag is a direction in the world that trails behind the view, and its difference is turned into camera axes.
      const { f, r } = axes(S.yaw), follow = Math.min(1, 7 * dt);
      S.lag = S.lag.map((v, i) => v + (f[i] - v) * follow);
      const size = Math.hypot(...S.lag) || 1; S.lag = S.lag.map((v) => v / size);
      S.sway = U.clamp(((S.lag[0] - f[0]) * r[0] + (S.lag[1] - f[1]) * r[1]) * SWAY, -MAX_SWAY, MAX_SWAY);

      for (const b of S.bubbles) if (b.gone > 0) b.gone -= dt;
      for (const d of S.ducks) {
        if (!d) continue;
        d.age += dt;
        if (!d.v) {
          d.t += dt / d.time;
          if (d.t < 1) continue;
          d.p = [...d.to]; d.v = [-d.d[0] * 1.6 + d.d[2] * 0.7, 2, -d.d[2] * 1.6 - d.d[0] * 0.7];
          if (d.hit && d.hit.gone <= 0) { d.hit.gone = 5; for (let k = 0; k < 12; k++) { const a = S.rng() * 6.28, h = S.rng() * 2 - 1; S.drops.push({ p: [d.hit.x + Math.cos(a) * 0.2, d.hit.y + h * 0.2, d.hit.z + Math.sin(a) * 0.2], v: [Math.cos(a) * 1.7, h * 1.7 + 0.8, Math.sin(a) * 1.7], life: 0.55 }); } }
        } else {
          d.v[1] -= 9.8 * dt; d.p = d.p.map((v, i) => v + d.v[i] * dt);
          if (d.p[1] < 0) { d.p[1] = 0; d.v = [d.v[0] * 0.6, d.v[1] < -0.6 ? -d.v[1] * 0.45 : 0, d.v[2] * 0.6]; }
          d.p[0] = U.clamp(d.p[0], 0.15 - ROOM, ROOM - 0.15); d.p[2] = U.clamp(d.p[2], 0.15 - ROOM, ROOM - 0.15);
        }
      }
      for (const p of S.drops) { p.life -= dt; p.v[1] -= 5 * dt; p.p = p.p.map((v, i) => v + p.v[i] * dt); }
      S.drops = S.drops.filter((p) => p.life > 0).slice(-14);
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build();
      const { scene, cam, gun, ducks, shadows, bubbles, drops, m, v } = view;
      cam.fov = P.fov; cam.position.set(S.x, EYE, S.z); cam.rotation.set(0, S.yaw, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      bubbles.forEach((mesh, i) => { const b = S.bubbles[i], grow = b.gone > 0 ? 0 : U.clamp(1 + b.gone * 2 + 0.01, 0.01, 1); mesh.visible = b.gone <= 0; mesh.position.set(b.x, b.y + Math.sin(S.t * 1.1 + i * 2) * (b.set ? 0.03 : 0.12), b.z); mesh.scale.setScalar(b.r * grow); });
      drops.forEach((mesh, i) => { const p = S.drops[i]; mesh.visible = !!p; if (p) { mesh.position.set(...p.p); mesh.scale.setScalar(0.05 * p.life + 0.008); } });

      const deep = [buried(S, P, false), buried(S, P, true)];
      const say = (d, clear) => (d > 0.02 ? `${Math.round(d * 100)} cm inside the pillar` : clear);
      U.pair(ctx, H, [
        { label: U.phone ? 'World camera only' : 'Gun uses the world camera', good: false, verdict: say(deep[0], `drawn at ${P.fov}°`) },
        { label: U.phone ? 'Own rules' : 'Gun has its own rules', good: true, verdict: say(deep[1], `drawn at ${P.lens ? GUN_FOV : P.fov}°`), verdictGood: deep[1] <= 0.02 && P.lens },
      ], (c, w, top, bottom, i) => {
        const q = rules(P, !!i), o = offset(S, P, !!i);
        // Camera matrix, then the scale of the rules, then the place of the gun in the hands.
        gun.matrix.copy(cam.matrixWorld).multiply(m.makeScale(...q)).multiply(m.makeTranslation(HIP[0] + o[0], HIP[1] + o[1], HIP[2] + o[2]));
        gun.matrixWorldNeedsUpdate = true;
        ducks.forEach((mesh, k) => {
          const d = S.ducks[k], shown = d && d.age < 6; mesh.visible = !!shown; shadows[k].visible = !!(shown && d.v);
          if (!shown) return;
          if (!d.v) { const u = U.clamp(d.t, 0, 1), a = d.from[i]; mesh.position.set(...d.to.map((e, n) => U.lerp(a[n], e, u))); mesh.scale.setScalar(U.lerp(q[2], 1, Math.min(1, u * 3))); }
          else { mesh.position.set(...d.p); mesh.scale.setScalar(1); shadows[k].position.set(d.p[0], 0.02, d.p[2]); }
          mesh.rotation.y = d.yaw + (d.v ? d.age * 2 * Math.max(0, 1.6 - d.age) : 0);
        });
        GL.render(c, scene, cam, 0, top, w, bottom - top);
        const x = w / 2, y = (top + bottom) / 2;
        for (const [color, r] of [['rgba(50,20,50,.45)', 2.5], ['#fff', 1]]) { c.fillStyle = color; c.fillRect(x - 9 - r / 2, y - r, 6 + r, r * 2); c.fillRect(x + 3 - r / 2, y - r, 6 + r, r * 2); c.fillRect(x - r, y - 9 - r / 2, r * 2, 6 + r); c.fillRect(x - r, y + 3 - r / 2, r * 2, 6 + r); }
        if (deep[i] > 0.02) { const p = GL.toScreen(v.set(...muzzle(S, P, !!i)), cam, 0, top, w, bottom - top); if (p) { c.lineWidth = 2.5; c.setLineDash([5, 4]); U.circle(c, p[0], p[1], 20, null, C.ink); c.setLineDash([]); U.tag(c, p[0], p[1] - 52, 'barrel in the pillar', C.bad); } }
      });
    },
  });
})();
