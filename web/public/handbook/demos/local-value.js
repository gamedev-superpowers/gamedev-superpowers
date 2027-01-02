// A white vase in the shadow and a black one in the sun. Paint and light are traced apart and then multiplied, in linear light.
// needs: artkit
(() => {
  const { U: D, art, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp } = U;
  const W = D.W, H = 396, PH = 340, VIEWS = ['The picture', 'Only the paint', 'Only the light'];
  const WHITE = [0.84, 0.82, 0.78], FLOOR = [0.4, 0.3, 0.23], WALL = [0.5, 0.44, 0.37], SUN = [1.03, 0.935, 0.77], SKY = [0.86, 0.96, 1.12];
  const VASES = [[-1.28, 0.1, 0], [1.22, -0.05, 1]]; // x, z, which paint
  const SPOTS = [[198, 180], [405, 150]]; // the two places that are compared, in canvas units
  // ---- the room: a floor, a wall, two vases and a window that lets the sun in on the right ----
  const unit = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
  const L = unit([-0.62, 0.72, -0.56]), EYE = [0, 1.5, -6.6], BACK = 2.1, TALL = 2.05;
  // radius of a vase at height y: foot, belly, neck, lip
  const KEYS = [[0, 0.36], [0.08, 0.35], [0.2, 0.3], [0.6, 0.57], [0.95, 0.67], [1.25, 0.58], [1.55, 0.3], [1.72, 0.22], [1.9, 0.26], [2.05, 0.38]];
  const PROFILE = Float32Array.from({ length: 129 }, (_, i) => { const y = i / 128 * TALL; let k = 0; while (k < KEYS.length - 2 && KEYS[k + 1][0] < y) k++; const at = (n) => KEYS[clamp(n, 0, KEYS.length - 1)], [y0, r0] = at(k), [y1, r1] = at(k + 1), u = (y - y0) / (y1 - y0), h = y1 - y0, m0 = (r1 - at(k - 1)[1]) / (y1 - at(k - 1)[0] || 1) * h, m1 = (at(k + 2)[1] - r0) / (at(k + 2)[0] - y0 || 1) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * r0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * r1 + (u3 - u2) * m1; });
  const radius = (y) => { const f = clamp(y / TALL) * 128, i = Math.min(127, f | 0); return lerp(PROFILE[i], PROFILE[i + 1], f - i); };
  const far = (x, y, z, v) => { const r = Math.hypot(x - v[0], z - v[1]), d = (r - radius(y)) * 0.72, o = Math.max(-y, y - TALL); return o > 0 ? Math.max(Math.hypot(Math.max(0, d), o), o) : d; };
  // Walks along a ray near one vase. Returns the distance to it, or 0, and how close it came (for a soft edge of the shadow).
  function walk(p, d, v, soft) {
    const ox = p[0] - v[0], oz = p[2] - v[1], a = d[0] * d[0] + d[2] * d[2], b = ox * d[0] + oz * d[2], c = ox * ox + oz * oz - 0.64, q = b * b - a * c; if (q < 0) return [0, 1];
    const s = Math.sqrt(q); let t = Math.max(0.001, (-b - s) / a), near = 1; const end = (-b + s) / a;
    for (let i = 0; i < 70 && t < end; i++) { const y = p[1] + d[1] * t; if (y > TALL + 0.3 && d[1] > 0) break; const e = far(p[0] + d[0] * t, y, p[2] + d[2] * t, v); if (e < 0.0025) return [t, 0]; if (soft) near = Math.min(near, e * 16 / t); t += Math.max(e, 0.006); }
    return [0, near];
  }
  const step = (x, e) => U.smooth(-e, e, x);
  // The window: an arch with a cross in it, somewhere up along the way to the sun.
  function window_(p) { const t = (-3.4 - p[2]) / L[2], x = p[0] + L[0] * t, y = p[1] + L[1] * t, e = 0.035, cx = -2.72, cy = 4.15, w = 1.12; const u = x - cx, v = y - cy, rect = step(w - Math.abs(u), e) * step(v + 1.5, e) * step(1.25 - v, e), arch = step(w - Math.hypot(u, v - 1.25), e) * step(v - 1.25, e); return Math.max(rect, arch) * (1 - step(0.05 - Math.abs(u + 0.62), 0.02)) * (1 - step(0.05 - Math.abs(v + 0.95), 0.02)); }
  const sunAt = (p, n) => { const nl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]; if (nl <= 0) return 0; let s = window_(p); if (s <= 0.002) return 0; const q = [p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02]; for (const v of VASES) s *= walk(q, L, v, true)[1]; return s * nl; };
  function skyAt(p, n, self) { let a = 0.62 + 0.38 * n[1]; for (const v of VASES) { if (v === self) continue; const dx = v[0] - p[0], dz = v[1] - p[2], r = Math.hypot(dx, dz), up = clamp(1 - Math.abs(p[1] - 0.8) / 2.4); a *= 1 - 0.55 * up * clamp((0.95 - r) / 0.75 + 0.25) ** 1.5 * (n[1] > 0.5 || r > 0.3 ? 1 : 0); } if (self) a *= lerp(0.5, 1, U.smooth(0, 0.55, p[1])); else if (n[1] > 0.5) a *= lerp(0.72, 1, U.smooth(0, 1.1, BACK - p[2])); else a *= lerp(0.6, 1, U.smooth(0, 1, p[1])); return a; }

  // For every pixel: which paint, how much sun and how much of the light of the room.
  const N = W * PH, paint = new Uint8Array(N), rough = new Float32Array(N).fill(1), sun = new Float32Array(N), sky = new Float32Array(N), shine = new Float32Array(N);
  const room = art.inParts(function* () {
    const pitch = -0.055, cp = Math.cos(pitch), sp = Math.sin(pitch), foc = 3.7;
    for (let j = 0; j < PH; j++) {
      for (let i = 0; i < W; i++) {
        const k = j * W + i, u = (i + 0.5 - W / 2) / (PH / 2), v = -(j + 0.5 - PH / 2) / (PH / 2), d = unit([u, v * cp + foc * sp, foc * cp - v * sp]);
        let t = d[2] > 0 ? (BACK - EYE[2]) / d[2] : 99, n = [0, 0, -1], id = 3, self = null; if (d[1] < 0 && -EYE[1] / d[1] < t) { t = -EYE[1] / d[1]; n = [0, 1, 0]; id = 2; }
        for (const q of VASES) { const [s] = walk(EYE, d, q, false); if (s && s < t) { t = s; id = q[2]; self = q; } }
        const p = [EYE[0] + d[0] * t, EYE[1] + d[1] * t, EYE[2] + d[2] * t];
        if (self) { const y = clamp(p[1], 0.01, TALL - 0.01), slope = (radius(y + 0.02) - radius(y - 0.02)) / 0.04; n = unit([(p[0] - self[0]) / radius(y), -slope, (p[2] - self[1]) / radius(y)]); }
        else { const s = id === 2 ? [p[0] / 0.9 + 40, p[2] / 0.9 + 40] : [p[0] / 1.1 + 40 + (Math.floor(p[1] / 0.52) % 2) / 2, p[1] / 0.52 + 40], fx = s[0] % 1, fy = s[1] % 1, seam = Math.min(fx, 1 - fx, fy, 1 - fy); rough[k] = (0.86 + 0.24 * U.hash(s[0] | 0, s[1] | 0, id)) * (0.94 + 0.12 * U.fbm(p[0] * 6, (p[2] + p[1]) * 6, id, 3)) * lerp(0.62, 1, U.smooth(0.006, 0.035, seam)) * (id === 3 ? 1 : ((s[0] | 0) + (s[1] | 0)) % 2 ? 1.4 : 0.5); if (id === 3 && p[1] > 2.1) { const z = Math.abs(((p[0] / 0.44 + 40) % 1) - 0.5) * 0.7; id = p[1] > 2.46 || p[1] < 2.14 || p[1] - 2.14 < z ? 4 : 3; } }
        paint[k] = id; sun[k] = sunAt(p, n); sky[k] = skyAt(p, n, self);
        if (self) { const h = unit([L[0] - d[0], L[1] - d[1], L[2] - d[2]]), nh = clamp(n[0] * h[0] + n[1] * h[1] + n[2] * h[2]), nv = clamp(-(n[0] * d[0] + n[1] * d[1] + n[2] * d[2])); shine[k] = (sun[k] > 0.01 ? nh ** 50 * 0.16 : 0) + 0.03 * (1 - nv) ** 4 * sky[k]; }
      }
      if (j % 8 === 7) yield;
    }
    return true;
  });
  // The camera is set for a dark room, and the brightest light bends into white instead of being cut.
  const expose = (v) => { const e = v * 2; return e < 0.6 ? e : 1 - 0.4 * Math.exp((0.6 - e) / 0.4); };
  const gamma = (() => { const t = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) t[i] = Math.round(clamp(U.toGamma(i / 4096)) * 255); return t; })(), byte = (v) => gamma[v >= 1 ? 4096 : v <= 0 ? 0 : (v * 4096) | 0];
  const percent = (v) => { const g = byte(v); return Math.round(U.toOk(g, g, g).L * 100); };

  define('local-value', {
    h: H,
    hint: 'Ask yourself which of the two marked spots is lighter, and then look at the two patches below. Raise the light in the shadow and find the point where they trade places. "Only the paint" shows what a beginner paints, and "Only the light" shows what the eye leaves out.',
    modelNote: 'The sun is traced and multiplied with the paint in linear light. The picture is brightened afterwards, as a camera would in a dark room. The light of the room is a simple estimate: brighter from above, darker where things stand close.',
    fidelity: 'model',
    params: [
      { k: 'room', label: 'Light in the shadow, against the sun', min: 2, max: 60, step: 1, v: 7, unit: '%' },
      { k: 'black', label: 'How much light the black vase returns', min: 3, max: 40, step: 1, v: 8, unit: '%' },
      { k: 'view', label: 'Show', type: 'select', options: VIEWS, v: VIEWS[0] },
    ],
    init: () => ({ t: 0, key: '', out: U.surface(W, PH) }), update(S, dt) { S.t += dt; },
    draw(c, S, P) {
      const ready = room(), amb = P.room / 100, b = P.black / 100, paints = [WHITE, [b * 1.06, b, b * 0.97], FLOOR, WALL, [0.5, 0.16, 0.1]], mode = VIEWS.indexOf(P.view), key = `${P.room}|${P.black}|${mode}|${ready}`;
      const light = (k, q) => sun[k] * SUN[q] + sky[k] * amb * SKY[q];
      if (S.key !== key && ready) {
        S.key = key; const x = S.out.getContext('2d'), im = x.createImageData(W, PH), d = im.data;
        for (let k = 0; k < N; k++) { const a = paints[paint[k]], r = rough[k]; for (let q = 0; q < 3; q++) d[k * 4 + q] = byte(mode === 1 ? a[q] * r : expose(mode === 2 ? light(k, q) * 0.4 : a[q] * r * light(k, q) + shine[k])); d[k * 4 + 3] = 255; }
        x.putImageData(im, 0, 0);
      }
      c.fillStyle = '#3a342f'; c.fillRect(0, 0, W, H); if (ready) c.drawImage(S.out, 0, 0, W, PH);
      // Each spot is the average of a small square, before any shine.
      const facts = SPOTS.map(([x, y], i) => { let l = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) l += light((y + v) * W + x + u, 1) / 49; return { l, a: paints[i][1], out: paints[i][1] * l }; });
      c.fillStyle = D.C.bg; c.fillRect(0, PH, W, H - PH);
      facts.forEach(({ l, a, out }, i) => {
        const X = i ? W / 2 + 6 : 14, g = byte(mode === 1 ? a : expose(mode === 2 ? l * 0.4 : out)), [x, y] = SPOTS[i]; D.circle(c, x, y, 9, null, '#1a1614'); c.lineWidth = 2; D.circle(c, x, y, 8, null, '#fff'); c.lineWidth = 1;
        c.fillStyle = `rgb(${g},${g},${g})`; c.fillRect(X, PH + 8, 70, 40); c.strokeStyle = D.C.line; c.strokeRect(X + 0.5, PH + 8.5, 69, 39);
        D.text(c, i ? D.phone ? 'Black, in the sun' : 'Black vase, in the sun' : D.phone ? 'White, in shadow' : 'White vase, in the shadow', X + 80, PH + 24, D.C.ink, 12.5); D.text(c, `${D.phone ? '' : 'paint '}${Math.round(a * 100)}% × ${D.phone ? '' : 'light '}${Math.round(l * 100)}% = ${(out * 100).toFixed(1)}%`, X + 80, PH + 42, D.C.mute, 11.5);
      });
      const [p, q] = facts.map((f) => percent(expose(f.out))); D.captions = [{ caption: mode === 1 ? 'Only the paint: white is white everywhere, and the vases go flat. This is what the brain reports.' : mode === 2 ? 'Only the light: as if everything were painted the same gray. The sun and the shadow make the forms.' : p < q ? `The white vase is the darker one here: lightness ${p} against ${q}. Cover the rest with your fingers and compare.` : `Now the white vase is lighter: ${p} against ${q}. With this much light in the shadow, the paint decides.` }];
    },
  });
})();
