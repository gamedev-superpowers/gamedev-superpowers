// One small game on every machine: a dragon over a lake, among balloons. The rules of the game never change. The
// machine that draws it does, and each of its limits can be lifted to see which one shapes the picture.
(() => {
  const { U, GL, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, STAGE = 400, H = 524;
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;

  // ---------------------------------------------------------------- the world, in units. Ten units of height fill every screen
  const HIGH = 10, EYE = 3, BACK = 15, LAKE = 0.9, SPEED = 2.6, REPEAT = 22;
  const DEPTH = { peaks: -58, castle: -14, isles: -4 };
  const nearness = (z) => BACK / (BACK - z);
  const PERIOD = Object.fromEntries(Object.entries(DEPTH).map(([name, z]) => [name, REPEAT / nearness(z)]));
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const PAINT = Object.fromEntries(Object.entries({
    skin: '#2fbf7c', back: '#17876f', belly: '#fff0b4', sail: '#ff9d3c', bone: '#ffd98a', horn: '#fff3d2', eye: '#ffffff', pupil: '#1b1430',
    stone: '#a593c4', trim: '#c9b4d6', roof: '#e04f66', lit: '#ffdc6e', door: '#4a2f52', rock: '#6b5a8c', grass: '#3f9372', grassTop: '#6cbf7c', pine: '#1f6a63', pineTop: '#35917a',
    peak: '#6a4c97', snow: '#e8c9dc', wall: '#f1dcc0', wood: '#7a4a48', basket: '#8a5138', rope: '#5a3a3c',
    red: '#f2495c', white: '#fff4e2', blue: '#3f8ee8', yellow: '#ffd24a', violet: '#9b5de5', pink: '#ff9fc0',
    flame: '#ff7a2a', core: '#fff2a0',
  }).map(([name, hex]) => [name, rgb(hex)]));
  const SKY = ['#1c1a52', '#3a2a80', '#77398f', '#c24c86', '#f2745e', '#ffb060', '#ffe3a0'].map(rgb);
  const SUN = { x: 3.1, y: 4.8, r: 1.25 };
  const BALLOONS = [['red', 'white'], ['blue', 'yellow'], ['violet', 'pink']];
  const TEX = { none: 0, brick: 1, tiles: 2, rock: 3, scales: 4, cloth: 5, water: 6, wood: 7 };

  // ---------------------------------------------------------------- shapes: loose triangles that carry their paint
  class Soup {
    data = { position: [], normal: [], tint: [], uv: [], look: [], rig: [] };
    // look = texture, glow, how much light passes through. rig = which moving part a point belongs to
    tri(points, normals, tint, { uv = [[0, 0], [1, 0], [0, 1]], tex = 0, glow = 0, thin = 0, rig } = {}) {
      points.forEach((p, i) => {
        this.data.position.push(...p); this.data.normal.push(...normals[i]);
        this.data.tint.push(...(Array.isArray(tint[0]) ? tint[i] : tint));
        this.data.uv.push(...uv[i]); this.data.look.push(tex, glow, thin); this.data.rig.push(...(rig ? rig[i] : [0, 0, 0]));
      });
    }
    flat(a, b, c, tint, more) {
      const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      const unit = n.map((x) => x / l);
      this.tri([a, b, c], [unit, unit, unit], tint, more);
    }
    quad(a, b, c, d, tint, { su = 1, sv = 1, ...more } = {}) {
      this.flat(a, b, c, tint, { ...more, uv: [[0, 0], [su, 0], [su, sv]] });
      this.flat(a, c, d, tint, { ...more, uv: [[0, 0], [su, sv], [0, sv]] });
    }
    // one square of a landscape, with texture coordinates and, for round ground, normals from outside
    land(q, uv, tint, more, n) {
      for (const t of [[0, 1, 2], [0, 2, 3]]) { const o = { ...more, uv: t.map((i) => uv[i]) }; if (n) this.tri(t.map((i) => q[i]), t.map((i) => n[i]), tint, o); else this.flat(...t.map((i) => q[i]), tint, o); }
    }
    box(x, y, z, w, h, d, tint, { scale = 0.6, ...more } = {}) {
      const [l, r, b, t, n, f] = [x - w / 2, x + w / 2, y, y + h, z + d / 2, z - d / 2], o = { ...more };
      this.quad([l, b, n], [r, b, n], [r, t, n], [l, t, n], tint, { ...o, su: w * scale, sv: h * scale });
      this.quad([r, b, n], [r, b, f], [r, t, f], [r, t, n], tint, { ...o, su: d * scale, sv: h * scale });
      this.quad([l, b, f], [l, b, n], [l, t, n], [l, t, f], tint, { ...o, su: d * scale, sv: h * scale });
      this.quad([l, t, n], [r, t, n], [r, t, f], [l, t, f], tint, { ...o, su: w * scale, sv: d * scale });
    }
    // rings of points joined into a skin. ring(i) gives its points and their normals
    skin(count, sides, at, tint, { su = 1, sv = 1, facet, ...more } = {}) {
      for (let i = 0; i < count; i++) for (let k = 0; k < sides; k++) {
        const q = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]].map(([a, b]) => ({ ...at(a, b), uv: [(b / sides) * su, (a / count) * sv] }));
        const paint = typeof tint === 'function' ? tint(i, k) : tint;
        for (const t of [[0, 1, 2], [0, 2, 3]]) {
          const v = t.map((j) => q[j]), o = { ...more, uv: v.map((p) => p.uv) };
          if (facet) this.flat(...v.map((p) => p.p), paint, o); else this.tri(v.map((p) => p.p), v.map((p) => p.n), paint, o);
        }
      }
    }
    lathe(x, y, z, profile, sides, tint, more = {}) {
      this.skin(profile.length - 1, sides, (i, k) => {
        const [r, h] = profile[i], [r0, h0] = profile[Math.max(0, i - 1)], [r1, h1] = profile[Math.min(profile.length - 1, i + 1)];
        const a = (k / sides) * TAU, nr = h1 - h0, ny = r0 - r1, l = Math.hypot(nr, ny) || 1;
        return { p: [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r], n: [(Math.sin(a) * nr) / l, ny / l, (Math.cos(a) * nr) / l] };
      }, tint, more);
    }
    ball(x, y, z, rx, ry, rz, tint, sides, more = {}) {
      const rows = Math.max(3, sides >> 1);
      this.skin(rows, sides, (i, k) => {
        const a = (k / sides) * TAU, b = (i / rows) * Math.PI - Math.PI / 2, n = [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)];
        return { p: [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], n };
      }, tint, more);
    }
    cone(from, to, radius, tint, sides, more = {}) {
      const axis = to.map((v, i) => v - from[i]), l = Math.hypot(...axis), d = axis.map((v) => v / l);
      const s = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const e = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]], el = Math.hypot(...e), u = e.map((v) => v / el);
      const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const at = (k) => { const a = (k / sides) * TAU, n = u.map((v, i) => v * Math.cos(a) + w[i] * Math.sin(a)); return { p: from.map((v, i) => v + n[i] * radius), n }; };
      for (let k = 0; k < sides; k++) { const p = at(k), q = at(k + 1), m = p.n.map((v, i) => (v + q.n[i]) / 2); this.tri([p.p, q.p, to], [p.n, q.n, m], tint, more); }
    }
    get geometry() {
      return this.made ||= (() => {
        const g = new T.BufferGeometry();
        for (const [name, size] of [['position', 3], ['normal', 3], ['tint', 3], ['uv', 2], ['look', 3], ['rig', 3]]) g.setAttribute(name, new T.Float32BufferAttribute(this.data[name], size));
        return g;
      })();
    }
  }

  // The dragon looks along +x. The same rig runs here, for the line drawings, and in the vertex shader.
  const SPINE = [[1.08, 0.60, 0.17], [0.80, 0.42, 0.17], [0.46, 0.12, 0.27], [0.05, -0.04, 0.33], [-0.35, -0.02, 0.27], [-0.72, 0.05, 0.15], [-1.05, 0.20, 0.085], [-1.32, 0.42, 0.045], [-1.45, 0.62, 0.015]];
  const spine = (u) => {
    const x = clamp(u, 0, 1) * (SPINE.length - 1), i = Math.min(SPINE.length - 2, Math.floor(x)), f = x - i;
    const [a, b, c, d] = [SPINE[Math.max(0, i - 1)], SPINE[i], SPINE[i + 1], SPINE[Math.min(SPINE.length - 1, i + 2)]];
    return b.map((v, k) => 0.5 * (2 * v + (c[k] - a[k]) * f + (2 * a[k] - 5 * v + 4 * c[k] - d[k]) * f * f + (3 * v - a[k] - 3 * c[k] + d[k]) * f * f * f));
  };
  const WING = { shoulder: [0.32, 0], elbow: [0.50, 0.55], wrist: [0.34, 0.92], tips: [[-0.10, 1.62], [-0.55, 1.28], [-0.78, 0.78]], root: [-0.50, 0.02] };
  const RIG = `
    vec3 rigged(vec3 p, vec3 rig, float flap, float jaw, inout vec3 n) {
      if (rig.x > 0.5 && rig.x < 1.5) {
        float a = 0.32 + 0.72 * sin(flap), b = 0.12 + 0.95 * sin(flap - 0.9), r = rig.y;
        vec2 q = min(r, 0.6) * vec2(sin(a), cos(a)) + max(r - 0.6, 0.0) * vec2(sin(b), cos(b));
        float f = mix(a, b, smoothstep(0.35, 0.95, r));
        n = vec3(n.x, n.y * cos(f), -rig.z * n.y * sin(f));
        p = vec3(p.x, 0.16 + q.x + p.y * cos(f), rig.z * (0.12 + q.y) - rig.z * p.y * sin(f));
      } else {
        if (rig.x > 1.5) { vec2 d = p.xy - vec2(1.12, 0.52); float c = cos(jaw), s = sin(jaw); p.xy = vec2(1.12, 0.52) + vec2(c * d.x + s * d.y, c * d.y - s * d.x); }
        float t = max(0.0, -p.x - 0.25), h = max(0.0, p.x - 0.4);
        p.y += 0.20 * t * sin(flap - 2.6 * t) + 0.07 * h * sin(flap - 1.2);
      }
      p.y -= 0.09 * sin(flap);
      return p;
    }`;
  function rigged([x, y, z], [kind, r, side], flap, jaw) {
    if (kind === 1) {
      const a = 0.32 + 0.72 * Math.sin(flap), b = 0.12 + 0.95 * Math.sin(flap - 0.9), i = Math.min(r, 0.6), o = Math.max(r - 0.6, 0);
      [y, z] = [0.16 + i * Math.sin(a) + o * Math.sin(b) + y, side * (0.12 + i * Math.cos(a) + o * Math.cos(b))];
    } else {
      if (kind === 2) { const dx = x - 1.12, dy = y - 0.52, c = Math.cos(jaw), s = Math.sin(jaw); [x, y] = [1.12 + c * dx + s * dy, 0.52 + c * dy - s * dx]; }
      const t = Math.max(0, -x - 0.25), h = Math.max(0, x - 0.4);
      y += 0.2 * t * Math.sin(flap - 2.6 * t) + 0.07 * h * Math.sin(flap - 1.2);
    }
    return [x, y - 0.09 * Math.sin(flap), z];
  }

  const memo = (make) => { const kept = new Map(); return (...key) => { const k = key.join(); if (!kept.has(k)) kept.set(k, make(...key)); return kept.get(k); }; };

  const dragon = memo((lod) => {
    const s = new Soup(), sides = [6, 10, 22][lod], rows = [9, 18, 46][lod], round = [6, 9, 18][lod], P = PAINT;
    s.skin(rows, sides, (i, k) => {
      const u = i / rows, [x, y, r] = spine(u), [x1, y1] = spine(u + 0.01), [x0, y0] = spine(u - 0.01), l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const up = [(y1 - y0) / l, -(x1 - x0) / l], a = (k / sides) * TAU, c = Math.cos(a), d = Math.sin(a);
      return { p: [x + up[0] * c * r, y + up[1] * c * r, d * r * 0.92], n: [up[0] * c, up[1] * c, d] };
    }, (i, k) => { const c = Math.cos(((k + 0.5) / sides) * TAU); return c > 0.72 ? P.back : c < -0.35 ? P.belly : P.skin; }, { tex: TEX.scales, su: 4, sv: 7 });
    s.ball(1.16, 0.70, 0, 0.27, 0.24, 0.23, P.skin, round, { tex: TEX.scales });
    s.ball(1.42, 0.61, 0, 0.23, 0.115, 0.16, P.skin, round, { tex: TEX.scales });
    s.ball(1.38, 0.50, 0, 0.21, 0.06, 0.13, P.belly, round, { rig: Array(3).fill([2, 0, 0]) });
    for (const z of [-1, 1]) {
      s.ball(1.24, 0.80, z * 0.17, 0.095, 0.115, 0.07, P.eye, round, { glow: 0.12 });
      s.ball(1.285, 0.80, z * 0.215, 0.045, 0.07, 0.04, P.pupil, Math.max(5, round >> 1));
      s.cone([1.04, 0.86, z * 0.12], [0.78, 1.16, z * 0.24], 0.065, P.horn, round);
      s.cone([1.0, 0.66, z * 0.18], [0.76, 0.66, z * 0.34], 0.07, P.sail, round);
      for (const x of [0.32, -0.3]) { s.ball(x, -0.24, z * 0.17, 0.12, 0.2, 0.1, P.skin, round, { tex: TEX.scales }); s.ball(x + 0.03, -0.42, z * 0.18, 0.13, 0.07, 0.09, P.back, round); }
    }
    for (let i = 0; i < 8; i++) {
      const u = 0.13 + i * 0.1, [x, y, r] = spine(u), size = 0.1 + 0.1 * Math.sin(Math.min(1, u * 1.5) * Math.PI);
      s.cone([x + 0.02, y + r * 0.86, 0], [x - size * 0.7, y + r + size, 0], size * 0.55, P.sail, 4);
    }
    const tip = spine(1);
    s.flat([tip[0] + 0.06, tip[1] - 0.1, 0], [tip[0] + 0.14, tip[1] + 0.16, 0], [tip[0] - 0.14, tip[1] + 0.3, 0], P.sail);
    s.flat([tip[0] + 0.06, tip[1] - 0.1, 0], [tip[0] - 0.14, tip[1] + 0.3, 0], [tip[0] - 0.2, tip[1] + 0.02, 0], P.sail);
    for (const side of [1, -1]) {
      const { shoulder, elbow, wrist, tips, root } = WING, cut = [1, 3, 8][lod];
      const pull = (a, b) => [lerp(lerp(a[0], b[0], 0.5), wrist[0], 0.2), lerp(lerp(a[1], b[1], 0.5), wrist[1], 0.2)];
      const patch = (a, b, c, tint) => {
        for (let i = 0; i < cut; i++) for (let j = 0; j < cut - i; j++) {
          const at = (m, n) => { const u = m / cut, v = n / cut; return [a[0] + (b[0] - a[0]) * u + (c[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v]; };
          for (const t of [[at(i, j), at(i + 1, j), at(i, j + 1)], ...(j < cut - i - 1 ? [[at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]] : [])])
            s.tri(t.map(([x]) => [x, 0, 0]), Array(3).fill([0, 1, 0]), tint, { rig: t.map(([, r]) => [1, r, side]), uv: t.map(([x, r]) => [x * 1.5, r * 1.5]), tex: TEX.cloth, thin: 1 });
        }
      };
      const shade = P.sail.map((v) => v * 0.88);
      [[tips[0], tips[1]], [tips[1], tips[2]], [tips[2], root]].forEach(([a, b], i) => { const m = pull(a, b); patch(wrist, a, m, i % 2 ? shade : P.sail); patch(wrist, m, b, i % 2 ? shade : P.sail); });
      patch(wrist, root, elbow, P.sail); patch(elbow, root, shoulder, shade);
      const rod = (a, b, ra, rb, tint) => {
        const parts = [1, 3, 8][lod], n = [4, 5, 8][lod];
        const dx = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dx, dr);
        const at = (i, k) => { const u = i / parts, w = lerp(ra, rb, u), g = (k / n) * TAU, across = Math.cos(g) * w; return { p: [a[0] + dx * u + (dr / l) * across, Math.sin(g) * w, 0], r: a[1] + dr * u - (dx / l) * across, n: [Math.cos(g) * (dr / l), Math.sin(g), 0] }; };
        for (let i = 0; i < parts; i++) for (let k = 0; k < n; k++) { const q = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]; for (const t of [[0, 1, 2], [0, 2, 3]]) s.tri(t.map((j) => q[j].p), t.map((j) => q[j].n), tint, { rig: t.map((j) => [1, q[j].r, side]) }); }
      };
      rod(shoulder, elbow, 0.075, 0.055, P.skin); rod(elbow, wrist, 0.055, 0.045, P.skin);
      tips.forEach((tip) => rod(wrist, tip, 0.034, 0.012, P.bone));
    }
    return s;
  });

  const balloon = memo((kind, lod) => {
    const s = new Soup(), sides = [8, 16, 40][lod], rows = [5, 10, 26][lod], [a, b] = BALLOONS[kind].map((name) => PAINT[name]);
    const profile = Array.from({ length: rows + 1 }, (_, i) => { const u = i / rows, r = Math.sin(Math.PI * u ** 0.72); return [0.44 * Math.max(r, u < 0.5 ? 0.13 : 0), u * 1.02 - 0.3]; });
    s.lathe(0, 0, 0, profile, sides, (i, k) => (Math.floor((k / sides) * 8) % 2 ? a : b), { tex: TEX.cloth, su: 8, sv: 3, thin: 0.55 });
    s.box(0, -0.66, 0, 0.24, 0.17, 0.2, PAINT.basket, { tex: TEX.wood, scale: 3 });
    for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) s.box(x * 0.085, -0.5, z * 0.07, 0.02, 0.24, 0.02, PAINT.rope);
    return s;
  });

  const slope = (at, i, j) => { const [a, b, c, d] = [at(i + 1, j), at(i - 1, j), at(i, Math.min(5, j + 1)), at(i, Math.max(0, j - 1))], u = a.map((v, k) => v - b[k]), v = c.map((w, k) => w - d[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map((w) => w / l); };
  const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const wave = (x, period, list) => list.reduce((sum, [turns, size, shift]) => sum + size * Math.sin((x / period) * TAU * turns + shift), 0);
  const ridge = (x, row) => { const p = PERIOD.peaks; return row ? 9 + wave(x, p, [[2, 2.6, 0.6], [5, 2.3, 2], [11, 1.1, 1], [23, 0.45, 0]]) : 13.5 + wave(x, p, [[1, 2.2, 3.4], [3, 3.4, 0.4], [7, 2.1, 2.2], [17, 0.9, 4]]); };
  const peaks = memo((lod) => {
    const s = new Soup(), n = [44, 90, 220][lod], p = PERIOD.peaks, hash = (i, j) => U.hash(((i % n) + n) % n, j, 5) - 0.5;
    [0, 1].forEach((row) => {
      const at = (i, j) => { const x = (i / n) * p, top = ridge(x, row), u = j / 4; return [x + hash(i, j) * (p / n) * 0.7 * (j < 4 ? 1 : 0), top * u ** 1.25 + (j && j < 4 ? hash(i, j + 9) * 1.3 : 0) - (j ? 0 : 1), row * 6 + (1 - u) * 9]; };
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], high = q[2][1];
        const tint = !row && j === 3 && high > 13.2 ? PAINT.snow : PAINT.peak.map((v) => v * (row ? 0.86 : 1));
        s.land(q, SQUARE.map(([a, b]) => [((i + a) / n) * 44, j + b]), tint, { tex: TEX.rock }, lod > 1 && SQUARE.map(([a, b]) => slope((x, y) => at(x, Math.min(4, y)), i + a, j + b)));
      }
    });
    return s;
  });

  // The castle and its shore, on a strip that repeats
  const KEEP = [ // x, z, radius, foot, height, roof
    [-3.6, 0.6, 0.72, 1.7, 3.7, 1.7], [-1.9, 1.5, 0.6, 1.7, 2.9, 1.3], [0.1, -0.6, 1.05, 2.0, 6.0, 2.7], [1.35, 0.5, 0.55, 2.0, 7.3, 1.6], [2.5, 1.4, 0.62, 1.7, 3.0, 1.4], [4.0, 0.4, 0.78, 1.6, 4.3, 1.9],
  ];
  const WALLS = [[-2.75, 1.0, 1.7, 1.7, 2.1], [0.3, 1.5, 3.9, 1.7, 2.3], [3.25, 0.9, 1.5, 1.6, 2.4], [0.3, 0.2, 2.9, 2.0, 4.0]]; // x, z, width, foot, height
  const shore = (x) => {
    const p = PERIOD.castle, d = Math.abs(((x + p / 2 + p * 9) % p) - p / 2), side = ((x % p) + p) % p;
    const mound = 1.75 * Math.exp(-((d / 5.6) ** 4)), farm = 0.75 * Math.exp(-(((side - 19) / 6.5) ** 4)), woods = 0.95 * Math.exp(-(((side - 32.5) / 3) ** 4));
    return Math.max(mound, farm, woods) + 0.12 * wave(x, p, [[9, 1, 0], [16, 0.7, 2]]) - 0.32;
  };
  const castle = memo((lod) => {
    const s = new Soup(), p = PERIOD.castle, n = [40, 84, 200][lod], P = PAINT, sides = [7, 12, 28][lod];
    const at = (i, j) => { const x = (i / n) * p - p / 2, u = j / 5; return [x + (U.hash(((i % n) + n) % n, j, 3) - 0.5) * 0.4, LAKE + (j === 5 ? 0.98 : [-0.4, 0.18, 0.55, 0.85, 1][j] ?? 1) * (j ? shore(x) + 0.3 : 0.2) - (j ? 0.3 : 0.4), 5.4 - u * 7.5]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) s.land(SQUARE.map(([a, b]) => at(i + a, j + b)), SQUARE.map(([a, b]) => [((i + a) / n) * 40, j + b]), j < 1 ? P.rock : j < 2 ? P.grass : P.grassTop, { tex: TEX.rock }, lod > 1 && SQUARE.map(([a, b]) => slope(at, i + a, j + b)));
    const pane = (x, y, z, w, h) => s.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], P.lit, { glow: 1 });
    for (const [x, z, r, foot, h, roof] of KEEP) {
      const y = LAKE + foot - 0.6, top = h + 0.6;
      s.lathe(x, y, z, [[r * 1.08, 0], [r, top * 0.5], [r * 0.97, top - 0.35]], sides, P.stone, { tex: TEX.brick, su: 5, sv: top * 0.7 });
      s.lathe(x, y + top - 0.35, z, [[r * 0.97, 0], [r * 1.2, 0.16], [r * 1.2, 0.42]], sides, P.trim, { tex: TEX.brick, su: 5, sv: 0.6 });
      s.lathe(x, y + top + 0.07, z, [[r * 1.34, 0], [r * 0.62, roof * 0.48], [0.01, roof]], sides, P.roof, { tex: TEX.tiles, su: 6, sv: 3 });
      s.box(x, y + top + roof, z, 0.05, 0.55, 0.05, P.wood);
      s.flat([x, y + top + roof + 0.55, z], [x, y + top + roof + 0.22, z], [x - 0.62, y + top + roof + 0.4, z], P.yellow, { tex: 0 });
      pane(x, y + top - 1.25, z + r * 1.04, r * 0.36, 0.5);
      if (h > 4.2) { pane(x - r * 0.42, y + top - 2.6, z + r * 0.98, r * 0.26, 0.45); pane(x + r * 0.3, y + top - 3.7, z + r * 1.04, r * 0.26, 0.45); }
    }
    for (const [x, z, w, foot, h] of WALLS) {
      const y = LAKE + foot - 0.6, top = h + 0.6;
      s.box(x, y, z, w, top, 0.7, P.stone, { tex: TEX.brick, scale: 0.7 });
      const teeth = Math.round(w / 0.42);
      for (let i = 0; i < teeth; i += 1) s.box(x - w / 2 + ((i + 0.5) / teeth) * w, y + top, z + 0.2, 0.22, 0.24, 0.24, P.trim);
    }
    s.box(0.3, LAKE + 1.2, 1.9, 1.5, 2.15, 0.5, P.trim, { tex: TEX.brick, scale: 0.7 });
    s.quad([-0.1, LAKE + 1.3, 2.17], [0.7, LAKE + 1.3, 2.17], [0.7, LAKE + 2.5, 2.17], [-0.1, LAKE + 2.5, 2.17], P.door, { tex: TEX.wood });
    pane(-0.95, LAKE + 2.6, 1.87, 0.28, 0.42); pane(1.6, LAKE + 2.6, 1.87, 0.28, 0.42); pane(-0.5, LAKE + 4.4, 0.57, 0.26, 0.5); pane(0.5, LAKE + 4.7, 0.57, 0.26, 0.5);
    const fir = (x, z, h) => { const y = LAKE + shore(x) - 0.12; s.box(x, y, z, 0.12, 0.4, 0.12, P.wood); s.lathe(x, y + 0.25, z, [[h * 0.3, 0], [h * 0.13, h * 0.42]], lod + 5, P.pine, {}); s.lathe(x, y + 0.25 + h * 0.3, z, [[h * 0.24, 0], [0.01, h * 0.7]], lod + 5, P.pineTop, {}); };
    const random = U.rng(8);
    for (let i = 0; i < [26, 46, 90][lod]; i++) { const x = i % 2 ? 26.5 + random() * 9 - (random() < 0.5 ? 0 : p) : (random() < 0.5 ? 6.2 + random() * 7 : -6 - random() * 4); if (shore(x) > 0.1) fir(((x + p / 2 + p) % p) - p / 2, random() * 3.4, 0.9 + random() * 1.15); }
    for (const [x, z, k] of [[15.4, 1.2, 1], [17.1, 0.2, 1.25], [21.4, 1.4, 0.95]]) {
      const y = LAKE + shore(x) - 0.2, w = 1.15 * k, h = 0.85 * k, d = 0.9;
      s.box(x, y, z, w, h, d, P.wall, { tex: TEX.wood });
      const e = w / 2 + 0.12, t = y + h + 0.75 * k;
      s.quad([x - e, y + h, z + d / 2 + 0.1], [x + e, y + h, z + d / 2 + 0.1], [x + e * 0.8, t, z], [x - e * 0.8, t, z], P.roof, { tex: TEX.tiles, su: 2 });
      pane(x - w * 0.22, y + h * 0.35, z + d / 2 + 0.02, 0.22, 0.3); pane(x + w * 0.24, y + h * 0.35, z + d / 2 + 0.02, 0.22, 0.3);
    }
    const mx = 19.3, my = LAKE + shore(19.3) - 0.2;
    s.lathe(mx, my, 1.1, [[0.62, 0], [0.42, 2.3]], sides, P.wall, { tex: TEX.brick, su: 5, sv: 2 }); s.lathe(mx, my + 2.3, 1.1, [[0.54, 0], [0.01, 0.7]], sides, P.roof, { tex: TEX.tiles, su: 4 });
    pane(mx, my + 1.2, 1.64, 0.24, 0.34);
    for (let i = 0; i < 4; i++) { const a = 0.45 + (i * Math.PI) / 2, c = Math.cos(a), d = Math.sin(a), o = [mx, my + 2.15, 1.75]; s.quad([o[0] - d * 0.05, o[1] + c * 0.05, o[2]], [o[0] + c * 1.5 - d * 0.05, o[1] + d * 1.5 + c * 0.05, o[2]], [o[0] + c * 1.5 - d * 0.36, o[1] + d * 1.5 + c * 0.36, o[2]], [o[0] + c * 0.35 - d * 0.36, o[1] + d * 0.35 + c * 0.36, o[2]], P.white, { tex: TEX.wood }); }
    return s;
  });

  const isles = memo((lod) => {
    const s = new Soup(), sides = [6, 9, 18][lod], P = PAINT;
    for (const [x, r, h] of [[4, 1.5, 0.55], [6.1, 0.8, 0.3], [17.5, 1.9, 0.5], [23.2, 0.7, 0.35]]) {
      s.lathe(x, LAKE - 0.25, 0, [[r * 1.1, 0], [r * 0.86, h * 0.62], [r * 0.4, h * 1.2], [0.01, h * 1.3]], sides, (i) => (i ? P.grass : P.rock), { tex: TEX.rock, su: 5, sv: 1, facet: lod < 2 });
      for (let i = 0; i < r * 2.4; i++) { const dx = (U.hash(i, x, 1) - 0.5) * r * 1.1, k = 0.7 + U.hash(i, x, 2) * 0.75, z = (U.hash(i, x, 3) - 0.5) * r * 0.5; s.box(x + dx, LAKE + h * 0.6, z, 0.09, 0.3, 0.09, P.wood); s.lathe(x + dx, LAKE + h * 0.6 + 0.2, z, [[k * 0.3, 0], [k * 0.12, k * 0.5]], lod + 5, P.pine); s.lathe(x + dx, LAKE + h * 0.6 + 0.2 + k * 0.33, z, [[k * 0.24, 0], [0.01, k * 0.75]], lod + 5, P.pineTop); }
    }
    return s;
  });

  const flame = memo((frame) => {
    const s = new Soup(), l = [0.62, 0.5][frame % 2];
    for (const [k, tint] of [[1, PAINT.flame], [0.58, PAINT.core]]) s.skin(5, 7, (i, n) => { const u = i / 5, r = 0.23 * k * Math.sin(Math.PI * Math.min(1, u * 0.62 + 0.38 * u * u)) * (u < 1 ? 1 : 0), a = (n / 7) * TAU; return { p: [0.24 * k - u * l * k, Math.cos(a) * r, Math.sin(a) * r + (1 - k) * 0.5], n: [0, Math.cos(a), Math.sin(a)] }; }, tint, { glow: 1 });
    return s;
  });
  const burst = memo((frame) => {
    const s = new Soup(), out = [0.3, 0.52, 0.62][frame], size = [0.2, 0.15, 0.07][frame];
    if (!frame) s.ball(0, 0, 0, 0.3, 0.3, 0.1, PAINT.core, 8, { glow: 1 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + frame, x = Math.cos(a) * out, y = Math.sin(a) * out; s.ball(x, y, 0.2, size, size, 0.05, [PAINT.flame, PAINT.core, PAINT.white][i % 3], 6, { glow: 1 }); }
    return s;
  });

  // The three.js build of this site leaves out what no demo had used yet. These are small enough to have here.
  class Four {
    constructor(...v) { this.set(...v); }
    set(x = 0, y = 0, z = 0, w = 0) { Object.assign(this, { x, y, z, w }); return this; }
    toArray(out, at) { out[at] = this.x; out[at + 1] = this.y; out[at + 2] = this.z; out[at + 3] = this.w; }
  }
  const stack = (data, size, depth) => Object.assign(new T.Texture(), { isDataArrayTexture: true, image: { data, width: size, height: size, depth }, wrapR: T.ClampToEdgeWrapping, flipY: false, unpackAlignment: 1, layerUpdates: new Set() });
  const ADD = { transparent: true, depthWrite: false, blending: 5, blendSrc: 201, blendDst: 201 }; // one plus one

  // ---------------------------------------------------------------- textures: one gray detail per material, made here
  const lattice = (x, y, n, seed) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), h = (p, q) => U.hash(((p % n) + n) % n, ((q % n) + n) % n, seed); return lerp(lerp(h(i, j), h(i + 1, j), a), lerp(h(i, j + 1), h(i + 1, j + 1), a), b); };
  const cloudy = (u, v, n, seed) => (lattice(u * n, v * n, n, seed) * 4 + lattice(u * n * 2, v * n * 2, n * 2, seed + 1) * 2 + lattice(u * n * 4, v * n * 4, n * 4, seed + 2)) / 7;
  const DETAIL = [
    () => 0.5,
    (u, v) => { const row = Math.floor(v * 4), x = (u * 2 + (row % 2) * 0.5) % 1, y = (v * 4) % 1, edge = Math.min(x * 2, (1 - x) * 2, y, 1 - y), brick = 0.42 + 0.3 * U.hash(Math.floor(u * 2 + (row % 2) * 0.5) % 2, row, 4); return edge < 0.09 ? 0.16 : brick + (cloudy(u, v, 8, 2) - 0.5) * 0.35; },
    (u, v) => { const row = Math.floor(v * 4), x = (u * 4 + (row % 2) * 0.5) % 1 - 0.5, y = (v * 4) % 1; return clamp(0.25 + 0.55 * y - 0.5 * x * x + (Math.abs(x) > 0.44 ? -0.2 : 0), 0.08, 1); },
    (u, v) => clamp((cloudy(u, v, 4, 11) - 0.5) * 1.7 + 0.5, 0, 1),
    (u, v) => { const row = Math.floor(v * 4), x = (u * 4 + (row % 2) * 0.5) % 1 - 0.5, y = (v * 4) % 1; const r = Math.hypot(x * 1.1, y - 0.1); return clamp(r < 0.62 ? 0.78 - r * 0.55 : 0.26, 0, 1); },
    (u, v) => 0.5 + 0.07 * Math.sin(u * TAU * 24) + 0.07 * Math.sin(v * TAU * 24) + (cloudy(u, v, 4, 21) - 0.5) * 0.3,
    (u, v) => { const a = cloudy(u, v, 4, 31), b = cloudy(v, u, 4, 37); return clamp(1 - Math.abs(a - b) * 5, 0, 1); },
    (u, v) => { const x = (u * 4) % 1; return x < 0.09 ? 0.15 : 0.5 + 0.25 * (U.hash(Math.floor(u * 4), 0, 6) - 0.5) + (lattice(u * 16, v * 4, 16, 44) - 0.5) * 0.35; },
  ];
  const detail = memo((size, levels, sharp) => {
    const data = new Uint8Array(size * size * 8 * 4);
    let k = 0;
    for (const paint of DETAIL) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = Math.round(clamp(paint((x + 0.5) / size, (y + 0.5) / size), 0, 1) * (levels - 1)) / (levels - 1); data[k] = data[k + 1] = data[k + 2] = v * 255; data[k + 3] = 255; k += 4; }
    const t = stack(data, size, 8);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = sharp ? T.NearestFilter : T.LinearFilter;
    t.minFilter = sharp ? T.NearestFilter : T.LinearMipmapLinearFilter; t.generateMipmaps = !sharp; t.anisotropy = size > 200 ? 8 : 1; t.needsUpdate = true;
    return t;
  });

  // ---------------------------------------------------------------- one shader for every age of hardware
  // AGE 0 bakes flat pictures for the 2D machines. 1 lights by vertex and can snap, warp and dither. 2 filters textures. 4 lights by pixel.
  const LIGHTS = 4;
  const COMMON = `
    precision highp sampler2DArray;
    uniform vec3 uEye; uniform float uFlip, uTime, uCam, uSmooth;
    uniform vec4 uFire[${LIGHTS}];
    const vec3 SUN = vec3(${(SUN.x / BACK).toFixed(4)}, ${((SUN.y - EYE) / BACK).toFixed(4)}, -1.0);
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
    vec3 ramp(float h) { ${SKY.map((c, i) => `vec3 k${i} = vec3(${c.map((v) => v.toFixed(3))});`).join(' ')} float x = clamp((1.0 - h) * 6.0, 0.0, 5.999); int i = int(x); float f = fract(x);
      vec3 a = i == 0 ? k0 : i == 1 ? k1 : i == 2 ? k2 : i == 3 ? k3 : i == 4 ? k4 : k5, b = i == 0 ? k1 : i == 1 ? k2 : i == 2 ? k3 : i == 3 ? k4 : i == 4 ? k5 : k6; return mix(a, b, f); }`;
  const SCREEN = `
    vec3 screen(vec3 c) {
      #if AGE == 1
        if (uSmooth < 0.5) { // 5 bits a channel, spread over a 4 by 4 pattern
          ivec2 p = ivec2(gl_FragCoord.xy) & 3; int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
          c = floor(clamp(c, 0.0, 1.0) * 31.0 + (float(m[p.x + p.y * 4]) + 0.5) / 16.0) / 31.0;
        }
      #endif
      return c;
    }`;
  const VERT = `${COMMON}${RIG}
    attribute vec3 tint, look, rig;
    uniform float uFlap, uJaw, uPuff; uniform vec2 uSnap;
    varying vec3 vWorld, vNormal, vTint, vLook, vWarp, vLight; varying vec2 vUv;
    void main() {
      vec3 n = normal, p = position;
      #ifdef RIGGED
        p = rigged(p, rig, uFlap, uJaw, n);
      #endif
      vec4 w = modelMatrix * vec4(p, 1.0);
      n = normalize(mat3(modelMatrix) * n);
      vWorld = w.xyz; vNormal = n; vTint = tint; vLook = look; vUv = uv;
      if (uFlip > 0.5) w.y = ${(2 * LAKE).toFixed(2)} - w.y;
      gl_Position = projectionMatrix * viewMatrix * w;
      float key = dot(n, normalize(vec3(0.42, 0.66, 0.62)));
      key = mix(max(key, 0.0), 0.35 + 0.65 * abs(key), look.z);
      vLight = vec3(0.50, 0.44, 0.64) + vec3(0.72, 0.60, 0.42) * key + vec3(0.30, 0.16, 0.06) * max(0.0, dot(n, normalize(vec3(0.6, 0.1, -0.7))));
      #if AGE != 0
        for (int i = 0; i < ${LIGHTS}; i++) { vec3 d = uFire[i].xyz - w.xyz; vLight += vec3(1.0, 0.5, 0.18) * uFire[i].w * 1.3 / (1.0 + dot(d, d) * 1.2); }
      #else
        vLight = vec3(key);
      #endif
      #if AGE == 1
        if (uSnap.x > 0.5) gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap * 0.5 + 0.5) / (uSnap * 0.5) * gl_Position.w;
      #endif
      vWarp = vec3(uv, 1.0) * gl_Position.w;
    }`;
  const FRAG = `${COMMON}${SCREEN}
    uniform sampler2DArray uDetail; uniform float uWarp, uBands; uniform vec4 uHaze;
    varying vec3 vWorld, vNormal, vTint, vLook, vWarp, vLight; varying vec2 vUv;
    void main() {
      if (uFlip > 0.5 && vWorld.y < ${LAKE.toFixed(2)}) discard;
      vec2 uv = vUv;
      #if AGE == 1
        if (uWarp > 0.5) uv = vWarp.xy / vWarp.z;
      #endif
      int cell = int(vLook.x + 0.5);
      #if AGE == 0
        float q = vLight.x;
        if (uBands > 0.5) q = min(floor(q * uBands * 1.02), uBands - 1.0) / (uBands - 1.0);
        vec3 c = mix(vTint * mix(vec3(0.50, 0.42, 0.74), vec3(1.10, 1.03, 0.92), q), vTint, vLook.y);
        c = mix(c, uHaze.rgb, uHaze.a);
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      #elif AGE < 4
        float t = cell == 0 ? 0.5 : texture(uDetail, vec3(uv, float(cell))).r;
        vec3 c = vTint * mix(vLight * (0.45 + 1.1 * t), vec3(1.25), vLook.y);
        float far = smoothstep(20.0, 88.0, uEye.z - vWorld.z);
        c = mix(c, vec3(0.80, 0.42, 0.56), far * 0.62);
        gl_FragColor = vec4(screen(c), 1.0);
      #else
        vec3 n = normalize(vNormal), v = normalize(uEye - vWorld), sun = normalize(SUN), base = pow(vTint, vec3(2.2));
        float thin = vLook.z;
        if (thin > 0.0 && dot(n, v) < 0.0) n = -n;
        float t = 0.5;
        if (cell > 0) {
          vec3 at = vec3(uv, float(cell));
          t = texture(uDetail, at).r;
          vec3 dx = dFdx(vWorld), dy = dFdy(vWorld); float hx = dFdx(t), hy = dFdy(t);
          vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
          vec3 g = sign(det) * (hx * r1 + hy * r2); float strength = (cell == ${TEX.rock} ? 0.12 : cell == ${TEX.scales} ? 0.035 : 0.10) * smoothstep(60.0, 14.0, uEye.z - vWorld.z);
          n = normalize(abs(det) * n - g * strength);
        }
        base *= 0.40 + 1.2 * t;
        float up = n.y * 0.5 + 0.5, key = max(0.0, dot(n, normalize(vec3(0.35, 0.72, 0.60))));
        vec3 sky = mix(vec3(0.13, 0.05, 0.09), vec3(0.17, 0.15, 0.40), up);
        vec3 light = sky + vec3(0.40, 0.27, 0.34) * key;
        float back = max(0.0, dot(n, sun)), rim = pow(1.0 - max(0.0, dot(n, v)), 3.5) * smoothstep(-0.5, 0.6, dot(-v, sun));
        light += vec3(2.4, 1.05, 0.42) * back * 0.9;
        vec3 c = base * light;
        c += vec3(2.2, 0.95, 0.40) * rim * 0.5 * smoothstep(60.0, 20.0, uEye.z - vWorld.z) * (0.4 + base);
        float through = pow(max(0.0, dot(-v, sun)), 5.0);
        c += base * thin * (vec3(1.9, 0.80, 0.30) * (0.28 + 1.1 * through));
        for (int i = 0; i < ${LIGHTS}; i++) { vec3 d = uFire[i].xyz - vWorld; float r2 = dot(d, d); c += base * vec3(6.0, 2.1, 0.55) * uFire[i].w * (max(0.0, dot(n, normalize(d))) + 0.25 + thin * 0.5) / (1.0 + r2 * 1.6); }
        vec3 h = normalize(v + normalize(vec3(0.35, 0.72, 0.6)));
        if (cell == ${TEX.scales}) c += vec3(0.75, 0.70, 0.85) * pow(max(0.0, dot(n, h)), 46.0) * 0.8 * t;
        if (cell == 0 && vLook.y > 0.05 && vLook.y < 0.5) c += vec3(1.4) * pow(max(0.0, dot(n, h)), 90.0);
        c = mix(c, pow(vTint, vec3(2.2)) * vec3(4.2, 2.7, 1.3), step(0.5, vLook.y));
        float dist = uEye.z - vWorld.z, low = exp(-max(0.0, vWorld.y - 0.8) * 0.16);
        float fog = 1.0 - exp(-max(0.0, dist - 16.0) * (0.0030 + 0.0085 * low));
        vec3 air = mix(vec3(0.20, 0.07, 0.24), vec3(1.15, 0.36, 0.16), pow(max(0.0, dot(-v, sun)), 22.0));
        gl_FragColor = vec4(mix(c, air, fog * 0.88), 1.0);
      #endif
    }`;
  const PLANE_VERT = `${COMMON}
    varying vec2 vPlane; uniform vec4 uWindow;
    void main() { vPlane = uWindow.xy + (position.xy * 0.5 + 0.5) * uWindow.zw - uEye.xy; if (uFlip > 0.5) vPlane.y = -vPlane.y; gl_Position = vec4(position.xy, 1.0, 1.0); }`;
  const SKY_FRAG = `${COMMON}${SCREEN}
    varying vec2 vPlane;
    void main() {
      float h = clamp(vPlane.y / 7.0, 0.0, 1.0), sun = length(vPlane - vec2(${SUN.x.toFixed(2)}, ${(SUN.y - EYE).toFixed(2)}));
      vec3 c = ramp(h);
      #if AGE < 4
        c = mix(c, vec3(1.0, 0.93, 0.72), smoothstep(${(SUN.r + 0.03).toFixed(2)}, ${(SUN.r - 0.03).toFixed(2)}, sun));
        c += vec3(0.32, 0.16, 0.04) * exp(-max(0.0, sun - ${SUN.r}) * 1.1);
        gl_FragColor = vec4(screen(c), 1.0);
      #else
        c = pow(c, vec3(2.4)) * 0.80;
        vec2 p = vec2(vPlane.x * 0.34 + uCam * 0.012, vPlane.y * 1.25 / (0.45 + h));
        float body = fbm(p + vec2(uTime * 0.012, 0.0) + 0.6 * fbm(p * 1.7 + 4.0)), lit = fbm(p + vec2(uTime * 0.012, 0.0) + normalize(vec2(${SUN.x.toFixed(1)}, 0.9) - vPlane + 1e-3) * vec2(0.10, 0.22) + 0.6 * fbm(p * 1.7 + 4.0));
        float cloud = smoothstep(0.50, 0.78, body + 0.10 * smoothstep(0.1, 0.45, h) - 0.16 * smoothstep(0.75, 1.0, h));
        vec3 glow = mix(vec3(0.13, 0.05, 0.20), vec3(1.75, 0.46, 0.22), clamp((body - lit) * 5.0 + 0.42, 0.0, 1.0)) * mix(0.55, 1.35, exp(-sun * 0.26));
        vec3 star = vec3(0.8, 0.85, 1.0) * pow(hash(floor((vPlane + uCam * 0.004) * 26.0)), 240.0) * smoothstep(0.55, 0.95, h) * 1.6;
        c = mix(c + star, glow, cloud * 0.86);
        float disc = smoothstep(${(SUN.r + 0.015).toFixed(3)}, ${(SUN.r - 0.015).toFixed(3)}, sun);
        c = mix(c, vec3(4.6, 2.9, 1.25), disc * (1.0 - cloud * 0.55));
        c += vec3(1.5, 0.50, 0.13) * exp(-sun * 1.05) * 0.70;
        gl_FragColor = vec4(c, 1.0);
      #endif
    }`;
  const LAKE_FRAG = `${COMMON}${SCREEN}
    uniform sampler2DArray uDetail; uniform sampler2D uMirror; uniform vec2 uSize; uniform float uWarp;
    varying vec3 vWorld, vNormal, vTint, vLook, vWarp, vLight; varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      #if AGE == 1
        if (uWarp > 0.5) uv = vWarp.xy / vWarp.z;
      #endif
      uv = (uv + vec2(uCam * 0.16, uTime * 0.03)) * (AGE == 1 ? 1.0 : 2.0);
      vec3 toEye = uEye - vWorld; float far = clamp(-toEye.y * 0.0 + (uEye.z - vWorld.z) / 90.0, 0.0, 1.0);
      // where the mirrored sun sits on the water, seen from the eye
      float line = (vWorld.x - uEye.x) / toEye.z * ${BACK.toFixed(1)}, near = abs(line - ${SUN.x.toFixed(2)});
      #if AGE < 4
        float t = texture(uDetail, vec3(uv, ${TEX.water}.0)).r;
        vec3 c = ramp(clamp(1.0 - pow(far, 0.42) * 1.05, 0.02, 0.9)) * vec3(0.62, 0.62, 0.86) * (0.66 + 0.62 * t);
        c += vec3(1.0, 0.72, 0.38) * smoothstep(1.5, 0.1, near) * (0.12 + 0.75 * t * t);
        for (int i = 0; i < ${LIGHTS}; i++) { vec2 d = uFire[i].xz - vWorld.xz; c += vec3(0.8, 0.36, 0.10) * uFire[i].w * exp(-dot(d, d) * vec2(1.3, 0.16).x) * (0.4 + t); }
        gl_FragColor = vec4(screen(c), 1.0);
      #else
        vec2 w = vec2(vWorld.x + uCam, vWorld.z); float fade = 1.0 / (1.0 + far * 9.0);
        vec2 n = vec2(0.0); float a = 1.0, f = 1.15;
        for (int i = 0; i < 4; i++) { vec2 q = w * vec2(0.75, 1.5) * f + vec2(uTime * 0.55, uTime * (0.35 + 0.22 * float(i))); float e = 0.12, m = noise(q); n += a * vec2(noise(q + vec2(e, 0.0)) - m, noise(q + vec2(0.0, e)) - m) / e; a *= 0.56; f *= 2.1; }
        n *= 0.115 * fade;
        vec2 at = gl_FragCoord.xy / uSize;
        vec3 mirror = texture2D(uMirror, clamp(at + vec2(n.x * 0.16, n.y * 0.30), 0.002, 0.998)).rgb;
        float grazing = pow(1.0 - clamp(toEye.y / length(toEye) + n.y * 0.4, 0.0, 1.0), 3.0);
        vec3 deep = vec3(0.020, 0.030, 0.095);
        vec3 c = mix(deep, mirror * vec3(0.90, 0.88, 1.0), clamp(0.22 + 0.80 * grazing, 0.0, 1.0));
        float spark = smoothstep(0.045, 0.16, n.y + n.x * 0.35) * smoothstep(2.6, 0.0, near);
        c += vec3(4.4, 1.9, 0.62) * spark * 1.25;
        for (int i = 0; i < ${LIGHTS}; i++) { vec2 d = (uFire[i].xz - vWorld.xz) * vec2(1.0, 0.34); c += vec3(3.4, 1.1, 0.25) * uFire[i].w * exp(-dot(d, d) * 1.1) * (0.25 + 5.0 * max(0.0, n.y + 0.04)); }
        float fog = 1.0 - exp(-max(0.0, uEye.z - vWorld.z - 24.0) * 0.021);
        gl_FragColor = vec4(mix(c, vec3(1.0, 0.40, 0.27), fog * 0.35), 1.0);
      #endif
    }`;
  const PUFF_VERT = `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const PUFF_FRAG = `#define AGE 5
    ${COMMON}
    varying vec2 vUv; uniform vec4 uPuff; // age, seed, kind
    void main() {
      vec2 p = vUv; float seed = uPuff.y * 7.0, a;
      if (uPuff.z < 0.5) { // a flame flying to +x, its head near x = 0.45
        float tail = clamp((0.62 - p.x) / 1.6, 0.0, 1.0), wob = (noise(vec2(p.x * 3.0 + uTime * 9.0 + seed, seed)) - 0.5) * 0.5 * tail;
        float wide = mix(0.36, 0.05, tail) * smoothstep(0.80, 0.40, p.x), r = abs(p.y + wob) / max(wide, 1e-3);
        float n = fbm(vec2(p.x * 2.6 + uTime * 6.5 + seed, p.y * 4.0 + seed));
        a = smoothstep(1.15, 0.0, r + n * 1.1 * tail) * smoothstep(0.80, 0.55, p.x) * smoothstep(1.0, 0.75, tail);
        gl_FragColor = vec4(mix(vec3(3.2, 0.62, 0.06), vec3(6.5, 4.0, 1.5), a * a) * a + vec3(0.9, 0.24, 0.03) * exp(-dot(p - vec2(0.38, 0.0), p - vec2(0.38, 0.0)) * 5.0) * smoothstep(1.0, 0.6, length(p)), 0.0);
      } else {
        float age = uPuff.x, r = length(p), n = fbm(p * 3.2 + seed), ring = smoothstep(0.16, 0.0, abs(r - 0.15 - age * 0.72 - (n - 0.5) * 0.3));
        a = (smoothstep(0.5 + age * 0.3, 0.0, r + n * 0.6 - 0.18) * (1.0 - age) + ring * (1.0 - age) * 0.7) * smoothstep(1.0, 0.8, r);
        gl_FragColor = vec4(mix(vec3(2.6, 0.55, 0.10), vec3(6.0, 3.6, 1.4), clamp(a * (1.0 - age), 0.0, 1.0)) * a, 0.0);
      }
    }`;
  const POST_FRAG = `varying vec2 vUv; uniform sampler2D uFrom, uGlow; uniform vec2 uStep; uniform float uMode;
    void main() {
      if (uMode < 0.5) { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) c += min(texture2D(uFrom, vUv + uStep * vec2(x, y)).rgb, vec3(12.0)); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.95, 2.4, l), 1.0); }
      else if (uMode < 1.5) { vec3 c = vec3(0.0); float s = 0.0; for (int i = -7; i <= 7; i++) { float w = exp(-float(i * i) / 18.0); c += w * texture2D(uFrom, vUv + uStep * float(i)).rgb; s += w; } gl_FragColor = vec4(c / s, 1.0); }
      else {
        vec3 c = texture2D(uFrom, vUv).rgb + texture2D(uGlow, vUv).rgb * 0.42; vec2 d = vUv - 0.5; c *= 1.0 - dot(d, d) * 0.55;
        c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
      }
    }`;
  const POST_VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';

  const shared = T && {
    uEye: { value: new T.Vector3(0, EYE, BACK) }, uFlip: { value: 0 }, uTime: { value: 0 }, uCam: { value: 0 }, uFire: { value: Array.from({ length: LIGHTS }, () => new Four()) },
    uWindow: { value: new Four() }, uSnap: { value: new T.Vector2() }, uWarp: { value: 0 }, uSmooth: { value: 0 }, uDetail: { value: null }, uMirror: { value: null }, uSize: { value: new T.Vector2(1, 1) }, uBands: { value: 0 },
  };
  const material = (age, { frag = FRAG, vert = VERT, rig = false, own = {}, ...more } = {}) => new T.ShaderMaterial({
    defines: { AGE: age, ...(rig ? { RIGGED: 1 } : {}) }, vertexShader: vert, fragmentShader: frag, side: T.DoubleSide,
    uniforms: { ...shared, uFlap: { value: 0 }, uJaw: { value: 0 }, uHaze: { value: new Four() }, ...own }, ...more,
  });
  const screenQuad = memo(() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; });

  // ---------------------------------------------------------------- baking: the 2D machines get flat pictures of the same models
  // Every pixel takes the most common color under it, not the average, so shapes stay as clean as drawn ones.
  const LOOK = T && new T.Matrix4().makeRotationX(0.40).multiply(new T.Matrix4().makeRotationY(-0.42)).multiply(new T.Matrix4().makeScale(0.92, 0.92, 0.92));
  let oven;
  function bake(parts, [x0, y0, w, h], pw, ph, { bands = 0, dense = 0.42 } = {}) {
    const renderer = GL.get('noaa');
    if (!renderer) return null;
    oven ||= { scene: new T.Scene(), camera: new T.OrthographicCamera() };
    const ss = pw * ph > 400000 ? 1 : pw * ph > 90000 ? 2 : 4, sw = pw * ss, sh = ph * ss;
    const target = new T.WebGLRenderTarget(sw, sh);
    const { scene, camera } = oven;
    Object.assign(camera, { left: x0, right: x0 + w, bottom: y0, top: y0 + h, near: -200, far: 200 }); camera.updateProjectionMatrix();
    scene.clear(); shared.uBands.value = bands; shared.uFlip.value = 0;
    for (const { soup, matrix, flap, jaw = 0, haze } of parts) {
      const m = material(0, { rig: flap != null });
      m.uniforms.uFlap.value = flap || 0; m.uniforms.uJaw.value = jaw; m.uniforms.uHaze.value = new Four(...(haze || []));
      const mesh = new T.Mesh(soup.geometry, m); mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix); mesh.matrixWorldNeedsUpdate = true; mesh.frustumCulled = false; scene.add(mesh);
    }
    renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear(); GL.now(() => renderer.render(scene, camera));
    const raw = new Uint8Array(sw * sh * 4); renderer.readRenderTargetPixels(target, 0, 0, sw, sh, raw);
    renderer.setRenderTarget(null); target.dispose(); scene.children.forEach((mesh) => mesh.material.dispose());
    const src = new Uint32Array(raw.buffer), out = new Uint8ClampedArray(pw * ph * 4), dst = new Uint32Array(out.buffer);
    const seen = new Uint32Array(ss * ss), count = new Uint8Array(ss * ss);
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      let n = 0, full = 0, r = 0, g = 0, b = 0;
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
        const v = src[(sh - 1 - (y * ss + j)) * sw + x * ss + i];
        if (v >>> 24 < 128) continue;
        full++; r += v & 255; g += (v >> 8) & 255; b += (v >> 16) & 255;
        let k = 0; while (k < n && seen[k] !== v) k++;
        if (k === n) { seen[n] = v; count[n++] = 0; } count[k]++;
      }
      if (full < Math.max(1, ss * ss * dense)) continue;
      let best = 0; for (let k = 1; k < n; k++) if (count[k] > count[best]) best = k;
      dst[y * pw + x] = bands || ss === 1 ? seen[best] | 0xff000000 : (0xff000000 | (Math.round(b / full) << 16) | (Math.round(g / full) << 8) | Math.round(r / full)) >>> 0;
    }
    return { w: pw, h: ph, px: dst, bytes: out };
  }

  // ---------------------------------------------------------------- color
  const pack = (r, g, b) => (0xff000000 | (clamp(Math.round(b), 0, 255) << 16) | (clamp(Math.round(g), 0, 255) << 8) | clamp(Math.round(r), 0, 255)) >>> 0;
  const parts = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255];
  const inks = new Map();
  function lab(v) { // OKLab, for distances that follow the eye
    let q = inks.get(v);
    if (!q) {
      if (inks.size > 60000) inks.clear();
      const [r, g, b] = parts(v).map((x) => (x / 255) ** 2.2), l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
      inks.set(v, (q = [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]));
    }
    return q;
  }
  const apart = (a, b) => { const p = lab(a), q = lab(b); return (p[0] - q[0]) ** 2 + 2.6 * ((p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2); };
  const nearest = (v, list) => { let best = list[0], d = Infinity; for (const c of list) { const e = apart(v, c); if (e < d) { d = e; best = c; } } return best; };
  const NES = '545454 001e74 081090 300088 440064 5c0030 540400 3c1800 202a00 083a00 004000 003c00 00323c 000000 989698 084cc4 3032ec 5c1ee4 8814b0 a01464 982220 783c00 545a00 287200 087c00 007628 006678 eceeec 4c9aec 787cec b062ec e454ec ec58b4 ec6a64 d48820 a0aa00 74c400 4cd020 38cc6c 38b4cc 3c3c3c a8ccec bcbcec d4b2ec ecaeec ecaed4 ecb4b0 e4c490 ccd278 b4de78 a8e290 98e2b4 a0d6e4 a0a2a0'
    .split(' ').map((hex) => pack(...rgb(`#${hex}`).map((v) => v * 255)));
  // Fifteen hues and gray at eight levels of light. The exact shades depend on the television.
  const TIA = Array.from({ length: 16 }, (_, hue) => Array.from({ length: 8 }, (_, l) => { const y = 24 + l * 31, a = 2.1 - hue * 0.42, k = hue ? 62 : 0; return pack(y + k * Math.cos(a) * 1.25, y - k * 0.42 * Math.cos(a) - k * 0.42 * Math.sin(a), y + k * 1.5 * Math.sin(a)); })).flat();
  const steps = (bits) => { const n = 2 ** bits - 1; return (v) => pack(...parts(v).map((x) => (Math.round((x / 255) * n) / n) * 255)); };
  const among = (list) => { const kept = new Map(); return (v) => { let c = kept.get(v); if (c === undefined) kept.set(v, (c = nearest(v, list))); return c; }; };
  const GAMUT = { nes: among(NES), tia: among(TIA), three: steps(3), five: steps(5), all: (v) => v };
  const bayer = (x, y) => [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(x & 3) + (y & 3) * 4] / 16 + 1 / 32;

  // The k colors that leave the smallest error, given how often each one is used
  function choose(uses, k, given = []) {
    const list = [...uses.entries()], picked = [...given];
    const error = list.map(([v]) => (picked.length ? Math.min(...picked.map((c) => apart(v, c))) : 9));
    while (picked.length < k + given.length) {
      let best = -1, gain = 1e-9;
      list.forEach(([v], i) => { if (picked.includes(v)) return; let sum = 0; list.forEach(([o, n], j) => { const e = error[j] - apart(o, v); if (e > 0) sum += e * n; }); if (sum > gain) { gain = sum; best = i; } });
      if (best < 0) break;
      picked.push(list[best][0]); list.forEach(([o], j) => { error[j] = Math.min(error[j], apart(o, list[best][0])); });
    }
    return picked;
  }
  // Tiles share a few small palettes. Every block of the picture gets the one that hurts it least.
  function blocks({ w, h, px }, bw, bh, sets, size, common) {
    const cols = Math.ceil(w / bw), rows = Math.ceil(h / bh), all = new Map(), cells = [];
    for (let i = 0; i < w * h; i++) all.set(px[i], (all.get(px[i]) || 0) + 1);
    const back = common ? [[...all].reduce((a, b) => (b[1] > a[1] ? b : a))[0]] : [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const uses = new Map(); for (let y = Math.round(r * bh); y < Math.min(h, Math.round((r + 1) * bh)); y++) for (let x = Math.round(c * bw); x < Math.min(w, Math.round((c + 1) * bw)); x++) uses.set(px[y * w + x], (uses.get(px[y * w + x]) || 0) + 1); cells.push(uses); }
    const cost = (uses, set) => { let e = 0; for (const [v, n] of uses) { let d = Infinity; for (const c of set) d = Math.min(d, apart(v, c)); e += d * n; } return e; };
    let palettes = [], owner = [];
    const first = choose(all, size, back); palettes.push(first);
    while (palettes.length < sets) { let worst = 0, k = 0; cells.forEach((uses, i) => { const e = Math.min(...palettes.map((set) => cost(uses, set))); if (e > worst) { worst = e; k = i; } }); if (!worst) break; palettes.push(choose(cells[k], size, back)); }
    for (let round = 0; round < 5; round++) {
      owner = cells.map((uses) => { let best = 0, e = Infinity; palettes.forEach((set, i) => { const d = cost(uses, set); if (d < e) { e = d; best = i; } }); return best; });
      palettes = palettes.map((set, i) => { const uses = new Map(); cells.forEach((cell, k) => { if (owner[k] === i) for (const [v, n] of cell) uses.set(v, (uses.get(v) || 0) + n); }); return uses.size ? choose(uses, size, back) : set; });
    }
    const maps = palettes.map((set) => among(set));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = maps[owner[Math.min(rows - 1, Math.floor((y + 0.5) / bh)) * cols + Math.min(cols - 1, Math.floor((x + 0.5) / bw))]](px[y * w + x]);
  }
  const bright = (v, k) => pack(...parts(v).map((x) => x * k));
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const paper = ({ w, h, bytes }) => { const c = canvas(w, h); c.getContext('2d').putImageData(new ImageData(bytes, w, h), 0, 0); return c; };

  // ---------------------------------------------------------------- the machines. Limits come from data/consoles.json and the sources it names
  const TV = 4 / 3;
  const ONE = [['sky', 'peaks', 'castle']], TWO = [['sky', 'peaks'], ['castle']], THREE = [['sky', 'peaks'], ['castle'], ['isles']], FOUR = [['sky'], ['peaks'], ['castle'], ['isles']];
  const shades = (...list) => list.map((hex) => pack(...rgb(hex).map((v) => v * 255)));
  const MACHINES = [
    { slug: 'magnavox-odyssey', name: 'Magnavox Odyssey', year: 1972, draw: 'dots', aspect: TV,
      px: ['Shapes', 'squares'], col: ['Colors', 'white'], obj: ['Objects', '3 dots, 1 line'],
      note: 'Three white dots and a vertical line are all it can draw. Here they are the dragon, one flame and one balloon, and the line is a tower. Families taped a plastic sheet to the television to get color.' },
    { slug: 'atari-2600', name: 'Atari 2600', year: 1977, draw: 'tiles', aspect: TV, w: 160, h: 192, layers: ONE, gamut: 'tia', beam: true, cell: 0, perLine: 2, shots: 3,
      px: ['Pixels', '160 a line'], col: ['Colors', '1 per object'], obj: ['Objects', '2 a line'],
      note: 'There is no picture in memory. The program feeds the chip while the beam draws, so a color can change on every line, and the sunset costs nothing. Two players share a line: the dragon and one balloon.' },
    { slug: 'microvision', name: 'Microvision', year: 1979, draw: 'lcd', aspect: 1,
      px: ['Pixels', '16 × 16'], col: ['Colors', 'black'], obj: null,
      note: 'The whole screen is 256 dots, on or off. The dragon gets eight of them and a balloon gets two, and movement does the rest.' },
    { slug: 'vectrex', name: 'Vectrex', year: 1982, draw: 'beam', aspect: 3 / 4,
      px: null, col: ['Colors', 'white'], obj: ['Lines', 'each takes time'],
      note: 'The beam goes from point to point, so there are no pixels and every edge is sharp. Each line takes time, and with too many the picture flickers. This one leaves out the mountains.' },
    { slug: 'nes', name: 'NES', year: 1983, draw: 'tiles', aspect: TV, w: 256, h: 240, layers: ONE, gamut: 'nes', blocks: [16, 4, 3, true], sprite: 3, outline: '#000000', cell: 8, perLine: 8, sky: 7, grain: true,
      px: ['Pixels', '256 × 240'], col: ['Colors', '4 small palettes'], obj: ['Sprites', '8 a line'],
      note: 'A line has room for eight sprites, each 8 pixels wide. The dragon alone takes most of them, so balloons at its height flicker. In the background, each block of 16 × 16 pixels picks one of four palettes.' },
    { slug: 'genesis', name: 'Genesis', year: 1988, draw: 'tiles', aspect: TV, w: 320, h: 224, layers: TWO, gamut: 'three', scenery: 31, sprite: 15, small: 4, outline: '#240024', cell: 32, perLine: 20, sky: 13, grain: true,
      px: ['Pixels', '320 × 224'], col: ['Colors', '61 of 512'], obj: ['Sprites', '20 a line'],
      note: 'Two layers scroll on their own, so the castle slides past the mountains. With only 512 colors to choose from, the sky is dithered: two colors in a checker stand in for the one between them.' },
    { slug: 'game-boy', name: 'Game Boy', year: 1989, draw: 'tiles', aspect: 160 / 144, w: 160, h: 144, layers: ONE, tone: shades('#1f3a2c', '#4b7a48', '#8fae4a', '#c9d66b'), sprite: 3, outline: '#1f3a2c', cell: 8, perLine: 10, grain: true, day: ['#b4b4b4', '#ececec', '#ffffff'],
      px: ['Pixels', '160 × 144'], col: ['Colors', '4 shades'], obj: ['Sprites', '10 a line'],
      note: 'Four shades and no hue. The sunset had to go: a pale sky keeps the dragon and the balloons readable. Lift the colors and see how much of the picture was color.' },
    { slug: 'snes', name: 'Super Nintendo', year: 1990, draw: 'tiles', aspect: TV, w: 256, h: 224, layers: THREE, gamut: 'five', sprite: 15, outline: '#2a1038', cell: 32, perLine: 32, sky: 40,
      px: ['Pixels', '256 × 224'], col: ['Colors', '256 of 32,768'], obj: ['Sprites', '32 a line'],
      note: 'More colors than this scene can use, and three layers in this mode. The sky changes a little every few lines, so it needs no dithering. What is left to notice is the size of the pixels.' },
    { slug: 'playstation', name: 'PlayStation', year: 1994, draw: 'gl', age: 1, lod: 0, aspect: TV, w: 320, h: 240,
      px: ['Pixels', '320 × 240'], col: ['Colors', '15 bits, dithered'], obj: ['Geometry', 'whole pixels'],
      note: 'The scene is triangles now, and the camera can move. Corners snap to whole pixels, so edges tremble. Textures ignore depth, so they bend. With no depth buffer, the far triangles are painted first.' },
    { slug: 'virtual-boy', name: 'Virtual Boy', year: 1995, draw: 'tiles', aspect: 384 / 224, w: 384, h: 224, layers: FOUR, tone: shades('#000000', '#5c0010', '#b00820', '#ff2a3c'), sprite: 3, outline: '#000000', cell: 0, grain: true, day: ['#000000', '#101010', '#5a5a5a'], sway: true, glow: 1.7,
      px: ['Pixels', '384 × 224'], col: ['Colors', '4 reds'], obj: null,
      note: 'One of the four reds is black. Each eye gets its own picture, and depth is the distance a layer moves between the two. The layers here swing from the left eye to the right one.' },
    { slug: 'nintendo-64', name: 'Nintendo 64', year: 1996, draw: 'gl', age: 2, lod: 0, texture: 32, soft: true, aspect: TV, w: 320, h: 240,
      px: ['Pixels', '320 × 240'], col: null, obj: ['Textures', '4 KB'],
      note: 'It has a depth buffer and smooth textures, and nothing trembles. But the textures being drawn have to fit in 4 KB. Small ones are stretched over big walls, and that is the blur.' },
    { slug: 'game-boy-color', name: 'Game Boy Color', year: 1998, draw: 'tiles', aspect: 160 / 144, w: 160, h: 144, layers: ONE, gamut: 'five', blocks: [8, 8, 4, false], sprite: 3, outline: '#200830', cell: 8, perLine: 10, sky: 9, grain: true,
      px: ['Pixels', '160 × 144'], col: ['Colors', '56 at once'], obj: ['Sprites', '10 a line'],
      note: 'The screen and the sprites of the Game Boy, with palettes. The sunset returns at the old size.' },
    { slug: 'playstation-2', name: 'PlayStation 2', year: 2000, draw: 'gl', age: 3, lod: 1, texture: 128, aspect: TV, w: 640, h: 448,
      px: ['Pixels', '640 × 448'], col: null, obj: ['Video memory', '4 MB'],
      note: 'Round shapes look round. The picture, the depth buffer and the textures share 4 MB inside the graphics chip, so textures stay small and new ones stream in all the time.' },
    { slug: 'game-boy-advance', name: 'Game Boy Advance', year: 2001, draw: 'tiles', aspect: 1.5, w: 240, h: 160, layers: FOUR, gamut: 'five', sprite: 15, outline: '#2a1038', cell: 64, perLine: 128, sky: 40,
      px: ['Pixels', '240 × 160'], col: ['Colors', '32,768'], obj: ['Sprites', '128'],
      note: 'Four background layers, 128 sprites and 32,768 colors in a pocket. For a flat scene like this one, the only limit you can still see is the screen.' },
    { slug: 'playstation-5', name: 'PlayStation 5', year: 2020, draw: 'gl', age: 4, lod: 2, aspect: 16 / 9, px: null, col: null, obj: null,
      note: 'Nothing here is out of reach: light through the wings, reflections, fog, fire that lights the water. The limit left is time. At 120 frames a second, each frame has 8.3 milliseconds.' },
    { slug: 'playdate', name: 'Playdate', year: 2022, draw: 'tiles', aspect: 400 / 240, w: 400, h: 240, layers: FOUR, tone: shades('#2b2a26', '#c9c5b8'), sprite: 2, outline: '#2b2a26', cell: 0, grain: true, glow: 1.05, halo: true, day: ['#9a9a9a', '#e0e0e0', '#ffffff'],
      px: ['Pixels', '400 × 240'], col: ['Colors', 'black and white'], obj: null,
      note: 'Newer than the PlayStation 5, with black, white and no gray. All shading is dots. Fifty years on, a limit is something a studio can choose.' },
  ];
  const TITLE = (m) => `${m.name}, ${m.year}`;

  // ---------------------------------------------------------------- pictures for a 2D machine, made once and kept
  const HORIZON = 3, LAND = 1.9, DRAGON_FRAMES = 8;
  const BOXES = { dragon: [-1.6, -1.5, 3.3, 3.3], balloon: [-0.55, -0.78, 1.1, 1.6], flame: [-0.5, -0.3, 0.9, 0.6], burst: [-0.85, -0.85, 1.7, 1.7] };
  function toneOf(m) { // light to dark, with a pattern of dots between neighbors
    const n = m.tone.length - 1, inks = (l) => (l < 0.2 ? 0 : l < 0.42 ? 0.5 : l < 0.6 ? 0.8 : 1);
    return (v, x, y, flat) => { const [r, g, b] = parts(v), l = clamp(((0.3 * r + 0.56 * g + 0.14 * b) / 255 - 0.16) / 0.74, 0, 1) * n; return m.tone[clamp(flat && n > 1 ? Math.round(l) : Math.floor((flat ? inks(l) : l) + bayer(x, y)), 0, n)]; };
  }
  function paintSky(img, m, full, sx, sy, sun) {
    const stops = m.day && !full ? m.day.map(rgb) : SKY, last = stops.length - 1, levels = full ? 0 : m.sky, unit = Math.max(1, Math.round(img.h / (m.h || img.h)));
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
      const Y = HIGH - (y + 0.5) / sy, X = (x + 0.5) / sx, h = clamp((Y - HORIZON) / 7, 0, 1);
      let t = (1 - h) * last;
      const puff = lattice((X / REPEAT) * 5, Y * 1.5, 5, 51) * 0.62 + lattice((X / REPEAT) * 14, Y * 3.4, 14, 52) * 0.38;
      if (puff > 0.62 && Y > 4.2) t += (puff > 0.7 ? 0.95 : 0.5) * (last / 6);
      if (levels) { const q = (t / last) * levels; t = (Math.floor(q + (m.grain ? bayer(Math.floor(x / unit), Math.floor(y / unit)) : 0.5)) / levels) * last; }
      t = clamp(t, 0, last - 1e-4);
      const i = Math.floor(t), f = t - i;
      let c = stops[i].map((v, k) => lerp(v, stops[i + 1][k], f));
      if (sun && Math.hypot(X - sun, Y - SUN.y) < SUN.r) c = Y < SUN.y - 0.35 && !full && Math.floor((SUN.y - Y) * 7) % 2 ? c : [1, 0.95, 0.76];
      img.px[y * img.w + x] = pack(...c.map((v) => v * 255));
    }
  }
  function paintLake(m, full, w, h, top, sy, sunny) {
    const img = blank(w, h), pale = m.day && !full;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const Y = top - (y + 0.5) / sy, d = clamp((HORIZON - Y) / HORIZON, 0, 1), X = (x + 0.5) / w, n = 26;
      const streak = lattice(X * n, y / Math.max(1, h / 34) + 0.3, n, 61) * 0.65 + lattice(X * n * 3, y / Math.max(1, h / 34) + 0.3, n * 3, 62) * 0.35;
      const t = clamp((1 - Math.sqrt(d) * 0.86) * (SKY.length - 1), 0, SKY.length - 1.001), i = Math.floor(t);
      let c = SKY[i].map((v, k) => lerp(v, SKY[i + 1][k], t - i) * [0.60, 0.58, 0.84][k]);
      if (streak > 0.60 + d * 0.06) c = c.map((v, k) => v * 0.55 + [1, 0.72, 0.58][k] * 0.5);
      if (pale) c = streak > 0.60 ? [0.95, 0.95, 0.95] : m.tone.length > 2 ? [0.46, 0.46, 0.46].map((v) => v * (m.sway ? 0.28 : 1)) : [0.42, 0.42, 0.42];
      if (sunny != null) { const s = Math.abs(x / w - sunny) * REPEAT; if (s < 0.4 + d * 1.1 && streak > 0.44) c = [1, 0.86, 0.6]; }
      img.px[y * w + x] = pack(...c.map((v) => v * 255));
    }
    return img;
  }
  const blank = (w, h) => { const bytes = new Uint8ClampedArray(w * h * 4); return { w, h, bytes, px: new Uint32Array(bytes.buffer) }; };
  const over = (below, top) => { for (let i = 0; i < top.px.length; i++) if (top.px[i]) below.px[i] = top.px[i]; };
  const recolor = (img, ink) => { for (let y = 0, i = 0; y < img.h; y++) for (let x = 0; x < img.w; x++, i++) if (img.px[i]) img.px[i] = ink(img.px[i], x, y); };
  // a line around a shape, on the empty side of its edge
  function rim({ w, h, px }, color, rx, ry) {
    const was = px.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!was[y * w + x] && ((x >= rx && was[y * w + x - rx]) || (x < w - rx && was[y * w + x + rx]) || (y >= ry && was[(y - ry) * w + x]) || (y < h - ry && was[(y + ry) * w + x]))) px[y * w + x] = color;
  }
  const MODELS = { peaks, castle, isles };
  const HAZE = { peaks: [0.62, 0.32, 0.55, 0.42], castle: [0.62, 0.32, 0.55, 0.10], isles: [0, 0, 0, 0.12] };

  function* layerImage(m, names, full, w, h, sx, sy) {
    const img = blank(w, h);
    if (names.includes('sky')) paintSky(img, m, full, sx, sy, m.beam ? 0 : SUN.x + 5 * m.aspect);
    const solid = names.filter((name) => MODELS[name]);
    for (const name of solid) {
      yield; MODELS[name](1); yield;
      const s = nearness(DEPTH[name]), made = [];
      for (const k of [-1, 0, 1, 2]) made.push({ soup: MODELS[name](1), matrix: new T.Matrix4().makeTranslation(k * REPEAT + 5 * m.aspect, EYE * (1 - s), DEPTH[name]).multiply(new T.Matrix4().makeScale(s, s, s)), haze: m.day && !full && name === 'peaks' ? (m.sway ? [0.36, 0.30, 0.30, 0.85] : m.tone.length > 2 ? [0.70, 0.70, 0.70, 0.85] : [0.55, 0.55, 0.55, 0.92]) : HAZE[name] });
      const drawn = bake(made, [0, 0, REPEAT, HIGH], w, h, { bands: full ? 0 : 3, dense: 0.4 });
      if (m.tone && !full) { const unit = Math.max(1, Math.round(h / m.h)), shade = toneOf(m); recolor(drawn, (v, x, y) => shade(v, Math.floor(x / unit), Math.floor(y / unit), true)); if (name !== 'peaks') rim(drawn, m.sway ? m.tone[2] : m.tone[0], Math.max(1, Math.round(w / m.w / (REPEAT / (HIGH * m.aspect)))), Math.max(1, Math.round(h / m.h))); }
      over(img, drawn);
    }
    return img;
  }

  // Eight pixels wide and one color a line: wings up, level and down. o is the wing, g the body, c the belly
  const PLAYER = [
    ['.X...... o', '.XX..... o', '.XXX.... o', '..XXX... o', '..XXX.XX g', 'X..XXXXX g', 'X..XXXX. g', '.XXXXX.. g', '..XXXX.. c', '...X.X.. g'],
    ['........ g', '........ g', '......X. o', '......XX g', 'X....XXX g', 'X.XXXXX. g', 'XXXXXX.. o', '.XXXXX.. g', '..XXXX.. c', '...X.X.. g'],
    ['........ g', '........ g', '......XX g', 'X....XXX g', 'X..XXXX. g', '.XXXXX.. g', '.XXXXX.. c', '.XXX.... o', '.XX..... o', '.X...... o'],
  ];
  function player(frame) {
    const up = Math.sin(((frame % DRAGON_FRAMES) / DRAGON_FRAMES) * TAU), rows = PLAYER[up > 0.4 ? 0 : up > -0.4 ? 1 : 2], img = blank(8, 20), inks = { o: GAMUT.tia(pack(240, 150, 60)), g: GAMUT.tia(pack(60, 200, 110)), c: GAMUT.tia(pack(250, 235, 170)) };
    for (let y = 0; y < 20; y++) for (let x = 0; x < 8; x++) { const row = rows[y >> 1]; if (row[x] === 'X') img.px[y * 8 + x] = inks[row[9]]; }
    return img;
  }
  const kits = new Map();
  const started = new Map(); // kits being made ahead of time, a step a frame
  function kit(index, hi, full, step) {
    const key = [index, +Boolean(hi), +Boolean(full)].join();
    if (kits.has(key)) { const k = kits.get(key); kits.delete(key); kits.set(key, k); return k; }
    if (!GL.get('noaa')) return null;
    const work = started.get(key) || cook(index, hi, full); started.set(key, work);
    let made; do made = work.next(); while (!made.done && !step);
    if (!made.done) return null;
    started.delete(key); if (kits.size > 9) kits.delete(kits.keys().next().value);
    kits.set(key, made.value);
    return made.value;
  }
  function* cook(index, hi, full) {
    const m = MACHINES[index], rh = hi ? 720 : m.h, rw = hi ? Math.round(720 * m.aspect) : m.w, sx = rw / (HIGH * m.aspect), sy = rh / HIGH, fx = rw / m.w, fy = rh / m.h;
    const tile = (m.blocks ? 16 : 8) * fx, wide = Math.round(Math.round((REPEAT * sx) / tile) * tile), tone = m.tone && toneOf(m), gamut = GAMUT[m.gamut || 'all'];
    const ink = full ? (v) => v : tone ? (v, x, y) => (m.tone.includes(v) ? v : tone(v, Math.floor(x / fx), Math.floor(y / fy))) : gamut;
    const made = { m, rw, rh, sx, sy, fx, fy, wide, layers: [], sheets: {}, view: canvas(rw, rh) };
    const single = m.layers.length === 1, top = single ? LAND : HORIZON;
    made.shore = Math.round((HIGH - top) * sy);

    if (m.beam) { // one background color and one playfield color on every line, and a playfield forty blocks wide
      const cols = hi ? Math.round(REPEAT * sx) : Math.round((REPEAT * 3) / 1), land = yield* layerImage(m, ['peaks', 'castle'], full, cols, rh, cols / REPEAT, sy), sky = blank(1, rh), front = blank(cols, rh);
      for (let y = 0; y < rh; y++) {
        const line = Math.floor(y / fy / 2) * 2, Y = HIGH - (line + 1) / (m.h / HIGH), t = clamp((1 - (Y - HORIZON) / 7) * 6, 0, 5.999), i = Math.floor(t), c = SKY[i].map((v, k) => lerp(v, SKY[i + 1][k], t - i) * 255);
        const water = Y < HORIZON, d = (HORIZON - Y) / HORIZON, wave = Math.floor(line / 2) % 3;
        sky.px[y] = ink(water ? pack(...(wave ? [40 + 30 * (1 - d), 50 + 30 * (1 - d), 130] : [230 - 120 * d, 120, 130])) : pack(...c));
        const pf = ink(Y > 5.6 ? pack(70, 40, 120) : Y > 3 ? pack(58, 30, 100) : Y > 2.4 ? pack(40, 90, 70) : pack(26, 60, 60));
        for (let x = 0; x < cols; x++) if (land.px[y * cols + x]) front.px[y * cols + x] = full ? land.px[y * cols + x] : pf;
      }
      Object.assign(made, { wide: hi ? cols : cols * 4, lines: paper(sky) });
      made.layers.push({ c: paper(front), speed: nearness(DEPTH.castle), step: hi ? 1 : 4 });
    } else {
      const images = []; for (const names of m.layers) images.push(yield* layerImage(m, names, full, wide, rh, wide / REPEAT, sy));
      const lake = paintLake(m, full, wide, rh - made.shore, top, sy, null);
      for (const img of [...images, lake]) { yield; recolor(img, ink); }
      yield;
      if (m.scenery && !full) { // two palettes for the layers, two for the sprites
        const uses = new Map(); for (const { px } of [...images, lake]) for (const v of px) if (v) uses.set(v, (uses.get(v) || 0) + 1);
        const pick = among(choose(uses, m.scenery)); for (const img of [...images, lake]) recolor(img, pick);
      }
      if (m.blocks && !full) {
        const [size, sets, inks4, common] = m.blocks, all = blank(wide, rh);
        all.px.set(images[0].px); all.px.set(lake.px, made.shore * wide);
        blocks(all, size * fx, size * fy, sets, inks4, common);
        images[0] = all; lake.px.set(all.px.subarray(made.shore * wide));
      }
      made.lake = paper(lake);
      made.layers = images.map((img, i) => ({ c: paper(img), speed: m.layers[i].at(-1) === 'sky' ? 0 : nearness(DEPTH[m.layers[i].at(-1)]), step: 1 }));
    }

    const outline = m.outline && !full ? (tone ? m.tone[0] : gamut(pack(...rgb(m.outline).map((v) => v * 255)))) : 0;
    const frames = {
      dragon: Array.from({ length: DRAGON_FRAMES * 2 }, (_, i) => ({ soup: dragon(1), matrix: LOOK, flap: ((i % DRAGON_FRAMES) / DRAGON_FRAMES) * TAU, jaw: i < DRAGON_FRAMES ? 0.06 : 0.6 })),
      ...Object.fromEntries(BALLOONS.map((_, i) => [`balloon${i}`, [{ soup: balloon(i, 1), matrix: new T.Matrix4() }]])),
      flame: [0, 1].map((i) => ({ soup: flame(i), matrix: new T.Matrix4() })), burst: [0, 1, 2].map((i) => ({ soup: burst(i), matrix: new T.Matrix4() })),
    };
    for (const [name, list] of Object.entries(frames)) {
      const kind = name.replace(/\d/, ''), big = kind === 'dragon';
      let [bx, by, bw, bh] = BOXES[kind], pw = Math.round(bw * sx), ph = Math.round(bh * sy), dw = pw, dh = ph;
      if (m.beam) { // a player is eight pixels wide, and the chip can stretch it two or four times
        if (big) [bx, bw] = [-1.38, 2.67]; else if (kind === 'balloon') [bx, bw] = [-0.46, 0.92]; else if (kind === 'flame') [bx, bw] = [-0.36, 0.68];
        dw = (big ? 32 : kind === 'burst' ? 16 : 8) * fx; dh = Math.round((bh * sy) / fy / 2) * 2 * fy; pw = hi ? dw : kind === 'flame' ? 1 : 8; ph = hi ? dh : dh / 2;
      }
      if (m.beam && big && !hi) { ph = 20; dh = 40; [by, bh] = [-1.0, 40 / sy]; }
      const images = [];
      for (const [i, part] of list.entries()) { if (i % 4 === 0) yield; images.push(m.beam && big && !hi && !full ? player(i) : bake([part], [bx, by, bw, bh], Math.round(pw), Math.round(ph), { bands: full ? 0 : 3, dense: m.beam ? 0.3 : big ? 0.36 : 0.45 })); }
      yield;
      if (!full && m.beam && !(big && !hi)) for (const img of images) for (let y = 0; y < img.h; y++) { // one color a line
        const uses = new Map(); for (let x = 0; x < img.w; x++) { const v = img.px[y * img.w + x]; if (v) uses.set(v, (uses.get(v) || 0) + 1); }
        if (uses.size) { const c = gamut([...uses].reduce((a, b) => (b[1] > a[1] ? b : a))[0]); for (let x = 0; x < img.w; x++) if (img.px[y * img.w + x]) img.px[y * img.w + x] = c; }
      } else if (!full && tone) images.forEach((img) => recolor(img, (v, x, y) => tone(m.glow ? bright(v, m.glow) : v, Math.floor(x / fx), Math.floor(y / fy), true)));
      else if (!full && !m.beam) {
        images.forEach((img) => recolor(img, gamut));
        const uses = new Map(); images.forEach((img) => img.px.forEach((v) => { if (v) uses.set(v, (uses.get(v) || 0) + 1); }));
        const pick = among(choose(uses, (big || !m.small ? m.sprite : m.small) - 1, [outline])); images.forEach((img) => recolor(img, pick));
      }
      if (outline && kind !== 'flame' && kind !== 'burst') for (const img of images) { const rx = Math.max(1, Math.round(fx)), ry = Math.max(1, Math.round(fy)); rim(img, outline, rx, ry); if (m.halo) rim(img, m.tone.at(-1), rx, ry); }
      made.sheets[name] = images.map((img) => {
        const kx = dw / img.w, ky = dh / img.h; let l = img.w, r = 0, t = img.h, b = 0;
        for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.px[y * img.w + x]) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); }
        const cells = [], cw = m.cell && !m.beam ? (m.cell * fx) / kx : r - l, ch = m.cell && !m.beam ? (Math.min(m.cell, 32) * fy) / ky : b - t;
        for (let y = t; y < b; y += ch) for (let x = l; x < r; x += cw) {
          const x1 = Math.min(r, x + cw), y1 = Math.min(b, y + ch); let used = false;
          for (let j = Math.floor(y); j < y1 && !used; j++) for (let i = Math.floor(x); i < x1; i++) if (img.px[j * img.w + i]) { used = true; break; }
          if (used) cells.push({ x, y, w: x1 - x, h: y1 - y });
        }
        return { c: paper(img), kx, ky, ox: bx * sx * (m.beam ? 1 : dw / (bw * sx)), oy: -(by + bh) * sy, cells, wide: r - l, l, r, t, b };
      });
    }
    return made;
  }

  // ---------------------------------------------------------------- the picture of a 2D machine: layers, then sprites, then the count of what fits on a line
  const wrap = (x, n) => ((x % n) + n) % n;
  function things(S) {
    const mouth = S.roar > 0 ? DRAGON_FRAMES : 0;
    return [
      { kind: 'dragon', frame: mouth + (Math.floor((S.flap / TAU) * DRAGON_FRAMES) % DRAGON_FRAMES), x: S.x, y: S.y },
      ...S.flames.map((f) => ({ kind: 'flame', frame: Math.floor(S.t * 14) % 2, x: f.x, y: f.y, shot: true })),
      ...S.balloons.map((b) => ({ kind: `balloon${b.kind}`, frame: 0, x: b.x, y: b.y })),
      ...S.bursts.map((b) => ({ kind: 'burst', frame: Math.min(2, Math.floor(b.age * 7)), x: b.x, y: b.y })),
    ];
  }
  function compose(S, k, free) {
    const { m, rw, rh, sx, sy, fx, fy, view } = k, g = view.getContext('2d'), half = 5 * m.aspect;
    g.imageSmoothingEnabled = false;
    const strip = (c, y, h, offset, wide, dy = y) => { const x = Math.floor(wrap(offset, wide)), kx = c.width / wide; for (let left = -x; left < rw; left += wide) g.drawImage(c, 0, y, c.width, h, left, dy, c.width / kx, h); };
    const sway = (near) => (m.sway ? Math.round(Math.sin(S.t * 2.2) * (near - 0.75) * 9 * fx) : 0);
    k.layers.forEach((layer, i) => {
      const { c, speed, step } = layer, bottom = i ? rh : k.shore;
      if (!i && k.lines) g.drawImage(k.lines, 0, 0, 1, rh, 0, 0, rw, rh);
      strip(c, 0, bottom, Math.floor(((S.cam * speed) / REPEAT) * (k.wide / step)) * step + sway(speed), k.wide);
      if (!i && k.lake) for (let y = k.shore, line = Math.max(1, Math.round(fy)); y < rh; y += line) {
        const near = (HORIZON - (HIGH - (y + 0.5) / sy)) / (HORIZON - LAKE);
        strip(k.lake, y - k.shore, Math.min(line, rh - y), ((S.cam * near) / REPEAT) * k.wide + sway(near) + Math.sin(S.t * 1.7 + y / fy * 0.7) * 1.5 * fx * near, k.wide, y);
      }
    });
    // Sprites are served in order and the order turns every frame, so what does not fit is a different one each time.
    const all = things(S), rest = all.slice(1), turn = calm || !rest.length ? 0 : S.tick % rest.length, order = [all[0], ...rest.slice(turn), ...rest.slice(0, turn)];
    const lines = new Uint8Array(m.h + 1), shots = new Uint8Array(m.h + 1), limit = free || !m.perLine ? 999 : m.perLine;
    let lost = 0;
    for (const { kind, frame, x, y, shot } of order) {
      const s = k.sheets[kind][frame], px = Math.round(((x + half) * sx + s.ox) / fx) * fx + sway(1), py = Math.round(((HIGH - y) * sy + s.oy) / fy) * fy;
      if (px > rw || px + s.r * s.kx < 0) continue;
      const used = shot && m.shots ? shots : lines, most = free ? 999 : shot && m.shots ? m.shots : limit;
      for (const cell of s.cells) {
        const left = px + cell.x * s.kx, wide = cell.w * s.kx;
        if (left >= rw || left + wide <= 0) continue;
        const rows = Math.round((cell.h * s.ky) / fy), from = Math.round((py + cell.y * s.ky) / fy); let run = -1, gone = false;
        for (let r = 0; r <= rows; r++) {
          const line = from + r, fits = r < rows && (line < 0 || line >= m.h || used[line] < most);
          if (fits && line >= 0 && line < m.h) used[line]++;
          if (!fits && r < rows) gone = true;
          if (fits && run < 0) run = r;
          if (!fits && run >= 0) { const a = (run * fy) / s.ky, h = Math.min(cell.h - a, ((r - run) * fy) / s.ky); if (h > 0) g.drawImage(s.c, cell.x, cell.y + a, cell.w, h, left, py + (cell.y + a) * s.ky, wide, h * s.ky); run = -1; }
        }
        if (gone) lost++;
      }
    }
    S.lost = Math.max(lost, (S.lost || 0) - 0.12);
    return { c: view, w: rw, h: rh };
  }

  // ---------------------------------------------------------------- machines without a picture chip
  const scratch = memo((name, w, h) => canvas(w, h));
  const towerAt = (S) => { const near = nearness(DEPTH.castle), x = wrap(-S.cam * near + REPEAT / 2, REPEAT) - REPEAT / 2; return x; };
  const wallAt = (S) => { const near = nearness(DEPTH.castle), castleAt = towerAt(S), mill = wrap(castleAt + 19.3 * near + REPEAT / 2, REPEAT) - REPEAT / 2; return Math.abs(castleAt) < Math.abs(mill) ? castleAt : mill; };
  const byDistance = (S, list) => [...list].sort((a, b) => Math.abs(a.x - S.x - 2) - Math.abs(b.x - S.x - 2));

  function drawDots(S, index, lift) {
    const m = MACHINES[index], half = 5 * m.aspect, w = 960, h = 720, c = scratch('dots', w, h), g = c.getContext('2d'), s = h / HIGH;
    const every = things(S), sheets = lift.px && kit(4, true, lift.col)?.sheets;
    g.globalAlpha = 1; g.fillStyle = '#050507'; g.fillRect(0, 0, w, h);
    if (lift.col) { // the plastic sheet: a picture that never moves
      const k = kit(4, true, true);
      if (k) { g.globalAlpha = 0.42; g.drawImage(k.layers[0].c, 0, 0, w, h, 0, 0, w, h); g.drawImage(k.lake, 0, 0, w, h - k.shore, 0, k.shore, w, h - k.shore); g.globalAlpha = 1; }
    }
    const shown = lift.obj ? every : [every[0], byDistance(S, S.flames)[0] && every[1 + S.flames.indexOf(byDistance(S, S.flames)[0])], byDistance(S, S.balloons)[0] && every[1 + S.flames.length + S.balloons.indexOf(byDistance(S, S.balloons)[0])]].filter(Boolean);
    const wall = (wallAt(S) + half) * s;
    g.shadowColor = '#cfe0ff'; g.shadowBlur = 14; g.fillStyle = '#f4f7ff';
    g.fillRect(wall - 5, 0, 10, h);
    const inks = { dragon: '#7df0b4', balloon0: '#ff8b96', balloon1: '#8fc4ff', balloon2: '#cfa6ff', flame: '#ffc46b', burst: '#fff0b0' };
    for (const { kind, frame, x, y } of shown) {
      const px = (x + half) * s, py = (HIGH - y) * s, size = (kind === 'dragon' ? 0.95 : kind === 'flame' ? 0.42 : 0.7) * s;
      if (sheets) { const q = sheets[kind][frame], pic = lift.col ? q.c : white(q); g.drawImage(pic, px + q.ox, py + q.oy, pic.width * q.kx, pic.height * q.ky); }
      else { g.fillStyle = lift.col ? inks[kind] : '#f4f7ff'; g.fillRect(px - size / 2, py - size / 2, size, size); }
    }
    g.shadowBlur = 0;
    return { c, w, h, soft: true };
  }
  const white = (sheet) => sheet.white ||= (() => { const c = canvas(sheet.c.width, sheet.c.height), g = c.getContext('2d'); g.drawImage(sheet.c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#f4f7ff'; g.fillRect(0, 0, c.width, c.height); return c; })();

  function drawLcd(S, index, lift) { // sixteen by sixteen, and the dots are slow to fade
    const w = 640, c = scratch('lcd', w, w), g = c.getContext('2d'), half = 5, n = 16, u = w / n;
    if (lift.px || lift.col) {
      const k = kit(4, true, true); if (!k) return null;
      const big = compose(S, { ...k, view: scratch('lcdbig', 960, 720), m: { ...k.m, layers: ONE } }, true), side = 720, from = (960 - side) / 2;
      if (lift.px && lift.col) { g.drawImage(big.c, from, 0, side, side, 0, 0, w, w); return { c, w, h: w, soft: true }; }
      const size = lift.px ? 200 : n, small = scratch('lcdsmall', size, size), q = small.getContext('2d', { willReadFrequently: true });
      q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(big.c, from, 0, side, side, 0, 0, size, size);
      if (lift.px) { const d = q.getImageData(0, 0, size, size), v = d.data; for (let i = 0; i < v.length; i += 4) { const dark = v[i] * 0.3 + v[i + 1] * 0.56 + v[i + 2] * 0.14 < 118; v[i] = dark ? 34 : 150; v[i + 1] = dark ? 38 : 158; v[i + 2] = dark ? 36 : 140; } q.putImageData(d, 0, 0); }
      g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, w, w);
      return { c, w, h: w };
    }
    const now = new Uint8Array(n * n), on = (x, y) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < n && y >= 0 && y < n) now[y * n + x] = 1; };
    const X = (x) => ((x + half) / HIGH) * n - 0.5, Y = (y) => ((HIGH - y) / HIGH) * n - 0.5;
    const castleX = Math.round(X(towerAt(S)));
    for (let x = 0; x < n; x++) on(x, 15);
    [[-2, 2], [-1, 1], [0, 3], [1, 1], [2, 2]].forEach(([dx, high]) => { for (let i = 1; i <= high; i++) on(castleX + dx, 15 - i); });
    const x = Math.round(X(S.x)), y = Math.round(Y(S.y)), up = Math.sin(S.flap) > 0;
    [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, -1], ...(up ? [[0, -1], [-1, -2], [0, -2]] : [[0, 1], [-1, 1], [-1, 2]])].forEach(([dx, dy]) => on(x + dx, y + dy));
    S.balloons.forEach((b) => { on(X(b.x), Y(b.y)); on(Math.round(X(b.x)), Math.round(Y(b.y)) - 1); });
    S.flames.forEach((f) => { if (S.tick % 8 < 5 || calm) on(X(f.x), Y(f.y)); });
    S.bursts.forEach((b) => { if (b.age < 0.3) [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => on(X(b.x) + dx, Y(b.y) + dy)); });
    S.fade ||= new Float32Array(n * n);
    g.fillStyle = '#98a08e'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < n * n; i++) {
      S.fade[i] = Math.max(now[i], S.fade[i] - 0.09);
      const gx = (i % n) * u, gy = Math.floor(i / n) * u;
      g.fillStyle = '#7d8676'; g.globalAlpha = 0.28; g.fillRect(gx + 2, gy + 2, u - 4, u - 4);
      if (S.fade[i] > 0.02) { g.globalAlpha = 0.2 * S.fade[i]; g.fillRect(gx + 7, gy + 8, u - 4, u - 4); g.fillStyle = '#20241f'; g.globalAlpha = S.fade[i]; g.fillRect(gx + 2, gy + 2, u - 4, u - 4); }
    }
    g.globalAlpha = 1;
    return { c, w, h: w, soft: true };
  }

  const turned = new Float32Array(16);
  function drawBeam(S, index, lift, tall) { // strokes from point to point, all lit at once
    const m = MACHINES[index], h = Math.max(300, Math.round(tall)), w = Math.round(h * m.aspect), c = scratch('beam', w, h), g = c.getContext('2d'), half = 5 * m.aspect, s = h / HIGH;
    const inks = { stone: '#c9b4ff', roof: '#ff7d8c', land: '#74e0a8', peak: '#a58bff', lake: '#7fb0ff', dragon: '#6df5ad', sail: '#ffb45e', red: '#ff7d8c', blue: '#86bcff', violet: '#cf9bff', flame: '#ffd070' };
    const groups = new Map(); let count = 0;
    const stroke = (ink, points) => { const name = lift.col ? inks[ink] : '#e8f0ff'; if (!groups.has(name)) groups.set(name, new Path2D()); const path = groups.get(name); points.forEach(([x, y], i) => { const px = (x + half) * s, py = (HIGH - y) * s; if (i) path.lineTo(px, py); else path.moveTo(px, py); }); count += points.length - 1; };
    const near = nearness(DEPTH.castle), base = towerAt(S), at = (x, y) => [base + x * near, EYE + (y - EYE) * near];
    if (Math.abs(base) < half + 4) {
      for (const [x, , r, foot, high, roof] of KEEP) { const b = LAKE + foot + 1.7, t = LAKE + foot + high; stroke('stone', [at(x - r, Math.min(b, t)), at(x - r, t), at(x + r, t), at(x + r, Math.min(b, t))]); stroke('roof', [at(x - r * 1.3, t), at(x, t + roof), at(x + r * 1.3, t)]); }
      const top = LAKE + 3.9, teeth = []; for (let i = 0; i < 12; i++) { const x = -4 + (i / 12) * 8.2; teeth.push(at(x, top), at(x, top + 0.35), at(x + 0.34, top + 0.35), at(x + 0.34, top)); }
      stroke('stone', [at(-4.1, LAKE + 1.4), ...teeth, at(4.3, LAKE + 1.4)]); stroke('roof', [at(-0.2, LAKE + 1.4), at(-0.2, LAKE + 2.5), at(0.3, LAKE + 2.9), at(0.8, LAKE + 2.5), at(0.8, LAKE + 1.4)]);
    }
    const land = []; for (let i = 0; i <= 26; i++) { const x = -half + (i / 26) * half * 2; land.push([x, EYE + (LAKE + Math.max(0, shore((x + S.cam * near) / near) * 0.9) - EYE) * near]); } stroke('land', land);
    for (let i = 0; i < 7; i++) { const z = [0, 0.4, 0.75, 1.1, 1.35, 1.6, 1.8][i], k = 0.55 + z * 0.35, x = wrap(i * 3.7 - S.cam * k, half * 2 + 3) - half - 1.5; stroke('lake', [[x, 1.6 - z * 0.8], [x + 0.7 + z * 0.4, 1.6 - z * 0.8]]); }
    if (lift.obj) for (const row of [0, 1]) { const line = [], k = nearness(DEPTH.peaks); for (let i = 0; i <= 60; i++) { const x = -half + (i / 60) * half * 2; line.push([x, EYE + (ridge((x + S.cam * k) / k, row) - EYE) * k]); } stroke('peak', line); }
    turned.set(LOOK.elements);
    const place = (p, rig = [0, 0, 0]) => { const [x, y, z] = rigged(p, rig, S.flap, S.roar > 0 ? 0.6 : 0.06), e = turned; return [S.x + e[0] * x + e[4] * y + e[8] * z, S.y + e[1] * x + e[5] * y + e[9] * z]; };
    const edge = (side) => Array.from({ length: 13 }, (_, i) => { const u = i / 12, [x, y, r] = spine(u), [x1, y1] = spine(u + 0.01), [x0, y0] = spine(u - 0.01), l = Math.hypot(x1 - x0, y1 - y0) || 1; return place([x - (side * (y1 - y0) * r) / l, y + (side * (x1 - x0) * r) / l, 0]); });
    stroke('dragon', edge(-1)); stroke('dragon', edge(1));
    stroke('dragon', [[0.95, 0.86], [1.1, 0.95], [1.3, 0.92], [1.42, 0.74], [1.64, 0.68], [1.65, 0.58], [1.2, 0.54]].map(([x, y]) => place([x, y, 0]))); stroke('dragon', [[1.2, 0.54], [1.55, 0.5], [1.5, 0.42], [1.12, 0.45]].map(([x, y]) => place([x, y, 0], [2, 0, 0])));
    stroke('dragon', [[1.2, 0.8], [1.3, 0.84], [1.29, 0.74], [1.2, 0.8]].map(([x, y]) => place([x, y, 0]))); stroke('dragon', [[1.0, 0.9], [0.76, 1.18], [1.1, 0.95]].map(([x, y]) => place([x, y, 0])));
    for (const side of [1, -1]) {
      const p = ([x, r]) => place([x, 0, 0], [1, r, side]), { shoulder, elbow, wrist, tips, root } = WING, dip = (a, b) => [(a[0] + b[0]) / 2 * 0.8 + wrist[0] * 0.2, (a[1] + b[1]) / 2 * 0.8 + wrist[1] * 0.2];
      stroke('sail', [shoulder, elbow, wrist, tips[0], dip(tips[0], tips[1]), tips[1], dip(tips[1], tips[2]), tips[2], dip(tips[2], root), root].map(p));
      if (side > 0 || lift.obj) tips.slice(1).forEach((tip) => stroke('sail', [p(wrist), p(tip)]));
    }
    for (const b of S.balloons) {
      const ink = BALLOONS[b.kind][0], arc = (k) => Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [b.x + k * 0.44 * Math.sin(Math.PI * u ** 0.72), b.y + u * 1.02 - 0.3]; });
      stroke(ink, arc(1)); stroke(ink, arc(-1)); if (lift.obj) { stroke(ink, arc(0.4)); stroke(ink, arc(-0.4)); }
      stroke(ink, [[b.x - 0.05, b.y - 0.28], [b.x - 0.12, b.y - 0.5], [b.x - 0.12, b.y - 0.66], [b.x + 0.12, b.y - 0.66], [b.x + 0.12, b.y - 0.5], [b.x + 0.05, b.y - 0.28]]);
    }
    for (const f of S.flames) stroke('flame', [[f.x + 0.25, f.y], [f.x - 0.05, f.y + 0.15], [f.x - 0.45, f.y], [f.x - 0.05, f.y - 0.15], [f.x + 0.25, f.y]]);
    for (const b of S.bursts) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, r = 0.2 + b.age * 1.6; stroke('flame', [[b.x + Math.cos(a) * r, b.y + Math.sin(a) * r], [b.x + Math.cos(a) * (r + 0.25 - b.age * 0.4), b.y + Math.sin(a) * (r + 0.25 - b.age * 0.4)]]); }
    S.lines = count;
    const dim = lift.obj || calm ? 1 : 1 - clamp((count - 150) / 420, 0, 0.45) * (0.6 + 0.4 * Math.sin(S.t * 34));
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#04050a'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round';
    for (const [ink, path] of groups) { g.strokeStyle = ink; for (const [wide, light] of [[11, 0.05], [5, 0.14], [1.7, 0.95]]) { g.lineWidth = (wide * h) / 560; g.globalAlpha = light * dim; g.stroke(path); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    return { c, w, h, soft: true };
  }

  // ---------------------------------------------------------------- the same scene as triangles, drawn live
  const POOL = 14;
  const stage3d = memo((age, lod) => {
    const scene = new T.Scene(), rig = material(age, { rig: true }), solid = material(age), painter = [rig, solid];
    scene.matrixAutoUpdate = false;
    const add = (geometry, mat, order) => { const mesh = new T.Mesh(geometry, mat); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };
    // the last sky is costly, so it is drawn after what covers it
    const sky = add(screenQuad(), material(age, { vert: PLANE_VERT, frag: SKY_FRAG, depthTest: age === 4, depthWrite: false }), age === 4 ? 7.5 : 0);
    const copies = Object.fromEntries(Object.entries(MODELS).map(([name, make], i) => [name, [0, 1, 2].map(() => add(sorted(make(lod), age).geometry, solid, [1, 3, 4][i]))]));
    const lake = new Soup(), nx = age === 1 ? 18 : 24, nz = age === 1 ? 12 : 16;
    const z = (j) => 8 - 100 * (j / nz) ** 2.1, x = (i) => (i / nx - 0.5) * 150;
    for (let j = nz - 1; j >= 0; j--) for (let i = 0; i < nx; i++) for (const t of [[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]]) { const p = t.map(([a, b]) => [x(i + a), LAKE, z(j + b)]); lake.tri(p, Array(3).fill([0, 1, 0]), PAINT.white, { uv: p.map(([px, , pz]) => [px * 0.16, pz * 0.16]) }); }
    const water = add(lake.geometry, material(age, { frag: LAKE_FRAG }), 2); painter.push(water.material);
    const balloons = Array.from({ length: POOL }, () => add(sorted(balloon(0, lod), age).geometry, solid, 5)), drake = add(sorted(dragon(lod), age).geometry, rig, 7);
    const puffs = Array.from({ length: POOL }, () => (age === 4
      ? add(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, uniforms: { ...shared, uPuff: { value: new Four() } }, ...ADD }), 8)
      : add(flame(0).geometry, solid, 8)));
    const camera = new T.PerspectiveCamera(); camera.matrixAutoUpdate = false;
    return { scene, sky, copies, water, balloons, drake, puffs, camera, painter };
  });
  // Without a depth buffer the far triangles have to go first.
  function sorted(soup, age) {
    if (age !== 1) return soup;
    return soup.byDepth ||= (() => {
      const geometry = soup.geometry.clone(), n = soup.data.position.length / 9, order = new Uint32Array(n * 3), rank = Array.from({ length: n }, (_, i) => i), far = new Float32Array(n);
      const mid = (flap, jaw, e) => { const { position: p, rig: q } = soup.data; for (let i = 0; i < n; i++) { let sum = 0; for (let k = 0; k < 3; k++) { const j = i * 9 + k * 3, v = rigged([p[j], p[j + 1], p[j + 2]], [q[j], q[j + 1], q[j + 2]], flap, jaw); sum += e ? e[2] * v[0] + e[6] * v[1] + e[10] * v[2] : v[2] * 0.96 + v[1] * 0.02; } far[i] = sum; } };
      const sort = (flap = 0, jaw = 0, e = null) => { mid(flap, jaw, e); rank.sort((a, b) => far[a] - far[b]); rank.forEach((t, i) => { order[i * 3] = t * 3; order[i * 3 + 1] = t * 3 + 1; order[i * 3 + 2] = t * 3 + 2; }); geometry.index.needsUpdate = true; };
      geometry.setIndex(new T.BufferAttribute(order, 1)); sort();
      return { geometry, sort };
    })();
  }
  const still = (mesh, matrix) => { mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix); mesh.matrixWorldNeedsUpdate = true; };
  const M = T && new T.Matrix4(), M2 = T && new T.Matrix4();
  const targets = {};
  function target(name, w, h, options) { const t = targets[name] ||= new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, ...options }); if (t.width !== w || t.height !== h) t.setSize(w, h); return t; }
  const post = memo(() => { const scene = new T.Scene(), mat = new T.ShaderMaterial({ vertexShader: POST_VERT, fragmentShader: POST_FRAG, uniforms: { uFrom: { value: null }, uGlow: { value: null }, uStep: { value: new T.Vector2() }, uMode: { value: 0 } }, depthTest: false, depthWrite: false }); const mesh = new T.Mesh(screenQuad(), mat); mesh.frustumCulled = false; scene.add(mesh); return { scene, mat, camera: new T.Camera() }; });

  function draw3d(S, index, lift, wide, tall) {
    const renderer = GL.get('noaa'); if (!renderer) return null;
    const m = MACHINES[index], { age, lod, aspect } = m, set = stage3d(age, lod), { camera } = set, half = 5 * aspect;
    const free = lift.px || !m.w, scale = age === 4 ? S.fine : 1, w = free ? Math.round(wide * scale) : m.w, h = free ? Math.round(tall * scale) : m.h;
    const eye = shared.uEye.value.set(Math.sin(S.t * 0.42) * 3.4, EYE + 0.35 + Math.sin(S.t * 0.31) * 0.4, BACK), near = 1, k = near / BACK;
    camera.projectionMatrix.makePerspective((-half - eye.x) * k, (half - eye.x) * k, (HIGH - eye.y) * k, -eye.y * k, near, 220);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.matrix.makeTranslation(eye.x, eye.y, eye.z); camera.matrixWorldNeedsUpdate = true;
    shared.uWindow.value.set(-half, 0, half * 2, HIGH); shared.uTime.value = S.t; shared.uCam.value = S.cam; shared.uFlip.value = 0;
    shared.uSnap.value.set(age === 1 && !lift.obj ? w : 0, h); shared.uWarp.value = age === 1 && !lift.obj ? 1 : 0; shared.uSmooth.value = lift.col ? 1 : 0;
    shared.uDetail.value = detailOf(m, lift);
    const noDepth = age === 1 && !lift.obj;
    set.painter.forEach((mat) => { if (mat.depthTest === noDepth) { mat.depthTest = mat.depthWrite = !noDepth; mat.needsUpdate = true; } });
    for (const [name, meshes] of Object.entries(set.copies)) { const p = PERIOD[name], x = wrap(-S.cam + p / 2, p) - p / 2; meshes.forEach((mesh, i) => still(mesh, M.makeTranslation(x + (i - 1) * p, 0, DEPTH[name]))); }
    still(set.water, M.identity());
    const jaw = S.roar > 0 ? 0.6 : 0.06;
    M.makeTranslation(S.x, S.y, 0).multiply(M2.makeRotationZ(S.tilt)).multiply(M2.makeRotationX(-S.tilt * 0.8)).multiply(LOOK);
    still(set.drake, M); set.drake.material.uniforms.uFlap.value = S.flap; set.drake.material.uniforms.uJaw.value = jaw;
    if (noDepth) sorted(dragon(lod), 1).sort(S.flap, jaw, LOOK.elements);
    set.balloons.forEach((mesh, i) => { const b = S.balloons[i]; mesh.visible = Boolean(b); if (b) { mesh.geometry = sorted(balloon(b.kind, lod), age).geometry; still(mesh, M.makeTranslation(b.x, b.y, 0).multiply(M2.makeRotationZ(Math.sin(S.t * 1.3 + b.seed) * 0.07)).multiply(M2.makeRotationY(b.seed + (age === 1 ? 0 : S.t * 0.25)))); } });
    const hot = [...S.flames.map((f) => ({ ...f, kind: 0, power: 0.75 })), ...S.bursts.map((b) => ({ ...b, kind: 1, power: 1.5 * Math.max(0, 1 - b.age / 0.6) }))];
    set.puffs.forEach((mesh, i) => {
      const f = hot[i]; mesh.visible = Boolean(f); if (!f) return;
      if (age === 4) { still(mesh, M.makeTranslation(f.x - (f.kind ? 0 : 0.35), f.y, 0.25).multiply(M2.makeScale(f.kind ? 1.35 : 0.95, f.kind ? 1.35 : 0.72, 1))); mesh.material.uniforms.uPuff.value.set(f.kind ? f.age / 0.6 : 0, f.seed, f.kind, 0); }
      else { mesh.geometry = (f.kind ? burst(Math.min(2, Math.floor(f.age * 7))) : flame(Math.floor(S.t * 14) % 2)).geometry; still(mesh, M.makeTranslation(f.x, f.y, 0.2)); }
    });
    const lights = [...hot].sort((a, b) => b.power - a.power);
    shared.uFire.value.forEach((v, i) => { const f = lights[i]; if (f) v.set(f.x, f.y, 0.5, f.power); else v.set(0, -99, 0, 0); });
    const keepSort = renderer.sortObjects; renderer.sortObjects = true;
    if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false);
    if (age < 4) { renderer.setRenderTarget(null); renderer.render(set.scene, camera); }
    else {
      const { scene, mat, camera: flat } = post(), u = mat.uniforms, main = target('main', w, h, { samples: 4 }), mirror = target('mirror', w >> 1, h >> 1), q = [w >> 2, h >> 2], a = target('a', ...q, { depthBuffer: false }), b = target('b', ...q, { depthBuffer: false });
      const pass = (to, from, mode, sx, sy) => { u.uFrom.value = from.texture; u.uMode.value = mode; u.uStep.value.set(sx, sy); u.uGlow.value = mode > 1 ? a.texture : null; renderer.setRenderTarget(to); renderer.render(scene, flat); };
      set.water.visible = false; shared.uMirror.value = null; shared.uFlip.value = 1; const spare = set.puffs.filter((p) => p.visible); spare.forEach((p) => (p.visible = false));
      renderer.setRenderTarget(mirror); renderer.render(set.scene, camera);
      set.water.visible = true; shared.uFlip.value = 0; spare.forEach((p) => (p.visible = true)); shared.uMirror.value = mirror.texture; shared.uSize.value.set(w, h);
      renderer.setRenderTarget(main); renderer.render(set.scene, camera);
      pass(a, main, 0, 1 / w, 1 / h); pass(b, a, 1, 1.4 / q[0], 0); pass(a, b, 1, 0, 1.4 / q[1]); pass(null, main, 2, 0, 0);
    }
    renderer.sortObjects = keepSort;
    return { c: renderer.domElement, w, h, soft: m.soft || free };
  }

  const detailOf = (m, lift) => (m.age === 4 ? detail(256, 256, false) : m.age === 1 ? detail(64, 16, !lift.obj) : lift.obj ? detail(256, 256, false) : detail(m.texture, 256, false));
  function* rehearse(m) { // everything the first frame of a 3D machine waits for
    const renderer = GL.get('noaa'); if (!renderer) return;
    for (const make of Object.values(MODELS)) { make(m.lod); yield; make(m.lod).geometry; yield; }
    dragon(m.lod).geometry; yield; for (const i of BALLOONS.keys()) balloon(i, m.lod).geometry; yield;
    detailOf(m, {}); yield;
    const set = stage3d(m.age, m.lod); yield;
    if (m.age === 4) renderer.setRenderTarget(target('main', 640, 360, { samples: 4 }));
    renderer.compileAsync(set.scene, set.camera).catch(() => {}); renderer.setRenderTarget(null);
  }
  const ready = new Set(), rehearsals = new Map();
  function prepare(S) { // the machines on both sides of the dial, while this one plays
    for (const i of [S.at + 1, S.at - 1]) {
      const m = MACHINES[i]; if (!m || ready.has(i)) continue;
      if (m.draw === 'tiles') { if (!GL.get('noaa') || kits.has([i, 0, 0].join())) { ready.add(i); continue; } kit(i, false, false, true); return; }
      if (m.draw === 'gl') { const work = rehearsals.get(i) || rehearse(m); rehearsals.set(i, work); if (work.next().done) ready.add(i); return; }
      ready.add(i);
    }
  }

  // ---------------------------------------------------------------- the machine's screen on the page
  const screenOf = (m) => { const h = Math.min(STAGE, W / m.aspect), w = h * m.aspect; return { x: (W - w) / 2, y: (STAGE - h) / 2, w, h }; };
  function paint(ctx, S, index, lift, clip) {
    const m = MACHINES[index], box = screenOf(m), sharp = ctx.getTransform().a || 1;
    let pic = null;
    if (m.draw === 'gl') pic = draw3d(S, index, lift, box.w * sharp, box.h * sharp);
    else if (m.draw === 'dots') pic = lift.px && lift.col && lift.obj ? null : drawDots(S, index, lift);
    else if (m.draw === 'lcd') pic = drawLcd(S, index, lift);
    else if (m.draw === 'beam') pic = drawBeam(S, index, lift, box.h * sharp);
    if (!pic && (m.draw === 'tiles' || m.draw === 'dots')) { const k = m.draw === 'dots' ? kit(4, true, true) : kit(index, lift.px, lift.col); pic = k && compose(S, k, lift.obj || m.draw === 'dots'); }
    ctx.save(); ctx.beginPath(); ctx.rect(clip[0], 0, clip[1] - clip[0], STAGE); ctx.clip();
    ctx.fillStyle = '#08090b'; ctx.fillRect(0, 0, W, STAGE);
    if (pic) {
      // the glow of the screen on the wall behind it
      const glow = scratch('glow', 24, 16), q = glow.getContext('2d'); q.imageSmoothingEnabled = true; q.globalAlpha = 0.25; q.drawImage(pic.c, 0, 0, 24, 16); q.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 0.2; ctx.drawImage(glow, box.x - box.w * 0.35, -STAGE * 0.35, box.w * 1.7, STAGE * 1.7); ctx.globalAlpha = 1;
      const times = Math.ceil((box.w * sharp) / pic.w - 0.02);
      if (pic.soft || times < 1) { ctx.imageSmoothingQuality = 'high'; ctx.drawImage(pic.c, 0, 0, pic.w, pic.h, box.x, box.y, box.w, box.h); }
      else { // whole steps first, then a small smooth one, so every pixel gets the same size
        const up = scratch('up', 2600, 1800), g = up.getContext('2d'), n = Math.max(1, Math.min(times, Math.floor(2600 / pic.w), Math.floor(1800 / pic.h))); g.imageSmoothingEnabled = false; g.drawImage(pic.c, 0, 0, pic.w, pic.h, 0, 0, pic.w * n, pic.h * n);
        ctx.drawImage(up, 0, 0, pic.w * n, pic.h * n, box.x, box.y, box.w, box.h);
      }
    } else U.text(ctx, 'This demo needs WebGL', W / 2, STAGE / 2, C.mute, 16, 'center');
    ctx.restore();
  }

  // ---------------------------------------------------------------- the game
  const WAVES = [
    [[0, 0], [1.3, 0], [2.6, 0], [3.9, 0]], [[0, 0], [1.1, 1.1], [1.1, -1.1], [2.2, 2.1], [2.2, -2.1]], [[0, 1.4], [0, 0], [0, -1.4]], [[0, 0], [1.2, 0.8], [2.4, 0], [3.6, 0.8], [4.8, 0]], [[0, 0], [1.25, 0], [2.5, 0], [0.6, 1.6], [1.9, 1.6]],
  ];
  function update(S, dt, P, I) {
    const wanted = S.names.indexOf(P.machine);
    if (wanted >= 0 && wanted !== S.at) { S.before = S.at; S.at = wanted; S.wipe = 0; S.lost = 0; if (P.machine !== S.toured) S.tour = false; }
    S.t += dt; S.tick = Math.floor(S.t * 60); S.wipe = Math.min(1, S.wipe + dt / 0.55); S.dwell += dt;
    const m = MACHINES[S.at], half = 5 * m.aspect;
    S.cam += SPEED * dt; S.flap = wrap(S.flap + dt * 8.4, TAU); S.roar -= dt; S.reload -= dt; S.spawn -= dt;

    const { mouse } = I, dial = mouse.y > 458, chip = mouse.y > STAGE && !dial;
    if (mouse.clicked) { if (dial) S.drag = { from: mouse.x, needle: S.needle, moved: 0 }; else if (chip) flip(S, P, mouse.x); }
    if (S.drag) {
      S.drag.moved = Math.max(S.drag.moved, Math.abs(mouse.x - S.drag.from)); S.needle = clamp(S.drag.needle - (mouse.x - S.drag.from) / STEP, 0, MACHINES.length - 1);
      if (!mouse.down) { const to = S.drag.moved < 5 ? S.drag.needle + (mouse.x - W / 2) / STEP : S.needle; S.drag = null; turnTo(S, P, clamp(Math.round(to), 0, MACHINES.length - 1)); }
      else if (Math.round(S.needle) !== S.at && S.drag.moved > 5) turnTo(S, P, Math.round(S.needle));
    } else S.needle += (S.at - S.needle) * (1 - Math.exp(-dt * 9));
    if (I.pressed.has('KeyQ') || I.pressed.has('BracketLeft')) turnTo(S, P, Math.max(0, S.at - 1));
    if (I.pressed.has('KeyE') || I.pressed.has('BracketRight')) turnTo(S, P, Math.min(MACHINES.length - 1, S.at + 1));
    if (S.tour && I.auto && S.dwell > 6.5) turnTo(S, P, (S.at + 1) % MACHINES.length, true);

    // a computer that cannot keep up gets fewer pixels in the last view, never fewer frames
    S.pace += (dt - S.pace) * 0.05;
    if (m.age === 4 && S.dwell > 1.5 && S.pace > 0.021 && S.fine > 0.5) { S.fine -= 0.125; S.pace = 0.016; }

    // the dragon: a pointer or the arrows while you play, its own nose otherwise
    let fire = false;
    const play = !I.auto && !S.drag;
    if (play) {
      const kx = I.keys.has('ArrowRight') - I.keys.has('ArrowLeft'), ky = I.keys.has('ArrowUp') - I.keys.has('ArrowDown');
      if (kx || ky) { S.aim = null; S.vx += kx * 46 * dt; S.vy += ky * 46 * dt; } else if (mouse.inside && mouse.y < STAGE && (mouse.x !== S.lastX || mouse.y !== S.lastY || mouse.down)) S.aim = { x: ((mouse.x - W / 2) / screenOf(m).h) * HIGH, y: HIGH / 2 - ((mouse.y - STAGE / 2) / screenOf(m).h) * HIGH };
      S.lastX = mouse.x; S.lastY = mouse.y;
      fire = I.keys.has('Space') && !dial && !(mouse.down && mouse.y > STAGE);
    } else {
      const ahead = S.balloons.filter((b) => b.x > S.x + 1.4 && b.x < half + 1).sort((a, b) => a.x - b.x)[0];
      S.aim = { x: -half + (m.aspect < 1.2 ? 1.9 : 2.9) + 0.6 * Math.sin(S.t * 0.7), y: ahead ? ahead.y - 0.15 : 5.6 + 1.3 * Math.sin(S.t * 0.8) };
      fire = Boolean(ahead) && Math.abs(ahead.y - S.y) < 0.55 && ahead.x < half - 0.6;
    }
    if (S.aim) { S.vx += (S.aim.x - S.x) * 34 * dt; S.vy += (S.aim.y - S.y) * (play ? 40 : 13) * dt; }
    const drag = Math.exp(-dt * 7.5); S.vx *= drag; S.vy *= drag;
    S.x = clamp(S.x + S.vx * dt, -half + 1.3, half - 1.3); S.y = clamp(S.y + S.vy * dt, 1.9, 8.9); S.tilt += (clamp(S.vy * 0.07, -0.4, 0.4) - S.tilt) * (1 - Math.exp(-dt * 8));
    if (fire && S.reload <= 0) { S.reload = play ? 0.2 : 0.95; S.roar = 0.22; S.flames.push({ x: S.x + 1.55, y: S.y + 0.42, vy: S.vy * 0.12, seed: S.random() * 9 }); }
    for (const f of S.flames) { f.x += 11 * dt; f.y += f.vy * dt; }

    if (S.spawn <= 0) {
      const wave = WAVES[S.wave % WAVES.length], y = 3.9 + S.random() * 3.4, kind = S.wave % 3; S.wave++; S.spawn = 3.1;
      for (const [dx, dy] of wave) if (S.balloons.length < POOL - 1) S.balloons.push({ x: 9.6 + dx, home: clamp(y + dy, 2.6, 8.7), y, kind, seed: S.random() * TAU });
    }
    for (const b of S.balloons) { b.x -= 1.9 * dt; b.y = b.home + 0.12 * Math.sin(S.t * 1.6 + b.seed); if (b.x < half && (S.flames.some((f) => !f.spent && Math.abs(f.x - b.x) < 0.55 && Math.abs(f.y - b.y - 0.1) < 0.7 && (f.spent = true)) || Math.hypot(b.x - S.x - 0.4, (b.y - S.y) * 0.9) < 0.85)) { b.gone = true; S.bursts.push({ x: b.x, y: b.y + 0.1, age: 0, seed: b.seed }); } }
    for (const b of S.bursts) b.age += dt;
    S.balloons = S.balloons.filter((b) => !b.gone && b.x > -10.5); S.flames = S.flames.filter((f) => !f.spent && f.x < 10); S.bursts = S.bursts.filter((b) => b.age < 0.6);
  }

  // ---------------------------------------------------------------- the dial and the switches
  const STEP = 176, KEYS = ['px', 'col', 'obj'];
  const chipsOf = (m) => { const has = KEYS.filter((k) => m[k]), wide = 200, gap = 10, left = (W - has.length * wide - (has.length - 1) * gap) / 2; return has.map((k, i) => ({ k, x: left + i * (wide + gap), w: wide })); };
  // The canvas and the fields below it show the same choice.
  function sync(S, P) {
    const host = S.canvas?.closest?.('.demo'); if (!host) return;
    const pick = host.querySelector('[data-k="machine"]'); if (pick && pick.value !== P.machine) pick.value = P.machine;
    const m = MACHINES[S.names.indexOf(P.machine)];
    for (const k of KEYS) { const box = host.querySelector(`input[data-k="${k}"]`); if (!box) continue; box.checked = Boolean(P[k]); box.closest('label').hidden = !m[k]; }
  }
  function turnTo(S, P, index, touring = false) { S.dwell = 0; if (!touring) S.tour = false; P.machine = S.names[index]; S.toured = touring ? P.machine : null; if (touring) KEYS.forEach((k) => (P[k] = false)); sync(S, P); }
  function flip(S, P, x) { const hit = chipsOf(MACHINES[S.at]).find((c) => x >= c.x && x <= c.x + c.w); if (!hit) return; P[hit.k] = !P[hit.k]; S.tour = false; sync(S, P); }

  function panel(ctx, S, P) {
    const m = MACHINES[S.at];
    ctx.fillStyle = C.bg; ctx.fillRect(0, STAGE, W, H - STAGE);
    const chips = chipsOf(m);
    if (!chips.length) U.text(ctx, 'No limit left that this scene can reach', W / 2, STAGE + 36, C.mute, 16, 'center');
    for (const { k, x, w } of chips) {
      const lifted = P[k], [label, value] = m[k], lost = k === 'obj' && m.perLine && !lifted && Math.ceil(S.lost) > 0;
      U.shape(ctx, x, STAGE + 8, w, 46, lifted ? C.bg : C.bg2, lifted ? C.good : C.line);
      U.text(ctx, lifted ? `${label}: lifted` : lost ? `${label}: ${Math.ceil(S.lost)} cut` : label, x + 11, STAGE + 25, lifted ? C.good : lost ? C.bad : C.mute, 14);
      ctx.font = U.font(19, 600); const size = Math.min(19, (19 * (w - 24)) / ctx.measureText(value).width);
      ctx.font = U.font(size, 600); ctx.fillStyle = lifted ? C.mute : C.ink; ctx.textAlign = 'left'; ctx.fillText(value, x + 12, STAGE + 46);
      if (lifted) ctx.fillRect(x + 11, STAGE + 39, ctx.measureText(value).width + 3, 1.6);
    }
    const y = 462;
    ctx.fillStyle = C.bg2; ctx.fillRect(0, y, W, H - y); ctx.fillStyle = C.line; ctx.fillRect(0, y, W, 1);
    for (let i = 0; i < MACHINES.length; i++) {
      const off = i - S.needle, x = W / 2 + off * STEP; if (x < -STEP || x > W + STEP) continue;
      const near = clamp(1 - Math.abs(off), 0, 1);
      for (let t = 0; t < 8; t++) { const tx = x + (t / 8) * STEP; if (tx > 0 && tx < W && i < MACHINES.length - 1) { ctx.fillStyle = t ? C.line : C.mute; ctx.fillRect(Math.round(tx), y, 1, t ? 5 : 10); } }
      ctx.globalAlpha = 0.6 + 0.4 * near; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = near > 0.5 ? C.ink : C.mute;
      let size = lerp(15, 22, near); ctx.font = U.font(size, 600); const room = lerp(STEP - 22, 240, near), wide = ctx.measureText(MACHINES[i].name).width; if (wide > room) ctx.font = U.font((size * room) / wide, 600);
      ctx.fillText(MACHINES[i].name, x, y + 32); U.text(ctx, String(MACHINES[i].year), x, y + 51, near > 0.5 ? C.accent : C.mute, 14, 'center', U.MONO); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = C.accent; ctx.beginPath(); ctx.moveTo(W / 2 - 7, y); ctx.lineTo(W / 2 + 7, y); ctx.lineTo(W / 2, y + 10); ctx.fill();
  }

  const NAMES = MACHINES.map(TITLE);
  define('one-scene', {
    h: H,
    fidelity: 'model',
    params: [
      { k: 'machine', label: 'Console', type: 'select', options: NAMES, v: NAMES[0] },
      { k: 'px', label: 'Lift pixels or shapes', type: 'bool', v: false },
      { k: 'col', label: 'Lift colors', type: 'bool', v: false },
      { k: 'obj', label: 'Lift sprites, lines or 3D', type: 'bool', v: false },
    ],
    play: { controls: 'move to fly, press to breathe fire', tap: 'Space' },
    hint: 'One game, drawn the way each console could draw it. Drag the dial to change the console. Press a limit to lift it, and see what it was doing to the picture. Arrow keys fly, Space breathes fire, Q and E turn the dial.',
    modelNote: 'An illustration of the limits, not an emulator. Resolutions, colors and sprite counts come from the sources on each console’s page. The picture is converted by a program, where a studio would draw it again by hand for each machine. The exact shades of the older machines depend on the screen. When the Vectrex picture starts to flicker is our guess.',
    init(P) {
      // a page may name the first machine by its slug
      const named = MACHINES.findIndex((m) => m.slug === P.machine), at = named >= 0 ? named : Math.max(0, NAMES.indexOf(P.machine));
      P.machine = NAMES[at];
      return { names: NAMES, t: 0, tick: 0, cam: 2, at, before: at, wipe: 1, needle: at, dwell: 0, tour: P.tour !== false, toured: NAMES[at], x: -3.6, y: 5.4, vx: 0, vy: 0, tilt: 0, flap: 0, roar: 0, reload: 0.6, spawn: 0, wave: 0, balloons: [{ x: 3.4, home: 5.9, y: 5.9, kind: 0, seed: 1 }, { x: 4.7, home: 5.9, y: 5.9, kind: 0, seed: 3 }], flames: [], bursts: [], lost: 0, fine: 1, pace: 0.016, random: U.rng(12), aim: null, drag: null };
    },
    update,
    draw(ctx, S, P) {
      if (S.canvas !== ctx.canvas) { S.canvas = ctx.canvas; S.synced = false; }
      if (!S.synced) { sync(S, P); S.synced = Boolean(ctx.canvas.closest?.('.demo')?.querySelector('[data-k="machine"]')); }
      const lift = { px: P.px, col: P.col, obj: P.obj }, x = S.wipe < 1 ? W * (1 - (1 - S.wipe) ** 2) : W;
      if (S.wipe < 1) paint(ctx, S, S.before, {}, [x, W]);
      paint(ctx, S, S.at, lift, [0, x]);
      if (S.wipe < 1) { ctx.fillStyle = C.ink; ctx.fillRect(x - 1, 0, 2, STAGE); }
      panel(ctx, S, P);
      if (S.dwell > 0.9 && S.wipe === 1) prepare(S);
      U.captions = [{ caption: MACHINES[S.at].note, color: C.ink }];
    },
  });
})();
