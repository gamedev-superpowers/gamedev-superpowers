// Materials & surfaces, part 2: projected decals and weathering masks.
// Both demos ray cast a small 3D scene into a per-pixel G-buffer once, then re-shade on the CPU.
(() => {
  const { U, define } = window.Demo;
  const { C, hash, vnoise } = U;
  const { sqrt, floor, abs, min, max, sin, cos, exp, round, PI } = Math;
  const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2);
  const pct = (x) => Math.round(100 * x) + '%';
  const PW = 160, PH = 122, NPX = PW * PH;
  const q8 = (v, levels = 17) => round(sqrt(sat(v)) * levels) / levels * 255;

  // pinhole camera: ray through a pixel and the inverse projection, in buffer pixels
  function view(pos, at, focal) {
    let fx = at[0] - pos[0], fy = at[1] - pos[1], fz = at[2] - pos[2];
    let l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
    let rx = fz, rz = -fx; l = Math.hypot(rx, rz); rx /= l; rz /= l;
    const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
    return {
      pos, f: [fx, fy, fz], r: [rx, 0, rz], u: [ux, uy, uz], focal,
      ray(px, py, out) {
        const sx = (px + 0.5 - PW / 2) / focal, sy = -(py + 0.5 - PH / 2) / focal;
        const dx = fx + rx * sx + ux * sy, dy = fy + uy * sy, dz = fz + rz * sx + uz * sy, k = 1 / Math.hypot(dx, dy, dz);
        out[0] = dx * k; out[1] = dy * k; out[2] = dz * k; return out;
      },
      cam(x, y, z) { const dx = x - pos[0], dy = y - pos[1], dz = z - pos[2]; return [dx * rx + dz * rz, dx * ux + dy * uy + dz * uz, dx * fx + dy * fy + dz * fz]; },
      screen(c) { return [PW / 2 + (c[0] / c[2]) * focal, PH / 2 - (c[1] / c[2]) * focal]; },
    };
  }

  function buffer(w, h) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'), image = c.createImageData(w, h);
    return { data: image.data, cv, upload() { c.putImageData(image, 0, 0); } };
  }

  // ======================================================================= DECALS
  // Scene: tiled floor (y = 0), block wall (z = 4) and a crate. Light from the upper left, in front.
  const WALLZ = 4, BOX = [0.45, 0, 2.45, 1.45, 1.0, 3.45];
  const LD = (() => { const v = [-0.45, 0.8, -0.5], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const DCAM = view([-0.55, 1.5, 0.15], [0.2, 0.55, 3.4], 128);
  const GUN = [DCAM.pos[0] + 0.45, DCAM.pos[1] - 0.45, DCAM.pos[2] + 0.3];
  const SURF = { floor: 1, wall: 2, crate: 3 };
  const COS70 = cos(70 * PI / 180), COS50 = cos(50 * PI / 180);

  function boxHit(ox, oy, oz, dx, dy, dz) {
    let tn = -1e9, tf = 1e9, axis = -1;
    const o = [ox, oy, oz], d = [dx, dy, dz];
    for (let a = 0; a < 3; a++) {
      if (abs(d[a]) < 1e-9) { if (o[a] < BOX[a] || o[a] > BOX[a + 3]) return null; continue; }
      let t1 = (BOX[a] - o[a]) / d[a], t2 = (BOX[a + 3] - o[a]) / d[a];
      if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
      if (t1 > tn) { tn = t1; axis = a; }
      if (t2 < tf) tf = t2;
    }
    if (tn > tf || tf < 0 || tn < 1e-4) return null;
    const n = [0, 0, 0]; n[axis] = d[axis] > 0 ? -1 : 1;
    return { t: tn, n };
  }
  function trace(o, d) {
    let t = 1e9, n = null, surf = 0;
    if (d[1] < 0) { const tt = -o[1] / d[1]; if (o[2] + d[2] * tt < WALLZ) { t = tt; n = [0, 1, 0]; surf = SURF.floor; } }
    if (d[2] > 0) { const tt = (WALLZ - o[2]) / d[2]; if (tt < t && o[1] + d[1] * tt >= 0) { t = tt; n = [0, 0, -1]; surf = SURF.wall; } }
    const b = boxHit(o[0], o[1], o[2], d[0], d[1], d[2]);
    if (b && b.t < t) { t = b.t; n = b.n; surf = SURF.crate; }
    return surf ? { t, n, surf } : null;
  }

  const WALL = lin('#8d88a0'), MORTAR = lin('#57526c'), STRIPE = lin(C.accent), BASEB = lin('#2f5a68');
  const TILE_A = lin('#74827c'), TILE_B = lin('#606d69'), GROUT = lin('#38423f');
  const WOOD = lin('#a8763f'), FRAME = lin('#7a5130'), GAP = lin('#3a281c');
  const AMB = [0.2, 0.24, 0.32], SUNC = [1.0, 0.9, 0.76];

  function decalAlbedo(x, y, z, n, out) {
    let c, k = 1;
    if (n[1] > 0.5 && y < 1e-3) { // floor tiles
      const s = 0.55, ix = floor(x / s), iz = floor(z / s), fx = x / s - ix, fz = z / s - iz;
      if (fx < 0.05 || fz < 0.05) c = GROUT;
      else { c = (ix + iz) & 1 ? TILE_A : TILE_B; k = 0.93 + 0.1 * hash(ix, iz, 3) + 0.06 * (vnoise(x * 11, z * 11, 2) - 0.5); }
    } else if (n[2] < -0.5 && z > WALLZ - 1e-3) { // wall blocks
      const row = floor(y / 0.4), off = (row & 1) * 0.4, col = floor((x + off) / 0.8);
      const fx = (x + off) / 0.8 - col, fy = y / 0.4 - row;
      if (y < 0.24) { c = BASEB; k = 0.95 + 0.08 * vnoise(x * 6, y * 6, 1); }
      else if (fx * 0.8 < 0.035 || fy * 0.4 < 0.035) c = MORTAR;
      else { c = y > 1.2 && y < 1.36 ? STRIPE : WALL; k = 0.9 + 0.14 * hash(col, row, 7) + 0.08 * (vnoise(x * 9, y * 9, 5) - 0.5); }
    } else { // crate: a frame around horizontal planks
      let a, b;
      if (abs(n[0]) > 0.5) { a = (z - BOX[2]); b = y - BOX[1]; } else if (abs(n[2]) > 0.5) { a = x - BOX[0]; b = y - BOX[1]; } else { a = x - BOX[0]; b = z - BOX[2]; }
      const edge = min(a, b, 1 - a, 1 - b);
      if (edge < 0.1) { c = FRAME; k = 0.92 + 0.1 * vnoise(a * 30, b * 30, 4); }
      else { const p = b * 4.4, pi = floor(p); c = p - pi < 0.08 ? GAP : WOOD; k = 0.84 + 0.2 * hash(pi, n[0] * 3 + n[2], 9) + 0.1 * (vnoise(a * 24, b * 3, 8) - 0.5); }
    }
    out[0] = c[0] * k; out[1] = c[1] * k; out[2] = c[2] * k;
  }

  let DG; // the decal G-buffer: depth, rebuilt world position, normal, albedo, light terms
  function decalGBuffer() {
    if (DG) return DG;
    const G = { depth: new Float32Array(NPX), pos: new Float32Array(NPX * 3), nrm: new Float32Array(NPX * 3), alb: new Float32Array(NPX * 3),
      sun: new Float32Array(NPX), ao: new Float32Array(NPX), surf: new Uint8Array(NPX), dir: new Float32Array(NPX * 3) };
    const d = [0, 0, 0], a = [0, 0, 0], o = DCAM.pos;
    for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) {
      const i = py * PW + px; DCAM.ray(px, py, d);
      const h = trace(o, d); if (!h) continue;
      G.depth[i] = h.t; G.surf[i] = h.surf;
      // world position rebuilt from depth along the pixel ray, as a decal shader does
      const x = o[0] + d[0] * h.t, y = o[1] + d[1] * h.t, z = o[2] + d[2] * h.t;
      G.pos.set([x, y, z], i * 3); G.nrm.set(h.n, i * 3); G.dir.set(d, i * 3);
      decalAlbedo(x, y, z, h.n, a); G.alb.set(a, i * 3);
      const ndl = max(0, h.n[0] * LD[0] + h.n[1] * LD[1] + h.n[2] * LD[2]);
      const sh = boxHit(x + h.n[0] * 1e-3, y + h.n[1] * 1e-3, z + h.n[2] * 1e-3, LD[0], LD[1], LD[2]) ? 0 : 1;
      G.sun[i] = ndl * sh;
      let ao = 1;
      if (h.surf === SURF.floor) {
        ao *= 1 - 0.45 * exp(-(WALLZ - z) * 5);
        const ex = max(BOX[0] - x, 0, x - BOX[3]), ez = max(BOX[2] - z, 0, z - BOX[5]);
        ao *= 1 - 0.5 * exp(-Math.hypot(ex, ez) * 7);
      } else if (h.surf === SURF.wall) ao *= 1 - 0.45 * exp(-y * 5);
      else ao *= 1 - 0.35 * exp(-y * 7);
      G.ao[i] = ao;
    }
    return (DG = G);
  }

  // 32 x 32 decal atlas pages: albedo, alpha and a height for the normal
  const TS = 32;
  function atlasPage(fn) {
    const P = { r: new Float32Array(TS * TS), g: new Float32Array(TS * TS), b: new Float32Array(TS * TS), a: new Float32Array(TS * TS), h: new Float32Array(TS * TS), gx: new Float32Array(TS * TS), gy: new Float32Array(TS * TS) };
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const u = (x + 0.5) / TS - 0.5, v = 0.5 - (y + 0.5) / TS, k = y * TS + x;
      const o = fn(u, v, Math.hypot(u, v) * 2, Math.atan2(v, u), x, y);
      P.r[k] = o[0]; P.g[k] = o[1]; P.b[k] = o[2]; P.a[k] = o[3]; P.h[k] = o[4] || 0;
    }
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const k = y * TS + x, hx = P.h[y * TS + min(TS - 1, x + 1)] - P.h[y * TS + max(0, x - 1)], hy = P.h[max(0, y - 1) * TS + x] - P.h[min(TS - 1, y + 1) * TS + x];
      P.gx[k] = hx * 0.5; P.gy[k] = hy * 0.5;
    }
    return P;
  }
  const ATLAS = {
    hole: atlasPage((u, v, r, ang) => {
      const jag = 0.06 * (U.noise1(ang * 2.2, 4) + 0.6 * U.noise1(ang * 5, 7));
      if (r < 0.2 + jag * 0.5) return [0.004, 0.004, 0.006, 1, -1];
      if (r < 0.46 + jag) { const s = 0.5 + 0.35 * hash(floor(u * 40), floor(v * 40), 3); return [s * 0.85, s * 0.8, s * 0.72, 1, 0.6 - r]; }
      let crack = 0;
      for (let c = 0; c < 5; c++) { const a0 = c * 1.31 + 0.4 + 0.25 * sin(r * 9 + c); let da = abs(((ang - a0) % (2 * PI) + 3 * PI) % (2 * PI) - PI); if (da * r < 0.035 && r < 0.75 + 0.2 * hash(c, 1, 9)) crack = 1; }
      if (crack) return [0.02, 0.02, 0.025, 0.95, -0.3];
      const soot = sat((0.95 - r) * 1.4) * 0.55;
      return [0.04, 0.035, 0.035, soot, 0];
    }),
    scorch: atlasPage((u, v, r, ang) => {
      const n = vnoise(u * 7 + 3, v * 7, 11) * 0.6 + vnoise(u * 16, v * 16, 12) * 0.4;
      const a = sat((1 - r) * 1.9 - n * 0.75 + 0.15);
      if (a <= 0) return [0, 0, 0, 0, 0];
      const core = sat(1 - r * 2.2);
      const ember = r < 0.32 && n > 0.62 ? 1 : 0;
      return ember ? [0.55, 0.16, 0.02, 1, 0] : [0.03 + 0.05 * n * (1 - core), 0.02 + 0.025 * n, 0.015, min(1, a * 1.25), -0.2 * core];
    }),
    grime: atlasPage((u, v) => {
      const n = vnoise(u * 9 + 1, v * 9, 21) * 0.7 + vnoise(u * 27, v * 27, 22) * 0.3;
      return [0.05, 0.045, 0.02, sat((n - 0.38) * 2.2) * 0.55, 0];
    }),
  };
  const SIZE = { hole: 0.56, scorch: 1.2, grime: 6 };

  function frame(fx, fy, fz, spin) {
    let l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
    let rx, ry, rz;
    if (abs(fy) < 0.9) { rx = fz; ry = 0; rz = -fx; } else { rx = -fy; ry = fx; rz = 0; }
    l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l;
    const ux = fy * rz - fz * ry, uy = fz * rx - fx * rz, uz = fx * ry - fy * rx, c = cos(spin), s = sin(spin);
    return { f: [fx, fy, fz], r: [rx * c + ux * s, ry * c + uy * s, rz * c + uz * s], u: [ux * c - rx * s, uy * c - ry * s, uz * c - rz * s] };
  }
  function makeDecal(kind, p, n, t, seed) {
    const spin = hash(seed, 2, 5) * PI * 2;
    const sd = [p[0] - GUN[0], p[1] - GUN[1], p[2] - GUN[2]];
    // naive: projected along the shot. box: along the surface normal at the hit.
    const naive = kind === 'grime' ? frame(-n[0], -n[1], -n[2], spin) : frame(sd[0], sd[1], sd[2], spin);
    return { kind, c: p, n, size: SIZE[kind], proj: naive, box: frame(-n[0], -n[1], -n[2], spin), born: t, op: 1, dying: false, seed };
  }

  const NEAR = 0.05;
  function boxCorners(dc, fr, depth) {
    const s = dc.size / 2, h = depth / 2, out = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) {
      out.push([dc.c[0] + fr.r[0] * s * a + fr.u[0] * s * b + fr.f[0] * h * e, dc.c[1] + fr.r[1] * s * a + fr.u[1] * s * b + fr.f[1] * h * e, dc.c[2] + fr.r[2] * s * a + fr.u[2] * s * b + fr.f[2] * h * e]);
    }
    return out;
  }
  // screen rectangle the decal box covers: the pixels its shader runs on
  function footprint(dc, fr, depth) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of boxCorners(dc, fr, depth)) {
      const c = DCAM.cam(p[0], p[1], p[2]);
      if (c[2] < NEAR) return [0, 0, PW, PH];
      const s = DCAM.screen(c); x0 = min(x0, s[0]); x1 = max(x1, s[0]); y0 = min(y0, s[1]); y1 = max(y1, s[1]);
    }
    return [max(0, floor(x0)), max(0, floor(y0)), min(PW, Math.ceil(x1)), min(PH, Math.ceil(y1))];
  }

  function decalWork() {
    return { alb: new Float32Array(NPX * 3), nrm: new Float32Array(NPX * 3), heat: new Uint8Array(NPX), am: new Float32Array(NPX), bad: new Uint8Array(NPX), flag: new Uint8Array(NPX) };
  }
  // the decal pass: for each pixel the box covers, rebuild the position, move it into box space, clip, fade, blend
  function applyDecals(G, list, side, P, Wk) {
    Wk.alb.set(G.alb); Wk.nrm.set(G.nrm); Wk.heat.fill(0); Wk.am.fill(-1); Wk.bad.fill(0); Wk.flag.fill(0);
    let tested = 0, wrong = 0;
    for (const dc of list) {
      const fr = side ? dc.box : dc.proj, page = ATLAS[dc.kind];
      const depth = side ? (dc.kind === 'grime' ? 2 : P.depth) : Infinity;
      const [x0, y0, x1, y1] = side ? footprint(dc, fr, depth) : [0, 0, PW, PH];
      const [rx, ry, rz] = fr.r, [ux, uy, uz] = fr.u, [fx, fy, fz] = fr.f, inv = 1 / dc.size, half = depth / 2;
      const cx = dc.c[0], cy = dc.c[1], cz = dc.c[2], fade = side && P.fade, op = dc.op, judge = dc.kind !== 'grime';
      for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
        const i = py * PW + px; tested++; if (Wk.heat[i] < 255) Wk.heat[i]++;
        if (!G.surf[i]) continue;
        const j = i * 3, qx = G.pos[j] - cx, qy = G.pos[j + 1] - cy, qz = G.pos[j + 2] - cz;
        const lx = (qx * rx + qy * ry + qz * rz) * inv + 0.5; if (lx < 0 || lx >= 1) continue;
        const ly = (qx * ux + qy * uy + qz * uz) * inv + 0.5; if (ly < 0 || ly >= 1) continue;
        const lz = qx * fx + qy * fy + qz * fz; if (abs(lz) > half) continue;
        const cosA = -(G.nrm[j] * fx + G.nrm[j + 1] * fy + G.nrm[j + 2] * fz);
        const ang = fade ? sstep(COS70, COS50, cosA) : 1;
        if (judge) Wk.am[i] = max(Wk.am[i], ang);
        const grazing = cosA < COS70, far = abs(lz) > 0.3;
        if (judge && (grazing || far) && ang > 0) Wk.bad[i] = 1;
        const k = floor((1 - ly) * TS) * TS + floor(lx * TS);
        const a = page.a[k] * op * ang;
        if (a < 0.02) continue;
        Wk.alb[j] += (page.r[k] - Wk.alb[j]) * a; Wk.alb[j + 1] += (page.g[k] - Wk.alb[j + 1]) * a; Wk.alb[j + 2] += (page.b[k] - Wk.alb[j + 2]) * a;
        const gx = page.gx[k] * 3 * a, gy = page.gy[k] * 3 * a;
        let nx = Wk.nrm[j] - rx * gx - ux * gy, ny = Wk.nrm[j + 1] - ry * gx - uy * gy, nz = Wk.nrm[j + 2] - rz * gx - uz * gy;
        const l = 1 / Math.hypot(nx, ny, nz); Wk.nrm[j] = nx * l; Wk.nrm[j + 1] = ny * l; Wk.nrm[j + 2] = nz * l;
        if (judge && (grazing || far) && a > 0.1 && !Wk.flag[i]) { Wk.flag[i] = 1; wrong++; }
      }
    }
    return { tested, wrong };
  }

  const HEAT = ['#000000', C.blue, C.teal, C.yellow, C.accent, C.bad].map(lin);
  const INK = lin(C.ink), BG = lin(C.bg), BAD = lin(C.bad);
  function shadeDecals(G, Wk, side, view, img) {
    const out = img.data;
    for (let i = 0; i < NPX; i++) {
      const j = i * 3, at = ((floor(i / PW)) * PW * 2 + (i % PW) + side * PW) * 4;
      let r = 0, g = 0, b = 0;
      if (G.surf[i]) {
        const nx = Wk.nrm[j], ny = Wk.nrm[j + 1], nz = Wk.nrm[j + 2];
        const n0 = G.nrm[j] * LD[0] + G.nrm[j + 1] * LD[1] + G.nrm[j + 2] * LD[2];
        const ndl = max(0, nx * LD[0] + ny * LD[1] + nz * LD[2]);
        const sun = n0 > 0 ? G.sun[i] / n0 * ndl : 0, ao = G.ao[i];
        r = Wk.alb[j] * (AMB[0] * ao + SUNC[0] * sun * 1.1); g = Wk.alb[j + 1] * (AMB[1] * ao + SUNC[1] * sun * 1.1); b = Wk.alb[j + 2] * (AMB[2] * ao + SUNC[2] * sun * 1.1);
      }
      if (view === 'Overdraw') {
        const y = (r + g + b) * 0.12, h = Wk.heat[i], c = HEAT[min(5, h)];
        if (h) { r = c[0] * 0.75 + y; g = c[1] * 0.75 + y; b = c[2] * 0.75 + y; } else { r = g = b = y; }
      } else if (view === 'Angle fade') {
        const y = (r + g + b) * 0.08, m = Wk.am[i];
        if (m >= 0) { const c = Wk.bad[i] ? BAD : INK, k = Wk.bad[i] ? 1 : m; r = BG[0] + (c[0] - BG[0]) * k; g = BG[1] + (c[1] - BG[1]) * k; b = BG[2] + (c[2] - BG[2]) * k; } else { r = g = b = y; }
      }
      out[at] = q8(r); out[at + 1] = q8(g); out[at + 2] = q8(b); out[at + 3] = 255;
    }
  }

  function drawBox(c, dc, fr, depth, color) {
    const P = boxCorners(dc, fr, depth).map((p) => DCAM.cam(p[0], p[1], p[2]));
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (const [a0, b0] of edges) {
      let a = P[a0], b = P[b0];
      if (a[2] < NEAR && b[2] < NEAR) continue;
      const clip = (p, q) => { const t = (NEAR - p[2]) / (q[2] - p[2]); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, NEAR]; };
      if (a[2] < NEAR) a = clip(a, b); else if (b[2] < NEAR) b = clip(b, a);
      const s = DCAM.screen(a), e = DCAM.screen(b);
      const L = (x) => U.clamp(x, -2000, 2000);
      U.pixelLine(c, L(s[0] * 2), L(s[1] * 2) + 28, L(e[0] * 2), L(e[1] * 2) + 28, color, 2);
    }
  }

  // scripted shots: each one lands where one of the naive projector's failures shows
  const SCRIPT = [
    ['hole', [-0.85, 0.1, WALLZ], [0, 0, -1]],           // wall, just above the floor: smears down the floor
    ['scorch', [0.52, 0.55, BOX[2]], [0, 0, -1]],        // crate face near its edge: bleeds onto the wall behind
    ['hole', [-0.55, 0, 2.3], [0, 1, 0]],                // floor at a grazing angle: stretches
    ['scorch', [-1.45, 0.04, WALLZ - 0.04], [0, 0.7071, -0.7071]], // corner blast: a box wraps both faces
    ['hole', [0.3, 0, 3.05], [0, 1, 0]],                 // floor beside the crate: streaks up its side
    ['hole', [-0.2, 1.4, WALLZ], [0, 0, -1]],
    ['hole', [1.0, 1.0, 2.9], [0, 1, 0]],
    ['hole', [1.9, 0.75, WALLZ], [0, 0, -1]],
  ];
  const MAXD = 9;

  function spawn(S, kind, p, n, screen) {
    const dc = makeDecal(kind, p, n, S.t, S.count++);
    S.decals.push(dc); S.dirty = true;
    const live = S.decals.filter((d) => !d.dying);
    if (live.length > MAXD) live[0].dying = true;
    S.shots.push({ t: S.t, p, sx: screen ? screen[0] : null });
  }

  define('decals', {
    h: 300,
    fidelity: 'live-sim',
    modelNote: 'Ray-casts a 3D scene into a software G-buffer and runs a live per-pixel deferred decal projection pass on the CPU with real depth bounds and normal angle fade.',
    tip: 'Click a wall, the floor or the crate to fire',
    hint: 'Both halves fire the same shots into the same G-buffer (depth, normal, albedo). Each pixel under a decal rebuilds its world position from depth and moves it into the decal\'s space. The left projector follows the shot with no depth limit and no angle test, so it smears down the floor and prints through the crate onto the wall behind. The right one is a short box aligned to the surface: pixels outside it are discarded and pixels whose normal turns away fade out. Raise the box depth to see the bleed come back, and turn on the huge grime box with the Overdraw view to see what a screen-sized box costs.',
    params: [
      { k: 'view', label: 'View', type: 'select', options: ['Lit', 'Boxes', 'Overdraw', 'Angle fade'], v: 'Lit' },
      { k: 'depth', label: 'Box depth (m), right', min: 0.1, max: 3.5, step: 0.05, v: 0.4 },
      { k: 'fade', label: 'Angle fade + normal test, right', type: 'bool', v: true },
      { k: 'kind', label: 'Click fires', type: 'select', options: ['Alternate', 'Bullet hole', 'Scorch'], v: 'Alternate' },
      { k: 'huge', label: 'Add a screen-sized grime box', type: 'bool', v: false },
    ],
    init() {
      decalGBuffer();
      return { t: 0, decals: [], shots: [], count: 0, next: 0.25, step: 0, dirty: true, key: '', img: buffer(PW * 2, PH), W: [decalWork(), decalWork()], stats: [{ tested: 0, wrong: 0 }, { tested: 0, wrong: 0 }], alt: 0 };
    },
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.clicked && I.mouse.inside) {
        const px = (I.mouse.x % 320) / 2, py = (I.mouse.y - 28) / 2;
        if (py >= 0 && py < PH) {
          S.user = true;
          const d = DCAM.ray(px - 0.5, py - 0.5, [0, 0, 0]), h = trace(DCAM.pos, d);
          if (h) {
            const p = [DCAM.pos[0] + d[0] * h.t, DCAM.pos[1] + d[1] * h.t, DCAM.pos[2] + d[2] * h.t];
            const kind = P.kind === 'Scorch' ? 'scorch' : P.kind === 'Bullet hole' ? 'hole' : (S.alt++ % 3 === 2 ? 'scorch' : 'hole');
            spawn(S, kind, p, h.n);
          }
        }
      }
      if (!S.user && S.t >= S.next) {
        const [kind, p, n] = SCRIPT[S.step % SCRIPT.length], j = floor(S.step / SCRIPT.length);
        const jit = j ? [(hash(S.step, 1) - 0.5) * 0.5 * (1 - abs(n[0])), 0, 0] : [0, 0, 0];
        spawn(S, kind, [p[0] + jit[0], p[1], p[2]], n);
        S.step++; S.next += 0.85;
      }
      for (const d of S.decals) if (d.dying) { d.op -= dt * 2; S.dirty = true; }
      S.decals = S.decals.filter((d) => d.op > 0);
      S.shots = S.shots.filter((s) => S.t - s.t < 0.7);
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const G = decalGBuffer();
      const key = `${P.view}|${P.depth}|${P.fade}|${P.huge}`;
      if (S.dirty || key !== S.key) {
        S.key = key; S.dirty = false;
        const list = P.huge ? [makeDecal('grime', [-0.2, 0, 1.6], [0, 1, 0], 0, 77), ...S.decals] : S.decals;
        for (let side = 0; side < 2; side++) {
          S.stats[side] = applyDecals(G, list, side, P, S.W[side]);
          shadeDecals(G, S.W[side], side, P.view, S.img);
        }
        S.img.upload();
      }
      const [L, R] = S.stats, k = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 1e5 ? 0 : 1) + 'k' : String(n));
      U.pair(ctx, H, [
        { label: 'naive projector', good: false, verdict: `${L.wrong} px smeared or bled · ${k(L.tested)} px shaded`,
          caption: 'Projected along the shot with no depth limit and no angle test: it smears across the floor at grazing angles and prints through the crate onto the wall behind. One full-screen pass per decal.' },
        { label: 'box decal + angle fade', good: R.wrong === 0, verdict: `${R.wrong} px smeared · ${k(R.tested)} px shaded`,
          caption: 'A short box aligned to the surface. Pixels outside the box are discarded, pixels facing away from the decal fade out, and only the box\'s screen area is shaded.' },
      ], (c, width, top, base, side) => {
        c.save(); c.imageSmoothingEnabled = false;
        c.drawImage(S.img.cv, side * PW, 0, PW, PH, 0, top, width, base - top);
        c.restore();
        const list = P.huge ? [makeDecal('grime', [-0.2, 0, 1.6], [0, 1, 0], 0, 77), ...S.decals] : S.decals;
        for (const dc of list) {
          const age = S.t - dc.born, show = P.view === 'Boxes' || (P.view === 'Lit' && age < 0.6 && dc.kind !== 'grime');
          if (!show) continue;
          const col = side ? (dc.kind === 'grime' ? C.violet : C.good) : C.bad;
          drawBox(c, dc, side ? dc.box : dc.proj, side ? (dc.kind === 'grime' ? 2 : P.depth) : 24, col);
        }
        // tracer and impact flash
        for (const s of S.shots) {
          const a = S.t - s.t, cp = DCAM.cam(...s.p); if (cp[2] < NEAR) continue;
          const [hx, hy] = DCAM.screen(cp), X = hx * 2, Y = hy * 2 + top, gx = 300, gy = base - 4;
          if (a < 0.08) U.pixelLine(c, gx + (X - gx) * a / 0.08 * 0.6, gy + (Y - gy) * a / 0.08 * 0.6, gx + (X - gx) * min(1, a / 0.08), gy + (Y - gy) * min(1, a / 0.08), C.yellow, 2);
          else if (a < 0.3) U.burst(c, round(X / 2) * 2, round(Y / 2) * 2, 6 + 16 * (a - 0.08), a < 0.18 ? '#ffffff' : C.yellow, 8, s.t * 7);
        }
        if (P.view === 'Overdraw') {
          const y0 = base - 20;
          c.fillStyle = C.bg; c.fillRect(8, y0 - 4, 138, 20);
          ['1', '2', '3', '4', '5+'].forEach((t, n) => { c.fillStyle = [C.blue, C.teal, C.yellow, C.accent, C.bad][n]; c.fillRect(14 + n * 26, y0, 10, 10); U.text(c, t, 27 + n * 26, y0 + 9, C.mute, 9); });
        }
        if (P.view === 'Angle fade') U.tag(c, width - 8, top + 18, side ? (P.fade ? 'white = kept, gray = faded' : 'red = stretched') : 'red = stretched or bled', side && P.fade ? C.ink : C.bad, 'right');
      });
    },
  });

  // ======================================================================= WEATHERING
  // A prop pile ray marched as a signed distance field: stone slab, crate (wood + steel band), barrel
  // (painted steel + hoops, recessed lid), rutted ground. Curvature, AO, shelter and height come from the field.
  const WCAM = view([0.6, 2.05, -2.55], [-0.02, 0.4, 0.5], 118);
  const SUN = (() => { const v = [-0.55, 0.78, -0.42], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const SLAB = { x: -0.42, y: 0.2, z: 0.55, hx: 1.0, hy: 0.2, hz: 0.6, c: cos(-0.12), s: sin(-0.12) };
  const CRATE = { x: -0.62, y: 0.82, z: 0.52, h: 0.42, c: cos(0.5), s: sin(0.5) };
  const BAR = { x: 0.95, y: 0.56, z: 0.12, R: 0.36, hh: 0.56 };
  let MID = 0;

  function rbox(qx, qy, qz, bx, by, bz, r) {
    const dx = abs(qx) - bx + r, dy = abs(qy) - by + r, dz = abs(qz) - bz + r;
    const ox = dx > 0 ? dx : 0, oy = dy > 0 ? dy : 0, oz = dz > 0 ? dz : 0;
    return sqrt(ox * ox + oy * oy + oz * oz) + min(max(dx, dy, dz), 0) - r;
  }
  function rcyl(qx, qy, qz, R, hh, r) {
    const dr = sqrt(qx * qx + qz * qz) - R + r, dy = abs(qy) - hh + r;
    const ox = dr > 0 ? dr : 0, oy = dy > 0 ? dy : 0;
    return sqrt(ox * ox + oy * oy) + min(max(dr, dy), 0) - r;
  }
  function groundH(x, z) {
    const rut = z + 0.62 + 0.13 * sin(x * 1.3);
    return 0.05 * (vnoise(x * 1.5 + 7, z * 1.5, 3) - 0.5) + 0.016 * (vnoise(x * 6, z * 6, 4) - 0.5) - 0.065 * exp(-rut * rut / 0.016)
      - 0.04 * exp(-((x - 0.2) ** 2 + (z + 0.05) ** 2) / 0.08);
  }
  function map(x, y, z) {
    let d = (y - groundH(x, z)) * 0.8, id = 1;
    let px = x - SLAB.x, pz = z - SLAB.z;
    if (px * px + (y - SLAB.y) ** 2 + pz * pz < (1.25 + d) ** 2) {
      const e = rbox(SLAB.c * px - SLAB.s * pz, y - SLAB.y, SLAB.s * px + SLAB.c * pz, SLAB.hx, SLAB.hy, SLAB.hz, 0.05);
      if (e < d) { d = e; id = 2; }
    }
    px = x - CRATE.x; pz = z - CRATE.z;
    const py = y - CRATE.y;
    if (px * px + py * py + pz * pz < (0.75 + d) ** 2) {
      const e = rbox(CRATE.c * px - CRATE.s * pz, py, CRATE.s * px + CRATE.c * pz, CRATE.h, CRATE.h, CRATE.h, 0.035);
      if (e < d) { d = e; id = 3; }
    }
    const qx = x - BAR.x, qy = y - BAR.y, qz = z - BAR.z;
    if (qx * qx + qy * qy + qz * qz < (0.7 + d) ** 2) {
      let e = rcyl(qx, qy, qz, BAR.R, BAR.hh, 0.045);
      e = min(e, rcyl(qx, qy - 0.32, qz, BAR.R + 0.02, 0.035, 0.012), rcyl(qx, qy + 0.32, qz, BAR.R + 0.02, 0.035, 0.012));
      e = max(e, -rcyl(qx, qy - BAR.hh, qz, BAR.R - 0.07, 0.04, 0.012));
      if (e < d) { d = e; id = 4; }
    }
    MID = id;
    return d;
  }
  function march(ox, oy, oz, dx, dy, dz, tmax, steps) {
    let t = 0.02;
    for (let i = 0; i < steps; i++) {
      const d = map(ox + dx * t, oy + dy * t, oz + dz * t);
      if (d < 0.0012 * t + 0.0004) return t;
      t += d; if (t > tmax) break;
    }
    return -1;
  }
  const SKY = U.themes.dusk.sky.map(lin);
  function skyAt(y, out) {
    const s = sat(y * 2.2) * 3, k = min(2, floor(s)), f = s - k, a = SKY[3 - k], b = SKY[2 - k];
    out[0] = a[0] + (b[0] - a[0]) * f; out[1] = a[1] + (b[1] - a[1]) * f; out[2] = a[2] + (b[2] - a[2]) * f; return out;
  }

  const DIRT = lin('#6e5843'), PEBBLE = lin('#857868'), STONE = lin('#8e8a83'), STONE_W = lin('#c4bfb4');
  const WOODW = lin('#9a6838'), WOODF = lin('#77502e'), WOOD_W = lin('#d9ac72'), STEEL = lin('#7c8792'), STEEL_W = lin('#c9cfd6');
  const PAINT = lin('#a8463a'), BARE = lin('#9ba4ad'), HOOP = lin('#5d6670');
  // base material of a surface point: albedo, roughness, metal; and what edge wear exposes
  const M = { a: [0, 0, 0], r: 0, m: 0, w: [0, 0, 0], wr: 0, wm: 0, h: 1 };
  function material(x, y, z, id) {
    const set = (a, r, m, w, wr, wm, k = 1, kw = k) => { M.a[0] = a[0] * k; M.a[1] = a[1] * k; M.a[2] = a[2] * k; M.r = r; M.m = m; M.w[0] = w[0] * kw; M.w[1] = w[1] * kw; M.w[2] = w[2] * kw; M.wr = wr; M.wm = wm; };
    M.h = 1;
    if (id === 1) {
      const gh = groundH(x, z), cx = floor(x / 0.16), cz = floor(z / 0.16), fx = x / 0.16 - cx - 0.5, fz = z / 0.16 - cz - 0.5;
      const peb = hash(cx, cz, 5) < 0.2 && fx * fx + fz * fz < 0.08;
      const k = 0.85 + 0.25 * vnoise(x * 4, z * 4, 9) + 0.1 * (hash(floor(x * 60), floor(z * 60), 2) - 0.5);
      if (peb) set(PEBBLE, 0.6, 0, PEBBLE, 0.6, 0, 0.75 + 0.25 * hash(cx, cz, 6)); else set(DIRT, 0.88, 0, DIRT, 0.88, 0, k);
      M.h = sat((gh + 0.07) / 0.1);
    } else if (id === 2) {
      const k = 0.82 + 0.22 * vnoise(x * 7, z * 7 + y * 7, 13) + 0.12 * (hash(floor(x * 50), floor((y + z) * 50), 1) - 0.5);
      set(STONE, 0.9, 0, STONE_W, 0.85, 0, k);
    } else if (id === 3) {
      const px = x - CRATE.x, pz = z - CRATE.z, a = CRATE.c * px - CRATE.s * pz, b = y - CRATE.y, c = CRATE.s * px + CRATE.c * pz, h = CRATE.h;
      const ax = abs(a), ay = abs(b), az = abs(c), top = ay > max(ax, az);
      const side = !top, edge = side ? h - max(min(ax, az) > h - 0.06 ? 0 : 0, ay) : h - max(ax, az);
      const band = side && ay < 0.05, bracket = side && ay > h - 0.1 && max(ax, az) > h - 0.003 && min(ax, az) > h - 0.12;
      if (band || bracket) { set(STEEL, 0.35, 1, STEEL_W, 0.22, 1, 0.9 + 0.15 * vnoise(a * 20 + c * 20, b * 20, 3)); return; }
      const u = top ? a : ax > az ? c : a, v = top ? c : b;
      const frame = side ? (abs(u) > h - 0.09 || ay > h - 0.09) : (max(ax, az) > h - 0.09);
      if (frame) { set(WOODF, 0.82, 0, WOOD_W, 0.8, 0, 0.9 + 0.15 * vnoise(u * 30, v * 4, 2), 0.95); return; }
      const p = (v + h) * 5.2, pi = floor(p), gap = p - pi < 0.09;
      const k = gap ? 0.35 : 0.85 + 0.25 * hash(pi, top ? 7 : ax > az ? 3 : 5, 9) + 0.12 * (vnoise(u * 3, v * 30 + pi, 8) - 0.5);
      set(WOODW, 0.85, 0, WOOD_W, 0.8, 0, k, gap ? 0.35 : 1);
      void edge;
    } else {
      const qx = x - BAR.x, qy = y - BAR.y, qz = z - BAR.z, rr = sqrt(qx * qx + qz * qz);
      const hoop = abs(abs(qy) - 0.32) < 0.04 && rr > BAR.R - 0.005;
      if (hoop) { set(HOOP, 0.4, 1, STEEL_W, 0.22, 1, 0.9 + 0.2 * vnoise(qx * 20 + qz * 20, qy * 9, 4)); return; }
      const k = 0.9 + 0.12 * vnoise(qx * 9 + qz * 9, qy * 9, 6);
      set(PAINT, 0.45, 0, BARE, 0.35, 1, k, 1);
      if (qy > BAR.hh - 0.075 && rr < BAR.R - 0.075) M.h = 0.12; // recessed lid: water pools here
    }
  }

  // weathering G-buffer and baked masks
  const weatherGBuffer = Demo.art.inParts(function* () {
    const f = (n = 1) => new Float32Array(NPX * n);
    const G = { id: new Uint8Array(NPX), N: f(3), V: f(3), alb: f(3), rough: f(), metal: f(), worn: f(3), wrough: f(), wmetal: f(),
      curv: f(), ao: f(), shadow: f(), shelter: f(), height: f(), noise: f(), noise2: f(), refl: f(3), fog: f(), sky: f(3) };
    const d = [0, 0, 0], o = WCAM.pos, sc = [0, 0, 0];
    const e = 0.0015, ce = 0.025;
    for (let i = 0; i < NPX; i++) {
      const px = i % PW, py = floor(i / PW), j = i * 3; if (!px) yield;
      WCAM.ray(px, py, d);
      G.V.set([-d[0], -d[1], -d[2]], j);
      skyAt(d[1] + 0.1, sc); G.sky.set(sc, j);
      const t = march(o[0], o[1], o[2], d[0], d[1], d[2], 16, 140);
      if (t < 0) continue;
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
      map(x, y, z); const id = MID; G.id[i] = id;
      let nx = map(x + e, y - e, z - e) - map(x - e, y + e, z + e), ny, nz;
      const a1 = map(x + e, y - e, z - e), a2 = map(x - e, y - e, z + e), a3 = map(x - e, y + e, z - e), a4 = map(x + e, y + e, z + e);
      nx = a1 - a2 - a3 + a4; ny = -a1 - a2 + a3 + a4; nz = -a1 + a2 - a3 + a4;
      const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl;
      G.N[j] = nx; G.N[j + 1] = ny; G.N[j + 2] = nz;
      // mean curvature from the Laplacian of the distance field: convex > 0.5 > concave
      const c0 = map(x, y, z);
      const lap = (map(x + ce, y, z) + map(x - ce, y, z) + map(x, y + ce, z) + map(x, y - ce, z) + map(x, y, z + ce) + map(x, y, z - ce) - 6 * c0) / (ce * ce);
      G.curv[i] = sat(0.5 + lap * (id === 1 ? 0.004 : 0.012));
      let occ = 0, w = 1;
      for (let k = 1; k <= 5; k++) { const h = 0.015 + 0.06 * k; occ += (h - map(x + nx * h, y + ny * h, z + nz * h)) * w; w *= 0.62; }
      G.ao[i] = sat(1 - 2.4 * occ);
      let res = 1, tt = 0.03;
      for (let k = 0; k < 40 && tt < 5; k++) { const h = map(x + nx * 0.01 + SUN[0] * tt, y + ny * 0.01 + SUN[1] * tt, z + nz * 0.01 + SUN[2] * tt); res = min(res, 9 * h / tt); if (res < 0.01) break; tt += U.clamp(h, 0.02, 0.3); }
      G.shadow[i] = sat(res);
      res = 1; tt = 0.05;
      for (let k = 0; k < 24 && tt < 3; k++) { const h = map(x + nx * 0.02, y + ny * 0.02 + tt, z + nz * 0.02); res = min(res, 6 * h / tt); if (res < 0.01) break; tt += U.clamp(h, 0.03, 0.3); }
      G.shelter[i] = 1 - sat(res);
      material(x, y, z, id);
      G.alb.set(M.a, j); G.rough[i] = M.r; G.metal[i] = M.m; G.worn.set(M.w, j); G.wrough[i] = M.wr; G.wmetal[i] = M.wm; G.height[i] = M.h;
      G.noise[i] = vnoise(x * 5 + z * 2.3, y * 5 - z * 3.1, 31) * 0.65 + vnoise(x * 13 - z * 7, y * 13 + z * 5, 32) * 0.35;
      G.noise2[i] = hash(floor(x * 60 + z * 17), floor(y * 60 - z * 23), 33);
      G.fog[i] = sat((t - 5) / 7);
      // what a flat puddle here would mirror: march the reflected ray once and keep it
      if (id === 1 || M.h < 0.5) {
        const rx = d[0], ry = -d[1], rz = d[2], ox = x, oy = y + 0.03, oz = z;
        const tr = march(ox, oy, oz, rx, ry, rz, 6, 70);
        if (tr > 0) {
          const hx = ox + rx * tr, hy = oy + ry * tr, hz = oz + rz * tr; map(hx, hy, hz); const hid = MID;
          const b1 = map(hx + e, hy - e, hz - e), b2 = map(hx - e, hy - e, hz + e), b3 = map(hx - e, hy + e, hz - e), b4 = map(hx + e, hy + e, hz + e);
          let mx = b1 - b2 - b3 + b4, my = -b1 - b2 + b3 + b4, mz = -b1 + b2 - b3 + b4; const ml = 1 / Math.hypot(mx, my, mz);
          const ndl = max(0, (mx * SUN[0] + my * SUN[1] + mz * SUN[2]) * ml);
          material(hx, hy, hz, hid);
          for (let k = 0; k < 3; k++) G.refl[j + k] = M.a[k] * (0.22 + 0.9 * ndl);
        } else { skyAt(ry, sc); G.refl.set(sc, j); }
      }
    }
    return G;
  });

  const SNOW = lin('#eef3f6'), SUNW = [1.25, 1.12, 0.92], AMBW = [0.3, 0.36, 0.44], WGRAY = lin(C.bg), WINK = lin(C.ink);
  const VIEWS = ['Shaded', 'Edge wear', 'Grime', 'Wetness', 'Puddles', 'Snow'];
  // the weathering layer, after the base material; then a small GGX + environment shade
  function weather(G, img, side, dirt, wet, snow, view, input, stats, poolOut) {
    const out = img.data, sky = [0, 0, 0];
    let woodN = 0, woodK = 0, poolN = 0, groundN = 0, topN = 0, topS = 0, sideN = 0, sideS = 0;
    for (let i = 0; i < NPX; i++) {
      const j = i * 3, at = (floor(i / PW) * PW * 2 + (i % PW) + side * PW) * 4, id = G.id[i];
      let r, g, b;
      if (!id) { r = G.sky[j]; g = G.sky[j + 1]; b = G.sky[j + 2]; if (view !== 'Shaded') { r *= 0.15; g *= 0.15; b *= 0.15; } }
      else {
        const n = G.noise[i], curv = G.curv[i], ao = G.ao[i];
        let ar = G.alb[j], ag = G.alb[j + 1], ab = G.alb[j + 2], rough = G.rough[i], metal = G.metal[i];
        let nx = G.N[j], ny = G.N[j + 1], nz = G.N[j + 2];
        // dirt: edge wear from curvature, grime from occlusion
        const edge = id === 1 ? 0 : sstep(0.55, 0.75, curv + (n - 0.5) * 0.3) * dirt; // the ground has no paint to chip
        const cavity = min(1, (1 - ao) ** 2 * dirt * 1.6);
        ar += (G.worn[j] - ar) * edge; ag += (G.worn[j + 1] - ag) * edge; ab += (G.worn[j + 2] - ab) * edge;
        rough += (G.wrough[i] - rough) * edge; metal += (G.wmetal[i] - metal) * edge;
        const gk = 1 - 0.65 * cavity; ar *= gk; ag *= gk; ab *= gk; rough = min(1, rough + 0.1 * cavity);
        // wet: porous rough materials darken, metal does not (Lagarde)
        const porosity = sstep(0.4, 0.8, rough) * (1 - metal), factor = 1 + (0.2 - 1) * porosity;
        const dark = 1 + (factor - 1) * wet;
        ar *= dark; ag *= dark; ab *= dark; rough *= 1 + (factor - 1) * 0.5 * wet;
        const pool = sat((wet * 0.6 - G.height[i]) * 8);
        if (poolOut) poolOut[i] = pool * 255;
        if (pool > 0) { nx += (0 - nx) * pool; ny += (1 - ny) * pool; nz += (0 - nz) * pool; rough += (0.02 - rough) * pool; }
        // snow: up-facing, unsheltered, thinner toward convex edges
        const up = sstep(0.55, 0.85, G.N[j + 1] + (n - 0.5) * 0.2) * (1 - G.shelter[i]) * (1 - 0.75 * sstep(0.64, 0.8, curv));
        const sn = sstep(0.12, 0.5, up * snow + (G.noise2[i] - 0.5) * 0.06 * snow);
        if (sn > 0) {
          ar += (SNOW[0] - ar) * sn; ag += (SNOW[1] - ag) * sn; ab += (SNOW[2] - ab) * sn;
          rough += (0.75 - rough) * sn; metal *= 1 - sn;
          nx += (0 - nx) * sn * 0.7; ny += (1 - ny) * sn * 0.7; nz += (0 - nz) * sn * 0.7;
        }
        const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl;
        if (stats) {
          if (id === 3 && G.metal[i] < 0.5 && dirt >= 0) { woodN++; woodK += dark; }
          if (id === 1) { groundN++; if (pool > 0.5) poolN++; }
          if (G.N[j + 1] > 0.85 && id !== 1) { topN++; if (sn > 0.5) topS++; } else if (G.N[j + 1] < 0.35) { sideN++; if (sn > 0.5) sideS++; }
        }
        if (view !== 'Shaded') {
          let m;
          if (input) m = view === 'Edge wear' ? curv : view === 'Grime' ? ao : view === 'Wetness' ? sstep(0.4, 0.8, G.rough[i]) * (1 - G.metal[i]) : view === 'Puddles' ? G.height[i] : sat(G.N[j + 1]);
          else m = view === 'Edge wear' ? edge : view === 'Grime' ? cavity : view === 'Wetness' ? 1 - dark : view === 'Puddles' ? pool : sn;
          r = WGRAY[0] + (WINK[0] - WGRAY[0]) * m; g = WGRAY[1] + (WINK[1] - WGRAY[1]) * m; b = WGRAY[2] + (WINK[2] - WGRAY[2]) * m;
        } else {
          const vx = G.V[j], vy = G.V[j + 1], vz = G.V[j + 2];
          const nv = max(0.05, nx * vx + ny * vy + nz * vz), ndl = max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * G.shadow[i];
          let hx = SUN[0] + vx, hy = SUN[1] + vy, hz = SUN[2] + vz; const hl = 1 / Math.hypot(hx, hy, hz); hx *= hl; hy *= hl; hz *= hl;
          const nh = max(0, nx * hx + ny * hy + nz * hz), vh = max(0, vx * hx + vy * hy + vz * hz);
          const a2 = max(0.004, rough * rough) ** 2, dd = nh * nh * (a2 - 1) + 1, D = a2 / (PI * dd * dd);
          const fv = (1 - vh) ** 5, fe = (1 - nv) ** 5;
          const f0r = 0.04 + (ar - 0.04) * metal, f0g = 0.04 + (ag - 0.04) * metal, f0b = 0.04 + (ab - 0.04) * metal;
          const spec = min(12, D * 0.25 / max(0.15, nv)) * ndl;
          // environment: mirror what a puddle sees, blur toward the sky average as roughness rises
          const gloss = (1 - rough) ** 2;
          let er, eg, eb;
          if (id === 1 || G.height[i] < 0.5) { er = G.refl[j]; eg = G.refl[j + 1]; eb = G.refl[j + 2]; }
          else { const ry = 2 * nv * ny - vy; skyAt(ry, sky); er = sky[0]; eg = sky[1]; eb = sky[2]; }
          const mixE = gloss;
          er = AMBW[0] + (er - AMBW[0]) * mixE; eg = AMBW[1] + (eg - AMBW[1]) * mixE; eb = AMBW[2] + (eb - AMBW[2]) * mixE;
          const boost = 1;
          const kd = 1 - metal, aoE = ao * (0.6 + 0.4 * gloss);
          const Fr = min(1, (f0r + (1 - f0r) * fe * gloss) * boost), Fg = min(1, (f0g + (1 - f0g) * fe * gloss) * boost), Fb = min(1, (f0b + (1 - f0b) * fe * gloss) * boost);
          r = ar * kd * (SUNW[0] * ndl + AMBW[0] * ao) + SUNW[0] * spec * (f0r + (1 - f0r) * fv) + er * Fr * aoE;
          g = ag * kd * (SUNW[1] * ndl + AMBW[1] * ao) + SUNW[1] * spec * (f0g + (1 - f0g) * fv) + eg * Fg * aoE;
          b = ab * kd * (SUNW[2] * ndl + AMBW[2] * ao) + SUNW[2] * spec * (f0b + (1 - f0b) * fv) + eb * Fb * aoE;
          // standing water: a mirror of the sky and props (LDR sky, so let it dominate the dark ground)
          if (pool > 0 && sn < 0.5) {
            const k = pool * (0.62 + 0.38 * fe) * (1 - sn);
            r += (G.refl[j] * 1.1 + SUNW[0] * spec - r) * k; g += (G.refl[j + 1] * 1.1 + SUNW[1] * spec - g) * k; b += (G.refl[j + 2] * 1.1 + SUNW[2] * spec - b) * k;
          }
          if (sn > 0.5 && G.noise2[i] > 0.985 && ndl > 0.3) { r += 0.6; g += 0.6; b += 0.6; }
          const fg = G.fog[i]; if (fg > 0) { r += (G.sky[j] - r) * fg; g += (G.sky[j + 1] - g) * fg; b += (G.sky[j + 2] - b) * fg; }
        }
      }
      const L = view === 'Shaded' ? 17 : 12;
      out[at] = q8(r, L); out[at + 1] = q8(g, L); out[at + 2] = q8(b, L); out[at + 3] = 255;
    }
    if (stats) Object.assign(stats, { wood: woodN ? woodK / woodN : 1, pool: groundN ? poolN / groundN : 0, top: topN ? topS / topN : 0, side: sideN ? sideS / sideN : 0 });
  }

  const PHASES = [['dry', 1.0], ['rain', 3.0], ['snow', 3.6], ['thaw', 1.4]];
  const INPUT = { 'Edge wear': 'curvature (input)', Grime: 'ambient occlusion (input)', Wetness: 'porosity (input)', Puddles: 'height (input)', Snow: 'normal · up (input)' };
  const MASK = { 'Edge wear': 'edge wear mask', Grime: 'cavity grime mask', Wetness: 'wet darkening mask', Puddles: 'puddle mask', Snow: 'snow mask' };

  define('weathering-masks', {
    h: 300,
    fidelity: 'live-sim',
    modelNote: 'Ray-marches an SDF prop pile into a software G-buffer with curvature, AO, and shelter masks, then re-shades dirt, wetness, puddles, and snow live on the CPU.',
    hint: 'Both piles share one G-buffer. The left one was painted once for a dry day and never changes. The right one rebuilds dirt, wetness and snow every frame from masks the geometry gives for free: curvature for chipped edges (the red paint wears to bare steel), ambient occlusion for grime in creases, roughness and metalness for porosity (the wood and stone darken in rain, the steel band and hoops do not), height for puddles that mirror the sky, and the up component of the normal for snow on tops only. Pick a mask to see the input on the left and the mask on the right.',
    params: [
      { k: 'dirt', label: 'Dirt', min: 0, max: 1, step: 0.05, v: 0.7 },
      { k: 'wet', label: 'Wet', min: 0, max: 1, step: 0.05, v: 1 },
      { k: 'snow', label: 'Snow', min: 0, max: 1, step: 0.05, v: 0.85 },
      { k: 'cycle', label: 'Weather cycle (sliders set the peak)', type: 'bool', v: true },
      { k: 'show', label: 'Show mask', type: 'select', options: VIEWS, v: 'Shaded' },
    ],
    init() {
      return { t: 0, img: buffer(PW * 2, PH), keyL: '', keyR: '', stats: {}, pool: new Uint8Array(NPX) };
    },
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const G = weatherGBuffer(), view = P.show; if (!G) return;
      let wet = P.wet, snow = P.snow, phase = 'manual';
      if (P.cycle) {
        const bt = U.beat(S.t, PHASES); phase = bt.name;
        const we = phase === 'rain' ? sstep(0, 0.3, bt.u) : phase === 'snow' ? 1 - sstep(0, 0.2, bt.u) : 0;
        const se = phase === 'snow' ? sstep(0.05, 0.45, bt.u) : phase === 'thaw' ? 1 - sstep(0, 1, bt.u) : 0;
        wet = P.wet * we; snow = P.snow * se;
      }
      if (view !== 'Shaded') { wet = P.wet; snow = P.snow; }
      const rq = (x) => round(x * 50) / 50;
      const keyL = view, keyR = `${view}|${rq(P.dirt)}|${rq(wet)}|${rq(snow)}`;
      if (keyL !== S.keyL) { S.keyL = keyL; weather(G, S.img, 0, 0.5, 0, 0, view, true, null); S.up = true; }
      if (keyR !== S.keyR) { S.keyR = keyR; weather(G, S.img, 1, P.dirt, wet, snow, view, false, S.stats, S.pool); S.up = true; }
      if (S.up) { S.img.upload(); S.up = false; }
      const st = S.stats, masks = view !== 'Shaded';
      const raining = P.cycle ? phase === 'rain' : wet > 0.15, snowing = P.cycle ? phase === 'snow' : snow > 0.15;
      const leftV = masks ? 'baked from the mesh once' : snowing || snow > 0.3 ? 'painted once · no snow on top' : wet > 0.2 ? 'painted once · bone dry in the rain' : 'painted once · fine on a dry day';
      let rightV;
      if (masks) rightV = `dirt ${P.dirt.toFixed(2)} · wet ${P.wet.toFixed(2)} · snow ${P.snow.toFixed(2)}`;
      else if (snow > 0.2) rightV = `snow on ${pct(st.top)} of tops · ${pct(st.side)} of sides`;
      else if (wet > 0.2) rightV = `wood ×${st.wood.toFixed(2)} · steel ×1.00 · ${pct(st.pool)} puddles`;
      else rightV = `edge wear + grime · dirt ${P.dirt.toFixed(2)}`;
      U.pair(ctx, H, [
        { label: masks ? INPUT[view] : 'painted once', good: masks ? null : false, verdict: leftV, verdictGood: masks ? null : !(wet > 0.2 || snow > 0.3),
          caption: masks ? 'The geometric input, baked or computed once per asset.' : 'Dirt painted into the texture for one condition. Rain and snow fall on it and nothing changes.' },
        { label: masks ? MASK[view] : 'mask-driven weathering', good: masks ? null : true, verdict: rightV,
          caption: masks ? 'The mask after noise and the slider: this is the blend weight between the dry and weathered parameters.' : 'Masks from curvature, occlusion, porosity, height and the up vector drive one blend, so the same asset works in every weather.' },
      ], (c, width, top, base, side) => {
        c.save(); c.imageSmoothingEnabled = false;
        c.drawImage(S.img.cv, side * PW, 0, PW, PH, 0, top, width, base - top);
        c.restore();
        if (masks) return;
        const hgt = base - top;
        const rainN = round(70 * (raining ? wet : 0)), snowN = round(110 * (snowing ? max(snow, 0.3 * P.snow) : 0));
        c.fillStyle = 'rgba(175,215,240,0.55)';
        for (let k = 0; k < rainN; k++) {
          const x = round(((hash(k, 1, 4) * 340 - (S.t * 120) % 340 + 680) % 340) / 2) * 2, y = round(((hash(k, 2, 4) * hgt + S.t * 520) % hgt) / 2) * 2 + top;
          for (let s = 0; s < 4; s++) c.fillRect(x - s * 2, y + s * 4, 2, 4);
        }
        // splashes where the right side has standing water (the left has none to show)
        if (side && rainN) {
          const f = floor(S.t * 12);
          c.fillStyle = C.ink;
          for (let k = 0; k < 40; k++) {
            const i = floor(hash(k, f, 12) * NPX);
            if (S.pool[i] < 160) continue;
            const x = (i % PW) * 2, y = floor(i / PW) * 2 + top;
            c.fillRect(x, y, 2, 2); c.fillRect(x - 2, y - 2, 2, 2); c.fillRect(x + 2, y - 2, 2, 2);
          }
        }
        c.fillStyle = C.ink;
        for (let k = 0; k < snowN; k++) {
          const y = round(((hash(k, 2, 8) * hgt + S.t * (30 + 25 * hash(k, 3, 8))) % hgt) / 2) * 2 + top;
          const x = round((hash(k, 1, 8) * 320 + 8 * sin(S.t * 1.3 + k)) / 2) * 2;
          c.fillRect(x, y, 2, 2);
        }
        if (P.cycle) U.tag(c, width - 8, top + 18, phase === 'dry' ? 'dry' : phase === 'rain' ? 'raining' : phase === 'snow' ? 'snowing' : 'thaw', phase === 'rain' ? C.blue : phase === 'snow' ? C.ink : C.mute, 'right');
      });
    },
  });
})();
