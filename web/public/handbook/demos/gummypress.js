// needs: glow
// Vertex Block Descent: a gummy bear in a hydraulic press. The bear is a lattice of tetrahedra, and every point of it moves
// in turn to where the energy is lowest while its neighbors stand still. A skin with the look of candy hangs on the lattice.
(() => {
  const { U, GL, Glow, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, DOT, pill } = Glow;
  const W = U.W, VIEW = 404, H = 604;
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the bear, as a distance field, a lattice of tetrahedra and a skin
  const blend = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
  const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c), g = Math.hypot(a / rx, b / ry, c / rz); return g < 1e-9 ? -Math.min(rx, ry, rz) : k * (k - 1) / g; };
  function bear(px, y, z) {
    const x = Math.abs(px); let d = egg(x, y, z, 0, 0.36, -0.01, 0.325, 0.36, 0.30); d = blend(d, egg(x, y, z, 0, 0.32, 0.12, 0.25, 0.23, 0.23), 0.05); d = blend(d, egg(x, y, z, 0, 0.77, 0.01, 0.30, 0.245, 0.27), 0.06);
    d = blend(d, egg(x, y, z, 0.225, 0.965, -0.02, 0.10, 0.10, 0.09), 0.03); d = blend(d, egg(x, y, z, 0, 0.715, 0.245, 0.12, 0.085, 0.09), 0.03); d = blend(d, egg(x, y, z, 0.29, 0.46, 0.17, 0.105, 0.115, 0.17), 0.035); d = blend(d, egg(x, y, z, 0.225, 0.125, 0.19, 0.145, 0.145, 0.23), 0.04);
    d = blend(d, egg(x, y, z, 0.13, 0.12, -0.17, 0.20, 0.15, 0.18), 0.05); return -blend(-d, y - 0.012, 0.02);
  }
  const STEP = 0.084, SKIN = 0.034;
  const CORNER = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], SIX = [[0, 1, 3, 7], [0, 3, 2, 7], [0, 2, 6, 7], [0, 6, 4, 7], [0, 4, 5, 7], [0, 5, 1, 7]];
  let mold = null;
  function shape() {
    if (mold) return mold;
    const ids = new Map(), rest = [], tets = [], cells = new Map(), node = (i, j, k) => { const key = `${i},${j},${k}`; if (!ids.has(key)) { ids.set(key, rest.length / 3); rest.push(i * STEP, j * STEP, k * STEP); } return ids.get(key); };
    for (let j = 0; j < 20; j++) for (let i = -8; i < 8; i++) for (let k = -8; k < 8; k++) { if (bear((i + 0.5) * STEP, (j + 0.5) * STEP, (k + 0.5) * STEP) > STEP * 0.32) continue; const c = CORNER.map(([a, b, q]) => node(i + a, j + b, k + q)); cells.set(`${i},${j},${k}`, tets.length / 4); for (const t of SIX) tets.push(...t.map((v) => c[v])); }
    const n = rest.length / 3, m = tets.length / 4, X = Float32Array.from(rest), volume = new Float32Array(m), weights = new Float32Array(m * 16), mass = new Float32Array(n);
    for (let t = 0; t < m; t++) {
      const p = [0, 1, 2, 3].map((q) => { const v = tets[t * 4 + q] * 3; return [X[v], X[v + 1], X[v + 2]]; }), e = [1, 2, 3].map((q) => p[q].map((v, a) => v - p[0][a])), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      let det = dot(e[0], cross(e[1], e[2])); if (det < 0) { [tets[t * 4 + 2], tets[t * 4 + 3]] = [tets[t * 4 + 3], tets[t * 4 + 2]]; [e[1], e[2]] = [e[2], e[1]]; det = -det; }
      const g = [cross(e[1], e[2]), cross(e[2], e[0]), cross(e[0], e[1])].map((v) => v.map((q) => q / det)); g.unshift([0, 1, 2].map((a) => -g[0][a] - g[1][a] - g[2][a])); volume[t] = det / 6; for (let a = 0; a < 4; a++) { mass[tets[t * 4 + a]] += det / 24; for (let b = 0; b < 4; b++) weights[t * 16 + a * 4 + b] = dot(g[a], g[b]); }
    }
    // which tetrahedra hold a vertex, and a color for every vertex that none of its neighbors has
    const holders = Array.from({ length: n }, () => []), near = Array.from({ length: n }, () => new Set()); for (let t = 0; t < m; t++) for (let a = 0; a < 4; a++) { holders[tets[t * 4 + a]].push(t * 4 + a); for (let b = 0; b < 4; b++) if (b !== a) near[tets[t * 4 + a]].add(tets[t * 4 + b]); }
    const color = new Int8Array(n).fill(-1); let colors = 0; for (let v = 0; v < n; v++) { const taken = new Set([...near[v]].map((q) => color[q])); let c = 0; while (taken.has(c)) c++; color[v] = c; colors = Math.max(colors, c + 1); }
    const order = Array.from({ length: n }, (_, v) => v).sort((a, b) => color[a] - color[b]), from = new Int32Array(n + 1), list = []; order.forEach((v, i) => { from[i] = list.length; list.push(...holders[v]); }); from[n] = list.length; const groups = []; order.forEach((v, i) => { if (color[v] === groups.length) groups.push(i); }); groups.push(n); const links = new Int32Array(n + 1), link = []; near.forEach((q, v) => { links[v] = link.length; link.push(...q); }); links[n] = link.length; let crown = 0, seat = 0; for (let v = 0; v < n; v++) { const q = Math.hypot(X[v * 3], X[v * 3 + 2]); if (X[v * 3 + 1] - q > X[crown * 3 + 1] - Math.hypot(X[crown * 3], X[crown * 3 + 2])) crown = v; if (X[v * 3 + 1] + q < X[seat * 3 + 1] + Math.hypot(X[seat * 3], X[seat * 3 + 2])) seat = v; }
    return (mold = { n, m, X, tets: Int32Array.from(tets), volume, weights, mass, order: Int32Array.from(order), from, list: Int32Array.from(list), groups, colors, color, links, link, crown, seat, cells });
  }
  // The skin, which only the picture needs: one point in every small cell that the surface passes through, pulled onto the surface.
  function* cover() {
    const { X, tets, cells, volume } = shape();
    const at = new Map(), skin = [], faces = [], NX = 18, NY = 40, NZ = 15, S = SKIN, field = (i, j, k) => bear(i * S, j * S, k * S), cache = new Float32Array(50 * 50 * 50).fill(NaN), f = (i, j, k) => { const key = ((i + 24) * 50 + j + 4) * 50 + k + 24, was = cache[key]; return was === was ? was : (cache[key] = field(i, j, k)); };
    for (let j = -2; j < NY; j++, yield) for (let i = -NX; i < NX; i++) for (let k = -NZ; k < NZ; k++) { let sx = 0, sy = 0, sz = 0, c = 0; for (let a = 0; a < 8; a++) for (let q = 0; q < 3; q++) { const o = CORNER[a]; if (o[q]) continue; const w = [...o]; w[q] = 1; const p = f(i + o[0], j + o[1], k + o[2]), r = f(i + w[0], j + w[1], k + w[2]); if (p < 0 === r < 0) continue; const u = p / (p - r); sx += i + o[0] + (q === 0 ? u : 0); sy += j + o[1] + (q === 1 ? u : 0); sz += k + o[2] + (q === 2 ? u : 0); c++; } if (!c) continue; let x = sx / c * S, y = sy / c * S, z = sz / c * S; for (let s = 0; s < 3; s++) { const e = 0.002, d = bear(x, y, z), gx = (bear(x + e, y, z) - d) / e, gy = (bear(x, y + e, z) - d) / e, gz = (bear(x, y, z + e) - d) / e, l = gx * gx + gy * gy + gz * gz || 1; x -= gx * d / l; y -= gy * d / l; z -= gz * d / l; } at.set(`${i},${j},${k}`, skin.length / 3); skin.push(x, y, z); }
    for (let j = -1; j < NY; j++, yield) for (let i = -NX + 1; i < NX; i++) for (let k = -NZ + 1; k < NZ; k++) for (let q = 0; q < 3; q++) { const p = f(i, j, k), r = f(i + (q === 0), j + (q === 1), k + (q === 2)); if (p < 0 === r < 0) continue; const [u, v] = q === 0 ? [[0, 1, 0], [0, 0, 1]] : q === 1 ? [[0, 0, 1], [1, 0, 0]] : [[1, 0, 0], [0, 1, 0]], c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => at.get(`${i - a * u[0] - b * v[0]},${j - a * u[1] - b * v[1]},${k - a * u[2] - b * v[2]}`)); if (c.some((s) => s == null)) continue; if (p < 0) faces.push(c[0], c[1], c[2], c[0], c[2], c[3]); else faces.push(c[0], c[2], c[1], c[0], c[3], c[2]); }
    // every skin point hangs on the tetrahedron it lies in, or on the nearest one
    const count = skin.length / 3, hold = new Int32Array(count * 4), share = new Float32Array(count * 4);
    for (let s = 0; s < count; s++) {
      if (s % 100 === 0) yield;
      const p = [skin[s * 3], skin[s * 3 + 1], skin[s * 3 + 2]], ci = Math.floor(p[0] / STEP), cj = Math.floor(p[1] / STEP), ck = Math.floor(p[2] / STEP); let best = -Infinity;
      for (let r = 0; r < 3 && best < -0.02; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) { if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== r) continue; const t0 = cells.get(`${ci + a},${cj + b},${ck + c}`); if (t0 == null) continue; for (let t = t0; t < t0 + 6; t++) { const q = [0, 1, 2, 3].map((e) => { const v = tets[t * 4 + e] * 3; return [X[v] - p[0], X[v + 1] - p[1], X[v + 2] - p[2]]; }), det = (u, v, w) => u[0] * (v[1] * w[2] - v[2] * w[1]) - u[1] * (v[0] * w[2] - v[2] * w[0]) + u[2] * (v[0] * w[1] - v[1] * w[0]), all = volume[t] * 6, bary = [det(q[1], q[2], q[3]) / all, -det(q[0], q[2], q[3]) / all, det(q[0], q[1], q[3]) / all, -det(q[0], q[1], q[2]) / all], low = Math.min(...bary); if (low > best) { best = low; for (let e = 0; e < 4; e++) { hold[s * 4 + e] = tets[t * 4 + e]; share[s * 4 + e] = bary[e]; } } } }
    }
    Object.assign(mold, { skin: Float32Array.from(skin), faces, hold, share, count });
  }

  // ---------------------------------------------------------------- one frame of Vertex Block Descent
  const STEP_T = 1 / 120, FALL = -9.8, WALL = 9000, GRIP = 0.7;
  function newBear(lift = 0.01) { const s = shape(), x = Float64Array.from(s.X); for (let v = 0; v < s.n; v++) x[v * 3 + 1] += lift; return { x, v: new Float64Array(s.n * 3), old: new Float64Array(s.n * 3), y: new Float64Array(s.n * 3), start: Float64Array.from(x), next: new Float64Array(s.n * 3), push: 0, energy: [], hold: null }; }
  function energyOf(b, set) {
    const s = shape(), { x, y } = b, inv = 1 / (STEP_T * STEP_T), { mu, la } = set, al = 1 + mu / la; let e = 0;
    for (let v = 0; v < s.n; v++) { const o = v * 3; e += 0.5 * s.mass[v] * inv * ((x[o] - y[o]) ** 2 + (x[o + 1] - y[o + 1]) ** 2 + (x[o + 2] - y[o + 2]) ** 2); const k = WALL * s.mass[v] * 40; if (x[o + 1] < 0) e += 0.5 * k * x[o + 1] ** 2; if (x[o + 1] > set.plate) e += 0.5 * k * (x[o + 1] - set.plate) ** 2; }
    for (let t = 0; t < s.m; t++) { const T4 = t * 4, a = s.tets[T4] * 3, q = s.tets[T4 + 1] * 3, c = s.tets[T4 + 2] * 3, d = s.tets[T4 + 3] * 3, ux = x[q] - x[a], uy = x[q + 1] - x[a + 1], uz = x[q + 2] - x[a + 2], vx = x[c] - x[a], vy = x[c + 1] - x[a + 1], vz = x[c + 2] - x[a + 2], wx = x[d] - x[a], wy = x[d + 1] - x[a + 1], wz = x[d + 2] - x[a + 2], J = (ux * (vy * wz - vz * wy) - uy * (vx * wz - vz * wx) + uz * (vx * wy - vy * wx)) / (6 * s.volume[t]); let I = 0; const W4 = t * 16, P = [a, q, c, d]; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) I += s.weights[W4 + i * 4 + j] * (x[P[i]] * x[P[j]] + x[P[i] + 1] * x[P[j] + 1] + x[P[i] + 2] * x[P[j] + 2]); e += s.volume[t] * (0.5 * mu * (I - 3) + 0.5 * la * (J - al) ** 2); }
    return e;
  }
  // The other three corners of a tetrahedron, in the order in which their cross product points toward the corner.
  const FACE = [[1, 3, 2], [0, 2, 3], [0, 3, 1], [0, 1, 2]];
  function begin(b, set) {
    const s = shape(), { x, v, old, y, start } = b, h = STEP_T; b.energy.length = 0; b.push = 0;
    for (let i = 0; i < s.n * 3; i++) { const g = i % 3 === 1 ? FALL : 0, real = g ? clamp((v[i] - old[i]) / h / FALL, 0, 1) : 0; start[i] = x[i]; y[i] = x[i] + h * v[i] + h * h * g; x[i] = start[i] + h * v[i] + h * h * real * g; }
    if (set.watch) b.energy.push(energyOf(b, set));
  }
  // Moves the points from place i0 to place i1 of the order, which goes color by color.
  function sweep(b, set, i0, i1, last) {
    const s = shape(), { x, y, start, next } = b, h = STEP_T, inv = 1 / (h * h), { mu, la } = set, al = 1 + mu / la, damp = 0.00006 / h, tets = s.tets, W = s.weights;
    for (let i = i0; i < i1; i++) {
      const vert = s.order[i], o = vert * 3, X = x[o], Y = x[o + 1], Z = x[o + 2], m = s.mass[vert] * inv; let fx = -m * (X - y[o]), fy = -m * (Y - y[o + 1]), fz = -m * (Z - y[o + 2]), a = m, d = m, f = m, bb = 0, c = 0, e = 0;
      for (let q = s.from[i]; q < s.from[i + 1]; q++) {
        const T4 = s.list[q], t = T4 >> 2, me = T4 & 3, base = t * 4, F = FACE[me], p = tets[base + F[0]] * 3, r = tets[base + F[1]] * 3, w = tets[base + F[2]] * 3, V = s.volume[t], wk = t * 16 + me * 4;
        const ux = x[r] - x[p], uy = x[r + 1] - x[p + 1], uz = x[r + 2] - x[p + 2], vx = x[w] - x[p], vy = x[w + 1] - x[p + 1], vz = x[w + 2] - x[p + 2], k6 = 1 / (6 * V), cx = (uy * vz - uz * vy) * k6, cy = (uz * vx - ux * vz) * k6, cz = (ux * vy - uy * vx) * k6, J = (X - x[p]) * cx + (Y - x[p + 1]) * cy + (Z - x[p + 2]) * cz;
        const w0 = W[wk + me], w1 = W[wk + F[0]], w2 = W[wk + F[1]], w3 = W[wk + F[2]], press = V * la * (J - al), shear = V * mu;
        fx -= shear * (X * w0 + x[p] * w1 + x[r] * w2 + x[w] * w3) + press * cx; fy -= shear * (Y * w0 + x[p + 1] * w1 + x[r + 1] * w2 + x[w + 1] * w3) + press * cy; fz -= shear * (Z * w0 + x[p + 2] * w1 + x[r + 2] * w2 + x[w + 2] * w3) + press * cz;
        const s0 = shear * w0, l0 = V * la; a += s0 + l0 * cx * cx; d += s0 + l0 * cy * cy; f += s0 + l0 * cz * cz; bb += l0 * cx * cy; c += l0 * cx * cz; e += l0 * cy * cz;
      }
      // damping, against the movement since the start of the step
      const mx = X - start[o], my = Y - start[o + 1], mz = Z - start[o + 2], ea = a - m, ed = d - m, ef = f - m; fx -= damp * (ea * mx + bb * my + c * mz); fy -= damp * (bb * mx + ed * my + e * mz); fz -= damp * (c * mx + e * my + ef * mz); a += damp * ea; d += damp * ed; f += damp * ef; bb *= 1 + damp; c *= 1 + damp; e *= 1 + damp;
      // the two plates push back like springs, and rub against whatever slides on them
      const wall = WALL * s.mass[vert] * 40; let press = 0; if (Y < 0) { press = -Y * wall; fy += press; d += wall; } if (Y > set.plate) { const q = (Y - set.plate) * wall; fy -= q; d += wall; press += q; if (last) b.push += q; }
      if (press) { const slip = Math.hypot(mx, mz), k = GRIP * press / Math.max(slip, 0.0012); fx -= k * mx; fz -= k * mz; a += k; f += k; }
      if (b.hold && b.hold.weight[vert]) { const k = b.hold.weight[vert] * 60 * s.mass[vert] * inv * 0.05; fx += k * (b.hold.to[0] + b.hold.off[o] - X); fy += k * (b.hold.to[1] + b.hold.off[o + 1] - Y); fz += k * (b.hold.to[2] + b.hold.off[o + 2] - Z); a += k; d += k; f += k; }
      // three unknowns, one 3 by 3 system
      const A = d * f - e * e, B = c * e - bb * f, D = bb * e - c * d, det = a * A + bb * B + c * D; let nx = X, ny = Y, nz = Z; if (Math.abs(det) > 1e-12) { const E = a * f - c * c, G = bb * c - a * e, K = a * d - bb * bb; nx += (A * fx + B * fy + D * fz) / det; ny += (B * fx + E * fy + G * fz) / det; nz += (D * fx + G * fy + K * fz) / det; }
      if (set.together) { next[o] = nx; next[o + 1] = ny; next[o + 2] = nz; } else { x[o] = nx; x[o + 1] = ny; x[o + 2] = nz; }
    }
    if (set.together) for (let k = 0; k < x.length; k++) x[k] = clamp(next[k], -9, 9);
  }
  function finish(b) { const { x, v, old, start } = b; for (let k = 0; k < x.length; k++) { old[k] = v[k]; v[k] = clamp((x[k] - start[k]) / STEP_T, -30, 30); } }
  function frame(b, set) { begin(b, set); for (let pass = 0; pass < set.passes; pass++) { sweep(b, set, 0, shape().n, pass === set.passes - 1); if (set.watch) b.energy.push(energyOf(b, set)); } finish(b); }

  // ---------------------------------------------------------------- the skin of the simulated bear
  function dress(b, place, normal, plate) {
    const s = shape(), { x } = b, f = s.faces; normal.fill(0);
    for (let i = 0; i < s.count; i++) { const h = i * 4, o = i * 3; for (let a = 0; a < 3; a++) { let q = 0; for (let e = 0; e < 4; e++) q += s.share[h + e] * x[s.hold[h + e] * 3 + a]; place[o + a] = q; } place[o + 1] = clamp(place[o + 1], 0, plate); }
    for (let i = 0; i < f.length; i += 3) { const a = f[i] * 3, q = f[i + 1] * 3, c = f[i + 2] * 3, ux = place[q] - place[a], uy = place[q + 1] - place[a + 1], uz = place[q + 2] - place[a + 2], vx = place[c] - place[a], vy = place[c + 1] - place[a + 1], vz = place[c + 2] - place[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const p of [a, q, c]) { normal[p] += nx; normal[p + 1] += ny; normal[p + 2] += nz; } }
  }

  // ---------------------------------------------------------------- candy: light that crosses it loses color with every bit of depth
  const STUDIO = `
    float pane(vec2 q, vec2 at, vec2 size) { vec2 d = abs(q - at) - size; return smoothstep(0.10, -0.06, max(d.x, d.y)); }
    vec3 studio(vec3 d) {
      vec3 c = mix(vec3(0.03, 0.05, 0.09), vec3(0.10, 0.07, 0.16), d.y * 0.5 + 0.5);
      if (d.z > 0.0) { vec2 q = d.xy / (d.z + 0.35); c += vec3(7.0, 6.6, 6.0) * pane(q, vec2(-0.95, 1.0), vec2(0.42, 0.34)) + vec3(1.6, 2.6, 3.6) * pane(q, vec2(1.35, 0.35), vec2(0.10, 0.75)); }
      c += vec3(1.5, 1.35, 1.2) * pow(max(-d.z, 0.0), 2.0) * smoothstep(0.75, 0.0, abs(d.y - 0.1)); return c + vec3(3.4, 3.0, 2.5) * smoothstep(-0.05, -0.8, d.y);
    }`;
  const CANDY_VERT = 'attribute vec3 rest; varying vec3 vN, vP, vRest; void main() { vRest = rest; vec4 p = modelMatrix * vec4(position, 1.0); vP = p.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * p; }';
  const CANDY_FRAG = `${STUDIO} uniform sampler2D uDeep; uniform vec2 uSize; uniform vec3 uEat, uBody; uniform float uPlate, uGhost, uFear, uScale, uDim; varying vec3 vN, vP, vRest;
    float bar(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
    float ink(vec2 p, float r) { return smoothstep(0.006, -0.006, r); }
    void main() {
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.0) N = normalize(N - V * dot(N, V) * 1.02);
      float deep = max(texture2D(uDeep, gl_FragCoord.xy / uSize).r, 0.0) / uScale, face = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0), high = vP.y / uScale;
      vec3 through = studio(normalize(refract(-V, N, 0.72) + vec3(0.0, -0.12, 0.0))) * exp(-uEat * (deep * 1.15 + 0.03));
      float roof = smoothstep(0.0, 0.42, uPlate - vP.y), sun = clamp(dot(N, normalize(vec3(-0.5, 0.75, 0.6))) * 0.6 + 0.4, 0.0, 1.0);
      vec3 inside = uBody * (0.10 + 0.55 * sun * mix(0.35, 1.0, roof) + 1.15 * exp(-high * 3.2)) * (1.0 - exp(-deep * 4.0));
      vec3 c = through * 0.8 + inside; vec3 R = reflect(-V, N); c += studio(R) * (0.045 + 0.75 * face) * (R.y > 0.0 ? mix(0.25, 1.0, roof) : 0.6);
      if (vRest.z > 0.12) {
        vec2 p = vec2(abs(vRest.x), vRest.y); float shut = smoothstep(0.35, 0.6, uFear), eye = mix(length((p - vec2(0.118, 0.838)) * vec2(1.0, 0.86)) - 0.034, min(bar(p, vec2(0.088, 0.838), vec2(0.150, 0.868)), bar(p, vec2(0.088, 0.838), vec2(0.150, 0.808))) - 0.011, step(0.5, shut));
        float nose = length((p - vec2(0.0, 0.762)) * vec2(0.8, 1.2)) - 0.026, smile = max(abs(length(p - vec2(0.0, 0.718)) - 0.036) - 0.008, p.y - 0.708), cry = length((p - vec2(0.0, 0.692)) * vec2(1.0, mix(1.5, 0.8, shut))) - 0.034, mouth = uFear > 0.3 ? cry : smile;
        float dark = max(ink(p, eye), max(ink(p, nose), ink(p, mouth))); c = mix(c, uBody * 0.035 + studio(R) * 0.05, dark * 0.93); if (shut < 0.5) c += 2.2 * smoothstep(0.013, 0.006, length(vec2(vRest.x + 0.012, vRest.y) - vec2(vRest.x > 0.0 ? 0.118 : -0.118, 0.852)));
      }
      float a = mix(1.0, 0.0, uGhost); gl_FragColor = vec4(c * uDim * mix(1.0, 0.06, uGhost) + uBody * uGhost * (face * 1.5 + 0.03), a);
    }`;
  const FLAVORS = [
    { name: 'Jelly', mu: 420, eat: [6.5, 0.7, 5.0], body: [0.10, 0.78, 0.16] },
    { name: 'Gummy', mu: 900, eat: [0.45, 7.5, 6.0], body: [0.95, 0.035, 0.07] },
    { name: 'Rubber', mu: 2600, eat: [0.3, 3.6, 9.0], body: [1.0, 0.27, 0.01] },
  ];
  const HUES = ['#ff5a5f', '#ffb02e', '#f6ee5a', '#63e06a', '#35d6d0', '#4f8dff', '#a06bff', '#ff6fc8'].map((h) => light(h, 1.5));
  const CROWD = [[-1.02, 0.42, 0.36, 0.7, 2], [-0.78, 0.80, 0.30, 0.5, 0], [1.00, 0.46, 0.35, -0.7, 0], [0.74, 0.84, 0.29, -0.45, 3], [-1.18, -0.12, 0.31, 0.95, 3], [1.17, -0.08, 0.32, -0.95, 2]];

  // ---------------------------------------------------------------- the workshop
  let stage = null;
  const open = Demo.art.inParts(function* () {
    if (!T) return null; const view = Glow.view({ shadows: true, levels: 5, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - vec2(0.5, 0.45); return c * (1.0 - dot(q, q) * 0.9); }' }); if (!view) return null;
    yield* cover(); const s = shape(), scene = new T.Scene(), depth = new T.Scene(), camera = new T.PerspectiveCamera(30, W / VIEW, 0.1, 40), time = { value: 0 }, dim = { value: 1 }, plate = { value: 1.4 }, spill = { value: new T.Vector3(1, 0, 0) }, foot = { value: new T.Vector3(0.4, 0, 0) };
    yield; scene.add(Glow.cover(`uniform float uTime, uDim; void main() { vec2 p = (vAt - vec2(0.5, 0.44)) * vec2(1.58, 1.0); float r = length(p); vec3 c = mix(vec3(0.05, 0.20, 0.27), vec3(0.018, 0.022, 0.05), smoothstep(0.05, 0.85, r)); c += vec3(0.30, 0.42, 0.42) * exp(-r * r * 9.0);
      for (int k = 0; k < 13; k++) { float i = float(k); vec2 at = vec2(hash(vec2(i, 1.0)) * 1.7 - 0.85, hash(vec2(i, 2.0)) * 0.55 - 0.02); float size = 0.025 + 0.05 * hash(vec2(i, 3.0)), d = length(p - at); vec3 hue = mix(vec3(1.0, 0.45, 0.12), vec3(0.15, 0.75, 0.9), step(0.5, hash(vec2(i, 4.0)))); c += hue * 0.16 * smoothstep(size, size * 0.88, d) * (0.6 + 0.6 * smoothstep(size * 0.6, size, d)) * (0.85 + 0.15 * sin(uTime * 0.7 + i)); } gl_FragColor = vec4(c * uDim, 1.0); }`, { uTime: time, uDim: dim }));
    const fill = new T.HemisphereLight(0x9fc4d8, 0x3a2a26, 1.1); scene.add(fill); const key = new T.DirectionalLight(0xfff1dd, 3.2); key.position.set(-3, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.6, bottom: -1.6, near: 1, far: 14 }); key.shadow.bias = -0.002; key.shadow.normalBias = 0.02; const rim = new T.DirectionalLight(0x58c8ff, 2.2); rim.position.set(4, 2, -3); scene.add(key, rim);
    const add = (solid, more) => { const m = new T.Mesh(solid.build(), Glow.clay({ rough: 0.42, metal: 0.25, grain: 0.05, scale: 26, rim: [0.05, 0.10, 0.13], ...more })); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    // the table, with a lamp under the glass in its middle
    const STEEL = light('#8d9aa3'), DARK = light('#2b343c'), YELLOW = light('#f2b51d');
    yield; add(new Glow.Solid().box(0, -0.20, 0.1, 3.5, 0.36, 2.6, DARK, { bevel: 0.05 }).box(0, -0.72, 0.1, 3.3, 0.7, 2.4, YELLOW, { bevel: 0.03 }), { color: 'if (vOwn.y > -0.5 && vOwn.z > 1.38 && vOwn.y < -0.03) { float band = step(0.5, fract((vOwn.x + vOwn.y) * 3.2)); diffuseColor.rgb = mix(vec3(0.012), vec3(0.88, 0.46, 0.012), band); }' });
    const top = new T.Mesh(new T.CircleGeometry(1.36, 64).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { uSpill: spill, uFoot: foot, uPlate: plate, uDim: dim }, vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uSpill, uFoot; uniform float uPlate, uDim; void main() { float r = length(vP), lamp = smoothstep(0.98, 0.90, r), d = length(vP - uFoot.yz) - uFoot.x; vec3 c = mix(vec3(0.045, 0.055, 0.065), vec3(1.25, 1.12, 0.95) * mix(1.0, 0.55, smoothstep(0.0, 0.95, r)), lamp); c *= mix(vec3(1.0), uSpill * 1.3 + 0.02, 0.96 * exp(-max(d, 0.0) * 5.5)); c += uSpill * 0.10 * exp(-max(d, 0.0) * 2.0); c *= 1.0 + 1.5 * smoothstep(0.03, 0.0, abs(r - 0.97)) * lamp; c = mix(c, vec3(0.16, 0.18, 0.2), smoothstep(0.018, 0.010, abs(r - 1.0)) + smoothstep(0.012, 0.006, abs(r - 1.34))); gl_FragColor = vec4(c * uDim, 1.0); }` })); top.position.y = -0.004; scene.add(top);
    yield; const posts = new Glow.Solid(); for (const x of [-1.42, 1.42]) posts.turned([[0.12, -0.05], [0.12, 0.02], [0.078, 0.05], [0.078, 3.2]], 24, STEEL, { x, z: -0.35 }); add(posts, { rough: 0.22, metal: 0.5 });
    // the head of the press. Its pad ends at y = 0 and it slides on the two posts.
    const head = new T.Group(), part = (solid, more) => { const m = add(solid, more); head.add(m); return m; };
    yield; part(new Glow.Solid().turned([[0, 0], [0.66, 0], [0.69, 0.03], [0.69, 0.13], [0.64, 0.16], [0, 0.16]], 48, [0.42, 0.47, 0.5]), { rough: 0.3, metal: 0.45 });
    part(new Glow.Solid().box(0, 0.34, -0.15, 3.2, 0.38, 1.05, YELLOW, { bevel: 0.035 }), { color: 'if (vOwn.y < 0.26 && vOwn.z > 0.30) { float band = step(0.5, fract((vOwn.x + vOwn.y) * 3.6)); diffuseColor.rgb = mix(vec3(0.012), diffuseColor.rgb, band); }' });
    part(new Glow.Solid().turned([[0.32, 0.5], [0.32, 0.60], [0.21, 0.62], [0.21, 3]], 32, STEEL, { z: -0.15 }), { rough: 0.2, metal: 0.5 });
    const dial = new T.Mesh(new T.CircleGeometry(0.17, 40), new T.ShaderMaterial({ uniforms: { uForce: { value: 0 } }, vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 0.17; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uForce; void main() { float r = length(vP), a = atan(vP.x, vP.y), u = (a + 2.2) / 4.4; vec3 c = vec3(0.95, 0.93, 0.86); if (r > 0.62 && r < 0.80 && u > 0.0 && u < 1.0) c = u > 0.72 ? vec3(0.85, 0.05, 0.04) : mix(c, vec3(0.05), step(0.86, fract(u * 10.0 + 0.07))); float t = uForce * 4.4 - 2.2; vec2 w = vec2(sin(t), cos(t)); float along = dot(vP, w), side = abs(dot(vP, vec2(w.y, -w.x))); if (along > -0.18 && along < 0.70 && side < 0.05 * (1.0 - along * 0.8)) c = vec3(0.65, 0.02, 0.02); if (r < 0.10) c = vec3(0.04); if (r > 0.88) c = vec3(0.06, 0.07, 0.08); gl_FragColor = vec4(c * 0.75, 1.0); }` })); dial.position.set(0, 0.36, 0.40); head.add(dial); scene.add(head);
    // candy
    yield; const deep = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false }), size = { value: new T.Vector2(4, 4) };
    const candy = (geometry, flavor, scale) => {
      const u = { uDeep: { value: deep.texture }, uSize: size, uEat: { value: new T.Vector3(...FLAVORS[flavor].eat) }, uBody: { value: new T.Vector3(...FLAVORS[flavor].body) }, uPlate: scale === 1 ? plate : { value: 9 }, uGhost: { value: 0 }, uFear: { value: 0 }, uScale: { value: scale }, uDim: dim }, m = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms: u, vertexShader: CANDY_VERT, fragmentShader: CANDY_FRAG, transparent: true, premultipliedAlpha: true }));
      const twin = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader: 'varying float vD; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vD = length(p.xyz) - 4.0; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vD; void main() { gl_FragColor = vec4(gl_FrontFacing ? -vD : vD, 0.0, 0.0, 0.0); }', transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, side: T.DoubleSide }));
      for (const q of [m, twin]) { q.frustumCulled = false; q.scale.setScalar(scale); } m.u = u; m.twin = twin; scene.add(m); depth.add(twin); return m;
    };
    const cloth = (place, normal) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(place, 3)); g.setAttribute('normal', new T.BufferAttribute(normal, 3)); g.setAttribute('rest', new T.BufferAttribute(s.skin, 3)); g.setIndex(new T.BufferAttribute(Uint16Array.from(s.faces), 1)); return g; };
    yield; const place = new Float32Array(s.count * 3), normal = new Float32Array(s.count * 3); dress({ x: s.X }, place, normal, 9); const small = cloth(place.slice(), normal.slice()), bear = candy(cloth(place, normal), 1, 1); bear.renderOrder = 2;
    yield; const crowd = CROWD.map(([x, z, k, turn, flavor]) => { const m = candy(small, Math.min(flavor, 2), k); if (flavor === 3) { m.u.uEat.value.set(7.5, 4.2, 0.5); m.u.uBody.value.set(0.05, 0.16, 0.95); } for (const q of [m, m.twin]) { q.position.set(x, 0, z); q.rotation.y = turn; } return m; });
    yield; const dots = Glow.sprites(1100), lines = Glow.lines(2600, W, VIEW); scene.add(dots, lines);
    return (stage = { view, scene, depth, camera, time, dim, fill, key, plate, spill, foot, head, dial, deep, size, bear, crowd, place, normal, dots, lines });
  });

  // ---------------------------------------------------------------- one picture
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  function picture(ctx, S) {
    const s = stage, m = shape(), b = S.bear, { camera: cam, bear, dots, lines } = s, sway = Math.sin(S.t * 0.23) * 0.16; s.time.value = S.t; const dark = lerp(1, 0.16, S.ghost); s.dim.value = dark; s.fill.intensity = 1.1 * dark; s.key.intensity = 3.2 * dark; const jolt = S.jolt * Math.sin(S.t * 90) * 0.02;
    cam.position.set(Math.sin(sway) * 4.5, 0.82 + jolt, Math.cos(sway) * 4.5); cam.lookAt(0, 0.66 + jolt, 0); cam.updateMatrixWorld();
    s.plate.value = S.plate; s.head.position.y = S.plate; s.dial.material.uniforms.uForce.value = clamp(S.force, 0, 1.03); dress(b, s.place, s.normal, S.plate); const g = bear.geometry.attributes; g.position.needsUpdate = g.normal.needsUpdate = true;
    const f = FLAVORS[S.flavor], u = bear.u; u.uEat.value.set(...f.eat); u.uBody.value.set(...f.body); u.uGhost.value = S.ghost; u.uFear.value = S.fear; bear.material.depthWrite = S.ghost < 0.3;
    let r = 0, cx = 0, cz = 0, n = 0; for (let i = 0; i < m.count; i++) if (s.place[i * 3 + 1] < 0.12) { cx += s.place[i * 3]; cz += s.place[i * 3 + 2]; n++; } if (n) { cx /= n; cz /= n; for (let i = 0; i < m.count; i++) if (s.place[i * 3 + 1] < 0.12) r += Math.hypot(s.place[i * 3] - cx, s.place[i * 3 + 2] - cz); r = r / n * 1.2; } s.foot.value.set(clamp(r, 0, 1.2), clamp(cx, -2, 2), clamp(cz, -2, 2)); s.spill.value.set(...f.body.map((c) => (c * 0.9 + 0.03) * lerp(1, 0.6, S.ghost)));
    s.crowd.forEach((c, k) => { const hop = Math.max(0, Math.sin(clamp((S.t - S.thump - k * 0.035) / 0.34, 0, 1) * Math.PI)) * 0.16 * S.hop, q = 0.03 * Math.sin(S.t * 3 + k * 2) * (1 + S.worry * 2); for (const w of [c, c.twin]) { w.position.y = hop; w.scale.set(CROWD[k][2] * (1 - q * 0.4), CROWD[k][2] * (1 + q - S.worry * 0.07), CROWD[k][2]); } c.u.uFear.value = S.worry * 0.48; });
    dots.begin(); lines.begin(); if (S.ghost > 0.02) { const on = S.lit, a = S.ghost; for (let v = 0; v < m.n; v++) { const o = v * 3, c = m.color[v], hot = on === c || on === 99; dots.put(b.x[o], b.x[o + 1], b.x[o + 2], hot ? 0.027 : 0.014, HUES[c], a * (hot ? 1 : 0.5), DOT.disc, { solid: 1 }); if (hot) dots.put(b.x[o], b.x[o + 1], b.x[o + 2], 0.07, HUES[c], a * 0.35); if (hot && on !== 99) for (let e = m.links[v]; e < m.links[v + 1]; e++) { const q = m.link[e] * 3; lines.put([b.x[o], b.x[o + 1], b.x[o + 2]], [b.x[q], b.x[q + 1], b.x[q + 2]], 1.4, HUES[c], a * 0.34, 0.12); } } }
    if (b.hold) { const [x, y, z] = b.hold.to; dots.put(x, y, z, 0.045, [1.5, 1.5, 1.5], 0.95, DOT.ring, { solid: 1 }); }
    dots.end(); lines.end();
    // how much candy each ray crosses: far sides count up, near sides count down
    const { r: gl } = s.view, k = Math.min(ctx.getTransform().a || 1, 2) * 0.5, w = Math.round(W * k), h = Math.round(VIEW * k); if (s.deep.width !== w || s.deep.height !== h) s.deep.setSize(w, h); gl.autoClear = true; gl.setClearColor(0x000000, 0); gl.setRenderTarget(s.deep); gl.render(s.depth, cam);
    s.size.value.set(1, 1); s.bear.onBeforeRender = (q) => { const t = q.getRenderTarget(); if (t) s.size.value.set(t.width, t.height); }; s.crowd.forEach((c) => { c.onBeforeRender = s.bear.onBeforeRender; });
    s.view.draw(ctx, s.scene, cam, [0, 0, W, VIEW], { glow: 0.22, expose: 0.72, time: S.t });
  }

  // ---------------------------------------------------------------- the panel
  const NIGHT = '#12161c', PAPER = '#f6efe2', HAZE = '#a8b0b6', AMBER = '#f5b921', CORAL = '#ff6b5e', MINT = '#74e0b4', EDGE = '#39434c', KEY = '#1e252c', LITKEY = '#3b3420';
  const PASSES = [1, 2, 4, 8], BAR = { x: 18, y: VIEW + 12, w: 300, h: 52 }, PLOT = { x: 356, y: VIEW + 32, w: 268, h: 34 }, R1 = 484, R2 = 544;
  const KEYS = [...FLAVORS.map(({ name }, v) => ({ k: 'flavor', v, name, x: 16 + v * 104, y: R1, w: 98, h: 50 })), { k: 'press', x: 340, y: R1, w: 288, h: 50 }, { k: 'slow', name: 'Slow motion, inside', x: 16, y: R2, w: 306, h: 50 }, { k: 'together', name: 'Move all points at once', x: 340, y: R2, w: 288, h: 50 }];
  const inside = (b, m) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h, say = (ctx, text, x, y, tint, size, align = 'left', weight = 600) => { ctx.font = U.font(size, weight); ctx.fillStyle = tint; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y); };
  const hex = (k) => ['#ff5a5f', '#ffb02e', '#f6ee5a', '#63e06a', '#35d6d0', '#4f8dff', '#a06bff', '#ff6fc8'][k];
  function panel(ctx, S) {
    ctx.fillStyle = NIGHT; ctx.fillRect(0, VIEW, W, H - VIEW); say(ctx, 'Passes in a step', BAR.x, BAR.y + 16, PAPER, 16); say(ctx, String(PASSES[S.passes]), BAR.x + BAR.w, BAR.y + 17, AMBER, 20, 'right', 750);
    const y = BAR.y + 41, X = (k) => BAR.x + 10 + (BAR.w - 20) * k / 3; ctx.fillStyle = EDGE; ctx.beginPath(); ctx.roundRect(BAR.x, y - 3, BAR.w, 6, 3); ctx.fill(); ctx.fillStyle = AMBER; ctx.beginPath(); ctx.roundRect(BAR.x, y - 3, X(S.passes) - BAR.x, 6, 3); ctx.fill(); for (let k = 0; k < 4; k++) U.circle(ctx, X(k), y, 3.4, k <= S.passes ? AMBER : EDGE); U.circle(ctx, X(S.passes), y, 11, PAPER);
    // the energy, from the first guess to the last pass (or color)
    const e = S.curve, up = e.some((v, i) => i && v > e[i - 1] * 1.0001); const still = e.length > 1 && Math.max(...e) - Math.min(...e) < 1e-6; say(ctx, up ? 'Energy jumps up' : still ? 'Energy at its lowest' : S.together ? 'Energy' : 'Energy goes down', PLOT.x, VIEW + 26, up ? CORAL : S.together ? HAZE : MINT, 16); say(ctx, S.ghost > 0.5 && !S.together ? 'color by color' : 'pass by pass', PLOT.x + PLOT.w, VIEW + 26, HAZE, 14, 'right');
    ctx.strokeStyle = EDGE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(PLOT.x, PLOT.y + PLOT.h + 4); ctx.lineTo(PLOT.x + PLOT.w, PLOT.y + PLOT.h + 4); ctx.stroke();
    if (e.length > 1) { const lo = Math.min(...e), hi = Math.max(...e), span = Math.max(hi - lo, 2e-5), total = Math.max(e.length - 1, S.curveLong), px = (i) => PLOT.x + 6 + (PLOT.w - 12) * i / total, py = (v) => PLOT.y + 3 + (PLOT.h - 6) * (1 - (v - lo) / span); ctx.strokeStyle = up ? CORAL : MINT; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.beginPath(); e.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v)))); ctx.stroke(); const fine = e.length > 10 || (S.ghost > 0.5 && !S.together); e.forEach((v, i) => U.circle(ctx, px(i), py(v), fine ? 3 : 4.2, fine && i ? hex((i - 1) % 8) : up ? CORAL : MINT)); }
    for (const b of KEYS) {
      const on = b.k === 'flavor' ? S.flavor === b.v : b.k === 'slow' ? S.slow : b.k === 'together' ? S.together : S.act != null || S.drag === 'press', tone = b.k === 'together' ? CORAL : AMBER; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 8); ctx.fillStyle = b.k === 'press' ? (on ? '#c98f0c' : AMBER) : on ? (b.k === 'together' ? '#43231f' : LITKEY) : KEY; ctx.fill(); if (b.k !== 'press') { ctx.strokeStyle = on ? tone : EDGE; ctx.lineWidth = 1.5; ctx.stroke(); }
      if (b.k === 'press') say(ctx, 'Press it', b.x + b.w / 2, b.y + 32, NIGHT, 19, 'center', 750);
      if (b.k === 'flavor') { const [r, g, l] = FLAVORS[b.v].body.map((c) => Math.round(255 * Math.min(1, c) ** 0.45)); U.circle(ctx, b.x + 17, b.y + 25, 6, `rgb(${r},${g},${l})`); say(ctx, b.name, b.x + 30, b.y + 31, on ? PAPER : HAZE, 16); }
      if (b.k === 'slow' || b.k === 'together') { ctx.beginPath(); ctx.roundRect(b.x + 14, b.y + 15, 38, 20, 10); ctx.fillStyle = on ? tone : EDGE; ctx.fill(); U.circle(ctx, b.x + (on ? 42 : 24), b.y + 25, 7.5, PAPER); say(ctx, b.name, b.x + 64, b.y + 31, PAPER, 17); }
    }
    const n = PASSES[S.passes]; U.captions = [{ color: S.burst ? U.C.bad : S.together ? U.C.yellow : U.C.good, caption: S.burst ? 'Every point trusted neighbors that were moving too, so together they went too far, step after step, until the bear flew apart.' : S.together ? 'Now all points move at the same moment, each one as if its neighbors stood still. So they all overshoot, and the bear crumples.' : S.slow ? 'Points of one color share no tetrahedron, so a GPU can move all of them together. This bear needs only 8 colors.' : n === 1 ? 'One pass a step. The energy has only begun to fall, so the answer is rough, but the bear holds together.' : `Each pass visits all ${shape().n} points. A point moves to where the energy is lowest while its neighbors stand still.` }];
  }

  // ---------------------------------------------------------------- the show
  const REST = 1.36, LOW = 0.40;
  // where the press wants to be, t seconds after the button
  const cycle = (t) => (t < 0 ? REST : t < 1.1 ? lerp(REST, LOW, U.smooth ? U.smooth(t / 1.1) : t / 1.1) : t < 1.9 ? LOW : t < 2.7 ? lerp(LOW, REST, ((t - 1.9) / 0.8) ** 1.6) : null);
  function fresh(S) { S.bear = newBear(S.t ? 0.3 : 0.01); S.burst = 0; S.stepAt = null; S.curve = []; S.drag = S.drag === 'pull' ? null : S.drag; }
  const setting = (S, watch) => { const { mu } = FLAVORS[S.flavor]; return { mu, la: mu * 8, passes: PASSES[S.passes], plate: S.plate, together: S.together, watch }; };
  const reset = (S, flavor, passes) => { S.flavor = flavor; S.passes = passes; S.slow = S.together = false; S.act = null; fresh(S); };
  const start = (S) => { const { x } = S.bear, m = shape(); if (x[m.crown * 3 + 1] - x[m.seat * 3 + 1] < 0.6 && S.plate > 1) fresh(S); S.act = -0.45; };
  const TOUR = [[3.8, (S) => { reset(S, 1, 2); S.act = -0.2; }], [3.6, (S) => { reset(S, 0, 2); S.act = -0.4; }], [7.6, (S) => { reset(S, 1, 1); S.slow = true; S.bear = newBear(); S.act = 0.2; }], [3.6, (S) => { reset(S, 2, 2); S.act = -0.4; }], [4.4, (S) => { reset(S, 1, 3); S.together = true; S.act = -0.4; }]];

  function movePress(S, dt) { let want = S.drag === 'press' ? S.want : REST; if (S.act != null) { S.act += dt; const q = cycle(S.act); if (q == null) S.act = null; else want = q; } const was = S.plate, fast = S.act != null || S.drag === 'press' ? 3.2 : 2.4; S.plate += clamp(want - S.plate, -fast * dt, fast * dt); if (was > LOW + 0.06 && S.plate <= LOW + 0.06) { S.thump = S.t; S.hop = 1; S.jolt = 1; } }
  // In slow motion the bear runs for a moment, then stands still while one step is shown color by color.
  function crawl(S, dt) {
    const m = shape(), b = S.bear; if (!S.stepAt) { S.run = (S.run ?? 0) + dt; movePress(S, dt * 0.35); S.bank += dt * 0.35; while (S.bank >= STEP_T) { S.bank -= STEP_T; frame(b, setting(S, false)); } S.lit = -1; if (S.run > 0.5) { S.run = 0; const set = setting(S, true); begin(b, set); S.stepAt = { set, pass: 0, group: -1, left: 0.25 }; S.curve = [...b.energy]; S.curveLong = set.passes * (set.together ? 1 : m.colors); } return; }
    const q = S.stepAt; q.left -= dt; if (q.left > 0) return; q.group++; q.left = q.set.together ? 0.45 : 0.17;
    if (q.group >= (q.set.together ? 1 : m.colors)) { q.group = 0; q.pass++; } if (q.pass >= q.set.passes) { finish(b); S.stepAt = null; S.lit = -1; return; }
    if (q.set.together) { sweep(b, q.set, 0, m.n, false); S.lit = 99; } else { sweep(b, q.set, m.groups[q.group], m.groups[q.group + 1], false); S.lit = q.group; } S.curve.push(energyOf(b, q.set));
  }

  define('vertex-block-descent', {
    h: H,
    params: [],
    play: { controls: 'drag the press down, pull the bear', tap: 'Pointer' },
    hint: 'Drag the yellow press down on the bear, or pull at an ear. Then open “Slow motion, inside”: the points light up color by color, and each one steps to where the energy is lowest while the points around it stand still. “Move all points at once” skips the waiting, and you will see why the colors are there.',
    modelNote: 'Vertex Block Descent, live: stable neo-Hookean tetrahedra, two steps of 1/120 s in a frame, or one on a slow device, where time then runs at half speed. On a GPU the points of one color move in parallel; here one processor core takes them one after another, with the same result. The plates push back like stiff springs, so they sink into the bear a little, and the skin is held flat against them. The energy is drawn to its own scale at every step, from the first guess to the last pass. The small bears are only animated.',
    init() { const S = { t: 0, bear: null, flavor: 1, passes: 2, slow: false, together: false, plate: REST, want: REST, act: null, drag: null, bank: 0, stop: 0, left: 0, mine: false, ghost: 0, lit: -1, stepAt: null, curve: [], curveLong: 0, force: 0, fear: 0, worry: 0, thump: -9, hop: 0, jolt: 0, burst: 0, tick: 0, pullZ: 0, cost: 0 }; fresh(S); return S; },
    update(S, dt, P, I) {
      const m = I.mouse; S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.drag = null; S.bear.hold = null; S.act = null; if (!S.mine) { S.stop = 0; S.left = 0; } else { if (S.together || S.burst) { S.together = false; fresh(S); } S.slow = false; S.stepAt = null; S.passes = 2; } }
      if (S.mine) {
        I.pinned = performance.now() - (I.lastInput || 0) < 45000 || !I.lastInput;
        if (m.clicked) {
          const b = KEYS.find((q) => inside(q, m)); if (b?.k === 'flavor') S.flavor = b.v; else if (b?.k === 'press') start(S); else if (b?.k === 'slow') { S.slow = !S.slow; if (S.stepAt) finish(S.bear); S.stepAt = null; } else if (b?.k === 'together') { S.together = !S.together; if (S.stepAt) finish(S.bear); S.stepAt = null; if (!S.together) fresh(S); } else if (inside({ x: 0, y: BAR.y, w: 332, h: 64 }, m)) S.drag = 'passes'; else if (m.y < VIEW && T && open()) grab(S, m);
        }
        if (!m.down) { S.drag = null; S.bear.hold = null; } if (S.drag === 'passes') S.passes = clamp(Math.round((m.x - BAR.x - 10) / (BAR.w - 20) * 3), 0, 3);
        if (S.drag === 'press') S.want = clamp(reach(m, S.pullZ).y + S.off, LOW - 0.04, REST); if (S.drag === 'pull' && S.bear.hold) { const q = reach(m, S.pullZ), h = S.bear.hold, d = V(q.x - h.at[0], q.y - h.at[1], q.z - h.at[2]), l = d.length(), k = l > 0.8 ? 0.8 / l : 1; h.to[0] = h.at[0] + d.x * k; h.to[1] = Math.max(0.03, h.at[1] + d.y * k); h.to[2] = h.at[2] + d.z * k; }
        if (I.pressed.has('ArrowRight')) S.passes = Math.min(3, S.passes + 1); if (I.pressed.has('ArrowLeft')) S.passes = Math.max(0, S.passes - 1); if (I.pressed.has('ArrowUp')) S.flavor = Math.min(2, S.flavor + 1); if (I.pressed.has('ArrowDown')) S.flavor = Math.max(0, S.flavor - 1); if (I.pressed.has('Space')) start(S);
      } else { S.left -= dt; if (S.left <= 0) { TOUR[S.stop][1](S); S.left = TOUR[S.stop][0]; S.stop = (S.stop + 1) % TOUR.length; } }
      const b = S.bear; if (S.slow && !S.burst) crawl(S, dt);
      else {
        S.stepAt = null; S.lit = -1; movePress(S, dt); S.bank = Math.min(S.bank + dt, 2 * STEP_T + 1e-6); S.tick++; let watch = S.tick % 6 === 0; const began = performance.now();
        while (S.bank >= STEP_T - 1e-6) { S.bank -= STEP_T; const show = watch && !S.burst; frame(b, setting(S, show)); if (show) { S.curve = [...b.energy]; S.curveLong = 0; watch = false; } if (S.cost > 10) S.bank = 0; }
        S.cost += (performance.now() - began - S.cost) * 0.05;
      }
      let far = 0, top = 0; for (let k = 0; k < b.x.length; k += 3) { const d = Math.abs(b.x[k]) + Math.abs(b.x[k + 2]); if (!(d < 1e9)) far = 99; if (d > far) far = d; if (b.x[k + 1] > top) top = b.x[k + 1]; }
      if (!S.burst && (far > 2.3 || top > 2.4)) { S.burst = 0.001; S.stepAt = null; b.hold = null; } if (S.burst) { S.burst += dt; if (S.burst > 1.5) { S.together = false; S.act = null; fresh(S); } }
      const down = clamp((1.0 - S.plate) / 0.5, 0, 1); S.force = toward(S.force, clamp(b.push / 900, 0, 1), 14, dt); S.fear = toward(S.fear, S.plate < 1.12 ? 0.4 + down : b.hold ? 0.45 : 0, 14, dt); S.worry = toward(S.worry, S.plate < 1.2 || S.burst ? 1 : 0, 6, dt); S.jolt = toward(S.jolt, 0, 9, dt); S.ghost = toward(S.ghost, S.slow && !S.burst ? 1 : 0, 7, dt);
    },
    draw(ctx, S) {
      if (!open()) { ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, VIEW / 2, C.bad, 12, 'center'); panel(ctx, S); return; }
      picture(ctx, S); const n = PASSES[S.passes], text = S.burst ? 'All at once: it blew up' : S.together ? 'All points move at once' : S.slow ? (S.lit >= 0 ? `Color ${S.lit + 1} of 8 moves` : 'Between two steps') : `${FLAVORS[S.flavor].name}, ${n} pass${n > 1 ? 'es' : ''} a step`; pill(ctx, 12, 12, text, { size: 16, fill: '#12161cd9', color: S.burst || S.together ? CORAL : S.slow && S.lit >= 0 ? hex(S.lit) : MINT }); panel(ctx, S);
    },
  });

  // ---------------------------------------------------------------- the pointer in the scene
  function reach(m, z) { const c = stage.camera, d = V(m.x / W * 2 - 1, 1 - m.y / VIEW * 2, 0.5).unproject(c).sub(c.position), k = (z - c.position.z) / d.z; return V(c.position.x + d.x * k, c.position.y + d.y * k, z); }
  function grab(S, m) {
    const { place, camera } = stage, s = shape(), p = V(); let best = -1, near = 26 * 26, close = 1e9;
    for (let i = 0; i < s.count; i++) { p.set(place[i * 3], place[i * 3 + 1], place[i * 3 + 2]); const deep = p.distanceTo(camera.position); p.project(camera); const d = ((p.x + 1) * W / 2 - m.x) ** 2 + ((1 - p.y) * VIEW / 2 - m.y) ** 2, score = d * 0.004 + deep; if (d < near && score < close) { close = score; best = i; } }
    if (best >= 0 && !(S.plate < 1 && reach(m, 0.4).y > S.plate)) {
      const at = [0, 1, 2].map((a) => place[best * 3 + a]), weight = new Float32Array(s.n), off = new Float32Array(s.n * 3), { x } = S.bear; for (let v = 0; v < s.n; v++) { const d = Math.hypot(...[0, 1, 2].map((a) => (off[v * 3 + a] = x[v * 3 + a] - at[a]))), w = 1 - d / 0.2; if (w > 0) weight[v] = w; }
      S.bear.hold = { weight, off, at, to: [...at] }; S.pullZ = at[2]; S.drag = 'pull';
    } else { S.pullZ = 0.4; const y = reach(m, 0.4).y; if (y > S.plate - 0.25) { S.drag = 'press'; S.act = null; S.off = S.plate - y; S.want = S.plate; } }
  }
})();
