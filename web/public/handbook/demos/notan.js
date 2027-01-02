// A traveller, a dead tree and a giant crow, painted twice with the same shapes. Cut to two values, one holds together.
// needs: artkit
(() => {
  const { U: D, define } = window.Demo, { U } = window.ArtKit, { clamp, lerp, css } = U;
  const H = 384, PW = 320, PH = H - 56, VIEWS = ['Two values', 'Three values', 'Full picture'];
  // Lightness of every part, first scattered and then joined. Hue and shape stay the same.
  const L = {
    sky: [0.7, 0.86], low: [0.66, 0.77], sun: [0.97, 0.97], cloud: [0.36, 0.79], hill: [0.8, 0.68], hill2: [0.4, 0.6], ground: [0.72, 0.24], path: [0.34, 0.33], tree: [0.3, 0.2], bark: [0.82, 0.25], crow: [0.45, 0.15], wing: [0.74, 0.2], beak: [0.9, 0.3], stone: [0.3, 0.27], stoneTop: [0.88, 0.33], coat: [0.84, 0.22], hat: [0.3, 0.17], grass: [0.33, 0.19], leaf: [0.34, 0.74], sign: [0.86, 0.26],
  };
  const HUE = { sky: [0.075, 78], low: [0.1, 62], sun: [0.05, 95], cloud: [0.07, 55], hill: [0.07, 60], hill2: [0.07, 45], ground: [0.05, 30], path: [0.055, 40], tree: [0.045, 20], bark: [0.06, 50], crow: [0.045, 280], wing: [0.05, 265], beak: [0.1, 60], stone: [0.035, 300], stoneTop: [0.04, 70], coat: [0.11, 28], hat: [0.05, 20], grass: [0.06, 60], leaf: [0.12, 35], sign: [0.06, 65] };
  const TREE = [[206, 330], [216, 270], [210, 214], [192, 168], [158, 138], [126, 126], [160, 130], [196, 152], [212, 176], [214, 124], [196, 84], [200, 82], [224, 118], [230, 166], [252, 138], [296, 118], [322, 98], [322, 110], [290, 134], [256, 160], [246, 204], [252, 262], [272, 330]];
  function scene(c, k) {
    const T = (n, a) => css([L[n][k], ...HUE[n]], a);
    c.fillStyle = U.grad(c, 0, 0, 0, 250, [[0, T('sky')], [1, T('low')]]); c.fillRect(0, 0, PW, PH); U.circle(c, 128, 150, 76, T('sun'));
    for (const [x, y, w] of [[48, 44, 62], [250, 58, 54], [92, 88, 42], [296, 182, 44], [20, 128, 40]]) { c.fillStyle = T('cloud'); c.beginPath(); c.roundRect(x - w, y - 5, w * 2, 10, 5); c.roundRect(x - w * 0.5, y - 13, w, 12, 6); c.fill(); }
    c.fillStyle = T('hill'); c.beginPath(); c.moveTo(0, 228); c.quadraticCurveTo(60, 176, 120, 214); c.quadraticCurveTo(200, 250, PW, 196); c.lineTo(PW, PH); c.lineTo(0, PH); c.fill();
    c.fillStyle = T('hill2'); c.beginPath(); c.moveTo(0, 250); c.quadraticCurveTo(90, 212, 170, 246); c.quadraticCurveTo(240, 262, PW, 232); c.lineTo(PW, PH); c.lineTo(0, PH); c.fill();
    c.fillStyle = T('ground'); c.beginPath(); c.moveTo(0, 268); c.bezierCurveTo(70, 252, 150, 272, 220, 262); c.quadraticCurveTo(280, 254, PW, 262); c.lineTo(PW, PH); c.lineTo(0, PH); c.fill();
    U.poly(c, [[30, PH], [74, 290], [84, 270], [92, 270], [96, 292], [110, PH]], T('path'));
    for (let i = 0; i < 13; i++) { const x = 118 + U.hash(i, 3) * 200, y = 70 + U.hash(i, 4) * 130; c.fillStyle = T('leaf'); c.save(); c.translate(x, y); c.rotate(i); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 7); c.fill(); c.restore(); }
    // tree, with light patches on the bark
    U.spline(c, TREE, { fill: T('tree'), tension: 0.35 }); for (const [x, y, r] of [[226, 206, 12], [232, 250, 15], [222, 150, 8], [236, 292, 13]]) { c.fillStyle = T('bark'); c.beginPath(); c.ellipse(x, y, r * 0.45, r, 0.1, 0, 7); c.fill(); }
    // the crow on the long branch
    U.poly(c, [[232, 118], [296, 150], [314, 190], [286, 170], [286, 188], [262, 160]], T('crow')); U.spline(c, [[168, 58], [196, 46], [226, 56], [262, 88], [280, 126], [250, 134], [216, 122], [198, 94], [186, 78]], { fill: T('crow') });
    U.spline(c, [[214, 76], [250, 92], [284, 130], [298, 164], [262, 148], [228, 120]], { fill: T('wing') }); U.poly(c, [[180, 54], [142, 70], [140, 80], [176, 76]], T('beak')); U.circle(c, 192, 62, 4.2, k ? T('sun') : T('beak')); for (const x of [236, 250]) U.line(c, x, 128, x + 4, 152, T('crow'), 4);
    // stones, a sign and grass
    for (const [x, y, r] of [[150, 300, 20], [186, 314, 13], [26, 302, 17], [292, 300, 22], [128, 318, 11]]) { c.fillStyle = T('stone'); c.beginPath(); c.ellipse(x, y, r, r * 0.66, 0, 0, 7); c.fill(); c.fillStyle = T('stoneTop'); c.beginPath(); c.ellipse(x - r * 0.15, y - r * 0.28, r * 0.68, r * 0.3, 0, 0, 7); c.fill(); }
    U.line(c, 34, 296, 34, 236, T('tree'), 5); U.poly(c, [[14, 232], [50, 232], [60, 242], [50, 252], [14, 252]], T('sign'));
    for (let i = 0; i < 26; i++) { const x = U.hash(i, 21) * PW, y = 284 + U.hash(i, 22) * 44; U.poly(c, [[x - 5, y], [x - 7, y - 13], [x - 1, y - 2], [x + 1, y - 17], [x + 3, y - 2], [x + 8, y - 11], [x + 6, y]], T('grass')); }
    // the traveller
    c.save(); c.translate(90, 286); U.line(c, 19, 2, 24, -58, T('tree'), 3.4); U.poly(c, [[-13, 2], [-15, -14], [-8, -43], [6, -44], [16, -16], [15, 2]], T('coat')); U.poly(c, [[2, -43], [6, -44], [16, -16], [15, 2], [5, 2]], css([clamp(L.coat[k] - 0.07), ...HUE.coat])); U.circle(c, -1, -48, 7.5, T('coat')); U.poly(c, [[-16, -49], [-2, -68], [5, -66], [14, -49]], T('hat')); c.restore();
  }

  const arts = {}, W2 = PW * 2, H2 = PH * 2;
  // The picture with every pixel's lightness, kept so that the threshold can move freely.
  function art(k) { if (!arts[k]) { const pic = U.surface(W2, H2), c = pic.getContext('2d', { willReadFrequently: true }); c.scale(2, 2); scene(c, k); const d = c.getImageData(0, 0, W2, H2).data, v = new Uint8Array(W2 * H2); for (let i = 0; i < v.length; i++) v[i] = U.grey(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])[0]; arts[k] = { pic, v }; } return arts[k]; }
  const DARK = [30, 24, 30], MID = [150, 138, 122], LIGHT = [240, 232, 214];
  // Counts the separate dark shapes larger than a thumbnail-size speck, and how much of the picture is dark.
  function masses(v, cut) {
    const w = 160, h = Math.round(PH / 2), on = new Uint8Array(w * h); let dark = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (v[y * 4 * W2 + x * 4] < cut) { on[y * w + x] = 1; dark++; }
    const stack = []; for (let i = 0; i < on.length; i++) if (on[i]) { let size = 0; stack.push(i); on[i] = 0; while (stack.length) { const q = stack.pop(), x = q % w; size++; for (const [p, ok] of [[q - 1, x], [q + 1, x < w - 1], [q - w, q >= w], [q + w, q < w * (h - 1)]]) if (ok && on[p]) { on[p] = 0; stack.push(p); } } if (size > 12) n++; }
    return { n, share: Math.round(dark / (w * h) * 100) };
  }
  function cutUp(out, { v }, cut, three) { const c = out.getContext('2d'), im = c.createImageData(W2, H2), d = im.data, lo = three ? cut - 42 : cut, hi = three ? cut + 42 : cut; for (let i = 0; i < v.length; i++) { const q = v[i] < lo ? DARK : v[i] < hi ? MID : LIGHT; d[i * 4] = q[0]; d[i * 4 + 1] = q[1]; d[i * 4 + 2] = q[2]; d[i * 4 + 3] = 255; } c.putImageData(im, 0, 0); }

  define('notan', {
    h: H,
    hint: 'Both pictures have the same shapes in the same places. Look only at the dark ones. On the right the crow, the tree, the ground and the traveller have joined. Move the line between dark and light, and look for the place where the picture is clearest.',
    params: [{ k: 't', label: 'Darker than this becomes dark', min: 15, max: 90, step: 1, v: 50, unit: '%' }, { k: 'v', label: 'View', type: 'select', options: VIEWS, v: VIEWS[0] }],
    init: () => ({ t: 0, key: '', out: [U.surface(W2, H2), U.surface(W2, H2)], facts: [] }),
    update(S, dt) { S.t += dt; },
    draw(c, S, P, W, _, I) {
      const cut = Math.round(P.t / 100 * 255), key = `${cut}|${P.v}`; if (S.key !== key) { S.key = key; [0, 1].forEach((k) => { S.facts[k] = masses(art(k).v, cut); if (P.v !== VIEWS[2]) cutUp(S.out[k], art(k), cut, P.v === VIEWS[1]); }); }
      const u = S.t % 8, wipe = P.v === VIEWS[2] ? 0 : I.auto ? U.smooth(0.9, 2.2, u) * (1 - U.smooth(6.8, 7.8, u)) : 1, f = S.facts, good = f[1].n < f[0].n / 2 && f[1].share > 12 && f[1].share < 85;
      const say = (q) => `${q.n} dark ${q.n === 1 ? 'shape' : 'shapes'}, ${q.share}% dark`;
      D.pair(c, H, [
        { label: 'Each thing its own value', good: false, verdict: say(f[0]), caption: wipe < 0.5 ? 'In color it looks rich. Wait for the two values.' : f[0].share > 85 || f[0].share < 12 ? 'Nearly everything fell on one side of the line.' : 'Scraps of dark, all about as important. It reads like camouflage.' },
        { label: 'Darks joined into one', good, verdict: say(f[1]), caption: wipe < 0.5 ? 'The same crow, tree and traveller, with other values.' : f[1].share > 85 ? 'Almost all dark. Move the line back.' : f[1].share < 12 ? 'Almost all light. The picture lost its weight.' : 'One dark shape holds crow, tree and traveller, and the sun lies open between them.' },
      ], (x, w, top, base, i) => { x.drawImage(art(i).pic, 0, top, w, base - top); const y = (base - top) * wipe; if (y > 0) { x.save(); x.beginPath(); x.rect(0, top, w, y); x.clip(); x.drawImage(S.out[i], 0, top, w, base - top); x.restore(); if (wipe < 1) { x.fillStyle = '#fff'; x.fillRect(0, top + y - 1, w, 2); } } });
    },
  });
})();
