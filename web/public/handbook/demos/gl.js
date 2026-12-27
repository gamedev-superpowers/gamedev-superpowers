// Shared three.js renderers: one WebGL context per depth mode, reused by every 3D demo
// (browsers cap live WebGL contexts at ~16). A demo renders into the shared canvas,
// copies the pixels into a rectangle of its own 2D canvas, then draws annotations on top.
(() => {
  const { Demo } = window, { U } = Demo; const T = window.THREE;
  const pool = {}, rts = {};
  const _size = T ? new T.Vector2() : null;
  const _bg = T ? new T.Color() : null;
  const _vec = T ? new T.Vector3() : null;
  const SOFTWARE_RE = /SwiftShader|llvmpipe|Software|Microsoft Basic Render|Apple Software/i;

  function get(kind = 'default') {
    if (!T) return null;
    if (!(kind in pool)) {
      try {
        const opts = { antialias: kind !== 'noaa', alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
        if (kind === 'log') opts.logarithmicDepthBuffer = true;
        const r = new T.WebGLRenderer(opts); r.setPixelRatio(1); r.outputColorSpace = T.SRGBColorSpace;
        // The report of a broken shader costs up to 300 ms for each demo, so only the people who write demos get it.
        r.debug.checkShaderErrors = !location.hostname.endsWith('gamedevsuperpowers.com');
        pool[kind] = r; compileFirst(r);
      } catch (e) { console.warn('[demos] WebGL unavailable', e); pool[kind] = null; }
    }
    return pool[kind];
  }

  // A first draw makes the page wait until the driver has compiled every shader in it, for up to seconds.
  // While a demo prepares its first picture, a scene with new shaders is left out and drawn when they are ready.
  // A picture that is drawn once and kept has to be right at once: draw it inside GL.now().
  let atOnce = false;
  function now(work) { const was = atOnce; atOnce = true; try { return work(); } finally { atOnce = was; } }
  const pause = (ms) => new Promise((next) => setTimeout(next, ms));
  const queues = new WeakMap(); // per-renderer serial chain so non-parallel compiles never pile up in the GPU process
  function enqueue(r, work) {
    const next = (queues.get(r) || Promise.resolve()).then(work, work);
    queues.set(r, next);
    return next;
  }
  function collect(root, keep = () => true) {
    const items = [];
    root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      if (list.some(keep)) items.push({ mesh: o, material: Array.isArray(o.material) ? [...o.material] : o.material });
    });
    return items;
  }
  // Starts the compiler for every shader `work` draws with, without drawing. Resolves when they are ready, so that
  // doing the work after that does not hold up the page.
  function compiled(r, work) {
    if (r.extensions.has('KHR_parallel_shader_compile')) {
      const programs = new Set(), render = r.render;
      r.render = (scene, camera) => {
        for (const m of r.compile(scene, camera)) for (const p of r.properties.get(m).programs?.values() ?? []) programs.add(p);
      };
      try { now(work); } finally { r.render = render; }
      return ready(r, [...programs]);
    }
    const calls = [], render = r.render;
    r.render = (scene, camera) => {
      calls.push({ items: collect(scene), scene, camera, rt: r.getRenderTarget(), tm: r.toneMapping, sm: r.shadowMap.enabled, smType: r.shadowMap.type });
    };
    try { now(work); } finally { r.render = render; }
    return enqueue(r, async () => { for (const call of calls) await stagger(r, call); });
  }
  // Waits for the compiler, and then asks for what a first draw would ask for, while the card has nothing else to do.
  const warm = new WeakSet(); // the programs that have been through this
  async function ready(r, programs) {
    const start = performance.now(), gl = r.getContext();
    await Demo.art.quiet(gl);
    await Demo.art.until(() => performance.now() - start > 20000 || programs.every((p) => p.isReady()));
    // Many materials share a program, and every wait takes about 0.2 seconds.
    for (const p of new Set(programs)) {
      if (warm.has(p)) continue;
      p.getUniforms(); p.getAttributes(); warm.add(p);
      await Demo.art.quiet(gl);
    }
  }
  // Without KHR_parallel_shader_compile (e.g. Firefox), compiling a whole scene at once locks the GPU process
  // and freezes hover/click handling. Compile one mesh at a time, yielding between new programs.
  async function stagger(r, { items, scene, camera, rt, tm, sm, smType }) {
    const gl = r.getContext();
    for (const { mesh, material } of items) {
      if (gl.isContextLost()) return;
      const prevRt = r.getRenderTarget(), prevTm = r.toneMapping, prevSm = r.shadowMap.enabled, prevSmType = r.shadowMap.type, prevMat = mesh.material;
      let added = [];
      try {
        r.setRenderTarget(rt); r.toneMapping = tm; r.shadowMap.enabled = sm; r.shadowMap.type = smType;
        mesh.material = material;
        const before = new Set(r.info.programs);
        now(() => r.compile(mesh, camera, scene));
        added = r.info.programs.filter((p) => !before.has(p));
      } finally {
        mesh.material = prevMat;
        r.setRenderTarget(prevRt); r.toneMapping = prevTm; r.shadowMap.enabled = prevSm; r.shadowMap.type = prevSmType;
      }
      if (!added.length) continue;
      await Demo.art.quiet(gl);
      await pause(24);
      for (const p of added) {
        if (warm.has(p) || gl.isContextLost()) continue;
        p.getUniforms(); p.getAttributes(); warm.add(p);
        await Demo.art.quiet(gl);
      }
    }
  }
  function compileFirst(r) {
    const parallel = r.extensions.has('KHR_parallel_shader_compile');
    if (!parallel) {
      r.compileAsync = (scene, camera, target = scene) => {
        const call = { items: collect(scene), scene: target, camera, rt: r.getRenderTarget(), tm: r.toneMapping, sm: r.shadowMap.enabled, smType: r.shadowMap.type };
        return enqueue(r, () => stagger(r, call)).then(() => scene);
      };
    }
    const render = r.render, rounds = {}; // material -> true once ready, or the pending Promise while compiling
    r.render = (scene, camera) => {
      const draw = () => now(() => render.call(r, scene, camera));
      if (atOnce || !Demo.art.patient()) return draw();
      const asked = (rounds[[r.getRenderTarget() === null, r.toneMapping, r.shadowMap.enabled, r.shadowMap.type]] ||= new WeakMap());
      const used = new Set();
      scene.traverse(({ material }) => { if (material) [material].flat().forEach((m) => used.add(m)); });
      const missing = [...used].filter((m) => !asked.has(m));
      if (missing.length) {
        if (parallel) {
          const fresh = [...now(() => r.compile(scene, camera))].filter((m) => !asked.has(m));
          const cold = fresh.flatMap((m) => [...(r.properties.get(m).programs?.values() ?? [])]).filter((p) => !warm.has(p));
          if (!cold.length) fresh.forEach((m) => asked.set(m, true));
          else {
            const job = ready(r, cold).then(() => fresh.forEach((m) => asked.set(m, true)));
            fresh.forEach((m) => asked.set(m, job));
            Demo.art.later(job);
          }
        } else {
          const call = {
            items: collect(scene, (m) => !asked.has(m)),
            scene, camera,
            rt: r.getRenderTarget(), tm: r.toneMapping, sm: r.shadowMap.enabled, smType: r.shadowMap.type,
          };
          const job = enqueue(r, () => stagger(r, call)).then(() => missing.forEach((m) => asked.set(m, true)));
          missing.forEach((m) => asked.set(m, job));
          Demo.art.later(job);
        }
      }
      const waiting = [...used].map((m) => asked.get(m)).filter((v) => v && v !== true);
      if (!waiting.length) return draw();
      for (const job of new Set(waiting)) Demo.art.later(job);
      // Labels on top of the picture need to know where things are.
      if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
      if (!camera.parent && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
    };
  }

  function isSoftwareRenderer(kind = 'default') {
    const r = get(kind);
    if (!r) return false;
    if (r._isSoftware == null) {
      try {
        const gl = r.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
        r._isSoftware = SOFTWARE_RE.test(name);
      } catch {
        r._isSoftware = false;
      }
    }
    return r._isSoftware;
  }

  const dprOf = (ctx) => ctx.getTransform().a || 1;
  function fit(r, camera, w, h, pw, ph) {
    r.getSize(_size);
    if (_size.x !== pw || _size.y !== ph) r.setSize(pw, ph, false);
    if (camera.isPerspectiveCamera && Math.abs(camera.aspect - w / h) > 1e-3) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
  }
  function noGL(ctx, x, y, w, h) { U.text(ctx, 'WebGL is not available in this browser', x + w / 2, y + h / 2, U.C.bad, 12, 'center'); return null; }
  function submitScene(r, scene, camera) {
    const sort = r.sortObjects,
      reset = r.info.autoReset;
    if (scene.userData.unsortedOpaque) r.sortObjects = false;
    r.info.reset();
    r.info.autoReset = false;
    try {
      const start = performance.now();
      r.render(scene, camera);
      return { calls: r.info.render.calls, triangles: r.info.render.triangles, submit: performance.now() - start };
    } finally {
      r.sortObjects = sort;
      r.info.autoReset = reset;
    }
  }
  // render scene/camera into ctx at (x, y, w, h) in logical px; returns draw stats
  function render(ctx, scene, camera, x, y, w, h, kind) {
    const r = get(kind);
    if (!r) return noGL(ctx, x, y, w, h);
    const d = dprOf(ctx),
      pw = Math.round(w * d),
      ph = Math.round(h * d);
    fit(r, camera, w, h, pw, ph);
    const stats = submitScene(r, scene, camera);
    ctx.drawImage(r.domElement, x, y, w, h);
    return stats;
  }
  // several viewports in one pass (one canvas size, one copy): views = [[scene, camera, vx, vy, vw, vh], ...] in logical px inside the rect
  function renderViews(ctx, x, y, w, h, views, kind) {
    const r = get(kind); if (!r) return noGL(ctx, x, y, w, h);
    const d = dprOf(ctx), pw = Math.round(w * d), ph = Math.round(h * d);
    r.getSize(_size);
    if (_size.x !== pw || _size.y !== ph) r.setSize(pw, ph, false);
    r.getClearColor(_bg); r.setClearColor(U.C.bg); r.setScissorTest(true); r.setViewport(0, 0, pw, ph); r.setScissor(0, 0, pw, ph); r.clear();
    const out = views.map(([scene, cam, vx, vy, vw, vh]) => {
      if (cam.isPerspectiveCamera && Math.abs(cam.aspect - vw / vh) > 1e-3) { cam.aspect = vw / vh; cam.updateProjectionMatrix(); }
      const rect = [Math.round(vx * d), Math.round((h - vy - vh) * d), Math.round(vw * d), Math.round(vh * d)]; r.setViewport(...rect); r.setScissor(...rect);
      return submitScene(r, scene, cam);
    });
    r.setScissorTest(false); r.setViewport(0, 0, pw, ph); r.setClearColor(_bg); ctx.drawImage(r.domElement, x, y, w, h); return out;
  }
  // offscreen render target with an explicit depth format ('16' or '24' bit); color stored linear (the blit encodes to sRGB)
  function target(key, pw, ph, bits = 24) {
    const k = `${key}:${bits}`; // key must include the renderer kind: a target belongs to one context
    if (rts[k]) {
      if (rts[k].width !== pw || rts[k].height !== ph) rts[k].setSize(pw, ph);
      return rts[k];
    }
    const rt = new T.WebGLRenderTarget(pw, ph, { depthBuffer: true, samples: 0 });
    rt.depthTexture = new T.DepthTexture(pw, ph, bits === 16 ? T.UnsignedShortType : T.UnsignedIntType);
    return (rts[k] = rt);
  }
  const blitScene = T && new T.Scene(), blitCam = T && new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blitQuad = T && new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ depthTest: false, depthWrite: false })); if (T) blitScene.add(blitQuad);
  // render via a target (custom depth bits); optional before(rt, r) hook can render/read extra passes into the same target
  function renderVia(ctx, scene, camera, x, y, w, h, { kind, bits = 24, key = 'rt', before } = {}) {
    const r = get(kind); if (!r) return noGL(ctx, x, y, w, h);
    const d = dprOf(ctx), pw = Math.round(w * d), ph = Math.round(h * d); fit(r, camera, w, h, pw, ph);
    const rt = target(key, pw, ph, bits); const out = before ? before(rt, r, pw, ph) : null;
    r.setRenderTarget(rt); r.render(scene, camera); r.setRenderTarget(null);
    blitQuad.material.map = rt.texture; r.render(blitScene, blitCam); ctx.drawImage(r.domElement, x, y, w, h);
    return { rt, r, pw, ph, out };
  }
  function read(r, rt, pw, ph) { const buf = new Uint8Array(pw * ph * 4); r.readRenderTargetPixels(rt, 0, 0, pw, ph, buf); return buf; }
  // world point -> logical px inside the (x, y, w, h) rect; null if behind the camera
  function toScreen(v, camera, x, y, w, h) {
    if (v.isVector3) _vec.copy(v);
    else _vec.set(v[0], v[1], v[2]);
    _vec.project(camera);
    if (_vec.z > 1 || _vec.z < -1) return null;
    return [x + (_vec.x * 0.5 + 0.5) * w, y + (-_vec.y * 0.5 + 0.5) * h];
  }
  // CanvasTexture from a 2D drawing callback
  function canvasTex(w, h, paint, { srgb = true, nearest = false, mips = true } = {}) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d'), w, h);
    const t = new T.CanvasTexture(cv); if (srgb) t.colorSpace = T.SRGBColorSpace; if (nearest) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; }
    if (!mips) { t.generateMipmaps = false; if (!nearest) t.minFilter = T.LinearFilter; } return t;
  }
  // Drag-to-orbit. Call orbitInput(S, I, rect) from update() and orbitCam(cam, S, target) before rendering.
  // The camera's starting position is the home view, so a demo looks the same until someone drags;
  // a double-click returns to it. rect = [x, y, w, h] in canvas px where a drag may start (default: all).
  function orbitInput(S, I, rect, { yaw = Infinity } = {}) {
    const o = (S.orbit ||= { yaw: 0, pitch: 0, drag: null, moved: 0, tapAt: -1e9 });
    const m = I && I.mouse;
    if (!m) return o;
    const inside = !rect || (m.x >= rect[0] && m.x < rect[0] + rect[2] && m.y >= rect[1] && m.y < rect[1] + rect[3]);
    if (m.clicked && inside) {
      // a second press soon after a tap (a press that never moved) is a double-click
      if (performance.now() - o.tapAt < 350) { o.yaw = 0; o.pitch = 0; o.drag = null; o.tapAt = -1e9; return o; }
      o.drag = [m.x, m.y]; o.moved = 0;
    } else if (o.drag && m.down) {
      const dx = m.x - o.drag[0], dy = m.y - o.drag[1];
      o.moved += Math.abs(dx) + Math.abs(dy);
      o.yaw -= dx * 0.008;
      o.yaw = yaw === Infinity ? ((o.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI : U.clamp(o.yaw, -yaw, yaw);
      o.pitch += dy * 0.008;
      o.drag = [m.x, m.y];
    } else if (!m.down) {
      if (o.drag && o.moved < 4) o.tapAt = performance.now();
      o.drag = null;
    }
    return o;
  }
  function orbitCam(cam, S, target = [0, 0, 0], { minElev = -0.2, maxElev = 1.4 } = {}) {
    const o = S.orbit || { yaw: 0, pitch: 0 };
    const home = (cam.userData.orbitHome ||= cam.position.clone());
    const dx = home.x - target[0], dy = home.y - target[1], dz = home.z - target[2], r = Math.hypot(dx, dy, dz);
    const e0 = Math.asin(dy / r), e = U.clamp(e0 + o.pitch, minElev, maxElev), th = Math.atan2(dx, dz) + o.yaw;
    o.pitch = e - e0; // keep the stored angle inside the limits so a drag back responds at once
    cam.position.set(target[0] + r * Math.cos(e) * Math.sin(th), target[1] + r * Math.sin(e), target[2] + r * Math.cos(e) * Math.cos(th));
    cam.lookAt(target[0], target[1], target[2]);
  }
  window.Demo.GL = { T, get, now, compiled, isSoftwareRenderer, render, renderViews, renderVia, target, read, toScreen, canvasTex, orbitInput, orbitCam, ok: () => !!get() };
})();
