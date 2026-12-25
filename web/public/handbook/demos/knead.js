// needs: glow
// Shared pieces for demos with soft bodies: a skin without seams around any distance function, short fur, and the
// buttons and the drawn hand of the self-playing visitor. A demo that uses them says "// needs: knead" in its header.
(() => {
  const { U, GL, Glow } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL, TAU = Math.PI * 2;

  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
  const mixed = (a, b, u) => a.map((v, k) => lerp(v, b[k], clamp(u, 0, 1)));

  // ---- distance functions: how far a point is from a shape, negative inside
  const ball = (p, x, y, z, r) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) - r;
  const egg = (p, x, y, z, a, b, c) => { const u = (p[0] - x) / a, v = (p[1] - y) / b, w = (p[2] - z) / c, k = Math.hypot(u, v, w); return (k - 1) * Math.min(a, b, c); };
  function stick(p, a, b, ra, rb) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2];
    const u = clamp((x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    return Math.hypot(x - dx * u, y - dy * u, z - dz * u) - lerp(ra, rb, u);
  }
  const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

  // Surface nets: one vertex in every cell the surface crosses, one square for every edge it crosses.
  // paint(p, normal) gives the color of a point, and more = { name: (p) => number } adds attributes of its own.
  function skin(shape, lo, hi, step, paint, more = {}) {
    const [nx, ny, nz] = lo.map((v, k) => Math.ceil((hi[k] - v) / step) + 1), field = new Float32Array(nx * ny * nz), cell = new Int32Array(field.length).fill(-1);
    const spots = [], index = [], jump = [1, nx, nx * ny];
    for (let k = 0, q = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[q++] = shape([lo[0] + i * step, lo[1] + j * step, lo[2] + k * step]);
    const v = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const at = i + nx * (j + ny * k); let inside = 0;
      for (let c = 0; c < 8; c++) { v[c] = field[at + (c & 1) + ((c >> 1) & 1) * jump[1] + (c >> 2) * jump[2]]; if (v[c] < 0) inside++; }
      if (!inside || inside === 8) continue;
      let hits = 0, x = 0, y = 0, z = 0;
      for (let a = 0; a < 8; a++) for (let bit = 1; bit < 8; bit <<= 1) {
        const b = a | bit; if (b === a || v[a] < 0 === v[b] < 0) continue;
        const u = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, u); y += lerp((a >> 1) & 1, (b >> 1) & 1, u); z += lerp(a >> 2, b >> 2, u); hits++;
      }
      cell[at] = spots.length; spots.push([lo[0] + (i + x / hits) * step, lo[1] + (j + y / hits) * step, lo[2] + (k + z / hits) * step]);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const at = i + nx * (j + ny * k), here = field[at] < 0;
      for (let axis = 0; axis < 3; axis++) {
        if (here === field[at + jump[axis]] < 0) continue;
        const u = jump[(axis + 1) % 3], w = jump[(axis + 2) % 3], a = cell[at], b = cell[at - u], c = cell[at - u - w], d = cell[at - w];
        if (here) index.push(a, b, c, a, c, d); else index.push(a, c, b, a, d, c);
      }
    }
    const e = step * 0.4, normal = spots.map((p) => { const g = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return shape(a) - shape(b); }), len = Math.hypot(...g) || 1; return g.map((n) => n / len); });
    const geometry = new T.BufferGeometry(), put = (name, list, size) => geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(list), size));
    put('position', spots.flat(), 3); put('normal', normal.flat(), 3); put('color', spots.flatMap((p, k) => paint(p, normal[k])), 3); put('glow', spots.map(() => 0), 1);
    for (const [name, value] of Object.entries(more)) put(name, spots.map(value), 1);
    geometry.setIndex(index); return geometry;
  }

  // Fur: the same skin drawn many times, each a little further out, with most of it cut away.
  // head is GLSL before main, bend is GLSL that moves `transformed` before the hairs grow.
  function fluffy(geometry, { long = 0.05, fine = 34, comb = [0, -0.5, 0], shells = 14, head = '', bend = '', uniforms = {}, rim = [0.3, 0.22, 0.15] } = {}) {
    const material = Glow.clay({ grain: 0.1, scale: 9, rough: 1, shine: 0, rim, uniforms: { uLong: { value: long }, uFine: { value: fine }, uComb: { value: new T.Vector3(...comb) }, ...uniforms },
      vertex: `float layer = float(gl_InstanceID) / ${shells.toFixed(1)}; vGlow = layer; ${bend} transformed += (normal + uComb * layer * layer) * layer * uLong;`,
      color: `{ vec3 c = mat3(0.80, 0.36, -0.48, -0.60, 0.48, -0.64, 0.0, 0.80, 0.60) * vOwn * uFine, id = floor(c); float tall = 0.35 + 0.65 * hash2(id.xy + id.z * 17.3); vec3 off = vec3(hash2(id.yz + id.x * 3.1), hash2(id.zx + id.y * 5.7), hash2(id.xy + id.z * 7.9)) - 0.5;
        if (vGlow > 0.01 && length(fract(c) - 0.5 - off * 0.5) > 0.56 * (1.0 - vGlow / tall)) discard; diffuseColor.rgb *= vGlow > 0.01 ? mix(0.62, 1.18, vGlow) * (0.88 + 0.24 * hash2(id.xz + id.y)) : 0.62; }` });
    if (head) { const before = material.onBeforeCompile; material.onBeforeCompile = (shader) => { before(shader); shader.vertexShader = shader.vertexShader.replace('void main() {', `${head}\nvoid main() {`); }; material.customProgramCacheKey = () => head + bend + shells + rim; }
    const mesh = new T.InstancedMesh(geometry, material, shells), one = new T.Matrix4(); for (let k = 0; k < shells; k++) mesh.setMatrixAt(k, one);
    mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
  }

  // ---- small parts for a Glow.Solid
  const orb = (s, x, y, z, r, c, g = 0, n = 14, tall = 1) => s.move(x, y, z).turned([-1, -0.85, -0.5, 0, 0.5, 0.85, 1].map((u) => [Math.sqrt(1 - u * u) * r, u * r * tall]), n, c, { glow: g }).move();
  // A flat thing with a round edge that faces +z. rim(angle) gives the distance from the middle, rings are [scale, z, color].
  function slab(s, rim, rings, n = 44, { x = 0, y = 0, glow = 0 } = {}) {
    const at = (k, [q, z]) => { const a = k / n * TAU, r = rim(a) * q; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z]; }, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
    for (let j = 0; j + 1 < rings.length; j++) {
      const dz = rings[j + 1][1] - rings[j][1], dr = (rings[j + 1][0] - rings[j][0]) * 0.4, up = (k) => { const a = k / n * TAU; return unit([Math.cos(a) * dz, Math.sin(a) * dz, -dr]); };
      for (let k = 0; k < n; k++) { const q = [[k, j], [k + 1, j], [k + 1, j + 1], [k, j], [k + 1, j + 1], [k, j + 1]]; for (const [a, b] of q) s.push(at(a, rings[b]), Math.abs(dz) < 1e-5 ? [0, 0, dr > 0 ? -1 : 1] : up(a), rings[b][2], glow); }
    }
    return s;
  }

  // ---- our robot as a solid figure, one unit tall, with its feet at zero and its face toward +z
  const block = (p, x, y, z, a, b, c, r) => { const u = Math.max(Math.abs(p[0] - x) - a + r, 0), v = Math.max(Math.abs(p[1] - y) - b + r, 0), w = Math.max(Math.abs(p[2] - z) - c + r, 0); return Math.hypot(u, v, w) - r; };
  function robot({ tint = C.info, cape = '#d8322c' } = {}) {
    const { light } = Glow, body = light(tint), pale = light('#f4efe2'), dark = light('#16222e'), red = light(cape), gold = light('#ffd257'), eye = light('#eafcff');
    const paint = Glow.clay({ grain: 0.05, scale: 24, rough: 0.42, rim: [0.16, 0.22, 0.26] }), root = new T.Group(), torso = new T.Group(), head = new T.Group(); root.add(torso); torso.add(head); head.position.y = 0.55;
    const mesh = (geometry, parent) => { const m = new T.Mesh(geometry, paint); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const soft = (shape, size, tone, step = 0.035) => skin(shape, size.map((v) => -v), size, step, typeof tone === 'function' ? tone : () => tone);
    const orb = (s, x, y, z, r, tone, glow = 0) => s.move(x, y, z).turned([[0, -r], [r * 0.7, -r * 0.7], [r, 0], [r * 0.7, r * 0.7], [0, r]], 12, tone, { glow }).move();
    const skull = mesh(soft((p) => block(p, 0, 0, 0, 0.27, 0.205, 0.2, 0.075), [0.36, 0.3, 0.3], body), head); skull.position.y = 0.2;
    const face = new Glow.Solid(); face.box(0, 0.2, 0.195, 0.4, 0.27, 0.035, dark, { bevel: 0.016 }); for (const q of [-1, 1]) orb(face, q * 0.28, 0.2, 0, 0.07, pale); face.box(0, 0.44, 0, 0.018, 0.09, 0.018, dark, { bevel: 0.004 }); orb(face, 0, 0.5, 0, 0.034, gold, 0.6); mesh(face.build(), head);
    const eyes = [-1, 1].map((q) => { const s = new Glow.Solid(); s.box(0, 0, 0, 0.062, 0.13, 0.02, eye, { bevel: 0.008, glow: 1.5 }); const m = mesh(s.build(), head); m.position.set(q * 0.085, 0.2, 0.213); return m; });
    const chest = mesh(soft((p) => melt(block(p, 0, 0.05, 0, 0.145, 0.12, 0.11, 0.06), block(p, 0, -0.12, 0, 0.115, 0.07, 0.095, 0.05), 0.02), [0.22, 0.28, 0.2], (p) => (p[1] < -0.055 && p[1] > -0.1 ? dark : body), 0.03), torso); chest.position.y = 0.4;
    const badge = new Glow.Solid(); badge.box(0, 0.47, 0.112, 0.13, 0.13, 0.02, red, { bevel: 0.028 }); badge.middle = [0, 0.47, 0]; for (const part of [[[0.018, 0.045], [-0.03, -0.006], [0.0, -0.006]], [[-0.018, -0.045], [0.03, 0.006], [0.0, 0.006]]]) badge.face(part.map(([x, y]) => [x, 0.47 + y, 0.126]), gold, 0.7); mesh(badge.build(), torso);
    const limb = (long, end, foot) => soft((p) => { const a = stick(p, [0, 0, 0], [0, -long, 0], 0.052, 0.046); return Math.min(a, foot ? block(p, 0, -long - 0.02, 0.03, 0.066, 0.045, 0.1, 0.035) : ball(p, 0, -long - 0.02, 0, 0.066)); }, [0.14, long + 0.14, 0.17], (p) => (p[1] < -long + (foot ? 0.03 : 0.045) ? end : body), 0.028);
    const armShape = limb(0.17, pale, false), legShape = limb(0.17, pale, true);
    const arms = [-1, 1].map((q) => { const m = mesh(armShape, torso); m.position.set(q * 0.185, 0.5, 0); return m; }), legs = [-1, 1].map((q) => { const m = mesh(legShape, root); m.position.set(q * 0.075, 0.235, 0); return m; });
    // The cape is a small sheet that is bent again for every picture.
    const NX = 6, NY = 8, sheet = new T.PlaneGeometry(1, 1, NX, NY), cloth = new T.Mesh(sheet, new T.MeshStandardMaterial({ color: cape, roughness: 0.75, side: T.DoubleSide })); cloth.castShadow = true; cloth.frustumCulled = false; torso.add(cloth);
    // walk = how far through a step, run = how much of it shows, wind = how far the cape flies back, arm = [left, right] lift in radians
    function pose({ t = 0, walk = 0, run = 0, wind = 0.3, arm = [0, 0], look = [0, 0], blink = false, squint = 0, crouch = 0, swim = 0 } = {}) {
      const step = Math.sin(walk); legs[0].rotation.x = step * 0.85 * run; legs[1].rotation.x = -step * 0.85 * run; arms[0].rotation.set(-step * 0.7 * run - arm[0], 0, -0.16); arms[1].rotation.set(step * 0.7 * run - arm[1], 0, 0.16);
      torso.position.y = Math.abs(Math.cos(walk)) * 0.035 * run + Math.sin(t * 2.4) * 0.006 - crouch; torso.rotation.x = 0.1 * run + swim; head.rotation.set(look[1] - 0.05 * run, look[0], Math.sin(t * 1.3) * 0.03);
      eyes.forEach((e) => { e.scale.y = blink ? 0.12 : 1 - 0.65 * squint; });
      const p = sheet.attributes.position; for (let j = 0, k = 0; j <= NY; j++) for (let i = 0; i <= NX; i++, k++) { const v = j / NY, u = i / NX - 0.5, fly = wind * v, wave = Math.sin(t * 9 - v * 5 + u * 2) * 0.035 * v * (0.35 + wind); p.setXYZ(k, u * lerp(0.24, 0.44, v), 0.55 - v * 0.44 * Math.cos(fly * 1.35) + wave * 0.5, -0.115 - v * 0.44 * Math.sin(fly * 1.35) - 0.05 * v * (1 - 4 * u * u) + wave); } p.needsUpdate = true; sheet.computeVertexNormals();
    }
    pose(); return { root, torso, head, arms, legs, cloth, pose };
  }

  // ---- the panel under a picture
  const inside = (m, b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h;
  function box(ctx, { x, y, w, h }, fill, stroke, width = 1.5, r = 12) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); ctx.lineWidth = 1; }
  }
  // text = one line or two. on = chosen, off = cannot be pressed.
  function button(ctx, b, text, { on = false, off = false, tone = C.ink, size = 17, hot = false } = {}) {
    const lines = [text].flat(); box(ctx, b, on ? tone : hot && !off ? C.grid : C.bg2, on ? null : off ? C.line : tone);
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    lines.forEach((line, k) => {
      const big = k ? size - 3 : size; ctx.font = U.font(big, 600); const wide = ctx.measureText(line).width, fits = Math.min(1, (b.w - 14) / wide);
      ctx.font = U.font(big * fits, 600); ctx.fillStyle = on ? C.bg : off ? C.mute : C.ink;
      ctx.fillText(line, b.x + b.w / 2, b.y + b.h / 2 + big * 0.36 + (lines.length > 1 ? (k ? size * 0.62 : -size * 0.62) : 0));
    });
  }

  // The hand that plays when nobody does. It moves to a place, and presses there: hand.to(x, y, seconds), hand.down.
  function hand() { return { x: 320, y: 300, from: [320, 300], goal: [320, 300], u: 1, time: 1, down: false, show: 0 }; }
  function sendHand(h, x, y, time = 0.6) { h.from = [h.x, h.y]; h.goal = [x, y]; h.u = 0; h.time = time; }
  function stepHand(h, dt, live) { h.show = toward(h.show, live ? 1 : 0, 8, dt); h.u = Math.min(1, h.u + dt / h.time); const e = ease(h.u); h.x = lerp(h.from[0], h.goal[0], e); h.y = lerp(h.from[1], h.goal[1], e) - Math.sin(e * Math.PI) * 14; }
  function drawHand(ctx, h) {
    if (h.show < 0.02) return; ctx.save(); ctx.globalAlpha = h.show; ctx.translate(h.x, h.y); ctx.scale(h.down ? 0.88 : 1, h.down ? 0.88 : 1);
    if (h.down) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 25); ctx.lineTo(6.5, 19); ctx.lineTo(11, 29); ctx.lineTo(15.5, 27); ctx.lineTo(11, 17.5); ctx.lineTo(19, 17); ctx.closePath();
    ctx.fillStyle = C.ink; ctx.strokeStyle = C.bg; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fill(); ctx.restore();
  }
  function noGL(ctx, h) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', U.W / 2, h / 2, C.bad, 12, 'center'); }

  window.Demo.Knead = { ease, toward, mixed, ball, egg, stick, melt, block, skin, fluffy, orb, slab, robot, inside, box, button, hand, sendHand, stepHand, drawHand, noGL };
})();
