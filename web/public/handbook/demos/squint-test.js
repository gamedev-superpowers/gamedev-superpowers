// A small submarine meets a big fish, painted twice with the same shapes and other values. Squinting blurs both alike.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const H = 384, PW = 320, PH = H - 56, VIEWS = ['Squint', 'Shrink to 64 px', 'Gray'];
  // Same shapes in both. Each color is [lightness, chroma, hue], first for the weak version and then for the strong one.
  const TONES = {
    top: [[0.52, 0.08, 205], [0.5, 0.09, 215]], glow: [[0.55, 0.075, 195], [0.88, 0.075, 185]], deep: [[0.45, 0.07, 215], [0.27, 0.065, 235]],
    far: [[0.56, 0.07, 190], [0.62, 0.08, 200]], fish: [[0.5, 0.075, 205], [0.2, 0.05, 262]], belly: [[0.57, 0.07, 195], [0.29, 0.06, 255]], fin: [[0.45, 0.075, 200], [0.16, 0.05, 265]],
    tooth: [[0.68, 0.04, 190], [0.95, 0.02, 95]], eye: [[0.66, 0.08, 150], [0.9, 0.16, 100]], mouth: [[0.4, 0.07, 200], [0.31, 0.13, 15]], lure: [[0.72, 0.07, 120], [0.97, 0.09, 105]],
    sub: [[0.6, 0.09, 110], [0.86, 0.17, 88]], subDark: [[0.5, 0.08, 120], [0.68, 0.16, 68]], glass: [[0.5, 0.06, 200], [0.3, 0.06, 240]],
    coral: [[0.77, 0.19, 12], [0.19, 0.06, 285]], weed: [[0.85, 0.19, 128], [0.16, 0.05, 250]], sand: [[0.72, 0.08, 75], [0.23, 0.05, 250]], small: [[0.86, 0.17, 65], [0.55, 0.08, 205]],
  };
  const SKIN = [[150, 126], [190, 84], [246, 74], [292, 100], [316, 150], [306, 206], [262, 236], [206, 234], [162, 212], [176, 182], [196, 168], [172, 152]];
  function scene(c, k) {
    const T = (n, a) => css(TONES[n][k], a);
    c.fillStyle = U.radial(c, 176, 112, 290, [[0, T('glow')], [0.36, css(U.mix(TONES.glow[k], TONES.top[k], 0.55))], [0.68, T('top')], [1, T('deep')]]); c.fillRect(0, 0, PW, PH);
    for (let i = 0; i < 5; i++) { const x = 60 + i * 56; U.poly(c, [[x, -5], [x + 22, -5], [x - 30 + i * 8, 250], [x - 74 + i * 8, 250]], T('glow', 0.16)); }
    // rocks far away
    U.spline(c, [[-20, PH], [-10, 190], [26, 170], [52, 206], [88, 226], [120, 268], [150, PH]], { fill: T('far', 0.75) }); U.spline(c, [[210, PH], [248, 264], [290, 252], [340, 262], [340, PH]], { fill: T('far', 0.75) });
    for (let i = 0; i < 9; i++) { const x = 26 + (i % 3) * 21 + U.hash(i, 1) * 9, y = 44 + Math.floor(i / 3) * 15 + U.hash(i, 2) * 8; c.fillStyle = T('small'); c.beginPath(); c.ellipse(x, y, 6.5, 3.2, 0.1, 0, 7); c.fill(); U.poly(c, [[x - 5, y], [x - 11, y - 4], [x - 11, y + 4]], T('small')); }
    // the fish: fins, body, mouth, teeth, eye, lure
    U.poly(c, [[300, 138], [340, 92], [334, 156], [342, 222], [300, 184]], T('fin')); U.spline(c, [[214, 82], [236, 44], [262, 62], [286, 56], [290, 104]], { fill: T('fin'), tension: 0.3 });
    U.spline(c, SKIN, { fill: T('fish'), tension: 0.42 });
    c.save(); U.spline(c, SKIN, { tension: 0.42 }); c.clip(); c.fillStyle = T('belly'); c.beginPath(); c.ellipse(222, 244, 86, 40, -0.1, 0, 7); c.fill(); c.restore();
    U.spline(c, [[148, 130], [200, 142], [236, 166], [214, 192], [160, 214], [176, 184], [194, 168], [174, 150]], { fill: T('mouth'), tension: 0.3 });
    for (let i = 0; i < 6; i++) { const u = i / 5, x = lerp(154, 226, u), y = lerp(128, 154, u); U.poly(c, [[x - 5, y], [x + 6, y + 3], [x + 1, y + lerp(26, 9, u)]], T('tooth')); const X = lerp(166, 224, u), Y = lerp(214, 188, u); U.poly(c, [[X - 5, Y], [X + 6, Y - 2], [X, Y - lerp(24, 8, u)]], T('tooth')); }
    U.circle(c, 226, 112, 11.5, T('eye')); U.circle(c, 223, 113, 5, T('fin')); U.line(c, 209, 99, 240, 103, T('fin'), 5);
    U.spline(c, [[232, 158], [252, 168], [272, 196], [250, 200], [234, 184]], { fill: T('fin') });
    c.strokeStyle = T('fin'); c.lineWidth = 4; c.beginPath(); c.moveTo(222, 78); c.quadraticCurveTo(196, 16, 142, 52); c.stroke(); if (k) { c.fillStyle = U.radial(c, 141, 60, 40, [[0, T('lure', 0.9)], [1, T('lure', 0)]]); c.fillRect(98, 18, 86, 86); } U.circle(c, 141, 60, 8.5, T('lure'));
    // the submarine
    c.save(); c.translate(72, 172); c.rotate(-0.14); U.poly(c, [[-34, -3], [-46, -13], [-46, 15], [-34, 6]], T('subDark')); c.fillStyle = T('sub'); c.beginPath(); c.roundRect(-13, -28, 22, 16, 5); c.fill(); U.line(c, 0, -28, 0, -38, T('sub'), 3.5); U.line(c, 0, -38, 9, -38, T('sub'), 3.5);
    c.beginPath(); c.ellipse(0, 1, 37, 18, 0, 0, 7); c.fill(); c.save(); c.clip(); c.fillStyle = T('subDark'); c.beginPath(); c.ellipse(-4, 20, 42, 16, 0, 0, 7); c.fill(); c.restore(); for (const x of [-15, 1]) { U.circle(c, x, 0, 6.2, T('subDark')); U.circle(c, x, 0, 4.4, T('glass')); } U.circle(c, 23, 0, 9.5, T('glass')); c.restore();
    for (let i = 0; i < 7; i++) U.circle(c, 20 - (i % 3) * 7, 158 - i * 15, 2 + (i % 3), null, T('small'), 1.5);
    // what frames the picture: sand, weed and coral close to us
    c.fillStyle = T('sand'); c.beginPath(); c.moveTo(0, 290); c.quadraticCurveTo(70, 268, 160, 296); c.quadraticCurveTo(240, 312, PW, 282); c.lineTo(PW, PH); c.lineTo(0, PH); c.fill();
    for (let i = 0; i < 6; i++) { const x = 8 + i * 9, h = 66 + U.hash(i, 9) * 60; c.strokeStyle = T('weed'); c.lineWidth = 6 - i * 0.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 306); c.bezierCurveTo(x - 14, 306 - h * 0.35, x + 16, 306 - h * 0.65, x - 2 + i * 2, 306 - h); c.stroke(); }
    const branch = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; U.line(c, x, y, X, Y, T('coral'), w); if (l > 9) { branch(X, Y, a - 0.5, l * 0.74, w * 0.78); branch(X, Y, a + 0.42, l * 0.72, w * 0.78); } };
    branch(284, 312, -1.75, 25, 9); branch(238, 318, -1.4, 17, 7);
  }

  const plain = {}, LOW = 80;
  function art(k) { if (!plain[k]) { plain[k] = U.surface(PW * 2, PH * 2); const c = plain[k].getContext('2d'); c.scale(2, 2); scene(c, k); } return plain[k]; }
  // Where the picture is loudest: blurred a little minus blurred a lot, on lightness, and on color unless the picture is gray.
  // A common first model of what draws the eye.
  const peaks = {};
  function peak(k, gray) {
    if (peaks[`${k}${gray}`]) return peaks[`${k}${gray}`];
    const h = Math.round(LOW * PH / PW), c = U.surface(LOW, h).getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(art(k), 0, 0, LOW, h);
    const px = c.getImageData(0, 0, LOW, h).data, lab = Array.from({ length: LOW * h }, (_, i) => U.toOk(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]));
    const soft = (src, s) => { const r = Math.ceil(s * 2.5), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), run = (a, dx, dy) => a.map((_, i) => { const x = i % LOW, y = Math.floor(i / LOW); let t = 0, m = 0; for (let q = -r; q <= r; q++) { const X = clamp(x + q * dx, 0, LOW - 1), Y = clamp(y + q * dy, 0, h - 1); t += a[Y * LOW + X] * w[q + r]; m += w[q + r]; } return t / m; }); return run(run(src, 1, 0), 0, 1); };
    const sum = new Float32Array(LOW * h); for (const q of gray ? ['L'] : ['L', 'a', 'b']) { const v = Float32Array.from(lab, (o) => o[q]), a = soft(v, 2), b = soft(v, 9); a.forEach((z, i) => { sum[i] += (z - b[i]) ** 2; }); }
    let at = 0; sum.forEach((d, i) => { const x = i % LOW, y = Math.floor(i / LOW); if (x > 2 && y > 2 && x < LOW - 3 && y < h - 3 && d > sum[at]) at = i; });
    const x = ((at % LOW) + 0.5) * PW / LOW, y = (Math.floor(at / LOW) + 0.5) * PW / LOW;
    return (peaks[`${k}${gray}`] = { x, y, name: x < 64 && y > 186 ? 'the weed' : x > 215 && y > 238 ? 'the coral' : y > 262 ? 'the sand' : x < 120 && y < 110 ? 'the little fish' : x < 122 ? 'the submarine' : 'the big fish' });
  }

  define('squint-test', {
    h: H,
    hint: 'Move the slider up, or half close your own eyes. Ask two questions. Can you still tell where the fight is? And does your eye land on it? Then see what is left when a store shrinks the picture to 64 pixels.',
    params: [{ k: 'b', label: 'Squint', min: 0, max: 100, step: 5, v: 0, unit: '%' }, { k: 'view', label: 'Look with', type: 'select', options: VIEWS, v: 'Squint' }],
    init: () => ({ t: 0, b: 0, mem: [U.surface(PW * 2, PH * 2), U.surface(PW * 2, PH * 2)], keys: ['', ''] }),
    update(S, dt, P, I) { S.t += dt; const u = S.t % 7, to = P.b || !I.auto || P.view !== 'Squint' ? P.b / 100 : U.smooth(1.4, 2.6, u) * (1 - U.smooth(5.6, 6.6, u)); S.b += (to - S.b) * Math.min(1, dt * 9); if (S.b < 0.01 && !to) S.b = 0; },
    draw(c, S, P) {
      const px = S.b * 13, tiny = P.view === VIEWS[1], on = S.b > 0.55 || tiny, spot = [0, 1].map((k) => peak(k, P.view === 'Gray')), fight = / (big|sub)/.test(spot[0].name);
      D.pair(c, H, [
        { label: 'Every part has its say', good: false, verdict: on ? `loudest: ${spot[0].name}` : 'eyes open: a lot to like', caption: on ? (fight ? 'Even the loudest spot is faint. The fight has sunk into the water.' : 'The fish and the submarine sink into the water, and something that does not matter wins.') : 'Everything is well drawn. Now squint.' },
        { label: 'Only the fight is loud', good: true, verdict: on ? `loudest: ${spot[1].name}` : 'eyes open: the same things', caption: on ? 'Dark fish, pale water, one yellow spot. The story survives without a single detail.' : 'The same shapes in the same places, with planned values.' },
      ], (x, w, top, base, i) => {
        const key = `${px.toFixed(1)}|${P.view}`, mem = S.mem[i];
        if (S.keys[i] !== key) {
          S.keys[i] = key; const m = mem.getContext('2d'); m.setTransform(1, 0, 0, 1, 0, 0); m.filter = `${P.view === 'Gray' ? 'grayscale(1) ' : ''}${px > 0.3 ? `blur(${px * 2}px)` : ''}`.trim() || 'none';
          if (tiny) { const s = U.surface(64, Math.round(64 * PH / PW)), sc = s.getContext('2d'); sc.imageSmoothingQuality = 'high'; sc.drawImage(art(i), 0, 0, s.width, s.height); m.imageSmoothingEnabled = false; m.drawImage(s, 0, 0, PW * 2, PH * 2); m.imageSmoothingEnabled = true; }
          else { const e = px * 4; m.drawImage(art(i), -e, -e, PW * 2 + e * 2, PH * 2 + e * 2); }
          m.filter = 'none';
        }
        x.drawImage(mem, 0, top, w, base - top);
        if (on) { const p = spot[i], pulse = 1 + Math.sin(S.t * 5) * 0.05; x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.setLineDash([7, 6]); x.beginPath(); x.arc(clamp(p.x, 30, w - 30), top + clamp(p.y, 30, PH - 30), 27 * pulse, 0, 7); x.stroke(); x.setLineDash([]); U.tag(x, 'loudest spot', clamp(p.x, 52, w - 52), top + clamp(p.y, 30, PH - 30) + (p.y > PH / 2 ? -42 : 42), { align: 'center', max: w, size: 12 }); }
      });
    },
  });
})();
