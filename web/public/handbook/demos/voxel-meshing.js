// Voxel meshing. A block of hill cut out of a world of cells, with trees, ore and a cave. Every dig runs the real meshers again:
// all the faces of every cell, the faces that touch air, and those merged by greedy meshing. The lines are the edges of the faces that get drawn.
(() => {
  const { U, define, GL } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 400, VIEW = 340, N = 20, TALL = 17; // cells along each side, and in height
  const MODES = ['Every face', 'Visible faces', 'Merged faces'];
  const TURN = [1.3, 1.4, 4.6]; // seconds for each mode while they take turns
  const GRASS = 1, SOIL = 2, STONE = 3, DEEP = 4, GOLD = 5, GEM = 6, WOOD = 7, LEAF = 8;
  const TINT = { [GRASS]: '#8ccf62', [SOIL]: '#b9764a', [STONE]: '#a9a3bb', [DEEP]: '#77709a', [GOLD]: '#ffcb4a', [GEM]: '#56e0d8', [WOOD]: '#7d4b36', [LEAF]: '#3fa073' };
  const at = (x, y, z) => x + N * (z + N * y);
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < N && y < TALL && z < N;

  function grow() {
    const cells = new Uint8Array(N * N * TALL);
    const top = (x, z) => Math.round(3.5 + 8.5 * Math.exp(-((x - 7) ** 2 + (z - 7) ** 2) / 58) + U.vnoise(x / 5, z / 5, 4) * 2.4);
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      const h = top(x, z);
      for (let y = 0; y < h; y++) {
        const deep = h - 1 - y;
        let kind = deep === 0 ? GRASS : deep < 3 ? SOIL : y < 3 ? DEEP : STONE;
        if (kind >= STONE && U.hash(x >> 1, (y >> 1) * 31 + (z >> 1), 7) > 0.91) kind = U.hash(x >> 1, z >> 1, 3) > 0.5 ? GOLD : GEM;
        const cave = ((x - 9) / 3.4) ** 2 + ((y - 4) / 2.7) ** 2 + ((z - 19) / 6) ** 2;
        if (cave > 1) cells[at(x, y, z)] = kind;
      }
    }
    for (const [x, z] of [[15, 4], [3, 15], [16, 13]]) {
      const y = top(x, z);
      for (let k = 0; k < 2; k++) cells[at(x, y + k, z)] = WOOD;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let k = 2; k < 5; k++) if ((k < 4 || (!a && !b)) && inside(x + a, y + k, z + b)) cells[at(x + a, y + k, z + b)] = LEAF;
    }
    return cells;
  }

  // Calls emit(axis, side, slice, u, v, width, height, kind) for each quad, and returns how many there were.
  const mask = new Uint8Array(N * N), size = [N, TALL, N], spot = [0, 0, 0];
  function mesh(cells, mode, emit) {
    let quads = 0;
    for (let axis = 0; axis < 3; axis++) {
      const a = (axis + 1) % 3, b = (axis + 2) % 3, wide = size[a], high = size[b];
      for (let side = 0; side < 2; side++) for (let slice = 0; slice < size[axis]; slice++) {
        for (let v = 0; v < high; v++) for (let u = 0; u < wide; u++) {
          spot[axis] = slice; spot[a] = u; spot[b] = v;
          const kind = cells[at(spot[0], spot[1], spot[2])];
          spot[axis] += side ? 1 : -1;
          const covered = mode > 0 && kind && inside(spot[0], spot[1], spot[2]) && cells[at(spot[0], spot[1], spot[2])];
          mask[u + v * wide] = covered ? 0 : kind;
        }
        for (let v = 0; v < high; v++) for (let u = 0; u < wide; u++) {
          const kind = mask[u + v * wide];
          if (!kind) continue;
          let w = 1, h = 1;
          if (mode === 2) {
            while (u + w < wide && mask[u + w + v * wide] === kind) w++;
            grow: for (; v + h < high; h++) for (let k = 0; k < w; k++) if (mask[u + k + (v + h) * wide] !== kind) break grow;
          }
          for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) mask[u + k + (v + j) * wide] = 0;
          quads++;
          emit?.(axis, side, slice, u, v, w, h, kind);
        }
      }
    }
    return quads;
  }

  let view;
  function build() {
    const scene = new T.Scene(), sky = document.createElement('canvas'); sky.width = 4; sky.height = 256;
    const s = sky.getContext('2d'), fade = s.createLinearGradient(0, 0, 0, 256);
    [[0, '#2f3f78'], [0.5, '#b9718f'], [0.85, '#f5a981'], [1, '#f0a07c']].forEach(([k, c]) => fade.addColorStop(k, c));
    s.fillStyle = fade; s.fillRect(0, 0, 4, 256);
    scene.background = new T.CanvasTexture(sky); scene.background.colorSpace = T.SRGBColorSpace;
    const sun = new T.DirectionalLight('#fff0cf', 2.5); sun.position.set(9, 15, 5);
    scene.add(sun, new T.HemisphereLight('#cfd9ff', '#8a5b78', 1.5));
    const hill = new T.Group(); scene.add(hill);
    const faces = new T.Mesh(new T.BufferGeometry(), new T.MeshLambertMaterial({ vertexColors: true }));
    const edges = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#1f1735', transparent: true, opacity: 0.62, depthWrite: false }));
    const buried = new T.LineSegments(edges.geometry, new T.LineBasicMaterial({ color: '#fff3d8', transparent: true, opacity: 0.035, depthTest: false, depthWrite: false }));
    faces.frustumCulled = edges.frustumCulled = buried.frustumCulled = false;
    hill.add(faces, edges, buried);
    const bits = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 90); bits.frustumCulled = false; hill.add(bits);
    for (let i = 0; i < 90; i++) { bits.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0)); bits.setColorAt(i, new T.Color('#fff')); }
    const cam = new T.PerspectiveCamera(30, U.W / VIEW, 1, 200);
    return { scene, hill, faces, edges, buried, bits, cam, tints: Object.fromEntries(Object.entries(TINT).map(([k, c]) => [k, new T.Color(c)])), of: null };
  }

  // Puts the quads of one mode on the graphics card.
  function upload(S, mode) {
    const quads = S.count[mode], pos = new Float32Array(quads * 12), nor = new Float32Array(quads * 12), col = new Float32Array(quads * 12), line = new Float32Array(quads * 24), index = new Uint32Array(quads * 6);
    let q = 0; const p = [0, 0, 0], corner = [[0, 0], [1, 0], [1, 1], [0, 1]];
    mesh(S.cells, mode, (axis, side, slice, u, v, w, h, kind) => {
      const a = (axis + 1) % 3, b = (axis + 2) % 3, tint = view.tints[kind === GRASS && axis !== 1 ? SOIL : kind], shade = 0.88 + 0.2 * U.hash(u + slice * 7, v, axis + 2);
      corner.forEach(([i, j], k) => {
        p[axis] = slice + side; p[a] = u + i * w; p[b] = v + j * h;
        const o = (q * 4 + k) * 3;
        for (let c = 0; c < 3; c++) { pos[o + c] = p[c]; nor[o + c] = c === axis ? (side ? 1 : -1) : 0; }
        col[o] = tint.r * shade; col[o + 1] = tint.g * shade; col[o + 2] = tint.b * shade;
        p[axis] += side ? 0.02 : -0.02; // off the face, so the lines do not flicker
        for (let c = 0; c < 3; c++) { line[q * 24 + k * 6 + c] = p[c]; line[q * 24 + ((k + 3) % 4) * 6 + 3 + c] = p[c]; }
      });
      const o = q * 4;
      index.set(side ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2], q * 6);
      q++;
    });
    const geo = new T.BufferGeometry(), wire = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(new T.BufferAttribute(index, 1));
    wire.setAttribute('position', new T.BufferAttribute(line, 3));
    view.faces.geometry.dispose(); view.edges.geometry.dispose();
    view.faces.geometry = geo; view.edges.geometry = view.buried.geometry = wire;
  }

  const recount = (S) => { S.count = MODES.map((_, mode) => mesh(S.cells, mode)); S.version = {}; };

  function aim(S) {
    const { cam } = view, far = 47, turn = S.turn;
    cam.position.set(Math.sin(turn) * far, 27, Math.cos(turn) * far); cam.lookAt(0, -1.3, 0); cam.updateMatrixWorld();
    view.hill.position.set(-N / 2, -6.2, -N / 2); view.hill.updateMatrixWorld();
  }

  // The first cell under a point of the canvas.
  function pick(S, x, y) {
    aim(S);
    const { cam, hill } = view, from = cam.position.clone(), way = new T.Vector3((x / U.W) * 2 - 1, 1 - (y / VIEW) * 2, 0.5).unproject(cam).sub(from).normalize();
    from.sub(hill.position);
    for (let t = 20; t < 90; t += 0.08) {
      const cx = Math.floor(from.x + way.x * t), cy = Math.floor(from.y + way.y * t), cz = Math.floor(from.z + way.z * t);
      if (inside(cx, cy, cz) && S.cells[at(cx, cy, cz)]) return [cx, cy, cz];
    }
    return null;
  }

  function dig(S, hit, reach) {
    let gone = 0; const [x, y, z] = hit, r = Math.ceil(reach);
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
      if (a * a + b * b + c * c > reach * reach || !inside(x + a, y + b, z + c)) continue;
      const i = at(x + a, y + b, z + c), kind = S.cells[i];
      if (!kind) continue;
      S.cells[i] = 0; gone++;
      if (gone % 3 === 1) { S.bits[S.next] = { x: x + a + 0.5, y: y + b + 0.5, z: z + c + 0.5, vx: a * 2 + (S.rand() - 0.5) * 7, vy: 7 + S.rand() * 7, vz: c * 2 + (S.rand() - 0.5) * 7, life: 1, kind }; S.next = (S.next + 1) % 90; }
    }
    if (gone) { recount(S); S.pop = 1; }
  }

  const AUTO = [[330, 120], [262, 175], [385, 190], [300, 105], [210, 200], [345, 235], [420, 165], [290, 215]];
  const showing = (S, P) => {
    const fixed = MODES.indexOf(P.mode);
    if (fixed >= 0) return fixed;
    const t = S.t % (TURN[0] + TURN[1] + TURN[2]);
    return t < TURN[0] ? 0 : t < TURN[0] + TURN[1] ? 1 : 2;
  };

  define('voxel-meshing', {
    h: H,
    tip: 'Press on the hill to dig',
    hint: 'Press or drag on the hill to dig. The lines show every face that is drawn, and the numbers count their triangles. Watch how few are left when hidden faces go and equal neighbors merge.',
    params: [
      { k: 'mode', label: 'Draw', type: 'select', options: ['Take turns', ...MODES], v: 'Take turns' },
      { k: 'reach', label: 'Size of a dig', min: 0.5, max: 4, step: 0.5, v: 2, unit: ' cells' },
      { k: 'lines', label: 'Show the edges of faces', type: 'bool', v: true },
    ],
    init() { const S = { t: 0, turn: 0.62, cells: grow(), bits: [], next: 0, rand: U.rng(5), wait: 1.9, digs: 0, pop: 0, rise: 0 }; recount(S); return S; },
    update(S, dt, P, I) {
      if (!T || !GL.ok()) return;
      view ||= build();
      S.t += dt; S.wait -= dt; S.pop = Math.max(0, S.pop - dt * 3); S.rise = Math.min(1, S.rise + dt * 1.6);
      const on = (...keys) => keys.some((k) => I.keys.has(k));
      S.turn += (on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA')) * 1.4 * dt;
      if (I.auto) {
        S.turn = 0.62 + Math.sin(S.t * 0.35) * 0.4;
        if (S.wait < 0) {
          S.wait = 1.15;
          if (S.digs === 12) { S.digs = 0; S.cells = grow(); S.rise = 0; recount(S); S.wait = 1.8; }
          else { const [x, y] = AUTO[S.digs % AUTO.length], hit = pick(S, x, y); S.digs++; if (hit) dig(S, hit, P.reach); }
        }
      } else if ((I.mouse.clicked || (I.mouse.down && S.wait < 0)) && I.mouse.y < VIEW) {
        S.wait = 0.16; const hit = pick(S, I.mouse.x, I.mouse.y); if (hit) dig(S, hit, P.reach);
      }
      for (const b of S.bits) { if (b.life <= 0) continue; b.life -= dt * 0.9; b.vy -= 26 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!T || !GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      view ||= build();
      const mode = showing(S, P), { scene, cam, bits, hill } = view;
      if (view.of !== S.version || view.mode !== mode) { upload(S, mode); view.of = S.version; view.mode = mode; }
      aim(S);
      const rise = 1 - (1 - S.rise) ** 3; hill.scale.y = Math.max(0.02, rise);
      view.edges.visible = P.lines; view.buried.visible = P.lines && mode === 0;
      const m = new T.Matrix4();
      S.bits.forEach((b, i) => { const k = b.life > 0 ? 0.75 * Math.min(1, b.life * 2) : 0; m.makeScale(k, k, k).setPosition(b.x, b.y, b.z); bits.setMatrixAt(i, m); bits.setColorAt(i, view.tints[b.kind]); });
      for (let i = S.bits.length; i < 90; i++) bits.setMatrixAt(i, m.makeScale(0, 0, 0));
      bits.instanceMatrix.needsUpdate = true; bits.instanceColor.needsUpdate = true;
      GL.render(ctx, scene, cam, 0, 0, U.W, VIEW);

      ctx.fillStyle = '#241b3c'; ctx.fillRect(0, VIEW, U.W, H - VIEW);
      const tone = ['#ff9d8a', '#ffd98a', '#9df0b4'];
      MODES.forEach((name, i) => {
        const x = 8 + i * 210, live = i === mode;
        ctx.fillStyle = live ? tone[i] : '#3a2e59'; ctx.beginPath(); ctx.roundRect(x, VIEW + 7, 204, 46, 10); ctx.fill();
        const ink = live ? '#241b3c' : tone[i];
        U.text(ctx, (S.count[i] * 2).toLocaleString('en-US'), x + 192, VIEW + 39, ink, 23 + (live ? S.pop * 2 : 0), 'right');
        U.text(ctx, name.split(' ')[0], x + 12, VIEW + 27, ink, 13);
        U.text(ctx, U.phone ? name.split(' ')[1] : 'triangles', x + 12, VIEW + 43, ink, 11.5);
      });
    },
  });
})();
