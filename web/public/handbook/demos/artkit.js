// Shared kit for the drawing, color and composition demos (art-*.js) and for the drills on the Art page.
// U holds perceptual color (OKLab), noise and canvas helpers. Kit holds scenes whose options run from bad (0)
// to good (1), so one quality can be damaged by a known amount while everything else stays the same.
// Colors are [L, C, h] in OKLCH until the moment they are painted.
(() => {
  const W = 640;
  const FONT = Demo.U.SANS, DISPLAY = FONT;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // ---------- Color ----------
  // OKLab (Björn Ottosson, 2020). L 0..1, C 0..~0.33, h in degrees.
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
  function labToLinear(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  }
  const inGamut = (rgb) => rgb.every((v) => v >= -0.0005 && v <= 1.0005);
  // sRGB bytes for an OKLCH color; chroma is reduced until the color fits the screen.
  function rgb(L, C, h) {
    L = clamp(L); C = Math.max(0, C);
    const r = (h * Math.PI) / 180, ca = Math.cos(r), sa = Math.sin(r);
    let lin = labToLinear(L, C * ca, C * sa);
    if (!inGamut(lin)) {
      let lo = 0, hi = C;
      for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (inGamut(labToLinear(L, mid * ca, mid * sa))) lo = mid; else hi = mid; }
      lin = labToLinear(L, lo * ca, lo * sa);
    }
    return lin.map((v) => Math.round(clamp(toGamma(clamp(v))) * 255));
  }
  const ok = (L, C = 0, h = 0, a = 1) => { const [r, g, b] = rgb(L, C, h); return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`; };
  function toOk(r, g, b) {
    const R = toLinear(r / 255), G = toLinear(g / 255), B = toLinear(b / 255);
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459945 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return { L, a, b: bb, C: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
  }
  const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const parseHex = (s) => { const n = parseInt(s.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const luminance = (r, g, b) => 0.2126 * toLinear(r / 255) + 0.7152 * toLinear(g / 255) + 0.0722 * toLinear(b / 255);
  const contrast = (a, b) => { const x = luminance(...a), y = luminance(...b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // Mix two [L,C,h] colors along OKLab (straight line, no hue detour).
  function mix(p, q, t) {
    const ra = (p[2] * Math.PI) / 180, rb = (q[2] * Math.PI) / 180;
    const a = lerp(p[1] * Math.cos(ra), q[1] * Math.cos(rb), t), b = lerp(p[1] * Math.sin(ra), q[1] * Math.sin(rb), t);
    return [lerp(p[0], q[0], t), Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
  }
  const css = (c, a = 1) => ok(c[0], c[1], c[2], a);

  // ---------- Random ----------
  const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y = 0, s = 0) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v); };
  const fbm = (x, y = 0, s = 0, n = 4) => { let t = 0, a = 0.5, f = 1, m = 0; for (let i = 0; i < n; i++) { t += a * noise(x * f, y * f, s + i * 17); m += a; a /= 2; f *= 2; } return t / m; };

  // ---------- Canvas helpers ----------
  // Annotation ink for overlays drawn on top of art. Neutral, so it never pollutes a color judgment.
  const INK = { bg: '#2a2a2a', panel: '#383838', line: '#5c5c5c', text: '#f2f2f2', mute: '#b4b4b4', mark: '#ff4f2e', good: '#36c5a8', bad: '#ff7a4d' };
  const surface = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const text = (c, s, x, y, o = {}) => { c.font = `${o.w || 500} ${o.size || 13}px ${o.display ? DISPLAY : FONT}`; c.textAlign = o.align || 'left'; c.textBaseline = o.base || 'alphabetic'; c.fillStyle = o.color || INK.text; c.fillText(s, x, y); return c.measureText(s).width; };
  // A label that stays readable on any picture.
  const tag = (c, s, x, y, o = {}) => { c.font = `600 ${o.size || 13}px ${FONT}`; const w = c.measureText(s).width + 14, h = (o.size || 13) + 9; const X = clamp(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x, 2, (o.max || W) - w - 2); c.fillStyle = o.bg || 'rgba(28,28,28,.88)'; c.beginPath(); c.roundRect(X, y - h / 2, w, h, 4); c.fill(); c.fillStyle = o.color || INK.text; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, X + 7, y + 0.5); };
  const circle = (c, x, y, r, fill, stroke, lw = 1.5) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
  const poly = (c, pts, fill, stroke, lw = 1.5, open) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (!open) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(); } };
  const line = (c, x1, y1, x2, y2, color = INK.text, lw = 1.5, dash) => { c.save(); c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; if (dash) c.setLineDash(dash); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore(); };
  const arrow = (c, x1, y1, x2, y2, color = INK.text, lw = 2) => { const a = Math.atan2(y2 - y1, x2 - x1); line(c, x1, y1, x2, y2, color, lw); poly(c, [[x2, y2], [x2 - 9 * Math.cos(a - 0.42), y2 - 9 * Math.sin(a - 0.42)], [x2 - 9 * Math.cos(a + 0.42), y2 - 9 * Math.sin(a + 0.42)]], color); };
  // Smooth closed or open curve through points.
  function spline(c, pts, { close = true, fill, stroke, lw = 1.5, tension = 0.5 } = {}) {
    const n = pts.length, at = (i) => (close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
    c.beginPath(); c.moveTo(...pts[0]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), k = tension / 3; c.bezierCurveTo(p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k, p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k, p2[0], p2[1]); }
    if (close) c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
  }
  const grad = (c, x1, y1, x2, y2, stops) => { const g = c.createLinearGradient(x1, y1, x2, y2); stops.forEach(([t, col]) => g.addColorStop(clamp(t), col)); return g; };
  const radial = (c, x, y, r, stops, r0 = 0) => { const g = c.createRadialGradient(x, y, r0, x, y, Math.max(r0 + 0.01, r)); stops.forEach(([t, col]) => g.addColorStop(clamp(t), col)); return g; };
  // Draw `n` pictures side by side with a caption under each. fn(ctx, w, h, i) gets a clipped local context.
  function split(c, H, labels, fn, o = {}) {
    const n = labels.length, gap = 8, foot = labels.some(Boolean) ? 28 : 0, w = (W - gap * (n - 1)) / n;
    c.fillStyle = INK.bg; c.fillRect(0, 0, W, H);
    labels.forEach((l, i) => { c.save(); c.translate(i * (w + gap), 0); c.beginPath(); c.rect(0, 0, w, H - foot); c.clip(); fn(c, w, H - foot, i); c.restore(); if (l) text(c, l, i * (w + gap) + w / 2, H - 9, { align: 'center', size: o.size || 14, color: INK.text, w: 600 }); });
  }
  // Pixel filter over a region of a canvas: fn(r,g,b) -> [r,g,b]
  function filter(c, x, y, w, h, fn) { const m = c.getTransform(), X = Math.round(m.e + x * m.a), Y = Math.round(m.f + y * m.d), ww = Math.round(w * m.a), hh = Math.round(h * m.d); if (ww < 1 || hh < 1) return; const im = c.getImageData(X, Y, ww, hh), d = im.data; for (let i = 0; i < d.length; i += 4) { const o = fn(d[i], d[i + 1], d[i + 2]); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; } c.putImageData(im, X, Y); }
  // Perceived lightness as gray: what "check your values" means.
  const greyLut = new Map();
  const grey = (r, g, b) => { const k = (r << 16) | (g << 8) | b; let v = greyLut.get(k); if (v === undefined) { v = rgb(toOk(r, g, b).L, 0, 0)[0]; if (greyLut.size > 60000) greyLut.clear(); greyLut.set(k, v); } return [v, v, v]; };
  const post = (levels) => (r, g, b) => { const v = grey(r, g, b)[0] / 255, q = Math.round(v * (levels - 1)) / (levels - 1); return [q * 255, q * 255, q * 255]; };
  const blur = (c, x, y, w, h, px) => { if (px <= 0) return; const m = c.getTransform(), X = m.e + x * m.a, Y = m.f + y * m.d, ww = w * m.a, hh = h * m.d; const s = surface(ww, hh), sc = s.getContext('2d'); sc.drawImage(c.canvas, X, Y, ww, hh, 0, 0, ww, hh); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(X, Y, ww, hh); c.clip(); c.filter = `blur(${px * m.a}px)`; const p = px * 2 * m.a; c.drawImage(s, X - p, Y - p, ww + 2 * p, hh + 2 * p); c.filter = 'none'; c.restore(); };

  const U = { W, FONT, DISPLAY, INK, clamp, lerp, smooth, ok, rgb, toOk, hex, parseHex, luminance, contrast, mix, css, toLinear, toGamma, rng, hash, noise, fbm, surface, text, tag, circle, poly, line, arrow, spline, grad, radial, split, filter, grey, post, blur };

  const PAL = {
    dusk: { top: [0.4, 0.1, 285], low: [0.83, 0.11, 58], far: [0.68, 0.075, 330], near: [0.19, 0.055, 285], sun: [0.95, 0.09, 85], focal: [0.84, 0.16, 72], roof: [0.25, 0.05, 300] },
    day: { top: [0.7, 0.1, 240], low: [0.93, 0.04, 200], far: [0.8, 0.045, 225], near: [0.37, 0.085, 155], sun: [0.99, 0.03, 100], focal: [0.64, 0.19, 32], roof: [0.42, 0.09, 30] },
    night: { top: [0.17, 0.06, 275], low: [0.43, 0.085, 245], far: [0.37, 0.065, 250], near: [0.12, 0.035, 265], sun: [0.95, 0.03, 220], focal: [0.85, 0.15, 78], roof: [0.17, 0.04, 270] },
    autumn: { top: [0.76, 0.055, 215], low: [0.94, 0.045, 85], far: [0.77, 0.045, 60], near: [0.33, 0.09, 42], sun: [0.98, 0.05, 90], focal: [0.93, 0.03, 90], roof: [0.45, 0.13, 32] },
    moss: { top: [0.62, 0.045, 190], low: [0.9, 0.05, 110], far: [0.72, 0.04, 165], near: [0.24, 0.05, 165], sun: [0.98, 0.06, 105], focal: [0.72, 0.16, 50], roof: [0.3, 0.05, 40] },
  };

  // Color adjustments shared by every scene: saturation multiplier, value range about a pivot, key shift, hue override.
  function tone(o = {}) {
    const { sat = 1, range = 1, key = 0, pivot = 0.55, grey = false, hue = null, noiseHue = 0 } = o;
    let n = 0;
    return (c) => { let [L, C, h] = c; L = clamp(pivot + (L - pivot) * range + key, 0.02, 0.99); C *= grey ? 0 : sat; if (hue != null) h = hue; if (noiseHue) h += (Math.sin(++n * 12.9) * 180) * noiseHue; return [L, C, h]; };
  }

  // ---------- Landscape ----------
  function conifer(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 4; i++) { const t = i / 4, yy = y - s * (0.12 + t * 0.7), w = s * 0.23 * (1 - t * 0.78); c.moveTo(x - w, yy); c.lineTo(x, yy - s * 0.36); c.lineTo(x + w, yy); } c.rect(x - s * 0.025, y - s * 0.14, s * 0.05, s * 0.16); c.fill(); }
  function landscape(c, w, h, o = {}) {
    const { seed = 3, atm = 1, horizon = 0.56, fx = 0.66, focus = 1, vary = 1, sun = true, trees = 1, house = true, person = false, layers = 4, clutter = 0, lean = 1 } = o;
    const P = { ...(PAL[o.pal] || (typeof o.pal === 'object' && o.pal) || PAL.dusk) }, t = o.tone || tone(o), R = rng(seed * 977 + 5);
    const C = (x, a) => css(t(x), a);
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
    c.fillStyle = grad(c, 0, 0, 0, h * (horizon + 0.12), [[0, C(P.top)], [0.55, C(mix(P.top, P.low, 0.55))], [1, C(P.low)]]); c.fillRect(0, 0, w, h);
    const sx = w * (fx > 0.5 ? fx - 0.36 : fx + 0.34), sy = h * (horizon - 0.24), sr = h * 0.075;
    if (sun) { c.fillStyle = radial(c, sx, sy, h * 0.55, [[0, C(P.sun, 0.55)], [0.25, C(P.sun, 0.2)], [1, C(P.sun, 0)]]); c.fillRect(0, 0, w, h); circle(c, sx, sy, sr, C(P.sun)); }
    // cloud bands
    for (let i = 0; i < 4; i++) { const y = h * (0.1 + 0.09 * i) + R() * 8, x = R() * w, L = w * (0.18 + R() * 0.3); c.fillStyle = C(mix(P.low, P.sun, 0.5), 0.28); c.beginPath(); c.ellipse(x, y, L, h * 0.009 * (1 + R()), 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(x + L * 0.4, y + h * 0.014, L * 0.6, h * 0.007, 0, 0, 7); c.fill(); }
    const heights = [];
    for (let i = 0; i < layers; i++) {
      const d = i / (layers - 1), depth = atm >= 0 ? lerp(0.88, d, atm) : lerp(0.88, 1 - d, -atm);
      const col = mix(P.far, P.near, depth ** 0.9);
      const base = h * (horizon + (1 - horizon) * 0.8 * d ** lerp(1, 1.5, vary)), amp = h * lerp(0.085, [0.3, 0.17, 0.1, 0.07][Math.min(3, i)], vary), f = lerp(3, 2.1 + i * 0.75, vary);
      const Y = (x) => base - amp * (fbm((x / w) * f + seed * 3.1 + i * 7.7, i, seed, i < 2 ? 5 : 3) * 1.7 - 0.55);
      heights.push(Y);
      c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 2) c.lineTo(x, Y(x)); c.lineTo(w, h); c.closePath();
      const mist = atm > 0 && i < layers - 1 ? 0.4 * atm : 0;
      c.fillStyle = grad(c, 0, base - amp, 0, base + h * 0.2, [[0, C(col)], [1, C(mix(col, P.far, mist))]]); c.fill();
      if (i === layers - 2) for (let k = 0; k < 26 * trees; k++) { const x = R() * w, s = h * (0.05 + R() * 0.05); conifer(c, x, Y(x) + 2, s, C(mix(P.far, P.near, clamp(depth + 0.1)))); }
    }
    const Yn = heights[layers - 1], hx = w * fx, hy = Yn(hx) + h * 0.015, s = h * 0.13;
    // big framing trees on the side away from the focal point
    if (trees) { const side = fx > 0.5 ? 0 : 1, n = 6; for (let k = 0; k < n; k++) { const u = R(), x = side ? w * (1.02 - u * 0.26) : w * (-0.02 + u * 0.26), sz = h * lerp(0.36, lerp(0.62, 0.16, u), vary) * (0.85 + R() * 0.3) * lean; conifer(c, x, Yn(x) + h * 0.05, sz, C(mix(P.near, [0.05, 0.02, P.near[2]], 0.35))); } }
    if (house) {
      const wall = mix(mix(P.near, P.far, 0.25), P.focal, focus * (P === PAL.night ? 0 : 0.0)), lit = mix(mix(P.near, P.far, 0.3), P.focal, focus);
      if (focus > 0.1) { c.fillStyle = radial(c, hx, hy - s * 0.35, s * 2.4, [[0, C(P.focal, 0.42 * focus)], [1, C(P.focal, 0)]]); c.fillRect(hx - s * 3, hy - s * 3, s * 6, s * 6); }
      const night = P.near[0] < 0.22;
      poly(c, [[hx - s * 0.5, hy], [hx - s * 0.5, hy - s * 0.5], [hx, hy - s * 0.92], [hx + s * 0.5, hy - s * 0.5], [hx + s * 0.5, hy]], C(night ? mix(P.near, P.far, 0.12) : lit));
      poly(c, [[hx - s * 0.64, hy - s * 0.42], [hx, hy - s * 1.0], [hx + s * 0.64, hy - s * 0.42], [hx + s * 0.52, hy - s * 0.42], [hx, hy - s * 0.86], [hx - s * 0.52, hy - s * 0.42]], C(P.roof));
      c.fillStyle = C(P.roof); c.fillRect(hx + s * 0.22, hy - s * 1.02, s * 0.14, s * 0.36);
      c.fillStyle = C(night ? lit : mix(P.near, [0.12, 0.03, 40], 0.5)); c.fillRect(hx - s * 0.32, hy - s * 0.42, s * 0.24, s * 0.22); c.fillRect(hx + s * 0.1, hy - s * 0.4, s * 0.2, s * 0.4);
      void wall;
    }
    if (person) { const px = hx - s * 1.6, py = Yn(px) + h * 0.015, q = s * 0.5; c.fillStyle = C(mix(P.near, P.focal, 0.85 * focus)); c.beginPath(); c.ellipse(px, py - q * 0.42, q * 0.17, q * 0.42, 0, 0, 7); c.fill(); circle(c, px, py - q * 0.95, q * 0.15, C(P.near)); }
    for (let k = 0; k < clutter * 34; k++) { const x = R() * w, y = h * (0.05 + R() * 0.9), z = h * (0.012 + R() * 0.03); c.fillStyle = C([0.35 + R() * 0.6, 0.12 + R() * 0.12, R() * 360]); c.beginPath(); if (R() > 0.5) c.arc(x, y, z, 0, 7); else c.rect(x, y, z * 2, z * 1.6); c.fill(); }
    c.restore();
    return { focal: [hx, hy - s * 0.45], sun: [sx, sy], horizon: h * horizon };
  }

  // ---------- Lit sphere on a table (small CPU ray tracer, linear light) ----------
  const lin = (c) => U.rgb(...c).map((v) => U.toLinear(v / 255));
  const cache = new Map();
  function sphereImage(w, h, o) {
    const { az = -40, el = 42, soft = 0.25, key = 1, amb = 0.28, bounce = 0.35, spec = 0.35, gloss = 40, base = [0.68, 0.15, 35], ground = [0.72, 0.03, 80], keyCol = [1, 0.03, 80], ambCol = [0.86, 0.05, 250], contact = 1, shadowTwist = 0, blackShadow = 0, metal = 0, sss = 0, rim = 0, rimAz = 150, expo = 1, back = null, translucentCol = null, lineTerm = 0 } = o;
    const id = JSON.stringify([w, h, o]); if (cache.has(id)) return cache.get(id);
    const s = surface(w, h), x2 = s.getContext('2d'), im = x2.createImageData(w, h), D = im.data;
    const dir = (a, e) => { const A = (a * Math.PI) / 180, E = (e * Math.PI) / 180; return [Math.sin(A) * Math.cos(E), Math.sin(E), -Math.cos(A) * Math.cos(E)]; };
    const Ld = dir(az, el), Sd = dir(az + shadowTwist, el), Rd = dir(rimAz, 30), al = lin(base), gr = lin(ground), kc = lin(keyCol), ac = lin(ambCol), tc = lin(translucentCol || [0.7, 0.2, 30]);
    const bk = back ? lin(back) : null;
    const cam = [0, 1.95, -6.4], pitch = -0.15, asp = w / h, foc = 2.75, cp = Math.cos(pitch), sp = Math.sin(pitch), ctr = [0, 1, 0];
    const penumbra = 0.03 + soft * 0.75;
    // how much of the key light reaches a point: distance from the light ray to the ball
    const vis = (p, d) => { const q = [ctr[0] - p[0], ctr[1] - p[1], ctr[2] - p[2]], t = q[0] * d[0] + q[1] * d[1] + q[2] * d[2]; if (t < 0) return 1; const m = Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t), pen = penumbra * clamp(t * 0.45, 0.05, 1.6); return smooth(1 - pen, 1 + pen, m); };
    const shadeSky = (y) => { const t = clamp(y * 1.2 + 0.2); return ac.map((v, i) => lerp(gr[i] * 0.5, v, t)); };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let r = 0, g = 0, b = 0; const aa = 2;
      for (let k = 0; k < aa; k++) {
        const u = (((i + (k ? 0.75 : 0.25)) / w) * 2 - 1) * asp, v = 1 - ((j + (k ? 0.25 : 0.75)) / h) * 2;
        let d = [u, v * cp + foc * sp, -v * sp + foc * cp]; const n = Math.hypot(...d); d = d.map((q) => q / n);
        const oc = [cam[0] - ctr[0], cam[1] - ctr[1], cam[2] - ctr[2]], B = oc[0] * d[0] + oc[1] * d[1] + oc[2] * d[2], Q = B * B - (oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - 1);
        let out;
        if (Q > 0) {
          const t = -B - Math.sqrt(Q), p = [cam[0] + d[0] * t, cam[1] + d[1] * t, cam[2] + d[2] * t], N = [p[0] - ctr[0], p[1] - ctr[1], p[2] - ctr[2]];
          let nl = N[0] * Ld[0] + N[1] * Ld[1] + N[2] * Ld[2]; const wrap = soft * 0.35 + sss * 0.5, lit = clamp((nl + wrap) / (1 + wrap)) * (lineTerm ? 1 : 1);
          const up = N[1] * 0.5 + 0.5, down = clamp(-N[1]), aoS = lerp(1, 0.35 + 0.65 * smooth(0, 0.9, p[1]), contact);
          const nv = clamp(-(N[0] * d[0] + N[1] * d[1] + N[2] * d[2])), Rf = [d[0] + 2 * nv * N[0], d[1] + 2 * nv * N[1], d[2] + 2 * nv * N[2]];
          const rl = clamp(Rf[0] * Ld[0] + Rf[1] * Ld[1] + Rf[2] * Ld[2]), hi = spec * (0.35 + gloss / 60) * rl ** gloss * (nl > -0.1 ? 1 : 0), fres = 0.04 + 0.96 * (1 - nv) ** 5, env = shadeSky(Rf[1]);
          const rimL = rim * clamp(N[0] * Rd[0] + N[1] * Rd[1] + N[2] * Rd[2]) * (1 - nv) ** 1.5 * 3;
          out = al.map((a, q) => {
            const dif = a * (key * 1.25 * lit * kc[q] + amb * aoS * (0.35 + 0.65 * up) * ac[q] + bounce * down * gr[q] * (0.35 + 0.65 * clamp(Ld[1])) * aoS * 0.8) * (1 - metal);
            const mir = metal * a * (env[q] * (0.75 + amb) + (hi * 2.2 + smooth(0.9, 1, rl) * 0.6) * kc[q]);
            const glow = sss * tc[q] * smooth(-0.55, 0.15, nl) * (1 - smooth(0.1, 0.7, nl)) * 0.55 * key;
            return dif + mir + (1 - metal) * (hi * kc[q] + spec * fres * env[q] * 0.5 * clamp(gloss / 60)) + glow + rimL * kc[q];
          });
          if (blackShadow) { const k2 = 1 - blackShadow * (1 - smooth(-0.05, 0.25, nl)); out = out.map((z) => z * k2); }
        } else if (d[1] < -0.0001) {
          const t = -cam[1] / d[1], p = [cam[0] + d[0] * t, 0, cam[2] + d[2] * t], dist = Math.hypot(p[0], p[2]), V = vis(p, Sd), occ = contact * clamp(1.15 / (1 + dist * dist * 1.35)), fade = bk ? smooth(7, 16, t) : smooth(9, 26, t);
          const colorBleed = bounce * 0.5 * clamp(1.2 - dist * 0.55) * clamp(Ld[1]) * (1 - V * 0.4);
          out = gr.map((a, q) => { let z = a * (key * 1.25 * Ld[1] * V * kc[q] + amb * (1 - occ * 0.85) * ac[q] + colorBleed * al[q] * 0.35); if (blackShadow) z *= lerp(1, V, blackShadow); return lerp(z, (bk ? bk[q] : ac[q] * (amb * 0.8 + 0.22) * 0.9), fade); });
        } else out = ac.map((a, q) => (bk ? bk[q] : a * (amb * 0.8 + 0.22) * 0.9));
        r += out[0]; g += out[1]; b += out[2];
      }
      const q = (j * w + i) * 4, f = (z) => { z = (z / aa) * expo; z = z > 0.8 ? 0.8 + 0.2 * (1 - Math.exp(-(z - 0.8) / 0.2)) : z; return U.toGamma(clamp(z)) * 255; };
      D[q] = f(r); D[q + 1] = f(g); D[q + 2] = f(b); D[q + 3] = 255;
    }
    x2.putImageData(im, 0, 0); if (cache.size > 40) cache.delete(cache.keys().next().value); cache.set(id, s); return s;
  }
  const sphere = (c, x, y, w, h, o = {}) => { const k = Math.min(1, 300 / w) * (o.q || 1), { q, ...rest } = o; void q; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(sphereImage(Math.round(w * k), Math.round(h * k), rest), x, y, w, h); };

  // ---------- Figure ----------
  // Joints in a box 1 unit tall, feet at y = 0, y up. Drawn as tapered limbs.
  const POSE = {
    stiff: { head: [0, 0.93], neck: [0, 0.84], ls: [-0.12, 0.81], rs: [0.12, 0.81], le: [-0.14, 0.64], re: [0.14, 0.64], lh: [-0.14, 0.48], rh: [0.14, 0.48], ll: [-0.065, 0.52], rl: [0.065, 0.52], lk: [-0.07, 0.27], rk: [0.07, 0.27], lf: [-0.075, 0.02], rf: [0.075, 0.02] },
    contra: { head: [0.03, 0.925], neck: [0.015, 0.84], ls: [-0.105, 0.83], rs: [0.13, 0.785], le: [-0.2, 0.69], re: [0.19, 0.64], lh: [-0.09, 0.56], rh: [0.2, 0.47], ll: [-0.075, 0.5], rl: [0.055, 0.54], lk: [-0.14, 0.29], rk: [0.07, 0.28], lf: [-0.2, 0.03], rf: [0.035, 0.02] },
    run: { head: [0.19, 0.89], neck: [0.13, 0.81], ls: [0.02, 0.8], rs: [0.17, 0.74], le: [-0.13, 0.7], re: [0.3, 0.63], lh: [-0.21, 0.56], rh: [0.42, 0.74], ll: [-0.05, 0.5], rl: [0.05, 0.49], lk: [0.18, 0.42], rk: [-0.06, 0.26], lf: [0.17, 0.19], rf: [-0.3, 0.2] },
    throw: { head: [-0.02, 0.88], neck: [-0.04, 0.8], ls: [-0.15, 0.8], rs: [0.09, 0.74], le: [-0.3, 0.88], re: [0.23, 0.69], lh: [-0.33, 1.04], rh: [0.4, 0.74], ll: [-0.04, 0.48], rl: [0.07, 0.49], lk: [-0.16, 0.28], rk: [0.25, 0.32], lf: [-0.33, 0.06], rf: [0.28, 0.03] },
    hero: { head: [0.01, 0.93], neck: [0, 0.84], ls: [-0.14, 0.815], rs: [0.14, 0.82], le: [-0.28, 0.69], re: [0.27, 0.71], lh: [-0.12, 0.57], rh: [0.12, 0.56], ll: [-0.075, 0.52], rl: [0.075, 0.52], lk: [-0.15, 0.27], rk: [0.14, 0.27], lf: [-0.21, 0.02], rf: [0.19, 0.02] },
    slump: { head: [0.1, 0.79], neck: [0.05, 0.75], ls: [-0.06, 0.72], rs: [0.13, 0.7], le: [-0.06, 0.55], re: [0.17, 0.53], lh: [0.02, 0.39], rh: [0.19, 0.37], ll: [-0.065, 0.47], rl: [0.055, 0.47], lk: [-0.03, 0.25], rk: [0.09, 0.25], lf: [-0.07, 0.02], rf: [0.05, 0.02] },
    hidden: { head: [0, 0.93], neck: [0, 0.84], ls: [-0.12, 0.81], rs: [0.12, 0.81], le: [-0.07, 0.68], re: [0.08, 0.67], lh: [0.03, 0.63], rh: [-0.03, 0.6], ll: [-0.06, 0.52], rl: [0.06, 0.52], lk: [-0.045, 0.27], rk: [0.045, 0.27], lf: [-0.05, 0.02], rf: [0.05, 0.02] },
    reach: { head: [0.11, 0.91], neck: [0.06, 0.83], ls: [-0.05, 0.81], rs: [0.16, 0.8], le: [-0.18, 0.7], re: [0.31, 0.86], lh: [-0.24, 0.55], rh: [0.47, 0.93], ll: [-0.06, 0.51], rl: [0.06, 0.5], lk: [-0.13, 0.28], rk: [0.17, 0.29], lf: [-0.26, 0.05], rf: [0.17, 0.02] },
  };
  const lerpPose = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)]]));
  function limb(c, a, b, r1, r2, fill) { const an = Math.atan2(b[1] - a[1], b[0] - a[0]); c.beginPath(); c.arc(a[0], a[1], r1, an + Math.PI / 2, an - Math.PI / 2); c.arc(b[0], b[1], r2, an - Math.PI / 2, an + Math.PI / 2); c.closePath(); c.fillStyle = fill; c.fill(); }
  // o: fill (one color => silhouette) or {skin, top, legs, hair}; prop: 'spear' | 'ball'; flip
  function figure(c, x, y, s, pose = 'contra', o = {}) {
    const p = typeof pose === 'string' ? POSE[pose] : pose, f = o.flip ? -1 : 1, T = (k) => [x + p[k][0] * s * f, y - p[k][1] * s], one = o.fill;
    const col = one ? { skin: one, top: one, legs: one, hair: one, shoe: one } : { skin: '#d9a47c', top: '#5b7f95', legs: '#3a4150', hair: '#3b2a26', shoe: '#23262e', ...o.cols };
    const m = o.mass || 1, hipM = [(T('ll')[0] + T('rl')[0]) / 2, (T('ll')[1] + T('rl')[1]) / 2];
    const leg = (a, b, d) => { limb(c, T(a), T(b), 0.062 * s * m, 0.042 * s * m, col.legs); limb(c, T(b), T(d), 0.043 * s * m, 0.024 * s * m, col.legs); const F = T(d); c.fillStyle = col.shoe; c.beginPath(); c.ellipse(F[0] + 0.022 * s * f, F[1] + 0.003 * s, 0.05 * s, 0.022 * s, 0, 0, 7); c.fill(); };
    const arm = (a, b, d) => { limb(c, T(a), T(b), 0.041 * s * m, 0.029 * s * m, col.top); limb(c, T(b), T(d), 0.029 * s * m, 0.019 * s * m, col.skin); circle(c, ...T(d), 0.025 * s * m, col.skin); };
    leg('rl', 'rk', 'rf'); arm('rs', 're', 'rh');
    leg('ll', 'lk', 'lf');
    limb(c, T('neck'), [lerp(T('neck')[0], T('head')[0], 0.8), lerp(T('neck')[1], T('head')[1], 0.8)], 0.03 * s * m, 0.026 * s * m, col.skin);
    spline(c, [T('ls'), [T('neck')[0], T('neck')[1] + 0.012 * s], T('rs'), [T('rs')[0] * 0.55 + T('rl')[0] * 0.45 - 0.014 * s, T('rs')[1] * 0.45 + T('rl')[1] * 0.55], [T('rl')[0] + 0.04 * s * m, T('rl')[1]], [hipM[0], hipM[1] + 0.05 * s], [T('ll')[0] - 0.04 * s * m, T('ll')[1]], [T('ls')[0] * 0.55 + T('ll')[0] * 0.45 + 0.014 * s, T('ls')[1] * 0.45 + T('ll')[1] * 0.55]], { fill: col.top, tension: 0.42 });
    circle(c, ...T('ls'), 0.042 * s * m, col.top); circle(c, ...T('rs'), 0.042 * s * m, col.top);
    const H = T('head'); c.fillStyle = col.skin; c.beginPath(); c.ellipse(H[0], H[1], 0.05 * s, 0.066 * s, 0, 0, 7); c.fill();
    if (!one) { c.fillStyle = col.hair; c.beginPath(); c.ellipse(H[0] - 0.006 * s * f, H[1] - 0.022 * s, 0.054 * s, 0.048 * s, 0, Math.PI * 0.95, Math.PI * 2.05); c.fill(); }
    if (o.prop === 'spear') { const h1 = T('lh'), a = 0.28; U.line(c, h1[0] - Math.cos(a) * 0.35 * s * f, h1[1] + Math.sin(a) * 0.35 * s, h1[0] + Math.cos(a) * 0.62 * s * f, h1[1] - Math.sin(a) * 0.62 * s, one || '#c9c3b4', 0.017 * s); }
    if (o.prop === 'ball') circle(c, T('lh')[0], T('lh')[1] - 0.045 * s, 0.05 * s, o.propCol || one || '#d8693f');
    arm('ls', 'le', 'lh');
    return T;
  }

  // ---------- Creature built from one shape family ----------
  // kind: 0 round .. 1 square .. 2 pointed
  function blobPts(cx, cy, rx, ry, kind, n = 60, rot = 0) {
    const R = (a) => { const cr = 1, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) * 0.86, k = (Math.PI * 2) / 3, b = ((((a + Math.PI / 2) % k) + k) % k) - k / 2, tri = (0.62 / Math.cos(b)); return kind <= 1 ? lerp(cr, sq, kind) : lerp(sq, tri * 1.12, kind - 1); };
    return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = R(a); return [cx + Math.cos(a + rot) * r * rx, cy + Math.sin(a + rot) * r * ry]; });
  }
  function creature(c, x, y, s, kind, o = {}) {
    const col = o.fill || css([0.66, 0.13, 200]), dark = o.fill || css([0.4, 0.09, 215]), ten = kind < 0.5 ? 0.5 : 0.12;
    const body = blobPts(x, y - s * 0.36, s * 0.34, s * 0.34, kind);
    if (kind > 1.2) for (const d of [-1, 1]) poly(c, [[x + d * s * 0.1, y - s * 0.72], [x + d * s * 0.3, y - s * (0.86 + 0.14 * (kind - 1))], [x + d * s * 0.2, y - s * 0.52]], dark);
    else if (kind > 0.5) for (const d of [-1, 1]) { c.fillStyle = dark; c.fillRect(x + d * s * 0.2 - s * 0.07, y - s * 0.76, s * 0.14, s * 0.16); }
    else for (const d of [-1, 1]) circle(c, x + d * s * 0.2, y - s * 0.68, s * 0.105, dark);
    for (const d of [-1, 1]) { if (kind < 0.7) { c.fillStyle = dark; c.beginPath(); c.ellipse(x + d * s * 0.15, y - s * 0.02, s * 0.11, s * 0.055, 0, 0, 7); c.fill(); } else if (kind < 1.4) { c.fillStyle = dark; c.fillRect(x + d * s * 0.17 - s * 0.09, y - s * 0.12, s * 0.18, s * 0.14); } else poly(c, [[x + d * s * 0.05, y - s * 0.14], [x + d * s * 0.3, y - s * 0.14], [x + d * s * 0.2, y + s * 0.04]], dark); }
    spline(c, body, { fill: col, tension: ten });
    if (!o.fill) { const ey = y - s * 0.42, sl = clamp(kind - 1) * 0.06 * s; for (const d of [-1, 1]) { circle(c, x + d * s * 0.11, ey, s * 0.055, '#fff'); circle(c, x + d * s * 0.105, ey + s * 0.008, s * 0.03, '#1d2226'); if (sl > 0.5) poly(c, [[x + d * s * 0.02, ey - s * 0.02], [x + d * s * 0.19, ey - s * 0.02 - sl * 1.4], [x + d * s * 0.19, ey - s * 0.1], [x + d * s * 0.02, ey - s * 0.07]], col); } }
  }

  // ---------- Face ----------
  // o: brow (-1 angry .. 1 worried), browY, lid 0..1, mouth -1..1, open 0..1, eyeY 0.5, spread 1, look
  function face(c, x, y, s, o = {}) {
    const { brow = 0, browY = 0, lid = 1, mouth = 0, open = 0, eyeY = 0.5, spread = 1, skin = '#e2ae88', guides = false, noseY = 0.72, mouthY = 0.83, hair = '#43302b', wide = 0, sneer = 0 } = o;
    const H = s, w = s * 0.7, top = y - H / 2, Y = (t) => top + H * t, shade = css(mix([0.77, 0.07, 55], [0.5, 0.08, 35], 0.35));
    c.fillStyle = shade; c.fillRect(x - w * 0.2, Y(0.86), w * 0.4, H * 0.26);
    for (const d of [-1, 1]) { c.fillStyle = skin; c.beginPath(); c.ellipse(x + d * w * 0.5, Y(eyeY + 0.09), w * 0.07, H * 0.085, 0, 0, 7); c.fill(); }
    spline(c, [[x, top + H * 0.02], [x + w * 0.4, Y(0.14)], [x + w * 0.5, Y(0.42)], [x + w * 0.43, Y(0.7)], [x + w * 0.21, Y(0.95)], [x, Y(1)], [x - w * 0.21, Y(0.95)], [x - w * 0.43, Y(0.7)], [x - w * 0.5, Y(0.42)], [x - w * 0.4, Y(0.14)]], { fill: skin });
    spline(c, [[x - w * 0.52, Y(0.44)], [x - w * 0.55, Y(0.18)], [x - w * 0.28, Y(-0.04)], [x + w * 0.2, Y(-0.05)], [x + w * 0.54, Y(0.17)], [x + w * 0.52, Y(0.44)], [x + w * 0.44, Y(0.24)], [x + w * 0.1, Y(0.19)], [x - w * 0.3, Y(0.17)], [x - w * 0.45, Y(0.27)]], { fill: hair });
    const ew = w * 0.115, dx = w * 0.225 * spread, eh = H * 0.036 * (0.12 + lid * 0.95 + wide * 0.5);
    for (const d of [-1, 1]) {
      const ex = x + d * dx, ey = Y(eyeY);
      c.save(); c.beginPath(); c.ellipse(ex, ey, ew, eh, 0, 0, 7); c.fillStyle = '#fbf7f2'; c.fill(); c.clip(); circle(c, ex, ey, H * 0.032, '#4a5d50'); circle(c, ex, ey, H * 0.015, '#1b1b1b'); circle(c, ex - 1.5, ey - 1.5, H * 0.007, '#fff'); c.restore();
      c.strokeStyle = '#3a2620'; c.lineWidth = s * 0.012; c.beginPath(); c.ellipse(ex, ey, ew, eh, 0, Math.PI, 0); c.stroke();
      const by = Y(eyeY - 0.085 - browY * 0.04), inn = [ex - d * ew * 1.05, by - brow * H * 0.032], out = [ex + d * ew * 1.15, by + brow * H * 0.022];
      c.strokeStyle = hair; c.lineWidth = s * 0.024; c.lineCap = 'round'; c.beginPath(); c.moveTo(...inn); c.quadraticCurveTo(ex + d * ew * 0.2, by - H * 0.018 - Math.abs(brow) * 2, ...out); c.stroke();
    }
    c.strokeStyle = '#a86f50'; c.lineWidth = s * 0.012; c.beginPath(); c.moveTo(x - w * 0.07, Y(noseY)); c.quadraticCurveTo(x, Y(noseY + 0.025), x + w * 0.07, Y(noseY)); c.stroke();
    const mw = w * 0.17 * (1 + mouth * 0.25), my = Y(mouthY), k = mouth * H * 0.05;
    if (open > 0.05) { c.fillStyle = '#6b2a2a'; const oh = open * H * 0.055, cy = my + oh * 0.3; c.beginPath(); c.moveTo(x - mw, cy - k); c.bezierCurveTo(x - mw * 0.5, cy - oh - k * 0.1, x + mw * 0.5, cy - oh - k * 0.1, x + mw, cy - k); c.bezierCurveTo(x + mw * 0.6, cy + oh + k * 0.7, x - mw * 0.6, cy + oh + k * 0.7, x - mw, cy - k); c.fill(); }
    else { c.strokeStyle = '#8c4a3c'; c.lineWidth = s * 0.018; c.beginPath(); c.moveTo(x - mw, my - k * 0.6 - sneer * 5); c.quadraticCurveTo(x, my + k, x + mw, my - k * 0.6); c.stroke(); }
    if (guides) { for (const [t, n] of [[0, 'top of skull'], [0.5, 'eyes: halfway'], [noseY, 'nose'], [mouthY, 'mouth'], [1, 'chin']]) { U.line(c, x - w * 0.8, Y(t), x + w * 0.8, Y(t), '#ff4f2e', 1.2, [4, 4]); U.text(c, n, x + w * 0.84, Y(t) + 4, { color: '#ffffff', size: 12 }); } }
  }

  // ---------- Interface card ----------
  // Each option runs 0 (broken) .. 1 (good)
  function card(c, w, h, o = {}) {
    const g = { spacing: 1, align: 1, hierarchy: 1, contrast: 1, leading: 1, accent: 1, shadow: 1, padding: 1, radius: 1, font: 1, ...o };
    const bg = o.bg || css([0.93, 0.008, 80]), k = Math.min(w / 300, h / 330), W = 252 * k, H = 292 * k, x = (w - W) / 2, y = (h - H) / 2, j = (n) => (1 - g.align) * [0, 9, -6, 13, 5, -8][n] * k;
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.save();
    if (g.shadow >= 0.5) { for (const [dy, bl, a] of [[1, 2, 0.12], [6, 14, 0.1], [16, 32, 0.08]]) { c.shadowColor = `rgba(70,50,30,${a})`; c.shadowBlur = bl * k * 2; c.shadowOffsetY = dy * k * 2; c.fillStyle = '#fffdfa'; c.beginPath(); c.roundRect(x, y, W, H, 14 * k); c.fill(); } } else { c.shadowColor = `rgba(0,0,0,${0.85 - g.shadow})`; c.shadowBlur = 9 * k; c.shadowOffsetX = 6 * k; c.shadowOffsetY = 6 * k; c.fillStyle = '#fffdfa'; c.beginPath(); c.roundRect(x, y, W, H, 14 * k); c.fill(); }
    c.restore();
    const pad = lerp(5, 16, g.padding) * k, img = 118 * k, ir = lerp(22, 14, g.radius) * k;
    c.save(); c.beginPath(); c.roundRect(x, y, W, img, [ir, ir, 0, 0]); c.clip(); c.translate(x, y); landscape(c, W, img, { pal: 'autumn', seed: 11, fx: 0.7, trees: 1 }); c.restore();
    const ink = css(mix([0.7, 0.01, 60], [0.25, 0.015, 60], g.contrast)), mut = css(mix([0.8, 0.01, 60], [0.5, 0.015, 60], g.contrast));
    const fs = (big, eq) => lerp(eq, big, g.hierarchy) * k, sp = (good, bad) => lerp(bad, good, g.spacing) * k;
    let Y = y + img + sp(26, 17);
    const F = (s, wt, i) => `${wt} ${s}px ${g.font < 0.5 ? ['Georgia, serif', '"Comic Sans MS", cursive', '"Courier New", monospace', 'Impact, sans-serif'][i % 4] : i === 0 ? U.DISPLAY : U.FONT}`;
    const put = (s, size, wt, col, dx, i) => { c.font = F(size, wt, i); c.fillStyle = col; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x + pad + dx, Y); };
    put('Cabin above the lake', fs(18.5, 13), g.hierarchy > 0.5 ? 700 : 500, ink, j(0), 0); Y += sp(18, 24);
    put('Two nights, sleeps four', fs(12.5, 13), 500, g.hierarchy > 0.5 ? mut : ink, j(1), 1); Y += sp(24, 15);
    for (const [i, s] of ['Wood stove, a rowing boat and', 'no neighbors for a kilometer.'].entries()) { put(s, 13 * k, 400, ink, j(2 + i), 2); Y += lerp(12.5, 19, g.leading) * k; }
    Y = y + H - lerp(14, 28, g.padding) * k;
    put('€ 140', fs(18, 13), g.hierarchy > 0.5 ? 700 : 500, ink, j(4), 3);
    const bw = 88 * k, bh = 34 * k, bx = x + W - pad - bw + j(5), by = Y - bh * 0.68, red = css([0.55, 0.15, 38]);
    c.fillStyle = red; c.beginPath(); c.roundRect(bx, by, bw, bh, lerp(0, 8, g.radius) * k); c.fill();
    c.fillStyle = '#fff'; c.font = F(13.5 * k, 650, 1); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Book', bx + bw / 2, by + bh / 2 + 1);
    if (g.accent < 0.9) { const n = Math.round((1 - g.accent) * 4); const cs = [[0.8, 0.18, 95], [0.62, 0.2, 145], [0.55, 0.2, 265], [0.62, 0.24, 350]]; for (let i = 0; i < n; i++) { const tx = x + pad + i * 46 * k, ty = y + 10 * k; c.fillStyle = css(cs[i]); c.beginPath(); c.roundRect(tx, ty, 40 * k, 17 * k, 3 * k); c.fill(); c.fillStyle = '#fff'; c.font = F(10 * k, 700, 1); c.textAlign = 'center'; c.fillText(['NEW', 'HOT', 'SALE', 'TOP'][i], tx + 20 * k, ty + 9 * k); } }
  }

  // ---------- Type poster ----------
  function poster(c, w, h, o = {}) {
    const g = { hierarchy: 1, align: 1, margin: 1, leading: 1, tracking: 1, contrast: 1, fonts: 1, group: 1, ...o };
    const bgc = o.bgc || [0.88, 0.1, 88], inkc = o.inkc || [0.24, 0.06, 285], hot = o.hot || [0.6, 0.2, 30], C = css, ink = C(mix(mix(bgc, inkc, 0.28), inkc, g.contrast));
    c.fillStyle = C(bgc); c.fillRect(0, 0, w, h);
    const R = w * 0.36; circle(c, w * 0.68, h * 0.3, R, C(hot)); c.save(); c.beginPath(); c.arc(w * 0.68, h * 0.3, R, 0, 7); c.clip(); for (let i = 0; i < 9; i++) { c.fillStyle = C(bgc); c.fillRect(0, h * 0.3 + i * R * 0.13, w, R * 0.018 * (i + 1)); } c.restore();
    const m = lerp(0.02, 0.085, g.margin) * w, big = lerp(0.085, 0.205, g.hierarchy) * w, small = lerp(0.06, 0.049, g.hierarchy) * w, al = g.align > 0.5, off = (i) => (al ? m : [m, w * 0.24, w * 0.12, w * 0.06, w * 0.2, w * 0.05][i % 6] * (1 - g.align) + m * g.align);
    const put = (s, x, y, size, wt, disp, fam) => { c.font = `${wt} ${size}px ${fam && g.fonts < 0.5 ? fam : disp ? U.DISPLAY : U.FONT}`; c.fillStyle = ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; if ('letterSpacing' in c) c.letterSpacing = `${disp ? lerp(size * 0.12, -size * 0.03, g.tracking) : 0}px`; c.fillText(s, x, y); if ('letterSpacing' in c) c.letterSpacing = '0px'; };
    const lead = lerp(1.35, 0.88, g.leading) * big; let y = h - Math.max(m, w * 0.03) - small * (g.group > 0.5 ? 3.1 : 3.8) - lead * 2;
    ['Night', 'Tide'].forEach((s, i) => { put(s, off(i), y, big, 800, true, i ? 'Impact, sans-serif' : 'Georgia, serif'); y += lead; });
    y += lerp(0, h * 0.0, g.group) + (g.group > 0.5 ? small * 0.1 : -small * 0.1);
    const lines = ['Six bands on the old pier', 'Saturday 14 June, 21:00', 'Free entry until midnight'];
    lines.forEach((s, i) => { put(s, off(i + 2), y, small, i === 1 && g.hierarchy > 0.5 ? 700 : 500, false, ['"Comic Sans MS", cursive', '"Courier New", monospace', 'Georgia, serif'][i]); y += small * (g.group > 0.5 ? 1.45 : [2.3, 1.05, 1.5][i]); });
  }

  // ---------- Abstract composition ----------
  function abstract(c, w, h, o = {}) {
    const { seed = 1, vary = 1, balance = 1, breathe = 1, tangent = 0, cols = [[0.93, 0.03, 85], [0.3, 0.07, 265], [0.62, 0.2, 32], [0.8, 0.13, 80], [0.6, 0.08, 200]] } = o, R = rng(seed * 131 + 7), M = Math.min(w, h), t = o.tone || ((q) => q);
    c.fillStyle = css(t(cols[0])); c.fillRect(0, 0, w, h);
    const flip = R() > 0.5 ? 1 : -1, X = (u) => w / 2 + flip * u * w, bal = 1 - balance;
    const r1 = lerp(0.17, 0.3, vary) * M, r2 = lerp(0.17, 0.13, vary) * M, r3 = lerp(0.17, 0.045, vary) * M;
    const p1 = [X(lerp(-0.28, -0.14, balance)), h * lerp(0.7, 0.45, balance)], p2 = [X(lerp(-0.34, 0.27, balance)), h * lerp(0.24, 0.68, balance)], p3 = [X(lerp(-0.12, 0.33, balance)), h * lerp(0.86, 0.22, balance)];
    if (tangent) { const a = -0.5; p2[0] = p1[0] + flip * Math.cos(a) * (r1 + r2) * lerp(0.8, 1, tangent); p2[1] = p1[1] - Math.sin(a) * (r1 + r2) * lerp(0.8, 1, tangent); p3[1] = lerp(p3[1], r3, tangent); }
    c.save(); c.translate(...p1); c.rotate(flip * (0.2 + bal * 0.2)); c.fillStyle = css(t(cols[1])); c.fillRect(-r1 * 1.05, -r1 * 0.8, r1 * 2.1, r1 * 1.6); c.restore();
    circle(c, p2[0], p2[1], r2 * 1.15, css(t(cols[2]))); poly(c, [[p3[0], p3[1] - r3 * 1.4], [p3[0] + r3 * 1.3, p3[1] + r3], [p3[0] - r3 * 1.3, p3[1] + r3]], css(t(cols[3])));
    U.line(c, X(-0.44), h * lerp(0.9, 0.84, breathe), X(0.44), h * lerp(0.62, 0.9, balance), css(t(cols[4])), M * lerp(0.05, 0.018, vary));
    if (breathe < 0.8) for (let i = 0; i < (1 - breathe) * 24; i++) { const a = R() * w, b = R() * h, s = M * (0.03 + R() * 0.07); c.fillStyle = css(t(cols[1 + Math.floor(R() * 4)])); if (R() > 0.5) circle(c, a, b, s, c.fillStyle); else c.fillRect(a, b, s * 2, s); }
    return [p1, p2, p3, r1, r2, r3];
  }

  // ---------- Room interior: broad test bed for color schemes ----------
  // cols: [wall, floor, sofa, accent, dark]
  function room(c, w, h, cols, o = {}) {
    const [wall, floor, sofa, acc, dark] = cols, q = (x, d) => css([clamp(x[0] + d), x[1], x[2]]);
    const fl = h * 0.7; c.fillStyle = css(wall); c.fillRect(0, 0, w, fl); c.fillStyle = css(floor); c.fillRect(0, fl, w, h - fl); c.fillStyle = q(wall, 0.05); c.fillRect(0, fl - h * 0.03, w, h * 0.03);
    // window light on the wall
    if (o.light !== false) poly(c, [[w * 0.05, h * 0.06], [w * 0.25, h * 0.12], [w * 0.25, h * 0.52], [w * 0.05, h * 0.46]], q(wall, 0.055));
    c.fillStyle = css(dark); c.fillRect(w * 0.42, h * 0.1, w * 0.25, h * 0.27); c.fillStyle = q(wall, 0.08); c.fillRect(w * 0.435, h * 0.125, w * 0.22, h * 0.22);
    c.save(); c.beginPath(); c.rect(w * 0.435, h * 0.125, w * 0.22, h * 0.22); c.clip(); circle(c, w * 0.57, h * 0.21, h * 0.055, css(acc)); spline(c, [[w * 0.42, h * 0.36], [w * 0.48, h * 0.26], [w * 0.56, h * 0.3], [w * 0.67, h * 0.24], [w * 0.7, h * 0.4]], { fill: css(sofa) }); c.restore();
    c.fillStyle = q(floor, -0.07); c.beginPath(); c.ellipse(w * 0.53, h * 0.89, w * 0.4, h * 0.055, 0, 0, 7); c.fill();
    // lamp
    c.fillStyle = css(dark); c.fillRect(w * 0.875, h * 0.34, w * 0.01, h * 0.5); c.beginPath(); c.ellipse(w * 0.88, h * 0.845, w * 0.045, h * 0.014, 0, 0, 7); c.fill(); poly(c, [[w * 0.84, h * 0.2], [w * 0.92, h * 0.2], [w * 0.95, h * 0.36], [w * 0.81, h * 0.36]], css(acc));
    // sofa
    const sx = w * 0.22, sw = w * 0.56, sy = h * 0.47; c.fillStyle = q(sofa, -0.05); c.beginPath(); c.roundRect(sx, sy, sw, h * 0.26, h * 0.04); c.fill();
    c.fillStyle = css(sofa); c.beginPath(); c.roundRect(sx - w * 0.035, sy + h * 0.1, w * 0.09, h * 0.26, h * 0.035); c.roundRect(sx + sw - w * 0.055, sy + h * 0.1, w * 0.09, h * 0.26, h * 0.035); c.fill();
    c.fillStyle = q(sofa, 0.05); c.beginPath(); c.roundRect(sx + w * 0.055, sy + h * 0.19, sw / 2 - w * 0.058, h * 0.1, h * 0.022); c.roundRect(sx + sw / 2 + w * 0.003, sy + h * 0.19, sw / 2 - w * 0.058, h * 0.1, h * 0.022); c.fill();
    c.fillStyle = q(sofa, -0.03); c.fillRect(sx + w * 0.05, sy + h * 0.28, sw - w * 0.1, h * 0.075); c.fillStyle = css(dark); for (const u of [0.02, 0.94]) c.fillRect(sx + sw * u, sy + h * 0.355, w * 0.014, h * 0.045);
    c.save(); c.translate(sx + w * 0.115, sy + h * 0.13); c.rotate(-0.16); c.fillStyle = css(acc); c.beginPath(); c.roundRect(-w * 0.045, -h * 0.065, w * 0.095, h * 0.13, 5); c.fill(); c.restore();
    c.save(); c.translate(sx + sw - w * 0.12, sy + h * 0.14); c.rotate(0.14); c.fillStyle = css(dark); c.beginPath(); c.roundRect(-w * 0.045, -h * 0.06, w * 0.09, h * 0.12, 5); c.fill(); c.restore();
    // plant
    const px = w * 0.105, py = h * 0.84; poly(c, [[px - w * 0.03, py - h * 0.11], [px + w * 0.03, py - h * 0.11], [px + w * 0.022, py], [px - w * 0.022, py]], css(acc)); for (let i = -3; i <= 3; i++) { c.save(); c.translate(px, py - h * 0.1); c.rotate(i * 0.3); c.fillStyle = q(dark, 0.1 + 0.02 * Math.abs(i)); c.beginPath(); c.ellipse(0, -h * 0.13, w * 0.013, h * 0.13, 0, 0, 7); c.fill(); c.restore(); }
  }

  // ---------- Pixel orb: how clusters of flat color describe light ----------
  // Move hue `h` toward `to` by at most `by` degrees, the short way round.
  const turn = (h, to, by) => { const d = ((to - h + 540) % 360) - 180; return (h + Math.sign(d) * Math.min(Math.abs(d), Math.abs(by)) * Math.sign(by || 1) + 360) % 360; };
  const ramp = (h0, n, o = {}) => { const { shift = 45, C = 0.13, lo = 0.24, hi = 0.93, toward = 1 } = o; return Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [lerp(lo, hi, t), C * (0.72 + 0.6 * Math.sin(Math.PI * clamp(t * 0.95 + 0.05))) * (t > 0.85 ? 0.62 : 1), turn(h0, t < 0.5 ? 278 : 92, toward * shift * Math.abs(t - 0.5) * 2)]; }); };
  function orb(c, x, y, size, n, rampCols, mode = 'light', o = {}) {
    const p = size / n, k = rampCols.length, col = rampCols.map((q) => css(q)), lx = o.lx ?? -0.45, ly = o.ly ?? -0.6; c.imageSmoothingEnabled = false;
    const bayer = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n) * 2 - 1, v = ((j + 0.5) / n) * 2 - 1, r2 = u * u + v * v; if (r2 > 1) continue;
      const z = Math.sqrt(1 - r2), l = Math.hypot(lx, ly, 0.66); let s = mode === 'pillow' ? z * 0.98 : clamp((u * lx + v * ly + z * 0.66) / l * 0.93 + 0.05);
      if (mode === 'light' || mode === 'dither') s = Math.max(s, 0.16 * smooth(0.5, 1, v) + 0.05);
      let q = s * k; if (mode === 'dither') q += (bayer[j % 4][i % 4] / 16 - 0.5) * 0.9; let id = clamp(Math.floor(q), 0, k - 1); if (r2 > (1 - 2.3 / n) ** 2 && o.outline !== false) id = s > 0.55 && mode !== 'pillow' ? Math.max(1, id - 2) : 0;
      c.fillStyle = col[id]; c.fillRect(Math.round(x + i * p), Math.round(y + j * p), Math.ceil(p), Math.ceil(p));
    }
  }

  // ---------- Perspective ----------
  // Pinhole projection. cam: {yaw, pitch, dist, f, cx, cy, y}
  function project(p, cam) {
    const cy = Math.cos(cam.yaw || 0), sy = Math.sin(cam.yaw || 0), cp = Math.cos(cam.pitch || 0), sp = Math.sin(cam.pitch || 0);
    let x = p[0] * cy - p[2] * sy, z = p[0] * sy + p[2] * cy, y = p[1] - (cam.y || 0); [y, z] = [y * cp + z * sp, z * cp - y * sp]; z += cam.dist || 6; if (z < 0.05) return null; return [cam.cx + (x * cam.f) / z, cam.cy - (y * cam.f) / z, z];
  }
  const FACES = [[0, 1, 2, 3, [0, 0, -1]], [5, 4, 7, 6, [0, 0, 1]], [4, 0, 3, 7, [-1, 0, 0]], [1, 5, 6, 2, [1, 0, 0]], [3, 2, 6, 7, [0, 1, 0]], [4, 5, 1, 0, [0, -1, 0]]];
  function box(c, cam, [x, y, z], [sx, sy, sz], shade, o = {}) {
    const v = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([a, b, d]) => project([x + (a * sx) / 2, y + (b * sy) / 2, z + (d * sz) / 2], cam)); if (v.some((q) => !q)) return null;
    for (const f of FACES) { const q = f.slice(0, 4).map((i) => v[i]), area = q.reduce((s, p, i) => { const n = q[(i + 1) % 4]; return s + p[0] * n[1] - n[0] * p[1]; }, 0); if (area >= 0) { if (o.wire) poly(c, q, null, o.wire, 1); continue; } poly(c, q, shade ? shade(f[4]) : null, o.stroke, o.lw || 1.5); }
    return v;
  }

  // ---------- Color schemes ----------
  // Offsets from a base hue, as taught on every color wheel.
  const SCHEMES = { mono: [0], analogous: [0, -30, 30], complementary: [0, 180], split: [0, 150, 210], triadic: [0, 120, 240], tetradic: [0, 60, 180, 240] };
  const Kit = { PAL, tone, landscape, conifer, sphere, sphereImage, figure, POSE, lerpPose, limb, creature, blobPts, face, card, poster, abstract, room, ramp, turn, orb, project, box, SCHEMES };

  // Viénot et al. style dichromat simulation in linear RGB.
  const CVD = { none: null, deut: [[0.367, 0.861, -0.228], [0.28, 0.673, 0.047], [-0.012, 0.043, 0.969]], prot: [[0.152, 1.053, -0.205], [0.115, 0.786, 0.099], [-0.004, -0.048, 1.052]], trit: [[1.256, -0.077, -0.179], [-0.078, 0.931, 0.148], [0.005, 0.691, 0.304]] };
  const sim = (m) => { const memo = new Map(); return (r, g, b) => { const k = (r << 16) | (g << 8) | b; if (memo.has(k)) return memo.get(k); const q = [r, g, b].map((v) => U.toLinear(v / 255)), o = m.map((row) => U.toGamma(clamp(row[0] * q[0] + row[1] * q[1] + row[2] * q[2])) * 255); memo.set(k, o); return o; }; };

  // Easing curves, t and result in 0..1.
  const EASE = { lin: (t) => t, in: (t) => t * t * t, out: (t) => 1 - (1 - t) ** 3, io: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), bnc: (t) => { const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375; }, back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, sin: (t) => (1 - Math.cos(Math.PI * t)) / 2 };
  Object.assign(Kit, { EASE, CVD, simulateCVD: sim });

  // ---------- Definition ----------
  const range = (k, label, v, min = 0, max = 1, step = 0.01, unit = '') => ({ k, label, min, max, step, v, unit });
  const toggle = (k, label, v = false) => ({ k, label, type: 'bool', v });
  // options = [[value, label], ..]. The player works with labels, so define() turns them back into values.
  const select = (k, label, options, v = options[0][0]) => ({ k, label, type: 'select', options, v });

  // Demo.define with what a picture needs: `note(P, S)` is the live caption, and a picture without
  // `update` is drawn again only when a control or the pointer changed.
  function define(slug, def) {
    const selects = (def.params || []).filter((p) => p.type === 'select');
    const params = (def.params || []).map((p) => (p.type === 'select' ? { ...p, options: p.options.map(([, label]) => label), v: p.options.find(([v]) => v === p.v)[1] } : p));
    const valuesOf = (P) => { const Q = { ...P }; for (const p of selects) Q[p.k] = (p.options.find(([, label]) => label === P[p.k]) || p.options[0])[0]; return Q; };
    const pictures = new WeakMap();
    const paint = (c, S, Q, W, H, I) => { c.save(); def.draw(c, S, Q, W, H, I); c.restore(); if (def.note) Demo.U.captions = [{ caption: def.note(Q, S) }]; };
    Demo.define(slug, {
      ...def, params,
      init: (P) => { const Q = valuesOf(P), S = (def.init && def.init(Q)) || {}; if (def.update) for (let i = 0; i < (def.warm ?? 60); i++) def.update(S, 1 / 60, Q, { mouse: { x: -1, y: -1 }, auto: true }); return S; },
      update: (S, dt, P, I) => { if (def.update) def.update(S, dt, valuesOf(P), I); },
      draw(c, S, P, W, H, I) {
        const Q = valuesOf(P);
        if (def.update) return paint(c, S, Q, W, H, I);
        const scale = Math.abs(c.getTransform().a) || 1, m = def.pointer ? I.mouse : {};
        const key = [scale, document.fonts ? document.fonts.status : '', JSON.stringify(P), m.x, m.y, m.down, m.inside, m.clicked].join();
        let kept = pictures.get(S);
        if (!kept || kept.key !== key) {
          const picture = kept && kept.scale === scale ? kept.picture : surface(W * scale, H * scale);
          const at = picture.getContext('2d', { willReadFrequently: true });
          const fresh = () => {
            at.setTransform(picture.width / W, 0, 0, picture.height / H, 0, 0);
            at.clearRect(0, 0, W, H);
            paint(at, S, Q, W, H, I);
          };
          if (c.twin) c.twin(at, fresh); else fresh();
          kept = { key, scale, picture, captions: Demo.U.captions };
          pictures.set(S, kept);
        }
        c.drawImage(kept.picture, 0, 0, W, H);
        Demo.U.captions = kept.captions;
      },
    });
  }

  window.ArtKit = { U, Kit, define, range, toggle, select };
})();
