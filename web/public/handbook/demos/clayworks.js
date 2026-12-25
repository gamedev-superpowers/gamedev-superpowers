// needs: glow
// Shared pieces for the action demos: a sculptor for shapes with round edges, our robot in 3D with a cape of real cloth,
// bits that fly, and the controls of a panel. A demo that uses them says "// needs: clayworks" in its header.
(() => {
  const { U, GL, Glow } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const TAU = Math.PI * 2;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const wrap = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  const mixed = (a, b, u) => a.map((v, k) => lerp(v, b[k], clamp(u, 0, 1)));
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

  // ---------------------------------------------------------------- shapes
  // Collects triangles. at() moves and turns everything that is added after it. A tint is a color, or a function of the
  // place on the shape before it was moved.
  class Clay {
    data = { position: [], normal: [], color: [], glow: [] };
    m = new T.Matrix4(); turn = new T.Matrix3(); p = V();
    at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, size = 1) {
      this.m.compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(size, size, size));
      this.turn.getNormalMatrix(this.m); return this;
    }
    point(at, normal, tint, glow) {
      const { p, data } = this;
      p.set(...at).applyMatrix4(this.m); data.position.push(p.x, p.y, p.z);
      p.set(...normal).applyMatrix3(this.turn).normalize(); data.normal.push(p.x, p.y, p.z);
      data.color.push(...(typeof tint === 'function' ? tint(...at) : tint)); data.glow.push(glow);
    }
    // A grid of points [place, normal] with nu by nv squares.
    sheet(nu, nv, point, tint, glow = 0) {
      const grid = Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => point(i / nu, j / nv)));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = grid[j][i], b = grid[j][i + 1], c = grid[j + 1][i + 1], d = grid[j + 1][i];
        for (const q of [a, b, c, a, c, d]) this.point(q[0], q[1], tint, glow);
      }
      return this;
    }
    ball(x, y, z, rx, ry, rz, tint, { glow = 0, n = 20 } = {}) {
      return this.sheet(n, Math.ceil(n * 0.6), (u, v) => {
        const a = -u * TAU, b = (v - 0.5) * Math.PI, q = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)];
        return [[x + q[0] * rx, y + q[1] * ry, z + q[2] * rz], [q[0] / rx, q[1] / ry, q[2] / rz]];
      }, tint, glow);
    }
    // A box with round edges. top makes its upper side smaller.
    pad(x, y, z, w, h, d, r, tint, { glow = 0, top = 1, steps = 3 } = {}) {
      const half = [w / 2, h / 2, d / 2], e = Math.min(r, ...half) * 0.999, middle = [x, y, z];
      const along = (s) => { const list = []; for (let k = 0; k <= steps; k++) list.push(-s + e * (1 - Math.tan((1 - k / steps) * Math.PI / 4))); return [...list, ...list.map((v) => -v).reverse()]; };
      for (let axis = 0; axis < 3; axis++) for (const side of [1, -1]) {
        const one = (axis + 1) % 3, two = (axis + 2) % 3, us = along(half[one]), vs = along(half[two]), n = us.length - 1;
        this.sheet(n, n, (u, v) => {
          const q = [0, 0, 0]; q[axis] = side * half[axis]; q[one] = us[Math.round((side > 0 ? u : 1 - u) * n)]; q[two] = vs[Math.round(v * n)];
          const inner = q.map((c, k) => clamp(c, e - half[k], half[k] - e)), out = q.map((c, k) => c - inner[k]), len = Math.hypot(...out) || 1, at = inner.map((c, k) => c + out[k] / len * e), k = lerp(1, top, at[1] / h + 0.5);
          return [[at[0] * k + middle[0], at[1] + middle[1], at[2] * k + middle[2]], out];
        }, tint, glow);
      }
      return this;
    }
    // A tube with round ends through a few points. r is a number or a function of the way along it, from 0 to 1.
    tube(points, r, tint, { glow = 0, sides = 10, steps = points.length > 2 ? points.length * 4 : 1, flat = 1 } = {}) {
      const size = typeof r === 'function' ? r : () => r, list = points.map((p) => V(...p)), n = list.length, on = (u) => {
        if (n === 2) return list[0].clone().lerp(list[1], u);
        const s = Math.min(u * (n - 1), n - 1 - 1e-6), k = Math.floor(s), f = s - k, [a, b, c, d] = [-1, 0, 1, 2].map((q) => list[clamp(k + q, 0, n - 1)]), out = V();
        for (const q of ['x', 'y', 'z']) out[q] = 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f ** 3);
        return out;
      };
      const rings = []; let up = null;
      for (let k = 0; k <= steps; k++) {
        const u = k / steps, way = on(Math.min(1, u + 0.01)).sub(on(Math.max(0, u - 0.01))).normalize();
        up ||= Math.abs(way.y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1); up = up.clone().addScaledVector(way, -up.dot(way)).normalize();
        rings.push({ at: on(u), up, side: V().crossVectors(way, up), way, r: size(u) });
      }
      for (const [ring, sign] of [[rings[0], -1], [rings[steps], 1]]) for (const lift of [0.5, 0.85, 1]) { // the round ends
        const cap = { ...ring, at: ring.at.clone().addScaledVector(ring.way, sign * lift * ring.r), r: ring.r * Math.sqrt(1 - lift * lift), lean: sign * lift };
        if (sign < 0) rings.unshift(cap); else rings.push(cap);
      }
      return this.sheet(sides, rings.length - 1, (u, v) => {
        const g = rings[Math.round(v * (rings.length - 1))], a = u * TAU, out = g.up.clone().multiplyScalar(Math.cos(a)).addScaledVector(g.side, Math.sin(a) * flat);
        return [g.at.clone().addScaledVector(out, g.r).toArray(), out.addScaledVector(g.way, (g.lean || 0) * 2.5).toArray()];
      }, tint, glow);
    }
    // A shape on a potter's wheel: [radius, height] from bottom to top. A tint may be a list with one color for each step.
    pot(rings, tint, { n = 28, glow = 0 } = {}) {
      const list = Array.isArray(tint[0]) ? tint : [tint];
      for (let k = 0; k + 1 < rings.length; k++) {
        const [r0, y0] = rings[k], [r1, y1] = rings[k + 1], len = Math.hypot(r1 - r0, y1 - y0) || 1;
        this.sheet(n, 1, (u, v) => { const a = -u * TAU, r = lerp(r0, r1, v); return [[Math.cos(a) * r, lerp(y0, y1, v), Math.sin(a) * r], [Math.cos(a) * (y1 - y0) / len, (r0 - r1) / len, Math.sin(a) * (y1 - y0) / len]]; }, list[Math.min(k, list.length - 1)], glow);
      }
      return this;
    }
    // A flat outline [x, y] with a thickness, seen from +z. Every corner has to be in view from `heart`.
    plate(outline, thick, tint, { glow = 0, heart = [0, 0], back = true } = {}) {
      const n = outline.length, area = outline.reduce((sum, [x, y], k) => { const [a, b] = outline[(k + 1) % n]; return sum + x * b - a * y; }, 0), list = area > 0 ? outline : [...outline].reverse(), z = thick / 2;
      list.forEach(([x, y], k) => {
        const [a, b] = list[(k + 1) % n], out = [b - y, x - a, 0];
        for (const p of [[...heart, z], [x, y, z], [a, b, z]]) this.point(p, [0, 0, 1], tint, glow);
        if (!thick) return;
        for (const p of [[x, y, z], [x, y, -z], [a, b, -z], [x, y, z], [a, b, -z], [a, b, z]]) this.point(p, out, tint, glow);
        if (back) for (const p of [[...heart, -z], [a, b, -z], [x, y, -z]]) this.point(p, [0, 0, -1], tint, glow);
      });
      return this;
    }
    build() {
      const geometry = new T.BufferGeometry();
      for (const [name, list] of Object.entries(this.data)) geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(list), name === 'glow' ? 1 : 3));
      return geometry;
    }
  }

  // Bodies without seams: distances that melt into each other, and the skin around them.
  const orb = (x, y, z, a, b, c, r) => Math.hypot(x - a, y - b, z - c) - r;
  const egg = (x, y, z, a, b, c, rx, ry, rz) => { const u = (x - a) / rx, v = (y - b) / ry, w = (z - c) / rz, k = Math.hypot(u, v, w); return k * (k - 1) / (Math.hypot(u / rx, v / ry, w / rz) || 1e-6); };
  function stick(x, y, z, a, b, ra, rb = ra) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    return Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u, z - a[2] - dz * u) - lerp(ra, rb, u);
  }
  const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
  // Surface nets: one point in every cell the surface crosses, one square for every edge it crosses.
  function skin(shape, lo, hi, step, paint) {
    const [nx, ny, nz] = lo.map((v, k) => Math.ceil((hi[k] - v) / step) + 1), row = nx * ny, at = (i, j, k) => i + nx * j + row * k;
    const field = new Float32Array(row * nz), cell = new Int32Array(row * nz).fill(-1), spots = [], index = [], corner = [0, 1, nx, nx + 1, row, row + 1, row + nx, row + nx + 1];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = shape(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const here = at(i, j, k); let hits = 0, inside = 0, sx = 0, sy = 0, sz = 0;
      for (const c of corner) if (field[here + c] < 0) inside++;
      if (!inside || inside === 8) continue;
      for (let a = 0; a < 8; a++) for (let bit = 1; bit < 8; bit *= 2) {
        if (a & bit) continue;
        const va = field[here + corner[a]], vb = field[here + corner[a | bit]]; if ((va < 0) === (vb < 0)) continue;
        const u = va / (va - vb); hits++; sx += (a & 1) + (bit === 1 ? u : 0); sy += ((a >> 1) & 1) + (bit === 2 ? u : 0); sz += (a >> 2) + (bit === 4 ? u : 0);
      }
      cell[here] = spots.length; spots.push([lo[0] + (i + sx / hits) * step, lo[1] + (j + sy / hits) * step, lo[2] + (k + sz / hits) * step]);
    }
    const jump = [1, nx, row];
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const here = at(i, j, k), solid = field[here] < 0;
      for (let axis = 0; axis < 3; axis++) {
        if (solid === field[here + jump[axis]] < 0) continue;
        const u = jump[(axis + 1) % 3], v = jump[(axis + 2) % 3], [a, b, c, d] = [cell[here], cell[here - u], cell[here - u - v], cell[here - v]];
        if (solid) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
      }
    }
    const e = step * 0.4, normal = spots.map(([x, y, z]) => { const n = [shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)], len = Math.hypot(...n) || 1; return n.map((q) => q / len); });
    const geometry = new T.BufferGeometry(), put = (name, list, size) => geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(list), size));
    put('position', spots.flat(), 3); put('normal', normal.flat(), 3); put('color', spots.flatMap((p, k) => paint(...p, normal[k])), 3); put('glow', spots.map(() => 0), 1);
    geometry.setIndex(index); return geometry;
  }

  const mesh = (geometry, material, shadow = true) => { const m = new T.Mesh(geometry, material); m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false; return m; };
  const UP = T && V(0, 1, 0), way = T && V();
  // An arm or a leg: one tube, pulled from a to b.
  function limb(r, tint, material) {
    const m = mesh(new Clay().tube([[0, 0, 0], [0, 1, 0]], r, tint, { steps: 4 }).build(), material);
    m.span = (a, b) => { way.copy(b).sub(a); const len = way.length() || 1e-3; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, way.divideScalar(len)); m.scale.set(1, len, 1); };
    return m;
  }

  // ---------------------------------------------------------------- a square of cloth that hangs from its upper edge
  function cloth(wide, long, nx, ny, material) {
    const count = nx * ny, now = Array.from({ length: count }, () => V()), old = now.map(() => V()), dx = wide / (nx - 1), dy = long / (ny - 1), links = [], index = [], push = V();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * nx + i, flare = 1 + 0.5 * j / ny;
      if (i + 1 < nx) links.push([a, a + 1, dx * flare]);
      if (j + 1 < ny) links.push([a, a + nx, dy]);
      if (j + 2 < ny) links.push([a, a + 2 * nx, dy * 1.96]);
      if (i + 1 < nx && j + 1 < ny) index.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
    }
    const geometry = new T.BufferGeometry(), shape = new Float32Array(count * 3);
    geometry.setAttribute('position', new T.BufferAttribute(shape, 3)); geometry.setAttribute('normal', new T.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(count * 3), 3)); geometry.setAttribute('glow', new T.BufferAttribute(new Float32Array(count), 1)); geometry.setIndex(index);
    const m = mesh(geometry, material); let fresh = true;
    // left and right are the pinned corners. keep(p) may push a point out of the body. All of it in world space.
    m.step = (dt, left, right, wind, keep) => {
      if (dt > 0.2) { dt = 0.05; fresh = true; } const parts = clamp(Math.ceil(dt * 90), 1, 5), h = dt / parts; // after a break it starts over
      if (fresh || now[0].distanceTo(left) > 1.5) { now.forEach((p, k) => { p.copy(left).lerp(right, (k % nx) / (nx - 1)); p.y -= Math.floor(k / nx) * dy; old[k].copy(p); }); fresh = false; }
      for (let part = 0; part < parts; part++) {
        for (let k = nx; k < count; k++) { const p = now[k], q = old[k]; push.copy(p).sub(q).multiplyScalar(Math.exp(-2.2 * h)); q.copy(p); p.add(push); p.x += wind.x * h * h; p.y += (wind.y - 6) * h * h; p.z += wind.z * h * h; }
        for (let k = 0; k < nx; k++) { now[k].copy(left).lerp(right, k / (nx - 1)); now[k].y -= 0.03 * Math.sin(k / (nx - 1) * Math.PI); old[k].copy(now[k]); }
        for (let pass = 0; pass < 4; pass++) {
          for (const [a, b, rest] of links) { const p = now[a], q = now[b]; push.copy(q).sub(p); const len = push.length() || 1e-4, fixed = a < nx, off = (len - rest) / len * (fixed ? 1 : 0.5); if (b < nx) continue; if (!fixed) p.addScaledVector(push, off); q.addScaledVector(push, -off); }
          for (let k = nx; k < count; k++) keep(now[k]);
        }
      }
      now.forEach((p, k) => shape.set([p.x, p.y, p.z], k * 3)); geometry.attributes.position.needsUpdate = true; geometry.computeVertexNormals();
    };
    m.paint = (tint) => { const c = geometry.attributes.color; for (let k = 0; k < count; k++) c.setXYZ(k, ...tint(k % nx / (nx - 1), Math.floor(k / nx) / (ny - 1))); c.needsUpdate = true; return m; };
    m.fresh = () => { fresh = true; };
    return m;
  }

  // ---------------------------------------------------------------- our robot. It looks along +z and is 1.4 tall
  let parts = null;
  function robot({ cape = true } = {}) {
    const L = (hex) => Glow.light(hex);
    parts ||= (() => {
      const blue = L('#46a6ee'), pale = L('#dff3ff'), dark = L('#0d1722'), red = L('#e8362f'), gold = L('#ffd34d'), eye = [0.35, 0.85, 1.25];
      const bolt = [[0.02, 0.075], [-0.045, -0.008], [-0.008, -0.008], [-0.02, -0.075], [0.045, 0.012], [0.008, 0.012]];
      const eyes = (draw) => { const s = new Clay(); for (const k of [-1, 1]) draw(s, k * 0.125); return s.build(); };
      return {
        head: new Clay().pad(0, 0, 0, 0.72, 0.56, 0.54, 0.15, blue).pad(0, -0.005, 0.245, 0.58, 0.40, 0.09, 0.09, pale).pad(0, -0.005, 0.268, 0.51, 0.335, 0.07, 0.075, dark)
          .at(0.36, 0, 0, 0, 0, -Math.PI / 2).pot([[0.13, 0], [0.13, 0.03], [0.09, 0.07], [0, 0.08]], [pale, pale, red]).at(-0.36, 0, 0, 0, 0, Math.PI / 2).pot([[0.13, 0], [0.13, 0.03], [0.09, 0.07], [0, 0.08]], [pale, pale, red])
          .at().tube([[0, 0.26, 0], [0, 0.44, 0]], 0.02, pale).ball(0, 0.48, 0, 0.055, 0.055, 0.055, red, { glow: 0.5 }).build(),
        torso: new Clay().pad(0, 0, 0, 0.42, 0.38, 0.32, 0.13, blue).at(0, 0.01, 0.155, Math.PI / 2).pot([[0.115, -0.02], [0.115, 0.018], [0.10, 0.026], [0, 0.026]], [pale, pale, red]).at(0, 0.01, 0.187).plate(bolt, 0.012, gold, { glow: 0.25 }).build(),
        hand: new Clay().ball(0, 0, 0, 0.095, 0.095, 0.095, pale).build(), foot: new Clay().pad(0, 0.065, 0.045, 0.17, 0.13, 0.27, 0.06, pale).build(),
        eyes: {
          open: eyes((s, x) => s.pad(x, 0, 0, 0.085, 0.19, 0.03, 0.03, eye, { glow: 1.5 })), shut: eyes((s, x) => s.pad(x, -0.02, 0, 0.12, 0.028, 0.03, 0.012, eye, { glow: 1.5 })),
          glad: eyes((s, x) => s.tube([[x - 0.055, -0.03, 0], [x, 0.045, 0], [x + 0.055, -0.03, 0]], 0.019, eye, { glow: 1.5 })), hurt: eyes((s, x) => { for (const k of [-1, 1]) s.tube([[x - 0.05, -0.05 * k, 0], [x + 0.05, 0.05 * k, 0]], 0.019, [1.25, 0.4, 0.45], { glow: 1.6 }); }),
          angry: eyes((s, x) => { const k = Math.sign(x) * 0.026; s.tube([[x - 0.05, -k, 0], [x + 0.05, k, 0]], 0.034, eye, { glow: 1.5 }); }),
        },
        shell: Glow.clay({ rough: 0.32, grain: 0.05, rim: [0.10, 0.16, 0.24] }), joint: L('#3d5a74'), silk: Glow.clay({ rough: 0.75, grain: 0.10, rim: [0.25, 0.04, 0.03], side: T.DoubleSide }), red, deep: L('#a81a1c'),
      };
    })();
    const root = new T.Group(), body = new T.Group(), head = new T.Group(), face = mesh(parts.eyes.open, parts.shell, false), torso = mesh(parts.torso, parts.shell), skull = mesh(parts.head, parts.shell);
    head.add(skull, face); face.position.set(0, -0.005, 0.318); body.add(torso, head); root.add(body);
    const arms = [0, 1].map(() => limb(0.052, parts.joint, parts.shell)), legs = [0, 1].map(() => limb(0.062, parts.joint, parts.shell)), hands = [0, 1].map(() => mesh(parts.hand, parts.shell)), feet = [0, 1].map(() => mesh(parts.foot, parts.shell));
    root.add(...arms, ...legs, ...hands, ...feet);
    const back = cape ? cloth(0.42, 0.72, 7, 9, parts.silk).paint((u, v) => mixed(parts.red, parts.deep, v * 0.8 + Math.abs(u - 0.5) * 0.4)) : null, spot = V(), left = V(), right = V(), local = V();
    // pose: hands and feet are places in front of the robot, [x, y, z], first its left side (+x). lean and turn move the
    // body over the feet. eyes: open, shut, glad, hurt or angry.
    function pose({ hands: h = [[0.33, 0.42, 0.08], [-0.33, 0.42, 0.08]], feet: f = [[0.13, 0, 0], [-0.13, 0, 0]], hop = 0, squat = 0, lean = 0, tilt = 0, turn = 0, look = [0, 0, 0], eyes = 'open' } = {}) {
      body.position.set(0, 0.34 + hop - squat, 0); body.rotation.set(lean, turn, tilt, 'YXZ'); torso.position.set(0, 0.19, 0); head.position.set(0, 0.66, 0.01); head.rotation.set(look[0], look[1], look[2], 'YXZ'); face.geometry = parts.eyes[eyes]; body.updateMatrix();
      for (const k of [0, 1]) {
        const side = k ? -1 : 1;
        feet[k].position.set(f[k][0], f[k][1], f[k][2]); feet[k].rotation.set(f[k][3] || 0, f[k][4] ?? side * 0.15, 0, 'YXZ'); legs[k].span(spot.set(side * 0.12, 0.06, 0).applyMatrix4(body.matrix), local.set(f[k][0], f[k][1] + 0.1, f[k][2]));
        hands[k].position.set(...h[k]); arms[k].span(spot.set(side * 0.2, 0.28, 0).applyMatrix4(body.matrix), hands[k].position);
      }
    }
    const inside = new T.Matrix4();
    // Moves the cape. It lives in the world and not in the robot, so add robot.cape to the scene.
    function swing(dt, wind, floor = 0.02) {
      if (!back) return;
      root.updateMatrixWorld(); left.set(0.19, 0.40, -0.15).applyMatrix4(body.matrixWorld); right.set(-0.19, 0.40, -0.15).applyMatrix4(body.matrixWorld); inside.copy(body.matrixWorld).invert();
      if (dt > 0) back.step(dt, left, right, wind, (p) => { local.copy(p).applyMatrix4(inside); if (local.z > -0.19 && local.y > -0.35 && Math.abs(local.x) < 0.4) { local.z = -0.19; p.copy(local).applyMatrix4(body.matrixWorld); } p.y = Math.max(p.y, floor); });
    }
    
    return { root, body, head, hands, feet, cape: back, pose, swing };
  }

  // ---------------------------------------------------------------- bits that fly: sparks, straw, paint, petals
  function bits(most = 260) {
    const list = [];
    return {
      list,
      add(n, at, make) { for (let k = 0; k < n; k++) list.push({ t: 0, long: 1, size: 0.04, fall: 9, drag: 0, kind: 'square', solid: 1, turn: Math.random() * 6, spin: 4, floor: 0.02, tint: [1, 1, 1], at: [...at], v: [0, 0, 0], ...make(k) }); if (list.length > most) list.splice(0, list.length - most); },
      step(dt) {
        for (const e of list) { e.t += dt; if (e.at[1] <= e.floor && e.v[1] <= 0) { e.at[1] = e.floor; continue; } e.v[1] -= e.fall * dt; const k = Math.exp(-e.drag * dt); for (let q = 0; q < 3; q++) { e.v[q] *= k; e.at[q] += e.v[q] * dt; } }
        for (let k = list.length - 1; k >= 0; k--) if (list[k].t > list[k].long) list.splice(k, 1);
      },
      draw(dots) { for (const e of list) { const age = e.t / e.long; dots.put(e.at[0], e.at[1], e.at[2], e.size * (e.grow ? 1 + e.grow * age : 1), e.tint, Math.min(1, (1 - age) * 3) * (e.alpha ?? 1), Glow.DOT[e.kind], { solid: e.solid, turn: e.turn + e.t * e.spin, tall: e.tall || 1 }); } },
    };
  }

  // ---------------------------------------------------------------- the controls of a panel. A box is [x, y, width, height]
  const inside = ([x, y, w, h], m) => m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  const slab = (ctx, [x, y, w, h], fill, r = 9) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.min(r, h / 2)); ctx.fill(); };
  // Writes text that shrinks until it fits its room. Returns its width.
  function say(ctx, text, x, y, { size = 18, color = C.ink, align = 'left', room = 1e9, weight = 600 } = {}) {
    ctx.font = U.font(size, weight); let wide = ctx.measureText(text).width;
    if (wide > room) { ctx.font = U.font(size * room / wide, weight); wide = room; }
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); return wide;
  }
  function button(ctx, box, label, { on = false, hover = false, size = 18, tint = C.yellow } = {}) {
    slab(ctx, box, on ? tint : hover ? C.grid : C.bg2); say(ctx, label, box[0] + box[2] / 2, box[1] + box[3] / 2 + size * 0.36, { size, align: 'center', color: on ? C.bg : C.ink, room: box[2] - 16 });
  }
  function knob(ctx, x, y, u, color = C.good) { slab(ctx, [x, y, 40, 22], U.mix(C.line, color, u), 11); U.circle(ctx, x + 11 + u * 18, y + 11, 8, C.ink); }
  function slider(ctx, [x, y, w, h], u, { color = C.yellow, hover = false } = {}) {
    const mid = y + h / 2; slab(ctx, [x, mid - 4, w, 8], C.grid, 4); slab(ctx, [x, mid - 4, Math.max(8, w * u), 8], color, 4); U.circle(ctx, x + w * u, mid, hover ? 13 : 12, C.ink);
  }
  function lost(ctx, height) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, U.W, height); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', U.W / 2, height / 2, C.bad, 12, 'center'); }

  window.Demo.Works = { TAU, ease, toward, wrap, mixed, V, Clay, orb, egg, stick, melt, skin, mesh, limb, cloth, robot, bits, inside, slab, say, button, knob, slider, lost };
})();
