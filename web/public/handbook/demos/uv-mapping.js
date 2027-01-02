// UV mapping: a robot head and the flat picture that is its skin. Each side of the head reads the part of the picture inside its outline,
// so a badly placed outline gives a badly drawn face.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const SIZE = 256, BOX = [22, 46, 256], VIEW = [300, 28, 340, 300], HEAD = [1.5, 1.2, 1.2]; // head: wide, tall and deep, in the unit of the scene
  const GOOD = { face: [[10, 14], [160, 14], [160, 134], [10, 134]], side: [[10, 142], [130, 142], [130, 246 + 8], [10, 246 + 8]] };
  const FAULTS = {
    'Placed well': GOOD,
    'Face squeezed in': { ...GOOD, face: [[48, 14], [122, 14], [122, 134], [48, 134]] },
    'Side far too small': { ...GOOD, side: [[40, 176], [66, 176], [66, 200], [40, 200]] },
    'Face upside down': { ...GOOD, face: [[10, 134], [160, 134], [160, 14], [10, 14]] },
    'One corner slipped': { ...GOOD, face: [[10, 14], [160, 14], [196, 190], [10, 134]] },
  };
  function skin(checks) {
    return GL.canvasTex(SIZE * 2, SIZE * 2, (c) => {
      c.scale(2, 2); c.fillStyle = '#26333b'; c.fillRect(0, 0, SIZE, SIZE); const round = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }, bolt = (x, y) => { round(x - 4, y - 4, 8, 8, 4, '#9c4a22'); round(x - 3.4, y - 3.6, 6, 6, 3, '#ffd29a'); };
      round(4, 8, 162, 132, 2, '#e8813a'); round(10, 14, 150, 9, 0, '#f6a860'); round(10, 124, 150, 10, 0, '#c2602a'); round(22, 30, 126, 72, 20, '#8a3d20'); round(25, 32, 120, 67, 18, '#14252e');
      for (const x of [58, 112]) { round(x - 14, 46, 28, 32, 14, '#54f0d8'); round(x - 14, 46, 28, 14, 10, '#b6fff0'); round(x + 1, 52, 8, 10, 4, '#ffffff'); } c.strokeStyle = '#54f0d8'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.arc(85, 72, 14, 0.5, 2.64); c.stroke(); for (let k = 0; k < 6; k++) round(56 + k * 10, 109, 6, 10, 2, '#8a3d20'); for (const [x, y] of [[17, 29], [153, 29], [17, 117], [153, 117]]) bolt(x, y); round(140, 104, 12, 5, 1, '#fff0c8');
      round(4, 138, 132, 118, 2, '#d8722f'); round(10, 142, 120, 9, 0, '#f6a860'); round(10, 245, 120, 9, 0, '#b4551f'); c.fillStyle = '#8a3d20'; c.beginPath(); c.arc(70, 198, 36, 0, 7); c.fill(); c.fillStyle = '#aebdc4'; c.beginPath(); c.arc(70, 198, 32, 0, 7); c.fill(); for (let k = 0; k < 5; k++) round(48, 181 + k * 8, 44, 4, 2, '#3d4b54'); for (const [x, y] of [[20, 164], [120, 164], [20, 234], [120, 234]]) bolt(x, y);
      round(172, 8, 78, 120, 4, '#33454f'); c.fillStyle = '#ffce4a'; c.font = `800 15px ${U.SANS}`; c.textAlign = 'center'; c.fillText('UNIT', 211, 44); c.font = `800 42px ${U.SANS}`; c.fillText('07', 211, 88); round(144, 142, 106, 108, 4, '#33454f'); for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? '#14252e' : '#ffce4a'; c.beginPath(); c.moveTo(150 + k * 14, 244); c.lineTo(164 + k * 14, 244); c.lineTo(178 + k * 14 > 244 ? 244 : 178 + k * 14, 220); c.lineTo(164 + k * 14, 220); c.fill(); }
      if (checks) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#f6f0dc' : y < 9 ? '#e0553d' : '#2f8f8a'; c.fillRect(x * 16, y * 16, 16, 16); }
    });
  }
  const area = (q) => { let s = 0; for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) s += Math.abs((q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0])) / 2; return s; }, len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // What is wrong with an island: turned over, stretched, or with too few pixels for its size.
  function judge(q, w, h) { const wide = (len(q[0], q[1]) + len(q[3], q[2])) / 2 / w, tall = (len(q[0], q[3]) + len(q[1], q[2])) / 2 / h, skew = Math.abs(len(q[0], q[2]) - len(q[1], q[3])) / Math.max(1, len(q[0], q[2])); return { dens: Math.sqrt(area(q) / (w * h)), stretch: Math.max(wide, tall) / Math.max(0.01, Math.min(wide, tall)), skew, turned: q[0][1] > q[3][1] }; }
  const copy = (v) => ({ face: v.face.map((p) => [...p]), side: v.side.map((p) => [...p]) });
  define('uv-mapping', {
    h: 356, fidelity: 'live-gpu', tip: 'Drag a corner of an outline',
    hint: 'The outlines on the left decide what each side of the head shows. Drag their corners, or pick a mistake. Then switch to the checker: squares that are not square, or not the same size on both sides, show the fault before any picture is painted.',
    params: [{ k: 'fault', label: 'Islands', type: 'select', options: Object.keys(FAULTS), v: 'Face squeezed in' }, { k: 'check', label: 'Checker texture', type: 'bool', v: false }],
    init: () => ({ t: 0, uv: copy(GOOD), drag: null, mine: false }),
    update(S, dt, Q, I) {
      S.t += dt; const m = I.mouse, x = m.x - BOX[0], y = m.y - BOX[1]; if (S.fault !== Q.fault) { S.fault = Q.fault; S.mine = false; S.t = 0; }
      if (m.clicked) { S.drag = null; let near = 16; for (const key of ['face', 'side']) S.uv[key].forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < near) { near = d; S.drag = [key, k]; S.mine = true; } }); } if (!m.down) S.drag = null; if (S.drag) S.uv[S.drag[0]][S.drag[1]] = [U.clamp(x, 0, SIZE), U.clamp(y, 0, SIZE)];
      if (!S.mine) { const a = Math.min(1, Math.max(0, Math.sin(S.t * 1.1 - 1.1) * 1.6 + 0.6)), t = a * a * (3 - 2 * a), to = FAULTS[Q.fault]; for (const key of ['face', 'side']) S.uv[key] = GOOD[key].map((p, k) => p.map((v, j) => U.lerp(v, to[key][k][j], Q.fault === 'Face upside down' ? Number(t > 0.5) : t))); }
    },
    draw(ctx, S, Q, _, h) {
      U.clear(ctx, h); const [bx, by, s] = BOX, kinds = [['face', C.info], ['side', C.yellow]];
      if (T && GL.ok()) {
        if (!S.set) {
          S.set = R.stage({ wall: '#33505a', floor: '#45666a', power: 3.2, from: [-1.6, 4.5, 4.6], reach: 2.4, glow: 0.6, y: -1.02 }); S.cam = R.lens(28, [2.5, 1.0, 4.6], [0.02, -0.1, 0]); this.skins ||= [skin(false), skin(true)]; S.mat = new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 });
          const [w, t, d] = HEAD, shell = R.stuff('#d8722f', { roughness: 0.5 }), dark = R.stuff('#33454f', { roughness: 0.5, metalness: 0.4 }), steel = R.stuff('#aebdc4', { roughness: 0.3, metalness: 0.8 }), g = new T.Group(); S.head = g; S.set.scene.add(g); R.put(g, R.slab(w - 0.004, t - 0.004, d - 0.004, 0.02, 4), shell);
          const quad = (a, b, c, e) => { const n = 24, place = [], uv = [], index = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { place.push(...a.map((_v, k) => U.lerp(U.lerp(a[k], b[k], i / n), U.lerp(e[k], c[k], i / n), j / n))); uv.push(0, 0); if (i < n && j < n) { const z = j * (n + 1) + i; index.push(z, z + n + 1, z + n + 2, z, z + n + 2, z + 1); } } const out = R.geometry(place, null, uv, index); out.computeVertexNormals(); return out; }, W = w / 2, H = t / 2, D = d / 2 + 0.003, X = W + 0.003;
          S.quads = { face: R.put(g, quad([-W, H, D], [W, H, D], [W, -H, D], [-W, -H, D]), S.mat), side: R.put(g, quad([X, H, D - 0.003], [X, H, -D], [X, -H, -D], [X, -H, D - 0.003]), S.mat) };
          R.put(g, R.turned([[0.16, 0.6], [0.16, 0.68], [0.05, 0.7], [0.035, 1.0], [0, 1.0]], 24), steel); R.put(g, new T.SphereGeometry(0.1, 20, 14), R.stuff('#ff5a4e', { emissive: '#ff3a2e', emissiveIntensity: 1 }), 0, 1.04, 0); R.put(g, R.turned([[0.3, -0.8], [0.3, -0.59]], 24), dark); R.put(g, R.slab(1.15, 0.4, 0.8, 0.12, 6), shell, 0, -0.98, 0);
        }
        // Inside a side, the corners are blended as a card blends them over the two triangles of the quad.
        for (const [key] of kinds) { const q = S.uv[key], uv = S.quads[key].geometry.attributes.uv, n = 24; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n, mix = u >= v ? [0, 1].map((k) => q[0][k] * (1 - u) + q[1][k] * (u - v) + q[2][k] * v) : [0, 1].map((k) => q[0][k] * (1 - v) + q[3][k] * (v - u) + q[2][k] * u); uv.setXY(j * (n + 1) + i, mix[0] / SIZE, 1 - mix[1] / SIZE); } uv.needsUpdate = true; }
        const map = this.skins[Q.check ? 1 : 0]; if (S.mat.map !== map) { S.mat.map = map; S.mat.needsUpdate = true; } S.head.rotation.y = Math.sin(S.t * 0.5) * 0.16; R.draw(ctx, S.set.scene, S.cam, ...VIEW); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(map.image, bx, by, s, s);
      }
      for (const [key, color] of kinds) { const q = S.uv[key]; ctx.beginPath(); q.forEach(([x, y], k) => (k ? ctx.lineTo(bx + x, by + y) : ctx.moveTo(bx + x, by + y))); ctx.closePath(); ctx.strokeStyle = C.bg; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.stroke(); q.forEach(([x, y]) => U.circle(ctx, bx + x, by + y, 6, color, C.bg)); }
      const f = judge(S.uv.face, HEAD[0], HEAD[1]), g = judge(S.uv.side, HEAD[2], HEAD[1]), ratio = Math.max(f.dens, g.dens) / Math.max(1, Math.min(f.dens, g.dens)), worst = Math.max(f.stretch, g.stretch), bad = f.turned || g.turned ? 'A side is upside down' : Math.max(f.skew, g.skew) > 0.06 ? 'The picture bends along the diagonal' : worst > 1.15 ? `Stretched ${worst.toFixed(1)}× in one direction` : ratio > 1.3 ? `One side is ${ratio.toFixed(1)}× blurrier than the other` : '';
      U.text(ctx, 'The flat picture', bx, 20, C.ink, 13); U.text(ctx, 'What the head shows', 312, 20, C.ink, 13); U.text(ctx, 'face', bx, 38, C.info, 12); U.text(ctx, 'side', bx + 40, 38, C.yellow, 12); U.text(ctx, bad || 'No stretching, and the same sharpness on both sides', 628, 346, bad ? C.bad : C.good, 13, 'right');
    },
  });
})();
