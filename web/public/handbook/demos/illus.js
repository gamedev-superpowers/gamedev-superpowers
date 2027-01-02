// Tools for demos that are drawn like an illustration: shapes with a light side and a shadow side, figures, a face.
// Every color is [L, C, h] in OKLCH, as in artkit. All shapes are Path2D, so that one outline can be filled, lit and clipped.
// needs: artkit
(() => {
  const { U } = ArtKit, { clamp, lerp, css, mix } = U;
  const TAU = Math.PI * 2;

  // Smooth curve through points. A point [x, y, 1] is a corner. tension 0 gives straight lines.
  function curve(pts, { close = true, t = 1, path = new Path2D() } = {}) {
    const n = pts.length, at = (i) => (close ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]), k = t / 6;
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (close ? n : n - 1); i++) {
      const a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2), p = b[2] ? 0 : k, q = d[2] ? 0 : k;
      path.bezierCurveTo(b[0] + (d[0] - a[0]) * p, b[1] + (d[1] - a[1]) * p, d[0] - (e[0] - b[0]) * q, d[1] - (e[1] - b[1]) * q, d[0], d[1]);
    }
    if (close) path.closePath();
    return path;
  }
  const poly = (pts) => curve(pts, { t: 0 });
  const oval = (x, y, rx, ry = rx, rot = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, rot, 0, TAU); return p; };
  const rect = (x, y, w, h, r = 0) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
  const join = (...paths) => { const p = new Path2D(); paths.forEach((q) => p.addPath(q)); return p; };
  // A limb: a chain of joints [x, y, radius]. The pieces turn the same way, so together they fill as one shape.
  function tube(joints) {
    const p = new Path2D();
    joints.slice(1).forEach((b, i) => {
      const a = joints[i], an = Math.atan2(b[1] - a[1], b[0] - a[0]), d = Math.max(0.001, Math.hypot(b[0] - a[0], b[1] - a[1])), s = Math.asin(clamp((a[2] - b[2]) / d, -1, 1)), q = Math.PI / 2 - s;
      p.moveTo(a[0] + Math.cos(an + q) * a[2], a[1] + Math.sin(an + q) * a[2]);
      p.arc(a[0], a[1], a[2], an + q, an - q + TAU); p.arc(b[0], b[1], b[2], an - q, an + q); p.closePath();
    });
    return p;
  }

  // A shape with a lit side and a shadow side. The shadow is what the same outline, moved toward the light, leaves uncovered.
  // dx, dy = how far the light side moves. rim = color of a thin light from behind. soft = blur of the shadow's edge.
  function form(c, path, base, { shade, dx = -5, dy = -4, rim, rimW = 1.5, soft = 0, line, lw = 1 } = {}) {
    c.save(); c.fillStyle = shade ? css(shade) : css(base); c.fill(path);
    if (shade) { c.save(); c.clip(path); if (soft) c.filter = `blur(${soft * c.getTransform().a}px)`; c.translate(dx, dy); c.fillStyle = css(base); c.fill(path); if (soft) { c.lineWidth = soft; c.strokeStyle = css(base); } c.restore(); }
    if (rim) { c.save(); c.clip(path); const r = new Path2D(); r.rect(-5000, -5000, 10000, 10000); r.addPath(path, new DOMMatrix([1, 0, 0, 1, Math.sign(dx || 1) * rimW, rimW * 0.35])); c.fillStyle = css(rim); c.fill(r, 'evenodd'); c.restore(); }
    if (line) { c.strokeStyle = css(line); c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(path); }
    c.restore();
  }
  const fill = (c, path, col, a = 1) => { c.fillStyle = css(col, a); c.fill(path); };
  const ink = (c, path, col, w, a = 1) => { c.strokeStyle = css(col, a); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(path); };
  const inside = (c, path, draw) => { c.save(); c.clip(path); draw(); c.restore(); };
  const glow = (c, x, y, r, col, a = 0.5) => { c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = U.radial(c, x, y, r, [[0, css(col, a)], [0.35, css(col, a * 0.35)], [1, css(col, 0)]]); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); };
  const sky = (c, w, h, stops) => { c.fillStyle = U.grad(c, 0, 0, 0, h, stops.map(([t, col]) => [t, css(col)])); c.fillRect(0, 0, w, h); };

  // Fine paper grain over the whole picture.
  let paper = null;
  function grain(c, w, h, a = 0.07) {
    if (!paper) { paper = U.surface(256, 256); const q = paper.getContext('2d'), im = q.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = U.hash(i & 255, i >> 8, 3) > 0.5 ? 255 : 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = Math.abs(U.hash(i & 255, i >> 8, 9) - 0.5) * 300; } q.putImageData(im, 0, 0); }
    c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'overlay'; c.fillStyle = c.createPattern(paper, 'repeat'); c.fillRect(0, 0, w, h); c.restore();
  }
  const vignette = (c, w, h, a = 0.35, col = [0.1, 0.03, 280]) => { c.fillStyle = U.radial(c, w / 2, h * 0.48, Math.hypot(w, h) * 0.56, [[0.45, css(col, 0)], [1, css(col, a)]]); c.fillRect(0, 0, w, h); };

  // A picture drawn once at a given size, for copies, thumbnails and measurements.
  function picture(w, h, draw) { const s = U.surface(w, h), q = s.getContext('2d', { willReadFrequently: true }); draw(q, w, h); return s; }

  // ---------- Face ----------
  // Front view, light from the upper left. s = height of the head from skull to chin, (x, y) = its middle, at the eye line.
  // eye: where the eyes sit from the top, 0..1. browIn, browOut: lift of each end of the brows, -1..1. lid: upper lid 0..1.3.
  // cheek: lower lid and cheek pushed up 0..1. smile: corners of the mouth, -1..1. open: 0..1. look: pupils, -1..1.
  const SKIN = { base: [0.77, 0.075, 55], shade: [0.57, 0.095, 32], dark: [0.38, 0.075, 25], lip: [0.58, 0.11, 25], light: [0.87, 0.06, 70] };
  function face(c, x, y, s, o = {}) {
    const { eye = 0.5, browIn = 0, browOut = 0, lid = 0.8, cheek = 0, smile = 0, open = 0, look = 0, jaw = 1, skin = SKIN, hairCol = [0.3, 0.06, 30], hairLit = [0.45, 0.08, 40], iris = [0.55, 0.09, 190], browW = 1, hair, back, nose = 0.72, mouth = 0.82, tilt = 0 } = o;
    const Y = (t) => t - 0.5, E = Y(eye), N = Y(nose + (eye - 0.5) * 0.7), M = Y(mouth + (eye - 0.5) * 0.35) - Math.max(0, smile) * 0.008;
    c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
    back?.(c);
    // ears, neck side
    for (const d of [-1, 1]) { const ear = curve([[d * 0.335, E - 0.04], [d * 0.39, E - 0.05], [d * 0.405, E + 0.03], [d * 0.375, E + 0.13], [d * 0.33, E + 0.15]]); fill(c, ear, d < 0 ? skin.base : skin.shade); ink(c, curve([[d * 0.385, E - 0.01], [d * 0.365, E + 0.02], [d * 0.372, E + 0.09]], { close: false }), d < 0 ? skin.shade : skin.dark, 0.009); }
    const j = jaw, head = curve([[0, -0.5], [0.24, -0.44], [0.345, -0.24], [0.35, 0], [0.325, 0.17], [0.255 * j + 0.02, 0.33], [0.13 * j, 0.475], [0, 0.5], [-0.13 * j, 0.475], [-0.255 * j - 0.02, 0.33], [-0.325, 0.17], [-0.35, 0], [-0.345, -0.24], [-0.24, -0.44]]);
    fill(c, head, skin.base);
    inside(c, head, () => {
      // the plane that turns away from the light: temple, under the cheekbone, side of the jaw
      fill(c, curve([[0.14, -0.55], [0.235, -0.3], [0.255, E - 0.07], [0.225, E + 0.02], [0.27, E + 0.11 - cheek * 0.02], [0.2, N + 0.03], [0.155, M + 0.02], [0.12, 0.4], [0.03, 0.52], [0.5, 0.6], [0.5, -0.55]]), skin.shade);
      fill(c, curve([[-0.13, 0.44], [0, 0.47], [0.1, 0.44], [0.1, 0.55], [-0.13, 0.55]]), skin.shade);
      c.save(); c.filter = `blur(${0.02 * s * (c.getTransform().a / s || 1)}px)`; fill(c, oval(-0.19, E + 0.12 - cheek * 0.03, 0.085, 0.05), [0.72, 0.12, 30], 0.5); c.restore();
      fill(c, curve([[-0.22, -0.42], [-0.07, -0.46], [0.02, -0.36], [-0.04, -0.26], [-0.2, -0.28]]), skin.light, 0.55);
      // eye sockets
      for (const d of [-1, 1]) fill(c, curve([[d * 0.035, E - 0.075], [d * 0.14, E - 0.095], [d * 0.235, E - 0.05], [d * 0.225, E + 0.015], [d * 0.13, E + 0.045], [d * 0.05, E + 0.03]]), skin.shade, d < 0 ? 0.34 : 0.55);
      // nose: the side away from the light and what it throws under itself
      fill(c, curve([[0.022, E - 0.07], [0.05, E - 0.01], [0.04, N - 0.09], [0.072, N - 0.015], [0.066, N + 0.018], [0.02, N + 0.03], [-0.045, N + 0.02, 1], [0.0, N - 0.0], [0.014, N - 0.05], [0.008, E + 0.03]]), skin.shade);
      ink(c, curve([[-0.066, N - 0.012], [-0.06, N + 0.012], [-0.035, N + 0.014]], { close: false }), skin.shade, 0.01);
      fill(c, oval(-0.022, N + 0.012, 0.014, 0.006, 0.15), skin.dark); fill(c, oval(0.032, N + 0.014, 0.014, 0.006, -0.15), skin.dark);
      fill(c, oval(-0.012, N - 0.034, 0.017, 0.022), skin.light, 0.75);
      // folds a real smile makes
      if (cheek > 0.15 && smile > 0.1) for (const d of [-1, 1]) { ink(c, curve([[d * 0.085, N + 0.005], [d * 0.155, N + 0.05], [d * 0.18, M - 0.005]], { close: false }), d < 0 ? skin.shade : skin.dark, 0.008, cheek * 0.6); ink(c, curve([[d * 0.07, E + 0.065 - cheek * 0.012], [d * 0.14, E + 0.072 - cheek * 0.014], [d * 0.2, E + 0.05]], { close: false }), d < 0 ? skin.shade : skin.dark, 0.007, cheek * 0.5); }
      if (browIn < -0.35) for (const d of [-1, 1]) ink(c, curve([[d * 0.018, E - 0.12], [d * 0.022, E - 0.085], [d * 0.014, E - 0.06]], { close: false }), skin.dark, 0.008, clamp((-browIn - 0.35) * 1.6));
      if (browIn > 0.35) for (const k of [0, 1]) ink(c, curve([[-0.09, E - 0.2 - k * 0.04], [0, E - 0.19 - k * 0.04], [0.09, E - 0.2 - k * 0.04]], { close: false }), skin.shade, 0.008, clamp((browIn - 0.35) * 1.3));
    });
    for (const d of [-1, 1]) {
      const X = (u) => d * lerp(0.073, 0.212, u), top = 0.046 * lid, low = 0.024 * (1 - cheek * 0.85), sad = Math.max(0, browIn) * 0.007, mad = Math.max(0, -browIn) * 0.02;
      const white = curve([[X(0), E + 0.006, 1], [X(0.28), E - top * 0.86 + mad - sad], [X(0.62), E - top], [X(1), E - 0.004 - 0.006 * smile, 1], [X(0.66), E + low], [X(0.3), E + low * 0.86]]);
      fill(c, white, d < 0 ? [0.95, 0.012, 80] : [0.83, 0.025, 50]);
      inside(c, white, () => { const px = X(0.49) + look * 0.026, py = E - 0.006; fill(c, oval(px, py, 0.036), mix(iris, [0.25, 0.05, 250], 0.45)); fill(c, oval(px, py + 0.007, 0.028), iris); fill(c, oval(px, py, 0.0165), [0.15, 0.02, 270]); ink(c, curve([[X(0), E - 0.0], [X(0.28), E - top * 0.8 + mad], [X(0.62), E - top * 0.94], [X(1), E]], { close: false }), skin.dark, 0.017, 0.5); fill(c, oval(px - 0.014, py - 0.013, 0.0085), [0.99, 0, 0]); });
      const thick = curve([[X(-0.04), E + 0.009, 1], [X(0.28), E - top * 0.95 + mad - sad], [X(0.62), E - top * 1.1 - 0.004], [X(1.1), E - 0.008, 1], [X(0.64), E - top * 0.86], [X(0.3), E - top * 0.72 + mad]]);
      fill(c, thick, [0.2, 0.04, 25]);
      if (lid > 0.35) ink(c, curve([[X(0.06), E - top - 0.012 + mad], [X(0.5), E - top - 0.021], [X(1), E - top * 0.55 - 0.016]], { close: false }), skin.dark, 0.0065, 0.55);
      ink(c, curve([[X(0.16), E + low * 0.8 + 0.006], [X(0.5), E + low + 0.004], [X(0.94), E + low * 0.45 + 0.002]], { close: false }), skin.dark, 0.0055, 0.5);
      // brows: thick near the nose, thin at the temple
      const bi = E - 0.088 - browIn * 0.034 + mad * 0.4, bo = E - 0.096 - browOut * 0.036, bm = (bi + bo) / 2 - 0.02, w = 0.0165 * browW, pull = Math.max(0, -browIn) * 0.014;
      fill(c, curve([[d * (0.05 - pull), bi - w, 1], [d * 0.13, bm - w * 1.1], [d * 0.232, bo + 0.012, 1], [d * 0.14, bm + w * 0.75], [d * (0.048 - pull), bi + w, 1]]), hairCol);
    }
    // mouth
    const mw = 0.098 + Math.max(0, smile) * 0.03 - Math.max(0, -smile) * 0.008, k = -smile * 0.034;
    if (open > 0.04) {
      const gape = curve([[-mw, M + k, 1], [-mw * 0.4, M - 0.008 + k * 0.15], [0, M - 0.003], [mw * 0.4, M - 0.008 + k * 0.15], [mw, M + k, 1], [mw * 0.62, M + 0.028 * open + 0.03 * open * (1 + smile)], [0, M + 0.05 * open + 0.03 * open * (1 + smile)], [-mw * 0.62, M + 0.028 * open + 0.03 * open * (1 + smile)]]);
      fill(c, gape, [0.26, 0.08, 20]); inside(c, gape, () => { fill(c, rect(-mw, M - 0.03, mw * 2, 0.03 + 0.02 * Math.min(1, open * 1.5), 0.01), [0.93, 0.02, 85]); fill(c, oval(0, M + 0.085 * open + 0.01, mw * 0.5, 0.025), [0.6, 0.13, 20]); });
      ink(c, gape, skin.dark, 0.008);
    } else {
      fill(c, curve([[-mw * 0.8, M + k * 0.7], [-mw * 0.3, M - 0.019], [0, M - 0.013], [mw * 0.3, M - 0.019], [mw * 0.8, M + k * 0.7], [0, M + 0.004]]), skin.lip, 0.75);
      fill(c, curve([[-mw * 0.66, M + k * 0.4 + 0.004], [0, M + 0.004], [mw * 0.66, M + k * 0.4 + 0.004], [mw * 0.3, M + 0.027], [-mw * 0.3, M + 0.027]]), mix(skin.lip, skin.base, 0.35));
      ink(c, curve([[-mw, M + k], [-mw * 0.5, M - k * 0.1 + 0.001], [0, M + 0.002 - k * 0.45], [mw * 0.5, M - k * 0.1 + 0.001], [mw, M + k]], { close: false }), skin.dark, 0.011);
      fill(c, curve([[-0.06, M + 0.045], [0, M + 0.04], [0.06, M + 0.045], [0, M + 0.062]]), skin.shade, 0.6);
    }
    hair?.(c, { E, N, M, hairCol, hairLit });
    c.restore();
  }

  // ---------- Figure ----------
  // A clothed adventurer from joints, in px. u = height of the head; limbs are measured in it.
  // J: head (middle), neck, ls, rs, le, re, lh, rh, ll, rl (hips), lk, rk, lf, rf (ankles). l = left on the screen.
  const SUIT = { top: [0.52, 0.09, 200], topS: [0.35, 0.075, 215], legs: [0.38, 0.04, 260], legsS: [0.25, 0.035, 270], boot: [0.36, 0.07, 45], bootS: [0.24, 0.05, 35], belt: [0.45, 0.09, 50], skin: [0.77, 0.075, 55], skinS: [0.57, 0.095, 32], hair: [0.3, 0.06, 30], hairS: [0.2, 0.04, 20], glove: null };
  function body(c, J, u, o = {}) {
    const k = { ...SUIT, ...o.cols }, m = o.mass || 1, f = { dx: -0.055 * u, dy: -0.02 * u }, one = o.fill, paint = (path, a, b, q) => (one ? fill(c, path, one) : form(c, path, a, { shade: b, ...f, ...q }));
    const leg = (a, b, d, toe) => {
      paint(tube([[...J[a], 0.36 * u * m], [...J[b], 0.235 * u * m], [J[d][0], J[d][1], 0.15 * u * m]]), k.legs, k.legsS);
      const [x, y] = J[d], kx = J[b][0], ky = J[b][1], q = 0.52;
      paint(join(tube([[lerp(x, kx, q), lerp(y, ky, q), 0.225 * u * m], [x, y, 0.165 * u * m]]), curve([[x - 0.17 * u * m, y - 0.05 * u], [x + 0.17 * u * m, y - 0.05 * u], [x + (0.17 + toe * 0.17) * u * m, y + 0.2 * u], [x + toe * 0.1 * u, y + 0.25 * u], [x - (0.17 - toe * 0.17) * u * m, y + 0.2 * u]])), k.boot, k.bootS);
      if (!one) ink(c, curve([[lerp(x, kx, q) - 0.2 * u * m, lerp(y, ky, q)], [lerp(x, kx, q), lerp(y, ky, q) + 0.05 * u], [lerp(x, kx, q) + 0.2 * u * m, lerp(y, ky, q)]], { close: false }), k.belt, 0.08 * u);
    };
    const arm = (a, b, d) => {
      paint(tube([[...J[a], 0.25 * u * m], [...J[b], 0.17 * u * m], [lerp(J[b][0], J[d][0], 0.55), lerp(J[b][1], J[d][1], 0.55), 0.15 * u * m]]), k.top, k.topS);
      const an = Math.atan2(J[d][1] - J[b][1], J[d][0] - J[b][0]), ux = Math.cos(an), uy = Math.sin(an), h = J[d];
      paint(tube([[lerp(J[b][0], h[0], 0.5), lerp(J[b][1], h[1], 0.5), 0.17 * u * m], [h[0], h[1], 0.11 * u * m]]), k.boot, k.bootS);
      paint(tube([[h[0] + ux * 0.05 * u, h[1] + uy * 0.05 * u, 0.13 * u], [h[0] + ux * 0.22 * u, h[1] + uy * 0.22 * u, 0.12 * u]]), k.glove || k.skin, k.glove ? k.bootS : k.skinS);
    };
    o.behind?.(c);
    leg('rl', 'rk', 'rf', o.toeR ?? 1); leg('ll', 'lk', 'lf', o.toeL ?? -1);
    if (!o.armFront) arm('rs', 're', 'rh');
    if (!one) form(c, tube([[...J.neck, 0.2 * u], [lerp(J.neck[0], J.head[0], 0.7), lerp(J.neck[1], J.head[1], 0.7), 0.17 * u]]), k.skinS);
    const hip = [(J.ll[0] + J.rl[0]) / 2, (J.ll[1] + J.rl[1]) / 2], at = (a, b, t, off) => [lerp(J[a][0], J[b][0], t) + off * u * m, lerp(J[a][1], J[b][1], t)], w = o.waist ?? 0.1;
    const torso = curve([[J.neck[0] - 0.19 * u, J.neck[1] + 0.02 * u], [J.ls[0] - 0.13 * u * m, J.ls[1] - 0.2 * u * m], at('ls', 'll', 0.45, -0.17), at('ls', 'll', 0.78, -0.3 + w), [J.ll[0] - 0.37 * u * m, J.ll[1] + 0.1 * u], [J.ll[0] - 0.4 * u * m, J.ll[1] + 0.52 * u, 1], [hip[0], hip[1] + 0.68 * u], [J.rl[0] + 0.4 * u * m, J.rl[1] + 0.52 * u, 1], [J.rl[0] + 0.37 * u * m, J.rl[1] + 0.1 * u], at('rs', 'rl', 0.78, 0.3 - w), at('rs', 'rl', 0.45, 0.17), [J.rs[0] + 0.13 * u * m, J.rs[1] - 0.2 * u * m], [J.neck[0] + 0.19 * u, J.neck[1] + 0.02 * u], [J.neck[0], J.neck[1] + 0.13 * u]]);
    paint(torso, k.top, k.topS, { dx: -0.3 * u, dy: -0.04 * u });
    if (!one) {
      inside(c, torso, () => {
        ink(c, curve([[J.ll[0] - 0.5 * u * m, J.ll[1] - 0.05 * u], [hip[0], hip[1] + 0.05 * u], [J.rl[0] + 0.5 * u * m, J.rl[1] - 0.05 * u]], { close: false }), k.belt, 0.17 * u);
        ink(c, curve([[J.ls[0] + 0.1 * u, J.ls[1] - 0.25 * u], [(J.ls[0] + J.rl[0]) / 2, (J.ls[1] + J.rl[1]) / 2 - 0.05 * u], [J.rl[0] + 0.25 * u, J.rl[1] - 0.15 * u]], { close: false }), k.belt, 0.1 * u);
        fill(c, rect(hip[0] - 0.09 * u, hip[1] - 0.05 * u, 0.18 * u, 0.18 * u, 0.03 * u), [0.82, 0.11, 85]);
      });
      o.chest?.(c);
    }
    arm('ls', 'le', 'lh'); if (o.armFront) arm('rs', 're', 'rh');
    // The face is drawn for a head twice this size and more, so its details are left out when it gets tiny.
    const [hx, hy] = J.head;
    if (one) { fill(c, oval(hx, hy, 0.37 * u, 0.5 * u), one); o.hat?.(c, hx, hy, u, one); return; }
    face(c, hx, hy, u, { tilt: o.tilt || 0, hairCol: k.hair, hairLit: k.hairS, skin: { ...SKIN, base: k.skin, shade: k.skinS }, ...o.face });
    o.hat?.(c, hx, hy, u);
  }
  // Short hair for a figure seen from some distance.
  const cap = (base, dark) => (c) => form(c, curve([[-0.37, 0.02, 1], [-0.42, -0.2], [-0.33, -0.47], [-0.05, -0.57], [0.25, -0.53], [0.41, -0.28], [0.38, 0.03, 1], [0.33, -0.16], [0.2, -0.3], [-0.05, -0.24], [-0.22, -0.33], [-0.32, -0.16]]), base, { shade: dark, dx: -0.09, dy: -0.02 });

  window.Illus = { body, cap, SUIT, curve, poly, oval, rect, join, tube, form, fill, ink, inside, glow, sky, grain, vignette, picture, face, SKIN };
})();
