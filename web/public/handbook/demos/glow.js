// Shared pieces for demos lit in 3D: a floating-point picture with bloom and tone mapping, and two fast ways to
// draw many small lights, as sprites and as lines. A demo that uses them says "// needs: glow" in its header.
(() => {
  const { U, GL } = window.Demo;
  const { T } = GL;
  const KIND = 'glow';

  const NOISE = `
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; }`;
  const COVER = 'varying vec2 vAt; void main() { vAt = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }';

  // A picture that covers the view: a sky behind a scene (add it to the scene), or one step of an effect.
  function cover(fragmentShader, uniforms = {}) {
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: COVER, fragmentShader: `varying vec2 vAt; ${NOISE} ${fragmentShader}`, uniforms, depthWrite: false, depthTest: false }));
    mesh.frustumCulled = false; mesh.renderOrder = -10;
    return mesh;
  }

  // Bright parts spread into blurred copies of the picture, each half the size of the one before.
  const SHRINK = `uniform sampler2D uImage; uniform vec2 uPx; uniform float uFirst;
    vec3 at(float x, float y) { vec3 c = min(texture2D(uImage, vAt + vec2(x, y) * uPx).rgb, vec3(24.0)); if (uFirst < 0.5) return c; float top = max(c.r, max(c.g, c.b)); return c * top / (top + 0.5) / (1.0 + top); }
    void main() { vec3 c = at(0.0, 0.0) * 0.25 + (at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.125 + (at(-2.0, 0.0) + at(2.0, 0.0) + at(0.0, -2.0) + at(0.0, 2.0)) * 0.0625;
      gl_FragColor = vec4(uFirst > 0.5 ? c / max(1.0 - max(c.r, max(c.g, c.b)), 0.04) : c, 1.0); }`;
  const GROW = `uniform sampler2D uImage; uniform vec2 uPx;
    void main() { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(uImage, vAt + vec2(x, y) * uPx).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16.0 * 0.85, 0.0); }`;
  const FINISH = (grade) => `uniform sampler2D uImage, uBloom; uniform float uGlow, uExpose, uTime;
    ${grade}
    void main() {
      vec3 c = (texture2D(uImage, vAt).rgb + texture2D(uBloom, vAt).rgb * uGlow) * uExpose;
      c = grade(max(c, 0.0), vAt); c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
      gl_FragColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) + (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0, 1.0);
    }`;
  const PLAIN = 'vec3 grade(vec3 c, vec2 at) { vec2 q = at - 0.5; return c * (1.0 - dot(q, q) * 0.7); }';

  // Color comes multiplied by its alpha, so alpha 0 adds light and alpha 1 covers.
  const glass = { transparent: true, premultipliedAlpha: true, depthWrite: false, side: T?.DoubleSide };

  const flat = T && new T.Scene(), still = T && new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let quad, shrink, grow;
  function pass(r, material, to) { quad.material = material; r.setRenderTarget(to); r.render(flat, still); }

  // One view of one demo. draw() renders the scene, adds the glow and copies the result into the canvas.
  function view({ grade = PLAIN, levels = 5, samples = 4, shadows = false } = {}) {
    const r = T && GL.get(KIND);
    if (!r) return null;
    if (!quad) { quad = cover('void main() { gl_FragColor = vec4(1.0); }'); flat.add(quad); shrink = cover(SHRINK, { uImage: { value: null }, uPx: { value: new T.Vector2() }, uFirst: { value: 0 } }).material; grow = cover(GROW, { uImage: { value: null }, uPx: { value: new T.Vector2() } }).material; Object.assign(grow, glass); }
    const make = (depthBuffer, many) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer, samples: many });
    const main = make(true, samples), chain = Array.from({ length: levels }, () => make(false, 0));
    const last = cover(FINISH(grade), { uImage: { value: main.texture }, uBloom: { value: chain[0].texture }, uGlow: { value: 0.5 }, uExpose: { value: 1 }, uTime: { value: 0 } }).material;
    let sharp = 2, slow = 0, seen = 0;
    function draw(ctx, scene, camera, [x, y, w, h], { glow = 0.35, expose = 1, time = 0, extra } = {}) {
      // A slow computer gets a softer picture instead of a slower one.
      const now = performance.now(), gap = now - seen; seen = now;
      if (gap < 200) slow += ((gap > 21 ? 1 : 0) - slow) * 0.02;
      if (slow > 0.75 && sharp > 0.9) { sharp *= 0.8; slow = 0; }
      const d = Math.min(ctx.getTransform().a || 1, sharp), pw = Math.round(w * d), ph = Math.round(h * d);
      if (main.width !== pw || main.height !== ph) { main.setSize(pw, ph); chain.forEach((t, k) => t.setSize(Math.max(2, pw >> (k + 1)), Math.max(2, ph >> (k + 1)))); }
      if (camera.isPerspectiveCamera && !camera.view && Math.abs(camera.aspect - w / h) > 1e-3) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
      r.shadowMap.enabled = shadows; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NoToneMapping; r.autoClear = true;
      r.setClearColor(0x000000, 1); r.setRenderTarget(main); r.render(scene, camera);
      r.autoClear = false;
      chain.forEach((to, k) => { const from = k ? chain[k - 1] : main; shrink.uniforms.uImage.value = from.texture; shrink.uniforms.uPx.value.set(1 / from.width, 1 / from.height); shrink.uniforms.uFirst.value = k ? 0 : 1; pass(r, shrink, to); });
      for (let k = levels - 1; k > 0; k--) { grow.uniforms.uImage.value = chain[k].texture; grow.uniforms.uPx.value.set(1 / chain[k].width, 1 / chain[k].height); pass(r, grow, chain[k - 1]); }
      last.uniforms.uGlow.value = glow / levels * 2.2; last.uniforms.uExpose.value = expose; last.uniforms.uTime.value = time;
      for (const [name, value] of Object.entries(extra || {})) (last.uniforms[name] ||= { value }).value = value;
      r.setSize(pw, ph, false); r.setViewport(0, 0, pw, ph); pass(r, last, null);
      r.autoClear = true;
      ctx.drawImage(r.domElement, x, y, w, h);
    }
    return { r, draw };
  }

  // Small round or square lights that always face the camera. solid 0 adds light, solid 1 covers what is behind.
  const SPRITE_VERT = `varying vec2 vAt; varying vec4 vTint; varying vec2 vKind;
    void main() {
      vec4 a = instanceMatrix[0], k = instanceMatrix[2]; vTint = instanceMatrix[1]; vKind = k.xz; vAt = position.xy;
      vec4 v = viewMatrix * vec4(a.xyz, 1.0); float c = cos(k.y), s = sin(k.y); vec2 q = position.xy * vec2(1.0, k.w);
      v.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y) * a.w; gl_Position = projectionMatrix * v;
    }`;
  const SPRITE_FRAG = `${NOISE} varying vec2 vAt; varying vec4 vTint; varying vec2 vKind;
    void main() {
      float r = length(vAt), a = vKind.x < 0.5 ? pow(max(1.0 - r, 0.0), 2.4) : vKind.x < 1.5 ? smoothstep(1.0, 0.75, r) : vKind.x < 2.5 ? 1.0 : vKind.x < 3.5 ? smoothstep(1.0, 0.2, r + 0.5 * (noise(vAt * 2.3 + vTint.a * 7.0) - 0.5)) : smoothstep(0.16, 0.05, abs(r - 0.82));
      a *= vTint.a; if (a < 0.003) discard;
      gl_FragColor = vec4(vTint.rgb * a, a * vKind.y);
    }`;
  const DOT = { glow: 0, disc: 1, square: 2, puff: 3, ring: 4 };
  function sprites(max) {
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, ...glass }), max);
    mesh.frustumCulled = false; mesh.renderOrder = 10;
    let n = 0;
    mesh.begin = () => { n = 0; };
    mesh.put = (x, y, z, size, tint, alpha = 1, kind = 0, { turn = 0, solid = 0, tall = 1 } = {}) => {
      if (n >= max || alpha <= 0.003 || size <= 0) return;
      mesh.instanceMatrix.array.set([x, y, z, size, tint[0], tint[1], tint[2], alpha, kind, turn, solid, tall, 0, 0, 0, 1], n++ * 16);
    };
    mesh.end = () => { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; };
    return mesh;
  }

  // Lines with a width in pixels of the 640-wide canvas, soft at the edges.
  const LINE_VERT = `uniform vec2 uView; varying vec4 vTint; varying float vSide;
    void main() {
      vec4 a = projectionMatrix * viewMatrix * vec4(instanceMatrix[0].xyz, 1.0), b = projectionMatrix * viewMatrix * vec4(instanceMatrix[1].xyz, 1.0);
      vec2 way = (b.xy / b.w - a.xy / a.w) * uView; way /= max(length(way), 1e-4); vec4 p = position.x < 0.0 ? a : b;
      p.xy += (vec2(-way.y, way.x) * position.y + way * position.x * 0.5) * (instanceMatrix[0].w + 1.0) / uView * p.w; vSide = position.y; vTint = instanceMatrix[2]; vTint.a *= position.x < 0.0 ? 1.0 : instanceMatrix[1].w; gl_Position = p;
    }`;
  const LINE_FRAG = `varying vec4 vTint; varying float vSide; void main() { float a = (1.0 - vSide * vSide) * vTint.a; gl_FragColor = vec4(vTint.rgb * a, 0.0); }`;
  function lines(max, w, h) {
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, uniforms: { uView: { value: new T.Vector2(w, h) } }, ...glass }), max);
    mesh.frustumCulled = false; mesh.renderOrder = 9;
    let n = 0;
    mesh.begin = () => { n = 0; };
    mesh.put = (a, b, width, tint, alpha = 1, fade = 1) => {
      if (n >= max || alpha <= 0.003) return;
      mesh.instanceMatrix.array.set([a[0], a[1], a[2], width, b[0], b[1], b[2], fade, tint[0], tint[1], tint[2], alpha, 0, 0, 0, 1], n++ * 16);
    };
    mesh.end = () => { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; };
    return mesh;
  }

  // Shapes built in code and joined into one mesh. Every face carries its color and how much it glows.
  class Solid {
    data = { position: [], normal: [], color: [], glow: [] };
    at = [0, 0, 0]; turn = 0; middle = [0, 0, 0];
    // Moves what is drawn next: a place, and a turn round the vertical axis.
    move(x = 0, y = 0, z = 0, turn = 0) { this.at = [x, y, z]; this.turn = turn; return this; }
    push(p, n, tint, glow) {
      const c = Math.cos(this.turn), s = Math.sin(this.turn), spin = (v) => [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]];
      this.data.position.push(...spin(p).map((v, k) => v + this.at[k])); this.data.normal.push(...spin(n)); this.data.color.push(...tint); this.data.glow.push(glow);
    }
    // A flat face with any number of corners, turned away from `middle`.
    face(points, tint, glow = 0) {
      const [a, b, c] = points, u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]);
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const len = Math.hypot(...n) || 1;
      n = n.map((q) => q / len);
      const out = points.reduce((sum, p) => sum + n.reduce((q, w, k) => q + w * (p[k] - this.middle[k]), 0), 0) >= 0, list = out ? points : [...points].reverse(), up = out ? n : n.map((q) => -q);
      for (let k = 1; k < list.length - 1; k++) for (const p of [list[0], list[k], list[k + 1]]) this.push(p, up, tint, glow);
      return this;
    }
    // A box with its middle at (x, y, z), cut edges, and a top that can be smaller than its base.
    box(x, y, z, w, h, d, tint, { bevel = 0.03, glow = 0, top = 1, roof } = {}) {
      const half = [w / 2, h / 2, d / 2], e = Math.min(bevel, ...half.map((v) => v * 0.9)), was = this.middle; this.middle = [x, y, z];
      const p = (s, axis) => { const q = half.map((v, k) => s[k] * (k === axis ? v : v - e)), k = q[1] > 0 ? top : 1; return [x + q[0] * k, y + q[1], z + q[2] * k]; };
      const sign = (axis, one, two, a, b) => { const s = [0, 0, 0]; s[axis] = one; s[(axis + 1) % 3] = a; s[(axis + 2) % 3] = b ?? two; return s; };
      for (let axis = 0; axis < 3; axis++) for (const one of [1, -1]) {
        this.face([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => p(sign(axis, one, 0, a, b), axis)), axis === 1 && one > 0 && roof ? roof : tint, glow);
        if (e > 0) for (const a of [1, -1]) { const s = sign(axis, 1, 0, one, a), t = [...s]; t[axis] = -1; this.face([p(s, (axis + 1) % 3), p(t, (axis + 1) % 3), p(t, (axis + 2) % 3), p(s, (axis + 2) % 3)], tint, glow); }
      }
      if (e > 0) for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) this.face([0, 1, 2].map((k) => p([a, b, c], k)), tint, glow);
      this.middle = was; return this;
    }
    // A shape turned round the vertical axis: rings of [radius, height], from bottom to top. smooth rounds the shading.
    turned(rings, n, tint, { x = 0, z = 0, glow = 0, smooth = true, wobble = () => 1 } = {}) {
      const at = (k, i) => { const a = (k % n) / n * Math.PI * 2, r = rings[i][0] * wobble(k % n, i); return [x + Math.cos(a) * r, rings[i][1], z + Math.sin(a) * r]; };
      const paint = (i) => (Array.isArray(tint[0]) ? tint[Math.min(i, tint.length - 1)] : tint), was = this.middle;
      for (let i = 0; i < rings.length - 1; i++) {
        const [r0, y0] = rings[i], [r1, y1] = rings[i + 1], len = Math.hypot(r1 - r0, y1 - y0) || 1, normal = (k) => { const a = k / n * Math.PI * 2; return [Math.cos(a) * (y1 - y0) / len, (r0 - r1) / len, Math.sin(a) * (y1 - y0) / len]; };
        for (let k = 0; k < n; k++) {
          const ring = [[k, i], [k, i + 1], [k + 1, i + 1], [k + 1, i]];
          for (const three of [[0, 1, 2], [0, 2, 3]]) {
            const [a, b, c] = three.map((q) => at(...ring[q]));
            if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-6 || Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) < 1e-6 || Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) < 1e-6) continue;
            if (smooth) three.forEach((q, j) => this.push([a, b, c][j], normal(ring[q][0]), paint(i), glow));
            else { this.middle = [x, y1 >= y0 ? (y0 + y1) / 2 - (r0 - r1) : y0 + 1, z]; this.face([a, b, c], paint(i), glow); }
          }
        }
      }
      this.middle = was; return this;
    }
    // A tube along the horizontal axis: rings of [x, y, z, half height, half width]. paint(height from -1 to 1, ring) gives the color.
    tube(rings, n, paint) {
      const at = (j, k) => { const [x, y, z, h, w] = rings[j], a = (k + 0.5) / n * Math.PI * 2; return [x, y + Math.sin(a) * h, z + Math.cos(a) * w]; }, was = this.middle;
      for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < n; k++) { const a = rings[j], b = rings[j + 1]; this.middle = [0, 1, 2].map((q) => (a[q] + b[q]) / 2); this.face([at(j, k), at(j, k + 1), at(j + 1, k + 1), at(j + 1, k)], paint(Math.sin((k + 1) / n * Math.PI * 2), j)); }
      this.middle = was; return this;
    }
    build() {
      const geometry = new T.BufferGeometry();
      for (const [name, list] of Object.entries(this.data)) geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(list), name === 'glow' ? 1 : 3));
      return geometry;
    }
  }

  // Matte material for Solid shapes: grain that stays on the world, light round the edges, and faces that glow.
  // uniforms.uShine scales the glow and uniforms.uRim is the color of the light from behind. `color` is a line of shader
  // that may change diffuseColor. It knows vSpot, the place in the world, and vOwn, the place on the shape.
  function clay({ rough = 0.9, metal = 0, grain = 0.22, scale = 6, rim = [0.1, 0.14, 0.3], shine = 1, vertex = '', color = '', uniforms = {}, ...rest } = {}) {
    const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, ...rest });
    // Keep grain and scale as uniforms so clay materials with different finishes share one compiled PBR shader.
    material.uniforms = { uShine: { value: shine }, uRim: { value: new T.Vector3(...rim) }, uClayGrain: { value: grain }, uClayScale: { value: scale }, ...uniforms };
    const names = Object.entries(material.uniforms).map(([name, { value }]) => `uniform ${typeof value === 'number' ? 'float' : value.isVector3 ? 'vec3' : value.isVector2 ? 'vec2' : 'vec4'} ${name};`).join(' ');
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, material.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nattribute float glow; varying float vGlow; varying vec3 vSpot, vOwn; ${names}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = glow; vOwn = position; ${vertex}\nvec4 spot = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nspot = instanceMatrix * spot;\n#endif\nvSpot = (modelMatrix * spot).xyz;`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vGlow; varying vec3 vSpot, vOwn; ${names} ${NOISE.replaceAll('hash', 'hash2').replaceAll('noise(', 'noise2(')}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec2 grainAt = vSpot.xz * uClayScale + vSpot.y * (uClayScale * 1.37); diffuseColor.rgb *= 1.0 + uClayGrain * (noise2(grainAt) + noise2(grainAt * 3.7) - 1.0); ${color}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uShine + uRim * pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);');
    };
    material.customProgramCacheKey = () => names + vertex + color;
    return material;
  }

  // '#rrggbb' as light: linear, and brighter than white when asked.
  const light = (hex, power = 1) => [1, 3, 5].map((k) => (parseInt(hex.slice(k, k + 2), 16) / 255) ** 2.2 * power);

  // A readable label over a picture. Returns its width.
  function pill(ctx, x, y, text, { color, align = 'left', size = 16, fill = U.C.bg + 'cc', ink = U.C.ink } = {}) {
    ctx.font = U.font(size, 600);
    const tall = size * 1.9, dot = color ? 18 : 0, w = ctx.measureText(text).width + 24 + dot, left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(left, y, w, tall, tall / 2); ctx.fill();
    if (color) U.circle(ctx, left + 16, y + tall / 2, 5, color);
    ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, left + 12 + dot, y + tall / 2 + size * 0.36);
    return w;
  }

  window.Demo.Glow = { NOISE, DOT, cover, view, sprites, lines, Solid, clay, light, pill };
})();
