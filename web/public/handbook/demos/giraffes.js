// needs: glow, robot
// Swinging between two rows of giant giraffes. The rope you see is tied to a scarf on a neck. The rope in the simulation
// can hang from another place, a pivot over the middle of the path, and that is why the robot flies straight. The map
// under the picture shows both: his path, and the path the same swing takes with the pivot on the neck.
(() => {
  const { U, GL, Glow, Robot, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const { V, soft, ball, pipe, ease, toward, Poses, pose, mixPose, Sound } = Robot;
  const W = U.W, VIEW = 474, H = 590, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the rules. One unit is a meter, and forward is -z
  const STEP = 1 / 120, EARTH = 9.8, LANE = 11, GAP = 80, SIDES = 4, WALK = 3.2, CAP = 44, DRIVE = 15, CLEAR = 3.4, MID = 0.95, LOOP = 440;
  const SCARF = [1.3, 25.4, -7.3]; // from a giraffe's feet: toward the path, up, forward
  const anchorOf = (g) => [g.side * (LANE - SCARF[0]), SCARF[1], g.z + SCARF[2]];
  // The place the simulated rope hangs from. At 100 % it is over the path, at 0 % it is on the neck.
  const pivotOf = (b, P) => { const a = anchorOf(b.rope.g); return [lerp(a[0], b.rope.x0, P.pivot / 100), a[1], a[2]]; };

  function choose(b, herd) { let best = null, least = 1e9; for (const g of herd) { const ahead = b.z - anchorOf(g)[2]; if (ahead < 9 || ahead > 46) continue; const far = Math.abs(ahead - 19) + (g.side === b.last ? 16 : 0); if (far < least) { least = far; best = g; } } return best; }
  function attach(b, herd, P) {
    const g = choose(b, herd); if (!g) return false; b.rope = { g, x0: b.x * 0.6, len: 0, t: 0, speed: Math.hypot(b.vx, b.vy, b.vz) }; const p = pivotOf(b, P), far = Math.hypot(b.x - p[0], b.y - p[1], b.z - p[2]);
    b.rope.len = P.taut ? far : far * 1.14; b.rope.loose = !P.taut; b.last = g.side; if (b.floor) { b.floor = false; b.vy = Math.max(b.vy, 13); } return true;
  }
  // One step of 1/120 s: move freely, then pull him back to the length of the rope and drop the speed that points outward.
  function live(b, herd, P, hold, steer, dt) {
    b.told = null; if (hold && !b.rope && !b.used) { if (attach(b, herd, P)) { b.told = 'tie'; b.used = true; } else if (b.floor && !b.held) { b.vy = 15; b.floor = false; } } if (!hold) { if (b.rope) { b.rope = null; b.told = 'fly'; } b.used = false; } b.held = hold;
    b.vy -= EARTH * P.grav * dt; if (-b.vz < CAP) b.vz -= (b.floor ? 26 : DRIVE) * dt * (b.floor && -b.vz > 13 ? 0 : 1);
    const turn = steer * dt * (b.rope ? 1.1 * clamp(1.2 - (b.y - 4) / 14, 0.25, 1) : 0.7); if (turn) { const c = Math.cos(turn), s = Math.sin(turn), vx = b.vx; b.vx = c * vx - s * b.vz; b.vz = s * vx + c * b.vz; }
    const flat = Math.hypot(b.vx, b.vz); if (flat > CAP) { b.vx *= CAP / flat; b.vz *= CAP / flat; } // only the speed over the ground has a limit
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.rope) {
      const r = b.rope; r.x0 = b.x - clamp(b.x * 0.45 + b.vx * 0.4 - steer * 5, -5, 5); const p = pivotOf(b, P); r.t += dt; // the moved pivot leans a little toward the middle of the path
      if (P.short) { const want = Math.min(r.len, p[1] - CLEAR - MID); r.len += (want - r.len) * (1 - Math.exp(-4.5 * dt)); }
      const d = [b.x - p[0], b.y - p[1], b.z - p[2]], far = Math.hypot(...d) || 1e-6, n = d.map((v) => v / far); r.far = far;
      if (far > r.len) {
        b.x = p[0] + n[0] * r.len; b.y = p[1] + n[1] * r.len; b.z = p[2] + n[2] * r.len; const out = b.vx * n[0] + b.vy * n[1] + b.vz * n[2];
        if (out > 0) { b.vx -= n[0] * out; b.vy -= n[1] * out; b.vz -= n[2] * out; if (r.loose) { r.loose = false; if (out > 5) b.told = 'jerk'; } else if (r.t < 0.25 && !r.jerk) { const now = Math.hypot(b.vx, b.vy, b.vz), grow = lerp(1, clamp(r.speed / (now || 1), 1, 1.6), 0.12); b.vx *= grow; b.vy *= grow; b.vz *= grow; } if (b.told === 'jerk') r.jerk = true; }
      } else if (P.taut && b.y < p[1]) r.len = Math.max(far, 6); // a taut rope gets shorter with him and does not grow back
    }
    if (b.y < MID) { if (!b.floor && !b.drag && (b.rope || b.vy < -4)) b.told = b.rope ? 'drag' : 'land'; b.y = MID; b.vy = Math.max(0, b.vy); b.floor = !b.rope; b.drag = true; const rub = Math.exp(-(b.rope ? 2.4 : 2.8) * dt); if (Math.hypot(b.vx, b.vz) > 12) { b.vx *= rub; b.vz *= rub; } if (b.floor) b.vx = toward(b.vx, -b.x * 0.8, 3, dt); } else { if (b.y > MID + 0.6) b.drag = false; b.floor = false; }
    if (Math.abs(b.x) > 34) { b.x = Math.sign(b.x) * 34; b.vx *= -0.3; }
    b.sore = Math.max(0, b.sore - dt); if (!b.sore) for (const g of herd) { const h = touch(b, g); if (h) { const out = b.vx * h[0] + b.vy * h[1] + b.vz * h[2]; if (out < 0) { b.vx -= 1.5 * out * h[0]; b.vy -= 1.5 * out * h[1]; b.vz -= 1.5 * out * h[2]; } b.vx *= 0.7; b.vz *= 0.6; b.vy = Math.max(b.vy, 6); b.sore = 0.7; b.rope = null; b.hit = g; b.told = 'bonk'; break; } }
  }
  // The side of a giraffe he touches, as the way out, or nothing.
  function touch(b, g) {
    const x = b.x - g.side * LANE, y = b.y, z = b.z - g.z, R = 0.75; if (Math.abs(x) > 5 || Math.abs(z) > 13) return null; const round = (dx, dy, dz, far) => { const l = Math.hypot(dx, dy, dz) || 1e-6; return l < far + R ? [dx / l, dy / l, dz / l] : null; };
    if (y < 15) { for (const lx of [-1.6, 1.6]) for (const lz of [-4, 3.8]) { const h = round(x - lx, 0, z - lz, 0.75); if (h) return h; } } const e = [x / 2.7, (y - 17) / 3.4, z / 5.9], l = Math.hypot(...e); if (l < 1.18) { const n = [e[0] / 2.7, e[1] / 3.4, e[2] / 5.9], k = Math.hypot(...n) || 1; return n.map((v) => v / k); }
    const u = clamp((y - 18) / 11, 0, 1); return y > 16 ? round(x, y > 29 ? y - 29 : 0, z + 4.6 + u * 3.8, 1.35) : null;
  }
  // When the robot plays by himself: hold while he falls, let go on the way up.
  function pilot(b) { if (!b.rope) return !b.sore && !(b.used) && (b.floor || (b.vy < 0 && (b.y < 12 || b.vy < -8))); const v = Math.hypot(b.vx, b.vy, b.vz) || 1, past = b.z < anchorOf(b.rope.g)[2] - 2; return !(past && (b.vy / v > 0.62 || b.y > 15 || (b.vy > 0 && v < 14))) && b.rope.t < 4; }
  // The same swing with the pivot on the neck, worked out ahead.
  function honest(b, herd, P) { const c = { ...b, rope: null, held: false }, h = herd.map((g) => ({ ...g })), Q = { ...P, pivot: 0 }, path = [[c.x, c.y, c.z]]; let end = 'over'; for (let k = 0; k < 230; k++) { live(c, h, Q, k < 20 || pilot(c), 0, STEP); for (const g of h) g.z -= WALK * STEP; if (k % 5 === 4) path.push([c.x, c.y, c.z]); if (c.told === 'bonk') { end = 'bonk'; path.push([c.x, c.y, c.z]); break; } if (!c.rope && k > 20 && c.y < 9 && c.vy < 0) break; } return { path, end, t: 0 }; }

  // ---------------------------------------------------------------- shapes
  const TAN = light('#f3c27a'), CREAM = light('#fbe6bd'), BROWN = light('#a4541d'), DARK = light('#3a2018'), INK = light('#120d12'), WHITE = light('#fffaf0'), GOLD = light('#ffc23a'), LEAF = light('#6f8a35'), WOOD = light('#5a3826');
  const HIP = 15.4, SHANK = 7.6, HEAD = [0, 29.7, -8.9];
  const shapes = {
    body() {
      const s = new Glow.Solid(); ball(s, [0, 17.1, 0], [2.65, 3.35, 5.4], TAN, { seg: 30, rings: 18 }); ball(s, [0, 18, -3.8], [2.35, 3.5, 2.7], TAN, { seg: 26, rings: 16 }); ball(s, [0, 16.6, 3.7], [2.45, 3.0, 2.4], TAN, { seg: 26, rings: 16 });
      const neck = []; for (let k = 0; k <= 14; k++) { const u = k / 14; neck.push([0, 18.4 + 11.8 * u, -4.3 - 4.4 * Math.pow(u, 0.75)]); } pipe(s, neck, (u) => lerp(2.05, 0.92, Math.pow(u, 0.6)), TAN, { n: 22 });
      pipe(s, neck.slice(2).map(([x, y, z], k) => [x, y + 0.35, z + lerp(1.75, 0.95, k / 12)]), (u) => 0.34 * Math.sin(Math.PI * clamp(u * 0.9 + 0.06, 0, 1)) + 0.06, BROWN, { n: 8 }); return s;
    },
    tail: () => { const s = new Glow.Solid(); pipe(s, [[0, 0, 0], [0, -1.6, 0.9], [0, -4.4, 1.1]], [0.24, 0.12], TAN, { n: 8 }); return ball(s, [0, -5.1, 1.1], [0.36, 0.95, 0.36], DARK, { seg: 12, rings: 8 }); },
    thigh: () => { const s = new Glow.Solid(); ball(s, [0, 0.4, 0], [1.22, 2.3, 1.75], TAN, { seg: 18, rings: 12 }); pipe(s, [[0, 0, 0], [0, -1.8, 0], [0, -SHANK, 0]], (u) => lerp(1.18, 0.56, Math.pow(u, 0.6)), TAN, { n: 14 }); return ball(s, [0, -SHANK, 0], 0.68, TAN, { seg: 14, rings: 10 }); },
    shin: () => { const s = new Glow.Solid(); pipe(s, [[0, 0, 0], [0, -SHANK + 0.7, 0]], [0.56, 0.44], CREAM, { n: 14 }); pipe(s, [[0, -SHANK + 0.9, -0.05], [0, -SHANK + 0.02, -0.12]], [0.55, 0.78], DARK, { n: 14 }); return s; },
    head() {
      const s = new Glow.Solid(); ball(s, [0, 0.6, -0.2], [1.15, 1.15, 1.5], TAN, { seg: 28, rings: 18 }); ball(s, [0, 0.15, -1.9], [0.86, 0.78, 1.35], CREAM, { seg: 26, rings: 16 }); for (const k of [-1, 1]) {
        ball(s, [k * 0.33, 0.45, -3.05], [0.12, 0.09, 0.14], BROWN, { seg: 10, rings: 6 }); ball(s, [k * 0.93, 0.95, -0.85], [0.36, 0.46, 0.42], WHITE, { seg: 18, rings: 12 }); ball(s, [k * 1.08, 0.93, -1.0], [0.24, 0.34, 0.3], INK, { seg: 16, rings: 10 }); ball(s, [k * 1.24, 1.08, -1.14], 0.085, WHITE, { seg: 8, rings: 6, glow: 0.8 });
        for (let q = 0; q < 3; q++) pipe(s, [[k * 1.05, 1.32, -1.15 + q * 0.26], [k * 1.5, 1.6, -1.35 + q * 0.34]], [0.06, 0.02], INK, { n: 5 }); ball(s, [k * 1.7, 1.15, 0.35], [0.85, 0.26, 0.42], TAN, { seg: 16, rings: 10, turn: [0, k * 0.3, k * 0.35] }); pipe(s, [[k * 0.42, 1.5, 0.05], [k * 0.52, 2.5, 0.2]], [0.17, 0.13], TAN, { n: 10 }); ball(s, [k * 0.53, 2.62, 0.2], [0.26, 0.24, 0.26], DARK, { seg: 12, rings: 8 });
      } const grin = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * (k / 8); grin.push([Math.cos(a) * 0.7, -0.05 - Math.sin(a) * 0.18, -2.15 - Math.sin(a) * 0.98]); } pipe(s, grin, 0.05, BROWN, { n: 6 }); return s;
    },
    // White, so that every giraffe can wear another color.
    scarf() { const s = new Glow.Solid(), ring = (r, y) => { const p = []; for (let k = 0; k <= 22; k++) { const a = k / 22 * TAU; p.push([Math.cos(a) * r, y + Math.sin(a) * 0.35, Math.sin(a) * r]); } return p; }; pipe(s, ring(1.42, 0), 0.42, WHITE, { n: 10 }); pipe(s, ring(1.5, 0.55), 0.34, WHITE.map((v) => v * 0.7), { n: 10 }); for (const [x, l, tone] of [[-0.35, 3.0, 1], [0.35, 2.3, 0.7]]) soft(s, [x, -l / 2 - 0.1, 1.6], [0.66, l, 0.2], 0.09, WHITE.map((v) => v * tone), { seg: 12, rings: 6, turn: [0.12, 0, x * 0.3] }); return s; },
    bell() { const s = new Glow.Solid(); s.turned([[0.62, -0.75], [0.66, -0.62], [0.46, -0.3], [0.38, 0.05], [0.2, 0.25], [0, 0.3]], 18, GOLD, { glow: 0.12 }); return ball(s, [0, -0.78, 0], 0.2, DARK, { seg: 10, rings: 6 }); },
    tree() { const s = new Glow.Solid(), random = U.rng(4); pipe(s, [[0, 0, 0], [0.3, 4, 0.2], [-0.2, 8, 0], [0.4, 11, 0]], [0.75, 0.35], WOOD, { n: 8 }); for (let k = 0; k < 6; k++) { const a = k * 1.1, r = 4 + random() * 2.5; pipe(s, [[0.1, 7 + k * 0.4, 0], [Math.cos(a) * r * 0.6, 11, Math.sin(a) * r * 0.6], [Math.cos(a) * r, 12.4, Math.sin(a) * r]], [0.3, 0.1], WOOD, { n: 5 }); } for (let k = 0; k < 13; k++) { const a = k * 2.4, r = Math.sqrt(k / 13) * 7.5; ball(s, [Math.cos(a) * r, 13 + random() * 1.1 - r * 0.08, Math.sin(a) * r], [2.6 + random(), 0.85 + random() * 0.35, 2.6 + random()], LEAF.map((v) => v * (0.7 + random() * 0.6)), { seg: 12, rings: 7 }); } return s; },
  };

  // ---------------------------------------------------------------- light and ground
  const HAZE = [0.80, 0.32, 0.14], SUN = [-0.20, 0.135, -1];
  // Spots with light seams, as cells round scattered points.
  const COAT = `{ vec3 p = vOwn * vec3(0.55, 0.42, 0.55), c = floor(p); float one = 9.0, two = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = c + vec3(float(x), float(y), float(z)); vec3 q = g + 0.15 + 0.7 * vec3(hash2(g.xy + g.z * 7.1), hash2(g.yz + g.x * 3.7 + 9.0), hash2(g.zx + g.y * 5.3 + 4.0)) - p; float d = length(q); if (d < one) { two = one; one = d; } else if (d < two) two = d; }
    float spot = smoothstep(0.05, 0.13, two - one) * step(0.25, vColor.r - vColor.b) * smoothstep(0.75, 0.8, vColor.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.115, 0.025) * (0.8 + 0.5 * one), spot); }`;
  const SKY = `varying vec3 vWay; uniform float uTime; ${Glow.NOISE}
    void main() { vec3 d = normalize(vWay); float up = d.y; vec3 c = mix(vec3(1.05, 0.44, 0.13), vec3(0.80, 0.18, 0.15), smoothstep(0.0, 0.18, up)); c = mix(c, vec3(0.30, 0.075, 0.24), smoothstep(0.12, 0.42, up)); c = mix(c, vec3(0.055, 0.045, 0.19), smoothstep(0.35, 0.95, up)); c = mix(vec3(0.80, 0.32, 0.14), c, smoothstep(-0.01, 0.05, up));
      vec3 s = normalize(vec3(${SUN.join(', ')})); float a = length(d - s); c += vec3(1.1, 0.40, 0.10) * exp(-a * 3.4) * 0.6; float disc = smoothstep(0.205, 0.198, a), y = (d.y - s.y) / 0.2; float cut = 1.0; for (int k = 0; k < 4; k++) { float at = -0.12 - 0.22 * float(k); cut *= 1.0 - smoothstep(0.03 + 0.012 * float(k), 0.022 + 0.012 * float(k), abs(y - at)); } c = mix(c, mix(vec3(2.3, 0.30, 0.10), vec3(2.6, 0.80, 0.10), smoothstep(-0.8, 0.9, y)), disc * cut * smoothstep(0.0, 0.004, up));
      float at = atan(d.x, -d.z), cloud = fbm(vec2(at * 3.2 + uTime * 0.004, up * 15.0)); float bank = smoothstep(0.52, 0.74, cloud) * smoothstep(0.02, 0.10, up) * smoothstep(0.75, 0.25, up); c = mix(c, mix(vec3(1.5, 0.45, 0.35), vec3(0.42, 0.12, 0.26), smoothstep(0.55, 0.85, cloud)), bank * 0.7);
      for (int k = 0; k < 2; k++) { float f = float(k), hill = 0.012 + 0.03 * (1.0 - f) * noise(vec2(at * 7.0 + f * 9.0, f)) + 0.022 * noise(vec2(at * 2.4 - f * 5.0, 3.0 + f)); c = mix(c, mix(vec3(0.62, 0.22, 0.17), vec3(0.42, 0.13, 0.13), f), smoothstep(0.003, -0.003, up - hill * (1.2 - f * 0.5)) * step(-0.02, up) * 0.75); }
      if (up < 0.0) c = vec3(0.80, 0.32, 0.14); gl_FragColor = vec4(c, 1.0); }`;
  const GROUND = `{ vec2 g = vec2(vSpot.x, vSpot.z - uBase); float path = smoothstep(7.5, 4.0, abs(vSpot.x + 1.6 * sin(g.y * 0.03))); float n = noise2(g * 0.09) * 0.6 + noise2(g * 0.6) * 0.4; diffuseColor.rgb = mix(mix(vec3(0.44, 0.22, 0.045), vec3(0.72, 0.42, 0.10), n), mix(vec3(0.62, 0.30, 0.13), vec3(0.80, 0.44, 0.21), n), path * 0.85); }`;
  const GRASS_V = `uniform float uCam, uBase, uTime; varying float vUp, vFar, vTone; void main() { vec3 o = instanceMatrix[3].xyz; float top = uCam + 6.0; o.z = top - mod(top - uBase - o.z, 150.0); float tall = instanceMatrix[1][1]; vec3 p = mat3(instanceMatrix) * position; p.x += (0.35 * sin(uTime * 1.8 + o.x * 0.3 + (o.z - uBase) * 0.2) + 0.2) * position.y * position.y * tall * 0.4; vUp = position.y; vTone = fract(o.x * 7.31); vec4 v = viewMatrix * vec4(p + o, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v; }`;
  const GRASS_F = `varying float vUp, vFar, vTone; void main() { vec3 c = mix(vec3(0.20, 0.085, 0.02), mix(vec3(1.05, 0.52, 0.12), vec3(1.25, 0.74, 0.22), vTone), vUp * vUp); gl_FragColor = vec4(mix(c, vec3(${HAZE.join(', ')}), smoothstep(40.0, 260.0, vFar)), 1.0); }`;
  // Butterflies: [place, phase], [way over the ground, size, flap speed], [color].
  const WING_V = `uniform float uTime; varying vec2 vAt; varying vec3 vTone; void main() { vec4 a = instanceMatrix[0], k = instanceMatrix[1]; vTone = instanceMatrix[2].xyz; vAt = vec2(abs(position.x), position.y); float f = 0.25 + 1.0 * abs(sin(uTime * k.w + a.w)); vec3 p = vec3(position.x * cos(f), abs(position.x) * sin(f), position.y) * k.z; float c = cos(k.x), s = sin(k.x); p = vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); gl_Position = projectionMatrix * viewMatrix * vec4(a.xyz + p, 1.0); }`;
  const WING_F = `varying vec2 vAt; varying vec3 vTone; void main() { float top = length((vAt - vec2(0.50, 0.38)) * vec2(1.0, 1.15)), low = length((vAt - vec2(0.38, -0.36)) * vec2(1.15, 1.1)), body = max(vAt.x * 11.0, abs(vAt.y) * 1.5); float d = min(top / 0.50, low / 0.40); if (d > 1.0 && body > 1.0) discard; vec3 c = mix(vTone, vTone * 0.18, smoothstep(0.72, 0.86, d)); if (body < 1.0) c = vec3(0.03); gl_FragColor = vec4(c, 1.0); }`;
  const TONES = ['#ff4fa0', '#ffd23a', '#4fd8ff', '#ff7a2e', '#b98cff'].map((c) => light(c, 1.7)), SCARVES = ['#e8352c', '#2f8bff', '#ffcf2e', '#21b573', '#c44dff', '#ff7ab8'];

  // ---------------------------------------------------------------- the set
  let stage = null; const N = SIDES * 2, KIDS = 7, ALL = N + KIDS, BLADES = 3600, FLIES = 130, TREES = 16;
  function open() {
    if (stage || !T) return stage; const view = Glow.view({ shadows: true, levels: 6, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(l), c, 1.12) * mix(0.72, 1.0, smoothstep(0.0, 0.5, l)); return max(c, 0.0) * (1.0 - dot(q, q) * 0.6); }' }); if (!view) return null;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(66, W / VIEW, 0.2, 900), base = { value: 0 }, time = { value: 0 }, cam = { value: 0 }; scene.fog = new T.Fog(0, 50, 330); scene.fog.color.setRGB(...HAZE, T.LinearSRGBColorSpace);
    scene.add(new T.HemisphereLight(0xffc4a0, 0xb0603a, 2.1)); const sun = new T.DirectionalLight(0xffb060, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -30, near: 1, far: 190 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; const back = new T.DirectionalLight(0xffa0c0, 0.9); scene.add(sun, sun.target, back, back.target);
    const skin = Glow.clay({ rough: 0.85, grain: 0.1, scale: 1.6, rim: [0.85, 0.34, 0.10], color: COAT }), plain = Glow.clay({ rough: 0.55, grain: 0.05, scale: 2, rim: [0.7, 0.3, 0.12] });
    const many = (shape, material, count, cast = true) => { const m = new T.InstancedMesh(shape.build ? shape.build() : shape, material, count); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = cast; scene.add(m); return m; };
    const herd = { body: many(shapes.body(), skin, ALL), head: many(shapes.head(), plain, ALL), tail: many(shapes.tail(), plain, ALL), thigh: many(shapes.thigh(), skin, ALL * 4), shin: many(shapes.shin(), plain, ALL * 4), scarf: many(shapes.scarf(), plain, N), bell: many(shapes.bell(), Glow.clay({ rough: 0.25, metal: 0.4, grain: 0, rim: [0.8, 0.5, 0.1] }), N) }; for (let k = 0; k < N; k++) herd.scarf.setColorAt(k, new T.Color(SCARVES[k % SCARVES.length]));
    const trees = many(shapes.tree(), Glow.clay({ rough: 1, grain: 0.3, scale: 1.2, rim: [0.8, 0.35, 0.08] }), TREES, false);
    const plane = new T.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), n = plane.attributes.position.count; plane.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); plane.setAttribute('glow', new T.BufferAttribute(new Float32Array(n), 1)); const land = new T.Mesh(plane, Glow.clay({ rough: 1, grain: 0, rim: [0, 0, 0], uniforms: { uBase: base }, color: GROUND })); land.receiveShadow = true; land.frustumCulled = false; scene.add(land);
    const blade = new T.BufferGeometry(), at = []; for (let k = 0; k < 5; k++) { const a = k * 1.3, x = Math.cos(a) * 0.32, z = Math.sin(a) * 0.32, c = Math.cos(a * 2.1) * 0.09, s = Math.sin(a * 2.1) * 0.09; at.push(x - c, 0, z - s, x + c, 0, z + s, x * 2.2, 0.75 + 0.25 * Math.sin(k * 2.7), z * 2.2); } blade.setAttribute('position', new T.BufferAttribute(new Float32Array(at), 3));
    const grass = new T.InstancedMesh(blade, new T.ShaderMaterial({ vertexShader: GRASS_V, fragmentShader: GRASS_F, uniforms: { uCam: cam, uBase: base, uTime: time }, side: T.DoubleSide }), BLADES), random = U.rng(5), m4 = new T.Matrix4(), q = new T.Quaternion(), UP = V(0, 1, 0); for (let k = 0; k < BLADES; k++) { const side = random() < 0.5 ? -1 : 1, x = side * (4.5 + random() * random() * 46), tall = (0.9 + random() * 1.5) * (Math.abs(x) < 8 ? 0.6 : 1); m4.compose(V(x, -0.05, random() * 150), q.setFromAxisAngle(UP, random() * 6), V(tall, tall, tall)); grass.setMatrixAt(k, m4); } grass.frustumCulled = false; scene.add(grass);
    const sky = new T.Mesh(new T.SphereGeometry(600, 32, 20), new T.ShaderMaterial({ vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }', fragmentShader: SKY, uniforms: { uTime: time }, side: T.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);
    const flies = new T.InstancedMesh(new T.PlaneGeometry(2, 2, 2, 1), new T.ShaderMaterial({ vertexShader: WING_V, fragmentShader: WING_F, uniforms: { uTime: time }, side: T.DoubleSide }), FLIES); flies.frustumCulled = false; scene.add(flies);
    const cord = new T.CylinderGeometry(0.05, 0.05, 1, 7, 1, true).translate(0, 0.5, 0), cords = new T.InstancedMesh(cord, new T.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffc070, emissiveIntensity: 0.55, roughness: 0.6 }), 16); cords.frustumCulled = false; cords.castShadow = true; scene.add(cords);
    const robot = Robot.make({ size: 1.3, rim: [0.8, 0.36, 0.14] }), dots = Glow.sprites(260), lines = Glow.lines(160, W, VIEW); scene.add(robot.group, robot.cape.mesh, dots, lines);
    return (stage = { view, scene, camera, base, time, cam, herd, trees, land, sun, back, sky, flies, cords, robot, dots, lines });
  }
  const spot = T && V(); const project = (x, y, z) => { spot.set(x, y, z).project(stage.camera); return [(spot.x * 0.5 + 0.5) * W, (0.5 - spot.y * 0.5) * VIEW, spot.z < 1]; };

  // ---------------------------------------------------------------- one picture
  const M = T && new T.Matrix4(), M2 = T && new T.Matrix4(), Q = T && new T.Quaternion(), Q2 = T && new T.Quaternion(), E = T && new T.Euler(), ONE = T && V(1, 1, 1), A = T && V(), B = T && V(), UP = T && V(0, 1, 0), FWD = T && V(), SIDE = T && V();
  function giraffes(s, S) {
    const h = s.herd, b = S.bot; [...S.herd, ...S.kids].forEach((g, k) => {
      const x = g.x, bob = 0.22 * g.size * Math.sin(g.pace * 2), shake = g.shake * Math.sin(S.t * 34) * 0.12; Q.setFromEuler(E.set(0.02 * Math.sin(g.pace * 2), shake, 0.02 * Math.sin(g.pace), 'YXZ')); M.compose(A.set(x, bob, g.z), Q, B.setScalar(g.size)); h.body.setMatrixAt(k, M);
      M2.makeRotationFromEuler(E.set(0.12 * Math.sin(g.pace * 2 + 1), 0, 0.25 * Math.sin(g.pace + k))); M2.setPosition(0, 18, 5.7); h.tail.setMatrixAt(k, M2.premultiply(M));
      // they look at whoever hangs on their neck
      const dx = b.x - x, dy = b.y - HEAD[1] * g.size, dz = b.z - (g.z + HEAD[2] * g.size), near = Math.hypot(dx, dz) < 46 ? 1 : 0; g.yaw = toward(g.yaw, near ? clamp(Math.atan2(-dx, -dz), -1.25, 1.25) : 0, 5, S.lag || 0.016); g.nod = toward(g.nod, near ? clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.75, 0.2) : 0, 5, S.lag || 0.016); M2.makeRotationFromEuler(E.set(g.nod, g.yaw, 0.1 * Math.sin(S.t + k) + shake * 2, 'YXZ')); M2.setPosition(...HEAD); h.head.setMatrixAt(k, M2.premultiply(M));
      if (k < N) { M2.makeRotationFromEuler(E.set(-0.42, -g.side * Math.PI / 2, 0, 'XYZ')); M2.setPosition(0, SCARF[1], SCARF[2]); h.scarf.setMatrixAt(k, M2.premultiply(M)); M2.makeRotationFromEuler(E.set(0, 0, g.ring * 0.7 * Math.sin(S.t * 15))); M2.setPosition(-g.side * 1.75, SCARF[1] - 0.6, SCARF[2]); h.bell.setMatrixAt(k, M2.premultiply(M)); }
      for (let q = 0; q < 4; q++) { const a = g.pace + [0, Math.PI, 0.5, Math.PI + 0.5][q], front = q < 2, swing = 0.24 * Math.sin(a), lift = Math.max(0, Math.cos(a)) * 0.42; A.set((q % 2 ? 1 : -1) * 1.6, HIP + 0.25, front ? -4 : 3.8); M2.makeRotationFromEuler(E.set(swing + lift * 0.4, 0, 0)); M2.setPosition(A.x, A.y - 0.4, A.z); M2.premultiply(M); h.thigh.setMatrixAt(k * 4 + q, M2); const K = new T.Matrix4().makeRotationFromEuler(E.set(-lift * 1.2, 0, 0)); K.setPosition(0, -SHANK, 0); h.shin.setMatrixAt(k * 4 + q, K.premultiply(M2)); }
    }); for (const m of Object.values(h)) m.instanceMatrix.needsUpdate = true;
  }
  function look(s, S) {
    const b = S.bot, c = S.cam, v = Math.hypot(b.vx, b.vz), dt = S.lag; c.yaw = toward(c.yaw, clamp(Math.atan2(-b.vx, Math.max(8, -b.vz)), -0.7, 0.7), 3, dt); c.y = toward(c.y, b.y, 6, dt); c.x = toward(c.x, b.x, 7, dt); c.wide = toward(c.wide, clamp((v - 14) / 30, 0, 1), 2.5, dt); c.shake = toward(c.shake, 0, 6, dt); c.roll = toward(c.roll, clamp(-b.vx * 0.006, -0.16, 0.16), 4, dt);
    const far = 7.4 + c.wide * 1.0, x = c.x + Math.sin(c.yaw) * far, y = Math.max(1.3, lerp(c.y, b.y, 0.3) + 2.1), z = b.z + Math.cos(c.yaw) * far, j = c.shake; s.camera.fov = 58 + 16 * c.wide; s.camera.position.set(x + j * 0.4 * Math.sin(S.t * 71), y + j * 0.4 * Math.sin(S.t * 83), z); s.camera.up.set(Math.sin(c.roll), Math.cos(c.roll), 0); s.camera.lookAt(b.x - Math.sin(c.yaw) * 14, lerp(c.y, b.y, 0.4) + 3.4, b.z - 14); s.camera.updateProjectionMatrix(); s.camera.updateMatrixWorld();
    s.sky.position.copy(s.camera.position); s.land.position.set(0, 0, b.z - 200); s.cam.value = s.camera.position.z; s.base.value = S.base; s.time.value = S.t; s.sun.target.position.set(0, 4, b.z - 26); s.sun.position.set(-22, 38, b.z - 26 - 92); s.back.target.position.set(0, 5, b.z); s.back.position.set(20, 26, b.z + 60);
  }
  function hero(s, S) {
    const b = S.bot, r = s.robot, dt = S.lag, v = Math.hypot(b.vx, b.vy, b.vz) || 1, to = b.rope ? anchorOf(b.rope.g) : null, face = S.sad > 0 ? 'hurt' : S.glad > 0 ? 'happy' : 'open';
    // up is toward the rope while he swings, and a little against his speed while he flies
    if (to) B.set(to[0] - b.x, to[1] - b.y, to[2] - b.z).normalize().lerp(UP, 0.25).normalize(); else B.set(-b.vx / v * 0.2, 1, -clamp(b.vy / v, -1, 1) * 0.55 * (b.floor ? 0 : 1) - (b.floor ? 0 : 0.25)).normalize(); if (S.spin > 0) { const a = ease(1 - S.spin) * TAU; B.set(0, Math.cos(a), -Math.sin(a)); } S.up.lerp(B, S.spin > 0 ? 1 : 1 - Math.exp(-11 * (dt || 0.016))).normalize();
    FWD.set(b.vx, 0, Math.min(b.vz, -2)).normalize(); if (S.spin > 0) { const a = ease(1 - S.spin) * TAU; FWD.set(0, -Math.sin(a), -Math.cos(a)); } FWD.addScaledVector(S.up, -FWD.dot(S.up)).normalize(); SIDE.crossVectors(S.up, FWD); M.makeBasis(SIDE, S.up, FWD); Q.setFromRotationMatrix(M); r.group.quaternion.copy(Q); r.group.position.set(b.x - S.up.x * MID, b.y - S.up.y * MID, b.z - S.up.z * MID); r.group.scale.setScalar(1.3);
    let p, rate = 14; if (to) { const u = clamp(-b.vy / 26, -1, 1), kick = 0.5 + 0.5 * u, k = b.rope.g.side > 0 ? 0 : 1, hands = [[0.40, 0.5, -0.24], [-0.40, 0.5, -0.24]]; hands[k] = [k ? -0.14 : 0.14, 1.52, 0.08]; hands[1 - k] = [k ? 0.42 : -0.42, 0.72, -0.1 + 0.3 * kick]; p = pose({ lean: 0.1, look: [-0.1, k ? -0.2 : 0.2, 0], hands, feet: [[0.12, 0.10 + 0.1 * kick, lerp(-0.34, 0.36, kick)], [-0.12, 0.16, lerp(-0.18, 0.2, kick)]], toes: [-0.6, -0.6] }); rate = 12; }
    else if (b.floor) p = Poses.run(S.pace); else if (S.spin > 0) p = pose({ sink: 0, hands: [[0.3, 0.36, 0.3], [-0.3, 0.36, 0.3]], feet: [[0.12, 0.3, 0.22], [-0.12, 0.3, 0.22]] }); else p = mixPose(pose({ look: [-0.35, 0, 0], hands: [[0.62, 0.86, -0.12], [-0.62, 0.86, -0.12]], feet: [[0.13, 0.08, -0.28], [-0.13, 0.12, -0.16]], toes: [-0.7, -0.7] }), Poses.air(-1), clamp(-b.vy / 30, 0, 1));
    r.set(p, dt, { face, rate }); r.dress(dt, { wind: [-b.vx * 2.2, -b.vy * 1.6 + 6, -b.vz * 2.4], pull: 9, drag: 0.05 });
    // the rope, straight when it is tight and hanging when it is loose
    let n = 0; if (to) { const k = b.rope.g.side > 0 ? 0 : 1; r.hand(k, A); const out = ease(b.rope.t / 0.09), far = Math.hypot(to[0] - A.x, to[1] - A.y, to[2] - A.z), slack = Math.max(0, b.rope.len - (b.rope.far || b.rope.len)), sag = Math.sqrt(slack * far) * 0.42; const at = (u) => [lerp(A.x, to[0], u * out), lerp(A.y, to[1], u * out) - sag * 4 * u * (1 - u), lerp(A.z, to[2], u * out)]; for (let q = 0; q < 16; q++) { const f = at(q / 16), t = at((q + 1) / 16); B.set(t[0] - f[0], t[1] - f[1], t[2] - f[2]); const l = B.length() || 1e-4; Q2.setFromUnitVectors(UP, B.divideScalar(l)); M.compose(FWD.set(...f), Q2, SIDE.set(1, l * 1.01, 1)); s.cords.setMatrixAt(n++, M); } } s.cords.count = n; s.cords.instanceMatrix.needsUpdate = true;
  }
  function render(ctx, S, P) {
    const s = open(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); return; }
    look(s, S); giraffes(s, S); hero(s, S); const b = S.bot; S.trees.forEach((t, k) => { M.makeRotationY(k * 1.7); M.scale(A.setScalar(t.size)); M.setPosition(t.x, 0, t.z); s.trees.setMatrixAt(k, M); }); s.trees.instanceMatrix.needsUpdate = true;
    const f = s.flies.instanceMatrix.array; S.flies.forEach((e, k) => f.set([e.x, e.y, e.z, e.ph, e.way, e.size, e.size, 13 + (k % 5), ...TONES[k % 5], 0, 0, 0, 0, 1], k * 16)); for (let k = 0; k < S.flies.length; k++) f[k * 16 + 5] = 0, f[k * 16 + 6] = S.flies[k].size; s.flies.count = S.flies.length; s.flies.instanceMatrix.needsUpdate = true;
    s.dots.begin(); for (const e of S.bits) s.dots.put(e.x, e.y, e.z, e.r * (1 + e.t * e.grow), e.tint, (1 - e.t / e.long) * e.a, e.kind, { solid: e.solid, turn: e.turn || 0 }); s.dots.end(); s.lines.begin(); const rush = clamp((Math.hypot(b.vx, b.vy, b.vz) - 30) / 25, 0, 1); for (let k = 0; k < 26; k++) { const a = U.hash(k, 3) * TAU, q = 5 + 9 * U.hash(k, 4), z = b.z - 60 + ((U.hash(k, 5) * 70 + S.t * 40) % 70); s.lines.put([b.x + Math.cos(a) * q, b.y + 2 + Math.sin(a) * q, z], [b.x + Math.cos(a) * q, b.y + 2 + Math.sin(a) * q, z - 5], 1.4, light('#ffe2b0'), 0.28 * rush); }
    s.lines.end();
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.42, expose: 0.92, time: S.t }); S.lag = 0;
  }

  // ---------------------------------------------------------------- the map
  const MAP = { y: VIEW + 8, h: H - VIEW - 16 };
  function map(ctx, S, P) {
    const b = S.bot, mid = MAP.y + MAP.h / 2, k = 3.35, px = (z) => 150 + (b.z - z) * 3.9, py = (x) => mid + clamp(x, -18, 18) * k * 0.9; ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.save(); ctx.beginPath(); ctx.roundRect(8, MAP.y, W - 16, MAP.h, 12); ctx.clip(); ctx.fillStyle = '#2a1b14'; ctx.fillRect(8, MAP.y, W - 16, MAP.h); ctx.fillStyle = '#4a2f1f'; ctx.fillRect(8, mid - 20, W - 16, 40);
    for (const g of S.herd) { const x = px(g.z), y = py(g.side * LANE), on = b.rope?.g === g; ctx.fillStyle = on ? '#ffd79a' : '#c98a4c'; ctx.beginPath(); ctx.ellipse(x, y, 22, 9, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.moveTo(x + 16, y); ctx.lineTo(x + 34, y); ctx.stroke(); ctx.fillStyle = '#7d4a22'; for (const [dx, dy] of [[-12, -2], [-3, 3], [5, -3], [13, 2]]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.8, 0, TAU); ctx.fill(); } U.circle(ctx, px(anchorOf(g)[2]), py(anchorOf(g)[0]), 4.5, SCARVES[g.k % SCARVES.length]); }
    const trace = (pts, tone, wide, dash = []) => { ctx.strokeStyle = tone; ctx.lineWidth = wide; ctx.lineJoin = 'round'; ctx.setLineDash(dash); ctx.beginPath(); pts.forEach(([x, z], q) => ctx[q ? 'lineTo' : 'moveTo'](px(z), py(x))); ctx.stroke(); ctx.setLineDash([]); };
    if (S.ghost && P.pivot >= 25) { const g = S.ghost.path; trace(g.map((p) => [p[0], p[2]]), C.bad, 4, [7, 6]); if (S.ghost.end === 'bonk') { const [x, , z] = g[g.length - 1]; ctx.strokeStyle = C.bad; ctx.lineWidth = 4; ctx.beginPath(); for (const q of [-1, 1]) { ctx.moveTo(px(z) - 7, py(x) - 7 * q); ctx.lineTo(px(z) + 7, py(x) + 7 * q); } ctx.stroke(); } }
    if (S.path.length > 1) trace([...S.path, [b.x, b.z]], '#7fe3ff', 4); if (b.rope) { const a = anchorOf(b.rope.g), p = pivotOf(b, P); ctx.strokeStyle = '#fff1cf'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(px(b.z), py(b.x)); ctx.lineTo(px(a[2]), py(a[0])); ctx.stroke(); ctx.strokeStyle = C.yellow; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(px(p[2]), py(p[0]), 7.5, 0, TAU); ctx.stroke(); }
    U.circle(ctx, px(b.z), py(b.x), 7, '#e8443a'); U.circle(ctx, px(b.z), py(b.x), 3.5, '#eaf6ff'); ctx.restore();
  }

  // ---------------------------------------------------------------- the world moves on
  const SONG = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
  const fly = (S, z) => ({ x: 2.4 * Math.sin(z * 0.045) + (S.random() - 0.5) * 2.4, y: 9 + 4.2 * Math.sin(z * 0.075) + (S.random() - 0.5) * 3, z, ph: S.random() * 6, way: S.random() * 6, size: 0.34 + 0.14 * S.random(), a: S.random() * TAU, r: 1.9 + S.random() * 2.2, on: false, late: 1.6 + S.random() * 3, gone: 0 });
  const puff = (S, x, y, z, n, much = 1) => { for (let k = 0; k < n; k++) { const a = S.random() * TAU; S.bits.push({ x: x + Math.cos(a) * 0.5, y: y + 0.2, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * 3 * much, vy: 1 + 2 * S.random(), vz: Math.sin(a) * 3 * much, t: 0, long: 0.7 + 0.5 * S.random(), r: 0.6 * much, grow: 2, tint: light('#e8a468', 0.8), a: 0.4, kind: DOT.puff, solid: 0.9, turn: a }); } };
  function lose(S, share) { let n = 0; for (const e of S.flies) if (e.on && S.random() < share) { e.on = false; e.gone = 2.2; e.vx = (S.random() - 0.5) * 18; e.vy = 5 + 8 * S.random(); e.vz = -10 - 26 * S.random(); n++; } S.count -= n; return n; }
  function tell(S, P) {
    const b = S.bot, what = b.told; if (!what) return; const say = (text, tone) => { S.note = { text, tone, t: 0 }; };
    if (what === 'tie') { S.swings++; b.rope.g.ring = 1; S.ghost = honest({ ...b, rope: null }, S.herd, P); if (S.sound) { const f = SONG[(S.swings * 2) % SONG.length]; Sound.tone(f, { loud: 0.12, long: 1.4, parts: [[1, 1, 1], [2.76, 0.4, 0.5], [5.4, 0.2, 0.25]], pan: b.rope.g.side * 0.5 }); Sound.hiss({ loud: 0.12, long: 0.16, low: 900, high: 4200 }); } }
    else if (what === 'fly') { const v = Math.hypot(b.vx, b.vy, b.vz); if (b.vy > 14 && v > 26) S.spin = 1; if (S.sound) Sound.hiss({ loud: 0.16, long: 0.45, low: 500, high: 1800 }); }
    else if (what === 'jerk') { S.cam.shake = 0.8; say('The rope snaps tight', C.bad); S.sad = 0.6; if (S.sound) Sound.tone(120, { loud: 0.3, long: 0.2, type: 'triangle', slide: 0.5 }); }
    else if (what === 'bonk') { const n = lose(S, 0.5); S.cam.shake = 1; S.sad = 1.1; b.hit.shake = 1; b.hit.ring = 1; say(n ? `Bonk! −${n}` : 'Bonk!', C.bad); puff(S, b.x, b.y, b.z, 8); if (S.sound) { Sound.tone(150, { loud: 0.35, long: 0.25, slide: 0.45 }); Sound.tone(250, { loud: 0.12, long: 0.7, type: 'sawtooth', slide: 0.6, wait: 0.1 }); } }
    else { const n = lose(S, 0.3); S.cam.shake = 0.5; puff(S, b.x, 0, b.z, 12, 1.3); if (what === 'drag') say('Feet on the ground', C.bad); else if (n) say(`−${n}`, C.bad); if (S.sound) Sound.hiss({ loud: 0.25, long: 0.35, low: 120, high: 600 }); }
  }
  function world(S, P, hold, steer, dt) {
    const b = S.bot; live(b, S.herd, P, hold, steer, dt); tell(S, P); for (const g of S.herd) { g.z -= WALK * dt; g.pace += dt * 1.75; g.shake = Math.max(0, g.shake - dt); g.ring = Math.max(0, g.ring - dt * 0.7); if (g.z > b.z + 44) g.z -= GAP * SIDES; } for (const g of S.kids) { g.z -= WALK * dt; g.pace += dt * 2.9; if (g.z > b.z + 30) g.z -= KIDS * 44; }
    for (const e of S.flies) {
      if (e.on) { e.a += dt * (1.2 + e.r * 0.3); const lag = 1 - Math.exp(-(9 + e.late) * dt), tx = b.x + Math.cos(e.a) * e.r + b.vx * 0.09, ty = b.y + 0.9 + Math.sin(e.a) * e.r * 0.8, tz = b.z - 1.2 + Math.sin(e.a * 0.7 + e.ph) * 1.8 + b.vz * 0.09; e.x += (tx - e.x) * lag; e.y += (Math.max(0.6, ty) - e.y) * lag; e.z += (tz - e.z) * lag; e.way = toward(e.way, 0, 4, dt); }
      else if (e.gone > 0) { e.gone -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; if (e.gone <= 0) S.lost = true; }
      else { e.y += Math.sin(S.t * 3 + e.ph) * dt * 0.8; e.way += dt * 0.7; if (Math.hypot(e.x - b.x, (e.y - b.y) * 0.8, e.z - b.z) < 3.6 && !b.sore) { e.on = true; S.count++; S.best = Math.max(S.best, S.count); S.glad = 0.5; S.got = 1; if (S.sound && S.t - S.rang > 0.07) { S.rang = S.t; Sound.tone(SONG[S.count % SONG.length] * 2, { loud: 0.05, long: 0.3 }); } } }
    }
    if (b.z < -LOOP) { b.z += LOOP; S.base += LOOP; for (const list of [S.herd, S.kids, S.flies, S.trees, S.bits]) for (const e of list) e.z += LOOP; for (const p of S.path) p[1] += LOOP; if (S.ghost) for (const p of S.ghost.path) p[2] += LOOP; S.next += LOOP; S.moved = true; }
  }
  function settle(S, dt) {
    const b = S.bot; S.path.push([b.x, b.z]); while (S.path.length && S.path[0][1] > b.z + 45) S.path.shift(); if (S.path.length > 400) S.path.shift();
    // new butterflies ahead, and the oldest friends make room for them
    while (S.next > b.z - 170) { S.next -= 4.6; const spare = S.flies.findIndex((e) => !e.on && (e.z > b.z + 10 || (e.gone < 0 && e.vx !== undefined))); const e = fly(S, S.next); if (S.flies.length < FLIES) S.flies.push(e); else if (spare >= 0) S.flies[spare] = e; else { const old = S.flies.findIndex((q) => q.on); if (old >= 0) S.flies[old] = e; } }
    for (const t of S.trees) if (t.z > b.z + 20) t.z -= 330; for (const e of S.bits) { e.t += dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; } S.bits = S.bits.filter((e) => e.t < e.long);
    if (b.y < MID + 0.05 && Math.hypot(b.vx, b.vz) > 9 && S.random() < 0.5) puff(S, b.x, 0, b.z, 1, 0.8); for (const g of S.herd) if (Math.sin(g.pace) > 0.99 && g.z > b.z - 70 && S.random() < 0.3) puff(S, g.side * LANE + 1.6, 0, g.z - 4, 2, 1.4);
    S.pace += Math.hypot(b.vx, b.vz) * dt * 0.95; S.spin = Math.max(0, S.spin - dt * 2.1); if (b.rope || b.floor) S.spin = 0; S.sad = Math.max(0, S.sad - dt); S.glad = Math.max(0, S.glad - dt); S.got = toward(S.got, 0, 6, dt); if (S.ghost) S.ghost.t += dt; if (S.note && (S.note.t += dt) > 1.4) S.note = null;
  }
  function advance(S, P, hold, steer, dt) { S.acc = Math.min(S.acc + dt, 0.1); while (S.acc >= STEP - 1e-6) { S.acc -= STEP; world(S, P, typeof hold === 'function' ? hold() : hold, steer, STEP); } settle(S, dt); }

  define('grappling-hooks-and-ropes', {
    h: H, fidelity: 'playable',
    hint: 'Hold to throw the rope and swing. Let go on the way up. The scarf is where the rope is tied, and the yellow ring is where it really hangs from. Drag the first slider to 0 % and try to stay between the giraffes.',
    modelNote: 'The moved pivot, the shortening, the taut rope, 120 steps a second and a limit on ground speed only are from the talk about Marvel’s Spider-Man, and ten times gravity is from Spider-Man 2. The numbers behind them are ours, and so is a push forward that keeps the swing going. The real game also chooses where to tie the rope by looking at the buildings.',
    params: [
      { k: 'pivot', label: 'Pivot moved from the neck to the path', min: 0, max: 100, step: 5, v: 100, unit: ' %' },
      { k: 'short', label: 'Rope gets shorter to clear the ground', type: 'bool', v: true },
      { k: 'taut', label: 'Rope stays tight', type: 'bool', v: true },
      { k: 'grav', label: 'Gravity', min: 1, max: 14, step: 1, v: 10, unit: '× Earth' },
      { k: 'sound', label: 'Sound', type: 'bool', v: true },
    ],
    play: { controls: 'hold Space or press to swing, let go to fly, arrows steer', tap: 'Space' },
    init(P) {
      open(); const S = { t: 0, lag: 0, acc: 0, base: 0, random: U.rng(8), bot: { x: 0.6, y: 12, z: 0, vx: 0, vy: 0, vz: -26, rope: null, held: false, floor: false, drag: false, sore: 0, last: 1, told: null }, herd: [], kids: [], flies: [], trees: [], bits: [], path: [], ghost: null, next: 0, count: 0, best: 0, swings: 0, pace: 0, spin: 0, sad: 0, glad: 0, got: 0, rang: 0, note: null, sound: false, mine: false, up: T && V(0, 1, 0), cam: { x: 0, y: 12, yaw: 0, wide: 0.6, shake: 0, roll: 0 } };
      for (let k = 0; k < N; k++) { const side = k % 2 ? 1 : -1; S.herd.push({ k, side, x: side * LANE, size: 1, z: 30 - k * GAP / 2, pace: k * 1.9, yaw: 0, nod: 0, shake: 0, ring: 0 }); } for (let k = 0; k < KIDS; k++) S.kids.push({ k, side: k % 2 ? 1 : -1, x: (k % 2 ? 1 : -1) * (20 + 9 * U.hash(k, 2)), size: 0.36 + 0.14 * U.hash(k, 5), z: 10 - k * 44, pace: k * 2.3, yaw: 0, nod: 0, shake: 0, ring: 0 }); for (let k = 0; k < TREES; k++) S.trees.push({ x: (k % 2 ? 1 : -1) * (30 + 60 * U.hash(k, 7)), z: 10 - k * 20.6, size: 0.9 + 0.7 * U.hash(k, 9) });
      const Q0 = { ...P, pivot: 100, short: true, taut: true, grav: 10 }; for (let k = 0; k < 250; k++) { S.t += 1 / 60; S.lag = 1 / 60; advance(S, Q0, () => pilot(S.bot), 0, 1 / 60); if (stage) { look(stage, S); } } S.lag = 0; S.note = null; return S;
    },
    update(S, dt, P, I) {
      const m = I.mouse, b = S.bot; S.t += dt; S.lag += dt; S.mine = !I.auto; const press = I.keys.has('Space') || I.keys.has('ArrowUp') || I.keys.has('KeyW') || (m.down && m.inside); if (S.mine && P.sound && (press || m.down)) Sound.wake(); S.sound = P.sound && S.mine && Sound.ready;
      const steer = (I.keys.has('ArrowRight') || I.keys.has('KeyD') ? 1 : 0) - (I.keys.has('ArrowLeft') || I.keys.has('KeyA') ? 1 : 0); if (S.mine) { S.hold = press; advance(S, P, press, steer, dt); } else advance(S, P, () => (S.hold = pilot(b)), 0, dt);
    },
    draw(ctx, S, P) {
      render(ctx, S, P); if (!stage) { ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, H - VIEW); return; } const b = S.bot;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip(); ctx.lineCap = 'round';
      if (S.ghost && P.pivot >= 25) { const g = S.ghost.path, near = stage.camera.position.z - 2; ctx.globalAlpha = clamp(3 - S.ghost.t * 1.6, 0, 1); for (const [tone, wide] of [['#5a1038', 8], [C.bad, 4.5]]) { ctx.strokeStyle = tone; for (let k = 0; k + 1 < g.length; k += 2) if (g[k][2] < b.z - 2.5 && g[k + 1][2] < near) { const a = project(...g[k]), q = project(...g[k + 1]); ctx.lineWidth = wide; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } } ctx.globalAlpha = 1; }
      if (b.rope) { const p = pivotOf(b, P), [x, y, ok] = project(...p); if (ok && p[2] < stage.camera.position.z - 3) { const [hx, hy] = project(b.x, b.y + 1, b.z); for (const [tone, wide] of [['#3a1a30', 4], [C.yellow, 0]]) { ctx.strokeStyle = tone; ctx.lineWidth = 2.5 + wide * 0.6; ctx.setLineDash([1, 13]); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 5 + wide; ctx.beginPath(); ctx.arc(x, y, 13, 0, TAU); ctx.stroke(); } } } ctx.restore();
      pill(ctx, 12, 12, `      ${S.count}`, { size: 22 }); for (const k of [-1, 1]) { const f = 0.55 + 0.45 * Math.abs(Math.sin(S.t * (4 + 8 * S.got))); ctx.fillStyle = '#ff4fa0'; ctx.beginPath(); ctx.ellipse(39 + k * 7 * f, 28, 7.5 * f, 8, k * 0.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.ellipse(39 + k * 5.5 * f, 39, 5.5 * f, 6, -k * 0.4, 0, TAU); ctx.fill(); } pill(ctx, W - 12, 12, `${Math.round(Math.hypot(b.vx, b.vy, b.vz) * 3.6)} km/h`, { size: 20, align: 'right' });
      if (S.note) { ctx.globalAlpha = clamp((1.4 - S.note.t) * 4, 0, 1); pill(ctx, W / 2, 74, S.note.text, { size: 24, align: 'center', ink: S.note.tone }); ctx.globalAlpha = 1; }
      if (S.mine && !b.rope && b.floor && !S.note) pill(ctx, W / 2, 120, 'Hold to swing', { size: 22, align: 'center' });
      map(ctx, S, P); U.captions = [{ color: '#7fe3ff', caption: 'his path' }, { color: C.yellow, caption: 'where the rope really hangs from' }, ...(P.pivot >= 25 ? [{ color: C.bad, caption: 'the same swing, hung from the neck' }] : [])];
    },
  });
})();
