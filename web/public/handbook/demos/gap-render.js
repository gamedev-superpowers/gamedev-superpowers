// Four rendering lessons with the real algorithm running on a small image, in plain JavaScript:
// svgf-denoising, stochastic-texture-filtering, neural-texture-compression, visibility-buffer-materials.
(() => {
  const { U, define } = window.Demo, { C, clamp, lerp } = U;
  const HEAD = 28;
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const byte = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : v * 255) | 0;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const box = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

  // A small pixel image that is computed on the CPU and shown enlarged.
  function picture(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const c = canvas.getContext('2d', { willReadFrequently: true }), img = new ImageData(w, h);
    img.data.fill(255);
    return { w, h, canvas, d: img.data, flush() { c.putImageData(img, 0, 0); } };
  }
  function show(g, pic, x, y, w, h, crop = [0, 0, pic.w, pic.h]) {
    g.imageSmoothingEnabled = false;
    g.drawImage(pic.canvas, ...crop, x, y, w, h);
  }

  // Views in a grid, each under one header strip: name on the left, measured result on the right.
  function grid(ctx, views, columns, cellH, fn) {
    const w = 640 / columns, m = ctx.getTransform();
    const at = (i) => [(i % columns) * w, Math.floor(i / columns) * cellH];
    U.views = views.map((v, i) => { const [x, y] = at(i); return { label: v.label, x: m.e + x * m.a, y: m.f + y * m.d, w: w * m.a, h: cellH * m.d }; });
    U.captions = views.filter((v) => v.caption).map((v) => ({ color: v.color || C.ink, caption: v.caption }));
    views.forEach((v, i) => {
      const [x, y] = at(i);
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0, 0, w, cellH); ctx.clip();
      fn(ctx, w, HEAD, i);
      box(ctx, 0, 0, w, HEAD, C.bg);
      box(ctx, 0, HEAD - 1, w, 1, C.rule);
      if (v.color) U.circle(ctx, 15, 14, 3.5, v.color);
      U.text(ctx, v.label, v.color ? 25 : 12, 18, C.ink, 11.5);
      if (v.result) U.text(ctx, v.result, w - 10, 18, v.color || C.mute, 11, 'right');
      if (x) box(ctx, 0, 0, 2, cellH, C.bg);
      ctx.restore();
    });
  }

  // ------------------------------------------------------------------ SVGF
  // One light path per pixel in a small room, then the filter of Schied and coauthors (2017).
  const RW = 160, RH = 80, RN = RW * RH, SLICES = 4;
  const LAMP_Y = 3.1, LAMP_R = 0.45, LAMP_POWER = 15;
  const ROOM = { x: 3.1, z: 2.6, top: 3.2 };
  // Boxes: x0,y0,z0,x1,y1,z1. A stool (seat and four legs) and a crate.
  const BOXES = [[-1.95, 0.85, -0.35, -0.65, 1, 0.75], [-1.9, 0, -0.3, -1.76, 0.85, -0.16], [-0.84, 0, -0.3, -0.7, 0.85, -0.16], [-1.9, 0, 0.56, -1.76, 0.85, 0.7], [-0.84, 0, 0.56, -0.7, 0.85, 0.7],
    [1.35, 0, 0.75, 2.55, 1.2, 1.95]];
  const BALLS = [{ x: -1.3, y: 1.36, z: 0.2, r: 0.36 }, { x: 0, y: 0.42, z: 0, r: 0.42 }];
  const FLOOR = 1, BACK = 2, LEFT = 3, RIGHT = 4, BOX = 5, BALL = 11;
  const PAINT = [C.ink, C.yellow, '#b9b2a4', C.accent, C.teal, '#b98a5c', '#b98a5c', '#b98a5c', '#b98a5c', '#b98a5c', C.violet, C.ink, C.blue].map((h) => rgb(h).map((v) => (v / 255) ** 2.2));

  // Closest hit along a ray. The result lands in `hit`, so that no garbage is made per ray.
  const hit = { t: 0, id: 0, nx: 0, ny: 0, nz: 0 };
  function trace(ox, oy, oz, dx, dy, dz) {
    let t = 1e9, id = 0, nx = 0, ny = 0, nz = 0, s;
    if (dy < 0) { t = -oy / dy; id = FLOOR; ny = 1; }
    if (dz > 0 && (s = (ROOM.z - oz) / dz) < t) { t = s; id = BACK; ny = 0; nz = -1; }
    if (dx < 0 && (s = (-ROOM.x - ox) / dx) < t) { t = s; id = LEFT; ny = nz = 0; nx = 1; }
    if (dx > 0 && (s = (ROOM.x - ox) / dx) < t) { t = s; id = RIGHT; ny = nz = 0; nx = -1; }
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    for (let k = 0; k < 6; k++) {
      const b = BOXES[k];
      const ax = (b[dx > 0 ? 0 : 3] - ox) * ix, ay = (b[dy > 0 ? 1 : 4] - oy) * iy, az = (b[dz > 0 ? 2 : 5] - oz) * iz;
      const near = Math.max(ax, ay, az);
      if (near < 1e-3 || near >= t) continue;
      if (near > (b[dx > 0 ? 3 : 0] - ox) * ix || near > (b[dy > 0 ? 4 : 1] - oy) * iy || near > (b[dz > 0 ? 5 : 2] - oz) * iz) continue;
      t = near; id = BOX + k; nx = ny = nz = 0;
      if (near === ax) nx = dx > 0 ? -1 : 1; else if (near === ay) ny = dy > 0 ? -1 : 1; else nz = dz > 0 ? -1 : 1;
    }
    for (let k = 0; k < 2; k++) {
      const q = BALLS[k], x = ox - q.x, y = oy - q.y, z = oz - q.z, b = x * dx + y * dy + z * dz, d = b * b - (x * x + y * y + z * z - q.r * q.r);
      if (d <= 0) continue;
      s = -b - Math.sqrt(d);
      if (s < 1e-3 || s >= t) continue;
      t = s; id = BALL + k; nx = (x + dx * s) / q.r; ny = (y + dy * s) / q.r; nz = (z + dz * s) / q.r;
    }
    hit.t = t; hit.id = id; hit.nx = nx; hit.ny = ny; hit.nz = nz;
  }
  // Is anything between a point and the lamp? The walls never are.
  function blocked(ox, oy, oz, dx, dy, dz, far) {
    for (let k = 0; k < 2; k++) {
      const q = BALLS[k], x = ox - q.x, y = oy - q.y, z = oz - q.z, b = x * dx + y * dy + z * dz, d = b * b - (x * x + y * y + z * z - q.r * q.r);
      if (d > 0 && b < 0 && -b - Math.sqrt(d) > 1e-3 && -b - Math.sqrt(d) < far) return true;
    }
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    for (let k = 0; k < 6; k++) {
      const b = BOXES[k];
      const near = Math.max((b[dx > 0 ? 0 : 3] - ox) * ix, (b[1] - oy) * iy, (b[dz > 0 ? 2 : 5] - oz) * iz);
      const exit = Math.min((b[dx > 0 ? 3 : 0] - ox) * ix, (b[4] - oy) * iy, (b[dz > 0 ? 5 : 2] - oz) * iz);
      if (near < exit && exit > 1e-3 && near < far) return true;
    }
    return false;
  }
  function albedo(id, x, y, z, out) {
    const p = PAINT[id];
    let k = 1;
    if (id === FLOOR) k = (Math.floor(x * 1.25 + 20) + Math.floor(z * 1.25 + 20)) & 1 ? 0.8 : 0.3;
    else if (id === BACK && Math.abs(x - 0.2) < 0.75 && Math.abs(y - 1.75) < 0.5) { // a striped picture on the wall
      const edge = Math.abs(x - 0.2) > 0.68 || Math.abs(y - 1.75) > 0.43, stripe = Math.floor((x + y) * 5) & 1;
      const q = PAINT[edge ? BOX : stripe ? LEFT : 0]; out[0] = q[0]; out[1] = q[1]; out[2] = q[2]; return;
    } else if (id === BALL + 1) k = Math.abs(y - BALLS[1].y) < 0.1 ? 1.5 : 0.8;
    out[0] = p[0] * k; out[1] = p[1] * k; out[2] = p[2] * k;
  }

  function roomState() {
    const f = (n = 1) => new Float32Array(RN * n);
    const layer = () => ({ color: f(3), m1: f(), m2: f(), len: f(), pos: f(3), normal: f(3), id: new Uint8Array(RN) });
    return { t: 0, slice: 0, clock: 0, frame: 0, seed: 1234567, old: layer(), now: layer(), noisy: f(3), base: f(3), variance: f(),
      work: [f(3), f(3)], spread: [f(), f()], shown: [f(), f(), f()], flicker: [0, 0, 0], lamp: { x: 0.4, z: -0.3 }, cam: null, was: null, ballWas: [0, 0, 0],
      views: [0, 1, 2, 3].map(() => picture(RW, RH)) };
  }
  function moveRoom(S, P) {
    const ball = BALLS[1], t = S.t;
    S.ballWas = [ball.x, ball.y, ball.z];
    ball.x = 0.45 + Math.sin(t * 0.8) * 1.05; ball.z = -0.95 + Math.cos(t * 0.8) * 0.35; ball.y = 0.42 + Math.abs(Math.sin(t * 2.4)) * 0.4;
    S.lamp.x = 0.4 + (P.lamp ? Math.sin(t * 0.9) * 1.7 : 0);
    S.was = S.cam;
    S.cam = { x: Math.sin(t * 0.25) * 0.35, y: 1.55, z: -4.3, f: 1.16 * RH };
    S.was ||= S.cam;
  }
  const dir = new Float64Array(3), tint = new Float64Array(3);
  // One random point on the lamp, one shadow ray. Returns the light arriving at the surface.
  function lampLight(S, x, y, z, nx, ny, nz, r1, r2) {
    let lx = S.lamp.x + (r1 * 2 - 1) * LAMP_R - x, ly = LAMP_Y - y, lz = S.lamp.z + (r2 * 2 - 1) * LAMP_R - z;
    const d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2);
    lx /= d; ly /= d; lz /= d;
    const c = nx * lx + ny * ly + nz * lz;
    if (c <= 0 || ly <= 0 || blocked(x + nx * 2e-3, y + ny * 2e-3, z + nz * 2e-3, lx, ly, lz, d)) return 0;
    return LAMP_POWER * c * ly / (Math.PI * d2);
  }
  function renderRoom(S) {
    const { now, noisy, base, cam } = S;
    let seed = S.seed;
    const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; let v = seed; v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d); return ((v ^ (v >>> 13)) >>> 0) / 4294967296; };
    for (let y = 0, i = 0; y < RH; y++) for (let x = 0; x < RW; x++, i++) {
      const vx = (x + 0.5 - RW / 2) / cam.f, vy = (RH * 0.44 - y - 0.5) / cam.f, vl = 1 / Math.sqrt(1 + vx * vx + vy * vy);
      trace(cam.x, cam.y, cam.z, vx * vl, vy * vl, vl);
      const { t, id, nx, ny, nz } = hit, px = cam.x + vx * vl * t, py = cam.y + vy * vl * t, pz = cam.z + vl * t, k = i * 3;
      now.id[i] = id; now.pos[k] = px; now.pos[k + 1] = py; now.pos[k + 2] = pz; now.normal[k] = nx; now.normal[k + 1] = ny; now.normal[k + 2] = nz;
      albedo(id, px, py, pz, tint);
      base[k] = tint[0]; base[k + 1] = tint[1]; base[k + 2] = tint[2];
      const direct = lampLight(S, px, py, pz, nx, ny, nz, rand(), rand());
      // One bounce in a random direction: normal plus a random point on a sphere is cosine weighted.
      const h = rand() * 2 - 1, a = rand() * 6.2832, r = Math.sqrt(1 - h * h);
      dir[0] = nx + Math.cos(a) * r; dir[1] = ny + h; dir[2] = nz + Math.sin(a) * r;
      const l = 1 / (Math.hypot(dir[0], dir[1], dir[2]) + 1e-9), dx = dir[0] * l + 1e-7, dy = dir[1] * l + 1e-7, dz = dir[2] * l + 1e-7;
      trace(px + nx * 2e-3, py + ny * 2e-3, pz + nz * 2e-3, dx, dy, dz);
      const s = hit.t, qx = px + dx * s, qy = py + dy * s, qz = pz + dz * s;
      let second = 0;
      if (qy < ROOM.top && qz > -4.4) {
        albedo(hit.id, qx, qy, qz, tint);
        second = Math.min(4, lampLight(S, qx, qy, qz, hit.nx, hit.ny, hit.nz, rand(), rand()));
      }
      noisy[k] = direct + second * tint[0]; noisy[k + 1] = direct + second * tint[1]; noisy[k + 2] = direct + second * tint[2];
    }
    S.seed = seed;
  }
  const bright = (a, k) => a[k] * 0.3 + a[k + 1] * 0.5 + a[k + 2] * 0.2;
  // Follow each surface point back to where it was last frame, and add this frame to what was there.
  function accumulate(S) {
    const { now, old, noisy, was, variance } = S, ball = BALLS[1], mx = ball.x - S.ballWas[0], my = ball.y - S.ballWas[1], mz = ball.z - S.ballWas[2];
    for (let i = 0; i < RN; i++) {
      const k = i * 3, id = now.id[i], moved = id === BALL + 1;
      const px = now.pos[k] - (moved ? mx : 0), py = now.pos[k + 1] - (moved ? my : 0), pz = now.pos[k + 2] - (moved ? mz : 0);
      const nx = now.normal[k], ny = now.normal[k + 1], nz = now.normal[k + 2];
      const z = pz - was.z, sx = (px - was.x) / z * was.f + RW / 2 - 0.5, sy = RH * 0.44 - 0.5 - (py - was.y) / z * was.f;
      const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
      let sum = 0, r = 0, g = 0, b = 0, m1 = 0, m2 = 0, len = 0;
      if (S.frame) for (let q = 0; q < 4; q++) {
        const x = x0 + (q & 1), y = y0 + (q >> 1);
        if (x < 0 || y < 0 || x >= RW || y >= RH) continue;
        const j = y * RW + x, o = j * 3;
        if (old.id[j] !== id || old.normal[o] * nx + old.normal[o + 1] * ny + old.normal[o + 2] * nz < 0.85) continue;
        if (Math.abs((old.pos[o] - px) * nx + (old.pos[o + 1] - py) * ny + (old.pos[o + 2] - pz) * nz) > 0.06) continue;
        const w = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy);
        sum += w; r += w * old.color[o]; g += w * old.color[o + 1]; b += w * old.color[o + 2];
        m1 += w * old.m1[j]; m2 += w * old.m2[j]; len += w * old.len[j];
      }
      const l = bright(noisy, k), ok = sum > 0.01, n = ok ? Math.min(32, len / sum + 1) : 1, a = Math.max(0.1, 1 / n), h = ok ? (1 - a) / sum : 0, aa = ok ? a : 1;
      now.color[k] = r * h + noisy[k] * aa; now.color[k + 1] = g * h + noisy[k + 1] * aa; now.color[k + 2] = b * h + noisy[k + 2] * aa;
      now.m1[i] = m1 * h + l * aa; now.m2[i] = m2 * h + l * l * aa; now.len[i] = n;
      variance[i] = Math.max(0, now.m2[i] - now.m1[i] * now.m1[i]);
    }
    // Too little history to know the variance in time: estimate it from the neighbors instead.
    for (let i = 0; i < RN; i++) if (now.len[i] < 4) {
      const x = i % RW, y = (i / RW) | 0, id = now.id[i];
      let n = 0, a = 0, b = 0;
      for (let v = Math.max(0, y - 3); v <= Math.min(RH - 1, y + 3); v++) for (let u = Math.max(0, x - 3); u <= Math.min(RW - 1, x + 3); u++) {
        const j = v * RW + u;
        if (now.id[j] === id) { n++; a += now.m1[j]; b += now.m2[j]; }
      }
      variance[i] = Math.max(0, b / n - (a / n) ** 2) * 4 / now.len[i];
    }
  }
  const TAP = [1 / 16, 1 / 4, 3 / 8, 1 / 4, 1 / 16];
  const FALL = Float32Array.from({ length: 1025 }, (_, i) => Math.exp(-i / 128)); // exp(-x) for x in 0..8
  // One level of the a-trous filter: 5 x 5 taps, `step` pixels apart.
  function blurLevel(S, from, to, varFrom, varTo, step, guided) {
    const { pos, normal, id } = S.now;
    for (let y = 0, i = 0; y < RH; y++) for (let x = 0; x < RW; x++, i++) {
      const k = i * 3, me = id[i], nx = normal[k], ny = normal[k + 1], nz = normal[k + 2], px = pos[k], py = pos[k + 1], pz = pos[k + 2], l = bright(from, k);
      const right = x < RW - 1 ? 1 : 0, down = y < RH - 1 ? RW : 0;
      const local = varFrom[i] * 0.5 + (varFrom[i - (x ? 1 : 0)] + varFrom[i + right] + varFrom[i - (y ? RW : 0)] + varFrom[i + down]) * 0.125;
      const sharp = 128 / (4 * Math.sqrt(local) + 1e-2);
      let sum = 0, r = 0, g = 0, b = 0, vs = 0;
      for (let v = -2; v <= 2; v++) {
        const yy = y + v * step;
        if (yy < 0 || yy >= RH) continue;
        for (let u = -2; u <= 2; u++) {
          const xx = x + u * step;
          if (xx < 0 || xx >= RW) continue;
          const j = yy * RW + xx, o = j * 3;
          let w = TAP[u + 2] * TAP[v + 2];
          if (guided) {
            if (Math.abs((pos[o] - px) * nx + (pos[o + 1] - py) * ny + (pos[o + 2] - pz) * nz) > 0.05) continue; // depth
            let n = normal[o] * nx + normal[o + 1] * ny + normal[o + 2] * nz; // normal, to the 128th power
            if (n < 0.95) continue;
            if (n < 0.9999) { n *= n; n *= n; n *= n; n *= n; n *= n; n *= n; n *= n; w *= n; }
            const e = Math.abs(from[o] * 0.3 + from[o + 1] * 0.5 + from[o + 2] * 0.2 - l) * sharp; // brightness, against the noise
            if (e >= 1024) continue;
            w *= FALL[e | 0];
          }
          sum += w; r += w * from[o]; g += w * from[o + 1]; b += w * from[o + 2]; vs += w * w * varFrom[j];
        }
      }
      sum = 1 / sum;
      to[k] = r * sum; to[k + 1] = g * sum; to[k + 2] = b * sum; varTo[i] = vs * sum * sum;
    }
  }
  function develop(S, which, light) {
    const { d } = S.views[which === 2 ? 3 : which], shown = S.shown[which], { base } = S;
    let change = 0;
    for (let i = 0; i < RN; i++) {
      const k = i * 3, l = bright(light, k), tone = l / (1 + l);
      change += Math.abs(tone - shown[i]); shown[i] = tone;
      for (let c = 0; c < 3; c++) { const v = light[k + c] * base[k + c] * 1.9; d[i * 4 + c] = 255 * Math.sqrt(v / (1 + v)); }
    }
    S.flicker[which] = lerp(S.flicker[which], change / RN * 255, S.frame < 3 ? 1 : 0.08);
    S.views[which === 2 ? 3 : which].flush();
  }
  const HEAT = [C.bg2, '#3b3a63', C.violet, C.accent, C.yellow].map(rgb);
  function developVariance(S) {
    const { d } = S.views[2];
    for (let i = 0; i < RN; i++) {
      const v = Math.min(3.999, Math.sqrt(S.variance[i]) / (S.now.m1[i] * 0.6 + 0.12) * 4.5), a = HEAT[v | 0], b = HEAT[(v | 0) + 1], f = v % 1;
      for (let c = 0; c < 3; c++) d[i * 4 + c] = lerp(a[c], b[c], f);
    }
    S.views[2].flush();
  }
  // A picture is made in four slices, one per screen frame, so that no frame pays for all of it.
  function roomSlice(S, P) {
    const guided = P.filter !== EVEN;
    const levels = (a, b) => {
      for (let n = a; n < Math.min(b, P.levels); n++) {
        const o = n & 1;
        blurLevel(S, n ? S.work[1 - o] : S.now.color, S.work[o], n ? S.spread[1 - o] : S.variance, S.spread[o], 1 << n, guided);
        if (!n && guided) S.now.color.set(S.work[0]); // the first level goes back into the history
      }
    };
    if (S.slice === 0) { S.t += SLICES / 60; moveRoom(S, P); renderRoom(S); }
    else if (S.slice === 1) { accumulate(S); develop(S, 0, S.noisy); develop(S, 1, S.now.color); developVariance(S); levels(0, 1); }
    else if (S.slice === 2) levels(1, 3);
    else {
      levels(3, 5);
      develop(S, 2, P.levels ? S.work[(P.levels - 1) & 1] : S.now.color);
      [S.old, S.now] = [S.now, S.old];
      S.frame++;
    }
    S.slice = (S.slice + 1) % SLICES;
  }
  const EVEN = 'Same blur everywhere';
  define('svgf-denoising', {
    h: 376,
    hint: 'Every pixel gets one random light path. Follow the ball: where it uncovers floor, the noise map lights up and the filter there borrows from farther away. Then choose the same blur everywhere and look at the shadow under the stool.',
    params: [
      { k: 'filter', label: 'Filter', type: 'select', options: ['Guided by noise and edges', EVEN], v: 'Guided by noise and edges' },
      { k: 'levels', label: 'Filter passes', min: 0, max: 5, step: 1, v: 5 },
      { k: 'lamp', label: 'Swing the lamp', type: 'bool', v: false },
    ],
    init(P) { const S = roomState(); for (let i = 0; i < 6 * SLICES; i++) roomSlice(S, P); return S; },
    update(S, dt, P) {
      S.clock = Math.min(S.clock + dt * 60, 2);
      while (S.clock > 0.99) { S.clock -= 1; roomSlice(S, P); }
    },
    draw(ctx, S, P) {
      const flicker = (i) => `flicker ${S.flicker[i].toFixed(1)} / 255`, even = P.filter === EVEN;
      const reach = P.levels ? (4 * ((1 << P.levels) - 1) + 1) : 1;
      grid(ctx, [
        { label: '1. One path per pixel', color: C.bad, result: flicker(0) },
        { label: '2. Added up over frames', color: C.yellow, result: flicker(1) },
        { label: '3. How noisy each pixel still is' },
        { label: even ? '4. Same blur everywhere' : '4. Blur guided by 3', color: even ? C.bad : C.good, result: flicker(2),
          caption: even ? `Every pixel is averaged over ${reach} × ${reach} pixels, so edges and contact shadows go too.` : `Up to ${reach} × ${reach} pixels, and only from the same surface at a similar brightness.` },
      ], 2, 188, (g, w, top, i) => show(g, S.views[i], 0, top, 320, 160));
      HEAT.forEach((c, k) => box(ctx, 228 + k * 9, 197, 9, 9, `rgb(${c})`));
      U.text(ctx, 'calm', 222, 206, C.mute, 11, 'right'); U.text(ctx, 'noisy', 279, 206, C.mute, 11);
    },
  });

  // ------------------------------------------------------------------ Stochastic texture filtering
  const TEX = 128, SW = 160, SH = 92, HORIZON = 34;
  // Wet cobbles: color, normal and gloss of every texel.
  function cobbles() {
    const n = TEX * TEX, height = new Float32Array(n), color = new Float32Array(n * 3), normal = new Float32Array(n * 3), gloss = new Float32Array(n), rand = U.rng(5);
    const cells = 8, seeds = Array.from({ length: cells * cells }, () => [rand() * 0.5 + 0.25, rand() * 0.5 + 0.25, rand()]);
    const a = rgb('#5b6072'), b = rgb('#8d8273'), gap = rgb('#1b1d22');
    for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
      const u = x / TEX * cells, v = y / TEX * cells;
      let d1 = 9, d2 = 9, who = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = Math.floor(u) + i, cy = Math.floor(v) + j, s = seeds[((cy + cells) % cells) * cells + (cx + cells) % cells], d = Math.hypot(cx + s[0] - u, cy + s[1] - v);
        if (d < d1) { d2 = d1; d1 = d; who = s[2]; } else if (d < d2) d2 = d;
      }
      const k = y * TEX + x, edge = smooth(0.02, 0.42, d2 - d1), grit = U.hash(x, y, 3);
      height[k] = edge * 4.2 + grit * 0.35; gloss[k] = 0.25 + edge * 0.75;
      for (let c = 0; c < 3; c++) color[k * 3 + c] = ((edge < 0.12 ? gap[c] : lerp(a[c], b[c], who) * (0.75 + 0.35 * edge + 0.12 * grit)) / 255) ** 2.2;
    }
    const at = (x, y) => height[((y + TEX) % TEX) * TEX + (x + TEX) % TEX];
    for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
      const k = (y * TEX + x) * 3, dx = (at(x - 1, y) - at(x + 1, y)) * 0.32, dz = (at(x, y - 1) - at(x, y + 1)) * 0.32, l = 1 / Math.hypot(dx, 1, dz);
      normal[k] = dx * l; normal[k + 1] = l; normal[k + 2] = dz * l;
    }
    return { color, normal, gloss };
  }
  // A 32 x 32 blue noise mask by void and cluster: each new point goes where the others are farthest.
  function blueNoise() {
    const n = 32, energy = new Float32Array(n * n), rank = new Float32Array(n * n).fill(-1), rand = U.rng(9);
    for (let i = 0; i < n * n; i++) energy[i] = rand() * 1e-4;
    for (let k = 0; k < n * n; k++) {
      let best = -1;
      for (let i = 0; i < n * n; i++) if (rank[i] < 0 && (best < 0 || energy[i] < energy[best])) best = i;
      rank[best] = (k + 0.5) / (n * n);
      const bx = best % n, by = (best / n) | 0;
      for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) energy[((by + y + n) % n) * n + (bx + x + n) % n] += Math.exp(-(x * x + y * y) / 4.5);
    }
    return rank;
  }
  const LANTERNS = [{ x: -3.4, z: 8.5, y: 1.75, c: C.accent }, { x: 0.3, z: 11, y: 2.1, c: C.yellow }, { x: 4.4, z: 9.2, y: 1.9, c: C.info }].map((l) => ({ ...l, rgb: rgb(l.c).map((v) => (v / 255) ** 2.2) }));
  const EYE_Y = 1.25, FOCAL = 118, TEXELS = 34; // texels per meter of street
  let street;
  function streetData() {
    if (street) return street;
    const tex = cobbles(), n = SW * (SH - HORIZON), pre = { color: new Float32Array(n * 3), normal: new Float32Array(n * 3), gloss: new Float32Array(n) };
    const place = new Float32Array(n * 6); // world x, z, texture u, v, and the size of the pixel in texels
    for (let i = 0; i < n; i++) {
      const sy = ((i / SW) | 0) + 0.6, z = EYE_Y * FOCAL / sy, x = (i % SW + 0.5 - SW / 2) / FOCAL * z;
      const wide = Math.max(0, z / FOCAL * TEXELS), deep = z * z / (EYE_Y * FOCAL) * TEXELS;
      place.set([x, z, x * TEXELS + 4096, z * TEXELS, wide, Math.min(deep, 260)], i * 6);
      // What a sampler hands the shader: color, normal and gloss, each averaged over the pixel's footprint.
      const taps = wide < 0.5 && deep < 0.7 ? 1 : 48;
      for (let t = 0; t < taps; t++) {
        const u = place[i * 6 + 2] + wide * (((t + 0.5) * 0.7548777) % 1 - 0.5) - 0.5, v = place[i * 6 + 3] + place[i * 6 + 5] * ((t + 0.5) / taps - 0.5) - 0.5;
        const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv;
        for (let q = 0; q < 4; q++) {
          const w = (q & 1 ? fu : 1 - fu) * (q >> 1 ? fv : 1 - fv) / taps, k = ((iv + (q >> 1)) & 127) * TEX + ((iu + (q & 1)) & 127);
          for (let c = 0; c < 3; c++) { pre.color[i * 3 + c] += w * tex.color[k * 3 + c]; pre.normal[i * 3 + c] += w * tex.normal[k * 3 + c]; }
          pre.gloss[i] += w * tex.gloss[k];
        }
      }
    }
    return (street = { tex, pre, place, n, noise: blueNoise() });
  }
  const lit = new Float32Array(3);
  // Diffuse light plus sharp highlights. The highlight is a high power of the normal, which is why averaging normals first goes wrong.
  function shadeStreet(lamps, x, z, color, normal, gloss, k, g, shiny) {
    let nx = 0, ny = 1, nz = 0;
    if (shiny) { nx = normal[k]; ny = normal[k + 1]; nz = normal[k + 2]; const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; }
    const vl = 1 / Math.sqrt(x * x + EYE_Y * EYE_Y + z * z), vx = -x * vl, vy = EYE_Y * vl, vz = -z * vl;
    let r = 0.035, gg = 0.045, b = 0.085, sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < 3; i++) {
      const lamp = lamps[i], lx = lamp.x - x, lz = lamp.z - z, d2 = lx * lx + lamp.y * lamp.y + lz * lz, il = 1 / Math.sqrt(d2);
      const c = Math.max(0, shiny ? (nx * lx + ny * lamp.y + nz * lz) * il : lamp.y * il), e = c * 3.2 / (1 + d2 * 0.35);
      r += e * lamp.rgb[0]; gg += e * lamp.rgb[1]; b += e * lamp.rgb[2];
      if (!shiny) continue;
      const hx = lx * il + vx, hy = lamp.y * il + vy, hz = lz * il + vz;
      let s = (nx * hx + ny * hy + nz * hz) / Math.sqrt(hx * hx + hy * hy + hz * hz);
      if (s < 0.93) continue;
      s *= s; s *= s; s *= s; s *= s; s *= s; s *= s; s *= s; s *= s; // to the 256th power
      s *= 2.6 * gloss[g];
      sr += s * lamp.rgb[0]; sg += s * lamp.rgb[1]; sb += s * lamp.rgb[2];
    }
    lit[0] = color[k] * r * 3 + sr; lit[1] = color[k + 1] * gg * 3 + sg; lit[2] = color[k + 2] * b * 3 + sb;
  }
  // Night street behind the cobbles, drawn once.
  function backdrop() {
    const c = document.createElement('canvas'); c.width = SW; c.height = HORIZON;
    const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, HORIZON), rand = U.rng(21);
    sky.addColorStop(0, '#0d1226'); sky.addColorStop(1, '#2b2a4c'); g.fillStyle = sky; g.fillRect(0, 0, SW, HORIZON);
    for (let i = 0; i < 26; i++) box(g, (rand() * SW) | 0, (rand() * 14) | 0, 1, 1, '#ffffff66');
    for (let x = -4; x < SW;) {
      const w = 13 + (rand() * 10 | 0), h = 13 + (rand() * 9 | 0), top = HORIZON - h, wall = rand() < 0.5 ? '#14162a' : '#191a31';
      box(g, x, top, w, h, wall);
      for (let k = 0; k < w / 2 + 1; k++) box(g, x + k - 1, top - Math.min(k, 6), w - 2 * k + 2, 1, '#0e1020');
      for (let v = top + 4; v < HORIZON - 4; v += 6) for (let u = x + 3; u < x + w - 3; u += 5) if (rand() < 0.55) box(g, u, v, 2, 3, rand() < 0.7 ? '#e9b860' : '#5a5f88');
      x += w;
    }
    return c;
  }
  const NORMALS = 'Normals and gloss', FLAT = 'Color only', GOLD = 0.61803399, SILVER = 0.7548777;
  // The pixel shown up close: a spot between four stones of different color.
  const CLOSE = { u: 0.68, v: 0.36 };
  function streetFrame(S, P) {
    const { tex, pre, place, n, noise } = S.data, shiny = P.map === NORMALS, a = 2 / (P.frames + 1), f = S.frame++, white = P.noise === 'White';
    const rand = S.rand, [first, second] = S.pics, d0 = first.d, d1 = second.d, mean = S.mean;
    const o1 = (f * GOLD) % 1, o2 = (f * SILVER) % 1, o3 = (f * 0.5698403) % 1, o4 = (f * 0.8191725) % 1;
    LANTERNS.forEach((l, i) => { const s = S.lamps[i]; s.x = l.x + Math.sin(S.t * 0.7 + i * 1.9) * 0.9; s.y = l.y + Math.cos(S.t * 1.4 + i * 3.8) * 0.08; s.z = l.z; });
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const p = i * 6, k = i * 3, x = place[p], z = place[p + 1], o = (i + SW * HORIZON) * 4;
      shadeStreet(S.lamps, x, z, pre.color, pre.normal, pre.gloss, k, i, shiny);
      for (let c = 0; c < 3; c++) d0[o + c] = 255 * Math.sqrt(lit[c] / (1 + lit[c]) * 1.25);
      const sx = i % SW, sy = (i / SW) | 0;
      let r1, r2, r3, r4;
      if (white) { r1 = rand(); r2 = rand(); r3 = rand(); r4 = rand(); }
      else {
        r1 = (noise[(sy & 31) * 32 + (sx & 31)] + o1) % 1; r2 = (noise[((sy + 17) & 31) * 32 + ((sx + 11) & 31)] + o2) % 1;
        r3 = (noise[((sy + 7) & 31) * 32 + ((sx + 22) & 31)] + o3) % 1; r4 = (noise[((sy + 25) & 31) * 32 + ((sx + 5) & 31)] + o4) % 1;
      }
      // A random spot inside the pixel, then one of its four texels, with the bilinear weight as the chance.
      const tu = Math.floor(place[p + 2] + place[p + 4] * (r1 - 0.5) - 0.5 + r3) & 127, tv = Math.floor(place[p + 3] + place[p + 5] * (r2 - 0.5) - 0.5 + r4) & 127, t = tv * TEX + tu;
      shadeStreet(S.lamps, x, z, tex.color, tex.normal, tex.gloss, t * 3, t, shiny);
      for (let c = 0; c < 3; c++) {
        const was = mean[k + c], now = was + (lit[c] - was) * (f ? a : 1);
        mean[k + c] = now;
        const v = 255 * Math.sqrt(now / (1 + now) * 1.25);
        if (c === 1) moved += Math.abs(v - d1[o + 1]);
        d1[o + c] = v;
      }
    }
    S.flicker = lerp(S.flicker, moved / n, f < 3 ? 1 : 0.06);
  }
  function closeUp(S) { // one more random pick for the single pixel at the bottom
    const u = S.rand(), v = S.rand();
    S.pick = (u < CLOSE.u ? 1 : 0) + (v < CLOSE.v ? 2 : 0);
    if (S.picks.reduce((x, y) => x + y) >= 240) S.picks.fill(0);
    S.picks[S.pick]++;
  }
  define('stochastic-texture-filtering', {
    h: 352,
    hint: 'The street is the same on both sides. Blending normals before shading flattens the far stones into a mirror. Shading one random texel at a time keeps them rough. Average 1 frame to see the raw noise, then switch the map to color only.',
    params: [
      { k: 'map', label: 'Texture read', type: 'select', options: [NORMALS, FLAT], v: NORMALS },
      { k: 'frames', label: 'Frames averaged', min: 1, max: 32, step: 1, v: 16 },
      { k: 'noise', label: 'Noise', type: 'select', options: ['Blue', 'White'], v: 'Blue' },
    ],
    init(P) {
      const data = streetData(), S = { t: 0, clock: 0, frame: 0, flicker: 0, data, rand: U.rng(77), lamps: LANTERNS.map((l) => ({ ...l })), mean: new Float32Array(data.n * 3), pics: [picture(SW, SH), picture(SW, SH)], back: backdrop(), picks: [0, 0, 0, 0], pick: 0, tick: 0 };
      for (let i = 0; i < 24; i++) streetFrame(S, P);
      for (let i = 0; i < 40; i++) closeUp(S);
      return S;
    },
    update(S, dt, P) {
      S.t += dt; S.clock = Math.min(S.clock + dt * 60, 2); S.tick += dt;
      if (S.clock > 0.99) { S.clock -= 1; streetFrame(S, P); }
      while (S.tick > 0.1) { S.tick -= 0.1; closeUp(S); }
    },
    draw(ctx, S, P) {
      const same = P.map === FLAT;
      grid(ctx, [
        { label: 'Blend the texels, then shade', color: same ? C.good : C.bad, result: same ? 'same picture' : 'far stones go flat', caption: same ? 'Color goes through the shading in a straight line, so the order does not matter.' : 'The far normals average to one that points straight up.' },
        { label: 'Shade one random texel', color: C.good, result: `flicker ${S.flicker.toFixed(1)} / 255`, caption: P.frames === 1 ? 'One texel per pixel and no average: this is the raw noise.' : `One texel per pixel per frame, averaged over about ${P.frames} frames.` },
      ], 2, HEAD + SH * 2, (g, w, top, i) => {
        S.pics[i].flush();
        show(g, S.pics[i], 0, top, SW * 2, SH * 2);
        g.drawImage(S.back, 0, top, SW * 2, HORIZON * 2);
        for (const l of S.lamps) {
          const x = (l.x / l.z * FOCAL + SW / 2) * 2, y = top + (HORIZON - (l.y - EYE_Y) / l.z * FOCAL) * 2 - 8, glow = g.createRadialGradient(x, y, 1, x, y, 26);
          glow.addColorStop(0, l.c + 'cc'); glow.addColorStop(1, l.c + '00');
          box(g, x - 1, top, 1, y - top, '#0008');
          box(g, x - 26, y - 26, 52, 52, glow); box(g, x - 4, y - 5, 8, 10, l.c); box(g, x - 2, y - 3, 4, 6, C.ink); box(g, x - 3, y - 7, 6, 2, C.bg);
        }
      });
      drawCloseUp(ctx, S, HEAD + SH * 2);
    },
  });
  const STONES = ['#c9553f', '#e3b65c', '#3f7d8c', '#dfe3d2'].map(rgb);
  function drawCloseUp(ctx, S, y) {
    box(ctx, 0, y, 640, 352 - y, C.bg); box(ctx, 0, y, 640, 1, C.rule);
    U.text(ctx, 'One pixel up close', 12, y + 20, C.ink, 11.5);
    const s = 48, x0 = 20, y0 = y + 32, weights = [0, 1, 2, 3].map((k) => (k & 1 ? CLOSE.u : 1 - CLOSE.u) * (k >> 1 ? CLOSE.v : 1 - CLOSE.v)), total = S.picks.reduce((a, b) => a + b, 0) || 1;
    STONES.forEach((c, k) => box(ctx, x0 + (k & 1) * s, y0 + (k >> 1) * s, s - 1, s - 1, `rgb(${c})`));
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.strokeRect(x0 + (S.pick & 1) * s + 1.5, y0 + (S.pick >> 1) * s + 1.5, s - 4, s - 4);
    // texel centers sit in the middle of the squares
    U.circle(ctx, x0 + s / 2 + CLOSE.u * s, y0 + s / 2 + CLOSE.v * s, 5, C.bg, C.ink); ctx.lineWidth = 1;
    U.text(ctx, 'weight', 196, y + 20, C.mute, 11, 'right'); U.text(ctx, `share of ${total} picks`, 212, y + 20, C.mute, 11);
    weights.forEach((w, k) => {
      const yy = y0 + 2 + k * 24, share = S.picks[k] / total, c = `rgb(${STONES[k]})`;
      box(ctx, 140, yy, 14, 14, c);
      U.text(ctx, `${Math.round(w * 100)}%`, 196, yy + 12, C.ink, 11.5, 'right');
      box(ctx, 212, yy, 150, 14, C.grid); box(ctx, 212, yy, Math.min(150, share * 240), 14, c);
      box(ctx, 212 + w * 240 - 1, yy - 3, 2, 20, C.ink);
    });
    const mix = (list) => `rgb(${[0, 1, 2].map((c) => Math.round(Math.sqrt(list.reduce((a, w, k) => a + w * STONES[k][c] ** 2, 0))))})`;
    [['this pick', `rgb(${STONES[S.pick]})`], ['picks so far', mix(S.picks.map((n) => n / total))], ['blended', mix(weights)]].forEach(([label, c], i) => {
      const x = 388 + i * 84;
      box(ctx, x, y0 + 12, i === 1 ? 84 : 72, 56, c);
      U.text(ctx, label, x + 36, y0 + 86, C.mute, 11, 'center');
    });
  }

  // ------------------------------------------------------------------ Neural texture compression
  // One material, eight channels per texel: color, normal x and y, roughness, metal, occlusion.
  const NT = 128, CH = 8, HIGH = 32, HIGH_CH = 8, LOW = 16, LOW_CH = 16, INPUTS = 4 * HIGH_CH + LOW_CH + 8, HIDDEN = 22;
  const BUDGET = 8192;
  function slabMaterial() {
    const n = NT * NT, height = new Float32Array(n), metal = new Float32Array(n), out = new Float32Array(n * CH), soft = new Float32Array(n);
    const star = (x, y) => { // distance to the outline of a compass rose
      let best = 99;
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, b = a + Math.PI / 8, ra = k & 1 ? 12 : k & 2 ? 21 : 32, rb = k & 1 ? ((k + 1) & 2 ? 21 : 32) : 12;
        const ax = Math.cos(a) * ra, ay = Math.sin(a) * ra, bx = Math.cos(b) * rb - ax, by = Math.sin(b) * rb - ay;
        const t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1);
        best = Math.min(best, Math.hypot(x - ax - bx * t, y - ay - by * t));
      }
      return best;
    };
    const crack = (x, y) => Math.abs(U.vnoise(x / 21, y / 21, 4) * 0.7 + U.vnoise(x / 8, y / 8, 5) * 0.3 - 0.5);
    for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) {
      const k = y * NT + x, r = Math.hypot(x - 63.5, y - 63.5), row = Math.floor(y / 32), sx = (x + (row & 1 ? 32 : 0)) % 64, sy = y % 32;
      const joint = Math.min(sx, 63 - sx, sy, 31 - sy), inlay = Math.min(Math.abs(r - 37), r < 37 ? star(x - 63.5, y - 63.5) + 0.7 : 99);
      const inside = r < 44, slab = inside ? smooth(0, 3, 44 - r) : smooth(0, 3.5, Math.min(joint, r - 44));
      const cut = smooth(0.0, 0.035, crack(x, y));
      metal[k] = 1 - smooth(1.5, 2.5, inlay);
      height[k] = slab * 4 + (inside ? 1.4 : 0) + (U.vnoise(x / 11, y / 11, 1) - 0.5) * 1.6 - (1 - cut) * 2.6 * (1 - metal[k]) * slab + metal[k] * 1.3;
    }
    const at = (a, x, y) => a[clamp(y, 0, NT - 1) * NT + clamp(x, 0, NT - 1)];
    for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) {
      let s = 0;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) s += at(height, x + i, y + j);
      soft[y * NT + x] = s / 49;
    }
    const stoneA = rgb('#4c5870'), stoneB = rgb('#8a8590'), moss = rgb('#5f8a3c'), gold = rgb('#f0b53f');
    for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) {
      const k = y * NT + x, o = k * CH, m = metal[k], open = clamp(1 - (soft[k] - height[k]) * 0.42, 0.15, 1);
      const green = (1 - m) * smooth(0.45, 0.75, U.vnoise(x / 17, y / 17, 7) + (1 - open) * 0.9 - 0.15), tone = U.vnoise(x / 13, y / 13, 9) * 0.7 + clamp(height[k] / 7, 0, 1) * 0.3;
      for (let c = 0; c < 3; c++) out[o + c] = lerp(lerp(lerp(stoneA[c], stoneB[c], tone), moss[c] * (0.7 + tone * 0.6), green), gold[c], m) / 255 * (0.55 + 0.45 * open);
      const dx = (at(height, x - 1, y) - at(height, x + 1, y)) * 0.5, dy = (at(height, x, y - 1) - at(height, x, y + 1)) * 0.5, l = Math.hypot(dx, dy, 1);
      out[o + 3] = dx / l * 0.5 + 0.5; out[o + 4] = dy / l * 0.5 + 0.5;
      out[o + 5] = lerp(lerp(0.72 - tone * 0.25, 0.95, green), 0.22, m); out[o + 6] = m; out[o + 7] = open;
    }
    return out;
  }

  // Block compression the ordinary way. A line through three channels with 2-bit indices (BC1), or one channel with 3-bit indices (BC4).
  function encodeBlock(data, size, bx, by, first, count, levels) {
    const v = [], mean = new Array(count).fill(0);
    for (let k = 0; k < 16; k++) { const o = ((by + (k >> 2)) * size + bx + (k & 3)) * CH + first, p = []; for (let c = 0; c < count; c++) { p.push(data[o + c]); mean[c] += data[o + c] / 16; } v.push(p); }
    let axis = new Array(count).fill(1);
    for (let it = 0; it < 8; it++) { // main direction of the 16 values
      const next = new Array(count).fill(1e-9);
      for (const p of v) { let d = 0; for (let c = 0; c < count; c++) d += (p[c] - mean[c]) * axis[c]; for (let c = 0; c < count; c++) next[c] += (p[c] - mean[c]) * d; }
      const l = Math.hypot(...next); axis = next.map((q) => q / l);
    }
    const along = v.map((p) => p.reduce((a, q, c) => a + (q - mean[c]) * axis[c], 0));
    let lo = Math.min(...along), hi = Math.max(...along), best = null;
    const grain = count === 3 ? [31, 63, 31] : [255];
    for (let it = 0; it < 4; it++) {
      const ends = [lo, hi].map((t) => mean.map((m, c) => Math.round(clamp(m + axis[c] * t, 0, 1) * grain[c]) / grain[c]));
      let err = 0, s = [0, 0, 0, 0, 0];
      const pick = v.map((p, k) => {
        let b = 0, be = 1e9;
        for (let q = 0; q < levels; q++) { let e = 0; for (let c = 0; c < count; c++) e += (p[c] - lerp(ends[0][c], ends[1][c], q / (levels - 1))) ** 2; if (e < be) { be = e; b = q; } }
        err += be; const t = b / (levels - 1); s = [s[0] + (1 - t) ** 2, s[1] + t * (1 - t), s[2] + t * t, s[3] + (1 - t) * along[k], s[4] + t * along[k]];
        return b;
      });
      if (!best || err < best.err) best = { err, ends, pick };
      const det = s[0] * s[2] - s[1] * s[1];
      if (Math.abs(det) < 1e-6) break;
      lo = (s[3] * s[2] - s[4] * s[1]) / det; hi = (s[4] * s[0] - s[3] * s[1]) / det; // best ends for these picks
    }
    best.pick.forEach((q, k) => { const o = ((by + (k >> 2)) * size + bx + (k & 3)) * CH + first; for (let c = 0; c < count; c++) data[o + c] = lerp(best.ends[0][c], best.ends[1][c], q / (levels - 1)); });
  }
  // The same number of bytes only pays for a quarter of the texels: BC1 color, BC5 normal, BC1 for the other three.
  function blockCompressed(full) {
    const half = NT / 2, small = new Float32Array(half * half * CH), out = new Float32Array(full.length);
    for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) for (let c = 0; c < CH; c++) small[((y >> 1) * half + (x >> 1)) * CH + c] += full[(y * NT + x) * CH + c] / 4;
    let bytes = 0;
    for (let y = 0; y < half; y += 4) for (let x = 0; x < half; x += 4) {
      for (const [first, count, levels] of [[0, 3, 4], [3, 1, 8], [4, 1, 8], [5, 3, 4]]) { encodeBlock(small, half, x, y, first, count, levels); bytes += 8; }
    }
    for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) { // bilinear, as the sampler would
      const u = clamp((x + 0.5) / 2 - 0.5, 0, half - 1), v = clamp((y + 0.5) / 2 - 0.5, 0, half - 1), iu = Math.min(half - 2, u | 0), iv = Math.min(half - 2, v | 0), fu = u - iu, fv = v - iv;
      for (let c = 0; c < CH; c++) { const s = (a, b) => small[((iv + b) * half + iu + a) * CH + c]; out[(y * NT + x) * CH + c] = lerp(lerp(s(0, 0), s(1, 0), fu), lerp(s(0, 1), s(1, 1), fu), fv); }
    }
    return { out, bytes };
  }

  // Two grids of 4-bit learned features and a three layer network with 8-bit weights, trained ahead of time for this one material.
  function unpackNetwork() {
    const raw = Uint8Array.from(atob(NETWORK), (c) => c.charCodeAt(0)), high = new Float32Array(HIGH * HIGH * HIGH_CH), low = new Float32Array(LOW * LOW * LOW_CH);
    let p = 0;
    for (const g of [high, low]) for (let i = 0; i < g.length; i += 2, p++) { g[i] = (raw[p] >> 4) / 15; g[i + 1] = (raw[p] & 15) / 15; }
    const layers = [[INPUTS, HIDDEN], [HIDDEN, HIDDEN], [HIDDEN, CH]].map(([from, to]) => {
      const scale = new DataView(raw.buffer).getFloat32(p, true), w = new Float32Array((from + 1) * to);
      p += 4;
      for (let i = 0; i < w.length; i++, p++) w[i] = ((raw[p] << 24) >> 24) * scale;
      return { from, to, w };
    });
    return { high, low, layers, bytes: raw.length, x: new Float32Array(INPUTS), h1: new Float32Array(HIDDEN), h2: new Float32Array(HIDDEN), y: new Float32Array(CH) };
  }
  function layer(l, x, y, last) {
    for (let j = 0, p = 0; j < l.to; j++) {
      let s = 0;
      for (let i = 0; i < l.from; i++) s += l.w[p++] * x[i];
      s += l.w[p++];
      y[j] = last || s > 0 ? s : s * 0.1;
    }
  }
  function decodeTexel(N, x, y) {
    const i = N.x, gx = x >> 2, gy = y >> 2;
    let p = 0;
    for (let q = 0; q < 4; q++) { const o = (((gy + (q >> 1)) % HIGH) * HIGH + (gx + (q & 1)) % HIGH) * HIGH_CH; for (let c = 0; c < HIGH_CH; c++) i[p++] = N.high[o + c]; }
    const u = x / 8, v = y / 8, iu = u | 0, iv = v | 0, fu = u - iu, fv = v - iv;
    const at = (a, b) => (((iv + b) % LOW) * LOW + (iu + a) % LOW) * LOW_CH, a = at(0, 0), b = at(1, 0), c = at(0, 1), d = at(1, 1);
    for (let k = 0; k < LOW_CH; k++) i[p++] = (N.low[a + k] * (1 - fu) + N.low[b + k] * fu) * (1 - fv) + (N.low[c + k] * (1 - fu) + N.low[d + k] * fu) * fv;
    for (const w of [4, 8]) { const s = 2 * Math.PI / w; i[p++] = Math.cos(x * s); i[p++] = Math.sin(x * s); i[p++] = Math.cos(y * s); i[p++] = Math.sin(y * s); }
    layer(N.layers[0], i, N.h1); layer(N.layers[1], N.h1, N.h2); layer(N.layers[2], N.h2, N.y, true);
    return N.y;
  }
  const VIEWS = ['Lit material', 'Color', 'Normal', 'Roughness, metal, occlusion'];
  function materialPicture(pic, tex, view, lx, ly) {
    const { d } = pic, base = VIEWS.indexOf(view);
    for (let k = 0; k < NT * NT; k++) {
      const o = k * CH, p = k * 4;
      if (base === 1) { d[p] = tex[o] * 255; d[p + 1] = tex[o + 1] * 255; d[p + 2] = tex[o + 2] * 255; continue; }
      if (base === 3) { d[p] = tex[o + 5] * 255; d[p + 1] = tex[o + 6] * 255; d[p + 2] = tex[o + 7] * 255; continue; }
      const nx = tex[o + 3] * 2 - 1, ny = tex[o + 4] * 2 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      if (base === 2) { d[p] = tex[o + 3] * 255; d[p + 1] = tex[o + 4] * 255; d[p + 2] = nz * 127 + 128; continue; }
      let x = lx - (k & 127), y = ly - (k >> 7), z = 34;
      const l2 = x * x + y * y + z * z, il = 1 / Math.sqrt(l2), fall = 2600 / (l2 + 1100); x *= il; y *= il; z *= il;
      const c = Math.max(0, nx * x + ny * y + nz * z), hl = 1 / Math.sqrt(x * x + y * y + (z + 1) * (z + 1)), h = Math.max(0, (nx * x + ny * y + nz * (z + 1)) * hl);
      const rough = clamp(tex[o + 5], 0.1, 1), a = rough * rough * rough * rough, q = h * h * (a - 1) + 1, m = clamp(tex[o + 6], 0, 1), spec = Math.min(5, a / (q * q) * 0.25) * c * fall, ao = tex[o + 7];
      for (let i = 0; i < 3; i++) { const t = Math.max(0, tex[o + i]), al = t * t; const v = al * ((c * fall * 2.1) * (1 - m * 0.75) + 0.24 * ao) + spec * lerp(0.09, al * 1.7, m) * 2; d[p + i] = 255 * Math.sqrt(v / (1 + v * 0.55)); }
    }
  }
  function errorPicture(pic, a, b) {
    for (let i = 0; i < a.length; i += 4) for (let c = 0; c < 3; c++) pic.d[i + c] = Math.abs(a[i + c] - b[i + c]) * 4;
  }
  const quality = (a, b) => { let e = 0; for (let i = 0; i < a.length; i++) e += (a[i] - clamp(b[i], 0, 1)) ** 2; return 10 * Math.log10(a.length / e); };
  let slab;
  function slabData() {
    if (slab) return slab;
    const full = slabMaterial(), block = blockCompressed(full), net = unpackNetwork(), neural = new Float32Array(full.length);
    for (let k = 0; k < NT * NT; k++) neural.set(decodeTexel(net, k & 127, k >> 7), k * CH);
    // The learned grid itself, three of its channels as red, green and blue.
    const grids = [[net.high, HIGH, HIGH_CH], [net.low, LOW, LOW_CH]].flatMap(([g, n, ch]) => [0, 3].map((first) => {
      const pic = picture(n, n);
      for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) pic.d[i * 4 + c] = g[i * ch + first + c] * 255;
      pic.flush(); return pic;
    }));
    return (slab = { full, block, net, neural, grids, scores: [quality(full, block.out), quality(full, neural)] });
  }
  define('neural-texture-compression', {
    h: 392, tip: 'Point at a texel to decode it',
    hint: 'All three hold color, normal, roughness, metal and occlusion. The last two cost the same bytes. Compare the thin gold lines and cracks, then show the error. Below, the real network decodes the marked texel from its learned grids.',
    params: [
      { k: 'view', label: 'Show', type: 'select', options: VIEWS, v: VIEWS[0] },
      { k: 'zoom', label: 'Zoom', min: 1, max: 4, step: 1, v: 2 },
      { k: 'error', label: 'Show error × 4', type: 'bool', v: false },
    ],
    init(P) {
      const S = { t: 0, data: slabData(), pics: [0, 1, 2].map(() => picture(NT, NT)), drawn: '' };
      this.update(S, 0, P); // the crop, for a picture drawn before the first step
      return S;
    },
    update(S, dt, P, I) {
      S.t += dt;
      const span = NT / P.zoom, left = (NT - span) / 2, top = P.zoom === 1 ? 0 : (NT - span) * 0.42, px = 212 / span;
      S.crop = [left, top, span, span]; S.px = px;
      const m = I?.mouse, over = m?.inside && !I.auto && m.y > HEAD && m.y < HEAD + 212;
      S.x = over ? left + (m.x % (640 / 3)) / px : left + span * (0.5 + 0.38 * Math.sin(S.t * 0.41));
      S.y = over ? top + (m.y - HEAD) / px : top + span * (0.5 + 0.36 * Math.sin(S.t * 0.67 + 1));
      S.x = clamp(Math.floor(S.x), 0, NT - 1); S.y = clamp(Math.floor(S.y), 0, NT - 1);
    },
    draw(ctx, S, P) {
      const D = S.data, lit = P.view === VIEWS[0], key = lit ? '' : P.view + P.error;
      if (lit || key !== S.drawn) {
        const lx = 64 + Math.cos(S.t * 0.8) * 34, ly = 58 + Math.sin(S.t * 0.8) * 30;
        [D.full, D.block.out, D.neural].forEach((tex, i) => materialPicture(S.pics[i], tex, P.view, lx, ly));
        if (P.error) { errorPicture(S.pics[1], S.pics[0].d, S.pics[1].d); errorPicture(S.pics[2], S.pics[0].d, S.pics[2].d); }
        S.pics.forEach((p) => p.flush()); S.drawn = key;
      }
      const kb = (n) => n.toLocaleString('en-US') + ' bytes';
      grid(ctx, [
        { label: 'Original', result: kb(NT * NT * CH) },
        { label: 'Block', color: D.scores[0] > D.scores[1] ? C.good : C.bad, result: `${kb(D.block.bytes)} · ${D.scores[0].toFixed(1)} dB`, caption: 'BC1 and BC5. This many bytes only pay for half the width and height.' },
        { label: 'Neural', color: D.scores[1] > D.scores[0] ? C.good : C.bad, result: `${kb(D.net.bytes)} · ${D.scores[1].toFixed(1)} dB`, caption: 'Learned grids plus the network, at full size. Higher dB is closer to the original.' },
      ], 3, HEAD + 212, (g, w, top, i) => {
        show(g, S.pics[i], 0, top, w, 212, S.crop);
        const x = (S.x - S.crop[0]) * w / S.crop[2], y = top + (S.y - S.crop[1]) * S.px, s = Math.max(6, S.px);
        g.lineWidth = 3; g.strokeStyle = C.bg; g.strokeRect(x - 2, y - 2, s + 4, s + 4); g.lineWidth = 1.5; g.strokeStyle = C.ink; g.strokeRect(x - 2, y - 2, s + 4, s + 4); g.lineWidth = 1;
      });
      drawNetwork(ctx, S, HEAD + 212);
    },
  });
  // The decoder at work on one texel: the grid cells it reads, the values inside the network, and the eight channels that come out.
  function drawNetwork(ctx, S, y) {
    const D = S.data, N = D.net, out = decodeTexel(N, S.x, S.y), mid = y + 77;
    box(ctx, 0, y, 640, 392 - y, C.bg); box(ctx, 0, y, 640, 1, C.rule);
    const node = (v) => { const t = clamp(Math.abs(v) / 1.6, 0, 1), a = rgb(C.grid), b = rgb(v < 0 ? C.violet : C.yellow); return `rgb(${a.map((q, i) => Math.round(lerp(q, b[i], t)))})`; };
    U.text(ctx, 'Learned grids, 4 bits a value', 12, y + 20, C.ink, 11.5);
    [[12, 0, HIGH, 4], [92, 2, LOW, 8]].forEach(([x, i, n, cell]) => {
      show(ctx, D.grids[i], x, y + 36, 72, 72);
      const s = 72 / n, cx = Math.floor(S.x / cell), cy = Math.floor(S.y / cell);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.strokeRect(x + Math.min(cx, n - 2) * s, y + 36 + Math.min(cy, n - 2) * s, s * 2, s * 2); ctx.lineWidth = 1;
      U.text(ctx, `${n} × ${n} × ${i ? LOW_CH : HIGH_CH}`, x + 36, y + 128, C.mute, 11, 'center');
    });
    const cols = [{ x: 212, v: N.x, rows: 14, name: `${INPUTS} in` }, { x: 322, v: N.h1, rows: 10, name: HIDDEN }, { x: 398, v: N.h2, rows: 10, name: HIDDEN }];
    const size = 6, spot = (c, k) => [c.x + Math.floor(k / c.rows) * size, mid - c.rows * size / 2 + (k % c.rows) * size];
    // the strongest links between the layers, for this texel
    const link = (l, from, to, x1) => { for (let j = 0; j < l.to; j++) { let best = 0, bv = 0; for (let i = 0; i < l.from; i++) { const v = Math.abs(l.w[j * (l.from + 1) + i] * from.v[i]); if (v > bv) { bv = v; best = i; } }
      const a = spot(from, best), b = to(j); ctx.globalAlpha = clamp(bv, 0.12, 0.7); ctx.strokeStyle = C.mute; ctx.beginPath(); ctx.moveTo(x1, a[1] + 3); ctx.lineTo(b[0], b[1] + 3); ctx.stroke(); } ctx.globalAlpha = 1; };
    const outAt = (j) => [474, y + 32 + j * 14];
    link(N.layers[0], cols[0], (j) => spot(cols[1], j), 212 + 4 * size); link(N.layers[1], cols[1], (j) => spot(cols[2], j), 322 + 2 * size); link(N.layers[2], cols[2], outAt, 398 + 2 * size);
    for (const c of cols) { c.v.forEach((v, k) => { const [px, py] = spot(c, k); box(ctx, px, py, size - 1, size - 1, node(v)); }); U.text(ctx, String(c.name), c.x + Math.ceil(c.v.length / c.rows) * size / 2, y + 138, C.mute, 11, 'center'); }
    U.text(ctx, 'Network for this material', 212, y + 20, C.ink, 11.5);
    U.text(ctx, 'One texel out', 474, y + 20, C.ink, 11.5); U.text(ctx, 'line: original', 628, y + 20, C.mute, 11, 'right');
    const truth = (S.y * NT + S.x) * CH;
    ['red', 'green', 'blue', 'normal x', 'normal y', 'rough', 'metal', 'occlusion'].forEach((name, j) => {
      const yy = y + 32 + j * 14, c = [C.accent, C.good, C.blue, C.violet, C.violet, C.mute, C.yellow, C.teal][j];
      box(ctx, 474, yy, 76, 8, C.grid); box(ctx, 474, yy, 76 * clamp(out[j], 0, 1), 8, c);
      box(ctx, 474 + 76 * clamp(D.full[truth + j], 0, 1) - 1, yy - 1, 2, 10, C.ink);
      U.text(ctx, name, 558, yy + 8, C.mute, 11);
    });
  }
  const NETWORK = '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';

  // ------------------------------------------------------------------ Visibility buffer materials
  const VW = 160, VH = 104, VN = VW * VH, TILE = 8;
  const GRAPHS = [
    { name: 'Moss', color: C.good, tiling: 5 }, { name: 'Rock', color: C.blue, tiling: 3 }, { name: 'Cap', color: C.accent, tiling: 3 },
    { name: 'Stem', color: C.yellow, tiling: 3 }, { name: 'Shell', color: C.violet, tiling: 4 }];
  // Each material is its own small function, like a graph an artist built: texture coordinate in, color out.
  const PAINTS = [
    (u, v) => { const n = U.vnoise((u * 8) % 8, (v * 8) % 8, 1), b = U.hash(u * 64 | 0, v * 64 | 0, 2); return b > 0.93 ? [240, 226, 150] : [50 + n * 50 + b * 26, 104 + n * 60 + b * 36, 52 + n * 16]; },
    (u, v) => { const n = U.vnoise(u * 9, v * 9, 3), layer = Math.sin((v * 5 + n * 0.5) * 6.2832) > 0.55; return layer ? [66, 70, 92] : [116 + n * 50, 112 + n * 42, 128 + n * 36]; },
    (u, v) => { const d = Math.hypot((u * 2) % 1 - 0.5, (v * 2 + (u >= 0.5 ? 0.5 : 0)) % 1 - 0.5); return d < 0.25 ? [250, 240, 220] : d < 0.3 ? [150, 26, 34] : [226, 58 + v * 14, 50]; },
    (u) => { const s = Math.abs((u * 6) % 1 - 0.5); return s < 0.12 ? [172, 138, 98] : [240, 222, 184]; },
    (u, v) => { const s = (u * 3 + v) % 1; return s < 0.34 ? [94, 62, 138] : s < 0.42 ? [250, 226, 170] : [182, 140, 226]; }];
  let paints;
  function mips() {
    return (paints ||= PAINTS.map((paint) => {
      let n = 64, data = new Float32Array(n * n * 3);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data.set(paint((x + 0.5) / n, (y + 0.5) / n).map((c) => (c / 255) ** 2), (y * n + x) * 3);
      const chain = [{ n, data }];
      while (n > 1) {
        const from = data, m = n; n >>= 1; data = new Float32Array(n * n * 3);
        for (let i = 0; i < m * m; i++) for (let c = 0; c < 3; c++) data[((i / m >> 1) * n + (i % m >> 1)) * 3 + c] += from[i * 3 + c] / 4;
        chain.push({ n, data });
      }
      return chain;
    }));
  }
  // A floating island with three toadstools and a snail shell. `detail` sets how finely every round thing is cut.
  function island(detail) {
    const pos = [], uv = [], nor = [], tri = [], mat = [];
    function sheet(nu, nv, m, at) { // a grid of quads; `at` gives position and shade
      const first = pos.length / 3, P = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv); P.push(p); pos.push(...p); uv.push(i / nu * GRAPHS[m].tiling * (p.su || 1), j / nv * GRAPHS[m].tiling * (p.sv || 1)); }
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = (a, b) => at(clamp(a / nu, 0, 1), clamp(b / nv, 0, 1)), e = 0.35, a = q(i + e, j), b = q(i - e, j), c = q(i, j + e), d = q(i, j - e);
        const x = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], y = [c[0] - d[0], c[1] - d[1], c[2] - d[2]];
        let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n);
        nor.push(...(l > 1e-9 ? n.map((k) => k / l) : [0, 1, 0]));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i, b = a + nu + 1; tri.push(a, b, a + 1, a + 1, b, b + 1); mat.push(m, m); }
    }
    const cut = (n) => Math.max(3, Math.round(n * detail));
    const hill = (x, z) => 0.22 * Math.sin(x * 1.7 + 1) * Math.cos(z * 1.5) + 0.1 * Math.sin(x * 4 + z * 3);
    const RIM = 2.25, turn = (u) => u * Math.PI * 2;
    sheet(cut(26), cut(10), 0, (u, v) => { const r = v * RIM, x = Math.cos(turn(u)) * r, z = Math.sin(turn(u)) * r; return Object.assign([x, hill(x, z) - 0.25 * v ** 6, z], { su: 1.6 }); });
    sheet(cut(22), cut(9), 1, (u, v) => { const lump = 1 + 0.09 * Math.sin(u * 44 + v * 5) * Math.sin(v * 3.1), r = RIM * Math.cos(v * 1.5) ** 0.8 * lump, x = Math.cos(turn(u)) * r, z = Math.sin(turn(u)) * r; return Object.assign([x, (hill(x, z) - 0.25) * (1 - v) - v * 1.75, z], { su: 1.6 }); });
    for (const [x, z, h, r, lean] of [[-0.45, 0.35, 1.75, 1.05, -0.12], [1.05, -0.35, 1.05, 0.66, 0.14], [-1.35, -0.75, 0.62, 0.42, -0.1]]) {
      const y = hill(x, z) - 0.05, off = (t) => lean * t * t * 2;
      sheet(cut(12), cut(7), 3, (u, v) => { const q = r * (0.2 + 0.13 * (1 - v) ** 3 + 0.04 * v), a = -turn(u); return [x + off(v) + Math.cos(a) * q, y + v * h, z + Math.sin(a) * q]; });
      sheet(cut(20), cut(9), 2, (u, v) => { const a = -turn(u), t = v * 1.62, q = r * Math.sin(Math.min(t, 1.571)) * (t > 1.571 ? 0.97 : 1); return Object.assign([x + off(1) + Math.cos(a) * q, y + h - 0.12 * r + r * 0.72 * Math.cos(t), z + Math.sin(a) * q], { su: 1 }); });
      sheet(cut(14), 2, 3, (u, v) => { const a = turn(u), q = r * lerp(0.2, 0.98, v); return [x + off(1) + Math.cos(a) * q, y + h - 0.12 * r + 0.1 * r * (1 - v), z + Math.sin(a) * q]; });
    }
    // shell: a tube that winds outward
    sheet(cut(34), cut(8), 4, (u, v) => { const a = u * Math.PI * 4.6, R = 0.05 + 0.3 * u ** 1.2, q = 0.03 + 0.17 * u, b = turn(v), d = R + Math.cos(b) * q; return Object.assign([0.52 + Math.cos(a) * d, hill(0.5, -1.35) + 0.42 + Math.sin(a) * d, -1.4 + Math.sin(b) * q * 1.1 - 0.1 * (1 - u)], { su: 2, sv: 0.5 }); });
    const n = pos.length / 3;
    return { n, pos: Float32Array.from(pos), uv: Float32Array.from(uv), nor: Float32Array.from(nor), tri: Uint32Array.from(tri), mat: Uint8Array.from(mat), count: mat.length, sx: new Float32Array(n), sy: new Float32Array(n), iw: new Float32Array(n) };
  }
  // Pass 1: draw every triangle, and keep nothing but its number and depth.
  function rasterize(S, yaw) {
    const { mesh: M, ids, depth } = S, cy = Math.cos(yaw), sy = Math.sin(yaw), tilt = 0.36, ct = Math.cos(tilt), st = Math.sin(tilt), f = 176;
    for (let i = 0; i < M.n; i++) {
      const x = M.pos[i * 3], y = M.pos[i * 3 + 1] - 0.15, z = M.pos[i * 3 + 2], rx = x * cy - z * sy, rz = x * sy + z * cy, w = 6.6 + rz * ct - y * st;
      M.iw[i] = 1 / w; M.sx[i] = VW / 2 + rx * f / w; M.sy[i] = VH / 2 - (y * ct + rz * st) * f / w;
    }
    ids.fill(0); depth.fill(0);
    let drawn = 0;
    for (let t = 0; t < M.count; t++) {
      const a = M.tri[t * 3], b = M.tri[t * 3 + 1], c = M.tri[t * 3 + 2], ax = M.sx[a], ay = M.sy[a], bx = M.sx[b], by = M.sy[b], cx = M.sx[c], cy2 = M.sy[c];
      const area = (bx - ax) * (cy2 - ay) - (by - ay) * (cx - ax);
      if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(VW - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy2) - 0.5)), y1 = Math.min(VH - 1, Math.floor(Math.max(ay, by, cy2) - 0.5));
      if (x1 < x0 || y1 < y0) continue;
      drawn++;
      const k = 1 / area, ia = M.iw[a], ib = M.iw[b], ic = M.iw[c];
      const dbx = (cy2 - ay) * k, dby = -(cx - ax) * k, dcx = -(by - ay) * k, dcy = (bx - ax) * k;
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5 - ay;
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5 - ax, wb = px * dbx + py * dby, wc = px * dcx + py * dcy, wa = 1 - wb - wc;
          if (wa < 0 || wb < 0 || wc < 0) continue;
          const z = wa * ia + wb * ib + wc * ic, p = y * VW + x;
          if (z > depth[p]) { depth[p] = z; ids[p] = t + 1; }
        }
      }
    }
    S.drawn = drawn;
  }
  // What a pixel shader would have run: whole 2 x 2 quads, once for every triangle that shows in the quad.
  function quadRuns(ids) {
    let runs = 0, seen = 0;
    for (let y = 0; y < VH; y += 2) for (let x = 0; x < VW; x += 2) {
      const p = y * VW + x, a = ids[p], b = ids[p + 1], c = ids[p + VW], d = ids[p + VW + 1];
      runs += 4 * ((a ? 1 : 0) + (b && b !== a ? 1 : 0) + (c && c !== a && c !== b ? 1 : 0) + (d && d !== a && d !== b && d !== c ? 1 : 0));
      seen += (a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) + (d ? 1 : 0);
    }
    return { runs, seen };
  }
  // Pass 2: count the pixels of each material, turn the counts into starts, and write every pixel into its material's range.
  function classify(S) {
    const { ids, mesh, count, start, list, tiles } = S, n = GRAPHS.length, next = S.next;
    count.fill(0);
    for (let p = 0; p < VN; p++) if (ids[p]) count[mesh.mat[ids[p] - 1]]++;
    for (let m = 0, sum = 0; m < n; m++) { start[m] = next[m] = sum; sum += count[m]; }
    for (let p = 0; p < VN; p++) if (ids[p]) list[next[mesh.mat[ids[p] - 1]]++] = p;
    tiles.fill(0); S.tileCount.fill(0);
    for (let p = 0; p < VN; p++) if (ids[p]) { const t = ((p / VW / TILE) | 0) * (VW / TILE) + ((p % VW) / TILE | 0); tiles[t] |= 1 << mesh.mat[ids[p] - 1]; }
    for (const t of tiles) for (let m = 0; m < n; m++) if (t >> m & 1) S.tileCount[m]++;
  }
  // Pass 3: one dispatch per material over its own range of the list. Everything is rebuilt from the triangle number.
  const SUN = [-0.5, 0.68, -0.54];
  function resolve(S, neighbors) {
    const { mesh: M, ids, list, coord, grad, normal, color } = S, total = S.start[GRAPHS.length - 1] + S.count[GRAPHS.length - 1];
    let last = -1, a, b, c, au, av, bu, bv, cu, cv, dax, day, dbx, dby, dcx, dcy, ax, ay, dx, dy, ddx, ddy;
    for (let i = 0; i < total; i++) {
      const p = list[i], t = ids[p] - 1;
      if (t !== last) {
        last = t; a = M.tri[t * 3]; b = M.tri[t * 3 + 1]; c = M.tri[t * 3 + 2]; ax = M.sx[a]; ay = M.sy[a];
        const k = 1 / ((M.sx[b] - ax) * (M.sy[c] - ay) - (M.sy[b] - ay) * (M.sx[c] - ax)), ib = M.iw[b] * k, ic = M.iw[c] * k, ia = M.iw[a];
        dbx = (M.sy[c] - ay) * ib; dby = -(M.sx[c] - ax) * ib; dcx = -(M.sy[b] - ay) * ic; dcy = (M.sx[b] - ax) * ic;
        dax = -(dbx / ib + dcx / ic) * k * ia; day = -(dby / ib + dcy / ic) * k * ia;
        ddx = dax + dbx + dcx; ddy = day + dby + dcy;
        au = M.uv[a * 2]; av = M.uv[a * 2 + 1]; bu = M.uv[b * 2]; bv = M.uv[b * 2 + 1]; cu = M.uv[c * 2]; cv = M.uv[c * 2 + 1];
      }
      dx = p % VW + 0.5 - ax; dy = ((p / VW) | 0) + 0.5 - ay;
      const wa = M.iw[a] + dax * dx + day * dy, wb = dbx * dx + dby * dy, wc = dcx * dx + dcy * dy, w = 1 / (wa + wb + wc);
      const u = (wa * au + wb * bu + wc * cu) * w, v = (wa * av + wb * bv + wc * cv) * w, g = p * 4;
      coord[p * 2] = u; coord[p * 2 + 1] = v;
      grad[g] = (dax * au + dbx * bu + dcx * cu - u * ddx) * w; grad[g + 1] = (dax * av + dbx * bv + dcx * cv - v * ddx) * w;
      grad[g + 2] = (day * au + dby * bu + dcy * cu - u * ddy) * w; grad[g + 3] = (day * av + dby * bv + dcy * cv - v * ddy) * w;
      const A = a * 3, B = b * 3, D = c * 3, N = M.nor;
      const nx = (wa * N[A] + wb * N[B] + wc * N[D]) * w, ny = (wa * N[A + 1] + wb * N[B + 1] + wc * N[D + 1]) * w, nz = (wa * N[A + 2] + wb * N[B + 2] + wc * N[D + 2]) * w;
      normal[p] = Math.max(0, nx * S.sun[0] + ny * S.sun[1] + nz * S.sun[2]) * 1.15 + 0.3 + ny * 0.14;
    }
    const chains = mips(); let wrong = 0;
    for (let i = 0; i < total; i++) {
      const p = list[i], chain = chains[M.mat[ids[p] - 1]], u = coord[p * 2], v = coord[p * 2 + 1], g = p * 4;
      const size = (a, b, c, d) => 0.5 * Math.log2(Math.max(a * a + b * b, c * c + d * d, 1e-9)) + 6;
      let level = size(grad[g], grad[g + 1], grad[g + 2], grad[g + 3]);
      if (neighbors) { // the mistake: subtract whatever the other pixel of the quad holds
        const q = p ^ 1, r = ((p / VW) & 1) ? p - VW : p + VW, side = ids[q] ? q : p, over = ids[r] ? r : p;
        const guess = size(coord[side * 2] - u, coord[side * 2 + 1] - v, coord[over * 2] - u, coord[over * 2 + 1] - v);
        if (Math.abs(guess - level) > 1) wrong++;
        level = guess;
      }
      const m = chain[clamp(Math.round(level - 0.35), 0, 6)], n = m.n, mask = n - 1, x = u * n - 0.5, y = v * n - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, d = m.data;
      const k0 = ((y0 & mask) * n + (x0 & mask)) * 3, k1 = ((y0 & mask) * n + (x0 + 1 & mask)) * 3, k2 = ((y0 + 1 & mask) * n + (x0 & mask)) * 3, k3 = ((y0 + 1 & mask) * n + (x0 + 1 & mask)) * 3;
      for (let c = 0; c < 3; c++) color[p * 3 + c] = 255 * Math.sqrt(((d[k0 + c] * (1 - fx) + d[k1 + c] * fx) * (1 - fy) + (d[k2 + c] * (1 - fx) + d[k3 + c] * fx) * fy) * normal[p]);
    }
    S.wrong = wrong;
  }
  const PIXELS = 'Pixel lists', TILES = '8 × 8 tiles';
  const SORT = 1.4, EACH = 0.95, HOLD = 2.2, LOOP = SORT + EACH * GRAPHS.length + HOLD;
  function islandFrame(S, P) {
    if (S.detail !== P.detail) { S.detail = P.detail; S.mesh = island(P.detail); }
    const yaw = 0.25 + Math.sin(S.t * 0.35) * 0.55, cy = Math.cos(yaw), sy = Math.sin(yaw);
    // the light stays with the camera, so turn it into the island's space
    S.sun = [SUN[0] * cy + SUN[2] * sy, SUN[1], -SUN[0] * sy + SUN[2] * cy];
    rasterize(S, yaw); classify(S); resolve(S, P.mips);
    S.quads = quadRuns(S.ids);
    // Slow motion for the viewer: the passes above all ran, and the picture shows how far the story has come.
    const at = S.t % LOOP, scan = clamp(at / SORT, 0, 1) * VW, phase = (at - SORT) / EACH, [a, b] = S.pics;
    S.at = at; S.active = phase >= 0 && phase < GRAPHS.length ? Math.floor(phase) : -1; S.part = phase < 0 ? 0 : S.active < 0 ? 1 : Math.min(1, (phase % 1) * 1.25);
    for (let p = 0; p < VN; p++) {
      const id = S.ids[p], o = p * 4, y = (p / VW) | 0;
      if (!id) { for (let c = 0; c < 3; c++) a.d[o + c] = b.d[o + c] = NIGHT[c] + y * 0.09 * (c + 1); continue; }
      const h = Math.imul(id, 0x9e3779b1) >>> 0, tintOf = S.tints[S.mesh.mat[id - 1]], hue = IDS[h % IDS.length], shade = 0.55 + ((h >>> 12) & 255) / 255 * 0.5;
      for (let c = 0; c < 3; c++) { a.d[o + c] = hue[c] * shade; b.d[o + c] = p % VW < scan ? tintOf[c] * 0.42 : hue[c] * shade; }
    }
    if (phase >= 0) for (let m = 0; m < GRAPHS.length; m++) {
      const upTo = m < S.active || S.active < 0 ? S.count[m] : m === S.active ? Math.floor(S.count[m] * S.part) : 0;
      for (let i = S.start[m]; i < S.start[m] + upTo; i++) { const p = S.list[i]; for (let c = 0; c < 3; c++) b.d[p * 4 + c] = S.color[p * 3 + c]; }
      if (m === S.active) for (let i = S.start[m] + upTo; i < S.start[m] + S.count[m]; i++) { const p = S.list[i]; for (let c = 0; c < 3; c++) b.d[p * 4 + c] = S.tints[m][c] * 0.85; }
    }
    a.flush(); b.flush();
  }
  const NIGHT = rgb('#15171d'), IDS = [C.accent, C.good, C.bad, C.info, C.blue, C.violet, C.yellow, C.teal].map(rgb);
  define('visibility-buffer-materials', {
    h: 332,
    hint: 'Left: each pixel holds only a triangle number. Right: pixels are sorted by material, then each material runs once over its own list. Raise the triangle detail and compare the shader runs. Then take mips from neighbors and look at the edges.',
    params: [
      { k: 'detail', label: 'Triangle detail', min: 0.5, max: 3, step: 0.25, v: 1.25, unit: '×' },
      { k: 'list', label: 'Work list', type: 'select', options: [PIXELS, TILES], v: PIXELS },
      { k: 'mips', label: 'Mips from neighbors', type: 'bool', v: false },
    ],
    init(P) {
      const n = GRAPHS.length, S = { t: 3.3, clock: 0, ids: new Uint32Array(VN), depth: new Float32Array(VN), list: new Uint32Array(VN), count: new Uint32Array(n), start: new Uint32Array(n), next: new Uint32Array(n), tiles: new Uint8Array(VN / TILE / TILE), tileCount: new Uint32Array(n),
        coord: new Float32Array(VN * 2), grad: new Float32Array(VN * 4), normal: new Float32Array(VN), color: new Float32Array(VN * 3), pics: [picture(VW, VH), picture(VW, VH)], tints: GRAPHS.map((g) => rgb(g.color)) };
      islandFrame(S, P);
      return S;
    },
    update(S, dt, P) { // 30 pictures a second are enough for a slow turn
      S.t += dt; S.clock += dt;
      if (S.clock > 0.032 || S.detail !== P.detail) { S.clock = 0; islandFrame(S, P); }
    },
    draw(ctx, S, P) {
      const tiled = P.list === TILES, { runs, seen } = S.quads, total = [...S.tileCount].reduce((a, b) => a + b, 0), cost = tiled ? total * TILE * TILE / seen : 1;
      grid(ctx, [
        { label: 'Triangle numbers', color: C.bad, result: `pixel shader: ${(runs / seen).toFixed(2)} runs a pixel`, caption: `${S.drawn.toLocaleString('en-US')} triangles. Drawn the usual way, hardware shades whole 2 × 2 quads for each.` },
        { label: 'Materials', color: P.mips ? C.bad : C.good, result: P.mips ? `wrong mip on ${S.wrong.toLocaleString('en-US')} pixels` : tiled ? `${cost.toFixed(2)} tests, 1 run a pixel` : '1 run a pixel',
          caption: P.mips ? 'At triangle edges the neighbor belongs to another surface, so the difference means nothing.' : tiled ? 'Tiles are cheap to list. Pixels of another material in the tile are tested and thrown away.' : 'Derivatives come from the triangle itself, so no helper pixels are needed.' },
      ], 2, HEAD + VH * 2, (g, w, top, i) => {
        show(g, S.pics[i], 0, top, VW * 2, VH * 2);
        if (!i || !tiled || S.at < SORT) return;
        S.tiles.forEach((t, k) => {
          const hot = S.active >= 0 && t >> S.active & 1;
          if (S.active >= 0 ? !hot : !t) return;
          const x = k % (VW / TILE) * TILE * 2, y = top + Math.floor(k / (VW / TILE)) * TILE * 2;
          if (S.active < 0) return;
          g.strokeStyle = GRAPHS[S.active].color; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, 15, 15);
        });
      });
      drawLists(ctx, S, tiled, HEAD + VH * 2);
    },
  });
  // The buffer that the count, the prefix sum and the dispatches share, drawn to scale.
  function drawLists(ctx, S, tiled, y) {
    box(ctx, 0, y, 640, 332 - y, C.bg); box(ctx, 0, y, 640, 1, C.rule);
    const amount = tiled ? S.tileCount : S.count, total = [...amount].reduce((a, b) => a + b, 0) || 1, x0 = 12, wide = 616, sorted = clamp(S.at / SORT, 0, 1);
    U.text(ctx, tiled ? 'One tile list, a range per material' : 'One pixel list, a range per material', x0, y + 20, C.ink, 11.5);
    U.text(ctx, S.at < SORT ? 'count, then prefix sum' : S.active < 0 ? 'every range done' : `dispatch ${S.active + 1} of ${GRAPHS.length}: ${GRAPHS[S.active].name}`, 628, y + 20, S.active < 0 ? C.mute : GRAPHS[S.active].color, 11.5, 'right');
    box(ctx, x0, y + 32, wide, 26, C.grid);
    let x = x0, sum = 0;
    const slot = wide / GRAPHS.length;
    GRAPHS.forEach((m, k) => {
      const w = amount[k] / total * wide * sorted, done = S.at < SORT ? 0 : S.active < 0 || k < S.active ? 1 : k === S.active ? S.part : 0;
      ctx.globalAlpha = 0.35; box(ctx, x, y + 32, w - 1, 26, m.color); ctx.globalAlpha = 1;
      box(ctx, x, y + 32, (w - 1) * done, 26, m.color);
      if (k === S.active) { box(ctx, x + (w - 1) * done - 1, y + 28, 2, 34, C.ink); }
      const lx = x0 + k * slot;
      box(ctx, lx, y + 71, 9, 9, m.color);
      U.text(ctx, m.name, lx + 14, y + 80, k === S.active ? C.ink : C.mute, 11.5);
      if (!U.phone) U.text(ctx, S.at < SORT ? `${Math.round(amount[k] * sorted).toLocaleString('en-US')}` : `from ${sum.toLocaleString('en-US')}`, lx + 54, y + 80, C.mute, 11);
      x += w; sum += amount[k];
    });
  }
})();
