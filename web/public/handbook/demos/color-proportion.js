// needs: artkit
// The paint of one fighter, divided by exact shares of its surface. Every pixel gets a rank, and the shares cut the ranking.
(() => {
  const { U, define, range, select } = ArtKit, { css, clamp, lerp, circle } = U;
  const H = 372, K = 2, SW = 290, SH = 262; // K = pixels of the ship picture per canvas pixel
  // dominant, second, accent
  const PAINT = { rescue: [[0.9, 0.018, 90], [0.42, 0.085, 235], [0.68, 0.2, 38]], night: [[0.36, 0.055, 285], [0.66, 0.05, 250], [0.88, 0.18, 110]], desert: [[0.76, 0.075, 75], [0.4, 0.07, 30], [0.72, 0.13, 195]] };
  const HULL = [[0, -124], [7, -108], [13, -76], [20, -44], [27, -14], [64, 10], [118, 44], [128, 46], [130, 84], [112, 80], [58, 74], [40, 84], [36, 108], [18, 104], [12, 112], [0, 112]];
  const CANOPY = [[0, -62], [8, -44], [10, -20], [7, -4], [0, 0]];
  const outline = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); [...pts].reverse().forEach(([x, y]) => c.lineTo(-x, y)); c.closePath(); };
  const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };

  let ship; // mask, rank of every pixel for the accent and for the second color, and the light on it
  function build() {
    const w = SW * K, h = SH * K, s = U.surface(w, h), c = s.getContext('2d', { willReadFrequently: true });
    c.setTransform(K, 0, 0, K, w / 2, h / 2); c.fillStyle = '#fff'; outline(c, HULL); c.fill();
    const a = c.getImageData(0, 0, w, h).data, px = [], acc = [], sec = [], light = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const at = j * w + i; if (a[at * 4 + 3] < 128) continue;
      const x = (i + 0.5 - w / 2) / K, y = (j + 0.5 - h / 2) / K, m = Math.abs(x);
      px.push(at);
      // The accent starts on the wing tips, a band behind the nose and the tail. It grows outward from there.
      acc.push(Math.min(seg(m, y, [122, 50], [124, 82]) * 0.9, seg(m, y, [0, -92], [14, -92]) * 1.5, seg(m, y, [27, 92], [38, 92]) + 1, seg(m, y, [46, 8], [84, 72]) + 4));
      sec.push(Math.min(seg(m, y, [26, 0], [126, 62]) * 1.15, seg(m, y, [0, 30], [0, 100]) * 1.1, seg(m, y, [12, -72], [26, -10]) * 1.6 + 3));
      const spine = m < 27 ? 1 - m / 27 : 0; // rounded body, flat wings, light from the upper left
      light.push(clamp(0.5 + (x < 0 ? 0.1 : -0.12) + spine * (x < 0 ? 0.16 : 0.03) - (m > 27 ? (y - 10) / 620 : 0) - (Math.abs(m - 27) < 1.6 ? 0.2 : 0)));
    }
    return { w, h, px, acc, sec, light };
  }
  const order = (v, at) => at.sort((i, j) => v[i] - v[j]);

  function painted(shares, cols) {
    ship = ship || build();
    const { w, h, px, acc, sec, light } = ship, n = px.length, role = new Uint8Array(n);
    ship.byAcc = ship.byAcc || order(acc, Array.from({ length: n }, (_, i) => i));
    const cut = Math.round(shares[2] * n), cut2 = Math.round(shares[1] * n); for (let i = 0; i < cut; i++) role[ship.byAcc[i]] = 2;
    ship.bySec = ship.bySec || order(sec, Array.from({ length: n }, (_, i) => i));
    for (let i = 0, left = cut2; i < n && left; i++) if (!role[ship.bySec[i]]) { role[ship.bySec[i]] = 1; left--; }
    const lut = cols.map((q) => Array.from({ length: 33 }, (_, i) => U.rgb(clamp(q[0] + (i / 32 - 0.5) * 0.3, 0.05, 0.98), q[1], q[2])));
    const s = U.surface(w, h), c = s.getContext('2d'), im = c.createImageData(w, h);
    for (let i = 0; i < n; i++) { const q = lut[role[i]][Math.round(light[i] * 32)], at = px[i] * 4; im.data[at] = q[0]; im.data[at + 1] = q[1]; im.data[at + 2] = q[2]; im.data[at + 3] = 255; }
    c.putImageData(im, 0, 0); c.setTransform(K, 0, 0, K, w / 2, h / 2);
    c.strokeStyle = 'rgba(10,12,24,.34)'; c.lineWidth = 1; for (const s2 of [-1, 1]) { for (const [p, q] of [[[52, 4], [50, 74]], [[88, 25], [86, 76]], [[27, 20], [122, 62]], [[14, -70], [20, 100]]]) { c.beginPath(); c.moveTo(p[0] * s2, p[1]); c.lineTo(q[0] * s2, q[1]); c.stroke(); } }
    outline(c, CANOPY); c.fillStyle = '#161b2b'; c.fill(); c.fillStyle = 'rgba(190,220,255,.75)'; c.beginPath(); c.moveTo(-2, -54); c.lineTo(-7, -40); c.lineTo(-7, -18); c.lineTo(-3, -26); c.fill();
    c.strokeStyle = 'rgba(8,10,20,.8)'; c.lineWidth = 1.4; outline(c, HULL); c.stroke();
    return s;
  }

  function space(c, x, w, h) {
    c.save(); c.beginPath(); c.rect(x, 0, w, h); c.clip(); c.fillStyle = U.grad(c, x, 0, x + w, h, [[0, '#11131f'], [1, '#232843']]); c.fillRect(x, 0, w, h);
    circle(c, x + w * 0.5, h + 190, 300, '#39406a'); circle(c, x + w * 0.5, h + 204, 300, '#2c3257');
    for (let i = 0; i < 46; i++) { c.globalAlpha = 0.25 + U.hash(i, 4) * 0.6; circle(c, x + U.hash(i, 1) * w, U.hash(i, 2) * h * 0.86, 0.5 + U.hash(i, 3) * 1, '#dfe6ff'); } c.globalAlpha = 1; c.restore();
  }

  define('color-proportion', {
    hint: 'The same ship in the same three colors. On the left each color covers a third of it. On the right you decide how much the accent gets. Push it up and find the point where it stops being an accent.',
    h: H, params: [range('a', 'Share of the accent', 10, 2, 33, 1, '%'), select('p', 'Paint', [['rescue', 'White, blue, orange'], ['night', 'Violet, steel, lime'], ['desert', 'Sand, brown, turquoise']])],
    note: (P) => P.a >= 24 ? 'Nearly equal shares again: three colors argue, and the shape of the ship gets lost.' : P.a > 14 ? 'The accent has become a third main color. Your eye no longer knows where to go first.' : P.a < 5 ? 'A very small accent still works. It only has to be seen at the size of the game.' : 'One color leads, one supports, and the accent marks the nose, the wing tips and the tail.',
    draw(c, S, P, W) {
      const cols = PAINT[P.p], a = P.a / 100, lead = lerp(2 / 3, 0.5, clamp((a - 0.1) / 0.23)), right = [(1 - a) * lead, (1 - a) * (1 - lead), a];
      c.fillStyle = '#17161c'; c.fillRect(0, 0, W, H);
      [[1 / 3, 1 / 3, 1 / 3], right].forEach((sh, i) => {
        const x = i * 322, w = 318; space(c, x, w, 306); const thrust = x + w / 2;
        for (const s of [-1, 1]) { c.fillStyle = U.grad(c, 0, 258, 0, 300, [[0, 'rgba(160,225,255,.9)'], [1, 'rgba(90,150,255,0)']]); c.beginPath(); c.moveTo(thrust + s * 27 - 7, 256); c.lineTo(thrust + s * 27, 302); c.lineTo(thrust + s * 27 + 7, 256); c.fill(); }
        c.imageSmoothingQuality = 'high'; c.drawImage(painted(sh, cols), x + (w - SW) / 2, 22, SW, SH);
        let at = x; sh.forEach((v, k) => { const bw = v * w; c.fillStyle = css(cols[k]); c.fillRect(at, 312, bw + 0.5, 30); if (bw > 26) U.text(c, `${Math.round(v * 100)}%`, at + bw / 2, 332, { align: 'center', size: 13.5, w: 700, color: cols[k][0] > 0.6 ? '#17161c' : '#fff' }); at += bw; });
        U.text(c, !i ? 'equal thirds' : P.a > 14 ? 'the accent is too big' : 'one color leads', x + w / 2, 362, { align: 'center', size: 14, w: 600 });
      });
    },
  });
})();
