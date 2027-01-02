// Portrait of a knight, painted twice with the same shapes: once cut out with scissors, once with hard, soft and lost edges.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const H = 400, PW = 320, PH = H - 56, WHERE = ['The visor', 'The shoulder'];
  const BG = [0.2, 0.035, 50];
  // e = how much the edges vary, at = which part stays sharp. Lighter parts never change; the shadow side moves toward the wall.
  function portrait(c, e, at) {
    const S = 2, face = at === WHERE[0], soft = (s, sharp) => e * (sharp ? 0.4 : s), toward = (col, k) => css(U.mix(col, BG, k * e));
    const layer = (b, fn) => { c.save(); if (b > 0.25) c.filter = `blur(${(b * S).toFixed(2)}px)`; fn(); c.restore(); };
    c.fillStyle = U.radial(c, 92, 104, 250, [[0, css([0.43, 0.055, 62])], [0.5, css([0.29, 0.045, 55])], [1, css(BG)]]); c.fillRect(0, 0, PW, PH);
    layer(9, () => { for (let i = 0; i < 16; i++) { c.fillStyle = css([0.24 + U.hash(i, 2) * 0.16, 0.05, 55], 0.35); c.beginPath(); c.ellipse(U.hash(i, 3) * PW, U.hash(i, 4) * PH, 20 + U.hash(i, 5) * 40, 8 + U.hash(i, 6) * 16, U.hash(i, 7), 0, 7); c.fill(); } });
    // the plume runs behind the helmet and into the dark
    const PLUME = [[150, 42], [136, 14], [168, 2], [214, 12], [254, 44], [284, 96], [290, 156], [274, 204], [262, 158], [244, 112], [212, 74], [180, 56]];
    layer(soft(6), () => U.spline(c, PLUME, { fill: U.grad(c, 150, 0, 290, 170, [[0, css([0.55, 0.19, 27])], [0.5, toward([0.42, 0.15, 25], 0.35)], [1, toward([0.33, 0.12, 24], 0.92)]]) }));
    layer(soft(2.4), () => { for (let i = 0; i < 9; i++) { const u = i / 8; c.strokeStyle = css([0.64 - u * 0.2, 0.17, 30], 0.5 * (1 - u * e * 0.8)); c.lineWidth = 2.4; c.beginPath(); c.moveTo(150 + u * 30, 44 + u * 12); c.quadraticCurveTo(160 + u * 56, 6 + u * 16, 206 + u * 74, 26 + u * 112); c.stroke(); } });
    // cloak: its far side has nearly the value of the wall
    layer(soft(8), () => U.spline(c, [[176, 226], [236, 232], [286, 262], [322, 320], [330, PH + 30], [120, PH + 30], [140, 260]], { fill: U.grad(c, 170, 230, 318, 300, [[0, css([0.33, 0.075, 262])], [1, toward([0.35, 0.085, 262], 0.97)]]), tension: 0.4 }));
    layer(soft(3), () => U.spline(c, [[140, 238], [92, 262], [40, 304], [20, PH + 30], [200, PH + 30], [206, 262]], { fill: U.grad(c, 40, 260, 200, PH, [[0, css([0.49, 0.1, 262])], [1, css([0.3, 0.075, 265])]]), tension: 0.4 }));
    layer(soft(4.5), () => { for (const [x, y, X, Y] of [[150, 256, 128, PH], [172, 258, 184, PH], [122, 268, 84, PH]]) { c.strokeStyle = css([0.24, 0.065, 268], 0.8); c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 4, (y + Y) / 2, X, Y); c.stroke(); } });
    // shoulder plate
    const plate = [[40, 292], [44, 252], [78, 226], [118, 228], [138, 256], [126, 284], [84, 300]]; layer(soft(4.2, !face), () => { U.spline(c, plate, { fill: U.grad(c, 48, 236, 132, 300, [[0, css([0.84, 0.03, 75])], [0.35, css([0.6, 0.03, 250])], [1, css([0.3, 0.035, 262])]]) }); });
    layer(soft(3.4, !face), () => { c.strokeStyle = css([0.9, 0.05, 80], 0.9); c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(45, 268); c.quadraticCurveTo(50, 236, 90, 230); c.stroke(); c.strokeStyle = css([0.72, 0.12, 78]); c.lineWidth = 4.5; c.beginPath(); c.moveTo(46, 288); c.quadraticCurveTo(84, 300, 124, 280); c.stroke(); });
    // helmet: the turned side first, then the lit side, then the edges of the plates
    const HELM = [[150, 34], [196, 42], [226, 76], [232, 130], [222, 186], [192, 226], [150, 246], [112, 232], [92, 190], [86, 130], [100, 72]];
    layer(soft(4.5), () => U.spline(c, [[150, 34], [196, 42], [226, 76], [232, 130], [222, 186], [192, 226], [150, 246], [146, 140]], { fill: U.grad(c, 146, 90, 234, 150, [[0, css([0.4, 0.03, 250])], [0.55, toward([0.33, 0.035, 255], 0.55)], [1, toward([0.36, 0.04, 255], 0.98)]]) }));
    layer(soft(1.6, face), () => U.spline(c, [[154, 34], [100, 72], [86, 130], [92, 190], [112, 232], [150, 246], [158, 210], [150, 140], [160, 80]], { fill: U.grad(c, 84, 80, 168, 170, [[0, css([0.93, 0.025, 80])], [0.3, css([0.76, 0.025, 85])], [0.72, css([0.54, 0.03, 250])], [1, css([0.4, 0.03, 250])]]) }));
    layer(soft(6, false) * 0.8 + 1.4, () => { c.save(); U.spline(c, HELM, {}); c.clip(); c.fillStyle = css([0.97, 0.02, 85], 0.8); c.beginPath(); c.ellipse(114, 92, 7, 30, 0.34, 0, 7); c.fill(); c.fillStyle = css([0.5, 0.09, 262], 0.35); c.beginPath(); c.ellipse(128, 226, 34, 12, 0.3, 0, 7); c.fill(); c.fillStyle = css([0.52, 0.12, 30], 0.28); c.beginPath(); c.ellipse(188, 52, 24, 10, 0.5, 0, 7); c.fill(); c.restore(); });
    // the visor: a slit, the ridge and holes to breathe
    layer(soft(3.6, face), () => { U.spline(c, [[90, 118], [120, 122], [150, 132], [150, 148], [118, 140], [90, 133]], { fill: css([0.11, 0.025, 40]), tension: 0.2 }); U.line(c, 91, 114, 150, 128, css([0.96, 0.03, 85]), 3.2); U.line(c, 92, 137, 150, 152, css([0.8, 0.03, 85]), 2); });
    layer(soft(4.4), () => { U.spline(c, [[150, 132], [184, 128], [214, 116], [216, 128], [186, 142], [150, 148]], { fill: toward([0.13, 0.025, 40], 0.5), tension: 0.2 }); });
    layer(soft(2.8, face), () => { U.line(c, 150, 60, 150, 242, css([0.7, 0.03, 80]), 3.4); U.line(c, 153.5, 60, 153.5, 242, css([0.24, 0.03, 255]), 3); c.fillStyle = css([0.84, 0.09, 88]); c.beginPath(); c.ellipse(124, 131, 6.5, 3.1, 0.22, 0, 7); c.fill(); });
    layer(soft(2.2, face), () => { for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - (r > 1); k++) { c.fillStyle = css([0.2, 0.03, 250]); c.beginPath(); c.ellipse(106 + k * 14 + r * 2, 172 + r * 13 + k * 3, 2.3, 3.6, 0.15, 0, 7); c.fill(); } });
    layer(soft(4), () => { c.strokeStyle = toward([0.55, 0.1, 75], 0.3); c.lineWidth = 5; c.beginPath(); c.moveTo(150, 242); c.quadraticCurveTo(196, 224, 222, 184); c.stroke(); });
    layer(soft(2, face), () => { c.strokeStyle = css([0.78, 0.13, 80]); c.lineWidth = 5; c.beginPath(); c.moveTo(94, 192); c.quadraticCurveTo(112, 234, 150, 243); c.stroke(); });
  }
  // How sharp every place is, from the finished picture: the change of lightness across two pixels. Returns the map and the sharpest cells.
  function measure(pic) {
    const w = PW, h = PH, s = U.surface(w, h), c = s.getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(pic, 0, 0, w, h); const im = c.getImageData(0, 0, w, h), d = im.data, L = new Float32Array(w * h); for (let i = 0; i < L.length; i++) L[i] = U.toOk(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]).L;
    let hard = 0, mild = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, gx = L[y * w + Math.min(w - 1, x + 1)] - L[y * w + Math.max(0, x - 1)], gy = L[Math.min(h - 1, y + 1) * w + x] - L[Math.max(0, y - 1) * w + x], g = Math.hypot(gx, gy), v = clamp(L[i] * 120, 14, 110); if (g > 0.16) hard++; else if (g > 0.03) mild++; const k = U.smooth(0.015, 0.16, g); const col = g > 0.1 ? [255, 92, 60] : [92, 168, 255]; for (let q = 0; q < 3; q++) d[i * 4 + q] = lerp(v * 0.5 + 14, col[q], k > 0.04 ? 0.25 + 0.75 * k : 0); }
    c.putImageData(im, 0, 0); return { map: s, hard, mild };
  }

  define('edges', {
    h: H,
    hint: 'Same knight, same colors on the lit side. On the left every part is cut out. On the right only the visor is sharp, and the far side of the helmet, the plume and the cloak run into the wall. Move the sharp edges to the shoulder and notice where you look first.',
    params: [{ k: 'e', label: 'From all hard to varied', min: 0, max: 100, step: 5, v: 100, unit: '%' }, { k: 'at', label: 'The hard edges go to', type: 'select', options: WHERE, v: WHERE[0] }, { k: 'map', label: 'Show how sharp the edges are', type: 'bool', v: false }],
    init: () => ({ t: 0, keep: {} }), update(S, dt) { S.t += dt; },
    draw(c, S, P) {
      const get = (e, at) => { const key = `${e}|${at}`; if (!S.keep[key]) { const keys = Object.keys(S.keep); if (keys.length > 12) delete S.keep[keys[1]]; const pic = U.surface(PW * 2, PH * 2), x = pic.getContext('2d'); x.scale(2, 2); portrait(x, e, at); S.keep[key] = { pic, ...measure(pic) }; } return S.keep[key]; };
      const views = [get(0, WHERE[0]), get(P.e / 100, P.at)], less = Math.round((1 - views[1].hard / views[0].hard) * 100);
      D.pair(c, H, [
        { label: 'Every edge hard', good: false, verdict: 'sharp all around', caption: P.map ? 'Red is sharp, blue is soft. Red runs around everything.' : 'The knight looks cut out and glued on. The eye wanders along the outline.' },
        { label: P.e < 20 ? 'Nearly every edge hard' : 'Hard, soft and lost', good: P.e < 20 ? false : P.at === WHERE[0], verdict: P.e < 5 ? 'sharp all around' : `${less}% fewer sharp edges`, caption: P.e < 20 ? 'Still a cut-out.' : P.at === WHERE[0] ? (P.map ? 'The red that is left sits around the lit visor.' : 'The dark side is gone, and you still see a whole helmet. The sharp visor gets the first look.') : 'Now the shoulder is sharp and the face is soft. The picture is about a piece of armor.' },
      ], (x, w, top, base, i) => x.drawImage(P.map ? views[i].map : views[i].pic, 0, top, w, base - top));
    },
  });
})();
