// Sega Saturn's quads: a flight over flooded ruins where everything solid is a sprite pulled to four corners.
// The list of sprites of any frame can be stopped, wound back and bent by hand.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const TAU = Math.PI * 2;
  const SW = 320, SH = 224, ZOOM = 2, VIEW = SH * ZOOM, H = 548;
  const FOCAL = 250, HORIZON = 82, NEAR = 1.2, FAR = 118;
  const SPRITE = { x: 0, y: VIEW + 4, s: 96 }, LIST = { x: 106, y: VIEW + 30, w: 420, h: 68 }, BUTTON = { x: 538, y: VIEW + 4, w: 102, h: 96 };
  const SEE = ['Half transparent', 'Mesh: every other pixel', 'Solid'], WITH = ['Bent sprites, far to near', 'Triangles and a depth buffer'];
  const SHOW = ['The picture', 'Writes per pixel'];
  const wrap = (v, n) => ((v % n) + n) % n;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const pack = (r, g, b) => (0xff000000 | ((b & 248) << 16) | ((g & 248) << 8) | (r & 248)) >>> 0;
  const byte = (v) => clamp(Math.round(v), 0, 255);
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  const ramp = (stops, t) => { const k = clamp(t, 0, 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(k)); return blend(stops[i], stops[i + 1], k - i); };

  // ---------------------------------------------------------------- the sprites, painted once
  const textures = {};
  function paint(name, w, h, color) {
    const px = new Uint32Array(w * h), sum = [0, 0, 0]; let n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = color(x, y, (x + 0.5) / w, (y + 0.5) / h); if (!c) continue;
      px[y * w + x] = pack(...c.map(byte)); sum.forEach((_, i) => { sum[i] += c[i]; }); n++;
    }
    const canvas = surface(w, h), g = canvas.getContext('2d'), image = g.createImageData(w, h);
    new Uint32Array(image.data.buffer).set(px); g.putImageData(image, 0, 0);
    textures[name] = { name, w, h, px, canvas, mean: sum.map((v) => v / n) };
  }
  const HAZE = hex('#f7dcb4'), SKY = ['#2f6fc6', '#4b97da', '#86c5e6', '#cfe3dc', '#f7dcb4'].map(hex);
  const SAND = ['#6f4a3a', '#a87450', '#d0a06c', '#ecc88e', '#ffe9b8'].map(hex), MOSS = ['#2c5a3a', '#4f8a45', '#92b85a'].map(hex);
  const grit = (x, y, s) => U.vnoise(x * 0.35, y * 0.35, s) * 0.6 + U.hash(x, y, s) * 0.4;

  function paintAll() {
    // blocks of stone, lit along the top edge
    const masonry = (x, y, bw, bh, s) => {
      const row = Math.floor(y / bh), off = row & 1 ? bw / 2 : 0, bx = wrap(x + off, bw), by = wrap(y, bh), id = U.hash(Math.floor((x + off) / bw), row, s);
      let v = 0.5 + id * 0.16 + (grit(x, y, s) - 0.5) * 0.28;
      if (by === 0 || bx === 0) v = 0.16; else if (by === 1 || bx === 1) v += 0.2; else if (by === bh - 1 || bx === bw - 1) v -= 0.16;
      return v;
    };
    paint('stone', 32, 32, (x, y) => ramp(SAND, masonry(x, y, 16, 8, 3)));
    paint('mossy', 32, 32, (x, y) => { const edge = 13 + U.vnoise(x * 0.4, 1, 5) * 12; return y > edge ? ramp(MOSS, grit(x, y, 4) - (y - edge) * 0.012) : ramp(SAND, masonry(x, y, 16, 8, 9)); });
    paint('shaft', 32, 64, (x, y, u, v) => {
      const f = wrap(u * 4, 1), flute = Math.sin(f * Math.PI), band = y < 3 || y > 60 || Math.abs(y - 31) < 2;
      if (band) return ramp([hex('#8a4a2c'), hex('#e0953c'), hex('#ffe08a')], 0.3 + 0.6 * (1 - Math.abs(wrap(y, 31) - 1) / 3) - 0.2 * f);
      const crack = Math.abs(x - 14 - Math.sin(y * 0.4) * 3 - U.hash(y, 1, 2) * 2) < 0.8 && y > 12 && y < 27;
      return ramp(SAND, crack ? 0.1 : 0.34 + flute * 0.42 + (grit(x, y, 6) - 0.5) * 0.24 - (v > 0.5 ? 0.04 : 0));
    });
    paint('capital', 32, 32, (x, y, u, v) => {
      const p = wrap(u * 4, 1) - 0.5, leaf = Math.abs(p) < 0.42 * Math.sqrt(1 - Math.min(1, Math.abs(v - 0.55) * 1.7));
      if (v < 0.16) return ramp([hex('#a35a24'), hex('#ffd36a')], 1 - v * 4);
      if (!leaf) return hex('#7a3b34');
      return Math.abs(p) < 0.07 ? hex('#ffe9a0') : ramp([hex('#12605f'), hex('#25a39a'), hex('#8fe0c0')], 0.9 - v * 0.8 + p * 0.6);
    });
    paint('frieze', 64, 32, (x, y, u) => {
      if (y < 4 || y > 27) return ramp(SAND, y === 0 || y === 28 ? 0.95 : y === 3 || y === 31 ? 0.12 : 0.62 + (grit(x, y, 7) - 0.5) * 0.2);
      const cx = wrap(x, 16) - 8, cy = y - 16, r = Math.hypot(cx, cy);
      if (r < 2.4) return hex('#ffe9a0'); if (r < 4.6) return hex('#c33a2c'); if (r < 6) return hex('#ffd36a');
      const wave = Math.sin((x / 16) * TAU + Math.PI / 2) * 8;
      if (Math.abs(cy - wave) < 1.6) return hex('#ffcf6a');
      return ramp([hex('#0f4f63'), hex('#1d8a94')], 0.4 + grit(x, y, 8) * 0.5 + u * 0.05);
    });
    paint('wedge', 32, 32, (x, y, u, v) => {
      if (x < 1 || x > 30) return hex('#6f4a3a');
      if (v < 0.2) return ramp([hex('#c33a2c'), hex('#ff8a5a')], 1 - v * 4);
      if (v < 0.28) return hex('#ffe08a');
      if (v > 0.86) return ramp([hex('#e0953c'), hex('#ffe08a')], (v - 0.86) * 7);
      const e = Math.hypot((u - 0.5) * 1.25, (v - 0.57) * 1.6); // an eye carved in every stone
      if (e < 0.1) return hex('#123a4a'); if (e < 0.19) return hex('#2fb0a6'); if (Math.abs(e - 0.3) < 0.035) return hex('#8a4a2c');
      return ramp(SAND, 0.62 + (grit(x, y, 11) - 0.5) * 0.3 + (x < 3 ? 0.2 : x > 28 ? -0.2 : 0));
    });
    paint('ruin', 64, 64, (x, y) => {
      const wx = wrap(x, 32) - 16, wy = y - 34, arch = Math.abs(wx) < 8 && wy > -10 && y < 58 && (wy > 0 || Math.hypot(wx, wy) < 8 + 0.5);
      const ivy = U.vnoise(x * 0.16, y * 0.09, 21) + U.hash(x, y, 22) * 0.2 - y * 0.006 > 0.72;
      if (ivy) return ramp(MOSS, U.hash(x, y, 23) * 0.9 + (U.hash(x, y - 1, 23) > 0.6 ? 0.2 : 0));
      if (arch) return ramp([hex('#2a2540'), hex('#5a4660')], (y - 26) / 32 + (wx < -5 ? 0.3 : 0));
      if (Math.abs(wx) < 10 && y > 24 && y < 60 && (wy > 0 || Math.hypot(wx, wy) < 11)) return ramp(SAND, 0.92);
      return ramp(SAND, masonry(x, y, 16, 8, 15) - 0.06);
    });
    // stained glass
    paint('glass', 32, 32, (x, y) => {
      const cx = wrap(x, 16) - 7.5, cy = wrap(y, 16) - 7.5, d = Math.abs(cx) + Math.abs(cy);
      if (d > 6.6 && d < 8.4) return hex('#fff2c8');
      const k = (Math.floor(x / 16) + Math.floor(y / 16)) & 1;
      return ramp(d <= 7 ? [[255, 92, 120], [255, 196, 120]] : k ? [[40, 220, 220], [120, 255, 220]] : [[120, 110, 255], [190, 160, 255]], 0.5 - cy * 0.06);
    });
    // the ray and its rider
    const HIDE = ['#27506e', '#4c8fae', '#d8f0ee', '#ffffff'].map(hex), EMBER = ['#b5361f', '#ff7a2a', '#ffc24a'].map(hex);
    paint('wing', 32, 32, (x, y, u, v) => {
      const rib = Math.abs(wrap(u * 3 + v * 0.4, 1) - 0.5) < 0.07;
      if (v < 0.2) return ramp(EMBER, 1 - v * 3 + (grit(x, y, 31) - 0.5) * 0.3);
      if (v > 0.82 && wrap(x + (v > 0.9 ? 0 : 2), 8) < (0.98 - v) * 40) return ramp(EMBER, 0.4);
      const spot = Math.hypot(wrap(u * 2, 1) - 0.5, (v - 0.56) * 1.4);
      if (spot < 0.13) return ramp(EMBER, 0.85); if (spot < 0.21) return HIDE[0];
      return ramp(HIDE, 0.94 - v * 0.36 - (rib ? 0.22 : 0) + (grit(x, y, 32) - 0.5) * 0.12);
    });
    paint('belly', 16, 16, (x, y, u, v) => ramp([hex('#5b86a4'), hex('#a8d2dc')], 0.7 - v * 0.5 + (grit(x, y, 33) - 0.5) * 0.3));
    paint('back', 32, 32, (x, y, u, v) => {
      const m = Math.abs(u - 0.5);
      if (m < 0.05) return ramp(EMBER, 0.95); if (m < 0.16 - wrap(v * 4, 1) * 0.1) return ramp(EMBER, 0.45);
      return ramp(HIDE, 0.98 - m * 0.9 + (grit(x, y, 34) - 0.5) * 0.12);
    });
    paint('tail', 16, 32, (x, y) => (wrap(y, 8) < 3 ? ramp(EMBER, 0.6) : ramp(HIDE, 0.85 - Math.abs(x - 7.5) * 0.05)));
    paint('coat', 16, 16, (x, y) => (y > 11 ? hex('#ffd36a') : Math.abs(x - 7.5) < 1 ? hex('#ffe9a0') : ramp([hex('#451b52'), hex('#8a3a86')], 0.8 - y * 0.05 + (grit(x, y, 35) - 0.5) * 0.3)));
    paint('head', 16, 16, (x, y) => (y < 10 ? ramp([hex('#2a1838'), hex('#5a3560')], 0.8 - y * 0.06 + (x % 4 === 0 ? 0.25 : 0)) : hex('#e8a878')));
    paint('scarf', 16, 16, (x, y) => (wrap(x, 8) < 2 ? hex('#ffe08a') : ramp([hex('#a81f2c'), hex('#ff5a4e')], 0.7 + (grit(x, y, 36) - 0.5) * 0.5)));
    paint('shade', 8, 8, (x, y) => [10, 46, 66]);
    paint('foam', 32, 16, (x, y, u, v) => { const n = U.vnoise(x * 0.5, y * 0.5, 41) + U.hash(x, y, 42) * 0.3, e = Math.abs(v - 0.5) * 2; return n > 0.42 + e * 0.5 ? ramp([hex('#9fe6e0'), [255, 255, 255]], n) : null; });
    paint('ring', 32, 32, (x, y, u, v) => { const r = Math.hypot(u - 0.5, v - 0.5) * 2, n = U.hash(x, y, 43); return Math.abs(r - 0.86) < 0.09 - n * 0.05 || Math.abs(r - 0.6) < 0.05 - n * 0.05 ? [235, 255, 250] : null; });
    paint('bird', 16, 16, (x, y, u, v) => (v > 0.25 + u * 0.35 && v < 0.75 - u * 0.12 ? (u > 0.75 ? hex('#33404e') : [255, 255, 255]) : null));
    paint('orb', 16, 16, (x, y) => { const d = Math.abs(x - 7.5) + Math.abs(y - 7.5); if (d > 7.6) return null; return d > 5.8 ? hex('#a85a10') : x + y < 14 ? (x > y ? hex('#fff6c4') : hex('#ffdf6a')) : x > y ? hex('#ffb63a') : hex('#e8842a'); });
    paint('stern', 32, 32, (x, y) => { // the great stone faces
      const m = Math.abs(x - 15.5), eye = Math.hypot((m - 7) * 0.8, (y - 12) * 1.5);
      if (y < 5) return ramp([hex('#12605f'), hex('#25a39a')], wrap(x, 4) / 4);
      if (eye < 2) return hex('#fff2a0'); if (eye < 5) return hex('#4a3040'); if (Math.abs(y - 7 - m * 0.12) < 1 && m > 2 && m < 12) return hex('#6f4a3a');
      if (m < 2.5 && y < 21) return ramp(SAND, m < 1 ? 0.98 : 0.45); if (y > 23 && y < 26 && m < 7) return hex('#7a3b34');
      return ramp(SAND, 0.74 - m * 0.018 + (grit(x, y, 51) - 0.5) * 0.2);
    });
  }

  // the two flat layers that the second video chip draws behind the sprites
  const planes = { sky: null, water: null, tint: null };
  function paintPlanes() {
    const w = 640, sky = new Uint32Array(w * HORIZON);
    for (let y = 0; y < HORIZON; y++) for (let x = 0; x < w; x++) {
      const v = y / (HORIZON - 1); let c = ramp(SKY, v ** 1.25);
      const cloud = (seed, base, size, tall) => { // heaps of cloud with flat feet
        let top = 0; for (let k = 0; k < 9; k++) { const cx = wrap(U.hash(k, seed, 1) * w - x + w / 2, w) - w / 2, r = size * (0.5 + U.hash(k, seed, 2)), d = 1 - (cx / r) ** 2; if (d > 0) top = Math.max(top, Math.sqrt(d) * r * tall); }
        top *= 0.8 + 0.4 * U.vnoise(x * 0.12 + 0.01, seed, 3) * (0.7 + 0.6 * U.vnoise(x * 0.33, seed, 4));
        const up = base - y; if (up < 0 || up > top) return;
        const lit = up / Math.max(8, top) + (U.vnoise(x * 0.13, y * 0.2, seed) - 0.5) * 0.6 + (((x + y) & 1) - 0.5) * 0.05;
        c = blend(c, ramp([[206, 176, 190], [244, 206, 188], [255, 238, 208], [255, 252, 240]], Math.floor(clamp(lit, 0, 0.99) * 6) / 5), 0.94);
      };
      cloud(3, 74, 74, 0.52); cloud(7, 90, 46, 0.5);
      const hill = 9 + 9 * U.vnoise(x * 0.025, 0, 9) + (wrap(x, 160) < 34 ? 10 - Math.abs(wrap(x, 160) - 17) * 0.4 : 0) + (wrap(x, 213) < 9 ? 16 : 0);
      if (HORIZON - y < hill) c = blend([126, 168, 190], HAZE, 0.35 + (y / HORIZON) * 0.3);
      sky[y * w + x] = pack(...c.map(byte));
    }
    planes.sky = { w, px: sky };
    // the water is a repeating picture of 16 tones; every line of the screen gets its own set of colors
    const n = 128, px = new Uint8Array(n * n);
    const swell = (x, y) => { let best = 9, next = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const gx = Math.floor(x / 16) + i, gy = Math.floor(y / 16) + j, wx = wrap(gx, 8), wy = wrap(gy, 8), d = Math.hypot(gx + U.hash(wx, wy, 61) - x / 16, gy + U.hash(wx, wy, 62) - y / 16); if (d < best) { next = best; best = d; } else if (d < next) next = d; } return next - best; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const web = swell(x, y), tile = (Math.floor(x / 32) + Math.floor(y / 32)) & 1, joint = wrap(x, 32) < 1 || wrap(y, 32) < 1;
      let v = 4 + tile * 3 - (joint ? 3 : 0) + (U.hash(x, y, 63) > 0.8 ? 1 : 0); if (web < 0.07) v = 14; else if (web < 0.15) v += 3;
      px[y * n + x] = clamp(v, 0, 15);
    }
    planes.water = { n, px };
    planes.tint = Array.from({ length: SH }, (_, y) => {
      const z = (4 * FOCAL) / Math.max(1, y - HORIZON), far = 1 - Math.exp(-z / 46);
      return Int32Array.from({ length: 16 }, (_, i) => { const deep = ramp(['#0a5a78', '#0f7f96', '#23a7a8', '#58ccba', '#e8fff0'].map(hex), i / 15); return pack(...blend(deep, ramp([hex('#8fd0d6'), HAZE], far), far * 0.94).map(byte)); });
    });
  }

  // ---------------------------------------------------------------- the drawing chip
  const frame = { image: null, px: null, bits: null, count: new Uint16Array(SW * SH), owner: new Int16Array(SW * SH), depth: new Float32Array(SW * SH), dots: 0 };
  const soft = (r, g, b, below) => pack((r + (below & 255)) >> 1, (g + ((below >> 8) & 255)) >> 1, (b + ((below >> 16) & 255)) >> 1);

  // One bent sprite: walk down its left and right edges together and plot a line of texels between the two points.
  // A diagonal step would leave a hole, so the pixel beside it is plotted too. note: remember how often a pixel was hit, and by whom.
  function bend(q, id, see, px, count, owner, note = true) {
    const { p, tex, tint } = q, [ax, ay, bx, by, cx, cy, dx, dy] = p.map(Math.round);
    if (Math.max(ax, bx, cx, dx) < 0 || Math.min(ax, bx, cx, dx) >= SW || Math.max(ay, by, cy, dy) < 0 || Math.min(ay, by, cy, dy) >= SH) return 0;
    const rows = Math.max(Math.abs(dx - ax), Math.abs(dy - ay), Math.abs(cx - bx), Math.abs(cy - by)), { w, h } = tex, src = (tex.bits ||= new Int32Array(tex.px.buffer)), clear = Boolean(q.see) && see === 0, mesh = Boolean(q.see) && see === 1;
    let dots = 0;
    for (let i = 0; i <= rows; i++) {
      const k = rows ? i / rows : 0;
      let x = Math.round(ax + (dx - ax) * k), y = Math.round(ay + (dy - ay) * k);
      const x1 = Math.round(bx + (cx - bx) * k), y1 = Math.round(by + (cy - by) * k);
      if ((x < 0 && x1 < 0) || (x >= SW && x1 >= SW) || (y < 0 && y1 < 0) || (y >= SH && y1 >= SH)) continue;
      const lx = Math.abs(x1 - x), ly = Math.abs(y1 - y), sx = x1 < x ? -1 : 1, sy = y1 < y ? -1 : 1, len = Math.max(lx, ly), line = Math.min(h - 1, Math.floor((i / (rows + 1)) * h)) * w;
      let r = tint[0] + (tint[9] - tint[0]) * k, g = tint[1] + (tint[10] - tint[1]) * k, b = tint[2] + (tint[11] - tint[2]) * k;
      const n = len || 1, rr = (tint[3] + (tint[6] - tint[3]) * k - r) / n, gg = (tint[4] + (tint[7] - tint[4]) * k - g) / n, bb = (tint[5] + (tint[8] - tint[5]) * k - b) / n, du = w / (len + 1);
      let slip = len >> 1;
      const steep = lx <= ly, short = steep ? lx : ly, at0 = steep ? y : x, way = steep ? sy : sx, size = steep ? SH : SW;
      // start at the edge of the screen and stop at the other one
      const from = Math.min(len, Math.max(0, (way > 0 ? -at0 : at0 - size + 1) - 1)), to = Math.min(len, (way > 0 ? size - at0 : at0 + 1));
      if (from > 0) { const turns = Math.max(0, Math.ceil((from * short - slip) / n)); slip += turns * len - from * short; if (steep) { y += sy * from; x += sx * turns; } else { x += sx * from; y += sy * turns; } r += rr * from; g += gg * from; b += bb * from; }
      for (let j = from; j <= to; j++) {
        const texel = src[line + ((j * du) | 0)], X = x, Y = y;
        let hx = x, hy = y, hole = false;
        slip -= short; if (slip < 0) { slip += len; hole = j < len; if (steep) x += sx; else y += sy; }
        if (steep) { y += sy; hy = y; } else { x += sx; hx = x; }
        if (texel !== 0) {
          let tr = (texel & 255) + r, tg = ((texel >> 8) & 255) + g, tb = ((texel >> 16) & 255) + b;
          tr = tr < 0 ? 0 : tr > 255 ? 255 : tr; tg = tg < 0 ? 0 : tg > 255 ? 255 : tg; tb = tb < 0 ? 0 : tb > 255 ? 255 : tb;
          const solid = 0xff000000 | ((tb & 248) << 16) | ((tg & 248) << 8) | (tr & 248);
          if (X >= 0 && X < SW && Y >= 0 && Y < SH && !(mesh && (X + Y) & 1)) { const at = Y * SW + X; dots++; px[at] = clear ? soft(tr, tg, tb, px[at]) : solid; if (note) { count[at]++; owner[at] = id; } }
          if (hole && hx >= 0 && hx < SW && hy >= 0 && hy < SH && !(mesh && (hx + hy) & 1)) { const at = hy * SW + hx; dots++; px[at] = clear ? soft(tr, tg, tb, px[at]) : solid; if (note) { count[at]++; owner[at] = id; } }
        }
        r += rr; g += gg; b += bb;
      }
    }
    return dots;
  }

  // The same four corners as two triangles: each pixel asks once which texel it shows, and a depth buffer decides who is in front.
  function split(q, id, see, { px, count, owner, depth }) {
    const { p, w, tex, tint } = q, mode = q.see ? see : 2; let dots = 0;
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      const x = [a, b, c].map((i) => p[i * 2] + 0.01), y = [a, b, c].map((i) => p[i * 2 + 1] + 0.01), area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
      if (Math.abs(area) < 0.01) continue;
      const near = [a, b, c].map((i) => 1 / w[i]), us = [a, b, c].map((i) => (i === 1 || i === 2 ? 1 : 0)), vs = [a, b, c].map((i) => (i > 1 ? 1 : 0));
      for (let Y = Math.max(0, Math.ceil(Math.min(...y))); Y <= Math.min(SH - 1, Math.floor(Math.max(...y))); Y++) {
        let from = 1e9, to = -1e9;
        for (let e = 0; e < 3; e++) { const f = (e + 1) % 3; if (y[e] <= Y === y[f] <= Y) continue; const at = x[e] + ((Y - y[e]) / (y[f] - y[e])) * (x[f] - x[e]); from = Math.min(from, at); to = Math.max(to, at); }
        for (let X = Math.max(0, Math.ceil(from)); X < Math.min(SW, to); X++) {
          const k1 = ((X - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (Y - y[0])) / area, k2 = ((x[1] - x[0]) * (Y - y[0]) - (X - x[0]) * (y[1] - y[0])) / area, k0 = 1 - k1 - k2;
          const z = k0 * near[0] + k1 * near[1] + k2 * near[2], at = Y * SW + X; if (z < depth[at]) continue;
          const u = (k0 * us[0] * near[0] + k1 * us[1] * near[1] + k2 * us[2] * near[2]) / z, v = (k0 * vs[0] * near[0] + k1 * vs[1] * near[1] + k2 * vs[2] * near[2]) / z;
          const texel = tex.px[Math.min(tex.h - 1, Math.max(0, (v * tex.h) | 0)) * tex.w + Math.min(tex.w - 1, Math.max(0, (u * tex.w) | 0))];
          if (!texel || (mode === 1 && (X + Y) & 1)) continue;
          const mixed = (i) => k0 * tint[a * 3 + i] + k1 * tint[b * 3 + i] + k2 * tint[c * 3 + i], r = clamp((texel & 255) + mixed(0), 0, 255), g = clamp(((texel >> 8) & 255) + mixed(1), 0, 255), bl = clamp(((texel >> 16) & 255) + mixed(2), 0, 255);
          px[at] = mode === 0 ? soft(r, g, bl, px[at]) : pack(r, g, bl); if (mode !== 0) depth[at] = z; count[at]++; owner[at] = id; dots++;
        }
      }
    }
    return dots;
  }

  function backdrop(S) {
    const { px, bits } = frame, { sky, water, tint } = planes, shift = Math.floor(S.eye.x * 3 + S.z * 0.02);
    for (let y = 0; y < HORIZON; y++) { const row = y * sky.w, from = wrap(shift, sky.w), first = Math.min(SW, sky.w - from); px.set(sky.px.subarray(row + from, row + from + first), y * SW); if (first < SW) px.set(sky.px.subarray(row, row + SW - first), y * SW + first); }
    for (let y = HORIZON; y < SH; y++) {
      const z = (S.eye.y * FOCAL) / (y - HORIZON + 0.5), colors = tint[y], step = (z / FOCAL) * 19, n = water.n - 1, wave = Math.sin(z * 0.9 + S.t * 1.9) * 2.4 / (1 + z * 0.05);
      const v = (Math.floor((z + S.z) * 19 + wave) & n) * water.n; let u = S.eye.x * 19 - step * SW * 0.5 + wave + S.t * 3 + 6400;
      for (let x = 0, at = y * SW; x < SW; x++, u += step) bits[at + x] = colors[water.px[v + (u & n)]];
    }
  }

  // ---------------------------------------------------------------- the ruins: short pieces, because a sprite too near to draw is dropped whole
  const LIGHT = { front: [0, -4, -6], sun: [26, 18, 2], dark: [-78, -62, -26], top: [34, 30, 18], under: [-96, -76, -36] };
  const PITCH = 9;
  function world() {
    const rows = [];
    const build = (n) => {
      const list = [], z0 = n * PITCH, add = (name, pts, tint, o) => list.push({ tex: textures[name], pts, tint, ...o });
      const box = (x, y, z, w, h, d, name, o = {}) => {
        const l = x - w / 2, r = x + w / 2, f = z - d / 2, b = z + d / 2, t = y + h, low = (c) => (o.wet ? [c, c, c.map((v) => v - 34), c.map((v) => v - 34)] : [c, c, c, c]);
        add(name, [l, t, f, r, t, f, r, y, f, l, y, f], low(LIGHT.front)); // the side that faces the eye
        if (x > 0) add(name, [l, t, b, l, t, f, l, y, f, l, y, b], low(LIGHT.dark)); else add(name, [r, t, f, r, t, b, r, y, b, r, y, f], low(LIGHT.sun));
        if (o.under) add(name, [l, y, f, r, y, f, r, y, b, l, y, b], low(LIGHT.under));
        if (o.lid) add(name, [l, t, b, r, t, b, r, t, f, l, t, f], low(LIGHT.top));
      };
      for (const side of [-1, 1]) {
        const seed = n * 2 + (side > 0 ? 1 : 0), x = side * 8.4, broken = U.hash(seed, 3) < 0.16, tall = broken ? 2.2 + U.hash(seed, 4) * 2.6 : 7.4;
        box(x, -0.3, z0, 2.5, 1.5, 2.5, 'mossy', { wet: true, lid: true });
        const sides = 6, rad = 0.86;
        for (let k = 0; k < sides; k++) {
          const a = (k / sides) * TAU + 0.3, b = ((k + 1) / sides) * TAU + 0.3, m = (a + b) / 2, nx = Math.cos(m), nz = Math.sin(m);
          if (nz > 0.45 || nx * side > 0.75) continue; // never seen from the water
          const shine = (q) => { const v = clamp(-Math.cos(q) * -0.75 - Math.sin(q) * 0.45, -1, 1); return v > 0 ? LIGHT.sun.map((c) => c * v) : LIGHT.dark.map((c) => c * -v); };
          for (let part = 0; part < 2; part++) {
            const y0 = 1.2 + ((tall - 1.2) * part) / 2, y1 = 1.2 + ((tall - 1.2) * (part + 1)) / 2, r0 = rad * (1 - part * 0.06), r1 = rad * (0.94 - part * 0.06), up = broken && part ? U.hash(seed, k) * 0.7 : 0, up2 = broken && part ? U.hash(seed, k + 1) * 0.7 : 0;
            const pt = (q, y, r) => [x + Math.cos(q) * r, y, z0 + Math.sin(q) * r];
            add('shaft', [...pt(a, y1 + up, r1), ...pt(b, y1 + up2, r1), ...pt(b, y0, r0), ...pt(a, y0, r0)], [shine(a), shine(b), shine(b), shine(a)]);
          }
        }
        if (!broken) box(x, 7.4, z0, 2.4, 1.1, 2.4, 'capital', { under: true });
        const beam = !broken && U.hash(seed + 2, 3) >= 0.16 && U.hash(seed, 6) > 0.12;
        if (beam) for (const half of [0, 1]) { // the beam to the next column, in two sprites
          const za = z0 + (half * PITCH) / 2, zb = za + PITCH / 2, inner = x - side * 1.1, c = side > 0 ? LIGHT.dark : LIGHT.sun;
          add('frieze', side > 0 ? [inner, 10.4, zb, inner, 10.4, za, inner, 8.5, za, inner, 8.5, zb] : [inner, 10.4, za, inner, 10.4, zb, inner, 8.5, zb, inner, 8.5, za], [c, c, c, c]);
          add('stone', [inner, 8.5, za, x + side * 1.1, 8.5, za, x + side * 1.1, 8.5, zb, inner, 8.5, zb], Array(4).fill(LIGHT.under));
        }
        // the city behind the columns
        const far = side * (17 + U.hash(seed, 8) * 5), high = 5 + U.hash(seed, 9) ** 2 * 17;
        box(far, -0.5, z0 + 3, 8, high, 7, high > 8 ? 'ruin' : 'mossy');
        if (high > 14) box(far, high - 0.5, z0 + 3, 5, 5, 4.6, 'capital');
      }
      const kind = wrap(n, 12);
      if (kind === 5 || kind === 11) { // an arch over the water, half of them with a curtain of glass
        const R = 6.6, T = 9.4, y0 = 2.6, parts = 9, at = (a, r) => [Math.cos(a) * r, y0 + Math.sin(a) * r];
        for (let k = 0; k < parts; k++) {
          const a = Math.PI - (k / parts) * Math.PI, b = Math.PI - ((k + 1) / parts) * Math.PI, [x1, y1] = at(a, T), [x2, y2] = at(b, T), [x3, y3] = at(b, R), [x4, y4] = at(a, R), z = z0 - 1.6, e = z0 + 1.6;
          add('wedge', [x1, y1, z, x2, y2, z, x3, y3, z, x4, y4, z], Array(4).fill(LIGHT.front));
          const c = LIGHT.under.map((v, i) => v * 0.7 + (Math.cos(a) < 0 ? 0 : LIGHT.sun[i] * 1.6)); add('stone', [x4, y4, z, x3, y3, z, x3, y3, e, x4, y4, e], Array(4).fill(c));
        }
        for (const side of [-1, 1]) box(side * 8, -0.4, z0, 2.9, 3, 3.2, 'mossy', { wet: true });
        if (kind === 5) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) add('glass', null, Array(4).fill([0, 0, 0]), { see: true, curtain: [i, j], z: z0 });
      }
      if (kind === 8 || kind === 2) { // a stone face standing in the water
        const x = (U.hash(n, 12) < 0.5 ? -1 : 1) * 2.7; list.block = { x, z: z0, r: 1.5 };
        box(x, -0.4, z0, 2.9, 1, 2.9, 'mossy', { wet: true, lid: true }); box(x, 0.6, z0, 2.3, 2.7, 2.3, 'stern', { lid: true }); box(x, 3.3, z0, 2.8, 0.6, 2.8, 'capital', { lid: true });
        add('ring', [x - 3, 0.03, z0 + 3, x + 3, 0.03, z0 + 3, x + 3, 0.03, z0 - 3, x - 3, 0.03, z0 - 3], Array(4).fill([0, 0, 0]), { see: true, sink: 4 });
      }
      list.orbs = [];
      const lane = Math.floor(n / 6); if (wrap(n, 6) > 0 && wrap(n, 6) < 5) { const a = wrap(n, 6) / 5; for (let k = 0; k < 2; k++) list.orbs.push({ x: Math.sin(a * Math.PI + k * 0.2 + lane) * 3.6, y: 1.6 + 1.7 * Math.sin((a + k * 0.1) * Math.PI) * (U.hash(lane, 14) > 0.4 ? 1 : 0.2), z: z0 + (k * PITCH) / 2 }); }
      return list;
    };
    return (n) => { const known = rows.find((r) => r.n === n); if (known) return known.list; const list = build(n); rows.push({ n, list }); if (rows.length > 40) rows.shift(); return list; };
  }

  // ---------------------------------------------------------------- one frame's list of sprites
  function gather(S) {
    const list = [], { x: ex, y: ey } = S.eye, ez = S.z;
    const put = (tex, pts, tint, o = {}) => {
      const p = new Array(8), w = new Array(4); let mean = 0;
      for (let i = 0; i < 4; i++) { const z = pts[i * 3 + 2] - ez; if (z < NEAR) return; w[i] = z; mean += z / 4; p[i * 2] = SW / 2 + ((pts[i * 3] - ex) * FOCAL) / z; p[i * 2 + 1] = HORIZON - ((pts[i * 3 + 1] - ey) * FOCAL) / z; }
      if (mean > FAR) return;
      if (Math.max(p[0], p[2], p[4], p[6]) < 0 || Math.min(p[0], p[2], p[4], p[6]) > SW || Math.max(p[1], p[3], p[5], p[7]) < 0 || Math.min(p[1], p[3], p[5], p[7]) > SH) return;
      if (o.cull !== false && (p[4] - p[0]) * (p[7] - p[3]) - (p[5] - p[1]) * (p[6] - p[2]) <= 0) return;
      const far = clamp(1 - Math.exp(-((mean / 72) ** 2)), 0, 0.93), colors = new Float32Array(12);
      for (let i = 0; i < 4; i++) for (let c = 0; c < 3; c++) colors[i * 3 + c] = tint[i][c] * (1 - far) + (HAZE[c] - tex.mean[c]) * far;
      list.push({ tex, p, w, tint: colors, see: o.see, order: mean + (o.sink || 0), part: o.part });
    };
    const first = Math.floor(ez / PITCH), last = Math.ceil((ez + FAR) / PITCH), plain = Array(4).fill([0, 0, 0]);
    for (let n = first; n <= last; n++) {
      const row = S.rows(n);
      for (const q of row) {
        if (!q.curtain) { put(q.tex, q.pts, q.tint, q); continue; }
        const [i, j] = q.curtain, pts = [], hang = (a, b) => { const x = -6.6 + (13.2 * a) / 6, top = 2.6 + Math.sqrt(Math.max(0, 6.6 ** 2 - x * x)), y = lerp(top, 0.3, b / 3), push = S.ripple.z === q.z ? S.ripple.a * Math.exp(-Math.hypot(x - S.ripple.x, y - S.ripple.y) * 0.45) * Math.cos(Math.hypot(x - S.ripple.x, y - S.ripple.y) * 1.6 - S.ripple.t * 9) : 0; pts.push(x + Math.sin(S.t * 1.7 + b + a * 0.8) * 0.18 * b + push * 0.9, y + push * 0.7, q.z + Math.sin(S.t * 2.1 + a * 1.3 + b) * 0.5 + push * 1.5); };
        hang(i, j); hang(i + 1, j); hang(i + 1, j + 1); hang(i, j + 1); put(q.tex, pts, q.tint, { see: true, cull: false });
      }
      for (const o of row.orbs) { if (S.got.has(o.z)) continue; const c = Math.cos(S.t * 3 + o.z), r = 0.36; put(textures.orb, [o.x - r * c, o.y + r, o.z, o.x + r * c, o.y + r, o.z, o.x + r * c, o.y - r, o.z, o.x - r * c, o.y - r, o.z], plain, { cull: false }); }
    }
    for (let k = 0; k < 7; k++) { // gulls
      const x = Math.sin(S.t * 0.4 + k * 2.1) * 6 + (k - 3) * 1.6, y = 9 + Math.sin(S.t * 0.9 + k) * 1.4 + (k % 3), z = ez + 34 + ((k * 5) % 16) + Math.sin(S.t * 0.3 + k) * 5, f = Math.sin(S.t * 9 + k * 1.7) * 0.7;
      for (const s of [-1, 1]) put(textures.bird, [x, y, z + 0.5, x + s * 1.3, y + f, z + 0.4, x + s * 1.3, y + f, z - 0.5, x, y, z - 0.5], plain, { cull: false });
    }
    for (const w of S.wake) { const k = w.age / w.life, r = w.r * (0.4 + k), c = -40 * k; put(textures[w.ring ? 'ring' : 'foam'], [w.x - r, 0.04, w.z + r, w.x + r, 0.04, w.z + r, w.x + r, 0.04, w.z - r, w.x - r, 0.04, w.z - r], Array(4).fill([c, c, c]), { cull: false, see: k > 0.25, sink: 1 }); }
    for (const b of S.bits) { const r = 0.09 + b.life * 0.12; put(textures[b.name], [b.x - r, b.y + r, b.z, b.x + r, b.y + r, b.z, b.x + r, b.y - r, b.z, b.x - r, b.y - r, b.z], plain, { cull: false }); }
    ray(S, put);
    list.sort((a, b) => b.order - a.order);
    list.forEach((q, i) => { if (S.bent && S.bent.part === q.part && q.part) S.mark = i; });
    return list;
  }

  // The ray: wings beat by moving the corners of the sprites they are made of.
  function ray(S, put) {
    const { x, y, roll, tilt } = S.ship, z = S.z + S.ship.away, cr = Math.cos(roll), sr = Math.sin(roll), ct = Math.cos(tilt), st = Math.sin(tilt);
    const at = (...local) => { const [px, py, pz] = local.map((v) => v * 1.2), X = px * cr - py * sr, Y = px * sr + py * cr; return [x + X, y + Y * ct + pz * st, z + pz * ct - Y * st]; };
    const flat = (k) => [k * 1.1, k, k * 0.6], face = (name, a, b, c, d, tint, part, sink) => put(textures[name], [...at(...a), ...at(...b), ...at(...c), ...at(...d)], tint.map(flat), { cull: false, part, sink });
    const beat = S.beat, lift = (k) => Math.sin(beat - k * 1.5) * k * k * 0.85 + k * 0.1, SPAN = 2.3;
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const k0 = i / 3, k1 = (i + 1) / 3, edge = (k) => 0.95 - k * k * 0.9, back = (k) => -0.95 + k * 0.72, X = (k) => s * (0.32 + k * SPAN), y0 = lift(k0), y1 = lift(k1), glow = clamp((y1 - y0) * -s * 60 + 6, -60, 40), seen = S.ship.y + (y0 + y1) / 2 < S.eye.y + 0.3;
      face(seen ? 'wing' : 'belly', [X(k0), y0, edge(k0)], [X(k1), y1, edge(k1)], [X(k1), y1, back(k1)], [X(k0), y0, back(k0)], [glow, glow, glow - 14, glow - 14], `wing${s}${i}`);
    }
    face('back', [-0.42, 0.06, 1.25], [0.42, 0.06, 1.25], [0.46, 0.24, 0], [-0.46, 0.24, 0], [24, 24, 8, 8], 'back1');
    face('back', [-0.46, 0.24, 0], [0.46, 0.24, 0], [0.26, 0.06, -1.05], [-0.26, 0.06, -1.05], [8, 8, -16, -16], 'back2', -0.1);
    face('belly', [-0.46, 0.24, 0], [-0.26, 0.06, -1.05], [-0.1, -0.2, -0.8], [-0.24, -0.26, 0.2], [-30, -30, -50, -50], 'side1'); face('belly', [0.46, 0.24, 0], [0.26, 0.06, -1.05], [0.1, -0.2, -0.8], [0.24, -0.26, 0.2], [-30, -30, -50, -50], 'side2');
    for (const s of [-1, 1]) face('wing', [s * 0.2, 0.05, 1.2], [s * 0.42, 0.05, 1.2], [s * 0.5, 0.3 + 0.1 * Math.sin(beat + 1), 1.8], [s * 0.36, 0.28, 1.8], [0, 0, 20, 20], `horn${s}`);
    let a = [0, 0.06, -1]; const sway = (k) => Math.sin(beat * 0.5 - k * 0.9) * 0.18 * k - S.turn * 0.12 * k * k;
    for (let k = 1; k < 5; k++) { const b = [sway(k), 0.06 + Math.sin(beat * 0.5 - k) * 0.05 * k, -1 - k * 0.55], r0 = 0.15 - k * 0.025, r1 = r0 - 0.025; face('tail', [a[0] - r0, a[1], a[2]], [a[0] + r0, a[1], a[2]], [b[0] + r1, b[1], b[2]], [b[0] - r1, b[1], b[2]], [0, 0, -10, -10], `tail${k}`); a = b; }
    // the rider leans into the turn
    const lean = -S.turn * 0.16, px = lean * 0.5;
    face('coat', [px - 0.2, 0.86, 0.12], [px + 0.2, 0.86, 0.12], [0.26, 0.2, -0.12], [-0.26, 0.2, -0.12], [16, 16, -20, -20], 'coat', -0.55);
    face('coat', [px + 0.2, 0.86, 0.12], [px + 0.16, 0.84, 0.42], [0.2, 0.2, 0.42], [0.26, 0.2, -0.12], [-50, -50, -60, -60], 'coat2', -0.5);
    face('head', [px + lean - 0.17, 1.22, 0.2], [px + lean + 0.17, 1.22, 0.2], [px + 0.16, 0.86, 0.16], [px - 0.16, 0.86, 0.16], [20, 20, 0, 0], 'head', -0.6);
    let c = [px, 0.86, 0.05]; for (let k = 1; k < 4; k++) { const b = [px + Math.sin(S.t * 8 - k) * 0.12 * k - S.turn * 0.2 * k, 0.86 + Math.sin(S.t * 6.5 - k * 1.2) * 0.1 * k + 0.04 * k, 0.05 - k * 0.36], r = 0.09 + k * 0.015; face('scarf', [c[0] - 0.02, c[1] + r, c[2]], [b[0] + 0.02, b[1] + r, b[2]], [b[0] + 0.02, b[1] - r, b[2]], [c[0] - 0.02, c[1] - r, c[2]], [0, -14, -14, 0], `scarf${k}`, -0.7); c = b; }
    // its shadow is a see-through sprite too
    for (const s of [-1, 1]) { const X = x, w = (1.7 + Math.cos(beat) * 0.3) * s, Z = z; put(textures.shade, [X, 0.05, Z + 1.1, X + w, 0.05, Z + 0.3, X + w * 0.9, 0.05, Z - 0.3, X, 0.05, Z - 1.1], Array(4).fill([0, 0, 0]), { cull: false, see: true, sink: 1.5 }); }
  }

  // ---------------------------------------------------------------- flying, stopping, bending
  function fly(S, dt, aim) {
    const { ship } = S;
    S.t += dt; S.speed += (21 - S.speed) * (1 - Math.exp(-dt * 1.4)); S.z += S.speed * dt;
    const vx = clamp((aim.x - ship.x) * 3.2, -9, 9), vy = clamp((aim.y - ship.y) * 3.2, -6, 6), k = 1 - Math.exp(-dt * 5);
    S.vx += (vx - S.vx) * k; S.vy += (vy - S.vy) * k; ship.x = clamp(ship.x + S.vx * dt, -5.6, 5.6); ship.y = clamp(ship.y + S.vy * dt, 0.75, 5);
    S.turn += (S.vx / 9 - S.turn) * k; ship.roll = -S.turn * 0.75; ship.tilt = S.vy * 0.05 + 0.3; S.beat += dt * (5 + Math.max(0, S.vy) * 1.6);
    ship.away = 8.2 + (21 - S.speed) * 0.05;
    S.eye.x += (ship.x * 0.72 - S.eye.x) * (1 - Math.exp(-dt * 4)); S.eye.y += (3.3 + ship.y * 0.34 - S.eye.y) * (1 - Math.exp(-dt * 4));
    const z = S.z + ship.away; S.foam += dt * S.speed;
    if (ship.y < 1.7 && S.foam > 1.1) { S.foam = 0; S.wake.push({ x: ship.x + (S.random() - 0.5) * 0.6, z: z - 1, r: 0.6 + (1.7 - ship.y) * 0.7, age: 0, life: 0.7 }); if (ship.y < 1.1) for (const s of [-1, 1]) S.bits.push({ x: ship.x + s * 1.2, y: 0.2, z: z - 0.4, vx: s * 2.4, vy: 3 + S.random() * 2, life: 0.5, name: 'foam' }); }
    for (const w of S.wake) w.age += dt; S.wake = S.wake.filter((w) => w.age < w.life);
    for (const b of S.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy -= 9 * dt; b.z += (b.vz || 0) * dt; b.life -= dt; } S.bits = S.bits.filter((b) => b.life > 0);
    for (let n = Math.floor(z / PITCH) - 1; n < z / PITCH + 1; n++) {
      const row = S.rows(n), block = row.block;
      for (const o of row.orbs) if (!S.got.has(o.z) && Math.abs(o.z - z) < 0.7 && Math.hypot(o.x - ship.x, (o.y - ship.y) * 1.2) < 1.35) { S.got.add(o.z); for (let k = 0; k < 7; k++) S.bits.push({ x: o.x, y: o.y, z: o.z + 0.5, vx: Math.cos(k * 0.9) * 3, vy: Math.sin(k * 0.9) * 3 + 2, vz: S.speed * 0.8, life: 0.45, name: 'orb' }); }
      if (block && Math.abs(block.z - z) < 2 && Math.abs(block.x - ship.x) < 2.1 && ship.y < 4.2) { S.vx = Math.sign(ship.x - block.x || 1) * 12; S.speed = 12; for (let k = 0; k < 4; k++) S.bits.push({ x: ship.x, y: ship.y, z, vx: (S.random() - 0.5) * 8, vy: 3 * S.random() + 1, vz: 8, life: 0.5, name: 'stone' }); }
      const curtain = row.find((q) => q.curtain); if (curtain && S.ripple.z !== curtain.z && z > curtain.z - 0.4 && z < curtain.z + 3) S.ripple = { x: ship.x, y: ship.y, z: curtain.z, t: 0, a: 1.5 };
    }
    S.ripple.t += dt; S.ripple.a *= Math.exp(-dt * 1.6);
    if (S.got.size > 90) S.got = new Set([...S.got].filter((v) => v > S.z - 20));
  }

  const inside = (m, r) => m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h;
  function stop(S) { if (!S.still) { S.still = true; S.upto = S.list.length; S.pick = -1; S.idle = 0; } }
  function go(S) { if (S.still) { S.still = false; S.pick = -1; S.grab = -1; S.upto = 1e9; S.script = 0; } }
  // the last sprite that covers a point
  const under = (S, m) => { const x = clamp(Math.floor(m.x / ZOOM), 0, SW - 1), y = clamp(Math.floor(m.y / ZOOM), 0, SH - 1); return frame.owner[y * SW + x]; };

  function update(S, dt, P, I) {
    const m = I.mouse, play = !I.auto; S.play = play; S.clock += dt; S.finger = null;
    if (play) {
      S.script = 0;
      if (m.clicked) {
        S.idle = 0; S.wind = false; S.grab = -1;
        if (inside(m, BUTTON)) { if (S.still) go(S); else stop(S); S.block = true; }
        else if (m.y > VIEW) { stop(S); S.wind = true; }
        else if (S.still) {
          if (S.pick >= 0) { const q = S.list[S.pick]; let best = 34; for (let i = 0; i < 4; i++) { const d = Math.hypot(q.p[i * 2] * ZOOM - m.x, q.p[i * 2 + 1] * ZOOM - m.y); if (d < best) { best = d; S.grab = i; } } }
          if (S.grab < 0) { const id = under(S, m); S.pick = id >= 0 && id < S.upto ? id : -1; }
        }
      }
      if (!m.down) { S.wind = false; S.grab = -1; S.block = false; }
      if (I.pressed.has('Enter') || I.pressed.has('KeyP')) { if (S.still) go(S); else stop(S); }
      if (S.wind && m.down) { S.upto = clamp(Math.round(((m.x - LIST.x) / LIST.w) * S.list.length), 1, S.list.length); S.pick = S.upto - 1; }
      if (S.grab >= 0 && m.down) { const q = S.list[S.pick]; q.p[S.grab * 2] = clamp(m.x / ZOOM, -20, SW + 20); q.p[S.grab * 2 + 1] = clamp(m.y / ZOOM, -20, SH + 20); q.pulled = true; }
      if (S.still && !I.pinned) S.idle = m.down ? 0 : S.idle + dt;
      if (!S.still) {
        const kx = I.keys.has('ArrowRight') - I.keys.has('ArrowLeft'), ky = I.keys.has('ArrowUp') - I.keys.has('ArrowDown');
        if (kx || ky) { S.aim.x = clamp(S.aim.x + kx * dt * 10, -5.4, 5.4); S.aim.y = clamp(S.aim.y + ky * dt * 7, 0.8, 4.8); }
        else if (m.inside && m.y < VIEW && !S.block) { S.aim.x = clamp((m.x / U.W - 0.5) * 14, -5.4, 5.4); S.aim.y = clamp(4.9 - (m.y / VIEW) * 4.6, 0.8, 4.8); }
      }
    } else {
      // the tour: fly, stop, wind the frame back and forward, pull a corner, fly on
      S.script += dt; const s = S.script, FLY = 8.5;
      if (S.still && s < FLY) { if (s > 3.4) go(S); }
      else if (s >= FLY) {
        const u = s - FLY; stop(S);
        if (u < 5.6) { const k = u < 1.1 ? 1 - smooth(0, 1.1, u) : smooth(1.1, 5.4, u); S.upto = clamp(Math.round(k * S.list.length), 1, S.list.length); S.pick = u < 5.3 ? S.upto - 1 : -1; S.finger = { x: LIST.x + k * LIST.w, y: LIST.y + LIST.h * 0.55 }; }
        else if (u < 11) {
          S.upto = S.list.length; const at = S.list.findIndex((q) => q.part === 'wing11'), q = S.list[at];
          if (q) { S.pick = at; q.home ||= [...q.p]; const pull = smooth(6.5, 8, u) * (1 - smooth(10, 10.8, u)), a = u * 2.2; q.p[2] = q.home[2] + pull * (48 + Math.sin(a) * 12); q.p[3] = q.home[3] - pull * (54 + Math.cos(a) * 14); S.finger = { x: q.p[2] * ZOOM, y: q.p[3] * ZOOM }; }
        } else { go(S); S.script = 0; }
      }
      if (!S.still) { // steer for the orbs and around the faces
        const z = S.z + S.ship.away; let want = null;
        for (let n = Math.floor(z / PITCH); n < z / PITCH + 3 && !want; n++) want = S.rows(n).orbs.find((o) => o.z > z + 1.5) || null;
        S.aim.x = want ? want.x : Math.sin(S.t * 0.7) * 3; S.aim.y = want ? want.y : 1.5 + Math.sin(S.t * 0.9) * 0.8;
        for (let n = Math.floor(z / PITCH); n < z / PITCH + 3; n++) { const b = S.rows(n).block; if (b && b.z > z - 1.5 && b.z - z < 24) { S.aim.x = -Math.sign(b.x) * 2.4; break; } }
      }
    }
    if (S.still && S.idle > 14) { S.idle = 0; go(S); }
    if (!S.still) { fly(S, dt, S.aim); S.list = gather(S); S.upto = S.list.length; }
    S.sweep = wrap(S.sweep + dt * 0.42, 1);
  }

  // ---------------------------------------------------------------- the screen
  const HEAT = [[24, 26, 40], [52, 60, 122], [122, 62, 156], [214, 72, 126], [255, 122, 78], [255, 196, 90], [255, 250, 214]].map((c) => pack(...c));
  const alone = new Uint16Array(SW * SH), spare = { px: new Int32Array(SW * SH), owner: new Int16Array(SW * SH) };
  function render(S, P) {
    const { px, count, owner, depth } = frame, see = SEE.indexOf(P.see), tri = P.with === WITH[1];
    note = S.still || P.show === SHOW[1]; backdrop(S); if (note || tri) { count.fill(0); owner.fill(-1); } if (tri) depth.fill(0);
    const n = Math.min(S.upto, S.list.length); let all = 0;
    // the see-through sprites wait until the solid ones are in the depth buffer
    if (tri) { for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) if (Boolean(S.list[i].see && see === 0) === Boolean(pass)) all += S.list[i].dots = split(S.list[i], i, see, frame); }
    else for (let i = 0; i < n; i++) all += S.list[i].dots = bend(S.list[i], i, see, frame.bits, count, owner, note);
    frame.dots = all;
    if (P.show === SHOW[1]) for (let i = 0; i < px.length; i++) px[i] = HEAT[Math.min(6, count[i])];
    if (P.tv) { // a composite cable smears each line sideways
      for (let y = 0; y < SH; y++) { let left = px[y * SW], here = left; for (let x = 0; x < SW; x++) { const at = y * SW + x, right = px[x < SW - 1 ? at + 1 : at]; here = px[at]; const part = (s) => (((left >> s) & 255) + 2 * ((here >> s) & 255) + ((right >> s) & 255)) >> 2; px[at] = (0xff000000 | (part(16) << 16) | (part(8) << 8) | part(0)) >>> 0; left = here; } }
    }
  }

  let sheet = null;
  function contact() { const c = surface(SPRITE.s * 3, SPRITE.s * 3), g = c.getContext('2d'), cell = c.width / 5; Object.values(textures).forEach((tex, i) => g.drawImage(tex.canvas, (i % 5) * cell + 4.5, Math.floor(i / 5) * cell + 4.5, cell - 9, cell - 9)); return c; }
  const label = (ctx, s, x, y, color, size = 15, align = 'left') => U.text(ctx, s, x, y, color, size, align);
  const plural = (n) => n.toLocaleString('en-US');

  function draw(ctx, S, P) {
    const key = S.still ? [S.upto, P.see, P.with, P.show, P.tv, ...(S.pick >= 0 ? S.list[S.pick].p : [])].join() : ''; const same = frame.of === S;
    // on a slow phone the picture is drawn 30 times a second while everything else keeps its 60
    S.rest = !key && same && S.cost > 8 && !S.rest;
    if (!S.rest && !(key && same && key === S.shown)) { const begin = performance.now(); render(S, P); S.drawn = S.list; S.cost += (performance.now() - begin - S.cost) * 0.1; }
    S.shown = key; frame.of = S;
    const scale = ctx.getTransform().a, n = clamp(Math.round((U.W * scale) / SW), 1, 4), up = S.up;
    S.screen.getContext('2d').putImageData(frame.image, 0, 0);
    if (up.width !== SW * n) { up.width = SW * n; up.height = SH * n; }
    const g = up.getContext('2d'); g.imageSmoothingEnabled = Boolean(P.tv); g.drawImage(S.screen, 0, 0, SW * n, SH * n);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, U.W, H); ctx.imageSmoothingEnabled = true; ctx.drawImage(up, 0, 0, U.W, VIEW);

    const picked = S.still && S.pick >= 0 ? S.list[S.pick] : null, tri = P.with === WITH[1]; let twice = 0, unique = 0;
    if (picked) {
      const { p } = picked;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, U.W, VIEW); ctx.clip();
      if (!tri) {
        alone.fill(0); bend(picked, 0, SEE.indexOf(P.see), spare.px, alone, spare.owner);
        ctx.fillStyle = C.accent; ctx.beginPath();
        for (let i = 0; i < alone.length; i++) if (alone[i]) { unique++; if (alone[i] > 1) { twice++; ctx.rect((i % SW) * ZOOM + 0.5, Math.floor(i / SW) * ZOOM + 0.5, 1, 1); } }
        ctx.fill();
      } else unique = picked.dots;
      ctx.lineJoin = 'round'; const path = () => { ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.lineTo(p[i * 2] * ZOOM, p[i * 2 + 1] * ZOOM); ctx.closePath(); if (tri) { ctx.moveTo(p[0] * ZOOM, p[1] * ZOOM); ctx.lineTo(p[4] * ZOOM, p[5] * ZOOM); } };
      path(); ctx.strokeStyle = C.bg; ctx.lineWidth = 5; ctx.stroke(); path(); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
      if (!tri) { const k = S.sweep, a = [lerp(p[0], p[6], k) * ZOOM, lerp(p[1], p[7], k) * ZOOM], b = [lerp(p[2], p[4], k) * ZOOM, lerp(p[3], p[5], k) * ZOOM]; ctx.strokeStyle = C.info; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      if (!S.wind && !(S.finger && S.finger.y > VIEW)) for (let i = 0; i < 4; i++) { ctx.lineWidth = 2.5; U.circle(ctx, p[i * 2] * ZOOM, p[i * 2 + 1] * ZOOM, S.grab === i ? 12 : 9, S.grab === i ? C.accent : C.bg, C.ink); }
      ctx.restore();
    }

    // the picked sprite as it lies in memory
    const { x: sx, y: sy, s } = SPRITE; ctx.fillStyle = C.bg2; ctx.fillRect(sx, sy, s, s);
    if (picked) { const { tex } = picked, fit = s / Math.max(tex.w, tex.h); ctx.imageSmoothingEnabled = false; const w = tex.w * fit, h = tex.h * fit; ctx.drawImage(tex.canvas, sx + (s - w) / 2, sy + (s - h) / 2, w, h); if (!tri) { ctx.fillStyle = C.info; ctx.fillRect(sx + (s - w) / 2, sy + (s - h) / 2 + S.sweep * h - 1.5, w, 3); } }
    else { ctx.imageSmoothingEnabled = true; ctx.drawImage(sheet ||= contact(), sx, sy, s, s); }

    // the list: one bar for each sprite, far to near
    const { x, y, w, h } = LIST, bar = w / Math.max(1, S.drawn.length);
    ctx.fillStyle = C.bg2; ctx.fillRect(x, y, w, h);
    S.drawn.forEach((q, i) => { const v = i < S.upto ? q.dots || 0 : q.last || 0; if (i < S.upto) q.last = q.dots; const tall = clamp(Math.sqrt(v) / 60, 0.06, 1) * h, [r, gg, b] = q.tex.mean; ctx.globalAlpha = i < S.upto ? 1 : 0.22; ctx.fillStyle = `rgb(${byte(r + q.tint[0])},${byte(gg + q.tint[1])},${byte(b + q.tint[2])})`; ctx.fillRect(x + i * bar, y + h - tall, Math.max(0.8, bar + 0.2), tall); });
    ctx.globalAlpha = 1;
    if (S.still) { const at = x + (S.pick >= 0 ? S.pick + 1 : Math.min(S.upto, S.list.length)) * bar; ctx.fillStyle = C.accent; ctx.fillRect(at - 1.5, y - 3, 3, h + 3); ctx.beginPath(); ctx.moveTo(at, y + 5); ctx.lineTo(at - 7, y - 5); ctx.lineTo(at + 7, y - 5); ctx.fill(); }
    const line = picked ? (tri ? `${plural(unique)} pixels, each written once` : `${plural(picked.dots || unique)} dots on ${plural(unique)} pixels`) : S.still ? `All ${S.list.length} sprites of this frame` : `${S.list.length} sprites, ${plural(frame.dots)} dots`;
    label(ctx, line, x, y - 9, C.ink, 15); if (picked && twice) label(ctx, `${plural(twice)} hit again`, x + w, y - 9, C.accent, 15, 'right'); else if (!picked) label(ctx, 'far → near', x + w, y - 9, C.mute, 14, 'right');

    // stop time
    const b = BUTTON; U.shape(ctx, b.x, b.y, b.w, b.h, S.still ? C.accent : C.grid); const cx = b.x + b.w / 2, cy = b.y + 38, tone = S.still ? C.bg : C.ink; ctx.fillStyle = tone;
    if (S.still) { ctx.beginPath(); ctx.moveTo(cx - 11, cy - 15); ctx.lineTo(cx + 15, cy); ctx.lineTo(cx - 11, cy + 15); ctx.fill(); } else { ctx.fillRect(cx - 12, cy - 14, 8, 28); ctx.fillRect(cx + 4, cy - 14, 8, 28); }
    label(ctx, S.still ? 'Fly on' : 'Stop time', cx, b.y + b.h - 16, tone, 15, 'center');
    if (S.finger) { ctx.lineWidth = 2.5; ctx.globalAlpha = 0.92; U.circle(ctx, S.finger.x, S.finger.y, 13, 'rgba(255,255,255,0.35)', C.ink); ctx.globalAlpha = 1; }

    const heat = P.show === SHOW[1];
    U.captions = [{ color: tri ? C.good : C.ink, caption: heat ? 'Dark blue was written once. Pink, orange and white were written again and again.' : picked && !tri ? 'The blue line is one line of the sprite on its way to the screen. Red dots are pixels that were hit more than once.' : tri ? 'Two triangles ask for each pixel once, and the nearest surface wins. No order needed.' : P.see === SEE[1] ? 'The glass and the shadows leave every other pixel empty. The television blur mixes them.' : P.see === SEE[0] ? 'The glass mixes with what is behind it. Pixels that are hit twice mix twice, and speckle.' : 'Sprites are drawn from far to near, and later ones cover earlier ones.' }];
  }

  define('saturn-quads', {
    h: H,
    fidelity: 'model',
    params: [
      { k: 'see', label: 'Glass and shadows', type: 'select', options: SEE, v: SEE[0] },
      { k: 'with', label: 'Drawn with', type: 'select', options: WITH, v: WITH[0] },
      { k: 'show', label: 'Show', type: 'select', options: SHOW, v: SHOW[0] },
      { k: 'tv', label: 'Television blur', type: 'bool', v: false },
    ],
    play: { controls: 'steer, then stop time and pull a sprite apart' },
    hint: 'Steer with the pointer or the arrow keys. Stop time and drag along the bars to draw the frame again, one sprite at a time. Tap anything in the picture to pick its sprite, then drag its corners. Pinch two of them together and watch the red dots gather at the point.',
    modelNote: 'A model of the Saturn’s sprite chip in JavaScript, at 320 by 224 pixels and 15 bits of color. It plots each sprite line by line and fills the holes on diagonal steps, but not in the exact pixel order of the real chip. The sky and the water stand for the second video chip, which draws flat layers. The dots are counted in this frame, not measured on a console. The television blur is a simple average of neighbors.',
    init() {
      if (!textures.stone) { paintAll(); paintPlanes(); frame.image = surface(1, 1).getContext('2d').createImageData(SW, SH); frame.px = new Uint32Array(frame.image.data.buffer); frame.bits = new Int32Array(frame.image.data.buffer); }
      const S = { t: 0, clock: 0, z: 14, speed: 21, eye: { x: 0, y: 4 }, ship: { x: -1, y: 2, roll: 0, tilt: 0.3, away: 8.2 }, aim: { x: 0, y: 2 }, vx: 0, vy: 0, turn: 0, beat: 0, foam: 0, wake: [], bits: [], got: new Set(), ripple: { x: 0, y: 0, z: -1, t: 0, a: 0 }, rows: world(), random: U.rng(11), list: [], upto: 1e9, pick: -1, grab: -1, still: false, idle: 0, script: 0, sweep: 0, cost: 0, finger: null, screen: surface(SW, SH), up: surface(SW, SH) };
      S.list = gather(S); return S;
    },
    update, draw,
  });
})();
