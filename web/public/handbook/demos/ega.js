// Smooth scrolling on EGA: a platform game drawn into a working copy of the card's 64 KB of video memory.
// The game reads its picture out of that memory, so every trail, wrap and hitch happens there first.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const TAU = Math.PI * 2;
  const wrap = (v, n) => ((v % n) + n) % n;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  const SW = 320, SH = 200, TILE = 16, PW = 21, PH = 14; // the display, and one screen in memory counted in tiles
  const LINE = 64, SPACE = LINE * 240, SIZE = 0x10000, FREE = SIZE - 3 * SPACE; // addresses: one holds 8 pixels, a byte in each of four planes
  const MW = LINE * 8, MH = SIZE / LINE, WHOLE = (SW * SH) / 2, PORT = (PW * PH * TILE * TILE) / 2;
  const CLEAN = 2;
  const H = 520, VIEW = { w: 392, h: 294 }, MEM = { x: 400, y: 24, w: 240, h: 480 }, GRAPH = { x: 10, y: 334, w: 374, h: 84 };
  const DRAWS = ['Only the new edge', 'The whole screen'], CARDS = ['Wraps around at 64 KB', 'Runs on into other memory', 'Runs on, and the game copies back'];

  // ---------------------------------------------------------------- sixteen colors
  const EGA = ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'];
  const RGB = EGA.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const INK = new Uint32Array(RGB.map(([r, g, b]) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0));
  const HALF = new Uint32Array(256); for (let i = 0; i < 256; i++) { const a = RGB[i >> 4], b = RGB[i & 15], m = a.map((v, k) => (v + b[k]) >> 1); HALF[i] = (0xff000000 | (m[2] << 16) | (m[1] << 8) | m[0]) >>> 0; }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const tone = (list, v, x, y, soft = 1) => list[clamp(Math.floor(clamp(v, 0, 1) * (list.length - 1) + 0.5 + ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * soft), 0, list.length - 1)];

  // ---------------------------------------------------------------- the level: one wide painting that meets itself at the ends
  const WT = 192, HT = 48, WW = WT * TILE, WH = HT * TILE;
  const around = (x, y, cells, seed) => {
    const u = wrap((x / WW) * cells, cells), i = Math.floor(u), j = Math.floor(y), f = u - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), n = (i + 1) % cells;
    return lerp(lerp(U.hash(i, j, seed), U.hash(n, j, seed), a), lerp(U.hash(i, j + 1, seed), U.hash(n, j + 1, seed), a), b);
  };
  const column = (fn) => Float32Array.from({ length: WW }, (_, x) => fn(x));
  const GROUND = column((x) => { const a = (x / WW) * TAU; return Math.round(520 + 74 * Math.sin(a * 2 + 0.4) + 40 * Math.sin(a * 5 + 2) + 15 * Math.sin(a * 11 + 1)); });
  const groundAt = (x) => GROUND[wrap(Math.floor(x), WW)];
  const BROAD = column((x) => { const a = (x / WW) * TAU; return 512 + 54 * Math.sin(a * 2 + 0.2) + 22 * Math.sin(a * 5 + 1.7); });
  const crowns = (up, gap, small, large, seed) => { // the outline of a row of round treetops
    const top = new Float32Array(WW).fill(WH), n = Math.round(WW / gap);
    for (let i = 0; i < n; i++) { const cx = Math.floor((i + U.hash(i, 1, seed)) * gap), r = lerp(small, large, U.hash(i, 2, seed)), cy = BROAD[wrap(cx, WW)] - up - U.hash(i, 3, seed) * 26; for (let d = -Math.floor(r); d <= r; d++) { const x = wrap(cx + d, WW); top[x] = Math.min(top[x], cy - Math.sqrt(r * r - d * d)); } }
    return top;
  };
  const FAR = column((x) => BROAD[x] - 104 - 54 * around(x, 0, 12, 31) - 16 * around(x, 0, 48, 32)), WOOD = crowns(66, 30, 18, 40, 41), HEDGE = crowns(22, 21, 13, 28, 51);

  const SKY = [0, 1, 1, 9, 13, 12, 14, 15], HAZE = [5, 5, 13], DUSK = [1, 5, 13], SHADE = [0, 1, 3, 2], LEAF = [0, 2, 2, 10, 14], SOIL = [0, 4, 6, 6, 14], DEEP = [0, 0, 1, 8, 9], ROCK = [0, 8, 7, 15], CAP = [4, 4, 12, 13, 15], BARK = [0, 4, 6, 14], GEM = [1, 3, 11, 15], WATER = [1, 9, 11, 15], STEM = [8, 7, 15, 15];
  const LOW = []; // painted things, front to back: { x0, y0, x1, y1, at(x, y) } where at() may answer -1 for nothing
  const FLOORS = []; // what can be stood on besides the ground: { x, y, r, spring }

  const outlined = (inside, x, y) => inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1);
  function island(x, y, r, seed) {
    FLOORS.push({ x, y, r });
    const deep = (dx) => { const e = dx / r; return Math.abs(e) >= 1 ? -1 : Math.sqrt(1 - e * e) * r * 0.62 * (0.7 + 0.6 * U.vnoise(dx * 0.11 + 50, seed, 5)) + 4; };
    const blade = (px) => Math.floor(U.hash(px, seed, 6) ** 2 * 6);
    LOW.push({ x0: x - r, y0: y - 7, x1: x + r, y1: y + r + 6, at(px, py) {
      const dx = px - x, d = deep(dx), v = py - y; if (d < 0) return -1;
      if (v < 0) return v >= -blade(px) ? (v === -blade(px) ? 14 : 10) : -1;
      if (v > d) return -1; if (v > d - 1.5) return 0;
      const drip = 5 + U.vnoise(px * 0.4, seed, 7) * 7;
      if (v < 2) return 10; if (v < drip) return tone(LEAF, 0.72 - v * 0.05, px, py, 0.7); if (v < drip + 1) return 0;
      const facet = U.vnoise(px * 0.17 + v * 0.05, py * 0.12, seed + 8);
      return tone(ROCK, 0.72 - dx / r * 0.24 - v / r * 0.5 + (facet - 0.5) * 0.7, px, py, 0.8);
    } });
  }
  function toadstool(x, r, seed, caps = CAP) {
    const base = groundAt(x) + 4, y = base - r * 1.45; FLOORS.push({ x, y, r: r * 0.9, spring: true, t: 9 });
    const cap = (px, py) => { const dx = (px - x) / r, dy = (py - y) / (r * 0.72); return dy < 0.62 && dx * dx + (dy < 0 ? dy * dy : (dy * 1.45) ** 2) < 1; };
    const lift = r * 0.7;
    LOW.push({ x0: x - r, y0: y - 1, x1: x + r, y1: base + 2, at(px, py) {
      const q = py - lift, dx = (px - x) / r;
      if (cap(px, q)) {
        if (!outlined(cap, px, q)) return 0;
        const dy = (q - y) / (r * 0.72);
        if (dy > 0.34) return wrap(px - x, 4) < 1 ? 6 : 14;
        for (let k = 0; k < 7; k++) { const sx = (U.hash(k, seed, 1) - 0.5) * 1.7, sy = -0.75 + U.hash(k, seed, 2) * 0.9, s = 0.1 + 0.12 * U.hash(k, seed, 3), e = Math.hypot((dx - sx) / Math.sqrt(Math.max(0.15, 1 - sx * sx)), dy - sy); if (e < s) return e > s - 0.04 && dx > sx ? 7 : 15; }
        return tone(caps, 0.68 - dx * 0.34 - dy * 0.55, px, py, 0.8);
      }
      const w = r * (0.2 + 0.07 * Math.cos(((py - y) / r) * 2.6)); if (py < y + lift || Math.abs(px - x) > w) return -1;
      if (Math.abs(px - x) > w - 1.3) return 0;
      return tone(STEM, 0.72 - ((px - x) / w) * 0.42 - (py < y + lift + r * 0.5 ? 0.35 : 0) + (wrap(px, 3) ? 0 : -0.14), px, py, 0.8);
    } });
  }
  function tree(x, tall, r, seed, colors = LEAF) {
    const base = groundAt(x) + 6, y = base - tall, n = 15, puffs = Array.from({ length: n }, (_, k) => { const a = U.hash(k, seed, 1) * TAU, d = Math.sqrt(U.hash(k, seed, 2)) * r; return [x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d * 0.7, r * (0.34 + 0.22 * U.hash(k, seed, 3))]; }).sort((a, b) => a[1] - b[1]);
    const leaf = (px, py) => { for (let k = n - 1; k >= 0; k--) { const [a, b, s] = puffs[k], e = (px - a) ** 2 + (py - b) ** 2; if (e < s * s) return k; } return -1; };
    LOW.push({ x0: x - r * 1.8, y0: y - r * 1.4, x1: x + r * 1.8, y1: base, at(px, py) {
      const k = leaf(px, py);
      if (k >= 0) {
        if (leaf(px, py + 2) < 0 || leaf(px - 1, py) < 0 || leaf(px + 1, py) < 0 || leaf(px, py - 1) < 0) return 0;
        const [a, b, s] = puffs[k], dx = (px - a) / s, dy = (py - b) / s, rough = U.hash(px >> 1, py >> 1, seed) * 0.34 + U.hash(px, py, seed) * 0.12;
        return tone(colors, 0.5 - dx * 0.26 - dy * 0.4 + rough - 0.22 - ((py - y) / r) * 0.12, px, py, 0.5);
      }
      const bend = Math.sin((py - y) * 0.03 + seed) * 4, wide = r * 0.13 + Math.max(0, py - base + 16) * 0.35, d = px - x - bend;
      if (py > y && Math.abs(d) < wide) return Math.abs(d) > wide - 1.2 ? 0 : tone(BARK, 0.62 - (d / wide) * 0.4 + (U.vnoise(px * 0.6, py * 0.09, seed) - 0.5) * 0.7 - (py < y + r ? 0.3 : 0), px, py, 0.7);
      return -1;
    } });
  }
  function crystal(x, tall, lean, w, colors = GEM) {
    const base = groundAt(x) + 5;
    LOW.push({ x0: x - w - Math.abs(lean) * tall, y0: base - tall, x1: x + w + Math.abs(lean) * tall, y1: base, at(px, py) {
      const up = (base - py) / tall, d = px - x - lean * (base - py), half = w * (up > 0.78 ? (1 - up) / 0.22 : 0.8 + up * 0.25); if (up < 0 || Math.abs(d) > half) return -1;
      if (Math.abs(d) > half - 1.2) return 0; const facet = d < -half * 0.25 ? 0.92 : d < half * 0.35 ? 0.62 : 0.24;
      return tone(colors, facet + (up - 0.5) * 0.4 + (Math.abs(wrap(d + py * 0.5, 17)) < 1.5 ? 0.3 : 0), px, py, 0.9);
    } });
  }
  function ruin(x, tall, seed, broken) {
    const base = groundAt(x) + 8, w = 13;
    LOW.push({ x0: x - w - 5, y0: base - tall, x1: x + w + 5, y1: base, at(px, py) {
      const v = py - (base - tall), d = px - x, head = v < 12 && !broken, wide = head ? w + 4 - Math.max(0, v - 6) * 0.7 : base - py < 8 ? w + 3 : w; if (Math.abs(d) > wide || (broken && v < 9 * U.vnoise(px * 0.22, seed, 3))) return -1;
      if (Math.abs(d) > wide - 1.2 || (head && (v === 0 || v === 11))) return 0;
      const vine = U.vnoise(px * 0.2, py * 0.07 + seed, 9) + 0.2 * U.hash(px >> 1, py >> 1, 4); if (vine > 0.78) return tone(LEAF, 0.3 + U.hash(px, py, 5) * 0.6, px, py, 0.5);
      return tone(ROCK, 0.76 - (d / wide) * 0.44 + (head ? 0.05 : wrap(d, 6) < 1.5 ? -0.24 : 0) - (wrap(v, 40) < 1 ? 0.5 : 0) + (U.hash(px >> 1, py >> 1, seed) - 0.5) * 0.16, px, py, 0.8);
    } });
  }
  function globe(x, y, r, colors, ring) { // a planet low in the sky
    const reach = ring ? r * 2 : r;
    return { x0: x - reach, y0: y - r, x1: x + reach, y1: y + r, at(px, py) {
      const dx = px - x, dy = py - y, d = Math.hypot(dx, dy), e = ring ? Math.hypot(dx / 1.9, (dy + dx * 0.3) / 0.42) / r : 9;
      if (e > 0.72 && e < 1 && (dy + dx * 0.3 > 0 || d > r)) return e > 0.83 && e < 0.87 ? (d < r ? 5 : -1) : tone([13, 15, 14], (e - 0.7) * 3.4, px, py, 0.8);
      if (d > r) return -1; const bands = Math.sin((dy + dx * 0.3) * 0.22 + 2.4 * U.vnoise(px * 0.02, py * 0.09, 3)) * 0.13, pit = ring ? 0 : (U.vnoise(px * 0.11, py * 0.11, 8) > 0.66 ? -0.24 : 0);
      return tone(colors, 0.82 - Math.hypot(dx + r * 0.42, dy + r * 0.42) / r * 0.58 + (ring ? bands : pit), px, py, 0.9);
    } };
  }
  const HIGH = [globe(760, 214, 74, [1, 5, 12, 14, 15], true), globe(2290, 170, 46, [8, 7, 15, 15], false)];
  const CLOUDS = []; for (let i = 0; i < 22; i++) CLOUDS.push([U.hash(i, 1, 71) * WW, 90 + U.hash(i, 2, 71) * 250, 34 + U.hash(i, 3, 71) * 60]);
  const falls = []; // waterfalls are the tiles that animate: { tx, top, end, w }

  // Things are painted in the order they are listed here, the first one in front.
  function furnish() {
    for (const [x, up, r] of [[330, 74, 46], [452, 128, 38], [910, 92, 50], [1240, 80, 40], [1372, 146, 48], [1500, 212, 34], [1890, 84, 52], [2420, 96, 44], [2560, 156, 40], [2860, 82, 46]]) island(x, groundAt(x) - up, r, x);
    for (const [x, r, caps] of [[560, 30], [1090, 26, [1, 5, 13, 13, 15]], [1650, 34], [2130, 28, [1, 5, 13, 13, 15]], [2700, 32]]) toadstool(x, r, x, caps);
    for (const [x, t, l, w] of [[1180, 44, 0.24, 9], [1163, 66, -0.08, 11], [1145, 36, -0.4, 8], [1998, 52, 0.18, 10], [1980, 78, -0.1, 13], [1960, 40, -0.42, 9], [2022, 32, 0.5, 7]]) crystal(x, t, l, w);
    crystal(2930, 46, 0.2, 9, [5, 13, 13, 15]); crystal(2912, 64, -0.14, 11, [5, 13, 13, 15]);
    for (const [x, t, b] of [[2260, 120], [2330, 86, true], [2476, 132], [790, 74, true]]) ruin(x, t, x, b);
    for (const [x, t, r, c] of [[120, 112, 46], [236, 82, 34, [0, 2, 3, 10, 14]], [660, 128, 50], [1000, 92, 38, [0, 4, 12, 14, 14]], [1330, 104, 42], [1560, 124, 48, [0, 2, 3, 10, 14]], [1790, 96, 40], [2070, 116, 44, [0, 4, 12, 14, 14]], [2620, 132, 52], [2790, 92, 36, [0, 2, 3, 10, 14]], [3000, 108, 40]]) tree(x, t, r, x, c);
    for (const [x, y] of [[1372, 146], [2560, 156]]) { const tx = Math.floor(x / TILE), top = groundAt(x) - y; falls.push({ x0: tx * TILE - 8, x1: tx * TILE + 24, top: top + 14, end: groundAt(x) + 3 }); }
  }

  function water(x, y, phase, fall) {
    const d = Math.min(x - fall.x0, fall.x1 - 1 - x), foam = fall.end - y;
    if (d < 1) return 1; if (foam < 9 && U.hash(x >> 1, (y >> 1) + phase * 5, 7) > foam / 11) return 15;
    const s = wrap(y - phase * 8, 32), streak = U.hash(x >> 1, 3, 12), run = wrap(s + streak * 32, 32);
    return tone(WATER, 0.42 + (streak - 0.5) * 0.5 + (run < 7 ? 0.42 : run < 14 ? 0.12 : -0.12), x, y, 0.8);
  }
  const STAR = [15, 11, 14, 9];
  function sky(x, y) {
    for (const thing of HIGH) if (x >= thing.x0 && x <= thing.x1 && y >= thing.y0 && y <= thing.y1) { const c = thing.at(x, y); if (c >= 0) return c; }
    for (const [cx, base, r] of CLOUDS) {
      if (y > base || y < base - r * 0.6) continue; const dx = wrap(x - cx + WW / 2, WW) - WW / 2; if (Math.abs(dx) > r * 1.5) continue;
      let top = 0; for (let k = 0; k < 6; k++) { const o = (k - 2.5) * r * 0.42, s = r * (0.26 + 0.24 * U.hash(k, cx, 4)) * (1 - Math.abs(k - 2.5) * 0.12), e = 1 - ((dx - o) / s) ** 2; if (e > 0) top = Math.max(top, Math.sqrt(e) * s); }
      const up = base - y; if (up < top) { const light = up / Math.max(9, top) + (U.vnoise(x * 0.15, y * 0.2, 5) - 0.5) * 0.4; return tone(y < 170 ? [1, 9, 9, 11] : [13, 13, 15, 15], light, x, y, 0.8); }
    }
    if (y < 250 && U.hash(x, y, 91) > 0.9972 + y * 0.000008) return STAR[Math.floor(U.hash(x, y, 92) * 4)];
    return tone(SKY, (y / 560) ** 1.15, x, y);
  }
  function paint(x, y, phase, near) { // the color of one pixel of the level
    const g = GROUND[x], blade = Math.floor(U.hash(x, 1, 61) ** 2 * 7);
    for (const fall of falls) if (x >= fall.x0 && x < fall.x1 && y >= fall.top && y < fall.end) return water(x, y, phase, fall);
    if (y >= g - blade) {
      const v = y - g, drip = 6 + around(x, 0, 700, 62) * 9;
      if (v < 0) return v === -blade ? 14 : 10; if (v < 2) return 10; if (v < drip) return tone(LEAF, 0.76 - v * 0.045, x, y, 0.7); if (v < drip + 1.2) return 0;
      const bed = (y + Math.sin(x * 0.021) * 7) / 25, row = Math.floor(bed), cell = Math.floor((x + U.hash(row, 4, 63) * 60) / 38), cx = (cell + 0.5) * 38 - U.hash(row, 4, 63) * 60 + (U.hash(cell, row, 64) - 0.5) * 16, cy = (row + 0.5) * 25 - Math.sin(x * 0.021) * 7, size = 3 + U.hash(cell, row, 65) * 7, kind = U.hash(cell, row, 66);
      const e = Math.hypot(x - cx, (y - cy) * 1.35);
      if (kind < 0.42 && e < size && v > drip + size) { if (e > size - 1.3) return 0; const list = kind < 0.05 ? GEM : kind < 0.09 ? [5, 13, 13, 15] : v > 90 ? [0, 1, 8, 7] : [0, 8, 7, 15]; return tone(list, 0.62 - (x - cx) / size * 0.3 - (y - cy) / size * 0.36, x, y, 0.8); }
      const crumbs = around(x, y / 5, 420, 67), root = Math.abs(around(x, y / 30, 90, 68) - 0.5) < 0.012 && v < 70;
      if (root) return 14;
      return v > 74 + around(x, 0, 60, 69) * 34 ? tone(DEEP, 0.52 - v * 0.0012 + (crumbs - 0.5) * 0.7, x, y) : tone(SOIL, 0.66 - v * 0.0034 + (crumbs - 0.5) * 0.55 - (bed - row < 0.07 ? 0.24 : 0), x, y);
    }
    for (const thing of near) if (x >= thing.x0 && x <= thing.x1 && y >= thing.y0 && y <= thing.y1) { const c = thing.at(x, y); if (c >= 0) return c; }
    if (y > HEDGE[x]) { const d = y - HEDGE[x]; return d < 1.5 ? 3 : tone(SHADE, 0.46 - d * 0.008 + (U.hash(x >> 1, y >> 1, 81) - 0.5) * 0.5, x, y, 0.8); }
    if (y > WOOD[x]) { const d = y - WOOD[x]; return d < 1.5 ? 13 : tone(DUSK, 0.42 - d * 0.004 + (U.hash(x >> 1, y >> 1, 82) - 0.5) * 0.34, x, y, 0.8); }
    if (y > FAR[x]) return tone(HAZE, 0.34 + (y - FAR[x]) * 0.006 - (around(x, y / 14, 120, 83) - 0.5) * 0.5, x, y);
    return sky(x, y);
  }

  const cache = new Map();
  let furnished = false;
  const moving = (tx, ty) => { const x = wrap(tx, WT) * TILE, y = ty * TILE; return falls.some((f) => x + TILE > f.x0 && x < f.x1 && y + TILE > f.top && y < f.end); };
  const keyOf = (tx, ty, phase) => (wrap(tx, WT) * HT + ty) * 4 + (moving(tx, ty) ? phase : 0);
  function tileOf(tx, ty, phase = 0) {
    const key = keyOf(tx, ty, phase); let px = cache.get(key);
    if (!px) {
      if (!furnished) { furnished = true; furnish(); }
      const x0 = wrap(tx, WT) * TILE, y0 = ty * TILE, near = LOW.filter((o) => o.x1 >= x0 && o.x0 < x0 + TILE && o.y1 >= y0 && o.y0 < y0 + TILE); px = new Uint8Array(256);
      for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) px[y * TILE + x] = paint(x0 + x, y0 + y, phase, near);
      cache.set(key, px);
    }
    return px;
  }

  // ---------------------------------------------------------------- sprites: drawn large, then cut down to whole pixels
  const FINE = 4, big = surface(1, 1), sheets = new Map();
  const nearest = (r, g, b) => { let best = 0, least = Infinity; RGB.forEach((c, i) => { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < least) { least = d; best = i; } }); return best; };
  function sprite(key, w, h, draw) { // colors 0 to 15, and 255 for see-through
    if (sheets.has(key)) return sheets.get(key);
    big.width = w * FINE; big.height = h * FINE; const g = big.getContext('2d', { willReadFrequently: true }); g.scale(FINE, FINE); g.lineCap = g.lineJoin = 'round'; draw(g);
    const from = g.getImageData(0, 0, w * FINE, h * FINE).data, solid = new Uint8Array(w * h).fill(255);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const votes = new Uint8Array(16); let count = 0; for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) { const o = ((y * FINE + j) * w * FINE + x * FINE + i) * 4; if (from[o + 3] > 190) { votes[nearest(from[o], from[o + 1], from[o + 2])]++; count++; } }
      if (count > 6) solid[y * w + x] = votes.indexOf(Math.max(...votes));
    }
    const px = solid.slice(), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && solid[y * w + x] !== 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) px[y * w + x] = 0;
    const made = { w, h, px }; sheets.set(key, made); return made;
  }
  const oval = (g, c, x, y, rx, ry = rx, turn = 0) => { g.fillStyle = EGA[c]; g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fill(); };
  const poly = (g, c, ...p) => { g.fillStyle = EGA[c]; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
  const limb = (g, c, width, ...p) => { g.strokeStyle = EGA[c]; g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

  // The hero is an axolotl in a diving helmet. Poses: 0 to 5 run, 6 up, 7 down, 8 and 9 stand.
  const HERO = { w: 38, h: 42, foot: 40 };
  const hero = (pose, left) => sprite(`hero${pose}${left}`, HERO.w, HERO.h, (g) => {
    if (left) { g.translate(HERO.w, 0); g.scale(-1, 1); }
    const run = pose < 6, p = (pose / 6) * TAU, s = run ? Math.sin(p) : 0, c = run ? Math.cos(p) : 0, bob = run ? Math.abs(s) * -1.6 : pose === 9 ? 0.8 : 0, up = pose === 6, down = pose === 7;
    g.translate(0, 1 + bob);
    const tail = up ? 5 : down ? -5 : s * 2.5; // the tail
    g.fillStyle = EGA[7]; g.beginPath(); g.moveTo(14, 26); g.quadraticCurveTo(5, 25 + tail, 1.5, 20 + tail * 1.4); g.quadraticCurveTo(4, 33 + tail, 14, 34); g.fill();
    limb(g, 13, 2, [2, 20.5 + tail * 1.3], [6, 25.5 + tail], [11, 26]);
    const feet = up ? [[11, 36], [20, 33.5]] : down ? [[10, 34], [23, 35.5]] : run ? [[16.5 - s * 7, 38.4 - bob - Math.max(0, c) * 5], [16.5 + s * 7, 38.4 - bob - Math.max(0, -c) * 5]] : [[13, 38.4 - bob], [20.5, 38.4 - bob]];
    limb(g, 8, 4.6, [14.5, 31], feet[0]); oval(g, 6, feet[0][0] + 1.4, feet[0][1], 3.7, 2.2);
    limb(g, 8, 3.4, [14, 25], up ? [8, 20] : down ? [8, 19] : [12 + s * 5, 29.5]);
    oval(g, 12, 17, 28, 6.6, 7.4); oval(g, 14, 18.6, 29.4, 4.2, 5); limb(g, 4, 1.6, [11.4, 31.5], [22.6, 31.5]);
    limb(g, 7, 4.6, [18.5, 31], feet[1]); oval(g, 14, feet[1][0] + 1.6, feet[1][1], 4, 2.4);
    for (const [x, y, a] of [[8, 9, -2.6], [7, 14, 3.05], [9.4, 18.6, 2.5]]) { const sway = (up ? 0.35 : down ? -0.35 : s * 0.12), q = a + sway; limb(g, 12, 3, [x + 3, y], [x + Math.cos(q) * 7 + 1, y + Math.sin(q) * 7]); limb(g, 13, 1.2, [x + 1, y], [x + Math.cos(q) * 6 + 1, y + Math.sin(q) * 6]); }
    oval(g, 15, 19.4, 13.6, 11.2, 9.8); oval(g, 7, 17, 20.6, 8, 2.6);
    oval(g, 13, 24.6, 17.4, 2.6, 1.6); oval(g, 0, 23, 12.6, 1.9, 2.8); oval(g, 0, 28.2, 12.8, 1.4, 2.5); g.fillStyle = EGA[15]; g.fillRect(22.2, 10.6, 1.6, 1.8);
    if (up) oval(g, 4, 26.6, 17.8, 1.8, 1.9); else limb(g, 0, 1.1, [25, 17], [26.8, 18], [28.6, 17]);
    g.strokeStyle = EGA[11]; g.lineWidth = 1.5; g.beginPath(); g.ellipse(19.6, 13.4, 13.4, 12.2, 0, 0, TAU); g.stroke(); limb(g, 15, 1.7, [11, 7.6], [14.6, 4.4]); limb(g, 6, 2.6, [12.6, 24.2], [25, 24.2]); limb(g, 14, 1, [13, 23.7], [25, 23.7]);
    limb(g, 7, 3.6, [20, 26], up ? [28, 19] : down ? [28, 20] : [21 - s * 6, 30.5]); oval(g, 15, ...(up ? [29, 18] : down ? [29, 19] : [21.5 - s * 6, 31.4]), 2.2);
  });
  const berry = (k) => sprite(`berry${k}`, 16, 18, (g) => { const wide = [1, 0.7, 0.25, 0.7][k]; g.translate(8, 10); g.scale(wide, 1); poly(g, 11, [0, -7.4], [6.4, -1], [0, 7], [-6.4, -1]); poly(g, 15, [0, -7.4], [0, -1], [-6.4, -1]); poly(g, 3, [0, 7], [6.4, -1], [0, -1]); });
  const jelly = (k) => sprite(`jelly${k}`, 30, 34, (g) => { const s = [0, 1, 2, 1][k]; for (let i = 0; i < 5; i++) limb(g, i & 1 ? 13 : 5, 1.8, [7 + i * 4, 15], [7 + i * 4 + Math.sin(i + s) * 2, 22], [7 + i * 4 - Math.sin(i + s) * 2, 27 + ((i + k) & 1) * 3]); g.fillStyle = EGA[5]; g.beginPath(); g.ellipse(15, 15, 12 - s, 11 + s, 0, Math.PI, TAU); g.fill(); g.fillStyle = EGA[13]; g.beginPath(); g.ellipse(14, 14, 9 - s, 8 + s, 0, Math.PI, TAU); g.fill(); limb(g, 15, 1.8, [8.5, 10], [11, 6.8 - s * 0.5]); oval(g, 0, 11.6, 12, 1.2, 1.8); oval(g, 0, 18, 12, 1.2, 1.8); poly(g, 5, [3 + s, 14.5], [27 - s, 14.5], [25 - s, 17.4], [5 + s, 17.4]); });

  // ---------------------------------------------------------------- the card: 65,536 addresses, eight pixels each
  const noise = (px, rgb) => { for (let i = 0; i < px.length; i++) { const row = i >> 9, c = U.hash(i >> 3, row >> 3, 5) > 0.62 ? Math.floor(U.hash(i >> 2, row >> 1, 6) * 16) : 0; px[i] = c; rgb[i] = INK[c]; } };
  const spot = (S, page, x, y) => (S.start[page] + y * LINE + (x >> 3)) & 0xffff; // x and y in pixels from the corner of a screen
  function put(S, page, x, y, w, h, color) { // write a block of whole bytes
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i += 8) { let o = spot(S, page, x + i, y + j) << 3; for (let q = 0; q < 8; q++, o++) { const c = color(i + q, j); S.vram[o] = c; S.rgb[o] = INK[c]; } }
    S.bytes += (w * h) / 2;
  }
  function copy(S, to, from, x, y, w, h) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i += 8) { let a = spot(S, from, x + i, y + j) << 3, b = spot(S, to, x + i, y + j) << 3; for (let q = 0; q < 8; q++, a++, b++) { S.vram[b] = S.vram[a]; S.rgb[b] = S.rgb[a]; } }
    S.bytes += (w * h) / 2;
  }
  // Rectangles that a block of a screen covers in the picture of memory. A long row goes on at the start of the next line.
  function places(start, x, y, w, h, wraps = true) {
    const at = start * 8 + y * MW + x, px = wrap(at, MW), top = Math.floor(at / MW), list = [];
    const add = (a, b, c, d) => { b = wrap(b, MH); if (b + d > MH) { list.push([a, b, c, MH - b]); if (wraps) list.push([a, 0, c, b + d - MH]); } else list.push([a, b, c, d]); };
    if (px + w > MW) { add(px, top, MW - px, h); add(0, top + 1, px + w - MW, h); } else add(px, top, w, h);
    return list;
  }
  const glow = (S, kind, page, x, y, w, h) => { if (S.glows.length < 90) S.glows.push({ kind, list: places(S.start[page], x, y, w, h), life: 1 }); };

  function drawTile(S, tx, ty) { const px = tileOf(tx, ty, S.phase); put(S, CLEAN, (tx - S.ox) * TILE, (ty - S.oy) * TILE, TILE, TILE, (x, y) => px[y * TILE + x]); S.dirty[0][(ty - S.oy) * PW + tx - S.ox] = S.dirty[1][(ty - S.oy) * PW + tx - S.ox] = 1; }
  function origin(S) { S.ox = Math.floor(S.view.x / TILE); S.oy = Math.floor(S.view.y / TILE); }
  function repaint(S) { origin(S); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) drawTile(S, S.ox + x, S.oy + y); }
  // Lay the three screens out again from a given line of memory, near its end when the setting is about that end.
  function settle(S, line) {
    S.start = [0, 1, 2].map((i) => ((line + i * (SPACE / LINE)) * LINE) & 0xffff); repaint(S);
    for (const page of [0, 1]) { copy(S, page, CLEAN, 0, 0, PW * TILE, PH * TILE); S.dirty[page].fill(0); S.blocks[page] = []; } S.bytes = 0;
  }
  const lineFor = (P) => (P.card === CARDS[2] ? FREE / LINE - 2 * TILE : MH - 9 * TILE);
  function shift(map, dx, dy) { const old = map.slice(); for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const a = x + dx, b = y + dy; map[y * PW + x] = a >= 0 && b >= 0 && a < PW && b < PH ? old[b * PW + a] : 0; } }

  function scroll(S, P) { // the view has moved: when it crosses into another tile, move the screens and draw one strip
    const dx = Math.floor(S.view.x / TILE) - S.ox, dy = Math.floor(S.view.y / TILE) - S.oy;
    if (!dx && !dy) return; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { repaint(S); S.edge += S.bytes; return; }
    S.ox += dx; S.oy += dy; const move = dy * TILE * LINE + dx * 2;
    for (let i = 0; i < 3; i++) {
      const old = S.start[i]; S.start[i] = (old + move) & 0xffff;
      if (P.card === CARDS[2] && S.start[i] > SIZE - SPACE) { // copy the whole screen to the other end of memory
        const to = (old + (move > 0 ? FREE : -FREE)) & 0xffff, w = PW * TILE, h = PH * TILE; S.start[i] = old; const lift = S.vram.slice();
        const from = old; S.start[i] = to;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 8) { let a = ((from + y * LINE + (x >> 3)) & 0xffff) << 3, b = spot(S, i, x, y) << 3; for (let q = 0; q < 8; q++, a++, b++) { const c = lift[a]; S.vram[b] = c; S.rgb[b] = INK[c]; } }
        S.bytes += PORT; S.stall = 0.14; S.copied = 1.4; glow(S, 'edge', i, 0, 0, w, h); S.start[i] = (to + move) & 0xffff;
      }
    }
    shift(S.dirty[0], dx, dy); shift(S.dirty[1], dx, dy); const before = S.bytes;
    if (dx) { const x = dx > 0 ? PW - 1 : 0; for (let y = 0; y < PH; y++) drawTile(S, S.ox + x, S.oy + y); for (let i = 0; i < 3; i++) glow(S, 'edge', i, x * TILE, 0, TILE, PH * TILE); S.crossX = 1; }
    if (dy) { const y = dy > 0 ? PH - 1 : 0; for (let x = 0; x < PW; x++) drawTile(S, S.ox + x, S.oy + y); for (let i = 0; i < 3; i++) glow(S, 'edge', i, 0, y * TILE, PW * TILE, TILE); S.crossY = 1; }
    S.edge += S.bytes - before; S.fresh[0] = S.fresh[1] = true;
  }

  function stamp(S, page, { image, x, y }) { // draw a sprite and remember which block it covers
    const px = Math.round(x) - S.ox * TILE, py = Math.round(y) - S.oy * TILE, x0 = clamp(px & ~7, 0, PW * TILE), x1 = clamp((px + image.w + 7) & ~7, 0, PW * TILE), y0 = clamp(py, 0, PH * TILE), y1 = clamp(py + image.h, 0, PH * TILE);
    if (x1 <= x0 || y1 <= y0) return;
    for (let j = y0; j < y1; j++) for (let i = Math.max(px, 0); i < Math.min(px + image.w, PW * TILE); i++) { const c = image.px[(j - py) * image.w + i - px]; if (c < 16) { const o = (spot(S, page, i, j) << 3) | (i & 7); S.vram[o] = c; S.rgb[o] = INK[c]; } }
    S.bytes += ((x1 - x0) * (y1 - y0)) / 2; S.blocks[page].push({ x: S.ox * TILE + x0, y: S.oy * TILE + y0, w: x1 - x0, h: y1 - y0 });
  }
  function refresh(S, P, sprites) { // bring the hidden screen up to date, then show it
    const page = 1 - S.shown, dirty = S.dirty[page]; let seen = S.bytes;
    if (P.draws === DRAWS[1]) { copy(S, page, CLEAN, 0, 0, PW * TILE, PH * TILE); S.bytes = PORT; dirty.fill(0); S.blocks[page] = []; }
    else {
      for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (dirty[y * PW + x]) { copy(S, page, CLEAN, x * TILE, y * TILE, TILE, TILE); dirty[y * PW + x] = 0; }
      if (S.fresh[page]) { S.edge += S.bytes - seen; S.fresh[page] = false; }
      if (P.repair) for (const b of S.blocks[page]) { const x = b.x - S.ox * TILE, y = b.y - S.oy * TILE, x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(PW * TILE, x + b.w), y1 = Math.min(PH * TILE, y + b.h); if (x1 > x0 && y1 > y0) copy(S, page, CLEAN, x0, y0, x1 - x0, y1 - y0); }
      S.blocks[page] = [];
    }
    for (const s of sprites) stamp(S, page, s);
    S.shown = page; S.show = { x: Math.floor(S.view.x) - S.ox * TILE, y: Math.floor(S.view.y) - S.oy * TILE };
  }
  function scanOut(S, P) { // what the monitor shows: 200 lines read from the start address on
    const out = S.screen.px, vram = S.vram, long = P.card === CARDS[1], mix = long || !P.repair, { x, y } = S.show;
    const a = S.start[S.shown] * 8 + y * MW + x, b = S.start[1 - S.shown] * 8 + y * MW + x, end = SIZE * 8;
    for (let j = 0, o = 0; j < SH; j++) for (let i = 0, p = a + j * MW, q = b + j * MW; i < SW; i++, o++, p++, q++) {
      const c = p < end ? vram[p] : long ? S.beyond[p - end] : vram[p - end];
      if (!mix) { out[o] = INK[c]; continue; } // two screens that differ would flicker, so show what the eye would add up
      const d = q < end ? vram[q] : long ? S.beyond[q - end] : vram[q - end]; out[o] = HALF[(c << 4) | d];
    }
    S.screen.g.putImageData(S.screen.image, 0, 0);
  }

  // ---------------------------------------------------------------- play
  function sync(S, P) {
    const host = S.canvas?.closest?.('.demo'); if (!host) return;
    for (const k of ['draws', 'repair', 'card']) { const field = host.querySelector(`[data-k="${k}"]`); if (field) { if (field.type === 'checkbox') field.checked = P[k]; else field.value = P[k]; } }
  }
  const known = (P) => `${P.draws}|${P.repair}|${P.card}`;
  const TOUR = [[0, {}], [11, { draws: DRAWS[1] }], [15, {}], [23, { repair: false }], [28, {}], [38, { card: CARDS[1] }], [45, {}]];

  function floorUnder(S, x, from, to) { // the first thing to land on between two heights
    let best = null, y = groundAt(x); if (from <= y + 6 && to >= y) best = { y };
    const wx = wrap(x, WW); for (const f of FLOORS) if (Math.abs(wx - f.x) < f.r - 2 && from <= f.y + 1 && to >= f.y && (!best || f.y < best.y)) best = f;
    return best;
  }
  function step(S, dt, go, jump) {
    const h = S.hero; h.vx += (go * 158 - h.vx) * (1 - Math.exp(-dt * (h.on ? 11 : 6))); if (go) h.left = go < 0;
    h.buffer = jump ? 0.12 : h.buffer - dt; h.coyote = h.on ? 0.09 : h.coyote - dt;
    const was = h.y; h.x += h.vx * dt;
    if (h.buffer > 0 && h.coyote > 0) { h.vy = -322; h.on = false; h.buffer = h.coyote = 0; }
    if (h.on) { // follow the slope of the ground, or step off an edge
      if (h.stand) { if (Math.abs(wrap(h.x, WW) - h.stand.x) > h.stand.r) { h.on = false; h.stand = null; h.vy = 0; } } else h.y = groundAt(h.x);
    } else {
      h.vy = Math.min(420, h.vy + dt * (h.vy < 0 && h.hold ? 640 : 860)); h.y += h.vy * dt;
      if (h.vy > 0 || h.y > groundAt(h.x)) { const land = floorUnder(S, h.x, Math.min(was, h.y), Math.max(was, h.y)) || (h.y > groundAt(h.x) ? { y: groundAt(h.x) } : null); if (land) { h.y = land.y; if (land.spring) h.vy = -505; else { h.on = true; h.vy = 0; h.stand = land.r ? land : null; } } }
    }
    if (h.y < 60) { h.y = 60; h.vy = Math.max(0, h.vy); }
    for (const b of S.berries) if (!b.gone && Math.abs(wrap(b.x - h.x + WW / 2, WW) - WW / 2) < 19 && Math.abs(b.y - h.y + 20) < 26) { b.gone = S.t + 14; for (let k = 0; k < 6; k++) S.sparks.push({ x: h.x + wrap(b.x - h.x + WW / 2, WW) - WW / 2, y: b.y, a: (k / 6) * TAU, life: 0.4 }); }
    for (const b of S.berries) if (b.gone && b.gone < S.t) b.gone = 0;
    for (const j of S.jellies) { j.y = j.base + Math.sin(S.t * 1.1 + j.x) * 20; const dx = wrap(j.x - h.x + WW / 2, WW) - WW / 2; if (Math.abs(dx) < 19 && h.vy > 40 && h.y > j.y - 22 && h.y < j.y + 4) { h.vy = -400; h.on = false; } }
    for (const s of S.sparks) s.life -= dt; S.sparks = S.sparks.filter((s) => s.life > 0);
  }
  function pilot(S, dt) { // the demo plays itself: run right, and jump at whatever is worth it
    const h = S.hero; S.rest -= dt; h.hold = true;
    const near = (o) => { const d = wrap(o.x - h.x + WW / 2, WW) - WW / 2; return d > 10 && d < 74; };
    const want = S.berries.some((b) => !b.gone && near(b) && b.y < h.y - 34 && b.y > h.y - 100) || S.jellies.some((j) => near(j) && j.y > h.y - 74) || FLOORS.some((f) => { const d = wrap(f.x - h.x + WW / 2, WW) - WW / 2 - f.r; return !f.spring && f.y < h.y - 20 && f.y > h.y - 82 && d > 4 && d < 40; });
    const jump = want && h.on && S.rest < 0; if (jump) S.rest = 0.5;
    return jump;
  }
  function things(S) { // every sprite in or near the view
    const list = [], h = S.hero, near = (x) => S.view.x + 160 + wrap(x - S.view.x - 160 + WW / 2, WW) - WW / 2;
    const show = (image, x, y) => { if (x > S.view.x - image.w - 8 && x < S.view.x + SW + 8 && y > S.view.y - image.h && y < S.view.y + SH) list.push({ image, x, y }); };
    for (const b of S.berries) if (!b.gone) show(berry(Math.floor(S.t * 7 + b.x) & 3), near(b.x) - 8, b.y - 9);
    for (const j of S.jellies) show(jelly(Math.floor(S.t * 5 + j.x) & 3), near(j.x) - 15, j.y - 17);
    const pose = !h.on ? (h.vy < 0 ? 6 : 7) : Math.abs(h.vx) > 20 ? Math.floor(wrap(S.stride, 6)) : 8 + (Math.floor(S.t * 2.5) & 1);
    show(hero(pose, h.left), h.x - HERO.w / 2, h.y - HERO.foot);
    for (const s of S.sparks) show(berry(2), s.x + Math.cos(s.a) * (0.4 - s.life) * 80 - 8, s.y + Math.sin(s.a) * (0.4 - s.life) * 80 - 9);
    return list;
  }

  function update(S, dt, P, I) {
    if (S.known !== known(P)) { S.tour = false; S.known = known(P); }
    if (S.card !== P.card) { S.card = P.card; if (P.card !== CARDS[0]) settle(S, lineFor(P)); }
    S.t += dt; const play = !I.auto, h = S.hero;
    if (S.tour && !play) { S.lesson += dt; let set = TOUR[0][1]; for (const [at, change] of TOUR) if (S.lesson % 50 >= at) set = change; const next = { draws: DRAWS[0], repair: true, card: CARDS[0], ...set }; if (known(next) !== known(P)) { Object.assign(P, next); S.known = known(P); sync(S, P); } }

    let go = 1, jump = false;
    if (play) {
      const { mouse, keys, pressed } = I; go = keys.has('ArrowRight') - keys.has('ArrowLeft'); jump = pressed.has('Space') || pressed.has('ArrowUp'); h.hold = keys.has('Space') || keys.has('ArrowUp');
      if (mouse.down && mouse.x < VIEW.w && mouse.y < VIEW.h) { const px = (mouse.x / VIEW.w) * SW - (h.x - S.view.x), py = (mouse.y / VIEW.h) * SH - (h.y - 20 - S.view.y); go = Math.abs(px) < 12 ? 0 : clamp(px / 40, -1, 1); const high = py < -24; jump = high && !S.high; h.hold = high; S.high = high; } else S.high = false;
    } else jump = pilot(S, dt);
    if (S.stall > 0) S.stall -= dt;
    else {
      for (let left = dt; left > 1e-6; left -= 1 / 60) { step(S, Math.min(left, 1 / 60), go, jump); jump = false; }
      S.stride += Math.abs(h.vx) * dt * 0.062;
      const ahead = h.x - 160 + (h.left ? -34 : 34) + h.vx * 0.12, up = clamp(h.y - 132, 0, WH - SH - TILE), v = S.view; v.x += (ahead - v.x) * (1 - Math.exp(-dt * 4)); v.y += (up - v.y) * (1 - Math.exp(-dt * (h.on ? 5 : 3)));
      if (h.y - v.y > 178) v.y = h.y - 178; if (h.y - v.y < 60) v.y = Math.max(0, h.y - 60);
      if (h.x > WW * 2) { const by = WW; h.x -= by; v.x -= by; S.ox -= WT; for (const p of [0, 1]) for (const b of S.blocks[p]) b.x -= by; } // the level repeats
      if (h.x < WW) { const by = WW; h.x += by; v.x += by; S.ox += WT; for (const p of [0, 1]) for (const b of S.blocks[p]) b.x += by; }

      S.wait -= dt; S.bytes = 0; S.edge = 0;
      if (P.draws === DRAWS[0] || S.wait <= 0) {
        S.wait = P.draws === DRAWS[1] ? 0.2 : 0;
        const phase = Math.floor(S.t * 7) & 3; scroll(S, P);
        if (phase !== S.phase) { S.phase = phase; for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (moving(S.ox + x, S.oy + y)) drawTile(S, S.ox + x, S.oy + y); }
        refresh(S, P, things(S)); S.last = P.draws === DRAWS[1] ? { all: S.bytes, edge: S.bytes, whole: true } : { all: S.bytes, edge: Math.min(S.edge, S.bytes) };
      }
    }
    for (const g of S.glows) g.life -= dt * 4; S.glows = S.glows.filter((g) => g.life > 0);
    S.crossX = Math.max(0, S.crossX - dt * 9); S.crossY = Math.max(0, S.crossY - dt * 9); S.copied = Math.max(0, S.copied - dt);
    S.tick += dt; while (S.tick > 1 / 60) { S.tick -= 1 / 60; S.log.push(S.stall > 0 ? { all: PORT, edge: PORT, whole: true } : S.last); if (S.log.length > 187) S.log.shift(); }
    S.say -= dt; if (S.say < 0) { S.say = 0.25; S.said = Math.round(S.log.slice(-15).reduce((sum, v) => sum + v.all, 0) / Math.min(15, S.log.length || 1)); }

    // paint tiles just outside the view before they are needed, a few per frame
    const until = performance.now() + 1.5, sx = h.left ? -1 : 1;
    for (let ring = 0; ring < 5 && performance.now() < until; ring++) for (let y = -2; y < PH + 2 && performance.now() < until; y++) { const tx = sx > 0 ? S.ox + PW + ring : S.ox - 1 - ring, ty = S.oy + y; if (ty >= 0 && ty < HT) for (let p = 0; p < (moving(tx, ty) ? 4 : 1); p++) tileOf(tx, ty, p); }
    for (let x = -1; x <= PW && performance.now() < until; x++) for (const y of [-1, PH, -2, PH + 1]) if (S.oy + y >= 0 && S.oy + y < HT) tileOf(S.ox + x, S.oy + y, S.phase);
  }

  // ---------------------------------------------------------------- the picture
  function memory(ctx, S, P) {
    const { x, y, w, h } = MEM, k = w / MW; S.map.g.putImageData(S.map.image, 0, 0);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(S.map.c, 0, 0);
    const screens = [0, 1, CLEAN].map((page) => places(S.start[page], 0, 0, PW * TILE, PH * TILE));
    ctx.fillStyle = C.bg; ctx.globalAlpha = 0.66; ctx.beginPath(); ctx.rect(0, 0, MW, MH); for (const list of screens) for (const [a, b, c, d] of list) { ctx.moveTo(a, b); ctx.lineTo(a, b + d); ctx.lineTo(a + c, b + d); ctx.lineTo(a + c, b); ctx.closePath(); } ctx.fill('evenodd');
    for (const g of S.glows) { ctx.globalAlpha = Math.min(1, g.life * 1.1) * 0.9; ctx.fillStyle = C.accent; for (const [a, b, c, d] of g.list) ctx.fillRect(a, b, c, d); }
    ctx.globalAlpha = 1; ctx.lineWidth = 3.4;
    const edge = (list, color) => { ctx.strokeStyle = color; for (const [a, b, c, d] of list) ctx.strokeRect(a + 1.5, b + 1.5, c - 3, d - 3); };
    screens.forEach((list, page) => edge(list, page === CLEAN ? C.good : C.line));
    for (const page of [0, 1]) edge(places(S.start[page], S.show.x, S.show.y, SW, SH, P.card !== CARDS[1]), C.ink);
    ctx.restore();
    ['Screen 1', 'Screen 2', 'Clean copy'].forEach((label, page) => { const big = screens[page].reduce((a, b) => (b[2] * b[3] > a[2] * a[3] ? b : a)); U.tag(ctx, x + clamp((big[0] + big[2] / 2) * k, 42, w - 42), y + clamp((big[1] + 22) * k + 8, 14, h - 10), label, page === CLEAN ? C.good : C.ink); });
  }
  function graph(ctx, S) {
    const { x, y, w, h } = GRAPH, top = y + 12, tall = h - 12, k = tall / PORT, bar = w / 187;
    ctx.fillStyle = C.bg2; ctx.fillRect(x, y, w, h);     S.log.forEach((v, i) => { const a = Math.min(tall, v.edge * k), b = Math.min(tall, v.all * k) - a, left = x + w - (S.log.length - i) * bar; ctx.fillStyle = C.info; ctx.fillRect(left, y + h - b, bar + 0.3, b); ctx.fillStyle = v.whole ? C.yellow : C.accent; ctx.fillRect(left, y + h - b - a, bar + 0.3, a); });
    ctx.fillStyle = C.mute; for (let i = 0; i < w; i += 8) ctx.fillRect(x + i, y + h - WHOLE * k, 4, 1);
    U.text(ctx, `${S.said.toLocaleString('en-US')} bytes for each picture`, x, y - 11, C.ink, 15); U.text(ctx, U.phone ? 'of 32,000' : 'whole screen: 32,000', x + w, y - 11, C.mute, 12.5, 'right');
  }
  function steps(ctx, x, y, label, at, flash) { // sixteen places inside a tile: only leaving it costs anything
    U.text(ctx, label, x, y - 8, C.ink, 13.5); const w = 10.4;
    for (let i = 0; i < TILE; i++) { ctx.fillStyle = i === at ? C.ink : flash ? C.accent : C.line; ctx.globalAlpha = i === at ? 1 : flash ? Math.max(0.35, flash) : 0.8; ctx.fillRect(x + i * (w + 1), y, w, 12); } ctx.globalAlpha = 1;
  }
  function draw(ctx, S, P) {
    if (S.canvas !== ctx.canvas) { S.canvas = ctx.canvas; S.synced = false; }
    if (!S.synced) { sync(S, P); S.synced = Boolean(ctx.canvas.closest?.('.demo')?.querySelector('[data-k="card"]')); }
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, U.W, H); scanOut(S, P);
    const n = clamp(Math.ceil((VIEW.w * ctx.getTransform().a) / SW), 1, 5); if (S.up.width !== SW * n) { S.up.width = SW * n; S.up.height = SH * n; }
    const g = S.up.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(S.screen.c, 0, 0, SW * n, SH * n);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(S.up, 0, 0, VIEW.w, VIEW.h);
    memory(ctx, S, P); graph(ctx, S); U.text(ctx, 'Memory: 4 planes of 64 KB', MEM.x, 17, C.ink, 14);
    steps(ctx, GRAPH.x, 452, U.phone ? 'Steps across' : 'Steps inside a tile, across', S.show.x % TILE, S.crossX); steps(ctx, GRAPH.x + 192, 452, 'and down', S.show.y % TILE, S.crossY);
    let left = GRAPH.x; for (const [color, label] of [[C.accent, 'new strip'], [C.info, U.phone ? 'sprites' : 'sprites, moving tiles'], [C.yellow, 'whole screen']]) { ctx.fillStyle = color; ctx.fillRect(left, 485, 10, 10); U.text(ctx, label, left + 15, 495, C.mute, 13); left += 30 + ctx.measureText(label).width * (U.phone ? 1.4 : 1); }
    const says = P.draws === DRAWS[1] ? ['Every picture copies the whole screen again, so the game shows about five a second.', C.bad] : !P.repair ? ['Nothing puts the background back under the sprites, so they leave their old pictures behind.', C.bad]
      : P.card === CARDS[1] ? ['This card does not wrap. When a screen crosses the end of the 64 KB, the monitor shows whatever lies behind it.', C.bad] : S.copied > 0 ? ['The end of memory: the game copies the whole screen to the other end, and stops for a moment.', C.yellow]
        : ['The view slides through a picture that is already there. A new strip is drawn only when it enters another tile.', C.good];
    U.captions = [{ caption: says[0], color: says[1] }];
  }

  const layer = (w, h) => { const c = surface(w, h), g = c.getContext('2d'), image = g.createImageData(w, h); return { c, g, image, px: new Uint32Array(image.data.buffer) }; };
  define('ega-smooth-scrolling', {
    h: H,
    fidelity: 'model',
    params: [
      { k: 'draws', label: 'What gets drawn', type: 'select', options: DRAWS, v: DRAWS[0] },
      { k: 'card', label: 'The video card', type: 'select', options: CARDS, v: CARDS[0] },
      { k: 'repair', label: 'Put the background back under sprites', type: 'bool', v: true },
    ],
    play: { controls: 'arrows to run, Space to jump, or press where to go', tap: 'Pointer' },
    hint: 'Run with the arrow keys and jump with Space. On a phone, press to the left or right of the hero, and above it to jump. On the right is all the video memory of the card. The game keeps three screens in it: two that take turns on the monitor, and a clean copy without sprites. The white frame is what the monitor reads. As you run, the frame slides, and the red strip is the only part of the level that is drawn. Old pieces of the level stay behind in the memory until something is drawn over them.',
    modelNote: 'A model of the way Keen Dreams scrolls, after its released source: 64 KB of addresses with four planes, lines of 64 bytes, three screens of 21 by 14 tiles. The game reads its picture from this memory. Bytes are counted for whole blocks and tiles. Five pictures a second for full redraws follows Fabien Sanglard’s estimate. The length of the pause in the last card setting is our choice. Where two screens would flicker, the demo shows them mixed. The hero and the level are our own.',
    init(P) {
      if (!furnished) { furnished = true; furnish(); }
      const x = WW + 150, y = groundAt(x), S = { t: 0, tour: true, lesson: 0, known: known(P), card: P.card, hero: { x, y, vx: 0, vy: 0, on: true, left: false, buffer: 0, coyote: 0, hold: true, stand: null }, view: { x: x - 130, y: y - 132 }, stride: 0, rest: 0, high: false, stall: 0, copied: 0, wait: 0, tick: 0, say: 0, said: 0,
        vram: new Uint8Array(SIZE * 8), beyond: new Uint8Array(SIZE * 4), start: [0, 0, 0], ox: 0, oy: 0, shown: 0, show: { x: 0, y: 0 }, dirty: [new Uint8Array(PW * PH), new Uint8Array(PW * PH)], blocks: [[], []], fresh: [false, false], phase: 0, bytes: 0, edge: 0, last: { all: 0, edge: 0 }, log: [], glows: [], sparks: [], crossX: 0, crossY: 0, map: layer(MW, MH), screen: layer(SW, SH), up: surface(SW, SH) };
      S.rgb = S.map.px; noise(S.vram, S.rgb); noise(S.beyond, new Uint32Array(S.beyond.length));
      S.berries = []; for (const f of FLOORS) if (f.spring) for (const up of [70, 104, 138]) S.berries.push({ x: f.x + up * 0.3, y: f.y - up, gone: 0 }); else for (const q of [-0.5, 0, 0.5]) S.berries.push({ x: f.x + q * f.r, y: f.y - 18, gone: 0 });
      for (let i = 0; i < 26; i++) { const bx = Math.floor((i + 0.5) * (WW / 26)); S.berries.push({ x: bx, y: groundAt(bx) - (i % 3 ? 18 : 62), gone: 0 }); }
      S.jellies = [420, 1010, 1430, 1820, 2380, 2780].map((jx) => ({ x: jx, base: groundAt(jx) - 60, y: 0 }));
      settle(S, P.card === CARDS[0] ? 912 : lineFor(P)); return S;
    },
    update, draw,
  });
})();
