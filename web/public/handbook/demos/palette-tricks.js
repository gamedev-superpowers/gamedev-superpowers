// Palette tricks: one goblin at the lava, stored as a number per pixel. A second table of colors turns it into an ice goblin at a waterfall,
// and turning four entries of the table around makes the lava fall without drawing a new frame.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P;
  const W = 160, H = 112;
  // 0 ink, 1-3 rock, 4-7 skin, 8-9 cloth, 10 bone, 11 metal, 12-15 what falls, from dark to light
  const TABLES = {
    Goblin: ['#1a1020', '#36222f', '#5a3638', '#8d5744', '#23502f', '#3f8038', '#79b243', '#cfe372', '#8c2536', '#dc4b3e', '#f8ecc4', '#e7a83c', '#a32b1f', '#e25522', '#ff9a2e', '#ffe377'],
    'Ice goblin': ['#0f1230', '#1f2b52', '#35507c', '#6c93b4', '#34407e', '#5573b8', '#8db8e0', '#e2f4f6', '#5c2f86', '#a65cc2', '#f3f6ee', '#c9d4e4', '#1f5fa8', '#3493cf', '#74cdea', '#dcfaff'],
    'Poison goblin': ['#150f24', '#2f2440', '#4d3a57', '#7e6476', '#6b1f54', '#a8346a', '#e36a80', '#ffc4a0', '#1b5a5e', '#2fa08a', '#f4efcf', '#d8c04a', '#2c6a26', '#57a52c', '#a5db3a', '#eeff9a'],
  };
  const MAP = { ink: [0, 0], skin: [4, 5, 6, 7], cloth: [8, 8, 9, 9], bone: [2, 3, 10, 10], metal: [2, 11, 11, 10], club: [2, 3, 3, 11], eye: [11, 11, 10] };

  function goblin(t) {
    const b = Math.round(Math.sin(t) * 0.9), x = 58, y = 40 + b, ear = b * 1.5;
    const s = P.sculpt(W, H, [
      P.limb('skin', x - 7, 82, 4.2, x - 10, 93, 3.6), P.limb('skin', x + 8, 82, 4.2, x + 12, 93, 3.6), P.ball('skin', x - 13, 95.5, 7, 3.4), P.ball('skin', x + 15, 95.5, 7, 3.4),
      P.limb('club', x + 32, 59 + b, 2.2, x + 45, 32 + b, 6.5), ...[[41, 27], [50, 31], [37, 35], [47, 40]].map(([i, j]) => P.ball('bone', x + i, j + b, 1.7)),
      P.ball('cloth', x, 73, 15, 14), P.plate('cloth', [[x - 14, 78], [x + 14, 78], [x + 17, 89], [x + 8, 86], [x + 3, 91], [x - 4, 86], [x - 9, 90], [x - 16, 86]], [-0.1, 0.25, 1], { edge: 2 }), P.limb('metal', x - 14.5, 78, 1.9, x + 14.5, 78, 1.9), P.ball('bone', x, 78, 3.2),
      P.limb('skin', x - 13, 66 + b, 4.2, x - 22, 76 + b, 3.6), P.limb('skin', x - 22, 76 + b, 3.6, x - 17, 84 + b, 3.2), P.ball('skin', x - 16, 85 + b, 4),
      P.limb('skin', x + 13, 65 + b, 4.4, x + 25, 68 + b, 3.8), P.limb('skin', x + 25, 68 + b, 3.8, x + 31, 60 + b, 3.3), P.ball('skin', x + 32, 59 + b, 4.4),
      P.plate('skin', [[x - 15, y + 4], [x - 47, y - 9 - ear], [x - 38, y + 3 - ear * 0.5], [x - 14, y + 15]], [-0.25, -0.35, 1], { edge: 3 }), P.plate('cloth', [[x - 18, y + 6], [x - 39, y - 4 - ear], [x - 18, y + 11]], [0.3, 0.5, 1]),
      P.plate('skin', [[x + 15, y + 4], [x + 47, y - 9 - ear], [x + 38, y + 3 - ear * 0.5], [x + 14, y + 15]], [0.3, -0.2, 1], { edge: 3 }), P.plate('cloth', [[x + 18, y + 6], [x + 39, y - 4 - ear], [x + 18, y + 11]], [0.5, 0.6, 1]),
      P.ball('skin', x, y + 4, 20, 16.5), P.ball('skin', x, y + 13, 15, 10.5),
      P.ball('ink', x - 9, y + 2, 6.2, 5.4, { level: 0 }), P.ball('ink', x + 9, y + 2, 6.2, 5.4, { level: 0 }), P.ball('eye', x - 8.6, y + 2.6, 4.6, 3.8, { level: 1 }), P.ball('eye', x + 8.6, y + 2.6, 4.6, 3.8, { level: 1 }), P.dots('ink', x - 8, y + 1, ['00', '00', '00', '00']), P.dots('ink', x + 7, y + 1, ['00', '00', '00', '00']), P.dots('eye', x - 11, y, ['22', '2.']), P.dots('eye', x + 5, y, ['22', '2.']),
      P.limb('skin', x - 17, y - 4, 2.4, x - 4, y - 1, 2.6), P.limb('skin', x + 17, y - 4, 2.4, x + 4, y - 1, 2.6), P.limb('skin', x, y + 4, 3.2, x - 2, y + 11, 4.3),
      P.dots('ink', x - 11, y + 16, ['0.....................0', '00...................00', '.000000000000000000000.', '..0000000000000000000..', '....000000000000000....']), P.dots('bone', x - 8, y + 17, ['.22....22...22...', '.22.........22...']), P.plate('bone', [[x - 9, y + 19], [x - 6, y + 12], [x - 4, y + 19]], [-0.3, 0, 1], { level: 2 }), P.plate('bone', [[x + 5, y + 19], [x + 8, y + 12], [x + 10, y + 19]], [-0.3, 0, 1], { level: 2 })]);
    return { s, v: P.steps(s, { count: 4, light: [0.35, -0.7, 0.62], wrap: 0.3, curve: 1.1, rim: 'all' }) };
  }
  // The cave as numbers. The fall is an ordered gradient that runs down, or turning the table would only flicker.
  function cave() {
    const px = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const at = y * W + x, d = P.BAYER[(y & 3) * 4 + (x & 3)] / 16, bend = Math.sin(y * 0.11) * 2.5, fall = x > 113 + bend && x < 142 + bend * 0.5, pool = y > 98 + Math.sin(x * 0.2) * 0.8;
      const warm = Math.max(0, 1 - Math.hypot(x - 128, (y - 70) * 0.8) / 78), strata = A.noise(x * 0.055 + 3, y * 0.11, 3) * 1.6 + A.noise(x * 0.2, y * 0.25, 8) * 0.7;
      let v = strata + warm * 1.9 - 0.75 + (d - 0.5) * 0.5;
      const ledge = y > 94 + Math.sin(x * 0.17) * 1.4 && x < 101 + Math.sin(y * 0.6) * 2; if (ledge) v = y < 97.5 + Math.sin(x * 0.17) * 1.4 ? 3 : 1.2 + d * 0.9 - (y - 97) * 0.07 + warm;
      px[at] = U.clamp(Math.floor(v), 0, 3);
      const fang = (cx, len, wide) => { const k = Math.abs(x - cx) / wide; if (y < len * (1 - k)) px[at] = x > cx + wide * 0.25 ? 3 : x > cx - wide * 0.3 ? 2 : 1; }; fang(14, 34, 9); fang(33, 20, 6); fang(92, 27, 8); fang(104, 42, 6.5); fang(153, 52, 10);
      if (fall && !ledge) { const edge = Math.min(x - 113 - bend, 142 + bend * 0.5 - x); px[at] = edge < 1.5 ? 12 : 12 + ((((Math.floor((y + Math.sin(x * 0.9) * 3.2 + A.hash(x, 2) * 2) / 3) % 4) + 4) % 4) ^ 3); }
      else if (pool && !ledge) px[at] = 12 + (((Math.floor((Math.abs(x - 128) * 0.55 + (y - 98) * 1.3) / 3) % 4) + 4) % 4 ^ 3);
      if (!ledge && y > 94 && y < 100 && Math.abs(x - 128) < 17 && A.hash(x, y, 4) > 0.45) px[at] = 15;
    }
    for (let y = 95; y < 100; y++) for (let x = 36; x < 84; x++) if (Math.hypot((x - 60) / 24, (y - 97) / 2.6) < 1) px[y * W + x] = 0;
    return px;
  }
  let back;
  function picture(t) {
    const px = new Uint8Array(back ||= cave()), { s, v } = goblin(t);
    for (let at = 0; at < v.length; at++) if (v[at] >= 0) { const list = MAP[s.mat[at]]; px[at] = list[Math.min(list.length - 1, v[at])]; }
    return px;
  }
  const frames = [], draw = (px, colors, cv) => { const c = cv.getContext('2d'), image = c.createImageData(W, H), rgb = colors.map(A.parseHex); px.forEach((k, at) => { image.data[at * 4] = rgb[k][0]; image.data[at * 4 + 1] = rgb[k][1]; image.data[at * 4 + 2] = rgb[k][2]; image.data[at * 4 + 3] = 255; }); c.putImageData(image, 0, 0); };
  define('palette-tricks', {
    h: 308, fidelity: 'live-sim', tip: 'Point at a color to find every pixel that uses it',
    hint: 'Both sides read the same numbers, and only the table under each picture differs. Point at a color of the table to see what it paints. Set the speed to 0 and the fall stands still: the four underlined colors were doing all of its motion.',
    params: [{ k: 'who', label: 'Table on the right', type: 'select', options: Object.keys(TABLES), v: 'Ice goblin' }, { k: 'rate', label: 'Turning speed', min: 0, max: 16, step: 1, v: 8, unit: ' colors/s' }],
    init: () => ({ t: 0, views: [A.surface(W, H), A.surface(W, H)] }),
    update(S, dt) { S.t += dt; },
    draw(ctx, S, Q, _, h, I) {
      const m = I?.mouse, hover = m?.inside && m.y >= 252 && m.y < 282 ? Math.floor((m.x % 320) / 20) : -1, k = Math.floor(S.t * 3) % 8, px = (frames[k] ||= picture((k / 8) * Math.PI * 2)), turn = Math.floor(S.t * Q.rate);
      U.clear(ctx, h);
      U.pair(ctx, h, [
        { label: 'the drawing with its own table', verdict: '16 colors, one number per pixel', caption: hover >= 0 ? `color ${hover} paints everything that stays lit` : 'the numbers are drawn once' },
        { label: Q.who === 'Goblin' ? 'the same table' : `same drawing, ${Q.who.toLowerCase()} table`, good: true, verdict: 'not one pixel redrawn', caption: 'a new enemy for the price of 16 colors' },
      ], (c, w, top, _b, i) => {
        const base = TABLES[i ? Q.who : 'Goblin'], now = base.map((col, j) => (j < 12 ? col : base[12 + ((((j - 12 + turn) % 4) + 4) % 4)])), shown = now.map((col, j) => (hover < 0 || hover === j ? col : U.mix(col, '#101112', 0.82)));
        draw(px, shown, S.views[i]); P.blit(c, S.views[i], 0, top, w);
        now.forEach((col, j) => { c.fillStyle = col; c.fillRect(j * 20 + 1, 257, 18, 16); if (hover === j || (j > 11 && Q.rate)) { c.fillStyle = hover === j ? C.ink : C.accent; c.fillRect(j * 20 + 1, 275, 18, 3); } });
      });
    },
  });
})();
