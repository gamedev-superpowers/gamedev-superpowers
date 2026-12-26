// Color harmony and saturation budgets: one landscape painted twice with the same lightness at every pixel.
// Colors are built in OKLCh and pulled into sRGB by lowering chroma only, so hue and chroma are the only differences.
(() => {
  const { U, define } = window.Demo;
  const { C, clamp } = U;
  const { round, sin, cos, hypot, abs, PI, cbrt } = Math;
  const W0 = 160, H0 = 108;
  const VIVID = 0.1; // OKLab chroma above which a pixel counts as vivid in this demo

  // ---------- OKLab (Ottosson 2020) ----------
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const toSrgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  function oklabToLinear(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  }
  function rgbToOklab(r8, g8, b8) {
    const r = toLinear(r8 / 255), g = toLinear(g8 / 255), b = toLinear(b8 / 255);
    const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }
  const inGamut = (c) => c.every((v) => v >= -0.0005 && v <= 1.0005);
  // Most chroma sRGB can show at this lightness and hue, by bisection.
  function maxChroma(L, hue) {
    const a = cos(hue * PI / 180), b = sin(hue * PI / 180);
    let lo = 0, hi = 0.4;
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (inGamut(oklabToLinear(L, a * mid, b * mid))) lo = mid; else hi = mid; }
    return lo;
  }
  // sat is a share (0..1) of what the screen can show at that lightness and hue
  function paint(L, sat, hue) {
    const c = maxChroma(L, hue) * sat, rgb = oklabToLinear(L, c * cos(hue * PI / 180), c * sin(hue * PI / 180));
    return rgb.map((v) => round(255 * toSrgb(clamp(v, 0, 1))));
  }
  const grayOf = (L) => round(255 * toSrgb(clamp(L ** 3, 0, 1))); // the neutral gray with the same OKLab lightness
  const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const turn = (from, to, k) => from + ((((to - from) % 360) + 540) % 360 - 180) * k;

  // ---------- palettes: background hues and the reserved signal hue, as offsets from the key hue ----------
  const SCHEMES = {
    'Analogous + accent': { bg: [0, -30, 30], signal: 180 },
    'Complementary': { bg: [0, 0, 0], signal: 180 },
    'Split complementary': { bg: [0, 0, 150], signal: 210 },
    'Triad': { bg: [0, 0, 120], signal: 240 },
  };
  const NEON = [240, 320, 190, 140, 30, 95, 350, 55]; // blue sky, green meadow, but every surface shouts
  const WARM = 70, COOL = 265;

  // Every surface is (lightness, role in the palette, lit: 1 sunlit .. -1 shadow). Both panels share the lightness.
  function landscape(c, color) {
    const put = (L, role, lit, x, y, w, h) => { c.fillStyle = color(L, role, lit); const x0 = round(x), y0 = round(y); c.fillRect(x0, y0, round(x + w) - x0, round(y + h) - y0); }; // whole pixels: blended edges would shift the lightness
    for (let y = 0; y < 60; y += 4) put(0.68 + y * 0.0022, 0, 0, 0, y, W0, 4);
    for (let x = 0; x < W0; x++) { const top = 34 + sin(x * 0.055) * 9 + sin(x * 0.17) * 3; put(0.62, 1, cos(x * 0.055) > 0 ? -0.5 : 0.6, x, top, 1, 70 - top); }
    for (let x = 0; x < W0; x++) { const top = 52 + sin(x * 0.04 + 2) * 5; put(0.55, 2, cos(x * 0.04 + 2) > 0 ? -0.5 : 0.6, x, top, 1, 74 - top); }
    for (let y = 72; y < H0; y += 3) put(0.6, 3, 0.2, 0, y, W0, 3);
    for (let k = 0; k < 9; k++) {
      const x = 4 + k * 19 + (k * 7) % 6, base = 74 + (k * 11) % 9, tall = 24 + (k * 13) % 13;
      put(0.34, 4, -1, x + 5, base - 6, 3, 8);
      put(0.46, 3, -1, x + 1, base + 2, 15, 2);
      for (let r = 0; r < tall - 5; r += 2) { const half = 1 + r * 0.27; put(0.62, 4 + k % 4, 1, x + 6 - half, base - tall + r, half, 2); put(0.45, 4 + k % 4, -1, x + 6, base - tall + r, half + 1, 2); }
    }
    for (let k = 0; k < 26; k++) put(0.68, 5 + k % 3, 0.6, (k * 37) % W0, 80 + (k * 17) % 26, 2, 1);
  }

  const makePad = () => { const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0; return cv; };
  function buildScene(cv, mono, budgeted, P) {
    const c = cv.getContext('2d', { willReadFrequently: true }), scheme = SCHEMES[P.scheme], cache = new Map();
    landscape(c, (L, role, lit) => {
      const id = `${L.toFixed(3)}|${role}|${lit}`;
      if (!cache.has(id)) {
        let hue = NEON[role], sat = 0.95;
        if (budgeted) {
          hue = turn(P.key + scheme.bg[role % 3], lit > 0 ? WARM : COOL, abs(lit) * P.temp * 0.6);
          sat = P.sat / 100;
        }
        cache.set(id, css(paint(L, sat, hue)));
      }
      return cache.get(id);
    });
    const d = c.getImageData(0, 0, W0, H0).data, dots = [];
    const flat = mono.getContext('2d'), out = flat.createImageData(W0, H0);
    let vivid = 0;
    for (let i = 0; i < W0 * H0; i++) {
      const o = rgbToOklab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
      if (hypot(o[1], o[2]) >= VIVID) vivid++;
      out.data.fill(grayOf(o[0]), i * 4, i * 4 + 3); out.data[i * 4 + 3] = 255;
      if (i % 23 === 0) dots.push([o[1], o[2], css([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]])]);
    }
    flat.putImageData(out, 0, 0);
    return { cv, mono, dots, vivid: 100 * vivid / (W0 * H0) };
  }
  // The signal is painted at the lightness of the meadow on purpose: only color can separate it.
  const GEM_L = 0.6;
  const GEMS = [[24, 95], [82, 88], [131, 98]];

  function drawWheel(c, scene, signal, x, y, r) {
    c.fillStyle = '#10181ce6'; c.beginPath(); c.arc(x, y, r + 5, 0, 2 * PI); c.fill();
    c.strokeStyle = C.line; c.lineWidth = 1;
    for (const k of [0.5, 1]) { c.beginPath(); c.arc(x, y, r * k, 0, 2 * PI); c.stroke(); }
    const at = (a, b) => [x + clamp(a / 0.25, -1, 1) * r, y - clamp(b / 0.25, -1, 1) * r];
    for (const [a, b, col] of scene.dots) { const p = at(a, b); c.fillStyle = col; c.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3); }
    const o = rgbToOklab(...signal), p = at(o[1], o[2]);
    c.fillStyle = css(signal); c.beginPath(); c.arc(p[0], p[1], 5, 0, 2 * PI); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
  }

  define('color-harmony-and-saturation-budgets', {
    h: 320, fidelity: 'live-sim',
    hint: 'One landscape, two palettes, three gems to spot. Every pixel has the same lightness on both sides; only hue and saturation change. The wheel plots the colors in the scene (center is gray, rim is vivid) and the ringed dot is the gem. Raise the background saturation and the gems must compete for your eye; switch to grayscale and the two landscapes become the same picture.',
    params: [
      { k: 'sat', label: 'Background saturation', min: 0, max: 95, step: 5, v: 35, unit: '%' },
      { k: 'key', label: 'Key hue', min: 0, max: 355, step: 5, v: 215, unit: '°' },
      { k: 'scheme', label: 'Harmony', type: 'select', options: Object.keys(SCHEMES), v: 'Analogous + accent' },
      { k: 'temp', label: 'Warm light, cool shadow', min: 0, max: 1, step: 0.05, v: 0.5 },
      { k: 'mono', label: 'Grayscale view', type: 'bool', v: false },
    ],
    init: () => ({ t: 0, pads: [makePad(), makePad(), makePad(), makePad()], sig: '', scenes: null, gem: null }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, P, W, H) {
      const sig = [P.sat, P.key, P.scheme, P.temp].join('|');
      if (S.sig !== sig) {
        S.sig = sig;
        S.scenes = [buildScene(S.pads[0], S.pads[2], false, P), buildScene(S.pads[1], S.pads[3], true, P)];
        S.gem = paint(GEM_L, 1, P.key + SCHEMES[P.scheme].signal);
      }
      U.clear(ctx, H);
      U.pair(ctx, H, S.scenes.map((sc, i) => ({
        label: i ? `background at ${P.sat}% saturation` : 'every hue at 95%',
        good: sc.vivid < 10,
        verdict: `${round(sc.vivid)}% of background vivid`,
        caption: i ? (sc.vivid < 10 ? 'the vivid color is saved for the gems' : 'the background is spending the gems’ budget') : 'the gems are just three more bright spots',
      })), (c, w, top, bottom, i) => {
        const h = bottom - top, kx = w / W0, ky = h / H0;
        c.save(); c.imageSmoothingEnabled = false;
        c.drawImage(P.mono ? S.scenes[i].mono : S.scenes[i].cv, 0, top, w, h);
        GEMS.forEach(([gx, gy], k) => {
          const x = gx * kx, y = top + (gy + sin(S.t * 2 + k * 2)) * ky, r = 9;
          c.fillStyle = P.mono ? css(Array(3).fill(grayOf(rgbToOklab(...S.gem)[0]))) : css(S.gem); c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r * 0.75, y); c.lineTo(x, y + r); c.lineTo(x - r * 0.75, y); c.closePath(); c.fill();
        });
        c.restore();
        if (!P.mono) drawWheel(c, S.scenes[i], S.gem, w - 46, top + 46, 34);
      });
    },
  });
})();
