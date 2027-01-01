// Flipbooks and motion vectors. Three toy volcanoes cough up the same puff of smoke from the same few pictures:
// with hard cuts, with a cross-fade, and with a vector for each pixel that carries it on to the next picture.
(() => {
  const { U, define } = window.Demo;
  const { C } = U, W = U.W, H = 360;
  const N = 96, ALL = 64, RATE = 32; // the simulation: cells on a side, pictures, pictures a second at speed 1
  const SIZE = 290; // the puff on screen

  const at = (f, x, y) => { // a value between the cells
    x = x < 0 ? 0 : x > N - 1.001 ? N - 1.001 : x; y = y < 0 ? 0 : y > N - 1.001 ? N - 1.001 : y;
    const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * N + i;
    return (f[k] * (1 - u) + f[k + 1] * u) * (1 - v) + (f[k + N] * (1 - u) + f[k + N + 1] * u) * v;
  };

  // A small fluid simulation, run once. Speeds are in cells per picture.
  let bake;
  function simulate() {
    const grid = () => new Float32Array(N * N);
    let u = grid(), v = grid(), d = grid(), heat = grid(), a = grid(), b = grid();
    const p = grid(), div = grid(), curl = grid(), swell = grid(), frames = [], rand = U.rng(12);
    const carry = (f, out, keep) => { for (let y = 1, k; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { k = y * N + x; out[k] = at(f, x - u[k], y - v[k]) * keep; } };
    for (let n = 0; n < ALL; n++) {
      swell.fill(0);
      if (n < 30) { // the cough
        const push = (1 - n / 30) * (0.55 + 0.45 * Math.cos(n * 0.9)), lean = Math.sin(n * 0.8 + 0.6) * 0.75;
        for (let y = N - 14; y < N - 4; y++) for (let x = N / 2 - 8; x <= N / 2 + 8; x++) {
          const far = Math.hypot(x - N / 2, (y - N + 9) * 1.3) / 8; if (far > 1) continue;
          const k = y * N + x, s = (1 - far * far) * push;
          d[k] = Math.min(1.3, d[k] + s * 0.75); heat[k] = Math.min(1.3, heat[k] + s * 0.7); v[k] -= s * 2.1; swell[k] = s * 0.34; // hot gas takes more room
           u[k] += s * lean + (rand() - 0.5) * 0.5 * s;
        }
      }
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; v[k] -= d[k] * 0.022 + heat[k] * 0.1; curl[k] = (v[k + 1] - v[k - 1] - u[k + N] + u[k - N]) / 2; }
      for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) { // keeps the small whirls that a coarse grid loses
        const k = y * N + x, gx = Math.abs(curl[k + 1]) - Math.abs(curl[k - 1]), gy = Math.abs(curl[k + N]) - Math.abs(curl[k - N]), len = Math.hypot(gx, gy) + 1e-4;
        u[k] += (gy / len) * curl[k] * 0.3; v[k] -= (gx / len) * curl[k] * 0.3;
      }
      for (let k = N; k < N * N - N; k++) div[k] = (u[k + 1] - u[k - 1] + v[k + N] - v[k - N]) / 2 - swell[k];
      for (let pass = 0; pass < 24; pass++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; p[k] += 1.6 * ((p[k - 1] + p[k + 1] + p[k - N] + p[k + N] - div[k]) / 4 - p[k]); }
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; u[k] -= (p[k + 1] - p[k - 1]) / 2; v[k] -= (p[k + N] - p[k - N]) / 2; }
      carry(d, a, 0.997); [d, a] = [a, d]; carry(heat, a, 0.925); [heat, a] = [a, heat];
      carry(u, a, 0.985); carry(v, b, 0.985); [u, a] = [a, u]; [v, b] = [b, v];

      const thin = U.clamp((ALL - 3 - n) / 24, 0, 1), pic = { d: grid(), l: grid(), h: heat.slice(), u: u.slice(), v: v.slice() };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = y * N + x, edge = U.clamp(Math.min(x, N - 1 - x, y) / 7, 0, 1); // an empty margin, so nothing ends in a straight line
        pic.d[k] = d[k] * thin * edge;
        let shade = 0; for (let s = 1; s < 8; s++) { const i = x - s * 2, j = y - s * 2; if (i >= 0 && j >= 0) shade += d[j * N + i]; }
        pic.l[k] = Math.exp(-shade * 0.42);
      }
      frames.push(pic);
    }
    return frames;
  }

  // The vectors of a sheet with `count` pictures: how far the smoke at each pixel goes until the next picture.
  const sheets = {};
  function sheet(count) {
    return (sheets[count] ||= (() => {
      const step = ALL / count, pics = [];
      for (let n = 0; n < count; n++) {
        const mx = new Float32Array(N * N), my = new Float32Array(N * N);
        for (let k = 0; k < N * N; k++) {
          let x = k % N, y = Math.floor(k / N);
          for (let s = 1; s <= step; s++) { const f = bake[Math.min(ALL - 1, n * step + s)], du = at(f.u, x, y); y += at(f.v, x, y); x += du; }
          mx[k] = x - (k % N); my[k] = y - Math.floor(k / N);
        }
        pics.push({ ...bake[n * step], mx, my });
      }
      return pics;
    })());
  }

  const mixed = [0, 0, 0];
  // One pixel of the puff, the way the shader of each volcano asks for it.
  function pixel(kind, A, B, t, x, y) {
    const k = y * N + x;
    if (kind === 0) { mixed[0] = A.d[k]; mixed[1] = A.l[k]; mixed[2] = A.h[k]; return; }
    if (kind === 1) { mixed[0] = A.d[k] + (B.d[k] - A.d[k]) * t; mixed[1] = A.l[k] + (B.l[k] - A.l[k]) * t; mixed[2] = A.h[k] + (B.h[k] - A.h[k]) * t; return; }
    const ax = x - A.mx[k] * t, ay = y - A.my[k] * t, bx = x + B.mx[k] * (1 - t), by = y + B.my[k] * (1 - t);
    mixed[0] = at(A.d, ax, ay) * (1 - t) + at(B.d, bx, by) * t;
    if (mixed[0] < 0.004) return;
    mixed[1] = at(A.l, ax, ay) * (1 - t) + at(B.l, bx, by) * t;
    mixed[2] = at(A.h, ax, ay) * (1 - t) + at(B.h, bx, by) * t;
  }
  const color = (px, o) => { // thickness, light and heat become a color
    const [d, l, h] = mixed, hot = U.clamp(h * 1.5 - 0.1, 0, 1), lit = U.clamp(l * 1.15, 0, 1);
    px[o] = U.lerp(94 + 161 * lit, 255, hot); px[o + 1] = U.lerp(72 + 168 * lit, 96 + 140 * hot, hot); px[o + 2] = U.lerp(128 + 92 * lit, 46 + 60 * hot, hot);
    px[o + 3] = 255 * (1 - Math.exp(-d * 3.6));
  };
  const puffs = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = N; return c; });
  let image;

  // How wrong a puff is: the thickness compared with all the pictures of the simulation, in percent of the smoke.
  function wrong(kind, A, B, t, time) {
    const truth = bake[time].d;
    let off = 0, sum = 0;
    for (let y = 1; y < N; y += 4) for (let x = 1; x < N; x += 4) { const k = y * N + x, real = truth[k]; pixel(kind, A, B, t, x, y); off += Math.abs(mixed[0] - real); sum += real; }
    return [off, sum];
  }

  let back;
  function scene(w, h) {
    back = document.createElement('canvas'); back.width = w * 2; back.height = h * 2;
    const g = back.getContext('2d'); g.scale(2, 2);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#1f4a6e'); sky.addColorStop(0.5, '#3f8a98'); sky.addColorStop(0.8, '#f2b98a'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) U.circle(g, U.hash(i, 1) * w, U.hash(i, 2) * 110, 0.7 + U.hash(i, 3), 'rgba(255,244,214,.6)');
    g.fillStyle = '#2f7f8c'; g.fillRect(0, h - 46, w, 46);
    g.fillStyle = 'rgba(255,214,170,.5)'; for (let i = 0; i < 12; i++) g.fillRect(U.hash(i, 5) * w, h - 43 + U.hash(i, 6) * 38, 10 + U.hash(i, 7) * 18, 1.5);
    const x = w / 2, y = h - 20;
    g.fillStyle = '#226273'; g.beginPath(); g.ellipse(x, y + 5, 88, 13, 0, 0, 7); g.fill();
    g.fillStyle = '#f0d49a'; g.beginPath(); g.ellipse(x, y, 82, 11, 0, 0, 7); g.fill();
    const side = g.createLinearGradient(x - 60, 0, x + 60, 0); side.addColorStop(0, '#e28a72'); side.addColorStop(0.45, '#b9566a'); side.addColorStop(1, '#6b3659');
    g.fillStyle = side; g.beginPath(); g.moveTo(x - 62, y); g.quadraticCurveTo(x - 30, y - 12, x - 17, y - 50); g.lineTo(x + 17, y - 50); g.quadraticCurveTo(x + 30, y - 12, x + 62, y); g.quadraticCurveTo(x, y + 12, x - 62, y); g.fill();
    g.fillStyle = '#ffb35c'; g.beginPath(); g.moveTo(x - 17, y - 50); g.lineTo(x + 17, y - 50); g.lineTo(x + 19, y - 42); g.quadraticCurveTo(x + 13, y - 34, x + 9, y - 42); g.quadraticCurveTo(x + 4, y - 20, x - 1, y - 40); g.quadraticCurveTo(x - 9, y - 30, x - 20, y - 41); g.fill();
    g.fillStyle = '#4a1f3b'; g.beginPath(); g.ellipse(x, y - 50, 17, 4.5, 0, 0, 7); g.fill();
    for (const [px, s] of [[-66, 1], [60, 0.8]]) { g.strokeStyle = '#7a4a3a'; g.lineWidth = 3.5 * s; g.beginPath(); g.moveTo(x + px, y + 1); g.quadraticCurveTo(x + px + 2, y - 12 * s, x + px + 7 * s, y - 24 * s); g.stroke(); for (let a = 0; a < 5; a++) { g.fillStyle = a % 2 ? '#4f9a6a' : '#3a7f62'; g.save(); g.translate(x + px + 7 * s, y - 24 * s); g.rotate(a * 0.78 - 0.1 + Math.PI); g.beginPath(); g.ellipse(9 * s, 0, 10 * s, 3.4 * s, 0.2, 0, 7); g.fill(); g.restore(); } }
  }
  const small = {}; // the sheet, printed small
  function print(count) {
    return (small[count] ||= (() => {
      const cols = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / cols), c = document.createElement('canvas'), tile = document.createElement('canvas');
      c.width = cols * 32; c.height = rows * 32; tile.width = tile.height = N;
      const g = c.getContext('2d'), tg = tile.getContext('2d'), img = tg.createImageData(N, N);
      g.fillStyle = '#22304a'; g.fillRect(0, 0, c.width, c.height);
      sheet(count).forEach((A, n) => { for (let k = 0; k < N * N; k++) { pixel(0, A, A, 0, k % N, Math.floor(k / N)); color(img.data, k * 4); } tg.putImageData(img, 0, 0); g.drawImage(tile, (n % cols) * 32, Math.floor(n / cols) * 32, 32, 32); });
      return { c, cols, rows };
    })());
  }

  define('flipbooks-and-motion-vectors', {
    h: H,
    tip: 'Drag sideways to move through time',
    hint: 'All three play the same few pictures. Slow it down, or drag sideways to move through time by hand. "Off by" compares each puff with the whole simulation of 64 pictures.',
    params: [
      { k: 'count', label: 'Pictures in the sheet', type: 'select', options: ['8', '16', '32', '64'], v: '16' },
      { k: 'speed', label: 'Speed', min: 0.05, max: 2, step: 0.05, v: 0.4, unit: '×' },
      { k: 'arrows', label: 'Show the vectors', type: 'bool', v: false },
    ],
    init: () => ({ time: 0, rest: 0, off: [0, 0, 0], sum: [0, 0, 0], show: [0, 0, 0], tick: 0, key: '' }),
    update(S, dt, P, I) {
      bake ||= simulate();
      if (I.mouse.down) { S.time = U.clamp((I.mouse.x / W - 0.08) / 0.84, 0, 1) * (ALL - 1); S.rest = 0; }
      else if (S.time < ALL - 1) S.time = Math.min(ALL - 1, S.time + dt * RATE * P.speed);
      else if ((S.rest += dt) > 0.25) { S.time = 0; S.rest = 0; }
      if (S.key !== P.count) { S.key = P.count; S.off.fill(0); S.sum.fill(0); S.tick = 0; }
      if (S.time > 4 && S.time < ALL - 12 && ++S.tick % 3 === 0) {
        // Only at the moments that the simulation has a picture of, so that nothing is compared with a guess.
        const pics = sheet(+P.count), moment = Math.floor(S.time), f = (moment / ALL) * pics.length, i = Math.min(pics.length - 1, Math.floor(f)), j = Math.min(pics.length - 1, i + 1);
        for (let k = 0; k < 3; k++) { const [off, sum] = wrong(k, pics[i], pics[j], f - i, moment); S.off[k] = S.off[k] * 0.99 + off; S.sum[k] = S.sum[k] * 0.99 + sum; }
        if (S.tick % 24 === 3) S.show = S.off.map((v, k) => (v / Math.max(1e-6, S.sum[k])) * 100);
      }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      bake ||= simulate();
      const pics = sheet(+P.count), last = pics.length - 1, f = (S.time / ALL) * pics.length, i = Math.min(last, Math.floor(f)), j = Math.min(last, i + 1), t = f - i;
      const { c, cols, rows } = print(+P.count), names = ['Hard cuts', 'Cross-fade', 'Motion vectors'];
      U.pair(ctx, H, names.map((label, k) => ({ label, good: k === 2, verdict: `off by ${S.show[k].toFixed(0)}%` })), (ctx, w, top, bottom, k) => {
        const h = bottom - top;
        if (!back) scene(w, h);
        ctx.drawImage(back, 0, top, w, h);
        const g = puffs[k].getContext('2d'); image ||= g.createImageData(N, N);
        for (let y = 0, o = 0; y < N; y++) for (let x = 0; x < N; x++, o += 4) { pixel(k, pics[i], pics[j], t, x, y); if (mixed[0] < 0.004) image.data[o + 3] = 0; else color(image.data, o); }
        g.putImageData(image, 0, 0);
        const left = w / 2 - SIZE / 2, up = bottom - 70 - SIZE * 0.9;
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(puffs[k], left, up, SIZE, SIZE);
        if (P.arrows && k === 2) {
          const A = pics[i], z = SIZE / N;
          ctx.strokeStyle = '#12324a'; ctx.lineWidth = 1.6; ctx.beginPath();
          for (let y = 4; y < N; y += 8) for (let x = 4; x < N; x += 8) { const q = y * N + x; if (A.d[q] < 0.06) continue; const x1 = left + x * z, y1 = up + y * z, x2 = x1 + A.mx[q] * z, y2 = y1 + A.my[q] * z, a = Math.atan2(y2 - y1, x2 - x1); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2 - 5 * Math.cos(a - 0.6), y2 - 5 * Math.sin(a - 0.6)); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 5 * Math.cos(a + 0.6), y2 - 5 * Math.sin(a + 0.6)); }
          ctx.stroke();
        }
        // The sheet, with a frame around what is on screen now. The fainter one is the picture that is blended in.
        const cell = Math.min(52 / cols, 52 / rows), sx = 10, sy = top + 10;
        ctx.fillStyle = '#f7ead0'; ctx.fillRect(sx - 3, sy - 3, cols * cell + 6, rows * cell + 6);
        ctx.drawImage(c, sx, sy, cols * cell, rows * cell);
        const mark = (n, alpha) => { ctx.globalAlpha = alpha; ctx.strokeStyle = C.yellow; ctx.lineWidth = 2; ctx.strokeRect(sx + (n % cols) * cell, sy + Math.floor(n / cols) * cell, cell, cell); ctx.globalAlpha = 1; };
        if (k) { mark(j, Math.max(0.15, t)); mark(i, Math.max(0.15, 1 - t)); } else mark(i, 1);
      });
    },
  });
})();
