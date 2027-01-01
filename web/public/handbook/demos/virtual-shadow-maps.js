// A white model of a town under a red balloon. Its sun shadows are virtual: a page of the shadow map is drawn only when the picture
// needs it, and kept until a caster moves over it. Coral pages were drawn in this frame, blue pages came from the cache.
(() => {
  const { U, define, GL, Diorama: D } = window.Demo;
  const { C } = U, T = GL.T;
  const H = 400;
  const SIZES = [1, 2, 4], GRID = 32; // width of a page on each level in meters, and pages along one side of a level
  const PAGE = 64, SIDE = 16, SLOTS = SIDE * SIDE; // texels of a page, and the pages along one side of the pool
  const NEAR = [14.5, 20]; // meters from the camera where the next, coarser level begins
  const DEEP = 30, REACH = 1.25; // half the depth of the map along the sun, and the size of the balloon around its middle
  const COLS = 72, ROWS = 45; // rays that look for the pages in the picture

  let view;
  function build() {
    const scene = new T.Scene(); scene.background = new T.Color('#cfe3ee');
    const still = new D.Batch(), boxes = [], balls = [], rng = U.rng(11);
    still.box('#dde6ec', 0, -0.5, 0, 60, 1, 46);
    const block = (x, z, w, d, h, color = '#ffffff') => {
      still.box(color, x, h / 2, z, w, h, d); boxes.push([x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2]);
      for (let f = 0.55; f < h - 0.25; f += 0.62) still.box('#b9cbd6', x, f, z, w + 0.02, 0.26, d + 0.02); // a band of windows
    };
    const trees = [];
    for (let gx = -4; gx <= 4; gx++) for (let gz = -4; gz <= 1; gz++) {
      const x = gx * 3.7 + 0.4, z = gz * 3.7 + 0.6, k = rng();
      if (gx === 0 && gz === 0) { // the church on the square
        block(x, z, 1.5, 2.2, 1.5); still.box('#f1a48f', x, 1.62, z, 1.7, 0.24, 2.4); block(x, z + 1.1, 0.8, 0.8, 3.1);
        still.add(new T.ConeGeometry(0.72, 1.3, 4, 1).rotateY(Math.PI / 4), '#f1a48f', x, 3.75, z + 1.1);
      } else if (k < 0.24) for (let i = 0; i < 3; i++) trees.push([x + (i - 1) * 0.95, z + (rng() - 0.5) * 1.4, 0.5 + rng() * 0.22]);
      else if (k < 0.62) { block(x - 0.55, z, 1.1, 1.9, 1.2 + rng() * 1.6); block(x + 0.65, z + 0.3, 1, 1.2, 0.7 + rng() * 0.9); }
      else block(x, z, 1.5 + rng() * 0.6, 1.4 + rng() * 0.7, 1 + rng() * (gz < -1 ? 3 : 1.6));
    }
    const info = new Uint8Array(GRID * GRID * SIZES.length * 4), table = new T.DataTexture(info, GRID, GRID * SIZES.length, T.RGBAFormat);
    const pool = new T.WebGLRenderTarget(SIDE * PAGE, SIDE * PAGE, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false });
    const shared = { pool: { value: pool.texture }, table: { value: table }, right: { value: new T.Vector3() }, up: { value: new T.Vector3() }, sun: { value: new T.Vector3() }, tint: { value: 1 }, eye: { value: new T.Vector3() } };
    const head = `const float DEEP=${DEEP}.; varying vec3 spot; `;
    const vertex = head + 'varying vec3 tone, face; void main(){ vec4 w=modelMatrix*vec4(position,1.); spot=w.xyz; tone=color; face=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }';
    const caster = new T.ShaderMaterial({
      uniforms: shared, side: T.DoubleSide, vertexColors: true, vertexShader: vertex,
      fragmentShader: head + 'uniform vec3 sun; void main(){ float d=clamp((DEEP-dot(spot,sun))/(2.*DEEP),0.,.9999); vec3 p=fract(d*vec3(1.,255.,65025.)); p-=p.yzz*vec3(1./255.,1./255.,0.); gl_FragColor=vec4(p,1.); }',
    });
    const seen = new T.ShaderMaterial({
      uniforms: shared, vertexColors: true, vertexShader: vertex,
      fragmentShader: head + `varying vec3 tone, face;
        uniform sampler2D pool, table; uniform vec3 right, up, sun, eye; uniform float tint;
        const float GRID=${GRID}., SIDE=${SIDE}., PAGE=${PAGE}.;
        float sizeOf(int l){ return l==0?${SIZES[0]}.:l==1?${SIZES[1]}.:${SIZES[2]}.; }
        vec4 entry(vec2 page,int l){ return texture2D(table,(vec2(mod(page.x,GRID),mod(page.y,GRID)+float(l)*GRID)+.5)/vec2(GRID,GRID*${SIZES.length}.)); }
        float lit(vec2 at,int l,float depth){
          for(int k=0;k<${SIZES.length};k++){ if(k<l) continue; // a missing page falls back to a coarser one
            float s=sizeOf(k); vec2 page=floor(at/s); vec4 e=entry(page,k);
            if(e.a>.5){ vec2 slot=floor(e.rg*255.+.5), in_=clamp((at/s-page)*PAGE,.5,PAGE-.5);
              float d=dot(texture2D(pool,(slot*PAGE+in_)/(SIDE*PAGE)).rgb,vec3(1.,1./255.,1./65025.));
              return step(depth,d+.0011*(1.+.6*float(k))); } }
          return 1.;
        }
        void main(){
          vec3 n=normalize(face); float away=distance(spot,eye), facing=dot(n,sun);
          int l=away<${NEAR[0]}?0:away<${NEAR[1]}.?1:2;
          vec3 p=spot+n*.035*(1.+float(l)); vec2 at=vec2(dot(p,right),dot(p,up)); float depth=(DEEP-dot(p,sun))/(2.*DEEP), s=sizeOf(l), px=s/PAGE, light=0.;
          for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) light+=lit(at+vec2(float(i),float(j))*px,l,depth);
          light=light/9.*smoothstep(0.,.2,facing);
          vec3 c=tone*(vec3(.40,.47,.62)+.12*n.y+light*vec3(.62,.54,.42)*(.45+.55*max(facing,0.)));
          vec2 q=fract(at/s); vec2 f=fwidth(at/s); vec4 e=entry(floor(at/s),l);
          float line=1.-min(smoothstep(0.,1.6,min(q.x,1.-q.x)/f.x),smoothstep(0.,1.6,min(q.y,1.-q.y)/f.y));
          if(max(f.x,f.y)>.4) line=0.;
          vec3 kept=l==0?vec3(.05,.36,.95):l==1?vec3(.06,.58,.78):vec3(.34,.36,.90), mark=mix(kept,vec3(1.,.16,.08),e.b);
          c=mix(c,c*mix(vec3(1.),mark*1.3,.5+.3*e.b)+mark*e.b*.12,tint); c=mix(c,mark*.8,line*tint*.75);
          c=mix(c,vec3(.62,.77,.86),smoothstep(24.,44.,away));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    still.build(scene, seen);

    const bush = new D.Batch(), round = new T.IcosahedronGeometry(1, 2);
    bush.box('#9c8f86', 0, 0.3, 0, 0.13, 0.6, 0.13).add(round, '#dff0dc', 0, 1.1, 0, 0.75, 0.85, 0.75).add(round, '#dff0dc', 0.3, 0.8, 0.15, 0.45);
    const leafy = bush.geometry(), grove = trees.map(([x, z, size], i) => { balls.push([x, size * 1.05, z, size * 0.85]); return { mesh: D.place(scene, leafy, x, 0, z, size, i, seen), x, y: size, z, r: size * 1.35 }; });

    const b = new D.Batch(), skin = new T.SphereGeometry(1, 28, 20), stripe = new T.SphereGeometry(1.012, 4, 20, 0, Math.PI / 8);
    b.add(skin, '#f4473a', 0, 0.3, 0, 0.9, 0.95, 0.9); for (let i = 0; i < 8; i++) b.add(stripe, '#fff3df', 0, 0.3, 0, 0.9, 0.95, 0.9, i * Math.PI / 4);
    b.add(new T.CylinderGeometry(0.42, 0.16, 0.42, 16, 1, true), '#d63227', 0, -0.64, 0).box('#9a633c', 0, -1.06, 0, 0.32, 0.26, 0.32);
    for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) b.box('#7a5a46', x, -0.86, z, 0.02, 0.26, 0.02);
    const balloon = D.place(scene, b.geometry(), 0, 5, 0, 1, 0, seen);
    const cam = new T.PerspectiveCamera(36, 640 / H, 0.1, 90), light = new T.OrthographicCamera(-1, 1, 1, -1, -DEEP * 2, DEEP * 2);
    light.matrixAutoUpdate = false;
    return { scene, cam, light, shared, caster, pool, table, info, boxes, balls, grove, balloon };
  }

  // Direction to the sun and the two axes of the shadow map. Every shadow map coordinate is a distance along these axes.
  function sunAxes(turn) {
    const a = 2.25 + turn, e = 0.86, L = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], R = [-Math.sin(a), 0, Math.cos(a)];
    return { L, R, N: [L[1] * R[2] - L[2] * R[1], L[2] * R[0] - L[0] * R[2], L[0] * R[1] - L[1] * R[0]] };
  }
  const along = (v, x, y, z) => v[0] * x + v[1] * y + v[2] * z;
  const wrap = (n) => ((n % GRID) + GRID) % GRID;
  const index = (l, x, y) => l * GRID * GRID + wrap(y) * GRID + wrap(x);

  const total = GRID * GRID * SIZES.length;
  const fresh = (S) => { S.slot = new Int16Array(total).fill(-1); S.px = new Int16Array(total); S.py = new Int16Array(total); S.used = new Int32Array(total); S.ok = new Uint8Array(total); S.glow = new Float32Array(total); S.owner = new Int16Array(SLOTS).fill(-1); };

  // Marks every page that the picture samples: one ray for each cell of a coarse grid, against the ground and the bounds of every solid.
  function request(S, v) {
    const { cam, boxes, balls } = v, m = cam.matrixWorld.elements, tall = Math.tan(cam.fov * Math.PI / 360), wide = tall * cam.aspect, [ox, oy, oz] = [m[12], m[13], m[14]];
    const list = [...balls, [S.x, S.y + 0.3, S.z, 0.92]], { R, N } = S.axes;
    S.wanted.length = 0;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const sx = ((i + 0.5) / COLS * 2 - 1) * wide, sy = (1 - (j + 0.5) / ROWS * 2) * tall;
      const dx = m[0] * sx + m[4] * sy - m[8], dy = m[1] * sx + m[5] * sy - m[9], dz = m[2] * sx + m[6] * sy - m[10];
      let t = dy < -1e-4 ? -oy / dy : 1e9;
      for (const b of boxes) {
        const x1 = (b[0] - ox) / dx, x2 = (b[3] - ox) / dx, y1 = (b[1] - oy) / dy, y2 = (b[4] - oy) / dy, z1 = (b[2] - oz) / dz, z2 = (b[5] - oz) / dz;
        const into = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), out = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
        if (into <= out && into > 0 && into < t) t = into;
      }
      const dd = dx * dx + dy * dy + dz * dz;
      for (const b of list) { const cx = ox - b[0], cy = oy - b[1], cz = oz - b[2], h = cx * dx + cy * dy + cz * dz, q = h * h - dd * (cx * cx + cy * cy + cz * cz - b[3] * b[3]); if (q > 0) { const near = (-h - Math.sqrt(q)) / dd; if (near > 0 && near < t) t = near; } }
      if (t > 60) continue;
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t, away = t * Math.sqrt(dd), l = away < NEAR[0] ? 0 : away < NEAR[1] ? 1 : 2;
      const px = Math.floor(along(R, x, y, z) / SIZES[l]), py = Math.floor(along(N, x, y, z) / SIZES[l]), k = index(l, px, py);
      if (S.used[k] === S.frame && S.px[k] === px && S.py[k] === py) continue;
      if (S.px[k] !== px || S.py[k] !== py) { S.ok[k] = 0; S.px[k] = px; S.py[k] = py; }
      S.used[k] = S.frame; S.wanted.push(k);
    }
  }

  // Throws away every page that a ball around a caster covers, seen from the sun.
  function spoil(S, x, y, z, r) {
    const a = along(S.axes.R, x, y, z), b = along(S.axes.N, x, y, z);
    SIZES.forEach((s, l) => { for (let j = Math.floor((b - r) / s); j <= Math.floor((b + r) / s); j++) for (let i = Math.floor((a - r) / s); i <= Math.floor((a + r) / s); i++) { const k = index(l, i, j); if (S.px[k] === i && S.py[k] === j) S.ok[k] = 0; } });
  }

  function slotFor(S, k) {
    if (S.slot[k] >= 0) return S.slot[k];
    let best = -1, old = S.frame; // an empty slot, or else the one that has gone unused for the longest time
    for (let i = 0; i < SLOTS; i++) { const o = S.owner[i]; if (o < 0) { best = i; break; } if (S.used[o] < old) { old = S.used[o]; best = i; } }
    if (best < 0) return -1;
    if (S.owner[best] >= 0) { S.slot[S.owner[best]] = -1; S.ok[S.owner[best]] = 0; }
    S.owner[best] = k; return (S.slot[k] = best);
  }

  function drawPages(S, v, P) {
    const r = GL.get(), { light, pool, scene, info } = v, { R, N, L } = S.axes, sky = scene.background;
    light.matrix.fromArray([...R, 0, ...N, 0, ...L, 0, 0, 0, 0, 1]); light.matrixWorldNeedsUpdate = true;
    const clear = r.getClearColor(new T.Color()), alpha = r.getClearAlpha();
    S.drawn = 0;
    scene.background = null; scene.overrideMaterial = v.caster; r.setClearColor(0xffffff, 1); pool.scissorTest = true;
    // A page counts as kept once it is drawn, so the shader has to be ready on the first try.
    GL.now(() => { for (const k of S.wanted) {
      if (S.ok[k] && P.keep) continue;
      const slot = slotFor(S, k); if (slot < 0) continue;
      const l = Math.floor(k / (GRID * GRID)), s = SIZES[l];
      light.left = S.px[k] * s; light.right = light.left + s; light.bottom = S.py[k] * s; light.top = light.bottom + s; light.updateProjectionMatrix();
      const x = (slot % SIDE) * PAGE, y = Math.floor(slot / SIDE) * PAGE;
      pool.viewport.set(x, y, PAGE, PAGE); pool.scissor.set(x, y, PAGE, PAGE);
      r.setRenderTarget(pool); r.render(scene, light);
      S.ok[k] = 1; S.glow[k] = 1; S.drawn++;
    } });
    r.setRenderTarget(null); r.setClearColor(clear, alpha); scene.overrideMaterial = null; scene.background = sky;
    for (let k = 0; k < total; k++) { const on = S.ok[k] && S.slot[k] >= 0, slot = S.slot[k]; info[k * 4] = on ? slot % SIDE : 0; info[k * 4 + 1] = on ? Math.floor(slot / SIDE) : 0; info[k * 4 + 2] = S.glow[k] * 255; info[k * 4 + 3] = on ? 255 : 0; }
    v.table.needsUpdate = true;
  }

  define('virtual-shadow-maps', {
    h: H,
    play: { controls: 'arrow keys, or drag the balloon', tap: 'steer' },
    hint: 'Steer the balloon over the town. Red pages of the shadow map were just drawn, blue ones are kept from before. Hold the balloon still, and nothing has to be drawn. Then let the sun move, and every page is thrown away.',
    params: [
      { k: 'keep', label: 'Keep finished pages', type: 'bool', v: true },
      { k: 'sun', label: 'Sun moves', type: 'bool', v: false },
      { k: 'wind', label: 'Wind in the trees', type: 'bool', v: false },
      { k: 'pages', label: 'Show the pages', type: 'bool', v: true },
    ],
    init: () => { const S = { t: 0, x: -5, y: 4.4, z: 1, tx: -5, tz: 1, turn: 0, swing: 0, frame: 1, wanted: [], drawn: 0, glowBy: 0, axes: sunAxes(0), old: null, stale: true }; fresh(S); return S; },
    update(S, dt, P, I) {
      S.t += dt;
      if (P.sun) { S.turn = Math.sin((S.swing += dt) * 0.35) * 0.9; S.stale = true; }
      if (I.auto) { const a = S.t * 0.5 - 1.3; S.tx = Math.sin(a) * 4.6 - 1; S.tz = 2.2 + Math.cos(a * 2) * 1.8; if (S.t % 9 > 6.6) { S.tx = S.x; S.tz = S.z; } } // it stops now and then, and the pages turn blue
      else {
        const on = (...keys) => keys.some((k) => I.keys.has(k)), x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), z = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
        S.tx += x * 6 * dt; S.tz += z * 6 * dt;
        if (I.mouse.down && view) {
          const { cam } = view, p = new T.Vector3((I.mouse.x / U.W) * 2 - 1, 1 - (I.mouse.y / H) * 2, 0.5).unproject(cam).sub(cam.position), t = p.y < -1e-3 ? (S.y - cam.position.y) / p.y : 0;
          if (t > 0) { S.tx = cam.position.x + p.x * t; S.tz = cam.position.z + p.z * t; }
        }
      }
      S.tx = U.clamp(S.tx, -7, 7); S.tz = U.clamp(S.tz, -6, 5);
      const ease = 1 - Math.exp(-5 * dt); S.x += (S.tx - S.x) * ease; S.z += (S.tz - S.z) * ease;
      S.glowBy += dt;
    },
    draw(ctx, S, P) {
      U.clear(ctx, H);
      if (!GL.ok()) return U.text(ctx, 'WebGL is not available in this browser', 320, H / 2, C.bad, 12, 'center');
      const v = (view ||= build());
      if (S.stale) { S.axes = sunAxes(S.turn); S.ok.fill(0); S.stale = false; }
      S.frame++;
      const fade = S.glowBy; S.glowBy = 0; for (let k = 0; k < total; k++) S.glow[k] = Math.max(0, S.glow[k] - fade * 2.6);

      const moved = !S.old || Math.hypot(S.x - S.old[0], S.z - S.old[1]) > 0.004;
      if (moved) { if (S.old) spoil(S, S.old[0], S.y, S.old[1], REACH); S.old = [S.x, S.z]; spoil(S, S.x, S.y, S.z, REACH); }
      v.balloon.position.set(S.old[0], S.y, S.old[1]);
      v.grove.forEach((g, i) => { const lean = P.wind ? Math.sin(S.t * 2.6 + g.x) * 0.09 + 0.05 : 0; if (g.mesh.rotation.z !== lean) { g.mesh.rotation.z = lean; spoil(S, g.x, g.y, g.z, g.r); } });

      v.cam.position.set(0, 10.6, 13.2); v.cam.lookAt(0, 0.4, -0.8); v.cam.updateMatrixWorld(); v.scene.updateMatrixWorld();
      const { shared } = v; shared.right.value.set(...S.axes.R); shared.up.value.set(...S.axes.N); shared.sun.value.set(...S.axes.L); shared.eye.value.copy(v.cam.position); shared.tint.value = P.pages ? 1 : 0;
      request(S, v); drawPages(S, v, P);
      GL.render(ctx, v.scene, v.cam, 0, 0, U.W, H);

      // Counters as two paper labels, and the pool: one square for each page it holds.
      const label = (x, n, word, color) => {
        ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); ctx.roundRect(x, 12, 118, 44, 10); ctx.fill();
        ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x + 9, 21, 26, 26, 5); ctx.fill();
        U.text(ctx, String(n), x + 44, 33, '#1c3144', 18); U.text(ctx, word, x + 44, 49, '#47617a', 12);
      };
      label(12, S.drawn, U.phone ? 'drawn' : 'drawn now', '#ff4433'); label(138, S.wanted.length - S.drawn, 'kept', '#2f8fe8');
      const cell = 6, x0 = U.W - SIDE * cell - 22, y0 = 12;
      ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.beginPath(); ctx.roundRect(x0 - 10, y0, SIDE * cell + 20, SIDE * cell + 36, 10); ctx.fill();
      U.text(ctx, 'Page pool', x0, y0 + 19, '#1c3144', 13);
      for (let i = 0; i < SLOTS; i++) { const k = S.owner[i]; ctx.fillStyle = k < 0 ? '#e3ebf1' : S.glow[k] > 0.3 ? '#ff4433' : S.used[k] === S.frame ? '#2f8fe8' : '#a9cdf0'; ctx.fillRect(x0 + (i % SIDE) * cell, y0 + 27 + Math.floor(i / SIDE) * cell, cell - 1, cell - 1); }
    },
  });
})();
