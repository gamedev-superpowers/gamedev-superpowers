// Driving: where the weight goes, what springs do, when a tire lets go, how gears trade force for speed, and a ring of traffic.
// Every number on screen comes from the simulation in cars.js or from the small ones here.
// needs: cars
(() => {
  const { U, define, Cars } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = Cars;
  const KMH = 3.6;
  const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const held = (I, ...codes) => codes.some((c) => I.keys.has(c));
  const drive = (I) => ({ up: held(I, 'ArrowUp', 'KeyW'), down: held(I, 'ArrowDown', 'KeyS'), left: held(I, 'ArrowLeft', 'KeyA'), right: held(I, 'ArrowRight', 'KeyD') });
  const touched = (I) => { const k = drive(I); return k.up || k.down || k.left || k.right || held(I, 'Space'); };
  function strip(ctx, H, height) { ctx.fillStyle = C.bg; ctx.fillRect(0, H - height, U.W, height); ctx.fillStyle = C.rule; ctx.fillRect(0, H - height, U.W, 1); }
  function panel(ctx, x, y, w, h) { ctx.save(); ctx.globalAlpha = 0.84; U.shape(ctx, x, y, w, h, C.bg); ctx.restore(); }
  const drop = (S) => Cars?.drop(S.stage?.scene);

  // A street that runs along x: kerbs, a dashed middle line and lamp posts' worth of marks to feel the speed.
  const STREET = `
    float band(float v, float a, float b) { float e = max(fwidth(v), 0.002); return smoothstep(a - e, a + e, v) * smoothstep(b + e, b - e, v); }
    vec3 road(vec2 p, vec3 c) {
      float near = exp(-length(cameraPosition.xz - p) * 0.02);
      float dash = band(fract(p.x / 6.0), 0.0, 0.5) * band(p.y, -1.86, -1.74);
      float edge = band(p.y, 1.90, 2.02) + band(p.y, -5.62, -5.50);
      float side = smoothstep(2.6, 2.7, p.y) + smoothstep(-6.2, -6.3, p.y);
      vec3 slab = vec3(0.105, 0.098, 0.098) * (1.0 - 0.55 * near * (band(fract(p.x / 1.2), 0.0, 0.03) + band(fract(p.y / 1.2), 0.0, 0.03)));
      c = mix(c, slab, clamp(side, 0.0, 1.0));
      return mix(c, vec3(0.42, 0.40, 0.36), clamp(dash + edge, 0.0, 1.0) * (0.72 + 0.28 * noise2(p * 9.0)));
    }`;

  // ================================================================ weight
  define('car-weight-transfer', {
    h: 400, fidelity: 'model', play: { controls: '↑ gas, ↓ brake, ← → steer', tap: 'steer' },
    hint: 'Each ring shows how much of the car one wheel carries. Red carries more than at rest, teal less. Watch it move back under gas, forward under the brake and across in a turn. Then lower the weight and see how much less of it moves.',
    params: [
      { k: 'height', label: 'Height of the weight', min: 0.2, max: 0.9, step: 0.05, v: 0.55, unit: ' m' },
      { k: 'hertz', label: 'Spring stiffness', min: 0.9, max: 4, step: 0.1, v: 1.3, unit: ' Hz' },
      { k: 'show', label: 'Draw the lean larger', min: 1, max: 3, step: 0.5, v: 1.5, unit: '×' },
    ],
    init: () => ({ t: 0, own: 0 }),
    update(S, dt, P, I) {
      S.car ||= Cars.sim({ pull: 3900, power: 90000 });
      const s = S.car;
      Object.assign(s.p, { height: P.height, hertz: P.hertz });
      S.t += dt; S.own = touched(I) ? 3 : Math.max(0, S.own - dt);
      let gas = 0, brake = 0, steer = 0;
      const back = clamp(-(s.z * 0.05) - s.yaw * 0.9 - s.r * 0.12, -0.25, 0.25);
      if (S.own) { const k = drive(I); gas = k.up ? 1 : 0; brake = k.down ? 0.9 : 0; steer = (k.right - k.left) * lerp(0.34, 0.09, smooth(4, 22, s.u)); if (!steer) steer = back; } else {
        const b = U.beat(S.t, [['Full gas', 3.4], ['Coasting', 0.7], ['Changing lanes', 4.0], ['Coasting', 0.5], ['Hard braking', 1.5], ['Rolling', 0.8]]);
        gas = b.i === 0 ? clamp((14 - s.u) * 0.8, 0, 1) : b.i === 2 ? clamp((13 - s.u) * 0.3, 0, 1) : 0; brake = b.i === 4 && s.u > 0.5 ? 0.80 : 0;
        steer = back;
        if (b.i === 2) {
          // Out to the other lane and back: the bend the path needs, corrected by how far off it the car is.
          const w = (2 * Math.PI) / 4, turn = w * b.t, z = -1.7 * (1 - Math.cos(turn)), dz = -1.7 * w * Math.sin(turn), u = Math.max(s.u, 5);
          steer = clamp((-1.7 * w * w * Math.cos(turn) * 2.9) / (u * u) - (s.z - z) * 0.05 - (s.yaw - dz / u) * 0.5, -0.2, 0.2);
        } S.name = b.name;
      }
      S.steer = lerp(S.steer || 0, steer, 1 - Math.exp(-dt * 9)); S.brake = brake;
      s.update(dt, { gas, brake, steer: S.steer });
      if (S.own) S.name = brake ? 'Braking' : gas ? 'Gas' : Math.abs(s.az) > 1.5 ? 'Turning' : 'Coasting';
    },
    draw(ctx, S, P, W, H) {
      if (!Cars.ready()) return Cars.waiting(ctx, H);
      if (!S.stage) { S.stage = Cars.stage({ fov: 25, ground: STREET }); S.body = Cars.make({ color: '#0f5f6b' }); S.stage.scene.add(S.body.root); }
      const s = S.car, k = P.show, pose = s.pose();
      S.body.pose({ ...pose, x: 0, z: 0, pitch: pose.pitch * k, roll: pose.roll * k }); S.body.brakes(S.brake > 0.05);
      // The camera rides along, so the street moves and the car stays.
      S.stage.floor.material.uniforms.uSun = Cars.shared.uSun;
      S.body.root.position.set(s.x, 0, s.z);
      const turn = s.yaw + 0.86;
      S.stage.look([s.x + Math.cos(turn) * 7.8, 1.5, s.z + Math.sin(turn) * 7.8], [s.x, 0.50, s.z]);
      S.stage.draw(ctx, 0, 0, W, H);
      const view = [0, 0, W, H];
      s.load.forEach((load, i) => {
        const ahead = Cars.info.axles[i < 2 ? 0 : 1], side = (i % 2 ? 1 : -1) * (Cars.info.track + 0.24), cos = Math.cos(s.yaw), sin = Math.sin(s.yaw);
        const p = S.stage.spot([s.x + ahead * cos - side * sin, 0.01, s.z + ahead * sin + side * cos], ...view);
        if (!p) return;
        const share = load / s.still[i], color = share > 1.12 ? C.accent : share < 0.88 ? C.info : C.ink, r = 7 + 17 * Math.sqrt(share);
        // The two wheels behind the car get their ring drawn beside it, where it can be seen.
        ctx.save(); ctx.globalAlpha = i % 2 ? 1 : 0.75; ctx.lineWidth = 3; ctx.strokeStyle = color; ctx.beginPath(); ctx.ellipse(p[0], p[1], r * 1.5, r * 0.55, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha *= 0.22; ctx.fillStyle = color; ctx.fill(); ctx.restore();
        U.tag(ctx, p[0], p[1] + (i % 2 ? r * 0.55 + 15 : -r * 0.55 - 10), `${Math.round(load / 9.81)} kg`, color);
      });
      strip(ctx, H, 46);
      const front = (s.load[0] + s.load[1]) / Math.max(1, s.load.reduce((a, b) => a + b, 0)), x0 = 250, x1 = W - 120, y = H - 27;
      U.text(ctx, S.name || '', 20, H - 18, C.ink, 15);
      U.text(ctx, 'back', x0 - 10, H - 18, C.mute, 12, 'right'); U.text(ctx, `front ${Math.round(front * 100)}%`, x1 + 10, H - 18, C.ink, 13);
      ctx.fillStyle = C.line; ctx.fillRect(x0, y, x1 - x0, 6); const even = (s.still[0] + s.still[1]) / (s.p.mass * 9.81); ctx.fillStyle = front > even ? C.accent : C.info; const mid = lerp(x0, x1, even), at = lerp(x0, x1, front); ctx.fillRect(Math.min(mid, at), y, Math.abs(at - mid), 6);
      U.circle(ctx, at, y + 3, 7, C.ink);
    },
    dispose: drop,
  });

  // ================================================================ springs
  // Three bumps, 6.4 m apart, then a calm stretch. At 30 km/h that is 1.3 bumps a second, the rhythm of the springs.
  const BUMPS = 6.4, ROUND_OF = 38, TALL = 0.075, LONG = 0.80;
  const bump = (x) => { const at = ((x % ROUND_OF) + ROUND_OF) % ROUND_OF, i = Math.floor(at / BUMPS); if (i > 2) return 0; const d = at - (i + 0.5) * BUMPS; return Math.abs(d) < LONG / 2 ? TALL * Math.cos((d / LONG) * Math.PI) ** 1.2 : 0; };
  define('car-suspension', {
    h: 420, fidelity: 'model',
    hint: 'Three bumps, twice. The green line is a body that moves once and is calm again. The pink one has worn dampers and keeps bouncing. Turn the damping down until the car floats, then make the springs stiffer and see how much of the road comes through.',
    params: [
      { k: 'hertz', label: 'Spring stiffness', min: 0.8, max: 6, step: 0.1, v: 1.3, unit: ' Hz' },
      { k: 'damp', label: 'Damping', min: 0.02, max: 1.2, step: 0.02, v: 0.35 },
      { k: 'speed', label: 'Speed', min: 10, max: 60, step: 5, v: 30, unit: ' km/h' },
    ],
    init: () => ({ t: 0, x: 0, heave: 0, dh: 0, pitch: 0, dp: 0, lift: [0, 0, 0, 0], drop: [0, 0], spin: 0, trace: [], air: 0, before: '' }),
    update(S, dt, P, I) {
      S.t += dt;
      // Until someone moves a slider, the demo swaps between a tuned car and one with worn-out dampers.
      const now = `${P.hertz},${P.damp}`;
      if (!S.before) S.before = now; if (now !== S.before) S.own = true;
      S.worn = !S.own && Math.floor(S.x / ROUND_OF) % 2 === 1;
      const damp = S.worn ? 0.05 : P.damp, n = 8, h = dt / n, w = 2 * Math.PI * P.hertz, v = P.speed / KMH;
      const [front, rear] = [1.22, -1.22];
      for (let k = 0; k < n; k++) {
        S.x += v * h;
        // Each axle holds half of the car. Its force cannot pull, so on a high spring a wheel can leave the road.
        let up = 0, turn = 0;
        [front, rear].forEach((at, i) => {
          const road = bump(S.x + at), speed = (bump(S.x + at + v * h) - road) / h, body = S.heave - S.pitch * at, move = S.dh - S.dp * at;
          let f = w * w * (road - body) + 2 * damp * w * (clamp(speed, -2.2, 2.2) - move);
          f = Math.max(f, -9.81);
          S.air = f <= -9.8 ? 0.35 : Math.max(0, S.air - h / 2);
          S.drop[i] = f <= -9.8 ? Math.max(road, Math.min(S.drop[i], body + 0.0)) : road;
          up += f / 2; turn -= (f * at) / 2;
        });
        S.dh += up * h; S.heave += S.dh * h; S.dp += (turn / 1.25) * h; S.pitch += S.dp * h;
      }
      S.push = S.push == null ? 0 : S.push;
      S.spin += (v / 0.285) * dt; S.lift = [S.drop[0], S.drop[0], S.drop[1], S.drop[1]];
      S.trace.push([S.x, bump(S.x), S.heave, damp < 0.2]); if (S.trace.length > 900) S.trace.shift();
    },
    draw(ctx, S, P, W, H) {
      if (!Cars.ready()) return Cars.waiting(ctx, H);
      if (!S.stage) {
        S.stage = Cars.stage({ fov: 24, ground: STREET }); S.body = Cars.make({ color: '#d08c14' }); S.stage.scene.add(S.body.root);
        // A few speed bumps that move along with the car.
        const cuts = 14, place = [], normal = [], index = [], width = 3.6, light = [];
        for (let i = 0; i <= cuts; i++) for (const z of [-width / 2, width / 2]) { const x = lerp(-LONG / 2, LONG / 2, i / cuts); place.push(x, TALL * Math.max(0, Math.cos((x / LONG) * Math.PI)) ** 1.2 + 0.003, z); const s = TALL * Math.PI / LONG * Math.sin((x / LONG) * Math.PI), l = Math.hypot(1, s); normal.push(s / l, 1 / l, 0); light.push(1); }
        for (let i = 0; i < cuts; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        const shape = new T.BufferGeometry(); shape.setAttribute('position', new T.Float32BufferAttribute(place, 3)); shape.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); shape.setAttribute('light', new T.Float32BufferAttribute(light, 1)); shape.setIndex(index);
        S.humps = Array.from({ length: 9 }, () => { const m = new T.Mesh(shape, S.paint ||= Cars.surface('plate', '#b8860f')); m.frustumCulled = false; S.stage.scene.add(m); return m; });
      }
      const show = 2;   // the body's movement is drawn twice as large
      S.body.pose({ x: S.x, pitch: S.pitch * show, heave: S.heave * show, lift: S.lift, spin: [S.spin, S.spin, S.spin, S.spin] });
      S.humps.forEach((m, i) => m.position.set((Math.floor(S.x / ROUND_OF) + Math.floor(i / 3) - 1) * ROUND_OF + (i % 3 + 0.5) * BUMPS, 0, 0.1));
      S.stage.look([S.x + 3.0, 0.95, 8.4], [S.x + 0.2, 0.62, 0]);
      S.stage.draw(ctx, 0, 0, W, H - 96);
      strip(ctx, H, 98);
      // The road the car has just crossed and the path its body took above it.
      const base = H - 22, px = (x) => W - 24 - (S.x - x) * 14, py = (v) => base - v * 330;
      const line = (k, up, color, width, worn) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); let on = false; for (const p of S.trace) { const x = px(p[0]); if (x < 16 || (worn !== undefined && p[3] !== worn)) { on = false; continue; } ctx[on ? 'lineTo' : 'moveTo'](x, (k === 2 ? base - p[k] * 420 : py(p[k])) - up); on = true; } ctx.stroke(); };
      line(1, 0, C.yellow, 2); line(2, 38, C.good, 2.5, false); line(2, 38, C.bad, 2.5, true);
      const dampNow = S.worn ? 0.05 : P.damp, verdict = dampNow < 0.2 ? 'Worn dampers: it keeps bouncing' : P.hertz > 3 ? 'Stiff springs: every bump throws the body' : dampNow > 0.8 ? 'Too much damping: the bump comes straight through' : 'One movement, then calm';
      U.text(ctx, verdict, 20, H - 78, dampNow < 0.2 || P.hertz > 3 || dampNow > 0.8 ? C.bad : C.good, 13);
      U.text(ctx, 'body', W - 24, H - 78, C.ink, 11, 'right'); U.text(ctx, 'road', W - 24, H - 6, C.yellow, 11, 'right');
      if (S.air > 0 && (P.hertz > 2.4 || P.speed > 40)) U.tag(ctx, 78, 40, 'wheel off the road', C.bad);
    },
    dispose: drop,
  });

  // ================================================================ grip
  const AREA = 110, SHEET = 1024;   // metres and pixels of the ground that keeps the skid marks
  const PAD = `
    float band(float v, float a, float b) { float e = max(fwidth(v), 0.002); return smoothstep(a - e, a + e, v) * smoothstep(b + e, b - e, v); }
    vec3 road(vec2 p, vec3 c) {
      float r = length(p);
      float ring = band(r, 21.92, 22.08) + band(r, 29.92, 30.08) * step(0.5, fract(atan(p.y, p.x) * 14.0));
      vec2 q = fract(p / 10.0) - 0.5; float cross = band(q.x, -0.008, 0.008) * step(abs(q.y), 0.05) + band(q.y, -0.008, 0.008) * step(abs(q.x), 0.05);
      c = mix(c * 1.7, vec3(0.42, 0.40, 0.36), clamp(ring + cross * 0.5, 0.0, 1.0) * 0.85);
      vec2 uv = p / ${AREA.toFixed(1)} + 0.5; float mark = texture2D(uMarks, vec2(uv.x, uv.y)).r * step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.5);
      return mix(c, vec3(0.010, 0.010, 0.012), mark * 0.90);
    }`;
  define('tire-grip', {
    h: 440, fidelity: 'model', play: { controls: '↑ gas, ↓ brake, ← → steer, Space handbrake', tap: 'steer' },
    hint: 'The dots show how close the front and back tires are to the most they can hold. Past the top of the curve a tire slips more and grips less, and the back comes round. Take grip away from the back, then try a tire that never lets go and feel what is missing.',
    params: [
      { k: 'tire', label: 'Tire', type: 'select', options: ['Peaks, then slides', 'Never lets go'], v: 'Peaks, then slides' },
      { k: 'rear', label: 'Grip at the back', min: 0.6, max: 1.3, step: 0.05, v: 0.95 },
      { k: 'grip', label: 'Road', min: 0.3, max: 1.2, step: 0.05, v: 0.9 },
    ],
    init: () => ({ t: 0, own: 0, smoke: [], last: null }),
    update(S, dt, P, I) {
      if (!S.car) { S.car = Cars.sim({ drive: 'rear', pull: 5200, power: 105000, bars: [0.5, 0.5], hertz: 1.9, turn: 1250, spare: 6 }); Object.assign(S.car, { x: 0, z: -22, u: 11 }); S.car.omega.fill(11 / 0.285); }
      const s = S.car; S.t += dt;
      Object.assign(s.p, { falls: P.tire !== 'Never lets go', grip: [P.grip, P.grip * P.rear] });
      S.own = touched(I) ? 6 : Math.max(0, S.own - dt);
      const slide = Math.atan2(s.v, Math.max(Math.abs(s.u), 2)), speed = s.speed();
      let gas, brake = 0, hand = 0, steer;
      // The front wheels follow the way the car moves, not the way it points: that is steering into a slide.
      // hang() adds what brings the slide to a wanted angle, and looks at how fast it changes so that it does not swing back.
      const rear = Math.max(s.slip[2], s.slip[3]), moving = s.u > 2 ? Math.atan2(s.v + s.r * 1.08, s.u) : 0;
      const change = s.u > 2 ? s.az / s.u - s.r : 0, hang = (to, most) => moving + clamp((slide - to) * 1.1 + change * 0.25, -most, most);
      const ease = (lean) => clamp((2.8 - rear) / 1.4, 0.05, 1) * clamp((lean + 0.2 - Math.abs(slide)) * 3, 0, 1);
      if (S.own) {
        const k = drive(I);
        // Keys are all or nothing, so the car helps: it steers into a slide and eases off the gas before the car turns round.
        const turn = k.right - k.left;
        gas = k.up ? ease(0.33) : 0; brake = k.down ? 1 : 0; hand = held(I, 'Space') ? 1 : 0;
        steer = speed < 4 ? turn * 0.45 : hang(-turn * 0.42, lerp(0.34, 0.20, smooth(4, 12, speed)));
      } else {
        // The demo drives circles by itself, a little faster each time, and throws the tail out with the handbrake now and then.
        const r = Math.hypot(s.x, s.z) || 1, out = Math.atan2(s.z, s.x) + Math.PI / 2, heading = Math.atan2(Math.sin(s.yaw + slide - out), Math.cos(s.yaw + slide - out)), lap = S.t % 11;
        const target = Math.sqrt(P.grip * 9.81 * 22) * (0.80 + 0.17 * smooth(0, 6.5, lap));
        hand = lap > 7 && lap < 7.25 ? 1 : 0;
        const far = lap > 7 && lap < 9.6, wide = clamp((r - 22) * 0.030, -0.10, 0.10);
        steer = far ? hang(-0.48, 0.23) : moving + 0.055 - heading * 0.42 + wide;
        gas = hand ? 0 : far ? ease(0.33) : clamp((target - speed) * 0.40 + 0.16, 0, 1) * clamp((1.5 - rear) / 0.6, 0, 1);
        if (r > 46 || (speed < 1.2 && S.t > 2)) S.lost = (S.lost || 0) + dt; else S.lost = 0;
        if (S.lost > 1.6) { Object.assign(s, { x: 0, z: -22, yaw: 0, u: 11, v: 0, r: 0 }); s.omega.fill(11 / 0.285); S.lost = 0; S.t = 0; S.last = null; }
      }
      S.steer = lerp(S.steer || 0, clamp(steer, -0.70, 0.70), 1 - Math.exp(-dt * 17));
      s.update(dt, { gas, brake, hand, steer: S.steer });
      S.hand = hand; S.gas = gas;
      const cos = Math.cos(s.yaw), sin = Math.sin(s.yaw), now = [0, 1, 2, 3].map((i) => { const a = i < 2 ? 1.22 : -1.22, b = (i % 2 ? 1 : -1) * 0.665; return [s.x + a * cos - b * sin, s.z + a * sin + b * cos]; });
      if (S.marks && S.last) {
        const c = S.marks; c.lineCap = 'butt';
        now.forEach((p, i) => { const over = smooth(1.05, 2.4, s.slip[i]) * Math.min(1, speed / 3); if (over < 0.05 || Math.hypot(p[0] - S.last[i][0], p[1] - S.last[i][1]) > 2) return; c.strokeStyle = `rgba(255,255,255,${over * 0.75})`; c.lineWidth = 1.9; c.beginPath(); c.moveTo((S.last[i][0] / AREA + 0.5) * SHEET, (S.last[i][1] / AREA + 0.5) * SHEET); c.lineTo((p[0] / AREA + 0.5) * SHEET, (p[1] / AREA + 0.5) * SHEET); c.stroke(); S.fresh = true; });
        S.fade = (S.fade || 0) + dt; if (S.fade > 0.5) { S.fade = 0; c.fillStyle = 'rgba(0,0,0,0.012)'; c.fillRect(0, 0, SHEET, SHEET); S.fresh = true; }
      }
      S.last = now;
      now.forEach((p, i) => { if (s.slip[i] > 1.7 && speed > 3 && Math.random() < dt * 26 * Math.min(1.6, s.slip[i] - 1.2)) S.smoke.push({ x: p[0], z: p[1], y: 0.1, life: 1, r: 0.22, dx: (Math.random() - 0.5) * 0.9, dz: (Math.random() - 0.5) * 0.9 }); });
      for (const q of S.smoke) { q.life -= dt * 0.75; q.r += dt * 1.25; q.y += dt * 0.55; q.x += q.dx * dt; q.z += q.dz * dt; }
      S.smoke = S.smoke.filter((q) => q.life > 0).slice(-90);
      const view = s.yaw + slide * 0.95; S.view = S.view == null ? view : S.view + Math.atan2(Math.sin(view - S.view), Math.cos(view - S.view)) * (1 - Math.exp(-dt * 3.2));
    },
    draw(ctx, S, P, W, H) {
      if (!Cars.ready()) return Cars.waiting(ctx, H);
      if (!S.stage) {
        const cv = document.createElement('canvas'); cv.width = cv.height = SHEET; S.marks = cv.getContext('2d'); S.marks.fillStyle = '#000'; S.marks.fillRect(0, 0, SHEET, SHEET);
        S.sheet = new T.CanvasTexture(cv); S.sheet.flipY = false; S.sheet.generateMipmaps = false; S.sheet.minFilter = T.LinearFilter;
        S.stage = Cars.stage({ fov: 38, ground: PAD, uniforms: { uMarks: { value: S.sheet } } }); S.body = Cars.make({ color: '#a81f1a' }); S.stage.scene.add(S.body.root);
      }
      const s = S.car, pose = s.pose(), a = (S.view ?? s.yaw) + 0.30;
      if (S.fresh) { S.sheet.needsUpdate = true; S.fresh = false; }
      S.body.pose({ ...pose, pitch: pose.pitch * 1.5, roll: pose.roll * 1.5 }); S.body.brakes(S.hand > 0);
      S.stage.look([s.x - Math.cos(a) * 7.6, 3.1, s.z - Math.sin(a) * 7.6], [s.x + Math.cos(a) * 1.6, 0.35, s.z + Math.sin(a) * 1.6]);
      S.stage.draw(ctx, 0, 0, W, H);
      for (const q of S.smoke) { const p = S.stage.spot([q.x, q.y + q.r * 0.6, q.z], 0, 0, W, H), e = S.stage.spot([q.x, q.y + q.r * 1.6, q.z], 0, 0, W, H); if (!p || !e) continue; const r = Math.max(2, Math.abs(p[1] - e[1])), g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, `rgba(214,200,206,${0.15 * q.life})`); g.addColorStop(1, 'rgba(214,200,206,0)'); ctx.fillStyle = g; ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
      // The curve that every tire follows, with the two axles on it.
      const x0 = W - 236, y0 = 16, w = 220, h = 132, gx = x0 + 16, gy = y0 + h - 24, X = (v) => gx + Math.min(v, 3) / 3 * (w - 34), Y = (v) => gy - v * 78;
      panel(ctx, x0, y0, w, h);
      ctx.fillStyle = C.line; ctx.fillRect(gx, gy, w - 32, 1);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k <= 60; k++) { const v = k / 20; ctx[k ? 'lineTo' : 'moveTo'](X(v), Y(Cars.curve(v, s.p.falls))); } ctx.stroke();
      const front = Math.max(s.slip[0], s.slip[1]), rear = Math.max(s.slip[2], s.slip[3]);
      [[front, C.info, 'front'], [rear, C.accent, 'back']].forEach(([v, color, name], i) => { const y = Y(Cars.curve(Math.min(v, 3), s.p.falls)); U.circle(ctx, X(v), y, 6, color); U.text(ctx, name, gx + i * 46, y0 + 18, color, 11.5); });
      U.text(ctx, 'grip', x0 + w - 10, y0 + 18, C.mute, 11, 'right'); U.text(ctx, 'how much the tire slips', x0 + w - 10, y0 + h - 8, C.mute, 11, 'right');
      const state = rear > 1.25 && rear > front ? ['The back slides', C.accent] : front > 1.25 ? ['The front slides wide', C.info] : ['Gripping', C.good];
      strip(ctx, H, 34); U.circle(ctx, 18, H - 17, 4, state[1]); U.text(ctx, state[0], 32, H - 12.5, C.ink, 13.5);
      U.text(ctx, `${Math.round(s.speed() * KMH)} km/h`, W - 18, H - 12.5, C.ink, 13.5, 'right');
    },
    dispose(S) { S.sheet?.dispose(); drop(S); },
  });

  // ================================================================ gears
  const RATIOS = [3.9, 2.15, 1.38, 1.0, 0.80], TORQUE = [[900, 58], [1500, 72], [2500, 86], [3200, 90], [4200, 87], [5200, 78], [6000, 64], [6500, 40]], RED = 6200, IDLE = 900;
  const torque = (rpm) => { if (rpm >= 6500) return 0; for (let i = 1; i < TORQUE.length; i++) if (rpm <= TORQUE[i][0]) { const [a, b] = [TORQUE[i - 1], TORQUE[i]]; return lerp(a[1], b[1], clamp((rpm - a[0]) / (b[0] - a[0]), 0, 1)); } return 0; };
  const turns = (v, gear, final) => (v / 0.285) * RATIOS[gear] * final * 60 / (2 * Math.PI);
  const pull = (v, gear, final) => { const rpm = turns(v, gear, final); return rpm > 6500 ? 0 : (torque(Math.max(rpm, 1500)) * RATIOS[gear] * final * 0.85) / 0.285; };
  const against = (v, hill) => 0.42 * v * v + 95 + 860 * 9.81 * Math.sin(Math.atan(hill / 100));
  define('car-drivetrain', {
    h: 420, fidelity: 'model', play: { controls: '↑ ↓ change gear, Space clutch', tap: 'Space' },
    hint: 'Each curve is one gear: the low ones pull hard and run out early, the high ones pull less and go on. The dashed line is what air and hill take away. Where the two meet, the car goes no faster. Add a hill, or leave the car in one gear.',
    params: [
      { k: 'box', label: 'Gearbox', type: 'select', options: ['Automatic', 'By hand', 'One gear only'], v: 'Automatic' },
      { k: 'final', label: 'Final drive', min: 3, max: 6, step: 0.1, v: 4.2 },
      { k: 'hill', label: 'Hill', min: 0, max: 20, step: 1, v: 0, unit: '%' },
    ],
    init: () => ({ v: 0, gear: 0, x: 0, rpm: IDLE, shift: 0, spin: 0, lean: 0, dl: 0, t: 0, end: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      const byHand = P.box === 'By hand';
      const go = (g) => { if (g !== S.gear && g >= 0 && g < 5) { S.gear = g; S.shift = 0.42; } };
      if (P.box === 'One gear only') S.gear = 2;
      else if (byHand && !I.auto) { if (I.pressed.has('ArrowUp') || I.pressed.has('KeyW')) go(S.gear + 1); if (I.pressed.has('ArrowDown') || I.pressed.has('KeyS')) go(S.gear - 1); } else if (!S.shift) {
        // Change up when the next gear would pull at least as hard, and down when the lower one pulls clearly more.
        if (S.gear < 4 && (turns(S.v, S.gear, P.final) > RED * 0.98 || pull(S.v, S.gear + 1, P.final) >= pull(S.v, S.gear, P.final))) go(S.gear + 1);
        else if (S.gear > 0 && turns(S.v, S.gear - 1, P.final) < RED * 0.86 && pull(S.v, S.gear - 1, P.final) > pull(S.v, S.gear, P.final) * 1.12) go(S.gear - 1);
      }
      S.shift = Math.max(0, S.shift - dt);
      const open = S.shift > 0.08 || held(I, 'Space'), f = open ? 0 : pull(S.v, S.gear, P.final), a = (Math.min(f, 5200) - against(S.v, P.hill) * (S.v > 0.05 || f > 0 ? 1 : 0)) / 860;
      S.v = Math.max(0, S.v + a * dt); S.x += S.v * dt; S.spin += (S.v / 0.285) * dt; S.force = f;
      const want = open ? (held(I, 'Space') ? 6300 : 2600) : Math.max(turns(S.v, S.gear, P.final), 1500);
      S.rpm += (want - S.rpm) * (1 - Math.exp(-dt * 11));
      S.dl += ((-a * 0.0105 - S.lean) * 90 - S.dl * 7) * dt; S.lean += S.dl * dt;
      // Once the car is as fast as it gets, it starts again.
      S.end = Math.abs(a) < 0.05 && S.t > 4 ? S.end + dt : 0;
      if (S.end > 3.5 && I.auto) Object.assign(S, { v: 0, gear: 0, end: 0, t: 0, rpm: IDLE });
    },
    draw(ctx, S, P, W, H) {
      if (!Cars.ready()) return Cars.waiting(ctx, H);
      if (!S.stage) { S.stage = Cars.stage({ fov: 26, ground: STREET }); S.body = Cars.make({ color: '#c9c6bd' }); S.stage.scene.add(S.body.root); }
      const chart = 176, tall = H - chart, tilt = Math.atan(P.hill / 100);
      S.body.pose({ x: S.x, pitch: S.lean * 1.6, spin: [S.spin, S.spin, S.spin, S.spin] });
      const cam = S.stage.camera; S.stage.look([S.x + 5.0, 1.15, 7.2], [S.x + 0.1, 0.55, 0]); cam.rotateZ(-tilt); cam.updateMatrixWorld();
      S.stage.draw(ctx, 0, 0, W, tall + 2);
      strip(ctx, H, chart);
      const x0 = 24, x1 = W - 190, base = H - 24, top = H - chart + 18, X = (v) => lerp(x0, x1, v / 50), Y = (f) => base - (f / 6200) * (base - top);
      ctx.fillStyle = C.line; ctx.fillRect(x0, base, x1 - x0, 1);
      for (let k = 0; k <= 160; k += 40) U.text(ctx, String(k), X(k / KMH), base + 15, C.mute, 10.5, 'center');
      U.text(ctx, 'km/h', x1, base + 15, C.mute, 10.5, 'right');
      RATIOS.forEach((_, g) => {
        const on = g === S.gear; ctx.strokeStyle = on ? C.accent : C.line; ctx.lineWidth = on ? 3 : 1.5; ctx.beginPath(); let begun = false, last = 0;
        for (let v = 0; v <= 50; v += 0.4) { const f = pull(v, g, P.final); if (!f) break; const q = Math.min(f, 6200); ctx[begun ? 'lineTo' : 'moveTo'](X(v), Y(q)); begun = true; last = v; } ctx.stroke();
        if (X(last) < x1 + 4) U.text(ctx, String(g + 1), X(last * 0.62), Y(pull(last * 0.62, g, P.final)) - 7, on ? C.accent : C.mute, 12, 'center');
      });
      ctx.strokeStyle = C.info; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); for (let v = 0; v <= 50; v += 1) ctx[v ? 'lineTo' : 'moveTo'](X(v), Y(Math.min(6200, against(v, P.hill)))); ctx.stroke(); ctx.setLineDash([]);
      U.text(ctx, 'air and hill', x1 - 4, Y(Math.min(6000, against(50, P.hill))) - 8, C.info, 11, 'right'); U.text(ctx, 'pull at the wheels', x0 + 2, top - 4, C.mute, 11);
      U.circle(ctx, X(S.v), Y(Math.min(6200, S.force || 0)), 6, C.ink);
      // rev counter
      const cx = W - 92, cy = H - 78, r = 62, A = (rpm) => Math.PI * (0.80 + 1.40 * clamp(rpm / 7000, 0, 1));
      ctx.lineWidth = 5; ctx.strokeStyle = C.line; ctx.beginPath(); ctx.arc(cx, cy, r, A(0), A(RED)); ctx.stroke(); ctx.strokeStyle = C.accent; ctx.beginPath(); ctx.arc(cx, cy, r, A(RED), A(7000)); ctx.stroke();
      for (let k = 0; k <= 7; k++) { const a = A(k * 1000); U.text(ctx, String(k), cx + Math.cos(a) * (r - 13), cy + Math.sin(a) * (r - 13) + 4, C.mute, 10.5, 'center'); }
      const a = A(S.rpm); ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20)); ctx.stroke(); U.circle(ctx, cx, cy, 5, C.ink);
      U.text(ctx, S.shift ? '–' : String(S.gear + 1), cx, cy + 38, C.accent, 26, 'center'); U.text(ctx, `${Math.round(S.v * KMH)} km/h`, cx, cy + 62, C.ink, 14, 'center');
      if (S.v < 0.3 && S.t > 1.5) U.tag(ctx, X(4), Y(against(0, P.hill)) - 14, 'too steep for this gear', C.bad, 'left');
    },
    dispose: drop,
  });

  // ================================================================ traffic
  // The Intelligent Driver Model (Treiber, Hennecke and Helbing, 2000) on the ring of Sugiyama's experiment: 230 m, 22 cars.
  const ROUND = 230, R = ROUND / (2 * Math.PI), LENGTH = 3.7, COLORS = ['#a81f1a', '#0f5f6b', '#d08c14', '#c9c6bd', '#3b4c7a', '#5d7a3a', '#8a8f94'];
  const RING = `
    float band(float v, float a, float b) { float e = max(fwidth(v), 0.002); return smoothstep(a - e, a + e, v) * smoothstep(b + e, b - e, v); }
    vec3 road(vec2 p, vec3 c) {
      float r = length(p), on = band(r, ${(R - 2.4).toFixed(2)}, ${(R + 2.4).toFixed(2)});
      float mown = step(0.5, fract(r / 5.0)); vec3 grass = vec3(0.062, 0.098, 0.034) * (0.62 + 0.18 * mown + 0.75 * noise2(p * 0.35) * noise2(p * 6.0 + 3.0));
      float path = band(abs(p.x), -0.01, 0.9) + band(abs(p.y), -0.01, 0.9) + band(r, 7.0, 8.8); grass = mix(grass, vec3(0.17, 0.13, 0.095), clamp(path, 0.0, 1.0) * step(r, 32.0));
      float line = band(r, ${(R - 2.12).toFixed(2)}, ${(R - 1.98).toFixed(2)}) + band(r, ${(R + 1.98).toFixed(2)}, ${(R + 2.12).toFixed(2)});
      return mix(mix(grass, c, on), vec3(0.42, 0.40, 0.36), clamp(line, 0.0, 1.0) * 0.8);
    }`;
  define('traffic-following', {
    h: 440, fidelity: 'model', play: { controls: 'Space or tap: one driver brakes', tap: 'Space' },
    hint: 'Every driver follows the same simple rule. One of them brakes for a moment, and a jam forms that nobody caused on purpose. In the strip, time runs to the right and red marks the cars that stand still. Take cars away, or let them keep a longer gap, and look for the point where the jam dies out.',
    params: [
      { k: 'cars', label: 'Cars on the ring', min: 8, max: 28, step: 1, v: 22 },
      { k: 'gap', label: 'Time gap they keep', min: 0.6, max: 2.2, step: 0.1, v: 0.8, unit: ' s' },
      { k: 'quick', label: 'How hard they speed up', min: 0.3, max: 3, step: 0.1, v: 0.5, unit: ' m/s²' },
    ],
    init(P) { const n = Math.round(P.cars); return { n, t: 0, s: Array.from({ length: n }, (_, i) => (i * ROUND) / n), v: Array(n).fill(3.6), a: Array(n).fill(0), film: [], tick: 0, seed: U.rng(4) }; },
    update(S, dt, P, I) {
      const n = Math.round(P.cars);
      if (n !== S.n) Object.assign(S, this.init(P), { stage: S.stage, fleet: S.fleet });
      S.t += dt;
      if (I.pressed.has('Space') || I.mouse.clicked) S.hit = 1.1;
      // Left alone, one driver touches the brake after a few seconds, and never again.
      if (I.auto && !S.done && S.t > 4) { S.hit = 0.7; S.done = true; }
      S.hit = Math.max(0, (S.hit || 0) - dt);
      const top = 50 / KMH, rest = 2, soft = 1.6, steps = 6, h = dt * 3 / steps;   // shown at three times the speed
      for (let k = 0; k < steps; k++) {
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n, gap = Math.max(0.3, ((S.s[j] - S.s[i] + ROUND) % ROUND || ROUND) - LENGTH), v = S.v[i], want = rest + Math.max(0, v * P.gap + (v * (v - S.v[j])) / (2 * Math.sqrt(P.quick * soft)));
          S.a[i] = P.quick * (1 - (v / top) ** 4 - (want / gap) ** 2) + (S.seed() - 0.5) * 0.45;
        }
        if (S.hit) S.a[0] = -4;
        for (let i = 0; i < n; i++) { const v = Math.max(0, S.v[i] + clamp(S.a[i], -8, 5) * h); S.s[i] += ((S.v[i] + v) / 2) * h; S.v[i] = v; }
      }
      S.tick += dt; if (S.tick > 0.12) { S.tick = 0; S.film.push(S.s.map((s, i) => [s % ROUND, S.v[i]])); if (S.film.length > 150) S.film.shift(); }
    },
    draw(ctx, S, P, W, H) {
      if (!Cars.ready()) return Cars.waiting(ctx, H);
      if (!S.stage) {
        S.stage = Cars.stage({ fov: 33, ground: RING }); S.fleet = [];
        const parts = Object.keys(Cars.geometry).filter((k) => k.startsWith('far.'));
        for (const name of parts) {
          const kind = name.slice(4), mesh = new T.InstancedMesh(Cars.geometry[name], Cars.surface(kind, kind === 'paint' ? '#ffffff' : undefined), 28); mesh.frustumCulled = false; if (kind === 'glass') mesh.renderOrder = 5;
          if (kind === 'paint') for (let i = 0; i < 28; i++) mesh.setColorAt(i, new T.Color(COLORS[(i * 5) % 7]));
          S.stage.scene.add(mesh); S.fleet.push(mesh);
          if (['paint', 'glass', 'tire', 'under'].includes(kind)) { const cast = new T.InstancedMesh(Cars.geometry[name], Cars.shadowMaterial, 28); cast.frustumCulled = false; cast.renderOrder = 2; S.stage.scene.add(cast); S.fleet.push(cast); }
        }
      }
      if (!S.trees) {
        S.trees = true; const crown = new T.SphereGeometry(1, 18, 12), trunk = new T.CylinderGeometry(0.12, 0.18, 1.6, 7), r = U.rng(9), spots = [];
        while (spots.length < 46) { const far = spots.length > 25, a = r() * 6.283, d = far ? 43 + r() * 26 : 10.5 + r() * 19, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) > 2.8 && Math.abs(z) > 2.8 && spots.every((s) => Math.hypot(s[0] - x, s[1] - z) > 4)) spots.push([x, z, 1.5 + r() * 1.3]); }
        const p = crown.attributes.position, light = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i), k = 1 + 0.16 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 6 + v.y * 4); p.setXYZ(i, v.x * k, v.y * k * 1.1, v.z * k); light[i] = 0.55 + 0.45 * (v.y * 0.5 + 0.5); }
        crown.computeVertexNormals(); crown.setAttribute('light', new T.BufferAttribute(light, 1)); trunk.setAttribute('light', new T.BufferAttribute(new Float32Array(trunk.attributes.position.count).fill(0.8), 1));
        const m = new T.Matrix4(); for (const [shape, color, up, wide] of [[crown, '#33521f', 2.5, 1], [trunk, '#4a3526', 0.8, 0]]) for (const material of [Cars.surface('cabin', color), Cars.shadowMaterial]) {
          const mesh = new T.InstancedMesh(shape, material, spots.length); mesh.frustumCulled = false; if (material === Cars.shadowMaterial) mesh.renderOrder = 2;
          spots.forEach(([x, z, s], i) => mesh.setMatrixAt(i, m.makeScale(wide ? s : 1, wide ? s : 1, wide ? s : 1).setPosition(x, wide ? up + s * 0.4 : up, z))); S.stage.scene.add(mesh);
        }
      }
      const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1);
      const spot = (s) => { const a = (s / ROUND) * Math.PI * 2; return [Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2]; };
      for (const mesh of S.fleet) { mesh.count = S.n; for (let i = 0; i < S.n; i++) { const [x, z, a] = spot(S.s[i]); m.compose(new T.Vector3(x, 0, z), q.setFromAxisAngle(up, -a), one); mesh.setMatrixAt(i, m); } mesh.instanceMatrix.needsUpdate = true; }
      const turn = 0.9 + S.t * 0.02;
      S.stage.look([Math.cos(turn) * 80, 47, Math.sin(turn) * 80], [Math.cos(turn) * 5.5, 0, Math.sin(turn) * 5.5]);
      const chart = 126; S.stage.draw(ctx, 0, 0, W, H - chart);
      for (let i = 0; i < S.n; i++) { const [x, z] = spot(S.s[i]); if (S.a[i] < -0.5 || S.v[i] < 0.6) { const p = S.stage.spot([x, 2.5, z], 0, 0, W, H - chart); if (p) U.circle(ctx, p[0], p[1], 3.2, C.accent); } if (i === 0) { const p = S.stage.spot([x, 3.6, z], 0, 0, W, H - chart); if (p) U.tag(ctx, p[0], p[1] - 4, S.hit ? 'brakes' : 'tap: brakes', S.hit ? C.accent : C.ink); } }
      strip(ctx, H, chart);
      // Every line is one car through time. Where lines run flat, that car stands; the flat places wander backward.
      const x0 = 20, x1 = W - 150, y0 = H - 12, y1 = H - chart + 26;
      S.film.forEach((row, k) => { const x = lerp(x1, x0, (S.film.length - 1 - k) / 150); for (const [s, v] of row) { ctx.fillStyle = v < 1.2 ? C.accent : v < 3 ? C.yellow : C.good; ctx.globalAlpha = v < 1.2 ? 1 : 0.75; ctx.fillRect(x, lerp(y0, y1, s / ROUND), 3, 2); } }); ctx.globalAlpha = 1;
      U.text(ctx, 'place on the ring', x0, H - chart + 17, C.mute, 11); U.text(ctx, 'time', x1, H - chart + 17, C.mute, 11, 'right');
      const mean = S.v.reduce((a, b) => a + b, 0) / S.n, slow = S.v.filter((v) => v < 1.2).length;
      U.text(ctx, `${Math.round(mean * KMH)} km/h`, W - 20, H - 74, C.ink, 20, 'right'); U.text(ctx, 'average speed', W - 20, H - 56, C.mute, 11, 'right');
      U.text(ctx, slow ? `${slow} standing` : 'nobody stands', W - 20, H - 26, slow ? C.accent : C.good, 14, 'right');
    },
    dispose: drop,
  });
})();
