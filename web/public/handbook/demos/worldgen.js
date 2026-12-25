// Outdoor worlds: wind, grass, rain, currents, placement and paths.
(() => {
  const { U, define } = window.Demo;
  const { C, mix, clamp, lerp } = U;
  const range = (k, label, min, max, v, step = 1, unit = '') => ({ k, label, min, max, v, step, unit });
  const flag = (k, label, v = false) => ({ k, label, type: 'bool', v });
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
  const sat = x => clamp(x, 0, 1);
  const snap = x => Math.round(x / 2) * 2;
  const { sin, cos, hypot, round, floor, abs, PI } = Math;
  const advance = (s, dt) => { s.t += dt; };
  const timber = mix(C.accent, C.bg, 0.68), bark = mix(C.bad, C.bg, 0.79);

  // A crown is several overlapping clumps. Only the outer leaves flutter.
  function clump(seed, tint) {
    const image = canvas(34, 24), c = image.getContext('2d'), rng = U.rng(seed);
    const shade = mix(tint, bark, 0.47), mid = mix(tint, bark, 0.2), light = mix(tint, C.yellow, 0.48);
    for (const [x, y, r] of [[9, 14, 7], [22, 13, 9], [14, 9, 8], [24, 9, 6]]) {
      for (let j = -r; j <= r; j++) {
        const w = round(Math.sqrt(r * r - j * j) * 1.13);
        c.fillStyle = j > r * 0.43 ? shade : j > 0 ? mid : j < -r * 0.57 ? light : tint;
        c.fillRect(x - w - floor(rng() * 2), y + j, 2 * w + floor(rng() * 3), 1);
      }
      for (let j = 0; j < 14; j++) {
        c.fillStyle = j % 4 ? tint : C.yellow;
        c.fillRect(x + floor(rng() * r * 1.8 - r), y + floor(rng() * r * 1.3 - r * 0.74), 2, 1);
      }
    }
    return image;
  }

  function orchard(t, strength, layered) {
    const gust = (t * 198 + 60) % 960 - 120;
    let stretch = 0;
    const trees = [62, 178, 304, 434, 575].map((x, i) => {
      const scale = [0.84, 1.09, 0.94, 1.08, 0.81][i], phase = U.hash(x, 7) * 2 * PI;
      const wave = Math.exp(-(((gust - x) / 88) ** 2));
      const lean = strength * (0.08 + 0.12 * sin(t * 2.2 + phase) + 0.35 * wave);
      const shear = strength * 0.62 * sin(t * 2.8);
      function bend(a, len) {
        return layered ? [len * sin(a), -len * cos(a)] : [len * (sin(a) + shear * cos(a)), -len * cos(a)];
      }
      const trunk = bend(layered ? lean * 0.55 : 0, scale * 45);
      const joint = [x + trunk[0], 168 + trunk[1]];
      const arms = [-0.96, 0.91, -0.36, 0.32, 0].map((angle, k) => {
        const len = scale * [38, 40, 49, 47, 62][k];
        const swing = strength * (0.15 * sin(5 * t + phase + k * 1.7) + wave * 0.09);
        const [dx, dy] = bend(angle + (layered ? lean + swing : 0), len);
        const ratio = hypot(dx, dy) / len;
        stretch = Math.max(stretch, ratio - 1);
        return { x: joint[0] + dx, y: joint[1] + dy, ratio };
      });
      return { x, joint, scale, arms, phase };
    });
    return { trees, gust, stretch };
  }

  define('foliage-wind', {
    h: 392,
    fidelity: 'live-sim',
    params: [range('wind', 'Wind strength', 0, 1.4, 1, 0.05), flag('joints', 'Measure branches')],
    hint: 'Turn on the joints. A sideways offset changes the distance from a joint to its tips. Rotating each branch keeps its length even in a gust.',
    init: () => ({ t: 0, crowns: [C.bad, C.accent, C.pink].map((color, i) => clump(i + 7, color)) }),
    update: advance,
    draw(c, s, P, W, H) {
      const views = [false, true].map(mode => orchard(s.t, P.wind, mode));
      U.lanes(c, H, views.map(({ stretch }, i) => ({
        label: i ? 'lean + pivot + flutter' : 'one sine for every tree', good: !!i,
        verdict: `longest stretch  +${round(stretch * 100)}%`,
        caption: i ? 'follow the gust from left to right as branches swing and leaf tips flutter' : 'one horizontal shear stretches the downwind branches in sync',
      })), (ctx, w, h, i) => {
        U.world(ctx, 0, 28, w, h - 28, { theme: 'dawn', seed: 9, line: 140, ground: true, camera: 122 });
        const { trees, gust } = views[i];
        for (let j = 0; j < 80; j++) {
          const x = snap(U.hash(j, 8) * w);
          ctx.fillStyle = j % 3 ? C.accent : C.yellow;
          ctx.fillRect(x, 166 - 2 * (j % 3), 2, 6);
        }
        trees.forEach(({ x, joint, scale, arms, phase }, j) => {
          U.shadow(ctx, x + (arms[4].x - x) / 3, 168, 0, 54 * scale);
          U.pixelLine(ctx, x, 164, ...joint, bark, 10);
          U.pixelLine(ctx, x + 3, 165, joint[0] + 3, joint[1], timber, 4);
          for (const a of arms) U.pixelLine(ctx, ...joint, a.x, a.y, bark, 6);
          arms.forEach((a, k) => {
            const index = [0, 1, 2, 0, 1][j], r = snap(scale * (k === 4 ? 31 : 27));
            U.blit(ctx, s.crowns[index], snap(a.x) - r, snap(a.y - r * 0.75), r * 2, round(r * 1.5));
            for (let n = 0; n < 10; n++) {
              const f = n * 2.4 + k, flutter = i ? sin(s.t * 14 + f + phase) * P.wind * 4 : 0;
              ctx.fillStyle = n % 2 ? C.yellow : C.accent;
              ctx.fillRect(snap(a.x + r * 0.92 * cos(f) + flutter), snap(a.y + r * 0.59 * sin(f) + flutter * 0.6), 4, 2);
            }
          });
          if (P.joints) {
            for (const k of [0, 1, 4]) {
              const a = arms[k], col = i ? C.good : C.bad;
              U.pixelLine(ctx, ...joint, a.x, a.y, C.bg, 4);
              U.pixelLine(ctx, ...joint, a.x, a.y, C.ink, 2);
              U.tag(ctx, snap(a.x), snap(a.y), round(100 * a.ratio) + '%', col);
            }
            U.tick(ctx, ...joint, null, C.ink, true);
          }
        });
        if (i && P.wind) for (let k = 0; k < 22; k++) {
          const x = snap(gust + 168 * U.hash(k, 1) - 84), y = snap(54 + 98 * U.hash(k, 2) + sin(0.03 * x + k) * 9);
          ctx.fillStyle = k % 3 ? C.ink + '99' : C.yellow;
          ctx.fillRect(x, y, k % 3 ? snap(P.wind * 21) : 6, k % 3 ? 2 : 4);
        }
      });
    },
  });

  // Meadow in screen-depth rows. Every candidate owns a fixed rank and a texel
  // in a world-anchored footprint map, even while culled.
  const green = t => mix(C.bg, mix(C.teal, C.good, 0.67), t);
  const greens = Array.from({ length: 51 }, (_, n) => green(n / 50));
  const tips = Array.from({ length: 10 }, (_, n) => mix(C.good, C.teal, n * 0.046));
  const densityAt = d => 0.19 + d * 0.68;
  function meadow() {
    const rng = U.rng(47), blades = [];
    for (let row = 0; row < 25; row++) {
      const d = row / 24;
      for (let k = 0; k < 104 - d * 54; k++) {
        const x = floor(rng() * 320), y = row * 2 + floor(rng() * 2);
        const tuft = U.vnoise(x / 19, y / 5, 17);
        blades.push({ x, y, d, rank: rng(), curl: rng() * 2 - 1, texel: row * 160 + (x >> 1),
          h: round((3 + d * 9) * (0.56 + rng() * 0.7)),
          tint: greens[round(50 * (0.49 + 0.35 * tuft + rng() * 0.14 - d * 0.16))],
          tip: rng() < 0.035 ? (rng() < 0.6 ? C.ink : C.yellow) : tips[floor(rng() * 10)] });
      }
    }
    return { blades, t: 0, x: 100, y: 60, face: 1, stride: 0, field: canvas(320, 62), trail: new Float32Array(160 * 25) };
  }
  function walk(s, dt, P, I) {
    s.t += dt;
    const key = code => Number(I.keys.has('Arrow' + code));
    let vx = key('Right') - key('Left'), vy = key('Down') - key('Up');
    if (I.auto) {
      vx = (320 - 225 * cos(s.t * 0.85) - s.x) / 15;
      vy = (57 + 23 * sin(s.t * 1.7) - s.y) / 10;
    } else if (I.mouse.down) {
      vx = (I.mouse.x - s.x) / 12;
      vy = (I.mouse.y % 202 - 90 - s.y) / 10;
    }
    const step = dt * 174 / Math.max(1, hypot(vx, vy));
    const x = clamp(s.x + vx * step, 18, 622), y = clamp(s.y + vy * step * 0.6, 10, 94);
    s.moving = hypot(x - s.x, y - s.y) > 0.05;
    if (abs(x - s.x) > 0.05) s.face = Math.sign(x - s.x);
    s.stride += hypot(x - s.x, y - s.y) * 0.18;
    s.x = x; s.y = y;
    const fade = 0.5 ** (dt / P.half);
    for (let j = 0; j < s.trail.length; j++) s.trail[j] *= fade;
    for (let j = 0; j < 25; j++) for (let k = Math.max(0, floor(x / 4) - 7); k <= Math.min(159, floor(x / 4) + 7); k++) {
      const p = j * 160 + k, strength = sat(1.4 - ((k * 4 - x) / 24) ** 2 - ((j * 4 - y) / 13) ** 2);
      if (strength > abs(s.trail[p])) s.trail[p] = s.face * strength;
    }
  }

  function drawField(s, P, good) {
    const c = s.field.getContext('2d');
    c.clearRect(0, 0, 320, 62);
    for (let j = 0; j < 10; j++) {
      c.fillStyle = green(0.68 - 0.044 * j);
      c.fillRect(0, 12 + 5 * j, 320, 5);
    }
    if (good) {
      c.fillStyle = C.bg;
      for (let k = 0; k < s.trail.length; k++) {
        const v = abs(s.trail[k]);
        if (v < 0.025) continue;
        c.globalAlpha = v * 0.78;
        c.fillRect(k % 160 * 2, 12 + floor(k / 160) * 2, 2, 2);
      }
      c.globalAlpha = 1;
    }
    let hero = false;
    function walker() {
      hero = true;
      const x = round(s.x / 2), y = round(s.y / 2) + 12;
      U.shadow(c, x, y, 0, 16);
      U.hero(c, x, y, { face: s.face, color: C.accent, h: round(14 + s.y * 0.115), run: s.moving ? s.stride : null });
    }
    for (const b of s.blades) {
      const { x, y, d, curl } = b, density = densityAt(d);
      if (!hero && y * 2 > s.y + 3) walker();
      if (good ? b.rank > density : d < 0.36) continue;
      const push = good ? s.trail[b.texel] : 0;
      const breeze = P.wind * (0.25 + 0.23 * sin(s.t * 3 - x / 21 + d * 3));
      const offset = round((curl * 0.35 + breeze + push) * b.h), h = Math.max(1, round(b.h * (1 - 0.82 * abs(push))));
      const w = good ? round((1.1 + d * 1.45) * Math.min(4, 1 / density)) : 1;
      if (abs(push) > 0.36) {
        c.fillStyle = greens[round(36 - abs(push) * 16)];
        c.fillRect(x, y + 11, offset, 1);
        continue;
      }
      c.fillStyle = b.tint;
      c.fillRect(x, y + 12 - Math.ceil(h * 0.62), w, Math.ceil(h * 0.62));
      c.fillRect(x + round(offset * 0.4), y + 12 - round(h * 0.86), Math.max(1, w - 1), Math.ceil(h * 0.48));
      c.fillStyle = b.tip;
      c.fillRect(x + offset, y + 12 - h, Math.max(1, w - 1), 1 + round(h / 5));
    }
    if (!hero) walker();

  }
  define('grass-rendering', {
    h: 404, fidelity: 'playable', play: { controls: 'arrows or hold to walk', tap: 'steer' },
    params: [range('wind', 'Wind', 0, 1, 0.65, 0.05), range('half', 'Trail half-life', 0.3, 5, 1.5, 0.1, ' s'), flag('map', 'Trample map')],
    hint: 'Walk a loop. The second meadow remembers the direction of each footprint and halves its strength over time. Fewer but wider blades cover the distance.',
    init: meadow, update: walk,
    draw(c, s, P, W, H) {
      const lanes = [
        { label: 'thin blades + hard cutoff', good: false, caption: 'the far third goes bare and the grass springs through your feet' },
        { label: 'thin by rank + widen', good: true, caption: 'stable blades face you at every depth and bend where you walked' },
      ];
      lanes.forEach((lane, i) => {
        const visible = s.blades.filter(b => i ? b.rank <= densityAt(b.d) : b.d >= 0.36);
        lane.verdict = `${visible.length} blades · ${visible.filter(b => b.d < 0.33).length} in the far third`;
      });
      U.lanes(c, H, lanes, (ctx, w, h, i) => {
        U.world(ctx, 0, 28, w, 62, { theme: 'dusk', line: 62, seed: 6 });
        for (const x of [24, 54, 142, 530, 586, 622]) U.prop(ctx, 'tree', x, 92, 18 + 18 * U.hash(x, 4));
        drawField(s, P, i);
        U.blit(ctx, s.field, 0, 66, w, 124);
        if (P.map && i) {
          U.panel(ctx, 12, 35, 166, 31);
          for (let k = 0; k < s.trail.length; k++) {
            const v = s.trail[k];
            if (abs(v) < 0.02) continue;
            ctx.globalAlpha = abs(v);
            ctx.fillStyle = v > 0 ? C.accent : C.info;
            ctx.fillRect(15 + k % 160, 38 + floor(k / 160), 1, 1);
          }
          ctx.globalAlpha = 1;
        }
      });
    },
  });

  // A cross section of the top-down depth map. The same columns build the
  // roof, clip the rain, reject splashes and keep the floor dry.
  const roof = x => abs(x - 160) >= 88 ? 212 : 86 + floor(abs(x - 160) / 4) * 2;
  const roofMap = Array.from({ length: 320 }, (_, x) => x >= 196 && x < 212 ? 76 : roof(x));
  const sheltered = x => roofMap[x] < 212;
  const stone = mix(C.blue, C.bg, 0.63), slate = mix(C.blue, C.bg, 0.36);
  function lodge() {
    const scene = canvas(320, 212), c = scene.getContext('2d');
    U.world(c, 0, 28, 320, 184, { theme: 'night', line: 184, seed: 4 });
    U.glow(c, 250, 94, 72, C.blue, 0.38);
    for (const x of [6, 40, 285, 316]) U.prop(c, 'tree', x, 213, x % 20 ? 48 : 78, { color: mix(C.teal, C.bg, 0.54) });
    c.fillStyle = bark; c.fillRect(84, 122, 152, 90);
    for (let y = 136; y < 212; y += 10) {
      c.fillStyle = timber; c.fillRect(90, y, 140, 8);
    }
    for (const x of [86, 226]) {
      c.fillStyle = C.bg; c.fillRect(x, 128, 10, 84);
      c.fillStyle = timber; c.fillRect(x + 2, 130, 4, 82);
    }
    for (const x of [118, 202]) {
      c.fillStyle = C.bg; c.fillRect(x - 16, 148, 32, 36);
      c.fillStyle = C.accent; c.fillRect(x - 12, 152, 24, 26);
      c.fillStyle = C.yellow; c.fillRect(x - 12, 152, 24, 14);
      c.fillStyle = bark; c.fillRect(x - 2, 152, 4, 26); c.fillRect(x - 12, 164, 24, 4);
      c.fillStyle = C.accent; c.fillRect(x - 17, 180, 34, 2);
      U.glow(c, x, 166, 48, C.accent, 0.72);
    }
    U.wall(c, 196, 76, 16, 50, stone);
    c.fillStyle = slate; c.fillRect(194, 76, 20, 6);
    for (let x = 72; x < 248; x += 2) {
      const y = roof(x);
      c.fillStyle = bark; c.fillRect(x, y, 2, 136 - y);
      c.fillStyle = stone; c.fillRect(x, y, 2, 12);
      c.fillStyle = x < 160 ? slate : C.blue; c.fillRect(x, y, 2, 4);
      if (x % 8 === 0) c.fillRect(x, y + 6, 4, 2);
    }
    c.fillStyle = timber; c.fillRect(82, 128, 156, 4);
    U.glow(c, 160, 115, 26, C.accent, 0.64);
    U.shape(c, 152, 105, 16, 14, C.accent, bark);
    U.hero(c, 160, 212, { h: 40, color: C.accent });
    return scene;
  }

  const stormLength = 12, rainEnd = 4;
  function wetness(t, amount, masked) {
    if (!amount) return 0;
    if (!masked) return t < rainEnd ? 1 : 0;
    return sat(Math.min(t / rainEnd, (stormLength - t) / (stormLength - rainEnd)) * amount);
  }
  function puddle(c, x, y, radius, t, raining) {
    if (radius < 2) return;
    const w = snap(radius);
    c.fillStyle = stone; c.fillRect(x - w, y - 2, w * 2, 6);
    c.fillStyle = slate; c.fillRect(x - w + 2, y - 4, w * 2 - 4, 6);
    c.fillStyle = C.blue; c.fillRect(x - w / 2, y - 2, w, 2);
    if (!raining) return;
    const p = (t * 2.4 + x * 0.47) % 1, r = snap(p * w * 0.76);
    c.fillStyle = C.ink; c.fillRect(x - r, y, 4, 2); c.fillRect(x + r - 4, y, 4, 2);
    if (p < 0.5) c.fillRect(x, y - snap(9 * sin(p * 6)), 2, 2);
  }

  // In the paired views the header counts errors, the footer gives the
  // second measurement shared with the graph or terrain below it.
  function compare(c, H, views, draw) {
    U.pair(c, H, views, draw);
    views.forEach((v, i) => U.text(c, v.result, (i + 1) * 320 - 12, 18, i ? C.good : C.bad, 12, 'right'));
  }
  // Half-resolution river. Each wet texel has a velocity, phase noise and
  // a depth tint. Paint into the same field sampled by both flow shaders.
  const rocks = [[60, 25, 11], [142, 17, 9], [222, 29, 12], [288, 18, 7]];
  const stream = x => 24 + 4 * sin(x / 28);
  const channel = (x, y) => 19 - abs(y - stream(x)) + 3 * U.noise1(x / 10, 43);
  const waterRamp = Array.from({ length: 64 }, (_, k) => {
    const deep = mix(C.blue, C.bg, 0.68);
    const color = k < 38 ? mix(deep, C.teal, k / 38) : mix(C.info, C.ink, (k - 38) / 25);
    return [1, 3, 5].map(n => parseInt(color.slice(n, n + 2), 16));
  });
  function river() {
    const surface = canvas(320, 48), ctx = surface.getContext('2d'), image = ctx.createImageData(320, 48);
    const field = [], texture = new Float32Array(64 * 64), rng = U.rng(38);
    for (let j = 0; j < 200; j++) {
      const x = floor(rng() * 64), y = floor(rng() * 64), len = 2 + rng() * 11;
      const shine = j % 7 ? rng() * 19 - 6 : 42;
      for (let k = 0; k < len; k++) {
        const row = (y + round(sin(k / 3 + j) * 0.8)) & 63;
        texture[row * 64 + ((x + k) & 63)] = shine;
      }
    }
    const banks = canvas(640, 96), b = banks.getContext('2d');
    U.field(b, 0, 0, 640, 96, { kind: 'grass', seed: 14 });
    for (let y = 0; y < 48; y++) for (let x = 0; x < 320; x++) {
      const depth = channel(x, y);
      if (depth <= 0) {
        b.fillStyle = depth > -1 ? C.yellow : depth > -3 ? timber : green(0.67);
        if (depth > -4) b.fillRect(x * 2, y * 2, 2, 2);
        if (depth < -2 && rng() < 0.08) {
          b.fillStyle = rng() < 0.1 ? C.yellow : C.good;
          b.fillRect(x * 2, y * 2, 2, 4);
        }
        continue;
      }
      let vx = 1, vy = cos(x / 28) / 7;
      let tint = 7 + 10 * U.vnoise(x / 19, y / 4, 14) + 17 * sat(1 - depth / 8);
      for (const [cx, cy, r] of rocks) {
        const dx = x - cx, dy = y - cy, d2 = Math.max(1, dx * dx + dy * dy);
        // Potential flow past a circle, with a bright collar of whitewater.
        const f = Math.min(1, r * r / d2) / d2;
        vx -= (dx * dx - dy * dy) * f;
        vy -= 2 * dx * dy * f;
        if (d2 < (r + 2) ** 2) tint += 18 + rng() * 15;
      }
      const speed = sat(depth / 5) / Math.max(1.15, hypot(vx, vy));
      const at = (x + y * 320) * 4;
      image.data[at + 3] = 255;
      field.push({ x, y, at, vx: vx * speed, vy: vy * speed, tint, noise: U.vnoise(x / 36, y / 18, 119) });
    }
    for (const [x, y] of [[13, 18], [87, 8], [251, 90], [270, 96], [410, 10], [564, 94], [624, 12]]) {
      U.prop(b, 'rock', x, y, 12);
    }
    return { t: 0, field, surface, ctx, image, texture, banks };
  }

  function paintCurrent(s, dt, P, I) {
    s.t += dt;
    const m = I.mouse;
    if (!m.down || !m.inside) { s.last = null; return; }
    const x = m.x / 2, y = (m.y % 136 - 28) / 2;
    if (y < 0 || y >= 48) { s.last = null; return; }
    if (s.last && !m.clicked) {
      const dx = x - s.last.x, dy = y - s.last.y, d = hypot(dx, dy);
      if (d < 0.3) return;
      for (const p of s.field) {
        const along = clamp(((p.x - x) * dx + (p.y - y) * dy) / (d * d), -1, 0);
        const r = hypot(p.x - x - along * dx, p.y - y - along * dy);
        if (r > 14) continue;
        const a = sat(1.6 - r / 9);
        p.vx = lerp(p.vx, dx / d, a); p.vy = lerp(p.vy, dy / d, a);
      }
    }
    s.last = { x, y };
  }

  function currents(s, P, lane) {
    const pixels = s.image.data, time = s.t * P.speed, distance = P.strength * 64;
    const sample = (x, y) => s.texture[(floor(y) & 63) * 64 + (floor(x) & 63)];
    for (const p of s.field) {
      const { x, y, at, vx, vy, tint, noise } = p;
      let wave;
      if (!lane || !distance) wave = sample(x - time * distance, y);
      else if (lane === 1) wave = sample(x - vx * distance * (time % 1), y - vy * distance * (time % 1));
      else {
        const t = time + (P.noise ? noise : 0), a = t % 1, b = (t + 0.5) % 1;
        const wa = 1 - abs(1 - 2 * a), wb = 1 - abs(1 - 2 * b);
        const u = vx * distance, v = vy * distance;
        wave = wa * sample(x - u * a + 13 * floor(t), y - v * a) +
          wb * sample(x - u * b + 32 + 13 * floor(t + 0.5), y - v * b + 32);
      }
      const rgb = waterRamp[clamp(round(tint + wave), 0, 63)];
      pixels[at] = rgb[0]; pixels[at + 1] = rgb[1]; pixels[at + 2] = rgb[2];
    }
    s.ctx.putImageData(s.image, 0, 0);
  }

  define('flow-maps', {
    h: 408, fidelity: 'live-sim', tip: 'Drag across a river to paint the flow direction',
    params: [range('strength', 'Travel per cycle', 0, 0.9, 0.3, 0.05, ' tiles'), range('speed', 'Cycles per second', 0.25, 2, 0.8, 0.05),
      flag('arrows', 'Flow arrows', true), flag('noise', 'Stagger resets', true)],
    hint: 'The yellow arrows show the sampled current. At a reset the outgoing layer has zero weight. Try more than a third of a tile of travel to stretch the ripples around rocks.',
    init: river, update: paintCurrent,
    draw(c, s, P, W, H) {
      const t = s.t * P.speed, weight = x => 1 - abs(1 - 2 * (x % 1));
      const jump = round(P.strength * 128 * s.field.reduce((max, p) => Math.max(max, hypot(p.vx, p.vy)), 0));
      U.lanes(c, H, [
        { label: 'scroll the whole texture', good: false, verdict: `${(128 * P.strength * P.speed).toFixed(1)} px/s straight across`, caption: 'the current points straight into the rocks' },
        { label: 'one flow sample', good: false, verdict: `up to ${jump} px per reset`, caption: 'the whole surface snaps back at the end of each cycle' },
        { label: 'crossfade two phases', good: true, verdict: P.strength ? `weight at reset  ${weight(0).toFixed(1)} + ${weight(0.5).toFixed(1)}` : '0 px/s', caption: 'each layer disappears while it resets, so the other carries the motion' },
      ], (ctx, w, h, i) => {
        ctx.save(); ctx.translate(0, 28);
        currents(s, P, i);
        U.blit(ctx, s.banks, 0, 0, w, 96);
        U.blit(ctx, s.surface, 0, 0, w, 96);
        if (P.arrows || s.last) for (const p of s.field) {
          if (p.x % 24 !== 0 || p.y % 14 !== 10) continue;
          const dx = (i ? p.vx : 1) * 21, dy = (i ? p.vy : 0) * 21;
          if (hypot(dx, dy) < 7) continue;
          const x = p.x * 2 - dx / 2, y = p.y * 2 - dy / 2;
          U.arrow(ctx, x, y + 2, x + dx, y + dy + 2, C.bg + '99', 2);
          U.arrow(ctx, x, y, x + dx, y + dy, C.yellow, 2);
        }
        for (const [x, y, r] of rocks) {
          U.shadow(ctx, x * 2, y * 2 + r, 0, r * 3);
          U.prop(ctx, 'rock', x * 2, y * 2 + r, 2.25 * r);
          U.prop(ctx, 'rock', x * 2 + r, y * 2 + r + 3, r);
        }
        if (s.last && i) U.circle(ctx, s.last.x * 2, s.last.y * 2, 28, null, C.ink);
        if (i && P.strength) {
          const phase = t + (i === 2 && P.noise ? s.field[0].noise : 0);
          U.bar(ctx, 8, 87, w - 16, 3, i === 1 ? t % 1 : weight(phase), i === 1 ? C.bad : C.good);
          if (i === 2) { ctx.fillStyle = C.blue; ctx.fillRect(8 + weight(phase) * (w - 16), 87, weight(phase + 0.5) * (w - 16), 3); }
        }
        ctx.restore();
      });
    },
  });
})();
