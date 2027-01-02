// What the demos about composition and drawing share: a picture that is painted once and kept until a control moves,
// and solid forms with real light on them, for a figure that has to be seen from any side.
// needs: artkit
(() => {
  const { U: K, range, toggle, select } = window.ArtKit, { U, FX, art } = window.Demo;
  const { clamp, lerp, surface } = K;

  // Demo.define for a picture. draw(c, P, H, M) gets the values of the controls, and M, the pointer, when `pointer` is set.
  // `state` holds what the pointer moved. A select gives the key of the chosen option, not its label.
  function define(slug, def) {
    const choices = (def.params || []).filter((p) => p.type === 'select');
    const params = (def.params || []).map((p) => (p.type === 'select' ? { ...p, options: p.options.map(([, label]) => label), v: p.options.find(([k]) => k === p.v)[1] } : p));
    const read = (P) => { const Q = { ...P }; for (const p of choices) Q[p.k] = (p.options.find(([, label]) => label === P[p.k]) || p.options[0])[0]; return Q; };
    window.Demo.define(slug, {
      ...def, params,
      init: () => ({ kept: null, state: def.state ? def.state() : {} }),
      update() {},
      draw(ctx, S, P, W, H, I) {
        const Q = read(P), scale = Math.abs(ctx.getTransform().a) || 1, M = def.pointer ? I.mouse : null;
        if (M) def.pointer(S.state, M, Q);
        const key = [scale, U.apart, U.phone, document.fonts?.status, JSON.stringify(P), JSON.stringify(S.state)].join();
        if (S.kept?.key !== key) {
          const picture = S.kept?.scale === scale ? S.kept.picture : surface(W * scale, H * scale), c = picture.getContext('2d');
          const fresh = () => { c.setTransform(picture.width / W, 0, 0, picture.height / H, 0, 0); c.clearRect(0, 0, W, H); c.save(); U.views = []; U.parts = []; def.draw(c, Q, H, S.state); c.restore(); };
          if (ctx.twin) ctx.twin(c, fresh); else fresh();
          // A picture that still waits for a shader is not kept.
          S.kept = { key: art.patient() ? '' : key, scale, picture, captions: U.captions, views: U.views, parts: U.parts };
        }
        ctx.drawImage(S.kept.picture, 0, 0, W, H);
        U.captions = S.kept.captions; U.views = S.kept.views; U.parts = S.kept.parts;
      },
    });
  }

  // ---------------------------------------------------------------- solid forms
  // A scene gives `vec2 map(vec3 p)`, the distance to the nearest surface and its material, and `vec3 skin(float id, vec3 p, vec3 n)`,
  // the color of that material in display space. The rest lights it: one key light with a soft shadow, sky, bounce and a rim.
  const SOLID = `
    uniform vec3 eye, aim, key, keyTone, sky, ground, rim; uniform vec4 P, Q; uniform float focal, flatView, reach;
    const float PI = 3.14159265;
    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
    vec3 hex(int c) { return vec3(float((c >> 16) & 255), float((c >> 8) & 255), float(c & 255)) / 255.0; }
    float ball(vec3 p, float r) { return length(p) - r; }
    float egg(vec3 p, vec3 r) { float k = length(p / r), q = length(p / (r * r)); return k * (k - 1.0) / max(q, 1e-5); }
    float rod(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)) - r; }
    float horn(vec3 p, vec3 a, vec3 b, float r, float s) { vec3 q = p - a, d = b - a; float t = clamp(dot(q, d) / dot(d, d), 0.0, 1.0); return (length(q - d * t) - mix(r, s, t)) * 0.92; }
    float brick(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
    float can(vec3 p, float h, float r, float e) { vec2 d = abs(vec2(length(p.xy), p.z)) - vec2(r, h) + e; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - e; } // along z
    float ring(vec3 p, float R, float r) { return length(vec2(length(p.xy) - R, p.z)) - r; } // around z
    float blend(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
    float carve(float a, float b, float k) { return -blend(-a, b, k); }
    vec2 near(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
    float gloss = 0.25, glow = 0.0;
  `;
  const LIGHT = `
    vec3 slope(vec3 p, float e) { vec2 k = vec2(1, -1) * e; return normalize(k.xyy * map(p + k.xyy).x + k.yyx * map(p + k.yyx).x + k.yxy * map(p + k.yxy).x + k.xxx * map(p + k.xxx).x); }
    float shade(vec3 p, vec3 l) { float t = 0.03, s = 1.0; for (int i = 0; i < 34; i++) { float d = map(p + l * t).x; s = min(s, 9.0 * d / t); t += clamp(d, 0.02, 0.25); if (s < 0.01 || t > 6.0) break; } s = clamp(s, 0.0, 1.0); return s * s * (3.0 - 2.0 * s); }
    float open(vec3 p, vec3 n) { float s = 0.0, k = 1.0; for (int i = 1; i < 6; i++) { float h = 0.07 * float(i); s += (h - map(p + n * h).x) * k; k *= 0.72; } return clamp(1.0 - 1.5 * s, 0.0, 1.0); }
    void main() {
      vec2 at = (uv * res - 0.5 * res) / res.y; vec3 f = normalize(aim - eye), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f);
      float far = length(aim - eye); vec3 from = eye, dir = normalize(f * focal + r * at.x + u * at.y);
      if (flatView > 0.5) { from = eye + (r * at.x + u * at.y) * far / focal; dir = f; }
      float t = max(0.05, far - reach), pixel = 1.0 / (focal * res.y), close = 1e3, hit = 0.0; vec2 m;
      for (int i = 0; i < 130; i++) { m = map(from + dir * t); float wide = pixel * (flatView > 0.5 ? far : t); close = min(close, m.x / wide); if (m.x < wide * 0.35) { hit = 1.0; break; } t += m.x * 0.85; if (t > far + reach) break; }
      if (hit < 0.5 && close > 1.0) { o = vec4(0); return; }
      vec3 p = from + dir * t; if (hit < 0.5) { o = vec4(0); return; }
      vec3 n = slope(p, 0.0012), l = normalize(key), v = -dir; vec3 base = pow(skin(m.y, p, n), vec3(2.2));
      float d = max(dot(n, l), 0.0), s = d > 0.0 ? shade(p + n * 0.01, l) : 0.0, a = open(p, n), e = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec3 c = base * (keyTone * d * s + sky * (0.5 + 0.5 * n.y) * a + ground * (0.5 - 0.5 * n.y) * a + keyTone * 0.05 * a);
      float h = max(dot(n, normalize(l + v)), 0.0); c += (gloss > 2.0 ? base * 1.7 : vec3(1)) * keyTone * s * d * min(gloss, 1.6) * (pow(h, 48.0) + 0.16 * pow(h, 10.0)); // metal shines in its own color
      c += rim * e * a * smoothstep(-0.3, 0.6, dot(n, normalize(vec3(-l.x, 0.35, -l.z)))) * (0.4 + base); c += base * glow;
      o = vec4(srgb(aces(c * 1.05)), 1.0);
    }`;
  const LAMP = { key: [-0.5, 0.75, 0.6], keyTone: [2.6, 2.35, 2.0], sky: [0.32, 0.42, 0.62], ground: [0.3, 0.2, 0.16], rim: [0.7, 0.8, 1.0], P: [0, 0, 0, 0], Q: [0, 0, 0, 0], flatView: 0, reach: 4 };
  const sheets = {};
  // Draws the forms at (x, y, w, h) of c, transparent around them. focal is the focal length for a picture of height 1.
  function solid(c, name, scene, view, x, y, w, h) {
    if (!FX.init()) { FX.none(c, w, h); return; }
    const scale = Math.abs(c.getTransform().a) || 1, fine = Math.min(2, Math.max(1, 1500 / (w * scale))), pw = Math.round(w * scale * fine), ph = Math.round(h * scale * fine);
    FX.pass(FX.program(name, SOLID + scene + LIGHT), { ...LAMP, ...view }, null, pw, ph);
    const s = sheets.solid ||= surface(4, 4); s.width = pw; s.height = ph; FX.copy(s.getContext('2d'), pw, ph, 0, 0, pw, ph);
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(s, x, y, w, h); c.restore();
  }
  // Where a point of the scene lands in a picture drawn by solid(): [x, y, distance].
  function spot(p, { eye, aim, focal, flatView }, w, h) {
    const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (a) => a.map((v) => v / Math.hypot(...a)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const f = unit(sub(aim, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f), q = sub(p, eye), z = flatView ? Math.hypot(...sub(aim, eye)) : dot(q, f);
    return [w / 2 + (dot(q, r) / z) * focal * h, h / 2 - (dot(q, u) / z) * focal * h, z];
  }

  // ---------------------------------------------------------------- what artists do to check a picture
  // Paints fn(c) on a sheet of its own, so that it can be blurred, turned gray, flipped or shrunk as a whole.
  function sheet(c, w, h, fn) { const k = Math.abs(c.getTransform().a) || 1, s = surface(w * k, h * k), q = s.getContext('2d'); q.scale(k, k); fn(q); return s; }
  const squint = (c, x, y, w, h, px) => K.blur(c, x, y, w, h, px);
  const gray = (c, x, y, w, h) => K.filter(c, x, y, w, h, K.grey);
  // Dry paint: grain that keeps large shapes from looking like plastic.
  let dust = null;
  function grain(c, w, h, amount = 0.07) {
    if (!dust) { dust = surface(256, 256); const q = dust.getContext('2d'), im = q.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = 128 + (K.hash(i % 256, i >> 8, 5) - 0.5) * 150 + (K.noise((i % 256) / 7, (i >> 8) / 7, 9) - 0.5) * 120; im.data.set([v, v, v, 255], i * 4); } q.putImageData(im, 0, 0); }
    c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = amount * 3; const k = Math.abs(c.getTransform().a) || 1, p = c.createPattern(dust, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / k)); c.fillStyle = p; c.fillRect(0, 0, w, h); c.restore();
  }
  // A limb or a brush stroke: a band through points [x, y, half width], smooth on both sides.
  function band(c, pts, fill, tension = 0.5) {
    const L = [], R = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; L.push([p[0] + nx * p[2], p[1] + ny * p[2]]); R.unshift([p[0] - nx * p[2], p[1] - ny * p[2]]); });
    K.spline(c, [...L, ...R], { fill, tension });
  }
  const pair = (c, H, panels, fn) => U.pair(c, H, panels, fn);
  const mixin = (a, b, t) => a.map((v, i) => (Array.isArray(v) ? mixin(v, b[i], t) : lerp(v, b[i], t)));

  window.Easel = { K, U, define, range, toggle, select, solid, spot, sheet, squint, gray, grain, band, pair, mixin, clamp, lerp };
})();
