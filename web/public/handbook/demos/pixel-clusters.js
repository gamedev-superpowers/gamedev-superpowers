// Pixel clusters: one horned helmet with the three mistakes of a first sprite, and the same helmet without them.
// Every switch repairs one mistake, so each can be judged alone. The small copies show the size it has in the game.
// needs: pixels
(() => {
  const { U, define, Pixels: P } = window.Demo, { C } = U, { A } = P;
  const N = 54, H = 52, BIG = 4.5;
  const RAMPS = { steel: P.hexes(['#232347', '#3d4a78', '#6480a6', '#9dbccb', '#eef6ea']), horn: P.hexes(['#472a3c', '#835043', '#c08a5a', '#e9c787', '#fff3c9']), gold: P.hexes(['#512a35', '#96532f', '#d8923a', '#f6cf63', '#fff6bd']), dark: P.hexes(['#15122b', '#15122b']), glow: P.hexes(['#ff5a3c', '#ff8a4a', '#ffd06a']) };

  // A horn: a thick line bent along a curve. rough = the edge jumps by a pixel here and there, as a shaky hand draws it.
  const horn = (side, rough) => ({ mat: 'horn', at(x, y) {
    const j = rough ? [0, 1.1, -1, 0.3, 1.2, -0.7, 0, 1][(Math.floor(y / 2) + (side > 0 ? 3 : 0)) & 7] : 0; let best = null, near = 1;
    for (let k = 0; k <= 26; k++) { const t = k / 26, px = 27 + side * (13 + 12.5 * Math.sin(t * 2.15)), py = 27 - t * 25 + Math.sin(t * 3.14) * 5, r = 5 * (1 - t) ** 0.72 + 0.5, u = (x + j - px) / r, v = (y - py) / r, d = u * u + v * v; if (d < near) { near = d; best = [u, v, Math.sqrt(1 - d)]; } }
    return best; }, dim: (_, y) => (Math.floor((y + 1) / 4) % 2 && y > 9 ? 0.12 : 0) });
  function helmet(rough) {
    return P.sculpt(N, H, [horn(-1, rough), horn(1, rough),
      { ...P.ball('steel', 27, 27, 15, 16.5, { cut: (_, y) => y < 36 }) }, P.plate('steel', [[12, 33], [25, 35], [25, 50], [20, 50], [13, 43]], [-0.5, 0.1, 1], { edge: 2 }), P.plate('steel', [[42, 33], [29, 35], [29, 50], [34, 50], [41, 43]], [0.55, 0.15, 1], { edge: 2 }),
      P.plate('dark', [[15, 31], [39, 31], [38, 36], [29, 38.5], [29, 49], [25, 49], [25, 38.5], [16, 36]], [0, 0, 1], { level: 0 }), P.dots('glow', 18, 33, ['1221']), P.dots('glow', 32, 33, ['1221']),
      P.limb('gold', 12.5, 29.5, 2.1, 27, 31, 2.1), P.limb('gold', 27, 31, 2.1, 41.5, 29.5, 2.1), P.plate('gold', [[24.5, 11], [29.5, 11], [30.5, 30], [27, 41], [23.5, 30]], [-0.25, -0.1, 1], { edge: 1.8 }), P.dots('glow', 25, 22, ['.11.', '1221', '1221', '0110', '.00.'])]);
  }
  // Pillow shading: the step comes from the distance to the outline, and the lamp is forgotten.
  function pillow(s) {
    const far = new Float32Array(N * H); let most = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < N; x++) { const at = y * N + x; if (!s.mat[at]) continue; let d = 1; while (d < 12 && [[d, 0], [-d, 0], [0, d], [0, -d], [d * 0.7, d * 0.7], [-d * 0.7, d * 0.7], [d * 0.7, -d * 0.7], [-d * 0.7, -d * 0.7]].every(([i, j]) => s.mat[Math.round(y + j) * N + Math.round(x + i)] === s.mat[at])) d++; far[at] = d; most[s.mat[at]] = Math.max(most[s.mat[at]] || 0, d); }
    return Int8Array.from(far, (d, at) => (!s.mat[at] ? -1 : s.fix[at] >= 0 ? s.fix[at] : Math.min(4, Math.floor(((d - 1) / (most[s.mat[at]] - 0.9)) * 5))));
  }
  const AROUND = [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1];
  function tidy(s, v) { // what an artist does at the end: a pixel that belongs to no group joins the one beside it
    for (let pass = 0; pass < 3; pass++) for (let at = 0; at < v.length; at++) {
      if (v[at] < 0 || s.fix[at] >= 0) continue; const same = AROUND.filter((k) => s.mat[at + k] === s.mat[at]).map((k) => v[at + k]);
      if (same.length && !same.includes(v[at])) v[at] = same.sort((a, b) => same.filter((n) => n === b).length - same.filter((n) => n === a).length)[0];
    }
  }
  function draw(light, clean, calm) {
    const s = helmet(!clean), v = light ? P.steps(s, { light: [-0.62, -0.72, 0.4], wrap: 0.22, curve: 1.35 }) : pillow(s);
    if (light) tidy(s, v);
    if (!calm) for (let at = 0; at < v.length; at++) if (v[at] >= 0 && s.fix[at] < 0 && A.hash(at % N, Math.floor(at / N), 6) > 0.9) v[at] = U.clamp(v[at] + (A.hash(at, 1, 2) > 0.5 ? 2 : -2), 0, 4); // single pixels strewn about to look like texture
    return P.paint(s, v, RAMPS);
  }
  const lonely = (cv) => { // pixels that share their color with none of their eight neighbors
    const d = new Uint32Array(cv.getContext('2d').getImageData(0, 0, N, H).data.buffer); let n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < N - 1; x++) { const at = y * N + x; if (d[at] >>> 24 && !AROUND.some((k) => d[at + k] === d[at])) n++; } return n; };
  define('pixel-clusters', {
    h: 372, fidelity: 'live-sim',
    hint: 'Turn off one switch at a time and look at the small helmets first: they are the size you would see in a game. Then find the same fault in the large one.',
    params: [{ k: 'light', label: 'Shade from one light', type: 'bool', v: true }, { k: 'clean', label: 'Even steps along the horns', type: 'bool', v: true }, { k: 'calm', label: 'No lonely pixels', type: 'bool', v: true }],
    init: () => ({ kept: {} }), update() {},
    draw(ctx, S, Q, _, h) {
      const get = (...o) => (S.kept[o] ||= (() => { const cv = draw(...o); return { cv, n: lonely(cv) }; })()), views = [get(false, false, false), get(Q.light, Q.clean, Q.calm)];
      const left = [!Q.light && 'pillow shading', !Q.clean && 'dented horns', !Q.calm && 'noise'].filter(Boolean);
      U.clear(ctx, h);
      U.pair(ctx, h, [
        { label: 'first try', good: false, verdict: `${views[0].n} lonely pixels`, caption: 'bright in the middle and dark all around, so the steel looks like a pillow' },
        { label: left.length ? `still there: ${left.join(', ')}` : 'big clusters, one light', good: !left.length, verdict: `${views[1].n} lonely ${views[1].n === 1 ? 'pixel' : 'pixels'}`, caption: 'same colors and same size: only the grouping of the pixels changed' },
      ], (c, w, top, bottom, i) => {
        c.fillStyle = '#d9a77c'; c.fillRect(0, top, w, bottom - top); // a warm, flat ground, so the outline can be judged
        c.fillStyle = '#c38f6a'; c.beginPath(); c.ellipse(134, bottom - 24, 92, 11, 0, 0, 7); c.fill();
        P.blit(c, views[i].cv, 12, top + 26, N * BIG);
        P.blit(c, views[i].cv, 262, top + 52, N); P.blit(c, views[i].cv, 262, top + 132, N);
        c.fillStyle = '#2a2140'; c.fillRect(256, top + 184, 64, 74); P.blit(c, views[i].cv, 262, top + 194, N);
      });
    },
  });
})();
