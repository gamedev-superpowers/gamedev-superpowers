// Blockouts. Testers run a level made of plain boxes, and it has three mistakes in it. Drag a box and the next tester
// tries the new version. When three in a row reach the end, the level gets its art. Move a box after that, and the
// finished pieces that stood on it are lost. The set comes from media/demo-art/levels.py.
// needs: levels
(() => {
  const { U, GL, Levels, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { NOISE, VERTEX, BUMP, SHADOW, FULL, OVER, soft, pill } = Levels;
  const W = U.W, H = 400, TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the rules: one runner, boxes and a roof, in metres
  const HALF = 0.3, TALL = 1.8, FALL = 20, STEP = 1 / 120, NEED = 3, DEEP = 2, SNAP = 0.25;
  const START = [{ x: -12, w: 3.5, top: 0 }, { x: -3, w: 3, top: 0.25 }, { x: 0.25, w: 6, top: 2.25, roof: { x: 1.25, w: 3.5, clear: 1.5 } }, { x: 9, w: 3.5, top: 1.25 }];
  const copy = (boxes) => boxes.map((b) => ({ ...b, roof: b.roof && { ...b.roof } }));
  const right = (b) => b.x + b.w;

  function step(world, r, dt) {
    const was = r.y; let x = r.x + (r.still ? 0 : world.speed) * dt;
    r.hit = '';
    for (const b of world.boxes) {
      if (x + HALF > b.x && r.x + HALF <= b.x + 0.02 && r.y < b.top - 0.02) { if (b.top - r.y <= 0.35 && r.vy <= 0) r.y = b.top; else { x = b.x - HALF; r.hit = 'wall'; } }
      if (!b.roof) continue;
      const left = b.x + b.roof.x, low = b.top + b.roof.clear;
      if (x + HALF > left && x - HALF < left + b.roof.w && r.y + TALL > low + 0.001 && r.y < low + 0.5) {
        if (r.x + HALF <= left + 0.02) { x = left - HALF; r.hit = 'head'; } else { r.vy = Math.min(r.vy, 0); r.y = Math.min(r.y, low - TALL); }
      }
    }
    r.x = x; r.vy -= FALL * dt; r.y += r.vy * dt; r.ground = false;
    world.boxes.forEach((b, i) => { if (x + HALF > b.x && x - HALF < right(b) && b.top <= was + 0.02 && r.y <= b.top) { r.y = b.top; r.vy = 0; r.ground = true; r.on = i; } });
  }

  // Every take-off point from one box, tried in the same simulation. room = how many metres of them reach the next box.
  function fly(world, i, x) {
    const r = { x, y: world.boxes[i].top, vy: Math.sqrt(2 * FALL * world.jump), on: i }, path = [[r.x, r.y]];
    for (let k = 0; k < 260; k++) {
      step(world, r, STEP * 2); if (k % 3 === 0) path.push([r.x, r.y]);
      if (r.hit || r.ground || r.y < -7) break;
    }
    return { path, ok: r.ground && r.on === i + 1 && !r.hit };
  }
  function plan(world, i) {
    const a = world.boxes[i], b = world.boxes[i + 1], gap = b.x - right(a), rise = b.top - a.top;
    if (gap <= 0.5 && rise <= 0.35) return { walk: true, room: 9, verdict: 'easy', path: [] };
    const good = [];
    for (let x = Math.max(a.x + 0.3, right(a) - 4); x < right(a) + HALF - 0.04; x += 0.1) if (fly(world, i, x).ok) good.push(x);
    const from = good[0], to = good[good.length - 1], room = good.length ? to - from + 0.1 : 0;
    const x = good.length ? (from + to) / 2 : rise > world.jump ? right(a) - 0.9 : right(a) + 0.15;
    return { at: x, room, high: rise > world.jump, verdict: !room ? 'no' : room < 0.9 ? 'tight' : 'easy', path: fly(world, i, x).path };
  }
  function survey(S) {
    S.plans = [0, 1, 2].map((i) => plan(S, i));
    S.low = S.boxes.some((b) => b.roof && b.roof.clear < TALL);
    S.fine = !S.low && S.plans.every((p) => p.verdict === 'easy');
  }
  // How far a box may go: never into its neighbours.
  function moveBox(S, i, x, top) {
    const b = S.boxes[i], snap = (v) => Math.round(v / SNAP) * SNAP;
    b.x = clamp(snap(x), i ? right(S.boxes[i - 1]) : -12, i < 3 ? S.boxes[i + 1].x - b.w : 9.5); b.top = clamp(snap(top), -1.5, 3.25);
  }
  // The smallest change that makes the first bad place comfortable. The page uses it when it plays by itself.
  function repair(S) {
    const low = S.boxes.findIndex((b) => b.roof && b.roof.clear < TALL), bad = S.plans.findIndex((p) => p.verdict !== 'easy');
    if (low >= 0 && (bad < 0 || bad >= low)) return { box: low, roof: true, clear: 2.25 };
    if (bad < 0) return null;
    let best = null;
    for (const box of [bad + 1, bad]) for (let dx = -3; dx <= 3; dx += SNAP) for (let dy = -2.5; dy <= 2.5; dy += SNAP) {
      const world = { ...S, boxes: copy(S.boxes) }, b = world.boxes[box], cost = Math.abs(dx) + Math.abs(dy) + (dx && dy ? 0.4 : 0) + (box === bad ? 1 : 0);
      if (best && cost >= best.cost) continue;
      moveBox(world, box, b.x + dx, b.top + dy);
      if (world.boxes[box].x !== b.x || plan(world, bad).room < 1.3) continue;
      if (box === bad && bad && plan(world, bad - 1).room < 1.3) continue;
      best = { box, x: b.x, top: b.top, cost };
    }
    return best;
  }

  // ---------------------------------------------------------------- what stands on every box once the level is finished: part, x, y, z, turn, size
  const CROWD = {};
  function dressing(boxes) {
    const list = [], put = (box, part, x, y, z, o = {}) => list.push({ box, part, px: x, py: y, pz: z, ry: 0, s: [1, 1, 1], ...o, state: 0, t: 0 });
    boxes.forEach((b, i) => {
      const n = Math.round(b.w), wide = b.w / n;
      for (let k = 0; k < n; k++) for (const z of [1.76, -1.76]) put(i, U.hash(k, i, z > 0 ? 1 : 2) < 0.6 ? 'capa' : 'capb', (k + 0.5) * wide, 0.035, z, { s: [wide * 1.005, 1, 1], ry: U.hash(k, i, 5) < 0.5 ? 0 : Math.PI });
      for (const x of [0.2, b.w - 0.2]) put(i, 'quoin', x, -0.22, 1.80, { s: [0.95, 1, 1] });
      for (let k = 0; k < n; k++) { if (U.hash(k, i, 7) < 0.62) put(i, 'vine', (k + 0.5) * wide, 0.02, 2.06, { s: [0.9, 0.7 + 0.7 * U.hash(k, i, 8), 1] }); put(i, 'tuft', (k + U.hash(k, i, 9)) * wide, 0.03, -1.25 - 0.4 * U.hash(k, i, 3), { ry: k * 2, s: [1.2, 1.2, 1.2] }); if (U.hash(k, i, 12) < 0.5) put(i, 'tuft', (k + 0.4) * wide, 0.03, 1.55, { ry: k, s: [0.8, 0.7, 0.8] }); }
      for (let k = 0; k < 3; k++) put(i, 'rubble', b.w * U.hash(k, i, 14), -1.2 - 2.2 * U.hash(k, i, 15), 1.94, { ry: k * 1.7, s: [0.9, 0.8, 0.6] });
    });
    const banner = (box, x) => put(box, 'banner', x, 0, -1.55);
    put(0, 'maple', 1.15, 0, -1.25, { s: [1.12, 1.12, 1.12] }); put(0, 'lantern', 2.35, 0, -1.25); banner(0, 2.95); put(0, 'lion', 0.42, 0, 1.28, { ry: -1.2, s: [0.55, 0.55, 0.55] });
    banner(1, 0.35); put(1, 'lantern', 2.45, 0, -1.25); put(1, 'pine', 2.98, -1.3, 1.1, { ry: -0.5, s: [0.55, 0.62, 0.62] });
    put(2, 'lantern', 0.55, 0, -1.25); put(2, 'lantern', 5.4, 0, -1.25); put(2, 'pine', 5.95, -1.7, 1.0, { ry: -0.35, s: [1.05, 1.05, 1.05] });
    put(3, 'lion', 0.42, 0, -1.2, { ry: -2.3, s: [0.85, 0.85, 0.85] }); put(3, 'frame', 2.1, 0, 0, { ry: Math.PI / 2, s: [0.92, 1, 0.92] }); put(3, 'bell', 2.1, 2.74, 0);
    const { roof } = boxes[2], n = Math.round(roof.w), wide = roof.w / n, up = (part, x, y, z, o) => put(2, part, roof.x + x, y, z, { roof: true, ...o });
    for (let k = 0; k < n; k++) { up('beam', (k + 0.5) * wide, 0, 0, { s: [wide, 1, 1] }); up('roof', (k + 0.5) * wide, 0.36, 0, { s: [wide, 1, 1] }); }
    up('tip', roof.w, 0.36, 0); up('tip', 0, 0.36, 0, { ry: Math.PI });
    for (const x of [0.16, roof.w - 0.16]) for (const z of [-1.55, 1.55]) { up('post', x, 0, z, { post: true }); up('foot', x, 0, z, { floor: true, s: [0.8, 0.8, 0.8] }); up('ring', x, -0.12, z); }
    for (const x of [-0.42, roof.w + 0.42]) up('hung', x, 0.42, 2.05);
    // little flags on a cord, from one box to the next
    const ends = [[[0, 2.95, 3.5, -1.55], [1, 0.35, 3.5, -1.55]], [[1, 0.35, 3.5, -1.55], [2, 0.75, 3.1, -1.2, true]], [[2, 5.2, 3.1, -1.2, true], [3, 1.0, 3.75, -0.7]]];
    ends.forEach((rope, j) => { for (let k = 0; k < 13; k++) { list.push({ box: rope[0][0], other: rope[1][0], part: 'cord', rope, u: k / 13, state: 0, t: 0 }); if (k) list.push({ box: rope[0][0], other: rope[1][0], part: 'pennant', rope, u: k / 13, tone: (k + j) % 5, state: 0, t: 0 }); } });
    for (const p of list) CROWD[p.part] = Math.max(CROWD[p.part] || 0, list.filter((q) => q.part === p.part).length);
    return list;
  }
  const TONES = ['#e8503a', '#f3b23f', '#f4ead2', '#4f93a8', '#6f9f5a'].map((c) => new T.Color(c));

  // ---------------------------------------------------------------- shaders
  // Left of uWave everything is finished, right of it everything is grey.
  const AIR = `${NOISE}
    uniform vec3 uSun, uEye; uniform float uWave, uTime; uniform vec2 uSize;
    float finished() { return step(gl_FragCoord.x / uSize.x, uWave); }
    vec3 haze(float a, float x) { return mix(vec3(0.165, 0.195, 0.225), mix(vec3(0.80, 0.33, 0.13), vec3(0.24, 0.20, 0.33), smoothstep(0.0, 0.80, x)), a); }
    vec3 air(vec3 c, vec3 p, float a) {
      float x = gl_FragCoord.x / uSize.x, far = max(0.0, 6.0 - p.z), low = smoothstep(-1.5, -8.5, p.y + 1.6 * (noise(vec2(p.x * 0.25 + uTime * 0.05, p.y * 0.4)) - 0.5));
      float t = 1.0 - exp(-max(far - 9.0, 0.0) * mix(0.022, 0.0105, a)); return mix(c, haze(a, x), clamp(t + low * (1.0 - t), 0.0, 1.0));
    }`;
  const SURFACE = `${AIR} ${BUMP} ${SHADOW}
    varying vec3 vAt, vOwn, vNormal, vPaint, vTint; varying float vLight, vKind;
    uniform vec4 uBox; uniform vec3 uRole; uniform float uHot, uFlat, uFront;
    // rows of cut stone: x = height of the face, y = a number for each stone
    vec2 masonry(vec2 p, float high) {
      float row = floor(p.y / high); vec2 q = vec2(p.x / (high * 1.9) + hash(vec2(row, 3.0)) * 7.0, p.y / high); vec2 id = vec2(floor(q.x), row), f = fract(q);
      float cut = 0.25 + 0.5 * hash(id + 9.0); if (hash(id + 4.0) > 0.45) { id.x += f.x < cut ? 0.0 : 0.37; f.x = f.x < cut ? f.x / cut : (f.x - cut) / (1.0 - cut); } else cut = 1.0;
      vec2 edge = min(f, 1.0 - f) * vec2(high * 1.9 * cut, high); float d = min(edge.x, edge.y);
      return vec2(smoothstep(0.0, 0.055, d + 0.02 * (noise(p * 9.0) - 0.5)), hash(id + 1.7));
    }
    void main() {
      #ifdef GONE
        if (gl_FragCoord.x / uSize.x < uFront) discard;
      #endif
      if (uFlat > 0.5) { gl_FragColor = vec4(1.0); return; }
      vec3 N = normalize(vNormal), V = normalize(cameraPosition - vAt), base = vPaint; if (dot(N, V) < 0.0) N = -N;
      float a = finished(), ao = vLight, metal = 0.0, own = 0.0, thin = 0.0, gloss = 0.12, kind = floor(vKind + 0.5);
      vec3 face = N;
      #ifdef BOX
        a = step(gl_FragCoord.x / uSize.x, uFront);
        vec3 b = vec3(vAt.x - uBox.x, uBox.y - vAt.y, vAt.z); vec2 p = abs(N.x) > 0.5 ? b.zy : abs(N.y) > 0.5 ? b.xz : b.xy;
        if (a > 0.5) {
          vec2 m = masonry(p + uBox.x * 0.0, abs(N.y) > 0.5 ? 1.0 : 0.78); float grain = cloudy(p * 2.6 + m.y * 31.0);
          base = mix(vec3(0.235, 0.215, 0.20), vec3(0.335, 0.30, 0.26), m.y) * (0.58 + 0.85 * grain);
          float moss = smoothstep(0.42, 0.75, cloudy(vAt.xy * 0.75 + vAt.z) + 0.25 * smoothstep(1.4, 0.0, b.y)); base = mix(base, vec3(0.085, 0.12, 0.045) * (0.6 + grain), moss * 0.75);
          base *= 0.62 + 0.38 * m.x; base *= 1.0 - 0.45 * smoothstep(0.35, 0.8, noise(vec2(p.x * 2.4, p.y * 0.35))) * step(abs(N.y), 0.5);
          N = bump(vAt, N, m.x * 0.045 + grain * 0.05 + m.y * 0.03, 1.0); ao = 0.55 + 0.45 * m.x;
        } else {
          vec2 w = fwidth(p), g = abs(fract(p - 0.5) - 0.5) / w, h = abs(fract(p * 4.0 - 0.5) - 0.5) / (w * 4.0); float line = 1.0 - min(min(g.x, g.y), 1.0), fine = 1.0 - min(min(h.x, h.y), 1.0);
          vec2 cell = floor(p); base = uRole * (abs(N.y) > 0.5 ? 1.0 : 0.62) * (0.92 + 0.08 * mod(cell.x + cell.y, 2.0)); base = mix(base, base * 1.35 + 0.10, max(line * 0.85, fine * 0.16)); ao = 1.0;
        }
        base = mix(base, base * 1.25 + vec3(0.30, 0.07, 0.04), uHot * (0.55 + 0.2 * sin(uTime * 7.0)));
      #else
        a = vTint.x > 1.5 ? 1.0 : vTint.x < -0.5 ? 0.0 : a;
        #ifdef FIGURE
          a = vTint.x; base = mix(mix(vec3(1.0, 0.24, 0.07), vec3(1.0, 0.80, 0.16), vTint.z) * (0.55 + 0.75 * dot(base, vec3(0.4))), base, a); base = mix(base, vec3(1.0, 0.10, 0.18), vTint.y);
        #endif
        #ifdef FAR
          if (a < 0.5) { if (kind == 3.0) discard; base = vec3(0.15); } else base *= vec3(0.62, 0.60, 0.70); ao = mix(ao, 1.0, 0.2);
        #endif
        #ifdef TINTED
          base *= vTint; a = 1.0;
        #endif
        if (a > 0.5) {
          if (kind == 1.0) { metal = 1.0; gloss = 0.9; }
          else if (kind == 2.0) { own = 1.0; }
          else if (kind == 3.0) { thin = 0.75; base *= 0.8 + 0.4 * noise(vOwn.xy * 30.0); }
          else if (kind == 4.0) { thin = 0.6; }
          else if (kind == 5.0) { float s = cloudy(vOwn.xz * 3.0 + vOwn.y * 4.0); base *= 0.62 + 0.8 * s; base = mix(base, vec3(0.20, 0.23, 0.08), smoothstep(0.45, 0.75, s) * smoothstep(0.1, 0.8, N.y) * 0.65); N = bump(vAt, N, s * 0.05, 1.0); }
          else if (kind == 6.0) { gloss = 0.5; base *= 0.7 + 0.7 * noise(vec2(floor(vOwn.x * 10.0 + 0.5), floor(vOwn.z * 7.0) + floor(vOwn.y * 5.0))); }
          else base *= 0.86 + 0.28 * noise(vOwn.xy * 14.0 + vOwn.z * 9.0);
        }
      #endif
      float shade = 1.0;
      #ifndef FAR
        shade = sunlit(vAt, face);
      #endif
      float nl = dot(N, uSun), up = N.y * 0.5 + 0.5; vec3 half_ = normalize(uSun + V);
      vec3 sun = mix(vec3(1.35, 1.33, 1.28), vec3(3.5, 2.15, 1.10), a), sky = mix(mix(vec3(0.40, 0.42, 0.46), vec3(0.62, 0.68, 0.76), up), mix(vec3(0.42, 0.24, 0.20), vec3(0.42, 0.50, 0.78), up), a);
      vec3 c = base * (sky * ao * ao + sun * shade * (max(nl, 0.0) + thin * max(-nl, 0.0)) * mix(1.0, ao, 0.5)) * (1.0 - metal * 0.35);
      c += mix(vec3(0.04), base * 1.6, metal) * sun * shade * pow(max(dot(N, half_), 0.0), mix(12.0, 60.0, gloss)) * gloss * 1.6 * a;
      c += a * mix(vec3(0.05), base, metal) * pow(1.0 - max(dot(N, V), 0.0), 4.0) * vec3(1.1, 0.7, 0.5) * ao;
      c += own * vPaint * vPaint * vec3(5.5, 4.2, 3.0) * (0.92 + 0.08 * sin(uTime * 9.0 + vAt.x * 4.0));
      #ifdef BOX
        float edge = abs(gl_FragCoord.x / uSize.x - uFront); c += vec3(3.0, 1.7, 0.5) * smoothstep(0.012, 0.0, edge) * step(0.0, uFront) * step(uFront, 1.0);
      #endif
      gl_FragColor = vec4(air(c, vAt, a), 1.0);
    }`;
  const SKY = `${AIR} varying vec2 vUv;
    float ridge(float x, float seed, float high) { return high * (0.55 * noise(vec2(x * 3.0, seed)) + 0.28 * abs(noise(vec2(x * 7.0, seed + 5.0)) * 2.0 - 1.0) + 0.12 * noise(vec2(x * 21.0, seed)) + 0.05 * noise(vec2(x * 60.0, seed))); }
    void main() {
      float a = finished(); vec2 p = vUv; vec3 c;
      if (a < 0.5) { c = mix(haze(0.0, p.x), vec3(0.040, 0.050, 0.064), smoothstep(0.30, 1.0, p.y)); }
      else {
        vec2 s = vec2((p.x - 0.13) * 1.6, p.y - 0.80); float d = length(s);
        c = mix(haze(1.0, p.x), mix(vec3(0.28, 0.27, 0.42), vec3(0.030, 0.085, 0.20), smoothstep(0.55, 1.0, p.y)), smoothstep(0.38, 0.86, p.y));
        c += vec3(1.5, 0.75, 0.28) * exp(-d * 3.4) + vec3(9.0, 6.5, 3.6) * smoothstep(0.052, 0.046, d);
        float cl = cloudy(vec2(p.x * 3.2 - uTime * 0.012, p.y * 9.0)), band = smoothstep(0.52, 0.78, cl + 0.16 * smoothstep(0.4, 0.75, p.y) - 0.10 * smoothstep(0.8, 1.0, p.y));
        c = mix(c, mix(vec3(0.42, 0.22, 0.30), vec3(1.7, 0.80, 0.42), smoothstep(0.55, 0.85, cloudy(vec2(p.x * 3.2 - uTime * 0.012 - 0.05, p.y * 9.0 + 0.35))) + 0.55 * exp(-d * 2.6)), band * 0.72);
        for (int k = 0; k < 3; k++) { float f = float(k), top = 0.50 - f * 0.045 + ridge(p.x + f * 3.7, f * 9.0 + 2.0, 0.24 - f * 0.03) - 0.05; vec3 tone = mix(haze(1.0, p.x), vec3(0.075, 0.085, 0.19), 0.30 + f * 0.18); c = mix(c, mix(tone, haze(1.0, p.x), smoothstep(top, top - 0.20, p.y)), smoothstep(0.0, 0.003, top - p.y)); }
      }
      float edge = abs(gl_FragCoord.x / uSize.x - uWave); c += vec3(2.2, 1.2, 0.4) * smoothstep(0.004, 0.0, edge);
      gl_FragColor = vec4(c, 1.0);
    }`;
  const MIST = `${AIR} varying vec2 vUv; uniform vec3 uLayer;
    void main() {
      float a = finished(), x = gl_FragCoord.x / uSize.x; vec2 p = vUv; float n = cloudy(vec2(p.x * uLayer.x + uTime * uLayer.y, p.y * 2.2 + uLayer.z));
      float k = smoothstep(0.30, 0.75, n + 0.35 * (0.62 - p.y)) * smoothstep(1.0, 0.55, p.y) * mix(0.55, 0.85, a);
      gl_FragColor = vec4(haze(a, x) * mix(1.0, 0.9 + 0.55 * n, a) * k, k);
    }`;
  const PUFF_VERTEX = 'varying vec2 vUv; varying vec3 vTone; varying float vA; void main() { vUv = uv * 2.0 - 1.0; vTone = instanceColor; vec4 p = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float s = length(instanceMatrix[0].xyz); vA = length(instanceMatrix[1].xyz); vec4 q = viewMatrix * p; q.xy += position.xy * s; gl_Position = projectionMatrix * q; }';
  const PUFF = 'varying vec2 vUv; varying vec3 vTone; varying float vA; void main() { float d = 1.0 - smoothstep(0.2, 1.0, length(vUv)), a = d * vA; gl_FragColor = vec4(vTone * a, vTone.r > 1.6 ? 0.0 : a); }';

  // ---------------------------------------------------------------- the stage, built once and shared by every copy of the demo
  let stage = null;
  const FAR_AWAY = [[-31, -44, 2.6, 0], [-20, -30, 1.7, 1], [-13, -62, 3.4, 2], [-4.5, -36, 1.6, 0], [4, -70, 3.7, 1], [10, -40, 2.1, 2], [19, -34, 1.9, 1], [26, -58, 3.6, 0], [35, -48, 2.9, 2], [-42, -74, 4.2, 1], [44, -80, 4.6, 2], [-24, -86, 4.4, 0], [15, -92, 4.6, 0]];
  const LIMBS = { torso: 1, head: 1, upper: 2, fore: 2, thigh: 2, shin: 2, scarf: 1 }, RUNNERS = 9;
  function build(art) {
    const film = Levels.studio({ shadow: matchMedia('(pointer: coarse)').matches ? 1024 : 2048 });
    const sun = new T.Vector3(-0.55, 0.66, 0.60).normalize();
    const uniforms = { uTime: { value: 0 }, uWind: { value: 0 }, uSun: { value: sun }, uEye: { value: new T.Vector3() }, uWave: { value: 0 }, uSize: { value: new T.Vector2() }, uFlat: { value: 0 },
      uShadow: { value: null }, uShadowView: { value: new T.Matrix4() }, uShadowSize: { value: film.shadowSize } };
    const skin = (defines = {}, more = {}) => new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, defines, side: T.DoubleSide, uniforms: { ...uniforms, uBox: { value: [0, 0, 1, 0] }, uRole: { value: new T.Color() }, uHot: { value: 0 }, uFront: { value: -9 }, ...more } });
    const scene = new T.Scene(), add = (m) => { m.frustumCulled = false; scene.add(m); return m; };
    const sky = add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: FULL.replace('0.0, 1.0)', '0.99999, 1.0)'), fragmentShader: SKY, uniforms, depthWrite: false }))); sky.renderOrder = -1;
    const cube = () => Levels.dress(new T.BoxGeometry(1, 1, 1), '#ffffff');
    const boxes = START.map((b, i) => { const m = add(new T.Mesh(cube(), skin({ BOX: 1 }))); m.material.uniforms.uRole.value.set(i === 3 ? '#8fd3b0' : '#9fc4d8'); return m; });
    // grey stand-ins that make room for the art: the roof on its posts, and the goal
    const block = (color) => { const m = add(new T.Mesh(cube(), skin({ BOX: 1, GONE: 1 }))); m.material.uniforms.uRole.value.set(color); return m; };
    const slab = block('#f0cf7a'), legs = [0, 1, 2, 3].map(() => block('#aab2b8')), goal = [0, 1, 2].map(() => block('#74d6a0'));
    const many = {}, instanced = (name, geo, n, material, colored) => { const m = add(new T.InstancedMesh(geo, material, n)); if (colored) m.setColorAt(0, new T.Color(1, 1, 1)); m.count = 0; many[name] = m; return m; };
    const solid = skin();
    const pennant = Levels.dress(new T.PlaneGeometry(0.40, 0.46, 2, 3).translate(0, -0.23, 0), '#ffffff', 4, (x, y) => -y * 0.16), cord = Levels.dress(new T.CylinderGeometry(0.014, 0.014, 1, 5), '#3a2a22');
    for (const [part, n] of Object.entries(CROWD)) instanced(part, part === 'pennant' ? pennant : part === 'cord' ? cord : art[part].geo, n, part === 'pennant' ? skin({ TINTED: 1 }) : solid, true);
    const figure = skin({ FIGURE: 1 }), ribbon = Levels.dress(new T.PlaneGeometry(0.16, 0.95, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.475), '#ff4a36', 4, (x, y, z) => z * 0.34);
    for (const [limb, n] of Object.entries(LIMBS)) instanced(limb, limb === 'scarf' ? ribbon : art[limb].geo, n * RUNNERS, figure, true);
    const dummy = new T.Object3D();
    [0, 1, 2].forEach((kind) => { const list = FAR_AWAY.filter((f) => f[3] === kind), m = instanced(`far${kind}`, art[`crag${kind}`].geo, list.length, skin({ FAR: 1 }), false); list.forEach(([x, z, s], i) => { dummy.position.set(x, 1.5 + s * 1.9 + z * 0.02 + 3 * U.hash(i, kind, 3), z); dummy.rotation.y = i * 2.3 + kind; dummy.scale.set(s * 1.3, s, s * 1.3); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); }); m.count = list.length; });
    const cranes = instanced('crane', art.crane.geo, 5, skin({ WINGS: 1 }), true);
    const leaf = instanced('leaf', Levels.dress(new T.PlaneGeometry(0.17, 0.12), '#ffffff', 3), 46, skin({ TINTED: 1 }), true);
    const puffs = instanced('puff', new T.PlaneGeometry(2, 2), 150, new T.ShaderMaterial({ vertexShader: PUFF_VERTEX, fragmentShader: PUFF, uniforms: {}, ...OVER }), true); puffs.renderOrder = 6;
    const mists = [[-14, 0, 3.0, 0.010, 1.3], [-3.2, -5.1, 2.4, -0.014, 5.1], [3.4, -5.7, 2.0, 0.020, 8.2]].map(([z, y, fine, speed, seed], k) => { const m = add(new T.Mesh(new T.PlaneGeometry(74, k ? 6.5 : 11), new T.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: MIST, uniforms: { ...uniforms, uLayer: { value: new T.Vector3(fine * 3, speed, seed) } }, ...OVER }))); m.position.set(0, y - (k ? 0 : 5), z); m.renderOrder = k + 1; return m; });
    const lamp = new T.OrthographicCamera(-18, 18, 11, -11, 1, 60); lamp.position.copy(sun).multiplyScalar(30).add(new T.Vector3(0, 0, 0)); lamp.lookAt(0, 0, 0); lamp.updateMatrixWorld();
    uniforms.uShadowView.value.multiplyMatrices(lamp.projectionMatrix, lamp.matrixWorldInverse);
    return { film, uniforms, scene, sky, boxes, slab, legs, goal, many, cranes, leaf, puffs, mists, lamp, dummy };
  }
  const camera = new T.PerspectiveCamera(26, W / H, 1, 200), eye = new T.Vector3();
  function aim(S) { eye.set(-5.5 + 0.5 * Math.sin(S.t * 0.11), 6.2 + 0.25 * Math.sin(S.t * 0.17), 34); camera.position.copy(eye); camera.lookAt(0.2, 1.15, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix(); }
  const screen = (x, y, z = 0) => GL.toScreen([x, y, z], camera, 0, 0, W, H) || [-99, -99];
  // The mouse on the front face of the level.
  function ground(mx, my, z = DEEP) { const v = new T.Vector3((mx / W) * 2 - 1, 1 - (my / H) * 2, 0.5).unproject(camera).sub(camera.position); const k = (z - camera.position.z) / v.z; return [camera.position.x + v.x * k, camera.position.y + v.y * k]; }

  // ---------------------------------------------------------------- play
  function init(P) {
    const S = { t: 0, left: 0, boxes: copy(START), runners: [], marks: [], fx: [], next: 0.2, streak: 0, lost: 0, moves: 0, wave: -0.05, fronts: [-9, -9, -9, -9], hand: null, idle: 0, tour: 0, ring: 0, seed: 1, flash: 0, speed: P.speed, jump: P.jump };
    S.pieces = dressing(S.boxes); survey(S); aim(S);
    return S;
  }
  const dressed = (S, i) => S.fronts[i] > 1;
  const allDressed = (S) => S.fronts.every((f) => f > 1);
  function place(S, p) {
    const b = S.boxes[p.box];
    if (p.rope) {
      const [from, to] = p.rope.map(([i, x, y, z, roof]) => [S.boxes[i].x + x, S.boxes[i].top + y + (roof ? S.boxes[i].roof.clear - 2.25 : 0), z]), on = (u) => [lerp(from[0], to[0], u), lerp(from[1], to[1], u) - (0.9 + 0.05 * Math.sin(S.t * 1.7 + u * 3)) * 4 * u * (1 - u), lerp(from[2], to[2], u)];
      const a = on(p.u), c = on(p.u + 1 / 13);
      if (p.part === 'cord') { const dx = c[0] - a[0], dy = c[1] - a[1]; return { x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, z: (a[2] + c[2]) / 2, rx: 0, ry: 0, rz: Math.atan2(dy, dx) - Math.PI / 2, s: [1, Math.hypot(dx, dy) * 1.02, 1] }; }
      return { x: a[0], y: a[1], z: a[2], rx: 0, ry: 0, rz: 0.12 * Math.sin(S.t * 2 + p.u * 9), s: [1, 1, 1] };
    }
    const lift = p.roof && !p.floor ? b.roof.clear : 0, at = { x: b.x + p.px, y: b.top + p.py + lift, z: p.pz, rx: 0, ry: p.ry, rz: 0, s: p.s };
    if (p.post) { at.y = b.top; at.s = [1, b.roof.clear, 1]; }
    if (p.part === 'bell') at.rz = 0.42 * S.ring * Math.sin(S.t * 5.2);
    return at;
  }
  const puff = (S, x, y, z, n, o = {}) => { for (let k = 0; k < n && S.fx.length < 150; k++) { const a = Math.random() * TAU, v = (o.v ?? 1.6) * Math.random(); S.fx.push({ x: x + (Math.random() - 0.5) * (o.wide ?? 0.4), y: y + (Math.random() - 0.3) * (o.high ?? 0.3), z: z + (Math.random() - 0.5) * 1.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 + (o.up ?? 0.4), t: 0, long: (o.long ?? 0.9) * (0.6 + Math.random() * 0.8), size: (o.size ?? 0.35) * (0.6 + Math.random() * 0.8), tone: o.tone || [0.75, 0.62, 0.50], fall: o.fall ?? 0 }); } };

  // Taking hold of a box that has its art on it throws that art away.
  function grab(S, box, roof) {
    let lost = 0;
    for (const p of S.pieces) {
      const mine = p.box === box || p.other === box; if (!mine || (p.state !== 1 && p.state !== 2) || (roof && !p.roof && !p.rope)) continue;
      const at = place(S, p); lost++;
      Object.assign(p, { state: 3, t: 0, at, vx: (Math.random() - 0.5) * 5, vy: 2 + Math.random() * 5.5, vz: 1.2 + Math.random() * 4 * Math.sign(at.z || 1), wx: (Math.random() - 0.5) * 9, wy: (Math.random() - 0.5) * 6, wz: (Math.random() - 0.5) * 9 });
      if (lost % 3 === 0) puff(S, at.x, at.y, at.z, 2, { size: 0.9, wide: 1, v: 2.4, long: 1.4 });
    }
    if (lost) { S.lost += lost; S.fronts[box] = -9; S.streak = 0; S.flash = 1; S.shake = 1; S.runners.forEach((r) => (r.dresser = false)); }
    return lost;
  }
  function changed(S) { survey(S); S.streak = 0; S.marks = []; S.runners.forEach((r) => { if (!r.you) r.stale = true; }); }

  function spawn(S, P, you) {
    if (S.runners.length >= RUNNERS) return null;
    const random = U.rng(S.seed++ * 7919), bell = () => (random() + random() + random() - 1.5) * 1.15;
    const dresser = !you && S.streak >= NEED && !allDressed(S) && S.fine && !S.runners.some((r) => r.dresser);
    const r = { x: S.boxes[0].x + 0.5, y: S.boxes[0].top, vy: 0, on: 0, ground: true, miss: dresser ? [0, 0, 0] : [0, 0, 0].map(() => bell() * P.aim), phase: 0, state: 'run', t: 0, you, dresser, art: S.wave > 0.15 && dressed(S, 0) ? 1 : 0, tries: 0, kick: 0 };
    S.runners.push(r); puff(S, r.x, r.y + 0.6, 0, 5, { size: 0.3, tone: you ? [1, 0.35, 0.28] : [0.85, 0.88, 0.9] });
    return r;
  }
  function fail(S, r, kind, x, y) {
    if (r.state !== 'run') return;
    r.state = kind; r.t = 0; r.dresser = false;
    if (r.stale) return;
    if (!r.you) S.streak = 0;
    const same = S.marks.find((m) => m.kind === kind && Math.abs(m.x - x) < 1); if (same) { same.n++; same.pop = 1; } else S.marks.push({ x, y, kind, n: 1, pop: 1 });
  }
  function think(S, r, dt) {
    r.t += dt;
    if (r.state !== 'run') {
      if (r.state === 'fell') { step(S, r, dt); if (r.y < -8) r.gone = true; } else { r.vy = 0; if (r.t > (r.state === 'home' ? 1.5 : 1.3)) { r.gone = true; puff(S, r.x, r.y + 0.8, 0, 6, { size: 0.35, tone: [0.9, 0.9, 0.9] }); } }
      return;
    }
    const p = S.plans[r.on], was = r.ground, go = () => { r.vy = Math.sqrt(2 * FALL * S.jump); r.ground = false; r.from = r.on; r.lift = r.x; puff(S, r.x, r.y, 0, 3, { size: 0.22, v: 1 }); };
    if (r.ground && r.on < 3) {
      if (r.you) { if (S.press > 0) { S.press = 0; go(); } } else if (!p.walk && r.x >= p.at + r.miss[r.on] && r.from !== r.on) go();
    }
    step(S, r, dt); r.phase += S.speed * dt * 2.7;
    if (r.ground && !was) { puff(S, r.x, r.y, 0, 3, { size: 0.24, v: 1.2 }); r.squash = 1; }
    r.squash = Math.max(0, (r.squash || 0) - dt * 6);
    if (r.hit === 'head' && r.ground) return fail(S, r, 'head', r.x + 0.3, r.y + TALL);
    if (r.hit && r.ground) { if (r.you) { r.wait = (r.wait || 0) + dt; if (r.wait > 2.5) fail(S, r, 'high', r.x + 0.3, r.y + 1); } else if (r.tries++ < 1) go(); else fail(S, r, 'high', r.x + 0.3, r.y + 1); }
    if (r.y < Math.min(...S.boxes.map((b) => b.top)) - 1.4) { const i = clamp(r.from ?? r.on, 0, 2); fail(S, r, 'fell', (right(S.boxes[i]) + S.boxes[i + 1].x) / 2, Math.min(S.boxes[i].top, S.boxes[i + 1].top) - 0.9); }
    if (r.on === 3 && r.ground && r.x > S.boxes[3].x + 1.1) {
      r.state = 'home'; r.t = 0; S.ring = 1; if (!r.you && !r.stale) S.streak++;
      puff(S, S.boxes[3].x + 2.1, S.boxes[3].top + 1.8, 0.6, 9, { size: 0.10, v: 4, up: 1.4, tone: dressed(S, 3) ? [3, 1.8, 0.5] : [1.7, 3, 2.2], long: 0.8 });
    }
  }

  // The page plays by itself: it watches a few testers fail, fixes one thing, and at the end shows what a late change costs.
  function tour(S, P, dt) {
    const h = S.hand; S.idle += dt;
    if (h) {
      h.t += dt; const b = S.boxes[h.box];
      if (h.t < 0.9) { h.u = soft(h.t / 0.9); } else {
        if (!h.held) { h.held = true; h.from = { x: b.x, top: b.top, clear: b.roof?.clear }; grab(S, h.box, h.roof); }
        const u = soft((h.t - 1.1) / 1.1), snap = (v) => Math.round(v / SNAP) * SNAP;
        if (h.roof) b.roof.clear = snap(lerp(h.from.clear, h.clear, u)); else moveBox(S, h.box, lerp(h.from.x, h.x, u), lerp(h.from.top, h.top, u));
        survey(S);
        if (h.t > 2.45) { S.moves++; changed(S); S.hand = null; S.idle = 0; S.leave = { t: 0, x: h.at[0], y: h.at[1] }; }
      }
      return;
    }
    const failed = S.marks.reduce((n, m) => n + m.n, 0);
    if (!S.fine && failed >= (S.moves ? 1 : 2) && S.idle > 1.6) { const fix = repair(S); if (fix) S.hand = { ...fix, t: 0, at: [W * 0.62, H * 0.9] }; else if (S.idle > 6) Object.assign(S, init(P)); }
    if (allDressed(S) && S.idle > 6 && S.fine) {
      if (S.tour === 0) { S.tour = 1; const b = S.boxes[2]; S.hand = { box: 2, x: b.x, top: b.top + 1, t: 0, at: [W * 0.62, H * 0.9] }; } else if (S.idle > 9) Object.assign(S, init(P));
    }
  }
  function pick(S, mx, my) {
    for (const z of [DEEP, 0]) { const [x, y] = ground(mx, my, z), b = S.boxes[2], r = b.roof; if (x > b.x + r.x - 0.3 && x < b.x + r.x + r.w + 0.3 && y > b.top + r.clear - 0.15 && y < b.top + r.clear + (dressed(S, 2) ? 2.3 : 0.9)) return { box: 2, roof: true, x, y }; }
    const [x, y] = ground(mx, my); const box = S.boxes.findIndex((b) => x > b.x - 0.1 && x < right(b) + 0.1 && y < b.top + 0.35);
    return box < 0 ? null : { box, x, y };
  }

  function update(S, dt, P, I) {
    if (S.speed !== P.speed || S.jump !== P.jump) { S.speed = P.speed; S.jump = P.jump; changed(S); }
    S.t += dt; S.flash = Math.max(0, S.flash - dt * 0.6); S.shake = Math.max(0, (S.shake || 0) - dt * 2.5); S.ring *= Math.exp(-dt * 0.9); S.press = Math.max(0, (S.press || 0) - dt);
    aim(S);
    const m = I.mouse;
    if (I.auto) { S.drag = null; tour(S, P, dt); } else {
      if (S.hand) { if (S.hand.held) { S.moves++; changed(S); } S.hand = null; } S.idle = 0; S.leave = null;
      S.over = m.inside && !S.drag ? pick(S, m.x, m.y) : null;
      const jump = I.pressed.has('Space') || I.pressed.has('ArrowUp') || I.pressed.has('ArrowRight') || (m.clicked && !pick(S, m.x, m.y));
      if (jump) { if (S.runners.some((r) => r.you && r.state === 'run')) S.press = 0.14; else spawn(S, P, true); }
      if (m.clicked) { const hit = pick(S, m.x, m.y); if (hit) { const b = S.boxes[hit.box]; S.drag = { ...hit, from: { x: b.x, top: b.top, clear: b.roof?.clear }, moved: false }; } }
      if (S.drag && m.down) {
        const d = S.drag, b = S.boxes[d.box], [x, y] = ground(m.x, m.y), was = [b.x, b.top, b.roof?.clear].join();
        if (d.moved || Math.hypot(x - d.x, y - d.y) > 0.12) {
          if (!d.moved) { d.moved = true; grab(S, d.box, d.roof); }
          if (d.roof) b.roof.clear = clamp(Math.round((d.from.clear + y - d.y) / SNAP) * SNAP, 1, 4); else moveBox(S, d.box, d.from.x + x - d.x, d.from.top + y - d.y);
          if ([b.x, b.top, b.roof?.clear].join() !== was) { survey(S); d.real = true; }
        }
      } else if (S.drag) { if (S.drag.real) { S.moves++; changed(S); } S.drag = null; }
    }
    if (S.leave) { S.leave.t += dt; if (S.leave.t > 0.8) S.leave = null; }
    // testers
    const busy = S.drag?.moved || S.hand?.held;
    S.next -= dt; if (S.next <= 0 && !busy) { S.next = S.streak >= NEED && !allDressed(S) ? 1.4 : 1.15; if (!S.runners.some((r) => r.dresser)) spawn(S, P); }
    S.left += dt; while (S.left >= STEP) { S.left -= STEP; for (const r of S.runners) think(S, r, STEP); }
    // the last tester pulls the art over the level
    for (const r of S.runners) if (r.dresser && !r.gone) {
      const x0 = screen(S.boxes[0].x + 0.5, 0)[0], x1 = screen(S.boxes[3].x + 1.1, 0)[0], u = ((screen(r.x, 0)[0] - x0) / (x1 - x0)) * 1.12 - 0.02;
      if (S.wave < 1.05) S.wave = Math.max(S.wave, u); S.fronts = S.fronts.map((f) => (f > 1.05 ? f : Math.max(f, u))); r.art = 1; S.idle = 0;
      if (S.fronts.every((f) => f > 1.02)) { S.fronts = S.fronts.map(() => 9); S.wave = 9; r.dresser = false; S.marks = []; }
      if (u < 1 && Math.random() < 0.8) { const [gx, gy] = ground(u * W, H * (0.25 + 0.5 * Math.random()), 0); puff(S, gx, gy, 0, 1, { size: 0.09, tone: [3, 1.9, 0.6], v: 2, up: 0.8 }); }
    }
    for (const r of S.runners) if (!r.art && S.wave > 1) r.art = 1;
    S.runners = S.runners.filter((r) => !r.gone);
    for (const mark of S.marks) mark.pop = Math.max(0, mark.pop - dt * 4);
    for (const p of S.pieces) {
      p.t += dt;
      if (p.state === 0) { const f = Math.min(S.fronts[p.box], p.other == null ? 99 : S.fronts[p.other]); if (f > -1) { const at = place(S, p); if (screen(at.x, at.y, at.z)[0] / W < f - (p.rope ? 0.02 : 0)) { p.state = 1; p.t = -0.12 * U.hash(p.px * 9 | 0, p.box, 4); } } } else if (p.state === 1 && p.t > 0.7) p.state = 2; else if (p.state === 3) {
        const a = p.at; p.vy -= 13 * dt; a.x += p.vx * dt; a.y += p.vy * dt; a.z += p.vz * dt; a.rx += p.wx * dt; a.ry += p.wy * dt; a.rz += p.wz * dt;
        const b = S.boxes.find((q) => a.x > q.x && a.x < right(q) && Math.abs(a.z) < DEEP); if (b && a.y < b.top + 0.15 && a.y > b.top - 0.8 && p.vy < 0) { a.y = b.top + 0.15; p.vy *= -0.35; p.vx *= 0.8; p.vz += Math.sign(a.z || 1) * 1.6; }
        if (a.y < -10) p.state = 0;
      }
    }
    for (const f of S.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - 1.6 * dt; f.vy *= 1 - 1.2 * dt; } S.fx = S.fx.filter((f) => f.t < f.long);
  }

  // ---------------------------------------------------------------- picture
  const M = () => new T.Matrix4(), root = M(), a1 = M(), a2 = M(), a3 = M(), tint = new T.Color();
  function pose(G, S, runner, n, art) {
    const { many } = G, r = runner, set = (limb, k, matrix) => { many[limb].setMatrixAt(k, matrix); many[limb].setColorAt(k, tint); };
    const bad = r.state !== 'run' && r.state !== 'home' ? 1 : 0, shrink = r.t < 0.2 && r.state === 'run' ? soft(r.t / 0.2) : r.state !== 'run' && r.state !== 'fell' && r.t > 1.15 ? soft((r.state === 'home' ? 1.5 : 1.3) - r.t) * 4 : 1;
    tint.setRGB(r.art, bad * 0.55 * (0.5 + 0.5 * Math.sin(r.t * 16)), r.you ? 1 : 0);
    const f = r.phase, air = !r.ground, s = Math.max(0.01, Math.min(1, shrink)), sq = 1 - 0.13 * (r.squash || 0);
    root.makeRotationY(-Math.PI / 2); root.scale(new T.Vector3(s * (2 - sq), s * sq, s * (2 - sq))); root.setPosition(r.x, r.y + (r.ground && r.state === 'run' ? Math.abs(Math.sin(f)) * 0.06 : 0), 0);
    let lean = -0.20, thigh = [0.95 * Math.sin(f) + 0.18, -0.95 * Math.sin(f) + 0.18], shin = [-0.55 - 0.75 * Math.cos(f), -0.55 + 0.75 * Math.cos(f)], arm = [-1.0 * Math.sin(f), 1.0 * Math.sin(f)], elbow = [1.35, 1.35], nod = 0.10;
    if (air) { const up = clamp(r.vy / 6, -1, 1); thigh = [1.15 + 0.2 * up, -0.35 - 0.3 * up]; shin = [-1.0, -0.6 - 0.5 * up]; arm = [-0.9 - up * 0.5, 1.2 + up]; elbow = [0.6, 0.8]; lean = -0.12 - 0.10 * up; }
    if (r.state === 'fell') { const w = r.t * 15; thigh = [0.7 * Math.sin(w), -0.7 * Math.sin(w)]; shin = [-0.7, -0.7]; arm = [2.6 + 0.5 * Math.sin(w), 2.6 - 0.5 * Math.sin(w)]; elbow = [0.4, 0.4]; lean = 0.15; }
    if (r.state === 'head' || r.state === 'high') { const w = Math.sin(r.t * 9) * 0.06; thigh = [0.1, 0]; shin = [-0.1, 0]; lean = r.state === 'head' ? 0.16 : 0; arm = r.state === 'head' ? [2.4, 2.4] : [0.2, 0.2]; elbow = r.state === 'head' ? [1.5, 1.5] : [0.3, 0.3]; nod = -0.35 + w * 3; }
    if (r.state === 'home') { const hop = Math.abs(Math.sin(r.t * 7)); thigh = [0.1, 0.1]; shin = [-0.2 * hop, -0.2 * hop]; arm = [2.7, 2.7]; elbow = [0.3, 0.3]; lean = 0.05; root.elements[13] += hop * 0.22; }
    const J = (part) => (art[part].joint);
    const torso = a1.makeRotationX(lean); torso.setPosition(...J('torso')); torso.premultiply(root); set('torso', n, torso);
    const from = (parent, limb, base, angle, side, out) => { const p = J(limb), q = J(base); out.makeRotationX(angle); out.setPosition(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return out.premultiply(parent); };
    set('head', n, from(torso, 'head', 'torso', nod - lean, 1, a2)); const neck = a2.clone(); a3.makeRotationX(r.ground ? 0.25 : 0.25 - clamp(r.vy / 9, -0.8, 0.8)); a3.setPosition(0, 0.02, 0.12); set('scarf', n, a3.premultiply(neck));
    [1, -1].forEach((side, k) => {
      const flip = M().makeScale(side, 1, 1), body = torso.clone().multiply(flip);
      set('upper', n * 2 + k, from(body, 'upper', 'torso', arm[k], side, a2)); set('fore', n * 2 + k, from(a2, 'fore', 'upper', elbow[k], side, a3));
      const hips = root.clone().multiply(flip); a2.makeRotationX(thigh[k]); a2.setPosition(...J('thigh')); a2.premultiply(hips); set('thigh', n * 2 + k, a2); set('shin', n * 2 + k, from(a2, 'shin', 'thigh', shin[k], side, a3));
    });
  }
  function render(ctx, G, S, art) {
    const { uniforms: u, many, dummy, film } = G, set = (mesh, x, y, z, sx, sy, sz) => { mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); };
    u.uTime.value = S.t; u.uWind.value = 1; u.uWave.value = S.wave; const hot = S.drag || (S.hand?.t > 0.75 && S.hand) || S.over;
    S.boxes.forEach((b, i) => { const m = G.boxes[i], q = m.material.uniforms; set(m, b.x + b.w / 2, b.top - 7, 0, b.w, 14, DEEP * 2); q.uBox.value = [b.x, b.top, b.w, 0]; q.uFront.value = S.fronts[i]; q.uHot.value = hot && hot.box === i && !hot.roof ? 1 : 0; });
    const b = S.boxes[2], r = b.roof, d = S.boxes[3], grey = (m, x, y, z, sx, sy, sz, front) => { set(m, x, y, z, sx, sy, sz); m.material.uniforms.uBox.value = [x - sx / 2, y + sy / 2, sx, 0]; m.material.uniforms.uFront.value = front; };
    grey(G.slab, b.x + r.x + r.w / 2, b.top + r.clear + 0.25, 0, r.w, 0.5, 4.2, S.fronts[2]); G.slab.material.uniforms.uHot.value = hot?.roof ? 1 : 0;
    G.legs.forEach((m, k) => grey(m, b.x + r.x + (k & 1 ? r.w - 0.15 : 0.15), b.top + r.clear / 2, k & 2 ? 1.8 : -1.8, 0.2, r.clear, 0.2, S.fronts[2]));
    [[0, 1.4, 0.95], [0, 1.4, -0.95], [0, 2.95, 0]].forEach(([x, y, z], k) => grey(G.goal[k], d.x + 1.9 + x, d.top + y, z, 0.3, k < 2 ? 2.8 : 0.3, k < 2 ? 0.3 : 2.2, S.fronts[3]));
    for (const name of Object.keys(CROWD)) many[name].count = 0;
    for (const p of S.pieces) {
      if (!p.state || (p.state === 1 && p.t < 0)) continue;
      const at = p.state === 3 ? p.at : place(S, p), v = p.state === 1 ? clamp(p.t / 0.7, 0, 1) : 1, grow = p.state === 1 ? 1 - Math.pow(2, -9 * v) * Math.cos(v * 13) : 1, m = many[p.part], k = m.count++;
      dummy.position.set(at.x, at.y + (p.state === 1 && !p.rope ? (1 - v) ** 3 * 1.1 : 0), at.z); dummy.rotation.set(at.rx, at.ry, at.rz); dummy.scale.set(at.s[0] * grow, at.s[1] * grow, at.s[2] * grow); dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, p.part === 'pennant' ? TONES[p.tone] : tint.setRGB(2, 0, 0));
    }
    S.runners.forEach((runner, n) => pose(G, S, runner, n, art)); for (const [limb, n] of Object.entries(LIMBS)) many[limb].count = n * S.runners.length;
    G.cranes.count = S.wave > 0.5 ? 5 : 0; for (let k = 0; k < G.cranes.count; k++) { const t = S.t * 1.5 + k * 1.7; dummy.position.set(-26 + ((t + 11) % 56) + (k % 2) * 0.8, 9.0 + k * 0.55 * (k % 2 ? 1 : -0.6) + 0.3 * Math.sin(S.t * 0.7 + k), -16 - k); dummy.rotation.set(0, -Math.PI / 2 - 0.15, 0); dummy.scale.setScalar(0.95); dummy.updateMatrix(); G.cranes.setMatrixAt(k, dummy.matrix); G.cranes.setColorAt(k, tint.setRGB(0, 0, 0)); }
    G.leaf.count = dressed(S, 0) ? 46 : 0; for (let k = 0; k < G.leaf.count; k++) { const q = (S.t * (0.10 + 0.05 * U.hash(k, 1)) + U.hash(k, 2)) % 1, x = S.boxes[0].x + 0.5 + 2.4 * U.hash(k, 3) + q * (9 + 12 * U.hash(k, 4)); dummy.position.set(x + 0.4 * Math.sin(S.t * 1.4 + k), S.boxes[0].top + 3.9 - q * 8.5 + 0.3 * Math.sin(S.t * 2 + k * 2), -1.5 + 4 * U.hash(k, 5)); dummy.rotation.set(S.t * 2 + k, S.t * 1.4 + k * 2, k); dummy.scale.setScalar(soft(q * 9) * soft((1 - q) * 9)); dummy.updateMatrix(); G.leaf.setMatrixAt(k, dummy.matrix); G.leaf.setColorAt(k, TONES[k % 3 ? 0 : 1]); }
    G.puffs.count = S.fx.length; S.fx.forEach((f, k) => { const v = f.t / f.long, s = f.size * (0.6 + 1.2 * v); dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(s, Math.max(0.001, (1 - v) * (f.tone[0] > 1.6 || f.tone[1] > 1.6 ? 1 : 0.5)), 1); dummy.updateMatrix(); G.puffs.setMatrixAt(k, dummy.matrix); G.puffs.setColorAt(k, tint.setRGB(...f.tone)); });
    for (const m of Object.values(many)) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    if (S.shake) { camera.position.x += Math.sin(S.t * 71) * 0.07 * S.shake; camera.position.y += Math.sin(S.t * 83) * 0.07 * S.shake; camera.updateMatrixWorld(); }
    u.uSize.value.set(...film.pixels(ctx, W, H));
    film.shoot(ctx, G.scene, camera, 0, 0, W, H, { glow: 0.42, cut: 1.3, light: 0.98, edge: 0.42, before(gl, shadow) {
      const hide = [G.sky, G.puffs, ...G.mists, many.far0, many.far1, many.far2]; hide.forEach((m) => (m.visible = false)); u.uFlat.value = 1; u.uShadow.value = null; gl.setRenderTarget(shadow); gl.render(G.scene, G.lamp); hide.forEach((m) => (m.visible = true)); u.uFlat.value = 0; u.uShadow.value = shadow.depthTexture; G.puffs.visible = G.puffs.count > 0; } });
  }

  const VERDICT = { no: C.bad, tight: C.yellow, easy: C.good };
  function measure(ctx, S) {
    const show = (i) => S.fronts[i] < 0.5 || S.fronts[i + 1] < 0.5 || S.plans[i].verdict !== 'easy';
    const line = (x0, y0, x1, y1, color) => { ctx.strokeStyle = '#101112b0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, c = Math.cos(a) * 5, s = Math.sin(a) * 5; ctx.beginPath(); for (const [x, y] of [[x0, y0], [x1, y1]]) { ctx.moveTo(x - c, y - s); ctx.lineTo(x + c, y + s); } ctx.stroke(); };
    S.plans.forEach((p, i) => {
      if (!show(i)) return;
      const a = S.boxes[i], b = S.boxes[i + 1], color = VERDICT[p.verdict], gap = b.x - right(a), rise = b.top - a.top;
      if (!p.walk) for (let k = 0; k < p.path.length; k++) { const [x, y] = p.path[k]; if (y < Math.min(a.top, b.top) - 2) break; const [sx, sy] = screen(x, y + 0.1); U.circle(ctx, sx, sy, 2.6, '#101112a0'); U.circle(ctx, sx, sy, 1.7, color); }
      if (gap > 0.6) { const low = Math.min(a.top, b.top) - 0.45, [x0, y0] = screen(right(a), low, DEEP), [x1, y1] = screen(b.x, low, DEEP); line(x0 + 3, y0, x1 - 3, y1, color); pill(ctx, `${gap.toFixed(2).replace(/0$/, '')} m`, (x0 + x1) / 2, y0 + 9, color, { align: 'center', dot: false, size: 14 }); }
      if (rise > 0.6) { const x = b.x - 0.3, [x0, y0] = screen(x, a.top, DEEP), [x1, y1] = screen(x, b.top, DEEP); line(x0, y0 - 2, x1, y1 + 2, color); pill(ctx, `${rise.toFixed(2).replace(/0$/, '')} m`, x0 - 10, (y0 + y1) / 2 - 13, color, { align: 'right', dot: false, size: 14 }); }
    });
    const b = S.boxes[2], r = b.roof;
    if (S.fronts[2] < 0.5 || r.clear < TALL) { const color = r.clear < TALL ? C.bad : C.good, [x0, y0] = screen(b.x + r.x + r.w * 0.93, b.top, DEEP), [x1, y1] = screen(b.x + r.x + r.w * 0.93, b.top + r.clear, DEEP); line(x0, y0 - 2, x1, y1 + 2, color); pill(ctx, `${r.clear.toFixed(2).replace(/0$/, '')} m`, x0 + 9, (y0 + y1) / 2 - 13, color, { dot: false, size: 14 }); }
    const WORDS = { fell: 'fell', head: 'hit the roof', high: 'too high' };
    for (const m of S.marks) { const [x, y] = screen(m.x, m.y, DEEP), up = m.kind === 'fell' ? 44 : -46; pill(ctx, `${m.n} ${WORDS[m.kind]}`, clamp(x, 60, W - 60), y + up - m.pop * 5, C.bad, { align: 'center', size: 13.5 }); }
  }
  function draw(ctx, S, P, w, h, I) {
    ctx.fillStyle = '#5d676f'; ctx.fillRect(0, 0, w, h);
    const art = Levels.load('shrine');
    if (!art || !GL.ok()) { U.text(ctx, GL.ok() ? 'The boxes are on their way' : 'WebGL is not available in this browser', W / 2, H / 2, C.ink, 14, 'center'); return; }
    stage ||= build(art); aim(S); render(ctx, stage, S, art); aim(S);
    measure(ctx, S);
    const you = S.runners.find((r) => r.you && r.state === 'run'); if (you) { const [x, y] = screen(you.x, you.y + 2.0); pill(ctx, 'you', x, y - 24, C.yellow, { align: 'center', dot: false, size: 13 }); }
    const done = allDressed(S), some = S.fronts.some((f) => f > 0) || S.lost;
    pill(ctx, done ? 'Finished art' : S.runners.some((r) => r.dresser) ? 'The art goes on' : some ? 'Back to boxes' : 'Blockout', 12, 12, done ? C.yellow : C.blue, { size: 14 });
    if (!done) { pill(ctx, `         ${Math.min(S.streak, NEED)} of ${NEED} in a row`, 12, 44, C.ink, { dot: false, size: 14 }); for (let k = 0; k < NEED; k++) U.circle(ctx, 25 + k * 13, 57, 4.4, k < S.streak ? C.good : '#ffffff30'); }
    const lost = S.lost ? `${S.lost} finished pieces lost` : `${S.moves} ${S.moves === 1 ? 'box' : 'boxes'} moved, nothing lost`; if (S.moves || S.lost) pill(ctx, lost, W - 12, 12 - 3 * S.flash, S.lost ? C.bad : C.good, { align: 'right', size: 14 + 3 * S.flash });
    const hand = S.hand; if (hand) { const b = S.boxes[hand.box], p = hand.roof ? screen(b.x + b.roof.x + b.roof.w * 0.4, b.top + b.roof.clear + 0.3, DEEP) : screen(b.x + b.w * 0.5, b.top - 0.9, DEEP), u = hand.t < 0.9 ? hand.u : 1; if (hand.t > 0.9) hand.at = p; const q = hand.t < 0.9 ? [lerp(hand.at[0], p[0], u), lerp(hand.at[1], p[1], u)] : p; U.pointer(ctx, q[0], q[1]); } else if (S.leave) { ctx.globalAlpha = 1 - soft(S.leave.t / 0.8); U.pointer(ctx, S.leave.x + S.leave.t * 40, S.leave.y + S.leave.t * 60); ctx.globalAlpha = 1; }
    U.captions = [
      { color: C.info, caption: S.low ? `A tester is ${TALL} m tall. The roof is ${S.boxes[2].roof.clear} m above the floor.` : S.fine ? 'Every jump has room for a bad take-off.' : S.plans.some((p) => p.verdict === 'no') ? 'One jump cannot be made, not even from the best spot.' : 'One jump works only from a short stretch of floor. Some testers miss it.' },
    ];
  }

  define('level-blockout', {
    h: H, fidelity: 'playable', play: { controls: 'drag a box. Tap the sky to run it yourself, tap again to jump', tap: 'Tap' },
    params: [{ k: 'jump', label: 'Jump height', min: 0.75, max: 2.5, step: 0.25, v: 1.5, unit: ' m' }, { k: 'speed', label: 'Run speed', min: 4, max: 9, step: 0.5, v: 6, unit: ' m/s' }, { k: 'aim', label: 'How far testers miss their take-off', min: 0, max: 0.8, step: 0.1, v: 0.3, unit: ' m' }],
    hint: 'Testers run a level of plain boxes. The dotted line is the best jump this runner has. Pink means that no take-off point works, yellow that only a short stretch of floor does, green that a sloppy jump still lands. Drag a box or the roof until three testers in a row reach the end, and the level gets its art. Then move a box again: the boxes are as easy to move as before, but everything that stood on them is gone. Your own run does not count, because you know the route.',
    modelNote: 'Jumps, falls and bumps are simulated with the numbers in the sliders. How far a tester misses the take-off is made up. So is the size of the art: a real level has far more pieces on every box, and each one took someone hours, not a second.',
    init, update, draw,
  });
})();
