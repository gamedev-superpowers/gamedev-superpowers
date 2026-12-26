// Text people can read. A game on a television tells you, in one short line, which balloon to fly to. All the names are
// four letters long, so nothing but reading helps. Up close the line is fine. From the sofa it is not, and when snow
// comes up behind white letters it is gone again. The remote changes the letters, their backing and your seat.
(() => {
  const { U, GL, define } = window.Demo;
  const { C, clamp, lerp } = U;
  const { T } = GL;
  const W = U.W, H = 520;
  const ease = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };
  const toward = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

  // ---------------------------------------------------------------- the television, the seats and the text on it
  const TV = { x: W / 2, y: 206, wide: 1.383, tall: 0.778 }, FOCAL = 1042, SOFA = 3, CLOSE = 1.5; // meters, and pixels for one meter at one meter
  const SIZES = [14, 20, 26, 36, 52], ASKED = 26, RATIO = 4.5; // body height on a 1080p console and contrast, from the Xbox guidelines
  const SHADE = { box: 0.86 }; // how dark the box is
  const LINE_Y = 850;
  const screenOf = (away) => { const w = FOCAL * TV.wide / away; return { x: TV.x - w / 2, y: TV.y - w * 9 / 32, w, h: w * 9 / 16, k: w / 1920 }; };
  // Letters are sized by the distance from the bottom of a p to the top of a b, because fonts differ.
  let bodyRatio = 0;
  function fontFor(ctx, body) {
    if (!bodyRatio || !document.fonts?.check?.(U.font(100, 650))) { ctx.font = U.font(100, 650); const m = ctx.measureText('bp'); bodyRatio = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100 || 0.93; }
    return U.font(body / bodyRatio, 650);
  }
  const luminance = (r, g, b) => { const [x, y, z] = [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };

  // ---------------------------------------------------------------- the names, all four letters long
  const NAMES = ['moon', 'star', 'fish', 'tree', 'boat', 'bell', 'duck'];
  const DRAW = {
    moon: (c) => { c.arc(-4, 0, 42, 0.915, -0.915); c.arc(17, 0, 33.6, -1.433, 1.433, true); },
    star: (c) => { for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 18 : 44; c.lineTo(Math.cos(a) * r, Math.sin(a) * r + 3); } },
    fish: (c) => { c.moveTo(-42, 0); c.quadraticCurveTo(-12, -34, 20, -3); c.lineTo(44, -25); c.lineTo(37, 0); c.lineTo(44, 25); c.lineTo(20, 3); c.quadraticCurveTo(-12, 34, -42, 0); },
    tree: (c) => { c.moveTo(0, -46); c.lineTo(22, -14); c.lineTo(12, -14); c.lineTo(33, 14); c.lineTo(7, 14); c.lineTo(7, 42); c.lineTo(-7, 42); c.lineTo(-7, 14); c.lineTo(-33, 14); c.lineTo(-12, -14); c.lineTo(-22, -14); },
    boat: (c) => { c.moveTo(-42, 14); c.lineTo(42, 14); c.lineTo(28, 36); c.lineTo(-28, 36); c.closePath(); c.moveTo(-3, 7); c.lineTo(-3, -42); c.lineTo(-34, 7); c.closePath(); c.moveTo(5, 7); c.lineTo(5, -30); c.lineTo(28, 7); },
    bell: (c) => { c.moveTo(-36, 24); c.quadraticCurveTo(-24, 14, -24, -8); c.quadraticCurveTo(-22, -34, 0, -36); c.quadraticCurveTo(22, -34, 24, -8); c.quadraticCurveTo(24, 14, 36, 24); c.closePath(); c.moveTo(11, 32); c.arc(0, 32, 10, 0, Math.PI); },
    duck: (c) => { c.moveTo(-44, 0); c.quadraticCurveTo(-22, 8, -6, 0); c.quadraticCurveTo(-1, -6, 2, -12); c.quadraticCurveTo(-3, -38, 17, -39); c.quadraticCurveTo(33, -39, 33, -26); c.lineTo(47, -20); c.lineTo(31, -14); c.quadraticCurveTo(28, -8, 28, 0); c.quadraticCurveTo(30, 32, -8, 32); c.quadraticCurveTo(-38, 32, -44, 0); },
  };

  // ---------------------------------------------------------------- shaders: the game on the television
  const NOISE = `
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
  const GAME = `
    uniform float uTime, uWay, uSnow; ${NOISE}
    const vec3 SUN = vec3(-0.42, 0.40, -0.81);
    vec3 fogTint() { return mix(vec3(0.33, 0.20, 0.32), vec3(0.90, 0.94, 0.98), uSnow); }
    vec3 heaven(vec3 d) {
      float h = clamp(d.y * 1.7, 0.0, 1.0), s = max(dot(d, normalize(SUN)), 0.0);
      vec3 dusk = mix(mix(vec3(0.98, 0.50, 0.26), vec3(0.50, 0.22, 0.38), smoothstep(0.0, 0.26, h)), vec3(0.07, 0.08, 0.24), smoothstep(0.18, 0.95, h)); dusk += vec3(1.0, 0.55, 0.2) * (pow(s, 500.0) * 2.0 + pow(s, 14.0) * 0.35);
      vec3 day = mix(vec3(1.0, 0.975, 0.94), vec3(0.55, 0.76, 0.94), smoothstep(0.02, 0.9, h)); day += vec3(1.0, 0.9, 0.7) * pow(s, 60.0) * 0.4;
      return mix(dusk, day, uSnow);
    }
    float ground(vec2 p) {
      float bend = sin(p.y * 0.021) * 7.0 + sin(p.y * 0.047) * 3.0, away = abs(p.x - bend * smoothstep(0.0, 30.0, abs(p.x)) );
      float wall = smoothstep(7.0, 62.0, away), ridge = 1.0 - abs(noise(p * 0.045) * 2.0 - 1.0);
      return wall * (9.0 + 30.0 * ridge * ridge) + noise(p * 0.16) * 2.2 * smoothstep(3.0, 16.0, away) - 1.6 * (1.0 - smoothstep(3.0, 9.0, away));
    }`;
  const LAND_VERT = `${GAME} varying vec3 vAt; varying float vDeep;
    void main() { vec3 p = position; float cell = 2.6; p.z += mod(uWay, cell); vec2 w = vec2(p.x, p.z - uWay); w.y = floor(w.y / cell + 0.5) * cell; p.y = ground(w); vAt = p; vec4 v = viewMatrix * vec4(p, 1.0); vDeep = -v.z; gl_Position = projectionMatrix * v; }`;
  const LAND_FRAG = `${GAME} varying vec3 vAt; varying float vDeep;
    void main() {
      vec3 n = cross(dFdx(vAt), dFdy(vAt)); n = length(n) > 1e-7 ? normalize(n) : vec3(0.0, 1.0, 0.0); if (n.y < 0.0) n = -n;
      float sun = max(dot(n, normalize(SUN)), 0.0), high = smoothstep(4.0, 26.0, vAt.y), steep = clamp(1.0 - n.y, 0.0, 1.0);
      vec3 dusk = mix(mix(vec3(0.045, 0.125, 0.125), vec3(0.075, 0.105, 0.155), high), vec3(0.13, 0.10, 0.17), smoothstep(0.25, 0.6, steep)); dusk = dusk * (0.75 + 0.35 * n.y) + vec3(0.95, 0.40, 0.16) * sun * (0.10 + 0.35 * high);
      vec3 snow = mix(vec3(0.985, 0.99, 1.0), vec3(0.52, 0.60, 0.72), smoothstep(0.42, 0.8, steep)); snow *= mix(vec3(0.80, 0.88, 0.98), vec3(1.02, 1.0, 0.97), clamp(sun * 1.5 + n.y * 0.35, 0.0, 1.0));
      vec3 color = mix(dusk, snow, clamp(uSnow * 1.6 - 0.6 * noise(vAt.xz * 0.05), 0.0, 1.0));
      if (vAt.y < -0.62) { float wave = noise(vec2(vAt.x * 0.9, (vAt.z - uWay) * 0.28 + uTime)); color = mix(heaven(normalize(vec3(0.0, 0.16 + wave * 0.2, -1.0))) * 0.8, vec3(0.93, 0.96, 0.99), uSnow * 0.85) * (0.86 + 0.2 * wave); }
      gl_FragColor = vec4(mix(color, fogTint(), 1.0 - exp(-pow(vDeep / 105.0, 1.7))), 1.0);
    }`;
  const SKY_VERT = `varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
  const SKY_FRAG = `${GAME} varying vec2 vAt; uniform vec4 uLens;
    void main() {
      vec3 d = normalize(vec3(vAt.x * uLens.x, vAt.y * uLens.y + uLens.z, -1.0)); vec3 color = heaven(d);
      vec2 q = d.xz / (d.y + 0.10) * vec2(1.0, 0.7) + vec2(0.0, -uTime * 0.03); float puff = noise(q * 1.1) * 0.6 + noise(q * 2.7) * 0.28 + noise(q * 6.0) * 0.12;
      color = mix(color, mix(vec3(0.86, 0.36, 0.34), vec3(1.0), uSnow), smoothstep(0.52, 0.80, puff) * 0.75 * smoothstep(0.0, 0.12, d.y));
      gl_FragColor = vec4(mix(fogTint(), color, smoothstep(-0.02, 0.09, d.y)), 1.0);
    }`;
  const SOLID_VERT = `${GAME} attribute vec3 tint; varying vec3 vAt, vTint, vN; varying float vDeep; varying vec2 vUv;
    void main() {
      vUv = uv; vTint = tint; vec4 p = vec4(position, 1.0); vec3 n = normal;
      #ifdef USE_INSTANCING
        vec4 root = instanceMatrix[3]; root.z = mod(root.z + uWay, 150.0) - 146.0; root.y = ground(vec2(root.x, root.z - uWay)) - 0.3; p = vec4(root.xyz + mat3(instanceMatrix) * position, 1.0); n = mat3(instanceMatrix) * n;
      #endif
      p = modelMatrix * p; vN = mat3(modelMatrix) * n; vAt = p.xyz; vec4 v = viewMatrix * p; vDeep = -v.z; gl_Position = projectionMatrix * v;
    }`;
  const SOLID_FRAG = `${GAME} varying vec3 vAt, vTint, vN; varying float vDeep; varying vec2 vUv; uniform float uGlow, uFade; uniform sampler2D uSign; uniform float uSigned;
    void main() {
      vec3 n = normalize(vN), V = normalize(cameraPosition - vAt); if (dot(n, V) < 0.0) n = -n; vec3 base = vTint;
      if (uSigned > 0.5) { vec4 s = texture2D(uSign, vUv); base = mix(base, s.rgb, s.a); }
      #ifdef USE_INSTANCING
        base = mix(base, vec3(0.93, 0.96, 1.0), uSnow * smoothstep(-0.2, 0.5, n.y) * 0.8);
      #endif
      float sun = max(dot(n, normalize(SUN)), 0.0); vec3 light = mix(vec3(0.42, 0.40, 0.58), vec3(0.70, 0.78, 0.90), uSnow) * (0.75 + 0.25 * n.y) + mix(vec3(1.10, 0.62, 0.34), vec3(0.62, 0.55, 0.46), uSnow) * sun + mix(vec3(0.42, 0.26, 0.22), vec3(0.16), uSnow) * max(n.z, 0.0);
      vec3 color = base * mix(light, vec3(1.0), uGlow); color += pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.18 * mix(vec3(1.0, 0.6, 0.4), vec3(1.0), uSnow);
      gl_FragColor = vec4(mix(color, fogTint(), (1.0 - exp(-pow(vDeep / 120.0, 2.4))) * (1.0 - uGlow * 0.6)), uFade);
    }`;

  // ---------------------------------------------------------------- shaders: the room it stands in
  const ROOM = `
    uniform vec3 uTv[4]; ${NOISE}
    const vec2 HALF = vec2(${(TV.wide / 2).toFixed(4)}, ${(TV.tall / 2).toFixed(4)});
    vec3 finish(vec3 c) { c = max(c, 0.0); c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) + (hash(gl_FragCoord.xy) - 0.5) / 255.0; }
    vec3 average() { return (uTv[0] + uTv[1] + uTv[2] + uTv[3]) * 0.25; }
    vec3 screenLight(vec3 p, vec3 n, float soft) {
      vec3 sum = vec3(0.0);
      for (int k = 0; k < 4; k++) { vec3 q = vec3((mod(float(k), 2.0) - 0.5) * HALF.x, (0.5 - floor(float(k) * 0.5)) * HALF.y, 0.02), d = q - p; float r2 = dot(d, d); d /= sqrt(r2); sum += uTv[k] * max((dot(n, d) + soft) / (1.0 + soft), 0.0) * max(-d.z, 0.0) / (r2 + 0.10); }
      return sum * 0.30;
    }
    const vec3 LAMP = vec3(-0.88, 0.30, 0.16);
    vec3 lampLight(vec3 p, vec3 n) { vec3 d = LAMP - p; float r2 = dot(d, d); return vec3(1.0, 0.50, 0.20) * max(dot(n, d / sqrt(r2)) * 0.8 + 0.2, 0.0) / (r2 + 0.06) * 0.055; }`;
  const ROOM_VERT = `uniform float uTime, uTail, uHead; attribute vec3 tint; attribute vec4 more; varying vec3 vAt, vN, vTint, vOwn; varying vec4 vMore;
    void main() {
      vec3 p = position, n = normal; vOwn = position;
      if (more.y > 2.5) { float w = clamp((p.y - 0.02) * 2.2, 0.0, 1.0); p.x += sin(uTime * 0.7 + p.y * 4.0) * 0.012 * w; }
      else if (more.y > 1.5) { float w = more.z; p.x += sin(uTime * 1.6 - w * 2.4) * 0.055 * w * w + uTail * 0.05 * w; p.y += cos(uTime * 1.6 - w * 2.0) * 0.02 * w * w; }
      else if (more.y > 0.5) { float c = cos(uHead), s = sin(uHead); vec3 o = vec3(-0.405, 0.0, 1.20); p -= o; n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z); p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z); p += o; }
      vec4 w = modelMatrix * vec4(p, 1.0); vAt = w.xyz; vN = n; vTint = tint; vMore = more; gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const ROOM_FRAG = `${ROOM} varying vec3 vAt, vN, vTint, vOwn; varying vec4 vMore; uniform sampler2D uPicture;
    void main() {
      vec3 n = normalize(vN), V = normalize(cameraPosition - vAt), color = vTint; float gloss = vMore.x, kind = vMore.w;
      if (kind > 3.5) { float soft = 1.0; if (vAt.x < -0.6) { float up = (vAt.y + 0.03) / 0.24; soft = (0.35 + 0.75 * pow(max(dot(n, V), 0.0), 0.8)) * (0.45 + 0.75 * exp(-pow((up - 0.35) * 2.4, 2.0))) * (0.92 + 0.12 * noise(vAt.xy * vec2(140.0, 20.0))); } gl_FragColor = vec4(finish(color * 1.7 * soft), 1.0); return; }
      if (kind > 2.5) { float s = noise(vOwn.xy * vec2(9.0, 34.0)) * 0.7 + noise(vOwn.xz * 40.0) * 0.3; color *= 0.72 + 0.55 * smoothstep(0.42, 0.62, s); n = normalize(n + (vec3(noise(vOwn.xy * 160.0), noise(vOwn.yz * 160.0), noise(vOwn.zx * 160.0)) - 0.5) * 0.7); }
      else if (kind > 1.5) { vec2 q = vAt.xy * vec2(9.0, 5.2); q.y += 0.5 * mod(floor(q.x), 2.0); vec2 f = fract(q) - 0.5; float leaf = smoothstep(0.03, 0.0, abs(length(f * vec2(1.0, 0.62)) - 0.24)) + smoothstep(0.02, 0.0, abs(f.x)) * step(abs(f.y), 0.4); color *= 0.86 + 0.36 * leaf + 0.12 * noise(vAt.xy * 60.0); }
      else if (kind > 0.5) { vec2 g = vec2(vOwn.x * 2.2, (vOwn.z + vOwn.y) * 26.0); float r = noise(g) * 0.6 + noise(g * vec2(3.0, 3.1)) * 0.4; color *= 0.62 + 0.62 * r; }
      vec3 tv = screenLight(vAt, n, kind > 2.5 ? 0.35 : 0.08), light = vec3(0.010, 0.013, 0.024) + vec3(0.045, 0.050, 0.075) * max(n.z * 0.7 + n.y * 0.5 - n.x * 0.3, 0.0) * step(0.6, vAt.z) + tv + lampLight(vAt, n);
      if (kind > 1.5 && kind < 2.5) { vec2 out2 = max(abs(vAt.xy) - HALF, 0.0); float d = length(out2); light += average() * (0.34 * exp(-d * 9.0) + 0.085 * exp(-d * 2.2)); }
      vec3 lit = color * light;
      // the screen again, on anything polished
      vec3 R = reflect(-V, n);
      if (gloss > 0.0 && R.z < 0.0) { vec3 h = vAt + R * (0.02 - vAt.z) / R.z; vec2 q = h.xy / HALF; float blur = (1.0 - gloss) * 0.35 + 0.02; vec2 edge = smoothstep(vec2(1.0 + blur), vec2(1.0 - blur), abs(q)); float grain = noise(vec2(vAt.x * 3.0, vAt.z * 70.0)); vec3 seen = vec3(0.0); for (int k = -3; k <= 3; k++) { float o = (float(k) + (grain - 0.5) * 1.5) * blur * 0.16; seen += pow(textureLod(uPicture, clamp(q * 0.5 + 0.5 + vec2(o * 0.35, o), 0.02, 0.98), 0.0).rgb, vec3(2.2)); } seen *= (0.75 + 0.5 * grain) / 7.0; lit += seen * edge.x * edge.y * gloss * (0.10 + 0.9 * pow(1.0 - max(dot(n, V), 0.0), 4.0)); }
      float rim = pow(1.0 - max(dot(n, V), 0.0), kind > 2.5 ? 2.0 : 3.5); lit += rim * (average() * max(-n.z + 0.35, 0.0) * 0.55 + vec3(1.0, 0.5, 0.2) * max(-n.x, 0.0) * 0.05) * (kind > 2.5 ? 1.0 : 0.35);
      gl_FragColor = vec4(finish(lit * 1.5), 1.0);
    }`;
  const SCREEN_FRAG = `varying vec2 vAt; uniform sampler2D uPicture; void main() { vec2 e = min(vAt, 1.0 - vAt); vec3 c = texture2D(uPicture, vAt).rgb; gl_FragColor = vec4(c * (0.86 + 0.14 * smoothstep(0.0, 0.07, min(e.x, e.y))), 1.0); }`;

  // ---------------------------------------------------------------- building things out of plain shapes
  const linear = (hex) => [1, 3, 5].map((k) => (parseInt(hex.slice(k, k + 2), 16) / 255) ** 2.2), plain = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
  class Bits {
    data = { position: [], normal: [], uv: [], tint: [], more: [] };
    add(geometry, tint, [x, y, z], [w, h, d] = [1, 1, 1], { rx = 0, ry = 0, rz = 0, more = [0, 0, 0, 0], weigh } = {}) {
      const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(w, h, d)), nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), { position, normal, uv } = geometry.attributes, n = geometry.index?.count ?? position.count;
      for (let i = 0; i < n; i++) {
        const k = geometry.index ? geometry.index.getX(i) : i; v.fromBufferAttribute(position, k).applyMatrix4(m); this.data.position.push(v.x, v.y, v.z); v.fromBufferAttribute(normal, k).applyNormalMatrix(nm).normalize(); this.data.normal.push(v.x, v.y, v.z);
        this.data.uv.push(uv.getX(k), uv.getY(k)); this.data.tint.push(...tint); this.data.more.push(...(weigh === undefined ? more : [more[0], more[1], weigh, more[3]]));
      }
      return this;
    }
    build() { const g = new T.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['tint', 3], ['more', 4]]) g.setAttribute(name, new T.Float32BufferAttribute(this.data[name], size)); return g; }
  }

  let stage = null;
  const LANES = [-10.5, 0, 10.5], RUN = 118, SPEED = 26, SMALL = [48, 27];
  function open() {
    if (stage) return stage;
    if (!T || !GL.ok()) return null;
    const cube = new T.BoxGeometry(1, 1, 1), tube = new T.CylinderGeometry(0.5, 0.5, 1, 20), orb = new T.SphereGeometry(0.5, 24, 16), spike = new T.ConeGeometry(0.5, 1, 6), smooth = new T.ConeGeometry(0.5, 1, 20);
    // ---- the game
    const shared = { uTime: { value: 0 }, uWay: { value: 0 }, uSnow: { value: 0 } }, game = new T.Scene(), eye = new T.PerspectiveCamera(46, 16 / 9, 0.5, 260);
    const put = (scene, geometry, material) => { const mesh = new T.Mesh(geometry, material); mesh.frustumCulled = false; scene.add(mesh); return mesh; };
    const lens = { value: new Float32Array(4) };
    const sky = put(game, new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms: { ...shared, uLens: lens }, depthWrite: false })); sky.renderOrder = -1;
    const land = new T.PlaneGeometry(156, 156, 60, 60); land.rotateX(-Math.PI / 2); land.translate(0, 0, -72); put(game, land, new T.ShaderMaterial({ vertexShader: LAND_VERT, fragmentShader: LAND_FRAG, uniforms: shared }));
    const solid = (more = {}, extra = {}) => new T.ShaderMaterial({ vertexShader: SOLID_VERT, fragmentShader: SOLID_FRAG, uniforms: { ...shared, uGlow: { value: 0 }, uFade: { value: 1 }, uSign: { value: null }, uSigned: { value: 0 }, ...more }, ...extra });
    const pine = new Bits().add(spike, plain('#1d4a44'), [0, 1.0, 0], [1.7, 2.2, 1.7]).add(spike, plain('#235850'), [0, 2.0, 0], [1.25, 1.9, 1.25]).add(spike, plain('#2c6a5c'), [0, 2.9, 0], [0.8, 1.5, 0.8]).build();
    const woods = new T.InstancedMesh(pine, solid(), 420), random = U.rng(8), m = new T.Matrix4();
    for (let k = 0; k < 420; k++) { const side = random() < 0.5 ? -1 : 1, x = side * (8 + random() ** 1.6 * 48), s = 0.8 + random() * 0.9; m.makeScale(s, s * (0.9 + random() * 0.5), s); m.setPosition(x, 0, random() * 150); woods.setMatrixAt(k, m); }
    woods.frustumCulled = false; game.add(woods);
    const plane = new Bits(); {
      const red = plain('#e2493b'), cream = plain('#fbe9c6'), dark = plain('#2c2430');
      plane.add(orb, red, [0, 0, 0.1], [0.62, 0.62, 2.6]).add(smooth, cream, [0, 0, -1.32], [0.56, 0.5, 0.56], { rx: -Math.PI / 2 }).add(cube, red, [0, 0.30, -0.35], [4.3, 0.09, 0.78]).add(cube, cream, [0, -0.24, -0.35], [3.7, 0.09, 0.72]);
      for (const x of [-1.5, 1.5]) plane.add(cube, dark, [x, 0.03, -0.35], [0.06, 0.52, 0.06]).add(cube, cream, [x * 1.28, 0.352, -0.35], [0.34, 0.02, 0.80]);
      plane.add(cube, red, [0, 0.05, 1.28], [1.5, 0.07, 0.46]).add(cube, cream, [0, 0.36, 1.32], [0.07, 0.62, 0.46]).add(orb, dark, [0, 0.34, 0.25], [0.34, 0.36, 0.4]).add(orb, cream, [0, 0.36, 0.12], [0.30, 0.12, 0.34]);
    }
    const flyer = put(game, plane.build(), solid()), prop = put(game, new T.CylinderGeometry(0.72, 0.72, 0.02, 24).rotateX(Math.PI / 2), solid({ uFade: { value: 0.16 } }, { transparent: true, depthWrite: false })); prop.geometry.setAttribute('tint', new T.Float32BufferAttribute(new Array(prop.geometry.attributes.position.count * 3).fill(0.9), 3));
    const signs = Object.fromEntries(NAMES.map((name) => [name, GL.canvasTex(256, 256, (c, w) => { c.translate(w / 2, w / 2); c.scale(2.35, 2.35); c.fillStyle = '#fff6df'; c.beginPath(); c.arc(0, 0, 53, 0, 7); c.fill(); c.fillStyle = '#241f36'; c.beginPath(); DRAW[name](c); c.fill(); if (name === 'fish' || name === 'duck') { c.fillStyle = '#fff6df'; c.beginPath(); c.arc(name === 'fish' ? -22 : 18, name === 'fish' ? -5 : -27, 4, 0, 7); c.fill(); } }, { srgb: false })]));
    const envelope = new Bits(); {
      const dye = [plain('#e8a13c'), plain('#f6e2b8')], ball = new T.SphereGeometry(1, 28, 16), p = ball.attributes.position;
      for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const y = p.getY(k), r = 1 - 0.42 * y * y; p.setXYZ(k, p.getX(k) * r, y * 1.22, p.getZ(k) * r); }
      ball.computeVertexNormals(); envelope.add(ball, dye[0], [0, 0, 0], [3.9, 3.9, 3.9]);
      const g = envelope.data; for (let k = 0; k < g.tint.length; k += 9) { const a = Math.atan2(g.position[k] + g.position[k + 3] + g.position[k + 6], g.position[k + 2] + g.position[k + 5] + g.position[k + 8]), c = dye[Math.floor((a / Math.PI + 1) * 7) % 2]; for (let j = 0; j < 3; j++) g.tint.splice(k + j * 3, 3, ...c); }
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) envelope.add(cube, plain('#5a3b2a'), [x * 0.62, -5.35, z * 0.62], [0.06, 1.7, 0.06]);
      envelope.add(cube, plain('#8a5a35'), [0, -6.5, 0], [1.5, 0.9, 1.5]).add(cube, plain('#5a3b2a'), [0, -6.05, 0], [1.66, 0.14, 1.66]);
    }
    const shape = envelope.build(), face = new T.CircleGeometry(2.5, 32); face.setAttribute('tint', new T.Float32BufferAttribute(new Array(face.attributes.position.count * 3).fill(1), 3));
    const balloons = LANES.map(() => ({ body: put(game, shape, solid({}, { transparent: true })), sign: put(game, face, solid({ uSigned: { value: 1 }, uGlow: { value: 0.75 } }, { transparent: true })) }));
    // ---- the room
    const room = { uTime: shared.uTime, uTail: { value: 0 }, uHead: { value: 0 }, uTv: { value: new Float32Array(12) }, uPicture: { value: null } };
    const target = new T.WebGLRenderTarget(1280, 720, { samples: 4 }), small = new T.WebGLRenderTarget(...SMALL, { samples: 0 }); room.uPicture.value = target.texture;
    const den = new T.Scene(), paint = () => new T.ShaderMaterial({ vertexShader: ROOM_VERT, fragmentShader: ROOM_FRAG, uniforms: room, side: T.DoubleSide });
    const wood = [0.42, 0, 0, 1], glossy = [0.75, 0, 0, 0], matte = [0, 0, 0, 0], fur = (part = 0) => [0, part, 0, 3], far = new Bits();
    far.add(cube, linear('#3f6f6d'), [0, 0, -0.12], [5, 3, 0.02], { more: [0, 0, 0, 2] });
    far.add(cube, linear('#17181c'), [0, 0, -0.035], [TV.wide + 0.035, TV.tall + 0.035, 0.05], { more: glossy }).add(cube, linear('#17181c'), [0, -0.415, 0.0], [0.5, 0.03, 0.2], { more: glossy });
    const top = -0.44; far.add(cube, linear('#a8683c'), [0, top - 0.02, 0.1], [2.7, 0.035, 0.44], { more: wood }); far.add(cube, linear('#7d4a2b'), [0, top - 0.22, 0.09], [2.66, 0.36, 0.38], { more: wood });
    for (let k = 0; k < 44; k++) far.add(cube, linear(k % 2 ? '#9a5e36' : '#8a5230'), [-1.29 + k * 0.06, top - 0.22, 0.29], [0.036, 0.33, 0.03], { more: [0.15, 0, 0, 1] });
    // left: lamp and books, right: plant and console
    far.add(tube, linear('#caa36a'), [-0.88, top + 0.2, 0.1], [0.02, 0.4, 0.02], { more: glossy }).add(tube, linear('#caa36a'), [-0.88, top + 0.01, 0.1], [0.16, 0.02, 0.16], { more: glossy }).add(new T.CylinderGeometry(0.09, 0.17, 0.24, 28, 1, true), linear('#ffb765'), [-0.88, 0.09, 0.1], [1, 1, 1], { more: [0, 0, 0, 4] });
    [['#b8453a', 0.052, 0.24], ['#d9c08c', 0.04, 0.21], ['#3c6c86', 0.06, 0.25], ['#7a5a86', 0.035, 0.2]].reduce((x, [dye, w, h]) => { far.add(cube, linear(dye), [x + w / 2, top + h / 2, 0.08], [w, h, 0.17], { more: matte }); return x + w + 0.004; }, -0.755);
    far.add(tube, linear('#d98a5b'), [0.93, top + 0.075, 0.1], [0.17, 0.15, 0.17], { more: matte });
    const leaf = new T.SphereGeometry(0.5, 10, 8); for (let k = 0; k < 15; k++) { const a = k * 2.4, tilt = 0.35 + (k % 5) * 0.2, len = 0.24 + (k % 4) * 0.05; far.add(leaf, linear(k % 3 ? '#3f8a54' : '#2f6d4c'), [0.93 + Math.cos(a) * Math.sin(tilt) * len * 0.62, top + 0.15 + Math.cos(tilt) * len * 0.7, 0.1 + Math.sin(a) * Math.sin(tilt) * len * 0.5], [0.075, len, 0.02], { rz: -Math.cos(a) * tilt, rx: Math.sin(a) * tilt, ry: a, more: [0.12, 3, 0, 0] }); }
    far.add(cube, linear('#e9e6df'), [0.55, top + 0.025, 0.14], [0.3, 0.05, 0.2], { more: [0.3, 0, 0, 0] }).add(cube, linear('#5ff0b0'), [0.66, top + 0.028, 0.242], [0.02, 0.008, 0.004], { more: [0, 0, 0, 4] });
    put(den, far.build(), paint());
    // near: the table with a cat on it
    const near = new Bits(), T0 = -0.45; near.add(cube, linear('#8f5733'), [0, T0 - 0.025, 1.22], [2.2, 0.05, 0.62], { more: [0.55, 0, 0, 1] });
    const cat = [-0.405, T0, 1.20], ginger = linear('#e08a45'), pale = linear('#f6d3ae'), at = (x, y, z) => [cat[0] + x, cat[1] + y, cat[2] + z];
    near.add(orb, ginger, at(0, 0.10, 0.02), [0.21, 0.23, 0.24], { more: fur() }).add(orb, ginger, at(0, 0.175, -0.02), [0.155, 0.24, 0.16], { more: fur() }).add(orb, ginger, at(-0.07, 0.05, 0.03), [0.10, 0.11, 0.17], { more: fur() }).add(orb, ginger, at(0.07, 0.05, 0.03), [0.10, 0.11, 0.17], { more: fur() });
    near.add(orb, ginger, at(0, 0.315, -0.03), [0.145, 0.125, 0.13], { more: fur(1) }); for (const s of [-1, 1]) near.add(new T.ConeGeometry(0.5, 1, 14), ginger, at(s * 0.045, 0.385, -0.03), [0.058, 0.082, 0.032], { rz: -s * 0.28, more: fur(1) }).add(orb, pale, at(s * 0.03, 0.02, -0.11), [0.05, 0.04, 0.09], { more: fur() });
    for (let k = 0; k < 15; k++) { const u = k / 14, a = u * 2.5 - 0.3; near.add(orb, k > 11 ? pale : ginger, at(0.05 + 0.17 * Math.sin(a) + 0.03 * u, 0.028 + 0.05 * u * u, 0.12 + 0.06 * Math.cos(a)), [0.052 - u * 0.012, 0.05 - u * 0.01, 0.06], { more: fur(2), weigh: u }); }
    // a mug
    near.add(new T.CylinderGeometry(0.5, 0.44, 1, 28, 1, true), linear('#dfe7ea'), [-0.13, T0 + 0.045, 1.33], [0.075, 0.09, 0.075], { more: [0.35, 0, 0, 0] }).add(new T.TorusGeometry(0.5, 0.13, 10, 20), linear('#dfe7ea'), [-0.088, T0 + 0.045, 1.33], [0.05, 0.05, 0.05], { more: [0.35, 0, 0, 0] }).add(tube, linear('#3a1f14'), [-0.13, T0 + 0.078, 1.33], [0.07, 0.004, 0.07], { more: glossy });
    const table = put(den, near.build(), paint());
    const glass = put(den, new T.PlaneGeometry(TV.wide, TV.tall), new T.ShaderMaterial({ vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SCREEN_FRAG, uniforms: { uPicture: room.uPicture } }));
    const camera = new T.PerspectiveCamera(2 * Math.atan(H / 2 / FOCAL) * 180 / Math.PI, W / H, 0.05, 20); camera.setViewOffset(W, H, 0, H / 2 - TV.y, W, H);
    return (stage = { shared, game, eye, lens, flyer, prop, balloons, signs, room, target, small, den, table, glass, camera, sharp: 2, slow: 0, last: 0, pixels: new Uint8Array(SMALL[0] * SMALL[1] * 4) });
  }

  function render(ctx, S) {
    const s = open(); if (!s) { U.text(ctx, 'This demo needs WebGL, which is not available in this browser', W / 2, H / 2, C.bad, 14, 'center'); return; }
    const r = GL.get(), now = performance.now(), gap = now - s.last; s.last = now;
    if (gap < 200) s.slow = toward(s.slow, gap > 21 ? 1 : 0, 1, 0.02); // a slow computer gets a softer picture instead of a slower one
    if (s.slow > 0.75 && s.sharp > 0.9) { s.sharp *= 0.8; s.slow = 0; }
    s.shared.uTime.value = S.t; s.shared.uWay.value = S.way; s.shared.uSnow.value = ease(S.snow);
    // the game's camera follows the plane
    const px = S.x, sway = Math.sin(S.t * 1.7) * 0.25, py = 7.2 + sway - S.dip * 1.6;
    s.eye.position.set(px * 0.62, 9.3, 9); s.eye.rotation.set(-0.075, 0, -S.bank * 0.12); s.eye.updateMatrixWorld();
    const tall = Math.tan(s.eye.fov * Math.PI / 360); s.lens.value.set([tall * 16 / 9, tall, -0.075, 0]);
    s.flyer.position.set(px, py, -3.4); s.flyer.rotation.set(0.04 + S.dip * 0.25 * Math.sin(S.t * 19), -S.bank * 0.35, -S.bank * 0.95 + S.dip * 0.5 * Math.sin(S.t * 23)); s.prop.position.set(px, py, -5.2);
    const z = -3.4 - S.ahead;
    s.balloons.forEach(({ body, sign }, k) => {
      const q = S.rings[k], up = 9.6 + Math.sin(S.t * 0.9 + k * 2) * 0.4 + q.rise, hit = q.pop; body.visible = sign.visible = S.ahead > -14 && hit < 1; if (!body.visible) return;
      const size = 1 - ease(hit) * 0.9; for (const mesh of [body, sign]) { mesh.position.set(LANES[k] + (hit > 0 ? Math.sin(S.t * 30) * 0.5 * hit : 0), up + 1.6, z); mesh.scale.setScalar(size); mesh.material.uniforms.uFade.value = 1 - hit; }
      sign.position.z = z + 4.05 * size; sign.material.uniforms.uSign.value = s.signs[q.name]; body.rotation.y = Math.sin(S.t * 0.5 + k) * 0.2; body.material.uniforms.uGlow.value = q.glow * 0.7;
    });
    const d = Math.min(ctx.getTransform().a || 1, s.sharp), view = screenOf(S.away), wide = Math.round(clamp(view.w * d, 480, 1280)), high = Math.round(wide * 9 / 16);
    if (s.target.width !== wide) s.target.setSize(wide, high);
    r.setRenderTarget(s.target); r.clear(); r.render(s.game, s.eye);
    // a small copy tells the room which light to show and the gauge what is behind the letters
    if (!S.pixels || Math.abs(S.t - S.readAt) > 0.09) { if (!(S.t - S.readAt < 0.5)) S.tvReady = false; S.readAt = S.t; r.setRenderTarget(s.small); r.clear(); r.render(s.game, s.eye); r.readRenderTargetPixels(s.small, 0, 0, ...SMALL, s.pixels); S.pixels = s.pixels; quadrants(S); }
    r.setRenderTarget(null);
    s.room.uTv.value.set(S.tv); s.room.uTail.value = S.dip * Math.sin(S.t * 14) * 2 + S.cheer; s.room.uHead.value = S.look;
    s.table.position.y = -0.9 * ease(S.close); s.table.visible = S.close < 0.95; s.camera.position.set(0, 0, S.away); s.camera.lookAt(0, 0, 0);
    r.setSize(Math.round(W * d), Math.round(H * d), false); r.setViewport(0, 0, Math.round(W * d), Math.round(H * d)); r.render(s.den, s.camera);
    ctx.drawImage(r.domElement, 0, 0, W, H);
  }
  function quadrants(S) {
    const [w, h] = SMALL, sum = new Float32Array(12);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (x >= w / 2 ? 1 : 0) + (y >= h / 2 ? 0 : 2), k = (y * w + x) * 4; for (let c = 0; c < 3; c++) sum[q * 3 + c] += (S.pixels[k + c] / 255) ** 2.2; }
    S.tvGoal = sum.map((v) => v / (w * h / 4)); if (!S.tvReady) { S.tv = [...S.tvGoal]; S.tvReady = true; }
  }
  // Contrast of white letters with the brightest patch behind them. The box is part of what is behind; an outline is what they touch.
  function measure(S, wide) {
    if (!S.pixels) return;
    const [w, h] = SMALL, half = wide / 2 / 1920 * w, x0 = Math.max(0, Math.floor(w / 2 - half)), x1 = Math.min(w - 1, Math.ceil(w / 2 + half) - 1), body = SIZES[S.size], y0 = Math.floor((1080 - LINE_Y - body * 0.3) / 1080 * h), y1 = Math.ceil((1080 - LINE_Y + body) / 1080 * h) - 1; let worst = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (y * w + x) * 4, dim = S.backing === 2 ? 1 - SHADE.box : 1; worst = Math.max(worst, luminance(S.pixels[k] * dim + 14 * (1 - dim), S.pixels[k + 1] * dim + 16 * (1 - dim), S.pixels[k + 2] * dim + 18 * (1 - dim))); }
    if (S.backing === 1) worst = luminance(12, 14, 18);
    S.contrast = 1.05 / (worst + 0.05);
  }

  // ---------------------------------------------------------------- the line of text, drawn as the game would draw it
  function order(ctx, S) {
    const view = screenOf(S.away), text = S.message; if (!text) return;
    ctx.save(); ctx.beginPath(); ctx.rect(view.x, view.y, view.w, view.h); ctx.clip(); ctx.translate(view.x, view.y); ctx.scale(view.k, view.k); ctx.globalAlpha = S.shown;
    ctx.font = fontFor(ctx, S.body); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; const wide = ctx.measureText(text).width, em = S.body;
    if (S.backing === 2) { ctx.fillStyle = `rgba(14,16,18,${SHADE.box})`; ctx.beginPath(); ctx.roundRect(960 - wide / 2 - em * 0.6, LINE_Y - em * 1.15, wide + em * 1.2, em * 1.85, em * 0.3); ctx.fill(); }
    if (S.backing === 1) { ctx.strokeStyle = 'rgb(12,14,18)'; ctx.lineJoin = 'round'; ctx.lineWidth = em * 0.2; ctx.strokeText(text, 960, LINE_Y); }
    ctx.fillStyle = '#fff'; ctx.fillText(text, 960, LINE_Y); ctx.restore(); measure(S, wide);
  }

  // ---------------------------------------------------------------- gauges and the remote
  function gauge(ctx, x, name, value, need, good, right) {
    ctx.font = U.font(20, 650); const a = ctx.measureText(name + ' ').width, b = ctx.measureText(value).width; ctx.font = U.font(17, 500); const c = ctx.measureText(' ' + need).width, w = a + b + c + 48, left = right ? x - w : x;
    ctx.fillStyle = C.bg + 'd8'; ctx.beginPath(); ctx.roundRect(left, 12, w, 38, 19); ctx.fill(); U.circle(ctx, left + 18, 31, 6, good ? C.good : C.bad); if (!good) { ctx.strokeStyle = C.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(left + 15, 28); ctx.lineTo(left + 21, 34); ctx.moveTo(left + 21, 28); ctx.lineTo(left + 15, 34); ctx.stroke(); }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = U.font(20, 650); ctx.fillStyle = C.ink; ctx.fillText(name, left + 32, 38); ctx.fillStyle = good ? C.good : C.bad; ctx.fillText(value, left + 32 + a, 38); ctx.font = U.font(17, 500); ctx.fillStyle = C.mute; ctx.fillText(' ' + need, left + 32 + a + b, 38);
  }
  const REMOTE = { x: 306, y: 444, w: 324, h: 66 }, KEYS = ['smaller', 'larger', 'backing', 'seat'], keyBox = (k) => ({ x: REMOTE.x + 10 + k * 77, y: REMOTE.y + 8, w: 73, h: 50 });
  function remote(ctx, S) {
    const { x, y, w, h } = REMOTE; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(x + 3, y + 7, w, h, 22); ctx.fill(); const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#4b4f58'); g.addColorStop(0.12, '#2b2e35'); g.addColorStop(1, '#1c1e23'); ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(x, y, w, h, 22); ctx.fill();
    KEYS.forEach((name, k) => {
      const b = keyBox(k), down = S.keyDown[k] > 0, dead = (k === 0 && S.size === 0) || (k === 1 && S.size === SIZES.length - 1); ctx.fillStyle = '#101114'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 14); ctx.fill(); ctx.fillStyle = down ? C.yellow : '#5a5f6a'; ctx.beginPath(); ctx.roundRect(b.x + 1.5, b.y + (down ? 3 : 1), b.w - 3, b.h - 5, 13); ctx.fill();
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2 + (down ? 1 : -1); ctx.fillStyle = ctx.strokeStyle = down ? C.bg : dead ? '#8b909a' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineWidth = 2.4; ctx.lineCap = ctx.lineJoin = 'round';
      if (k < 2) { ctx.font = U.font(k ? 30 : 20, 750); ctx.fillText('A', cx - 9, cy + (k ? 11 : 7)); ctx.beginPath(); ctx.moveTo(cx + 9, cy); ctx.lineTo(cx + 21, cy); if (k) { ctx.moveTo(cx + 15, cy - 6); ctx.lineTo(cx + 15, cy + 6); } ctx.stroke(); }
      if (k === 2) { const now = S.backing; ctx.font = U.font(24, 750); if (now === 2) { ctx.save(); ctx.fillStyle = '#101114'; ctx.beginPath(); ctx.roundRect(cx - 19, cy - 16, 38, 32, 6); ctx.fill(); ctx.restore(); ctx.fillStyle = '#fff'; } if (now === 1) { ctx.save(); ctx.strokeStyle = '#101114'; ctx.lineWidth = 7; ctx.strokeText('A', cx, cy + 9); ctx.restore(); ctx.fillStyle = '#fff'; } ctx.fillText('A', cx, cy + 9); if (!now) { ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.roundRect(cx - 19, cy - 16, 38, 32, 6); ctx.stroke(); ctx.setLineDash([]); } }
      if (k === 3) { ctx.font = U.font(20, 750); ctx.fillText(S.seat ? '3 m' : '1.5 m', cx, cy + 2); const long = S.seat ? 22 : 12; ctx.beginPath(); ctx.moveTo(cx - long, cy + 12); ctx.lineTo(cx + long, cy + 12); for (const e of [-1, 1]) { ctx.moveTo(cx + e * (long - 5), cy + 8); ctx.lineTo(cx + e * long, cy + 12); ctx.lineTo(cx + e * (long - 5), cy + 16); } ctx.stroke(); }
    });
  }
  function overlay(ctx, S) {
    const body = SIZES[S.size]; gauge(ctx, 12, 'Letters', `${body} px`, `of ${ASKED}`, body >= ASKED); gauge(ctx, W - 12, 'Contrast', S.contrast.toFixed(1), `of ${RATIO}`, S.contrast >= RATIO, true);
    remote(ctx, S);
    if (S.verdict > 0) { const x = TV.x, y = TV.y - 34, u = clamp((1.3 - S.verdict) * 6, 0, 1), r = 30 * (0.6 + 0.4 * u) ; ctx.globalAlpha = clamp(S.verdict * 3, 0, 1); U.circle(ctx, x, y, r, C.bg + 'e0'); ctx.strokeStyle = S.right ? C.good : C.bad; ctx.lineWidth = 6; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); if (S.right) { ctx.moveTo(x - 12, y + 1); ctx.lineTo(x - 3, y + 10); ctx.lineTo(x + 13, y - 10); } else { ctx.moveTo(x - 10, y - 10); ctx.lineTo(x + 10, y + 10); ctx.moveTo(x + 10, y - 10); ctx.lineTo(x - 10, y + 10); } ctx.stroke(); ctx.globalAlpha = 1; }
    if (S.hand) U.pointer(ctx, S.hand.x, S.hand.y);
  }

  // ---------------------------------------------------------------- the game's rules
  function deal(S) {
    S.turn++; const random = U.rng(S.turn * 37 + (S.mine ? 500 : 0)), pool = NAMES.filter((n) => n !== S.last), three = []; while (three.length < 3) three.push(...pool.splice(Math.floor(random() * pool.length), 1));
    S.rings = three.map((name) => ({ name, pop: 0, glow: 0, rise: 0 })); S.want = Math.floor(random() * 3); S.last = three[S.want]; S.message = `Fly to the ${S.last}`; S.ahead = RUN; S.done = false; S.guess = Math.floor(random() * 2); S.snowGoal = SCRIPT[(S.turn - 1) % SCRIPT.length].snow; S.acted = false;
  }
  function press(S, k) {
    S.keyDown[k] = 0.16; if (k === 0) S.size = Math.max(0, S.size - 1); if (k === 1) S.size = Math.min(SIZES.length - 1, S.size + 1); if (k === 2) S.backing = (S.backing + 1) % 3; if (k === 3) S.seat = 1 - S.seat;
  }
  const legible = (S) => (S.backing > 0 || S.snow < 0.5) && SIZES[S.size] >= (S.seat ? ASKED : 12);
  // The self-playing visitor: what the weather does, and which buttons get pressed before that balloon.
  const SCRIPT = [
    { snow: 0, keys: [] },
    { snow: 0, keys: [3] },
    { snow: 0, keys: [1, 1] },
    { snow: 1, keys: [] },
    { snow: 1, keys: [2] },
    { snow: 1, keys: [1, 2] },
  ];
  function selfPlay(S, dt) {
    const step = SCRIPT[(S.turn - 1) % SCRIPT.length], bot = (S.bot ||= { x: W * 0.7, y: H + 24, at: 0 });
    if (!S.acted) { S.acted = true; bot.queue = [...step.keys]; bot.wait = 0.35; if (step === SCRIPT[0]) { S.size = 0; S.backing = 0; S.seat = 0; } }
    bot.wait -= dt; const next = bot.queue[0]; S.hand = next === undefined && bot.wait < -0.5 ? null : bot;
    if (next !== undefined) { const b = keyBox(next); bot.x = toward(bot.x, b.x + b.w / 2, 8, dt); bot.y = toward(bot.y, b.y + b.h / 2, 8, dt); if (bot.wait < -0.45 && Math.hypot(bot.x - b.x - b.w / 2, bot.y - b.y - b.h / 2) < 8) { press(S, next); bot.queue.shift(); bot.wait = 0; } }
    if (S.ahead < 62 && !S.done && !bot.queue.length && S.pickFor !== S.turn) { S.pickFor = S.turn; S.lane = legible(S) ? S.want : [0, 1, 2].filter((k) => k !== S.want)[S.guess]; }
  }
  function yourTurn(S, I) {
    const m = I.mouse;
    if (m.clicked) {
      for (let k = 0; k < 4; k++) { const b = keyBox(k); if (m.x > b.x - 2 && m.x < b.x + b.w + 2 && m.y > b.y - 8 && m.y < H) { press(S, k); return; } }
      const view = screenOf(S.away), gap = view.w * 0.17; S.lane = m.x < TV.x - gap ? 0 : m.x > TV.x + gap ? 2 : 1;
    }
    if (I.pressed.has('ArrowLeft')) S.lane = Math.max(0, S.lane - 1); if (I.pressed.has('ArrowRight')) S.lane = Math.min(2, S.lane + 1);
    if (I.pressed.has('ArrowUp')) press(S, 1); if (I.pressed.has('ArrowDown')) press(S, 0); if (I.pressed.has('KeyB')) press(S, 2); if (I.pressed.has('KeyS')) press(S, 3);
  }

  const START = ['up close, as it was made', 'on the sofa'];
  define('readable-text', {
    h: H, fidelity: 'playable',
    modelNote: 'Letter height is counted in pixels of a 1080p television picture, from the bottom of a p to the top of a b. Contrast is worked out from the game picture behind the line, at its brightest patch. 26 px and 4.5 to 1 are what the Xbox guidelines ask for. Your own screen has fewer pixels than your eye would get from a real sofa, so on a phone 26 px is still hard to read here.',
    play: { controls: 'tap a balloon', tap: 'Tap' },
    hint: 'The game writes which balloon to fly to. Read it and tap that balloon. Buttons on the remote, from the left: smaller letters, larger letters, backing (none, outline, box) and your seat (close or on the sofa). Every other stretch the snow comes and the white line has nothing dark behind it. Keys: left and right fly, up and down change the size, B the backing, S the seat.',
    params: [
      { k: 'seat', label: 'You start', type: 'select', options: START, v: START[0], reset: true },
      { k: 'weather', label: 'Behind the text', type: 'select', options: ['dusk, then snow', 'always dusk', 'always snow'], v: 'dusk, then snow' },
    ],
    init(P) {
      const S = { t: 0, turn: 0, way: 0, x: 0, bank: 0, lane: 1, dip: 0, cheer: 0, snow: P.weather === 'always snow' ? 1 : 0, size: 0, body: SIZES[0], backing: 0, seat: P.seat === START[1] ? 1 : 0, away: CLOSE, close: 1, contrast: 8, tv: new Float32Array(12).fill(0.1), tvGoal: new Float32Array(12).fill(0.1), look: 0, shown: 0, verdict: 0, right: true, score: [0, 0], keyDown: [0, 0, 0, 0], mine: false };
      S.away = S.seat ? SOFA : CLOSE; S.close = S.seat ? 0 : 1; deal(S); S.ahead = 96; return S;
    },
    update(S, dt, P, I) {
      S.t += dt; if (S.mine === I.auto) { S.mine = !I.auto; S.score = [0, 0]; S.bot = S.hand = null; S.acted = false; if (S.mine) S.turn = 0; }
      if (S.mine) { if (I.pressed.size || I.mouse.clicked) I.pinned = true; yourTurn(S, I); } else selfPlay(S, dt);
      for (let k = 0; k < 4; k++) S.keyDown[k] -= dt;
      const speed = SPEED * (S.done ? 1.25 : 1); S.way += speed * dt; S.ahead -= speed * dt;
      const goal = LANES[S.lane], old = S.x; S.x = toward(S.x, goal, 3.2, dt); S.bank = toward(S.bank, clamp((S.x - old) / Math.max(dt, 1e-3) / 14, -1, 1), 8, dt); S.look = toward(S.look, -(S.x * 0.03), 4, dt);
      if (!S.done && S.ahead <= 0) {
        S.done = true; const k = LANES.reduce((best, x, j) => (Math.abs(x - S.x) < Math.abs(LANES[best] - S.x) ? j : best), 0); S.right = k === S.want; S.score[1]++; if (S.right) { S.score[0]++; S.cheer = 1; } else { S.dip = 1; S.rings[k].hit = true; } S.hitLane = k; S.verdict = 1.3;
      }
      S.rings.forEach((q, k) => { if (q.hit) q.pop = Math.min(1, q.pop + dt * 2.4); q.glow = toward(q.glow, S.done && S.right && k === S.want ? 1 : 0, 9, dt); if (S.done && S.right && k === S.want) q.rise += dt * 7; });
      if (S.done && S.ahead < -34) deal(S);
      S.verdict = Math.max(0, S.verdict - dt); S.dip *= Math.exp(-2.6 * dt); S.cheer *= Math.exp(-2 * dt); S.shown = toward(S.shown, S.done ? 0 : 1, 9, dt);
      const snow = P.weather === 'always snow' ? 1 : P.weather === 'always dusk' ? 0 : S.snowGoal; S.snow = clamp(S.snow + Math.sign(snow - S.snow) * Math.min(dt * 0.75, Math.abs(snow - S.snow)), 0, 1);
      S.body = toward(S.body, SIZES[S.size], 14, dt); S.close = clamp(S.close + (S.seat ? -dt : dt) * 1.1, 0, 1); S.away = lerp(SOFA, CLOSE, ease(S.close)); for (let k = 0; k < 12; k++) S.tv[k] = toward(S.tv[k], S.tvGoal[k], 5, dt);
    },
    draw(ctx, S) {
      ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H); render(ctx, S); if (!stage) return; order(ctx, S); overlay(ctx, S);
      const small = SIZES[S.size] < ASKED, faint = S.contrast < RATIO, [won, all] = S.score, tally = all ? ` Right balloons: ${won} of ${all}.` : '';
      const why = S.seat && small ? `From three meters, ${SIZES[S.size]} px letters are too small. Press A+ on the remote.` : faint ? `The brightest patch behind the line leaves a contrast of ${S.contrast.toFixed(1)} to 1. Bigger letters would not change that; a dark edge or a box does.` : small ? `${SIZES[S.size]} px reads well from here. Nobody plays from here: move to the sofa.` : 'Large enough and dark enough behind. This line reads from the sofa.';
      U.captions = [{ color: (S.seat && small) || faint ? C.bad : C.good, caption: why + tally }];
    },
  });
})();
