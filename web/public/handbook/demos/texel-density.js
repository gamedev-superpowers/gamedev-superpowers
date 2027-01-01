// Texel density: the corner of an armory. On the left every prop has a texture of the same size. On the right every meter gets the same number
// of texture pixels. The textures are painted at the size they have in the demo, so the coarse pixels are the real ones.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const VIEW = 300, hash = U.hash;

  // ---------- painters: each fills wide x tall meters ----------
  const tint = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  function stone(c, w, h) {
    c.fillStyle = '#4b4038'; c.fillRect(0, 0, w, h);
    for (let j = 0; j * 0.32 < h; j++) for (let i = -1; i * 0.62 < w; i++) {
      const wide = 0.62, x = i * wide + (j % 2) * 0.31 + 0.014, y = j * 0.32 + 0.014, n = hash(i, j, 5), L = 40 + n * 12, r = [0, 1, 2, 3].map((k) => 0.02 + hash(i, j, 10 + k) * 0.05);
      c.fillStyle = tint(26 + n * 16, 15 + n * 8, L - 11); c.beginPath(); c.roundRect(x, y, wide - 0.028, 0.292, r); c.fill(); c.fillStyle = tint(32 + n * 14, 18, L); c.beginPath(); c.roundRect(x + 0.006, y + 0.006, wide - 0.05, 0.262, r); c.fill();
      c.strokeStyle = tint(42, 30, L + 17, 0.8); c.lineWidth = 0.008; c.beginPath(); c.moveTo(x + 0.03, y + 0.014); c.lineTo(x + wide - 0.08, y + 0.014); c.stroke();
      for (let k = 0; k < 16; k++) { const px = x + 0.04 + hash(k, i, j) * (wide - 0.12), py = y + 0.04 + hash(k, j, i + 9) * 0.2; c.fillStyle = tint(28, 14, L + (k % 2 ? -12 : 9), 0.65); c.beginPath(); c.arc(px, py, 0.004 + hash(k, i + j) * 0.01, 0, 7); c.fill(); }
      if (n > 0.6) { c.strokeStyle = tint(20, 20, L - 20, 0.9); c.lineWidth = 0.006; c.beginPath(); let px = x + 0.1 + n * 0.3, py = y; c.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (hash(k, i, j + 3) - 0.5) * 0.08; py += 0.03; c.lineTo(px, py); } c.stroke(); }
    }
  }
  function planks(c, w, h) {
    for (let j = 0; j * 0.14 < h; j++) { const n = hash(j, 3, 8), y = j * 0.14; c.fillStyle = tint(25 + n * 6, 48, 31 + n * 7); c.fillRect(0, y, w, 0.14);
      for (let k = 0; k < 9; k++) { c.strokeStyle = tint(22, 50, k % 3 ? 22 : 45, 0.55); c.lineWidth = 0.0028; c.beginPath(); const yy = y + 0.01 + hash(k, j, 2) * 0.12; for (let x = 0; x <= w + 0.02; x += 0.02) c.lineTo(x, yy + Math.sin(x * 9 + k + j) * 0.005); c.stroke(); }
      c.fillStyle = '#26150c'; c.fillRect(0, y + 0.133, w, 0.007); c.fillStyle = tint(32, 52, 52, 0.7); c.fillRect(0, y, w, 0.005); }
  }
  function lid(c, w, h) { planks(c, w, h); for (const x of [0.07, w - 0.13]) { c.fillStyle = '#59636c'; c.fillRect(x, 0, 0.06, h); c.fillStyle = '#9fabb2'; c.fillRect(x, 0, 0.006, h); c.fillStyle = '#20262c'; c.fillRect(x + 0.055, 0, 0.006, h); for (let y = 0.05; y < h; y += 0.11) { c.fillStyle = '#20262c'; c.beginPath(); c.arc(x + 0.031, y + 0.003, 0.013, 0, 7); c.fill(); c.fillStyle = '#c9d3d6'; c.beginPath(); c.arc(x + 0.029, y, 0.01, 0, 7); c.fill(); } } }
  function emblem(c, w, h) { // a painted shield with a sun
    c.fillStyle = '#1f4f86'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9e0c4'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2);
    c.save(); c.translate(w / 2, h / 2); for (let k = 0; k < 16; k++) { c.rotate(Math.PI / 8); c.fillStyle = k % 2 ? '#d99a2b' : '#f4c95a'; c.beginPath(); c.moveTo(-0.03, 0); c.lineTo(0, k % 2 ? 0.17 : 0.22); c.lineTo(0.03, 0); c.fill(); } c.fillStyle = '#8c4a17'; c.beginPath(); c.arc(0, 0, 0.108, 0, 7); c.fill(); c.fillStyle = '#f4c95a'; c.beginPath(); c.arc(0, 0, 0.1, 0, 7); c.fill(); c.strokeStyle = '#8c4a17'; c.lineWidth = 0.007; c.lineCap = 'round'; for (const x of [-0.036, 0.036]) { c.beginPath(); c.arc(x, -0.02, 0.016, Math.PI, 0); c.stroke(); } c.beginPath(); c.arc(0, 0.014, 0.042, 0.3, 2.84); c.stroke(); c.restore();
    for (let k = 0; k < 40; k++) { c.strokeStyle = k % 2 ? 'rgba(20,16,20,0.45)' : 'rgba(255,250,230,0.4)'; c.lineWidth = 0.002; c.beginPath(); const x = hash(k, 1) * w, y = hash(k, 2) * h; c.moveTo(x, y); c.lineTo(x + (hash(k, 3) - 0.5) * 0.14, y + (hash(k, 4) - 0.5) * 0.1); c.stroke(); }
  }
  const label = (c, w, h) => { c.fillStyle = '#efe2bd'; c.fillRect(0, 0, w, h); c.fillStyle = '#b5361f'; c.fillRect(0, h * 0.3, w, h * 0.4); c.fillStyle = '#efe2bd'; c.font = `700 ${h * 0.36}px ${U.SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const k of [0.25, 0.75]) c.fillText('OIL', w * k, h * 0.5); c.strokeStyle = '#6a4a2a'; c.lineWidth = 0.004; for (const y of [0.24, 0.76]) { c.beginPath(); c.moveTo(0, h * y); c.lineTo(w, h * y); c.stroke(); } };
  // name, meters across and up, painter, and where its number stands
  const PROPS = [{ name: 'wall', w: 5, h: 3, paint: stone, at: [-0.5, 1.42, -0.6] }, { name: 'chest', w: 0.95, h: 0.56, paint: lid, at: [-0.42, 0.28, 0.3] }, { name: 'shield', w: 0.62, h: 0.62, paint: emblem, at: [0.36, 0.84, -0.5] }, { name: 'oil can', w: 0.66, h: 0.25, paint: label, at: [0.72, 0.42, 0.25] }];
  function texture(p, pw, ph, check) { // check: squares of 16 texture pixels
    return GL.canvasTex(pw, ph, (c) => {
      if (check) { for (let y = 0; y < ph; y += 16) for (let x = 0; x < pw; x += 16) { c.fillStyle = (x + y) % 32 ? '#f3ead2' : '#c2452f'; c.fillRect(x, y, 16, 16); } return; }
      c.scale(pw / p.w, ph / p.h); p.paint(c, p.w, p.h); });
  }
  function corner(maps) {
    const g = new T.Group(), skin = maps.map((map) => { map.anisotropy = 4; map.magFilter = T.NearestFilter; // enlarged without smoothing, so that every texture pixel can be seen
      return new T.MeshStandardMaterial({ map, roughness: 0.8 }); }), iron = R.stuff('#5b666e', { roughness: 0.4, metalness: 0.85 });
    const flat = (w, h) => new T.PlaneGeometry(w, h); R.put(g, flat(5, 3), skin[0], 0, 1.5, -0.62);
    R.put(g, new T.BoxGeometry(0.95, 0.56, 0.5), [iron, iron, skin[1], iron, skin[1], iron].map((m, k) => (k < 2 ? R.stuff('#5a3a20') : m)), -0.38, 0.28, 0);
    const round = R.turned([[0.31, 0], [0.16, 0.042], [0, 0.05]], 40), uv = round.attributes.uv, p = round.attributes.position; for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / 0.62 + 0.5, 0.5 - p.getZ(k) / 0.62); R.put(g, round, skin[2], 0.34, 1.22, -0.56, { turn: [Math.PI / 2 - 0.1, 0, 0] }); R.put(g, new T.TorusGeometry(0.31, 0.022, 10, 48), iron, 0.34, 1.22, -0.55, { turn: [-0.1, 0, 0] });
    const can = new T.CylinderGeometry(0.105, 0.105, 0.25, 40, 1, true); R.put(g, can, skin[3], 0.5, 0.185, 0.3, { turn: [0, 1.5, 0] }); R.put(g, R.turned([[0, 0.02], [0.11, 0.02], [0.112, 0.05], [0.105, 0.06]], 32), iron, 0.5, 0, 0.3); R.put(g, R.turned([[0.105, 0.3], [0.112, 0.31], [0.11, 0.34], [0.04, 0.39], [0.035, 0.46], [0, 0.46]], 32), iron, 0.5, 0, 0.3);
    return { g, skin };
  }
  define('texel-density', {
    h: 28 + VIEW + 28, fidelity: 'live-gpu',
    hint: 'The numbers are texture pixels per meter. On the left the small oil can is razor sharp and the wall behind it is made of blocks. Turn on the checker: the squares are 16 texture pixels wide, and even squares mean even density.',
    params: [{ k: 'target', label: 'Pixels per meter (right)', min: 32, max: 512, step: 32, v: 128 }, { k: 'size', label: 'Texture of each prop (left)', type: 'select', options: ['128', '256', '512'], v: '256' }, { k: 'check', label: 'Checker texture', type: 'bool', v: false }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    dispose(S) { S.views?.forEach((v) => { R.free(v.g); v.skin.forEach((m) => { m.map.dispose(); m.dispose(); }); }); },
    draw(ctx, S, Q, _, h) {
      const n = Number(Q.size), exact = [PROPS.map(() => [n, n]), PROPS.map((p) => [Math.round(Q.target * p.w), Math.round(Q.target * p.h)])], dens = exact.map((list) => list.map(([w, t], k) => Math.round(Math.sqrt((w * t) / (PROPS[k].w * PROPS[k].h))))), mb = exact.map((list) => (list.reduce((a, [w, t]) => a + w * t * 4 * (4 / 3), 0) / 1048576 /* uncompressed, with mips */).toFixed(1));
      U.clear(ctx, h);
      if (T && GL.ok()) {
        if (!S.set) { S.set = R.stage({ wall: '#2a2422', floor: '#5d4a3c', power: 3.4, from: [-2.2, 3.4, 3.2], sun: '#ffdcae', reach: 2.2, glow: 0.5, top: '#8b9bb0', low: '#3c2a20' }); S.cam = R.lens(34, [0.12, 1.1, 2.9], [0, 0.8, 0]); S.views = []; S.had = []; }
        exact.forEach((list, i) => { const key = `${list}|${Q.check}`; if (S.had[i] === key) return; S.had[i] = key; if (S.views[i]) { S.set.scene.remove(S.views[i].g); R.free(S.views[i].g); S.views[i].skin.forEach((m) => { m.map.dispose(); m.dispose(); }); } S.views[i] = corner(list.map(([w, t], k) => texture(PROPS[k], w, t, Q.check))); S.set.scene.add(S.views[i].g); });
        S.cam.position.x = 0.12 + Math.sin(S.t * 0.4) * 0.16; S.cam.lookAt(0, 0.8, 0); S.cam.updateMatrixWorld();
      }
      const spread = Math.max(...dens[0]) / Math.min(...dens[0]);
      U.pair(ctx, h, [
        { label: `${n} × ${n} for every prop`, good: false, verdict: `${spread.toFixed(0)}× apart, ${mb[0]} MB`, caption: 'the same file size on a can and on a wall: one is wasted, the other is starved' },
        { label: `${Q.target} pixels for every meter`, good: Q.target >= 96, verdict: `all alike, ${mb[1]} MB`, caption: Q.target < 128 ? 'even, and too coarse for a camera this close' : 'about the same memory, moved from the can to the wall' },
      ], (c, w, top, _b, i) => {
        if (!S.set) { c.fillStyle = '#2a2422'; c.fillRect(0, top, w, VIEW); return; }
        S.views.forEach((v, k) => { v.g.visible = k === i; }); R.draw(c, S.set.scene, S.cam, 0, top, w, VIEW);
        PROPS.forEach((p, k) => { const at = GL.toScreen(p.at, S.cam, 0, top, w, VIEW), off = Math.abs(Math.log2(dens[0][k] / 250)) > 1; if (at) U.tag(c, at[0], at[1], String(dens[i][k]), i ? C.good : off ? C.bad : C.ink); });
      });
    },
  });
})();
