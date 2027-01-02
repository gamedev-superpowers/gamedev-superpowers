// 3D chapter. Real GPU rendering through three.js (Demo.GL), story told in stacked lanes: wrong on top, right below.
(() => {
  const { U, define, GL } = window.Demo; const { C } = U; const T = GL.T, D = Demo.Diorama;
  const deg = (r) => (r * 180) / Math.PI;

  // ---------- Z-fighting ----------
  const _zfF32 = new Float32Array(1);
  const _zfU32 = new Uint32Array(_zfF32.buffer);
  function f32Ulp(x) {
    const ax = Math.abs(x);
    if (ax === 0) return 1.401298464324817e-45;
    _zfF32[0] = ax;
    const f0 = _zfF32[0];
    _zfU32[0] += 1;
    return _zfF32[0] - f0;
  }
  function dzStdFixed(z, n, f, bits) {
    return ((z * z * (f - n)) / (f * n)) * (1 / ((1 << bits) - 1)) * 1000;
  }
  function dzStdF32(z, n, f) {
    const d = (f / (f - n)) * (1 - n / z);
    return ((z * z * (f - n)) / (f * n)) * f32Ulp(d) * 1000;
  }
  function dzRevF32(z, n, f) {
    const d = Math.max(1e-38, (n / (f - n)) * (f / z - 1));
    return ((z * z * (f - n)) / (f * n)) * f32Ulp(d) * 1000;
  }
  function dzLog24(z, f) {
    return (((z + 1) * Math.log(f + 1)) / 16777215) * 1000;
  }
  function fmtMm(mm) {
    if (!Number.isFinite(mm)) return '∞';
    if (mm >= 1000) return `${(mm / 1000).toFixed(mm >= 10000 ? 0 : 1)} m`;
    if (mm >= 10) return `${mm.toFixed(0)} mm`;
    if (mm >= 0.1) return `${mm.toFixed(2)} mm`;
    return `${(mm * 1000).toFixed(1)} µm`;
  }

  define('z-fighting', {
    h: 472,
    fidelity: 'live-gpu',
    modelNote:
      'The two road lanes render live on your GPU with WebGL standard or logarithmic depth buffers; the graph below plots exact IEEE-754 float32 Reverse-Z (1→0) versus standard Z ([0, 1]) ULP precision.',
    hint: 'The yellow line is painted 1 mm above the road, and far away the depth buffer cannot tell the two apart, so the paint breaks up. The graph shows the smallest difference it can see at each distance: where a curve is above the yellow line, 1 mm is too little.',
    params: [
      { k: 'near', label: 'Near plane', min: 0.01, max: 1, step: 0.01, v: 0.01, unit: ' m' },
      { k: 'far', label: 'Far plane', min: 500, max: 12000, step: 100, v: 5000, unit: ' m' },
      {
        k: 'depth',
        label: 'Depth buffer',
        type: 'select',
        options: ['16-bit', '24-bit', 'logarithmic (24-bit)'],
        v: '24-bit',
      },
      { k: 'probe', label: 'Inspect distance', min: 5, max: 2000, step: 5, v: 250, unit: ' m' },
      { k: 'factor', label: 'Polygon offset factor', min: -4, max: 0, step: 0.25, v: -1 },
      { k: 'units', label: 'Polygon offset units', min: -8, max: 0, step: 1, v: -1 },
    ],
    init: () => ({ t: 0, m: [null, null], next: 0 }),
    update(S, dt) {
      S.t += dt;
    },
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('desert', 3.5, 140, 520);
      const L = 12000;
      const flat = (w, l, sx, sz, color, y, z) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, l, sx, sz), new T.MeshBasicMaterial({ color, fog: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(0, y, z);
        scene.add(m);
        return m;
      };
      flat(3000, L, 1, 1, U.themes.desert.ground[1], -0.4, -L / 2);
      flat(10, L, 1, 1, D.paint.slate, 0, -L / 2);
      const verge = new D.Batch();
      for (const side of [-1, 1]) {
        verge.box(D.paint.snow, 4.65 * side, 0.004, -300, 0.18, 0.01, 600);
        for (let k = 0; k < 42; k++) {
          const z = -k * 12;
          verge.prop(D.lantern(), side * 5.6, -0.4, z, 3.2);
          verge.prop(D.pine(), side * (10 + U.hash(k, side) * 14), -0.4, z, 5 + U.hash(side, k) * 7);
          D.rock(verge, side * (7 + U.hash(k, 8) * 6), -0.4, z - 3, 2 + U.hash(4, k) * 4, U.themes.desert.ground[2]);
        }
      }
      verge.build(scene);
      // decal: same plane as the road, but cut into 900 strips, so the GPU rounds its depth differently
      // depthFunc Less, as most engines use: a tie goes to whatever is already in the buffer
      const mats = [
          new T.MeshBasicMaterial({ color: C.yellow, fog: false, depthFunc: T.LessDepth }),
          new T.MeshBasicMaterial({ color: C.yellow, fog: false, depthFunc: T.LessDepth, polygonOffset: true }),
        ],
        truth = new T.MeshBasicMaterial({ color: C.yellow, fog: false, depthTest: false });
      const decal = flat(0.54, L - 3, 3, 900, C.yellow, 0, -(L - 3) / 2 - 3);
      decal.renderOrder = 1;
      decal.material.dispose();
      const cam = new T.PerspectiveCamera(8, 4, 0.1, 5000);
      return (this._g = { scene, decal, mats, truth, cam });
    },
    stripe(r, rt, pw, ph) {
      // The 54 cm stripe plus camera sway spans under 12 px either side at the bottom edge.
      const width = 2 * Math.ceil((14 * pw) / 640);
      const pixels = new Uint8Array(width * ph * 4);
      r.readRenderTargetPixels(rt, Math.floor((pw - width) / 2), 0, width, ph, pixels);
      return { pixels, width };
    },
    // fraction of decal pixels that survive the depth test, and the distance where it starts breaking up
    measure(truth, actual, pw, ph, cam) {
      const yellow = new T.Color(C.yellow);
      const isY = (b, i) =>
        Math.abs(b[i] - yellow.r * 255) < 2 &&
        Math.abs(b[i + 1] - yellow.g * 255) < 2 &&
        Math.abs(b[i + 2] - yellow.b * 255) < 2;
      let tSum = 0,
        aSum = 0,
        from = null;
      const band = 4,
        ray = new T.Vector3();
      for (let y0 = 0; y0 < ph; y0 += band) {
        let tb = 0,
          ab = 0;
        for (let y = y0; y < Math.min(ph, y0 + band); y++)
          for (let x = 0; x < pw; x++) {
            const i = (y * pw + x) * 4;
            if (isY(truth, i)) {
              tb++;
              if (isY(actual, i)) ab++;
            }
          }
        tSum += tb;
        aSum += ab;
        if (from == null && tb >= 6 && ab / tb < 0.85) {
          ray
            .set(0, ((y0 + band / 2) / ph) * 2 - 1, 0.5)
            .unproject(cam)
            .sub(cam.position)
            .normalize();
          if (ray.y < 0) from = (cam.position.y / -ray.y) * Math.hypot(ray.x, ray.z);
        }
      }
      return { cov: tSum ? aSum / tSum : 1, from };
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        cam = g.cam,
        kind = P.depth.startsWith('log') ? 'log' : undefined,
        bits = P.depth.startsWith('16') ? 16 : 24;
      g.mats[1].polygonOffsetFactor = P.factor;
      g.mats[1].polygonOffsetUnits = P.units;
      const key = JSON.stringify(P);
      const doMeasure = S.t >= S.next || key !== S.key;
      if (doMeasure) {
        S.key = key;
        S.next = S.t + 0.3;
      }
      const pct = (m) => (m ? `${Math.round(m.cov * 100)}% of the paint` : 'measuring…');
      const lanes = S.m.map((m, i) => ({
        label: i ? 'paint always drawn in front' : 'paint 1 mm above the road',
        good: m ? m.cov >= 0.97 : !!i,
        verdict: pct(m),
        caption: m?.from ? `the stripe starts to flicker about ${Math.round(m.from)} m away` : 'the whole stripe stays solid',
      }));
      const lanesH = 310;
      const probeDist = U.clamp(P.probe, P.near * 1.1, P.far * 0.99);
      U.lanes(ctx, lanesH, lanes, (ctx, w, h, i) => {
        const fovY = (cam.fov * Math.PI) / 180,
          f = h / 2 / Math.tan(fovY / 2),
          pitch = Math.atan((h / 2 - 37) / f);
        cam.near = P.near;
        cam.far = P.far;
        cam.aspect = w / h;
        cam.position.set(Math.sin(S.t * 0.7) * 0.4, 8, -((S.t * 14) % 100)); // a gantry camera 8 m up, looking down the road
        cam.rotation.set(-pitch, 0, 0);
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        g.decal.material = g.mats[i];
        g.decal.position.y = i ? 0 : 0.001;
        g.decal.updateMatrixWorld();
        const res = GL.renderVia(ctx, g.scene, cam, 0, 0, w, h, {
          kind,
          bits,
          key: `zf-${kind}`,
          before: doMeasure
            ? (rt, r, pw, ph) => {
                g.decal.material = g.truth;
                r.setRenderTarget(rt);
                r.render(g.scene, cam);
                const tb = this.stripe(r, rt, pw, ph);
                g.decal.material = g.mats[i];
                return tb;
              }
            : null,
        });
        if (res && res.out) {
          const actual = this.stripe(res.r, res.rt, res.pw, res.ph);
          const m = (S.m[i] = this.measure(res.out.pixels, actual.pixels, actual.width, res.ph, cam));
          lanes[i].verdict = pct(m);
          lanes[i].good = lanes[i].verdictGood = m.cov >= 0.97;
          lanes[i].caption = m.from
            ? `Breaks up from about ${Math.round(m.from)} m`
            : 'No break detected in the visible stripe';
        }
        [100, Math.round(probeDist)].forEach((d, idx) => {
          if (idx === 1 && Math.abs(d - 100) < 25) return;
          const p = GL.toScreen([1.4, 0, cam.position.z - d], cam, 0, 0, w, h);
          if (p && p[1] > 32 && p[1] < h - 18) U.tag(ctx, p[0] + 4, p[1], `${d} m`, idx ? C.info : C.mute, 'left');
        });
      });

      // Live IEEE-754 depth-precision vs distance graph (Standard Z vs Log-Z vs Reverse-Z float32)
      const gy0 = lanesH;
      ctx.fillStyle = C.bg2;
      ctx.fillRect(0, gy0, W, H - gy0);
      ctx.fillStyle = C.line;
      ctx.fillRect(0, gy0, W, 1);

      const isLog = kind === 'log';
      const stdAt = bits === 16 ? dzStdFixed(probeDist, P.near, P.far, 16) : dzStdF32(probeDist, P.near, P.far);
      const revAt = dzRevF32(probeDist, P.near, P.far);
      const logAt = dzLog24(probeDist, P.far);
      U.text(ctx, U.phone ? 'Smallest gap it can see' : 'Smallest gap the depth can see, by distance', 12, gy0 + 16, C.ink, 11);
      const readout = isLog
        ? `${Math.round(probeDist)} m: standard ${fmtMm(stdAt)} · log ${fmtMm(logAt)} · reverse ${fmtMm(revAt)}`
        : `${Math.round(probeDist)} m: standard ${fmtMm(stdAt)} · reverse ${fmtMm(revAt)}`;
      U.text(ctx, readout, W - 12, gy0 + 16, C.good, 10.5, 'right', U.MONO);

      const gx = 54,
        gy = gy0 + 25,
        gw = W - 70,
        gh = 98;
      ctx.fillStyle = C.bg;
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = C.grid;
      ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, gh - 1);

      const zMin = Math.max(0.05, P.near),
        zMax = P.far;
      const logZ0 = Math.log10(zMin),
        logZ1 = Math.log10(zMax);
      const logY0 = -3,
        logY1 = 5; // 1 µm (1e-3 mm) to 100 m (1e5 mm)
      const xOf = (z) => gx + ((Math.log10(z) - logZ0) / (logZ1 - logZ0)) * gw;
      const yOf = (mm) => gy + gh - ((U.clamp(Math.log10(Math.max(1e-6, mm)), logY0, logY1) - logY0) / (logY1 - logY0)) * gh;

      // Y grid lines & labels
      [
        [-3, '1 µm'],
        [-1, '0.1 mm'],
        [0, '1 mm'],
        [2, '10 cm'],
        [4, '10 m'],
      ].forEach(([e, lab]) => {
        const y = yOf(10 ** e);
        ctx.strokeStyle = e === 0 ? C.yellow + '88' : C.grid;
        ctx.setLineDash(e === 0 ? [4, 3] : []);
        ctx.beginPath();
        ctx.moveTo(gx, y + 0.5);
        ctx.lineTo(gx + gw, y + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        U.text(ctx, lab, gx - 5, y + 3, e === 0 ? C.yellow : C.mute, 9, 'right', U.MONO);
      });

      // X grid lines & labels
      [0.1, 1, 10, 100, 1000, 10000].forEach((z) => {
        if (z < zMin * 0.99 || z > zMax * 1.01) return;
        const x = xOf(z);
        ctx.strokeStyle = C.grid;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, gy);
        ctx.lineTo(x + 0.5, gy + gh);
        ctx.stroke();
        const lab = z >= 1000 ? `${z / 1000} km` : `${z} m`;
        U.text(ctx, lab, x, gy + gh + 12, C.mute, 9, 'center', U.MONO);
      });

      // Plot curves (clipped to plot box)
      ctx.save();
      ctx.beginPath();
      ctx.rect(gx, gy, gw, gh);
      ctx.clip();
      const plotCurve = (fn, color, width, dash = []) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash(dash);
        ctx.beginPath();
        const N = 180;
        for (let k = 0; k <= N; k++) {
          const z = 10 ** U.lerp(logZ0, Math.log10(zMax * 0.998), k / N);
          const x = xOf(z),
            y = yOf(fn(z));
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };
      if (bits === 16) plotCurve((z) => dzStdF32(z, P.near, P.far), C.accent + '88', 1.2, [3, 3]);
      plotCurve((z) => (bits === 16 ? dzStdFixed(z, P.near, P.far, 16) : dzStdF32(z, P.near, P.far)), C.bad, 2);
      plotCurve((z) => dzLog24(z, P.far), C.info, isLog ? 2 : 1.3, isLog ? [] : [4, 3]);
      plotCurve((z) => dzRevF32(z, P.near, P.far), C.good, 2);

      // Measured GPU break-up distance marker from lane 0
      if (S.m[0]?.from && S.m[0].from >= zMin && S.m[0].from <= zMax) {
        const fx = xOf(S.m[0].from);
        ctx.strokeStyle = C.accent + '99';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(fx, gy);
        ctx.lineTo(fx, gy + gh);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Inspect distance cursor + intersection dots
      const px = xOf(probeDist);
      ctx.strokeStyle = C.ink + '77';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, gy);
      ctx.lineTo(px, gy + gh);
      ctx.stroke();
      U.circle(ctx, px, yOf(stdAt), 3.5, C.bad, C.bg);
      if (isLog) U.circle(ctx, px, yOf(logAt), 3.5, C.info, C.bg);
      U.circle(ctx, px, yOf(revAt), 3.5, C.good, C.bg);
      ctx.restore();
      ctx.lineWidth = 1;

      // Legend row
      const ly = gy + gh + 28;
      const items = [
        [C.bad, bits === 16 ? 'standard, 16 bits' : 'standard, 24 bits'],
        [C.info, 'logarithmic, 24 bits'],
        [C.good, 'Reverse-Z, 32-bit float'],
        [C.yellow, '1 mm, the gap of the paint'],
      ];
      let lx = gx;
      items.forEach(([col, lab]) => {
        ctx.fillStyle = col;
        ctx.fillRect(lx, ly - 5, 10, 3);
        U.text(ctx, lab, lx + 14, ly, C.mute, 9.5);
        lx += ctx.measureText(lab).width + 28;
      });
    },
  });

  // ---------- Fragment shader (WebGL) ----------
  const FS = {
    stripes: 'float v = sin((uv.x + uv.y) * uScale * 6.283 + uTime * uSpeed) * 0.5 + 0.5;',
    rings: 'float v = sin(length(uv - 0.5) * uScale * 12.0 - uTime * uSpeed * 2.0) * 0.5 + 0.5;',
    plasma: 'vec2 p = uv * uScale; float v = sin(p.x + uTime * uSpeed) + sin(p.y + uTime * uSpeed * 0.7) + sin(p.x + p.y + uTime * uSpeed * 0.5) + sin(length(p) + uTime); v = v * 0.125 + 0.5;',
    dissolve: 'vec2 p = floor(uv * uScale * 8.0); float n = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float th = fract(uTime * uSpeed * 0.15); float v = step(th, n) - step(th, n - 0.04) * 0.0; if (n < th + 0.03 && n > th) v = 2.0;',
  };
  const FW = 160, FH = 132, CELLS = 12;
  define('fragment-shader', {
    h: 320, fidelity: 'live-gpu', tip: 'Drag the white square over the moving stripes', hint: 'Each tile on the right shows one output from the shader. Change the pattern or scale and inspect an edge.',
    params: [{ k: 'pat', label: 'Pattern', type: 'select', options: Object.keys(FS), v: 'stripes' }, { k: 'scale', label: 'Scale', min: 0.5, max: 10, step: 0.1, v: 3 }, { k: 'speed', label: 'Speed', min: 0, max: 5, step: 0.1, v: 1 },
      { k: 'hueA', label: 'First color', min: 0, max: 360, step: 1, v: 35 }, { k: 'hueB', label: 'Second color', min: 0, max: 360, step: 1, v: 178 }],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      if (I.mouse.down) {
        S.px = U.clamp(Math.round(I.mouse.x / 2 - CELLS / 2), 0, FW - CELLS);
        S.py = U.clamp(Math.round((I.mouse.y - 28) / 2 - CELLS / 2), 0, FH - CELLS);
      }
    },
    gl(P) {
      if (!this._g) { const cv = document.createElement('canvas'); cv.width = FW; cv.height = FH; const gl = cv.getContext('webgl', { preserveDrawingBuffer: true }); this._g = { cv, gl, progs: {} };
        if (gl) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); } }
      const g = this._g, gl = g.gl; if (!gl) return null;
      if (!g.progs[P.pat]) { const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
        const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 vUv; void main(){ vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }'));
        gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision mediump float; varying vec2 vUv; uniform float uTime, uScale, uSpeed; uniform vec3 uColorA, uColorB;
          void main(){ vec2 uv = vUv; ${FS[P.pat]} vec3 c = v > 1.5 ? vec3(1.0, 0.8, 0.3) : mix(uColorA, uColorB, v); gl_FragColor = vec4(c, 1.0); }`));
        gl.linkProgram(p); g.progs[P.pat] = p; }
      return g;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); const g = this.gl(P);
      if (!g) { U.text(ctx, 'WebGL is not available in this browser.', W / 2, H / 2, C.bad, 13, 'center'); return; }
      const gl = g.gl, p = g.progs[P.pat]; gl.viewport(0, 0, FW, FH); gl.useProgram(p);
      const tint = (hue) => [0, 8, 4].map((n) => { const k = (n + hue / 30) % 12; return 0.6 - 0.2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
      gl.uniform1f(gl.getUniformLocation(p, 'uTime'), S.t); gl.uniform1f(gl.getUniformLocation(p, 'uScale'), P.scale); gl.uniform1f(gl.getUniformLocation(p, 'uSpeed'), P.speed);
      gl.uniform3fv(gl.getUniformLocation(p, 'uColorA'), tint(P.hueA)); gl.uniform3fv(gl.getUniformLocation(p, 'uColorB'), tint(P.hueB));
      const loc = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      const px = S.px ?? 96, py = S.py ?? 60;
      U.pair(ctx, H, [
        { label: 'the whole picture', good: null, verdict: `${(FW * FH).toLocaleString('en-US')} output pixels`, caption: 'one small program decides the color of one pixel' },
        { label: 'the small square, enlarged', good: null, verdict: `${CELLS * CELLS} magnified pixels`, caption: 'the shader uses the same clock at every position' },
      ], (c, w, top, base, i) => {
        if (!i) { U.blit(c, g.cv, 0, top, w, base - top); c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(px * 2 - 1, top + py * 2 - 1, CELLS * 2 + 2, CELLS * 2 + 2); c.lineWidth = 1; return; }
        const size = 20, left = (w - CELLS * size) / 2, up = top + (base - top - CELLS * size) / 2;
        c.imageSmoothingEnabled = false; c.drawImage(g.cv, px, py, CELLS, CELLS, left, up, CELLS * size, CELLS * size); c.imageSmoothingEnabled = true;
        c.fillStyle = C.bg; for (let k = 0; k <= CELLS; k++) { c.fillRect(left + k * size - 1, up, 2, CELLS * size); c.fillRect(left, up + k * size - 1, CELLS * size, 2); }
      });
    },
  });


  // ---------- Billboarding ----------
  const NPC = [
    ['Pip', 0.8, C.accent],
    ['Brute', 0.45, C.bad],
    ['Mint', 1, C.teal],
  ];
  define('billboarding', {
    h: 420,
    fidelity: 'live-gpu',
    tip: 'Drag to turn the camera', hint: 'Drag to turn the camera. The party stays in formation. Each plate faces +Z until billboarding rotates it.',
    params: [
      {
        k: 'mode',
        label: 'Billboard mode',
        type: 'select',
        options: ['copy camera rotation', 'yaw only (stays upright)'],
        v: 'copy camera rotation',
      },
      { k: 'roll', label: 'Head roll (VR)', min: -40, max: 40, step: 1, v: 0, unit: '°' },
      { k: 'camH', label: 'Camera height', min: 0.5, max: 8, step: 0.1, v: 2.6, unit: ' m' },
    ],
    init: () => ({ t: 0, yaw: 0.2, drag: null }),
    update(S, dt, P, I) {
      S.t += dt;
      const m = I.mouse;
      if (m.down && m.inside) {
        if (S.drag) S.yaw -= (m.x - S.drag) * 0.012;
        S.drag = m.x;
      } else S.drag = null;
      if (I.auto) S.yaw += dt * 0.45;
    },
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('dusk', 3, 26, 48);
      const field = new D.Batch();
      D.island(field, 0, 0, 0, 12, 5);
      for (const s of [-1, 1]) {
        field.prop(D.pine(), s * 5, 0, -1, 3.4);
        field.prop(D.pine(), s * 4.1, 0, -1.7, 2.1);
        field.prop(D.lantern(), s * 4, 0, 1, 1.5);
        D.rock(field, s * 4.8, 0, 1, 1);
      }
      const camp = new T.Group();
      scene.add(camp);
      field.build(camp);
      const actors = [];
      const plates = NPC.map(([name, hp, color], k) => {
        const x = (k - 1) * 2.75;
        const actor = D.place(camp, k === 1 ? D.brute() : D.robot(color), x, 0, 0, k === 1 ? 1.62 : 1.42);
        actors.push(actor);
        D.shadow(camp, x, 0, 2, 1.24);
        const tex = GL.canvasTex(256, 96, (c, w, h) => {
          c.fillStyle = C.bg;
          c.fillRect(0, 0, w, h);
          c.font = U.font(46, 700);
          c.fillStyle = C.ink;
          c.textAlign = 'center';
          c.fillText(name, w / 2, 53);
          U.bar(c, 14, 66, w - 28, 15, hp, color);
        });
        return D.place(
          scene,
          new T.PlaneGeometry(2.16, 0.81),
          x,
          2.28,
          0,
          1,
          0,
          new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
        );
      });
      return (this._g = { scene, plates, camp, actors, cam: new T.PerspectiveCamera(24, 3, 0.1, 60) });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        cam = g.cam,
        roll = (P.roll * Math.PI) / 180,
        spherical = P.mode.startsWith('copy');
      const radius = 11.3 + Math.abs(Math.sin(roll)) * 15;
      cam.position.set(Math.sin(S.yaw) * radius, P.camH, Math.cos(S.yaw) * radius);
      cam.lookAt(0, 1.36, 0);
      g.camp.rotation.y = S.yaw + 0.37 * Math.cos(S.yaw);
      g.camp.updateMatrixWorld();
      g.actors.forEach((actor, k) => {
        actor.rotation.y = 0.28 * (1 - k) + 0.15 * Math.sin(S.t * 1.5 + k);
        actor.scale.y = (k === 1 ? 1.62 : 1.42) + 0.045 * Math.sin(S.t * 3 + k);
        g.plates[k].position.set((k - 1) * 2.75, 2.27, 0).applyMatrix4(g.camp.matrixWorld);
      });
      cam.rotateZ(roll);
      cam.updateMatrixWorld();
      const n = new T.Vector3(),
        toCam = new T.Vector3(),
        states = [[], []];
      [0, 1].forEach((i) =>
        g.plates.forEach((p) => {
          if (!i) p.rotation.set(0, 0, 0);
          else if (spherical) p.quaternion.copy(cam.quaternion);
          else p.rotation.set(0, Math.atan2(cam.position.x - p.position.x, cam.position.z - p.position.z), 0);
          p.updateMatrixWorld();
          n.set(0, 0, 1).applyQuaternion(p.quaternion);
          const d = n.dot(toCam.copy(cam.position).sub(p.position).normalize());
          states[i].push({ d, q: p.quaternion.clone() });
        }),
      );
      const ok = states.map((s) => s.filter((x) => x.d > 0.35).length);
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'fixed name plates',
            good: false,
            verdict: `${ok[0]} of 3 can be read`,
            verdictGood: ok[0] === 3,
            caption: 'From the side the plates disappear. From behind the names read backwards.',
          },
          {
            label: 'plates that turn to you',
            good: true,
            verdict: `${ok[1]} of 3 can be read`,
            caption: P.roll
              ? spherical
                ? 'tilt your head: plates stay level with the screen, tilted against the world'
                : 'tilt your head: plates stay level with the world'
              : 'turned toward the camera every frame',
          },
        ],
        (ctx, w, h, i) => {
          g.plates.forEach((p, k) => p.quaternion.copy(states[i][k].q));
          GL.render(ctx, g.scene, cam, 0, 0, w, h);
        },
      );
    },
  });

  // ---------- Normals ----------
  define('normals', {
    h: 360,
    fidelity: 'live-gpu',
    tip: 'Drag to orbit the hill, double-click to reset',
    hint: 'A lit hill with its normals drawn as cyan lines; the bulb circles it. Green faces count as walkable floor (normal.y above the threshold), red ones are too steep.',
    params: [
      { k: 'th', label: 'Walkable if normal.y >', min: 0, max: 1, step: 0.01, v: 0.8 },
      {
        k: 'shade',
        label: 'Normals stored',
        type: 'select',
        options: ['per face (flat)', 'per vertex, averaged (smooth)'],
        v: 'per face (flat)',
      },
      { k: 'lines', label: 'Show normal lines', type: 'bool', v: true },
    ],
    init: () => ({ t: 0 }),
    update(S, dt, P, I) {
      S.t += dt;
      GL.orbitInput(S, I);
    },
    hill(smooth, th) {
      const key = `${smooth}|${th}`;
      if (this._hill && this._hill.key === key) return this._hill;
      if (this._hill) this._hill.parts.forEach((o) => o.geometry.dispose());
      let geo = new T.PlaneGeometry(9, 3.4, 26, 10);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k),
          z = pos.getZ(k);
        pos.setY(
          k,
          1.4 * Math.exp(-((x + 1.6) ** 2) / 1.4 - (z * z) / 1.1) +
            0.9 * Math.exp(-((x - 2.4) ** 2) / 0.35 - (z * z) / 0.9) +
            0.12 * U.vnoise(x * 1.7 + 9, z * 1.7, 3),
        );
      }
      if (smooth) {
        geo.computeVertexNormals();
        geo = geo.toNonIndexed();
      } else {
        geo = geo.toNonIndexed();
        geo.computeVertexNormals();
      }
      const mk = (flip) => {
        const g = geo.clone(),
          nr = g.attributes.normal,
          p = g.attributes.position,
          col = [],
          lines = [],
          a = new T.Vector3(),
          b = new T.Vector3(),
          c = new T.Vector3(),
          nn = new T.Vector3();
        let area = 0,
          walk = 0;
        if (flip) for (let k = 0; k < nr.count; k++) nr.setXYZ(k, -nr.getX(k), -nr.getY(k), -nr.getZ(k));
        for (let t = 0; t < p.count; t += 3) {
          a.fromBufferAttribute(p, t);
          b.fromBufferAttribute(p, t + 1);
          c.fromBufferAttribute(p, t + 2);
          nn.set(0, 0, 0);
          for (let v = 0; v < 3; v++) nn.add(new T.Vector3().fromBufferAttribute(nr, t + v));
          nn.normalize();
          const ar = new T.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).length() / 2,
            ok = nn.y > th;
          area += ar;
          if (ok) walk += ar;
          const rgb = new T.Color(ok ? C.good : D.paint.ember);
          for (let v = 0; v < 3; v++) col.push(rgb.r, rgb.g, rgb.b);
          if ((t / 3) % 5 === 0) {
            const m = a.clone().add(b).add(c).divideScalar(3);
            lines.push(m.x, m.y, m.z, m.x + nn.x * 0.32, m.y + nn.y * 0.32, m.z + nn.z * 0.32);
          }
        }
        g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        const lg = new T.BufferGeometry();
        lg.setAttribute('position', new T.Float32BufferAttribute(lines, 3));
        return { mesh: new T.Mesh(g, this._mat), lines: new T.LineSegments(lg, this._lineMat), walk: walk / area };
      };
      this._mat = this._mat || new T.MeshLambertMaterial({ vertexColors: true });
      this._lineMat =
        this._lineMat || new T.LineBasicMaterial({ color: C.info, transparent: true, opacity: 0.7, depthTest: false });
      const v = [mk(true), mk(false)];
      geo.dispose();
      return (this._hill = { key, v, parts: v.flatMap((x) => [x.mesh, x.lines]) });
    },
    scene() {
      if (this._g) return this._g;
      const { scene, sun, fill } = D.stage('night');
      sun.intensity = 0.5;
      fill.intensity = 1.12;
      const b = new D.Batch();
      D.island(b, 0, -0.03, 0, 13, 3.5, 'night');
      for (const s of [-1, 1]) {
        b.prop(D.pine(), 5.6 * s, 0, -0.61, 2.6);
        b.prop(D.pine(), 6.2 * s, 0, -0.94, 1.6);
        b.prop(D.robot(), s * 4.9, 0, 0.64, 0.93, -s * 0.6);
        D.rock(b, 5.9 * s, 0, 0.58, 0.73);
      }
      b.build(scene);
      const light = new T.PointLight(D.paint.key, 3, 0, 0);
      scene.add(light);
      const bulb = D.place(
        scene,
        new T.OctahedronGeometry(0.17),
        0,
        0,
        0,
        1,
        0,
        new T.MeshBasicMaterial({ color: C.yellow }),
      );
      const holder = new T.Group();
      scene.add(holder);
      const cam = new T.PerspectiveCamera(33, 4, 0.1, 100);
      cam.position.set(0, 4.4, 7.4);
      cam.lookAt(0, 0.54, 0);
      return (this._g = { scene, light, bulb, holder, cam });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        hill = this.hill(P.shade.includes('smooth'), P.th),
        a = S.t * 0.7;
      g.light.position.set(Math.sin(a) * 3.6, 1.9, Math.cos(a) * 1.8);
      g.bulb.position.copy(g.light.position);
      GL.orbitCam(g.cam, S, [0, 0.54, 0]);
      const pct = hill.v.map((x) => Math.round(x.walk * 100)),
        slope = deg(Math.acos(P.th)).toFixed(0);
      U.lanes(
        ctx,
        H,
        [
          {
            label: 'arrows point inside',
            good: false,
            verdict: `${pct[0]}% can be walked on`,
            caption: 'the side near the lamp goes dark, and the game thinks every floor is a ceiling',
          },
          {
            label: 'arrows point outside',
            good: true,
            verdict: `${pct[1]}% can be walked on`,
            caption: `light is right, and slopes under ${slope}° count as floor`,
          },
        ],
        (ctx, w, h, i) => {
          g.holder.clear();
          g.holder.add(hill.v[i].mesh);
          if (P.lines) g.holder.add(hill.v[i].lines);
          GL.render(ctx, g.scene, g.cam, 0, 0, w, h);
          const b = GL.toScreen(g.bulb.position, g.cam, 0, 0, w, h);
          if (b) U.glow(ctx, b[0], b[1], 23, C.yellow, 0.35);
        },
      );
    },
  });

  // ---------- Quaternions ----------
  const PRESETS = {
    'yaw −170° → +170°': [
      [-170, 0, 0],
      [170, 0, 0],
    ],
    'wide 150° arc (SLERP vs NLERP)': [
      [-105, 15, 0],
      [105, -15, 0],
    ],
    'two axes': [
      [0, 0, 0],
      [120, 70, 0],
    ],
    'through pitch 90° (gimbal)': [
      [0, 80, 0],
      [90, 80, 90],
    ],
  };
  const rad = (d) => (d * Math.PI) / 180;
  const toQ = (a) => new T.Quaternion(a[0], a[1], a[2], a[3]);
  const qDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  function qNlerp(a, b, t, shortPath = true) {
    let d = qDot(a, b);
    if (shortPath && d < 0) b = [-b[0], -b[1], -b[2], -b[3]];
    const r = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
    const l = Math.hypot(r[0], r[1], r[2], r[3]) || 1;
    return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
  }
  function qAngleDeg(a, b) {
    return deg(2 * Math.acos(U.clamp(Math.abs(qDot(a, b)), 0, 1)));
  }
  function ringLine(radius, axis, color) {
    const pts = [];
    for (let k = 0; k <= 48; k++) {
      const a = (k / 48) * Math.PI * 2,
        c = Math.cos(a) * radius,
        s = Math.sin(a) * radius;
      if (axis === 'y') pts.push(c, 0, s);
      else if (axis === 'x') pts.push(0, c, s);
      else pts.push(c, s, 0);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    return new T.Line(g, new T.LineBasicMaterial({ color, transparent: true, opacity: 0.78 }));
  }

  define('quaternions', {
    h: 396,
    fidelity: 'live-gpu',
    modelNote:
      'Both 3D ships, Euler gimbal rings, and trails render live on your GPU with real Euler YXZ composition, SLERP, and NLERP quaternion math computed every frame.',
    tip: 'Drag on canvas to pitch into 90° gimbal lock',
    hint: 'Top: Euler Y→X→Z angles with 3D gimbal rings (cyan yaw, yellow pitch, pink roll). Bottom: quaternion SLERP or NLERP with optional double-cover sign flip. Drag anywhere on the canvas (or turn off Auto-animate) to pitch to ±90° and feel Euler yaw & roll collapse onto one axis while the quaternion keeps rolling freely.',
    params: [
      {
        k: 'pre',
        label: 'Rotation preset',
        type: 'select',
        options: Object.keys(PRESETS),
        v: 'yaw −170° → +170°',
        reset: true,
      },
      {
        k: 'interp',
        label: 'Quaternion blend',
        type: 'select',
        options: ['SLERP', 'NLERP'],
        v: 'SLERP',
        reset: true,
      },
      { k: 'short', label: 'Shortest path (flip if dot < 0)', type: 'bool', v: true, reset: true },
      { k: 'auto', label: 'Auto-animate sweep', type: 'bool', v: true },
      { k: 'roll', label: 'Manual roll (test lock)', min: -180, max: 180, step: 5, v: 0, unit: '°' },
    ],
    init: () => ({
      t: 0,
      last: -1,
      trail: [[], []],
      swept: [0, 0],
      qs: null,
      b: null,
      euler: [0, 0, 0],
      manual: false,
      drag: null,
      mEuler: [15, 86, 0],
      mQuat: U.q.euler(rad(15), rad(86), 0),
      lastRoll: 0,
    }),
    orient(P, u) {
      const [A, B] = PRESETS[P.pre],
        qa = U.q.euler(rad(A[0]), rad(A[1]), rad(A[2])),
        qb = U.q.euler(rad(B[0]), rad(B[1]), rad(B[2])),
        eu = [U.lerp(A[0], B[0], u), U.lerp(A[1], B[1], u), U.lerp(A[2], B[2], u)];
      const qBlend = P.interp === 'NLERP' ? qNlerp(qa, qb, u, P.short) : U.q.slerp(qa, qb, u, P.short);
      return {
        qs: [U.q.euler(rad(eu[0]), rad(eu[1]), rad(eu[2])), qBlend, U.q.slerp(qa, qb, u, true)],
        eu,
        qa,
        qb,
        rawDot: qDot(qa, qb),
      };
    },
    update(S, dt, P, I) {
      S.t += dt;
      const m = I?.mouse;
      const dragging = !!(m && m.down && m.inside);
      if (dragging) {
        if (!S.drag) {
          if (!S.manual && P.auto) {
            S.mEuler = [...S.euler];
            S.mEuler[2] = P.roll;
            S.mQuat = U.q.euler(rad(S.mEuler[0]), rad(S.mEuler[1]), rad(S.mEuler[2]));
            S.lastRoll = P.roll;
          }
          S.drag = [m.x, m.y];
        } else {
          const dx = m.x - S.drag[0],
            dy = m.y - S.drag[1];
          S.drag = [m.x, m.y];
          const dYaw = dx * 0.55,
            dPitch = dy * 0.55;
          S.mEuler[0] = ((S.mEuler[0] + dYaw + 540) % 360) - 180;
          S.mEuler[1] = U.clamp(S.mEuler[1] + dPitch, -90, 90);
          // Quaternion applies incremental world-yaw and camera-pitch smoothly with no pole clamp
          S.mQuat = U.q.mul(U.q.axis([0, 1, 0], rad(dYaw)), U.q.mul(U.q.axis([1, 0, 0], rad(dPitch)), S.mQuat));
          const len = Math.hypot(...S.mQuat) || 1;
          S.mQuat = S.mQuat.map((x) => x / len);
        }
        S.manual = true;
      } else {
        S.drag = null;
        if (P.auto && I?.auto) S.manual = false;
      }

      const inManual = !P.auto || S.manual;
      if (inManual) {
        const dRoll = P.roll - S.lastRoll;
        if (Math.abs(dRoll) > 1e-6) {
          S.mEuler[2] = P.roll;
          S.mQuat = U.q.mul(S.mQuat, U.q.axis([0, 0, 1], rad(dRoll)));
          const len = Math.hypot(...S.mQuat) || 1;
          S.mQuat = S.mQuat.map((x) => x / len);
          S.lastRoll = P.roll;
        } else {
          S.mEuler[2] = P.roll;
        }
        const qE = U.q.euler(rad(S.mEuler[0]), rad(S.mEuler[1]), rad(S.mEuler[2]));
        S.euler = S.mEuler;
        S.qs = [qE, S.mQuat, S.mQuat];
        S.b = { i: 1, u: 0.5, name: 'manual' };
        [0, 1].forEach((i) => {
          const n = new T.Vector3(0, 0, 1.05).applyQuaternion(toQ(S.qs[i])),
            tr = S.trail[i];
          if (tr.length && tr[tr.length - 1].distanceTo(n) < 0.015) return;
          tr.push(n);
          if (tr.length > 180) tr.shift();
        });
        return;
      }

      // Auto-animate linear sweep (linear u so SLERP constant angular velocity vs NLERP speed-up is exact)
      const b = (S.b = U.beat(S.t, [
          ['hold', 0.5],
          ['turn', 2.2],
          ['result', 1.6],
        ])),
        u = b.i === 0 ? 0 : b.i === 2 ? 1 : b.u;
      if (b.i === 0 && S.last !== 0) {
        S.trail = [[], []];
        S.swept = [0, 0];
      }
      S.last = b.i;
      const o = this.orient(P, u);
      S.qs = o.qs;
      S.euler = o.eu;
      S.rawDot = o.rawDot;
      S.u = u;
      if (b.i === 1 || (b.i === 2 && S.trail[0].length && S.trail[0].length < 600))
        [0, 1].forEach((i) => {
          const n = new T.Vector3(0, 0, 1.05).applyQuaternion(toQ(S.qs[i])),
            tr = S.trail[i];
          if (tr.length && tr[tr.length - 1].distanceTo(n) < 1e-5) return;
          if (tr.length) S.swept[i] += deg(tr[tr.length - 1].angleTo(n));
          if (tr.length < 600) tr.push(n);
        });
    },
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('space', 3.5, 6, 16);
      const rocks = new D.Batch();
      for (let i = 0; i < 40; i++) {
        const x = (i % 2 ? 1 : -1) * (2.45 + U.hash(i, 7) * 4);
        D.rock(
          rocks,
          x,
          U.hash(i, 4) * 4 - 2,
          -U.hash(i, 5) * 5,
          0.16 + U.hash(i, 8) * 0.75,
          U.themes.space.ground[i % 5],
        );
      }
      rocks.build(scene);
      const { snow, visor, ember, brass, steel } = D.paint;
      const plane = new D.Batch();
      plane.box(snow, 0, 0, 0.02, 0.4, 0.29, 1.42);
      plane.box(ember, 0, 0, 0.89, 0.27, 0.22, 0.32);
      plane.box(visor, 0, 0.17, 0.2, 0.29, 0.18, 0.48);
      plane.box(C.info, 0, 0.17, 0.46, 0.23, 0.13, 0.05);
      for (const s of [-1, 1]) {
        plane.box(steel, 0.44 * s, 0, -0.1, 0.52, 0.1, 0.57);
        plane.box(snow, 0.78 * s, 0, -0.24, 0.28, 0.11, 0.39);
        plane.box(ember, 0.92 * s, 0, -0.24, 0.13, 0.12, 0.4);
        plane.box(visor, 0.42 * s, 0, -0.58, 0.19, 0.2, 0.54);
        plane.box(brass, 0.42 * s, 0, -0.88, 0.11, 0.11, 0.12);
        plane.box(ember, 0.13 * s, 0.19, -0.54, 0.074, 0.29, 0.28);
      }
      const ship = plane.build(scene);
      // 3D Euler gimbal rings (Yaw outer Y, Pitch middle X, Roll inner Z)
      const gimbals = new T.Group();
      const ringYaw = ringLine(1.32, 'y', C.info);
      const ringPitch = ringLine(1.2, 'x', C.yellow);
      const ringRoll = ringLine(1.08, 'z', C.bad);
      gimbals.add(ringYaw);
      ringYaw.add(ringPitch);
      ringPitch.add(ringRoll);
      scene.add(gimbals);

      const trail = new T.Line(
        new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(600 * 3), 3)),
        new T.LineBasicMaterial({ color: C.accent }),
      );
      scene.add(trail);
      const cam = new T.PerspectiveCamera(30, 4, 0.1, 50);
      cam.position.set(0.6, 3.25, 3.65);
      cam.lookAt(0, 0, 0);
      return (this._g = { scene, ship, gimbals, ringYaw, ringPitch, ringRoll, trail, cam });
    },
    profile(P) {
      const key = `${P.pre}|${P.short}`;
      if (this._prof && this._prof.key === key) return this._prof;
      const [A, B] = PRESETS[P.pre],
        qa = U.q.euler(rad(A[0]), rad(A[1]), rad(A[2])),
        qb = U.q.euler(rad(B[0]), rad(B[1]), rad(B[2])),
        rawDot = qDot(qa, qb);
      const steps = 60,
        slerpW = [],
        nlerpW = [];
      let prevS = U.q.slerp(qa, qb, 0, P.short),
        prevN = qNlerp(qa, qb, 0, P.short);
      let sMin = Infinity,
        sMax = 0,
        nMin = Infinity,
        nMax = 0;
      for (let k = 1; k <= steps; k++) {
        const u = k / steps;
        const qs = U.q.slerp(qa, qb, u, P.short),
          qn = qNlerp(qa, qb, u, P.short);
        const ws = qAngleDeg(prevS, qs) * steps,
          wn = qAngleDeg(prevN, qn) * steps;
        slerpW.push(ws);
        nlerpW.push(wn);
        sMin = Math.min(sMin, ws);
        sMax = Math.max(sMax, ws);
        nMin = Math.min(nMin, wn);
        nMax = Math.max(nMax, wn);
        prevS = qs;
        prevN = qn;
      }
      const nose = (q) => new T.Vector3(0, 0, 1.05).applyQuaternion(toQ(q));
      let best = 0,
        prev = nose(U.q.slerp(qa, qb, 0, true));
      for (let k = 1; k <= 120; k++) {
        const n = nose(U.q.slerp(qa, qb, k / 120, true));
        best += deg(prev.angleTo(n));
        prev = n;
      }
      return (this._prof = {
        key,
        rawDot,
        slerpW,
        nlerpW,
        sRatio: sMin > 1e-3 ? sMax / sMin : 1,
        nRatio: nMin > 1e-3 ? nMax / nMin : 1,
        maxW: Math.max(10, sMax, nMax),
        best,
      });
    },
    draw(ctx, S, P, W, H, I) {
      U.clear(ctx, H);
      const g = this.scene();
      if (!S.qs) this.update(S, 0, P, I);
      const prof = this.profile(P);
      const inManual = !P.auto || S.manual;
      const b = S.b,
        qs = S.qs;
      const axisGap = Math.max(0, 90 - Math.abs(S.euler[1]));
      const locked = axisGap < 8;
      const done = !inManual && b.i === 2,
        good = S.swept.map((s) => s <= prof.best * 1.1 + 2);
      const isNlerp = P.interp === 'NLERP';
      const longBug = !P.short && prof.rawDot < -1e-4;
      const vSweep = (i) =>
        `nose swept ${S.swept[i].toFixed(0)}°` +
        (done ? (good[i] ? ' ✓' : ` (shortest ${prof.best.toFixed(0)}°) ✗`) : '');

      const lanes = inManual
        ? [
            {
              label: `Euler YXZ · yaw ${Math.round(S.euler[0])}° pitch ${Math.round(S.euler[1])}° roll ${Math.round(S.euler[2])}°`,
              good: !locked,
              verdict: locked ? `GIMBAL LOCK · yaw/roll gap ${axisGap.toFixed(0)}°` : `yaw/roll axis gap ${axisGap.toFixed(0)}°`,
              verdictGood: !locked,
              caption: locked
                ? 'At ±90° pitch the cyan yaw ring and pink roll ring align onto the same axis. Drag or adjust Manual roll to see both spin around world Y.'
                : 'Drag vertically toward ±90° pitch until the cyan yaw ring and pink roll ring collapse into one plane.',
            },
            {
              label: 'Quaternion · incremental rotation (no gimbal rings)',
              good: true,
              verdict: '3 independent axes · smooth over ±90° poles',
              verdictGood: true,
              caption: 'Quaternions compose incremental rotations cleanly through the poles—Manual roll always spins around the ship’s nose.',
            },
          ]
        : [
            {
              label: 'Euler lerp (blend 3 angles + gimbal rings)',
              good: false,
              verdict: vSweep(0),
              verdictGood: done && good[0],
              caption: 'Each angle blends independently, so the nose wanders and gimbal axes pinch near ±90° pitch.',
            },
            {
              label: `${P.interp} · ${longBug ? 'dot < 0 (long way bug)' : 'shortest path'}`,
              good: !longBug,
              verdict: `${vSweep(1)} · ω ${isNlerp ? prof.nRatio.toFixed(2) : prof.sRatio.toFixed(2)}×`,
              verdictGood: !longBug && (!done || good[1]),
              caption: longBug
                ? `dot(q₁, q₂) = ${prof.rawDot.toFixed(2)} < 0 without sign flip: q and −q are the same pose, so it spins the long way round.`
                : isNlerp
                  ? `NLERP follows the same shortest arc cheaply, but angular speed peaks ${prof.nRatio.toFixed(2)}× faster at mid-turn than at the ends.`
                  : 'SLERP traces one shortest arc at constant angular velocity (1.00× peak/min).',
            },
          ];

      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        g.cam.position.x = inManual ? 0.85 : 0.6 + 0.32 * Math.sin(S.t * 0.45);
        g.cam.lookAt(0, 0, 0);
        g.ship.quaternion.copy(toQ(qs[i]));
        g.gimbals.visible = i === 0;
        if (i === 0) {
          g.ringYaw.rotation.set(0, rad(S.euler[0]), 0);
          g.ringPitch.rotation.set(rad(S.euler[1]), 0, 0);
          g.ringRoll.rotation.set(0, 0, rad(S.euler[2]));
        }
        const tr = S.trail[i],
          arr = g.trail.geometry.attributes.position.array;
        tr.forEach((p, k) => arr.set([p.x, p.y, p.z], k * 3));
        g.trail.geometry.attributes.position.needsUpdate = true;
        g.trail.geometry.setDrawRange(0, tr.length);
        GL.render(ctx, g.scene, g.cam, 0, 0, w, h);
        if (tr.length) {
          const p = GL.toScreen(tr[0], g.cam, 0, 0, w, h);
          if (p) U.circle(ctx, ...p, 3, C.ink);
        }

        // Top lane: gimbal ring legend / lock callout
        if (i === 0) {
          const lx = 12,
            ly = h - 18;
          ctx.fillStyle = 'rgba(13,20,19,0.78)';
          ctx.fillRect(lx - 4, ly - 13, 146, 18);
          U.text(ctx, 'Rings:', lx, ly, C.mute, 9.5);
          U.text(ctx, 'Yaw', lx + 40, ly, C.info, 9.5);
          U.text(ctx, 'Pitch', lx + 68, ly, C.yellow, 9.5);
          U.text(ctx, 'Roll', lx + 106, ly, C.bad, 9.5);
          if (locked) U.tag(ctx, w - 12, 44, 'GIMBAL LOCK (±90°)', C.bad, 'right');
        }

        // Bottom lane: live SLERP vs NLERP angular-velocity uniformity inset + dot(q1, q2) badge
        if (i === 1 && !inManual) {
          const bw = 196,
            bh = 68,
            bx = 10,
            by = h - bh - 16;
          ctx.fillStyle = 'rgba(13,20,19,0.86)';
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = C.line;
          ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
          U.text(ctx, 'Speed ω(t)', bx + 6, by + 12, C.ink, 9.5);
          U.text(ctx, `dot ${prof.rawDot.toFixed(2)}`, bx + bw - 6, by + 12, longBug ? C.bad : C.mute, 9, 'right', U.MONO);
          const px0 = bx + 6,
            py0 = by + 18,
            pw = bw - 12,
            ph = 32;
          ctx.fillStyle = C.bg2;
          ctx.fillRect(px0, py0, pw, ph);
          const drawW = (arrW, col, dash) => {
            ctx.strokeStyle = col;
            ctx.lineWidth = 1.5;
            ctx.setLineDash(dash);
            ctx.beginPath();
            arrW.forEach((val, k) => {
              const x = px0 + (k / (arrW.length - 1)) * pw,
                y = py0 + ph - 3 - (val / prof.maxW) * (ph - 6);
              k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            });
            ctx.stroke();
            ctx.setLineDash([]);
          };
          drawW(prof.slerpW, C.good, isNlerp ? [3, 2] : []);
          drawW(prof.nlerpW, C.accent, isNlerp ? [] : [3, 2]);
          const idx = Math.min(prof.slerpW.length - 1, Math.floor((S.u || 0) * (prof.slerpW.length - 1)));
          const activeArr = isNlerp ? prof.nlerpW : prof.slerpW;
          const dotX = px0 + (S.u || 0) * pw,
            dotY = py0 + ph - 3 - (activeArr[idx] / prof.maxW) * (ph - 6);
          U.circle(ctx, dotX, dotY, 3, isNlerp ? C.accent : C.good, C.bg);
          ctx.lineWidth = 1;
          U.text(ctx, `SLERP ${prof.sRatio.toFixed(2)}×`, bx + 6, by + bh - 5, C.good, 8.5, 'left', U.MONO);
          U.text(ctx, `NLERP ${prof.nRatio.toFixed(2)}×`, bx + bw - 6, by + bh - 5, C.accent, 8.5, 'right', U.MONO);
        }
      });
    },
  });
})();
