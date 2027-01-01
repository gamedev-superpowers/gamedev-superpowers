// Trim sheets: a magic shop on a street corner. Every wall, ledge and frame takes its color and its relief from one texture of seven strips.
// needs: showroom
(() => {
  const { U, GL, define, Showroom: R } = window.Demo, { C } = U, { T } = GL;
  const VIEW = 300, SIZE = 512, PPM = 128, hash = U.hash; // the sheet is 512 x 512 pixels at 128 pixels per meter, so it covers 4 meters
  // name, height in texture pixels. Every strip repeats after 4 m.
  const STRIPS = [['bricks', 160], ['cornice', 64], ['stone', 96], ['wood panel', 96], ['gold edge', 24], ['window frame', 24], ['pipe', 32]]; let run = 1; const TRIM = STRIPS.map(([name, h]) => { const t = { name, y: run, h }; run += h + 2; return t; });
  const mod = (v, n) => ((v % n) + n) % n, soft = (d, r) => U.clamp(d / r, 0, 1);
  // Color and height of every strip at a texture pixel. Heights are in pixels, so the relief has the right slope.
  function texel(s, x, y, h) {
    const n = hash(x >> 1, y >> 1, s) - 0.5;
    if (s === 0) { const row = Math.floor(y / 16), off = (row % 2) * 16, bx = mod(x + off, 32), by = y % 16, id = hash(Math.floor(mod(x + off, 512) / 32), row, 2), e = soft(Math.min(bx, 31 - bx, by, 15 - by) - 0.6, 2.2); return [e < 0.3 ? [78, 58, 66] : [150 + id * 42 + n * 16, 62 + id * 26 + n * 12, 58 + id * 14], e * 2.4 + n * 0.5]; }
    if (s === 1) { const tooth = mod(x, 32), in2 = y > 22 && y < 46; let z = y < 8 ? 7 - soft(2 - y, 2) : y < 14 ? 7 - (y - 8) * 0.5 : y < 22 ? 4 : in2 ? (tooth > 7 && tooth < 25 ? 4 * soft(Math.min(tooth - 7, 25 - tooth), 2) + 1 : 0.5) : y < 52 ? 3 : 3 - soft(y - 52, 10) * 2; const shade = in2 && !(tooth > 7 && tooth < 25) ? 0.52 : 1; return [[214 * shade + n * 10, 196 * shade + n * 10, 168 * shade + n * 8], z]; }
    if (s === 2) { const row = Math.floor(y / 48), bx = mod(x + row * 32, 64), by = y % 48, id = hash(Math.floor(mod(x + row * 32, 512) / 64), row, 4), e = soft(Math.min(bx, 63 - bx, by, 47 - by) - 1, 4); return [[(112 + id * 26 + n * 22) * (0.5 + e * 0.5), (116 + id * 22 + n * 22) * (0.5 + e * 0.5), (130 + id * 18 + n * 20) * (0.5 + e * 0.5)], e * 4 + n]; }
    if (s === 3) { const bx = mod(x, 64), m = Math.min(bx, 63 - bx, y, h - 1 - y), inner = m > 12, ring = m > 9 && m <= 12, grain = Math.sin(x * 0.9 + Math.sin(y * 0.14) * 3) * 6; return [ring ? [18, 46, 52] : inner ? [38 + grain * 0.5, 104 + grain, 104 + grain] : [30 + grain * 0.4, 84 + grain, 90 + grain], ring ? 0 : inner ? 1 + soft(m - 12, 6) * 2.5 : 3.4 * soft(m, 2)]; }
    if (s === 4) { const k = Math.sin(((y + 0.5) / h) * Math.PI), bead = y > 7 && y < 17 ? Math.sqrt(Math.max(0, 1 - ((mod(x, 16) - 8) / 7) ** 2 - ((y - 12) / 5) ** 2)) * 3.5 : 0; return [[226 * (0.62 + k * 0.4), 168 * (0.6 + k * 0.42), 72 * (0.6 + k * 0.4)], k * 4 + bead]; }
    if (s === 5) { const e = Math.min(y, h - 1 - y); return [[236 + n * 8, 224 + n * 8, 196 + n * 8], soft(e, 3) * 3 - (e > 7 && e < 10 ? 1.6 : 0)]; }
    const k = Math.sqrt(Math.max(0, 1 - (((y + 0.5) / h) * 2 - 1) ** 2)), band = mod(x, 128) < 12; return [band ? [200, 170, 96] : [74, 128, 120], k * 14 + (band ? 2.5 : 0)];
  }
  function sheet() {
    const color = new Uint8ClampedArray(SIZE * SIZE * 4).fill(255), z = new Float32Array(SIZE * SIZE);
    TRIM.forEach((t, s) => { for (let y = -1; y <= t.h; y++) if (t.y + y >= 0 && t.y + y < SIZE) for (let x = 0; x < SIZE; x++) { const at = (t.y + y) * SIZE + x, [c, h] = texel(s, x, U.clamp(y, 0, t.h - 1), t.h); color.set(c, at * 4); z[at] = h; } }); // one pixel more on both sides, so that the next strip never bleeds in
    const paint = GL.canvasTex(SIZE, SIZE, (c) => c.putImageData(new ImageData(color, SIZE, SIZE), 0, 0)), at = (x, y) => z[U.clamp(y, 0, SIZE - 1) * SIZE + mod(x, SIZE)];
    const normal = GL.canvasTex(SIZE, SIZE, (c) => { const d = new Uint8ClampedArray(SIZE * SIZE * 4); for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const dx = (at(x + 1, y) - at(x - 1, y)) / 2, dy = (at(x, y + 1) - at(x, y - 1)) / 2, l = Math.hypot(dx, dy, 1); d.set([(-dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * SIZE + x) * 4); } c.putImageData(new ImageData(d, SIZE, SIZE), 0, 0); }, { srgb: false });
    for (const t of [paint, normal]) { t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; } return { paint, normal };
  }
  // A box whose sides show one strip. The strip runs along the piece at the density of the sheet, however long the piece is, and its height fits the piece.
  function piece(s, w, h, d, stand) {
    const g = new T.BoxGeometry(w, h, d), t = TRIM[s], p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, v0 = 1 - (t.y + t.h) / SIZE, v1 = 1 - t.y / SIZE, whole = (t.h / PPM);
    for (let k = 0; k < p.count; k++) { const side = Math.abs(n.getX(k)) > 0.5, lid = Math.abs(n.getY(k)) > 0.5, along = stand ? p.getY(k) : side ? p.getZ(k) * -Math.sign(n.getX(k)) : p.getX(k) * (n.getZ(k) < 0 ? -1 : 1), across = stand ? (side ? p.getZ(k) / d : p.getX(k) / w) + 0.5 : lid ? p.getZ(k) / d + 0.5 : p.getY(k) / h + 0.5, part = s === 0 || s === 2 ? Math.min(1, (stand ? w : h) / whole) : 1; uv.setXY(k, along / (SIZE / PPM), v1 - (v1 - v0) * (1 - across) * part); }
    return g;
  }
  let maps = null;
  function shop(floors) {
    const g = new T.Group(), groups = TRIM.map(() => new T.Group()), mats = TRIM.map((_, s) => new T.MeshStandardMaterial({ map: maps.paint, normalMap: maps.normal, normalScale: new T.Vector2(1, 1), roughness: s === 4 ? 0.35 : s === 6 ? 0.45 : 0.85, metalness: s === 4 || s === 6 ? 0.5 : 0, emissive: new T.Color(0, 0, 0), side: T.FrontSide })); groups.forEach((q) => g.add(q)); let count = 0, area = 0;
    const add = (s, w, h, d, x, y, z, stand) => { const m = R.put(groups[s], piece(s, w, h, d, stand), mats[s], x, y, z); m.userData.strip = s; count++; area += 2 * (w * h + d * h); return m; }, W = 3.6, D = 2.6, glow = R.stuff('#ffd489', { emissive: '#ffb04a', emissiveIntensity: 1.5 }), dark = R.stuff('#16262e', { roughness: 0.15, metalness: 0.3 });
    add(2, W + 0.12, 0.55, D + 0.12, 0, 0.275, 0); // the base, then the shop front
    add(0, W, 1.25, D, 0, 1.17, 0); for (const x of [-1.5, -0.42, 0.66, 1.5]) add(3, 0.34, 1.25, 0.12, x, 1.17, D / 2 + 0.05, true);
    for (const [x, w] of [[-0.96, 0.74], [0.12, 0.74]]) { R.put(g, new T.BoxGeometry(w, 0.86, 0.04), glow, x, 1.28, D / 2 + 0.03, { cast: false }); add(5, w + 0.08, 0.09, 0.1, x, 1.72, D / 2 + 0.06); add(5, w + 0.08, 0.09, 0.14, x, 0.83, D / 2 + 0.07); add(5, 0.05, 0.86, 0.08, x, 1.28, D / 2 + 0.06, true); }
    R.put(g, new T.BoxGeometry(0.52, 1.25, 0.04), dark, 1.08, 1.17, D / 2 + 0.03); add(3, 0.44, 0.7, 0.06, 1.08, 0.9, D / 2 + 0.05); add(1, W + 0.3, 0.3, D + 0.3, 0, 1.94, 0); add(4, W + 0.36, 0.1, D + 0.36, 0, 2.13, 0);
    for (let f = 0; f < floors; f++) { const y = 2.18 + f * 1.22; add(0, W, 1.22, D, 0, y + 0.61, 0);
      for (const [x, z, turn] of [[-1.15, D / 2, 0], [0, D / 2, 0], [1.15, D / 2, 0], [W / 2, 0.6, 1], [W / 2, -0.6, 1]]) { const put = (s, w, h, d, u, v, out, stand) => { const m = add(s, w, h, d, 0, y + v, 0, stand); m.position.set(turn ? x + out : x + u, y + v, turn ? z - u : z + out); if (turn) m.rotation.y = Math.PI / 2; }, pane = R.put(g, new T.BoxGeometry(0.5, 0.76, 0.04), (f + Math.round(x * 2 + z)) % 3 ? glow : dark, turn ? x + 0.01 : x, y + 0.62, turn ? z : z + 0.01, { cast: false }); if (turn) pane.rotation.y = Math.PI / 2; put(5, 0.72, 0.11, 0.14, 0, 1.03, 0.05); put(5, 0.78, 0.12, 0.2, 0, 0.2, 0.08); put(5, 0.1, 0.76, 0.1, -0.29, 0.62, 0.04, true); put(5, 0.1, 0.76, 0.1, 0.29, 0.62, 0.04, true); put(5, 0.045, 0.76, 0.07, 0, 0.62, 0.03, true); }
      if (f < floors - 1) add(4, W + 0.08, 0.1, D + 0.08, 0, y + 1.22, 0); }
    const top = 2.18 + floors * 1.22; add(1, W + 0.34, 0.5, D + 0.34, 0, top + 0.22, 0); add(4, W + 0.44, 0.1, D + 0.44, 0, top + 0.5, 0); add(2, 0.5, 0.75, 0.5, -1.1, top + 0.85, -0.5); add(1, 0.62, 0.16, 0.62, -1.1, top + 1.26, -0.5);
    for (const [x, z] of [[1.7, D / 2 + 0.1]]) add(6, 0.15, top - 0.2, 0.15, x, top / 2, z, true); return { g, groups, mats, count, area };
  }
  define('trim-sheets', {
    h: 28 + VIEW + 28, fidelity: 'live-gpu', tip: 'Point at a strip or at the building',
    hint: 'Point at a strip on the left and every piece that uses it lights up. Long ledges, short frames and whole walls read the same few pixels. Add floors: the building grows and the texture does not.',
    params: [{ k: 'floors', label: 'Floors above the shop', min: 1, max: 3, step: 1, v: 2 }, { k: 'relief', label: 'Relief from the normal map', type: 'bool', v: true }],
    init: () => ({ t: 0 }),
    update(S, dt) { S.t += dt; },
    dispose(S) { S.shop && R.free(S.shop.g); },
    draw(ctx, S, Q, _, h, I) {
      const m = I?.mouse, box = [34, 40, 276]; let hot = -1; U.clear(ctx, h);
      if (T && GL.ok()) {
        maps ||= sheet();
        if (!S.set) { S.set = R.stage({ wall: '#39335e', floor: '#4a4468', power: 3.1, from: [5, 7.5, 7], sun: '#ffd0a0', reach: 6.5, map: 2048, glow: 0.7, top: '#8c84d0', low: '#4a3550', panels: [[-7, 6, 7, 6, 6, 3, '#ffc890'], [8, 4, 4, 3, 8, 2.4, '#9cb4ff']] }); S.set.scene.fog.near = 16; S.set.scene.fog.far = 32; S.cam = R.lens(27, [5, 4, 12], [0, 2.9, 0]); }
        if (S.floors !== Q.floors) { S.floors = Q.floors; if (S.shop) { S.set.scene.remove(S.shop.g); R.free(S.shop.g); } S.shop = shop(Q.floors); S.set.scene.add(S.shop.g); S.set.scene.updateMatrixWorld(true); }
        const a = 0.44 + Math.sin(S.t * 0.35) * 0.16, high = 3.9 + Q.floors * 1.22, far = 4.1 + high * 1.68; S.cam.position.set(Math.sin(a) * far, high * 0.62, Math.cos(a) * far); S.cam.lookAt(0, high * 0.47, 0); S.cam.updateMatrixWorld(); S.cam.aspect = 320 / VIEW; S.cam.updateProjectionMatrix();
        if (m?.inside) {
          if (m.x >= box[0] && m.x < box[0] + box[2] * 0.9 && m.y >= box[1] && m.y < box[1] + box[2]) { const y = ((m.y - box[1]) / box[2]) * SIZE; hot = TRIM.findIndex((t) => y >= t.y && y < t.y + t.h); }
          else if (m.x > 320 && m.y > 28 && m.y < 28 + VIEW) { // the nearest piece under the pointer
            const from = S.cam.position, dir = R.V(((m.x - 320) / 320) * 2 - 1, 1 - ((m.y - 28) / VIEW) * 2, 0.5).unproject(S.cam).sub(from).normalize(), inv = new T.Matrix4(), o = R.V(), d = R.V(); let best = 1e9;
            S.shop.groups.forEach((q) => q.children.forEach((e) => { const { width, height, depth } = e.geometry.parameters; inv.copy(e.matrixWorld).invert(); o.copy(from).applyMatrix4(inv); d.copy(dir).transformDirection(inv); let near = -1e9, end = 1e9; [[o.x, d.x, width], [o.y, d.y, height], [o.z, d.z, depth]].forEach(([p, v, s]) => { const t0 = (-s / 2 - p) / v, t1 = (s / 2 - p) / v; near = Math.max(near, Math.min(t0, t1)); end = Math.min(end, Math.max(t0, t1)); }); if (near < end && near > 0 && near < best) { best = near; hot = e.userData.strip; } }));
          }
        } else hot = Math.floor(S.t / 1.5) % (TRIM.length + 2) - 1;
        if (hot >= TRIM.length) hot = -1;
        S.shop.mats.forEach((mat, s) => { mat.emissive.set(s === hot ? '#ff5a4e' : '#000000'); mat.emissiveIntensity = s === hot ? 0.55 : 0; const r = Q.relief ? 1 : 0; mat.normalScale.set(r, r); });
      }
      const count = S.shop?.count ?? 0, used = hot >= 0 && S.shop ? S.shop.groups[hot].children.length : 0, one = (SIZE * SIZE * 4 * 2 * 4) / 3 / 1048576, own = S.shop ? (S.shop.area * PPM * PPM * 4 * 2 * 4) / 3 / 1048576 : 0;
      U.pair(ctx, h, [
        { label: hot >= 0 ? `${TRIM[hot].name}: ${used} pieces` : 'one sheet of seven strips', verdict: `${one.toFixed(1)} MB with its normal map`, caption: 'every strip meets itself at the left and right edge, so a piece can have any length' },
        { label: `${count} pieces, one texture`, good: true, verdict: `${own.toFixed(0)} MB if each had its own`, caption: 'the same number of texture pixels per meter in both cases' },
      ], (c, w, top, _b, i) => {
        if (i) { if (S.set) R.draw(c, S.set.scene, S.cam, 0, top, w, VIEW, { expose: 1.1 }); else { c.fillStyle = '#39335e'; c.fillRect(0, top, w, VIEW); } return; }
        c.fillStyle = C.bg2; c.fillRect(0, top, w, VIEW); const [x, y, s] = box, k = s / SIZE; if (!maps) return; c.drawImage(maps.paint.image, 0, 0, SIZE, SIZE, x, y, s * 0.9, s);
        TRIM.forEach((t, j) => { if (hot >= 0 && hot !== j) { c.fillStyle = '#191b1dc0'; c.fillRect(x, y + t.y * k, s * 0.9, t.h * k); } if (hot === j) { c.strokeStyle = C.accent; c.lineWidth = 3; c.strokeRect(x - 2, y + t.y * k - 1, s * 0.9 + 4, t.h * k + 2); } });
      });
    },
  });
})();
