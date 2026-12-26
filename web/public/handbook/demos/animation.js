// Pose, deform, then measure in world space.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U, pi = Math.PI, tau = 2 * pi;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });
  const toggle = (k, label, v = true) => ({ k, label, type: 'bool', v });
  const choose = (k, label, options) => ({ k, label, type: 'select', options, v: options[0], reset: true });
  const tone = good => good ? C.good : C.bad;
  const mod = (x, period) => x - Math.floor(x / period) * period;
  const smooth = u => u * u * (3 - 2 * u);
  const decay = (dt, half) => 1 - 2 ** (-dt / half);
  const point = (x, y) => ({ x, y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function box(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function link(c, a, b, size, color) {
    const n = Math.ceil(dist(a, b) / 2) || 1;
    for (let j = 0; j <= n; j++) box(c, lerp(a.x, b.x, j / n) - size / 2, lerp(a.y, b.y, j / n) - size / 2, size, size, color);
  }
  // Equal-length links. Project an unreachable goal onto the reach circle
  // before finding the knee on the perpendicular bisector.
  function leg(hip, goal, length) {
    const d = dist(hip, goal) || 0.001, x = (goal.x - hip.x) / d, y = (goal.y - hip.y) / d;
    const half = Math.min(d / 2, length), bend = Math.sqrt(length * length - half * half);
    return { knee: point(hip.x + x * half + y * bend, hip.y + y * half - x * bend),
      foot: point(hip.x + x * half * 2, hip.y + y * half * 2) };
  }

  // A one-second cycle. The sole moves back at constant speed through
  // stance, then swings to the next print. All distances are in clip pixels.
  const stride = 112;
  function walk(t, scale = 1) {
    return [0, 0.5].map(offset => {
      const u = mod(t + offset, 1), planted = u < 0.5, v = planted ? 2 * u : 2 * u - 1;
      return { planted, age: u, x: stride * scale * (0.25 + (planted ? -v : smooth(v) - 1) / 2),
        lift: planted ? 0 : Math.sin(pi * v) * 15 * scale };
    });
  }
  function robot(c, hip, legs, phase, color, armOffset = 0, face = 1) {
    const shade = U.mix(color, C.bg, 0.43);
    function arm(side) {
      const a = side * 0.69 * Math.cos(phase * tau) + armOffset;
      const joint = point(hip.x, hip.y - 13), elbow = point(hip.x + 16 * Math.sin(a), joint.y + 15 * Math.cos(a));
      const hand = point(elbow.x + 14 * Math.sin(a + face * 0.82), elbow.y + 14 * Math.cos(a + face * 0.82));
      link(c, joint, elbow, 9, side < 0 ? shade : C.line);
      link(c, elbow, hand, 8, side < 0 ? shade : color);
      box(c, hand.x - 5, hand.y - 5, 10, 10, side < 0 ? C.mute : C.ink);
    }
    arm(-1);
    legs.forEach(({ knee, foot, slope }, j) => {
      link(c, hip, knee, 10, j ? color : shade);
      link(c, knee, foot, 8, j ? C.mute : C.line);
      box(c, knee.x - 4, knee.y - 4, 8, 8, j ? C.ink : shade);
      c.save(); c.translate(Math.round(foot.x), Math.round(foot.y)); c.rotate(slope || 0); c.scale(face, 1);
      box(c, -6, -4, 16, 8, j ? color : shade);
      box(c, -6, 3, 17, 3, C.ink); c.restore();
    });
    U.hero(c, hip.x, hip.y + 1, { h: 60, legs: false, color, face, lean: 0.05 * face });
    arm(1);
  }
  function track(c, w, h, camera, floor, theme) {
    U.world(c, 0, 28, w, h - 28, { theme, line: floor - 28, camera, ground: true });
    for (let x = -mod(camera, 32); x < w; x += 32) {
      box(c, x, floor + 7, 2, 7, C.mute);
      box(c, x - 3, floor, 8, 4, C.ink);
    }
  }
  // Track a contact in ground coordinates, including the previous step so
  // the full skid is still visible when a new foot takes the weight.
  function prints(c, x, floor, speed, foot, scale) {
    const color = tone(Math.abs(speed - stride * scale) < 0.01);
    for (let k = 0; k < 4; k++) {
      const anchor = x + stride * scale / 4 - speed * (foot.age + k / 2);
      const now = k ? anchor + (speed - stride * scale) / 2 : x + foot.x;
      c.globalAlpha = 1 - k / 4;
      for (let j = 1; j <= 9; j++) box(c, lerp(anchor, now, j / 9) - 2, floor + 12, 4, 4, color);
      box(c, anchor - 2, floor - 2, 4, 20, C.ink);
      box(c, now - 6, floor + 2, 12, 6, color);
      if (!k) box(c, now - 2, floor + 6, 4, 9, color);
    }
    c.globalAlpha = 1;
  }
  function walker(c, x, floor, t, speed, color, scale = 1, copy = false, rest = false) {
    const feet = walk(t, scale), bob = 3 * Math.cos(t * 2 * tau);
    const hip = point(x, floor - 6 - (34 - bob) * (copy ? 1 : scale));
    const legs = feet.map(f => {
      const y = copy ? hip.y + (34 - bob) * scale : floor - 6;
      return leg(hip, point(x + f.x, y - f.lift), 24 * scale);
    });
    U.shadow(c, x, floor, 0, 46);
    prints(c, x, floor, speed, feet.find(f => f.planted), scale);
    robot(c, hip, legs, t, color, copy && rest ? -1.06 : 0);
  }

  function lunge(c, s, H) {
    const u = clamp((s.t % 2.5 - 0.28) / 1.15, 0, 1), start = 82, reach = 330;
    const ends = [start + reach, start + reach * clamp((s.target - start) / reach, 0.5, 1.5)];
    U.lanes(c, H, ends.map((end, i) => ({
      label: i ? 'warped root motion' : 'authored lunge', good: !!i,
      verdict: 'landing error ' + Math.round(Math.abs(s.target - end)) + ' px', verdictGood: Math.abs(s.target - end) < 1,
      caption: i ? 'scale the travel during the lunge to put the last step on the flag' : 'the clip always covers the same distance',
    })), (ctx, w, h, i) => {
      const floor = 150, end = ends[i], color = tone(i);
      U.world(ctx, 0, 28, w, h - 28, { theme: 'dawn', line: 122 });
      U.pit(ctx, 0, floor, w, h - floor);
      U.platform(ctx, 0, floor, 136, 40); U.platform(ctx, s.target - 38, floor, 76, 40);
      U.prop(ctx, 'flag', s.target + 16, floor, 46, { color: C.yellow });
      for (let k = 0; k <= 32; k++) {
        const v = k / 32;
        box(ctx, lerp(start, end, smooth(v)) - 2, floor - 5 - 60 * Math.sin(pi * v), 4, 4, color);
      }
      const x = lerp(start, end, smooth(u));
      U.hero(ctx, x, floor - 60 * Math.sin(pi * u), { h: 50, air: u > 0 && u < 1, lean: 0.25 * Math.sin(pi * u), color });
      box(ctx, end - 9, floor, 18, 5, color);
      if (Math.abs(end - s.target) > 1) U.arrow(ctx, end, floor + 13, s.target, floor + 13, C.bad, 3);
    });
  }
  define('root-motion', {
    h: 380, fidelity: 'live-sim', tip: 'In Lunge, drag the flag along the ledge',
    hint: 'The walk travels 112 pixels per cycle. Match that speed and the dotted skids disappear. Switch to Lunge to warp a single move to a target.',
    params: [choose('mode', 'Clip', ['Walk', 'Lunge']), range('speed', 'Code speed', 40, 208, 184, 4, ' px/s')],
    visible: (p, P) => p.k !== 'speed' || P.mode === 'Walk',
    init: () => ({ t: 0, target: 544, code: 0, root: 0 }),
    update(s, dt, P, I) {
      const prev = s.t % 1;
      s.t += dt;
      s.code += dt * P.speed;
      const next = s.t % 1;
      s.root += stride * (next - prev + (next < prev ? 1 : 0));
      if (P.mode === 'Lunge' && (I.mouse.down || I.mouse.clicked)) s.target = clamp(I.mouse.x, 247, 577);
    },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      if (P.mode === 'Lunge') return lunge(c, s, H);
      U.lanes(c, H, [P.speed, stride].map((speed, i) => ({
        label: i ? 'root motion · clip drives travel' : 'in place · code drives travel', good: !!i,
        verdict: 'slide per step ' + Math.abs(speed - stride) / 2 + ' px', verdictGood: speed === stride,
        caption: i ? 'the clip moves the body exactly as far as the foot moves back' : 'white ticks mark first contact and dots record the skid',
      })), (ctx, w, h, i) => {
        const camera = i ? s.root : s.code;
        track(ctx, w, h, camera, 146, 'dawn');
        for (let x = 420 - mod(camera, 480); x < w; x += 480) U.prop(ctx, 'flag', x, 146, 48);
        walker(ctx, 310, 146, s.t, i ? stride : P.speed, tone(i));
      });
    },
  });

  define('retargeting', {
    tip: 'Drag to scrub both strides at the same phase',
    h: 392, fidelity: 'live-sim',
    hint: 'The blue walker is the source. Watch the white soles and the swing of the near arm. At 100% leg length the stride matches, but the rest poses can still disagree.',
    params: [range('ratio', 'Target hip height', 45, 115, 55, 5, '%'), toggle('rest', 'A-pose target')],
    init: () => ({ t: 0 }),
    update(s, dt, P, I) { s.t = I.mouse.down ? clamp(I.mouse.x / 640, 0, 1) * 2 : s.t + dt; },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      const scale = P.ratio / 100;
      U.lanes(c, H, [stride, stride * scale].map((speed, i) => ({
        label: i ? 'match rest pose · scale hips + foot IK' : 'copy pose and travel', good: !!i,
        verdict: 'slide per step ' + (Math.abs(speed - stride * scale) / 2).toFixed(1) + ' px', verdictGood: speed === stride * scale,
        caption: i ? 'scale the root path by hip height and plant each sole on its contact' : 'shorter legs sweep back less for the same joint rotations',
      })), (ctx, w, h, i) => {
        for (let j = 0; j < 2; j++) {
          const speed = stride * (j && i ? scale : 1);
          ctx.save(); ctx.translate(j * 320, 0); ctx.beginPath(); ctx.rect(0, 0, 320, h); ctx.clip();
          track(ctx, 320, h, speed * s.t, 154, 'night');
          if (!j) walker(ctx, 160, 154, s.t, speed, C.info);
          else walker(ctx, 160, 154, s.t, speed, tone(i), scale, !i, P.rest);
          ctx.restore();
        }
        box(ctx, 319, 28, 2, h - 28, C.bg);
      });
    },
  });

  // Bone 0 is the identity. Bone 1 bends about the elbow, then twists
  // about its local axis. Undo its bind translation before rotating.
  function armMesh(twist, bend, dual) {
    const q = U.q.mul(U.q.axis([0, 0, 1], -bend), U.q.axis([1, 0, 0], twist));
    const pivot = [100, 0, 0], moved = U.q.rot(q, pivot);
    const t = pivot.map((x, j) => x - moved[j]);
    const d = U.q.mul([...t, 0], q).map(x => x / 2);
    const rings = [];
    let radius = Infinity;
    for (let x = 0; x <= 200; x += 10) {
      const weight = smooth(clamp((x - 30) / 140, 0, 1));
      const w = q[3] < 0 ? -weight : weight;
      const real = q.map((v, j) => v * w + (j === 3 ? 1 - weight : 0));
      const length = Math.hypot(...real), unit = real.map(v => v / length);
      // 2 * vector part of dual * conjugate(real), after normalization.
      const delta = U.q.mul(d.map(v => v * w / length), [-unit[0], -unit[1], -unit[2], unit[3]]);
      function skin(v) {
        if (dual) return U.q.rot(unit, v).map((a, j) => a + 2 * delta[j]);
        return U.q.rot(q, v).map((a, j) => lerp(v[j], a + t[j], weight));
      }
      const center = skin([x, 0, 0]), ring = [];
      for (let k = 0; k < 16; k++) {
        const a = tau * k / 16, v = skin([x, 32 * Math.cos(a), 32 * Math.sin(a)]);
        ring.push(v);
        radius = Math.min(radius, Math.hypot(...v.map((n, j) => n - center[j])));
      }
      rings.push({ ring, weight, center });
    }
    return { rings, radius };
  }
  function sleeve(ctx, mesh, twist, bend, weights, color) {
    const { rings } = mesh, faces = [];
    for (let j = 1; j < rings.length; j++) {
      const { ring, weight, center } = rings[j], prev = rings[j - 1].ring;
      const base = weights ? U.mix(C.blue, C.pink, weight) : color;
      for (let k = 0; k < 16; k++) {
        const n = (k + 1) % 16, vs = [prev[k], prev[n], ring[n], ring[k]];
        const height = (ring[k][1] + ring[n][1]) / 2 - center[1];
        const paint = !weights && (k === 5 || k === 13) ? C.ink : base;
        const fill = U.mix(paint, height < -16 ? C.ink : C.bg, height < -16 ? 0.24 : height > 15 ? 0.44 : j % 2 ? 0.12 : 0);
        faces.push({ vs, z: vs.reduce((a, v) => a + v[2], 0), fill });
      }
    }
    ctx.save(); ctx.translate(19, 61 + 28 * Math.sin(bend)); ctx.scale(0.5, 0.5);
    for (const { vs, fill } of faces.sort((a, b) => a.z - b.z)) {
      ctx.fillStyle = ctx.strokeStyle = fill;
      ctx.beginPath();
      for (const v of vs) ctx.lineTo(v[0], v[1]);
      ctx.closePath(); ctx.lineWidth = 1.6; ctx.stroke(); ctx.fill();
    }
    if (weights) for (const { ring, weight } of rings) for (const [x, y, z] of ring) if (z >= 0) {
      box(ctx, x - 2, y - 2, 4, 4, weight < 0.5 ? C.info : C.pink);
    }
    // Rigid socket and gauntlet.
    box(ctx, -26, -37, 32, 74, C.mute); box(ctx, -22, -42, 22, 78, C.ink);
    box(ctx, -20, -18, 18, 36, C.line); box(ctx, -16, -12, 10, 24, color);
    ctx.translate(...rings.at(-1).center.slice(0, 2)); ctx.rotate(-bend);
    box(ctx, -8, -37, 19, 74, C.line); box(ctx, -4, -38, 11, 70, C.mute);
    box(ctx, 10, -26, 42, 55, C.mute); box(ctx, 10, -30, 39, 50, C.ink);
    for (let y = -30; y < 29; y += 15) {
      box(ctx, 41, y, 19, 13, C.mute); box(ctx, 41, y, 16, 9, C.ink);
    }
    box(ctx, 14, -10 - 29 * Math.cos(twist), 23, 20, C.line);
    box(ctx, 14, -10 - 29 * Math.cos(twist), 21, 15, color);
    ctx.restore();
  }
  define('skeletal-skinning', {
    tip: 'Drag across the sleeve to twist it',
    h: 308, fidelity: 'live-sim',
    modelNote: 'Evaluates real linear blend skinning versus dual-quaternion skinning on a 3D cylindrical sleeve mesh on the CPU and measures the live minimum ring radius.',
    hint: 'Follow the white seam as the glove turns. Blue and pink weights belong to the socket and glove. Stop the cycle to set an exact angle.',
    params: [range('twist', 'Twist', 0, 180, 180, 5, '°'), range('bend', 'Elbow bend', 0, 50, 16, 1, '°'),
      toggle('cycle', 'Cycle twist'), toggle('weights', 'Show weights', false)],
    init() {
      const buffer = document.createElement('canvas');
      buffer.width = 160; buffer.height = 126;
      return { t: 0, buffer };
    },
    update(s, dt, P, I) { s.t += dt; s.angle = I.mouse.down ? clamp(I.mouse.x / 640, 0, 1) * 180 : null; },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      const cycle = P.cycle ? clamp(0.75 + 0.75 * Math.sin(s.t * 1.8), 0, 1) : 1;
      const angle = s.angle ?? P.twist * cycle, twist = angle * pi / 180, bend = P.bend * pi / 180;
      const meshes = [false, true].map(dual => armMesh(twist, bend, dual));
      U.pair(c, H, meshes.map(({ radius }, i) => ({
        label: i ? 'dual quaternion' : 'linear blend', good: !!i,
        verdict: Math.round(angle) + '° twist · min radius ' + radius.toFixed(1) + ' / 32 px',
        caption: i ? 'blending rigid transforms preserves the radius of every ring' : 'opposite rotations pull the middle vertices into the axis',
      })), (ctx, w, top, base, i) => {
        U.world(ctx, 0, top, w, base - top, { theme: 'lab', line: base - top });
        const b = s.buffer.getContext('2d');
        b.clearRect(0, 0, 160, 126);
        sleeve(b, meshes[i], twist, bend, P.weights, tone(i));
        U.blit(ctx, s.buffer, 0, top, 320, 252);
        const y = top + 122 + 56 * Math.sin(bend);
        for (const sign of [-1, 1]) {
          const r = meshes[i].radius;
          box(ctx, 132, y + sign * (r + 6), 12, 3, C.ink);
          box(ctx, 137, y + sign * (r + 6), 2, sign * (59 - r), C.mute);
        }
      });
    },
  });

  // Critical damping with zero-velocity step response (1 + wt) exp(-wt).
  function spring(state, goal, dt, half) {
    const w = 1.678347 / half, x = state.x - goal, v = state.v + w * x, e = Math.exp(-w * dt);
    state.x = goal + (x + dt * v) * e;
    state.v = (state.v - w * dt * v) * e;
  }
  function heightAt(x, rise) {
    const d = mod(x, 448);
    return 174 - rise * (d < 224 ? Math.floor(d / 56) : 3 * (448 - d) / 224);
  }
  function course(s, P, ik) {
    const feet = walk(s.t), x = s.t * stride, baseline = 174 - 1.5 * P.rise;
    const hip = point(306, baseline - 40 + 3 * Math.cos(2 * tau * s.t));
    if (ik) hip.y += s.pelvis.x;
    const targets = feet.map(f => {
      // A vertical ray against a height field has exactly one hit.
      const hit = heightAt(x + f.x, P.rise);
      const slope = mod(x + f.x, 448) < 224 ? 0 : Math.atan(3 * P.rise / 224);
      const goal = point(hip.x + f.x, (ik ? hit : baseline) - 6 - f.lift);
      if (ik) hip.y = Math.max(hip.y, goal.y - Math.sqrt(47 ** 2 - f.x ** 2));
      return { goal, hit, slope: ik ? slope : 0, planted: f.planted };
    });
    const legs = targets.map(target => ({ ...target, ...leg(hip, target.goal, 24) }));
    const contact = legs.find(l => l.planted);
    return { hip, legs, error: contact.foot.y + 6 - contact.hit };
  }
  define('procedural-animation', {
    tip: 'Drag across the course to inspect a footfall',
    h: 440, fidelity: 'live-sim',
    hint: 'White ticks mark the ground hits. Follow the planted foot over each edge. The tail uses the same damped response as the pelvis, with a longer half-life.',
    params: [range('rise', 'Step height', 0, 18, 14, 1, ' px'), toggle('rays', 'Show rays'), toggle('tail', 'Show tail'),
      range('half', 'Tail half-life', 0.04, 0.4, 0.18, 0.02, ' s')],
    init: () => ({ t: 0, pelvis: { x: 0, v: 0 }, tail: { x: 0, v: 0 } }),
    update(s, dt, P, I) {
      s.t = I.mouse.down ? clamp(I.mouse.x / 640, 0, 1) * 448 / stride : s.t + dt;
      const offsets = walk(s.t).map(f => heightAt(s.t * stride + f.x, P.rise) - 174 + 1.5 * P.rise);
      spring(s.pelvis, Math.max(...offsets), dt, 0.09);
      spring(s.tail, course(s, P, true).hip.y - 133, dt, P.half);
    },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      const poses = [false, true].map(ik => course(s, P, ik)), camera = s.t * stride - 306;
      U.lanes(c, H, poses.map(({ error }, i) => ({
        label: i ? 'ray hits + pelvis + two-bone IK' : 'flat walk clip', good: !!i,
        verdict: Math.abs(error) < 0.5 ? 'contact error 0 px' : (error > 0 ? 'sunk ' : 'floating ') + Math.round(Math.abs(error)) + ' px',
        verdictGood: Math.abs(error) < 0.5,
        caption: i ? 'move the hips within reach, then bend the knees to meet the ground' : 'the clip assumes the same ground height under both feet',
      })), (ctx, w, h, i) => {
        const { hip, legs, error } = poses[i];
        U.world(ctx, 0, 28, w, h - 28, { theme: 'city', camera, line: 148 });
        for (let x = -mod(camera, 448); x < w; x += 448) {
          for (let j = 0; j < 4; j++) {
            const y = 174 - j * P.rise;
            U.platform(ctx, Math.floor(x) + j * 56, y, 56, h - y);
          }
          for (let j = 224; j < 448; j += 4) {
            const y = Math.round(heightAt(j, P.rise));
            box(ctx, x + j, y, 4, h - y, U.themes.city.ground[2]);
            box(ctx, x + j, y, 4, 4, U.themes.city.ground[0]);
          }
        }
        if (P.tail) {
          let p = hip;
          for (let k = 1; k <= 7; k++) {
            const t = k / 7, q = point(hip.x - 68 * t, hip.y + 14 * Math.sin(t * pi) - 14 * t + (i ? (s.tail.x + 133 - hip.y) * t : 0));
            link(ctx, p, q, 10 - k, k === 7 ? C.ink : C.accent); p = q;
          }
        }
        for (const { foot, hit, planted } of legs) {
          if (P.rays && i) {
            const x = foot.x + 14;
            for (let y = hit - 59; y < hit - 7; y += 6) box(ctx, x, y, 2, 3, C.info);
            U.arrow(ctx, x + 1, hit - 14, x + 1, hit, C.info);
          }
          if (planted) {
            box(ctx, foot.x - 15, hit, 30, 4, C.ink);
            if (!i) box(ctx, foot.x - 11, hit, 24, error, C.bad + '88');
          }
        }
        robot(ctx, hip, legs, s.t, tone(i));
        const planted = legs.find(l => l.planted);
        box(ctx, planted.foot.x - 8, planted.foot.y + 4, 18, 4, tone(i));
      });
    },
  });

  // A small synthetic motion database, sampled at eight phases per clip.
  // Each query compares the feet and three future positions in local space.
  const wrap = a => mod(a + pi, tau) - pi;
  function features(phase, speed, angle) {
    const swing = Math.min(1, speed / 60);
    return { foot: Math.cos(phase * tau) * swing, velocity: Math.sin(phase * tau) * swing,
      path: [0.15, 0.3, 0.45].map(t => point(speed * t * Math.cos(angle), speed * t * Math.sin(angle))) };
  }
  const clips = [];
  for (const speed of [0, 64, 128]) for (let turn = -4; turn <= 4; turn++) {
    if (!speed && turn) continue;
    const angle = turn * pi / 4;
    clips.push(Array.from({ length: 8 }, (_, j) => ({ ...features(j / 8, speed, angle), phase: j / 8, speed, angle })));
  }
  function intent(b, target) {
    const d = dist(target, b);
    return { angle: d > 7 ? Math.atan2(target.y - b.y, target.x - b.x) : b.angle, speed: d < 8 ? 0 : Math.min(128, d * 3) };
  }
  function search(b, target, sparse) {
    const goal = intent(b, target), query = features(b.phase, goal.speed, goal.angle - b.angle);
    const pose = features(b.phase, b.speed, 0);
    let best = Infinity;
    clips.forEach((clip, k) => clip.forEach((frame, j) => {
      if (sparse && frame.angle) return;
      const feet = ((pose.foot - frame.foot) ** 2 + (pose.velocity - frame.velocity) ** 2) / 4;
      const trajectory = frame.path.reduce((a, p, n) => a + (dist(p, query.path[n]) / 48) ** 2, 0);
      const heading = goal.speed ? 1 - Math.cos(frame.angle + b.angle - goal.angle) : 0;
      const cost = feet + trajectory + heading;
      if (cost < best) {
        best = cost;
        b.winner = { k, j, frame, errors: [feet, trajectory, heading] };
      }
    }));
    const f = b.winner.frame;
    b.targetAngle = b.angle + f.angle; b.targetSpeed = f.speed;
    b.phase = f.phase;
    // With no turning frames the only way to redirect a walk is to
    // rotate the whole playing clip abruptly when the error gets large.
    if (sparse && Math.abs(wrap(goal.angle - b.angle)) > 0.65) {
      b.angle = b.targetAngle = goal.angle;
      b.targetSpeed = Math.round(goal.speed / 64) * 64;
    }
  }
  function stepMatch(b, target, matched, tick, P) {
    const old = b.angle, dt = 1 / 60;
    if (matched) {
      if (tick % 6 === 0) search(b, target, P.sparse);
      b.angle += wrap(b.targetAngle - b.angle) * decay(dt, 0.065);
      b.speed = lerp(b.speed, b.targetSpeed, decay(dt, 0.07));
    } else if (tick % 30 === 0) {
      const goal = intent(b, target);
      b.speed = Math.round(goal.speed / 64) * 64;
      b.angle = Math.round(goal.angle * 4 / pi) * pi / 4;
      b.phase = 0;
    }
    b.peak = Math.max(b.peak, Math.abs(wrap(b.angle - old)));
    b.phase = mod(b.phase + b.speed * dt / 80, 1);
    b.x = clamp(b.x + b.speed * Math.cos(b.angle) * dt, 18, 302);
    b.y = clamp(b.y + b.speed * Math.sin(b.angle) * dt, 52, 254);
    if (tick % 3 === 0) {
      b.trail.push(point(b.x, b.y));
      if (b.trail.length > 24) b.trail.shift();
    }
  }
  function matchStrip(c, b, sparse) {
    if (!b.winner) return;
    const { k, j, errors } = b.winner;
    for (let a = 0; a < clips.length; a++) for (let f = 0; f < 8; f++) {
      const missing = sparse && clips[a][f].angle;
      box(c, 11 + 11 * a, 283 + 5 * f, 9, 4, missing ? C.grid : a === k ? f === j ? C.yellow : C.teal : C.line);
    }
    box(c, 9 + 11 * k, 281 + 5 * j, 13, 8, C.yellow);
    errors.forEach((value, i) => {
      U.text(c, ['feet', 'path', 'turn'][i], 228, 292 + i * 14, C.mute, 10);
      U.bar(c, 258, 286 + i * 14, 51, 6, Math.sqrt(value), value > 0.4 ? C.bad : C.info);
    });
  }
  define('motion-matching', {
    h: 362, fidelity: 'playable',
    modelNote: 'Runs live nearest-neighbor feature search every 0.1 s over a synthetic 2D clip database comparing foot phase, trajectory, and heading rather than real mocap clips.',
    play: { controls: 'point or drag to steer', tap: 'steer' },
    hint: 'Aim for the yellow beacon. White dots predict the requested path, colored dots project the playing clip. Yellow marks the winning frame every 0.1 s. Bars show its feature errors. The peak is measured at 60 Hz.',
    params: [{ ...toggle('sparse', 'Straight walks only', false), reset: true }, toggle('paths', 'Show predictions')],
    init: () => ({ tick: 0, acc: 0, target: point(262, 102),
      bots: [0, 1].map(() => ({ x: 82, y: 183, angle: 0, speed: 0, phase: 0, targetAngle: 0, targetSpeed: 0, peak: 0, trail: [] })) }),
    update(s, dt, P, I) {
      s.acc += dt;
      while (s.acc >= 1 / 60) {
        s.acc -= 1 / 60;
        if (I.auto) {
          const targets = [[265, 73], [56, 95], [256, 226], [53, 216]];
          s.target = point(...targets[Math.floor(s.tick / 77) % targets.length]);
        } else if (I.mouse.inside) s.target = point(clamp(I.mouse.x % 320, 22, 298), clamp(I.mouse.y, 55, 250));
        s.bots.forEach((b, i) => stepMatch(b, s.target, i, s.tick, P));
        s.tick++;
      }
    },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      U.pair(c, H, s.bots.map((b, i) => ({
        label: i ? 'nearest frame · 10 searches/s' : 'idle / walk / run · 2 decisions/s', good: !!i && !P.sparse,
        verdict: 'largest turn in one frame ' + Math.round(b.peak * 180 / pi) + '°',
        caption: i ? P.sparse ? 'without turn clips the walk snaps to the new heading' : 'match the current feet and the requested path, then ease into the winning frame' : 'holding each state for half a second delays turns and resets the stride',
      })), (ctx, w, top, base, i) => {
        const b = s.bots[i], color = tone(i && !P.sparse), goal = intent(b, s.target);
        U.field(ctx, 0, top, w, 243, { kind: 'stone' });
        U.glow(ctx, s.target.x, s.target.y, 32, C.yellow, 0.42);
        U.prop(ctx, 'coin', s.target.x, s.target.y + 10, 21);
        b.trail.forEach((p, j) => box(ctx, p.x - 2, p.y - 2, 4, 4, U.mix(C.line, color, j / 24)));
        if (P.paths) for (const [angle, speed, tint] of [[b.angle, b.speed, color], [goal.angle, goal.speed, C.ink]]) {
          for (const p of features(0, speed, angle).path) box(ctx, b.x + p.x - 3, b.y + p.y - 3, 6, 6, tint);
        }
        U.shadow(ctx, b.x, b.y + 16, 0, 28);
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle + pi / 2);
        U.hero(ctx, 0, 18, { h: 38, color, run: b.phase * tau });
        U.arrow(ctx, 0, -19, 0, -31, color, 3); ctx.restore();
        if (i) matchStrip(ctx, b, P.sparse);
        else ['idle', 'walk', 'run'].forEach((label, j) => {
          const active = b.speed === 64 * j;
          U.shape(ctx, 15 + j * 100, 285, 90, 34, active ? C.bad : C.grid);
          U.text(ctx, label, 60 + j * 100, 306, active ? C.bg : C.mute, 12, 'center');
        });
      });
    },
  });

  // Sample the same turn at both rates. A segment's target is constant
  // between turns, so the half-life filter composes exactly across steps.
  const turnPeriod = 1.5;
  function pony(t, hz, timed, P) {
    const n = Math.floor(t / turnPeriod), side = n % 2 ? -1 : 1;
    const half = P.half / 1000, time = mod(t, turnPeriod);
    const points = [point(0, 0)];
    for (let j = 0; j < 6; j++) {
      const a = 1.86 - j * 0.32;
      const alpha = timed ? decay(1 / hz, half * (1 + 0.18 * j)) : 0.1;
      const retain = frames => (1 - alpha) ** frames;
      const r = retain(turnPeriod * hz);
      // Sum the alternating full turns before the current one.
      const start = -a * (1 - r) / (1 + r) - 2 * a * (-r) ** n * r / (1 + r);
      const frames = timed ? time * hz : Math.floor(time * hz + 1e-7);
      let angle = side * lerp(a, start, retain(frames));
      const prev = points[j];
      // At fixed link length, rotate toward the outside of the horizontal
      // shoulder capsule until the joint clears it.
      const outside = Math.sign(prev.x || angle || side);
      let p;
      for (let k = 0; k < 70; k++) {
        p = point(prev.x + 13 * Math.sin(angle), prev.y + 13 * Math.cos(angle));
        if (!P.collision || Math.hypot(p.x - clamp(p.x, -16, 16), p.y - 41) >= 18) break;
        angle += outside * 0.05;
      }
      points.push(p);
    }
    return points;
  }
  function hair(c, x, y, chain, color, collision) {
    if (collision) {
      c.save(); c.globalAlpha = 0.35; c.strokeStyle = C.info; c.lineWidth = 2;
      c.beginPath(); c.roundRect(x - 28, y + 29, 56, 24, 12); c.stroke();
      c.restore();
    }
    for (let k = 1; k < chain.length; k++) {
      const a = chain[k - 1], b = chain[k], width = 18 - k * 2;
      link(c, point(x + a.x, y + a.y), point(x + b.x, y + b.y), width, U.mix(color, C.bg, 0.4));
      link(c, point(x + a.x, y + a.y - 2), point(x + b.x, y + b.y - 2), width - 2, color);
    }
    const tip = chain.at(-1);
    box(c, x + tip.x - 4, y + tip.y - 4, 8, 8, C.ink);
    box(c, x - 6, y - 6, 12, 12, C.yellow);
  }
  define('secondary-motion', {
    tip: 'Drag to scrub the turn and compare the two tails',
    h: 400, fidelity: 'live-sim',
    hint: 'Both robots turn at the same instant. Compare the white tips, measured relative to the hair tie. Switch off shoulder collision to let the hair pass through the body.',
    params: [range('half', 'Half-life', 40, 300, 110, 10, ' ms'), toggle('collision', 'Shoulder collision')],
    init: () => ({ t: 0 }),
    update(s, dt, P, I) { s.t = I.mouse.down ? clamp(I.mouse.x / 640, 0, 1) * 3 : s.t + dt; },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      const chains = [false, true].map(timed => [30, 144].map(hz => pony(s.t, hz, timed, P)));
      U.lanes(c, H, chains.map(([slow, fast], i) => ({
        label: i ? 'half-life · elapsed time' : 'lerp 10% each frame', good: !!i,
        verdict: 'tip difference ' + Math.round(dist(slow.at(-1), fast.at(-1))) + ' px',
        caption: i ? 'the same fraction of the remaining turn decays each second' : 'the fast display applies the pull almost five times as often',
      })), (ctx, w, h, i) => {
        const side = Math.floor(s.t / turnPeriod) % 2 ? -1 : 1;
        const camera = -104 * Math.min(mod(s.t, 3), 3 - mod(s.t, 3));
        for (let j = 0; j < 2; j++) {
          const x = 160 + j * 320, y = 160, hip = point(x, y - 40 + 3 * Math.cos(s.t * tau * 2));
          U.world(ctx, x - 160, 28, 320, 164, { theme: 'cavern', line: 132, camera, ground: true });
          U.tag(ctx, x - 112, 53, j ? '144 fps' : '30 fps', C.ink);
          U.shadow(ctx, x, y, 0, 55);
          const legs = walk(s.t).map(f => leg(hip, point(x - side * f.x, y - 6 - f.lift), 24));
          robot(ctx, hip, legs, s.t, C.violet, 0, -side);
          hair(ctx, x + side * 9, hip.y - 42, chains[i][j], tone(i), P.collision);
        }
        box(ctx, 319, 28, 2, h - 28, C.bg);
      });
    },
  });

  // Three bilabial closures and releases, with a sustained vowel after
  // each one. The waveform is synthesized from the same envelope.
  function vowel(t) {
    const p = mod(t, 3);
    if (p > 2.4) return 1;
    const u = mod(p + 0.035, 0.8);
    return smooth(clamp((u - 0.135) / 0.14, 0, 1)) * smooth(clamp((0.8 - u) / 0.16, 0, 1));
  }
  function speechStrip(c, t) {
    box(c, 0, 258, 320, 64, C.bg);
    for (let k = 0; k < 3; k++) {
      const x = 16 + 96 * k;
      for (let j = 0; j < 32; j++) {
        const v = (k + j / 32) * 0.8;
        const amp = 1 + Math.round(11 * vowel(v) * (0.5 + 0.5 * Math.abs(Math.sin(v * 61))));
        box(c, x + j * 3, 278 - amp, 2, amp * 2, C.info);
      }
      box(c, x, 295, 18, 16, C.accent);
      box(c, x + 20, 295, 74, 16, C.grid);
      U.text(c, 'B', x + 9, 307, C.bg, 10, 'center');
      U.text(c, 'A', x + 57, 307, C.ink, 10, 'center');
    }
    if (t % 3 < 2.4) box(c, 16 + (t % 3) * 120, 262, 2, 51, C.ink);
  }
  function portrait(c, s, P, jaw, crossing, i) {
    const color = tone(i), awake = i && P.eyes;
    const blinkTime = mod(s.clock + 2.52, 3.65);
    const blink = Math.max(P.blink / 100, awake ? clamp(1 - Math.abs(blinkTime - 0.06) / (blinkTime < 0.06 ? 0.06 : 0.11), 0, 1) : 0);
    const gaze = awake ? Math.round(2 * (U.hash(Math.floor(s.clock / 0.86), 2) * 2 - 1)) : 0;
    c.save(); c.translate(160, 144); c.scale(4, 4);
    const rect = (x, y, w, h, paint) => box(c, x, y, w, h, paint);
    rect(-22, 18, 44, 13, C.line); rect(-18, 19, 36, 11, color);
    rect(-9, 17, 18, 7, C.bg); rect(-7, 19, 14, 3, C.mute);
    for (const side of [-1, 1]) {
      rect(side * 24 - 4, -8, 8, 16, C.line);
      rect(side * 25 - 2, -6, 4, 11, color);
    }
    rect(-20, -22, 40, 42, C.mute); rect(-24, -18, 48, 34, C.mute);
    rect(-23, -19, 45, 33, C.ink); rect(-19, -23, 38, 41, C.ink);
    rect(-21, -16, 42, 29, C.line); rect(-19, -18, 38, 33, C.line);
    rect(-20, -15, 40, 27, C.bg); rect(-18, -17, 36, 31, C.bg);
    rect(-15, -21, 11, 1, C.mute); rect(12, -21, 4, 1, color);
    for (const side of [-1, 1]) {
      const eye = side * 10, h = Math.round(7 * (1 - blink));
      rect(eye - 4, -6 - h / 2, 8, h || 1, C.ink);
      if (h > 1) {
        rect(eye + gaze - 2, -6 - h / 2, 4, h, C.info);
        rect(eye + gaze - 1, -6 - h / 2, 2, h, C.grid);
        rect(eye + gaze - 1, -6 - h / 2, 1, 1, C.ink);
      }
      for (let j = -4; j < 5; j++) rect(eye + j * side, -12 + (j - 2) * P.brow / 180, 1, 1, color);
      rect(side * 16 - 2, 0, 4, 1, C.pink);
    }
    // Add jaw and smile displacements to upper and lower lip tracks.
    // A combination shape cancels the overlap at both corners.
    const smile = P.smile / 100, width = Math.round(8 + 6 * smile);
    for (let x = -width; x <= width; x++) {
      const u = Math.abs(x / width), corner = u ** 3;
      const upper = Math.round(4 - 4 * smile * u * u);
      const gap = Math.round((1 - corner) * 7 * jaw - corner * Math.max(0, crossing) / 4);
      if (gap < 0) {
        rect(x, upper + gap, 1, 2 - gap, C.bad);
      } else {
        rect(x, upper, 1, gap + 1, C.ink);
        if (gap > 2) rect(x, upper + 2, 1, gap - 1, U.mix(C.pink, C.bg, 0.67));
        if (gap > 4) rect(x, upper + gap - 1, 1, 2, C.pink);
      }
    }
    c.restore();
  }
  define('facial-animation', {
    tip: 'Drag down to open the jaw and right to increase the smile',
    h: 352, duration: 3, fidelity: 'model',
    modelNote: 'Models additive blendshape conflict and a jaw×smile corrective shape on a 2D pixel-art portrait with a synthesized syllable envelope rather than a 3D facial rig.',
    hint: 'Scrub the syllables. Lips meet on B and open for A. Turn off speech to pose the jaw by hand. Try the smile and jaw separately, then together.',
    params: [range('jaw', 'Jaw open', 0, 100, 100, 5, '%'), range('smile', 'Smile', 0, 100, 100, 5, '%'),
      range('brow', 'Brow tilt', -100, 100, 45, 5, '%'), range('blink', 'Blink', 0, 100, 0, 5, '%'),
      toggle('fix', 'Corrective on right'), toggle('eyes', 'Saccades + blinks on right'), toggle('speech', 'Ba ba ba')],
    init: () => ({ t: 0, clock: 0 }),
    update(s, dt, P, I) {
      s.pose = I.mouse.down ? { jaw: clamp((I.mouse.y - 50) / 220, 0, 1) * 100,
        smile: clamp(I.mouse.x / 640, 0, 1) * 100, speech: false } : null;
      s.t = mod(s.t + dt, 3); s.clock += dt; },
    draw(c, s, P, W, H) {
      U.clear(c, H);
      if (s.pose) P = { ...P, ...s.pose };
      const jaw = P.jaw / 100 * (P.speech ? vowel(s.t) : 1), smile = P.smile / 100;
      const additive = 16 * jaw + 16 * smile - 20;
      const crossings = [additive, additive - (P.fix ? 12 * jaw * smile : 0)];
      U.pair(c, H, crossings.map((gap, i) => ({
        label: i && P.fix ? 'jaw × smile corrective' : 'additive shapes', good: !!i && P.fix,
        verdict: 'lip overlap ' + Math.max(0, Math.round(gap)) + ' px', verdictGood: gap <= 0,
        caption: i ? 'the combination shape only contributes when both controls are active' : 'the jaw and smile both move the same lip corners',
      })), (ctx, w, top, base, i) => {
        U.world(ctx, 0, top, w, base - top, { theme: 'lab', line: 240 });
        portrait(ctx, s, P, jaw, crossings[i], i);
        if (P.speech) speechStrip(ctx, s.t);
      });
    },
  });
})();
