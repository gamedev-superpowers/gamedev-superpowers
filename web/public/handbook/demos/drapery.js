// A cloak on two pegs: cloth simulated as points and links, in front of a wall.
// The colors of "Show the pull" are the measured stretch of the cloth, not painted folds.
// needs: illus
(() => {
  const { U, define, range, select, toggle } = ArtKit, { lerp, clamp, css } = U, { GL } = Demo, { T } = GL;
  const NX = 54, NY = 42, WIDE = 2.7, LONG = 2.05, DT = 1 / 60, TOP = 0.98;
  // The columns of the cloth that each peg holds.
  const HELD = [[9, 15], [38, 44]];
  const STUFF = { silk: { bend: 0.02, drag: 0.992, col: [0.5, 0.17, 20], rough: 0.42, sheen: 1 }, wool: { bend: 0.5, drag: 0.985, col: [0.44, 0.11, 25], rough: 0.95, sheen: 0 } };

  const wide = (P) => lerp(0.16, 1.42, P.gap / 100);
  const pinned = (gap) => HELD.flatMap(([from, to], n) => Array.from({ length: to - from + 1 }, (_, k) => { const u = k / (to - from) - 0.5; return [from + k, [(n ? 0.5 : -0.5) * gap + u * 0.1, TOP - Math.abs(u) * 0.06, 0.15 + 0.035 * Math.sin((from + k) * 2)]]; }));
  function setup(P) {
    const pos = new Float32Array(NX * NY * 3), old = new Float32Array(pos.length), gap = wide(P), mid = (k) => (HELD[k][0] + HELD[k][1]) / 2;
    const k = gap / (((mid(1) - mid(0)) / (NX - 1)) * WIDE);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = (j * NX + i) * 3, u = i / (NX - 1) - 0.5; pos[q] = u * WIDE * lerp(k, Math.max(k, 0.55), j / NY); pos[q + 1] = TOP - (j / (NY - 1)) * LONG; pos[q + 2] = 0.2 + 0.07 * Math.sin(i * 0.95) + 0.02 * Math.sin(i * 2.3 + j * 0.2); }
    old.set(pos); return { pos, old, pins: pinned(gap), gap, t: 0, strain: new Float32Array(NX * NY) };
  }
  const sx = WIDE / (NX - 1), sy = LONG / (NY - 1);
  // The links of one cloth: along the threads, across them for the shear, and longer ones that resist bending.
  const made = {};
  function linksOf(stuff) {
    if (made[stuff]) return made[stuff];
    const ids = [], rest = [], pull = [], r = stuff === 'wool' ? 4 : 2, { bend } = STUFF[stuff], diag = Math.hypot(sx, sy), add = (a, b, len, k) => { ids.push(a * 3, b * 3); rest.push(len); pull.push(k); };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (i < NX - 1) add(q, q + 1, sx, 1); if (j < NY - 1) add(q, q + NX, sy, 1); if (i < NX - 1 && j < NY - 1) { add(q, q + NX + 1, diag, 0.18); add(q + 1, q + NX, diag, 0.18); } if (i < NX - r) add(q, q + r, sx * r, bend / 2); if (j < NY - r) add(q, q + NX * r, sy * r, bend / 2); }
    return (made[stuff] = { ids: new Int32Array(ids), rest: new Float32Array(rest), pull: new Float32Array(pull) });
  }
  function step(S, P) {
    const { pos, old } = S, m = STUFF[P.stuff]; S.t += DT; if (Math.abs(wide(P) - S.gap) > 1e-4) { S.gap += clamp(wide(P) - S.gap, -0.02, 0.02); S.pins = pinned(S.gap); }
    for (let k = 0; k < pos.length; k += 3) { const wind = 0.5 * Math.sin(S.t * 0.9 + pos[k] * 2.2 + pos[k + 1]) * clamp(0.9 - pos[k + 1]) * (P.wind ? 3 : 0); for (let a = 0; a < 3; a++) { const v = (pos[k + a] - old[k + a]) * m.drag; old[k + a] = pos[k + a]; pos[k + a] += v + (a === 1 ? -9.8 : a === 2 ? wind : wind * 0.5) * DT * DT; } }
    const { ids, rest, pull } = linksOf(P.stuff);
    for (let it = 0; it < 12; it++) {
      for (let n = 0; n < rest.length; n++) { const a = ids[n * 2], b = ids[n * 2 + 1], dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (0.5 * pull[n] * (d - rest[n])) / d; pos[a] += dx * f; pos[a + 1] += dy * f; pos[a + 2] += dz * f; pos[b] -= dx * f; pos[b + 1] -= dy * f; pos[b + 2] -= dz * f; }
      for (const [i, p] of S.pins) { pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2]; }
      for (let q = 2; q < pos.length; q += 3) if (pos[q] < 0.03) pos[q] = 0.03;
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = (j * NX + i) * 3, d = (a, r) => Math.sqrt((pos[a] - pos[q]) ** 2 + (pos[a + 1] - pos[q + 1]) ** 2 + (pos[a + 2] - pos[q + 2]) ** 2) / r - 1; const s = Math.max(i < NX - 1 ? d(q + 3, sx) : 0, j < NY - 1 ? d(q + NX * 3, sy) : 0); S.strain[j * NX + i] = lerp(S.strain[j * NX + i], s, 0.15); }
  }
  let world = null;
  function stage() {
    if (world) return world;
    const scene = new T.Scene(); scene.background = new T.Color(css([0.2, 0.04, 210]));
    const boards = GL.canvasTex(1024, 512, (q) => { for (let i = 0; i < 9; i++) { const x = (i * 1024) / 9; q.fillStyle = css([0.5 + U.hash(i, 2) * 0.06, 0.055, 200 + U.hash(i, 5) * 14]); q.fillRect(x, 0, 114, 512); q.lineWidth = 1.6; for (let n = 0; n < 13; n++) { q.strokeStyle = css([0.4, 0.05, 205], 0.1 + 0.25 * U.hash(i, n)); q.beginPath(); for (let y = 0; y <= 512; y += 16) q.lineTo(x + 6 + n * 8.3 + Math.sin(y * 0.011 + i * 3) * (3 + n % 4), y); q.stroke(); } q.fillStyle = css([0.24, 0.04, 220]); q.fillRect(x - 2, 0, 4, 512); } });
    const geo = new T.BufferGeometry(), idx = []; for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const q = j * NX + i; idx.push(q, q + NX, q + 1, q + 1, q + NX, q + NX + 1); }
    geo.setIndex(idx); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(NX * NY * 3), 3)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(NX * NY * 3).fill(1), 3));
    const mat = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true }), cape = new T.Mesh(geo, mat); cape.castShadow = cape.receiveShadow = true; cape.frustumCulled = false; scene.add(cape);
    const M = (col, rough = 0.8) => new T.MeshStandardMaterial({ color: css(col), roughness: rough }), add = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
    const wall = add(new T.PlaneGeometry(7, 3.5), new T.MeshStandardMaterial({ map: boards, roughness: 0.95 }), 0, 0, 0); wall.castShadow = false;
    const gold = M([0.8, 0.13, 82], 0.35), steel = M([0.74, 0.03, 235], 0.35), wood = M([0.47, 0.085, 55]), dark = M([0.13, 0.02, 260]);
    add(new T.BoxGeometry(3.3, 0.16, 0.08), wood, 0, TOP + 0.02, 0.03); const pegs = [-1, 1].map(() => { const g = new T.Group(), n = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.26, 16), gold), k = new T.Mesh(new T.SphereGeometry(0.066, 24, 16), gold); n.rotation.x = Math.PI / 2; n.position.z = 0.13; k.position.z = 0.27; g.add(n, k); n.castShadow = k.castShadow = true; scene.add(g); return g; });
    // A shield on one side and a helmet on a shelf on the other.
    const disc = (r, d, m, z) => { const o = add(new T.CylinderGeometry(r, r, d, 56), m, -1.72, 0.1, z); o.rotation.x = Math.PI / 2; return o; }; disc(0.5, 0.07, wood, 0.07); disc(0.38, 0.05, M([0.55, 0.09, 190]), 0.1); add(new T.TorusGeometry(0.48, 0.035, 12, 56), steel, -1.72, 0.1, 0.11); add(new T.SphereGeometry(0.13, 28, 18), steel, -1.72, 0.1, 0.12);
    add(new T.BoxGeometry(0.95, 0.07, 0.5), wood, 1.74, -0.3, 0.25); const helm = add(new T.SphereGeometry(0.27, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.62), steel, 1.74, 0.03, 0.27); helm.scale.y = 1.12; add(new T.CylinderGeometry(0.25, 0.25, 0.2, 36, 1, true), steel, 1.74, -0.16, 0.27); add(new T.BoxGeometry(0.34, 0.05, 0.06), dark, 1.74, -0.03, 0.525); add(new T.TorusGeometry(0.29, 0.022, 10, 40, Math.PI), gold, 1.74, 0.05, 0.27).rotation.y = Math.PI / 2;
    const key = new T.DirectionalLight(css([0.98, 0.05, 78]), 3.6); key.position.set(-4.2, 2.6, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2.9, right: 2.9, top: 2, bottom: -2, near: 0.5, far: 12 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 4; scene.add(key, new T.HemisphereLight(css([0.8, 0.06, 225]), css([0.5, 0.06, 50]), 0.6));
    const cam = new T.PerspectiveCamera(24, 1, 0.1, 30); cam.position.set(0.5, -0.1, 7.1); cam.lookAt(0, -0.08, 0);
    return (world = { scene, geo, mat, cam, pegs });
  }
  define('drapery', {
    hint: 'Move the pegs apart. Close together, the folds open like a fan. Further apart, they hang between the pegs in curves. Pulled tight, they nearly disappear.',
    h: 384, warm: 150, params: [range('gap', 'Pegs apart', 45, 0, 100, 1, '%'), select('stuff', 'Cloth', [['silk', 'Thin silk'], ['wool', 'Thick wool']]), toggle('pull', 'Show the pull'), toggle('wind', 'Draft')],
    note: (P) => (P.pull ? 'Orange cloth is stretched most. The pull starts at the pegs, and the folds start there too.' : P.gap < 20 ? 'One point carries everything: all the folds fan out from it.' : P.gap > 85 ? 'Pulled tight between the pegs: almost no folds there. The loose ends still fold.' : P.stuff === 'wool' ? 'Thick cloth does not like to bend: fewer and wider folds.' : 'The folds run from peg to peg and sag in the middle. The loose ends fall straight down.'),
    init: setup, update(S, dt, P) { S.owed = Math.min((S.owed || 0) + dt, 2.5 * DT); while (S.owed > DT * 0.99) { S.owed -= DT; step(S, P); } },
    draw(c, S, P, W, h) {
      if (!T || !GL.ok()) { c.fillStyle = css([0.3, 0.04, 250]); c.fillRect(0, 0, W, h); U.text(c, 'This demo needs WebGL.', 24, 40); return; }
      const w = stage(), m = STUFF[P.stuff], a = w.geo.attributes.position, col = w.geo.attributes.color; a.array.set(S.pos); a.needsUpdate = true; w.geo.computeVertexNormals();
      const base = new T.Color(css(m.col)), trim = new T.Color(css([0.74, 0.13, 78])), cold = new T.Color(css([0.5, 0.06, 250])), hot = new T.Color(css([0.76, 0.19, 55])), t = new T.Color(); let most = 0.004; for (const s of S.strain) most = Math.max(most, s); most = Math.min(most, 0.06);
      for (let i = 0; i < S.strain.length; i++) { const x = i % NX, y = Math.floor(i / NX); if (P.pull) t.copy(cold).lerp(hot, clamp(S.strain[i] / most) ** 0.7); else t.copy(y === NY - 3 || y === NY - 4 || x === 2 || x === NX - 3 ? trim : base); col.setXYZ(i, t.r, t.g, t.b); } col.needsUpdate = true; w.mat.roughness = m.rough;
      w.pegs.forEach((g, i) => g.position.set((i ? 0.5 : -0.5) * S.gap, TOP + 0.03, 0));
      GL.render(c, w.scene, w.cam, 0, 0, W, h);
    },
  });
})();
