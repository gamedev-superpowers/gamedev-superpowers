// needs: glow
// Quake III's shader scripts and Bezier patches: a serpent made of nine-point patches, with a skin described by a
// script of three passes. The visitor taps lines of the script and pulls at the points.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { pill, DOT } = Glow;
  const W = U.W, VIEW = 398, PANEL = 198, H = VIEW + PANEL, TAU = Math.PI * 2;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  // ---------------------------------------------------------------- curved surfaces
  // How far the middle of a curve lies from the straight line between its ends. Each split makes it a quarter.
  function sag(a, b, c) { const v = [0, 1, 2].map((k) => (a[k] - 2 * b[k] + c[k]) / 4), way = unit(sub(c, a)), along = dot(v, way); return Math.hypot(...add(v, way, -along)); }
  // Splits [0, 1] until every piece is close enough. Each place keeps the gap that asked for it.
  function places(gap, limit) {
    const list = [{ at: 0, gap: 1e9 }]; (function split(from, to, g, deep) { if (g < 0.1) return; const at = (from + to) / 2; if (g <= limit || deep > 4) { list.push({ at, gap: g }); return; } split(from, at, g / 4, deep + 1); list.push({ at, gap: g }); split(at, to, g / 4, deep + 1); })(0, 1, gap, 0); list.push({ at: 1, gap: 1e9 }); return list;
  }
  const seat = (a, b, c, t) => { const u = 1 - t, p = u * u, q = 2 * u * t, r = t * t; return [a[0] * p + b[0] * q + c[0] * r, a[1] * p + b[1] * q + c[1] * r, a[2] * p + b[2] * q + c[2] * r]; };
  const slope = (a, b, c, t) => { const u = 1 - t; return [0, 1, 2].map((k) => u * (b[k] - a[k]) + t * (c[k] - b[k])); };

  class Shape {
    constructor(max) { this.max = max; this.pos = new Float32Array(max * 3); this.nor = new Float32Array(max * 3); this.uv = new Float32Array(max * 2); this.tri = new Uint32Array(max * 6); this.line = new Uint32Array(max * 6); this.begin(); }
    begin() { this.n = this.t = this.l = this.patches = this.points = 0; }
    // One patch of three by three points, drawn with the rows and columns whose gap is worth it at this distance.
    patch(p, us, vs, keep, [s0, s1, t0, t1], flip) {
      const A = us.filter((q) => q.gap >= keep), B = vs.filter((q) => q.gap >= keep), first = this.n; if (this.n + A.length * B.length > this.max) return; this.patches++;
      for (const { at: v } of B) {
        const row = [0, 1, 2].map((i) => seat(p[0][i], p[1][i], p[2][i], v)), way = [0, 1, 2].map((i) => slope(p[0][i], p[1][i], p[2][i], v));
        for (const { at: u } of A) { const at = seat(...row, u), n = unit(cross(slope(...row, u), seat(...way, u))), k = this.n++; this.pos.set(at, k * 3); this.nor.set(flip ? [-n[0], -n[1], -n[2]] : n, k * 3); this.uv[k * 2] = lerp(s0, s1, u); this.uv[k * 2 + 1] = lerp(t0, t1, v); }
      }
      const w = A.length; for (let j = 0; j + 1 < B.length; j++) for (let i = 0; i + 1 < w; i++) { const a = first + j * w + i, b = a + 1, c = a + w, d = c + 1; this.tri.set(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c], this.t); this.t += 6; this.line.set([a, b, a, c, b, c], this.l); this.l += 6; }
    }
    // Patches along a row of rings. Each ring has a few corner points, and the patches meet halfway between them.
    loft(rings, { limit = 4, eye, detail = 250, shared = true, lengths, reach = 1, flip = false } = {}) {
      const n = rings.length, round = rings[0].length, rows = []; let along = 0;
      for (let i = 1; i < n - 1; i++) { const a = i === 1 ? rings[0] : rings[i].map((p, k) => mid(rings[i - 1][k], p)), c = i === n - 2 ? rings[n - 1] : rings[i].map((p, k) => mid(p, rings[i + 1][k])); rows.push([a, rings[i], c]); }
      const middle = rings.reduce((m, r) => add(m, r[0], 1 / n), [0, 0, 0]), cells = [];
      rows.forEach((three, i) => { const long = lengths ? lengths[i] : 1; for (let k = 0; k < round; k++) { const net = three.map((r) => [mid(r[k], r[(k + 1) % round]), r[(k + 1) % round], mid(r[(k + 1) % round], r[(k + 2) % round])]); cells.push({ net, k, i, across: Math.max(...net.map((q) => sag(...q))), down: Math.max(...[0, 1, 2].map((q) => sag(net[0][q], net[1][q], net[2][q]))), s: [k, k + 1, along, along + long] }); } along += long; });
      this.points += rows.length * round * 9;
      const across = Math.max(...cells.map((c) => c.across)), downs = rows.map((_, i) => Math.max(...cells.filter((c) => c.i === i).map((c) => c.down))), far = eye ? Math.hypot(...sub(middle, eye)) : 0;
      for (const c of cells) {
        // Neighbors with one distance and one list of gaps drop the same rows. On their own they do not.
        const own = eye ? Math.hypot(...sub(c.net[1][1], eye)) : 0, size = Math.hypot(...sub(c.net[0][0], c.net[2][2])) / 2, d = Math.max(1, shared ? far - 200 : own - size), keep = eye ? d / detail * reach : 0;
        this.patch(c.net, places(shared ? across : c.across, limit), places(shared ? downs[c.i] : c.down, limit), keep, c.s, flip);
      }
      return rows;
    }
    geometry() { const g = new T.BufferGeometry(); for (const [name, data, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['uv', this.uv, 2]]) g.setAttribute(name, new T.BufferAttribute(data, k)); g.setIndex(new T.BufferAttribute(this.tri, 1)); const wire = new T.BufferGeometry(); for (const name of ['position', 'normal', 'uv']) wire.setAttribute(name, g.attributes[name]); wire.setIndex(new T.BufferAttribute(this.line, 1)); this.g = g; this.wire = wire; return this.sync(); }
    sync() { for (const name of ['position', 'normal', 'uv']) this.g.attributes[name].needsUpdate = true; this.g.index.needsUpdate = this.wire.index.needsUpdate = true; this.g.setDrawRange(0, this.t); this.wire.setDrawRange(0, this.l); return this; }
  }

  // ---------------------------------------------------------------- the serpent
  const HOME = [[-250, -90, -70], [-262, 130, -110], [-120, 318, -130], [62, 268, -80], [40, 92, -30]], RADII = [58, 62, 58, 50, 40], NECK = [96, 132, 70], HANDLES = [1, 2, 3];
  const corners = (c, right, up, w, h) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => add(add(c, right, a * w), up, b * h));
  function pose(S) {
    const sway = (k, a) => Math.sin(S.t * (0.5 + 0.13 * k) + k * 1.7) * a, path = S.points.map((p, k) => (k ? add(p, [sway(k, 5), sway(k + 3, 4), sway(k + 6, 5)]) : p)), base = add(NECK, [sway(2, 6), sway(5, 5) - S.roar * 6, S.roar * 16]);
    const look = unit(sub(add(S.eyeOn, [0, S.roar * 40, 0]), base)), side = unit(cross([0, 1, 0], look)), top = cross(look, side); S.head = { base, look, side, top };
    const spine = [...path, base], frames = [], n = spine.length; let right = side; frames[n - 1] = { right: side, up: top };
    for (let i = n - 2; i >= 0; i--) { const way = unit(sub(spine[i + 1], spine[Math.max(0, i - 1)])); right = unit(add(right, way, -dot(right, way))); frames[i] = { right, up: cross(way, right) }; }
    const rings = spine.map((c, i) => corners(c, frames[i].right, frames[i].up, i < n - 1 ? RADII[i] : 38, i < n - 1 ? RADII[i] : 36)), at = (z, y = 0, x = 0) => add(add(add(base, look, z), top, y), side, x);
    const open = 0.16 + S.roar * 0.62, tilt = (a) => [add([0, 0, 0], look, 1).map((v, k) => v * Math.cos(a) - top[k] * Math.sin(a)), top.map((v, k) => v * Math.cos(a) + look[k] * Math.sin(a))];
    const lift = tilt(-S.roar * 0.3), up = (z, y, w, h) => corners(add(add(base, lift[0], z), lift[1], y), side, lift[1], w, h); rings.push(up(40, 12, 60, 40), up(74, 16, 54, 34), up(112, 8, 36, 22), up(150, 6, 30, 17), up(166, 2, 14, 8), up(169, 2, 0.5, 0.5));
    const [jl, jt] = tilt(open), jaw = (z, y, w, h) => corners(add(add(at(16, -20), jl, z), jt, y), side, jt, w, h);
    return { rings, frames, spine, lift, jaw: [jaw(-6, 0, 34, 16), jaw(26, -6, 42, 14), jaw(74, -6, 30, 11), jaw(112, 0, 24, 9), jaw(126, 4, 10, 5), jaw(128, 4, 0.5, 0.5)], jl, jt, at };
  }
  // A curved spike: rings that shrink towards the tip.
  function spike(bone, root, way, bend, r, long, o) { const side = unit(cross(Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], way)), top = cross(way, side), rows = [0, 0.45, 0.8, 1].map((t) => corners(add(add(root, way, long * t), bend, long * t * t), side, top, r * (1 - t * 0.97), r * (1 - t * 0.97))); bone.loft(rows, { ...o, reach: 2.4 }); }
  function shape(S, skin, bone, o) {
    const { rings, frames, spine, lift, jaw, jl, jt } = pose(S), { base, side } = S.head; skin.begin(); bone.begin();
    skin.loft(rings, { ...o, lengths: [2.4, 2.4, 2.2, 1.9, 1, 0.55, 0.5, 0.5, 0.35, 0.1] }); skin.loft(jaw, { ...o, lengths: [0.6, 0.6, 0.4, 0.1] });
    skin.loft([[-22, -80, -190], [-6, 62, -196], [-58, 150, -200], [-126, 128, -196], [-112, 74, -186]].map((c, i, all) => { const way = unit(sub(all[Math.min(4, i + 1)], all[Math.max(0, i - 1)])), z = [0, 0, 1], r = [40, 36, 27, 15, 0.5][i]; return corners(c, z, cross(way, z), r, r); }), { ...o, lengths: [1.8, 1.6, 1.2] });
    for (let i = 1; i < 5; i++) for (let k = 0; k < 3; k++) { const t = k / 3, b = spine[Math.min(5, i + 1)], up = unit(add(frames[i].up.map((v) => v * (1 - t)), frames[Math.min(5, i + 1)].up, t)), way = unit(sub(b, spine[i - 1])), r = lerp(RADII[i] || 36, RADII[i + 1] || 34, t), j = t < 0.5 ? i : Math.min(5, i + 1), next = spine[j + 1] || rings[j + 1].reduce((m, q) => add(m, q, 0.25), [0, 0, 0]), c = seat(mid(spine[j - 1], spine[j]), spine[j], mid(spine[j], next), t < 0.5 ? 0.5 + t : t - 0.5); spike(bone, add(c, up, r * 0.86), up, way.map((v) => -v * 0.5), 8 + r * 0.07, r * 0.75, o); }
    for (const m of [-1, 1]) {
      const spot = (z, y, x) => add(add(add(base, lift[0], z), lift[1], y), side, x * m), out = (z, y, x) => unit(add(add(lift[0].map((v) => v * z), lift[1], y), side, x * m)); spike(bone, spot(36, 40, 30), out(-0.5, 0.7, 0.45), lift[1].map((v, k) => v * 0.25 - lift[0][k] * 0.5), 11, 92, o); spike(bone, spot(30, 14, 50), out(-0.4, 0.15, 0.9), lift[0].map((v) => -v * 0.5), 9, 50, o); spike(bone, spot(76, 36, 26), out(0.2, 0.8, 0.5), lift[0].map((v) => -v * 0.3), 7, 26, o);
      for (let k = 0; k < 5; k++) { spike(bone, spot(84 + k * 16, -6 - k * 0.6, 31 - k * 2.6 - (k === 4 ? 5 : 0)), lift[1].map((v) => -v), [0, 0, 0], 4.4, k === 3 ? 30 : 17, o); if (k < 4) spike(bone, add(add(add(add(base, S.head.look, 16), S.head.top, -20), jl, 60 + k * 17), side, m * (25 - k * 2.6)), jt, [0, 0, 0], 3.8, k === 3 ? 24 : 14, o); }
    }
    S.lift = lift; S.jl = jl;
  }

  // ---------------------------------------------------------------- the script
  const wave = (kind, t) => { const u = ((t % 1) + 1) % 1; return kind === 'square' ? (u < 0.5 ? 1 : -1) : Math.sin(u * TAU); };
  const map = (name) => ({ text: `map ${name}.tga`, set: { map: name } }), blend = (name) => ({ text: `blendFunc ${name}`, set: { blend: name } });
  const SAME = { text: 'rgbGen identity', set: { rgb: 'one' } }, pulse = (kind, base, high, speed) => ({ text: `rgbGen wave ${kind} ${[base, high, 0, speed].map((v) => String(v).replace('0.', '.')).join(' ')}`, set: { rgb: 'wave', kind, base, high, speed } });
  const SCRIPT = [
    [[map('fire'), map('water'), map('stars')], [{ text: 'tcMod scroll 0 0.25', set: { scroll: [0, 0.25] } }, { text: 'tcMod scroll 0 1.5', set: { scroll: [0, 1.5] } }, { text: 'tcMod scroll 0.4 0', set: { scroll: [0.4, 0] } }], [{ text: 'tcMod turb 0 0.1 0 0.3', set: { turb: [0.1, 0.3] } }, { text: 'tcMod turb 0 0.5 0 0.6', set: { turb: [0.5, 0.6] } }, { text: 'tcMod turb 0 0 0 0', set: { turb: [0, 0] } }], [SAME, pulse('sin', 0.8, 0.7, 0.5), pulse('square', 0.8, 0.7, 1)]],
    [[map('scales'), map('gold'), map('brick')], [blend('blend'), blend('add'), blend('filter')], [{ text: 'tcMod scale 1 1', set: { scale: 1 } }, { text: 'tcMod scale 2 2', set: { scale: 2 } }, { text: 'tcMod scale 0.5 0.5', set: { scale: 0.5 } }], [{ text: 'rgbGen lightingDiffuse', set: { rgb: 'lit' } }, SAME]],
    [[map('shine'), map('rainbow')], [blend('add'), blend('filter'), blend('blend')], [{ text: 'tcGen environment', set: { env: true } }, { text: 'tcGen base', set: { env: false } }], [pulse('sin', 0.7, 0.3, 0.4), SAME, pulse('square', 0.5, 0.5, 1)]],
  ];
  const DEFORM = [[0, 'deformVertexes wave 100 sin 0 0 0 0'], [4, 'deformVertexes wave 100 sin 0 4 0 0.5'], [11, 'deformVertexes wave 100 sin 0 11 0 1']];
  const stageOf = (S, k) => Object.assign({ scroll: [0, 0], turb: [0, 0], scale: 1, env: false, blend: 'none' }, ...SCRIPT[k].map((line, i) => line[S.pick[k][i]].set));

  // ---------------------------------------------------------------- the pictures it names
  const SIZE = 128, rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16)), ramp = (list, t) => { const k = clamp(t, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)); return list[i].map((v, c) => lerp(v, list[i + 1][c], k - i)); };
  const soft = (x, y, n, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), at = (p, q) => U.hash(((p % n) + n) % n, ((q % n) + n) % n, s); return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); };
  const cloud = (x, y, s, n = 4) => { let v = 0, a = 0.5; for (let k = 0; k < 4; k++) { v += a * soft(x * n, y * n, n, s + k); n *= 2; a /= 2; } return v / 0.94; };
  const scale = (x, y, tones, tip) => { // overlapping scales with gaps that let the pass below through
    let best = null; for (let row = -1; row < 6; row++) for (let col = -1; col < 6; col++) { const cx = (col + (row & 1 ? 0.5 : 0)) / 4, cy = row / 4 + 0.09, dx = (x - cx) * 4, dy = (y - cy) * 4, r = Math.hypot(dx * 1.12, dy > 0 ? dy * 0.86 : dy * 1.6); if (r < 0.6 && (!best || row < best.row)) best = { row, r, dx, dy, id: U.hash(((col % 4) + 4) % 4, ((row % 4) + 4) % 4, 5) }; }
    if (!best) return [0, 0, 0, 0]; const { r, dx, dy, id } = best, edge = clamp((0.6 - r) / 0.09, 0, 1), ridge = Math.exp(-((dx / 0.06) ** 2)) * 0.25, v = 0.36 + dy * 0.4 + ridge + id * 0.2 - Math.abs(dx) * 0.3 + (cloud(x, y, 8, 8) - 0.5) * 0.3, c = ramp(tones, v); return [...(r > 0.5 ? ramp([c, tip], (r - 0.5) * 8) : c), edge * 255];
  };
  const PAINT = {
    fire: (x, y) => ramp(['#2a0402', '#a51c04', '#ff6a10', '#ffc23c', '#fff6c0'].map(rgb), (cloud(x + cloud(x, y, 1) * 0.35, y, 2) - 0.2) * 1.55), water: (x, y) => { const v = 1 - Math.abs(cloud(x + cloud(x, y, 3) * 0.3, y, 4) * 2 - 1); return ramp(['#02203a', '#045a8c', '#10b8d8', '#a8fff4'].map(rgb), v ** 3 * 1.05); },
    stars: (x, y) => { const v = cloud(x, y, 6), n = U.hash(Math.floor(x * SIZE), Math.floor(y * SIZE), 9); return n > 0.985 ? [255, 250, 255] : ramp(['#12042e', '#4a16a0', '#d040d8', '#ffb0f0'].map(rgb), (v - 0.25) * 1.5); },
    scales: (x, y) => scale(x, y, ['#062a3a', '#0c6a78', '#22b3a4', '#b8f7d4'].map(rgb), rgb('#e4ffe8')), gold: (x, y) => scale(x, y, ['#4a2406', '#a8641a', '#f0b83c', '#fff3b0'].map(rgb), rgb('#fffbe0')),
    brick: (x, y) => { const row = Math.floor(y * 8), a = (x * 4 + (row & 1 ? 0.5 : 0)) % 1, b = (y * 8) % 1, e = Math.min(a * 2, (1 - a) * 2, b, 1 - b); return [...ramp(['#2a2230', '#6a5a70', '#a898a4', '#dcd0cc'].map(rgb), 0.35 + (e < 0.2 ? 0.3 : 0) + (cloud(x, y, 12, 8) - 0.5) * 0.9), e < 0.09 ? 0 : 255]; },
    shine: (x, y) => { const g = (a, b, r) => Math.exp(-((x - a) ** 2 + (y - b) ** 2) / r), v = g(0.3, 0.72, 0.012) * 1.1 + g(0.68, 0.8, 0.004) + 0.25 * g(0.5, 0.3, 0.05); return ramp(['#000000', '#1c4a8c', '#a8d8ff', '#ffffff'].map(rgb), v); }, rainbow: (x, y) => { const v = Math.sin((x * 1.4 + y) * 9) * 0.5 + 0.5; return [0, 2.1, 4.2].map((k) => (Math.sin((x + y * 0.7) * 13 + k) * 0.5 + 0.5) * 190 * (0.3 + 0.7 * v)); },
    bone: (x, y) => ramp(['#6a4a3a', '#c8a884', '#fff2d4'].map(rgb), 0.3 + y * 0.5 + (cloud(x, y, 20, 8) - 0.5) * 0.6), stone: (x, y) => { const a = (x * 2) % 1, b = (y * 4) % 1, e = Math.min(a * 2, (1 - a) * 2, b, 1 - b); return ramp(['#0e0c18', '#3c3654', '#7a7098', '#b8aecc'].map(rgb), (e < 0.05 ? 0.05 : 0.45) + (e < 0.12 && e > 0.05 ? 0.2 : 0) + (cloud(x, y, 24, 8) - 0.5) * 0.6); },
  };
  const paints = {};
  const paint = (name) => (paints[name] ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = SIZE; const c = cv.getContext('2d'), image = c.createImageData?.(SIZE, SIZE); if (!image) return cv; for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const v = PAINT[name]((x + 0.5) / SIZE, 1 - (y + 0.5) / SIZE); image.data.set([v[0], v[1], v[2], v[3] ?? 255].map((q) => clamp(q, 0, 255)), (y * SIZE + x) * 4); } c.putImageData(image, 0, 0); return cv; })());

  // ---------------------------------------------------------------- the picture
  const PASS_VERT = `uniform float uTime, uSwell, uSpeed, uEnv, uScale; uniform vec2 uScroll, uTurb; varying vec2 vAt; varying vec3 vN, vP;
    void main() {
      vec3 p = position + normal * uSwell * sin(6.28318 * ((position.x + position.y + position.z) * 0.01 + uTime * uSpeed)); vN = normal; vP = p; vec2 st = uv;
      if (uEnv > 0.5) { vec3 eye = normalize(cameraPosition - p); vec3 back = normal * 2.0 * dot(normal, eye) - eye; st = 0.5 + back.xy * 0.5; }
      st *= uScale; st += uTurb.x * sin(6.28318 * (vec2(p.x + p.z, p.y) * 0.004 + uTime * uTurb.y)); st += fract(uScroll * uTime); vAt = st; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`;
  const PASS_FRAG = `uniform sampler2D uMap; uniform float uBlend, uLit, uPower, uInner; uniform vec3 uTint; varying vec2 vAt; varying vec3 vN, vP;
    void main() {
      vec4 t = texture2D(uMap, vAt); vec3 c = pow(t.rgb, vec3(2.2)), n = normalize(vN);
      if (!gl_FrontFacing) { if (uInner < 0.5) discard; gl_FragColor = vec4(vec3(3.4, 1.5, 0.35), 1.0); return; }
      vec3 eye = normalize(cameraPosition - vP); float rim = pow(1.0 - max(dot(n, eye), 0.0), 3.0), low = exp(-max(vP.y, 0.0) * 0.009);
      vec3 sun = vec3(0.16, 0.17, 0.34) + vec3(1.5, 1.45, 1.6) * max(dot(n, normalize(vec3(-0.35, 0.75, 0.62))), 0.0) + vec3(2.4, 0.75, 0.16) * low * (0.55 - 0.45 * n.y) + vec3(0.45, 0.6, 1.5) * rim * max(0.0, 0.5 + 0.5 * n.y);
      c *= mix(uTint, sun, uLit) * uPower;
      gl_FragColor = uBlend < 0.5 ? vec4(c, 1.0) : uBlend < 1.5 ? vec4(c * t.a, t.a) : uBlend < 2.5 ? vec4(c, 0.0) : vec4(c, 1.0);
    }`;
  const LINE_FRAG2 = 'uniform vec3 uTint; void main() { gl_FragColor = vec4(uTint * 0.75, 0.0); }';
  const SKY = `uniform float uTime; float spire(vec2 p, float x, float w, float h) { float d = abs(p.x - x); return step(d, w * (p.y < h * 0.62 ? 1.0 : max(0.0, (h - p.y) / (h * 0.38)))) * step(p.y, h); }
    void main() { vec2 p = vec2((vAt.x - 0.5) * 1.6, vAt.y); vec3 c = mix(vec3(0.2, 0.05, 0.12), vec3(0.018, 0.02, 0.085), smoothstep(0.15, 0.9, p.y)); c += vec3(0.9, 0.22, 0.05) * exp(-p.y * 5.5) * 0.5;
      vec2 m = p - vec2(0.33, 0.72); float r = length(m), disc = smoothstep(0.2, 0.195, r); vec3 moon = vec3(0.9, 0.86, 1.0) * (0.75 + 0.35 * fbm(m * 14.0)) * (1.0 - 0.5 * smoothstep(0.0, 0.2, length(m - vec2(0.05, -0.06)))); float stars = step(0.9975, hash(floor(vAt * vec2(420.0, 260.0)))) * smoothstep(0.35, 0.8, p.y); c += vec3(0.8, 0.9, 1.2) * stars * (1.0 - disc);
      c = mix(c, moon * 0.8, disc); c += vec3(0.25, 0.26, 0.6) * exp(-max(r - 0.2, 0.0) * 6.5) * 0.4 * (1.0 - disc); float fog = fbm(vec2(p.x * 2.4 + uTime * 0.02, p.y * 6.0)); c = mix(c, vec3(0.12, 0.07, 0.2), smoothstep(0.5, 0.85, fog) * smoothstep(0.9, 0.3, p.y) * 0.75);
      float s = 0.0; for (int k = 0; k < 9; k++) { float f = float(k); s = max(s, spire(p, -0.86 + f * 0.215 + 0.05 * hash(vec2(f, 2.0)), 0.026 + 0.03 * hash(vec2(f, 3.0)), 0.36 + 0.26 * hash(vec2(f, 5.0)))); } c = mix(c, mix(vec3(0.16, 0.05, 0.1), vec3(0.03, 0.022, 0.07), smoothstep(0.1, 0.5, p.y)), s * 0.94); gl_FragColor = vec4(c, 1.0); }`;
  const LAVA_VERT = 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const LAVA_FRAG = `${Glow.NOISE} uniform float uTime; varying vec3 vP; void main() { vec2 p = vP.xz * 0.011; vec2 w = vec2(fbm(p + uTime * 0.05), fbm(p.yx - uTime * 0.04)); float v = fbm(p * 1.4 + w * 1.8), crust = smoothstep(0.42, 0.62, v), pulse2 = 0.85 + 0.15 * sin(uTime * 1.6); vec3 c = mix(vec3(2.1, 0.62, 0.06) * (0.55 + 0.9 * (0.6 - v)) * pulse2, vec3(0.05, 0.016, 0.02), crust); c += vec3(2.4, 1.1, 0.2) * pow(max(1.0 - abs(v - 0.44) * 16.0, 0.0), 2.0) * 0.7; float far = length(vP.xz - vec2(0.0, -40.0)); c *= mix(1.0, 0.22, smoothstep(180.0, 620.0, far)); gl_FragColor = vec4(c, 1.0); }`;

  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ levels: 5 }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, W / VIEW, 10, 4000), clock = { value: 0 }, maps = {};
    const texture = (name) => (maps[name] ||= (() => { const t = new T.CanvasTexture(paint(name)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })());
    const pass = (name, more = {}) => new T.ShaderMaterial({ vertexShader: PASS_VERT, fragmentShader: PASS_FRAG, uniforms: { uMap: { value: texture(name) }, uTime: clock, uSwell: { value: 0 }, uSpeed: { value: 0.5 }, uEnv: { value: 0 }, uScale: { value: 1 }, uScroll: { value: new T.Vector2() }, uTurb: { value: new T.Vector2() }, uBlend: { value: 0 }, uLit: { value: 1 }, uPower: { value: 1 }, uInner: { value: 0 }, uTint: { value: new T.Vector3(1, 1, 1) } }, premultipliedAlpha: true, side: T.DoubleSide, ...more });
    const put = (g, m, order = 0, Kind = T.Mesh) => { const mesh = new Kind(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };
    const sky = Glow.cover(SKY, { uTime: clock }); scene.add(sky);
    const floor = new T.PlaneGeometry(2600, 1700), at = floor.attributes.position; for (let k = 0; k < at.count; k++) at.setXYZ(k, at.getX(k), 0, at.getY(k) - 260); put(floor, new T.ShaderMaterial({ vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG, uniforms: { uTime: clock }, side: T.DoubleSide }));
    const skin = new Shape(26000).geometry(), bone = new Shape(16000).geometry(), stone = new Shape(9000).geometry();
    const passes = [0, 1, 2].map((k) => put(skin.g, pass('fire', { transparent: k > 0 }), 1 + k)), bones = put(bone.g, pass('bone')), wire = put(skin.wire, new T.ShaderMaterial({ vertexShader: PASS_VERT, fragmentShader: LINE_FRAG2, uniforms: { ...passes[0].material.uniforms, uTint: { value: new T.Vector3(1.2, 1.5, 1.3) } }, premultipliedAlpha: true, transparent: true, depthWrite: false }), 6, T.LineSegments);
    // an arch of the same patches, and stones round the pool
    const arch = [[-430, -60], [-430, 120], [-430, 300], [-330, 480], [0, 610], [330, 480], [430, 300], [430, 120], [430, -60]], ringAt = (p, i, r) => { const a = arch[Math.max(0, i - 1)], b = arch[Math.min(8, i + 1)], way = unit([b[0] - a[0], b[1] - a[1], 0]); return corners([p[0], p[1], -330], [0, 0, 1], cross(way, [0, 0, 1]), r, r); };
    stone.loft(arch.map((p, i) => ringAt(p, i, 52)), { limit: 2, lengths: Array(7).fill(1.6) }); for (let k = 0; k < 11; k++) { const x = -470 + k * 94 + 30 * U.hash(k, 1), z = -430 + 60 * U.hash(k, 2) + Math.abs(x) * 0.35, r = 46 + 40 * U.hash(k, 3); if (Math.abs(x) < 330 && k % 2) continue; stone.loft([-30, 8, 40, 62].map((y, i) => corners([x, y * (0.6 + U.hash(k, 4)), z], [1, 0, 0], [0, 0, 1], r * [1.1, 1, 0.7, 0.1][i], r * [1, 0.9, 0.6, 0.1][i])), { limit: 3, lengths: [0.7, 0.7], flip: true }); }
    stone.sync(); put(stone.g, pass('stone')); const dots = Glow.sprites(600), lines = Glow.lines(200, W, VIEW); scene.add(dots, lines);
    return (stage = { view, scene, camera, clock, texture, skin, bone, passes, bones, wire, dots, lines });
  }
  const BLENDS = { none: 0, blend: 1, add: 2, filter: 3 };
  function dress(S, s) {
    const { clock } = S; let first = true;
    s.passes.forEach((mesh, k) => {
      const on = S.on[k] && S.upto > k, q = stageOf(S, k), u = mesh.material.uniforms, m = mesh.material; mesh.visible = on; const mode = q.blend;
      u.uMap.value = s.texture(q.map); u.uSwell.value = DEFORM[S.deform][0]; u.uSpeed.value = S.deform > 1 ? 1 : 0.5; u.uEnv.value = q.env ? 1 : 0; u.uScale.value = q.scale; u.uScroll.value.set(...q.scroll); u.uTurb.value.set(...q.turb); u.uBlend.value = BLENDS[mode]; u.uLit.value = q.rgb === 'lit' ? 1 : 0; u.uInner.value = first ? 1 : 0; u.uPower.value = k === 0 ? 1.7 : k === 2 ? 0.8 : 1;
      const v = q.rgb === 'wave' ? Math.max(0, q.base + q.high * wave(q.kind, clock * q.speed)) : 1; u.uTint.value.set(v, v, v); m.blending = [0, 1, 2, 4][BLENDS[mode]]; m.transparent = BLENDS[mode] > 0; m.depthWrite = first; if (on) first = false;
    });
    s.bones.material.uniforms.uSwell.value = 0;
  }
  const settings = (S, P) => ({ limit: P.limit, detail: S.mine || S.detail == null ? P.detail : S.detail, shared: S.mine || S.shared == null ? P.shared : S.shared, wire: P.wire || (!S.mine && S.wire) || S.held != null });

  function render(ctx, S, P) {
    const s = build(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { camera, dots, lines } = s, t = S.t, o = settings(S, P), far = P.far; camera.position.set(Math.sin(t * 0.17) * 24, 168 + (far - 1) * 60 + Math.sin(t * 0.23) * 6, 660 * far); camera.lookAt(-14, 158, -40); camera.updateMatrixWorld(); s.clock.value = t; S.eyeOn = add([S.gaze[0] * 420, 150 - S.gaze[1] * 260, 640], [0, 0, 0]);
    shape(S, s.skin, s.bone, { limit: o.limit, detail: o.detail, shared: o.shared, eye: camera.position.toArray() }); s.skin.sync(); s.bone.sync(); dress(S, s); s.wire.visible = o.wire;
    dots.begin(); lines.begin(); const { base, side } = S.head, [fwd, up] = S.lift, spot = (z, y, x) => add(add(add(base, fwd, z), up, y), side, x), shut = S.blink > 0 ? 0.15 : 1;
    for (const m of [-1, 1]) { const e = spot(84, 34, 38 * m), out = add(add(e, fwd, 9), side, m * 3); dots.put(...e, 14, [1.5, 1.15, 0.2], 1, DOT.disc, { solid: 1, tall: shut }); dots.put(...add(out, sub(camera.position.toArray(), out), 0.02), 10, [0.02, 0.01, 0.02], shut < 1 ? 0 : 1, DOT.disc, { solid: 1, turn: Math.PI / 2, tall: 0.3 }); dots.put(...add(out, fwd, 6), 44, [1, 0.62, 0.1], 0.35 * shut); }
    for (let k = 0; k < 60; k++) { const v = (t * (0.1 + 0.1 * U.hash(k, 2)) + U.hash(k, 1)) % 1; dots.put((U.hash(k, 4) - 0.5) * 900 + Math.sin(v * 7 + k) * 30, v * 420, -330 + U.hash(k, 5) * 520, 2.6 * (1 - v) + 0.8, [2.4, 0.8, 0.16], (1 - v) * 0.8); }
    for (const [x, z] of [[-250, -70], [-22, -190]]) dots.put(x, 14, z, 130, [1.4, 0.42, 0.06], 0.4);
    for (const p of S.breath) { const a = p.life / p.max; dots.put(...p.p, 16 + 80 * (1 - a), a > 0.7 ? [1.1, 0.5, 0.1] : [0.9, 0.17, 0.02], a * 0.2, DOT.puff); }
    dots.end(); lines.end(); s.view.draw(ctx, s.scene, camera, [0, 0, W, VIEW], { glow: 0.42, expose: 1.1, time: t });
    // the points that can be pulled, and the net they belong to
    const q = [...S.points, base].map((p) => GL.toScreen(p, camera, 0, 0, W, VIEW)); if (o.wire) { ctx.strokeStyle = C.yellow; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5; ctx.beginPath(); q.forEach((p, k) => p && (k ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1; }
    S.spots = HANDLES.map((k) => q[k]); HANDLES.forEach((k, i) => { const p = q[k]; if (!p) return; const hot = S.held === i || S.hover === i, r = hot ? 13 : 10; U.circle(ctx, ...p, r, hot ? C.yellow : C.bg + 'c8'); ctx.lineWidth = 2.4; U.circle(ctx, ...p, r, null, C.yellow); ctx.lineWidth = 1; if (!hot) U.circle(ctx, ...p, 3.4, C.yellow); });
    S.face = GL.toScreen(spot(80, 0, 0), camera, 0, 0, W, VIEW);
  }

  // ---------------------------------------------------------------- the script as cards
  const CARD = { y: VIEW + 34, w: 204, h: 158, row: 32, top: 28 }, cardX = (k) => 8 + k * (CARD.w + 6);
  function hitCard(m) { if (m.y < VIEW) return null; if (m.y < CARD.y) return { deform: true }; const k = Math.floor((m.x - 5) / (CARD.w + 6)); if (k < 0 || k > 2) return null; const row = Math.floor((m.y - CARD.y - CARD.top) / CARD.row); return row < 0 ? { k, power: true } : { k, row: Math.min(3, row) }; }
  function panel(ctx, S, I) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); const hot = S.mine && I?.mouse.inside ? hitCard(I.mouse) : null, fresh = (key) => clamp(1 - (S.t - (S.lit[key] ?? -9)) / 0.9, 0, 1);
    const row = (text, x, y, w, on, glow, over) => { if (glow > 0 || over) { ctx.fillStyle = over ? C.line : C.yellow; ctx.globalAlpha = over ? 0.6 : glow * 0.4; ctx.beginPath(); ctx.roundRect(x - 6, y - 20, w, CARD.row - 2, 5); ctx.fill(); ctx.globalAlpha = 1; } const cut = text.indexOf(' ') + 1, size = text.length > 26 && w < 300 ? 12.5 : 14; U.text(ctx, text.slice(0, cut), x, y, on ? C.info : C.mute, size); const wide = ctx.measureText(text.slice(0, cut)).width; U.text(ctx, text.slice(cut), x + wide, y, on ? C.ink : C.mute, size); };
    U.text(ctx, 'serpent {', 12, VIEW + 23, C.ink, 14.5); row(DEFORM[S.deform][1], 88, VIEW + 23, 300, true, fresh('deform'), hot?.deform);
    for (let k = 0; k < 3; k++) {
      const x = cardX(k), on = S.on[k] && S.upto > k; ctx.fillStyle = C.bg2; ctx.beginPath(); ctx.roundRect(x, CARD.y, CARD.w, CARD.h, 9); ctx.fill(); ctx.strokeStyle = on ? C.yellow : C.line; ctx.lineWidth = on ? 1.6 : 1; ctx.stroke(); ctx.lineWidth = 1;
      const q = stageOf(S, k); ctx.save(); ctx.beginPath(); ctx.roundRect(x + CARD.w - 46, CARD.y + 5, 40, 22, 4); ctx.clip(); ctx.globalAlpha = on ? 1 : 0.35; ctx.fillStyle = '#000'; ctx.fillRect(x + CARD.w - 46, CARD.y + 5, 40, 22); ctx.drawImage(paint(q.map), 0, 0, SIZE, SIZE * 0.55, x + CARD.w - 46, CARD.y + 5, 40, 22); ctx.restore();
      ctx.strokeStyle = on ? C.good : C.mute; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x + 10, CARD.y + 8, 15, 15, 4); ctx.stroke(); if (on) { ctx.beginPath(); ctx.moveTo(x + 13, CARD.y + 15.5); ctx.lineTo(x + 16.5, CARD.y + 19); ctx.lineTo(x + 22, CARD.y + 12); ctx.stroke(); } ctx.lineWidth = 1; U.text(ctx, `Pass ${k + 1}`, x + 33, CARD.y + 21, on ? C.ink : C.mute, 15);
      SCRIPT[k].forEach((line, i) => row(line[S.pick[k][i]].text, x + 11, CARD.y + CARD.top + 20 + i * CARD.row, CARD.w - 10, on, fresh(`${k}${i}`), hot?.k === k && hot.row === i));
    }
  }
  function tap(S, what) { if (!what) return; if (what.deform) { S.deform = (S.deform + 1) % 3; S.lit.deform = S.t; } else if (what.power) { S.on[what.k] = !S.on[what.k]; } else { const { k, row } = what; S.pick[k][row] = (S.pick[k][row] + 1) % SCRIPT[k][row].length; S.lit[`${k}${row}`] = S.t; if (!S.on[k]) S.on[k] = true; } }
  const roar = (S) => { if (S.roaring <= 0) S.roaring = 1.7; };

  const ACTS = [[0, 'upto', 1], [2.4, 'upto', 2], [4.8, 'upto', 3], [7, 'roar'], [9.2, 'tap', 0, 0], [11, 'tap', 1, 0], [12.8, 'tap', 0, 0], [14.2, 'tap', 0, 0], [14.6, 'tap', 1, 0], [15, 'tap', 1, 0], [16, 'bend', 1], [19.6, 'bend', 0], [20.6, 'loose'], [24.6, 'tight'], [28, 'calm'], [29, 'roar'], [31.5, 'end']];
  function begin(S) { S.points = HOME.map((p) => [...p]); S.on = [true, true, true]; S.pick = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; S.deform = 1; S.upto = S.mine ? 3 : 1; S.act = 0; S.clock2 = 0; S.wire = false; S.shared = S.detail = null; S.bend = 0; S.say = null; }
  function direct(S, dt) {
    S.clock2 += dt; while (ACTS[S.act][0] <= S.clock2) { const [, what, a, b] = ACTS[S.act++]; if (what === 'upto') S.upto = a; else if (what === 'roar') roar(S); else if (what === 'tap') tap(S, { k: a, row: b }); else if (what === 'bend') { S.wire = true; S.bend = a; S.say = 'bend'; } else if (what === 'loose') { S.shared = false; S.detail = 36; S.wire = false; S.say = 'loose'; } else if (what === 'tight') { S.shared = true; S.wire = true; S.say = 'tight'; } else if (what === 'calm') { S.wire = false; S.shared = S.detail = null; S.say = null; } else { begin(S); break; } }
    const goal = S.bend ? [[-300, 200, -60], [-60, 250, -130], [150, 330, -60]] : HANDLES.map((k) => HOME[k]); HANDLES.forEach((k, i) => { S.points[k] = S.points[k].map((v, c) => v + (goal[i][c] - v) * (1 - Math.exp(-2.2 * dt))); });
  }

  define('quake3-shaders-patches', {
    h: H, fidelity: 'live-gpu',
    modelNote: 'The lines use the words of real Quake III shader scripts, and each pass here is one more draw of the same triangles, blended over the last. In 1999 the processor moved the points and the texture places; here your graphics card does. The patches are split where the curve is too far from a straight line, as in the released source, but every time the serpent moves and not once at load. The fire inside a crack was added so that you can see it.',
    play: { controls: 'tap a line, pull a ring', tap: 'Tap' },
    hint: 'Three passes make this skin. Tap any line to give it the next value, and tap the name of a pass to leave it out. Pull the round marks to bend the neck: they move the points of its patches, and the triangles follow. Tap the head and it roars. Below, a larger gap makes fewer triangles, and less detail far away drops rows that the camera would hardly notice. Then stop the neighbors from sharing their detail, and look for fire in the seams. Keys: 1 to 3 switch the passes, space makes it roar.',
    params: [{ k: 'limit', label: 'Largest gap to the curve', min: 1, max: 24, step: 1, v: 4, unit: ' units' }, { k: 'detail', label: 'Detail kept far away', min: 20, max: 250, step: 5, v: 250 }, { k: 'far', label: 'Camera distance', min: 1, max: 3, step: 0.1, v: 1, unit: '×' }, { k: 'shared', label: 'Neighbors share their detail', type: 'bool', v: true }, { k: 'wire', label: 'Show the triangles', type: 'bool', v: false }],
    init() { const S = { t: 0, gaze: [0.1, 0], eyeOn: [40, 150, 640], roar: 0, roaring: 0, blink: 0, breath: [], lit: {}, mine: false, held: null, hover: -1, head: null, spots: [], clock: 0 }; begin(S); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.clock = S.t; const m = I.mouse; if (S.mine === I.auto) { S.mine = !I.auto; begin(S); S.held = null; }
      const over = m.inside && m.y < VIEW; S.hover = -1; if (over) { let best = 28; S.spots.forEach((p, i) => { if (!p) return; const d = Math.hypot(p[0] - m.x, p[1] - m.y); if (d < best) { best = d; S.hover = i; } }); }
      if (S.mine) {
        I.pinned = true; if (m.clicked) { if (!over) tap(S, hitCard(m)); else if (S.hover >= 0) S.held = S.hover; else if (S.face && Math.hypot(S.face[0] - m.x, S.face[1] - m.y) < 80) roar(S); } if (!m.down) S.held = null;
        if (S.held != null && stage) { const k = HANDLES[S.held], p = S.points[k], q = new T.Vector3(...p).project(stage.camera), v = new T.Vector3(m.x / W * 2 - 1, 1 - m.y / VIEW * 2, q.z).unproject(stage.camera); S.points[k] = [clamp(v.x, -330, 330), clamp(v.y, 60, 400), clamp(v.z, -220, 60)]; }
        for (let k = 0; k < 3; k++) if (I.pressed.has(`Digit${k + 1}`)) tap(S, { k, power: true }); if (I.pressed.has('Space')) roar(S);
      } else direct(S, dt);
      const goal = over && S.mine ? [m.x / W * 2 - 1, m.y / VIEW * 2 - 1] : [Math.sin(S.t * 0.5) * 0.5 + 0.1, Math.sin(S.t * 0.37) * 0.3]; S.gaze = S.gaze.map((v, k) => v + (goal[k] - v) * (1 - Math.exp(-4 * dt)));
      S.roaring = Math.max(0, S.roaring - dt); S.roar += ((S.roaring > 0.25 ? 1 : 0) - S.roar) * (1 - Math.exp(-9 * dt)); S.blink = S.t % 4.3 < 0.13 ? 1 : 0;
      if (S.roaring > 0.3 && S.roaring < 1.45 && S.head && S.jl) for (S.puff = (S.puff || 0) + dt * 90; S.puff >= 1; S.puff--) { const way = unit(add(S.head.look, S.jl, 0.6)), v = 420 + Math.random() * 260; S.breath.push({ p: add(add(S.head.base, way, 80), S.head.top, -14), v: way.map((q) => q * v + (Math.random() - 0.5) * 170), life: 0.75, max: 0.75 }); }
      for (const p of S.breath) { p.life -= dt; p.v[1] += 130 * dt; p.p = add(p.p, p.v, dt); } S.breath = S.breath.filter((p) => p.life > 0);
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S, P); panel(ctx, S, I); const n = [0, 1, 2].filter((k) => S.on[k] && S.upto > k).length, o = settings(S, P), skin = stage?.skin, tris = skin ? Math.round(skin.t / 3) : 0;
      pill(ctx, 12, 12, `${n} ${n === 1 ? 'pass' : 'passes'} over ${tris.toLocaleString('en-US')} triangles`, { size: 16, color: C.yellow }); if (o.wire) pill(ctx, 12, 46, `${skin?.patches ?? 0} patches of 9 points`, { size: 16, color: C.info }); if (!o.shared) pill(ctx, W - 12, 12, 'Seams open', { size: 16, color: C.bad, align: 'right' });
      U.captions = [{ color: C.ink, caption: !o.shared ? 'Each patch now picks its own rows for its own distance. Where two neighbors keep different ones, their edges part and the fire shows through.' : S.say === 'tight' ? 'With one distance and one list of gaps for all, neighbors drop the same rows, and the seams close.' : o.wire ? 'Each patch is nine points. The game adds rows of triangles until no piece is further from the curve than the limit.' : n === 1 && !S.mine ? 'Pass 1 is a picture of fire that scrolls. Nothing else is drawn yet.' : n === 2 && !S.mine ? 'Pass 2 lays scales over it. Their picture has gaps, and the fire of pass 1 shows through.' : n === 0 ? 'No pass, no picture. The triangles are still there.' : 'Every pass draws the whole serpent again. The skin is a text file, so a new look needs no programmer.' }];
    },
  });
})();
