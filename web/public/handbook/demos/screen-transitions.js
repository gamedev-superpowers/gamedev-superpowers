// A robot walks through a field and lands in a fight. The cover between the two places is one gray picture and one number:
// a pixel turns dark once the number passes its shade. The visitor can draw that picture with one stroke.
(() => {
  const { U, define } = window.Demo;
  const W = U.W, H = 400, VIEW = 316, LINE = 250; // VIEW: height of the game screen, LINE: where the ground is
  const MW = 320, MH = 158, EDGE = 0.03; // size of the mask, and its soft border in gray levels
  const SHAPES = ['Swirl', 'Circle', 'Wipe', 'Dissolve'], TURNS = 'Take turns';
  const INK = [20, 10, 36];

  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const fract = (x) => x - Math.floor(x);
  let art;
  const tools = () => {
    if (!art) { const cover = make(MW, MH), gray = make(MW, MH); art = { cover, gray, c: cover.getContext('2d'), g: gray.getContext('2d') }; art.data = art.c.createImageData(MW, MH); }
    return art;
  };

  // The gray picture for a shape: 0 is covered first, 1 last. cx, cy: the point a circle and a swirl close on, in pixels of the mask.
  function paintMask(S, shape, cx, cy) {
    const m = S.mask, far = Math.max(Math.hypot(cx, cy), Math.hypot(MW - cx, cy), Math.hypot(cx, MH - cy), Math.hypot(MW - cx, MH - cy));
    if (shape === 'Drawing') {
      const pts = S.line, n = pts.length; let top = 0; // the order along the stroke, and then outward from it. Worked out for every second pixel.
      for (let y = 0; y < MH; y += 2) for (let x = 0; x < MW; x += 2) {
        let best = 1e9;
        for (let k = 0; k < n; k++) { const v = (k / n) * 110 + Math.max(0, Math.hypot(pts[k][0] / 2 - x, pts[k][1] / 2 - y) - 7) * 2.4; if (v < best) best = v; }
        if (best > top) top = best;
        m[y * MW + x] = m[y * MW + x + 1] = m[(y + 1) * MW + x] = m[(y + 1) * MW + x + 1] = best;
      }
      for (let i = 0; i < m.length; i++) m[i] /= top || 1;
    } else for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      const r = Math.hypot(x - cx, y - cy) / far;
      m[y * MW + x] = shape === 'Wipe' ? (x + (MH - y) * 0.35) / (MW + MH * 0.35)
        : shape === 'Circle' ? 1 - r
        : shape === 'Swirl' ? 0.6 * (1 - r) + 0.4 * fract(Math.atan2(y - cy, x - cx) / (2 * Math.PI) * 4 + r * 2)
        : U.clamp(U.vnoise(x / 20, y / 20, 3) * 0.72 + U.hash(x >> 1, y >> 1, 9) * 0.28, 0, 1);
    }
    const { g } = tools(), img = g.createImageData(MW, MH);
    for (let i = 0; i < m.length; i++) { const v = m[i] * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    g.putImageData(img, 0, 0);
  }

  function field(ctx, S) {
    const cam = S.walk;
    U.world(ctx, 0, 0, W, VIEW, { theme: 'dawn', line: LINE, camera: cam, ground: true, seed: 4 });
    const tuft = (x, y, h, color) => { ctx.fillStyle = color; ctx.beginPath(); for (let i = -2; i <= 2; i++) { const sway = Math.sin(S.t * 2.4 + x * 0.03 + i) * 3; ctx.moveTo(x + i * 6 - 4, y); ctx.lineTo(x + i * 8 + sway, y - h * (1 - Math.abs(i) * 0.14)); ctx.lineTo(x + i * 6 + 4, y); } ctx.fill(); };
    const row = (y, h, color, step, seed) => { const off = ((cam % step) + step) % step, first = Math.floor(cam / step); for (let i = -1; i <= W / step + 1; i++) tuft(i * step - off, y, h * (0.8 + U.hash(first + i, seed) * 0.4), color); };
    row(LINE + 6, 46, '#2f8467', 24, 1);
    U.hero(ctx, 320, LINE + 8, { h: 78, face: 1, run: S.mode === 'play' ? S.t * 9 : 0 });
    row(LINE + 22, 40, '#47a869', 27, 2); row(LINE + 48, 44, '#6cc66f', 31, 3); row(LINE + 74, 46, '#3b9963', 29, 4);
  }

  function fight(ctx, S) {
    U.world(ctx, 0, 0, W, VIEW, { theme: 'castle', line: LINE - 12, camera: 120, ground: true, seed: 2 });
    for (const [x, color] of [[185, '#6fd3cf'], [455, '#ff7547']]) { ctx.fillStyle = color + '55'; ctx.beginPath(); ctx.ellipse(x, LINE + 24, 92, 17, 0, 0, 7); ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke(); }
    const beat = S.t * 4, leap = Math.max(0, Math.sin(S.t * 2.2)) ** 8;
    U.hero(ctx, 185 + leap * 46, LINE + 26, { h: 98, face: 1, sy: 1 + Math.sin(beat) * 0.02 });
    U.hero(ctx, 455 + leap * 12, LINE + 28, { h: 132, face: -1, kind: 'brute', sy: 1 + Math.sin(beat + 1) * 0.025 });
  }

  const center = (S) => (S.at ? [S.at[0] / 2, S.at[1] / 2] : S.place ? [160, 104] : [160, 110]);
  function start(S, P, I) {
    S.mode = 'cover'; S.p = 0; S.swapped = false; S.clock = 0;
    const auto = P.shape === TURNS;
    S.shape = S.line.length > 3 ? 'Drawing' : auto ? SHAPES[S.round % SHAPES.length] : P.shape;
    // While nobody has taken over, every third change shows the mistake.
    S.swapAt = I.auto && S.round % 3 === 1 ? 0.4 : P.swap / 100;
    S.round++; paintMask(S, S.shape, ...center(S)); S.at = null;
  }

  define('screen-transitions', {
    h: H,
    tip: 'Draw on the screen',
    hint: 'Draw one stroke on the screen and let go: the cover follows your stroke. Tap to start a change from that point. Then lower "Swap when covered" and see the trick given away.',
    params: [
      { k: 'shape', label: 'Shape', type: 'select', options: [TURNS, ...SHAPES], v: TURNS },
      { k: 'time', label: 'Time to cover', min: 0.1, max: 2, step: 0.1, v: 0.8, unit: 's' },
      { k: 'swap', label: 'Swap when covered', min: 0, max: 100, step: 5, v: 100, unit: '%' },
      { k: 'load', label: 'Loading takes', min: 0, max: 2, step: 0.1, v: 0.3, unit: 's' },
    ],
    init: (P) => { const S = { t: 0, walk: 0, mode: 'play', wait: 1.5, p: 0, place: 0, round: 0, shape: 'Swirl', mask: new Float32Array(MW * MH), line: [], drawing: false, at: null, swapAt: 1, swapped: false, clock: 0, early: 0, was: P.shape }; paintMask(S, 'Swirl', ...center(S)); return S; },
    update(S, dt, P, I) {
      S.t += dt; S.early = Math.max(0, S.early - dt);
      if (P.shape !== S.was) { S.was = P.shape; S.line = []; if (S.mode === 'play') S.wait = Math.min(S.wait, 0.2); }
      const { mouse } = I;
      if (!I.auto && mouse.clicked && mouse.y < VIEW) { S.drawing = true; S.line = []; S.mode = 'play'; S.p = 0; }
      if (S.drawing) {
        const x = U.clamp(mouse.x, 0, W), y = U.clamp(mouse.y, 0, VIEW), last = S.line[S.line.length - 1];
        if (mouse.down) { if (!last || Math.hypot(x - last[0], y - last[1]) > 9) S.line.push([x, y]); if (S.line.length > 90) S.line = S.line.filter((_, i) => i % 2 === 0); return; }
        S.drawing = false; if (S.line.length <= 3) { S.at = last || [320, 200]; S.line = []; }
        return start(S, P, I);
      }
      const swap = () => { S.place = 1 - S.place; S.swapped = true; if (S.p < 0.97) S.early = 1.3; };
      if (S.mode === 'play') { if (!S.place) S.walk += dt * 95; if ((S.wait -= dt) <= 0) start(S, P, I); return; }
      S.clock += dt;
      if (S.mode === 'cover') {
        S.p = Math.min(1, S.p + dt / P.time);
        if (!S.swapped && S.swapAt < 1 && S.p >= S.swapAt) swap();
        if (S.p >= 1) { S.mode = 'hold'; S.wait = P.load; }
      } else if (S.mode === 'hold') {
        if (!S.swapped) swap();
        if ((S.wait -= dt) <= 0) S.mode = 'reveal';
      } else if ((S.p = Math.max(0, S.p - dt / P.time)) <= 0) { S.mode = 'play'; S.wait = 0.9; }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VIEW); ctx.clip();
      (S.place ? fight : field)(ctx, S);
      const a = tools();
      if (S.p > 0) {
        const d = a.data.data, m = S.mask, reach = S.p * (1 + EDGE);
        for (let i = 0; i < m.length; i++) { const k = i * 4; d[k] = INK[0]; d[k + 1] = INK[1]; d[k + 2] = INK[2]; d[k + 3] = U.clamp((reach - m[i]) / EDGE, 0, 1) * 255; }
        a.c.putImageData(a.data, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(a.cover, 0, 0, W, VIEW); ctx.imageSmoothingEnabled = true;
      }
      if (S.drawing && S.line.length) {
        ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); S.line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineTo(S.line[S.line.length - 1][0] + 0.1, S.line[S.line.length - 1][1]);
        ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 34; ctx.stroke(); ctx.strokeStyle = `rgb(${INK})`; ctx.lineWidth = 26; ctx.stroke();
      }
      if (S.early > 0) {
        ctx.globalAlpha = Math.min(1, S.early * 4); ctx.font = U.font(16, 700); const label = 'Swapped too early', w = ctx.measureText(label).width + 30;
        ctx.fillStyle = '#e23b2e'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 16, w, 32, 16); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, W / 2, 33); ctx.globalAlpha = 1;
      }
      ctx.restore();

      // Below the screen: the gray picture, and how much is covered over time, with a flag where the places are swapped.
      ctx.fillStyle = '#3a2160'; ctx.fillRect(0, VIEW, W, H - VIEW); ctx.fillStyle = '#ffcf6b'; ctx.fillRect(0, VIEW, W, 4);
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(13, VIEW + 14, 124, 62); ctx.drawImage(a.gray, 15, VIEW + 16, 120, 58);
      const x0 = 168, w = W - x0 - 22, all = P.time * 2 + P.load, X = (s) => x0 + (s / all) * w, base = H - 12, top = VIEW + 32;
      const ramp = () => { ctx.beginPath(); ctx.moveTo(X(0), base); ctx.lineTo(X(P.time), top); ctx.lineTo(X(P.time + P.load), top); ctx.lineTo(X(all), base); ctx.closePath(); };
      ramp(); ctx.fillStyle = '#5b3a8c'; ctx.fill();
      const now = S.mode === 'play' ? 0 : S.mode === 'cover' ? S.p * P.time : S.mode === 'hold' ? P.time + P.load - Math.max(0, S.wait) : P.time + P.load + (1 - S.p) * P.time;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, top - 2, X(now) - x0, base - top + 4); ctx.clip(); ramp(); ctx.fillStyle = '#fff3d6'; ctx.fill(); ctx.restore();
      const at = X(Math.min(S.swapAt, 1) * P.time), late = S.swapAt >= 0.97, flag = late ? '#3ecb86' : '#ff5a4e';
      ctx.fillStyle = flag; ctx.fillRect(at - 2, top - 8, 4, base - top + 8);
      const word = (label, x, y, color, align) => { ctx.font = U.font(14, 700); ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color; ctx.fillText(label, x, y); };
      word('swap', at + 7, VIEW + 23, flag, 'left'); word('cover', x0, VIEW + 23, '#d9c6ff', 'left'); word('reveal', x0 + w, VIEW + 23, '#d9c6ff', 'right');
      if (S.mode !== 'play') { ctx.fillStyle = '#ffcf6b'; ctx.fillRect(X(now) - 1.5, top - 4, 3, base - top + 6); U.circle(ctx, X(now), base - S.p * (base - top), 7, '#ffcf6b'); }
    },
  });
})();
