// Normal map baking: a round shield. The sculpt is a height over the disc, the game mesh is a low cap of a few triangles, and the map is baked
// for real: one ray for every texel, from the cage down to the sculpt, and the direction it finds is written in the tangent space of the mesh.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const VIEW = 224, CUT = 92, SIDES = 14, BULGE = 0.2;
  const cap = (r) => BULGE * (1 - r * r), step = (a, b, x) => { const t = U.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // Height of the sculpt at a point of the disc. Its radius of 1 stands for 30 cm: rim, rivets, a boss in the middle, a wolf's claw marks and eight raised blades.
  function sculpt(x, y) {
    const r = Math.hypot(x, y), a = Math.atan2(y, x); if (r > 1) return -1; let h = cap(r);
    h += 0.045 * step(0.8, 0.83, r) * (1 - step(0.975, 1, r)); const near = ((((a / (Math.PI / 6)) % 1) + 1.5) % 1 - 0.5) * (Math.PI / 6) * r, rivet = Math.hypot(near, r - 0.9); if (rivet < 0.05) h += Math.sqrt(1 - (rivet / 0.05) ** 2) * 0.035;
    h += 0.05 * (1 - step(0.27, 0.3, r)) ; if (r < 0.22) h += Math.sqrt(1 - (r / 0.22) ** 2) * 0.09; h -= 0.02 * step(0.3, 0.315, r) * (1 - step(0.33, 0.345, r));
    const wedge = Math.abs((((a / (Math.PI / 4)) % 1) + 1) % 1 - 0.5) * (Math.PI / 4) * r, wide = 0.1 * (1 - step(0.36, 0.78, r)) + 0.004; if (r > 0.35 && r < 0.79) h += 0.045 * U.clamp(1 - wedge / wide, 0, 1);
    for (const k of [0, 1, 2]) { const u = (x - 0.5 + k * 0.1) * 0.8 + (y - 0.42) * 0.6, v = -(x - 0.5 + k * 0.1) * 0.6 + (y - 0.42) * 0.8; if (Math.abs(v) < 0.27) h -= 0.028 * Math.max(0, 1 - Math.abs(u) / (0.022 * (1 - (v / 0.27) ** 2) + 0.002)); }
    return h;
  }
  const slope = (f, x, y, e = 0.0025) => { const dx = (f(x + e, y) - f(x - e, y)) / (2 * e), dy = (f(x, y + e) - f(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1); return [-dx / l, -dy / l, 1 / l]; };

  // ---------- the game mesh: rings of triangles, its corners on the plain cap ----------
  const LEVELS = [0, 0.45, 0.8, 1];
  const points = LEVELS.flatMap((r, j) => (j ? Array.from({ length: SIDES }, (_, k) => [Math.cos((k / SIDES) * 6.28319) * r, Math.sin((k / SIDES) * 6.28319) * r]) : [[0, 0]])).map(([x, y]) => { const r = Math.hypot(x, y), n = [2 * BULGE * x, 2 * BULGE * y, 1], l = Math.hypot(...n); return { p: [x, y, cap(r)], n: n.map((v) => v / l) }; });
  const faces = []; for (let k = 0; k < SIDES; k++) { const n = (k + 1) % SIDES; faces.push([0, 1 + k, 1 + n]); for (let j = 1; j < LEVELS.length - 1; j++) { const a = 1 + (j - 1) * SIDES, b = a + SIDES; faces.push([a + k, b + k, b + n], [a + k, b + n, a + n]); } }
  function surface(x, y) { // the point of the game mesh over (x, y), and its blended normal
    for (const f of faces) { const [a, b, c] = f.map((k) => points[k].p), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]), u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d, w = 1 - u - v; if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue; const mix = (key, k) => points[f[0]][key][k] * u + points[f[1]][key][k] * v + points[f[2]][key][k] * w, n = [0, 1, 2].map((k) => mix('n', k)), l = Math.hypot(...n); return { z: mix('p', 2), n: n.map((q) => q / l) }; }
    return null;
  }
  // From the cage inward. A ray that starts under the sculpt is already inside the metal, so it finds nothing to hit from outside.
  function shoot(x, y, low, cage) {
    let [px, py, pz] = [x + low.n[0] * cage, y + low.n[1] * cage, low.z + low.n[2] * cage]; if (sculpt(px, py) > pz) return null;
    const n = 20, s = (cage + 0.06) / n; for (let k = 0; k < n; k++) { const qx = px - low.n[0] * s, qy = py - low.n[1] * s, qz = pz - low.n[2] * s; if (sculpt(qx, qy) >= qz) { let a = 0, b = 1; for (let j = 0; j < 7; j++) { const m = (a + b) / 2; if (sculpt(px - low.n[0] * s * m, py - low.n[1] * s * m) >= pz - low.n[2] * s * m) b = m; else a = m; } return [px - low.n[0] * s * b, py - low.n[1] * s * b]; } px = qx; py = qy; pz = qz; }
    return null;
  }
  const mesh = {}; // the surface under every texel, kept per size
  function bake(size, cage) {
    const low = (mesh[size] ||= Array.from({ length: size * size }, (_, k) => surface(((k % size) + 0.5) / size * 2 - 1, 1 - ((Math.floor(k / size) + 0.5) / size) * 2))); let missed = 0, all = 0;
    const map = GL.canvasTex(size, size, (c) => { const image = c.createImageData(size, size); low.forEach((l, k) => { let out = [128, 128, 255]; if (l) { all++; const x = ((k % size) + 0.5) / size * 2 - 1, y = 1 - ((Math.floor(k / size) + 0.5) / size) * 2, hit = shoot(x, y, l, cage); if (hit) { const d = slope(sculpt, ...hit), n = l.n, t = [1 - n[0] * n[0], -n[0] * n[1], -n[0] * n[2]], tl = Math.hypot(...t); t.forEach((_v, j) => { t[j] /= tl; }); const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], dot = (q) => d[0] * q[0] + d[1] * q[1] + d[2] * q[2]; out = [dot(t), dot(b), dot(n)].map((v) => (v * 0.5 + 0.5) * 255); } else missed++; } image.data.set([...out, 255], k * 4); }); c.putImageData(image, 0, 0); }, { srgb: false });
    map.anisotropy = 4; return { map, missed: missed / all };
  }
  const color = (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); if (r > 0.8 || r < 0.3) return [196, 150, 78]; const wedge = Math.abs((((a / (Math.PI / 4)) % 1) + 1) % 1 - 0.5) * (Math.PI / 4) * r; return wedge < 0.1 * (1 - step(0.36, 0.78, r)) + 0.004 && r > 0.35 ? [206, 196, 176] : [36, 82, 104]; };
  function build() {
    const n = 240, rings = 160, place = [], normal = [], uv = [], index = []; for (let j = 0; j <= rings; j++) for (let k = 0; k <= n; k++) { const q = j / rings, r = (q < 0.3 ? q / 0.3 * 0.35 : q < 0.5 ? 0.35 + (q - 0.3) / 0.2 * 0.44 : 0.79 + (q - 0.5) / 0.5 * 0.2095), a = (k / n) * 6.28319, x = Math.cos(a) * r, y = Math.sin(a) * r; place.push(x, y, sculpt(x, y)); normal.push(...slope(sculpt, x * 0.997, y * 0.997)); uv.push(x / 2 + 0.5, y / 2 + 0.5); if (j < rings && k < n) { const s = j * (n + 1) + k, m = n + 1; index.push(s, s + m, s + m + 1, s, s + m + 1, s + 1); } }
    return { high: R.geometry(place, normal, uv, index), low: R.geometry(points.flatMap((v) => v.p), points.flatMap((v) => v.n), points.flatMap((v) => [v.p[0] / 2 + 0.5, v.p[1] / 2 + 0.5]), faces.flat()) };
  }
  let kept = null;
  define('normal-map-baking', {
    h: 28 + VIEW + CUT + 28, fidelity: 'live-gpu',
    hint: 'The middle shield is the left one with a texture on it. Lower the cage until the rivets stick out of it: rays that start inside the metal find nothing, and the detail disappears there. Then tilt the shields and look at the rim. The outline never changes.',
    params: [{ k: 'cage', label: 'Cage distance', min: 0, max: 60, step: 3, v: 48, unit: ' mm' }, { k: 'size', label: 'Size of the map', type: 'select', options: ['64', '128', '256'], v: '256' }, { k: 'tilt', label: 'Tilt', min: 0, max: 75, step: 1, v: 24, unit: '°' }, { k: 'plain', label: 'Plain clay', type: 'bool', v: false }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    dispose(S) { S.baked?.map.dispose(); },
    draw(ctx, S, Q, _, h) {
      U.clear(ctx, h); const cage = Q.cage / 300, size = Number(Q.size);
      if (T && GL.ok()) {
        kept ||= { geo: build(), paint: GL.canvasTex(512, 512, (c) => { const image = c.createImageData(512, 512); for (let k = 0; k < 512 * 512; k++) image.data.set([...color(((k % 512) + 0.5) / 256 - 1, 1 - (Math.floor(k / 512) + 0.5) / 256), 255], k * 4); c.putImageData(image, 0, 0); }) };
        if (!S.set) { S.set = R.stage({ wall: '#2c2530', floor: null, power: 3.6, reach: 1.6, glow: 0.55, top: '#b4a6b8', low: '#2a2028', panels: [[-5, 4, 4, 2, 4, 8, '#ffe3bd'], [6, 2, 3, 1.5, 6, 4, '#8fc0ff'], [0, 7, 2, 6, 1.5, 3]] }); S.cam = R.lens(26, [0, 0, 5.1], [0, 0, 0]); S.mats = [0, 1, 2].map(() => R.stuff('#ffffff', { roughness: 0.42, metalness: 0.35 })); S.shields = [kept.geo.low, kept.geo.low, kept.geo.high].map((g, k) => R.put(S.set.scene, g, S.mats[k])); S.shields.slice(0, 2).forEach((m) => { m.castShadow = false; m.receiveShadow = false; }); }
        const key = `${Q.cage}|${size}`; if (S.key !== key) { S.key = key; S.baked?.map.dispose(); S.baked = bake(size, cage); S.mats[1].normalMap = S.baked.map; S.mats[1].needsUpdate = true; }
        const a = S.t * 0.9; S.set.key.position.set(Math.cos(a) * 3.2, 1.6 + Math.sin(a * 0.7) * 1.4, 2.3); S.mats.forEach((m) => { const map = Q.plain ? null : kept.paint; if (m.map !== map) { m.map = map; m.needsUpdate = true; } m.color.set(Q.plain ? '#c9a48a' : '#ffffff'); m.metalness = Q.plain ? 0 : 0.35; });
      }
      const miss = S.baked ? S.baked.missed : 0, lost = Math.round(miss * 100), low = faces.length, high = 240 * 160 * 2;
      U.pair(ctx, h, [
        { label: 'game mesh', good: false, verdict: `${low} triangles` }, { label: 'same mesh + baked map', good: miss < 0.005, verdict: miss < 0.005 ? `still ${low} triangles` : `${Math.max(1, lost)}% of the rays missed` }, { label: 'the sculpt', verdict: `${high.toLocaleString('en-US')} triangles` },
      ], (c, w, top, _b, i) => {
        if (S.set) { S.shields.forEach((m, k) => { m.visible = k === i; m.rotation.set(-(Q.tilt * Math.PI) / 180, Math.sin(S.t * 0.45) * 0.35, 0); }); R.draw(c, S.set.scene, S.cam, 0, top, w, VIEW); } else { c.fillStyle = '#2c2530'; c.fillRect(0, top, w, VIEW); }
      });
      // A cut through the shield: sculpt, game mesh, cage, and some of the rays.
      const y0 = 28 + VIEW, X = (x) => 320 + x * 292, Y = (z) => y0 + CUT - 12 - z * 165, line = (f, color, wide, dash = []) => { ctx.strokeStyle = color; ctx.lineWidth = wide; ctx.setLineDash(dash); ctx.beginPath(); for (let k = 0; k <= 320; k++) { const q = f(-0.999 + (k / 320) * 1.998); k ? ctx.lineTo(X(q[0]), Y(q[1])) : ctx.moveTo(X(q[0]), Y(q[1])); } ctx.stroke(); ctx.setLineDash([]); };
      ctx.save(); ctx.beginPath(); ctx.rect(0, y0, 640, CUT); ctx.clip(); ctx.fillStyle = C.bg2; ctx.fillRect(0, y0, 640, CUT);
      ctx.fillStyle = '#6a5d58'; ctx.beginPath(); ctx.moveTo(X(-1), Y(-0.06)); for (let k = 0; k <= 400; k++) { const x = -1 + k / 200; ctx.lineTo(X(x), Y(Math.max(0, sculpt(x * 0.999, 0.0)))); } ctx.lineTo(X(1), Y(-0.06)); ctx.fill();
      for (let k = 0; k < 70; k++) { const x = -0.985 + (k / 69) * 1.97, l = surface(x, 0); if (!l) continue; const hit = shoot(x, 0, l, cage), a = [x + l.n[0] * cage, l.z + l.n[2] * cage]; ctx.strokeStyle = ctx.fillStyle = hit ? C.good : C.bad; ctx.lineWidth = hit ? 1 : 1.5; ctx.beginPath(); ctx.moveTo(X(a[0]), Y(a[1])); if (hit) ctx.lineTo(X(hit[0]), Y(sculpt(hit[0], 0))); else ctx.lineTo(X(a[0]) , Y(a[1]) + 1); ctx.stroke(); U.circle(ctx, X(a[0]), Y(a[1]), hit ? 1.3 : 2.6, hit ? C.good : C.bad); }
      line((x) => [x, surface(x, 0)?.z ?? 0], C.ink, 2); line((x) => { const l = surface(x, 0); return l ? [x + l.n[0] * cage, l.z + l.n[2] * cage] : [x, 0]; }, C.info, 1.2, [5, 4]);
      U.text(ctx, 'cage', 12, y0 + 16, C.info, 11); U.text(ctx, 'game mesh', U.phone ? 66 : 54, y0 + 16, C.ink, 11); if (!U.phone) U.text(ctx, 'sculpt', 130, y0 + 16, '#b3a29a', 11); ctx.restore();
    },
  });
})();
