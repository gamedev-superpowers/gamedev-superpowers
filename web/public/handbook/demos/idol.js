// needs: glow
// Quake II's lightmaps: a hall with an iron idol that eats flares. Every wall has a small map of light in a shared texture.
// The processor rebuilds the maps that change and sends those rectangles to the card, and the card multiplies wall and light.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { pill, DOT } = Glow;
  const W = U.W, VIEW = 404, PANEL = 148, H = VIEW + PANEL;
  const LUX = 16, SPAN = 240, PAGE = 128, PAGES = 5, SCRATCH = 0, SPARE = 4;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // ---------------------------------------------------------------- the hall, in units of one texel
  const ROOM = { lo: [-320, 0, -736], hi: [320, 352, 96] };
  const boxes = [], surfaces = [];
  const AXES = { x: [0, -1], X: [0, 1], y: [1, -1], Y: [1, 1], z: [2, -1], Z: [2, 1] };
  function face(lo, hi, axis, sign, wall, extra) {
    const u = axis === 0 ? 2 : 0, v = axis === 1 ? 2 : 1, at = sign > 0 ? hi[axis] : lo[axis], n = [0, 0, 0]; n[axis] = extra?.inward ? -sign : sign;
    const parts = (k) => { const long = hi[k] - lo[k], count = Math.ceil(long / SPAN), step = Math.ceil(long / count / LUX) * LUX, out = []; for (let p = lo[k]; p < hi[k]; p += step) out.push([p, Math.min(step, hi[k] - p)]); return out; };
    for (const [pu, w] of parts(u)) for (const [pv, h] of parts(v)) { const o = [0, 0, 0]; o[axis] = at; o[u] = pu; o[v] = pv; surfaces.push({ id: surfaces.length, o, u, v, w, h, n, axis, sm: Math.ceil(w / LUX) + 1, tm: Math.ceil(h / LUX) + 1, wall, lamp: extra?.lamp ?? -1, layers: new Map() }); }
  }
  function box(lo, hi, wall, sides = 'xXyYzZ', { top, lamp, face: only } = {}) {
    boxes.push({ lo, hi });
    for (const s of sides) { const [axis, sign] = AXES[s]; face(lo, hi, axis, sign, s === 'Y' && top ? top : only && only[s] ? only[s] : wall, { lamp: only && !only[s] ? -1 : lamp }); }
  }
  const LAMPS = []; // style 0 never changes, 1 flickers, the rest have a switch
  const lampOn = (at, n, tint, power, { style, name, size, wide = 1 }) => LAMPS.push({ at, n, tint, power, style, name, size, wide });
  (() => {
    const { lo, hi } = ROOM;
    face(lo, hi, 1, -1, 'floor', { inward: true }); face(lo, hi, 1, 1, 'panel', { inward: true });
    for (const s of [-1, 1]) face(lo, hi, 0, s, 'stone', { inward: true }); for (const s of [-1, 1]) face(lo, hi, 2, s, 'stone', { inward: true });
    // aisles, columns and the beams over them
    for (const x of [-1, 1]) {
      const pair = (a, b) => (x < 0 ? [-b, -a] : [a, b]), inner = x < 0 ? 'X' : 'x';
      const [a0, a1] = pair(224, 320); box([a0, 0, -544], [a1, 32, 96], 'trim', `${inner}Yz`, { top: 'plate' });
      for (const z of [-128, -352]) {
        const [c0, c1] = pair(160, 208); box([c0, 24, z - 48], [c1, 288, z], 'column', 'xXzZ'); const [b0, b1] = pair(148, 220); box([b0, 0, z - 60], [b1, 24, z + 12], 'trim', 'xXYzZ'); box([b0, 288, z - 60], [b1, 320, z + 12], 'trim', 'xXyzZ');
      }
      const [r0, r1] = pair(172, 196); box([r0, 320, -544], [r1, 352, 96], 'panel', 'xXy'); const [p0, p1] = pair(288, 312); box([p0, 232, -544], [p1, 256, 96], 'pipe', `${inner}yY`);
    }
    for (const z of [-152, -376]) box([-172, 320, z - 16], [172, 344, z + 16], 'panel', 'yzZ');
    // crates
    box([-140, 0, -300], [-76, 64, -236], 'crate', 'xXYzZ'); box([-132, 64, -292], [-84, 112, -244], 'crate', 'xXYzZ'); box([84, 0, -470], [148, 64, -406], 'crate', 'xXYzZ');
    // the idol
    box([-240, 0, -736], [240, 24, -528], 'trim', 'xXYZ', { top: 'plate' }); box([-192, 24, -736], [192, 48, -560], 'trim', 'xXYZ', { top: 'plate' });
    box([-136, 48, -720], [136, 112, -576], 'iron', 'xXYZ'); for (const x of [-1, 1]) { const [a, b] = x < 0 ? [-160, -88] : [88, 160]; box([a, 112, -720], [b, 192, -592], 'iron', 'xXyZ'); }
    box([-160, 192, -720], [160, 320, -592], 'iron', 'xXyYZ'); box([-88, 112, -736], [88, 192, -704], 'ember', 'Z', { lamp: 1 });
    for (const x of [-1, 1]) {
      const pair = (a, b) => (x < 0 ? [-b, -a] : [a, b]); const [e0, e1] = pair(40, 104); box([e0, 216, -592], [e1, 264, -580], 'iron', 'xXyYZ', { lamp: x < 0 ? 8 : 9, face: { Z: 'eye' } });
      const [w0, w1] = pair(24, 120); box([w0, 268, -592], [w1, 292, -556], 'brass', 'xXyYZ'); const [h0, h1] = pair(160, 208); box([h0, 208, -688], [h1, 272, -624], 'brass', 'xXyYzZ'); box([h0 + 8, 272, -680], [h1 - 8, 344, -632], 'iron', 'xXzZ');
    }
    box([-20, 180, -592], [20, 256, -564], 'brass', 'xXyYZ'); for (let k = 0; k < 5; k++) box([-80 + k * 34, 112, -592], [-56 + k * 34, 134 - (k % 2) * 6, -576], 'tooth', 'xXYzZ'); for (let k = 0; k < 4; k++) box([-63 + k * 34, 172, -608], [-39 + k * 34, 192, -594], 'tooth', 'xXyzZ');
    // light
    for (const z of [-40, -264]) { box([-72, 344, z - 48], [72, 352, z + 48], 'sky', 'y', { lamp: 0 }); for (const x of [-44, 44]) for (const d of [-24, 24]) lampOn([x, 342, z + d], [0, -1, 0], [96, 128, 210], 5200, { style: 0 }); }
    for (const x of [-60, 60]) lampOn([x, 338, -430], [0, -0.55, -0.83], [255, 196, 140], 8000, { style: 0 });
    lampOn([0, 150, -698], [0, 0, 1], [255, 120, 34], 30000, { style: 1, wide: 0.6 });
    const SIDE = [['#36d6e8', -1, -240, 2], ['#ff4fa0', 1, -240, 3], ['#36d6e8', -1, -464, 4], ['#ffb03a', 1, -464, 5], ['#7f7bff', -1, -30, 6], ['#ffb03a', 1, -30, 7]];
    for (const [tint, x, z, style] of SIDE) { const [a, b] = x < 0 ? [-320, -308] : [308, 320], rgb = [1, 3, 5].map((k) => parseInt(tint.slice(k, k + 2), 16)); box([a, 116, z - 32], [b, 180, z + 32], 'trim', `${x < 0 ? 'X' : 'x'}yYzZ`, { lamp: style, face: { [x < 0 ? 'X' : 'x']: 'tube' } }); lampOn([x * 296, 148, z], [-x, 0, 0], rgb, 17000, { style, name: 'lamp', size: 40 }); }
    for (const x of [-1, 1]) lampOn([x * 72, 240, -568], [0, 0, 1], [150, 255, 120], 11000, { style: x < 0 ? 8 : 9, name: 'eye', size: 40, wide: 0.7 });
  })();
  const MOUTH = { x: 84, y0: 112, y1: 192, z: -600 };

  // ---------------------------------------------------------------- light at load: one map per surface and lamp switch
  const spot = (q, s, t, lift = 1) => { const p = [...q.o]; p[q.axis] += q.n[q.axis] * lift; p[q.u] += clamp(s * LUX, 1, q.w - 1); p[q.v] += clamp(t * LUX, 1, q.h - 1); return p; };
  function blocked(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    for (const { lo, hi } of boxes) {
      let t0 = 0.001, t1 = 0.999;
      for (let k = 0; k < 3 && t0 < t1; k++) { if (Math.abs(d[k]) < 1e-6) { if (a[k] <= lo[k] || a[k] >= hi[k]) t0 = 2; continue; } let u = (lo[k] - a[k]) / d[k], v = (hi[k] - a[k]) / d[k]; if (u > v) [u, v] = [v, u]; if (u > t0) t0 = u; if (v < t1) t1 = v; }
      if (t0 < t1) return true;
    }
    return false;
  }
  const MEAN = {}; // the mean color of each wall texture, for the light that walls throw on
  function* bake() {
    for (const q of surfaces) { q.buried = new Uint8Array(q.sm * q.tm); for (let t = 0; t < q.tm; t++) for (let s = 0; s < q.sm; s++) { const p = spot(q, s, t); if (boxes.some(({ lo, hi }) => p.every((v, k) => v > lo[k] && v < hi[k]))) q.buried[t * q.sm + s] = 1; } } yield;
    const layer = (q, style) => { let l = q.layers.get(style); if (!l) q.layers.set(style, (l = new Float32Array(q.sm * q.tm * 3))); return l; };
    for (const l of LAMPS) for (const q of surfaces) {
      const mid = spot(q, (q.sm - 1) / 2, (q.tm - 1) / 2), far = Math.hypot(...mid.map((v, k) => v - l.at[k])) - Math.hypot(q.w, q.h) / 2; if (l.power / Math.max(far, 40) ** 2 * 255 < 3 || (l.at[q.axis] - q.o[q.axis]) * q.n[q.axis] <= 0) continue;
      let out = null;
      for (let t = 0; t < q.tm; t++) for (let s = 0; s < q.sm; s++) {
        const i = t * q.sm + s; if (q.buried[i]) continue; const p = spot(q, s, t), d = l.at.map((v, k) => v - p[k]), r = Math.hypot(...d), cos = dot(d, q.n) / r, out2 = -dot(d, l.n) / r; if (cos <= 0 || out2 <= -0.3) continue;
        let open = 0; for (let k = 0; k < 3; k++) { const j = l.at.map((v, a) => v + (U.hash(i * 3 + k, q.id, a) - 0.5) * (l.n[a] ? 2 : 34)); if (!blocked(p, j)) open++; } if (!open) continue;
        const v = l.power / (r * r + 1600) * (0.25 + 0.75 * cos) * lerp(1, clamp(out2 + 0.3, 0, 1), l.wide) * open / 3; out ||= layer(q, l.style); for (let c = 0; c < 3; c++) out[i * 3 + c] += l.tint[c] * v;
      }
      if (q.id % 12 === 0) yield;
    }
    // One bounce: each surface throws its mean light on, and catches it at its corners.
    const throwers = []; for (const q of surfaces) for (const [style, map] of q.layers) { const sum = [0, 0, 0]; map.forEach((v, k) => { sum[k % 3] += v; }); const tint = sum.map((v, c) => v / (q.sm * q.tm) * MEAN[q.wall][c]); if (Math.max(...tint) > 1.5) throwers.push({ q, style, tint, at: spot(q, (q.sm - 1) / 2, (q.tm - 1) / 2, 3), size: q.w * q.h }); }
    for (const q of surfaces) {
      const corners = [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]].map(([a, b]) => spot(q, a * (q.sm - 1), b * (q.tm - 1), 2)), got = new Map();
      for (const b of throwers) { if (b.q === q || (b.at[q.axis] - q.o[q.axis]) * q.n[q.axis] <= 0) continue; corners.forEach((p, k) => { const d = b.at.map((v, a) => v - p[a]), r2 = dot(d, d), r = Math.sqrt(r2), cos = dot(d, q.n) / r, out = -dot(d, b.q.n) / r; if (cos <= 0 || out <= 0) return; const v = b.size * cos * out / (Math.PI * r2 + b.size); if (v * Math.max(...b.tint) < 0.12 || blocked(p, b.at)) return; let g = got.get(b.style); if (!g) got.set(b.style, (g = new Float32Array(12))); for (let c = 0; c < 3; c++) g[k * 3 + c] += b.tint[c] * v * 1.9; }); }
      for (const [style, g] of got) { const map = layer(q, style); for (let t = 0; t < q.tm; t++) for (let s = 0; s < q.sm; s++) { const a = s / (q.sm - 1), b = t / (q.tm - 1); for (let c = 0; c < 3; c++) map[(t * q.sm + s) * 3 + c] += lerp(lerp(g[c], g[3 + c], a), lerp(g[6 + c], g[9 + c], a), b); } }
      if (q.id % 3 === 0) yield;
    }
    for (const q of surfaces) {
      // samples under a crate take the light of their neighbors, and a surface keeps its four strongest layers
      for (const map of q.layers.values()) for (let t = 0; t < q.tm; t++) for (let s = 0; s < q.sm; s++) { if (!q.buried[t * q.sm + s]) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = s + a, y = t + b; if (x >= 0 && y >= 0 && x < q.sm && y < q.tm && !q.buried[y * q.sm + x]) { for (let c = 0; c < 3; c++) map[(t * q.sm + s) * 3 + c] = map[(y * q.sm + x) * 3 + c] * 0.7; break; } } }
      const strong = [...q.layers].map(([style, map]) => [style, map, map.reduce((m, v) => Math.max(m, v), 0)]).filter(([style, , top]) => style === 0 || top > (style === 1 ? 9 : 3)).sort((a, b) => (a[0] === 0 ? -1 : b[0] === 0 ? 1 : b[2] - a[2])).slice(0, 4); q.layers = new Map(strong.map(([style, map]) => [style, map]));
    }
  }

  // Finds room in a page the way Quake II does: the lowest place along the skyline that is wide enough.
  class Page {
    line = new Uint8Array(PAGE);
    find(w, h) { let best = PAGE, at = -1; for (let i = 0; i <= PAGE - w; i++) { let top = 0, j = 0; for (; j < w; j++) { if (this.line[i + j] >= best) break; top = Math.max(top, this.line[i + j]); } if (j === w) { at = i; best = top; } } if (at < 0 || best + h > PAGE) return null; for (let i = 0; i < w; i++) this.line[at + i] = best + h; return [at, best]; }
  }
  (() => { let page = 1, room = new Page(); for (const q of surfaces) { let at = room.find(q.sm, q.tm); if (!at) { page++; room = new Page(); at = room.find(q.sm, q.tm); } q.home = [page, ...at]; } surfaces.pages = page; })();

  // ---------------------------------------------------------------- the walls, painted dot by dot
  const TILE = 64, LOCAL = new Set(['crate', 'eye', 'tube', 'ember', 'tooth', 'sky']);
  const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
  const ramp = (list, t) => { const k = clamp(t, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)); return list[i].map((v, c) => lerp(v, list[i + 1][c], k - i)); };
  const RAMPS = Object.fromEntries(Object.entries({ rock: ['#3a3440', '#6e6472', '#a2968f', '#d6c8b0'], steel: ['#2c3440', '#566476', '#8b9cab', '#ccd8de'], rust: ['#3a2220', '#7c4630', '#b8784a', '#e8b478'], brass: ['#4a3018', '#9a6a28', '#d8a648', '#ffe89c'], wood: ['#3c2618', '#7a4e2c', '#b07c48', '#e0b47c'], bone: ['#8a7c64', '#cdbf9c', '#fff4d8'], teal: ['#1c3a40', '#3a7078', '#74b0ae'] }).map(([k, v]) => [k, v.map(rgb)]));
  const grain = (x, y, s) => (U.hash(x, y, s) - 0.5) * 0.12 + (U.vnoise(x * 0.17, y * 0.17, s) - 0.5) * 0.24;
  const plateAt = (x, y, w, h) => { const a = x % w, b = y % h, edge = Math.min(a, b, w - 1 - a, h - 1 - b), bolt = Math.min(Math.hypot(Math.min(a, w - 1 - a) - 4, Math.min(b, h - 1 - b) - 4)); return edge === 0 ? 0.08 : (a === 1 || b === h - 2) ? 0.72 : (a === w - 2 || b === 1) ? 0.28 : bolt < 1.2 ? 0.85 : bolt < 2.3 ? 0.2 : 0.5; };
  const PAINT = {
    stone: (x, y) => { const row = Math.floor(y / 16), off = row % 2 ? 16 : 0, a = (x + off) % 32, b = y % 16, id = U.hash(Math.floor(((x + off) % 64) / 32), row, 5); return ramp(RAMPS.rock, (a === 0 || b === 0 ? 0.08 : a === 1 || b === 15 ? 0.72 : a === 31 || b === 1 ? 0.34 : 0.46 + id * 0.16) + grain(x, y, 1)); },
    floor: (x, y) => { const a = x % 32, b = y % 32, id = (Math.floor(x / 32) + Math.floor(y / 32)) % 2, cut = Math.abs(a - 15.5) + Math.abs(b - 15.5); return ramp(cut < 7 ? RAMPS.teal : id ? RAMPS.steel : RAMPS.rock, (a === 0 || b === 0 ? 0.05 : a === 1 || b === 31 ? 0.7 : Math.abs(cut - 8) < 1 ? 0.16 : 0.5) + grain(x, y, 2)); },
    panel: (x, y) => ramp(RAMPS.steel, plateAt(x, y, 32, 64) * 0.82 + grain(x, y, 3)),
    plate: (x, y) => { const k = ((x >> 2) + (y >> 2)) % 2, a = x % 4, b = y % 4; return ramp(RAMPS.steel, (k ? (a === b ? 0.8 : 0.42) : a === 3 - b ? 0.8 : 0.42) + grain(x, y, 4)); },
    trim: (x, y) => { const b = y % 16; return ramp(RAMPS.rust, (b === 0 ? 0.08 : b > 12 ? 0.85 : b === 12 ? 0.3 : x % 16 === 0 ? 0.2 : Math.hypot((x % 16) - 8, b - 6) < 2 ? 0.86 : 0.5) + grain(x, y, 6)); },
    column: (x, y) => { const a = x % 16; return ramp(RAMPS.rock, (y % 64 < 2 ? 0.1 : y % 64 < 6 ? 0.82 : 0.24 + 0.55 * Math.sin((a + 0.5) / 16 * Math.PI)) + grain(x, y, 7)); },
    pipe: (x, y) => ramp(x % 32 < 5 ? RAMPS.brass : RAMPS.teal, 0.24 + 0.6 * Math.sin(((y % 24) + 0.5) / 24 * Math.PI) + grain(x, y, 8)),
    crate: (x, y) => { const e = Math.min(x, y, 63 - x, 63 - y), d = Math.min(Math.abs(x - y), Math.abs(x + y - 63)); return e < 7 || d < 4 ? ramp(RAMPS.brass, (e === 0 || e === 6 || d === 3 ? 0.12 : 0.55) + grain(x, y, 9)) : ramp(RAMPS.wood, (x % 10 === 0 ? 0.1 : 0.5) + grain(x >> 2, y, 10)); },
    iron: (x, y) => ramp(RAMPS.rust, plateAt(x, y, 32, 32) * 0.9 + 0.04 + grain(x, y, 11)),
    brass: (x, y) => ramp(RAMPS.brass, (y % 8 === 0 ? 0.1 : y % 8 === 7 ? 0.9 : 0.55) + grain(x, y, 12)),
    tooth: (x, y) => ramp(RAMPS.bone, 0.35 + y / 90 - Math.abs(x - 30) / 90 + grain(x, y, 13)),
    ember: (x, y) => { const v = U.vnoise(x * 0.12, y * 0.16, 14) * 0.65 + U.vnoise(x * 0.3, y * 0.3, 15) * 0.35; return ramp([[90, 14, 4], [230, 70, 12], [255, 170, 40], [255, 240, 150]], v * 1.5 - 0.2); },
    eye: (x, y) => { const r = Math.hypot((x - 31.5) / 31, (y - 31.5) / 30), p = Math.hypot((x - 31.5) / 9, (y - 31.5) / 26); return p < 1 ? [16, 40, 14] : r > 1 ? [24, 34, 22] : ramp([[120, 255, 90], [210, 255, 130], [250, 255, 210]], 1.1 - r * 1.1); },
    tube: (x, y) => { const a = (y % 21) / 21, on = a > 0.24 && a < 0.8 && x > 4 && x < 59; return on ? ramp([[150, 150, 150], [255, 255, 255]], Math.sin((a - 0.24) / 0.56 * Math.PI) + 0.1) : [40, 40, 46]; },
    sky: (x, y) => (x % 32 < 3 || y % 32 < 3 ? [28, 34, 50] : ramp([[90, 120, 190], [170, 200, 255]], 0.5 + grain(x, y, 16))),
  };
  const TUBE = { 2: '#36d6e8', 3: '#ff4fa0', 4: '#36d6e8', 5: '#ffb03a', 6: '#7f7bff', 7: '#ffb03a' };
  for (const q of surfaces) if (!MEAN[q.wall]) { const sum = [0, 0, 0]; for (let y = 0; y < TILE; y += 3) for (let x = 0; x < TILE; x += 3) PAINT[q.wall](x, y).forEach((v, c) => { sum[c] += v / 255 / 484; }); MEAN[q.wall] = sum; }

  // ---------------------------------------------------------------- the picture
  const WALL_VERT = `attribute vec2 lux, room; attribute float id, lamp; uniform sampler2D uPlace; uniform float uStyles[10]; uniform vec3 uTubes[10]; varying vec2 vUv2, vLight, vLux, vRoom; varying float vSent; varying vec4 vLamp;
    void main() { vec4 place = floor(texelFetch(uPlace, ivec2(int(id), 0), 0) * 255.0 + 0.5); vUv2 = uv; vLux = lux; vRoom = room; vSent = place.a / 255.0; vLight = vec2((place.g + lux.x + 0.5) / ${PAGE}.0, (place.b + lux.y + 0.5 + place.r * ${PAGE}.0) / ${PAGE * PAGES}.0);
      int k = int(lamp + 0.5); vLamp = lamp < -0.5 ? vec4(0.0) : vec4(uTubes[k] * uStyles[k], 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
  const WALL_FRAG = `uniform sampler2D uWall, uLight; uniform float uPass, uFrom, uTo, uWipe, uMark; varying vec2 vUv2, vLight, vLux, vRoom; varying float vSent; varying vec4 vLamp;
    void main() {
      float show = gl_FragCoord.x < uWipe ? uTo : uFrom; vec3 wall = texture2D(uWall, vUv2).rgb, glow = texture2D(uLight, vLight).rgb * 2.0;
      if (show > 0.5 && show < 1.5) glow = vec3(1.0); if (show > 1.5) wall = vec3(0.45);
      if (vLamp.a > 0.5) { wall = texture2D(uWall, vUv2).rgb; glow = 0.12 + vLamp.rgb * 1.5; if (show > 1.5) wall = vec3(0.5); }
      vec3 c = uPass < 0.5 ? wall * glow : uPass < 1.5 ? wall : glow; c = pow(c, vec3(2.2));
      vec2 e = min(vLux, vRoom - vLux) / max(fwidth(vLux), vec2(1e-4)); float edge = (1.0 - smoothstep(0.7, 1.9, min(e.x, e.y))) * vSent * uMark;
      if (uPass < 1.5) c += vec3(0.25, 1.0, 0.85) * edge * 0.38;
      gl_FragColor = vec4(c, 1.0);
    }`;

  // What the processor keeps: every page as bytes, and where each surface's map is right now.
  const atlas = new Uint8Array(PAGE * PAGE * PAGES * 4), place = new Uint8Array(1024 * 4);
  let stage;
  function build() {
    if (stage !== undefined) return stage;
    const view = Glow.view({ levels: 5 }); if (!view) return (stage = null);
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(47, W / VIEW, 4, 2400), bytes = (data, w, h, soft) => { const t = new T.DataTexture(data, w, h); t.minFilter = t.magFilter = soft ? T.LinearFilter : T.NearestFilter; t.needsUpdate = true; return t; };
    const lights = bytes(atlas, PAGE, PAGE * PAGES, true), where = bytes(place, 1024, 1);
    const shared = { uLight: { value: lights }, uPlace: { value: where }, uStyles: { value: new Float32Array(10) }, uTubes: { value: Array.from({ length: 10 }, (_, k) => new T.Vector3(...(TUBE[k] ? rgb(TUBE[k]).map((v) => v / 255) : [1, 1, 1]))) }, uFrom: { value: 0 }, uTo: { value: 0 }, uWipe: { value: 0 }, uMark: { value: 1 } };
    const once = [], twice = [];
    for (const name of new Set(surfaces.map((q) => q.wall))) {
      const g = new T.BufferGeometry(), data = { position: [], uv: [], lux: [], room: [], id: [], lamp: [] };
      for (const q of surfaces) if (q.wall === name) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = [...q.o]; p[q.u] += a * q.w; p[q.v] += b * q.h; data.position.push(...p); data.uv.push(...(LOCAL.has(name) ? (name === 'ember' ? [a * 2, b] : [a, b]) : [p[q.u] / TILE, p[q.v] / TILE])); data.lux.push(a * q.w / LUX, b * q.h / LUX); data.room.push(q.w / LUX, q.h / LUX); data.id.push(q.id); data.lamp.push(q.lamp); }
      for (const [key, list] of Object.entries(data)) g.setAttribute(key, new T.BufferAttribute(new Float32Array(list), { position: 3, id: 1, lamp: 1 }[key] || 2));
      const wall = GL.canvasTex(TILE, TILE, (c) => { const image = c.createImageData(TILE, TILE); for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) image.data.set([...PAINT[name](x, y).map((v) => clamp(v, 0, 255)), 255], ((TILE - 1 - y) * TILE + x) * 4); c.putImageData(image, 0, 0); }, { srgb: false });
      wall.wrapS = wall.wrapT = T.RepeatWrapping; wall.magFilter = T.NearestFilter; wall.anisotropy = 8;
      const add = (pass, list) => { const m = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: WALL_VERT, fragmentShader: WALL_FRAG, uniforms: { ...shared, uWall: { value: wall }, uPass: { value: pass } }, side: T.DoubleSide, ...(pass === 2 ? { blending: 4, premultipliedAlpha: true, transparent: true, depthWrite: false } : {}) })); if (pass === 2) m.renderOrder = 1; m.frustumCulled = false; scene.add(m); list.push(m); };
      add(0, once); add(1, twice); add(2, twice);
    }
    const dots = Glow.sprites(700); scene.add(dots);
    return (stage = { view, scene, camera, lights, where, shared, once, twice, dots });
  }
  // Sends one rectangle of a page to the card.
  function send(q, [page, x, y], pixels) {
    for (let t = 0; t < q.tm; t++) atlas.set(pixels.subarray(t * q.sm * 4, (t + 1) * q.sm * 4), ((page * PAGE + y + t) * PAGE + x) * 4);
    const { r } = stage.view, gl = r.getContext(), handle = r.properties.get(stage.lights).__webglTexture; if (!handle) { stage.lights.needsUpdate = true; return; }
    r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, handle); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, page * PAGE + y, q.sm, q.tm, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }

  // ---------------------------------------------------------------- the work that is left for the processor
  const sums = new Float32Array(18 * 18 * 3), pixels = new Uint8Array(18 * 18 * 4), CUT = 26;
  // The layers of a surface times their strength, plus every flare near its plane.
  function relight(q, styles, flares) {
    const n = q.sm * q.tm; sums.fill(0, 0, n * 3);
    for (const [style, map] of q.layers) { const k = styles[style]; if (k > 0) for (let i = 0; i < n * 3; i++) sums[i] += map[i] * k; }
    for (const f of flares) {
      const off = (f.p[q.axis] - q.o[q.axis]) * q.n[q.axis], left = f.power - Math.abs(off); if (off < -8 || left < CUT) continue; const a = f.p[q.u] - q.o[q.u], b = f.p[q.v] - q.o[q.v];
      for (let t = 0; t < q.tm; t++) { const dt = Math.abs(b - t * LUX); for (let s = 0; s < q.sm; s++) { const ds = Math.abs(a - s * LUX), d = ds > dt ? ds + dt / 2 : dt + ds / 2, v = left - CUT - d; if (v <= 0) continue; const i = (t * q.sm + s) * 3; sums[i] += v * f.tint[0]; sums[i + 1] += v * f.tint[1]; sums[i + 2] += v * f.tint[2]; } }
    }
    for (let i = 0; i < n; i++) { const r = sums[i * 3] + 7, g = sums[i * 3 + 1] + 7, b = sums[i * 3 + 2] + 10, top = Math.max(r, g, b), k = top > 255 ? 255 / top : 1; pixels[i * 4] = r * k; pixels[i * 4 + 1] = g * k; pixels[i * 4 + 2] = b * k; pixels[i * 4 + 3] = 255; }
    return pixels.subarray(0, n * 4);
  }
  const near = (q, f) => { const off = (f.p[q.axis] - q.o[q.axis]) * q.n[q.axis], left = f.power - CUT - Math.abs(off); if (off < -8 || left <= 0) return false; const a = f.p[q.u] - q.o[q.u], b = f.p[q.v] - q.o[q.v]; return a > -left && a < q.w + left && b > -left && b < q.h + left; };
  let baking = null, ready = false;
  function refresh(S) {
    const { styles, flares } = S, sent = { maps: 0, samples: 0, texels: 0, own: 0 }; let page = SCRATCH, room = new Page(); S.recent = [];
    atlas.fill(18, 0, PAGE * PAGE * 4);
    if (stage.told !== S.level) { stage.told = S.level; for (const q of surfaces) { q.known = new Map([...q.layers.keys()].map((s) => [s, s === 1 ? 1 : styles[s]])); send(q, q.home, relight(q, { ...styles, 1: 1 }, [])); } }
    for (const q of surfaces) {
      if ((EYE[q.axis] - q.o[q.axis]) * q.n[q.axis] <= 0) continue; // walls that face away are not drawn
      const lit = flares.filter((f) => near(q, f)); let turned = false, wavers = false; for (const [s, v] of q.known) if (styles[s] !== v) { if (s === 1) wavers = true; else turned = true; }
      place.set([...q.home, Math.max(0, 255 - (S.t - (q.sentAt ?? -9)) * 700)], q.id * 4); if (!lit.length && !turned && !wavers) continue;
      let to = q.home; const stay = S.stain ? lit.length > 0 || turned : turned && !lit.length && !wavers;
      if (stay) { for (const s of q.known.keys()) q.known.set(s, styles[s]); if (lit.length) S.stained = true; sent.own++; q.sentAt = S.t; }
      else { let spot2 = room.find(q.sm, q.tm); if (!spot2) { if (page === SPARE) continue; page = SPARE; room = new Page(); spot2 = room.find(q.sm, q.tm); } to = [page, ...spot2]; place.set([...to, lit.length ? 255 : 0], q.id * 4); }
      send(q, to, relight(q, styles, lit)); sent.maps++; sent.samples += q.sm * q.tm; sent.texels += q.w * q.h; S.recent.push([to, q, lit.length > 0]);
    }
    stage.where.needsUpdate = true; S.sent = sent;
  }

  // ---------------------------------------------------------------- flares, lamps and the idol
  const FALL = 420, SIZE = 7;
  const WAVER = 'mnpmkmoqlmnomjmpqmomlkmo', TINTS = [[1, 0.42, 0.12], [0.2, 0.85, 1], [1, 0.25, 0.7], [0.5, 1, 0.3], [0.62, 0.45, 1]], EYE = [0, 116, 74];
  function throwFlare(S, x, y) {
    if (!stage || S.flares.length > 11) return; const v = new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(stage.camera), o = stage.camera.position, d = [v.x - o.x, v.y - o.y, v.z - o.z], l = Math.hypot(...d), p = [o.x + (x / W - 0.5) * 30, o.y - 34, o.z - 90];
    let far = 900; for (let k = 0; k < 3; k++) { const wall = d[k] > 0 ? ROOM.hi[k] : ROOM.lo[k]; far = Math.min(far, (wall - o.getComponent(k)) / (d[k] / l)); } const aim = [0, 1, 2].map((k) => o.getComponent(k) + d[k] / l * far), way = aim.map((q, k) => q - p[k]), time = Math.max(0.16, Math.hypot(...way) / 820), speed = way.map((q) => q / time); speed[1] += 0.5 * FALL * time;
    S.flares.push({ p, v: speed, tint: TINTS[S.count++ % TINTS.length], power: 250, life: 3.4, spin: S.count });
  }
    function burst(S, p, tint, n, speed) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, b = Math.acos(2 * Math.random() - 1), v = speed * (0.3 + Math.random()); S.bits.push({ p: [...p], v: [Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v], tint, life: 0.3 + Math.random() * 0.5 }); } }
  function fly(S, dt) {
    for (const f of S.flares) {
      f.life -= dt; if (f.flash) { f.power = f.flash * clamp(f.life / 0.9, 0, 1); continue; }
      f.v[1] -= FALL * dt; const was = [...f.p]; f.p = f.p.map((v, k) => v + f.v[k] * dt);
      if (f.p[2] < MOUTH.z && Math.abs(f.p[0]) < MOUTH.x && f.p[1] > MOUTH.y0 && f.p[1] < MOUTH.y1) { f.life = 0.9; f.flash = 520; f.p[2] = -594; f.p[1] = 150; f.tint = [1, 0.62, 0.2]; S.gulp = 1; S.eaten++; burst(S, f.p, [2.4, 1.2, 0.3], 60, 340); continue; }
      let hit = 0; for (let k = 0; k < 3; k++) { if (f.p[k] < ROOM.lo[k] + SIZE) { f.p[k] = ROOM.lo[k] + SIZE; hit = Math.abs(f.v[k]); f.v[k] = hit * 0.66; } else if (f.p[k] > ROOM.hi[k] - SIZE) { f.p[k] = ROOM.hi[k] - SIZE; hit = Math.abs(f.v[k]); f.v[k] = -hit * 0.66; } }
      for (const { lo, hi } of boxes) { if (f.p.some((v, k) => v < lo[k] - SIZE || v > hi[k] + SIZE)) continue; let best = null; for (let k = 0; k < 3; k++) { const out = was[k] <= lo[k] - SIZE + 0.5 ? [lo[k] - SIZE, -1] : was[k] >= hi[k] + SIZE - 0.5 ? [hi[k] + SIZE, 1] : null; if (out && (!best || Math.abs(f.v[k]) > Math.abs(f.v[best.k]))) best = { k, at: out[0], way: out[1] }; } if (!best) { best = { k: 1, at: hi[1] + SIZE, way: 1 }; } hit = Math.abs(f.v[best.k]); f.p[best.k] = best.at; f.v[best.k] = best.way * hit * 0.66; }
      if (hit > 60) { f.v = f.v.map((v) => v * 0.94); burst(S, f.p, f.tint.map((v) => v * 1.6), 7, 90); } if (f.life <= 0) burst(S, f.p, f.tint.map((v) => v * 2), 26, 170);
    }
    S.flares = S.flares.filter((f) => f.life > 0);
    for (const b of S.bits) { b.life -= dt; b.v[1] -= 300 * dt; b.p = b.p.map((v, k) => v + b.v[k] * dt); if (b.p[1] < 3) { b.p[1] = 3; b.v[1] *= -0.4; } } S.bits = S.bits.filter((b) => b.life > 0).slice(-260);
  }
  const lampSpot = (l) => GL.toScreen(l.at, stage.camera, 0, 0, W, VIEW);
  const reload = (S) => { S.level++; levels = S.level; S.stained = false; };
  let levels = 0;

  function render(ctx, S, P) {
    const s = build(); if (!s) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, VIEW); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); return; }
    const { t } = S, { dots, camera } = s; camera.position.set(EYE[0] + S.lean * 34 + Math.sin(t * 0.23) * 10, EYE[1] + Math.sin(t * 0.31) * 4, EYE[2]); camera.lookAt(S.lean * -10, 146, -600); camera.updateMatrixWorld();
    refresh(S); const two = P.card.startsWith('One'); s.once.forEach((m) => { m.visible = !two; }); s.twice.forEach((m) => { m.visible = two; });
    const u = s.shared; S.styles.forEach((v, k) => { u.uStyles.value[k] = v; }); u.uFrom.value = S.from; u.uTo.value = S.to; u.uMark.value = P.mark ? 1 : 0;
    const d = Math.min(ctx.getTransform().a || 1, 2); u.uWipe.value = ease(S.wipe) * W * d * 1.02;
    dots.begin();
    for (const l of LAMPS) if (l.style > 1 && S.styles[l.style] > 0) { const c = l.tint.map((v) => (v / 255) ** 2.2 * 0.6); dots.put(l.at[0] + l.n[0] * 10, l.at[1], l.at[2] + l.n[2] * 16, 110, c, 0.5); }
    const fire = S.styles[1], hot = 0.6 + S.gulp; dots.put(0, 146, -594, 190, [0.9 * fire, 0.32 * fire, 0.05], 0.4 * hot);
    for (let k = 0; k < 22; k++) { const v = (t * (0.35 + 0.2 * U.hash(k, 2)) + U.hash(k, 1)) % 1; dots.put((U.hash(k, 4) - 0.5) * 150 + Math.sin(v * 5 + k) * 14, 120 + v * 190 * (0.4 + U.hash(k, 5)), -586 + v * 50, 2.4 * (1 - v) + 0.8, [2.6, 1, 0.2], (1 - v) * 0.9); }
    for (let k = 0; k < 40; k++) { const v = (t * 0.02 + U.hash(k, 7)) % 1; dots.put((U.hash(k, 8) - 0.5) * 560 + Math.sin(t * 0.4 + k) * 12, 330 * (1 - v), -700 * U.hash(k, 9) - 40, 1.1, [0.5, 0.6, 0.9], 0.3); }
    for (const f of S.flares) { if (f.flash) { dots.put(f.p[0], f.p[1], f.p[2] + 20, f.power * 0.9, f.tint, 0.7 * f.life); continue; } const c = f.tint, far = clamp((camera.position.z - f.p[2]) / 420, 0.12, 1), w = (1 + 0.15 * Math.sin(t * 40 + f.spin)) * far; dots.put(...f.p, 74 * w, c.map((v) => v * 0.9), 0.75 * far); dots.put(...f.p, 8 * Math.sqrt(far), c.map((v) => 1.4 + v * 1.6), 1, DOT.disc, { solid: 1 }); for (let k = 1; k < 7; k++) dots.put(f.p[0] - f.v[0] * k * 0.008, f.p[1] - f.v[1] * k * 0.008, f.p[2] - f.v[2] * k * 0.008, 8 - k, c.map((v) => v * 1.6), 0.6 - k * 0.08); }
    for (const b of S.bits) dots.put(...b.p, 2.6, b.tint, clamp(b.life * 3, 0, 1), DOT.square, { turn: b.life * 9 });
    dots.end(); s.view.draw(ctx, s.scene, camera, [0, 0, W, VIEW], { glow: 0.4, expose: 1.15, time: t });
    if (ready) for (const l of LAMPS) if (l.style > 1) { const q = lampSpot(l); if (!q || q[0] < 6 || q[0] > W - 6) continue; const on = S.styles[l.style] > 0, hot2 = S.hover === l.style, r = hot2 ? 12 : 9.5, [x, y] = [q[0], q[1] + (l.name === 'eye' ? 0 : 34)]; if (l.name === 'eye' && !hot2 && on) continue; U.circle(ctx, x, y, r, hot2 ? C.ink : C.bg + 'd0'); ctx.strokeStyle = hot2 ? C.bg : on ? C.yellow : C.mute; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(x, y, r * 0.48, -Math.PI / 2 + 0.7, Math.PI * 1.5 - 0.7); ctx.moveTo(x, y - r * 0.6); ctx.lineTo(x, y); ctx.stroke(); ctx.lineWidth = 1; }
  }

  // ---------------------------------------------------------------- the panel
  const SHOWS = ['Both', 'Wall', 'Light'], BUTTONS = [...SHOWS.map((name, k) => ({ key: `show${k}`, name, show: k, x: 372 + k * 88, y: VIEW + 8, w: 84, h: 40 })), { key: 'stain', x: 372, y: VIEW + 54, w: 260, h: 40 }, { key: 'load', name: 'Load the level again', x: 372, y: VIEW + 100, w: 260, h: 40 }];
  const inside = (m, b) => m.x >= b.x && m.x < b.x + b.w && m.y >= b.y && m.y < b.y + b.h;
  const sheet = document.createElement('canvas'); sheet.width = PAGE; sheet.height = PAGE * PAGES; let image = null;
  function panel(ctx, S, I) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); const c = sheet.getContext('2d'); image ||= c.createImageData?.(PAGE, PAGE * PAGES); if (image) { image.data.set(atlas); c.putImageData(image, 0, 0); }
    const size = 114, at = (page) => [8 + (page === SPARE ? 0 : page) * 120, VIEW + 8];
    for (const page of [0, 1, 2]) { const [x, y] = at(page); ctx.imageSmoothingEnabled = false; ctx.drawImage(sheet, 0, page * PAGE, PAGE, PAGE, x, y, size, size); ctx.imageSmoothingEnabled = true; ctx.strokeStyle = page ? C.line : C.teal; ctx.lineWidth = page ? 1 : 2; ctx.strokeRect(x, y, size, size); U.text(ctx, ['scratch', 'baked 1', 'baked 2'][page], x, y + size + 17, page ? C.mute : C.teal, 14); }
    ctx.lineWidth = 1.5; for (const [[page, x, y], q, lit] of S.recent) { if (page === SPARE) continue; const [px, py] = at(page), k = size / PAGE; if (!lit && page === 0) continue; ctx.strokeStyle = page ? C.yellow : C.teal; ctx.strokeRect(px + x * k + 0.5, py + y * k + 0.5, q.sm * k - 1, q.tm * k - 1); }
    for (const q of surfaces) { const age = S.t - (q.sentAt ?? -9); if (age > 0.7 || age < 0) continue; const [px, py] = at(q.home[0]), k = size / PAGE; ctx.globalAlpha = 1 - age / 0.7; ctx.strokeStyle = C.yellow; ctx.strokeRect(px + q.home[1] * k + 0.5, py + q.home[2] * k + 0.5, q.sm * k - 1, q.tm * k - 1); } ctx.globalAlpha = 1; ctx.lineWidth = 1;
    for (const b of BUTTONS) {
      const on = b.key === 'stain' ? S.stain : b.show != null ? S.to === b.show : false, dim = b.key === 'load' && !S.stained, hot = S.mine && I?.mouse.inside && inside(I.mouse, b), tone = b.key === 'stain' ? C.bad : C.yellow; ctx.fillStyle = on ? tone : hot ? C.line : C.bg2; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fill(); ctx.strokeStyle = on ? tone : C.line; ctx.stroke();
      U.text(ctx, b.key === 'stain' ? (S.stain ? 'Flares write into baked maps' : 'Flares write into scratch') : b.name, b.x + b.w / 2, b.y + 26, on ? C.bg : dim ? C.mute : C.ink, 15.5, 'center');
    }
  }
  function press(S, key) { if (key.startsWith('show')) { const k = Number(key[4]); if (S.to !== k) { S.from = S.wipe >= 1 ? S.to : S.from; S.to = k; S.wipe = 0; } } else if (key === 'stain') S.stain = !S.stain; else reload(S); }

  // Nobody plays: flares, a lamp off and on, the two pictures one by one, and a flare in the wrong map.
  const ACTS = [[0.4, 'f', 320, 232], [1.3, 'f', 150, 170], [2.1, 'f', 480, 260], [3.2, 'f', 400, 120], [4, 'f', 250, 300], [5.2, 'lamp', 3], [6.6, 'lamp', 3], [7.4, 'f', 320, 232], [8.4, 'show1'], [9.6, 'f', 210, 200], [10.8, 'show2'], [11.6, 'f', 420, 200], [12.5, 'f', 180, 260], [14, 'show0'], [15.5, 'stain'], [15.8, 'f', 150, 200], [16.4, 'f', 470, 180], [17, 'f', 300, 330], [17.8, 'f', 520, 250], [22.6, 'stain'], [23.6, 'load'], [25, 'end']];
  function direct(S, dt) { S.clock += dt; while (ACTS[S.act][0] < S.clock) { const [, what, a, b] = ACTS[S.act]; if (what === 'f') throwFlare(S, a, b); else if (what === 'lamp') S.on[a] = !S.on[a]; else if (what !== 'end') press(S, what); S.act++; if (what === 'end') { S.act = 0; S.clock = 0; break; } } }

  define('quake2-hardware-lightmaps', {
    h: H, fidelity: 'live-gpu',
    modelNote: 'The hall, the packing into pages of 128 by 128, one light sample for every 16 texels and the upload of single rectangles work as in the OpenGL renderer of Quake II. Your card multiplies wall and light. The demo draws walls in groups and not one by one, bakes its light with a small program of its own, and lets a flare fade out softly where the original cuts it off. It counts every wall that faces you. The number for Quake\'s cache is the size of the same walls in texels, before any smaller copies for walls far away.',
    play: { controls: 'tap to throw a flare', tap: 'Tap' },
    hint: 'Tap anywhere in the hall to throw a flare, or hold to throw more. Each wall it passes needs a new map of light, and the frames show which. The furnace flickers, so some maps change all the time. They go into the scratch page at the lower left, so the baked maps next to it stay as they were. Tap a lamp or an eye to switch it: that changes the baked maps themselves, once. Wall, Light and Both show the two pictures that the card multiplies. Then let the flares write into the baked maps and wait until one goes out. Keys: space throws, 1 to 3 choose the picture, 4 switches where flares write, 5 loads the level again.',
    params: [{ k: 'card', label: 'Graphics card', type: 'select', options: ['Two texture units: one pass', 'One texture unit: two passes'], v: 'Two texture units: one pass' }, { k: 'mark', label: 'Outline the maps that change', type: 'bool', v: true }],
    init() { baking ||= bake(); return { t: 0, flares: [], bits: [], styles: Array(10).fill(1), on: Array(10).fill(true), from: 0, to: 0, wipe: 1, stain: false, stained: false, level: ++levels, count: 0, eaten: 0, gulp: 0, clock: 0, act: 0, lean: 0, mine: false, hover: -1, wait: 0, recent: [], sent: { maps: 0, samples: 0, texels: 0, own: 0 }, shown: null, said: 0 }; },
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse;
      if (!ready) { const from = performance.now(); while (performance.now() - from < 9) if (baking.next().done) { ready = true; reload(S); break; } }
      if (S.mine === I.auto) { S.mine = !I.auto; S.act = 0; S.clock = 0; if (!S.mine) { S.on.fill(true); S.stain = false; press(S, 'show0'); if (S.stained) reload(S); } }
      S.hover = -1; if (stage && ready && m.inside && m.y < VIEW) { let best = 24; for (const l of LAMPS) if (l.style > 1) { const q = lampSpot(l); if (!q) continue; const d = Math.min(Math.hypot(m.x - q[0], m.y - q[1]), l.name === 'eye' ? 99 : Math.hypot(m.x - q[0], m.y - q[1] - 34)); if (d < best) { best = d; S.hover = l.style; } } }
      if (S.mine) {
        I.pinned = true; S.wait -= dt; if (m.clicked) { if (m.y >= VIEW) { const b = BUTTONS.find((q) => inside(m, q)); if (b) press(S, b.key); } else if (S.hover > 0) { S.on[S.hover] = !S.on[S.hover]; S.wait = 9; } else { throwFlare(S, m.x, m.y); S.wait = 0.32; } } else if (m.down && m.y < VIEW && S.wait <= 0) { throwFlare(S, m.x, m.y); S.wait = 0.16; }
        if (!m.down && S.wait > 1) S.wait = 0; if (I.pressed.has('Space')) throwFlare(S, m.inside && m.y < VIEW ? m.x : W / 2, m.inside && m.y < VIEW ? m.y : 232); BUTTONS.forEach((b, k) => { if (I.pressed.has(`Digit${k + 1}`)) press(S, b.key); });
      } else if (ready) direct(S, dt);
      S.lean += ((S.mine && m.inside ? m.x / W - 0.5 : Math.sin(S.t * 0.35) * 0.4) - S.lean) * (1 - Math.exp(-3 * dt)); S.wipe = Math.min(1, S.wipe + dt * 1.7); S.gulp = Math.max(0, S.gulp - dt * 1.3);
      S.styles = S.on.map((v) => (v ? 1 : 0)); S.styles[1] = (WAVER.charCodeAt(Math.floor(S.t * 10) % WAVER.length) - 97) / 12; if (S.gulp > 0 && Math.floor(S.gulp * 14) % 2) S.styles[8] = S.styles[9] = 0;
      fly(S, dt);
    },
    draw(ctx, S, P, w, h, I) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S, P); panel(ctx, S, I);
      if (S.t - S.said > 0.12 || !S.shown) { S.said = S.t; S.shown = S.sent; } const n = (v) => v.toLocaleString('en-US'), { maps, samples, texels } = S.shown;
      if (!ready) pill(ctx, 12, 12, 'Working out the light, once, before the level starts', { size: 16, color: C.yellow });
      else { pill(ctx, 12, 12, `${n(maps)} maps sent this frame: ${n(samples)} samples`, { size: 16, color: C.teal }); pill(ctx, 12, 46, `Quake's cache would build ${n(texels)} texels`, { size: 16, color: C.bad }); }
      const mode = S.to; U.captions = [{ color: C.ink, caption: S.stain ? 'The flare is written into the baked maps. When it goes out, nothing sends the old light again, and the glow stays on the wall.' : mode === 1 ? 'The wall texture alone. It repeats, so many walls share one small picture.' : mode === 2 ? 'The light alone: one sample for every 16 texels of wall, smoothed by the card.' : S.stained ? 'New flares use the scratch page again, but the stains are in the baked maps until the level is loaded again.' : P.card.startsWith('One') ? 'With one texture unit every wall is drawn twice: first the wall, then its light, blended over it as a multiply.' : 'The card reads the wall and its map of light in one pass and multiplies them. The processor only rebuilds the maps that change.' }];
    },
  });
})();
