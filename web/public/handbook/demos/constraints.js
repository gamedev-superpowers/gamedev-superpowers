// A boss room in pixels, twice. Left: every part in its own colors, soft shades and sizes of pixel.
// Right: the same room, where every pixel has to be one of a few colors of one ramp.
// needs: illus
(() => {
  const { U, define, range, select } = ArtKit, { css, clamp, lerp } = U;
  const { grain } = Illus;
  const PW = 156, PH = 158;
  // Every part writes a value 0..1 and the number of its material into the room. What a value looks like is decided later.
  let room = null;
  function build() {
    if (room) return room;
    const v = new Float32Array(PW * PH), m = new Uint8Array(PW * PH), put = (x, y, a, id) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < PW && y < PH) { v[y * PW + x] = clamp(a); m[y * PW + x] = id; } };
    const area = (x0, y0, x1, y1, f) => { for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) f(x, y); };
    const F = 128;
    // the back wall: an arch with moonlight, falling off to the sides
    area(0, 0, PW, F, (x, y) => { const j = (y / 9) | 0, i = ((x + (j % 2) * 8) / 16) | 0, gap = y % 9 === 0 || (x + (j % 2) * 8) % 16 === 0, near = Math.hypot((x - 84) / 74, (y - 54) / 74); put(x, y, 0.3 - near * 0.13 + (U.hash(i, j) - 0.5) * 0.06 - (gap ? 0.09 : 0), 1); });
    area(52, 14, 117, F, (x, y) => { const d = Math.hypot(x - 84, Math.min(0, y - 46)); if (d < 32) put(x, y, d > 28.5 ? 0.42 : lerp(0.78, 0.5, clamp((y - 14) / 110)), d > 28.5 ? 1 : 2); });
    area(70, 22, 99, 51, (x, y) => { if (Math.hypot(x - 84, y - 36) < 13) put(x, y, 0.97, 3); });
    for (const X of [14, 142]) area(X - 9, 0, X + 9, F, (x, y) => { const u = (x - X) / 9; put(x, y, (Math.abs(u) > 0.95 ? 0.06 : 0.27 - u * (X < 84 ? -0.12 : 0.12)) + (y % 22 === 0 ? -0.1 : 0), 4); });
    // the slime king: a large calm shape in front of the brightest place
    area(38, 50, 132, F + 2, (x, y) => { const t = clamp((y - 52) / 76), half = 42 * Math.sqrt(1 - (1 - t) ** 2.3) + (y > 120 ? 4 : 0), u = (x - 85) / Math.max(1, half); if (Math.abs(u) > 1) return; const nx = u, ny = (t - 0.45) * 1.3, l = 0.34 - nx * 0.15 - ny * 0.13 + (Math.hypot(u + 0.42, t - 0.33) < 0.13 ? 0.45 : 0); put(x, y, Math.abs(u) > 1 - 1.6 / half || y < 54 ? 0.07 : l, 5); });
    for (const X of [72, 98]) { area(X - 7, 76, X + 7, 91, (x, y) => { if (Math.hypot((x - X) / 6.5, (y - 83) / 7) < 1) put(x, y, 0.94, 6); }); area(X - 4, 80, X + 1, 88, (x, y) => put(x, y, 0.05, 7)); }
    area(66, 99, 105, 111, (x, y) => { const u = (x - 85) / 19, r = 99 + u * u * 5; if (y >= r && y < r + 9 * (1 - u * u)) put(x, y, y - r < 2.5 && x % 6 < 4 ? 0.92 : 0.05, y - r < 2.5 && x % 6 < 4 ? 6 : 7); });
    area(70, 37, 101, 54, (x, y) => { const u = (x - 70) / 30, peak = 37 + Math.abs(((u * 2.5) % 1) - 0.5) * 2 * 10; if (y > peak && y < 53) put(x, y, y > 48 ? 0.66 : 0.9, 8); });
    area(0, F, PW, PH, (x, y) => put(x, y, y === F ? 0.52 : y < F + 3 ? 0.36 : 0.18 - (y - F) * 0.003 + ((x + ((y / 8) | 0) * 9) % 22 === 0 || y % 8 === 0 ? -0.07 : 0), 9));
    // the knight, 30 pixels tall, light against the dark side of the slime
    const K = ['......hh......', '.....hhhh.....', '....hhhhhh....', '....hkkkkh....', '....hwkwkh....', '....hhhhhh....', '...sshhhhss...', '..ssaaaaaass..', '..saaaaaaaas..', '..sadaaaadas..', '..s.aaaaaa.s..', '..s.bbybbb.s..', '....aaaaaa....', '....aa..aa....', '....dd..dd....', '....dd..dd....', '...ddd..ddd...'];
    const kv = { h: 0.86, k: 0.06, w: 0.98, s: 0.74, a: 0.64, d: 0.42, b: 0.3, y: 0.95 }, kid = { h: 10, k: 7, w: 6, s: 10, a: 11, d: 11, b: 12, y: 8 };
    K.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') area(20 + i * 1.7, F - 29 + j * 1.75, 22 + i * 1.7, F - 27 + j * 1.75, (x, y) => put(x, y, kv[ch], kid[ch])); }));
    for (let i = 0; i < 20; i++) { put(41 + i * 0.75, 113 - i, 0.97, 10); put(42 + i * 0.75, 113 - i, 0.72, 10); } area(37, 112, 46, 114, (x, y) => put(x, y, 0.9, 8));
    return (room = { v, m });
  }
  const RAMP = {
    moss: ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
    ember: (n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1 || 1); return U.rgb(lerp(0.17, 0.94, t), 0.06 + 0.13 * Math.sin(Math.PI * clamp(t * 0.92 + 0.04)), lerp(-58, 92, t ** 0.8)); }),
    tide: (n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1 || 1); return U.rgb(lerp(0.16, 0.95, t), 0.05 + 0.08 * Math.sin(Math.PI * t), lerp(290, 170, t)); }),
  };
  function ramp(name, n) { if (name !== 'moss') return RAMP[name](n); const four = RAMP.moss.map(U.parseHex); return Array.from({ length: n }, (_, i) => { const t = (i / (n - 1 || 1)) * 3, a = Math.min(2, Math.floor(t)); return U.parseHex(U.hex(...four[a].map((q, k) => lerp(q, four[a + 1][k], t - a)))); }); }
  // no rule at all: a hue for every material, full strength, and smooth shades on top
  const WILD = [0, [0.13, 300], [0.15, 200], [0.16, 100], [0.14, 25], [0.27, 140], [0.02, 90], [0.03, 330], [0.19, 75], [0.15, 50], [0.16, 255], [0.24, 350], [0.2, 30]];
  const kept = new Map();
  function paint(name, n) {
    const key = `${name}${n}`; if (kept.has(key)) return kept.get(key); const { v, m } = build(), s = U.surface(PW, PH), c = s.getContext('2d'), im = c.createImageData(PW, PH), pal = name ? ramp(name, n) : null, seen = new Set();
    // steps in perceived lightness, so that a ramp of any length spends its colors evenly
    for (let i = 0; i < v.length; i++) { const x = i % PW, y = (i / PW) | 0; let c3; if (pal) c3 = pal[Math.min(n - 1, Math.floor(clamp(v[i] * 1.04) * n))]; else { const [C, h] = WILD[m[i]]; c3 = U.rgb(clamp(0.3 + v[i] * 0.62 + (U.noise(x / 7, y / 7, m[i]) - 0.5) * 0.14), C, h + (U.noise(x / 12, y / 12, 50 + m[i]) - 0.5) * 70); } seen.add((c3[0] << 16) | (c3[1] << 8) | c3[2]); im.data.set([...c3, 255], i * 4); }
    c.putImageData(im, 0, 0); const mean = (ids, x0, x1, y0, y1) => { let a = [0, 0, 0], k = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * PW + x; if (ids.includes(m[i])) { a = a.map((q, j) => q + im.data[i * 4 + j]); k++; } } return a.map((q) => q / Math.max(1, k)); };
    const out = { s, n: seen.size, read: U.contrast(mean([10, 11], 20, 46, 98, 128), mean([1, 4, 5], 8, 60, 96, 127)) }; if (kept.size > 40) kept.delete(kept.keys().next().value); kept.set(key, out); return out;
  }
  define('constraints', {
    hint: 'Take colors away on the right, one at a time. Find the smallest number where you can still see the knight, his sword and the face of the slime.',
    h: 372, params: [range('n', 'Colors allowed', 4, 2, 12, 1), select('pal', 'Ramp', [['ember', 'Ember'], ['tide', 'Deep water'], ['moss', 'Four greens']])],
    note: (P) => `Same drawing on both sides. ${P.n <= 2 ? 'Two colors swallow parts of the room: here the limit costs more than it gives.' : P.n <= 5 ? 'With so few colors each one has a job, so light and dark do all the work.' : 'With more colors the shades get softer, and each of them has less to say.'}`,
    draw(c, S, P, W, h) {
      const H = h - 46, w = W / 2; c.fillStyle = css([0.16, 0.02, 280]); c.fillRect(0, 0, W, h); c.imageSmoothingEnabled = false;
      [paint(null, 0), paint(P.pal, P.n)].forEach((q, k) => { const x = k * w + 4; c.drawImage(q.s, x, 5, PW * 2, PH * 2 + 4); U.text(c, k ? (Demo.U.phone ? 'one rule' : 'a rule for every pixel') : 'everything allowed', x + 6, h - 16, { size: 13, w: 700 }); U.text(c, k ? `${q.n} colors` : `${q.n.toLocaleString('en')} colors`, x + PW * 2 - 6, h - 16, { align: 'right', size: 13, w: 700, color: k ? css([0.84, 0.13, 165]) : css([0.78, 0.14, 35]) }); });
      if (P.pal === 'moss' || P.pal) { const pal = ramp(P.pal, P.n), z = Math.min(16, 150 / P.n); pal.forEach((q, i) => { c.fillStyle = `rgb(${q.join()})`; c.fillRect(w + 176 + i * z - (pal.length * z) / 2 + 0, h - 28, z - 1, 15); }); }
      c.imageSmoothingEnabled = true; void H; void grain;
    },
  });
})();
