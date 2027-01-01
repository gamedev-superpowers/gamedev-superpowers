// Texture and performance demos rendered on the GPU with three.js (Demo.GL). Counts in the verdicts
// (draw calls, triangles) come from renderer.info for the frame you are looking at.
(() => {
  const { U, define, GL } = window.Demo; const { C } = U; const T = GL.T, D = Demo.Diorama;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ema = (old, v, k = 0.1) => (old == null ? v : old + (v - old) * k);
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  // ---------- Mipmaps ----------
  const MIPCOL = [C.ink, C.blue, C.good, C.accent, C.pink, C.violet, C.teal, C.bad, C.info];
  function mipChain(tint) {
    const base = canvas(256, 256),
      g = base.getContext('2d');
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        g.fillStyle = (x + y) & 1 ? D.paint.snow : D.paint.visor;
        g.fillRect(x * 16, y * 16, 16, 16);
      }
    const plain = [base];
    let prev = base;
    for (let s = 128; s >= 1; s /= 2) {
      const c = canvas(s, s),
        cg = c.getContext('2d');
      cg.imageSmoothingEnabled = true;
      cg.imageSmoothingQuality = 'high';
      cg.drawImage(prev, 0, 0, s, s);
      plain.push(c);
      prev = c;
    }
    if (!tint) return plain;
    return plain.map((c, k) => {
      if (!k) return c;
      const t = canvas(c.width, c.height),
        tg = t.getContext('2d');
      tg.drawImage(c, 0, 0);
      tg.globalAlpha = 0.55;
      tg.fillStyle = MIPCOL[k % MIPCOL.length];
      tg.fillRect(0, 0, t.width, t.height);
      return t;
    });
  }
  define('mipmaps', {
    h: 340,
    hint: 'A checkerboard floor rendered on the GPU while the camera rolls forward. Watch the far half of each lane.',
    params: [
      { k: 'freq', label: 'Checker repeats', min: 10, max: 160, step: 5, v: 100 },
      {
        k: 'filter',
        label: 'Mipmapped lane filter',
        type: 'select',
        options: ['trilinear', 'anisotropic 4×', 'anisotropic 16×'],
        v: 'trilinear',
      },
      { k: 'tint', label: 'Tint each mip level', type: 'bool', v: false },
      { k: 'move', label: 'Camera moves', type: 'bool', v: true },
    ],
    init: () => ({ z: 0 }),
    update(S, dt, P) {
      if (P.move) S.z += dt * 0.12;
    },
    tex(tint) {
      this._tex = this._tex || {};
      if (this._tex[tint]) return this._tex[tint];
      const lv = mipChain(tint),
        mk = (mips) => {
          const t = new T.Texture(lv[0]);
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.colorSpace = T.SRGBColorSpace;
          t.generateMipmaps = false;
          if (mips) {
            t.mipmaps = lv;
            t.minFilter = T.LinearMipmapLinearFilter;
          } else t.minFilter = T.LinearFilter;
          t.needsUpdate = true;
          return t;
        };
      return (this._tex[tint] = [mk(false), mk(true)]);
    },
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('city', 3.65, 9, 48);
      const ramp = new D.Batch();
      for (const side of [-1, 1]) {
        ramp.box(D.paint.slate, side * 4.48, -0.09, -35, 1, 0.19, 78);
        ramp.box(D.paint.brass, side * 4, 0, -35, 0.095, 0.028, 78);
        for (let i = 0; i < 16; i++) {
          ramp.prop(D.lantern(), 4.55 * side, 0, -i * 3.4, 1.86);
          ramp.prop(D.pine(), side * (6.5 + U.hash(i, side) * 2), -1, -i * 3.4, 2.5 + U.hash(side, i) * 3);
        }
      }
      ramp.build(scene);
      const floor = D.place(scene, new T.PlaneGeometry(8, 600), 0, 0, -298, 1, 0, new T.MeshBasicMaterial());
      floor.rotation.x = -Math.PI / 2;
      const cam = new T.PerspectiveCamera(50, 4, 0.1, 1000);
      cam.position.set(0, 1.6, 0);
      return (this._g = { scene, floor, cam });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        tx = this.tex(P.tint),
        r = GL.get(),
        aniso = P.filter.startsWith('aniso') ? parseInt(P.filter.split(' ')[1], 10) : 1;
      if (r) {
        const a = Math.min(aniso, r.capabilities.getMaxAnisotropy());
        if (tx[1].anisotropy !== a) {
          tx[1].anisotropy = a;
          tx[1].needsUpdate = true;
        }
      }
      tx.forEach((t) => {
        t.repeat.set((P.freq * 8) / 600, P.freq);
      });
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'one big picture at every distance',
            good: false,
            verdict: 'flickers far away',
            caption: 'far away, one pixel covers many details and picks one of them at random',
          },
          {
            label: 'smaller copies for the distance',
            good: true,
            verdict: '33% more memory',
            caption: P.tint
              ? 'each color is a smaller copy, half the size of the one before'
              : tx[1].anisotropy <= 1
                ? 'calm, but blurry along the floor: try the anisotropic filter'
                : 'calm and sharp, because it takes extra samples along the floor',
          },
        ],
        (ctx, w, h, i) => {
          const cam = g.cam,
            fovY = (cam.fov * Math.PI) / 180,
            f = h / 2 / Math.tan(fovY / 2);
          cam.aspect = w / h;
          cam.rotation.set(-Math.atan((h / 2 - 51) / f), 0, 0);
          cam.updateProjectionMatrix();
          cam.position.z = -S.z % 3.4;
          g.floor.material.map = tx[i];
          GL.render(ctx, g.scene, cam, 0, 0, w, h);
          if (i && P.tint)
            MIPCOL.forEach((c, k) => {
              ctx.fillStyle = c;
              ctx.fillRect(w - 230 + k * 24, h - 39, 14, 10);
              U.text(ctx, String(k), w - 223 + k * 24, h - 43, C.mute, 9, 'center');
            });
        },
      );
    },
  });

  // ---------- Normal map ----------
  const brickH = (x, y) => {
    const bw = 64,
      bh = 32,
      row = Math.floor(y / bh),
      ox = row % 2 ? bw / 2 : 0,
      mx = (((x + ox) % bw) + bw) % bw,
      my = ((y % bh) + bh) % bh,
      e = Math.min(mx, bw - mx, my, bh - my);
    return Math.min(1, e / 5) * 0.8 + U.vnoise(x / 9, y / 9, 3) * 0.3;
  };
  define('normal-map', {
    h: 400,
    tip: 'Drag to orbit the big view, double-click to reset',
    hint: 'One flat square (2 triangles) lit by a moving light. The small view on the right looks at the same square from the side.',
    params: [
      { k: 'str', label: 'Normal strength', min: 0, max: 3, step: 0.1, v: 1.2 },
      { k: 'flip', label: 'Flip green channel', type: 'bool', v: false },
      { k: 'wire', label: 'Show the triangles', type: 'bool', v: false },
    ],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      // the square is one-sided, so keep the view in front of it
      GL.orbitInput(S, I, null, { yaw: 1.2 });
    },
    scene() {
      if (this._g) return this._g;
      const N = 256,
        hgt = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) hgt[y * N + x] = brickH(x, y);
      const H = (x, y) => hgt[((y + N) % N) * N + ((x + N) % N)];
      const nmap = GL.canvasTex(
        N,
        N,
        (c) => {
          const img = c.createImageData(N, N);
          for (let y = 0; y < N; y++)
            for (let x = 0; x < N; x++) {
              const dx = (H(x + 1, y) - H(x - 1, y)) * 3,
                dy = (H(x, y + 1) - H(x, y - 1)) * 3,
                l = Math.hypot(dx, dy, 1);
              img.data.set([(-dx / l) * 127 + 128, (dy / l) * 127 + 128, (1 / l) * 127 + 128, 255], (y * N + x) * 4);
            }
          c.putImageData(img, 0, 0);
        },
        { srgb: false },
      );
      const albedo = GL.canvasTex(N, N, (c) => {
        const img = c.createImageData(N, N);
        for (let y = 0; y < N; y++)
          for (let x = 0; x < N; x++) {
            const h = H(x, y),
              mortar = h < 0.35,
              v = U.vnoise(x / 5, y / 5, 8) * 18;
            img.data.set(mortar ? [120 + v, 116 + v, 110 + v, 255] : [150 + v, 72 + v * 0.6, 52, 255], (y * N + x) * 4);
          }
        c.putImageData(img, 0, 0);
      });
      const { scene, sun, fill } = D.stage('night', 2.5);
      sun.intensity = 0.22;
      fill.intensity = 0.92;
      const yard = new D.Batch();
      D.island(yard, 0, -1.06, 0, 8, 3, 'night');
      for (const s of [-1, 1]) {
        yard.prop(D.pine(), s * 2.27, -1.05, -0.46, 2.55);
        yard.prop(D.lantern(), s * 1.88, -1.05, 0.54, 1.21);
        D.rock(yard, s * 2.49, -1, 0.44, 0.64);
      }
      yard.prop(D.robot(), 1.43, -1.05, 0, 0.85, -0.62);
      const surround = yard.build(scene);
      surround.layers.set(1);
      const light = new T.PointLight(D.paint.key, 4, 0, 0);
      scene.add(light);
      const bulb = new T.Mesh(new T.SphereGeometry(0.05, 12, 6), new T.MeshBasicMaterial({ color: C.yellow }));
      scene.add(bulb);
      const mats = [
        new T.MeshStandardMaterial({ map: albedo, roughness: 0.8 }),
        new T.MeshStandardMaterial({ map: albedo, normalMap: nmap, roughness: 0.8 }),
      ];
      const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mats[0]);
      scene.add(quad);
      const wire = new T.LineSegments(
        new T.WireframeGeometry(quad.geometry),
        new T.LineBasicMaterial({ color: C.info }),
      );
      wire.position.z = 0.002;
      quad.add(wire);
      const cam = new T.PerspectiveCamera(30, 2, 0.1, 50);
      cam.layers.enable(1);
      cam.position.set(0, 0.32, 5.6);
      cam.lookAt(0, 0, 0);
      const side = new T.PerspectiveCamera(30, 1, 0.1, 50);
      side.position.set(5.3, 0.25, 0.67);
      side.lookAt(0, 0, 0);
      return (this._g = { scene, light, bulb, mats, quad, wire, cam, side, nmapCanvas: nmap.image });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        a = S.t * 0.9;
      g.light.position.set(Math.cos(a) * 1.3, Math.sin(a * 1.3) * 0.9, 0.9);
      g.bulb.position.copy(g.light.position);
      g.quad.rotation.y = 0.16 + 0.14 * Math.sin(S.t * 0.35);
      g.wire.visible = P.wire;
      GL.orbitCam(g.cam, S, [0, 0, 0], { minElev: -0.5, maxElev: 0.9 });
      g.mats[1].normalScale.set(P.str, P.flip ? -P.str : P.str);
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'color only',
            good: false,
            verdict: 'looks flat',
            caption: 'one normal for the whole face, so the light slides over it evenly',
          },
          {
            label: P.flip ? 'normal map, upside down' : 'color and normal map',
            good: !P.flip,
            verdict: P.flip
              ? 'lit from the wrong side'
              : P.str
                ? 'looks carved'
                : 'looks flat',
            caption: P.flip
              ? 'DirectX and OpenGL disagree about up and down, so the bumps turn into holes'
              : 'each pixel reads its own direction from the purple-blue image',
          },
        ],
        (ctx, w, h, i) => {
          g.quad.material = g.mats[i];
          GL.renderViews(ctx, 0, 0, w, h, [
            [g.scene, g.cam, 0, 0, 478, h],
            [g.scene, g.side, 480, 0, 160, h],
          ]);
          U.tag(ctx, 560, h - 34, 'Side view');
          const map = i ? g.nmapCanvas : g.mats[0].map.image;
          ctx.drawImage(map, 13, 47, 64, 64);
          U.tag(ctx, 45, 125, i ? 'Normals' : 'Color');
        },
      );
    },
  });

  // ---------- PBR maps ----------
  define('pbr-maps', {
    h: 320, tip: 'Drag the sphere to orbit, double-click to reset', hint: 'Turn a map off to see what it was doing. Without the metal map, the chips turn back into paint.',
    params: [{ k: 'useR', label: 'Roughness map', type: 'bool', v: true }, { k: 'useM', label: 'Metallic map', type: 'bool', v: true }, { k: 'rough', label: 'Roughness (when the map is off)', min: 0, max: 1, step: 0.05, v: 0.5 },
      { k: 'metal', label: 'Metallic (when the map is off)', min: 0, max: 1, step: 0.05, v: 0 }, { k: 'env', label: 'Environment lighting', type: 'bool', v: true }],
    init: () => ({ t: 0 }), update(S, dt, P, I) { S.t += dt; GL.orbitInput(S, I, [0, 0, 420, 320]); },
    scene: Demo.art.inParts(function* () {
      const w = 512, h = 256, chip = new Uint8Array(w * h);
      for (let y = 0; y < h; y++, yield) for (let x = 0; x < w; x++) { const n = U.vnoise(x / 22, y / 22, 5) * 0.65 + U.vnoise(x / 6, y / 6, 6) * 0.35; chip[y * w + x] = n > 0.66 || (Math.abs(((x * 0.6 + y) % 90) - 45) < 0.8 && U.vnoise(x / 40, y / 40, 7) > 0.5) ? 1 : 0; }
      const paint = (fn, srgb) => GL.canvasTex(w, h, (c) => { const img = c.createImageData(w, h); for (let k = 0; k < w * h; k++) { const v = fn(chip[k], k); img.data.set([v[0], v[1], v[2], 255], k * 4); } c.putImageData(img, 0, 0); }, { srgb });
      const nz = (k) => U.hash(k % w, Math.floor(k / w), 2) * 20;
      const maps = { albedo: paint((m, k) => (m ? [200, 200, 206] : [168 + nz(k), 64, 40]), true) }; yield;
      maps.rough = paint((m, k) => { const v = m ? 40 + nz(k) : 150 + nz(k); return [v, v, v]; }, false); yield;
      maps.metal = paint((m) => (m ? [255, 255, 255] : [0, 0, 0]), false); yield;
      const r = GL.get(); let env = null;
      if (r) { const oven = new T.PMREMGenerator(r), room = new T.RoomEnvironment(), bake = () => oven.fromScene(room, 0.04); let dry; yield GL.compiled(r, () => { dry = bake(); }); dry?.dispose(); env = GL.now(bake).texture; }
      const scene = new T.Scene(); scene.background = new T.Color(C.bg); const sun = new T.DirectionalLight('#ffffff', 2.2); sun.position.set(3, 2.5, 3); scene.add(sun);
      const mat = new T.MeshStandardMaterial({ map: maps.albedo }), ball = new T.Mesh(new T.SphereGeometry(1, 96, 48), mat); scene.add(ball);
      const cam = new T.PerspectiveCamera(30, 1.4, 0.1, 50); cam.position.set(0, 0.4, 4.3); cam.lookAt(0, 0, 0);
      return { scene, mat, ball, maps, env, cam };
    }),
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); const g = this.scene(); if (!g) return; const m = g.mat, r = GL.get();
      m.roughnessMap = P.useR ? g.maps.rough : null; m.metalnessMap = P.useM ? g.maps.metal : null; m.roughness = P.useR ? 1 : P.rough; m.metalness = P.useM ? 1 : P.metal;
      const key = `${P.useR}${P.useM}${P.env}`; if (this._key !== key) { m.needsUpdate = true; this._key = key; }
      g.scene.environment = P.env ? g.env : null; g.ball.rotation.y = S.t * 0.25;
      GL.orbitCam(g.cam, S, [0, 0, 0], { minElev: -1.2, maxElev: 1.2 });
      if (r) { const tone = r.toneMapping; r.toneMapping = T.ACESFilmicToneMapping; GL.render(ctx, g.scene, g.cam, 0, 0, 420, H); r.toneMapping = tone; }
      const maps = [
        ['color', g.maps.albedo, true, C.bad, 'color: only the paint and the metal, with no shadows painted in'],
        ['roughness', g.maps.rough, P.useR, C.ink, 'roughness: white is matte, black is polished'],
        ['metal', g.maps.metal, P.useM, C.info, 'metal: white is bare metal, black is everything else'],
      ];
      U.captions = maps.map(([, , , color, caption]) => ({ color, caption }));
      maps.forEach(([name, texture, on], k) => {
        const y = 30 + k * 98;
        ctx.globalAlpha = on ? 1 : 0.2; ctx.drawImage(texture.image, 448, y, 144, 72); ctx.globalAlpha = 1;
        U.text(ctx, on ? name : `${name} off`, 448, y - 8, on ? C.ink : C.mute, 12);
      });
    },
  });

  // ---------- Draw calls ----------
  define('draw-calls', {
    h: 340,
    hint: 'The same crates drawn two ways. Calls come from this frame. The CPU time is a moving average of renderer submission time.',
    params: [{ k: 'n', label: 'Crates', min: 50, max: 3000, step: 50, v: 400 }],
    init: () => ({ t: 0, ms: [null, null], words: [] }),
    update(S, dt) {
      S.t += dt;
    },
    scene(n) {
      if (this._g?.n === n) return this._g;
      this._g?.scenes.forEach(D.dispose);
      const cols = Math.ceil(Math.sqrt(n * 3.6)),
        rows = Math.ceil(n / cols);
      const a = D.stage('dusk', 3.7, cols, cols * 2).scene;
      const b = D.stage('dusk', 3.7, cols, cols * 2).scene;
      const land = new D.Batch();
      D.island(land, 0, 0, 0, cols + 6, rows + 1.8);
      D.grove(land, cols + 6, -rows / 2 - 1, 'dusk', cols * 0.18);
      for (const side of [-1, 1]) {
        land.prop(D.lantern(), side * (cols / 2 + 1.5), 0, 0, cols * 0.13);
        land.prop(D.robot(), side * (cols / 2 + 1.4), 0, rows * 0.34, cols * 0.092, -side * 0.64);
      }
      const scenery = land.geometry();
      for (const scene of [a, b]) D.place(scene, scenery);
      const geo = D.crate();
      const inst = new T.InstancedMesh(geo, D.lit, n);
      b.add(inst);
      for (let k = 0; k < n; k++) {
        const x = (k % cols) - (cols - 1) / 2,
          z = Math.floor(k / cols) - (rows - 1) / 2;
        const o = D.place(a, geo, x, 0, z, 0.78, U.hash(k, 1) * 0.4 - 0.2);
        o.frustumCulled = false;
        o.updateMatrix();
        o.matrixAutoUpdate = false;
        inst.setMatrixAt(k, o.matrix);
      }
      for (const scene of [a, b]) {
        scene.updateMatrixWorld();
        scene.matrixWorldAutoUpdate = false;
        scene.userData.unsortedOpaque = true;
      }
      const cam = new T.PerspectiveCamera(34, 4, 0.1, 200);
      return (this._g = { n, scenes: [a, b], cam, span: cols + 5 });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(P.n);
      g.cam.position.set(Math.sin(S.t * 0.38) * g.span * 0.086, g.span * 0.41, g.span * 0.68);
      g.cam.lookAt(0, 0.012 * g.span, 0);
      const lanes = [
        {
          label: `${fmt(P.n)} separate crates`,
          good: false,
          caption: 'Each crate needs a call. Both totals include the sky and the island.',
        },
        {
          label: 'Instanced crates',
          good: true,
          caption: 'One call repeats the crate at every transform in the instance buffer.',
        },
      ];
      // phone.js writes the strips before it draws the views, so it shows the count of the frame before
      lanes.forEach((lane, i) => (lane.verdict = S.words[i]));
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const info = GL.render(ctx, g.scenes[i], g.cam, 0, 0, w, h);
        if (!info) return;
        S.ms[i] = S.n === P.n ? ema(S.ms[i], info.submit) : null;
        lanes[i].verdict = S.words[i] =
          `${fmt(info.calls)} calls` + (S.ms[i] == null ? '' : ` · ${S.ms[i].toFixed(2)} ms CPU average`);
        if (i) S.n = P.n;
      });
    },
  });

  // ---------- Frustum culling ----------
  define('frustum-culling', {
    h: 440,
    hint: 'Left: the world from above, with the camera’s view cone. Right: what that camera sees. Calls are counted from the frame.',
    params: [
      { k: 'fov', label: 'Camera field of view', min: 30, max: 110, step: 5, v: 60, unit: '°' },
      { k: 'far', label: 'Far plane', min: 6, max: 30, step: 1, v: 16, unit: ' m' },
      { k: 'spin', label: 'Camera turns', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, yaw: 0 }),
    update(S, dt, P) {
      S.t += dt;
      if (P.spin) S.yaw += dt * 0.4;
    },
    scene() {
      if (this._g) return this._g;
      const rnd = U.rng(11),
        { scene } = D.stage('night', 2, 7, 27);
      const mIn = D.lit,
        mOut = new T.MeshLambertMaterial({ color: D.paint.slate }),
        mWaste = new T.MeshLambertMaterial({ color: C.bad }),
        boxes = [];
      const plot = new D.Batch();
      D.island(plot, 0, 0, 0, 86, 46, 'night');
      plot.build(scene);
      const house = new D.Batch();
      house.box(D.paint.steel, 0, 0.48, 0, 0.92, 0.96, 0.86);
      house.box(D.paint.ember, 0, 1, 0, 1.12, 0.2, 1.11);
      house.box(D.paint.ember, 0, 1.19, 0, 0.79, 0.25, 0.82);
      house.box(D.paint.brass, 0, 0.55, 0.44, 0.36, 0.36, 0.05);
      house.box(D.paint.visor, 0, 1.45, 0, 0.47, 0.26, 0.51);
      const hut = house.geometry();
      for (let k = 0; k < 140; k++) {
        const a = k * 2.4,
          d = 4.8 + Math.sqrt(k / 140) * 15;
        const model = k % 3 === 0 ? D.pine() : k % 3 === 1 ? hut : D.lantern();
        const size = (k % 3 === 0 ? 3.4 : 1.48) * (0.74 + rnd() * 0.52);
        const o = D.place(scene, model, Math.cos(a) * d, 0, Math.sin(a) * d, size, -Math.PI / 2 - a);
        boxes.push(o);
      }
      scene.updateMatrixWorld();
      const map = new T.OrthographicCamera(-22, 22, 13, -13, 0.1, 100);
      map.position.set(0, 5.6, 0);
      map.up.set(0, 0, -1);
      map.lookAt(0, 0, 0);
      const eye = new T.PerspectiveCamera(60, 1, 0.1, 16);
      eye.position.set(0, 1.6, 0);
      const marker = new T.Mesh(
        new T.ConeGeometry(0.6, 1.4, 12).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: C.accent }),
      );
      marker.position.y = 1;
      marker.layers.set(1);
      map.layers.enable(1);
      scene.add(marker);
      return (this._g = {
        scene,
        boxes,
        mIn,
        mOut,
        mWaste,
        map,
        eye,
        marker,
        frustum: new T.Frustum(),
        pm: new T.Matrix4(),
      });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        eye = g.eye;
      eye.fov = P.fov;
      eye.far = P.far;
      eye.aspect = 310 / (H / 2 - 46);
      eye.rotation.set(0, -S.yaw, 0);
      eye.updateProjectionMatrix();
      eye.updateMatrixWorld();
      g.marker.rotation.y = -S.yaw;
      g.pm.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      g.frustum.setFromProjectionMatrix(g.pm);
      const inside = g.boxes.map((b) => g.frustum.intersectsObject(b)),
        nIn = inside.filter(Boolean).length,
        n = g.boxes.length;
      const lanes = [
        {
          label: 'draw the whole village',
          good: false,
          caption: `the ${n - nIn} pink objects are drawn, but nobody sees them`,
        },
        {
          label: 'skip what the camera cannot see',
          good: true,
          caption: `the gray objects are skipped, and the picture is the same`,
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        g.boxes.forEach((o, k) => {
          o.material = inside[k] ? g.mIn : i ? g.mOut : g.mWaste;
          o.frustumCulled = !!i;
        });
        const width = 328,
          height = h - 46;
        g.map.top = 22;
        g.map.bottom = -22;
        g.map.left = (-22 * width) / height;
        g.map.right = -g.map.left;
        g.map.updateProjectionMatrix();
        const views = GL.renderViews(ctx, 0, 0, w, h, [
          [g.scene, g.map, 0, 26, width, height],
          [g.scene, eye, 330, 26, 310, height],
        ]);
        if (views) lanes[i].verdict = `${views[1].calls} calls in camera view`;
        const half = Math.atan(Math.tan((P.fov * Math.PI) / 360) * eye.aspect);
        const point = (x, z) => GL.toScreen([x, 0, z], g.map, 0, 26, width, height);
        const ray = (sign) => {
          const a = -S.yaw + sign * half;
          return point((-Math.sin(a) * P.far) / Math.cos(half), (-Math.cos(a) * P.far) / Math.cos(half));
        };
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 26, width, height);
        ctx.clip();
        ctx.fillStyle = C.yellow + '38';
        ctx.strokeStyle = C.yellow;
        ctx.beginPath();
        ctx.moveTo(...point(0, 0));
        ctx.lineTo(...ray(-1));
        ctx.lineTo(...ray(1));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    },
  });

  // ---------- Level of detail ----------
  const rockGeo = (detail) => {
    const g = new T.IcosahedronGeometry(0.8, detail),
      p = g.attributes.position,
      v = new T.Vector3();
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      const d = v.clone().normalize(),
        s =
          1 +
          0.28 * (U.vnoise(d.x * 2 + 5, d.y * 2 + d.z * 1.3, 4) - 0.5) +
          0.1 * (U.vnoise(d.x * 5, d.z * 5 + d.y, 9) - 0.5);
      v.copy(d.multiplyScalar(0.8 * s));
      p.setXYZ(k, v.x, v.y * 0.8, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  define('level-of-detail', {
    h: 340,
    hint: 'The camera drifts down a rocky path. Tags show the triangle count of nearby rocks. Totals come from the renderer.',
    params: [
      { k: 'd1', label: 'LOD1 from', min: 2, max: 40, step: 1, v: 10, unit: ' m' },
      { k: 'd2', label: 'LOD2 from', min: 5, max: 80, step: 1, v: 25, unit: ' m' },
      { k: 'wire', label: 'Wireframe', type: 'bool', v: true },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) {
      S.t += dt;
    },
    scene() {
      if (this._g) return this._g;
      const geos = [rockGeo(7), rockGeo(1), rockGeo(0)],
        tris = geos.map((g) => g.attributes.position.count / 3);
      const mat = new T.MeshLambertMaterial({ color: D.paint.steel, flatShading: true }),
        wmat = new T.MeshBasicMaterial({ color: C.ink, wireframe: true, transparent: true, opacity: 0.35 });
      const mk = (lod) => {
        const { scene: s } = D.stage('dusk', 3.6, 14, 72);
        const trail = new D.Batch();
        trail.box(U.themes.dusk.ground[1], 0, -0.15, -30, 80, 0.3, 90);
        trail.box(U.themes.desert.ground[1], 0, 0.003, -30, 1.46, 0.04, 90);
        for (let i = 0; i < 26; i++) {
          const side = i % 2 ? 1 : -1;
          trail.prop(D.pine(), side * (5 + U.hash(i, 4) * 5), 0, -i * 2.6, 3 + U.hash(9, i) * 5);
          if (i % 5 === 0) trail.prop(D.lantern(), side * 2.25, 0, -i * 2.6, 1.45);
        }
        trail.prop(D.robot(), 0, 0, -6, 1.66, 0.3);
        trail.build(s);
        const items = [];
        for (let k = 0; k < 14; k++) {
          const z = -3 - k * 4.4,
            x = (k % 2 ? 1 : -1) * [1.3, 2.6, 4.2, 1.8, 3.4, 5.2, 2.2][k % 7]; // varied so no rock hides behind another
          let o;
          if (lod) {
            o = new T.LOD();
            geos.forEach((gg, j) => {
              const m = new T.Mesh(gg, mat);
              m.add(new T.Mesh(gg, wmat));
              o.addLevel(m, 0);
            });
          } else {
            o = new T.Mesh(geos[0], mat);
            o.add(new T.Mesh(geos[0], wmat));
          }
          o.position.set(x, 0.6, z);
          o.rotation.y = k;
          s.add(o);
          items.push(o);
        }
        const lines = [0, 1].map(() => {
          const l = new T.Mesh(new T.PlaneGeometry(40, 0.08), new T.MeshBasicMaterial({ color: C.accent }));
          l.rotation.x = -Math.PI / 2;
          l.position.y = 0.01;
          s.add(l);
          return l;
        });
        return { s, items, lines };
      };
      const cam = new T.PerspectiveCamera(26, 4, 0.1, 300);
      return (this._g = { a: mk(false), b: mk(true), cam, wmat, tris });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        cam = g.cam,
        d1 = Math.min(P.d1, P.d2 - 1),
        d2 = P.d2;
      g.wmat.visible = P.wire;
      cam.position.set(0, 2.1, 4 + Math.sin(S.t * 0.4) * 1.6);
      cam.lookAt(0, 0.25, cam.position.z - 13);
      cam.updateMatrixWorld();
      g.b.items.forEach((o) => {
        o.levels[0].distance = 0;
        o.levels[1].distance = d1;
        o.levels[2].distance = d2;
        o.update(cam);
      });
      const lanes = [
        {
          label: 'full detail everywhere',
          good: false,
          caption: 'even a tiny rock far away costs as much as a near one',
        },
        {
          label: 'simpler shapes far away',
          good: true,
          caption: `rocks get simpler at ${d1} m and again at ${d2} m, where you cannot tell`,
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        const sc = i ? g.b : g.a;
        sc.lines.forEach((l, k) => {
          l.position.z = cam.position.z - (k ? d2 : d1);
          l.visible = !!i;
        });
        const info = GL.render(ctx, sc.s, cam, 0, 0, w, h);
        if (info) lanes[i].verdict = `${fmt(info.triangles)} triangles`;
        const labels = [[w / 2, h * 0.39]];
        for (const o of sc.items) {
          const p = GL.toScreen([o.position.x, 1.64, o.position.z], cam, 0, 0, w, h);
          if (!p || p[1] < 40 || p[1] > h - 30 || p[0] < 25 || p[0] > w - 25) continue;
          if (labels.some(([x, y]) => Math.abs(p[0] - x) < 53 && Math.abs(p[1] - y) < 22)) continue;
          labels.push(p);
          const level = i ? o.getCurrentLevel() : 0;
          U.tag(ctx, ...p, fmt(g.tris[level]), [C.ink, C.accent, C.good][level]);
        }
      });
    },
  });
})();
