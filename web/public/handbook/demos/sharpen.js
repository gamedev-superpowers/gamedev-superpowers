// Contrast adaptive sharpening: the same 3x3 cross kernel applied two ways to a blurred test image.
// Left uses a fixed strength everywhere; right scales the strength per pixel by local contrast,
// with the amplitude, sqrt shaping and sharpness-to-weight mapping from AMD's FidelityFX CAS (no-scaling path).
(() => {
  const { U, define } = Demo;
  const { C, clamp } = U;

  const IW = 72, IH = 40, Z = 4, H = 380;       // texels, zoom, canvas height
  const IX = 16, IY = 40;                        // image origin inside a panel
  const PX = IX, PY = IY + IH * Z + 14, PH = 84; // profile plot rectangle (same x scale as the image)
  const TEX = [28, 8, 50, 32];                   // stripe region x0, y0, x1, y1
  const EDGE = [2, 4, 26, 36];                   // high-contrast region
  const idx = (x, y) => y * IW + x;

  // ground truth: bright shapes on a dark ground (high contrast), fine stripes (detail), faint lettering (low contrast)
  function scene() {
    const g = new Float32Array(IW * IH);
    for (let y = 0; y < IH; y++) {
      for (let x = 0; x < IW; x++) {
        let v = x < 27 ? 0.18 : x < 51 ? 0.5 : 0.56;
        if (x < 27) {
          if (Math.hypot(x - 13, y - 20) < 9) v = 0.82;
          if (x >= 3 && x < 7 && y >= 6 && y < 34) v = 0.82;
        } else if (x < 51) {
          if (y >= 8 && y < 32 && x >= 28 && x < 50) v = Math.floor((x - 28) / 2) % 2 ? 0.58 : 0.42;
        } else {
          if (y >= 8 && y < 12 && x >= 54 && x < 69) v = 0.4;
          if (y >= 18 && y < 20 && x >= 54 && x < 66) v = 0.4;
          if (y >= 26 && y < 28 && x >= 54 && x < 69) v = 0.4;
          if (x >= 54 && x < 56 && y >= 8 && y < 28) v = 0.4;
        }
        g[idx(x, y)] = v;
      }
    }
    return g;
  }
  const TRUTH = scene();

  // stand-in for the blur that temporal anti-aliasing leaves behind: a separable Gaussian
  function blur(src, sigma) {
    if (sigma < 0.05) return Float32Array.from(src);
    const r = Math.max(1, Math.ceil(sigma * 3)), k = [];
    let sum = 0;
    for (let i = -r; i <= r; i++) { const w = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(w); sum += w; }
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
      let a = 0;
      for (let i = -r; i <= r; i++) a += k[i + r] * src[idx(clamp(x + i, 0, IW - 1), y)];
      tmp[idx(x, y)] = a / sum;
    }
    for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
      let a = 0;
      for (let i = -r; i <= r; i++) a += k[i + r] * tmp[idx(x, clamp(y + i, 0, IH - 1))];
      out[idx(x, y)] = a / sum;
    }
    return out;
  }

  // the cross kernel  0 w 0 / w 1 w / 0 w 0  with w = amp * peak. adaptive=false uses amp = 1 everywhere.
  function sharpen(src, sharpness, adaptive) {
    const out = new Float32Array(src.length);
    const peak = -1 / (8 + (5 - 8) * clamp(sharpness, 0, 1)); // -1/8 at 0 .. -1/5 at 1
    for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
      const e = src[idx(x, y)];
      const b = src[idx(x, clamp(y - 1, 0, IH - 1))], h = src[idx(x, clamp(y + 1, 0, IH - 1))];
      const d = src[idx(clamp(x - 1, 0, IW - 1), y)], f = src[idx(clamp(x + 1, 0, IW - 1), y)];
      let amp = 1;
      if (adaptive) {
        const mn = Math.min(b, d, e, f, h), mx = Math.max(b, d, e, f, h);
        amp = mx > 1e-6 ? Math.sqrt(clamp(Math.min(mn, 1 - mx) / mx, 0, 1)) : 0;
      }
      const w = amp * peak;
      out[idx(x, y)] = clamp(((b + d + f + h) * w + e) / (1 + 4 * w), 0, 1);
    }
    return out;
  }

  function std(a, r) {
    let n = 0, s = 0, s2 = 0;
    for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) { const v = a[idx(x, y)]; n++; s += v; s2 += v * v; }
    return Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2));
  }
  // largest amount by which an output pixel leaves the range of its own 3x3 source neighbourhood
  function overshoot(out, src, r) {
    let worst = 0;
    for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) {
      let mn = 1, mx = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const v = src[idx(clamp(x + i, 0, IW - 1), clamp(y + j, 0, IH - 1))]; if (v < mn) mn = v; if (v > mx) mx = v; }
      const o = out[idx(x, y)];
      worst = Math.max(worst, o - mx, mn - o);
    }
    return worst;
  }

  function paint(cv, a) {
    const ctx = cv.getContext('2d'), img = ctx.createImageData(IW, IH);
    for (let i = 0; i < a.length; i++) {
      const g = Math.round(clamp(a[i], 0, 1) * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = g; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  function make() {
    const mk = () => { const cv = document.createElement('canvas'); cv.width = IW; cv.height = IH; return cv; };
    return { t: 0, row: 20, key: '', src: null, outs: null, stats: null, cv: [mk(), mk(), mk()] };
  }

  function refresh(s, p) {
    const key = `${p.blur}|${p.sharp}`;
    if (s.key === key) return;
    s.key = key;
    s.src = blur(TRUTH, p.blur);
    s.outs = [sharpen(s.src, p.sharp, false), sharpen(s.src, p.sharp, true)];
    const base = std(s.src, TEX) || 1e-6;
    s.stats = s.outs.map((o) => ({ gain: std(o, TEX) / base, over: overshoot(o, s.src, EDGE) }));
    paint(s.cv[0], s.src); paint(s.cv[1], s.outs[0]); paint(s.cv[2], s.outs[1]);
  }

  define('contrast-adaptive-sharpening', {
    h: H, fidelity: 'live-sim',
    modelNote: 'Runs the filter math of AMD FidelityFX CAS on a small greyscale test image: the 3x3 neighbourhood, the soft minimum and maximum over the cross, the amplitude, its square-root shaping and the sharpness-to-weight mapping. The real shader works per colour channel on the GPU after anti-aliasing and can rescale at the same time. Here there is one channel, no scaling, and a Gaussian blur stands in for the softness a temporal anti-aliasing history leaves behind.',
    tip: 'Move the pointer over an image to pick the row plotted underneath',
    hint: 'A blurred test picture, the kind of softness temporal anti-aliasing leaves: bright shapes on a dark ground on the left, fine low-contrast stripes in the middle, faint lettering on the right. Both panels run the same cross-shaped sharpening kernel with the same sharpness. The left uses one strength for every pixel. The right scales the strength per pixel by how much room the local contrast has before it hits black or white, so busy bright edges get less and faint detail gets more. The grey line under each image is the blurred source along the chosen row, the coloured line is the result. Overshoot is the most any pixel in the shapes region leaves the range of its own 3 x 3 neighbours: the size of a halo.',
    params: [
      { k: 'sharp', label: 'Sharpness', min: 0, max: 1, step: 0.05, v: 0.6 },
      { k: 'blur', label: 'Blur from anti-aliasing', min: 0, max: 1.6, step: 0.1, v: 0.9, unit: ' texels' },
      { k: 'src', label: 'Show the blurred source', type: 'bool', v: false },
    ],
    init: make,
    update(s, dt, p, I) {
      s.t += dt;
      const m = I && I.mouse;
      if (m && m.x >= 0) {
        const lx = m.x % 320, gx = (lx - IX) / Z, gy = (m.y - IY) / Z;
        if (gx >= 0 && gx < IW && gy >= 0 && gy < IH) s.row = Math.floor(gy);
      }
      refresh(s, p);
    },
    draw(c, s, p, w, h) {
      U.clear(c, H);
      refresh(s, p);
      const st = s.stats;
      const panels = [
        {
          label: 'Fixed strength',
          good: st[0].over < 0.04,
          verdict: `halo ${st[0].over.toFixed(2)} · stripes ×${st[0].gain.toFixed(1)}`,
          caption: 'the kernel runs at full strength everywhere, so the strong edges of the bright shape overshoot into a bright rim and a dark rim, while the faint stripes get about the same boost as in the right panel',
        },
        {
          label: 'Contrast adaptive',
          good: st[1].over < st[0].over,
          verdict: `halo ${st[1].over.toFixed(2)} · stripes ×${st[1].gain.toFixed(1)}`,
          caption: 'the strength shrinks where the neighbourhood is already contrasty and near black or white, so edges keep clean outlines and the faint stripes still get most of the boost',
        },
      ];
      U.pair(c, H, panels, (c, pw, top, bottom, k) => {
        c.imageSmoothingEnabled = false;
        c.drawImage(s.cv[p.src ? 0 : k + 1], IX, IY, IW * Z, IH * Z);
        c.strokeStyle = C.line; c.lineWidth = 1; c.strokeRect(IX + 0.5, IY + 0.5, IW * Z - 1, IH * Z - 1);
        const ry = IY + (s.row + 0.5) * Z;
        c.strokeStyle = C.yellow + 'aa'; c.beginPath(); c.moveTo(IX, ry); c.lineTo(IX + IW * Z, ry); c.stroke();
        // profile along the chosen row: blurred source in grey, result in colour
        c.fillStyle = C.bg2; c.fillRect(PX, PY, IW * Z, PH);
        const Y = (v) => PY + PH - 4 - clamp(v, -0.05, 1.05) * (PH - 8);
        c.strokeStyle = C.rule; c.beginPath(); c.moveTo(PX, Y(0)); c.lineTo(PX + IW * Z, Y(0)); c.moveTo(PX, Y(1)); c.lineTo(PX + IW * Z, Y(1)); c.stroke();
        const line = (a, color, width) => {
          c.strokeStyle = color; c.lineWidth = width; c.beginPath();
          for (let x = 0; x < IW; x++) { const v = a[idx(x, s.row)], X = PX + x * Z; if (x) c.lineTo(X, Y(v)); else c.moveTo(X, Y(v)); c.lineTo(X + Z, Y(v)); }
          c.stroke(); c.lineWidth = 1;
        };
        line(s.src, C.mute, 1.5);
        if (!p.src) line(s.outs[k], k ? C.good : C.bad, 1.5);
        U.text(c, 'row ' + s.row, PX + IW * Z, PY + PH + 14, C.mute, 10, 'right');
        U.text(c, p.src ? 'blurred source' : 'grey: blurred source · colour: result', PX, PY + PH + 14, C.mute, 10);
      });
    },
  });
})();
