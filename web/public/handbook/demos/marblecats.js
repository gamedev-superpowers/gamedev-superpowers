// needs: glow
// Multicore physics: a tray of marbles and eight cats, one for each core. Marbles that touch, directly or through others,
// are one island, and one cat solves an island. Pull the dividers out and the islands grow together until one cat has it all.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill } = Glow;
  const W = U.W, VIEW = 404, PANEL = 196, H = VIEW + PANEL, TAU = Math.PI * 2;
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the marbles: positions corrected, speed read back
  const COLS = 4, ROWS = 3, EACH = 62, N = COLS * ROWS * EACH, R = 0.13, HX = 3, HZ = 1.9, CW = 2 * HX / COLS, CD = 2 * HZ / ROWS, TALL = 0.74, THICK = 0.05, NEAR = 0.01;
  const WALLS = [];
  for (let r = 0; r < ROWS; r++) for (let c = 1; c < COLS; c++) WALLS.push({ x: -HX + c * CW, z: -HZ + (r + 0.5) * CD, hx: THICK, hz: CD / 2, up: true });
  for (let r = 1; r < ROWS; r++) for (let c = 0; c < COLS; c++) WALLS.push({ x: -HX + (c + 0.5) * CW, z: -HZ + r * CD, hx: CW / 2, hz: THICK, up: true });
  const GRID = 2 * R + NEAR, GX = Math.ceil(2 * HX / GRID) + 1, GZ = Math.ceil(2 * HZ / GRID) + 1;
  function newTray() {
    const random = U.rng(5), w = { x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), px: new Float32Array(N), py: new Float32Array(N), pz: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N), vz: new Float32Array(N), q: new Float32Array(N * 4), head: new Int32Array(GX * GZ), next: new Int32Array(N), a: new Int32Array(N * 9), b: new Int32Array(N * 9), pairs: 0, links: new Int32Array(N), tilt: [0, 0], toy: null, walls: WALLS.map((v) => ({ ...v, h: 1 })) };
    for (let i = 0; i < N; i++) {
      const cell = Math.floor(i / EACH), k = i % EACH, c = cell % COLS, r = Math.floor(cell / COLS);
      w.x[i] = -HX + (c + 0.14 + (k % 5) * 0.18) * CW + random() * 0.03; w.z[i] = -HZ + (r + 0.16 + (Math.floor(k / 5) % 4) * 0.22) * CD + random() * 0.03; w.y[i] = R + Math.floor(k / 20) * 0.26 + random() * 0.02; w.q[i * 4 + 3] = 1;
    }
    return w;
  }
  function findPairs(w) {
    const { x, y, z, head, next } = w; head.fill(-1); let n = 0; const reach = (2 * R + NEAR) ** 2;
    for (let i = 0; i < N; i++) {
      const gx = clamp(Math.floor((x[i] + HX) / GRID), 0, GX - 1), gz = clamp(Math.floor((z[i] + HZ) / GRID), 0, GZ - 1);
      for (let cz = Math.max(0, gz - 1); cz <= Math.min(GZ - 1, gz + 1); cz++) for (let cx = Math.max(0, gx - 1); cx <= Math.min(GX - 1, gx + 1); cx++) for (let j = head[cz * GX + cx]; j >= 0; j = next[j]) {
        const dx = x[i] - x[j], dy = y[i] - y[j], dz = z[i] - z[j]; if (dx * dx + dy * dy + dz * dz < reach && n < w.a.length) { w.a[n] = j; w.b[n++] = i; }
      }
      const c = gz * GX + gx; next[i] = head[c]; head[c] = i;
    }
    w.pairs = n;
  }
  function solveWalls(w, i) {
    const { x, y, z } = w;
    if (y[i] < R) y[i] = R; x[i] = clamp(x[i], -HX + R, HX - R); z[i] = clamp(z[i], -HZ + R, HZ - R);
    for (const v of w.walls) {
      const top = v.h * TALL; if (top < 0.02) continue; const dx = x[i] - v.x, dz = z[i] - v.z; if (Math.abs(dx) > v.hx + R || Math.abs(dz) > v.hz + R || y[i] > top + R) continue;
      const cx = clamp(dx, -v.hx, v.hx), cz = clamp(dz, -v.hz, v.hz), cy = Math.min(y[i], top), ex = dx - cx, ez = dz - cz, ey = y[i] - cy, d = Math.hypot(ex, ey, ez);
      if (d > 1e-5) { if (d < R) { const k = (R - d) / d; x[i] += ex * k; y[i] += ey * k; z[i] += ez * k; } }
      else if (v.hx < v.hz) x[i] += Math.sign(dx || 1) * 0.03; else z[i] += Math.sign(dz || 1) * 0.03;
    }
    if (w.toy) { const dx = x[i] - w.toy.x, dy = y[i] - w.toy.y, dz = z[i] - w.toy.z, d = Math.hypot(dx, dy, dz), reach = 0.4 + R; if (d < reach && d > 1e-4) { const k = Math.min(0.08, reach - d) / d; x[i] += dx * k; y[i] += Math.max(0, dy * k); z[i] += dz * k; } }
  }
  function stepTray(w, dt) {
    const { x, y, z, px, py, pz, vx, vy, vz, a, b } = w, subs = 2, h = dt / subs; findPairs(w);
    for (let s = 0; s < subs; s++) {
      for (let i = 0; i < N; i++) { vx[i] += w.tilt[0] * h; vy[i] -= 9.8 * h; vz[i] += w.tilt[1] * h; px[i] = x[i]; py[i] = y[i]; pz[i] = z[i]; x[i] += vx[i] * h; y[i] += vy[i] * h; z[i] += vz[i] * h; }
      for (let k = 0; k < 3; k++) {
        for (let c = 0; c < w.pairs; c++) {
          const i = a[c], j = b[c], dx = x[j] - x[i], dy = y[j] - y[i], dz = z[j] - z[i], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 4 * R * R && d2 > 1e-9) { const d = Math.sqrt(d2), m = (2 * R - d) / d * 0.5; x[i] -= dx * m; y[i] -= dy * m; z[i] -= dz * m; x[j] += dx * m; y[j] += dy * m; z[j] += dz * m; }
        }
        for (let i = 0; i < N; i++) solveWalls(w, i);
      }
      const drag = Math.exp(-0.9 * h); for (let i = 0; i < N; i++) { vx[i] = clamp((x[i] - px[i]) / h * drag, -4, 4); vy[i] = clamp((y[i] - py[i]) / h * drag, -4, 2); vz[i] = clamp((z[i] - pz[i]) / h * drag, -4, 4); }
    }
    // a rolling marble turns about the axis across its path
    for (let i = 0; i < N; i++) { const ax = vz[i] / R * dt / 2, az = -vx[i] / R * dt / 2, o = i * 4, q = w.q, X = q[o], Y = q[o + 1], Z = q[o + 2], K = q[o + 3], X2 = X + ax * K - az * Y, Y2 = Y + az * X - ax * Z, Z2 = Z + az * K + ax * Y, K2 = K - ax * X - az * Z, l = 1 / Math.hypot(X2, Y2, Z2, K2); q[o] = X2 * l; q[o + 1] = Y2 * l; q[o + 2] = Z2 * l; q[o + 3] = K2 * l; }
  }

  // ---------------------------------------------------------------- the islands, found as in the lesson: every marble points at itself or at a lower one
  function islands(w) {
    const { links } = w, find = (i) => { while (links[i] !== i) i = links[i]; return i; }; for (let i = 0; i < N; i++) links[i] = i;
    for (let c = 0; c < w.pairs; c++) { let lo = find(w.a[c]), hi = find(w.b[c]); if (lo > hi) [lo, hi] = [hi, lo]; links[hi] = lo; links[w.a[c]] = Math.min(links[w.a[c]], lo); links[w.b[c]] = Math.min(links[w.b[c]], lo); }
    const at = new Int32Array(N), list = [];
    for (let i = 0; i < N; i++) { if (links[i] === i) { at[i] = list.length; list.push({ marbles: [], pairs: [] }); } else at[i] = at[links[i]]; list[at[i]].marbles.push(i); }
    for (let c = 0; c < w.pairs; c++) list[at[w.a[c]]].pairs.push(c);
    return list;
  }
  // Who solves what. The biggest island goes first, to the cat that is free first, and a cat keeps its island while that costs nothing.
  const BIG = 128, JOB = 5, WAIT = 8, idle = (v) => v < 20; // a stray pair or two does not wake a cat
  function plan(w, S) {
    const list = islands(w).sort((p, q) => q.pairs.length - p.pairs.length), n = S.cats, busy = new Array(n).fill(0), jobs = [], owner = S.owner; let split = 0, crumbs = null;
    for (const isle of list) {
      const size = isle.pairs.length;
      if (S.split && size >= BIG && n > 1) {
        // Batches of contacts in which no marble appears twice. Every cat takes a piece of a batch, then all wait for the last one.
        const used = new Int32Array(N), batches = []; let start = Math.max(...busy); split++;
        isle.pairs.sort((p, q) => w.x[w.a[p]] - w.x[w.a[q]]);
        for (const c of isle.pairs) { const mask = used[w.a[c]] | used[w.b[c]]; let k = 0; while (mask >> k & 1) k++; used[w.a[c]] |= 1 << k; used[w.b[c]] |= 1 << k; (batches[k] ||= []).push(c); }
        for (const batch of batches) { const each = Math.ceil(batch.length / n); for (let k = 0; k < n; k++) { const m = Math.min(each, batch.length - k * each); if (m > 0) jobs.push({ cat: k, from: start, long: m }); } start += each + WAIT; }
        busy.fill(start); isle.marbles.sort((p, q) => w.x[p] - w.x[q]).forEach((i, k) => { owner[i] = Math.min(n - 1, Math.floor(k / isle.marbles.length * n)); });
        continue;
      }
      if (size < 12 && crumbs) { crumbs.long += size; busy[crumbs.cat] += size; for (const i of isle.marbles) owner[i] = crumbs.cat; if (crumbs.long > 60) crumbs = null; continue; }
      let free = 0; for (let k = 1; k < n; k++) if (busy[k] < busy[free]) free = k;
      const votes = new Array(8).fill(0); for (const i of isle.marbles) votes[S.shown[i]]++; const was = votes.indexOf(Math.max(...votes)); if (was < n && busy[was] <= busy[free] + size * 0.12) free = was;
      const job = { cat: free, from: busy[free], long: size + JOB }; jobs.push(job); busy[free] += job.long; for (const i of isle.marbles) owner[i] = free; if (size < 12) crumbs = job;
    }
    S.jobs = jobs; S.busy = busy; S.alone = w.pairs + JOB; S.long = Math.max(...busy); S.count = list.filter((v) => v.pairs.length >= 12).length; S.biggest = list[0].pairs.length / Math.max(1, w.pairs); S.batches = split;
    S.look = busy.map((_, k) => { let sx = 0, sz = 0, m = 0; for (let i = 0; i < N; i += 3) if (owner[i] === k) { sx += w.x[i]; sz += w.z[i]; m++; } return m ? [sx / m, sz / m] : null; });
  }

  // ---------------------------------------------------------------- the picture
  const HUES = ['#ff4258', '#ff8c1a', '#ffd21f', '#46cf5d', '#12c4c0', '#2f86ff', '#9450ff', '#ff6cc0'], TINTS = HUES.map((h) => light(h));
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  function blob(solid, x, y, z, rx, ry, rz, tint, glow = 0) {
    const ball = new T.SphereGeometry(1, 18, 12).toNonIndexed().attributes.position, n = V();
    for (let i = 0; i < ball.count; i++) { const at = [ball.getX(i), ball.getY(i), ball.getZ(i)]; n.set(at[0] / rx, at[1] / ry, at[2] / rz).normalize(); solid.push([x + at[0] * rx, y + at[1] * ry, z + at[2] * rz], n.toArray(), tint, glow); }
    return solid;
  }
  function ear(solid, side, tint, size, lift) { const a = [side * 0.05, lift, 0], b = [side * 0.27, lift - 0.07, 0], tip = [side * 0.23, lift + size, 0.02]; solid.middle = [side * 0.15, lift, -0.05]; for (const z of [0.05, -0.07]) solid.face([[a[0], a[1], z], [b[0], b[1], z], tip], tint); solid.face([[a[0], a[1], 0.05], [a[0], a[1], -0.07], tip], tint); solid.face([[b[0], b[1], 0.05], [b[0], b[1], -0.07], tip], tint); solid.middle = [0, 0, 0]; return solid; }
  const WHITE = [1, 1, 1], INK = light('#2a1d2e'), CREAM = light('#fffaf0');
  let stage = null;
  const open = Demo.art.inParts(function* () {
    if (!T) return null; const view = Glow.view({ shadows: true, levels: 4, grade: 'vec3 grade(vec3 c, vec2 at) { return c; }' }); if (!view) return null;
    yield; const scene = new T.Scene(), camera = new T.PerspectiveCamera(29, W / VIEW, 0.1, 60); camera.position.set(0, 7.5, 7.4); camera.lookAt(0, 0.28, -0.42);
    scene.add(Glow.cover('void main() { gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.50), vec3(1.0, 0.80, 0.66), vAt.y), 1.0); }'));
    scene.add(new T.HemisphereLight(0xffffff, 0xff9c80, 1.7)); const key = new T.DirectionalLight(0xfff0dc, 3.7); key.position.set(-4, 8, 3.5); key.castShadow = true; key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 18 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 4; scene.add(key);
    const put = (geometry, material, more) => { const mesh = new T.Mesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; Object.assign(mesh, more); scene.add(mesh); return mesh; };
    yield; const plain = Glow.clay({ rough: 0.55, grain: 0.03, rim: [0.05, 0.03, 0.02] });
    const table = put(new T.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xff8a68, roughness: 0.95 }), {}); table.position.y = -0.2; table.castShadow = false;
    const tray = new T.Group(); scene.add(tray); const base = new Glow.Solid(), rim = light('#fffdf8'), rimHigh = 0.86;
    base.box(0, -0.09, 0, HX * 2 + 0.3, 0.18, HZ * 2 + 0.3, light('#f3ece2'), { bevel: 0.05 }); for (const s of [-1, 1]) { base.box(s * (HX + 0.09), rimHigh / 2 - 0.05, 0, 0.17, rimHigh + 0.1, HZ * 2 + 0.36, rim, { bevel: 0.05 }); base.box(0, (s < 0 ? rimHigh : rimHigh * 0.72) / 2 - 0.05, s * (HZ + 0.09), HX * 2 + 0.36, (s < 0 ? rimHigh : rimHigh * 0.72) + 0.1, 0.17, rim, { bevel: 0.05 }); }
    yield; const body = new T.Mesh(base.build(), plain); body.castShadow = body.receiveShadow = true; tray.add(body);
    yield; const wood = Glow.clay({ rough: 0.6, grain: 0.10, scale: 9, rim: [0.05, 0.03, 0.02] }), walls = WALLS.map((v) => { const s = new Glow.Solid(), long = Math.max(v.hx, v.hz) * 2 - 0.09; s.move(0, 0, 0, v.hx < v.hz ? Math.PI / 2 : 0).box(0, -TALL / 2, 0, long, TALL, THICK * 2, light('#8d5a3a'), { bevel: 0.03, roof: light('#c98a58') }); blob(s, 0, 0.02, 0, 0.085, 0.07, 0.085, light('#ffe9b8')); const mesh = new T.Mesh(s.build(), wood); mesh.castShadow = mesh.receiveShadow = true; tray.add(mesh); return mesh; });
    // the marbles: glass with a band through the middle, so that you can see them roll
    yield; const ball = new T.SphereGeometry(R, 15, 11), count = ball.attributes.position.count; ball.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3).fill(1), 3)); ball.setAttribute('glow', new T.BufferAttribute(new Float32Array(count).fill(0.2), 1));
    const glass = Glow.clay({ rough: 0.13, grain: 0, rim: [0.55, 0.5, 0.45], color: 'float band = abs(vOwn.y + 0.035 * sin(vOwn.x * 26.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.98, 0.94), smoothstep(0.022, 0.012, band) * 0.7);' });
    const marbles = new T.InstancedMesh(ball, glass, N); marbles.setColorAt(N - 1, new T.Color(1, 1, 1)); marbles.castShadow = marbles.receiveShadow = true; marbles.frustumCulled = false; tray.add(marbles);
    // the cats
    yield; const torso = new Glow.Solid(); blob(torso, 0, 0.36, 0, 0.36, 0.42, 0.33, WHITE); blob(torso, 0, 0.26, 0.2, 0.2, 0.26, 0.17, CREAM); const torsoShape = torso.build();
    yield; const skull = new Glow.Solid(); blob(skull, 0, 0, 0, 0.36, 0.29, 0.29, WHITE); for (const s of [-1, 1]) { ear(skull, s, WHITE, 0.24, 0.2); blob(skull, s * 0.075, -0.09, 0.245, 0.095, 0.072, 0.07, CREAM); } blob(skull, 0, -0.045, 0.31, 0.035, 0.025, 0.025, light('#ff6f86')); const skullShape = skull.build();
    yield; const wide = new Glow.Solid(), shut = new Glow.Solid(); for (const s of [-1, 1]) { blob(wide, s * 0.16, 0.05, 0.215, 0.09, 0.105, 0.065, CREAM, 0.2); blob(wide, s * 0.15, 0.045, 0.262, 0.055, 0.08, 0.035, INK); blob(wide, s * 0.15 + 0.02, 0.085, 0.292, 0.018, 0.02, 0.014, CREAM, 0.6); for (let k = -3; k <= 3; k++) blob(shut, s * 0.155 + k * 0.02, 0.01 + k * k * 0.004, 0.272 - k * k * 0.002, 0.02, 0.018, 0.018, INK); }
    yield; const pawShape = blob(new Glow.Solid(), 0, 0, 0, 0.11, 0.095, 0.15, CREAM).build(), tailShape = new Glow.Solid(); for (let k = 0; k < 12; k++) { const u = k / 11; blob(tailShape, 0.3 + 0.16 * Math.sin(u * 2.6), 0.1 + u * 0.55, -0.22 - 0.1 * Math.sin(u * 3), 0.075, 0.085, 0.075, WHITE); }
    yield; const tail = tailShape.build(), eyesMat = Glow.clay({ rough: 0.25, grain: 0, rim: [0, 0, 0] }), wideShape = wide.build(), shutShape = shut.build();
    yield; const cats = HUES.map((hue, k) => {
      const coat = Glow.clay({ rough: 0.75, grain: 0.05, scale: 14, rim: [0.12, 0.08, 0.06] }), group = new T.Group(), head = new T.Group(), add = (shape, mat, to = group) => { const m = new T.Mesh(shape, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
      add(torsoShape, coat); const tailMesh = add(tail, coat); add(skullShape, coat, head); const open = add(wideShape, eyesMat, head), closed = add(shutShape, eyesMat, head), paws = [-1, 1].map(() => add(pawShape, coat)); group.add(head); group.position.set((k - 3.5) * 0.84, 0.36, -HZ - 0.56); scene.add(group);
      return { group, head, open, closed, paws, coat, tail: tailMesh, tint: new T.Color().setRGB(...light(hue)), nap: 1, yaw: 0 };
    });
    // a clockwork mouse to push the marbles with. It faces -z
    yield; const toy = new Glow.Solid(), FUR = light('#7d8596'), PINK = light('#ff9fb0'); blob(toy, 0, 0, 0.06, 0.33, 0.33, 0.44, FUR); blob(toy, 0, -0.03, -0.3, 0.2, 0.19, 0.24, FUR); blob(toy, 0, -0.02, -0.54, 0.055, 0.05, 0.05, PINK);
    for (const e of [-1, 1]) { blob(toy, e * 0.25, 0.27, -0.2, 0.17, 0.17, 0.05, FUR); blob(toy, e * 0.25, 0.27, -0.24, 0.115, 0.115, 0.03, PINK); blob(toy, e * 0.11, 0.09, -0.43, 0.036, 0.042, 0.036, INK); }
    for (let k = 0; k < 16; k++) blob(toy, 0.1 * Math.sin(k * 0.55), -0.05 + 0.012 * k, 0.48 + k * 0.05, 0.035, 0.035, 0.035, PINK); toy.box(0, 0.42, 0.12, 0.05, 0.22, 0.05, light('#e0a63a'), { bevel: 0.01 }); for (const e of [-1, 1]) blob(toy, 0, 0.58, 0.12 + e * 0.1, 0.03, 0.085, 0.1, light('#e0a63a'));
    yield; const mouse = put(toy.build(), plain, { visible: false });
    return (stage = { view, scene, camera, tray, walls, marbles, cats, toy: mouse });
  });
  const at = V(); const project = (x, y, z) => { at.set(x, y, z).project(stage.camera); return [(at.x + 1) * W / 2, (1 - at.y) * VIEW / 2]; };
  function under(m) { const { camera } = stage, o = camera.position, d = V(m.x / W * 2 - 1, 1 - m.y / VIEW * 2, 0.5).unproject(camera).sub(o), k = (0.36 - o.y) / d.y; return [o.x + d.x * k, o.z + d.z * k]; }

  function picture(ctx, S) {
    const s = stage, w = S.tray, a = s.marbles.instanceMatrix.array, c = s.marbles.instanceColor.array;
    s.tray.rotation.set(w.tilt[1] * 0.018, 0, -w.tilt[0] * 0.018);
    for (let i = 0; i < N; i++) {
      const o = i * 16, k = i * 4, x = w.q[k], y = w.q[k + 1], z = w.q[k + 2], q = w.q[k + 3]; a[o] = 1 - 2 * (y * y + z * z); a[o + 1] = 2 * (x * y + z * q); a[o + 2] = 2 * (x * z - y * q); a[o + 4] = 2 * (x * y - z * q); a[o + 5] = 1 - 2 * (x * x + z * z); a[o + 6] = 2 * (y * z + x * q); a[o + 8] = 2 * (x * z + y * q); a[o + 9] = 2 * (y * z - x * q); a[o + 10] = 1 - 2 * (x * x + y * y); a[o + 12] = w.x[i]; a[o + 13] = w.y[i]; a[o + 14] = w.z[i]; a[o + 15] = 1;
      const shade = 0.72 + 0.28 * clamp(w.y[i] / 0.6, 0, 1), flash = S.flash[i] * 0.3; for (let e = 0; e < 3; e++) c[i * 3 + e] = S.rgb[i * 3 + e] * shade + flash;
    }
    s.marbles.instanceMatrix.needsUpdate = s.marbles.instanceColor.needsUpdate = true;
    w.walls.forEach((v, k) => { s.walls[k].position.set(v.x, v.h * TALL - (1 - v.h) * 0.06, v.z); });
    s.cats.forEach((cat, k) => {
      const here = k < S.cats, awake = 1 - cat.nap; cat.group.visible = here; if (!here) return; const breathe = Math.sin(S.t * 1.7 + k) * 0.02 * cat.nap, pat = Math.max(0, Math.sin(S.t * 13 + k * 2)) * awake;
      cat.head.position.set(0, lerp(0.68, 0.94, awake) + breathe, lerp(0.36, 0.14, awake)); cat.head.rotation.set(lerp(0.12, -0.12, awake), cat.yaw * awake, lerp(k % 2 ? 0.22 : -0.22, 0, awake)); cat.group.scale.set(1, 1 + breathe, 1);
      cat.open.visible = awake > 0.5; cat.closed.visible = !cat.open.visible; cat.paws.forEach((p, i) => p.position.set((i ? 1 : -1) * lerp(0.3, 0.2, awake) + cat.yaw * 0.05 * awake, 0.56 + (i ? pat : (awake - pat) * 0.8) * 0.12, lerp(0.5, 0.5, awake))); cat.tail.rotation.z = Math.sin(S.t * 2.4 + k) * 0.12 * awake;
      cat.coat.color.copy(cat.tint).lerp(new T.Color(0.33, 0.27, 0.30), cat.nap * 0.5);
    });
    s.toy.visible = Boolean(w.toy); if (w.toy) { s.toy.position.set(w.toy.x, w.toy.y + 0.26, w.toy.z); s.toy.rotation.y = w.toy.way; s.toy.scale.setScalar(1.15); }
    s.view.draw(ctx, s.scene, s.camera, [0, 0, W, VIEW], { glow: 0.05, expose: 0.68, time: S.t });
    s.cats.forEach((cat, k) => { if (k >= S.cats || cat.nap < 0.6) return; for (let j = 0; j < 3; j++) { const u = (S.t * 0.4 + j / 3 + k * 0.17) % 1, [x, y] = project(cat.group.position.x + 0.2 + u * 0.14, 1.45 + u * 0.55, cat.group.position.z); ctx.globalAlpha = Math.sin(u * Math.PI) * cat.nap; U.text(ctx, 'z', x, y, '#5b2c3b', 13 + u * 8); ctx.globalAlpha = 1; } });
    if (S.mine) for (const v of w.walls) { const [x, y] = project(v.x, v.up ? TALL + 0.03 : 0.66, v.z); if (v.up) continue; U.circle(ctx, x, y, 9, '#fffaf0dd', '#8d5a3a'); ctx.fillStyle = '#8d5a3a'; ctx.fillRect(x - 4.5, y - 1, 9, 2); ctx.fillRect(x - 1, y - 4.5, 2, 9); }
  }

  // ---------------------------------------------------------------- the panel
  const LX = 40, LW = 408, LY = VIEW + 12, LH = 14, BY = H - 60;
  const BUTTONS = [{ k: 'walls', x: 12, y: BY, w: 152, h: 48 }, { k: 'split', x: 174, y: BY, w: 222, h: 48 }, { k: 'cats', x: 406, y: BY, w: 222, h: 48 }];
  const inside = (b, m) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  function face(ctx, x, y, color, nap) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 5.6, 0, TAU); ctx.moveTo(x - 6, y - 1); ctx.lineTo(x - 5.4, y - 8); ctx.lineTo(x, y - 4); ctx.moveTo(x + 6, y - 1); ctx.lineTo(x + 5.4, y - 8); ctx.lineTo(x, y - 4); ctx.fill(); ctx.fillStyle = C.bg; for (const s of [-1, 1]) { if (nap) ctx.fillRect(x + s * 2.6 - 1.4, y, 2.8, 1.1); else { ctx.beginPath(); ctx.arc(x + s * 2.4, y - 0.4, 1.2, 0, TAU); ctx.fill(); } } }
  function panel(ctx, S) {
    ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL); const scale = LW / Math.max(1, S.alone);
    for (let k = 0; k < 8; k++) { const y = LY + k * LH, on = k < S.cats; ctx.fillStyle = on ? '#1e2123' : '#151718'; ctx.fillRect(LX, y, LW, LH - 3); if (on) face(ctx, LX - 16, y + 7, HUES[k], idle(S.busy[k])); }
    for (const j of S.jobs) { ctx.fillStyle = HUES[j.cat]; ctx.fillRect(LX + j.from * scale, LY + j.cat * LH, Math.max(0.8, j.long * scale - (j.long * scale > 4 ? 1.2 : 0.3)), LH - 3); }
    const end = LX + S.long * scale; ctx.fillStyle = C.ink; ctx.fillRect(end, LY - 3, 1.5, 8 * LH + 2);
    if (S.long < S.alone * 0.42 && S.cats > 1) U.text(ctx, 'one cat alone needs all this time', LX + LW - 8, LY + 4 * LH + 3, C.mute, 14, 'right');
    const asleep = S.busy.filter(idle).length, fast = S.shownFast, tone = fast > S.cats * 0.6 ? C.good : fast > 1.6 ? C.yellow : C.bad;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillStyle = tone; ctx.font = U.font(46, 750); ctx.fillText(`${fast.toFixed(1)}×`, 464, LY + 40);
    U.text(ctx, 'as fast as one cat', 466, LY + 62, C.ink, 15); U.text(ctx, asleep ? `${asleep} of ${S.cats} cats asleep` : 'every cat has work', 466, LY + 84, asleep ? C.bad : C.good, 15); U.text(ctx, S.batches ? 'big piles are shared' : `${S.count} ${S.count === 1 ? 'island' : 'islands'}`, 466, LY + 105, C.mute, 15);
    for (const b of BUTTONS) {
      const on = b.k === 'split' && S.split; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 9); ctx.fillStyle = on ? '#1d3029' : '#191b1d'; ctx.fill(); ctx.strokeStyle = on ? C.good : C.line; ctx.lineWidth = 1.4; ctx.stroke();
      if (b.k === 'walls') { U.text(ctx, S.tray.walls.some((v) => v.up) ? 'Pull all walls' : 'All walls up', b.x + b.w / 2, b.y + 30, C.ink, 17, 'center'); }
      if (b.k === 'split') { ctx.beginPath(); ctx.roundRect(b.x + 12, b.y + 14, 36, 20, 10); ctx.fillStyle = on ? C.good : C.line; ctx.fill(); U.circle(ctx, b.x + (on ? 38 : 22), b.y + 24, 7.5, C.ink); U.text(ctx, 'Share a big pile', b.x + 60, b.y + 30, C.ink, 17); }
      if (b.k === 'cats') { U.text(ctx, 'Cats', b.x + 14, b.y + 30, C.mute, 16); U.text(ctx, String(S.cats), b.x + 54, b.y + 31, C.yellow, 19); const x0 = b.x + 84, x1 = b.x + b.w - 18, x = lerp(x0, x1, (S.cats - 1) / 7); ctx.fillStyle = C.line; ctx.fillRect(x0, b.y + 23, x1 - x0, 3); ctx.fillStyle = C.yellow; ctx.fillRect(x0, b.y + 23, x - x0, 3); U.circle(ctx, x, b.y + 24.5, 10, C.ink); }
    }
    U.captions = [{ color: tone, caption: S.cats === 1 ? 'One cat does everything, one island after another.' : S.batches ? 'The big pile is cut into batches in which no marble appears twice. Every cat takes a piece, and the gaps are where all wait for the slowest.' : S.biggest > 0.8 ? 'Everything touches, so it is one island and one cat has to solve it alone. More cats would change nothing.' : asleep || fast < S.cats * 0.6 ? 'The largest island sets the time. The other cats finish early and wait.' : 'Marbles in different islands cannot push each other, so every cat can work without asking the others.' }];
  }

  const TOUR = [
    [4.5, (S) => { setWalls(S, () => true); S.split = false; S.cats = 8; }], [3.5, (S) => setWalls(S, (v, k) => k !== 1 && k !== 4)], [4, (S) => setWalls(S, (v, k) => v.hx > v.hz && k < 13)], [6, (S) => setWalls(S, () => false)], [6, (S) => { S.split = true; }], [3.5, (S) => { S.cats = 4; }], [3, (S) => { S.split = false; }],
  ];
  function setWalls(S, up) { S.tray.walls.forEach((v, k) => { v.up = Boolean(up(v, k)); }); }

  define('multicore-physics', {
    h: H,
    fidelity: 'model',
    params: [],
    play: { controls: 'tap a wall, push the marbles', tap: 'Pointer' },
    hint: 'Each color is one cat, and each cat stands for a core. Tap a wooden wall to pull it out of the tray, or put it back, and watch the color of one pile run into the other. Drag through the marbles to push them. The bars show one step of physics: the shorter the longest bar, the sooner the step is done. Then pull all the walls, and turn on “Share a big pile”.',
    modelNote: 'The marbles, their contacts and the islands are computed live, but your browser does it on one thread. The bars are a schedule worked out from those contacts: the same cost for every contact, a small fixed cost for each job and for each wait. Real cores also share memory, so they gain less.',
    init() {
      const S = { t: 0, tray: newTray(), cats: 8, split: false, owner: new Int8Array(N), shown: new Int8Array(N), since: new Float32Array(N), rgb: new Float32Array(N * 3), flash: new Float32Array(N), jobs: [], busy: new Array(8).fill(0), alone: 1, long: 1, count: 0, biggest: 0, batches: 0, look: [], shownFast: 1, wait: 0, stop: 0, left: 0, mine: false, drag: null, bank: 0 };
      for (let i = 0; i < N; i++) S.shown[i] = Math.floor(i / EACH) % 8; for (let k = 0; k < 24; k++) stepTray(S.tray, 1 / 60); plan(S.tray, S); S.shown.set(S.owner); for (let i = 0; i < N; i++) S.rgb.set(TINTS[S.shown[i]], i * 3); S.shownFast = S.alone / S.long; return S;
    },
    update(S, dt, P, I) {
      const w = S.tray, m = I.mouse; S.t += dt;
      if (S.mine === I.auto) { S.mine = !I.auto; S.drag = null; w.toy = null; if (!S.mine) S.stop = 0, S.left = 0; }
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput;
        if (m.clicked) {
          const b = BUTTONS.find((q) => inside(q, m));
          if (b?.k === 'walls') { const any = w.walls.some((v) => v.up); setWalls(S, () => !any); } else if (b?.k === 'split') S.split = !S.split; else if (b) S.drag = 'cats';
          else if (m.y < VIEW && T && open()) {
            let best = null, near = 17; for (const v of w.walls) { const y = v.up ? TALL : 0.66, [x0, y0] = project(v.x - v.hx * 0.8, y, v.z - v.hz * 0.8), [x1, y1] = project(v.x + v.hx * 0.8, y, v.z + v.hz * 0.8), l = (x1 - x0) ** 2 + (y1 - y0) ** 2, u = clamp(((m.x - x0) * (x1 - x0) + (m.y - y0) * (y1 - y0)) / l, 0, 1), d = v.up ? Math.hypot(m.x - lerp(x0, x1, u), m.y - lerp(y0, y1, u)) : Math.hypot(m.x - (x0 + x1) / 2, m.y - (y0 + y1) / 2); if (d < near) { near = d; best = v; } }
            if (best) best.up = !best.up; else S.drag = 'toy';
          }
          S.wait = 0;
        }
        if (!m.down) { S.drag = null; w.toy = null; }
        if (S.drag === 'cats') { const b = BUTTONS[2]; S.cats = clamp(Math.round((m.x - b.x - 84) / (b.w - 102) * 7) + 1, 1, 8); }
        if (S.drag === 'toy' && stage) { const [x, z] = under(m); const gx = clamp(x, -HX + 0.45, HX - 0.45), gz = clamp(z, -HZ + 0.45, HZ - 0.45), was = w.toy || { x: gx, z: gz, way: 0 }, nx = toward(was.x, gx, 16, dt), nz = toward(was.z, gz, 16, dt), sx = nx - was.x, sz = nz - was.z; let way = was.way; if (Math.hypot(sx, sz) > 0.004) { const turn = ((Math.atan2(-sx, -sz) - way + Math.PI) % TAU + TAU) % TAU - Math.PI; way += turn * (1 - Math.exp(-12 * dt)); } w.toy = { x: nx, y: 0.34, z: nz, way }; }
        if (I.pressed.has('Space')) S.split = !S.split; if (I.pressed.has('ArrowRight')) S.cats = Math.min(8, S.cats + 1); if (I.pressed.has('ArrowLeft')) S.cats = Math.max(1, S.cats - 1);
      } else { S.left -= dt; if (S.left <= 0) { TOUR[S.stop][1](S); S.left = TOUR[S.stop][0]; S.stop = (S.stop + 1) % TOUR.length; S.wait = 0; } }
      const a = S.t * 1.15; w.tilt = [Math.cos(a) * 1.5, Math.sin(a) * 1.2]; for (const v of w.walls) v.h = clamp(v.h + (v.up ? 2.2 : -4) * dt, 0, 1);
      S.bank = Math.min(S.bank + dt, 2 / 60); while (S.bank >= 1 / 60 - 1e-6) { S.bank -= 1 / 60; stepTray(w, 1 / 60); }
      S.wait -= dt; if (S.wait <= 0) { S.wait = 0.2; plan(w, S); }
      // a new owner's color runs through the pile from marble to marble
      for (let round = 0; round < 2; round++) for (let c = 0; c < w.pairs; c++) { const i = w.a[c], j = w.b[c]; if (S.owner[i] !== S.owner[j] || S.shown[i] === S.shown[j]) continue; const k = S.shown[i] === S.owner[i] ? j : S.shown[j] === S.owner[j] ? i : -1; if (k >= 0 && S.since[k] > 0.05 && U.hash(k, Math.floor(S.t * 60)) < 0.3) { S.shown[k] = S.owner[k]; S.since[k] = 0; S.flash[k] = 1; } }
      const mix = 1 - Math.exp(-14 * dt), fade = Math.exp(-7 * dt); for (let i = 0; i < N; i++) { S.since[i] += dt; if (S.shown[i] !== S.owner[i] && S.since[i] > 0.9) { S.shown[i] = S.owner[i]; S.since[i] = 0; } if (S.shown[i] === S.owner[i] && S.since[i] > 0.6) S.since[i] = 0.3; const t = TINTS[S.shown[i]]; for (let e = 0; e < 3; e++) S.rgb[i * 3 + e] += (t[e] - S.rgb[i * 3 + e]) * mix; S.flash[i] *= fade; }
      S.shownFast = toward(S.shownFast, S.alone / S.long, 9, dt);
      if (stage) stage.cats.forEach((cat, k) => { cat.nap = toward(cat.nap, k < S.cats && !idle(S.busy[k]) ? 0 : 1, 6, dt); const goal = w.toy ? [w.toy.x, w.toy.z] : S.look[k]; if (goal) cat.yaw = toward(cat.yaw, clamp(Math.atan2(goal[0] - cat.group.position.x, goal[1] - cat.group.position.z), -0.9, 0.9), 5, dt); });
    },
    draw(ctx, S) {
      if (!open()) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); panel(ctx, S); return; }
      picture(ctx, S); panel(ctx, S);
    },
  });
})();
