// Pixel-art kit: sprites built from simple solid shapes, lit by one light and cut down to a short ramp of colors,
// the way a pixel artist plans them. A demo that uses it says "// needs: pixels" in its header.
// A sprite is kept as a material and a step per pixel, so a demo can change its colors, its light or its outline alone.
// needs: artkit
(() => {
  const { U: A } = window.ArtKit, { clamp, rgb } = A;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

  // ---------- shapes: each answers with the direction its surface faces at a pixel, or null outside. y points down ----------
  const ball = (mat, cx, cy, rx, ry = rx, o = {}) => ({ mat, box: [cx - rx, cy - ry, cx + rx, cy + ry], ...o, at(x, y) { const u = (x - cx) / rx, v = (y - cy) / ry, r = u * u + v * v; return r > 1 || (o.cut && !o.cut(x, y)) ? null : unit(u, v, Math.sqrt(1 - r) * (o.flat ?? 1) + 0.001); } });
  const limb = (mat, x0, y0, r0, x1, y1, r1 = r0, o = {}) => ({ mat, box: [Math.min(x0 - r0, x1 - r1), Math.min(y0 - r0, y1 - r1), Math.max(x0 + r0, x1 + r1), Math.max(y0 + r0, y1 + r1)], ...o, at(x, y) {
    const dx = x1 - x0, dy = y1 - y0, t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)), r = r0 + (r1 - r0) * t, u = (x - x0 - dx * t) / r, v = (y - y0 - dy * t) / r, d = u * u + v * v;
    return d > 1 ? null : unit(u, v, Math.sqrt(1 - d) + 0.001); } });
  const inside = (pts, x, y) => { let hit = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit; } return hit; };
  // A flat face. n = where it faces. edge = how many pixels its rim turns away from it.
  const plate = (mat, pts, n = [0, 0, 1], o = {}) => ({ mat, box: [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))], ...o, at(x, y) {
    if (!inside(pts, x, y)) return null;
    if (!o.edge) return unit(...n);
    let near = 1e9, ex = 0, ey = 0;
    for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length], t = clamp(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)), px = x - a - (c - a) * t, py = y - b - (d - b) * t, l = Math.hypot(px, py); if (l < near) { near = l; ex = -px / (l || 1); ey = -py / (l || 1); } }
    const k = clamp(1 - near / o.edge); return unit(n[0] + ex * k * 1.4, n[1] + ey * k * 1.4, n[2]); } });
  // Pixels set by hand: rows of digits (steps of the ramp), a dot leaves the pixel alone.
  const dots = (mat, x0, y0, rows, o = {}) => ({ mat, box: [x0, y0, x0 + Math.max(...rows.map((r) => r.length)), y0 + rows.length], ...o, step(x, y) { const k = rows[Math.floor(y) - y0]?.[Math.floor(x) - x0]; return k === undefined || k === '.' ? null : Number(k); } });

  // Later parts cover earlier ones. level = one step for the whole part, for blades and lines too thin to shade. rim: 'all' parts get a dark line, 'out' only where the sprite ends.
  function sculpt(w, h, parts) {
    const s = { w, h, mat: new Array(w * h).fill(null), n: new Array(w * h), fix: new Int8Array(w * h).fill(-1), part: new Int16Array(w * h).fill(-1), dim: new Float32Array(w * h) };
    parts.flat().forEach((p, k) => {
      const [l, t, r, b] = p.box || [0, 0, w, h], left = Math.max(0, Math.floor(l)), right = Math.min(w, Math.ceil(r) + 1);
      for (let y = Math.max(0, Math.floor(t)); y < Math.min(h, Math.ceil(b) + 1); y++) for (let x = left; x < right; x++) {
        const at = y * w + x;
        if (p.step) { const v = p.step(x + 0.5, y + 0.5); if (v !== null) { s.mat[at] = p.mat; s.fix[at] = v; s.part[at] = k; } continue; }
        const n = p.at(x + 0.5, y + 0.5); if (!n) continue;
        s.mat[at] = p.mat; s.n[at] = n; s.fix[at] = p.level ?? -1; s.part[at] = k; s.dim[at] = typeof p.dim === 'function' ? p.dim(x + 0.5, y + 0.5) : p.dim || 0;
      }
    });
    return s;
  }

  // The step of the ramp for every pixel. light = where the light is. curve above 1 keeps the lightest step small. Every material has `steps` steps.
  function steps(s, { light = [-0.5, -0.7, 0.55], count = 5, dither = 0, rim = 'out', wrap = 0.12, curve = 1 } = {}) {
    const out = new Int8Array(s.w * s.h).fill(-1), L = unit(...light);
    for (let y = 0, at = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, at++) {
      if (!s.mat[at]) continue;
      if (s.fix[at] >= 0) { out[at] = Math.min(count - 1, s.fix[at]); continue; }
      const n = s.n[at], lit = clamp((n[0] * L[0] + n[1] * L[1] + n[2] * L[2] + wrap) / (1 + wrap)) ** curve - s.dim[at];
      out[at] = clamp(Math.floor(lit * count + (dither ? (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47) * dither : 0)), 0, count - 1);
      if (rim) { const open = (k, edge) => edge || !s.mat[k] || (rim === 'all' && s.part[k] < s.part[at] && s.fix[k] < 0); if (open(at - 1, x === 0) || open(at + 1, x === s.w - 1) || open(at - s.w, y === 0) || open(at + s.w, y === s.h - 1)) out[at] = Math.max(0, lit > 0.62 ? 1 : 0); }
    }
    return out;
  }

  // ramps = { material: [[r, g, b], ...] from dark to light }
  function paint(s, levels, ramps, canvas = A.surface(s.w, s.h)) {
    const c = canvas.getContext('2d'), image = c.createImageData(s.w, s.h);
    for (let at = 0; at < levels.length; at++) { if (levels[at] < 0) continue; const ramp = ramps[s.mat[at]], k = ramp[Math.min(ramp.length - 1, levels[at])]; image.data.set(k, at * 4); image.data[at * 4 + 3] = 255; }
    c.putImageData(image, 0, 0); return canvas;
  }
  const blit = (c, image, x, y, w, h = (w * image.height) / image.width) => { c.save(); c.imageSmoothingEnabled = false; c.drawImage(image, x, y, w, h); c.restore(); };
  const hexes = (list) => list.map(A.parseHex);

  // The ramp of the lesson: even steps of lightness, and a hue that turns toward yellow in the light and toward violet in the shade.
  const toward = (hue, target, by) => { const d = ((((target - hue + 180) % 360) + 360) % 360) - 180; return hue + clamp(d, -by, by); };
  function ramp(hue, shift = 14, { count = 5, chroma = 0.13, lo = 0.28, hi = 0.92 } = {}) {
    return Array.from({ length: count }, (_, k) => { const t = k / (count - 1), turn = (t - 0.5) * shift * (count - 1); return rgb(lo + (hi - lo) * t, chroma * (1 - 0.4 * Math.abs(2 * t - 1)), toward(hue, turn >= 0 ? 100 : 280, Math.abs(turn))); });
  }
  window.Demo.Pixels = { ball, limb, plate, dots, inside, sculpt, steps, paint, blit, hexes, ramp, toward, BAYER, A };
})();
