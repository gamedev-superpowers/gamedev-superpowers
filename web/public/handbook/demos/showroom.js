// Showroom: a small photo studio for the 3D art demos. One key light with a shadow, soft panels that metal and varnish can reflect,
// and the few shapes that Three.js lacks. A demo that uses it says "// needs: showroom" in its header.
// needs: gl
(() => {
  const { U, GL } = window.Demo, { T } = GL;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  // ---------- light ----------
  const ovens = new Map();
  // What shiny things reflect: a gradient room with a few bright panels. panels = [[x, y, z, width, height, strength, color], ...], all facing the middle.
  function reflections(top, low, panels) {
    const key = JSON.stringify([top, low, panels]), r = GL.get(); if (!r) return null;
    if (ovens.has(key)) return ovens.get(key);
    const room = new T.Scene(), geo = new T.SphereGeometry(20, 24, 16), a = new T.Color(low), b = new T.Color(top), c = new T.Color(), paint = [], at = geo.attributes.position;
    for (let k = 0; k < at.count; k++) { c.copy(a).lerp(b, U.clamp(at.getY(k) / 24 + 0.5, 0, 1)); paint.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new T.Float32BufferAttribute(paint, 3)); room.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
    for (const [x, y, z, w, h, power, color = '#ffffff'] of panels) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); }
    const oven = new T.PMREMGenerator(r), map = GL.now(() => oven.fromScene(room, 0.03).texture); oven.dispose(); ovens.set(key, map); return map;
  }
  // floor and wall: one color that fades into the next, so that nothing but the prop asks for attention
  function stage({ wall = '#33424a', floor = '#47555a', sun = '#fff0d8', power = 3.2, from = [-3.2, 5, 4], reach = 3, top = '#9fb7c8', low = '#3b322c', panels = [[-6, 5, 4, 4, 5, 9], [7, 3, 2, 2, 6, 3.5, '#a9d4ff'], [0, 8, -3, 8, 2, 3]], glow = 0.55, map = 1024, y = 0 } = {}) {
    const scene = new T.Scene(); scene.background = new T.Color(wall); scene.fog = new T.Fog(wall, 7, 15); scene.environment = reflections(top, low, panels); scene.environmentIntensity = glow;
    const key = new T.DirectionalLight(sun, power); key.position.set(...from); key.castShadow = true; key.shadow.mapSize.set(map, map); Object.assign(key.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 20 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3; scene.add(key, key.target);
    if (floor) { const ground = new T.Mesh(new T.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: floor, roughness: 0.95 })); ground.position.y = y; ground.receiveShadow = true; scene.add(ground); scene.userData.ground = ground; }
    return { scene, key };
  }
  // Every mesh of a prop throws and takes shadows.
  const put = (to, geo, mat, x = 0, y = 0, z = 0, o = {}) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (o.turn) m.rotation.set(...o.turn); if (o.size) m.scale.set(...[o.size].flat().length === 1 ? [o.size, o.size, o.size] : o.size); m.castShadow = o.cast ?? true; m.receiveShadow = o.take ?? true; to.add(m); return m; };
  const stuff = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
  const lens = (fov, from, to = [0, 0, 0]) => { const c = new T.PerspectiveCamera(fov, 1, 0.05, 60); c.position.set(...from); c.lookAt(...to); c.updateMatrixWorld(); return c; };
  function draw(ctx, scene, cam, x, y, w, h, { expose = 1, shadows = true } = {}) {
    const r = GL.get(); if (!r) { ctx.fillStyle = U.C.bg2; ctx.fillRect(x, y, w, h); return GL.render(ctx, scene, cam, x, y, w, h); }
    const keep = [r.toneMapping, r.toneMappingExposure, r.shadowMap.enabled, r.shadowMap.type];
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = expose; r.shadowMap.enabled = shadows; r.shadowMap.type = T.PCFShadowMap;
    try { return GL.render(ctx, scene, cam, x, y, w, h); } finally { [r.toneMapping, r.toneMappingExposure, r.shadowMap.enabled, r.shadowMap.type] = keep; }
  }

  // ---------- shapes ----------
  const geometry = (place, normal, uv, index) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(place, 3)); if (normal) g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (index) g.setIndex(index); return g; };
  // A box whose edges are rounded with radius r, in `strips` steps from one face to the next. r = 0 is a plain box. UVs are meters.
  function slab(w, h, d, r = 0, strips = 4) {
    const half = [w / 2, h / 2, d / 2], place = [], normal = [], uv = [], index = [], n = r > 0 ? Math.max(1, Math.round(strips / 2)) : 0; r = Math.min(r, ...half);
    const line = (s) => { if (!n) return [-s, s]; const end = Array.from({ length: n + 1 }, (_, k) => s - r + r * Math.tan((Math.PI / 4) * (k / n))); return [...end.map((v) => -v).reverse(), ...end]; };
    for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const side of [-1, 1]) {
      const A = line(half[a]), B = line(half[b]), start = place.length / 3;
      for (const v of B) for (const u of A) {
        const p = [0, 0, 0]; p[a] = u; p[b] = v; p[c] = side * half[c];
        const q = p.map((t, k) => U.clamp(t, -half[k] + r, half[k] - r)), dir = p.map((t, k) => t - q[k]), l = Math.hypot(...dir) || 1, face = [0, 0, 0]; face[c] = side;
        const N = n ? dir.map((t) => t / l) : face; place.push(...(n ? q.map((t, k) => t + N[k] * r) : p)); normal.push(...N); uv.push(...(c === 0 ? [-side * p[2] + half[2], p[1] + half[1]] : c === 1 ? [p[0] + half[0], -side * p[2] + half[2]] : [side * p[0] + half[0], p[1] + half[1]]));
      }
      const m = A.length; for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < m - 1; i++) { const s = start + j * m + i; if (side > 0) index.push(s, s + 1, s + m + 1, s, s + m + 1, s + m); else index.push(s, s + m + 1, s + 1, s, s + m, s + m + 1); }
    }
    return geometry(place, normal, uv, index);
  }
  // A profile turned around the y axis. profile = [[radius, y], ...] from the bottom up.
  function turned(profile, n = 32, from = 0) {
    const place = [], uv = [], index = [], m = n + 1; let run = 0;
    profile.forEach(([r, y], j) => { if (j) run += Math.hypot(r - profile[j - 1][0], y - profile[j - 1][1]); for (let k = 0; k <= n; k++) { const a = from + (k / n) * Math.PI * 2; place.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push(k / n, run); } });
    for (let j = 0; j < profile.length - 1; j++) for (let k = 0; k < n; k++) { const s = j * m + k; if (profile[j][0] > 1e-6) index.push(s, s + 1, s + m + 1); if (profile[j + 1][0] > 1e-6) index.push(s, s + m + 1, s + m); }
    const g = geometry(place, null, uv, index); return smoothed(g, 50);
  }
  // Normals for every corner: the average of the faces that meet there, leaving out those that turn away by more than `limit` degrees.
  // 0 gives flat shading and 180 smooths everything.
  function smoothed(source, limit) {
    const g = source.index ? source.toNonIndexed() : source.clone(), p = g.attributes.position, n = new Float32Array(p.count * 3), faces = [], at = new Map(), a = V(), b = V(), c = V(), cos = Math.cos((limit * Math.PI) / 180) - 1e-4;
    for (let k = 0; k < p.count; k += 3) { a.fromBufferAttribute(p, k); b.fromBufferAttribute(p, k + 1).sub(a); c.fromBufferAttribute(p, k + 2).sub(a); const f = b.clone().cross(c), size = f.length(); faces.push([f.normalize().clone(), size]); for (let j = 0; j < 3; j++) { const id = [p.getX(k + j), p.getY(k + j), p.getZ(k + j)].map((v) => Math.round(v * 2e3)).join(); if (!at.has(id)) at.set(id, []); at.get(id).push([k / 3, k + j]); } }
    for (const list of at.values()) for (const [face, corner] of list) { const own = faces[face][0], sum = V(); for (const other of new Set(list.map(([f]) => f))) { const [dir, size] = faces[other]; if (other === face || (limit > 0 && own.dot(dir) >= cos)) sum.addScaledVector(dir, size); } sum.normalize(); if (sum.lengthSq() < 0.5) sum.copy(own); n.set([sum.x, sum.y, sum.z], corner * 3); }
    g.setAttribute('normal', new T.BufferAttribute(n, 3)); return g;
  }
  // A tangent-space normal map from a height function in meters, sampled at the center of every texel.
  function relief(w, h, wide, tall, height, strength = 1) {
    const map = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) map[y * w + x] = height(((x + 0.5) / w) * wide, ((y + 0.5) / h) * tall);
    const wrap = (x, n) => ((x % n) + n) % n, at = (x, y) => map[wrap(y, h) * w + wrap(x, w)];
    return GL.canvasTex(w, h, (c) => { const image = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = ((at(x + 1, y) - at(x - 1, y)) / (2 * wide / w)) * strength, dy = ((at(x, y + 1) - at(x, y - 1)) / (2 * tall / h)) * strength, l = Math.hypot(dx, dy, 1); image.data.set([(-dx / l * 0.5 + 0.5) * 255, (dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * w + x) * 4); } c.putImageData(image, 0, 0); }, { srgb: false });
  }
  const triangles = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.visible) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; }); return n; };
  const free = (root) => root.traverse((o) => o.geometry?.dispose());
  window.Demo.Showroom = { T, V, stage, put, stuff, lens, draw, slab, turned, smoothed, geometry, relief, triangles, free };
})();
