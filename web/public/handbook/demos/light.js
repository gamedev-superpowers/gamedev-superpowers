// Demos for the lighting & ray tracing chapter: clustered shading, GI probes, AO, reflections, BVH, path tracing, denoising
(() => {
  const { define, U, GL, Diorama: D } = window.Demo;
  const { T } = GL, { C } = U;
  const tone = (v) => Math.round(255 * Math.pow(U.clamp(v / (1 + v), 0, 1), 1 / 2.2));
  const fmt = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + ' B' : n >= 1e6 ? (n / 1e6).toFixed(n >= 1e8 ? 0 : 1) + ' M' : n >= 1e3 ? (n / 1e3).toFixed(0) + ' k' : String(Math.round(n));
  // 2D ray vs segment: returns t along the ray or Infinity
  const raySeg = (ox, oy, dx, dy, ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) return Infinity;
    const t = ((ax - ox) * ey - (ay - oy) * ex) / den, s = ((ax - ox) * dy - (ay - oy) * dx) / den; return t > 1e-4 && s >= 0 && s <= 1 ? t : Infinity; };

  // ---------- Forward vs clustered shading ----------
  define('lighting-models', {
    h: 400,
    fidelity: 'live-gpu',
    modelNote: 'Both lanes are real WebGL fragment shaders over the same lights: the top loops over all N lights per pixel, the bottom reads a per-tile light list. The CPU puts the lights into the tiles in every frame.',
    hint: 'Every lantern lights a small circle. Top: each pixel loops over every lantern. Bottom: the floor is cut into tiles, the CPU bins lanterns into the tiles they touch, and each pixel only loops over its tile list. Both pictures should look identical, the cost is what differs. Turn on the cost view to see the loop count each fragment actually ran.',
    params: [
      { k: 'n', label: 'Lights', min: 1, max: 300, step: 1, v: 80 },
      { k: 'range', label: 'Light range', min: 15, max: 160, step: 5, v: 45, unit: ' px' },
      { k: 'tile', label: 'Tile size', min: 16, max: 96, step: 8, v: 32, unit: ' px' },
      { k: 'heat', label: 'Visualize cost (checks / pixel)', type: 'bool', v: false },
      { k: 'grid', label: 'Show tile grid', type: 'bool', v: true },
    ],
    init() {
      const colors = [C.accent, C.info, C.pink, C.yellow, C.blue, C.violet, C.bad];
      const lamps = Array.from({ length: 300 }, (_, k) => {
        const x = 14 + U.hash(k, 3) * 586,
          y = 19 + U.hash(k, 1) * 113;
        const color = new T.Color(colors[k % colors.length]);
        return { x, y, color };
      });
      return { t: 0, lamps };
    },
    update(S, dt) {
      S.t += dt;
    },
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('night', 4.4, 1000, 1500);
      const cam = new T.OrthographicCamera(-308, 308, 70, -70, 0.1, 1400);
      cam.position.set(0, 700, 700);
      cam.lookAt(0, 0, 0);
      // One row per tile. The first texel holds its count, followed by lamp indices.
      function table(width, height) {
        const map = new T.DataTexture(new Float32Array(width * height * 4), width, height, T.RGBAFormat, T.FloatType);
        map.minFilter = map.magFilter = T.NearestFilter;
        return map;
      }
      const positions = table(300, 2),
        lists = table(301, Math.ceil(616 / 16) * Math.ceil(140 / 16));
      const material = new T.ShaderMaterial({
        uniforms: {
          lamps: { value: positions },
          lists: { value: lists },
          tile: { value: 32 },
          radius: { value: 45 },
          cols: { value: 20 },
          mode: { value: 0 },
          lightCount: { value: 80 },
          heat: { value: false },
          heatMax: { value: 80 },
        },
        vertexShader: `
          varying vec2 pixel;
          void main(){
            pixel=vec2(uv.x,1.-uv.y)*vec2(616.,140.);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        // mode 0: naive forward, every fragment loops over all lightCount lights.
        // mode 1: tiled, every fragment loops over the light list of its screen tile.
        // 'checks' counts the iterations this fragment really ran; the cost view paints it.
        fragmentShader: `
          varying vec2 pixel;
          uniform sampler2D lamps, lists;
          uniform float tile, radius, cols, heatMax;
          uniform int mode, lightCount;
          uniform bool heat;
          vec3 shade(int k, inout int checks){
            checks++;
            vec2 xy=texelFetch(lamps,ivec2(k,0),0).xy;
            vec3 color=texelFetch(lamps,ivec2(k,1),0).rgb;
            float f=max(0.,1.-distance(xy,pixel)/radius);
            return color*f*f*f*1.46;
          }
          void main(){
            vec3 light=vec3(.012,.023,.057);
            int checks=0;
            if(mode==0){
              for(int k=0;k<lightCount;k++) light+=shade(k,checks);
            }else{
              vec2 cell=floor(pixel/tile);
              int row=int(cell.x+cell.y*cols);
              int count=int(texelFetch(lists,ivec2(0,row),0).r);
              for(int i=1;i<=count;i++) light+=shade(int(texelFetch(lists,ivec2(i,row),0).r),checks);
            }
            if(heat){
              float h=clamp(float(checks)/heatMax,0.,1.);
              light=mix(vec3(.02,.05,.12),vec3(.1,.7,.9),smoothstep(0.,.35,h));
              light=mix(light,vec3(1.,.85,.2),smoothstep(.3,.7,h));
              light=mix(light,vec3(1.,.15,.08),smoothstep(.65,1.,h));
              gl_FragColor=vec4(light,1.);
            }else gl_FragColor=vec4(light/(1.+light),1.);
            #include <colorspace_fragment>
          }`,
      });
      const floor = D.place(scene, new T.PlaneGeometry(616, 140 * Math.SQRT2), 0, 0, 0, 1, 0, material);
      floor.rotation.x = -Math.PI / 2;
      const lanterns = new T.InstancedMesh(D.lantern(D.paint.snow), D.lit, 300);
      lanterns.frustumCulled = false;
      scene.add(lanterns);
      return (this._g = { scene, cam, lanterns, positions, lists, material, matrix: new T.Matrix4() });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        tile = P.tile,
        r = P.range;
      const cols = Math.ceil(616 / tile),
        rows = Math.ceil(140 / tile);
      const bins = new Uint16Array(cols * rows);
      const lights = g.positions.image.data,
        indices = g.lists.image.data;
      const u = g.material.uniforms;
      u.tile.value = tile;
      u.radius.value = r;
      u.cols.value = cols;
      u.lightCount.value = P.n;
      u.heat.value = P.heat;
      u.heatMax.value = Math.max(16, P.n);
      g.lanterns.count = P.n;

      const t0 = performance.now();
      for (let k = 0; k < P.n; k++) {
        const lamp = S.lamps[k],
          x = lamp.x + 9 * Math.sin(k + S.t * 0.62),
          y = lamp.y + 5 * Math.cos(3 * k + S.t);
        lights[k * 4] = x;
        lights[k * 4 + 1] = y;
        lamp.color.toArray(lights, (300 + k) * 4);

        g.matrix.makeScale(19, 19, 19).setPosition(x - 308, 0, (y - 70) * Math.SQRT2);
        g.lanterns.setMatrixAt(k, g.matrix);
        g.lanterns.setColorAt(k, lamp.color);
        const firstX = Math.max(0, Math.floor((x - r) / tile)),
          firstY = Math.max(0, Math.floor((y - r) / tile));
        for (let j = firstY; j < rows && j * tile < y + r; j++) {
          for (let i = firstX; i < cols && i * tile < x + r; i++) {
            const dx = Math.max(i * tile - x, 0, x - (i + 1) * tile);
            const dy = Math.max(j * tile - y, 0, y - (j + 1) * tile);
            if (dx * dx + dy * dy >= r * r) continue;
            const row = j * cols + i;
            bins[row]++;
            indices[4 * (301 * row + bins[row])] = k;
          }
        }
      }
      const binMs = performance.now() - t0;
      S.binMs = S.binMs == null ? binMs : S.binMs * 0.9 + binMs * 0.1;
      g.lanterns.instanceMatrix.needsUpdate = g.lanterns.instanceColor.needsUpdate = true;
      // exact light evaluations, counted the way the shader counts them: per floor pixel, the tile's list length
      let sum = 0, max = 0;
      bins.forEach((count, index) => {
        indices[4 * 301 * index] = count;
        const tw = Math.min(tile, 616 - (index % cols) * tile);
        const th = Math.min(tile, 140 - Math.floor(index / cols) * tile);
        sum += tw * th * count;
        if (count > max) max = count;
      });
      g.lists.needsUpdate = g.positions.needsUpdate = true;
      const area = 616 * 140, avg = sum / area;
      const lanes = [
        {
          label: 'naive forward: loop over all lights',
          good: false,
          verdict: `${P.n} checks/px · ${fmt(P.n * area)} per frame`,
          caption: `every fragment runs the light loop ${P.n} times, even for lanterns too far away to matter`,
        },
        {
          label: 'tiled: loop over this tile\u2019s list',
          good: true,
          verdict: `avg ${avg.toFixed(1)} · max ${max} checks/px · ${fmt(sum)} per frame`,
          caption: `${fmt(sum)} light evaluations per frame (${(P.n / Math.max(avg, 0.01)).toFixed(1)}× fewer), plus ${cols * rows} tile lists binned on the CPU in ${(S.binMs * 1000).toFixed(0)} \u00b5s`,
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        u.mode.value = i;
        GL.render(ctx, g.scene, g.cam, 0, 28, w, h - 40);
        const across = w / 616, down = (h - 40) / 140;
        if (i && P.grid) {
          ctx.font = U.font(9, 500, U.MONO); ctx.textAlign = 'center';
          bins.forEach((count, index) => {
            const x = (index % cols) * tile, y = Math.floor(index / cols) * tile;
            const box = [x * across + 0.5, 28 + y * down + 0.5, Math.min(tile, 616 - x) * across - 1, Math.min(tile, 140 - y) * down - 1];
            ctx.strokeStyle = C.ink + '30'; ctx.strokeRect(...box);
            if (tile >= 32 && box[3] > 14) { ctx.fillStyle = C.ink + 'b0'; ctx.fillText(count, box[0] + box[2] / 2, box[1] + box[3] / 2 + 3); }
          });
        }
        if (i) U.tag(ctx, 8, h - 22, `CPU binning ${(S.binMs * 1000).toFixed(0)} \u00b5s`, C.mute, 'left');
        if (P.heat) U.tag(ctx, 8, 44, `cost scale: 0 \u2192 ${Math.max(16, P.n)} checks`, C.ink, 'left');
      });
    },
  });

  // ---------- Global illumination: probes with and without visibility ----------
  const GW = 64, GH = 14;
  const giScene = (() => {
    const solid = new Uint8Array(GW * GH), alb = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { let s = x === 0 || y === 0 || x === GW - 1 || y === GH - 1, a = [0.6, 0.6, 0.6];
      if (x === 0 || (y === 0 && x < 15)) a = [0.95, 0.08, 0.04]; if (x === GW - 1) a = [0.15, 0.8, 0.3];
      if (x === 42 && y <= 9) { s = true; a = [0.8, 0.8, 0.8]; } if (x >= 20 && x <= 23 && y >= 8) { s = true; a = [0.7, 0.7, 0.7]; }
      solid[y * GW + x] = s ? 1 : 0; alb.push(a); }
    const isS = (x, y) => x < 0 || y < 0 || x >= GW || y >= GH || solid[(y | 0) * GW + (x | 0)];
    const vis = (ax, ay, bx, by) => { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d * 2.5); for (let k = 1; k < n; k++) { const t = k / n; if (isS(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; } return true; };
    const faces = []; for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { if (!solid[y * GW + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ax = x + dx, ay = y + dy; if (ax < 0 || ay < 0 || ax >= GW || ay >= GH || solid[ay * GW + ax]) continue; if ((x + y) & 1) continue;
        faces.push({ x: ax + 0.5 - dx * 0.45, y: ay + 0.5 - dy * 0.45, nx: dx, ny: dy, ax: ax + 0.5, ay: ay + 0.5, a: alb[y * GW + x] }); } }
    const probes = []; for (const py of [1.5, 6.5, 11.5]) for (let k = 0; k < 9; k++) probes.push({ x: 3.5 + 7 * k, y: py, i: k, j: [1.5, 6.5, 11.5].indexOf(py) });
    // Cache static form factors lazily. Dragging the lamp changes patch
    // radiance, but the wall-to-receiver visibility stays the same.
    const links = new Map();
    function transfers(x, y) {
      const key = y * GW + x;
      if (!links.has(key)) {
        const list = [];
        for (const f of faces) {
          const dx = x - f.x, dy = y - f.y, d2 = dx * dx + dy * dy;
          const cosine = (f.nx * dx + f.ny * dy) / (Math.sqrt(d2) || 1);
          if (cosine > 0 && vis(f.x, f.y, x, y)) list.push([f, cosine * .25 / (1 + .03 * d2)]);
        }
        links.set(key, list);
      }
      return links.get(key);
    }
    return { solid, alb, vis, faces, probes, transfers };
  })();
  function giSolve(lx, ly) {
    const { solid, vis, faces, probes } = giScene, I = 1.2, direct = (x, y) => (vis(lx, ly, x, y) ? I / (1 + 0.012 * ((x - lx) ** 2 + (y - ly) ** 2)) : 0);
    faces.forEach((f) => { const e = direct(f.ax, f.ay); f.rad = f.a.map((c) => c * e); });
    const bounce = (x, y) => {
      const out = [0, 0, 0];
      for (const [face, factor] of giScene.transfers(x, y)) {
        for (let k = 0; k < 3; k++) out[k] += face.rad[k] * factor;
      }
      return out;
    };
    const pb = probes.map((p) => bounce(p.x, p.y)), D = new Float32Array(GW * GH), ref = [], la = [], lb = [];
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const c = y * GW + x; if (solid[c]) { ref.push(null); la.push(null); lb.push(null); continue; }
      const px = x + 0.5, py = y + 0.5, dr = direct(px, py); D[c] = dr; const bo = bounce(px, py); ref.push(bo.map((v) => v + dr));
      // bilinear between the 4 surrounding probes
      const fi = U.clamp((px - 3.5) / 7, 0, 7.999), i0 = Math.floor(fi), u = fi - i0, ys = [1.5, 6.5, 11.5], j0 = py < 6.5 ? 0 : 1, v = U.clamp((py - ys[j0]) / 5, 0, 1);
      const sum = (useVis) => { const o = [0, 0, 0]; let ws = 0; for (const [di, dj, w] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const p = probes[(j0 + dj) * 9 + i0 + di];
          if (w <= 0 || (useVis && !vis(p.x, p.y, px, py))) continue; const b = pb[(j0 + dj) * 9 + i0 + di]; o[0] += b[0] * w; o[1] += b[1] * w; o[2] += b[2] * w; ws += w; }
        return ws > 0 ? o.map((q) => q / ws + dr) : [dr, dr, dr]; };
      la.push(sum(false)); lb.push(sum(true)); }
    const amb = 0.1, flat = ref.map((r, c) => (r ? [D[c] + amb, D[c] + amb, D[c] + amb] : null));
    return { ref, lanes: [flat, la, lb], pb };
  }
  define('global-illumination', {
    h: 480, fidelity: 'model',
    modelNote: 'A top-down room uses line-of-sight tests and one diffuse bounce with simplified distance falloff. Errors compare against the same bounce evaluated at every floor cell.',
    tip: 'Drag sideways to move the lamp. Release to resume the selected mode.',
    hint: 'Follow the yellow path to the red paint, then the red path to a probe. Move the lamp toward the dividing wall and check the dark room.',
    params: [{ k: 'move', label: 'Sweep the lamp', type: 'bool', v: true }, { k: 'lamp', label: 'Fixed position', min: 3, max: 39, step: 0.5, v: 7 }, { k: 'probes', label: 'Show probes and bounce', type: 'bool', v: true }],
    init: () => ({ t: 0, cache: new Map() }),
    update(S, dt, P, I) {
      S.drag = I.mouse.down ? U.clamp(I.mouse.x / 10, 3, 39) : null;
      if (S.drag != null) S.t = Math.acos((21 - S.drag) / 18);
      else S.t += dt * .66;
    },
    draw(ctx, S, P, W, H) {
      const lx = Math.round((S.drag ?? (P.move ? 21 - 18 * Math.cos(S.t) : P.lamp)) * 2) / 2, ly = 3;
      let sol = S.cache.get(lx); if (!sol) { sol = giSolve(lx, ly); if (S.cache.size > 80) S.cache.clear(); S.cache.set(lx, sol); }
      const total = (cell) => cell[0] + cell[1] + cell[2];
      const error = (lane) => { let off = 0, sum = 0; sol.ref.forEach((real, at) => { if (!real) return; for (let k = 0; k < 3; k++) { off += Math.abs(lane[at][k] - real[k]); sum += real[k]; } }); return Math.round((off / sum) * 100); };
      const leak = (() => { let lit = 0, real = 0; sol.ref.forEach((cell, at) => { if (cell && at % GW > 42 && Math.floor(at / GW) <= 9) { lit += total(sol.lanes[1][at]); real += total(cell); } }); return Math.round((lit / real - 1) * 100); })();
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'lamp plus one flat gray', good: false, verdict: `${error(sol.lanes[0])}% off`, caption: 'shadows are all the same gray, and the red wall colors nothing' },
        { label: 'light stored in probes', good: false, verdict: leak > 15 ? `right room ${leak}% too bright` : `${error(sol.lanes[1])}% off`, caption: 'color bounces off the walls, but light also leaks through the thin wall' },
        { label: 'probes that check for walls', good: true, verdict: `${error(sol.lanes[2])}% off`, caption: 'a probe that cannot see the spot is ignored, so the wall stops the light' },
      ], (c, w, h, i) => {
        const size = w / GW, tall = (h - 40) / GH, top = 28, lane = sol.lanes[i];
        lane.forEach((light, at) => {
          const wall = giScene.alb[at];
          c.fillStyle = light ? `rgb(${light.map(tone).join(',')})` : `rgb(${wall.map((q) => Math.round(26 + q * 120)).join(',')})`;
          c.fillRect((at % GW) * size, top + Math.floor(at / GW) * tall, size + 0.5, tall + 0.5);
        });
        if (i && P.probes) {
          // Actual patch at (8,0) and probe at (10.5,6.5).
          const x = 8.5 * size, y = top + 1.05 * tall;
          U.arrow(c, lx * size, top + ly * tall, x, y, C.yellow);
          U.arrow(c, x, y, 10.5 * size, top + 6.5 * tall, C.bad);
          const phase = (S.t * 2) % 2, u = phase % 1;
          U.circle(c, phase < 1 ? lx * size * (1-u) + x*u : x*(1-u) + 10.5*size*u,
            phase < 1 ? (top + ly*tall)*(1-u) + y*u : y*(1-u) + (top + 6.5*tall)*u,
            4, phase < 1 ? C.yellow : C.bad);
        }
        if (i && P.probes) giScene.probes.forEach((probe, k) => {
          c.fillStyle = C.bg; c.fillRect(probe.x * size - 4, top + probe.y * tall - 4, 8, 8);
          c.fillStyle = `rgb(${sol.pb[k].map(tone).join(',')})`; c.fillRect(probe.x * size - 2, top + probe.y * tall - 2, 4, 4);
        });
        U.glow(c, lx * size, top + ly * tall, 26, C.yellow, 0.9);
        c.fillStyle = C.ink; c.fillRect(lx * size - 5, top + ly * tall - 5, 10, 10);
      });
    },
  });

  // ---------- Ambient occlusion: screen-space methods vs ray-traced ----------
  const AO_M = ['GTAO (horizon angles)', 'SSAO, normal hemisphere', 'SSAO, full sphere (2007)'];
  define('ambient-occlusion', {
    h: 400,
    hint: 'Compare the floor around the crate and stone column. Screen methods only see their heights inside the marked area. Scene rays test both solids even beyond the edge. The probe averages 25 pixels.',
    params: [
      { k: 'm', label: 'Screen-space method', type: 'select', options: AO_M, v: AO_M[0] },
      { k: 'rad', label: 'AO radius', min: 20, max: 160, step: 5, v: 80, unit: ' px' },
      { k: 'n', label: 'Samples per pixel (SSAO)', min: 4, max: 64, step: 4, v: 12 },
      { k: 'win', label: 'Screen edge at', min: 300, max: 600, step: 10, v: 450, unit: ' px' },
      { k: 'move', label: 'Box slides', type: 'bool', v: true },
    ],
    init: () => ({ t: 0, f: 0 }),
    update(S, dt) {
      S.t += dt;
      S.f++;
    },
    scene() {
      if (this._g) return this._g;
      const { scene, sun, fill } = D.stage('night', 3.2, 850, 1200);
      fill.intensity = 2.3;
      sun.intensity = 1.34;
      const b = new D.Batch();
      for (let j = 0; j < 3; j++) {
        b.box(j % 2 ? D.paint.stone : D.paint.steel, 70, 14 + 28 * j, 0, 54, 27.8, 108);
      }

      b.prop(D.robot(), 191, 0, -77, 48, 0.39);
      for (let k = 0; k < 14; k++) b.prop(D.pine(true), k * 53, 0, -183, 80 + U.hash(k, 2) * 74);
      b.build(scene);
      const crate = D.place(scene, D.crate(), 0, 0, 0, 70);
      const uniforms = {
        boxX: { value: 0 },
        edge: { value: 0 },
        radius: { value: 0 },
        method: { value: 0 },
        samples: { value: 0 },
        frame: { value: 0 },
        tint: { value: new T.Color(U.themes.snow.ground[1]) },
      };
      // An orthographic height field gives exact depths for the two rectangular occluders.
      const floor = new T.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec2 point;
          void main(){
            vec4 p=modelMatrix*vec4(position,1.);
            point=p.xz;
            gl_Position=projectionMatrix*viewMatrix*p;
          }`,
        fragmentShader: `
          varying vec2 point;
          uniform float boxX,edge,radius,frame;
          uniform int method,samples;
          uniform vec3 tint;
          float hash(vec2 p) {return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
          float heightAt(vec2 p){
            if(p.x>edge)return 0.;
            if(abs(p.x-70.)<27. && abs(p.y)<54.)return 84.;
            if(abs(p.x-boxX)<35. && abs(p.y)<35.)return 70.;
            return 0.;
          }
          // Horizontal entry distance to a box, clipped to the screen for the horizon estimate.
          float entry(vec2 inv,vec2 center,vec2 bounds){
            vec2 hi=center+bounds;
            if(method!=3)hi.x=min(edge,hi.x);
            if(hi.x<=center.x-bounds.x)return radius;
            vec2 a=(center-bounds-point)*inv,b=(hi-point)*inv;
            vec2 near=min(a,b),far=max(a,b);
            float t=max(0.,max(near.x,near.y));
            return t<min(far.x,far.y)?t:radius;
          }
          float visible(){
            float blocked=0.;
            float seed=hash(gl_FragCoord.xy+frame);
            if(method==0||method==3){
              // Cosine-weighted elevation integral per azimuth, or individual hemisphere rays.
              for(int k=0;k<24;k++){
                float a=6.283185*(float(k)+hash(gl_FragCoord.xy))/24.;
                vec2 inv=1./vec2(cos(a),sin(a));
                float w=entry(inv,vec2(70.,0.),vec2(27.,54.));
                float b=entry(inv,vec2(boxX,0.),vec2(35.));
                float horizon=max(min(7056./(7056.+w*w),1.-w*w/(radius*radius)),
                                  min(4900./(4900.+b*b),1.-b*b/(radius*radius)));
                if(method==0)blocked+=max(0.,horizon);
                else{
                  float up=sqrt(fract((float(k)+.5+hash(gl_FragCoord.yx))*.618034));
                  float horizontal=sqrt(1.-up*up);
                  float dw=w/horizontal,db=b/horizontal;
                  if((dw<radius&&dw*up<84.)||(db<radius&&db*up<70.))blocked+=1.;
                }
              }
              return 1.-blocked/24.;
            }
            for(int k=0;k<64;k++){
              if(k>=samples)break;
              float f=float(k);
              float a=6.283185*fract(f*.618034+seed);
              float y=hash(vec2(f+seed,seed*187.));
              if(method==2)y=2.*y-1.;
              float r=radius*sqrt(hash(vec2(seed+f,seed*37.)));
              vec2 p=point+vec2(cos(a),sin(a))*sqrt(1.-y*y)*r;
              if(p.x<edge&&heightAt(p)>y*r)blocked+=1.;
            }
            return 1.-blocked/float(samples);
          }
          void main(){
            float v=visible();
            gl_FragColor=vec4(tint*mix(.045,1.,v*v),v);
          }`,
      });
      const plane = D.place(scene, new T.PlaneGeometry(670, 320), 320, 0, 0, 1, 0, floor);
      plane.rotation.x = -Math.PI / 2;
      const cam = new T.OrthographicCamera(0, 640, 133, -67, 0.1, 1300);
      cam.position.set(0, 420, 700);
      cam.lookAt(0, 0, 0);
      return (this._g = { scene, cam, crate, uniforms });
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        u = g.uniforms;
      const box = P.win + (P.move ? Math.sin(S.t * 1.13 - 3.12) * 96 : 52);
      g.crate.position.x = u.boxX.value = box;
      u.radius.value = P.rad;
      u.samples.value = P.n;
      u.edge.value = P.win;
      u.frame.value = S.f;
      const mode = AO_M.indexOf(P.m);
      const lanes = [
        {
          label: 'guess from the screen',
          good: false,
          caption: [
            'it guesses how much sky is hidden, using only what is on the screen',
            'random points above the floor, using only what is on the screen',
            'half of the points fall under the floor, so even open ground turns gray',
          ][mode],
        },
        {
          label: 'trace the real scene',
          good: true,
          caption: 'rays also find the crate outside the picture, so the corner stays dark',
        },
      ];
      const probe = Math.min(P.win - 10, box - 43);
      S.values ||= [];
      const measure = S.t >= (S.next || 0) || S.key !== JSON.stringify(P);
      if (measure) {
        S.next = S.t + 0.24;
        S.key = JSON.stringify(P);
      }
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        u.method.value = i ? 3 : mode;
        const res = GL.renderVia(ctx, g.scene, g.cam, 0, 0, w, h, { key: 'ao' });
        if (!res) return;
        const [x, y] = GL.toScreen([probe, 0, 0], g.cam, 0, 0, w, h);
        if (measure) {
          const data = new Uint8Array(4 * 25);
          res.r.readRenderTargetPixels(
            res.rt,
            Math.round((x * res.pw) / w) - 2,
            Math.round(((h - y) * res.ph) / h) - 2,
            5,
            5,
            data,
          );
          let light = 0;
          for (let k = 3; k < data.length; k += 4) light += data[k];
          S.values[i] = Math.round(100 * (1 - light / (255 * 25)));
        }
        lanes[i].verdict = `${S.values[i]}% occluded at probe`;
        if (!i) {
          ctx.fillStyle = C.bg + '99';
          ctx.fillRect(P.win, 26, w - P.win, h - 45);
          ctx.fillStyle = C.ink;
          ctx.fillRect(P.win, 26, 1, h - 45);
          U.tag(ctx, P.win - 6, 48, 'Screen edge', C.ink, 'right');
        }
        U.circle(ctx, x, y, 5, null, C.bg);
        U.circle(ctx, x, y, 4, null, C.ink);
      });
    },
  });

  // ---------- Reflections ----------
  define('reflections', {
    h: 400,
    fidelity: 'live-gpu',
    modelNote: 'Both lanes render live in WebGL; the coverage percentage is a CPU estimate from mirrored sample points and the camera frustum (no GPU readback), so it ignores occlusion.',
    hint: 'Watch the treetops in the upper lake while the camera tilts down. They go missing as soon as they leave the top of the picture, and the lower lake keeps them. The percentage is how much of the reflection can be found on the screen.',
    params: [
      { k: 'auto', label: 'Tilt automatically', type: 'bool', v: true },
      { k: 'pitch', label: 'Camera pitch', min: 5, max: 55, step: 1, v: 22, unit: '°' },
      { k: 'fov', label: 'Field of view', min: 30, max: 90, step: 5, v: 50, unit: '°' },
    ],
    init: () => ({ t: 0 }),
    update(S, dt) {
      S.t += dt;
    },
    scene() {
      if (this._g) return this._g;
      const { scene } = D.stage('city', 3.2, 12, 30);
      const b = new D.Batch();
      for (let i = -6; i <= 6; i++) {
        const x = i * 1.35,
          z = -0.26 - Math.cos(i) * 0.48;
        b.prop(D.pine(), x, 0, z - 2, 2.1 + U.hash(i, 5) * 2);
        if (i % 2) b.prop(D.lantern(), x, 0, z, 1.9);
        else D.rock(b, x, 0, z, 0.92);
      }
      b.prop(D.robot(), -0.38, 0, 1.35, 1.56, 0.35);
      b.prop(D.brute(), 2.1, 0, 0.71, 1.43, -0.42);
      b.prop(D.crate(), -2.7, 0, 1.3, 1.08, 0.36);
      b.prop(D.lantern(), -2.04, 0, 2.45, 1.09);
      b.prop(D.lantern(), 0.71, 0, 2.85, 1.29);
      D.rock(b, -0.8, 0, 3.78, 0.67);
      b.prop(D.lantern(), -.54, 0, 5.16, .68);
      b.prop(D.lantern(), .77, 0, 5.28, .58);
      D.rock(b, .12, 0, 5.47, .38);
      const geometry = b.geometry();
      D.place(scene, geometry);
      const ripples = new D.Batch();
      for (let k = 0; k < 72; k++) {
        ripples.box(
          U.themes.snow.sky[1],
          U.hash(k, 4) * 15 - 7.5,
          0.002,
          U.hash(k, 5) * 6,
          0.08 + U.hash(6, k) * 0.27,
          0.002,
          0.013,
        );
      }
      ripples.build(scene);
      const waterColor = new T.Color(U.themes.night.sky[3]);
      const water = D.place(
        scene,
        new T.PlaneGeometry(120, 100),
        0,
        0,
        0,
        1,
        0,
        new T.MeshBasicMaterial({ color: waterColor, depthWrite: false, fog: false }),
      );
      water.rotation.x = -Math.PI / 2;
      water.renderOrder = -2;
      const uniforms = {
        source: { value: null },
        depth: { value: null },
        limited: { value: true },
        water: { value: waterColor },
      };
      // Project each mirror hit back into the ordinary view. The depth test rejects hidden surfaces.
      const mirror = new T.ShaderMaterial({
        uniforms,
        vertexColors: true,
        vertexShader: `
          varying vec4 original;
          varying vec3 lit;
          void main(){
            vec4 world=vec4(position,1.);
            original=projectionMatrix*viewMatrix*world;
            world.y=-world.y;
            gl_Position=projectionMatrix*viewMatrix*world;
            float sun=max(dot(normal,normalize(vec3(-4.,7.,3.))),0.);
            lit=color*(vec3(.44,.51,.65)+sun*vec3(.83,.69,.43));
          }`,
        fragmentShader: `
          uniform sampler2D source,depth;
          uniform bool limited;
          uniform vec3 water;
          varying vec4 original;
          varying vec3 lit;
          void main(){
            vec3 p=original.xyz/original.w*.5+.5;
            bool inside=all(greaterThan(p,vec3(0.)))&&all(lessThan(p,vec3(1.)));
            bool visible=inside&&abs(texture2D(depth,p.xy).x-p.z)<.00024;
            vec3 reflection=limited?texture2D(source,p.xy).rgb:lit;
            if(limited&&!visible)reflection=water;
            // Alpha distinguishes missing and visible mirror hits from ordinary scene pixels.
            gl_FragColor=vec4(mix(water,reflection,.74),visible?.5:0.);
          }`,
        side: T.BackSide,
      });
      const reflected = D.place(scene, geometry, 0, 0, 0, 1, 0, mirror);
      reflected.frustumCulled = false;
      const cam = new T.PerspectiveCamera(50, 3.2, 0.1, 70);
      // Sample points on the props, kept once on the CPU. Each frame they are mirrored and projected with the
      // camera matrix to estimate coverage, so the demo never reads pixels back from the GPU (no pipeline stall).
      // One sample per triangle (its centroid), weighted by world-space area, so big surfaces like the pines count
      // as much as they cover instead of as many vertices as they have.
      const pos = geometry.attributes.position, tris = pos.count / 3, step = Math.max(1, Math.floor(tris / 3000)), samples = [], va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
      for (let t = 0; t < tris; t += step) {
        va.fromBufferAttribute(pos, 3 * t); vb.fromBufferAttribute(pos, 3 * t + 1); vc.fromBufferAttribute(pos, 3 * t + 2);
        const cy = (va.y + vb.y + vc.y) / 3; if (cy <= 0.02) continue;
        const cx = (va.x + vb.x + vc.x) / 3, cz = (va.z + vb.z + vc.z) / 3, area = vb.sub(va).cross(vc.sub(va)).length() / 2;
        if (area > 1e-6) samples.push(cx, cy, cz, area);
      }
      return (this._g = { scene, cam, reflected, uniforms, samples: new Float32Array(samples), m: new T.Matrix4(), v: new T.Vector3() });
    },
    // Of the mirrored points that land on screen (the water pixels that want a reflection), the share whose
    // original point is inside the view frustum, which is all screen-space reflection can ever sample.
    // Frustum only: it ignores occlusion, so it slightly overestimates what the depth test keeps.
    coverage(g) {
      const { cam, samples: p, m, v } = g;
      cam.updateMatrixWorld(); m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const inside = () => v.z > -1 && v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      let total = 0, hit = 0;
      for (let k = 0; k < p.length; k += 4) {
        v.set(p[k], -p[k + 1], p[k + 2]).applyMatrix4(m); if (!inside()) continue;
        total += p[k + 3];
        v.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(m); if (inside()) hit += p[k + 3];
      }
      return total ? Math.round((100 * hit) / total) : null;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H);
      const g = this.scene(),
        r = GL.get();
      if (!r) return;
      const pitch = P.auto ? 17 + Math.sin(S.t * 0.63) * 12 : P.pitch;
      g.cam.fov = P.fov;
      g.cam.aspect = W / (H / 2);
      g.cam.position.set(0.27 * Math.sin(S.t * 0.46), 1.56, 6.65);
      g.cam.rotation.x = (-pitch * Math.PI) / 180;
      g.cam.updateProjectionMatrix();
      const source = GL.target('lake-view', W, H / 2);
      g.reflected.visible = false;
      r.setRenderTarget(source);
      r.render(g.scene, g.cam);
      r.setRenderTarget(null);
      g.reflected.visible = true;
      g.uniforms.source.value = source.texture;
      g.uniforms.depth.value = source.depthTexture;
      const lanes = [
        {
          label: 'reuse the pixels on the screen',
          good: false,
          caption:
            'what is outside the picture cannot be reflected, so the treetops fade into the sky',
        },
        {
          label: 'draw the scene a second time',
          good: true,
          caption: 'the world is drawn again, upside down, so nothing is missing',
        },
      ];
      U.lanes(ctx, H, lanes, (ctx, w, h, i) => {
        g.uniforms.limited.value = !i;
        const result = GL.renderVia(ctx, g.scene, g.cam, 0, 0, w, h, { key: 'lake-mirror' });
        if (!result) return;
        if (!i) S.coverage = this.coverage(g);
        lanes[i].verdict = i
          ? `Camera pitch · ${pitch.toFixed(0)}°`
          : S.coverage == null
            ? 'No mirror hits'
            : `${S.coverage}% of the reflection is on the screen`;
      });
    },
  });

  // ---------- Ray tracing: brute force vs BVH ----------
  function buildBVH(segs) {
    const idx = segs.map((_, k) => k), nodes = [];
    const box = (lo, hi) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let k = lo; k < hi; k++) { const s = segs[idx[k]]; a = Math.min(a, s[0], s[2]); b = Math.min(b, s[1], s[3]); c = Math.max(c, s[0], s[2]); d = Math.max(d, s[1], s[3]); } return [a, b, c, d]; };
    const rec = (lo, hi, depth) => { const n = { b: box(lo, hi), lo, hi, depth }; nodes.push(n);
      if (hi - lo <= 4) return n; const ax = n.b[2] - n.b[0] > n.b[3] - n.b[1] ? 0 : 1, sub = idx.slice(lo, hi).sort((p, q) => segs[p][ax] + segs[p][ax + 2] - segs[q][ax] - segs[q][ax + 2]);
      for (let k = lo; k < hi; k++) idx[k] = sub[k - lo]; const mid = (lo + hi) >> 1; n.l = rec(lo, mid, depth + 1); n.r = rec(mid, hi, depth + 1); return n; };
    const root = rec(0, segs.length, 0); return { root, idx, nodes };
  }
  const slab = (ox, oy, ix, iy, b, tmax) => { const t1 = (b[0] - ox) * ix, t2 = (b[2] - ox) * ix, t3 = (b[1] - oy) * iy, t4 = (b[3] - oy) * iy, tn = Math.max(Math.min(t1, t2), Math.min(t3, t4)), tf = Math.min(Math.max(t1, t2), Math.max(t3, t4)); return tf >= Math.max(tn, 0) && tn < tmax ? Math.max(tn, 0) : Infinity; };
  define('ray-tracing', {
    h: 400, hint: 'Every dash is a triangle seen from the side. The colored ones are the triangles the bright ray had to test.',
    params: [{ k: 'n', label: 'Triangles', min: 100, max: 4000, step: 100, v: 300 }, { k: 'rays', label: 'Rays per frame', min: 1, max: 64, step: 1, v: 12 }, { k: 'move', label: 'Some triangles move', type: 'bool', v: false }],
    init: () => ({ t: 0, key: '' }),
    update(S, dt, P) { S.t += dt;
      if (S.key !== String(P.n)) { const r = U.rng(5); S.segs = []; for (let k = 0; k < P.n; k++) { const x = 90 + r() * 520, y = 4 + r() * 142, a = r() * 6.283, l = 4 + r() * 8; S.segs.push([x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, x, y, a]); } S.base = S.segs.map((s) => s.slice()); S.bvh = buildBVH(S.segs); S.key = String(P.n); }
      if (P.move) { for (let k = 0; k < S.segs.length; k += 10) { const b = S.base[k], s = S.segs[k], ox = Math.sin(S.t * 1.3 + k) * 6, oy = Math.cos(S.t * 1.1 + k) * 6; s[0] = b[0] + ox; s[1] = b[1] + oy; s[2] = b[2] + ox; s[3] = b[3] + oy; }
        const refit = (n) => { if (!n.l) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let k = n.lo; k < n.hi; k++) { const s = S.segs[S.bvh.idx[k]]; a = Math.min(a, s[0], s[2]); b = Math.min(b, s[1], s[3]); c = Math.max(c, s[0], s[2]); d = Math.max(d, s[1], s[3]); } n.b = [a, b, c, d]; return; }
          refit(n.l); refit(n.r); n.b = [Math.min(n.l.b[0], n.r.b[0]), Math.min(n.l.b[1], n.r.b[1]), Math.max(n.l.b[2], n.r.b[2]), Math.max(n.l.b[3], n.r.b[3])]; }; refit(S.bvh.root); }
    },
    draw(ctx, S, P, W, H) {
      const segs = S.segs, { root, idx, nodes } = S.bvh, ox = 40, oy = 75, main = P.rays >> 1, far = 700;
      const rays = Array.from({ length: P.rays }, (_, k) => { const a = Math.sin(S.t * 0.5) * 0.35 + (P.rays === 1 ? 0 : (k / (P.rays - 1) - 0.5) * 1.1); return [Math.cos(a), Math.sin(a)]; });
      let tests = 0;
      const tried = new Set(), boxes = [];
      const reach = rays.map(([dx, dy], r) => {
        const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), stack = [root];
        let t = far;
        while (stack.length) {
          const node = stack.pop(); tests++;
          if (slab(ox, oy, ix, iy, node.b, t) === Infinity) continue;
          if (!node.l) {
            if (r === main) boxes.push(node.b);
            for (let k = node.lo; k < node.hi; k++) { const s = segs[idx[k]]; tests++; if (r === main) tried.add(idx[k]); t = Math.min(t, raySeg(ox, oy, dx, dy, s[0], s[1], s[2], s[3])); }
            continue;
          }
          const near = slab(ox, oy, ix, iy, node.l.b, t) < slab(ox, oy, ix, iy, node.r.b, t);
          stack.push(near ? node.r : node.l, near ? node.l : node.r);
        }
        return t;
      });
      const perRay = Math.round(tests / P.rays), dashes = (c, keep, color) => { c.strokeStyle = color; c.lineWidth = 2; c.beginPath(); segs.forEach((s, k) => { if (keep(k)) { c.moveTo(s[0], s[1]); c.lineTo(s[2], s[3]); } }); c.stroke(); c.lineWidth = 1; };
      U.clear(ctx, H);
      U.lanes(ctx, H, [
        { label: 'test every triangle', good: false, verdict: `${fmt(segs.length)} tests per ray`, caption: 'twice the triangles, twice the work' },
        { label: 'sort triangles into boxes', good: true, verdict: `${perRay} tests per ray`, caption: P.move ? `moving triangles only need their ${nodes.length} boxes resized` : 'a ray skips every box it does not touch' },
      ], (c, w, h, i) => {
        c.fillStyle = C.bg2; c.fillRect(0, 0, w, h);
        c.save(); c.translate(0, 33);
        dashes(c, (k) => i && !tried.has(k), '#3b4b46');
        dashes(c, (k) => !i || tried.has(k), i ? C.good : U.mix(C.bad, C.bg2, 0.35));
        if (i) { c.strokeStyle = C.good; boxes.forEach((b) => c.strokeRect(b[0] - 3, b[1] - 3, b[2] - b[0] + 6, b[3] - b[1] + 6)); }
        rays.forEach(([dx, dy], k) => {
          const t = reach[k], x = ox + dx * t, y = oy + dy * t;
          c.globalAlpha = k === main ? 1 : 0.22; U.pixelLine(c, ox, oy, x, y, '#fff3cf', 2);
          if (t < far) { c.fillStyle = '#fff3cf'; c.fillRect(x - 3, y - 3, 6, 6); }
        });
        c.globalAlpha = 1;
        U.glow(c, ox, oy, 40, C.accent, 0.8); U.hero(c, ox - 14, oy + 16, { h: 36, color: C.accent });
        c.restore();
      });
    },
  });

  // ---------- Path tracing: uniform sampling vs light sampling ----------
  const PT = (() => {
    const X0 = 20, X1 = 620, CEIL = 30, FLOOR = 140, lights = [{ x0: 110, x1: 126, L: 36 }, { x0: 360, x1: 600, L: 0.9 }], occ = [250, 66, 340, 84];
    const occSegs = [[occ[0], occ[1], occ[2], occ[1]], [occ[2], occ[1], occ[2], occ[3]], [occ[0], occ[3], occ[2], occ[3]], [occ[0], occ[1], occ[0], occ[3]]];
    const blocked = (px, py, dx, dy, tmax) => occSegs.some((s) => raySeg(px, py, dx, dy, ...s) < tmax);
    const pts = []; for (let x = X0 + 4; x < X1; x += 4) pts.push(x);
        const uniform = (px, py, n, r) => { let s = 0; for (let k = 0; k < n; k++) { const th = r() * Math.PI, dx = Math.cos(th), dy = -Math.sin(th); if (dy > -1e-6) continue; const t = (CEIL - py) / dy;
      if (blocked(px, py, dx, dy, t)) continue; const hx = px + dx * t; for (const l of lights) if (hx >= l.x0 && hx <= l.x1) s += Math.PI * l.L * -dy; } return s / n; };
    const nee = (px, py, n, r, strat) => { let s = 0; const off = strat ? 0 : r() < 0.5 ? 1 : 0; for (let k = 0; k < n; k++) { let li, u; if (strat) { li = k < n / 2 ? 0 : 1; u = ((k % (n / 2)) + 0.5) / (n / 2); } else { li = (k + off) % 2; u = r(); } // alternate lights, random start: each light half the samples on average
      const l = lights[li], qx = l.x0 + u * (l.x1 - l.x0), vx = qx - px, vy = CEIL - py, d = Math.hypot(vx, vy), c = -vy / d; if (blocked(px, py, vx / d, vy / d, d)) continue;
      const pdf = 1 / (2 * (l.x1 - l.x0)); s += (l.L * c * c) / d / pdf; } return s / n; };
    return { X0, X1, CEIL, FLOOR, lights, occ, pts, uniform, nee };
  })();
  define('path-tracing', {
    h: 360, hint: 'A room with a small bright lamp and a long soft panel. The stripe is the light measured on the floor. Four times the samples cuts the noise in half.',
    params: [{ k: 'spp', label: 'Samples per pixel', min: 1, max: 256, step: 1, v: 4 }, { k: 'acc', label: 'Add up frames', type: 'bool', v: false }],
    init() { PT.ref ||= PT.pts.map((x) => PT.nee(x, PT.FLOOR, 2048, null, true)); return { t: 0, wait: 0, ref: PT.ref, frame: 0, sum: [null, null], n: 0, key: '', mean: PT.ref.reduce((a, b) => a + b, 0) / PT.ref.length }; },
    update(S, dt, P) {
      S.t += dt; const key = `${P.spp}|${P.acc}`; if (key !== S.key) { S.key = key; S.sum = [null, null]; S.n = 0; S.wait = 0; }
      S.wait -= dt; if (S.wait > 0 && !P.acc) return; S.wait = 0.25;
      const r = U.rng((S.frame++ * 2654435761) >>> 0), est = [PT.pts.map((x) => PT.uniform(x, PT.FLOOR, P.spp, r)), PT.pts.map((x) => PT.nee(x, PT.FLOOR, P.spp, r))];
      if (P.acc) { S.sum = S.sum.map((s, i) => (s ? s.map((v, k) => v + est[i][k]) : est[i].slice())); S.n++; S.est = S.sum.map((s) => s.map((v) => v / S.n)); } else S.est = est;
    },
    draw(ctx, S, P, W, H) {
      U.clear(ctx, H); if (!S.est) return;
      const noise = S.est.map((est) => Math.round((Math.sqrt(est.reduce((sum, v, k) => sum + (v - S.ref[k]) ** 2, 0) / est.length) / S.mean) * 100));
      U.lanes(ctx, H, [
        { label: 'rays in random directions', good: false, verdict: `${noise[0]}% noise`, verdictGood: noise[0] < 10, caption: 'few rays ever find the small lamp, and those that do are far too bright' },
        { label: 'rays aimed at the lights', good: true, verdict: `${noise[1]}% noise`, verdictGood: noise[1] < 25, caption: 'the same average answer with much less noise' },
      ], (c, w, h, i) => {
        const floor = h - 46, scale = (floor - 28) / (PT.FLOOR - PT.CEIL), [x0, y0, x1, y1] = PT.occ;
        c.fillStyle = '#1b2830'; c.fillRect(0, 28, w, floor - 28);
        PT.lights.forEach((light, k) => {
          const middle = (light.x0 + light.x1) / 2, wide = light.x1 - light.x0;
          U.glow(c, middle, 30, k ? 130 : 90, k ? C.accent : '#fff3cf', k ? 0.4 : 0.8);
          c.fillStyle = k ? C.accent : '#fff3cf'; c.fillRect(middle - wide / 2, 28, wide, k ? 5 : 9);
        });
        U.ground(c, x0, 28 + (y0 - PT.CEIL) * scale, x1 - x0, (y1 - y0) * scale);
        S.est[i].forEach((v, k) => { const g = tone((v / S.mean) * 0.9); c.fillStyle = `rgb(${g},${Math.round(g * 0.95)},${Math.round(g * 0.8)})`; c.fillRect(PT.pts[k] - 2, floor, 4, h - floor); });
        U.hero(c, 190, floor, { h: 40, color: C.info }); U.prop(c, 'crate', 480, floor, 30);
      });
    },
  });
})();
