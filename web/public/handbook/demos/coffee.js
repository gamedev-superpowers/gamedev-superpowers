// needs: knead
// Real-time fluids: one cup of coffee holds the three usual ways to simulate a liquid. A grid of velocities carries the
// cream, a field of heights carries the ripples, and loose drops carry the splash. Each can be taken out while you stir.
// The steam is a moving picture, because nobody can touch it. A robot on a marshmallow goes where the coffee goes.
(() => {
  const { U, GL, Glow, Knead, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const { light, pill } = Glow;
  const { ease, toward, block, egg, skin, inside, button } = Knead;
  const W = U.W, VIEW = 414, PANEL = 178, H = VIEW + PANEL, TAU = Math.PI * 2;
  const R = 1.62, LEVEL = 1.3, RIM = 1.5, RAFT = 0.42; // how wide the coffee is, how high it and the cup stand, and how wide the marshmallow is
  const STEP = 1 / 60, TICK = 1 / 120, FALL = 7; // the grid and the heights always move by the same time, at any frame rate

  // ---------------------------------------------------------------- a round pool of square cells
  // rows = the first and the last cell of the coffee in every row. share = one divided by how many of the four neighbors
  // are coffee. Cells outside stay at zero, so a sum over the neighbors leaves out the wall by itself.
  function basin(n, wet) {
    const share = new Float32Array(n * n), rows = []; let count = 0;
    for (let j = 1; j < n - 1; j++) { const from = wet.indexOf(1, n * j), to = wet.lastIndexOf(1, n * j + n - 1); if (from >= 0 && from < n * j + n) { rows.push(from, to); count += to - from + 1; } }
    for (let c = 0; c < n * n; c++) if (wet[c]) share[c] = 1 / (wet[c - 1] + wet[c + 1] + wet[c - n] + wet[c + n]);
    return { n, wet, rows, share, count };
  }
  function pool(n) {
    const round = n / 2 - 2; return { ...basin(n, Uint8Array.from({ length: n * n }, (_, c) => (Math.hypot((c % n) + 0.5 - n / 2, Math.floor(c / n) + 0.5 - n / 2) < round ? 1 : 0))), size: R / round };
  }
  const between = (g, x) => x / g.size + g.n / 2 - 0.5; // from a place in the cup to a place between two cells
  function sample(g, field, x, z) {
    const a = clamp(between(g, x), 0, g.n - 1.001), b = clamp(between(g, z), 0, g.n - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = i + g.n * j;
    return (field[k] * (1 - u) + field[k + 1] * u) * (1 - v) + (field[k + g.n] * (1 - u) + field[k + g.n + 1] * u) * v;
  }
  // Calls work(cell, how much) for the cells near a place.
  function around(g, x, z, reach, work) {
    const a = between(g, x), b = between(g, z), r = reach * 2 / g.size, n = g.n, k = (g.size / reach) ** 2;
    for (let j = Math.max(1, Math.floor(b - r)); j <= Math.min(n - 2, Math.ceil(b + r)); j++) for (let i = Math.max(1, Math.floor(a - r)); i <= Math.min(n - 2, Math.ceil(a + r)); i++) if (g.wet[i + n * j]) work(i + n * j, Math.exp(-((i - a) ** 2 + (j - b) ** 2) * k));
  }

  // The grid: one velocity in every cell. source = what the cream that is poured in pushes away. p = the pressure, on this
  // grid and on coarser ones, each with half the cells in a row.
  function flowOf(n) {
    const f = () => new Float32Array(n * n), g = { ...pool(n), u: f(), v: f(), a: f(), b: f(), p: f(), d: f(), source: f(), curl: f() };
    for (let q = g, m = n / 2; m >= 16; m /= 2) { const wet = new Uint8Array(m * m); q.wet.forEach((w, c) => { if (w) wet[((c % q.n) >> 1) + m * (Math.floor(c / q.n) >> 1)] = 1; }); q = q.half = { ...basin(m, wet), p: new Float32Array(m * m), d: new Float32Array(m * m) }; }
    return g;
  }
  // Every second cell at a time, so that no cell waits for its neighbor.
  function relax({ n, rows, share, p, d }, rounds, much) {
    for (let k = 0; k < rounds * 2; k++) for (let r = 0; r < rows.length; r += 2) for (let c = rows[r] + ((rows[r] + Math.floor(rows[r] / n) + k) & 1), end = rows[r + 1]; c <= end; c += 2) p[c] += ((p[c - 1] + p[c + 1] + p[c - n] + p[c + n] - d[c]) * share[c] - p[c]) * much;
  }
  // Finds the pressure that lets nothing pile up. Neighbors settle small errors quickly and large ones slowly, so what is
  // left goes to a grid with half the cells, and comes back as a smooth correction. (That is multigrid.)
  function settle(g) {
    const { n, rows, share, p, d, half } = g; if (!half) { relax(g, 16, 1.6); return; }
    const { n: m, p: big, d: rest, wet } = half; relax(g, 1, 1); big.fill(0); rest.fill(0);
    for (let r = 0; r < rows.length; r += 2) { const j = Math.floor(rows[r] / n), o = (j >> 1) * m - ((j * n) >> 1); for (let c = rows[r], end = rows[r + 1]; c <= end; c++) rest[o + (c >> 1)] += d[c] + p[c] / share[c] - p[c - 1] - p[c + 1] - p[c - n] - p[c + n]; }
    settle(half);
    for (let r = 0; r < rows.length; r += 2) {
      const j = Math.floor(rows[r] / n), o = (j >> 1) * m - ((j * n) >> 1), z = j & 1 ? m : -m;
      for (let c = rows[r], end = rows[r + 1]; c <= end; c++) { const q = o + (c >> 1), x = c & 1 ? 1 : -1, here = big[q]; p[c] += (here * 9 + ((wet[q + x] ? big[q + x] : here) + (wet[q + z] ? big[q + z] : here)) * 3 + (wet[q + x + z] ? big[q + x + z] : here)) / 16; }
    }
    relax(g, 2, 1);
  }
  function flow(grid) {
    const { n, rows, wet, count, size, u, v, a, b, p, d, source, curl } = grid, k = STEP / size, keep = Math.exp(-0.28 * STEP), top = n - 1.501; let extra = 0, mean = 0;
    for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) { curl[c] = (v[c + 1] - v[c - 1] - u[c + n] + u[c - n]) * 0.5; extra += source[c]; }
    // A grid blurs small swirls away. This turns them a little faster, so that they last.
    for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) {
      const x = Math.abs(curl[c + 1]) - Math.abs(curl[c - 1]), z = Math.abs(curl[c + n]) - Math.abs(curl[c - n]), f = curl[c] * STEP * 3 / (Math.sqrt(x * x + z * z) + 1e-5);
      a[c] = u[c] + z * f; b[c] = v[c] - x * f;
    }
    // Every cell takes the velocity of the place its liquid came from. That cannot explode, however fast you stir.
    for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1], j = Math.floor(c / n); c <= end; c++) {
      let x = c - j * n - k * a[c], z = j - k * b[c]; x = x < 0.5 ? 0.5 : x > top ? top : x; z = z < 0.5 ? 0.5 : z > top ? top : z;
      const i0 = x | 0, j0 = z | 0, s = x - i0, t = z - j0, q = i0 + n * j0, w0 = (1 - s) * (1 - t) * keep, w1 = s * (1 - t) * keep, w2 = (1 - s) * t * keep, w3 = s * t * keep;
      u[c] = a[q] * w0 + a[q + 1] * w1 + a[q + n] * w2 + a[q + n + 1] * w3; v[c] = b[q] * w0 + b[q + 1] * w1 + b[q + n] * w2 + b[q + n + 1] * w3;
    }
    // The pressure takes out whatever would pile up or leave a hole.
    extra /= count; for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) d[c] = (u[c + 1] - u[c - 1] + v[c + n] - v[c - n]) * 0.5 * size - (source[c] - extra) * size * size;
    settle(grid);
    for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1], g = 0.5 / size; c <= end; c++) {
      const here = p[c]; mean += here;
      u[c] -= ((wet[c + 1] ? p[c + 1] : here) - (wet[c - 1] ? p[c - 1] : here)) * g; v[c] -= ((wet[c + n] ? p[c + n] : here) - (wet[c - n] ? p[c - n] : here)) * g;
    }
    mean /= count; for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) p[c] -= mean;
    source.fill(0);
  }
  // The heights: every column is pulled toward the average of its neighbors, and overshoots. It also takes over a little of
  // their speed, so short ripples die before long ones. A real wave that gets too high falls over. A column cannot, so it
  // sinks back and loses its speed instead.
  const POND = pool(96), HIGH = 0.1;
  function ripple({ n, rows, share, count, h, s }) {
    let sum = 0;
    for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) s[c] = (s[c] * 0.92 + ((h[c - 1] + h[c + 1] + h[c - n] + h[c + n]) * share[c] - h[c]) * 0.62 + (s[c - 1] + s[c + 1] + s[c - n] + s[c + n]) * share[c] * 0.08) * 0.9925;
    for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) {
      let now = h[c] + s[c]; if (now > HIGH || now < -HIGH) { now = now * 0.75 + (now > 0 ? HIGH : -HIGH) * 0.25; s[c] *= 0.7; } h[c] = now; sum += now;
    }
    sum /= count; for (let r = 0; r < rows.length; r += 2) for (let c = rows[r], end = rows[r + 1]; c <= end; c++) h[c] -= sum;
  }

  // ---------------------------------------------------------------- the picture
  const EYE = [0, 6.4, 5.5], AIM = [0, 1.41, 0.05], SUN = [-0.55, 0.72, -0.42], SPAN = 3.36, FINE = 512; // the picture of the cream: how much of the cup it covers, and its dots
  const camera = T && new T.PerspectiveCamera(28, W / VIEW, 0.5, 40); if (camera) { camera.position.set(...EYE); camera.lookAt(...AIM); camera.updateMatrixWorld(); }
  const tone = T && Object.fromEntries(Object.entries({ glaze: '#1f8a8c', white: '#fbf4e6', marsh: '#fff3ee', pink: '#ffb9bd', toast: '#c98a4b', sugar: '#fffdf8', biscuit: '#d99a55', holes: '#a8642c', cream: '#fff2d8', bean: '#4a2413' }).map(([k, v]) => [k, light(v)]));
  // What shiny things mirror: a warm table below, a pale ceiling above, and one window with four panes.
  const ROOM = `vec3 room(vec3 r) {
      vec3 c = mix(vec3(0.52, 0.27, 0.17), vec3(0.20, 0.13, 0.11), smoothstep(-0.35, 0.10, r.y)); c = mix(c, vec3(0.90, 0.80, 0.72), smoothstep(0.20, 0.95, r.y)) * mix(0.42, 1.15, smoothstep(0.55, -0.45, r.x + 0.4 * r.z));
      vec2 q = (r.xz / max(r.y, 0.05) - vec2(-0.2, -1.16)) / vec2(0.062, 0.046), a = abs(q), e = fwidth(q) + 0.05;
      return c + vec3(9.0, 8.4, 7.4) * smoothstep(1.0 + e.x, 1.0 - e.x, a.x) * smoothstep(1.0 + e.y, 1.0 - e.y, a.y) * smoothstep(0.02, 0.06 + max(e.x, e.y), min(a.x, a.y)) / (1.0 + 2.0 * max(e.x, e.y)) * step(0.0, r.y); }`;
  const WAVE = `uniform sampler2D uWaves;
    vec3 wave(vec2 p) { p *= min(1.0, ${(R - POND.size * 1.6).toFixed(3)} / max(length(p), 0.001)); vec2 q = p * ${(1 / POND.size).toFixed(4)} + 47.5, f = fract(q); ivec2 i = ivec2(floor(q)); return mix(mix(texelFetch(uWaves, i, 0).xyz, texelFetch(uWaves, i + ivec2(1, 0), 0).xyz, f.x), mix(texelFetch(uWaves, i + ivec2(0, 1), 0).xyz, texelFetch(uWaves, i + 1, 0).xyz, f.x), f.y); }`;
  // The color of coffee with some cream in it. brown = how light its foam is.
  const BREW = `vec3 brew(float cream, float brown) { vec3 c = mix(vec3(0.090, 0.023, 0.006), vec3(0.30, 0.105, 0.028), brown); c = mix(c, vec3(0.56, 0.26, 0.095), smoothstep(0.02, 0.30, cream)); return mix(c, vec3(0.97, 0.87, 0.72), smoothstep(0.24, 0.62, cream)); }`;
  const COFFEE = `vec3 w = wave(vSpot.xz); vec2 at = (vSpot.xz - w.yz * 0.05) / ${SPAN} + 0.5, dye = texture2D(uImage, at).rg; float far = length(vSpot.xz);
    diffuseColor.rgb = brew(dye.x, clamp(dye.y + 0.35 * smoothstep(${(R * 0.78).toFixed(2)}, ${R.toFixed(2)}, far), 0.0, 1.0));
    diffuseColor.rgb += smoothstep(0.7, 0.8, noise2(vSpot.xz * 44.0)) * smoothstep(${(R * 0.8).toFixed(2)}, ${R.toFixed(2)}, far) * vec3(0.16, 0.10, 0.05);
    diffuseColor.rgb *= (1.0 - 0.45 * smoothstep(${(R * 0.93).toFixed(2)}, ${(R + 0.02).toFixed(2)}, far)) * (1.0 - 0.4 * smoothstep(${(RAFT + 0.14).toFixed(2)}, ${(RAFT - 0.1).toFixed(2)}, length(vSpot.xz - uRaft))) * (1.0 + 2.0 * w.x);`;
  // The cream lies a little higher than the coffee, so its edges catch the light.
  const THICK = `{ vec2 e = vec2(${(1.5 / FINE).toFixed(5)}, 0.0); vec3 up = normalize(vec3(-w.y + (cream(at - e.xy) - cream(at + e.xy)) * 0.3, 1.0, -w.z + (cream(at - e.yx) - cream(at + e.yx)) * 0.3)); normal = normalize((viewMatrix * vec4(up, 0.0)).xyz); }`;
  // Moves the cream along the grid. The picture is finer than the grid, so its edges stay sharp.
  const MOVE = `uniform sampler2D uImage, uFlow; uniform float uCells, uSize, uStep, uFresh; uniform vec4 uPour;
    vec2 cell(ivec2 i) { return texelFetch(uFlow, i, 0).xy; }
    vec2 speed(vec2 p) { vec2 q = p / uSize + uCells * 0.5 - 0.5, f = fract(q); ivec2 i = ivec2(floor(q)); return mix(mix(cell(i), cell(i + ivec2(1, 0)), f.x), mix(cell(i + ivec2(0, 1)), cell(i + 1), f.x), f.y); }
    vec4 curve(float f) { return vec4(f * (-0.5 + f * (1.0 - 0.5 * f)), 1.0 + f * f * (-2.5 + 1.5 * f), f * (0.5 + f * (2.0 - 1.5 * f)), f * f * (-0.5 + 0.5 * f)); }
    vec2 crisp(vec2 q) {
      ivec2 i = ivec2(floor(q)); vec4 a = curve(fract(q.x)), b = curve(fract(q.y)); vec2 sum = vec2(0.0), lo = vec2(9.0), hi = vec2(-9.0);
      for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 v = texelFetch(uImage, i + ivec2(x, y) - 1, 0).rg; sum += v * a[x] * b[y]; if (x > 0 && x < 3 && y > 0 && y < 3) { lo = min(lo, v); hi = max(hi, v); } }
      return clamp(sum, lo, hi); }
    vec2 leaf(vec2 p) {
      vec2 q = p - vec2(0.0, 0.05); float up = (0.95 - q.y) / 2.1, x = abs(q.x), wide = 0.98 * pow(max(sin(clamp(up, 0.0, 1.0) * 3.1416), 0.0), 0.62) * mix(1.02, 0.66, up), band = sin((q.y - x * (0.95 - 0.35 * up)) * 15.5 + 0.8 + 0.5 * sin(x * 5.0));
      float c = smoothstep(0.02, -0.02, x - wide) * step(0.0, up) * step(up, 1.0) * smoothstep(0.06, 0.09, up) * smoothstep(-0.55, 0.05, band) * smoothstep(0.012, 0.03, x);
      c = max(c, smoothstep(0.24, 0.21, length((q + vec2(0.0, 0.86)) * vec2(1.0, 1.15) + vec2(0.0, x * 0.75))));
      c = max(c, smoothstep(0.034, 0.016, x + 0.012 * up) * smoothstep(-0.12, -0.02, up) * step(up, 0.12));
      return vec2(uFresh > 1.5 ? 0.0 : c, smoothstep(0.2, 0.8, fbm(p * 3.4 + 2.0 * noise(p * 1.7)))); }
    void main() {
      vec2 p = (vAt - 0.5) * ${SPAN}, c = uFresh > 0.5 ? leaf(p) : crisp((vAt - speed(p - speed(p) * uStep * 0.5) * uStep / ${SPAN}) * ${FINE.toFixed(1)} - 0.5);
      c.x = mix(c.x, 1.0, smoothstep(uPour.z, uPour.z * 0.45, length(p - uPour.xy)) * uPour.w); gl_FragColor = vec4(c, 0.0, 1.0); }`;
  const STEAM = `uniform float uTime;
    void main() { vec2 q = vec2((vAt.x - 0.5) * 3.2, vAt.y * 2.2 - uTime * 0.23); q.x += (noise(q * 1.3 + 4.0) - 0.5) * 0.9;
      float a = smoothstep(0.48, 0.86, fbm(q * vec2(1.7, 0.9))) * smoothstep(0.0, 0.25, vAt.y) * smoothstep(1.0, 0.45, vAt.y) * smoothstep(0.5, 0.2, abs(vAt.x - 0.5)) * 0.30; gl_FragColor = vec4(vec3(1.0, 0.95, 0.9) * a, a * 0.7); }`;

  // Lets a clay mirror the room. plain = how much of it you see when you look straight at the surface, side = how much more from the side.
  // first and head are GLSL before main, for the corners and for the dots. bump may change `normal`.
  function gloss(material, plain, { side = 1 - plain, tint = [1, 1, 1], maps = {}, first = '', head = '', bump = '' } = {}) {
    const before = material.onBeforeCompile, key = [material.customProgramCacheKey(), plain, side, tint, first, head, bump].join();
    material.onBeforeCompile = (shader) => {
      before(shader); Object.assign(shader.uniforms, maps); shader.vertexShader = shader.vertexShader.replace('void main() {', `${first}\nvoid main() {`);
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${ROOM} ${head}\nvoid main() {`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${bump}`)
        .replace('#include <opaque_fragment>', `vec3 look = normalize(vViewPosition); outgoingLight += room((vec4(reflect(-look, normal), 0.0) * viewMatrix).xyz) * (${plain.toFixed(3)} + ${side.toFixed(3)} * pow(1.0 - clamp(dot(normal, look), 0.0, 1.0), 5.0)) * vec3(${tint.join()});\n#include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => key; return material;
  }

  // ---- smooth shapes: corners that share their normals, and one color or one for each corner
  function shape(position, index, color) {
    const g = new T.BufferGeometry(), many = position.length / 3, put = (name, list, size) => g.setAttribute(name, new T.BufferAttribute(new Float32Array(list), size));
    put('position', position, 3); put('color', color.length === 3 ? Array.from({ length: many }, () => color).flat() : color, 3); put('glow', new Array(many).fill(0), 1); g.setIndex(index); g.computeVertexNormals(); return g;
  }
  // Turned round the vertical axis, along a curve through its places: [radius, height, color]. The outside goes up and the inside down.
  function spun(places, { n = 64, fine = 5, bend = () => 1 } = {}) {
    const rings = [], position = [], color = [], index = [];
    places.forEach((b, j) => {
      const a = places[Math.max(0, j - 1)], c = places[j + 1], d = places[j + 2] || c; if (!c) { rings.push(b); return; }
      for (let k = 0; k < fine; k++) { const u = k / fine, at = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3); rings.push([Math.max(0, at(0)), at(1), u < 0.5 ? b[2] : c[2]]); }
    });
    rings.forEach(([r, y, c], j) => { for (let k = 0; k < n; k++) {
      const a = k / n * TAU, q = r * bend(a, y), i = j * n + k, m = j * n + (k + 1) % n; position.push(Math.cos(a) * q, y, Math.sin(a) * q); color.push(...c);
      if (j + 1 < rings.length) index.push(i, i + n, m + n, i, m + n, m);
    } });
    return shape(position, index, color);
  }
  // A bar along a path in the plane x = 0: [height, z, half width, half thickness].
  function bar(places, color, n = 14) {
    const position = [], index = [];
    places.forEach(([y, z, w, h], j) => { const a = places[Math.max(0, j - 1)], b = places[Math.min(places.length - 1, j + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let k = 0; k < n; k++) {
      const t = k / n * TAU, i = j * n + k, m = j * n + (k + 1) % n; position.push(Math.cos(t) * w, y + Math.sin(t) * h * (a[1] - b[1]) / len, z + Math.sin(t) * h * (b[0] - a[0]) / len);
      if (j + 1 < places.length) index.push(i, m, m + n, i, m + n, i + n);
    } });
    return shape(position, index, color);
  }
  const hoop = (r, thick, start, arc, color) => { const g = new T.TorusGeometry(r, thick, 12, 40, arc).rotateZ(start); return shape([...g.attributes.position.array], [...g.index.array], color); };

  // Several shapes of one material, as one thing to draw.
  function join(...list) {
    const all = new T.BufferGeometry(), index = []; let from = 0; for (const g of list) { for (const i of g.index.array) index.push(i + from); from += g.attributes.position.count; }
    for (const name of ['position', 'normal', 'color', 'glow']) all.setAttribute(name, new T.BufferAttribute(Float32Array.from(list.flatMap((g) => [...g.attributes[name].array])), list[0].attributes[name].itemSize)); all.setIndex(index); return all;
  }

  const DROPS = 150, LUMPS = 8, AROUND = 60, WALL = 7; // the most drops and lumps in the air, and the corners in the sheet of a splash
  const build = Demo.art.inParts(function* () {
    const view = Glow.view({ shadows: true, grade: 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; float g = dot(c, vec3(0.3, 0.55, 0.15)); return max(mix(vec3(g), c, 1.12), 0.0) * (1.0 - dot(q, q) * 0.6); }' }); if (!view) return null;
    const scene = new T.Scene(), time = { value: 0 }, sun = new T.DirectionalLight(0xffeccf, 3.0); scene.add(new T.HemisphereLight(0xfff2e4, 0xb06a54, 1.3), sun);
    sun.position.set(...SUN.map((v) => v * 9)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 18 }); Object.assign(sun.shadow, { bias: -0.0006, normalBias: 0.02, radius: 4 });
    const put = (g, m, parent = scene) => { const q = new T.Mesh(g.build ? g.build() : g, m); q.castShadow = q.receiveShadow = true; parent.add(q); return q; };
    const clay = Glow.clay({ grain: 0.07, scale: 14, rough: 0.6, rim: [0.12, 0.09, 0.07] }), metal = gloss(Glow.clay({ grain: 0, metal: 1, rough: 0.3, rim: [0, 0, 0] }), 0.85, { tint: [0.95, 0.93, 0.92] });
    const glaze = gloss(Glow.clay({ grain: 0.06, scale: 9, rough: 0.2, rim: [0.02, 0.03, 0.03], color: 'if (vColor.g > vColor.r * 1.5) { vec2 q = vSpot.y < 0.3 ? vSpot.xz * 11.0 : length(vSpot.xz) > 1.8 ? vSpot.xy * 15.0 : vec2(atan(vSpot.z, vSpot.x) * 1.7, vSpot.y) * 15.0, f = fract(q) - 0.5; float h = hash2(floor(q)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.08, 0.10), smoothstep(0.02, -0.02, length(f + 0.3 * (vec2(h, fract(h * 17.0)) - 0.5)) - 0.20 * h * h) * 0.75); }' }), 0.05, { side: 0.25 });

    const table = new Glow.Solid(); table.box(0, -0.1, 0, 16, 0.2, 18, light('#efb9a4'), { bevel: 0.02 });
    put(table, Glow.clay({ grain: 0.05, scale: 26, rough: 0.95, rim: [0, 0, 0], color: '{ float thread = 0.95 + 0.05 * step(0.5, fract(vSpot.x * 24.0)) * step(0.5, fract(vSpot.z * 24.0)); vec2 w = vec2(vSpot.x * 0.92 + vSpot.z * 0.38, vSpot.z * 0.94 - vSpot.x * 0.16), f = abs(fract(w / vec2(3.3, 2.7) + vec2(0.42, 0.30)) - 0.5) * vec2(3.3, 2.7); diffuseColor.rgb *= thread * mix(vec3(0.60, 0.56, 0.66), vec3(1.06, 1.0, 0.94), smoothstep(1.50, 1.42, f.x) * smoothstep(1.20, 1.12, f.y)); }' })).castShadow = false;
    yield; const cup = spun([[0.9, 0.1, tone.glaze], [1.2, 0.2, tone.glaze], [1.5, 0.5, tone.glaze], [1.7, 0.95, tone.glaze], [1.775, 1.4, tone.glaze], [1.765, 1.49, tone.glaze], [1.725, RIM + 0.02, tone.glaze], [1.685, 1.48, tone.glaze], [1.65, 1.36, tone.white], [1.6, 1.1, tone.white], [1.3, 0.8, tone.white]], { n: 96 });
    const ear = hoop(0.45, 0.13, -Math.PI * 0.6, Math.PI * 1.2, tone.glaze).scale(1.1, 0.95, 1).translate(1.9, 0.92, 0);
    const saucer = spun([[1.0, 0.02, tone.glaze], [1.5, 0.03, tone.glaze], [2.3, 0.15, tone.glaze], [2.47, 0.22, tone.glaze], [2.44, 0.26, tone.glaze], [2.3, 0.23, tone.glaze], [1.5, 0.1, tone.glaze], [0.9, 0.08, tone.glaze]], { n: 96 });
    yield; const bowl = spun([[0.4, 0.01, tone.white], [0.75, 0.2, tone.white], [0.93, 0.58, tone.white], [0.9, 0.62, tone.white], [0.85, 0.57, tone.white], [0.65, 0.24, tone.white], [0, 0.18, tone.white]], { n: 48 }).translate(-3.1, 0, -1.75); put(join(cup, ear, saucer, bowl), glaze);
    const lump = skin((p) => block(p, 0, 0, 0, 0.17, 0.17, 0.17, 0.035), [-0.24, -0.24, -0.24], [0.24, 0.24, 0.24], 0.04, () => tone.sugar), still = [[-3.3, 0.42, -1.85, 0.3], [-2.95, 0.42, -2.0, 1.1], [-2.85, 0.42, -1.55, 0.7], [-3.25, 0.45, -1.47, 1.4], [-3.07, 0.74, -1.77, 0.5], [-2.12, 0.36, -0.35, 0.4]];
    const one = new T.Matrix4(), many = (g, m, most, list) => { const q = new T.InstancedMesh(g, m, most); list.forEach(([x, y, z, a], k) => { q.setMatrixAt(k, one.makeRotationY(a).setPosition(x, y, z)); }); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; scene.add(q); return q; };
    const lumps = many(lump, Glow.clay({ grain: 0.2, scale: 60, rough: 0.8, rim: [0.2, 0.18, 0.16] }), still.length + LUMPS, still);
    const bake = new Glow.Solid(); for (const [x, z, a, y] of [[-1.72, 1.5, 0.5, 0.31], [-1.95, 1.2, -0.2, 0.42]]) { bake.move(x, y, z, a).box(0, 0, 0, 0.92, 0.13, 0.42, tone.biscuit, { bevel: 0.05 }); for (let k = 0; k < 10; k++) bake.box(-0.36 + (k % 5) * 0.18, 0.068, k < 5 ? -0.09 : 0.09, 0.03, 0.012, 0.03, tone.holes, { bevel: 0.004 }); } bake.move(); put(bake, clay);
    const bean = skin((p) => Math.max(egg(p, 0, 0, 0, 0.13, 0.085, 0.1), 0.014 - Math.hypot(p[2] - 0.02 * Math.sin(p[0] * 18), p[1] - 0.085)), [-0.18, -0.13, -0.15], [0.18, 0.13, 0.15], 0.018, () => tone.bean); many(bean, clay, 6, [[2.95, 0.08, -0.75, 0.4], [3.2, 0.08, -0.45, 1.7], [2.82, 0.08, 1.35, 2.5], [-2.75, 0.08, 0.55, 0.9], [2.7, 0.08, -1.75, 2.1], [3.05, 0.08, 1.75, 0.2]]);

    yield; const waves = new T.DataTexture(new Float32Array(POND.n * POND.n * 4), POND.n, POND.n, T.RGBAFormat, T.FloatType), maps = { uImage: { value: null }, uWaves: { value: waves } }, place = [0, 0, 0], sheet = [], RINGS = 30, SIDES = 84; waves.needsUpdate = true;
    for (let j = 0; j < RINGS; j++) for (let k = 0; k < SIDES; k++) { const r = (R + 0.06) * (j + 1) / RINGS, a = k / SIDES * TAU, i = 1 + j * SIDES + k, m = 1 + j * SIDES + (k + 1) % SIDES; place.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (j) sheet.push(i, i - SIDES, m, m, i - SIDES, m - SIDES); else sheet.push(0, m, i); }
    const surface = Glow.clay({ grain: 0, rough: 0.32, rim: [0, 0, 0], uniforms: { uRaft: { value: new T.Vector2() } }, vertex: 'transformed.y += wave(position.xz).x;', color: COFFEE });
    const coffee = put(shape(place, sheet, [1, 1, 1]), gloss(surface, 0.05, { maps, first: WAVE, head: `${WAVE} ${BREW} uniform sampler2D uImage; float cream(vec2 at) { return smoothstep(0.24, 0.62, texture2D(uImage, at).r); }`, bump: THICK })); coffee.position.y = LEVEL; coffee.castShadow = false; coffee.frustumCulled = false;
    // A drop and the sheet of a splash have the color of the coffee they came out of.
    const wet = (from, more) => gloss(Glow.clay({ grain: 0, rough: 0.2, rim: [0.1, 0.06, 0.03], vertex: `vCream = texture2D(uImage, ${from} / ${SPAN} + 0.5).r;`, color: 'diffuseColor.rgb = brew(vCream, 0.4);', ...more }), 0.06, { maps, first: 'uniform sampler2D uImage; varying float vCream; attribute vec2 home;', head: `varying float vCream; ${BREW}` });
    const ball = new T.SphereGeometry(1, 14, 10), beads = new T.InstancedMesh(shape([...ball.attributes.position.array], [...ball.index.array], [1, 1, 1]), wet('home'), DROPS), home = new beads.instanceMatrix.constructor(new Float32Array(DROPS * 2), 2); beads.geometry.setAttribute('home', home); beads.castShadow = true; beads.frustumCulled = false; scene.add(beads);
    const net = []; for (let j = 0; j + 1 < WALL; j++) for (let k = 0; k < AROUND; k++) { const i = j * AROUND + k, m = j * AROUND + (k + 1) % AROUND; net.push(i, i + AROUND, m, m, i + AROUND, m + AROUND); }
    const skirt = wet('position.xz', { side: T.DoubleSide }), crowns = [0, 1, 2].map(() => { const m = put(shape(new Array(AROUND * WALL * 3).fill(0), net, [1, 1, 1]), skirt); m.frustumCulled = false; m.visible = false; return m; });

    // what the visitor holds: a spoon, a jug or a lump of sugar
    yield; const hollow = []; for (let k = 0; k <= 6; k++) hollow.push([k / 6 * 1.03, 0.115 * ((k / 6) ** 2 - 1) - 0.022, tone.white]); for (let k = 6; k >= 0; k--) hollow.push([k / 6, 0.105 * ((k / 6) ** 2 - 1), tone.white]);
    const spoon = put(join(spun(hollow, { n: 44, fine: 2 }).scale(0.21, 1, 0.3), bar(Array.from({ length: 22 }, (_, k) => { const u = k / 21; return [-0.02 + 0.13 * ease(u / 0.34) + 1.15 * u, -0.27 - 2.35 * u, lerp(0.034, 0.085, ease(u * 1.3 - 0.3)) * (k === 21 ? 0.5 : 1), k === 21 ? 0.012 : 0.026]; }), tone.white)), metal);
    const LIP = [0.47, 0.8], pot = spun([[0, 0, tone.white], [0.34, 0.01, tone.white], [0.42, 0.1, tone.white], [0.41, 0.34, tone.white], [0.31, 0.62, tone.white], [0.33, 0.79, tone.white], [0.315, 0.8, tone.white], [0.29, 0.62, tone.white], [0.38, 0.34, tone.white], [0.38, 0.1, tone.white], [0, 0.04, tone.white]], { n: 48, bend: (a, y) => { const q = a > Math.PI ? a - TAU : a; return 1 + 0.45 * Math.exp(-((q / 0.36) ** 2)) * ease((y - 0.55) / 0.25); } }), jug = put(join(pot, hoop(0.23, 0.036, Math.PI * 0.42, Math.PI * 1.16, tone.white).translate(-0.42, 0.42, 0)), metal);
    const stream = put(spun([[0.1, 0, tone.cream], [0.052, 0.05, tone.cream], [0.04, 0.2, tone.cream], [0.036, 0.6, tone.cream], [0.046, 1, tone.cream]], { n: 16 }), Glow.clay({ grain: 0, rough: 0.3, rim: [0.2, 0.17, 0.12], uniforms: { uTime: time }, vertex: 'transformed.xz += 0.008 * vec2(sin(position.y * 9.0 + uTime * 19.0), cos(position.y * 7.0 + uTime * 16.0)) * (1.0 - position.y);' }));

    yield; const raft = new T.Group(), puff = put(skin((p) => { const a = Math.max(Math.hypot(p[0], p[2]) - RAFT + 0.12, 0), b = Math.max(Math.abs(p[1]) - 0.08, 0); return Math.hypot(a, b) - 0.12; }, [-0.5, -0.3, -0.5], [0.5, 0.3, 0.5], 0.045, (p) => { const far = Math.hypot(p[0], p[2]) / RAFT, a = clamp((p[1] - 0.1) * 9, 0, 1) * clamp((far - 0.55) * 2.4 + 0.35 * Math.sin(Math.atan2(p[2], p[0]) * 5), 0, 1); return Knead.mixed(p[1] > -0.02 ? tone.marsh : tone.pink, tone.toast, a * 0.8); }), Glow.clay({ grain: 0.05, scale: 20, rough: 0.9, rim: [0.3, 0.22, 0.2] }), raft);
    const hero = Knead.robot(); hero.root.scale.setScalar(0.68); hero.root.position.y = 0.19; raft.add(hero.root); scene.add(raft);
    const steam = Glow.cover(STEAM, { uTime: time }); steam.geometry = new T.PlaneGeometry(4.4, 3.4); Object.assign(steam.material, { transparent: true, premultipliedAlpha: true, depthTest: true, vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }' }); steam.position.set(0, 2.8, -0.4); steam.lookAt(...EYE); steam.renderOrder = 12; scene.add(steam);
    const flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), speeds = {}, move = Glow.cover(MOVE, { uImage: { value: null }, uFlow: { value: null }, uCells: { value: 1 }, uSize: { value: 1 }, uStep: { value: 0 }, uFresh: { value: 0 }, uPour: { value: [0, 0, 0, 0] } }); flat.add(move);
    return { view, scene, time, waves, maps, coffee, lumps, still: still.length, beads, home, crowns, spoon, jug, LIP, stream, raft, puff, hero, flat, eye, speeds, move };
  });

  // The cream is a picture. The graphics card moves it along the velocities of the grid.
  function carry(S, s, dt) {
    const g = S.flow, u = s.move.material.uniforms, { r } = s.view, tex = (s.speeds[g.n] ||= new T.DataTexture(new Float32Array(g.n * g.n * 4), g.n, g.n, T.RGBAFormat, T.FloatType)), a = tex.image.data;
    if (!S.cream) { const make = () => new T.WebGLRenderTarget(FINE, FINE, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false }); S.cream = [make(), make()]; S.clean = true; }
    for (let q = 0; q < g.rows.length; q += 2) for (let c = g.rows[q], end = g.rows[q + 1]; c <= end; c++) { a[c * 4] = g.u[c]; a[c * 4 + 1] = g.v[c]; }
    tex.needsUpdate = true; u.uImage.value = S.cream[0].texture; u.uFlow.value = tex; u.uCells.value = g.n; u.uSize.value = g.size; u.uStep.value = dt; u.uFresh.value = S.clean ? 1 + S.cups % 2 : 0; S.clean = false;
    u.uPour.value = S.pour ? [...S.pour, 0.15, Math.min(1, dt * 14)] : [0, 0, 0.1, 0];
    GL.now(() => { const clear = r.autoClear; r.autoClear = false; r.setRenderTarget(S.cream[1]); r.render(s.flat, s.eye); r.setRenderTarget(null); r.autoClear = clear; }); S.cream.reverse();
  }

  // ---------------------------------------------------------------- what happens
  let cells = 128; // in a row to begin with: half as many on a computer that is slow to move them
  // Every second cup comes without a leaf, for people who want to draw their own.
  function fill(S) {
    S.flow = flowOf(S.n); S.pond = { ...POND, h: new Float32Array(POND.n ** 2), s: new Float32Array(POND.n ** 2) }; S.drops = []; S.lumps = []; S.crowns = []; S.pour = null; S.clean = true;
    S.raft = { x: 1.0, z: 0.42, vx: 0, vz: 0, turn: -0.35, spin: 0, y: 0, tilt: [0, 0], fast: 0, look: 0, bonk: 0 };
  }
  function resize(S, n) {
    if (n === S.n) return; const old = S.flow, g = flowOf(n);
    for (let c = 0; c < n * n; c++) if (g.wet[c]) { const x = ((c % n) + 0.5 - n / 2) * g.size, z = (Math.floor(c / n) + 0.5 - n / 2) * g.size; g.u[c] = sample(old, old.u, x, z); g.v[c] = sample(old, old.v, x, z); }
    S.flow = g; S.n = n; S.steps = 0;
  }
  const dent = (S, x, z, reach, much) => { if (S.on.heights) around(S.pond, x, z, reach, (c, k) => { S.pond.s[c] += much * k; }); };
  // A thing that moves through the coffee takes the grid along, and piles the heights up in front of it.
  function plow(S, x, z, vx, vz, reach, grip, pile) {
    const { u, v } = S.flow, go = Math.hypot(vx, vz); if (S.on.grid) around(S.flow, x, z, reach, (c, k) => { u[c] += (vx - u[c]) * k * grip; v[c] += (vz - v[c]) * k * grip; });
    if (go > 0.1) for (const side of [1, -1]) dent(S, x + vx / go * reach * side, z + vz / go * reach * side, reach * 0.7, Math.min(go, 3) * pile * side);
  }

  // The sheet of a splash: what leaves the coffee first leaves it fastest. late = 0 at its rim and 1 at its foot.
  const RISE = 0.12; // seconds
  function leap(q, a, late, t) {
    const start = Math.min(t, RISE) * late, age = t - start, slow = 1 - 0.8 * start / RISE, tips = 0.8 + 0.2 * Math.cos(a * q.tips + q.turn), out = 0.16 + start * 0.8 + q.out * slow * age;
    let x = q.x + Math.cos(a) * out, z = q.z + Math.sin(a) * out; const far = Math.hypot(x, z), k = far > R ? R / far : 1; return [x * k, q.up * tips * slow * age - FALL / 2 * age * age, z * k];
  }
  const spray = (S, x, z, p, v, r) => { if (S.drops.length < DROPS) S.drops.push({ home: [x, z], p, v, r, rest: 0 }); };
  function plop(S, x, z) {
    dent(S, x, z, 0.19, -0.055); if (S.on.grid) around(S.flow, x, z, 0.2, (c, k) => { S.flow.source[c] += 20 * k; });
    S.later.push({ t: S.t + 0.34, x, z }); if (!S.on.drops) return;
    const q = { x, z, t: S.t, tips: 9 + Math.floor(Math.random() * 4), turn: Math.random() * TAU, out: 0.84, up: 2.45 }; S.crowns.push(q); if (S.crowns.length > 3) S.crowns.shift();
    for (let k = 0; k < q.tips; k++) { const a = (TAU * k - q.turn) / q.tips, r = 0.03 + 0.018 * Math.random(); spray(S, x, z, [x + Math.cos(a) * 0.16, LEVEL + 0.01, z + Math.sin(a) * 0.16], [Math.cos(a) * q.out, q.up, Math.sin(a) * q.out], r); }
    for (let k = 0; k < 22; k++) { const a = Math.random() * TAU, out = 0.4 + Math.random() * 1.3, up = 2.1 + Math.random() * 1.7; spray(S, x, z, [x + Math.cos(a) * 0.15, LEVEL + 0.02, z + Math.sin(a) * 0.15], [Math.cos(a) * out, up, Math.sin(a) * out], 0.01 + 0.014 * Math.random()); }
  }
  // The hole closes, and throws a thin column up in its middle.
  function spout(S, { x, z }) { dent(S, x, z, 0.1, 0.07); if (S.on.drops) for (let k = 0; k < 6; k++) spray(S, x, z, [x, LEVEL + 0.03, z], [(Math.random() - 0.5) * 0.16, 2.75 - k * 0.37, (Math.random() - 0.5) * 0.16], 0.052 - k * 0.004); }

  // The tool follows the pointer, but never faster than a hand could move it.
  function aim(S, x, z, down, dt) {
    const far = Math.hypot(x, z), k = Math.min(1, (R - 0.2) / far), gx = x * k, gz = z * k; if (!S.spot || (down && !S.down)) { S.spot = [gx, gz]; S.way = [0, 0]; }
    const dx = gx - S.spot[0], dz = gz - S.spot[1], len = Math.hypot(dx, dz) || 1, go = Math.min(len * (1 - Math.exp(-30 * dt)), 7 * dt) / len;
    S.spot[0] += dx * go; S.spot[1] += dz * go; S.way = [toward(S.way[0], dx * go / dt, 40, dt), toward(S.way[1], dz * go / dt, 40, dt)];
    if (down && !S.down && S.tool === 'sugar') { S.lumps.push({ p: [S.spot[0], LEVEL + 1.1, S.spot[1]], v: [0, 0, 0], a: Math.random() * 3 }); S.ready = S.t + 0.7; if (S.lumps.length > LUMPS - 1) S.lumps.shift(); }
    if (down && !S.down && S.near) S.grab = true;
    S.down = down; if (!down) S.grab = false;
  }

  function drift(S, dt) {
    const r = S.raft, g = S.flow, w = S.pond, e = 0.22, [x, z] = S.spot || [0, 0]; let u = 0, v = 0, turn = 0;
    for (const [a, b] of [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]]) { const p = sample(g, g.u, r.x + a, r.z + b), q = sample(g, g.v, r.x + a, r.z + b); u += p / 5; v += q / 5; turn += (a * q - b * p) / (4 * e * e); }
    // The grid carries the marshmallow, the slope of the heights slides and tips it, and the cup stops it.
    const gx = (sample(w, w.h, r.x + e, r.z) - sample(w, w.h, r.x - e, r.z)) / (2 * e), gz = (sample(w, w.h, r.x, r.z + e) - sample(w, w.h, r.x, r.z - e)) / (2 * e);
    if (S.grab) { r.vx = clamp((x - r.x) * 12, -4.5, 4.5); r.vz = clamp((z - r.z) * 12, -4.5, 4.5); } else { r.vx = toward(r.vx, u, 2.4, dt) - gx * 5 * dt; r.vz = toward(r.vz, v, 2.4, dt) - gz * 5 * dt; }
    r.x += r.vx * dt; r.z += r.vz * dt; r.spin = toward(r.spin, -turn, 4, dt); r.turn += r.spin * dt; r.push = [r.vx - u, r.vz - v];
    r.y = toward(r.y, sample(w, w.h, r.x, r.z) - (r.bonk > 0 ? 0.06 : 0), 14, dt); r.tilt = [gz, -gx].map((v, k) => toward(r.tilt[k], clamp(v * 1.2, -0.35, 0.35), 9, dt)); r.bonk -= dt;
    if (S.dip && !S.grab) { const dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz) || 1, need = RAFT + 0.1; if (d < need) { r.x += dx / d * (need - d); r.z += dz / d * (need - d); const go = (S.way[0] - r.vx) * dx / d + (S.way[1] - r.vz) * dz / d; if (go > 0) { r.vx += go * dx / d; r.vz += go * dz / d; } } }
    const far = Math.hypot(r.x, r.z), most = R - RAFT; if (far > most) { const nx = r.x / far, nz = r.z / far, out = r.vx * nx + r.vz * nz; r.x = nx * most; r.z = nz * most; if (out > 0) { r.vx -= nx * out * 1.4; r.vz -= nz * out * 1.4; if (out > 1) dent(S, nx * R * 0.92, nz * R * 0.92, 0.15, 0.012 * Math.min(out, 3)); } }
    r.fast = toward(r.fast, Math.hypot(r.vx, r.vz), 3, dt); let yaw = S.hold && S.spot && !S.grab ? Math.atan2(x - r.x, z - r.z) - r.turn : 0; yaw -= Math.round(yaw / TAU) * TAU; r.look = toward(r.look, clamp(yaw, -0.9, 0.9), 6, dt);
  }
  function fly(S, dt) {
    for (const q of S.later.filter((o) => o.t <= S.t)) spout(S, q); S.later = S.later.filter((o) => o.t > S.t); S.crowns = S.crowns.filter((o) => S.t - o.t < 0.7);
    const r = S.raft;
    for (const c of S.lumps) {
      c.v[1] = c.done ? toward(c.v[1], -0.5, 12, dt) : c.v[1] - FALL * dt; for (let k = 0; k < 3; k++) c.p[k] += c.v[k] * dt; if (!c.done) c.a += dt * 4;
      const dx = c.p[0] - r.x, dz = c.p[2] - r.z, d = Math.hypot(dx, dz) || 1; if (!c.hit && d < RAFT * 0.8 && c.p[1] < LEVEL + 1) { c.hit = true; c.v = [dx / d * 1.7, 2.1, dz / d * 1.7]; if (d < 0.1) c.v[0] = -Math.sign(r.x) * 1.7; r.bonk = 0.25; dent(S, r.x, r.z, 0.3, -0.03); }
      const far = Math.hypot(c.p[0], c.p[2]); if (far > R - 0.2 && !c.done) { c.p[0] *= (R - 0.2) / far; c.p[2] *= (R - 0.2) / far; } if (c.p[1] < LEVEL + 0.05 && !c.done) { c.done = true; plop(S, c.p[0], c.p[2]); }
    }
    S.lumps = S.lumps.filter((c) => c.p[1] > LEVEL - 0.35);
    for (const d of S.drops) {
      if (d.rest) { d.rest += dt; continue; } d.v[1] -= FALL * dt; for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; const far = Math.hypot(d.p[0], d.p[2]);
      if (far > R && d.p[1] < RIM && !d.out) { d.v[0] *= -0.2; d.v[2] *= -0.2; d.p[0] *= R / far; d.p[2] *= R / far; } if (far > R + 0.12) d.out = true;
      const floor = far < R + 0.12 ? LEVEL : far < 2.42 ? 0.1 + (far - 1.5) * 0.17 : 0; if (d.p[1] < floor && d.v[1] < 0) { if (d.out) { d.rest = dt; d.p[1] = floor; } else { d.gone = true; dent(S, d.p[0], d.p[2], 0.055, -d.r * 0.4); } }
    }
    S.drops = S.drops.filter((d) => !d.gone && d.rest < 7);
  }
  function advance(S, dt) {
    const [x, z] = S.spot || [0, 0]; S.tilt = toward(S.tilt, S.tool === 'cream' && S.down ? 1 : 0, 9, dt); S.pour = S.tool === 'cream' && S.down && S.tilt > 0.75 ? [x, z] : null; S.deep = toward(S.deep, S.tool === 'spoon' && S.down && !S.grab ? 1 : 0, 22, dt); S.dip = S.pour || S.deep > 0.5;
    S.due = Math.min(S.due + dt, 3 * STEP);
    while (S.due >= STEP - 1e-6) {
      S.due -= STEP; if (S.deep > 0.5) plow(S, x, z, ...S.way, 0.17, 0.75, 0.0014); const r = S.raft; if (r.push) plow(S, r.x, r.z, ...(S.grab ? r.push : r.push.map((v) => v * 0.7)), 0.3, S.grab ? 0.5 : 0.06, 0.0011);
      if (S.pour) { if (S.on.grid) around(S.flow, x, z, 0.16, (c, k) => { S.flow.source[c] += 4.2 * k; }); if (Math.random() < 0.35) dent(S, x, z, 0.07, -0.004); }
      if (S.on.grid) { const start = performance.now(); flow(S.flow); const ms = performance.now() - start; S.cost = S.steps++ < 9 ? ms : lerp(S.cost, ms, 0.05); } else for (const f of [S.flow.u, S.flow.v, S.flow.p, S.flow.source]) f.fill(0);
      for (let k = 0; k < STEP / TICK; k++) if (S.on.heights) ripple(S.pond); else { S.pond.h.fill(0); S.pond.s.fill(0); }
    }
    if (S.n > 64 && !S.picked && S.steps > 60 && S.cost > 4) { cells = 64; resize(S, 64); }
    fly(S, dt); drift(S, dt);
  }

  // ---------------------------------------------------------------- the panel
  const row = (y, h, keys, x = 8, wide = W - 16) => { const w = (wide - (keys.length - 1) * 8) / keys.length; return keys.map((key, k) => ({ key, x: x + k * (w + 8), y, w, h })); };
  const TOOLS = row(VIEW + 8, 46, ['spoon', 'cream', 'sugar', 'new']), LAYERS = row(VIEW + 62, 58, ['grid', 'heights', 'drops']), CELLS = row(VIEW + 128, 42, [32, 64, 128], 74, 252);
  const NAMES = { spoon: 'Stir', cream: 'Pour cream', sugar: 'Drop sugar', new: 'New cup', grid: ['Grid', 'moves the cream'], heights: ['Heights', 'make the ripples'], drops: ['Particles', 'make the splash'] };
  function press(S, m) {
    const b = [...TOOLS, ...LAYERS, ...CELLS].find((q) => inside(m, q)); if (!b) return;
    if (b.key === 'new') { S.cups++; fill(S); } else if (TOOLS.includes(b)) S.tool = b.key; else if (LAYERS.includes(b)) { S.on[b.key] = !S.on[b.key]; if (b.key === 'drops') S.drops = S.crowns = []; } else { S.picked = true; resize(S, b.key); }
  }
  function onCoffee(x, y) { const v = new T.Vector3(x / W * 2 - 1, 1 - y / VIEW * 2, 0.5).unproject(camera).sub(camera.position), k = (LEVEL - camera.position.y) / v.y; return [camera.position.x + v.x * k, camera.position.z + v.z * k]; }
  const onScreen = (x, y, z) => GL.toScreen([x, y, z], camera, 0, 0, W, VIEW);
  // Is the pointer on the robot or his marshmallow?
  function touches({ raft }, m) { const a = onScreen(raft.x, LEVEL + 0.1, raft.z), b = onScreen(raft.x, LEVEL + 0.8, raft.z), u = clamp((a[1] - m.y) / (a[1] - b[1]), 0, 1); return Math.hypot(m.x - lerp(a[0], b[0], u), m.y - lerp(a[1], b[1], u)) < lerp(46, 26, u); }
  function state({ on, tool }) {
    if (tool === 'cream') return on.grid ? [C.good, 'The grid carries the cream'] : [C.bad, 'No grid: it stays where it lands'];
    if (tool === 'sugar') return !on.drops ? [C.bad, 'No particles: nothing splashes'] : !on.heights ? [C.bad, 'No heights: the top stays flat'] : [C.good, 'Drops fly up, rings run out'];
    return on.grid && on.heights ? [C.good, 'Swirls and ripples'] : on.grid ? [C.bad, 'No heights: the top stays flat'] : on.heights ? [C.bad, 'No grid: the cream stays put'] : [C.bad, 'Nothing reaches the coffee'];
  }

  const up = T && new T.Vector3(0, 1, 0), way = T && new T.Vector3(), turn = T && new T.Quaternion(), size = T && new T.Vector3(), spot = T && new T.Vector3(), mat = T && new T.Matrix4(), bend = T && new T.Euler();
  function render(ctx, S, s) {
    const { h, n, rows, wet } = S.pond, d = s.waves.image.data, k = 0.5 / S.pond.size, r = S.raft, [x, z] = S.spot || [0.4, 0.4], hot = S.hold && !(S.near && (S.grab || !S.down)); s.time.value = S.t;
    for (let q = 0; q < rows.length; q += 2) for (let c = rows[q], end = rows[q + 1], e = c * 4; c <= end; c++, e += 4) { const here = h[c]; d[e] = here; d[e + 1] = ((wet[c + 1] ? h[c + 1] : here) - (wet[c - 1] ? h[c - 1] : here)) * k; d[e + 2] = ((wet[c + n] ? h[c + n] : here) - (wet[c - n] ? h[c - n] : here)) * k; }
    s.waves.needsUpdate = true; s.maps.uImage.value = S.cream[0].texture; s.coffee.material.uniforms.uRaft.value.set(r.x, r.z);

    const ride = S.grab ? 1 : clamp(r.fast * 1.1 - 0.15, 0, 1), sway = Math.sin(S.t * 7) * 0.3 * ride, lift = 0.16 + ride * 1.35, hit = Math.max(0, r.bonk) * 4;
    s.raft.position.set(r.x, LEVEL + 0.04 + r.y, r.z); s.raft.rotation.set(r.tilt[0], 0, r.tilt[1]); s.hero.root.rotation.y = s.puff.rotation.y = r.turn; s.hero.root.scale.set(0.68 + hit * 0.06, 0.68 - hit * 0.12, 0.68 + hit * 0.06);
    s.hero.pose({ t: S.t, wind: 0.3 + ride, look: [r.look, -0.12], blink: S.t % 3.4 < 0.1, squint: Math.max(ride * 0.4, hit), crouch: ride * 0.04 });
    s.hero.arms[0].rotation.z = -lift - sway; s.hero.arms[1].rotation.z = S.near && !S.grab ? 1.6 + 0.5 * Math.sin(S.t * 14) : lift - sway; // out to the sides, because his head hides a raised arm
    const dip = lerp(0.3, -0.03, ease(S.deep)); if (S.tool === 'spoon' && hot) { s.spoon.position.set(x, LEVEL + dip, z); s.spoon.rotation.set(0, -0.5, 0); } else { s.spoon.position.set(1.9, 0.36, 1.02); s.spoon.rotation.set(0.42, -2.2, 0); }
    // The jug turns round its lip, so the cream falls where the pointer is. Between two pours it makes way for the picture.
    s.jug.visible = S.tool === 'cream' && hot; const a = -0.12 - ease(S.tilt) * 0.95, yaw = -0.62, reach = s.LIP[0] * Math.cos(a) - s.LIP[1] * Math.sin(a), off = 1 - ease(S.tilt * 1.3); s.jug.rotation.set(0, yaw, a); s.jug.position.set(x - reach * Math.cos(yaw) - 0.42 * off, LEVEL + 0.86 + 0.25 * off - s.LIP[0] * Math.sin(a) - s.LIP[1] * Math.cos(a), z + reach * Math.sin(yaw) - 0.2 * off);
    s.stream.visible = Boolean(S.pour); s.stream.position.set(x, LEVEL - 0.01, z); s.stream.scale.set(1, 0.87, 1);

    let at = s.still; const lump = (p, b, big = 1) => { s.lumps.setMatrixAt(at++, mat.compose(spot.set(...p), turn.setFromEuler(bend.set(b * 0.8, b, 0)), size.setScalar(big))); }; for (const c of S.lumps) lump(c.p, c.a); if (S.tool === 'sugar' && hot && S.t > S.ready) lump([x, LEVEL + 1.1 + Math.sin(S.t * 3) * 0.03, z], S.t * 0.6, ease((S.t - S.ready) * 4)); s.lumps.count = at; s.lumps.instanceMatrix.needsUpdate = true;
    S.drops.forEach((q, i) => {
      const go = Math.hypot(...q.v), long = q.rest ? 1 : 1 + Math.min(go * 0.16, 0.9), thin = 1 / Math.sqrt(long), dry = q.rest ? Math.min(1, (7 - q.rest) * 2) * q.r : q.r;
      s.beads.setMatrixAt(i, q.rest ? mat.compose(spot.set(...q.p), turn.identity(), size.set(dry * 1.7, dry * 0.3, dry * 1.7)) : mat.compose(spot.set(...q.p), turn.setFromUnitVectors(up, way.set(...q.v).divideScalar(go || 1)), size.set(q.r * thin, q.r * long, q.r * thin))); s.home.setXY(i, ...q.home);
    });
    s.beads.count = S.drops.length; s.beads.instanceMatrix.needsUpdate = s.home.needsUpdate = true;
    s.crowns.forEach((m, i) => { const q = S.crowns[i]; m.visible = Boolean(q) && S.t > q.t; if (!m.visible) return; const p = m.geometry.attributes.position; for (let j = 0; j < WALL; j++) for (let c = 0; c < AROUND; c++) { const v = leap(q, c / AROUND * TAU, j / (WALL - 1), S.t - q.t); p.setXYZ(j * AROUND + c, v[0], LEVEL + Math.max(v[1], -0.03), v[2]); } p.needsUpdate = true; m.geometry.computeVertexNormals(); });
    s.view.draw(ctx, s.scene, camera, [0, 0, W, VIEW], { glow: 0.22, expose: 0.98, time: S.t });
  }
  function overlay(ctx, S, I) {
    const m = S.mine ? I?.mouse : null, hot = (b) => Boolean(m?.inside && inside(m, b)), [color, text] = state(S), box = S.n ** 3 * 41 / 1e6; pill(ctx, 10, 8, text, { size: 20, color }); ctx.fillStyle = C.bg; ctx.fillRect(0, VIEW, W, PANEL);
    TOOLS.forEach((b) => button(ctx, b, NAMES[b.key], { on: S.tool === b.key, tone: b.key === 'new' ? C.mute : C.yellow, size: 20, hot: hot(b) })); LAYERS.forEach((b) => button(ctx, b, NAMES[b.key], { on: S.on[b.key], tone: C.good, size: 23, hot: hot(b) }));
    CELLS.forEach((b) => button(ctx, b, String(b.key), { on: S.n === b.key, off: !S.on.grid, tone: C.info, size: 20, hot: hot(b) }));
    U.text(ctx, 'Cells', 14, VIEW + 156, C.mute, 20); U.text(ctx, S.on.grid ? `${Math.max(0.1, S.cost).toFixed(1)} ms` : 'off', 342, VIEW + 156, C.ink, 20); U.text(ctx, `as a 3D box ${box < 10 ? box.toFixed(1) : Math.round(box)} MB`, 626, VIEW + 156, C.mute, 20, 'right'); Knead.drawHand(ctx, S.hand);
  }

  // ---------------------------------------------------------------- the visitor who plays alone
  // A path is a line on the coffee and the time it takes. A key is a button.
  const line = (...p) => (u) => { const k = Math.min(p.length - 2, Math.floor(u * (p.length - 1))), f = u * (p.length - 1) - k; return [lerp(p[k][0], p[k + 1][0], f), lerp(p[k][1], p[k + 1][1], f)]; };
  const loop = (r, turns, start = 0) => (u) => { const a = start + u * turns * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }, stay = (x, z) => () => [x, z];
  const PULL = [line([-0.05, 1.35], [-0.05, -1.1]), 1.6]; // through three pours: a flower with the grid, and nothing at all without it
  const TOUR = [
    [line([0, 1.0], [0, -1.2]), 0.9], [loop(0.95, -1.7, 0.55), 2.6], 2.2, 'sugar', [stay(-0.5, -0.3), 0.15], 1.9, // all three at work
    'drops', [stay(0.5, -0.5), 0.15], 1.6, 'drops', 'heights', [stay(-0.3, 0.3), 0.15], 1.6, 'heights', // one at a time goes missing
    'new', 'cream', [stay(-0.05, -0.25), 1.9], [stay(-0.05, 0.38), 1.8], [stay(-0.05, 0.95), 1.2], 0.6, 'grid', 'spoon', PULL, 0.8, 'grid', PULL, 1,
    [line([-0.6, 1], [0.45, 0.7], [-0.6, 0.35], [0.5, 0], [-0.6, -0.35], [0.4, -0.6]), 3], 1.4,
    'new', 32, [line([0, 1.0], [0, -1.2]), 0.9], [loop(0.95, -1.7, 0.55), 2.6], 2, 128, 0.6, // and a coarse grid
  ];
  function direct(S, dt) {
    const h = S.hand, q = S.act; Knead.stepHand(h, dt, true); S.wait -= dt; S.hold = h.y < VIEW - 16;
    if (q?.path && h.u >= 1) {
      q.u = Math.min(1, q.u + dt / q.time); const at = q.path(ease(q.u)), p = onScreen(at[0], LEVEL, at[1]); Object.assign(h, { x: p[0], y: p[1], from: p, goal: p, down: true }); aim(S, ...at, true, dt); if (q.u >= 1) { S.act = null; S.wait = 0.15; } return;
    }
    if (S.hold) aim(S, ...onCoffee(h.x, h.y), false, dt); else S.down = false;
    if (q?.key && h.u >= 1) { h.down = true; if (!q.done) { press(S, { x: h.x, y: h.y }); q.done = true; S.wait = 0.15; } else if (S.wait < 0) S.act = null; return; }
    h.down = false; if (q || S.wait > 0) return; if (S.tour === TOUR.length) begin(S, false);
    const next = TOUR[S.tour++]; if (typeof next === 'number' && next < 5) { S.wait = next; return; }
    if (Array.isArray(next)) { const p = next[0](0); S.act = { path: next[0], time: next[1], u: 0 }; Knead.sendHand(h, ...onScreen(p[0], LEVEL, p[1]), S.tour > 2 ? 0.5 : 0.3); } else { const b = [...TOOLS, ...LAYERS, ...CELLS].find((o) => o.key === next); S.act = { key: next }; Knead.sendHand(h, b.x + b.w * 0.72, b.y + b.h * 0.6, 0.5); }
  }
  function begin(S, mine) { Object.assign(S, { on: { grid: true, heights: true, drops: true }, tool: 'spoon', act: null, spot: null, way: [0, 0], down: false, grab: false, near: false, hold: false, tilt: 0, deep: 0, due: 0, tour: 0, wait: 0, later: [], ready: 0, cups: 0, picked: false, n: cells, cost: 0, steps: 0, mine }); fill(S); }

  define('real-time-fluids', {
    h: H, fidelity: 'live-sim',
    modelNote: 'All three simulations run here. The grid moves a picture of the cream that is finer than the grid itself. The leaf in a new cup is drawn, not poured, and so is the thin sheet between the drops of a splash. The size of the 3D box uses the 41 bytes per cell that NVIDIA gave for the smoke in Hellgate: London. The milliseconds are the time this page needs for one step of the flat grid. Real coffee is thinner, and its cream sinks.',
    play: { controls: 'stir, pour, drop sugar, drag the robot', tap: 'Tap' },
    hint: 'Drag through the coffee to stir it, or drag the robot like a boat and let go. Pour cream, stop, and pour again in front of it: each pour pushes the last one back, as on a real latte. Pull the spoon through three of them and you get a flower. Then switch off the grid, the heights or the particles, and do the same again. Each of them can do one thing that the others cannot. Every second cup comes without a leaf, so that you can draw your own.',
    watch: 'The spoon pulls the cream leaf into swirls, which is the work of a grid of velocities. A lump of sugar makes loose drops and rings, which are particles and heights. When one of the three is switched off, only its part goes missing. Without the grid the spoon goes through three pours of cream and leaves them as they were, and with it the same stroke draws a flower. The steam is not simulated at all, because nobody can touch it. At the end the grid has 32 cells in a row instead of 128, and the picture on top still looks good.',
    params: [],
    init() { const S = { t: 0, hand: Knead.hand() }; begin(S, false); return S; },
    update(S, dt, P, I) {
      if (!T) return; dt = Math.min(dt, 1 / 30); S.t += dt; if (S.mine === I.auto) begin(S, !I.auto);
      if (S.mine) {
        const m = I.mouse, over = m.inside && m.y < VIEW; I.pinned = true; Knead.stepHand(S.hand, dt, false); S.near = over && S.tool === 'spoon' && (S.grab || touches(S, m)); if (m.clicked) { press(S, m); S.held = over; } if (!m.down) S.held = false;
        S.hold = over || S.held; if (S.hold) aim(S, ...onCoffee(m.x, Math.min(m.y, VIEW)), Boolean(S.held && m.down), dt); else S.down = S.grab = false;
      } else direct(S, dt);
      advance(S, dt); const s = S.cream && build(); if (s) carry(S, s, dt);
    },
    draw(ctx, S, P, w, h, I) {
      const s = T && build(); if (!s) { Knead.noGL(ctx, H); return; } if (!S.cream || S.clean) carry(S, s, 0); render(ctx, S, s); overlay(ctx, S, I);
      U.captions = [{ color: C.info, caption: S.n === 32 ? 'Only 1,024 cells, and still a good picture, because the cream on top is much finer. The small curls are gone.' : S.n === 64 ? '4,096 cells. Twice as many in each direction is four times the work. In a box it would be eight times.' : '16,384 cells, the finest grid here. As a flat sheet it is cheap. As a box it would have 128 times the cells.' }];
    },
    dispose(S) { S.cream?.forEach((t) => t.dispose()); },
  });
})();
