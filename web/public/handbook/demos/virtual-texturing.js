// One huge painted island that never repeats, and the few tiles of it that are in memory.
(() => {
  const { define, U } = Demo, { C, clamp, lerp } = U;
  const TOP = 28, VIEW = 284, FULL = 1024, PAGE = 64, N = FULL / PAGE, SEEN = 4.1;
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const fbm = (x, y, s, n) => { let v = 0, a = 0.5, f = 1, m = 0; for (let i = 0; i < n; i++) { v += a * U.vnoise(x * f, y * f, s + i); m += a; a /= 2; f *= 2; } return v / m; };
  // Sea, beach, meadow, wood, rock and snow by height, lit from the upper left, with a town, roads and ships on top.
  const island = Demo.art.inParts(function* () {
    const half = FULL / 2, hgt = new Float32Array((half + 1) * (half + 1)), cv = canvas(FULL), c = cv.getContext('2d');
    for (let y = 0; y <= half; y++) { for (let x = 0; x <= half; x++) { const u = x / half - 0.5, v = y / half - 0.5; hgt[y * (half + 1) + x] = 0.95 - 1.75 * Math.hypot(u, v * 1.05) ** 1.25 - 0.9 * (0.5 - fbm(x / 62, y / 62, 11, 6)) * 1.7 - 0.28; } if (y % 8 === 0) yield; }
    const im = c.createImageData(half, half), T = [[-1, [18, 62, 104]], [-0.08, [30, 112, 150]], [0, [96, 188, 190]], [0.02, [236, 212, 150]], [0.06, [150, 184, 84]], [0.2, [84, 142, 66]], [0.3, [50, 102, 62]], [0.42, [122, 112, 104]], [0.52, [168, 160, 156]], [0.6, [250, 250, 252]], [2, [255, 255, 255]]];
    for (let y = 0; y < half; y++) { for (let x = 0; x < half; x++) { const k = y * (half + 1) + x, h = hgt[k]; let i = 0; while (h > T[i + 1][0]) i++; const t = (h - T[i][0]) / (T[i + 1][0] - T[i][0]), lit = h > 0 ? clamp(1 + (hgt[k] * 2 - hgt[k + 1] - hgt[k + half + 1]) * -14, 0.55, 1.45) : 1, g = 0.94 + 0.12 * U.hash(x, y); for (let q = 0; q < 3; q++) im.data[(y * half + x) * 4 + q] = clamp(lerp(T[i][1][q], T[i + 1][1][q], t) * lit * g, 0, 255); im.data[(y * half + x) * 4 + 3] = 255; } if (y % 8 === 0) yield; }
    const low = canvas(half); low.getContext('2d').putImageData(im, 0, 0); c.imageSmoothingEnabled = true; c.drawImage(low, 0, 0, FULL, FULL);
    const at = (x, y) => hgt[Math.round(y / 2) * (half + 1) + Math.round(x / 2)], r = U.rng(5);
    // trees, houses and fields small enough to be lost in the coarse copy
    for (let k = 0; k < 9000; k++) { const x = r() * (FULL - 8) + 4, y = r() * (FULL - 8) + 4, h = at(x, y); if (h > 0.17 && h < 0.37) { const s = 2.2 + r() * 2.4; c.fillStyle = 'rgba(14,34,26,.5)'; c.beginPath(); c.ellipse(x + 2, y + 2, s, s * 0.8, 0, 0, 7); c.fill(); c.fillStyle = ['#2f6b41', '#3d7f49', '#25593b'][k % 3]; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); c.fillStyle = 'rgba(190,220,130,.35)'; c.beginPath(); c.arc(x - s * 0.3, y - s * 0.35, s * 0.45, 0, 7); c.fill(); } if (k % 300 === 0) yield; }
    for (let k = 0; k < 2600; k++) { const x = r() * (FULL - 20) + 10, y = r() * (FULL - 20) + 10, h = at(x, y), town = Math.min(Math.hypot(x - 420, y - 600), Math.hypot(x - 640, y - 430), Math.hypot(x - 560, y - 690)); if (h > 0.045 && h < 0.2 && town < 105 * (0.4 + r())) { const w = 7 + r() * 5, d = 6 + r() * 3; c.save(); c.translate(x, y); c.rotate((k % 2) * Math.PI / 2 + 0.1); c.fillStyle = 'rgba(40,30,30,.35)'; c.fillRect(-w / 2 + 2, -d / 2 + 2, w, d); c.fillStyle = ['#c8553d', '#d8734a', '#a8483c', '#e0a45c'][k % 4]; c.fillRect(-w / 2, -d / 2, w, d / 2); c.fillStyle = ['#a33f30', '#b65a38', '#87362f', '#bd8444'][k % 4]; c.fillRect(-w / 2, 0, w, d / 2); c.restore(); } }
    for (let k = 0; k < 60; k++) { const x = 20 + r() * 984, y = 20 + r() * 984; if (at(x, y) < -0.1) { c.strokeStyle = 'rgba(220,245,250,.5)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - 7, y + 7); c.lineTo(x, y - 1); c.lineTo(x + 7, y + 7); c.stroke(); c.fillStyle = '#5b3826'; c.beginPath(); c.ellipse(x, y, 2.6, 6, 0, 0, 7); c.fill(); c.fillStyle = '#fff7e2'; c.fillRect(x - 4, y - 2, 8, 4); } }
    yield; const coarse = canvas(N * 4), o = coarse.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(cv, 0, 0, N * 4, N * 4);
    return { cv, coarse };
  });
  define('virtual-texturing', {
    h: TOP + VIEW + 28, fidelity: 'model', modelNote: 'The tiles and the order of eviction are real. A timer stands in for the disk, and the list of needed tiles comes from the camera here, not from a feedback pass.',
    tip: 'Drag on the map to fly somewhere else',
    hint: 'Left, the whole island: bright tiles are in memory, dark ones are not. Right, what the player sees. Fly fast and the new ground is a blur at first, then tile after tile turns sharp.',
    params: [{ k: 'slots', label: 'Tiles that fit in memory', min: 9, max: 64, step: 1, v: 40 }, { k: 'ms', label: 'Time to load one', min: 10, max: 300, step: 10, v: 50, unit: ' ms' }],
    init: () => ({ t: 0, load: 0, u: 5, v: 7, pages: new Map(), want: [] }),
    update(S, dt, P, I) {
      S.t += dt; const m = I.mouse, far = N - SEEN;
      const a = S.t * 0.36, to = m.down ? [((m.x % 320) - 18) / (284 / N) - SEEN / 2, (m.y - TOP) / (284 / N) - SEEN / 2] : [N / 2 - SEEN / 2 + 4.2 * Math.sin(a), N / 2 - SEEN / 2 + 3.6 * Math.sin(a * 1.7 + 1)];
      const go = Math.min(1, dt * (m.down ? 5 : 2)); S.u = clamp(S.u + (to[0] - S.u) * go, 0, far); S.v = clamp(S.v + (to[1] - S.v) * go, 0, far);
      const want = []; for (let y = Math.floor(S.v); y < Math.min(N, S.v + SEEN); y++) for (let x = Math.floor(S.u); x < Math.min(N, S.u + SEEN); x++) want.push(y * N + x);
      want.sort((p, q) => Math.hypot(p % N + 0.5 - S.u - SEEN / 2, (p / N | 0) + 0.5 - S.v - SEEN / 2) - Math.hypot(q % N + 0.5 - S.u - SEEN / 2, (q / N | 0) + 0.5 - S.v - SEEN / 2));
      const use = (id) => { S.pages.delete(id); S.pages.set(id, S.t); while (S.pages.size > P.slots) S.pages.delete(S.pages.keys().next().value); };
      [...want].reverse().forEach((id) => { if (S.pages.has(id)) { const born = S.pages.get(id); S.pages.delete(id); S.pages.set(id, born); } });
      while (S.pages.size > P.slots) S.pages.delete(S.pages.keys().next().value);
      S.load += dt * 1000; while (S.load >= P.ms) { S.load -= P.ms; const id = want.find((k) => !S.pages.has(k)); if (id == null) { S.load = 0; break; } use(id); }
      S.want = want;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); const art = island(); if (!art) return;
      const missing = S.want.filter((id) => !S.pages.has(id)).length, all = N * N;
      U.pair(ctx, H, [
        { label: 'The whole picture, cut into tiles', verdict: `${S.pages.size} of ${all} tiles in memory`, caption: 'Only the bright tiles take up memory. The frame is the camera.' },
        { label: 'What the player sees', good: !missing, verdict: missing ? `${missing} tiles still on their way` : 'all sharp', caption: 'Where a tile is missing, the game shows a tiny copy of the whole island that is always loaded.' },
      ], (c, w, top, base, i) => {
        const x0 = 18, s = VIEW; c.fillStyle = C.bg2; c.fillRect(0, top, w, VIEW); c.save(); c.beginPath(); c.rect(x0, top, s, s); c.clip(); c.imageSmoothingEnabled = true;
        if (!i) {
          const z = s / N; c.drawImage(art.cv, x0, top, s, s); c.fillStyle = 'rgba(10,14,22,.66)'; c.fillRect(x0, top, s, s);
          for (const id of S.pages.keys()) { const x = id % N, y = (id / N) | 0; c.drawImage(art.cv, x * PAGE, y * PAGE, PAGE, PAGE, x0 + x * z, top + y * z, z, z); c.strokeStyle = 'rgba(255,255,255,.35)'; c.strokeRect(x0 + x * z + 0.5, top + y * z + 0.5, z - 1, z - 1); }
          c.strokeStyle = C.yellow; c.lineWidth = 2; c.strokeRect(x0 + S.u * z, top + S.v * z, SEEN * z, SEEN * z); c.lineWidth = 1;
        } else {
          const z = s / SEEN; c.drawImage(art.coarse, S.u * 4, S.v * 4, SEEN * 4, SEEN * 4, x0, top, s, s);
          for (const id of S.want) if (S.pages.has(id)) { const x = id % N, y = (id / N) | 0; c.globalAlpha = clamp((S.t - S.pages.get(id)) / 0.15, 0.15, 1); c.drawImage(art.cv, x * PAGE, y * PAGE, PAGE, PAGE, x0 + (x - S.u) * z, top + (y - S.v) * z, z + 0.5, z + 0.5); }
          c.globalAlpha = 1;
        }
        c.restore();
      });
    },
  });
})();
